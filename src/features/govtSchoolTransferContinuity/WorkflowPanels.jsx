/**
 * @file WorkflowPanels.jsx
 * @description Reusable accessible panels for point-of-use source provenance,
 * jurisdiction authority chains, document checklists, status explanations,
 * source freshness registry, and privacy-safe packet/correction drafts (#6898).
 */

import { Component, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AUTHORITY_LEVEL_META,
  AUTHORITY_LEVEL_ORDER,
  FRESHNESS_STATUS_META,
  FRESHNESS_STATUSES,
  isSafeOfficialUrl,
} from './schemas.js';
import {
  ALLOWED_CORRECTION_ISSUE_TYPES,
  PROHIBITED_DATA_LIST,
  PUBLIC_DRAFT_NOTICE,
  buildPublicSafeCorrectionReport,
  buildSafePacketText,
  validateFreeTextField,
} from './privacy.js';
import { STATE_UT_OPTIONS, STATUS_EXPLANATIONS } from './catalog.js';
import { filterSourceRegistry } from './workflowEngine.js';

const FRESHNESS_GLYPHS = Object.freeze({
  [FRESHNESS_STATUSES.VERIFIED]: '✓',
  [FRESHNESS_STATUSES.STALE]: '!',
  [FRESHNESS_STATUSES.CONFLICTING]: '⚠',
  [FRESHNESS_STATUSES.INCOMPLETE]: '?',
  [FRESHNESS_STATUSES.UNAVAILABLE]: '—',
  [FRESHNESS_STATUSES.SUPERSEDED]: '↺',
});

const REQUIREMENT_LABELS = Object.freeze({
  required: { label: 'Required', tone: 'danger' },
  conditional: { label: 'Conditional', tone: 'warn' },
  recommended: { label: 'Recommended', tone: 'info' },
  verify_locally: { label: 'Verify locally', tone: 'muted' },
});

const CORRECTION_TYPE_LABELS = Object.freeze({
  outdated_circular: 'Outdated circular or date',
  broken_official_link: 'Broken or moved official link',
  conflicting_rule: 'Conflicting official notices',
  missing_local_authority: 'Missing state/district/local-body portal',
  wrong_geography: 'Incorrect geography or authority mapping',
  accessibility_or_clarity: 'Accessibility or plain-language issue',
});

