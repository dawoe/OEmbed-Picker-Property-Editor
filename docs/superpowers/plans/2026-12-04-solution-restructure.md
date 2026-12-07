# Solution restructure, tests, pipelines, client clean-up and docs — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring the OEmbed Picker to the reference repo's foundation (layout, unit/integration/Vitest/E2E tests, CI, docs, CLAUDE.md), fix the server-side and client bugs the tests expose, without changing the three NuGet packages or the stored value.

**Architecture:** Five stages, each its own PR into `develop`, each leaving `develop` green: (1) move projects into `src/code`, `src/test`, `test-sites/` and harden CI with a package content check; (2) .NET unit and integration tests plus four server fixes; (3) Vitest and Playwright E2E against a committed scenario database, E2E in CI; (4) client improvements, driven by pure TypeScript modules tested in Vitest; (5) docs, README, CLAUDE.md, doc link check.

**Tech Stack:** .NET 10, Umbraco 18, NUnit 4 + Moq (unit), `Umbraco.Cms.Tests.Integration` + NUnit 3.14 (integration, SQLite), Lit + Vite + Vitest (client), Playwright + `@umbraco-cms/acceptance-test-helpers` (E2E), GitHub Actions, PowerShell check scripts.

**Spec:** `docs/superpowers/specs/2026-12-04-solution-restructure-design.md`
**Reference repo (read it, copy patterns from it):** `C:\forks\umbraco-page-not-found-tracker` ("the reference").

## Global Constraints

