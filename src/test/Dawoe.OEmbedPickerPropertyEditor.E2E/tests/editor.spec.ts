import { expect, type Locator, type Page } from '@playwright/test';
import { test, type ApiHelpers } from '@umbraco-cms/acceptance-test-helpers';
import { randomUUID } from 'crypto';

// The OEmbed Picker property editor in the document workspace (logged in through auth.setup.ts).
//
// Read-only tests open the seeded "OEmbed Test" document (scripts/seed.ts). Tests that save create their own
// oEmbedTestPage document in beforeEach and delete it in afterEach, so the seeded scenario never changes.
// Cards and their buttons are found by the client's data-mark attributes, so the tests do not depend on the
// backoffice language.

const SEEDED_DOCUMENT = 'OEmbed Test';
const OWN_DOCUMENT = 'OEmbed E2E editor';
const DUPLICATES_DOCUMENT = 'OEmbed E2E duplicates';
const REQUIRED_DOCUMENT = 'OEmbed E2E required';
const DOCUMENT_TYPE = 'OEmbed Test Page';

const video = (name: string) => `https://videos.example.test/${name}`;

const fakeVideo = (name: string, width = 560, height = 315) => ({
	url: video(name),
	width,
	height,
	preview: `<iframe width="${width}" height="${height}" srcdoc="&lt;p&gt;fake video ${name}&lt;/p&gt;" src="https://player.example.test/${name}" title="Fake ${name}"></iframe>`,
});

// The seeded script-only value. requiredEmbed is mandatory, so a document without it cannot be published.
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
	return property(page, alias).getByTestId('oembed-card');
}

function addButton(page: Page, alias: string): Locator {
	return property(page, alias).getByTestId('oembed-add');
}

async function openDocument(page: Page, id: string): Promise<void> {
	await page.goto(`/umbraco/section/content/workspace/document/edit/${id}`);
	await expect(property(page, 'multipleEmbed').locator('dawoe-input-oembed')).toBeVisible({ timeout: 30_000 });
}

/**
 * Creates an unpublished oEmbedTestPage document with this multipleEmbed value and, unless `required` is null,
 * requiredEmbed filled; returns its id. The Management API saves a document with an empty mandatory property.
 */
async function createDocument(
	umbracoApi: ApiHelpers,
	name: string,
	multipleEmbed: unknown[],
	required: unknown[] | null = requiredEmbed,
): Promise<string> {
	await umbracoApi.document.ensureNameNotExists(name);
	const documentType = await umbracoApi.documentType.getByName(DOCUMENT_TYPE);
	const value = (alias: string, items: unknown) => ({ alias, value: items, culture: null, segment: null });
	const id = await umbracoApi.document.create({
		id: randomUUID(),
		parent: null,
		documentType: { id: documentType.id },
		template: null,
		variants: [{ culture: null, segment: null, name }],
		values: [value('multipleEmbed', multipleEmbed), ...(required ? [value('requiredEmbed', required)] : [])],
	});
	expect(id).toBeTruthy();
	return id;
}

/** The box of a card, or a clear error when it has none (not rendered or not visible). */
async function box(card: Locator, what: string): Promise<{ x: number; y: number; width: number; height: number }> {
	const result = await card.boundingBox();
	if (!result) throw new Error(`The ${what} card has no bounding box: it is not rendered or not visible.`);
	return result;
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

/** The src of each card's preview frame, in card order. A card loads the embed iframe's own src. */
async function frameSrcs(cardList: Locator): Promise<(string | null)[]> {
	return cardList.locator('iframe').evaluateAll((frames) => frames.map((frame) => frame.getAttribute('src')));
}

/**
 * The fake player never resolves, so the test serves it: https://player.example.test/<name> answers with
 * "fake video <name>". Nothing reaches the internet.
 */
async function servePlayer(page: Page) {
	await page.route('https://player.example.test/**', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: `<p>fake video ${new URL(route.request().url()).pathname.slice(1)}</p>`,
		}),
	);
}

test.beforeEach(async ({ page }) => {
	await servePlayer(page);
});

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
	const from = await box(source, 'source');
	const to = await box(target, 'target');
	const x = to.x + to.width / 4;
	const y = to.y + to.height / 2;

	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
	await page.mouse.down();
	await page.mouse.move(x, y, { steps: 5 });
	let nudge = 0;
	await expect(async () => {
		nudge = 1 - nudge;
		await page.mouse.move(x + nudge, y);
		expect((await shownUrls(page)).indexOf(sourceUrl), 'drag did not move the card').toBe(targetIndex);
	}).toPass({ timeout: 10_000, intervals: [50] });
	await page.mouse.up();
}

