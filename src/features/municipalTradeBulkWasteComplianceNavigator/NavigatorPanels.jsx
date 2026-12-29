import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CORRECTION_ISSUE_TYPES,
  DATA_QUALITY_STATUSES,
  GENERATOR_CATEGORIES,
  GOVERNANCE_TIER_LABELS,
  GOVERNANCE_TIERS,
  INSPECTION_OUTCOMES,
  NATIONAL_ANNUAL_RETURN_DEADLINE,
  NATIONAL_BWG_THRESHOLDS,
  WASTE_STREAMS,
  isIsoDate,
} from './schema.js';
import {
  CATALOG_METADATA,
  CITY_PROFILES,
  ESCALATION_LADDER,
  NATIONAL_VS_LOCAL_COMPARISONS,
} from './catalog.js';
import {
  buildSegregationCsv,
  filterOfficialSources,
  getSourceById,
  summarizeSegregationRecords,
} from './engine.js';
import {
  detectSensitiveData,
  redactNavigatorText,
  sanitizeExternalPortalUrl,
  validateMaskedFacilityRef,
} from './privacy.js';

export function FreshnessBadge({ freshness }) {
  if (!freshness) return null;
  return (
    <span className={`mtwbwg-badge mtwbwg-badge--${freshness.status}`}>
      {freshness.label}
    </span>
  );
}

function SourceLink({ url, label }) {
  const safe = sanitizeExternalPortalUrl(url);
  if (!safe) {
    return <span className="mtwbwg-muted">Official URL unavailable in catalog</span>;
  }
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className="mtwbwg-link"
    >
      {label || safe}
    </a>
  );
}

