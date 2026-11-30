import { expect, test, type Page } from '@playwright/test';

async function traceScroll(page: Page, action: () => Promise<void>) {
  await page.evaluate(() => {
    const samples: number[] = [];
    document.addEventListener('scroll', () => samples.push(window.scrollY), { passive: true });
    document.documentElement.dataset.testScroll = '';
    document.addEventListener('scrollend', () => {
      document.documentElement.dataset.testScroll = JSON.stringify(samples);
    });
    Object.assign(window, { testSamples: samples });
  });
  await action();
  return () => page.evaluate(() => (window as Window & { testSamples?: number[] }).testSamples ?? []);
}

test('pointer fragments scroll natively without triggering intermediate editorial entrances', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./gallery/');
  await page.evaluate(() => {
    document.documentElement.dataset.testEntrances = '';
    document.addEventListener('animationstart', (event) => {
      if (event.animationName === 'editorial-entrance') document.documentElement.dataset.testEntrances += 'x';
    });
  });
  const link = page.getByRole('navigation', { name: 'Gallery categories' }).getByRole('link', { name: 'Materials and details' });
  const samples = await traceScroll(page, () => link.click());
  await expect(page).toHaveURL(/#materials$/);
  const target = page.locator('#materials');
  await expect(target).toBeInViewport();
  await expect.poll(async () => new Set(await samples()).size).toBeGreaterThan(2);
  await expect(page.locator('html')).toHaveAttribute('data-test-entrances', '');
  await expect(page.locator('html')).not.toHaveAttribute('data-anchor-journey', '');
  await page.goBack();
  await expect(page).toHaveURL(/gallery\/$/);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(60);
  await page.goForward();
  await expect(page).toHaveURL(/#materials$/);
  await expect(target).toBeInViewport();
  await page.goto('./gallery/#gardens');
  await expect(page.locator('#gardens h2')).toBeInViewport();
});

test('skip and reduced-motion anchors use immediate scrolling and preserve focus', async ({ page }) => {
  await page.goto('./gallery/');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const link = page.getByRole('navigation', { name: 'Gallery categories' }).getByRole('link', { name: 'Materials and details' });
  const samples = await traceScroll(page, () => link.click());
  await expect(page.locator('#materials h2')).toBeInViewport();
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  expect(new Set(await samples()).size).toBeLessThanOrEqual(2);
});

test('the floating utility appears below the threshold and returns to the top', async ({ page }, info) => {
  if (info.project.name === 'mobile-webkit') await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./gallery/');
  const float = page.locator('.top-link--floating');
  await expect(float).toBeHidden();
  await expect(float).toHaveAttribute('inert', '');
  await page.locator('#interiors').evaluate((node) => scrollTo(0, node.getBoundingClientRect().top + scrollY));
  await expect(float).toBeVisible();
  await expect(float).toHaveAccessibleName('Back to top');
  await expect(float).toHaveCSS('border-radius', '50%');
  await expect(float).toHaveCSS('width', '48px');
  await expect(float).toHaveCSS('height', '48px');
  await expect(page.getByRole('link', { name: 'Back to top' })).toHaveCount(1);
  const startOffset = await page.evaluate(() => {
    document.addEventListener('click', (event) => {
      if (!(event.target instanceof Element) || !event.target.closest('.top-link--floating')) return;
      const root = document.documentElement;
      root.dataset.testTopPointer = String(event.isTrusted && event.detail > 0);
      const start = performance.now();
      const samples = [scrollY];
      function sample(now: number) {
        samples.push(scrollY);
        if (location.hash !== '#page-top' && now - start < 1500) requestAnimationFrame(sample);
        else root.dataset.testTopTrace = JSON.stringify({ samples, duration: now - start });
      }
      requestAnimationFrame(sample);
    });
    return scrollY;
  });
  await float.click();
  await expect(page).toHaveURL(/#page-top$/);
  await expect(page.locator('html')).toHaveAttribute('data-test-top-pointer', 'true');
  await expect(page.locator('html')).not.toHaveAttribute('data-anchor-smooth', '');
  await expect(page.locator('html')).toHaveAttribute('data-test-top-trace', /samples/);
  const trace = JSON.parse((await page.locator('html').getAttribute('data-test-top-trace'))!) as { samples: number[], duration: number };
  expect(startOffset).toBeGreaterThan(480);
  expect(trace.samples[0]).toBe(startOffset);
  expect(trace.samples.some((y) => y > 0 && y < startOffset), JSON.stringify(trace)).toBe(true);
  expect(trace.samples.at(-1)).toBe(0);
  expect(trace.samples.every((y,index) => index === 0 || y <= trace.samples[index - 1])).toBe(true);
  expect(trace.duration).toBeGreaterThanOrEqual(300);
  expect(trace.duration).toBeLessThan(850);
  await expect(float).toBeHidden();
  await expect(page.locator('#page-top')).toBeFocused();
});

test('keyboard activation gives the top disclosure focus and removes the floating link', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./gallery/#interiors');
  const float = page.locator('.top-link--floating');
  await expect(float).toBeVisible();
  await float.focus();
  await expect(float).toBeFocused();
  await expect(float).toHaveCSS('outline-width', '3px');
  await page.keyboard.press('Enter');
  await expect(page.locator('#page-top')).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(float).toHaveAttribute('inert', '');
});

test('footer, short pages and compact or enlarged layouts keep the utility in flow', async ({ page }) => {
  for (const width of [320, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: width === 768 ? 320 : 900 });
    await page.goto('./inquiries/');
    if (width === 390) await page.addStyleTag({ content: ':root {font-size:200%}' });
    await page.locator('.top-utility').evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const fallback = page.locator('.top-link--inline');
    await expect(fallback).toBeVisible();
    await expect(page.locator('.top-link--floating')).toBeHidden();
    await expect(fallback).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.setViewportSize({ width: 1440, height: 1600 });
  await page.goto('./404.html');
  await expect(page.locator('.top-link--floating')).toBeHidden();
});

test('Back to Top keeps working when IntersectionObserver is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'IntersectionObserver', { value: undefined });
  });
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('./gallery/#interiors');
  const utility = page.getByRole('link', { name: 'Back to top' });
  await expect(utility).toHaveCount(1);
  await expect(utility).toHaveClass(/top-link--floating/);
  await utility.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#page-top')).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('mobile Back to Top stays fixed across the footer and toolbar-height changes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto('./gallery/');
  const float = page.locator('.top-link--floating');
  const fallback = page.locator('.top-link--inline');
  for (const height of [760, 640, 800, 700]) {
    await page.setViewportSize({ width: 390, height });
    for (const offset of [-200, 0, 2000]) {
      await page.locator('footer').evaluate((footer, offset) => scrollTo(0, scrollY + footer.getBoundingClientRect().top + offset), offset);
      await expect(float).toBeVisible();
      await expect(fallback).toHaveAttribute('inert', '');
      const layout = await float.evaluate((control) => {
        const box = control.getBoundingClientRect();
        const lastColumn = document.querySelector('.footer-inner')!;
        const inset = parseFloat(getComputedStyle(lastColumn).paddingRight);
        return { right: innerWidth - box.right, bottom: innerHeight - box.bottom,
          footerContentRight: lastColumn.getBoundingClientRect().right - inset, buttonLeft: box.left };
      });
      expect(layout.right).toBeGreaterThanOrEqual(16);
      expect(layout.bottom).toBeGreaterThanOrEqual(16);
      expect(layout.buttonLeft - layout.footerContentRight).toBeGreaterThanOrEqual(5);
    }
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await float.click();
  await expect(page.locator('#page-top')).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(float).toBeHidden();
});

