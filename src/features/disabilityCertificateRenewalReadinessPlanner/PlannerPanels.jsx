import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  APPOINTMENT_CHECKLIST,
  ELIGIBILITY_PLAIN_NOTES,
  JURISDICTIONS,
  PATHWAYS,
  QUESTIONS_FOR_AUTHORITY,
  RELATED_INTERNAL_LINKS,
  SAFEGUARD_DISCLAIMERS,
} from './data.js';
import { detectSensitiveContent, validateSourceCheck } from './guards.js';
import {
  evaluateRenewalWindow,
  filterList,
} from './plannerEngine.js';

function FreshnessBadge({ freshness }) {
  return (
    <span
      className={`dcrp-badge dcrp-badge-${freshness.status}`}
      aria-label={`Source status: ${freshness.label}`}
    >
      <span aria-hidden="true">{freshness.glyph}</span> {freshness.label}
    </span>
  );
}

export function PathwayPanel({
  pathway,
  jurisdiction,
  jurisdictionChannel,
  expiryDate,
  asOfDate,
  onSelectPathway,
  onSelectJurisdiction,
  onExpiryDateChange,
}) {
  const renewalWindow = evaluateRenewalWindow(expiryDate, asOfDate);

  return (
    <div className="dcrp-stack">
      <div className="dcrp-card">
        <h2>Step 1: Choose what you need help preparing</h2>
        <p className="dcrp-muted">
          Select the closest task and your State/UT. No medical details or certificate numbers are asked.
        </p>

        <fieldset className="dcrp-fieldset">
          <legend className="dcrp-legend">Certificate task</legend>
          <div className="dcrp-radio-grid">
            {PATHWAYS.map((item) => {
              const selected = item.id === pathway.id;
              return (
                <label
                  key={item.id}
                  className={`dcrp-radio-card ${selected ? 'is-selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="dcrp-pathway"
                    value={item.id}
                    checked={selected}
                    onChange={() => onSelectPathway(item.id)}
                  />
                  <span>
                    <span className="dcrp-radio-title">{item.label}</span>
                    <span className="dcrp-radio-desc">{item.summary}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="dcrp-field-row">
          <div className="dcrp-field">
            <label htmlFor="dcrp-jurisdiction">State / UT jurisdiction</label>
            <select
              id="dcrp-jurisdiction"
              value={jurisdiction.id}
              onChange={(event) => onSelectJurisdiction(event.target.value)}
            >
              {JURISDICTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="dcrp-field">
            <label htmlFor="dcrp-expiry-date">
              Optional temporary expiry date (for 9-month prompt only)
            </label>
            <input
              id="dcrp-expiry-date"
              type="date"
              value={expiryDate}
              aria-describedby="dcrp-expiry-help"
              onChange={(event) => onExpiryDateChange(event.target.value)}
            />
          </div>
        </div>

        <p
          id="dcrp-expiry-help"
          className={`dcrp-callout ${
            renewalWindow.state === 'invalid'
              ? 'is-warning'
              : renewalWindow.state === 'expired' || renewalWindow.state === 'in-window'
                ? 'is-info'
                : ''
          }`}
          role={renewalWindow.state === 'invalid' ? 'alert' : 'note'}
        >
          {renewalWindow.message}
        </p>

        <div
          className={`dcrp-callout ${
            jurisdictionChannel && jurisdictionChannel.freshness.status !== 'verified'
              ? 'is-warning'
              : 'is-info'
          }`}
          role="note"
        >
          <div className="dcrp-callout-head">
            <strong>Jurisdiction note ({jurisdiction.label})</strong>
            {jurisdictionChannel && (
              <FreshnessBadge freshness={jurisdictionChannel.freshness} />
            )}
          </div>
          <p>{jurisdiction.availabilityNote}</p>
        </div>
      </div>

      <div className="dcrp-card">
        <h3>Plain-language pathway guidance: {pathway.shortLabel}</h3>
        <dl className="dcrp-dl">
          <div>
            <dt>Eligibility &amp; scope note</dt>
            <dd>{pathway.plainEligibility}</dd>
          </div>
          <div>
            <dt>Official channel summary</dt>
            <dd>{pathway.channelSummary}</dd>
          </div>
          <div>
            <dt>Medical Board note (no automatic determination)</dt>
            <dd>{pathway.requiresBoardNote}</dd>
          </div>
        </dl>
      </div>

      <div className="dcrp-card">
        <h3>Plain-language eligibility &amp; safeguard notes</h3>
        <div className="dcrp-notes-grid">
          {ELIGIBILITY_PLAIN_NOTES.map((note) => (
            <article key={note.id} className="dcrp-mini-card">
              <h4>{note.title}</h4>
              <p>{note.body}</p>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}

export function RecordsPanel({
  pathway,
  records,
  recordStatuses,
  onSetRecordStatus,
}) {
  const [query, setQuery] = useState('');
  const [requirementFilter, setRequirementFilter] = useState('all');

  const filtered = filterList(records, query, (item) => [
    item.label,
    item.why,
    item.verifyLocally,
    item.requirement,
  ]).filter((item) => requirementFilter === 'all' || item.requirement === requirementFilter);

  const readyCount = records.filter((item) => recordStatuses[item.id] === 'ready').length;

  return (
    <div className="dcrp-stack">
      <div className="dcrp-card">
        <div className="dcrp-card-head">
          <div>
            <h2>Step 2: Required &amp; situational records</h2>
            <p className="dcrp-muted">
              Showing {records.length} record prompt(s) for <strong>{pathway.shortLabel}</strong>.{' '}
              {readyCount} of {records.length} marked ready. No files or ID numbers are collected.
            </p>
          </div>
        </div>

        <div className="dcrp-filter-bar">
          <div className="dcrp-field">
            <label htmlFor="dcrp-record-search">Search records</label>
            <input
              id="dcrp-record-search"
              type="search"
              placeholder="e.g. address, photo, medical, guardian"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="dcrp-field">
            <label htmlFor="dcrp-record-req">Requirement type</label>
            <select
              id="dcrp-record-req"
              value={requirementFilter}
              onChange={(event) => setRequirementFilter(event.target.value)}
            >
              <option value="all">All records</option>
              <option value="required">Generally required</option>
              <option value="situational">Situational / if applicable</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="dcrp-empty" role="status">
            <p>No records match your current search or filter.</p>
            <button
              type="button"
              className="dcrp-btn dcrp-btn-secondary"
              onClick={() => {
                setQuery('');
                setRequirementFilter('all');
              }}
            >
              Clear record filters
            </button>
          </div>
        ) : (
          <ul className="dcrp-list">
            {filtered.map((item) => {
              const currentStatus = recordStatuses[item.id] || '';
              return (
                <li key={item.id} className="dcrp-list-item">
                  <div className="dcrp-item-top">
                    <div>
                      <span
                        className={`dcrp-tag ${
                          item.requirement === 'required' ? 'is-required' : 'is-situational'
                        }`}
                      >
                        {item.requirement === 'required' ? 'Generally required' : 'Situational'}
                      </span>
                      <h3 className="dcrp-item-title">{item.label}</h3>
                    </div>

                    <div className="dcrp-status-select">
                      <label htmlFor={`status-${item.id}`} className="dcrp-sr-only">
                        Readiness status for {item.label}
                      </label>
                      <select
                        id={`status-${item.id}`}
                        value={currentStatus}
                        onChange={(event) => onSetRecordStatus(item.id, event.target.value)}
                      >
                        <option value="">Not checked</option>
                        <option value="ready">Ready</option>
                        <option value="missing">Missing</option>
                        <option value="needs-correction">Needs correction</option>
                      </select>
                    </div>
                  </div>
                  <p className="dcrp-item-body">
                    <strong>Why it is asked for:</strong> {item.why}
                  </p>
                  <p className="dcrp-item-meta">
                    <strong>Verify locally:</strong> {item.verifyLocally}
                  </p>
                  <p className="dcrp-item-privacy">
                    <strong>Privacy tip:</strong> {item.privacyTip}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function AppointmentPanel({ appointmentChecked, onToggleAppointment }) {
  const checkedSet = new Set(appointmentChecked);
  const groups = [...new Set(APPOINTMENT_CHECKLIST.map((item) => item.group))];

  return (
    <div className="dcrp-stack">
      <div className="dcrp-card">
        <h2>Step 3: Medical Board appointment preparation</h2>
        <p className="dcrp-muted">
          Use this checklist to prepare for a District Hospital / CMO visit or assisted counter appointment.
          Carry physical clinical history directly to the notified Medical Board — never paste it into this site.
        </p>

        {groups.map((group) => (
          <fieldset key={group} className="dcrp-fieldset">
            <legend className="dcrp-legend">{group}</legend>
            <div className="dcrp-checks">
              {APPOINTMENT_CHECKLIST.filter((item) => item.group === group).map((item) => {
                const checked = checkedSet.has(item.id);
                return (
                  <label
                    key={item.id}
                    className={`dcrp-check-row ${checked ? 'is-done' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleAppointment(item.id)}
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="dcrp-card">
        <h3>Plain-language questions to ask the issuing office</h3>
        <ol className="dcrp-ol">
          {QUESTIONS_FOR_AUTHORITY.map((question) => (
            <li key={question}>{question}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function ChannelsPanel({ jurisdiction, channels, asOfDate }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [checkUrl, setCheckUrl] = useState('');
  const [checkDate, setCheckDate] = useState('');
  const [checkResult, setCheckResult] = useState(null);

  const filtered = filterList(channels, query, (ch) => [
    ch.title,
    ch.authority,
    ch.jurisdictionLabel,
    ch.summary,
    ch.note,
  ]).filter((ch) => statusFilter === 'all' || ch.freshness.status === statusFilter);

  function handleCheckSource(event) {
    event.preventDefault();
    setCheckResult(validateSourceCheck({ url: checkUrl, lastVerifiedAt: checkDate }, asOfDate));
  }

  return (
    <div className="dcrp-stack">
      <div className="dcrp-card">
        <h2>Step 4: Official channels &amp; source verification</h2>
        <p className="dcrp-muted">
          Showing national channels plus references for <strong>{jurisdiction.label}</strong>.
          Every link displays its official URL, jurisdiction label, last-verified date, and freshness status.
        </p>

        <div className="dcrp-filter-bar">
          <div className="dcrp-field">
            <label htmlFor="dcrp-channel-search">Filter official channels</label>
            <input
              id="dcrp-channel-search"
              type="search"
              placeholder="e.g. Swavlamban, grievance, gazette"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="dcrp-field">
            <label htmlFor="dcrp-channel-status">Freshness status</label>
            <select
              id="dcrp-channel-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="verified">Verified snapshot</option>
              <option value="outdated">Outdated (&gt;180 days)</option>
              <option value="conflicting">Conflicting notices</option>
              <option value="unavailable">Unavailable</option>
              <option value="unverified">Unverified</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="dcrp-empty" role="status">
            <p>No official channels match your filter.</p>
            <button
              type="button"
              className="dcrp-btn dcrp-btn-secondary"
              onClick={() => {
                setQuery('');
                setStatusFilter('all');
              }}
            >
              Clear channel filters
            </button>
          </div>
        ) : (
          <ul className="dcrp-list">
            {filtered.map((ch) => (
              <li key={ch.id} className="dcrp-list-item">
                <div className="dcrp-item-top">
                  <div>
                    <h3 className="dcrp-item-title">{ch.title}</h3>
                    <p className="dcrp-item-meta">
                      <strong>Jurisdiction:</strong> {ch.jurisdictionLabel} &middot;{' '}
                      <strong>Authority:</strong> {ch.authority}
                    </p>
                  </div>
                  <FreshnessBadge freshness={ch.freshness} />
                </div>

                <p className="dcrp-item-body">{ch.summary}</p>
                <p className="dcrp-item-meta">
                  <strong>Effective date:</strong> {ch.effectiveDate || 'Not specified'} &middot;{' '}
                  <strong>Last verified:</strong> {ch.lastVerifiedAt || 'Unverified'}
                </p>
                <p className="dcrp-item-meta">
                  <strong>Status note:</strong> {ch.note}
                </p>
                <div className="dcrp-source-url-row">
                  {ch.href ? (
                    <a
                      href={ch.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dcrp-link"
                    >
                      Open official link ({ch.href})
                    </a>
                  ) : (
                    <span className="dcrp-muted">Official link unavailable in this snapshot.</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="dcrp-card">
        <h3>Check a government notice URL (local validation only)</h3>
        <p className="dcrp-muted">
          If you received a different state circular link, validate its protocol, official domain suffix,
          and verification age locally before relying on it. Nothing is sent over the network.
        </p>
        <form onSubmit={handleCheckSource} noValidate className="dcrp-check-form">
          <div className="dcrp-field-row">
            <div className="dcrp-field">
              <label htmlFor="dcrp-check-url">Public source URL</label>
              <input
                id="dcrp-check-url"
                type="url"
                placeholder="https://example.gov.in/"
                value={checkUrl}
                onChange={(event) => setCheckUrl(event.target.value)}
              />
            </div>
            <div className="dcrp-field">
              <label htmlFor="dcrp-check-date">Last-verified date (YYYY-MM-DD)</label>
              <input
                id="dcrp-check-date"
                type="date"
                value={checkDate}
                onChange={(event) => setCheckDate(event.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="dcrp-btn dcrp-btn-secondary">
            Validate source metadata
          </button>
        </form>

        {checkResult && (
          <div
            className={`dcrp-callout ${checkResult.valid ? 'is-info' : 'is-warning'}`}
            role="alert"
          >
            <p>
              <strong>
                {checkResult.valid ? 'URL format accepted for review.' : 'Source validation failed.'}
              </strong>
            </p>
            {checkResult.errors.length > 0 && (
              <ul className="dcrp-compact-list">
                {checkResult.errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            )}
            {checkResult.warnings.length > 0 && (
              <ul className="dcrp-compact-list">
                {checkResult.warnings.map((warn) => (
                  <li key={warn}>{warn}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function SummaryPanel({
  pathway,
  jurisdiction,
  readiness,
  flaggedChannels,
  notes,
  persistEnabled,
  confirmingReset,
  onNotesChange,
  onRedactNotes,
  onTogglePersist,
  onDownloadText,
  onDownloadJson,
  onPrint,
  onRequestReset,
  onConfirmReset,
  onCancelReset,
}) {
  const sensitiveFindings = detectSensitiveContent(notes);

  return (
    <div className="dcrp-stack">
      <div className="dcrp-card">
        <h2>Step 5: Readiness summary &amp; safeguards</h2>
        <p className="dcrp-callout is-warning" role="note">
          <strong>Important:</strong> {SAFEGUARD_DISCLAIMERS.notMedicalDetermination}
        </p>

        <div className="dcrp-stats-grid" aria-label="Readiness counts">
          <div className="dcrp-stat">
            <span className="dcrp-stat-val">{readiness.requiredReady}/{readiness.requiredTotal}</span>
            <span className="dcrp-stat-label">Required records ready</span>
          </div>
          <div className="dcrp-stat">
            <span className="dcrp-stat-val">{readiness.needsCorrectionRecords}</span>
            <span className="dcrp-stat-label">Records needing correction</span>
          </div>
          <div className="dcrp-stat">
            <span className="dcrp-stat-val">{readiness.doneAppointment}/{readiness.totalAppointment}</span>
            <span className="dcrp-stat-label">Appointment steps done</span>
          </div>
          <div className="dcrp-stat">
            <span className="dcrp-stat-val">{readiness.percent}%</span>
            <span className="dcrp-stat-label">Preparation checklist</span>
          </div>
        </div>

        <dl className="dcrp-dl">
          <div>
            <dt>Selected pathway</dt>
            <dd>{pathway.label}</dd>
          </div>
          <div>
            <dt>Selected jurisdiction</dt>
            <dd>{jurisdiction.label}</dd>
          </div>
          <div>
            <dt>Flagged or unverified channels in view</dt>
            <dd>
              {flaggedChannels.length > 0
                ? flaggedChannels.map((ch) => `${ch.title} (${ch.freshness.label})`).join('; ')
                : 'None among selected national portals; local district schedules remain unverified.'}
            </dd>
          </div>
        </dl>
      </div>

      <div className="dcrp-card">
        <h3>Non-sensitive local notes (optional)</h3>
        <p className="dcrp-muted">{SAFEGUARD_DISCLAIMERS.privacyNotice}</p>
        <div className="dcrp-field">
          <label htmlFor="dcrp-notes">Short planning notes (no IDs or medical details)</label>
          <textarea
            id="dcrp-notes"
            rows={4}
            maxLength={1200}
            value={notes}
            placeholder="Example: Call civil hospital desk on Monday to confirm ramp access and assessment day."
            aria-describedby={sensitiveFindings.length > 0 ? 'dcrp-notes-alert' : undefined}
            onChange={(event) => onNotesChange(event.target.value)}
          />
        </div>
        {sensitiveFindings.length > 0 && (
          <div id="dcrp-notes-alert" className="dcrp-callout is-warning" role="alert">
            <p>
              <strong>Possible sensitive information detected:</strong>{' '}
              {sensitiveFindings.map((f) => f.label).join(', ')}. It will be automatically
              redacted before saving or exporting.
            </p>
            <button
              type="button"
              className="dcrp-btn dcrp-btn-secondary"
              onClick={onRedactNotes}
            >
              Redact flagged text now
            </button>
          </div>
        )}

        <label className="dcrp-check-row dcrp-storage-toggle">
          <input
            type="checkbox"
            checked={persistEnabled}
            onChange={(event) => onTogglePersist(event.target.checked)}
          />
          <span>
            Save checklist progress in this browser&apos;s localStorage (off by default — session-only is safer on shared devices).
          </span>
        </label>

        <div className="dcrp-actions">
          <button type="button" className="dcrp-btn dcrp-btn-primary" onClick={onDownloadText}>
            Download summary (.txt)
          </button>
          <button type="button" className="dcrp-btn dcrp-btn-secondary" onClick={onDownloadJson}>
            Download structured plan (.json)
          </button>
          <button type="button" className="dcrp-btn dcrp-btn-secondary" onClick={onPrint}>
            Print plan
          </button>
          {!confirmingReset ? (
            <button type="button" className="dcrp-btn dcrp-btn-danger" onClick={onRequestReset}>
              Clear planner
            </button>
          ) : (
            <div className="dcrp-confirm-inline" role="group" aria-label="Confirm clearing planner">
              <span>Clear all selections and notes?</span>
              <button type="button" className="dcrp-btn dcrp-btn-danger" onClick={onConfirmReset}>
                Yes, clear
              </button>
              <button type="button" className="dcrp-btn dcrp-btn-secondary" onClick={onCancelReset}>
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="dcrp-card dcrp-no-print">
        <h3>Related Civic Help Setu tools</h3>
        <ul className="dcrp-compact-list">
          {RELATED_INTERNAL_LINKS.map((item) => (
            <li key={item.to}>
              <Link to={item.to} className="dcrp-link">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
