// The first iframe's src attribute (double, single or unquoted). `\s` before `src` skips `srcdoc` and `data-src`.
const iframeSrc = /<iframe\b[^>]*?\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i;

const namedEntities: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };

function decodeEntities(value: string): string {
	return value.replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt);/gi, (entity, name: string) => {
		const lower = name.toLowerCase();
		if (lower.startsWith('#x')) return String.fromCodePoint(parseInt(lower.slice(2), 16));
		if (lower.startsWith('#')) return String.fromCodePoint(parseInt(lower.slice(1), 10));
		return namedEntities[lower] ?? entity;
	});
}

/**
 * The `src` of the first iframe in the preview markup, when it is safe to load in the backoffice: an absolute
 * `http(s)` URL on another origin than the backoffice. Otherwise `undefined` (no iframe, no src, a relative or
 * same-origin URL, or another scheme such as `javascript:` or `data:`).
 *
 * The preview frame gets `allow-same-origin` so players such as YouTube work; that is only safe because the frame
 * then runs on the provider's origin, never on the backoffice's.
 */
export function previewFrameSrc(preview: string | undefined, backofficeOrigin: string): string | undefined {
	const match = preview ? iframeSrc.exec(preview) : null;
	if (!match) return undefined;
	const src = decodeEntities((match[1] ?? match[2] ?? match[3]).trim());
	let url: URL;
	try {
		url = new URL(src);
	} catch {
		return undefined;
	}
	if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;
	if (url.origin === backofficeOrigin) return undefined;
	return url.href;
}

/** The host of the URL, or the input itself when it is not a URL or has no host (such as `mailto:`). */
export function providerHost(url: string): string {
	try {
		return new URL(url).host || url;
	} catch {
		return url;
	}
}
