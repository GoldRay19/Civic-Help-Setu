/**
 * @file WorkbenchPanels.jsx
 * @description Modular, accessible tab panel components for Issue #6440:
 * State Scholarship Renewal, Attendance Exception & Institution Verification Workbench.
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CROSS_LINKS,
  GLOSSARY_TERMS,
  SYNTHETIC_SAMPLE_CASES,
  WORKFLOW_TRACKS,
} from './catalog.js';
import { evaluateFreshness } from './engine.js';
import { checkSafeHttpsUrl, validateMaskedReference } from './privacy.js';
import { validateChronologyEvent } from './schemas.js';

function freshnessClass(status) {
  switch (status) {
    case 'current':
      return 'ssrw-badge ssrw-badge-current';
    case 'stale':
      return 'ssrw-badge ssrw-badge-stale';
    case 'unverified':
      return 'ssrw-badge ssrw-badge-unverified';
    case 'unavailable':
      return 'ssrw-badge ssrw-badge-unavailable';
    case 'conflicting':
      return 'ssrw-badge ssrw-badge-conflicting';
    case 'superseded':
      return 'ssrw-badge ssrw-badge-superseded';
    default:
      return 'ssrw-badge';
  }
}

function SafeOfficialLink({ url, label }) {
  const check = checkSafeHttpsUrl(url, { requireOfficialDomain: true });
  if (!check.valid) {
    return <span>{label || 'Official URL unavailable'}</span>;
  }
  return (
    <a
      className="ssrw-link"
      href={check.safeUrl}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label || check.safeUrl}
      <span className="ssrw-sr-only"> (opens official external portal in a new tab)</span>
    </a>
  );
}

function SourceStatusAlert({ freshness, scheme }) {
  if (!freshness?.needsLiveCheck) return null;
  const severe = freshness.status === 'unavailable' || freshness.status === 'conflicting';
  return (
    <div
      className={`ssrw-callout ${severe ? 'ssrw-callout-danger' : 'ssrw-callout-warn'}`}
      role="alert"
    >
      <strong>{freshness.badgeLabel} — {scheme.schemeCode}: </strong>
      {freshness.warning}{' '}
      Baseline guidance stays visible below. Always verify live instructions at{' '}
      <SafeOfficialLink url={scheme.portalUrl} label={scheme.portalName} />.
    </div>
  );
}

function ChecklistBlock({ title, items = [], checkedIds, onToggle }) {
  const checkedSet = new Set(checkedIds);
  const doneCount = items.filter((item) => checkedSet.has(item.id)).length;
  return (
    <div className="ssrw-card">
      <div className="ssrw-badge-row" style={{ justifyContent: 'space-between' }}>
        <h3>{title}</h3>
        <span className="ssrw-badge">
          {doneCount} / {items.length} checked
        </span>
      </div>
      <ul className="ssrw-checklist">
        {items.map((item) => {
          const isChecked = checkedSet.has(item.id);
          return (
            <li
              key={item.id}
              className={`ssrw-check-item ${isChecked ? 'is-done' : ''}`}
            >
              <label className="ssrw-check-label">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggle(item.id)}
                />
                <span>
                  {item.label}{' '}
                  {item.required ? (
                    <span className="ssrw-badge">Required</span>
                  ) : (
                    <span className="ssrw-badge">If applicable</span>
                  )}
                </span>
              </label>
              <p className="ssrw-evidence-hint">
                <strong>Evidence to keep offline:</strong> {item.evidence}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function OverviewPanel({
  schemes,
  filteredSchemes,
  activeScheme,
  activeFreshness,
  filters,
  onFilterChange,
  onResetFilters,
  onSelectScheme,
  draft,
  onUpdateField,
  onUpdateTriage,
  onLoadSample,
  guidance,
  onJumpToTab,
  referenceWarning,
  now,
}) {
  const states = Array.from(new Set(schemes.map((s) => s.state)));
  const activeTabTarget =
    guidance.recommendedTrack === 'renewal_deadlines'
      ? 'deadlines'
      : guidance.recommendedTrack === 'attendance_exception'
        ? 'attendance'
        : guidance.recommendedTrack === 'institution_verification' ||
            guidance.recommendedTrack === 'bank_validation'
          ? 'institution'
          : 'correction';

  return (
    <div className="ssrw-panel">
      <div className="ssrw-card">
        <h2>1. Choose state, department &amp; scheme</h2>
        <p className="ssrw-muted">
          No single state or district is hard-coded. Pick a published portal profile below or
          specify your local district, department, and service variation for your preparation packet.
        </p>

        <div className="ssrw-grid-3">
          <div className="ssrw-field">
            <label htmlFor="ssrw-filter-state">State / UT scope</label>
            <select
              id="ssrw-filter-state"
              value={filters.state}
              onChange={(e) => onFilterChange('state', e.target.value)}
            >
              <option value="all">All states &amp; central portals</option>
              {states.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="ssrw-field">
            <label htmlFor="ssrw-filter-status">Source freshness</label>
            <select
              id="ssrw-filter-status"
              value={filters.status}
              onChange={(e) => onFilterChange('status', e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="current">Current (verified &le;180d)</option>
              <option value="stale">Stale (&gt;180d)</option>
              <option value="unavailable">Source unavailable</option>
              <option value="conflicting">Conflicting notices</option>
              <option value="unverified">Unverified date</option>
            </select>
          </div>
          <div className="ssrw-field">
            <label htmlFor="ssrw-filter-search">Search scheme / dept / portal</label>
            <input
              id="ssrw-filter-search"
              type="search"
              placeholder="e.g., Post-Matric, SSP, scrutiny"
              value={filters.searchQuery}
              onChange={(e) => onFilterChange('searchQuery', e.target.value)}
            />
          </div>
        </div>

        {filteredSchemes.length === 0 ? (
          <div className="ssrw-empty" style={{ marginTop: '0.85rem' }}>
            <p>No scheme records match those filters.</p>
            <button type="button" className="ssrw-btn" onClick={onResetFilters}>
              Reset filters
            </button>
          </div>
        ) : (
          <div className="ssrw-scheme-list" role="group" aria-label="Available scholarship schemes">
            {filteredSchemes.map((scheme) => {
              const f = evaluateFreshness(scheme, { now });
              const selected = scheme.id === activeScheme.id;
              return (
                <button
                  key={scheme.id}
                  type="button"
                  className="ssrw-scheme-btn"
                  aria-pressed={selected}
                  onClick={() => onSelectScheme(scheme.id)}
                >
                  <div className="ssrw-badge-row">
                    <span className="ssrw-badge">{scheme.schemeCode}</span>
                    <span className={freshnessClass(f.status)}>{f.badgeLabel}</span>
                  </div>
                  <span className="ssrw-scheme-title">{scheme.name}</span>
                  <span className="ssrw-scheme-meta">
                    {scheme.state} &bull; {scheme.portalName}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <SourceStatusAlert freshness={activeFreshness} scheme={activeScheme} />

        <div className="ssrw-grid-2" style={{ marginTop: '1rem' }}>
          <div className="ssrw-field">
            <label htmlFor="ssrw-custom-district">Your district / taluk / block (optional)</label>
            <input
              id="ssrw-custom-district"
              type="text"
              placeholder="e.g., District Welfare Office (general area only)"
              value={draft.customDistrict}
              onChange={(e) => onUpdateField('customDistrict', e.target.value)}
            />
          </div>
          <div className="ssrw-field">
            <label htmlFor="ssrw-custom-dept">Department / line office (optional)</label>
            <input
              id="ssrw-custom-dept"
              type="text"
              placeholder={activeScheme.department}
              value={draft.customDepartment}
              onChange={(e) => onUpdateField('customDepartment', e.target.value)}
            />
          </div>
          <div className="ssrw-field">
            <label htmlFor="ssrw-service-variation">Service variation (optional)</label>
            <input
              id="ssrw-service-variation"
              type="text"
              placeholder={activeScheme.serviceVariation}
              value={draft.customServiceVariation}
              onChange={(e) => onUpdateField('customServiceVariation', e.target.value)}
            />
          </div>
          <div className="ssrw-field">
            <label htmlFor="ssrw-case-alias">
              Masked reference alias (never enter real Aadhaar/OTR/account)
            </label>
            <input
              id="ssrw-case-alias"
              type="text"
              placeholder="e.g., REF-MASK-2026-XX4"
              value={draft.caseAlias}
              aria-invalid={Boolean(referenceWarning)}
              onChange={(e) => onUpdateField('caseAlias', e.target.value)}
            />
            {referenceWarning && <p className="ssrw-error-text">{referenceWarning}</p>}
          </div>
        </div>

        <div className="ssrw-callout ssrw-callout-info">
          <strong>Try invented sample cases (no real personal data):</strong>
          <div className="ssrw-btn-row" style={{ marginTop: '0.5rem' }}>
            {SYNTHETIC_SAMPLE_CASES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                className="ssrw-btn"
                onClick={() => onLoadSample(sample)}
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="ssrw-card">
        <h2>2. Quick situation triage (advisory only)</h2>
        <p className="ssrw-muted">
          Answer what applies to highlight the right authority and checklist. This does not check
          live status or determine legal eligibility.
        </p>
        <div className="ssrw-grid-3">
          <div className="ssrw-field">
            <label htmlFor="ssrw-triage-course">Same course &amp; institution?</label>
            <select
              id="ssrw-triage-course"
              value={draft.triage.isSameCourse || ''}
              onChange={(e) => onUpdateTriage('isSameCourse', e.target.value)}
            >
              <option value="">Select...</option>
              <option value="yes">Yes — continuing same course</option>
              <option value="no">No — changed course or institute</option>
              <option value="unsure">Not sure</option>
            </select>
          </div>
          <div className="ssrw-field">
            <label htmlFor="ssrw-triage-attendance">Current attendance status</label>
            <select
              id="ssrw-triage-attendance"
              value={draft.triage.attendanceBand || ''}
              onChange={(e) => onUpdateTriage('attendanceBand', e.target.value)}
            >
              <option value="">Select...</option>
              <option value="meets_threshold">Meets published scheme threshold</option>
              <option value="below_threshold">Below threshold (shortfall)</option>
              <option value="unsure">Not yet checked with institute</option>
            </select>
          </div>
          <div className="ssrw-field">
            <label htmlFor="ssrw-triage-inst">Institution verification</label>
            <select
              id="ssrw-triage-inst"
              value={draft.triage.instituteStatus || ''}
              onChange={(e) => onUpdateTriage('instituteStatus', e.target.value)}
            >
              <option value="">Select...</option>
              <option value="verified">Verified / forwarded</option>
              <option value="pending">Pending at institute (L1)</option>
              <option value="unsure">Not sure</option>
            </select>
          </div>
          <div className="ssrw-field">
            <label htmlFor="ssrw-triage-bank">Bank / Aadhaar seeding</label>
            <select
              id="ssrw-triage-bank"
              value={draft.triage.bankStatus || ''}
              onChange={(e) => onUpdateTriage('bankStatus', e.target.value)}
            >
              <option value="">Select...</option>
              <option value="seeded">Active &amp; NPCI-mapped</option>
              <option value="unmapped">Unmapped / inactive / mismatch</option>
              <option value="unsure">Not yet checked on UIDAI/NPCI</option>
            </select>
          </div>
          <div className="ssrw-field">
            <label htmlFor="ssrw-triage-app">Portal application status</label>
            <select
              id="ssrw-triage-app"
              value={draft.triage.applicationStatus || ''}
              onChange={(e) => onUpdateTriage('applicationStatus', e.target.value)}
            >
              <option value="">Select...</option>
              <option value="submitted">Submitted / under review</option>
              <option value="defective">Defective / Send Back / Scrutiny</option>
              <option value="bank_failed">Approved, payment / bank failed</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <div className="ssrw-field">
            <label htmlFor="ssrw-academic-year">Academic year (note only)</label>
            <input
              id="ssrw-academic-year"
              type="text"
              placeholder="e.g., 2026-27"
              value={draft.academicYear}
              onChange={(e) => onUpdateField('academicYear', e.target.value)}
            />
          </div>
        </div>

        <div className="ssrw-callout ssrw-callout-ok" style={{ marginTop: '1rem' }}>
          <strong>First authority to contact for your current selection:</strong>{' '}
          {guidance.primaryAuthority
            ? `${guidance.primaryAuthority.authority} (${guidance.primaryAuthority.jurisdictionLevel})`
            : 'Institute Nodal Officer / Head of Institute'}
          <p className="ssrw-muted" style={{ margin: '0.25rem 0 0' }}>
            {guidance.primaryAuthority?.role}
          </p>
        </div>

        <ul className="ssrw-action-list">
          {guidance.actions.map((action, index) => (
            <li
              key={`${action.track}-${index}`}
              className={`ssrw-action-item ${action.priority === 'high' ? 'priority-high' : ''}`}
            >
              <div className="ssrw-badge-row">
                <span className="ssrw-badge">{action.priority.toUpperCase()}</span>
                <strong>{action.title}</strong>
              </div>
              <p className="ssrw-muted" style={{ margin: '0.25rem 0 0' }}>
                {action.detail}
              </p>
            </li>
          ))}
        </ul>

        <div className="ssrw-btn-row" style={{ marginTop: '0.85rem' }}>
          <button
            type="button"
            className="ssrw-btn ssrw-btn-primary"
            onClick={() => onJumpToTab(activeTabTarget)}
          >
            Open recommended checklist
          </button>
          <SafeOfficialLink url={activeScheme.portalUrl} label={`Open ${activeScheme.portalName}`} />
        </div>
      </div>
    </div>
  );
}

export function RenewalDeadlinesPanel({ scheme, freshness, checkedIds, onToggle }) {
  return (
    <div className="ssrw-panel">
      <div className="ssrw-card">
        <div className="ssrw-badge-row" style={{ justifyContent: 'space-between' }}>
          <h2>Renewal deadlines &amp; official circular rules</h2>
          <span className={freshnessClass(freshness.status)}>{freshness.badgeLabel}</span>
        </div>
        <p className="ssrw-muted">
          <strong>Jurisdiction:</strong> {scheme.jurisdiction} &bull;{' '}
          <strong>Last verified:</strong> {scheme.lastVerifiedAt || 'Not recorded'}
        </p>
        <SourceStatusAlert freshness={freshness} scheme={scheme} />

        <div className="ssrw-grid-2" style={{ marginTop: '0.8rem' }}>
          <div className="ssrw-callout">
            <h3>Effective period</h3>
            <p className="ssrw-muted" style={{ margin: 0 }}>{scheme.effectivePeriod}</p>
          </div>
          <div className="ssrw-callout">
            <h3>Same-course renewal rule</h3>
            <p className="ssrw-muted" style={{ margin: 0 }}>{scheme.renewalRules.sameCourseRule}</p>
          </div>
          <div className="ssrw-callout">
            <h3>Portal / registration system</h3>
            <p className="ssrw-muted" style={{ margin: 0 }}>{scheme.renewalRules.registrationSystem}</p>
          </div>
          <div className="ssrw-callout">
            <h3>Deadline enforcement</h3>
            <p className="ssrw-muted" style={{ margin: 0 }}>{scheme.renewalRules.deadlineGuidance}</p>
          </div>
        </div>

        <p style={{ marginTop: '0.85rem', marginBottom: 0 }}>
          Official source URL: <SafeOfficialLink url={scheme.portalUrl} label={scheme.portalUrl} />
        </p>
      </div>

      <ChecklistBlock
        title={`${scheme.schemeCode} — Renewal Deadline Evidence Checklist`}
        items={scheme.checklists.renewal_deadlines}
        checkedIds={checkedIds}
        onToggle={onToggle}
      />

      <div className="ssrw-card">
        <h3>Official contacts listed for this portal</h3>
        <ul className="ssrw-plain-list">
          {(scheme.contacts || []).map((contact) => (
            <li key={contact.label}>
              <strong>{contact.label}:</strong> {contact.value}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function AttendanceExceptionPanel({
  scheme,
  freshness,
  attendance,
  onUpdateAttendance,
  assessment,
  checkedIds,
  onToggle,
}) {
  return (
    <div className="ssrw-panel">
      <div className="ssrw-card">
        <div className="ssrw-badge-row" style={{ justifyContent: 'space-between' }}>
          <h2>Attendance threshold &amp; exception readiness</h2>
          <span className={freshnessClass(freshness.status)}>{freshness.badgeLabel}</span>
        </div>
        <SourceStatusAlert freshness={freshness} scheme={scheme} />
        <p className="ssrw-muted">{scheme.attendanceRules.thresholdNote}</p>
        <div className="ssrw-callout ssrw-callout-info">
          <strong>Exception pathway:</strong> {scheme.attendanceRules.exceptionPathway}
        </div>
        <div className="ssrw-callout ssrw-callout-warn">
          <strong>Important limit:</strong> {scheme.attendanceRules.nonGuaranteeNote}
        </div>

        <h3 style={{ marginTop: '1rem' }}>Informational attendance shortfall calculator</h3>
        <div className="ssrw-grid-3">
          <div className="ssrw-field">
            <label htmlFor="ssrw-att-attended">Classes attended</label>
            <input
              id="ssrw-att-attended"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              placeholder="e.g., 102"
              value={attendance.attendedClasses}
              onChange={(e) => onUpdateAttendance('attendedClasses', e.target.value)}
            />
          </div>
          <div className="ssrw-field">
            <label htmlFor="ssrw-att-total">Total classes held</label>
            <input
              id="ssrw-att-total"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              placeholder="e.g., 150"
              value={attendance.totalClasses}
              onChange={(e) => onUpdateAttendance('totalClasses', e.target.value)}
            />
          </div>
          <div className="ssrw-field">
            <label htmlFor="ssrw-att-threshold">
              Scheme % threshold (default {scheme.attendanceRules.defaultThresholdPercent}%)
            </label>
            <input
              id="ssrw-att-threshold"
              type="number"
              min="1"
              max="100"
              step="1"
              inputMode="numeric"
              placeholder={String(scheme.attendanceRules.defaultThresholdPercent)}
              value={attendance.customThreshold}
              onChange={(e) => onUpdateAttendance('customThreshold', e.target.value)}
            />
          </div>
        </div>

        <div className="ssrw-grid-2" style={{ marginTop: '0.85rem' }}>
          <div className="ssrw-field">
            <label htmlFor="ssrw-att-reason">Reason for shortfall (if any)</label>
            <select
              id="ssrw-att-reason"
              value={attendance.exceptionReason}
              onChange={(e) => onUpdateAttendance('exceptionReason', e.target.value)}
            >
              <option value="none">No shortfall / not applicable</option>
              <option value="medical">Illness / hospitalisation</option>
              <option value="academic_exam">University exam / official duty</option>
              <option value="disaster_emergency">Local emergency / other documented ground</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="ssrw-toggles" style={{ alignItems: 'flex-end' }}>
            <label className="ssrw-toggle-label">
              <input
                type="checkbox"
                checked={Boolean(attendance.hasMedicalCert)}
                onChange={(e) => onUpdateAttendance('hasMedicalCert', e.target.checked)}
              />
              Medical cert kept offline
            </label>
            <label className="ssrw-toggle-label">
              <input
                type="checkbox"
                checked={Boolean(attendance.hasHoiLetter)}
                onChange={(e) => onUpdateAttendance('hasHoiLetter', e.target.checked)}
              />
              HoI forwarding note prepared
            </label>
          </div>
        </div>

        {assessment.status === 'invalid' ? (
          <div className="ssrw-callout ssrw-callout-danger" role="alert">
            <strong>Check input values:</strong> {assessment.summary}
          </div>
        ) : (
          <div className="ssrw-metric-strip" aria-live="polite">
            <div className="ssrw-metric">
              <span className="ssrw-metric-label">Calculated %</span>
              <span className="ssrw-metric-value">
                {assessment.currentPercent === null ? '—' : `${assessment.currentPercent}%`}
              </span>
            </div>
            <div className="ssrw-metric">
              <span className="ssrw-metric-label">Reference threshold</span>
              <span className="ssrw-metric-value">{assessment.requiredPercent}%</span>
            </div>
            <div className="ssrw-metric">
              <span className="ssrw-metric-label">Classes short</span>
              <span className="ssrw-metric-value">
                {assessment.currentPercent === null ? '—' : assessment.shortfallClasses}
              </span>
            </div>
          </div>
        )}
        {assessment.status !== 'invalid' && (
          <p className="ssrw-muted" style={{ marginTop: '0.65rem', marginBottom: 0 }}>
            {assessment.summary}
          </p>
        )}
      </div>

      <ChecklistBlock
        title={`${scheme.schemeCode} — Attendance Exception Evidence Checklist`}
        items={scheme.checklists.attendance_exception}
        checkedIds={checkedIds}
        onToggle={onToggle}
      />
    </div>
  );
}

export function InstitutionBankPanel({ scheme, freshness, checkedIds, onToggle }) {
  return (
    <div className="ssrw-panel">
      <SourceStatusAlert freshness={freshness} scheme={scheme} />
      <div className="ssrw-grid-2">
        <div className="ssrw-card">
          <h2>Institution verification (L1)</h2>
          <p className="ssrw-muted">{scheme.institutionVerificationRules.kycRequirement}</p>
          <h3>Accepted institution codes</h3>
          <ul className="ssrw-plain-list">
            {scheme.institutionVerificationRules.codesAccepted.map((code) => (
              <li key={code}>{code}</li>
            ))}
          </ul>
          <h3 style={{ marginTop: '0.8rem' }}>Possible portal actions</h3>
          <ul className="ssrw-plain-list">
            {scheme.institutionVerificationRules.possibleActions.map((act) => (
              <li key={act}>{act}</li>
            ))}
          </ul>
        </div>

        <div className="ssrw-card">
          <h2>Bank &amp; DBT validation</h2>
          <p className="ssrw-muted">
            <strong>DBT mode:</strong> {scheme.bankValidationRules.dbtMode}
          </p>
          <div className="ssrw-callout ssrw-callout-info">
            {scheme.bankValidationRules.keyRule}
          </div>
          <h3 style={{ marginTop: '0.8rem' }}>Official verification portals</h3>
          <ul className="ssrw-plain-list">
            <li>
              <SafeOfficialLink url="https://pfms.nic.in/" label="PFMS Payment Tracking (pfms.nic.in)" />
            </li>
            <li>
              <SafeOfficialLink
                url="https://myaadhaar.uidai.gov.in/bank-seeding-status"
                label="UIDAI Bank Seeding Status"
              />
            </li>
            <li>
              <SafeOfficialLink url="https://www.npci.org.in/" label="NPCI BASE (Consumer tab)" />
            </li>
            <li>
              <SafeOfficialLink
                url="https://cms.rbi.org.in/"
                label="RBI CMS Grievance Escalation (Helpline 14440)"
              />
            </li>
          </ul>
        </div>
      </div>

      <ChecklistBlock
        title={`${scheme.schemeCode} — Institution Verification Checklist`}
        items={scheme.checklists.institution_verification}
        checkedIds={checkedIds}
        onToggle={onToggle}
      />

      <ChecklistBlock
        title={`${scheme.schemeCode} — Bank & DBT Validation Checklist`}
        items={scheme.checklists.bank_validation}
        checkedIds={checkedIds}
        onToggle={onToggle}
      />
    </div>
  );
}

export function CorrectionEscalationPanel({
  scheme,
  freshness,
  checkedIds,
  onToggle,
  chronology,
  chronologyAnalysis,
  onAddChronology,
  onRemoveChronology,
}) {
  const [eventDate, setEventDate] = useState('');
  const [eventStage, setEventStage] = useState('renewal_deadlines');
  const [eventSummary, setEventSummary] = useState('');
  const [eventRef, setEventRef] = useState('');
  const [formErrors, setFormErrors] = useState([]);

  function handleSubmit(e) {
    e.preventDefault();
    const validation = validateChronologyEvent({
      date: eventDate,
      stage: eventStage,
      summary: eventSummary,
      referenceAlias: eventRef,
    });
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }
    const refCheck = validateMaskedReference(eventRef);
    onAddChronology({
      date: eventDate,
      stage: eventStage,
      summary: eventSummary,
      referenceAlias: refCheck.sanitized,
    });
    setEventDate('');
    setEventSummary('');
    setEventRef('');
    setFormErrors([]);
  }

  return (
    <div className="ssrw-panel">
      <div className="ssrw-card">
        <div className="ssrw-badge-row" style={{ justifyContent: 'space-between' }}>
          <h2>Rejected, defective &amp; scrutiny correction rules</h2>
          <span className={freshnessClass(freshness.status)}>{freshness.badgeLabel}</span>
        </div>
        <SourceStatusAlert freshness={freshness} scheme={scheme} />
        <div className="ssrw-grid-2">
          <div className="ssrw-callout ssrw-callout-warn">
            <h3>Defect / Send Back / Scrutiny window</h3>
            <p className="ssrw-muted" style={{ margin: 0 }}>{scheme.correctionRules.defectWindow}</p>
          </div>
          <div className="ssrw-callout ssrw-callout-danger">
            <h3>Rejected application rule</h3>
            <p className="ssrw-muted" style={{ margin: 0 }}>{scheme.correctionRules.rejectionRule}</p>
          </div>
        </div>
      </div>

      <ChecklistBlock
        title={`${scheme.schemeCode} — Correction & Resubmission Checklist`}
        items={scheme.checklists.rejection_correction}
        checkedIds={checkedIds}
        onToggle={onToggle}
      />

      <div className="ssrw-card">
        <h2>Ordered authority &amp; escalation ladder</h2>
        <p className="ssrw-muted">
          Follow levels in order and keep dated inward acknowledgements (with masked references)
          before moving to the next authority.
        </p>
        <ol className="ssrw-ladder">
          {scheme.escalationPath.map((step) => (
            <li key={step.level} className="ssrw-ladder-step">
              <div className="ssrw-badge-row">
                <span className="ssrw-badge">Level {step.level}</span>
                <span className="ssrw-badge">{step.jurisdictionLevel}</span>
                <strong>{step.authority}</strong>
              </div>
              <p className="ssrw-muted" style={{ margin: '0.35rem 0 0.2rem' }}>
                {step.role}
              </p>
              <p className="ssrw-muted" style={{ margin: 0 }}>
                <strong>Timing note:</strong> {step.timelineHint}{' '}
                {step.portalUrl && (
                  <>
                    &bull; <SafeOfficialLink url={step.portalUrl} label="Official portal" />
                  </>
                )}
              </p>
            </li>
          ))}
        </ol>
      </div>

      <div className="ssrw-card">
        <h2>Private chronology log (stored locally unless session-only)</h2>
        <p className="ssrw-muted">
          Record key dates with masked aliases only. Aadhaar, OTR, PAN, bank account numbers,
          phone numbers, emails, OTPs, and passwords are automatically redacted.
        </p>
        <form onSubmit={handleSubmit} noValidate>
          <div className="ssrw-grid-3">
            <div className="ssrw-field">
              <label htmlFor="ssrw-evt-date">Date (YYYY-MM-DD)</label>
              <input
                id="ssrw-evt-date"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
            </div>
            <div className="ssrw-field">
              <label htmlFor="ssrw-evt-stage">Workflow stage</label>
              <select
                id="ssrw-evt-stage"
                value={eventStage}
                onChange={(e) => setEventStage(e.target.value)}
              >
                {WORKFLOW_TRACKS.map((track) => (
                  <option key={track.id} value={track.id}>
                    {track.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="ssrw-field">
              <label htmlFor="ssrw-evt-ref">Masked reference (optional)</label>
              <input
                id="ssrw-evt-ref"
                type="text"
                placeholder="e.g., TKT-MASK-01"
                value={eventRef}
                onChange={(e) => setEventRef(e.target.value)}
              />
            </div>
          </div>
          <div className="ssrw-field" style={{ marginTop: '0.65rem' }}>
            <label htmlFor="ssrw-evt-summary">Short factual note</label>
            <input
              id="ssrw-evt-summary"
              type="text"
              placeholder="e.g., Submitted inward renewal packet to college scholarship desk"
              value={eventSummary}
              onChange={(e) => setEventSummary(e.target.value)}
            />
          </div>
          {formErrors.length > 0 && (
            <div className="ssrw-callout ssrw-callout-danger" role="alert">
              <ul className="ssrw-plain-list">
                {formErrors.map((msg) => (
                  <li key={msg}>{msg}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="ssrw-btn-row" style={{ marginTop: '0.65rem' }}>
            <button type="submit" className="ssrw-btn ssrw-btn-primary">
              Add dated entry
            </button>
          </div>
        </form>

        {chronologyAnalysis.warnings.length > 0 && (
          <div className="ssrw-callout ssrw-callout-warn" role="status">
            <strong>Chronology checks:</strong>
            <ul className="ssrw-plain-list">
              {chronologyAnalysis.warnings.map((w, idx) => (
                <li key={`${idx}-${w}`}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {chronology.length === 0 ? (
          <p className="ssrw-empty" style={{ marginTop: '0.85rem' }}>
            No chronology entries recorded yet.
          </p>
        ) : (
          <ul className="ssrw-checklist" style={{ marginTop: '0.85rem' }}>
            {chronology.map((evt) => (
              <li key={evt.id} className="ssrw-chrono-item">
                <div>
                  <div className="ssrw-badge-row">
                    <span className="ssrw-badge">{evt.date}</span>
                    <span className="ssrw-badge">{evt.stage}</span>
                    {evt.referenceAlias && <span className="ssrw-badge">{evt.referenceAlias}</span>}
                  </div>
                  <p style={{ margin: '0.35rem 0 0' }}>{evt.summary}</p>
                </div>
                <button
                  type="button"
                  className="ssrw-btn ssrw-no-print"
                  onClick={() => onRemoveChronology(evt.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function SourcesExportPanel({
  sourceRegister,
  notes,
  onUpdateNotes,
  onDownloadText,
  onDownloadJson,
  onDownloadCsv,
  onPrint,
  onClearDraft,
  storageInfo,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const visibleSources =
    statusFilter === 'all'
      ? sourceRegister
      : sourceRegister.filter((s) => s.freshness.status === statusFilter);

  return (
    <div className="ssrw-panel">
      <div className="ssrw-card">
        <div className="ssrw-badge-row" style={{ justifyContent: 'space-between' }}>
          <h2>Official source register</h2>
          <div className="ssrw-field" style={{ minWidth: '190px' }}>
            <label htmlFor="ssrw-src-status" className="ssrw-sr-only">
              Filter sources by freshness
            </label>
            <select
              id="ssrw-src-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All source statuses ({sourceRegister.length})</option>
              <option value="current">Current</option>
              <option value="stale">Stale</option>
              <option value="unavailable">Unavailable</option>
              <option value="conflicting">Conflicting</option>
              <option value="unverified">Unverified</option>
            </select>
          </div>
        </div>
        <p className="ssrw-muted">
          Every time-sensitive claim traces to an official HTTPS government/agency source with
          jurisdiction and last-verified date. Records past 180 days, missing dates, conflicting
          notices, or unavailable snapshots are visibly flagged.
        </p>

        {visibleSources.length === 0 ? (
          <div className="ssrw-empty">
            No sources match the selected status filter.
          </div>
        ) : (
          <div className="ssrw-table-wrap">
            <table className="ssrw-table">
              <thead>
                <tr>
                  <th scope="col">Source &amp; Authority</th>
                  <th scope="col">Jurisdiction</th>
                  <th scope="col">Last Verified</th>
                  <th scope="col">Status</th>
                  <th scope="col">Official URL</th>
                </tr>
              </thead>
              <tbody>
                {visibleSources.map((src) => (
                  <tr key={src.id}>
                    <td>
                      <strong>{src.label}</strong>
                      <div className="ssrw-scheme-meta">{src.authority}</div>
                      {src.note && <div className="ssrw-scheme-meta">{src.note}</div>}
                    </td>
                    <td>{src.jurisdiction}</td>
                    <td>{src.lastVerifiedAt || 'Not recorded'}</td>
                    <td>
                      <span className={freshnessClass(src.freshness.status)}>
                        {src.freshness.badgeLabel}
                      </span>
                    </td>
                    <td>
                      <SafeOfficialLink url={src.url} label={src.url} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="ssrw-card">
        <h2>Private preparation notes &amp; privacy-safe export</h2>
        <p className="ssrw-muted">
          Exports separate <code>official_source_reference</code> from{' '}
          <code>user_entered</code> notes and automatically redact sensitive identifiers.
          Storage mode: <strong>{storageInfo.storageMode}</strong>.
        </p>
        <div className="ssrw-field">
          <label htmlFor="ssrw-private-notes">
            Private notes (max 500 chars; PII auto-redacted)
          </label>
          <textarea
            id="ssrw-private-notes"
            placeholder="Write factual next steps using masked aliases only..."
            value={notes}
            onChange={(e) => onUpdateNotes(e.target.value)}
          />
        </div>
        <div className="ssrw-btn-row ssrw-no-print" style={{ marginTop: '0.85rem' }}>
          <button type="button" className="ssrw-btn ssrw-btn-primary" onClick={onDownloadText}>
            Download Text Summary
          </button>
          <button type="button" className="ssrw-btn" onClick={onDownloadJson}>
            Download JSON Packet
          </button>
          <button type="button" className="ssrw-btn" onClick={onDownloadCsv}>
            Download Sources CSV
          </button>
          <button type="button" className="ssrw-btn" onClick={onPrint}>
            Print Summary
          </button>
          <button type="button" className="ssrw-btn ssrw-btn-danger" onClick={onClearDraft}>
            Clear local draft
          </button>
        </div>
      </div>

      <div className="ssrw-grid-2">
        <div className="ssrw-card">
          <h3>Plain-language glossary</h3>
          <dl style={{ margin: 0 }}>
            {GLOSSARY_TERMS.map((item) => (
              <div key={item.term} style={{ marginBottom: '0.65rem' }}>
                <dt>
                  <strong>{item.term}</strong>
                </dt>
                <dd className="ssrw-muted" style={{ margin: '0.15rem 0 0' }}>
                  {item.meaning}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="ssrw-card">
          <h3>Related Civic Help Setu scholarship tools</h3>
          <ul className="ssrw-plain-list">
            {CROSS_LINKS.map((link) => (
              <li key={link.to}>
                <Link className="ssrw-link" to={link.to}>
                  {link.label}
                </Link>
                <div className="ssrw-scheme-meta">{link.note}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
