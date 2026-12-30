import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  Globe,
  History,
  Info,
  Printer,
  Recycle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader';
import SourceCard from '../../components/SourceCard';
import { getCurrentActor } from '../../services/accessControl';
import {
  AUTHORIZATION_CATALOG,
  DEVICE_CATEGORIES,
  DIRECTORY_DATA_VERSION,
  GLOSSARY_TERMS,
  HANDLER_TYPES,
  JOURNEY_STEPS,
  JURISDICTION_LEVELS,
  MESSAGES,
  OFFICIAL_ESCALATION_LINKS,
  REVIEW_FLAG_REASONS,
} from './catalog.js';
import {
  buildAuthorizationDirectory,
  buildEvidenceEntry,
  buildPrintableSummary,
  checkDirectoryPermission,
  filterDirectoryRecords,
  flagRecordForReview,
  getPlainNextStep,
  reviewAuthorizationRecord,
} from './directoryEngine.js';
import { clearDraft, createEmptyDraft, loadDraft, saveDraft } from './storage.js';
import './directory.css';

const HANDLER_LABELS = Object.fromEntries(HANDLER_TYPES.map((h) => [h.id, h.label]));
const JURISDICTION_LABELS = Object.fromEntries(JURISDICTION_LEVELS.map((j) => [j.id, j.label]));
const CATEGORY_LABELS = Object.fromEntries(DEVICE_CATEGORIES.map((c) => [c.id, c.label]));

const STATUS_META = {
  verified: { label: 'Verified official snapshot', tone: 'verified' },
  stale: { label: 'Stale (>180 days) · recheck', tone: 'warn' },
  expired: { label: 'Listed period elapsed', tone: 'danger' },
  incomplete: { label: 'Incomplete metadata', tone: 'warn' },
  unverified: { label: 'Unverified · no evidence', tone: 'danger' },
  conflicting: { label: 'Conflicting sources · review', tone: 'danger' },
  superseded: { label: 'Superseded version', tone: 'neutral' },
  unavailable: { label: 'Live details unavailable', tone: 'neutral' },
};

