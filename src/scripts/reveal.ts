const selector = '[data-reveal]';

export function enableEditorialReveals() {
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (preference.matches || typeof IntersectionObserver !== 'function'
      || performance.getEntriesByType('navigation').some(
        (entry) => (entry as PerformanceNavigationTiming).type === 'back_forward',
      )) return;

  const pending = new Set<Element>(
    Array.from(document.querySelectorAll<HTMLElement>(selector))
      .filter((target) => target.getBoundingClientRect().top >= window.innerHeight),
  );
  if (!pending.size) return;

  let observer: IntersectionObserver;
  try {
    observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !pending.delete(target)) continue;
        observer.unobserve(target);
        if (!preference.matches && !target.matches(':focus-within')
            && !document.documentElement.hasAttribute('data-anchor-journey')) {
          target.setAttribute('data-entered', '');
        }
      }
    }, { rootMargin: '0px 0px -24px 0px' });
  } catch {
    return;
  }

  function settle(target: Element) {
    pending.delete(target);
    observer.unobserve(target);
    target.removeAttribute('data-entered');
  }

  function settleFragment() {
    const destination = document.querySelector(':target');
    if (!destination) return;
    const ancestor = destination.closest(selector);
    if (ancestor) settle(ancestor);
    destination.querySelectorAll(selector).forEach(settle);
  }

  function stop() {
    observer.disconnect();
    pending.clear();
    document.querySelectorAll('[data-entered]').forEach(settle);
  }

  settleFragment();
  for (const target of pending) observer.observe(target);

  document.addEventListener('focusin', ({ target }) => {
    const section = target instanceof Element && target.closest(selector);
    if (section) settle(section);
  });
  document.addEventListener('animationend', ({ target }) => {
    if (target instanceof Element && target.matches(selector)) {
      target.removeAttribute('data-entered');
    }
  });
  window.addEventListener('hashchange', settleFragment);
  window.addEventListener('popstate', () => {
    if (!document.documentElement.hasAttribute('data-anchor-smooth')) stop();
  });
  window.addEventListener('pagehide', stop, { once: true });
  preference.addEventListener('change', () => {
    if (preference.matches) stop();
  });
}
