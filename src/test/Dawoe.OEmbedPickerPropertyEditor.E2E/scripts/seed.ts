// Seeds the scenario the E2E tests rely on into a running Website-V18 site:
// two OEmbed Picker data types, the oEmbedTestPage template and document type, and the
// published "OEmbed Test" document. Run once against a fresh database, after
// `npx playwright test --project setup` has stored the backoffice login in .auth/user.json:
//
//   npm run seed
//
// The values are fake on purpose: *.example.test never resolves, so nothing is fetched from a
// real oEmbed provider. The srcdoc markup is entity-escaped so the iframe tag stays valid HTML.
import 'dotenv/config';
import { chromium } from '@playwright/test';
import { existsSync, readFileSync } from 'fs';
import { randomUUID } from 'crypto';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const storageState = join(__dirname, '../.auth/user.json');
const viewPath = join(__dirname, '../../../../test-sites/Website-V18/Views/oEmbedTestPage.cshtml');
const umbracoUrl = process.env.UMBRACO_URL ?? 'https://localhost:44350';

// The Umbraco testhelpers read the URL when they are loaded, so set it before importing them.
process.env.URL = umbracoUrl;
process.env.STORAGE_STATE_PATH = storageState;
const { ApiHelpers } = await import('@umbraco-cms/acceptance-test-helpers');

const editorAlias = 'Dawoe.OEmbedPickerPropertyEditor';
const editorUiAlias = 'Dawoe.OEmbedPickerPropertyEditor.Ui';
const documentName = 'OEmbed Test';

const fakeVideo = (name: string, width: number, height: number) => ({
  url: `https://videos.example.test/${name}`,
  width,
  height,
  preview: `<iframe width="${width}" height="${height}" srcdoc="&lt;p&gt;fake video ${name}&lt;/p&gt;" src="https://player.example.test/${name}" title="Fake ${name}"></iframe>`,
});

const singleEmbed = [fakeVideo('one', 560, 315)];
const multipleEmbed = [fakeVideo('one', 560, 315), fakeVideo('two', 560, 315), fakeVideo('one', 640, 360)];
const requiredEmbed = [
  {
    url: 'https://social.example.test/post/1',
    width: 0,
    height: 0,
    preview:
      '<blockquote class="fake-post"><p>fake post</p></blockquote><script src="https://social.example.test/widgets.js"></script>',
  },
];

if (!existsSync(storageState)) {
  throw new Error(`No login state at ${storageState}. Run "npx playwright test --project setup" first.`);
}

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ storageState, ignoreHTTPSErrors: true });
  const page = await context.newPage();
  const api = new ApiHelpers(page);
  await api.isLoginStateValid();

  // The seed is not idempotent: a run that failed halfway leaves part of the scenario behind.
  // On a failed run, stop the site, delete the database (umbraco/Data/Umbraco.sqlite.db*) and start over.
  if (await api.document.doesNameExist(documentName)) {
    throw new Error(`"${documentName}" already exists: seed only runs against a fresh database.`);
  }

  // The Starter Kit installs its content unpublished. Publish it, so "OEmbed Test" is not the first
  // published root node (Umbraco serves that one at "/") and gets the URL /oembed-test/.
  const home = await api.document.getByName('Home');
  if (!home) {
    throw new Error('No "Home" document: the Starter Kit content is missing, so "OEmbed Test" would be served at "/".');
  }
  const response = await api.put(`${api.baseUrl}/umbraco/management/api/v1/document/${home.id}/publish-with-descendants`, {
    includeUnpublishedDescendants: true,
    cultures: [],
  });
  if (!response.ok()) {
    throw new Error(`Publishing the Starter Kit content answered ${response.status()}: ${await response.text()}`);
  }
  const { taskId } = await response.json();
  for (let attempt = 0; ; attempt++) {
    const result = await api.get(
      `${api.baseUrl}/umbraco/management/api/v1/document/${home.id}/publish-with-descendants/result/${taskId}`,
    );
    if (result.ok() && (await result.json()).isComplete) {
      break;
    }
    if (attempt >= 60) {
      throw new Error(`Publishing the Starter Kit content did not finish (last answer ${result.status()}).`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  // The helper types every configuration value as a string; allowMultiple is a boolean.
  const singleDataTypeId = await api.dataType.create('OEmbed Picker (single)', editorAlias, editorUiAlias, [
    { alias: 'allowMultiple', value: false as unknown as string },
  ]);
  const multipleDataTypeId = await api.dataType.create('OEmbed Picker (multiple)', editorAlias, editorUiAlias, [
    { alias: 'allowMultiple', value: true as unknown as string },
  ]);

  const templateId = await api.template.create('OEmbed Test Page', 'oEmbedTestPage', readFileSync(viewPath, 'utf8'));

  const groupId = randomUUID();
  const property = (sortOrder: number, alias: string, name: string, dataTypeId: string, mandatory = false) => ({
    id: randomUUID(),
    container: { id: groupId },
    sortOrder,
    alias,
    name,
    description: '',
    dataType: { id: dataTypeId },
    variesByCulture: false,
    variesBySegment: false,
    validation: { mandatory, mandatoryMessage: null, regEx: null, regExMessage: null },
    appearance: { labelOnTop: false },
  });

  const documentTypeId = await api.documentType.create({
    alias: 'oEmbedTestPage',
    name: 'OEmbed Test Page',
    description: '',
    icon: 'icon-video',
    allowedAsRoot: true,
    allowedInLibrary: false,
    variesByCulture: false,
    variesBySegment: false,
    collection: null,
    isElement: false,
    properties: [
      property(0, 'singleEmbed', 'Single embed', singleDataTypeId),
      property(1, 'multipleEmbed', 'Multiple embed', multipleDataTypeId),
      property(2, 'requiredEmbed', 'Required embed', singleDataTypeId, true),
    ],
    containers: [{ id: groupId, parent: null, name: 'Content', type: 'Group', sortOrder: 0 }],
    allowedDocumentTypes: [],
    compositions: [],
    id: randomUUID(),
    folder: null,
    allowedTemplates: [{ id: templateId }],
    defaultTemplate: { id: templateId },
    cleanup: { preventCleanup: false, keepAllVersionsNewerThanDays: null, keepLatestVersionPerDayForDays: null },
  });

  const value = (alias: string, items: unknown) => ({ alias, value: items, culture: null, segment: null });
  const documentId = await api.document.create({
    id: randomUUID(),
    parent: null,
    documentType: { id: documentTypeId },
    template: { id: templateId },
    variants: [{ culture: null, segment: null, name: documentName }],
    values: [
      value('singleEmbed', singleEmbed),
      value('multipleEmbed', multipleEmbed),
      value('requiredEmbed', requiredEmbed),
    ],
  });

  const publishStatus = await api.document.publish(documentId);
  if (publishStatus !== 200) {
    throw new Error(`Publishing "${documentName}" answered ${publishStatus}.`);
  }

  // The tests and the front-end template expect this URL; anything else means the content tree is not as expected.
  const documentUrl = await api.document.getDocumentUrl(documentId);
  if (documentUrl !== '/oembed-test/') {
    throw new Error(`"${documentName}" is served at "${documentUrl}", expected "/oembed-test/".`);
  }

  console.log(`Seeded "${documentName}" (${documentId}) at ${documentUrl}`);
} finally {
  await browser.close();
}
