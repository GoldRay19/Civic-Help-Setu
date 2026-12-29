import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  Info,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { EmptyState, ErrorState } from '../../components/common/AsyncStatePanel.jsx';
import {
  GLOSSARY_TERMS,
  LIFECYCLE_STAGES,
  OFFICIAL_SOURCES,
  STATES_AND_JURISDICTIONS,
} from './catalog.js';
import {
  buildEscalationDraft,
  buildGapReportDraft,
  evaluateCorrectionGuidance,
  evaluateSourceFreshness,
  getSourceById,
} from './engine.js';
import { detectSensitiveDataWarnings, safeOfficialHttpsUrl } from './privacy.js';
import {
  VALID_APPLICATION_TYPES,
  VALID_BANK_STATUSES,
  VALID_EDUCATION_LEVELS,
  VALID_PFMS_STATUSES,
  VALID_STUDY_MODES,
  VALID_VERIFICATION_STAGES,
  validateMilestoneEntry,
} from './schema.js';

const EDUCATION_LABELS = {
  pre_matric: 'Pre-Matric (Classes 1–10)',
  post_matric: 'Post-Matric (Classes 11–12 / Diploma)',
  higher_education: 'Higher Education (UG / PG / PhD)',
  professional_technical: 'Professional / Technical Courses',
};

const STAGE_LABELS = {
  not_submitted: 'Not yet submitted',
  institute_pending: 'Pending at Institute (INO)',
  institute_defected: 'Defected / Sent back by Institute',
  institute_rejected: 'Rejected by Institute',
  district_state_pending: 'Pending at District / State Nodal Officer',
  district_state_defected: 'Defected / Suspect Data at District or State',
  merit_or_sanction_pending: 'Approved / Pending Merit or Sanction',
  pfms_sent: 'Sent to PFMS / State Treasury',
  credited: 'Marked Credited on Portal',
  unknown: 'Unclear / Portal Unavailable',
};

const PFMS_LABELS = {
  not_checked: 'Not checked yet',
  api_unavailable: 'Portal / Status API unavailable',
  pending_agency_approval: 'Pending agency approval',
  under_processing_bank: 'Under processing with bank',
  payment_rejected: 'Payment rejected by PFMS / bank',
  payment_success: 'Payment success shown on PFMS',
  partial_credit: 'Partial installment released',
  duplicate_notice: 'Duplicate payment notice flagged',
  record_not_found: 'Record not found on PFMS',
};

const BANK_LABELS = {
  not_checked: 'Not checked yet',
  no_credit: 'No credit received',
  partial_credit: 'Partial amount received',
  full_credit: 'Full expected amount received',
  account_frozen_or_closed: 'Account frozen, dormant, or closed',
  aadhaar_unseeded: 'Aadhaar NOT seeded on NPCI mapper',
  name_mismatch: 'Name mismatch between bank / Aadhaar / form',
};

const STATUS_BADGE_MAP = {
  verified: { label: 'VERIFIED', cls: 'ssl-badge--verified' },
  stale: { label: 'STALE (>180d)', cls: 'ssl-badge--stale' },
  conflicting: { label: 'CONFLICTING', cls: 'ssl-badge--conflicting' },
  expired: { label: 'EXPIRED', cls: 'ssl-badge--expired' },
  unavailable: { label: 'API UNAVAILABLE', cls: 'ssl-badge--unavailable' },
  unverified: { label: 'UNVERIFIED', cls: 'ssl-badge--unverified' },
};

function StatusBadge({ status }) {
  const meta = STATUS_BADGE_MAP[status] || STATUS_BADGE_MAP.unverified;
  return (
    <span className={`ssl-badge ${meta.cls}`}>
      {status === 'verified' ? (
        <CheckCircle2 size={13} aria-hidden="true" />
      ) : (
        <AlertTriangle size={13} aria-hidden="true" />
      )}
      {meta.label}
    </span>
  );
}

function OfficialLink({ url, label }) {
  const safe = safeOfficialHttpsUrl(url);
  if (!safe) {
    return <span className="ssl-muted">Official link unavailable</span>;
  }
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className="ssl-ext-link"
    >
      {label || safe}
      <ExternalLink size={13} aria-hidden="true" />
      <span className="ssl-sr-only"> (opens official external site in new tab)</span>
    </a>
  );
}

