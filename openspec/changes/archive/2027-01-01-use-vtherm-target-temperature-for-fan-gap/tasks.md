# Tasks

## 1. Regression coverage

- [x] 1.1 Add a unit test where `target_temperature` is `21.5` and
  `regulated_target_temperature` is `22.5`; verify the fan gap is `1.0` and
  the manager uses the VTherm target.
- [x] 1.2 Add a missing-target test where `target_temperature` is `None`;
  verify no fan mode is sent even if the regulated target is available.
- [x] 1.3 Run `pytest -q tests/test_auto_fan_mode.py` and verify both regression
  scenarios pass.

## 2. Manager implementation

- [x] 2.1 Update `_evaluate()` in `manager.py` to read
  `target_temperature` exclusively and remove the regulated-target fallback.
- [x] 2.2 Update the manager debug/observability values if needed so
  `target_temperature` and `current_gap` continue to describe the values actually
  used for selection.
- [x] 2.3 Run `pytest -q tests/test_auto_fan_mode.py` and verify existing
  hysteresis, delay, source, and coherence behavior remains covered.

## 3. Integration verification

- [x] 3.1 Run the relevant Python test suite (at minimum
  `pytest -q tests/test_auto_fan_mode.py tests/test_entities.py`) and verify no
  fan-selection or published-state regressions.
- [x] 3.2 Run the project formatting/lint command configured in `pyproject.toml`
  and verify the changed Python files pass.
- [x] 3.3 Review the final diff and verify no implementation outside the target
  source calculation is changed.

## Workflow follow-up

- Archive this change after implementation and review, using the OpenSpec
  archive workflow.
