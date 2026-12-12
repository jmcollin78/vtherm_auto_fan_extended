/**
 * The configuration card: the read, the local draft, the save and the refusals.
 *
 * The card is drawn on a fake `hass` that answers the two configuration
 * commands the way the integration does. The test acts as the user: it changes
 * a selector, then presses a button, and reads what the card shows afterwards.
 *
 * The server side is simulated, not mocked field by field: the handler applies
 * the rules of `config_store.py` — a threshold outside `[THRESHOLD_MIN,
 * THRESHOLD_MAX]` is refused with `out_of_range`, a threshold whose `fan_mode`
 * the submitted patterns exclude is refused too, and a refused batch writes
 * nothing — so a card that wrote anyway would fail here.
 */

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
    assertCompleteTranslations,
    createFakeHass,
    defineHaControlMocks,
} from "@vtherm/dashboard-sdk/testing";
import type { FakeHass } from "@vtherm/dashboard-sdk/testing";

import { AutoFanConfigCard } from "../src/config-card.js";
import type { ConfigPayload, FieldPayload } from "../src/config-api.js";
import {
    FIELD_ENABLED,
    FIELD_EXCLUSION_PATTERNS,
    FIELD_FAN_MODE_SELECT_ENTITY,
    FIELD_HYSTERESIS,
    FIELD_MIN_DELAY,
    FIELD_REST_MODE,
    KIND_ENTITY,
    SCOPE_DEDICATED,
    SCOPE_GLOBAL,
    THRESHOLD_PREFIX,
    WS_GET_CONFIG,
    WS_SAVE_CONFIG,
    WS_SET_SCOPE,
    rankOf,
} from "../src/keys.js";
import { translations } from "../src/translations.js";

/** The element the dashboard instantiates. */
const TAG = "auto-fan-config-card";

/** The identifier of the configuration entry of the thermostat under test. */
const THERMOSTAT_ID = "entry-1";

/** The fan modes the fake climate offers, in the order the integration serves them. */
const FAN_MODES = ["off", "on_low", "on_high"] as const;

/** The bounds the threshold entity declares, as `const.py` sends them. */
const THRESHOLD_MIN = 0;
const THRESHOLD_MAX = 10;

/** The unit the temperature is shown in. */
const UNIT = "°C";

/**
 * The domains the fan-mode source picker accepts, as `const.FAN_MODE_SOURCE_DOMAINS`
 * serves them.
 *
 * Both are carried, so a card that narrowed the list to one — or dropped it and
 * so opened the picker to every entity of the house — draws something else
 * here.
 */
const FAN_MODE_SOURCE_DOMAINS = ["select", "input_select"] as const;

/**
 * The bounds of the two settings, served in Fahrenheit on purpose.
 *
 * They differ from every threshold bound above on both the maximum and the
 * unit, so a card that restated a bound of its own — or assumed the
 * threshold's unit — would draw something else. The card has no literal
 * bound of any kind: what it draws here is what the payload carried.
 */
const HYSTERESIS_BOUNDS = { min: 0, max: 3.6, step: 0.1, unit: "°F" } as const;
const MIN_DELAY_BOUNDS = { min: 0, max: 60, step: 1 } as const;

/** The label the card draws above the threshold of a fan mode. */
function thresholdLabel(fanMode: string): string {
    return `Threshold “${fanMode}”`;
}

/** The message the card draws while a picked source entity waits for a save. */
const SAVE_TO_APPLY =
    "Save to refresh the fan modes. Until then the settings below still describe the saved configuration.";

/** The read-only indication of the modes a picked source entity offers. */
function offeredText(modes: readonly string[]): string {
    return `This choice offers: ${modes.join(", ")}.`;
}

/** What the fake integration holds, and how it answers. */
interface Server {
    /** The values in effect, by key. */
    readonly values: Record<string, unknown>;
    /** The number of batches the server accepted. */
    writes: number;
    /** Every batch the server received, accepted or not. */
    readonly batches: Record<string, unknown>[];
    /**
     * The keys the integration has no entity for.
     *
     * A batch naming one of them cannot store the value anywhere, so the
     * answer carries `not_applied` for that key instead of a silent success.
     */
    readonly missing: Set<string>;
    /** Current scope of the thermostat under test. */
    scope?: typeof SCOPE_DEDICATED | typeof SCOPE_GLOBAL;
    /** Whether reverting to the central configuration is allowed. */
    canRevert?: boolean;
    /** Recorded scope-switch calls. */
    readonly scopeSwitches?: Array<{ thermostat: unknown; scope: unknown }>;
}

/** A fresh set of values in effect: every fan mode participates. */
function freshValues(): Record<string, unknown> {
    return {
        [FIELD_ENABLED]: true,
        [FIELD_REST_MODE]: "off",
        [`${THRESHOLD_PREFIX}off`]: 0,
        [`${THRESHOLD_PREFIX}on_low`]: 0.5,
        [`${THRESHOLD_PREFIX}on_high`]: 1.2,
        [FIELD_EXCLUSION_PATTERNS]: [] as string[],
        [FIELD_FAN_MODE_SELECT_ENTITY]: null,
        [FIELD_HYSTERESIS]: 0.4,
        [FIELD_MIN_DELAY]: 5,
    };
}

/** The fan modes a batch of patterns keeps, as `selection.filter_participants` does. */
function participantsOf(patterns: readonly string[]): string[] {
    return FAN_MODES.filter(
        (mode) => !patterns.some((pattern) => new RegExp(`^(?:${pattern})$`).test(mode)),
    );
}

/**
 * The editable fields, derived from the values in effect.
 *
 * A threshold is offered only while its value is in effect, which is exactly
 * what `_fields_payload` does: a fan mode the patterns excluded has no
 * threshold entity, so it has no field either.
 */
function fieldsOf(server: Server): FieldPayload[] {
    const fields: FieldPayload[] = [];
    for (const fanMode of FAN_MODES) {
        if (!(`${THRESHOLD_PREFIX}${fanMode}` in server.values)) {
            continue;
        }
        fields.push({
            key: `${THRESHOLD_PREFIX}${fanMode}`,
            kind: "number",
            min: THRESHOLD_MIN,
            max: THRESHOLD_MAX,
            step: 0.1,
            unit: UNIT,
        });
    }
    fields.push({ key: FIELD_REST_MODE, kind: "select", options: [...FAN_MODES] });
    fields.push({ key: FIELD_ENABLED, kind: "boolean" });
    fields.push({
        key: FIELD_FAN_MODE_SELECT_ENTITY,
        kind: KIND_ENTITY,
        domains: [...FAN_MODE_SOURCE_DOMAINS],
    });
    fields.push({ key: FIELD_EXCLUSION_PATTERNS, kind: "text_list" });
    fields.push({ key: FIELD_HYSTERESIS, kind: "number", ...HYSTERESIS_BOUNDS });
    fields.push({ key: FIELD_MIN_DELAY, kind: "number", ...MIN_DELAY_BOUNDS });
    return fields;
}

/** The answer of the read, and of a save once the batch is applied. */
function payloadOf(server: Server): ConfigPayload {
    const scope = server.scope ?? SCOPE_DEDICATED;
    return {
        thermostat: THERMOSTAT_ID,
        scope,
        can_revert: server.canRevert ?? false,
        entry_id: scope === SCOPE_DEDICATED ? THERMOSTAT_ID : null,
        values: { ...server.values },
        fields: fieldsOf(server),
    };
}

