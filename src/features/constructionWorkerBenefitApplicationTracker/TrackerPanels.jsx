/**
 * @file TrackerPanels.jsx
 * @description Accessible, modular UI panels for the Construction Worker Welfare
 * Board Benefit Application Tracker (#7273). Every external URL passes through
 * HTTPS sanitization and every free-text field is redacted before storage or export.
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  APPLICATION_STAGES,
  BENEFIT_TYPES,
  BOARD_PROFILES,
  DATA_STATUS_META,
  GLOSSARY_ITEMS,
  OFFICIAL_SOURCES,
  REGISTRATION_STATUS_OPTIONS,
} from './catalog.js';
import {
  assessSourceFreshness,
  buildPrivacySafeSummaryText,
  buildSourceCorrectionDraft,
  computeApplicationSummary,
  exportApplicationsAsCsv,
  exportApplicationsAsJson,
  getBenefitById,
  getBoardById,
} from './engine.js';
import { containsSensitivePatterns, redactSensitiveText } from './privacy.js';
import {
  CORRECTION_ISSUE_TYPES,
  validateApplicationEntry,
  validateCorrectionDraft,
} from './schema.js';

function StatusBadge({ status }) {
  const meta = DATA_STATUS_META[status] || DATA_STATUS_META.unverified;
  return (
    <span className={`cwbat-badge cwbat-badge--${meta.tone}`}>
      <span aria-hidden="true">{meta.symbol}</span> {meta.label}
    </span>
  );
}

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function EligibilityAndContributionPanel({
  copy,
  formState,
  fieldErrors,
  evaluation,
  docs,
  onFieldChange,
  onCheck,
  onReset,
}) {
  const [summaryPreview, setSummaryPreview] = useState('');

  const outcomeTone =
    evaluation.outcome === 'urgent_action'
      ? 'urgent'
      : evaluation.outcome === 'action_needed_gap'
        ? 'error'
        : evaluation.outcome === 'missing_info'
          ? 'warning'
          : 'success';

  const handleGenerateSummary = () => {
    setSummaryPreview(buildPrivacySafeSummaryText(evaluation, docs));
  };

  return (
    <div>
      <section className="cwbat-card" aria-labelledby="cwbat-elig-heading">
        <h2 id="cwbat-elig-heading">Board-Specific Eligibility &amp; Contribution Check</h2>
        <p className="cwbat-meta">
          Based on BOCW Act 1996 baseline provisions and state board portal metadata. Leave optional fields blank if unsure — missing values are flagged honestly instead of guessed.
        </p>

        <div className="cwbat-grid" style={{ marginTop: '0.9rem' }}>
          <div className="cwbat-field">
            <label htmlFor="cwbat-board">{copy.boardLabel}</label>
            <select
              id="cwbat-board"
              value={formState.boardId}
              onChange={(e) => onFieldChange('boardId', e.target.value)}
              aria-invalid={Boolean(fieldErrors.boardId)}
              aria-describedby={fieldErrors.boardId ? 'cwbat-board-err' : undefined}
            >
              {BOARD_PROFILES.map((board) => (
                <option key={board.id} value={board.id}>
                  {board.stateName} — {board.shortName}
                </option>
              ))}
            </select>
            {fieldErrors.boardId && (
              <p id="cwbat-board-err" className="cwbat-field-error" role="alert">
                {fieldErrors.boardId}
              </p>
            )}
          </div>

          <div className="cwbat-field">
            <label htmlFor="cwbat-benefit">{copy.benefitLabel}</label>
            <select
              id="cwbat-benefit"
              value={formState.benefitType}
              onChange={(e) => onFieldChange('benefitType', e.target.value)}
              aria-invalid={Boolean(fieldErrors.benefitType)}
            >
              {BENEFIT_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="cwbat-field">
            <label htmlFor="cwbat-reg-status">{copy.regStatusLabel}</label>
            <select
              id="cwbat-reg-status"
              value={formState.registrationStatus}
              onChange={(e) => onFieldChange('registrationStatus', e.target.value)}
            >
              {REGISTRATION_STATUS_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="cwbat-field">
            <label htmlFor="cwbat-age">{copy.ageLabel}</label>
            <input
              id="cwbat-age"
              type="number"
              min="14"
              max="100"
              inputMode="numeric"
              value={formState.age}
              onChange={(e) => onFieldChange('age', e.target.value)}
              placeholder="e.g., 34"
              aria-invalid={Boolean(fieldErrors.age)}
              aria-describedby={fieldErrors.age ? 'cwbat-age-err' : undefined}
            />
            {fieldErrors.age && (
              <p id="cwbat-age-err" className="cwbat-field-error" role="alert">
                {fieldErrors.age}
              </p>
            )}
          </div>

          <div className="cwbat-field">
            <label htmlFor="cwbat-workdays">{copy.workDaysLabel}</label>
            <input
              id="cwbat-workdays"
              type="number"
              min="0"
              max="366"
              inputMode="numeric"
              value={formState.workDaysLast12Months}
              onChange={(e) => onFieldChange('workDaysLast12Months', e.target.value)}
              placeholder="e.g., 120"
              aria-invalid={Boolean(fieldErrors.workDaysLast12Months)}
              aria-describedby={fieldErrors.workDaysLast12Months ? 'cwbat-workdays-err' : undefined}
            />
            {fieldErrors.workDaysLast12Months && (
              <p id="cwbat-workdays-err" className="cwbat-field-error" role="alert">
                {fieldErrors.workDaysLast12Months}
              </p>
            )}
          </div>

          <div className="cwbat-field">
            <label htmlFor="cwbat-unpaid">{copy.unpaidMonthsLabel}</label>
            <input
              id="cwbat-unpaid"
              type="number"
              min="0"
              max="240"
              inputMode="numeric"
              value={formState.unpaidContributionMonths}
              onChange={(e) => onFieldChange('unpaidContributionMonths', e.target.value)}
              placeholder="e.g., 0"
              aria-invalid={Boolean(fieldErrors.unpaidContributionMonths)}
              aria-describedby={fieldErrors.unpaidContributionMonths ? 'cwbat-unpaid-err' : undefined}
            />
            {fieldErrors.unpaidContributionMonths && (
              <p id="cwbat-unpaid-err" className="cwbat-field-error" role="alert">
                {fieldErrors.unpaidContributionMonths}
              </p>
            )}
          </div>
        </div>

        {formState.benefitType === 'education' && (
          <label className="cwbat-checkbox">
            <input
              type="checkbox"
              checked={formState.isStudentDependentEnrolled}
              onChange={(e) => onFieldChange('isStudentDependentEnrolled', e.target.checked)}
            />
            <span>Dependent student is currently enrolled in a recognised school, college, or course.</span>
          </label>
        )}

        {formState.benefitType === 'maternity' && (
          <label className="cwbat-checkbox">
            <input
              type="checkbox"
              checked={formState.isMaternityClaimWithinLimit}
              onChange={(e) => onFieldChange('isMaternityClaimWithinLimit', e.target.checked)}
            />
            <span>Claim appears to be within your state board’s waiting period and delivery limit (verify circular).</span>
          </label>
        )}

        {formState.benefitType === 'accident' && (
          <label className="cwbat-checkbox">
            <input
              type="checkbox"
              checked={formState.hasMedicalOrIncidentRecord}
              onChange={(e) => onFieldChange('hasMedicalOrIncidentRecord', e.target.checked)}
            />
            <span>Medical admission/discharge paper, disability certificate, or FIR/death record is available.</span>
          </label>
        )}

        <div className="cwbat-actions">
          <button type="button" className="cwbat-btn" onClick={onCheck}>
            {copy.checkButton}
          </button>
          <button type="button" className="cwbat-btn cwbat-btn--secondary" onClick={handleGenerateSummary}>
            Preview Privacy-Safe Summary
          </button>
          <button type="button" className="cwbat-btn cwbat-btn--secondary" onClick={onReset}>
            {copy.resetButton}
          </button>
        </div>
      </section>

      <section className="cwbat-card" aria-labelledby="cwbat-result-heading" aria-live="polite">
        <div className="cwbat-item-header">
          <h2 id="cwbat-result-heading">{evaluation.benefit.label} — {evaluation.board.shortName}</h2>
          <StatusBadge status={evaluation.freshness.status} />
        </div>
        <p>{evaluation.benefit.plainSummary}</p>

        <div className={`cwbat-banner cwbat-banner--${outcomeTone}`} role="status">
          <strong>{evaluation.headline}</strong>
        </div>

        <h3>Key Checks &amp; Contribution Findings</h3>
        <ul className="cwbat-list">
          {evaluation.findings.map((finding) => (
            <li key={finding.code} className="cwbat-item">
              <div className="cwbat-item-header">
                <strong>{finding.label}</strong>
                <span
                  className={`cwbat-badge cwbat-badge--${
                    finding.status === 'ok'
                      ? 'success'
                      : finding.status === 'warning'
                        ? 'warning'
                        : 'danger'
                  }`}
                >
                  {finding.status.toUpperCase()}
                </span>
              </div>
              <p className="cwbat-meta">{finding.detail}</p>
            </li>
          ))}
        </ul>

        <h3 style={{ marginTop: '1rem' }}>Recommended Next Steps</h3>
        <ul>
          {evaluation.nextSteps.map((step, idx) => (
            <li key={idx}>{step}</li>
          ))}
        </ul>

        <h3>Transparency Caveats &amp; Provenance</h3>
        <ul>
          {evaluation.caveats.map((caveat, idx) => (
            <li key={idx}>{caveat}</li>
          ))}
        </ul>
        <p className="cwbat-meta">
          Jurisdiction: <strong>{evaluation.jurisdictionLabel}</strong> · Board last verified:{' '}
          <strong>{evaluation.lastVerifiedDate}</strong> · Statutory baseline:{' '}
          {evaluation.actSource?.url ? (
            <a href={evaluation.actSource.url} target="_blank" rel="noopener noreferrer">
              BOCW Act 1996 (India Code)
            </a>
          ) : (
            'BOCW Act 1996'
          )}
          {' · '}
          Official board portal:{' '}
          {evaluation.freshness.safeUrl ? (
            <a href={evaluation.freshness.safeUrl} target="_blank" rel="noopener noreferrer">
              {evaluation.freshness.safeUrl}
            </a>
          ) : (
            'Unavailable — verify via labour.gov.in'
          )}
        </p>

        {summaryPreview && (
          <div style={{ marginTop: '1rem' }}>
            <h3>Privacy-Safe Text Summary</h3>
            <pre className="cwbat-pre">{summaryPreview}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function DocumentMatrixPanel({ board, benefit, docs, checkedDocIds, onToggleDoc }) {
  const checkedCount = docs.filter((d) => checkedDocIds.includes(d.id)).length;

  return (
    <section className="cwbat-card" aria-labelledby="cwbat-docs-heading">
      <div className="cwbat-item-header">
        <h2 id="cwbat-docs-heading">Document Matrix — {benefit.label}</h2>
        <span className="cwbat-badge cwbat-badge--neutral">
          {checkedCount} / {docs.length} ready
        </span>
      </div>
      <p className="cwbat-meta">
        Checklist for <strong>{board.boardName}</strong>. Do NOT upload or type raw Aadhaar, PAN, bank account numbers, or certificates into this page — tick items locally as you gather physical/PDF copies.
      </p>

      <div className="cwbat-table-wrap" style={{ marginTop: '0.9rem' }}>
        <table className="cwbat-table">
          <thead>
            <tr>
              <th scope="col">Ready</th>
              <th scope="col">Document</th>
              <th scope="col">Requirement</th>
              <th scope="col">Accepted Formats &amp; Alternatives</th>
              <th scope="col">Common Rejection Reason</th>
              <th scope="col">Official Source &amp; Verified</th>
            </tr>
          </thead>
          <tbody>
            {docs.map((doc) => {
              const checked = checkedDocIds.includes(doc.id);
              return (
                <tr key={doc.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Mark ${doc.name} ready`}
                      checked={checked}
                      onChange={() => onToggleDoc(doc.id)}
                    />
                  </td>
                  <td>
                    <strong>{doc.name}</strong>
                    <div className="cwbat-meta">{doc.boardConfirmationHint}</div>
                  </td>
                  <td>{doc.requirement}</td>
                  <td>{doc.acceptedAlternatives}</td>
                  <td>{doc.commonRejectionReason}</td>
                  <td>
                    <div>{doc.sourceAuthority}</div>
                    <div className="cwbat-meta">Verified: {doc.sourceLastVerified}</div>
                    {doc.sourceUrl && (
                      <a href={doc.sourceUrl} target="_blank" rel="noopener noreferrer">
                        Open source
                      </a>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function ApplicationStageTrackerPanel({
  copy,
  defaultBoardId,
  defaultBenefitType,
  applications,
  referenceDate,
  onAddApplication,
  onUpdateStage,
  onDeleteApplication,
}) {
  const [label, setLabel] = useState('');
  const [boardId, setBoardId] = useState(defaultBoardId);
  const [benefitType, setBenefitType] = useState(defaultBenefitType);
  const [stage, setStage] = useState('draft_prep');
  const [submittedDate, setSubmittedDate] = useState('');
  const [lastCheckedDate, setLastCheckedDate] = useState('');
  const [notes, setNotes] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [formErrors, setFormErrors] = useState({});
  const [feedback, setFeedback] = useState(null);

  const summary = computeApplicationSummary(applications, referenceDate);
  const validBoardIds = BOARD_PROFILES.map((b) => b.id);
  const filteredApps =
    stageFilter === 'all' ? applications : applications.filter((a) => a.stage === stageFilter);

  const handleSubmit = (e) => {
    e.preventDefault();
    const validation = validateApplicationEntry(
      { label, boardId, benefitType, stage, submittedDate, lastCheckedDate, notes },
      validBoardIds
    );
    if (!validation.valid) {
      setFormErrors(validation.errors);
      setFeedback({ tone: 'error', text: 'Please fix the highlighted fields before adding this entry.' });
      return;
    }

    const hadSensitive = containsSensitivePatterns(label) || containsSensitivePatterns(notes);
    const entry = {
      id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label: redactSensitiveText(label, { maxLength: 80, multiline: false }),
      boardId,
      benefitType,
      stage,
      submittedDate,
      lastCheckedDate,
      notes: redactSensitiveText(notes, { maxLength: 400, multiline: true }),
    };

    onAddApplication(entry);
    setLabel('');
    setSubmittedDate('');
    setLastCheckedDate('');
    setNotes('');
    setFormErrors({});
    setFeedback({
      tone: 'success',
      text: hadSensitive
        ? 'Entry saved locally. Sensitive identifiers (ID/phone/bank/OTP patterns) were automatically redacted.'
        : 'Application entry saved on this device only.',
    });
  };

  return (
    <div>
      <section className="cwbat-card" aria-labelledby="cwbat-stages-heading">
        <h2 id="cwbat-stages-heading">Standard Application Lifecycle Stages</h2>
        <ol className="cwbat-list">
          {APPLICATION_STAGES.map((item) => (
            <li key={item.id} className="cwbat-item">
              <strong>
                Stage {item.order}: {item.label}
              </strong>
              <p className="cwbat-meta">{item.plainMeaning}</p>
              <p className="cwbat-meta">
                <em>Citizen action:</em> {item.citizenAction}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="cwbat-card" aria-labelledby="cwbat-local-tracker-heading">
        <h2 id="cwbat-local-tracker-heading">Personal Device-Only Tracker</h2>
        <p className="cwbat-meta">{copy.privacyNote}</p>

        <div className="cwbat-kpi-row" style={{ marginTop: '0.8rem' }}>
          <div className="cwbat-kpi">
            <div className="cwbat-kpi-value">{summary.total}</div>
            <div className="cwbat-kpi-label">Tracked entries</div>
          </div>
          <div className="cwbat-kpi">
            <div className="cwbat-kpi-value">{summary.queriesRaised}</div>
            <div className="cwbat-kpi-label">Queries raised</div>
          </div>
          <div className="cwbat-kpi">
            <div className="cwbat-kpi-value">{summary.rejectedOrStalled}</div>
            <div className="cwbat-kpi-label">Rejected / stalled</div>
          </div>
          <div className="cwbat-kpi">
            <div className="cwbat-kpi-value">{summary.staleChecks}</div>
            <div className="cwbat-kpi-label">Not checked &gt;30 days</div>
          </div>
        </div>

        {feedback && (
          <div
            className={`cwbat-banner cwbat-banner--${feedback.tone}`}
            role={feedback.tone === 'error' ? 'alert' : 'status'}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="cwbat-grid">
            <div className="cwbat-field">
              <label htmlFor="cwbat-app-label">Short Non-Personal Label *</label>
              <input
                id="cwbat-app-label"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g., Renewal 2026"
                aria-invalid={Boolean(formErrors.label)}
                aria-describedby={formErrors.label ? 'cwbat-app-label-err' : undefined}
              />
              {formErrors.label && (
                <p id="cwbat-app-label-err" className="cwbat-field-error" role="alert">
                  {formErrors.label}
                </p>
              )}
            </div>

            <div className="cwbat-field">
              <label htmlFor="cwbat-app-board">Welfare Board</label>
              <select id="cwbat-app-board" value={boardId} onChange={(e) => setBoardId(e.target.value)}>
                {BOARD_PROFILES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.stateName} ({b.shortName})
                  </option>
                ))}
              </select>
            </div>

            <div className="cwbat-field">
              <label htmlFor="cwbat-app-benefit">Benefit Type</label>
              <select id="cwbat-app-benefit" value={benefitType} onChange={(e) => setBenefitType(e.target.value)}>
                {BENEFIT_TYPES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="cwbat-field">
              <label htmlFor="cwbat-app-stage">Current Stage</label>
              <select id="cwbat-app-stage" value={stage} onChange={(e) => setStage(e.target.value)}>
                {APPLICATION_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.order}. {st.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="cwbat-field">
              <label htmlFor="cwbat-app-submitted">Submitted Date (YYYY-MM-DD, optional)</label>
              <input
                id="cwbat-app-submitted"
                type="date"
                value={submittedDate}
                onChange={(e) => setSubmittedDate(e.target.value)}
                aria-invalid={Boolean(formErrors.submittedDate)}
              />
              {formErrors.submittedDate && (
                <p className="cwbat-field-error" role="alert">
                  {formErrors.submittedDate}
                </p>
              )}
            </div>

            <div className="cwbat-field">
              <label htmlFor="cwbat-app-checked">Last Checked Date (YYYY-MM-DD, optional)</label>
              <input
                id="cwbat-app-checked"
                type="date"
                value={lastCheckedDate}
                onChange={(e) => setLastCheckedDate(e.target.value)}
                aria-invalid={Boolean(formErrors.lastCheckedDate)}
              />
              {formErrors.lastCheckedDate && (
                <p className="cwbat-field-error" role="alert">
                  {formErrors.lastCheckedDate}
                </p>
              )}
            </div>
          </div>

          <div className="cwbat-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="cwbat-app-notes">Notes (no personal IDs, optional)</label>
            <textarea
              id="cwbat-app-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Bonafide stamp requested; revisit district office after obtaining copy."
              aria-invalid={Boolean(formErrors.notes)}
            />
            {formErrors.notes && (
              <p className="cwbat-field-error" role="alert">
                {formErrors.notes}
              </p>
            )}
          </div>

          <div className="cwbat-actions">
            <button type="submit" className="cwbat-btn">
              Add Tracker Entry
            </button>
            <button
              type="button"
              className="cwbat-btn cwbat-btn--secondary"
              disabled={applications.length === 0}
              onClick={() =>
                downloadTextFile(
                  'bocw-tracker-export.json',
                  exportApplicationsAsJson(applications),
                  'application/json;charset=utf-8'
                )
              }
            >
              Export JSON
            </button>
            <button
              type="button"
              className="cwbat-btn cwbat-btn--secondary"
              disabled={applications.length === 0}
              onClick={() =>
                downloadTextFile(
                  'bocw-tracker-export.csv',
                  exportApplicationsAsCsv(applications),
                  'text/csv;charset=utf-8'
                )
              }
            >
              Export CSV
            </button>
          </div>
        </form>

        <div className="cwbat-field" style={{ marginTop: '1rem', maxWidth: '300px' }}>
          <label htmlFor="cwbat-stage-filter">Filter saved entries by stage</label>
          <select id="cwbat-stage-filter" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
            <option value="all">All stages ({applications.length})</option>
            {APPLICATION_STAGES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label} ({summary.byStage[st.id] || 0})
              </option>
            ))}
          </select>
        </div>

        <div style={{ marginTop: '1rem' }}>
          {filteredApps.length === 0 ? (
            <EmptyState
              compact
              title="No local tracker entries yet"
              message={
                applications.length === 0
                  ? 'Add a non-personal entry above to track your registration, renewal, or benefit claim stages on this device.'
                  : 'No entries match the selected stage filter.'
              }
              provenanceNote="Stored strictly in your browser (localStorage) with automatic redaction."
            />
          ) : (
            <ul className="cwbat-list">
              {filteredApps.map((app) => (
                <li key={app.id} className="cwbat-item">
                  <div className="cwbat-item-header">
                    <strong>{app.label}</strong>
                    <span className="cwbat-badge cwbat-badge--neutral">
                      {getBoardById(app.boardId).shortName} · {getBenefitById(app.benefitType).label}
                    </span>
                  </div>
                  <div className="cwbat-grid">
                    <div className="cwbat-field">
                      <label htmlFor={`stage-${app.id}`}>Stage</label>
                      <select
                        id={`stage-${app.id}`}
                        value={app.stage}
                        onChange={(e) => onUpdateStage(app.id, e.target.value)}
                      >
                        {APPLICATION_STAGES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.order}. {st.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <p className="cwbat-meta">
                        Submitted: <strong>{app.submittedDate || 'Not recorded'}</strong>
                      </p>
                      <p className="cwbat-meta">
                        Last checked: <strong>{app.lastCheckedDate || 'Not recorded'}</strong>
                      </p>
                    </div>
                  </div>
                  {app.notes && <p className="cwbat-meta" style={{ marginTop: '0.5rem' }}>{app.notes}</p>}
                  <div className="cwbat-actions">
                    <button
                      type="button"
                      className="cwbat-btn cwbat-btn--danger"
                      onClick={() => onDeleteApplication(app.id)}
                    >
                      Delete Entry
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

export function AppealEscalationPanel({
  board,
  hasRejectionOrder,
  onToggleRejectionOrder,
  escalationSteps,
}) {
  return (
    <section className="cwbat-card" aria-labelledby="cwbat-esc-heading">
      <h2 id="cwbat-esc-heading">Appeals &amp; Escalation Paths — {board.shortName}</h2>
      <p className="cwbat-meta">
        Distinguishes formal statutory appeals (against written rejections/cessations) from service-delivery grievances (like CPGRAMS). Exact filing fees and deadlines depend on your state rules and written order.
      </p>

      <label className="cwbat-checkbox" style={{ marginTop: '0.6rem' }}>
        <input
          type="checkbox"
          checked={hasRejectionOrder}
          onChange={(e) => onToggleRejectionOrder(e.target.checked)}
        />
        <span>I have received a written rejection or cessation order from the board office.</span>
      </label>

      <ol className="cwbat-list">
        {escalationSteps.map((step) => (
          <li
            key={step.id}
            className={`cwbat-item${step.highlighted ? ' cwbat-item--highlight' : ''}`}
          >
            <div className="cwbat-item-header">
              <strong>
                Step {step.step}: {step.title}
              </strong>
              {step.highlighted && <span className="cwbat-badge cwbat-badge--success">Recommended check</span>}
            </div>
            <p>{step.scope}</p>
            <p className="cwbat-meta">
              <strong>When to use:</strong> {step.whenToUse}
            </p>
            <p className="cwbat-meta">
              <strong>Scope note:</strong> {step.distinction}
            </p>
            {step.boardSpecificNote && (
              <p className="cwbat-meta">
                <strong>{board.shortName} detail:</strong> {step.boardSpecificNote}
              </p>
            )}
            {step.priorityNote && (
              <p className="cwbat-meta">
                <strong>Why highlighted:</strong> {step.priorityNote}
              </p>
            )}
            <p className="cwbat-meta">
              <strong>Fee &amp; deadline:</strong> {step.feeAndDeadline}
            </p>
            <p className="cwbat-meta">
              Source: {step.sourceTitle} (Verified: {step.sourceLastVerified}){' '}
              {step.sourceUrl && (
                <a href={step.sourceUrl} target="_blank" rel="noopener noreferrer">
                  Open official link
                </a>
              )}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SourceRegistryPanel({ referenceDate }) {
  const [filter, setFilter] = useState('all');

  const evaluated = OFFICIAL_SOURCES.map((src) => ({
    ...src,
    freshness: assessSourceFreshness(src, referenceDate),
  }));

  const filtered =
    filter === 'all'
      ? evaluated
      : filter === 'official'
        ? evaluated.filter((s) => s.dataKind === 'official_reference')
        : evaluated.filter((s) => s.freshness.needsReview);

  return (
    <section className="cwbat-card" aria-labelledby="cwbat-sources-heading">
      <div className="cwbat-item-header">
        <h2 id="cwbat-sources-heading">Official Sources &amp; Review Dates</h2>
        <span className="cwbat-badge cwbat-badge--neutral">Review date: {referenceDate}</span>
      </div>
      <p className="cwbat-meta">
        Every central Act and state board link carries its jurisdiction and last-verified date. Entries flagged stale (&gt;180 days), conflicting, expired, or unavailable are surfaced transparently instead of guessing values.
      </p>

      <div className="cwbat-actions" role="group" aria-label="Filter sources">
        <button
          type="button"
          className={`cwbat-btn${filter === 'all' ? '' : ' cwbat-btn--secondary'}`}
          onClick={() => setFilter('all')}
        >
          All ({evaluated.length})
        </button>
        <button
          type="button"
          className={`cwbat-btn${filter === 'official' ? '' : ' cwbat-btn--secondary'}`}
          onClick={() => setFilter('official')}
        >
          Official References
        </button>
        <button
          type="button"
          className={`cwbat-btn${filter === 'needs_review' ? '' : ' cwbat-btn--secondary'}`}
          onClick={() => setFilter('needs_review')}
        >
          Needs Review / Edge Cases
        </button>
      </div>

      <ul className="cwbat-list" style={{ marginTop: '1rem' }}>
        {filtered.map((src) => (
          <li key={src.id} className="cwbat-item">
            <div className="cwbat-item-header">
              <strong>{src.title}</strong>
              <StatusBadge status={src.freshness.status} />
            </div>
            <p className="cwbat-meta">
              Authority: {src.authority} · Jurisdiction: <strong>{src.jurisdiction}</strong> · Kind:{' '}
              {src.dataKind === 'illustrative_edge_case' ? 'Illustrative edge case' : 'Official reference'}
            </p>
            <p className="cwbat-meta">
              Last verified: <strong>{src.lastVerifiedDate || 'Missing'}</strong>
              {src.freshness.daysSinceVerified !== null ? ` (${src.freshness.daysSinceVerified} days from review date)` : ''}
            </p>
            <p>{src.coverageNote}</p>
            {src.freshness.warning && (
              <div className="cwbat-banner cwbat-banner--warning">{src.freshness.warning}</div>
            )}
            {src.freshness.safeUrl ? (
              <a href={src.freshness.safeUrl} target="_blank" rel="noopener noreferrer">
                {src.freshness.safeUrl}
              </a>
            ) : (
              <span className="cwbat-meta">No active HTTPS URL verified.</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ReportDataGapPanel({ defaultBoardId }) {
  const [boardId, setBoardId] = useState(defaultBoardId);
  const [issueType, setIssueType] = useState('outdated_link');
  const [summary, setSummary] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [errors, setErrors] = useState({});
  const [draft, setDraft] = useState('');

  const handleBuild = (e) => {
    e.preventDefault();
    const validation = validateCorrectionDraft({ issueType, summary, officialUrl });
    if (!validation.valid) {
      setErrors(validation.errors);
      setDraft('');
      return;
    }
    setErrors({});
    setDraft(buildSourceCorrectionDraft({ boardId, issueType, summary, officialUrl }));
  };

  return (
    <section className="cwbat-card" aria-labelledby="cwbat-gap-heading">
      <h2 id="cwbat-gap-heading">Report an Outdated Rule, Broken Link, or Missing Board</h2>
      <p className="cwbat-meta">
        Generates a privacy-safe markdown note that contributors can paste into a GitHub issue. Nothing is transmitted automatically, and personal identifiers are redacted.
      </p>

      <form onSubmit={handleBuild} noValidate style={{ marginTop: '0.8rem' }}>
        <div className="cwbat-grid">
          <div className="cwbat-field">
            <label htmlFor="cwbat-gap-board">Board / Jurisdiction</label>
            <select id="cwbat-gap-board" value={boardId} onChange={(e) => setBoardId(e.target.value)}>
              {BOARD_PROFILES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.stateName} ({b.shortName})
                </option>
              ))}
            </select>
          </div>
          <div className="cwbat-field">
            <label htmlFor="cwbat-gap-type">Issue Category</label>
            <select id="cwbat-gap-type" value={issueType} onChange={(e) => setIssueType(e.target.value)}>
              {CORRECTION_ISSUE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="cwbat-field">
            <label htmlFor="cwbat-gap-url">Official HTTPS URL (optional)</label>
            <input
              id="cwbat-gap-url"
              type="url"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://..."
              aria-invalid={Boolean(errors.officialUrl)}
            />
            {errors.officialUrl && (
              <p className="cwbat-field-error" role="alert">
                {errors.officialUrl}
              </p>
            )}
          </div>
        </div>
        <div className="cwbat-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="cwbat-gap-summary">Description (min 10 characters, no personal info)</label>
          <textarea
            id="cwbat-gap-summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe which circular changed, expired, or moved."
            aria-invalid={Boolean(errors.summary)}
          />
          {errors.summary && (
            <p className="cwbat-field-error" role="alert">
              {errors.summary}
            </p>
          )}
        </div>
        <div className="cwbat-actions">
          <button type="submit" className="cwbat-btn">
            Generate Sanitized Draft
          </button>
        </div>
      </form>

      {draft && (
        <div style={{ marginTop: '1rem' }} role="status">
          <h3>Generated Draft (Ready to Review &amp; Paste)</h3>
          <pre className="cwbat-pre">{draft}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="cwbat-card" aria-labelledby="cwbat-glossary-heading">
      <h2 id="cwbat-glossary-heading">Plain-Language Glossary</h2>
      <dl className="cwbat-list">
        {GLOSSARY_ITEMS.map((item) => (
          <div key={item.term} className="cwbat-item">
            <dt>
              <strong>{item.term}</strong>
            </dt>
            <dd style={{ margin: '0.3rem 0 0' }}>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
