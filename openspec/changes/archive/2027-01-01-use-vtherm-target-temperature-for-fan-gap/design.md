# Design

## Context

See `proposal.md` for the issue motivation. The manager currently reads
`regulated_target_temperature` before `target_temperature` in `_evaluate()`.
The runtime already exposes both values, plus the smoothed and raw room
temperatures used for the gap.

## Goals / Non-Goals

**Goals:**

- Make the VTherm target the sole source of the target temperature used to
  compute the fan gap.
- Add a focused regression test where the regulated and VTherm targets differ.
- Keep all other selection behavior unchanged.

**Non-Goals:**

- Add a user-selectable target source.
- Change threshold values, hysteresis, delay, fan-mode mapping, or coherence
  guards.
- Change `regulated_target_temperature` usage outside fan-gap evaluation.

## Decisions

- Read `_vtherm.target_temperature` first and exclusively for the gap.
  The existing `regulated_target_temperature` attribute is deliberately ignored.
  This aligns fan behavior with the comfort target the user configured.

- Preserve the existing unknown-input guard: if `target_temperature` is `None`
  or the room temperature is unknown, skip evaluation and send no command.
  There is no fallback to the regulated target because that value can be offset
  or rounded and must not reintroduce issue #17.

- Alternative considered: retain regulated target as fallback. This was rejected
  because the fallback can hide the underlying regression whenever the VTherm
  target is available, and it preserves the behavior the issue reports.

- Alternative considered: add a config option. This was rejected for this change
  because issue #17 establishes the VTherm target as the expected reference,
  and adding another source would require new UI/config and migration behavior
  beyond the fix.

## Risks / Trade-offs

- **Behavior change for regulated climates** -> The fix is intentional; tests
  will explicitly verify the VTherm target wins when both temperatures differ.
- **Temporary unknown VTherm target** -> Selection pauses until a target is
  available, avoiding a fan decision from a device-specific regulated value.
- **Existing assumptions in tests** -> Test fixtures that set both targets must
  gain a divergence case, while existing equal-target tests remain valid.

## Migration Plan

- Update the selection implementation and focused unit tests.
- Run the targeted auto-fan test module and the relevant project test suite.
- No persisted configuration migration is needed.
- Rollback is a two-line implementation reversal to
  `regulated_target_temperature` first, restoring the previous behavior.
