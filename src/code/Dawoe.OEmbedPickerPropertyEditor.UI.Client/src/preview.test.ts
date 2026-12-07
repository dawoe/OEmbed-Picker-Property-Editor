import { describe, expect, it } from 'vitest';
import { previewFrameSrc, providerHost } from './preview';

const backoffice = 'https://localhost:44350';

const video =
	'<iframe width="560" height="315" srcdoc="&lt;p&gt;fake video one&lt;/p&gt;" src="https://player.example.test/one" title="Fake one"></iframe>';

// The seeded requiredEmbed markup: a provider that only sends a script and a blockquote, no iframe.
const scriptOnly =
	'<blockquote class="fake-post"><p>fake post</p></blockquote><script src="https://social.example.test/widgets.js"></script>';

describe('previewFrameSrc', () => {
	it('previewFrameSrc_Returns_Iframe_Src', () => {
		expect(previewFrameSrc(video, backoffice)).toBe('https://player.example.test/one');
	});

	it('previewFrameSrc_Decodes_Entities', () => {
		const markup = '<iframe src="https://player.example.test/embed/1?feature=oembed&amp;start=10"></iframe>';
		expect(previewFrameSrc(markup, backoffice)).toBe('https://player.example.test/embed/1?feature=oembed&start=10');
	});

	it('previewFrameSrc_Single_Quoted_And_Uppercase', () => {
		expect(previewFrameSrc("<IFRAME SRC='https://player.example.test/one'></IFRAME>", backoffice)).toBe(
			'https://player.example.test/one',
		);
	});

	it('previewFrameSrc_First_Iframe_Wins', () => {
		const markup =
			'<iframe src="https://player.example.test/first"></iframe><iframe src="https://player.example.test/second"></iframe>';
		expect(previewFrameSrc(markup, backoffice)).toBe('https://player.example.test/first');
	});

	it('previewFrameSrc_Ignores_Srcdoc_And_Data_Src', () => {
		expect(previewFrameSrc('<iframe data-src="https://player.example.test/lazy" srcdoc="x"></iframe>', backoffice)).toBeUndefined();
	});

	it('previewFrameSrc_Same_Origin_As_Backoffice_Is_Undefined', () => {
		expect(previewFrameSrc('<iframe src="https://localhost:44350/umbraco"></iframe>', backoffice)).toBeUndefined();
	});

	it('previewFrameSrc_Relative_Src_Is_Undefined', () => {
		expect(previewFrameSrc('<iframe src="/umbraco/section/settings"></iframe>', backoffice)).toBeUndefined();
	});

	it('previewFrameSrc_Non_Http_Schemes_Are_Undefined', () => {
		expect(previewFrameSrc('<iframe src="javascript:alert(1)"></iframe>', backoffice)).toBeUndefined();
		expect(previewFrameSrc('<iframe src="jav&#x61;script:alert(1)"></iframe>', backoffice)).toBeUndefined();
		expect(previewFrameSrc('<iframe src="data:text/html,<script>alert(1)</script>"></iframe>', backoffice)).toBeUndefined();
		expect(previewFrameSrc('<iframe src="about:blank"></iframe>', backoffice)).toBeUndefined();
	});

	it('previewFrameSrc_No_Iframe_Or_No_Src_Is_Undefined', () => {
		expect(previewFrameSrc(scriptOnly, backoffice)).toBeUndefined();
		expect(previewFrameSrc('<iframe', backoffice)).toBeUndefined();
		expect(previewFrameSrc('<p>iframe</p>', backoffice)).toBeUndefined();
		expect(previewFrameSrc('', backoffice)).toBeUndefined();
		expect(previewFrameSrc(undefined, backoffice)).toBeUndefined();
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
