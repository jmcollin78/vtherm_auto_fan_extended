/**
 * The configuration card of one thermostat's auto fan.
 *
 * The dashboard does not persist the configuration of a third-party plugin, so
 * this card is its own editor: it reads the configuration, keeps the edits in a
 * local draft, and writes only on an explicit save. Nothing is written while the
 * user types — a threshold written on every keystroke would have the runtime
 * evaluate half-typed values — and the save action is disabled while the draft
 * equals what was loaded, so the row says whether there is anything to write.
 *
 * The card owns its cycle, so it declares `save_actions: "component"` and the
 * dashboard draws no save bar of its own.
 *
 * The same element serves the whole surface: `thermostatId === ""` means the
 * single configuration the integration has, which is what a thermostat without
 * an identifier would ask for.
 */

import { css, html, nothing } from "lit";
import type { TemplateResult } from "lit";

import { AutoFanElement } from "./base.js";
import { errorCodeOf, readConfig, saveConfig } from "./config-api.js";
import type { ConfigPayload, FieldPayload, SavePayload } from "./config-api.js";
import { selectorFor } from "./fields.js";
import {
    GROUP_CONTROL,
    GROUP_TITLES,
    GROUP_THRESHOLDS,
    groupOf,
    isThresholdKey,
    rankOf,
    thresholdFanMode,
} from "./keys.js";
import { t, translateOr } from "./translations.js";

/** A message shown above the fields after a save or a failed read. */
interface Notice {
    readonly kind: "success" | "error";
    readonly text: string;
}

/** The heading of a field, or `undefined` when the key has no catalog entry. */
function labelOf(field: FieldPayload): string {
    if (isThresholdKey(field.key)) {
        return t("config.threshold.label", { mode: thresholdFanMode(field.key) });
    }
    const key = `config.field.${field.key}`;
    return translateOr(key, "config.title");
}

/** Whether two values are the same answer. Lists are compared element by element. */
function sameValue(left: unknown, right: unknown): boolean {
    if (Array.isArray(left) && Array.isArray(right)) {
        return (
            left.length === right.length &&
            left.every((item, index) => item === right[index])
        );
    }
    return left === right;
}

/**
 * Turn what a control reported into the value the integration expects.
 *
 * `ha-selector` reports the text of a number box as a string, and an emptied box
 * as `""`; both have to be normalised before the batch is compared to the loaded
 * values, or an untouched field would look dirty.
 *
 * A box that does not hold a number becomes `null`, never `undefined`: a batch is
 * sent as JSON, where a key holding `undefined` is dropped, and the integration
 * would then receive an empty batch, answer that it succeeded and leave the card
 * showing a value it never wrote. `null` travels, so the integration refuses it
 * by name and the refusal is shown next to the box that has to be corrected.
 */
function coerce(field: FieldPayload, value: unknown): unknown {
    if (field.kind !== "number") {
        // The same rule holds for every kind: what reaches the batch must
        // survive JSON, so a control that reports nothing reports `null`.
        return value === undefined ? null : value;
    }
    if (value === "" || value === undefined || value === null) {
        return null;
    }
    const parsed = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(parsed)) {
        return null;
    }
    return Number.isInteger(field.step) ? Math.round(parsed) : parsed;
}

/** The editor of the auto fan configuration. */
export class AutoFanConfigCard extends AutoFanElement {
    static override properties = {
        ...AutoFanElement.properties,
        thermostatId: { attribute: false, type: String },
    };

    /** The identifier of the configuration entry of the thermostat, or `""` for the single one. */
    declare thermostatId: string;

    /** What was last read from or written to the integration. */
    private _payload: ConfigPayload | undefined;

    /** The edits, keyed like `values`. Nothing here reaches the integration until a save. */
    private _draft: Record<string, unknown> = {};

    /** The refusal of each field, as the last save answered it. */
    private _errors: Readonly<Record<string, string>> = {};