/** The refusals of a batch, as `validate_values` decides them. */
function validate(
    server: Server,
    values: Record<string, unknown>,
): Record<string, string> {
    const patterns = values[FIELD_EXCLUSION_PATTERNS];
    const submitted = Array.isArray(patterns)
        ? (patterns as unknown[]).map(String)
        : undefined;
    const participants = submitted === undefined ? undefined : participantsOf(submitted);
    const errors: Record<string, string> = {};

    for (const [key, value] of Object.entries(values)) {
        if (key.startsWith(THRESHOLD_PREFIX)) {
            // `_check_threshold` refuses the type before the bounds, and so does this.
            if (typeof value !== "number") {
                errors[key] = "invalid_type";
                continue;
            }
            if (value < THRESHOLD_MIN || value > THRESHOLD_MAX) {
                errors[key] = "out_of_range";
                continue;
            }
            const fanMode = key.slice(THRESHOLD_PREFIX.length);
            if (participants !== undefined && !participants.includes(fanMode)) {
                errors[key] = "out_of_range";
            }
        } else if (key === FIELD_REST_MODE) {
            if (typeof value !== "string" || !FAN_MODES.includes(value as never)) {
                errors[key] = "out_of_range";
            }
        } else if (key === FIELD_ENABLED) {
            if (typeof value !== "boolean") {
                errors[key] = "invalid_type";
            }
        } else if (key === FIELD_EXCLUSION_PATTERNS) {
            if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
                errors[key] = "invalid_type";
            }
        } else if (key === FIELD_FAN_MODE_SELECT_ENTITY) {
            // `_check_select_entity` accepts `null` to clear, and otherwise only
            // a `select.` entity id. The entity need not exist yet.
            const isSelectId = typeof value === "string" && value.startsWith("select.");
            if (value !== null && !isSelectId) {
                errors[key] = "invalid_type";
            }
        } else if (key === FIELD_HYSTERESIS) {
            // `_check_hysteresis` refuses the type before the bounds, and so does this.
            if (typeof value !== "number" || !Number.isFinite(value)) {
                errors[key] = "invalid_type";
                continue;
            }
            if (value < HYSTERESIS_BOUNDS.min || value > HYSTERESIS_BOUNDS.max) {
                errors[key] = "out_of_range";
            }
        } else if (key === FIELD_MIN_DELAY) {
            // `_check_min_delay` accepts an integer or a float.
            if (typeof value !== "number" || !Number.isFinite(value)) {
                errors[key] = "invalid_type";
                continue;
            }
            if (value < MIN_DELAY_BOUNDS.min || value > MIN_DELAY_BOUNDS.max) {
                errors[key] = "out_of_range";
            }
        } else {
            errors[key] = "unknown_field";
        }
    }
    return errors;
}

/** Install the fake integration on the `hass`. */
function installServer(hass: FakeHass, server: Server): void {
    hass.setWebSocketHandler((message) => {
        // `FakeHass.callWS` hands the message over as an object, while the real
        // client serialises it as JSON. A key whose value is `undefined` is
        // dropped there, so it must be dropped here too, or a batch that the
        // browser would send empty is seen as carrying the key.
        const sent = JSON.parse(JSON.stringify(message)) as Record<string, unknown>;
        switch (sent["type"]) {
            case WS_GET_CONFIG:
                return payloadOf(server);
            case WS_SAVE_CONFIG: {
                const values = (sent["values"] ?? {}) as Record<string, unknown>;
                server.batches.push(values);
                const errors = validate(server, values);
                if (Object.keys(errors).length > 0) {
                    return { ...payloadOf(server), saved: false, errors };
                }
                // A key with no entity has nowhere to be stored, so it is
                // reported instead of being counted as a silent success.
                const notApplied = Object.keys(values).filter((key) =>
                    server.missing.has(key),
                );
                for (const [key, value] of Object.entries(values)) {
                    if (!notApplied.includes(key)) {
                        server.values[key] = value;
                    }
                }
                server.writes += 1;
                if (notApplied.length > 0) {
                    const reported: Record<string, string> = {};
                    for (const key of notApplied) {
                        reported[key] = "not_applied";
                    }
                    return { ...payloadOf(server), saved: false, errors: reported };
                }
                const patterns = values[FIELD_EXCLUSION_PATTERNS];
                if (Array.isArray(patterns)) {
                    const kept = participantsOf((patterns as unknown[]).map(String));
                    for (const fanMode of FAN_MODES) {
                        if (!kept.includes(fanMode)) {
                            delete server.values[`${THRESHOLD_PREFIX}${fanMode}`];
                        }
                    }
                }
                return { ...payloadOf(server), saved: true, errors: {} };
            }
            case WS_SET_SCOPE: {
                const nextScope = sent["scope"] as typeof SCOPE_DEDICATED | typeof SCOPE_GLOBAL;
                server.scopeSwitches?.push({
                    thermostat: sent["thermostat"],
                    scope: nextScope,
                });
                server.scope = nextScope;
                if (nextScope === SCOPE_DEDICATED) {
                    server.canRevert = true;
                }
                return payloadOf(server);
            }
            default:
                throw new Error(`Unexpected message: ${String(message["type"])}`);
        }
    });
}

/** Let the pending read or save settle, then repaint. */
async function settle(card: AutoFanConfigCard): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await card.updateComplete;
}

/** Draw the card in the page, with the properties the dashboard gives it. */
async function renderCard(
    hass: FakeHass,
    thermostatId: string = THERMOSTAT_ID,
): Promise<AutoFanConfigCard> {
    const card = document.createElement(TAG) as AutoFanConfigCard;
    card.hass = hass;
    card.thermostatId = thermostatId;
    document.body.append(card);
    await card.updateComplete;
    // The first read is asynchronous: wait for the fields to be drawn.
    await settle(card);
    return card;
}

/** A control the card draws, as the SDK mock exposes it. */
interface Control extends HTMLElement {
    label?: string;
    value?: unknown;
    disabled?: boolean;
    required?: boolean;
    selector?: unknown;
    change(value: unknown): void;
}

/** Every control of the card, in the order it is drawn. */
function controlsOf(card: AutoFanConfigCard): Control[] {
    return Array.from(card.shadowRoot?.querySelectorAll("ha-selector") ?? []) as Control[];
}

/** The row that holds the pattern blocks. */
function patternRowOf(card: AutoFanConfigCard): HTMLElement {
    const found = card.shadowRoot?.querySelector(".pattern-row") ?? null;
    if (!(found instanceof HTMLElement)) {
        throw new Error("The card draws no row of exclusion patterns");
    }
    return found;
}

/** The pattern blocks, in the order they are drawn. */
function patternBlocksOf(card: AutoFanConfigCard): HTMLElement[] {
    const row = patternRowOf(card);
    return Array.from(row.querySelectorAll(".pattern")) as HTMLElement[];
}

/** The controls of the pattern blocks, in the order they are drawn. */
function patternControlsOf(card: AutoFanConfigCard): Control[] {
    return patternBlocksOf(card).map((block) => {
        const control = block.querySelector("ha-selector");
        if (!(control instanceof HTMLElement)) {
            throw new Error("A pattern block holds no control");
        }
        return control as Control;
    });
}

/** The delete button of the block drawn at a position. */
function patternRemoveButtonOf(card: AutoFanConfigCard, index: number): HTMLButtonElement {
    const button = patternBlocksOf(card)[index]?.querySelector("button") ?? null;
    if (!(button instanceof HTMLButtonElement)) {
        throw new Error(`The pattern block at ${index} has no button`);
    }
    return button;
}

