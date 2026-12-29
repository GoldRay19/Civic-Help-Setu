import { useEffect, useMemo, useState } from 'react';
import {
  COLLECTION_STEPS,
  CONTAMINATION_EXCLUSIONS,
  ESCALATION_LADDER,
  FEATURE_META,
  LAB_CATEGORIES,
  OFFICIAL_SOURCES,
  RETRIEVAL_CHANNELS,
  RETRIEVAL_TROUBLESHOOTING,
  SAMPLE_STAGES,
  SAMPLING_PROFILES,
  SERVICE_VARIATIONS,
  SOIL_PARAMETERS,
  STATE_OPTIONS,
  SUBMISSION_DOCUMENTS,
  SYNTHETIC_RESULT_PRESETS,
  SYNTHETIC_SAMPLE_TRACKS,
} from './catalog.js';
import {
  auditSources,
  buildPrepSheetMarkdown,
  buildSamplingPlan,
  buildTrackerCsv,
  checkAgronomicDosageGuardrail,
  computeTrackerSummary,
  convertMassFractionNotation,
  evaluateResultReport,
  evaluateSourceFreshness,
  filterDirectory,
  getSourceById,
} from './engine.js';
import { maskReferenceId, sanitizeSampleDraft } from './privacy.js';
import { validateSampleRecord, validateSamplingPlanInput } from './schema.js';

function triggerLocalDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return true;
}

function FreshnessBadge({ freshness }) {
  return (
    <span className={`astg-badge astg-badge-${freshness.status}`}>
      {freshness.label}
    </span>
  );
}

