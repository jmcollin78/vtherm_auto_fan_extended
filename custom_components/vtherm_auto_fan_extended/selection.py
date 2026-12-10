"""Pure business logic for the threshold-based auto fan.

This module contains framework-agnostic helpers that classify fan modes,
compute best-effort default thresholds and select the fan mode to apply from a
temperature gap. It is deliberately free of any Home Assistant dependency so it
can be unit tested in isolation.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from .const import (
    DEFAULT_THRESHOLD_END_CELSIUS,
    DEFAULT_THRESHOLD_END_FAHRENHEIT,
    DEFAULT_THRESHOLD_START_CELSIUS,
    DEFAULT_THRESHOLD_START_FAHRENHEIT,
    REST_MODE_PRIORITY,
    THRESHOLD_DISABLED,
    VTHERM_HVAC_MODE_HEAT,
    VTHERM_HVAC_MODE_OFF,
)

#: Select states that carry no options to read.
UNUSABLE_SELECT_STATES = frozenset({"unavailable", "unknown"})


@dataclass(frozen=True)
class FanModeSource:
    """The fan modes in force for one cycle and the entity that owns them.

    ``source`` is the entity the options were read from and ``destination`` the
    entity the chosen mode is written to. They name the same entity today; they
    are carried apart so a later split stays a local change here.
    """

    options: tuple[str, ...]
    source: str | None
    destination: str | None


def resolve_fan_mode_source(
    select_entity_id: str | None,
    select_state: str | None,
    select_options: list[str] | tuple[str, ...] | None,
    climate_entity_id: str | None,
    climate_fan_modes: list[str] | tuple[str, ...] | None,
) -> FanModeSource:
    """Resolve which entity supplies the fan modes of this cycle.

    A declared ``select`` or ``input_select`` entity wins only when it is
    usable: its state is known and its option list is not empty. Otherwise the
    underlying climate supplies the list. The destination always names the
    winning entity, even when that entity offers no mode at all, so a caller
    can tell "no list" apart from "nothing configured".
    """
    options = tuple(select_options or ())
    if (
        select_entity_id
        and select_state is not None
        and select_state not in UNUSABLE_SELECT_STATES
        and options
    ):
        return FanModeSource(
            options=options,
            source=select_entity_id,
            destination=select_entity_id,
        )

    return FanModeSource(
        options=tuple(climate_fan_modes or ()),
        source=climate_entity_id,
        destination=climate_entity_id,
    )


def compile_exclusion_patterns(patterns: list[str]) -> list[re.Pattern[str]]:
    """Compile the exclusion patterns, ignoring case."""
    return [re.compile(pattern, re.IGNORECASE) for pattern in patterns]


def is_participant(
    fan_mode: str, exclusion_patterns: list[re.Pattern[str]]
) -> bool:
    """Return True when the fan_mode is a candidate activation speed.

    A fan_mode is excluded when at least one exclusion pattern matches it
    entirely (``re.fullmatch``).
    """
    candidate = fan_mode.strip()
    return not any(
        pattern.fullmatch(candidate) for pattern in exclusion_patterns
    )


def filter_participants(
    fan_modes: list[str], exclusion_patterns: list[re.Pattern[str]]
) -> list[str]:
    """Return the fan_modes that participate as activation speeds, in order."""
    return [
        fan_mode
        for fan_mode in fan_modes
        if is_participant(fan_mode, exclusion_patterns)
    ]


def compute_default_thresholds(
    fan_modes: list[str],
    exclusion_patterns: list[re.Pattern[str]],
    is_fahrenheit: bool = False,
) -> dict[str, float]:
    """Compute best-effort default thresholds for the participant fan modes.

    Only participant fan modes (those not matched by any exclusion pattern)
    receive a threshold; they are spread linearly, in list order, between
    ``START`` and ``END`` (depending on the unit). Non-participant fan modes are
    absent from the returned mapping (no threshold number is created for them).
    """
    if is_fahrenheit:
        start = DEFAULT_THRESHOLD_START_FAHRENHEIT
        end = DEFAULT_THRESHOLD_END_FAHRENHEIT
    else:
        start = DEFAULT_THRESHOLD_START_CELSIUS
        end = DEFAULT_THRESHOLD_END_CELSIUS

    participants = filter_participants(fan_modes, exclusion_patterns)
    count = len(participants)

    thresholds: dict[str, float] = {}
    for index, mode in enumerate(participants):
        if count == 1:
            value = start
        else:
            value = start + (end - start) * index / (count - 1)
        thresholds[mode] = round(value, 1)

    return thresholds


def compute_default_rest_mode(fan_modes: list[str]) -> str | None:
    """Return the default rest fan_mode for the given fan modes.

    Picks the first fan_mode found following the rest priority order, falling
    back to the first available fan_mode.
    """
    if not fan_modes:
        return None

    lowered = {mode.lower(): mode for mode in fan_modes}
    for candidate in REST_MODE_PRIORITY:
        if candidate in lowered:
            return lowered[candidate]

    return fan_modes[0]


def is_coherence_guard(dtemp: float, hvac_mode: str | None) -> bool:
    """Return True when the fan must not be pushed against the current need.

    The guard answers the heating/cooling coherence question on its own, so the
    selection and the delay gate of the manager can never diverge on it.
    """
    return (
        hvac_mode == VTHERM_HVAC_MODE_OFF
        or (hvac_mode == VTHERM_HVAC_MODE_HEAT and dtemp < 0)
        or (hvac_mode != VTHERM_HVAC_MODE_HEAT and dtemp > 0)
    )


def select_fan_mode(
    dtemp: float,
    thresholds: dict[str, float | None],
    rest_mode: str | None,
    hvac_mode: str | None,
    active_fan_mode: str | None = None,
    hysteresis: float = 0.0,
) -> str | None:
    """Select the fan_mode to apply from the temperature gap.

    - Applies the heating/cooling coherence guard (never push the fan against
      the current need), returning the rest mode in that case.
    - Otherwise selects, among the modes whose threshold is a known value and
      strictly positive, the one with the greatest threshold lower than or
      equal to ``|dtemp|``.
    - Holds the applied mode inside a release-only band: when ``active_fan_mode``
      is known, carries a known positive threshold ``T_active`` greater than the
      best candidate, and ``|dtemp|`` is still at least ``T_active - hysteresis``,
      the applied mode is kept instead. A rise is therefore still decided by the
      thresholds alone, and ``hysteresis = 0`` collapses the band to nothing.
    - Falls back to the rest mode when no active threshold qualifies.

    A ``None`` threshold is an unknown value, not an inactive one: it never
    activates its fan mode.
    """
    if is_coherence_guard(dtemp, hvac_mode):
        return rest_mode

    abs_dtemp = abs(dtemp)
    best_mode: str | None = None
    best_threshold = THRESHOLD_DISABLED

    for mode, threshold in thresholds.items():
        if threshold is None:
            continue
        if threshold > THRESHOLD_DISABLED and threshold <= abs_dtemp:
            if best_mode is None or threshold > best_threshold:
                best_mode = mode
                best_threshold = threshold

    active_threshold = (
        thresholds.get(active_fan_mode) if active_fan_mode is not None else None
    )
    if (
        active_threshold is not None
        and active_threshold > THRESHOLD_DISABLED
        and active_threshold > best_threshold
        and abs_dtemp >= active_threshold - hysteresis
    ):
        return active_fan_mode

    return best_mode if best_mode is not None else rest_mode