/** The control of a field, by its label. */
function selectorOf(card: AutoFanConfigCard, label: string): Control {
    const found = controlsOf(card).find((control) => control.label === label);
    if (found === undefined) {
        throw new Error(`No control labelled '${label}'`);
    }
    return found;
}

/** The row that holds a field: its control and, when refused, the reason. */
function fieldOf(card: AutoFanConfigCard, label: string): HTMLElement {
    const control = selectorOf(card, label);
    const row = control.parentElement;
    if (row === null) {
        throw new Error(`The control '${label}' has no row`);
    }
    return row;
}

/** The button of the card whose text is the given one. */
function buttonOf(card: AutoFanConfigCard, text: string): HTMLButtonElement {
    const buttons = Array.from(card.shadowRoot?.querySelectorAll("button") ?? []);
    const found = buttons.find((element) => element.textContent?.trim() === text);
    if (found === undefined) {
        throw new Error(`No button '${text}'`);
    }
    return found;
}

/** The text of the card, for the notices and the reasons. */
function textOf(card: AutoFanConfigCard): string {
    return card.shadowRoot?.textContent ?? "";
}

/**
 * The styles the card applies to itself, wherever the test environment puts
 * them: a style element in the shadow root, or an adopted stylesheet.
 */
function styleTextOf(element: HTMLElement): string {
    const root = element.shadowRoot;
    const inline = Array.from(root?.querySelectorAll("style") ?? [])
        .map((style) => style.textContent ?? "")
        .join("\n");
    if (inline !== "") {
        return inline;
    }
    const sheets =
        (root as unknown as { adoptedStyleSheets?: readonly CSSStyleSheet[] })
            .adoptedStyleSheets ?? [];
    return sheets
        .map((sheet) => Array.from(sheet.cssRules).map((rule) => rule.cssText).join("\n"))
        .join("\n");
}

/** The headings of the groups, in the order the card draws them. */
function headingsOf(card: AutoFanConfigCard): (string | undefined)[] {
    const headings = card.shadowRoot?.querySelectorAll("h3") ?? [];
    return Array.from(headings).map((heading) => heading.textContent?.trim());
}

/** The heading of the group that holds a field. */
function headingOfField(card: AutoFanConfigCard, label: string): string | undefined {
    const fields = fieldOf(card, label).parentElement;
    return fields?.previousElementSibling?.textContent?.trim();
}

/** The neutral notices the card draws, in document order. */
function infoNoticesOf(card: AutoFanConfigCard): string[] {
    const notices = card.shadowRoot?.querySelectorAll(".notice.info") ?? [];
    return Array.from(notices).map((notice) => notice.textContent?.trim() ?? "");
}

/**
 * Register the climate of the thermostat with the fan modes it offers.
 *
 * `getEntryEntities` answers empty values until both registries hold the entry,
 * and the entry is found by the identifiers of its device: without these three
 * calls the card sees no climate at all, which is a different case.
 */
function seedClimate(hass: FakeHass, fanModes: readonly string[]): void {
    hass.setDevice({
        id: "device-1",
        identifiers: [["versatile_thermostat", THERMOSTAT_ID]],
        name: "Living room",
    });
    hass.setEntity({
        entity_id: "climate.living_room",
        platform: "versatile_thermostat",
        device_id: "device-1",
    });
    hass.setState("climate.living_room", "heat", { fan_modes: [...fanModes] });
}

let server: Server;

/**
 * Define `ha-selector` with the default Home Assistant gives it.
 *
 * The SDK mock leaves `required` at `false`; the real `ha-selector` declares it
 * `true`, and every `ha-selector-<type>` repeats that default. A card that
 * never binds the flag would therefore mark every field as required on Home
 * Assistant and still pass against the SDK mock, which is exactly the defect
 * these tests guard. `defineHaControlMocks()` leaves a component that is
 * already defined alone, so defining this one first is enough.
 */
function defineRealSelectorDefault(): void {
    if (customElements.get("ha-selector") !== undefined) {
        return;
    }
    customElements.define(
        "ha-selector",
        class extends HTMLElement {
            hass: unknown = undefined;
            selector: unknown = undefined;
            value: unknown = undefined;
            label: string | undefined = undefined;
            disabled = false;
            /** As `ha-selector` declares it: `true` unless the card binds it. */
            required = true;

            change(value: unknown): void {
                this.value = value;
                this.dispatchEvent(
                    new CustomEvent("value-changed", {
                        detail: { value },
                        bubbles: true,
                        composed: true,
                    }),
                );
            }
        },
    );
}

beforeEach(() => {
    defineRealSelectorDefault();
    defineHaControlMocks();
    server = { values: freshValues(), writes: 0, batches: [], missing: new Set() };
    if (customElements.get(TAG) === undefined) {
        customElements.define(TAG, AutoFanConfigCard);
    }
});

afterEach(() => {
    document.body.replaceChildren();
});

describe("the catalogs", () => {
    it("declares the French catalog complete and with no unknown key", async () => {
        await assertCompleteTranslations(translations, ["fr"]);
    });
});

describe("the read and the local draft", () => {
    it("draws the loaded values and leaves the save action disabled", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        expect(selectorOf(card, thresholdLabel("on_low")).value).toBe(0.5);
        expect(selectorOf(card, "Rest mode").value).toBe("off");
        expect(selectorOf(card, "Enable the auto fan").value).toBe(true);
        // No stored pattern still draws one block to type in, left empty.
        expect(patternControlsOf(card).map((control) => control.value)).toEqual([""]);

        expect(buttonOf(card, "Save").disabled).toBe(true);
        expect(buttonOf(card, "Discard").disabled).toBe(true);
        expect(textOf(card)).not.toContain("There are unsaved changes.");

        buttonOf(card, "Save").click();
        await settle(card);
        expect(server.batches).toEqual([]);
        expect(server.writes).toBe(0);
    });

    it("writes nothing while the user edits, and drops the edit on navigation", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        selectorOf(card, thresholdLabel("on_high")).change(2.5);
        await settle(card);

        expect(textOf(card)).toContain("There are unsaved changes.");
        expect(buttonOf(card, "Save").disabled).toBe(false);
        expect(buttonOf(card, "Discard").disabled).toBe(false);
        // Typing alone never reaches the integration.
        expect(server.batches).toEqual([]);
        expect(server.writes).toBe(0);
        expect(server.values[`${THRESHOLD_PREFIX}on_high`]).toBe(1.2);

        // Navigating to another thermostat reloads the card; the draft goes with it.
        card.thermostatId = "entry-2";
        await settle(card);

        expect(selectorOf(card, thresholdLabel("on_high")).value).toBe(1.2);
        expect(buttonOf(card, "Save").disabled).toBe(true);
        expect(server.batches).toEqual([]);
        expect(server.writes).toBe(0);
    });

    it("restores the loaded values on discard, without writing anything", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        selectorOf(card, thresholdLabel("on_low")).change(3);
        await settle(card);
        expect(buttonOf(card, "Save").disabled).toBe(false);

        buttonOf(card, "Discard").click();
        await settle(card);

        expect(selectorOf(card, thresholdLabel("on_low")).value).toBe(0.5);
        expect(buttonOf(card, "Save").disabled).toBe(true);
        expect(buttonOf(card, "Discard").disabled).toBe(true);
        expect(textOf(card)).not.toContain("There are unsaved changes.");
        expect(server.batches).toEqual([]);
        expect(server.writes).toBe(0);
    });

    it("writes the changed fields in one batch and shows the saved values", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        selectorOf(card, thresholdLabel("on_low")).change(0.8);
        await settle(card);
        buttonOf(card, "Save").click();
        await settle(card);

        expect(server.batches).toEqual([{ [`${THRESHOLD_PREFIX}on_low`]: 0.8 }]);
        expect(server.writes).toBe(1);
        expect(textOf(card)).toContain("The configuration was saved.");
        expect(selectorOf(card, thresholdLabel("on_low")).value).toBe(0.8);
        expect(buttonOf(card, "Save").disabled).toBe(true);
    });
});

