import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const pages = [
  { path: './', h1: 'A house for getting together.' },
  { path: './farmhouse/', h1: 'The farmhouse concept' },
  { path: './stay/', h1: 'Staying as a group' },
  { path: './events/', h1: 'Time for a gathering' },
  { path: './gallery/', h1: 'Gallery' },
  { path: './visit/', h1: 'Plan your visit' },
  { path: './inquiries/', h1: 'Sample inquiry' },
  { path: './faq/', h1: 'Practical questions' },
  { path: './about-this-concept/', h1: 'About this concept' },
  { path: './privacy/', h1: 'Privacy' },
  { path: './404.html', h1: 'Page not found' },
];
const disclosure = 'Independent website concept — not an official resort website.';
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

for (const { path, h1 } of pages) {
  test(h1 + ' has accessible page structure and safe metadata', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.locator('[data-disclosure]')).toHaveText(disclosure);
    await expect(page.locator('[data-disclosure]')).toBeVisible();
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex, follow');
    await expect(page.locator('link[rel=canonical], script[type="application/ld+json"], form, iframe, input')).toHaveCount(0);
    for (const image of await page.locator('img').all()) {
      await expect(image).toHaveAttribute('alt', /\S/);
      await expect(image).toHaveAttribute('width', /\d/);
      await expect(image).toHaveAttribute('height', /\d/);
      await expect(image.locator('xpath=ancestor::figure/figcaption')).toBeVisible();
    }
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    const results = await new AxeBuilder({ page }).withTags(tags).analyze();
    expect(results.violations).toEqual([]);
    expect(requests.every((url) => new URL(url).origin === new URL(page.url()).origin)).toBe(true);
  });
}

test('returns the custom 404 for a missing route and has no sitemap', async ({ request }) => {
  for (const route of ['missing-farmhouse-route/', 'sitemap.xml']) {
    const response = await request.get('./' + route);
    expect(response.status()).toBe(404);
    expect(await response.text()).toContain('Page not found');
  }
  const svg = await request.get('./favicon.svg');
  expect(svg.status()).toBe(200);
  expect(svg.headers()['content-type']).toContain('image/svg+xml');
  const ico = await request.get('./favicon.ico');
  expect(ico.status()).toBe(200);
  expect((await ico.body()).subarray(0, 4)).toEqual(Buffer.from([0, 0, 1, 0]));
  const robots = await request.get('./robots.txt');
  expect(await robots.text()).toBe('User-agent: *\nAllow: /\n');
});