export class WorkspaceErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  handleReset = () => {
    this.setState({ hasError: false });
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <section className="gstc-banner gstc-banner--danger" role="alert">
          <p className="gstc-banner-title">Unable to render this workflow section</p>
          <p>
            An unexpected display error occurred. Your session data has not been sent anywhere.
            You can retry rendering or clear the local session state.
          </p>
          <div className="gstc-btn-row">
            <button type="button" className="gstc-btn gstc-btn--primary" onClick={this.handleReset}>
              Retry workspace
            </button>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

export function FreshnessBadge({ freshness }) {
  if (!freshness) return null;
  const glyph = FRESHNESS_GLYPHS[freshness.id] || '?';
  return (
    <span className={`gstc-badge gstc-badge--${freshness.tone || 'muted'}`}>
      <span aria-hidden="true">{glyph}</span>
      <span>{freshness.label}</span>
    </span>
  );
}

export function SourceMetaInline({ source, isOffline = false, onReportSource = null }) {
  if (!source) {
    return (
      <div className="gstc-source-meta">
        <span className="gstc-badge gstc-badge--muted">No source linked — verify locally</span>
      </div>
    );
  }

  const urlCheck = source.sourceUrl ? isSafeOfficialUrl(source.sourceUrl) : { safe: false };
  const canLink = Boolean(urlCheck.safe && urlCheck.normalizedUrl);

  return (
    <div className="gstc-source-meta" aria-label={`Source details for ${source.title}`}>
      <div className="gstc-source-meta-grid">
        <FreshnessBadge freshness={source.freshness} />
        <span>
          <strong>Authority:</strong> {source.issuingAuthority}
        </span>
        <span>
          <strong>Geography:</strong> {source.applicableGeography}
        </span>
      </div>
      <div className="gstc-source-meta-grid">
        <span>
          <strong>Version:</strong> {source.ruleVersion}
        </span>
        <span>
          <strong>Last verified:</strong> {source.lastVerified || 'Not yet verified'}
        </span>
        {canLink ? (
          <a
            href={urlCheck.normalizedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="gstc-link"
          >
            {source.sourceTitle || 'Official portal'}
            <span className="gstc-sr-only"> (opens external official portal in new tab)</span>
          </a>
        ) : (
          <span>
            <strong>Link:</strong> Unavailable online — confirm at local office
          </span>
        )}
        {isOffline && canLink && (
          <span className="gstc-badge gstc-badge--warn">Offline: portal link requires connection</span>
        )}
        {typeof onReportSource === 'function' && (
          <button
            type="button"
            className="gstc-btn"
            aria-label={`Flag issue with ${source.title}`}
            onClick={() => onReportSource(source)}
          >
            Flag issue
          </button>
        )}
      </div>
      {source.freshness?.requiresVerification && (
        <p style={{ margin: '0.35rem 0 0' }}>
          <strong>Note:</strong> {source.freshness.summary}
        </p>
      )}
    </div>
  );
}

export function AuthorityMatrixPanel({ result, isOffline, onReportSource }) {
  return (
    <section aria-labelledby="gstc-authority-heading">
      <h2 id="gstc-authority-heading" className="gstc-section-heading">
        4-Tier Authority Matrix (Central, State/UT, District, Local Body)
      </h2>
      <p className="gstc-section-intro">
        School transfer responsibilities are split across four public layers. Rules from one layer
        or State are never merged into another without labelling their boundary.
      </p>

      {result.statusAdvisory && (
        <div
          className={`gstc-banner gstc-banner--${result.statusAdvisory.tone}`}
          role="status"
          aria-live="polite"
        >
          <p className="gstc-banner-title">{result.statusAdvisory.title}</p>
          <p>{result.statusAdvisory.body}</p>
        </div>
      )}

      <div className="gstc-grid gstc-grid--wide" style={{ marginTop: '1rem' }}>
        {result.authorityChain.map((tier) => (
          <article key={tier.level} className="gstc-card">
            <div className="gstc-doc-header">
              <span className="gstc-badge gstc-badge--info">{tier.levelLabel}</span>
              <FreshnessBadge freshness={tier.freshness} />
            </div>
            <h3 style={{ marginTop: '0.6rem', marginBottom: '0.35rem' }}>{tier.authorityName}</h3>
            <p style={{ margin: '0 0 0.5rem' }}>{tier.roleSummary}</p>
            <p className="gstc-hint">
              <strong>Applicable scope:</strong> {tier.applicableGeography}
            </p>
            {tier.level === 'state' && tier.destinationProfile && (
              <div className="gstc-banner gstc-banner--info" style={{ marginTop: '0.6rem' }}>
                <p className="gstc-banner-title">Origin vs. Destination State Variation</p>
                <p>
                  <strong>Origin ({tier.originProfile.state}):</strong> {tier.originProfile.emisNote}
                </p>
                <p>
                  <strong>Destination ({tier.destinationProfile.state}):</strong>{' '}
                  {tier.destinationProfile.emisNote}
                </p>
              </div>
            )}
            <SourceMetaInline
              source={tier.primarySource}
              isOffline={isOffline}
              onReportSource={onReportSource}
            />
            {tier.secondarySource && tier.secondarySource.id !== tier.primarySource?.id && (
              <SourceMetaInline
                source={tier.secondarySource}
                isOffline={isOffline}
                onReportSource={onReportSource}
              />
            )}
          </article>
        ))}
      </div>

      {result.dataQualityAlerts.length > 0 && (
        <section className="gstc-card" style={{ marginTop: '1.25rem' }} aria-labelledby="gstc-alerts-heading">
          <h3 id="gstc-alerts-heading">Data Quality, Staleness & Conflict Alerts for Your Scenario</h3>
          <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
            {result.dataQualityAlerts.map((alert) => (
              <li key={alert.id} style={{ marginBottom: '0.45rem' }}>
                <strong>[{alert.severity.toUpperCase()}] {alert.title}:</strong> {alert.detail}
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}

export function ProcessAndStatusPanel({ result, isOffline, onReportSource }) {
  return (
    <div style={{ display: 'grid', gap: '1.5rem', marginTop: '1.5rem' }}>
      <section aria-labelledby="gstc-stages-heading">
        <h2 id="gstc-stages-heading" className="gstc-section-heading">
          Official Process Stages
        </h2>
        <p className="gstc-section-intro">
          Follow each stage sequentially. Keep dated acknowledgements privately offline — Civic Help
          Setu does not submit requests or show live portal tracking.
        </p>
        <ol className="gstc-timeline">
          {result.stages.map((stage) => (
            <li key={stage.id} className="gstc-card">
              <div className="gstc-doc-header">
                <h3 style={{ margin: 0 }}>
                  Stage {stage.stepNumber}: {stage.title}
                </h3>
                <span className="gstc-badge gstc-badge--info">{stage.statusLabel}</span>
              </div>
              <p style={{ margin: '0.45rem 0 0.25rem' }}>
                <strong>Responsible office:</strong> {stage.authorityName}
              </p>
              <p style={{ margin: '0 0 0.25rem' }}>
                <strong>What to do:</strong> {stage.entryCheck}
              </p>
              <p style={{ margin: 0 }}>
                <strong>Keep as proof:</strong> {stage.exitEvidence}
              </p>
              <SourceMetaInline
                source={stage.source}
                isOffline={isOffline}
                onReportSource={onReportSource}
              />
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="gstc-status-heading">
        <h2 id="gstc-status-heading" className="gstc-section-heading">
          Status Explanations (What Official Terms Mean)
        </h2>
        <div className="gstc-grid">
          {STATUS_EXPLANATIONS.map((item) => (
            <article key={item.id} className="gstc-card">
              <span className="gstc-badge gstc-badge--muted">{item.badge}</span>
              <h3 style={{ marginTop: '0.5rem', marginBottom: '0.35rem' }}>{item.label}</h3>
              <p style={{ margin: '0 0 0.4rem' }}>{item.meaning}</p>
              <p style={{ margin: '0 0 0.35rem' }}>
                <strong>Next safe step:</strong> {item.nextSafeStep}
              </p>
              <p className="gstc-hint">
                <strong>Common misconception:</strong> {item.misconception}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="gstc-escalation-heading">
        <h2 id="gstc-escalation-heading" className="gstc-section-heading">
          Safe Escalation Pathway
        </h2>
        <p className="gstc-section-intro">
          Escalate step-by-step using dated written records. Note that CPGRAMS applies to central
          bodies (e.g., KVS/CBSE/NIOS), while State government schools normally belong under State
          education offices, State grievance portals, or State RTI channels.
        </p>
        <div className="gstc-grid">
          {result.escalations.map((step) => (
            <article key={step.tier} className="gstc-card">
              <span className="gstc-badge gstc-badge--info">{step.levelLabel}</span>
              <h3 style={{ marginTop: '0.5rem', marginBottom: '0.35rem' }}>{step.authorityName}</h3>
              <p style={{ margin: '0 0 0.35rem' }}>
                <strong>When to use:</strong> {step.whenToUse}
              </p>
              <p style={{ margin: 0 }}>
                <strong>Action:</strong> {step.action}
              </p>
              <SourceMetaInline
                source={step.source}
                isOffline={isOffline}
                onReportSource={onReportSource}
              />
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function DocumentChecklistPanel({
  result,
  checkedDocIds,
  onToggleDoc,
  isOffline,
  onReportSource,
}) {
  const [reqFilter, setReqFilter] = useState('all');
  const filterId = useId();

  const filteredDocs = useMemo(
    () =>
      result.documents.filter((doc) => reqFilter === 'all' || doc.requirementLevel === reqFilter),
    [result.documents, reqFilter],
  );

  const completedCount = result.documents.filter((doc) => Boolean(checkedDocIds[doc.id])).length;

  return (
    <section aria-labelledby="gstc-docs-heading">
      <h2 id="gstc-docs-heading" className="gstc-section-heading">
        Tailored Document Preparation Checklist
      </h2>
      <p className="gstc-section-intro">
        This checklist adapts to your transfer scope, grade stage, school management, and continuity
        flags. Do not upload sensitive student documents here; use checkboxes purely to track your
        offline folder.
      </p>

      <div className="gstc-filter-bar">
        <div>
          <label htmlFor={filterId} className="gstc-label">
            Filter by requirement level
          </label>
          <select
            id={filterId}
            className="gstc-select"
            value={reqFilter}
            onChange={(e) => setReqFilter(e.target.value)}
          >
            <option value="all">All items ({result.documents.length})</option>
            <option value="required">Required</option>
            <option value="conditional">Conditional</option>
            <option value="recommended">Recommended</option>
            <option value="verify_locally">Verify locally</option>
          </select>
        </div>
        <div className="gstc-banner gstc-banner--ok" role="status" aria-live="polite" style={{ margin: 0 }}>
          <strong>Checklist progress:</strong> {completedCount} of {result.documents.length} prepared
        </div>
      </div>

      {filteredDocs.length === 0 ? (
        <div className="gstc-empty" role="status">
          <p>No document items match the selected filter.</p>
          <button type="button" className="gstc-btn" onClick={() => setReqFilter('all')}>
            Reset document filter
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '0.9rem' }}>
          {filteredDocs.map((doc) => {
            const reqMeta = REQUIREMENT_LABELS[doc.requirementLevel] || REQUIREMENT_LABELS.verify_locally;
            const checked = Boolean(checkedDocIds[doc.id]);
            return (
              <article key={doc.id} className="gstc-card gstc-doc-item">
                <div className="gstc-doc-header">
                  <label className="gstc-doc-check">
                    <input
                      type="checkbox"
                      className="gstc-checkbox"
                      checked={checked}
                      onChange={() => onToggleDoc(doc.id)}
                    />
                    <span className="gstc-choice-title">{doc.title}</span>
                  </label>
                  <span className={`gstc-badge gstc-badge--${reqMeta.tone}`}>{reqMeta.label}</span>
                </div>
                <p style={{ margin: 0 }}>
                  <strong>Why needed:</strong> {doc.whyNeeded}
                </p>
                <p style={{ margin: 0 }}>
                  <strong>Issuing / checking office:</strong> {doc.issuingAuthority}
                </p>
                <p className="gstc-hint" style={{ margin: 0 }}>
                  <strong>Privacy tip:</strong> {doc.privacyTip}
                </p>
                <SourceMetaInline
                  source={doc.source}
                  isOffline={isOffline}
                  onReportSource={onReportSource}
                />
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function SourceRegistryPanel({
  sourceRecords,
  referenceDate,
  isOffline,
  onReportSource,
}) {
  const [query, setQuery] = useState('');
  const [authorityLevel, setAuthorityLevel] = useState('all');
  const [freshnessStatus, setFreshnessStatus] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');

  const queryId = useId();
  const levelId = useId();
  const freshId = useId();
  const stateId = useId();

  const matches = useMemo(
    () =>
      filterSourceRegistry(
        sourceRecords,
        { query, authorityLevel, freshnessStatus, stateFilter },
        referenceDate,
      ),
    [sourceRecords, query, authorityLevel, freshnessStatus, stateFilter, referenceDate],
  );

  const resetFilters = () => {
    setQuery('');
    setAuthorityLevel('all');
    setFreshnessStatus('all');
    setStateFilter('all');
  };

  return (
    <section aria-labelledby="gstc-sources-heading">
      <h2 id="gstc-sources-heading" className="gstc-section-heading">
        Official Source Registry & Freshness Audit
      </h2>
      <p className="gstc-section-intro">
        Every reference shows its issuing authority, applicable geography, notice/rule version,
        last-verified date, and verification state against reference date {referenceDate} (stale
        threshold: 180 days).
      </p>

      <div className="gstc-filter-bar">
        <div>
          <label htmlFor={queryId} className="gstc-label">
            Search sources
          </label>
          <input
            id={queryId}
            type="search"
            className="gstc-input"
            placeholder="e.g. RTE, UDISE, Delhi, countersignature"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor={levelId} className="gstc-label">
            Authority tier
          </label>
          <select
            id={levelId}
            className="gstc-select"
            value={authorityLevel}
            onChange={(e) => setAuthorityLevel(e.target.value)}
          >
            <option value="all">All tiers</option>
            {AUTHORITY_LEVEL_ORDER.map((id) => (
              <option key={id} value={id}>
                {AUTHORITY_LEVEL_META[id].label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={freshId} className="gstc-label">
            Freshness status
          </label>
          <select
            id={freshId}
            className="gstc-select"
            value={freshnessStatus}
            onChange={(e) => setFreshnessStatus(e.target.value)}
          >
            <option value="all">All statuses</option>
            {Object.values(FRESHNESS_STATUSES).map((id) => (
              <option key={id} value={id}>
                {FRESHNESS_STATUS_META[id].label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={stateId} className="gstc-label">
            State / UT filter
          </label>
          <select
            id={stateId}
            className="gstc-select"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
          >
            <option value="all">All States & Central</option>
            <option value="OTHER">Unindexed State / UT Gap</option>
            {STATE_UT_OPTIONS.map((state) => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="gstc-hint" role="status" aria-live="polite" style={{ marginBottom: '0.85rem' }}>
        Showing {matches.length} of {sourceRecords.length} source record
        {sourceRecords.length === 1 ? '' : 's'}.
      </p>

      {matches.length === 0 ? (
        <div className="gstc-empty" role="status">
          <p>No official source records match your search or filters.</p>
          <button type="button" className="gstc-btn gstc-btn--primary" onClick={resetFilters}>
            Reset source filters
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '0.9rem' }}>
          {matches.map((src) => (
            <article key={src.id} className="gstc-card">
              <div className="gstc-doc-header">
                <h3 style={{ margin: 0 }}>{src.title}</h3>
                <span className="gstc-badge gstc-badge--info">
                  {AUTHORITY_LEVEL_META[src.authorityLevel]?.shortLabel || src.authorityLevel}
                </span>
              </div>
              <p style={{ margin: '0.45rem 0 0.25rem' }}>{src.summary}</p>
              <p className="gstc-hint" style={{ margin: 0 }}>
                <strong>Caveat:</strong> {src.caveat}
              </p>
              {Array.isArray(src.amendmentHistory) && src.amendmentHistory.length > 0 && (
                <details style={{ marginTop: '0.55rem' }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                    Version history ({src.amendmentHistory.length})
                  </summary>
                  <ul style={{ marginTop: '0.35rem', paddingLeft: '1.2rem' }}>
                    {src.amendmentHistory.map((item) => (
                      <li key={`${src.id}-${item.version}`}>
                        <strong>{item.version}</strong> ({item.date}): {item.note}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <SourceMetaInline
                source={src}
                isOffline={isOffline}
                onReportSource={onReportSource}
              />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function CorrectionAndPacketPanel({
  input,
  result,
  checkedDocIds,
  generalNote,
  onChangeGeneralNote,
  sourceRecords,
  selectedReportSourceId,
  onSelectReportSourceId,
  correctionDrafts,
  onSaveCorrectionDraft,
  onRemoveCorrectionDraft,
  referenceDate,
  focusCorrectionSignal = 0,
  resetSignal = 0,
}) {
  const [issueType, setIssueType] = useState('outdated_circular');
  const [applicableGeography, setApplicableGeography] = useState('');
  const [summary, setSummary] = useState('');
  const [suggestedUrl, setSuggestedUrl] = useState('');
  const [draftErrors, setDraftErrors] = useState({});
  const [packetStatus, setPacketStatus] = useState(null);
  const [draftStatus, setDraftStatus] = useState(null);
  const [actionError, setActionError] = useState(null);

  const srcSelectRef = useRef(null);
  const draftErrorRef = useRef(null);

  const noteId = useId();
  const srcSelectId = useId();
  const typeId = useId();
  const geoId = useId();
  const sumId = useId();
  const urlId = useId();

  useEffect(() => {
    if (focusCorrectionSignal > 0) {
      srcSelectRef.current?.focus();
    }
  }, [focusCorrectionSignal]);

  useEffect(() => {
    if (resetSignal > 0) {
      setIssueType('outdated_circular');
      setApplicableGeography('');
      setSummary('');
      setSuggestedUrl('');
      setDraftErrors({});
      setPacketStatus(null);
      setDraftStatus(null);
      setActionError(null);
    }
  }, [resetSignal]);

  const noteValidation = useMemo(
    () => validateFreeTextField('Personal reminder note', generalNote, { maxLength: 600 }),
    [generalNote],
  );

  const packetText = useMemo(
    () =>
      buildSafePacketText({
        input,
        result,
        checkedDocIds,
        generalNote,
        referenceDate,
      }),
    [input, result, checkedDocIds, generalNote, referenceDate],
  );

  const handleCopyPacket = async () => {
    setActionError(null);
    setPacketStatus(null);
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(packetText);
      setPacketStatus('Redacted preparation summary copied to clipboard.');
    } catch {
      setActionError(
        'Automatic clipboard copy is unavailable in this browser. Select and copy the text box below manually.',
      );
    }
  };

  const handleDownloadPacket = () => {
    setActionError(null);
    setPacketStatus(null);
    try {
      if (typeof URL.createObjectURL !== 'function') {
        throw new Error('Download unavailable');
      }
      const blob = new Blob([packetText], { type: 'text/plain;charset=utf-8' });
      const href = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = href;
      anchor.download = `school-transfer-packet-${referenceDate}.txt`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(href);
      setPacketStatus('Downloaded redacted plain-text preparation summary.');
    } catch {
      setActionError(
        'File download failed in this environment. Copy the summary directly from the preview below.',
      );
    }
  };

  const handleSubmitCorrection = (event) => {
    event.preventDefault();
    setDraftStatus(null);
    const sourceRecord =
      sourceRecords.find((item) => item.id === selectedReportSourceId) || null;
    const outcome = buildPublicSafeCorrectionReport(
      {
        sourceId: selectedReportSourceId || 'general-workflow',
        issueType,
        applicableGeography,
        summary,
        suggestedReferenceUrl: suggestedUrl,
      },
      sourceRecord,
      { now: referenceDate },
    );

    if (!outcome.ok) {
      setDraftErrors(outcome.errors);
      draftErrorRef.current?.focus();
      return;
    }

    setDraftErrors({});
    onSaveCorrectionDraft(outcome.report);
    setApplicableGeography('');
    setSummary('');
    setSuggestedUrl('');
    setDraftStatus(
      'Saved public-safe local correction draft. It is NOT published automatically and stays on this device only.',
    );
  };

  const draftErrorEntries = Object.entries(draftErrors);

  return (
    <div style={{ display: 'grid', gap: '1.5rem' }}>
      <section className="gstc-card" aria-labelledby="gstc-packet-heading">
        <h2 id="gstc-packet-heading">Personal Preparation Packet (Local Only)</h2>
        <p className="gstc-hint">
          Add non-sensitive reminders only (for example, office hours or questions to ask the DEO).
          Any detected sensitive identifiers are blocked in warnings and automatically redacted in
          exports.
        </p>

        <div className="gstc-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor={noteId} className="gstc-label">
            Non-sensitive reminder note (optional)
          </label>
          <textarea
            id={noteId}
            className="gstc-textarea"
            value={generalNote}
            onChange={(e) => onChangeGeneralNote(e.target.value)}
            aria-invalid={!noteValidation.valid}
            aria-describedby={`${noteId}-feedback`}
            placeholder="Example: Ask destination school whether DigiLocker copy is accepted."
          />
          <div id={`${noteId}-feedback`}>
            {!noteValidation.valid && (
              <span className="gstc-error-text" role="alert">
                {noteValidation.error}
              </span>
            )}
            {noteValidation.warnings.map((w) => (
              <span key={w} className="gstc-warn-text">
                {w}
              </span>
            ))}
          </div>
        </div>

        <div className="gstc-btn-row">
          <button type="button" className="gstc-btn gstc-btn--primary" onClick={handleCopyPacket}>
            Copy safe summary
          </button>
          <button type="button" className="gstc-btn" onClick={handleDownloadPacket}>
            Download .txt summary
          </button>
          <button type="button" className="gstc-btn" onClick={() => window.print()}>
            Print packet
          </button>
        </div>

        {packetStatus && (
          <div className="gstc-banner gstc-banner--ok" role="status" aria-live="polite">
            <p>{packetStatus}</p>
          </div>
        )}
        {actionError && (
          <div className="gstc-banner gstc-banner--danger" role="alert">
            <p>{actionError}</p>
          </div>
        )}

        <pre className="gstc-pre" style={{ marginTop: '0.9rem' }} tabIndex={0} aria-label="Safe export packet preview">
          {packetText}
        </pre>
      </section>

      <section className="gstc-card" aria-labelledby="gstc-correction-heading">
        <h2 id="gstc-correction-heading">Draft a Source Correction Report (Not Published)</h2>
        <div className="gstc-banner gstc-banner--warn">
          <p className="gstc-banner-title">Privacy Gate Active</p>
          <p>{PUBLIC_DRAFT_NOTICE}</p>
          <p className="gstc-hint" style={{ marginTop: '0.35rem' }}>
            <strong>Never include:</strong> {PROHIBITED_DATA_LIST.join(' · ')}
          </p>
        </div>

        <form onSubmit={handleSubmitCorrection} noValidate style={{ marginTop: '1rem' }}>
          {draftErrorEntries.length > 0 && (
            <div
              ref={draftErrorRef}
              tabIndex={-1}
              className="gstc-banner gstc-banner--danger"
              role="alert"
            >
              <p className="gstc-banner-title">
                Please fix {draftErrorEntries.length} issue
                {draftErrorEntries.length === 1 ? '' : 's'} before saving this local draft
              </p>
              <ul>
                {draftErrorEntries.map(([field, message]) => (
                  <li key={field}>{message}</li>
                ))}
              </ul>
            </div>
          )}

          {draftStatus && (
            <div className="gstc-banner gstc-banner--ok" role="status" aria-live="polite">
              <p>{draftStatus}</p>
            </div>
          )}

          <div className="gstc-grid">
            <div className="gstc-field">
              <label htmlFor={srcSelectId} className="gstc-label">
                Source record to flag
              </label>
              <select
                ref={srcSelectRef}
                id={srcSelectId}
                className="gstc-select"
                value={selectedReportSourceId}
                onChange={(e) => onSelectReportSourceId(e.target.value)}
              >
                <option value="general-workflow">General workflow guidance</option>
                {sourceRecords.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="gstc-field">
              <label htmlFor={typeId} className="gstc-label">
                Issue category
              </label>
              <select
                id={typeId}
                className="gstc-select"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
                aria-invalid={Boolean(draftErrors.issueType)}
                aria-describedby={draftErrors.issueType ? `${typeId}-err` : undefined}
              >
                {ALLOWED_CORRECTION_ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {CORRECTION_TYPE_LABELS[type] || type}
                  </option>
                ))}
              </select>
              {draftErrors.issueType && (
                <span id={`${typeId}-err`} className="gstc-error-text" role="alert">
                  {draftErrors.issueType}
                </span>
              )}
            </div>
          </div>

          <div className="gstc-field">
            <label htmlFor={geoId} className="gstc-label">
              Applicable State / District / Local Body (general geography only)
            </label>
            <input
              id={geoId}
              type="text"
              className="gstc-input"
              value={applicableGeography}
              onChange={(e) => setApplicableGeography(e.target.value)}
              aria-invalid={Boolean(draftErrors.applicableGeography)}
              aria-describedby={draftErrors.applicableGeography ? `${geoId}-err` : undefined}
              placeholder="Example: Pune Municipal area, Maharashtra"
            />
            {draftErrors.applicableGeography && (
              <span id={`${geoId}-err`} className="gstc-error-text" role="alert">
                {draftErrors.applicableGeography}
              </span>
            )}
          </div>

          <div className="gstc-field">
            <label htmlFor={sumId} className="gstc-label">
              What needs correction or updating?
            </label>
            <textarea
              id={sumId}
              className="gstc-textarea"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              aria-invalid={Boolean(draftErrors.summary)}
              aria-describedby={draftErrors.summary ? `${sumId}-err` : undefined}
              placeholder="Describe the outdated circular, moved link, or conflicting rule without naming students or sharing IDs."
            />
            {draftErrors.summary && (
              <span id={`${sumId}-err`} className="gstc-error-text" role="alert">
                {draftErrors.summary}
              </span>
            )}
          </div>

          <div className="gstc-field">
            <label htmlFor={urlId} className="gstc-label">
              Updated official HTTPS link (.gov.in / .nic.in / .edu.in / .ac.in, optional)
            </label>
            <input
              id={urlId}
              type="url"
              className="gstc-input"
              value={suggestedUrl}
              onChange={(e) => setSuggestedUrl(e.target.value)}
              aria-invalid={Boolean(draftErrors.suggestedReferenceUrl)}
              aria-describedby={draftErrors.suggestedReferenceUrl ? `${urlId}-err` : undefined}
              placeholder="https://example.gov.in/circular"
            />
            {draftErrors.suggestedReferenceUrl && (
              <span id={`${urlId}-err`} className="gstc-error-text" role="alert">
                {draftErrors.suggestedReferenceUrl}
              </span>
            )}
          </div>

          <button type="submit" className="gstc-btn gstc-btn--primary">
            Validate & save local draft
          </button>
        </form>

        <div style={{ marginTop: '1.25rem' }}>
          <h3>Saved Local Correction Drafts ({correctionDrafts.length})</h3>
          {correctionDrafts.length === 0 ? (
            <div className="gstc-empty">
              <p>No local correction drafts created yet.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {correctionDrafts.map((draft, index) => (
                <article key={`${draft.draftId}-${index}`} className="gstc-card">
                  <div className="gstc-doc-header">
                    <strong>{draft.sourceTitle}</strong>
                    <span className="gstc-badge gstc-badge--info">Local Draft — Not Published</span>
                  </div>
                  <p style={{ margin: '0.35rem 0 0.25rem' }}>
                    <strong>Category:</strong> {CORRECTION_TYPE_LABELS[draft.issueType] || draft.issueType} ·{' '}
                    <strong>Geography:</strong> {draft.applicableGeography}
                  </p>
                  <p style={{ margin: '0 0 0.35rem' }}>{draft.summary}</p>
                  {draft.suggestedReferenceUrl && (
                    <p style={{ margin: '0 0 0.35rem' }}>
                      <strong>Suggested official URL:</strong> {draft.suggestedReferenceUrl}
                    </p>
                  )}
                  {Array.isArray(draft.warnings) && draft.warnings.length > 0 && (
                    <ul className="gstc-warn-text" style={{ margin: '0 0 0.45rem', paddingLeft: '1.1rem' }}>
                      {draft.warnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  )}
                  <button
                    type="button"
                    className="gstc-btn gstc-btn--danger"
                    onClick={() => onRemoveCorrectionDraft(index)}
                  >
                    Remove draft
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
