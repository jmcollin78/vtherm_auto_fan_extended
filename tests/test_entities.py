"""Tests for the dynamic creation and wiring of the auto fan entities."""

from __future__ import annotations

from custom_components.vtherm_auto_fan_extended.const import (
    CONF_FAN_MODE_SELECT_ENTITY,
    CONF_TARGET_VTHERM,
    PLATFORM_NUMBER,
    PLATFORM_SELECT,
    PLATFORM_SENSOR,
    PLATFORM_SWITCH,
)
from custom_components.vtherm_auto_fan_extended.manager import AutoFanFeatureManager
from custom_components.vtherm_auto_fan_extended.registry import (
    add_entities_registry,
    entities_registry,
    entity_bucket,
)


class FakeUnits:
    """Minimal unit system stub."""

    def __init__(self, temperature_unit: str = "°C") -> None:
        """Store the temperature unit."""
        self.temperature_unit = temperature_unit


class FakeConfig:
    """Minimal hass.config stub."""

    def __init__(self, temperature_unit: str = "°C") -> None:
        """Store the unit system."""
        self.units = FakeUnits(temperature_unit)


class FakeState:
    """Minimal state stub exposing the option list of a select entity."""

    def __init__(self, state: str, options: list[str] | None = None) -> None:
        """Store the state and its options attribute."""
        self.state = state
        self.attributes = {"options": options} if options is not None else {}


class FakeStates:
    """Minimal read-only state machine stub."""

    def __init__(self, states: dict | None = None) -> None:
        """Store the known entities."""
        self._states = dict(states or {})

    def get(self, entity_id: str):
        """Return a known state or ``None``."""
        return self._states.get(entity_id)


class FakeEntry:
    """Minimal config entry stub carrying its data."""

    def __init__(self, data: dict) -> None:
        """Store the entry data."""
        self.data = data


class FakeConfigEntries:
    """Minimal config-entries manager stub."""

    def __init__(self, entries: list[FakeEntry] | None = None) -> None:
        """Store the registered entries."""
        self.entries = list(entries or [])

    def async_entries(self, domain: str):
        """Return the registered entries whatever the domain."""
        return self.entries


class FakeHass:
    """Minimal hass stub used for data storage, states and config."""

    def __init__(
        self,
        temperature_unit: str = "°C",
        states: dict | None = None,
        entries: list[FakeEntry] | None = None,
    ) -> None:
        """Initialize an empty data mapping, a config, states and entries."""
        self.data: dict = {}
        self.config = FakeConfig(temperature_unit)
        self.states = FakeStates(states)
        self.config_entries = FakeConfigEntries(entries)


class FakeRuntime:
    """Fake InterfaceThermostatRuntime bound to the manager."""

    def __init__(
        self,
        hass: FakeHass,
        fan_modes: list[str],
        entry_infos: dict | None = None,
    ) -> None:
        """Store the runtime values exposed to the manager."""
        self.hass = hass
        self.name = "fake"
        self.unique_id = "uid-1"
        self.entity_id = "climate.fake"
        self.underlying_fan_modes = fan_modes
        self.entry_infos = entry_infos or {}


class FakeAdder:
    """Collects entities passed to async_add_entities."""

    def __init__(self) -> None:
        """Initialize an empty entity list."""
        self.entities: list = []

    def __call__(self, entities) -> None:
        """Record the added entities."""
        self.entities.extend(entities)


def _register(
    hass: FakeHass, uid: str
) -> tuple[FakeAdder, FakeAdder, FakeAdder, FakeAdder]:
    """Register fake add-entities callbacks for the four platforms."""
    registry = add_entities_registry(hass).setdefault(uid, {})
    number_adder = FakeAdder()
    select_adder = FakeAdder()
    switch_adder = FakeAdder()
    sensor_adder = FakeAdder()
    registry[PLATFORM_NUMBER] = number_adder
    registry[PLATFORM_SELECT] = select_adder
    registry[PLATFORM_SWITCH] = switch_adder
    registry[PLATFORM_SENSOR] = sensor_adder
    return number_adder, select_adder, switch_adder, sensor_adder


