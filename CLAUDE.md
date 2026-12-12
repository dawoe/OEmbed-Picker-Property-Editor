# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project overview

`Dawoe.OEmbedPickerPropertyEditor` is an Umbraco 19 (.NET 11) package: a property editor that lets editors insert
items from any oEmbed provider. The editor stores a list of `{ url, width, height, preview }` items. Views read them
through a value converter (`OEmbedItem`, `GetEmbedSrc()`), and the Delivery API returns them as `{ url, width, height,
embedCode, preview }`. Three NuGet packages come out of this repository: `Dawoe.OEmbedPickerPropertyEditor` (entry,
depends on the other two), `.Core` and `.UI`. **A behaviour change updates the docs in the same change.**

The package ID, the three-package split and the stored value are stable public contracts; do not change them without a
spec.

Specs and plans (`docs/superpowers/`, internal, not public documentation):

- Spec: `docs/superpowers/specs/2026-12-04-solution-restructure-design.md` (solution restructure, tests, pipelines,
  client clean-up and docs)
- Plan: `docs/superpowers/plans/2026-12-04-solution-restructure.md`
- Package baseline: `docs/superpowers/plans/2026-12-04-package-baseline.txt` (the three packages' IDs, version and
  dependencies from before the restructure)

Branches:

- `develop` is the default and integration branch for the newest Umbraco major (now 19). `master` is the release
  branch. Feature branches are named `feature/<slug>` and branch off `develop`.
- The Umbraco 18 line (package 18.x) lives on `v18/develop` (integration) and `v18/master` (release), the Umbraco 17
  line on `v17/develop` and `v17/master`. `v16/develop` also exists. Each line's workflows trigger on its own
  branches (`refs/heads/v18/master` and so on). Fixes are cherry-picked between the lines where they apply.
- Beta: a push to `develop` runs `beta-release.yml` and publishes to MyGet (feed `dawoe-umbraco`). Release: a
  `workflow_dispatch` of `release.yml` on `master` publishes to nuget.org with trusted publishing: `NuGet/login`
  exchanges the job's GitHub OIDC token for a short-lived API key. It needs the nuget.org Trusted Publishing policy
  (owner `dawoe`, repository `OEmbed-Picker-Property-Editor`, workflow file `release.yml`) and the secret
  `NUGET_USER` (the nuget.org profile name). There is no stored nuget.org API key; renaming `release.yml` breaks
  the policy.
- `pr-validation.yml` runs on pull requests to `develop`.

## Solution layout

- `src/Dawoe.OEmbedPickerPropertyEditor.slnx`: the solution (slnx format; includes the test site)
- `src/Directory.Build.props`, `src/Directory.Packages.props`: shared build and package metadata (versions, readme and
  icon packing) and central package management
- `src/code/Dawoe.OEmbedPickerPropertyEditor/`: entry package, references Core and UI
- `src/code/Dawoe.OEmbedPickerPropertyEditor.Core/`: the data editor (`OEmbedPickerPropertyEditor`), the value
  converter (also the Delivery API converter), `OEmbedItem`, `OEmbedItemApi`, `GetEmbedSrc()` and the lenient int JSON
  converter. The package has no migrations (the 16.0.1 alias migration was removed in 19.0.0)
- `src/code/Dawoe.OEmbedPickerPropertyEditor.UI/`: Razor class library; its `wwwroot/App_Plugins/Dawoe.OEmbedPickerPropertyEditor`
  is the client build output (gitignored)
