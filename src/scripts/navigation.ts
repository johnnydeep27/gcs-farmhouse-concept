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

export function enableBackToTop() {
  const fallback = document.querySelector<HTMLAnchorElement>('.top-link--inline');
  const floating = document.querySelector<HTMLAnchorElement>('.top-link--floating');
  const top = document.getElementById('page-top');
  if (!fallback || !floating || !top) return;

  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const room = window.matchMedia('(min-width: 370px) and (min-height: 365px)');
  const viewport = window.visualViewport;
  const keepInFlow = Boolean(document.querySelector('main .inquiry-content'));
  const threshold = 480;
  const duration = 360;
  let animation = 0;
  let update = 0;

  function sync() {
    update = 0;
    const fits = !keepInFlow && room.matches && (viewport?.scale ?? 1) < 1.25 &&
      parseFloat(getComputedStyle(root).fontSize) < 24;
    root.toggleAttribute('data-top-room', fits);
    const focused = document.activeElement === floating;
    if (focused && window.scrollY <= 0 && !animation) top!.focus({ preventScroll: true });
    const show = (fits && (Boolean(animation) || window.scrollY >= threshold)) ||
      (focused && window.scrollY > 0);
    if (floating!.inert === !show) return;
    floating!.inert = !show;
    floating!.setAttribute('aria-hidden', String(!show));
    fallback!.inert = show;
    fallback!.setAttribute('aria-hidden', String(show));
  }

  function schedule() {
    if (!update) update = requestAnimationFrame(sync);
  }

  function interrupt() {
    if (!animation) return;
    cancelAnimationFrame(animation);
    animation = 0;
    schedule();
  }

  function complete() {
    animation = 0;
    window.scrollTo({ left: 0, top: 0, behavior: 'instant' });
    if (location.hash !== '#page-top') history.pushState(history.state, '', '#page-top');
    top!.focus({ preventScroll: true });
    schedule();
  }

  function activate(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey) return;
    event.preventDefault();
    interrupt();

    const y = window.scrollY;
    if (reduced.matches || event.detail === 0 || y <= 0) {
      complete();
      return;
    }

    const start = performance.now();
    function scroll(now: number) {
      const progress = Math.max(0, (now - start) / duration);
      if (progress >= 1 || reduced.matches) {
        complete();
        return;
      }
      window.scrollTo({ left: 0, top: y * (1 - progress) ** 3, behavior: 'instant' });
      animation = requestAnimationFrame(scroll);
    }
    animation = requestAnimationFrame(scroll);
    schedule();
  }

  fallback.addEventListener('click', activate);
  floating.addEventListener('click', activate);
  floating.addEventListener('blur', schedule);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  viewport?.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('pointerdown', interrupt, { passive: true });
  window.addEventListener('wheel', interrupt, { passive: true });
  window.addEventListener('keydown', interrupt);
  window.addEventListener('popstate', interrupt);
  window.addEventListener('pagehide', interrupt);
  sync();
}
