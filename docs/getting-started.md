# Getting started

This guide takes an Umbraco 19 site to a working OEmbed Picker.

## Requirements

- Umbraco 19.x on .NET 11. For Umbraco 18 or 17, use version 18.x or 17.x of the package (see
  [Which version do I need?](README.md#which-version-do-i-need)).

## 1. Install the package

```bash
dotnet add package Dawoe.OEmbedPickerPropertyEditor
```

The package contains the property editor, its backoffice client and the value converter. No other setup is needed:
there is nothing to add to `Program.cs`.

Install `Dawoe.OEmbedPickerPropertyEditor.Core` alone only in a project that renders the content but does not host
the backoffice. It has the value converter and the `OEmbedItem` model, but not the editor UI.

## 2. Create a data type

1. Go to **Settings**, **Data Types** and create a data type.
2. Choose **OEmbed Picker** as the property editor and name the data type, for example "OEmbed Picker".
3. Tick **Allow multiple** if editors may add more than one item (see [Configuration](configuration.md)).
4. Save.

## 3. Add a property

Add a property that uses the data type to a document type. Make it mandatory if an item is required: publishing without
an item is then blocked with a validation message. Save shows the message and still saves.

## 4. Render it

Editors paste a URL in the backoffice and the editor stores the item. Output it in a view as described in
[Rendering in views](rendering.md), or read it from the [Delivery API](delivery-api.md).
