import { describe, expect, it } from 'vitest';
import { addItem, canAdd, removeItem, reorder, replaceItem, syncItems, toItems, toValues, type PickerItem } from './items';
import type { OEmbedPickerValue } from './value';

const video = (name: string, width = 560, height = 315): OEmbedPickerValue => ({
	url: `https://videos.example.test/${name}`,
	width,
	height,
	preview: `<iframe src="https://player.example.test/${name}" width="${width}" height="${height}"></iframe>`,
});

// The same URL twice, at different sizes.
const small = video('one');
const large = video('one', 640, 360);

/** A predictable key generator: k1, k2, ... */
function counter(): () => string {
	let next = 0;
	return () => `k${++next}`;
}

describe('items', () => {
	it('toItems_Gives_Unique_Keys_To_Duplicate_Urls', () => {
		const items = toItems([small, large]);

		expect(items.map((i) => i.value)).toEqual([small, large]);
		expect(items[0].key).toBeTruthy();
		expect(items[0].key).not.toBe(items[1].key);
	});

	it('removeItem_Removes_Only_The_Keyed_Duplicate', () => {
		const items = toItems([small, large, video('two')], counter());

		const result = removeItem(items, 'k2');

		expect(result.map((i) => i.key)).toEqual(['k1', 'k3']);
		expect(toValues(result)).toEqual([small, video('two')]);
		expect(items).toHaveLength(3);
	});

	it('replaceItem_Replaces_Only_The_Keyed_Duplicate', () => {
		const items = toItems([small, large], counter());
		const edited = video('one', 800, 450);

		const result = replaceItem(items, 'k2', edited);

		expect(result).toEqual([
			{ key: 'k1', value: small },
			{ key: 'k2', value: edited },
		]);
		expect(toValues(items)).toEqual([small, large]);
	});

	it('reorder_Keeps_Duplicates_Distinct', () => {
		const items = toItems([small, video('two'), large], counter());

		const result = reorder(items, ['k3', 'k1', 'k2']);

		expect(result.map((i) => i.key)).toEqual(['k3', 'k1', 'k2']);
		expect(toValues(result)).toEqual([large, small, video('two')]);
		expect(items.map((i) => i.key)).toEqual(['k1', 'k2', 'k3']);
	});

	it('toValues_Drops_Keys', () => {
		const items: PickerItem[] = [{ key: 'k1', value: small }];

		const result = toValues(items);

		expect(result).toEqual([small]);
		expect(result[0]).not.toHaveProperty('key');
	});

	it('addItem_Appends_With_A_New_Key', () => {
		const items = toItems([small], counter());

		const result = addItem(items, large, () => 'new');

		expect(result).toEqual([
			{ key: 'k1', value: small },
			{ key: 'new', value: large },
		]);
		expect(items).toHaveLength(1);
	});

	it('syncItems_Same_Values_Keep_Their_Keys', () => {
		const items = toItems([small, large], counter());

		// Equal values, but new objects: the workspace may hand back a copy of what the editor emitted.
		const result = syncItems(items, [{ ...small }, { ...large }], () => 'new');

		expect(result).toBe(items);
	});

	it('syncItems_Changed_Values_Get_New_Keys', () => {
		const items = toItems([small, large], counter());

		const result = syncItems(items, [large], () => 'new');

		expect(result).toEqual([{ key: 'new', value: large }]);
	});

	it.each([
		[0, { readonly: false, allowMultiple: false }, true],
		[1, { readonly: false, allowMultiple: false }, false],
		[1, { readonly: false, allowMultiple: true }, true],
		[0, { readonly: true, allowMultiple: false }, false],
		[1, { readonly: true, allowMultiple: true }, false],
	])('canAdd (%i, %j) is %s', (count, opts, expected) => {
		expect(canAdd(count, opts)).toBe(expected);
	});
});
