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
| Carte `auto_fan.config.auto_fan` | Édition des seuils, du mode de repos, de l'activation, de l'entité source des modes (`select` ou `input_select`) et des exclusions | Tableau de bord → Python, via WebSocket |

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
`version`, avec `"0"` en repli). Avec la version courante `1.2.0-beta1`,
l'URL déclarée est donc :

```
/vtherm_auto_fan_extended_static/vtherm-auto-fan-extended.js?v=1.2.0-beta1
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

La section contient toujours les quatorze mêmes clés, même avant la première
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
| `fan_mode_source` | `str \| None` | L'entité qui a fourni la liste des `fan_mode` ; `None` avant la première résolution |
| `fan_mode_destination` | `str \| None` | L'entité où le mode choisi part ; l'`entity_id` du thermostat avant la première résolution |
| `effective_hysteresis` | `float` | L'hystérésis effectivement appliquée, dans l'unité du thermostat |
| `effective_min_delay` | `int \| float` | Le délai minimum effectivement appliqué, en minutes |
| `withheld_fan_mode` | `str \| None` | Le `fan_mode` que le délai retient, `None` si rien n'est retenu |
| `withheld_remaining_seconds` | `int \| None` | Le temps restant avant que ce mode puisse partir, `None` si rien n'est retenu |

`thresholds` contient **une entrée par `fan_mode` disponible**, y compris pour
un `fan_mode` dont l'entité `number` n'existe pas encore : la valeur est alors
`None`. `None` signifie « inconnu » et n'active **jamais** le mode ; `0`
signifie « inactif » et est une valeur parfaitement valide.

`fan_mode_source` et `fan_mode_destination` désignent les deux bouts du même
flux : l'entité d'où la liste est lue et celle où le mode choisi part. Ils
nomment donc **la même entité** aujourd'hui — l'entité `select` ou `input_select`
déclarée quand elle est utilisable, le climate sous-jacent sinon — mais ils sont
publiés séparément pour qu'un futur découplage reste un changement local. Leur
seule différence observable est leur valeur avant la première résolution : `fan_mode_source` vaut
`None` (rien n'a encore été lu) tandis que `fan_mode_destination` vaut déjà
l'`entity_id` du thermostat, la cible d'écriture par défaut. Un
`fan_mode_source` à `None` veut donc dire « pas encore évalué », jamais « aucune
source ».

`effective_hysteresis` et `effective_min_delay` sont des **valeurs**, pas des
indicateurs : `0` veut dire « réglage neutralisé » et s'affiche comme `0`. Les
deux valent la valeur par défaut tant que l'entité `number` correspondante n'a
pas été restaurée — la valeur par défaut **est** la valeur effective, il n'y a
donc pas de `None` à distinguer ici.

`withheld_fan_mode` et `withheld_remaining_seconds` ne sont renseignés que
lorsqu'un changement a été retenu par le délai minimum et n'est pas encore
parti. Ils sont remis à `None` dès que le changement part, ou dès qu'une
nouvelle évaluation revient sur le mode déjà appliqué : ils décrivent un
changement **en attente**, jamais un changement passé. Le mode retenu est
toujours celui que Python a décidé : le widget le rapporte, il ne le recalcule
pas.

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

Le tableau de décision a neuf lignes possibles, dont une conditionnelle :

| Libellé | Source | Rendu |
| --- | --- | --- |
| Current temperature | `current_temperature` | `toFixed(1)` et l'unité de Home Assistant |
| Target temperature | `target_temperature` | idem |
| Gap | `current_gap` | idem |
| Selected mode | `selected_fan_mode` | Le mode, ou `—` |
| Sent mode | `sent_fan_mode` | Le mode, ou `—` |
| Withheld mode | `withheld_fan_mode` | Le mode, puis ` (in N s)` si `withheld_remaining_seconds` est publié — **ligne omise** quand rien n'est retenu |
| Rest mode | `rest_mode` | Le mode, ou `—` |
| Hysteresis | `effective_hysteresis` | `toFixed(1)` et l'unité de Home Assistant |
| Minimum delay | `effective_min_delay` | `N min`, ou `N.N min` si la valeur est fractionnaire |

La ligne « Withheld mode » n'est **pas** à la place que la section publie : elle
est dessinée juste après le mode envoyé, parce que les deux ne se lisent
ensemble — le mode retenu est celui qui remplacera le mode envoyé. Les deux
réglages suivent les modes sur lesquels ils agissent : l'hystérésis explique un
maintien que le seul écart ne justifierait pas, le délai minimum explique un
mode qui ne suit pas l'écart du tout.

Quand rien n'est retenu, aucune ligne n'est dessinée — un tableau qui dirait
« rien » serait du bruit sur une section qui ne retient jamais rien. Le mode
retenu est toujours celui publié par Python : le widget le rapporte, il ne le
dérive pas.

Les deux réglages sont testés contre `undefined`, jamais contre la véracité :
`0` est un réglage **neutralisé**, pas une valeur absente, et s'affiche donc
`0.0` / `0 min`, sans la classe `missing`. Le `td` du mode retenu porte la
classe `withheld`, jamais `missing` : dès que la ligne existe, le mode existe.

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
publiée. Dans le tableau de décision, en revanche, les trois températures, le
gap et l'hystérésis sont formatés avec `toFixed(1)` et l'unité de température de
Home Assistant (`hass.config.unit_system.temperature`) ; le délai minimum est
rendu en minutes, sans décimale quand la valeur est entière et avec une
décimale sinon. L'unité affichée dans la carte de configuration, elle, vient du
champ `unit` du message `config/get`, donc de Python.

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

Les champs se placent dans une grille qui s'adapte à la largeur reçue :

| Élément | Déclaration |
| --- | --- |
| `.fields` | `display: grid; grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr)); column-gap: 16px; align-items: start` |
| `.field` | `display: block; margin: 0 0 12px; min-width: 0` |
| `.field-title` | `display: block; margin: 0 0 8px` — le libellé qu'un contrôle ne dessine pas lui-même (voir 5.4) |

`auto-fill` crée autant de colonnes de 300 px au moins que la carte en contient :
sous le plafond de 1240 px, cela fait **trois champs par ligne**, et une seule
colonne sur un écran étroit, le `min(300px, 100%)` empêchant alors toute colonne
de déborder. Le `min-width: 0` du champ est ce qui rend la grille maîtresse de la
largeur : un élément de grille vaut par défaut `min-width: auto`, donc au moins
la largeur intrinsèque de son contenu, et le contrôle d'un champ large
étirerait sinon la colonne au lieu d'y tenir.

Aucun champ ne réclame la ligne entière : le modificateur `.field.wide`
(`grid-column: 1 / -1`) a été retiré en 1.2.0, et `min-width: 0` suffit à ce que
chaque champ tienne dans sa colonne. Le champ garde la largeur de sa colonne et
non l'inverse : c'est la grille qui décide, le contrôle qui s'y adapte.

### 5.4 Les deux rangées de « Settings »

Le groupe général ne se dessine pas dans la grille des champs. Il pose deux
rangées : les trois réglages d'une ligne sur la première, les motifs d'exclusion
sur la seconde, en pleine largeur. `ui/src/keys.ts` porte pour cela un
quatrième groupe, `group.exclusions`, que `groupOf()` rend pour la seule clé
`exclusion_patterns` — listée dans `LIST_KEYS` — et que `GROUP_TITLES` ne nomme
pas : la rangée des motifs n'a donc aucun titre, elle continue « Settings ».

| Rangée | Contenu | Rendu |
| --- | --- | --- |
| 1 | `fan_mode_select_entity`, `hysteresis`, `min_delay` | Grille `.fields`, une ligne |
| 2 | `exclusion_patterns` | `.pattern-row`, un bloc par motif, trois par ligne |

Les trois réglages restent dans la grille `.fields` décrite en 5.3, qui n'en
place que trois par ligne : ils occupent donc la première rangée, dans l'ordre
servi. `_renderGroup()` intercepte le groupe des exclusions avant de dessiner un
champ et appelle `_renderPatterns()`, qui pose la seconde rangée : elle est
pleine largeur et n'est pas soumise au `auto-fill` de 300 px.

#### Un seul nom par champ, avec la ligne de tête que le contrôle ne dessine pas

Chaque champ porte le libellé du contrôle, et rien d'autre. `_renderField()`
transmet `.label` à `ha-selector` — `config.field.*` pour les réglages,
`config.threshold.label` pour les seuils — et c'est Home Assistant qui nomme le
champ, avec sa casse et sa typographie. La carte ne réécrit jamais ce libellé :
un champ porte **un seul** nom, celui du catalogue de traductions.

`ha-selector` ne place pourtant pas ce libellé au même endroit selon le
sélecteur qu'il porte, ce qui désaligne une rangée mixte :

| Sélecteur | Où va le libellé |
| --- | --- |
| Entité (`ha-entity-picker`) | `<label>` **au-dessus** de la boîte |
| Nombre en mode `box` | **dans** la boîte, flottant dans le `ha-input` |
| Booléen (interrupteur) | dans la ligne de l'interrupteur, en flux |
| Choix (chips ou `ha-select`) | au-dessus, ou dans le contrôle |

Sur la première rangée des réglages, le sélecteur d'entité et les deux nombres
`box` cohabitent : sans rien faire, les deux boîtes numériques commencent une
hauteur de libellé plus haut que la boîte du sélecteur. `titleOf()` rend donc le
libellé à dessiner **au-dessus** du contrôle pour ces deux champs seulement, et
`_renderField()` le dessine en `<span class="field-title">` ; les autres
contrôles dessinent le leur et n'en reçoivent pas. Le texte est celui de
`labelOf()` : même formulation, même casse, aucun doublon.

```ts
function titleOf(field: FieldPayload): string | undefined {
    const boxed = field.kind === KIND_NUMBER && groupOf(field.key) === GROUP_GENERAL;
    return boxed ? labelOf(field) : undefined;
}
```

Le `.field-title` n'est pas un `<h3>` : un champ n'est pas une section du
document, et les seuls titres de la carte restent les trois en-têtes de groupe.
Sa règle reprend les métriques du `<label>` de Home Assistant — `display: block;
margin: 0 0 8px` — sans `text-transform`, sans `letter-spacing` et sans
`font-size` : le titre hérite de la typographie du corps de la carte, comme le
libellé qu'il remplace, et les trois cellules de la rangée démarrent à la même
hauteur.

Les seuils sont eux aussi des nombres `box`, et ils sont **exclus** du titre : ils
remplissent une grille où chaque cellule cache son libellé de la même façon, donc
aucune n'est désalignée par rapport à ses voisines. La condition porte sur
`GROUP_GENERAL`, ce qui réserve la ligne de tête à la rangée des réglages.

| Élément | Rôle |
| --- | --- |
| `labelOf()` (`ui/src/config-card.ts`) | Rend le libellé d'un champ : `config.threshold.label` pour un seuil, `config.field.<clé>` sinon |
| `titleOf()` | Rend ce même libellé pour un nombre `box` de `group.general`, `undefined` ailleurs |
| `_renderField()` | Dessine `.field-title` quand `titleOf()` en rend un, et passe toujours le libellé à `ha-selector` par `.label` |
| `.field` | La cellule : `display: block; margin: 0 0 12px; min-width: 0` |
| `.field-title` | `display: block; margin: 0 0 8px` — les métriques du `<label>` de Home Assistant |

`config-card.test.ts` garde la décision : deux `.field-title` exactement, ceux de
`hysteresis` et de `min_delay`, chacun en première position de son `.field` et
avec le texte du libellé ; aucun pour le sélecteur d'entité ni pour un seuil ; les
trois contrôles de la première rangée portent leurs trois libellés, et
`headingsOf()` rend toujours exactement `Control`, `Thresholds` et `Settings`.

Les motifs d'exclusion sont une liste de chaînes, et le SDK du tableau de bord
n'a pas de type de champ pour « une entrée par valeur » : `text_list` se rend en
**un** contrôle à plusieurs lignes, large et haut, qui occupait toute sa
colonne — c'était le défaut de mise en forme corrigé ici. La carte dessine donc
elle-même un bloc par motif, avec `ha-selector` en mode `text` simple :

| Élément | Déclaration |
| --- | --- |
| `.pattern-row` | `display: grid; grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr)); column-gap: 16px; align-items: start; margin: 12px 0 0` |
| `.pattern` | `display: flex; gap: 4px` |
| `.pattern ha-selector` | `flex: 1 1 auto; min-width: 0` |
| `.pattern-row-actions` | `margin: 0 0 12px` |

Le `auto-fit` de 240 px donne **trois blocs par ligne** sous le plafond de
1240 px et se réduit à deux puis à un sur une carte étroite. Chaque bloc porte
son bouton de suppression, et la rangée se termine par une action d'ajout.

Le brouillon garde la liste telle quelle, index par index : éditer un bloc
réécrit son rang, supprimer un bloc retire son rang, ajouter un bloc en pousse un
vide. Une liste vide dessine tout de même **un** bloc, sinon la rangée
disparaîtrait et l'action d'ajout avec elle. À l'enregistrement, les blocs vides
sont écartés (`savedPatternsOf`) et l'ordre des autres est conservé : une liste
vide envoie `[]`, la clé restant **présente**, et non absente. La comptabilité
« modifié » passe par les mêmes `coerce` et `sameValue` que les autres champs :
un bloc laissé vide n'est pas une modification.

### 5.5 L'entité source changée

Les seuils que la carte propose viennent de la **configuration enregistrée**,
jamais du brouillon : `config/get` sert un champ `threshold.<fan_mode>` par mode
que `resolve_fan_mode_source()` a retenu, entités de seuil déjà créées à
l'appui. Changer l'entité source dans le formulaire ne peut donc pas faire
apparaître les nouveaux modes avant l'enregistrement, et la carte ne le laisse
pas croire. Tant que le brouillon diffère de la valeur enregistrée, elle ajoute
sous le champ deux paragraphes `.notice.info` :

| Paragraphe | Texte |
| --- | --- |
| `config.notice.save_to_apply` | « Enregistrez pour actualiser les modes de ventilation. D'ici là, les réglages ci-dessous décrivent toujours la configuration enregistrée. » |
| `config.notice.draft_modes` | « Ce choix propose : {modes}. » |

Le premier est le message d'attente : il dit pourquoi la liste des seuils ne
bouge pas encore. Le second est une indication **en lecture seule** des modes que
l'entité du brouillon offre, pour que le choix se juge sans enregistrer. Elle
suit `resolve_fan_mode_source()` : les `options` de l'entité déclarée, à
condition qu'elle existe et que son état ne soit ni `unavailable` ni `unknown` ;
sinon les `fan_modes` du climate de l'entrée ; en dernier recours les modes
enregistrés, servis avec le champ `rest_mode`. L'indication ne propose donc
jamais une liste vide, et n'ajoute **aucun** champ : les seuils dessinés restent
ceux de la configuration enregistrée.

Les deux paragraphes disparaissent dès que le brouillon rejoint la valeur
enregistrée, c'est-à-dire après **Save** — la réponse remplace les valeurs en
vigueur — comme après **Discard**. La comparaison porte sur l'identifiant
d'entité normalisé (`sourceEntityOf`) : `""`, `null` et une clé absente valent
tous « aucune entité », comme le fait `_stored_select_entity()` côté Python.

### 5.6 Les champs

La carte ne code aucune borne : elle reçoit la description de chaque champ
(`key`, `kind`, `min`, `max`, `step`, `unit`, `options`, `domains`) du message
`config/get` et la traduit en définition de champ. Une borne changée en Python
atteint donc la carte **sans reconstruire le bundle**. Une seule borne dépend de
l'unité du thermostat, et elle est calculée côté Python par
`_hysteresis_field(unit)` : le maximum de l'hystérésis vaut
`HYSTERESIS_MAX_CELSIUS` (`2.0`) hors Fahrenheit et `HYSTERESIS_MAX_FAHRENHEIT`
(`3.6`) sinon. Le maximum d'un seuil est `THRESHOLD_MAX` quelle que soit
l'unité, et le délai minimum n'a pas d'unité de température du tout.

Le regroupement en quatre sections est fait côté carte :

| Groupe | Contenu | Rendu |
| --- | --- | --- |
| `config.group.control` | `enabled`, `rest_mode` | En premier |
| `config.group.thresholds` | Un champ par `threshold.<fan_mode>` | Après les entités |
| `config.group.general` | `fan_mode_select_entity`, `hysteresis`, `min_delay` | Après les seuils, première rangée |
| `config.group.exclusions` | `exclusion_patterns` | En dernier, seconde rangée |

Les seuils portent un rang explicite (`rankOf`) ; `groupOf()` rend les trois
autres clés au groupe général avec le rang `0`, et la seule clé de `LIST_KEYS` au
groupe des exclusions. Le groupe général ne rassemble donc pas des valeurs par
leur nature mais par ce qu'elles **sont** : la configuration stockée par
l'intégration, dans l'entrée, par opposition aux entités qui pilotent le
thermostat. Il contient une référence d'entité — celle des modes — et deux
réglages.

L'ordre **à l'intérieur** du groupe général vient du seul ordre servi, puisque
`fan_mode_select_entity`, `hysteresis` et `min_delay` portent le même rang `0` :
`Array.prototype.sort` étant stable depuis ES2019, l'entité source reste devant
l'hystérésis puis le délai. Aucune entrée de `FIELD_RANKS` n'est donc
nécessaire, et le test le vérifie sur la charge réellement servie plutôt que sur
une constante recopiée.

`GROUP_TITLES` nomme les trois premiers groupes et pas le quatrième : la rangée
des motifs n'a pas de titre, elle appartient toujours à « Settings ». Un groupe
absent de `GROUP_TITLES` n'est donc pas dessiné comme un champ mais comme une
rangée à part entière.

Les bornes servies, selon l'unité du thermostat :

| Champ | Celsius | Fahrenheit |
| --- | --- | --- |
| `hysteresis` | `0` – `2.0`, pas `0.1`, unité `°C` | `0` – `3.6`, pas `0.1`, unité `°F` |
| `min_delay` | `0` – `60`, pas `1`, sans unité | `0` – `60`, pas `1`, sans unité |

`min_delay` est en minutes : son champ ne porte **jamais** d'unité de
température, même quand le thermostat est en Fahrenheit. La carte ne connaît ni
`0.2`, ni `3.6`, ni `60` : elle ne fait que rendre ce que le message lui a
donné. Vérifié par l'absence de toute borne littérale dans `ui/src`.

L'unité du délai n'est donc pas dans le sélecteur mais dans son libellé :
`config.field.min_delay` dit « Délai minimum entre deux changements (minutes) ».
Le champ reste sans `unit`, ce que la carte ne peut pas compenser autrement, et
le widget affiche déjà la valeur suffixée (`5 min`) : son libellé
`widget.min_delay` reste donc « Délai minimum », sans quoi l'unité
apparaîtrait deux fois.

Les quatre groupes disent ce qu'une clé **est** : le groupe de pilotage porte les
deux entités qui disent si la fonction tourne, les seuils règlent chaque
`fan_mode`, les deux derniers rassemblent la configuration stockée par
l'intégration. `rest_mode` et `enabled` ne sont donc pas dans « Settings » : ce
ne sont pas des options de configuration, mais des entités. Ils ouvrent la carte,
puisque rien de ce qui suit n'a d'effet tant que l'interrupteur est éteint.

L'entité source des modes est l'exception qui confirme la règle : c'est bien
une entité, mais elle ne pilote rien. Elle dit seulement **d'où** vient la liste
des modes, ce que l'intégration stocke dans l'entrée comme les deux scalaires.
Sa place est donc dans « Settings », et son libellé dit ce qu'elle est —
« Entité source des modes de ventilation » — et non ce qu'elle fait.

L'ordre **ne suit pas** celui du transport. L'intégration écrit `rest_mode`
avant `enabled`, mais la carte dessine l'interrupteur en premier : c'est le
contrôle que l'utilisateur cherche d'abord, celui qui décide si le reste de la
carte a un effet. Un rang explicite (`rankOf` dans `ui/src/keys.ts`) fixe cet
ordre et le test le vérifie sur la charge réellement servie.

Une valeur numérique est arrondie quand `step` est un entier
(`Number.isInteger(field.step)`), pour éviter d'afficher `2.0000000001` sur un
champ à pas de 1. C'est le cas du délai minimum, dont le pas vaut `1` : sa
valeur est donc toujours un entier. L'hystérésis a un pas de `0.1` et garde sa
décimale.

### 5.7 Le champ d'entité source des modes

Le réglage `fan_mode_select_entity` est le seul champ de la carte qui ne soit ni
un nombre, ni un booléen, ni une liste de textes : c'est un **sélecteur
d'entité**. Python le sert avec son `kind` et les domaines autorisés :

```python
{"key": "fan_mode_select_entity", "kind": "entity",
 "domains": ["select", "input_select"]}