test('the stay, celebration and disclosure links resolve under the current base', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Explore stays', exact: true }).click();
  await expect(page).toHaveURL(/\/stay\/$/);
  await page.getByRole('link', { name: 'Explore the spaces' }).click();
  await expect(page).toHaveURL(/stay\/#shared-spaces$/);
  await page.locator('[data-disclosure]').click();
  await expect(page).toHaveURL(/about-this-concept\/#independence$/);
  await expect(page.getByText(/not affiliated with or authorized/)).toBeVisible();
  await page.locator('header .wordmark').click();
  await page.getByRole('link', { name: 'Explore celebrations' }).click();
  await expect(page).toHaveURL(/events\/$/);
  await page.getByRole('navigation', { name: 'Gathering types' }).getByRole('link', { name: 'Wedding preparation' }).click();
  await expect(page).toHaveURL(/events\/#wedding-preparation$/);
  await page.getByRole('link', { name: 'View the celebration illustration' }).click();
  await expect(page).toHaveURL(/gallery\/#celebrations$/);
  const photo = page.locator('#celebrations figure a');
  const href = await photo.getAttribute('href');
  expect(href).toMatch(/\.webp$/);
  expect((await page.request.get(new URL(href!, page.url()).href)).ok()).toBe(true);
});

test('keyboard skip, visible focus, and native FAQ controls work', async ({ page }) => {
  await page.goto('./');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport({ ratio: 1 });
  await expect(skip).toHaveCSS('outline-width', '3px');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.goto('./faq/');
  const faq = page.locator('#concept summary').last();
  await faq.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#concept details').last().locator('p')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.locator('#concept details').last()).not.toHaveAttribute('open', '');
});

test('mobile menu keyboard and touch state exposes accessible destinations', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./');
  const summary = page.locator('.menu summary');
  await expect(summary).toHaveAccessibleName('Menu');
  await summary.focus();
  await expect(summary).toHaveCSS('outline-width', '3px');
  await page.keyboard.press('Enter');
  await expect(page.locator('.menu')).toHaveAttribute('open', '');
  const link = page.locator('.menu').getByRole('link', { name: 'Stay', exact: true });
  await expect(link).toBeVisible();
  const row = await page.locator('.masthead-inner').boundingBox();
  const panel = await page.locator('.menu nav').boundingBox();
  expect(panel!.width).toBeCloseTo(row!.width, 0);
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const results = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(results.violations).toEqual([]);
  await link.focus();
  await page.keyboard.press('Escape');
  await expect(summary).toBeFocused();
  await expect(link).not.toBeVisible();
  await summary.click();
  await link.click();
  await expect(page).toHaveURL(/\/stay\/$/);
});

test('sample inquiry generates locally, supports clipboard fallback and resets', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('Denied'); } } });
  });
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET' || ['xhr', 'fetch'].includes(request.resourceType())) requests.push(request.url());
  });
  await page.goto('./inquiries/');
  await page.getByLabel('Occasion').selectOption('Celebration');
  await page.getByLabel('Group type').selectOption('Friends');
  await page.getByLabel('Planning interest').selectOption('Outdoor setup');
  await page.getByRole('button', { name: 'Generate planning summary' }).click();
  const summary = page.getByRole('textbox', { name: 'Sample summary' });
  await expect(summary).toHaveAttribute('readonly', '');
  await expect(summary).toHaveAttribute('placeholder', /generate a planning summary/);
  await expect(summary).toHaveValue(/Celebration.*Friends[\s\S]*rain plan/);
  await expect(page.getByRole('status')).toHaveText('Sample summary ready.');
  await page.getByRole('button', { name: 'Copy summary' }).click();
  await expect(page.getByRole('status')).toContainText('The summary is selected');
  await expect(summary).toBeFocused();
  expect(await summary.evaluate((node: HTMLTextAreaElement) => node.selectionEnd - node.selectionStart)).toBeGreaterThan(30);
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(summary).toHaveValue('');
  await expect(page.getByLabel('Occasion')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Copy summary' })).toBeDisabled();
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, '']);
});

test('body and display fonts load and hero selects appropriate art direction', async ({ page }) => {
  const actual: string[] = [];
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('./');
    const image = page.locator('.hero-photo img');
    await image.evaluate(async (img: HTMLImageElement) => { await img.decode(); await document.fonts.ready; });
    const picked = await image.evaluate((img: HTMLImageElement) => img.currentSrc);
    expect(picked).toContain(width > 400 ? 'A01-L-' : 'A01-farmhouse-arrival-portrait');
    actual.push(picked);
    expect(await page.evaluate(() => document.fonts.check('600 44px Fraunces') &&
      document.fonts.check('400 16px Manrope'))).toBe(true);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-weight', '600');
    await expect(page.getByRole('heading', { level: 1 }).locator('br')).toHaveCount(0);
  }
  expect(new Set(actual).size).toBe(2);
});

test('all public content reflows at five widths with normal and enlarged text', async ({ page }) => {
  test.setTimeout(90000);
  for (const { path } of pages) {
    await page.goto(path);
    for (const width of [320, 390, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const scale of [100, 200]) {
        const result = await page.evaluate(async (scale) => {
          document.documentElement.style.fontSize = scale + '%';
          await document.fonts.ready;
          return [document.documentElement.scrollWidth, innerWidth];
        }, scale);
        expect(result[0], path + ' at ' + width + ' and ' + scale + '%').toBe(result[1]);
      }
    }
  }
});

