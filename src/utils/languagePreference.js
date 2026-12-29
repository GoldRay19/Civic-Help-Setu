// Language list and saved-choice helpers. Kept free of React so the
// persistence rules can be unit tested.
import { logDiagnostic } from './diagnostics.js';

export const LANGUAGE_KEY = 'civicbridge_lang';
export const SOURCE_LANGUAGE = 'en';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', badge: 'EN' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', badge: 'हि' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা', badge: 'বা' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்', badge: 'த' },
];

export const LANGUAGE_CODES = SUPPORTED_LANGUAGES.map((l) => l.code);

export const normalizeLanguage = (code) => (LANGUAGE_CODES.includes(code) ? code : SOURCE_LANGUAGE);

export const loadLanguage = () => {
  try {
    return normalizeLanguage(localStorage.getItem(LANGUAGE_KEY));
  } catch {
    return SOURCE_LANGUAGE;
  }
};

// Returns the language that was applied, even when storage is blocked.
export const saveLanguage = (code) => {
  const valid = normalizeLanguage(code);
  try {
    localStorage.setItem(LANGUAGE_KEY, valid);
  } catch (err) {
    logDiagnostic('Failed to save language preference', err);
  }
  return valid;
};

// Clears persisted preference and falls back to the source language (English).
export const resetLanguage = () => {
  try {
    localStorage.removeItem(LANGUAGE_KEY);
  } catch (err) {
    logDiagnostic('Failed to reset language preference', err);
  }
  return SOURCE_LANGUAGE;
};

/**
 * Reports whether the current choice is persisted in browser storage.
 * This is diagnostic only: a blocked storage API never prevents the
 * LanguageProvider from applying a selection for the current session.
 */
export const getLanguagePreferenceStatus = (storage) => {
  try {
    const target = storage === undefined ? globalThis.localStorage : storage;
    if (!target || typeof target.getItem !== 'function') {
      return {
        storageAvailable: false,
        persisted: false,
        storedLanguage: SOURCE_LANGUAGE,
        usesDefault: true,
        reason: 'storage-unavailable',
      };
    }

    const saved = target.getItem(LANGUAGE_KEY);
    if (saved === null) {
      return {
        storageAvailable: true,
        persisted: false,
        storedLanguage: SOURCE_LANGUAGE,
        usesDefault: true,
        reason: 'default',
      };
    }

    const supported = LANGUAGE_CODES.includes(saved);
    return {
      storageAvailable: true,
      persisted: supported,
      storedLanguage: normalizeLanguage(saved),
      usesDefault: !supported,
      reason: supported ? 'saved' : 'unsupported-saved-value',
    };
  } catch {
    return {
      storageAvailable: false,
      persisted: false,
      storedLanguage: SOURCE_LANGUAGE,
      usesDefault: true,
      reason: 'storage-unavailable',
    };
  }
};