export function CityRoutingPanel({
  routingPlan,
  cityId,
  onCityChange,
  categoryId,
  onCategoryChange,
  wasteKgPerDay,
  onWasteChange,
  floorAreaSqm,
  onAreaChange,
  waterLitersPerDay,
  onWaterChange,
  onResetFilters,
  onOpenChecklist,
  onOpenRegister,
  isOffline,
}) {
  const { city, category, applicability, sources, followUpSteps } = routingPlan;
  const { errors } = applicability;

  return (
    <div>
      <div className="mtwbwg-card">
        <h2>Select your city &amp; generator profile</h2>
        <p className="mtwbwg-muted">
          Choose your municipality and premises type, then optionally enter facility metrics to
          compare against national Bulk Waste Generator (BWG) thresholds under SWM Rules, 2026.
        </p>

        <div className="mtwbwg-grid-2" style={{ marginTop: '0.75rem' }}>
          <div className="mtwbwg-field">
            <label htmlFor="mtwbwg-city" className="mtwbwg-label">
              City / Urban Local Body (ULB)
            </label>
            <select
              id="mtwbwg-city"
              className="mtwbwg-select"
              value={cityId}
              onChange={(e) => onCityChange(e.target.value)}
            >
              {CITY_PROFILES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} — {item.state}
                </option>
              ))}
            </select>
          </div>

          <div className="mtwbwg-field">
            <label htmlFor="mtwbwg-category" className="mtwbwg-label">
              Premises / trade waste category
            </label>
            <select
              id="mtwbwg-category"
              className="mtwbwg-select"
              value={categoryId}
              onChange={(e) => onCategoryChange(e.target.value)}
            >
              {GENERATOR_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <h3 style={{ marginTop: '1.1rem' }}>Optional national BWG threshold self-check</h3>
        <p className="mtwbwg-muted">
          Meeting <strong>any one</strong> criterion triggers national BWG classification: ≥{' '}
          {NATIONAL_BWG_THRESHOLDS.wasteKgPerDay} kg/day waste, ≥{' '}
          {NATIONAL_BWG_THRESHOLDS.floorAreaSqm.toLocaleString('en-IN')} m² floor area, or ≥{' '}
          {NATIONAL_BWG_THRESHOLDS.waterLitersPerDay.toLocaleString('en-IN')} L/day water use.
        </p>

        <div className="mtwbwg-grid-3" style={{ marginTop: '0.6rem' }}>
          <div className="mtwbwg-field">
            <label htmlFor="mtwbwg-waste-kg" className="mtwbwg-label">
              Daily solid waste (kg/day)
            </label>
            <input
              id="mtwbwg-waste-kg"
              type="text"
              inputMode="decimal"
              className="mtwbwg-input"
              placeholder="e.g. 120"
              value={wasteKgPerDay}
              aria-invalid={Boolean(errors.wasteKgPerDay)}
              aria-describedby={errors.wasteKgPerDay ? 'mtwbwg-err-waste' : undefined}
              onChange={(e) => onWasteChange(e.target.value)}
            />
            {errors.wasteKgPerDay && (
              <span id="mtwbwg-err-waste" className="mtwbwg-field-error" role="alert">
                {errors.wasteKgPerDay}
              </span>
            )}
          </div>

          <div className="mtwbwg-field">
            <label htmlFor="mtwbwg-floor-area" className="mtwbwg-label">
              Floor / built-up area (m²)
            </label>
            <input
              id="mtwbwg-floor-area"
              type="text"
              inputMode="decimal"
              className="mtwbwg-input"
              placeholder="e.g. 22000"
              value={floorAreaSqm}
              aria-invalid={Boolean(errors.floorAreaSqm)}
              aria-describedby={errors.floorAreaSqm ? 'mtwbwg-err-area' : undefined}
              onChange={(e) => onAreaChange(e.target.value)}
            />
            {errors.floorAreaSqm && (
              <span id="mtwbwg-err-area" className="mtwbwg-field-error" role="alert">
                {errors.floorAreaSqm}
              </span>
            )}
          </div>

          <div className="mtwbwg-field">
            <label htmlFor="mtwbwg-water-l" className="mtwbwg-label">
              Water consumption (L/day)
            </label>
            <input
              id="mtwbwg-water-l"
              type="text"
              inputMode="decimal"
              className="mtwbwg-input"
              placeholder="e.g. 45000"
              value={waterLitersPerDay}
              aria-invalid={Boolean(errors.waterLitersPerDay)}
              aria-describedby={errors.waterLitersPerDay ? 'mtwbwg-err-water' : undefined}
              onChange={(e) => onWaterChange(e.target.value)}
            />
            {errors.waterLitersPerDay && (
              <span id="mtwbwg-err-water" className="mtwbwg-field-error" role="alert">
                {errors.waterLitersPerDay}
              </span>
            )}
          </div>
        </div>

        <div className="mtwbwg-actions">
          <button type="button" className="mtwbwg-btn" onClick={onResetFilters}>
            Reset city &amp; inputs
          </button>
          <button type="button" className="mtwbwg-btn mtwbwg-btn--primary" onClick={onOpenChecklist}>
            Open segregation &amp; evidence checklist
          </button>
          <button type="button" className="mtwbwg-btn" onClick={onOpenRegister}>
            Open local segregation log
          </button>
        </div>
      </div>

      {/* Applicability Result */}
      <div
        className={`mtwbwg-alert ${
          applicability.status === 'invalid'
            ? 'mtwbwg-alert--danger'
            : applicability.status === 'meets_national_bwg'
              ? 'mtwbwg-alert--warning'
              : applicability.status === 'below_national_threshold'
                ? 'mtwbwg-alert--success'
                : 'mtwbwg-alert--info'
        }`}
        role="status"
        aria-live="polite"
      >
        <strong>{applicability.headline}</strong>
        <p>{applicability.explanation}</p>
        {applicability.cityCaveat && !city.conflictAlert && (
          <p>
            <strong>Local caveat:</strong> {applicability.cityCaveat}
          </p>
        )}
      </div>

      {category.crossStreamAlert && (
        <div className="mtwbwg-alert mtwbwg-alert--warning" role="note">
          <strong>Category cross-stream alert ({category.label}):</strong>
          <p>{category.crossStreamAlert}</p>
        </div>
      )}

      {city.conflictAlert && (
        <div className="mtwbwg-alert mtwbwg-alert--danger" role="note">
          <strong>Jurisdiction / data-freshness alert ({city.name}):</strong>
          <p>{city.conflictAlert}</p>
        </div>
      )}

      {/* Point-of-Use Provenance Summary */}
      <div className="mtwbwg-card">
        <h2>Point-of-Use Provenance — {city.name} ({city.state})</h2>
        <p className="mtwbwg-muted">
          Point-in-time reference metadata only. Not live registration, fee, or inspection status.
          Annual national return deadline: <strong>{NATIONAL_ANNUAL_RETURN_DEADLINE}</strong>.
        </p>
        <div className="mtwbwg-grid-2" style={{ marginTop: '0.75rem' }}>
          <div className="mtwbwg-list-item">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
              <strong>Municipal / ULB Source</strong>
              <FreshnessBadge freshness={sources.local.freshness} />
            </div>
            <p className="mtwbwg-muted">{city.ulbName}</p>
            <p className="mtwbwg-muted">
              Rule version: <code>{sources.local.ruleVersion}</code> · Last verified:{' '}
              <strong>{sources.local.lastVerifiedDate || 'Unverified / unavailable'}</strong>
            </p>
            <p style={{ margin: '0.35rem 0 0' }}>
              {sources.local.sourceUrl ? (
                <SourceLink url={sources.local.sourceUrl} label={isOffline ? `${sources.local.sourceUrl} (offline)` : sources.local.sourceUrl} />
              ) : (
                <span className="mtwbwg-muted">{sources.local.unavailableReason}</span>
              )}
            </p>
          </div>

          <div className="mtwbwg-list-item">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
              <strong>National Portal &amp; State Oversight</strong>
              <FreshnessBadge freshness={sources.spcb.freshness} />
            </div>
            <p className="mtwbwg-muted">{sources.spcb.authority}</p>
            <p className="mtwbwg-muted">
              Portal mode: <strong>{city.portalMode}</strong> · Last verified:{' '}
              <strong>{sources.spcb.lastVerifiedDate || 'Unverified'}</strong>
            </p>
            <p style={{ margin: '0.35rem 0 0', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <SourceLink url={sources.cpcbPortal.sourceUrl} label="CPCB SWM Portal (swmp.cpcb.gov.in)" />
              <SourceLink url={sources.spcb.sourceUrl} label={`${sources.spcb.authority}`} />
            </p>
          </div>
        </div>
      </div>

      {/* Follow-up steps */}
      <div className="mtwbwg-card">
        <h2>Recommended follow-up steps</h2>
        <ol className="mtwbwg-list">
          {followUpSteps.map((step, idx) => (
            <li key={step.id} className="mtwbwg-list-item">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                <strong>
                  {idx + 1}. {step.title}
                </strong>
                <span className={`mtwbwg-badge mtwbwg-badge--${step.status}`}>
                  {step.status}
                </span>
              </div>
              <p className="mtwbwg-muted" style={{ margin: '0.35rem 0' }}>
                {step.detail}
              </p>
              <div className="mtwbwg-muted">
                Authority: <strong>{step.authority}</strong>
                {step.url && (
                  <>
                    {' · '}
                    <SourceLink url={step.url} label="Official portal" />
                  </>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function RulesComparisonPanel({ routingPlan }) {
  const { city } = routingPlan;
  return (
    <div>
      <div className="mtwbwg-card">
        <h2>National SWM Rules, 2026 vs. Legacy 2016 &amp; Local By-Laws</h2>
        <p className="mtwbwg-muted">
          {CATALOG_METADATA.nationalFramework}. Municipalities enact local bye-laws under state
          municipal acts; conflicts arise where local notices still cite older two-bin or 2016-era rules.
        </p>

        <div className="mtwbwg-table-wrap" style={{ marginTop: '0.75rem' }}>
          <table className="mtwbwg-table">
            <thead>
              <tr>
                <th scope="col">Topic</th>
                <th scope="col">Legacy SWM Rules, 2016</th>
                <th scope="col">National SWM Rules, 2026</th>
                <th scope="col">Local Municipal Distinction</th>
                <th scope="col">Official Source</th>
              </tr>
            </thead>
            <tbody>
              {NATIONAL_VS_LOCAL_COMPARISONS.map((row) => {
                const src = getSourceById(row.sourceId);
                return (
                  <tr key={row.id}>
                    <th scope="row">{row.topic}</th>
                    <td>{row.legacy2016}</td>
                    <td>{row.national2026}</td>
                    <td>{row.localDifference}</td>
                    <td>
                      {src && (
                        <>
                          <SourceLink url={src.sourceUrl} label={src.authority} />
                          <div className="mtwbwg-muted">Verified: {src.lastVerifiedDate || 'Unverified'}</div>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mtwbwg-card">
        <h2>Fee, penalty &amp; inspection notes for {city.name}</h2>
        <div className="mtwbwg-grid-2">
          <div className="mtwbwg-list-item">
            <h3>Fees, User Charges &amp; Environmental Compensation</h3>
            <p className="mtwbwg-muted">{city.feeAndPenaltyNote}</p>
          </div>
          <div className="mtwbwg-list-item">
            <h3>Municipal Inspection Focus</h3>
            <p className="mtwbwg-muted">{city.inspectionNote}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SegregationEvidencePanel({
  routingPlan,
  checkedEvidenceIds,
  onToggleEvidence,
  onClearEvidence,
}) {
  const { evidenceChecklist } = routingPlan;
  const completedCount = evidenceChecklist.filter((i) => checkedEvidenceIds.includes(i.id)).length;
  const pct = Math.round((completedCount / Math.max(evidenceChecklist.length, 1)) * 100);

  return (
    <div>
      <div className="mtwbwg-card">
        <h2>Mandatory Four-Stream Source Segregation</h2>
        <p className="mtwbwg-muted">
          SWM Rules, 2026 require separation into four distinct streams at source. Keep collection
          and recycler handover records by stream.
        </p>
        <div className="mtwbwg-grid-4" style={{ marginTop: '0.75rem' }}>
          {WASTE_STREAMS.map((stream) => (
            <div key={stream.id} className={`mtwbwg-list-item mtwbwg-stream mtwbwg-stream--${stream.colorToken}`}>
              <h3>{stream.label}</h3>
              <p className="mtwbwg-muted">
                <strong>Examples:</strong> {stream.examples}
              </p>
              <p className="mtwbwg-muted" style={{ marginTop: '0.35rem' }}>
                <strong>Handling:</strong> {stream.handling}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="mtwbwg-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h2 style={{ marginBottom: '0.2rem' }}>Evidence &amp; Inspection Readiness Checklist</h2>
            <p className="mtwbwg-muted">
              {completedCount} of {evidenceChecklist.length} items checked locally ({pct}%) — saved only in your browser.
            </p>
          </div>
          <button type="button" className="mtwbwg-btn" onClick={onClearEvidence}>
            Clear checklist
          </button>
        </div>

        <div
          className="mtwbwg-progress"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Evidence checklist progress"
        >
          <div className="mtwbwg-progress__fill" style={{ width: `${pct}%` }} />
        </div>

        <ul className="mtwbwg-list" style={{ marginTop: '0.85rem' }}>
          {evidenceChecklist.map((item) => {
            const checked = checkedEvidenceIds.includes(item.id);
            return (
              <li key={item.id} className="mtwbwg-list-item">
                <label className="mtwbwg-check-row">
                  <input
                    type="checkbox"
                    className="mtwbwg-checkbox"
                    checked={checked}
                    onChange={() => onToggleEvidence(item.id)}
                  />
                  <span>
                    <strong>[{item.stage}]</strong> {item.label}
                    <span className="mtwbwg-muted" style={{ display: 'block', marginTop: '0.2rem' }}>
                      {item.mandatoryNote} · Source:{' '}
                      <SourceLink url={item.sourceUrl} label={item.sourceTitle} /> (verified:{' '}
                      {item.lastVerifiedDate || 'unverified'})
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export function LocalRegisterPanel({
  records,
  storageMode,
  defaultCityId,
  defaultCategoryId,
  referenceDate,
  onAddRecord,
  onUpdateStatus,
  onDeleteRecord,
  onLoadSamples,
  onClearAll,
}) {
  const [maskedFacilityRef, setMaskedFacilityRef] = useState('');
  const [cityId, setCityId] = useState(defaultCityId);
  const [categoryId, setCategoryId] = useState(defaultCategoryId);
  const [logDate, setLogDate] = useState(referenceDate);
  const [streamId, setStreamId] = useState('wet');
  const [quantityKg, setQuantityKg] = useState('');
  const [collectorRef, setCollectorRef] = useState('');
  const [inspectionStatus, setInspectionStatus] = useState('self_check_pending');
  const [notes, setNotes] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');
  const [csvPreview, setCsvPreview] = useState('');

  const summary = useMemo(() => summarizeSegregationRecords(records), [records]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {};

    const refCheck = validateMaskedFacilityRef(maskedFacilityRef);
    if (!refCheck.valid) errs.maskedFacilityRef = refCheck.error;

    if (!isIsoDate(logDate)) errs.logDate = 'Enter a valid date in YYYY-MM-DD format.';

    const qtyNum = Number(quantityKg);
    if (quantityKg.trim() === '' || !Number.isFinite(qtyNum) || qtyNum < 0 || qtyNum > 100000) {
      errs.quantityKg = 'Enter a weight between 0 and 100,000 kg.';
    }

    const collectorSensitivity = detectSensitiveData(collectorRef);
    if (collectorSensitivity.hasSensitive) {
      errs.collectorRef = `Remove sensitive details (${collectorSensitivity.categories.join(', ')}) from collector note.`;
    }

    const notesSensitivity = detectSensitiveData(notes);
    if (notesSensitivity.hasSensitive) {
      errs.notes = `Remove sensitive details (${notesSensitivity.categories.join(', ')}) from notes.`;
    }

    setFormErrors(errs);
    if (Object.keys(errs).length > 0) {
      setStatusMessage('Please fix the highlighted fields before saving.');
      return;
    }

    const newRecord = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      maskedFacilityRef: refCheck.value,
      cityId,
      categoryId,
      logDate,
      streamId,
      quantityKg: Math.round(qtyNum * 100) / 100,
      collectorRef: redactNavigatorText(collectorRef).slice(0, 60),
      inspectionStatus,
      notes: redactNavigatorText(notes).slice(0, 240),
      provenance: 'user_entered',
      officiallyConfirmed: false,
    };

    onAddRecord(newRecord);
    setMaskedFacilityRef('');
    setQuantityKg('');
    setCollectorRef('');
    setNotes('');
    setFormErrors({});
    setStatusMessage(`Saved ${newRecord.maskedFacilityRef} locally (not submitted to any government portal).`);
  };

  const handleExportPreview = () => {
    setCsvPreview(buildSegregationCsv(records));
    setStatusMessage('Generated formula-safe CSV preview below.');
  };

  return (
    <div>
      <div className="mtwbwg-card">
        <h2>Local Segregation &amp; Inspection Log</h2>
        <p className="mtwbwg-muted">
          Storage mode: <strong>{storageMode}</strong> (local browser only — zero server submission,
          zero file uploads). Use masked site codes only.
        </p>

        <div className="mtwbwg-kpi-grid" style={{ marginTop: '0.75rem' }}>
          <div className="mtwbwg-kpi">
            <span className="mtwbwg-kpi__value">{summary.recordCount}</span>
            <span className="mtwbwg-kpi__label">Total logged entries</span>
          </div>
          <div className="mtwbwg-kpi">
            <span className="mtwbwg-kpi__value">{summary.totalKg} kg</span>
            <span className="mtwbwg-kpi__label">Logged quantity</span>
          </div>
          <div className="mtwbwg-kpi">
            <span className="mtwbwg-kpi__value">{summary.openNotices}</span>
            <span className="mtwbwg-kpi__label">Open notices tracked</span>
          </div>
          <div className="mtwbwg-kpi">
            <span className="mtwbwg-kpi__value">{summary.sampleCount}</span>
            <span className="mtwbwg-kpi__label">Illustrative sample rows</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="mtwbwg-grid-3">
            <div className="mtwbwg-field">
              <label htmlFor="mtwbwg-ref" className="mtwbwg-label">
                Masked facility label *
              </label>
              <input
                id="mtwbwg-ref"
                type="text"
                className="mtwbwg-input"
                placeholder="e.g. RWA-NORTH-01"
                value={maskedFacilityRef}
                aria-invalid={Boolean(formErrors.maskedFacilityRef)}
                aria-describedby={formErrors.maskedFacilityRef ? 'mtwbwg-err-ref' : undefined}
                onChange={(e) => setMaskedFacilityRef(e.target.value)}
              />
              {formErrors.maskedFacilityRef && (
                <span id="mtwbwg-err-ref" className="mtwbwg-field-error" role="alert">
                  {formErrors.maskedFacilityRef}
                </span>
              )}
            </div>

            <div className="mtwbwg-field">
              <label htmlFor="mtwbwg-log-city" className="mtwbwg-label">
                City
              </label>
              <select
                id="mtwbwg-log-city"
                className="mtwbwg-select"
                value={cityId}
                onChange={(e) => setCityId(e.target.value)}
              >
                {CITY_PROFILES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mtwbwg-field">
              <label htmlFor="mtwbwg-log-category" className="mtwbwg-label">
                Category
              </label>
              <select
                id="mtwbwg-log-category"
                className="mtwbwg-select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {GENERATOR_CATEGORIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="mtwbwg-field">
              <label htmlFor="mtwbwg-log-date" className="mtwbwg-label">
                Log date (YYYY-MM-DD) *
              </label>
              <input
                id="mtwbwg-log-date"
                type="date"
                className="mtwbwg-input"
                value={logDate}
                aria-invalid={Boolean(formErrors.logDate)}
                aria-describedby={formErrors.logDate ? 'mtwbwg-err-date' : undefined}
                onChange={(e) => setLogDate(e.target.value)}
              />
              {formErrors.logDate && (
                <span id="mtwbwg-err-date" className="mtwbwg-field-error" role="alert">
                  {formErrors.logDate}
                </span>
              )}
            </div>

            <div className="mtwbwg-field">
              <label htmlFor="mtwbwg-stream" className="mtwbwg-label">
                Waste stream
              </label>
              <select
                id="mtwbwg-stream"
                className="mtwbwg-select"
                value={streamId}
                onChange={(e) => setStreamId(e.target.value)}
              >
                {WASTE_STREAMS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="mtwbwg-field">
              <label htmlFor="mtwbwg-qty" className="mtwbwg-label">
                Quantity (kg) *
              </label>
              <input
                id="mtwbwg-qty"
                type="text"
                inputMode="decimal"
                className="mtwbwg-input"
                placeholder="e.g. 45"
                value={quantityKg}
                aria-invalid={Boolean(formErrors.quantityKg)}
                aria-describedby={formErrors.quantityKg ? 'mtwbwg-err-qty' : undefined}
                onChange={(e) => setQuantityKg(e.target.value)}
              />
              {formErrors.quantityKg && (
                <span id="mtwbwg-err-qty" className="mtwbwg-field-error" role="alert">
                  {formErrors.quantityKg}
                </span>
              )}
            </div>

            <div className="mtwbwg-field">
              <label htmlFor="mtwbwg-collector" className="mtwbwg-label">
                Authorised collector / processor note
              </label>
              <input
                id="mtwbwg-collector"
                type="text"
                className="mtwbwg-input"
                placeholder="e.g. On-site composter / ULB MRF"
                value={collectorRef}
                aria-invalid={Boolean(formErrors.collectorRef)}
                onChange={(e) => setCollectorRef(e.target.value)}
              />
              {formErrors.collectorRef && (
                <span className="mtwbwg-field-error" role="alert">
                  {formErrors.collectorRef}
                </span>
              )}
            </div>

            <div className="mtwbwg-field">
              <label htmlFor="mtwbwg-inspection" className="mtwbwg-label">
                Inspection status (self-tracked)
              </label>
              <select
                id="mtwbwg-inspection"
                className="mtwbwg-select"
                value={inspectionStatus}
                onChange={(e) => setInspectionStatus(e.target.value)}
              >
                {INSPECTION_OUTCOMES.map((item) => (
                  <option key={item} value={item}>
                    {item.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mtwbwg-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="mtwbwg-notes" className="mtwbwg-label">
              Notes (no names, phone numbers, GSTIN, or licence/notice numbers)
            </label>
            <textarea
              id="mtwbwg-notes"
              rows={2}
              className="mtwbwg-textarea"
              value={notes}
              aria-invalid={Boolean(formErrors.notes)}
              onChange={(e) => setNotes(e.target.value)}
            />
            {formErrors.notes && (
              <span className="mtwbwg-field-error" role="alert">
                {formErrors.notes}
              </span>
            )}
          </div>

          <div className="mtwbwg-actions">
            <button type="submit" className="mtwbwg-btn mtwbwg-btn--primary">
              Save entry locally
            </button>
            <button type="button" className="mtwbwg-btn" onClick={onLoadSamples}>
              Load illustrative samples
            </button>
            {records.length > 0 && (
              <>
                <button type="button" className="mtwbwg-btn" onClick={handleExportPreview}>
                  Preview CSV export
                </button>
                <button type="button" className="mtwbwg-btn mtwbwg-btn--danger" onClick={onClearAll}>
                  Clear all local data
                </button>
              </>
            )}
          </div>
        </form>

        {statusMessage && (
          <div className="mtwbwg-alert mtwbwg-alert--info" role="status" aria-live="polite" style={{ marginTop: '0.85rem' }}>
            {statusMessage}
          </div>
        )}

        {csvPreview && (
          <div style={{ marginTop: '0.85rem' }}>
            <label htmlFor="mtwbwg-csv-out" className="mtwbwg-label">
              Formula-safe CSV preview (read-only)
            </label>
            <textarea
              id="mtwbwg-csv-out"
              className="mtwbwg-textarea"
              rows={4}
              readOnly
              value={csvPreview}
            />
          </div>
        )}
      </div>

      <div className="mtwbwg-card">
        <h3>Saved local entries</h3>
        {records.length === 0 ? (
          <EmptyState
            title="No segregation records yet"
            message="Add a masked facility entry above or load illustrative sample records to explore the workflow."
            actionLabel="Load illustrative samples"
            onAction={onLoadSamples}
            provenanceNote="All records stay strictly on this device and are never officially verified."
          />
        ) : (
          <div className="mtwbwg-table-wrap">
            <table className="mtwbwg-table">
              <thead>
                <tr>
                  <th scope="col">Site Ref</th>
                  <th scope="col">City / Date</th>
                  <th scope="col">Stream &amp; Weight</th>
                  <th scope="col">Inspection Status</th>
                  <th scope="col">Provenance</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((rec) => (
                  <tr key={rec.id}>
                    <td>
                      <strong>{rec.maskedFacilityRef}</strong>
                      {rec.collectorRef && (
                        <div className="mtwbwg-muted">{rec.collectorRef}</div>
                      )}
                    </td>
                    <td>
                      {rec.cityId}
                      <div className="mtwbwg-muted">{rec.logDate}</div>
                    </td>
                    <td>
                      {rec.streamId} — <strong>{rec.quantityKg} kg</strong>
                    </td>
                    <td>
                      <select
                        aria-label={`Inspection status for ${rec.maskedFacilityRef}`}
                        className="mtwbwg-select"
                        value={rec.inspectionStatus}
                        onChange={(e) => onUpdateStatus(rec.id, e.target.value)}
                      >
                        {INSPECTION_OUTCOMES.map((outcome) => (
                          <option key={outcome} value={outcome}>
                            {outcome.replaceAll('_', ' ')}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <span className="mtwbwg-badge mtwbwg-badge--incomplete">
                        {rec.provenance === 'illustrative_sample' ? 'Illustrative sample' : 'User entered'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="mtwbwg-btn mtwbwg-btn--danger"
                        onClick={() => onDeleteRecord(rec.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function SourcesAndEscalationPanel({ referenceDate, isOffline }) {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [status, setStatus] = useState('all');
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [note, setNote] = useState('');
  const [correctionMsg, setCorrectionMsg] = useState('');

  const filtered = useMemo(
    () => filterOfficialSources({ query, tier, status, referenceDate }),
    [query, tier, status, referenceDate],
  );

  const handleReset = () => {
    setQuery('');
    setTier('all');
    setStatus('all');
  };

  const handlePrepareNote = (e) => {
    e.preventDefault();
    const cleaned = redactNavigatorText(note);
    if (!cleaned) {
      setCorrectionMsg('Enter a short non-personal description of the outdated or conflicting source.');
      return;
    }
    setCorrectionMsg(
      `Draft review note prepared locally (not submitted online): [${issueType}] ${cleaned}`,
    );
    setNote('');
  };

  return (
    <div>
      <div className="mtwbwg-card">
        <h2>Official Sources Directory &amp; Freshness Audit</h2>
        <p className="mtwbwg-muted">
          Catalog rule version: <code>{CATALOG_METADATA.ruleVersion}</code> · Reference date:{' '}
          <strong>{referenceDate}</strong> · Recommended re-verification every{' '}
          {CATALOG_METADATA.updateCadenceDays} days.
        </p>

        <div className="mtwbwg-grid-3" style={{ marginTop: '0.75rem' }}>
          <div className="mtwbwg-field">
            <label htmlFor="mtwbwg-src-search" className="mtwbwg-label">
              Search city, authority, or portal
            </label>
            <input
              id="mtwbwg-src-search"
              type="search"
              className="mtwbwg-input"
              placeholder="e.g. Bengaluru, CPCB, stale"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="mtwbwg-field">
            <label htmlFor="mtwbwg-src-tier" className="mtwbwg-label">
              Governance tier
            </label>
            <select
              id="mtwbwg-src-tier"
              className="mtwbwg-select"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
            >
              <option value="all">All tiers</option>
              {GOVERNANCE_TIERS.map((t) => (
                <option key={t} value={t}>
                  {GOVERNANCE_TIER_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div className="mtwbwg-field">
            <label htmlFor="mtwbwg-src-status" className="mtwbwg-label">
              Data-quality status
            </label>
            <select
              id="mtwbwg-src-status"
              className="mtwbwg-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">All statuses</option>
              {DATA_QUALITY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ marginTop: '0.9rem' }}>
          {filtered.length === 0 ? (
            <EmptyState
              title="No matching official sources"
              message="Try clearing your search term or switching tier/status filters."
              actionLabel="Reset source filters"
              onAction={handleReset}
            />
          ) : (
            <ul className="mtwbwg-list">
              {filtered.map((src) => (
                <li key={src.id} className="mtwbwg-list-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong>{src.title}</strong>
                    <FreshnessBadge freshness={src.freshness} />
                  </div>
                  <p className="mtwbwg-muted" style={{ margin: '0.3rem 0' }}>
                    {src.summary}
                  </p>
                  <div className="mtwbwg-muted">
                    Jurisdiction: <strong>{src.jurisdiction}</strong> · Version:{' '}
                    <code>{src.ruleVersion}</code> · Verified:{' '}
                    <strong>{src.lastVerifiedDate || 'Unavailable'}</strong>
                  </div>
                  <div style={{ marginTop: '0.3rem' }}>
                    {src.safeUrl ? (
                      <SourceLink url={src.safeUrl} label={isOffline ? `${src.safeUrl} (offline)` : src.safeUrl} />
                    ) : (
                      <span className="mtwbwg-muted">{src.unavailableReason}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mtwbwg-card">
        <h2>Escalation Ladder for Disputes, Notices &amp; Unresolved Issues</h2>
        <ol className="mtwbwg-list">
          {ESCALATION_LADDER.map((step) => {
            const src = getSourceById(step.officialRefId);
            return (
              <li key={step.step} className="mtwbwg-list-item">
                <strong>
                  Step {step.step}: {step.level}
                </strong>
                <p className="mtwbwg-muted" style={{ margin: '0.3rem 0' }}>
                  <strong>When to use:</strong> {step.whenToUse}
                </p>
                <p className="mtwbwg-muted">
                  <strong>Prepare:</strong> {step.prepare}
                  {src && (
                    <>
                      {' · '}
                      <SourceLink url={src.sourceUrl} label={src.authority} />
                    </>
                  )}
                </p>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="mtwbwg-card">
        <h2>Flag an outdated, missing, or conflicting source (local draft)</h2>
        <form onSubmit={handlePrepareNote}>
          <div className="mtwbwg-grid-2">
            <div className="mtwbwg-field">
              <label htmlFor="mtwbwg-issue-type" className="mtwbwg-label">
                Issue type
              </label>
              <select
                id="mtwbwg-issue-type"
                className="mtwbwg-select"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              >
                {CORRECTION_ISSUE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="mtwbwg-field">
              <label htmlFor="mtwbwg-issue-note" className="mtwbwg-label">
                Public circular / URL note (no personal info)
              </label>
              <input
                id="mtwbwg-issue-note"
                type="text"
                className="mtwbwg-input"
                placeholder="e.g. Updated city fee circular published on..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>
          <div className="mtwbwg-actions">
            <button type="submit" className="mtwbwg-btn">
              Draft sanitized review note
            </button>
          </div>
        </form>
        {correctionMsg && (
          <div className="mtwbwg-alert mtwbwg-alert--info" role="status" aria-live="polite" style={{ marginTop: '0.75rem' }}>
            {correctionMsg}
          </div>
        )}
      </div>
    </div>
  );
}
