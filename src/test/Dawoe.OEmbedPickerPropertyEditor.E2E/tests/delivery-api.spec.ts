import { test, expect, type APIRequestContext } from '@playwright/test';

// The Delivery API output of the seeded "OEmbed Test" document (scripts/seed.ts). The Delivery API is
// enabled with public access in the test site's appsettings.json, so no API key is needed.

const ITEM_PATH = '/umbraco/delivery/api/v2/content/item/oembed-test';

type DeliveryItem = { embedCode: string; url: string; width: number; height: number; preview: string };

async function getProperties(request: APIRequestContext): Promise<Record<string, unknown>> {
  const response = await request.get(ITEM_PATH);
  expect(response.status()).toBe(200);
  const content = await response.json();
  expect(content.route.path).toBe('/oembed-test/');
  return content.properties;
}

test('item_has_embedCode_and_size', async ({ request }) => {
  const properties = await getProperties(request);
  const single = properties.singleEmbed as DeliveryItem;

  expect(single.url).toBe('https://videos.example.test/one');
  expect(single.width).toBe(560);
  expect(single.height).toBe(315);
  expect(single.embedCode).toContain('src="https://player.example.test/one"');
  expect(single.embedCode).toContain('srcdoc="&lt;p&gt;fake video one&lt;/p&gt;"');
});

test('multiple_is_array_of_three', async ({ request }) => {
  const properties = await getProperties(request);
  const multiple = properties.multipleEmbed as DeliveryItem[];

  expect(Array.isArray(multiple)).toBe(true);
  expect(multiple.map((item) => [item.url, item.width, item.height])).toEqual([
    ['https://videos.example.test/one', 560, 315],
    ['https://videos.example.test/two', 560, 315],
    ['https://videos.example.test/one', 640, 360],
  ]);
  for (const item of multiple) {
    expect(item.embedCode).toContain('<iframe');
  }
});
