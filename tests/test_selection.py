"""Unit tests for the pure threshold-based auto fan selection logic."""

from __future__ import annotations

import pytest

from custom_components.vtherm_auto_fan_extended.const import (
    DEFAULT_EXCLUSION_PATTERNS,
    VTHERM_HVAC_MODE_COOL,
    VTHERM_HVAC_MODE_HEAT,
    VTHERM_HVAC_MODE_OFF,
)
from custom_components.vtherm_auto_fan_extended.selection import (
    FanModeSource,
    compile_exclusion_patterns,
    compute_default_rest_mode,
    compute_default_thresholds,
    is_coherence_guard,
    is_participant,
    resolve_fan_mode_source,
    select_fan_mode,
)

PATTERNS = compile_exclusion_patterns(DEFAULT_EXCLUSION_PATTERNS)


# ---------------------------------------------------------------------------
# is_participant
# ---------------------------------------------------------------------------
@pytest.mark.parametrize(
    "fan_mode, expected",
    [
        ("on_low", True),
        ("on_high", True),
        ("auto_low", False),
        ("auto_high", False),
        ("auto", False),
        ("off", False),
        ("quiet", True),
        ("low", True),
        ("turbo", True),
        ("on", False),
        ("sleep", False),
        ("circulate", False),
        ("HIGH", True),
        ("Off", False),
    ],
)
def test_is_participant(fan_mode, expected) -> None:
    """Fan modes are classified as participants or not."""
    assert is_participant(fan_mode, PATTERNS) is expected


# ---------------------------------------------------------------------------
# compute_default_thresholds
# ---------------------------------------------------------------------------
def test_default_thresholds_on_off_example() -> None:
    """The on_low/on_high example from the spec (2 participants, °C)."""
    fan_modes = ["on_low", "on_high", "auto_low", "auto_high", "off"]
    thresholds = compute_default_thresholds(fan_modes, PATTERNS, is_fahrenheit=False)
    assert thresholds == {
        "on_low": 1.0,
        "on_high": 3.0,
    }


def test_default_thresholds_seven_participants_example() -> None:
    """The 7-participant example from the spec (°C)."""
    fan_modes = [
        "auto",
        "quiet",
        "low",
        "medlow",
        "medium",
        "medhigh",
        "high",
        "turbo",
    ]
    thresholds = compute_default_thresholds(fan_modes, PATTERNS, is_fahrenheit=False)
    assert "auto" not in thresholds
    assert thresholds["quiet"] == 1.0
    assert thresholds["low"] == 1.3
    assert thresholds["medlow"] == 1.7
    assert thresholds["medium"] == 2.0
    assert thresholds["medhigh"] == 2.3
    assert thresholds["high"] == 2.7
    assert thresholds["turbo"] == 3.0


def test_default_thresholds_single_participant() -> None:
    """A single participant gets the START bound."""
    thresholds = compute_default_thresholds(["off", "low", "auto"], PATTERNS)
    assert thresholds == {"low": 1.0}


def test_default_thresholds_fahrenheit_bounds() -> None:
    """Fahrenheit bounds are used when requested."""
    thresholds = compute_default_thresholds(
        ["low", "high"], PATTERNS, is_fahrenheit=True
    )
    assert thresholds == {"low": 2.0, "high": 6.0}


def test_default_thresholds_empty() -> None:
    """An empty fan_modes list yields an empty mapping."""
    assert compute_default_thresholds([], PATTERNS) == {}


# ---------------------------------------------------------------------------
# compute_default_rest_mode
# ---------------------------------------------------------------------------
def test_default_rest_mode_prefers_quiet() -> None:
    """quiet is chosen when sleep is absent."""
    fan_modes = ["auto", "quiet", "low", "medium", "high", "turbo"]
    assert compute_default_rest_mode(fan_modes) == "quiet"


def test_default_rest_mode_falls_back_to_off() -> None:
    """off is chosen for the on_low/on_high example."""
    fan_modes = ["on_low", "on_high", "auto_low", "auto_high", "off"]
    assert compute_default_rest_mode(fan_modes) == "off"


