/**
 * Reading the published `auto_fan` section off the states Home Assistant
 * already holds.
 *
 * An auto fan thermostat is one whose `climate` carries the `auto_fan`
 * attribute, or, while the manager has published nothing yet, one whose device
 * holds an entity created by this integration. The first signal is the
 * documented discovery path of D2 and is also the data the widget displays, so
 * it costs nothing. The second keeps the card reachable in the window between
 * the config entry being set up and the thermostat's first write.
 *
 * Every function here is pure and synchronous: it reads `hass.states`,
 * `hass.devices` and `hass.entities`, and never calls the server, so a
 * visibility condition may use it. Nothing is invented: a missing threshold
 * stays `undefined` and is never read as `0`, and `0` keeps meaning "this
 * `fan_mode` does not participate".
 */

import { getEntryEntities } from "@vtherm/dashboard-sdk";
import type { Hass, HassState } from "@vtherm/dashboard-sdk";

import { ATTR_AUTO_FAN_SECTION, COMPONENT_DOMAIN } from "./keys.js";

/**
 * The decision the manager published, normalised for display.
 *
 * Every field is `undefined` when the manager has not produced it yet, which is
 * a different thing from `false` or `0`: a threshold that reads `undefined` was
 * never reported, while a threshold of `0` is reported as inactive.
 */
export interface AutoFanSection {
    /** Whether the feature is switched on. `undefined` while unknown. */
    readonly enabled: boolean | undefined;
    /** The current room temperature used by the last evaluation. */
    readonly currentTemperature: number | undefined;
    /** The target temperature used by the last evaluation. */
    readonly targetTemperature: number | undefined;
    /** The temperature gap the last evaluation measured. */
    readonly currentGap: number | undefined;
    /** The `fan_mode` the last evaluation selected, whatever was sent. */
    readonly selectedFanMode: string | undefined;
    /** The `fan_mode` the thermostat was actually sent. */
    readonly sentFanMode: string | undefined;
    /** The `fan_mode` the thermostat falls back to when no threshold is met. */
    readonly restMode: string | undefined;
    /** The threshold of each available `fan_mode`, in the order Python published them. */
    readonly thresholds: Readonly<Record<string, number | undefined>>;
    /** The hysteresis in effect, in the temperature unit of the thermostat. */
    readonly effectiveHysteresis: number | undefined;
    /** The minimum delay between changes in effect, in minutes. */
    readonly effectiveMinDelay: number | undefined;
    /** The `fan_mode` the minimum delay is currently holding back, if any. */
    readonly withheldFanMode: string | undefined;
    /** The seconds still to wait before the withheld change is sent, if any. */
    readonly withheldRemainingSeconds: number | undefined;
}

/** The state of an entity, or `undefined` when no such entity is known. */
export function stateOf(hass: Hass, entityId: string): HassState | undefined {
    return hass.states[entityId];
}

/**
 * The entities of a thermostat, or an empty answer when the registries are
 * absent.
 *
 * The SDK function is pure but reads two optional registries; wrapping it here
 * keeps every caller free of a `try` of its own.
 */
function entitiesOf(
    hass: Hass,
    thermostatId: string,
): ReturnType<typeof getEntryEntities> {
    try {
        return getEntryEntities(hass, thermostatId);
    } catch {
        return { deviceId: undefined, entities: [], climate: undefined, byKey: {} };
    }
}

/** The `climate` entity of a thermostat, or `undefined` when it has none. */
export function climateOf(hass: Hass, thermostatId: string): string | undefined {
    return entitiesOf(hass, thermostatId).climate;
}

/**
 * Whether the plugin created an entity for a thermostat.
 *
 * This is the registry fallback of D2: it needs no translation key, only the
 * `platform` the registry records, and it answers before the manager has
 * published anything.
 */
export function hasPluginEntities(hass: Hass, thermostatId: string): boolean {
    if (thermostatId === "") {
        return false;
    }
    return entitiesOf(hass, thermostatId).entities.some(
        (entity) => entity.platform === COMPONENT_DOMAIN,
    );
}

/** A published section, read off a bag of attributes, or `undefined` when it holds none. */
function sectionIn(
    attributes: Readonly<Record<string, unknown>> | undefined,
): Readonly<Record<string, unknown>> | undefined {
    const section = attributes?.[ATTR_AUTO_FAN_SECTION];
    if (typeof section !== "object" || section === null || Array.isArray(section)) {
        return undefined;
    }
    return section as Readonly<Record<string, unknown>>;
}

/**
 * The raw `auto_fan` attribute of a thermostat, or `undefined` when it has none.
 *
 * The `climate` the registry points at is read first. Any other entity of the
 * device is then tried, so a thermostat whose `climate` entity was renamed, or
 * whose section is published by a sibling entity, is still found.
 */