describe("the frame of the card", () => {
    it("draws its own card, because the dashboard wraps no contribution", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // The dashboard puts its contribution in the page as it is: a plugin
        // that draws no card shows no card at all.
        const frame = card.shadowRoot?.querySelector("ha-card");
        expect(frame).not.toBeNull();
        expect(frame?.querySelector(".card-content")).not.toBeNull();

        // The fields live in the card's body, the actions in its own row.
        const content = frame?.querySelector(".card-content");
        expect(content?.contains(selectorOf(card, "Rest mode"))).toBe(true);
        const actions = frame?.querySelector(".card-actions");
        expect(actions).not.toBeNull();
        expect(content?.contains(actions ?? null)).toBe(false);
        const buttons = Array.from(actions?.querySelectorAll("button") ?? []);
        expect(buttons.map((button) => button.textContent?.trim())).toEqual(["Discard", "Save"]);
    });

    it("frames the loading state too", async () => {
        const hass = createFakeHass();
        // An answer that never comes: the card stays on its loading state.
        hass.setWebSocketHandler(() => new Promise(() => {}));
        const card = await renderCard(hass);

        const frame = card.shadowRoot?.querySelector("ha-card");
        expect(frame?.textContent?.trim()).toBe("Loading…");
    });

    it("frames a failed read, and retries from the card's action row", async () => {
        const hass = createFakeHass();
        hass.setWebSocketHandler(() => {
            throw { code: "unauthorized" };
        });
        const card = await renderCard(hass);

        const frame = card.shadowRoot?.querySelector("ha-card");
        expect(frame?.querySelector(".card-content")?.textContent?.trim()).toBe(
            "Only an administrator may change this configuration.",
        );
        expect(buttonOf(card, "Retry")).toBeDefined();

        // The retry reads again, and this time the integration answers.
        installServer(hass, server);
        buttonOf(card, "Retry").click();
        await settle(card);
        expect(selectorOf(card, thresholdLabel("on_low")).value).toBe(0.5);
    });
});

describe("the sections of the card", () => {
    it("draws the entities, then the thresholds, then the settings", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // The exclusion patterns have a group of their own, drawn without a
        // heading, so the headings are the scope followed by the three setting groups.
        expect(headingsOf(card)).toEqual([
            "Configuration scope",
            "Control",
            "Thresholds",
            "Settings",
        ]);

        expect(headingOfField(card, thresholdLabel("on_low"))).toBe("Thresholds");
        expect(headingOfField(card, "Enable the auto fan")).toBe("Control");
        expect(headingOfField(card, "Rest mode")).toBe("Control");
        expect(headingOfField(card, "Hysteresis")).toBe("Settings");
    });

    it("draws the exclusion patterns below the settings row, with no heading", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // The patterns sit in a group of their own, drawn after the settings
        // row: no heading separates them, and the settings row comes first.
        const settings = fieldOf(card, "Hysteresis").closest(".fields");
        expect(settings).not.toBeNull();

        const rows = Array.from(card.shadowRoot?.querySelectorAll(".fields, .pattern-row") ?? []);
        const patterns = patternRowOf(card);
        expect(rows.indexOf(settings as Element)).toBeLessThan(rows.indexOf(patterns));
        // The blocks are drawn without a section heading of their own.
        expect(headingsOf(card)).toEqual([
            "Configuration scope",
            "Control",
            "Thresholds",
            "Settings",
        ]);
    });

    it("keeps exactly the one-line settings on the settings row", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // The user asked for one row with three settings: the entity picker and
        // the two numbers. The list of patterns lives on a row of its own, so
        // adding a pattern never stretches or shifts this row.
        const labels = Array.from(
            card.shadowRoot?.querySelectorAll(".fields") ?? [],
        )
            .map((row) =>
                Array.from(row.querySelectorAll("ha-selector")).map(
                    (control) => (control as Control).label,
                ),
            )
            .find((row) => row.includes("Hysteresis"));

        expect(labels).toEqual([
            "Fan-mode source entity",
            "Hysteresis",
            "Minimum delay between changes (minutes)",
        ]);
    });

    it("titles a boxed number above its box, and only that kind of control", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // A boxed number hands its label to its own box, where it floats inside,
        // while the entity picker draws a real label above its own: without a
        // leading line the three settings of the row would start at two
        // different offsets. The card draws that line for the boxed numbers
        // only, so no control ends up carrying the same wording twice.
        const titles = Array.from(
            card.shadowRoot?.querySelectorAll(".field-title") ?? [],
        ).map((title) => title.textContent?.trim());
        expect(titles).toEqual([
            "Hysteresis",
            "Minimum delay between changes (minutes)",
        ]);

        for (const label of [
            "Hysteresis",
            "Minimum delay between changes (minutes)",
        ]) {
            const field = fieldOf(card, label);
            // The title is the leading line of its own field, right above it.
            expect(field.firstElementChild?.classList.contains("field-title")).toBe(true);
            expect(field.firstElementChild?.textContent?.trim()).toBe(label);
        }

        // The picker is not titled: its own label already leads it.
        expect(fieldOf(card, "Fan-mode source entity").querySelector(".field-title")).toBeNull();

        // A threshold is a boxed number too, but it fills a grid where every
        // cell hides its label the same way: no cell of it is out of line.
        expect(fieldOf(card, thresholdLabel("on_low")).querySelector(".field-title")).toBeNull();

        // The title keeps the case and wording Home Assistant uses: it is not a
        // heading, and no style of the card upper-cases it. The metrics below
        // are the ones Home Assistant gives its own label, so a titled field
        // and a self-labelled one line up.
        expect(headingsOf(card)).toEqual([
            "Configuration scope",
            "Control",
            "Thresholds",
            "Settings",
        ]);
        const rule = /\.field-title\s*\{([^}]*)\}/.exec(styleTextOf(card));
        expect(rule?.[1]).toContain("display: block");
        // The 8px below the title is the gap Home Assistant itself leaves
        // between its own label and the box the picker draws.
        expect(rule?.[1]).toMatch(/margin:\s*0(px)?\s+0(px)?\s+8px/);
        expect(rule?.[1]).not.toContain("text-transform");
        expect(rule?.[1]).not.toContain("letter-spacing");
    });

    it("names every control through Home Assistant's label, never a title of its own", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // Whatever the titles above, a control is named by the label it carries:
        // dropping it for the card's own wording would take the accessible name
        // away, and a title is decoration rather than the name of the field.
        const row = fieldOf(card, "Hysteresis").parentElement;
        expect(row).not.toBeNull();
        const labels = Array.from((row as Element).querySelectorAll("ha-selector")).map(
            (control) => (control as Control).label,
        );
        expect(labels).toEqual([
            "Fan-mode source entity",
            "Hysteresis",
            "Minimum delay between changes (minutes)",
        ]);

        // The groups keep their headings: a field is not a section.
        expect(headingsOf(card)).toEqual([
            "Configuration scope",
            "Control",
            "Thresholds",
            "Settings",
        ]);
    });

    it("draws the switch before the rest mode, whatever the order of the transport", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // The integration serves the rest mode first; the card decides.
        const served = payloadOf(server).fields.map((field) => field.key);
        expect(served.indexOf(FIELD_REST_MODE)).toBeLessThan(served.indexOf(FIELD_ENABLED));

        const drawn = controlsOf(card).map((control) => control.label);
        expect(drawn.indexOf("Enable the auto fan")).toBeLessThan(drawn.indexOf("Rest mode"));
    });

    it("draws the two settings with the bounds the payload carried, never a bound of its own", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        const hysteresis = selectorOf(card, "Hysteresis");
        const minDelay = selectorOf(card, "Minimum delay between changes (minutes)");

        // The Fahrenheit maximum and unit travel from the payload to the control:
        // nothing in `ui/src` names `3.6`, `0.1` or `°F`.
        expect(hysteresis.selector).toEqual({
            number: { min: 0, max: 3.6, step: 0.1, mode: "box", unit_of_measurement: "°F" },
        });
        // A setting with no unit gets none: the selector omits the key rather
        // than carrying `unit_of_measurement: undefined`.
        expect(minDelay.selector).toEqual({ number: { min: 0, max: 60, step: 1, mode: "box" } });

        // Both are general settings, not per-fan-mode thresholds.
        expect(headingOfField(card, "Hysteresis")).toBe("Settings");
        expect(headingOfField(card, "Minimum delay between changes (minutes)")).toBe("Settings");

        expect(hysteresis.value).toBe(0.4);
        expect(minDelay.value).toBe(5);

        // A served bound of zero is a bound, not an absent one.
        expect(selectorOf(card, thresholdLabel("off")).selector).toEqual({
            number: { min: THRESHOLD_MIN, max: THRESHOLD_MAX, step: 0.1, mode: "box", unit_of_measurement: UNIT },
        });
    });
});

