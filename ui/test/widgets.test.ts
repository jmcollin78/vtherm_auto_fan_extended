/**
 * The read-only widget: what the auto fan decided for one thermostat.
 *
 * The widget draws the published section and nothing else. Two promises are
 * checked here: a decision that Python took is shown as Python took it, and the
 * three kinds of emptiness stay apart — a value that was never published, a
 * threshold of `0` that means "does not participate", and a feature that is
 * switched off.
 */

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createFakeHass, defineHaControlMocks } from "@vtherm/dashboard-sdk/testing";
import type { FakeHass } from "@vtherm/dashboard-sdk/testing";

import { ATTR_AUTO_FAN_SECTION } from "../src/keys.js";
import { AutoFanWidget } from "../src/widget.js";

/** The thermostat used in every case. */
const THERMOSTAT_ID = "entry-1";

/** The gap the widget paints as "1.5 °C", and the mode the regulation chose. */
const PUBLISHED = {
    enabled: true,
    current_temperature: 20,
    target_temperature: 21.5,
    current_gap: 1.5,
    selected_fan_mode: "on_high",
    sent_fan_mode: "on_low",
    rest_mode: "off",
    thresholds: { off: 0, on_low: 0.5, on_high: 1.2 },
} as const;

/** Register a thermostat that publishes the given section, or none when given `null`. */
function registerThermostat(
    hass: FakeHass,
    section: Readonly<Record<string, unknown>> | null = PUBLISHED,
): void {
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
    // `setState` replaces the attributes, so an absent section is `{}`.
    hass.setState(
        "climate.living_room",
        "heat",
        section === null ? {} : { [ATTR_AUTO_FAN_SECTION]: section },
    );
}

/** Draw the widget for the thermostat, and wait for its first render. */
async function renderWidget(hass: FakeHass): Promise<AutoFanWidget> {
    const widget = document.createElement("auto-fan-widget") as AutoFanWidget;
    widget.hass = hass;
    widget.thermostatId = THERMOSTAT_ID;
    document.body.append(widget);
    await widget.updateComplete;
    return widget;
}

/** The text of one table row, headed by the label in its first cell. */
function rowText(widget: AutoFanWidget, label: string): string | undefined {
    const rows = Array.from(widget.shadowRoot?.querySelectorAll("tbody tr") ?? []);
    for (const row of rows) {
        const cells = Array.from(row.querySelectorAll("th, td"));
        if ((cells[0]?.textContent ?? "").trim() === label) {
            return cells
                .slice(1)
                .map((cell) => (cell.textContent ?? "").trim())
                .join(" ");
        }
    }
    return undefined;
}

/** The cell that follows the label in its row, for its classes. */
function cellOf(widget: AutoFanWidget, label: string): Element | undefined {
    const rows = Array.from(widget.shadowRoot?.querySelectorAll("tbody tr") ?? []);
    for (const row of rows) {
        if ((row.querySelector("th")?.textContent ?? "").trim() === label) {
            return row.querySelector("td") ?? undefined;
        }
    }
    return undefined;
}

beforeEach(() => {
    defineHaControlMocks();
    if (customElements.get("auto-fan-widget") === undefined) {
        customElements.define("auto-fan-widget", AutoFanWidget);
    }
});

afterEach(() => {
    document.body.replaceChildren();
});

