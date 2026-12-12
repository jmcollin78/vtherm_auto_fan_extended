# API WebSocket de configuration — `config/get`, `config/save` et `config/scope`

Ce document décrit les trois commandes WebSocket que la carte de configuration du
tableau de bord utilise pour lire, écrire et basculer la portée des réglages de
l'auto-fan : leurs schémas, la forme exacte de leurs réponses, la description
des champs et le code d'erreur associé à chaque refus.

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
WS_SET_SCOPE = f"{DOMAIN}/config/scope"   # vtherm_auto_fan_extended/config/scope
```

Les trois commandes sont enregistrées par `async_setup_commands`, appelé depuis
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
    "scope": "dedicated" | "global",
    "can_revert": True | False,
    "entry_id": ...,
    "values": {...},
    "fields": [...],
}
```

| Clé | Type | Sens |
| --- | --- | --- |
| `thermostat` | `str` | La cible résolue ; `""` si aucune cible n'a pu être résolue |
| `scope` | `"dedicated" \| "global"` | `"dedicated"` lorsqu'une entrée de configuration dédiée porte les réglages de ce thermostat ; `"global"` lorsqu'il utilise la configuration centrale par défaut |
| `can_revert` | `bool` | `true` lorsque l'entrée dédiée peut être supprimée sans décharger toute l'intégration (au moins une autre entrée existe) |
| `entry_id` | `str \| null` | L'entrée de configuration qui porte les réglages de ce thermostat, `null` si aucune |
| `values` | `dict` | Les valeurs en vigueur, indexées par clé de champ |
| `fields` | `list` | La description d'un contrôle par valeur |

`values` contient :

| Clé | Type | Source |
| --- | --- | --- |
| `enabled` | `bool` | `switch.is_on`, ou `DEFAULT_AUTO_FAN_ENABLED` si le switch n'existe pas |
| `rest_mode` | `str \| null` | L'option courante du `select`, si elle fait toujours partie des `fan_mode` ; sinon `compute_default_rest_mode(...)` |
| `hysteresis` | `float` | `native_value` de l'entité `number`, ou `DEFAULT_HYSTERESIS_CELSIUS` / `DEFAULT_HYSTERESIS_FAHRENHEIT` selon l'unité si elle n'existe pas |
| `min_delay` | `int` | `native_value` de l'entité `number`, ou `DEFAULT_MIN_DELAY_MINUTES` si elle n'existe pas |
| `threshold.<fan_mode>` | `float \| null` | `native_value` de l'entité `number`, `float(...)` ou `null` |
| `exclusion_patterns` | `list[str]` | Les motifs stockés dans `entry.data`, ou `DEFAULT_EXCLUSION_PATTERNS` sans entrée |
| `fan_mode_select_entity` | `str \| null` | L'identifiant de l'entité `select` ou `input_select` stocké dans `entry.data`, ou `null` quand aucune n'est déclarée |

L'ordre ci-dessus est celui de `resolve_effective`, donc celui de `values` dans
la réponse. Il **diffère** de l'ordre de `fields` (§3.4) : les réglages stockés
dans l'entrée viennent en dernier parce qu'ils sont lus après les entités. Cet
ordre ne porte aucune information de présentation — seul celui de `fields` en
porte une.

Trois distinctions importantes, chacune couverte par un test :

- **`null` n'est pas `0`.** Une entité de seuil qui existe mais n'a pas encore
  de valeur est rapportée `null`. `0` est une valeur parfaitement valide — un
  seuil inactif.
- **Une clé absente n'est pas `null`.** Un `fan_mode` dont l'entité `number`
  n'existe pas ne produit **aucune** clé `threshold.<mode>`. C'est ce qui
  garantit que `fields` ne propose jamais un seuil sans entité derrière.
- **Les réglages globaux, eux, sont toujours présents.** Aucun ne dépend d'un
  `fan_mode` : `hysteresis` et `min_delay` sont servis même sans entité derrière,
  avec la valeur par défaut — un défaut plutôt qu'une absence, parce qu'un `null`
  obligerait chaque lecteur à connaître la règle de repli.
  `fan_mode_select_entity` suit la même règle de présence, mais son `null` porte
  un sens : aucune entité source n'est déclarée (voir §8).

Pour une cible inconnue, `values` vaut exactement :