def test_default_rest_mode_falls_back_to_first() -> None:
    """The first fan_mode is used when no priority mode is present."""
    fan_modes = ["on_low", "on_high"]
    assert compute_default_rest_mode(fan_modes) == "on_low"


def test_default_rest_mode_empty() -> None:
    """An empty list has no rest mode."""
    assert compute_default_rest_mode([]) is None


# ---------------------------------------------------------------------------
# select_fan_mode
# ---------------------------------------------------------------------------
@pytest.fixture
def on_off_thresholds() -> dict[str, float]:
    """Thresholds from the concrete spec example."""
    return {
        "on_low": 1.0,
        "on_high": 2.5,
        "auto_low": 0.0,
        "auto_high": 0.0,
        "off": 0.0,
    }


@pytest.mark.parametrize(
    "dtemp, expected",
    [
        (0.5, "off"),
        (1.8, "on_low"),
        (3.0, "on_high"),
    ],
)
def test_select_fan_mode_spec_example(on_off_thresholds, dtemp, expected) -> None:
    """The concrete spec example selection table (heating)."""
    result = select_fan_mode(
        dtemp, on_off_thresholds, "off", VTHERM_HVAC_MODE_HEAT
    )
    assert result == expected


def test_select_fan_mode_exact_threshold_is_included(on_off_thresholds) -> None:
    """A gap exactly equal to a threshold activates that mode."""
    result = select_fan_mode(
        1.0, on_off_thresholds, "off", VTHERM_HVAC_MODE_HEAT
    )
    assert result == "on_low"


def test_select_fan_mode_heat_negative_gap_returns_rest(on_off_thresholds) -> None:
    """In heating a negative gap (room warmer) returns the rest mode."""
    result = select_fan_mode(
        -3.0, on_off_thresholds, "off", VTHERM_HVAC_MODE_HEAT
    )
    assert result == "off"


def test_select_fan_mode_cool_positive_gap_returns_rest(on_off_thresholds) -> None:
    """In cooling a positive gap (room cooler) returns the rest mode."""
    result = select_fan_mode(
        3.0, on_off_thresholds, "off", VTHERM_HVAC_MODE_COOL
    )
    assert result == "off"


def test_select_fan_mode_cool_negative_gap_activates(on_off_thresholds) -> None:
    """In cooling a negative gap (room warmer) activates the fan."""
    result = select_fan_mode(
        -3.0, on_off_thresholds, "off", VTHERM_HVAC_MODE_COOL
    )
    assert result == "on_high"


@pytest.mark.parametrize("hvac_mode", ["fan_only", "dry"])
def test_select_fan_mode_non_heat_positive_gap_returns_rest(
    on_off_thresholds, hvac_mode
) -> None:
    """Non-heating modes with a positive gap (room colder) return the rest mode."""
    result = select_fan_mode(3.0, on_off_thresholds, "off", hvac_mode)
    assert result == "off"


@pytest.mark.parametrize("hvac_mode", ["fan_only", "dry"])
def test_select_fan_mode_non_heat_negative_gap_activates(
    on_off_thresholds, hvac_mode
) -> None:
    """Non-heating modes with a negative gap (room warmer) activate the fan."""
    result = select_fan_mode(-3.0, on_off_thresholds, "off", hvac_mode)
    assert result == "on_high"


def test_select_fan_mode_off_returns_rest(on_off_thresholds) -> None:
    """When HVAC is off the rest mode is always returned."""
    result = select_fan_mode(
        5.0, on_off_thresholds, "off", VTHERM_HVAC_MODE_OFF
    )
    assert result == "off"


def test_select_fan_mode_all_disabled_returns_rest() -> None:
    """When every threshold is 0 the rest mode is always applied."""
    thresholds = {"off": 0.0, "low": 0.0}
    result = select_fan_mode(5.0, thresholds, "off", VTHERM_HVAC_MODE_HEAT)
    assert result == "off"


