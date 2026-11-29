import { expect, test, type Page } from '@playwright/test';

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Gallery lightbox' });
const galleryPhotos = (page: Page) => page.locator('.gallery-sequence a.photo-frame');
const closeControl = (page: Page) => dialog(page).getByRole('button', { name: 'Close lightbox' });
const nextControl = (page: Page) => dialog(page).getByRole('button', { name: 'Next image' });
const disclosure = 'Illustrative imagery — not actual property photography.';

test('all ten published gallery links open their own artwork in document order', async ({ page }) => {
  test.setTimeout(70000);
  await page.goto('./gallery/');
  const photos = galleryPhotos(page);
  await expect(photos).toHaveCount(10);
  await expect(page.locator('[data-image-slot] img')).toHaveCount(0);
  for (const [index, photo] of (await photos.all()).entries()) {
    const alt = await photo.locator('img').getAttribute('alt');
    const href = await photo.getAttribute('href');
    const title = await photo.getAttribute('data-lightbox-title');
    await photo.click();
    const viewer = dialog(page);
    await expect(viewer).toBeVisible();
    await expect(viewer.getByRole('heading')).toHaveText(title!);
    await expect(viewer.locator('img')).toHaveAttribute('alt', alt!);
    await expect(viewer.locator('img')).toHaveAttribute('src', new URL(href!, page.url()).href);
    await expect(viewer.locator('[data-counter]')).toHaveText(String(index + 1).padStart(2, '0') + ' / 10');
    await expect(viewer.locator('[data-lightbox-caption]')).toHaveText(disclosure);
    await expect(page).toHaveURL(/gallery\/$/);
    await closeControl(page).click();
    await expect(viewer).toBeHidden();
    await expect(photo).toBeFocused();
  }
});

test('native modality contains focus, blocks background wheel scrolling and restores the originating position', async ({ page, isMobile }) => {
  await page.goto('./gallery/#interiors');
  const opener = galleryPhotos(page).nth(3);
  await opener.focus();
  const y = await page.evaluate(() => scrollY);
  await page.keyboard.press('Enter');
  await expect(closeControl(page)).toBeFocused();
  await expect(closeControl(page)).toHaveCSS('outline-width', '3px');
  await page.keyboard.press('Shift+Tab');
  await expect(nextControl(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(closeControl(page)).toBeFocused();
  await page.locator('header .wordmark').evaluate((node: HTMLElement) => node.focus());
  await expect(closeControl(page)).toBeFocused();
  await expect(page.locator('.top-link--floating')).toBeHidden();
  await page.mouse.move(250, 250);
  if (isMobile) await page.keyboard.press('PageDown');
  else await page.mouse.wheel(0, 700);
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(opener).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await expect(page.locator('html')).not.toHaveAttribute('data-gallery-modal', '');
  await expect(page.locator('html')).not.toHaveCSS('overflow', 'hidden');
  if (isMobile) {
    await page.evaluate(() => scrollBy(0, 300));
  } else {
    await page.mouse.wheel(0, 300);
  }
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y);
});

test('bounded buttons, arrows and live announcements keep the navigation focus', async ({ page }) => {
  await page.goto('./gallery/');
  await galleryPhotos(page).first().click();
  const viewer = dialog(page);
  const previous = viewer.getByRole('button', { name: 'Previous image' });
  const next = nextControl(page);
  await expect(previous).toBeDisabled();
  await page.keyboard.press('ArrowLeft');
  await expect(viewer.locator('[data-counter]')).toHaveText('01 / 10');
  await next.focus();
  await page.keyboard.press('Enter');
  await expect(next).toBeFocused();
  await expect(viewer.locator('[data-counter]')).toHaveText('02 / 10');
  await previous.click();
  await expect(viewer.locator('[data-counter]')).toHaveText('01 / 10');
  await expect(viewer.getByRole('status')).toHaveText('Farmhouse arrival, image 1 of 10.');
  for (let i = 1; i < 10; i++) await page.keyboard.press('ArrowRight');
  await expect(next).toBeDisabled();
  await expect(viewer.locator('[data-counter]')).toHaveText('10 / 10');
  await expect(viewer.getByRole('status')).toHaveText('The material study, image 10 of 10.');
  await expect(viewer.locator('[data-lightbox-chapter]')).toHaveText('Materials and details');
  await page.keyboard.press('ArrowRight');
  await expect(viewer.locator('[data-counter]')).toHaveText('10 / 10');
  await page.keyboard.press('Escape');
  await expect(galleryPhotos(page).first()).toBeFocused();
});

test('touch intent distinguishes horizontal navigation from vertical and two-finger gestures', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 680 });
  await page.goto('./gallery/');
  await galleryPhotos(page).first().click();
  const stage = dialog(page).locator('[data-stage]');
  const gesture = async (dx: number, dy: number, multitouch = false) => {
    await stage.evaluate((node, { dx, dy, multitouch }) => {
      const point = (x: number, y: number, identifier = 1) => ({ clientX: x, clientY: y, identifier });
      const dispatch = (name: string, touches: object[], changedTouches: object[]) => {
        node.dispatchEvent(Object.assign(new Event(name, { bubbles: true, cancelable: true }), { touches, changedTouches }));
      };
      dispatch('touchstart', [point(175, 175)], []);
      if (multitouch) dispatch('touchstart', [point(175, 175), point(200, 200, 2)], []);
      dispatch('touchend', [], [point(175 + dx, 175 + dy)]);
    }, { dx, dy, multitouch });
  };
  await gesture(-115, 8);
  await expect(dialog(page).locator('[data-counter]')).toHaveText('02 / 10');
  await gesture(-30, 105);
  await gesture(-100, 8, true);
  await expect(stage).toHaveCSS('touch-action', /^(?:pan-y pinch-zoom|auto)$/);
  await expect(dialog(page).locator('[data-counter]')).toHaveText('02 / 10');
  await gesture(110, 8);
  await expect(dialog(page).locator('[data-counter]')).toHaveText('01 / 10');
  await closeControl(page).click();
  await expect(galleryPhotos(page).first()).toBeFocused();
});

