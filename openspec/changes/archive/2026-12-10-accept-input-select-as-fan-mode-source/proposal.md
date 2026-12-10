# Proposal

## Why

The optional fan-mode source is restricted to the `select` domain, but a large
part of the community keeps its externalised fan speeds in an `input_select`
helper instead of a `select` template entity. Those installations can see the
field, pick nothing, and are locked out of the feature for a reason that has
nothing to do with their hardware: an `input_select` publishes its options in
the same place as a `select` and is driven by a name-identical service.

## What Changes

- Widen the accepted fan-mode source domains from `select` alone to
  `select` **or** `input_select`, in every place the single-domain assumption
  lives: the native config flow selector, the domain filter served to the
  dashboard card, and the validation that gates every write.
- Derive the service domain of the applied mode from the destination entity
  instead of assuming `select`, so an `input_select` is driven with
  `input_select.select_option` and a `select` stays on `select.select_option`.
  The current hard-coded domain is a real defect the moment a second domain is
  accepted, not a cosmetic one.
- Update the user-facing labels and descriptions so they name both accepted
  domains, in the native form and in the dashboard card.
- Keep the existing configuration key, field key and stored value format
  unchanged: an entry that already stores a `select` entity stays valid and
  keeps working, so no migration is needed.

No **BREAKING** change: the setting is widened, never narrowed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `auto-fan-configuration`: the stored setting accepts a `select` or an
  `input_select` entity, and the selector domain restriction becomes an
  accepted-domain list enforced identically by the form, the card and the write
  gate.
- `fan-mode-source`: the effective fan-mode list may come from a `select` or an
  `input_select`, usable under the same rule, and the command is applied with
  the service of the domain that supplied the list.
- `auto-fan-dashboard`: the served `entity` field carries the accepted-domain
  list rather than a single domain, so the card's picker offers both.

## Impact

- `custom_components/vtherm_auto_fan_extended/`: `const.py` (the pair of
  accepted domains), `config_flow.py` (selector and docstrings),
  `websocket_api.py` (served domain filter), `config_store.py` (write-path
  validation and docstring), `manager.py` (service domain derived from the
  destination, module docstring), `selection.py` (docstring wording only).
- Translations: `strings.json`, `translations/en.json` and
  `translations/fr.json` field label and description for the `user` and
  `reconfigure` steps; `ui/src/translations.ts` en and fr card label.
- `ui/src/fields.ts` needs no change: it already passes the served `domains`
  list through to the selector.
- Documentation: the French technical doc that describes the setting, and
  `CHANGELOG.md` under the unreleased `1.2.0-beta1`.
- Tests: `test_selection.py`, `test_config_store.py`, `test_websocket_api.py`,
  `test_auto_fan_mode.py` and `ui/test/config-card.test.ts`.
- Behaviour for every installation that declares a `select` entity today is
  unchanged; nothing is renamed, so stored entries are read as before.