describe("the label of the new field", () => {
    it("names the field instead of falling back to the card title", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // `labelOf` derives `config.field.<key>` and answers the card title when
        // the catalog has no such entry, so a missing key draws a second
        // "Auto fan" above the picker rather than an error.
        const control = selectorOf(card, "Fan-mode source entity");
        expect(control.label).not.toBe("Auto fan");
        expect(headingOfField(card, "Fan-mode source entity")).toBe("Settings");
    });

    it("has the same label in French", async () => {
        // The English catalog types the keys of `t`; `resolve` reads another
        // catalog by name. A French key that is missing falls back to English,
        // which `assertCompleteTranslations` above already refuses. This pins
        // the wording the card actually draws in both languages.
        const key = "config.field.fan_mode_select_entity";
        expect(translations.t(key)).toBe("Fan-mode source entity");
        expect(translations.resolve("fr", key)).toBe(
            "Entité source des modes de ventilation",
        );
    });
});

describe("the select entity of the fan modes", () => {
    it("submits a cleared picker as null, not as a dropped key", async () => {
        const hass = createFakeHass();
        server.values[FIELD_FAN_MODE_SELECT_ENTITY] = "select.fan_modes";
        installServer(hass, server);
        const card = await renderCard(hass);

        const picker = selectorOf(card, "Fan-mode source entity");
        expect(picker.value).toBe("select.fan_modes");

        // Emptying the picker is a value the integration must answer. `coerce`
        // turns the `undefined` a control reports into `null`, which JSON keeps,
        // so the batch carries the key instead of clearing nothing at all.
        picker.change(undefined);
        await settle(card);
        buttonOf(card, "Save").click();
        await settle(card);

        expect(server.batches).toEqual([{ [FIELD_FAN_MODE_SELECT_ENTITY]: null }]);
        expect(server.writes).toBe(1);
        expect(server.values[FIELD_FAN_MODE_SELECT_ENTITY]).toBeNull();
        expect(textOf(card)).toContain("The configuration was saved.");
        expect(selectorOf(card, "Fan-mode source entity").value).toBeNull();
    });

    it("sends the picker only when it differs from the loaded value", async () => {
        const hass = createFakeHass();
        server.values[FIELD_FAN_MODE_SELECT_ENTITY] = "select.fan_modes";
        installServer(hass, server);
        const card = await renderCard(hass);

        // A control that reports the value it already holds is not a change.
        selectorOf(card, "Fan-mode source entity").change("select.fan_modes");
        await settle(card);
        expect(buttonOf(card, "Save").disabled).toBe(true);

        selectorOf(card, thresholdLabel("on_low")).change(0.8);
        await settle(card);
        buttonOf(card, "Save").click();
        await settle(card);

        expect(server.batches).toEqual([{ [`${THRESHOLD_PREFIX}on_low`]: 0.8 }]);
    });

    it("hands both fan-mode source domains to the picker", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // The card never chooses the filter: it forwards what the integration
        // served. A list narrowed to `select` here would hide every
        // `input_select` of the house from the picker; an absent one would open
        // it to every entity.
        const picker = selectorOf(card, "Fan-mode source entity");
        expect(picker.selector).toEqual({
            entity: { filter: [{ domain: [...FAN_MODE_SOURCE_DOMAINS] }] },
        });
    });

    it("draws the picker above the exclusions, with no rank of its own", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // The integration serves the picker before the patterns.
        const served = payloadOf(server).fields.map((field) => field.key);
        expect(served.indexOf(FIELD_FAN_MODE_SELECT_ENTITY)).toBeLessThan(
            served.indexOf(FIELD_EXCLUSION_PATTERNS),
        );
        // Both are general settings ranked zero, so the tie keeps the served
        // order: the position comes from the transport, not from `FIELD_RANKS`.
        expect(rankOf(FIELD_FAN_MODE_SELECT_ENTITY)).toBe(
            rankOf(FIELD_EXCLUSION_PATTERNS),
        );

        // The patterns are drawn below the whole settings row, so the picker
        // necessarily comes first; the row order is what tells them apart.
        const settings = fieldOf(card, "Fan-mode source entity").closest(".fields");
        const rows = Array.from(card.shadowRoot?.querySelectorAll(".fields, .pattern-row") ?? []);
        expect(rows.indexOf(settings as Element)).toBeLessThan(
            rows.indexOf(patternRowOf(card)),
        );
        expect(controlsOf(card).map((control) => control.label)).not.toContain(
            "Exclusion patterns",
        );
    });

    it("draws the settings in the order the integration served them", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // The settings group keeps the served order; the patterns have left it
        // for a row of their own, so they are compared separately.
        const labels: Record<string, string> = {
            [FIELD_FAN_MODE_SELECT_ENTITY]: "Fan-mode source entity",
            [FIELD_HYSTERESIS]: "Hysteresis",
            [FIELD_MIN_DELAY]: "Minimum delay between changes (minutes)",
        };
        // `noUncheckedIndexedAccess` types an indexed lookup as possibly absent;
        // the filter above already guarantees it.
        const served = payloadOf(server)
            .fields.map((field) => field.key)
            .filter((key) => key in labels)
            .map((key) => labels[key] ?? key);
        const drawn = controlsOf(card)
            .map((control) => control.label)
            .filter((label): label is string => label !== undefined)
            .filter((label) => Object.values(labels).includes(label));

        // Every general setting ranks zero, so the stable sort reproduces the
        // served order: the card reorders nothing of its own here.
        expect(drawn).toEqual(served);
    });
});

