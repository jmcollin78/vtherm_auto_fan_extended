# Design

## Context

See `proposal.md` — Why. The constraints that shape the approach:

- The plugin is a VTherm **feature manager** plugin. Its four entity platforms
  already attach to the target VTherm device (`self.device_entry =
  manager.device_entry` in `number.py`, `select.py`, `switch.py`, `sensor.py`).
  None of them declares a `translation_key`.
- `registry.entity_bucket()` is the authoritative in-memory view of the live
  entities, keyed by VTherm `unique_id`.
- `manager.add_custom_attributes()` already publishes the `auto_fan` section.
- `__init__.py` registers `entry.add_update_listener(_async_update_options)`,
  and that listener calls `async_reload(entry.entry_id)`. **Any** entry change
  therefore reloads the whole integration.
- The dashboard never persists a third-party plugin's fields:
  `panel.ts` computes `const tab = definitionOfContribution(entry.id)?.definition.tab`
  and its `proposeChanges` becomes a `console.warn` no-op when `tab` is
  undefined. `save_actions: "component"` means "the plugin draws its own
  actions row, the dashboard draws no footer".
- `getEntryEntities()` indexes entities by `translation_key`, so it cannot see
  any auto fan entity today. It is pure and synchronous, so a visibility
  predicate may call it, but it is the *wrong* channel here.
- The repository has no `ui/`, no WebSocket tests, no UI plugin tests, and no
  Node tooling in `.github/workflows/`.

## Goals / Non-Goals

**Goals**

- The dashboard is never a hard dependency: absence or an incompatible version
  leaves Home Assistant behaviour byte-identical.
- One validation path for exclusion patterns, shared by the native reconfigure
  step and the card, so the two writers cannot diverge.
- A failed save writes nothing at all, and the user keeps their input.
- The card's Save button behaves like the native ones: local draft, explicit
  discard, per-field errors.

**Non-Goals**

- No `global_config` contribution: there is no global entry, every entry
  targets one thermostat.
- No parallel configuration store: the entities stay the single source of truth.
- No change to `selection.py`, `number.py` bounds or the selection algorithm.
- No `translation_key` on existing entities — no identity migration, ever.

## Decisions

### D1 — Write channel: a dedicated WebSocket API, not `hass.callService`

The card sends `config/get` and `config/save` to a plugin-owned WebSocket
module.

*Why*: three properties the `callService`-per-entity route cannot give.

1. **Atomicity.** `manager.on_config_changed()` calls `_evaluate()`; calling it
   once per field would evaluate N intermediate, mutually incoherent states
   (e.g. rest mode `turbo` while thresholds still describe `quiet`). A batch
   validates everything, writes everything, then triggers exactly one
   re-evaluation.
2. **Bounds live in Python only.** With `callService` the card would have to
   restate `THRESHOLD_MIN/MAX/STEP` and the per-mode default repartition in
   TypeScript, creating a second source of truth that drifts.
3. **Per-field errors.** `callService` gives one exception per entity with no
   field identity; the user learns "value out of range" without learning which
   control.

*Alternative rejected*: `hass.callService` per entity (what
`vtherm_auto_start_stop` does). It writes immediately with no draft, hence no
Save button — precisely the behaviour the user asked to avoid. It would also
require `translation_key` on all four entities to be discoverable.

*Consequence*: `save_actions: "component"` on the contribution. The dashboard
then draws no footer, and the card renders its own actions row — align right,
`justify-content: flex-end`, destructive action isolated left.

### D2 — Discovery: the `auto_fan` attribute, not the entity registry

`visible: ({hass, thermostatId}) => isAutoFanThermostat(hass, thermostatId)`,
where the predicate checks the `auto_fan` attribute of the thermostat's climate
entity, with a fallback on the registry (`entities.some(e => e.platform ===
"vtherm_auto_fan_extended")`).

*Why*: `getEntryEntities().byKey` is keyed by `translation_key` and finds
nothing here, and adding translation keys would be an identity change to four
existing entities. The registry entry does expose `platform`, which is enough
for a fallback. The attribute route is also strictly better data: it is the
value the widget displays anyway.

*Requirement this creates*: `manager.add_custom_attributes()` must be reachable
from the moment the manager exists — not only after a first evaluation — or a
freshly added thermostat is invisible until its first cycle. Implemented by
`manager._publish_section()` at the end of `post_init()`, which writes the
section straight into `_vtherm._attr_extra_state_attributes`.

*Why not `update_custom_attributes()`*: the original wording of this decision
called `_vtherm.update_custom_attributes()` instead. That does not work at that
point in the lifecycle, for two independent reasons. The manager is not in the
thermostat's manager list yet, so the call would not reach it at all; and the
attributes it reads include `_cycle_min` and `_max_on_percent`, which the
external managers only assign later, so the call would raise
`AttributeError` on a thermostat that is still being built. Writing in place
keeps the single top-level key reachable from the moment the manager exists,
which is what this section requires, without depending on the rest of the
lifecycle having finished.

*Predicate purity*: synchronous, no WebSocket, tolerant of a missing
`hass.entities` / missing device. Never match by display name or `entity_id`
suffix. Distinguish absent from `0`, `false` and `unavailable`.

### D3 — `exclusion_patterns`: merge, validate, and reload last

The patterns live in `entry.data[CONF_EXCLUSION_PATTERNS]` — the same place the
native reconfigure step writes. One storage location, no divergence possible.