test('the inquiry keeps its Back to Top link in flow and clear of fields', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 480 });
  await page.goto('./inquiries/');
  const float = page.locator('.top-link--floating');
  const bounds = await float.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return {
      right: document.documentElement.clientWidth - box.right,
      bottom: document.documentElement.clientHeight - box.bottom,
    };
  });
  expect(bounds.right).toBeGreaterThanOrEqual(16);
  expect(bounds.bottom).toBeGreaterThanOrEqual(16);
  const field = page.getByLabel('Sample summary');
  await field.evaluate((node) => {
    const y = scrollY + node.getBoundingClientRect().bottom;
    scrollTo(0, y - document.documentElement.clientHeight + 26);
  });
  await expect(field).toBeInViewport();
  await expect(float).toBeHidden();
  await field.focus();
  await expect(field).toBeFocused();
  await expect(field).toBeInViewport();
  await expect(float).toHaveAttribute('inert', '');
});

test.describe('navigation without script', () => {
  test.use({ javaScriptEnabled: false });
  test('fragments and the single footer utility work natively', async ({ page }) => {
    await page.goto('./gallery/');
    await page.getByRole('navigation', { name: 'Gallery categories' }).getByRole('link', { name: 'Materials and details' }).click();
    await expect(page).toHaveURL(/#materials$/);
    await page.getByRole('link', { name: 'Back to top' }).click();
    await expect(page).toHaveURL(/#page-top$/);
    await expect(page.locator('#page-top')).toBeFocused();
  });
});
