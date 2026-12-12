# OEmbed Picker Property Editor

An Umbraco property editor that lets editors insert items from any provider that supports the oEmbed protocol
(videos, posts, maps and more) by pasting a URL. The editor stores the URL, the size and the embed code, and your
views render it.

Supports **Umbraco 18.x** (.NET 10). For earlier Umbraco majors, use the package version with the same major number
(for example 17.x for Umbraco 17).

## Installation

```bash
dotnet add package Dawoe.OEmbedPickerPropertyEditor
```

If a project only renders the content and does not host the backoffice, `Dawoe.OEmbedPickerPropertyEditor.Core` is
enough.

## Usage

1. In the backoffice create a data type and choose **OEmbed Picker** as the property editor.
2. Tick **Allow multiple** if editors may add more than one item.
3. Add a property that uses the data type to a document type.

Render a single item in a view:

```cshtml
@using Dawoe.OEmbedPickerPropertyEditor.Core.Models

@Model.Value<OEmbedItem>("propAlias")?.EmbedCode
```

Render multiple items:

```cshtml
@using Dawoe.OEmbedPickerPropertyEditor.Core.Models

@foreach (var item in Model.Value<IEnumerable<OEmbedItem>>("propAlias"))
{
    <div>@item.EmbedCode</div>
}
```

## Documentation

- [Getting started](https://github.com/dawoe/OEmbed-Picker-Property-Editor/blob/v18/master/docs/getting-started.md)
- [Configuration](https://github.com/dawoe/OEmbed-Picker-Property-Editor/blob/v18/master/docs/configuration.md)
- [Rendering in views](https://github.com/dawoe/OEmbed-Picker-Property-Editor/blob/v18/master/docs/rendering.md)
- [Delivery API](https://github.com/dawoe/OEmbed-Picker-Property-Editor/blob/v18/master/docs/delivery-api.md)
- [Upgrading](https://github.com/dawoe/OEmbed-Picker-Property-Editor/blob/v18/master/docs/upgrading.md)

Source code, issues and releases: <https://github.com/dawoe/OEmbed-Picker-Property-Editor>
