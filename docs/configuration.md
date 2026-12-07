# Configuration

The OEmbed Picker has one setting, on the data type.

| Setting | Label in the backoffice | Default | Effect |
|---|---|---|---|
| `allowMultiple` | Allow multiple | Off | Off: editors pick one item. On: editors pick any number of items and can sort them. |

## Changing the setting on a data type that has content

The stored value is always a list of items, whatever the setting. Changing `allowMultiple` therefore does not change
or migrate stored content; it changes what is read and shown:

- **Multiple to single:** views and the Delivery API show only the first stored item. The other items stay stored. The editor still shows all stored items, without an add button, until the editor removes some.
- **Single to multiple:** the stored item shows as a list of one item. Editors can add more.

See [Rendering in views](rendering.md) for the return types: `OEmbedItem` for a single data type and
`IEnumerable<OEmbedItem>` for a multiple one.
