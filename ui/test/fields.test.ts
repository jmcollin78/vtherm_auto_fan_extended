/**
 * Turning a served field into the definition the SDK draws.
 *
 * The definitions are pure data: no DOM, no rendering. What matters here is the
 * one thing the card cannot invent — the filter of an entity field. The
 * integration says which domains it accepts, and the picker must be narrowed to
 * them; a definition that dropped the filter would offer every entity of the
 * house, and the integration would then refuse the choice it had let the user
 * make.
 */

import { describe, expect, it } from "vitest";

import type { FieldPayload } from "../src/config-api.js";
import { definitionOf, selectorFor } from "../src/fields.js";
import { FIELD_FAN_MODE_SELECT_ENTITY, KIND_ENTITY } from "../src/keys.js";

/** The entity field the integration serves for the fan modes, as served. */
const SELECT_FIELD: FieldPayload = {
    key: FIELD_FAN_MODE_SELECT_ENTITY,
    kind: KIND_ENTITY,
    domains: ["select"],
};

describe("the definition of a field", () => {
    it("draws an entity field as an entity and keeps the served domains", () => {
        expect(definitionOf(SELECT_FIELD)).toEqual({
            type: "entity",
            key: FIELD_FAN_MODE_SELECT_ENTITY,
            domains: ["select"],
        });
    });

    it("narrows the picker to the served domains", () => {
        // The filter is what the SDK hands to `ha-selector`: without it the
        // picker would accept a climate or a sensor, which the integration
        // refuses when the batch is saved.
        expect(selectorFor(SELECT_FIELD)).toEqual({
            entity: { filter: [{ domain: ["select"] }] },
        });
    });

    it("omits the filter when the served field declares no domain", () => {
        // An absent `domains` is not an empty one: the SDK reads the absent key
        // as no limit, so the definition must not carry `domains: []`.
        const definition = definitionOf({
            key: "some_entity",
            kind: KIND_ENTITY,
        });
        expect(definition).toEqual({ type: "entity", key: "some_entity" });
    });
});