def test_select_fan_mode_ignores_unknown_thresholds() -> None:
    """An unknown threshold never qualifies, even when its gap is large."""
    thresholds: dict[str, float | None] = {"low": None, "off": 0.0}
    result = select_fan_mode(5.0, thresholds, "off", VTHERM_HVAC_MODE_HEAT)
    assert result == "off"


def test_select_fan_mode_unknown_does_not_hide_a_known_threshold() -> None:
    """A known threshold still activates next to an unknown one."""
    thresholds: dict[str, float | None] = {"low": None, "high": 2.5, "off": 0.0}
    result = select_fan_mode(3.0, thresholds, "off", VTHERM_HVAC_MODE_HEAT)
    assert result == "high"


# ---------------------------------------------------------------------------
# is_coherence_guard
# ---------------------------------------------------------------------------
@pytest.mark.parametrize(
    "dtemp, hvac_mode, expected",
    [
        (5.0, VTHERM_HVAC_MODE_OFF, True),
        (-5.0, VTHERM_HVAC_MODE_OFF, True),
        (0.0, VTHERM_HVAC_MODE_OFF, True),
        (1.0, VTHERM_HVAC_MODE_HEAT, False),
        (-1.0, VTHERM_HVAC_MODE_HEAT, True),
        (0.0, VTHERM_HVAC_MODE_HEAT, False),
        (1.0, VTHERM_HVAC_MODE_COOL, True),
        (-1.0, VTHERM_HVAC_MODE_COOL, False),
        (1.0, "fan_only", True),
        (-1.0, "dry", False),
        (1.0, None, True),
        (-1.0, None, False),
    ],
)
def test_is_coherence_guard(dtemp, hvac_mode, expected) -> None:
    """The guard answers the coherence question on its own."""
    assert is_coherence_guard(dtemp, hvac_mode) is expected


@pytest.mark.parametrize(
    "dtemp, hvac_mode",
    [
        (-3.0, VTHERM_HVAC_MODE_HEAT),
        (3.0, VTHERM_HVAC_MODE_COOL),
        (3.0, VTHERM_HVAC_MODE_OFF),
        (-3.0, VTHERM_HVAC_MODE_OFF),
        (3.0, "fan_only"),
        (3.0, None),
    ],
)
def test_guard_returns_rest_next_to_select_fan_mode(on_off_thresholds, dtemp, hvac_mode) -> None:
    """When the guard holds, select_fan_mode returns the rest mode, before any band."""
    assert is_coherence_guard(dtemp, hvac_mode) is True
    result = select_fan_mode(
        dtemp,
        on_off_thresholds,
        "off",
        hvac_mode,
        active_fan_mode="on_high",
        hysteresis=2.0,
    )
    assert result == "off"


# ---------------------------------------------------------------------------
# Hysteresis: the release-only band
# ---------------------------------------------------------------------------
@pytest.fixture
def two_speed_thresholds() -> dict[str, float]:
    """The two-speed lattice of the design truth table (T1 = 1, T2 = 3)."""
    return {"low": 1.0, "high": 3.0}


@pytest.mark.parametrize(
    "dtemp, active, expected",
    [
        (3.50, "low", "high"),
        (2.90, "high", "high"),
        (2.79, "high", "low"),
        (1.10, "low", "low"),
        (0.85, "low", "low"),
        (0.79, "low", "rest"),
        (1.10, "rest", "low"),
        (0.99, "rest", "rest"),
    ],
)
def test_select_fan_mode_hysteresis_truth_table(
    two_speed_thresholds, dtemp, active, expected
) -> None:
    """The eight-row truth table of design.md section 1, with H = 0.2."""
    result = select_fan_mode(
        dtemp,
        two_speed_thresholds,
        "rest",
        VTHERM_HVAC_MODE_HEAT,
        active_fan_mode=active,
        hysteresis=0.2,
    )
    assert result == expected


