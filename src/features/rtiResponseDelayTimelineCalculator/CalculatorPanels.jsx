/**
 * @file CalculatorPanels.jsx
 * @description Accessible, modular UI panels for the RTI Response Delay and
 * First-Appeal Timeline Calculator (#7507).
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITY_HIERARCHY,
  DEMO_SCENARIOS,
  GLOSSARY,
  GUIDANCE_VS_DECISION_MATRIX,
  RELATED_ROUTES,
} from './catalog.js';
import {
  allGatesApproved,
  buildAuditCsv,
  buildCorrectionReportDraft,
  buildTimelineExportJson,
  buildTimelineExportText,
  computeVersionDiff,
  evaluateFreshness,
  filterSources,
  hasOpenAmbiguity,
  summarizeSourceHealth,
} from './engine.js';
import { safeOfficialLink } from './privacy.js';
import {
  AMBIGUITY_LABELS,
  AMBIGUITY_TYPES,
  CLOCK_TYPES,
  CORRECTION_TYPES,
  JURISDICTION_TIERS,
  REFERENCE_DATE,
  REVIEW_GATES,
  ROLES,
  UNCERTAINTY_LABELS,
  WORKFLOW_STAGE_LABELS,
  WORKFLOW_TRANSITIONS,
} from './schema.js';

const RESPONSE_STATUS_LABELS = Object.freeze({
  within_window: 'Within statutory response window',
  due_today: 'PIO response due today',
  overdue_deemed_refusal: 'Overdue — Deemed refusal (Section 7(2))',
  response_received_on_time: 'Response received within window',
  response_received_late: 'Response received after statutory window',
  clock_paused_fee_pending: 'Clock paused — awaiting fee payment',
});

const APPEAL_STATUS_LABELS = Object.freeze({
  not_yet_open: 'Not yet open (PIO window active)',
  open_within_window: 'Open — within 30-day First Appeal window',
  due_today: 'First Appeal reference deadline is today',
  past_reference_window: 'Past 30-day reference window (FAA discretion applies)',
  filed_within_window: 'First Appeal filed within window',
  filed_after_reference_window: 'First Appeal filed past reference window',
  clock_paused_or_uncertain: 'Paused / awaiting fee payment date',
});

export function StatusBadge({ state, label }) {
  const safeState = UNCERTAINTY_LABELS[state] ? state : 'incomplete';
  const text = label || UNCERTAINTY_LABELS[safeState];
  return (
    <span className={`rtic-badge rtic-badge--${safeState}`}>
      {text}
    </span>
  );
}

export function ProvenanceBox({ jurisdiction, freshness }) {
  const safePortal = safeOfficialLink(jurisdiction.portalUrl);
  const safeRules = safeOfficialLink(jurisdiction.rulesSourceUrl);
  return (
    <div className="rtic-provenance" aria-label="Official source provenance">
      <span>
        <strong>Authority:</strong> {jurisdiction.oversightCommission}
      </span>
      <span>
        <strong>Rule Version:</strong> {jurisdiction.ruleVersion}
      </span>
      <span>
        <strong>Source Date:</strong> {jurisdiction.sourceDate}
      </span>
      <span>
        <strong>Last Verified:</strong> {jurisdiction.lastVerifiedAt}
      </span>
      <StatusBadge state={freshness.state} label={freshness.badge} />
      {safeRules && (
        <a
          className="rtic-link"
          href={safeRules}
          target="_blank"
          rel="noopener noreferrer"
        >
          Official Act / Rules
        </a>
      )}
      {safePortal && safePortal !== safeRules && (
        <a
          className="rtic-link"
          href={safePortal}
          target="_blank"
          rel="noopener noreferrer"
        >
          Official Portal
        </a>
      )}
    </div>
  );
}

export function TimelineCalculatorPanel({
  inputs,
  onChangeField,
  onApplyPreset,
  onExport,
  jurisdictionProfiles,
  result,
  notes,
  onChangeNotes,
}) {
  const selectedJurisdiction =
    jurisdictionProfiles.find((j) => j.id === inputs.jurisdictionId) || jurisdictionProfiles[0];

  return (
    <div className="rtic-panel" role="tabpanel" aria-label="Timeline Calculator">
      <section className="rtic-card" aria-labelledby="rtic-presets-heading">
        <h2 id="rtic-presets-heading">Quick Illustrative Demo Scenarios</h2>
        <p>
          Load an invented scenario to inspect deemed refusal, fee-payment tolling, transfer
          ambiguity, or 48-hour urgency rules. All presets are tagged <StatusBadge state="illustrative_demo" />.
        </p>
        <div className="rtic-toolbar-group">
          {DEMO_SCENARIOS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="rtic-btn"
              onClick={() => onApplyPreset(preset)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </section>

      <section className="rtic-card" aria-labelledby="rtic-inputs-heading">
        <h2 id="rtic-inputs-heading">Calculator Inputs (Local Browser Only)</h2>
        <p>
          Do <strong>not</strong> enter Aadhaar, PAN, phone numbers, email addresses, passwords,
          OTPs, or live RTI diary/file numbers. Only calendar dates are needed.
        </p>

        <div className="rtic-grid-2">
          <div className="rtic-field">
            <label htmlFor="rtic-jurisdiction">Jurisdiction profile</label>
            <select
              id="rtic-jurisdiction"
              className="rtic-select"
              value={inputs.jurisdictionId}
              onChange={(e) => onChangeField('jurisdictionId', e.target.value)}
            >
              {jurisdictionProfiles.map((j) => {
                const fresh = evaluateFreshness(j, inputs.evaluationDate || REFERENCE_DATE);
                return (
                  <option key={j.id} value={j.id}>
                    {j.name} {fresh.badge}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="rtic-field">
            <label htmlFor="rtic-clock-type">RTI statutory clock rule</label>
            <select
              id="rtic-clock-type"
              className="rtic-select"
              value={inputs.clockType}
              onChange={(e) => onChangeField('clockType', e.target.value)}
            >
              {CLOCK_TYPES.map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {ct.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rtic-field">
            <label htmlFor="rtic-receipt-date">RTI receipt date (required)</label>
            <input
              id="rtic-receipt-date"
              type="date"
              className="rtic-input"
              value={inputs.receiptDate}
              onChange={(e) => onChangeField('receiptDate', e.target.value)}
            />
          </div>

          <div className="rtic-field">
            <label htmlFor="rtic-eval-date">Evaluation &ldquo;as of&rdquo; date</label>
            <input
              id="rtic-eval-date"
              type="date"
              className="rtic-input"
              value={inputs.evaluationDate}
              onChange={(e) => onChangeField('evaluationDate', e.target.value)}
            />
          </div>
        </div>

        <h3 style={{ marginTop: '1.1rem' }}>Optional Transfer, Fee-Pause &amp; Appeal Dates</h3>
        <div className="rtic-grid-3">
          <div className="rtic-field">
            <label htmlFor="rtic-transfer-notice">Transfer notice date (Sec 6(3))</label>
            <input
              id="rtic-transfer-notice"
              type="date"
              className="rtic-input"
              value={inputs.transferNoticeDate}
              onChange={(e) => onChangeField('transferNoticeDate', e.target.value)}
            />
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-transfer-receipt">Receiving authority receipt date</label>
            <input
              id="rtic-transfer-receipt"
              type="date"
              className="rtic-input"
              value={inputs.transferReceiptDate}
              onChange={(e) => onChangeField('transferReceiptDate', e.target.value)}
            />
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-fee-intimation">Fee intimation date (Sec 7(3)(a))</label>
            <input
              id="rtic-fee-intimation"
              type="date"
              className="rtic-input"
              value={inputs.feeIntimationDate}
              onChange={(e) => onChangeField('feeIntimationDate', e.target.value)}
            />
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-fee-payment">Additional fee payment date</label>
            <input
              id="rtic-fee-payment"
              type="date"
              className="rtic-input"
              value={inputs.feePaymentDate}
              onChange={(e) => onChangeField('feePaymentDate', e.target.value)}
            />
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-pio-response">Actual PIO response date</label>
            <input
              id="rtic-pio-response"
              type="date"
              className="rtic-input"
              value={inputs.pioResponseDate}
              onChange={(e) => onChangeField('pioResponseDate', e.target.value)}
            />
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-appeal-filed">First Appeal filed date</label>
            <input
              id="rtic-appeal-filed"
              type="date"
              className="rtic-input"
              value={inputs.firstAppealFiledDate}
              onChange={(e) => onChangeField('firstAppealFiledDate', e.target.value)}
            />
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-appeal-receipt">First Appeal receipt date (FAA)</label>
            <input
              id="rtic-appeal-receipt"
              type="date"
              className="rtic-input"
              value={inputs.firstAppealReceiptDate}
              onChange={(e) => onChangeField('firstAppealReceiptDate', e.target.value)}
            />
          </div>
        </div>

        <div className="rtic-grid-2" style={{ marginTop: '0.75rem' }}>
          <label className="rtic-checkbox-row" htmlFor="rtic-holiday-check">
            <input
              id="rtic-holiday-check"
              type="checkbox"
              checked={Boolean(inputs.publicHolidayNote)}
              onChange={(e) => onChangeField('publicHolidayNote', e.target.checked)}
            />
            <span>Flag possible public holiday overlap near deadline</span>
          </label>
          {inputs.clockType === 'life_liberty_48h' && (
            <label className="rtic-checkbox-row" htmlFor="rtic-urgency-check">
              <input
                id="rtic-urgency-check"
                type="checkbox"
                checked={Boolean(inputs.urgencySubstantiated)}
                onChange={(e) => onChangeField('urgencySubstantiated', e.target.checked)}
              />
              <span>Urgency grounds documented (informational note only)</span>
            </label>
          )}
        </div>

        <div className="rtic-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="rtic-notes">Personal checklist notes (auto-redacted before save/export)</label>
          <textarea
            id="rtic-notes"
            className="rtic-textarea"
            value={notes}
            onChange={(e) => onChangeNotes(e.target.value)}
            placeholder="Non-sensitive reminder notes only (e.g., confirm postal tracking slip)."
          />
        </div>
      </section>

      <section className="rtic-card" aria-labelledby="rtic-result-heading" aria-live="polite">
        <h2 id="rtic-result-heading">Estimated Timeline &amp; Delay Breakdown</h2>
        {!result.ok ? (
          <div className="rtic-error-box" role="alert">
            <h3>Please correct input date(s)</h3>
            <ul>
              {result.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            <div className="rtic-kpi-row">
              <div className="rtic-kpi">
                <span className="rtic-kpi-label">Uncertainty / Provenance</span>
                <span className="rtic-kpi-value">
                  <StatusBadge state={result.uncertaintyState} />
                </span>
              </div>
              <div className="rtic-kpi">
                <span className="rtic-kpi-label">PIO Response Due (Est.)</span>
                <span className="rtic-kpi-value">
                  {result.pioDueDate || 'Paused (Fee)'}
                </span>
              </div>
              <div className="rtic-kpi">
                <span className="rtic-kpi-label">Response Delay</span>
                <span className="rtic-kpi-value">
                  {result.feePauseOpen
                    ? 'Paused'
                    : result.responseDelayDays > 0
                      ? `${result.responseDelayDays} day(s) delayed`
                      : result.daysRemainingForPio !== null
                        ? `${result.daysRemainingForPio} day(s) left`
                        : '0 days delay'}
                </span>
              </div>
              <div className="rtic-kpi">
                <span className="rtic-kpi-label">First Appeal Deadline (Est.)</span>
                <span className="rtic-kpi-value">
                  {result.firstAppealDeadlineDate || 'Pending'}
                </span>
              </div>
            </div>

            <div className="rtic-notice-box" style={{ marginBottom: '0.85rem' }}>
              <p style={{ margin: '0 0 0.35rem' }}>
                <strong>PIO status:</strong>{' '}
                {RESPONSE_STATUS_LABELS[result.responseStatus] || result.responseStatus}
              </p>
              <p style={{ margin: 0 }}>
                <strong>First Appeal status (Section 19(1)):</strong>{' '}
                {APPEAL_STATUS_LABELS[result.firstAppealStatus] || result.firstAppealStatus}
              </p>
            </div>

            {result.ambiguities.length > 0 && (
              <div className="rtic-warning-box" style={{ marginBottom: '0.85rem' }} role="status">
                <h3 style={{ marginBottom: '0.35rem' }}>
                  <StatusBadge state="ambiguous" /> Ambiguity Flags Requiring Official Verification
                </h3>
                <ul style={{ margin: 0 }}>
                  {result.ambiguities.map((amb) => (
                    <li key={`${amb.code}-${amb.message}`}>
                      <strong>{AMBIGUITY_LABELS[amb.code] || amb.code}:</strong> {amb.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <h3>Milestone Chronology</h3>
            <ol className="rtic-timeline-list">
              {result.milestones.map((ms) => (
                <li key={ms.id} className={`rtic-milestone rtic-milestone--${ms.status}`}>
                  <strong>{ms.label}</strong> — <span>{ms.date}</span>
                  {ms.weekday ? ` (${ms.weekday})` : ''}
                  <div><small>{ms.detail}</small></div>
                </li>
              ))}
            </ol>

            <h3 style={{ marginTop: '1rem' }}>Informational Caveats &amp; Jurisdiction Advisories</h3>
            <ul>
              {result.caveats.map((c) => (
                <li key={c}>{c}</li>
              ))}
              {selectedJurisdiction.holidayAdvisory && (
                <li>{selectedJurisdiction.holidayAdvisory}</li>
              )}
              {selectedJurisdiction.uncertaintyNote && (
                <li>
                  <strong>Jurisdiction notice:</strong> {selectedJurisdiction.uncertaintyNote}
                </li>
              )}
            </ul>

            <ProvenanceBox jurisdiction={result.jurisdiction} freshness={result.freshness} />

            <div className="rtic-toolbar-group" style={{ marginTop: '1rem' }}>
              <button
                type="button"
                className="rtic-btn rtic-btn--primary"
                onClick={() =>
                  onExport(
                    'rti-timeline-summary.txt',
                    buildTimelineExportText(result, notes),
                    'text/plain;charset=utf-8',
                  )
                }
              >
                Export redacted .txt summary
              </button>
              <button
                type="button"
                className="rtic-btn"
                onClick={() =>
                  onExport(
                    'rti-timeline-summary.json',
                    buildTimelineExportJson(result, notes),
                    'application/json;charset=utf-8',
                  )
                }
              >
                Export redacted .json summary
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export function GovernanceWorkbenchPanel({
  records,
  selectedRecordId,
  onSelectRecord,
  activeRoleId,
  onApproveGate,
  onTransitionStage,
  onFlagAmbiguity,
  onResolveAmbiguity,
  actionFeedback,
}) {
  const [ambType, setAmbType] = useState(AMBIGUITY_TYPES[0]);
  const [ambNote, setAmbNote] = useState('');
  const [resNote, setResNote] = useState('');

  const record = records.find((r) => r.id === selectedRecordId) || records[0];
  const role = ROLES.find((r) => r.id === activeRoleId);
  const freshness = evaluateFreshness(record, REFERENCE_DATE);
  const nextStages = WORKFLOW_TRANSITIONS[record.stage] || [];

  return (
    <div className="rtic-panel" role="tabpanel" aria-label="Governance and Review">
      <section className="rtic-card">
        <h2>Authority Relationship Hierarchy (RTI Act, 2005)</h2>
        <ol className="rtic-hierarchy">
          {AUTHORITY_HIERARCHY.map((item) => (
            <li key={item.id}>
              <strong>
                {item.order}. {item.role}
              </strong>{' '}
              — <span>{item.statutoryAnchor}</span>{' '}
              <StatusBadge
                state={item.canDecide ? 'verified' : 'incomplete'}
                label={item.canDecide ? '[STATUTORY DECISION]' : '[FILING / FORWARDING]'}
              />
              <div><small>{item.relation}</small></div>
            </li>
          ))}
        </ol>
      </section>

      <section className="rtic-card">
        <h2>Timeline Rule Review Workbench (Separation of Duties)</h2>
        <p>
          Active reviewer: <strong>{role?.title}</strong> (<code>{role?.handle}</code>, {role?.level}).
          {role?.description}
        </p>

        <div className="rtic-field" style={{ maxWidth: 520, marginBottom: '0.85rem' }}>
          <label htmlFor="rtic-gov-record">Select timeline rule record</label>
          <select
            id="rtic-gov-record"
            className="rtic-select"
            value={record.id}
            onChange={(e) => onSelectRecord(e.target.value)}
          >
            {records.map((r) => {
              const f = evaluateFreshness(r, REFERENCE_DATE);
              return (
                <option key={r.id} value={r.id}>
                  {r.id} — {r.title} ({WORKFLOW_STAGE_LABELS[r.stage]}) {f.badge}
                </option>
              );
            })}
          </select>
        </div>

        {actionFeedback && (
          <div
            className={actionFeedback.ok ? 'rtic-notice-box' : 'rtic-error-box'}
            role={actionFeedback.ok ? 'status' : 'alert'}
            style={{ marginBottom: '0.85rem' }}
          >
            {actionFeedback.message}
          </div>
        )}

        <div className="rtic-kpi-row">
          <div className="rtic-kpi">
            <span className="rtic-kpi-label">Stage</span>
            <span className="rtic-kpi-value">{WORKFLOW_STAGE_LABELS[record.stage]}</span>
          </div>
          <div className="rtic-kpi">
            <span className="rtic-kpi-label">Rule Version</span>
            <span className="rtic-kpi-value">{record.ruleVersion}</span>
          </div>
          <div className="rtic-kpi">
            <span className="rtic-kpi-label">Freshness</span>
            <span className="rtic-kpi-value">
              <StatusBadge state={freshness.state} />
            </span>
          </div>
          <div className="rtic-kpi">
            <span className="rtic-kpi-label">Publish Readiness</span>
            <span className="rtic-kpi-value">
              {allGatesApproved(record) && !hasOpenAmbiguity(record) ? 'Ready' : 'Blocked'}
            </span>
          </div>
        </div>

        <p>{record.summary}</p>
        <p>
          <strong>Statutory anchor:</strong> {record.statutorySection} ·{' '}
          <strong>Author handle:</strong> <code>{record.authorHandle}</code> ·{' '}
          <strong>Data kind:</strong>{' '}
          <StatusBadge
            state={record.dataKind === 'illustrative_demo' ? 'illustrative_demo' : 'verified'}
            label={record.dataKind === 'illustrative_demo' ? '[DEMO]' : '[OFFICIAL REF]'}
          />
        </p>

        <h3>Independent Review Gates</h3>
        <div className="rtic-grid-3" style={{ marginBottom: '1rem' }}>
          {REVIEW_GATES.map((gate) => {
            const g = record.gateApprovals[gate];
            return (
              <div key={gate} className="rtic-kpi">
                <span className="rtic-kpi-label">{gate.replace(/_/g, ' ')}</span>
                <p style={{ margin: '0.2rem 0 0.5rem' }}>
                  {g?.approved ? `Approved by ${g.by} (${g.at})` : 'Pending approval'}
                </p>
                <button
                  type="button"
                  className="rtic-btn"
                  onClick={() => onApproveGate(record.id, gate)}
                >
                  Approve gate
                </button>
              </div>
            );
          })}
        </div>

        <h3>Stage Transitions</h3>
        <div className="rtic-toolbar-group" style={{ marginBottom: '1rem' }}>
          {nextStages.length === 0 ? (
            <span>No further transitions from terminal stage.</span>
          ) : (
            nextStages.map((target) => (
              <button
                key={target}
                type="button"
                className="rtic-btn rtic-btn--primary"
                onClick={() => onTransitionStage(record.id, target)}
              >
                Move to {WORKFLOW_STAGE_LABELS[target]}
              </button>
            ))
          )}
        </div>

        <h3>Ambiguity Queue ({record.ambiguities.length})</h3>
        {record.ambiguities.length > 0 && (
          <div className="rtic-table-wrap" style={{ marginBottom: '0.85rem' }}>
            <table className="rtic-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Raised By / Note</th>
                  <th>Resolution</th>
                </tr>
              </thead>
              <tbody>
                {record.ambiguities.map((amb) => (
                  <tr key={amb.id}>
                    <td><code>{amb.id}</code></td>
                    <td>{AMBIGUITY_LABELS[amb.type] || amb.type}</td>
                    <td>
                      <StatusBadge
                        state={amb.status === 'open' ? 'ambiguous' : 'verified'}
                        label={amb.status === 'open' ? '[OPEN]' : '[RESOLVED]'}
                      />
                    </td>
                    <td>
                      <code>{amb.raisedBy}</code> ({amb.raisedAt}): {amb.note}
                    </td>
                    <td>
                      {amb.status === 'resolved' ? (
                        <span>
                          <code>{amb.resolvedBy}</code>: {amb.resolutionNote}
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="rtic-btn"
                          onClick={() => {
                            onResolveAmbiguity(record.id, amb.id, resNote);
                            setResNote('');
                          }}
                        >
                          Resolve ambiguity
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="rtic-grid-2">
          <div className="rtic-field">
            <label htmlFor="rtic-amb-res-note">Resolution note (for REV-AMB-04)</label>
            <input
              id="rtic-amb-res-note"
              type="text"
              className="rtic-input"
              value={resNote}
              onChange={(e) => setResNote(e.target.value)}
              placeholder="Document official circular or caveat (min 10 chars)."
            />
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-amb-type">Flag new ambiguity category</label>
            <select
              id="rtic-amb-type"
              className="rtic-select"
              value={ambType}
              onChange={(e) => setAmbType(e.target.value)}
            >
              {AMBIGUITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {AMBIGUITY_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="rtic-field" style={{ marginTop: '0.6rem' }}>
          <label htmlFor="rtic-amb-note">Ambiguity description (no PII)</label>
          <input
            id="rtic-amb-note"
            type="text"
            className="rtic-input"
            value={ambNote}
            onChange={(e) => setAmbNote(e.target.value)}
            placeholder="Describe conflicting rule or missing clock date (min 10 chars)."
          />
        </div>
        <button
          type="button"
          className="rtic-btn"
          style={{ marginTop: '0.6rem' }}
          onClick={() => {
            onFlagAmbiguity(record.id, ambType, ambNote);
            setAmbNote('');
          }}
        >
          Flag ambiguity &amp; hold review
        </button>
      </section>
    </div>
  );
}

export function VersionHistoryPanel({
  records,
  selectedRecordId,
  onSelectRecord,
  onRollbackDraft,
  onExport,
  actionFeedback,
}) {
  const record = records.find((r) => r.id === selectedRecordId) || records[0];
  const versions = record.versionHistory;
  const [fromVer, setFromVer] = useState(versions[0]?.version || '');
  const [toVer, setToVer] = useState(versions[versions.length - 1]?.version || '');

  const effectiveFrom = versions.some((v) => v.version === fromVer)
    ? fromVer
    : versions[0]?.version || '';
  const effectiveTo = versions.some((v) => v.version === toVer)
    ? toVer
    : versions[versions.length - 1]?.version || '';

  const diffs = computeVersionDiff(record, effectiveFrom, effectiveTo);

  return (
    <div className="rtic-panel" role="tabpanel" aria-label="Version History">
      <section className="rtic-card">
        <h2>Immutable Version History &amp; Non-Destructive Rollback</h2>
        <div className="rtic-field" style={{ maxWidth: 520, marginBottom: '0.85rem' }}>
          <label htmlFor="rtic-ver-record">Select record</label>
          <select
            id="rtic-ver-record"
            className="rtic-select"
            value={record.id}
            onChange={(e) => onSelectRecord(e.target.value)}
          >
            {records.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id} — {r.title} ({r.ruleVersion})
              </option>
            ))}
          </select>
        </div>

        {actionFeedback && (
          <div
            className={actionFeedback.ok ? 'rtic-notice-box' : 'rtic-error-box'}
            role={actionFeedback.ok ? 'status' : 'alert'}
            style={{ marginBottom: '0.85rem' }}
          >
            {actionFeedback.message}
          </div>
        )}

        <div className="rtic-table-wrap">
          <table className="rtic-table">
            <thead>
              <tr>
                <th>Version</th>
                <th>Date</th>
                <th>Actor Handle</th>
                <th>Stage</th>
                <th>Summary</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {versions.map((entry) => (
                <tr key={entry.version}>
                  <td><code>{entry.version}</code></td>
                  <td>{entry.at}</td>
                  <td><code>{entry.actor}</code></td>
                  <td>{WORKFLOW_STAGE_LABELS[entry.stage] || entry.stage}</td>
                  <td>{entry.summary}</td>
                  <td>
                    <button
                      type="button"
                      className="rtic-btn"
                      onClick={() => onRollbackDraft(record.id, entry.version)}
                    >
                      Open rollback draft
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 style={{ marginTop: '1rem' }}>Field-Level Diff Viewer</h3>
        <div className="rtic-grid-2">
          <div className="rtic-field">
            <label htmlFor="rtic-diff-from">From version</label>
            <select
              id="rtic-diff-from"
              className="rtic-select"
              value={effectiveFrom}
              onChange={(e) => setFromVer(e.target.value)}
            >
              {versions.map((v) => (
                <option key={v.version} value={v.version}>{v.version}</option>
              ))}
            </select>
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-diff-to">To version</label>
            <select
              id="rtic-diff-to"
              className="rtic-select"
              value={effectiveTo}
              onChange={(e) => setToVer(e.target.value)}
            >
              {versions.map((v) => (
                <option key={v.version} value={v.version}>{v.version}</option>
              ))}
            </select>
          </div>
        </div>
        {diffs.length === 0 ? (
          <p style={{ marginTop: '0.6rem' }}>No field differences between selected versions.</p>
        ) : (
          <div className="rtic-table-wrap" style={{ marginTop: '0.6rem' }}>
            <table className="rtic-table">
              <thead>
                <tr>
                  <th>Field</th>
                  <th>Before ({effectiveFrom})</th>
                  <th>After ({effectiveTo})</th>
                </tr>
              </thead>
              <tbody>
                {diffs.map((d) => (
                  <tr key={d.field}>
                    <td><code>{d.field}</code></td>
                    <td>{d.before}</td>
                    <td>{d.after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <button
          type="button"
          className="rtic-btn rtic-btn--primary"
          style={{ marginTop: '1rem' }}
          onClick={() =>
            onExport(
              `${record.id.toLowerCase()}-audit-history.csv`,
              buildAuditCsv(record),
              'text/csv;charset=utf-8',
            )
          }
        >
          Export CWE-1236-safe CSV audit log
        </button>
      </section>
    </div>
  );
}

export function JurisdictionAndSourcesPanel({
  jurisdictionProfiles,
  sources,
  onUpdateConfig,
  configFeedback,
}) {
  const [editId, setEditId] = useState(jurisdictionProfiles[0].id);
  const selected = jurisdictionProfiles.find((j) => j.id === editId) || jurisdictionProfiles[0];
  const [maxFreshnessDays, setMaxFreshnessDays] = useState(String(selected.maxFreshnessDays));
  const [standardResponseDays, setStandardResponseDays] = useState(
    String(selected.standardResponseDays),
  );
  const [firstAppealWindowDays, setFirstAppealWindowDays] = useState(
    String(selected.firstAppealWindowDays),
  );

  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');

  const handleSelectProfile = (nextId) => {
    setEditId(nextId);
    const next = jurisdictionProfiles.find((j) => j.id === nextId);
    if (next) {
      setMaxFreshnessDays(String(next.maxFreshnessDays));
      setStandardResponseDays(String(next.standardResponseDays));
      setFirstAppealWindowDays(String(next.firstAppealWindowDays));
    }
  };

  const health = summarizeSourceHealth(sources, REFERENCE_DATE);
  const filtered = filterSources(sources, { query, tier: tierFilter, state: stateFilter }, REFERENCE_DATE);

  return (
    <div className="rtic-panel" role="tabpanel" aria-label="Configuration and Official Sources">
      <section className="rtic-card">
        <h2>Jurisdiction Configuration (Bounded, PUB-06 Only)</h2>
        <div className="rtic-grid-2">
          <div className="rtic-field">
            <label htmlFor="rtic-cfg-id">Jurisdiction</label>
            <select
              id="rtic-cfg-id"
              className="rtic-select"
              value={editId}
              onChange={(e) => handleSelectProfile(e.target.value)}
            >
              {jurisdictionProfiles.map((j) => (
                <option key={j.id} value={j.id}>{j.name}</option>
              ))}
            </select>
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-cfg-freshness">Max freshness days (30–365)</label>
            <input
              id="rtic-cfg-freshness"
              type="number"
              min="30"
              max="365"
              className="rtic-input"
              value={maxFreshnessDays}
              onChange={(e) => setMaxFreshnessDays(e.target.value)}
            />
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-cfg-std">Standard PIO response days (1–60)</label>
            <input
              id="rtic-cfg-std"
              type="number"
              min="1"
              max="60"
              className="rtic-input"
              value={standardResponseDays}
              onChange={(e) => setStandardResponseDays(e.target.value)}
            />
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-cfg-appeal">First Appeal window days (15–90)</label>
            <input
              id="rtic-cfg-appeal"
              type="number"
              min="15"
              max="90"
              className="rtic-input"
              value={firstAppealWindowDays}
              onChange={(e) => setFirstAppealWindowDays(e.target.value)}
            />
          </div>
        </div>
        <button
          type="button"
          className="rtic-btn rtic-btn--primary"
          style={{ marginTop: '0.75rem' }}
          onClick={() =>
            onUpdateConfig(editId, {
              maxFreshnessDays: Number(maxFreshnessDays),
              standardResponseDays: Number(standardResponseDays),
              firstAppealWindowDays: Number(firstAppealWindowDays),
            })
          }
        >
          Apply jurisdiction config
        </button>
        {configFeedback && (
          <div
            className={configFeedback.ok ? 'rtic-notice-box' : 'rtic-error-box'}
            role={configFeedback.ok ? 'status' : 'alert'}
            style={{ marginTop: '0.75rem' }}
          >
            {configFeedback.message}
          </div>
        )}
      </section>

      <section className="rtic-card">
        <h2>Official Sources Register &amp; Freshness Health</h2>
        <div className="rtic-kpi-row">
          <div className="rtic-kpi">
            <span className="rtic-kpi-label">Total</span>
            <span className="rtic-kpi-value">{health.total}</span>
          </div>
          <div className="rtic-kpi">
            <span className="rtic-kpi-label">[VERIFIED]</span>
            <span className="rtic-kpi-value">{health.verified}</span>
          </div>
          <div className="rtic-kpi">
            <span className="rtic-kpi-label">[OUTDATED]</span>
            <span className="rtic-kpi-value">{health.outdated}</span>
          </div>
          <div className="rtic-kpi">
            <span className="rtic-kpi-label">[CONFLICT] / [INCOMPLETE]</span>
            <span className="rtic-kpi-value">{health.conflicting + health.incomplete}</span>
          </div>
          <div className="rtic-kpi">
            <span className="rtic-kpi-label">[UNAVAILABLE] / [DEMO]</span>
            <span className="rtic-kpi-value">{health.unavailable} / {health.illustrative_demo}</span>
          </div>
        </div>

        <div className="rtic-grid-3" style={{ marginBottom: '0.85rem' }}>
          <div className="rtic-field">
            <label htmlFor="rtic-src-search">Search sources</label>
            <input
              id="rtic-src-search"
              type="search"
              className="rtic-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Maharashtra, CIC, Delhi"
            />
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-src-tier">Filter tier</label>
            <select
              id="rtic-src-tier"
              className="rtic-select"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
            >
              <option value="all">All tiers</option>
              {JURISDICTION_TIERS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-src-state">Filter freshness state</label>
            <select
              id="rtic-src-state"
              className="rtic-select"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
            >
              <option value="all">All states</option>
              <option value="verified">[VERIFIED]</option>
              <option value="outdated">[OUTDATED]</option>
              <option value="conflicting">[CONFLICT]</option>
              <option value="incomplete">[INCOMPLETE]</option>
              <option value="unavailable">[UNAVAILABLE]</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching official sources"
            message="Adjust or clear your filters to view the static RTI official source register."
            actionLabel="Clear filters"
            onAction={() => {
              setQuery('');
              setTierFilter('all');
              setStateFilter('all');
            }}
          />
        ) : (
          <div className="rtic-table-wrap">
            <table className="rtic-table">
              <thead>
                <tr>
                  <th>Source &amp; Authority</th>
                  <th>Source Date / Verified</th>
                  <th>Rule Version</th>
                  <th>State</th>
                  <th>Official Link</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((src) => {
                  const evalState = evaluateFreshness(src, REFERENCE_DATE);
                  const safeUrl = safeOfficialLink(src.sourceUrl);
                  return (
                    <tr key={src.id}>
                      <td>
                        <strong>{src.title}</strong>
                        <div><small>{src.authority} · {src.geography}</small></div>
                      </td>
                      <td>
                        <div>Source: {src.sourceDate}</div>
                        <div>Verified: {src.lastVerifiedAt}</div>
                      </td>
                      <td><code>{src.ruleVersion}</code></td>
                      <td>
                        <StatusBadge state={evalState.state} />{' '}
                        {src.dataKind === 'illustrative_demo' && <StatusBadge state="illustrative_demo" />}
                      </td>
                      <td>
                        {safeUrl ? (
                          <a
                            className="rtic-link"
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Open official site
                          </a>
                        ) : (
                          <span>Blocked non-official link</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rtic-card">
        <h2>Informational Guidance vs. Official Decision Matrix</h2>
        <div className="rtic-table-wrap">
          <table className="rtic-table">
            <thead>
              <tr>
                <th>Aspect</th>
                <th>This Civic Help Setu Tool</th>
                <th>Official Government Process</th>
              </tr>
            </thead>
            <tbody>
              {GUIDANCE_VS_DECISION_MATRIX.map((row) => (
                <tr key={row.aspect}>
                  <td><strong>{row.aspect}</strong></td>
                  <td>{row.thisTool}</td>
                  <td>{row.officialAction}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function CorrectionReportPanel() {
  const [issueType, setIssueType] = useState(CORRECTION_TYPES[0]);
  const [geography, setGeography] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [reportResult, setReportResult] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    setReportResult(
      buildCorrectionReportDraft({ issueType, geography, sourceUrl, summary }, REFERENCE_DATE),
    );
  };

  return (
    <div className="rtic-panel" role="tabpanel" aria-label="Report Correction">
      <section className="rtic-card">
        <h2>Draft a Local Source / Rule Correction Report</h2>
        <p>
          Generates a <strong>local, unsent JSON draft</strong>. Non-<code>.gov.in</code> /
          non-<code>.nic.in</code> links, credential prompts, and sensitive identifiers are blocked.
        </p>
        <form onSubmit={handleSubmit} className="rtic-panel" style={{ gap: '0.85rem' }}>
          <div className="rtic-grid-2">
            <div className="rtic-field">
              <label htmlFor="rtic-corr-type">Issue type</label>
              <select
                id="rtic-corr-type"
                className="rtic-select"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              >
                {CORRECTION_TYPES.map((t) => (
                  <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>
            <div className="rtic-field">
              <label htmlFor="rtic-corr-geo">State / UT / Authority scope</label>
              <input
                id="rtic-corr-geo"
                type="text"
                className="rtic-input"
                value={geography}
                onChange={(e) => setGeography(e.target.value)}
                placeholder="e.g., NCT of Delhi"
              />
            </div>
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-corr-url">Optional official HTTPS .gov.in / .nic.in URL</label>
            <input
              id="rtic-corr-url"
              type="url"
              className="rtic-input"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://cic.gov.in/"
            />
          </div>
          <div className="rtic-field">
            <label htmlFor="rtic-corr-summary">Summary of correction (no personal data)</label>
            <textarea
              id="rtic-corr-summary"
              className="rtic-textarea"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe the outdated link, rule amendment, or day-count issue."
            />
          </div>
          <div>
            <button type="submit" className="rtic-btn rtic-btn--primary">
              Generate local unsent draft
            </button>
          </div>
        </form>

        {reportResult && !reportResult.ok && (
          <div className="rtic-error-box" role="alert" style={{ marginTop: '0.85rem' }}>
            <ul>
              {reportResult.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        {reportResult?.ok && (
          <div className="rtic-notice-box" role="status" style={{ marginTop: '0.85rem' }}>
            <p><strong>Local unsent draft generated:</strong></p>
            <pre className="rtic-code-preview">{JSON.stringify(reportResult.draft, null, 2)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function GlossaryPanel() {
  return (
    <div className="rtic-panel" role="tabpanel" aria-label="Glossary and Related Links">
      <section className="rtic-card">
        <h2>RTI Timeline Glossary (Plain Language)</h2>
        <dl style={{ margin: 0, display: 'grid', gap: '0.75rem' }}>
          {GLOSSARY.map((entry) => (
            <div key={entry.term}>
              <dt style={{ fontWeight: 700 }}>{entry.term}</dt>
              <dd style={{ margin: '0.2rem 0 0' }}>{entry.definition}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="rtic-card">
        <h2>Related Civic Help Setu Workflows</h2>
        <ul style={{ margin: 0, paddingLeft: '1.25rem', display: 'grid', gap: '0.5rem' }}>
          {RELATED_ROUTES.map((route) => (
            <li key={route.path}>
              <Link className="rtic-link" to={route.path}>
                <strong>{route.label}</strong>
              </Link>{' '}
              — {route.description}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
