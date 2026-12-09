/**
 * The presence predicate of the plugin and the readers it is built on.
 *
 * The module reads the two registries and the states and never calls the
 * server, so every case below is a plain object: no component, no rendering.
 */

import { describe, expect, it } from "vitest";

import { createFakeHass } from "@vtherm/dashboard-sdk/testing";
import type { Hass, HassDeviceRegistryEntry, HassEntityRegistryEntry } from "@vtherm/dashboard-sdk";

import {
    climateOf,
    hasPluginEntities,
    isAutoFanThermostat,
    rawSectionOf,
    sectionOf,
    stateOf,
    thermostatName,
    thresholdsOf,
} from "../src/entities.js";
import { ATTR_AUTO_FAN_SECTION, COMPONENT_DOMAIN } from "../src/keys.js";

/** The device that Versatile Thermostat gives the configuration entry. */
const THERMOSTAT_DEVICE: HassDeviceRegistryEntry = {
    id: "device-1",
    identifiers: [["versatile_thermostat", "entry-1"]],
    name: "Living room",
};

/** The climate of that thermostat. */
const CLIMATE: HassEntityRegistryEntry = {
    entity_id: "climate.living_room",
    platform: "versatile_thermostat",
    device_id: "device-1",
};

/** A number entity created by this integration, on the same device. */
const THRESHOLD_ENTITY: HassEntityRegistryEntry = {
    entity_id: "number.living_room_auto_fan_low",
    platform: COMPONENT_DOMAIN,
    device_id: "device-1",
};

/** A decision the manager has published. */
const PUBLISHED = {
    enabled: true,
    current_gap: 1.5,
    selected_fan_mode: "high",
    sent_fan_mode: "high",
    rest_mode: "low",
    thresholds: { low: 0, medium: 1.0, high: 2.0 },
};

/** A `hass` holding only what the module reads. */
function hassWith(parts: Partial<Hass>): Hass {
    return { language: "en", states: {}, ...parts } as unknown as Hass;
}

/** The registries of a thermostat whose device is known, with the entities given. */
function registriesOf(...entities: HassEntityRegistryEntry[]): Partial<Hass> {
    const registry: Record<string, HassEntityRegistryEntry> = {};
    for (const entity of entities) {
        registry[entity.entity_id] = entity;
    }
    return {
        devices: { [THERMOSTAT_DEVICE.id]: THERMOSTAT_DEVICE },
        entities: registry,
    };
}

describe("isAutoFanThermostat", () => {
    it("recognises a thermostat that publishes the section", () => {
        const hass = hassWith({
            ...registriesOf(CLIMATE),
            states: {
                [CLIMATE.entity_id]: {
                    state: "heat",
                    attributes: { [ATTR_AUTO_FAN_SECTION]: PUBLISHED },
                },
            },
        });

        expect(isAutoFanThermostat(hass, "entry-1")).toBe(true);
    });

    it("rejects a thermostat that publishes nothing and holds no entity of the plugin", () => {
        const hass = hassWith({
            ...registriesOf(CLIMATE),
            states: {
                [CLIMATE.entity_id]: { state: "heat", attributes: {} },
            },
        });

        expect(isAutoFanThermostat(hass, "entry-1")).toBe(false);
    });

    it("recognises a thermostat before the first evaluation, from the registry platform", () => {
        const hass = hassWith({
            ...registriesOf(CLIMATE, THRESHOLD_ENTITY),
            states: {
                [CLIMATE.entity_id]: { state: "heat", attributes: {} },
            },
        });

        expect(hasPluginEntities(hass, "entry-1")).toBe(true);
        expect(isAutoFanThermostat(hass, "entry-1")).toBe(true);
    });

    it("keeps a thermostat whose section is not published yet, with every value unknown", () => {
        const hass = hassWith({
            ...registriesOf(CLIMATE),
            states: {
                [CLIMATE.entity_id]: {
                    state: "heat",
                    attributes: {
                        [ATTR_AUTO_FAN_SECTION]: {
                            enabled: null,
                            current_gap: null,
                            selected_fan_mode: null,
                            sent_fan_mode: null,
                            rest_mode: null,
                            thresholds: { low: null },
                        },
                    },
                },
            },
        });

        const section = sectionOf(hass, "entry-1");

        expect(isAutoFanThermostat(hass, "entry-1")).toBe(true);
        expect(section).toBeDefined();
        expect(section?.enabled).toBeUndefined();
        expect(section?.currentGap).toBeUndefined();
        expect(section?.restMode).toBeUndefined();
        expect(section?.thresholds["low"]).toBeUndefined();
    });

    it("never matches on a display name or an entity id that mentions auto", () => {
        const named: HassDeviceRegistryEntry = {
            id: "device-2",
            identifiers: [["versatile_thermostat", "entry-2"]],
            name: "Auto fan",
        };
        const misnamedClimate: HassEntityRegistryEntry = {
            entity_id: "climate.auto_fan",
            platform: "versatile_thermostat",
            device_id: "device-2",
        };
        const hass = hassWith({
            devices: { [named.id]: named },
            entities: { [misnamedClimate.entity_id]: misnamedClimate },
            states: {
                [misnamedClimate.entity_id]: {
                    state: "heat",
                    attributes: { friendly_name: "Auto fan" },
                },
            },
        });

        expect(isAutoFanThermostat(hass, "entry-2")).toBe(false);
        expect(thermostatName(hass, "entry-2")).toBe("Auto fan");
    });

    it("rejects an empty identifier and an unknown entry without reading anything", () => {
        const hass = hassWith({});

        expect(isAutoFanThermostat(hass, "")).toBe(false);
        expect(isAutoFanThermostat(hass, "entry-unknown")).toBe(false);
    });

    it("survives a Home Assistant that gives no registry at all", () => {
        const hass = hassWith({});

        expect(hasPluginEntities(hass, "entry-1")).toBe(false);
        expect(climateOf(hass, "entry-1")).toBeUndefined();
        expect(rawSectionOf(hass, "entry-1")).toBeUndefined();
        expect(thermostatName(hass, "entry-1")).toBe("entry-1");
    });
});

