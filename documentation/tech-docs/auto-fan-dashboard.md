# Intégration tableau de bord — widget et carte de configuration

Ce document décrit l'intégration de `vtherm_auto_fan_extended` au **Versatile
Thermostat Dashboard** (`vtherm_dashboard`) : comment le plugin est déclaré,
quelle version du tableau de bord est requise, ce que fait le widget en lecture
seule, ce que fait la carte de configuration, et les permissions et effets de
bord associés.

Il complète :

- [`auto-fan-plugin.md`](./auto-fan-plugin.md) — architecture de la feature
  manager externe ;
- [`specifications-fr.md`](./specifications-fr.md) — spécification fonctionnelle
  des seuils par `fan_mode` ;
- [`auto-fan-websocket-api.md`](./auto-fan-websocket-api.md) — API WebSocket de
  configuration utilisée par la carte.

---

## 1. Vue d'ensemble

L'intégration expose trois choses au tableau de bord :

| Élément | Rôle | Sens d'écriture |
| --- | --- | --- |
| Section d'attribut `auto_fan` | Ce que l'auto-fan a décidé, publié sur le thermostat | Python → tableau de bord |
| Widget `auto_fan.widget.overview` | Vue en lecture seule de cette section | Aucune écriture |
| Carte `auto_fan.config.auto_fan` | Édition des seuils, du mode de repos, de l'activation et des exclusions | Tableau de bord → Python, via WebSocket |

Le bundle JavaScript est **livré compilé** avec l'intégration, dans
`custom_components/vtherm_auto_fan_extended/www/vtherm-auto-fan-extended.js`.
Aucune étape Node.js n'est nécessaire pour installer ou mettre à jour
l'intégration : la CI de release zippe le répertoire du composant, `www/`
inclus.

Le SDK `@vtherm/dashboard-sdk` est **inliné** dans le bundle. Le fichier ne
contient ni `import` ni `export` vers l'extérieur : c'est un module ES
autonome.

---

## 2. Prérequis et déclaration

### 2.1 Dépendances de manifeste

`manifest.json` déclare trois `after_dependencies` :

```json
"after_dependencies": ["http", "versatile_thermostat", "vtherm_dashboard"]
```

Ce sont des dépendances **d'ordre de chargement**, pas des dépendances dures :
sans tableau de bord, l'intégration fonctionne à l'identique et
`dashboard.py` ne fait rien.

### 2.2 Version du tableau de bord requise

```python
DASHBOARD_VERSION = ">=0.3.0-0,<1.0"
```

La borne basse `0.3.0-0` accepte les préversions de `0.3.0` (`-0` est le
suffixe de préversion le plus petit possible en semver). C'est le SDK `0.3.x`
qui fournit `registerUiPlugin`, `ensureHaControls` et `CORE_MENU_GROUPS` tels
qu'utilisés par le bundle.

Cette chaîne est **transmise telle quelle**. `vtherm_api` ne l'interprète pas :
son registre est passif et se contente de vérifier la structure de la
déclaration et l'unicité de l'identifiant. La plage n'est évaluée que par le
tableau de bord, au moment où il construit la liste des plugins à charger. Un
tableau de bord hors plage n'est donc pas une erreur de déclaration : le plugin
est simplement ignoré au chargement.

### 2.3 Condition de disponibilité

```python
def dashboard_available(hass) -> bool:
    return DASHBOARD_DOMAIN in hass.config.components
```

avec `DASHBOARD_DOMAIN = "vtherm_dashboard"`. Si le tableau de bord n'est pas
dans `hass.config.components`, `async_register_dashboard` renvoie `False`
immédiatement, sans log d'erreur : c'est un cas nominal.

### 2.4 Le chemin statique

Le bundle est servi par le composant `http` de Home Assistant :

```python
StaticPathConfig(STATIC_URL, str(WWW_DIR), cache_headers=False)
```

