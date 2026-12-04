import { describe, expect, it } from 'vitest';
import { previewMode, previewSrcdoc, providerHost } from './preview';

const video =
	'<iframe width="560" height="315" srcdoc="&lt;p&gt;fake video one&lt;/p&gt;" src="https://player.example.test/one" title="Fake one"></iframe>';

// The seeded requiredEmbed markup: a provider that only sends a script and a blockquote, no iframe.
const scriptOnly =
	'<blockquote class="fake-post"><p>fake post</p></blockquote><script src="https://social.example.test/widgets.js"></script>';

describe('previewMode', () => {
	it('previewMode_Iframe_Is_Frame', () => {
		expect(previewMode(video)).toBe('frame');
	});

	it('previewMode_Uppercase_IFRAME_Is_Frame', () => {
		expect(previewMode('<IFRAME SRC="https://player.example.test/one"></IFRAME>')).toBe('frame');
	});

	it('previewMode_ScriptOnly_Is_Card', () => {
		expect(previewMode(scriptOnly)).toBe('card');
	});

	it('previewMode_Unclosed_Iframe_Is_Frame', () => {
		expect(previewMode('<iframe')).toBe('frame');
	});

	it('previewMode_Word_Iframe_Without_Tag_Is_Card', () => {
		expect(previewMode('<p>iframe</p>')).toBe('card');
	});

	it('previewMode_Empty_Is_Card', () => {
		expect(previewMode('')).toBe('card');
		expect(previewMode(undefined)).toBe('card');
	});
});

describe('providerHost', () => {
	it('providerHost_Returns_Host', () => {
		expect(providerHost('https://social.example.test/post/1')).toBe('social.example.test');
	});

	it('providerHost_Invalid_Url_Returns_Input', () => {
		expect(providerHost('not a url')).toBe('not a url');
	});

	it('providerHost_No_Host_Returns_Input', () => {
		expect(providerHost('javascript:alert(1)')).toBe('javascript:alert(1)');
		expect(providerHost('mailto:someone@example.test')).toBe('mailto:someone@example.test');
	});
});

describe('previewSrcdoc', () => {
	it('previewSrcdoc_Contains_Preview_In_Body', () => {
		expect(previewSrcdoc(video)).toBe(
			'<!doctype html><html><head><style>html,body{margin:0;height:100%;overflow:hidden}iframe{width:100%;height:100%;border:0}</style></head>' +
				`<body>${video}</body></html>`,
		);
	});
});