def _thresholds(numbers: list) -> list:
    """Return the fan_mode threshold numbers, excluding the settings ones."""
    return [entity for entity in numbers if hasattr(entity, "_fan_mode")]


def _settings(numbers: list) -> list:
    """Return the per-VTherm settings numbers (hysteresis, minimum delay)."""
    return [entity for entity in numbers if not hasattr(entity, "_fan_mode")]


def test_ensure_entities_creates_all() -> None:
    """Only participant fan_modes get a threshold number; excluded ones do not."""
    hass = FakeHass()
    fan_modes = ["on_low", "on_high", "auto_low", "auto_high", "off"]
    runtime = FakeRuntime(hass, fan_modes)
    manager = AutoFanFeatureManager(runtime, hass)
    number_adder, select_adder, switch_adder, sensor_adder = _register(
        hass, runtime.unique_id
    )

    manager.ensure_entities()

    assert len(switch_adder.entities) == 1
    assert len(select_adder.entities) == 1
    assert len(sensor_adder.entities) == 1
    # The two settings numbers exist regardless of the fan modes.
    assert len(_settings(number_adder.entities)) == 2
    # auto_low, auto_high and off are excluded by the default patterns.
    assert len(_thresholds(number_adder.entities)) == 2

    values = {
        e._fan_mode: e.native_value  # noqa: SLF001
        for e in _thresholds(number_adder.entities)
    }
    assert values == {"on_low": 1.0, "on_high": 3.0}


def test_ensure_entities_is_idempotent() -> None:
    """Calling ensure_entities twice does not duplicate entities."""
    hass = FakeHass()
    runtime = FakeRuntime(hass, ["low", "high", "off"])
    manager = AutoFanFeatureManager(runtime, hass)
    number_adder, select_adder, switch_adder, _ = _register(hass, runtime.unique_id)

    manager.ensure_entities()
    manager.ensure_entities()

    assert len(switch_adder.entities) == 1
    assert len(select_adder.entities) == 1
    # off is excluded -> only low and high.
    assert len(_thresholds(number_adder.entities)) == 2
    assert len(_settings(number_adder.entities)) == 2


def test_reset_entities_lets_a_later_cycle_recreate_everything() -> None:
    """After a reset the entities are created again, not skipped as existing.

    The manager belongs to the VTherm and survives a reload of the plugin config
    entry, while the reload destroys the entities. If the reset did not clear the
    created flags, every later cycle would consider the entities present and the
    VTherm would be left with no control at all.
    """
    hass = FakeHass()
    runtime = FakeRuntime(hass, ["low", "high", "off"])
    manager = AutoFanFeatureManager(runtime, hass)
    number_adder, select_adder, switch_adder, sensor_adder = _register(
        hass, runtime.unique_id
    )

    manager.ensure_entities()
    assert len(_settings(number_adder.entities)) == 2

    manager.reset_entities()
    manager.ensure_entities()

    assert len(switch_adder.entities) == 2
    assert len(select_adder.entities) == 2
    assert len(sensor_adder.entities) == 2
    # off is excluded -> only low and high, recreated plus their settings.
    assert len(_thresholds(number_adder.entities)) == 4
    assert len(_settings(number_adder.entities)) == 4


def test_reset_entities_empties_the_entity_bucket() -> None:
    """The reset clears the published entities, so no stale control is served."""
    hass = FakeHass()
    runtime = FakeRuntime(hass, ["low", "high"])
    manager = AutoFanFeatureManager(runtime, hass)
    _register(hass, runtime.unique_id)

    manager.ensure_entities()
    bucket = entity_bucket(hass, runtime.unique_id)
    bucket["switch"] = object()
    bucket["numbers"]["low"] = object()

    manager.reset_entities()

    assert bucket["switch"] is None
    assert bucket["numbers"] == {}
    # The bucket itself is kept: the readers hold a reference to it.
    assert entity_bucket(hass, runtime.unique_id) is bucket


