# Rendering in views

The package has a property value converter, so `Value<T>()` returns typed items.

## The item

`OEmbedItem` (namespace `Dawoe.OEmbedPickerPropertyEditor.Core.Models`) has these properties:

| Property | Type | Meaning |
|---|---|---|
| `Url` | `string` | The URL the editor entered. |
| `Width` | `int` | The width in pixels. `0` when none is stored. |
| `Height` | `int` | The height in pixels. `0` when none is stored. |
| `EmbedCode` | `IHtmlContent` | The embed code (the markup the provider returned), ready to output. |

`Width` and `Height` are read leniently: a stored `null` reads as `0` and a numeric string such as `"560"` is accepted.

## A single item

For a data type that does not allow multiple items, the type is `OEmbedItem`, and the value is `null` when nothing is
picked. Use a null check on `Value<…>()`:

```cshtml
@using Dawoe.OEmbedPickerPropertyEditor.Core.Models

@Model.Value<OEmbedItem>("propAlias")?.EmbedCode
```

## Multiple items

For a data type that allows multiple items, the type is `IEnumerable<OEmbedItem>`, in the order the editor sorted
them. It is an empty list when nothing is picked, so the loop needs no null check:

```cshtml
@using Dawoe.OEmbedPickerPropertyEditor.Core.Models

@foreach (var item in Model.Value<IEnumerable<OEmbedItem>>("propAlias"))
{
    <div>@item.EmbedCode</div>
}
```

The same URL may appear more than once in the list.

## The source of the iframe

`GetEmbedSrc()` returns the `src` of the first `iframe` in the embed code, or an empty string when there is none (for
example an embed that is only a script). It is an extension method in the namespace
`Dawoe.OEmbedPickerPropertyEditor.Core.Extensions`:

```cshtml
@using Dawoe.OEmbedPickerPropertyEditor.Core.Models
@using Dawoe.OEmbedPickerPropertyEditor.Core.Extensions

@Model.Value<OEmbedItem>("propAlias")?.GetEmbedSrc()
```

`GetEmbedSrc()` also accepts a `null` item and then returns an empty string.

## HasValue()

`Model.HasValue("propAlias")` is `true` only when the property has at least one item. It is `false` when the property
is empty (no stored value, an empty or whitespace string, or an empty list `[]`) and when the stored text cannot be
read as items (corrupt data, which is also logged as a warning). So `HasValue()` and `Value<…>()` agree: when
`HasValue()` is `true`, `Value<OEmbedItem>()` is not `null` and `Value<IEnumerable<OEmbedItem>>()` is not empty.

For stored text other than an empty value, `HasValue()` reads the value to decide; the result is cached, so a later
`Value<…>()` call does not read it again.
