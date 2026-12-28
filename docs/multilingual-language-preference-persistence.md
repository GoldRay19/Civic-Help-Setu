# Multilingual Civic Interface Language Preference Persistence (#2855)

## User-facing behavior
- A global language switcher remains available in the navigation.
- The dedicated `/language-preferences` page lets users select English, Hindi, Bengali or Tamil.
- The selected language is applied immediately to the interface and to the document's `lang` attribute.
- The preference is saved in browser local storage and restored on the next visit.
- A reset action removes the saved choice and returns to English.
- Storage failures do not block the in-session language change; the settings page explains that the choice may not persist.

## Translation behavior
- Translation coverage is calculated from the English source dictionary and the selected locale dictionary.
- Missing interface strings fall back to English.
- Service records and official source documents remain in their source language until reviewed translations are supplied.
- The settings page reports interface-label coverage separately from service-content language.

## Persistence and synchronization
- `src/utils/languagePreference.js` owns supported language validation, load, save, reset and persistence diagnostics.
- `LanguageProvider` applies the selected language, updates the document language and listens for cross-tab `storage` events.
- `getLanguagePreferenceStatus` reports saved, default, unsupported and storage-unavailable states without exposing unrelated browser storage values.

## Privacy
The language preference is a local UI setting. It does not modify account data, official records, service applications or source documents.

## Navigation
Explore → Language Preferences, or visit `/language-preferences`.

## Tests
- `npx vitest run src/utils/languagePreference.test.js`
- `npx vitest run src/pages/LanguagePreferenceSettings.test.jsx`
- `npx vitest run src/utils/translationCoverage.test.js`
