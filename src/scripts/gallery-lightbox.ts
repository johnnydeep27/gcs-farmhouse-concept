export function enableGalleryLightbox() {
  const dialog = document.querySelector<HTMLDialogElement>('[data-gallery-lightbox]');
  const gallery = document.querySelector('.gallery-sequence');
  if (!dialog || !gallery || typeof dialog.showModal !== 'function') return;

  const links = Array.from(gallery.querySelectorAll<HTMLAnchorElement>('a.photo-frame[data-lightbox-title]'));
  if (!links.length) return;

  const heading = dialog.querySelector<HTMLElement>('.lightbox-heading')!;
  const close = dialog.querySelector<HTMLButtonElement>('[data-close]')!;
  const previous = dialog.querySelector<HTMLButtonElement>('[data-step="previous"]')!;
  const next = dialog.querySelector<HTMLButtonElement>('[data-step="next"]')!;
  const retry = dialog.querySelector<HTMLButtonElement>('[data-retry]')!;
  const title = dialog.querySelector('[data-lightbox-title]')!;
  const chapter = dialog.querySelector('[data-lightbox-chapter]')!;
  const caption = dialog.querySelector('[data-lightbox-caption]')!;
  const counter = dialog.querySelector('[data-counter]')!;
  const status = dialog.querySelector('[data-lightbox-status]')!;
  const stage = dialog.querySelector<HTMLElement>('[data-stage]')!;
  const slot = dialog.querySelector('[data-image-slot]')!;
  const root = document.documentElement;
  let opener: HTMLAnchorElement | undefined;
  let position = { x: 0, y: 0 };
  let current = 0;
  let attempts = 0;
  let gesture: { id: number; x: number; y: number } | undefined;

  function settleEditorialMotion() {
    gallery!.querySelectorAll('[data-entered]').forEach((element) => element.removeAttribute('data-entered'));
  }

  function restorePosition() {
    if (window.scrollX !== position.x || window.scrollY !== position.y) {
      window.scrollTo({ left: position.x, top: position.y, behavior: 'instant' });
    }
  }

  let focusFrame = 0;

  function keepFocusVisible() {
    if (!dialog!.open) return;
    cancelAnimationFrame(focusFrame);
    const control = document.activeElement;
    if (!(control instanceof HTMLButtonElement) || !dialog!.contains(control) || heading.contains(control)) return;

    function fit() {
      if (!dialog!.open || document.activeElement !== control) return;
      const button = control!.getBoundingClientRect();
      const focusStyle = getComputedStyle(control!);
      const outline = (parseFloat(focusStyle.outlineWidth) || 0) + (parseFloat(focusStyle.outlineOffset) || 0);
      const top = heading.getBoundingClientRect().bottom + outline;
      const bottom = dialog!.getBoundingClientRect().top + dialog!.clientHeight - outline;
      if (bottom <= top) return;

      // Use the nearest position that exposes the whole control, or the most it can show.
      const bottomAligned = bottom - button.height;
      const targetTop = Math.min(Math.max(button.top, Math.min(top, bottomAligned)), Math.max(top, bottomAligned));
      if (Math.abs(button.top - targetTop) > 0.5) {
        dialog!.scrollTo({ top: dialog!.scrollTop + button.top - targetTop, behavior: 'instant' });
      }
    }

    // Native focus scrolling can settle after focusin and viewport reflow.
    focusFrame = requestAnimationFrame(() => {
      fit();
      focusFrame = requestAnimationFrame(fit);
    });
  }

  function show(index: number, retryImage = false) {
    const link = links[index];
    if (!link) return;
    current = index;
    const name = link.dataset.lightboxTitle!;
    title.textContent = name;
    chapter.textContent = link.closest('section')?.querySelector('h2')?.textContent ?? '';
    caption.textContent = link.closest('figure')?.querySelector('figcaption')?.textContent ?? '';
    counter.textContent = [index + 1, links.length].map((number) => String(number).padStart(2, '0')).join(' / ');
    previous.setAttribute('aria-disabled', String(index === 0));
    next.setAttribute('aria-disabled', String(index === links.length - 1));
    if (document.activeElement === retry) close.focus({ preventScroll: true });
    stage.dataset.state = 'loading';
    status.textContent = name + ', image ' + (index + 1) + ' of ' + links.length + '.';

    const image = new Image();
    image.alt = link.querySelector('img')?.alt ?? name;
    image.decoding = 'async';
    slot.replaceChildren(image);

    image.addEventListener('load', () => {
      if (slot.firstElementChild === image && dialog!.open) stage.dataset.state = 'ready';
    }, { once: true });
    image.addEventListener('error', () => {
      if (slot.firstElementChild !== image || !dialog!.open) return;
      stage.dataset.state = 'error';
      status.textContent = name + ' could not load. Retry or choose another image.';
    }, { once: true });
    const url = new URL(link.href);
    if (retryImage) url.searchParams.set('retry', String(++attempts));
    image.src = url.href;
  }

  gallery.addEventListener('click', (event) => {
    if (!(event instanceof MouseEvent) || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || dialog.open) return;

    const link = event.target instanceof Element
      ? event.target.closest<HTMLAnchorElement>('a.photo-frame[data-lightbox-title]') : null;
    const index = link ? links.indexOf(link) : -1;
    if (!link || index < 0 || link.target || link.hasAttribute('download')) return;

    position = { x: window.scrollX, y: window.scrollY };
    const pageWidth = root.clientWidth;
    try {
      dialog.showModal();
    } catch {
      return;
    }
    if (!dialog.open) return;
    event.preventDefault();
    opener = link;
    root.style.setProperty('--gallery-page-width', pageWidth + 'px');
    root.dataset.galleryModal = '';
    settleEditorialMotion();
    dialog.scrollTop = 0;
    show(index);
    close.focus({ preventScroll: true });
    restorePosition();
  });

  close.addEventListener('click', () => dialog.close());
  previous.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));
  retry.addEventListener('click', () => {
    close.focus({ preventScroll: true });
    show(current, true);
  });

  dialog.addEventListener('focusin', keepFocusVisible);
  window.addEventListener('resize', keepFocusVisible);

  dialog.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey && event.key !== 'Tab') return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(current + (event.key === 'ArrowLeft' ? -1 : 1));
    }
    if (event.key === 'Tab') {
      const edge = event.shiftKey ? close : next;
      if (document.activeElement === edge) {
        event.preventDefault();
        (event.shiftKey ? next : close).focus({ preventScroll: true });
      }
    }
  });

  stage.addEventListener('touchstart', (event) => {
    const point = event.touches[0];
    gesture = event.touches.length === 1
      ? { id: point.identifier, x: point.clientX, y: point.clientY } : undefined;
  }, { passive: true });
  stage.addEventListener('touchcancel', () => { gesture = undefined; }, { passive: true });
  stage.addEventListener('touchend', (event) => {
    const start = gesture;
    gesture = undefined;
    if (!start || event.touches.length) return;
    const end = Array.from(event.changedTouches).find((point) => point.identifier === start.id);
    if (!end) return;
    const dx = end.clientX - start.x;
    if (Math.abs(dx) >= 55 && Math.abs(dx) > 1.4 * Math.abs(end.clientY - start.y)) {
      show(current + (dx < 0 ? 1 : -1));
    }
  }, { passive: true });

  dialog.addEventListener('close', () => {
    settleEditorialMotion();
    delete root.dataset.galleryModal;
    root.style.removeProperty('--gallery-page-width');
    gesture = undefined;
    slot.replaceChildren();
    status.textContent = '';
    restorePosition();
    opener?.focus({ preventScroll: true });
    opener = undefined;
  });
}
