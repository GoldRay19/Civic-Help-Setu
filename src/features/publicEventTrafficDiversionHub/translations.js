/**
 * Lightweight i18n dictionary + fallback helper for Public Event Permission and
 * Temporary Traffic Diversion Information Hub (#6959).
 *
 * Avoids mutating shared locale JSON files so this branch stays conflict-free.
 */

export const HUB_STRINGS = Object.freeze({
  en: {
    pageTitle: 'Public Event Permission and Temporary Traffic Diversion Information Hub',
    subtitle:
      'Identify the right authorities, prepare non-sensitive documents, inspect approval stages, verify official source freshness, and find safe escalation options.',
    scopeBadge: 'Information & Navigation Aid Only — NOT a Government Service',
    scopeWarning:
      'Civic Help Setu does NOT issue event permissions, approve road closures, verify live traffic status, give legal advice, or dispatch emergency services.',
    stepIntake: '1. Event & Jurisdiction',
    stepAuthorities: '2. Authorities',
    stepDocuments: '3. Documents',
    stepProcess: '4. Process & Status',
    stepSources: '5. Sources & Escalation',
    stepCorrection: '6. Report Correction',
    offlineBanner:
      'You are offline. Loaded guidance remains available on this device, but reconnect to verify official portals and live notices.',
    loadingLabel: 'Loading curated jurisdiction records and official source index…',
    errorLabel: 'Unable to load curated source records right now. Please retry.',
    emptySources:
      'No official references match your current filters. Clear filters or check your local police and municipal portals directly.',
  },
});

export function getHubText(key, lang = 'en') {
  const table = HUB_STRINGS[lang] || HUB_STRINGS.en;
  return table[key] || HUB_STRINGS.en[key] || key;
}
