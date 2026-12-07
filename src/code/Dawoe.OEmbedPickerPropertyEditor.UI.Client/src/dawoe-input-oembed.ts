import {
	css,
	customElement,
	html,
	nothing,
	property,
	repeat,
	state,
} from '@umbraco-cms/backoffice/external/lit';
import { UmbChangeEvent } from '@umbraco-cms/backoffice/event';
import { UmbLitElement } from '@umbraco-cms/backoffice/lit-element';
import { UmbSorterController } from '@umbraco-cms/backoffice/sorter';
import {
	UMB_EMBEDDED_MEDIA_MODAL,
	type UmbEmbeddedMediaModalData,
	type UmbEmbeddedMediaModalValue,
} from '@umbraco-cms/backoffice/embedded-media';
import { UMB_MODAL_MANAGER_CONTEXT } from '@umbraco-cms/backoffice/modal';

import '@umbraco-cms/backoffice/imaging';
import type { OEmbedPickerValue } from './value';
import { previewFrameSrc, providerHost } from './preview';
import {
	addItem,
	canAdd,
	removeItem,
	reorder,
	replaceItem,
	syncItems,
	toValues,
	type PickerItem,
} from './items';

const elementName = 'dawoe-input-oembed';

/**
 * The picked embeds as sortable preview cards. Every item has an in-memory key, so the same URL can be picked
 * more than once and each card is still sorted, edited and removed on its own. `selection` is the plain values.
 */
