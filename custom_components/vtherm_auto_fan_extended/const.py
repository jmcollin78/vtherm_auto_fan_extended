"""Constants for the vtherm_auto_fan_extended integration."""

from __future__ import annotations

from pathlib import Path

# ---------------------------------------------------------------------------
# Integration identity
# ---------------------------------------------------------------------------

DOMAIN = "vtherm_auto_fan_extended"
NAME = "Versatile Thermostat Auto Fan"

#: Name used to register the feature manager factory in VThermAPI.
FEATURE_MANAGER_AUTO_FAN = "auto_fan"

# ---------------------------------------------------------------------------
# VTherm core keys (mirrored here to keep the plugin decoupled from the core)
# ---------------------------------------------------------------------------

#: Domain of the Versatile Thermostat core integration.
THERMOSTAT_DOMAIN = "versatile_thermostat"

#: Key holding the thermostat type in a VTherm config entry.
CONF_THERMOSTAT_TYPE = "thermostat_type"

#: Value of ``CONF_THERMOSTAT_TYPE`` for an over_climate thermostat.
CONF_THERMOSTAT_CLIMATE = "thermostat_over_climate"

# ---------------------------------------------------------------------------
# Config entry keys
# ---------------------------------------------------------------------------

#: Unique ID of the target VTherm.
CONF_TARGET_VTHERM = "target_vtherm_unique_id"

#: Regular-expression patterns excluding fan_modes from threshold creation.
CONF_EXCLUSION_PATTERNS = "exclusion_patterns"

#: Optional ``select`` entity supplying the fan modes of the underlying climate.
CONF_FAN_MODE_SELECT_ENTITY = "fan_mode_select_entity"

#: Key holding the underlying entity list of a VTherm config entry. Mirrors the
#: core's ``CONF_UNDERLYING_LIST``, which ``vtherm_api`` does not export.
CONF_UNDERLYING_ENTITY_IDS = "underlying_entity_ids"

# ---------------------------------------------------------------------------
# VTherm HVAC mode values (mirrored from the core)
# ---------------------------------------------------------------------------

VTHERM_HVAC_MODE_OFF = "off"
VTHERM_HVAC_MODE_HEAT = "heat"
VTHERM_HVAC_MODE_COOL = "cool"

# ---------------------------------------------------------------------------
# Threshold-based auto fan model
# ---------------------------------------------------------------------------

#: A threshold of 0 means the fan_mode does not participate in the auto fan.
THRESHOLD_DISABLED = 0.0

#: Number entity bounds (temperature gap).
THRESHOLD_MIN = 0.0
THRESHOLD_MAX = 10.0
THRESHOLD_STEP = 0.1

#: Default threshold repartition bounds, by temperature unit.
DEFAULT_THRESHOLD_START_CELSIUS = 1.0
DEFAULT_THRESHOLD_END_CELSIUS = 3.0
DEFAULT_THRESHOLD_START_FAHRENHEIT = 2.0
DEFAULT_THRESHOLD_END_FAHRENHEIT = 6.0

#: Release-only hysteresis band (temperature), by temperature unit. A rise is
#: still decided by the thresholds alone; a fall is held until the gap drops
#: this far below the threshold of the fan_mode currently applied. ``0``
#: reproduces the plain threshold behaviour exactly.
DEFAULT_HYSTERESIS_CELSIUS = 0.2
DEFAULT_HYSTERESIS_FAHRENHEIT = 0.4
HYSTERESIS_MIN = 0.0
HYSTERESIS_MAX_CELSIUS = 2.0
HYSTERESIS_MAX_FAHRENHEIT = 3.6
HYSTERESIS_STEP = 0.1

#: Minimum delay between two fan_mode changes (minutes). While it is not
#: elapsed a change is withheld: nothing is sent and nothing is stored. The
#: heating/cooling coherence guard bypasses it. ``0`` disables it.
DEFAULT_MIN_DELAY_MINUTES = 1
MIN_DELAY_MIN = 0
MIN_DELAY_MAX = 60
MIN_DELAY_STEP = 1

