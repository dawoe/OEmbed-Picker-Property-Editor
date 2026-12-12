# Umbraco 19 support: design

Date: 2026-12-12. Status: draft, awaiting approval.

## Intent

Umbraco 19.0.0 is released (10 December 2026, .NET 11). The package follows the Umbraco majors: package 19.x for
Umbraco 19. Before `develop` moves to 19, the Umbraco 18 line is frozen on its own branches so it can keep getting
fixes and releases, the same way the 17 line lives on `v17/develop` and `v17/master`.

While moving to 19, the package's migration code is removed. The only migration (16.0.1, which renames the backoffice
UI alias of OEmbed Picker data types to `Dawoe.OEmbedPickerPropertyEditor.Ui`) has had three majors to run, and
Umbraco 19 sites cannot come straight from anything older than 16.4.

## Goals

1. An Umbraco 18 line on `v18/develop` and `v18/master` with working pipelines (beta to MyGet from `v18/develop`,
   release to nuget.org from `v18/master`, PR validation on PRs to `v18/develop`).
2. On `develop` (through a `feature/umbraco-19` branch and a PR): package 19.0.0 that builds against, runs on and is
   tested against Umbraco 19.0.0 on .NET 11.
3. All migration code gone from the package.
4. Docs, CLAUDE.md and the test site describe and exercise Umbraco 19.

## Non-goals

- No change to the stored value, the property editor alias, the value converter output or the Delivery API output.
  These are public contracts (CLAUDE.md).
- No new features and no client refactors beyond what the 19 build requires.
- No cleanup of the `Umbraco.Core.Upgrader.State+Dawoe.OEmbedPickerPropertyEditor` row in existing databases. It
  stays as it is.
- No changes to `v17/*` or `v16/*`.

## Anti-goals (a failure even if it builds)

- Changing `release.yml`'s file name, on any branch: the nuget.org Trusted Publishing policy is bound to it.
- A Umbraco-18-targeting 19.x package reaching MyGet: the version bump to 19.0.0 must land in the same merge as the
  move to Umbraco 19, never before it on `develop`.
- `v18/*` pipelines publishing from or validating `develop`, or the other way round.
- Committing runtime noise from the test sites (see CLAUDE.md, "Discarding runtime noise").

## Constraints

- Umbraco 19 targets `net11.0` only. Building needs the .NET 11 SDK; the machine has only .NET 10 SDKs. The user
  installs it (for example `winget install Microsoft.DotNet.SDK.11`); latest is 11.0.1.
- GitHub Actions `actions/setup-dotnet` uses `dotnet-version: '10.x'` in six places; on `develop` they become `'11.x'`.
- Trusted publishing to nuget.org is keyed on owner, repository and workflow file name, not branch; releasing from
  `v18/master` with the same `release.yml` needs no policy change.
- Pushing branches and opening the PR are outward-facing: the builder confirms each with the user before doing it.

## Approaches considered (test site)

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Add `test-sites/Website-V19` as a copy of V18 moved to 19; V18 leaves the `develop` solution but stays on disk | Follows the V17 to V18 precedent; `v18/*` keeps a working V18 site. One more folder; every V18 path on `develop` (CLAUDE.md, CI, seed) changes to V19 |
| B | Upgrade `Website-V18` in place | Fewer path changes, but the folder name no longer matches its version and breaks the pattern |

The user chose A.

For the migrations the user chose: remove all migration code (not keep a no-op plan that records state).

## Design

### Part 1: the Umbraco 18 line (`v18/develop`, `v18/master`)

1. `v18/develop` is created from `develop` (`aa6bf73`), `v18/master` from `master` (`fa05630`, release 18.1.0). Their
   content is the same.
