# Design

## Context

See `proposal.md` - Why for the motivation. This section only records the
current state and the constraints that shape the approach.

**Where the decision is made.** `select_fan_mode()` in `selection.py` is a pure
function: it receives the gap, the thresholds, the rest mode and the HVAC mode,
and returns a `fan_mode` or `None`. `AutoFanManager._evaluate()` in `manager.py`
assembles those inputs, calls it, and sends the result to the underlying
climate. Everything this change adds is either a new parameter of that pure
function, or a gate around the send.

**How often `_evaluate()` runs.** Two call sites only - `refresh_state()` and
`on_config_changed()`. The core calls `refresh_state()` on each control cycle,
and the control cycle defaults to one minute (`CONF_CYCLE_MIN`, clamped to at
least `1`). But every temperature-sensor update also triggers
`async_control_heating(force=False)`, which re-enters the manager loop. In
practice the manager is evaluated many times per minute. A one-minute minimum
delay is therefore meaningful and not inert, and the delay is what absorbs the
bursts the proposal describes.

**The smoothed temperature lives upstream.** `ema_temperature` is a property of
the core thermostat (`base_thermostat.py`), recomputed on each temperature
update and published as `ema_temp`. The EMA is constructed unconditionally in
`post_init_` from the short-EMA parameters, with no enable/disable flag, and its
computation never returns `None` on the normal path. The raw fallback therefore
only matters before the first measurement. The vendored `vtherm_api` does not
expose it: the plugin reads it the same defensive way it already reads the
host's extra state attributes.

**The clock contract is binding.** `vtherm_api/interfaces.py` requires a feature
manager that keeps time-based state to read time from the runtime `now` clock,
never from `datetime.now()`. Two refreshes inside one cycle share the same
`now` value, and the second must not accumulate state on top of the first. The
`now` value is a timezone-aware `datetime`, so elapsed time is a `timedelta`.

**No listener, no timer.** The manager opens no state-change listener against
Home Assistant and schedules no timer of its own. Time-based behaviour has to be
computed when `_evaluate()` runs, from a remembered instant, rather than
triggered later.

## Goals / Non-Goals

**Goals:**

- Make the release of a `fan_mode` tolerant to a noisy gap, and the changes of
  `fan_mode` tolerant to bursts of evaluations, using two settings that a user
  can reach from Home Assistant and from the dashboard.
- Keep `select_fan_mode()` a pure function, so its behaviour stays testable
  without a Home Assistant instance.
- Make `hysteresis = 0` and `min_delay = 0` exact no-ops, so the current
  behaviour is reachable and regressions are detectable against it.
- Publish what the algorithm actually used, so the decision can be explained
  from the thermostat state alone.

**Non-Goals:**

- No new persisted state beyond the two settings themselves. Nothing about the
  last change instant or a pending selection survives a restart.
- No change to the threshold rule, the exclusion-pattern classification, or the
  rest-mode choice.
- No tuning heuristic: neither setting adapts itself, both are user values.
- No repair of the interaction described under Risks. It is documented instead.

## Decisions

### 1. The hysteresis is release-only, applied inside the pure function

The retained mode is the one already applied, and the band is measured against
that mode's own threshold:

```
A     = applied fan_mode (the one last sent)
T_A   = threshold of A
H     = hysteresis

best = greatest T such that 0 < T <= |dtemp|          (existing rule)
if A is known and |dtemp| >= T_A - H and T_A > best:
        selected = A                                  (retain)
else:
        selected = best                               (existing rule)
```

The `T_A > best` clause is what makes the feature honest: the hysteresis may
only keep the current mode, never lower the selection below what the plain rule
gives. Without it, a large gap could be answered with a low mode simply because
that mode was applied.

Truth table (`H = 0.2`, `T1 = 1`, `T2 = 3`):

| `|dtemp|` | applied | selected | why |
|-----------|---------|----------|-----|
| 3.50 | 1 | 2 | plain rule, rising is untouched |
| 2.90 | 2 | 2 | `2.90 >= 3 - 0.2`, retained |
| 2.79 | 2 | 1 | `2.79 < 2.8`, released |
| 1.10 | 1 | 1 | plain rule |
| 0.85 | 1 | 1 | `0.85 >= 1 - 0.2`, retained |
| 0.79 | 1 | rest | `0.79 < 0.8`, released to rest |
| 1.10 | rest | 1 | plain rule, rising |
| 0.99 | rest | rest | plain rule, below every threshold |

Alternatives considered:

- **Symmetric hysteresis** (retain while `|dtemp| >= T_A - H`, release only above
  `T_A + H`). It removes the interaction described under Risks, but it also
  changes the rising edge, which is the behaviour users already rely on, and it
  costs a second band to reason about. Rejected: the user chose the simplest
  behaviour that fixes flapping, on an explicitly non-critical feature.
- **One hysteresis per `fan_mode`.** It would let each band be tuned, but it
  multiplies the entities, the config surface and the dashboard fields for a
  refinement nobody asked for. Rejected.
- **A band applied to the gap before the comparison** (i.e. `|dtemp|` shifted by
  `H`). It would move the rising edge, which is exactly what we do not want.

### 2. The anchor is the applied mode, not the computed one

`A` is `_last_sent_fan_mode`, the mode actually sent, not `_selected_fan_mode`,
the mode the last evaluation computed. They diverge exactly when the delay
withholds a change. Anchoring on the computed mode would let a withheld
selection define the band, so a change that never reached the climate could hold
a mode in place. This is also why the observability section publishes both.

