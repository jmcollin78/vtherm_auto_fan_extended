/**
 * Turning the fields the integration serves into the field definitions the SDK
 * draws, and then into the `ha-selector` of Home Assistant.
 *
 * The bounds are never restated here: they come with every read, so a bound
 * changed in `const.py` reaches the card without the bundle being rebuilt. A
 * kind this bundle does not know is drawn as a text field rather than dropped,
 * because a field that is not drawn is a field the user cannot set.
 */

import { selectorOf } from "@vtherm/dashboard-sdk";
import type { FieldDefinition, HaSelector } from "@vtherm/dashboard-sdk";

import type { FieldPayload } from "./config-api.js";
import {
    KIND_BOOLEAN,
    KIND_ENTITY,
    KIND_NUMBER,
    KIND_SELECT,
    KIND_TEXT_LIST,
} from "./keys.js";

/** The definition of a field, ready for `selectorOf`. */
export function definitionOf(field: FieldPayload): FieldDefinition {
    switch (field.kind) {
        case KIND_NUMBER:
            return {
                type: "number",
                key: field.key,
                // `exactOptionalPropertyTypes` forbids writing `min: undefined`,
                // so each optional bound is spread only when it is known.
                ...(field.min === undefined ? {} : { min: field.min }),
                ...(field.max === undefined ? {} : { max: field.max }),
                ...(field.step === undefined ? {} : { step: field.step }),
                ...(field.unit === undefined ? {} : { unit: field.unit }),
            };
        case KIND_BOOLEAN:
            return { type: "boolean", key: field.key };
        case KIND_TEXT_LIST:
            return { type: "text_list", key: field.key };
        case KIND_SELECT:
            return { type: "select", key: field.key, options: optionsOf(field) };
        case KIND_ENTITY:
            // The filter is the only thing an entity field carries, and its
            // absence would open the picker to every domain of the house.
            return {
                type: "entity",
                key: field.key,
                ...(field.domains === undefined ? {} : { domains: field.domains }),
            };
        default:
            return { type: "text", key: field.key };
    }
}

/** The options of a `select`, labelled from the values the integration serves. */
export function optionsOf(field: FieldPayload): readonly { value: string; label: string }[] {
    return (field.options ?? []).map((value) => ({ value, label: value }));
}

/** The `ha-selector` configuration of a field. */
export function selectorFor(field: FieldPayload): HaSelector {
    return selectorOf(definitionOf(field));
}