def test_ensure_entities_creates_number_for_new_fan_mode() -> None:
    """A fan_mode appearing later gets its own threshold number."""
    hass = FakeHass()
    runtime = FakeRuntime(hass, ["low", "high"])
    manager = AutoFanFeatureManager(runtime, hass)
    number_adder, _, _, _ = _register(hass, runtime.unique_id)

    manager.ensure_entities()
    assert len(_thresholds(number_adder.entities)) == 2

    runtime.underlying_fan_modes = ["low", "high", "turbo"]
    manager.ensure_entities()

    assert len(_thresholds(number_adder.entities)) == 3
    # The settings numbers are not recreated by the new fan_mode.
    assert len(_settings(number_adder.entities)) == 2
    fan_modes = {e._fan_mode for e in _thresholds(number_adder.entities)}  # noqa: SLF001
    assert "turbo" in fan_modes


def test_ensure_entities_waits_for_fan_modes() -> None:
    """Numbers and select are deferred until fan_modes are available."""
    hass = FakeHass()
    runtime = FakeRuntime(hass, [])
    manager = AutoFanFeatureManager(runtime, hass)
    number_adder, select_adder, switch_adder, sensor_adder = _register(
        hass, runtime.unique_id
    )

    manager.ensure_entities()
    # The switch, sensor and settings numbers do not depend on the fan modes.
    assert len(switch_adder.entities) == 1
    assert len(sensor_adder.entities) == 1
    assert len(_settings(number_adder.entities)) == 2
    assert len(_thresholds(number_adder.entities)) == 0
    assert len(select_adder.entities) == 0

    runtime.underlying_fan_modes = ["low", "high", "off"]
    manager.ensure_entities()
    # off is excluded -> only low and high.
    assert len(_thresholds(number_adder.entities)) == 2
    assert len(_settings(number_adder.entities)) == 2
    assert len(select_adder.entities) == 1
    # The switch and sensor are not recreated.
    assert len(switch_adder.entities) == 1
    assert len(sensor_adder.entities) == 1


def test_select_options_follow_fan_modes() -> None:
    """The rest select exposes the underlying fan modes as options."""
    hass = FakeHass()
    runtime = FakeRuntime(hass, ["low", "high", "off"])
    manager = AutoFanFeatureManager(runtime, hass)
    _, select_adder, _, _ = _register(hass, runtime.unique_id)

    manager.ensure_entities()
    select = select_adder.entities[0]
    assert select.options == ["low", "high", "off"]
    assert select.current_option == "off"


def test_ensure_entities_follows_a_declared_select() -> None:
    """A fan-less climate gets its entities once its select publishes options.

    The declared select lives in the plugin entry and the fan modes come from
    its state, so this exercises the refreshed ``ensure_entities()`` path: the
    switch, sensor and settings numbers are created at startup, then the
    thresholds and the rest select appear when the select publishes.
    """
    select_entity = "select.fan_speed"
    hass = FakeHass(
        entries=[
            FakeEntry(
                {
                    CONF_TARGET_VTHERM: "uid-1",
                    CONF_FAN_MODE_SELECT_ENTITY: select_entity,
                }
            )
        ],
    )
    runtime = FakeRuntime(hass, [])
    manager = AutoFanFeatureManager(runtime, hass)
    number_adder, select_adder, switch_adder, sensor_adder = _register(
        hass, runtime.unique_id
    )

    # The select publishes nothing yet: only the fan-mode independent entities.
    hass.states = FakeStates({select_entity: FakeState("unknown", [])})
    manager.ensure_entities()
    assert len(switch_adder.entities) == 1
    assert len(sensor_adder.entities) == 1
    assert len(_settings(number_adder.entities)) == 2
    assert len(_thresholds(number_adder.entities)) == 0
    assert len(select_adder.entities) == 0

    # The select publishes its options on a later cycle.
    hass.states = FakeStates(
        {select_entity: FakeState("medium", ["low", "medium"])}
    )
    manager.ensure_entities()

    # The plugin entry supplies the list, so no exclusion pattern applies.
    thresholds = _thresholds(number_adder.entities)
    assert {e._fan_mode for e in thresholds} == {"low", "medium"}  # noqa: SLF001
    assert len(_settings(number_adder.entities)) == 2
    assert len(select_adder.entities) == 1
    # The rest select mirrors the select's options, not the climate's.
    assert select_adder.entities[0].options == ["low", "medium"]
    # Neither the switch nor the sensor is recreated.
    assert len(switch_adder.entities) == 1
    assert len(sensor_adder.entities) == 1