### 3. The delay is a stateless gate around the send

```
_evaluate():
  [1] guard  = (hvac_mode == off)
            or (hvac_mode == heat   and dtemp < 0)
            or (hvac_mode != heat   and dtemp > 0)

  [2] selected = select_fan_mode(..., active=_last_sent_fan_mode, hysteresis=H)
      if selected == _last_sent_fan_mode: return False      # nothing to do

  [3] if guard:                    send, stamp _last_change_at
      elif now - _last_change_at < D:  hold  (return False, write nothing)
      else:                        send, stamp _last_change_at
```

Nothing is stored while holding. That is the whole point: a selection that
returns to the applied mode during the wait cancels the held change with no
pending-state cleanup, and no stale intention can leak into a later evaluation.

The elapsed comparison uses the runtime `now` clock, as the interface contract
requires, and yields a `timedelta`. `_last_change_at` starts unset, so the first
change after a restart is always immediate - which is the documented restart
behaviour, obtained for free.

### 4. The coherence guard is computed up front

The guard and the normal release both return the rest mode, so the decision
"must this go out immediately?" cannot be recovered from the destination
`fan_mode`. It has to be evaluated from the gap and the HVAC mode before the
call. The condition is therefore exported from `selection.py` as
`is_coherence_guard(dtemp, hvac_mode)` and called both inside
`select_fan_mode()` and from the gate, so the two cannot silently diverge.

Alternative considered: returning a small decision record `(mode, reason)` from
`select_fan_mode()`. It removes the double call, but it changes the return type
of a function with existing tests and callers for one boolean. Rejected as
disproportionate; the shared predicate gets the same guarantee for less.

### 5. The gap uses the smoothed temperature, and the temperature used is published

`_evaluate()` reads `ema_temperature` from the host with the same defensive
`getattr` idiom already used to read the extra state attributes, and uses it
when it is a usable number. Otherwise it uses `current_temperature`. The value
actually used is stored alongside the gap and published in the `auto_fan`
section, because otherwise the published `current_gap` would not equal
`target_temperature - current_temperature` and would look like a bug. The
dashboard keeps reading that section and never recomputes (see
`auto-fan-observability` and `auto-fan-dashboard`).

### 6. The settings are config entities, one pair per VTherm

Both settings follow the existing `ThresholdNumber` blueprint: a
`RestoreNumber`, `EntityCategory.CONFIG`, attached to the VTherm device,
restoring its value through `async_get_last_number_data()`, and triggering
`on_config_changed()` on change so a new value is reflected without waiting for
the next cycle.

Hysteresis bounds follow the existing Fahrenheit precedent, which already pairs
Celsius and Fahrenheit constants for the threshold defaults: default `0.2 °C` /
`0.4 °F`, range `0-2 °C` / `0-3.6 °F`, step `0.1`. The minimum delay is always
minutes and needs no unit variant.

Alternative considered: storing both values in the config entry rather than as
entities. It would make the values part of the reconfigure flow, but it would
also make them invisible on the device, unevictable from the dashboard card, and
inconsistent with how thresholds are already configured. Rejected.

## Risks / Trade-offs

**The delay can starve a rise that the hysteresis then refuses to retry.**
With release-only hysteresis and a delay applied to every transition, a rise can
be withheld while the previous release keeps the fan on a low mode. Worked
example (`H = 0.2`, `T1 = 1`, `T2 = 3`, `D = 1 min`), gap falls then climbs:

```
|dtemp| = 2.75  -> send mode 1
|dtemp| = 2.85  -> hysteresis retains mode 1
|dtemp| = 3.05  -> rise to mode 2, HELD by the delay
|dtemp| = 2.90  -> retained mode 1 (2.90 >= 3 - 0.2)
|dtemp| = 2.95  -> nothing
```

The fan stays in mode 1 although the gap has been above `T2` for a while. This
is accepted deliberately: the feature is not safety-critical, the user asked for
the simplest design, and the two mitigations (symmetric hysteresis, or
exempting the release-to-rest from the delay) each add a rule to reason about.
Mitigation actually adopted: documented as a known limitation in
`auto-fan-observability`, together with the practical workaround of keeping one
of the two settings at `0`.

**A threshold edit may appear to do nothing.** Because the delay is not bypassed
by a configuration change, a user who edits a threshold just after a change sees
no reaction for up to `min_delay` minutes. Accepted for the same reason;
mitigated by the debug log reporting the withheld mode and the remaining wait.

**Publishing a second temperature invites confusion.** `auto_fan` now carries
the temperature actually used as well as `current_temperature`. Mitigated by the
dashboard reading the published gap rather than recomputing it, and by naming
the new key for what it is.

**A stale `ema_temperature` would be trusted.** If the host publishes an EMA
that stopped updating, the plugin would keep using it. Mitigated by requiring a
usable number and falling back to raw otherwise, and by publishing the value
used so a frozen EMA is visible.

**Two new entities per thermostat.** They are config entities, therefore not
part of the main state, and they disappear with the config entry. No further
mitigation.

## Migration Plan

No data migration. Both settings restore themselves from the entity registry and
default to `0.2 °C` and `1 min` on a fresh installation, so an existing
installation gets the new protection on upgrade with no user action, and setting
either to `0` reproduces the previous behaviour exactly. Rollback is a code
revert: the two entities disappear, nothing else was persisted.

## Open Questions

None. The Fahrenheit values are recorded as an explicit assumption following the
existing threshold precedent rather than a separately confirmed decision; they
can be adjusted in the entity implementation without touching the specs.
