# Design

## Context

See `proposal.md` - Why for the motivation. This section only records the
current state and the constraints that shape the approach.

**One list, read in six places.** The fan modes reach the manager through
`self._vtherm.underlying_fan_modes` at six sites in `manager.py`:
`available_fan_modes` (:213), `is_configured` (:237), `_current_thresholds`
(:308), `_rest_mode` (:318), `_evaluate` (:384) and `ensure_entities` (:544).
Every one of them is a live read of the core property, never a cache. The change
has to keep that property - a list that changes is followed without a reload -
while making all six read the *same* resolved list within one cycle.

**Where the decision is made.** `select_fan_mode()` in `selection.py` is a pure
function that knows nothing about Home Assistant. `_evaluate()` assembles its
inputs, calls it, and applies the result. Everything this change adds is either
one more input to that assembly, or a branch around the single write site.

**The single write site.** `_evaluate()` ends on exactly one command:
`await self._vtherm.async_set_underlying_fan_mode(selected)` (:482), preceded by
the event log write (:476). There is no other caller of that method in the
component. The routing this change needs is a branch at that one line.

**The component never calls a service.** There is no
`hass.services.async_call` anywhere in `custom_components/`. Writing a `select`
entity would be the first such call, so it needs its own failure handling rather
than inheriting assumptions from the core.

**The options of a select are state attributes.** `SelectEntity` publishes its
options through `capability_attributes`, which Home Assistant merges into the
written state attributes. Reading `hass.states.get(entity_id).attributes["options"]`
is therefore enough - the plugin does not need the entity object, only the state
machine. Today the component reads `hass.states` in `config_flow.py` only.

**`vtherm_api` does not expose the underlying climate.** The runtime protocol
carries `entity_id`, `unique_id`, `entry_infos`, `underlying_fan_modes` and
`async_set_underlying_fan_mode`, but no identifier of the entity behind them.
The core keeps that identifier in the config entry data, under
`underlying_entity_ids`, and hands the entry data to the manager as
`entry_infos`. The design has to recover the identifier from there, defensively.

**The manager is evaluated far more often than once a cycle.** Any temperature
change re-enters it. Every per-cycle read this change adds is therefore cheap by
requirement, and the existing minimum-delay gate is the only thing that bounds
how often a command leaves the plugin.

**The dashboard contract is generic.** The card builds one control per served
field, using the served `kind`, and `.selector=${selectorFor(field)}`
(`ui/src/config-card.ts:457`) is the same for every field. What is *not* generic
is the kind-to-definition mapping in `ui/src/fields.ts`: an unknown kind falls
through to a text box rather than failing. A new kind that is served but not
mapped degrades silently, which is why the mapping is part of this design.

## Goals / Non-Goals

**Goals:**

- Resolve the effective fan-mode list in exactly one place per cycle, so the six
  existing readers cannot disagree, and so the fallback is a property of the
  resolution rather than a rule each reader repeats.
- Keep the resolution pure and Home-Assistant-free, so the fallback and the
  destination are unit-testable without a running instance - the precedent that
  `selection.py` already sets.
- Make the write target a function of the list source, not a second decision
  that could drift from it.
- Keep every installation that works today byte-for-byte identical in behaviour
  when no select is declared.
- Surface the source and the destination wherever the plugin already explains
  itself: attributes, event log, debug trace.

**Non-Goals:**

- No merging of the two sources. The list is one source or the other; a mode in
  both is listed once because only one list is read.
- No listener on the select entity and no timer. The options are re-read when
  the manager already runs, never because they changed.
- No per-source thresholds, hysteresis or delay. The settings stay global, and
  they are expressed against the effective list, whatever supplies it.
- No discovery: the plugin never guesses which `select` belongs to a climate.
  The user declares it.
- No renaming of the existing entities or attribute keys. Only additions.
- No migration of existing entries beyond reading an absent key as absent.

## Decisions

### 1. One resolution, cached for the cycle, read by the six existing sites