function downloadSummaryText(text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'ewaste-handover-summary.txt';
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function EwasteAuthorizationDirectoryPage({
  entries = AUTHORIZATION_CATALOG,
  referenceDate,
  actorOverride,
  simulateLoading = false,
  simulateError = '',
}) {
  const [openedAt] = useState(() => referenceDate || new Date());
  const [lang, setLang] = useState('en');
  const copy = MESSAGES[lang] || MESSAGES.en;

  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' ? !navigator.onLine : false,
  );
  const [loading, setLoading] = useState(simulateLoading);
  const [loadError, setLoadError] = useState(simulateError);

  const [rawRecords, setRawRecords] = useState(() => (Array.isArray(entries) ? entries : AUTHORIZATION_CATALOG));
  const [jurisdictionTab, setJurisdictionTab] = useState('all');
  const [query, setQuery] = useState('');
  const [handlerFilter, setHandlerFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const [selectedRecordId, setSelectedRecordId] = useState('');
  const [draftState, setDraftState] = useState(() => {
    const loaded = loadDraft();
    return loaded.draft;
  });
  const [draftStatus, setDraftStatus] = useState('');
  const [evidenceErrors, setEvidenceErrors] = useState([]);

  const [flagRecordId, setFlagRecordId] = useState('');
  const [flagReason, setFlagReason] = useState(REVIEW_FLAG_REASONS[0].id);
  const [flagNote, setFlagNote] = useState('');
  const [flagFeedback, setFlagFeedback] = useState('');

  const [reviewerNote, setReviewerNote] = useState('');
  const [reviewerStatus, setReviewerStatus] = useState('verified');
  const [reviewerFeedback, setReviewerFeedback] = useState('');

  const flagSelectRef = useRef(null);
  const evidenceNameRef = useRef(null);

  const actor = actorOverride !== undefined ? actorOverride : getCurrentActor();
  const canReview = checkDirectoryPermission('ewasteDirectory.review', actor) === 'ok';

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleNetwork = () => setIsOffline(!navigator.onLine);
    window.addEventListener('online', handleNetwork);
    window.addEventListener('offline', handleNetwork);
    return () => {
      window.removeEventListener('online', handleNetwork);
      window.removeEventListener('offline', handleNetwork);
    };
  }, []);

  const directory = useMemo(
    () => buildAuthorizationDirectory(rawRecords, openedAt),
    [rawRecords, openedAt],
  );

  const filteredRecords = useMemo(
    () =>
      filterDirectoryRecords(directory.records, {
        jurisdiction: jurisdictionTab,
        query,
        handlerType: handlerFilter,
        category: categoryFilter,
        status: statusFilter,
        verifiedOnly,
      }),
    [directory.records, jurisdictionTab, query, handlerFilter, categoryFilter, statusFilter, verifiedOnly],
  );

  const officialRecords = filteredRecords.filter((r) => r.contentKind === 'official_source');
  const guidanceRecords = filteredRecords.filter((r) => r.contentKind !== 'official_source');

  const selectedRecord =
    directory.records.find((r) => r.id === selectedRecordId) || directory.records[0] || null;

  const progressPct = JOURNEY_STEPS.length
    ? Math.round((draftState.completedSteps.length / JOURNEY_STEPS.length) * 100)
    : 0;

  const persistDraft = (nextDraft, message = '') => {
    setDraftState(nextDraft);
    const saved = saveDraft(nextDraft);
    if (!saved.ok) {
      setDraftStatus(saved.error || 'Could not persist draft locally.');
    } else if (message) {
      setDraftStatus(message);
    }
  };

  const toggleStep = (stepId) => {
    const exists = draftState.completedSteps.includes(stepId);
    const completedSteps = exists
      ? draftState.completedSteps.filter((s) => s !== stepId)
      : [...draftState.completedSteps, stepId];
    persistDraft({ ...draftState, completedSteps }, copy.saveDraft);
  };

  const updateFormField = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    const next = { ...draftState, form: { ...draftState.form, [field]: value } };
    setDraftState(next);
    setEvidenceErrors([]);
  };

  const handleSaveDraftClick = () => {
    persistDraft(draftState, copy.saveDraft);
  };

  const handleRecoverDraft = () => {
    const loaded = loadDraft();
    if (!loaded.ok) {
      setDraftStatus(loaded.error || 'Could not read saved draft.');
      return;
    }
    setDraftState(loaded.draft);
    setDraftStatus(loaded.recovered ? copy.draftRecovered : 'No previously saved draft was found.');
  };

  const handleClearDraft = () => {
    clearDraft();
    setDraftState(createEmptyDraft());
    setEvidenceErrors([]);
    setDraftStatus(copy.draftCleared);
  };

  const handleAddEvidence = (event) => {
    event.preventDefault();
    const result = buildEvidenceEntry(draftState.form, openedAt);
    if (!result.ok) {
      setEvidenceErrors(result.errors);
      return;
    }
    setEvidenceErrors([]);
    const nextDraft = {
      ...draftState,
      chronology: [result.entry, ...draftState.chronology],
      form: {
        ...createEmptyDraft().form,
        jurisdictionLevel: draftState.form.jurisdictionLevel,
      },
    };
    persistDraft(nextDraft, 'Added user-entered handover note (not officially confirmed).');
  };

  const handleUseForEvidence = (record) => {
    setSelectedRecordId(record.id);
    setDraftState((prev) => ({
      ...prev,
      form: {
        ...prev.form,
        channelName: record.name,
        jurisdictionLevel: record.jurisdictionLevel,
      },
    }));
    evidenceNameRef.current?.focus();
  };

  const handleStartFlag = (record) => {
    setFlagRecordId(record.id);
    setFlagFeedback('');
    flagSelectRef.current?.focus();
  };

  const handleSubmitFlag = (event) => {
    event.preventDefault();
    const target = directory.records.find((r) => r.id === flagRecordId) || selectedRecord;
    if (!target) return;
    try {
      const flag = flagRecordForReview(
        target,
        { reason: flagReason, note: flagNote },
        { actor: actor || { id: 'local-citizen', role: 'citizen' }, referenceDate: openedAt },
      );
      persistDraft(
        { ...draftState, reviewFlags: [flag, ...draftState.reviewFlags] },
        'Review flag saved locally on this device (no official status changed).',
      );
      setFlagFeedback('Flag recorded as pending review (local draft only).');
      setFlagNote('');
    } catch (err) {
      setFlagFeedback(err.message || 'Could not record flag.');
    }
  };

  const handleReviewerSubmit = (event) => {
    event.preventDefault();
    if (!selectedRecord) return;
    try {
      const updated = reviewAuthorizationRecord(
        selectedRecord,
        { verificationStatus: reviewerStatus, note: reviewerNote, markVerifiedToday: true },
        { actor, referenceDate: openedAt },
      );
      setRawRecords((prev) => prev.map((r) => (r.id === selectedRecord.id ? updated : r)));
      setReviewerNote('');
      setReviewerFeedback('Reviewer note and audit history entry recorded.');
    } catch (err) {
      setReviewerFeedback(err.message || 'Permission denied or invalid reviewer note.');
    }
  };

  const handleRetry = () => {
    setLoading(true);
    setLoadError('');
    setRawRecords(Array.isArray(entries) ? entries : AUTHORIZATION_CATALOG);
    window.setTimeout(() => setLoading(false), 120);
  };

  const handleExportSummary = () => {
    const text = buildPrintableSummary({
      selectedRecord,
      evidenceChronology: draftState.chronology,
      completedSteps: draftState.completedSteps,
      generatedOn: openedAt,
    });
    downloadSummaryText(text);
    setDraftStatus('Summary text download requested.');
  };

  const handleResetFilters = () => {
    setJurisdictionTab('all');
    setQuery('');
    setHandlerFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
    setVerifiedOnly(false);
  };

  const renderRecordCard = (record) => {
    const meta = STATUS_META[record.effectiveStatus] || STATUS_META.unverified;
    const isFlagged = !record.isVerifiedOfficial || record.isDuplicate;
    return (
      <article
        key={record.id}
        className={`ewdir-card ${isFlagged ? 'ewdir-card--flagged' : ''}`}
        aria-label={`${record.name}, ${JURISDICTION_LABELS[record.jurisdictionLevel] || record.jurisdictionLevel}`}
      >
        <div className="ewdir-card-head">
          <h4>{record.name}</h4>
          <div className="ewdir-badges">
            <span className="ewdir-badge ewdir-badge--neutral">
              {JURISDICTION_LABELS[record.jurisdictionLevel] || record.jurisdictionLevel}
            </span>
            <span className={`ewdir-badge ewdir-badge--${meta.tone}`}>
              {record.isVerifiedOfficial ? (
                <CheckCircle2 size={13} aria-hidden="true" />
              ) : (
                <AlertTriangle size={13} aria-hidden="true" />
              )}
              {meta.label}
            </span>
            {record.isDuplicate && (
              <span className="ewdir-badge ewdir-badge--danger">
                {record.duplicateReasons.includes('collection_point_address')
                  ? 'Possible duplicate collection point'
                  : 'Possible duplicate listing'}
              </span>
            )}
          </div>
        </div>

        <dl className="ewdir-meta">
          <dt>Issuing authority</dt>
          <dd>{record.issuingAuthority}</dd>

          <dt>Handler type</dt>
          <dd>{HANDLER_LABELS[record.handlerType] || record.handlerType}</dd>

          <dt>Jurisdiction</dt>
          <dd>
            {record.jurisdictionLabel} ({record.jurisdictionCode})
          </dd>

          {record.collectionPoint?.address && (
            <>
              <dt>Collection point in source</dt>
              <dd>
                {record.collectionPoint.address}
                {record.collectionPoint.locality ? ` · ${record.collectionPoint.locality}` : ''}
              </dd>
            </>
          )}

          <dt>Source type</dt>
          <dd>
            {record.contentKind === 'official_source' ? 'Official source link' : 'General guidance / unverified'}
          </dd>

          <dt>Source URL</dt>
          <dd>
            {record.sourceUrl ? (
              <a href={record.sourceUrl} target="_blank" rel="noopener noreferrer">
                {record.sourceName}
              </a>
            ) : (
              <span>{record.sourceName} (no official link)</span>
            )}
          </dd>

          <dt>Publication / effective</dt>
          <dd>
            {record.publicationDate || 'Not published'} / {record.effectiveDate || 'Not published'}
          </dd>

          <dt>Valid until</dt>
          <dd>{record.freshnessInfo.formattedValidUntil}</dd>

          <dt>Last verified</dt>
          <dd>
            {record.freshnessInfo.formattedLastVerified} ({record.freshnessInfo.freshness})
          </dd>

          {record.acceptedCategories.length > 0 && (
            <>
              <dt>Categories</dt>
              <dd>
                {record.acceptedCategories.map((cat) => CATEGORY_LABELS[cat] || cat).join(', ')}
              </dd>
            </>
          )}
        </dl>

        {record.accessNote && <p className="ewdir-lead" style={{ marginBottom: 0 }}>{record.accessNote}</p>}

        <div className="ewdir-next-step">
          <strong>Next step:</strong> {getPlainNextStep(record)}
        </div>

        <details className="ewdir-details">
          <summary>
            <History size={14} aria-hidden="true" style={{ marginRight: '0.35rem' }} />
            Version v{record.version}, amendments ({record.versionHistory.length}), notes ({record.reviewerNotes.length})
          </summary>
          {record.versionHistory.length > 0 && (
            <div>
              <strong>Prior / superseded versions:</strong>
              <ul className="ewdir-history-list">
                {record.versionHistory.map((v) => (
                  <li key={`${record.id}-v${v.version}`}>
                    v{v.version} ({v.status}) — {v.summary}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {record.reviewerNotes.length > 0 && (
            <div style={{ marginTop: '0.5rem' }}>
              <strong>Reviewer notes:</strong>
              <ul className="ewdir-history-list">
                {record.reviewerNotes.map((n) => (
                  <li key={n.id}>
                    [{n.at}] {n.by}: {n.note}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {record.changeHistory.length > 0 && (
            <div style={{ marginTop: '0.5rem' }}>
              <strong>Auditable change history:</strong>
              <ul className="ewdir-history-list">
                {record.changeHistory.map((c, idx) => (
                  <li key={`${record.id}-ch-${idx}`}>
                    [{c.at}] v{c.version} · {c.action} by {c.by}: {c.summary}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </details>

        <div className="ewdir-actions ewdir-no-print">
          <button
            type="button"
            className="ewdir-btn ewdir-btn--secondary"
            onClick={() => handleUseForEvidence(record)}
          >
            Log handover note
          </button>
          <button
            type="button"
            className="ewdir-btn ewdir-btn--secondary"
            onClick={() => handleStartFlag(record)}
          >
            Flag for review
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="ewdir-page" lang={lang}>
      <div className="ewdir-wrap">
        <div className="ewdir-toolbar ewdir-no-print">
          <button
            type="button"
            className="ewdir-btn ewdir-btn--secondary"
            lang={lang === 'en' ? 'hi' : 'en'}
            onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
          >
            <Globe size={16} aria-hidden="true" />
            {copy.languageButton}
          </button>
          <button
            type="button"
            className="ewdir-btn ewdir-btn--secondary"
            onClick={() => window.print()}
          >
            <Printer size={16} aria-hidden="true" />
            {copy.printLabel}
          </button>
          <button
            type="button"
            className="ewdir-btn ewdir-btn--secondary"
            onClick={handleExportSummary}
          >
            <Download size={16} aria-hidden="true" />
            {copy.exportLabel}
          </button>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary, #475569)' }}>
            Snapshot: {DIRECTORY_DATA_VERSION}
          </span>
        </div>

        <StandardPageHeader
          eyebrow={copy.eyebrow}
          eyebrowIcon={<Recycle size={16} />}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          title={copy.title}
          subtitle={copy.subtitle}
        />

        <section className="ewdir-banner ewdir-banner--info" aria-label={copy.disclaimerTitle}>
          <ShieldCheck size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
          <div>
            <strong>{copy.disclaimerTitle}</strong>
            <p>{copy.disclaimerBody}</p>
          </div>
        </section>

        <section className="ewdir-banner ewdir-banner--info" aria-labelledby="ewdir-channel-guidance-heading">
          <Info size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
          <div>
            <strong id="ewdir-channel-guidance-heading">Choosing a channel</strong>
            <p>
              Households can start with the product brand’s official take-back page, then confirm the
              item, condition, and local pickup or drop-off details. Institutions acting as bulk
              consumers should hand e-waste only to a registered producer, refurbisher, or recycler;
              confirm the receiving site and accepted items, and retain its written acknowledgement.
              This directory’s personal handover note is not that acknowledgement.
            </p>
          </div>
        </section>

        {isOffline && (
          <div className="ewdir-banner ewdir-banner--warning" role="status">
            <WifiOff size={20} aria-hidden="true" style={{ flexShrink: 0 }} />
            <div>
              <strong>Offline / Low-bandwidth mode</strong>
              <p>{copy.offlineBanner}</p>
            </div>
          </div>
        )}

        {loading && (
          <div className="ewdir-banner" role="status" aria-live="polite">
            <RefreshCw size={18} aria-hidden="true" />
            <span>{copy.loadingLabel}</span>
          </div>
        )}

        {loadError && (
          <div className="ewdir-banner ewdir-banner--error" role="alert">
            <ShieldAlert size={20} aria-hidden="true" />
            <div>
              <strong>Directory snapshot unavailable</strong>
              <p>{loadError}</p>
              <button
                type="button"
                className="ewdir-btn ewdir-btn--secondary"
                style={{ marginTop: '0.5rem' }}
                onClick={handleRetry}
              >
                {copy.retryLabel}
              </button>
            </div>
          </div>
        )}

        {/* 1. Guided Citizen Journey */}
        <section className="ewdir-section" aria-labelledby="ewdir-journey-heading">
          <h2 id="ewdir-journey-heading">{copy.journeyHeading}</h2>
          <p className="ewdir-lead">
            Follow these plain-language steps before handing over phones, laptops, power banks, chargers, or appliances.
            Progress: {draftState.completedSteps.length} of {JOURNEY_STEPS.length} ({progressPct}%).
          </p>
          <p className="ewdir-lead">
            Loose waste batteries are covered by separate battery-waste rules. Confirm that a channel
            explicitly accepts the item before travelling; a listing for e-waste does not establish
            acceptance of loose batteries.
          </p>
          <div
            className="ewdir-progress-track"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Citizen journey progress"
          >
            <span className="ewdir-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <ol className="ewdir-journey">
            {JOURNEY_STEPS.map((step, index) => {
              const checked = draftState.completedSteps.includes(step.id);
              return (
                <li key={step.id} className="ewdir-step">
                  <input
                    id={`ewdir-step-${step.id}`}
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleStep(step.id)}
                  />
                  <div className="ewdir-step-body">
                    <label htmlFor={`ewdir-step-${step.id}`} className="ewdir-step-title">
                      <span>
                        Step {index + 1}: {step.title}
                      </span>
                      <span
                        className={`ewdir-badge ${
                          step.evidenceType === 'required' ? 'ewdir-badge--warn' : 'ewdir-badge--neutral'
                        }`}
                      >
                        {step.evidenceType === 'required' ? 'Required check' : 'Optional evidence'}
                      </span>
                    </label>
                    <p>{step.plainDescription}</p>
                    <p>{step.evidenceNote}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* 2. Directory Separated by Jurisdiction */}
        <section className="ewdir-section" aria-labelledby="ewdir-directory-heading">
          <h2 id="ewdir-directory-heading">{copy.directoryHeading}</h2>
          <p className="ewdir-lead">
            National, state, district, municipal, and agency-specific rules stay separate. Stale, elapsed,
            incomplete, conflicting, unavailable, duplicate, and superseded entries are clearly flagged.
          </p>

          <div className="ewdir-stats" aria-label="Directory summary counts">
            <div className="ewdir-stat">
              <strong>{directory.counts.verifiedOfficial}</strong>
              <span>Verified official</span>
            </div>
            <div className="ewdir-stat">
              <strong>{directory.counts.expired + directory.counts.stale}</strong>
              <span>Expired or stale</span>
            </div>
            <div className="ewdir-stat">
              <strong>{directory.counts.conflicting + directory.counts.incomplete}</strong>
              <span>Conflicting / incomplete</span>
            </div>
            <div className="ewdir-stat">
              <strong>{directory.counts.duplicates}</strong>
              <span>Duplicate groups</span>
            </div>
            <div className="ewdir-stat">
              <strong>{directory.counts.rejected}</strong>
              <span>Invalid hidden</span>
            </div>
          </div>

          <div className="ewdir-tabs ewdir-no-print" role="tablist" aria-label="Jurisdiction level tabs">
            <button
              type="button"
              role="tab"
              aria-selected={jurisdictionTab === 'all'}
              className="ewdir-tab"
              onClick={() => setJurisdictionTab('all')}
            >
              All ({directory.counts.total})
            </button>
            {JURISDICTION_LEVELS.map((level) => (
              <button
                key={level.id}
                type="button"
                role="tab"
                aria-selected={jurisdictionTab === level.id}
                className="ewdir-tab"
                onClick={() => setJurisdictionTab(level.id)}
              >
                {level.label} ({directory.byJurisdiction[level.id]?.length || 0})
              </button>
            ))}
          </div>

          <div className="ewdir-filters ewdir-no-print" role="search" aria-label="Filter authorization directory">
            <label className="ewdir-field">
              Search authority, district, or source
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. MPCB, Pune, Nagpur, EPR"
              />
            </label>
            <label className="ewdir-field">
              Handler type
              <select value={handlerFilter} onChange={(e) => setHandlerFilter(e.target.value)}>
                <option value="all">All handler types</option>
                {HANDLER_TYPES.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="ewdir-field">
              Device category
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="all">All categories</option>
                {DEVICE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="ewdir-field">
              Verification status
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">All statuses</option>
                {Object.entries(STATUS_META).map(([id, meta]) => (
                  <option key={id} value={id}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="ewdir-checkbox">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
              />
              Verified official only
            </label>
          </div>

          <p className="ewdir-lead">
            Category filters help narrow candidate channels; they do not confirm that a facility accepts
            a particular item or condition. Confirm acceptance before travelling. Loose waste batteries
            use separate battery-waste rules.
          </p>

          <div className="ewdir-status-line" role="status" aria-live="polite">
            Showing {filteredRecords.length} of {directory.counts.total} record(s): {officialRecords.length}{' '}
            official source record(s) and {guidanceRecords.length} general guidance / unverified record(s).
          </div>

          {filteredRecords.length === 0 ? (
            <div className="ewdir-banner ewdir-banner--warning" role="status">
              <Info size={18} aria-hidden="true" />
              <div>
                <p style={{ marginTop: 0 }}>{copy.noResults}</p>
                <button
                  type="button"
                  className="ewdir-btn ewdir-btn--secondary"
                  onClick={handleResetFilters}
                >
                  {copy.resetFilters}
                </button>
              </div>
            </div>
          ) : (
            <>
              {officialRecords.length > 0 && (
                <>
                  <h3 className="ewdir-group-heading">{copy.officialSourcesLabel}</h3>
                  <div className="ewdir-cards">{officialRecords.map(renderRecordCard)}</div>
                </>
              )}
              {guidanceRecords.length > 0 && (
                <>
                  <h3 className="ewdir-group-heading">{copy.generalGuidanceLabel}</h3>
                  <div className="ewdir-cards">{guidanceRecords.map(renderRecordCard)}</div>
                </>
              )}
            </>
          )}
        </section>

        {/* 3. Safe Handover Evidence Chronology & Draft Recovery */}
        <section className="ewdir-section" aria-labelledby="ewdir-evidence-heading">
          <h2 id="ewdir-evidence-heading">
            <FileCheck2
              size={20}
              aria-hidden="true"
              style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }}
            />
            {copy.evidenceHeading}
          </h2>
          <div className="ewdir-banner ewdir-banner--warning">
            <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <p style={{ margin: 0 }}>{copy.evidenceWarning}</p>
          </div>

          <div className="ewdir-split">
            <form
              className="ewdir-form ewdir-no-print"
              noValidate
              aria-label="Add user-entered handover evidence note"
              onSubmit={handleAddEvidence}
            >
              <label className="ewdir-field">
                Channel or centre name
                <input
                  ref={evidenceNameRef}
                  type="text"
                  name="channelName"
                  value={draftState.form.channelName}
                  onChange={updateFormField('channelName')}
                  placeholder="e.g. MPCB Listed Recycler"
                />
              </label>

              <div className="ewdir-form-row">
                <label className="ewdir-field">
                  Jurisdiction level
                  <select
                    name="jurisdictionLevel"
                    value={draftState.form.jurisdictionLevel}
                    onChange={updateFormField('jurisdictionLevel')}
                  >
                    {JURISDICTION_LEVELS.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ewdir-field">
                  Handover date
                  <input
                    type="date"
                    name="eventDate"
                    value={draftState.form.eventDate}
                    onChange={updateFormField('eventDate')}
                  />
                </label>
              </div>

              <div className="ewdir-form-row">
                <label className="ewdir-field">
                  Device category
                  <select
                    name="deviceCategory"
                    value={draftState.form.deviceCategory}
                    onChange={updateFormField('deviceCategory')}
                  >
                    {DEVICE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ewdir-field">
                  Item count
                  <input
                    type="number"
                    min={1}
                    max={50}
                    name="itemCount"
                    value={draftState.form.itemCount}
                    onChange={updateFormField('itemCount')}
                  />
                </label>
                <label className="ewdir-field">
                  Masked receipt / slip ref (optional)
                  <input
                    type="text"
                    name="referenceNote"
                    value={draftState.form.referenceNote}
                    onChange={updateFormField('referenceNote')}
                    placeholder="e.g. SLIP-42"
                  />
                </label>
              </div>

              <label className="ewdir-checkbox">
                <input
                  type="checkbox"
                  name="wipeConfirmed"
                  checked={draftState.form.wipeConfirmed}
                  onChange={updateFormField('wipeConfirmed')}
                />
                I wiped personal data and removed SIM/SD cards on my own device
              </label>

              <label className="ewdir-field">
                Plain-language handover note (no passwords, OTPs, IDs, or bank details)
                <textarea
                  name="summary"
                  value={draftState.form.summary}
                  onChange={updateFormField('summary')}
                  placeholder="e.g. Counter stamped acknowledgement slip for two chargers and one old phone."
                />
              </label>

              {evidenceErrors.length > 0 && (
                <div className="ewdir-banner ewdir-banner--error" role="alert">
                  <ul style={{ margin: 0, paddingLeft: '1.15rem' }}>
                    {evidenceErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="ewdir-actions">
                <button type="submit" className="ewdir-btn">
                  Add to personal chronology
                </button>
                <button
                  type="button"
                  className="ewdir-btn ewdir-btn--secondary"
                  onClick={handleSaveDraftClick}
                >
                  Save draft
                </button>
                <button
                  type="button"
                  className="ewdir-btn ewdir-btn--secondary"
                  onClick={handleRecoverDraft}
                >
                  Restore draft
                </button>
                <button
                  type="button"
                  className="ewdir-btn ewdir-btn--secondary"
                  onClick={handleClearDraft}
                >
                  Clear draft
                </button>
              </div>
              {draftStatus && (
                <p className="ewdir-status-line" role="status" aria-live="polite">
                  {draftStatus}
                </p>
              )}
            </form>

            <div>
              <h3 style={{ marginTop: 0 }}>Handover Evidence Timeline</h3>
              {draftState.chronology.length === 0 ? (
                <p className="ewdir-lead">
                  No personal handover entries yet. Add a note after wiping and handing over a device to keep a
                  printable timeline.
                </p>
              ) : (
                <ul className="ewdir-timeline" aria-label="User-entered handover evidence chronology">
                  {draftState.chronology.map((item) => (
                    <li key={item.id} className="ewdir-timeline-item">
                      <div className="ewdir-card-head">
                        <strong>{item.channelName}</strong>
                        <span className="ewdir-badge ewdir-badge--user">
                          User-entered · Not officially confirmed
                        </span>
                      </div>
                      <p style={{ margin: '0.25rem 0', fontSize: '0.88rem' }}>
                        {item.eventDate} · {JURISDICTION_LABELS[item.jurisdictionLevel] || item.jurisdictionLevel}{' '}
                        · {item.deviceCategoryLabel} (×{item.itemCount}) · Ref: {item.referenceNote}
                      </p>
                      <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem' }}>{item.summary}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* 4. Plain-Language Official Terminology */}
        <section className="ewdir-section" aria-labelledby="ewdir-glossary-heading">
          <h2 id="ewdir-glossary-heading">{copy.glossaryHeading}</h2>
          <dl className="ewdir-glossary">
            {GLOSSARY_TERMS.map((item) => (
              <div key={item.term} className="ewdir-glossary-item">
                <dt>{item.term}</dt>
                <dd>{item.plain}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* 5. Flag Records & Reviewer Audit Controls */}
        <section className="ewdir-section ewdir-no-print" aria-labelledby="ewdir-review-heading">
          <h2 id="ewdir-review-heading">{copy.reviewHeading}</h2>
          <div className="ewdir-split">
            <form className="ewdir-form" onSubmit={handleSubmitFlag} aria-label="Flag a public record for review">
              <h3 style={{ margin: 0 }}>Flag a stale, expired, conflicting, or duplicate record</h3>
              <label className="ewdir-field">
                Record to flag
                <select
                  ref={flagSelectRef}
                  value={flagRecordId || selectedRecord?.id || ''}
                  onChange={(e) => setFlagRecordId(e.target.value)}
                >
                  {directory.records.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({JURISDICTION_LABELS[r.jurisdictionLevel] || r.jurisdictionLevel})
                    </option>
                  ))}
                </select>
              </label>
              <label className="ewdir-field">
                Reason
                <select value={flagReason} onChange={(e) => setFlagReason(e.target.value)}>
                  {REVIEW_FLAG_REASONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ewdir-field">
                Brief factual note (no personal data)
                <textarea
                  value={flagNote}
                  onChange={(e) => setFlagNote(e.target.value)}
                  placeholder="Describe which date, link, or notice needs editorial review."
                />
              </label>
              <button type="submit" className="ewdir-btn ewdir-btn--secondary">
                Save review flag locally
              </button>
              {flagFeedback && (
                <p className="ewdir-status-line" role="status">
                  {flagFeedback}
                </p>
              )}
              {draftState.reviewFlags.length > 0 && (
                <p style={{ fontSize: '0.85rem', margin: 0 }}>
                  Pending local review flags: {draftState.reviewFlags.length}
                </p>
              )}
            </form>

            <div>
              <h3 style={{ marginTop: 0 }}>Reviewer Audit Controls (Admin Only)</h3>
              {!canReview ? (
                <p className="ewdir-lead">
                  Status updates, amendment logging, and reviewer notes are restricted to signed-in
                  administrators. Citizen flags are kept separate and never modify official records directly.
                </p>
              ) : (
                <form className="ewdir-form" onSubmit={handleReviewerSubmit}>
                  <label className="ewdir-field">
                    New verification status for {selectedRecord?.name}
                    <select
                      value={reviewerStatus}
                      onChange={(e) => setReviewerStatus(e.target.value)}
                    >
                      {Object.entries(STATUS_META).map(([id, meta]) => (
                        <option key={id} value={id}>
                          {meta.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="ewdir-field">
                    Reviewer note
                    <textarea
                      value={reviewerNote}
                      onChange={(e) => setReviewerNote(e.target.value)}
                      placeholder="Summarize the source check performed."
                    />
                  </label>
                  <button type="submit" className="ewdir-btn">
                    Record reviewer decision
                  </button>
                  {reviewerFeedback && (
                    <p className="ewdir-status-line" role="status">
                      {reviewerFeedback}
                    </p>
                  )}
                </form>
              )}
            </div>
          </div>

          <h3 style={{ marginTop: '1.35rem' }}>Official Verification &amp; Grievance Portals</h3>
          <div className="ewdir-banner ewdir-banner--info" role="note">
            <Info size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <div>
              <strong>Improper disposal or an unverified collector?</strong>
              <p>
                For suspected dumping, open burning, or collection by an operator whose authorisation
                cannot be confirmed, report it to your State Pollution Control Board or Pollution
                Control Committee using its current complaint route. Include the public location,
                date, material, and the operator’s claimed name or authorisation reference when safe.
                For an issue involving CPCB or the e-waste portal, use the CPCB ticket route; use
                CPGRAMS for a Central Government service grievance. Keep the acknowledgement number.
                Do not confront an operator or include passwords, OTPs, or full identity numbers.
              </p>
            </div>
          </div>
          <div className="ewdir-channels">
            {OFFICIAL_ESCALATION_LINKS.map((src) => (
              <article key={src.name} className="ewdir-escalation-card">
                <p>{src.description}</p>
                <SourceCard source={src} />
                <p className="ewdir-source-checked">
                  Source checked:{' '}
                  <time dateTime={src.lastVerified}>{src.lastVerified}</time>
                </p>
              </article>
            ))}
          </div>
        </section>

        <nav className="ewdir-links ewdir-no-print" aria-label="Related e-waste guides">
          <Link to="/ewaste-collection">{copy.backGuide}</Link>
          <Link to="/e-waste-collection-locator">{copy.backLocator}</Link>
          <Link to="/learn">Back to Learn directory</Link>
        </nav>
      </div>
    </div>
  );
}
