"""Threshold ``number`` platform for the auto fan plugin.

One number entity is created per underlying ``fan_mode``. It holds the
temperature gap above which that fan_mode becomes a candidate. A value of ``0``
means the fan_mode does not participate in the auto fan.
"""

from __future__ import annotations

from homeassistant.components.number import (
    NumberMode,
    RestoreNumber,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.util import slugify

from vtherm_api.log_collector import get_vtherm_logger

from .const import (
    CONF_TARGET_VTHERM,
    DEFAULT_HYSTERESIS_CELSIUS,
    DEFAULT_HYSTERESIS_FAHRENHEIT,
    DEFAULT_MIN_DELAY_MINUTES,
    ENTITY_HYSTERESIS,
    ENTITY_MIN_DELAY,
    ENTITY_THRESHOLD_PREFIX,
    HYSTERESIS_MAX_CELSIUS,
    HYSTERESIS_MAX_FAHRENHEIT,
    HYSTERESIS_MIN,
    HYSTERESIS_STEP,
    MIN_DELAY_MAX,
    MIN_DELAY_MIN,
    MIN_DELAY_STEP,
    PLATFORM_NUMBER,
    THRESHOLD_MAX,
    THRESHOLD_MIN,
    THRESHOLD_STEP,
)
from .manager import AutoFanFeatureManager
from .registry import (
    ManagerBoundEntity,
    add_entities_registry,
    entity_bucket,
    get_manager,
)

_LOGGER = get_vtherm_logger(__name__)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Register the number add-entities callback for the target VTherm."""
    target_uid = entry.data.get(CONF_TARGET_VTHERM)
    if target_uid is None:
        return

    add_entities_registry(hass).setdefault(target_uid, {})[
        PLATFORM_NUMBER
    ] = async_add_entities

    manager = get_manager(hass, target_uid)
    if manager is not None:
        manager.ensure_entities()


class ThresholdNumber(ManagerBoundEntity, RestoreNumber):
    """Temperature-gap threshold for a single fan_mode."""

    _attr_entity_category = EntityCategory.CONFIG
    _attr_has_entity_name = True
    _attr_native_min_value = THRESHOLD_MIN
    _attr_native_max_value = THRESHOLD_MAX
    _attr_native_step = THRESHOLD_STEP
    _attr_mode = NumberMode.BOX
    _attr_should_poll = False

    def __init__(
        self,
        manager: AutoFanFeatureManager,
        fan_mode: str,
        default_value: float,
        unit: str,
    ) -> None:
        """Initialize the threshold number for a fan_mode."""
        self._manager = manager
        self._fan_mode = fan_mode
        self._default_value = default_value
        self._attr_native_unit_of_measurement = unit
        self._attr_native_value = default_value
        self._attr_name = f"Fan mode threshold {fan_mode}"
        self._attr_unique_id = (
            f"{manager.vtherm_unique_id}_{ENTITY_THRESHOLD_PREFIX}_"
            f"{slugify(fan_mode)}"
        )
        self.device_entry = manager.device_entry

    async def async_added_to_hass(self) -> None:
        """Restore the previous value and register with the manager."""
        await super().async_added_to_hass()
        last = await self.async_get_last_number_data()
        if last is not None and last.native_value is not None:
            self._attr_native_value = last.native_value
        entity_bucket(self.hass, self._manager.vtherm_unique_id)["numbers"][
            self._fan_mode
        ] = self

    async def async_will_remove_from_hass(self) -> None:
        """Unregister from the manager, unless a newer number took the slot."""
        bucket = entity_bucket(self.hass, self._manager.vtherm_unique_id)["numbers"]
        if bucket.get(self._fan_mode) is self:
            del bucket[self._fan_mode]

    async def async_set_native_value(self, value: float) -> None:
        """Update the threshold and re-evaluate the auto fan."""
        self._attr_native_value = value
        self.async_write_ha_state()
        await self._manager.on_config_changed()


class AutoFanHysteresisNumber(ManagerBoundEntity, RestoreNumber):
    """Release-only hysteresis band applied to the auto fan selection."""

    _attr_entity_category = EntityCategory.CONFIG
    _attr_has_entity_name = True
    _attr_mode = NumberMode.BOX
    _attr_should_poll = False
    _attr_native_min_value = HYSTERESIS_MIN
    _attr_native_step = HYSTERESIS_STEP

    def __init__(self, manager: AutoFanFeatureManager, unit: str) -> None:
        """Initialize the hysteresis number for the runtime temperature unit."""
        self._manager = manager
        self._is_fahrenheit = manager.is_fahrenheit
        default = (
            DEFAULT_HYSTERESIS_FAHRENHEIT
            if self._is_fahrenheit
            else DEFAULT_HYSTERESIS_CELSIUS
        )
        self._attr_native_max_value = (
            HYSTERESIS_MAX_FAHRENHEIT if self._is_fahrenheit else HYSTERESIS_MAX_CELSIUS
        )
        self._attr_native_unit_of_measurement = unit
        self._attr_native_value = default
        self._attr_name = "Auto fan hysteresis"
        self._attr_unique_id = f"{manager.vtherm_unique_id}_{ENTITY_HYSTERESIS}"
        self.device_entry = manager.device_entry

    async def async_added_to_hass(self) -> None:
        """Restore the previous value and register with the manager."""
        await super().async_added_to_hass()
        last = await self.async_get_last_number_data()
        if last is not None and last.native_value is not None:
            self._attr_native_value = last.native_value
        entity_bucket(self.hass, self._manager.vtherm_unique_id)["hysteresis"] = self

    async def async_will_remove_from_hass(self) -> None:
        """Unregister from the manager."""
        bucket = entity_bucket(self.hass, self._manager.vtherm_unique_id)
        if bucket.get("hysteresis") is self:
            bucket["hysteresis"] = None

    async def async_set_native_value(self, value: float) -> None:
        """Update the hysteresis and re-evaluate the auto fan."""
        self._attr_native_value = value
        self.async_write_ha_state()
        await self._manager.on_config_changed()


class AutoFanMinDelayNumber(ManagerBoundEntity, RestoreNumber):
    """Minimum delay between two auto fan fan_mode changes."""

    _attr_entity_category = EntityCategory.CONFIG
    _attr_has_entity_name = True
    _attr_mode = NumberMode.BOX
    _attr_should_poll = False
    _attr_native_min_value = MIN_DELAY_MIN
    _attr_native_max_value = MIN_DELAY_MAX
    _attr_native_step = MIN_DELAY_STEP
    _attr_native_unit_of_measurement = "min"

    def __init__(
        self,
        manager: AutoFanFeatureManager,
        default_value: int = DEFAULT_MIN_DELAY_MINUTES,
    ) -> None:
        """Initialize the minimum-delay number."""
        self._manager = manager
        self._default_value = default_value
        self._attr_native_value = default_value
        self._attr_name = "Auto fan minimum delay"
        self._attr_unique_id = f"{manager.vtherm_unique_id}_{ENTITY_MIN_DELAY}"
        self.device_entry = manager.device_entry

    async def async_added_to_hass(self) -> None:
        """Restore the previous value and register with the manager."""
        await super().async_added_to_hass()
        last = await self.async_get_last_number_data()
        if last is not None and last.native_value is not None:
            self._attr_native_value = int(last.native_value)
        entity_bucket(self.hass, self._manager.vtherm_unique_id)["min_delay"] = self

    async def async_will_remove_from_hass(self) -> None:
        """Unregister from the manager."""
        bucket = entity_bucket(self.hass, self._manager.vtherm_unique_id)
        if bucket.get("min_delay") is self:
            bucket["min_delay"] = None

    async def async_set_native_value(self, value: float) -> None:
        """Update the minimum delay and re-evaluate the auto fan."""
        self._attr_native_value = int(value)
        self.async_write_ha_state()
        await self._manager.on_config_changed()