#: Fan modes that never participate as an activation speed are detected with
#: regular-expression patterns matched with ``re.fullmatch`` (case-insensitive).
#: A fixed string matches only that exact fan_mode; use wildcards for a partial
#: match (e.g. ``.*auto.*`` catches ``auto``, ``auto_low``, ``3d_auto``). This
#: list is the default value of the ``exclusion_patterns`` config option and can
#: be edited by the user.
DEFAULT_EXCLUSION_PATTERNS = [
    r".*auto.*",
    "off", "none", "on",
    "sleep", "night",
    "focus", "diffuse",
    "dry_fan", "circulate", "fresh_air",
    "schedule", "programmed",
]

#: Priority order used to pick a default rest fan_mode.
REST_MODE_PRIORITY = ["sleep", "quiet", "silent", "auto", "min", "minimum", "off"]

#: Most exhaustive list of known fan_modes, useful for detection and tests.
EXTRA_FAN_MODES = [
    # Standard HA
    "off", "auto", "low", "medium", "high", "top", "focus", "diffuse",
    # Silent / Night
    "quiet", "silent", "sleep", "night", "min", "minimum",
    # Boost
    "turbo", "powerful", "strong", "jet", "max", "maximum", "boost",
    # Comfort & varied
    "breeze", "natural", "wind", "eco", "econo", "3d", "3d_auto",
    # Air purifiers & HRV
    "favorite", "custom", "circulate", "fresh_air", "auto_clean", "dry_fan",
    # US / continuous thermostats
    "on", "schedule", "programmed",
    # Aliases & raw levels
    "middle", "mid", "lowest", "highest",
    "1", "2", "3", "4", "5", "6", "7",
]

# ---------------------------------------------------------------------------
# Attributes
# ---------------------------------------------------------------------------

#: Top-level attribute section exposed by the manager (recorder can only
#: filter top-level keys, so all auto-fan attributes live under this section).
ATTR_AUTO_FAN_SECTION = "auto_fan"

# ---------------------------------------------------------------------------
# Entities
# ---------------------------------------------------------------------------

#: Platform sub-keys used inside the shared add_entities registry.
PLATFORM_NUMBER = "number"
PLATFORM_SELECT = "select"
PLATFORM_SWITCH = "switch"
PLATFORM_SENSOR = "sensor"

#: Default state of the auto fan enable switch on first creation.
DEFAULT_AUTO_FAN_ENABLED = True

#: Entity unique_id / object_id building blocks.
ENTITY_THRESHOLD_PREFIX = "fan_mode_threshold"
ENTITY_HYSTERESIS = "auto_fan_hysteresis"
ENTITY_MIN_DELAY = "auto_fan_min_delay"
ENTITY_REST_MODE_SUFFIX = "auto_fan_rest_mode"
ENTITY_ENABLE_SUFFIX = "auto_fan_enable"
ENTITY_CURRENT_FAN_MODE_SUFFIX = "auto_fan_current_fan_mode"

# ---------------------------------------------------------------------------
# Internal data keys (hass.data[DOMAIN])
# ---------------------------------------------------------------------------

DATA_FACTORY_REGISTERED = "factory_registered"

#: Registry of live AutoFanFeatureManager instances keyed by VTherm unique_id.
DATA_MANAGERS = "managers"

#: Registry of async_add_entities callbacks keyed by VTherm unique_id then by
#: platform, so the manager can create its entities dynamically once the
#: underlying fan_modes are known.
DATA_ADD_ENTITIES = "add_entities"

#: Registry of live entities keyed by VTherm unique_id. Each bucket holds the
#: threshold ``number`` entities (by fan_mode), the rest-mode ``select`` and the
#: enable ``switch`` so the manager can read their values.
DATA_ENTITIES = "entities"

# ---------------------------------------------------------------------------
# Dashboard integration
# ---------------------------------------------------------------------------

#: Domain of the dashboard that hosts the UI plugin.
DASHBOARD_DOMAIN = "vtherm_dashboard"

#: Domain of the ``select`` entities that can be a fan-mode source.
SELECT_DOMAIN = "select"

