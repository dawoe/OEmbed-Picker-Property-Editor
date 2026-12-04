import { expect, type Locator, type Page } from '@playwright/test';
import { test, type ApiHelpers } from '@umbraco-cms/acceptance-test-helpers';

// The OEmbed Picker data type configuration in the Settings section (logged in through auth.setup.ts).
//
// The seeded data types (scripts/seed.ts) are only read. The test that saves works on its own data type,
// created in beforeEach and deleted in afterEach.

const EDITOR_ALIAS = 'Dawoe.OEmbedPickerPropertyEditor';
const EDITOR_UI_ALIAS = 'Dawoe.OEmbedPickerPropertyEditor.Ui';
const SEEDED_MULTIPLE = 'OEmbed Picker (multiple)';
const OWN_DATA_TYPE = 'OEmbed E2E data type';

async function openDataType(page: Page, id: string): Promise<Locator> {
  await page.goto(`/umbraco/section/settings/workspace/data-type/edit/${id}`);
  const allowMultiple = page.getByTestId('property:allowMultiple').locator('uui-toggle');
  await expect(allowMultiple).toBeVisible({ timeout: 30_000 });
  return allowMultiple;
}

/** The stored allowMultiple value, read through the Management API. */
async function storedAllowMultiple(umbracoApi: ApiHelpers, id: string): Promise<unknown> {
  const dataType = await umbracoApi.dataType.get(id);
  return dataType.values.find((v: { alias: string }) => v.alias === 'allowMultiple')?.value;
}

test('multiple_data_type_shows_allow_multiple_on', async ({ page, umbracoApi }) => {
  const dataType = await umbracoApi.dataType.getByName(SEEDED_MULTIPLE);
  const allowMultiple = await openDataType(page, dataType.id);

  await expect(allowMultiple).toHaveJSProperty('checked', true);
});

test.describe('own data type', () => {
  let dataTypeId: string;

  test.beforeEach(async ({ umbracoApi }) => {
    await umbracoApi.dataType.ensureNameNotExists(OWN_DATA_TYPE);
    // The helper types every configuration value as a string; allowMultiple is a boolean.
    dataTypeId = await umbracoApi.dataType.create(OWN_DATA_TYPE, EDITOR_ALIAS, EDITOR_UI_ALIAS, [
      { alias: 'allowMultiple', value: false as unknown as string },
    ]);
    expect(dataTypeId).toBeTruthy();
  });

  test.afterEach(async ({ umbracoApi }) => {
    await umbracoApi.dataType.ensureNameNotExists(OWN_DATA_TYPE);
  });

  test('toggle_allow_multiple_and_save', async ({ page, umbracoApi }) => {
    const allowMultiple = await openDataType(page, dataTypeId);
    await expect(allowMultiple).toHaveJSProperty('checked', false);

    await allowMultiple.click();
    await expect(allowMultiple).toHaveJSProperty('checked', true);

    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        response.url().endsWith(`/umbraco/management/api/v1/data-type/${dataTypeId}`) &&
        response.status() === 200,
    );
    await page.getByTestId('workspace-action:Umb.WorkspaceAction.DataType.Save').click();
    await saved;

    await expect.poll(() => storedAllowMultiple(umbracoApi, dataTypeId)).toBe(true);

    // The workspace shows the saved value after a reload.
    await page.reload();
    await expect(page.getByTestId('property:allowMultiple').locator('uui-toggle')).toHaveJSProperty('checked', true);
  });
});