Each of the six reads becomes `self._fan_mode_source` - a small frozen value
object resolved once per `_evaluate()`, per `ensure_entities()` and per
attribute publication, and memoised until the next refresh:

```
FanModeSource:
    options:     tuple[str, ...]   # the effective fan modes, source already chosen
    source:      str | None        # the entity id the options came from
    destination: str | None        # the entity id a command must be written to
```

`options` is what all six sites consume; `source` and `destination` are new
consumers (attributes, debug, event log) plus the write branch. `source` and
`destination` are always equal: the destination *is* the source. They are
carried as two keys because the spec reports both, and because a future
"observe one, drive the other" case would split them without changing the
section's shape.

The refresh happens in `_refresh_fan_mode_source()`, modelled line for line on
the existing `_read_exclusion_patterns_raw()` / `_refresh_exclusion_patterns()`
pair (:267 / :288): a guarded read, a comparison against the cached value, and
an assignment only when it changed. It is called from `ensure_entities()`
immediately after `_refresh_exclusion_patterns()` and **before** the
`fan_modes` guard at :544, so a list that appears after startup unblocks the
threshold numbers and the rest-mode select exactly as it does today, and a list
that changes to a different source reconciles them through the existing
`_reconcile_threshold_numbers` path.

Alternatives considered:

- **A resolved list returned by a helper and passed down as a parameter.** It
  would make the data flow explicit, but it rewrites six call sites, several of
  which are properties read from other modules (`config_store`, `select.py`).
  Rejected: the cache keeps the public surface and the read sites as they are.
- **Caching in `available_fan_modes` only.** That is the one property
  `config_store` and `select.py` already use, so it would fix the dashboard and
  the rest select. But `_evaluate()` and `ensure_entities()` read the core
  property directly, so they would still disagree with it. Rejected as
  incomplete.

### 2. The resolution itself is a pure function

`selection.py` gains one function and keeps its "no Home Assistant import"
rule:

```
resolve_fan_mode_source(select_entity_id, select_state, select_options, climate_entity_id, climate_fan_modes):
    if select_entity_id is not None
       and select_state is usable
       and select_options:
            return FanModeSource(options=select_options, source=select_entity_id,
                                 destination=select_entity_id)
    return FanModeSource(options=climate_fan_modes, source=climate_entity_id,
                         destination=climate_entity_id)
```

`usable` is the spec's test: the state is neither `"unavailable"` nor
`"unknown"`. The manager supplies `select_options` already extracted from the
attributes, so the function never touches a state object - it takes strings and
tuples, like `is_coherence_guard()` or `compute_default_rest_mode()` do.

The destination for the climate branch is the underlying climate's entity id
even when it exposes no modes. That keeps the reported destination honest
("this is what we are driving") while the write branch separately refuses to
send a fan-mode command to a climate with an empty `fan_modes` - two different
questions, answered at the two different places where they matter.

Rejected alternative: putting the resolution in `manager.py`. It cannot be
tested without a manager fake and it would break the module's established shape,
where `selection.py` holds every decision that can be expressed on plain values.

### 3. The underlying climate identifier is recovered from the entry data

The plugin mirrors the core's key rather than importing it, because
`vtherm_api` does not export it:

```
CONF_UNDERLYING_ENTITY_IDS = "underlying_entity_ids"   # mirrors the core's CONF_UNDERLYING_LIST
```

`_underlying_climate_entity_id()` reads `self._vtherm.entry_infos`, takes the
first entry of that list whose domain is `climate`, and falls back to
`self._vtherm.entity_id` when the key is absent, the list is empty, or the read
raises. Three constraints make that safe:

- `entry_infos` is a plain `dict` at runtime - the core builds it with
  `config_entry.copy()` and merges the central config into it - so `.get()` is
  the right accessor, and the `isinstance(entry_infos, dict)` branch already in
  `factory.supports()` is genuinely live rather than defensive dead code.
- The list is not climate-only: the switch thermostat schema accepts switch,
  input_boolean and select domains. The domain check is not paranoia, it is the
  only thing that makes "the underlying climate" mean anything.
