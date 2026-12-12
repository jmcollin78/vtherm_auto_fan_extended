/**
 * The grouping of the served field keys.
 *
 * The card no longer decides where a field is drawn: it asks `groupOf` for the
 * group and groups the fields it receives. These tests pin that mapping, which is
 * why a key that changes group moves on the card without a line of renderer code.
 */

import { describe, expect, it } from "vitest";

import {
    FIELD_ENABLED,
    FIELD_EXCLUSION_PATTERNS,
    FIELD_FAN_MODE_SELECT_ENTITY,
    FIELD_HYSTERESIS,
    FIELD_MIN_DELAY,
    FIELD_REST_MODE,
    GROUP_CONTROL,
    GROUP_EXCLUSIONS,
    GROUP_GENERAL,
    GROUP_THRESHOLDS,
    GROUP_TITLES,
    THRESHOLD_PREFIX,
    groupOf,
    isThresholdKey,
    rankOf,
    thresholdFanMode,
} from "../src/keys.js";

describe("the group of a field", () => {
    it("keeps a threshold in the thresholds group", () => {
        expect(groupOf(`${THRESHOLD_PREFIX}on_low`)).toBe(GROUP_THRESHOLDS);
        expect(isThresholdKey(`${THRESHOLD_PREFIX}on_low`)).toBe(true);
        expect(thresholdFanMode(`${THRESHOLD_PREFIX}on_low`)).toBe("on_low");
    });

    it("keeps the state of the feature in the control group", () => {
        expect(groupOf(FIELD_ENABLED)).toBe(GROUP_CONTROL);
        expect(groupOf(FIELD_REST_MODE)).toBe(GROUP_CONTROL);
    });

    it("gives the exclusion patterns a group of their own", () => {
        // The patterns are the only setting that is a list. Drawn in a column of
        // the settings grid, the control that edits them would stretch that
        // column to its own height; their own group gives them the full width.
        expect(groupOf(FIELD_EXCLUSION_PATTERNS)).toBe(GROUP_EXCLUSIONS);
        for (const other of [
            GROUP_THRESHOLDS,
            GROUP_CONTROL,
            GROUP_GENERAL,
        ] as const) {
            expect(GROUP_EXCLUSIONS).not.toBe(other);
        }
    });

    it("keeps the one-line settings in the settings group", () => {
        expect(groupOf(FIELD_FAN_MODE_SELECT_ENTITY)).toBe(GROUP_GENERAL);
        expect(groupOf(FIELD_HYSTERESIS)).toBe(GROUP_GENERAL);
        expect(groupOf(FIELD_MIN_DELAY)).toBe(GROUP_GENERAL);
    });
});

describe("the heading of a group", () => {
    it("draws no heading above the exclusion patterns", () => {
        // The field's own label names the control, so a heading over a single
        // row would read as a section of its own for one setting.
        expect(GROUP_TITLES[GROUP_EXCLUSIONS]).toBeUndefined();
        expect(GROUP_TITLES[GROUP_GENERAL]).toBe("config.group.general");
        expect(GROUP_TITLES[GROUP_CONTROL]).toBe("config.group.control");
        expect(GROUP_TITLES[GROUP_THRESHOLDS]).toBe("config.group.thresholds");
    });
});

describe("the rank of a field", () => {
    it("ranks the switch before the rest mode and everything else at zero", () => {
        // Only the control group needs an order of its own: the served order of
        // the other groups is the order the integration means.
        expect(rankOf(FIELD_ENABLED)).toBeLessThan(rankOf(FIELD_REST_MODE));
        expect(rankOf(FIELD_FAN_MODE_SELECT_ENTITY)).toBe(rankOf(FIELD_HYSTERESIS));
        expect(rankOf(FIELD_HYSTERESIS)).toBe(rankOf(FIELD_MIN_DELAY));
    });
});