```

La carte ne code pas ces domaines. Elle reçoit `domains` et le transmet au
sélecteur, si bien qu'un seul endroit — `_select_entity_field` dans
`websocket_api.py` — décide de ce que le formulaire natif et la carte
acceptent. Le champ est donc restreint aux entités `select` et `input_select`
des deux côtés à la fois, sans duplication : la carte ne peut pas proposer un
`climate`, et la valeur enregistrée ne peut pas en être un non plus.

`domains` est facultatif dans le contrat de la carte : un champ `entity` servi
sans domaine donne un sélecteur qui accepte **toute** entité. C'est le
comportement du SDK, et le test le vérifie, parce qu'un futur champ d'entité
libre n'aura pas à changer la carte.

Le champ est **facultatif**. Vidé, il est envoyé en `null` : la carte traduit
`undefined` en `null` pour que la clé reste dans le lot, puis `apply_values`
retire la clé de l'entrée au lieu d'y stocker `null`. Une entrée sans entité
source est donc indiscernable d'une entrée dont l'entité source vient d'être
retirée, et c'est ce qui remet l'auto-fan sur la liste de modes du `climate`.

Le marqueur `required` du sélecteur est lié explicitement à `false` dans
`_renderField`, et pas laissé à son défaut. `ha-selector` déclare `required =
true`, et chaque `ha-selector-<type>` reprend ce défaut : un champ non lié
s'affiche donc avec une astérisque, et le sélecteur d'entité masque en plus sa
croix d'effacement tant qu'il est marqué obligatoire. Sans cette liaison, une
entité source déjà enregistrée n'aurait plus aucun moyen d'être retirée de la
carte, ce qui contredirait le caractère facultatif du champ. Aucun champ de
cette carte n'est obligatoire : une valeur refusée est signalée par
l'enregistrement, pas par le contrôle.

Comme le SDK de test laisse `required` à `false`, un test qui se contente de
lire la propriété passerait même sans la liaison. Le test de la carte définit
donc lui-même `ha-selector` avec le défaut réel de Home Assistant avant
`defineHaControlMocks()`, qui laisse en place un composant déjà défini : le
défaut devient ainsi observable, et retirer la liaison fait tomber les deux
tests.

Il n'y a **aucune** validation d'existence côté carte : aucune valeur choisie
n'est refusée, et rien n'est vérifié avant l'enregistrement. Une entité `select`
ou `input_select` créée après coup, ou momentanément indisponible, reste une
valeur acceptable — l'intégration retombe alors sur le `climate`. La carte lit
bien les `options` de l'entité du brouillon, mais seulement pour l'indication en
lecture seule décrite en 5.5 : cette lecture ne refuse rien, et son absence
n'empêche pas d'enregistrer.

### 5.8 Les textes

Tous les libellés passent par le catalogue de traductions du bundle
(`ui/src/translations.ts`), en anglais et en français. Les codes d'erreur sont
traduits via `error.<code>`, avec repli sur `error.unknown` pour un code
inconnu. Aucun texte n'est donc à traduire côté tableau de bord.

Les trois nouveaux champs n'ont demandé **aucun** texte dans la carte : leur
libellé vient de `translateOr(\`config.field.${field.key}\`, ...)`, donc des clés
`config.field.fan_mode_select_entity`, `config.field.hysteresis` et
`config.field.min_delay` ajoutées au catalogue, en anglais (« Fan-mode source
entity ») et en français. Un champ ajouté plus tard suit le même chemin sans
toucher à `config-card.ts`.

Les motifs d'exclusion, eux, ne sont plus un champ : la carte les dessine
elle-même, et leurs textes sont donc explicites — `config.pattern.label`
(« Exclusion pattern {index} » / « Motif d'exclusion {index} »),
`config.action.add_pattern` (« Add a pattern » / « Ajouter un motif ») et
`config.action.remove_pattern` (« Remove » / « Supprimer »). Les deux
paragraphes de 5.5 suivent le même chemin : `config.notice.save_to_apply` et
`config.notice.draft_modes`, ce dernier avec un paramètre `modes`. Le contrôle de
complétude du SDK exige les deux catalogues : une clé ajoutée d'un seul côté
fait échouer `npm test`, pas la carte à l'exécution.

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

## 7. Effet d'un changement stocké dans l'entrée

C'est le seul type d'enregistrement qui ne se contente pas de mettre à jour une
entité.

Deux réglages vivent dans les données de l'entrée et non sur une entité :
`exclusion_patterns` et `fan_mode_select_entity`. Les motifs décident **quels
seuils existent** : un `fan_mode` exclu n'a pas d'entité `number`. Modifier les
motifs change donc la liste des entités, ce qui ne peut pas se faire à chaud par
une simple écriture d'attribut. L'entité source des modes n'a pas cet effet,
mais elle change ce que l'auto-fan lit à chaque cycle : elle passe par le même
chemin parce qu'elle est stockée au même endroit, et parce qu'une écriture
d'entrée est de toute façon suivie d'un rechargement.

Déroulé exact, dans `config_store.save_values` :

1. les valeurs d'entités du lot sont écrites, dans l'ordre de la clé dans le
   lot reçu : un `threshold.<mode>` va sur l'entité `number` correspondante,
   `rest_mode` sur le `select`, `enabled` sur le `switch`. Une entité absente
   n'est pas une erreur de validation : le motif qui l'a retirée peut être dans
   le même lot. Elle n'est pas non plus un succès — la clé est collectée dans
   `SaveOutcome.not_applied`, et `ws_save_config` la renvoie avec le code
   `not_applied` en même temps que `saved: false`. Rien n'est stocké nulle part
   pour un champ sans entité : répondre `saved: true` ferait annoncer par la
   carte un enregistrement qui revient à sa valeur précédente à la lecture
   suivante ;
2. si le lot touche `exclusion_patterns` ou `fan_mode_select_entity` **et** que
   la valeur diffère de celle stockée, l'entrée est mise à jour en **une seule**
   écriture, dont le contenu est calculé par `_merged_entry_data` :

   ```python
   hass.config_entries.async_update_entry(entry, data=data)
   ```

   Le `**entry.data` du dictionnaire calculé n'est pas décoratif : les données de
   l'entrée portent à la fois la cible (`target_vtherm_unique_id`) et les deux
   réglages. Un `data={...}` nu supprimerait la cible et orphelinerait la
   configuration. Les deux réglages sont fusionnés dans **le même**
   `async_update_entry` : deux écritures rechargeraient deux fois pour un seul
   enregistrement ;

3. la mise à jour déclenche le listener `_async_update_options`, qui fait
   `hass.config_entries.async_reload(entry.entry_id)` ;
4. le rechargement recrée les entités de seuil (les exclues disparaissent, les
   réintégrées apparaissent) et, comme `hass.state` vaut `CoreState.running`,
   `async_setup_entry` recharge aussi l'entrée VTherm `over_climate` ciblée via
   `_reload_auto_fan_vtherms(hass, entry)`. L'auto-fan est donc réévalué
   immédiatement.

Le rechargement ne vise qu'**une** entrée VTherm : `_vtherm_entry_id` joint le
`target_vtherm_unique_id` de l'entrée du plugin à son entrée VTherm en passant
par le registre d'entités.

```python
entity_id = ent_reg.async_get_entity_id(Platform.CLIMATE, VT_DOMAIN, target_uid)
entry_id = ent_reg.async_get(entity_id).config_entry_id
```

Cette jointure est la seule disponible. Un VTherm tire son `unique_id` de
l'identifiant de sa propre entrée de configuration, mais l'entrée ne conserve
pas le `unique_id` en retour : comparer `entry.unique_id` ou les données de
l'entrée ne trouve rien, et le rechargement ne part pas — c'est précisément ce
qui faisait qu'un enregistrement ne changeait rien. Si la cible n'a pas encore
d'entité `climate` dans le registre, aucune entrée n'est rechargée : le
prochain rechargement du plugin s'en chargera.

Sans entrée source (retrait de la dernière entrée de configuration),
`_reload_auto_fan_vtherms(hass)` recharge toutes les entrées VTherm de type
`over_climate`. Ce chemin ne concerne que la disparition du plugin, pas un
enregistrement.

Un rechargement d'entrée détruit les plateformes et leurs entités, alors que le
manager, lui, appartient au VTherm et survit. `async_unload_entry` appelle donc
`manager.reset_entities()`, qui remet à zéro les drapeaux de création et vide le
compartiment d'entités **sur place** (les plateformes y écrivent par référence),
puis `discard_platforms(hass, target_uid)`, qui jette les callbacks
`async_add_entities` des plateformes déchargées. Sans ce nettoyage, le cycle
suivant croirait les entités toujours présentes, ne les recréerait pas, et le
thermostat n'aurait plus aucun contrôle où écrire.

Conséquences visibles pour l'utilisateur :

- le thermostat est brièvement indisponible le temps du rechargement ;
- `save_values` **ne rafraîchit pas** le manager une seconde fois dans ce cas :
  le rechargement s'en charge, et un second rafraîchissement serait redondant ;
- si aucun des deux réglages n'a changé, **aucun** rechargement n'a lieu :
  `_merged_entry_data` rend `None`, et le manager est alors rafraîchi une seule
  fois pour tout le lot, pas une fois par champ. C'est vrai en particulier d'un
  enregistrement qui renvoie l'entité source déjà stockée, ou qui la renvoie
  vide alors qu'aucune n'était déclarée ;
- retirer l'entité source **supprime la clé** au lieu d'y écrire `null`. Le
  transport envoie `null` pour dire « retire-le » ; l'entrée, elle, ne doit pas
  garder la trace d'une entité source qui n'existe plus.

### 7.1 Refus d'un seuil rendu orphelin par le lot

Un lot qui, simultanément, exclut un `fan_mode` et fournit un seuil pour ce
`fan_mode` est **refusé** (`out_of_range` sur `threshold.<mode>`). Sans ce
contrôle, la valeur serait écrite dans une entité que le même enregistrement
supprime juste après.

### 7.2 Bornes de l'hystérésis et du délai minimum

Les deux réglages sont validés côté Python, par `_check_hysteresis` et
`_check_min_delay`, avec les mêmes règles que les seuils : un `bool` est refusé
(`invalid_type`, il est un `int` en Python), `NaN` et l'infini aussi
(`out_of_range`), puis la valeur doit tenir dans les bornes servies.

Seule l'hystérésis dépend de l'unité : son maximum est `HYSTERESIS_MAX_CELSIUS`
(`2.0`) hors Fahrenheit, `HYSTERESIS_MAX_FAHRENHEIT` (`3.6`) sinon. Le délai
minimum ne connaît pas d'unité de température, sa borne est la même dans les
deux cas (`0` – `60`).

C'est la raison pour laquelle `EffectiveConfig` porte un champ `is_fahrenheit` :
`validate_values(changes, effective)` ne reçoit pas `hass` et ne peut donc pas
lire l'unité au moment du contrôle. Le champ est rempli par `resolve_effective`
et vaut `False` par défaut, ce qui laisse la configuration valide en Celsius
sans rien changer aux appelants existants.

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