def test_ensure_entities_prefers_the_select_over_the_climate_modes() -> None:
    """A declared select wins over the climate's own fan modes."""
    select_entity = "select.fan_speed"
    hass = FakeHass(
        states={select_entity: FakeState("quiet", ["quiet", "turbo"])},
        entries=[
            FakeEntry(
                {
                    CONF_TARGET_VTHERM: "uid-1",
                    CONF_FAN_MODE_SELECT_ENTITY: select_entity,
                }
            )
        ],
    )
    runtime = FakeRuntime(hass, ["low", "high", "off"])
    manager = AutoFanFeatureManager(runtime, hass)
    number_adder, select_adder, _, _ = _register(hass, runtime.unique_id)

    manager.ensure_entities()

    thresholds = _thresholds(number_adder.entities)
    assert {e._fan_mode for e in thresholds} == {"quiet", "turbo"}  # noqa: SLF001
    assert select_adder.entities[0].options == ["quiet", "turbo"]


def test_reconcile_removes_number_for_disappeared_fan_mode() -> None:
    """A fan_mode that disappears from the underlying loses its number."""
    hass = FakeHass()
    runtime = FakeRuntime(hass, ["low", "high"])
    manager = AutoFanFeatureManager(runtime, hass)
    _register(hass, runtime.unique_id)

    manager.ensure_entities()
    assert manager._created_number_fan_modes == {"low", "high"}  # noqa: SLF001

    runtime.underlying_fan_modes = ["low"]
    manager.ensure_entities()

    assert manager._created_number_fan_modes == {"low"}  # noqa: SLF001


def test_entities_link_to_source_device_without_copying_identity() -> None:
    """Entities attach to the VTherm DeviceEntry, never copy its device_info."""
    hass = FakeHass()
    runtime = FakeRuntime(hass, ["low", "high", "off"])
    manager = AutoFanFeatureManager(runtime, hass)

    sentinel = object()
    manager._resolve_device_entry = lambda: sentinel  # noqa: SLF001

    number_adder, select_adder, switch_adder, sensor_adder = _register(
        hass, runtime.unique_id
    )

    manager.ensure_entities()

    created = (
        number_adder.entities
        + select_adder.entities
        + switch_adder.entities
        + sensor_adder.entities
    )
    assert created
    for entity in created:
        assert entity.device_entry is sentinel
        assert entity.device_info is None


def _settings_by_name(numbers: list) -> dict[str, object]:
    """Index the settings numbers by their translation name."""
    return {entity._attr_name: entity for entity in _settings(numbers)}  # noqa: SLF001


# Group 4: the two per-VTherm settings numbers.


