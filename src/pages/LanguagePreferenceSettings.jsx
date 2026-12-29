import { useMemo } from 'react';
import { CheckCircle2, Globe2, Info, Languages, RotateCcw, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getLanguagePreferenceStatus } from '../utils/languagePreference';
import { getServiceFallbackStatus, getUiCoverage } from '../utils/translationCoverage';
import './LanguagePreferenceSettings.css';

export default function LanguagePreferenceSettings() {
  const { language, setLanguage, resetLanguage, supportedLanguages, t } = useLanguage();
  const preference = useMemo(() => getLanguagePreferenceStatus(), [language]);
  const coverage = useMemo(() => getUiCoverage(language), [language]);
  const serviceStatus = useMemo(() => getServiceFallbackStatus(language), [language]);
  const activeLanguage = supportedLanguages.find((item) => item.code === language) || supportedLanguages[0];

  return (
    <main className="lps-page">
      <header className="lps-hero">
        <small>{t('languagePreferences.eyebrow', 'Accessibility and language')}</small>
        <h1>{t('languagePreferences.title', 'Language preferences')}</h1>
        <p>{t('languagePreferences.description', 'Choose the interface language used across Civic Help Setu. Your choice is saved in this browser when storage is available.')}</p>
      </header>

      <section className="lps-panel" aria-labelledby="lps-current-title">
        <div className="lps-heading">
          <div>
            <small>{t('languagePreferences.current', 'Current preference')}</small>
            <h2 id="lps-current-title">{activeLanguage.native} ({activeLanguage.label})</h2>
          </div>
          <Globe2 size={24} aria-hidden="true"/>
        </div>

        <label className="lps-field" htmlFor="lps-language-select">
          <span>{t('languagePreferences.choose', 'Choose interface language')}</span>
          <select
            id="lps-language-select"
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
          >
            {supportedLanguages.map((item) => (
              <option key={item.code} value={item.code}>
                {item.native} — {item.label}
              </option>
            ))}
          </select>
        </label>

        <div className="lps-storage-status" role="status" aria-live="polite">
          {preference.persisted ? (
            <><CheckCircle2 size={18} aria-hidden="true"/><span>{t('languagePreferences.saved', 'Your language preference is saved in this browser and will be restored on your next visit.')}</span></>
          ) : preference.storageAvailable ? (
            <><Info size={18} aria-hidden="true"/><span>{t('languagePreferences.default', 'No saved preference was found. English is the default until you choose another language.')}</span></>
          ) : (
            <><Info size={18} aria-hidden="true"/><span>{t('languagePreferences.unavailable', 'Browser storage is unavailable. Your selection still applies for this session but may not persist after closing the browser.')}</span></>
          )}
        </div>

        {language !== 'en' && (
          <button type="button" className="lps-secondary" onClick={resetLanguage}>
            <RotateCcw size={16} aria-hidden="true"/>
            {t('languagePreferences.reset', 'Reset to English')}
          </button>
        )}
      </section>

      <section className="lps-panel" aria-labelledby="lps-coverage-title">
        <div className="lps-heading">
          <div>
            <small>{t('languagePreferences.coverageEyebrow', 'Translation transparency')}</small>
            <h2 id="lps-coverage-title">{t('languagePreferences.coverageTitle', 'Interface translation coverage')}</h2>
          </div>
          <Languages size={24} aria-hidden="true"/>
        </div>

        <div className="lps-coverage-row">
          <strong>{coverage.percent}%</strong>
          <span>{coverage.translated} {t('languagePreferences.of', 'of')} {coverage.total} {t('languagePreferences.labels', 'interface labels translated')}</span>
        </div>
        <div
          className="lps-progress"
          role="progressbar"
          aria-label={t('languagePreferences.coverageTitle', 'Interface translation coverage')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={coverage.percent}
        >
          <span style={{ width: coverage.percent + '%' }}/>
        </div>
        <p className="lps-muted">
          {coverage.isComplete
            ? t('languagePreferences.complete', 'All interface labels are available in this language.')
            : t('languagePreferences.partial', 'Some interface labels use the English source-language fallback until reviewed translations are added.')}
        </p>
      </section>

      <section className="lps-panel" aria-labelledby="lps-service-title">
        <div className="lps-heading">
          <div>
            <small>{t('languagePreferences.contentEyebrow', 'Service content and official sources')}</small>
            <h2 id="lps-service-title">{t('languagePreferences.contentTitle', 'Language of service information')}</h2>
          </div>
          <ShieldCheck size={24} aria-hidden="true"/>
        </div>
        <p>{t('languagePreferences.fallbackNote', 'Only interface labels are translated. Service guides and official text stay in English.')}</p>
        <div className="lps-service-note">
          <Info size={18} aria-hidden="true"/>
          <p>
            {serviceStatus.usesEnglishServiceFallback
              ? t('languagePreferences.serviceFallback', 'Some service guides, source documents, fees and official instructions may remain in English. Always check the original issuing authority text.')
              : t('languagePreferences.sourceContent', 'English is the source language for service records in this release.')}
          </p>
        </div>
        <p className="lps-muted">
          {t('languagePreferences.supported', 'Supported interface languages')}: {supportedLanguages.map((item) => item.native).join(' · ')}
        </p>
      </section>

      <footer className="lps-footer">
        <ShieldCheck size={18} aria-hidden="true"/>
        <p>{t('languagePreferences.privacy', 'Your language choice is a local interface preference. It does not change official records, application data or the language of source documents.')}</p>
      </footer>
    </main>
  );
}
