# API WebSocket de configuration — `config/get` et `config/save`

Ce document décrit les deux commandes WebSocket que la carte de configuration du
tableau de bord utilise pour lire et écrire les réglages de l'auto-fan :
leurs schémas, la forme exacte de leurs réponses, la description des champs et
le code d'erreur associé à chaque refus.

Il complète :

- [`auto-fan-dashboard.md`](./auto-fan-dashboard.md) — déclaration du plugin,
  widget et carte de configuration ;
- [`auto-fan-plugin.md`](./auto-fan-plugin.md) — architecture de la feature
  manager externe ;
- [`specifications-fr.md`](./specifications-fr.md) — spécification fonctionnelle
  des seuils par `fan_mode`.

Tout ce qui suit est vérifiable dans
`custom_components/vtherm_auto_fan_extended/websocket_api.py`,
`config_store.py` et `tests/test_websocket_api.py`.

---

## 1. Pourquoi des commandes WebSocket

Le tableau de bord ne sait pas persister la configuration d'un plugin tiers : il
ne connaît ni les bornes des champs, ni leurs dépendances. La carte doit donc
écrire elle-même, et elle a besoin pour cela d'un canal.

Trois décisions découlent de cette contrainte.

| Décision | Raison |
| --- | --- |
| Un canal WebSocket, pas un service | Un service ne renvoie pas de réponse typée à l'appelant ; la carte a besoin de relire ce qui a été écrit et de placer chaque refus sur le contrôle concerné |
| Un **lot**, pas un champ par appel | Les motifs d'exclusion décident **quels seuils existent** : les écrire un par un laisserait le runtime évaluer des états intermédiaires incohérents |
| Les bornes décrites par Python | Une borne changée côté Python atteint la carte **sans reconstruire le bundle** |

Le module ne porte aucune sémantique propre : les commandes résolvent,
valident et écrivent à travers `config_store`, et décrivent les champs à partir
des constantes de `const.py`.

---

## 2. Enregistrement et cycle de vie

```python
WS_GET_CONFIG = f"{DOMAIN}/config/get"    # vtherm_auto_fan_extended/config/get
WS_SAVE_CONFIG = f"{DOMAIN}/config/save"  # vtherm_auto_fan_extended/config/save
```

Les deux commandes sont enregistrées par `async_setup_commands`, appelé depuis
`async_setup` (setup YAML) **et** depuis `async_setup_entry` — le second appel
couvre le cas où l'intégration est configurée après le démarrage.

L'enregistrement est idempotent : `websocket_api.async_register_command`
**remplace** le handler en place au lieu d'en ajouter un second. Le drapeau
`DATA_WEBSOCKET_REGISTERED` ne fait qu'épargner le travail redondant, il n'est
pas ce qui garantit l'unicité — c'est ce que vérifie
`test_setting_up_twice_leaves_a_single_handler`.

Le retrait (`async_unregister_commands`) n'a lieu que lorsque **la dernière**
entrée de configuration est déchargée.

---

## 3. `vtherm_auto_fan_extended/config/get`

### 3.1 Schéma de la requête

```python
{
    vol.Required("type"): WS_GET_CONFIG,
    vol.Optional("thermostat"): vol.Any(None, cv.string),
}
```

| Clé | Requis | Type | Sens |
| --- | --- | --- | --- |
| `type` | oui | `str` | `vtherm_auto_fan_extended/config/get` |
| `thermostat` | non | `str` ou `null` | L'`unique_id` du VTherm ciblé |

Il n'y a **pas de clé `scope`** : cette intégration porte une configuration par
thermostat, donc l'identifiant du thermostat est la cible entière.

La commande est décorée `@require_admin` + `@websocket_command(...)` +
`@callback` : c'est une lecture synchrone, elle répond dans la boucle
d'événements.

### 3.2 Résolution de la cible

```python
thermostat = msg.get(ATTR_THERMOSTAT) or sole_target(hass)
```

`sole_target(hass)` ne répond un identifiant que s'il existe **exactement une**
cible configurée parmi les entrées du plugin. Zéro cible, ou plusieurs : la
fonction renvoie `None`.