| Constante | Valeur |
| --- | --- |
| `STATIC_URL` | `/vtherm_auto_fan_extended_static` |
| `WWW_DIR` | `<composant>/www` |
| `BUNDLE_NAME` | `vtherm-auto-fan-extended.js` |

Soit concrètement :

```
http://<home-assistant>/vtherm_auto_fan_extended_static/vtherm-auto-fan-extended.js
```

`cache_headers=False` est volontaire : le bundle est petit et le cache navigateur
doit pouvoir être contourné par le paramètre de version ci-dessous.

### 2.5 L'URL versionnée

```python
def bundle_url(version: str) -> str:
    return f"{STATIC_URL}/{BUNDLE_NAME}?v={version}"
```

La version vient de `manifest.json` (`manifest_version()` lit la clé
`version`, avec `"0"` en repli). Avec la version courante `0.2.0`, l'URL
déclarée est donc :

```
/vtherm_auto_fan_extended_static/vtherm-auto-fan-extended.js?v=0.2.0
```

Le paramètre `?v=` sert uniquement à casser le cache du navigateur : une
nouvelle version du manifeste produit une nouvelle URL, donc un nouveau
téléchargement.

### 2.6 La déclaration au tableau de bord

```python
api.register_ui_plugin(UI_PLUGIN_ID, url, DASHBOARD_VERSION)
```

avec `UI_PLUGIN_ID = "auto_fan"` — le même identifiant que celui utilisé côté
JavaScript dans `ui/src/main.ts`. Cet identifiant est **partagé** entre Python
et TypeScript : le changer d'un seul côté casse silencieusement l'intégration.

### 2.7 Idempotence et re-déclaration

`async_register_dashboard` est appelé **deux fois** dans le cycle de vie :