    private _notice: Notice | undefined;

    private _busy = false;

    private _loadError: string | undefined;

    constructor() {
        super();
        this.thermostatId = "";
    }

    static override styles = css`
        /* The section sits where a native configuration section sits: the same
           margin around it, and a card of the same width. The dashboard adds no
           frame around a plugin's contribution, so this element draws the
           surface that a native section draws around its own. */
        :host {
            display: block;
            box-sizing: border-box;
            padding: 16px;
            color: var(--primary-text-color);
        }
        /* The frame is a ha-card, as in the configuration sections of the
           dashboard. An environment without ha-card still renders the children,
           only without the frame. */
        ha-card {
            display: block;
            max-width: 1240px;
            background-color: var(--vtherm-surface, var(--card-background-color));
            border: 1px solid var(--vtherm-border, var(--divider-color));
            border-radius: var(--ha-card-border-radius, 12px);
        }
        .card-content {
            padding: 16px;
        }
        h2 {
            margin: 0 0 12px;
            font-size: 1.125rem;
            font-weight: 500;
        }
        h3 {
            margin: 16px 0 0;
            font-size: 0.875rem;
            font-weight: 500;
            letter-spacing: 0.04em;
            text-transform: uppercase;
            color: var(--secondary-text-color);
        }
        .fields {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
            column-gap: 16px;
            align-items: start;
            margin: 12px 0 0;
        }
        .field {
            display: block;
            margin: 0 0 12px;
            /* A grid item defaults to min-width: auto, which keeps it as wide
               as its content: a control that is wide by nature would then
               stretch the whole column instead of shrinking to it. */
            min-width: 0;
        }
        .error {
            display: block;
            margin: 4px 0 0;
            color: var(--error-color);
            font-size: 0.75rem;
        }
        .notice {
            margin: 0 0 12px;
            padding: 8px 12px;
            border-radius: 4px;
        }
        .notice.success {
            background: var(--success-color);
            color: var(--text-primary-color);
        }
        .notice.error {
            background: var(--error-color);
            color: var(--text-primary-color);
        }
        .empty {
            margin: 0;
            color: var(--secondary-text-color);
        }
        .card-actions {
            display: flex;
            align-items: center;
            justify-content: flex-end;
            gap: 8px;
            padding: 8px 16px 16px;
        }
        button {
            padding: 6px 16px;
            border: 1px solid var(--divider-color);
            border-radius: 4px;
            background: none;
            color: var(--primary-text-color);
            font: inherit;
            cursor: pointer;
        }
        button.primary {
            border-color: var(--primary-color);
            background: var(--primary-color);
            color: var(--text-primary-color);
        }
        button:disabled {
            opacity: 0.5;
            cursor: default;
        }
    `;

    override connectedCallback(): void {
        super.connectedCallback();
        this._load();
    }

    override updated(changed: Map<PropertyKey, unknown>): void {
        super.updated(changed);
        if (changed.has("thermostatId") && this.thermostatId !== "") {
            this._load();
        } else if (changed.has("hass") && this._payload === undefined && this._loadError === undefined) {
            this._load();
        }
    }

    override render(): TemplateResult | typeof nothing {
        const hass = this.hass;
        if (hass === undefined) {
            return nothing;
        }
        if (this._loadError !== undefined) {
            return this._renderLoadError();
        }
        const payload = this._payload;
        if (payload === undefined) {
            return html`<ha-card>
                <div class="card-content"><p class="empty">${t("config.loading")}</p></div>
            </ha-card>`;
        }
        if (payload.fields.length === 0) {
            return html`<ha-card>
                <div class="card-content"><p class="empty">${t("config.empty")}</p></div>
            </ha-card>`;
        }
        // The section draws its own frame, like the configuration sections of
        // the dashboard: the dashboard adds no card around a plugin's
        // contribution.
        return html`
            <ha-card>
                <div class="card-content">
                    <h2>${t("config.title")}</h2>
                    ${this._renderNotice()} ${this._renderGroups(payload)}
                </div>
                ${this._renderActions(payload)}
            </ha-card>
        `;
    }