describe("rawSectionOf", () => {
    it("reads the section of the climate the registry points at", () => {
        const hass = hassWith({
            ...registriesOf(CLIMATE, THRESHOLD_ENTITY),
            states: {
                [CLIMATE.entity_id]: {
                    state: "heat",
                    attributes: { [ATTR_AUTO_FAN_SECTION]: PUBLISHED },
                },
            },
        });

        expect(rawSectionOf(hass, "entry-1")).toEqual(PUBLISHED);
    });

    it("finds the section on another entity of the device when the climate carries none", () => {
        const hass = hassWith({
            ...registriesOf(CLIMATE, THRESHOLD_ENTITY),
            states: {
                [CLIMATE.entity_id]: { state: "heat", attributes: {} },
                [THRESHOLD_ENTITY.entity_id]: {
                    state: "1.0",
                    attributes: { [ATTR_AUTO_FAN_SECTION]: PUBLISHED },
                },
            },
        });

        expect(rawSectionOf(hass, "entry-1")).toEqual(PUBLISHED);
        expect(sectionOf(hass, "entry-1")?.selectedFanMode).toBe("high");
    });

    it("ignores a section that is not an object", () => {
        const hass = hassWith({
            ...registriesOf(CLIMATE),
            states: {
                [CLIMATE.entity_id]: {
                    state: "heat",
                    attributes: { [ATTR_AUTO_FAN_SECTION]: "high" },
                },
            },
        });

        expect(rawSectionOf(hass, "entry-1")).toBeUndefined();
    });
});

