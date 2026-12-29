/**
 * @file GuidePanels.jsx
 * @description Reusable accessible panels for the Air Pollution Industrial
 * Emission Complaint and Monitoring Guide (#7316).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AQI_CATEGORIES,
  ESCALATION_LADDER,
  EVIDENCE_CHECKLIST_ITEMS,
  FOLLOW_UP_STAGE_META,
  MONITORING_SOURCES_GUIDE,
  NAAQS_2009_STANDARDS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildComplaintDraftText,
  buildCorrectionReportDraft,
  classifyMonitoringEvidence,
  createFollowUpEntry,
  exportFollowUpAsCsv,
  exportFollowUpAsJson,
  getEnrichedSources,
  getSourceById,
  summarizeSourcesHealth,
} from './engine.js';
import { detectSensitivePatterns, safeHttpsUrl } from './privacy.js';
import {
  CORRECTION_ISSUE_TYPES,
  FOLLOW_UP_STAGES,
  GOVERNANCE_TIERS,
  GOVERNANCE_TIER_LABELS,
  MONITORING_QUALITY_STATES,
  MONITORING_SOURCE_TYPES,
} from './schema.js';
import { GLOSSARY_TERMS } from './translations.js';

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function SourceLinkCard({ source, isOffline = false }) {
  const verifiedUrl = source.safeUrl ?? safeHttpsUrl(source.sourceUrl);
  const freshness = source.freshness;

  return (
    <article
      className={`aie-card aie-card--${freshness.status}`}
      aria-label={`${source.title} source card`}
    >
      <div className="aie-card-header">
        <div>
          <span className="aie-badge">{GOVERNANCE_TIER_LABELS[source.tier] || source.tier}</span>
          <h3>{source.title}</h3>
        </div>
        <span className={`aie-badge aie-badge--${freshness.status}`}>
          {freshness.symbol} {freshness.label}
        </span>
      </div>

      <dl className="aie-dl">
        <div>
          <dt>Authority</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>Jurisdiction</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Last Verified</dt>
          <dd>{source.lastVerifiedDate || 'Missing / Not recorded'}</dd>
        </div>
        <div>
          <dt>Fee Info</dt>
          <dd>{source.feeInfo || 'Check official portal'}</dd>
        </div>
        <div>
          <dt>Timeline / Deadline</dt>
          <dd>{source.deadlineInfo || 'Not verified — check official portal'}</dd>
        </div>
        <div>
          <dt>Record Type</dt>
          <dd>{source.dataKind === 'illustrative_edge_case' ? 'Illustrative Edge-Case Example' : 'Official Reference'}</dd>
        </div>
      </dl>

      {freshness.needsCaution && (
        <p className="aie-banner aie-banner--offline" role="note">
          <strong>Transparency notice:</strong> {freshness.summary}
        </p>
      )}

      <p className="aie-muted">{source.caveat}</p>
      <p className="aie-muted">
        <strong>Offline / fallback:</strong> {source.fallbackChannel}
      </p>

      <div className="aie-actions">
        {verifiedUrl ? (
          <a
            href={verifiedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="aie-link"
          >
            Open official portal{isOffline ? ' (requires internet)' : ''} ↗
          </a>
        ) : (
          <span className="aie-badge aie-badge--unavailable">
            [UNAVAIL] Official link unavailable
          </span>
        )}
      </div>
    </article>
  );
}

export function MonitoringInterpreterPanel() {
  const [sourceType, setSourceType] = useState('visual_plume');
  const [qualityState, setQualityState] = useState('valid_calibrated');
  const [pollutant, setPollutant] = useState('PM2.5');
  const [readingValue, setReadingValue] = useState('');
  const [averagingConfirmed, setAveragingConfirmed] = useState(false);
  const [meteorologyChecked, setMeteorologyChecked] = useState(false);
  const [repeatedPattern, setRepeatedPattern] = useState(false);
  const [officialOrderConfirmed, setOfficialOrderConfirmed] = useState(false);
  const [isShowCauseOnly, setIsShowCauseOnly] = useState(false);

  const result = useMemo(
    () =>
      classifyMonitoringEvidence({
        sourceType,
        qualityState,
        pollutant,
        readingValue,
        averagingConfirmed,
        meteorologyChecked,
        repeatedPattern,
        officialOrderConfirmed,
        isShowCauseOnly,
      }),
    [
      sourceType,
      qualityState,
      pollutant,
      readingValue,
      averagingConfirmed,
      meteorologyChecked,
      repeatedPattern,
      officialOrderConfirmed,
      isShowCauseOnly,
    ]
  );

  return (
    <section className="aie-panel" aria-labelledby="aie-monitoring-heading">
      <h2 id="aie-monitoring-heading">Public Monitoring Data Interpreter &amp; Limitations</h2>
      <p className="aie-muted">
        <strong>No live feed connected.</strong> Use this tool to understand what different
        air-quality data sources can and cannot prove — and keep citizen observations clearly
        separated from regulator-verified violations.
      </p>

      <div className="aie-form-grid">
        <div className="aie-field">
          <label htmlFor="aie-mon-source">Observation / monitoring source</label>
          <select
            id="aie-mon-source"
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value)}
          >
            {MONITORING_SOURCE_TYPES.map((type) => {
              const guide = MONITORING_SOURCES_GUIDE.find((g) => g.id === type);
              return (
                <option key={type} value={type}>
                  {guide?.label || type}
                </option>
              );
            })}
          </select>
        </div>

        <div className="aie-field">
          <label htmlFor="aie-mon-quality">Data quality / calibration state</label>
          <select
            id="aie-mon-quality"
            value={qualityState}
            onChange={(e) => setQualityState(e.target.value)}
          >
            {MONITORING_QUALITY_STATES.map((state) => (
              <option key={state} value={state}>
                {state.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>

        <div className="aie-field">
          <label htmlFor="aie-mon-pollutant">Optional pollutant (for NAAQS 2009 reference)</label>
          <select
            id="aie-mon-pollutant"
            value={pollutant}
            onChange={(e) => setPollutant(e.target.value)}
          >
            {NAAQS_2009_STANDARDS.map((item) => (
              <option key={item.pollutant} value={item.pollutant}>
                {item.pollutant} — {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="aie-field">
          <label htmlFor="aie-mon-reading">Optional reading value (0–10,000)</label>
          <input
            id="aie-mon-reading"
            type="number"
            min="0"
            max="10000"
            step="any"
            placeholder="e.g. 140 (leave blank if visual)"
            value={readingValue}
            onChange={(e) => setReadingValue(e.target.value)}
          />
        </div>
      </div>

      <div className="aie-grid">
        <label className="aie-checkbox-row" htmlFor="aie-chk-avg">
          <input
            id="aie-chk-avg"
            type="checkbox"
            checked={averagingConfirmed}
            onChange={(e) => setAveragingConfirmed(e.target.checked)}
          />
          <span>Official averaging window (24h / 8h / 1h) confirmed</span>
        </label>

        <label className="aie-checkbox-row" htmlFor="aie-chk-met">
          <input
            id="aie-chk-met"
            type="checkbox"
            checked={meteorologyChecked}
            onChange={(e) => setMeteorologyChecked(e.target.checked)}
          />
          <span>Wind direction, fog/humidity, and nearby sources checked</span>
        </label>

        <label className="aie-checkbox-row" htmlFor="aie-chk-repeat">
          <input
            id="aie-chk-repeat"
            type="checkbox"
            checked={repeatedPattern}
            onChange={(e) => setRepeatedPattern(e.target.checked)}
          />
          <span>Repeated pattern logged on multiple dates/hours</span>
        </label>

        {sourceType === 'official_inspection_report' && (
          <>
            <label className="aie-checkbox-row" htmlFor="aie-chk-order">
              <input
                id="aie-chk-order"
                type="checkbox"
                checked={officialOrderConfirmed}
                onChange={(e) => setOfficialOrderConfirmed(e.target.checked)}
              />
              <span>Signed SPCB/CPCB/CAQM lab report or final direction order verified</span>
            </label>
            <label className="aie-checkbox-row" htmlFor="aie-chk-showcause">
              <input
                id="aie-chk-showcause"
                type="checkbox"
                checked={isShowCauseOnly}
                onChange={(e) => setIsShowCauseOnly(e.target.checked)}
              />
              <span>Document is a show-cause notice only (awaiting final reply/order)</span>
            </label>
          </>
        )}
      </div>

      {!result.valid ? (
        <div className="aie-banner aie-banner--error" role="alert">
          <strong>Check input values:</strong>
          <ul className="aie-list">
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      ) : (
        <div
          className={`aie-card aie-card--${result.outcome}`}
          role="status"
          aria-live="polite"
        >
          <div className="aie-card-header">
            <h3>
              {result.symbol} {result.label}
            </h3>
            <span className={`aie-badge ${result.isVerifiedViolation ? 'aie-badge--verified' : 'aie-badge--indicative'}`}>
              {result.isVerifiedViolation ? 'Regulator-Verified Finding' : 'NOT a Verified Violation'}
            </span>
          </div>
          <p>{result.summary}</p>
          <p>
            <strong>Recommended next step:</strong> {result.recommendedAction}
          </p>
          {result.ambientContextNote && (
            <p className="aie-banner aie-banner--offline" role="note">
              {result.ambientContextNote}
            </p>
          )}
          <h3>Key limitations to label in any complaint</h3>
          <ul className="aie-list">
            {result.limitations.map((lim) => (
              <li key={lim}>{lim}</li>
            ))}
          </ul>
        </div>
      )}

      <h3>CPCB National Ambient Air Quality Standards (NAAQS, Nov 2009) — Reference Only</h3>
      <p className="aie-muted">
        Source: <a className="aie-link" href="https://cpcb.gov.in/air-quality-standard/" target="_blank" rel="noopener noreferrer">cpcb.gov.in/air-quality-standard/ ↗</a> (last verified 2026-12-29). Ambient limits apply to surrounding air — industrial chimneys have separate source-specific emission limits.
      </p>
      <div className="aie-table-wrap">
        <table className="aie-table">
          <thead>
            <tr>
              <th scope="col">Pollutant</th>
              <th scope="col">Averaging Period</th>
              <th scope="col">Ind./Res./Rural Limit</th>
              <th scope="col">Ecologically Sensitive Limit</th>
              <th scope="col">Plain-Language Note</th>
            </tr>
          </thead>
          <tbody>
            {NAAQS_2009_STANDARDS.map((row) => (
              <tr key={row.pollutant}>
                <td><strong>{row.pollutant}</strong> ({row.name})</td>
                <td>{row.avgPeriod}</td>
                <td>{row.limit}</td>
                <td>{row.sensitiveLimit}</td>
                <td>{row.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>AQI Categories (Non-Colour-Only Labels)</h3>
      <div className="aie-grid">
        {AQI_CATEGORIES.map((cat) => (
          <div key={cat.range} className="aie-card">
            <span className={`aie-badge aie-badge--${cat.tone}`}>
              {cat.symbol} {cat.label} ({cat.range})
            </span>
            <p className="aie-muted">{cat.plainMeaning}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function EvidenceChecklistAndDraftPanel({
  route,
  checkedChecklistIds,
  onToggleChecklist,
  referenceDate,
}) {
  const [shortLabel, setShortLabel] = useState('');
  const [areaHint, setAreaHint] = useState('');
  const [timeWindow, setTimeWindow] = useState('');
  const [windDirection, setWindDirection] = useState('');
  const [observationNotes, setObservationNotes] = useState('');
  const [copyMessage, setCopyMessage] = useState('');

  const redactedPreviewFindings = useMemo(
    () =>
      Array.from(
        new Set([
          ...detectSensitivePatterns(shortLabel),
          ...detectSensitivePatterns(areaHint),
          ...detectSensitivePatterns(observationNotes),
        ])
      ),
    [shortLabel, areaHint, observationNotes]
  );

  const draftText = useMemo(
    () =>
      buildComplaintDraftText({
        route,
        shortLabel,
        areaHint,
        observedDate: referenceDate,
        timeWindow,
        windDirection,
        observationNotes,
        checkedChecklistIds,
      }),
    [route, shortLabel, areaHint, referenceDate, timeWindow, windDirection, observationNotes, checkedChecklistIds]
  );

  const requiredIds = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.required).map((i) => i.id);
  const completedRequired = requiredIds.filter((id) => checkedChecklistIds.includes(id)).length;

  async function handleCopyDraft() {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(draftText);
        setCopyMessage('Redacted local draft copied to clipboard. Paste only into an official portal.');
      } else {
        setCopyMessage('Clipboard unavailable in this browser; select and copy the preview text below.');
      }
    } catch {
      setCopyMessage('Could not access clipboard; select and copy the preview text below.');
    }
  }

  return (
    <section className="aie-panel" aria-labelledby="aie-checklist-heading">
      <h2 id="aie-checklist-heading">Evidence Checklist &amp; Privacy-Safe Complaint Draft</h2>
      <p className="aie-muted">
        Required safety &amp; privacy items completed:{' '}
        <strong>{completedRequired} / {requiredIds.length}</strong>. Drafts remain strictly on this
        device and are <strong>never submitted</strong> to any authority.
      </p>

      <div className="aie-grid">
        {EVIDENCE_CHECKLIST_ITEMS.map((item) => {
          const checked = checkedChecklistIds.includes(item.id);
          return (
            <label key={item.id} className="aie-checkbox-row" htmlFor={`aie-ev-${item.id}`}>
              <input
                id={`aie-ev-${item.id}`}
                type="checkbox"
                checked={checked}
                onChange={() => onToggleChecklist(item.id)}
              />
              <span>
                <strong>
                  {item.group}
                  {item.required ? ' (Required)' : ' (Optional)'}:
                </strong>{' '}
                {item.label}
                <br />
                <span className="aie-muted">{item.why}</span>
              </span>
            </label>
          );
        })}
      </div>

      <h3>Build Local-Only Complaint Summary (Auto-Redacted)</h3>
      <div className="aie-form-grid">
        <div className="aie-field">
          <label htmlFor="aie-draft-label">Short non-personal label</label>
          <input
            id="aie-draft-label"
            type="text"
            maxLength={100}
            placeholder="e.g. Dark stack smoke near Phase-2 road"
            value={shortLabel}
            onChange={(e) => setShortLabel(e.target.value)}
          />
        </div>
        <div className="aie-field">
          <label htmlFor="aie-draft-area">General area / industrial zone (no house #)</label>
          <input
            id="aie-draft-area"
            type="text"
            maxLength={120}
            placeholder="e.g. MIDC East Gate area, downwind park"
            value={areaHint}
            onChange={(e) => setAreaHint(e.target.value)}
          />
        </div>
        <div className="aie-field">
          <label htmlFor="aie-draft-time">Time window / frequency</label>
          <input
            id="aie-draft-time"
            type="text"
            maxLength={80}
            placeholder="e.g. 10:30 PM – 1:00 AM, 3 nights this week"
            value={timeWindow}
            onChange={(e) => setTimeWindow(e.target.value)}
          />
        </div>
        <div className="aie-field">
          <label htmlFor="aie-draft-wind">Approximate wind direction</label>
          <input
            id="aie-draft-wind"
            type="text"
            maxLength={60}
            placeholder="e.g. Blowing west toward residential ward"
            value={windDirection}
            onChange={(e) => setWindDirection(e.target.value)}
          />
        </div>
      </div>

      <div className="aie-field">
        <label htmlFor="aie-draft-notes">Factual public-vantage observation notes</label>
        <textarea
          id="aie-draft-notes"
          maxLength={600}
          placeholder="Describe colour, duration, dust settling, or official station screenshot details. Avoid personal names, phone numbers, Aadhaar/PAN, GPS, or vehicle plates."
          value={observationNotes}
          onChange={(e) => setObservationNotes(e.target.value)}
        />
      </div>

      {redactedPreviewFindings.length > 0 && (
        <p className="aie-banner aie-banner--offline" role="status" aria-live="polite">
          <strong>Privacy shield active:</strong> Automatically redacted{' '}
          {redactedPreviewFindings.join(', ')} from the draft preview.
        </p>
      )}

      {copyMessage && (
        <p className="aie-banner aie-banner--success" role="status" aria-live="polite">
          {copyMessage}
        </p>
      )}

      <pre className="aie-pre" aria-label="Redacted complaint draft preview">
        {draftText}
      </pre>

      <div className="aie-actions">
        <button type="button" className="aie-btn" onClick={handleCopyDraft}>
          Copy Redacted Draft
        </button>
        <button
          type="button"
          className="aie-btn aie-btn--secondary"
          onClick={() => triggerDownload('air-emission-draft.txt', draftText, 'text/plain;charset=utf-8')}
        >
          Download .txt
        </button>
        <button
          type="button"
          className="aie-btn aie-btn--secondary"
          onClick={() => window.print()}
        >
          Print Summary
        </button>
      </div>
    </section>
  );
}

export function FollowUpLogPanel({
  entries,
  onAddEntry,
  onUpdateStage,
  onRemoveEntry,
  onClearAll,
  stateId,
  emissionCategory,
  facilityScale,
  inNcrZone,
  referenceDate,
  copy,
}) {
  const [shortLabel, setShortLabel] = useState('');
  const [areaHint, setAreaHint] = useState('');
  const [stage, setStage] = useState('draft_prepared');
  const [nextReviewDate, setNextReviewDate] = useState('');
  const [publicObservationNotes, setPublicObservationNotes] = useState('');
  const [safePublicVantage, setSafePublicVantage] = useState(false);
  const [errors, setErrors] = useState([]);
  const [statusMsg, setStatusMsg] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    const result = createFollowUpEntry(
      {
        shortLabel,
        areaHint,
        stateId,
        inNcrZone,
        emissionCategory,
        facilityScale,
        stage,
        observedDate: referenceDate,
        nextReviewDate,
        publicObservationNotes,
        safePublicVantage,
      },
      referenceDate
    );

    if (!result.valid) {
      setErrors(result.errors);
      setStatusMsg('');
      return;
    }

    onAddEntry(result.entry);
    setErrors([]);
    const redactionNote =
      result.redactedFields.length > 0
        ? ` Auto-redacted: ${result.redactedFields.join(', ')}.`
        : '';
    setStatusMsg(`Saved locally on this device (not submitted to any government portal).${redactionNote}`);
    setShortLabel('');
    setAreaHint('');
    setNextReviewDate('');
    setPublicObservationNotes('');
    setSafePublicVantage(false);
  }

  return (
    <section className="aie-panel" aria-labelledby="aie-followup-heading">
      <h2 id="aie-followup-heading">Local Complaint Follow-Up Log (Private &amp; Device-Only)</h2>
      <p className="aie-muted">
        Track reminders and outcome stages after filing on an official portal. Keep government
        acknowledgement numbers private outside this tool — IDs entered here are automatically redacted.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <div className="aie-form-grid">
          <div className="aie-field">
            <label htmlFor="aie-log-label">Short label (required)</label>
            <input
              id="aie-log-label"
              type="text"
              value={shortLabel}
              onChange={(e) => setShortLabel(e.target.value)}
              placeholder="e.g. Foundry night plume check"
            />
          </div>
          <div className="aie-field">
            <label htmlFor="aie-log-area">General area (required, no house #)</label>
            <input
              id="aie-log-area"
              type="text"
              value={areaHint}
              onChange={(e) => setAreaHint(e.target.value)}
              placeholder="e.g. Industrial Estate Sector B"
            />
          </div>
          <div className="aie-field">
            <label htmlFor="aie-log-stage">Current stage</label>
            <select
              id="aie-log-stage"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              {FOLLOW_UP_STAGES.map((st) => {
                const meta = FOLLOW_UP_STAGE_META.find((m) => m.id === st);
                return (
                  <option key={st} value={st}>
                    {meta?.label || st}
                  </option>
                );
              })}
            </select>
          </div>
          <div className="aie-field">
            <label htmlFor="aie-log-review">Next self-review date (optional)</label>
            <input
              id="aie-log-review"
              type="date"
              value={nextReviewDate}
              onChange={(e) => setNextReviewDate(e.target.value)}
            />
          </div>
        </div>

        <div className="aie-field">
          <label htmlFor="aie-log-notes">Notes (redacted before saving)</label>
          <textarea
            id="aie-log-notes"
            value={publicObservationNotes}
            onChange={(e) => setPublicObservationNotes(e.target.value)}
            placeholder="Record factual observations or follow-up reminder (do not enter personal phone/Aadhaar/case IDs)."
          />
        </div>

        <label className="aie-checkbox-row" htmlFor="aie-log-safe">
          <input
            id="aie-log-safe"
            type="checkbox"
            checked={safePublicVantage}
            onChange={(e) => setSafePublicVantage(e.target.checked)}
          />
          <span>I confirm this observation was made safely from a public place (no trespassing).</span>
        </label>

        {errors.length > 0 && (
          <div className="aie-banner aie-banner--error" role="alert">
            <strong>Please fix the following before saving:</strong>
            <ul className="aie-list">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {statusMsg && (
          <p className="aie-banner aie-banner--success" role="status" aria-live="polite">
            {statusMsg}
          </p>
        )}

        <div className="aie-actions">
          <button type="submit" className="aie-btn">Save Local Follow-Up Note</button>
          {entries.length > 0 && (
            <>
              <button
                type="button"
                className="aie-btn aie-btn--secondary"
                onClick={() =>
                  triggerDownload(
                    'air-emission-followup.json',
                    exportFollowUpAsJson(entries, referenceDate),
                    'application/json;charset=utf-8'
                  )
                }
              >
                Export JSON
              </button>
              <button
                type="button"
                className="aie-btn aie-btn--secondary"
                onClick={() =>
                  triggerDownload(
                    'air-emission-followup.csv',
                    exportFollowUpAsCsv(entries),
                    'text/csv;charset=utf-8'
                  )
                }
              >
                Export CSV
              </button>
              <button
                type="button"
                className="aie-btn aie-btn--danger"
                onClick={onClearAll}
              >
                Clear All Local Notes
              </button>
            </>
          )}
        </div>
      </form>

      <h3>Saved Local Entries ({entries.length})</h3>
      {entries.length === 0 ? (
        <EmptyState
          title={copy.states.emptyLogTitle}
          message={copy.states.emptyLogMessage}
          provenanceNote="Status: local_draft_unverified — stored only in this browser."
          compact
        />
      ) : (
        <div className="aie-grid">
          {entries.map((entry) => (
            <article key={entry.id} className="aie-card">
              <div className="aie-card-header">
                <h3>{entry.shortLabel}</h3>
                <span className="aie-badge">Local / Unverified</span>
              </div>
              <p className="aie-muted">
                <strong>Area:</strong> {entry.areaHint} | <strong>State:</strong> {entry.stateId}
                {entry.inNcrZone ? ' (NCR/CAQM)' : ''}
              </p>
              <p className="aie-muted">
                <strong>Observed:</strong> {entry.observedDate || 'N/A'} | <strong>Next review:</strong>{' '}
                {entry.nextReviewDate || 'Not set'}
              </p>
              {entry.publicObservationNotes && <p>{entry.publicObservationNotes}</p>}
              <div className="aie-field">
                <label htmlFor={`aie-stage-${entry.id}`}>Update local stage</label>
                <select
                  id={`aie-stage-${entry.id}`}
                  value={entry.stage}
                  onChange={(e) => onUpdateStage(entry.id, e.target.value)}
                >
                  {FOLLOW_UP_STAGES.map((st) => {
                    const meta = FOLLOW_UP_STAGE_META.find((m) => m.id === st);
                    return (
                      <option key={st} value={st}>
                        {meta?.label || st}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="aie-actions">
                <button
                  type="button"
                  className="aie-btn aie-btn--danger"
                  onClick={() => onRemoveEntry(entry.id)}
                >
                  Remove
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function EscalationPanel({ referenceDate }) {
  return (
    <section className="aie-panel" aria-labelledby="aie-esc-heading">
      <h2 id="aie-esc-heading">Follow-Up &amp; Escalation Ladder</h2>
      <p className="aie-muted">
        Outcomes cannot be guaranteed by this guide. Use official government channels sequentially,
        and confirm current filing fees and legal limitation periods directly on the official portal.
      </p>
      <div className="aie-grid">
        {ESCALATION_LADDER.map((item) => {
          const ref = getSourceById(item.officialRefId, referenceDate);
          return (
            <article key={item.step} className="aie-card">
              <span className="aie-badge">Step {item.step}</span>
              <h3>{item.level}</h3>
              <p><strong>When to use:</strong> {item.whenToUse}</p>
              <p><strong>Authority:</strong> {item.authority}</p>
              <p className="aie-muted">{item.note}</p>
              {ref?.safeUrl && (
                <a className="aie-link" href={ref.safeUrl} target="_blank" rel="noopener noreferrer">
                  {ref.title} ↗
                </a>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function SourcesDirectoryPanel({ referenceDate, isOffline }) {
  const [tier, setTier] = useState('all');
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');

  const allSources = useMemo(() => getEnrichedSources(referenceDate), [referenceDate]);
  const filteredSources = useMemo(
    () => getEnrichedSources(referenceDate, { tier, status, query }),
    [referenceDate, tier, status, query]
  );
  const health = useMemo(() => summarizeSourcesHealth(allSources), [allSources]);

  return (
    <section className="aie-panel" aria-labelledby="aie-sources-heading">
      <h2 id="aie-sources-heading">Official Sources, Freshness Audit &amp; Data Gaps</h2>
      <p className="aie-muted">
        Every statutory rule, portal link, fee caveat, and deadline reference is audited against
        reference date <strong>{referenceDate}</strong>. Stale (&gt;180 days), unavailable, and
        conflicting records are flagged transparently instead of hidden or invented.
      </p>

      <div className="aie-stat-row" aria-label="Source health summary">
        <div className="aie-stat"><strong>{health.total}</strong><span>Total records</span></div>
        <div className="aie-stat"><strong>{health.verified}</strong><span>Verified (&le;180d)</span></div>
        <div className="aie-stat"><strong>{health.stale}</strong><span>Stale (&gt;180d)</span></div>
        <div className="aie-stat"><strong>{health.unavailable}</strong><span>Unavailable link</span></div>
        <div className="aie-stat"><strong>{health.conflicting}</strong><span>Conflicting</span></div>
      </div>

      <div className="aie-form-grid">
        <div className="aie-field">
          <label htmlFor="aie-src-tier">Filter by tier</label>
          <select id="aie-src-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="all">All tiers</option>
            {GOVERNANCE_TIERS.map((t) => (
              <option key={t} value={t}>{GOVERNANCE_TIER_LABELS[t]}</option>
            ))}
          </select>
        </div>
        <div className="aie-field">
          <label htmlFor="aie-src-status">Filter by freshness status</label>
          <select id="aie-src-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="verified">Verified only</option>
            <option value="caution">Needs caution (stale / unavailable / conflicting)</option>
            <option value="stale">Stale (&gt;180 days)</option>
            <option value="unavailable">Unavailable</option>
            <option value="conflicting">Conflicting</option>
          </select>
        </div>
        <div className="aie-field">
          <label htmlFor="aie-src-search">Search authority, state, or rule</label>
          <input
            id="aie-src-search"
            type="search"
            placeholder="e.g. Maharashtra, CAQM, NAAQS..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {filteredSources.length === 0 ? (
        <EmptyState
          title="No matching source records"
          message="Try clearing your search term or selecting 'All tiers' and 'All statuses'."
          actionLabel="Reset filters"
          onAction={() => {
            setTier('all');
            setStatus('all');
            setQuery('');
          }}
          compact
        />
      ) : (
        <div className="aie-grid">
          {filteredSources.map((src) => (
            <SourceLinkCard key={src.id} source={src} isOffline={isOffline} />
          ))}
        </div>
      )}
    </section>
  );
}

export function CorrectionReportPanel({ referenceDate }) {
  const [issueType, setIssueType] = useState('broken_official_link');
  const [sourceId, setSourceId] = useState(OFFICIAL_SOURCES[0].id);
  const [officialUrl, setOfficialUrl] = useState('');
  const [note, setNote] = useState('');
  const [result, setResult] = useState(null);

  function handleBuild(event) {
    event.preventDefault();
    setResult(
      buildCorrectionReportDraft({ issueType, sourceId, officialUrl, note }, referenceDate)
    );
  }

  return (
    <section className="aie-panel" aria-labelledby="aie-correction-heading">
      <h2 id="aie-correction-heading">Report Outdated Link, Fee, or Jurisdiction Gap</h2>
      <p className="aie-muted">
        Generates a sanitized local draft you can paste into a GitHub issue for maintainer review.
        Nothing is sent automatically from this browser.
      </p>

      <form onSubmit={handleBuild} noValidate>
        <div className="aie-form-grid">
          <div className="aie-field">
            <label htmlFor="aie-cor-type">Issue type</label>
            <select id="aie-cor-type" value={issueType} onChange={(e) => setIssueType(e.target.value)}>
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
          <div className="aie-field">
            <label htmlFor="aie-cor-src">Affected source</label>
            <select id="aie-cor-src" value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
              {OFFICIAL_SOURCES.map((s) => (
                <option key={s.id} value={s.id}>{s.title}</option>
              ))}
            </select>
          </div>
          <div className="aie-field">
            <label htmlFor="aie-cor-url">Updated official HTTPS URL (optional)</label>
            <input
              id="aie-cor-url"
              type="url"
              placeholder="https://..."
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
            />
          </div>
        </div>
        <div className="aie-field">
          <label htmlFor="aie-cor-note">Describe the gap or conflict (min 10 characters)</label>
          <textarea
            id="aie-cor-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Explain which portal URL moved, which state circular conflicts, or what wording is unclear."
          />
        </div>
        <div className="aie-actions">
          <button type="submit" className="aie-btn">Generate Sanitized Correction Draft</button>
        </div>
      </form>

      {result && !result.valid && (
        <div className="aie-banner aie-banner--error" role="alert">
          <ul className="aie-list">
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result?.valid && (
        <div role="status" aria-live="polite">
          <p className="aie-banner aie-banner--success">
            Correction draft ready (local only — copy into a repository issue after reviewing).
          </p>
          <pre className="aie-pre">{result.draftText}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel({ referenceDate }) {
  return (
    <section className="aie-panel" aria-labelledby="aie-glossary-heading">
      <h2 id="aie-glossary-heading">Plain-Language Air Pollution Regulatory Glossary</h2>
      <div className="aie-grid">
        {GLOSSARY_TERMS.map((item) => {
          const ref = getSourceById(item.officialRefId, referenceDate);
          return (
            <article key={item.term} className="aie-card">
              <h3>{item.term}</h3>
              <p className="aie-muted"><strong>{item.fullName}</strong></p>
              <p>{item.plainExplanation}</p>
              {ref?.safeUrl && (
                <a className="aie-link" href={ref.safeUrl} target="_blank" rel="noopener noreferrer">
                  Source: {ref.authority} ↗
                </a>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
