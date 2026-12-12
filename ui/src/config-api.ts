/**
 * The calls to the configuration API, and the shapes it answers with.
 *
 * Typing the answers here means a shape that changes in Python breaks the build
 * rather than a card at runtime. The commands carry no `scope`: this integration
 * has one configuration per thermostat, so a thermostat identifier is the whole
 * target and `null` asks for the only configured thermostat.
 */

import type { Hass } from "@vtherm/dashboard-sdk";

import { WS_GET_CONFIG, WS_SAVE_CONFIG, WS_SET_SCOPE } from "./keys.js";
import type { Scope } from "./keys.js";

export type { Scope };

/** One editable field, as the integration describes it. The card draws the bounds it is given. */
export interface FieldPayload {
    /** The key of the value, in `values`. */
    readonly key: string;
    /** The kind of the control, one of the `KIND_*` values. */
    readonly kind: string;
    /** The lowest accepted value, for a numeric field. */
    readonly min?: number;
    /** The highest accepted value, for a numeric field. */
    readonly max?: number;
    /** The step of the control, for a numeric field. */
    readonly step?: number;
    /** The unit shown next to the control. */
    readonly unit?: string;
    /** The accepted values, for a `select`. */
    readonly options?: readonly string[];
    /**
     * The domains an entity field accepts, for a `entity`.
     *
     * The shape is the `EntityFilter` of the SDK, so it is handed to
     * `selectorOf` unchanged: an absent key means every domain, and an empty
     * list means none.
     */
    readonly domains?: readonly string[];
}

/** The configuration in effect, with the description of its fields. */
export interface ConfigPayload {
    /** The target thermostat, or `null` when none is configured. */
    readonly thermostat: string | null;
    /** Whether a dedicated entry owns the settings or the central defaults apply. */
    readonly scope?: Scope;
    /** Whether removing the dedicated entry would leave the integration loaded. */
    readonly can_revert?: boolean;
    /** The identifier of the configuration entry of the target, or `null`. */
    readonly entry_id: string | null;
    /** The values in effect, by key. */
    readonly values: Readonly<Record<string, unknown>>;
    /** The editable fields, in the order the integration declares them. */
    readonly fields: readonly FieldPayload[];
}

/** The answer of a save: the values that were written, or the values in effect with the refusals. */
export interface SavePayload extends ConfigPayload {
    /** The refusal of each field. Empty when everything was written. */
    readonly errors: Readonly<Record<string, string>>;
    /** Whether the whole batch was written. */
    readonly saved: boolean;
}

/** Read the configuration in effect. */
export async function readConfig(
    hass: Hass,
    thermostat: string | null,
): Promise<ConfigPayload> {
    return hass.callWS<ConfigPayload>({
        type: WS_GET_CONFIG,
        thermostat,
    });
}

/**
 * Write a batch of settings.
 *
 * A refused batch answers rather than throwing, so the caller gets the values in
 * effect and the per-field codes and keeps what was typed; only a broken
 * connection rejects.
 */
export async function saveConfig(
    hass: Hass,
    thermostat: string | null,
    values: Readonly<Record<string, unknown>>,
): Promise<SavePayload> {
    return hass.callWS<SavePayload>({
        type: WS_SAVE_CONFIG,
        thermostat,
        values,
    });
}

/**
 * Switch a thermostat between the central defaults and a dedicated entry.
 *
 * The change takes effect immediately — it creates or removes a Home Assistant
 * config entry, so it is not part of the local draft.
 */
export async function setScope(
    hass: Hass,
    thermostat: string,
    scope: Scope,
): Promise<ConfigPayload> {
    return hass.callWS<ConfigPayload>({
        type: WS_SET_SCOPE,
        thermostat,
        scope,
    });
}

/**
 * The error code carried by a rejected call.
 *
 * Home Assistant answers a refused command with `code`, and a refusal raised by
 * the handler with `data.code`; both are read so the message shown is the
 * integration's rather than a generic one.
 */
export function errorCodeOf(error: unknown): string | undefined {
    if (typeof error !== "object" || error === null) {
        return undefined;
    }
    const direct = (error as { code?: unknown }).code;
    if (typeof direct === "string" && direct !== "") {
        return direct;
    }
    const data = (error as { data?: unknown }).data;
    if (typeof data === "object" && data !== null) {
        const nested = (data as { code?: unknown }).code;
        if (typeof nested === "string" && nested !== "") {
            return nested;
        }
    }
    return undefined;
}
