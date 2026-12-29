/**
 * @file NavigatorPanels.jsx
 * @description Accessible modular panels for Stamp Duty Reference estimation,
 * Identity & Witness checks, Document Defect Navigation, Private Appointment
 * Preparation Notes, and Official Source Provenance Auditing (#6454).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  BUYER_PROFILE_META,
  DEED_TYPE_META,
  LOCALITY_TIER_META,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildIdentityWitnessChecklist,
  buildSourceCorrectionDraft,
  createPrepEntry,
  estimateStampDutyReference,
  exportPrepPackageAsCsv,
  exportPrepPackageAsJson,
  getEnrichedSources,
  searchDocumentDefects,
  summarizeSourcesHealth,
} from './engine.js';
import { safeHttpsUrl } from './privacy.js';
import {
  APPOINTMENT_STAGES,
  CORRECTION_ISSUE_TYPES,
  DEFECT_CATEGORIES,
  GOVERNANCE_TIERS,
  GOVERNANCE_TIER_LABELS,
} from './schema.js';

const DEFECT_CATEGORY_LABELS = {
  all: 'All Objection Categories',
  valuation_and_stamp: 'Valuation & Stamp Duty',
  title_and_encumbrance: 'Title Chain & Encumbrance (EC)',
  identity_and_witness: 'Identity, PAN/TDS & Witnesses',
  local_noc_and_mutation: 'Khata, Mutation & Local NOCs',
  execution_and_deadline: 'Deadlines (Sec 23) & SRO Jurisdiction',
};

const STAGE_LABELS = {
  pre_draft_review: 'Pre-Draft Title & EC Review',
  estamp_or_echallan_pending: 'Stamp Duty / e-Challan Pending',
  pre_registration_data_entry: 'Pre-Registration Data Entry (PDE/NGDRS)',
  slot_ready_to_book: 'Ready to Book SRO Slot',
  defect_cure_in_progress: 'Curing Document Objection',
  post_registration_mutation_pending: 'Registered — Mutation Pending',
};

function formatInr(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  return `₹${amount.toLocaleString('en-IN')}`;
}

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
  if (!source) return null;
  const verifiedUrl = source.safeUrl ?? safeHttpsUrl(source.sourceUrl);
  const freshness = source.freshness || {
    status: 'incomplete',
    symbol: '[CHECK]',
    label: 'Unverified',
    needsCaution: true,
    summary: 'Freshness status unavailable.',
  };

  return (
    <article
      className={`prn-card prn-card--${freshness.status}`}
      aria-label={`${source.title} source card`}
    >
      <div className="prn-card-header">
        <div>
          <span className="prn-badge">
            {GOVERNANCE_TIER_LABELS[source.tier] || source.tier}
          </span>
          <h3>{source.title}</h3>
        </div>
        <span className={`prn-badge prn-badge--${freshness.status}`}>
          {freshness.symbol} {freshness.label}
        </span>
      </div>

      <dl className="prn-dl">
        <div>
          <dt>Issuing Authority</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>Jurisdiction</dt>
          <dd>{source.jurisdiction}</dd>
        </div>
        <div>
          <dt>Rule Effective From</dt>
          <dd>{source.effectiveFrom || 'Not stated'}</dd>
        </div>
        <div>
          <dt>Last Verified</dt>
          <dd>{source.lastVerifiedDate || 'Missing / Not recorded'}</dd>
        </div>
        <div>
          <dt>Record Classification</dt>
          <dd>
            {source.dataKind === 'illustrative_edge_case'
              ? 'Illustrative Outage / Edge-Case Demo'
              : 'Official Statutory / Portal Reference'}
          </dd>
        </div>
      </dl>

      {freshness.needsCaution && (
        <p className="prn-banner prn-banner--warning" role="note">
          <strong>Verification Caution:</strong> {freshness.summary}
        </p>
      )}

      <p className="prn-muted">{source.summary}</p>
      {source.caveat && (
        <p className="prn-muted">
          <strong>Jurisdiction caveat:</strong> {source.caveat}
        </p>
      )}
      <p className="prn-muted">
        <strong>Offline / counter fallback:</strong> {source.fallbackChannel}
      </p>

      <div className="prn-actions">
        {verifiedUrl ? (
          <a
            href={verifiedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="prn-link"
          >
            Open official portal{isOffline ? ' (requires internet)' : ''} ↗
          </a>
        ) : (
          <span className="prn-badge prn-badge--unavailable">
            [UNAVAIL] No HTTPS link available — use SRO counter fallback
          </span>
        )}
      </div>
    </article>
  );
}

export function StampDutyReferencePanel({
  stateId,
  localityTier,
  deedType,
  buyerProfile,
  declaredConsideration,
  guidelineValue,
  referenceDate,
  isOffline,
  onStateChange,
  onLocalityChange,
  onDeedChange,
  onBuyerProfileChange,
  onDeclaredChange,
  onGuidelineChange,
}) {
  const estimate = useMemo(
    () =>
      estimateStampDutyReference({
        stateId,
        localityTier,
        deedType,
        buyerProfile,
        declaredConsideration,
        guidelineValue,
        referenceDate,
      }),
    [
      stateId,
      localityTier,
      deedType,
      buyerProfile,
      declaredConsideration,
      guidelineValue,
      referenceDate,
    ]
  );

  return (
    <section
      id="prn-panel-calculator"
      role="tabpanel"
      aria-labelledby="prn-tab-calculator"
      className="prn-panel"
    >
      <div className="prn-panel-head">
        <div>
          <h2>Stamp Duty &amp; Registration Fee Reference Estimator</h2>
          <p className="prn-muted">
            Compare agreement value against government guideline/circle value and preview indicative
            rates, gender/ownership concessions, and caps. Always confirm final figures on the
            official state calculator.
          </p>
        </div>
        <span className="prn-badge prn-badge--estimate">
          [ESTIMATE] Not an Official Assessment
        </span>
      </div>

      <div className="prn-form-grid">
        <div className="prn-field">
          <label htmlFor="prn-calc-state">State / Union Territory</label>
          <select
            id="prn-calc-state"
            value={stateId}
            onChange={(e) => onStateChange(e.target.value)}
          >
            {STATE_PROFILES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name} ({st.code})
              </option>
            ))}
          </select>
        </div>

        <div className="prn-field">
          <label htmlFor="prn-calc-locality">Locality / Municipal Tier</label>
          <select
            id="prn-calc-locality"
            value={localityTier}
            onChange={(e) => onLocalityChange(e.target.value)}
          >
            {LOCALITY_TIER_META.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.label}
              </option>
            ))}
          </select>
        </div>

        <div className="prn-field">
          <label htmlFor="prn-calc-deed">Instrument / Deed Type</label>
          <select
            id="prn-calc-deed"
            value={deedType}
            onChange={(e) => onDeedChange(e.target.value)}
          >
            {DEED_TYPE_META.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        <div className="prn-field">
          <label htmlFor="prn-calc-buyer">Buyer / Ownership Profile</label>
          <select
            id="prn-calc-buyer"
            value={buyerProfile}
            onChange={(e) => onBuyerProfileChange(e.target.value)}
          >
            {BUYER_PROFILE_META.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
        </div>

        <div className="prn-field">
          <label htmlFor="prn-calc-declared">Declared Consideration / Price (₹)</label>
          <input
            id="prn-calc-declared"
            type="number"
            min="1"
            step="1000"
            value={declaredConsideration}
            onChange={(e) => onDeclaredChange(e.target.value)}
          />
        </div>

        <div className="prn-field">
          <label htmlFor="prn-calc-guideline">
            Official Circle / Ready Reckoner / Guideline Value (₹, optional)
          </label>
          <input
            id="prn-calc-guideline"
            type="number"
            min="0"
            step="1000"
            value={guidelineValue}
            onChange={(e) => onGuidelineChange(e.target.value)}
            placeholder="Leave blank if checking on official portal"
          />
        </div>
      </div>

      {!estimate.valid && (
        <div className="prn-banner prn-banner--error" role="alert">
          <strong>Check calculator inputs:</strong>
          <ul>
            {estimate.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {estimate.valid && estimate.status === 'unavailable_rate' && (
        <div className="prn-card prn-card--unavailable" role="status">
          <div className="prn-card-header">
            <h3>Indicative Rate Not Curated for This State / Deed Combination</h3>
            <span className="prn-badge prn-badge--unavailable">
              [VERIFY-PORTAL] No Guessed Rate
            </span>
          </div>
          <p>{estimate.explanation}</p>
          <p className="prn-muted">
            Valuation basis rule: Under stamp law, duty applies to the higher of declared
            consideration ({formatInr(estimate.declaredConsiderationInr)}) or official benchmark (
            {estimate.guidelineValueInr > 0
              ? formatInr(estimate.guidelineValueInr)
              : 'not entered'}
            ).
          </p>
          {estimate.undervaluationRisk && (
            <div className="prn-banner prn-banner--warning" role="alert">
              <strong>Section 47A Undervaluation Alert:</strong> Entered consideration is below the
              circle/guideline value. Expect duty on the higher benchmark or Collector adjudication.
            </div>
          )}
          <div className="prn-actions">
            {estimate.officialCalculatorUrl && (
              <a
                href={estimate.officialCalculatorUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="prn-button-link"
              >
                Open Official {estimate.state.portalName} Calculator
                {isOffline ? ' (requires internet)' : ''} ↗
              </a>
            )}
          </div>
        </div>
      )}

      {estimate.valid && estimate.status === 'estimated' && (
        <div className="prn-result-box">
          <div className="prn-banner prn-banner--safeguard" role="note">
            <strong>{estimate.disclaimer}</strong>
          </div>

          {estimate.source?.freshness?.needsCaution && (
            <div className="prn-banner prn-banner--warning" role="note">
              <strong>{estimate.source.freshness.symbol} Source Freshness Caution:</strong>{' '}
              {estimate.source.freshness.summary}
            </div>
          )}

          {estimate.undervaluationRisk && (
            <div className="prn-banner prn-banner--error" role="alert">
              <strong>Section 47A / Circle-Rate Alert:</strong> Declared price (
              {formatInr(estimate.declaredConsiderationInr)}) is lower than entered{' '}
              {estimate.state.valuationTerm} ({formatInr(estimate.guidelineValueInr)}). Estimate is
              computed on the higher benchmark ({formatInr(estimate.valuationBaseInr)}). Under-valued
              deeds risk impounding under Sec 47A and Income Tax Sec 50C / 56(2)(x) consequences.
            </div>
          )}

          <div className="prn-kpi-grid">
            <div className="prn-kpi">
              <span className="prn-kpi-label">Valuation Base (Higher Value) [EST]</span>
              <strong className="prn-kpi-value">{formatInr(estimate.valuationBaseInr)}</strong>
              <small className="prn-muted">{estimate.state.valuationTerm}</small>
            </div>
            <div className="prn-kpi">
              <span className="prn-kpi-label">
                Estimated Stamp Duty ({estimate.effectiveRatePct}%) [EST]
              </span>
              <strong className="prn-kpi-value">{formatInr(estimate.estimatedStampDutyInr)}</strong>
              <small className="prn-muted">
                Base {estimate.baseRatePct}%{' '}
                {estimate.appliedConcessionPct > 0
                  ? `minus ${estimate.appliedConcessionPct}% concession${
                      estimate.rebateCapApplied ? ' (capped)' : ''
                    }`
                  : '(no concession applied)'}
              </small>
            </div>
            <div className="prn-kpi">
              <span className="prn-kpi-label">Estimated Registration Fee [EST]</span>
              <strong className="prn-kpi-value">{formatInr(estimate.estimatedRegFeeInr)}</strong>
              <small className="prn-muted">
                {estimate.regFeeCapped ? 'Statutory cap applied — ' : ''}
                {estimate.regFeeNote}
              </small>
            </div>
            <div className="prn-kpi prn-kpi--total">
              <span className="prn-kpi-label">Indicative Combined Outlay [EST]</span>
              <strong className="prn-kpi-value">
                {formatInr(estimate.estimatedTotalOutlayInr)}
              </strong>
              <small className="prn-muted">
                Excludes local cess variations, legal drafting, &amp; mutation fees
              </small>
            </div>
          </div>

          <dl className="prn-dl">
            <div>
              <dt>Concession / Exemption Rule (Subject to Eligibility Verification)</dt>
              <dd>{estimate.concessionSummary}</dd>
            </div>
            <div>
              <dt>Local Surcharge / Cess Note</dt>
              <dd>{estimate.surchargeNote}</dd>
            </div>
            <div>
              <dt>Schedule Effective From</dt>
              <dd>{estimate.effectiveFrom}</dd>
            </div>
            <div>
              <dt>Official Source Last Verified</dt>
              <dd>
                {estimate.source?.lastVerifiedDate || 'Unverified'} —{' '}
                {estimate.source?.freshness?.label}
              </dd>
            </div>
          </dl>

          {estimate.tds194IaAppliesNote && (
            <p className="prn-banner prn-banner--warning" role="note">
              {estimate.tds194IaAppliesNote}
            </p>
          )}

          <div className="prn-actions">
            {estimate.officialCalculatorUrl && (
              <a
                href={estimate.officialCalculatorUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="prn-button-link"
              >
                Verify on Official {estimate.state.portalName} Calculator
                {isOffline ? ' (requires internet)' : ''} ↗
              </a>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export function IdentityWitnessPanel({
  stateId,
  deedType,
  buyerProfile,
  usesPoa,
  declaredConsideration,
  referenceDate,
  isOffline,
  onTogglePoa,
}) {
  const checklist = useMemo(
    () =>
      buildIdentityWitnessChecklist({
        stateId,
        deedType,
        buyerProfile,
        usesPoa,
        declaredConsideration,
        referenceDate,
      }),
    [stateId, deedType, buyerProfile, usesPoa, declaredConsideration, referenceDate]
  );

  return (
    <section
      id="prn-panel-identity"
      role="tabpanel"
      aria-labelledby="prn-tab-identity"
      className="prn-panel"
    >
      <h2>Identity, Presentation &amp; Witness Requirements</h2>
      <p className="prn-muted">
        Requirements for <strong>{checklist.state.name}</strong> ({checklist.deed.label}). Carry
        original documents; photocopies alone are rejected at SRO biometric verification.
      </p>

      <label className="prn-checkbox-row" htmlFor="prn-poa-toggle">
        <input
          id="prn-poa-toggle"
          type="checkbox"
          checked={usesPoa}
          onChange={(e) => onTogglePoa(e.target.checked)}
        />
        <span>
          A Power of Attorney (POA) holder, company signatory, or NRI representative will execute
          or present the deed (Registration Act Sec 32–33).
        </span>
      </label>

      <div className="prn-banner prn-banner--safeguard" role="region" aria-label="Statutory presentation alerts">
        <strong>Key Statutory &amp; Tax Checks:</strong>
        <ul>
          {checklist.complianceAlerts.map((alert) => (
            <li key={alert}>{alert}</li>
          ))}
        </ul>
      </div>

      <div className="prn-card-grid">
        {checklist.cards.map((card) => {
          const url = card.source?.safeUrl;
          return (
            <article key={card.id} className="prn-card">
              <h3>{card.role}</h3>
              <p>{card.mandatoryPresence}</p>
              <ul>
                {card.requiredDocuments.map((doc) => (
                  <li key={doc}>{doc}</li>
                ))}
              </ul>
              <p className="prn-muted">
                <strong>Common pitfall:</strong> {card.caveat}
              </p>
              {card.source && (
                <p className="prn-muted">
                  <small>
                    Source: {card.source.title} (Last verified {card.source.lastVerifiedDate}){' '}
                    {url && (
                      <a href={url} target="_blank" rel="noopener noreferrer">
                        Official link{isOffline ? ' (offline)' : ''} ↗
                      </a>
                    )}
                  </small>
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function DocumentDefectPanel({ referenceDate, isOffline }) {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');

  const defects = useMemo(
    () => searchDocumentDefects({ category, query, referenceDate }),
    [category, query, referenceDate]
  );

  function handleResetFilters() {
    setCategory('all');
    setQuery('');
  }

  return (
    <section
      id="prn-panel-defects"
      role="tabpanel"
      aria-labelledby="prn-tab-defects"
      className="prn-panel"
    >
      <h2>Common Document Objections &amp; Defect Navigator</h2>
      <p className="prn-muted">
        Identify why Sub-Registrar Offices raise check-slips, withhold registration, or impound
        documents — and how to cure defects before booking your slot.
      </p>

      <div className="prn-form-grid">
        <div className="prn-field">
          <label htmlFor="prn-defect-category">Objection category</label>
          <select
            id="prn-defect-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">{DEFECT_CATEGORY_LABELS.all}</option>
            {DEFECT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {DEFECT_CATEGORY_LABELS[cat] || cat}
              </option>
            ))}
          </select>
        </div>

        <div className="prn-field">
          <label htmlFor="prn-defect-search">Search defect, section, or document</label>
          <input
            id="prn-defect-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. 47A, EC, Khata, e-Stamp, 4 months, PAN"
          />
        </div>
      </div>

      {defects.length === 0 ? (
        <EmptyState
          title="No matching document objections"
          message="No document defect entries matched your current filter or search term."
          actionLabel="Reset filters"
          onAction={handleResetFilters}
        />
      ) : (
        <div className="prn-card-grid">
          {defects.map((defect) => (
            <article key={defect.id} className="prn-card">
              <div className="prn-card-header">
                <div>
                  <span className="prn-badge">
                    {DEFECT_CATEGORY_LABELS[defect.category] || defect.category}
                  </span>
                  <h3>{defect.title}</h3>
                </div>
                <span className="prn-badge prn-badge--warning">{defect.severity}</span>
              </div>

              <p className="prn-muted">
                <strong>Statutory / Rule Basis:</strong> {defect.statutoryBasis}
              </p>
              <p>{defect.plainExplanation}</p>

              <h4>How to Cure Before Appointment</h4>
              <ul>
                {defect.preAppointmentCure.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>

              {defect.source && (
                <p className="prn-muted">
                  <small>
                    Source: {defect.source.title} · Last verified {defect.source.lastVerifiedDate}{' '}
                    {defect.source.safeUrl && (
                      <a href={defect.source.safeUrl} target="_blank" rel="noopener noreferrer">
                        Open source{isOffline ? ' (offline)' : ''} ↗
                      </a>
                    )}
                  </small>
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function AppointmentPrepPanel({
  stateId,
  localityTier,
  deedType,
  jurisdiction,
  checkedSteps,
  prepEntries,
  referenceDate,
  onToggleStep,
  onAddPrepEntry,
  onRemovePrepEntry,
  onClearPrepEntries,
}) {
  const [shortLabel, setShortLabel] = useState('');
  const [sroJurisdictionHint, setSroJurisdictionHint] = useState('');
  const [stage, setStage] = useState('pre_draft_review');
  const [executionDate, setExecutionDate] = useState('');
  const [targetSlotDate, setTargetSlotDate] = useState('');
  const [notes, setNotes] = useState('');
  const [noPersonalDataConfirmed, setNoPersonalDataConfirmed] = useState(false);
  const [formErrors, setFormErrors] = useState([]);
  const [privacyNotice, setPrivacyNotice] = useState('');

  const estimateForExport = useMemo(
    () =>
      estimateStampDutyReference({
        stateId,
        localityTier,
        deedType,
        buyerProfile: 'standard_individual',
        declaredConsideration: 5000000,
        referenceDate,
      }),
    [stateId, localityTier, deedType, referenceDate]
  );

  function handleSubmit(event) {
    event.preventDefault();
    const res = createPrepEntry(
      {
        shortLabel,
        sroJurisdictionHint,
        stateId,
        localityTier,
        deedType,
        stage,
        executionDate,
        targetSlotDate,
        notes,
        noPersonalDataConfirmed,
      },
      referenceDate
    );

    if (!res.valid) {
      setFormErrors(res.errors);
      setPrivacyNotice('');
      return;
    }

    onAddPrepEntry(res.entry);
    setFormErrors([]);
    if (res.redactedFields.length > 0) {
      setPrivacyNotice(
        `Saved locally on this device. Privacy shield automatically redacted: ${res.redactedFields.join(', ')}.`
      );
    } else {
      setPrivacyNotice('Saved locally on this device. Nothing was uploaded or submitted.');
    }
    setShortLabel('');
    setSroJurisdictionHint('');
    setExecutionDate('');
    setTargetSlotDate('');
    setNotes('');
    setNoPersonalDataConfirmed(false);
  }

  return (
    <section
      id="prn-panel-prep"
      role="tabpanel"
      aria-labelledby="prn-tab-prep"
      className="prn-panel"
    >
      <h2>Private Appointment Preparation Log &amp; Checklist</h2>
      <p className="prn-muted">
        Track pre-appointment milestones offline on your device. Personal identifiers (Aadhaar, PAN,
        phone, email, e-Stamp IDs, deed/challan numbers, and parcel numbers) are automatically
        scrubbed before storage or export.
      </p>

      <div className="prn-card">
        <h3>Pre-Slot Readiness Checklist ({checkedSteps.length} / {jurisdiction.appointmentSteps.length} completed)</h3>
        <div className="prn-checklist">
          {jurisdiction.appointmentSteps.map((stepObj) => {
            const id = `step-${stepObj.step}`;
            const checked = checkedSteps.includes(id);
            return (
              <label key={id} className="prn-checkbox-row" htmlFor={`prn-check-${id}`}>
                <input
                  id={`prn-check-${id}`}
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleStep(id)}
                />
                <span>
                  <strong>Step {stepObj.step}: {stepObj.title}</strong> — {stepObj.detail}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="prn-card" noValidate>
        <h3>Add Local Preparation Note</h3>
        <div className="prn-form-grid">
          <div className="prn-field">
            <label htmlFor="prn-prep-label">Short label (non-personal)</label>
            <input
              id="prn-prep-label"
              type="text"
              maxLength={100}
              value={shortLabel}
              onChange={(e) => setShortLabel(e.target.value)}
              placeholder="e.g. Urban flat sale slot check"
            />
          </div>

          <div className="prn-field">
            <label htmlFor="prn-prep-sro">District / SRO jurisdiction hint</label>
            <input
              id="prn-prep-sro"
              type="text"
              maxLength={140}
              value={sroJurisdictionHint}
              onChange={(e) => setSroJurisdictionHint(e.target.value)}
              placeholder="e.g. Pune Haveli SRO (avoid full address)"
            />
          </div>

          <div className="prn-field">
            <label htmlFor="prn-prep-stage">Current preparation stage</label>
            <select
              id="prn-prep-stage"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              {APPOINTMENT_STAGES.map((st) => (
                <option key={st} value={st}>
                  {STAGE_LABELS[st] || st}
                </option>
              ))}
            </select>
          </div>

          <div className="prn-field">
            <label htmlFor="prn-prep-exec-date">Deed execution date (if signed, optional)</label>
            <input
              id="prn-prep-exec-date"
              type="date"
              value={executionDate}
              onChange={(e) => setExecutionDate(e.target.value)}
            />
          </div>

          <div className="prn-field">
            <label htmlFor="prn-prep-slot-date">Target SRO appointment date (optional)</label>
            <input
              id="prn-prep-slot-date"
              type="date"
              value={targetSlotDate}
              onChange={(e) => setTargetSlotDate(e.target.value)}
            />
          </div>
        </div>

        <div className="prn-field">
          <label htmlFor="prn-prep-notes">
            Notes (auto-redacted before local save — avoid PAN/Aadhaar/e-Stamp/deed numbers)
          </label>
          <textarea
            id="prn-prep-notes"
            rows={3}
            maxLength={600}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Need society NOC and 2 witness photo IDs verified before slot."
          />
        </div>

        <label className="prn-checkbox-row" htmlFor="prn-prep-confirm">
          <input
            id="prn-prep-confirm"
            type="checkbox"
            checked={noPersonalDataConfirmed}
            onChange={(e) => setNoPersonalDataConfirmed(e.target.checked)}
          />
          <span>
            I confirm this note excludes real Aadhaar, PAN, bank accounts, and third-party personal data.
          </span>
        </label>

        {formErrors.length > 0 && (
          <div className="prn-banner prn-banner--error" role="alert">
            <ul>
              {formErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {privacyNotice && (
          <div className="prn-banner prn-banner--success" role="status" aria-live="polite">
            {privacyNotice}
          </div>
        )}

        <div className="prn-actions">
          <button type="submit" className="prn-btn prn-btn--primary">
            Save Local Preparation Note
          </button>
          <button
            type="button"
            className="prn-btn"
            onClick={() =>
              triggerDownload(
                'property-registration-prep.json',
                exportPrepPackageAsJson(prepEntries, jurisdiction, referenceDate),
                'application/json;charset=utf-8'
              )
            }
          >
            Export JSON
          </button>
          <button
            type="button"
            className="prn-btn"
            onClick={() =>
              triggerDownload(
                'property-registration-prep.csv',
                exportPrepPackageAsCsv(prepEntries),
                'text/csv;charset=utf-8'
              )
            }
          >
            Export CSV
          </button>
          {typeof window !== 'undefined' && typeof window.print === 'function' && (
            <button
              type="button"
              className="prn-btn"
              onClick={() => window.print()}
              aria-label="Print preparation summary"
            >
              Print Summary
            </button>
          )}
        </div>
      </form>

      {prepEntries.length === 0 ? (
        <EmptyState
          title="No local preparation notes yet"
          message="Add a privacy-safe note above to track your EC, e-Stamp, witness readiness, or defect cures on this device."
          provenanceNote={`Selected estimate context: ${estimateForExport.state?.name || stateId} (${jurisdiction.state.portalName})`}
        />
      ) : (
        <div className="prn-card-grid">
          {prepEntries.map((entry) => (
            <article key={entry.id} className="prn-card">
              <div className="prn-card-header">
                <div>
                  <span className="prn-badge">{STAGE_LABELS[entry.stage] || entry.stage}</span>
                  <h3>{entry.shortLabel}</h3>
                </div>
                <span className="prn-badge prn-badge--estimate">Local Draft</span>
              </div>
              <p className="prn-muted">
                <strong>SRO Hint:</strong> {entry.sroJurisdictionHint} · <strong>State:</strong>{' '}
                {entry.stateId}
              </p>
              {(entry.executionDate || entry.targetSlotDate) && (
                <p className="prn-muted">
                  {entry.executionDate && `Execution: ${entry.executionDate} `}
                  {entry.targetSlotDate && `· Target slot: ${entry.targetSlotDate}`}
                </p>
              )}
              {entry.notes && <p>{entry.notes}</p>}
              <div className="prn-actions">
                <button
                  type="button"
                  className="prn-btn"
                  onClick={() => onRemovePrepEntry(entry.id)}
                >
                  Remove
                </button>
              </div>
            </article>
          ))}
          <div className="prn-actions">
            <button type="button" className="prn-btn" onClick={onClearPrepEntries}>
              Clear All Local Notes
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function SourcesDirectoryPanel({ referenceDate, isOffline }) {
  const [tier, setTier] = useState('all');
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');

  const [issueType, setIssueType] = useState('outdated_stamp_rate_or_concession');
  const [targetSourceId, setTargetSourceId] = useState(OFFICIAL_SOURCES[0].id);
  const [officialUrl, setOfficialUrl] = useState('');
  const [correctionNote, setCorrectionNote] = useState('');
  const [correctionResult, setCorrectionResult] = useState(null);

  const allEnriched = useMemo(() => getEnrichedSources(referenceDate), [referenceDate]);
  const healthSummary = useMemo(() => summarizeSourcesHealth(allEnriched), [allEnriched]);
  const filteredSources = useMemo(
    () => getEnrichedSources(referenceDate, { tier, status, query }),
    [referenceDate, tier, status, query]
  );

  function handleReset() {
    setTier('all');
    setStatus('all');
    setQuery('');
  }

  function handleGenerateCorrection(event) {
    event.preventDefault();
    const res = buildSourceCorrectionDraft({
      issueType,
      sourceId: targetSourceId,
      officialUrl,
      note: correctionNote,
    });
    setCorrectionResult(res);
  }

  return (
    <section
      id="prn-panel-sources"
      role="tabpanel"
      aria-labelledby="prn-tab-sources"
      className="prn-panel"
    >
      <h2>Official Sources, Jurisdictions &amp; Freshness Audit</h2>
      <p className="prn-muted">
        Every statutory rule, stamp calculator, e-Stamping portal, and appointment system link is
        dated and audited relative to reference date <strong>{referenceDate}</strong>.
      </p>

      <div className="prn-kpi-grid">
        <div className="prn-kpi">
          <span className="prn-kpi-label">Total Catalog Sources</span>
          <strong className="prn-kpi-value">{healthSummary.total}</strong>
        </div>
        <div className="prn-kpi">
          <span className="prn-kpi-label">[OK] Verified (&le;180d)</span>
          <strong className="prn-kpi-value">{healthSummary.verified}</strong>
        </div>
        <div className="prn-kpi">
          <span className="prn-kpi-label">[STALE] Review Due (&gt;180d)</span>
          <strong className="prn-kpi-value">{healthSummary.stale}</strong>
        </div>
        <div className="prn-kpi">
          <span className="prn-kpi-label">[CONFLICT / UNAVAIL] Cautions</span>
          <strong className="prn-kpi-value">
            {healthSummary.conflicting + healthSummary.unavailable + healthSummary.incomplete}
          </strong>
        </div>
      </div>

      <div className="prn-form-grid">
        <div className="prn-field">
          <label htmlFor="prn-src-tier">Governance tier</label>
          <select id="prn-src-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="all">All Tiers</option>
            {GOVERNANCE_TIERS.map((t) => (
              <option key={t} value={t}>
                {GOVERNANCE_TIER_LABELS[t] || t}
              </option>
            ))}
          </select>
        </div>

        <div className="prn-field">
          <label htmlFor="prn-src-status">Freshness / verification status</label>
          <select id="prn-src-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="verified">Verified Only</option>
            <option value="needs_caution">All Cautions (Stale / Conflicting / Unavailable)</option>
            <option value="stale">Stale Only (&gt;180 days)</option>
            <option value="conflicting">Conflicting / Dual Portals</option>
            <option value="unavailable">Unavailable Link</option>
          </select>
        </div>

        <div className="prn-field">
          <label htmlFor="prn-src-search">Search authority, state, or portal</label>
          <input
            id="prn-src-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Maharashtra, Kaveri, NGDRS, SHCIL"
          />
        </div>
      </div>

      {filteredSources.length === 0 ? (
        <EmptyState
          title="No matching official source records"
          message="No portal or statutory source matched your current filters."
          actionLabel="Reset filters"
          onAction={handleReset}
        />
      ) : (
        <div className="prn-card-grid">
          {filteredSources.map((src) => (
            <SourceLinkCard key={src.id} source={src} isOffline={isOffline} />
          ))}
        </div>
      )}

      <form onSubmit={handleGenerateCorrection} className="prn-card" noValidate>
        <h3>Report Outdated Stamp Rate, Broken Link, or Local Variation (Local Draft)</h3>
        <div className="prn-form-grid">
          <div className="prn-field">
            <label htmlFor="prn-corr-type">Issue type</label>
            <select
              id="prn-corr-type"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="prn-field">
            <label htmlFor="prn-corr-source">Related catalog source</label>
            <select
              id="prn-corr-source"
              value={targetSourceId}
              onChange={(e) => setTargetSourceId(e.target.value)}
            >
              {OFFICIAL_SOURCES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
          <div className="prn-field">
            <label htmlFor="prn-corr-url">Official HTTPS URL (optional)</label>
            <input
              id="prn-corr-url"
              type="url"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
        </div>
        <div className="prn-field">
          <label htmlFor="prn-corr-note">Correction details (automatically redacted)</label>
          <textarea
            id="prn-corr-note"
            rows={2}
            value={correctionNote}
            onChange={(e) => setCorrectionNote(e.target.value)}
            placeholder="Describe the circular, notification date, or broken portal path."
          />
        </div>
        <button type="submit" className="prn-btn">
          Build Redacted Source Correction Draft
        </button>

        {correctionResult && !correctionResult.valid && (
          <div className="prn-banner prn-banner--error" role="alert">
            <ul>
              {correctionResult.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {correctionResult?.valid && (
          <pre className="prn-pre" aria-label="Sanitized source correction draft">
            {correctionResult.draftText}
          </pre>
        )}
      </form>
    </section>
  );
}