- Package IDs, assembly names and root namespaces stay: `Dawoe.OEmbedPickerPropertyEditor`, `Dawoe.OEmbedPickerPropertyEditor.Core`, `Dawoe.OEmbedPickerPropertyEditor.UI`. All three stay packable; everything else is `IsPackable=false`.
- Consumer range stays `Umbraco.Cms.Web.Website` `[18.0.0, 19.0.0)`. Test site, `Umbraco.Cms.Tests.Integration` and `@umbraco-cms/acceptance-test-helpers` pin **18.3.2** (same minor for all three).
- Stored value format unchanged: JSON array of `{ "url", "width", "height", "preview" }`. Aliases unchanged: data editor `Dawoe.OEmbedPickerPropertyEditor`, UI `Dawoe.OEmbedPickerPropertyEditor.Ui`, config key `allowMultiple`.
- Public C# surface unchanged (no removed/changed public members, no changed property types). Additive overloads are allowed.
- No test calls a real oEmbed provider. Fake URLs use the `.example.test` domain; fake markup never loads anything from the internet (use `iframe srcdoc`).
- Test credentials are the test site's unattended values: `admin@example.com` / `1234567890`. Never real ones.
- Beta: push to `develop` → MyGet (`secrets.MYGET_API_KEY`, `https://www.myget.org/F/dawoe-umbraco/api/v3/index.json`, suffix `beta-<run_number>`). Release: `workflow_dispatch` on `master` → nuget.org (`secrets.NUGET_KEY`).
- Existing C# style: StyleCop file headers (`// <copyright file="X.cs" company="Umbraco community">…`), `this.` qualification, nullable disabled in `Core`. Test projects: nullable enabled, no StyleCop.
- Move files with `git mv`. No package lock files (decided: not adopted).
- Branches: stage 1 on `feature/solution-restructure`; stage N on `feature/solution-restructure-<N>` cut from `develop` once stage N−1 is merged (from stage N−1's branch if not merged yet). One PR per stage into `develop`.

## Review Focus

1. **Values stored by older package versions** (width/height as strings like `"560"`, or `null`) must still render — not silently become "no value". Pinned in Task 4 (`Width_As_String_Is_Read`, `Null_Width_Reads_As_Zero`).
2. **Switching a data type between single and multiple** with content already saved: single shows the first item, multiple shows a one-item list. Pinned in Task 4 (`Single_DataType_With_Several_Items_Returns_First`, `Multiple_DataType_With_One_Object_Returns_List`).
3. **Duplicate URLs in a multiple picker**: remove/edit/reorder act on the clicked item, not the first with that URL. Pinned in Task 10 (`removeItem_Removes_Only_The_Keyed_Duplicate`, `reorder_Keeps_Duplicates_Distinct`).
4. **Preview markup that is script-only or contains quotes/`<script>`** must never run in the backoffice origin and must show a card. Pinned in Task 11 (`previewMode_ScriptOnly_Is_Card`, E2E `preview_iframe_is_sandboxed_without_same_origin`, `script_only_embed_shows_card`).
5. **Empty multiple property in Razor and Delivery API** must be an empty list, never `null`; empty single is `null`. Pinned in Task 4 and Task 6 (`Empty_Multiple_Is_Empty_Enumerable`, `DeliveryApi_Empty_Multiple_Is_Empty_Array`).

---

## Stage 1 — Restructure and pipelines (no behaviour change)

### Task 1: Record the package baseline

**Files:**
- Create: `docs/superpowers/plans/2026-12-04-package-baseline.txt`

- [ ] **Step 1: Build the client and pack the current solution**

Run (pwsh, repo root):
```
cd src/Dawoe.OEmbedPickerPropertyEditor.UI.Client; npm ci; npm run build; cd ../..
dotnet pack src -c Release -o $env:TEMP/oembed-baseline
```
Expected: three `.nupkg` files.

- [ ] **Step 2: Write every package's ID, version, dependencies and file entries to the baseline file**

Use `System.IO.Compression.ZipFile` to list entries and read each `.nuspec`. This file is the yardstick for Task 3's package check and for "nothing changed" in stage 1.

- [ ] **Step 3: Commit**

```
git add docs/superpowers/plans/2026-12-04-package-baseline.txt
git commit -m "chore: record NuGet package baseline before restructure"
```

### Task 2: Move projects to `src/code`, `test-sites/`

**Files:**
- Move: `src/Dawoe.OEmbedPickerPropertyEditor*` → `src/code/Dawoe.OEmbedPickerPropertyEditor*` (4 folders)
- Move: `testsites/V18` → `test-sites/Website-V18` (rename `V18.csproj` → `Website-V18.csproj`); `testsites/V17` → `test-sites/Website-V17` (rename csproj → `Website-V17.csproj`)
- Delete: `appveyor.bak`
- Modify: `src/Dawoe.OEmbedPickerPropertyEditor.slnx`, `src/Directory.Build.props`, `src/code/Dawoe.OEmbedPickerPropertyEditor/Dawoe.OEmbedPickerPropertyEditor.csproj` (refs unchanged relative — verify), `src/code/Dawoe.OEmbedPickerPropertyEditor.UI.Client/vite.config.ts` (`outDir` stays `../Dawoe.OEmbedPickerPropertyEditor.UI/wwwroot/App_Plugins/Dawoe.OEmbedPickerPropertyEditor` — verify), `test-sites/Website-V18/Website-V18.csproj`, `.gitignore`

- [ ] **Step 1: `git mv` the folders and the two test-site csproj files**

- [ ] **Step 2: Fix paths**
  - `src/Directory.Build.props`: `AdditionalFiles` → `$(MSBuildThisFileDirectory)stylecop.json`; icon `None Include` → `$(MSBuildThisFileDirectory)../Images/icon.png` (absolute via `MSBuildThisFileDirectory` so depth no longer matters).
  - `Website-V18.csproj`: `ProjectReference` → `..\..\src\code\Dawoe.OEmbedPickerPropertyEditor\Dawoe.OEmbedPickerPropertyEditor.csproj`; add `<IsPackable>false</IsPackable>`. Same for `Website-V17.csproj` (kept on disk only; not built).
  - `.gitignore`: add `src/code/Dawoe.OEmbedPickerPropertyEditor.UI/wwwroot/App_Plugins/`, `test-sites/*/umbraco/Data/TEMP/`, `test-sites/*/umbraco/Logs/`, `test-sites/*/wwwroot/media/`, `src/test/*/umbraco/`, `**/test-results/`, `**/playwright-report/`, `src/test/*E2E/.auth/`.

- [ ] **Step 3: Rewrite the slnx in the reference's shape**

Folders `/_BuildProps/` (`Directory.Build.props`, `Directory.Packages.props`, `.editorconfig`, `stylecop.json`, `../umbraco-marketplace.json`), `/code/` (the three csproj), `/test-sites/` (`../test-sites/Website-V18/Website-V18.csproj`, **built in Release too** — drop the `Build Solution="Release|*" Project="false"` line, CI runs the site with `--no-build`), `/test/` (empty for now).

- [ ] **Step 4: Verify the build and the site**

Run: `dotnet build src -c Release` → 0 errors. Run: `dotnet run --project test-sites/Website-V18` → site starts (unattended install on a fresh local DB is fine); stop it.

- [ ] **Step 5: Pack and diff against the baseline**

Run: `dotnet pack src -c Release -o $env:TEMP/oembed-after`, regenerate the listing as in Task 1 into a temp file, diff with the baseline. Expected: identical. Any difference is a bug in this task.

- [ ] **Step 6: Commit**

```
git commit -am "refactor: move projects to src/code and test-sites"
```

### Task 3: Package content check and pipelines

**Files:**
- Create: `.github/scripts/check-package.ps1`
- Modify: `.github/workflows/pr-validation.yml`, `.github/workflows/beta-release.yml`, `.github/workflows/release.yml`

**Interfaces:**
- Produces: `check-package.ps1 -PackageDirectory <dir>`; exits non-zero with a message listing what is wrong. Stage 4 (Task 12) extends it.

- [ ] **Step 1: Write `check-package.ps1`** (pattern: reference `.github/scripts/check-package.ps1`). Ignoring `*.snupkg`/`*.symbols.nupkg`, it asserts:
  - exactly three packages whose nuspec `<id>`s are the three Global Constraints IDs;
  - `Dawoe.OEmbedPickerPropertyEditor.Core` contains `lib/net10.0/Dawoe.OEmbedPickerPropertyEditor.Core.dll`;
  - `Dawoe.OEmbedPickerPropertyEditor.UI` contains `lib/net10.0/Dawoe.OEmbedPickerPropertyEditor.UI.dll`, `staticwebassets/App_Plugins/Dawoe.OEmbedPickerPropertyEditor/umbraco-package.json` and at least one `.js` under that folder;
  - the entry package's nuspec depends on `Dawoe.OEmbedPickerPropertyEditor.Core` and `Dawoe.OEmbedPickerPropertyEditor.UI`;
  - every package contains `icon.png`;
  - no file under the UI package's `App_Plugins` contains `localhost`.

- [ ] **Step 2: Prove it fails** — run it against an empty temp folder → non-zero, message "Expected 3 packages". Run it against the Task 2 pack output → passes.

- [ ] **Step 3: Rewrite the three workflows** in the reference's style (`permissions: contents: read`, `defaults.run.shell: pwsh`, `actions/checkout@v4`, `actions/setup-node@v4` with `node-version: '24.23.0'`, `actions/setup-dotnet@v4` `10.x`). Steps: `npm ci` → `npm run build` (working dir `src/code/Dawoe.OEmbedPickerPropertyEditor.UI.Client`) → `dotnet restore` → `dotnet build -c Release --no-restore` → `dotnet test -c Release --no-restore --no-build` (harmless with no test projects yet) → `dotnet pack -c Release --no-restore --output $NuGetDirectory` (no `--no-build`; see the reference's NETSDK1085 comment) → `check-package.ps1`. `pr-validation.yml` packs too. Beta and release keep their triggers, `if: github.ref == 'refs/heads/master'`, secrets, feeds and the separate `deploy` job using `actions/upload-artifact@v4`/`download-artifact@v4`.

