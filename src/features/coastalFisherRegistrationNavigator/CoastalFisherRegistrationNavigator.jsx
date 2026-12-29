import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  DEFAULT_REFERENCE_DATE,
  EMERGENCY_CALLOUT,
  NON_GOVERNMENT_BOUNDARY,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  TRACK_CATALOG,
  VESSEL_CLASS_PROFILES,
} from './catalog.js';
import {
  analyzeCatalogHealth,
  buildChecklistCsv,
  buildPrintableSummaryText,
  filterSources,
  resolveNavigatorGuide,
} from './engine.js';
import {
  CorrectionReportPanel,
  DocumentChecklistPanel,
  PrivateNotesPanel,
  RouteAndRulesPanel,
  SourcesAndQualityPanel,
  WelfareAndBanPanel,
} from './NavigatorPanels.jsx';
import { getSafeSourceHref, getSafeTelHref } from './privacy.js';
import {
  validateCaseDraft,
  validateCorrectionReport,
} from './schema.js';
import {
  clearAllNavigatorData,
  loadNavigatorState,
  removeCaseLog,
  saveCaseLog,
  saveCheckedDocIds,
  saveCorrectionDraft,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import './workspace.css';

const TAB_ORDER = ['route', 'documents', 'welfare', 'sources', 'tracker', 'correction'];

export default function CoastalFisherRegistrationNavigator({
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialLoading = false,
  initialError = '',
  initialOffline = false,
  initialTab = 'route',
}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_ORDER.includes(initialTab) ? initialTab : 'route'
  );
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [retryCount, setRetryCount] = useState(0);
  const [isOffline, setIsOffline] = useState(() => {
    if (initialOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });
  const [liveMessage, setLiveMessage] = useState('');

  // Jurisdiction & workflow selections
  const [stateId, setStateId] = useState('maharashtra');
  const [district, setDistrict] = useState('');
  const [trackId, setTrackId] = useState('fisher_identity');
  const [vesselClass, setVesselClass] = useState('traditional_non_motorized');

  // Source filters
  const [sourceQuery, setSourceQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');

  // Export & clipboard preview state
  const [csvPreview, setCsvPreview] = useState('');

  // Persisted local state (privacy-redacted, client-side only)
  const [persisted, setPersisted] = useState(() => loadNavigatorState());

  // Private note form state
  const [caseDraft, setCaseDraft] = useState({
    checkedDate: referenceDate,
    referenceCode: '',
    note: '',
  });
  const [caseErrors, setCaseErrors] = useState({});
  const [caseFeedback, setCaseFeedback] = useState(null);

  // Correction draft form state
  const [corrDraft, setCorrDraft] = useState({
    sourceId: OFFICIAL_SOURCES[0].id,
    issueType: 'outdated_rule',
    evidenceUrl: '',
    description: '',
  });
  const [corrErrors, setCorrErrors] = useState({});
  const [corrFeedback, setCorrFeedback] = useState(null);

  const tabRefs = useRef([]);
  const copy = UI_COPY[lang] || UI_COPY.en;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const validStateIds = useMemo(() => STATE_PROFILES.map((s) => s.id), []);
  const validSourceIds = useMemo(() => OFFICIAL_SOURCES.map((s) => s.id), []);

  const guide = useMemo(
    () =>
      resolveNavigatorGuide({
        stateId,
        trackId,
        vesselClass,
        district,
        referenceDate,
      }),
    [stateId, trackId, vesselClass, district, referenceDate]
  );

  const catalogHealth = useMemo(
    () => analyzeCatalogHealth(OFFICIAL_SOURCES, referenceDate),
    [referenceDate]
  );

  const filteredSources = useMemo(
    () =>
      filterSources(OFFICIAL_SOURCES, {
        query: sourceQuery,
        tier: tierFilter,
        freshness: freshnessFilter,
        referenceDate,
      }),
    [sourceQuery, tierFilter, freshnessFilter, referenceDate]
  );

  const printableSummary = useMemo(
    () => buildPrintableSummaryText(guide, persisted.checkedDocIds),
    [guide, persisted.checkedDocIds]
  );

  function announce(message) {
    setLiveMessage(message);
  }

  function handleRetry() {
    setRetryCount((prev) => prev + 1);
    setErrorMessage('');
    setIsLoading(false);
    announce('Navigator view reloaded using local reference catalog.');
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_ORDER.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_ORDER.length - 1;

    if (nextIndex >= 0) {
      event.preventDefault();
      const nextTab = TAB_ORDER[nextIndex];
      setActiveTab(nextTab);
      tabRefs.current[nextIndex]?.focus();
      announce(`Opened tab: ${copy.tabs[nextTab]}`);
    }
  }

  function handleToggleDoc(docId) {
    const current = new Set(persisted.checkedDocIds);
    if (current.has(docId)) current.delete(docId);
    else current.add(docId);
    const next = saveCheckedDocIds([...current]);
    setPersisted(next);
    announce('Checklist updated locally.');
  }

  async function handleCopySummary() {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(printableSummary);
        announce(copy.copiedMsg);
        return;
      }
      announce(copy.copyFailedMsg);
    } catch {
      announce(copy.copyFailedMsg);
    }
  }

  function handleExportCsv() {
    const csv = buildChecklistCsv(guide, persisted.checkedDocIds);
    setCsvPreview(csv);
    announce(copy.csvReadyMsg);
  }

  function handleCaseSubmit(event) {
    event.preventDefault();
    const payload = {
      stateId,
      district,
      trackId,
      vesselClass,
      checkedDate: caseDraft.checkedDate,
      referenceCode: caseDraft.referenceCode,
      note: caseDraft.note,
    };
    const result = validateCaseDraft(payload, validStateIds);
    setCaseErrors(result.errors);
    if (!result.valid) {
      setCaseFeedback(null);
      announce('Please fix the highlighted validation errors before saving.');
      return;
    }

    const saved = saveCaseLog(payload);
    setPersisted((prev) => ({ ...prev, caseLogs: saved.caseLogs }));
    setCaseDraft((prev) => ({ ...prev, referenceCode: '', note: '' }));
    if (saved.wasRedacted) {
      setCaseFeedback({
        type: 'warning',
        title: 'Saved Locally with Automatic Redaction',
        message: `Sensitive items redacted before storage: ${saved.findings.join(', ')}.`,
      });
      announce('Note saved locally after automatic redaction.');
    } else {
      setCaseFeedback({
        type: 'success',
        title: 'Saved Locally',
        message: 'Your preparation note is stored only on this device.',
      });
      announce('Note saved locally.');
    }
  }

  function handleDeleteCaseLog(id) {
    const next = removeCaseLog(id);
    setPersisted(next);
    announce('Local note removed.');
  }

  function handleClearAll() {
    const empty = clearAllNavigatorData();
    setPersisted(empty);
    setCsvPreview('');
    setCaseFeedback({
      type: 'success',
      title: 'Local Data Cleared',
      message: copy.clearedMsg,
    });
    announce(copy.clearedMsg);
  }

  function handleCorrSubmit(event) {
    event.preventDefault();
    const result = validateCorrectionReport(corrDraft, validSourceIds);
    setCorrErrors(result.errors);
    if (!result.valid) {
      setCorrFeedback(null);
      announce('Please fix the highlighted fields in the correction report.');
      return;
    }

    const saved = saveCorrectionDraft(corrDraft);
    setPersisted((prev) => ({ ...prev, correctionDrafts: saved.correctionDrafts }));
    setCorrDraft((prev) => ({ ...prev, evidenceUrl: '', description: '' }));
    setCorrFeedback({
      type: 'success',
      title: 'Correction Draft Saved Locally',
      message: saved.wasRedacted
        ? `Saved after redacting: ${saved.findings.join(', ')}. Submit manually on GitHub for review.`
        : 'Copy this redacted draft into the repository issue tracker for official verification.',
    });
    announce('Correction draft saved locally.');
  }

  return (
    <div className="cfn-page">
      <a href="#cfn-main" className="cfn-skip-link">
        {copy.skipLink}
      </a>

      <div className="cfn-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badgeText}
          badgeType="warning"
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Coastal Fisher Registration & Welfare Navigator' },
          ]}
        >
          <div className="cfn-header-meta">
            <div className="cfn-lang-group" role="group" aria-label={copy.controls.languageLabel}>
              {SUPPORTED_LANGUAGES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`cfn-pill-btn${lang === item.id ? ' is-active' : ''}`}
                  aria-pressed={lang === item.id}
                  onClick={() => {
                    setLang(item.id);
                    announce(`Language changed to ${item.label}`);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <span className="cfn-meta-text">
              Reference clock (UTC): <strong>{referenceDate}</strong> · Live status: Not connected
            </span>
          </div>
        </StandardPageHeader>

        <div className="cfn-banner cfn-banner--info" role="note">
          <strong>{NON_GOVERNMENT_BOUNDARY.title}</strong>
          {NON_GOVERNMENT_BOUNDARY.body}
        </div>

        <div className="cfn-banner cfn-banner--danger" role="region" aria-label="Marine safety and emergency contacts">
          <strong>{EMERGENCY_CALLOUT.title}</strong>
          {EMERGENCY_CALLOUT.body}
          <div className="cfn-emergency-links">
            {EMERGENCY_CALLOUT.contacts.map((contact) => {
              const telHref = getSafeTelHref(contact.phone);
              return telHref ? (
                <a key={contact.phone} href={telHref} className="cfn-link">
                  {contact.label}: {contact.phone}
                </a>
              ) : null;
            })}
            {EMERGENCY_CALLOUT.officialLinks.map((link) => {
              const href = getSafeSourceHref(link.url);
              return href ? (
                <a
                  key={link.url}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cfn-link"
                >
                  {link.label}
                </a>
              ) : null;
            })}
          </div>
        </div>

        {isOffline && (
          <div className="cfn-banner cfn-banner--warning" role="status">
            <strong>{copy.offlineNoticeTitle}</strong>
            {copy.offlineNoticeBody}
          </div>
        )}

        <div className="cfn-sr-only" aria-live="polite" aria-atomic="true">
          {liveMessage}
        </div>

        <main id="cfn-main">
          {isLoading ? (
            <LoadingState
              title="Loading Coastal Fisher Navigator"
              message="Preparing verified jurisdiction references and checklists..."
            />
          ) : errorMessage ? (
            <ErrorState
              title="Unable to load navigator data"
              message={errorMessage}
              onRetry={handleRetry}
              retryCount={retryCount}
            />
          ) : (
            <>
              <section className="cfn-controls-card" aria-label="Jurisdiction and workflow selectors">
                <div className="cfn-controls-grid">
                  <div className="cfn-field">
                    <label htmlFor="cfn-state-select" className="cfn-label">
                      {copy.controls.stateLabel}
                    </label>
                    <select
                      id="cfn-state-select"
                      className="cfn-select"
                      value={stateId}
                      onChange={(e) => {
                        setStateId(e.target.value);
                        announce(`Selected jurisdiction updated.`);
                      }}
                    >
                      {STATE_PROFILES.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({item.type})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="cfn-field">
                    <label htmlFor="cfn-track-select" className="cfn-label">
                      {copy.controls.trackLabel}
                    </label>
                    <select
                      id="cfn-track-select"
                      className="cfn-select"
                      value={trackId}
                      onChange={(e) => setTrackId(e.target.value)}
                    >
                      {TRACK_CATALOG.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="cfn-field">
                    <label htmlFor="cfn-vessel-select" className="cfn-label">
                      {copy.controls.vesselLabel}
                    </label>
                    <select
                      id="cfn-vessel-select"
                      className="cfn-select"
                      value={vesselClass}
                      onChange={(e) => setVesselClass(e.target.value)}
                    >
                      {VESSEL_CLASS_PROFILES.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="cfn-field">
                    <label htmlFor="cfn-district-input" className="cfn-label">
                      {copy.controls.districtLabel}
                    </label>
                    <input
                      id="cfn-district-input"
                      type="text"
                      className="cfn-input"
                      maxLength={80}
                      placeholder={copy.controls.districtPlaceholder}
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                    />
                  </div>
                </div>
              </section>

              <div className="cfn-tablist" role="tablist" aria-label="Navigator sections">
                {TAB_ORDER.map((tabId, index) => (
                  <button
                    key={tabId}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`cfn-tab-${tabId}`}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tabId}
                    aria-controls={`cfn-panel-${tabId}`}
                    tabIndex={activeTab === tabId ? 0 : -1}
                    className={`cfn-tab${activeTab === tabId ? ' is-active' : ''}`}
                    onClick={() => {
                      setActiveTab(tabId);
                      announce(`Opened tab: ${copy.tabs[tabId]}`);
                    }}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {copy.tabs[tabId]}
                  </button>
                ))}
              </div>

              <div
                id={`cfn-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`cfn-tab-${activeTab}`}
                tabIndex={0}
              >
                {activeTab === 'route' && <RouteAndRulesPanel guide={guide} copy={copy} />}
                {activeTab === 'documents' && (
                  <DocumentChecklistPanel
                    guide={guide}
                    checkedDocIds={persisted.checkedDocIds}
                    onToggleDoc={handleToggleDoc}
                    onCopySummary={handleCopySummary}
                    onExportCsv={handleExportCsv}
                    printableSummary={printableSummary}
                    csvPreview={csvPreview}
                    copy={copy}
                  />
                )}
                {activeTab === 'welfare' && <WelfareAndBanPanel guide={guide} />}
                {activeTab === 'sources' && (
                  <SourcesAndQualityPanel
                    catalogHealth={catalogHealth}
                    filteredSources={filteredSources}
                    sourceQuery={sourceQuery}
                    onSourceQueryChange={setSourceQuery}
                    tierFilter={tierFilter}
                    onTierFilterChange={setTierFilter}
                    freshnessFilter={freshnessFilter}
                    onFreshnessFilterChange={setFreshnessFilter}
                    referenceDate={referenceDate}
                  />
                )}
                {activeTab === 'tracker' && (
                  <PrivateNotesPanel
                    draft={caseDraft}
                    errors={caseErrors}
                    feedback={caseFeedback}
                    caseLogs={persisted.caseLogs}
                    onChange={(field, value) =>
                      setCaseDraft((prev) => ({ ...prev, [field]: value }))
                    }
                    onSubmit={handleCaseSubmit}
                    onDelete={handleDeleteCaseLog}
                    onClearAll={handleClearAll}
                    copy={copy}
                  />
                )}
                {activeTab === 'correction' && (
                  <CorrectionReportPanel
                    draft={corrDraft}
                    errors={corrErrors}
                    feedback={corrFeedback}
                    correctionDrafts={persisted.correctionDrafts}
                    onChange={(field, value) =>
                      setCorrDraft((prev) => ({ ...prev, [field]: value }))
                    }
                    onSubmit={handleCorrSubmit}
                  />
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