- The VTherm entity id is always a `climate.*` id, so the fallback still answers
  the reporting question acceptably when the list is unreadable; and the write
  path never depends on this identifier, because the climate branch goes through
  the core's own `async_set_underlying_fan_mode`, which already knows its
  underlying.

Rejected alternatives:

- **`InterfaceUnderlyingDiagnosticsRuntime`** (an optional protocol gated with
  `hasattr`). It exists in `vtherm_api`, but it carries no fan-mode field and no
  consumer in the plugin, so adopting it would mean adding a dependency to read
  one identifier.
- **`underlying_hooks`**. It does expose `underlying_entity_id` and
  `climate_entity_id`, but both are set for *power* commands, so the value is
  populated only on the paths that drove a switch - it would be `None` in
  exactly the fan-mode case this design needs.

### 4. The write is a branch, and it is the component's first service call

At :482 the single write becomes:

```
if source.destination is the select:
        await hass.services.async_call(
            "select", "select_option",
            {"entity_id": destination, "option": selected}, blocking=True)
elif fan_modes:                       # never write a fan-less climate
        await self._vtherm.async_set_underlying_fan_mode(selected)
else:
        return False                  # nothing to drive
```

The service names come from `homeassistant.const`
(`SERVICE_SELECT_OPTION`, `ATTR_OPTION`); the `select`/`climate` domains are
local module constants in `const.py` next to `DASHBOARD_DOMAIN`, so
`config_flow.py`, `config_store.py` and `manager.py` share one spelling instead
of the three local imports available today (`config_flow.py:8` is the only
definition of a climate domain in the component).

Failure handling, in order:

- `ServiceNotFound` and `HomeAssistantError` are caught. The mode is **not**
  recorded as sent, the event log is **not** written, and a warning names the
  destination and the mode.
- `_last_change_at` **is** stamped. That single choice is what bounds the retry
  rate: the existing minimum-delay gate then spaces the attempts exactly like
  real changes, without a second throttle to reason about. Leaving both
  unstamped would retry on every evaluation - many times per minute - and fill
  the log.
- The event log write moves **after** the command. Today it precedes it; with a
  command that can be refused, writing the entry first would claim a change that
  did not happen. Nothing asserts the ordering, and `write_event_log` has no
  other interaction with the send.

The event log text becomes
`"Auto fan: setting fan mode to '<mode>' on '<destination>' because delta temp is <x>"`
- the previous wording said "underlying fan mode", which stops being true once
the destination can be a select. No test asserts that string.

### 5. A source switch is a real change, not a redundant one

`_last_sent_fan_mode` alone would suppress a command after the source changed:
the mode is the same string, but it was applied to a different entity, so the
new entity is still on its old option. The no-redundant-command test therefore
compares the **pair** (mode, destination) against the last pair actually sent.

Consequence, accepted deliberately: switching sources (a select that becomes
available, or that goes away) sends a command even when the mode string is
unchanged. That is the only way the driven entity can end up on the selected
mode.

### 6. The settings are expressed against the effective list, and reconciled

`available_fan_modes` (:213) returns `source.options`. Everything downstream
follows without further change: the rest-mode select's `options` property, the
rest-mode value the dashboard reads, the threshold numbers reconciled by
`_reconcile_threshold_numbers`, the exclusion-pattern classification, and the
`selected not in fan_modes` guard in `_evaluate()`.

A list that changes shape (a different select, a different set of options)
therefore removes the threshold numbers of the modes that disappeared through
the existing `_remove_number` path, and creates the ones that appeared. No new
reconciliation code, and no delete-then-create dance - the existing method
already diffs `_created_number_fan_modes` against the filtered participants.

`select.py`'s docstring and `options` property change wording only ("the fan
modes currently available to the auto fan"); the entity itself is untouched.

### 7. Eligibility is already satisfied by the existing scope test

