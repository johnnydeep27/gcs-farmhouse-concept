import { expect, test } from '@playwright/test';

test('scrolling reveals a selected photograph once while the hero is immediately visible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  const hero = page.locator('.home-hero');
  await expect(hero.locator('[data-reveal], [data-entered]')).toHaveCount(0);
  await expect(hero.getByRole('heading', { level: 1 })).toHaveCSS('opacity', '1');
  await expect(hero.locator('img')).toHaveCSS('opacity', '1');

  const photo = page.locator('.garden-strip > figure');
  await expect(photo).toHaveCSS('opacity', '1');
  await photo.evaluate((node) => {
    node.addEventListener('animationstart', () => {
      node.setAttribute('data-test-starts', String(Number(node.getAttribute('data-test-starts') ?? 0) + 1));
    });
    node.addEventListener('animationend', () => node.setAttribute('data-test-complete', ''));
  });
  await photo.scrollIntoViewIfNeeded();
  await expect(photo).toHaveAttribute('data-test-complete', '');
  await expect(photo).not.toHaveAttribute('data-entered', '');
  await page.evaluate(() => scrollTo(0, 0));
  await photo.scrollIntoViewIfNeeded();
  await expect(photo).toHaveCSS('animation-name', 'none');
  await expect(photo).toHaveAttribute('data-test-starts', '1');
});

test('keyboard focus settles a pending image before observer delivery', async ({ page }) => {
  await page.addInitScript(() => {
    class DeferredObserver {
      observe(node: Element) { node.setAttribute('data-test-observed', ''); }
      unobserve(node: Element) { node.removeAttribute('data-test-observed'); }
      disconnect() {}
    }
    Object.defineProperty(window, 'IntersectionObserver', { value: DeferredObserver });
  });
  await page.goto('./gallery/');
  const photo = page.locator('#interiors figure').first();
  await expect(photo).toHaveAttribute('data-test-observed', '');
  await photo.locator('a').focus();
  await expect(photo.locator('a')).toBeFocused();
  await expect(photo).not.toHaveAttribute('data-test-observed', '');
  await expect(photo).toHaveCSS('opacity', '1');
  await expect(photo).toHaveCSS('animation-name', 'none');
});

test('fragment and browser history navigation keep destination photographs settled', async ({ page }) => {
  // Exercise native image-history navigation when the dialog enhancement is unavailable.
  await page.addInitScript(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { value: undefined });
  });
  await page.goto('./gallery/#gardens');
  const garden = page.locator('#gardens figure').first();
  await expect(garden).toBeInViewport();
  await expect(garden).toHaveCSS('animation-name', 'none');
  const image = garden.locator('a');
  await image.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\.webp$/);
  await page.goBack();
  await expect(page).toHaveURL(/gallery\/#gardens$/);
  await expect(garden).toHaveCSS('opacity', '1');
  await expect(garden).toHaveCSS('animation-name', 'none');
  await page.goForward();
  await expect(page).toHaveURL(/\.webp$/);
});

test('reduced motion keeps imagery static and preserves the inquiry and native menu', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./gallery/');
  const figure = page.locator('#interiors figure').first();
  await figure.scrollIntoViewIfNeeded();
  await expect(figure).toHaveCSS('animation-name', 'none');
  await expect(figure.locator('img')).toHaveCSS('transform', 'none');
  await expect(page.locator('[data-entered]')).toHaveCount(0);
  await page.locator('.menu summary').click();
  await page.locator('.menu nav').getByRole('link', { name: 'Sample Inquiry' }).click();
  await page.getByRole('button', { name: 'Generate planning summary' }).click();
  await expect(page.getByRole('status')).toHaveText('Sample summary ready.');
  await expect(page.locator('[data-inquiry]')).toHaveAttribute('data-feedback', 'ready');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByRole('status')).toHaveText('Sample inquiry reset.');
});

test('lack of Intersection Observer leaves all editorial content and image links visible', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'IntersectionObserver', { value: undefined });
  });
  await page.goto('./farmhouse/');
  const figure = page.locator('figure[data-reveal]').last();
  await figure.scrollIntoViewIfNeeded();
  await expect(figure).toHaveCSS('opacity', '1');
  await expect(figure.locator('figcaption')).toBeVisible();
  await expect(figure.locator('a')).toBeVisible();
  await expect(page.locator('[data-entered]')).toHaveCount(0);
});

test('an observer initialization error leaves deliberate entrances visible', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'IntersectionObserver', {
      value: class { constructor() { throw new Error('Observer unavailable'); } },
    });
  });
  await page.goto('./stay/');
  const figure = page.locator('figure[data-reveal]').last();
  await figure.scrollIntoViewIfNeeded();
  await expect(figure).toHaveCSS('opacity', '1');
  await expect(figure.locator('a')).toBeVisible();
});

test('fine pointers can zoom gallery images without changing frame dimensions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./gallery/#architecture');
  const frame = page.locator('#architecture .photo-frame').first();
  const img = frame.locator('img');
  const canHover = await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches);
  if (canHover) {
    const before = await frame.boundingBox();
    await frame.hover();
    await expect.poll(() => img.evaluate((node) => {
      const scale = getComputedStyle(node).transform;
      return scale === 'none' ? 1 : new DOMMatrixReadOnly(scale).a;
    })).toBeCloseTo(1.035, 3);
    await expect(frame).toHaveCSS('overflow', 'clip');
    const after = await frame.boundingBox();
    expect(after?.width).toBe(before?.width);
    expect(after?.height).toBe(before?.height);
  } else {
    await expect(img).toHaveCSS('transform', 'none');
  }
});

test.describe('editorial content without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('motion markup leaves below-fold photos visible and keeps native image links', async ({ page }) => {
    await page.goto('./gallery/#materials');
    const photo = page.locator('#materials figure[data-reveal]');
    await expect(photo).toHaveCSS('opacity', '1');
    await expect(photo.locator('figcaption')).toBeVisible();
    await photo.locator('a').click();
    await expect(page).toHaveURL(/\.webp$/);
  });
});