1. dans `async_setup` (setup YAML de l'intégration) ;
2. dans `async_setup_entry` (setup de chaque entrée de configuration).

Le second appel existe parce que le tableau de bord peut être installé **après**
l'intégration : sans cette re-tentative, il faudrait redémarrer Home Assistant.

L'appel est protégé par un memo :

```python
if (
    data.get(DATA_UI_PLUGIN_REGISTERED) is True
    and data.get(DATA_UI_PLUGIN_URL) == url
    and _declared(api)
):
    return True
```

`_declared(api)` vérifie que le plugin est **toujours** présent dans l'API
partagée (`api.get_ui_plugins()`). Les trois conditions sont nécessaires :

- le memo évite le travail répété ;
- la comparaison d'URL détecte un changement de version du manifeste ;
- `_declared` détecte une API rechargée qui aurait perdu la déclaration.

En cas d'échec de l'une des trois, la déclaration précédente est **retirée
avant** d'être refaite :

```python
api.unregister_ui_plugin(UI_PLUGIN_ID)
api.register_ui_plugin(UI_PLUGIN_ID, url, DASHBOARD_VERSION)
```

`register_ui_plugin` lève une `ValueError` si un identifiant déjà déclaré porte
une déclaration **différente** ; une déclaration identique est un no-op. Comme le
changement de version du manifeste change l'URL, donc la déclaration, le
`unregister` préalable est ce qui permet de reprendre une nouvelle version sans
redémarrage.

### 2.8 Le retrait

```python
def async_unregister_dashboard(hass) -> None:
```

Le retrait n'a lieu que lorsque **la dernière** entrée de configuration a été
déchargée. Dans `async_unload_entry`, l'intégration calcule les clés restantes
dans `hass.data[DOMAIN]` en excluant les clés de comptabilité
(`DATA_FACTORY_REGISTERED`, `DATA_MANAGERS`, `DATA_ADD_ENTITIES`,
`DATA_ENTITIES`, `DATA_UI_STATIC_REGISTERED`, `DATA_UI_PLUGIN_REGISTERED`,
`DATA_UI_PLUGIN_URL`, `DATA_WEBSOCKET_REGISTERED`) ; si cette liste est vide :

```python
if not remaining:
    _unregister_factory(hass)
    async_unregister_dashboard(hass)
    async_unregister_commands(hass)
    await _reload_auto_fan_vtherms(hass)
```

Le chemin statique, lui, n'est jamais retiré : `http` ne fournit pas d'API de
retrait, et servir un fichier devenu inutile est sans conséquence.

### 2.9 Cas où la déclaration échoue sans erreur

| Situation | Résultat |
| --- | --- |
| Tableau de bord absent de `hass.config.components` | `False`, silencieux |
| `hass.http` absent | `False`, silencieux |
| `VThermAPI.get_vtherm_api(hass)` renvoie `None` | `False` + un `warning` |

Le `warning` n'existe que pour le troisième cas : une API absente alors que le
tableau de bord est là est une anomalie d'installation, pas un choix.

---

## 3. Ce que publie le thermostat

Le widget et la carte lisent tous deux l'attribut `auto_fan` du thermostat. Sa
présence est **le critère d'affichage** : un thermostat qui n'a pas activé
l'auto-fan n'affiche ni widget ni carte.

```python
ATTR_AUTO_FAN_SECTION = "auto_fan"
```

La section contient toujours les huit mêmes clés, même avant la première
évaluation — un consommateur peut donc distinguer « valeur inconnue » (`None`)
de « clé absente » :

| Clé | Type | Sens |
| --- | --- | --- |
| `enabled` | `bool` | Le switch d'activation de l'auto-fan |
| `current_temperature` | `float \| None` | Température courante utilisée pour l'évaluation |
| `target_temperature` | `float \| None` | Température cible utilisée pour l'évaluation |
| `current_gap` | `float \| None` | Écart entre la température courante et la cible |
| `selected_fan_mode` | `str \| None` | Le `fan_mode` choisi par l'algorithme |
| `sent_fan_mode` | `str \| None` | Le `fan_mode` effectivement envoyé au climate sous-jacent |
| `rest_mode` | `str \| None` | Le mode de repos appliqué quand aucun seuil n'est atteint |
| `thresholds` | `dict[str, float \| None]` | Un seuil par `fan_mode` disponible |

`thresholds` contient **une entrée par `fan_mode` disponible**, y compris pour
un `fan_mode` dont l'entité `number` n'existe pas encore : la valeur est alors
`None`. `None` signifie « inconnu » et n'active **jamais** le mode ; `0`
signifie « inactif » et est une valeur parfaitement valide.

La section est écrite directement dans `_attr_extra_state_attributes` du
thermostat, à la fin de `post_init()` et à chaque changement de configuration.

---

## 4. Le widget (lecture seule)

### 4.1 Identité et placement

| Champ | Valeur |
| --- | --- |
| Id | `auto_fan.widget.overview` |
| Tag | `auto_fan-widget` |
| Conteneur | `thermostat_widget` |
| Taille | `{ columns: 1 }` |
| Placement | `{ last: true }` |

Le widget ne fait **aucun calcul** : il rend la section telle qu'elle est
publiée. Recalculer la sélection côté navigateur produirait une seconde
implémentation de l'algorithme, qui divergerait à la première évolution.

### 4.2 Condition d'affichage

```typescript
visible: ({ hass, thermostatId }) => isAutoFanThermostat(hass, thermostatId)
```

`isAutoFanThermostat` répond `false` pour un identifiant vide, `true` si la
section `auto_fan` existe sur le thermostat, et sinon se rabat sur la présence
des entités du plugin dans le registre. **Le nom du thermostat n'est jamais
utilisé** : un utilisateur qui renomme son thermostat ne doit pas faire
disparaître le widget.

### 4.3 Rendu

Le widget dessine :

1. le titre du widget (`<h2>`, `widget.title`) ;
2. le nom du thermostat (`<p class="subtitle">`) ;
3. le corps.

Trois états du corps :

| État | Rendu |
| --- | --- |
| Auto-fan désactivé (`enabled: false`) | Un avis `<p class="notice">` **et** le tableau des seuils, mais **pas** la décision |
| Auto-fan activé | La décision **et** le tableau des seuils |
| Section absente | Le titre, le nom et « No evaluation yet. » (`widget.waiting`) |

Le tableau de décision a quatre lignes :

| Libellé | Source |
| --- | --- |
| Gap | `current_gap` |
| Selected mode | `selected_fan_mode` |
| Sent mode | `sent_fan_mode` |
| Rest mode | `rest_mode` |

Le tableau des seuils a une ligne par `fan_mode` **dont le seuil est connu**,
avec deux rendus distincts pour la valeur :

| Cas | Rendu | Classe CSS |
| --- | --- | --- |
| `0` | « inactive » (`widget.inactive`) | `inactive` |
| autre nombre | La valeur brute, sans unité | — |

Un `fan_mode` publié avec `None` (entité `number` sans valeur) n'a **pas** de
ligne : sans seuil il ne peut jamais être sélectionné, et l'afficher laisserait
croire le contraire. Quand aucun `fan_mode` n'a de seuil, le tableau n'est pas
dessiné du tout. La classe `missing` reste utilisée par le tableau de décision,
où une valeur absente est bien un trou dans une liste fermée.

La valeur d'un seuil n'est **pas** mise en forme : elle est rendue telle que
publiée. Seul l'écart (`current_gap`) est formaté, avec `toFixed(1)` et l'unité
de température de Home Assistant (`hass.config.unit_system.temperature`).
L'unité affichée dans la carte de configuration, elle, vient du champ
`unit` du message `config/get`, donc de Python.

### 4.4 Le widget ne peut pas écrire

`thermostat_widget` n'expose aucun canal d'écriture : le widget n'appelle ni
service, ni WebSocket. C'est une vue.

---

## 5. La carte de configuration

### 5.1 Identité et placement

| Champ | Valeur |
| --- | --- |
| Id | `auto_fan.config.auto_fan` |
| Tag | `auto_fan-config-card` |
| Conteneur | `thermostat_config` |
| Titre | `contribution.card.title` (traduit) |
| Icône | `mdi:fan-auto` |
| Groupe | `CORE_MENU_GROUPS.features` |
| Placement | `{ last: true }` |
| `save_actions` | `"component"` |

`group: CORE_MENU_GROUPS.features` vaut la chaîne `"core:features"`, un groupe
partagé par le cœur dont le tableau de bord traduit lui-même l'intitulé
(« fonctionnalités optionnelles »). La carte se place donc à côté des autres
sections désactivables, et non dans un groupe propre au plugin. `placement:
{ last: true }` la met en dernier dans ce groupe.

### 5.2 `save_actions: "component"` et la portée de la carte

Le tableau de bord ne sait pas persister les champs d'un plugin tiers : il ne
connaît ni les bornes, ni les dépendances entre champs. La valeur
`save_actions: "component"` indique donc au tableau de bord de **ne dessiner
aucune barre d'action** et de laisser la carte gérer son propre cycle :

- la carte lit via `vtherm_auto_fan_extended/config/get` ;
- elle écrit via `vtherm_auto_fan_extended/config/save` ;
- elle dessine elle-même ses boutons **Save** et **Discard**.

Conséquences de conception, toutes vérifiables dans `ui/src/config-card.ts` :

| Comportement | Détail |
| --- | --- |
| Aucun enregistrement automatique | `_save()` sort immédiatement si le brouillon est identique aux valeurs en vigueur |
| Le brouillon survit à un refus | Un refus écrit `_payload`, `_errors` et efface l'avis, mais ne touche **pas** `_draft` : l'utilisateur corrige ce qu'il vient de taper |
| L'erreur est placée sous son contrôle | Les erreurs sont indexées par clé de champ et rendues dans le `<div class="field">` du contrôle concerné |
| Discard restaure l'état serveur | `_discard()` recopie les valeurs en vigueur et efface erreurs et avis |
| Changer de thermostat recharge et jette le brouillon | `updated()` recharge quand `thermostatId` change |
| Le bouton Save est désactivé sans thermostat | `canSave = dirty && !busy && payload.thermostat !== null` |
| Une case vidée est refusée, pas ignorée | `coerce()` rend `null`, jamais `undefined` : une clé `undefined` disparaîtrait à la sérialisation JSON et le plugin répondrait `saved: true` sans rien écrire. `_changes` écarte en outre toute valeur `undefined` |

L'ordre des boutons dans la barre d'action est : l'indicateur « modifications non
enregistrées », puis **Discard**, puis **Save** en dernier (classe `primary`).

### 5.3 La surface de la carte

Le tableau de bord insère la contribution telle quelle : il n'ajoute **aucune**
carte autour d'elle, et ne dessine pas non plus de barre d'action quand
`save_actions` vaut `"component"`. C'est l'inverse du widget de synthèse, que
sa grille encadre, et de l'interrupteur d'activation, que le tableau de bord
encadre aussi. Une carte de configuration qui ne dessine pas sa surface
s'affiche donc sans bordure, sans fond et sans coins arrondis, et paraît
étrangère à la page.

La carte dessine cette surface elle-même, à l'identique des sections de
configuration natives :

| Élément | Déclaration |
| --- | --- |
| `:host` | `display: block; box-sizing: border-box; padding: 16px; color: var(--primary-text-color)` |
| `ha-card` | `display: block; max-width: 1240px` |
| Fond | `var(--vtherm-surface, var(--card-background-color))` |
| Bordure | `1px solid var(--vtherm-border, var(--divider-color))` |
| Rayon | `var(--ha-card-border-radius, 12px)` |
| Corps | `.card-content` avec `padding: 16px` |
| Actions | `.card-actions`, frère de `.card-content` dans le même `ha-card`, `padding: 8px 16px 16px` |

`--vtherm-surface` et `--vtherm-border` viennent de l'apparence choisie dans le
tableau de bord. Un plugin ne peut pas importer ses classes internes : les deux
jetons sont donc lus directement sur `ha-card`, avec les variables de Home
Assistant en repli, ce qui couvre aussi un rendu hors tableau de bord.

Le cadre est **commun à tous les états** : chargement, chargement vide, échec de
lecture — avec son bouton **Retry** — et carte chargée. `ha-card` peut ne pas
être défini dans l'environnement : Lit rend alors ses enfants et seule la
surface manque.

### 5.4 Les champs

La carte ne code aucune borne : elle reçoit la description de chaque champ
(`key`, `kind`, `min`, `max`, `step`, `unit`, `options`) du message
`config/get` et la traduit en définition de champ. Une borne changée en Python
atteint donc la carte **sans reconstruire le bundle**.

Le regroupement en trois sections est fait côté carte :

| Groupe | Contenu | Rendu |
| --- | --- | --- |
| `config.group.control` | `enabled`, `rest_mode` | En premier |
| `config.group.thresholds` | Un champ par `threshold.<fan_mode>` | Après les entités |
| `config.group.general` | `exclusion_patterns` | En dernier |

Les trois groupes disent ce qu'une clé **est** : le groupe de pilotage porte les
deux entités qui disent si la fonction tourne, les seuils règlent chaque
`fan_mode`, le dernier rassemble la configuration stockée par l'intégration.
`rest_mode` et `enabled` ne sont donc pas dans « Settings » : ce ne sont pas des
options de configuration, mais des entités. Ils ouvrent la carte, puisque rien
de ce qui suit n'a d'effet tant que l'interrupteur est éteint.

L'ordre **ne suit pas** celui du transport. L'intégration écrit `rest_mode`
avant `enabled`, mais la carte dessine l'interrupteur en premier : c'est le
contrôle que l'utilisateur cherche d'abord, celui qui décide si le reste de la
carte a un effet. Un rang explicite (`rankOf` dans `ui/src/keys.ts`) fixe cet
ordre et le test le vérifie sur la charge réellement servie.

Une valeur numérique est arrondie quand `step` est un entier
(`Number.isInteger(field.step)`), pour éviter d'afficher `2.0000000001` sur un
champ à pas de 1.

### 5.5 Les textes

Tous les libellés passent par le catalogue de traductions du bundle
(`ui/src/translations.ts`), en anglais et en français. Les codes d'erreur sont
traduits via `error.<code>`, avec repli sur `error.unknown` pour un code
inconnu. Aucun texte n'est donc à traduire côté tableau de bord.

---

## 6. Permission requise

Les deux commandes WebSocket sont décorées `@require_admin` :

```python
@require_admin
@websocket_command({...})
```

Un utilisateur non administrateur reçoit une erreur de transport
`unauthorized` ; rien n'est lu, rien n'est écrit. Ce point est couvert par deux
tests : `test_a_non_administrator_cannot_read_the_configuration` et
`test_a_non_administrator_cannot_save_and_nothing_is_written`.

Le widget, lui, ne dépend que de la lecture d'état : il suit les droits
habituels de Home Assistant sur les entités.

---

## 7. Effet d'un changement de motifs d'exclusion

C'est le seul enregistrement qui ne se contente pas de mettre à jour une entité.

Les motifs d'exclusion décident **quels seuils existent** : un `fan_mode` exclu
n'a pas d'entité `number`. Modifier les motifs change donc la liste des entités,
ce qui ne peut pas se faire à chaud par une simple écriture d'attribut.

Déroulé exact, dans `config_store.apply_values` :

1. les valeurs d'entités du lot sont écrites, dans l'ordre de la clé dans le
   lot reçu : un `threshold.<mode>` va sur l'entité `number` correspondante,
   `rest_mode` sur le `select`, `enabled` sur le `switch`. Une entité absente
   n'est pas une erreur : le motif qui l'a retirée peut être dans le même lot ;
2. si `exclusion_patterns` figure dans le lot **et** diffère des motifs stockés,
   l'entrée est mise à jour :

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

3. la mise à jour déclenche le listener `_async_update_options`, qui fait
   `hass.config_entries.async_reload(entry.entry_id)` ;
4. le rechargement recrée les entités de seuil (les exclues disparaissent, les
   réintégrées apparaissent) et, comme `hass.state` vaut `CoreState.running`,
   `async_setup_entry` recharge aussi les entrées VTherm `over_climate`
   concernées via `_reload_auto_fan_vtherms`. L'auto-fan est donc réévalué
   immédiatement.

Conséquences visibles pour l'utilisateur :

- le thermostat est brièvement indisponible le temps du rechargement ;
- `apply_values` **ne rafraîchit pas** le manager une seconde fois dans ce cas :
  le rechargement s'en charge, et un second rafraîchissement serait redondant ;
- si les motifs sont inchangés, **aucun** rechargement n'a lieu ; le manager est
  alors rafraîchi une seule fois pour tout le lot, pas une fois par champ.

### 7.1 Refus d'un seuil rendu orphelin par le lot

Un lot qui, simultanément, exclut un `fan_mode` et fournit un seuil pour ce
`fan_mode` est **refusé** (`out_of_range` sur `threshold.<mode>`). Sans ce
contrôle, la valeur serait écrite dans une entité que le même enregistrement
supprime juste après.

---

## 8. Reconstruire le bundle

Le bundle livré est compilé par Vite depuis `ui/` :

```bash
npm --prefix ui ci
npm --prefix ui run build
```

La sortie est configurée en bibliothèque avec
`outDir = ../custom_components/vtherm_auto_fan_extended/www`,
`emptyOutDir: true`, un seul point d'entrée (`vtherm-auto-fan-extended`) et le
format `es`. Le résultat est **un seul fichier** : `emptyOutDir` ne peut rien
détruire d'autre, et il n'y a ni chunk ni fichier annexe.

Le bundle est **commité**. C'est ce qui permet à la CI de release de n'avoir
aucune étape Node.js : elle se contente de réécrire la version du manifeste
depuis le tag puis de zipper le répertoire du composant.

Un rebuild à l'identique doit produire un fichier **identique octet pour
octet** : c'est le contrôle de reproductibilité appliqué après chaque
modification de `ui/`.