describe("the stale fan modes of a changed source entity", () => {
    /** The thresholds the card draws, by fan mode, in the order they are shown. */
    function thresholdsOf(card: AutoFanConfigCard): string[] {
        return controlsOf(card)
            .map((control) => control.label ?? "")
            .filter((label) => label.startsWith("Threshold “"))
            .map((label) => label.slice("Threshold “".length, -1));
    }

    it("says a save is needed, and offers what the picked entity holds", async () => {
        const hass = createFakeHass();
        hass.setState("select.other_modes", "off", {
            options: ["off", "boost", "turbo"],
        });
        server.values[FIELD_FAN_MODE_SELECT_ENTITY] = "select.fan_modes";
        installServer(hass, server);
        const card = await renderCard(hass);

        // Nothing is drawn for a draft that matches: there is nothing to announce.
        expect(infoNoticesOf(card)).toEqual([]);

        selectorOf(card, "Fan-mode source entity").change("select.other_modes");
        await settle(card);

        // The two paragraphs sit under the picker, in that order: the message
        // first, then what the picked entity offers.
        expect(infoNoticesOf(card)).toEqual([
            SAVE_TO_APPLY,
            offeredText(["off", "boost", "turbo"]),
        ]);
        // Reading the state the card already holds is not a request: the
        // integration has not been asked anything, and nothing was written.
        expect(server.writes).toBe(0);

        // The indication is not a field and not a threshold: the settings below
        // still describe the saved configuration.
        expect(thresholdsOf(card)).toEqual([...FAN_MODES]);
        expect(selectorOf(card, "Fan-mode source entity").value).toBe("select.other_modes");
    });

    it("drops the message and the indication when the draft matches again", async () => {
        const hass = createFakeHass();
        hass.setState("select.other_modes", "off", { options: ["off", "turbo"] });
        server.values[FIELD_FAN_MODE_SELECT_ENTITY] = "select.fan_modes";
        installServer(hass, server);
        const card = await renderCard(hass);

        selectorOf(card, "Fan-mode source entity").change("select.other_modes");
        await settle(card);
        expect(infoNoticesOf(card)).toHaveLength(2);

        // Discarding puts the draft back to what was loaded, so the card has
        // nothing left to announce.
        buttonOf(card, "Discard").click();
        await settle(card);

        expect(infoNoticesOf(card)).toEqual([]);
        expect(selectorOf(card, "Fan-mode source entity").value).toBe("select.fan_modes");
        expect(server.writes).toBe(0);
    });

    it("drops the message once the save has applied the new entity", async () => {
        const hass = createFakeHass();
        hass.setState("select.other_modes", "off", { options: ["off", "turbo"] });
        installServer(hass, server);
        const card = await renderCard(hass);

        selectorOf(card, "Fan-mode source entity").change("select.other_modes");
        await settle(card);
        expect(infoNoticesOf(card)).toHaveLength(2);

        buttonOf(card, "Save").click();
        await settle(card);

        // The batch carried that one key, and the answer replaced the saved
        // values: the draft and the saved value now agree.
        expect(server.batches).toEqual([
            { [FIELD_FAN_MODE_SELECT_ENTITY]: "select.other_modes" },
        ]);
        expect(server.writes).toBe(1);
        expect(infoNoticesOf(card)).toEqual([]);
        expect(textOf(card)).toContain("The configuration was saved.");
    });

    it("falls back to the climate when the picked entity offers nothing usable", async () => {
        const hass = createFakeHass();
        // Deliberately not the saved list: the assertion below must tell the
        // climate apart from the last resort, which is the saved configuration.
        const climateModes = ["off", "eco", "turbo"];
        seedClimate(hass, climateModes);
        installServer(hass, server);
        const card = await renderCard(hass);

        // `unavailable` and `unknown` are the two states the plugin refuses,
        // and an available entity with no `options` attribute is refused too:
        // all three fall back to the fan modes of the climate.
        for (const [entityId, state, attributes] of [
            ["select.unavailable_modes", "unavailable", { options: ["off", "turbo"] }],
            ["select.unknown_modes", "unknown", { options: ["off", "turbo"] }],
            ["select.bare_modes", "off", {}],
        ] as const) {
            hass.setState(entityId, state, attributes);
            selectorOf(card, "Fan-mode source entity").change(entityId);
            await settle(card);

            expect(infoNoticesOf(card)).toEqual([
                SAVE_TO_APPLY,
                offeredText(climateModes),
            ]);
        }
    });

    it("falls back to the saved modes when there is no climate to read", async () => {
        const hass = createFakeHass();
        // No device and no entity of the entry: the card resolves no climate,
        // which is the case of a dashboard opened before the registry is ready.
        hass.setState("select.bare_modes", "off", {});
        installServer(hass, server);
        const card = await renderCard(hass);

        selectorOf(card, "Fan-mode source entity").change("select.bare_modes");
        await settle(card);

        // The saved list is the last resort, so the card never claims there are
        // no fan modes at all when it simply cannot resolve one.
        expect(infoNoticesOf(card)).toEqual([SAVE_TO_APPLY, offeredText(FAN_MODES)]);
    });

    it("never turns the indication into a field of the card", async () => {
        const hass = createFakeHass();
        hass.setState("select.other_modes", "off", { options: ["off", "boost"] });
        installServer(hass, server);
        const card = await renderCard(hass);

        // A `rest_mode` the saved configuration does not hold would be refused
        // by `validate_values`, so the card must not offer `boost` anywhere.
        const before = controlsOf(card).map((control) => control.label);
        selectorOf(card, "Fan-mode source entity").change("select.other_modes");
        await settle(card);
        const after = controlsOf(card).map((control) => control.label);

        // The indication is drawn: the assertions below are about what it is not.
        expect(infoNoticesOf(card)).toHaveLength(2);

        expect(after).toEqual(before);
        expect(after).not.toContain(thresholdLabel("boost"));
        expect(textOf(card)).not.toContain(thresholdLabel("boost"));

        // The indication carries no control of its own either.
        const notices = card.shadowRoot?.querySelectorAll(".notice.info") ?? [];
        for (const notice of Array.from(notices)) {
            expect(notice.querySelector("ha-selector")).toBeNull();
            expect(notice.querySelector("input")).toBeNull();
        }
    });
});

describe("the width of a field", () => {
    it("keeps every setting on a column of the settings row", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // The settings sit in the columns of the card, three of them across:
        // no setting claims the full row.
        const style = styleTextOf(card);
        expect(style).toContain("repeat(auto-fill, minmax(min(300px, 100%), 1fr))");

        const rows = Array.from(card.shadowRoot?.querySelectorAll(".field") ?? []);
        expect(rows.length).toBeGreaterThan(0);
        for (const row of rows) {
            expect(row.classList.contains("wide")).toBe(false);
        }

        // A column is narrower than the control's natural width, so the row has
        // to be allowed to shrink below it instead of stretching the column.
        expect(style).toContain("min-width: 0");
    });

    it("draws the pattern blocks in their own grid, three across when it fits", async () => {
        const hass = createFakeHass();
        server.values[FIELD_EXCLUSION_PATTERNS] = ["a", "b", "c"];
        installServer(hass, server);
        const card = await renderCard(hass);

        // The blocks have left the columns of the settings row for a grid of
        // their own: three blocks fit on one line on a wide card, and the grid
        // gives way to fewer rather than squeeze a block below its minimum.
        const style = styleTextOf(card);
        expect(style).toContain("repeat(auto-fit, minmax(min(240px, 100%), 1fr))");
        expect(patternControlsOf(card).length).toBe(3);

        // The full card is wider than the three blocks and their gaps, so three
        // of them land on one line.
        expect(patternRowOf(card).className).toBe("pattern-row");
    });
});

