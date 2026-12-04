export interface OEmbedPickerValue {
	url: string;
	width?: number;
	height?: number;
	preview: string;
}

/** Normalises a raw value (array or JSON string of an array) to an array; anything else yields []. */
export function parseValue(raw: unknown): OEmbedPickerValue[] {
	if (Array.isArray(raw)) return [...raw];
	if (typeof raw !== 'string' || raw === '') return [];
	try {
		const parsed: unknown = JSON.parse(raw);
		return Array.isArray(parsed) ? [...parsed] : [];
	} catch {
		return [];
	}
}

/** The value to store for the picked items: an emptied property stores nothing. */
export function toStoredValue(values: OEmbedPickerValue[]): OEmbedPickerValue[] | undefined {
	return values.length > 0 ? [...values] : undefined;
}
