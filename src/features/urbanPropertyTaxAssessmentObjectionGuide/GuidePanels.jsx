import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CATEGORY_CORRECTION_REASONS,
  ESCALATION_LADDER,
  GUIDE_META,
  ILLUSTRATIVE_SAMPLE_INPUT,
  MUNICIPALITY_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildSourceCorrectionDraft,
  evaluateSourceFreshness,
  filterSourcesByStatus,
  formatInr,
  getSourceById,
} from './engine.js';
import { detectSensitiveData, safeHttpsUrl } from './privacy.js';
import { PROPERTY_TAX_GLOSSARY } from './translations.js';

const STATUS_PREFIX = {
  verified: '✓ Verified',
  stale: '⚠ Stale',
  expired: '✕ Expired',
  conflicting: '⚠ Conflict',
  unavailable: '○ Unavailable',
  unverified: '? Verify locally',
  potentially_eligible: '✓ Potential match',
  verify_locally: '? Verify locally',
  not_eligible: '— Not matched',
  reconciled: '✓ Reconciled',
  shortfall: '⚠ Shortfall',
  overpaid_refund_candidate: '↑ Overpaid',
  duplicate_suspected: '⚠ Duplicate?',
  pending_settlement: '◷ Pending',
  missing_receipt_data: '○ Missing receipts',
  conflicting_records: '✕ Conflicting records',
  closely_aligned: '✓ Closely aligned',
  bill_higher_than_estimate: '⚠ Bill higher',
  bill_lower_than_estimate: '↓ Bill lower',
};

export function StatusBadge({ status, label }) {
  const text = label || STATUS_PREFIX[status] || status;
  return <span className={`uptg-badge uptg-badge--${status}`}>{text}</span>;
}

export function SourceCitation({ sourceId, sources = OFFICIAL_SOURCES }) {
  const source = getSourceById(sourceId, sources);
  const freshness = evaluateSourceFreshness(source);
  const href = safeHttpsUrl(source?.url || '');

  return (
    <div className="uptg-source-line">
      <StatusBadge status={freshness.status} label={STATUS_PREFIX[freshness.status] || freshness.label} />
      <span>
        <strong>Source:</strong>{' '}
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {source.title}
          </a>
        ) : (
          <span>{source ? source.title : 'Unavailable source'}</span>
        )}
      </span>
      <span>• Jurisdiction: {source?.jurisdiction || 'Not specified'}</span>
      <span>• Last verified: {source?.lastVerifiedDate || 'Not verified'}</span>
      {source?.dataKind === 'illustrative_edge_case' && (
        <span className="uptg-badge uptg-badge--neutral">Illustrative edge-case example</span>
      )}
    </div>
  );
}

export function OverviewPanel({
  profile,
  isFallback,
  municipalityId,
  onMunicipalityChange,
  applicantRole,
  onRoleChange,
  workflow,
  onWorkflowChange,
  financialYear,
  onFinancialYearChange,
  onContinue,
  strings,
}) {
  return (
    <section className="uptg-panel" aria-labelledby="uptg-overview-heading">
      <h2 id="uptg-overview-heading">{strings.tabs.overview}</h2>
      <p>
        Select your state/municipality and whether you are reviewing as the <strong>property owner</strong> or an{' '}
        <strong>authorised representative</strong>. Every rule, fee note, deadline note, and authority links to an official source with its last-verified date.
      </p>

      <div className="uptg-grid">
        <div className="uptg-field">
          <label htmlFor="uptg-municipality">State &amp; Municipality</label>
          <select
            id="uptg-municipality"
            value={municipalityId}
            onChange={(e) => onMunicipalityChange(e.target.value)}
          >
            {MUNICIPALITY_PROFILES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.state} — {item.municipality}
              </option>
            ))}
          </select>
          <span className="uptg-field-hint">
            Different municipalities use different tax systems (UAM, UAV/SAS, CVS, ARV/MRV, RLV, or Carpet Formula).
          </span>
        </div>

        <div className="uptg-field">
          <label htmlFor="uptg-workflow">Primary task</label>
          <select id="uptg-workflow" value={workflow} onChange={(e) => onWorkflowChange(e.target.value)}>
            <option value="assessment_review">Assessment review &amp; calculation check</option>
            <option value="category_correction">Category / usage / area correction</option>
            <option value="rebate_discovery">Rebate &amp; exemption discovery</option>
            <option value="payment_reconciliation">Payment &amp; receipt reconciliation</option>
            <option value="formal_objection">Formal objection filing preparation</option>
          </select>
        </div>

        <div className="uptg-field">
          <label htmlFor="uptg-fy">Financial year</label>
          <input
            id="uptg-fy"
            type="text"
            value={financialYear}
            placeholder="2026-27"
            onChange={(e) => onFinancialYearChange(e.target.value)}
          />
          <span className="uptg-field-hint">Format: YYYY-YY (for example, 2026-27).</span>
        </div>
      </div>

      <h3>Who is preparing this review?</h3>
      <div className="uptg-role-switch" role="group" aria-label="Applicant role selection">
        <button
          type="button"
          className="uptg-role-option"
          aria-pressed={applicantRole === 'owner'}
          onClick={() => onRoleChange('owner')}
        >
          <strong>{strings.ownerRole}</strong>
          <span className="uptg-field-hint">
            Assessed owner reviewing their own bill, rebates, mutation record, or objection filing.
          </span>
        </button>
        <button
          type="button"
          className="uptg-role-option"
          aria-pressed={applicantRole === 'authorised_representative'}
          onClick={() => onRoleChange('authorised_representative')}
        >
          <strong>{strings.repRole}</strong>
          <span className="uptg-field-hint">
            Family member, tenant, lawyer, CA, housing society, or company signatory acting with written authorisation / PoA.
          </span>
        </button>
      </div>

      {isFallback && (
        <div className="uptg-notice-banner uptg-notice-banner--warning" role="alert">
          <strong>Unverified municipality fallback active:</strong> This tool does not hold verified rates, rebates, or filing fees for your municipality. It will never copy another city’s rules or invent numbers. Enter factors directly from your local bill and verify all deadlines locally.
        </div>
      )}

      {applicantRole === 'authorised_representative' && (
        <div className="uptg-notice-banner uptg-notice-banner--safeguard">
          <strong>Representative workflow safeguard:</strong> Prepare a written Letter of Authorisation / Power of Attorney / Board Resolution confirming scope of authority (inspection, objection signing, hearing attendance). Refunds are normally payable only to the assessed owner/entity. Do not upload ID proofs or PoA scans into this browser guide.
        </div>
      )}

      <div className="uptg-card uptg-card--highlight">
        <h3 style={{ marginTop: 0 }}>{profile.municipality}</h3>
        <p><strong>Assessment method:</strong> {profile.assessmentSystemLabel}</p>
        <p><strong>Formula structure:</strong> {profile.assessmentFormulaSummary}</p>
        <p><strong>Bill identifier name:</strong> {profile.identifierLabel} <em>(do not paste your full number into this tool)</em></p>
        <p><strong>Primary authority:</strong> {profile.primaryAuthority}</p>
        <p><strong>First objection step:</strong> {profile.firstStepObjection}</p>
        <p><strong>Appellate forum:</strong> {profile.appellateAuthority}</p>
        <p><strong>Objection window:</strong> {profile.objectionWindowNote}</p>
        <p><strong>Filing fee / pre-deposit:</strong> {profile.objectionFeeNote}</p>
        <SourceCitation sourceId={profile.portalSourceId} />
        <SourceCitation sourceId={profile.rulesSourceId} />
      </div>

      <div className="uptg-btn-row">
        <button type="button" className="uptg-btn" onClick={() => onContinue('assessment')}>
          Continue to Assessment Review →
        </button>
      </div>
    </section>
  );
}

