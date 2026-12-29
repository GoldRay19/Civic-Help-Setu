/**
 * @file GuidePanels.jsx
 * @description Modular, accessible panels for Issue #6452:
 * 1. Process & Authorized Office Router (with Produce x Location Comparator)
 * 2. Document Checklist & Permits
 * 3. Community Rights (FRA/PESA) & Non-Uniformity Safeguards + Escalation
 * 4. Private Prep Log (Local-only Masked Notes + Non-PII Samples + Correction Draft)
 * 5. Official Sources & Freshness Audit
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DEPARTMENT_TRACK_META,
  DISTRICT_TIER_META,
  MOVEMENT_SCOPE_CATALOG,
  ORIGIN_TENURE_CATALOG,
  PRODUCE_CATALOG,
  SAMPLE_SCENARIOS,
  SERVICE_VARIATION_META,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildCorrectionDraft,
  buildCsvExport,
  buildJsonExport,
  buildPlainTextPacket,
  calculateChecklistReadiness,
  compareProduceLocations,
  createTransitPrepDraft,
} from './engine.js';
import { detectSensitivePatterns } from './privacy.js';
import {
  CORRECTION_CATEGORIES,
  MAX_LOCAL_DRAFTS,
  QUANTITY_UNITS,
  validateQuantityInput,
} from './schema.js';

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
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
  } catch {
    // No-op in headless/restricted environments.
  }
}

function SourceCitationBadge({ source, referenceDate }) {
  if (!source) return null;
  const status = source.freshness?.status || source.dataStatus || 'verified';
  const symbol = source.freshness?.symbol || `[${status.toUpperCase()}]`;
  const url = source.freshness?.clickableUrl || '';

  return (
    <div className="fpt-source-card" data-status={status}>
      <div className="fpt-source-card__top">
        <span className={`fpt-badge fpt-badge--${status}`}>
          {symbol} {source.freshness?.label || status}
        </span>
        <span className="fpt-source-meta">
          Verified: <strong>{source.lastVerifiedDate || 'Not recorded'}</strong> (as of {referenceDate})
        </span>
      </div>
      <h4 className="fpt-source-title">{source.title}</h4>
      <p className="fpt-source-meta">
        <strong>Authority:</strong> {source.authority} | <strong>Jurisdiction:</strong>{' '}
        {source.jurisdiction} | <strong>Rule/Form:</strong> {source.ruleVersion}
      </p>
      {source.statusNote && <p className="fpt-source-note">{source.statusNote}</p>}
      {source.freshness?.needsCaution && (
        <p className="fpt-caution-text">
          <strong>Verification notice:</strong> {source.freshness.summary}
        </p>
      )}
      {url ? (
        <p className="fpt-source-link-row">
          <a href={url} target="_blank" rel="noopener noreferrer">
            Official source: {url}
          </a>
        </p>
      ) : (
        <p className="fpt-unavailable-note">
          <strong>Link suppressed (unavailable/unverified):</strong>{' '}
          {source.offlineFallback || 'Contact the local Range Forest Office, DFO, or Gram Sabha directly.'}
        </p>
      )}
    </div>
  );
}

export function ProcessAndAuthorityPanel({
  workflow,
  onSelectionChange,
}) {
  const { selection, stateProfile, produce, origin, movement, districtTier, departmentTrack, serviceVariation, authorityPosture, nonUniformityWarnings } =
    workflow;

  const [compareStateId, setCompareStateId] = useState('odisha');
  const [compareProduce, setCompareProduce] = useState('mfp_nationalized_tendu');
  const [compareOrigin, setCompareOrigin] = useState('reserved_protected_forest');

  const comparison = useMemo(
    () =>
      compareProduceLocations(
        selection,
        {
          ...selection,
          stateId: compareStateId,
          produceCategory: compareProduce,
          originTenure: compareOrigin,
        },
        workflow.referenceDate
      ),
    [selection, compareStateId, compareProduce, compareOrigin, workflow.referenceDate]
  );

  return (
    <section aria-labelledby="fpt-panel-process-heading" className="fpt-panel">
      <h2 id="fpt-panel-process-heading">
        1. Process, State Variations &amp; Authorized Office Router
      </h2>
      <p className="fpt-lead">
        Select your state, area type, forest produce category, origin tenure, and transport mode to
        identify the relevant authority and official process. Nothing here submits an application or
        verifies legal eligibility.
      </p>

      <div className="fpt-grid fpt-grid--selectors">
        <div className="fpt-field">
          <label htmlFor="fpt-select-state">State / Union Territory</label>
          <select
            id="fpt-select-state"
            value={selection.stateId}
            onChange={(e) => onSelectionChange('stateId', e.target.value)}
          >
            {STATE_PROFILES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="fpt-field">
          <label htmlFor="fpt-select-district-tier">District / Local Area Tier</label>
          <select
            id="fpt-select-district-tier"
            value={selection.districtTier}
            onChange={(e) => onSelectionChange('districtTier', e.target.value)}
          >
            {Object.values(DISTRICT_TIER_META).map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        <div className="fpt-field">
          <label htmlFor="fpt-select-produce">Forest Produce Category</label>
          <select
            id="fpt-select-produce"
            value={selection.produceCategory}
            onChange={(e) => onSelectionChange('produceCategory', e.target.value)}
          >
            {Object.values(PRODUCE_CATALOG).map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="fpt-field">
          <label htmlFor="fpt-select-origin">Land / Collection Rights Origin</label>
          <select
            id="fpt-select-origin"
            value={selection.originTenure}
            onChange={(e) => onSelectionChange('originTenure', e.target.value)}
          >
            {Object.values(ORIGIN_TENURE_CATALOG).map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div className="fpt-field">
          <label htmlFor="fpt-select-movement">Collection / Movement Scope</label>
          <select
            id="fpt-select-movement"
            value={selection.movementScope}
            onChange={(e) => onSelectionChange('movementScope', e.target.value)}
          >
            {Object.values(MOVEMENT_SCOPE_CATALOG).map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div className="fpt-field">
          <label htmlFor="fpt-select-department">Department / Governance Track</label>
          <select
            id="fpt-select-department"
            value={selection.departmentTrack}
            onChange={(e) => onSelectionChange('departmentTrack', e.target.value)}
          >
            {Object.values(DEPARTMENT_TRACK_META).map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.label}
              </option>
            ))}
          </select>
        </div>

        <div className="fpt-field">
          <label htmlFor="fpt-select-service">Service Delivery Channel</label>
          <select
            id="fpt-select-service"
            value={selection.serviceVariation}
            onChange={(e) => onSelectionChange('serviceVariation', e.target.value)}
          >
            {Object.values(SERVICE_VARIATION_META).map((srv) => (
              <option key={srv.id} value={srv.id}>
                {srv.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {workflow.sourceHealthSummary.cautionCount > 0 && (
        <div className="fpt-banner fpt-banner--warning" role="status">
          <strong>
            Source Data Alert for {stateProfile.name}:{' '}
          </strong>
          {workflow.sourceHealthSummary.unavailableCount > 0 &&
            `${workflow.sourceHealthSummary.unavailableCount} portal link unavailable/suppressed; `}
          {workflow.sourceHealthSummary.staleCount > 0 &&
            `${workflow.sourceHealthSummary.staleCount} source stale (>180 days); `}
          {workflow.sourceHealthSummary.conflictingCount > 0 &&
            `${workflow.sourceHealthSummary.conflictingCount} conflicting practice notice; `}
          {workflow.sourceHealthSummary.incompleteCount > 0 &&
            `${workflow.sourceHealthSummary.incompleteCount} missing verification date; `}
          check the Official Sources tab and verify locally before transporting produce.
        </div>
      )}

      <div className="fpt-banner fpt-banner--safeguard">
        <strong>Do Not Assume Uniform Rules:</strong>
        <ul>
          {nonUniformityWarnings.map((warning, idx) => (
            <li key={idx}>{warning}</li>
          ))}
        </ul>
      </div>

      <div className="fpt-grid fpt-grid--cards">
        <article className="fpt-card">
          <h3>Authorized Office Routing &amp; Permit Posture</h3>
          <p className="fpt-highlight-line">{authorityPosture.postureLabel}</p>
          <p>
            <strong>Primary Authority:</strong> {authorityPosture.primaryAuthority}
          </p>
          <p>{authorityPosture.summary}</p>
          <p className="fpt-muted-detail">
            <strong>Department Track ({departmentTrack.label}):</strong> {departmentTrack.summary}
          </p>
          <p className="fpt-muted-detail">
            <strong>Service Channel ({serviceVariation.label}):</strong> {serviceVariation.channelNote}
          </p>
        </article>

        <article className="fpt-card">
          <h3>{stateProfile.name} Rule Snapshot</h3>
          <p>
            <strong>Primary Framework:</strong> {stateProfile.primaryRulesName}
          </p>
          <p>
            <strong>NTPS Status:</strong> {stateProfile.ntpsStatus}
          </p>
          <p>
            <strong>Exempted / Community Highlights:</strong> {stateProfile.exemptedHighlight}
          </p>
          <p className="fpt-caution-text">
            <strong>State-Specific Caution:</strong> {stateProfile.nationalizedWarning}
          </p>
          <p className="fpt-muted-detail">
            <strong>Authority Split:</strong> {stateProfile.authorityNote}
          </p>
        </article>

        <article className="fpt-card">
          <h3>Produce &amp; Origin Rule Summary</h3>
          <p>
            <strong>Collection Rule ({produce.shortTag}):</strong> {produce.collectionRule}
          </p>
          <p>
            <strong>Transit Rule:</strong> {produce.transitRule}
          </p>
          <p>
            <strong>Origin Role ({origin.authorityRole}):</strong> {origin.rightsSummary}
          </p>
          <p className="fpt-muted-detail">
            <strong>District &amp; Movement Note:</strong> {districtTier.routingImpact}{' '}
            {movement.permitExpectation}
          </p>
        </article>
      </div>

      <section className="fpt-subpanel" aria-labelledby="fpt-steps-heading">
        <h3 id="fpt-steps-heading">Step-by-Step Official Process</h3>
        <ol className="fpt-steps-list">
          {workflow.processSteps.map((step) => (
            <li key={step.step} className="fpt-step-item">
              <div className="fpt-step-title">
                Step {step.step}: {step.title}
              </div>
              <p>{step.plainLanguage}</p>
              {step.source && (
                <p className="fpt-step-source">
                  Reference: {step.source.title} (Verified: {step.source.lastVerifiedDate || 'Unrecorded'})
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="fpt-subpanel" aria-labelledby="fpt-compare-heading">
        <h3 id="fpt-compare-heading">
          Why Rules Differ: Compare Your Selection Against Another Produce or Location
        </h3>
        <p className="fpt-muted-detail">
          Compare how changing state, produce species, or land/rights origin alters the issuing
          authority and permit requirements.
        </p>
        <div className="fpt-grid fpt-grid--selectors">
          <div className="fpt-field">
            <label htmlFor="fpt-compare-state">Compare State / UT</label>
            <select
              id="fpt-compare-state"
              value={compareStateId}
              onChange={(e) => setCompareStateId(e.target.value)}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="fpt-field">
            <label htmlFor="fpt-compare-produce">Compare Produce</label>
            <select
              id="fpt-compare-produce"
              value={compareProduce}
              onChange={(e) => setCompareProduce(e.target.value)}
            >
              {Object.values(PRODUCE_CATALOG).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortTag}
                </option>
              ))}
            </select>
          </div>
          <div className="fpt-field">
            <label htmlFor="fpt-compare-origin">Compare Origin</label>
            <select
              id="fpt-compare-origin"
              value={compareOrigin}
              onChange={(e) => setCompareOrigin(e.target.value)}
            >
              {Object.values(ORIGIN_TENURE_CATALOG).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="fpt-compare-box">
          <ul>
            {comparison.differences.map((diff, idx) => (
              <li key={idx}>{diff}</li>
            ))}
          </ul>
        </div>
      </section>
    </section>
  );
}

export function ChecklistAndPermitsPanel({
  workflow,
  checkedDocumentIds,
  onToggleDocument,
}) {
  const [filterText, setFilterText] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');

  const readiness = useMemo(
    () => calculateChecklistReadiness(workflow.checklist, checkedDocumentIds),
    [workflow.checklist, checkedDocumentIds]
  );

  const visibleDocs = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return workflow.checklist.filter((doc) => {
      if (priorityFilter !== 'all' && doc.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.detail.toLowerCase().includes(q) ||
        doc.sourceTitle.toLowerCase().includes(q)
      );
    });
  }, [workflow.checklist, filterText, priorityFilter]);

  return (
    <section aria-labelledby="fpt-panel-checklist-heading" className="fpt-panel">
      <h2 id="fpt-panel-checklist-heading">
        2. Document Checklist &amp; Transit Permit Preparation
      </h2>
      <p className="fpt-lead">
        Checklist items adapt to {workflow.stateProfile.name},{' '}
        <strong>{workflow.produce.shortTag}</strong>, and{' '}
        <strong>{workflow.origin.label}</strong>. Keeping documents ready helps prevent check-post
        disputes, but does not verify legal eligibility.
      </p>

      <div className="fpt-readiness-bar" role="status" aria-live="polite">
        <span>
          Required items checked: <strong>{readiness.requiredChecked}</strong> of{' '}
          <strong>{readiness.requiredTotal}</strong> ({readiness.percentRequired}%) | Total checked:{' '}
          <strong>{readiness.totalChecked}</strong> / {readiness.total}
        </span>
      </div>

      <div className="fpt-grid fpt-grid--selectors">
        <div className="fpt-field">
          <label htmlFor="fpt-doc-search">Filter checklist documents</label>
          <input
            id="fpt-doc-search"
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Search RoR, CFR, NTPS, hammer mark..."
          />
        </div>
        <div className="fpt-field">
          <label htmlFor="fpt-doc-priority">Priority Filter</label>
          <select
            id="fpt-doc-priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="all">All Applicable Documents</option>
            <option value="required">Required Only</option>
            <option value="conditional">Conditional / Verify Locally</option>
          </select>
        </div>
      </div>

      {visibleDocs.length === 0 ? (
        <EmptyState
          title="No matching documents"
          message="No checklist entries match the current search text or priority filter."
          actionLabel="Reset document filters"
          onAction={() => {
            setFilterText('');
            setPriorityFilter('all');
          }}
        />
      ) : (
        <ul className="fpt-checklist">
          {visibleDocs.map((doc) => {
            const isChecked = checkedDocumentIds.includes(doc.id);
            return (
              <li key={doc.id} className="fpt-checklist-item">
                <label className="fpt-checkbox-label">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleDocument(doc.id)}
                  />
                  <span>
                    <strong>
                      [{doc.priority === 'required' ? 'REQUIRED' : 'VERIFY LOCALLY'}] {doc.title}
                    </strong>
                  </span>
                </label>
                <p className="fpt-checklist-detail">{doc.detail}</p>
                <p className="fpt-checklist-source">
                  Rule basis: {doc.sourceTitle} (Verified: {doc.sourceLastVerified || 'Unrecorded'})
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function CommunityRightsAndSafeguardsPanel({ workflow }) {
  return (
    <section aria-labelledby="fpt-panel-rights-heading" className="fpt-panel">
      <h2 id="fpt-panel-rights-heading">
        3. Community Collection Rights, Legal Safeguards &amp; Escalation
      </h2>
      <p className="fpt-lead">
        Plain-language summary of how statutory community collection rights under FRA 2006 and PESA
        1996 interact with state forest transit laws and grievance escalation offices.
      </p>

      <div className="fpt-grid fpt-grid--cards">
        <article className="fpt-card">
          <h3>FRA Section 3(1)(c) &amp; Rule 2(1)(d)</h3>
          <p>
            Grants Forest Dwelling Scheduled Tribes (FDST) and Other Traditional Forest Dwellers
            (OTFD) ownership, access to collect, use, and dispose of Minor Forest Produce (MFP)
            traditionally collected within or outside village boundaries.
          </p>
          <p>
            Under the 2012 Amendment Rules (Rule 2(1)(d)), disposal covers local processing, value
            addition, storage, and transport by head-load, bicycle, or handcart without royalty, and
            empowers Gram Sabha-constituted committees to issue transit passes for CFR MFP.
          </p>
        </article>

        <article className="fpt-card">
          <h3>PESA Section 4(m)(ii) &amp; State MFP Rules</h3>
          <p>
            In Fifth Schedule Areas across 10 PESA states, Gram Sabhas are endowed with ownership of
            Minor Forest Produce. Operational rules (such as Maharashtra PESA Rules 2014 or MP
            PESA Rules 2022) specify how Gram Sabhas manage local auctions, minimum prices, and
            transit resolutions.
          </p>
          <p className="fpt-caution-text">
            Important boundary: State-nationalized MFPs (such as Tendu/Kendu leaves) and
            Reserved/Protected Forests without CFR titles may follow distinct rules.
          </p>
        </article>

        <article className="fpt-card">
          <h3>Non-Forest Bamboo vs Forest Timber &amp; Protected Areas</h3>
          <p>
            The 2017 Indian Forest (Amendment) Act removed bamboo grown on non-forest/private land
            from the central definition of &ldquo;tree&rdquo;. However, bamboo inside notified
            forests remains forest produce, and commercial timber always requires official transit
            passes.
          </p>
          <p>
            Inside Wildlife Sanctuaries, National Parks, or Tiger Reserve buffers, Wildlife
            Protection Act rules take precedence over general collection permissions.
          </p>
        </article>
      </div>

      <section className="fpt-subpanel" aria-labelledby="fpt-escalation-heading">
        <h3 id="fpt-escalation-heading">Authorized Escalation &amp; Grievance Ladder</h3>
        <ol className="fpt-steps-list">
          {workflow.escalationLadder.map((tier) => (
            <li key={tier.tier} className="fpt-step-item">
              <div className="fpt-step-title">
                Tier {tier.tier}: {tier.office}
              </div>
              <p>{tier.whenToUse}</p>
              {tier.source && (
                <p className="fpt-step-source">
                  Official channel: {tier.source.title} (Verified:{' '}
                  {tier.source.lastVerifiedDate || 'Unrecorded'})
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>
    </section>
  );
}

export function PrivatePrepLogPanel({
  workflow,
  drafts,
  checkedDocumentIds,
  onAddDraft,
  onApplySampleScenario,
  onClearLocal,
}) {
  const [shortLabel, setShortLabel] = useState('');
  const [districtHint, setDistrictHint] = useState('');
  const [rawReference, setRawReference] = useState('');
  const [plannedDate, setPlannedDate] = useState('');
  const [quantityValue, setQuantityValue] = useState('');
  const [quantityUnit, setQuantityUnit] = useState('quintal');
  const [notes, setNotes] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [savedNotice, setSavedNotice] = useState('');

  // Correction draft state (offline only)
  const [corrCategory, setCorrCategory] = useState('outdated_rule');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrDesc, setCorrDesc] = useState('');
  const [corrErrors, setCorrErrors] = useState([]);
  const [corrOutput, setCorrOutput] = useState('');

  const liveSensitiveFindings = useMemo(
    () => detectSensitivePatterns([shortLabel, districtHint, notes].filter(Boolean).join('\n')),
    [shortLabel, districtHint, notes]
  );

  const liveQuantityCheck = useMemo(
    () => validateQuantityInput(quantityValue, quantityUnit),
    [quantityValue, quantityUnit]
  );

  const handleSaveDraft = (event) => {
    event.preventDefault();
    setSavedNotice('');
    const result = createTransitPrepDraft(
      {
        shortLabel,
        districtHint,
        rawReference,
        plannedDate,
        quantityValue,
        quantityUnit,
        notes,
        ...workflow.selection,
      },
      workflow.referenceDate
    );

    if (!result.ok) {
      setFormErrors(result.errors);
      return;
    }

    setFormErrors([]);
    onAddDraft(result.record);
    setShortLabel('');
    setDistrictHint('');
    setRawReference('');
    setPlannedDate('');
    setQuantityValue('');
    setNotes('');
    setSavedNotice(
      result.sensitiveFindings.length > 0
        ? `Saved locally with automatic privacy redaction (${result.sensitiveFindings.join(', ')}).`
        : 'Preparation note saved locally with masked reference.'
    );
  };

  const handleGenerateCorrection = (event) => {
    event.preventDefault();
    const res = buildCorrectionDraft(
      {
        category: corrCategory,
        replacementUrl: corrUrl,
        description: corrDesc,
      },
      workflow
    );
    if (!res.ok) {
      setCorrErrors(res.errors);
      setCorrOutput('');
      return;
    }
    setCorrErrors([]);
    setCorrOutput(res.draftText);
  };

  const allDisplayDrafts = drafts.length > 0 ? drafts : SAMPLE_SCENARIOS;

  return (
    <section aria-labelledby="fpt-panel-prep-heading" className="fpt-panel">
      <h2 id="fpt-panel-prep-heading">
        4. Private Local Preparation Log &amp; Fictional Sample Scenarios
      </h2>
      <p className="fpt-lead">
        Store up to {MAX_LOCAL_DRAFTS} local-only preparation notes in your browser (never uploaded).
        Sensitive personal IDs, vehicle numbers, and compartment/khasra references are automatically
        masked or redacted before saving or exporting. File uploads are intentionally absent.
      </p>

      <div className="fpt-subpanel">
        <h3>Load a Non-PII Sample Scenario</h3>
        <div className="fpt-sample-grid">
          {SAMPLE_SCENARIOS.map((sample) => (
            <div key={sample.id} className="fpt-card fpt-sample-card">
              <div className="fpt-badge fpt-badge--sample">SYNTHETIC DEMO (NO REAL PII)</div>
              <h4>{sample.shortLabel}</h4>
              <p className="fpt-muted-detail">
                Ref: <code>{sample.maskedReference}</code> | Planned: {sample.plannedDate} | Qty:{' '}
                {sample.quantityLabel}
              </p>
              <p>{sample.notes}</p>
              <button
                type="button"
                className="fpt-btn fpt-btn--secondary"
                onClick={() => onApplySampleScenario(sample)}
              >
                Load Scenario Filters
              </button>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={handleSaveDraft} className="fpt-form" noValidate>
        <h3>Add a Privacy-Guarded Local Preparation Note</h3>

        {formErrors.length > 0 && (
          <div className="fpt-banner fpt-banner--error" role="alert" aria-live="assertive">
            <strong>Fix the following validation errors before saving:</strong>
            <ul>
              {formErrors.map((err, idx) => (
                <li key={idx}>{err.message}</li>
              ))}
            </ul>
          </div>
        )}

        {savedNotice && (
          <div className="fpt-banner fpt-banner--success" role="status" aria-live="polite">
            {savedNotice}
          </div>
        )}

        {liveSensitiveFindings.length > 0 && (
          <div className="fpt-banner fpt-banner--warning" role="status" aria-live="polite">
            <strong>Privacy protection active:</strong> Detected{' '}
            {liveSensitiveFindings.join(', ')}. Sensitive details will be automatically redacted
            before saving or exporting.
          </div>
        )}

        <div className="fpt-grid fpt-grid--selectors">
          <div className="fpt-field">
            <label htmlFor="fpt-draft-label">Preparation short label *</label>
            <input
              id="fpt-draft-label"
              type="text"
              value={shortLabel}
              onChange={(e) => setShortLabel(e.target.value)}
              placeholder="e.g., Village Bamboo Lot Pre-Check"
              maxLength={120}
            />
          </div>

          <div className="fpt-field">
            <label htmlFor="fpt-draft-district">District / Range / Block Hint (Optional)</label>
            <input
              id="fpt-draft-district"
              type="text"
              value={districtHint}
              onChange={(e) => setDistrictHint(e.target.value)}
              placeholder="e.g., Sample Block North"
              maxLength={80}
            />
          </div>

          <div className="fpt-field">
            <label htmlFor="fpt-draft-ref">
              Optional Permit / Receipt Reference (Masked on Save)
            </label>
            <input
              id="fpt-draft-ref"
              type="text"
              value={rawReference}
              onChange={(e) => setRawReference(e.target.value)}
              placeholder="Only trailing 2 chars kept"
              maxLength={40}
            />
          </div>

          <div className="fpt-field">
            <label htmlFor="fpt-draft-date">Planned Collection / Transit Date (YYYY-MM-DD)</label>
            <input
              id="fpt-draft-date"
              type="text"
              value={plannedDate}
              onChange={(e) => setPlannedDate(e.target.value)}
              placeholder="2026-12-30"
              maxLength={10}
            />
          </div>

          <div className="fpt-field">
            <label htmlFor="fpt-draft-qty">Estimated Quantity (Optional)</label>
            <input
              id="fpt-draft-qty"
              type="text"
              inputMode="decimal"
              value={quantityValue}
              onChange={(e) => setQuantityValue(e.target.value)}
              placeholder="e.g., 25"
            />
            {!liveQuantityCheck.valid && (
              <span className="fpt-inline-error" role="alert">
                {liveQuantityCheck.error}
              </span>
            )}
          </div>

          <div className="fpt-field">
            <label htmlFor="fpt-draft-unit">Quantity Unit</label>
            <select
              id="fpt-draft-unit"
              value={quantityUnit}
              onChange={(e) => setQuantityUnit(e.target.value)}
            >
              {QUANTITY_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="fpt-field">
          <label htmlFor="fpt-draft-notes">
            Private Preparation Notes (No names, phones, Aadhaar, vehicle plates, or GPS)
          </label>
          <textarea
            id="fpt-draft-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Record check-post questions or missing RoR/CFR copy reminders..."
          />
        </div>

        <div className="fpt-actions-row">
          <button type="submit" className="fpt-btn fpt-btn--primary">
            Save Local Preparation Note
          </button>
          <button
            type="button"
            className="fpt-btn fpt-btn--secondary"
            onClick={() =>
              downloadTextFile(
                'forest-produce-prep-packet.txt',
                buildPlainTextPacket(workflow, allDisplayDrafts, checkedDocumentIds),
                'text/plain;charset=utf-8'
              )
            }
          >
            Export Masked Text Packet
          </button>
          <button
            type="button"
            className="fpt-btn fpt-btn--secondary"
            onClick={() =>
              downloadTextFile(
                'forest-produce-prep-log.csv',
                buildCsvExport(allDisplayDrafts),
                'text/csv;charset=utf-8'
              )
            }
          >
            Export Safe CSV
          </button>
          <button
            type="button"
            className="fpt-btn fpt-btn--secondary"
            onClick={() =>
              downloadTextFile(
                'forest-produce-prep-log.json',
                buildJsonExport(workflow, allDisplayDrafts),
                'application/json;charset=utf-8'
              )
            }
          >
            Export JSON
          </button>
          <button
            type="button"
            className="fpt-btn fpt-btn--danger"
            onClick={onClearLocal}
          >
            Clear All Local Data
          </button>
        </div>
      </form>

      <div className="fpt-subpanel">
        <h3>
          {drafts.length > 0
            ? `Saved Local Notes (${drafts.length})`
            : 'Showing Non-PII Sample Scenarios (Save a draft above to replace)'}
        </h3>
        <div className="fpt-drafts-list">
          {allDisplayDrafts.map((item) => (
            <article key={item.id} className="fpt-card">
              <div className="fpt-source-card__top">
                <span className="fpt-badge fpt-badge--sample">
                  {item.isSample ? 'SAMPLE DATA' : 'LOCAL DRAFT'}
                </span>
                <span className="fpt-source-meta">
                  Ref: <code>{item.maskedReference}</code> | Date:{' '}
                  {item.plannedDate || 'Not set'} | Qty: {item.quantityLabel || 'Not set'}
                </span>
              </div>
              <h4>{item.shortLabel}</h4>
              {item.districtHint && (
                <p className="fpt-muted-detail">Area Hint: {item.districtHint}</p>
              )}
              {item.notes && <p>{item.notes}</p>}
            </article>
          ))}
        </div>
      </div>

      <form onSubmit={handleGenerateCorrection} className="fpt-form fpt-subpanel" noValidate>
        <h3>Report Outdated Rule or Broken Official Link (Offline Draft Only)</h3>
        {corrErrors.length > 0 && (
          <div className="fpt-banner fpt-banner--error" role="alert" aria-live="assertive">
            <ul>
              {corrErrors.map((err, idx) => (
                <li key={idx}>{err.message}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="fpt-grid fpt-grid--selectors">
          <div className="fpt-field">
            <label htmlFor="fpt-corr-category">Correction Issue Type</label>
            <select
              id="fpt-corr-category"
              value={corrCategory}
              onChange={(e) => setCorrCategory(e.target.value)}
            >
              {CORRECTION_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="fpt-field">
            <label htmlFor="fpt-corr-url">
              Optional Replacement Official Government HTTPS URL
            </label>
            <input
              id="fpt-corr-url"
              type="url"
              value={corrUrl}
              onChange={(e) => setCorrUrl(e.target.value)}
              placeholder="https://ntps.nic.in/"
            />
          </div>
        </div>
        <div className="fpt-field">
          <label htmlFor="fpt-corr-desc">Describe what needs updating (15–1200 chars)</label>
          <textarea
            id="fpt-corr-desc"
            rows={2}
            value={corrDesc}
            onChange={(e) => setCorrDesc(e.target.value)}
            placeholder="Describe the state rule notification, exemption update, or portal link issue..."
          />
        </div>
        <button type="submit" className="fpt-btn fpt-btn--secondary">
          Generate Offline Correction Draft
        </button>
        {corrOutput && (
          <pre className="fpt-code-preview" aria-label="Generated offline correction draft">
            {corrOutput}
          </pre>
        )}
      </form>
    </section>
  );
}

export function OfficialSourcesPanel({ workflow }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [scopeFilter, setScopeFilter] = useState('relevant');
  const [searchQuery, setSearchQuery] = useState('');

  const baseSources =
    scopeFilter === 'all' ? workflow.allSourcesAudited : workflow.relevantSources;

  const filteredSources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return baseSources.filter((src) => {
      if (statusFilter !== 'all' && src.freshness.status !== statusFilter) return false;
      if (!q) return true;
      return (
        src.title.toLowerCase().includes(q) ||
        src.authority.toLowerCase().includes(q) ||
        src.jurisdiction.toLowerCase().includes(q) ||
        src.ruleVersion.toLowerCase().includes(q)
      );
    });
  }, [baseSources, statusFilter, searchQuery]);

  return (
    <section aria-labelledby="fpt-panel-sources-heading" className="fpt-panel">
      <h2 id="fpt-panel-sources-heading">
        5. Official Government Sources, Jurisdictions &amp; Freshness Audit
      </h2>
      <p className="fpt-lead">
        Every time-sensitive claim, statutory citation, portal link, and escalation pathway maps to
        a dated official source evaluated against reference date{' '}
        <strong>{workflow.referenceDate}</strong> (stale threshold: 180 days). Stale, unavailable,
        conflicting, incomplete, and superseded sources are explicitly flagged.
      </p>

      <div className="fpt-grid fpt-grid--selectors">
        <div className="fpt-field">
          <label htmlFor="fpt-src-scope">Source Scope</label>
          <select
            id="fpt-src-scope"
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
          >
            <option value="relevant">Relevant to Current Selection ({workflow.relevantSources.length})</option>
            <option value="all">Full Source Registry ({workflow.allSourcesAudited.length})</option>
          </select>
        </div>

        <div className="fpt-field">
          <label htmlFor="fpt-src-status">Freshness / Status Filter</label>
          <select
            id="fpt-src-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="verified">Verified Only</option>
            <option value="stale">Stale (&gt;180d)</option>
            <option value="unavailable">Unavailable Portal</option>
            <option value="conflicting">Conflicting Field Practice</option>
            <option value="incomplete">Missing Verification Date</option>
            <option value="superseded">Superseded Provision</option>
          </select>
        </div>

        <div className="fpt-field">
          <label htmlFor="fpt-src-search">Search Sources</label>
          <input
            id="fpt-src-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search NTPS, FRA, Odisha, bamboo, PESA..."
          />
        </div>
      </div>

      {filteredSources.length === 0 ? (
        <EmptyState
          title="No matching official sources"
          message="No official records match the selected freshness filter or search keyword."
          actionLabel="Reset source filters"
          onAction={() => {
            setStatusFilter('all');
            setScopeFilter('all');
            setSearchQuery('');
          }}
        />
      ) : (
        <div className="fpt-sources-grid">
          {filteredSources.map((src) => (
            <SourceCitationBadge
              key={src.id}
              source={src}
              referenceDate={workflow.referenceDate}
            />
          ))}
        </div>
      )}
    </section>
  );
}