export function SamplingPlannerPanel({
  completedStepIds,
  onToggleStep,
  selectedState,
  onPlanChange,
}) {
  const [profileId, setProfileId] = useState('shallow_seasonal');
  const [plotAreaHectares, setPlotAreaHectares] = useState('1');
  const [uniformAppearance, setUniformAppearance] = useState(true);
  const [hasProblemPatches, setHasProblemPatches] = useState(false);
  const [recentFertilizerDays, setRecentFertilizerDays] = useState('45');
  const [bagPlotCode, setBagPlotCode] = useState('PLOT-A1');
  const [bagDepth, setBagDepth] = useState('0–15 cm');
  const [bagSeasonCrop, setBagSeasonCrop] = useState('Seasonal crop');

  const validation = useMemo(
    () =>
      validateSamplingPlanInput({
        profileId,
        plotAreaHectares,
        recentFertilizerDays,
      }),
    [profileId, plotAreaHectares, recentFertilizerDays]
  );

  const plan = useMemo(() => {
    if (!validation.valid) return null;
    return buildSamplingPlan({
      profileId,
      plotAreaHectares,
      uniformAppearance,
      recentFertilizerDays,
      hasProblemPatches,
    });
  }, [
    validation.valid,
    profileId,
    plotAreaHectares,
    uniformAppearance,
    recentFertilizerDays,
    hasProblemPatches,
  ]);

  useEffect(() => {
    if (onPlanChange) onPlanChange(plan);
  }, [plan, onPlanChange]);

  const progressPercent = Math.round(
    (completedStepIds.length / COLLECTION_STEPS.length) * 100
  );
  const activeSource = plan ? getSourceById(plan.sourceId) : null;
  const activeFreshness = activeSource
    ? evaluateSourceFreshness(activeSource, FEATURE_META.defaultReferenceDate)
    : null;
  const stateLabel =
    STATE_OPTIONS.find((s) => s.code === selectedState)?.label || 'All States / UTs';

  return (
    <div>
      <section className="astg-panel" aria-labelledby="astg-plan-heading">
        <h2 id="astg-plan-heading">1. Composite Soil Sampling Planner</h2>
        <p className="astg-muted">
          Plan how many ~500 g composite bags and target depths to collect before walking the field.
          Jurisdiction focus: <strong>{stateLabel}</strong>. Always confirm crop-specific depth variations with your District STL or KVK.
        </p>

        <div className="astg-grid-2">
          <div className="astg-field">
            <label htmlFor="astg-profile-select">Crop / land sampling profile</label>
            <select
              id="astg-profile-select"
              className="astg-select"
              value={profileId}
              aria-invalid={Boolean(validation.errors.profileId)}
              onChange={(e) => {
                const next = e.target.value;
                setProfileId(next);
                const found = SAMPLING_PROFILES.find((p) => p.id === next);
                if (found) setBagDepth(found.depthLabel);
              }}
            >
              {SAMPLING_PROFILES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="astg-field">
            <label htmlFor="astg-area-input">Uniform plot area (hectares)</label>
            <input
              id="astg-area-input"
              type="number"
              min="0.05"
              max="500"
              step="0.05"
              className="astg-input"
              value={plotAreaHectares}
              aria-invalid={Boolean(validation.errors.plotAreaHectares)}
              aria-describedby={validation.errors.plotAreaHectares ? 'astg-area-err' : undefined}
              onChange={(e) => setPlotAreaHectares(e.target.value)}
            />
            {validation.errors.plotAreaHectares && (
              <span id="astg-area-err" role="alert" className="astg-error-text">
                {validation.errors.plotAreaHectares}
              </span>
            )}
          </div>

          <div className="astg-field">
            <label htmlFor="astg-fert-days">
              Days since last fertilizer / manure application (optional)
            </label>
            <input
              id="astg-fert-days"
              type="number"
              min="0"
              max="3650"
              className="astg-input"
              value={recentFertilizerDays}
              aria-invalid={Boolean(validation.errors.recentFertilizerDays)}
              aria-describedby={
                validation.errors.recentFertilizerDays ? 'astg-fert-err' : undefined
              }
              onChange={(e) => setRecentFertilizerDays(e.target.value)}
            />
            {validation.errors.recentFertilizerDays && (
              <span id="astg-fert-err" role="alert" className="astg-error-text">
                {validation.errors.recentFertilizerDays}
              </span>
            )}
          </div>

          <div className="astg-field" style={{ justifyContent: 'center', gap: '0.55rem' }}>
            <label className="astg-checkbox-row">
              <input
                type="checkbox"
                checked={uniformAppearance}
                onChange={(e) => setUniformAppearance(e.target.checked)}
              />
              <span>Soil colour, slope, and drainage look uniform across the unit</span>
            </label>
            <label className="astg-checkbox-row">
              <input
                type="checkbox"
                checked={hasProblemPatches}
                onChange={(e) => setHasProblemPatches(e.target.checked)}
              />
              <span>Includes salt-affected, waterlogged, or poor-growth patch to test separately</span>
            </label>
          </div>
        </div>

        {plan && (
          <div role="status" aria-live="polite" style={{ marginTop: '1rem' }}>
            <div className="astg-stat-row">
              <div className="astg-stat">
                <span className="astg-stat-val">{plan.recommendedCompositeBags}</span>
                <span className="astg-stat-label">Composite bag(s) (~500 g each)</span>
              </div>
              <div className="astg-stat">
                <span className="astg-stat-val">{plan.totalWeightGrams} g</span>
                <span className="astg-stat-label">Total air-dried sample target</span>
              </div>
              <div className="astg-stat">
                <span className="astg-stat-val">{plan.subSamplesPerUnit}</span>
                <span className="astg-stat-label">Zig-zag / pit sub-samples</span>
              </div>
              <div className="astg-stat">
                <span className="astg-stat-val">{plan.depthLabel.split(' ')[0]}</span>
                <span className="astg-stat-label">Target sampling depth</span>
              </div>
            </div>

            <div className="astg-banner" style={{ marginTop: '1rem' }}>
              <strong>Depth & method rule:</strong> {plan.depthLabel}. {plan.profile.guidance}{' '}
              <br />
              <strong>Drying rule:</strong> {plan.dryingRule}
              {activeSource && activeFreshness && (
                <div className="astg-badge-row" style={{ marginTop: '0.5rem' }}>
                  <FreshnessBadge freshness={activeFreshness} />
                  <span className="astg-muted">
                    Source: {activeSource.authority} (verified {activeSource.lastVerifiedDate})
                  </span>
                  {activeFreshness.safeUrl && (
                    <a
                      className="astg-link"
                      href={activeFreshness.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Official reference
                    </a>
                  )}
                </div>
              )}
            </div>

            {plan.warnings.length > 0 && (
              <div className="astg-banner astg-banner-warning" role="alert">
                <strong>Important sampling adjustments:</strong>
                <ul className="astg-policy-list">
                  {plan.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="astg-panel" aria-labelledby="astg-steps-heading">
        <h2 id="astg-steps-heading">2. Field Collection Checklist</h2>
        <p className="astg-muted">
          Progress: <strong>{completedStepIds.length}</strong> of {COLLECTION_STEPS.length} steps checked ({progressPercent}%).
        </p>
        <div
          className="astg-progress-track"
          role="progressbar"
          aria-label="Soil sample collection checklist progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPercent}
        >
          <div className="astg-progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
        <div className="astg-card-list">
          {COLLECTION_STEPS.map((step) => {
            const checked = completedStepIds.includes(step.id);
            return (
              <label key={step.id} className="astg-checkbox-row">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleStep(step.id)}
                />
                <span>
                  <strong>{step.title}</strong>
                  <br />
                  <span className="astg-muted">{step.detail}</span>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <div className="astg-grid-2">
        <section className="astg-panel" aria-labelledby="astg-avoid-heading">
          <h2 id="astg-avoid-heading">Spots to Avoid</h2>
          <ul className="astg-policy-list">
            {CONTAMINATION_EXCLUSIONS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="astg-panel" aria-labelledby="astg-docs-heading">
          <h2 id="astg-docs-heading">Submission Documents & Label Fields</h2>
          <ul className="astg-policy-list">
            {SUBMISSION_DOCUMENTS.map((doc) => (
              <li key={doc.id}>
                <strong>{doc.label}</strong>{' '}
                <span className="astg-badge">{doc.category.replace('_', ' ')}</span>
                <div className="astg-muted" style={{ fontSize: '0.84rem' }}>
                  {doc.privacyNote}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="astg-panel" aria-labelledby="astg-tag-heading">
        <h2 id="astg-tag-heading">Printable Privacy-Safe Bag Tag Preview</h2>
        <p className="astg-muted">
          Use non-personal plot codes only. Print this page to keep a copy inside the bag (wrapped dry) and outside the bag.
        </p>
        <div className="astg-grid-3 astg-no-print" style={{ marginBottom: '0.9rem' }}>
          <div className="astg-field">
            <label htmlFor="astg-tag-code">Plot / sample code (no Aadhaar/phone)</label>
            <input
              id="astg-tag-code"
              className="astg-input"
              maxLength={32}
              value={bagPlotCode}
              onChange={(e) => setBagPlotCode(e.target.value)}
            />
          </div>
          <div className="astg-field">
            <label htmlFor="astg-tag-depth">Sampling depth</label>
            <input
              id="astg-tag-depth"
              className="astg-input"
              maxLength={48}
              value={bagDepth}
              onChange={(e) => setBagDepth(e.target.value)}
            />
          </div>
          <div className="astg-field">
            <label htmlFor="astg-tag-crop">Previous / next crop note</label>
            <input
              id="astg-tag-crop"
              className="astg-input"
              maxLength={60}
              value={bagSeasonCrop}
              onChange={(e) => setBagSeasonCrop(e.target.value)}
            />
          </div>
        </div>
        <div className="astg-bag-tag">
          <strong>SOIL SAMPLE TAG — {bagPlotCode || 'UNLABELLED'}</strong>
          <div className="astg-muted" style={{ marginTop: '0.35rem' }}>
            State / Focus: {stateLabel} | Depth: {bagDepth || 'confirm'} | Crop note:{' '}
            {bagSeasonCrop || 'add crop'} | Target weight: ~500 g shade air-dried | Date:
            ____________
          </div>
        </div>
      </section>
    </div>
  );
}

export function LabDirectoryPanel({ selectedState, onSelectState }) {
  const [districtQuery, setDistrictQuery] = useState('');
  const [labCategory, setLabCategory] = useState('ALL');
  const [serviceType, setServiceType] = useState('ALL');
  const [recordType, setRecordType] = useState('ALL');
  const [search, setSearch] = useState('');
  const [authChecklist, setAuthChecklist] = useState([]);

  const result = useMemo(
    () =>
      filterDirectory({
        stateCode: selectedState,
        districtQuery,
        labCategory,
        serviceType,
        recordType,
        search,
      }),
    [selectedState, districtQuery, labCategory, serviceType, recordType, search]
  );

  const authChecks = [
    { id: 'auth-portal', label: 'Facility appears on soilhealth.dac.gov.in, kvk.icar.gov.in, or the State Agriculture portal.' },
    { id: 'auth-receipt', label: 'Counter issues a dated acknowledgement slip / receipt listing parameter panel and fee.' },
    { id: 'auth-method', label: 'Lab report will print measurement units and extraction methods alongside numeric results.' },
    { id: 'auth-nabl', label: 'If using a private/cooperative lab, written proof of current NABL ISO/IEC 17025 or state recognition was inspected.' },
  ];

  const toggleAuthCheck = (id) => {
    setAuthChecklist((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div>
      <section className="astg-panel" aria-labelledby="astg-dir-heading">
        <h2 id="astg-dir-heading">Authorized Laboratory & Regional Intake Directory</h2>
        <p className="astg-muted">
          Filter official state/national department routes alongside clearly marked synthetic sample illustrations showing how district, department, and service options vary across India. This tool does <strong>not</strong> verify live lab opening hours or accreditation.
        </p>

        <div className="astg-grid-3">
          <div className="astg-field">
            <label htmlFor="astg-dir-state">State / UT</label>
            <select
              id="astg-dir-state"
              className="astg-select"
              value={selectedState}
              onChange={(e) => onSelectState(e.target.value)}
            >
              {STATE_OPTIONS.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="astg-field">
            <label htmlFor="astg-dir-category">Laboratory category</label>
            <select
              id="astg-dir-category"
              className="astg-select"
              value={labCategory}
              onChange={(e) => setLabCategory(e.target.value)}
            >
              <option value="ALL">All categories</option>
              {LAB_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="astg-field">
            <label htmlFor="astg-dir-service">Service variation</label>
            <select
              id="astg-dir-service"
              className="astg-select"
              value={serviceType}
              onChange={(e) => setServiceType(e.target.value)}
            >
              <option value="ALL">All services</option>
              {SERVICE_VARIATIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="astg-field">
            <label htmlFor="astg-dir-type">Entry type</label>
            <select
              id="astg-dir-type"
              className="astg-select"
              value={recordType}
              onChange={(e) => setRecordType(e.target.value)}
            >
              <option value="ALL">Official routes + Synthetic examples</option>
              <option value="official_route">Verified official department routes only</option>
              <option value="synthetic_sample_lab">Synthetic sample illustrations only</option>
            </select>
          </div>
          <div className="astg-field">
            <label htmlFor="astg-dir-district">District / block keyword</label>
            <input
              id="astg-dir-district"
              className="astg-input"
              placeholder="e.g., Taluka, Hobli, Mandal, KVK"
              value={districtQuery}
              onChange={(e) => setDistrictQuery(e.target.value)}
            />
          </div>
          <div className="astg-field">
            <label htmlFor="astg-dir-search">Department / role search</label>
            <input
              id="astg-dir-search"
              className="astg-input"
              placeholder="e.g., Krishi Bhavan, SAU, water"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="astg-btn-row">
          <button
            type="button"
            className="astg-btn"
            onClick={() => {
              setDistrictQuery('');
              setLabCategory('ALL');
              setServiceType('ALL');
              setRecordType('ALL');
              setSearch('');
            }}
          >
            Reset directory filters
          </button>
          <span role="status" aria-live="polite" className="astg-muted" style={{ alignSelf: 'center' }}>
            Showing {result.items.length} matching route(s)
          </span>
        </div>

        {result.isEmpty ? (
          <div className="astg-banner astg-banner-warning" role="status">
            <strong>No exact matches found.</strong> {result.emptyStateMessage}
            {result.fallbackRoutes.length > 0 && (
              <ul className="astg-policy-list">
                {result.fallbackRoutes.map((fb) => {
                  const src = getSourceById(fb.sourceId);
                  const fresh = evaluateSourceFreshness(src, FEATURE_META.defaultReferenceDate);
                  return (
                    <li key={fb.id}>
                      <strong>{fb.name}</strong> —{' '}
                      {fresh.safeUrl ? (
                        <a
                          className="astg-link"
                          href={fresh.safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {fresh.safeUrl}
                        </a>
                      ) : (
                        <span>link unavailable</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : (
          <div className="astg-card-list">
            {result.items.map((entry) => {
              const src = getSourceById(entry.sourceId);
              const freshness = evaluateSourceFreshness(src, FEATURE_META.defaultReferenceDate);
              const cat = LAB_CATEGORIES.find((c) => c.id === entry.labCategory);
              return (
                <article key={entry.id} className="astg-card">
                  <div className="astg-badge-row">
                    {entry.isSyntheticSample ? (
                      <span className="astg-badge astg-badge-synthetic">
                        Synthetic Sample Illustration
                      </span>
                    ) : (
                      <span className="astg-badge astg-badge-fresh">Official Dept. Route</span>
                    )}
                    <span className="astg-badge">{entry.stateLabel}</span>
                    {cat && <span className="astg-badge">{cat.label}</span>}
                    <FreshnessBadge freshness={freshness} />
                  </div>
                  <h3>{entry.name}</h3>
                  <div className="astg-muted">
                    <strong>Department:</strong> {entry.department} | <strong>Coverage:</strong>{' '}
                    {entry.district}
                  </div>
                  <div>
                    <strong>Submission channel:</strong> {entry.submissionChannel}
                  </div>
                  <div>
                    <strong>Turnaround check:</strong> {entry.turnaroundPrompt}
                  </div>
                  <div>
                    <strong>Regional contact role:</strong> {entry.contactRole}
                  </div>
                  <div className="astg-badge-row">
                    {entry.services.map((sid) => {
                      const svc = SERVICE_VARIATIONS.find((s) => s.id === sid);
                      return (
                        <span key={sid} className="astg-badge">
                          {svc ? svc.label : sid}
                        </span>
                      );
                    })}
                  </div>
                  <div className="astg-muted" style={{ fontSize: '0.84rem' }}>
                    Verified: <strong>{entry.lastVerifiedDate}</strong>
                    {src && ` · Jurisdiction: ${src.jurisdiction}`}
                    {freshness.safeUrl && (
                      <>
                        {' · '}
                        <a
                          className="astg-link"
                          href={freshness.safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {freshness.safeUrl}
                        </a>
                      </>
                    )}
                    {freshness.warning && (
                      <div className="astg-error-text" style={{ marginTop: '0.25rem' }}>
                        {freshness.warning}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="astg-grid-2">
        <section className="astg-panel" aria-labelledby="astg-cat-heading">
          <h2 id="astg-cat-heading">Laboratory Types Compared</h2>
          <div className="astg-card-list">
            {LAB_CATEGORIES.map((cat) => (
              <div key={cat.id} className="astg-card">
                <h3>{cat.label}</h3>
                <div className="astg-muted">{cat.summary}</div>
                <div style={{ fontSize: '0.86rem' }}>
                  <strong>Check recognition:</strong> {cat.authorizationCheck}
                </div>
                <div className="astg-muted" style={{ fontSize: '0.86rem' }}>
                  <strong>Fees:</strong> {cat.feeGuidance}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="astg-panel" aria-labelledby="astg-authcheck-heading">
          <h2 id="astg-authcheck-heading">Lab Authorization Self-Check</h2>
          <p className="astg-muted">
            Because this app does not run live accreditation API checks, use these four steps before handing over samples ({authChecklist.length}/{authChecks.length} checked):
          </p>
          <div className="astg-card-list">
            {authChecks.map((item) => (
              <label key={item.id} className="astg-checkbox-row">
                <input
                  type="checkbox"
                  checked={authChecklist.includes(item.id)}
                  onChange={() => toggleAuthCheck(item.id)}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export function SampleTrackerPanel({
  samples,
  onSaveSamples,
  selectedState,
  activeSamplingPlan,
  activeReportSummary,
}) {
  const [draft, setDraft] = useState({
    fieldLabel: '',
    stateCode: selectedState !== 'ALL' ? selectedState : 'MH',
    district: '',
    labCategory: 'district_stl',
    cropProfileId: 'shallow_seasonal',
    referenceCode: '',
    collectionDate: '2026-12-20',
    submissionDate: '',
    expectedDays: '14',
    stage: 'planned',
    submissionChannel: '',
    notes: '',
  });
  const [errors, setErrors] = useState({});
  const [privacyWarnings, setPrivacyWarnings] = useState([]);
  const [feedback, setFeedback] = useState('');

  const tracker = useMemo(
    () => computeTrackerSummary(samples, FEATURE_META.defaultReferenceDate),
    [samples]
  );

  const handleAddSample = (e) => {
    e.preventDefault();
    const { sanitized, warnings } = sanitizeSampleDraft(draft);
    const validation = validateSampleRecord(sanitized, FEATURE_META.defaultReferenceDate);
    setPrivacyWarnings(warnings);

    if (!validation.valid) {
      setErrors(validation.errors);
      setFeedback('Fix the highlighted fields before saving this local record.');
      return;
    }

    setErrors({});
    const newRecord = {
      ...sanitized,
      id: `LOCAL-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      isSyntheticSample: false,
      expectedDays: sanitized.expectedDays === '' ? '' : Number(sanitized.expectedDays),
    };
    onSaveSamples([newRecord, ...samples]);
    setDraft((prev) => ({
      ...prev,
      fieldLabel: '',
      referenceCode: '',
      submissionChannel: '',
      notes: '',
      submissionDate: '',
      stage: 'planned',
    }));
    setFeedback(
      warnings.length > 0
        ? 'Sample saved locally after automatically redacting sensitive patterns.'
        : 'Sample saved locally in your browser. Nothing was submitted to a government server.'
    );
  };

  const handleAdvanceStage = (id) => {
    const updated = samples.map((item) => {
      if (item.id !== id) return item;
      const idx = SAMPLE_STAGES.findIndex((s) => s.id === item.stage);
      if (idx < 0 || idx >= SAMPLE_STAGES.length - 1) return item;
      const nextStage = SAMPLE_STAGES[idx + 1].id;
      const needsSubmissionDate =
        ['submitted', 'awaiting_result', 'result_received', 'reviewed_with_officer'].includes(
          nextStage
        ) && !item.submissionDate;
      return {
        ...item,
        stage: nextStage,
        submissionDate: needsSubmissionDate
          ? FEATURE_META.defaultReferenceDate
          : item.submissionDate,
      };
    });
    onSaveSamples(updated);
    setFeedback('Updated local sample tracking stage.');
  };

  const handleDelete = (id) => {
    onSaveSamples(samples.filter((item) => item.id !== id));
    setFeedback('Removed sample record from local storage.');
  };

  const handleLoadSynthetic = () => {
    const existingIds = new Set(samples.map((s) => s.id));
    const freshSamples = SYNTHETIC_SAMPLE_TRACKS.filter((s) => !existingIds.has(s.id));
    if (freshSamples.length === 0) {
      setFeedback('All 3 synthetic demo samples are already loaded.');
      return;
    }
    onSaveSamples([...freshSamples, ...samples]);
    setFeedback(`Loaded ${freshSamples.length} invented demo sample record(s) (zero real PII).`);
  };

  const handleExportCsv = () => {
    const csv = buildTrackerCsv(samples);
    triggerLocalDownload('soil-sample-tracker-redacted.csv', csv, 'text/csv;charset=utf-8');
    setFeedback('Prepared formula-safe, privacy-redacted CSV download locally.');
  };

  const handleExportMarkdown = () => {
    const md = buildPrepSheetMarkdown({
      selectedStateCode: selectedState,
      samplingPlan: activeSamplingPlan,
      samples,
      reportSummary: activeReportSummary,
      referenceDate: FEATURE_META.defaultReferenceDate,
    });
    triggerLocalDownload('soil-testing-prep-sheet.md', md, 'text/markdown;charset=utf-8');
    setFeedback('Prepared Markdown preparation sheet locally.');
  };

  return (
    <div>
      <section className="astg-panel" aria-labelledby="astg-track-heading">
        <h2 id="astg-track-heading">Privacy-Safe Sample Tracker (Local Browser Only)</h2>
        <p className="astg-muted">
          Track collection dates, lab categories, stages, and masked receipt codes locally. Never enter Aadhaar, PAN, mobile numbers, emails, bank/UPI details, OTPs, or home addresses — sensitive patterns are automatically redacted before saving.
        </p>

        <div className="astg-stat-row" style={{ marginBottom: '1rem' }}>
          <div className="astg-stat">
            <span className="astg-stat-val">{tracker.total}</span>
            <span className="astg-stat-label">Tracked samples</span>
          </div>
          <div className="astg-stat">
            <span className="astg-stat-val">{tracker.waitingCount}</span>
            <span className="astg-stat-label">Submitted / awaiting result</span>
          </div>
          <div className="astg-stat">
            <span className="astg-stat-val">{tracker.resultsReadyCount}</span>
            <span className="astg-stat-label">Results received / reviewed</span>
          </div>
          <div className="astg-stat">
            <span className="astg-stat-val">{tracker.followUpPromptCount}</span>
            <span className="astg-stat-label">Follow-up inquiry prompt(s)</span>
          </div>
        </div>

        <form onSubmit={handleAddSample} noValidate>
          <div className="astg-grid-3">
            <div className="astg-field">
              <label htmlFor="astg-tr-label">Plot label (non-personal)</label>
              <input
                id="astg-tr-label"
                className="astg-input"
                placeholder="e.g., East Plot A"
                value={draft.fieldLabel}
                aria-invalid={Boolean(errors.fieldLabel)}
                aria-describedby={errors.fieldLabel ? 'astg-err-label' : undefined}
                onChange={(e) => setDraft({ ...draft, fieldLabel: e.target.value })}
              />
              {errors.fieldLabel && (
                <span id="astg-err-label" role="alert" className="astg-error-text">
                  {errors.fieldLabel}
                </span>
              )}
            </div>

            <div className="astg-field">
              <label htmlFor="astg-tr-state">State / UT</label>
              <select
                id="astg-tr-state"
                className="astg-select"
                value={draft.stateCode}
                aria-invalid={Boolean(errors.stateCode)}
                onChange={(e) => setDraft({ ...draft, stateCode: e.target.value })}
              >
                {STATE_OPTIONS.filter((s) => s.code !== 'ALL').map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="astg-field">
              <label htmlFor="astg-tr-district">District / block label</label>
              <input
                id="astg-tr-district"
                className="astg-input"
                placeholder="e.g., Sample District"
                value={draft.district}
                aria-invalid={Boolean(errors.district)}
                aria-describedby={errors.district ? 'astg-err-dist' : undefined}
                onChange={(e) => setDraft({ ...draft, district: e.target.value })}
              />
              {errors.district && (
                <span id="astg-err-dist" role="alert" className="astg-error-text">
                  {errors.district}
                </span>
              )}
            </div>

            <div className="astg-field">
              <label htmlFor="astg-tr-lab">Lab category</label>
              <select
                id="astg-tr-lab"
                className="astg-select"
                value={draft.labCategory}
                onChange={(e) => setDraft({ ...draft, labCategory: e.target.value })}
              >
                {LAB_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="astg-field">
              <label htmlFor="astg-tr-profile">Crop / depth profile</label>
              <select
                id="astg-tr-profile"
                className="astg-select"
                value={draft.cropProfileId}
                onChange={(e) => setDraft({ ...draft, cropProfileId: e.target.value })}
              >
                {SAMPLING_PROFILES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="astg-field">
              <label htmlFor="astg-tr-stage">Current stage</label>
              <select
                id="astg-tr-stage"
                className="astg-select"
                value={draft.stage}
                onChange={(e) => setDraft({ ...draft, stage: e.target.value })}
              >
                {SAMPLE_STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="astg-field">
              <label htmlFor="astg-tr-ref">Sample / receipt reference (masked in lists)</label>
              <input
                id="astg-tr-ref"
                className="astg-input"
                placeholder="e.g., LAB2026041"
                value={draft.referenceCode}
                onChange={(e) => setDraft({ ...draft, referenceCode: e.target.value })}
              />
            </div>

            <div className="astg-field">
              <label htmlFor="astg-tr-coldate">Collection date</label>
              <input
                id="astg-tr-coldate"
                type="date"
                className="astg-input"
                value={draft.collectionDate}
                aria-invalid={Boolean(errors.collectionDate)}
                aria-describedby={errors.collectionDate ? 'astg-err-col' : undefined}
                onChange={(e) => setDraft({ ...draft, collectionDate: e.target.value })}
              />
              {errors.collectionDate && (
                <span id="astg-err-col" role="alert" className="astg-error-text">
                  {errors.collectionDate}
                </span>
              )}
            </div>

            <div className="astg-field">
              <label htmlFor="astg-tr-subdate">Submission date (optional until submitted)</label>
              <input
                id="astg-tr-subdate"
                type="date"
                className="astg-input"
                value={draft.submissionDate}
                aria-invalid={Boolean(errors.submissionDate)}
                aria-describedby={errors.submissionDate ? 'astg-err-sub' : undefined}
                onChange={(e) => setDraft({ ...draft, submissionDate: e.target.value })}
              />
              {errors.submissionDate && (
                <span id="astg-err-sub" role="alert" className="astg-error-text">
                  {errors.submissionDate}
                </span>
              )}
            </div>

            <div className="astg-field">
              <label htmlFor="astg-tr-exp">Expected inquiry days (1–180)</label>
              <input
                id="astg-tr-exp"
                type="number"
                min="1"
                max="180"
                className="astg-input"
                value={draft.expectedDays}
                aria-invalid={Boolean(errors.expectedDays)}
                onChange={(e) => setDraft({ ...draft, expectedDays: e.target.value })}
              />
              {errors.expectedDays && (
                <span role="alert" className="astg-error-text">
                  {errors.expectedDays}
                </span>
              )}
            </div>

            <div className="astg-field">
              <label htmlFor="astg-tr-chan">Submission channel</label>
              <input
                id="astg-tr-chan"
                className="astg-input"
                placeholder="e.g., Block Agriculture Counter"
                value={draft.submissionChannel}
                onChange={(e) => setDraft({ ...draft, submissionChannel: e.target.value })}
              />
            </div>

            <div className="astg-field">
              <label htmlFor="astg-tr-notes">Notes (auto-redacted for PII)</label>
              <input
                id="astg-tr-notes"
                className="astg-input"
                placeholder="e.g., Shade-dried 2 days before drop-off"
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </div>
          </div>

          <div className="astg-btn-row">
            <button type="submit" className="astg-btn astg-btn-primary">
              Save sample locally
            </button>
            <button type="button" className="astg-btn" onClick={handleLoadSynthetic}>
              Load synthetic demo samples
            </button>
            <button
              type="button"
              className="astg-btn"
              onClick={handleExportCsv}
              disabled={samples.length === 0}
            >
              Export redacted CSV
            </button>
            <button type="button" className="astg-btn" onClick={handleExportMarkdown}>
              Export prep sheet (.md)
            </button>
          </div>
        </form>

        {privacyWarnings.length > 0 && (
          <div className="astg-banner astg-banner-danger" role="alert">
            <strong>Privacy redaction applied before saving:</strong>
            <ul className="astg-policy-list">
              {privacyWarnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {feedback && (
          <div className="astg-banner astg-banner-success" role="status" aria-live="polite">
            {feedback}
          </div>
        )}
      </section>

      <section className="astg-panel" aria-labelledby="astg-list-heading">
        <h2 id="astg-list-heading">Saved Local Records</h2>
        {tracker.enriched.length === 0 ? (
          <div className="astg-banner">
            No sample records saved yet. Add a non-personal sample entry above or click{' '}
            <strong>Load synthetic demo samples</strong> to explore tracking fields safely.
          </div>
        ) : (
          <div className="astg-card-list">
            {tracker.enriched.map((item) => {
              const stageObj = SAMPLE_STAGES.find((s) => s.id === item.stage);
              const stageIndex = SAMPLE_STAGES.findIndex((s) => s.id === item.stage);
              const stagePct =
                stageIndex >= 0
                  ? Math.round(((stageIndex + 1) / SAMPLE_STAGES.length) * 100)
                  : 0;
              return (
                <article key={item.id} className="astg-card">
                  <div className="astg-badge-row">
                    {item.isSyntheticSample && (
                      <span className="astg-badge astg-badge-synthetic">Synthetic Demo</span>
                    )}
                    <span className="astg-badge">{stageObj?.label || item.stage}</span>
                    <span className="astg-badge">{item.stateCode}</span>
                    {item.maskedReference && (
                      <span className="astg-badge">Ref: {maskReferenceId(item.referenceCode)}</span>
                    )}
                  </div>
                  <h3>{item.fieldLabel}</h3>
                  <div className="astg-muted">
                    {item.district} · Collected: {item.collectionDate || 'n/a'} · Submitted:{' '}
                    {item.submissionDate || 'not yet'}
                    {item.submissionChannel && ` · Channel: ${item.submissionChannel}`}
                  </div>
                  <div
                    className="astg-progress-track"
                    role="progressbar"
                    aria-label={`Stage progress for ${item.fieldLabel}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={stagePct}
                  >
                    <div className="astg-progress-fill" style={{ width: `${stagePct}%` }} />
                  </div>
                  {item.notes && <div style={{ fontSize: '0.9rem' }}>{item.notes}</div>}
                  {item.followUpDue && (
                    <div className="astg-banner astg-banner-warning" role="status">
                      {item.followUpNote}
                    </div>
                  )}
                  <div className="astg-btn-row">
                    {stageIndex < SAMPLE_STAGES.length - 1 && (
                      <button
                        type="button"
                        className="astg-btn"
                        onClick={() => handleAdvanceStage(item.id)}
                      >
                        Advance to “{SAMPLE_STAGES[stageIndex + 1].label}”
                      </button>
                    )}
                    <button
                      type="button"
                      className="astg-btn astg-btn-danger"
                      onClick={() => handleDelete(item.id)}
                    >
                      Remove
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function ResultInterpreterPanel({
  savedReadings,
  labMeta,
  onSaveReport,
  onSummaryChange,
}) {
  const [localRows, setLocalRows] = useState(() => {
    if (savedReadings && savedReadings.length > 0) return savedReadings;
    return SOIL_PARAMETERS.map((p) => ({
      parameterId: p.id,
      value: '',
      unit: p.primaryUnit,
    }));
  });
  const [meta, setMeta] = useState(
    labMeta || { labLabel: '', reportDate: '', isSyntheticSample: false }
  );
  const [convVal, setConvVal] = useState('4.5');
  const [convFrom, setConvFrom] = useState('mg/kg');
  const [convTo, setConvTo] = useState('ppm');
  const [dosageQuery, setDosageQuery] = useState('');

  const report = useMemo(
    () => evaluateResultReport(localRows, meta),
    [localRows, meta]
  );

  useEffect(() => {
    if (onSummaryChange) onSummaryChange(report);
  }, [report, onSummaryChange]);

  const conversion = useMemo(
    () => convertMassFractionNotation(convVal, convFrom, convTo),
    [convVal, convFrom, convTo]
  );

  const guardrail = useMemo(
    () => checkAgronomicDosageGuardrail(dosageQuery),
    [dosageQuery]
  );

  const updateRow = (parameterId, patch) => {
    const next = localRows.map((row) =>
      row.parameterId === parameterId ? { ...row, ...patch } : row
    );
    setLocalRows(next);
    onSaveReport(next, meta);
  };

  const applyPreset = (preset) => {
    const nextMeta = {
      labLabel: preset.labLabel,
      reportDate: preset.reportDate,
      isSyntheticSample: true,
    };
    setLocalRows(preset.readings.map((r) => ({ ...r })));
    setMeta(nextMeta);
    onSaveReport(preset.readings, nextMeta);
  };

  const clearReadings = () => {
    const empty = SOIL_PARAMETERS.map((p) => ({
      parameterId: p.id,
      value: '',
      unit: p.primaryUnit,
    }));
    const emptyMeta = { labLabel: '', reportDate: '', isSyntheticSample: false };
    setLocalRows(empty);
    setMeta(emptyMeta);
    onSaveReport(empty, emptyMeta);
  };

  return (
    <div>
      <section className="astg-panel" aria-labelledby="astg-res-heading">
        <h2 id="astg-res-heading">
          Soil Health Card Result Explainer (Non-Prescriptive)
        </h2>
        <div className="astg-banner astg-banner-warning">
          <strong>Agronomic safeguard:</strong> {report.disclaimer}
        </div>

        <div className="astg-btn-row" style={{ marginBottom: '0.9rem' }}>
          {SYNTHETIC_RESULT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="astg-btn"
              onClick={() => applyPreset(preset)}
            >
              {preset.label}
            </button>
          ))}
          <button type="button" className="astg-btn" onClick={clearReadings}>
            Clear readings
          </button>
        </div>

        <div className="astg-grid-2" style={{ marginBottom: '0.85rem' }}>
          <div className="astg-field">
            <label htmlFor="astg-lab-label">Issuing laboratory label (no personal names)</label>
            <input
              id="astg-lab-label"
              className="astg-input"
              placeholder="e.g., District Soil Testing Lab"
              value={meta.labLabel}
              onChange={(e) => {
                const next = { ...meta, labLabel: e.target.value, isSyntheticSample: false };
                setMeta(next);
                onSaveReport(localRows, next);
              }}
            />
          </div>
          <div className="astg-field">
            <label htmlFor="astg-lab-date">Report date</label>
            <input
              id="astg-lab-date"
              type="date"
              className="astg-input"
              value={meta.reportDate}
              onChange={(e) => {
                const next = { ...meta, reportDate: e.target.value };
                setMeta(next);
                onSaveReport(localRows, next);
              }}
            />
          </div>
        </div>

        {meta.isSyntheticSample && (
          <div className="astg-banner">
            <span className="astg-badge astg-badge-synthetic">Synthetic Demo Data</span> Showing invented values for practice only. Do not use demo numbers for any real farm.
          </div>
        )}

        <div className="astg-stat-row" style={{ marginBottom: '0.85rem' }}>
          <div className="astg-stat">
            <span className="astg-stat-val">{report.summary.recordedCount}</span>
            <span className="astg-stat-label">Evaluated parameters</span>
          </div>
          <div className="astg-stat">
            <span className="astg-stat-val">{report.summary.missingValueCount}</span>
            <span className="astg-stat-label">Missing values</span>
          </div>
          <div className="astg-stat">
            <span className="astg-stat-val">{report.summary.missingUnitCount + report.summary.unitMismatchCount}</span>
            <span className="astg-stat-label">Missing / mismatched units</span>
          </div>
          <div className="astg-stat">
            <span className="astg-stat-val">{report.summary.plausibilityWarningCount}</span>
            <span className="astg-stat-label">Plausibility anomaly flags</span>
          </div>
        </div>

        <div className="astg-table-wrap">
          <table className="astg-table">
            <caption className="astg-sr-only">
              12-parameter Soil Health Card transcription and baseline explanation table
            </caption>
            <thead>
              <tr>
                <th scope="col">Parameter & Method</th>
                <th scope="col">Value</th>
                <th scope="col">Printed Unit</th>
                <th scope="col">Baseline Band (Non-Prescriptive)</th>
                <th scope="col">Plain-Language Explanation & Caution</th>
              </tr>
            </thead>
            <tbody>
              {report.evaluated.map((item) => {
                const p = item.parameter;
                if (!p) return null;
                return (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.label}</strong>
                      <div className="astg-muted" style={{ fontSize: '0.78rem' }}>
                        {p.method}
                      </div>
                    </td>
                    <td>
                      <label htmlFor={`astg-val-${p.id}`} className="astg-sr-only">
                        {p.label} numeric value
                      </label>
                      <input
                        id={`astg-val-${p.id}`}
                        className="astg-input"
                        style={{ width: '100px' }}
                        inputMode="decimal"
                        value={item.rawValue}
                        onChange={(e) => updateRow(p.id, { value: e.target.value })}
                      />
                    </td>
                    <td>
                      <label htmlFor={`astg-unit-${p.id}`} className="astg-sr-only">
                        {p.label} printed unit
                      </label>
                      <input
                        id={`astg-unit-${p.id}`}
                        className="astg-input"
                        style={{ width: '92px' }}
                        value={item.rawUnit}
                        placeholder={p.primaryUnit}
                        onChange={(e) => updateRow(p.id, { unit: e.target.value })}
                      />
                    </td>
                    <td>
                      <span className={`astg-badge astg-badge-${item.status}`}>
                        {item.badge}
                      </span>
                      <div className="astg-muted" style={{ fontSize: '0.8rem', marginTop: '0.2rem' }}>
                        {item.bandLabel}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.85rem', minWidth: '220px' }}>
                      <div>{item.detail}</div>
                      {item.plausibilityWarning && (
                        <div className="astg-error-text" role="alert" style={{ marginTop: '0.25rem' }}>
                          {item.plausibilityWarning}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="astg-banner" style={{ marginTop: '1rem' }}>
          <strong>Questions to bring to your local Agriculture Officer / KVK / STL Chemist:</strong>
          <ul className="astg-policy-list">
            {report.expertQuestions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </div>
      </section>

      <div className="astg-grid-2">
        <section className="astg-panel" aria-labelledby="astg-guardrail-heading">
          <h2 id="astg-guardrail-heading">Generic-Advice Safeguard Check</h2>
          <p className="astg-muted">
            Test whether a question asks for crop-specific chemical dosage (which this guide must safely refuse) versus general terminology.
          </p>
          <div className="astg-field">
            <label htmlFor="astg-dosage-query">Enter a soil-report question</label>
            <input
              id="astg-dosage-query"
              className="astg-input"
              placeholder='Try: "How much urea kg per acre?" or "What is EC?"'
              value={dosageQuery}
              onChange={(e) => setDosageQuery(e.target.value)}
            />
          </div>
          <div
            className={`astg-banner ${guardrail.blocked ? 'astg-banner-danger' : ''}`}
            role={guardrail.blocked ? 'alert' : 'status'}
            aria-live="polite"
          >
            <strong>{guardrail.blocked ? 'Blocked: Prescription Request' : 'Safe General Guidance'}</strong>
            <div>{guardrail.message}</div>
            {guardrail.referralSteps.length > 0 && (
              <ul className="astg-policy-list">
                {guardrail.referralSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="astg-panel" aria-labelledby="astg-conv-heading">
          <h2 id="astg-conv-heading">Mass-Fraction Notation Helper (mg/kg ↔ ppm)</h2>
          <p className="astg-muted">
            Only checks 1:1 notation equivalence between <code>mg/kg</code> and <code>ppm</code>. Refuses <code>kg/ha</code>, <code>%</code>, or <code>dS/m</code> conversions.
          </p>
          <div className="astg-grid-3">
            <div className="astg-field">
              <label htmlFor="astg-conv-val">Value</label>
              <input
                id="astg-conv-val"
                className="astg-input"
                value={convVal}
                onChange={(e) => setConvVal(e.target.value)}
              />
            </div>
            <div className="astg-field">
              <label htmlFor="astg-conv-from">From</label>
              <select
                id="astg-conv-from"
                className="astg-select"
                value={convFrom}
                onChange={(e) => setConvFrom(e.target.value)}
              >
                <option value="mg/kg">mg/kg</option>
                <option value="ppm">ppm</option>
                <option value="kg/ha">kg/ha (unsupported)</option>
                <option value="%">% (unsupported)</option>
              </select>
            </div>
            <div className="astg-field">
              <label htmlFor="astg-conv-to">To</label>
              <select
                id="astg-conv-to"
                className="astg-select"
                value={convTo}
                onChange={(e) => setConvTo(e.target.value)}
              >
                <option value="ppm">ppm</option>
                <option value="mg/kg">mg/kg</option>
                <option value="kg/ha">kg/ha (unsupported)</option>
              </select>
            </div>
          </div>
          <div
            className={`astg-banner ${conversion.ok ? 'astg-banner-success' : 'astg-banner-warning'}`}
            role="status"
          >
            {conversion.ok ? (
              <>
                <strong>
                  {convVal} {convFrom} = {conversion.value} {conversion.unit}
                </strong>
                <div>{conversion.note}</div>
              </>
            ) : (
              <strong>{conversion.error}</strong>
            )}
          </div>
        </section>
      </div>

      <section className="astg-panel" aria-labelledby="astg-ret-heading">
        <h2 id="astg-ret-heading">Official Result Retrieval & Troubleshooting</h2>
        <div className="astg-grid-3">
          {RETRIEVAL_CHANNELS.map((ch) => {
            const src = getSourceById(ch.sourceId);
            const fresh = evaluateSourceFreshness(src, FEATURE_META.defaultReferenceDate);
            return (
              <div key={ch.id} className="astg-card">
                <h3>{ch.title}</h3>
                <p className="astg-muted" style={{ margin: 0 }}>
                  {ch.description}
                </p>
                {fresh.safeUrl && (
                  <a
                    className="astg-link"
                    href={fresh.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open official source
                  </a>
                )}
              </div>
            );
          })}
        </div>
        <h3 style={{ marginTop: '1rem' }}>Common Retrieval Issues</h3>
        <div className="astg-card-list">
          {RETRIEVAL_TROUBLESHOOTING.map((row) => (
            <div key={row.id} className="astg-card">
              <strong>{row.scenario}</strong>
              <span className="astg-muted">{row.action}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ContactsAndSourcesPanel({ selectedState }) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const audit = useMemo(
    () => auditSources(OFFICIAL_SOURCES, FEATURE_META.defaultReferenceDate),
    []
  );

  const visibleItems = useMemo(() => {
    if (statusFilter === 'ALL') return audit.items;
    if (statusFilter === 'ATTENTION') {
      return audit.items.filter((i) => i.freshness.status !== 'fresh');
    }
    return audit.items.filter((i) => i.freshness.status === statusFilter);
  }, [audit.items, statusFilter]);

  const activeStateObj = STATE_OPTIONS.find((s) => s.code === selectedState);

  return (
    <div>
      <section className="astg-panel" aria-labelledby="astg-esc-heading">
        <h2 id="astg-esc-heading">Regional Extension Contacts & Escalation Ladder</h2>
        <p className="astg-muted">
          Always seek local agronomic interpretation before applying soil amendments or fertilizers. Selected jurisdiction:{' '}
          <strong>{activeStateObj?.label || 'All States / UTs'}</strong>. National toll-free helpline:{' '}
          <strong>{FEATURE_META.nationalHelpline}</strong> ({FEATURE_META.nationalHelplineLabel}).
        </p>
        <div className="astg-card-list">
          {ESCALATION_LADDER.map((step) => {
            const src = getSourceById(step.sourceId);
            const fresh = evaluateSourceFreshness(src, FEATURE_META.defaultReferenceDate);
            return (
              <article key={step.tier} className="astg-card">
                <div className="astg-badge-row">
                  <span className="astg-badge">Tier {step.tier}</span>
                  <FreshnessBadge freshness={fresh} />
                </div>
                <h3>{step.role}</h3>
                <p className="astg-muted" style={{ margin: 0 }}>
                  {step.scope}
                </p>
                {fresh.safeUrl && (
                  <a
                    className="astg-link"
                    href={fresh.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {fresh.safeUrl}
                  </a>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="astg-panel" aria-labelledby="astg-src-heading">
        <h2 id="astg-src-heading">Official Source Verification Audit</h2>
        <p className="astg-muted">
          Every portal, rule, contact, and status link is tagged with its issuing authority, jurisdiction, last-verified date, and review cadence relative to <strong>{audit.referenceDate}</strong>. Unavailable, HTTP-only, stale, and archived entries are flagged transparently.
        </p>

        <div className="astg-stat-row">
          <div className="astg-stat">
            <span className="astg-stat-val">{audit.counts.total}</span>
            <span className="astg-stat-label">Total tracked sources</span>
          </div>
          <div className="astg-stat">
            <span className="astg-stat-val">{audit.counts.fresh}</span>
            <span className="astg-stat-label">Recently verified</span>
          </div>
          <div className="astg-stat">
            <span className="astg-stat-val">{audit.counts.stale + audit.counts.review_due_soon}</span>
            <span className="astg-stat-label">Stale / review due soon</span>
          </div>
          <div className="astg-stat">
            <span className="astg-stat-val">{audit.counts.unavailable + audit.counts.archived}</span>
            <span className="astg-stat-label">Unavailable / archived</span>
          </div>
        </div>

        <div className="astg-btn-row" style={{ alignItems: 'center' }}>
          <div className="astg-field" style={{ minWidth: '240px' }}>
            <label htmlFor="astg-src-filter">Filter by verification status</label>
            <select
              id="astg-src-filter"
              className="astg-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All sources ({audit.counts.total})</option>
              <option value="ATTENTION">Needs attention ({audit.needsAttentionCount})</option>
              <option value="fresh">Recently verified ({audit.counts.fresh})</option>
              <option value="review_due_soon">Review due soon ({audit.counts.review_due_soon})</option>
              <option value="stale">Stale ({audit.counts.stale})</option>
              <option value="archived">Archived ({audit.counts.archived})</option>
              <option value="unavailable">Unavailable / withheld ({audit.counts.unavailable})</option>
            </select>
          </div>
          <span role="status" aria-live="polite" className="astg-muted">
            Showing {visibleItems.length} source(s)
          </span>
        </div>

        <div className="astg-table-wrap">
          <table className="astg-table">
            <caption className="astg-sr-only">
              Official government sources with authority, jurisdiction, URL, last-verified date, and freshness status
            </caption>
            <thead>
              <tr>
                <th scope="col">Source & Authority</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Last Verified</th>
                <th scope="col">Status</th>
                <th scope="col">Official Link / Safety Note</th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.map(({ source, freshness }) => (
                <tr key={source.id}>
                  <td>
                    <strong>{source.title}</strong>
                    <div className="astg-muted" style={{ fontSize: '0.82rem' }}>
                      {source.authority}
                    </div>
                  </td>
                  <td>{source.jurisdiction}</td>
                  <td>
                    {source.lastVerifiedDate || 'Unknown'}
                    <div className="astg-muted" style={{ fontSize: '0.78rem' }}>
                      Cadence: {source.reviewCadenceDays}d
                    </div>
                  </td>
                  <td>
                    <FreshnessBadge freshness={freshness} />
                  </td>
                  <td style={{ fontSize: '0.84rem' }}>
                    {freshness.safeUrl ? (
                      <a
                        className="astg-link"
                        href={freshness.safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {freshness.safeUrl}
                      </a>
                    ) : (
                      <span className="astg-error-text">Link withheld / unavailable</span>
                    )}
                    {(freshness.warning || source.notes) && (
                      <div className="astg-muted" style={{ marginTop: '0.2rem' }}>
                        {freshness.warning || source.notes}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