def test_select_fan_mode_retained_just_below_its_threshold(
    on_off_thresholds,
) -> None:
    """A mode is kept while the gap stays at or above threshold minus band."""
    result = select_fan_mode(
        2.4,
        on_off_thresholds,
        "off",
        VTHERM_HVAC_MODE_HEAT,
        active_fan_mode="on_high",
        hysteresis=0.2,
    )
    assert result == "on_high"


def test_select_fan_mode_released_below_the_band(on_off_thresholds) -> None:
    """Below the band the plain rule runs again."""
    result = select_fan_mode(
        2.2,
        on_off_thresholds,
        "off",
        VTHERM_HVAC_MODE_HEAT,
        active_fan_mode="on_high",
        hysteresis=0.2,
    )
    assert result == "on_low"


def test_select_fan_mode_rising_is_unaffected(two_speed_thresholds) -> None:
    """A rise happens exactly at the threshold, whatever the hysteresis."""
    result = select_fan_mode(
        3.0,
        two_speed_thresholds,
        "rest",
        VTHERM_HVAC_MODE_HEAT,
        active_fan_mode="low",
        hysteresis=2.0,
    )
    assert result == "high"


def test_select_fan_mode_retention_cannot_lower_the_selection(
    two_speed_thresholds,
) -> None:
    """The band never overrides a mode the gap now reaches higher than."""
    result = select_fan_mode(
        3.0,
        two_speed_thresholds,
        "rest",
        VTHERM_HVAC_MODE_HEAT,
        active_fan_mode="low",
        hysteresis=0.2,
    )
    assert result == "high"


def test_select_fan_mode_unknown_active_mode_is_ignored(
    on_off_thresholds,
) -> None:
    """An active mode without a known positive threshold cannot retain anything."""
    for active in (None, "off", "auto_low", "not_a_mode"):
        result = select_fan_mode(
            0.5,
            on_off_thresholds,
            "off",
            VTHERM_HVAC_MODE_HEAT,
            active_fan_mode=active,
            hysteresis=2.0,
        )
        assert result == "off"


def test_select_fan_mode_band_applies_in_cooling(on_off_thresholds) -> None:
    """The band is measured on the absolute gap, so cooling retains too."""
    result = select_fan_mode(
        -2.4,
        on_off_thresholds,
        "off",
        VTHERM_HVAC_MODE_COOL,
        active_fan_mode="on_high",
        hysteresis=0.2,
    )
    assert result == "on_high"


# ---------------------------------------------------------------------------
# Regression: the band is inert when disabled and never slows a rise
# ---------------------------------------------------------------------------
@pytest.mark.parametrize("hysteresis", [0.0])
def test_zero_hysteresis_changes_nothing(on_off_thresholds, hysteresis) -> None:
    """With a zero band every case matches the plain threshold rule exactly."""
    active_modes: list[str | None] = [
        None,
        "on_low",
        "on_high",
        "auto_low",
        "auto_high",
        "off",
        "not_a_mode",
    ]
    for index in range(-500, 501):
        dtemp = index / 100
        for hvac_mode in (
            VTHERM_HVAC_MODE_HEAT,
            VTHERM_HVAC_MODE_COOL,
            VTHERM_HVAC_MODE_OFF,
        ):
            expected = select_fan_mode(
                dtemp, on_off_thresholds, "off", hvac_mode
            )
            for active in active_modes:
                result = select_fan_mode(
                    dtemp,
                    on_off_thresholds,
                    "off",
                    hvac_mode,
                    active_fan_mode=active,
                    hysteresis=hysteresis,
                )
                assert result == expected, (dtemp, hvac_mode, active)


def test_hysteresis_never_delays_a_rise(two_speed_thresholds) -> None:
    """Whatever the band, a gap reaching a higher threshold selects that mode."""
    for index in range(0, 500):
        dtemp = index / 100
        plain = select_fan_mode(
            dtemp, two_speed_thresholds, "rest", VTHERM_HVAC_MODE_HEAT
        )
        for active in ("low", "high"):
            for hysteresis in (0.0, 0.2, 0.5, 1.0, 2.0):
                result = select_fan_mode(
                    dtemp,
                    two_speed_thresholds,
                    "rest",
                    VTHERM_HVAC_MODE_HEAT,
                    active_fan_mode=active,
                    hysteresis=hysteresis,
                )
                if result == active:
                    continue
                assert result == plain, (dtemp, active, hysteresis)


