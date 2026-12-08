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
    "contribution.widget.title": "Auto fan",
    "contribution.card.title": "Auto fan",
    "contribution.card.icon": "Auto fan",

    "common.yes": "Yes",
    "common.no": "No",
    "common.none": "—",
    "common.unknown": "Unknown",
    "common.unit.minutes": "min",

    "widget.title": "Auto fan",
    "widget.disabled": "The auto fan is switched off.",
    "widget.waiting": "No evaluation yet.",
    "widget.gap": "Gap",
    "widget.selected": "Selected mode",
    "widget.sent": "Sent mode",
    "widget.rest": "Rest mode",
    "widget.thresholds": "Thresholds",
    "widget.inactive": "inactive",
    "widget.never": "never",
    "widget.error": "The auto fan state could not be read.",

    "config.title": "Auto fan",
    "config.group.thresholds": "Thresholds",
    "config.group.general": "Settings",
    "config.threshold.label": "Threshold “{mode}”",
    "config.field.enabled": "Enable the auto fan",
    "config.field.rest_mode": "Rest mode",
    "config.field.exclusion_patterns": "Exclusion patterns",
    "config.field.exclusion_patterns.help":
        "One regular expression per line. A fan mode whose name matches one of them is not activated.",
    "config.field.threshold.help":
        "The gap above which this fan mode is selected. Zero means the mode never participates.",
    "config.action.save": "Save",
    "config.action.saving": "Saving…",
    "config.action.discard": "Discard",
    "config.action.reload": "Reload",
    "config.action.retry": "Retry",
    "config.notice.saved": "The configuration was saved.",
    "config.notice.unsaved": "There are unsaved changes.",
    "config.empty": "This thermostat has no auto fan.",
    "config.loading": "Loading…",
    "config.unavailable": "The configuration could not be read.",

    "error.invalid_regex": "This is not a valid regular expression.",
    "error.unknown_field": "This field is not known to the integration.",
    "error.invalid_type": "This value has the wrong type.",
    "error.out_of_range": "This value is outside the allowed range.",
    "error.no_config_entry": "No thermostat is configured for the auto fan.",
    "error.unauthorized": "Only an administrator may change this configuration.",
    "error.unknown": "The configuration could not be saved.",
};

export const fr = {
    "contribution.widget.title": "Ventilateur auto",
    "contribution.card.title": "Ventilateur auto",
    "contribution.card.icon": "Ventilateur auto",

    "common.yes": "Oui",
    "common.no": "Non",
    "common.none": "—",
    "common.unknown": "Inconnu",
    "common.unit.minutes": "min",

    "widget.title": "Ventilateur auto",
    "widget.disabled": "Le ventilateur auto est désactivé.",
    "widget.waiting": "Aucune évaluation pour l'instant.",
    "widget.gap": "Écart",
    "widget.selected": "Mode retenu",
    "widget.sent": "Mode envoyé",
    "widget.rest": "Mode de repos",
    "widget.thresholds": "Seuils",
    "widget.inactive": "inactif",
    "widget.never": "jamais",
    "widget.error": "L'état du ventilateur auto n'a pas pu être lu.",

    "config.title": "Ventilateur auto",
    "config.group.thresholds": "Seuils",
    "config.group.general": "Réglages",
    "config.threshold.label": "Seuil « {mode} »",
    "config.field.enabled": "Activer le ventilateur auto",
    "config.field.rest_mode": "Mode de repos",
    "config.field.exclusion_patterns": "Motifs d'exclusion",
    "config.field.exclusion_patterns.help":
        "Une expression régulière par ligne. Un mode dont le nom correspond à l'un de ces motifs n'est pas activé.",
    "config.field.threshold.help":
        "L'écart au-delà duquel ce mode est retenu. Zéro signifie que le mode ne participe jamais.",
    "config.action.save": "Enregistrer",
    "config.action.saving": "Enregistrement…",
    "config.action.discard": "Annuler",
    "config.action.reload": "Recharger",
    "config.action.retry": "Réessayer",
    "config.notice.saved": "La configuration a été enregistrée.",
    "config.notice.unsaved": "Des modifications ne sont pas enregistrées.",
    "config.empty": "Ce thermostat n'a pas de ventilateur auto.",
    "config.loading": "Chargement…",
    "config.unavailable": "La configuration n'a pas pu être lue.",

    "error.invalid_regex": "Ce n'est pas une expression régulière valide.",
    "error.unknown_field": "Ce champ n'est pas connu de l'intégration.",
    "error.invalid_type": "Cette valeur n'a pas le bon type.",
    "error.out_of_range": "Cette valeur est hors de la plage autorisée.",
    "error.no_config_entry": "Aucun thermostat n'est configuré pour le ventilateur auto.",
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
