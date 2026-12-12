"""Config flow for vtherm_auto_fan_extended."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigFlow
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import selector

from .config_store import validate_patterns
from .const import (
    CLIMATE_DOMAIN,
    CONF_EXCLUSION_PATTERNS,
    CONF_FAN_MODE_SELECT_ENTITY,
    CONF_TARGET_VTHERM,
    DEFAULT_EXCLUSION_PATTERNS,
    DOMAIN,
    FAN_MODE_SOURCE_DOMAINS,
)


def _patterns_selector(options: list[str]) -> selector.SelectSelector:
    """Build the multi-value selector for the exclusion patterns."""
    return selector.SelectSelector(
        selector.SelectSelectorConfig(
            options=list(options),
            multiple=True,
            custom_value=True,
            mode=selector.SelectSelectorMode.DROPDOWN,
        )
    )


def _select_field(current: str | None) -> vol.Marker:
    """Declare the optional fan-mode source field, prefilled when known."""
    if current is None:
        return vol.Optional(CONF_FAN_MODE_SELECT_ENTITY)
    return vol.Optional(
        CONF_FAN_MODE_SELECT_ENTITY,
        description={"suggested_value": current},
    )


def _select_selector() -> selector.EntitySelector:
    """Build the entity selector for the optional fan-mode source entity.

    The domain restriction is the form's half of the rule the card enforces
    through the shared validation: a climate or a sensor is not a fan-mode list.
    Both accepted domains expose the list in ``options`` and a ``select_option``
    service taking ``option``, so the rest of the code is domain-agnostic.
    """
    return selector.EntitySelector(
        selector.EntitySelectorConfig(domain=list(FAN_MODE_SOURCE_DOMAINS))
    )


def _user_schema() -> vol.Schema:
    """Build the initial config schema.

    The fan-mode select sits ahead of the exclusion patterns so both steps read
    target, select, patterns, and the new setting is reached before the field a
    user is most likely to edit last.
    """
    return vol.Schema(
        {
            vol.Required(CONF_TARGET_VTHERM): selector.EntitySelector(
                selector.EntitySelectorConfig(domain=CLIMATE_DOMAIN)
            ),
            _select_field(None): _select_selector(),
            vol.Optional(
                CONF_EXCLUSION_PATTERNS,
                default=list(DEFAULT_EXCLUSION_PATTERNS),
            ): _patterns_selector(DEFAULT_EXCLUSION_PATTERNS),
        }
    )


def _reconfigure_schema(
    current: list[str], select_entity: str | None
) -> vol.Schema:
    """Build the reconfigure schema in the same order as the creation form."""
    return vol.Schema(
        {
            _select_field(select_entity): _select_selector(),
            vol.Optional(
                CONF_EXCLUSION_PATTERNS,
                default=list(current),
            ): _patterns_selector(current),
        }
    )


class AutoFanConfigFlow(ConfigFlow, domain=DOMAIN):
    """Manage Auto Fan plugin config entries."""

    VERSION = 1

    def is_matching(self, other_flow: "AutoFanConfigFlow") -> bool:
        """Return True if the other flow targets the same entry."""
        return other_flow.unique_id == self.unique_id

    async def async_step_user(self, user_input: dict[str, Any] | None = None):
        """Pick the target over_climate VTherm to attach the auto fan to."""
        if user_input is not None:
            patterns = user_input.get(
                CONF_EXCLUSION_PATTERNS, list(DEFAULT_EXCLUSION_PATTERNS)
            )
            if errors := validate_patterns(patterns):
                return self.async_show_form(
                    step_id="user",
                    data_schema=_user_schema(),
                    errors=errors,
                )

            entity_id = user_input[CONF_TARGET_VTHERM]
            registry = er.async_get(self.hass)
            reg_entry = registry.async_get(entity_id)
            if reg_entry is None or reg_entry.unique_id is None:
                return self.async_show_form(
                    step_id="user",
                    data_schema=_user_schema(),
                    errors={CONF_TARGET_VTHERM: "invalid_entity"},
                )

            target_unique_id = reg_entry.unique_id
            await self.async_set_unique_id(f"{DOMAIN}-{target_unique_id}")
            self._abort_if_unique_id_configured()

            state = self.hass.states.get(entity_id)
            title = state.name if state is not None else entity_id
            data: dict[str, Any] = {
                CONF_TARGET_VTHERM: target_unique_id,
                CONF_EXCLUSION_PATTERNS: patterns,
            }
            select_entity = user_input.get(CONF_FAN_MODE_SELECT_ENTITY)
            if select_entity:
                data[CONF_FAN_MODE_SELECT_ENTITY] = select_entity
            return self.async_create_entry(title=title, data=data)

        return self.async_show_form(step_id="user", data_schema=_user_schema())

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None):
        """Edit the exclusion patterns and the fan-mode source (target fixed)."""
        entry = self._get_reconfigure_entry()
        current = entry.data.get(
            CONF_EXCLUSION_PATTERNS, list(DEFAULT_EXCLUSION_PATTERNS)
        )
        current_select = entry.data.get(CONF_FAN_MODE_SELECT_ENTITY) or None

        if user_input is not None:
            patterns = user_input.get(CONF_EXCLUSION_PATTERNS, list(current))
            if errors := validate_patterns(patterns):
                select_entity = user_input.get(CONF_FAN_MODE_SELECT_ENTITY)
                return self.async_show_form(
                    step_id="reconfigure",
                    data_schema=_reconfigure_schema(
                        patterns, select_entity or current_select
                    ),
                    errors=errors,
                )

            data = {**entry.data, CONF_EXCLUSION_PATTERNS: patterns}
            select_entity = user_input.get(CONF_FAN_MODE_SELECT_ENTITY)
            if select_entity:
                data[CONF_FAN_MODE_SELECT_ENTITY] = select_entity
            else:
                data.pop(CONF_FAN_MODE_SELECT_ENTITY, None)
            return self.async_update_reload_and_abort(entry, data=data)

        return self.async_show_form(
            step_id="reconfigure",
            data_schema=_reconfigure_schema(current, current_select),
        )

