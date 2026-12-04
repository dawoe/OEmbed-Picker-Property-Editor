# Solution restructure, tests, pipelines, client clean-up and docs — design

Date: 2026-12-04
Branch: `feature/solution-restructure` (off `develop`)
Reference repo: `C:\forks\umbraco-page-not-found-tracker` (called "the reference" below)

## Intent

The OEmbed Picker is a long-lived, small Umbraco package (Umbraco 18, .NET 10) with no automated tests, an
older flat solution layout, pipelines that build and pack but prove nothing, a README that still points at
AppVeyor and our.umbraco.org, and no `CLAUDE.md`. Dave's newer packages (the reference) have a `code/` + `test/`
layout, unit, integration and E2E tests, stricter CI, a public `docs/` set and a `CLAUDE.md`. This work brings the
OEmbed Picker up to the same foundation, so future changes (by Dave or by Claude) are safe and verifiable, and then
uses that safety net to improve the backoffice client.

Success: every PR to `develop` runs unit, integration, client and E2E tests plus a package content check; the three
NuGet packages come out exactly as before (same IDs, same consumers' experience); the client's known bugs are fixed;
an implementer can learn the package from `docs/`; Claude can work in the repo from `CLAUDE.md`.

## Goals

1. Restructure the solution to the reference's layout (`src/code`, `src/test`, `test-sites/`).
2. Add unit tests (NUnit + Moq), Umbraco integration tests (`Umbraco.Cms.Tests.Integration`, SQLite), client unit
   tests (Vitest) and E2E tests (Playwright + `@umbraco-cms/acceptance-test-helpers`).
3. Improve the three GitHub workflows in the reference's style (tests, pack on every PR, package content check, E2E in CI).
4. Improve the backoffice client (bugs, security, clean-up). Fixes that editors notice are welcome.
   Fix the server-side bugs the new tests expose (listed under Unit tests).
5. Write public documentation in `docs/`, clean up the README, add `CLAUDE.md`.

## Non-goals

- No change to the NuGet package IDs or to which packages ship.
- No change to the stored property value format (JSON array of `{ url, width, height, preview }`), the data editor
  alias `Dawoe.OEmbedPickerPropertyEditor`, the property editor UI alias `Dawoe.OEmbedPickerPropertyEditor.Ui`, the
  public C# types (`OEmbedItem`, `OEmbedItemExtensions.GetEmbedSrc`, etc.) or the Delivery API output shape.
- No new features (no max items, no provider allow-list, …).
- No Umbraco version change; the consumer-facing range stays `[18.0.0, 19.0.0)`.
- No work on the v17 branches.
- No renaming of `develop`/`master`.

## Anti-goals (failure even if it "works")

- A consumer upgrading to the next version finds a package missing, a changed ID, a changed value shape or a
  broken existing property.
- Tests that call real oEmbed providers (YouTube, Vimeo, …) and therefore fail for reasons outside this code.
- A flaky CI that people learn to re-run.

## Constraints

- **Packages stay the same.** Today nothing sets `IsPackable=false`, so three packages ship:
  `Dawoe.OEmbedPickerPropertyEditor` (entry, references the other two), `Dawoe.OEmbedPickerPropertyEditor.Core`
  (README tells people they can install it alone) and `Dawoe.OEmbedPickerPropertyEditor.UI` (Razor class library
  with the client build in `wwwroot/App_Plugins/Dawoe.OEmbedPickerPropertyEditor`). All three keep their project
  names, assembly names, root namespaces and package IDs. Test projects and test sites get `IsPackable=false`.
- **No real providers in tests.** Everything is tested with fake stored values (fake URLs and fake embed markup).
  Flows that need the Umbraco embedded media modal to fetch from a provider (adding an item, changing size in the
  modal) are not E2E-tested; their client logic is covered by Vitest with the modal mocked.
- Beta builds keep going to MyGet (`MYGET_API_KEY`), releases to nuget.org (`NUGET_KEY`) from `master` via
  `workflow_dispatch`, as today.

## Approaches considered (E2E data)

The main open "how" was where E2E tests get a document type, data types and content to test against.

- **A. Committed SQLite database in the test site** (the reference's approach). The site starts from a committed
  `umbraco/Data/*.sqlite.db` that already contains the data types, document type, template and seeded content;
  unattended install is a no-op. Short, fast, deterministic tests; same as the reference. Cost: a binary in git,
  rebuilt once per Umbraco major.
- **B. Fresh install, tests create their own data** via `@umbraco-cms/acceptance-test-helpers`. No binary in git,
  upgrade-proof, but more and slower test code, and the front-end check must create its own template.
- **C. Seed from code in the test site** (a test-only composer). Dropped: extra C# to maintain against Umbraco's
  content APIs, A's cost without A's simplicity.

**Chosen: A** (Dave's pick), for consistency with the reference.

## Decided design

### 1. Layout

```
src/
  Dawoe.OEmbedPickerPropertyEditor.slnx         (folders /code, /test, /test-sites, /_BuildProps)
  Directory.Build.props, Directory.Packages.props, stylecop.json, .editorconfig
  code/
    Dawoe.OEmbedPickerPropertyEditor/            entry package
    Dawoe.OEmbedPickerPropertyEditor.Core/
    Dawoe.OEmbedPickerPropertyEditor.UI/         Razor class library (client build output, gitignored)
    Dawoe.OEmbedPickerPropertyEditor.UI.Client/  Lit + Vite + Vitest
  test/
    Directory.Build.props                        IsPackable=false, IsTestProject=true, NUnit, Moq, coverlet (as reference)
    Dawoe.OEmbedPickerPropertyEditor.Core.Tests/         unit tests
    Dawoe.OEmbedPickerPropertyEditor.Integration.Tests/  Umbraco integration tests
    Dawoe.OEmbedPickerPropertyEditor.E2E/                Playwright (npm project, not in the slnx)
  assets/                                        NuGet readme (and icon if moved from Images/)
test-sites/
  Website-V18/                                   was testsites/V18; in the slnx, IsPackable=false
  Website-V17/                                   was testsites/V17; kept on disk, not in the slnx (as reference)
docs/                                            public docs + docs/superpowers (internal specs and plans)
CLAUDE.md
.github/workflows/  pr-validation.yml, beta-release.yml, release.yml
.github/scripts/    check-package.ps1 (+ check-doc-links.ps1)
```

Use `git mv` so history follows the files. Every relative path (project references, `AdditionalFiles` for
`stylecop.json`, the icon `None Include`, the Vite `outDir`, workflow `working-directory`s, the test site's project
reference) is updated. Remove `appveyor.bak`.

### 2. Unit tests (`Core.Tests`)

At least:
- `OEmbedPickerValueConverter`: `IsConverter` on the alias; `GetPropertyValueType` and
  `GetDeliveryApiPropertyValueType` for single vs multiple (and a data type without our configuration);
  `IsValue` for `"[]"`, empty, a value; conversion of null/empty/whitespace, `"[]"`, one item, several items, invalid
  JSON, non-JSON text, for both `OEmbedItem` and the Delivery API model, single and multiple; a stored item with
  missing or `null` `width`/`height` (today `int` properties — find out whether `null` makes the whole value
  disappear; if it does, fix it without changing the stored shape).
- `OEmbedItem.EmbedCode` / `ToString()`; `OEmbedItemExtensions.GetEmbedSrc` (iframe with/without src, other
  attributes before/after src, non-iframe markup, null item, empty preview).
- `OEmbedPickerConfiguration` defaults; the configuration editor maps `allowMultiple`.
- `OEmbedMigrationPlan`: name `Dawoe.OEmbedPickerPropertyEditor`, final state `16.0.1`.

`OEmbedItemApi` is `internal`; use `InternalsVisibleTo` for the test projects.

**Server-side fixes in stage 2** (Dave's decision: fix, don't just pin). Each gets a failing test first and a note
in `docs/upgrading.md`:
- `IsValue` treats null, empty/whitespace and `"[]"` as "no value", so `HasValue()` is false for a property that
  was never filled (today it is true while `Value<OEmbedItem>()` returns null). The client must store "empty" in a
  form `IsValue` recognises (keep that in step in stage 4).
- Invalid stored JSON still yields no value (no exception reaches the view), but is logged as a warning with the
  property alias, instead of being swallowed silently.
- `GetEmbedSrc` returns the first `src` of the first `iframe`, not the last (the greedy regex is fixed).
- `null`/missing `width`/`height` no longer make the whole value disappear (see the unit test above).
Any further bug the tests turn up is reported to Dave, not fixed silently.

### 3. Integration tests (`Integration.Tests`)

Set up as the reference's integration project (`Umbraco.Cms.Tests.Integration`, NUnit 3.14 override, the deps.json
copy target, `appsettings.Tests.json`, SQLite). Cover:
- Umbraco boots with the package composed in; the data editor `Dawoe.OEmbedPickerPropertyEditor` is registered.
- Create a data type with the editor (single and multiple), a document type and content with a fake value; save,
  publish, read back as published content (`OEmbedItem` / `IEnumerable<OEmbedItem>`) and through the Delivery API
  output (`embedCode`, `url`, `width`, `height` in JSON).
- The 16.0.1 migration: a data type whose `EditorUiAlias` is `Dawoe.OEmbedPickerPropertyEditor` ends up with
  `Dawoe.OEmbedPickerPropertyEditor.Ui`; others are untouched; running twice is harmless.

### 4. Client unit tests (Vitest)

Added to `UI.Client` (`npm test` = `vitest run`, as the reference). Cover the value handling and the picker logic
with the modal manager mocked: parse/serialise the value, add, edit, remove, reorder, readonly, single vs multiple
(add button hidden), duplicate URLs, required validation.

### 5. E2E tests (Playwright, approach A)

- `test-sites/Website-V18` gets a committed scenario database (gitignore exception for it) with: an "OEmbed Picker
  (single)" and "OEmbed Picker (multiple)" data type, a document type with both properties and a template that
  renders them (`EmbedCode`, `GetEmbedSrc`), and published content with fake values (several items for the
  multiple, including two items with the same URL). The Delivery API is enabled in the site's settings.
- The fake embed markup must not load anything from the internet (e.g. an `iframe` with `srcdoc`, or a local
  page under the site's `wwwroot`).
- Tests: data type settings show and save "Allow multiple"; editing the seeded content shows the preview cards;
  remove an item and save; reorder in the multiple and save; single shows no add button when it has a value;
  readonly behaviour if reachable; required validation message on an empty required property; the front-end page
  renders the seeded embeds; the Delivery API returns the expected JSON.
- Credentials are the site's existing unattended test values (`admin@example.com`); never real ones.

### 6. Pipelines

All three workflows in the reference's style: current action versions (`checkout@v4`, `setup-node@v4`,
`setup-dotnet@v4`), a pinned Node version, `npm ci` → `npm test` → `npm run build` for the client, `dotnet restore`
→ `build` → `test` (with coverage), `dotnet pack` → `check-package.ps1`. `pr-validation.yml` also starts the test
site and runs the E2E tests, uploading Playwright results and the site log on failure. `beta-release.yml` (push to
`develop`, version suffix `beta-<run>`, MyGet) and `release.yml` (`workflow_dispatch` on `master`, nuget.org) run
the same build/test/pack/check before publishing. `check-package.ps1` asserts exactly the three expected packages
exist and that the UI package contains the client bundle and `umbraco-package.json`, and the entry package depends
on Core and UI.

### 7. Client improvements (after the Vitest and E2E stage)

Fixes editors may notice are allowed. Stored value shape must not change.
- **Duplicate URLs**: the sorter and `repeat` key items by URL; give each item an in-memory key that is never stored.
- **Required validation**: wire the form control so a required, empty property shows Umbraco's normal message
  (verify the current behaviour first; fix if broken).
- **Preview security** (Dave's decision): stop injecting `preview` with `unsafeHTML` into the backoffice DOM.
  Render it in a sandboxed `iframe` via `srcdoc` with `allow-scripts` and **without** `allow-same-origin` (adding
  it would undo the fix). Some provider players may not render inside the sandbox; that is accepted. Where the
  preview cannot be shown, a plain **card fallback** shows the provider host and the URL (no live player). Claude's
  call on when the fallback is used: when the stored `preview` contains no `<iframe>` (script-based embeds such as
  X/Instagram, which today show only a bare quote) or is empty. Whether more cases can be detected reliably is left
  to the builder; there is no way to verify real providers in CI, so the fallback rule must be testable with fake
  markup (Vitest and E2E).
- Rename `dawoe-input-ombed` → `dawoe-input-oembed`; make the value one clear shape between the two elements;
  remove the Vite scaffold leftovers (`index.html`, `index.css`, `assets/lit.svg`) and the direct `lit` dependency if
  the backoffice's external Lit suffices; stop `umbraco-package.json`'s version drifting from the NuGet version;
  consistent formatting (tabs vs spaces) and dead code (`async` without `await`, `let` → `const`).

### 8. Docs and CLAUDE.md

- `docs/`: `README.md` (index), `getting-started.md` (install, which package to use), `configuration.md` (data type
  settings), `rendering.md` (Razor, single/multiple, `GetEmbedSrc`), `delivery-api.md` (JSON shape),
  `upgrading.md` (older versions, the 16.0.1 alias migration). A relative-link check runs in `pr-validation.yml`.
- Root README: GitHub Actions + NuGet + MyGet badges, drop AppVeyor and our.umbraco.org, link to `docs/`.
- NuGet readme (`PackageReadmeFile`) for the packages.
- `CLAUDE.md` modelled on the reference: overview, branches, solution layout, build/test/run commands, how the E2E
  scenario database is rebuilt, the "a behaviour change updates the docs in the same change" rule, specs/plans list.

### 9. Stages

Each stage leaves `develop` green and is its own PR into `develop`:
1. Restructure + pipelines (no behaviour change; pack + package check prove the three packages are unchanged).
2. Unit and integration tests, plus the server-side fixes they drive.
3. Vitest and E2E (scenario database, E2E in CI).
4. Client improvements.
5. Docs, README, `CLAUDE.md`.

## Calls made by Claude (check these)

- Keep `Dawoe.*` project names and namespaces (follows from "same NuGet packages"); only folders move.
- Rename `testsites/V18` → `test-sites/Website-V18` and keep `Website-V17` on disk outside the solution, as the reference.
- Adopt the reference's `src/test/Directory.Build.props`, NUnit + Moq, coverlet.
- No ESLint (the reference has none); formatting via `.editorconfig`.
- Doc link check yes; doc-sample compile check no (too heavy for this package).
- One PR per stage.
- Test target version: the package keeps compiling against and declaring `[18.0.0, 19.0.0)`. The test site,
  the integration tests and `@umbraco-cms/acceptance-test-helpers` pin one concrete, current 18.x (the same minor
  for all three), so CI proves what new installs get. The test site sets `UpgradeUnattended` so a minor bump
  upgrades the committed scenario database on start; when that happens, the upgraded database is committed in the
  same change. Proving the 18.0.0 floor is not a goal.

## Left to the builder

- Exact test names and file split; exact Vitest environment (follow the reference).
- How the scenario database is built (backoffice by hand or Umbraco MCP) — document the steps in `CLAUDE.md`.
- Whether to add `packages.lock.json` (`RestorePackagesWithLockFile`) as the reference does.
- Exact concrete versions of test packages in `Directory.Packages.props`.
