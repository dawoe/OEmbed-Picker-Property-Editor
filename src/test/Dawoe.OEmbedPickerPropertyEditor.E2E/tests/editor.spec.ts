import { expect, type Locator, type Page } from '@playwright/test';
import { test, type ApiHelpers } from '@umbraco-cms/acceptance-test-helpers';
import { randomUUID } from 'crypto';

// The OEmbed Picker property editor in the document workspace (logged in through auth.setup.ts).
//
// Read-only tests open the seeded "OEmbed Test" document (scripts/seed.ts). Tests that save create their own
// oEmbedTestPage document in beforeEach and delete it in afterEach, so the seeded scenario never changes.
// Their multiple value uses three distinct URLs: the current client keys items by URL.

const SEEDED_DOCUMENT = 'OEmbed Test';
const OWN_DOCUMENT = 'OEmbed E2E editor';
const DOCUMENT_TYPE = 'OEmbed Test Page';

const video = (name: string) => `https://videos.example.test/${name}`;

const fakeVideo = (name: string) => ({
  url: video(name),
  width: 560,
  height: 315,
  preview: `<iframe width="560" height="315" srcdoc="&lt;p&gt;fake video ${name}&lt;/p&gt;" src="https://player.example.test/${name}" title="Fake ${name}"></iframe>`,
});

// The seeded script-only value. requiredEmbed is mandatory, so a document without it cannot be saved.
const requiredEmbed = [
  {
    url: 'https://social.example.test/post/1',
    width: 0,
    height: 0,
    preview:
      '<blockquote class="fake-post"><p>fake post</p></blockquote><script src="https://social.example.test/widgets.js"></script>',
  },
];

function property(page: Page, alias: string): Locator {
  return page.getByTestId(`property:${alias}`);
}

function cards(page: Page, alias: string): Locator {
  return property(page, alias).locator('uui-card-media');
}

async function openDocument(page: Page, id: string): Promise<void> {
  await page.goto(`/umbraco/section/content/workspace/document/edit/${id}`);
  await expect(property(page, 'multipleEmbed').locator('dawoe-input-ombed')).toBeVisible({ timeout: 30_000 });
}

/** Clicks Save and waits for the document update to succeed. */
async function save(page: Page, id: string): Promise<void> {
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === 'PUT' &&
      response.url().endsWith(`/umbraco/management/api/v1/document/${id}`) &&
      response.status() === 200,
  );
  await page.getByTestId('workspace-action:Umb.WorkspaceAction.Document.Save').click();
  await saved;
}

/** The URLs of the multipleEmbed cards, in the order the editor shows them. */
async function shownUrls(page: Page): Promise<(string | null)[]> {
  return cards(page, 'multipleEmbed').evaluateAll((els) => els.map((el) => el.getAttribute('detail')));
}

/**
 * Drags the multipleEmbed card `source` onto the left half of the card `target` (an earlier card) with the
 * mouse, so the sorter places it at the position of `target`.
 *
 * Not locator.dragTo: the sorter only moves an item in an animation frame after a dragover, and dragTo
 * drops right after its last move, so the drop came before the move and nothing changed (8 of 8 runs,
 * also with `steps`). Here the button stays down and the pointer is nudged (each nudge is a new dragover)
 * until the editor shows the source at its new position; only then is it dropped.
 */
async function dragCardOnto(page: Page, source: Locator, target: Locator): Promise<void> {
  const sourceUrl = await source.getAttribute('detail');
  const targetIndex = (await shownUrls(page)).indexOf(await target.getAttribute('detail'));
  const from = (await source.boundingBox())!;
  const to = (await target.boundingBox())!;
  const x = to.x + to.width / 4;
  const y = to.y + to.height / 2;

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 5 });
  let nudge = 0;
  await expect(async () => {
    nudge = 1 - nudge;
    await page.mouse.move(x + nudge, y);
    expect((await shownUrls(page)).indexOf(sourceUrl)).toBe(targetIndex);
  }).toPass({ timeout: 10_000, intervals: [50] });
  await page.mouse.up();
}

