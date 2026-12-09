/**
 * The registration of the plugin, as the dashboard validates and places it.
 *
 * The entry point is imported for real: its side effect is the registration, and
 * the fake dashboard applies the same rules as the real one. A contribution whose
 * identifier does not start with the plugin's name, a hook the engine refuses, or
 * a translation key the catalog does not define therefore fails here, before the
 * bundle is published.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    CORE_MENU_GROUPS,
    languageChain,
    normalizeLanguage,
} from "@vtherm/dashboard-sdk";
import {
    assertCompleteTranslations,
    createFakeHost,
    defineHaControlMocks,
    findTranslationProblems,
} from "@vtherm/dashboard-sdk/testing";
import type { FakeHost } from "@vtherm/dashboard-sdk/testing";

import { ATTR_AUTO_FAN_SECTION, COMPONENT_DOMAIN, PLUGIN_ID } from "../src/keys.js";
import { en, fr, translations } from "../src/translations.js";

/** The identifier of a thermostat configuration entry, as the dashboard gives it. */
const THERMOSTAT_ID = "entry-1";

/** A `fan` device on the thermostat, and its climate. */
function registerAutoFanThermostat(host: FakeHost, withSection = true): void {
    const hass = host.hass;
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
    hass.setState("climate.living_room", "heat", {
        [ATTR_AUTO_FAN_SECTION]: {
            enabled: true,
            current_gap: 1.5,
            selected_fan_mode: "high",
            sent_fan_mode: "high",
            rest_mode: "low",
            thresholds: { low: 0, medium: 1.0, high: 2.0 },
        },
    });
    if (!withSection) {
        hass.setState("climate.living_room", "heat", {});
    }
}

/** The context the dashboard gives the contributions of a thermostat. */
function thermostatContext(host: FakeHost, thermostatId = THERMOSTAT_ID) {
    return {
        hass: host.hass,
        thermostatId,
        thermostatType: "over_climate" as const,
        values: {},
        centralValues: {},
    };
}

let host: FakeHost;

beforeEach(async () => {
    defineHaControlMocks();
    host = createFakeHost({ knownPlugins: [PLUGIN_ID] });
    host.install();
    // A fresh module registry, so the entry point registers into this host rather
    // than into the one of a previous test.
    vi.resetModules();
    await import("../src/main.js");
});

afterEach(() => {
    host.uninstall();
    document.body.replaceChildren();
});

describe("the identifiers of the plugin", () => {
    it("uses the plugin identifier that Python registers", () => {
        // `UI_PLUGIN_ID` in `const.py`, and the directory the dashboard reads the
        // bundle from. A mismatch makes the dashboard refuse the registration.
        expect(PLUGIN_ID).toBe("auto_fan");
        expect(COMPONENT_DOMAIN).toBe("vtherm_auto_fan_extended");
        expect(ATTR_AUTO_FAN_SECTION).toBe("auto_fan");
    });

    it("registers without an issue and with the identifier Python knows", () => {
        expect(host.issues()).toEqual([]);
        expect(host.resolved("thermostat_widget")).toHaveLength(1);
        expect(host.resolved("thermostat_config")).toHaveLength(1);
        expect(host.resolved("global_widget")).toHaveLength(0);
        expect(host.resolved("global_page")).toHaveLength(0);
    });

    it("prefixes every contribution identifier with the plugin identifier", () => {
        for (const hook of ["thermostat_widget", "thermostat_config"] as const) {
            for (const entry of host.resolved(hook)) {
                expect(entry.id.startsWith(`${PLUGIN_ID}.`)).toBe(true);
            }
        }
    });
});