Un `thermostat` absent, `null` ou vide est donc résolu de la même façon. Une
cible inconnue n'est **pas** une erreur : elle est renvoyée telle quelle, avec
`entry_id: null` et des valeurs par défaut (voir §3.3).

### 3.3 Réponse

```python
{
    "thermostat": ...,
    "entry_id": ...,
    "values": {...},
    "fields": [...],
}
```

| Clé | Type | Sens |
| --- | --- | --- |
| `thermostat` | `str` | La cible résolue ; `""` si aucune cible n'a pu être résolue |
| `entry_id` | `str \| null` | L'entrée de configuration qui porte les réglages de ce thermostat, `null` si aucune |
| `values` | `dict` | Les valeurs en vigueur, indexées par clé de champ |
| `fields` | `list` | La description d'un contrôle par valeur |

`values` contient :

| Clé | Type | Source |
| --- | --- | --- |
| `enabled` | `bool` | `switch.is_on`, ou `DEFAULT_AUTO_FAN_ENABLED` si le switch n'existe pas |
| `rest_mode` | `str \| null` | L'option courante du `select`, si elle fait toujours partie des `fan_mode` ; sinon `compute_default_rest_mode(...)` |
| `threshold.<fan_mode>` | `float \| null` | `native_value` de l'entité `number`, `float(...)` ou `null` |
| `exclusion_patterns` | `list[str]` | Les motifs stockés dans `entry.data`, ou `DEFAULT_EXCLUSION_PATTERNS` sans entrée |

Deux distinctions importantes, chacune couverte par un test :

- **`null` n'est pas `0`.** Une entité de seuil qui existe mais n'a pas encore
  de valeur est rapportée `null`. `0` est une valeur parfaitement valide — un
  seuil inactif.
- **Une clé absente n'est pas `null`.** Un `fan_mode` dont l'entité `number`
  n'existe pas ne produit **aucune** clé `threshold.<mode>`. C'est ce qui
  garantit que `fields` ne propose jamais un seuil sans entité derrière.

Pour une cible inconnue, `values` vaut exactement :

```python
{
    "enabled": True,
    "rest_mode": None,
    "exclusion_patterns": [...],
}
```

soit aucune clé `threshold.*` et `entry_id: null`.

### 3.4 Ordre de `fields`

`fields` est construit à partir des valeurs en vigueur :

1. un `threshold.<fan_mode>` par clé `threshold.*` de `values`, dans l'ordre de
   `values` ;
2. `rest_mode` ;
3. `enabled` ;
4. `exclusion_patterns`.