```python
{
    "enabled": True,
    "rest_mode": None,
    "hysteresis": 0.2,
    "min_delay": 1,
    "exclusion_patterns": [...],
    "fan_mode_select_entity": None,
}
```

soit aucune clé `threshold.*` et `entry_id: null`. Les réglages qui ne dépendent
d'aucun `fan_mode` restent servis : le formulaire de la carte est complet même
avant qu'une entité n'existe, et une valeur enregistrée pour une cible inconnue
est refusée par son nom plutôt que silencieusement ignorée.
`fan_mode_select_entity` est servi `null` pour la même raison qu'une entité
absente : sans entrée de configuration, aucune entité source n'est déclarée.

`fan_mode_select_entity` est la seule valeur qui décrit **un autre état que le
runtime** : elle vient de `entry.data`, pas d'une entité. Elle reste donc `null`
tant que l'entrée n'en porte pas, alors même qu'une entité `select` ou
`input_select` exploitable peut exister dans la maison — c'est le manager qui la
découvre, pas la carte.

### 3.4 Ordre de `fields`

`fields` est construit à partir des valeurs en vigueur :

1. un `threshold.<fan_mode>` par clé `threshold.*` de `values`, dans l'ordre de
   `values` ;
2. `rest_mode` ;
3. `enabled` ;
4. `fan_mode_select_entity` ;
5. `exclusion_patterns` ;
6. `hysteresis` ;
7. `min_delay`.