# ---------------------------------------------------------------------------
# resolve_fan_mode_source
# ---------------------------------------------------------------------------
SELECT = "select.airflow"
INPUT_SELECT = "input_select.airflow"
CLIMATE = "climate.living_room"
CLIMATE_MODES = ["off", "low", "high"]


@pytest.mark.parametrize(
    "select_state, select_options",
    [
        ("unavailable", ["quiet", "turbo"]),
        ("unknown", ["quiet", "turbo"]),
        ("quiet", []),
        ("quiet", None),
        (None, ["quiet", "turbo"]),
    ],
)
def test_source_falls_back_to_the_climate(select_state, select_options) -> None:
    """An unusable select never supplies the list; the climate does."""
    resolved = resolve_fan_mode_source(
        SELECT, select_state, select_options, CLIMATE, CLIMATE_MODES
    )
    assert resolved == FanModeSource(
        options=tuple(CLIMATE_MODES), source=CLIMATE, destination=CLIMATE
    )


def test_source_falls_back_when_no_select_is_declared() -> None:
    """With no select declared the climate is the only candidate."""
    resolved = resolve_fan_mode_source(
        None, None, None, CLIMATE, CLIMATE_MODES
    )
    assert resolved == FanModeSource(
        options=tuple(CLIMATE_MODES), source=CLIMATE, destination=CLIMATE
    )


@pytest.mark.parametrize(
    "declared", [SELECT, INPUT_SELECT], ids=["select", "input_select"]
)
def test_source_prefers_a_usable_select(declared: str) -> None:
    """A declared, usable and non-empty source supplies modes and destination.

    ``select`` and ``input_select`` expose the read model the resolution needs
    — the current option in ``state`` and the list in ``options`` — so the
    resolution must not depend on which of the two was declared.
    """
    resolved = resolve_fan_mode_source(
        declared, "quiet", ["quiet", "turbo"], CLIMATE, CLIMATE_MODES
    )
    assert resolved == FanModeSource(
        options=("quiet", "turbo"), source=declared, destination=declared
    )


@pytest.mark.parametrize(
    "declared_state, declared_options",
    [("unavailable", ["quiet", "turbo"]), ("quiet", None)],
    ids=["unavailable", "no-options"],
)
def test_an_unusable_input_select_falls_back_to_the_climate(
    declared_state, declared_options
) -> None:
    """An unusable input_select is skipped exactly like an unusable select."""
    resolved = resolve_fan_mode_source(
        INPUT_SELECT, declared_state, declared_options, CLIMATE, CLIMATE_MODES
    )
    assert resolved == FanModeSource(
        options=tuple(CLIMATE_MODES), source=CLIMATE, destination=CLIMATE
    )


def test_source_names_the_climate_even_without_modes() -> None:
    """A climate with no fan modes still names itself as source and destination.

    An empty list and "nothing configured" must stay distinguishable, so the
    destination survives an empty resolution.
    """
    resolved = resolve_fan_mode_source(None, None, None, CLIMATE, [])
    assert resolved == FanModeSource(
        options=(), source=CLIMATE, destination=CLIMATE
    )


def test_source_is_frozen_and_hashable() -> None:
    """The resolution is a value: it cannot be mutated and compares by value."""
    resolved = resolve_fan_mode_source(
        SELECT, "quiet", ["quiet", "turbo"], CLIMATE, CLIMATE_MODES
    )
    with pytest.raises(AttributeError):
        resolved.options = ()  # type: ignore[misc]
    assert hash(resolved) == hash(
        FanModeSource(("quiet", "turbo"), SELECT, SELECT)
    )