#: Domain of the ``input_select`` entities that can be a fan-mode source.
INPUT_SELECT_DOMAIN = "input_select"

#: Domains accepted as a fan-mode source entity, most specific first. Both expose
#: the current option as the state and the list in ``options``, and both offer a
#: ``select_option`` service taking ``option``.
FAN_MODE_SOURCE_DOMAINS = (SELECT_DOMAIN, INPUT_SELECT_DOMAIN)

#: Domain of the climate entities the plugin drives by fan mode.
CLIMATE_DOMAIN = "climate"

#: Identifier the plugin is declared and rendered under, in Python and in JS.
UI_PLUGIN_ID = "auto_fan"

#: Dashboard version range this bundle is built against.
DASHBOARD_VERSION = ">=0.3.0-0,<1.0"

#: URL prefix serving the plugin bundle.
STATIC_URL = f"/{DOMAIN}_static"

#: Directory holding the built bundle, shipped with the component.
WWW_DIR = Path(__file__).parent / "www"

#: File name of the built bundle inside ``WWW_DIR``.
BUNDLE_NAME = "vtherm-auto-fan-extended.js"

#: Set once the ``www`` directory is served over HTTP.
DATA_UI_STATIC_REGISTERED = "ui_static_registered"

#: Set while the UI plugin is declared to the dashboard.
DATA_UI_PLUGIN_REGISTERED = "ui_plugin_registered"

#: URL the plugin was last declared with, so a version change is detected.
DATA_UI_PLUGIN_URL = "ui_plugin_url"

# ---------------------------------------------------------------------------
# Dashboard configuration API
# ---------------------------------------------------------------------------

#: WebSocket commands served to the dashboard card.
WS_GET_CONFIG = f"{DOMAIN}/config/get"
WS_SAVE_CONFIG = f"{DOMAIN}/config/save"
WS_SET_SCOPE = f"{DOMAIN}/config/scope"

#: Provenance of the values a thermostat runs with.
SCOPE_GLOBAL = "global"
SCOPE_DEDICATED = "dedicated"

#: Set while the WebSocket commands are registered, so setup stays idempotent.
DATA_WEBSOCKET_REGISTERED = "websocket_registered"

#: Per-field error codes returned to the card. Stable: the frontend translates
#: them, so they must not be reworded.
ERR_INVALID_REGEX = "invalid_regex"
ERR_NO_CONFIG_ENTRY = "no_config_entry"
ERR_LAST_CONFIG_ENTRY = "last_config_entry"


# ---------------------------------------------------------------------------
# Configuration fields served to the dashboard card
# ---------------------------------------------------------------------------

#: Keys the configuration card edits. They are also the keys of the values the
#: plugin reports back, so a field and its value always travel together.
FIELD_ENABLED = "enabled"
FIELD_REST_MODE = "rest_mode"
FIELD_FAN_MODE_SELECT_ENTITY = "fan_mode_select_entity"
FIELD_EXCLUSION_PATTERNS = "exclusion_patterns"
FIELD_HYSTERESIS = "hysteresis"
FIELD_MIN_DELAY = "min_delay"

#: Threshold keys are built per fan_mode, so a threshold appears and disappears
#: with the fan_mode it belongs to.
FIELD_THRESHOLD_PREFIX = "threshold."

#: Kinds of editable field. The card translates them into its own field
#: definitions in one module; an unknown kind degrades to a text box.
KIND_NUMBER = "number"
KIND_SELECT = "select"
KIND_BOOLEAN = "boolean"
KIND_TEXT_LIST = "text_list"
KIND_ENTITY = "entity"

#: Per-field refusal codes. They answer "what is wrong with this control", so
#: the card can place the message next to the control it concerns.
ERR_UNKNOWN_FIELD = "unknown_field"
ERR_INVALID_TYPE = "invalid_type"
ERR_OUT_OF_RANGE = "out_of_range"

#: A field the batch was valid for but that had no entity to receive it. It is
#: not a refusal of the value: the value is fine, the control is missing.
ERR_NOT_APPLIED = "not_applied"