The save handler orders its work for one reason: the entry update fires the
existing update listener, which reloads the entry, which tears down and rebuilds
every entity and empties `entity_bucket`.

1. Validate the whole batch, regexes included, using the **same** helper the
   config flow uses (extracted from `config_flow._invalid_patterns`).
2. Validate every requested threshold against the **post-write participant
   set** — a threshold for a `fan_mode` the new patterns exclude would be
   accepted then silently destroyed by the reconciliation.
3. Apply the entity values (plain `_attr_*` assignment, cannot fail once
   validated).
4. Write the entry **last**, merging:
   `data={**entry.data, CONF_EXCLUSION_PATTERNS: patterns}`.
   A bare `data={"exclusion_patterns": ...}` would drop `CONF_TARGET_VTHERM` and
   destroy the entry — the exact value-loss defect recorded in the pellet
   reference.
5. Trigger one `on_config_changed()` when the patterns did **not** change; when
   they did, let the reload do the re-evaluation.

*Alternative rejected*: write the entry first. The reload would then race the
entity writes, and the writes would land on torn-down entities.

*Accepted cost*: a save that changes patterns causes a visible integration
reload. The card says so in the field's help text instead of hiding it.

### D4 — Two payload shapes, one field schema served by Python

`config/get` returns `{thermostat, entry_id, values, fields}`; `config/save`
takes `{thermostat, values}` and returns the same payload plus `{errors, saved}`.
`fields` is a `FieldPayload[]` with `{key, kind, min?, max?, step?, unit?,
options?}` built from the Python constants, so the card never invents a bound.

A refusal is answered as a **result** with `saved: false` and per-field error
codes, not as a WebSocket error — an error carries one text that the card
cannot place at the control it concerns. This mirrors the reference
implementation.

Kinds used: `number` (thresholds), `select` (rest mode), `boolean` (enable),
`text_list` (exclusion patterns). The card translates kinds to SDK
`FieldDefinition`s in exactly one module; an unknown kind degrades to a text box
rather than throwing.

### D5 — `@require_admin` on both commands, including the read

The read discloses exclusion patterns and internal thresholds. It is not a
public read. Authorization is checked on every command, and a non-admin gets an
explicit refusal rather than a partially redacted payload.

### D6 — Compatibility and distribution

`DASHBOARD_VERSION = ">=0.3.0-0,<1.0"` — matches the SDK and dashboard 0.3.1 the
plugin is built against, with a semver range that tolerates patch and minor
drift and refuses a 1.0 break. Registration is guarded by
`"vtherm_dashboard" in hass.config.components`, memoised per domain, and
unregistered only when the last entry unloads.

`manifest.json` gains `after_dependencies: ["http", "vtherm_dashboard"]` without
overwriting anything already there, and **without** becoming a hard dependency.

The bundle is built by Vite, embeds the SDK (no import map exists in the
dashboard page), and is **committed** under
`custom_components/vtherm_auto_fan_extended/www/` together with its sources,
because no workflow installs Node. The URL carries `?v={manifest_version}`.

## Risks / Trade-offs

- **[Card and native UI are two writers to the same entities]** → Accepted:
  same source of truth, last write wins, which is already true of two HA
  browser tabs. The card never caches a write, it re-reads after save.
- **[A pattern change deletes threshold entities and loses their values]** →
  Documented behaviour of the existing reconciliation. Mitigated by validating
  thresholds against the post-write participant set, and by the card never
  reading an absent threshold as `0`.
- **[The reload makes `config/get` racy right after a save that changed
  patterns]** → The save response carries the authoritative post-write values;
  the card applies them instead of issuing an immediate re-read, and the widget
  tolerates a temporarily missing attribute.
- **[Dashboard absent or too old must stay silent]** → Registration is a no-op
  guarded on `hass.config.components`; an incompatible range leaves the plugin
  in `dashboard_incompatible` state without logging an error. Verified by a
  dedicated test.
- **[The committed bundle can drift from its sources]** → The build is
  reproducible; a CI-less repository must verify
  `git diff --exit-code -- custom_components/vtherm_auto_fan_extended/www/`
  after a rebuild, and the acceptance checklist requires it.
- **[Two Redis-like caches of the field schema]** → None: `fields` is computed
  from the Python constants on every read. Only the card's kind→widget mapping
  is TypeScript, and it degrades instead of asserting.
- **[A save that mixes entity values and patterns is only partially atomic]** →
  A validation failure writes nothing, so partial application cannot happen.
  A reload *after* a successful write is not a partial failure: the persisted
  state is complete and the entities are rebuilt from it.

## Migration Plan

1. Ship the code with the bundle and the WebSocket module; `manifest.json` to
   `0.2.0`.
2. On upgrade, existing installations have no dashboard: registration is
   skipped, nothing changes. Users with the dashboard gain the widget and the
   card on their next restart.
3. Rollback: removing the `ui` registration block and the `www/` bundle returns
   the plugin to its previous behaviour. No entity, `unique_id` or entry data is
   migrated by this change, so a rollback loses neither thresholds nor
   patterns.
4. A user who edited patterns from the card and then reverts the plugin keeps
   their patterns: they live in `entry.data`, written by the same field the
   native reconfigure step edits.

## Open Questions

None. The dashboard version is confirmed at 0.3.1, the write channel, the
editable scope and the widget set are settled, and the compatibility range is
pinned to the SDK actually published.
