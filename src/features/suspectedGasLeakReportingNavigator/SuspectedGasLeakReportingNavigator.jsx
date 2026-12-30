/**
 * @file SuspectedGasLeakReportingNavigator.jsx
 * @description Standalone, responsive, keyboard-accessible public workflow for
 * Issue #8034: Suspected gas leak public reporting and emergency authority navigator.
 */

import { Component, useContext, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { Flame, Globe, Trash2 } from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { LanguageContext } from '../../context/LanguageContext.jsx';
import { getTodayIsoDate, resolveGasLeakGuidance } from './navigatorEngine.js';
import {
  EmergencyBanner,
  FollowUpPanel,
  LookupPanel,
  OfflineCardPanel,
  SeparationPanel,
  SourcesAndHealthPanel,
} from './Panels.jsx';
import { DEFAULT_LOOKUP_INPUT } from './schema.js';
import {
  clearNavigatorState,
  createDefaultState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['lookup', 'followup', 'separation', 'offline', 'sources'];

function subscribeOnlineStatus(callback) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') return true;
  return navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

class NavigatorErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error && error.message ? String(error.message) : 'Unexpected client error.',
    };
  }

  render() {
    if (this.state.hasError) {
      const copy = UI_COPY[this.props.lang] || UI_COPY.en;
      return (
        <section className="sgl-page" aria-labelledby="sgl-error-heading">
          <div className="sgl-card sgl-alert sgl-alert--error" role="alert">
            <h1 id="sgl-error-heading">{copy.states.errorTitle}</h1>
            <p>
              {copy.states.errorBody} ({this.state.errorMessage})
            </p>
            <div className="sgl-emergency-actions">
              <a className="sgl-btn sgl-btn--danger" href="tel:112">
                {copy.emergencyCall112}
              </a>
              <a className="sgl-btn sgl-btn--warning" href="tel:1906">
                {copy.emergencyCall1906}
              </a>
              <button
                type="button"
                className="sgl-btn sgl-btn--primary"
                onClick={() => {
                  clearNavigatorState();
                  this.setState({ hasError: false, errorMessage: '' });
                  if (this.props.onReset) this.props.onReset();
                }}
              >
                {copy.states.errorRetry}
              </button>
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function NavigatorInner({
  referenceDate,
  initialLoading = false,
  forceError = false,
  catalogOverride,
}) {
  if (forceError) {
    throw new Error('Simulated navigator error state');
  }

  const inRouter = useInRouterContext();
  const globalLangCtx = useContext(LanguageContext);

  const [initialLoaded] = useState(() => loadNavigatorState());
  const [consentToStoreLocally, setConsentToStoreLocally] = useState(
    initialLoaded.state.consentToStoreLocally
  );
  const [lookupInput, setLookupInput] = useState(initialLoaded.state.lookupInput);
  const [checkedFollowupIds, setCheckedFollowupIds] = useState(
    initialLoaded.state.checkedFollowupIds
  );
  const [lang, setLang] = useState(() => {
    if (globalLangCtx?.language === 'hi') return 'hi';
    return initialLoaded.state.language === 'hi' ? 'hi' : 'en';
  });
  const [plainMode, setPlainMode] = useState(() => Boolean(globalLangCtx?.isPlainLanguage));
  const [storageNotice, setStorageNotice] = useState(initialLoaded.notice);
  const [activeTab, setActiveTab] = useState('lookup');
  const [isLoading] = useState(initialLoading);
  const tabRefs = useRef([]);

  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );

  const copy = UI_COPY[lang] || UI_COPY.en;
  const effectiveDate = referenceDate || getTodayIsoDate();
  const resolved = resolveGasLeakGuidance(lookupInput, effectiveDate, catalogOverride);

  const persistIfAllowed = (nextConsent, nextInput, nextChecked, nextLang) => {
    const result = saveNavigatorState({
      consentToStoreLocally: nextConsent,
      lookupInput: nextInput,
      checkedFollowupIds: nextChecked,
      language: nextLang,
    });
    if (result.notice) setStorageNotice(result.notice);
  };

  const handleUpdateField = (field, value) => {
    const nextInput = { ...lookupInput, [field]: value };
    setLookupInput(nextInput);
    persistIfAllowed(consentToStoreLocally, nextInput, checkedFollowupIds, lang);
  };

  const handleResetFilters = () => {
    const nextInput = { ...DEFAULT_LOOKUP_INPUT };
    setLookupInput(nextInput);
    persistIfAllowed(consentToStoreLocally, nextInput, checkedFollowupIds, lang);
  };

  const handleToggleFollowup = (stepId) => {
    const nextChecked = checkedFollowupIds.includes(stepId)
      ? checkedFollowupIds.filter((id) => id !== stepId)
      : [...checkedFollowupIds, stepId];
    setCheckedFollowupIds(nextChecked);
    persistIfAllowed(consentToStoreLocally, lookupInput, nextChecked, lang);
  };

  const handleResetChecklist = () => {
    setCheckedFollowupIds([]);
    persistIfAllowed(consentToStoreLocally, lookupInput, [], lang);
  };

  const handleChangeLang = (nextLang) => {
    const safeLang = nextLang === 'hi' ? 'hi' : 'en';
    setLang(safeLang);
    persistIfAllowed(consentToStoreLocally, lookupInput, checkedFollowupIds, safeLang);
  };

  const handleToggleConsent = (nextConsent) => {
    setConsentToStoreLocally(nextConsent);
    if (!nextConsent) {
      clearNavigatorState();
      setStorageNotice('Local browser saving disabled and saved data cleared.');
    } else {
      const result = saveNavigatorState({
        consentToStoreLocally: true,
        lookupInput,
        checkedFollowupIds,
        language: lang,
      });
      setStorageNotice(
        result.notice || 'Opt-in local saving enabled for non-sensitive selections only.'
      );
    }
  };

  const handleClearAll = () => {
    const fresh = createDefaultState();
    clearNavigatorState();
    setConsentToStoreLocally(fresh.consentToStoreLocally);
    setLookupInput(fresh.lookupInput);
    setCheckedFollowupIds(fresh.checkedFollowupIds);
    setLang(fresh.language);
    setStorageNotice('All local navigator data was cleared.');
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
    else return;

    event.preventDefault();
    setActiveTab(TAB_KEYS[nextIdx]);
    tabRefs.current[nextIdx]?.focus();
  };

  const headerControls = (
    <div className="sgl-toolbar sgl-no-print">
      <div className="sgl-lang-group" role="group" aria-label="Interface language">
        <Globe size={15} aria-hidden="true" />
        {SUPPORTED_LANGUAGES.map((item) => (
          <button
            key={item.code}
            type="button"
            className={`sgl-btn sgl-btn--pill ${lang === item.code ? 'is-active' : ''}`}
            aria-pressed={lang === item.code}
            onClick={() => handleChangeLang(item.code)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        className={`sgl-btn sgl-btn--pill ${plainMode ? 'is-active' : ''}`}
        aria-pressed={plainMode}
        onClick={() => setPlainMode((prev) => !prev)}
      >
        {plainMode ? copy.plainModeOn : copy.plainModeOff}
      </button>
      {inRouter && (
        <Link to="/learn" className="sgl-back-link">
          {copy.backToLearn}
        </Link>
      )}
    </div>
  );

  return (
    <main className="sgl-page" id="sgl-main-content">
      <a className="sgl-skip-link sgl-no-print" href="#sgl-tabpanel">
        Skip to navigator workspace
      </a>

      {inRouter ? (
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          eyebrowIcon={<Flame size={15} />}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Gas Leak Reporting Navigator' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
          badgeText={`Catalog ${resolved.catalogVersion}`}
          badgeType="warning"
          align="left"
        >
          {headerControls}
        </StandardPageHeader>
      ) : (
        <header className="sgl-fallback-header">
          <p className="sgl-eyebrow">{copy.eyebrow}</p>
          <h1>{copy.title}</h1>
          <p className="sgl-lead">{copy.subtitle}</p>
          {headerControls}
        </header>
      )}

      {copy.translationNotice && (
        <p className="sgl-translation-note" role="note">
          {copy.translationNotice}
        </p>
      )}

      <EmergencyBanner
        copy={copy}
        plainMode={plainMode}
        isOnline={isOnline}
        resolved={resolved}
      />

      <nav className="sgl-tablist sgl-no-print" role="tablist" aria-label="Gas leak navigator sections">
        {TAB_KEYS.map((key, idx) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`sgl-tab-${key}`}
            type="button"
            role="tab"
            className={`sgl-tab ${activeTab === key ? 'is-active' : ''}`}
            aria-selected={activeTab === key}
            aria-controls="sgl-tabpanel"
            tabIndex={activeTab === key ? 0 : -1}
            onClick={() => setActiveTab(key)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {copy.tabs[key]}
          </button>
        ))}
      </nav>

      <div
        id="sgl-tabpanel"
        role="tabpanel"
        aria-labelledby={`sgl-tab-${activeTab}`}
        tabIndex={0}
      >
        {activeTab === 'lookup' && (
          <LookupPanel
            copy={copy}
            input={lookupInput}
            resolved={resolved}
            isLoading={isLoading}
            onUpdateField={handleUpdateField}
            onResetFilters={handleResetFilters}
          />
        )}
        {activeTab === 'followup' && (
          <FollowUpPanel
            copy={copy}
            checkedIds={checkedFollowupIds}
            onToggleStep={handleToggleFollowup}
            onResetChecklist={handleResetChecklist}
            resolved={resolved}
          />
        )}
        {activeTab === 'separation' && <SeparationPanel copy={copy} />}
        {activeTab === 'offline' && <OfflineCardPanel copy={copy} resolved={resolved} />}
        {activeTab === 'sources' && <SourcesAndHealthPanel copy={copy} resolved={resolved} />}
      </div>

      <footer className="sgl-card sgl-consent-bar sgl-no-print" aria-label="Local storage controls">
        <div>
          <strong>{copy.consent.title}</strong>
          <p>{copy.consent.body}</p>
          <p className="sgl-channel__subnote" role="status">
            {consentToStoreLocally ? copy.consent.localStatus : copy.consent.memoryStatus}
          </p>
          {storageNotice && (
            <p className="sgl-channel__subnote" role="status">
              {storageNotice}
            </p>
          )}
        </div>
        <div className="sgl-action-row">
          <button
            type="button"
            className="sgl-btn sgl-btn--ghost"
            onClick={() => handleToggleConsent(!consentToStoreLocally)}
          >
            {consentToStoreLocally ? copy.consent.disable : copy.consent.enable}
          </button>
          <button type="button" className="sgl-btn sgl-btn--ghost" onClick={handleClearAll}>
            <Trash2 size={14} aria-hidden="true" />
            <span>{copy.consent.clearAll}</span>
          </button>
        </div>
      </footer>
    </main>
  );
}

export default function SuspectedGasLeakReportingNavigator(props) {
  const [resetTick, setResetTick] = useState(0);
  const lang = props.lang === 'hi' ? 'hi' : 'en';

  return (
    <NavigatorErrorBoundary lang={lang} onReset={() => setResetTick((t) => t + 1)}>
      <NavigatorInner key={resetTick} {...props} />
    </NavigatorErrorBoundary>
  );
}
