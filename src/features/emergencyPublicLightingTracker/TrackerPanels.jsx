/**
 * @file TrackerPanels.jsx
 * @description Modular, accessible, low-bandwidth UI panels for Issue #8122:
 * Emergency Public Lighting Failure & Evacuation Access Complaint Tracker.
 */

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Info,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CORRECTION_ISSUE_TYPES,
  FACILITY_CATEGORIES,
  FAULT_TYPES,
  GLOSSARY_ITEMS,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  OFFICIAL_STATUS_OPTIONS,
  OWNERSHIP_TIERS,
  TRACKER_META,
} from './sources.js';
import {
  buildPlainTextSummary,
  buildPrivatePacketJson,
  buildPublicSourcesCsv,
  evaluateSourceFreshness,
  evaluateWorkStatusFreshness,
  getFacilityById,
  getFaultById,
  getJurisdictionById,
  getStatusById,
  resolveRouting,
} from './engine.js';
import { getSafeOfficialHref } from './privacy.js';
import { validateCorrectionDraft, validateStatusUpdate } from './schema.js';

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

export function StatusPill({ variant = 'neutral', children }) {
  return <span className={`epl-pill epl-pill--${variant}`}>{children}</span>;
}

function getFreshnessVariant(status) {
  if (status === 'verified' || status === 'current') return 'ok';
  if (status === 'aging') return 'warn';
  if (status === 'stale' || status === 'conflicting' || status === 'unverified_date') return 'danger';
  if (status === 'incomplete' || status === 'unavailable') return 'muted';
  return 'neutral';
}

export function OfficialLink({ url, label, className = 'epl-link' }) {
  const safe = getSafeOfficialHref(url);
  if (!safe) {
    return <span className="epl-muted-note">No verified HTTPS URL available</span>;
  }
  return (
    <a className={className} href={safe} target="_blank" rel="noopener noreferrer">
      <span>{label}</span>
      <ExternalLink size={14} aria-hidden="true" />
      <span className="epl-sr-only"> (opens official external website in a new tab)</span>
    </a>
  );
}

