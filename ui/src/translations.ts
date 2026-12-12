/**
 * The texts of the plugin.
 *
 * The English catalog gives the keys: the type of `t` is built from it, so a key
 * that is written nowhere does not compile. French is complete too. A language
 * that has no catalog falls back to English key by key, which is what the SDK
 * does before showing the key itself, so an unsupported language shows English
 * rather than dotted identifiers.
 */

import { defineTranslations } from "@vtherm/dashboard-sdk";
import type { CompleteCatalog } from "@vtherm/dashboard-sdk";

export const en = {
    "contribution.card.title": "Auto fan",

    "widget.title": "Auto fan",
    "widget.disabled": "The auto fan is switched off.",
    "widget.waiting": "No evaluation yet.",
    "widget.current_temperature": "Current temperature",
    "widget.target_temperature": "Target temperature",
    "widget.gap": "Gap",
    "widget.selected": "Selected mode",
    "widget.sent": "Sent mode",
    "widget.withheld": "Withheld mode",
    "widget.withheld_wait": "in {seconds} s",
    "widget.rest": "Rest mode",
    "widget.hysteresis": "Hysteresis",
    "widget.min_delay": "Minimum delay",
    "widget.thresholds": "Thresholds",
    "widget.inactive": "inactive",

    "config.title": "Auto fan",
    "config.scope": "Configuration scope",
    "config.scope.global":
        "This thermostat uses the central configuration. Create a dedicated configuration to customise its settings.",
    "config.scope.dedicated":
        "These settings come from a configuration dedicated to this thermostat.",
    "config.scope.enable": "Personalise this thermostat",
    "config.scope.disable": "Use the central configuration",
    "config.scope.pending": "Switching scope…",
    "config.scope.immediate":
        "The scope change takes effect immediately, without waiting for a save.",
    "config.readonly":
        "The fields are read-only while using the central configuration.",
    "config.group.thresholds": "Thresholds",
    "config.group.control": "Control",
    "config.group.general": "Settings",
    "config.threshold.label": "Threshold “{mode}”",
    "config.field.enabled": "Enable the auto fan",
    "config.field.rest_mode": "Rest mode",
    "config.field.exclusion_patterns": "Exclusion patterns",
    "config.field.fan_mode_select_entity": "Fan-mode source entity",
    "config.field.hysteresis": "Hysteresis",
    "config.field.min_delay": "Minimum delay between changes (minutes)",
    "config.pattern.label": "Exclusion pattern {index}",
    "config.action.save": "Save",
    "config.action.saving": "Saving…",
    "config.action.discard": "Discard",
    "config.action.retry": "Retry",
    "config.action.add_pattern": "Add a pattern",
    "config.action.remove_pattern": "Remove",
    "config.notice.saved": "The configuration was saved.",
    "config.notice.unsaved": "There are unsaved changes.",
    "config.notice.save_to_apply":
        "Save to refresh the fan modes. Until then the settings below still describe the saved configuration.",
    "config.notice.draft_modes": "This choice offers: {modes}.",
    "config.empty": "This thermostat has no auto fan.",
    "config.loading": "Loading…",

    "error.invalid_regex": "This is not a valid regular expression.",
    "error.unknown_field": "This field is not known to the integration.",
    "error.invalid_type": "This value has the wrong type.",
    "error.out_of_range": "This value is outside the allowed range.",
    "error.not_applied": "This setting has no control to be applied to yet.",
    "error.no_config_entry":
        "No dedicated configuration entry owns the settings of this thermostat.",
    "error.last_config_entry":
        "This is the only Auto Fan configuration entry and cannot be removed from here.",
    "error.unauthorized": "Only an administrator may change this configuration.",
    "error.unknown": "The configuration could not be saved.",
};

