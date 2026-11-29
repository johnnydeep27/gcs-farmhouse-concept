export function enableAnchorScroll() {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reset = 0;
  let destination = '';
  let start = 0;

  function restoreStyle() {
    delete root.dataset.anchorSmooth;
    document.removeEventListener('scroll', onFirstFragmentScroll);
  }

  function onFirstFragmentScroll() {
    if (location.hash === destination && window.scrollY !== start) restoreStyle();
  }

  function finish() {
    window.clearTimeout(reset);
    delete root.dataset.anchorJourney;
    restoreStyle();
    destination = '';
  }

  document.addEventListener('click', (event) => {
    if (reduced.matches || event.defaultPrevented || event.detail === 0 || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element
      ? event.target.closest<HTMLAnchorElement>('a[href^="#"]:not(.skip)') : null;
    if (!link || link.target || link.hasAttribute('download') || link.hash.length < 2) return;

    finish();
    destination = link.hash;
    start = window.scrollY;
    root.dataset.anchorJourney = '';
    root.dataset.anchorSmooth = '';
    // Ignore any queued scroll from positioning the trigger before the fragment changed.
    document.addEventListener('scroll', onFirstFragmentScroll, { passive: true });
    reset = window.setTimeout(finish, 1200);
  });
  document.addEventListener('scrollend', () => {
    // A queued scroll event from positioning the trigger is not the fragment journey.
    if (location.hash === destination && window.scrollY !== start) finish();
  });
  document.addEventListener('keydown', finish, { capture: true });
  window.addEventListener('popstate', () => {
    if (location.hash !== destination) finish();
  });
  window.addEventListener('pagehide', finish);
}

const occupied = 'header, .notice, footer, main :is(h1,h2,h3,p,li,dt,dd,a,button,summary,select,textarea,figcaption)';

export function enableBackToTop() {
  const fallback = document.querySelector<HTMLAnchorElement>('.top-link--inline');
  const floating = document.querySelector<HTMLAnchorElement>('.top-link--floating');
  const top = document.querySelector<HTMLElement>('#page-top');
  if (!fallback || !floating || !top || typeof IntersectionObserver !== 'function') return;

  let threshold: IntersectionObserver | undefined;
  let zone: IntersectionObserver | undefined;
  let pastTop = false;
  let checked = false;
  const overlaps = new Set<Element>();

  function render() {
    const show = checked && pastTop && overlaps.size === 0;
    if (!show && document.activeElement === floating) {
      const height = document.documentElement.clientHeight;
      const notice = top?.getBoundingClientRect();
      if (top && notice && notice.top >= 0 && notice.bottom <= height) {
        top.focus({ preventScroll: true });
      } else {
        // Keep focus on the utility until an in-view destination is available or focus leaves it.
        if (!fallback) return;
        const box = fallback.getBoundingClientRect();
        if (box.top < 0 || box.bottom > height) return;
        fallback.inert = false;
        fallback.removeAttribute('aria-hidden');
        fallback.focus({ preventScroll: true });
      }
    }
    if (!floating || !fallback) return;
    floating.inert = !show;
    floating.setAttribute('aria-hidden', String(!show));
    fallback.inert = show;
    fallback.setAttribute('aria-hidden', String(show));
  }

  function observe() {
    threshold?.disconnect();
    zone?.disconnect();
    pastTop = false;
    checked = false;
    overlaps.clear();
    render();
    if (!top || !floating) return;
    const root = document.documentElement;
    const width = root.clientWidth;
    const height = root.clientHeight;
    if (width < 370 || height < 365 || parseFloat(getComputedStyle(root).fontSize) >= 24) return;

    try {
      threshold = new IntersectionObserver(([entry]) => {
        pastTop = !entry.isIntersecting;
        render();
      }, { rootMargin: `${height}px 0px 0px` });
      const box = floating.getBoundingClientRect();
      const margins = [box.top, width - box.right, height - box.bottom, box.left]
        .map((value) => `-${Math.max(0, value - 5)}px`).join(' ');
      zone = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) overlaps.add(entry.target);
          else overlaps.delete(entry.target);
        }
        checked = true;
        render();
      }, { rootMargin: margins });
      threshold.observe(top);
      document.querySelectorAll(occupied).forEach((element) => zone?.observe(element));
    } catch {
      threshold?.disconnect();
      zone?.disconnect();
      checked = false;
      render();
    }
  }

  floating.addEventListener('blur', () => window.requestAnimationFrame(render));
  window.addEventListener('resize', observe);
  observe();
}