describe("the contributions of the plugin", () => {
    it("titles the configuration entry with a key the catalog defines", () => {
        const [section] = host.resolved("thermostat_config");
        // `resolved` erases the hook-specific type, so the entry is narrowed here.
        const title = (section as unknown as { contribution: { title?: string } }).contribution
            .title;

        expect(title).toBe("contribution.card.title");
        expect(Object.keys(en)).toContain(String(title));
    });

    it("places the configuration entry in the features group of the thermostat menu", () => {
        const [section] = host.resolved("thermostat_config");
        const contribution = (
            section as unknown as { contribution: { group?: string; icon?: string } }
        ).contribution;

        expect(contribution.group).toBe(CORE_MENU_GROUPS.features);
        expect(contribution.icon).toBe("mdi:fan-auto");
    });

    it("has the card draw its own save actions, so no dashboard footer is expected", () => {
        const [section] = host.resolved("thermostat_config");
        const contribution = (
            section as unknown as { contribution: { save_actions?: string } }
        ).contribution;

        // `component` is what tells the dashboard to draw no save bar: the card
        // writes through the integration's own WebSocket API.
        expect(contribution.save_actions).toBe("component");
    });

    it("gives the widget one column, since it shows two short tables", () => {
        const [widget] = host.resolved("thermostat_widget");

        expect(widget?.size?.columns).toBe(1);
    });
});

describe("the visibility of the contributions", () => {
    it("shows both contributions for a thermostat that publishes the section", () => {
        registerAutoFanThermostat(host);
        const widgets = host.resolved("thermostat_widget");
        const sections = host.resolved("thermostat_config");
        const context = thermostatContext(host);

        expect(host.visible(widgets, context)).toHaveLength(1);
        expect(host.visible(sections, context)).toHaveLength(1);
    });

    it("shows nothing for a thermostat that does not have the feature", () => {
        registerAutoFanThermostat(host, false);
        const widgets = host.resolved("thermostat_widget");
        const sections = host.resolved("thermostat_config");
        const context = thermostatContext(host);

        expect(host.visible(widgets, context)).toHaveLength(0);
        expect(host.visible(sections, context)).toHaveLength(0);
    });

    it("shows nothing for a thermostat the dashboard does not know", () => {
        registerAutoFanThermostat(host);
        const widgets = host.resolved("thermostat_widget");
        const sections = host.resolved("thermostat_config");
        const context = thermostatContext(host, "entry-unknown");

        expect(host.visible(widgets, context)).toHaveLength(0);
        expect(host.visible(sections, context)).toHaveLength(0);
    });

    it("records no issue when the condition runs", () => {
        registerAutoFanThermostat(host);
        host.visible(host.resolved("thermostat_widget"), thermostatContext(host));

        expect(host.issues()).toEqual([]);
    });
});

describe("the translations of the plugin", () => {
    it("declares French as complete", async () => {
        await assertCompleteTranslations(translations, ["fr"]);
        expect(await findTranslationProblems(translations, ["fr"])).toEqual([]);
    });

    it("translates into the language of the dashboard and back to English", async () => {
        await translations.setLanguage("fr");
        expect(translations.t("contribution.card.title")).toBe(fr["contribution.card.title"]);
        expect(translations.t("widget.selected")).toBe(fr["widget.selected"]);
        expect(translations.language).toBe("fr");

        await translations.setLanguage("en");
        expect(translations.t("contribution.card.title")).toBe(en["contribution.card.title"]);
    });

    it("falls back to English for a language it has no catalog for", async () => {
        // The chain of an unsupported language ends on English: no dotted key is
        // ever shown, and no catalog has to be loaded.
        expect(languageChain("pt-BR")).toEqual(["pt-br", "pt", "en"]);
        expect(normalizeLanguage("pt_BR")).toBe("pt-br");

        await translations.setLanguage("pt-BR");
        expect(translations.t("contribution.card.title")).toBe(en["contribution.card.title"]);
    });

    it("resolves a regional French through its base language", async () => {
        await translations.setLanguage("fr-CA");
        expect(translations.t("contribution.card.title")).toBe(fr["contribution.card.title"]);
    });

    it("keeps the key when nothing defines it, and reports the key that is missing", async () => {
        await translations.setLanguage("en");
        const before = translations.warnings.length;
        // A key that is written nowhere: the dashboard shows it raw rather than a
        // blank, and the warning names it.
        expect(translations.resolve("en", "no.such.key")).toBe("no.such.key");
        expect(translations.warnings.length).toBeGreaterThan(before);
        expect(translations.warnings.at(-1)).toMatchObject({
            code: "missing_key",
            key: "no.such.key",
        });
    });
});
