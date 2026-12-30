/**
 * @file DirectoryPanels.jsx
 * @description Accessible modular UI panels for the Emergency Domestic Water
 * Tanker Verification Directory (#8101). Strictly separates official records
 * from unverified resident observations and always displays explicit warnings
 * against treating user reports as laboratory results.
 */

import { useState } from 'react';
import {
  ADVISORY_CATEGORY_LABELS,
  ALLOWED_STATUS_TRANSITIONS,
  MANDATORY_NON_CERTIFICATION_WARNING,
  MANDATORY_NON_LAB_WARNING,
  PRIVACY_SUPPRESSION_THRESHOLD,
  REPORT_CATEGORIES,
  REPORT_CATEGORY_LABELS,
  REPORT_STATUS_LABELS,
  SUPPLY_POINT_TYPE_LABELS,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_LABELS,
  detectUnverifiedSafetyClaimText,
  safeOfficialUrl,
} from './schema.js';
import { detectSensitiveCategories } from './privacy.js';

export function SafetyDisclaimerBanner({ meta }) {
  return (
    <section
      className="ewtv-banner"
      aria-label="Important safety and verification limitations"
    >
      <h2>{meta.disclaimerHeadline}</h2>
      <ul>
        {meta.disclaimerPoints.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </section>
  );
}

export function SummaryMetricsStrip({
  schedulesCount,
  supplyPointsCount,
  needsReverificationCount,
  reportsCount,
  duplicateClustersCount,
}) {
  return (
    <section
      className="ewtv-summary-strip"
      aria-label="Directory summary metrics (derived, not official certification)"
    >
      <div className="ewtv-metric">
        <span className="ewtv-metric__label">Official Schedules</span>
        <span className="ewtv-metric__value">{schedulesCount}</span>
        <span className="ewtv-metric__note">Filtered directory rows</span>
      </div>
      <div className="ewtv-metric">
        <span className="ewtv-metric__label">Authorized Supply Points</span>
        <span className="ewtv-metric__value">{supplyPointsCount}</span>
        <span className="ewtv-metric__note">Depots, stations & desks</span>
      </div>
      <div className="ewtv-metric">
        <span className="ewtv-metric__label">Needs Re-Verification</span>
        <span className="ewtv-metric__value">{needsReverificationCount}</span>
        <span className="ewtv-metric__note">Stale, conflict, missing, or unavailable</span>
      </div>
      <div className="ewtv-metric">
        <span className="ewtv-metric__label">Local Resident Reports</span>
        <span className="ewtv-metric__value">{reportsCount}</span>
        <span className="ewtv-metric__note">Unverified — NOT lab results</span>
      </div>
      <div className="ewtv-metric">
        <span className="ewtv-metric__label">Duplicate Clusters</span>
        <span className="ewtv-metric__value">{duplicateClustersCount}</span>
        <span className="ewtv-metric__note">Grouped to prevent double-counting</span>
      </div>
    </section>
  );
}

export function DirectoryFilterBar({
  jurisdictions,
  stateCode,
  onStateChange,
  statusFilter,
  onStatusChange,
  searchText,
  onSearchChange,
}) {
  return (
    <form
      className="ewtv-filter-bar"
      aria-label="Filter official tanker schedules and supply points"
      onSubmit={(e) => e.preventDefault()}
    >
      <div className="ewtv-field">
        <label htmlFor="ewtv-filter-state">Jurisdiction / State or UT</label>
        <select
          id="ewtv-filter-state"
          value={stateCode}
          onChange={(e) => onStateChange(e.target.value)}
        >
          <option value="ALL">All Listed Jurisdictions</option>
          {jurisdictions.map((j) => (
            <option key={j.code} value={j.code}>
              {j.label}
            </option>
          ))}
        </select>
      </div>
      <div className="ewtv-field">
        <label htmlFor="ewtv-filter-status">Verification Status</label>
        <select
          id="ewtv-filter-status"
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value)}
        >
          <option value="ALL">All Verification States</option>
          {VERIFICATION_STATUSES.map((status) => (
            <option key={status} value={status}>
              {VERIFICATION_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </div>
      <div className="ewtv-field">
        <label htmlFor="ewtv-filter-search">Search Authority, Zone, or Depot</label>
        <input
          id="ewtv-filter-search"
          type="search"
          placeholder="e.g., DJB, Ward 78, BWSSB, Jayanagar"
          value={searchText}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>
    </form>
  );
}

function VerificationBadge({ verification }) {
  const status = verification?.status || 'missing_date';
  return (
    <span className={`ewtv-badge ewtv-badge--${status}`}>
      {verification?.label || VERIFICATION_STATUS_LABELS[status] || status}
    </span>
  );
}

export function OfficialSchedulesPanel({ schedules, onReportIssueForTarget }) {
  if (!schedules.length) {
    return (
      <div className="ewtv-panel-box" role="status">
        <p className="ewtv-muted">
          No official tanker schedules match your current filter. Absence of a schedule NEVER means piped supply is normal or water is safe to drink.
        </p>
      </div>
    );
  }

  return (
    <section aria-labelledby="ewtv-schedules-heading">
      <h2 id="ewtv-schedules-heading" className="ewtv-section-heading">
        Official Tanker Schedules ({schedules.length})
      </h2>
      <p className="ewtv-muted">
        Displays issuing authority, service zone, schedule update timestamp, and verification status. Records marked conflicting, stale, incomplete, missing date, or unavailable must be re-verified directly with the utility.
      </p>
      <div className="ewtv-grid">
        {schedules.map((sch) => {
          const isConflict = sch.verification?.status === 'conflicting';
          return (
            <article
              key={sch.id}
              className={`ewtv-card ${isConflict ? 'ewtv-card--conflict' : 'ewtv-card--official'}`}
            >
              <div className="ewtv-card__header">
                <h3 className="ewtv-card__title">{sch.title}</h3>
                <div className="ewtv-badges">
                  <span className="ewtv-badge ewtv-badge--official">Official Layer</span>
                  <VerificationBadge verification={sch.verification} />
                  {sch.verification?.isScheduleExpired && (
                    <span className="ewtv-badge ewtv-badge--expired">Window Expired</span>
                  )}
                </div>
              </div>

              <dl className="ewtv-meta-list">
                <div>
                  <dt>Issuing Authority:</dt>
                  <dd>{sch.issuingAuthority}</dd>
                </div>
                <div>
                  <dt>Service Zone:</dt>
                  <dd>{sch.serviceZone}</dd>
                </div>
                <div>
                  <dt>Schedule Update:</dt>
                  <dd>{sch.scheduleUpdatedAt || 'Missing / Not Published'}</dd>
                </div>
                <div>
                  <dt>Last Verified Date:</dt>
                  <dd>{sch.lastVerifiedDate || 'Missing'}</dd>
                </div>
                <div>
                  <dt>Effective Window:</dt>
                  <dd>
                    {sch.effectiveFrom && sch.effectiveTo
                      ? `${sch.effectiveFrom} to ${sch.effectiveTo}`
                      : 'Not published'}
                  </dd>
                </div>
              </dl>

              <p className="ewtv-muted">{sch.scheduleSummary}</p>
              <p className="ewtv-muted">
                <strong>Verification status note:</strong> {sch.verification?.reason}
              </p>

              {isConflict && (
                <div className="ewtv-lab-warning" role="alert">
                  <strong>Conflict Warning:</strong> Multiple active notices disagree for this zone. Both entries are displayed side-by-side without guessing a winner.
                </div>
              )}

              <div className="ewtv-btn-row">
                {sch.verification?.safeUrl ? (
                  <a
                    className="ewtv-link"
                    href={sch.verification.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Verify on Official Source ({sch.sourceTitle})
                  </a>
                ) : (
                  <span className="ewtv-badge ewtv-badge--unavailable">
                    Source Link Withheld (Unavailable or Unverified Domain)
                  </span>
                )}
                {typeof onReportIssueForTarget === 'function' && (
                  <button
                    type="button"
                    className="ewtv-btn ewtv-btn--secondary"
                    onClick={() => onReportIssueForTarget(sch)}
                  >
                    Log Local Observation
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function AuthorizedSupplyPointsPanel({ supplyPoints }) {
  if (!supplyPoints.length) {
    return (
      <div className="ewtv-panel-box" role="status">
        <p className="ewtv-muted">
          No authorized supply points match the selected filter. Confirm authorized depots directly via your local municipal board.
        </p>
      </div>
    );
  }

  return (
    <section aria-labelledby="ewtv-supply-points-heading">
      <h2 id="ewtv-supply-points-heading" className="ewtv-section-heading">
        Authorized Supply Points &amp; Depots ({supplyPoints.length})
      </h2>
      <p className="ewtv-muted">
        Lists official filling stations, booster depots, zonal reservoirs, and lab accreditation desks. Driver personal phone numbers and live tanker GPS are never displayed.
      </p>
      <div className="ewtv-grid">
        {supplyPoints.map((pt) => (
          <article key={pt.id} className="ewtv-card ewtv-card--official">
            <div className="ewtv-card__header">
              <h3 className="ewtv-card__title">{pt.name}</h3>
              <div className="ewtv-badges">
                <span className="ewtv-badge ewtv-badge--official">
                  {SUPPLY_POINT_TYPE_LABELS[pt.pointType] || pt.pointType}
                </span>
                <VerificationBadge verification={pt.verification} />
              </div>
            </div>

            <dl className="ewtv-meta-list">
              <div>
                <dt>Issuing Authority:</dt>
                <dd>{pt.issuingAuthority}</dd>
              </div>
              <div>
                <dt>Service Zone:</dt>
                <dd>{pt.serviceZone}</dd>
              </div>
              <div>
                <dt>Schedule Update:</dt>
                <dd>{pt.scheduleUpdatedAt || 'Missing / Verify Locally'}</dd>
              </div>
              <div>
                <dt>Operating Window:</dt>
                <dd>{pt.operatingWindow}</dd>
              </div>
              <div>
                <dt>Official Depot Contact:</dt>
                <dd>{pt.officialPhone}</dd>
              </div>
            </dl>

            <p className="ewtv-muted">{pt.authorizationNote}</p>
            <p className="ewtv-muted">
              <strong>Verification status note:</strong> {pt.verification?.reason}
            </p>

            {pt.verification?.safeUrl ? (
              <a
                className="ewtv-link"
                href={pt.verification.safeUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Check Official Depot Listing
              </a>
            ) : (
              <span className="ewtv-badge ewtv-badge--unavailable">
                Official Link Withheld
              </span>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export function AdvisoriesAndContactsPanel({ advisories, contacts }) {
  const complaintContacts = contacts.filter((c) => c.contactType === 'complaint');
  const testingContacts = contacts.filter((c) => c.contactType === 'testing');

  return (
    <section aria-label="Water quality advisories and official complaint and testing contacts">
      <div className="ewtv-lab-warning" role="note">
        <strong>Water-Quality Safety Notice:</strong> {MANDATORY_NON_CERTIFICATION_WARNING}{' '}
        {MANDATORY_NON_LAB_WARNING}
      </div>

      <h2 className="ewtv-section-heading">
        Water-Quality Advisory &amp; Standards Links ({advisories.length})
      </h2>
      <div className="ewtv-grid">
        {advisories.map((adv) => (
          <article key={adv.id} className="ewtv-card ewtv-card--official">
            <div className="ewtv-card__header">
              <h3 className="ewtv-card__title">{adv.title}</h3>
              <div className="ewtv-badges">
                <span className="ewtv-badge ewtv-badge--official">
                  {ADVISORY_CATEGORY_LABELS[adv.category] || adv.category}
                </span>
                <VerificationBadge verification={adv.verification} />
              </div>
            </div>
            <dl className="ewtv-meta-list">
              <div>
                <dt>Issuing Authority:</dt>
                <dd>{adv.issuingAuthority}</dd>
              </div>
              <div>
                <dt>Last Verified Date:</dt>
                <dd>{adv.lastVerifiedDate || 'Missing'}</dd>
              </div>
            </dl>
            <p className="ewtv-muted">{adv.summary}</p>
            {adv.verification?.safeUrl ? (
              <a
                className="ewtv-link"
                href={adv.verification.safeUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open Official Advisory / Portal
              </a>
            ) : (
              <span className="ewtv-badge ewtv-badge--unavailable">Link Withheld</span>
            )}
          </article>
        ))}
      </div>

      <h2 className="ewtv-section-heading">
        Official Complaint &amp; Escalation Contacts ({complaintContacts.length})
      </h2>
      <ContactsTable caption="Official complaint and escalation authority contacts" contacts={complaintContacts} />

      <h2 className="ewtv-section-heading">
        Official Water-Testing &amp; Standards Authority Contacts ({testingContacts.length})
      </h2>
      <ContactsTable caption="Official water-testing and accreditation authority contacts" contacts={testingContacts} />
    </section>
  );
}

export function ContactsTable({ caption, contacts }) {
  return (
    <div className="ewtv-table-wrap" tabIndex={0}>
      <table className="ewtv-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Authority</th>
            <th scope="col">Service Zone</th>
            <th scope="col">Official Helpline</th>
            <th scope="col">Portal &amp; Escalation</th>
            <th scope="col">Guidance</th>
          </tr>
        </thead>
        <tbody>
          {contacts.map((c) => {
            const portalUrl = safeOfficialUrl(c.portalUrl);
            const escalationUrl = safeOfficialUrl(c.escalationUrl);
            return (
              <tr key={c.id}>
                <td><strong>{c.authority}</strong></td>
                <td>{c.serviceZone}</td>
                <td>{c.helpline}</td>
                <td>
                  {portalUrl ? (
                    <a
                      className="ewtv-link"
                      href={portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {c.portalTitle}
                    </a>
                  ) : (
                    <span>Portal link withheld</span>
                  )}
                  <br />
                  {escalationUrl && (
                    <a
                      className="ewtv-link"
                      href={escalationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Escalation / Standards Link
                    </a>
                  )}
                  <div className="ewtv-muted">{c.escalationNote}</div>
                </td>
                <td>{c.guidance}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ReportsAndTrackingPanel({
  jurisdictions,
  schedules,
  draft,
  draftErrors,
  duplicatePreview,
  onDraftChange,
  onSubmitReport,
  reports,
  clusters,
  onTransitionStatus,
  onLinkDuplicate,
  onUnlinkDuplicate,
}) {
  const [statusSelections, setStatusSelections] = useState({});
  const [statusNotes, setStatusNotes] = useState({});
  const [statusRefs, setStatusRefs] = useState({});
  const [linkTargets, setLinkTargets] = useState({});

  const livePiiCategories = detectSensitiveCategories(
    `${draft.serviceZone} ${draft.summary}`,
  );
  const liveSafetyClaimWarning = detectUnverifiedSafetyClaimText(draft.summary);

  return (
    <section aria-label="Resident observations, duplicate handling, and local status tracking">
      <div className="ewtv-lab-warning" role="alert">
        <strong>WARNING — Not a Laboratory Result:</strong> {MANDATORY_NON_LAB_WARNING}
      </div>

      <div className="ewtv-panel-box">
        <h2 className="ewtv-section-heading" style={{ marginTop: 0 }}>
          Log a Local Resident Observation (Unverified)
        </h2>
        <p className="ewtv-muted">
          This form tracks observations <strong>locally in your browser</strong> for duplicate awareness and personal grievance follow-up. It does NOT submit complaints to government portals or verify water quality.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmitReport(null);
          }}
        >
          <div className="ewtv-filter-bar" style={{ marginBottom: '0.75rem' }}>
            <div className="ewtv-field">
              <label htmlFor="ewtv-draft-state">Jurisdiction</label>
              <select
                id="ewtv-draft-state"
                value={draft.stateCode}
                onChange={(e) => onDraftChange('stateCode', e.target.value)}
              >
                {jurisdictions.map((j) => (
                  <option key={j.code} value={j.code}>
                    {j.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="ewtv-field">
              <label htmlFor="ewtv-draft-zone">Service Zone / Ward</label>
              <input
                id="ewtv-draft-zone"
                type="text"
                value={draft.serviceZone}
                onChange={(e) => onDraftChange('serviceZone', e.target.value)}
                placeholder="e.g., Central Zone · Ward 78 - Karol Bagh"
              />
              {draftErrors.serviceZone && (
                <span className="ewtv-error-inline" role="alert">
                  {draftErrors.serviceZone}
                </span>
              )}
            </div>

            <div className="ewtv-field">
              <label htmlFor="ewtv-draft-target">Related Official Schedule (Optional)</label>
              <select
                id="ewtv-draft-target"
                value={draft.targetId}
                onChange={(e) => onDraftChange('targetId', e.target.value)}
              >
                <option value="">General / Unlisted Schedule</option>
                {schedules.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} — {s.serviceZone}
                  </option>
                ))}
              </select>
            </div>

            <div className="ewtv-field">
              <label htmlFor="ewtv-draft-category">Observation Category</label>
              <select
                id="ewtv-draft-category"
                value={draft.category}
                onChange={(e) => onDraftChange('category', e.target.value)}
              >
                {REPORT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {REPORT_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
              {draftErrors.category && (
                <span className="ewtv-error-inline" role="alert">
                  {draftErrors.category}
                </span>
              )}
            </div>

            <div className="ewtv-field">
              <label htmlFor="ewtv-draft-date">Observed Date</label>
              <input
                id="ewtv-draft-date"
                type="date"
                value={draft.observedDate}
                onChange={(e) => onDraftChange('observedDate', e.target.value)}
              />
              {draftErrors.observedDate && (
                <span className="ewtv-error-inline" role="alert">
                  {draftErrors.observedDate}
                </span>
              )}
            </div>

            <div className="ewtv-field">
              <label htmlFor="ewtv-draft-ref">Official Docket Ref (Auto-Masked)</label>
              <input
                id="ewtv-draft-ref"
                type="text"
                value={draft.complaintRef}
                onChange={(e) => onDraftChange('complaintRef', e.target.value)}
                placeholder="Optional — stored as ***XXXX"
              />
            </div>
          </div>

          <div className="ewtv-field" style={{ marginBottom: '0.75rem' }}>
            <label htmlFor="ewtv-draft-summary">
              Factual Observation (Avoid Phone Numbers, Aadhaar, Door Numbers, or Lab Claims)
            </label>
            <textarea
              id="ewtv-draft-summary"
              value={draft.summary}
              onChange={(e) => onDraftChange('summary', e.target.value)}
              placeholder="Describe what you observed (time window, missed trip, seal concern, or odour/colour note). Never treat this as a lab test."
            />
            {draftErrors.summary && (
              <span className="ewtv-error-inline" role="alert">
                {draftErrors.summary}
              </span>
            )}
          </div>

          {livePiiCategories.length > 0 && (
            <div className="ewtv-lab-warning" role="alert">
              <strong>Personal Data Detected:</strong> {livePiiCategories.join(', ')}. Detected identifiers will be automatically redacted before saving locally.
            </div>
          )}

          {liveSafetyClaimWarning && (
            <div className="ewtv-lab-warning" role="alert">
              <strong>Unverified Safety Claim Warning:</strong> Your text mentions a lab or water-safety claim. This tool will NOT accept or display that wording as certified fact — only accredited laboratory reports can verify potability.
            </div>
          )}

          {duplicatePreview.length > 0 && (
            <div className="ewtv-dup-box" role="status">
              <strong>
                Possible Duplicate Report{duplicatePreview.length > 1 ? 's' : ''} Detected ({duplicatePreview.length}):
              </strong>
              <p style={{ margin: '0.35rem 0' }}>
                Linking as a duplicate prevents double-counting while keeping your observation visible in the cluster history.
              </p>
              <ul className="ewtv-timeline">
                {duplicatePreview.slice(0, 3).map((dup) => (
                  <li key={dup.reportId}>
                    <strong>{dup.reportId}</strong> (canonical: {dup.canonicalId}) — {dup.score}% match ({dup.reasons.join('; ')})
                    <div className="ewtv-btn-row">
                      <button
                        type="button"
                        className="ewtv-btn ewtv-btn--secondary"
                        onClick={() => onSubmitReport(dup.canonicalId)}
                      >
                        Link as Duplicate of {dup.canonicalId}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="ewtv-btn-row">
            <button type="submit" className="ewtv-btn">
              {duplicatePreview.length > 0
                ? 'Log as Separate Unverified Report'
                : 'Log Unverified Local Observation'}
            </button>
          </div>
        </form>
      </div>

      <h2 className="ewtv-section-heading">
        Duplicate Report Clusters ({clusters.length})
      </h2>
      <p className="ewtv-muted">
        Derived grouping based on jurisdiction, zone, schedule target, category, and date window. Counts under {PRIVACY_SUPPRESSION_THRESHOLD} are flagged as small-count suppressed for public aggregate views. Clusters are NEVER laboratory results.
      </p>
      <div className="ewtv-grid">
        {clusters.map((cluster) => (
          <article key={cluster.canonicalId} className="ewtv-card ewtv-card--citizen">
            <div className="ewtv-card__header">
              <h3 className="ewtv-card__title">Cluster: {cluster.canonicalId}</h3>
              <div className="ewtv-badges">
                <span className="ewtv-badge ewtv-badge--unverified">
                  Not a Lab Result
                </span>
                <span className="ewtv-badge ewtv-badge--unverified">
                  {cluster.totalReports} Report{cluster.totalReports === 1 ? '' : 's'}
                </span>
              </div>
            </div>
            <dl className="ewtv-meta-list">
              <div>
                <dt>Service Zone:</dt>
                <dd>{cluster.serviceZone}</dd>
              </div>
              <div>
                <dt>Category:</dt>
                <dd>{REPORT_CATEGORY_LABELS[cluster.category] || cluster.category}</dd>
              </div>
              <div>
                <dt>Linked Duplicates:</dt>
                <dd>
                  {cluster.duplicateIds.length > 0
                    ? cluster.duplicateIds.join(', ')
                    : 'None linked'}
                </dd>
              </div>
              <div>
                <dt>Public Count Privacy Note:</dt>
                <dd>
                  {cluster.smallCountSuppressed
                    ? `Suppressed in public aggregates (< ${PRIVACY_SUPPRESSION_THRESHOLD} reports)`
                    : 'Meets aggregate display threshold'}
                </dd>
              </div>
            </dl>
          </article>
        ))}
      </div>

      <h2 className="ewtv-section-heading">
        Tracked Resident Reports &amp; Status History ({reports.length})
      </h2>
      <div className="ewtv-grid">
        {reports.map((rep) => {
          const nextOptions = (ALLOWED_STATUS_TRANSITIONS[rep.status] || []).filter(
            (st) => st !== 'duplicate_linked' || Boolean(rep.duplicateOfId),
          );
          const candidateParents = reports.filter(
            (other) => other.id !== rep.id && other.duplicateOfId !== rep.id,
          );
          return (
            <article key={rep.id} className="ewtv-card ewtv-card--citizen">
              <div className="ewtv-card__header">
                <h3 className="ewtv-card__title">{rep.id}</h3>
                <div className="ewtv-badges">
                  <span className="ewtv-badge ewtv-badge--unverified">
                    UNVERIFIED · NOT A LAB RESULT
                  </span>
                  <span className="ewtv-badge ewtv-badge--review_due_soon">
                    {REPORT_STATUS_LABELS[rep.status] || rep.status}
                  </span>
                </div>
              </div>

              <dl className="ewtv-meta-list">
                <div>
                  <dt>Service Zone:</dt>
                  <dd>{rep.serviceZone}</dd>
                </div>
                <div>
                  <dt>Category:</dt>
                  <dd>{REPORT_CATEGORY_LABELS[rep.category] || rep.category}</dd>
                </div>
                <div>
                  <dt>Observed Date:</dt>
                  <dd>{rep.observedDate}</dd>
                </div>
                <div>
                  <dt>Masked Official Ref:</dt>
                  <dd>{rep.maskedReference || 'Not recorded yet'}</dd>
                </div>
                <div>
                  <dt>Duplicate Of:</dt>
                  <dd>{rep.duplicateOfId || 'Canonical / Standalone'}</dd>
                </div>
              </dl>

              <p>{rep.summary}</p>
              {rep.unverifiedSafetyClaimDetected && (
                <div className="ewtv-lab-warning" role="note">
                  Contains unverified safety-claim wording — NOT laboratory certification.
                </div>
              )}

              <div>
                <strong>Status Timeline (Local Only):</strong>
                <ul className="ewtv-timeline">
                  {(rep.statusHistory || []).map((entry, idx) => (
                    <li key={`${rep.id}-${idx}-${entry.status}`}>
                      <strong>{REPORT_STATUS_LABELS[entry.status] || entry.status}</strong> ({entry.at}): {entry.note}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="ewtv-field" style={{ marginTop: '0.4rem' }}>
                <label htmlFor={`ewtv-status-${rep.id}`}>Update Local Tracking Status</label>
                <select
                  id={`ewtv-status-${rep.id}`}
                  value={statusSelections[rep.id] || ''}
                  onChange={(e) =>
                    setStatusSelections((prev) => ({ ...prev, [rep.id]: e.target.value }))
                  }
                >
                  <option value="">Choose next status...</option>
                  {nextOptions.map((st) => (
                    <option key={st} value={st}>
                      {REPORT_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  aria-label={`Optional docket reference for ${rep.id}`}
                  placeholder="Optional docket ref (auto-masked)"
                  value={statusRefs[rep.id] || ''}
                  onChange={(e) =>
                    setStatusRefs((prev) => ({ ...prev, [rep.id]: e.target.value }))
                  }
                />
                <input
                  type="text"
                  aria-label={`Status update note for ${rep.id}`}
                  placeholder="Optional status note (no PII)"
                  value={statusNotes[rep.id] || ''}
                  onChange={(e) =>
                    setStatusNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                  }
                />
                <div className="ewtv-btn-row">
                  <button
                    type="button"
                    className="ewtv-btn"
                    disabled={!statusSelections[rep.id]}
                    onClick={() => {
                      const next = statusSelections[rep.id];
                      if (!next) return;
                      onTransitionStatus(
                        rep.id,
                        next,
                        statusNotes[rep.id] || '',
                        statusRefs[rep.id] || '',
                      );
                      setStatusSelections((prev) => ({ ...prev, [rep.id]: '' }));
                      setStatusNotes((prev) => ({ ...prev, [rep.id]: '' }));
                      setStatusRefs((prev) => ({ ...prev, [rep.id]: '' }));
                    }}
                  >
                    Save Status Update
                  </button>
                </div>
              </div>

              {rep.duplicateOfId ? (
                <div className="ewtv-btn-row">
                  <button
                    type="button"
                    className="ewtv-btn ewtv-btn--secondary"
                    onClick={() => onUnlinkDuplicate(rep.id)}
                  >
                    Unlink from {rep.duplicateOfId}
                  </button>
                </div>
              ) : (
                candidateParents.length > 0 && (
                  <div className="ewtv-field" style={{ marginTop: '0.4rem' }}>
                    <label htmlFor={`ewtv-link-${rep.id}`}>Mark as Duplicate Of</label>
                    <select
                      id={`ewtv-link-${rep.id}`}
                      value={linkTargets[rep.id] || ''}
                      onChange={(e) =>
                        setLinkTargets((prev) => ({ ...prev, [rep.id]: e.target.value }))
                      }
                    >
                      <option value="">Select canonical report...</option>
                      {candidateParents.map((other) => (
                        <option key={other.id} value={other.id}>
                          {other.id} ({other.observedDate})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="ewtv-btn ewtv-btn--secondary"
                      disabled={!linkTargets[rep.id]}
                      onClick={() => {
                        const target = linkTargets[rep.id];
                        if (!target) return;
                        onLinkDuplicate(rep.id, target);
                        setLinkTargets((prev) => ({ ...prev, [rep.id]: '' }));
                      }}
                    >
                      Link Duplicate
                    </button>
                  </div>
                )
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function GuidanceAndExportsPanel({
  steps,
  consentGiven,
  onToggleConsent,
  onClearSavedData,
  includeReportsInExport,
  onToggleIncludeReports,
  onDownloadJson,
  onDownloadCsv,
  showPrintable,
  onTogglePrintable,
  printableText,
}) {
  return (
    <section aria-label="Complaint submission guidance, storage consent, and exports">
      <div className="ewtv-panel-box">
        <h2 className="ewtv-section-heading" style={{ marginTop: 0 }}>
          Complaint Submission &amp; Escalation Guidance
        </h2>
        <ol className="ewtv-steps-list">
          {steps.map((item) => (
            <li key={item.step}>
              <strong>{item.title}:</strong> {item.detail}
            </li>
          ))}
        </ol>
      </div>

      <div className="ewtv-panel-box">
        <h2 className="ewtv-section-heading" style={{ marginTop: 0 }}>
          Local Browser Storage &amp; Privacy-Safe Exports
        </h2>
        <p className="ewtv-muted">
          Persistence is <strong>off by default</strong>. Only scrubbed, non-PII local reports and masked docket references are saved if you opt in. All exports embed mandatory non-certification and non-laboratory-result warnings.
        </p>
        <div className="ewtv-btn-row" style={{ marginBottom: '0.75rem' }}>
          <label className="ewtv-checkbox-label">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => onToggleConsent(e.target.checked)}
            />
            Opt in to save local reports in this browser only
          </label>
          <button
            type="button"
            className="ewtv-btn ewtv-btn--danger"
            onClick={onClearSavedData}
          >
            Clear All Saved Data
          </button>
        </div>

        <div className="ewtv-btn-row">
          <label className="ewtv-checkbox-label">
            <input
              type="checkbox"
              checked={includeReportsInExport}
              onChange={(e) => onToggleIncludeReports(e.target.checked)}
            />
            Include unverified local resident reports in exports
          </label>
        </div>

        <div className="ewtv-btn-row">
          <button type="button" className="ewtv-btn" onClick={onDownloadJson}>
            Export JSON
          </button>
          <button
            type="button"
            className="ewtv-btn ewtv-btn--secondary"
            onClick={onDownloadCsv}
          >
            Export Formula-Safe CSV
          </button>
          <button
            type="button"
            className="ewtv-btn ewtv-btn--secondary"
            onClick={onTogglePrintable}
          >
            {showPrintable ? 'Hide Printable Summary' : 'Preview Printable Summary'}
          </button>
        </div>

        {showPrintable && (
          <pre className="ewtv-printable" style={{ marginTop: '0.85rem' }}>
            {printableText}
          </pre>
        )}
      </div>
    </section>
  );
}
