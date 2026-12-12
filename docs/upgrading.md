# Upgrading

## From an older major version

Each major version of the package fits the Umbraco major with the same number (see
[Which version do I need?](README.md#which-version-do-i-need)). Upgrade Umbraco first, then the package.

### Coming from a package version before 16.0.1

The package no longer runs migrations. Versions 16.0.1 to 18.x ran one on the first start after the upgrade: it
changes the backoffice UI alias of existing OEmbed Picker data types to `Dawoe.OEmbedPickerPropertyEditor.Ui`.
A site on a package version before 16.0.1 first upgrades to a package version from 16.0.1 to 18.x and starts once,
so that migration runs, and only then moves to 19. Stored content is not changed.

## 19.0.0

- Requires Umbraco 19 and .NET 11. Upgrade Umbraco to 19 first (Umbraco 19 upgrades from 16.4 or later), then the
  package.
- Stored values, rendering in views and the Delivery API output are unchanged. Nothing needs to be done by hand.
- The package no longer runs migrations. A site on a package version before 16.0.1 must first go through a package
  version from 16.0.1 to 18.x, see
  [Coming from a package version before 16.0.1](#coming-from-a-package-version-before-1601).

## 18.1.0

Behaviour changes when reading stored values:

- `HasValue()` is now `false` for an empty property (no value, an empty or whitespace string, or an empty list `[]`)
  and for stored text that cannot be read as items. It is `true` only when there is at least one item. See
  [Rendering in views](rendering.md#hasvalue).
- Stored JSON that cannot be read is now logged as a warning; the value is `null` (an empty list when multiple items are allowed).
- `width` and `height` are read leniently: `null` reads as `0`, and numeric strings such as `"560"` are accepted.
- `GetEmbedSrc()` returns the `src` of the first iframe in the embed code.

Behaviour changes in the backoffice editor:

- The same URL can be picked more than once. Each picked item is kept apart, so sorting, editing and removing one item
  never touches another item with the same URL.
- The stored markup is no longer inserted into the backoffice. A preview loads only the `src` of the embed's first
  iframe, in a sandboxed iframe that runs on the provider's origin (players such as YouTube work), never on the
  backoffice's. Only `http(s)` URLs on another origin are loaded. An embed without such an iframe, such as a
  script-only widget, shows a plain card with the provider's host instead of a preview.
- A mandatory property now blocks publishing when no item is picked. Save shows Umbraco's standard validation message
  and still saves; Save and Publish is blocked.
- An empty property stores nothing. Emptying the picker no longer saves an empty list, so `HasValue()` is `false`
  for it.
