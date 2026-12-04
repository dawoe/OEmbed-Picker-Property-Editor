import { test, expect, type Page } from '@playwright/test';

// The published "OEmbed Test" page (scripts/seed.ts) rendered by Views/oEmbedTestPage.cshtml: containers
// #single, #multiple and #required, each item a div.oembed-item with data-src="@item.GetEmbedSrc()".
//
// The embed markup points at *.example.test, which never resolves. Those requests are aborted, so the
// page loads the same way with or without network access.

const PAGE_PATH = '/oembed-test/';

async function openPage(page: Page): Promise<void> {
  await page.route(/^https?:\/\/[^/]*\.example\.test\//, (route) => route.abort());
  const response = await page.goto(PAGE_PATH);
  expect(response?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('OEmbed Test');
}

test('renders_single_embed', async ({ page }) => {
  await openPage(page);

  const items = page.locator('#single .oembed-item');
  await expect(items).toHaveCount(1);
  // The embed code is written as markup, not as encoded text.
  const iframe = items.locator('iframe');
  await expect(iframe).toHaveCount(1);
  await expect(iframe).toHaveAttribute('src', 'https://player.example.test/one');
  await expect(iframe).toHaveAttribute('width', '560');
  await expect(iframe).toHaveAttribute('height', '315');
});

test('renders_three_multiple_embeds_in_order', async ({ page }) => {
  await openPage(page);

  const items = page.locator('#multiple .oembed-item');
  await expect(items).toHaveCount(3);
  expect(await items.evaluateAll((els) => els.map((el) => el.getAttribute('data-src')))).toEqual([
    'https://player.example.test/one',
    'https://player.example.test/two',
    'https://player.example.test/one',
  ]);
  // The third item is the 640x360 duplicate of the first URL.
  expect(await items.locator('iframe').evaluateAll((els) => els.map((el) => el.getAttribute('width')))).toEqual([
    '560',
    '560',
    '640',
  ]);
});

test('getEmbedSrc_on_page', async ({ page }) => {
  await openPage(page);

  // GetEmbedSrc returns the iframe src of an item's embed code.
  for (const item of await page.locator('#single .oembed-item, #multiple .oembed-item').all()) {
    await expect(item).toHaveAttribute('data-src', (await item.locator('iframe').getAttribute('src'))!);
  }
  await expect(page.locator('#single .oembed-item')).toHaveAttribute('data-src', 'https://player.example.test/one');

  // The script-only item has no iframe, so GetEmbedSrc returns an empty string.
  const required = page.locator('#required .oembed-item');
  await expect(required).toHaveCount(1);
  await expect(required.locator('iframe')).toHaveCount(0);
  await expect(required.locator('blockquote.fake-post')).toHaveCount(1);
  await expect(required).toHaveAttribute('data-src', '');
});