def test_settings_numbers_expose_the_celsius_bounds_and_defaults() -> None:
    """The hysteresis and delay numbers report the metric bounds and defaults."""
    hass = FakeHass()
    runtime = FakeRuntime(hass, ["low", "high", "off"])
    manager = AutoFanFeatureManager(runtime, hass)
    number_adder, _, _, _ = _register(hass, runtime.unique_id)

    manager.ensure_entities()
    numbers = _settings_by_name(number_adder.entities)

    assert set(numbers) == {"Auto fan hysteresis", "Auto fan minimum delay"}

    hysteresis = numbers["Auto fan hysteresis"]
    assert hysteresis.native_min_value == 0.0
    assert hysteresis.native_max_value == 2.0
    assert hysteresis.native_step == 0.1
    assert hysteresis.native_value == 0.2
    assert hysteresis.native_unit_of_measurement == "°C"

    delay = numbers["Auto fan minimum delay"]
    assert delay.native_min_value == 0
    assert delay.native_max_value == 60
    assert delay.native_step == 1
    assert delay.native_value == 1
    assert delay.native_unit_of_measurement == "min"


def test_settings_numbers_follow_the_fahrenheit_unit() -> None:
    """A Fahrenheit runtime gets the Fahrenheit hysteresis pair, not the metric one."""
    hass = FakeHass("°F")
    runtime = FakeRuntime(hass, ["low", "high", "off"])
    manager = AutoFanFeatureManager(runtime, hass)
    number_adder, _, _, _ = _register(hass, runtime.unique_id)

    manager.ensure_entities()
    numbers = _settings_by_name(number_adder.entities)

    hysteresis = numbers["Auto fan hysteresis"]
    assert hysteresis.native_max_value == 3.6
    assert hysteresis.native_value == 0.4
    assert hysteresis.native_unit_of_measurement == "°F"

    # The delay is unit independent: minutes are minutes.
    delay = numbers["Auto fan minimum delay"]
    assert delay.native_max_value == 60
    assert delay.native_value == 1


def test_settings_numbers_exist_without_any_fan_mode() -> None:
    """Both settings numbers are created before the fan_modes guard."""
    hass = FakeHass()
    runtime = FakeRuntime(hass, [])
    manager = AutoFanFeatureManager(runtime, hass)
    number_adder, select_adder, _, _ = _register(hass, runtime.unique_id)

    manager.ensure_entities()

    assert set(_settings_by_name(number_adder.entities)) == {
        "Auto fan hysteresis",
        "Auto fan minimum delay",
    }
    assert _thresholds(number_adder.entities) == []
    assert select_adder.entities == []


def test_settings_numbers_are_not_duplicated() -> None:
    """Neither a second call nor a late fan_modes publication duplicates them."""
    hass = FakeHass()
    runtime = FakeRuntime(hass, [])
    manager = AutoFanFeatureManager(runtime, hass)
    number_adder, _, _, _ = _register(hass, runtime.unique_id)

    manager.ensure_entities()
    manager.ensure_entities()
    assert len(_settings(number_adder.entities)) == 2

    runtime.underlying_fan_modes = ["low", "high", "off"]
    manager.ensure_entities()

    assert len(_settings(number_adder.entities)) == 2
    assert len(_thresholds(number_adder.entities)) == 2


async def test_restored_settings_are_used_instead_of_the_defaults() -> None:
    """A restored value reaches the manager, which reads it back."""
    hass = FakeHass()
    runtime = FakeRuntime(hass, ["low", "high", "off"])
    manager = AutoFanFeatureManager(runtime, hass)
    number_adder, _, _, _ = _register(hass, runtime.unique_id)

    manager.ensure_entities()
    numbers = _settings_by_name(number_adder.entities)

    for name, stored in (("Auto fan hysteresis", 1.5), ("Auto fan minimum delay", 7)):
        entity = numbers[name]
        entity.hass = hass

        async def last_number_data(value=stored):
            return _RestoredNumber(value)

        entity.async_get_last_number_data = last_number_data
        await entity.async_added_to_hass()

    assert manager._hysteresis() == 1.5  # noqa: SLF001
    assert manager._min_delay() == 7  # noqa: SLF001


class _RestoredNumber:
    """Minimal stand-in for HA's stored number data."""

    def __init__(self, native_value: float) -> None:
        """Store the value the recorder would return."""
        self.native_value = native_value


# Group 8: the Fahrenheit path end to end.