export const fr = {
    "contribution.card.title": "Ventilateur auto",

    "widget.title": "Ventilateur auto",
    "widget.disabled": "Le ventilateur auto est désactivé.",
    "widget.waiting": "Aucune évaluation pour l'instant.",
    "widget.current_temperature": "Température actuelle",
    "widget.target_temperature": "Température cible",
    "widget.gap": "Écart",
    "widget.selected": "Mode retenu",
    "widget.sent": "Mode envoyé",
    "widget.withheld": "Mode retenu par le délai",
    "widget.withheld_wait": "dans {seconds} s",
    "widget.rest": "Mode de repos",
    "widget.hysteresis": "Hystérésis",
    "widget.min_delay": "Délai minimum",
    "widget.thresholds": "Seuils",
    "widget.inactive": "inactif",

    "config.title": "Ventilateur auto",
    "config.scope": "Provenance de la configuration",
    "config.scope.global":
        "Ce thermostat utilise la configuration centrale. Créez une configuration dédiée pour personnaliser ses réglages.",
    "config.scope.dedicated":
        "Ces réglages viennent d'une configuration dédiée à ce thermostat.",
    "config.scope.enable": "Personnaliser ce thermostat",
    "config.scope.disable": "Revenir à la configuration centrale",
    "config.scope.pending": "Bascule en cours…",
    "config.scope.immediate":
        "La bascule prend effet immédiatement, sans attendre un enregistrement.",
    "config.readonly":
        "Les champs sont en lecture seule tant que la configuration centrale est utilisée.",
    "config.group.thresholds": "Seuils",
    "config.group.control": "Pilotage",
    "config.group.general": "Réglages",
    "config.threshold.label": "Seuil « {mode} »",
    "config.field.enabled": "Activer le ventilateur auto",
    "config.field.rest_mode": "Mode de repos",
    "config.field.exclusion_patterns": "Motifs d'exclusion",
    "config.field.fan_mode_select_entity": "Entité source des modes de ventilation",
    "config.field.hysteresis": "Hystérésis",
    "config.field.min_delay": "Délai minimum entre deux changements (minutes)",
    "config.pattern.label": "Motif d'exclusion {index}",
    "config.action.save": "Enregistrer",
    "config.action.saving": "Enregistrement…",
    "config.action.discard": "Annuler",
    "config.action.retry": "Réessayer",
    "config.action.add_pattern": "Ajouter un motif",
    "config.action.remove_pattern": "Supprimer",
    "config.notice.saved": "La configuration a été enregistrée.",
    "config.notice.unsaved": "Des modifications ne sont pas enregistrées.",
    "config.notice.save_to_apply":
        "Enregistrez pour actualiser les modes de ventilation. D'ici là, les réglages ci-dessous décrivent toujours la configuration enregistrée.",
    "config.notice.draft_modes": "Ce choix propose : {modes}.",
    "config.empty": "Ce thermostat n'a pas de ventilateur auto.",
    "config.loading": "Chargement…",

    "error.invalid_regex": "Ce n'est pas une expression régulière valide.",
    "error.unknown_field": "Ce champ n'est pas connu de l'intégration.",
    "error.invalid_type": "Cette valeur n'a pas le bon type.",
    "error.out_of_range": "Cette valeur est hors de la plage autorisée.",
    "error.not_applied": "Ce réglage n'a pas encore de contrôle auquel s'appliquer.",
    "error.no_config_entry":
        "Aucune entrée de configuration dédiée ne porte les réglages de ce thermostat.",
    "error.last_config_entry":
        "C'est la seule entrée de configuration Auto Fan ; elle ne peut pas être supprimée depuis cette page.",
    "error.unauthorized": "Seul un administrateur peut modifier cette configuration.",
    "error.unknown": "La configuration n'a pas pu être enregistrée.",
} satisfies CompleteCatalog<typeof en>;

/** The catalogs of the plugin. English is the source of the keys; an unknown language falls back to it. */
export const translations = defineTranslations(en, { fr });

/** Translate a key into the language of the dashboard. */
export const t = translations.t;

export type MessageKey = keyof typeof en;

/** Whether a string is a key of the English catalog. */
export function isMessageKey(key: string): key is MessageKey {
    return key in en;
}

/** Translate a key that may not be one, falling back to a text that is. */
export function translateOr(key: string, fallback: MessageKey): string {
    return isMessageKey(key) ? t(key) : t(fallback);
}

/** Translate a key that may not be one, or `undefined` when it is not. */
export function tryTranslate(key: string): string | undefined {
    return isMessageKey(key) ? t(key) : undefined;
}