2. On `v18/develop`, one commit, following the v17 commits "Bump version number" and "Updated build configuration":
   - Version 18.1.0 becomes **18.1.1** in `src/Directory.Build.props` (`AssemblyVersion`, `VersionPrefix`,
     `InformationalVersion`) and `public/umbraco-package.json` (`version`). (Builder's call, following v17, where the
     line bumped its patch version after the release. 18.1.0 is already released and tagged.)
   - `beta-release.yml`: `branches: [ "v18/develop" ]`.
   - `pr-validation.yml`: `branches: - v18/develop`.
   - `release.yml`: `if: github.ref == 'refs/heads/v18/master'`.
   - `README.md`, `docs/README.md`, `src/assets/readme.md`: nothing changes; they already describe 18.x.
   - `CLAUDE.md`: the branch and pipeline section says this is the 18 line on `v18/develop` (integration) and
     `v18/master` (release), beta on push to `v18/develop`, release from `v18/master`, PR validation on PRs to
     `v18/develop`, and that `develop` is now the Umbraco 19 line. (Builder's call: otherwise anyone fixing 18.x is
     sent to `develop`.)
3. `v18/master` gets the pipeline changes too (so a `workflow_dispatch` on `v18/master` passes the `if:`): merge
   `v18/develop` into `v18/master` after the first commit. `master` is `aa6bf73` plus merge commits, so this is a merge,
   not a fast-forward. The version bump on `v18/master` is harmless: nothing publishes until a manual release.
4. Push both branches (after the user confirms). The push to `v18/develop` runs `beta-release.yml` and publishes
   `18.1.1-beta-<n>` to MyGet; that is the check that the pipeline works.

### Part 2: Umbraco 19 on `feature/umbraco-19` (from `develop`)

**Build and packages**

- All `TargetFrameworks`/`TargetFramework` `net10.0` to `net11.0`: the three code projects, `src/test/Directory.Build.props`,
  the new test site.
- `src/Directory.Packages.props`: `Umbraco.Cms.Web.Website` `[19.0.0, 20.0.0)`, `Umbraco.Cms.Tests.Integration`
  `[19.0.0]`. Other test packages: bump only if they do not work on .NET 11.
- Remove any direct references to `Microsoft.Extensions.Options`, `.Hosting.Abstractions`,
  `.Configuration.Abstractions` or `.Caching.Abstractions` if present (NU1510 on .NET 11).
- Version **19.0.0** in `Directory.Build.props` and `public/umbraco-package.json`.
- Client: `@umbraco-cms/backoffice` `~19.0.0` (`npm install`, commit the lock file). Fix whatever `tsc` and `vitest`
  report. Known 19 client breaks (cookie auth, removed `supportsVariantChange`, conditions setting `permitted`,
  removed `tryExecuteAndNotify`, `UmbDefaultItemModel`) are not believed to be used, the build confirms it.
- E2E: `@umbraco-cms/acceptance-test-helpers` to its 19.x version.
- `.github/scripts/check-package.ps1`: `lib/net10.0` to `lib/net11.0` (two lines).
- Workflows on `develop` (`pr-validation.yml`, `beta-release.yml`, `release.yml`): `dotnet-version: '11.x'`
  everywhere. Their branch triggers stay `develop` / `master`.

**Migrations removed**

Delete:

- `src/code/Dawoe.OEmbedPickerPropertyEditor.Core/Migrations/` (the plan, `RunMigrationsHandler`, `V_16_0_1/UpdatePropertyEditorUiAlias`)
- `src/code/Dawoe.OEmbedPickerPropertyEditor.Core/OEmbedComposer.cs` (it only registers the migration handler)
- `src/test/Dawoe.OEmbedPickerPropertyEditor.Core.Tests/Migrations/`
- `src/test/Dawoe.OEmbedPickerPropertyEditor.Integration.Tests/Migrations/`
- In `PackageBootTests.cs`: the `Migration_Plan_Runs_At_Boot` test and the assertion that `OEmbedComposer` is loaded
  (keep the runtime level and property editor assertions). Update the class comment that mentions the migration runner.

Existing sites keep their `16.0.1` state row; nothing reads it any more. A future migration plan with the same name
would continue from `16.0.1` on those sites and from the initial state on new sites; that is accepted.

**Test site `test-sites/Website-V19`**

- Copy `test-sites/Website-V18` (tracked files only, including the committed `Umbraco.sqlite.db`, `Views/`,
  `appsettings*.json`) to `test-sites/Website-V19`. Rename the project file to `Website-V19.csproj`, launch profile
  to `Website-V19`. Same ports (`https://localhost:44350`, http `24709`), so the E2E `.env` and CI URLs do not change.