export function DiscoverAndEligibilityPanel({
  copy,
  stateCode,
  jurisdiction,
  filters,
  onFiltersChange,
  filteredSchemes,
  onResetFilters,
  eligibilityInput,
  onEligibilityChange,
  onRunEligibility,
  eligibilityResult,
  onSelectSchemeForDocs,
}) {
  return (
    <div className="ssl-stack">
      <section className="ssl-card" aria-labelledby="ssl-discovery-heading">
        <h2 id="ssl-discovery-heading">Scheme Discovery Filters</h2>
        <p className="ssl-lead">
          Showing tracks for <strong>{jurisdiction.name}</strong> ({jurisdiction.portalName}). Exact fees,
          cutoffs, and income caps change every academic year — verify live notices on the linked official portal.
        </p>

        <div className="ssl-grid-3">
          <label className="ssl-field">
            <span>Education level</span>
            <select
              value={filters.educationLevel}
              onChange={(e) => onFiltersChange({ ...filters, educationLevel: e.target.value })}
            >
              <option value="ALL">All levels</option>
              {VALID_EDUCATION_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {EDUCATION_LABELS[level]}
                </option>
              ))}
            </select>
          </label>

          <label className="ssl-field">
            <span>Application type</span>
            <select
              value={filters.applicationType}
              onChange={(e) => onFiltersChange({ ...filters, applicationType: e.target.value })}
            >
              <option value="ALL">Fresh & Renewal</option>
              {VALID_APPLICATION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type === 'fresh' ? 'Fresh application' : 'Renewal'}
                </option>
              ))}
            </select>
          </label>

          <label className="ssl-field">
            <span>Search scheme or portal</span>
            <input
              type="search"
              placeholder="e.g. NSP, MahaDBT, UGC, OASIS"
              value={filters.query}
              onChange={(e) => onFiltersChange({ ...filters, query: e.target.value })}
            />
          </label>
        </div>

        {filteredSchemes.length === 0 ? (
          <EmptyState
            title={copy.noSchemesFound}
            message="Try switching education level, application type, or clearing the search keyword."
            actionLabel={copy.clearFilters}
            onAction={onResetFilters}
            compact
          />
        ) : (
          <ul className="ssl-scheme-list">
            {filteredSchemes.map((scheme) => {
              const source = getSourceById(scheme.sourceId);
              const freshness = evaluateSourceFreshness(source);
              return (
                <li key={scheme.id} className="ssl-scheme-item">
                  <div className="ssl-row-between">
                    <h3>{scheme.name}</h3>
                    <StatusBadge status={freshness.status} />
                  </div>
                  <p>{scheme.summary}</p>
                  <dl className="ssl-meta-grid">
                    <div>
                      <dt>Portal</dt>
                      <dd>{scheme.portal}</dd>
                    </div>
                    <div>
                      <dt>Last verified</dt>
                      <dd>{scheme.lastVerifiedDate}</dd>
                    </div>
                    <div>
                      <dt>Fee</dt>
                      <dd>{scheme.feeNote}</dd>
                    </div>
                    <div>
                      <dt>Deadline</dt>
                      <dd>{scheme.deadlineNote}</dd>
                    </div>
                  </dl>
                  <div className="ssl-actions-row">
                    {source?.url && <OfficialLink url={source.url} label={`Official source: ${scheme.portal}`} />}
                    <button
                      type="button"
                      className="ssl-btn ssl-btn--secondary"
                      onClick={() => onSelectSchemeForDocs(scheme.id)}
                    >
                      Open document checklist
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="ssl-card" aria-labelledby="ssl-elig-heading">
        <h2 id="ssl-elig-heading">Eligibility Branching Check (Informational Only)</h2>
        <p className="ssl-lead">
          Tests common structural blockers (domicile vs study state, duplicate claims, study mode,
          institute recognition, bank seeding). Never invents unverified income caps or guarantees approval.
        </p>

        <form onSubmit={onRunEligibility} className="ssl-stack" noValidate>
          <div className="ssl-grid-2">
            <label className="ssl-field">
              <span>Education level</span>
              <select
                value={eligibilityInput.educationLevel}
                onChange={(e) => onEligibilityChange({ ...eligibilityInput, educationLevel: e.target.value })}
              >
                {VALID_EDUCATION_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {EDUCATION_LABELS[level]}
                  </option>
                ))}
              </select>
            </label>

            <label className="ssl-field">
              <span>Application type</span>
              <select
                value={eligibilityInput.applicationType}
                onChange={(e) => onEligibilityChange({ ...eligibilityInput, applicationType: e.target.value })}
              >
                <option value="fresh">Fresh</option>
                <option value="renewal">Renewal</option>
              </select>
            </label>

            <label className="ssl-field">
              <span>Study mode</span>
              <select
                value={eligibilityInput.studyMode}
                onChange={(e) => onEligibilityChange({ ...eligibilityInput, studyMode: e.target.value })}
              >
                {VALID_STUDY_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {mode === 'regular'
                      ? 'Regular / Full-time'
                      : mode === 'distance'
                        ? 'Distance / ODL'
                        : mode === 'online'
                          ? 'Online-only'
                          : 'Unsure'}
                  </option>
                ))}
              </select>
            </label>

            <label className="ssl-field">
              <span>Institute recognised (AISHE / UDISE)?</span>
              <select
                value={eligibilityInput.instituteRecognised}
                onChange={(e) =>
                  onEligibilityChange({ ...eligibilityInput, instituteRecognised: e.target.value })
                }
              >
                <option value="yes">Yes — active code confirmed</option>
                <option value="unsure">Unsure — need to verify</option>
                <option value="no">No / Not onboarded</option>
              </select>
            </label>

            <label className="ssl-field">
              <span>Annual family income (INR, optional — stays local)</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                placeholder="Leave blank if checking manually"
                value={eligibilityInput.annualIncomeInr}
                onChange={(e) => onEligibilityChange({ ...eligibilityInput, annualIncomeInr: e.target.value })}
              />
            </label>

            <label className="ssl-field">
              <span>Previous qualifying exam % (optional)</span>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                inputMode="decimal"
                placeholder="0 – 100"
                value={eligibilityInput.prevYearPercent}
                onChange={(e) => onEligibilityChange({ ...eligibilityInput, prevYearPercent: e.target.value })}
              />
            </label>
          </div>

          <fieldset className="ssl-checkbox-group">
            <legend>Additional conditions</legend>
            <label className="ssl-checkbox-row">
              <input
                type="checkbox"
                checked={eligibilityInput.studyingOutsideDomicile}
                onChange={(e) =>
                  onEligibilityChange({
                    ...eligibilityInput,
                    studyingOutsideDomicile: e.target.checked,
                  })
                }
              />
              <span>Studying in a different state than my domicile state</span>
            </label>
            <label className="ssl-checkbox-row">
              <input
                type="checkbox"
                checked={eligibilityInput.receivingOtherGovtScholarship}
                onChange={(e) =>
                  onEligibilityChange({
                    ...eligibilityInput,
                    receivingOtherGovtScholarship: e.target.checked,
                  })
                }
              />
              <span>Currently receiving another government scholarship for the same year</span>
            </label>
            <label className="ssl-checkbox-row">
              <input
                type="checkbox"
                checked={eligibilityInput.hasAadhaarSeededBank}
                onChange={(e) =>
                  onEligibilityChange({
                    ...eligibilityInput,
                    hasAadhaarSeededBank: e.target.checked,
                  })
                }
              />
              <span>Bank account confirmed Aadhaar-seeded (NPCI mapper) for DBT</span>
            </label>
          </fieldset>

          <div className="ssl-actions-row">
            <button type="submit" className="ssl-btn ssl-btn--primary">
              Evaluate eligibility rules ({stateCode})
            </button>
          </div>
        </form>

        {eligibilityResult && !eligibilityResult.ok && (
          <ErrorState
            title="Please fix the eligibility inputs"
            message={eligibilityResult.errors.join(' ')}
            compact
          />
        )}

        {eligibilityResult && eligibilityResult.ok && (
          <div className="ssl-result-box" role="status" aria-live="polite">
            <h3>Outcome: {eligibilityResult.outcome.replaceAll('_', ' ')}</h3>
            <p>{eligibilityResult.summary}</p>
            <ul className="ssl-check-list">
              {eligibilityResult.checks.map((item) => (
                <li key={item.rule} className={`ssl-check-item ssl-check-item--${item.status}`}>
                  <strong>{item.rule}:</strong> {item.detail}{' '}
                  {item.sourceUrl && <OfficialLink url={item.sourceUrl} label={item.sourceTitle} />}
                </li>
              ))}
            </ul>
            <h4>Recommended Next Steps</h4>
            <ul className="ssl-bullet-list">
              {eligibilityResult.nextSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
            <p className="ssl-footnote">{eligibilityResult.disclaimer}</p>
          </div>
        )}
      </section>
    </div>
  );
}

export function DocumentsChecklistPanel({
  jurisdiction,
  schemes,
  selectedSchemeId,
  onSelectSchemeId,
  applicationType,
  onApplicationTypeChange,
  checklist,
  onToggleDoc,
  onResetChecks,
}) {
  return (
    <section className="ssl-card" aria-labelledby="ssl-docs-heading">
      <div className="ssl-row-between">
        <div>
          <h2 id="ssl-docs-heading">Reusable Document Preparation Checklist</h2>
          <p className="ssl-lead">
            Tailored for <strong>{jurisdiction.name}</strong>. Ticked items stay on your device only
            (no file uploads are ever collected here).
          </p>
        </div>
        <div className="ssl-progress-pill" aria-live="polite">
          {checklist.completedCount} / {checklist.totalCount} ready ({checklist.completionPercent}%)
        </div>
      </div>

      <div className="ssl-progress-track" role="progressbar" aria-valuenow={checklist.completionPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Document readiness progress">
        <div className="ssl-progress-fill" style={{ width: `${checklist.completionPercent}%` }} />
      </div>

      <div className="ssl-grid-2">
        <label className="ssl-field">
          <span>Filter by scheme (optional)</span>
          <select value={selectedSchemeId} onChange={(e) => onSelectSchemeId(e.target.value)}>
            <option value="">All applicable documents for {jurisdiction.name}</option>
            {schemes.map((scheme) => (
              <option key={scheme.id} value={scheme.id}>
                {scheme.name}
              </option>
            ))}
          </select>
        </label>

        <label className="ssl-field">
          <span>Application type</span>
          <select value={applicationType} onChange={(e) => onApplicationTypeChange(e.target.value)}>
            <option value="fresh">Fresh application</option>
            <option value="renewal">Renewal application</option>
          </select>
        </label>
      </div>

      <ul className="ssl-doc-list">
        {checklist.items.map((doc) => (
          <li key={doc.id} className={`ssl-doc-item ${doc.checked ? 'ssl-doc-item--done' : ''}`}>
            <label className="ssl-doc-check">
              <input
                type="checkbox"
                checked={doc.checked}
                onChange={() => onToggleDoc(doc.id)}
              />
              <span>
                <strong>{doc.label}</strong>
                <span className="ssl-doc-sub">{doc.requiredFor} — {doc.renewalNote}</span>
              </span>
            </label>
            <p className="ssl-doc-tip">{doc.plainLanguageTip}</p>
            <p className="ssl-doc-mistake">
              <Info size={14} aria-hidden="true" /> Common pitfall: {doc.commonMistake}
            </p>
            <div className="ssl-doc-meta">
              <span>Last verified: {doc.lastVerifiedDate || 'Unverified'}</span>
              {doc.sourceUrl && <OfficialLink url={doc.sourceUrl} label={doc.sourceTitle} />}
            </div>
          </li>
        ))}
      </ul>

      <div className="ssl-actions-row">
        <button type="button" className="ssl-btn ssl-btn--secondary" onClick={onResetChecks}>
          Uncheck all documents
        </button>
      </div>
    </section>
  );
}

export function LifecycleAndCorrectionsPanel({
  stateCode,
  jurisdiction,
  milestones,
  onAddMilestone,
  onDeleteMilestone,
  onExportCsv,
}) {
  const [selectedStage, setSelectedStage] = useState('institute_defected');
  const [logStage, setLogStage] = useState('institute_pending');
  const [logDate, setLogDate] = useState('2026-12-30');
  const [logNote, setLogNote] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [savedMessage, setSavedMessage] = useState('');

  const guidance = evaluateCorrectionGuidance(selectedStage, stateCode);
  const warnings = detectSensitiveDataWarnings(logNote);

  function handleSaveLog(event) {
    event.preventDefault();
    const validation = validateMilestoneEntry({ stage: logStage, date: logDate, note: logNote });
    if (!validation.valid) {
      setFormErrors(validation.errors);
      setSavedMessage('');
      return;
    }
    setFormErrors([]);
    onAddMilestone({ stage: logStage, date: logDate, stateCode, note: logNote });
    setLogNote('');
    setSavedMessage('Saved locally on this device with automatic PII redaction.');
  }

  return (
    <div className="ssl-stack">
      <section className="ssl-card" aria-labelledby="ssl-chain-heading">
        <h2 id="ssl-chain-heading">Verification Chain for {jurisdiction.name}</h2>
        <p className="ssl-lead">{jurisdiction.jurisdictionNote}</p>
        <ol className="ssl-chain-list">
          {jurisdiction.verificationChain.map((step, index) => (
            <li key={step}>
              <span className="ssl-step-num" aria-hidden="true">{index + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <p className="ssl-footnote">
          <strong>Biometric / e-KYC:</strong> {jurisdiction.biometricEkycNote}{' '}
          <OfficialLink url={jurisdiction.portalUrl} label={jurisdiction.portalName} />
        </p>
      </section>

      <section className="ssl-card" aria-labelledby="ssl-corr-heading">
        <h2 id="ssl-corr-heading">Stage-Specific Guidance & Correction Windows</h2>
        <label className="ssl-field">
          <span>Select your current portal status</span>
          <select value={selectedStage} onChange={(e) => setSelectedStage(e.target.value)}>
            {VALID_VERIFICATION_STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {STAGE_LABELS[stage]}
              </option>
            ))}
          </select>
        </label>

        <div className={`ssl-callout ssl-callout--${guidance.severity}`} role="status" aria-live="polite">
          <h3>{guidance.heading}</h3>
          <p>{guidance.explanation}</p>
          <p>
            <strong>Can you edit the form yourself?</strong>{' '}
            {guidance.canEditSelf ? 'Usually yes, inside the official correction window.' : 'No — requires officer action or waiting for next stage.'}
          </p>
          <ul className="ssl-bullet-list">
            {guidance.actions.map((action) => (
              <li key={action}>{action}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="ssl-card" aria-labelledby="ssl-stages-heading">
        <h2 id="ssl-stages-heading">End-to-End Application Milestones</h2>
        <div className="ssl-stage-grid">
          {LIFECYCLE_STAGES.map((stage) => {
            const source = getSourceById(stage.sourceId);
            return (
              <article key={stage.id} className="ssl-stage-card">
                <h3>
                  {stage.order}. {stage.title}
                </h3>
                <p>{stage.plainSummary}</p>
                <ul className="ssl-bullet-list">
                  {stage.actionItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <p className="ssl-doc-mistake">
                  <ShieldAlert size={14} aria-hidden="true" /> {stage.avoidMistake}
                </p>
                {source?.url && <OfficialLink url={source.url} label={source.title} />}
              </article>
            );
          })}
        </div>
      </section>

      <section className="ssl-card" aria-labelledby="ssl-log-heading">
        <div className="ssl-row-between">
          <h2 id="ssl-log-heading">Local Privacy-Safe Milestone Log</h2>
          <button
            type="button"
            className="ssl-btn ssl-btn--secondary"
            onClick={onExportCsv}
            disabled={milestones.length === 0}
          >
            Export CSV
          </button>
        </div>
        <p className="ssl-lead">
          Track dates you visited the INO, bank branch, or submitted corrections. Automatic redaction strips
          Aadhaar, PAN, phone, email, OTP, IFSC, bank accounts, and application IDs before saving.
        </p>

        <form onSubmit={handleSaveLog} className="ssl-stack" noValidate>
          <div className="ssl-grid-2">
            <label className="ssl-field">
              <span>Stage</span>
              <select value={logStage} onChange={(e) => setLogStage(e.target.value)}>
                {VALID_VERIFICATION_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {STAGE_LABELS[stage]}
                  </option>
                ))}
              </select>
            </label>
            <label className="ssl-field">
              <span>Date (YYYY-MM-DD)</span>
              <input
                type="date"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
              />
            </label>
          </div>
          <label className="ssl-field">
            <span>Plain-language note (do not enter personal IDs)</span>
            <textarea
              rows={2}
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              placeholder="e.g. Submitted renewed income certificate copy to college scholarship desk."
            />
          </label>

          {warnings.length > 0 && (
            <div className="ssl-callout ssl-callout--warning" role="alert">
              <ul className="ssl-bullet-list">
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          {formErrors.length > 0 && (
            <ErrorState title="Validation error" message={formErrors.join(' ')} compact />
          )}
          {savedMessage && (
            <div className="ssl-callout ssl-callout--success" role="status" aria-live="polite">
              {savedMessage}
            </div>
          )}

          <div className="ssl-actions-row">
            <button type="submit" className="ssl-btn ssl-btn--primary">
              Add milestone note
            </button>
          </div>
        </form>

        {milestones.length === 0 ? (
          <EmptyState
            title="No milestone entries logged yet"
            message="Use the form above to record verification visits, defect fixes, or bank-seeding checks locally."
            compact
          />
        ) : (
          <ul className="ssl-log-list">
            {milestones.map((entry) => (
              <li key={entry.id} className="ssl-log-item">
                <div>
                  <strong>{STAGE_LABELS[entry.stage] || entry.stage}</strong>
                  <span className="ssl-muted"> · {entry.date} · {entry.stateCode}</span>
                  <p>{entry.note}</p>
                </div>
                <button
                  type="button"
                  className="ssl-btn ssl-btn--icon"
                  aria-label={`Remove log entry from ${entry.date}`}
                  onClick={() => onDeleteMilestone(entry.id)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function ReconciliationPanel({
  stateCode,
  reconcileInput,
  onReconcileChange,
  onRunReconcile,
  reconcileResult,
}) {
  const [draftNote, setDraftNote] = useState('');
  const [copied, setCopied] = useState(false);

  const escalationDraft = buildEscalationDraft({
    stateCode,
    portalStage: reconcileInput.portalStage,
    pfmsStatus: reconcileInput.pfmsStatus,
    bankStatus: reconcileInput.bankStatus,
    summaryNote: draftNote,
  });

  async function handleCopyDraft() {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(escalationDraft);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="ssl-stack">
      <section className="ssl-card" aria-labelledby="ssl-rec-heading">
        <h2 id="ssl-rec-heading">Disbursement Reconciliation Tool</h2>
        <p className="ssl-lead">
          Compare your portal status, PFMS/treasury status, and bank credit to identify mismatches.
          Because official APIs are unavailable to third-party apps, choose the statuses you saw directly on
          official portals.
        </p>

        <form onSubmit={onRunReconcile} className="ssl-stack" noValidate>
          <div className="ssl-grid-3">
            <label className="ssl-field">
              <span>Portal application stage</span>
              <select
                value={reconcileInput.portalStage}
                onChange={(e) => onReconcileChange({ ...reconcileInput, portalStage: e.target.value })}
              >
                {VALID_VERIFICATION_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {STAGE_LABELS[stage]}
                  </option>
                ))}
              </select>
            </label>

            <label className="ssl-field">
              <span>PFMS / Treasury status</span>
              <select
                value={reconcileInput.pfmsStatus}
                onChange={(e) => onReconcileChange({ ...reconcileInput, pfmsStatus: e.target.value })}
              >
                {VALID_PFMS_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {PFMS_LABELS[status]}
                  </option>
                ))}
              </select>
            </label>

            <label className="ssl-field">
              <span>Bank account / credit status</span>
              <select
                value={reconcileInput.bankStatus}
                onChange={(e) => onReconcileChange({ ...reconcileInput, bankStatus: e.target.value })}
              >
                {VALID_BANK_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {BANK_LABELS[status]}
                  </option>
                ))}
              </select>
            </label>

            <label className="ssl-field">
              <span>Expected sanction amount (INR, optional)</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={reconcileInput.expectedAmountInr}
                onChange={(e) =>
                  onReconcileChange({ ...reconcileInput, expectedAmountInr: e.target.value })
                }
              />
            </label>

            <label className="ssl-field">
              <span>Received bank amount (INR, optional)</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={reconcileInput.receivedAmountInr}
                onChange={(e) =>
                  onReconcileChange({ ...reconcileInput, receivedAmountInr: e.target.value })
                }
              />
            </label>

            <label className="ssl-field">
              <span>Days since last status change (optional)</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={reconcileInput.daysSinceLastUpdate}
                onChange={(e) =>
                  onReconcileChange({ ...reconcileInput, daysSinceLastUpdate: e.target.value })
                }
              />
            </label>
          </div>

          <div className="ssl-actions-row">
            <button type="submit" className="ssl-btn ssl-btn--primary">
              Reconcile payment status
            </button>
          </div>
        </form>

        {reconcileResult && !reconcileResult.ok && (
          <ErrorState
            title="Invalid reconciliation inputs"
            message={reconcileResult.errors.join(' ')}
            compact
          />
        )}

        {reconcileResult && reconcileResult.ok && (
          <div className={`ssl-callout ssl-callout--${reconcileResult.severity}`} role="status" aria-live="polite">
            <h3>{reconcileResult.title}</h3>
            <p>{reconcileResult.explanation}</p>
            <p>
              <strong>Primary authority:</strong> {reconcileResult.primaryAuthority}
            </p>
            {reconcileResult.discrepancyAmount !== null && (
              <p>
                <strong>Entered difference (expected minus received):</strong> ₹
                {reconcileResult.discrepancyAmount.toLocaleString('en-IN')}
              </p>
            )}
            <ul className="ssl-bullet-list">
              {reconcileResult.actions.map((action) => (
                <li key={action}>{action}</li>
              ))}
            </ul>

            <h4>Escalation Ladder</h4>
            <ol className="ssl-escalation-list">
              {reconcileResult.escalationSteps.map((step) => (
                <li
                  key={step.step}
                  className={step.recommended ? 'ssl-escalation-item--active' : ''}
                >
                  <strong>
                    Step {step.step}: {step.authority}
                    {step.recommended ? ' (Recommended next step)' : ''}
                  </strong>
                  <p>{step.appliesTo}</p>
                  <p className="ssl-muted">
                    {step.channelNote} · SLA: {step.slaNote}{' '}
                    {step.sourceUrl && <OfficialLink url={step.sourceUrl} label="Official link" />}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      <section className="ssl-card" aria-labelledby="ssl-draft-heading">
        <h2 id="ssl-draft-heading">Privacy-Safe Inquiry Draft</h2>
        <p className="ssl-lead">
          Generates a copyable plain-text draft for your Nodal Officer or bank branch. Personal IDs,
          account numbers, OTPs, and references are automatically redacted.
        </p>
        <label className="ssl-field">
          <span>Optional brief context</span>
          <textarea
            rows={2}
            value={draftNote}
            onChange={(e) => setDraftNote(e.target.value)}
            placeholder="e.g. Second installment still not visible after college forwarded renewal."
          />
        </label>
        <pre className="ssl-pre">{escalationDraft}</pre>
        <div className="ssl-actions-row">
          <button type="button" className="ssl-btn ssl-btn--secondary" onClick={handleCopyDraft}>
            <ClipboardCopy size={16} aria-hidden="true" />
            {copied ? 'Copied!' : 'Copy safe draft'}
          </button>
        </div>
      </section>
    </div>
  );
}

export function SourcesAndUpdatesPanel({ stateCode }) {
  const [category, setCategory] = useState('stale_deadline');
  const [description, setDescription] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [reportResult, setReportResult] = useState(null);

  function handleBuildReport(event) {
    event.preventDefault();
    const res = buildGapReportDraft({ category, description, officialUrl, stateCode });
    setReportResult(res);
  }

  return (
    <div className="ssl-stack">
      <section className="ssl-card" aria-labelledby="ssl-sources-heading">
        <h2 id="ssl-sources-heading">Official Source Directory & Freshness Audit</h2>
        <p className="ssl-lead">
          Every scheme, portal, and escalation step links back to a dated official source. Records
          older than 180 days, conflicting bulletins, expired cycles, and unavailable APIs are visibly flagged.
        </p>

        <ul className="ssl-source-list">
          {OFFICIAL_SOURCES.map((source) => {
            const freshness = evaluateSourceFreshness(source);
            return (
              <li key={source.id} className="ssl-source-item">
                <div className="ssl-row-between">
                  <h3>{source.title}</h3>
                  <StatusBadge status={freshness.status} />
                </div>
                <p className="ssl-muted">
                  {source.authority} · Jurisdiction: {source.jurisdiction} ·{' '}
                  {source.dataKind === 'illustrative_edge_case' ? 'Illustrative edge case' : 'Official reference'}
                </p>
                <p>{source.notes}</p>
                <div className="ssl-doc-meta">
                  <span>{freshness.label}</span>
                  <OfficialLink url={source.url} label={source.url || 'Unavailable'} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="ssl-card" aria-labelledby="ssl-jur-heading">
        <h2 id="ssl-jur-heading">Jurisdiction Coverage Summary</h2>
        <div className="ssl-table-wrap">
          <table className="ssl-table">
            <thead>
              <tr>
                <th scope="col">State / UT</th>
                <th scope="col">Primary Portal</th>
                <th scope="col">Last Verified</th>
                <th scope="col">Status</th>
                <th scope="col">Fee / Deadline</th>
              </tr>
            </thead>
            <tbody>
              {STATES_AND_JURISDICTIONS.map((state) => (
                <tr key={state.code}>
                  <td>{state.name}</td>
                  <td>
                    <OfficialLink url={state.portalUrl} label={state.portalName} />
                  </td>
                  <td>{state.lastVerifiedDate}</td>
                  <td><StatusBadge status={state.dataStatus} /></td>
                  <td>{state.currentCycleDeadline}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ssl-card" aria-labelledby="ssl-gap-heading">
        <h2 id="ssl-gap-heading">Report a Stale, Missing, or Conflicting Rule</h2>
        <p className="ssl-lead">
          Generates sanitized markdown you can paste into a GitHub issue. Nothing is sent automatically.
        </p>
        <form onSubmit={handleBuildReport} className="ssl-stack" noValidate>
          <div className="ssl-grid-2">
            <label className="ssl-field">
              <span>Issue category</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="stale_deadline">Stale / outdated circular</option>
                <option value="broken_link">Broken or moved official link</option>
                <option value="conflicting_rule">Conflicting state vs college guidance</option>
                <option value="missing_state">Add missing state/UT portal</option>
              </select>
            </label>
            <label className="ssl-field">
              <span>Suggested official HTTPS URL (optional)</span>
              <input
                type="url"
                placeholder="https://..."
                value={officialUrl}
                onChange={(e) => setOfficialUrl(e.target.value)}
              />
            </label>
          </div>
          <label className="ssl-field">
            <span>Details (no personal data)</span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what changed, which academic cycle it applies to, and the issuing authority."
            />
          </label>
          <div className="ssl-actions-row">
            <button type="submit" className="ssl-btn ssl-btn--primary">
              Generate sanitized report draft
            </button>
          </div>
        </form>

        {reportResult && !reportResult.ok && (
          <ErrorState title="Fix report fields" message={reportResult.errors.join(' ')} compact />
        )}
        {reportResult && reportResult.ok && (
          <div className="ssl-result-box" role="status" aria-live="polite">
            <p><strong>Sanitized markdown ready:</strong></p>
            <pre className="ssl-pre">{reportResult.markdown}</pre>
          </div>
        )}
      </section>

      <section className="ssl-card" aria-labelledby="ssl-glossary-heading">
        <h2 id="ssl-glossary-heading">Plain-Language Scholarship Glossary</h2>
        <dl className="ssl-glossary-grid">
          {GLOSSARY_TERMS.map((item) => (
            <div key={item.term} className="ssl-glossary-card">
              <dt>{item.term}</dt>
              <dd>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
