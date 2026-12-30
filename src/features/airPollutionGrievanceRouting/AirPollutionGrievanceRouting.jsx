/**
 * @file AirPollutionGrievanceRouting.jsx
 * @description Guided, jurisdiction-aware, privacy-minimized workflow for the
 * Air Pollution Grievance Evidence and Multi-Authority Routing System (#6883 / #6863 / #6923).
 *
 * Independent informational aid only — never submits complaints, determines legal
 * rights, dispatches emergency responders, or guarantees outcomes.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  BASE_AUTHORITIES_MATRIX,
  CATEGORY_OPTIONS,
  CHECKLIST_GROUPS,
  CORRECTION_ISSUE_TYPES,
  FRESHNESS_META,
  FRESHNESS_STATUSES,
  MODULE_META,
  OFFICIAL_SOURCES,
  STAGE_OPTIONS,
  STATE_OPTIONS,
  TIER_LABELS,
  URGENCY_OPTIONS,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildPreparationPacket,
  filterSourcesCatalog,
  getAllowedLocalBodies,
  getEffectiveReferenceDate,
  resolveRoutingPlan,
  validateCorrectionInputs,
  validateGrievanceInputs,
} from './engine.js';
import { detectSensitiveData, redactSensitiveText } from './privacy.js';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'route', label: '1. Guided Routing' },
  { id: 'evidence', label: '2. Evidence & Packet' },
  { id: 'sources', label: '3. Sources & Report Issue' },
]);

const INITIAL_VALUES = Object.freeze({
  urgency: '',
  stateId: '',
  localBodyId: '',
  ncrZone: false,
  categoryId: '',
  stageId: '',
  generalArea: '',
  referenceId: '',
  factualSummary: '',
});

const STATUS_SYMBOLS = Object.freeze({
  active: '✓',
  stale: '!',
  conflicting: '⚠',
  expired: '×',
  unverified: '?',
  unavailable: '—',
  partial: '◐',
  urgent: '▲',
  incomplete: '○',
});

function FreshnessBadge({ status }) {
  const meta = FRESHNESS_META[status];
  const label = meta
    ? meta.shortLabel
    : status === 'partial'
      ? 'Partial'
      : status === 'urgent'
        ? 'Emergency'
        : 'Incomplete';
  const symbol = STATUS_SYMBOLS[status] || '•';
  return (
    <span className={`apgr-badge apgr-badge--${status}`}>
      <span aria-hidden="true">{symbol}</span> {label}
    </span>
  );
}

function SourceRecordCard({
  source,
  headingLevel = 'h4',
  isOffline = false,
  onReportIssue = null,
  onCopyCitation = null,
}) {
  const Heading = headingLevel;
  const { freshness } = source;
  const linkUrl = source.shareableUrl || source.displayUrl;
  return (
    <article className={`apgr-source-card apgr-source-card--${freshness.status}`}>
      <div className="apgr-source-card__header">
        <div>
          <span className="apgr-tier-pill">{source.tierLabel || TIER_LABELS[source.tier] || source.tier}</span>
          <Heading className="apgr-source-card__title">{source.title}</Heading>
        </div>
        <FreshnessBadge status={freshness.status} />
      </div>

      <dl className="apgr-meta-grid">
        <div>
          <dt>Issuing authority</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>Applicable geography</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Rule / notice version</dt>
          <dd>{source.ruleVersion}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Unknown'}</dd>
        </div>
        <div>
          <dt>Publication date</dt>
          <dd>{source.publishedDate || 'Not stated on source page'}</dd>
        </div>
        <div>
          <dt>Freshness check</dt>
          <dd>{freshness.reason}</dd>
        </div>
      </dl>

      {source.notes ? <p className="apgr-source-card__note">{source.notes}</p> : null}

      <div className="apgr-source-card__footer">
        {freshness.linkAllowed && linkUrl ? (
          <>
            <p className="apgr-url-text">
              Official URL: <span>{linkUrl}</span>
            </p>
            <div className="apgr-card-actions">
              <a
                className="apgr-link-btn"
                href={linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${source.title} official site in a new tab`}
              >
                Open official portal <span aria-hidden="true">↗</span>
              </a>
              {onCopyCitation ? (
                <button
                  type="button"
                  className="apgr-btn apgr-btn--secondary apgr-btn--compact"
                  onClick={() => onCopyCitation(source)}
                  aria-label={`Copy official citation for ${source.title}`}
                >
                  Copy citation
                </button>
              ) : null}
              {onReportIssue ? (
                <button
                  type="button"
                  className="apgr-btn apgr-btn--secondary apgr-btn--compact"
                  onClick={() => onReportIssue(source)}
                >
                  Report issue
                </button>
              ) : null}
            </div>
            {freshness.status === 'stale' ? (
              <p className="apgr-inline-warning" role="note">
                This reference is past the 180-day review window. Confirm active rules on the portal before relying on it.
              </p>
            ) : null}
            {isOffline ? (
              <p className="apgr-inline-warning" role="note">
                You appear to be offline. Reconnect before opening this external government portal.
              </p>
            ) : null}
          </>
        ) : (
          <div className="apgr-card-actions">
            <p className="apgr-withheld-note" role="note">
              <strong>Link withheld:</strong> {freshness.reason}
            </p>
            {onReportIssue ? (
              <button
                type="button"
                className="apgr-btn apgr-btn--secondary apgr-btn--compact"
                onClick={() => onReportIssue(source)}
              >
                Report issue
              </button>
            ) : null}
          </div>
        )}
      </div>
    </article>
  );
}

export default function AirPollutionGrievanceRouting({
  initialViewState = 'ready',
  initialTab = 'route',
  initialOffline = false,
  sources = OFFICIAL_SOURCES,
  conflictingIds = [],
  referenceDate,
}) {
  const effectiveRefDate = useMemo(
    () => getEffectiveReferenceDate(referenceDate),
    [referenceDate]
  );

  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'route'
  );
  const [isOffline, setIsOffline] = useState(() =>
    Boolean(initialOffline) ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  );

  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [checkedItems, setCheckedItems] = useState({});
  const [packetText, setPacketText] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const [sourceQuery, setSourceQuery] = useState('');
  const [sourceTierFilter, setSourceTierFilter] = useState('all');
  const [sourceStatusFilter, setSourceStatusFilter] = useState('all');

  const [corrSourceId, setCorrSourceId] = useState('');
  const [corrIssueType, setCorrIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [corrNotes, setCorrNotes] = useState('');
  const [corrError, setCorrError] = useState('');
  const [corrDraft, setCorrDraft] = useState('');
  const [corrStatus, setCorrStatus] = useState('');

  const tabRefs = useRef([]);
  const resultHeadingRef = useRef(null);
  const errorSummaryRef = useRef(null);
  const corrSourceSelectRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const selectedStateMeta = useMemo(
    () => STATE_OPTIONS.find((s) => s.id === values.stateId) || null,
    [values.stateId]
  );

  const localBodyOptions = useMemo(
    () => getAllowedLocalBodies(values.stateId),
    [values.stateId]
  );

  const liveValidation = useMemo(() => validateGrievanceInputs(values), [values]);
  const corrSensitiveFindings = useMemo(
    () => detectSensitiveData(corrNotes),
    [corrNotes]
  );

  const plan = useMemo(
    () =>
      resolveRoutingPlan(values, {
        referenceDate: effectiveRefDate,
        sources,
        conflictingIds,
      }),
    [values, effectiveRefDate, sources, conflictingIds]
  );

  const isUrgent =
    values.urgency === 'immediate_danger' || values.urgency === 'unsure';

  const totalChecklistItems = useMemo(
    () => CHECKLIST_GROUPS.reduce((sum, group) => sum + group.items.length, 0),
    []
  );

  const completedChecklistItems = useMemo(
    () => Object.values(checkedItems).filter(Boolean).length,
    [checkedItems]
  );

  const checklistPercent = totalChecklistItems
    ? Math.round((completedChecklistItems / totalChecklistItems) * 100)
    : 0;

  const filteredSources = useMemo(
    () =>
      filterSourcesCatalog(sources, {
        tier: sourceTierFilter,
        status: sourceStatusFilter,
        query: sourceQuery,
        referenceDate: effectiveRefDate,
        conflictingIds,
      }),
    [sources, sourceTierFilter, sourceStatusFilter, sourceQuery, effectiveRefDate, conflictingIds]
  );

  const updateField = (field, nextValue) => {
    setValues((prev) => {
      const updated = { ...prev, [field]: nextValue };
      if (field === 'stateId') {
        const nextState = STATE_OPTIONS.find((s) => s.id === nextValue);
        updated.localBodyId = '';
        updated.ncrZone = Boolean(nextState?.ncrDefault);
      }
      return updated;
    });
    if (field === 'urgency') {
      setSubmitted(false);
    }
    setPacketText('');
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setStatusMessage('');
  };

  const handleRedactInputs = () => {
    setValues((prev) => ({
      ...prev,
      generalArea: redactSensitiveText(prev.generalArea),
      referenceId: redactSensitiveText(prev.referenceId),
      factualSummary: redactSensitiveText(prev.factualSummary),
    }));
    setPacketText('');
    setStatusMessage('Detected sensitive patterns were redacted from your session inputs.');
  };

  const handleRedactCorrectionNotes = () => {
    setCorrNotes((prev) => redactSensitiveText(prev));
    setCorrStatus('Detected sensitive patterns were redacted from your correction notes.');
  };

  const handleRouteSubmit = (event) => {
    event.preventDefault();
    const validation = validateGrievanceInputs(values);
    setErrors(validation.errors);
    if (!validation.isValid) {
      setSubmitted(false);
      setStatusMessage('Please fix the highlighted fields before generating your routing plan.');
      window.requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }
    setSubmitted(true);
    setPacketText(buildPreparationPacket(values, checkedItems, plan));
    setStatusMessage(
      plan.routeState === 'urgent'
        ? 'Immediate safety direction displayed. Contact 112 for emergencies in India.'
        : `Routing plan ready with ${plan.steps.length} official source reference${plan.steps.length === 1 ? '' : 's'}.`
    );
    window.requestAnimationFrame(() => resultHeadingRef.current?.focus());
  };

  const handleReset = () => {
    setValues(INITIAL_VALUES);
    setErrors({});
    setSubmitted(false);
    setCheckedItems({});
    setPacketText('');
    setStatusMessage('All session inputs and checklist selections have been cleared.');
  };

  const toggleChecklist = (key) => {
    setCheckedItems((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (packetText) {
        setPacketText(buildPreparationPacket(values, next, plan));
      }
      return next;
    });
  };

  const handleGeneratePacket = () => {
    setPacketText(buildPreparationPacket(values, checkedItems, plan));
    setStatusMessage(
      `Preparation packet updated (${completedChecklistItems}/${totalChecklistItems} checklist items completed).`
    );
  };

  const handleCopyText = async (text, successMsg, fallbackMsg) => {
    if (!text) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setStatusMessage(successMsg);
      } else {
        throw new Error('Clipboard unavailable');
      }
    } catch {
      setStatusMessage(fallbackMsg);
    }
  };

  const handleDownloadPacket = () => {
    const content = packetText || buildPreparationPacket(values, checkedItems, plan);
    if (!packetText) setPacketText(content);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `air-pollution-grievance-packet-${MODULE_META.issueNumber}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setStatusMessage('Personal preparation packet downloaded as a text file.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleClearSourceFilters = () => {
    setSourceQuery('');
    setSourceTierFilter('all');
    setSourceStatusFilter('all');
  };

  const handleReportSourceIssue = (source) => {
    setCorrSourceId(source.id);
    setCorrStatus(`Selected "${source.title}" for your privacy-safe correction draft.`);
    window.requestAnimationFrame(() => {
      corrSourceSelectRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      corrSourceSelectRef.current?.focus();
    });
  };

  const handleCopyCitation = (source) => {
    const citationUrl = source.shareableUrl || source.displayUrl;
    if (!citationUrl) return;
    const citation = `${source.title} — ${source.authority} | Geography: ${source.geography} | Version: ${source.ruleVersion} | Last verified: ${source.lastVerifiedDate || 'Unknown'} | Status: ${source.freshness.status} | URL: ${citationUrl}`;
    handleCopyText(
      citation,
      `Copied official citation for ${source.title}.`,
      'Clipboard unavailable. Copy the official URL manually.'
    );
  };

  const handleCorrectionSubmit = (event) => {
    event.preventDefault();
    const validation = validateCorrectionInputs({
      sourceId: corrSourceId,
      notes: corrNotes,
    });
    if (!validation.isValid) {
      setCorrError(validation.error);
      setCorrDraft('');
      setCorrStatus('');
      return;
    }
    setCorrError('');
    const { text, redactedFindings } = buildCorrectionReportDraft({
      sourceId: corrSourceId,
      stateId: values.stateId,
      issueType: corrIssueType,
      notes: corrNotes,
      referenceDate: effectiveRefDate,
      sources,
    });
    setCorrDraft(text);
    setCorrStatus(
      redactedFindings.length > 0
        ? 'Draft generated with sensitive text redacted. Review before sharing publicly.'
        : 'Privacy-safe source correction draft generated.'
    );
  };

  const handleRetryView = () => {
    setRetryCount((prev) => prev + 1);
    setViewState('ready');
  };

  const activeErrorEntries = Object.entries(errors).filter(([, msg]) => Boolean(msg));
  const selectedCategory = CATEGORY_OPTIONS.find((c) => c.id === values.categoryId) || null;
  const effectivePacket = packetText || buildPreparationPacket(values, checkedItems, plan);

  return (
    <main className="apgr-page">
      <header className="apgr-hero">
        <p className="apgr-eyebrow">
          CIVIC HELP SETU · ENVIRONMENT &amp; AIR QUALITY · #{MODULE_META.issueNumber}
        </p>
        <h1 className="apgr-title">
          Air Pollution Grievance Evidence and Multi-Authority Routing System
        </h1>
        <p className="apgr-subtitle">
          Jurisdiction-aware guidance to identify the right public authority, prepare privacy-safe
          observations, understand official process stages, and inspect source freshness before acting.
        </p>
        <div className="apgr-disclaimer-banner" role="note">
          <strong>Independent navigation aid:</strong> {MODULE_META.scopeDisclaimer}{' '}
          For immediate health or safety danger in India, call <a href="tel:112">112</a>.
        </div>
        <div className="apgr-meta-strip">
          <span>Rule version: {MODULE_META.ruleVersion}</span>
          <span>Reference date: {effectiveRefDate}</span>
          <span>Related: #{MODULE_META.relatedIssues.join(', #')}</span>
          <span>Storage: In-memory session only (no uploads)</span>
        </div>
      </header>

      {isOffline ? (
        <div className="apgr-offline-banner" role="status" aria-live="polite">
          <strong>Offline mode detected:</strong> The guided routing rules, evidence checklist, and
          local packet builder remain available, but external government portal links require an
          active internet connection.
        </div>
      ) : null}

      {viewState === 'loading' ? (
        <LoadingState
          title="Loading air pollution routing guidance"
          message="Checking official authority mappings and source-freshness metadata..."
        />
      ) : viewState === 'error' ? (
        <ErrorState
          title="Unable to load routing guidance"
          message="The routing catalog could not be initialized. You can retry below or dial 112 for emergencies in India."
          errorCode="CATALOG_UNAVAILABLE"
          onRetry={handleRetryView}
          retryCount={retryCount}
          fallbackContent={
            <p className="apgr-fallback-note">
              For immediate air-quality or chemical hazards in India, call <a href="tel:112">112</a>.
            </p>
          }
        />
      ) : viewState === 'empty' ? (
        <EmptyState
          title="No jurisdiction sources loaded"
          message="No official authority records are currently available in this workspace."
          actionLabel="Load default catalog"
          onAction={() => setViewState('ready')}
          provenanceNote="Official directory links are never invented when catalog data is empty."
        />
      ) : (
        <>
          <div className="apgr-tablist" role="tablist" aria-label="Air pollution grievance workflow sections">
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`apgr-tab-${tab.id}`}
                type="button"
                role="tab"
                className="apgr-tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`apgr-panel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {statusMessage ? (
            <p className="apgr-live-status" role="status" aria-live="polite">
              {statusMessage}
            </p>
          ) : null}

          <section
            id="apgr-panel-route"
            role="tabpanel"
            aria-labelledby="apgr-tab-route"
            hidden={activeTab !== 'route'}
            className="apgr-panel"
          >
            <div className="apgr-privacy-box">
              <strong>Privacy &amp; storage notice:</strong> {MODULE_META.storagePolicy} Do not
              enter Aadhaar, PAN, passport numbers, phone numbers, emails, OTPs, passwords, bank
              account details, or sensitive medical records.
            </div>

            {activeErrorEntries.length > 0 ? (
              <div
                ref={errorSummaryRef}
                tabIndex={-1}
                role="alert"
                className="apgr-error-summary"
              >
                <h2>Please complete required selections</h2>
                <ul>
                  {activeErrorEntries.map(([field, msg]) => (
                    <li key={field}>
                      <a href={`#apgr-field-${field}`}>{msg}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {liveValidation.sensitiveFindings.length > 0 ? (
              <div className="apgr-privacy-alert" role="alert">
                <p>
                  <strong>Sensitive data detected:</strong>{' '}
                  {liveValidation.sensitiveFindings.map((f) => f.label).join(', ')}. These values
                  are blocked from the public-view preview and will be redacted in generated packets.
                </p>
                <button
                  type="button"
                  className="apgr-btn apgr-btn--secondary"
                  onClick={handleRedactInputs}
                >
                  Redact sensitive text now
                </button>
              </div>
            ) : null}

            <form className="apgr-form" onSubmit={handleRouteSubmit} noValidate>
              <fieldset id="apgr-field-urgency" className="apgr-fieldset" tabIndex={-1}>
                <legend>Step 1 — Safety check *</legend>
                <div className="apgr-radio-grid">
                  {URGENCY_OPTIONS.map((option, idx) => (
                    <label
                      key={option.id}
                      className={`apgr-radio-card${values.urgency === option.id ? ' apgr-radio-card--selected' : ''}`}
                    >
                      <input
                        id={idx === 0 ? 'apgr-field-urgency' : undefined}
                        type="radio"
                        name="urgency"
                        value={option.id}
                        checked={values.urgency === option.id}
                        onChange={(e) => updateField('urgency', e.target.value)}
                        aria-invalid={Boolean(errors.urgency)}
                        aria-describedby={errors.urgency ? 'apgr-err-urgency' : undefined}
                      />
                      <span>
                        <strong>{option.label}</strong>
                        <small>{option.description}</small>
                      </span>
                    </label>
                  ))}
                </div>
                {errors.urgency ? (
                  <p id="apgr-err-urgency" className="apgr-field-error">
                    {errors.urgency}
                  </p>
                ) : null}
              </fieldset>

              {!isUrgent ? (
                <>
                  <fieldset className="apgr-fieldset">
                    <legend>Step 2 — Jurisdiction &amp; grievance details</legend>
                    <div className="apgr-field-grid">
                      <label className="apgr-field">
                        <span>State or Union Territory *</span>
                        <select
                          id="apgr-field-stateId"
                          value={values.stateId}
                          onChange={(e) => updateField('stateId', e.target.value)}
                          aria-invalid={Boolean(errors.stateId)}
                          aria-describedby={errors.stateId ? 'apgr-err-stateId' : undefined}
                        >
                          <option value="">Choose state or UT</option>
                          {STATE_OPTIONS.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        {errors.stateId ? (
                          <span id="apgr-err-stateId" className="apgr-field-error">
                            {errors.stateId}
                          </span>
                        ) : null}
                      </label>

                      <label className="apgr-field">
                        <span>Local body / area type (optional)</span>
                        <select
                          id="apgr-field-localBodyId"
                          value={values.localBodyId}
                          onChange={(e) => updateField('localBodyId', e.target.value)}
                          disabled={!values.stateId}
                          aria-invalid={Boolean(errors.localBodyId)}
                          aria-describedby={errors.localBodyId ? 'apgr-err-localBodyId' : undefined}
                        >
                          <option value="">Choose local body if known</option>
                          {localBodyOptions.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        {errors.localBodyId ? (
                          <span id="apgr-err-localBodyId" className="apgr-field-error">
                            {errors.localBodyId}
                          </span>
                        ) : null}
                      </label>

                      <label className="apgr-field">
                        <span>Air pollution issue category *</span>
                        <select
                          id="apgr-field-categoryId"
                          value={values.categoryId}
                          onChange={(e) => updateField('categoryId', e.target.value)}
                          aria-invalid={Boolean(errors.categoryId)}
                          aria-describedby={errors.categoryId ? 'apgr-err-categoryId' : undefined}
                        >
                          <option value="">Choose issue category</option>
                          {CATEGORY_OPTIONS.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        {errors.categoryId ? (
                          <span id="apgr-err-categoryId" className="apgr-field-error">
                            {errors.categoryId}
                          </span>
                        ) : null}
                      </label>

                      <label className="apgr-field">
                        <span>Current grievance stage *</span>
                        <select
                          id="apgr-field-stageId"
                          value={values.stageId}
                          onChange={(e) => updateField('stageId', e.target.value)}
                          aria-invalid={Boolean(errors.stageId)}
                          aria-describedby={errors.stageId ? 'apgr-err-stageId' : undefined}
                        >
                          <option value="">Choose current stage</option>
                          {STAGE_OPTIONS.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        {errors.stageId ? (
                          <span id="apgr-err-stageId" className="apgr-field-error">
                            {errors.stageId}
                          </span>
                        ) : null}
                      </label>
                    </div>

                    {selectedStateMeta?.ncrEligible && !selectedStateMeta?.ncrDefault ? (
                      <label className="apgr-checkbox-row">
                        <input
                          type="checkbox"
                          checked={values.ncrZone}
                          onChange={(e) => updateField('ncrZone', e.target.checked)}
                        />
                        <span>
                          This location is inside a notified NCR / adjoining district (adds CAQM
                          regional guidance; do not tick for non-NCR districts).
                        </span>
                      </label>
                    ) : null}
                  </fieldset>

                  <fieldset className="apgr-fieldset">
                    <legend>Step 3 — Optional private session notes (minimized, never uploaded)</legend>
                    <div className="apgr-field-grid">
                      <label className="apgr-field">
                        <span>General ward / area landmark (no house address)</span>
                        <input
                          type="text"
                          value={values.generalArea}
                          onChange={(e) => updateField('generalArea', e.target.value)}
                          placeholder="e.g., Ward 14 industrial corridor"
                        />
                      </label>

                      <label className="apgr-field">
                        <span>Official portal reference ID (private packet only)</span>
                        <input
                          type="text"
                          value={values.referenceId}
                          onChange={(e) => updateField('referenceId', e.target.value)}
                          placeholder="Optional — hidden from public view"
                        />
                      </label>
                    </div>

                    <label className="apgr-field">
                      <span>Brief non-sensitive factual observations</span>
                      <textarea
                        rows={3}
                        value={values.factualSummary}
                        onChange={(e) => updateField('factualSummary', e.target.value)}
                        placeholder="Date, time window, and observable smoke/dust/odour notes only. No personal IDs."
                      />
                    </label>
                  </fieldset>
                </>
              ) : null}

              <div className="apgr-actions">
                <button type="submit" className="apgr-btn apgr-btn--primary">
                  {isUrgent ? 'Show emergency guidance' : 'Find official authorities'}
                </button>
                <button type="button" className="apgr-btn apgr-btn--secondary" onClick={handleReset}>
                  Reset form
                </button>
              </div>
            </form>

            {isUrgent || submitted ? (
              <section
                className={`apgr-result apgr-result--${plan.routeState}`}
                aria-label="Routing guidance result"
              >
                <div className="apgr-result__header">
                  <h2 ref={resultHeadingRef} tabIndex={-1}>
                    {plan.headline}
                  </h2>
                  <FreshnessBadge status={plan.routeState} />
                </div>
                <p>{plan.summary}</p>

                {plan.routeState === 'urgent' ? (
                  <div className="apgr-emergency-box" role="alert">
                    <p>
                      <strong>India Emergency Response:</strong> Call{' '}
                      <a href={`tel:${plan.emergencyNumber}`}>{plan.emergencyNumber}</a> (ERSS).
                      Move to fresh air away from smoke or chemical plumes.
                    </p>
                    <ul>
                      {plan.caveats.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {plan.stageGuidance ? (
                  <div className="apgr-stage-box">
                    <h3>Current stage: {plan.stageGuidance.stageLabel}</h3>
                    <p>{plan.stageGuidance.whatHappensNow}</p>
                    <ul>
                      {plan.stageGuidance.nextActions.map((action) => (
                        <li key={action}>{action}</li>
                      ))}
                    </ul>
                    <p className="apgr-stage-note">{plan.stageGuidance.escalationNote}</p>
                  </div>
                ) : null}

                {plan.steps.length > 0 ? (
                  <>
                    <h3>Ordered official authority &amp; source pathway ({plan.steps.length})</h3>
                    <ol className="apgr-source-list">
                      {plan.steps.map((src) => (
                        <li key={src.id}>
                          <SourceRecordCard
                            source={src}
                            headingLevel="h4"
                            isOffline={isOffline}
                            onCopyCitation={handleCopyCitation}
                          />
                        </li>
                      ))}
                    </ol>
                  </>
                ) : null}

                {plan.routeState !== 'urgent' && plan.caveats.length > 0 ? (
                  <div className="apgr-caveats">
                    <h3>Jurisdiction caveats &amp; data limitations</h3>
                    <ul>
                      {plan.caveats.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {plan.routeState !== 'urgent' ? (
                  <div className="apgr-actions">
                    <button
                      type="button"
                      className="apgr-btn apgr-btn--primary"
                      onClick={() => setActiveTab('evidence')}
                    >
                      Continue to Evidence &amp; Packet
                    </button>
                  </div>
                ) : null}
              </section>
            ) : null}
            <section className="apgr-matrix-section" aria-label="Multi-authority tier comparison">
              <h2>How authority levels differ across India</h2>
              <p className="apgr-small-note">
                No single portal handles every air pollution grievance. Confirm which level applies
                to your geography and issue before submitting directly on an official site.
              </p>
              <div className="apgr-table-wrap">
                <table className="apgr-matrix-table">
                  <caption>Multi-authority air pollution grievance routing tiers</caption>
                  <thead>
                    <tr>
                      <th scope="col">Tier</th>
                      <th scope="col">Representative Authority</th>
                      <th scope="col">Typical Scope &amp; Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {BASE_AUTHORITIES_MATRIX.map((row) => (
                      <tr key={row.level}>
                        <th scope="row">{row.level}</th>
                        <td>{row.body}</td>
                        <td>{row.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </section>

          <section
            id="apgr-panel-evidence"
            role="tabpanel"
            aria-labelledby="apgr-tab-evidence"
            hidden={activeTab !== 'evidence'}
            className="apgr-panel"
          >
            <h2>Evidence preparation &amp; privacy-safe packet</h2>
            {isUrgent ? (
              <div className="apgr-emergency-box" role="alert">
                <p>
                  <strong>Emergency safety check active:</strong> Do not pause to assemble evidence
                  during immediate danger. Move to fresh air safely and call{' '}
                  <a href={`tel:${MODULE_META.emergencyPhoneIndia}`}>
                    {MODULE_META.emergencyPhoneIndia}
                  </a>{' '}
                  (ERSS in India) or your local emergency number first.
                </p>
              </div>
            ) : null}
            <p>
              Use this checklist to prepare objective, non-sensitive observations before opening the
              official portal for your jurisdiction. Nothing is submitted from this page.
            </p>

            {selectedCategory ? (
              <div className="apgr-info-box">
                <h3>Category tips: {selectedCategory.label}</h3>
                <ul>
                  {selectedCategory.evidenceTips.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="apgr-progress-wrap">
              <div className="apgr-progress-label">
                <span>Checklist progress</span>
                <strong>
                  {completedChecklistItems} of {totalChecklistItems} completed ({checklistPercent}%)
                </strong>
              </div>
              <div
                className="apgr-progress-bar"
                role="progressbar"
                aria-label="Evidence checklist progress"
                aria-valuenow={checklistPercent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="apgr-progress-bar__fill"
                  style={{ width: `${checklistPercent}%` }}
                />
              </div>
            </div>

            {CHECKLIST_GROUPS.map((group) => (
              <fieldset key={group.heading} className="apgr-fieldset">
                <legend>{group.heading}</legend>
                {group.items.map((item, index) => {
                  const key = `${group.heading}:${index}`;
                  return (
                    <label key={key} className="apgr-checkbox-row">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedItems[key])}
                        onChange={() => toggleChecklist(key)}
                      />
                      <span>{item}</span>
                    </label>
                  );
                })}
              </fieldset>
            ))}

            <div className="apgr-actions">
              <button
                type="button"
                className="apgr-btn apgr-btn--primary"
                onClick={handleGeneratePacket}
              >
                Generate / refresh packet
              </button>
              <button
                type="button"
                className="apgr-btn apgr-btn--secondary"
                onClick={() =>
                  handleCopyText(
                    effectivePacket,
                    'Preparation packet copied to clipboard.',
                    'Clipboard unavailable. Use Download .txt or select the text manually.'
                  )
                }
              >
                Copy packet
              </button>
              <button
                type="button"
                className="apgr-btn apgr-btn--secondary"
                onClick={handleDownloadPacket}
              >
                Download .txt
              </button>
              <button
                type="button"
                className="apgr-btn apgr-btn--secondary"
                onClick={() => window.print()}
              >
                Print packet
              </button>
            </div>

            <div className="apgr-preview-grid">
              <div className="apgr-preview-card">
                <h3>Private session packet (redacted)</h3>
                <p className="apgr-small-note">
                  Stays in browser memory only. Sensitive patterns are replaced with redaction tokens.
                </p>
                <pre className="apgr-pre">{effectivePacket}</pre>
              </div>

              <div className="apgr-preview-card">
                <h3>Public-view safeguard preview</h3>
                <p className="apgr-small-note">
                  Demonstrates what could ever appear in an aggregate summary: personal identifiers,
                  reference IDs, street landmarks, and free-text summaries are stripped.
                </p>
                {plan.publicViewPreview ? (
                  <dl className="apgr-public-dl">
                    <div>
                      <dt>Visibility</dt>
                      <dd>{plan.publicViewPreview.visibility}</dd>
                    </div>
                    <div>
                      <dt>Jurisdiction</dt>
                      <dd>{plan.publicViewPreview.jurisdiction}</dd>
                    </div>
                    <div>
                      <dt>Local body category</dt>
                      <dd>{plan.publicViewPreview.localBodyCategory}</dd>
                    </div>
                    <div>
                      <dt>NCR overlay applied</dt>
                      <dd>{String(plan.publicViewPreview.ncrOverlayApplied)}</dd>
                    </div>
                    <div>
                      <dt>Category</dt>
                      <dd>{plan.publicViewPreview.grievanceCategory}</dd>
                    </div>
                    <div>
                      <dt>Process stage</dt>
                      <dd>{plan.publicViewPreview.processStage}</dd>
                    </div>
                    <div>
                      <dt>Freshness state</dt>
                      <dd>{plan.publicViewPreview.sourceFreshnessState}</dd>
                    </div>
                    <div>
                      <dt>Official sources linked</dt>
                      <dd>{String(plan.publicViewPreview.officialSourcesLinked)}</dd>
                    </div>
                    <div>
                      <dt>Personal identifiers included</dt>
                      <dd>{String(plan.publicViewPreview.personalIdentifiersIncluded)}</dd>
                    </div>
                    <div>
                      <dt>Free-text summary included</dt>
                      <dd>{String(plan.publicViewPreview.freeTextSummaryIncluded)}</dd>
                    </div>
                    <div>
                      <dt>Raw reference ID included</dt>
                      <dd>{String(plan.publicViewPreview.rawReferenceIdIncluded)}</dd>
                    </div>
                    <div>
                      <dt>Sensitive content blocked</dt>
                      <dd>{String(plan.publicViewPreview.sensitiveContentBlocked)}</dd>
                    </div>
                  </dl>
                ) : (
                  <p className="apgr-small-note">
                    Complete Step 1 &amp; Step 2 in Guided Routing to inspect the de-identified preview.
                  </p>
                )}
              </div>
            </div>
          </section>

          <section
            id="apgr-panel-sources"
            role="tabpanel"
            aria-labelledby="apgr-tab-sources"
            hidden={activeTab !== 'sources'}
            className="apgr-panel"
          >
            <h2>Official source directory &amp; freshness status</h2>
            <p>
              Sources are reviewed on a 180-day cycle. Entries marked stale carry a re-verify warning;
              conflicting, expired, unverified, or unavailable entries withhold clickable action links.
            </p>

            <div className="apgr-legend" aria-label="Source freshness status legend">
              {FRESHNESS_STATUSES.map((status) => (
                <div key={status} className="apgr-legend__item">
                  <FreshnessBadge status={status} />
                  <span>{FRESHNESS_META[status].description}</span>
                </div>
              ))}
            </div>

            <div className="apgr-field-grid apgr-filter-bar">
              <label className="apgr-field">
                <span>Search sources</span>
                <input
                  type="search"
                  value={sourceQuery}
                  onChange={(e) => setSourceQuery(e.target.value)}
                  placeholder="Authority, state, or portal name"
                />
              </label>

              <label className="apgr-field">
                <span>Authority tier</span>
                <select
                  value={sourceTierFilter}
                  onChange={(e) => setSourceTierFilter(e.target.value)}
                >
                  <option value="all">All tiers</option>
                  {Object.entries(TIER_LABELS).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="apgr-field">
                <span>Freshness status</span>
                <select
                  value={sourceStatusFilter}
                  onChange={(e) => setSourceStatusFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  {FRESHNESS_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {FRESHNESS_META[status].label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <p className="apgr-source-count" role="status" aria-live="polite">
              Showing {filteredSources.length} of {sources.length} official source
              {sources.length === 1 ? '' : 's'}
            </p>

            {filteredSources.length === 0 ? (
              <EmptyState
                title="No matching official sources"
                message="Try clearing your search or status filter to inspect all catalogued authorities."
                actionLabel="Clear source filters"
                onAction={handleClearSourceFilters}
              />
            ) : (
              <div className="apgr-source-list">
                {filteredSources.map((src) => (
                  <SourceRecordCard
                    key={src.id}
                    source={src}
                    headingLevel="h3"
                    isOffline={isOffline}
                    onReportIssue={handleReportSourceIssue}
                    onCopyCitation={handleCopyCitation}
                  />
                ))}
              </div>
            )}

            <section className="apgr-matrix-section" aria-label="Multi-authority tier matrix">
              <h2>Central, regional, state, district, and local authority differences</h2>
              <p className="apgr-small-note">
                Responsibility shifts by geography and issue type; regional CAQM/GRAP directions
                apply only inside notified NCR districts.
              </p>
              <div className="apgr-table-wrap">
                <table className="apgr-matrix-table">
                  <caption>Air pollution grievance escalation tiers across India</caption>
                  <thead>
                    <tr>
                      <th scope="col">Tier</th>
                      <th scope="col">Representative Authority</th>
                      <th scope="col">Typical Scope &amp; Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {BASE_AUTHORITIES_MATRIX.map((row) => (
                      <tr key={row.level}>
                        <th scope="row">{row.level}</th>
                        <td>{row.body}</td>
                        <td>{row.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="apgr-correction-section" aria-label="Report incorrect source information">
              <h2>Report incorrect, outdated, or conflicting information</h2>
              <p>
                Prepare a privacy-safe correction report to file via the project issue tracker.
                Include only the public official URL, geography, and discrepancy — never attach
                personal IDs, receipts, phone numbers, or case evidence.
              </p>

              <form className="apgr-form" onSubmit={handleCorrectionSubmit} noValidate>
                <div className="apgr-field-grid">
                  <label className="apgr-field">
                    <span>Source entry</span>
                    <select
                      ref={corrSourceSelectRef}
                      value={corrSourceId}
                      onChange={(e) => {
                        setCorrSourceId(e.target.value);
                        if (corrError) setCorrError('');
                      }}
                    >
                      <option value="">General / unlisted jurisdiction</option>
                      {sources.map((src) => (
                        <option key={src.id} value={src.id}>
                          {src.title} ({src.geography})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="apgr-field">
                    <span>Issue type</span>
                    <select
                      value={corrIssueType}
                      onChange={(e) => setCorrIssueType(e.target.value)}
                    >
                      {CORRECTION_ISSUE_TYPES.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {corrSensitiveFindings.length > 0 ? (
                  <div className="apgr-privacy-alert" role="alert">
                    <p>
                      <strong>Sensitive data detected in correction notes:</strong>{' '}
                      {corrSensitiveFindings.map((f) => f.label).join(', ')}. Sensitive values will
                      be redacted before building the draft.
                    </p>
                    <button
                      type="button"
                      className="apgr-btn apgr-btn--secondary"
                      onClick={handleRedactCorrectionNotes}
                    >
                      Redact correction notes
                    </button>
                  </div>
                ) : null}

                {corrError ? (
                  <p id="apgr-corr-error" className="apgr-field-error" role="alert">
                    {corrError}
                  </p>
                ) : null}

                <label className="apgr-field">
                  <span>Discrepancy notes (public info only)</span>
                  <textarea
                    rows={3}
                    value={corrNotes}
                    aria-invalid={Boolean(corrError)}
                    aria-describedby={corrError ? 'apgr-corr-error' : undefined}
                    onChange={(e) => {
                      setCorrNotes(e.target.value);
                      setCorrStatus('');
                      if (corrError) setCorrError('');
                    }}
                    placeholder="Example: Portal moved to a new HTTPS page or a newer circular replaced the listed notice."
                  />
                </label>

                <div className="apgr-actions">
                  <button type="submit" className="apgr-btn apgr-btn--primary">
                    Build correction draft
                  </button>
                  {corrDraft ? (
                    <button
                      type="button"
                      className="apgr-btn apgr-btn--secondary"
                      onClick={() =>
                        handleCopyText(
                          corrDraft,
                          'Correction draft copied to clipboard.',
                          'Clipboard unavailable. Select and copy the draft manually.'
                        )
                      }
                    >
                      Copy draft
                    </button>
                  ) : null}
                </div>
              </form>

              {corrStatus ? (
                <p className="apgr-live-status" role="status" aria-live="polite">
                  {corrStatus}
                </p>
              ) : null}
              {corrDraft ? <pre className="apgr-pre">{corrDraft}</pre> : null}
            </section>
          </section>
        </>
      )}
    </main>
  );
}