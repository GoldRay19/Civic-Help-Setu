/**
 * @file HubPanels.jsx
 * @description Modular accessible panels for the Public Transport Disruption
 * and Passenger Rights Hub (#7484).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITY_TIER_LABELS,
  DISRUPTION_TYPE_LABELS,
  JURISDICTION_PROFILES,
  MODE_LABELS,
  OFFICIAL_SOURCES,
  READINESS_CHECKLIST,
} from './catalog.js';
import {
  buildFormulaSafeCsvExport,
  buildSafeJsonExport,
  decorateSourceWithFreshness,
  evaluateDisruptionTimeline,
  getAllowedTransitions,
  getPassengerRightsGuidance,
  verifyAuditChain,
} from './engine.js';
import { redactSensitiveText, validateMaskedReference } from './privacy.js';
import {
  DISRUPTION_TYPES,
  MAX_SUMMARY_LENGTH,
  TRANSPORT_MODES,
  isValidIsoDate,
} from './schema.js';

function SourceExternalLink({ source, leavesNotice }) {
  if (!source?.safeUrl) {
    return (
      <span className="ptd-meta">
        {source?.coverage === 'missing'
          ? 'No verified official URL yet (marked missing).'
          : 'URL unavailable or blocked by HTTPS official-domain allowlist.'}
      </span>
    );
  }
  return (
    <a
      className="ptd-link"
      href={source.safeUrl}
      target="_blank"
      rel="noopener noreferrer"
    >
      {source.title} {leavesNotice}
    </a>
  );
}

export function RoutingAndRightsPanel({
  state,
  onChange,
  route,
  referenceDate,
  leavesNotice,
}) {
  const rights = useMemo(
    () =>
      getPassengerRightsGuidance({
        mode: state.mode,
        disruptionType: state.disruptionType,
        hasAccessibilityImpact: state.hasAccessibilityImpact,
        referenceDate,
      }),
    [state.mode, state.disruptionType, state.hasAccessibilityImpact, referenceDate],
  );

  return (
    <div className="ptd-panel">
      <section className="ptd-card" aria-labelledby="ptd-routing-inputs-h">
        <h2 id="ptd-routing-inputs-h">Select Journey Jurisdiction, Mode & Disruption</h2>
        <div className="ptd-controls-grid">
          <div className="ptd-field">
            <label htmlFor="ptd-jurisdiction">Jurisdiction</label>
            <select
              id="ptd-jurisdiction"
              value={state.jurisdictionId}
              onChange={(e) => onChange({ jurisdictionId: e.target.value })}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ptd-field">
            <label htmlFor="ptd-mode">Transport mode</label>
            <select
              id="ptd-mode"
              value={state.mode}
              onChange={(e) => onChange({ mode: e.target.value })}
            >
              {TRANSPORT_MODES.map((m) => (
                <option key={m} value={m}>
                  {MODE_LABELS[m]}
                </option>
              ))}
            </select>
          </div>

          <div className="ptd-field">
            <label htmlFor="ptd-disruption">Disruption type</label>
            <select
              id="ptd-disruption"
              value={state.disruptionType}
              onChange={(e) => onChange({ disruptionType: e.target.value })}
            >
              {DISRUPTION_TYPES.map((d) => (
                <option key={d} value={d}>
                  {DISRUPTION_TYPE_LABELS[d]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="ptd-controls-grid" style={{ marginTop: '0.6rem' }}>
          <label className="ptd-checkbox-row" htmlFor="ptd-access-flag">
            <input
              id="ptd-access-flag"
              type="checkbox"
              checked={state.hasAccessibilityImpact}
              onChange={(e) => onChange({ hasAccessibilityImpact: e.target.checked })}
            />
            <span>Accessibility barrier involved (lift, ramp, or step-free boarding)</span>
          </label>
          <label className="ptd-checkbox-row" htmlFor="ptd-prior-grievance">
            <input
              id="ptd-prior-grievance"
              type="checkbox"
              checked={state.priorGrievanceFiled}
              onChange={(e) => onChange({ priorGrievanceFiled: e.target.checked })}
            />
            <span>Already filed an operator grievance with no timely resolution</span>
          </label>
        </div>
      </section>

      <section className="ptd-card" aria-labelledby="ptd-authority-route-h">
        <h2 id="ptd-authority-route-h">Explainable Authority Routing</h2>
        <div className="ptd-banner ptd-banner--warning">
          <strong>Tier boundary:</strong> {route.tierBoundaryNotice}
        </div>
        <p className="ptd-meta">
          <strong>Jurisdiction coverage note:</strong> {route.jurisdiction.coverageNote}
        </p>

        {route.uncertaintyFlags.length > 0 && (
          <ul className="ptd-list" aria-label="Routing uncertainty warnings" style={{ marginBottom: '0.85rem' }}>
            {route.uncertaintyFlags.map((flag) => (
              <li key={flag.code} className="ptd-item ptd-item--unverified">
                <div className="ptd-badge-row">
                  <span className={`ptd-badge ptd-badge--${flag.severity}`}>
                    uncertainty: {flag.severity}
                  </span>
                  <span className="ptd-badge">{flag.code}</span>
                </div>
                <p style={{ margin: 0 }}>{flag.message}</p>
              </li>
            ))}
          </ul>
        )}

        <div className="ptd-split-grid">
          <div className="ptd-item ptd-item--official">
            <h3>Primary Operating Authorities</h3>
            {route.primaryAuthorities.length === 0 ? (
              <p className="ptd-meta">No primary operator mapped for this jurisdiction + mode combination.</p>
            ) : (
              <ul className="ptd-list">
                {route.primaryAuthorities.map((auth) => (
                  <li key={auth.id}>
                    <div className="ptd-badge-row">
                      <span className="ptd-badge ptd-badge--official">
                        {AUTHORITY_TIER_LABELS[auth.tier] || auth.tier}
                      </span>
                      {auth.helpline && <span className="ptd-badge">Helpline {auth.helpline}</span>}
                    </div>
                    <strong>{auth.name}</strong>
                    <p className="ptd-meta">{auth.role}</p>
                    <p className="ptd-meta"><em>Boundary:</em> {auth.boundaryWarning}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="ptd-item">
            <h3>Escalation & RTI Channels</h3>
            {route.escalationAuthorities.length > 0 && (
              <ul className="ptd-list" style={{ marginBottom: '0.75rem' }}>
                {route.escalationAuthorities.map((auth) => (
                  <li key={auth.id}>
                    <span className="ptd-badge">{AUTHORITY_TIER_LABELS[auth.tier] || auth.tier}</span>{' '}
                    <strong>{auth.name}</strong>
                    {auth.helpline ? ` · Helpline ${auth.helpline}` : ''}
                    <p className="ptd-meta">{auth.role}</p>
                  </li>
                ))}
              </ul>
            )}
            {route.rtiAuthority && (
              <p className="ptd-meta">
                <strong>RTI channel:</strong> {route.rtiAuthority.name} — {route.rtiAuthority.boundaryWarning}
              </p>
            )}
          </div>
        </div>

        <h3 style={{ marginTop: '1rem' }}>Why this route was selected</h3>
        <ol>
          {route.rationale.map((line) => (
            <li key={line} className="ptd-meta" style={{ marginBottom: '0.35rem' }}>
              {line}
            </li>
          ))}
        </ol>
      </section>

      <section className="ptd-card" aria-labelledby="ptd-stages-h">
        <h2 id="ptd-stages-h">Multi-Step Process Stages</h2>
        <ol className="ptd-list">
          {route.stages.map((stage) => (
            <li key={stage.id} className="ptd-item">
              <strong>
                Stage {stage.step}: {stage.title}
              </strong>
              <p className="ptd-meta">{stage.summary}</p>
              {stage.assignedAuthorityNames.length > 0 && (
                <p className="ptd-meta">
                  <strong>Routed authorities:</strong> {stage.assignedAuthorityNames.join(' · ')}
                </p>
              )}
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
                {stage.userActions.map((act) => (
                  <li key={act} className="ptd-meta">{act}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      <section className="ptd-card" aria-labelledby="ptd-rights-h">
        <h2 id="ptd-rights-h">Passenger Rights References (Non-Determinative)</h2>
        {rights.length === 0 ? (
          <EmptyState
            compact
            title="No specific rights cards match this selection"
            message="Try another disruption type or consult the full official sources tab."
          />
        ) : (
          <ul className="ptd-list">
            {rights.map((r) => (
              <li key={r.id} className="ptd-item ptd-item--official">
                <div className="ptd-badge-row">
                  <span className="ptd-badge ptd-badge--official">informational reference</span>
                  {r.source && (
                    <span className={`ptd-badge ptd-badge--${r.source.freshness.status}`}>
                      source: {r.source.freshness.status}
                    </span>
                  )}
                </div>
                <strong>{r.title}</strong>
                <p className="ptd-meta">{r.guidance}</p>
                <p className="ptd-meta"><em>Uncertainty:</em> {r.uncertaintyNote}</p>
                {r.source && (
                  <p className="ptd-meta">
                    <SourceExternalLink source={r.source} leavesNotice={leavesNotice} /> ·
                    Verified: {r.source.lastVerifiedDate || 'not recorded'}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function RecordsComparisonPanel({
  advisories,
  passengerReports,
  referenceDate,
}) {
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState('all');

  const normQuery = query.trim().toLowerCase();

  const matchesFilter = (item) => {
    if (modeFilter !== 'all' && item.mode !== modeFilter) return false;
    if (!normQuery) return true;
    return [item.id, item.corridorLabel, item.summary, item.jurisdictionId, item.disruptionType]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(normQuery));
  };

  const filteredAdvisories = advisories.filter(matchesFilter);
  const filteredReports = passengerReports.filter(matchesFilter);

  return (
    <div className="ptd-panel">
      <section className="ptd-card" aria-labelledby="ptd-filter-h">
        <h2 id="ptd-filter-h">Filter Advisories & Unverified Reports</h2>
        <div className="ptd-controls-grid">
          <div className="ptd-field">
            <label htmlFor="ptd-search-records">Search corridor, ID, or keyword</label>
            <input
              id="ptd-search-records"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Gate B, Corridor A, PMPML"
            />
          </div>
          <div className="ptd-field">
            <label htmlFor="ptd-mode-filter">Filter by mode</label>
            <select
              id="ptd-mode-filter"
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
            >
              <option value="all">All modes</option>
              {TRANSPORT_MODES.map((m) => (
                <option key={m} value={m}>
                  {MODE_LABELS[m]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <div className="ptd-split-grid">
        <section className="ptd-card" aria-labelledby="ptd-official-col-h">
          <h2 id="ptd-official-col-h">Official-Format / Demo Advisories</h2>
          <p className="ptd-meta">
            Sample notices carry <code>illustrative_demo</code> provenance. They never merge with user reports.
          </p>
          {filteredAdvisories.length === 0 ? (
            <EmptyState
              compact
              title="No matching advisories"
              message="No illustrative advisories match your current search/mode filters."
              actionLabel="Reset filters"
              onAction={() => {
                setQuery('');
                setModeFilter('all');
              }}
            />
          ) : (
            <ul className="ptd-list">
              {filteredAdvisories.map((adv) => {
                const timeline = evaluateDisruptionTimeline(adv, referenceDate);
                return (
                  <li key={adv.id} className="ptd-item ptd-item--official">
                    <div className="ptd-badge-row">
                      <span className="ptd-badge ptd-badge--official">{adv.dataOrigin}</span>
                      <span className="ptd-badge">{adv.verificationStatus}</span>
                      <span className={`ptd-badge ptd-badge--${timeline.status === 'restoration_overdue' ? 'critical' : 'fresh'}`}>
                        {timeline.status}
                      </span>
                    </div>
                    <strong>{adv.corridorLabel}</strong>
                    <p className="ptd-meta">Notice ref: {adv.noticeRef || adv.id} · Mode: {adv.mode}</p>
                    <div className="ptd-dates-grid">
                      <div><strong>Start:</strong> {adv.disruptionStartDate}</div>
                      <div><strong>Announced target:</strong> {adv.announcedRestorationDate || 'none'}</div>
                      <div><strong>Revised target:</strong> {adv.revisedRestorationDate || 'none'}</div>
                      <div><strong>Actual resumption:</strong> {adv.actualResumptionDate || 'not recorded'}</div>
                      <div>
                        <strong>Refund window end:</strong>{' '}
                        {adv.refundClaimWindowEndDate
                          ? `${adv.refundClaimWindowEndDate} (${timeline.refundWindowStatus})`
                          : 'not specified'}
                      </div>
                    </div>
                    <p className="ptd-meta">{timeline.summary}</p>
                    <p className="ptd-meta"><strong>Accessibility note:</strong> {adv.accessibilityStatus}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="ptd-card" aria-labelledby="ptd-unverified-col-h">
          <h2 id="ptd-unverified-col-h">User-Submitted / Unverified Reports</h2>
          <p className="ptd-meta">
            Locked to <code>user_submitted_unverified</code> and <code>unverified</code>. Never treated as official findings.
          </p>
          {filteredReports.length === 0 ? (
            <EmptyState
              compact
              title="No matching passenger reports"
              message="No unverified reports match your current filters."
              actionLabel="Reset filters"
              onAction={() => {
                setQuery('');
                setModeFilter('all');
              }}
            />
          ) : (
            <ul className="ptd-list">
              {filteredReports.map((rpt) => (
                <li key={rpt.id} className="ptd-item ptd-item--unverified">
                  <div className="ptd-badge-row">
                    <span className="ptd-badge ptd-badge--unverified">{rpt.dataOrigin}</span>
                    <span className="ptd-badge ptd-badge--unverified">{rpt.verificationStatus}</span>
                    {rpt.accessibilityImpact && (
                      <span className="ptd-badge ptd-badge--high">accessibility barrier</span>
                    )}
                  </div>
                  <strong>{rpt.corridorLabel}</strong>
                  <p className="ptd-meta">
                    Report {rpt.id} · Observed: {rpt.observedDate} · Masked ref: {rpt.maskedRef || 'none'}
                  </p>
                  <p style={{ margin: '0.35rem 0 0' }}>{rpt.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export function ConflictsAndAuditPanel({
  conflicts,
  conflictReviews,
  auditLog,
  onTransition,
}) {
  const [selectedId, setSelectedId] = useState(conflicts[0]?.id || '');
  const [note, setNote] = useState('');
  const [nextStatus, setNextStatus] = useState('');
  const [feedback, setFeedback] = useState(null);

  const selectedConflict =
    conflicts.find((c) => c.id === selectedId) || conflicts[0] || null;
  const currentStatus = selectedConflict
    ? conflictReviews[selectedConflict.id]?.status || 'open'
    : 'open';
  const allowedNext = useMemo(() => getAllowedTransitions(currentStatus), [currentStatus]);
  const effectiveNext = allowedNext.includes(nextStatus) ? nextStatus : allowedNext[0] || '';
  const chainHealth = useMemo(() => verifyAuditChain(auditLog), [auditLog]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedConflict) return;
    const result = onTransition({
      conflictId: selectedConflict.id,
      currentStatus,
      nextStatus: effectiveNext,
      note,
    });
    if (result?.ok) {
      setNote('');
      setFeedback({
        type: 'success',
        text: `Recorded review transition (${currentStatus} → ${effectiveNext}). PII redactions applied: ${result.redactedCount}.`,
      });
    } else {
      setFeedback({ type: 'error', text: result?.error || 'Could not update conflict status.' });
    }
  };

  return (
    <div className="ptd-panel">
      <div className="ptd-split-grid">
        <section className="ptd-card" aria-labelledby="ptd-conflicts-h">
          <h2 id="ptd-conflicts-h">Detected Conflicts ({conflicts.length})</h2>
          {conflicts.length === 0 ? (
            <EmptyState
              compact
              title="No conflicts detected"
              message="All currently indexed records and local reports align with no overdue or contradictory dates."
            />
          ) : (
            <ul className="ptd-list">
              {conflicts.map((cnf) => {
                const status = conflictReviews[cnf.id]?.status || 'open';
                const isSelected = selectedConflict?.id === cnf.id;
                return (
                  <li
                    key={cnf.id}
                    className={`ptd-item${isSelected ? ' ptd-item--selected' : ''}`}
                  >
                    <div className="ptd-badge-row">
                      <span className={`ptd-badge ptd-badge--${cnf.severity}`}>{cnf.severity}</span>
                      <span className="ptd-badge">{cnf.conflictType}</span>
                      <span className="ptd-badge ptd-badge--official">status: {status}</span>
                    </div>
                    <strong>{cnf.title}</strong>
                    <p className="ptd-meta">{cnf.description}</p>
                    <p className="ptd-meta"><em>Origin:</em> {cnf.evidenceOriginSummary}</p>
                    <button
                      type="button"
                      className="ptd-btn ptd-btn--secondary"
                      onClick={() => {
                        setSelectedId(cnf.id);
                        setFeedback(null);
                      }}
                    >
                      {isSelected ? 'Selected for review' : 'Review this conflict'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="ptd-card" aria-labelledby="ptd-review-form-h">
          <h2 id="ptd-review-form-h">Conflict Review Decision Log</h2>
          {selectedConflict ? (
            <form onSubmit={handleSubmit}>
              <p className="ptd-meta">
                <strong>Selected:</strong> {selectedConflict.id} · Current status:{' '}
                <strong>{currentStatus}</strong>
              </p>
              <div className="ptd-field" style={{ marginTop: '0.65rem' }}>
                <label htmlFor="ptd-next-status">Next review status</label>
                <select
                  id="ptd-next-status"
                  value={effectiveNext}
                  onChange={(e) => setNextStatus(e.target.value)}
                >
                  {allowedNext.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ptd-field" style={{ marginTop: '0.65rem' }}>
                <label htmlFor="ptd-review-note">
                  Review note (auto-redacts emails, phones, IDs, GPS)
                </label>
                <textarea
                  id="ptd-review-note"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Describe why this status changed or which official notice needs checking."
                />
              </div>
              <div className="ptd-actions-row">
                <button type="submit" className="ptd-btn">
                  Record Audit Entry
                </button>
              </div>
            </form>
          ) : (
            <p className="ptd-meta">Select a conflict to record a review transition.</p>
          )}

          {feedback && (
            <div
              className={`ptd-banner ${feedback.type === 'success' ? 'ptd-banner--success' : 'ptd-banner--error'}`}
              role="status"
            >
              {feedback.text}
            </div>
          )}

          <div className="ptd-banner" style={{ marginTop: '1rem' }}>
            <strong>SHA-256 Audit Chain Integrity:</strong>{' '}
            <span className={`ptd-badge ${chainHealth.valid ? 'ptd-badge--fresh' : 'ptd-badge--critical'}`}>
              {chainHealth.valid ? 'intact' : 'tampered'}
            </span>{' '}
            ({chainHealth.entryCount} entries)
          </div>

          {auditLog.length > 0 && (
            <ul className="ptd-list" aria-label="Audit trail entries">
              {auditLog
                .slice()
                .reverse()
                .map((entry) => (
                  <li key={entry.hash} className="ptd-item">
                    <strong>
                      #{entry.index} · {entry.targetId} ({entry.fromStatus} → {entry.toStatus})
                    </strong>
                    <p className="ptd-meta">{entry.note}</p>
                    <p className="ptd-audit-hash">hash: {entry.hash}</p>
                    <p className="ptd-audit-hash">prev: {entry.prevHash}</p>
                  </li>
                ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return true;
}

export function LogReportAndExportPanel({
  state,
  advisories,
  allPassengerReports,
  referenceDate,
  onAddReport,
}) {
  const [corridorLabel, setCorridorLabel] = useState('');
  const [observedDate, setObservedDate] = useState(referenceDate);
  const [mode, setMode] = useState(state.mode);
  const [disruptionType, setDisruptionType] = useState(state.disruptionType);
  const [maskedRef, setMaskedRef] = useState('');
  const [accessibilityImpact, setAccessibilityImpact] = useState(false);
  const [summary, setSummary] = useState('');
  const [formMsg, setFormMsg] = useState(null);
  const [exportMsg, setExportMsg] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const refCheck = validateMaskedReference(maskedRef);
    if (!refCheck.valid) {
      setFormMsg({ type: 'error', text: refCheck.error });
      return;
    }
    if (!isValidIsoDate(observedDate)) {
      setFormMsg({ type: 'error', text: 'Enter a valid observed date (YYYY-MM-DD).' });
      return;
    }
    const cleanCorridor = redactSensitiveText(corridorLabel, 120);
    const cleanSummary = redactSensitiveText(summary, MAX_SUMMARY_LENGTH);
    if (cleanCorridor.text.length < 3) {
      setFormMsg({ type: 'error', text: 'Enter a stop, station, or corridor label (min 3 characters).' });
      return;
    }
    if (cleanSummary.text.length < 8) {
      setFormMsg({ type: 'error', text: 'Enter an observation summary (min 8 characters).' });
      return;
    }

    const totalRedacted = cleanCorridor.redactedCount + cleanSummary.redactedCount;
    const newReport = {
      id: `RPT-LOCAL-${Date.now().toString(36).toUpperCase()}`,
      jurisdictionId: state.jurisdictionId,
      mode,
      disruptionType,
      corridorLabel: cleanCorridor.text,
      observedDate,
      accessibilityImpact,
      maskedRef: refCheck.value,
      summary: cleanSummary.text,
      redactedCount: totalRedacted,
      dataOrigin: 'user_submitted_unverified',
      verificationStatus: 'unverified',
      createdAt: new Date().toISOString(),
    };

    onAddReport(newReport);
    setCorridorLabel('');
    setMaskedRef('');
    setSummary('');
    setAccessibilityImpact(false);
    setFormMsg({
      type: 'success',
      text: `Saved locally as user_submitted_unverified (${newReport.id}). Auto-redacted items: ${totalRedacted}. Nothing was sent to any government server.`,
    });
  };

  const handleExportCsv = () => {
    const csv = buildFormulaSafeCsvExport({
      advisories,
      passengerReports: allPassengerReports,
    });
    const ok = triggerDownload('transport-disruption-hub-safe.csv', csv, 'text/csv;charset=utf-8');
    setExportMsg(ok ? 'Downloaded formula-safe CSV export.' : 'CSV generated (download unavailable in this environment).');
  };

  const handleExportJson = () => {
    const json = buildSafeJsonExport({
      jurisdictionId: state.jurisdictionId,
      mode: state.mode,
      referenceDate,
      advisories,
      passengerReports: allPassengerReports,
      auditLog: state.auditLog,
    });
    const ok = triggerDownload('transport-disruption-hub-safe.json', json, 'application/json;charset=utf-8');
    setExportMsg(ok ? 'Downloaded privacy-minimised JSON bundle.' : 'JSON generated (download unavailable in this environment).');
  };

  return (
    <div className="ptd-panel">
      <section className="ptd-card" aria-labelledby="ptd-log-h">
        <h2 id="ptd-log-h">Log Local Disruption Observation (Unverified)</h2>
        <div className="ptd-banner ptd-banner--warning">
          Saved strictly in browser storage as <strong>user_submitted_unverified</strong>. Do not enter Aadhaar, PAN, full PNR, bank account, or phone numbers.
        </div>

        <form onSubmit={handleSubmit}>
          <div className="ptd-controls-grid">
            <div className="ptd-field">
              <label htmlFor="ptd-rpt-corridor">Stop, station, or corridor label</label>
              <input
                id="ptd-rpt-corridor"
                type="text"
                value={corridorLabel}
                onChange={(e) => setCorridorLabel(e.target.value)}
                placeholder="e.g., Central Bus Bay 2"
              />
            </div>
            <div className="ptd-field">
              <label htmlFor="ptd-rpt-date">Observed date</label>
              <input
                id="ptd-rpt-date"
                type="date"
                value={observedDate}
                onChange={(e) => setObservedDate(e.target.value)}
              />
            </div>
            <div className="ptd-field">
              <label htmlFor="ptd-rpt-mode">Mode</label>
              <select
                id="ptd-rpt-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
              >
                {TRANSPORT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {MODE_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>
            <div className="ptd-field">
              <label htmlFor="ptd-rpt-type">Disruption type</label>
              <select
                id="ptd-rpt-type"
                value={disruptionType}
                onChange={(e) => setDisruptionType(e.target.value)}
              >
                {DISRUPTION_TYPES.map((d) => (
                  <option key={d} value={d}>
                    {DISRUPTION_TYPE_LABELS[d]}
                  </option>
                ))}
              </select>
            </div>
            <div className="ptd-field">
              <label htmlFor="ptd-rpt-ref">Masked reference (optional, e.g., TR-42-XX09)</label>
              <input
                id="ptd-rpt-ref"
                type="text"
                value={maskedRef}
                onChange={(e) => setMaskedRef(e.target.value)}
                placeholder="TR-42-XX09"
              />
            </div>
          </div>

          <label className="ptd-checkbox-row" htmlFor="ptd-rpt-access">
            <input
              id="ptd-rpt-access"
              type="checkbox"
              checked={accessibilityImpact}
              onChange={(e) => setAccessibilityImpact(e.target.checked)}
            />
            <span>Report involves lift, ramp, tactile path, or step-free boarding barrier</span>
          </label>

          <div className="ptd-field">
            <label htmlFor="ptd-rpt-summary">Observation summary (max {MAX_SUMMARY_LENGTH} chars)</label>
            <textarea
              id="ptd-rpt-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe what you observed without sharing personal identifiers."
            />
          </div>

          <div className="ptd-actions-row">
            <button type="submit" className="ptd-btn">
              Save Local Unverified Report
            </button>
          </div>
        </form>

        {formMsg && (
          <div
            className={`ptd-banner ${formMsg.type === 'success' ? 'ptd-banner--success' : 'ptd-banner--error'}`}
            role="status"
          >
            {formMsg.text}
          </div>
        )}
      </section>

      <section className="ptd-card" aria-labelledby="ptd-export-h">
        <h2 id="ptd-export-h">Privacy-Minimised Exports</h2>
        <p className="ptd-meta">
          CSV exports neutralize spreadsheet formula characters (CWE-1236). JSON exports include the SHA-256 audit chain status.
        </p>
        <div className="ptd-actions-row">
          <button type="button" className="ptd-btn ptd-btn--secondary" onClick={handleExportCsv}>
            Export CSV (Formula-Safe)
          </button>
          <button type="button" className="ptd-btn ptd-btn--secondary" onClick={handleExportJson}>
            Export JSON Bundle
          </button>
        </div>
        {exportMsg && (
          <p className="ptd-meta" role="status" style={{ marginTop: '0.5rem' }}>
            {exportMsg}
          </p>
        )}
      </section>
    </div>
  );
}

export function SourcesAndChecklistPanel({
  referenceDate,
  checkedChecklistIds,
  onToggleChecklist,
  leavesNotice,
}) {
  const decoratedSources = useMemo(
    () => OFFICIAL_SOURCES.map((s) => decorateSourceWithFreshness(s, referenceDate)),
    [referenceDate],
  );

  return (
    <div className="ptd-panel">
      <section className="ptd-card" aria-labelledby="ptd-checklist-h">
        <h2 id="ptd-checklist-h">Passenger Verification & Readiness Checklist</h2>
        <ul className="ptd-list">
          {READINESS_CHECKLIST.map((item) => (
            <li key={item.id} className="ptd-item">
              <label className="ptd-checkbox-row" htmlFor={item.id}>
                <input
                  id={item.id}
                  type="checkbox"
                  checked={checkedChecklistIds.includes(item.id)}
                  onChange={() => onToggleChecklist(item.id)}
                />
                <span>{item.label}</span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="ptd-card" aria-labelledby="ptd-sources-h">
        <h2 id="ptd-sources-h">Official Source Provenance Directory ({decoratedSources.length})</h2>
        <p className="ptd-meta">
          Reference date for freshness evaluation: <strong>{referenceDate}</strong>.
          Missing publication dates are shown explicitly as <em>not stated on landing page</em>.
        </p>
        <div className="ptd-table-wrap">
          <table className="ptd-table">
            <thead>
              <tr>
                <th>Source & Link</th>
                <th>Publication Date</th>
                <th>Last Verified</th>
                <th>Freshness</th>
                <th>Coverage</th>
                <th>Scope Limit</th>
              </tr>
            </thead>
            <tbody>
              {decoratedSources.map((src) => (
                <tr key={src.id}>
                  <td>
                    <SourceExternalLink source={src} leavesNotice={leavesNotice} />
                  </td>
                  <td>{src.publicationDate || 'Not stated on landing page'}</td>
                  <td>{src.lastVerifiedDate || 'Not recorded'}</td>
                  <td>
                    <span className={`ptd-badge ptd-badge--${src.freshness.status}`}>
                      {src.freshness.status}
                    </span>
                  </td>
                  <td>
                    <span className={`ptd-badge ptd-badge--${src.coverage}`}>
                      {src.coverage}
                    </span>
                  </td>
                  <td>{src.scopeLimit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
