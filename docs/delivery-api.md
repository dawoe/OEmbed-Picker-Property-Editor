# Delivery API

The property is part of the content that the
[Umbraco Delivery API](https://docs.umbraco.com/umbraco-cms/reference/content-delivery-api) returns, once the
Delivery API is enabled on the site. Nothing needs to be configured for the OEmbed Picker.

## The shape

An item is an object:

```json
{
  "url": "https://videos.example.test/one",
  "width": 560,
  "height": 315,
  "embedCode": "<iframe width=\"560\" height=\"315\" src=\"https://player.example.test/one\"></iframe>",
  "preview": "<iframe width=\"560\" height=\"315\" src=\"https://player.example.test/one\"></iframe>"
}
```

| Property | Type | Meaning |
|---|---|---|
| `url` | string | The URL the editor entered. |
| `width` | number | The width in pixels, `0` when none is stored. |
| `height` | number | The height in pixels, `0` when none is stored. |
| `embedCode` | string | The embed code (HTML). Use this one. |
| `preview` | string | The stored markup: the same text as `embedCode`. |

## One item or many

- A data type that does not allow multiple items returns the object, or `null` when nothing is picked.
- A data type that allows multiple items returns an array of objects in the editor's order, or an empty array (`[]`)
  when nothing is picked.

The properties appear under `properties` of the content item, named by the property alias:

```json
{
  "properties": {
    "singleEmbed": { "url": "https://videos.example.test/one", "width": 560, "height": 315, "embedCode": "...", "preview": "..." },
    "multipleEmbed": [ { "url": "...", "width": 560, "height": 315, "embedCode": "...", "preview": "..." } ]
  }
}
```

The embed code is HTML from the provider. Output it as markup in your own front end, and treat it with the same care
as any third-party HTML.