- `factory.supports()` is **left unchanged**. Its `isinstance(entry_infos, dict)`
  branch tests only `CONF_THERMOSTAT_TYPE` and never consults
  `underlying_fan_modes`, so any `over_climate` thermostat - fan-less or not -
  already answers `True`. A fan-less climate therefore needs no widening to be
  booted: it is booted today. The `getattr(..., "underlying_fan_modes", None)`
  fallback runs only for a non-`dict` `entry_infos` and stays as it is.
- Widening the branch to also accept a declared select entity was considered and
  rejected: the fan-mode select key is written only into *this plugin's* entry,
  while `entry_infos` is the *VTherm* entry, so the extra branch would be
  unreachable in production and would additionally break the spec's
  "only `over_climate` is eligible" scope.
- `is_configured` (:278) becomes "enabled **and** the effective list is
  non-empty". That is where functional eligibility now lives: a fan-less climate
  passes `supports()` and is created, but its cycle work stays idle until the
  declared select publishes options. Neither `is_configured` nor `is_detected`
  has a consumer inside the component; they are the API the core and the
  dashboard read, so this is the change that makes the feature visible there.
- The tests for task 6.1 therefore **lock in existing behaviour** rather than
  drive a code change; only 6.2 exercises new behaviour, through
  `ensure_entities()`.

### 8. The setting lives in the entry data, written in one place

`CONF_FAN_MODE_SELECT_ENTITY = "fan_mode_select_entity"` joins
`CONF_TARGET_VTHERM` and `CONF_EXCLUSION_PATTERNS` in `entry.data`. Storage is
single: the native flow writes it, the reconfigure step writes it, the dashboard
save writes it, and all three merge into the same `entry.data`. The reconfigure
step's `async_update_reload_and_abort(entry, data={**entry.data, ...})` already
merges, so it keeps the two keys it does not edit; the create path adds it
optionally.

Clearing the setting **removes the key** rather than storing `None`, so the
stored data shows only what is configured and the spec's "the entry is updated
without it" is literally true. Every reader uses `.get()`, so an absent key and
a `None` are the same answer.

`apply_values()` folds its two entry-data writes into one. Its current shape is
`if patterns_changed: async_update_entry(...) else: await manager.on_config_changed()`;
it becomes "if *any* entry-data field changed, write them together and let the
reload do the refresh; otherwise refresh the manager once". One
`async_update_entry`, therefore one reload, therefore one reconcile - which is
what the dashboard delta's "select entity and values in one save" scenario
requires. The merge stays `{**entry.data, ...}`, which is the property that keeps
the target from being dropped.

### 9. Validation accepts absent, refuses the wrong domain, and is inserted before the catch-all

`validate_values()` currently ends its per-key dispatch on a bare `else` that is
the exclusion-patterns branch. A new key added after it would be validated as a
pattern list and refused as `invalid_type`. The new branch therefore goes
**before** that `else`:

```
elif key == FIELD_FAN_MODE_SELECT_ENTITY:
        error = None                       if value is None
               else None                   if isinstance(value, str) and value.split(".")[0] == "select"
               else ERR_INVALID_TYPE
```

`None` is the clear-the-setting case, which the card produces because `coerce()`
maps an emptied control to `null` (never `undefined`, which JSON would drop,
letting the plugin answer a shorter batch with a success - the contract
`config-card.ts:60-100` documents at length).

The refusal code is the existing `ERR_INVALID_TYPE` rather than a new code: the
frontend translates the codes it knows, and a new one would need a message in
both languages for a message that "this is not a select entity" already
conveys. The domain check is by prefix on the string, so it works on a value
that names an entity which does not exist yet - a save that declares a select
the user creates afterwards is not refused.

### 10. The dashboard field is a new `entity` kind, mapped explicitly

The served field gains a fourth kind:

```
KIND_ENTITY = "entity"                          # const.py, mirrored in ui/src/keys.ts
{ "key": FIELD_FAN_MODE_SELECT_ENTITY, "kind": KIND_ENTITY, "domains": ["select"] }
```

`FieldPayload` (`ui/src/config-api.ts`) and the served dict gain an optional
`domains?: readonly string[]`, which is the same shape the dashboard SDK's
`EntityFilter` already declares, so `selectorOf({type:"entity", ..., domains})`
renders a picker restricted to those domains with no SDK change. The key name
`domains` matches the SDK rather than inventing a plugin-local one.