describe("sectionOf", () => {
    it("normalises every value and keeps the thresholds apart", () => {
        const hass = hassWith({
            ...registriesOf(CLIMATE),
            states: {
                [CLIMATE.entity_id]: {
                    state: "heat",
                    attributes: { [ATTR_AUTO_FAN_SECTION]: PUBLISHED },
                },
            },
        });

        expect(sectionOf(hass, "entry-1")).toEqual({
            enabled: true,
            currentGap: 1.5,
            selectedFanMode: "high",
            sentFanMode: "high",
            restMode: "low",
            thresholds: { low: 0, medium: 1.0, high: 2.0 },
        });
    });

    it("distinguishes an inactive threshold from an unreported one", () => {
        const hass = hassWith({
            ...registriesOf(CLIMATE),
            states: {
                [CLIMATE.entity_id]: {
                    state: "heat",
                    attributes: {
                        [ATTR_AUTO_FAN_SECTION]: {
                            enabled: false,
                            thresholds: { low: 0, medium: null },
                        },
                    },
                },
            },
        });

        const section = sectionOf(hass, "entry-1");

        expect(section?.enabled).toBe(false);
        expect(section?.thresholds["low"]).toBe(0);
        expect(section?.thresholds["medium"]).toBeUndefined();
    });

    it("is undefined for a thermostat that publishes nothing", () => {
        const hass = hassWith(registriesOf(CLIMATE));

        expect(sectionOf(hass, "entry-1")).toBeUndefined();
    });

    it("reads the two settings and the withheld change", () => {
        const hass = hassWith({
            ...registriesOf(CLIMATE),
            states: {
                [CLIMATE.entity_id]: {
                    state: "heat",
                    attributes: {
                        [ATTR_AUTO_FAN_SECTION]: {
                            enabled: true,
                            effective_hysteresis: 0.2,
                            effective_min_delay: 5,
                            withheld_fan_mode: "high",
                            withheld_remaining_seconds: 137,
                        },
                    },
                },
            },
        });

        const section = sectionOf(hass, "entry-1");

        expect(section?.effectiveHysteresis).toBe(0.2);
        expect(section?.effectiveMinDelay).toBe(5);
        expect(section?.withheldFanMode).toBe("high");
        expect(section?.withheldRemainingSeconds).toBe(137);
    });

    it("leaves the two settings and the withheld change undefined when not published", () => {
        const hass = hassWith({
            ...registriesOf(CLIMATE),
            states: {
                [CLIMATE.entity_id]: {
                    state: "heat",
                    attributes: {
                        [ATTR_AUTO_FAN_SECTION]: {
                            enabled: true,
                            effective_hysteresis: null,
                            effective_min_delay: null,
                            withheld_fan_mode: null,
                            withheld_remaining_seconds: null,
                        },
                    },
                },
            },
        });

        const section = sectionOf(hass, "entry-1");

        expect(section?.effectiveHysteresis).toBeUndefined();
        expect(section?.effectiveMinDelay).toBeUndefined();
        expect(section?.withheldFanMode).toBeUndefined();
        expect(section?.withheldRemainingSeconds).toBeUndefined();
    });

    it("keeps a zero hysteresis and a zero remaining wait, which are values", () => {
        const hass = hassWith({
            ...registriesOf(CLIMATE),
            states: {
                [CLIMATE.entity_id]: {
                    state: "heat",
                    attributes: {
                        [ATTR_AUTO_FAN_SECTION]: {
                            effective_hysteresis: 0,
                            effective_min_delay: 0,
                            withheld_remaining_seconds: 0,
                        },
                    },
                },
            },
        });

        const section = sectionOf(hass, "entry-1");

        expect(section?.effectiveHysteresis).toBe(0);
        expect(section?.effectiveMinDelay).toBe(0);
        expect(section?.withheldRemainingSeconds).toBe(0);
    });
});

describe("thresholdsOf", () => {
    it("drops a value that is not a number instead of reading it as zero", () => {
        expect(
            thresholdsOf({ thresholds: { low: "unknown", medium: 0, high: null } }),
        ).toEqual({
            low: undefined,
            medium: 0,
            high: undefined,
        });
    });

    it("reads a numeric string as its number, as Home Assistant stores an attribute", () => {
        expect(thresholdsOf({ thresholds: { low: "0.5" } })).toEqual({ low: 0.5 });
    });

    it("answers an empty record when nothing was published", () => {
        expect(thresholdsOf(undefined)).toEqual({});
        expect(thresholdsOf({})).toEqual({});
        expect(thresholdsOf({ thresholds: "low" })).toEqual({});
    });
});

describe("stateOf and thermostatName", () => {
    it("reads the state of a known entity and nothing for an unknown one", () => {
        const hass = createFakeHass();
        hass.setState("climate.living_room", "heat", { friendly_name: "Living room" });

        expect(stateOf(hass, "climate.living_room")?.state).toBe("heat");
        expect(stateOf(hass, "climate.unknown")).toBeUndefined();
    });

    it("prefers the device name, then the friendly name, then the identifier", () => {
        const hass = hassWith({
            ...registriesOf(CLIMATE),
            states: {
                [CLIMATE.entity_id]: {
                    state: "heat",
                    attributes: { friendly_name: "Living room thermostat" },
                },
            },
        });
        expect(thermostatName(hass, "entry-1")).toBe("Living room");

        const named = hassWith({
            devices: { [THERMOSTAT_DEVICE.id]: { ...THERMOSTAT_DEVICE, name: null } },
            entities: { [CLIMATE.entity_id]: CLIMATE },
            states: {
                [CLIMATE.entity_id]: {
                    state: "heat",
                    attributes: { friendly_name: "Living room thermostat" },
                },
            },
        });

        expect(thermostatName(named, "entry-1")).toBe("Living room thermostat");
    });
});