- [ ] **Step 4: Verify locally** — run the same command sequence in pwsh from a clean `git clean -xfd -e node_modules` checkout; all succeed.

- [ ] **Step 5: Commit, push, open the stage 1 PR into `develop`**; CI green.

```
git add .github
git commit -m "ci: package content check, pack on every PR, current action versions"
```

---

## Stage 2 — .NET unit and integration tests, server fixes

### Task 4: Test infrastructure and value converter tests + fixes

**Files:**
- Create: `src/test/Directory.Build.props` (copy reference `src/test/Directory.Build.props`; add `<TargetFramework>net10.0</TargetFramework>`, `<ImplicitUsings>enable</ImplicitUsings>`, `<Nullable>enable</Nullable>`)
- Modify: `src/Directory.Packages.props` — add test packages with the reference's versions (`Microsoft.NET.Test.Sdk` 18.10.1, `NUnit` 4.4.0, `NUnit.Analyzers` 4.9.2, `NUnit3TestAdapter` 5.2.0, `coverlet.collector` 6.0.4, `coverlet.msbuild` 6.0.4, `Moq` 4.21.0, `Umbraco.Cms.Tests.Integration` `[18.3.2]`)
- Modify: `src/Directory.Build.props` — `InternalsVisibleTo` `$(AssemblyName).Tests`, `Dawoe.OEmbedPickerPropertyEditor.Integration.Tests`, `DynamicProxyGenAssembly2` (reference pattern)
- Create: `src/test/Dawoe.OEmbedPickerPropertyEditor.Core.Tests/Dawoe.OEmbedPickerPropertyEditor.Core.Tests.csproj` (refs Core)
- Create: `src/test/Dawoe.OEmbedPickerPropertyEditor.Core.Tests/ValueConverters/OEmbedPickerValueConverterTests.cs`
- Create: `src/code/Dawoe.OEmbedPickerPropertyEditor.Core/Serialization/LenientIntJsonConverter.cs`
- Modify: `src/code/Dawoe.OEmbedPickerPropertyEditor.Core/ValueConverters/OEmbedPickerValueConverter.cs`, `Models/OEmbedItemBase.cs`, `src/Dawoe.OEmbedPickerPropertyEditor.slnx` (`/test/` folder)

**Interfaces:**
- Produces: `public OEmbedPickerValueConverter(IJsonSerializer jsonSerializer, ILogger<OEmbedPickerValueConverter> logger)` marked `[ActivatorUtilitiesConstructor]`; the existing one-arg constructor stays (uses `NullLogger<OEmbedPickerValueConverter>.Instance`).
- Produces: `internal sealed class LenientIntJsonConverter : JsonConverter<int>` — reads number → value, numeric string → parsed value, `null`/empty/non-numeric string → `0`; writes number.

Test helper (in the test file): build `IPublishedPropertyType` with Moq — `EditorAlias = "Dawoe.OEmbedPickerPropertyEditor"`, `Alias = "embed"`, `DataType = new PublishedDataType(1, "Dawoe.OEmbedPickerPropertyEditor", "Dawoe.OEmbedPickerPropertyEditor.Ui", new Lazy<object>(() => new OEmbedPickerConfiguration { AllowMultiple = multiple }))`. Use Umbraco's real `SystemTextJsonSerializer` (construct it as Umbraco 18's own unit tests do). Fake item JSON: `{"url":"https://videos.example.test/one","width":560,"height":315,"preview":"<iframe srcdoc=\"one\" src=\"https://player.example.test/one\"></iframe>"}`.

- [ ] **Step 1: Write the tests** (one `[Test]` each; existing behaviour first, then fixes):
  - `IsConverter_True_For_Editor_Alias_Only` (alias match vs `Umbraco.TextBox`)
  - `PropertyValueType_Single_Is_OEmbedItem` / `_Multiple_Is_Enumerable` / `_Unknown_Configuration_Is_Single`; same three for `GetDeliveryApiPropertyValueType` (`OEmbedItemApi`)
  - `IsValue_Source_False_For_Null_Empty_Whitespace_And_EmptyArray` (`null`, `""`, `"  "`, `"[]"`, `" [ ] "`) — **fix**
  - `IsValue_Source_True_For_Item_Array`
  - `IsValue_Object_False_For_Null_And_Empty_Enumerable`, `IsValue_Object_True_For_Item`
  - `Single_Returns_Item_With_All_Fields`; `Multiple_Returns_All_Items_In_Order` (3 items)
  - `Empty_Single_Is_Null`; `Empty_Multiple_Is_Empty_Enumerable` (for `null`, `""`, `"[]"`) — Review Focus 5
  - `Invalid_Json_Single_Is_Null_And_Logs_Warning` (`"[{"`; Moq `ILogger` verifies one `LogLevel.Warning` whose message contains `embed`) — **fix**; `Non_Json_Text_Is_No_Value` (`"hello"`, no warning required)
  - `Null_Width_Reads_As_Zero` (`"width":null,"height":null` → item present, 0/0) — **fix**, Review Focus 1
  - `Width_As_String_Is_Read` (`"width":"560"` → 560) — Review Focus 1
  - `Single_DataType_With_Several_Items_Returns_First`; `Multiple_DataType_With_One_Object_Returns_List` (array of one) — Review Focus 2
  - `DeliveryApi_Item_Serializes_EmbedCode` (convert via `ConvertIntermediateToDeliveryApiObject`, `System.Text.Json` serialize → JSON has `url`, `width`, `height`, `embedCode`)

