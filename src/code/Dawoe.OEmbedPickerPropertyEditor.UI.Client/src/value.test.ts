import { describe, expect, it } from 'vitest';
import { parseValue, toStoredValue, type OEmbedPickerValue } from './value';

const item: OEmbedPickerValue = { url: 'https://example.com/v', width: 640, height: 360, preview: '<iframe></iframe>' };

describe('parseValue', () => {
	it('parseValue_Array_Returns_Copy', () => {
		const input = [item];
		const result = parseValue(input);
		expect(result).toEqual(input);
		expect(result).not.toBe(input);
	});

	it('parseValue_Json_String', () => {
		expect(parseValue(JSON.stringify([item]))).toEqual([item]);
	});

	it.each([null, undefined, '', '[]'])('parseValue_Empty_Inputs_Are_Empty (%j)', (raw) => {
		expect(parseValue(raw)).toEqual([]);
	});

	it('parseValue_Invalid_Json_Is_Empty', () => {
		expect(parseValue('[{')).toEqual([]);
	});

	it('parseValue_Object_Is_Empty', () => {
		expect(parseValue({})).toEqual([]);
	});
});

describe('toStoredValue', () => {
	it('toStoredValue_Empty_Is_Undefined', () => {
		expect(toStoredValue([])).toBeUndefined();
	});

	it('toStoredValue_Keeps_Items', () => {
		const other: OEmbedPickerValue = { ...item, url: 'https://example.com/w' };
		expect(toStoredValue([item, other])).toEqual([item, other]);
	});
});
