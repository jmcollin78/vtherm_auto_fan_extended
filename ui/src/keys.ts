/**
 * The names that the plugin publishes and reads, on both sides of the wire.
 *
 * They are deliberately few and literal: every one of them is also written in
 * Python, in `const.py`, and a mismatch would silently hide the feature from the
 * dashboard instead of failing loudly. The parity test asserts the identifier
 * and the attribute below, plus the domain of the component: those three are
 * the only ones it covers, so the rest of this module is guarded by review and
 * by the card tests, not by a comparison with Python.
 *
 * The table of editable fields is *not* repeated here. The integration sends it
 * with every read, bounds included, so a change of a bound reaches the card
 * without rebuilding the bundle. This module only says how to group the keys it
 * receives and which heading or title to draw above them.
 */

import type { MessageKey } from "./translations.js";

/** The identifier the plugin is declared and rendered under, as in `const.UI_PLUGIN_ID`. */
export const PLUGIN_ID = "auto_fan";

/** The domain of the component, as in `const.DOMAIN`. */
export const COMPONENT_DOMAIN = "vtherm_auto_fan_extended";

/** The top-level attribute of the climate that carries the published section. */
export const ATTR_AUTO_FAN_SECTION = "auto_fan";

/** The prefix of the key of a threshold field, as in `const.FIELD_THRESHOLD_PREFIX`. */
export const THRESHOLD_PREFIX = "threshold.";

/** The key of the enabled flag, as in `const.FIELD_ENABLED`. */
export const FIELD_ENABLED = "enabled";

/** The key of the rest mode, as in `const.FIELD_REST_MODE`. */
export const FIELD_REST_MODE = "rest_mode";

/** The key of the exclusion patterns, as in `const.FIELD_EXCLUSION_PATTERNS`. */
export const FIELD_EXCLUSION_PATTERNS = "exclusion_patterns";

/** The key of the `select` that carries the fan modes, as in `const.FIELD_FAN_MODE_SELECT_ENTITY`. */
export const FIELD_FAN_MODE_SELECT_ENTITY = "fan_mode_select_entity";

/** The key of the release hysteresis, as in `const.FIELD_HYSTERESIS`. */
export const FIELD_HYSTERESIS = "hysteresis";

/** The key of the minimum delay between changes, as in `const.FIELD_MIN_DELAY`. */
export const FIELD_MIN_DELAY = "min_delay";

/** The kinds the plugin serves for an editable field, as in the `const.KIND_*` values. */
export const KIND_NUMBER = "number";
export const KIND_SELECT = "select";
export const KIND_ENTITY = "entity";
export const KIND_BOOLEAN = "boolean";
export const KIND_TEXT_LIST = "text_list";

/** The WebSocket commands, as in `const.WS_GET_CONFIG` and `const.WS_SAVE_CONFIG`. */
export const WS_GET_CONFIG = `${COMPONENT_DOMAIN}/config/get`;
export const WS_SAVE_CONFIG = `${COMPONENT_DOMAIN}/config/save`;

/** Whether a field key is a per-`fan_mode` threshold. */
export function isThresholdKey(key: string): boolean {
    return key.startsWith(THRESHOLD_PREFIX);
}

/** The `fan_mode` a threshold key belongs to. */
export function thresholdFanMode(key: string): string {
    return isThresholdKey(key) ? key.slice(THRESHOLD_PREFIX.length) : key;
}

/**
 * The groups a field is drawn under.
 *
 * They say what a key *is*, which is what decides where a user looks for it: the
 * thresholds tune each `fan_mode`, the state of the feature is held by two
 * entities of the thermostat, the rest is the configuration the integration
 * stores for itself, and the exclusion patterns are the only setting that is a
 * list and is therefore drawn on a row of its own rather than in the columns of
 * the settings row.
 */
export const GROUP_THRESHOLDS = "group.thresholds";
export const GROUP_CONTROL = "group.control";
export const GROUP_GENERAL = "group.general";
export const GROUP_EXCLUSIONS = "group.exclusions";

/** The keys that are the state of the feature, held by its own entities. */
const CONTROL_KEYS: ReadonlySet<string> = new Set([FIELD_ENABLED, FIELD_REST_MODE]);

/**
 * The keys drawn as a list of blocks rather than as one control in a column.
 *
 * The exclusion patterns are a list, and the control that edits a list is as
 * tall and as wide as the list it holds: drawn in a column of the settings grid
 * it would swallow that column. A group of their own gives them the full width
 * and keeps the one-line settings on a row that does not move when a pattern is
 * added.
 */
const LIST_KEYS: ReadonlySet<string> = new Set([FIELD_EXCLUSION_PATTERNS]);

/** The group a field key is drawn under. */
export function groupOf(key: string): string {
    if (isThresholdKey(key)) {
        return GROUP_THRESHOLDS;
    }
    if (CONTROL_KEYS.has(key)) {
        return GROUP_CONTROL;
    }
    return LIST_KEYS.has(key) ? GROUP_EXCLUSIONS : GROUP_GENERAL;
}

/**
 * The rank of a field inside its group, for the groups whose order is not the
 * order the integration serves.
 *
 * The integration writes the rest mode before the switch, but the switch is the
 * one a user looks for first: it says whether the rest of the card has any
 * effect. A rank keeps that order out of the transport.
 */
const FIELD_RANKS: Readonly<Record<string, number>> = {
    [FIELD_ENABLED]: 0,
    [FIELD_REST_MODE]: 1,
};

/** The rank of a field key inside its group; ties keep the served order. */
export function rankOf(key: string): number {
    return FIELD_RANKS[key] ?? 0;
}

/**
 * The heading drawn above each group, in the order the card draws them.
 *
 * A group with no entry is drawn without a heading. `GROUP_EXCLUSIONS` is left
 * out on purpose: it holds a single setting whose own label names it, and a
 * heading over one row would read as a section of its own.
 */
export const GROUP_TITLES: Readonly<Record<string, MessageKey>> = {
    [GROUP_CONTROL]: "config.group.control",
    [GROUP_THRESHOLDS]: "config.group.thresholds",
    [GROUP_GENERAL]: "config.group.general",
};

/**
 * The title drawn above the control of each one-line setting.
 *
 * The settings row mixes two selector kinds, and Home Assistant does not put
 * their labels at the same place: an entity picker draws its label *above* the
 * picker, while a box-mode number forwards its label to the input inside the box.
 * The cells of the row start at the same top edge, so the boxes of a mixed row
 * would begin one label height apart. Drawing a title above every one of them
 * gives the cells the same leading line and lines the inputs up.
 *
 * The titles reuse the labels of the fields rather than new keys: they name the
 * same setting, and a second wording would only be a second thing to translate.
 * The card still passes `.label` to the control, so the accessible name of each
 * input is unchanged.
 *
 * A field with no entry is drawn without a title, which is what the thresholds,
 * the switch, the rest mode and the exclusion patterns get: they are grouped on
 * their own and do not share a row with a control of another kind.
 */
export const FIELD_TITLES: Readonly<Record<string, MessageKey>> = {
    [FIELD_FAN_MODE_SELECT_ENTITY]: "config.field.fan_mode_select_entity",
    [FIELD_HYSTERESIS]: "config.field.hysteresis",
    [FIELD_MIN_DELAY]: "config.field.min_delay",
};

/** The title to draw above a field's control, or `undefined` when it has none. */
export function titleOf(key: string): MessageKey | undefined {
    return FIELD_TITLES[key];
}
