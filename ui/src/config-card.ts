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
import type { HaSelector } from "@vtherm/dashboard-sdk";

import { AutoFanElement } from "./base.js";
import { errorCodeOf, readConfig, saveConfig, setScope } from "./config-api.js";
import type { ConfigPayload, FieldPayload, SavePayload, Scope } from "./config-api.js";
import { climateOf, stateOf } from "./entities.js";
import { selectorFor } from "./fields.js";
import {
    FIELD_EXCLUSION_PATTERNS,
    FIELD_FAN_MODE_SELECT_ENTITY,
    FIELD_REST_MODE,
    GROUP_CONTROL,
    GROUP_EXCLUSIONS,
    GROUP_GENERAL,
    GROUP_TITLES,
    GROUP_THRESHOLDS,
    KIND_NUMBER,
    SCOPE_DEDICATED,
    SCOPE_GLOBAL,
    groupOf,
    isThresholdKey,
    rankOf,
    thresholdFanMode,
} from "./keys.js";
import { t, translateOr } from "./translations.js";

/** A message shown above the fields after a save or a failed read. */
interface Notice {
    /** `info` is neutral: it says something the user has to know, not a result. */
    readonly kind: "success" | "error" | "info";
    readonly text: string;
}

/**
 * The selector of one pattern block: a single-line text box.
 *
 * The patterns are a list, so the SDK would draw them as one multi-line
 * control. The card draws one box per pattern instead, which is a plain text
 * selector: it is written here rather than derived, because the derivation of
 * `fields.ts` only reaches a text box through the list kind.
 */
const PATTERN_SELECTOR: HaSelector = { text: {} };

/** The heading of a field, or `undefined` when the key has no catalog entry. */
function labelOf(field: FieldPayload): string {
    if (isThresholdKey(field.key)) {
        return t("config.threshold.label", { mode: thresholdFanMode(field.key) });
    }
    const key = `config.field.${field.key}`;
    return translateOr(key, "config.title");
}

/**
 * The title the card draws above a control, or `undefined` when the control
 * draws its own.
 *
 * `ha-selector` places the label differently per selector: an entity picker
 * draws a real label above its box, while a number in `box` mode hands it to
 * `ha-input`, which floats it *inside* the box. A row that mixes the two would
 * start its controls at two different offsets, so the card draws the leading
 * line for the boxed numbers only. Its text is the one of `labelOf`: the
 * setting is still named once, with Home Assistant's wording and case.
 *
 * The thresholds are boxed numbers too and are left out on purpose: they fill a
 * grid of their own where every cell hides its label the same way, so no cell of
 * that grid is out of line with its neighbours.
 */