/** The validity state the property's picker element reports (it is a form control), or undefined if it has none. */
async function validity(page: Page, alias: string): Promise<Partial<ValidityState> | undefined> {
	return property(page, alias)
		.locator('dawoe-oembed-picker')
		.evaluate((el) => {
			const state = (el as HTMLElement & { validity?: ValidityState }).validity;
			return state ? { valid: state.valid, valueMissing: !!state.valueMissing } : undefined;
		});
}

/** The stored multipleEmbed value, read through the Management API. */
async function storedItems(umbracoApi: ApiHelpers, id: string): Promise<{ url: string; width: number; height: number }[]> {
	const document = await umbracoApi.document.get(id);
	return document.values.find((v: { alias: string }) => v.alias === 'multipleEmbed')?.value ?? [];
}

/** The URLs of the stored multipleEmbed value. */
async function storedUrls(umbracoApi: ApiHelpers, id: string): Promise<string[]> {
	return (await storedItems(umbracoApi, id)).map((item) => item.url);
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

		// A video card loads the embed iframe's src in its sandboxed preview frame, and the player renders there.
		await expect.poll(() => frameSrcs(cards(page, 'singleEmbed'))).toEqual(['https://player.example.test/one']);
		const preview = cards(page, 'singleEmbed').locator('iframe').contentFrame();
		await expect(preview.getByText('fake video one')).toBeVisible();

		// The script-only embed has no frame: its card shows the fallback, not the stored markup.
		await expect(cards(page, 'requiredEmbed').getByTestId('oembed-fallback')).toHaveCount(1);
		await expect(cards(page, 'requiredEmbed').locator('blockquote.fake-post')).toHaveCount(0);
	});

	test('preview_iframe_runs_on_the_provider_origin', async ({ page }) => {
		// singleEmbed has one video and multipleEmbed three; requiredEmbed is script-only and has no frame.
		const frames = page.getByTestId('oembed-card').locator('iframe');
		await expect(frames).toHaveCount(4);
		const attributes = await frames.evaluateAll((els) =>
			els.map((el) => ({ sandbox: el.getAttribute('sandbox'), srcdoc: el.hasAttribute('srcdoc') })),
		);
		expect(attributes).toEqual(
			Array(4).fill({ sandbox: 'allow-scripts allow-same-origin allow-presentation allow-popups', srcdoc: false }),
		);

		// The frame runs on the provider's origin, so it cannot reach the backoffice.
		await expect(cards(page, 'singleEmbed').locator('iframe').contentFrame().getByText('fake video one')).toBeVisible();
		const frame = await cards(page, 'singleEmbed').locator('iframe').elementHandle().then((el) => el!.contentFrame());
		expect(
			await frame!.evaluate(() => {
				try {
					return window.parent.document ? 'backoffice reachable' : 'blocked';
				} catch {
					return `blocked on ${window.location.origin}`;
				}
			}),
		).toBe('blocked on https://player.example.test');
	});

	test('script_only_embed_shows_card', async ({ page }) => {
		const card = cards(page, 'requiredEmbed');
		await expect(card).toHaveCount(1);
		await expect(card.getByTestId('oembed-fallback')).toContainText('social.example.test');
		await expect(card.locator('iframe')).toHaveCount(0);

		// None of the stored markup reaches the backoffice DOM: no script element anywhere in this property's
		// picker, walking every shadow root, and the widget script is nowhere on the page.
		const scripts = await property(page, 'requiredEmbed').evaluate((root) => {
			const count = (node: Element | ShadowRoot): number =>
				[...node.querySelectorAll('*')].reduce(
					(n, el) => n + (el.tagName === 'SCRIPT' ? 1 : 0) + (el.shadowRoot ? count(el.shadowRoot) : 0),
					0,
				);
			return count(root) + (root.shadowRoot ? count(root.shadowRoot) : 0);
		});
		expect(scripts).toBe(0);
		await expect(page.locator('script[src*="social.example.test"]')).toHaveCount(0);
	});

	test('single_with_value_has_no_add_button', async ({ page }) => {
		// The single picker has rendered its card, so the missing button below is not a timing accident.
		await expect(cards(page, 'singleEmbed')).toHaveCount(1);
		await expect(addButton(page, 'singleEmbed')).toHaveCount(0);
		await expect(addButton(page, 'requiredEmbed')).toHaveCount(0);
		// The multiple picker keeps its add button, so the locator itself is right.
		await expect(addButton(page, 'multipleEmbed')).toBeVisible();
	});
});