L'ensemble des clés de `fields` est donc **égal** à l'ensemble des clés de
`values`, mais **l'ordre diffère** : les seuils d'abord, puis les trois réglages
généraux. C'est ce qu'affirme
`test_fields_describe_one_control_per_value` (égalité d'ensembles), et non une
égalité de séquences.

---

## 4. `vtherm_auto_fan_extended/config/save`

### 4.1 Schéma de la requête

```python
{
    vol.Required("type"): WS_SAVE_CONFIG,
    vol.Optional("thermostat"): vol.Any(None, cv.string),
    vol.Required("values"): dict,
}
```

La commande est décorée `@require_admin` + `@websocket_command(...)` +
`@async_response` : l'écriture est asynchrone, elle peut attendre le
rafraîchissement du manager.

`values` est le lot complet des changements ; les clés absentes du lot ne sont
pas touchées.

### 4.2 Un refus est un résultat, pas une erreur de transport

C'est la règle structurante du module. Une erreur de transport ne porte qu'un
seul texte, que la carte n'a nulle part où placer : elle ne peut pas dire
*lisibilité* sous le champ fautif. Un refus est donc renvoyé comme un résultat
normal, avec les codes par champ.

Seule une requête **sans cible résoluble** est une erreur de transport.

### 4.3 Réponse d'un succès

```python
{
    **_config_payload(applied, unit),
    "errors": {},
    "saved": True,
}
```

`applied` est la configuration **relue après écriture** (`resolve_effective`
appelé en fin de `apply_values`), pas un écho du lot soumis. La carte peut donc
adopter la réponse comme nouvel état de référence sans relire.

### 4.4 Réponse d'un refus

```python
{
    **_config_payload(effective, unit),
    "errors": { "<clé de champ>": "<code>", ... },
    "saved": False,
}
```

`effective` est la configuration **avant** écriture : rien n'a été appliqué.
`errors` est indexé par clé de champ, ce qui permet à la carte de rendre chaque
message sous le contrôle concerné.

L'ensemble des clés de la réponse est identique dans les deux cas ; seuls
`errors` et `saved` changent de valeur. Une carte peut donc typer une seule
forme, `SavePayload extends ConfigPayload`.

---

## 5. Description des champs

`fields` est une liste d'objets `{key, kind, ...}`. Le `kind` détermine les
autres clés.

| `kind` | Clés supplémentaires | Contrôle attendu |
| --- | --- | --- |
| `number` | `min`, `max`, `step`, `unit` | Un champ numérique borné |
| `select` | `options` | Une liste de choix |
| `boolean` | — | Un interrupteur |
| `text_list` | — | Une liste de textes |

Un `kind` inconnu de la carte se dégrade en champ texte : c'est un choix
explicite, pour qu'un `kind` ajouté côté Python reste éditable plutôt que de
faire disparaître le champ.

### 5.1 Le champ de seuil

```python
{
    "key": f"threshold.{fan_mode}",
    "kind": "number",
    "min": THRESHOLD_MIN,   # 0.0
    "max": THRESHOLD_MAX,   # 10.0
    "step": THRESHOLD_STEP, # 0.1
    "unit": <unité de température de HA>,
}
```

Les bornes viennent de `const.py`, pas de la carte. Elles sont **les mêmes**
que celles que déclare l'entité `number`, donc une valeur acceptée par la
validation est une valeur que l'entité accepte. Couvert par
`test_threshold_field_carries_the_python_bounds`.

`unit` est lue sur `hass.config.units.temperature_unit`, avec `null` en repli si
elle n'est pas lisible — la clé est toujours présente.

### 5.2 Le champ de mode de repos

```python
{
    "key": "rest_mode",
    "kind": "select",
    "options": list(effective.fan_modes),
}
```

`fan_modes` vient du manager vivant (`manager.available_fan_modes`) ; sans
manager, les entités `number` présentes sont la seule évidence disponible, et
une liste vide vaut mieux qu'une liste devinée. La carte n'a donc aucune liste
en dur.

### 5.3 Les deux champs simples

```python
{"key": "enabled", "kind": "boolean"}
{"key": "exclusion_patterns", "kind": "text_list"}
```

---

## 6. Codes d'erreur par champ

| Code | Constante | Émis quand |
| --- | --- | --- |
| `unknown_field` | `ERR_UNKNOWN_FIELD` | La clé soumise n'existe pas dans les valeurs en vigueur |
| `invalid_type` | `ERR_INVALID_TYPE` | Le type Python de la valeur n'est pas celui du champ |
| `out_of_range` | `ERR_OUT_OF_RANGE` | La valeur est hors bornes, hors domaine, ou décrit un contrôle qui n'existera pas |
| `invalid_regex` | `ERR_INVALID_REGEX` | Un motif d'exclusion ne compile pas |

Ces quatre codes répondent à la question « qu'est-ce qui ne va pas avec **ce**
contrôle », ce qui permet à la carte de placer le message au bon endroit.

À quoi s'ajoute, au niveau du transport et non du champ :

| Code | Émis quand |
| --- | --- |
| `unauthorized` | L'appelant n'est pas administrateur (§9) |

---

## 7. Règles de validation

`validate_values` parcourt le lot et renvoie une correspondance
`{clé: code}`. Trois règles de conduite :

1. **Tous les champs fautifs sont signalés**, pas seulement le premier.
   Corriger un formulaire un refus à la fois serait pénible.
2. **Une clé inconnue est refusée**, pas ignorée. Une carte qui nomme un champ
   que le plugin ne connaît pas est désynchronisée ; ignorer la valeur
   permettrait à la carte de rapporter un succès qui n'a pas eu lieu.
3. **Rien n'est écrit tant que le lot n'est pas entièrement valide.** Le lot est
   atomique du point de vue de l'appelant.

### 7.1 Par champ

| Champ | Règle | Code en cas d'échec |
| --- | --- | --- |
| `threshold.<mode>` | Entier ou flottant, **jamais** un `bool` | `invalid_type` |
| `threshold.<mode>` | Ni `NaN` ni `±inf` | `out_of_range` |
| `threshold.<mode>` | `0.0 <= valeur <= 10.0` | `out_of_range` |
| `enabled` | `bool` strict | `invalid_type` |
| `rest_mode` | `str` appartenant à `fan_modes` | `out_of_range` |
| `exclusion_patterns` | `list` de `str` | `invalid_type` |
| `exclusion_patterns` | Chaque motif compile | `invalid_regex` |

Le refus explicite de `bool` sur un seuil n'est pas de la coquetterie : `bool`
est une sous-classe de `int` en Python, et `True` ne doit pas devenir un seuil
d'un degré.

### 7.2 La règle des participants

Elle n'est évaluée que si **aucune autre erreur** n'a été trouvée :

```python
if not errors:
    errors.update(_validate_participants(changes, effective))
```

Un lot qui, **simultanément**, exclut un `fan_mode` et fournit un seuil pour ce
`fan_mode` est refusé avec `out_of_range` sur `threshold.<mode>`. Les motifs du
lot décident en effet quels seuils existent après l'enregistrement : accepter ce
seuil écrirait une valeur que rien ne lit, puis supprimerait l'entité dans le
même enregistrement.

La règle est conditionnée aux autres erreurs parce qu'elle compare le lot aux
`fan_modes` **en vigueur** : si le lot est déjà fautif ailleurs, la comparaison
n'a pas de sens et produirait du bruit sur des champs que l'utilisateur n'a pas
touchés.

---

## 8. L'écriture

`apply_values` n'est appelé qu'avec un lot déjà accepté. Son ordre est
délibéré.

1. **Les valeurs d'entités d'abord**, dans l'ordre des clés du lot reçu. Une
   entité absente n'est pas une erreur : le motif qui l'a retirée peut être dans
   le même lot. L'écriture passe par `_publish`, qui affecte l'attribut `_attr_*`
   puis appelle `async_write_ha_state()` — exactement ce que fait le setter de
   l'entité.
2. **Les motifs ensuite**, et seulement s'ils diffèrent des motifs stockés :

   ```python
   hass.config_entries.async_update_entry(
       entry,
       data={
           **entry.data,
           CONF_EXCLUSION_PATTERNS: list(changes[FIELD_EXCLUSION_PATTERNS]),
       },
   )
   ```

   Le `**entry.data` n'est pas décoratif : les données de l'entrée portent à la
   fois la cible (`target_vtherm_unique_id`) et les motifs. Un `data={...}` nu
   supprimerait la cible et orphelinerait la configuration.

3. **Sinon**, le manager est rafraîchi **une seule fois** pour tout le lot :

   ```python
   manager = get_manager(hass, thermostat)
   if manager is not None:
       await manager.on_config_changed()
   ```

   Pas une fois par champ : le manager réévalue l'ensemble.

Quand les motifs changent, le manager n'est **pas** rafraîchi ici : la mise à
jour de l'entrée déclenche `_async_update_options`, qui recharge l'entrée, ce
qui recrée les entités de seuil et réévalue tout. Un second rafraîchissement
serait redondant. Le détail est dans
[`auto-fan-dashboard.md`](./auto-fan-dashboard.md) §7.

---

## 9. Permission

Les deux commandes portent `@require_admin`. Un utilisateur non administrateur
reçoit une erreur de transport `unauthorized` — ni lecture, ni écriture.

Deux tests le couvrent :

| Test | Ce qu'il vérifie |
| --- | --- |
| `test_a_non_administrator_cannot_read_the_configuration` | `success` faux et `error.code == "unauthorized"` |
| `test_a_non_administrator_cannot_save_and_nothing_is_written` | idem, **et** que l'entité de seuil garde sa valeur d'origine |

Le second est le plus important : il ne suffit pas que l'appel échoue, il faut
qu'il n'ait rien écrit.

---

## 10. Un code déclaré mais jamais émis

`const.py` déclare :

```python
ERR_NO_CONFIG_ENTRY = "no_config_entry"
```

avec le commentaire « code de transport, utilisé seulement quand aucune entrée
ne porte les réglages d'un thermostat ». **Aucun handler ne l'émet** : une cible
sans entrée est une réponse normale, avec `entry_id: null` (§3.2).

Le catalogue de traduction du bundle porte pourtant une clé
`error.no_config_entry`. C'est le côté mort de la paire : la constante et la
traduction existent, le code n'est jamais produit. À nettoyer d'un côté ou de
l'autre, ou à câbler si un cas d'usage apparaît.

---

## 11. Couverture de test

`tests/test_websocket_api.py` contient 16 tests, un par comportement asserté.

| Test | Comportement |
| --- | --- |
| `test_get_returns_the_thermostat_and_its_entry` | La réponse nomme le thermostat et son entrée |
| `test_values_are_the_four_editable_settings` | Les quatre réglages éditables sont présents, par clé |
| `test_threshold_entity_absent_from_the_answer_when_missing` | Un `fan_mode` sans entité ne produit pas de clé |
| `test_none_value_is_reported_as_none_not_zero` | Une entité sans valeur reste `null` |
| `test_fields_describe_one_control_per_value` | Autant de champs que de valeurs, clés égales |
| `test_threshold_field_carries_the_python_bounds` | `min`, `max`, `step` viennent des constantes |
| `test_rest_mode_field_offers_the_fan_modes_present` | `options` = les `fan_mode` présents ; `kind` des trois autres champs |
| `test_omitted_thermostat_resolves_the_only_configured_target` | Cible omise + une seule cible configurée ⇒ résolue |
| `test_unknown_thermostat_answers_no_entry_and_no_values` | Cible inconnue ⇒ `entry_id: null`, pas de `threshold.*` |
| `test_save_reports_success_and_the_values_in_effect` | Succès : `saved: true`, valeurs relues |
| `test_a_refused_save_is_a_result_not_a_transport_error` | Refus : `success` vrai, `saved: false`, codes par champ |
| `test_a_refused_save_writes_nothing` | Un refus n'écrit aucune entité |
| `test_a_non_administrator_cannot_read_the_configuration` | `unauthorized` en lecture |
| `test_a_non_administrator_cannot_save_and_nothing_is_written` | `unauthorized` en écriture, aucune écriture |
| `test_setting_up_twice_leaves_a_single_handler` | L'enregistrement est idempotent |
| `test_unregistering_removes_both_commands_once` | Le retrait enlève bien les deux commandes |

---

## 12. Exemple complet

Lire :

```json
{"id": 1, "type": "vtherm_auto_fan_extended/config/get", "thermostat": "vt-abc"}
```

Réponse (extrait) :

```json
{
  "id": 1,
  "type": "result",
  "success": true,
  "result": {
    "thermostat": "vt-abc",
    "entry_id": "01J8Z…",
    "values": {
      "enabled": true,
      "rest_mode": "low",
      "threshold.low": 1.5,
      "threshold.high": 3.0,
      "exclusion_patterns": ["off", "^auto$"]
    },
    "fields": [
      {"key": "threshold.low", "kind": "number", "min": 0.0, "max": 10.0, "step": 0.1, "unit": "°C"},
      {"key": "threshold.high", "kind": "number", "min": 0.0, "max": 10.0, "step": 0.1, "unit": "°C"},
      {"key": "rest_mode", "kind": "select", "options": ["low", "medium", "high"]},
      {"key": "enabled", "kind": "boolean"},
      {"key": "exclusion_patterns", "kind": "text_list"}
    ]
  }
}
```

Écrire un lot refusé :

```json
{
  "id": 2,
  "type": "vtherm_auto_fan_extended/config/save",
  "thermostat": "vt-abc",
  "values": {"threshold.low": 42, "rest_mode": "turbo"}
}
```

Réponse :

```json
{
  "id": 2,
  "type": "result",
  "success": true,
  "result": {
    "thermostat": "vt-abc",
    "entry_id": "01J8Z…",
    "values": { "...": "les valeurs en vigueur, inchangées" },
    "fields": [ "..." ],
    "errors": {"threshold.low": "out_of_range", "rest_mode": "out_of_range"},
    "saved": false
  }
}
```

Les deux erreurs sont signalées ensemble, et rien n'a été écrit.
