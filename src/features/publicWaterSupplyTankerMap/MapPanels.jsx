/**
 * @file MapPanels.jsx
 * @description Presentational, accessible sub-panels for the Public Water
 * Supply Interruption Notice & Tanker Deployment Accountability Map (#6444).
 *
 * Enforces explicit visual and semantic separation between Official Notices
 * (official) and unverified Citizen-Submitted Reports (citizen_report).
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DEPARTMENT_TRACKS_META,
  DOCUMENT_CHECKLIST_ITEMS,
  ESCALATION_TIERS,
  GLOSSARY_TERMS,
  GUIDE_META,
  SERVICE_VARIATIONS_META,
  STATE_PROFILES,
} from './catalog.js';
import { maskComplaintReference, scrubPersonalInfo } from './privacy.js';
import {
  NOTICE_CATEGORY_LABELS,
  REPORT_TYPES,
  REPORT_TYPE_LABELS,
} from './schema.js';

export function HealthBadge({ health }) {
  if (!health) {
    return <span className="wsm-badge wsm-badge--unavailable">Status: Unavailable</span>;
  }
  return (
    <span className={`wsm-badge wsm-badge--${health.status}`}>
      Source: {health.label}
    </span>
  );
}

export function DisclaimerBanner() {
  return (
    <aside className="wsm-banner" aria-label="Independent guide limitations and non-claims">
      <h2>{GUIDE_META.disclaimerHeadline}</h2>
      <ul>
        {GUIDE_META.disclaimerPoints.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </aside>
  );
}

export function ContextSelectors({
  stateCode,
  district,
  customDistrict,
  customWard,
  departmentTrack,
  serviceVariation,
  context,
  onStateChange,
  onDistrictChange,
  onCustomDistrictChange,
  onCustomWardChange,
  onDepartmentChange,
  onServiceChange,
}) {
  const { stateProfile, isFallback } = context;

  return (
    <section className="wsm-card" aria-labelledby="wsm-context-heading">
      <h2 id="wsm-context-heading" className="wsm-section-title">
        Jurisdiction, Department &amp; Service Selector
      </h2>
      <p className="wsm-muted">
        Select your State/UT, district, managing department track, and service variation.
        Unlisted localities use the national fallback without hard-coding a single city.
      </p>

      <div className="wsm-selectors-grid">
        <div className="wsm-field">
          <label htmlFor="wsm-state-select">State / Union Territory</label>
          <select
            id="wsm-state-select"
            value={stateCode}
            onChange={(e) => onStateChange(e.target.value)}
          >
            {STATE_PROFILES.map((profile) => (
              <option key={profile.code} value={profile.code}>
                {profile.name}
              </option>
            ))}
          </select>
        </div>

        <div className="wsm-field">
          <label htmlFor="wsm-district-select">District / Utility Zone</label>
          <select
            id="wsm-district-select"
            value={district}
            onChange={(e) => onDistrictChange(e.target.value)}
          >
            {stateProfile.districts.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="wsm-field">
          <label htmlFor="wsm-dept-select">Department Track</label>
          <select
            id="wsm-dept-select"
            value={departmentTrack}
            onChange={(e) => onDepartmentChange(e.target.value)}
          >
            {DEPARTMENT_TRACKS_META.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.label}
              </option>
            ))}
          </select>
        </div>

        <div className="wsm-field">
          <label htmlFor="wsm-service-select">Service Variation</label>
          <select
            id="wsm-service-select"
            value={serviceVariation}
            onChange={(e) => onServiceChange(e.target.value)}
          >
            {SERVICE_VARIATIONS_META.map((service) => (
              <option key={service.id} value={service.id}>
                {service.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isFallback && (
        <div className="wsm-selectors-grid" style={{ marginTop: '0.85rem' }}>
          <div className="wsm-field">
            <label htmlFor="wsm-custom-district">Custom District / Town</label>
            <input
              id="wsm-custom-district"
              type="text"
              value={customDistrict}
              onChange={(e) => onCustomDistrictChange(e.target.value)}
              placeholder="e.g., Sample District"
            />
          </div>
          <div className="wsm-field">
            <label htmlFor="wsm-custom-ward">Custom Ward / Habitation (no house no.)</label>
            <input
              id="wsm-custom-ward"
              type="text"
              value={customWard}
              onChange={(e) => onCustomWardChange(e.target.value)}
              placeholder="e.g., North Ward Standpost Area"
            />
          </div>
        </div>
      )}
    </section>
  );
}

export function SummaryStrip({ summary, referenceDate }) {
  return (
    <section className="wsm-summary-grid" aria-label="Accountability overview metrics">
      <div className="wsm-kpi wsm-kpi--official">
        <div className="wsm-kpi__label">Official Active Notices</div>
        <div className="wsm-kpi__value">{summary.officialActiveCount}</div>
        <div className="wsm-kpi__sub">
          Illustrative catalog • Ref {referenceDate} • {summary.officialHistoryCount} archived/expired
        </div>
      </div>

      <div className="wsm-kpi wsm-kpi--official">
        <div className="wsm-kpi__label">Tanker Window Notices</div>
        <div className="wsm-kpi__value">{summary.officialTankerWindowCount}</div>
        <div className="wsm-kpi__sub">Published windows only — no live GPS or ETA</div>
      </div>

      <div className="wsm-kpi wsm-kpi--alert">
        <div className="wsm-kpi__label">Source &amp; Conflict Alerts</div>
        <div className="wsm-kpi__value">{summary.sourceAlertsTotal}</div>
        <div className="wsm-kpi__sub">
          {summary.staleSources} stale • {summary.unavailableSources} unavailable •{' '}
          {summary.missingDateSources} undated • {summary.conflictingSources} conflicting
        </div>
      </div>

      <div className="wsm-kpi wsm-kpi--citizen">
        <div className="wsm-kpi__label">Citizen Reports (Unverified)</div>
        <div className="wsm-kpi__value">
          {summary.citizenReportSummary.suppressed
            ? '<5'
            : summary.citizenReportSummary.display}
        </div>
        <div className="wsm-kpi__sub">
          {summary.citizenReportSummary.suppressed
            ? summary.citizenReportSummary.display
            : 'Strictly separate from official notices'}
        </div>
      </div>
    </section>
  );
}

function OfficialNoticeCard({ notice }) {
  const isConflict = notice.isConflict;
  const health = notice.sourceHealth;
  return (
    <article
      className={`wsm-card wsm-card--official${isConflict ? ' wsm-card--conflict' : ''}`}
      aria-label={`Official notice: ${notice.title}`}
    >
      <div className="wsm-badge-row">
        <span className="wsm-badge wsm-badge--official">
          OFFICIAL {notice.isIllustrativeSample ? '(ILLUSTRATIVE SAMPLE)' : ''}
        </span>
        <span className="wsm-badge wsm-badge--neutral">{notice.categoryLabel}</span>
        <span className="wsm-badge wsm-badge--neutral">
          Lifecycle: {notice.effectiveLifecycle.toUpperCase()}
        </span>
        <HealthBadge health={health} />
        {isConflict && (
          <span className="wsm-badge wsm-badge--conflicting">CONFLICTING TIMINGS</span>
        )}
      </div>

      <h3 style={{ margin: '0.2rem 0 0.35rem', fontSize: '1.03rem' }}>{notice.title}</h3>
      <p className="wsm-muted" style={{ marginBottom: '0.5rem' }}>
        {notice.summary}
      </p>

      <div className="wsm-meta-list">
        <div>
          <strong>Ward:</strong> {notice.wardLabel} ({notice.district})
        </div>
        <div>
          <strong>Notice Ref:</strong> {notice.officialNoticeRef}
        </div>
        <div>
          <strong>Published:</strong> {notice.publishedAt}
        </div>
        <div>
          <strong>Window:</strong> {notice.effectiveFrom}
          {notice.effectiveTo ? ` → ${notice.effectiveTo}` : ' (open-ended)'}
        </div>
        <div>
          <strong>Last Verified:</strong> {notice.lastVerifiedDate || 'MISSING DATE'}
        </div>
        <div>
          <strong>Source Authority:</strong> {notice.source?.authority || 'Unavailable'}
        </div>
      </div>

      <p className="wsm-field-hint" style={{ marginTop: '0.35rem' }}>
        <strong>Tanker / follow-up note:</strong> {notice.tankerContingencyNote}
      </p>

      {notice.supersedesNoticeTitle && (
        <p className="wsm-field-hint" style={{ marginTop: '0.25rem' }}>
          <strong>Revision history:</strong> Supersedes &ldquo;{notice.supersedesNoticeTitle}&rdquo; ({notice.supersedesId}).
        </p>
      )}
      {notice.supersededByNoticeTitle && (
        <p className="wsm-field-hint" style={{ marginTop: '0.25rem' }}>
          <strong>Superseded:</strong> Replaced by &ldquo;{notice.supersededByNoticeTitle}&rdquo; ({notice.supersededBy}).
        </p>
      )}

      {health?.alertRequired && (
        <div className="wsm-alert" role="alert">
          <strong>Verification Alert ({health.label}):</strong> {health.reason}
        </div>
      )}

      <p style={{ margin: '0.45rem 0 0', fontSize: '0.86rem' }}>
        {health?.clickableUrl ? (
          <a href={health.clickableUrl} target="_blank" rel="noopener noreferrer">
            Official Source Link ({notice.source?.jurisdiction || notice.district})
          </a>
        ) : (
          <span>
            Official clickable link unavailable — verify via local control room or{' '}
            <a href="https://services.india.gov.in/" target="_blank" rel="noopener noreferrer">
              National Services Portal
            </a>
            .
          </span>
        )}
      </p>
    </article>
  );
}

function CitizenReportCard({ report, onRemoveLocal }) {
  return (
    <article
      className="wsm-card wsm-card--citizen"
      aria-label={`Unverified citizen report in ${report.wardLabel}`}
    >
      <div className="wsm-badge-row">
        <span className="wsm-badge wsm-badge--citizen">
          UNVERIFIED CITIZEN REPORT {report.isIllustrativeSample ? '(SAMPLE)' : '(LOCAL ONLY)'}
        </span>
        <span className="wsm-badge wsm-badge--neutral">
          {REPORT_TYPE_LABELS[report.reportType] || report.reportType}
        </span>
      </div>

      <p style={{ margin: '0.25rem 0 0.45rem', fontSize: '0.94rem' }}>{report.summary}</p>

      <div className="wsm-meta-list">
        <div>
          <strong>Ward:</strong> {report.wardLabel}
        </div>
        <div>
          <strong>Observed:</strong> {report.observedDate}
        </div>
        <div>
          <strong>Complaint Ref:</strong> {report.maskedReference || 'Not provided'}
        </div>
        <div>
          <strong>Official Status:</strong> Not verified by authority
        </div>
      </div>

      {Array.isArray(report.redactionsApplied) && report.redactionsApplied.length > 0 && (
        <p className="wsm-field-hint">
          Privacy redactions applied: {report.redactionsApplied.join(', ')}
        </p>
      )}

      {!report.isIllustrativeSample && typeof onRemoveLocal === 'function' && (
        <div style={{ marginTop: '0.5rem' }}>
          <button
            type="button"
            className="wsm-btn wsm-btn--danger"
            onClick={() => onRemoveLocal(report.id)}
          >
            Remove Local Entry
          </button>
        </div>
      )}
    </article>
  );
}

export function AccountabilityMapPanel({
  mapCells,
  selectedWardId,
  onSelectWard,
  viewMode,
  onViewModeChange,
  enrichedNotices,
  citizenReports,
  context,
  onRemoveLocalReport,
}) {
  const activeCell =
    mapCells.find((cell) => cell.wardId === selectedWardId) || mapCells[0] || null;

  const wardNotices = activeCell
    ? enrichedNotices.filter((n) => n.wardId === activeCell.wardId)
    : [];
  const wardReports = activeCell
    ? citizenReports.filter(
        (r) =>
          r.wardId === activeCell.wardId ||
          (activeCell.wardId === 'OTHER-W1' &&
            r.stateCode === 'other_state_ut' &&
            r.wardLabel.toLowerCase() === activeCell.wardLabel.toLowerCase())
      )
    : [];

  return (
    <section aria-labelledby="wsm-map-heading">
      <div className="wsm-toolbar">
        <div>
          <h2 id="wsm-map-heading" className="wsm-section-title">
            Ward-Level Accountability Map ({context.resolvedDistrictName})
          </h2>
          <p className="wsm-muted" style={{ marginBottom: 0 }}>
            Schematic offline-friendly ward grid — NO live GPS tracking, external map tiles,
            or arrival ETAs. Missing notices never mean supply is normal.
          </p>
        </div>

        <div className="wsm-toggle-group" role="group" aria-label="Map or list display toggle">
          <button
            type="button"
            className="wsm-btn"
            aria-pressed={viewMode === 'map'}
            onClick={() => onViewModeChange('map')}
          >
            Map View
          </button>
          <button
            type="button"
            className="wsm-btn"
            aria-pressed={viewMode === 'list'}
            onClick={() => onViewModeChange('list')}
          >
            List View
          </button>
        </div>
      </div>

      <div className="wsm-map-legend" aria-label="Layer legend">
        <span>
          <span className="wsm-badge wsm-badge--official">Solid Blue</span> Official Notice Layer
        </span>
        <span>
          <span className="wsm-badge wsm-badge--citizen">Dashed Amber</span> Unverified Citizen
          Reports (&lt;5 suppressed)
        </span>
        <span>
          <span className="wsm-badge wsm-badge--conflicting">Red Alert</span> Emergency / Conflict /
          Stale
        </span>
      </div>

      {mapCells.length === 0 ? (
        <EmptyState
          title="No wards configured"
          message="Select another district or enter a custom ward in Other State / UT."
          provenanceNote="Missing ward records never imply normal piped supply."
        />
      ) : viewMode === 'map' ? (
        <div className="wsm-map-grid" role="group" aria-label="Schematic ward map grid">
          {mapCells.map((cell) => {
            const isSelected = activeCell?.wardId === cell.wardId;
            return (
              <button
                key={cell.wardId}
                type="button"
                className={`wsm-ward-tile wsm-ward-tile--${cell.officialLayer.dominantCategory}${isSelected ? ' wsm-ward-tile--selected' : ''}`}
                aria-pressed={isSelected}
                aria-label={`${cell.wardLabel}, ${cell.officialLayer.dominantStatusLabel}, ${cell.officialLayer.activeCount} active official notices, citizen reports: ${cell.citizenLayer.suppressedSummary.display}`}
                onClick={() => onSelectWard(cell.wardId)}
              >
                <span className="wsm-ward-tile__name">{cell.wardLabel}</span>
                <span className="wsm-ward-tile__meta">{cell.zone}</span>
                <div className="wsm-badge-row">
                  <span className="wsm-badge wsm-badge--official">
                    Official: {cell.officialLayer.activeCount}
                  </span>
                  <span className="wsm-badge wsm-badge--citizen">
                    Citizen:{' '}
                    {cell.citizenLayer.suppressedSummary.suppressed
                      ? '<5 suppressed'
                      : cell.citizenLayer.suppressedSummary.display}
                  </span>
                </div>
                <span className="wsm-ward-tile__meta">
                  <strong>{cell.officialLayer.dominantStatusLabel}</strong>
                </span>
                {cell.officialLayer.hasConflict && (
                  <span className="wsm-badge wsm-badge--conflicting">Conflict Detected</span>
                )}
                {cell.officialLayer.hasStaleOrUnavailable && (
                  <span className="wsm-badge wsm-badge--stale">Stale / Unavailable Source</span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="wsm-table-wrap">
          <table className="wsm-table">
            <caption className="wsm-sr-only">
              Accessible list equivalent of the ward accountability map
            </caption>
            <thead>
              <tr>
                <th scope="col">Ward / Zone</th>
                <th scope="col">Official Status (Layer 1)</th>
                <th scope="col">Active Notices</th>
                <th scope="col">Latest Source Date</th>
                <th scope="col">Citizen Reports (Unverified, Layer 2)</th>
                <th scope="col">Inspect</th>
              </tr>
            </thead>
            <tbody>
              {mapCells.map((cell) => (
                <tr key={cell.wardId}>
                  <td>
                    <strong>{cell.wardLabel}</strong>
                    <div className="wsm-field-hint">{cell.zone}</div>
                  </td>
                  <td>{cell.officialLayer.dominantStatusLabel}</td>
                  <td>{cell.officialLayer.activeCount}</td>
                  <td>{cell.officialLayer.latestSourceDate || 'None loaded'}</td>
                  <td>{cell.citizenLayer.suppressedSummary.display}</td>
                  <td>
                    <button
                      type="button"
                      className="wsm-btn"
                      aria-pressed={activeCell?.wardId === cell.wardId}
                      onClick={() => onSelectWard(cell.wardId)}
                    >
                      {activeCell?.wardId === cell.wardId ? 'Selected' : 'View Ward'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeCell && (
        <div className="wsm-card" style={{ marginTop: '1rem' }}>
          <h3 className="wsm-section-title">
            Selected Ward: {activeCell.wardLabel} ({activeCell.zone})
          </h3>
          <p className="wsm-muted">
            <strong>Derived summary (not an official ruling):</strong>{' '}
            {activeCell.derivedLayer.statusNote}
          </p>

          <div className="wsm-split-layers">
            <div>
              <h4 style={{ margin: '0 0 0.5rem' }}>
                Official Notices Layer ({wardNotices.length})
              </h4>
              {wardNotices.length === 0 ? (
                <EmptyState
                  compact
                  title="No official notices loaded for this ward"
                  message="Verify current supply status directly with the water authority helpline."
                  provenanceNote="Missing notice ≠ normal supply or safe drinking water."
                />
              ) : (
                wardNotices.map((notice) => (
                  <OfficialNoticeCard key={notice.id} notice={notice} />
                ))
              )}
            </div>

            <div>
              <h4 style={{ margin: '0 0 0.5rem' }}>
                Unverified Citizen Reports Layer (
                {activeCell.citizenLayer.suppressedSummary.display})
              </h4>
              {activeCell.citizenLayer.suppressedSummary.suppressed && (
                <div className="wsm-alert" role="status">
                  Small-count privacy protection active: exact ward count is suppressed
                  because fewer than 5 citizen observations are present.
                </div>
              )}
              {wardReports.length === 0 ? (
                <EmptyState
                  compact
                  title="No citizen observations recorded"
                  message="You can log a privacy-scrubbed local observation in Tab 3."
                />
              ) : (
                wardReports.map((report) => (
                  <CitizenReportCard
                    key={report.id}
                    report={report}
                    onRemoveLocal={onRemoveLocalReport}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function NoticesFeedPanel({
  notices,
  filters,
  onFiltersChange,
}) {
  return (
    <section aria-labelledby="wsm-notices-heading">
      <h2 id="wsm-notices-heading" className="wsm-section-title">
        Official Interruptions, Tanker Deployments &amp; Restoration Advisories
      </h2>
      <p className="wsm-muted">
        Filter illustrative official notices by category, lifecycle history, conflicts, or
        keywords. Expired, superseded, stale, and conflicting records stay explicitly labelled.
      </p>

      <div className="wsm-card">
        <div className="wsm-selectors-grid">
          <div className="wsm-field">
            <label htmlFor="wsm-notice-search">Search notices</label>
            <input
              id="wsm-notice-search"
              type="search"
              value={filters.searchText}
              onChange={(e) =>
                onFiltersChange({ ...filters, searchText: e.target.value })
              }
              placeholder="Ward, reference, or keyword"
            />
          </div>

          <div className="wsm-field">
            <label htmlFor="wsm-notice-category">Notice Category</label>
            <select
              id="wsm-notice-category"
              value={filters.category}
              onChange={(e) =>
                onFiltersChange({ ...filters, category: e.target.value })
              }
            >
              <option value="ALL">All Categories</option>
              {Object.entries(NOTICE_CATEGORY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="wsm-field">
            <label htmlFor="wsm-notice-lifecycle">Lifecycle Filter</label>
            <select
              id="wsm-notice-lifecycle"
              value={filters.lifecycleFilter}
              onChange={(e) =>
                onFiltersChange({ ...filters, lifecycleFilter: e.target.value })
              }
            >
              <option value="active_only">Active Only</option>
              <option value="include_history">Include Expired &amp; Superseded</option>
              <option value="conflicts_only">Conflicts Only</option>
            </select>
          </div>
        </div>
      </div>

      {notices.length === 0 ? (
        <EmptyState
          title="No official notices match these filters"
          message="Try resetting category or including archived/expired records."
          actionLabel="Reset Notice Filters"
          onAction={() =>
            onFiltersChange({
              ...filters,
              category: 'ALL',
              lifecycleFilter: 'include_history',
              searchText: '',
            })
          }
          provenanceNote="Absence of notices never confirms normal supply or water safety."
        />
      ) : (
        notices.map((notice) => (
          <OfficialNoticeCard key={notice.id} notice={notice} />
        ))
      )}
    </section>
  );
}

export function CitizenReportsPanel({
  context,
  citizenReports,
  draft,
  draftErrors,
  consentGiven,
  onConsentChange,
  onDraftChange,
  onSubmitDraft,
  onRemoveLocalReport,
  onClearSavedData,
  lastActionMessage,
}) {
  const previewScrub = scrubPersonalInfo(draft.summary || '');
  const previewRef = maskComplaintReference(draft.complaintRef || '');

  return (
    <section aria-labelledby="wsm-citizen-heading">
      <h2 id="wsm-citizen-heading" className="wsm-section-title">
        Citizen-Submitted Observations (Unverified &amp; Local Only)
      </h2>
      <p className="wsm-muted">
        Entries stay inside your browser unless you export them — nothing is submitted to a
        government authority. Personal identifiers (phone, email, Aadhaar, PAN, OTP, house
        numbers, consumer IDs) are automatically scrubbed and complaint references are masked.
      </p>

      <div className="wsm-consent-row">
        <label className="wsm-consent-label" htmlFor="wsm-consent-checkbox">
          <input
            id="wsm-consent-checkbox"
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => onConsentChange(e.target.checked)}
          />
          <span>
            Save my local observations &amp; checklist in browser storage (opt-in only; off by
            default)
          </span>
        </label>
        <button
          type="button"
          className="wsm-btn wsm-btn--danger"
          onClick={onClearSavedData}
        >
          Clear All Saved Data
        </button>
      </div>

      {lastActionMessage && (
        <div className="wsm-status-toast" role="status" aria-live="polite">
          {lastActionMessage}
        </div>
      )}

      <form className="wsm-card" onSubmit={onSubmitDraft} noValidate>
        <h3 style={{ marginTop: 0 }}>Log a Privacy-Safe Local Observation</h3>
        <p className="wsm-field-hint" style={{ marginBottom: '0.75rem' }}>
          File and photo uploads are disabled to prevent leaking EXIF coordinates or personal
          images. Do not enter house/flat numbers or personal phone numbers.
        </p>

        {draftErrors.form && (
          <div className="wsm-alert" role="alert">
            {draftErrors.form}
          </div>
        )}

        <div className="wsm-form-grid">
          <div className="wsm-field">
            <label htmlFor="wsm-draft-ward">Ward / Locality</label>
            <select
              id="wsm-draft-ward"
              value={draft.wardId}
              onChange={(e) => {
                const chosen = context.resolvedWards.find(
                  (w) => w.id === e.target.value
                );
                onDraftChange({
                  ...draft,
                  wardId: e.target.value,
                  wardLabel: chosen ? chosen.label : context.resolvedWards[0]?.label || '',
                });
              }}
              aria-invalid={Boolean(draftErrors.wardLabel)}
            >
              {context.resolvedWards.map((ward) => (
                <option key={ward.id} value={ward.id}>
                  {ward.label}
                </option>
              ))}
            </select>
            {draftErrors.wardLabel && (
              <p className="wsm-field-error" role="alert">
                {draftErrors.wardLabel}
              </p>
            )}
          </div>

          <div className="wsm-field">
            <label htmlFor="wsm-draft-type">Observation Type</label>
            <select
              id="wsm-draft-type"
              value={draft.reportType}
              onChange={(e) =>
                onDraftChange({ ...draft, reportType: e.target.value })
              }
              aria-invalid={Boolean(draftErrors.reportType)}
            >
              {REPORT_TYPES.map((typeKey) => (
                <option key={typeKey} value={typeKey}>
                  {REPORT_TYPE_LABELS[typeKey]}
                </option>
              ))}
            </select>
            {draftErrors.reportType && (
              <p className="wsm-field-error" role="alert">
                {draftErrors.reportType}
              </p>
            )}
          </div>

          <div className="wsm-field">
            <label htmlFor="wsm-draft-date">Observed Date (YYYY-MM-DD)</label>
            <input
              id="wsm-draft-date"
              type="date"
              value={draft.observedDate}
              onChange={(e) =>
                onDraftChange({ ...draft, observedDate: e.target.value })
              }
              aria-invalid={Boolean(draftErrors.observedDate)}
              aria-describedby={draftErrors.observedDate ? 'wsm-draft-date-err' : undefined}
            />
            {draftErrors.observedDate && (
              <p id="wsm-draft-date-err" className="wsm-field-error" role="alert">
                {draftErrors.observedDate}
              </p>
            )}
          </div>

          <div className="wsm-field">
            <label htmlFor="wsm-draft-ref">
              Complaint / Tanker Reference (optional — auto-masked)
            </label>
            <input
              id="wsm-draft-ref"
              type="text"
              value={draft.complaintRef}
              onChange={(e) =>
                onDraftChange({ ...draft, complaintRef: e.target.value })
              }
              placeholder="e.g., DEMO-TKR-9042"
              aria-invalid={Boolean(draftErrors.complaintRef)}
              aria-describedby="wsm-draft-ref-hint"
            />
            <p id="wsm-draft-ref-hint" className="wsm-field-hint">
              Stored masked as: <strong>{previewRef || '(none)'}</strong>
            </p>
            {draftErrors.complaintRef && (
              <p className="wsm-field-error" role="alert">
                {draftErrors.complaintRef}
              </p>
            )}
          </div>
        </div>

        <div className="wsm-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="wsm-draft-summary">
            Plain-Language Observation (public standpost or street corridor only)
          </label>
          <textarea
            id="wsm-draft-summary"
            value={draft.summary}
            onChange={(e) =>
              onDraftChange({ ...draft, summary: e.target.value })
            }
            placeholder="Describe what happened and timing window — avoid names, phones, OTPs, and house numbers."
            aria-invalid={Boolean(draftErrors.summary)}
            aria-describedby={draftErrors.summary ? 'wsm-draft-summary-err' : undefined}
          />
          {draftErrors.summary && (
            <p id="wsm-draft-summary-err" className="wsm-field-error" role="alert">
              {draftErrors.summary}
            </p>
          )}
        </div>

        {previewScrub.redactions.length > 0 && (
          <div className="wsm-preview-box" role="status">
            <strong>Live Privacy Scrub Preview:</strong> Detected{' '}
            {previewScrub.redactions.join(', ')}. Saved text will read:
            <div style={{ marginTop: '0.25rem' }}>{previewScrub.text}</div>
          </div>
        )}

        <div style={{ marginTop: '0.85rem' }}>
          <button type="submit" className="wsm-btn wsm-btn--primary">
            Add Local Unverified Observation
          </button>
        </div>
      </form>

      <h3>Recorded Citizen Observations ({citizenReports.length})</h3>
      {citizenReports.length === 0 ? (
        <EmptyState
          title="No citizen observations recorded"
          message="Use the form above to add a privacy-safe local observation."
        />
      ) : (
        citizenReports.map((report) => (
          <CitizenReportCard
            key={report.id}
            report={report}
            onRemoveLocal={onRemoveLocalReport}
          />
        ))
      )}
    </section>
  );
}

export function AuthorityGuidePanel({
  context,
  checklistDoneIds,
  onToggleChecklist,
}) {
  const { stateProfile, resolvedDepartment, resolvedService, resolvedDistrictName } = context;

  return (
    <section aria-labelledby="wsm-authority-heading">
      <h2 id="wsm-authority-heading" className="wsm-section-title">
        Correct Authority, Required Steps &amp; Documents
      </h2>

      <div className="wsm-card wsm-card--official">
        <div className="wsm-badge-row">
          <span className="wsm-badge wsm-badge--official">AUTHORITY RESOLUTION</span>
          <span className="wsm-badge wsm-badge--neutral">{stateProfile.name}</span>
        </div>
        <h3 style={{ marginTop: '0.2rem' }}>{stateProfile.primaryAuthority}</h3>
        <p className="wsm-muted">{stateProfile.ruleSummary}</p>

        <div className="wsm-meta-list">
          <div>
            <strong>District / Locality:</strong> {resolvedDistrictName}
          </div>
          <div>
            <strong>Department Track:</strong> {resolvedDepartment.label}
          </div>
          <div>
            <strong>Helpline:</strong> {stateProfile.helpline}
          </div>
          <div>
            <strong>Portal:</strong>{' '}
            <a href={stateProfile.officialPortalUrl} target="_blank" rel="noopener noreferrer">
              {stateProfile.officialPortalUrl}
            </a>
          </div>
          <div>
            <strong>Grievance Channel:</strong>{' '}
            <a href={stateProfile.grievancePortalUrl} target="_blank" rel="noopener noreferrer">
              {stateProfile.grievancePortalUrl}
            </a>
          </div>
        </div>
      </div>

      <div className="wsm-split-layers">
        <div className="wsm-card">
          <h3 style={{ marginTop: 0 }}>{resolvedService.label}</h3>
          <p className="wsm-muted">{resolvedService.plainExplanation}</p>
          <h4>Recommended Steps</h4>
          <ol style={{ paddingLeft: '1.2rem', display: 'grid', gap: '0.4rem' }}>
            {resolvedService.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <h4>Helpful Non-Personal Records</h4>
          <ul style={{ paddingLeft: '1.2rem', display: 'grid', gap: '0.35rem' }}>
            {resolvedService.documents.map((doc) => (
              <li key={doc}>{doc}</li>
            ))}
          </ul>
        </div>

        <div className="wsm-card">
          <h3 style={{ marginTop: 0 }}>Department Track Notes</h3>
          <p className="wsm-muted">{resolvedDepartment.summary}</p>
          <p>
            <strong>Typical details to keep handy:</strong> {resolvedDepartment.requiredDocsHint}
          </p>
          <p>
            <strong>Escalation route:</strong> {resolvedDepartment.escalationNote}
          </p>

          <h4>Preparation Checklist ({checklistDoneIds.length}/{DOCUMENT_CHECKLIST_ITEMS.length})</h4>
          <ul className="wsm-checklist">
            {DOCUMENT_CHECKLIST_ITEMS.map((item) => {
              const checked = checklistDoneIds.includes(item.id);
              return (
                <li key={item.id}>
                  <label htmlFor={item.id}>
                    <input
                      id={item.id}
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleChecklist(item.id)}
                    />
                    <span>{item.label}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="wsm-card" style={{ marginTop: '1rem' }}>
        <h3 style={{ marginTop: 0 }}>4-Tier Escalation Ladder</h3>
        <ol className="wsm-escalation-list">
          {ESCALATION_TIERS.map((tier) => (
            <li key={tier.tier}>
              <strong>
                Tier {tier.tier}: {tier.role}
              </strong>{' '}
              — {tier.purpose}{' '}
              <span className="wsm-field-hint">Keep: {tier.recordToKeep}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function SourcesAuditPanel({ enrichedSources, referenceDate }) {
  const [statusFilter, setStatusFilter] = useState('ALL');

  const visibleSources =
    statusFilter === 'ALL'
      ? enrichedSources
      : statusFilter === 'alerts_only'
        ? enrichedSources.filter((s) => s.health.alertRequired)
        : enrichedSources.filter((s) => s.health.status === statusFilter);

  return (
    <section aria-labelledby="wsm-sources-heading">
      <div className="wsm-toolbar">
        <div>
          <h2 id="wsm-sources-heading" className="wsm-section-title">
            Official Sources, Freshness Audit &amp; Glossary
          </h2>
          <p className="wsm-muted" style={{ marginBottom: 0 }}>
            Every source URL is restricted to HTTPS .gov.in / .nic.in domains and evaluated
            against reference date <strong>{referenceDate}</strong> (stale threshold: 90 days).
          </p>
        </div>
        <div className="wsm-field" style={{ minWidth: '210px' }}>
          <label htmlFor="wsm-source-filter">Filter source status</label>
          <select
            id="wsm-source-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Sources ({enrichedSources.length})</option>
            <option value="alerts_only">Alerts Only (Stale/Unavailable/Conflict/Undated)</option>
            <option value="verified">Verified</option>
            <option value="review_due_soon">Review Due Soon</option>
            <option value="stale">Stale (&gt;90d)</option>
            <option value="unavailable">Unavailable</option>
            <option value="conflicting">Conflicting</option>
            <option value="missing_date">Missing Date</option>
            <option value="incomplete">Incomplete</option>
          </select>
        </div>
      </div>

      {visibleSources.length === 0 ? (
        <EmptyState
          title="No sources match this filter"
          message="Switch back to All Sources to inspect the full registry."
          actionLabel="Show All Sources"
          onAction={() => setStatusFilter('ALL')}
        />
      ) : (
        <div className="wsm-table-wrap">
          <table className="wsm-table">
            <caption className="wsm-sr-only">
              Official government source registry with jurisdiction and verification dates
            </caption>
            <thead>
              <tr>
                <th scope="col">Source &amp; Authority</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Last Verified</th>
                <th scope="col">Status</th>
                <th scope="col">Official Link / Notes</th>
              </tr>
            </thead>
            <tbody>
              {visibleSources.map((source) => (
                <tr key={source.id}>
                  <td>
                    <strong>{source.title}</strong>
                    <div className="wsm-field-hint">
                      {source.authority}{' '}
                      {source.dataKind === 'synthetic_edge_case' && (
                        <span className="wsm-badge wsm-badge--neutral">Synthetic Edge Case</span>
                      )}
                    </div>
                  </td>
                  <td>{source.jurisdiction}</td>
                  <td>
                    {source.lastVerifiedDate || 'MISSING'}
                    {source.health.ageDays !== null && (
                      <div className="wsm-field-hint">{source.health.ageDays} days old</div>
                    )}
                  </td>
                  <td>
                    <HealthBadge health={source.health} />
                  </td>
                  <td>
                    {source.health.clickableUrl ? (
                      <a
                        href={source.health.clickableUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {source.health.clickableUrl}
                      </a>
                    ) : (
                      <span className="wsm-field-error">Link suppressed (unavailable)</span>
                    )}
                    <div className="wsm-field-hint">{source.notes}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="wsm-card" style={{ marginTop: '1.15rem' }}>
        <h3 style={{ marginTop: 0 }}>Plain-Language Glossary</h3>
        <dl className="wsm-glossary-grid">
          {GLOSSARY_TERMS.map((entry) => (
            <div key={entry.term} className="wsm-glossary-item">
              <dt>{entry.term}</dt>
              <dd>{entry.definition}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function ExportControlsBar({
  includeCitizenInExport,
  onToggleIncludeCitizen,
  onExportJson,
  onExportCsv,
  onTogglePrintable,
  showPrintable,
  printableText,
}) {
  return (
    <section className="wsm-card wsm-no-print" aria-label="Export and print summary">
      <div className="wsm-export-bar" style={{ marginTop: 0, border: 0, padding: 0 }}>
        <label className="wsm-consent-label" htmlFor="wsm-export-citizen">
          <input
            id="wsm-export-citizen"
            type="checkbox"
            checked={includeCitizenInExport}
            onChange={(e) => onToggleIncludeCitizen(e.target.checked)}
          />
          <span>Include unverified citizen reports (masked references only)</span>
        </label>

        <button type="button" className="wsm-btn" onClick={onExportJson}>
          Export JSON
        </button>
        <button type="button" className="wsm-btn" onClick={onExportCsv}>
          Export CSV
        </button>
        <button type="button" className="wsm-btn" onClick={onTogglePrintable}>
          {showPrintable ? 'Hide Printable Summary' : 'Preview Printable Summary'}
        </button>
      </div>

      {showPrintable && (
        <div>
          <pre className="wsm-printable-pre">{printableText}</pre>
          <button
            type="button"
            className="wsm-btn wsm-btn--primary"
            style={{ marginTop: '0.5rem' }}
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            Print Summary
          </button>
        </div>
      )}
    </section>
  );
}