- [ ] **Step 2: Run** `dotnet test src --filter FullyQualifiedName~OEmbedPickerValueConverterTests` → the four **fix** tests fail, the rest pass. If any non-fix test fails, stop and report to Dave (spec: further bugs are reported, not silently fixed).

- [ ] **Step 3: Implement the fixes**
  - `IsValue`: `PropertyValueLevel.Source` → false when the string is null/whitespace or, trimmed and whitespace-free, equals `[]`; `Object` → false for `null` or an empty `IEnumerable`; otherwise true.
  - Invalid JSON: in the `catch`, `logger.LogWarning("Could not read the OEmbed Picker value of property {PropertyAlias}.", propertyType.Alias)` (include the exception), then return the empty result as today.
  - `OEmbedItemBase.Width`/`Height`: add `[JsonConverter(typeof(LenientIntJsonConverter))]`; types stay `int`.

- [ ] **Step 4: Run all Core tests** → pass. Run `dotnet build src -c Release` → no StyleCop warnings added.

- [ ] **Step 5: Commit**

```
git commit -am "test: value converter tests; fix IsValue, invalid JSON logging, lenient width/height"
```

### Task 5: Remaining unit tests and the `GetEmbedSrc` fix

**Files:**
- Create: `src/test/Dawoe.OEmbedPickerPropertyEditor.Core.Tests/Extensions/OEmbedItemExtensionsTests.cs`, `.../Models/OEmbedItemTests.cs`, `.../Configuration/OEmbedPickerConfigurationTests.cs`, `.../Migrations/OEmbedMigrationPlanTests.cs`
- Modify: `src/code/Dawoe.OEmbedPickerPropertyEditor.Core/Extensions/OEmbedItemExtensions.cs`

- [ ] **Step 1: Write the tests**
  - `GetEmbedSrc`: `Returns_Src_Of_Iframe`; `Attributes_Before_And_After_Src`; `Single_Quoted_Src`; `Two_Iframes_Returns_First_Src` (**fix**); `Src_On_Script_Before_Iframe_Is_Ignored` (`<script src="a.js"></script><iframe src="b">` → `b`, **fix**); `No_Iframe_Returns_Empty`; `Null_Item_Returns_Empty`; `Empty_Preview_Returns_Empty`.
  - `OEmbedItem`: `EmbedCode_Is_Preview_Unencoded` (`HtmlString.ToString()` equals preview); `ToString_Is_Preview`.
  - Configuration: `AllowMultiple_Defaults_To_False`; `ConfigurationEditor_Maps_allowMultiple` (`new OEmbedPickerConfigurationEditor(ioHelperMock).ToConfigurationObject(new Dictionary<string, object> { ["allowMultiple"] = true }, serializer)` is an `OEmbedPickerConfiguration` with `AllowMultiple == true`).
  - Migration plan: `Name_Is_Package_Alias` (`Dawoe.OEmbedPickerPropertyEditor`), `FinalState_Is_16_0_1`.

- [ ] **Step 2: Run** → only the two **fix** tests fail.

- [ ] **Step 3: Replace the regex** with one that matches the first `<iframe …>` tag and captures its `src` value in single or double quotes (non-greedy, `[^>]*`), keeping `RegexOptions.Compiled | CultureInvariant` and adding `IgnoreCase`.

- [ ] **Step 4: Run all Core tests** → pass.

- [ ] **Step 5: Commit** `git commit -am "test: extension, model, configuration, migration plan tests; GetEmbedSrc returns first iframe src"`

### Task 6: Integration tests

