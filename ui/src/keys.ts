/**
 * The names that the plugin publishes and reads, on both sides of the wire.
 *
 * They are deliberately few and literal: every one of them is also written in
 * Python, in `const.py`, and a mismatch would silently hide the feature from the
 * dashboard instead of failing loudly. A test asserts that the identifier and
 * the attribute below are the values Python declares.
 *
 * The table of editable fields is *not* repeated here. The integration sends it
 * with every read, bounds included, so a change of a bound reaches the card
 * without rebuilding the bundle. This module only says how to group the keys it
 * receives and which heading to draw above them.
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

/** The kinds the plugin serves for an editable field, as in the `const.KIND_*` values. */
export const KIND_NUMBER = "number";
export const KIND_SELECT = "select";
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

/** The group a field belongs to: thresholds stand apart from the feature's own settings. */
export const GROUP_THRESHOLDS = "group.thresholds";
export const GROUP_GENERAL = "group.general";

/** The group a field key is drawn under. */
export function groupOf(key: string): string {
    return isThresholdKey(key) ? GROUP_THRESHOLDS : GROUP_GENERAL;
}

/** The heading drawn above each group, in the order the card draws them. */
export const GROUP_TITLES: Readonly<Record<string, MessageKey>> = {
    [GROUP_THRESHOLDS]: "config.group.thresholds",
    [GROUP_GENERAL]: "config.group.general",
};
