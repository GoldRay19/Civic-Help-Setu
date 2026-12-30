/**
 * @file DirectoryPanels.jsx
 * @description Accessible, plain-language UI panels for Issue #8036:
 * - Official Directory cards & filter controls
 * - Separate Community-Submitted Leads tab with duplicate/stale warnings & privacy-screened form
 * - Downloadable & printable Contact Sheet panel (.txt, .csv, .json)
 * - Source Ownership, Verification Process & Limitations panel
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CATEGORY_LABEL_MAP,
  FRESHNESS_FILTER_OPTIONS,
  LOCATION_STATUS_META,
  RECORD_TIERS,
  SERVICE_CATEGORIES,
  STATE_OPTIONS,
  VERIFICATION_STATUS_META,
  validateCommunityLeadInput,
} from './schema.js';
import {
  buildSafeMailtoHref,
  buildSafeTelHref,
  sanitizeLeadUrl,
  sanitizeOfficialUrl,
} from './privacy.js';
import {
  SAFETY_AND_PRIVACY_RULES,
  SOURCE_OWNERSHIP_METADATA,
  VERIFIED_STATE_PORTALS,
} from './catalog.js';
import {
  buildCsvContactSheet,
  buildJsonContactSheet,
  buildPlainTextContactSheet,
} from './directoryEngine.js';

function freshnessToneClass(status) {
  if (status === 'fresh') return 'bcd-badge--success';
  if (status === 'aging') return 'bcd-badge--warning';
  if (status === 'stale' || status === 'unverified_date') return 'bcd-badge--danger';
  return 'bcd-badge--muted';
}

function cardModifierClass(record) {
  if (record.freshness?.isStale) return 'bcd-card--stale';
  if (record.tier === 'community_lead') return 'bcd-card--lead';
  if (record.freshness?.isUnavailable) return 'bcd-card--unavailable';
  if (record.tier === 'official_routing_guidance') return 'bcd-card--routing';
  return '';
}

function DirectoryRecordCard({ record, onRemoveLead }) {
  const isLead = record.tier === 'community_lead';
  const tierMeta = RECORD_TIERS[record.tier] || RECORD_TIERS.official_routing_guidance;
  const verifyMeta = VERIFICATION_STATUS_META[record.verificationStatus] || VERIFICATION_STATUS_META.partial;
  const locMeta = LOCATION_STATUS_META[record.locationStatus] || LOCATION_STATUS_META.confirm_locally;
  const safeHref = isLead
    ? sanitizeLeadUrl(record.sourceUrl || '')
    : sanitizeOfficialUrl(record.sourceUrl || '');
  const mailHref = !isLead && record.email ? buildSafeMailtoHref(record.email) : '';

  return (
    <li className={`bcd-card ${cardModifierClass(record)}`} data-record-id={record.id}>
      <div className="bcd-badges">
        <span className={`bcd-badge bcd-badge--${tierMeta.badgeTone}`}>
          {tierMeta.label}
        </span>
        <span className="bcd-badge">
          {CATEGORY_LABEL_MAP[record.category] || record.category}
        </span>
        <span className={`bcd-badge ${freshnessToneClass(record.freshness?.status)}`}>
          {record.freshness?.label || 'Check date'}
        </span>
        {record.duplicate?.isDuplicate && (
          <span className="bcd-badge bcd-badge--danger">
            Possible duplicate ({record.duplicate.matches.length})
          </span>
        )}
      </div>

      <h3>{record.name}</h3>
      <p>{record.serviceDescription}</p>

      {Array.isArray(record.phones) && record.phones.length > 0 && (
        <p>
          <strong>Phone: </strong>
          {record.phones.map((phone, idx) => {
            const href = buildSafeTelHref(phone);
            return (
              <span key={`${record.id}-${phone}`}>
                {idx > 0 ? ' · ' : ''}
                {href ? (
                  <a className="bcd-link" href={href}>
                    {phone}
                  </a>
                ) : (
                  phone
                )}
              </span>
            );
          })}
        </p>
      )}

      {mailHref && (
        <p>
          <strong>Email: </strong>
          <a className="bcd-link" href={mailHref}>
            {record.email}
          </a>
        </p>
      )}

      <dl className="bcd-meta-grid">
        <div>
          <dt>Jurisdiction</dt>
          <dd>{record.jurisdiction}</dd>
        </div>
        <div>
          <dt>Issuing authority</dt>
          <dd>{record.issuingAuthority}</dd>
        </div>
        <div>
          <dt>Verification &amp; site status</dt>
          <dd>
            {verifyMeta.label} · {locMeta.label}
          </dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>
            {record.lastVerifiedDate || 'Not recorded'}
            {record.publicationDate ? ` (Published: ${record.publicationDate})` : ' (Publication date not pinned)'}
          </dd>
        </div>
        <div>
          <dt>Source URL</dt>
          <dd>
            {safeHref ? (
              <a href={safeHref} target="_blank" rel="noopener noreferrer">
                {record.sourceLabel || safeHref}
              </a>
            ) : (
              <span>{record.sourceLabel || 'Source URL unavailable'}</span>
            )}
          </dd>
        </div>
        {record.hours && (
          <div>
            <dt>Hours / Access</dt>
            <dd>{record.hours}</dd>
          </div>
        )}
      </dl>

      {record.availabilityNote && (
        <p>
          <strong>Availability &amp; scope note:</strong> {record.availabilityNote}
        </p>
      )}
      {record.gapOrUncertaintyNote && (
        <p>
          <strong>Uncertainty / gap:</strong> {record.gapOrUncertaintyNote}
        </p>
      )}

      {record.freshness?.isStale && (
        <div className="bcd-warning-box bcd-warning-box--danger" role="note">
          <strong>Stale location / reference warning:</strong> {record.freshness.reason}
        </div>
      )}

      {record.duplicate?.isDuplicate && (
        <div className="bcd-warning-box" role="note">
          <strong>Possible duplicate listing:</strong>{' '}
          {record.duplicate.matches.map((m) => (
            <span key={m.withId}>
              Matches “{m.withName}” ({m.isCrossTier ? 'confirmed vs community lead' : 'same tier'};{' '}
              {m.reasons.join(', ')}).{' '}
            </span>
          ))}
        </div>
      )}

      {isLead && typeof onRemoveLead === 'function' && (
        <div className="bcd-actions" style={{ marginTop: '0.75rem' }}>
          <button
            type="button"
            className="bcd-btn bcd-btn--danger"
            onClick={() => onRemoveLead(record.id)}
          >
            Remove local lead
          </button>
        </div>
      )}
    </li>
  );
}

export function OfficialDirectoryPanel({
  records,
  totalOfficialCount,
  filters,
  onFilterChange,
  onClearFilters,
  onRefresh,
  isRefreshing,
}) {
  return (
    <section
      id="bcd-panel-official"
      role="tabpanel"
      aria-labelledby="bcd-tab-official"
      className="bcd-panel"
    >
      <h2>Confirmed Official Directory &amp; Routing Guidance</h2>
      <p className="bcd-lead">
        Showing {records.length} of {totalOfficialCount} official records. Community-submitted leads are kept strictly
        separate on the <strong>Community Leads (Unverified)</strong> tab.
      </p>

      <div className="bcd-filters" role="search" aria-label="Filter official emergency directory">
        <div className="bcd-field">
          <label htmlFor="bcd-search">Search services, helplines, or area</label>
          <input
            id="bcd-search"
            type="search"
            value={filters.query}
            onChange={(e) => onFilterChange({ query: e.target.value })}
            placeholder="e.g. 112, shelter, blood bank, Delhi"
          />
        </div>

        <div className="bcd-field">
          <label htmlFor="bcd-category">Assistance category</label>
          <select
            id="bcd-category"
            value={filters.category}
            onChange={(e) => onFilterChange({ category: e.target.value })}
          >
            <option value="all">All 5 categories</option>
            {SERVICE_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div className="bcd-field">
          <label htmlFor="bcd-state">State / UT</label>
          <select
            id="bcd-state"
            value={filters.stateCode}
            onChange={(e) => onFilterChange({ stateCode: e.target.value })}
          >
            {STATE_OPTIONS.map((state) => (
              <option key={state.code} value={state.code}>
                {state.name}
              </option>
            ))}
          </select>
        </div>

        <div className="bcd-field">
          <label htmlFor="bcd-freshness">Freshness / source status</label>
          <select
            id="bcd-freshness"
            value={filters.freshness}
            onChange={(e) => onFilterChange({ freshness: e.target.value })}
          >
            {FRESHNESS_FILTER_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bcd-toolbar">
        <span className="bcd-lead" style={{ margin: 0 }}>
          Quick safety check: verify local desk hours before travelling.
        </span>
        <div className="bcd-actions">
          <button type="button" className="bcd-btn" onClick={onClearFilters}>
            Clear filters
          </button>
          {typeof onRefresh === 'function' && (
            <button
              type="button"
              className="bcd-btn"
              onClick={onRefresh}
              disabled={isRefreshing}
            >
              {isRefreshing ? 'Refreshing...' : 'Re-check directory'}
            </button>
          )}
        </div>
      </div>

      {records.length === 0 ? (
        <EmptyState
          title="No matching official records"
          message="No official services match your current search or filters. You can clear filters or call 112 / 1070 / 1077 for immediate help."
          actionLabel="Reset search & filters"
          onAction={onClearFilters}
          provenanceNote="Official directory remains separate from local community leads."
        />
      ) : (
        <ul className="bcd-card-list">
          {records.map((record) => (
            <DirectoryRecordCard key={record.id} record={record} />
          ))}
        </ul>
      )}
    </section>
  );
}

const EMPTY_LEAD_FORM = {
  name: '',
  category: 'temporary_shelter',
  stateCode: 'ALL',
  jurisdiction: '',
  areaHint: '',
  phone: '',
  sourceUrl: '',
  lastVerifiedDate: '',
  locationStatus: 'unverified',
  notes: '',
  confirmedNoVictimPii: false,
};

export function CommunityLeadsPanel({
  leads,
  referenceDate,
  onAddLead,
  onRemoveLead,
  onAnnounce,
}) {
  const [form, setForm] = useState({
    ...EMPTY_LEAD_FORM,
    lastVerifiedDate: referenceDate,
  });
  const [errors, setErrors] = useState({});
  const [warnings, setWarnings] = useState([]);
  const [submittedMessage, setSubmittedMessage] = useState('');

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = validateCommunityLeadInput(form, { referenceDate });
    setWarnings(result.safetyWarnings);
    if (!result.valid || !result.sanitized) {
      setErrors(result.errors);
      setSubmittedMessage('');
      onAnnounce('Please fix the highlighted errors in the community lead form.');
      return;
    }

    setErrors({});
    onAddLead(result.sanitized);
    setSubmittedMessage(
      `Saved "${result.sanitized.name}" as an unverified local community lead. Check below for duplicate or staleness warnings.`
    );
    onAnnounce('Local community lead added as unverified.');
    setForm({
      ...EMPTY_LEAD_FORM,
      lastVerifiedDate: referenceDate,
    });
  };

  return (
    <section
      id="bcd-panel-leads"
      role="tabpanel"
      aria-labelledby="bcd-tab-leads"
      className="bcd-panel"
    >
      <h2>Community-Submitted Leads (Unverified &amp; Local Only)</h2>
      <p className="bcd-lead">
        Leads entered here stay <strong>only in your browser</strong> (memory-only unless you opt in to local saving).
        They are <strong>never</strong> published to other users, never counted as confirmed official services, and
        are automatically screened for personal data, victim identities, unverified casualty claims, duplicates, and
        staleness.
      </p>

      <form className="bcd-form" onSubmit={handleSubmit} noValidate>
        <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Record a local lead for verification</h3>
        <div className="bcd-form-grid">
          <div className="bcd-field">
            <label htmlFor="lead-name">Service / desk / shelter name *</label>
            <input
              id="lead-name"
              type="text"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              aria-invalid={Boolean(errors.name)}
              placeholder="e.g. Ward Community Relief Desk"
            />
            {errors.name && <p className="bcd-error-text">{errors.name}</p>}
          </div>

          <div className="bcd-field">
            <label htmlFor="lead-category">Category *</label>
            <select
              id="lead-category"
              value={form.category}
              onChange={(e) => updateField('category', e.target.value)}
              aria-invalid={Boolean(errors.category)}
            >
              {SERVICE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
            {errors.category && <p className="bcd-error-text">{errors.category}</p>}
          </div>

          <div className="bcd-field">
            <label htmlFor="lead-state">State / UT</label>
            <select
              id="lead-state"
              value={form.stateCode}
              onChange={(e) => updateField('stateCode', e.target.value)}
            >
              {STATE_OPTIONS.map((state) => (
                <option key={state.code} value={state.code}>
                  {state.name}
                </option>
              ))}
            </select>
          </div>

          <div className="bcd-field">
            <label htmlFor="lead-jurisdiction">District / city / ward *</label>
            <input
              id="lead-jurisdiction"
              type="text"
              value={form.jurisdiction}
              onChange={(e) => updateField('jurisdiction', e.target.value)}
              aria-invalid={Boolean(errors.jurisdiction)}
              placeholder="e.g. Central District"
            />
            {errors.jurisdiction && <p className="bcd-error-text">{errors.jurisdiction}</p>}
          </div>

          <div className="bcd-field">
            <label htmlFor="lead-phone">Public desk phone (optional)</label>
            <input
              id="lead-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              aria-invalid={Boolean(errors.phone)}
              placeholder="Public helpline only"
            />
            {errors.phone && <p className="bcd-error-text">{errors.phone}</p>}
          </div>

          <div className="bcd-field">
            <label htmlFor="lead-date">Last-checked date (YYYY-MM-DD) *</label>
            <input
              id="lead-date"
              type="date"
              value={form.lastVerifiedDate}
              max={referenceDate}
              onChange={(e) => updateField('lastVerifiedDate', e.target.value)}
              aria-invalid={Boolean(errors.lastVerifiedDate)}
            />
            {errors.lastVerifiedDate && <p className="bcd-error-text">{errors.lastVerifiedDate}</p>}
          </div>

          <div className="bcd-field">
            <label htmlFor="lead-status">Observed site status</label>
            <select
              id="lead-status"
              value={form.locationStatus}
              onChange={(e) => updateField('locationStatus', e.target.value)}
            >
              <option value="unverified">Unverified — confirm before travelling</option>
              <option value="confirm_locally">Needs local confirmation</option>
              <option value="relocated">Relocated (do not visit old site)</option>
              <option value="closed">Closed / inactive</option>
            </select>
          </div>

          <div className="bcd-field">
            <label htmlFor="lead-url">Source HTTPS URL (optional)</label>
            <input
              id="lead-url"
              type="url"
              value={form.sourceUrl}
              onChange={(e) => updateField('sourceUrl', e.target.value)}
              aria-invalid={Boolean(errors.sourceUrl)}
              placeholder="https://..."
            />
            {errors.sourceUrl && <p className="bcd-error-text">{errors.sourceUrl}</p>}
          </div>
        </div>

        <div className="bcd-field">
          <label htmlFor="lead-notes">
            Plain-language access / landmark note (NO names, phone numbers, victim info, or casualty counts)
          </label>
          <textarea
            id="lead-notes"
            rows={2}
            value={form.notes}
            onChange={(e) => updateField('notes', e.target.value)}
            aria-invalid={Boolean(errors.notes)}
            placeholder="e.g. Confirm whether drinking water and ramp access are open before visiting."
          />
          {errors.notes && <p className="bcd-error-text">{errors.notes}</p>}
        </div>

        <label className="bcd-checkbox" htmlFor="lead-confirm-no-pii">
          <input
            id="lead-confirm-no-pii"
            type="checkbox"
            checked={form.confirmedNoVictimPii}
            onChange={(e) => updateField('confirmedNoVictimPii', e.target.checked)}
            aria-invalid={Boolean(errors.confirmedNoVictimPii)}
          />
          <span>
            I confirm this lead includes no victim names, missing-person identities, unverified casualty figures, or
            private personal contacts.
          </span>
        </label>
        {errors.confirmedNoVictimPii && <p className="bcd-error-text">{errors.confirmedNoVictimPii}</p>}

        {warnings.length > 0 && (
          <div className="bcd-warning-box" role="alert">
            {warnings.map((w) => (
              <p key={w} style={{ margin: '0.2rem 0' }}>
                {w}
              </p>
            ))}
          </div>
        )}

        {submittedMessage && (
          <div className="bcd-banner bcd-banner--info" role="status">
            <p>{submittedMessage}</p>
          </div>
        )}

        <div className="bcd-actions">
          <button type="submit" className="bcd-btn bcd-btn--primary">
            Add unverified local lead
          </button>
        </div>
      </form>

      {leads.length === 0 ? (
        <EmptyState
          title="No local community leads recorded"
          message="There are no unverified community leads in this browser session. Use the Official Directory tab for confirmed control rooms and helplines."
          provenanceNote="Community leads are never pre-populated with unverified or invented addresses."
          compact
        />
      ) : (
        <ul className="bcd-card-list">
          {leads.map((lead) => (
            <DirectoryRecordCard key={lead.id} record={lead} onRemoveLead={onRemoveLead} />
          ))}
        </ul>
      )}
    </section>
  );
}

function triggerFileDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function ContactSheetPanel({
  officialRecords,
  communityLeads,
  referenceDate,
  onAnnounce,
}) {
  const [includeLeads, setIncludeLeads] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState('');

  const textSheet = buildPlainTextContactSheet({
    officialRecords,
    communityLeads,
    includeCommunityLeads: includeLeads,
    referenceDate,
  });

  const handleDownload = (format) => {
    if (format === 'txt') {
      const ok = triggerFileDownload(
        `building-collapse-contacts-${referenceDate}.txt`,
        textSheet,
        'text/plain;charset=utf-8'
      );
      const msg = ok ? 'Downloaded plain-text contact sheet (.txt).' : 'Download unavailable in this browser.';
      setDownloadStatus(msg);
      onAnnounce(msg);
      return;
    }

    if (format === 'csv') {
      const csv = buildCsvContactSheet({
        officialRecords,
        communityLeads,
        includeCommunityLeads: includeLeads,
      });
      const ok = triggerFileDownload(
        `building-collapse-contacts-${referenceDate}.csv`,
        csv,
        'text/csv;charset=utf-8'
      );
      const msg = ok ? 'Downloaded formula-safe CSV contact sheet (.csv).' : 'Download unavailable in this browser.';
      setDownloadStatus(msg);
      onAnnounce(msg);
      return;
    }

    const json = buildJsonContactSheet({
      officialRecords,
      communityLeads,
      includeCommunityLeads: includeLeads,
      referenceDate,
    });
    const ok = triggerFileDownload(
      `building-collapse-contacts-${referenceDate}.json`,
      json,
      'application/json;charset=utf-8'
    );
    const msg = ok ? 'Downloaded structured JSON contact sheet (.json).' : 'Download unavailable in this browser.';
    setDownloadStatus(msg);
    onAnnounce(msg);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <section
      id="bcd-panel-contact-sheet"
      role="tabpanel"
      aria-labelledby="bcd-tab-contact-sheet"
      className="bcd-panel"
    >
      <h2>Downloadable Contact Sheet &amp; Low-Bandwidth Print View</h2>
      <p className="bcd-lead">
        Save a compact offline copy for low-connectivity conditions. Safety rules, jurisdiction, source URLs,
        last-verified dates, and stale/duplicate warnings are included automatically.
      </p>

      <label className="bcd-checkbox" htmlFor="bcd-include-leads-export" style={{ marginBottom: '0.85rem' }}>
        <input
          id="bcd-include-leads-export"
          type="checkbox"
          checked={includeLeads}
          onChange={(e) => setIncludeLeads(e.target.checked)}
        />
        <span>
          Include unverified local community leads (excluded by default; clearly prefixed{' '}
          <code>[UNVERIFIED LEAD]</code>).
        </span>
      </label>

      <div className="bcd-actions">
        <button type="button" className="bcd-btn bcd-btn--primary" onClick={() => handleDownload('txt')}>
          Download Plain Text (.txt)
        </button>
        <button type="button" className="bcd-btn" onClick={() => handleDownload('csv')}>
          Download CSV (.csv)
        </button>
        <button type="button" className="bcd-btn" onClick={() => handleDownload('json')}>
          Download JSON (.json)
        </button>
        <button type="button" className="bcd-btn" onClick={handlePrint}>
          Print contact sheet
        </button>
      </div>

      {downloadStatus && (
        <p role="status" className="bcd-lead" style={{ marginTop: '0.6rem', marginBottom: 0 }}>
          {downloadStatus}
        </p>
      )}

      <pre className="bcd-preview" aria-label="Plain-text contact sheet preview">
        {textSheet}
      </pre>
    </section>
  );
}

export function SourcesOwnershipPanel({ catalogVersion, referenceDate }) {
  return (
    <section
      id="bcd-panel-sources"
      role="tabpanel"
      aria-labelledby="bcd-tab-sources"
      className="bcd-panel"
    >
      <h2>Source Ownership, Update Process &amp; Limitations</h2>
      <p className="bcd-lead">
        Catalog version: <strong>{catalogVersion}</strong> · Evaluated against: <strong>{referenceDate}</strong>
      </p>

      <dl className="bcd-meta-grid" style={{ marginBottom: '1rem' }}>
        <div>
          <dt>Source owner</dt>
          <dd>{SOURCE_OWNERSHIP_METADATA.owner}</dd>
        </div>
        <div>
          <dt>Authority status</dt>
          <dd>{SOURCE_OWNERSHIP_METADATA.authorityStatus}</dd>
        </div>
      </dl>

      <h3>Safety &amp; Privacy Rules</h3>
      <ul>
        {SAFETY_AND_PRIVACY_RULES.map((rule) => (
          <li key={rule.id}>
            <strong>{rule.title}:</strong> {rule.detail}
          </li>
        ))}
      </ul>

      <h3>Verification Cadence &amp; Staleness Thresholds</h3>
      <ul>
        {SOURCE_OWNERSHIP_METADATA.verificationCadence.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h3>Maintainer Update Process</h3>
      <ol>
        {SOURCE_OWNERSHIP_METADATA.updateProcess.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>

      <h3>Known Limitations</h3>
      <ul>
        {SOURCE_OWNERSHIP_METADATA.limitations.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h3>State / UT Disaster Management Portal Check Log</h3>
      <div className="bcd-table-wrap">
        <table className="bcd-table">
          <thead>
            <tr>
              <th scope="col">State / UT</th>
              <th scope="col">Official portal</th>
              <th scope="col">Last verified</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {VERIFIED_STATE_PORTALS.map((entry) => {
              const safeUrl = entry.url ? sanitizeOfficialUrl(entry.url) : '';
              return (
                <tr key={entry.state}>
                  <td>{entry.state}</td>
                  <td>
                    {safeUrl ? (
                      <a className="bcd-link" href={safeUrl} target="_blank" rel="noopener noreferrer">
                        {safeUrl}
                      </a>
                    ) : (
                      <span>Unavailable ({entry.note || 'HTTPS unconfirmed'})</span>
                    )}
                  </td>
                  <td>{entry.lastVerifiedDate || 'Not verified'}</td>
                  <td>{entry.status}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