test.describe('own document', () => {
	// Large enough that the three cards share one row above the workspace footer: at 1280x720 the
	// third card sits partly under the footer.
	test.use({ viewport: { width: 1600, height: 1200 } });

	let documentId: string;

	test.beforeEach(async ({ umbracoApi, page }) => {
		documentId = await createDocument(umbracoApi, OWN_DOCUMENT, [fakeVideo('one'), fakeVideo('two'), fakeVideo('three')]);
		await openDocument(page, documentId);
		await expect(cards(page, 'multipleEmbed')).toHaveCount(3);
	});

	test.afterEach(async ({ umbracoApi }) => {
		await umbracoApi.document.ensureNameNotExists(OWN_DOCUMENT);
	});

	test('remove_item_and_save', async ({ page, umbracoApi }) => {
		await cards(page, 'multipleEmbed').nth(1).getByTestId('oembed-remove').click();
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

test.describe('own document with duplicate urls', () => {
	test.use({ viewport: { width: 1600, height: 1200 } });

	let documentId: string;

	test.beforeEach(async ({ umbracoApi, page }) => {
		// The same URL twice, at different sizes. The second has its own player src, so the cards can be told apart.
		documentId = await createDocument(umbracoApi, DUPLICATES_DOCUMENT, [
			fakeVideo('one'),
			{ ...fakeVideo('one', 640, 360), preview: fakeVideo('one-large', 640, 360).preview },
		]);
		await openDocument(page, documentId);
		await expect(cards(page, 'multipleEmbed')).toHaveCount(2);
	});

	test.afterEach(async ({ umbracoApi }) => {
		await umbracoApi.document.ensureNameNotExists(DUPLICATES_DOCUMENT);
	});

	test('remove_duplicate_url_removes_clicked_card', async ({ page, umbracoApi }) => {
		/** The player srcs of the cards, in the order the editor shows them. */
		const shownSrcs = () => frameSrcs(cards(page, 'multipleEmbed'));
		await expect.poll(shownSrcs).toEqual(['https://player.example.test/one', 'https://player.example.test/one-large']);

		await cards(page, 'multipleEmbed').nth(1).getByTestId('oembed-remove').click();
		await expect(cards(page, 'multipleEmbed')).toHaveCount(1);
		await expect.poll(shownSrcs).toEqual(['https://player.example.test/one']);

		await save(page, documentId);
		await expect
			.poll(() => storedItems(umbracoApi, documentId))
			.toEqual([expect.objectContaining({ url: video('one'), width: 560, height: 315 })]);

		await page.reload();
		await expect(cards(page, 'multipleEmbed')).toHaveCount(1);
		await expect.poll(shownSrcs).toEqual(['https://player.example.test/one']);
	});
});

test.describe('own document without the required value', () => {
	let documentId: string;

	test.beforeEach(async ({ umbracoApi, page }) => {
		documentId = await createDocument(umbracoApi, REQUIRED_DOCUMENT, [fakeVideo('one')], null);
		await openDocument(page, documentId);
		await expect(addButton(page, 'requiredEmbed')).toBeVisible();
		await expect(cards(page, 'requiredEmbed')).toHaveCount(0);
	});

	test.afterEach(async ({ umbracoApi }) => {
		await umbracoApi.document.ensureNameNotExists(REQUIRED_DOCUMENT);
	});

	test('required_empty_property_shows_message', async ({ page, umbracoApi }) => {
		// The editor itself (not only the server) knows the mandatory property is missing its value.
		await expect.poll(() => validity(page, 'requiredEmbed')).toMatchObject({ valid: false, valueMissing: true });
		await expect.poll(() => validity(page, 'multipleEmbed')).toMatchObject({ valid: true });

		await page.getByTestId('workspace-action:Umb.WorkspaceAction.Document.SaveAndPublish').click();

		// Umbraco's own required UI, checked without depending on the backoffice language: the property layout is
		// marked invalid and its validation message (the property editor's message, shown under the editor) is filled.
		const layout = property(page, 'requiredEmbed').locator('umb-property-layout');
		await expect(layout).toHaveAttribute('invalid', '');
		await expect(layout.locator('umb-form-validation-message #messages')).toHaveText(/\S/);
		// The other properties are valid.
		await expect(property(page, 'multipleEmbed').locator('umb-form-validation-message #messages')).not.toHaveText(/\S/);

		// Nothing was published.
		expect(await umbracoApi.document.isDocumentPublished(documentId)).toBe(false);
	});
});