describe("the auto fan widget", () => {
    it("shows the decision the regulation published, without recomputing it", async () => {
        const hass = createFakeHass();
        registerThermostat(hass);
        const widget = await renderWidget(hass);

        expect(widget.shadowRoot?.textContent).toContain("Living room");
        expect(rowText(widget, "Current temperature")).toBe("20.0");
        expect(rowText(widget, "Target temperature")).toBe("21.5");
        expect(rowText(widget, "Gap")).toBe("1.5");
        expect(rowText(widget, "Selected mode")).toBe("on_high");
        expect(rowText(widget, "Sent mode")).toBe("on_low");
        expect(rowText(widget, "Rest mode")).toBe("off");
        // The thresholds are drawn in the order Python published them.
        expect(rowText(widget, "off")).toBe("inactive");
        expect(rowText(widget, "on_low")).toBe("0.5");
        expect(rowText(widget, "on_high")).toBe("1.2");
    });

    it("keeps the mode Python selected even when the gap suggests another", async () => {
        // A gap of 5 would select the highest mode; the section says `on_low`.
        // The widget must show the published decision, never a second selection.
        const hass = createFakeHass();
        registerThermostat(hass, { ...PUBLISHED, current_gap: 5 });
        const widget = await renderWidget(hass);

        expect(rowText(widget, "Selected mode")).toBe("on_high");
    });

    it("appends the unit of the temperature to the gap when Home Assistant has one", async () => {
        const hass = createFakeHass();
        (hass as unknown as { config: unknown }).config = {
            unit_system: { temperature: "°C" },
        };
        registerThermostat(hass);
        const widget = await renderWidget(hass);

        expect(rowText(widget, "Current temperature")).toBe("20.0 °C");
        expect(rowText(widget, "Target temperature")).toBe("21.5 °C");
        expect(rowText(widget, "Gap")).toBe("1.5 °C");
    });

    it("draws a switched off feature as switched off, keeping its thresholds", async () => {
        const hass = createFakeHass();
        registerThermostat(hass, { ...PUBLISHED, enabled: false });
        const widget = await renderWidget(hass);

        const text = widget.shadowRoot?.textContent ?? "";
        expect(text).toContain("The auto fan is switched off.");
        // The decision of a regulation that is no longer running is not current.
        expect(rowText(widget, "Selected mode")).toBeUndefined();
        expect(rowText(widget, "Gap")).toBeUndefined();
        // The thresholds are configuration, so they are still readable.
        expect(rowText(widget, "on_high")).toBe("1.2");
    });

    it("draws the thresholds of a feature whose enabled state was never published", async () => {
        const hass = createFakeHass();
        const { enabled: _enabled, ...withoutEnabled } = PUBLISHED;
        registerThermostat(hass, withoutEnabled);
        const widget = await renderWidget(hass);

        // Absent is not `false`: the decision is drawn, as nothing says otherwise.
        expect(rowText(widget, "Selected mode")).toBe("on_high");
        expect(rowText(widget, "on_high")).toBe("1.2");
    });

    it("draws a threshold whose key this bundle does not know instead of dropping it", async () => {
        const hass = createFakeHass();
        registerThermostat(hass, {
            ...PUBLISHED,
            thresholds: { ...PUBLISHED.thresholds, on_turbo: 2.5 },
        });
        const widget = await renderWidget(hass);

        expect(rowText(widget, "on_turbo")).toBe("2.5");
    });

    it("leaves out a fan mode whose threshold was never published", async () => {
        const hass = createFakeHass();
        registerThermostat(hass, {
            ...PUBLISHED,
            thresholds: { off: 0, on_low: null, on_high: 1.2 },
        });
        const widget = await renderWidget(hass);

        // A mode without a threshold cannot be selected, so it is not listed.
        expect(rowText(widget, "on_low")).toBeUndefined();
        expect(cellOf(widget, "on_low")).toBeUndefined();
        // `0` participates nowhere: it is inactive, not zero and not missing.
        const inactive = cellOf(widget, "off");
        expect(inactive?.textContent?.trim()).toBe("inactive");
        expect(inactive?.classList.contains("inactive")).toBe(true);
        expect(inactive?.classList.contains("missing")).toBe(false);
        // A real threshold is just its number.
        const active = cellOf(widget, "on_high");
        expect(active?.textContent?.trim()).toBe("1.2");
        expect(active?.className).toBe("value");
    });

    it("draws no thresholds table when no fan mode has a threshold", async () => {
        const hass = createFakeHass();
        registerThermostat(hass, {
            ...PUBLISHED,
            thresholds: { off: null, on_low: null },
        });
        const widget = await renderWidget(hass);

        // The decision is still readable; only the table is gone.
        expect(rowText(widget, "Gap")).toBe("1.5");
        expect(rowText(widget, "off")).toBeUndefined();
        expect(widget.shadowRoot?.textContent).not.toContain("Thresholds");
    });

    it("draws a decision whose values were never published as dashes", async () => {
        const hass = createFakeHass();
        registerThermostat(hass, {
            enabled: true,
            current_gap: null,
            selected_fan_mode: null,
            sent_fan_mode: null,
            rest_mode: null,
            thresholds: {},
        });
        const widget = await renderWidget(hass);

        expect(rowText(widget, "Gap")).toBe("—");
        expect(rowText(widget, "Selected mode")).toBe("—");
        expect(rowText(widget, "Sent mode")).toBe("—");
        expect(rowText(widget, "Rest mode")).toBe("—");
        // Every dash is marked as missing, so a CSS pass can dim them.
        expect(cellOf(widget, "Gap")?.classList.contains("missing")).toBe(true);
        expect(cellOf(widget, "Selected mode")?.classList.contains("missing")).toBe(
            true,
        );
        // A gap that was never published is not zero.
        expect(rowText(widget, "Gap")).not.toBe("0.0");
        // No threshold was published, so the table is not drawn at all.
        expect(widget.shadowRoot?.textContent).not.toContain("Thresholds");
    });

    it("says that nothing was evaluated when the thermostat publishes no section", async () => {
        const hass = createFakeHass();
        registerThermostat(hass, null);
        const widget = await renderWidget(hass);

        const text = widget.shadowRoot?.textContent ?? "";
        expect(text).toContain("Living room");
        expect(text).toContain("No evaluation yet.");
        expect(widget.shadowRoot?.querySelectorAll("table")).toHaveLength(0);
    });

    it("draws nothing when it is given no thermostat", async () => {
        const hass = createFakeHass();
        const widget = document.createElement("auto-fan-widget") as AutoFanWidget;
        widget.hass = hass;
        document.body.append(widget);
        await widget.updateComplete;

        expect(widget.shadowRoot?.querySelectorAll("table")).toHaveLength(0);
        expect(widget.shadowRoot?.textContent?.trim()).toBe("");
    });

    it("reports the two settings and the change the delay is holding back", async () => {
        const hass = createFakeHass();
        registerThermostat(hass, {
            ...PUBLISHED,
            effective_hysteresis: 0.2,
            effective_min_delay: 5,
            withheld_fan_mode: "on_high",
            withheld_remaining_seconds: 137,
        });
        const widget = await renderWidget(hass);

        // The hysteresis is a temperature delta: it carries the unit too.
        expect(rowText(widget, "Hysteresis")).toBe("0.2");
        expect(rowText(widget, "Minimum delay")).toBe("5 min");
        // The withheld mode is shown next to the applied one, so that a mode
        // that does not follow the gap is explained rather than looking broken.
        expect(rowText(widget, "Sent mode")).toBe("on_low");
        expect(rowText(widget, "Withheld mode")).toBe("on_high (in 137 s)");
        // Reported, never recomputed: the gap suggests nothing extra here.
        expect(rowText(widget, "Selected mode")).toBe("on_high");
    });

    it("keeps a zero hysteresis and a zero delay, which are settings", async () => {
        const hass = createFakeHass();
        registerThermostat(hass, {
            ...PUBLISHED,
            effective_hysteresis: 0,
            effective_min_delay: 0,
        });
        const widget = await renderWidget(hass);

        // `0` switches a setting off; it is a value, not a missing one.
        expect(rowText(widget, "Hysteresis")).toBe("0.0");
        expect(cellOf(widget, "Hysteresis")?.classList.contains("missing")).toBe(
            false,
        );
        expect(rowText(widget, "Minimum delay")).toBe("0 min");
        expect(
            cellOf(widget, "Minimum delay")?.classList.contains("missing"),
        ).toBe(false);
    });

    it("draws no withheld row when nothing is withheld", async () => {
        const hass = createFakeHass();
        registerThermostat(hass, PUBLISHED);
        const widget = await renderWidget(hass);

        expect(rowText(widget, "Withheld mode")).toBeUndefined();
        // The settings that were never published are missing, not zero.
        expect(rowText(widget, "Hysteresis")).toBe("—");
        expect(rowText(widget, "Minimum delay")).toBe("—");
        expect(cellOf(widget, "Minimum delay")?.classList.contains("missing")).toBe(
            true,
        );
    });

    it("shows a withheld mode it cannot time, without inventing a wait", async () => {
        const hass = createFakeHass();
        registerThermostat(hass, {
            ...PUBLISHED,
            withheld_fan_mode: "off",
            withheld_remaining_seconds: null,
        });
        const widget = await renderWidget(hass);

        // A clock the manager could not read leaves the wait unknown: the mode
        // is still the explanation, so it is drawn alone.
        expect(rowText(widget, "Withheld mode")).toBe("off");
        expect(rowText(widget, "Withheld mode")).not.toContain("s)");
    });
});
