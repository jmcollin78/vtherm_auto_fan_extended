/**
 * The widget of one thermostat's overview: what the auto fan decided.
 *
 * It is a rendering of the published section, nothing more. The selection is
 * never recomputed here: the widget would need the internal temperature, the
 * thresholds and the exclusion patterns to agree with Python, and a second
 * implementation of `select_fan_mode` is a bug waiting for a divergence.
 *
 * The three kinds of emptiness are kept apart, as D2 requires:
 *
 * - an absent value is drawn as a dash, because the manager has not produced it
 *   (except in the thresholds table, which lists no row at all for a `fan_mode`
 *   whose threshold is unknown: there the emptiness is the absence of a mode,
 *   not the absence of a number);
 * - a threshold of `0` is drawn as inactive, because the `fan_mode` does not
 *   participate;
 * - `false` is drawn as "no", because the feature is off.
 */

import { css, html, nothing } from "lit";
import type { TemplateResult } from "lit";
import type { Hass, ThermostatProps } from "@vtherm/dashboard-sdk";

import { AutoFanElement } from "./base.js";
import { isAutoFanThermostat, sectionOf, thermostatName } from "./entities.js";
import type { AutoFanSection } from "./entities.js";
import { t } from "./translations.js";

/** The dash shown in place of a value that was never published. */
const DASH = "—";

/**
 * The thresholds worth drawing: those a `fan_mode` was actually given.
 *
 * The order of the published record is kept, so the table still reads like the
 * runtime lists its modes.
 */
function thresholdEntriesOf(
    thresholds: Readonly<Record<string, number | undefined>>,
): [string, number][] {
    return Object.entries(thresholds).filter(
        (entry): entry is [string, number] => entry[1] !== undefined,
    );
}

/** Render the widget of a thermostat's auto fan decision. */
export class AutoFanWidget extends AutoFanElement {
    static override properties = {
        ...AutoFanElement.properties,
        thermostatId: { attribute: false, type: String },
    };

    /** The identifier of the configuration entry of the thermostat. */
    declare thermostatId: string;

    constructor() {
        super();
        this.thermostatId = "";
    }

    static override styles = css`
        :host {
            display: block;
            padding: 16px;
        }
        h2 {
            margin: 0 0 4px;
            font-size: 1rem;
            font-weight: 500;
        }
        .subtitle {
            margin: 0 0 12px;
            color: var(--secondary-text-color);
            font-size: 0.875rem;
        }
        .empty {
            margin: 0;
            color: var(--secondary-text-color);
        }
        .notice {
            margin: 0 0 12px;
            padding: 8px 12px;
            border-radius: var(--ha-card-border-radius, 8px);
            background: var(--secondary-background-color);
            color: var(--secondary-text-color);
        }
        table {
            width: 100%;
            border-collapse: collapse;
            font-size: 0.875rem;
        }
        th,
        td {
            padding: 6px 8px;
            text-align: start;
            border-bottom: 1px solid var(--divider-color);
        }
        th {
            color: var(--secondary-text-color);
            font-weight: 500;
        }
        td.value {
            text-align: end;
            font-variant-numeric: tabular-nums;
        }
        td.missing {
            color: var(--secondary-text-color);
        }
        td.inactive {
            color: var(--secondary-text-color);
            font-style: italic;
        }
    `;

    override render(): TemplateResult | typeof nothing {
        const hass = this.hass;
        if (hass === undefined || this.thermostatId === "") {
            return nothing;
        }
        const section = sectionOf(hass, this.thermostatId);
        if (section === undefined) {
            return this._renderUnavailable(hass);
        }
        return html`
            <h2>${t("widget.title")}</h2>
            <p class="subtitle">${thermostatName(hass, this.thermostatId)}</p>
            ${this._renderBody(section)}
        `;
    }