`ui/src/fields.ts` gains an explicit `KIND_ENTITY` branch. This is load-bearing:
its `default:` arm returns `{type:"text"}`, so a served field whose kind the
bundle does not map renders as a text box - the user could then type free text
into a field that expects an entity id, and the *only* symptom would be a
refusal at save time. A test asserts the entity definition is produced.

`ui/src/translations.ts` gains `config.field.fan_mode_select_entity` in both
languages. `labelOf()` derives `config.field.<key>` and falls back to the card
title, so a missing entry shows the card title as the control's label - a
silent, cosmetically plausible failure rather than an error.

`ui/src/keys.ts` mirrors `FIELD_FAN_MODE_SELECT_ENTITY` and `KIND_ENTITY`. Its
docstring claims a test asserts Python/TypeScript parity, but the implementing
test (`ui/test/plugin.test.ts:89-95`) asserts three identifiers only, none of
them a field key or a kind. That over-claim is left as it is and noted here: the
minimal scope is the mirror, and adding a real parity test is an independent
improvement, not a prerequisite.

The field's group and rank do decide its position, and both must be stated.

`ui/src/keys.ts` draws the general group's fields sorted by `rankOf`, and ties
keep the served order. An unmapped key falls to `GROUP_GENERAL` and rank `0`,
which is the same rank the exclusion patterns already get, so the tie is broken
by the transport: the field appears where `_fields_payload()` puts it. The
placement is therefore **decided by the served list**, not by the UI metadata,
which is why the two must agree rather than be tuned independently.

`_fields_payload()` (`websocket_api.py:117-158`) serves the general-group fields
in this order today: the per-`fan_mode` thresholds, the rest mode, the enable
switch, the exclusion patterns, the hysteresis and the minimum delay. The new
field is **appended between the enable switch and the exclusion patterns**, so
the general group reads thresholds, rest mode, enable, select entity, exclusion
patterns, hysteresis, minimum delay. No rank entry is added: the exclusion
patterns keep rank `0` and the served order does the rest, which is one fewer
thing to keep in sync and leaves `FIELD_RANKS` for the control group it was
written for.

The same position is required in the native forms. `_user_schema()` and
`_reconfigure_schema()` (`config_flow.py:35-57`) each gain the field ahead of
their `CONF_EXCLUSION_PATTERNS` entry, so a user moving between the flow and the
card finds the setting in the same place. Both surfaces are then covered by the
two ordering scenarios, and a test can assert the served list index directly
rather than the rendered result.

### 11. Observability: two keys, declared unconditionally

`_section()` declares every documented key even before the first evaluation, so
that a consumer can distinguish an unknown value from a missing key. It gains
`fan_mode_source` and `fan_mode_destination`. `_publish_section()` runs during
`post_init()`, when the config entry may not be reachable and the state machine
is not fully populated, so the resolver must degrade to `None` rather than
raise - the same requirement the exclusion-pattern reader already meets.

The two keys degrade differently, because only one of them is genuinely unknown
before the first resolution. `fan_mode_source` names the entity the list was
read from, which the resolver has not run yet, so it is `None`. The destination
is the entity a mode would be written to, and the default write target is the
thermostat itself, so `fan_mode_destination` already names the underlying
climate before any evaluation and only changes when a usable select supplies the
list.

The `_evaluate()` debug line gains the source and the destination. Its format
string is positional and already long; the two new values are appended as
`source=%s destination=%s` before the selection, which keeps every existing
value in its current position.

### 12. Tests follow the existing split

- **Pure** (`tests/test_selection.py`): the fallback truth table - select usable
  and non-empty, select `unavailable`, select `unknown`, select empty options,
  no select declared, neither source usable - and the destination that comes
  with each.