    // ---------------------------------------------------------------- state

    private get _target(): string | null {
        return this.thermostatId === "" ? null : this.thermostatId;
    }

    private get _values(): Readonly<Record<string, unknown>> {
        return this._payload?.values ?? {};
    }

    /**
     * The keys of the draft that differ from what was loaded.
     *
     * This is the boundary the batch crosses to become JSON, so no value may
     * leave as `undefined`: it would be dropped on the way and the integration
     * would answer a shorter batch with a success. `coerce` already turns an
     * empty control into `null`; this keeps that rule true for any field kind
     * added later.
     */
    private get _changes(): Record<string, unknown> {
        const changes: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(this._draft)) {
            if (value !== undefined && !sameValue(value, this._values[key])) {
                changes[key] = value;
            }
        }
        return changes;
    }

    private get _dirty(): boolean {
        return Object.keys(this._changes).length > 0;
    }

    private async _load(): Promise<void> {
        const hass = this.hass;
        if (hass === undefined) {
            return;
        }
        try {
            const payload = await readConfig(hass, this._target);
            this._apply(payload);
            this._notice = undefined;
            this._loadError = undefined;
        } catch (error) {
            this._loadError = translateOr(
                `error.${errorCodeOf(error) ?? ""}`,
                "error.unknown",
            );
        }
        this.requestUpdate();
    }

    /** Replace the loaded values and the draft with an answer of the integration. */
    private _apply(payload: ConfigPayload): void {
        this._payload = payload;
        this._draft = { ...payload.values };
        this._errors = {};
    }

    private async _save(): Promise<void> {
        const hass = this.hass;
        if (hass === undefined || this._busy) {
            return;
        }
        const changes = this._changes;
        if (Object.keys(changes).length === 0) {
            return;
        }
        this._busy = true;
        this._notice = undefined;
        this.requestUpdate();
        try {
            const result: SavePayload = await saveConfig(hass, this._target, changes);
            this._afterSave(result);
        } catch (error) {
            this._notice = {
                kind: "error",
                text: translateOr(`error.${errorCodeOf(error) ?? ""}`, "error.unknown"),
            };
        }
        this._busy = false;
        this.requestUpdate();
    }

    /**
     * Take a save answer.
     *
     * The answer is authoritative: a written batch comes back with the values
     * that were applied, and a refused one with the values in effect plus the
     * codes. A refusal keeps the draft as it is typed, so the user corrects the
     * field that was refused instead of losing what they entered.
     */
    private _afterSave(result: SavePayload): void {
        if (result.saved) {
            this._apply(result);
            this._notice = { kind: "success", text: t("config.notice.saved") };
            return;
        }
        this._payload = result;
        this._errors = result.errors;
        this._notice = undefined;
    }

    private _discard(): void {
        this._draft = { ...this._values };
        this._errors = {};
        this._notice = undefined;
        this.requestUpdate();
    }

    // --------------------------------------------------------------- render

    private _renderLoadError(): TemplateResult {
        return html`
            <ha-card>
                <div class="card-content">
                    <p class="notice error">${this._loadError}</p>
                </div>
                <div class="card-actions">
                    <button class="primary" @click=${() => void this._reload()}>
                        ${t("config.action.retry")}
                    </button>
                </div>
            </ha-card>
        `;
    }

    private async _reload(): Promise<void> {
        this._loadError = undefined;
        await this._load();
    }

    private _renderNotice(): TemplateResult | typeof nothing {
        const notice = this._notice;
        if (notice === undefined) {
            return nothing;
        }
        return html`<p class="notice ${notice.kind}">${notice.text}</p>`;
    }

    /**
     * Draw the fields group by group.
     *
     * The group order is the card's, not the transport's: the two entities that
     * say whether the feature runs at all come first, then the thresholds that
     * tune it, then the stored configuration. Inside a group a key of `rankOf`
     * sorts before the others, so the switch precedes the rest mode the
     * integration serves first.
     */
    private _renderGroups(payload: ConfigPayload): TemplateResult {
        const groups = new Map<string, FieldPayload[]>();
        for (const field of payload.fields) {
            const key = groupOf(field.key);
            const bucket = groups.get(key);
            if (bucket === undefined) {
                groups.set(key, [field]);
            } else {
                bucket.push(field);
            }
        }
        const order = [GROUP_CONTROL, GROUP_THRESHOLDS, ...groups.keys()].filter(
            (key, index, all) => groups.has(key) && all.indexOf(key) === index,
        );
        return html`${order.map((key) => {
            const fields = groups.get(key) ?? [];
            const ranked = fields
                .slice()
                .sort((left, right) => rankOf(left.key) - rankOf(right.key));
            return this._renderGroup(key, ranked);
        })}`;
    }

    private _renderGroup(key: string, fields: readonly FieldPayload[]): TemplateResult {
        const title = GROUP_TITLES[key];
        return html`
            ${title === undefined ? nothing : html`<h3>${t(title)}</h3>`}
            <div class="fields">${fields.map((field) => this._renderField(field))}</div>
        `;
    }

    /**
     * Draw one editable field.
     *
     * `.required` is bound explicitly because `ha-selector` defaults it to
     * `true`: left unbound, every field would be drawn with a required marker,
     * and Home Assistant's picker also hides its clear button while a field is
     * required, which would make a stored value impossible to remove here.
     * Nothing in this card is required — a value the integration refuses is
     * answered by the save, not by the control.
     */
    private _renderField(field: FieldPayload): TemplateResult {
        const error = this._errors[field.key];
        const value = this._draft[field.key];
        return html`
            <div class="field">
                <ha-selector
                    .hass=${this.hass}
                    .selector=${selectorFor(field)}
                    .value=${value}
                    .label=${labelOf(field)}
                    .disabled=${this._busy}
                    .required=${false}
                    @value-changed=${(event: CustomEvent<{ value: unknown }>) =>
                        this._onFieldChanged(field, event.detail.value)}
                ></ha-selector>
                ${error === undefined
                    ? nothing
                    : html`<span class="error">${translateOr(`error.${error}`, "error.unknown")}</span>`}
            </div>
        `;
    }

    private _onFieldChanged(field: FieldPayload, value: unknown): void {
        this._draft = { ...this._draft, [field.key]: coerce(field, value) };
        // Editing a field clears its own refusal only: the other refusals still
        // hold until the next save answers them.
        if (this._errors[field.key] !== undefined) {
            const next = { ...this._errors };
            delete next[field.key];
            this._errors = next;
        }
        this._notice = undefined;
        this.requestUpdate();
    }

    /**
     * Draw the action row: aligned to the end, the save action last.
     *
     * The order and the alignment are asserted by a test, because the row is the
     * only place that says whether the draft has been written.
     */
    private _renderActions(payload: ConfigPayload): TemplateResult {
        const canSave = this._dirty && !this._busy && payload.thermostat !== null;
        return html`
            <div class="card-actions">
                ${this._dirty
                    ? html`<span class="unsaved">${t("config.notice.unsaved")}</span>`
                    : nothing}
                <button
                    class="discard"
                    ?disabled=${!this._dirty || this._busy}
                    @click=${() => this._discard()}
                >
                    ${t("config.action.discard")}
                </button>
                <button
                    class="primary save"
                    ?disabled=${!canSave}
                    @click=${() => void this._save()}
                >
                    ${this._busy ? t("config.action.saving") : t("config.action.save")}
                </button>
            </div>
        `;
    }
}
