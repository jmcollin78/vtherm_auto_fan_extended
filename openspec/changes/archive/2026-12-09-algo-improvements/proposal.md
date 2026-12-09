# Proposal

## Why

The fan-mode selection is a pure comparison of the temperature gap against
fixed thresholds, re-evaluated on every control cycle and on every temperature
sensor update. That is simple and predictable, but it has three practical
weaknesses that make it feel unreliable in a real installation:

- **Flapping.** When the gap hovers around a threshold, the selected `fan_mode`
  oscillates between two neighbours on consecutive cycles. The underlying
  climate receives a command each time.
- **Command bursts.** Because a single cycle can evaluate more than once (the
  periodic timer and every temperature update), even a small disturbance can
  produce several fan-mode changes within a minute.
- **Noise.** The gap is computed from the raw `current_temperature`, so a
  momentary sensor spike can move the selection for one cycle.

The feature is not safety-critical: a slightly late or slightly wrong fan mode
is a comfort nuisance, not a failure. The guiding constraint for this change is
therefore **simplicity**: the smallest mechanisms that remove the nuisance,
each independently understandable, each switchable back to today's behaviour,
and with the residual edge cases written down rather than engineered away.

## What Changes

- **Configurable hysteresis, one value per VTherm.** A new restorable number
  entity, default `0.2 °C` (range `0` to `2 °C`, step `0.1`), splitting from an
  existing threshold. The hysteresis is **release-only**: a rise happens exactly
  at the threshold as today, and a fall happens only once the gap drops
  `hysteresis` below the threshold of the mode currently applied. `0` restores
  today's behaviour exactly.
- **Minimum delay between two fan-mode changes.** A new restorable number
  entity, default `1 min` (range `0` to `60`), applied to every transition. While
  the delay has not elapsed, the change is held — nothing is sent and no pending
  state is kept, so a reversal during the wait simply cancels it.
- **Coherence bypass.** The existing coherence guard (thermostat off, or the gap
  pointing away from the active HVAC mode) SHALL keep acting immediately,
  bypassing both the hysteresis and the minimum delay.
- **Smoothed gap.** The temperature delta SHALL be computed from the VTherm's
  `ema_temperature` when the underlying exposes it and it is a usable number,
  falling back to the raw `current_temperature` otherwise. The temperature
  actually used SHALL be published in the `auto_fan` section, so the displayed
  gap stays consistent with the reported temperatures.
- **Honest observability.** The `auto_fan` section SHALL expose the effective
  hysteresis, the effective minimum delay, the temperature actually used and a
  held indicator, so a user can tell "no change needed" from "change waiting".
- **Known limitation, documented.** With release-only hysteresis and a delay on
  every transition, a held rise can be followed by a fall that the hysteresis
  absorbs, leaving the fan on a stale mode indefinitely. This is accepted and
  documented rather than fixed.
- No **BREAKING** change: existing entity `unique_id`s, `entity_id`s, entry
  model, thresholds semantics, rest mode semantics and the send-on-change
  discipline are untouched; with `hysteresis = 0` and `minimum delay = 0` the
  algorithm is bit-for-bit today's.

## Capabilities

### New Capabilities

None. Every behaviour added here refines a capability the plugin already
declares.

### Modified Capabilities

- `fan-mode-selection`: threshold selection gains a hysteresis-based retention
  rule anchored on the mode actually applied, a minimum-delay gate on every
  transition with an explicit coherence bypass, and a delta computed from the
  smoothed temperature with a raw fallback.
- `auto-fan-entities`: two new restorable number entities are created on the
  VTherm device — the hysteresis and the minimum delay — alongside the
  thresholds, with their ranges, defaults, steps and unit-system variants.
- `auto-fan-observability`: the `auto_fan` section gains the effective
  hysteresis, the effective minimum delay, the temperature actually used by the
  delta and a held indicator, keeping a single representation of the feature
  state.
- `auto-fan-dashboard`: the configuration card edits the two new settings and
  the thermostat widget displays them together with the held indicator and the
  gap computed from the smoothed temperature.

## Impact

- `custom_components/vtherm_auto_fan_extended/const.py`: new defaults, bounds,
  step, entity names and field names, with the Celsius/Fahrenheit pairing
  already used for the thresholds.
- `custom_components/vtherm_auto_fan_extended/selection.py`: `select_fan_mode()`
  gains `active_fan_mode` and `hysteresis`; a shared coherence-guard predicate
  is exported so the delay bypass cannot diverge from the guard itself.
- `custom_components/vtherm_auto_fan_extended/manager.py`: `_evaluate()` reads
  the smoothed temperature, applies the retention rule and the delay gate, and
  stamps the last-change instant from the runtime clock; `_section()` publishes
  the new fields.
- `custom_components/vtherm_auto_fan_extended/number.py`: two new number
  platforms mirroring `ThresholdNumber` (unique id, restore, config-change hook,
  entity bucket registration).
- `custom_components/vtherm_auto_fan_extended/config_store.py`: the effective
  read model and the shared validation surface the two new settings so the
  dashboard can read and write them.
- `ui/src/entities.ts`, `ui/src/keys.ts`, `ui/src/config-card.ts`: card fields
  and widget rendering for the new settings and the held indicator.
- Tests: `tests/test_selection.py` (retention rule, truth table, `H = 0`
  no-op), `tests/test_auto_fan_mode.py` (delay gate with an injected clock),
  `tests/test_entities.py` (new entities and their restore), `ui/test/*`
  (card fields).
- No new dependency. No entry-data migration: the two settings are entities,
  like the thresholds, so an existing entry needs no reconfiguration.