- **Read model** (`tests/test_config_store.py`): the new key present in
  `resolve_effective().values` as the stored value or `None`; `validate_values()`
  accepting `None` and a `select.*` string and refusing a `climate.*` string
  with `ERR_INVALID_TYPE`; one `async_update_entry` and one reload when both the
  patterns and the select change in one batch.
- **Manager** (`tests/test_auto_fan_mode.py`): the write lands on the select when
  the select supplies the list and on the climate otherwise; a fan-less climate
  with no select sends nothing; a failed service call leaves the last sent mode
  unchanged and stamps the delay.
- **Entities** (`tests/test_entities.py`): the rest-mode select options follow
  the effective list, and threshold numbers are created once a declared select
  publishes its options after startup.
- **WebSocket** (`tests/test_websocket_api.py`): the "six editable settings" test
  becomes seven, and the field↔value parity test keeps holding with the new
  field, its `entity` kind and its `domains` filter.
- **UI** (`ui/test/config-card.test.ts`): the generic card path renders an entity
  picker for the served kind and submits `null` when it is cleared.

## Risks / Trade-offs

**A source switch resends the same mode.** Because the no-redundant test is now
a pair, a select that flaps between available and unavailable makes the plugin
write the same mode to alternating entities. → Mitigated by the minimum delay,
which gates the resend like any other change, and by the reported source being
visible in the section, so a flap is diagnosable from the thermostat state.

**A missing `fields.ts` branch degrades silently to a text box.** → Mitigated by
the explicit branch plus a UI test asserting the entity definition, and by the
server-side domain check, which turns a hand-typed value into a per-field
refusal instead of a stored wrong entity.

**Orphaned threshold numbers when the list shrinks.** A select that loses an
option leaves that mode's threshold number behind. → Mitigated by reusing
`_reconcile_threshold_numbers`, which already removes numbers whose mode is no
longer a participant, and by the fan-mode resolution being refreshed before the
`fan_modes` guard in `ensure_entities()`.

**The first service call in the component.** `hass.services.async_call` is a new
dependency on the service registry being ready. → Mitigated by catching
`ServiceNotFound` and `HomeAssistantError`, by not recording a failed send as
applied, and by stamping the delay on a failed attempt so the retry is paced
rather than hot.

**An ambiguous or unreadable underlying list.** `underlying_entity_ids` may hold
switches, several climates, or be unreadable in a test fake. → Mitigated by
requiring a single `climate.*` entry, by falling back to the VTherm entity id for
reporting, and by never needing that identifier to *send* a climate command.

**Options can be one cycle stale.** The list is read from the state machine when
the manager runs, so a select that changes between two evaluations is followed
one evaluation late. → Accepted: that is the same latency every other input of
the algorithm already has, and the spec requires "on each cycle", not
"immediately".

**A missing translation label.** → Mitigated by adding
`config.field.fan_mode_select_entity` in both languages; the failure mode is
cosmetic (the card title shown as the label), not functional.

## Migration Plan

No data migration. The new datum is optional: an existing entry has no
`fan_mode_select_entity` key, `.get()` returns `None`, the resolution falls to
the climate, and behaviour is identical to the previous release. Declaring a
select is an opt-in edit.

Deployment steps:

1. `manifest.json` version to `1.2.0-beta1`; note the release in `CHANGELOG.md`.
2. Rebuild the UI bundle (`ui/` → `www/vtherm-auto-fan-extended.js`) so the
   served `entity` field is mapped; a stale bundle would render the new field as
   a text box.
3. Update the tech docs that describe the settings, the WebSocket contract and
   the published attributes.
4. No entity registry change and no reload of the user's VTherms beyond the one
   the config-entry write already triggers.

Rollback is a code revert. An entry that still holds the dropped key is inert
for an older version, since every reader of `entry.data` uses `.get()`, and the
extra `auto_fan` attribute keys are additions an older version simply does not
publish.

## Open Questions

None. Two assumptions are recorded rather than left open, both adjustable
without touching the specs: the served field carries its domain filter under
`domains` (matching the dashboard SDK's `EntityFilter`), and the refusal of a
wrong-domain value reuses the existing `invalid_type` code instead of introducing
a new one.
