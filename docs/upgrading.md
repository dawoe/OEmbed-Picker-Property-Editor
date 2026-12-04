# Upgrading

## Next version

Behaviour changes when reading stored values:

- `HasValue()` is now `false` for an empty property (no value, an empty or whitespace string, or an empty list `[]`).
- Stored JSON that cannot be read is now logged as a warning; the value is `null` (an empty list when multiple items are allowed).
- `width` and `height` are read leniently: `null` reads as `0`, and numeric strings such as `"560"` are accepted.
- `GetEmbedSrc()` returns the `src` of the first iframe in the embed code.
