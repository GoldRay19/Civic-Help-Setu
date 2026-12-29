/**
 * @file TrackerPanels.jsx
 * @description Accessible modular UI panels for 3-layer record discrepancy diagnostics,
 * certified-copy guidance, 6-stage survey case tracking, objection evidence & revenue-office
 * escalation, and dated official source auditing (#6453).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CERTIFIED_COPY_GUIDE,
  DEPARTMENT_TRACK_META,
  DISCREPANCY_CATALOG,
  LOCALITY_TIER_META,
  OBJECTION_EVIDENCE_ITEMS,
  RECORD_LAYER_EXPLAINERS,
  SERVICE_VARIATION_META,
  STATE_PROFILES,
  SURVEY_STAGE_CATALOG,
} from './catalog.js';
import {
  appendCaseMilestone,
  compareAreaMeasurements,
  computeSurveyCaseProgress,
  createLocalSurveyCase,
  exportCaseAsPlainText,
  exportCasePackageAsJson,
  exportCasesAsCsv,
  getEnrichedSources,
  summarizeSourcesHealth,
} from './engine.js';
import { safeHttpsUrl } from './privacy.js';
import {
  AREA_UNITS,
  CHRONOLOGY_CATEGORIES,
  DEPARTMENT_TRACKS,
  DISCREPANCY_TYPES,
  LOCALITY_TIERS,
  SOURCE_DATA_STATUSES,
  SOURCE_TIERS,
} from './schema.js';

const SOURCE_TIER_LABELS = {
  all: 'All Governance Tiers',
  national_statute: 'Central / State Statutes (India Code)',
  national_portal: 'National Portals (DoLR / IGOD / NIC)',
  state_ror_portal: 'State RoR / Textual Record Portals',
  state_map_portal: 'State Cadastral Map (BhuNaksha) Portals',
  state_survey_portal: 'State Survey & Measurement Portals',
  district_grievance: 'District / Collectorate Grievance Portals',
};

const SOURCE_STATUS_LABELS = {
  all: 'All Freshness States',
  verified: 'Verified (<= 180d)',
  stale: 'Stale (> 180d)',
  conflicting: 'Conflicting / Custody Transition',
  unavailable: 'Unavailable / Offline Fallback',
  incomplete: 'Missing Verification Date',
};

const UNIT_LABELS = {
  hectares: 'Hectares (ha)',
  acres: 'Acres',
  gunthas: 'Gunthas / Are',
  sq_meters: 'Square Meters (sq.m)',
  bigha_local: 'Local Bigha (same district scale)',
};

const CHRONOLOGY_LABELS = {
  certified_copy_request: 'Certified Copy Request',
  survey_filing: 'Survey / Correction Filing',
  fee_receipt: 'Challan / Fee Receipt',
  adjoining_notice: 'Adjoining Notice Received',
  field_measurement: 'Field Measurement / Panchnama',
  objection_submitted: 'Written Objection Filed',
  revenue_escalation: 'Revenue Escalation / Appeal',
  office_order_note: 'Office Order / Update Note',
};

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
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SourceLinkCard({ source, isOffline = false }) {
  if (!source) return null;
  const verifiedUrl = source.safeUrl ?? safeHttpsUrl(source.sourceUrl);
  const freshness = source.freshness || {
    status: 'incomplete',
    symbol: '[MISSING-DATE]',
    label: 'Unverified',
    needsCaution: true,
    summary: 'Verification metadata is incomplete.',
  };

  const canOpenLink = Boolean(verifiedUrl) && freshness.status !== 'unavailable';

  return (
    <article
      className={`dlm-card dlm-card--${freshness.status}`}
      aria-label={`${source.title} source record`}
    >
      <div className="dlm-card-head">
        <div>
          <span className="dlm-badge">{SOURCE_TIER_LABELS[source.tier] || source.tier}</span>
          <h3>{source.title}</h3>
        </div>
        <span className={`dlm-badge dlm-badge--${freshness.status}`}>
          {freshness.symbol} {freshness.label}
        </span>
      </div>

      <dl className="dlm-dl">
        <div>
          <dt>Issuing Authority</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>Jurisdiction</dt>
          <dd>{source.jurisdiction}</dd>
        </div>
        <div>
          <dt>Rule Version / Effective</dt>
          <dd>
            {source.ruleVersion || 'Not stated'}
            {source.effectiveFrom ? ` (from ${source.effectiveFrom})` : ''}
          </dd>
        </div>
        <div>
          <dt>Last Verified Date</dt>
          <dd>{source.lastVerifiedDate || 'Missing / Not yet verified'}</dd>
        </div>
      </dl>

      <p className="dlm-muted">{freshness.summary}</p>
      {source.notes && <p>{source.notes}</p>}
      {source.fallbackChannel && (
        <p className="dlm-fallback-note">
          <strong>Offline / Office Fallback:</strong> {source.fallbackChannel}
        </p>
      )}

      <div className="dlm-card-actions">
        {canOpenLink ? (
          <a
            href={verifiedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="dlm-btn dlm-btn--secondary"
          >
            Open Official Portal{isOffline ? ' (when online)' : ''}
          </a>
        ) : (
          <span className="dlm-unavail-pill">
            [UNAVAIL] Portal link unavailable — use listed fallback office
          </span>
        )}
      </div>
    </article>
  );
}

export function DiscrepancyAndJurisdictionPanel({
  workflow,
  stateId,
  localityTier,
  departmentTrack,
  serviceVariation,
  discrepancyType,
  onChangeState,
  onChangeLocality,
  onChangeDepartment,
  onChangeService,
  onChangeDiscrepancy,
  isOffline,
}) {
  const [unit, setUnit] = useState('hectares');
  const [textualArea, setTextualArea] = useState('1.24');
  const [mapArea, setMapArea] = useState('1.12');
  const [observedFieldArea, setObservedFieldArea] = useState('');

  const areaResult = useMemo(
    () =>
      compareAreaMeasurements({
        unit,
        textualArea,
        mapArea,
        observedFieldArea,
      }),
    [unit, textualArea, mapArea, observedFieldArea]
  );

  return (
    <section aria-labelledby="panel-discrepancy-heading" className="dlm-panel">
      <div className="dlm-panel-head">
        <h2 id="panel-discrepancy-heading">
          1. Three-Layer Discrepancy Diagnostic &amp; Authority Router
        </h2>
        <p>
          Understand how textual land records, digitised cadastral maps, and on-ground physical
          boundaries differ—and identify which state, district, and department office handles your
          type of mismatch without assuming ownership.
        </p>
      </div>

      <div className="dlm-grid-3" role="list" aria-label="Three land record layers">
        {RECORD_LAYER_EXPLAINERS.map((layer) => (
          <article key={layer.id} className="dlm-card" role="listitem">
            <h3>{layer.title}</h3>
            <p>{layer.plainSummary}</p>
            <p className="dlm-muted">
              <strong>Examples:</strong> {layer.examples}
            </p>
            <p>
              <strong>What it shows:</strong> {layer.whatItShows}
            </p>
            <p className="dlm-caveat">
              <strong>Does NOT prove:</strong> {layer.whatItDoesNotProve}
            </p>
            <p className="dlm-muted">
              <strong>Certified-copy note:</strong> {layer.certifiedCopyNote}
            </p>
          </article>
        ))}
      </div>

      <div className="dlm-card dlm-section-gap">
        <h3>Configure Jurisdiction, Service Channel &amp; Mismatch Type</h3>
        <div className="dlm-form-grid">
          <div className="dlm-field">
            <label htmlFor="dlm-state-select">State / Union Territory</label>
            <select
              id="dlm-state-select"
              value={stateId}
              onChange={(e) => onChangeState(e.target.value)}
            >
              {Object.values(STATE_PROFILES).map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="dlm-field">
            <label htmlFor="dlm-locality-select">District / Locality Context</label>
            <select
              id="dlm-locality-select"
              value={localityTier}
              onChange={(e) => onChangeLocality(e.target.value)}
            >
              {LOCALITY_TIERS.map((tierId) => (
                <option key={tierId} value={tierId}>
                  {LOCALITY_TIER_META[tierId].label}
                </option>
              ))}
            </select>
          </div>

          <div className="dlm-field">
            <label htmlFor="dlm-dept-select">Department Track</label>
            <select
              id="dlm-dept-select"
              value={departmentTrack}
              onChange={(e) => onChangeDepartment(e.target.value)}
            >
              {DEPARTMENT_TRACKS.map((deptId) => (
                <option key={deptId} value={deptId}>
                  {DEPARTMENT_TRACK_META[deptId].label}
                </option>
              ))}
            </select>
          </div>

          <div className="dlm-field">
            <label htmlFor="dlm-service-select">Service Delivery Channel</label>
            <select
              id="dlm-service-select"
              value={serviceVariation}
              onChange={(e) => onChangeService(e.target.value)}
            >
              {Object.values(SERVICE_VARIATION_META).map((svc) => (
                <option key={svc.id} value={svc.id}>
                  {svc.label}
                </option>
              ))}
            </select>
          </div>

          <div className="dlm-field dlm-field--wide">
            <label htmlFor="dlm-discrepancy-select">Observed Boundary / Map Mismatch Type</label>
            <select
              id="dlm-discrepancy-select"
              value={discrepancyType}
              onChange={(e) => onChangeDiscrepancy(e.target.value)}
            >
              {DISCREPANCY_TYPES.map((typeId) => (
                <option key={typeId} value={typeId}>
                  {DISCREPANCY_CATALOG[typeId].title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {workflow.warnings.length > 0 && (
          <div className="dlm-banner dlm-banner--warning" role="status" aria-live="polite">
            <strong>Jurisdiction &amp; Source Advisories:</strong>
            <ul>
              {workflow.warnings.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="dlm-grid-2">
          <div className="dlm-subcard">
            <h4>Discrepancy Diagnosis: {workflow.discrepancy.title}</h4>
            <p>{workflow.discrepancy.plainSummary}</p>
            <p>
              <strong>Common Administrative / Survey Causes:</strong>
            </p>
            <ul>
              {workflow.discrepancy.likelyCauses.map((cause) => (
                <li key={cause}>{cause}</li>
              ))}
            </ul>
            <p>
              <strong>Evidence Focus:</strong> {workflow.discrepancy.evidenceFocus}
            </p>
            <p className="dlm-caveat">{workflow.discrepancy.nonOwnershipCaveat}</p>
          </div>

          <div className="dlm-subcard">
            <h4>Competent Authority &amp; Terminology ({workflow.state.name})</h4>
            <dl className="dlm-dl">
              <div>
                <dt>Selected Department Office</dt>
                <dd>{workflow.primaryOfficeSummary}</dd>
              </div>
              <div>
                <dt>Locality Variation</dt>
                <dd>{workflow.locality.variationNote}</dd>
              </div>
              <div>
                <dt>Service Channel Note</dt>
                <dd>{workflow.service.guidance}</dd>
              </div>
              <div>
                <dt>Local Textual RoR Term</dt>
                <dd>{workflow.state.terminology.ror}</dd>
              </div>
              <div>
                <dt>Local Map / Sketch Term</dt>
                <dd>{workflow.state.terminology.map}</dd>
              </div>
              <div>
                <dt>Survey Request Name</dt>
                <dd>{workflow.state.terminology.surveyRequest}</dd>
              </div>
            </dl>
            <p className="dlm-muted">{workflow.state.serviceNotes}</p>
          </div>
        </div>
      </div>

      <div className="dlm-card dlm-section-gap">
        <h3>Factual Area Variance Check (Preparation Helper Only)</h3>
        <p className="dlm-muted">
          Compare numbers printed across your RoR, BhuNaksha/map, and field observation using the
          same unit. This helper checks arithmetic discrepancy only—it never decides which record
          is legally valid.
        </p>
        <div className="dlm-form-grid">
          <div className="dlm-field">
            <label htmlFor="dlm-area-unit">Same Measurement Unit</label>
            <select id="dlm-area-unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
              {AREA_UNITS.map((u) => (
                <option key={u} value={u}>
                  {UNIT_LABELS[u]}
                </option>
              ))}
            </select>
          </div>
          <div className="dlm-field">
            <label htmlFor="dlm-area-textual">Textual RoR Area</label>
            <input
              id="dlm-area-textual"
              type="number"
              step="any"
              min="0"
              value={textualArea}
              onChange={(e) => setTextualArea(e.target.value)}
            />
          </div>
          <div className="dlm-field">
            <label htmlFor="dlm-area-map">Cadastral Map Area</label>
            <input
              id="dlm-area-map"
              type="number"
              step="any"
              min="0"
              value={mapArea}
              onChange={(e) => setMapArea(e.target.value)}
            />
          </div>
          <div className="dlm-field">
            <label htmlFor="dlm-area-field">Observed Field Estimate (optional)</label>
            <input
              id="dlm-area-field"
              type="number"
              step="any"
              min="0"
              value={observedFieldArea}
              onChange={(e) => setObservedFieldArea(e.target.value)}
              placeholder="Optional"
            />
          </div>
        </div>

        {!areaResult.valid ? (
          <div className="dlm-banner dlm-banner--error" role="alert">
            <ul>
              {areaResult.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="dlm-subcard" role="status" aria-live="polite">
            <p className="dlm-badge dlm-badge--neutral">{areaResult.statusLabel}</p>
            <p>
              <strong>Map vs Textual Difference:</strong>{' '}
              {areaResult.diffTextVsMap !== null
                ? `${areaResult.diffTextVsMap > 0 ? '+' : ''}${areaResult.diffTextVsMap} ${areaResult.unit} (${areaResult.pctTextVsMap}%)`
                : 'Not compared'}
              {areaResult.diffTextVsField !== null && (
                <>
                  {' '}
                  | <strong>Field vs Textual:</strong>{' '}
                  {`${areaResult.diffTextVsField > 0 ? '+' : ''}${areaResult.diffTextVsField} ${areaResult.unit} (${areaResult.pctTextVsField}%)`}
                </>
              )}
            </p>
            <p>{areaResult.varianceNote}</p>
          </div>
        )}
      </div>

      <div className="dlm-section-gap">
        <h3>Official Portals for {workflow.state.name}</h3>
        <div className="dlm-grid-2">
          {workflow.relevantSources.map((src) => (
            <SourceLinkCard key={src.id} source={src} isOffline={isOffline} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function CertifiedCopyAndSurveyTrackerPanel({
  workflow,
  stateId,
  localityTier,
  departmentTrack,
  discrepancyType,
  surveyStage,
  onChangeSurveyStage,
  checkedCopyIds,
  onToggleCopyCheck,
  activeCases,
  selectedCaseId,
  onSelectCase,
  onCreateCase,
  onUpdateCaseStage,
  onAppendMilestone,
  onRemoveCase,
  onLoadSampleCases,
  onClearUserCases,
}) {
  const [shortLabel, setShortLabel] = useState('');
  const [districtAreaHint, setDistrictAreaHint] = useState('');
  const [referenceInput, setReferenceInput] = useState('');
  const [appliedDate, setAppliedDate] = useState('');
  const [nextActionDate, setNextActionDate] = useState('');
  const [notes, setNotes] = useState('');
  const [noPersonalDataConfirmed, setNoPersonalDataConfirmed] = useState(false);
  const [formErrors, setFormErrors] = useState([]);
  const [privacyAlert, setPrivacyAlert] = useState('');

  const [msDate, setMsDate] = useState('');
  const [msCategory, setMsCategory] = useState('survey_filing');
  const [msSummary, setMsSummary] = useState('');
  const [msErrors, setMsErrors] = useState([]);

  const selectedCase =
    activeCases.find((item) => item.id === selectedCaseId) || activeCases[0] || null;
  const progress = computeSurveyCaseProgress(
    selectedCase || { surveyStage, completedCheckIds: checkedCopyIds }
  );

  function handleCaseSubmit(event) {
    event.preventDefault();
    const result = createLocalSurveyCase(
      {
        shortLabel,
        stateId,
        localityTier,
        departmentTrack,
        discrepancyType,
        surveyStage,
        districtAreaHint,
        referenceInput,
        appliedDate,
        nextActionDate,
        completedCheckIds: checkedCopyIds,
        notes,
        noPersonalDataConfirmed,
      },
      activeCases.length
    );

    if (!result.valid) {
      setFormErrors(result.errors);
      setPrivacyAlert('');
      return;
    }

    setFormErrors([]);
    if (result.redactedCategories.length > 0) {
      setPrivacyAlert(
        `Privacy guard automatically masked sensitive text (${result.redactedCategories.join(', ')}) before saving locally.`
      );
    } else {
      setPrivacyAlert('Saved local case tracker entry in browser storage (unverified draft).');
    }
    onCreateCase(result.entry);
    setShortLabel('');
    setDistrictAreaHint('');
    setReferenceInput('');
    setAppliedDate('');
    setNextActionDate('');
    setNotes('');
    setNoPersonalDataConfirmed(false);
  }

  function handleMilestoneSubmit(event) {
    event.preventDefault();
    if (!selectedCase) return;
    const outcome = appendCaseMilestone(selectedCase, {
      date: msDate,
      category: msCategory,
      summary: msSummary,
    });
    if (!outcome.valid) {
      setMsErrors(outcome.errors);
      return;
    }
    setMsErrors([]);
    onAppendMilestone(outcome.updatedCase);
    setMsDate('');
    setMsSummary('');
  }

  const requiredCopySet = new Set(workflow.discrepancy.requiredCopyIds);

  return (
    <section aria-labelledby="panel-tracker-heading" className="dlm-panel">
      <div className="dlm-panel-head">
        <h2 id="panel-tracker-heading">
          2. Certified-Copy Guidance &amp; Survey Request Case Tracker
        </h2>
        <p>
          Prepare certified extracts first, track the 6 standard survey demarcation / map-correction
          stages, and log unverified local milestones without exposing raw Aadhaar, phone, or
          survey IDs.
        </p>
      </div>

      <div className="dlm-card">
        <h3>Certified-Copy Readiness Checklist ({workflow.discrepancy.title})</h3>
        <p className="dlm-muted">
          Items marked <strong>[Priority for selected mismatch]</strong> are especially relevant for{' '}
          {workflow.discrepancy.title}. Always confirm whether an online extract is digitally signed
          or only informational.
        </p>
        <ul className="dlm-checklist">
          {CERTIFIED_COPY_GUIDE.map((item) => {
            const isPriority = requiredCopySet.has(item.id);
            const checked = checkedCopyIds.includes(item.id);
            return (
              <li key={item.id} className="dlm-check-item">
                <label className="dlm-check-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleCopyCheck(item.id)}
                  />
                  <span>
                    <strong>{item.title}</strong>{' '}
                    {isPriority && (
                      <span className="dlm-badge dlm-badge--verified">
                        [Priority for selected mismatch]
                      </span>
                    )}
                    <br />
                    <small>
                      <strong>Issuing Office:</strong> {item.issuingOffice} — {item.whyNeeded}
                    </small>
                    <br />
                    <small className="dlm-muted">
                      <strong>Pitfall to avoid:</strong> {item.pitfallWarning}
                    </small>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="dlm-card dlm-section-gap">
        <div className="dlm-split-head">
          <h3>Survey Request Stage Lifecycle</h3>
          <span className="dlm-badge dlm-badge--neutral">
            Stage {progress.currentStageOrder} of {progress.totalStages} ({progress.stagePercent}%)
          </span>
        </div>
        <progress
          className="dlm-progress"
          value={progress.currentStageOrder}
          max={progress.totalStages}
          aria-label="Survey stage progress"
        />

        <div className="dlm-field dlm-section-gap-sm">
          <label htmlFor="dlm-stage-select">Current Survey Request Stage</label>
          <select
            id="dlm-stage-select"
            value={selectedCase ? selectedCase.surveyStage : surveyStage}
            onChange={(e) => {
              onChangeSurveyStage(e.target.value);
              if (selectedCase) onUpdateCaseStage(selectedCase.id, e.target.value);
            }}
          >
            {SURVEY_STAGE_CATALOG.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.title}
              </option>
            ))}
          </select>
        </div>

        <ol className="dlm-stage-list">
          {SURVEY_STAGE_CATALOG.map((stage) => {
            const activeId = selectedCase ? selectedCase.surveyStage : surveyStage;
            const isCurrent = stage.id === activeId;
            return (
              <li
                key={stage.id}
                className={`dlm-stage-card ${isCurrent ? 'dlm-stage-card--active' : ''}`}
              >
                <div className="dlm-split-head">
                  <h4>{stage.title}</h4>
                  {isCurrent && (
                    <span className="dlm-badge dlm-badge--verified">[CURRENT STAGE]</span>
                  )}
                </div>
                <p>{stage.summary}</p>
                <ul>
                  {stage.citizenActions.map((act) => (
                    <li key={act}>{act}</li>
                  ))}
                </ul>
                <p className="dlm-muted">
                  <strong>Receipt / Record note:</strong> {stage.retentionNote}
                </p>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="dlm-grid-2 dlm-section-gap">
        <div className="dlm-card">
          <h3>Track a Local Survey / Discrepancy Case</h3>
          <p className="dlm-muted">
            Stays in your browser only. Parcel/inward references are automatically masked before
            saving. Never enter Aadhaar, OTPs, personal names, or bank details.
          </p>

          {formErrors.length > 0 && (
            <div className="dlm-banner dlm-banner--error" role="alert">
              <strong>Please correct the following:</strong>
              <ul>
                {formErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {privacyAlert && (
            <div className="dlm-banner dlm-banner--success" role="status" aria-live="polite">
              {privacyAlert}
            </div>
          )}

          <form onSubmit={handleCaseSubmit} noValidate>
            <div className="dlm-field">
              <label htmlFor="dlm-case-label">Case short label (required, no personal names)</label>
              <input
                id="dlm-case-label"
                type="text"
                maxLength={100}
                value={shortLabel}
                onChange={(e) => setShortLabel(e.target.value)}
                placeholder="e.g., Village Map vs RoR Area Check"
              />
            </div>

            <div className="dlm-field">
              <label htmlFor="dlm-case-district">District / Tehsil / Taluk hint (required)</label>
              <input
                id="dlm-case-district"
                type="text"
                maxLength={80}
                value={districtAreaHint}
                onChange={(e) => setDistrictAreaHint(e.target.value)}
                placeholder="e.g., Sample Tehsil (omit house address)"
              />
            </div>

            <div className="dlm-field">
              <label htmlFor="dlm-case-ref">
                Optional Survey / Inward Reference (masked automatically on save)
              </label>
              <input
                id="dlm-case-ref"
                type="text"
                maxLength={60}
                value={referenceInput}
                onChange={(e) => setReferenceInput(e.target.value)}
                placeholder="e.g., Survey 142/2 or Mojni receipt"
              />
            </div>

            <div className="dlm-form-grid">
              <div className="dlm-field">
                <label htmlFor="dlm-case-applied">Applied / Notice Date (YYYY-MM-DD)</label>
                <input
                  id="dlm-case-applied"
                  type="text"
                  value={appliedDate}
                  onChange={(e) => setAppliedDate(e.target.value)}
                  placeholder="2026-12-01"
                />
              </div>
              <div className="dlm-field">
                <label htmlFor="dlm-case-next">Next Follow-up / Hearing Date (YYYY-MM-DD)</label>
                <input
                  id="dlm-case-next"
                  type="text"
                  value={nextActionDate}
                  onChange={(e) => setNextActionDate(e.target.value)}
                  placeholder="2026-12-30"
                />
              </div>
            </div>

            <div className="dlm-field">
              <label htmlFor="dlm-case-notes">
                Factual discrepancy notes (auto-redacted before save)
              </label>
              <textarea
                id="dlm-case-notes"
                rows={3}
                maxLength={700}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe factual record differences without accusing neighbours or entering PII."
              />
            </div>

            <label className="dlm-check-label dlm-section-gap-sm">
              <input
                type="checkbox"
                checked={noPersonalDataConfirmed}
                onChange={(e) => setNoPersonalDataConfirmed(e.target.checked)}
              />
              <span>
                I confirm this note excludes real Aadhaar numbers, personal names, phone numbers,
                OTPs, and bank credentials.
              </span>
            </label>

            <div className="dlm-card-actions dlm-section-gap-sm">
              <button type="submit" className="dlm-btn dlm-btn--primary">
                Save Local Case Draft
              </button>
            </div>
          </form>
        </div>

        <div className="dlm-card">
          <div className="dlm-split-head">
            <h3>Tracked Cases &amp; Chronology</h3>
            <div className="dlm-inline-btns">
              <button
                type="button"
                className="dlm-btn dlm-btn--secondary"
                onClick={onLoadSampleCases}
              >
                Load Synthetic Samples
              </button>
              {activeCases.length > 0 && (
                <button
                  type="button"
                  className="dlm-btn dlm-btn--ghost"
                  onClick={onClearUserCases}
                >
                  Clear Cases
                </button>
              )}
            </div>
          </div>

          {activeCases.length === 0 ? (
            <EmptyState
              compact
              title="No active survey cases tracked"
              message="Add a local preparation case using the form or load the synthetic non-PII training cases to explore stage tracking."
              actionLabel="Load Synthetic Samples"
              onAction={onLoadSampleCases}
              provenanceNote="Local cases are unverified drafts stored only in this browser."
            />
          ) : (
            <>
              <div className="dlm-field">
                <label htmlFor="dlm-active-case-select">Active Tracked Case</label>
                <select
                  id="dlm-active-case-select"
                  value={selectedCase?.id || ''}
                  onChange={(e) => onSelectCase(e.target.value)}
                >
                  {activeCases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortLabel} ({c.recordOrigin === 'synthetic_sample' ? 'Synthetic' : 'Draft'})
                    </option>
                  ))}
                </select>
              </div>

              {selectedCase && (
                <div className="dlm-subcard">
                  <div className="dlm-split-head">
                    <h4>{selectedCase.shortLabel}</h4>
                    <span
                      className={`dlm-badge ${
                        selectedCase.recordOrigin === 'synthetic_sample'
                          ? 'dlm-badge--stale'
                          : 'dlm-badge--neutral'
                      }`}
                    >
                      {selectedCase.recordOrigin === 'synthetic_sample'
                        ? '[SYNTHETIC SAMPLE]'
                        : '[LOCAL DRAFT — UNVERIFIED]'}
                    </span>
                  </div>
                  <p className="dlm-muted">
                    <strong>District / Area:</strong> {selectedCase.districtAreaHint} |{' '}
                    <strong>Masked Ref:</strong> {selectedCase.maskedReference}
                  </p>
                  <p className="dlm-muted">
                    <strong>Applied:</strong> {selectedCase.appliedDate || 'Not recorded'} |{' '}
                    <strong>Next Follow-up:</strong> {selectedCase.nextActionDate || 'Not recorded'}
                  </p>
                  {selectedCase.notes && <p>{selectedCase.notes}</p>}

                  <h5>Case Chronology ({selectedCase.chronology?.length || 0})</h5>
                  {selectedCase.chronology?.length ? (
                    <ul className="dlm-chronology-list">
                      {selectedCase.chronology.map((ev) => (
                        <li key={ev.id}>
                          <strong>{ev.date}</strong> ·{' '}
                          <span>{CHRONOLOGY_LABELS[ev.category] || ev.category}</span>: {ev.summary}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="dlm-muted">No milestones recorded for this case yet.</p>
                  )}

                  <form onSubmit={handleMilestoneSubmit} className="dlm-section-gap-sm" noValidate>
                    <h5>Add Chronology Milestone</h5>
                    {msErrors.length > 0 && (
                      <div className="dlm-banner dlm-banner--error" role="alert">
                        <ul>
                          {msErrors.map((err) => (
                            <li key={err}>{err}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="dlm-form-grid">
                      <div className="dlm-field">
                        <label htmlFor="dlm-ms-date">Milestone Date (YYYY-MM-DD)</label>
                        <input
                          id="dlm-ms-date"
                          type="text"
                          value={msDate}
                          onChange={(e) => setMsDate(e.target.value)}
                          placeholder="2026-12-20"
                        />
                      </div>
                      <div className="dlm-field">
                        <label htmlFor="dlm-ms-cat">Category</label>
                        <select
                          id="dlm-ms-cat"
                          value={msCategory}
                          onChange={(e) => setMsCategory(e.target.value)}
                        >
                          {CHRONOLOGY_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {CHRONOLOGY_LABELS[cat]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="dlm-field">
                      <label htmlFor="dlm-ms-summary">Factual Milestone Note</label>
                      <input
                        id="dlm-ms-summary"
                        type="text"
                        maxLength={180}
                        value={msSummary}
                        onChange={(e) => setMsSummary(e.target.value)}
                        placeholder="e.g., Received survey measurement Panchnama copy"
                      />
                    </div>
                    <div className="dlm-card-actions">
                      <button type="submit" className="dlm-btn dlm-btn--secondary">
                        Add Milestone
                      </button>
                      <button
                        type="button"
                        className="dlm-btn dlm-btn--ghost"
                        onClick={() => onRemoveCase(selectedCase.id)}
                      >
                        Remove Case
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export function ObjectionAndEscalationPanel({
  workflow,
  checkedEvidenceIds,
  onToggleEvidenceCheck,
  selectedCase,
  allCases,
  referenceDate,
}) {
  const [exportStatus, setExportStatus] = useState('');

  const exportTargetCase = selectedCase || {
    id: 'preview-draft',
    shortLabel: `${workflow.state.name} — ${workflow.discrepancy.title}`,
    stateId: workflow.state.id,
    localityTier: workflow.locality.id,
    departmentTrack: workflow.department.id,
    discrepancyType: workflow.discrepancy.id,
    surveyStage: 'intake_certified_copies',
    districtAreaHint: workflow.locality.label,
    maskedReference: 'Not recorded',
    appliedDate: '',
    nextActionDate: '',
    completedCheckIds: checkedEvidenceIds,
    notes: '',
    chronology: [],
    noPersonalDataConfirmed: true,
    recordOrigin: 'local_unverified_draft',
  };

  function handleExportJson() {
    const json = exportCasePackageAsJson({
      caseRecord: exportTargetCase,
      workflow,
      referenceDate,
    });
    triggerDownload(
      'land-boundary-mismatch-summary.json',
      json,
      'application/json;charset=utf-8'
    );
    setExportStatus('Exported masked JSON preparation bundle.');
  }

  function handleExportCsv() {
    const rows = allCases.length > 0 ? allCases : [exportTargetCase];
    const csv = exportCasesAsCsv(rows);
    triggerDownload('land-boundary-cases.csv', csv, 'text/csv;charset=utf-8');
    setExportStatus('Exported formula-safe masked CSV case list.');
  }

  function handleExportText() {
    const text = exportCaseAsPlainText({ caseRecord: exportTargetCase, workflow });
    triggerDownload('land-boundary-office-note.txt', text, 'text/plain;charset=utf-8');
    setExportStatus('Exported plain-text office preparation summary.');
  }

  return (
    <section aria-labelledby="panel-escalation-heading" className="dlm-panel">
      <div className="dlm-panel-head">
        <h2 id="panel-escalation-heading">
          3. Objection Evidence Packet &amp; Revenue-Office Escalation
        </h2>
        <p>
          Prepare factual, non-accusatory objection records and follow the administrative revenue
          escalation ladder. Disputed ownership or title claims require competent statutory or
          civil forums outside this tracker.
        </p>
      </div>

      <div className="dlm-card">
        <h3>Objection &amp; Inspection Evidence Checklist</h3>
        <ul className="dlm-checklist">
          {OBJECTION_EVIDENCE_ITEMS.map((item) => (
            <li key={item.id} className="dlm-check-item">
              <label className="dlm-check-label">
                <input
                  type="checkbox"
                  checked={checkedEvidenceIds.includes(item.id)}
                  onChange={() => onToggleEvidenceCheck(item.id)}
                />
                <span>
                  <strong>{item.label}</strong>
                  <br />
                  <small className="dlm-muted">{item.purpose}</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div className="dlm-card dlm-section-gap">
        <h3>Revenue-Office Escalation Ladder ({workflow.state.name})</h3>
        <p className="dlm-muted">
          <strong>State escalation path:</strong> {workflow.state.departments.escalation}
        </p>
        <ol className="dlm-stage-list">
          {workflow.escalationLadder.map((tier) => (
            <li key={tier.level} className="dlm-stage-card">
              <h4>
                Level {tier.level}: {tier.role}
              </h4>
              <p>
                <strong>When to approach:</strong> {tier.whenToApproach}
              </p>
              <p>
                <strong>Documents to carry:</strong> {tier.documentsNeeded}
              </p>
              <p className="dlm-caveat">
                <strong>Scope safeguard:</strong> {tier.caveat}
              </p>
            </li>
          ))}
        </ol>
      </div>

      <div className="dlm-card dlm-section-gap">
        <h3>Privacy-Safe Preparation Export &amp; Print Summary</h3>
        <p className="dlm-muted">
          Exports mask parcel/inward reference IDs, strip sensitive personal data, omit credentials,
          and stamp unverified / synthetic classifications alongside official source dates.
        </p>
        <div className="dlm-card-actions">
          <button type="button" className="dlm-btn dlm-btn--primary" onClick={handleExportText}>
            Download Office Note (.txt)
          </button>
          <button
            type="button"
            className="dlm-btn dlm-btn--secondary"
            onClick={handleExportJson}
          >
            Download JSON Bundle
          </button>
          <button type="button" className="dlm-btn dlm-btn--secondary" onClick={handleExportCsv}>
            Download CSV List
          </button>
          <button
            type="button"
            className="dlm-btn dlm-btn--ghost"
            onClick={() => typeof window !== 'undefined' && window.print?.()}
          >
            Print Summary
          </button>
        </div>
        {exportStatus && (
          <p className="dlm-banner dlm-banner--success" role="status" aria-live="polite">
            {exportStatus}
          </p>
        )}
      </div>
    </section>
  );
}

export function OfficialSourcesAuditPanel({ referenceDate, isOffline }) {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');

  const summary = useMemo(() => summarizeSourcesHealth(referenceDate), [referenceDate]);
  const filteredSources = useMemo(
    () =>
      getEnrichedSources({
        referenceDate,
        query,
        tier,
        stateId: stateFilter,
        statusFilter,
      }),
    [referenceDate, query, tier, stateFilter, statusFilter]
  );

  function resetFilters() {
    setQuery('');
    setTier('all');
    setStatusFilter('all');
    setStateFilter('all');
  }

  return (
    <section aria-labelledby="panel-sources-heading" className="dlm-panel">
      <div className="dlm-panel-head">
        <h2 id="panel-sources-heading">
          4. Official Sources, Jurisdictions &amp; Freshness Audit
        </h2>
        <p>
          Every rule, portal link, and state reference is dated against verification reference{' '}
          <strong>{referenceDate}</strong>. Stale (&gt;180 days), conflicting, incomplete, or
          unavailable portals are surfaced visibly with offline counter fallbacks.
        </p>
      </div>

      <div className="dlm-summary-strip" role="region" aria-label="Source freshness summary">
        <span className="dlm-badge dlm-badge--neutral">Total: {summary.total}</span>
        <span className="dlm-badge dlm-badge--verified">[VERIFIED] {summary.verified}</span>
        <span className="dlm-badge dlm-badge--stale">[STALE] {summary.stale}</span>
        <span className="dlm-badge dlm-badge--conflicting">
          [CONFLICT] {summary.conflicting}
        </span>
        <span className="dlm-badge dlm-badge--unavailable">
          [UNAVAIL] {summary.unavailable}
        </span>
        <span className="dlm-badge dlm-badge--incomplete">
          [MISSING-DATE] {summary.incomplete}
        </span>
      </div>

      <div className="dlm-card dlm-section-gap-sm">
        <div className="dlm-form-grid">
          <div className="dlm-field">
            <label htmlFor="dlm-source-search">Search authority, state, or portal</label>
            <input
              id="dlm-source-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Mahabhunakasha, Odisha, FMB, Bhoomi"
            />
          </div>

          <div className="dlm-field">
            <label htmlFor="dlm-source-state">Filter by State / UT</label>
            <select
              id="dlm-source-state"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
            >
              <option value="all">All States &amp; National Portals</option>
              {Object.values(STATE_PROFILES).map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="dlm-field">
            <label htmlFor="dlm-source-tier">Governance Tier</label>
            <select
              id="dlm-source-tier"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
            >
              <option value="all">{SOURCE_TIER_LABELS.all}</option>
              {SOURCE_TIERS.map((t) => (
                <option key={t} value={t}>
                  {SOURCE_TIER_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div className="dlm-field">
            <label htmlFor="dlm-source-status">Freshness Status</label>
            <select
              id="dlm-source-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">{SOURCE_STATUS_LABELS.all}</option>
              {SOURCE_DATA_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {SOURCE_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filteredSources.length === 0 ? (
        <EmptyState
          title="No matching official source records"
          message="No portal or statutory source matched your current search and filter combination."
          actionLabel="Reset filters"
          onAction={resetFilters}
          provenanceNote="Try resetting filters or check DoLR DILRMP / IGOD Districts for unlisted jurisdictions."
        />
      ) : (
        <div className="dlm-grid-2 dlm-section-gap-sm">
          {filteredSources.map((src) => (
            <SourceLinkCard key={src.id} source={src} isOffline={isOffline} />
          ))}
        </div>
      )}
    </section>
  );
}
