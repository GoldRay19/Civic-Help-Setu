/**
 * @file WorkflowPanels.jsx
 * @description Accessible, responsive panels for Issue #6891:
 * Decision Guide, Cross-Department Matrix, Documents & Statuses, Sources & Correction Report,
 * and Privacy & Storage.
 */

import { useMemo, useState } from 'react';
import {
  CARD_STATUSES,
  CORRECTION_CATEGORIES,
  GEOGRAPHY_SETTINGS,
  PERCENTAGE_BANDS,
  SERVICE_TRACKS,
  VERIFICATION_STATUS_META,
} from './schema.js';
import {
  CROSS_DEPARTMENT_MATRIX,
  DATA_GAPS_REGISTER,
  DOCUMENT_VARIANTS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './sources.js';
import {
  detectSensitiveData,
  getSafeOfficialUrl,
  maskReferenceId,
  redactSensitiveText,
} from './privacy.js';
import {
  buildCorrectionDraft,
  buildPreparationPacket,
  buildPublicSourcesCsv,
  evaluateSourceFreshness,
  filterSourcesCatalog,
  getApplicableChecklist,
  getSourceById,
  searchStatusExplanations,
} from './workflowEngine.js';

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

function FreshnessBadge({ freshness, status }) {
  const safeStatus = VERIFICATION_STATUS_META[status] ? status : 'unverified';
  return (
    <span className={`udid6891-badge udid6891-badge--${freshness.freshnessState || safeStatus}`}>
      {freshness.badgeLabel}
    </span>
  );
}

function SourceCard({ source, asOfDate, isOnline, onReportSource }) {
  const freshness = source.freshness || evaluateSourceFreshness(source, asOfDate);
  const safeUrl = getSafeOfficialUrl(source.url);

  return (
    <article className="udid6891-source-card" aria-label={source.title}>
      <div className="udid6891-source-card__top">
        <div>
          <h4 className="udid6891-source-card__title">{source.title}</h4>
          <p className="udid6891-muted">
            <strong>Authority:</strong> {source.authority}
          </p>
        </div>
        <FreshnessBadge freshness={freshness} status={source.verificationStatus} />
      </div>

      <dl className="udid6891-meta-grid">
        <div>
          <dt>Geography</dt>
          <dd>
            {source.jurisdictionLevel} — {source.geography}
          </dd>
        </div>
        <div>
          <dt>Rule / Notice Version</dt>
          <dd>{source.ruleOrNoticeVersion}</dd>
        </div>
        <div>
          <dt>Last Verified</dt>
          <dd>{source.lastVerifiedDate || 'Not recorded'}</dd>
        </div>
        <div>
          <dt>Publication Date</dt>
          <dd>{source.publicationDate || 'Not pinned (verify circular)'}</dd>
        </div>
      </dl>

      <p>{source.summary}</p>
      <p className="udid6891-note-line">
        <strong>Fees:</strong> {source.feeNote}
      </p>
      <p className="udid6891-note-line">
        <strong>Timelines:</strong> {source.slaNote}
      </p>

      {(freshness.needsCaution || source.conflictOrGapNote) && (
        <div className="udid6891-callout udid6891-callout--warn" role="note">
          <strong>Transparency note:</strong> {source.conflictOrGapNote || freshness.reason}
        </div>
      )}

      <div className="udid6891-source-card__actions">
        {safeUrl ? (
          <a
            className="udid6891-btn udid6891-btn--primary"
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {isOnline ? 'Open official portal' : 'Official URL (offline)'}
          </a>
        ) : (
          <span className="udid6891-muted" aria-label="No vetted HTTPS link">
            No vetted HTTPS link available (see transparency note).
          </span>
        )}
        <button
          type="button"
          className="udid6891-btn udid6891-btn--ghost"
          onClick={() => onReportSource(source.id)}
        >
          Report incorrect info
        </button>
      </div>
    </article>
  );
}

export function DecisionGuidePanel({
  form,
  validationErrors,
  routing,
  asOfDate,
  isOnline,
  onFieldChange,
  onApplyRouting,
  onLoadSample,
  onReportSource,
}) {
  return (
    <div className="udid6891-panel-stack">
      <section className="udid6891-card" aria-labelledby="udid6891-wizard-heading">
        <div className="udid6891-card__header">
          <div>
            <h2 id="udid6891-wizard-heading">Guided Decision Points</h2>
            <p className="udid6891-muted">
              Choose your service track, geography, and current certificate status. All routing runs locally in your browser.
            </p>
          </div>
          <button
            type="button"
            className="udid6891-btn udid6891-btn--secondary"
            onClick={onLoadSample}
          >
            Load synthetic example
          </button>
        </div>

        <form onSubmit={onApplyRouting} noValidate className="udid6891-form-grid">
          <div className="udid6891-field">
            <label htmlFor="udid6891-track">Service track *</label>
            <select
              id="udid6891-track"
              value={form.track}
              onChange={(e) => onFieldChange('track', e.target.value)}
              aria-invalid={Boolean(validationErrors.track)}
              aria-describedby={validationErrors.track ? 'udid6891-track-err' : undefined}
            >
              {SERVICE_TRACKS.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.label}
                </option>
              ))}
            </select>
            {validationErrors.track && (
              <span id="udid6891-track-err" className="udid6891-error" role="alert">
                {validationErrors.track}
              </span>
            )}
          </div>

          <div className="udid6891-field">
            <label htmlFor="udid6891-state">State / Union Territory *</label>
            <select
              id="udid6891-state"
              value={form.stateCode}
              onChange={(e) => onFieldChange('stateCode', e.target.value)}
              aria-invalid={Boolean(validationErrors.stateCode)}
              aria-describedby={validationErrors.stateCode ? 'udid6891-state-err' : undefined}
            >
              {STATE_PROFILES.map((state) => (
                <option key={state.code} value={state.code}>
                  {state.name}
                </option>
              ))}
            </select>
            {validationErrors.stateCode && (
              <span id="udid6891-state-err" className="udid6891-error" role="alert">
                {validationErrors.stateCode}
              </span>
            )}
          </div>

          <div className="udid6891-field">
            <label htmlFor="udid6891-geography">Local-body setting *</label>
            <select
              id="udid6891-geography"
              value={form.geography}
              onChange={(e) => onFieldChange('geography', e.target.value)}
              aria-invalid={Boolean(validationErrors.geography)}
            >
              {GEOGRAPHY_SETTINGS.map((geo) => (
                <option key={geo.id} value={geo.id}>
                  {geo.label}
                </option>
              ))}
            </select>
          </div>

          <div className="udid6891-field">
            <label htmlFor="udid6891-card-status">Current certificate / UDID status *</label>
            <select
              id="udid6891-card-status"
              value={form.cardStatus}
              onChange={(e) => onFieldChange('cardStatus', e.target.value)}
              aria-invalid={Boolean(validationErrors.cardStatus)}
            >
              {CARD_STATUSES.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.label}
                </option>
              ))}
            </select>
          </div>

          <div className="udid6891-field">
            <label htmlFor="udid6891-percentage">Assessed percentage band</label>
            <select
              id="udid6891-percentage"
              value={form.percentageBand}
              onChange={(e) => onFieldChange('percentageBand', e.target.value)}
            >
              {PERCENTAGE_BANDS.map((band) => (
                <option key={band.id} value={band.id}>
                  {band.label}
                </option>
              ))}
            </select>
          </div>

          <div className="udid6891-field">
            <label htmlFor="udid6891-rejection-date">Form-VIII rejection date (optional, YYYY-MM-DD)</label>
            <input
              id="udid6891-rejection-date"
              type="text"
              inputMode="numeric"
              placeholder="e.g. 2026-11-15"
              value={form.rejectionDate}
              onChange={(e) => onFieldChange('rejectionDate', e.target.value)}
              aria-invalid={Boolean(validationErrors.rejectionDate)}
              aria-describedby={validationErrors.rejectionDate ? 'udid6891-rej-err' : 'udid6891-rej-hint'}
            />
            <span id="udid6891-rej-hint" className="udid6891-hint">
              Only for estimating the 90-day Section 59(1) appeal window locally.
            </span>
            {validationErrors.rejectionDate && (
              <span id="udid6891-rej-err" className="udid6891-error" role="alert">
                {validationErrors.rejectionDate}
              </span>
            )}
          </div>

          <div className="udid6891-checkbox-row">
            <input
              id="udid6891-move-toggle"
              type="checkbox"
              checked={form.moveToDifferentState}
              onChange={(e) => onFieldChange('moveToDifferentState', e.target.checked)}
            />
            <label htmlFor="udid6891-move-toggle">Planning a cross-state move or portability check</label>
          </div>

          {form.moveToDifferentState && (
            <div className="udid6891-field">
              <label htmlFor="udid6891-dest-state">Destination State / UT *</label>
              <select
                id="udid6891-dest-state"
                value={form.destinationStateCode}
                onChange={(e) => onFieldChange('destinationStateCode', e.target.value)}
                aria-invalid={Boolean(validationErrors.destinationStateCode)}
              >
                {STATE_PROFILES.map((state) => (
                  <option key={state.code} value={state.code}>
                    {state.name}
                  </option>
                ))}
              </select>
              {validationErrors.destinationStateCode && (
                <span className="udid6891-error" role="alert">
                  {validationErrors.destinationStateCode}
                </span>
              )}
            </div>
          )}

          <div className="udid6891-checkbox-row">
            <input
              id="udid6891-minor-toggle"
              type="checkbox"
              checked={form.isMinor}
              onChange={(e) => onFieldChange('isMinor', e.target.checked)}
            />
            <label htmlFor="udid6891-minor-toggle">Applicant is under 18 (minor / guardian workflow)</label>
          </div>

          <div className="udid6891-form-actions">
            <button type="submit" className="udid6891-btn udid6891-btn--primary">
              Validate &amp; update guidance
            </button>
          </div>
        </form>
      </section>

      {routing.warnings.length > 0 && (
        <section className="udid6891-callout udid6891-callout--warn" aria-label="Important warnings and rule transitions">
          <h3>Important notices, conflicts &amp; transition alerts</h3>
          <ul>
            {routing.warnings.map((warning, idx) => (
              <li key={idx}>{warning}</li>
            ))}
          </ul>
        </section>
      )}

      {routing.appealWindow && (
        <section
          className={`udid6891-callout ${
            routing.appealWindow.status === 'urgent' || routing.appealWindow.status === 'expired'
              ? 'udid6891-callout--danger'
              : 'udid6891-callout--info'
          }`}
          aria-labelledby="udid6891-appeal-heading"
        >
          <h3 id="udid6891-appeal-heading">Section 59(1) 90-Day Appeal Window Estimate</h3>
          <p>
            <strong>{routing.appealWindow.summary}</strong>
          </p>
          <p className="udid6891-muted">{routing.appealWindow.note}</p>
        </section>
      )}

      <section className="udid6891-card" aria-labelledby="udid6891-authority-heading">
        <h3 id="udid6891-authority-heading">
          Jurisdiction Authority Matrix — {routing.state.name} ({routing.geography.label})
        </h3>
        <p className="udid6891-muted">{routing.stateNote}</p>
        <div className="udid6891-table-wrap">
          <table className="udid6891-table">
            <caption>Public authorities across Local, District, State/UT, and Central tiers</caption>
            <thead>
              <tr>
                <th scope="col">Tier</th>
                <th scope="col">Public Authority</th>
                <th scope="col">Geography</th>
                <th scope="col">Responsibility</th>
              </tr>
            </thead>
            <tbody>
              {routing.authorityMatrix.map((row) => (
                <tr key={row.level}>
                  <td>
                    <strong>{row.level}</strong>
                  </td>
                  <td>{row.body}</td>
                  <td>{row.geography}</td>
                  <td>{row.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="udid6891-card" aria-labelledby="udid6891-stages-heading">
        <h3 id="udid6891-stages-heading">Official Process Stages — {routing.track.label}</h3>
        <ol className="udid6891-steps">
          {routing.processStages.map((stage, idx) => (
            <li key={idx}>{stage}</li>
          ))}
        </ol>
      </section>

      <section className="udid6891-card" aria-labelledby="udid6891-escalation-heading">
        <h3 id="udid6891-escalation-heading">Safe Escalation Ladder</h3>
        <ol className="udid6891-escalation">
          {routing.escalationLadder.map((item) => (
            <li key={item.step}>
              <strong>
                Step {item.step}: {item.authority}
              </strong>{' '}
              — {item.when} <span className="udid6891-muted">({item.channel})</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="udid6891-card" aria-labelledby="udid6891-pou-sources-heading">
        <h3 id="udid6891-pou-sources-heading">Official Sources &amp; Freshness (Point of Use)</h3>
        <p className="udid6891-muted">
          Every link below displays its issuing authority, applicable geography, rule/notice version, last-verified date, and freshness badge.
        </p>
        <div className="udid6891-source-grid">
          {routing.relevantSources.map((source) => (
            <SourceCard
              key={source.id}
              source={source}
              asOfDate={asOfDate}
              isOnline={isOnline}
              onReportSource={onReportSource}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

export function CrossDepartmentPanel({ asOfDate, isOnline, onReportSource }) {
  return (
    <div className="udid6891-panel-stack">
      <section className="udid6891-card" aria-labelledby="udid6891-cross-heading">
        <h2 id="udid6891-cross-heading">Cross-Department Service Handoff Matrix</h2>
        <p className="udid6891-muted">
          A UDID card establishes foundational identity and disability certification, but separate ministries, zonal offices, and local bodies still run independent verification queues.
        </p>

        <div className="udid6891-table-wrap">
          <table className="udid6891-table">
            <caption>How UDID connects with other departments and where extra steps remain</caption>
            <thead>
              <tr>
                <th scope="col">Department / Agency</th>
                <th scope="col">Service</th>
                <th scope="col">What UDID Covers</th>
                <th scope="col">Separate Step Required</th>
                <th scope="col">Official Link &amp; Freshness</th>
              </tr>
            </thead>
            <tbody>
              {CROSS_DEPARTMENT_MATRIX.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.department}</strong>
                    <div className="udid6891-muted">{row.jurisdictionSplit}</div>
                  </td>
                  <td>{row.service}</td>
                  <td>{row.udidRole}</td>
                  <td>{row.extraStepRequired}</td>
                  <td>
                    <ul className="udid6891-inline-sources">
                      {row.sourceIds.map((srcId) => {
                        const src = getSourceById(srcId);
                        if (!src) return null;
                        const freshness = evaluateSourceFreshness(src, asOfDate);
                        const safeUrl = getSafeOfficialUrl(src.url);
                        return (
                          <li key={srcId}>
                            <FreshnessBadge freshness={freshness} status={src.verificationStatus} />
                            <div>
                              {safeUrl ? (
                                <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                                  {src.title}
                                </a>
                              ) : (
                                <span>{src.title} (unverified link)</span>
                              )}
                              <div className="udid6891-muted">
                                Verified: {src.lastVerifiedDate || 'missing'} · {src.ruleOrNoticeVersion}
                                {!isOnline ? ' · Offline' : ''}
                              </div>
                              <button
                                type="button"
                                className="udid6891-link-btn"
                                onClick={() => onReportSource(src.id)}
                              >
                                Report outdated/broken
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function PreparationAndStatusPanel({
  sessionState,
  routing,
  asOfDate,
  onToggleCheck,
  onFieldChange,
  onAnnounce,
}) {
  const [statusQuery, setStatusQuery] = useState('');
  const [statusTrack, setStatusTrack] = useState('all');
  const [copyFeedback, setCopyFeedback] = useState('');

  const checklist = useMemo(() => getApplicableChecklist(sessionState.form), [sessionState.form]);
  const completedCount = checklist.filter((item) => Boolean(sessionState.checkedItems[item.id])).length;
  const groupedChecklist = useMemo(() => {
    const groups = new Map();
    for (const item of checklist) {
      if (!groups.has(item.group)) groups.set(item.group, []);
      groups.get(item.group).push(item);
    }
    return [...groups.entries()];
  }, [checklist]);

  const matchingStatuses = useMemo(
    () => searchStatusExplanations(statusQuery, statusTrack),
    [statusQuery, statusTrack]
  );

  const packet = useMemo(
    () => buildPreparationPacket(sessionState, routing, asOfDate),
    [sessionState, routing, asOfDate]
  );

  const noteSensitivity = detectSensitiveData(sessionState.form.privateNotes || '');

  const handleCopyPacket = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      setCopyFeedback('Clipboard unavailable in this browser. Select the packet text manually.');
      return;
    }
    try {
      await navigator.clipboard.writeText(packet.text);
      setCopyFeedback('Redacted preparation packet copied to clipboard.');
      onAnnounce('Redacted preparation packet copied.');
    } catch {
      setCopyFeedback('Could not copy automatically. Select and copy the text below.');
    }
  };

  return (
    <div className="udid6891-panel-stack">
      <section className="udid6891-card" aria-labelledby="udid6891-forms-heading">
        <h2 id="udid6891-forms-heading">RPwD Forms IV–VIII &amp; Color-Coded UDID Bands</h2>
        <div className="udid6891-table-wrap">
          <table className="udid6891-table">
            <caption>Standardized forms under RPwD (Amendment) Rules, 2024</caption>
            <thead>
              <tr>
                <th scope="col">Form / Card</th>
                <th scope="col">Title</th>
                <th scope="col">Band / Type</th>
                <th scope="col">When Used</th>
              </tr>
            </thead>
            <tbody>
              {DOCUMENT_VARIANTS.map((variant) => (
                <tr key={variant.form}>
                  <td>
                    <strong>{variant.form}</strong>
                  </td>
                  <td>{variant.title}</td>
                  <td>{variant.band}</td>
                  <td>{variant.whenUsed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="udid6891-card" aria-labelledby="udid6891-checklist-heading">
        <h3 id="udid6891-checklist-heading">
          Document Preparation Checklist ({completedCount}/{checklist.length} completed)
        </h3>
        <p className="udid6891-muted">
          Track readiness locally without uploading files or entering personal medical identifiers.
        </p>

        {groupedChecklist.map(([groupName, items]) => (
          <fieldset key={groupName} className="udid6891-fieldset">
            <legend>{groupName}</legend>
            {items.map((item) => (
              <label key={item.id} className="udid6891-checkbox-item">
                <input
                  type="checkbox"
                  checked={Boolean(sessionState.checkedItems[item.id])}
                  onChange={() => onToggleCheck(item.id)}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </fieldset>
        ))}

        <div className="udid6891-form-grid udid6891-mt">
          <div className="udid6891-field">
            <label htmlFor="udid6891-ref-input">Optional tracking reference (auto-masked to last 4)</label>
            <input
              id="udid6891-ref-input"
              type="text"
              value={sessionState.form.maskedReference}
              placeholder="e.g. APP-2026-4321"
              onChange={(e) => onFieldChange('maskedReference', e.target.value)}
            />
            {sessionState.form.maskedReference && (
              <span className="udid6891-hint">
                Displayed in packet as: <strong>{maskReferenceId(sessionState.form.maskedReference)}</strong>
              </span>
            )}
          </div>

          <div className="udid6891-field">
            <label htmlFor="udid6891-notes">Non-sensitive personal notes (memory-only; redacted in packet)</label>
            <textarea
              id="udid6891-notes"
              rows={3}
              value={sessionState.form.privateNotes}
              placeholder="Example: Call hospital board desk on Tuesday morning."
              onChange={(e) => onFieldChange('privateNotes', e.target.value)}
            />
            {noteSensitivity.hasSensitiveData && (
              <span className="udid6891-error" role="alert">
                Warning: Detected {noteSensitivity.findings.join(', ')}. It will be automatically redacted in packets and never written to browser storage.
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="udid6891-card" aria-labelledby="udid6891-status-heading">
        <h3 id="udid6891-status-heading">Portal Status Explainer</h3>
        <div className="udid6891-filter-bar">
          <div className="udid6891-field">
            <label htmlFor="udid6891-status-search">Search status wording</label>
            <input
              id="udid6891-status-search"
              type="search"
              placeholder="e.g. Form-VIII, railway, mismatch"
              value={statusQuery}
              onChange={(e) => setStatusQuery(e.target.value)}
            />
          </div>
          <div className="udid6891-field">
            <label htmlFor="udid6891-status-track">Filter by track</label>
            <select
              id="udid6891-status-track"
              value={statusTrack}
              onChange={(e) => setStatusTrack(e.target.value)}
            >
              <option value="all">All service tracks</option>
              {SERVICE_TRACKS.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.shortLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        {matchingStatuses.length === 0 ? (
          <div className="udid6891-empty" role="status">
            <p>No status explanations matched your current search or filter.</p>
            <button
              type="button"
              className="udid6891-btn udid6891-btn--secondary"
              onClick={() => {
                setStatusQuery('');
                setStatusTrack('all');
              }}
            >
              Clear status filters
            </button>
          </div>
        ) : (
          <div className="udid6891-status-list">
            {matchingStatuses.map((status) => (
              <article key={status.id} className="udid6891-status-card">
                <h4>{status.code}</h4>
                <p className="udid6891-muted">
                  <strong>Stage:</strong> {status.stage}
                </p>
                <p>{status.meaning}</p>
                <p>
                  <strong>Suggested next step:</strong> {status.nextStep}
                </p>
                <p className="udid6891-muted">
                  <strong>Caution:</strong> {status.caution}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="udid6891-card" aria-labelledby="udid6891-packet-heading">
        <h3 id="udid6891-packet-heading">Redacted Preparation Packet (Private Local Draft)</h3>
        <p className="udid6891-muted">
          Flagged <code>isPublicView: false</code>. Review before printing or sharing offline.
        </p>
        <pre className="udid6891-pre" aria-label="Generated redacted preparation packet">
          {packet.text}
        </pre>
        <div className="udid6891-form-actions">
          <button type="button" className="udid6891-btn udid6891-btn--primary" onClick={handleCopyPacket}>
            Copy redacted packet
          </button>
          <button
            type="button"
            className="udid6891-btn udid6891-btn--secondary"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            Print packet
          </button>
        </div>
        {copyFeedback && (
          <p className="udid6891-status-msg" role="status">
            {copyFeedback}
          </p>
        )}
      </section>
    </div>
  );
}

export function SourcesAndCorrectionPanel({
  asOfDate,
  isOnline,
  preselectedSourceId,
  onClearPreselectedSource,
  onAnnounce,
}) {
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('All');
  const [status, setStatus] = useState('all');

  const [reportSourceId, setReportSourceId] = useState(preselectedSourceId || 'src-so-6289-2026');
  const [reportCategory, setReportCategory] = useState('outdated_info');
  const [reportUrl, setReportUrl] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [reportResult, setReportResult] = useState(null);
  const [reportErrors, setReportErrors] = useState({});
  const [exportStatus, setExportStatus] = useState('');

  const activeReportSourceId = preselectedSourceId || reportSourceId;

  const filteredSources = useMemo(
    () => filterSourcesCatalog(OFFICIAL_SOURCES, { query, level, status, asOfDate }),
    [query, level, status, asOfDate]
  );

  const handleExportCsv = () => {
    const csv = buildPublicSourcesCsv(OFFICIAL_SOURCES, asOfDate);
    const downloaded = triggerDownload(
      'disability-udid-public-sources-6891.csv',
      csv,
      'text/csv;charset=utf-8'
    );
    setExportStatus(
      downloaded
        ? 'Public catalog CSV exported (no private inputs included; formula prefixes neutralized).'
        : 'Download unavailable in this environment.'
    );
    onAnnounce('Exported public source catalog CSV.');
  };

  const handleDraftSubmit = (event) => {
    event.preventDefault();
    const res = buildCorrectionDraft(
      {
        sourceId: activeReportSourceId,
        category: reportCategory,
        suggestedUrl: reportUrl,
        description: reportDescription,
      },
      OFFICIAL_SOURCES
    );
    if (!res.valid) {
      setReportErrors(res.errors);
      setReportResult(null);
      return;
    }
    setReportErrors({});
    setReportResult(res.draft);
    onAnnounce('Generated redacted correction-report draft.');
  };

  const handleSelectReportSource = (nextId) => {
    setReportSourceId(nextId);
    if (onClearPreselectedSource) onClearPreselectedSource();
  };

  return (
    <div className="udid6891-panel-stack">
      <section className="udid6891-card" aria-labelledby="udid6891-gaps-heading">
        <h2 id="udid6891-gaps-heading">Known Data Gaps, Conflicts &amp; Outdated References</h2>
        <div className="udid6891-gap-grid">
          {DATA_GAPS_REGISTER.map((gap) => (
            <article key={gap.id} className="udid6891-gap-card">
              <span className={`udid6891-badge udid6891-badge--${gap.severity}`}>
                {VERIFICATION_STATUS_META[gap.severity]?.marker || '[CHECK]'}{' '}
                {VERIFICATION_STATUS_META[gap.severity]?.label || gap.severity}
              </span>
              <h3>{gap.topic}</h3>
              <p>{gap.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="udid6891-card" aria-labelledby="udid6891-catalog-heading">
        <div className="udid6891-card__header">
          <div>
            <h3 id="udid6891-catalog-heading">
              Official Source Register ({filteredSources.length} of {OFFICIAL_SOURCES.length})
            </h3>
            <p className="udid6891-muted">
              Only vetted HTTPS <code>.gov.in</code> / <code>.nic.in</code> / PSU domains are linked. Unverified and plain-HTTP portals are disclosed honestly without clickable links.
            </p>
          </div>
          <button
            type="button"
            className="udid6891-btn udid6891-btn--secondary"
            onClick={handleExportCsv}
          >
            Export public catalog CSV
          </button>
        </div>

        {exportStatus && (
          <p className="udid6891-status-msg" role="status">
            {exportStatus}
          </p>
        )}

        <div className="udid6891-filter-bar">
          <div className="udid6891-field">
            <label htmlFor="udid6891-src-search">Search sources</label>
            <input
              id="udid6891-src-search"
              type="search"
              placeholder="e.g. Maharashtra, Railways, S.O. 6289"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="udid6891-field">
            <label htmlFor="udid6891-src-level">Jurisdiction tier</label>
            <select
              id="udid6891-src-level"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
            >
              <option value="All">All tiers</option>
              <option value="Central">Central</option>
              <option value="State">State / UT</option>
            </select>
          </div>
          <div className="udid6891-field">
            <label htmlFor="udid6891-src-status">Freshness / status</label>
            <select
              id="udid6891-src-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="needs_attention">Needs attention (stale / partial / conflict / gap)</option>
              <option value="verified">Verified only</option>
              <option value="partial">Partial coverage</option>
              <option value="conflicting">Conflicting</option>
              <option value="outdated">Outdated / superseded</option>
              <option value="unavailable">Unavailable / HTTPS gap</option>
              <option value="unverified">Unverified</option>
            </select>
          </div>
        </div>

        {filteredSources.length === 0 ? (
          <div className="udid6891-empty" role="status">
            <p>No official sources matched your search and filters.</p>
            <button
              type="button"
              className="udid6891-btn udid6891-btn--secondary"
              onClick={() => {
                setQuery('');
                setLevel('All');
                setStatus('all');
              }}
            >
              Reset source filters
            </button>
          </div>
        ) : (
          <div className="udid6891-source-grid">
            {filteredSources.map((source) => (
              <SourceCard
                key={source.id}
                source={source}
                asOfDate={asOfDate}
                isOnline={isOnline}
                onReportSource={handleSelectReportSource}
              />
            ))}
          </div>
        )}
      </section>

      <section className="udid6891-card" aria-labelledby="udid6891-report-heading">
        <h3 id="udid6891-report-heading">Report Incorrect, Outdated, or Broken Information</h3>
        <p className="udid6891-muted">
          Generates a local, redacted correction draft (<code>isPublicView: false</code>) so you can review it before submitting an issue. Never include personal or medical data.
        </p>

        <form onSubmit={handleDraftSubmit} noValidate className="udid6891-form-grid">
          <div className="udid6891-field">
            <label htmlFor="udid6891-rep-source">Affected source *</label>
            <select
              id="udid6891-rep-source"
              value={activeReportSourceId}
              onChange={(e) => handleSelectReportSource(e.target.value)}
            >
              {OFFICIAL_SOURCES.map((source) => (
                <option key={source.id} value={source.id}>
                  {source.title} ({source.id})
                </option>
              ))}
            </select>
            {reportErrors.sourceId && (
              <span className="udid6891-error" role="alert">
                {reportErrors.sourceId}
              </span>
            )}
          </div>

          <div className="udid6891-field">
            <label htmlFor="udid6891-rep-cat">Issue category *</label>
            <select
              id="udid6891-rep-cat"
              value={reportCategory}
              onChange={(e) => setReportCategory(e.target.value)}
            >
              {CORRECTION_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
            {reportErrors.category && (
              <span className="udid6891-error" role="alert">
                {reportErrors.category}
              </span>
            )}
          </div>

          <div className="udid6891-field">
            <label htmlFor="udid6891-rep-url">Replacement official HTTPS URL (optional)</label>
            <input
              id="udid6891-rep-url"
              type="url"
              placeholder="https://www.swavlambancard.gov.in/"
              value={reportUrl}
              onChange={(e) => setReportUrl(e.target.value)}
              aria-invalid={Boolean(reportErrors.suggestedUrl)}
            />
            {reportErrors.suggestedUrl && (
              <span className="udid6891-error" role="alert">
                {reportErrors.suggestedUrl}
              </span>
            )}
          </div>

          <div className="udid6891-field udid6891-field--full">
            <label htmlFor="udid6891-rep-desc">What changed or looks wrong? *</label>
            <textarea
              id="udid6891-rep-desc"
              rows={3}
              placeholder="Describe the circular number, redirect, or missing state step — do not enter personal IDs."
              value={reportDescription}
              onChange={(e) => setReportDescription(e.target.value)}
              aria-invalid={Boolean(reportErrors.description)}
            />
            {reportErrors.description && (
              <span className="udid6891-error" role="alert">
                {reportErrors.description}
              </span>
            )}
          </div>

          <div className="udid6891-form-actions">
            <button type="submit" className="udid6891-btn udid6891-btn--primary">
              Generate redacted draft
            </button>
          </div>
        </form>

        {reportResult && (
          <div className="udid6891-mt">
            <pre className="udid6891-pre" aria-label="Redacted correction report draft">
              {reportResult.text}
            </pre>
            {reportResult.hadSensitiveData && (
              <p className="udid6891-error" role="alert">
                Sensitive values were detected and automatically redacted ({reportResult.findings.join(', ')}).
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export function PrivacyAndStoragePanel({
  sessionState,
  storageMessage,
  routing,
  asOfDate,
  onToggleConsent,
  onClearAll,
}) {
  const [sandboxText, setSandboxText] = useState('');
  const [exportMessage, setExportMessage] = useState('');
  const sandboxCheck = detectSensitiveData(sandboxText);
  const sandboxRedacted = redactSensitiveText(sandboxText, 400);

  const handleExportPrivateJson = () => {
    const packet = buildPreparationPacket(sessionState, routing, asOfDate);
    const downloaded = triggerDownload(
      'udid-preparation-private-6891.json',
      JSON.stringify(packet.jsonPayload, null, 2),
      'application/json'
    );
    setExportMessage(
      downloaded
        ? 'Private JSON draft downloaded (isPublicView: false, sensitive text redacted).'
        : 'Download unavailable in this environment.'
    );
  };

  return (
    <div className="udid6891-panel-stack">
      <section className="udid6891-card" aria-labelledby="udid6891-privacy-heading">
        <h2 id="udid6891-privacy-heading">Privacy-Minimized Local Storage</h2>
        <p>
          <strong>Default mode: Memory-only.</strong> Nothing is written to <code>localStorage</code> or sent to any server unless you explicitly opt in below. Free-text notes are never persisted to browser storage even when opt-in is enabled.
        </p>

        <div className="udid6891-checkbox-row">
          <input
            id="udid6891-consent-toggle"
            type="checkbox"
            checked={sessionState.consentToStoreLocally}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <label htmlFor="udid6891-consent-toggle">
            Opt in to save non-sensitive checklist selections &amp; preferences in this browser
          </label>
        </div>

        <p className="udid6891-status-msg" role="status">
          Current mode:{' '}
          <strong>
            {sessionState.consentToStoreLocally
              ? 'Local opt-in (browser only, notes excluded)'
              : 'Memory-only (cleared when tab closes)'}
          </strong>
          {storageMessage ? ` — ${storageMessage}` : ''}
        </p>

        <div className="udid6891-form-actions">
          <button
            type="button"
            className="udid6891-btn udid6891-btn--secondary"
            onClick={handleExportPrivateJson}
          >
            Download private JSON draft
          </button>
          <button
            type="button"
            className="udid6891-btn udid6891-btn--danger"
            onClick={onClearAll}
          >
            Clear all local data
          </button>
        </div>
        {exportMessage && (
          <p className="udid6891-status-msg" role="status">
            {exportMessage}
          </p>
        )}
      </section>

      <section className="udid6891-card" aria-labelledby="udid6891-redact-heading">
        <h3 id="udid6891-redact-heading">Privacy Redaction Self-Check</h3>
        <p className="udid6891-muted">
          Test locally how Aadhaar/VID, ABHA, UDID IDs, phone numbers, emails, IFSC, UPI, OTP/passwords, and long account numbers are scrubbed before packets or drafts are produced.
        </p>
        <div className="udid6891-field">
          <label htmlFor="udid6891-redact-input">Sample text (synthetic only)</label>
          <textarea
            id="udid6891-redact-input"
            rows={2}
            placeholder="Try synthetic text like: OTP 123456 or test@example.com"
            value={sandboxText}
            onChange={(e) => setSandboxText(e.target.value)}
          />
        </div>
        {sandboxText && (
          <div className="udid6891-mt">
            <p className="udid6891-muted">
              Detected categories:{' '}
              <strong>
                {sandboxCheck.hasSensitiveData
                  ? sandboxCheck.findings.join(', ')
                  : 'None detected'}
              </strong>
            </p>
            <pre className="udid6891-pre">{sandboxRedacted}</pre>
          </div>
        )}
      </section>
    </div>
  );
}