- `src/code/Dawoe.OEmbedPickerPropertyEditor.UI.Client/`: the backoffice client (TypeScript, Lit, Vite, Vitest). Pure
  logic with unit tests: `value.ts` (parse and store; an empty property stores nothing), `items.ts` (keyed items, so
  the same URL can be picked twice), `preview.ts` (`previewFrameSrc`: the embed iframe's `src`, only http(s) on another origin, loaded in a sandboxed
  frame on the provider's origin; otherwise a card). The elements are
  `dawoe-oembed-picker.ts` (property editor, mandatory validation: blocks publishing, Save still saves) and `dawoe-input-oembed.ts` (the picker). The
  manifest is `public/umbraco-package.json`; its `version` must equal `VersionPrefix`
- `src/test/Dawoe.OEmbedPickerPropertyEditor.Core.Tests/`: NUnit + Moq unit tests
- `src/test/Dawoe.OEmbedPickerPropertyEditor.Integration.Tests/`: Umbraco integration tests (boot on SQLite)
- `src/test/Dawoe.OEmbedPickerPropertyEditor.E2E/`: Playwright tests (`tests/frontend.spec.ts`,
  `tests/delivery-api.spec.ts`, `tests/data-type.spec.ts`, `tests/editor.spec.ts`) and `scripts/seed.ts`
- `test-sites/Website-V19/`: the Umbraco 19 test site with a committed scenario database, in the solution, never
  packed. `test-sites/Website-V18/` and `test-sites/Website-V17/` are not part of this branch's solution
- `src/assets/readme.md`: the NuGet readme (packed as `readme.md`; uses absolute GitHub links because nuget.org renders
  it)
- `Images/icon.png`: the package icon
- `docs/`: the public documentation; `docs/superpowers/` holds the internal specs and plans
- `.github/workflows/`: `pr-validation.yml`, `beta-release.yml`, `release.yml`. `.github/scripts/`:
  `check-package.ps1` (asserts the packed nupkgs are complete), `check-doc-links.ps1` (documentation links; its
  self-test is in `.github/scripts/tests/`) and `list-packages.ps1`
- `umbraco-marketplace.json`: Umbraco Marketplace listing

## Build and test

```bash
# Client (must run before dotnet build so the App_Plugins output exists)
cd src/code/Dawoe.OEmbedPickerPropertyEditor.UI.Client
npm ci
npm test          # Vitest (vitest run)
npm run build     # tsc && vite build

# .NET (unit and integration tests)
cd src
dotnet restore
dotnet build
dotnet test

# Pack: from src/, WITHOUT --no-build (NETSDK1085 at solution level), then check the packages.
# Run check-package.ps1 with pwsh from the repo root (Git Bash mangles /p: arguments).
cd src
dotnet pack -c Release -o <output dir>
pwsh .github/scripts/check-package.ps1 -PackageDirectory <output dir>
```

Documentation checks (from the repo root, in pwsh; CI runs both in `pr-validation.yml`):

```bash
pwsh .github/scripts/tests/check-doc-links.tests.ps1   # self-test of the checker
pwsh .github/scripts/check-doc-links.ps1               # relative links, anchors, every page reachable from docs/README.md
```

The link checker covers `docs/**/*.md` (not `docs/superpowers`), `README.md` and `src/assets/readme.md`. Links resolve
case-sensitively. Use absolute `https://github.com/dawoe/OEmbed-Picker-Property-Editor/...` links in
`src/assets/readme.md`, never relative ones.

## Test site

`test-sites/Website-V19/` has one launch profile, `Website-V19`, on `https://localhost:44350` (http `24709`),
`ASPNETCORE_ENVIRONMENT=Development`, database `umbraco/Data/Umbraco.sqlite.db`.

```bash
cd test-sites/Website-V19
dotnet run --launch-profile Website-V19
```

Backoffice: `https://localhost:44350/umbraco`, login `admin@example.com` / `1234567890`. These are the test site's
unattended install values: throwaway, for local databases only. Never reuse them anywhere real.

Wait for the site with `https://localhost:44350/umbraco/management/api/v1/server/status` and look for
`"serverStatus":"Run"`. A 200 alone is not enough: the site answers 200 while it is `"Upgrading"` (for example during
a package migration). CI waits the same way.

Manual checks happen through `/oembed-test/` on the test site (the old Video demo hooks are gone). The Delivery API
is enabled with public access, so `https://localhost:44350/umbraco/delivery/api/v2/content/item/oembed-test` needs no
key.

### E2E tests

```bash
# the site must be running (see above)
cd src/test/Dawoe.OEmbedPickerPropertyEditor.E2E
cp .env.example .env        # test-only values (UMBRACO_URL, UMBRACO_USER_LOGIN, UMBRACO_USER_PASSWORD)
npm ci && npx playwright install chromium
npm run test:e2e            # also test:e2e:ui and test:e2e:debug
```

Local runs read `.env` (see `.env.example`); CI passes the same values as environment variables. Node 24 is required
(`engines` in the E2E `package.json`). There are no retries and no fixed sleeps: wait with `expect`, `expect.poll`,
`toPass` or `waitForResponse`. Tests only read the seeded data; tests that change data create their own and delete it
in `afterEach`.

## The scenario (committed database)

The database `test-sites/Website-V19/umbraco/Data/Umbraco.sqlite.db` is **committed** (`.gitattributes` marks
`*.sqlite.db` binary; `-wal` and `-shm` are gitignored). It holds the Umbraco Starter Kit content (published) plus the
scenario every E2E test relies on. The names are exact:

- Data types `OEmbed Picker (single)` (`allowMultiple` false) and `OEmbed Picker (multiple)` (`allowMultiple` true).
- Template and document type `oEmbedTestPage` ("OEmbed Test Page"), allowed at root, with the properties
  `singleEmbed` (single), `multipleEmbed` (multiple) and `requiredEmbed` (single, mandatory).
- Published document `OEmbed Test` at the root, URL `/oembed-test/`:
  - `singleEmbed`: one item (`https://videos.example.test/one`, 560 x 315, an iframe preview).
  - `multipleEmbed`: three items, `.../one`, `.../two` and a second `.../one` with 640 x 360 (a duplicate URL).
  - `requiredEmbed`: a script-only item (`https://social.example.test/post/1`, width and height 0, a blockquote and a
    script, no iframe).
- The view `test-sites/Website-V19/Views/oEmbedTestPage.cshtml` renders every item as
  `<div class="oembed-item" data-src="@item.GetEmbedSrc()">@item.EmbedCode</div>` inside `#single`, `#multiple` and
  `#required`.
- The Starter Kit views in `Views/` are the ones the Starter Kit 18.0.0 writes itself; they run unchanged on Umbraco 19
  (the database was upgraded from 18, so Starter Kit 19.0.0 did not install). Older views make its unattended install
  hang and roll back; do not replace them. A rebuild from scratch keeps the views Starter Kit 19.0.0 writes.

### Discarding runtime noise

Running the site changes the repository: the `.sqlite.db` (runtime rows) and `appsettings.json` (Umbraco appends an
`Imaging:HMACSecretKey`). Never commit these incidental changes. Restore them:

```bash
git checkout -- test-sites/Website-V19/appsettings.json test-sites/Website-V19/umbraco/Data/Umbraco.sqlite.db
rm -f test-sites/Website-V19/umbraco/Data/Umbraco.sqlite.db-wal test-sites/Website-V19/umbraco/Data/Umbraco.sqlite.db-shm
```

Delete the -wal and -shm files after the checkout: a stale WAL next to a restored database is replayed into it, so
the restored file would no longer be the committed one. Only commit the database deliberately (after a rebuild), and
`git add` it by exact path.

### Rebuilding the scenario database

Needed after an Umbraco upgrade that the committed database cannot migrate by itself, or when the scenario changes.
(A pure Umbraco minor upgrade needs no rebuild: start the site and `UpgradeUnattended` migrates the database; then
discard the noise and commit the database deliberately.) From the repository root, with no site running:

1. Build the client: `cd src/code/Dawoe.OEmbedPickerPropertyEditor.UI.Client && npm run build`.
2. Prepare the E2E project once: `cd src/test/Dawoe.OEmbedPickerPropertyEditor.E2E && cp .env.example .env && npm ci`.
3. Delete the database and the temp folder:
   `rm -rf test-sites/Website-V19/umbraco/Data/Umbraco.sqlite.db* test-sites/Website-V19/umbraco/Data/TEMP`.
4. `dotnet build test-sites/Website-V19`, then start it: `dotnet run --no-build --project test-sites/Website-V19 --launch-profile Website-V19`.
   The unattended install creates the admin user and the Starter Kit content.
5. Wait for `"serverStatus":"Run"` from `/umbraco/management/api/v1/server/status` (about 10 seconds). Do not go on at a
   plain 200.
6. In the E2E folder: `npx playwright test --project setup` (creates `.auth/user.json`), then `npm run seed`. The seed
   prints `Seeded "OEmbed Test" (<id>) at /oembed-test/`.
7. Stop the site. Killing the process leaves a WAL that is not checkpointed. Fold it in so that no `-wal`/`-shm`
   remains: `python -c "import sqlite3;c=sqlite3.connect('test-sites/Website-V19/umbraco/Data/Umbraco.sqlite.db');print(c.execute('pragma integrity_check').fetchall(), c.execute('pragma wal_checkpoint(TRUNCATE)').fetchall());c.close()"`
8. Start the site again and check `/oembed-test/` (three `oembed-item` divs in `#multiple`, and
   `data-src="https://player.example.test/one"`) and the Delivery API item (contains `"embedCode"`). Stop it, and
   checkpoint again as in step 7.
9. `git checkout -- test-sites/Website-V19/appsettings.json` (this also drops your own edits to that file; the
   Delivery API block `Umbraco:CMS:DeliveryApi { Enabled, PublicAccess }` must stay), then
   `git add test-sites/Website-V19/umbraco/Data/Umbraco.sqlite.db` by exact path.

The seed (`scripts/seed.ts`) is not idempotent: it refuses to run when `OEmbed Test` exists. If a seed run fails, stop
the site, delete the database (`Umbraco.sqlite.db*`) and start over from step 3. Its hardening (it throws when `Home`
is missing or when the document's URL is not `/oembed-test/`) was only type-checked (`npx tsc -p . --noEmit`), never
exercised by a failing run. The seed also publishes the Starter Kit `Home` first: with `Home` unpublished, `OEmbed Test`
would be the first published root and Umbraco would serve it at `/`.

After a seed, in the same process, Starter Kit pages can answer 500 (model binding, InMemoryAuto models changed). They
are fine after a restart.

## Packing facts

- Three nupkgs: the entry package (depends on Core and UI), `.Core` (`lib/net11.0` dll) and `.UI` (`lib/net11.0` dll
  and `staticwebassets/App_Plugins/Dawoe.OEmbedPickerPropertyEditor/` with `umbraco-package.json` and the client js).
- Every package contains `icon.png` and `readme.md` (`PackageReadmeFile`, packed from `src/assets/readme.md`).
- `check-package.ps1` asserts exactly three packages by nuspec id, the dlls, the UI manifest and js, the entry's
  dependencies, `icon.png` and `readme.md` in all three, no `localhost` in the shipped client bundle, and that the
  `umbraco-package.json` version equals `VersionPrefix`. Keep the version in `src/Directory.Build.props`
  (`AssemblyVersion`, `VersionPrefix`, `InformationalVersion`) and `public/umbraco-package.json` in step.
- Verify packing changes in a fresh clone: a stale `obj/` can hide a broken setup.

## Conventions

- Tabs in the E2E TypeScript files; the .NET code projects use StyleCop analyzers.
- A behaviour change (stored value, rendering, Delivery API, editor behaviour) updates `docs/` in the same change, and
  `docs/upgrading.md` when it changes what an existing site sees.