**Files:**
- Create: `src/test/Dawoe.OEmbedPickerPropertyEditor.Integration.Tests/Dawoe.OEmbedPickerPropertyEditor.Integration.Tests.csproj` (copy the reference integration csproj: `Umbraco.Cms.Tests.Integration`, `NUnit` `VersionOverride="3.14.0"`, `appsettings.Tests.json` copy, the `CopyDepsJsonForUmbracoTestServer` target; project refs: the entry project)
- Create: `.../GlobalSetup.cs` (reference copy), `.../appsettings.Tests.json` (reference's `Logging` + `Tests.Database` SQLite block only)
- Create: `.../PackageBootTests.cs`, `.../PublishedValueTests.cs`, `.../Migrations/UpdatePropertyEditorUiAliasTests.cs`
- Modify: slnx `/test/` folder

All fixtures: `[UmbracoTest(Database = UmbracoTestOptions.Database.NewSchemaPerTest)]`, inherit `UmbracoIntegrationTest`.

- [ ] **Step 1: Write the tests**
  - `PackageBootTests.Umbraco_Boots_With_Package`: runtime level `Run`; `PropertyEditorCollection` contains alias `Dawoe.OEmbedPickerPropertyEditor`; composer `Dawoe.OEmbedPickerPropertyEditor.Core.OEmbedComposer` discovered.
  - `PublishedValueTests` — setup creates data types "OEmbed single" / "OEmbed multiple" via `IDataTypeService` (editor from `PropertyEditorCollection`, `EditorUiAlias = "Dawoe.OEmbedPickerPropertyEditor.Ui"`, `ConfigurationData = { ["allowMultiple"] = false/true }`), a content type `oEmbedTest` with properties `single` and `multiple`, publishes content with fake values (two items for `multiple`). Tests: `Single_Is_OEmbedItem`, `Multiple_Is_Two_Items_In_Order`, `Unfilled_Property_HasValue_Is_False` (fix from Task 4, end-to-end), `DeliveryApi_Output_Has_EmbedCode` (`IPublishedProperty.GetDeliveryApiValue(false)` → serialize → `embedCode`, `url`, `width`, `height`), `DeliveryApi_Empty_Multiple_Is_Empty_Array`. Read published content through `IUmbracoContextFactory`/`IPublishedContentCache` as Umbraco 18 integration tests do.
  - `UpdatePropertyEditorUiAliasTests`: create one data type with `EditorUiAlias = "Dawoe.OEmbedPickerPropertyEditor"` and one `Umbraco.TextBox` data type; set key-value `Umbraco.Core.Upgrader.State+Dawoe.OEmbedPickerPropertyEditor` to `""` via `IKeyValueService`; run `new Upgrader(new OEmbedMigrationPlan()).ExecuteAsync(executor, scopeProvider, keyValueService)`. Tests: `Old_Ui_Alias_Is_Renamed`, `Other_DataTypes_Untouched`, `Running_Twice_Is_Harmless` (second run: no exception, alias still `.Ui`).

- [ ] **Step 2: Run** `dotnet test src -c Release` → all pass (Task 4's fixes are already in). A failure is either a test mistake or a new bug: report new bugs to Dave.

- [ ] **Step 3: Add `docs/upgrading.md`** with a "Next version" section listing the four behaviour changes from Tasks 4–5 (HasValue on empty, invalid JSON warning, lenient width/height, first iframe src) in one line each. Task 14 expands this file.

- [ ] **Step 4: Update the workflows' Test step** to `dotnet test -c Release --no-restore --no-build /p:CollectCoverage=true /p:CoverletOutputFormat=cobertura` (all three). Commit, push, PR for stage 2; CI green.

```
git commit -am "test: Umbraco integration tests for publishing, Delivery API and the 16.0.1 migration"
```

---

## Stage 3 — Vitest and E2E

### Task 7: Vitest and the value module

**Files:**
- Modify: `src/code/Dawoe.OEmbedPickerPropertyEditor.UI.Client/package.json` (`"test": "vitest run"`, devDependency `vitest` `~5.0.5`, `@umbraco-cms/backoffice` `~18.3.2`)
- Create: `src/code/Dawoe.OEmbedPickerPropertyEditor.UI.Client/src/value.ts`, `src/value.test.ts`
- Modify: `src/dawoe-input-oembed.ts` (use `parseValue`), delete `src/oembedvalue.ts` (type moves to `value.ts`)

**Interfaces:**
- Produces (in `src/value.ts`, no `@umbraco-cms/*` imports so it runs in Vitest's node environment):
  - `export interface OEmbedPickerValue { url: string; width?: number; height?: number; preview: string; }`
  - `export function parseValue(raw: unknown): OEmbedPickerValue[]` — array → copy; JSON string of an array → parsed; `null`/`undefined`/`''`/invalid JSON/non-array → `[]`.

- [ ] **Step 1: Write `value.test.ts`**: `parseValue_Array_Returns_Copy`, `parseValue_Json_String`, `parseValue_Empty_Inputs_Are_Empty` (`null`, `undefined`, `''`, `'[]'`), `parseValue_Invalid_Json_Is_Empty` (`'[{'`), `parseValue_Object_Is_Empty` (`{}`).
- [ ] **Step 2: Run** `npm test` → fails (module missing).
- [ ] **Step 3: Implement `value.ts`; use it in the input element's `value` setter.** Behaviour otherwise unchanged.
- [ ] **Step 4: Run** `npm test` and `npm run build` → pass.
- [ ] **Step 5: Add `npm test` before `npm run build` in all three workflows. Commit** `git commit -am "test: Vitest and value parsing module"`

### Task 8: Scenario database and test site setup

**Files:**
- Modify: `test-sites/Website-V18/Website-V18.csproj` (`Umbraco.Cms`, `Umbraco.Cms.DevelopmentMode.Backoffice` → `18.3.2`; `Umbraco.TheStarterKit` → latest 18.x; keep `Bergmania.OpenStreetMap` only if it supports 18.3, otherwise remove), `Program.cs` (`.AddDeliveryApi()`), `appsettings.json` (`Umbraco:CMS:DeliveryApi: { "Enabled": true, "PublicAccess": true }`), `Properties/launchSettings.json` (single profile `Website-V18`, `https://localhost:44350;http://localhost:24709`, env as reference `single-site` profile minus MCP vars, DB `Data Source=|DataDirectory|/Umbraco.sqlite.db;Cache=Shared;Foreign Keys=True;Pooling=True`), `test-sites/Website-V18/.gitignore` (stop ignoring `*.sqlite.db`, keep `-shm`/`-wal`)
- Create: `.gitattributes` (`*.sqlite.db binary`)
- Create: `src/test/Dawoe.OEmbedPickerPropertyEditor.E2E/` with `package.json`, `playwright.config.ts`, `tsconfig.json`, `tests/auth.setup.ts` (all copied from the reference E2E project, names changed; default URL `https://localhost:44350`; helpers `18.3.2`)
- Create: `src/test/Dawoe.OEmbedPickerPropertyEditor.E2E/scripts/seed.ts` (+ `"seed"` npm script)
- Create: `test-sites/Website-V18/Views/oEmbedTestPage.cshtml`
- Create (binary, committed): `test-sites/Website-V18/umbraco/Data/Umbraco.sqlite.db`

**Interfaces — the scenario every E2E test relies on (exact names):**
- Data types: `OEmbed Picker (single)` (`allowMultiple: false`), `OEmbed Picker (multiple)` (`allowMultiple: true`).
- Document type `oEmbedTestPage` ("OEmbed Test Page"), allowed at root, template `oEmbedTestPage`, properties: `singleEmbed` (single), `multipleEmbed` (multiple), `requiredEmbed` (single, mandatory).
- Published document `OEmbed Test` at root, URL `/oembed-test/`, values:
  - `singleEmbed`: `[{"url":"https://videos.example.test/one","width":560,"height":315,"preview":"<iframe width=\"560\" height=\"315\" srcdoc=\"<p>fake video one</p>\" src=\"https://player.example.test/one\" title=\"Fake one\"></iframe>"}]`
  - `multipleEmbed`: three items — `…/one` (as above), `…/two` (same shape, "two"), and a second `…/one` with width 640/height 360 (duplicate URL).
  - `requiredEmbed`: a script-only item `{"url":"https://social.example.test/post/1","width":0,"height":0,"preview":"<blockquote class=\"fake-post\"><p>fake post</p></blockquote><script src=\"https://social.example.test/widgets.js\"></script>"}`.
- The template renders, per item, `<div class="oembed-item" data-src="@item.GetEmbedSrc()">@item.EmbedCode</div>` inside containers `#single`, `#multiple`, `#required`.

- [ ] **Step 1: Write `seed.ts`** using `ApiHelpers` from the helpers (`dataType.create(name, "Dawoe.OEmbedPickerPropertyEditor", "Dawoe.OEmbedPickerPropertyEditor.Ui", [{ alias: "allowMultiple", value: … }])`, template create with the view content, document type and document via `documentType.create`/`document.create` with full models, then `document.publish`). It refuses to run if `OEmbed Test` already exists.
- [ ] **Step 2: Build the database**: delete local `umbraco/Data/Umbraco.sqlite.db*`, `dotnet run --project test-sites/Website-V18 --launch-profile Website-V18`, wait for `/umbraco/management/api/v1/server/status` 200, `npx playwright test --project setup`, `npm run seed`, stop the site.
- [ ] **Step 3: Verify**: start the site again; `curl -k https://localhost:44350/oembed-test/` contains three `oembed-item` divs in `#multiple` and `data-src="https://player.example.test/one"`; `curl -k https://localhost:44350/umbraco/delivery/api/v2/content/item/oembed-test` contains `"embedCode"`.
- [ ] **Step 4: Discard runtime noise** (`git checkout -- test-sites/Website-V18/appsettings.json` if Umbraco appended an HMAC key), then `git add` the exact `.sqlite.db` path, the view, the seed script, configs. **Commit** `git commit -m "test: E2E project and committed scenario database"`

### Task 9: E2E tests and E2E in CI

**Files:**
- Create: `src/test/Dawoe.OEmbedPickerPropertyEditor.E2E/tests/frontend.spec.ts`, `tests/delivery-api.spec.ts`, `tests/data-type.spec.ts`, `tests/editor.spec.ts`
- Modify: `.github/workflows/pr-validation.yml`

Rule: tests never modify `OEmbed Test` or the two seeded data types. Tests that change data create their own document (of `oEmbedTestPage`, via `umbracoApi`) or data type in `beforeEach` and delete it in `afterEach`.

- [ ] **Step 1: Write the tests** (each must pass against today's client — stage 4 changes the expectations it needs to):
  - `frontend.spec.ts`: `renders_single_embed`; `renders_three_multiple_embeds_in_order` (`data-src` order one, two, one); `getEmbedSrc_on_page`.
  - `delivery-api.spec.ts`: `item_has_embedCode_and_size`; `multiple_is_array_of_three`.
  - `data-type.spec.ts`: `multiple_data_type_shows_allow_multiple_on`; `toggle_allow_multiple_and_save` (on a data type created in `beforeEach`).
  - `editor.spec.ts`: `seeded_document_shows_preview_cards` (1 + 3 + 1 cards); `single_with_value_has_no_add_button`; `remove_item_and_save` (own document, remove second card, save, reload → 2 cards, API value has 2 items); `reorder_and_save` (own document, drag third card first with `locator.dragTo`, save, reload, order checked via API; poll, no fixed sleeps).
- [ ] **Step 2: Run** against the local site: `npm run test:e2e` → all pass, twice in a row (proves tests leave no residue).
- [ ] **Step 3: Add the E2E steps to `pr-validation.yml`** copied from the reference (`npm ci`, `npx playwright install --with-deps chromium`, `dotnet dev-certs https`, start the site with `nohup dotnet run --no-build -c Release --launch-profile Website-V18`, wait loop on `https://localhost:44350/`, `npm run test:e2e` with `UMBRACO_URL`, `UMBRACO_USER_LOGIN`, `UMBRACO_USER_PASSWORD`, upload Playwright results and site log on failure). Beta and release do not run E2E (decided: they run on code that already passed PR validation).
- [ ] **Step 4: Commit, push, PR for stage 3**; CI green.

```
git commit -am "test: E2E tests for front end, Delivery API, data type and editor; E2E in PR validation"
```

---

## Stage 4 — Client improvements

### Task 10: Keyed items (duplicate URLs) and one value shape

**Files:**
- Create: `src/code/Dawoe.OEmbedPickerPropertyEditor.UI.Client/src/items.ts`, `src/items.test.ts`
- Modify: `src/value.ts` (+ `toStoredValue`), `src/value.test.ts`, `src/dawoe-input-oembed.ts`, `src/dawoe-oembed-picker.ts`
- Rename: `dawoe-input-oembed.ts` element `dawoe-input-ombed` → `dawoe-input-oembed` (class `DawoeInputOEmbedElement`)

**Interfaces (pure, no `@umbraco-cms/*` imports):**
- `value.ts`: `export function toStoredValue(values: OEmbedPickerValue[]): OEmbedPickerValue[] | undefined` — `[]` → `undefined`.
- `items.ts`: `export interface PickerItem { key: string; value: OEmbedPickerValue; }`; `toItems(values: OEmbedPickerValue[], createKey?: () => string): PickerItem[]`; `toValues(items: PickerItem[]): OEmbedPickerValue[]`; `addItem(items, value, createKey?)`, `replaceItem(items, key, value)`, `removeItem(items, key)`, `reorder(items, keys: string[])` — all return new arrays; `canAdd(count: number, opts: { readonly: boolean; allowMultiple: boolean }): boolean`. `createKey` defaults to `crypto.randomUUID`. Keys are never stored.

- [ ] **Step 1: Write tests**: `toStoredValue_Empty_Is_Undefined`, `toStoredValue_Keeps_Items`; `toItems_Gives_Unique_Keys_To_Duplicate_Urls`; `removeItem_Removes_Only_The_Keyed_Duplicate` (Review Focus 3); `replaceItem_Replaces_Only_The_Keyed_Duplicate`; `reorder_Keeps_Duplicates_Distinct` (Review Focus 3); `toValues_Drops_Keys`; `canAdd` table: (0, single) true, (1, single) false, (1, multiple) true, (0, readonly) false, (1, readonly multiple) false.
- [ ] **Step 2: Run** `npm test` → fail.
- [ ] **Step 3: Implement `items.ts`; rewire the elements.** The input element holds `PickerItem[]`; sorter `getUniqueOfElement`/`getUniqueOfModel` and `repeat` use `key` (card attribute `data-key`, not `detail`); add/edit/remove go through the item functions; the add button uses `canAdd`. The wrapper and input exchange `OEmbedPickerValue[]` only (no JSON strings); the wrapper emits `toStoredValue(...)` so an emptied property stores nothing. Remove the `selection` JSON-string `value` override from the input.
- [ ] **Step 4: Run** `npm test`, `npm run build`, then E2E (`npm run test:e2e` against a locally rebuilt site) → pass.
- [ ] **Step 5: Add E2E** `editor.spec.ts › remove_duplicate_url_removes_clicked_card` (own document with the duplicate pair; remove the 640×360 one; API value keeps the 560×315 one). Run → pass. **Commit** `git commit -am "fix: key picker items so duplicate URLs sort, edit and remove correctly"`

### Task 11: Sandboxed preview and card fallback

**Files:**
- Create: `src/preview.ts`, `src/preview.test.ts`
- Modify: `src/dawoe-input-oembed.ts`

**Interfaces (pure):** `export type PreviewMode = 'frame' | 'card'`; `previewMode(preview: string | undefined): PreviewMode` (`'frame'` iff the markup contains an `<iframe` tag, case-insensitive); `providerHost(url: string): string` (URL host, or the raw string if not a URL); `previewSrcdoc(preview: string): string` (minimal HTML document: `<!doctype html><html><head><style>html,body{margin:0;height:100%;overflow:hidden}iframe{width:100%;height:100%;border:0}</style></head><body>${preview}</body></html>`).

- [ ] **Step 1: Write tests**: `previewMode_Iframe_Is_Frame`, `previewMode_Uppercase_IFRAME_Is_Frame`, `previewMode_ScriptOnly_Is_Card` (the seeded blockquote+script markup; Review Focus 4), `previewMode_Empty_Is_Card` (`''`, `undefined`), `providerHost_Returns_Host`, `providerHost_Invalid_Url_Returns_Input`, `previewSrcdoc_Contains_Preview_In_Body`.
- [ ] **Step 2: Run** → fail. **Step 3: Implement**, then render per card: `'frame'` → `<iframe sandbox="allow-scripts" .srcdoc=${previewSrcdoc(preview)} title=${url} loading="lazy">` (property binding, so Lit sets it as a property, never as HTML; **no** `allow-same-origin`); `'card'` → host as heading and URL as text, with `icon-tv`. Remove `unsafeHTML` and its import.
- [ ] **Step 4: Add E2E** `editor.spec.ts`: `preview_iframe_is_sandboxed_without_same_origin` (every preview iframe's `sandbox` attribute equals `allow-scripts`); `script_only_embed_shows_card` (the `requiredEmbed` card shows `social.example.test` and contains no `script` element in the backoffice DOM). Update `seeded_document_shows_preview_cards` if needed.
- [ ] **Step 5: Run** `npm test`, `npm run build`, `npm run test:e2e` → pass. **Commit** `git commit -am "fix: render previews in a sandboxed iframe with a card fallback"`

### Task 12: Required validation, version drift, scaffold clean-up, formatting

**Files:**
- Modify: `src/dawoe-oembed-picker.ts`, `public/umbraco-package.json`, `package.json`, `tsconfig.json` if needed, `src/.editorconfig`, `.github/scripts/check-package.ps1`
- Delete: `index.html`, `src/index.css`, `src/assets/lit.svg`, `src/vite-env.d.ts` if unused
- Test: `src/test/Dawoe.OEmbedPickerPropertyEditor.E2E/tests/editor.spec.ts`

- [ ] **Step 1: Write E2E** `required_empty_property_shows_message`: create own document, leave `requiredEmbed` empty, Save and Publish → the property shows Umbraco's standard required message and the document is not published. Run → record whether it fails today (spec: verify first).
- [ ] **Step 2: Implement** if it failed: the wrapper element implements `UmbPropertyEditorUiElement` (`mandatory?: boolean`, `mandatoryMessage?: string`), extends `UmbFormControlMixin`, and adds a `valueMissing` validator active when `mandatory` and the value has no items, message `mandatoryMessage ?? UMB_VALIDATION_EMPTY_LOCALIZATION_KEY` (from `@umbraco-cms/backoffice/validation`). Run → pass.
- [ ] **Step 3: Version drift**: `check-package.ps1` reads `VersionPrefix` from `src/Directory.Build.props` and fails if the packed `umbraco-package.json` `version` differs. Prove it: temporarily set the JSON to `0.0.1`, pack, run → fails; restore → passes.
- [ ] **Step 4: Clean-up**: delete scaffold files; drop the direct `lit` dependency (imports already come from `@umbraco-cms/backoffice/external/lit`); `async` without `await` → plain methods; `let` → `const`; add `[*.ts]` `indent_style = tab`, `indent_size = 2` to `src/.editorconfig` and reformat both elements to it.
- [ ] **Step 5: Run** `npm test`, `npm run build`, `dotnet pack` + `check-package.ps1`, `npm run test:e2e` → pass. **Commit, push, PR for stage 4**; CI green.

```
git commit -am "fix: required validation; check umbraco-package.json version; remove scaffold; formatting"
```

---

## Stage 5 — Docs, README, CLAUDE.md

### Task 13: Doc link check

**Files:**
- Create: `.github/scripts/check-doc-links.ps1`, `.github/scripts/tests/check-doc-links.tests.ps1` (adapt the reference's; scope: `docs/**/*.md` excluding `docs/superpowers/`, `README.md`, `src/assets/readme.md`)
- Modify: `.github/workflows/pr-validation.yml` (step "Check documentation links": run the self-test, then the check)

- [ ] **Step 1: Run the self-test** → passes on its fixtures (it includes a broken-link fixture that must be reported). **Step 2: Run the check** on the repo → reports `docs/upgrading.md` links if any are broken; fix. **Step 3: Commit** `git commit -am "ci: documentation link check"`

### Task 14: Docs, README, NuGet readme, CLAUDE.md

**Files:**
- Create: `docs/README.md`, `docs/getting-started.md`, `docs/configuration.md`, `docs/rendering.md`, `docs/delivery-api.md`; expand `docs/upgrading.md`
- Create: `src/assets/readme.md`; modify `src/Directory.Build.props` (`PackageReadmeFile` `readme.md`, packed from `$(MSBuildThisFileDirectory)assets/readme.md`); extend `check-package.ps1` to require `readme.md` in all three packages
- Modify: `README.md`; create `CLAUDE.md`

Content (facts to state; wording is the builder's):
- `getting-started.md`: install `Dawoe.OEmbedPickerPropertyEditor`; `.Core` alone only for projects that render but don't host the backoffice; create a data type "OEmbed Picker"; supported Umbraco `18.x`.
- `configuration.md`: the one setting `allowMultiple` ("Allow multiple"); changing it on a data type with content: single shows the first item, multiple shows a list.
- `rendering.md`: `@Model.Value<OEmbedItem>("alias")?.EmbedCode`; multiple `IEnumerable<OEmbedItem>` (empty list when empty); `Url`, `Width`, `Height`, `EmbedCode`; `GetEmbedSrc()` (first iframe `src`); `HasValue()`.
- `delivery-api.md`: JSON shape `{ "url", "width", "height", "embedCode" }`; single → object or `null`; multiple → array (empty `[]`).
- `upgrading.md`: older majors → 16.0.1 alias migration runs automatically; this version's behaviour changes (Tasks 4, 5, 10–12: HasValue, invalid JSON warning, lenient width/height, first iframe src, sandboxed previews with card fallback, required validation, empty property stores nothing).
- `README.md`: GitHub Actions (PR validation) badge, NuGet and MyGet badges; no AppVeyor/our.umbraco.org; short usage; link to `docs/`.
- `CLAUDE.md` (model: the reference's): overview; branches (`develop`/`master`, `v17/*` line); solution layout; commands (client build/test, `dotnet build/test/pack`, `check-package.ps1`, run the site, E2E); the scenario (exact names from Task 8) and how to rebuild it (Task 8 steps, `npm run seed`, commit the db by exact path, `git checkout --` runtime noise); rule "a behaviour change updates the docs in the same change"; specs and plans list.

- [ ] **Step 1: Write the files.** **Step 2: Run** `check-doc-links.ps1` → pass; `dotnet pack` + `check-package.ps1` → pass (readme in all three). **Step 3: Commit, push, PR for stage 5**; CI green.

```
git commit -am "docs: public documentation, README, NuGet readme and CLAUDE.md"
```
