/**
 * The entry point of the plugin: it defines the custom elements and declares the
 * two contributions the dashboard renders.
 *
 * The widget is a read-only view of what the auto fan decided, drawn on the
 * overview of a thermostat. The configuration card is an entry of the thermostat
 * menu, and it declares `save_actions: "component"` because the dashboard cannot
 * persist the field of a third-party plugin: the card reads and writes through
 * the integration's own WebSocket API and draws its own action row.
 *
 * Both contributions are hidden unless the thermostat publishes the `auto_fan`
 * section, so a thermostat that did not enable the feature shows nothing rather
 * than an empty card.
 */

import { CORE_MENU_GROUPS, ensureHaControls, registerUiPlugin } from "@vtherm/dashboard-sdk";

import { AutoFanConfigCard } from "./config-card.js";
import { isAutoFanThermostat } from "./entities.js";
import { PLUGIN_ID } from "./keys.js";
import { translations } from "./translations.js";
import { AutoFanWidget } from "./widget.js";

/** The tag of the widget. */
const WIDGET_TAG = `${PLUGIN_ID}-widget`;

/** The tag of the configuration card. */
const CONFIG_TAG = `${PLUGIN_ID}-config-card`;

function define(tag: string, element: CustomElementConstructor): void {
    if (customElements.get(tag) === undefined) {
        customElements.define(tag, element);
    }
}

define(WIDGET_TAG, AutoFanWidget);
define(CONFIG_TAG, AutoFanConfigCard);

void ensureHaControls();

registerUiPlugin({
    id: PLUGIN_ID,
    translations,
    contributions: {
        thermostat_widget: [
            {
                id: `${PLUGIN_ID}.widget.overview`,
                component: WIDGET_TAG,
                size: { columns: 1 },
                placement: { last: true },
                visible: ({ hass, thermostatId }) => isAutoFanThermostat(hass, thermostatId),
            },
        ],
        thermostat_config: [
            {
                id: `${PLUGIN_ID}.config.auto_fan`,
                component: CONFIG_TAG,
                title: "contribution.card.title",
                icon: "mdi:fan-auto",
                group: CORE_MENU_GROUPS.features,
                // The card owns its cycle: the dashboard cannot write our fields,
                // so it must draw no save bar of its own.
                save_actions: "component",
                placement: { last: true },
                visible: ({ hass, thermostatId }) => isAutoFanThermostat(hass, thermostatId),
            },
        ],
    },
});