export function AssessmentPanel({
  profile,
  assessmentInput,
  onChange,
  estimate,
  onCalculate,
  onLoadSample,
  onContinue,
  strings,
}) {
  const errors = estimate?.errors || {};
  const breakdown = estimate?.breakdown;
  const factors = profile?.formulaFactors || [];

  return (
    <section className="uptg-panel" aria-labelledby="uptg-assessment-heading">
      <h2 id="uptg-assessment-heading">{strings.tabs.assessment}</h2>
      <p>
        Enter values printed on your official <strong>{profile.shortName}</strong> bill or active municipal schedule. This calculator never invents rates — blank rate fields are explicitly flagged.
      </p>

      <div className="uptg-btn-row" style={{ marginBottom: '1rem' }}>
        <button type="button" className="uptg-btn uptg-btn--secondary" onClick={onLoadSample}>
          {strings.loadSampleBtn}
        </button>
      </div>

      <div className="uptg-grid">
        {factors.map((factor) => (
          <div className="uptg-field" key={factor.key}>
            <label htmlFor={`uptg-factor-${factor.key}`}>{factor.label}</label>
            <input
              id={`uptg-factor-${factor.key}`}
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={assessmentInput[factor.key] ?? ''}
              aria-invalid={Boolean(errors[factor.key])}
              aria-describedby={errors[factor.key] ? `uptg-err-${factor.key}` : undefined}
              onChange={(e) => onChange(factor.key, e.target.value)}
            />
            <span className="uptg-field-hint">Unit: {factor.unit}</span>
            {errors[factor.key] && (
              <span id={`uptg-err-${factor.key}`} className="uptg-field-error" role="alert">
                {errors[factor.key]}
              </span>
            )}
          </div>
        ))}

        <div className="uptg-field">
          <label htmlFor="uptg-billed-tax">Billed annual tax printed on notice (₹, optional)</label>
          <input
            id="uptg-billed-tax"
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            value={assessmentInput.billedAnnualTax ?? ''}
            aria-invalid={Boolean(errors.billedAnnualTax)}
            onChange={(e) => onChange('billedAnnualTax', e.target.value)}
          />
          {errors.billedAnnualTax && (
            <span className="uptg-field-error" role="alert">{errors.billedAnnualTax}</span>
          )}
        </div>

        <div className="uptg-field">
          <label htmlFor="uptg-claimed-rebate">Rebate % to test (optional, verify locally)</label>
          <input
            id="uptg-claimed-rebate"
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            max="100"
            value={assessmentInput.claimedRebatePercent ?? ''}
            aria-invalid={Boolean(errors.claimedRebatePercent)}
            onChange={(e) => onChange('claimedRebatePercent', e.target.value)}
          />
          {errors.claimedRebatePercent && (
            <span className="uptg-field-error" role="alert">{errors.claimedRebatePercent}</span>
          )}
        </div>
      </div>

      <div className="uptg-btn-row">
        <button type="button" className="uptg-btn" onClick={onCalculate}>
          {strings.calculateBtn}
        </button>
        <button type="button" className="uptg-btn uptg-btn--secondary" onClick={() => onContinue('category')}>
          Next: Category Correction →
        </button>
      </div>

      {estimate?.status === 'invalid_input' && (
        <div className="uptg-notice-banner uptg-notice-banner--error" role="alert" style={{ marginTop: '1rem' }}>
          <strong>Fix the highlighted validation errors</strong> before comparing your assessment calculation.
        </div>
      )}

      {estimate?.status === 'missing_rate_input' && (
        <div className="uptg-notice-banner uptg-notice-banner--warning" role="status" style={{ marginTop: '1rem' }}>
          <strong>Rates missing — no estimate invented.</strong> Missing inputs:{' '}
          {estimate.missingOrUnverifiedFields.join(', ')}. Enter values from your official {profile.shortName} notice or click &ldquo;{strings.loadSampleBtn}&rdquo; to see how the breakdown works.
        </div>
      )}

      {breakdown && (
        <div className="uptg-card uptg-card--highlight" style={{ marginTop: '1rem' }} aria-live="polite">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>Illustrative Calculation Breakdown</h3>
            <StatusBadge status={breakdown.varianceFlag} />
          </div>
          <p className="uptg-field-hint" style={{ marginTop: '0.4rem' }}>
            <strong>Formula trace:</strong> {estimate.formulaTrace}
          </p>
          <div className="uptg-kpi-row">
            <div className="uptg-kpi">
              <span className="uptg-kpi-label">Taxable Base Value</span>
              <span className="uptg-kpi-value">{formatInr(breakdown.taxableBaseValue)}</span>
            </div>
            <div className="uptg-kpi">
              <span className="uptg-kpi-label">Gross Estimated Tax</span>
              <span className="uptg-kpi-value">{formatInr(breakdown.grossEstimatedTax)}</span>
            </div>
            <div className="uptg-kpi">
              <span className="uptg-kpi-label">Rebate Tested ({breakdown.claimedRebatePercent}%)</span>
              <span className="uptg-kpi-value">−{formatInr(breakdown.estimatedRebateAmount)}</span>
            </div>
            <div className="uptg-kpi">
              <span className="uptg-kpi-label">Net Estimated Tax</span>
              <span className="uptg-kpi-value">{formatInr(breakdown.netEstimatedTax)}</span>
            </div>
            {breakdown.billedAnnualTax !== null && (
              <div className="uptg-kpi">
                <span className="uptg-kpi-label">Bill − Estimate Diff</span>
                <span className="uptg-kpi-value">{formatInr(breakdown.difference)}</span>
              </div>
            )}
          </div>
          <p className="uptg-field-hint">
            <em>Reminder:</em> Sample values ({ILLUSTRATIVE_SAMPLE_INPUT.areaSqFt} sq ft example) are invented for learning only — replace with values from your actual official bill.
          </p>
        </div>
      )}

      {estimate?.warnings?.length > 0 && (
        <div className="uptg-notice-banner uptg-notice-banner--warning" style={{ marginTop: '1rem' }}>
          <strong>Important caveats &amp; data status warnings:</strong>
          <ul>
            {estimate.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="uptg-card" style={{ marginTop: '1rem' }}>
        <h3 style={{ marginTop: 0 }}>Transparent Assumptions</h3>
        <ul>
          {(estimate?.assumptions || []).map((a, idx) => (
            <li key={idx}>{a}</li>
          ))}
        </ul>
        <SourceCitation sourceId={profile.rulesSourceId} />
      </div>
    </section>
  );
}

export function CategoryCorrectionPanel({ profile, input, onChange, result, onContinue, strings }) {
  const errors = result?.errors || {};
  const toggleReason = (id) => {
    const existing = Array.isArray(input.reasonIds) ? input.reasonIds : [];
    const next = existing.includes(id) ? existing.filter((r) => r !== id) : [...existing, id];
    onChange('reasonIds', next);
  };

  return (
    <section className="uptg-panel" aria-labelledby="uptg-category-heading">
      <h2 id="uptg-category-heading">{strings.tabs.category}</h2>
      <p>
        Identify wrong property category, occupancy status, built-up area, age factor, duplicate ID, or owner/mutation mismatch before preparing your correction request.
      </p>

      <div className="uptg-grid">
        <div className="uptg-field">
          <label htmlFor="uptg-curr-cat">Category printed on bill</label>
          <select
            id="uptg-curr-cat"
            value={input.currentCategory}
            onChange={(e) => onChange('currentCategory', e.target.value)}
          >
            <option value="residential_self_occupied">Residential (Self-occupied)</option>
            <option value="residential_rented">Residential (Rented / Let-out)</option>
            <option value="commercial">Commercial / Non-residential</option>
            <option value="mixed">Mixed-use</option>
            <option value="vacant_land">Vacant land / Under construction</option>
            <option value="institutional">Institutional / Charitable</option>
          </select>
        </div>

        <div className="uptg-field">
          <label htmlFor="uptg-claimed-cat">Category you claim is correct</label>
          <select
            id="uptg-claimed-cat"
            value={input.claimedCategory}
            onChange={(e) => onChange('claimedCategory', e.target.value)}
          >
            <option value="residential_self_occupied">Residential (Self-occupied)</option>
            <option value="residential_rented">Residential (Rented / Let-out)</option>
            <option value="commercial">Commercial / Non-residential</option>
            <option value="mixed">Mixed-use</option>
            <option value="vacant_land">Vacant land / Under construction</option>
            <option value="institutional">Institutional / Charitable</option>
          </select>
        </div>

        <div className="uptg-field">
          <label htmlFor="uptg-notice-date">Special notice / bill date (optional)</label>
          <input
            id="uptg-notice-date"
            type="date"
            value={input.noticeDate || ''}
            aria-invalid={Boolean(errors.noticeDate)}
            onChange={(e) => onChange('noticeDate', e.target.value)}
          />
          {errors.noticeDate && <span className="uptg-field-error" role="alert">{errors.noticeDate}</span>}
        </div>
      </div>

      <h3>Select all discrepancies that apply</h3>
      <ul className="uptg-checklist">
        {CATEGORY_CORRECTION_REASONS.map((reason) => {
          const checked = (input.reasonIds || []).includes(reason.id);
          return (
            <li className="uptg-check-item" key={reason.id}>
              <input
                id={`uptg-reason-${reason.id}`}
                type="checkbox"
                checked={checked}
                onChange={() => toggleReason(reason.id)}
              />
              <div>
                <label htmlFor={`uptg-reason-${reason.id}`} style={{ fontWeight: 600 }}>
                  {reason.label}
                </label>
                <p className="uptg-field-hint" style={{ margin: '0.2rem 0' }}>
                  <strong>Evidence usually needed:</strong> {reason.evidenceHint}
                </p>
                <SourceCitation sourceId={reason.sourceId} />
              </div>
            </li>
          );
        })}
      </ul>

      {result && (
        <div
          className={`uptg-notice-banner ${
            result.status === 'correction_candidate'
              ? 'uptg-notice-banner--success'
              : 'uptg-notice-banner--warning'
          }`}
          style={{ marginTop: '1rem' }}
          role="status"
        >
          <p style={{ margin: 0 }}><strong>{result.summary}</strong></p>
          {result.noticeWindow && (
            <p style={{ margin: '0.4rem 0 0' }}>
              <strong>Notice window ({profile.shortName}):</strong> {result.noticeWindow.label}. {result.noticeWindow.detail}
            </p>
          )}
        </div>
      )}

      <div className="uptg-btn-row">
        <button type="button" className="uptg-btn" onClick={() => onContinue('rebates')}>
          Next: Rebate Discovery →
        </button>
      </div>
    </section>
  );
}

export function RebatesPanel({ profile, rebateInput, onChange, evaluation, onMarkReviewed, onContinue, strings }) {
  const flags = [
    { key: 'fullAnnualPayment', label: 'Paying full annual tax in one lump sum' },
    { key: 'withinEarlyWindow', label: 'Paying within the municipality’s early-payment rebate window' },
    { key: 'selfOccupied', label: 'Property is self-occupied (not rented)' },
    { key: 'residential', label: 'Residential category property' },
    { key: 'specialCategoryEligible', label: 'Owner qualifies for senior citizen / women / specially-abled category' },
    { key: 'smallAreaEligible', label: 'Meets local small-carpet-area relief criteria (verify threshold)' },
    { key: 'ecoCompliance', label: 'Certified rainwater harvesting / solar / waste composting installed' },
    { key: 'exemptionCategory', label: 'Public worship / charitable / educational / ex-servicemen exemption category' },
  ];

  return (
    <section className="uptg-panel" aria-labelledby="uptg-rebates-heading">
      <h2 id="uptg-rebates-heading">{strings.tabs.rebates}</h2>
      <p>
        Check potential rebates and exemptions for <strong>{profile.municipality}</strong>. Expired, stale, conflicting, or unverified schemes are explicitly flagged — never promised as guaranteed savings.
      </p>

      <div className="uptg-grid">
        {flags.map((flag) => (
          <div className="uptg-check-item" key={flag.key}>
            <input
              id={`uptg-rebate-flag-${flag.key}`}
              type="checkbox"
              checked={Boolean(rebateInput[flag.key])}
              onChange={(e) => onChange(flag.key, e.target.checked)}
            />
            <label htmlFor={`uptg-rebate-flag-${flag.key}`}>{flag.label}</label>
          </div>
        ))}
      </div>

      <div className="uptg-notice-banner uptg-notice-banner--warning" style={{ marginTop: '1rem' }}>
        {evaluation.stackingWarning}
      </div>

      <div className="uptg-grid">
        {evaluation.items.map((item) => (
          <article className="uptg-card" key={item.id}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center', marginBottom: '0.4rem' }}>
              <h3 style={{ margin: 0 }}>{item.title}</h3>
              <StatusBadge status={item.eligibilityStatus} />
            </div>
            <p style={{ margin: '0.35rem 0' }}>{item.ruleSummary}</p>
            <p className="uptg-field-hint" style={{ margin: '0.25rem 0' }}>
              <strong>Benefit / rate:</strong> {item.typicalRateNote}
            </p>
            <p className="uptg-field-hint" style={{ margin: '0.25rem 0' }}>
              <strong>Deadline note:</strong> {item.deadlineNote}
            </p>
            <p className="uptg-field-hint" style={{ margin: '0.25rem 0' }}>
              <strong>Stackable:</strong> {item.stackable ? 'Check circular' : 'Generally not stackable — verify locally'}
            </p>
            <p style={{ margin: '0.35rem 0', fontWeight: 600 }}>{item.reason}</p>
            {item.roleNote && (
              <p className="uptg-notice-banner uptg-notice-banner--safeguard" style={{ margin: '0.4rem 0' }}>
                {item.roleNote}
              </p>
            )}
            <SourceCitation sourceId={item.sourceId} />
          </article>
        ))}
      </div>

      <div className="uptg-btn-row">
        <button type="button" className="uptg-btn" onClick={onMarkReviewed}>
          {strings.markReviewedBtn}
        </button>
        <button type="button" className="uptg-btn uptg-btn--secondary" onClick={() => onContinue('reconciliation')}>
          Next: Payment Reconciliation →
        </button>
      </div>
    </section>
  );
}

export function ReconciliationPanel({
  profile,
  reconInput,
  onReconChange,
  payments,
  onAddPayment,
  onRemovePayment,
  result,
  onExportCsv,
  onContinue,
  strings,
}) {
  const [draftPayment, setDraftPayment] = useState({
    label: '',
    financialYear: reconInput.targetFinancialYear || '2026-27',
    date: '',
    amount: '',
    status: 'settled',
    note: '',
  });
  const [paymentError, setPaymentError] = useState('');

  const handleAdd = (e) => {
    e.preventDefault();
    const num = Number(draftPayment.amount);
    if (!draftPayment.amount || !Number.isFinite(num) || num <= 0) {
      setPaymentError('Enter a positive payment amount.');
      return;
    }
    setPaymentError('');
    onAddPayment({
      ...draftPayment,
      id: `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      label: draftPayment.label.trim() || `Receipt ${payments.length + 1}`,
    });
    setDraftPayment({
      label: '',
      financialYear: reconInput.targetFinancialYear || '2026-27',
      date: '',
      amount: '',
      status: 'settled',
      note: '',
    });
  };

  const sensitiveNoteWarnings = detectSensitiveData(draftPayment.note);

  return (
    <section className="uptg-panel" aria-labelledby="uptg-recon-heading">
      <h2 id="uptg-recon-heading">{strings.tabs.reconciliation}</h2>
      <p>
        Compare your official demand notice (current tax + arrears + penalty) against recorded receipts. {profile.paymentVerificationTip}
      </p>

      <div className="uptg-grid">
        <div className="uptg-field">
          <label htmlFor="uptg-demand-amt">Current year demand (₹)</label>
          <input
            id="uptg-demand-amt"
            type="number"
            min="0"
            value={reconInput.demandAmount}
            onChange={(e) => onReconChange('demandAmount', e.target.value)}
          />
        </div>
        <div className="uptg-field">
          <label htmlFor="uptg-arrears-amt">Arrears shown on bill (₹)</label>
          <input
            id="uptg-arrears-amt"
            type="number"
            min="0"
            value={reconInput.arrearsAmount}
            onChange={(e) => onReconChange('arrearsAmount', e.target.value)}
          />
        </div>
        <div className="uptg-field">
          <label htmlFor="uptg-penalty-amt">Penalty / interest shown (₹)</label>
          <input
            id="uptg-penalty-amt"
            type="number"
            min="0"
            value={reconInput.penaltyAmount}
            onChange={(e) => onReconChange('penaltyAmount', e.target.value)}
          />
        </div>
        <div className="uptg-field">
          <label htmlFor="uptg-target-fy">Reconciliation FY</label>
          <input
            id="uptg-target-fy"
            type="text"
            value={reconInput.targetFinancialYear}
            onChange={(e) => onReconChange('targetFinancialYear', e.target.value)}
          />
        </div>
      </div>

      <h3>Add receipt / payment entry (omit UTR, challan, or bank numbers)</h3>
      <form className="uptg-card" onSubmit={handleAdd}>
        <div className="uptg-grid">
          <div className="uptg-field">
            <label htmlFor="uptg-pay-label">Short label</label>
            <input
              id="uptg-pay-label"
              type="text"
              placeholder="e.g., April portal payment"
              value={draftPayment.label}
              onChange={(e) => setDraftPayment((prev) => ({ ...prev, label: e.target.value }))}
            />
          </div>
          <div className="uptg-field">
            <label htmlFor="uptg-pay-amt">Amount (₹)</label>
            <input
              id="uptg-pay-amt"
              type="number"
              min="1"
              step="any"
              value={draftPayment.amount}
              aria-invalid={Boolean(paymentError)}
              onChange={(e) => setDraftPayment((prev) => ({ ...prev, amount: e.target.value }))}
            />
          </div>
          <div className="uptg-field">
            <label htmlFor="uptg-pay-date">Payment date</label>
            <input
              id="uptg-pay-date"
              type="date"
              value={draftPayment.date}
              onChange={(e) => setDraftPayment((prev) => ({ ...prev, date: e.target.value }))}
            />
          </div>
          <div className="uptg-field">
            <label htmlFor="uptg-pay-fy">Financial year</label>
            <input
              id="uptg-pay-fy"
              type="text"
              value={draftPayment.financialYear}
              onChange={(e) => setDraftPayment((prev) => ({ ...prev, financialYear: e.target.value }))}
            />
          </div>
          <div className="uptg-field">
            <label htmlFor="uptg-pay-status">Settlement status</label>
            <select
              id="uptg-pay-status"
              value={draftPayment.status}
              onChange={(e) => setDraftPayment((prev) => ({ ...prev, status: e.target.value }))}
            >
              <option value="settled">Settled (official receipt issued)</option>
              <option value="pending">Pending / unconfirmed debit</option>
              <option value="failed">Failed</option>
              <option value="reversed">Reversed / refunded</option>
            </select>
          </div>
          <div className="uptg-field">
            <label htmlFor="uptg-pay-note">Note (no IDs/bank refs)</label>
            <input
              id="uptg-pay-note"
              type="text"
              placeholder="Optional note"
              value={draftPayment.note}
              onChange={(e) => setDraftPayment((prev) => ({ ...prev, note: e.target.value }))}
            />
          </div>
        </div>
        {sensitiveNoteWarnings.length > 0 && (
          <div className="uptg-notice-banner uptg-notice-banner--warning" role="alert">
            Sensitive pattern detected ({sensitiveNoteWarnings.join(', ')}). It will be redacted automatically before saving.
          </div>
        )}
        {paymentError && <p className="uptg-field-error" role="alert">{paymentError}</p>}
        <div className="uptg-btn-row">
          <button type="submit" className="uptg-btn">Add Payment Entry</button>
          {payments.length > 0 && (
            <button type="button" className="uptg-btn uptg-btn--secondary" onClick={onExportCsv}>
              Download Redacted CSV
            </button>
          )}
        </div>
      </form>

      {payments.length === 0 ? (
        <div style={{ marginTop: '1rem' }}>
          <EmptyState
            title="No payment receipts recorded yet"
            message="Add settled, pending, failed, or reversed attempts above to detect shortfalls, overpayments, financial-year mismatches, or duplicate debits."
            compact
          />
        </div>
      ) : (
        <div className="uptg-table-wrap">
          <table className="uptg-table">
            <thead>
              <tr>
                <th scope="col">Label</th>
                <th scope="col">FY</th>
                <th scope="col">Date</th>
                <th scope="col">Amount</th>
                <th scope="col">Status</th>
                <th scope="col">Note</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td>{p.label}</td>
                  <td>{p.financialYear || '—'}</td>
                  <td>{p.date || '—'}</td>
                  <td>{formatInr(p.amount)}</td>
                  <td><StatusBadge status={p.status} label={p.status} /></td>
                  <td>{p.note || '—'}</td>
                  <td>
                    <button
                      type="button"
                      className="uptg-btn uptg-btn--danger"
                      onClick={() => onRemovePayment(p.id)}
                      aria-label={`Remove payment ${p.label}`}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {result?.summary && (
        <div className="uptg-card uptg-card--highlight" style={{ marginTop: '1rem' }} aria-live="polite">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>Reconciliation Result</h3>
            <StatusBadge status={result.status} />
          </div>
          <div className="uptg-kpi-row">
            <div className="uptg-kpi">
              <span className="uptg-kpi-label">Total Payable</span>
              <span className="uptg-kpi-value">{formatInr(result.summary.totalPayable)}</span>
            </div>
            <div className="uptg-kpi">
              <span className="uptg-kpi-label">Settled (Matched FY)</span>
              <span className="uptg-kpi-value">{formatInr(result.summary.totalSettled)}</span>
            </div>
            <div className="uptg-kpi">
              <span className="uptg-kpi-label">Pending / Unconfirmed</span>
              <span className="uptg-kpi-value">{formatInr(result.summary.totalPending)}</span>
            </div>
            <div className="uptg-kpi">
              <span className="uptg-kpi-label">
                {result.summary.balanceDue < 0 ? 'Potential Overpayment' : 'Balance Due'}
              </span>
              <span className="uptg-kpi-value">{formatInr(Math.abs(result.summary.balanceDue))}</span>
            </div>
          </div>
          {result.issues.length > 0 && (
            <ul>
              {result.issues.map((issue, idx) => (
                <li key={idx}>{issue.message}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="uptg-btn-row">
        <button type="button" className="uptg-btn" onClick={() => onContinue('objection')}>
          Next: Evidence &amp; Objection Draft →
        </button>
      </div>
    </section>
  );
}

export function ObjectionDraftPanel({
  profile,
  applicantRole,
  checklist,
  onToggleEvidence,
  propertyNickname,
  onPropertyNicknameChange,
  freeTextSummary,
  onSummaryChange,
  draftText,
  onCopyDraft,
  onDownloadJson,
  onSaveCase,
  cases,
  onDeleteCase,
  copyFeedback,
  strings,
}) {
  const sensitiveWarnings = detectSensitiveData(`${propertyNickname} ${freeTextSummary}`);

  return (
    <section className="uptg-panel" aria-labelledby="uptg-objection-heading">
      <h2 id="uptg-objection-heading">{strings.tabs.objection}</h2>
      <div className="uptg-notice-banner uptg-notice-banner--safeguard">
        <strong>Do NOT assume online filing:</strong> Civic Help Setu prepares a privacy-redacted draft for your own review. You must submit formally through the official{' '}
        <strong>{profile.shortName}</strong> portal or ward office and keep your dated acknowledgement slip.
      </div>

      <h3>
        Evidence Checklist —{' '}
        {applicantRole === 'authorised_representative'
          ? 'Authorised Representative Workflow'
          : 'Property Owner Workflow'}{' '}
        ({checklist.completedRequired}/{checklist.requiredCount} required ready, {checklist.readinessPercent}%)
      </h3>

      <ul className="uptg-checklist">
        {checklist.items.map((item) => (
          <li className="uptg-check-item" key={item.id}>
            <input
              id={`uptg-ev-${item.id}`}
              type="checkbox"
              checked={item.checked}
              onChange={() => onToggleEvidence(item.id)}
            />
            <div>
              <label htmlFor={`uptg-ev-${item.id}`} style={{ fontWeight: 600 }}>
                {item.title}{' '}
                <span className={`uptg-badge ${item.required ? 'uptg-badge--stale' : 'uptg-badge--neutral'}`}>
                  {item.required ? 'Required' : 'Optional'}
                </span>
              </label>
              <p className="uptg-field-hint" style={{ margin: '0.2rem 0' }}>{item.description}</p>
              <SourceCitation sourceId={item.sourceId} />
            </div>
          </li>
        ))}
      </ul>

      <h3>Prepare Privacy-Safe Objection / Correction Summary</h3>
      <div className="uptg-grid">
        <div className="uptg-field">
          <label htmlFor="uptg-prop-nick">Property nickname (no door/PID/UPIC)</label>
          <input
            id="uptg-prop-nick"
            type="text"
            placeholder="e.g., East Zone residential flat"
            value={propertyNickname}
            onChange={(e) => onPropertyNicknameChange(e.target.value)}
          />
        </div>
      </div>
      <div className="uptg-field">
        <label htmlFor="uptg-free-summary">Plain-language grounds for review or objection</label>
        <textarea
          id="uptg-free-summary"
          placeholder="Explain what differs from your records (area, category, occupancy, prior payment). Sensitive IDs will be redacted automatically."
          value={freeTextSummary}
          onChange={(e) => onSummaryChange(e.target.value)}
        />
      </div>

      {sensitiveWarnings.length > 0 && (
        <div className="uptg-notice-banner uptg-notice-banner--warning" role="alert">
          <strong>Privacy guard active:</strong> Detected possible {sensitiveWarnings.join(', ')}. These values are automatically redacted in the generated draft, saved local case, and exports.
        </div>
      )}

      <h3>Generated Redacted Draft Preview</h3>
      <pre className="uptg-pre" aria-label="Redacted objection draft">{draftText}</pre>

      <div className="uptg-btn-row">
        <button type="button" className="uptg-btn" onClick={onCopyDraft}>Copy Redacted Draft</button>
        <button type="button" className="uptg-btn uptg-btn--secondary" onClick={onDownloadJson}>
          Download Safe JSON Snapshot
        </button>
        <button type="button" className="uptg-btn uptg-btn--secondary" onClick={onSaveCase}>
          Save Local Follow-Up Entry
        </button>
        {copyFeedback && (
          <span role="status" aria-live="polite" className="uptg-badge uptg-badge--verified">
            {copyFeedback}
          </span>
        )}
      </div>

      <h3>Local Follow-Up Tracker (Browser Only)</h3>
      {cases.length === 0 ? (
        <EmptyState
          title="No local follow-up entries saved"
          message="Save a redacted reminder entry here to keep track of which workflow stage you are on before/after filing on the official municipal portal."
          compact
        />
      ) : (
        <div className="uptg-grid">
          {cases.map((c) => (
            <div className="uptg-card" key={c.id}>
              <strong>{c.title}</strong>
              <p className="uptg-field-hint" style={{ margin: '0.25rem 0' }}>
                Role: {c.applicantRole === 'authorised_representative' ? 'Authorised Representative' : 'Owner'} • FY: {c.financialYear || '—'} • Stage: {c.stage}
              </p>
              <p style={{ margin: '0.35rem 0' }}>{c.note || 'No note'}</p>
              <button
                type="button"
                className="uptg-btn uptg-btn--danger"
                onClick={() => onDeleteCase(c.id)}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function SourcesAndGlossaryPanel({ language, strings }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [gapForm, setGapForm] = useState({
    jurisdiction: '',
    issueType: 'stale_or_changed_rule',
    officialUrl: '',
    summary: '',
  });
  const [gapResult, setGapResult] = useState(null);

  const filteredSources = filterSourcesByStatus(OFFICIAL_SOURCES, statusFilter, searchQuery);

  const handleGapSubmit = (e) => {
    e.preventDefault();
    setGapResult(buildSourceCorrectionDraft(gapForm));
  };

  return (
    <section className="uptg-panel" aria-labelledby="uptg-sources-heading">
      <h2 id="uptg-sources-heading">{strings.sourceDirectoryTitle}</h2>
      <p>
        Reference date: <strong>{GUIDE_META.asOfDate}</strong> • Stale warning threshold: <strong>{GUIDE_META.staleAfterDays} days</strong> • Rule version: <strong>{GUIDE_META.ruleVersion}</strong>.
      </p>

      <div className="uptg-grid">
        <div className="uptg-field">
          <label htmlFor="uptg-src-filter">Filter by verification status</label>
          <select id="uptg-src-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses ({OFFICIAL_SOURCES.length})</option>
            <option value="verified">Verified</option>
            <option value="unverified">Unverified / Check circular</option>
            <option value="stale">Stale (&gt;180 days)</option>
            <option value="expired">Expired</option>
            <option value="conflicting">Conflicting</option>
            <option value="unavailable">Unavailable / missing link</option>
          </select>
        </div>
        <div className="uptg-field">
          <label htmlFor="uptg-src-search">Search sources</label>
          <input
            id="uptg-src-search"
            type="search"
            placeholder="e.g., MCD, BBMP, Pune, expired, fee"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {filteredSources.length === 0 ? (
        <EmptyState
          title="No matching sources"
          message="Try clearing your search term or switching the verification status filter back to All."
          actionLabel="Reset Filters"
          onAction={() => {
            setStatusFilter('all');
            setSearchQuery('');
          }}
          compact
        />
      ) : (
        <div className="uptg-table-wrap">
          <table className="uptg-table">
            <thead>
              <tr>
                <th scope="col">Source &amp; Official Link</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Status</th>
                <th scope="col">Last Verified</th>
                <th scope="col">Notes &amp; Limitations</th>
              </tr>
            </thead>
            <tbody>
              {filteredSources.map(({ source, freshness }) => {
                const href = safeHttpsUrl(source.url || '');
                return (
                  <tr key={source.id}>
                    <td>
                      {href ? (
                        <a href={href} target="_blank" rel="noopener noreferrer">
                          {source.title}
                        </a>
                      ) : (
                        <strong>{source.title}</strong>
                      )}
                      <div className="uptg-field-hint">{source.authority}</div>
                      {source.dataKind === 'illustrative_edge_case' && (
                        <span className="uptg-badge uptg-badge--neutral">Illustrative edge case</span>
                      )}
                    </td>
                    <td>{source.jurisdiction}</td>
                    <td><StatusBadge status={freshness.status} label={freshness.label} /></td>
                    <td>{source.lastVerifiedDate || 'Not verified'}</td>
                    <td>{source.notes}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h3>Statutory Escalation Ladder</h3>
      <div className="uptg-grid">
        {ESCALATION_LADDER.map((step) => (
          <div className="uptg-card" key={step.level}>
            <strong>Level {step.level}: {step.stage}</strong>
            <p style={{ margin: '0.35rem 0' }}>{step.action}</p>
            <p className="uptg-field-hint" style={{ margin: '0.2rem 0' }}>
              <strong>Prerequisites:</strong> {step.prerequisite}
            </p>
            <p className="uptg-field-hint" style={{ margin: '0.2rem 0' }}>
              <strong>Timeline:</strong> {step.timelineNote}
            </p>
            <SourceCitation sourceId={step.sourceId} />
          </div>
        ))}
      </div>

      <h3>{strings.glossaryTitle}</h3>
      <dl className="uptg-grid">
        {PROPERTY_TAX_GLOSSARY.map((item) => (
          <div className="uptg-card" key={item.term}>
            <dt style={{ fontWeight: 700 }}>{item.term}</dt>
            <dd style={{ margin: '0.35rem 0 0', lineHeight: 1.5 }}>
              {language === 'hi' ? item.hi : item.en}
            </dd>
          </div>
        ))}
      </dl>

      <h3>{strings.gapReportTitle}</h3>
      <form className="uptg-card" onSubmit={handleGapSubmit}>
        <div className="uptg-grid">
          <div className="uptg-field">
            <label htmlFor="uptg-gap-jur">State &amp; Municipality</label>
            <input
              id="uptg-gap-jur"
              type="text"
              placeholder="e.g., Maharashtra — Pune (PMC)"
              value={gapForm.jurisdiction}
              onChange={(e) => setGapForm((prev) => ({ ...prev, jurisdiction: e.target.value }))}
            />
          </div>
          <div className="uptg-field">
            <label htmlFor="uptg-gap-type">Issue type</label>
            <select
              id="uptg-gap-type"
              value={gapForm.issueType}
              onChange={(e) => setGapForm((prev) => ({ ...prev, issueType: e.target.value }))}
            >
              <option value="stale_or_changed_rule">Stale or changed circular</option>
              <option value="broken_or_missing_url">Broken or missing official URL</option>
              <option value="conflicting_notice">Conflicting official notices</option>
              <option value="new_municipality">Request new municipality coverage</option>
            </select>
          </div>
          <div className="uptg-field">
            <label htmlFor="uptg-gap-url">Official HTTPS URL (optional)</label>
            <input
              id="uptg-gap-url"
              type="url"
              placeholder="https://..."
              value={gapForm.officialUrl}
              onChange={(e) => setGapForm((prev) => ({ ...prev, officialUrl: e.target.value }))}
            />
          </div>
        </div>
        <div className="uptg-field">
          <label htmlFor="uptg-gap-summary">What should be corrected or verified?</label>
          <textarea
            id="uptg-gap-summary"
            placeholder="Describe the outdated rule, missing link, or conflicting deadline without personal data."
            value={gapForm.summary}
            onChange={(e) => setGapForm((prev) => ({ ...prev, summary: e.target.value }))}
          />
        </div>
        <button type="submit" className="uptg-btn">Generate Redacted Update Draft</button>

        {gapResult && !gapResult.valid && (
          <div className="uptg-notice-banner uptg-notice-banner--error" role="alert" style={{ marginTop: '0.75rem' }}>
            <ul>
              {Object.values(gapResult.errors).map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {gapResult && gapResult.valid && (
          <div style={{ marginTop: '0.75rem' }}>
            <pre className="uptg-pre" aria-label="Source correction report draft">{gapResult.draft}</pre>
          </div>
        )}
      </form>
    </section>
  );
}
