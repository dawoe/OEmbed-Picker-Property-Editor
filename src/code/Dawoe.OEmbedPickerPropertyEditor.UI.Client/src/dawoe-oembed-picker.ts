import { html, customElement, property, state } from '@umbraco-cms/backoffice/external/lit';
import { UmbLitElement } from '@umbraco-cms/backoffice/lit-element';
import './dawoe-input-oembed';
import type { DawoeInputOEmbedElement } from './dawoe-input-oembed';
import { UmbChangeEvent } from '@umbraco-cms/backoffice/event';
import type {
	UmbPropertyEditorConfigCollection,
	UmbPropertyEditorUiElement,
} from '@umbraco-cms/backoffice/property-editor';
import { UMB_VALIDATION_EMPTY_LOCALIZATION_KEY, UmbFormControlMixin } from '@umbraco-cms/backoffice/validation';
import { parseValue, toStoredValue, type OEmbedPickerValue } from './value';

/**
 * The OEmbed Picker property editor UI. Its value is the stored shape: an array of picked embeds, or undefined
 * when nothing is picked. A mandatory property without embeds is invalid, with Umbraco's standard message.
 */
@customElement('dawoe-oembed-picker')
export default class DawoeOembedPicker
	extends UmbFormControlMixin<Array<OEmbedPickerValue> | undefined, typeof UmbLitElement, undefined>(UmbLitElement)
	implements UmbPropertyEditorUiElement
{
	/**
	 * Sets the input to readonly mode, meaning value cannot be changed but still able to read and select its content.
	 * @type {boolean}
	 * @attr
	 * @default false
	 */
	@property({ type: Boolean, reflect: true })
	readonly = false;

	/** Set by the property: when true, the property needs at least one embed. */
	@property({ type: Boolean })
	mandatory?: boolean;

	/** Set by the property: the message for a missing mandatory value; Umbraco's standard message when unset. */
	@property({ type: String })
	mandatoryMessage?: string;

	@state()
	private _allowMultiple?: boolean;

	@property({ attribute: false })
	public set config(config: UmbPropertyEditorConfigCollection | undefined) {
		this._allowMultiple = config?.getValueByAlias('allowMultiple');
	}

	@property({ attribute: false })
	public override set value(value: Array<OEmbedPickerValue> | undefined) {
		super.value = toStoredValue(parseValue(value));
	}
	public override get value(): Array<OEmbedPickerValue> | undefined {
		return super.value;
	}

	constructor() {
		super();

		// The same rule as Umbraco's own pickers: only an editable, mandatory property without embeds is invalid.
		this.addValidator(
			'valueMissing',
			() => this.mandatoryMessage ?? UMB_VALIDATION_EMPTY_LOCALIZATION_KEY,
			() => !!this.mandatory && !this.readonly && !this.value?.length,
		);
	}

	#onChange(event: Event) {
		// The setter turns an emptied picker into undefined, so an emptied property stores nothing.
		this.value = (event.target as DawoeInputOEmbedElement).selection;
		this.dispatchEvent(new UmbChangeEvent());
	}

	override render() {
		return html`
			<dawoe-input-oembed
				.selection=${this.value ?? []}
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