describe("the required marker", () => {
    it("draws no field as required, whatever the integration serves", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // `ha-selector` defaults `required` to `true`, so an unbound property
        // would mark every field. The card owns no required field: a value the
        // integration refuses is answered by the save.
        const controls = controlsOf(card);
        expect(controls.length).toBeGreaterThan(0);
        for (const control of controls) {
            expect(control.required).toBe(false);
        }
    });

    it("keeps the clear button of a stored value reachable", async () => {
        const hass = createFakeHass();
        server.values[FIELD_FAN_MODE_SELECT_ENTITY] = "select.fan_modes";
        installServer(hass, server);
        const card = await renderCard(hass);

        // Home Assistant's picker hides its clear button while the field is
        // required, which would leave a stored select entity with no way out of
        // the card. A falsy `required` is what puts the button back.
        const picker = selectorOf(card, "Fan-mode source entity");
        expect(picker.value).toBe("select.fan_modes");
        expect(picker.required).toBe(false);

        // Clearing it is then an ordinary edit, saved as `null`.
        picker.change(undefined);
        await settle(card);
        buttonOf(card, "Save").click();
        await settle(card);

        expect(server.batches).toEqual([{ [FIELD_FAN_MODE_SELECT_ENTITY]: null }]);
        expect(server.values[FIELD_FAN_MODE_SELECT_ENTITY]).toBeNull();
    });
});

describe("the action row", () => {
    it("draws discard before save, at the right end of the row", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        selectorOf(card, thresholdLabel("on_low")).change(0.8);
        await settle(card);

        const row = card.shadowRoot?.querySelector(".card-actions");
        expect(row).not.toBeNull();
        const children = Array.from(row?.children ?? []);
        expect(children.map((child) => child.textContent?.trim())).toEqual([
            "There are unsaved changes.",
            "Discard",
            "Save",
        ]);
        expect(children.at(-1)?.classList.contains("save")).toBe(true);

        const style = styleTextOf(card);
        expect(style).toContain("justify-content: flex-end");
    });
});

describe("a refusal", () => {
    it("places the reason at the field and keeps what was typed", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // One refused field and one valid change, submitted as a single batch.
        selectorOf(card, thresholdLabel("on_high")).change(12);
        selectorOf(card, "Rest mode").change("on_high");
        await settle(card);
        buttonOf(card, "Save").click();
        await settle(card);

        expect(server.batches).toHaveLength(1);
        expect(server.batches[0]).toEqual({
            [`${THRESHOLD_PREFIX}on_high`]: 12,
            [FIELD_REST_MODE]: "on_high",
        });
        // Nothing was written: the refusal covers the whole batch.
        expect(server.writes).toBe(0);
        expect(server.values[FIELD_REST_MODE]).toBe("off");

        const reason = fieldOf(card, thresholdLabel("on_high")).querySelector(".error");
        expect(reason?.textContent?.trim()).toBe("This value is outside the allowed range.");
        // The reason sits on the refused field only.
        expect(fieldOf(card, "Rest mode").querySelector(".error")).toBeNull();

        // The typed values survive the refusal, the refused one included.
        expect(selectorOf(card, thresholdLabel("on_high")).value).toBe(12);
        expect(selectorOf(card, "Rest mode").value).toBe("on_high");
        expect(buttonOf(card, "Save").disabled).toBe(false);
    });

    it("refuses a cleared number instead of reporting a save it did not make", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        // Emptying a number box is a value the integration must answer, not a
        // key that disappears from the batch.
        selectorOf(card, thresholdLabel("on_low")).change("");
        await settle(card);
        buttonOf(card, "Save").click();
        await settle(card);

        expect(server.batches).toHaveLength(1);
        // The key is on the wire, so the integration can refuse it by name.
        expect(server.batches[0]).toEqual({ [`${THRESHOLD_PREFIX}on_low`]: null });
        expect(server.writes).toBe(0);
        expect(server.values[`${THRESHOLD_PREFIX}on_low`]).toBe(0.5);

        const reason = fieldOf(card, thresholdLabel("on_low")).querySelector(".error");
        expect(reason?.textContent?.trim()).toBe("This value has the wrong type.");
        expect(textOf(card)).not.toContain("The configuration was saved.");
    });

    it("names a field that had no control to be applied to", async () => {
        const hass = createFakeHass();
        installServer(hass, server);

        // The management switch has not been created yet, so the integration
        // has nowhere to store the value. Answering a plain success would let
        // the card announce a save and then revert on the next read.
        server.missing.add(FIELD_MIN_DELAY);
        const card = await renderCard(hass);

        selectorOf(card, "Minimum delay between changes (minutes)").change(15);
        await settle(card);
        buttonOf(card, "Save").click();
        await settle(card);

        expect(server.batches).toEqual([{ [FIELD_MIN_DELAY]: 15 }]);
        expect(server.values[FIELD_MIN_DELAY]).toBe(5);

        // The card reports the field instead of claiming the save.
        const reason = fieldOf(card, "Minimum delay between changes (minutes)").querySelector(
            ".error",
        );
        expect(reason?.textContent?.trim()).toBe(
            "This setting has no control to be applied to yet.",
        );
        expect(textOf(card)).not.toContain("The configuration was saved.");
        // The typed value is kept, so the user does not retype it.
        expect(selectorOf(card, "Minimum delay between changes (minutes)").value).toBe(15);
    });
});

describe("the pattern blocks", () => {
    it("draws one block per stored pattern", async () => {
        const hass = createFakeHass();
        server.values[FIELD_EXCLUSION_PATTERNS] = ["on_high", "off"];
        installServer(hass, server);
        const card = await renderCard(hass);

        // One block per pattern, in the stored order, each labelled with its
        // position so a delete names the block it removes.
        const controls = patternControlsOf(card);
        expect(controls.map((control) => control.value)).toEqual(["on_high", "off"]);
        expect(controls.map((control) => control.label)).toEqual([
            "Exclusion pattern 1",
            "Exclusion pattern 2",
        ]);
        // A block holds one pattern: no multi-line list of its own.
        for (const control of controls) {
            expect(control.selector).toEqual({ text: {} });
            expect(control.required).toBe(false);
        }
    });

    it("appends a block on the add action and sends the filled ones", async () => {
        const hass = createFakeHass();
        server.values[FIELD_EXCLUSION_PATTERNS] = ["on_high"];
        installServer(hass, server);
        const card = await renderCard(hass);

        // An empty list still draws a block to type in: a stored empty list, or
        // none at all, must not leave the user with no place to add a pattern.
        buttonOf(card, "Add a pattern").click();
        await settle(card);

        expect(patternControlsOf(card).length).toBe(2);
        // An untouched block is not a change: nothing differs from the stored
        // list yet, so the card does not claim there is something to save.
        expect(textOf(card)).not.toContain("There are unsaved changes.");

        patternControlsOf(card)[1]?.change("off");
        await settle(card);
        expect(textOf(card)).toContain("There are unsaved changes.");
        buttonOf(card, "Save").click();
        await settle(card);

        expect(server.writes).toBe(1);
        expect(server.values[FIELD_EXCLUSION_PATTERNS]).toEqual(["on_high", "off"]);
    });

    it("drops a block the user never filled", async () => {
        const hass = createFakeHass();
        server.values[FIELD_EXCLUSION_PATTERNS] = ["on_high"];
        installServer(hass, server);
        const card = await renderCard(hass);

        // An untouched block is a place to type, not a pattern: the integration
        // refuses an empty one, so it never travels.
        buttonOf(card, "Add a pattern").click();
        await settle(card);
        buttonOf(card, "Save").click();
        await settle(card);

        // Nothing changed, so nothing is sent at all.
        expect(server.writes).toBe(0);
        expect(patternControlsOf(card).length).toBe(2);

        // Filling the block then saves it, in the drawn order.
        patternControlsOf(card)[1]?.change("off");
        await settle(card);
        buttonOf(card, "Save").click();
        await settle(card);

        expect(server.writes).toBe(1);
        expect(server.values[FIELD_EXCLUSION_PATTERNS]).toEqual(["on_high", "off"]);
    });

    it("removes the block of a pattern, and the others keep their order", async () => {
        const hass = createFakeHass();
        server.values[FIELD_EXCLUSION_PATTERNS] = ["a", "b", "c", "d"];
        installServer(hass, server);
        const card = await renderCard(hass);

        patternRemoveButtonOf(card, 2).click();
        await settle(card);
        expect(patternRemoveButtonOf(card, 0).textContent?.trim()).toBe("×");
        expect(patternRemoveButtonOf(card, 0).getAttribute("aria-label")).toBe("Remove");
        expect(patternControlsOf(card).map((control) => control.value)).toEqual([
            "a",
            "b",
            "d",
        ]);

        buttonOf(card, "Save").click();
        await settle(card);

        expect(server.writes).toBe(1);
        expect(server.values[FIELD_EXCLUSION_PATTERNS]).toEqual(["a", "b", "d"]);
    });

    it("saves an empty list when every block is removed", async () => {
        const hass = createFakeHass();
        server.values[FIELD_EXCLUSION_PATTERNS] = ["a"];
        installServer(hass, server);
        const card = await renderCard(hass);

        patternRemoveButtonOf(card, 0).click();
        await settle(card);

        // The row keeps one empty block to type in, but the draft holds no
        // pattern: a save sends the empty list rather than dropping the key.
        expect(patternControlsOf(card).map((control) => control.value)).toEqual([""]);

        buttonOf(card, "Save").click();
        await settle(card);

        expect(server.writes).toBe(1);
        expect(server.batches[0]).toEqual({ [FIELD_EXCLUSION_PATTERNS]: [] });
        expect(server.values[FIELD_EXCLUSION_PATTERNS]).toEqual([]);
    });
});