/** The URLs of the stored multipleEmbed value, read through the Management API. */
async function storedUrls(umbracoApi: ApiHelpers, id: string): Promise<string[]> {
  const document = await umbracoApi.document.get(id);
  const value = document.values.find((v: { alias: string }) => v.alias === 'multipleEmbed')?.value ?? [];
  return value.map((item: { url: string }) => item.url);
}

test.describe('seeded document', () => {
  let documentId: string;

  test.beforeEach(async ({ umbracoApi, page }) => {
    documentId = (await umbracoApi.document.getByName(SEEDED_DOCUMENT)).id;
    await openDocument(page, documentId);
  });

  test('seeded_document_shows_preview_cards', async ({ page }) => {
    await expect(cards(page, 'singleEmbed')).toHaveCount(1);
    await expect(cards(page, 'multipleEmbed')).toHaveCount(3);
    await expect(cards(page, 'requiredEmbed')).toHaveCount(1);

    // The card shows the stored preview markup.
    await expect(cards(page, 'singleEmbed').locator('iframe')).toHaveAttribute('src', 'https://player.example.test/one');
    await expect(cards(page, 'requiredEmbed').locator('blockquote.fake-post')).toHaveCount(1);
  });

  test('single_with_value_has_no_add_button', async ({ page }) => {
    await expect(property(page, 'singleEmbed').locator('#btn-add')).toHaveCount(0);
    await expect(property(page, 'requiredEmbed').locator('#btn-add')).toHaveCount(0);
    // The multiple picker keeps its add button, so the locator itself is right.
    await expect(property(page, 'multipleEmbed').locator('#btn-add')).toBeVisible();
  });
});

test.describe('own document', () => {
  // Large enough that the three cards share one row above the workspace footer: at 1280x720 the
  // third card sits partly under the footer.
  test.use({ viewport: { width: 1600, height: 1200 } });

  let documentId: string;

  test.beforeEach(async ({ umbracoApi, page }) => {
    await umbracoApi.document.ensureNameNotExists(OWN_DOCUMENT);
    const documentType = await umbracoApi.documentType.getByName(DOCUMENT_TYPE);
    const value = (alias: string, items: unknown) => ({ alias, value: items, culture: null, segment: null });
    documentId = await umbracoApi.document.create({
      id: randomUUID(),
      parent: null,
      documentType: { id: documentType.id },
      template: null,
      variants: [{ culture: null, segment: null, name: OWN_DOCUMENT }],
      values: [
        value('multipleEmbed', [fakeVideo('one'), fakeVideo('two'), fakeVideo('three')]),
        value('requiredEmbed', requiredEmbed),
      ],
    });
    expect(documentId).toBeTruthy();
    await openDocument(page, documentId);
    await expect(cards(page, 'multipleEmbed')).toHaveCount(3);
  });

  test.afterEach(async ({ umbracoApi }) => {
    await umbracoApi.document.ensureNameNotExists(OWN_DOCUMENT);
  });

  test('remove_item_and_save', async ({ page, umbracoApi }) => {
    await cards(page, 'multipleEmbed').nth(1).getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(cards(page, 'multipleEmbed')).toHaveCount(2);

    await save(page, documentId);
    await page.reload();
    await expect(cards(page, 'multipleEmbed')).toHaveCount(2);

    await expect.poll(() => storedUrls(umbracoApi, documentId)).toEqual([video('one'), video('three')]);
    await expect.poll(() => shownUrls(page)).toEqual([video('one'), video('three')]);
  });

  test('reorder_and_save', async ({ page, umbracoApi }) => {
    const card = (name: string) => cards(page, 'multipleEmbed').and(page.locator(`[detail="${video(name)}"]`));

    await dragCardOnto(page, card('three'), card('one'));
    await expect.poll(() => shownUrls(page)).toEqual([video('three'), video('one'), video('two')]);

    await save(page, documentId);
    await page.reload();
    await expect(cards(page, 'multipleEmbed')).toHaveCount(3);

    await expect.poll(() => storedUrls(umbracoApi, documentId)).toEqual([video('three'), video('one'), video('two')]);
    await expect.poll(() => shownUrls(page)).toEqual([video('three'), video('one'), video('two')]);
  });
});