export function ReportAndRoutePanel({
  draft,
  errors,
  routing,
  candidateDuplicates,
  submitMessage,
  referenceDate,
  onFieldChange,
  onSubmitDraft,
  onResetDraft,
  onOpenDuplicates,
  onReportSourceIssue,
}) {
  return (
    <div className="epl-two-col">
      <section className="epl-card" aria-labelledby="epl-form-heading">
        <h2 id="epl-form-heading">1. Prepare an approximate-location report</h2>
        <p className="epl-help">
          Enter only coarse public details (ward/zone, landmark, painted pole stencil). Do not enter
          your name, phone number, email, home address, apartment number, or exact GPS coordinates.
          Nothing is sent to a government server from this tool.
        </p>

        {Object.keys(errors).length > 0 && (
          <div className="epl-alert epl-alert--danger" role="alert" aria-live="assertive">
            <AlertTriangle size={18} aria-hidden="true" />
            <div>
              <strong>Please fix the highlighted fields:</strong>
              <ul>
                {Object.values(errors).map((msg, idx) => (
                  <li key={`${idx}-${msg}`}>{msg}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {submitMessage && (
          <div className="epl-alert epl-alert--ok" role="status" aria-live="polite">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>{submitMessage}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmitDraft();
          }}
          noValidate
          className="epl-form"
        >
          <div className="epl-field">
            <label htmlFor="epl-jurisdiction">City / jurisdiction</label>
            <select
              id="epl-jurisdiction"
              value={draft.jurisdictionId}
              onChange={(e) => onFieldChange('jurisdictionId', e.target.value)}
              aria-invalid={Boolean(errors.jurisdictionId)}
              aria-describedby={errors.jurisdictionId ? 'epl-jurisdiction-err' : 'epl-jurisdiction-hint'}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.label}
                </option>
              ))}
            </select>
            <small id="epl-jurisdiction-hint" className="epl-field-hint">
              Pick &ldquo;Other State / UT&rdquo; if your city is not listed — we will never guess another city&apos;s portal.
            </small>
            {errors.jurisdictionId && (
              <span id="epl-jurisdiction-err" className="epl-field-error" role="alert">
                {errors.jurisdictionId}
              </span>
            )}
          </div>

          <div className="epl-field">
            <label htmlFor="epl-facility">Affected public access or facility</label>
            <select
              id="epl-facility"
              value={draft.facilityCategoryId}
              onChange={(e) => onFieldChange('facilityCategoryId', e.target.value)}
              aria-invalid={Boolean(errors.facilityCategoryId)}
            >
              {FACILITY_CATEGORIES.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            <small className="epl-field-hint">{routing.facility.safetyGuidance}</small>
          </div>

          <div className="epl-field">
            <label htmlFor="epl-fault">Lighting fault or hazard type</label>
            <select
              id="epl-fault"
              value={draft.faultTypeId}
              onChange={(e) => onFieldChange('faultTypeId', e.target.value)}
              aria-invalid={Boolean(errors.faultTypeId)}
            >
              {FAULT_TYPES.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            <small className="epl-field-hint">{routing.fault.description}</small>
          </div>

          <div className="epl-field">
            <label htmlFor="epl-ownership">Who appears to maintain this pole or site?</label>
            <select
              id="epl-ownership"
              value={draft.ownershipId}
              onChange={(e) => onFieldChange('ownershipId', e.target.value)}
              aria-invalid={Boolean(errors.ownershipId)}
            >
              {OWNERSHIP_TIERS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <small className="epl-field-hint">{routing.ownership.routingHint}</small>
          </div>

          <div className="epl-grid-2">
            <div className="epl-field">
              <label htmlFor="epl-coarse-zone">Approximate ward / sector / block *</label>
              <input
                id="epl-coarse-zone"
                type="text"
                placeholder="e.g., WARD-12 or SECTOR-4"
                value={draft.coarseZone}
                onChange={(e) => onFieldChange('coarseZone', e.target.value)}
                aria-invalid={Boolean(errors.coarseZone)}
                aria-describedby={errors.coarseZone ? 'epl-zone-err' : 'epl-zone-hint'}
                autoComplete="off"
              />
              <small id="epl-zone-hint" className="epl-field-hint">
                Coarse area only — no house/flat numbers.
              </small>
              {errors.coarseZone && (
                <span id="epl-zone-err" className="epl-field-error" role="alert">
                  {errors.coarseZone}
                </span>
              )}
            </div>

            <div className="epl-field">
              <label htmlFor="epl-asset-ref">Public pole / feeder stencil ID (optional)</label>
              <input
                id="epl-asset-ref"
                type="text"
                placeholder="e.g., W12-P04 or SHL-07"
                value={draft.assetRef}
                onChange={(e) => onFieldChange('assetRef', e.target.value)}
                aria-invalid={Boolean(errors.assetRef)}
                aria-describedby={errors.assetRef ? 'epl-asset-err' : 'epl-asset-hint'}
                autoComplete="off"
              />
              <small id="epl-asset-hint" className="epl-field-hint">
                Only read from a safe distance.
              </small>
              {errors.assetRef && (
                <span id="epl-asset-err" className="epl-field-error" role="alert">
                  {errors.assetRef}
                </span>
              )}
            </div>
          </div>

          <div className="epl-field">
            <label htmlFor="epl-landmark">Nearest public landmark / crossing *</label>
            <input
              id="epl-landmark"
              type="text"
              placeholder="e.g., East Canal footbridge approach near bus shelter"
              value={draft.landmark}
              onChange={(e) => onFieldChange('landmark', e.target.value)}
              aria-invalid={Boolean(errors.landmark)}
              aria-describedby={errors.landmark ? 'epl-landmark-err' : 'epl-landmark-hint'}
              autoComplete="off"
            />
            <small id="epl-landmark-hint" className="epl-field-hint">
              Exact GPS coordinates, phone numbers, and personal IDs are blocked automatically.
            </small>
            {errors.landmark && (
              <span id="epl-landmark-err" className="epl-field-error" role="alert">
                {errors.landmark}
              </span>
            )}
          </div>

          <div className="epl-grid-2">
            <div className="epl-field">
              <label htmlFor="epl-observed-date">Date observed *</label>
              <input
                id="epl-observed-date"
                type="date"
                value={draft.observedDate}
                max={referenceDate}
                onChange={(e) => onFieldChange('observedDate', e.target.value)}
                aria-invalid={Boolean(errors.observedDate)}
                aria-describedby={errors.observedDate ? 'epl-obs-err' : undefined}
              />
              {errors.observedDate && (
                <span id="epl-obs-err" className="epl-field-error" role="alert">
                  {errors.observedDate}
                </span>
              )}
            </div>

            <div className="epl-field">
              <label htmlFor="epl-status">Current status (self-reported)</label>
              <select
                id="epl-status"
                value={draft.officialStatusId}
                onChange={(e) => onFieldChange('officialStatusId', e.target.value)}
              >
                {OFFICIAL_STATUS_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="epl-grid-2">
            <div className="epl-field">
              <label htmlFor="epl-status-date">Last status update date</label>
              <input
                id="epl-status-date"
                type="date"
                value={draft.lastStatusUpdateDate}
                max={referenceDate}
                onChange={(e) => onFieldChange('lastStatusUpdateDate', e.target.value)}
                aria-invalid={Boolean(errors.lastStatusUpdateDate)}
                aria-describedby={errors.lastStatusUpdateDate ? 'epl-statdate-err' : undefined}
              />
              {errors.lastStatusUpdateDate && (
                <span id="epl-statdate-err" className="epl-field-error" role="alert">
                  {errors.lastStatusUpdateDate}
                </span>
              )}
            </div>

            <div className="epl-field">
              <label htmlFor="epl-ref-hint">Official receipt hint (optional, auto-masked)</label>
              <input
                id="epl-ref-hint"
                type="text"
                placeholder="Only last 4 chars kept (e.g., ****4821)"
                value={draft.referenceHint}
                onChange={(e) => onFieldChange('referenceHint', e.target.value)}
                autoComplete="off"
              />
            </div>
          </div>

          <div className="epl-field">
            <label htmlFor="epl-note">Short public-safety note (optional, no personal data)</label>
            <textarea
              id="epl-note"
              rows={3}
              placeholder="e.g., 3 consecutive dark poles outside shelter gate after 18:30."
              value={draft.statusNote}
              onChange={(e) => onFieldChange('statusNote', e.target.value)}
              aria-invalid={Boolean(errors.statusNote)}
              aria-describedby={errors.statusNote ? 'epl-note-err' : undefined}
            />
            {errors.statusNote && (
              <span id="epl-note-err" className="epl-field-error" role="alert">
                {errors.statusNote}
              </span>
            )}
          </div>

          {candidateDuplicates.length > 0 && (
            <div className="epl-alert epl-alert--warn" role="status" aria-live="polite">
              <Info size={18} aria-hidden="true" />
              <div>
                <strong>
                  Possible duplicate detected ({candidateDuplicates.length} matching{' '}
                  {candidateDuplicates.length === 1 ? 'record' : 'records'})
                </strong>
                <p>
                  Matches existing{' '}
                  {candidateDuplicates[0].record.dataKind === 'illustrative_demo'
                    ? 'illustrative demo'
                    : 'local'}{' '}
                  record <code>{candidateDuplicates[0].record.assetRef || candidateDuplicates[0].record.coarseZone}</code>{' '}
                  ({candidateDuplicates[0].reason.replace(/_/g, ' ')}). Saving will group it locally so
                  you can document repeated outages.
                </p>
                <button type="button" className="epl-btn epl-btn--ghost epl-btn--sm" onClick={onOpenDuplicates}>
                  Inspect duplicate group
                </button>
              </div>
            </div>
          )}

          <div className="epl-btn-row">
            <button type="submit" className="epl-btn epl-btn--primary">
              Add to local tracker
            </button>
            <button type="button" className="epl-btn epl-btn--secondary" onClick={onResetDraft}>
              Clear form
            </button>
          </div>
        </form>
      </section>

      <aside className="epl-stack" aria-label="Verified routing and deadline guidance">
        <section className="epl-card">
          <h2>2. Responsible authority &amp; verified routing</h2>
          <p className="epl-authority-name">{routing.primaryAuthority}</p>
          <p className="epl-meta-row">
            <strong>Jurisdiction:</strong> {routing.jurisdiction.label}
          </p>
          <p className="epl-meta-row">
            <strong>Last verified:</strong> {routing.jurisdiction.lastVerifiedDate}{' '}
            <StatusPill variant={getFreshnessVariant(routing.jurisdiction.verificationStatus)}>
              {routing.jurisdiction.verificationStatus.toUpperCase()}
            </StatusPill>
          </p>
          <p className="epl-meta-row">
            <strong>Official channel:</strong>{' '}
            <OfficialLink url={routing.primaryPortalUrl} label={routing.primaryPortalLabel} />
          </p>
          <p className="epl-meta-row">
            <strong>Helpline note:</strong> {routing.jurisdiction.helpline}
          </p>
        </section>

        {routing.lifeSafetyHazard && (
          <section className="epl-card epl-card--hazard" role="alert">
            <div className="epl-card-head">
              <ShieldAlert size={20} aria-hidden="true" />
              <h3>Immediate electrical safety warning</h3>
            </div>
            <p>{routing.emergencyAction}</p>
            <OfficialLink url="https://112.gov.in/" label="ERSS 112 Official Portal" />
          </section>
        )}

        {routing.ownershipUnclear && (
          <section className="epl-card epl-card--warn" aria-labelledby="epl-unclear-heading">
            <h3 id="epl-unclear-heading">Ownership is unclear or split — do not guess</h3>
            <p>{routing.jurisdiction.splitOwnershipNote}</p>
            <ul className="epl-list">
              {routing.ownershipVerificationSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </section>
        )}

        <section className="epl-card" aria-labelledby="epl-deadline-heading">
          <h3 id="epl-deadline-heading">Repair deadline policy</h3>
          <p className="epl-deadline-box">
            <strong>Published repair deadline:</strong>{' '}
            {routing.deadlinePolicy.publishedRepairDeadline || 'None verified in this tool'}
          </p>
          <p className="epl-help">{routing.deadlinePolicy.note}</p>
          <p className="epl-help">
            Follow-up review flags in this tracker (7 days emergency/evacuation, 10 days transit, 14
            days general) are reminder heuristics only — never government SLA promises.
          </p>
        </section>

        <section className="epl-card" aria-labelledby="epl-sources-mini-heading">
          <h3 id="epl-sources-mini-heading">Sources for this route</h3>
          <ul className="epl-source-list">
            {routing.sources.map((src) => (
              <li key={src.id} className="epl-source-item">
                <div className="epl-source-item__top">
                  <strong>{src.title}</strong>
                  <StatusPill variant={getFreshnessVariant(src.freshness.status)}>
                    {src.freshness.label}
                  </StatusPill>
                </div>
                <p className="epl-source-meta">
                  {src.jurisdictionLabel} &middot; Verified: {src.lastVerifiedDate}
                </p>
                {src.sourceUrl ? (
                  <OfficialLink url={src.sourceUrl} label={src.sourceUrl} />
                ) : (
                  <p className="epl-unavailable-note">
                    <strong>Unavailable source:</strong> {src.scopeNote}
                  </p>
                )}
                <button
                  type="button"
                  className="epl-link-btn"
                  onClick={() => onReportSourceIssue(src.id)}
                >
                  Report outdated / incorrect info
                </button>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  );
}

export function DuplicatesAndClustersPanel({
  groups,
  showDemoData,
  onToggleDemoData,
  searchQuery,
  onSearchChange,
  filterJurisdiction,
  onFilterJurisdiction,
  onlyStale,
  onToggleOnlyStale,
  referenceDate,
  onDraftFollowUp,
  onClearFilters,
  onGoToReport,
}) {
  return (
    <section className="epl-stack" aria-labelledby="epl-clusters-heading">
      <div className="epl-card">
        <h2 id="epl-clusters-heading">Duplicate groups &amp; repeated outages (local only)</h2>
        <p className="epl-help">
          Reports sharing the same jurisdiction plus either an identical painted pole stencil ID or
          matching coarse-zone landmark terms are grouped locally. This does <strong>not</strong>{' '}
          merge tickets inside any municipal or utility portal.
        </p>

        <div className="epl-controls-bar">
          <div className="epl-field">
            <label htmlFor="epl-cluster-search">Filter by zone, landmark, or pole ID</label>
            <input
              id="epl-cluster-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="e.g., FOOTBRIDGE or DEMO-P12-04"
            />
          </div>

          <div className="epl-field">
            <label htmlFor="epl-cluster-jurisdiction">Jurisdiction</label>
            <select
              id="epl-cluster-jurisdiction"
              value={filterJurisdiction}
              onChange={(e) => onFilterJurisdiction(e.target.value)}
            >
              <option value="all">All jurisdictions</option>
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.label}
                </option>
              ))}
            </select>
          </div>

          <div className="epl-toggles">
            <label className="epl-checkbox">
              <input
                type="checkbox"
                checked={showDemoData}
                onChange={(e) => onToggleDemoData(e.target.checked)}
              />
              <span>Include clearly labeled illustrative demo cases</span>
            </label>
            <label className="epl-checkbox">
              <input
                type="checkbox"
                checked={onlyStale}
                onChange={(e) => onToggleOnlyStale(e.target.checked)}
              />
              <span>Only show stale / stalled work statuses</span>
            </label>
          </div>
        </div>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          title="No matching outage groups"
          message={
            showDemoData
              ? 'No local or demo outage reports match the current filters.'
              : 'You have no local draft reports yet. Enable illustrative demo cases to inspect sample unclear-ownership, repeat-outage, and stale-status scenarios, or create a new draft.'
          }
          actionLabel={searchQuery || filterJurisdiction !== 'all' || onlyStale ? 'Reset filters' : 'Prepare a report'}
          onAction={searchQuery || filterJurisdiction !== 'all' || onlyStale ? onClearFilters : onGoToReport}
          provenanceNote="Local view only — live municipal complaint databases are not connected."
        />
      ) : (
        <div className="epl-stack">
          {groups.map((group) => {
            const jurisdiction = getJurisdictionById(group.jurisdictionId);
            const facility = getFacilityById(group.facilityCategoryId);
            return (
              <article key={group.groupId} className="epl-card">
                <div className="epl-card-head epl-card-head--wrap">
                  <h3>{group.assetRef || group.coarseZone}</h3>
                  <div className="epl-pill-row">
                    {group.hasDemoOnly && <StatusPill variant="muted">ILLUSTRATIVE DEMO</StatusPill>}
                    {group.isRepeated && <StatusPill variant="warn">REPEATED ({group.count})</StatusPill>}
                    {group.hasHazard && <StatusPill variant="danger">SAFETY HAZARD</StatusPill>}
                    {group.hasUnclearOwnership && <StatusPill variant="warn">UNCLEAR OWNERSHIP</StatusPill>}
                    {group.hasStaleStatus && <StatusPill variant="danger">STALE STATUS</StatusPill>}
                  </div>
                </div>

                <p className="epl-meta-row">
                  <strong>{facility.shortLabel}</strong> &middot; {jurisdiction.label}
                </p>
                <p>{group.landmarkPreview}</p>
                <p className="epl-help">
                  {group.localGroupingNote} Observed range: {group.earliestObserved || '—'} to{' '}
                  {group.latestObserved || '—'}.
                </p>

                <ul className="epl-sublist">
                  {group.reports.map((report) => {
                    const fresh = evaluateWorkStatusFreshness(report, referenceDate);
                    const status = getStatusById(report.officialStatusId);
                    const fault = getFaultById(report.faultTypeId);
                    return (
                      <li key={report.id} className="epl-sublist__item">
                        <div className="epl-source-item__top">
                          <span>
                            <strong>{report.observedDate}</strong> &mdash; {fault.label}
                          </span>
                          <StatusPill variant={getFreshnessVariant(fresh.state)}>
                            {fresh.label}
                          </StatusPill>
                        </div>
                        <p className="epl-source-meta">
                          {status.label}
                          {report.maskedRefHint ? ` · Ref hint: ${report.maskedRefHint}` : ''}
                          {report.lastStatusUpdateDate
                            ? ` · Last update: ${report.lastStatusUpdateDate}`
                            : ''}
                        </p>
                        <p className="epl-help">{fresh.explanation}</p>
                        {report.statusNote && <p className="epl-note-text">{report.statusNote}</p>}
                      </li>
                    );
                  })}
                </ul>

                <div className="epl-btn-row">
                  <button
                    type="button"
                    className="epl-btn epl-btn--secondary"
                    onClick={() => onDraftFollowUp(group.reports[0])}
                  >
                    Draft follow-up report for this location
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function StatusFollowUpPanel({
  reports,
  referenceDate,
  onUpdateReportStatus,
  onDeleteReport,
}) {
  const [selectedId, setSelectedId] = useState(reports[0]?.id || '');
  const [nextStatusId, setNextStatusId] = useState('acknowledged_official');
  const [updateDate, setUpdateDate] = useState(referenceDate);
  const [refHint, setRefHint] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState([]);
  const [feedback, setFeedback] = useState('');

  const effectiveSelectedId = reports.some((r) => r.id === selectedId)
    ? selectedId
    : reports[0]?.id || '';
  const selectedReport = reports.find((r) => r.id === effectiveSelectedId) || null;

  const handleSaveUpdate = (e) => {
    e.preventDefault();
    if (!selectedReport) return;
    setFeedback('');
    const result = validateStatusUpdate(
      {
        officialStatusId: nextStatusId,
        updateDate,
        referenceHint: refHint,
        officialUpdateUrl: officialUrl,
        statusNote: note,
      },
      selectedReport.observedDate,
      referenceDate
    );
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    onUpdateReportStatus(selectedReport.id, result.sanitized);
    setNote('');
    setRefHint('');
    setOfficialUrl('');
    setFeedback('Self-reported official status update recorded locally. Not fetched from a government API.');
  };

  return (
    <div className="epl-stack">
      <section className="epl-card" aria-labelledby="epl-status-update-heading">
        <h2 id="epl-status-update-heading">Official status follow-up &amp; stale-work monitor</h2>
        <p className="epl-help">
          Civic Help Setu has <strong>no live feed</strong> into municipal or utility portals. Log
          updates only after checking the official portal yourself. Stale-status reminders use
          {` ${TRACKER_META.workStatusReviewDays.emergency}d (emergency/evacuation), ${TRACKER_META.workStatusReviewDays.high}d (transit), and ${TRACKER_META.workStatusReviewDays.standard}d (general) `}
          review windows — they are <strong>not</strong> published repair deadlines.
        </p>

        {reports.length === 0 ? (
          <EmptyState
            title="No reports to follow up"
            message="Add a local report draft or enable illustrative demo records under Duplicates & Clusters to test official status follow-up and stale-status alerts."
          />
        ) : (
          <form onSubmit={handleSaveUpdate} className="epl-form" noValidate>
            {errors.length > 0 && (
              <div className="epl-alert epl-alert--danger" role="alert">
                <AlertTriangle size={18} aria-hidden="true" />
                <ul>
                  {errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
            {feedback && (
              <div className="epl-alert epl-alert--ok" role="status" aria-live="polite">
                <CheckCircle2 size={18} aria-hidden="true" />
                <span>{feedback}</span>
              </div>
            )}

            <div className="epl-field">
              <label htmlFor="epl-update-report">Choose report to update</label>
              <select
                id="epl-update-report"
                value={effectiveSelectedId}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.dataKind === 'illustrative_demo' ? '[DEMO] ' : '[LOCAL] '}
                    {r.assetRef || r.coarseZone} — {r.landmark.slice(0, 48)}
                  </option>
                ))}
              </select>
            </div>

            <div className="epl-grid-2">
              <div className="epl-field">
                <label htmlFor="epl-update-status">Status observed on official portal</label>
                <select
                  id="epl-update-status"
                  value={nextStatusId}
                  onChange={(e) => setNextStatusId(e.target.value)}
                >
                  {OFFICIAL_STATUS_OPTIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="epl-field">
                <label htmlFor="epl-update-date">Date of official update *</label>
                <input
                  id="epl-update-date"
                  type="date"
                  value={updateDate}
                  max={referenceDate}
                  onChange={(e) => setUpdateDate(e.target.value)}
                />
              </div>
            </div>

            <div className="epl-grid-2">
              <div className="epl-field">
                <label htmlFor="epl-update-ref">Receipt hint (optional, last 4 chars kept)</label>
                <input
                  id="epl-update-ref"
                  type="text"
                  value={refHint}
                  onChange={(e) => setRefHint(e.target.value)}
                  placeholder="Optional ticket suffix"
                  autoComplete="off"
                />
              </div>

              <div className="epl-field">
                <label htmlFor="epl-update-url">Verified official portal URL (optional)</label>
                <input
                  id="epl-update-url"
                  type="url"
                  value={officialUrl}
                  onChange={(e) => setOfficialUrl(e.target.value)}
                  placeholder="https://erp.chennaicorporation.gov.in/pgr/"
                />
              </div>
            </div>

            <div className="epl-field">
              <label htmlFor="epl-update-note">Update note (optional, no personal data)</label>
              <textarea
                id="epl-update-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Portal moved ticket to Electrical Wing; still dark at 20:00."
              />
            </div>

            <div className="epl-btn-row">
              <button type="submit" className="epl-btn epl-btn--primary">
                Save local status update
              </button>
              {selectedReport && (
                <>
                  <button
                    type="button"
                    className="epl-btn epl-btn--secondary"
                    onClick={() => {
                      const routing = resolveRouting(selectedReport, referenceDate);
                      triggerDownload(
                        `lighting-report-${selectedReport.id}.txt`,
                        buildPlainTextSummary(selectedReport, routing, referenceDate),
                        'text/plain;charset=utf-8'
                      );
                    }}
                  >
                    <Download size={15} aria-hidden="true" /> Export text summary
                  </button>
                  <button
                    type="button"
                    className="epl-btn epl-btn--secondary"
                    onClick={() => {
                      const routing = resolveRouting(selectedReport, referenceDate);
                      triggerDownload(
                        `lighting-report-${selectedReport.id}.json`,
                        buildPrivatePacketJson(selectedReport, routing, referenceDate),
                        'application/json;charset=utf-8'
                      );
                    }}
                  >
                    <Download size={15} aria-hidden="true" /> Export private JSON
                  </button>
                  {selectedReport.dataKind !== 'illustrative_demo' && (
                    <button
                      type="button"
                      className="epl-btn epl-btn--danger"
                      onClick={() => onDeleteReport(selectedReport.id)}
                    >
                      <Trash2 size={15} aria-hidden="true" /> Delete local draft
                    </button>
                  )}
                </>
              )}
            </div>
          </form>
        )}
      </section>

      <section className="epl-card" aria-labelledby="epl-status-legend-heading">
        <h3 id="epl-status-legend-heading">What each status label means</h3>
        <div className="epl-table-wrap">
          <table className="epl-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Meaning</th>
                <th>Recommended next check</th>
              </tr>
            </thead>
            <tbody>
              {OFFICIAL_STATUS_OPTIONS.map((status) => (
                <tr key={status.id}>
                  <td>
                    <StatusPill variant={status.kind === 'unavailable' ? 'muted' : status.kind === 'local_draft' ? 'neutral' : 'ok'}>
                      {status.badge}
                    </StatusPill>
                    <div className="epl-table-sub">{status.label}</div>
                  </td>
                  <td>{status.plainMeaning}</td>
                  <td>{status.nextStep}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function SourcesAndCorrectionsPanel({
  referenceDate,
  correctionSourceId,
  onSelectCorrectionSource,
}) {
  const [freshFilter, setFreshFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [observedDate, setObservedDate] = useState(referenceDate);
  const [proposedUrl, setProposedUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [corrErrors, setCorrErrors] = useState([]);
  const [corrDraft, setCorrDraft] = useState(null);

  const enrichedSources = OFFICIAL_SOURCES.map((s) => ({
    ...s,
    freshness: evaluateSourceFreshness(s, referenceDate),
  }));

  const filteredSources = enrichedSources.filter((s) => {
    if (freshFilter !== 'all' && s.freshness.status !== freshFilter) return false;
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return (
      s.title.toLowerCase().includes(term) ||
      s.issuingAuthority.toLowerCase().includes(term) ||
      s.jurisdictionLabel.toLowerCase().includes(term)
    );
  });

  const handleGenerateDraft = (e) => {
    e.preventDefault();
    const res = validateCorrectionDraft(
      {
        sourceId: correctionSourceId,
        issueType,
        observedDate,
        proposedOfficialUrl: proposedUrl,
        summary,
      },
      referenceDate
    );
    if (!res.valid) {
      setCorrErrors(res.errors);
      setCorrDraft(null);
      return;
    }
    setCorrErrors([]);
    setCorrDraft({
      ...res.sanitized,
      generatedAt: referenceDate,
      note: 'Local redacted correction draft (isPublicView: false). Review before submitting to maintainers.',
    });
  };

  return (
    <div className="epl-stack">
      <section className="epl-card" aria-labelledby="epl-sources-heading">
        <div className="epl-card-head epl-card-head--wrap">
          <h2 id="epl-sources-heading">Verified official source register</h2>
          <button
            type="button"
            className="epl-btn epl-btn--secondary"
            onClick={() =>
              triggerDownload(
                'emergency-lighting-official-sources.csv',
                buildPublicSourcesCsv(OFFICIAL_SOURCES, referenceDate),
                'text/csv;charset=utf-8'
              )
            }
          >
            <Download size={15} aria-hidden="true" /> Export public sources CSV
          </button>
        </div>

        <p className="epl-help">
          Every external link is restricted to allowlisted HTTPS official domains. Publication dates
          remain &ldquo;Not pinned&rdquo; when not directly verified on a primary circular. Sources
          older than {TRACKER_META.sourceStaleThresholdDays} days auto-flag as stale.
        </p>

        <div className="epl-controls-bar">
          <div className="epl-field">
            <label htmlFor="epl-src-search">Search sources</label>
            <input
              id="epl-src-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., NDMA, Chennai, RailMadad"
            />
          </div>
          <div className="epl-field">
            <label htmlFor="epl-src-filter">Freshness status</label>
            <select
              id="epl-src-filter"
              value={freshFilter}
              onChange={(e) => setFreshFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="verified">Verified</option>
              <option value="conflicting">Conflicting</option>
              <option value="incomplete">Incomplete</option>
              <option value="stale">Stale (&gt;180 days)</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
        </div>

        {filteredSources.length === 0 ? (
          <EmptyState
            title="No sources match your filter"
            message="Try clearing the search text or selecting All statuses."
            actionLabel="Reset source filters"
            onAction={() => {
              setQuery('');
              setFreshFilter('all');
            }}
          />
        ) : (
          <ul className="epl-source-list">
            {filteredSources.map((src) => (
              <li key={src.id} className="epl-source-item">
                <div className="epl-source-item__top">
                  <strong>{src.title}</strong>
                  <div className="epl-pill-row">
                    {src.dataKind === 'illustrative_demo' && (
                      <StatusPill variant="muted">DEMO</StatusPill>
                    )}
                    <StatusPill variant={getFreshnessVariant(src.freshness.status)}>
                      {src.freshness.label}
                    </StatusPill>
                  </div>
                </div>
                <p className="epl-source-meta">
                  <strong>Authority:</strong> {src.issuingAuthority} &middot;{' '}
                  <strong>Jurisdiction:</strong> {src.jurisdictionLabel}
                </p>
                <p className="epl-source-meta">
                  <strong>Version:</strong> {src.ruleVersion} &middot;{' '}
                  <strong>Publication date:</strong> {src.publicationDate || 'Not pinned'} &middot;{' '}
                  <strong>Last verified:</strong> {src.lastVerifiedDate}
                </p>
                <p className="epl-help">{src.scopeNote}</p>
                <p className="epl-source-meta">
                  <strong>Freshness check:</strong> {src.freshness.reason}
                </p>
                <div className="epl-btn-row">
                  {src.sourceUrl ? (
                    <OfficialLink url={src.sourceUrl} label={src.sourceUrl} />
                  ) : (
                    <StatusPill variant="muted">SOURCE UNAVAILABLE — NO LIVE FEED</StatusPill>
                  )}
                  <button
                    type="button"
                    className="epl-link-btn"
                    onClick={() => onSelectCorrectionSource(src.id)}
                  >
                    Flag for correction
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="epl-card" aria-labelledby="epl-correction-heading">
        <h3 id="epl-correction-heading">Draft a redacted source correction</h3>
        <p className="epl-help">
          Spotted a moved portal link, changed road ownership, or verified SLA document? Generate a
          privacy-scrubbed local draft (<code>isPublicView: false</code>) to share with repository
          maintainers. Nothing is transmitted automatically.
        </p>

        {corrErrors.length > 0 && (
          <div className="epl-alert epl-alert--danger" role="alert">
            <AlertTriangle size={18} aria-hidden="true" />
            <ul>
              {corrErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleGenerateDraft} className="epl-form" noValidate>
          <div className="epl-grid-2">
            <div className="epl-field">
              <label htmlFor="epl-corr-source">Source record</label>
              <select
                id="epl-corr-source"
                value={correctionSourceId}
                onChange={(e) => onSelectCorrectionSource(e.target.value)}
              >
                {OFFICIAL_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="epl-field">
              <label htmlFor="epl-corr-type">Issue type</label>
              <select
                id="epl-corr-type"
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
          </div>

          <div className="epl-grid-2">
            <div className="epl-field">
              <label htmlFor="epl-corr-date">Observed date (optional)</label>
              <input
                id="epl-corr-date"
                type="date"
                value={observedDate}
                max={referenceDate}
                onChange={(e) => setObservedDate(e.target.value)}
              />
            </div>

            <div className="epl-field">
              <label htmlFor="epl-corr-url">Proposed official HTTPS URL (optional)</label>
              <input
                id="epl-corr-url"
                type="url"
                value={proposedUrl}
                onChange={(e) => setProposedUrl(e.target.value)}
                placeholder="https://example.gov.in/..."
              />
            </div>
          </div>

          <div className="epl-field">
            <label htmlFor="epl-corr-summary">What changed? (no personal details)</label>
            <textarea
              id="epl-corr-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe the outdated link, conflicting charter, or verified deadline notice."
            />
          </div>

          <button type="submit" className="epl-btn epl-btn--primary">
            Generate redacted draft
          </button>
        </form>

        {corrDraft && (
          <div className="epl-code-preview" role="status" aria-live="polite">
            <h4>Redacted correction draft (local only)</h4>
            <pre>{JSON.stringify(corrDraft, null, 2)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function PrivacyAndGuidePanel({
  consentToStoreLocally,
  storageMode,
  storageNotice,
  userReportCount,
  onToggleConsent,
  onClearAllLocalData,
}) {
  return (
    <div className="epl-stack">
      <section className="epl-card" aria-labelledby="epl-privacy-heading">
        <h2 id="epl-privacy-heading">Privacy &amp; local storage controls</h2>
        <p className="epl-help">
          This tool defaults to <strong>memory-only mode</strong>. Nothing is written to browser
          storage until you explicitly opt in below, and zero report data leaves your device.
        </p>

        <label className="epl-checkbox epl-checkbox--panel">
          <input
            type="checkbox"
            checked={consentToStoreLocally}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>
            Save my redacted, approximate-location draft reports in this browser only
            (localStorage). Do not enable on a shared or public device.
          </span>
        </label>

        <p className="epl-meta-row">
          <strong>Current storage mode:</strong>{' '}
          {consentToStoreLocally
            ? storageMode === 'localStorage'
              ? 'Opted in (localStorage)'
              : 'Opted in (memory fallback — storage restricted)'
            : 'Memory-only (nothing saved on disk)'}{' '}
          &middot; <strong>Saved user drafts:</strong> {userReportCount}
        </p>

        {storageNotice && (
          <div className="epl-alert epl-alert--warn" role="status">
            <Info size={18} aria-hidden="true" />
            <span>{storageNotice}</span>
          </div>
        )}

        <div className="epl-btn-row">
          <button
            type="button"
            className="epl-btn epl-btn--danger"
            onClick={onClearAllLocalData}
          >
            <Trash2 size={15} aria-hidden="true" /> Clear all local data
          </button>
        </div>

        <ul className="epl-list">
          <li>No photo, video, file upload, or EXIF collection is included.</li>
          <li>Exact GPS coordinates, phone numbers, emails, Aadhaar/PAN/IDs, OTPs, UPI/IFSC, and house/flat details are rejected or redacted.</li>
          <li>Optional official receipt hints are masked down to the last 4 alphanumeric characters (e.g., <code>****4821</code>).</li>
          <li>CSV exports neutralize spreadsheet formula prefixes (<code>= + - @</code>) to protect local reviewers.</li>
        </ul>
      </section>

      <section className="epl-card" aria-labelledby="epl-glossary-heading">
        <h3 id="epl-glossary-heading">Plain-language glossary</h3>
        <dl className="epl-glossary">
          {GLOSSARY_ITEMS.map((item) => (
            <div key={item.term} className="epl-glossary__item">
              <dt>{item.term}</dt>
              <dd>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="epl-card" aria-labelledby="epl-limits-heading">
        <h3 id="epl-limits-heading">Scope &amp; honest limitations</h3>
        <ul className="epl-list">
          <li>Civic Help Setu is an independent civic information and preparation tool — not a government agency.</li>
          <li>It does not dispatch emergency responders, submit tickets to municipal servers, or fetch live outage/work-order telemetry.</li>
          <li>No repair deadline is claimed unless a verified, dated official source URL is attached.</li>
          <li>Sample records labeled <code>ILLUSTRATIVE DEMO</code> are synthetic examples used to test duplicate grouping, unclear ownership, stale work statuses, and unavailable-source handling.</li>
        </ul>
      </section>
    </div>
  );
}