@customElement(elementName)
export class DawoeInputOEmbedElement extends UmbLitElement {
	#sorter = new UmbSorterController<PickerItem>(this, {
		getUniqueOfElement: (element) => element.getAttribute('data-key'),
		getUniqueOfModel: (item) => item.key,
		identifier: 'Dawoe.SorterIdentifier.InputOembed',
		itemSelector: 'uui-card-media',
		containerSelector: '.container',
		/** TODO: This component probably needs some grid-like logic for resolve placement... [LI] */
		resolvePlacement: () => false,
		onChange: ({ model }) => {
			this._items = reorder(
				this._items,
				model.map((item) => item.key),
			);
			this.dispatchEvent(new UmbChangeEvent());
		},
	});

	/**
	 * Whether more than one item can be picked.
	 * @type {boolean}
	 * @default false
	 */
	@property({ type: Boolean })
	allowMultiple: boolean | undefined = false;

	/** The picked values, in order. Setting the values the element already holds keeps its items (and keys). */
	@property({ attribute: false })
	public set selection(values: Array<OEmbedPickerValue>) {
		this._items = syncItems(this._items, values ?? []);
		this.#sorter.setModel(this._items);
	}
	public get selection(): Array<OEmbedPickerValue> {
		return toValues(this._items);
	}

	/**
	 * Sets the input to readonly mode, meaning value cannot be changed but still able to read and select its content.
	 * @type {boolean}
	 * @attr
	 * @default
	 */
	@property({ type: Boolean, reflect: true })
	public get readonly() {
		return this.#readonly;
	}
	public set readonly(value) {
		this.#readonly = value;

		if (this.#readonly) {
			this.#sorter.disable();
		} else {
			this.#sorter.enable();
		}
	}
	#readonly = false;

	@state()
	private _items: Array<PickerItem> = [];

	#modalManagerContext?: typeof UMB_MODAL_MANAGER_CONTEXT.TYPE;

	constructor() {
		super();

		this.consumeContext(UMB_MODAL_MANAGER_CONTEXT, (instance) => {
			this.#modalManagerContext = instance;
		});
	}

	/** Stores the new items, hands them to the sorter and tells the property editor. */
	#setItems(items: Array<PickerItem>) {
		this._items = items;
		this.#sorter.setModel(this._items);
		this.dispatchEvent(new UmbChangeEvent());
	}

	#toValue(value: UmbEmbeddedMediaModalValue): OEmbedPickerValue {
		return {
			url: value.url,
			preview: value.markup,
			width: value.width,
			height: value.height,
		};
	}

	#openPicker() {
		this.#modalManagerContext
			?.open(this, UMB_EMBEDDED_MEDIA_MODAL)
			.onSubmit()
			.then((value) => this.#setItems(addItem(this._items, this.#toValue(value))))
			.catch(() => undefined);
	}

	#openEditPicker(item: PickerItem) {
		const data: UmbEmbeddedMediaModalData = {
			url: item.value.url,
			height: item.value.height,
			width: item.value.width,
		};

		this.#modalManagerContext
			?.open(this, UMB_EMBEDDED_MEDIA_MODAL, { data })
			.onSubmit()
			.then((value) => {
				// The items may have been replaced from outside (a new value) while the modal was open; the edited
				// item is then gone, so there is nothing to replace and nothing changed.
				if (!this._items.some((current) => current.key === item.key)) return;
				this.#setItems(replaceItem(this._items, item.key, this.#toValue(value)));
			})
			.catch(() => undefined);
	}

	#onRemove(item: PickerItem) {
		this.#setItems(removeItem(this._items, item.key));
	}

	override render() {
		return html`<div class="container">${this.#renderItems()} ${this.#renderAddButton()}</div>`;
	}

	#renderItems() {
		if (!this._items.length) return nothing;
		return html`
			${repeat(
				this._items,
				(item) => item.key,
				(item) => this.#renderItem(item),
			)}
		`;
	}

	#renderAddButton() {
		if (!canAdd(this._items.length, { readonly: this.readonly, allowMultiple: !!this.allowMultiple })) {
			return nothing;
		}
		return html`
			<uui-button
				id="btn-add"
				data-mark="oembed-add"
				look="placeholder"
				@click=${this.#openPicker}
				label=${this.localize.term('general_choose')}>
				<uui-icon name="icon-add"></uui-icon>
				${this.localize.term('general_choose')}
			</uui-button>
		`;
	}

	#renderItem(item: PickerItem) {
		return html`
			<uui-card-media
				class="preview-item"
				data-mark="oembed-card"
				data-key=${item.key}
				name=${item.value.url}
				detail=${item.value.url}
				?readonly=${this.readonly}>
				${this.#renderPreview(item.value)}
				<uui-action-bar slot="actions">${this.#renderActions(item)}</uui-action-bar>
			</uui-card-media>
		`;
	}

	/**
	 * The stored markup is never rendered as HTML. A card loads only the embed's own iframe `src`, in a sandboxed
	 * iframe. `previewFrameSrc` allows only http(s) URLs on another origin, so `allow-same-origin` gives the frame the
	 * provider's origin (players such as YouTube need it), never the backoffice's. Markup without a usable iframe (a
	 * script-only widget) or no markup gets a plain card with the provider host instead.
	 */
	#renderPreview(value: OEmbedPickerValue) {
		const src = previewFrameSrc(value.preview, window.location.origin);
		if (src) {
			return html`<iframe
				sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
				src=${src}
				allow="encrypted-media; picture-in-picture; fullscreen"
				referrerpolicy="strict-origin-when-cross-origin"
				title=${value.url}
				loading="lazy"></iframe>`;
		}
		return html`
			<div class="fallback" data-mark="oembed-fallback">
				<umb-icon name="icon-tv"></umb-icon>
				<h4 class="fallback-host">${providerHost(value.url)}</h4>
				<span class="fallback-url">${value.url}</span>
			</div>
		`;
	}

	#renderActions(item: PickerItem) {
		if (this.readonly) return nothing;
		return html`
			<uui-button
				data-mark="oembed-edit"
				label=${this.localize.term('general_edit')}
				look="secondary"
				@click=${() => this.#openEditPicker(item)}>
				<uui-icon name="icon-edit"></uui-icon>
			</uui-button>
			<uui-button
				data-mark="oembed-remove"
				label=${this.localize.term('general_remove')}
				look="secondary"
				@click=${() => this.#onRemove(item)}>
				<uui-icon name="icon-trash"></uui-icon>
			</uui-button>
		`;
	}

	static override styles = [
		css`
			:host {
				position: relative;
			}
			.container {
				display: grid;
				grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
				gap: var(--uui-size-space-5);
			}

			#btn-add {
				text-align: center;
				height: 100%;
				aspect-ratio: 16/9;
			}

			uui-icon {
				display: block;
				margin: 0 auto;
			}

			uui-card-media umb-icon {
				font-size: var(--uui-size-8);
			}

			uui-card-media[drag-placeholder] {
				opacity: 0.2;
			}
			img {
				background-image: url('data:image/svg+xml;charset=utf-8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" fill-opacity=".1"><path d="M50 0h50v50H50zM0 50h50v50H0z"/></svg>');
				background-size: 10px 10px;
				background-repeat: repeat;
			}

			.preview-item {
				aspect-ratio: 16/9;
			}

			/* Not interactive in the card, so dragging and the card actions keep working. */
			.preview-item iframe {
				display: block;
				width: 100%;
				height: 100%;
				border: 0;
				pointer-events: none;
			}

			/* Top-aligned: the card's name and detail bar covers the bottom of the media area. */
			.fallback {
				box-sizing: border-box;
				display: flex;
				flex-direction: column;
				align-items: center;
				justify-content: flex-start;
				gap: var(--uui-size-space-1);
				padding: var(--uui-size-space-4);
				text-align: center;
				overflow: hidden;
			}

			.fallback-host {
				margin: 0;
				font-size: var(--uui-type-default-size);
				font-weight: 700;
			}

			.fallback-url {
				max-width: 100%;
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
				font-size: var(--uui-type-small-size);
			}
		`,
	];
}

export { DawoeInputOEmbedElement as element };

declare global {
	interface HTMLElementTagNameMap {
		[elementName]: DawoeInputOEmbedElement;
	}
}
