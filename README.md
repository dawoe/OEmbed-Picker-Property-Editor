# OEmbed Picker Property Editor for Umbraco

[![PR validation](https://github.com/dawoe/OEmbed-Picker-Property-Editor/actions/workflows/pr-validation.yml/badge.svg)](https://github.com/dawoe/OEmbed-Picker-Property-Editor/actions/workflows/pr-validation.yml)
[![NuGet](https://img.shields.io/nuget/v/Dawoe.OEmbedPickerPropertyEditor.svg)](https://www.nuget.org/packages/Dawoe.OEmbedPickerPropertyEditor)
[![MyGet pre-release](https://img.shields.io/myget/dawoe-umbraco/vpre/Dawoe.OEmbedPickerPropertyEditor.svg)](https://www.myget.org/feed/dawoe-umbraco/package/nuget/Dawoe.OEmbedPickerPropertyEditor)

An Umbraco property editor that lets editors insert items from any provider that supports the oEmbed protocol (videos,
posts, maps and more) by pasting a URL. Supports **Umbraco 19.x** (.NET 11). For Umbraco 18 use the 18.x package
(branch `v18/develop`), for Umbraco 17 the 17.x package (branch `v17/develop`).

## Installation

```bash
dotnet add package Dawoe.OEmbedPickerPropertyEditor
```

If a project only renders the content and does not host the backoffice, `Dawoe.OEmbedPickerPropertyEditor.Core` is
enough.

## Usage

1. In Umbraco create a data type and choose **OEmbed Picker** as the property editor.
2. Tick **Allow multiple** if editors may add more than one item.
3. Add a property that uses the data type to a document type.

In a view:

```cshtml
@using Dawoe.OEmbedPickerPropertyEditor.Core.Models

@Model.Value<OEmbedItem>("propAlias")?.EmbedCode

@foreach (var item in Model.Value<IEnumerable<OEmbedItem>>("multiAlias"))
{
    <div>@item.EmbedCode</div>
}
```

## Documentation

See the [documentation](docs/README.md):

- [Getting started](docs/getting-started.md)
- [Configuration](docs/configuration.md)
- [Rendering in views](docs/rendering.md)
- [Delivery API](docs/delivery-api.md)
- [Upgrading](docs/upgrading.md)

## Changelog

### 19.0.0

- Support for Umbraco 19 (.NET 11)
- The package no longer runs migrations; sites on a package version before 16.0.1 upgrade through 18.x first, see
  [Upgrading](docs/upgrading.md)

### 18.1.0

- Support for Umbraco 18
- Behaviour changes in reading stored values and in the backoffice editor, see [Upgrading](docs/upgrading.md)

### 16.0.0

- Support for Umbraco 16

### 13.0.0

- Support for Umbraco 13

### 12.1.0

- Fixes (#31)
- Better Delivery API support

### 12.0.0

- Support for Umbraco 12

### 11.0.0

- Support for Umbraco 11

### 10.0.0

- Support for Umbraco 10
- Converted UI project to razor class library
- Breaking change :  Moved classes in Dawoe.OEmbedPropertyEditor namespace to Dawoe.OEmbedPropertyEditor.Core namespace.

### 5.1.0

- Fix for deserializing property value when editor was a different property editor previously. Thanks to @bjarnef for the PR (#23)
- Added extension method to solve issues like (#20)

### 5.0.0

- Support for Umbraco V9
- Fixes #17

### 4.3.0

- Add "edit" functionality to your embeds thanks to @bjarnef ([#15](https://github.com/dawoe/OEmbed-Picker-Property-Editor/pull/15))

### 4.2.0

- Make classes for configuration public ([#4](https://github.com/dawoe/OEmbed-Picker-Property-Editor/pull/4))
- UI Improvements thanks to @TRexStark ([#5](https://github.com/dawoe/OEmbed-Picker-Property-Editor/pull/5))

### 4.1.0

- Make compatible with Umbraco 8.1.0 and up

### 4.0.0

- V8 support
- Different return type from value converter
- Macro Parameter editor support

### 3.0.0

- Better support for modelsbuilder. It now returns IHtmlstring or IEnumerable<IHtmlstring> instead of object when generating models. 
  This is can be a potentially breaking changes because the models will be generated differently.

### 2.0.3

- Fix typo

### 2.0.2

- Fix issue #3: Mandatory field not working

### 2.0.1

- Fix issue #2: Property editor doesn't work when used inside Leblender editor

### 2.0.0

- Remove serving of clientside resources through handler. Now files are extracted on first run after installing.

### 1.0.1

- Fix issue #1: Conflict with nuPickers

### 1.0.0

- Initial release

## Development

The repository follows a `src/code`, `src/test` and `test-sites` layout, with a test site that has a committed
scenario database. See [CLAUDE.md](CLAUDE.md) for the build, test and release commands. `develop` is the integration
branch; a push to it publishes a pre-release to MyGet. Releases are published to nuget.org from `master`.

## Contact

Feel free to contact me on twitter : [@dawoe21](https://twitter.com/dawoe21)