test('a selected failure has a stable retry state and the photograph itself does not dismiss the modal', async ({ page }) => {
  const blocked = /A01-L-farmhouse-arrival-landscape.*\.webp$/;
  await page.route(blocked, route => route.abort());
  await page.goto('./gallery/');
  const first = galleryPhotos(page).first();
  await first.click();
  const viewer = dialog(page);
  await expect(viewer.getByText('This illustration could not load.')).toBeVisible();
  await expect(viewer.getByRole('status')).toHaveText(/could not load/);
  await page.unroute(blocked);
  await viewer.getByRole('button', { name: 'Retry image' }).click();
  await expect(viewer.locator('[data-stage]')).toHaveAttribute('data-state', 'ready');
  await expect(closeControl(page)).toBeFocused();
  await viewer.locator('img').click();
  await expect(viewer).toBeVisible();
  await closeControl(page).click();
});

test('reduced-motion lightbox reflows and scrolls internally at enlarged text and compact landscape sizes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./gallery/');
  await galleryPhotos(page).first().click();
  const viewer = dialog(page);
  for (const width of [320, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: width === 768 ? 320 : 780 });
    for (const scale of [100, 200]) {
      await page.evaluate((scale) => { document.documentElement.style.fontSize = scale + '%'; }, scale);
      const box = await viewer.evaluate(node => [node.clientWidth, node.scrollWidth]);
      expect(box[1]).toBe(box[0]);
      await expect(closeControl(page)).toBeInViewport();
      await expect(viewer).toHaveCSS('animation-name', 'none');
      await expect(viewer.locator('img')).toHaveCSS('object-fit', 'contain');
      await expect(viewer.locator('[data-lightbox-caption]')).toHaveText(disclosure);
    }
  }
  // After reflow, use real keyboard traversal to bring the controls into view.
  await page.setViewportSize({ width: 390, height: 320 });
  await page.evaluate(async () => { await document.fonts.ready; });
  await expect(closeControl(page)).toBeFocused();
  const previous = viewer.getByRole('button', { name: 'Previous image' });
  await page.keyboard.press('Tab');
  await expect(previous).toBeFocused();
  await expect(previous).toBeInViewport();
  await page.keyboard.press('Tab');
  await expect(nextControl(page)).toBeFocused();
  await expect(nextControl(page)).toBeInViewport();
  await expect(closeControl(page)).toBeInViewport();
  await expect.poll(() => viewer.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press('Enter');
  await expect(viewer.locator('[data-counter]')).toHaveText('02 / 10');
});

test('modified activation preserves the native destination and other routes do not enhance photographs', async ({ page }) => {
  await page.goto('./gallery/');
  const photo = galleryPhotos(page).first();
  const accepted = await photo.evaluate(anchor => {
    const results: boolean[] = [];
    function inspect(event: Event) {
      results.push(event.defaultPrevented);
      event.preventDefault();
    }
    document.addEventListener('click', inspect);
    document.addEventListener('auxclick', inspect);
    for (const options of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
      anchor.dispatchEvent(new MouseEvent(options.button ? 'auxclick' : 'click',
        { bubbles: true, cancelable: true, ...options }));
    }
    document.removeEventListener('click', inspect);
    document.removeEventListener('auxclick', inspect);
    return results;
  });
  expect(accepted).toEqual([false, false, false, false]);
  await expect(dialog(page)).toBeHidden();
  await page.goto('./farmhouse/');
  await expect(page.locator('[data-gallery-lightbox], [data-lightbox-title]')).toHaveCount(0);
  const direct = page.locator('a.photo-frame').first();
  await direct.click();
  await expect(page).toHaveURL(/\.webp$/);
});

for (const unavailable of ['unsupported', 'throws']) {
  test(unavailable + ' dialog still follows the native WebP link', async ({ page }) => {
    await page.addInitScript((unavailable) => {
      Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
        value: unavailable === 'unsupported' ? undefined : () => { throw new Error('Unable to open'); },
      });
    }, unavailable);
    await page.goto('./gallery/');
    await galleryPhotos(page).first().click();
    await expect(page).toHaveURL(/\.webp$/);
  });
}
