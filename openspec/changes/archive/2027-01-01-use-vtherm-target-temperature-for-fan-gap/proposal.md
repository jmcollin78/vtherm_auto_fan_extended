# Proposal

## Why

The auto fan currently calculates its temperature gap from the regulated target
temperature sent to the underlying climate. That target can be offset or rounded
by Versatile Thermostat regulation, so it does not necessarily represent the
temperature requested by the VTherm. Issue #17 reports fan modes becoming
unpredictable when the underlying target differs from the VTherm target.

## What Changes

- The temperature gap SHALL use the VTherm target temperature.
- The regulated target temperature SHALL no longer influence fan-mode
  selection.
- When the VTherm target temperature is unavailable, the plugin SHALL keep the
  existing behavior and use no selection until a usable target is known.
- The smoothed room temperature, thresholds, hysteresis, delay, coherence guards,
  fan-mode source, and fan-mode destination remain unchanged.
- **BREAKING:** Existing installations where regulation intentionally moved the
  underlying target away from the VTherm target will receive fan modes based on
  the VTherm target instead.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `fan-mode-selection`: Change the target temperature used by the gap from the
  regulated underlying target to the plain VTherm target.

## Impact

- `custom_components/vtherm_auto_fan_extended/manager.py`
- `tests/test_auto_fan_mode.py`
- `openspec/specs/fan-mode-selection/spec.md` through the delta spec
