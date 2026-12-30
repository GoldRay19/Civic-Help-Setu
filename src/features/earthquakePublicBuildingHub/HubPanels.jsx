/**
 * @file HubPanels.jsx
 * @description Modular, accessible, low-bandwidth tab panels for Issue #8025:
 * 1. Guidance & Disclosures (preparedness steps, BIS/NBC status, honest unavailable disclosure feed)
 * 2. Damage Report Checklist (structured checklist, location precision, privacy guidance,
 *    ownership routing, incomplete-submission validation, duplicate detection, local draft exports)
 * 3. Inspection & Routing (authority lookup matrix by ownership/local authority)
 * 4. Sources & Privacy (source ownership, cadence, update process, limitations, provenance table, storage controls)
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  BUILDING_CATEGORIES,
  DAMAGE_CHECKLIST_GROUPS,
  DEFAULT_DRAFT_FORM,
  FRESHNESS_FILTER_OPTIONS,
  LOCATION_PRECISION_LEVELS,
  OWNERSHIP_TYPES,
  RESOURCE_CATEGORIES,
  STATE_OPTIONS,
} from './schema.js';
import {
  OWNERSHIP_ROUTING_PROFILES,
  PREPAREDNESS_STEPS,
  RELATED_INTERNAL_ROUTES,
  SOURCE_OWNERSHIP_METADATA,
} from './catalog.js';
import {
  buildReportExport,
  detectDuplicateReport,
  resolveAuthorityRouting,
  validateDamageReportDraft,
} from './hubEngine.js';
import { safeEmergencyTel, safeOfficialMailto } from './privacy.js';

function getBadgeClass(code) {
  if (code === 'verified') return 'epbh-badge epbh-badge--verified';
  if (code === 'unavailable' || code === 'invalid_url' || code === 'out_of_scope') {
    return `epbh-badge epbh-badge--${code === 'out_of_scope' ? 'out_of_scope' : 'unavailable'}`;
  }
  return 'epbh-badge epbh-badge--attention';
}

function ResourceCard({ item }) {
  const cardClass = item.freshness?.isUnavailable
    ? 'epbh-card epbh-card--unavailable'
    : item.freshness?.needsAttention
      ? 'epbh-card epbh-card--attention'
      : 'epbh-card';

  return (
    <article className={cardClass} aria-label={item.title}>
      <div className="epbh-card__head">
        <h3 className="epbh-card__title">{item.title}</h3>
        <span className={getBadgeClass(item.freshness?.code)}>
          {item.freshness?.label || 'Check source'}
        </span>
      </div>

      <p style={{ margin: '0 0 0.5rem' }}>{item.summary}</p>

      <dl className="epbh-meta">
        <div>
          <dt>Issuing authority</dt>
          <dd>{item.issuingAuthority}</dd>
        </div>
        <div>
          <dt>Jurisdiction</dt>
          <dd>{item.jurisdiction}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>
            {item.lastVerifiedDate || 'Not recorded'}
            {typeof item.freshness?.ageDays === 'number' && item.freshness.ageDays >= 0
              ? ` (${item.freshness.ageDays}d ago)`
              : ''}
          </dd>
        </div>
        <div>
          <dt>Source URL</dt>
          <dd>
            {item.safeUrl ? (
              <a
                href={item.safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="epbh-link"
              >
                {item.sourceLabel || item.safeUrl}
                <span className="epbh-sr-only"> (opens official portal in a new tab)</span>
              </a>
            ) : (
              <span>Unavailable or unverified link withheld</span>
            )}
          </dd>
        </div>
      </dl>

      {(item.phones?.length > 0 || item.email) && (
        <p style={{ margin: '0.55rem 0 0', fontSize: '0.88rem' }}>
          <strong>Verified contact:</strong>{' '}
          {item.phones?.map((phone, idx) => {
            const href = safeEmergencyTel(phone);
            return (
              <span key={phone}>
                {idx > 0 ? ', ' : ''}
                {href ? (
                  <a href={href} className="epbh-link">
                    {phone}
                  </a>
                ) : (
                  phone
                )}
              </span>
            );
          })}
          {item.email && safeOfficialMailto(item.email) && (
            <>
              {item.phones?.length > 0 ? ' · ' : ''}
              <a href={safeOfficialMailto(item.email)} className="epbh-link">
                {item.email}
              </a>
            </>
          )}
        </p>
      )}

      {item.availabilityNote && (
        <p style={{ margin: '0.45rem 0 0', fontSize: '0.86rem' }}>
          <strong>Availability &amp; scope:</strong> {item.availabilityNote}
        </p>
      )}
      {item.gapOrUncertaintyNote && (
        <p style={{ margin: '0.35rem 0 0', fontSize: '0.85rem', color: 'var(--epbh-muted)' }}>
          <strong>Uncertainty / limitation:</strong> {item.gapOrUncertaintyNote}
        </p>
      )}
    </article>
  );
}

export function GuidanceAndDisclosuresPanel({
  filteredResources,
  filters,
  onFilterChange,
  onClearFilters,
  summary,
}) {
  return (
    <section aria-labelledby="epbh-guidance-heading">
      <h2 id="epbh-guidance-heading" className="epbh-section-title">
        Official Earthquake Guidance &amp; Public Building Disclosures
      </h2>
      <p className="epbh-section-lead">
        Plain-language preparedness guidance paired with official government links showing source
        URL, jurisdiction, last-verified date, and honest availability status.
      </p>

      {summary.hasConflictingGuidance && (
        <div className="epbh-banner epbh-banner--warning" role="note">
          <h3 className="epbh-banner__title">Transitional seismic standard notice (BIS IS 1893)</h3>
          <p className="epbh-banner__text">
            BIS withdrew IS 1893 (Part 1):2025 on 5 March 2026, restoring IS 1893 (Part 1):2016
            (Seismic Zones II–V) as the active standard. Always confirm current editions on
            bis.gov.in because some documents from late 2025 or early 2026 still reference the
            withdrawn revision.
          </p>
        </div>
      )}

      <div className="epbh-card">
        <h3 className="epbh-card__title" style={{ marginBottom: '0.65rem' }}>
          Quick preparedness checklist (low-bandwidth reference)
        </h3>
        <div className="epbh-grid">
          {PREPAREDNESS_STEPS.map((group) => (
            <div key={group.id}>
              <h4 style={{ margin: '0 0 0.35rem', fontSize: '0.96rem' }}>{group.phase}</h4>
              <ul className="epbh-list" style={{ fontSize: '0.88rem' }}>
                {group.items.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="epbh-filters" role="search" aria-label="Filter official resources">
        <div className="epbh-field">
          <label htmlFor="epbh-filter-category">Category</label>
          <select
            id="epbh-filter-category"
            value={filters.category}
            onChange={(e) => onFilterChange({ category: e.target.value })}
          >
            {RESOURCE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="epbh-field">
          <label htmlFor="epbh-filter-state">State / UT</label>
          <select
            id="epbh-filter-state"
            value={filters.stateCode}
            onChange={(e) => onFilterChange({ stateCode: e.target.value })}
          >
            {STATE_OPTIONS.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="epbh-field">
          <label htmlFor="epbh-filter-freshness">Status</label>
          <select
            id="epbh-filter-freshness"
            value={filters.freshness}
            onChange={(e) => onFilterChange({ freshness: e.target.value })}
          >
            {FRESHNESS_FILTER_OPTIONS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div className="epbh-field">
          <label htmlFor="epbh-filter-query">Search</label>
          <input
            id="epbh-filter-query"
            type="search"
            value={filters.query}
            onChange={(e) => onFilterChange({ query: e.target.value })}
            placeholder="e.g. NDMA, BIS, school, disclosure"
          />
        </div>

        <div>
          <button type="button" className="epbh-btn" onClick={onClearFilters}>
            Reset filters
          </button>
        </div>
      </div>

      {filteredResources.length === 0 ? (
        <EmptyState
          title="No official resources match your filters"
          message="Try clearing your search or choosing All resources / All India. No unofficial or invented links are substituted."
          actionLabel="Reset filters"
          onAction={onClearFilters}
          provenanceNote="Official records are filtered locally without contacting external servers."
        />
      ) : (
        filteredResources.map((item) => <ResourceCard key={item.id} item={item} />)
      )}
    </section>
  );
}

export function DamageReportChecklistPanel({
  referenceDate,
  records,
  reports,
  onSaveReport,
  onUpdateReport,
  onDeleteReport,
  onAnnounce,
}) {
  const [form, setForm] = useState(() => ({
    ...DEFAULT_DRAFT_FORM,
    observedDate: referenceDate,
  }));
  const [errors, setErrors] = useState({});
  const [warnings, setWarnings] = useState([]);
  const [duplicateState, setDuplicateState] = useState(null);
  const [pendingDraft, setPendingDraft] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [exportFormat, setExportFormat] = useState('txt');
  const [exportPreview, setExportPreview] = useState('');

  const liveRouting = useMemo(
    () =>
      resolveAuthorityRouting(
        {
          ownershipType: form.ownershipType || 'unclear_unknown',
          stateCode: form.stateCode || 'ALL',
          hasOverlappingJurisdiction: form.hasOverlappingJurisdiction,
          immediateHazardPresent: form.immediateHazardPresent,
        },
        records
      ),
    [form.ownershipType, form.stateCode, form.hasOverlappingJurisdiction, form.immediateHazardPresent, records]
  );

  const selectedPrecision = useMemo(
    () =>
      LOCATION_PRECISION_LEVELS.find((lvl) => lvl.id === form.precisionLevel) ||
      LOCATION_PRECISION_LEVELS[1],
    [form.precisionLevel]
  );

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key] && !(key === 'selectedChecklistIds' && prev.checklist)) return prev;
      const next = { ...prev };
      delete next[key];
      if (key === 'selectedChecklistIds' || key === 'noVisibleDamageConfirmed') {
        delete next.checklist;
      }
      if (key === 'latitude' || key === 'longitude' || key === 'precisionLevel') {
        delete next.coordinates;
      }
      return next;
    });
    setDuplicateState(null);
    setPendingDraft(null);
  };

  const toggleChecklist = (id) => {
    setForm((prev) => {
      const exists = prev.selectedChecklistIds.includes(id);
      const nextIds = exists
        ? prev.selectedChecklistIds.filter((x) => x !== id)
        : [...prev.selectedChecklistIds, id];
      return {
        ...prev,
        selectedChecklistIds: nextIds,
        noVisibleDamageConfirmed: nextIds.length > 0 ? false : prev.noVisibleDamageConfirmed,
      };
    });
    setErrors((prev) => {
      const next = { ...prev };
      delete next.checklist;
      return next;
    });
    setDuplicateState(null);
    setPendingDraft(null);
  };

  const resetForm = () => {
    setForm({ ...DEFAULT_DRAFT_FORM, observedDate: referenceDate });
    setErrors({});
    setWarnings([]);
    setDuplicateState(null);
    setPendingDraft(null);
    setEditingId(null);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validation = validateDamageReportDraft(form, { referenceDate });
    setWarnings(validation.warnings);

    if (!validation.isValid) {
      setErrors(validation.errors);
      setDuplicateState(null);
      setPendingDraft(null);
      const count = Object.keys(validation.errors).length;
      onAnnounce(`Form incomplete: ${count} field${count === 1 ? '' : 's'} need attention.`);
      return;
    }

    setErrors({});
    const candidate = validation.normalized;

    if (editingId) {
      onUpdateReport(editingId, { ...candidate, id: editingId });
      onAnnounce('Updated existing local observation draft.');
      resetForm();
      return;
    }

    const dup = detectDuplicateReport(candidate, reports);
    if (dup.status !== 'none') {
      setDuplicateState(dup);
      setPendingDraft(candidate);
      onAnnounce(dup.message);
      return;
    }

    onSaveReport(candidate);
    onAnnounce('Saved local visible-damage observation draft. Not transmitted to any authority.');
    resetForm();
  };

  const handleUpdateDuplicate = () => {
    const target = duplicateState?.matches?.[0]?.existing;
    if (!target || !pendingDraft) return;
    onUpdateReport(target.id, { ...pendingDraft, id: target.id });
    onAnnounce('Updated the matching local draft instead of creating a duplicate.');
    resetForm();
  };

  const handleSaveAsSeparate = () => {
    if (!pendingDraft) return;
    const suffix = Date.now().toString(36).slice(-4);
    onSaveReport({
      ...pendingDraft,
      id: `${pendingDraft.id}-sep-${suffix}`,
      distinctIncidentConfirmed: true,
    });
    onAnnounce('Saved as a separate local observation draft.');
    resetForm();
  };

  const handleStartEdit = (report) => {
    setEditingId(report.id);
    setForm({
      buildingCategory: report.buildingCategory || '',
      ownershipType: report.ownershipType || '',
      hasOverlappingJurisdiction: Boolean(report.hasOverlappingJurisdiction),
      stateCode: report.stateCode || '',
      precisionLevel: report.precisionLevel || 'area_ward',
      districtOrCity: report.districtOrCity || '',
      coarseLocation: report.localityInput || '',
      latitude: report.coarseCoords ? String(report.coarseCoords.lat) : '',
      longitude: report.coarseCoords ? String(report.coarseCoords.lng) : '',
      observedDate: report.observedDate || referenceDate,
      selectedChecklistIds: report.selectedChecklistIds || [],
      noVisibleDamageConfirmed: Boolean(report.noVisibleDamageConfirmed),
      immediateHazardPresent: Boolean(report.immediateHazardPresent),
      safeExteriorConfirmed: Boolean(report.safeExteriorConfirmed),
      description: report.description || '',
      publicNoticeRef: report.publicNoticeRefMasked || '',
    });
    setDuplicateState(null);
    setPendingDraft(null);
    setErrors({});
    onAnnounce('Loaded local draft into checklist form for editing.');
  };

  const handleBuildExport = (fmt) => {
    setExportFormat(fmt);
    setExportPreview(buildReportExport(reports, fmt, { referenceDate }));
    onAnnounce(`Generated local ${fmt.toUpperCase()} export preview.`);
  };

  const handleDownloadExport = () => {
    const content = exportPreview || buildReportExport(reports, exportFormat, { referenceDate });
    const mime =
      exportFormat === 'json'
        ? 'application/json'
        : exportFormat === 'csv'
          ? 'text/csv;charset=utf-8'
          : 'text/plain;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `earthquake-building-observations-${referenceDate}.${exportFormat}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onAnnounce(`Downloaded local ${exportFormat.toUpperCase()} observation draft.`);
  };

  const errorEntries = Object.entries(errors);

  return (
    <section aria-labelledby="epbh-report-heading">
      <h2 id="epbh-report-heading" className="epbh-section-title">
        Structured Visible-Damage Report Checklist (Local Draft Only)
      </h2>
      <p className="epbh-section-lead">
        Organize exterior observations from a safe public distance to prepare for contacting the
        competent authority. Drafts stay strictly on this device — nothing is transmitted,
        published, or structurally evaluated.
      </p>

      <div className="epbh-banner epbh-banner--info" role="note">
        <h3 className="epbh-banner__title">Privacy &amp; data-minimization guidance</h3>
        <p className="epbh-banner__text">
          Do <strong>not</strong> enter personal names, phone numbers, emails, Aadhaar/PAN/IDs,
          flat/door numbers, victim details, or upload photos here. Any contact numbers, unit
          numbers, PIN codes, or raw GPS strings pasted into notes are automatically redacted.
          Location precision controls let you share only a district, ward/area, landmark, or ~1 km
          grid cell.
        </p>
      </div>

      <form className="epbh-card" onSubmit={handleSubmit} noValidate>
        {errorEntries.length > 0 && (
          <div className="epbh-banner epbh-banner--danger" role="alert" aria-live="assertive">
            <h3 className="epbh-banner__title">
              Incomplete submission — please fix {errorEntries.length}{' '}
              {errorEntries.length === 1 ? 'item' : 'items'}
            </h3>
            <ul className="epbh-list">
              {errorEntries.map(([key, msg]) => (
                <li key={key}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        {warnings.length > 0 && (
          <div className="epbh-banner epbh-banner--warning" role="status" aria-live="polite">
            <h3 className="epbh-banner__title">Safety, privacy &amp; routing notices</h3>
            <ul className="epbh-list">
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {duplicateState && (
          <div className="epbh-banner epbh-banner--warning" role="alert" aria-live="assertive">
            <h3 className="epbh-banner__title">
              {duplicateState.status === 'exact'
                ? 'Exact duplicate draft detected'
                : 'Possible duplicate draft detected'}
            </h3>
            <p className="epbh-banner__text">{duplicateState.message}</p>
            <ul className="epbh-list" style={{ fontSize: '0.87rem' }}>
              {duplicateState.matches.map((m) => (
                <li key={m.reportId}>
                  <strong>{m.existing.buildingCategoryLabel}</strong> — {m.existing.coarseLocation}{' '}
                  ({m.existing.observedDate}) · {m.reason}
                </li>
              ))}
            </ul>
            <div className="epbh-actions">
              <button
                type="button"
                className="epbh-btn epbh-btn--primary"
                onClick={handleUpdateDuplicate}
              >
                Update existing local draft
              </button>
              <button type="button" className="epbh-btn" onClick={handleSaveAsSeparate}>
                Save as separate incident
              </button>
              <button
                type="button"
                className="epbh-btn"
                onClick={() => {
                  setDuplicateState(null);
                  setPendingDraft(null);
                }}
              >
                Keep editing
              </button>
            </div>
          </div>
        )}

        <div className="epbh-grid">
          <div className="epbh-field">
            <label htmlFor="epbh-building-category">Public building type *</label>
            <select
              id="epbh-building-category"
              value={form.buildingCategory}
              onChange={(e) => updateField('buildingCategory', e.target.value)}
              aria-invalid={Boolean(errors.buildingCategory)}
              aria-describedby={errors.buildingCategory ? 'epbh-err-building' : undefined}
              required
            >
              <option value="">Choose building type</option>
              {BUILDING_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            {errors.buildingCategory && (
              <p id="epbh-err-building" className="epbh-field__error">
                {errors.buildingCategory}
              </p>
            )}
          </div>

          <div className="epbh-field">
            <label htmlFor="epbh-ownership-type">Building ownership / local authority *</label>
            <select
              id="epbh-ownership-type"
              value={form.ownershipType}
              onChange={(e) => updateField('ownershipType', e.target.value)}
              aria-invalid={Boolean(errors.ownershipType)}
              aria-describedby={errors.ownershipType ? 'epbh-err-ownership' : undefined}
              required
            >
              <option value="">Choose ownership or &ldquo;Unclear&rdquo;</option>
              {OWNERSHIP_TYPES.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            {errors.ownershipType && (
              <p id="epbh-err-ownership" className="epbh-field__error">
                {errors.ownershipType}
              </p>
            )}
          </div>

          <div className="epbh-field">
            <label htmlFor="epbh-state-code">State / Union Territory *</label>
            <select
              id="epbh-state-code"
              value={form.stateCode}
              onChange={(e) => updateField('stateCode', e.target.value)}
              aria-invalid={Boolean(errors.stateCode)}
              aria-describedby={errors.stateCode ? 'epbh-err-state' : undefined}
              required
            >
              <option value="">Select State / UT</option>
              {STATE_OPTIONS.filter((s) => s.code !== 'ALL').map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
            {errors.stateCode && (
              <p id="epbh-err-state" className="epbh-field__error">
                {errors.stateCode}
              </p>
            )}
          </div>

          <div className="epbh-field">
            <label htmlFor="epbh-observed-date">Date observed *</label>
            <input
              id="epbh-observed-date"
              type="date"
              value={form.observedDate}
              max={referenceDate}
              onChange={(e) => updateField('observedDate', e.target.value)}
              aria-invalid={Boolean(errors.observedDate)}
              aria-describedby={errors.observedDate ? 'epbh-err-date' : undefined}
              required
            />
            {errors.observedDate && (
              <p id="epbh-err-date" className="epbh-field__error">
                {errors.observedDate}
              </p>
            )}
          </div>
        </div>

        <label className="epbh-check" style={{ marginTop: '0.75rem' }}>
          <input
            type="checkbox"
            checked={form.hasOverlappingJurisdiction}
            onChange={(e) => updateField('hasOverlappingJurisdiction', e.target.checked)}
          />
          <span>
            Ownership or authority appears overlapping / disputed (e.g. municipal vs development
            authority, PWD vs school board, or cantonment boundary)
          </span>
        </label>

        <fieldset className="epbh-fieldset" style={{ marginTop: '0.9rem' }}>
          <legend className="epbh-legend">Location precision control (privacy safeguard)</legend>
          <div className="epbh-grid">
            <div className="epbh-field">
              <label htmlFor="epbh-precision">Precision level stored in local draft</label>
              <select
                id="epbh-precision"
                value={form.precisionLevel}
                onChange={(e) => updateField('precisionLevel', e.target.value)}
              >
                {LOCATION_PRECISION_LEVELS.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>
                    {lvl.label}
                  </option>
                ))}
              </select>
              <p className="epbh-field__hint">{selectedPrecision.description}</p>
            </div>

            <div className="epbh-field">
              <label htmlFor="epbh-district">
                District / City {form.precisionLevel === 'district_only' ? '*' : '(general)'}
              </label>
              <input
                id="epbh-district"
                type="text"
                value={form.districtOrCity}
                onChange={(e) => updateField('districtOrCity', e.target.value)}
                placeholder="e.g. Dehradun or Pune"
                aria-invalid={Boolean(errors.districtOrCity)}
                aria-describedby={errors.districtOrCity ? 'epbh-err-district' : undefined}
              />
              {errors.districtOrCity && (
                <p id="epbh-err-district" className="epbh-field__error">
                  {errors.districtOrCity}
                </p>
              )}
            </div>

            {form.precisionLevel !== 'district_only' && (
              <div className="epbh-field">
                <label htmlFor="epbh-coarse-location">
                  {form.precisionLevel === 'approx_landmark'
                    ? 'Nearby public landmark *'
                    : 'General ward / locality / area *'}
                </label>
                <input
                  id="epbh-coarse-location"
                  type="text"
                  value={form.coarseLocation}
                  onChange={(e) => updateField('coarseLocation', e.target.value)}
                  placeholder="Do NOT enter flat/door numbers or personal home address"
                  aria-invalid={Boolean(errors.coarseLocation)}
                  aria-describedby={errors.coarseLocation ? 'epbh-err-loc' : undefined}
                />
                {errors.coarseLocation && (
                  <p id="epbh-err-loc" className="epbh-field__error">
                    {errors.coarseLocation}
                  </p>
                )}
              </div>
            )}

            {form.precisionLevel === 'approx_1km_grid' && (
              <>
                <div className="epbh-field">
                  <label htmlFor="epbh-lat">Latitude (optional, rounded to 2 decimals)</label>
                  <input
                    id="epbh-lat"
                    type="text"
                    inputMode="decimal"
                    value={form.latitude}
                    onChange={(e) => updateField('latitude', e.target.value)}
                    placeholder="e.g. 30.31"
                    aria-invalid={Boolean(errors.coordinates)}
                  />
                </div>
                <div className="epbh-field">
                  <label htmlFor="epbh-lng">Longitude (optional, rounded to 2 decimals)</label>
                  <input
                    id="epbh-lng"
                    type="text"
                    inputMode="decimal"
                    value={form.longitude}
                    onChange={(e) => updateField('longitude', e.target.value)}
                    placeholder="e.g. 78.03"
                    aria-invalid={Boolean(errors.coordinates)}
                  />
                </div>
                {errors.coordinates && (
                  <p className="epbh-field__error" style={{ gridColumn: '1 / -1' }}>
                    {errors.coordinates}
                  </p>
                )}
              </>
            )}
          </div>
        </fieldset>

        <fieldset
          className="epbh-fieldset"
          aria-describedby={errors.checklist ? 'epbh-err-checklist' : undefined}
        >
          <legend className="epbh-legend">
            Visible exterior damage checklist (observation only — NOT an engineering score) *
          </legend>
          {DAMAGE_CHECKLIST_GROUPS.map((group) => (
            <div key={group.id} style={{ marginTop: '0.65rem' }}>
              <h4 style={{ margin: '0 0 0.25rem', fontSize: '0.92rem' }}>{group.title}</h4>
              {group.items.map((item) => (
                <label key={item.id} className="epbh-check">
                  <input
                    type="checkbox"
                    checked={form.selectedChecklistIds.includes(item.id)}
                    onChange={() => toggleChecklist(item.id)}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          ))}
          <label className="epbh-check" style={{ marginTop: '0.75rem', fontWeight: 700 }}>
            <input
              type="checkbox"
              checked={form.noVisibleDamageConfirmed}
              onChange={(e) => {
                const checked = e.target.checked;
                setForm((prev) => ({
                  ...prev,
                  noVisibleDamageConfirmed: checked,
                  selectedChecklistIds: checked ? [] : prev.selectedChecklistIds,
                }));
                setErrors((prev) => {
                  const next = { ...prev };
                  delete next.checklist;
                  return next;
                });
              }}
            />
            <span>
              No visible exterior damage observed from a safe distance (does NOT mean the building
              is structurally safe)
            </span>
          </label>
          {errors.checklist && (
            <p id="epbh-err-checklist" className="epbh-field__error">
              {errors.checklist}
            </p>
          )}
        </fieldset>

        <div className="epbh-grid">
          <div className="epbh-field">
            <label htmlFor="epbh-description">
              Brief factual note (optional, PII auto-redacted)
            </label>
            <textarea
              id="epbh-description"
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Exterior facts only (e.g. 'North gate wall crack visible from footpath'). No names, phones, or unit numbers."
            />
          </div>
          <div className="epbh-field">
            <label htmlFor="epbh-notice-ref">
              Posted notice / closure ref (optional, masked on save)
            </label>
            <input
              id="epbh-notice-ref"
              type="text"
              value={form.publicNoticeRef}
              onChange={(e) => updateField('publicNoticeRef', e.target.value)}
              placeholder="Only last 4 characters are kept"
            />
            <p className="epbh-field__hint">
              Never enter personal application secrets, Aadhaar, or phone numbers.
            </p>
          </div>
        </div>

        <label className="epbh-check" style={{ marginTop: '0.75rem' }}>
          <input
            type="checkbox"
            checked={form.immediateHazardPresent}
            onChange={(e) => updateField('immediateHazardPresent', e.target.checked)}
          />
          <span>
            Active immediate danger appears present (falling debris, gas smell, leaning wall, or
            blocked exit) — I understand I must dial 112 directly.
          </span>
        </label>

        <label className="epbh-check">
          <input
            type="checkbox"
            checked={form.safeExteriorConfirmed}
            onChange={(e) => updateField('safeExteriorConfirmed', e.target.checked)}
            aria-invalid={Boolean(errors.safeExteriorConfirmed)}
          />
          <span>
            <strong>Required safety confirmation:</strong> I observed only from a safe public
            location outside cordons and did not enter a damaged or restricted building.
          </span>
        </label>
        {errors.safeExteriorConfirmed && (
          <p className="epbh-field__error">{errors.safeExteriorConfirmed}</p>
        )}

        <div className="epbh-actions">
          <button type="submit" className="epbh-btn epbh-btn--primary">
            {editingId ? 'Save changes to local draft' : 'Validate & save local draft'}
          </button>
          <button type="button" className="epbh-btn" onClick={resetForm}>
            Reset form
          </button>
        </div>
      </form>

      <div className={`epbh-card ${liveRouting.isUnclear ? 'epbh-card--attention' : ''}`}>
        <div className="epbh-card__head">
          <h3 className="epbh-card__title">Live authority routing preview</h3>
          <span className={liveRouting.isUnclear ? 'epbh-badge epbh-badge--attention' : 'epbh-badge epbh-badge--verified'}>
            {liveRouting.isUnclear ? 'Ownership unclear — verify first' : 'Routed by ownership'}
          </span>
        </div>
        {liveRouting.emergencyDirective && (
          <p className="epbh-field__error" style={{ marginBottom: '0.5rem' }}>
            {liveRouting.emergencyDirective}
          </p>
        )}
        <p style={{ margin: '0 0 0.4rem' }}>
          <strong>Likely authority:</strong> {liveRouting.primaryAuthority}
        </p>
        <ol className="epbh-list" style={{ fontSize: '0.9rem' }}>
          {liveRouting.escalationSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p style={{ margin: '0.5rem 0 0', fontSize: '0.85rem', color: 'var(--epbh-muted)' }}>
          {liveRouting.uncertaintyNote} {liveRouting.noInventedTimelinesNote}
        </p>
      </div>

      <div className="epbh-card">
        <div className="epbh-card__head">
          <h3 className="epbh-card__title">Your local observation drafts ({reports.length})</h3>
          <span className="epbh-badge epbh-badge--out_of_scope">Not transmitted</span>
        </div>
        {reports.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--epbh-muted)' }}>
            No local drafts yet. Saved items stay strictly on this device so sensitive observations
            are never exposed publicly.
          </p>
        ) : (
          <>
            {reports.map((report) => (
              <div
                key={report.id}
                style={{
                  borderTop: '1px solid var(--epbh-border)',
                  paddingTop: '0.75rem',
                  marginTop: '0.75rem',
                }}
              >
                <div className="epbh-card__head">
                  <strong>
                    {report.buildingCategoryLabel} · {report.coarseLocation}
                  </strong>
                  <span style={{ fontSize: '0.82rem', color: 'var(--epbh-muted)' }}>
                    {report.observedDate} · {report.precisionLevel}
                    {report.distinctIncidentConfirmed ? ' · Separate incident confirmed' : ''}
                  </span>
                </div>
                <p style={{ margin: '0.25rem 0', fontSize: '0.88rem' }}>
                  <strong>Ownership:</strong> {report.ownershipLabel}
                  {report.routingSummary?.isUnclear ? ' (unclear — verify custody)' : ''}
                </p>
                <p style={{ margin: '0.25rem 0', fontSize: '0.88rem' }}>
                  <strong>Checklist:</strong>{' '}
                  {report.selectedChecklistLabels?.length > 0
                    ? report.selectedChecklistLabels.join('; ')
                    : 'No visible exterior damage observed from safe distance'}
                </p>
                {report.description && (
                  <p style={{ margin: '0.25rem 0', fontSize: '0.87rem', color: 'var(--epbh-muted)' }}>
                    <strong>Note:</strong> {report.description}
                  </p>
                )}
                {report.publicNoticeRefMasked && (
                  <p style={{ margin: '0.25rem 0', fontSize: '0.85rem', color: 'var(--epbh-muted)' }}>
                    <strong>Notice ref:</strong> {report.publicNoticeRefMasked}
                  </p>
                )}
                <div className="epbh-actions">
                  <button type="button" className="epbh-btn" onClick={() => handleStartEdit(report)}>
                    Edit draft
                  </button>
                  <button
                    type="button"
                    className="epbh-btn epbh-btn--danger"
                    onClick={() => onDeleteReport(report.id)}
                  >
                    Remove draft
                  </button>
                </div>
              </div>
            ))}

            <div className="epbh-actions" style={{ marginTop: '1rem' }}>
              <button type="button" className="epbh-btn" onClick={() => handleBuildExport('txt')}>
                Preview TXT
              </button>
              <button type="button" className="epbh-btn" onClick={() => handleBuildExport('csv')}>
                Preview CSV
              </button>
              <button type="button" className="epbh-btn" onClick={() => handleBuildExport('json')}>
                Preview JSON
              </button>
              <button type="button" className="epbh-btn epbh-btn--primary" onClick={handleDownloadExport}>
                Download {exportFormat.toUpperCase()}
              </button>
            </div>

            {exportPreview && (
              <pre className="epbh-export-preview" tabIndex={0} aria-label="Sanitized export preview">
                {exportPreview}
              </pre>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export function InspectionAndRoutingPanel({ records }) {
  const [ownershipFilter, setOwnershipFilter] = useState('unclear_unknown');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [overlap, setOverlap] = useState(false);

  const routing = useMemo(
    () =>
      resolveAuthorityRouting(
        {
          ownershipType: ownershipFilter,
          stateCode: stateFilter,
          hasOverlappingJurisdiction: overlap,
        },
        records
      ),
    [ownershipFilter, stateFilter, overlap, records]
  );

  return (
    <section aria-labelledby="epbh-channels-heading">
      <h2 id="epbh-channels-heading" className="epbh-section-title">
        Municipal Inspection Channels &amp; Ownership Routing
      </h2>
      <p className="epbh-section-lead">
        Different public buildings are owned and inspected by different authorities. Choose an
        ownership type and State/UT to see the official verification and escalation ladder without
        invented contacts or promised turnaround times.
      </p>

      <div className="epbh-filters">
        <div className="epbh-field">
          <label htmlFor="epbh-route-ownership">Building ownership / manager</label>
          <select
            id="epbh-route-ownership"
            value={ownershipFilter}
            onChange={(e) => setOwnershipFilter(e.target.value)}
          >
            {OWNERSHIP_TYPES.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div className="epbh-field">
          <label htmlFor="epbh-route-state">State / UT</label>
          <select
            id="epbh-route-state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
          >
            {STATE_OPTIONS.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <label className="epbh-check">
          <input
            type="checkbox"
            checked={overlap}
            onChange={(e) => setOverlap(e.target.checked)}
          />
          <span>Overlapping or disputed jurisdiction</span>
        </label>
      </div>

      <div className={`epbh-card ${routing.isUnclear ? 'epbh-card--attention' : ''}`}>
        <div className="epbh-card__head">
          <h3 className="epbh-card__title">{routing.primaryAuthority}</h3>
          <span className={routing.isUnclear ? 'epbh-badge epbh-badge--attention' : 'epbh-badge epbh-badge--verified'}>
            {routing.isUnclear ? 'Verify ownership first' : 'Official channel guidance'}
          </span>
        </div>
        <p style={{ margin: '0 0 0.45rem', fontSize: '0.9rem' }}>{routing.stateNote}</p>
        <ol className="epbh-list">
          {routing.escalationSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p style={{ margin: '0.6rem 0 0', fontSize: '0.88rem' }}>
          <strong>Disclosures &amp; audit records:</strong> {routing.disclosureChannel}
        </p>
        <p style={{ margin: '0.35rem 0 0', fontSize: '0.85rem', color: 'var(--epbh-muted)' }}>
          {routing.uncertaintyNote} {routing.noInventedTimelinesNote}
        </p>
        {routing.linkedResources.length > 0 && (
          <ul className="epbh-list" style={{ marginTop: '0.7rem' }}>
            {routing.linkedResources.map((link) => (
              <li key={link.id}>
                {link.safeUrl ? (
                  <a
                    href={link.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="epbh-link"
                  >
                    {link.title}
                    <span className="epbh-sr-only"> (opens official portal in a new tab)</span>
                  </a>
                ) : (
                  link.title
                )}{' '}
                — <span style={{ color: 'var(--epbh-muted)' }}>{link.jurisdiction} (verified {link.lastVerifiedDate})</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <h3 className="epbh-section-title" style={{ fontSize: '1.1rem', marginTop: '1.25rem' }}>
        All ownership categories at a glance
      </h3>
      <div className="epbh-table-wrap">
        <table className="epbh-table">
          <thead>
            <tr>
              <th scope="col">Ownership category</th>
              <th scope="col">Primary inspection / custody authority</th>
              <th scope="col">Key uncertainty note</th>
            </tr>
          </thead>
          <tbody>
            {OWNERSHIP_TYPES.map((o) => {
              const profile = OWNERSHIP_ROUTING_PROFILES[o.id];
              return (
                <tr key={o.id}>
                  <td><strong>{o.label}</strong></td>
                  <td>{profile.primaryAuthority}</td>
                  <td>{profile.uncertaintyNote}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="epbh-card" style={{ marginTop: '1rem' }}>
        <h3 className="epbh-card__title" style={{ marginBottom: '0.35rem' }}>
          Related Civic Help Setu workflows
        </h3>
        <ul className="epbh-list">
          {RELATED_INTERNAL_ROUTES.map((route) => (
            <li key={route.path}>
              <Link to={route.path} className="epbh-link">
                {route.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function SourcesAndPrivacyPanel({
  records,
  referenceDate,
  consentToStore,
  storageNotice,
  onToggleConsent,
  onClearAll,
}) {
  return (
    <section aria-labelledby="epbh-sources-heading">
      <h2 id="epbh-sources-heading" className="epbh-section-title">
        Source Ownership, Update Process, Limitations &amp; Local Privacy Controls
      </h2>
      <p className="epbh-section-lead">
        Reference date: <strong>{referenceDate}</strong>. All guidance entries list their source
        URL, jurisdiction, and last-verified date so residents and maintainers can audit freshness.
      </p>

      <div className="epbh-card">
        <h3 className="epbh-card__title" style={{ marginBottom: '0.4rem' }}>
          Device storage &amp; privacy control
        </h3>
        <p style={{ margin: '0 0 0.5rem', fontSize: '0.9rem' }}>
          <strong>Current mode:</strong> {storageNotice}
        </p>
        <label className="epbh-check">
          <input
            type="checkbox"
            checked={consentToStore}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>
            Opt in to save sanitized local observation drafts and filters in this browser&rsquo;s{' '}
            <code>localStorage</code> (off by default; never transmitted to any server).
          </span>
        </label>
        <div className="epbh-actions">
          <button type="button" className="epbh-btn epbh-btn--danger" onClick={onClearAll}>
            Clear all local data
          </button>
        </div>
      </div>

      <div className="epbh-grid">
        <div className="epbh-card">
          <h3 className="epbh-card__title" style={{ marginBottom: '0.35rem' }}>
            Source ownership &amp; cadence
          </h3>
          <p style={{ margin: '0 0 0.4rem', fontSize: '0.89rem' }}>
            <strong>Owner:</strong> {SOURCE_OWNERSHIP_METADATA.owner}
          </p>
          <p style={{ margin: '0 0 0.4rem', fontSize: '0.89rem' }}>
            <strong>Status:</strong> {SOURCE_OWNERSHIP_METADATA.authorityStatus}
          </p>
          <ul className="epbh-list" style={{ fontSize: '0.87rem' }}>
            {SOURCE_OWNERSHIP_METADATA.verificationCadence.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="epbh-card">
          <h3 className="epbh-card__title" style={{ marginBottom: '0.35rem' }}>
            Update process &amp; limitations
          </h3>
          <ul className="epbh-list" style={{ fontSize: '0.87rem' }}>
            {SOURCE_OWNERSHIP_METADATA.updateProcess.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <h4 style={{ margin: '0.7rem 0 0.25rem', fontSize: '0.92rem' }}>Known limitations</h4>
          <ul className="epbh-list" style={{ fontSize: '0.86rem' }}>
            {SOURCE_OWNERSHIP_METADATA.limitations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <h3 className="epbh-section-title" style={{ fontSize: '1.1rem', marginTop: '0.75rem' }}>
        Source provenance register ({records.length})
      </h3>
      <div className="epbh-table-wrap">
        <table className="epbh-table">
          <thead>
            <tr>
              <th scope="col">Resource &amp; authority</th>
              <th scope="col">Jurisdiction</th>
              <th scope="col">Last verified</th>
              <th scope="col">Status</th>
              <th scope="col">Official URL</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id}>
                <td>
                  <strong>{r.title}</strong>
                  <br />
                  <span style={{ color: 'var(--epbh-muted)' }}>{r.issuingAuthority}</span>
                </td>
                <td>{r.jurisdiction}</td>
                <td>{r.lastVerifiedDate || 'Missing'}</td>
                <td>
                  <span className={getBadgeClass(r.freshness?.code)}>
                    {r.freshness?.label}
                  </span>
                </td>
                <td>
                  {r.safeUrl ? (
                    <a
                      href={r.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="epbh-link"
                    >
                      {r.safeUrl}
                    </a>
                  ) : (
                    'Withheld / unavailable'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