async def test_fahrenheit_path_end_to_end() -> None:
    """A °F runtime exposes the Fahrenheit hysteresis and an unchanged delay.

    The whole path is walked: the entities are created, registered in the
    bucket, read back by the manager and reported in the published section.
    """
    hass = FakeHass("°F")
    runtime = FakeRuntime(hass, ["low", "high", "off"])
    manager = AutoFanFeatureManager(runtime, hass)
    number_adder, _, _, _ = _register(hass, runtime.unique_id)

    manager.ensure_entities()
    numbers = _settings_by_name(number_adder.entities)

    # Fahrenheit bounds, default and step for the hysteresis.
    hysteresis = numbers["Auto fan hysteresis"]
    assert hysteresis.native_min_value == 0.0
    assert hysteresis.native_max_value == 3.6
    assert hysteresis.native_step == 0.1
    assert hysteresis.native_value == 0.4
    assert hysteresis.native_unit_of_measurement == "°F"

    # The delay is unit independent: exactly the same numbers as in Celsius.
    delay = numbers["Auto fan minimum delay"]
    assert delay.native_min_value == 0
    assert delay.native_max_value == 60
    assert delay.native_step == 1
    assert delay.native_value == 1
    assert delay.native_unit_of_measurement == "min"

    # Registering the entities is what makes the manager read them back.
    for entity in numbers.values():
        entity.hass = hass

        async def last_number_data():
            return None

        entity.async_get_last_number_data = last_number_data
        await entity.async_added_to_hass()

    assert manager._hysteresis() == 0.4  # noqa: SLF001
    assert manager._min_delay() == 1  # noqa: SLF001

    section = manager._section()  # noqa: SLF001
    assert section["effective_hysteresis"] == 0.4
    assert section["effective_min_delay"] == 1


def _publish(hass: FakeHass, uid: str, adders) -> list:
    number_adder, select_adder, switch_adder, sensor_adder = adders
    bucket = entity_bucket(hass, uid)
    for entity in _thresholds(number_adder.entities):
        bucket["numbers"][entity._fan_mode] = entity  # noqa: SLF001
    settings = _settings_by_name(number_adder.entities)
    bucket["hysteresis"] = settings["Auto fan hysteresis"]
    bucket["min_delay"] = settings["Auto fan minimum delay"]
    (bucket["select"],) = select_adder.entities
    (bucket["switch"],) = switch_adder.entities
    (bucket["sensor"],) = sensor_adder.entities
    return [entity for adder in adders for entity in adder.entities]


def test_reloaded_vtherm_adopts_the_live_entities() -> None:
    hass = FakeHass()
    runtime = FakeRuntime(hass, ["low", "high", "off"])
    adders = _register(hass, runtime.unique_id)
    AutoFanFeatureManager(runtime, hass).ensure_entities()
    live = _publish(hass, runtime.unique_id, adders)

    reloaded = AutoFanFeatureManager(FakeRuntime(hass, ["low", "high", "off"]), hass)
    reloaded.ensure_entities()

    assert [entity for adder in adders for entity in adder.entities] == live
    assert all(entity._manager is reloaded for entity in live)  # noqa: SLF001


def test_entities_removed_with_the_plugin_are_created_again() -> None:
    hass = FakeHass()
    runtime = FakeRuntime(hass, ["low", "high", "off"])
    adders = _register(hass, runtime.unique_id)
    AutoFanFeatureManager(runtime, hass).ensure_entities()
    removed = _publish(hass, runtime.unique_id, adders)
    entities_registry(hass).pop(runtime.unique_id)

    reloaded = AutoFanFeatureManager(FakeRuntime(hass, ["low", "high", "off"]), hass)
    reloaded.ensure_entities()

    created = [
        entity for adder in adders for entity in adder.entities if entity not in removed
    ]
    assert len(created) == len(removed)
    assert all(entity._manager is reloaded for entity in created)  # noqa: SLF001
