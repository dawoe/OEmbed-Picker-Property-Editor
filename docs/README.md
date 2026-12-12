# OEmbed Picker Property Editor documentation

**Dawoe.OEmbedPickerPropertyEditor** is an Umbraco property editor that lets editors insert items from any provider
that supports the oEmbed protocol (videos, posts, maps and more). The editor stores the URL, the size and the embed
code of each item, and your views or the Delivery API output them.

It supports **Umbraco 19.x** on **.NET 11**.

## Which version do I need?

Each major version of the package fits the Umbraco major with the same number.

| Your Umbraco version | Package version | Documentation |
|---|---|---|
| 19.x | 19.x | This documentation |
| 18.x | 18.x | [Documentation for 18.x](https://github.com/dawoe/OEmbed-Picker-Property-Editor/blob/v18/develop/README.md) |
| 17.x | 17.x | [Documentation for 17.x](https://github.com/dawoe/OEmbed-Picker-Property-Editor/blob/v17/develop/README.md) |

## Where to start

| You are | Start with |
|---|---|
| Installing the package and creating a data type | [Getting started](getting-started.md), then [Configuration](configuration.md) |
| A developer rendering the value in a view | [Rendering in views](rendering.md) |
| A developer building a headless front end | [Delivery API](delivery-api.md) |
| Updating from an earlier version | [Upgrading](upgrading.md) |

## All pages

- [Getting started](getting-started.md): requirements, installation and the first data type.
- [Configuration](configuration.md): the one data type setting, and what changing it does to existing content.
- [Rendering in views](rendering.md): `OEmbedItem`, single and multiple values, `GetEmbedSrc()` and `HasValue()`.
- [Delivery API](delivery-api.md): the JSON shape of the property.
- [Upgrading](upgrading.md): behaviour changes between versions and what runs automatically.

## Help and source

- Source code, issues and releases: <https://github.com/dawoe/OEmbed-Picker-Property-Editor>