test('text spacing and reduced motion preserve the narrow layout', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.addStyleTag({ content: '* {line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important} p{margin-block-end:2em!important} main{transition:opacity 1s;scroll-behavior:smooth}' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(page.getByRole('main')).toHaveCSS('scroll-behavior', 'auto');
  expect(await page.getByRole('main').evaluate(node => parseFloat(getComputedStyle(node).transitionDuration))).toBeLessThanOrEqual(.001);
});

test('an unavailable illustration keeps its alternative text and caption', async ({ page }) => {
  await page.route(/A01(?:-L)?-.*\.(?:avif|webp|jpeg)$/, route => route.abort());
  await page.goto('./');
  const img = page.locator('.hero-photo img');
  await expect(img).toHaveAttribute('alt', /arched timber doorway/);
  await expect(page.locator('.hero-photo figcaption')).toBeVisible();
  expect(await img.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBe(0);
  expect((await img.boundingBox())!.height).toBeGreaterThan(100);
});

test('enlarged mobile navigation stacks and the focused skip link leaves the disclosure unobscured', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('./');
  await page.addStyleTag({ content: ':root { font-size: 200%; }' });
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport({ ratio: 1 });
  const skipBox = await skip.boundingBox();
  const disclosureBox = await page.locator('[data-disclosure]').boundingBox();
  expect(skipBox!.y + skipBox!.height).toBeLessThanOrEqual(disclosureBox!.y);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  const summary = page.locator('.menu summary');
  await summary.click();
  const wordmark = await page.locator('.masthead .wordmark').boundingBox();
  expect((await summary.boundingBox())!.y).toBeGreaterThanOrEqual(wordmark!.y + wordmark!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('404 footer reaches the bottom of a tall viewport in normal flow', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('./404.html');
  const footer = page.getByRole('contentinfo');
  const box = await footer.boundingBox();
  expect(Math.round(box!.y + box!.height)).toBe(1000);
  expect(await footer.evaluate(node => getComputedStyle(node).position)).toBe('static');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('content, navigation, FAQ and sample remain usable', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./inquiries/');
    await expect(page.getByRole('heading', { name: 'Example summary' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Generate planning summary' })).toBeHidden();
    await page.locator('.menu summary').click();
    await page.locator('.menu').getByRole('link', { name: 'Stay', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Staying as a group');
    await page.goto('./faq/');
    await page.locator('#concept summary').first().click();
    await expect(page.locator('#concept details').first().locator('p')).toBeVisible();
    await page.goto('./gallery/');
    const imageLink = page.locator('#architecture figure a').first();
    await imageLink.focus();
    await expect(imageLink).toBeFocused();
    await expect(imageLink).toHaveAccessibleName(/cream-plastered farmhouse/);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\.webp$/);
  });
});

test('primary and footer links identify the current route at desktop and mobile sizes', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('./gallery/');
    if (width === 390) await page.locator('.menu summary').click();
    await expect(page.getByRole('navigation', { name: 'Primary' }).locator('a[aria-current="page"]')).toHaveText('Gallery');
    await expect(page.getByRole('navigation', { name: 'Explore' }).locator('a[aria-current="page"]')).toHaveText('Gallery');
    const supporting = page.getByRole('navigation', { name: 'Supporting' });
    await supporting.getByRole('link', { name: 'Privacy' }).click();
    await expect(supporting.locator('a[aria-current="page"]')).toHaveText('Privacy');
  }
});

test('homepage sample entry opens the dedicated inquiry', async ({ page }) => {
  await page.goto('./#inquiry');
  await expect(page.locator('select')).toHaveCount(0);
  await page.getByRole('link', { name: 'Try the sample inquiry', exact: true }).click();
  await expect(page).toHaveURL(/inquiries\/$/);
  await expect(page.getByRole('combobox')).toHaveCount(3);
});
