/**
 * How a card shows an embed's preview: `'frame'` renders the stored markup in a sandboxed iframe, `'card'` shows
 * a plain card with the provider host instead (markup without an iframe, such as a script-only widget, or none).
 */
export type PreviewMode = 'frame' | 'card';

const iframeTag = /<iframe\b/i;

/** `'frame'` when the preview markup contains an `<iframe` tag (any case); otherwise `'card'`. */
export function previewMode(preview: string | undefined): PreviewMode {
	return preview && iframeTag.test(preview) ? 'frame' : 'card';
}

/** The host of the URL, or the input itself when it is not a URL or has no host (such as `mailto:`). */
export function providerHost(url: string): string {
	try {
		return new URL(url).host || url;
	} catch {
		return url;
	}
}

/** The preview markup as a minimal HTML document for an iframe's `srcdoc`, with the embed filling the frame. */
export function previewSrcdoc(preview: string): string {
	return (
		'<!doctype html><html><head><style>html,body{margin:0;height:100%;overflow:hidden}iframe{width:100%;height:100%;border:0}</style></head>' +
		`<body>${preview}</body></html>`
	);
}