export function rawSectionOf(
    hass: Hass,
    thermostatId: string,
): Readonly<Record<string, unknown>> | undefined {
    const { entities, climate } = entitiesOf(hass, thermostatId);
    if (climate !== undefined) {
        const direct = sectionIn(hass.states[climate]?.attributes);
        if (direct !== undefined) {
            return direct;
        }
    }
    for (const entity of entities) {
        if (entity.entityId === climate) {
            continue;
        }
        const found = sectionIn(hass.states[entity.entityId]?.attributes);
        if (found !== undefined) {
            return found;
        }
    }
    return undefined;
}

/** A number read from a value, or `undefined` when it is not one. */
function numberOf(value: unknown): number | undefined {
    if (typeof value === "number" && Number.isFinite(value)) {
        return value;
    }
    if (typeof value === "string" && value.trim() !== "") {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : undefined;
    }
    return undefined;
}

/** A text read from a value, or `undefined` when it is not a non-empty one. */
function textOf(value: unknown): string | undefined {
    return typeof value === "string" && value !== "" ? value : undefined;
}

/** A boolean read from a value, or `undefined` when it is not one. */
function booleanOf(value: unknown): boolean | undefined {
    return typeof value === "boolean" ? value : undefined;
}

/**
 * The thresholds of a published section.
 *
 * A `fan_mode` mapped to `null` is one whose number entity has no value yet: it
 * is kept as `undefined` so the card can tell it from a threshold of `0`, which
 * means the mode does not participate.
 */
export function thresholdsOf(
    raw: Readonly<Record<string, unknown>> | undefined,
): Readonly<Record<string, number | undefined>> {
    const published = raw?.["thresholds"];
    if (typeof published !== "object" || published === null) {
        return {};
    }
    const thresholds: Record<string, number | undefined> = {};
    for (const [fanMode, value] of Object.entries(published)) {
        thresholds[fanMode] = numberOf(value);
    }
    return thresholds;
}

/**
 * The published section of a thermostat, normalised.
 *
 * @param hass - The Home Assistant state.
 * @param thermostatId - The identifier of the configuration entry of the thermostat.
 * @returns The section, or `undefined` when the thermostat publishes none.
 */
export function sectionOf(
    hass: Hass,
    thermostatId: string,
): AutoFanSection | undefined {
    const raw = rawSectionOf(hass, thermostatId);
    if (raw === undefined) {
        return undefined;
    }
    return {
        enabled: booleanOf(raw["enabled"]),
        currentTemperature: numberOf(raw["current_temperature"]),
        targetTemperature: numberOf(raw["target_temperature"]),
        currentGap: numberOf(raw["current_gap"]),
        selectedFanMode: textOf(raw["selected_fan_mode"]),
        sentFanMode: textOf(raw["sent_fan_mode"]),
        restMode: textOf(raw["rest_mode"]),
        thresholds: thresholdsOf(raw),
        effectiveHysteresis: numberOf(raw["effective_hysteresis"]),
        effectiveMinDelay: numberOf(raw["effective_min_delay"]),
        withheldFanMode: textOf(raw["withheld_fan_mode"]),
        withheldRemainingSeconds: numberOf(raw["withheld_remaining_seconds"]),
    };
}

/**
 * Whether a thermostat has the auto fan feature.
 *
 * The published attribute is the primary signal because it is the value the
 * widget shows. The registry is the fallback, used while the manager has not
 * written anything yet: a section whose values are all `null` is still a
 * section, so the presence of the key is what is tested, never its value.
 *
 * The display name and the `entity_id` are never consulted: a thermostat called
 * "Auto fan" that has no feature must stay invisible, and a rename must not
 * change what is offered.
 *
 * @param hass - The Home Assistant state.
 * @param thermostatId - The identifier of the configuration entry of the thermostat.
 */
export function isAutoFanThermostat(hass: Hass, thermostatId: string): boolean {
    if (thermostatId === "") {
        return false;
    }
    if (rawSectionOf(hass, thermostatId) !== undefined) {
        return true;
    }
    return hasPluginEntities(hass, thermostatId);
}

/** The name a thermostat is shown under: its device, then its climate, then its identifier. */
export function thermostatName(hass: Hass, thermostatId: string): string {
    const deviceId = entitiesOf(hass, thermostatId).deviceId;
    const deviceName =
        deviceId === undefined ? undefined : hass.devices?.[deviceId]?.name;
    if (typeof deviceName === "string" && deviceName !== "") {
        return deviceName;
    }
    const entityId = climateOf(hass, thermostatId);
    const friendly =
        entityId === undefined
            ? undefined
            : hass.states[entityId]?.attributes["friendly_name"];
    if (typeof friendly === "string" && friendly !== "") {
        return friendly;
    }
    return thermostatId;
}
