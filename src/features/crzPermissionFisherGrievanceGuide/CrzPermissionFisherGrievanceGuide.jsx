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
} from './catalog.js';
import {
  analyzeCatalogHealth,
  buildChecklistCsv,
  buildPrintableSummaryText,
  filterSources,
  resolveJurisdictionGuide,
} from './engine.js';
import {
  AuthorityGuidePanel,
  CorrectionReportPanel,
  DocumentsPanel,
  PrivateCaseTrackerPanel,
  SourcesAndQualityPanel,
  StagesAndEscalationPanel,
} from './GuidedPanels.jsx';
import { getSafeSourceHref, getSafeTelHref } from './privacy.js';
import {
  validateCaseDraft,
  validateCorrectionReport,
} from './schema.js';
import {
  clearAllGuideData,
  loadGuideState,
  removeCaseLog,
  saveCaseLog,
  saveCheckedDocIds,
  saveCorrectionDraft,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import './workspace.css';

const TAB_ORDER = ['guide', 'documents', 'stages', 'sources', 'tracker', 'correction'];

export default function CrzPermissionFisherGrievanceGuide({
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialLoading = false,
  initialError = '',
  initialOffline = false,
  initialTab = 'guide',
}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_ORDER.includes(initialTab) ? initialTab : 'guide'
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

  // Jurisdiction & decision-point selections
  const [stateId, setStateId] = useState('maharashtra');
  const [district, setDistrict] = useState('');
  const [trackId, setTrackId] = useState('permission_pathway');
  const [localBodyType, setLocalBodyType] = useState('gram_panchayat');
  const [urgencyLevel, setUrgencyLevel] = useState('routine');
  const [ruleVersionPreference, setRuleVersionPreference] = useState('auto_latest_verified');

  // Source directory filters
  const [sourceQuery, setSourceQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');

  // Local-only state
  const [persisted, setPersisted] = useState(() => loadGuideState());
  const [caseDraft, setCaseDraft] = useState({
    checkedDate: referenceDate,
    referenceCode: '',
    note: '',
    privacyAck: false,
  });
  const [caseErrors, setCaseErrors] = useState({});
  const [trackerFeedback, setTrackerFeedback] = useState('');
  const [copyStatus, setCopyStatus] = useState('');

  const [corrDraft, setCorrDraft] = useState({
    sourceId: '',
    issueType: 'outdated_rule',
    evidenceUrl: '',
    description: '',
  });
  const [corrErrors, setCorrErrors] = useState({});
  const [corrFeedback, setCorrFeedback] = useState('');

  const tabRefs = useRef({});

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => {
      setIsOffline(false);
      setLiveMessage('Connection restored. Official portal links can now be opened live.');
    };
    const handleOffline = () => {
      setIsOffline(true);
      setLiveMessage('Offline mode active. Local checklist and notes remain available.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const copy = UI_COPY[lang] || UI_COPY.en;

  const guide = useMemo(
    () =>
      resolveJurisdictionGuide({
        stateId,
        district,
        localBodyType,
        trackId,
        urgencyLevel,
        ruleVersionPreference,
        referenceDate,
      }),
    [stateId, district, localBodyType, trackId, urgencyLevel, ruleVersionPreference, referenceDate]
  );

  const catalogHealth = useMemo(
    () => analyzeCatalogHealth(OFFICIAL_SOURCES, undefined, referenceDate),
    [referenceDate]
  );

  const filteredSources = useMemo(
    () =>
      filterSources({
        sources: OFFICIAL_SOURCES,
        tierFilter,
        freshnessFilter,
        query: sourceQuery,
        referenceDate,
      }),
    [tierFilter, freshnessFilter, sourceQuery, referenceDate]
  );

  const summaryText = useMemo(
    () =>
      buildPrintableSummaryText({
        guide,
        draft: caseDraft,
        checkedDocIds: persisted.checkedDocIds,
      }),
    [guide, caseDraft, persisted.checkedDocIds]
  );

  function selectTab(nextTab, focusButton = false) {
    setActiveTab(nextTab);
    setLiveMessage(`Switched to ${copy.tabs[nextTab]}`);
    if (focusButton && tabRefs.current[nextTab]) {
      tabRefs.current[nextTab].focus();
    }
  }

  function handleTabKeyDown(event, index) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      selectTab(TAB_ORDER[(index + 1) % TAB_ORDER.length], true);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      selectTab(TAB_ORDER[(index - 1 + TAB_ORDER.length) % TAB_ORDER.length], true);
    } else if (event.key === 'Home') {
      event.preventDefault();
      selectTab(TAB_ORDER[0], true);
    } else if (event.key === 'End') {
      event.preventDefault();
      selectTab(TAB_ORDER[TAB_ORDER.length - 1], true);
    }
  }

  function handleToggleDoc(docId) {
    const exists = persisted.checkedDocIds.includes(docId);
    const nextIds = exists
      ? persisted.checkedDocIds.filter((id) => id !== docId)
      : [...persisted.checkedDocIds, docId];
    const next = saveCheckedDocIds(nextIds);
    setPersisted(next);
    setLiveMessage(exists ? 'Checklist item marked pending.' : 'Checklist item marked ready.');
  }

  function handleResetDocs() {
    const next = saveCheckedDocIds([]);
    setPersisted(next);
    setLiveMessage('Checklist marks reset.');
  }

  function handleDownloadCsv() {
    const csv = buildChecklistCsv({
      guide,
      checkedDocIds: persisted.checkedDocIds,
    });
    if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `crz-fisher-checklist-${guide.profile.id}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setLiveMessage('Formula-safe CSV checklist exported.');
  }

  function handleSaveCase(event) {
    event.preventDefault();
    const payload = {
      ...caseDraft,
      stateId,
      district,
      trackId,
      localBodyType,
    };
    const result = validateCaseDraft(payload);
    if (!result.valid) {
      setCaseErrors(result.fieldErrors);
      setTrackerFeedback('');
      setLiveMessage('Please fix the highlighted validation errors before saving.');
      return;
    }
    setCaseErrors({});
    const saved = saveCaseLog(payload);
    setPersisted((prev) => ({ ...prev, caseLogs: saved.caseLogs }));
    const parts = ['Saved privately in this browser (never sent to any government server).'];
    if (saved.wasRedacted) {
      parts.push(`Sensitive details redacted: ${saved.findings.join(', ')}.`);
    }
    if (saved.maskedReference) {
      parts.push(`Reference masked as ${saved.maskedReference}.`);
    }
    const msg = parts.join(' ');
    setTrackerFeedback(msg);
    setLiveMessage(msg);
    setCaseDraft((d) => ({ ...d, referenceCode: '', note: '', privacyAck: false }));
  }

  function handleRemoveCase(id) {
    const next = removeCaseLog(id);
    setPersisted(next);
    setLiveMessage('Local preparation note removed.');
  }

  function handleClearAll() {
    const empty = clearAllGuideData();
    setPersisted(empty);
    setTrackerFeedback('All local checklist marks, notes, and correction drafts cleared.');
    setLiveMessage('All local guide data cleared from this device.');
  }

  async function handleCopySummary() {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
        setCopyStatus('Redacted summary copied to clipboard.');
      } else {
        setCopyStatus('Clipboard unavailable — select and copy text from the box above.');
      }
    } catch {
      setCopyStatus('Copy blocked by browser permissions — copy manually from the box above.');
    }
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  function handleCorrectionSubmit(event) {
    event.preventDefault();
    const result = validateCorrectionReport(corrDraft);
    if (!result.valid) {
      setCorrErrors(result.fieldErrors);
      setCorrFeedback('');
      setLiveMessage('Please fix the highlighted correction form errors.');
      return;
    }
    setCorrErrors({});
    const saved = saveCorrectionDraft(corrDraft);
    setPersisted((prev) => ({ ...prev, correctionDrafts: saved.correctionDrafts }));
    const msg = saved.wasRedacted
      ? `Correction draft saved locally with sensitive values redacted (${saved.findings.join(', ')}). Share manually on the repository issue tracker.`
      : 'Correction draft saved locally. No data was transmitted automatically.';
    setCorrFeedback(msg);
    setLiveMessage(msg);
    setCorrDraft({
      sourceId: '',
      issueType: 'outdated_rule',
      evidenceUrl: '',
      description: '',
    });
  }

  function handleRetry() {
    setRetryCount((c) => c + 1);
    setErrorMessage('');
    setIsLoading(false);
    setLiveMessage('Reloaded local reference catalog.');
  }

  return (
    <div className="crzfg-page">
      <a className="crzfg-skip-link" href="#crzfg-workspace">
        {copy.skipLink}
      </a>

      <div className="crzfg-container">
        <div className="crzfg-sr-only" aria-live="polite" aria-atomic="true">
          {liveMessage}
        </div>

        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="accent"
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'CRZ & Fisher Grievance Guide' },
          ]}
        >
          <div className="crzfg-header-meta">
            <div className="crzfg-lang-group" role="group" aria-label="Language switcher">
              {SUPPORTED_LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  className={`crzfg-pill-btn${lang === l.id ? ' is-active' : ''}`}
                  aria-pressed={lang === l.id}
                  onClick={() => {
                    setLang(l.id);
                    setLiveMessage(`Language set to ${l.label}`);
                  }}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <span className="crzfg-muted">
              Catalog reference date: <strong>{referenceDate}</strong>
            </span>
          </div>
        </StandardPageHeader>

        <div className="crzfg-banner crzfg-banner--warning" role="note" aria-label={copy.boundaryLabel}>
          <strong>{NON_GOVERNMENT_BOUNDARY.headline}</strong>
          {NON_GOVERNMENT_BOUNDARY.body}
        </div>

        <div className="crzfg-banner crzfg-banner--danger" role="region" aria-label="Emergency safety redirect">
          <strong>{EMERGENCY_CALLOUT.title}</strong>
          {EMERGENCY_CALLOUT.body}
          <div className="crzfg-emergency-links">
            {EMERGENCY_CALLOUT.contacts.map((c) => {
              const tel = getSafeTelHref(c.number);
              return (
                <span key={c.number}>
                  {c.label}:{' '}
                  {tel ? (
                    <a className="crzfg-link" href={tel}>{c.number}</a>
                  ) : (
                    <strong>{c.number}</strong>
                  )}
                </span>
              );
            })}
            {EMERGENCY_CALLOUT.officialLinks.map((lnk) => {
              const href = getSafeSourceHref(lnk.url);
              return href ? (
                <a key={lnk.url} className="crzfg-link" href={href} target="_blank" rel="noopener noreferrer">
                  {lnk.label} (verified {lnk.lastVerifiedDate})
                </a>
              ) : null;
            })}
          </div>
        </div>

        {isOffline && (
          <div className="crzfg-banner crzfg-banner--warning" role="status" data-testid="offline-banner">
            <strong>Offline Mode</strong>
            {copy.offlineBanner}
          </div>
        )}

        <main id="crzfg-workspace">
          {isLoading ? (
            <LoadingState
              title="Loading coastal guidance catalog"
              message="Preparing verified CRZ and fisheries reference links..."
            />
          ) : errorMessage ? (
            <ErrorState
              title="Guidance catalog unavailable"
              message={errorMessage}
              errorCode="CATALOG_READ_ERROR"
              retryCount={retryCount}
              onRetry={handleRetry}
              fallbackContent={
                <p className="crzfg-muted">
                  While offline or recovering, you can still check{' '}
                  <a
                    className="crzfg-link"
                    href="https://parivesh.nic.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    PARIVESH (parivesh.nic.in)
                  </a>{' '}
                  directly when online.
                </p>
              }
            />
          ) : (
            <>
              <div className="crzfg-tablist" role="tablist" aria-label="CRZ and Fisher Guide Sections">
                {TAB_ORDER.map((tabId, idx) => (
                  <button
                    key={tabId}
                    ref={(el) => {
                      tabRefs.current[tabId] = el;
                    }}
                    id={`crzfg-tab-${tabId}`}
                    type="button"
                    role="tab"
                    className="crzfg-tab"
                    aria-selected={activeTab === tabId}
                    aria-controls={`crzfg-panel-${tabId}`}
                    tabIndex={activeTab === tabId ? 0 : -1}
                    onClick={() => selectTab(tabId)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {copy.tabs[tabId]}
                  </button>
                ))}
              </div>

              <div
                id={`crzfg-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`crzfg-tab-${activeTab}`}
                tabIndex={0}
              >
                {activeTab === 'guide' && (
                  <AuthorityGuidePanel
                    copy={copy}
                    guide={guide}
                    stateId={stateId}
                    setStateId={setStateId}
                    district={district}
                    setDistrict={setDistrict}
                    trackId={trackId}
                    setTrackId={setTrackId}
                    localBodyType={localBodyType}
                    setLocalBodyType={setLocalBodyType}
                    urgencyLevel={urgencyLevel}
                    setUrgencyLevel={setUrgencyLevel}
                    ruleVersionPreference={ruleVersionPreference}
                    setRuleVersionPreference={setRuleVersionPreference}
                  />
                )}

                {activeTab === 'documents' && (
                  <DocumentsPanel
                    guide={guide}
                    checkedDocIds={persisted.checkedDocIds}
                    onToggleDoc={handleToggleDoc}
                    onDownloadCsv={handleDownloadCsv}
                    onResetDocs={handleResetDocs}
                  />
                )}

                {activeTab === 'stages' && (
                  <StagesAndEscalationPanel copy={copy} guide={guide} />
                )}

                {activeTab === 'sources' && (
                  <SourcesAndQualityPanel
                    copy={copy}
                    catalogHealth={catalogHealth}
                    filteredSources={filteredSources}
                    tierFilter={tierFilter}
                    setTierFilter={setTierFilter}
                    freshnessFilter={freshnessFilter}
                    setFreshnessFilter={setFreshnessFilter}
                    sourceQuery={sourceQuery}
                    setSourceQuery={setSourceQuery}
                    onClearFilters={() => {
                      setSourceQuery('');
                      setTierFilter('all');
                      setFreshnessFilter('all');
                    }}
                  />
                )}

                {activeTab === 'tracker' && (
                  <PrivateCaseTrackerPanel
                    draft={caseDraft}
                    setDraft={setCaseDraft}
                    draftErrors={caseErrors}
                    caseLogs={persisted.caseLogs}
                    trackerFeedback={trackerFeedback}
                    summaryText={summaryText}
                    onSaveCase={handleSaveCase}
                    onRemoveCase={handleRemoveCase}
                    onClearAll={handleClearAll}
                    onCopySummary={handleCopySummary}
                    onPrint={handlePrint}
                    copyStatus={copyStatus}
                  />
                )}

                {activeTab === 'correction' && (
                  <CorrectionReportPanel
                    draft={corrDraft}
                    setDraft={setCorrDraft}
                    errors={corrErrors}
                    feedback={corrFeedback}
                    savedDrafts={persisted.correctionDrafts}
                    onSubmit={handleCorrectionSubmit}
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