function titleOf(field: FieldPayload): string | undefined {
    const boxed = field.kind === KIND_NUMBER && groupOf(field.key) === GROUP_GENERAL;
    return boxed ? labelOf(field) : undefined;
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

/**
 * The pattern list of a draft, as the blocks draw it.
 *
 * The list is read defensively: a draft whose key is not a list of strings —
 * a payload from another integration version, say — draws as no pattern at all
 * rather than throwing the whole card away.
 */
function patternListOf(draft: Readonly<Record<string, unknown>>): readonly string[] {
    const value = draft[FIELD_EXCLUSION_PATTERNS];
    if (!Array.isArray(value)) {
        return [];
    }
    return value.filter((item): item is string => typeof item === "string");
}

/**
 * The pattern list as it is saved: the filled blocks only, in the drawn order.
 *
 * A block is a place to type, so an untouched one has to disappear on the way
 * out; the integration refuses an empty pattern, and a list holding holes would
 * ask it to. The order the user sees is kept, so a pattern never moves.
 */
function savedPatternsOf(patterns: readonly string[]): readonly string[] {
    return patterns.filter((pattern) => pattern !== "");
}

/**
 * The fan-mode source entity a value declares, as the integration reads it.
 *
 * A missing key, an empty string, and a value that is not a string all mean
 * "no entity" to the integration, so they compare equal here: the card must
 * not announce a difference that a save would not see.
 */
function sourceEntityOf(values: Readonly<Record<string, unknown>>): string | null {
    const value = values[FIELD_FAN_MODE_SELECT_ENTITY];
    return typeof value === "string" && value !== "" ? value : null;
}

/** The options an entity offers, or an empty list when its attributes hold none. */
function offeredOptionsOf(
    attributes: Readonly<Record<string, unknown>> | undefined,
): readonly string[] {
    const options = attributes?.["options"];
    if (!Array.isArray(options)) {
        return [];
    }
    return options.filter((option): option is string => typeof option === "string");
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
        .field-title {
            /* A boxed number floats its label inside its box, where an entity
               picker draws one above its own. The card draws that leading line
               for the boxed numbers so that the controls of a row start at the
               same offset. The text stays as Home Assistant writes it: no
               uppercase and no letter spacing, unlike the headings. The
               metrics below are the ones of Home Assistant's own label, so a
               titled field and a self-labelled one line up to the pixel. */
            display: block;
            margin: 0 0 8px;
        }
        .pattern-row {
            /* The patterns are a list, so they are drawn as blocks on their own
               line rather than as one control in a column of the settings row:
               a multi-line list control stretches its column to its own height
               and leaves the other settings floating beside it. auto-fit with a
               floor width keeps three blocks per line on a wide card and drops
               to fewer rather than squeezing one below a usable width. */
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
            column-gap: 16px;
            align-items: start;
            margin: 12px 0 0;
        }
        .pattern {
            display: flex;
            align-items: center;
            gap: 4px;
            margin: 0 0 12px;
            min-width: 0;
        }
        .pattern ha-selector {
            flex: 1 1 auto;
            min-width: 0;
        }
        .pattern-remove {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex: 0 0 auto;
            width: 32px;
            height: 32px;
            padding: 0;
            border: none;
            border-radius: 50%;
            font-size: 1.25rem;
            line-height: 1;
            color: var(--secondary-text-color);
        }
        .pattern-remove:hover:not(:disabled) {
            background: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
            color: var(--primary-text-color);
        }
        .pattern-row-actions {
            margin: 0 0 12px;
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
        .notice.info {
            background: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
            color: var(--primary-text-color);
        }
        .empty {
            margin: 0;
            color: var(--secondary-text-color);
        }
        .scope-text {
            margin: 8px 0 4px;
            color: var(--secondary-text-color);
        }
        .scope-hint {
            margin: 0 0 8px;
            color: var(--secondary-text-color);
            font-size: 0.875rem;
        }
        .scope-actions {
            margin: 8px 0 12px;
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
                    ${this._renderScope(payload)} ${this._renderNotice()}
                    ${this._renderGroups(payload)}
                </div>
                ${this._renderActions(payload)}
            </ha-card>
        `;
    }

    // ---------------------------------------------------------------- state

    private get _target(): string | null {
        return this.thermostatId === "" ? null : this.thermostatId;
    }

    /** Whether the fields are read-only because no dedicated config entry owns them. */
    private get _readOnly(): boolean {
        if (this._payload === undefined) {
            return true;
        }
        return this._payload.entry_id === null || this._payload.scope === SCOPE_GLOBAL;
    }

    private get _values(): Readonly<Record<string, unknown>> {
        return this._payload?.values ?? {};
    }

    /**
     * Whether the draft names another fan-mode source entity than the saved one.
     *
     * The offered fan modes describe what the integration has reconciled, and it
     * reconciles only on a save: while this is true, what the card draws below
     * the field is the configuration in effect, not the one being prepared.
     */
    private get _sourceChanged(): boolean {
        return sourceEntityOf(this._draft) !== sourceEntityOf(this._values);
    }

    /**
     * The fan modes the draft source entity offers right now.
     *
     * The card reads the state it already holds, without asking the integration
     * for anything: the options of the declared entity when it is usable, else
     * the `fan_modes` of the underlying climate, which is the fallback the plugin
     * applies in the same situation. The saved list is the last resort, so an
     * unknown entity never makes the card claim there are no fan modes at all.
     */
    private get _draftModes(): readonly string[] {
        const declared = sourceEntityOf(this._draft);
        if (declared !== null && this.hass !== undefined) {
            const state = stateOf(this.hass, declared);
            if (
                state !== undefined &&
                state.state !== "unavailable" &&
                state.state !== "unknown"
            ) {
                const offered = offeredOptionsOf(state.attributes);
                if (offered.length > 0) {
                    return offered;
                }
            }
            const climate = climateOf(this.hass, this.thermostatId);
            if (climate !== undefined) {
                const fanModes = stateOf(this.hass, climate)?.attributes["fan_modes"];
                if (Array.isArray(fanModes)) {
                    const usable = fanModes.filter(
                        (mode): mode is string => typeof mode === "string",
                    );
                    if (usable.length > 0) {
                        return usable;
                    }
                }
            }
        }
        return this._savedModes();
    }

    /** The fan modes of the saved configuration, as the served fields describe them. */
    private _savedModes(): readonly string[] {
        const fields = this._payload?.fields ?? [];
        const rest = fields.find((field) => field.key === FIELD_REST_MODE);
        if (rest?.options !== undefined && rest.options.length > 0) {
            return rest.options;
        }
        return fields.filter((field) => isThresholdKey(field.key)).map((field) => thresholdFanMode(field.key));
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
            // A blank pattern block is a place to type, not a pattern: the list
            // is compared and sent without those, so adding a block and saving
            // an untouched one never asks the integration to store an empty
            // pattern. Those blocks still live in the draft while they are
            // drawn, which is what keeps the last removal from erasing the row.
            const outgoing =
                key === FIELD_EXCLUSION_PATTERNS
                    ? savedPatternsOf(patternListOf(this._draft))
                    : value;
            if (outgoing !== undefined && !sameValue(outgoing, this._values[key])) {
                changes[key] = outgoing;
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

    private async _toggleScope(nextScope: Scope): Promise<void> {
        const hass = this.hass;
        const thermostat = this._payload?.thermostat ?? this._target;
        if (hass === undefined || thermostat === null || this._busy) {
            return;
        }
        this._busy = true;
        this._notice = undefined;
        this.requestUpdate();
        try {
            const payload = await setScope(hass, thermostat, nextScope);
            this._apply(payload);
        } catch (error) {
            this._notice = {
                kind: "error",
                text: translateOr(`error.${errorCodeOf(error) ?? ""}`, "error.unknown"),
            };
        }
        this._busy = false;
        this.requestUpdate();
    }

    // --------------------------------------------------------------- render

    /** Tell where the values come from, and offer creating/removing a dedicated entry. */
    private _renderScope(payload: ConfigPayload): TemplateResult {
        const isGlobal = payload.entry_id === null || payload.scope === SCOPE_GLOBAL;
        const explanation = t(
            isGlobal ? "config.scope.global" : "config.scope.dedicated",
        );
        const canSwitch =
            payload.thermostat !== null && (isGlobal || payload.can_revert === true);
        const nextScope: Scope = isGlobal ? SCOPE_DEDICATED : SCOPE_GLOBAL;
        return html`
            <h3>${t("config.scope")}</h3>
            <p class="scope-text">${explanation}</p>
            ${isGlobal ? html`<p class="scope-hint">${t("config.readonly")}</p>` : nothing}
            ${canSwitch
                ? html`
                      <div class="scope-actions">
                          <button
                              class=${isGlobal ? "primary scope-toggle" : "scope-toggle"}
                              ?disabled=${this._busy}
                              @click=${() => void this._toggleScope(nextScope)}
                          >
                              ${this._busy
                                  ? t("config.scope.pending")
                                  : t(
                                        isGlobal
                                            ? "config.scope.enable"
                                            : "config.scope.disable",
                                    )}
                          </button>
                      </div>
                      <p class="scope-hint">${t("config.scope.immediate")}</p>
                  `
                : nothing}
        `;
    }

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
        if (key === GROUP_EXCLUSIONS) {
            return this._renderPatterns();
        }
        const title = GROUP_TITLES[key];
        return html`
            ${title === undefined ? nothing : html`<h3>${t(title)}</h3>`}
            <div class="fields">${fields.map((field) => this._renderField(field))}</div>
        `;
    }

    /**
     * Draw the exclusion patterns: one block per pattern, three blocks a line.
     *
     * The block count is the draft list, so an added block exists before its
     * value does; the list itself is only rebuilt for the save, where a blank
     * block is dropped. An empty list still gets one block, so the field is
     * never invisible once the last pattern has been removed.
     */
    private _renderPatterns(): TemplateResult {
        const patterns = patternListOf(this._draft);
        const shown = patterns.length === 0 ? [""] : patterns;
        const error = this._errors[FIELD_EXCLUSION_PATTERNS];
        return html`
            <div class="pattern-row">
                ${shown.map((pattern, index) => this._renderPattern(pattern, index))}
            </div>
            <div class="pattern-row-actions">
                <button
                    ?disabled=${this._readOnly || this._busy}
                    @click=${() => this._onPatternAdded()}
                >
                    ${t("config.action.add_pattern")}
                </button>
            </div>
            ${error === undefined
                ? nothing
                : html`<span class="error"
                      >${translateOr(`error.${error}`, "error.unknown")}</span
                  >`}
        `;
    }

    private _renderPattern(pattern: string, index: number): TemplateResult {
        return html`
            <div class="pattern">
                <ha-selector
                    .hass=${this.hass}
                    .selector=${PATTERN_SELECTOR}
                    .value=${pattern}
                    .label=${t("config.pattern.label", { index: index + 1 })}
                    .disabled=${this._readOnly || this._busy}
                    .required=${false}
                    @value-changed=${(event: CustomEvent<{ value: unknown }>) =>
                        this._onPatternChanged(index, event.detail.value)}
                ></ha-selector>
                <button
                    type="button"
                    class="pattern-remove"
                    aria-label=${t("config.action.remove_pattern")}
                    title=${t("config.action.remove_pattern")}
                    ?disabled=${this._readOnly || this._busy}
                    @click=${() => this._onPatternRemoved(index)}
                >
                    ×
                </button>
            </div>
        `;
    }

    private _onPatternChanged(index: number, value: unknown): void {
        const patterns = [...patternListOf(this._draft)];
        patterns[index] = typeof value === "string" ? value : "";
        this._writePatterns(patterns);
    }

    private _onPatternAdded(): void {
        this._writePatterns([...patternListOf(this._draft), ""]);
    }

    /**
     * Remove one block.
     *
     * Removing the last block leaves an empty list rather than an absent key,
     * so the save clears the patterns instead of leaving them unmentioned.
     */
    private _onPatternRemoved(index: number): void {
        const patterns = [...patternListOf(this._draft)];
        patterns.splice(index, 1);
        this._writePatterns(patterns);
    }

    private _writePatterns(patterns: readonly string[]): void {
        this._draft = { ...this._draft, [FIELD_EXCLUSION_PATTERNS]: patterns };
        if (this._errors[FIELD_EXCLUSION_PATTERNS] !== undefined) {
            const next = { ...this._errors };
            delete next[FIELD_EXCLUSION_PATTERNS];
            this._errors = next;
        }
        this._notice = undefined;
        this.requestUpdate();
    }

    /**
     * Draw one editable field.
     *
     * The label of the control is `labelOf`, the name of the setting as Home
     * Assistant shows it. A control that would hide that label inside its own
     * box gets it drawn above instead, by `titleOf`; the others draw it
     * themselves, so a field names itself the same way everywhere in the card
     * and is never named twice.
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
        const title = titleOf(field);
        return html`
            <div class="field">
                ${title === undefined ? nothing : html`<span class="field-title">${title}</span>`}
                <ha-selector
                    .hass=${this.hass}
                    .selector=${selectorFor(field)}
                    .value=${value}
                    .label=${labelOf(field)}
                    .disabled=${this._readOnly || this._busy}
                    .required=${false}
                    @value-changed=${(event: CustomEvent<{ value: unknown }>) =>
                        this._onFieldChanged(field, event.detail.value)}
                ></ha-selector>
                ${field.key === FIELD_FAN_MODE_SELECT_ENTITY ? this._renderStaleModes() : nothing}
                ${error === undefined
                    ? nothing
                    : html`<span class="error">${translateOr(`error.${error}`, "error.unknown")}</span>`}
            </div>
        `;
    }

    /**
     * Say that the modes below still describe the saved configuration, and which
     * modes the draft entity offers instead.
     *
     * Nothing here is a field: the indication is drawn under the picker, it carries
     * no key, it is never sent, and it never becomes a threshold. It says what the
     * user is about to get, and the save stays the only way to get it.
     */
    private _renderStaleModes(): TemplateResult | typeof nothing {
        if (!this._sourceChanged) {
            return nothing;
        }
        const modes = this._draftModes;
        return html`
            <p class="notice info">${t("config.notice.save_to_apply")}</p>
            ${modes.length === 0
                ? nothing
                : html`<p class="notice info">
                      ${t("config.notice.draft_modes", { modes: modes.join(", ") })}
                  </p>`}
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
        const canSave =
            this._dirty && !this._busy && !this._readOnly && payload.thermostat !== null;
        return html`
            <div class="card-actions">
                ${this._dirty
                    ? html`<span class="unsaved">${t("config.notice.unsaved")}</span>`
                    : nothing}
                <button
                    class="discard"
                    ?disabled=${!this._dirty || this._busy || this._readOnly}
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
