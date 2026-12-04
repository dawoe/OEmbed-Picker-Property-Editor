import { LitElement, html, customElement, property, state } from '@umbraco-cms/backoffice/external/lit';
import { UmbElementMixin } from '@umbraco-cms/backoffice/element-api';
import './dawoe-input-oembed';
import type { DawoeInputOEmbedElement } from './dawoe-input-oembed';
import { UmbChangeEvent } from '@umbraco-cms/backoffice/event';
import { type UmbPropertyEditorConfigCollection } from '@umbraco-cms/backoffice/property-editor';
import { parseValue, toStoredValue, type OEmbedPickerValue } from './value';

/**
 * The OEmbed Picker property editor UI. Its value is the stored shape: an array of picked embeds, or undefined
 * when nothing is picked.
 */
@customElement('dawoe-oembed-picker')
export default class DawoeOembedPicker extends UmbElementMixin(LitElement) {
	/**
	 * Sets the input to readonly mode, meaning value cannot be changed but still able to read and select its content.
	 * @type {boolean}
	 * @attr
	 * @default false
	 */
	@property({ type: Boolean, reflect: true })
	readonly = false;

	@state()
	private _allowMultiple?: boolean;

	@property({ attribute: false })
	public set config(config: UmbPropertyEditorConfigCollection) {
		this._allowMultiple = config.getValueByAlias('allowMultiple');
	}

	@property({ attribute: false })
	public set value(value: Array<OEmbedPickerValue> | undefined) {
		this.#value = toStoredValue(parseValue(value));
	}
	public get value(): Array<OEmbedPickerValue> | undefined {
		return this.#value;
	}
	#value?: Array<OEmbedPickerValue>;

	#onChange(event: Event) {
		// The setter turns an emptied picker into undefined, so an emptied property stores nothing.
		this.value = (event.target as DawoeInputOEmbedElement).selection;
		this.dispatchEvent(new UmbChangeEvent());
	}

	render() {
		return html`
			<dawoe-input-oembed
				.selection=${this.#value ?? []}
				?readonly=${this.readonly}
				.allowMultiple=${this._allowMultiple}
				@change=${this.#onChange}>
			</dawoe-input-oembed>
		`;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'dawoe-oembed-picker': DawoeOembedPicker;
	}
}