L'ensemble des clés de `fields` est donc **égal** à l'ensemble des clés de
`values`, mais **l'ordre diffère** : les seuils d'abord, puis les sept réglages
généraux. C'est ce qu'affirme
`test_fields_describe_one_control_per_value` (égalité d'ensembles), et non une
égalité de séquences.

Cet ordre est **la seule information de position** dont dispose la carte : aucun
rang n'est publié à côté des champs. `fan_mode_select_entity` est servi avant
`exclusion_patterns` parce que les deux sont des listes de même rang dans la
carte, et que l'ordre servi est ce qui tranche l'égalité. C'est ce qu'affirme
`test_select_entity_field_precedes_the_exclusions`.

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

Seule une requête **sans entrée de configuration dédiée** (`no_config_entry`) est
une erreur de transport.

### 4.4 `vtherm_auto_fan_extended/config/scope`

```python
{
    vol.Required("type"): WS_SET_SCOPE,
    vol.Required("thermostat"): cv.string,
    vol.Required("scope"): vol.In(["global", "dedicated"]),
}
```

Crée (`scope: "dedicated"`) ou supprime (`scope: "global"`) l'entrée de
configuration dédiée du thermostat ciblé et renvoie la nouvelle configuration
effective (`_config_payload`). Le changement prend effet immédiatement sans
passer par le brouillon de la carte. Supprimer l'unique entrée restante de
l'intégration est refusé avec le code d'erreur `last_config_entry`.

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

### 4.5 Réponse d'un lot partiellement appliqué

Un lot valide peut néanmoins nommer un champ qu'aucune entité ne peut recevoir :
le contrôle n'a pas encore été créé pour ce thermostat, ou le motif qui l'a
retiré se trouve dans le même lot. Ces clés sont collectées par `save_values`
dans `SaveOutcome.not_applied`, et la réponse les nomme :

```python
{
    **_config_payload(applied, unit),
    "errors": {"<clé de champ>": ERR_NOT_APPLIED, ...},
    "saved": False,
}
```

La distinction avec 4.4 est importante : un refus n'écrit **rien**, alors qu'un
lot partiellement appliqué écrit tout ce qu'il peut. `saved` vaut
`not not_applied`, c'est-à-dire qu'il n'est vrai que si **toutes** les clés ont
trouvé leur entité.

Rien n'est stocké nulle part pour un champ sans entité. Répondre `saved: True`
ferait afficher « la configuration a été enregistrée » à la carte, puis la
valeur reviendrait à la lecture suivante — c'est exactement le symptôme d'un
enregistrement perdu. Le code `ERR_NOT_APPLIED` (`"not_applied"`) est traduit par
`error.not_applied` dans les deux catalogues de la carte.

`apply_values` reste disponible comme enveloppe de `save_values` pour les
appelants qui ne s'intéressent qu'aux valeurs écrites.

---

## 5. Description des champs

`fields` est une liste d'objets `{key, kind, ...}`. Le `kind` détermine les
autres clés.

| `kind` | Clés supplémentaires | Contrôle attendu |
| --- | --- | --- |
| `number` | `min`, `max`, `step`, `unit` | Un champ numérique borné |
| `select` | `options` | Une liste de choix |
| `entity` | `domains` | Un sélecteur d'entité restreint aux domaines donnés |
| `boolean` | — | Un interrupteur |
| `text_list` | — | Une liste de textes |

Un `kind` inconnu de la carte se dégrade en champ texte : c'est un choix
explicite, pour qu'un `kind` ajouté côté Python reste éditable plutôt que de
faire disparaître le champ. `entity` est le premier `kind` qui exige de la carte
autre chose qu'un texte ou un nombre : la carte doit lui consacrer un bras
explicite, sinon la dégradation générale s'applique et l'entité n'est plus
choisie dans une liste mais tapée à la main.

`domains` est une liste de domaines HA (`["select", "input_select"]`) et non un
domaine unique : la forme est celle d'un filtre. Le champ des modes est
précisément le cas qui justifie ce choix — il accepte deux domaines depuis la
1.2.0 — et un futur champ pourrait en accepter d'autres sans changer de schéma.
Côté carte, la liste correspond au `EntityFilter` du SDK, donc elle se transmet
telle quelle au sélecteur d'entité.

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

### 5.3 Les champs simples et le champ d'entité

```python
{"key": "enabled", "kind": "boolean"}
{"key": "fan_mode_select_entity", "kind": "entity",
 "domains": ["select", "input_select"]}
{"key": "exclusion_patterns", "kind": "text_list"}
```

`fan_mode_select_entity` est servi **entre** `enabled` et `exclusion_patterns`,
et ce sont ces trois champs qui sont dits « simples » : aucune borne, aucune
liste d'options calculée. Couvert par `test_select_entity_field_precedes_the_exclusions`.

Le champ ne porte **aucune option** : la carte ne reçoit pas la liste des
entités `select` et `input_select` de la maison, elle reçoit le droit d'en
chercher une. C'est la même répartition que pour `rest_mode`, où les options
viennent du runtime et non de la carte, mais poussée un cran plus loin : la
population de ces deux domaines n'est pas une propriété de la configuration,
donc la servir figerait un instantané que la carte devrait rafraîchir elle-même.

`domains` est ce qui empêche de choisir un `climate`, un `input_boolean` ou une
entité disparue de la liste, et ce qui autorise un `input_select` au même titre
qu'un `select`. La validation (§7.1) ne vérifie que le préfixe de domaine, pas
l'existence : le champ accepte donc une entité créée plus tard, ou
temporairement absente.

Le champ n'a **pas** d'entrée dans la table des rangs de la carte. Il est de même
rang que `exclusion_patterns`, et c'est l'ordre servi — `fan_mode_select_entity`
avant `exclusion_patterns` — qui tranche l'égalité dans la carte.

### 5.4 Le champ d'hystérésis

```python
{
    "key": "hysteresis",
    "kind": "number",
    "min": HYSTERESIS_MIN,            # 0.0
    "max": HYSTERESIS_MAX_CELSIUS,    # 2.0, ou HYSTERESIS_MAX_FAHRENHEIT (3.6)
    "step": HYSTERESIS_STEP,          # 0.1
    "unit": <unité de température de HA>,
}
```

Le maximum **suit l'unité** : `3.6` en Fahrenheit, `2.0` sinon. Un même nombre de
degrés d'écart ne représente pas la même sensibilité selon l'unité, et une borne
haute unique obligerait soit à brider les utilisateurs en Celsius, soit à laisser
passer en Fahrenheit des bandes absurdes. Le choix se fait dans
`_hysteresis_field(unit)`, à partir de l'unité déjà lue pour les seuils.

Comme pour les seuils, les bornes viennent de `const.py` et sont **les mêmes** que
celles que déclare l'entité `number`, donc une valeur acceptée par la validation
est une valeur que l'entité accepte. Couvert par
`test_hysteresis_field_carries_the_celsius_bounds` et
`test_hysteresis_field_carries_the_fahrenheit_bounds`.

### 5.5 Le champ de délai minimum

```python
{
    "key": "min_delay",
    "kind": "number",
    "min": MIN_DELAY_MIN,   # 0
    "max": MIN_DELAY_MAX,   # 60
    "step": MIN_DELAY_STEP, # 1
    "unit": None,
}
```

`unit` vaut **`null`** et non l'unité de température : le délai se compte en
minutes, une unité qui ne dépend pas de `hass.config.units`. Servir `°C` sur un
délai ferait afficher « 5 °C » par une carte qui lit `unit` sans le comprendre.
Couvert par `test_min_delay_field_is_unitless_and_in_minutes`.

Les deux champs sont servis pour **toutes** les cibles, y compris une cible
inconnue : le formulaire reste complet même quand aucune entité n'existe encore,
et la validation refuse alors par son nom. Il en va de même de
`fan_mode_select_entity`, dont la valeur se lit dans `entry.data` et vaut donc
`null` sans entrée. C'est ce qu'affirme
`test_values_are_the_seven_editable_settings` et la mise à jour de
`test_unknown_thermostat_answers_no_entry_and_no_values`.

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
| `threshold.<mode>` | Entier ou flottant, **jamais** un `bool` ni `null` | `invalid_type` |
| `threshold.<mode>` | Ni `NaN` ni `±inf` | `out_of_range` |
| `threshold.<mode>` | `0.0 <= valeur <= 10.0` | `out_of_range` |
| `enabled` | `bool` strict | `invalid_type` |
| `rest_mode` | `str` appartenant à `fan_modes` | `out_of_range` |
| `fan_mode_select_entity` | `null`, ou `str` dont le domaine est `select` ou `input_select` | `invalid_type` |
| `exclusion_patterns` | `list` de `str` | `invalid_type` |
| `exclusion_patterns` | Chaque motif compile | `invalid_regex` |
| `hysteresis` | Entier ou flottant, **jamais** un `bool` ni `null` | `invalid_type` |
| `hysteresis` | Ni `NaN` ni `±inf` | `out_of_range` |
| `hysteresis` | `0.0 <= valeur <= 2.0` en Celsius, `0.0 <= valeur <= 3.6` en Fahrenheit | `out_of_range` |
| `min_delay` | Entier ou flottant, **jamais** un `bool` ni `null` | `invalid_type` |
| `min_delay` | Ni `NaN` ni `±inf` | `out_of_range` |
| `min_delay` | `0 <= valeur <= 60` | `out_of_range` |

La borne de l'hystérésis est **la seule règle dépendante de l'unité**. Elle est
donc évaluée avec l'unité en vigueur, et non contre une constante unique :
`_check_hysteresis(value, is_fahrenheit)` reçoit le drapeau porté par
`EffectiveConfig`. C'est la raison d'être du champ `is_fahrenheit` de cette
dataclass : `validate_values(changes, effective)` ne reçoit pas `hass` et n'a donc
aucun autre moyen de lire `hass.config.units.temperature_unit`.

Les deux nouveaux champs partagent la règle de forme des seuils — refus explicite
de `bool`, refus de `NaN` et de `±inf` — parce qu'ils sont écrits par le même
`_publish()` sur des entités `number` de même nature. `min_delay` accepte un
flottant (`5.0` passe) mais `_min_delay_value()` le relit en `int` : l'entité est
un `number` à pas de `1`, et `5.7` y devient `5`.

Le refus explicite de `bool` sur un seuil n'est pas de la coquetterie : `bool`
est une sous-classe de `int` en Python, et `True` ne doit pas devenir un seuil
d'un degré.

`fan_mode_select_entity` est le seul champ dont la validation **ne consulte pas
l'état de la maison**. `_check_select_entity(value)` se contente de `null` ou
d'un `str` dont le domaine est `select` ou `input_select` — elle sépare la
valeur sur le premier point et compare le domaine à `FAN_MODE_SOURCE_DOMAINS` :
l'entité n'a pas besoin d'exister au moment où le réglage est enregistré. Deux
conséquences assumées :

- une entité créée plus tard, ou momentanément absente, reste un réglage valide ;
- le code d'échec est toujours `invalid_type`, jamais `out_of_range` — une
  entité inexistante n'est pas une valeur hors bornes, c'est une chaîne qui n'est
  pas du bon domaine.

C'est aussi pourquoi `null` est **valide** pour ce champ : il ne décrit pas une
valeur de contrôle mais la suppression d'un câblage. Voir §8 pour l'effet de
cette suppression sur `entry.data`.

**Une case vidée arrive en `null`, jamais en clé absente.** Le lot est transmis
en JSON, qui supprime une clé dont la valeur est `undefined` : si la carte
omettait la clé, le plugin recevrait un lot vide, le validerait sans erreur et
répondrait `saved: true` sans rien écrire. La carte envoie donc `null`, et ce
`null` est refusé par son nom. La règle vaut pour tous les champs, pas seulement
les seuils (voir `test_an_empty_number_is_refused_by_name_and_writes_nothing`).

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

`save_values` n'est appelé qu'avec un lot déjà accepté. Son ordre est
délibéré.

1. **Les valeurs d'entités d'abord**, dans l'ordre des clés du lot reçu. Une
   entité absente n'est pas une erreur de validation : le motif qui l'a retirée
   peut être dans le même lot. L'écriture passe par `_publish`, qui affecte
   l'attribut `_attr_*` puis appelle `async_write_ha_state()` — exactement ce que
   fait le setter de l'entité. `_publish` rend `False` quand il n'y a pas
   d'entité : la clé est alors ajoutée à `SaveOutcome.not_applied` et le handler
   la renvoie avec le code `not_applied` (voir 4.5).
2. **Les réglages stockés ensuite**, dans **une seule** écriture d'entrée :

   ```python
   data = _merged_entry_data(entry, changes)

   if data is not None:
       hass.config_entries.async_update_entry(entry, data=data)
   else:
       manager = get_manager(hass, thermostat)
       if manager is not None:
           await manager.on_config_changed()
   ```

   `_merged_entry_data` part de `dict(entry.data)` et n'y touche que ce que le
   lot demande réellement. Le `dict(entry.data)` n'est pas décoratif : les
   données de l'entrée portent à la fois la cible
   (`target_vtherm_unique_id`) et les réglages. Un `data={...}` nu supprimerait
   la cible et orphelinerait la configuration.

   Les deux réglages stockés — les motifs et l'entité source des modes — passent
   par **cette seule** écriture. Deux appels séparés rechargeraient l'intégration
   deux fois pour un seul enregistrement, et le second rechargement
   interviendrait sur une entrée déjà en cours de rechargement.

   La fonction renvoie `None` quand **rien** n'a changé, et ce `None` n'est pas
   un cas d'erreur : c'est le refus d'un rechargement inutile. Sans lui, un
   enregistrement à l'identique — fréquent quand la carte renvoie tout son
   formulaire — redémarrerait le thermostat pour rien.

3. **Sinon**, c'est-à-dire quand aucun réglage stocké n'a changé, le manager
   est rafraîchi **une seule fois** pour tout le lot. Pas une fois par champ :
   le manager réévalue l'ensemble.

Un lot qui ne touche **que** des valeurs d'entités ne passe donc jamais par
l'écriture d'entrée, et un lot qui touche un réglage stocké ne rafraîchit pas le
manager directement : la mise à jour de l'entrée déclenche `_async_update_options`,
qui recharge l'entrée, ce qui recrée les entités de seuil et réévalue tout. Un
second rafraîchissement serait redondant. Le détail est dans
[`auto-fan-dashboard.md`](./auto-fan-dashboard.md) §7.

**Retirer l'entité source supprime la clé, elle ne la met pas à `null`.**
`_merged_entry_data` fait `data.pop(CONF_FAN_MODE_SELECT_ENTITY, None)` : une
entrée qui n'a jamais déclaré d'entité source doit être indiscernable d'une
entrée dont l'entité source vient d'être retirée. C'est une différence avec le
transport, où une case vidée arrive bien en `null` (§7.1) — `null` est la façon
de **dire** « retire-le », pas la façon de le **stocker**.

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

## 10. Couverture de test

`tests/test_websocket_api.py` contient 22 tests, un par comportement asserté.

| Test | Comportement |
| --- | --- |
| `test_get_returns_the_thermostat_and_its_entry` | La réponse nomme le thermostat et son entrée |
| `test_values_are_the_seven_editable_settings` | Les sept réglages éditables sont présents, par clé |
| `test_threshold_entity_absent_from_the_answer_when_missing` | Un `fan_mode` sans entité ne produit pas de clé |
| `test_none_value_is_reported_as_none_not_zero` | Une entité sans valeur reste `null` |
| `test_fields_describe_one_control_per_value` | Autant de champs que de valeurs, clés égales |
| `test_threshold_field_carries_the_python_bounds` | `min`, `max`, `step` viennent des constantes |
| `test_rest_mode_field_offers_the_fan_modes_present` | `options` = les `fan_mode` présents ; `kind` de `enabled` et `exclusion_patterns` |
| `test_select_entity_field_precedes_the_exclusions` | `kind` `entity`, `domains` `["select", "input_select"]`, servi avant `exclusion_patterns` |
| `test_omitted_thermostat_resolves_the_only_configured_target` | Cible omise + une seule cible configurée ⇒ résolue |
| `test_unknown_thermostat_answers_no_entry_and_no_values` | Cible inconnue ⇒ `entry_id: null`, mais les sept valeurs restent servies |
| `test_save_reports_success_and_the_values_in_effect` | Succès : `saved: true`, valeurs relues |
| `test_a_refused_save_is_a_result_not_a_transport_error` | Refus : `success` vrai, `saved: false`, codes par champ |
| `test_a_refused_save_writes_nothing` | Un refus n'écrit aucune entité |
| `test_an_empty_number_is_refused_by_name_and_writes_nothing` | Une case vidée (`null`) est refusée par son nom, sans écriture |
| `test_a_non_administrator_cannot_read_the_configuration` | `unauthorized` en lecture |
| `test_a_non_administrator_cannot_save_and_nothing_is_written` | `unauthorized` en écriture, aucune écriture |
| `test_setting_up_twice_leaves_a_single_handler` | L'enregistrement est idempotent |
| `test_unregistering_removes_both_commands_once` | Le retrait enlève bien les deux commandes |
| `test_hysteresis_field_carries_the_celsius_bounds` | `min` `0.0`, `max` `2.0`, `step` `0.1`, `unit` en Celsius |
| `test_hysteresis_field_carries_the_fahrenheit_bounds` | Sous `US_CUSTOMARY_SYSTEM` : `max` `3.6`, `unit` en Fahrenheit |
| `test_min_delay_field_is_unitless_and_in_minutes` | `min` `0`, `max` `60`, `step` `1`, `unit` à `null` |
| `test_the_settings_save_through_the_same_batch` | `hysteresis` et `min_delay` s'enregistrent dans le lot des seuils |

Les quatre derniers tests sont ceux de la livraison de l'hystérésis et du délai
minimum. Le test Fahrenheit bascule `hass.config.units` sur
`US_CUSTOMARY_SYSTEM` : c'est la seule façon de vérifier que la borne suit
l'unité sans dépendre d'une machine configurée en Fahrenheit.

---

## 11. Exemple complet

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
      "hysteresis": 0.2,
      "min_delay": 1,
      "threshold.low": 1.5,
      "threshold.high": 3.0,
      "exclusion_patterns": ["off", "^auto$"],
      "fan_mode_select_entity": "input_select.studio_fan_modes"
    },
    "fields": [
      {"key": "threshold.low", "kind": "number", "min": 0.0, "max": 10.0, "step": 0.1, "unit": "°C"},
      {"key": "threshold.high", "kind": "number", "min": 0.0, "max": 10.0, "step": 0.1, "unit": "°C"},
      {"key": "rest_mode", "kind": "select", "options": ["low", "medium", "high"]},
      {"key": "enabled", "kind": "boolean"},
      {"key": "fan_mode_select_entity", "kind": "entity",
       "domains": ["select", "input_select"]},
      {"key": "exclusion_patterns", "kind": "text_list"},
      {"key": "hysteresis", "kind": "number", "min": 0.0, "max": 2.0, "step": 0.1, "unit": "°C"},
      {"key": "min_delay", "kind": "number", "min": 0, "max": 60, "step": 1, "unit": null}
    ]
  }
}
```

L'ordre des clés de `values` n'est **pas** celui de `fields` et ce n'est pas un
défaut : `values` suit l'ordre de `resolve_effective`, où les réglages stockés
viennent en dernier, tandis que `fields` suit l'ordre d'affichage voulu par la
carte. Seul l'ordre de `fields` porte une information de présentation (§3.4) ;
celui de `values` n'en porte aucune.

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