    private _renderUnavailable(hass: Hass): TemplateResult {
        return html`
            <h2>${t("widget.title")}</h2>
            <p class="subtitle">${thermostatName(hass, this.thermostatId)}</p>
            <p class="empty">${t("widget.waiting")}</p>
        `;
    }

    private _renderBody(section: AutoFanSection): TemplateResult {
        const thresholds = this._renderThresholds(section);
        if (section.enabled === false) {
            // The thresholds are configuration, so they are still worth reading.
            // The decision is not: the last one was taken by a regulation that is
            // no longer running, and showing it would present it as current.
            return html`<p class="notice">${t("widget.disabled")}</p>${thresholds}`;
        }
        return html`${this._renderDecision(section)}${thresholds}`;
    }

    private _renderDecision(section: AutoFanSection): TemplateResult {
        return html`
            <table>
                <tbody>
                    <tr>
                        <th scope="row">${t("widget.current_temperature")}</th>
                        <td class="value ${this._classOf(section.currentTemperature)}">
                            ${this._renderTemperature(section.currentTemperature)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${t("widget.target_temperature")}</th>
                        <td class="value ${this._classOf(section.targetTemperature)}">
                            ${this._renderTemperature(section.targetTemperature)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${t("widget.gap")}</th>
                        <td class="value ${this._classOf(section.currentGap)}">
                            ${this._renderGap(section.currentGap)}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${t("widget.selected")}</th>
                        <td class="value ${section.selectedFanMode === undefined ? "missing" : ""}">
                            ${section.selectedFanMode ?? DASH}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${t("widget.sent")}</th>
                        <td class="value ${section.sentFanMode === undefined ? "missing" : ""}">
                            ${section.sentFanMode ?? DASH}
                        </td>
                    </tr>
                    <tr>
                        <th scope="row">${t("widget.rest")}</th>
                        <td class="value ${section.restMode === undefined ? "missing" : ""}">
                            ${section.restMode ?? DASH}
                        </td>
                    </tr>
                </tbody>
            </table>
        `;
    }

    /**
     * Draw the thresholds, in the order Python published them.
     *
     * A `fan_mode` whose threshold is unknown is left out rather than drawn as a
     * dash: a mode without a threshold never participates in the selection, so
     * listing it would read as a mode the regulation may pick while it cannot.
     * A key this bundle does not know is drawn as it is rather than dropped: a
     * newer integration may publish a `fan_mode` that did not exist at build
     * time, and hiding it would make the dashboard disagree with the runtime.
     */
    private _renderThresholds(section: AutoFanSection): TemplateResult {
        const entries = thresholdEntriesOf(section.thresholds);
        if (entries.length === 0) {
            return html``;
        }
        return html`
            <table>
                <thead>
                    <tr>
                        <th scope="col">${t("widget.thresholds")}</th>
                        <th scope="col"></th>
                    </tr>
                </thead>
                <tbody>
                    ${entries.map(([fanMode, value]) =>
                        this._renderThresholdRow(fanMode, value),
                    )}
                </tbody>
            </table>
        `;
    }

    private _renderThresholdRow(fanMode: string, value: number): TemplateResult {
        // Inactive and participating are two different answers, so the two
        // renderings must stay distinguishable.
        if (value === 0) {
            return html`
                <tr>
                    <th scope="row">${fanMode}</th>
                    <td class="value inactive">${t("widget.inactive")}</td>
                </tr>
            `;
        }
        return html`
            <tr>
                <th scope="row">${fanMode}</th>
                <td class="value">${value}</td>
            </tr>
        `;
    }

    private _renderTemperature(value: number | undefined): string {
        if (value === undefined) {
            return DASH;
        }
        const unit = this.hass?.config?.unit_system?.temperature;
        const text = value.toFixed(1);
        return unit === undefined ? text : `${text} ${unit}`;
    }

    private _renderGap(gap: number | undefined): string {
        return this._renderTemperature(gap);
    }

    private _classOf(value: number | undefined): string {
        return value === undefined ? "missing" : "";
    }
}
