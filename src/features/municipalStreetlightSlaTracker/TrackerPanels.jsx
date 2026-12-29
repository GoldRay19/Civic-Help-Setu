/**
 * @file TrackerPanels.jsx
 * @description Accessible, modular UI panels for the Municipal Streetlight
 * Asset Failure, Repair SLA and Repeat-Outage Tracker (#6445).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CLOSURE_EVIDENCE_ITEMS,
  DEPARTMENT_TRACK_OPTIONS,
  FAILURE_TYPES,
  GLOSSARY_TERMS,
  GUIDE_META,
  JURISDICTION_PROFILES,
  LOCALITY_TIER_OPTIONS,
  PRIORITY_CONTEXTS,
  SERVICE_VARIATION_OPTIONS,
  TRACKING_STATUS_OPTIONS,
} from './catalog.js';
import {
  applyClosureEvidenceUpdate,
  evaluateSlaStatus,
  filterSources,
  summarizeSourceHealth,
  validateAndNormalizeAssetReport,
} from './engine.js';
import { inspectPrivacyFindings, maskAcknowledgementRef } from './privacy.js';

function getLabel(list, id, fallback = 'Unspecified') {
  return list.find((item) => item.id === id)?.label || fallback;
}

export function StatusBadge({ variant = 'neutral', text }) {
  return <span className={`msl-badge msl-badge--${variant}`}>{text}</span>;
}

export function DisclaimerBanner() {
  return (
    <section
      className="msl-banner msl-banner--disclaimer"
      aria-label="Independent platform disclaimer"
    >
      <p className="msl-banner__title">
        Independent Civic Guide — No Live Government Integration
      </p>
      <p>
        This tracker does <strong>not</strong> submit complaints to any municipality,
        dispatch repair crews, sync live ticket status, or certify legal/technical
        eligibility. Time-sensitive claims link to dated official sources; local entries
        use masked references and stay only on your device if you opt in.
      </p>
    </section>
  );
}

export function UrgentHazardBanner({ helpline }) {
  return (
    <section
      className="msl-banner msl-banner--hazard"
      role="alert"
      aria-live="assertive"
    >
      <p className="msl-banner__title">
        <StatusBadge variant="emergency_immediate" text="[URGENT SAFETY]" />{' '}
        Electrical or Structural Hazard Selected
      </p>
      <p>
        Stay away from exposed wiring, sparks, leaning/fallen poles, or standing water
        around metal poles. Call <strong>112</strong> (emergency) and your local power
        fault desk (commonly <strong>1912</strong> — confirm locally; {helpline})
        directly. Do not wait for an online form or touch the pole to read a code.
      </p>
    </section>
  );
}

export function ProvenanceBar({ plan, referenceDate }) {
  return (
    <section className="msl-provenance" aria-label="Point-of-use provenance">
      <div className="msl-provenance__row">
        <StatusBadge
          variant={plan.jurisdiction.coverageStatus === 'verified' ? 'verified' : plan.jurisdiction.coverageStatus}
          text={
            plan.jurisdiction.coverageStatus === 'verified'
              ? '[VERIFIED REF]'
              : plan.jurisdiction.coverageStatus === 'conflicting'
                ? '[CONFLICT]'
                : '[INCOMPLETE]'
          }
        />
        <strong>{plan.jurisdiction.name}</strong>
        <span>Reference date: {referenceDate}</span>
        <span>
          SLA source last verified:{' '}
          <strong>{plan.slaDisclosure.lastVerifiedDate || 'MISSING'}</strong>
        </span>
      </div>
      {plan.nonSubstitutionWarning && (
        <p style={{ margin: '0.45rem 0 0', fontWeight: 600 }}>
          {plan.nonSubstitutionWarning}
        </p>
      )}
    </section>
  );
}

export function AuthorityAndStepsPanel({ plan }) {
  const [checkedPrep, setCheckedPrep] = useState([]);

  const togglePrep = (id) => {
    setCheckedPrep((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div>
      <section className="msl-card" aria-labelledby="msl-authority-heading">
        <h2 id="msl-authority-heading" className="msl-card__title">
          Identified Authority &amp; Ward Ownership
        </h2>
        <p className="msl-card__subtitle">
          Based on your selected jurisdiction, locality tier, and department track.
          Verify physical pole ownership before escalating across agencies.
        </p>

        <div className="msl-grid msl-grid--2">
          <div className="msl-item">
            <h3 className="msl-item__title">Municipal / Local Context</h3>
            <p>{plan.jurisdiction.municipalBody}</p>
            {plan.districtLabel && (
              <p className="msl-hint">District / locality note: {plan.districtLabel}</p>
            )}
            <p className="msl-hint">Helpline: {plan.jurisdiction.helpline}</p>
            <p className="msl-hint">Fees: {plan.jurisdiction.feeNote}</p>
            <p className="msl-hint">{plan.jurisdiction.ownershipNote}</p>
          </div>

          <div className="msl-item">
            <h3 className="msl-item__title">Asset / Department Track</h3>
            <p>
              <strong>{plan.department.authorityLabel}</strong>
            </p>
            <p className="msl-hint">{plan.department.ownershipHint}</p>
            <p className="msl-hint">Locality tier: {plan.localityTier.label}</p>
            <p className="msl-hint">Service goal: {plan.serviceVariation.goal}</p>
          </div>
        </div>

        <div className="msl-toolbar__group" style={{ marginTop: '0.9rem' }}>
          {plan.primaryPortalSafe && (
            <a
              className="msl-btn msl-btn--primary"
              href={plan.primaryPortalSafe}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Official Portal (External)
            </a>
          )}
          {plan.statusPortalSafe && (
            <a
              className="msl-btn"
              href={plan.statusPortalSafe}
              target="_blank"
              rel="noopener noreferrer"
            >
              Check Official Status Portal (External)
            </a>
          )}
        </div>
      </section>

      <section className="msl-card" aria-labelledby="msl-sla-heading">
        <div className="msl-item__header">
          <h2 id="msl-sla-heading" className="msl-card__title" style={{ margin: 0 }}>
            Service Deadline (SLA) Reference
          </h2>
          <StatusBadge
            variant={
              plan.slaDisclosure.freshnessBadge === '[VERIFIED]'
                ? 'verified'
                : 'incomplete'
            }
            text={plan.slaDisclosure.freshnessBadge}
          />
        </div>
        <p>
          <strong>{plan.slaDisclosure.label}</strong>
        </p>
        <p>{plan.slaDisclosure.detail}</p>
        <div className="msl-meta">
          <span>Source: {plan.slaDisclosure.sourceTitle}</span>
          <span>
            Last verified: {plan.slaDisclosure.lastVerifiedDate || 'Missing date'}
          </span>
          {plan.slaDisclosure.isSourceClickable && plan.slaDisclosure.sourceUrl && (
            <a
              className="msl-link"
              href={plan.slaDisclosure.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              View Official Source
            </a>
          )}
        </div>
      </section>

      <section className="msl-card" aria-labelledby="msl-steps-heading">
        <h2 id="msl-steps-heading" className="msl-card__title">
          Plain-Language Steps to Follow
        </h2>
        <ol className="msl-ordered">
          {plan.actionSteps.map((step, index) => (
            <li key={`step-${index}`}>{step}</li>
          ))}
        </ol>
      </section>

      <section className="msl-card" aria-labelledby="msl-docs-heading">
        <h2 id="msl-docs-heading" className="msl-card__title">
          Minimal Facts &amp; Documents Checklist ({checkedPrep.length}/
          {plan.requiredPreparation.length} checked)
        </h2>
        <p className="msl-card__subtitle">
          Prepare these facts before visiting the official portal. No personal IDs,
          home door numbers, or photo uploads are required here.
        </p>
        <div className="msl-checklist">
          {plan.requiredPreparation.map((item) => (
            <label key={item.id} className="msl-check-row">
              <input
                type="checkbox"
                checked={checkedPrep.includes(item.id)}
                onChange={() => togglePrep(item.id)}
              />
              <span>
                <strong>
                  {item.label}
                  {item.required ? ' (Recommended)' : ' (Optional)'}
                </strong>
                <br />
                <span className="msl-hint">{item.detail}</span>
              </span>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ReportBuilderPanel({ context, referenceDate, onAddRecord }) {
  const [wardLabel, setWardLabel] = useState('');
  const [corridorLabel, setCorridorLabel] = useState('');
  const [landmarkNote, setLandmarkNote] = useState('');
  const [assetCode, setAssetCode] = useState('');
  const [darkPoleCount, setDarkPoleCount] = useState('1');
  const [observedDate, setObservedDate] = useState(referenceDate);
  const [reportedDate, setReportedDate] = useState('');
  const [acknowledgementRef, setAcknowledgementRef] = useState('');
  const [officialReceiptDueDate, setOfficialReceiptDueDate] = useState('');
  const [wardOwnershipVerified, setWardOwnershipVerified] = useState(false);
  const [summaryNote, setSummaryNote] = useState('');
  const [errors, setErrors] = useState({});
  const [warnings, setWarnings] = useState([]);
  const [savedNotice, setSavedNotice] = useState('');

  const liveNotePrivacy = useMemo(
    () => inspectPrivacyFindings(summaryNote),
    [summaryNote]
  );
  const liveMaskedAck = useMemo(
    () => maskAcknowledgementRef(acknowledgementRef),
    [acknowledgementRef]
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    setSavedNotice('');

    const result = validateAndNormalizeAssetReport(
      {
        jurisdictionId: context.jurisdictionId,
        districtLabel: context.districtLabel,
        localityTierId: context.localityTierId,
        departmentTrackId: context.departmentTrackId,
        serviceVariationId: context.serviceVariationId,
        failureTypeId: context.failureTypeId,
        priorityContextId: context.priorityContextId,
        wardLabel,
        corridorLabel,
        landmarkNote,
        assetCode,
        darkPoleCount,
        observedDate,
        reportedDate,
        acknowledgementRef,
        officialReceiptDueDate,
        wardOwnershipVerified,
        summaryNote,
      },
      referenceDate
    );

    if (!result.valid) {
      setErrors(result.errors);
      setWarnings(result.privacyWarnings);
      return;
    }

    setErrors({});
    setWarnings(result.privacyWarnings);
    onAddRecord(result.record);
    setSavedNotice(
      `Local draft added for ${result.record.wardLabel} — ${result.record.corridorLabel} (${result.record.maskedAckRef || 'no acknowledgement ref'}). Nothing was submitted to any government portal.`
    );
    setWardLabel('');
    setCorridorLabel('');
    setLandmarkNote('');
    setAssetCode('');
    setDarkPoleCount('1');
    setReportedDate('');
    setAcknowledgementRef('');
    setOfficialReceiptDueDate('');
    setWardOwnershipVerified(false);
    setSummaryNote('');
  };

  return (
    <section className="msl-card" aria-labelledby="msl-builder-heading">
      <h2 id="msl-builder-heading" className="msl-card__title">
        Prepare Local Streetlight Report Draft
      </h2>
      <p className="msl-card__subtitle">
        Creates a privacy-scrubbed local tracking entry (<strong>not</strong> an official
        government submission). File/photo/EXIF uploads are intentionally disabled to
        prevent accidental location or identity exposure.
      </p>

      {savedNotice && (
        <div className="msl-feedback" role="status" aria-live="polite">
          {savedNotice}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="msl-banner msl-banner--privacy" role="status" aria-live="polite">
          <p className="msl-banner__title">Privacy Masking Applied</p>
          <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.25rem' }}>
            {warnings.map((w, idx) => (
              <li key={`pw-${idx}`}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {errors.general && (
        <p className="msl-error" role="alert">
          {errors.general}
        </p>
      )}
      {errors.uploads && (
        <p className="msl-error" role="alert">
          {errors.uploads}
        </p>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="msl-grid msl-grid--2">
          <div className="msl-field">
            <label htmlFor="msl-ward" className="msl-label">
              Ward / Zone / Panchayat *
            </label>
            <input
              id="msl-ward"
              className="msl-input"
              type="text"
              value={wardLabel}
              onChange={(e) => setWardLabel(e.target.value)}
              placeholder="e.g., Ward 14 or Zone B"
              aria-invalid={Boolean(errors.wardLabel)}
              aria-describedby={errors.wardLabel ? 'msl-ward-err' : undefined}
              required
            />
            {errors.wardLabel && (
              <span id="msl-ward-err" className="msl-error" role="alert">
                {errors.wardLabel}
              </span>
            )}
          </div>

          <div className="msl-field">
            <label htmlFor="msl-corridor" className="msl-label">
              Public Street / Corridor Name *
            </label>
            <input
              id="msl-corridor"
              className="msl-input"
              type="text"
              value={corridorLabel}
              onChange={(e) => setCorridorLabel(e.target.value)}
              placeholder="e.g., Canal Access Road"
              aria-invalid={Boolean(errors.corridorLabel)}
              aria-describedby={errors.corridorLabel ? 'msl-corridor-err' : undefined}
              required
            />
            {errors.corridorLabel && (
              <span id="msl-corridor-err" className="msl-error" role="alert">
                {errors.corridorLabel}
              </span>
            )}
          </div>

          <div className="msl-field">
            <label htmlFor="msl-asset-code" className="msl-label">
              Public Pole / Feeder / High-Mast Code (Optional)
            </label>
            <input
              id="msl-asset-code"
              className="msl-input"
              type="text"
              value={assetCode}
              onChange={(e) => setAssetCode(e.target.value)}
              placeholder="e.g., W14-P08 or FDR-12"
              aria-invalid={Boolean(errors.assetCode)}
              aria-describedby={errors.assetCode ? 'msl-asset-err' : 'msl-asset-hint'}
            />
            <span id="msl-asset-hint" className="msl-hint">
              Enter only painted public asset stencils — never phones or IDs.
            </span>
            {errors.assetCode && (
              <span id="msl-asset-err" className="msl-error" role="alert">
                {errors.assetCode}
              </span>
            )}
          </div>

          <div className="msl-field">
            <label htmlFor="msl-pole-count" className="msl-label">
              Consecutive Dark Poles *
            </label>
            <input
              id="msl-pole-count"
              className="msl-input"
              type="number"
              min="1"
              max="500"
              value={darkPoleCount}
              onChange={(e) => setDarkPoleCount(e.target.value)}
              aria-invalid={Boolean(errors.darkPoleCount)}
              aria-describedby={errors.darkPoleCount ? 'msl-pole-err' : undefined}
            />
            {errors.darkPoleCount && (
              <span id="msl-pole-err" className="msl-error" role="alert">
                {errors.darkPoleCount}
              </span>
            )}
          </div>

          <div className="msl-field">
            <label htmlFor="msl-landmark" className="msl-label">
              Nearest Public Landmark (Optional)
            </label>
            <input
              id="msl-landmark"
              className="msl-input"
              type="text"
              value={landmarkNote}
              onChange={(e) => setLandmarkNote(e.target.value)}
              placeholder="e.g., School gate to bus stop"
            />
            <span className="msl-hint">Avoid private flat or door numbers.</span>
          </div>

          <div className="msl-field">
            <label htmlFor="msl-observed-date" className="msl-label">
              Date Observed *
            </label>
            <input
              id="msl-observed-date"
              className="msl-input"
              type="date"
              value={observedDate}
              onChange={(e) => setObservedDate(e.target.value)}
              aria-invalid={Boolean(errors.observedDate)}
              aria-describedby={errors.observedDate ? 'msl-obs-err' : undefined}
              required
            />
            {errors.observedDate && (
              <span id="msl-obs-err" className="msl-error" role="alert">
                {errors.observedDate}
              </span>
            )}
          </div>

          <div className="msl-field">
            <label htmlFor="msl-reported-date" className="msl-label">
              Official Filing Date (Optional)
            </label>
            <input
              id="msl-reported-date"
              className="msl-input"
              type="date"
              value={reportedDate}
              onChange={(e) => setReportedDate(e.target.value)}
              aria-invalid={Boolean(errors.reportedDate)}
              aria-describedby={errors.reportedDate ? 'msl-rep-err' : undefined}
            />
            {errors.reportedDate && (
              <span id="msl-rep-err" className="msl-error" role="alert">
                {errors.reportedDate}
              </span>
            )}
          </div>

          <div className="msl-field">
            <label htmlFor="msl-ack-ref" className="msl-label">
              Official Acknowledgement / Docket Ref (Masked Automatically)
            </label>
            <input
              id="msl-ack-ref"
              className="msl-input"
              type="text"
              value={acknowledgementRef}
              onChange={(e) => setAcknowledgementRef(e.target.value)}
              placeholder="Will be stored as [MASKED_ACK:***XYZ]"
            />
            {liveMaskedAck && (
              <span className="msl-hint">
                Stored preview: <strong>{liveMaskedAck}</strong>
              </span>
            )}
          </div>

          <div className="msl-field">
            <label htmlFor="msl-due-date" className="msl-label">
              Official Receipt Deadline Date (Optional)
            </label>
            <input
              id="msl-due-date"
              className="msl-input"
              type="date"
              value={officialReceiptDueDate}
              onChange={(e) => setOfficialReceiptDueDate(e.target.value)}
              aria-invalid={Boolean(errors.officialReceiptDueDate)}
              aria-describedby={errors.officialReceiptDueDate ? 'msl-due-err' : 'msl-due-hint'}
            />
            <span id="msl-due-hint" className="msl-hint">
              Enter only the due date stated on your real receipt — we never invent SLAs.
            </span>
            {errors.officialReceiptDueDate && (
              <span id="msl-due-err" className="msl-error" role="alert">
                {errors.officialReceiptDueDate}
              </span>
            )}
          </div>

          <div className="msl-field" style={{ justifyContent: 'center' }}>
            <label className="msl-check-row">
              <input
                type="checkbox"
                checked={wardOwnershipVerified}
                onChange={(e) => setWardOwnershipVerified(e.target.checked)}
              />
              <span>
                <strong>I confirmed which agency owns this pole / road</strong>
              </span>
            </label>
          </div>

          <div className="msl-field msl-field--full">
            <label htmlFor="msl-summary-note" className="msl-label">
              Objective Observation Note (Privacy-Scrubbed Before Saving)
            </label>
            <textarea
              id="msl-summary-note"
              className="msl-textarea"
              value={summaryNote}
              onChange={(e) => setSummaryNote(e.target.value)}
              placeholder="Describe the outage objectively without names, phone numbers, email, Aadhaar, GPS, or house numbers."
            />
            {liveNotePrivacy.changed && (
              <span className="msl-hint">
                Will scrub ({liveNotePrivacy.findings.join(', ')}):{' '}
                <strong>{liveNotePrivacy.sanitized}</strong>
              </span>
            )}
          </div>
        </div>

        <div className="msl-toolbar__group" style={{ marginTop: '1rem' }}>
          <button type="submit" className="msl-btn msl-btn--primary">
            Add Privacy-Safe Local Draft
          </button>
          <span className="msl-hint">
            Uses current top context:{' '}
            {getLabel(JURISDICTION_PROFILES.map((j) => ({ id: j.id, label: j.stateLabel })), context.jurisdictionId)} ·{' '}
            {getLabel(FAILURE_TYPES, context.failureTypeId)} ·{' '}
            {getLabel(DEPARTMENT_TRACK_OPTIONS, context.departmentTrackId)}
          </span>
        </div>
      </form>
    </section>
  );
}

export function SlaTrackerPanel({
  records,
  summary,
  referenceDate,
  onUpdateRecord,
  onDeleteRecord,
  onLoadSamples,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [nextStatus, setNextStatus] = useState('closed_pending_check');
  const [eventDate, setEventDate] = useState(referenceDate);
  const [evidenceIds, setEvidenceIds] = useState([]);
  const [closureNote, setClosureNote] = useState('');
  const [closureErrors, setClosureErrors] = useState({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records
      .map((record) => ({
        record,
        sla: evaluateSlaStatus(record, referenceDate),
      }))
      .filter(({ record, sla }) => {
        if (kindFilter !== 'all' && record.dataKind !== kindFilter) return false;
        if (statusFilter !== 'all' && sla.status !== statusFilter) return false;
        if (q) {
          const hay = `${record.wardLabel} ${record.corridorLabel} ${record.assetCode} ${record.districtLabel} ${record.summaryNote}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [records, referenceDate, kindFilter, statusFilter, query]);

  const openClosureEditor = (record) => {
    setEditingId(record.id);
    setNextStatus(
      record.trackingStatus === 'closed_pending_check'
        ? 'closed_verified'
        : 'closed_pending_check'
    );
    setEventDate(referenceDate);
    setEvidenceIds([]);
    setClosureNote('');
    setClosureErrors({});
  };

  const toggleEvidence = (id) => {
    setEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const submitClosureUpdate = (record) => {
    const result = applyClosureEvidenceUpdate(
      record,
      { nextStatus, eventDate, evidenceIds, note: closureNote },
      referenceDate
    );
    if (!result.valid) {
      setClosureErrors(result.errors);
      return;
    }
    onUpdateRecord(result.record);
    setEditingId(null);
    setClosureErrors({});
  };

  return (
    <div>
      <div className="msl-metrics" aria-label="Tracker summary counts">
        <div className="msl-metric">
          <div className="msl-metric__value">{summary.total}</div>
          <div className="msl-metric__label">Total Records</div>
        </div>
        <div className="msl-metric">
          <div className="msl-metric__value">{summary.overdue}</div>
          <div className="msl-metric__label">Overdue Receipt SLA</div>
        </div>
        <div className="msl-metric">
          <div className="msl-metric__value">{summary.repeatHotspots}</div>
          <div className="msl-metric__label">Repeat Hotspots</div>
        </div>
        <div className="msl-metric">
          <div className="msl-metric__value">{summary.prematureClosures}</div>
          <div className="msl-metric__label">Premature Closures</div>
        </div>
        <div className="msl-metric">
          <div className="msl-metric__value">{summary.unverifiedOwnership}</div>
          <div className="msl-metric__label">Unverified Ownership</div>
        </div>
      </div>

      <section className="msl-card" aria-labelledby="msl-tracker-heading">
        <div className="msl-item__header">
          <div>
            <h2 id="msl-tracker-heading" className="msl-card__title" style={{ margin: 0 }}>
              Acknowledgement, SLA &amp; Closure Evidence Tracker
            </h2>
            <p className="msl-card__subtitle" style={{ marginTop: '0.25rem' }}>
              All entries tagged <strong>[SAMPLE]</strong> are fictional synthetic demos.
              Live government status is never fetched.
            </p>
          </div>
          <button type="button" className="msl-btn msl-btn--small" onClick={onLoadSamples}>
            Reload Sample Records
          </button>
        </div>

        <div className="msl-grid msl-grid--3" style={{ marginBottom: '1rem' }}>
          <div className="msl-field">
            <label htmlFor="msl-filter-status" className="msl-label">
              SLA / Closure Status
            </label>
            <select
              id="msl-filter-status"
              className="msl-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="overdue">Overdue receipt SLA</option>
              <option value="due_soon">Due soon</option>
              <option value="on_track">On track</option>
              <option value="no_sla_verified">Unverified / missing receipt SLA</option>
              <option value="emergency_immediate">Urgent electrical hazard</option>
              <option value="closed_pending_check">Marked closed — awaiting check</option>
              <option value="closed_verified">Closure verified locally</option>
              <option value="premature_closure">Reopened / premature closure</option>
            </select>
          </div>

          <div className="msl-field">
            <label htmlFor="msl-filter-kind" className="msl-label">
              Record Origin
            </label>
            <select
              id="msl-filter-kind"
              className="msl-select"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
            >
              <option value="all">Samples + Local drafts</option>
              <option value="local_draft">Local drafts only</option>
              <option value="synthetic_sample">Synthetic samples only</option>
            </select>
          </div>

          <div className="msl-field">
            <label htmlFor="msl-filter-query" className="msl-label">
              Search Ward / Street / Pole Code
            </label>
            <input
              id="msl-filter-query"
              className="msl-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Ward 14 or DEMO-W14"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching streetlight records"
            message="Try clearing filters, adding a local draft in tab 2, or reloading the synthetic sample dataset."
            actionLabel="Reset Filters"
            onAction={() => {
              setStatusFilter('all');
              setKindFilter('all');
              setQuery('');
            }}
            compact
          />
        ) : (
          <ul className="msl-list">
            {filtered.map(({ record, sla }) => (
              <li key={record.id} className="msl-item">
                <div className="msl-item__header">
                  <div>
                    <h3 className="msl-item__title">
                      {record.corridorLabel} — {record.wardLabel}
                    </h3>
                    <div className="msl-meta">
                      <span>Asset: {record.assetCode || 'None recorded'}</span>
                      <span>Ack: {record.maskedAckRef || 'Not recorded'}</span>
                      <span>Dark poles: {record.darkPoleCount}</span>
                      <span>Observed: {record.observedDate || 'n/a'}</span>
                      <span>
                        Receipt due: {record.officialReceiptDueDate || 'Not provided'}
                      </span>
                    </div>
                  </div>
                  <div className="msl-toolbar__group">
                    <StatusBadge
                      variant={record.dataKind === 'synthetic_sample' ? 'sample' : 'draft'}
                      text={record.dataKind === 'synthetic_sample' ? '[SAMPLE]' : '[LOCAL DRAFT]'}
                    />
                    <StatusBadge variant={sla.status} text={sla.badgeText} />
                  </div>
                </div>

                <p style={{ margin: '0.25rem 0' }}>{sla.explanation}</p>
                {record.summaryNote && (
                  <p className="msl-hint" style={{ margin: '0.25rem 0' }}>
                    {record.summaryNote}
                  </p>
                )}

                <div className="msl-meta">
                  <span>
                    Department: {getLabel(DEPARTMENT_TRACK_OPTIONS, record.departmentTrackId)}
                  </span>
                  <span>
                    Ownership verified: {record.wardOwnershipVerified ? 'Yes' : 'No (verify)'}
                  </span>
                  <span>
                    Status: {getLabel(TRACKING_STATUS_OPTIONS, record.trackingStatus)}
                  </span>
                  <span>
                    Context: {getLabel(PRIORITY_CONTEXTS, record.priorityContextId)}
                  </span>
                </div>

                {record.closureEvents?.length > 0 && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <strong style={{ fontSize: '0.84rem' }}>Closure / Reopen Timeline:</strong>
                    <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.25rem', fontSize: '0.84rem' }}>
                      {record.closureEvents.map((ev) => (
                        <li key={ev.id}>
                          {ev.eventDate} — {getLabel(TRACKING_STATUS_OPTIONS, ev.status)}
                          {ev.evidenceIds?.length > 0
                            ? ` (${ev.evidenceIds.length} evidence check(s))`
                            : ''}
                          {ev.note ? `: ${ev.note}` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="msl-toolbar__group" style={{ marginTop: '0.65rem' }}>
                  <button
                    type="button"
                    className="msl-btn msl-btn--small"
                    onClick={() =>
                      editingId === record.id
                        ? setEditingId(null)
                        : openClosureEditor(record)
                    }
                  >
                    {editingId === record.id
                      ? 'Close Evidence Editor'
                      : 'Update Closure Evidence / Reopen'}
                  </button>
                  {record.dataKind === 'local_draft' && (
                    <button
                      type="button"
                      className="msl-btn msl-btn--small msl-btn--danger"
                      onClick={() => onDeleteRecord(record.id)}
                    >
                      Delete Local Draft
                    </button>
                  )}
                </div>

                {editingId === record.id && (
                  <div className="msl-closure-form">
                    <div className="msl-grid msl-grid--2">
                      <div className="msl-field">
                        <label
                          htmlFor={`msl-next-status-${record.id}`}
                          className="msl-label"
                        >
                          Next Status
                        </label>
                        <select
                          id={`msl-next-status-${record.id}`}
                          className="msl-select"
                          value={nextStatus}
                          onChange={(e) => setNextStatus(e.target.value)}
                        >
                          <option value="closed_pending_check">
                            Marked Closed — Awaiting Dusk Check
                          </option>
                          <option value="closed_verified">
                            Closure Evidence Checked Locally
                          </option>
                          <option value="reopened_repeat">
                            Reopened / Premature Closure / Repeat Failure
                          </option>
                        </select>
                      </div>

                      <div className="msl-field">
                        <label
                          htmlFor={`msl-event-date-${record.id}`}
                          className="msl-label"
                        >
                          Event Date
                        </label>
                        <input
                          id={`msl-event-date-${record.id}`}
                          className="msl-input"
                          type="date"
                          value={eventDate}
                          onChange={(e) => setEventDate(e.target.value)}
                        />
                        {closureErrors.eventDate && (
                          <span className="msl-error" role="alert">
                            {closureErrors.eventDate}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="msl-checklist" style={{ marginTop: '0.6rem' }}>
                      {CLOSURE_EVIDENCE_ITEMS.map((item) => (
                        <label key={item.id} className="msl-check-row">
                          <input
                            type="checkbox"
                            checked={evidenceIds.includes(item.id)}
                            onChange={() => toggleEvidence(item.id)}
                          />
                          <span>
                            <strong>{item.label}</strong> —{' '}
                            <span className="msl-hint">{item.detail}</span>
                          </span>
                        </label>
                      ))}
                      {closureErrors.evidenceIds && (
                        <span className="msl-error" role="alert">
                          {closureErrors.evidenceIds}
                        </span>
                      )}
                    </div>

                    <div className="msl-field" style={{ marginTop: '0.5rem' }}>
                      <label htmlFor={`msl-closure-note-${record.id}`} className="msl-label">
                        Closure or Reopen Note (Privacy-Scrubbed)
                      </label>
                      <input
                        id={`msl-closure-note-${record.id}`}
                        className="msl-input"
                        type="text"
                        value={closureNote}
                        onChange={(e) => setClosureNote(e.target.value)}
                        placeholder="e.g., Still dark after sunset on second night"
                      />
                      {closureErrors.note && (
                        <span className="msl-error" role="alert">
                          {closureErrors.note}
                        </span>
                      )}
                    </div>

                    <div className="msl-toolbar__group" style={{ marginTop: '0.65rem' }}>
                      <button
                        type="button"
                        className="msl-btn msl-btn--primary msl-btn--small"
                        onClick={() => submitClosureUpdate(record)}
                      >
                        Save Status Update
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function RepeatOutagePanel({ clusters }) {
  return (
    <section className="msl-card" aria-labelledby="msl-repeat-heading">
      <h2 id="msl-repeat-heading" className="msl-card__title">
        Repeat-Outage, Dark-Stretch &amp; Premature-Closure Analysis
      </h2>
      <p className="msl-card__subtitle">
        Groups entries locally by exact public asset stencil (within the same
        jurisdiction) or by <strong>ward + normalized street/corridor</strong>. Identical
        street names in different wards (for example, two &ldquo;Station Road&rdquo;
        entries) are deliberately kept separate.
      </p>

      {clusters.length === 0 ? (
        <EmptyState
          title="No repeat outages or dark stretches flagged"
          message={`No asset or ward corridor currently shows 2+ failures within ${GUIDE_META.repeatWindowDays} days, 3+ consecutive dark poles, or a premature closure.`}
          compact
        />
      ) : (
        <ul className="msl-list">
          {clusters.map((cluster) => (
            <li key={cluster.groupKey} className="msl-item">
              <div className="msl-item__header">
                <div>
                  <h3 className="msl-item__title">{cluster.label}</h3>
                  <div className="msl-meta">
                    <span>
                      Match basis:{' '}
                      {cluster.matchBasis === 'exact_asset_code'
                        ? 'Exact public asset code'
                        : 'Ward + corridor name'}
                    </span>
                    <span>
                      {cluster.reportsInWindow} report(s) within {cluster.repeatWindowDays} days
                    </span>
                    <span>Peak dark poles: {cluster.totalDarkPolesPeak}</span>
                    {cluster.shortestGapDays !== null && (
                      <span>Shortest gap between outages: {cluster.shortestGapDays} day(s)</span>
                    )}
                    {cluster.priorClosureToRefailureDays !== null && (
                      <span>
                        Re-failed {cluster.priorClosureToRefailureDays} day(s) after prior closure
                      </span>
                    )}
                  </div>
                </div>
                <div className="msl-toolbar__group">
                  {cluster.hasSyntheticSample && (
                    <StatusBadge variant="sample" text="[SAMPLE]" />
                  )}
                  {cluster.prematureClosureDetected && (
                    <StatusBadge variant="premature_closure" text="[PREMATURE CLOSURE]" />
                  )}
                  {cluster.isRepeat && (
                    <StatusBadge variant="overdue" text="[REPEAT OUTAGE]" />
                  )}
                  {cluster.isDarkStretch && (
                    <StatusBadge variant="due_soon" text="[DARK STRETCH]" />
                  )}
                </div>
              </div>

              <div className="msl-meta">
                <span>
                  Masked refs:{' '}
                  {cluster.maskedRefs.length ? cluster.maskedRefs.join(', ') : 'None recorded'}
                </span>
              </div>
              <ol className="msl-ordered" style={{ fontSize: '0.86rem' }}>
                {cluster.timeline.map((step) => (
                  <li key={step.id}>
                    {step.observedDate} — {getLabel(TRACKING_STATUS_OPTIONS, step.trackingStatus)} ·{' '}
                    {step.darkPoleCount} pole(s) · {step.maskedAckRef || 'no ref'}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SourcesPanel({ sources, jurisdictionId, referenceDate }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [scopeFilter, setScopeFilter] = useState('all');
  const [query, setQuery] = useState('');

  const health = useMemo(
    () => summarizeSourceHealth(sources, referenceDate),
    [sources, referenceDate]
  );

  const filtered = useMemo(
    () =>
      filterSources(
        sources,
        {
          jurisdictionId: scopeFilter === 'selected' ? jurisdictionId : 'all',
          statusFilter,
          query,
        },
        referenceDate
      ),
    [sources, scopeFilter, jurisdictionId, statusFilter, query, referenceDate]
  );

  return (
    <section className="msl-card" aria-labelledby="msl-sources-heading">
      <h2 id="msl-sources-heading" className="msl-card__title">
        Official Sources, Freshness &amp; Availability
      </h2>
      <p className="msl-card__subtitle">
        Every time-sensitive reference is traceable to its authority, HTTPS government
        URL, jurisdiction scope, and verification date. Records older than{' '}
        {GUIDE_META.staleThresholdDays} days are flagged <strong>[STALE]</strong>;
        unavailable sources suppress clickable links and display fallback actions.
      </p>

      <div className="msl-metrics" aria-label="Source health summary">
        <div className="msl-metric">
          <div className="msl-metric__value">{health.verified}</div>
          <div className="msl-metric__label">Verified Current</div>
        </div>
        <div className="msl-metric">
          <div className="msl-metric__value">{health.incomplete}</div>
          <div className="msl-metric__label">Incomplete Details</div>
        </div>
        <div className="msl-metric">
          <div className="msl-metric__value">{health.stale}</div>
          <div className="msl-metric__label">Stale (&gt;{GUIDE_META.staleThresholdDays}d)</div>
        </div>
        <div className="msl-metric">
          <div className="msl-metric__value">{health.conflicting}</div>
          <div className="msl-metric__label">Conflicting</div>
        </div>
        <div className="msl-metric">
          <div className="msl-metric__value">
            {health.unavailable + health.missing_date}
          </div>
          <div className="msl-metric__label">Unavailable / Undated</div>
        </div>
      </div>

      <div className="msl-grid msl-grid--3" style={{ marginBottom: '1rem' }}>
        <div className="msl-field">
          <label htmlFor="msl-src-scope" className="msl-label">
            Jurisdiction Scope
          </label>
          <select
            id="msl-src-scope"
            className="msl-select"
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
          >
            <option value="all">All jurisdictions ({sources.length})</option>
            <option value="selected">Selected jurisdiction only</option>
          </select>
        </div>

        <div className="msl-field">
          <label htmlFor="msl-src-status" className="msl-label">
            Freshness Status
          </label>
          <select
            id="msl-src-status"
            className="msl-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="incomplete">Incomplete</option>
            <option value="stale">Stale (&gt;{GUIDE_META.staleThresholdDays}d)</option>
            <option value="conflicting">Conflicting</option>
            <option value="missing_date">Missing date</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>

        <div className="msl-field">
          <label htmlFor="msl-src-query" className="msl-label">
            Search Sources
          </label>
          <input
            id="msl-src-query"
            className="msl-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., BMC, GCC, MCD, NHAI"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching source records"
          message="Adjust your filters or switch back to all jurisdictions."
          actionLabel="Show All Sources"
          onAction={() => {
            setScopeFilter('all');
            setStatusFilter('all');
            setQuery('');
          }}
          compact
        />
      ) : (
        <ul className="msl-list">
          {filtered.map(({ source, freshness }) => (
            <li key={source.id} className="msl-item">
              <div className="msl-item__header">
                <h3 className="msl-item__title">{source.title}</h3>
                <div className="msl-toolbar__group">
                  {source.dataKind === 'synthetic_edge_case' && (
                    <StatusBadge variant="sample" text="[EDGE-CASE DEMO]" />
                  )}
                  <StatusBadge variant={freshness.status} text={freshness.badgeText} />
                </div>
              </div>
              <div className="msl-meta">
                <span>Authority: {source.authority}</span>
                <span>Jurisdiction: {source.jurisdiction}</span>
                <span>Rule: {source.ruleVersion}</span>
                <span>
                  Last verified: {source.lastVerifiedDate || 'Not provided'}
                  {freshness.ageDays !== null ? ` (${freshness.ageDays}d ago)` : ''}
                </span>
              </div>
              <p style={{ margin: '0.25rem 0' }}>{source.summary}</p>
              <p className="msl-hint" style={{ margin: '0.25rem 0' }}>
                SLA note: {source.slaNote}
              </p>
              {freshness.warning && (
                <p className="msl-error" style={{ margin: '0.35rem 0 0' }}>
                  {freshness.warning}
                </p>
              )}
              {freshness.isClickable && freshness.safeUrl ? (
                <p style={{ margin: '0.45rem 0 0' }}>
                  <a
                    className="msl-link"
                    href={freshness.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {freshness.safeUrl}
                  </a>
                </p>
              ) : (
                <p className="msl-hint" style={{ margin: '0.45rem 0 0', fontWeight: 600 }}>
                  Link suppressed while unavailable — use fallback contacts above.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function EscalationAndGlossaryPanel({ plan }) {
  return (
    <div>
      <section className="msl-card" aria-labelledby="msl-escalation-heading">
        <h2 id="msl-escalation-heading" className="msl-card__title">
          Escalation Ladder (Non-Emergency Administrative Path)
        </h2>
        <p className="msl-card__subtitle">
          For exposed live wiring, leaning poles, or waterlogged shock risk, skip online
          escalation and call <strong>112</strong> / <strong>1912</strong> directly.
        </p>
        <ul className="msl-list">
          {plan.escalation.map((step) => (
            <li key={step.level} className="msl-item">
              <h3 className="msl-item__title">{step.level}</h3>
              <p style={{ margin: '0.25rem 0' }}>
                <strong>{step.authority}</strong>
              </p>
              <p className="msl-hint" style={{ margin: '0.2rem 0' }}>
                When: {step.when}
              </p>
              <p style={{ margin: '0.2rem 0' }}>{step.action}</p>
              <div className="msl-meta">
                <span>Last verified: {step.lastVerifiedDate || 'Missing'}</span>
                {step.sourceUrl && (
                  <a
                    className="msl-link"
                    href={step.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Official Reference
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="msl-card" aria-labelledby="msl-glossary-heading">
        <h2 id="msl-glossary-heading" className="msl-card__title">
          Plain-Language Glossary
        </h2>
        <dl className="msl-grid msl-grid--2" style={{ margin: 0 }}>
          {GLOSSARY_TERMS.map((item) => (
            <div key={item.term} className="msl-item">
              <dt style={{ fontWeight: 700, marginBottom: '0.25rem' }}>{item.term}</dt>
              <dd style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.45 }}>
                {item.definition}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

export function ContextSelectorsCard({ context, onChange }) {
  return (
    <section className="msl-card" aria-labelledby="msl-context-heading">
      <h2 id="msl-context-heading" className="msl-card__title">
        Location, Department &amp; Service Context
      </h2>
      <p className="msl-card__subtitle">
        Configure any state, district, road authority, and service variation — no single
        city or locality is hard-coded.
      </p>

      <div className="msl-grid msl-grid--3">
        <div className="msl-field">
          <label htmlFor="msl-jurisdiction" className="msl-label">
            State / Municipality Profile
          </label>
          <select
            id="msl-jurisdiction"
            className="msl-select"
            value={context.jurisdictionId}
            onChange={(e) => onChange({ jurisdictionId: e.target.value })}
          >
            {JURISDICTION_PROFILES.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>
        </div>

        <div className="msl-field">
          <label htmlFor="msl-district" className="msl-label">
            District / Town / Locality (Optional)
          </label>
          <input
            id="msl-district"
            className="msl-input"
            type="text"
            value={context.districtLabel}
            onChange={(e) => onChange({ districtLabel: e.target.value })}
            placeholder="e.g., Pune, Madurai, Indore"
          />
        </div>

        <div className="msl-field">
          <label htmlFor="msl-locality-tier" className="msl-label">
            Locality Tier
          </label>
          <select
            id="msl-locality-tier"
            className="msl-select"
            value={context.localityTierId}
            onChange={(e) => onChange({ localityTierId: e.target.value })}
          >
            {LOCALITY_TIER_OPTIONS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="msl-field">
          <label htmlFor="msl-department" className="msl-label">
            Department / Ownership Track
          </label>
          <select
            id="msl-department"
            className="msl-select"
            value={context.departmentTrackId}
            onChange={(e) => onChange({ departmentTrackId: e.target.value })}
          >
            {DEPARTMENT_TRACK_OPTIONS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        <div className="msl-field">
          <label htmlFor="msl-service-variation" className="msl-label">
            Service Variation
          </label>
          <select
            id="msl-service-variation"
            className="msl-select"
            value={context.serviceVariationId}
            onChange={(e) => onChange({ serviceVariationId: e.target.value })}
          >
            {SERVICE_VARIATION_OPTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="msl-field">
          <label htmlFor="msl-failure-type" className="msl-label">
            Failure / Hazard Type
          </label>
          <select
            id="msl-failure-type"
            className="msl-select"
            value={context.failureTypeId}
            onChange={(e) => onChange({ failureTypeId: e.target.value })}
          >
            {FAILURE_TYPES.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div className="msl-field msl-field--full">
          <label htmlFor="msl-priority-context" className="msl-label">
            Public Safety / Access Context
          </label>
          <select
            id="msl-priority-context"
            className="msl-select"
            value={context.priorityContextId}
            onChange={(e) => onChange({ priorityContextId: e.target.value })}
          >
            {PRIORITY_CONTEXTS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}