describe("a change of the participants", () => {
    it("stops offering the threshold of a fan mode the patterns excluded", async () => {
        const hass = createFakeHass();
        installServer(hass, server);
        const card = await renderCard(hass);

        expect(controlsOf(card).map((control) => control.label)).toContain(
            thresholdLabel("on_high"),
        );

        // `on_high` stops participating: its threshold entity, and so its field, goes.
        buttonOf(card, "Add a pattern").click();
        await settle(card);
        patternControlsOf(card)[0]?.change("on_high");
        await settle(card);
        buttonOf(card, "Save").click();
        await settle(card);

        expect(server.writes).toBe(1);
        expect(server.values[FIELD_EXCLUSION_PATTERNS]).toEqual(["on_high"]);
        expect(`${THRESHOLD_PREFIX}on_high` in server.values).toBe(false);

        expect(controlsOf(card).map((control) => control.label)).not.toContain(
            thresholdLabel("on_high"),
        );
        expect(selectorOf(card, thresholdLabel("off")).value).toBe(0);
        expect(selectorOf(card, thresholdLabel("on_low")).value).toBe(0.5);
        // A mode that does not participate is gone, not shown as a threshold of zero.
        expect(textOf(card)).not.toContain(thresholdLabel("on_high"));
        expect(buttonOf(card, "Save").disabled).toBe(true);
    });
});

describe("the configuration scope", () => {
    it("is read-only on the central configuration and offers personalising the thermostat", async () => {
        const hass = createFakeHass();
        const scopeSwitches: Array<{ thermostat: unknown; scope: unknown }> = [];
        const centralServer: Server = {
            values: freshValues(),
            writes: 0,
            batches: [],
            missing: new Set(),
            scope: SCOPE_GLOBAL,
            canRevert: false,
            scopeSwitches,
        };
        installServer(hass, centralServer);
        const card = await renderCard(hass);

        expect(textOf(card)).toContain(
            "This thermostat uses the central configuration.",
        );
        expect(textOf(card)).toContain(
            "The fields are read-only while using the central configuration.",
        );
        for (const control of controlsOf(card)) {
            expect(control.disabled).toBe(true);
        }
        expect(buttonOf(card, "Add a pattern").disabled).toBe(true);
        expect(patternRemoveButtonOf(card, 0).disabled).toBe(true);
        expect(buttonOf(card, "Save").disabled).toBe(true);
        expect(buttonOf(card, "Discard").disabled).toBe(true);

        const enableButton = buttonOf(card, "Personalise this thermostat");
        expect(enableButton.disabled).toBe(false);

        enableButton.click();
        await settle(card);

        expect(scopeSwitches).toEqual([
            { thermostat: THERMOSTAT_ID, scope: SCOPE_DEDICATED },
        ]);
        expect(textOf(card)).toContain(
            "These settings come from a configuration dedicated to this thermostat.",
        );
        for (const control of controlsOf(card)) {
            expect(control.disabled).toBe(false);
        }
        expect(buttonOf(card, "Add a pattern").disabled).toBe(false);

        // Once personalised, edits can be saved normally.
        selectorOf(card, thresholdLabel("on_low")).change("0.8");
        await settle(card);
        expect(buttonOf(card, "Save").disabled).toBe(false);
        buttonOf(card, "Save").click();
        await settle(card);
        expect(centralServer.writes).toBe(1);
        expect(centralServer.values[`${THRESHOLD_PREFIX}on_low`]).toBe(0.8);
    });

    it("offers reverting to the central configuration only when another entry exists", async () => {
        const hass = createFakeHass();
        const scopeSwitches: Array<{ thermostat: unknown; scope: unknown }> = [];
        const singleServer: Server = {
            values: freshValues(),
            writes: 0,
            batches: [],
            missing: new Set(),
            scope: SCOPE_DEDICATED,
            canRevert: false,
            scopeSwitches,
        };
        installServer(hass, singleServer);
        const card = await renderCard(hass);

        const buttons = Array.from(card.shadowRoot?.querySelectorAll("button") ?? []).map(
            (button) => button.textContent?.trim(),
        );
        expect(buttons).not.toContain("Use the central configuration");

        // When another entry exists, the revert action is offered and switches back.
        singleServer.canRevert = true;
        card.thermostatId = "entry-2";
        await settle(card);

        const revertButton = buttonOf(card, "Use the central configuration");
        revertButton.click();
        await settle(card);

        expect(scopeSwitches).toEqual([
            { thermostat: THERMOSTAT_ID, scope: SCOPE_GLOBAL },
        ]);
        for (const control of controlsOf(card)) {
            expect(control.disabled).toBe(true);
        }
    });

    it("surfaces a translated error when switching scope fails", async () => {
        const hass = createFakeHass();
        hass.setWebSocketHandler((message) => {
            if (message["type"] === WS_GET_CONFIG) {
                return {
                    ...payloadOf(server),
                    scope: SCOPE_DEDICATED,
                    can_revert: true,
                };
            }
            if (message["type"] === WS_SET_SCOPE) {
                return Promise.reject({ code: "last_config_entry" });
            }
            throw new Error(`Unexpected message: ${String(message["type"])}`);
        });
        const card = await renderCard(hass);

        buttonOf(card, "Use the central configuration").click();
        await settle(card);

        expect(textOf(card)).toContain(
            "This is the only Auto Fan configuration entry and cannot be removed from here.",
        );
        expect(buttonOf(card, "Use the central configuration").disabled).toBe(false);
    });
});

