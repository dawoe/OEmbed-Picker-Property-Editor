import type { OEmbedPickerValue } from './value';

/**
 * A picked item in the editor. The key exists only in memory, so the same URL can be picked twice and still be
 * sorted, edited and removed on its own. Keys are never stored: use toValues before storing.
 */
export interface PickerItem {
	key: string;
	value: OEmbedPickerValue;
}

let fallbackKey = 0;

/** crypto.randomUUID, or a counter where it is missing (it needs a secure context, so plain http has none). */
function defaultCreateKey(): string {
	return typeof globalThis.crypto?.randomUUID === 'function'
		? globalThis.crypto.randomUUID()
		: `oembed-item-${++fallbackKey}`;
}

/** Gives every value its own key. */
export function toItems(values: OEmbedPickerValue[], createKey: () => string = defaultCreateKey): PickerItem[] {
	return values.map((value) => ({ key: createKey(), value }));
}

/**
 * The items for values handed in from outside. When the values equal the items' values (the editor's own value coming
 * back), the items, and so their keys and rendered cards, are kept; otherwise every value gets a new key.
 */
export function syncItems(
	items: PickerItem[],
	values: OEmbedPickerValue[],
	createKey: () => string = defaultCreateKey,
): PickerItem[] {
	const same = values.length === items.length && values.every((value, i) => sameValue(value, items[i].value));
	return same ? items : toItems(values, createKey);
}

function sameValue(a: OEmbedPickerValue, b: OEmbedPickerValue): boolean {
	return a.url === b.url && a.width === b.width && a.height === b.height && a.preview === b.preview;
}

/** The values of the items, in order, without their keys. */
export function toValues(items: PickerItem[]): OEmbedPickerValue[] {
	return items.map((item) => item.value);
}

/** Appends the value as a new item. */
export function addItem(
	items: PickerItem[],
	value: OEmbedPickerValue,
	createKey: () => string = defaultCreateKey,
): PickerItem[] {
	return [...items, { key: createKey(), value }];
}

/** Replaces the value of the item with this key; other items, including the same URL, are kept. */
export function replaceItem(items: PickerItem[], key: string, value: OEmbedPickerValue): PickerItem[] {
	return items.map((item) => (item.key === key ? { key, value } : item));
}

/** Removes only the item with this key. */
export function removeItem(items: PickerItem[], key: string): PickerItem[] {
	return items.filter((item) => item.key !== key);
}

/** Puts the items in the order of the keys. Unknown keys are ignored; items whose key is missing keep their order at the end. */
export function reorder(items: PickerItem[], keys: string[]): PickerItem[] {
	const byKey = new Map(items.map((item) => [item.key, item]));
	const ordered = keys.flatMap((key) => {
		const item = byKey.get(key);
		byKey.delete(key);
		return item ? [item] : [];
	});
	return [...ordered, ...byKey.values()];
}

/** Whether another item can be added: never when readonly, and only to an empty picker unless it allows multiple. */
export function canAdd(count: number, opts: { readonly: boolean; allowMultiple: boolean }): boolean {
	if (opts.readonly) return false;
	return opts.allowMultiple || count === 0;
}