- `Umbraco.Cms`, `Umbraco.Cms.DevelopmentMode.Backoffice` and `Umbraco.TheStarterKit` to 19.0.0 (all three exist on
  nuget.org), `net11.0`. `Bergmania.OpenStreetMap` 8.2.0 stays: it accepts Umbraco `[17.0.0, 21.0.0)` and satisfies
  Starter Kit 19's `>= 7.0.0`. If Starter Kit 19 changes its views, keep the ones it writes itself (CLAUDE.md).
- The slnx swaps `../test-sites/Website-V18/Website-V18.csproj` for `../test-sites/Website-V19/Website-V19.csproj`.
  `Website-V18` stays on disk, out of the solution (as V17 is).
- Database: start the site once; `UpgradeUnattended` migrates the committed 18 database to 19. Then fold the WAL in
  (CLAUDE.md, step 7), check `/oembed-test/` and the Delivery API item (step 8), restore `appsettings.json`, and
  `git add` the database by exact path. Fallback when the unattended upgrade fails: rebuild from scratch with the seed
  (CLAUDE.md, "Rebuilding the scenario database"), on V19.
- `.NET 11` strict Base64: if the site fails to start on the `Imaging:HMACSecretKey` Umbraco appended earlier, it is
  runtime noise in `appsettings.json` and must not be in the committed file anyway.
- Paths: `pr-validation.yml` (start step `working-directory` and `--launch-profile`), `scripts/seed.ts` (comment and
  `viewPath`), CLAUDE.md all point at V19.

**Docs (same change, as CLAUDE.md requires)**

- `README.md`: "Supports Umbraco 19.x (.NET 11). For Umbraco 18 use the 18.x package (branch `v18/develop`)." Changelog
  entry `### 19.0.0`: support for Umbraco 19; migration code removed.
- `src/assets/readme.md`: Umbraco 19.x (.NET 11).
- `docs/README.md`: "supports Umbraco 19.x on .NET 11"; the version table gets a 19.x row ("This documentation") and
  the 18.x row links to `https://github.com/dawoe/OEmbed-Picker-Property-Editor/blob/v18/develop/README.md`.
- `docs/getting-started.md`: Umbraco 19 / .NET 11; for Umbraco 18 use 18.x.
- `docs/upgrading.md`: the "From an older major version" paragraph about the automatic 16.0.1 migration is replaced:
  the package no longer runs migrations; a site on a package version before 16.0.1 must first upgrade to a package
  version from 16.0.1 to 18.x and start once, so the data type alias is changed, before going to 19. New `## 19.0.0`
  section: requires Umbraco 19 and .NET 11; no change to stored values, rendering or the Delivery API; migration
  removed (as above).
- `CLAUDE.md`: Umbraco 19 (.NET 11); the Core project description without the migration; Website-V19 everywhere V18
  is named for this branch; `test-sites/Website-V18/` is not part of this branch's solution; branches: `develop` is
  now 19, the 18 line on `v18/develop` / `v18/master`; packing facts `lib/net11.0`; Starter Kit version note.
- Run both doc checks (`check-doc-links.tests.ps1`, `check-doc-links.ps1`).

**Verification before the PR**

- `npm test` and `npm run build` in the client.
- `dotnet build` and `dotnet test` from `src/`.
- `dotnet pack -c Release -o <dir>` and `check-package.ps1` (in pwsh, from the repo root). Ideally in a fresh clone.
- Site runs, E2E suite passes against Website-V19.
- Manual look in the backoffice: pick, preview, sort, remove, required validation.

## Order of work

1. User installs the .NET 11 SDK.
2. Part 1 (v18 branches), pushed after confirmation; check the MyGet beta run.
3. Part 2 on `feature/umbraco-19`, PR to `develop` after confirmation. `pr-validation.yml` on the PR runs with
   `11.x` (the workflow file of the PR branch is used).

## Where this spec lives

This spec and its plan are committed on `feature/umbraco-19`, not on `develop` before the cut and not on `v18/*`.

## Left to the builder

- Exact versions of test packages and npm dev dependencies that need a bump for .NET 11 / backoffice 19.
- Fixes for compiler or analyzer errors the 19 upgrade reveals (C# and TypeScript), within the non-goals.
- Commit granularity on the feature branch.
