import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Download,
  ExternalLink,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel';
import { useOptionalAuth } from '../../context/AuthContext';
import { LanguageContext } from '../../context/LanguageContext';
import {
  DEFAULT_REFERENCE_DATE,
  FAILURE_CATEGORIES,
  JURISDICTION_LABELS,
  JURISDICTION_LEVELS,
  OFFICIAL_HELPLINES,
  SOURCE_RECORDS,
  SUPPORTED_LANGUAGES,
  TERMINOLOGY_GLOSSARY,
  UI_COPY,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_LABELS,
} from './catalog';
import {
  applyReviewDecision,
  buildPrintableExceptionSummary,
  canReviewPublicRecords,
  createUserTimelineEntry,
  evaluateCatalog,
  filterSourceRecords,
  getEscalationForCategory,
  separateByJurisdiction,
  splitEvidenceForCategory,
} from './engine';
import {
  PRIVACY_NOTICE,
  cleanText,
  detectSensitiveData,
  redactSensitiveText,
} from './privacy';
import { clearDraft, loadDraft, saveDraft } from './storage';
import './exceptionGuide.css';

const TAB_KEYS = ['failures', 'sources', 'evidence', 'summary', 'review'];

const STATUS_BADGE_CLASS = {
  verified: 'rpe-badge--verified',
  stale: 'rpe-badge--warn',
  superseded: 'rpe-badge--warn',
  conflicting: 'rpe-badge--danger',
  incomplete: 'rpe-badge--warn',
  unavailable: 'rpe-badge--danger',
};

function todayIso() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function downloadFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
}

