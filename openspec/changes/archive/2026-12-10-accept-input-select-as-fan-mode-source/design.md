# Design

## Context

See `proposal.md` — Why. The feature already ships in `1.2.0-beta1`; this change
widens one accepted domain, so the design question is where the single-domain
assumption lives, not how the feature works. It lives in five code sites, in the
three translation tables, in the dashboard bundle wording and in the specs.

Two facts make the widening cheap:

- `select` and `input_select` share the read model. Both expose the current
  choice as `state.state` and the list as `state.attributes["options"]`, so
  `_read_select_state_and_options()` and `resolve_fan_mode_source()` are already
  domain-agnostic.
- Both expose a name-identical `select_option` service taking an `option` field,
  so the service *name* is already correct for either domain.

One fact makes it non-cosmetic: the write path passes a hard-coded `SELECT_DOMAIN`
as the service domain, so accepting `input_select` without touching it would
delegate a `select.select_option` call to an `input_select` entity. See Decision
5.

## Goals / Non-Goals

**Goals**

- One authoritative list of accepted domains, consumed by the native selector, the
  served field descriptor and the write-path validator, so they cannot drift.
- A write that reaches whichever domain the declared entity belongs to.
- Prose, labels and specs that say what is actually accepted.

**Non-Goals**

- No new stored key, no migration, no renaming of
  `CONF_FAN_MODE_SELECT_ENTITY`/`FIELD_FAN_MODE_SELECT_ENTITY` (Decision 6).
- No change to the read model, the usability rule or the fallback rule.
- No support for other candidate domains (`number`, `input_number`, `media_player`).
  The domain list is a two-entry tuple, not a configurable set.

## Decisions

### 1. A two-entry tuple constant, not two literals

`const.py` gains `INPUT_SELECT_DOMAIN = "input_select"` next to the existing
`SELECT_DOMAIN`, plus `FAN_MODE_SOURCE_DOMAINS = (SELECT_DOMAIN, INPUT_SELECT_DOMAIN)`.

Alternative considered: repeat `("select", "input_select")` at each consumer. It
reads fine today and drifts the day a third domain is wanted, and
`websocket_api.py` already states the opposite intent — the descriptor serves the
filter "so the picker and the native form restrict to the same domain from one
source". A tuple keeps that promise and makes the domain list greppable.

`SELECT_DOMAIN` stays: it is the canonical single element, referenced by the
existing tests and by the write path's derivation.

### 2. The selector takes the list

`selector.EntitySelectorConfig(domain=…)` accepts a sequence. `_select_selector()`
passes `domain=FAN_MODE_SOURCE_DOMAINS`, so the native form offers both domains
through the Home Assistant dialog rather than validating after submission. This is
the option that keeps the front-end dropdown identical to the backend gate.

The docstring changes from "a climate or a sensor is not a fan-mode list" to name
both accepted domains and keep the rejection rationale, since the rationale is the
part a future reader needs.

### 3. The served descriptor carries the list

`_select_entity_field()` already emits `"domains": [...]`. It becomes
`list(FAN_MODE_SOURCE_DOMAINS)`. `ui/src/fields.ts` passes `domains` through to the
card untouched, and `ha-selector` accepts a list, so no front-end logic changes —
which is the behaviour the dashboard spec asserts ("the card does not have to know
that restriction").

The list is copied at serve time so the module-level tuple cannot be mutated by a
consumer that receives it over JSON.

### 4. The validator accepts either prefix

`_check_select_entity()` currently accepts `None` and any string starting
`"select."`. It becomes: `None` → valid; a string whose domain is in
`FAN_MODE_SOURCE_DOMAINS` → valid; anything else → `ERR_INVALID_TYPE`.

Written as a domain extraction rather than two `startswith` calls, so the check
and the accepted-domain list are the same fact. An entity id with no dot, or an
empty string, therefore falls to the error branch instead of passing a prefix test
by accident.

`startswith("select.")` also accepted `select.` — a bare prefix. Extracting the
domain rejects it, which is the behaviour a validator should have had.

### 5. The write derives the domain from the destination

`manager.py` calls
`self._hass.services.async_call(SELECT_DOMAIN, SERVICE_SELECT_OPTION, …)`.
Once `input_select.` is accepted, that call targets the wrong domain for the new
case: Home Assistant would look for a `select` entity named by an `input_select`
entity id, find nothing, and raise `ServiceNotFound`-adjacent behaviour that the
existing tests already model as a warning path.

The domain becomes `destination.split(".", 1)[0]`. Because the destination is
validated on write and read back from the entity registry, the extracted domain is
one of the accepted two by construction.

Why the defect is invisible today: with `select` as the only accepted domain, the
literal and the extracted value are always equal. The bug only exists as a
consequence of the widening, which is why it is a task in this change rather than a
separate fix.

Alternative considered: branch on `destination.startswith(INPUT_SELECT_DOMAIN)`.
It hard-codes the new domain a second time and would need a third branch for a
third domain; the extraction is domain-count-agnostic.

### 6. Nothing is renamed

`CONF_FAN_MODE_SELECT_ENTITY = "fan_mode_select_entity"` and
`FIELD_FAN_MODE_SELECT_ENTITY` keep their names. An existing entry already stores
the key, and a rename would silently drop every configured value with no migration
path worth its cost for a beta.

Consequence: the identifier prose stays slightly narrow — the key says "select"
while the value may be an `input_select`. Only user-facing prose widens
("fan-mode source entity" in English documentation and specs, "entité source des
modes de ventilation" in French). The key is the compatibility boundary; prose is
free to be accurate.

### 7. The read model is untouched

`_read_select_state_and_options()`, `resolve_fan_mode_source()` and
`UNUSABLE_SELECT_STATES` already read `state.state` and `attributes["options"]`,
which is the shared shape. Adding a branch there would be dead code that suggests
the two domains differ.

The `FanModeSource` dataclass already carries the destination entity id, so the
reporting requirement needs no change either: it reports the entity, and the entity
carries its domain.

### 8. Translations describe the accepted domains

All four occurrences per table (`strings.json`, `translations/en.json`,
`translations/fr.json`: the label and the `data_description` of both the `user`
and `reconfigure` steps) plus `ui/src/translations.ts` drop "select" for wording
that names both. The label stays a label; the description carries the detail,
because the field width is unchanged and a long label truncates.

## Risks / Trade-offs

- **Served descriptor and selector drift apart** → both read
  `FAN_MODE_SOURCE_DOMAINS`; a test asserts the served list equals it, so a future
  third domain added to the constant but not to a literal is caught.
- **An `input_select` is driven with the wrong service** → covered by a dedicated
  test asserting the service domain of the recorded call for an `input_select`
  destination; mutation-verified by reverting the extraction to `SELECT_DOMAIN`.
- **Users are confused by a field labelled "select" accepting an `input_select`** →
  the description names both domains and the dialog refuses the rest, so the field
  is self-explanatory before submission.
- **Widening acceptance breaks an existing configuration** → it cannot: a stored
  `select.` value stays valid, and the extraction returns the same domain as the
  old literal for it.

## Migration Plan

None. No stored key, no identifier and no served field name changes. A user who
never declared a source entity, or declared a `select.` one, sees no difference.

Rollback is the revert of the commit: the accepted list narrows back to `select`,
an `input_select` value already stored becomes refused on the next write, and the
runtime falls back to the underlying climate — which is the pre-change behaviour.

## Open Questions

None.