function SourceCard({ record }) {
  const badgeClass = STATUS_BADGE_CLASS[record.effectiveStatus] || 'rpe-badge--warn';
  const statusLabel = VERIFICATION_STATUS_LABELS[record.effectiveStatus] || record.effectiveStatus;

  return (
    <article
      className={`rpe-card ${record.requiresReview ? 'rpe-card--flagged' : ''}`}
      data-testid={`rpe-source-${record.id}`}
    >
      <div className="rpe-badges">
        <span className={`rpe-badge ${badgeClass}`}>{statusLabel}</span>
        <span className="rpe-badge">{JURISDICTION_LABELS[record.jurisdiction]}</span>
        <span className="rpe-badge">v{record.version} (rev {record.revision ?? record.version})</span>
        {record.supersedesId && (
          <span className="rpe-badge rpe-badge--verified">Supersedes {record.supersedesId}</span>
        )}
        {record.supersededById && (
          <span className="rpe-badge rpe-badge--warn">Superseded by {record.supersededById}</span>
        )}
      </div>

      <h4>{record.title}</h4>

      <p>
        <strong>Official source statement:</strong> {record.officialStatement}
      </p>
      <p className="rpe-muted">
        <strong>General guidance (non-binding):</strong> {record.generalGuidance}
      </p>
      {record.limitations && (
        <p className="rpe-muted">
          <strong>Limitations:</strong> {record.limitations}
        </p>
      )}

      {record.requiresReview && (
        <div className="rpe-notice" role="note">
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <strong>Flagged for review</strong>
            <p>
              Flags: {record.flagReasons.join(', ')}. Do not rely on this entry alone — confirm
              directly with the issuing authority.
            </p>
          </div>
        </div>
      )}

      <dl className="rpe-meta">
        <div>
          <dt>Issuing authority</dt>
          <dd>{record.issuingAuthority}</dd>
        </div>
        <div>
          <dt>Jurisdiction / scope</dt>
          <dd>
            {JURISDICTION_LABELS[record.jurisdiction]} · {record.state}
          </dd>
        </div>
        <div>
          <dt>Publication / effective date</dt>
          <dd>
            {record.publicationDate || 'Not verified'} / {record.effectiveDate || 'Not verified'}
          </dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>
            {record.lastVerifiedAt || 'Missing'}
            {record.ageDays !== null ? ` (${record.ageDays}d ago)` : ''}
          </dd>
        </div>
        <div>
          <dt>Official URL</dt>
          <dd>
            {record.safeUrl ? (
              <a href={record.safeUrl} target="_blank" rel="noopener noreferrer">
                {record.safeUrl} <ExternalLink size={12} aria-hidden="true" /> (leaves Civic Help Setu)
              </a>
            ) : (
              <span>Unavailable or rejected URL</span>
            )}
          </dd>
        </div>
      </dl>

      {Array.isArray(record.amendmentHistory) && record.amendmentHistory.length > 0 && (
        <details className="rpe-details">
          <summary>Amendment &amp; verification history ({record.amendmentHistory.length})</summary>
          <ul className="rpe-history-list">
            {record.amendmentHistory.map((item, idx) => (
              <li key={`${record.id}-hist-${idx}`}>
                <strong>v{item.version}</strong> · {item.at} · {item.action} ({item.actor}): {item.note}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

export default function RationPortabilityExceptionGuide({
  storage: customStorage,
  initialTab = 'failures',
  initialCategoryId = FAILURE_CATEGORIES[0].id,
  initialLanguage,
  initialRecords = SOURCE_RECORDS,
  referenceDate = DEFAULT_REFERENCE_DATE,
  offlineOverride = null,
  initialStatus = 'ready',
  onRetry = null,
  actorOverride,
} = {}) {
  const langCtx = useContext(LanguageContext);
  const auth = useOptionalAuth();
  const actor = actorOverride !== undefined ? actorOverride : auth?.user || null;
  const isReviewer = canReviewPublicRecords(actor);

  const initialLang =
    initialLanguage && UI_COPY[initialLanguage]
      ? initialLanguage
      : langCtx?.language && UI_COPY[langCtx.language]
        ? langCtx.language
        : 'en';

  const [loadStatus, setLoadStatus] = useState(initialStatus);
  const [retryCount, setRetryCount] = useState(0);
  const [language, setLanguage] = useState(initialLang);
  const [plainLanguage, setPlainLanguage] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [activeTab, setActiveTab] = useState(TAB_KEYS.includes(initialTab) ? initialTab : 'failures');
  const [announcement, setAnnouncement] = useState('');

  const [isOfflineState, setIsOfflineState] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );
  const isOffline = typeof offlineOverride === 'boolean' ? offlineOverride : isOfflineState;

  const [records, setRecords] = useState(() => initialRecords);
  const [selectedCategoryId, setSelectedCategoryId] = useState(initialCategoryId);
  const [homeState, setHomeState] = useState('');
  const [destinationState, setDestinationState] = useState('');
  const [checkedEvidence, setCheckedEvidence] = useState({});
  const [evidenceNotes, setEvidenceNotes] = useState({});
  const [timeline, setTimeline] = useState([]);
  const [timelineText, setTimelineText] = useState('');
  const [timelineDate, setTimelineDate] = useState(() => todayIso());
  const [timelineWarning, setTimelineWarning] = useState('');

  const [consentGranted, setConsentGranted] = useState(false);
  const [draftStatus, setDraftStatus] = useState('');
  const [corruptNotice, setCorruptNotice] = useState('');

  // Source filters
  const [sourceQuery, setSourceQuery] = useState('');
  const [sourceJurisdiction, setSourceJurisdiction] = useState('all');
  const [sourceStatusFilter, setSourceStatusFilter] = useState('all');
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  // Reviewer controls
  const [reviewRecordId, setReviewRecordId] = useState(() => initialRecords[0]?.id || '');
  const [reviewDecisionStatus, setReviewDecisionStatus] = useState('verified');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewMessage, setReviewMessage] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof offlineOverride === 'boolean' || typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOfflineState(false);
    const handleOffline = () => setIsOfflineState(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [offlineOverride]);

  useEffect(() => {
    const loaded = loadDraft(customStorage);
    if (loaded.corrupt) {
      setCorruptNotice(loaded.error);
      return;
    }
    if (loaded.recovered && loaded.draft) {
      setConsentGranted(true);
      setSelectedCategoryId(loaded.draft.selectedCategoryId);
      setHomeState(loaded.draft.homeState);
      setDestinationState(loaded.draft.destinationState);
      setCheckedEvidence(loaded.draft.checkedEvidence);
      setEvidenceNotes(loaded.draft.evidenceNotes);
      setTimeline(loaded.draft.timeline);
      setDraftStatus('Recovered saved local draft from this browser.');
    }
  }, [customStorage]);

  const copy = UI_COPY[language] || UI_COPY.en;

  const catalogResult = useMemo(
    () => evaluateCatalog(records, referenceDate),
    [records, referenceDate]
  );

  const filteredSources = useMemo(
    () =>
      filterSourceRecords(catalogResult.records, {
        query: sourceQuery,
        jurisdiction: sourceJurisdiction,
        status: sourceStatusFilter,
        onlyFlagged: flaggedOnly,
      }),
    [catalogResult.records, sourceQuery, sourceJurisdiction, sourceStatusFilter, flaggedOnly]
  );

  const separatedSources = useMemo(
    () => separateByJurisdiction(filteredSources),
    [filteredSources]
  );

  const { category: selectedCategory, steps: escalationSteps } = useMemo(
    () => getEscalationForCategory(selectedCategoryId),
    [selectedCategoryId]
  );

  const { required: requiredEvidence, optional: optionalEvidence } = useMemo(
    () => splitEvidenceForCategory(selectedCategoryId),
    [selectedCategoryId]
  );

  const requiredDone = requiredEvidence.filter((item) => checkedEvidence[item.id]).length;
  const requiredProgress = requiredEvidence.length
    ? Math.round((requiredDone / requiredEvidence.length) * 100)
    : 0;

  const relatedSources = useMemo(() => {
    const idSet = new Set(selectedCategory.relatedSourceIds || []);
    return catalogResult.records.filter((r) => idSet.has(r.id));
  }, [catalogResult.records, selectedCategory]);

  const sensitiveInputsCheck = useMemo(
    () =>
      detectSensitiveData({
        homeState,
        destinationState,
        evidenceNotes,
        timelineText,
      }),
    [homeState, destinationState, evidenceNotes, timelineText]
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableExceptionSummary({
        category: selectedCategory,
        homeState,
        destinationState,
        evidenceNotes,
        checkedEvidence,
        timeline,
        escalationSteps,
        evaluatedSources: relatedSources,
        referenceDate,
      }),
    [
      selectedCategory,
      homeState,
      destinationState,
      evidenceNotes,
      checkedEvidence,
      timeline,
      escalationSteps,
      relatedSources,
      referenceDate,
    ]
  );

  function announce(msg) {
    setAnnouncement(msg);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;
    event.preventDefault();
    const nextTab = TAB_KEYS[nextIndex];
    setActiveTab(nextTab);
    tabRefs.current[nextIndex]?.focus();
    announce(`Switched to ${copy.tabs[nextTab]} tab.`);
  }

  function handleRetryLoad() {
    setRetryCount((c) => c + 1);
    if (typeof onRetry === 'function') {
      onRetry();
    }
    setLoadStatus('ready');
    announce('Guide reloaded from local verified snapshot.');
  }

  function handleResetFilters() {
    setSourceQuery('');
    setSourceJurisdiction('all');
    setSourceStatusFilter('all');
    setFlaggedOnly(false);
    announce('Source filters reset.');
  }

  function handleToggleConsent(nextChecked) {
    setConsentGranted(nextChecked);
    if (!nextChecked) {
      clearDraft(customStorage);
      setDraftStatus('Local storage consent withdrawn and saved draft cleared.');
      announce('Local draft cleared.');
    } else {
      setDraftStatus('Consent enabled. Click "Save draft locally" to store non-sensitive progress.');
    }
  }

  function handleSaveDraft() {
    const res = saveDraft(
      {
        consentGranted,
        selectedCategoryId,
        homeState,
        destinationState,
        evidenceNotes,
        checkedEvidence,
        timeline,
      },
      customStorage
    );
    if (!res.ok) {
      setDraftStatus(res.error);
      announce(res.error);
      return;
    }
    setCorruptNotice('');
    setDraftStatus('Non-sensitive draft saved locally in this browser.');
    announce('Draft saved locally.');
  }

  function handleClearDraft() {
    clearDraft(customStorage);
    setHomeState('');
    setDestinationState('');
    setCheckedEvidence({});
    setEvidenceNotes({});
    setTimeline([]);
    setTimelineText('');
    setCorruptNotice('');
    setDraftStatus('Draft and session entries cleared.');
    announce('Draft cleared.');
  }

  function handleRedactInputs() {
    setHomeState(redactSensitiveText(homeState, { max: 80, multiline: false }).text);
    setDestinationState(redactSensitiveText(destinationState, { max: 80, multiline: false }).text);
    setTimelineText(redactSensitiveText(timelineText, { max: 240, multiline: false }).text);
    const nextNotes = {};
    for (const [k, v] of Object.entries(evidenceNotes)) {
      nextNotes[k] = redactSensitiveText(v, { max: 240, multiline: false }).text;
    }
    setEvidenceNotes(nextNotes);
    announce('Detected sensitive values were redacted from fields.');
  }

  function handleAddTimeline(event) {
    event.preventDefault();
    setTimelineWarning('');
    const result = createUserTimelineEntry({
      text: timelineText,
      date: timelineDate,
      existingEntries: timeline,
    });
    if (!result.ok) {
      setTimelineWarning(result.error);
      return;
    }
    setTimeline(result.entries);
    setTimelineText('');
    if (result.entry.redacted) {
      setTimelineWarning(
        `Sensitive content (${result.entry.redactedCodes.join(', ')}) was automatically redacted before adding this user-entered note.`
      );
    }
    announce('User-entered chronology note added.');
  }

  function handleRemoveTimeline(id) {
    setTimeline((curr) => curr.filter((entry) => entry.id !== id));
    announce('Chronology entry removed.');
  }

  function handleCopySummary() {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      announce('Clipboard is unavailable; use Download TXT or Print.');
      setDraftStatus('Clipboard unavailable. Use Download TXT or Print instead.');
      return;
    }
    navigator.clipboard
      .writeText(printableSummary)
      .then(() => {
        setDraftStatus('Printable summary copied to clipboard.');
        announce('Summary copied.');
      })
      .catch(() => {
        setDraftStatus('Copy failed. Use Download TXT instead.');
      });
  }

  function handleDownloadTxt() {
    downloadFile('ration-portability-exception-summary.txt', printableSummary, 'text/plain;charset=utf-8');
    setDraftStatus('Text summary downloaded.');
  }

  function handleDownloadJson() {
    const payload = {
      schemaVersion: '1.0.0',
      catalogVersion: catalogResult.catalogVersion,
      generatedAt: referenceDate,
      disclaimer:
        'Independent preparation export. User-entered fields are NOT officially confirmed government status.',
      userEntered: {
        origin: 'user_entered',
        selectedCategoryId,
        homeState: redactSensitiveText(homeState, { max: 80, multiline: false }).text,
        destinationState: redactSensitiveText(destinationState, { max: 80, multiline: false }).text,
        checkedEvidence,
        evidenceNotes: Object.fromEntries(
          Object.entries(evidenceNotes).map(([k, v]) => [
            k,
            redactSensitiveText(v, { max: 240, multiline: false }).text,
          ])
        ),
        timeline,
      },
      officialSources: relatedSources.map((src) => ({
        id: src.id,
        version: src.version,
        jurisdiction: src.jurisdiction,
        issuingAuthority: src.issuingAuthority,
        effectiveStatus: src.effectiveStatus,
        lastVerifiedAt: src.lastVerifiedAt,
        sourceUrl: src.safeUrl,
        flagReasons: src.flagReasons,
      })),
    };
    downloadFile(
      'ration-portability-exception-summary.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    setDraftStatus('Sanitized JSON summary downloaded.');
  }

  function handleReviewSubmit(event) {
    event.preventDefault();
    const target = records.find((r) => r.id === reviewRecordId);
    const result = applyReviewDecision({
      records,
      recordId: reviewRecordId,
      expectedRevision: target?.revision ?? target?.version,
      decisionStatus: reviewDecisionStatus,
      reviewerNote: reviewNote,
      actor,
      reviewedAt: todayIso(),
    });
    if (!result.ok) {
      setReviewMessage(result.error);
      announce(result.error);
      return;
    }
    setRecords(result.records);
    setReviewNote('');
    setReviewMessage(
      `Updated ${result.record.id} to ${result.record.verificationStatus} (v${result.record.version}).`
    );
    announce(`Source ${result.record.id} updated.`);
  }

  if (loadStatus === 'loading') {
    return (
      <section className="rpe-root" aria-label={copy.title}>
        <LoadingState
          title="Loading portability exception guide"
          message="Checking bundled official source catalog and freshness flags..."
        />
      </section>
    );
  }

  if (loadStatus === 'error') {
    return (
      <section className="rpe-root" aria-label={copy.title}>
        <ErrorState
          title="Unable to load portability exception guide"
          message="Could not retrieve live metadata overlay. You can retry to load the bundled official snapshot."
          onRetry={handleRetryLoad}
          retryCount={retryCount}
        />
      </section>
    );
  }

  return (
    <section
      className={`rpe-root ${lowBandwidth ? 'rpe-root--low-bandwidth' : ''}`}
      aria-labelledby="rpe-heading"
      data-testid="ration-portability-exception-guide"
    >
      <div className="rpe-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      <header className="rpe-header">
        <div className="rpe-header-top">
          <span className="rpe-eyebrow">{copy.eyebrow}</span>
          <span
            className={`rpe-conn-badge ${isOffline ? 'rpe-conn-badge--offline' : 'rpe-conn-badge--online'}`}
            data-testid="rpe-network-badge"
          >
            {isOffline ? <WifiOff size={14} aria-hidden="true" /> : <Wifi size={14} aria-hidden="true" />}
            {isOffline ? 'Offline — using bundled snapshot' : 'Online — static verified baseline'}
          </span>
        </div>

        <h2 id="rpe-heading" className="rpe-title">
          {plainLanguage ? copy.plainTitle : copy.title}
        </h2>
        <p className="rpe-subtitle">{copy.subtitle}</p>

        <div className="rpe-controls rpe-no-print">
          <label className="rpe-field" htmlFor="rpe-language-select">
            Language
            <select
              id="rpe-language-select"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="rpe-btn rpe-btn--secondary"
            aria-pressed={plainLanguage}
            onClick={() => setPlainLanguage((curr) => !curr)}
          >
            {plainLanguage ? copy.plainLanguageOn : copy.plainLanguageOff}
          </button>

          <button
            type="button"
            className="rpe-btn rpe-btn--secondary"
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((curr) => !curr)}
          >
            {lowBandwidth ? copy.lowBandwidthOn : copy.lowBandwidthOff}
          </button>
        </div>
      </header>

      <div className="rpe-notice" role="note">
        <ShieldAlert size={18} aria-hidden="true" />
        <div>
          <strong>{copy.disclaimerTitle}</strong>
          <p>{copy.disclaimerBody}</p>
        </div>
      </div>

      <div className="rpe-notice rpe-notice--privacy" role="note">
        <ShieldCheck size={18} aria-hidden="true" />
        <div>
          <strong>Data minimization &amp; privacy</strong>
          <p>{PRIVACY_NOTICE}</p>
        </div>
      </div>

      {language !== 'en' && (
        <div className="rpe-notice" role="note">
          <AlertTriangle size={18} aria-hidden="true" />
          <p>{copy.englishSourceFallbackNote}</p>
        </div>
      )}

      {corruptNotice && (
        <div className="rpe-notice rpe-notice--danger" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <strong>Draft recovery notice</strong>
            <p>{corruptNotice}</p>
          </div>
        </div>
      )}

      <div
        className="rpe-tabs rpe-no-print"
        role="tablist"
        aria-label="Portability exception resolution sections"
      >
        {TAB_KEYS.map((key, index) => (
          <button
            key={key}
            id={`rpe-tab-${key}`}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            className="rpe-tab"
            aria-selected={activeTab === key}
            aria-controls={`rpe-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            onClick={() => setActiveTab(key)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {copy.tabs[key]}
          </button>
        ))}
      </div>

      {activeTab === 'failures' && (
        <div id="rpe-panel-failures" role="tabpanel" aria-labelledby="rpe-tab-failures" className="rpe-panel">
          <section className="rpe-card">
            <h3>1. Choose the portability failure category</h3>
            <p className="rpe-muted">
              Select the problem closest to what happened to see plain-language next steps and the escalation ladder.
            </p>
            <div className="rpe-category-grid">
              {FAILURE_CATEGORIES.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className={`rpe-category-btn ${selectedCategoryId === category.id ? 'is-active' : ''}`}
                  aria-pressed={selectedCategoryId === category.id}
                  onClick={() => {
                    setSelectedCategoryId(category.id);
                    announce(`Selected failure category: ${category.label}`);
                  }}
                >
                  <strong>{plainLanguage ? category.plainLabel : category.label}</strong>
                  <span className="rpe-muted">{category.typicalStage}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="rpe-card">
            <h3>{plainLanguage ? selectedCategory.plainLabel : selectedCategory.label}</h3>
            <p>
              <strong>What this usually means (general guidance):</strong>{' '}
              {plainLanguage ? selectedCategory.plainExplanation : selectedCategory.whatItUsuallyMeans}
            </p>
            <p className="rpe-muted">{selectedCategory.plainExplanation}</p>
            <h4>Immediate plain-language steps</h4>
            <ol>
              {selectedCategory.immediateSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>

          <section className="rpe-card">
            <h3>Fair Price Shop escalation ladder</h3>
            <p className="rpe-muted">
              National, State/UT, District, Municipal, and Agency steps are kept separate because offices and rules differ by jurisdiction.
            </p>
            <ol className="rpe-ladder">
              {escalationSteps.map((step, idx) => (
                <li key={step.id} className="rpe-ladder-step">
                  <span className="rpe-step-num" aria-hidden="true">
                    {idx + 1}
                  </span>
                  <div>
                    <div className="rpe-badges">
                      <span className="rpe-badge">{JURISDICTION_LABELS[step.jurisdiction]}</span>
                      <span className="rpe-badge">{step.role}</span>
                    </div>
                    <strong>{step.title}</strong>
                    <p>{step.action}</p>
                    <p className="rpe-muted">{step.contactNote}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="rpe-card">
            <h3>Plain-language terminology glossary</h3>
            <dl className="rpe-glossary">
              {TERMINOLOGY_GLOSSARY.map((item) => (
                <div key={item.term}>
                  <dt>{item.term}</dt>
                  <dd>{item.plainMeaning}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}

      {activeTab === 'sources' && (
        <div id="rpe-panel-sources" role="tabpanel" aria-labelledby="rpe-tab-sources" className="rpe-panel">
          <section className="rpe-card">
            <h3>Official helplines (verified vs unavailable)</h3>
            <p className="rpe-muted">
              Civic Help Setu never invents local phone numbers or live availability. Confirm active numbers on official portals before calling.
            </p>
            <div className="rpe-grid-2">
              {OFFICIAL_HELPLINES.map((hl) => (
                <article key={hl.id} className="rpe-card">
                  <div className="rpe-badges">
                    <span className={`rpe-badge ${STATUS_BADGE_CLASS[hl.verificationStatus] || 'rpe-badge--warn'}`}>
                      {VERIFICATION_STATUS_LABELS[hl.verificationStatus]}
                    </span>
                    <span className="rpe-badge">{JURISDICTION_LABELS[hl.jurisdiction]}</span>
                  </div>
                  <h4>
                    {hl.number} — {hl.label}
                  </h4>
                  <p className="rpe-muted">{hl.availabilityNote}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="rpe-card">
            <h3>Filter official source registry</h3>
            <div className="rpe-grid-3">
              <label className="rpe-field" htmlFor="rpe-source-search">
                Search sources
                <input
                  id="rpe-source-search"
                  type="text"
                  maxLength={120}
                  value={sourceQuery}
                  placeholder="Search ONORC, DGRO, Maharashtra..."
                  onChange={(event) => setSourceQuery(event.target.value)}
                />
              </label>

              <label className="rpe-field" htmlFor="rpe-source-jurisdiction">
                Jurisdiction level
                <select
                  id="rpe-source-jurisdiction"
                  value={sourceJurisdiction}
                  onChange={(event) => setSourceJurisdiction(event.target.value)}
                >
                  <option value="all">All jurisdictions</option>
                  {JURISDICTION_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {JURISDICTION_LABELS[level]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="rpe-field" htmlFor="rpe-source-status">
                Verification status
                <select
                  id="rpe-source-status"
                  value={sourceStatusFilter}
                  onChange={(event) => setSourceStatusFilter(event.target.value)}
                >
                  <option value="all">All statuses</option>
                  {VERIFICATION_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {VERIFICATION_STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="rpe-actions rpe-no-print" style={{ marginTop: 12 }}>
              <label className="rpe-check-label" htmlFor="rpe-flagged-only">
                <input
                  id="rpe-flagged-only"
                  type="checkbox"
                  checked={flaggedOnly}
                  onChange={(event) => setFlaggedOnly(event.target.checked)}
                />
                <span>Show flagged / stale / conflicting / unavailable records only</span>
              </label>
              <button type="button" className="rpe-btn rpe-btn--secondary" onClick={handleResetFilters}>
                <RefreshCw size={15} aria-hidden="true" /> Reset filters
              </button>
            </div>
          </section>

          {filteredSources.length === 0 ? (
            <EmptyState
              title="No matching source records"
              message="No official source records match your current search or filter settings."
              actionLabel="Reset filters"
              onAction={handleResetFilters}
            />
          ) : (
            JURISDICTION_LEVELS.map((level) => {
              const items = separatedSources[level] || [];
              if (items.length === 0) return null;
              return (
                <section
                  key={level}
                  className="rpe-jurisdiction-group"
                  data-testid={`rpe-jurisdiction-${level}`}
                >
                  <h3>
                    {JURISDICTION_LABELS[level]} ({items.length})
                  </h3>
                  {items.map((record) => (
                    <SourceCard key={record.id} record={record} />
                  ))}
                </section>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'evidence' && (
        <div id="rpe-panel-evidence" role="tabpanel" aria-labelledby="rpe-tab-evidence" className="rpe-panel">
          {!sensitiveInputsCheck.safe && (
            <div className="rpe-notice rpe-notice--danger" role="alert" data-testid="rpe-pii-alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <strong>Sensitive data detected — remove or redact before saving</strong>
                <p>Detected: {sensitiveInputsCheck.labels.join(', ')}.</p>
                <button
                  type="button"
                  className="rpe-btn rpe-btn--danger"
                  style={{ marginTop: 8 }}
                  onClick={handleRedactInputs}
                >
                  Redact sensitive values now
                </button>
              </div>
            </div>
          )}

          <section className="rpe-card">
            <div className="rpe-badges">
              <span className="rpe-badge rpe-badge--user">User-entered — NOT official case status</span>
            </div>
            <h3>Portability context &amp; draft recovery</h3>
            <div className="rpe-grid-2">
              <label className="rpe-field" htmlFor="rpe-home-state">
                Home (issuing) State / UT
                <input
                  id="rpe-home-state"
                  type="text"
                  maxLength={80}
                  value={homeState}
                  placeholder="Example: Bihar"
                  onChange={(event) => setHomeState(cleanText(event.target.value, { max: 80 }))}
                />
              </label>

              <label className="rpe-field" htmlFor="rpe-dest-state">
                Destination State / UT
                <input
                  id="rpe-dest-state"
                  type="text"
                  maxLength={80}
                  value={destinationState}
                  placeholder="Example: Maharashtra"
                  onChange={(event) => setDestinationState(cleanText(event.target.value, { max: 80 }))}
                />
              </label>
            </div>

            <div className="rpe-actions rpe-no-print" style={{ marginTop: 12 }}>
              <label className="rpe-check-label" htmlFor="rpe-consent-toggle">
                <input
                  id="rpe-consent-toggle"
                  type="checkbox"
                  checked={consentGranted}
                  onChange={(event) => handleToggleConsent(event.target.checked)}
                />
                <span>Allow saving non-sensitive draft in this browser</span>
              </label>
              <button
                type="button"
                className="rpe-btn"
                disabled={!consentGranted}
                onClick={handleSaveDraft}
              >
                Save draft locally
              </button>
              <button
                type="button"
                className="rpe-btn rpe-btn--secondary"
                onClick={handleClearDraft}
              >
                <Trash2 size={15} aria-hidden="true" /> Clear draft
              </button>
            </div>
            {draftStatus && (
              <p className="rpe-muted" role="status" style={{ marginTop: 8 }}>
                {draftStatus}
              </p>
            )}
          </section>

          <section className="rpe-card">
            <h3>
              Required evidence checklist ({requiredDone}/{requiredEvidence.length} · {requiredProgress}%)
            </h3>
            <div
              className="rpe-progress-track"
              role="progressbar"
              aria-label="Required evidence completion"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={requiredProgress}
            >
              <span className="rpe-progress-fill" style={{ width: `${requiredProgress}%` }} />
            </div>

            <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
              {requiredEvidence.map((item) => (
                <div key={item.id} className="rpe-check-row">
                  <label className="rpe-check-label" htmlFor={`rpe-chk-${item.id}`}>
                    <input
                      id={`rpe-chk-${item.id}`}
                      type="checkbox"
                      checked={Boolean(checkedEvidence[item.id])}
                      onChange={(event) =>
                        setCheckedEvidence((curr) => ({ ...curr, [item.id]: event.target.checked }))
                      }
                    />
                    <span>
                      {item.label} <span className="rpe-badge rpe-badge--danger">Required</span>
                    </span>
                  </label>
                  <p className="rpe-muted">{item.plainHint} ({item.doNotStore})</p>
                  <label className="rpe-field" htmlFor={`rpe-note-${item.id}`}>
                    Your non-sensitive note
                    <input
                      id={`rpe-note-${item.id}`}
                      type="text"
                      maxLength={240}
                      value={evidenceNotes[item.id] || ''}
                      placeholder={item.examplePlaceholder}
                      onChange={(event) =>
                        setEvidenceNotes((curr) => ({ ...curr, [item.id]: event.target.value }))
                      }
                    />
                  </label>
                </div>
              ))}
            </div>
          </section>

          <section className="rpe-card">
            <h3>Optional supporting evidence ({optionalEvidence.length})</h3>
            <p className="rpe-muted">No identity document uploads are requested here. Keep notes brief and non-sensitive.</p>
            <div style={{ display: 'grid', gap: 10 }}>
              {optionalEvidence.map((item) => (
                <div key={item.id} className="rpe-check-row">
                  <label className="rpe-check-label" htmlFor={`rpe-chk-${item.id}`}>
                    <input
                      id={`rpe-chk-${item.id}`}
                      type="checkbox"
                      checked={Boolean(checkedEvidence[item.id])}
                      onChange={(event) =>
                        setCheckedEvidence((curr) => ({ ...curr, [item.id]: event.target.checked }))
                      }
                    />
                    <span>
                      {item.label} <span className="rpe-badge">Optional</span>
                    </span>
                  </label>
                  <p className="rpe-muted">{item.plainHint} ({item.doNotStore})</p>
                  <label className="rpe-field" htmlFor={`rpe-note-${item.id}`}>
                    Your optional note
                    <input
                      id={`rpe-note-${item.id}`}
                      type="text"
                      maxLength={240}
                      value={evidenceNotes[item.id] || ''}
                      placeholder={item.examplePlaceholder}
                      onChange={(event) =>
                        setEvidenceNotes((curr) => ({ ...curr, [item.id]: event.target.value }))
                      }
                    />
                  </label>
                </div>
              ))}
            </div>
          </section>

          <section className="rpe-card">
            <div className="rpe-badges">
              <span className="rpe-badge rpe-badge--user">User-entered chronology — NOT official status</span>
            </div>
            <h3>Evidence chronology log</h3>
            <form onSubmit={handleAddTimeline} style={{ display: 'grid', gap: 10 }}>
              <div className="rpe-grid-2">
                <label className="rpe-field" htmlFor="rpe-timeline-date">
                  Visit / event date
                  <input
                    id="rpe-timeline-date"
                    type="date"
                    value={timelineDate}
                    onChange={(event) => setTimelineDate(event.target.value)}
                  />
                </label>
                <label className="rpe-field" htmlFor="rpe-timeline-text">
                  Short factual note (sensitive values auto-redacted)
                  <input
                    id="rpe-timeline-text"
                    type="text"
                    maxLength={240}
                    value={timelineText}
                    placeholder="Example: Second visit; ePoS displayed timeout error"
                    onChange={(event) => setTimelineText(event.target.value)}
                  />
                </label>
              </div>
              <div className="rpe-actions">
                <button type="submit" className="rpe-btn">
                  Add user-entered note
                </button>
              </div>
            </form>

            {timelineWarning && (
              <p className="rpe-notice" role="alert">
                {timelineWarning}
              </p>
            )}

            <div style={{ display: 'grid', gap: 8, marginTop: 12 }} aria-live="polite">
              {timeline.length === 0 ? (
                <p className="rpe-muted">No chronology entries added yet.</p>
              ) : (
                timeline.map((entry) => (
                  <article key={entry.id} className="rpe-timeline-item">
                    <div>
                      <span className="rpe-badge rpe-badge--user">{entry.label}</span>
                      <p>
                        <strong>{entry.date}:</strong> {entry.text}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="rpe-btn rpe-btn--secondary rpe-no-print"
                      onClick={() => handleRemoveTimeline(entry.id)}
                    >
                      Remove
                    </button>
                  </article>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'summary' && (
        <div id="rpe-panel-summary" role="tabpanel" aria-labelledby="rpe-tab-summary" className="rpe-panel">
          <section className="rpe-card">
            <h3>Printable preparation summary</h3>
            <p className="rpe-muted">
              Verified official sources, flagged/unverified sources, and your user-entered notes are strictly separated below.
              This summary is NOT an official application or confirmation.
            </p>
            <div className="rpe-actions rpe-no-print" style={{ marginBottom: 12 }}>
              <button type="button" className="rpe-btn" onClick={() => window.print()}>
                <Printer size={15} aria-hidden="true" /> Print summary
              </button>
              <button type="button" className="rpe-btn rpe-btn--secondary" onClick={handleCopySummary}>
                <Copy size={15} aria-hidden="true" /> Copy summary
              </button>
              <button type="button" className="rpe-btn rpe-btn--secondary" onClick={handleDownloadTxt}>
                <Download size={15} aria-hidden="true" /> Download TXT
              </button>
              <button type="button" className="rpe-btn rpe-btn--secondary" onClick={handleDownloadJson}>
                <Download size={15} aria-hidden="true" /> Download JSON
              </button>
            </div>
            <pre className="rpe-pre" data-testid="rpe-printable-summary">
              {printableSummary}
            </pre>
          </section>
        </div>
      )}

      {activeTab === 'review' && (
        <div id="rpe-panel-review" role="tabpanel" aria-labelledby="rpe-tab-review" className="rpe-panel">
          <section className="rpe-card">
            <h3>Public record quality &amp; duplicate audit</h3>
            <div className="rpe-grid-3">
              <div className="rpe-stat">
                <strong>{catalogResult.summary.total}</strong>
                <span>Total source records</span>
              </div>
              <div className="rpe-stat">
                <strong>{catalogResult.summary.verified}</strong>
                <span>Currently verified &amp; fresh</span>
              </div>
              <div className="rpe-stat">
                <strong>{catalogResult.summary.flagged}</strong>
                <span>Flagged for review</span>
              </div>
              <div className="rpe-stat">
                <strong>{catalogResult.summary.stale}</strong>
                <span>Stale (&gt; window)</span>
              </div>
              <div className="rpe-stat">
                <strong>{catalogResult.summary.conflicting}</strong>
                <span>Conflicting</span>
              </div>
              <div className="rpe-stat">
                <strong>{catalogResult.summary.unavailable}</strong>
                <span>Unavailable</span>
              </div>
            </div>
            <p className="rpe-muted" style={{ marginTop: 10 }}>
              Duplicate check:{' '}
              {catalogResult.duplicates.hasDuplicates
                ? `${catalogResult.duplicates.duplicateIds.length} duplicate ID(s), ${catalogResult.duplicates.duplicateFingerprints.length} fingerprint match(es) detected.`
                : 'No duplicate IDs or metadata fingerprints detected.'}
            </p>
          </section>

          <section className="rpe-card">
            <h3>Maintainer review &amp; auditable change history</h3>
            {!isReviewer ? (
              <div className="rpe-notice" role="status" data-testid="rpe-review-restricted">
                <ShieldAlert size={18} aria-hidden="true" />
                <div>
                  <strong>Maintainer review restricted</strong>
                  <p>
                    Only authenticated administrators verified via server <code>publicMetadata.role</code>{' '}
                    may update verification statuses or record maintainer review notes. Viewing
                    amendment histories remains open for public transparency.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit} style={{ display: 'grid', gap: 10 }}>
                <div className="rpe-grid-2">
                  <label className="rpe-field" htmlFor="rpe-review-record">
                    Source record
                    <select
                      id="rpe-review-record"
                      value={reviewRecordId}
                      onChange={(event) => setReviewRecordId(event.target.value)}
                    >
                      {records.map((rec) => (
                        <option key={rec.id} value={rec.id}>
                          {rec.id} — {rec.title} (rev {rec.revision ?? rec.version})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="rpe-field" htmlFor="rpe-review-status">
                    New verification status
                    <select
                      id="rpe-review-status"
                      value={reviewDecisionStatus}
                      onChange={(event) => setReviewDecisionStatus(event.target.value)}
                    >
                      {VERIFICATION_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {VERIFICATION_STATUS_LABELS[status]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="rpe-field" htmlFor="rpe-review-note">
                  Reviewer note (required, 5–400 chars; PII auto-redacted)
                  <textarea
                    id="rpe-review-note"
                    maxLength={400}
                    value={reviewNote}
                    onChange={(event) => setReviewNote(event.target.value)}
                    placeholder="Record what official notice or portal was checked."
                  />
                </label>
                <div className="rpe-actions">
                  <button type="submit" className="rpe-btn">
                    Record review decision
                  </button>
                </div>
              </form>
            )}
            {reviewMessage && (
              <p className="rpe-notice rpe-notice--ok" role="status">
                {reviewMessage}
              </p>
            )}
          </section>

          <section className="rpe-card">
            <h3>Public audit log ({catalogResult.records.length} records)</h3>
            {catalogResult.records.map((rec) => (
              <details key={rec.id} className="rpe-details">
                <summary>
                  {rec.id} · v{rec.version} · {VERIFICATION_STATUS_LABELS[rec.effectiveStatus]} (
                  {(rec.amendmentHistory || []).length} entries)
                </summary>
                <ul className="rpe-history-list">
                  {(rec.amendmentHistory || []).map((entry, idx) => (
                    <li key={`${rec.id}-audit-${idx}`}>
                      <strong>v{entry.version}</strong> · {entry.at} · {entry.action} ({entry.actor}):{' '}
                      {entry.note}
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </section>
        </div>
      )}
    </section>
  );
}
