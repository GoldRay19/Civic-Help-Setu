/**
 * @file TrackerPanels.jsx
 * @description Focused, accessible, low-bandwidth tab panels for Issue #8032:
 * - AdvisoriesAndClosuresPanel
 * - ControlRoomsAndReliefPanel
 * - AuthorityPublishPanel
 * - ResidentFlagsPanel
 * - SourcesAndOwnershipPanel
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CLOSURE_STATUSES,
  FLAG_CATEGORIES,
} from './schema.js';
import {
  DISTRICT_OPTIONS,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  SOURCE_OWNERSHIP_METADATA,
} from './catalog.js';
import {
  evaluateDateFreshness,
  evaluateNoticeFreshness,
  filterControlRelief,
  formatIstTimestamp,
  formatStatusGlyph,
  formatStatusLabel,
} from './trackerEngine.js';
import {
  safeHttpUrl,
  safeMailtoHref,
  safeOfficialUrl,
  safeTelHref,
} from './privacy.js';

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 500);
}

function getFreshnessBadgeClass(state) {
  if (state === 'fresh') return 'lat-badge lat-badge--ok';
  if (state === 'aging') return 'lat-badge lat-badge--warn';
  return 'lat-badge lat-badge--danger';
}

export function AdvisoriesAndClosuresPanel({
  notices,
  filteredNotices,
  conflictsByNoticeId,
  conflictGroups,
  filters,
  onFilterChange,
  onClearFilters,
  lowBandwidthMode,
  asOfIso,
}) {
  const states = useMemo(() => [...new Set(notices.map((n) => n.state))], [notices]);
  const districts = useMemo(() => {
    const scoped =
      filters.state === 'all' ? notices : notices.filter((n) => n.state === filters.state);
    return [...new Set(scoped.map((n) => n.district))];
  }, [notices, filters.state]);

  return (
    <div className="lat-stack">
      <section className="lat-card" aria-labelledby="lat-filter-heading">
        <div className="lat-row-between">
          <h2 id="lat-filter-heading" className="lat-h2">
            Filter Advisories &amp; Road Closures
          </h2>
          <button type="button" className="lat-btn lat-btn--ghost" onClick={onClearFilters}>
            Clear Filters
          </button>
        </div>

        <div className="lat-grid-3">
          <div className="lat-field">
            <label htmlFor="lat-search">Search corridor, code, or authority</label>
            <input
              id="lat-search"
              type="search"
              placeholder="e.g. Chamoli, Mangan, BRO..."
              value={filters.query}
              onChange={(e) => onFilterChange({ query: e.target.value })}
            />
          </div>

          <div className="lat-field">
            <label htmlFor="lat-state">State</label>
            <select
              id="lat-state"
              value={filters.state}
              onChange={(e) => onFilterChange({ state: e.target.value, district: 'all' })}
            >
              <option value="all">All states</option>
              {states.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="lat-field">
            <label htmlFor="lat-district">District</label>
            <select
              id="lat-district"
              value={filters.district}
              onChange={(e) => onFilterChange({ district: e.target.value })}
            >
              <option value="all">All districts</option>
              {districts.map((dist) => (
                <option key={dist} value={dist}>
                  {dist}
                </option>
              ))}
            </select>
          </div>

          <div className="lat-field">
            <label htmlFor="lat-type">Notice Type</label>
            <select
              id="lat-type"
              value={filters.recordType}
              onChange={(e) => onFilterChange({ recordType: e.target.value })}
            >
              <option value="all">All notice types</option>
              <option value="landslide_advisory">Landslide advisories</option>
              <option value="road_closure">Road closures</option>
            </select>
          </div>

          <div className="lat-field">
            <label htmlFor="lat-status">Status</label>
            <select
              id="lat-status"
              value={filters.status}
              onChange={(e) => onFilterChange({ status: e.target.value })}
            >
              <option value="all">All statuses</option>
              {CLOSURE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {formatStatusLabel(st)}
                </option>
              ))}
            </select>
          </div>

          <div className="lat-field">
            <label htmlFor="lat-freshness">Verification State</label>
            <select
              id="lat-freshness"
              value={filters.freshness}
              onChange={(e) => onFilterChange({ freshness: e.target.value })}
            >
              <option value="all">All records</option>
              <option value="current">Current &amp; non-conflicting</option>
              <option value="stale_or_expired">Stale or expired only</option>
              <option value="conflicting">Conflicting advisories only</option>
              <option value="unavailable">Unavailable sources only</option>
            </select>
          </div>
        </div>
      </section>

      {conflictGroups.length > 0 && (
        <section
          className="lat-callout lat-callout--danger"
          role="alert"
          aria-labelledby="lat-conflict-alert-heading"
        >
          <h2 id="lat-conflict-alert-heading" className="lat-callout__title">
            ! Conflicting Advisories Detected ({conflictGroups.length} corridor
            {conflictGroups.length === 1 ? '' : 's'})
          </h2>
          <ul className="lat-list">
            {conflictGroups.map((group) => (
              <li key={group.corridorKey}>
                <strong>
                  {group.district}, {group.state} — {group.corridor}:
                </strong>{' '}
                {group.noticeCodes.join(' vs ')} — {group.explanation}
              </li>
            ))}
          </ul>
        </section>
      )}

      {filteredNotices.length === 0 ? (
        <EmptyState
          title="No advisories or closures match your filters"
          message="Try widening the state, district, notice type, status, or verification filter."
          actionLabel="Reset filters"
          onAction={onClearFilters}
          provenanceNote="No live government feed is connected. Sample and local demo entries are shown for review."
        />
      ) : lowBandwidthMode ? (
        <section className="lat-card" aria-label="Compact low-bandwidth notices table">
          <p className="lat-muted">
            Low-bandwidth mode active — simplified text table showing {filteredNotices.length}{' '}
            record{filteredNotices.length === 1 ? '' : 's'}.
          </p>
          <div className="lat-table-wrap">
            <table className="lat-table">
              <thead>
                <tr>
                  <th scope="col">Code &amp; Type</th>
                  <th scope="col">District &amp; Corridor</th>
                  <th scope="col">Status</th>
                  <th scope="col">Freshness / Conflict</th>
                  <th scope="col">Valid Until (IST)</th>
                  <th scope="col">Source</th>
                </tr>
              </thead>
              <tbody>
                {filteredNotices.map((notice) => {
                  const freshness = evaluateNoticeFreshness(notice, asOfIso);
                  const conflict = conflictsByNoticeId[notice.id];
                  const href = safeOfficialUrl(notice.sourceUrl);
                  return (
                    <tr key={notice.id}>
                      <td>
                        <strong>{notice.noticeCode}</strong>
                        <br />
                        <span>
                          {notice.recordType === 'landslide_advisory' ? 'Advisory' : 'Closure'}
                        </span>
                      </td>
                      <td>
                        {notice.district}, {notice.state}
                        <br />
                        <span>{notice.corridor}</span>
                      </td>
                      <td>{formatStatusGlyph(notice.status)}</td>
                      <td>
                        {freshness.label}
                        {conflict ? ' — ! CONFLICT' : ''}
                      </td>
                      <td>{notice.validUntil ? formatIstTimestamp(notice.validUntil) : 'Not set'}</td>
                      <td>
                        {href ? (
                          <a href={href} target="_blank" rel="noopener noreferrer">
                            Official link
                          </a>
                        ) : (
                          'Unavailable'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <div className="lat-stack" aria-live="polite">
          {filteredNotices.map((notice) => {
            const freshness = evaluateNoticeFreshness(notice, asOfIso);
            const conflict = conflictsByNoticeId[notice.id];
            const primaryHref = safeOfficialUrl(notice.sourceUrl);
            const secondaryHref = safeOfficialUrl(notice.secondarySourceUrl);

            return (
              <article
                key={notice.id}
                className={`lat-card lat-notice${
                  conflict || freshness.isStale ? ' lat-notice--flagged' : ''
                }`}
              >
                <div className="lat-badges">
                  <span className="lat-chip">{notice.noticeCode}</span>
                  <span className="lat-chip lat-chip--outline">
                    {notice.recordType === 'landslide_advisory'
                      ? 'Landslide advisory'
                      : 'Road closure'}
                  </span>
                  <span className="lat-badge lat-badge--neutral">
                    {formatStatusGlyph(notice.status)}
                  </span>
                  <span className={getFreshnessBadgeClass(freshness.state)}>
                    {freshness.label}
                  </span>
                  {conflict && (
                    <span className="lat-badge lat-badge--danger">! Conflicting advisory</span>
                  )}
                  <span className="lat-chip lat-chip--outline">
                    {notice.dataKind === 'authority_local_draft'
                      ? 'Authority local demo'
                      : 'Illustrative demo'}
                  </span>
                </div>

                <h3 className="lat-h3">{notice.title}</h3>
                <p className="lat-meta">
                  <strong>Jurisdiction:</strong> {notice.state} · {notice.district} (
                  {notice.jurisdiction}) · <strong>Corridor:</strong> {notice.corridor}
                </p>
                <p className="lat-meta">
                  <strong>Issuing authority:</strong> {notice.issuingAuthority}
                </p>
                <p className="lat-meta">
                  <strong>Valid window:</strong>{' '}
                  {notice.effectiveFrom ? formatIstTimestamp(notice.effectiveFrom) : 'Not set'} to{' '}
                  {notice.validUntil ? formatIstTimestamp(notice.validUntil) : 'Not set'}
                </p>
                <p className="lat-meta">
                  <strong>Last verified:</strong>{' '}
                  {notice.lastVerifiedAt ? formatIstTimestamp(notice.lastVerifiedAt) : 'Unavailable'}
                </p>

                <p>{notice.summary}</p>

                {conflict && (
                  <div className="lat-callout lat-callout--danger" role="alert">
                    <strong>Conflict warning:</strong> {conflict.explanation} (Related notices:{' '}
                    {conflict.noticeCodes.join(', ')})
                  </div>
                )}

                {(freshness.uncertaintyNote || notice.uncertaintyNote) && (
                  <div
                    className={`lat-callout ${
                      freshness.state === 'unavailable' || freshness.state === 'expired'
                        ? 'lat-callout--warning'
                        : 'lat-callout--info'
                    }`}
                    role="note"
                  >
                    <strong>Uncertainty &amp; limits:</strong>{' '}
                    {freshness.uncertaintyNote || notice.uncertaintyNote}
                  </div>
                )}

                <div className="lat-actions">
                  {primaryHref ? (
                    <a
                      href={primaryHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="lat-btn lat-btn--secondary"
                    >
                      Verify on {new URL(primaryHref).hostname}
                    </a>
                  ) : (
                    <span className="lat-muted">Official bulletin URL unavailable</span>
                  )}
                  {secondaryHref && (
                    <a
                      href={secondaryHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="lat-btn lat-btn--ghost"
                    >
                      Secondary Official Portal
                    </a>
                  )}
                </div>

                {Array.isArray(notice.versions) && notice.versions.length > 0 && (
                  <details className="lat-details">
                    <summary>
                      Preserved version history ({notice.versions.length} entr
                      {notice.versions.length === 1 ? 'y' : 'ies'})
                    </summary>
                    <ol className="lat-history-list">
                      {notice.versions.map((ver) => (
                        <li key={`${notice.id}-${ver.version}`}>
                          <strong>{ver.version}</strong> — {formatStatusLabel(ver.status)} ·{' '}
                          {formatIstTimestamp(ver.recordedAt)} · {ver.authority}: {ver.changeSummary}
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ControlRoomsAndReliefPanel({
  records,
  asOfDate,
}) {
  const [category, setCategory] = useState('all');
  const [district, setDistrict] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () => filterControlRelief(records, { category, district, query }),
    [records, category, district, query],
  );

  return (
    <div className="lat-stack">
      <section className="lat-card" aria-labelledby="lat-cr-heading">
        <h2 id="lat-cr-heading" className="lat-h2">
          District Control Rooms &amp; Relief Information
        </h2>
        <p className="lat-muted">
          Only verified statutory pan-India numbers and official portal links are listed below.
          District landlines, relief-camp street addresses, bed counts, and supply timelines are
          intentionally not invented.
        </p>

        <div className="lat-grid-3">
          <div className="lat-field">
            <label htmlFor="lat-cr-search">Search control room or relief desk</label>
            <input
              id="lat-cr-search"
              type="search"
              placeholder="e.g. 1077, NDMA, Wayanad..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="lat-field">
            <label htmlFor="lat-cr-cat">Category</label>
            <select
              id="lat-cr-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="all">All categories</option>
              <option value="emergency_service">Emergency dispatch</option>
              <option value="control_room">Control rooms (SEOC / DEOC / HQ)</option>
              <option value="relief_information">Relief information &amp; norms</option>
              <option value="shelter_status">Temporary shelter availability</option>
              <option value="support_helpline">Crisis support helpline</option>
            </select>
          </div>
          <div className="lat-field">
            <label htmlFor="lat-cr-dist">District</label>
            <select
              id="lat-cr-dist"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
            >
              <option value="all">All districts</option>
              {DISTRICT_OPTIONS.map((opt) => (
                <option key={opt.district} value={opt.district}>
                  {opt.district} ({opt.state})
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          title="No control rooms or relief records match your filters"
          message="Clear your search or choose All districts to see pan-India emergency channels."
          actionLabel="Reset filters"
          onAction={() => {
            setCategory('all');
            setDistrict('all');
            setQuery('');
          }}
        />
      ) : (
        <div className="lat-grid-2">
          {filtered.map((item) => {
            const kind =
              item.category === 'relief_information' || item.category === 'shelter_status'
                ? 'relief_days'
                : 'control_room_days';
            const freshness = evaluateDateFreshness(item, asOfDate, kind);
            const href = safeOfficialUrl(item.sourceUrl);
            const mailHref = item.email ? safeMailtoHref(item.email) : '';

            return (
              <article
                key={item.id}
                className={`lat-card${item.verificationStatus === 'unavailable' ? ' lat-notice--flagged' : ''}`}
              >
                <div className="lat-badges">
                  <span className="lat-chip">{item.jurisdiction}</span>
                  <span className="lat-chip lat-chip--outline">
                    {item.district === 'All Districts' ? item.state : `${item.district}, ${item.state}`}
                  </span>
                  <span className={getFreshnessBadgeClass(freshness.state)}>
                    {freshness.label}
                  </span>
                </div>
                <h3 className="lat-h3">{item.title}</h3>
                <p>{item.description}</p>
                <p className="lat-meta">
                  <strong>Authority:</strong> {item.issuingAuthority} · <strong>Hours:</strong>{' '}
                  {item.hours}
                </p>
                <p className="lat-meta">
                  <strong>Last verified:</strong> {item.lastVerifiedDate || 'Unavailable'}
                </p>

                {item.phones?.length > 0 && (
                  <div className="lat-actions">
                    {item.phones.map((phone) => {
                      const telHref = safeTelHref(phone);
                      return telHref ? (
                        <a key={phone} href={telHref} className="lat-btn lat-btn--secondary">
                          Call {phone}
                        </a>
                      ) : (
                        <span key={phone} className="lat-chip">
                          {phone}
                        </span>
                      );
                    })}
                    {mailHref && (
                      <a href={mailHref} className="lat-btn lat-btn--ghost">
                        Email {item.email}
                      </a>
                    )}
                  </div>
                )}

                <div className="lat-callout lat-callout--info" role="note">
                  <strong>Uncertainty note:</strong> {item.uncertaintyNote}
                </div>

                {href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="lat-btn lat-btn--ghost"
                  >
                    Official Portal ({new URL(href).hostname})
                  </a>
                ) : (
                  <p className="lat-muted">Source feed unavailable — no live URL indexed.</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AuthorityPublishPanel({
  notices,
  onPublishNotice,
  asOfIso,
}) {
  const [draft, setDraft] = useState({
    authorityRoleConfirmed: false,
    recordType: 'road_closure',
    status: 'closed',
    state: DISTRICT_OPTIONS[0].state,
    district: DISTRICT_OPTIONS[0].district,
    corridor: '',
    jurisdiction: 'district',
    issuingAuthority: '',
    title: '',
    summary: '',
    effectiveFrom: '2026-12-30T19:00',
    validUntil: '2026-12-31T19:00',
    sourceUrl: 'https://chamoli.nic.in/',
    uncertaintyNote: '',
    supersedesNoticeId: '',
  });
  const [errors, setErrors] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [successText, setSuccessText] = useState('');

  const districtChoices = useMemo(() => {
    const matches = DISTRICT_OPTIONS.filter((opt) => opt.state === draft.state);
    return matches.length > 0 ? matches : DISTRICT_OPTIONS;
  }, [draft.state]);

  const activeSupersedeOptions = useMemo(
    () => notices.filter((n) => n.status !== 'superseded'),
    [notices],
  );

  function handleSubmit(event) {
    event.preventDefault();
    const res = onPublishNotice(draft);
    if (!res.ok) {
      setErrors(res.errors);
      setWarnings(res.warnings || []);
      setSuccessText('');
      return;
    }
    setErrors([]);
    setWarnings(res.warnings || []);
    setSuccessText(
      `Published local time-bounded demo notice ${res.publishedNotice.noticeCode} (expires ${formatIstTimestamp(res.publishedNotice.validUntil)}). Not sent to any live government backend.`,
    );
    setDraft((prev) => ({
      ...prev,
      corridor: '',
      title: '',
      summary: '',
      uncertaintyNote: '',
      supersedesNoticeId: '',
    }));
  }

  return (
    <section className="lat-card" aria-labelledby="lat-publish-heading">
      <h2 id="lat-publish-heading" className="lat-h2">
        Publish Time-Bounded Notice (Authority Local Demo)
      </h2>
      <div className="lat-callout lat-callout--warning" role="note">
        <strong>Demo boundary:</strong> Civic Help Setu has no live government backend. Notices
        published here remain in this browser only, require both a start time and an expiry time
        (max 90 days), forbid hazard predictions and unverified route advice, and automatically run
        conflict detection against existing advisories.
      </div>
      <p className="lat-muted">
        Reference clock: {formatIstTimestamp(asOfIso)}. Times entered below without a timezone are
        interpreted in India Standard Time (IST, +05:30).
      </p>

      <form className="lat-form" onSubmit={handleSubmit} noValidate>
        <div className="lat-field">
          <label className="lat-check-label">
            <input
              type="checkbox"
              checked={draft.authorityRoleConfirmed}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, authorityRoleConfirmed: e.target.checked }))
              }
            />
            <span>
              I confirm this is an authorized local demo notice for testing time-bounded publishing
              and conflict detection (not a public government order).
            </span>
          </label>
        </div>

        <div className="lat-grid-3">
          <div className="lat-field">
            <label htmlFor="lat-pub-type">Notice Type *</label>
            <select
              id="lat-pub-type"
              value={draft.recordType}
              onChange={(e) => setDraft((prev) => ({ ...prev, recordType: e.target.value }))}
            >
              <option value="road_closure">Road closure</option>
              <option value="landslide_advisory">Landslide advisory</option>
            </select>
          </div>
          <div className="lat-field">
            <label htmlFor="lat-pub-status">Status *</label>
            <select
              id="lat-pub-status"
              value={draft.status}
              onChange={(e) => setDraft((prev) => ({ ...prev, status: e.target.value }))}
            >
              <option value="closed">Closed</option>
              <option value="restricted_single_lane">Restricted (single lane)</option>
              <option value="active_advisory">Active advisory</option>
              <option value="reopened_official">Reopened (official order)</option>
              <option value="unavailable">Source unavailable</option>
            </select>
          </div>
          <div className="lat-field">
            <label htmlFor="lat-pub-jurisdiction">Jurisdiction *</label>
            <select
              id="lat-pub-jurisdiction"
              value={draft.jurisdiction}
              onChange={(e) => setDraft((prev) => ({ ...prev, jurisdiction: e.target.value }))}
            >
              <option value="district">District</option>
              <option value="state">State</option>
              <option value="national">National</option>
            </select>
          </div>
        </div>

        <div className="lat-grid-3">
          <div className="lat-field">
            <label htmlFor="lat-pub-state">State *</label>
            <select
              id="lat-pub-state"
              value={draft.state}
              onChange={(e) => {
                const nextState = e.target.value;
                const firstDist =
                  DISTRICT_OPTIONS.find((opt) => opt.state === nextState)?.district || '';
                setDraft((prev) => ({ ...prev, state: nextState, district: firstDist }));
              }}
            >
              {[...new Set(DISTRICT_OPTIONS.map((opt) => opt.state))].map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="lat-field">
            <label htmlFor="lat-pub-district">District *</label>
            <select
              id="lat-pub-district"
              value={draft.district}
              onChange={(e) => setDraft((prev) => ({ ...prev, district: e.target.value }))}
            >
              {districtChoices.map((opt) => (
                <option key={opt.district} value={opt.district}>
                  {opt.district}
                </option>
              ))}
            </select>
          </div>
          <div className="lat-field">
            <label htmlFor="lat-pub-authority">Issuing Authority Office *</label>
            <input
              id="lat-pub-authority"
              type="text"
              placeholder="e.g. DDMA Chamoli"
              value={draft.issuingAuthority}
              onChange={(e) => setDraft((prev) => ({ ...prev, issuingAuthority: e.target.value }))}
            />
          </div>
        </div>

        <div className="lat-grid-2">
          <div className="lat-field">
            <label htmlFor="lat-pub-corridor">Corridor / Affected Stretch *</label>
            <input
              id="lat-pub-corridor"
              type="text"
              placeholder="e.g. Sample River Crossing Approach Km 11-13"
              value={draft.corridor}
              onChange={(e) => setDraft((prev) => ({ ...prev, corridor: e.target.value }))}
            />
          </div>
          <div className="lat-field">
            <label htmlFor="lat-pub-supersede">Supersedes Existing Notice (optional)</label>
            <select
              id="lat-pub-supersede"
              value={draft.supersedesNoticeId}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, supersedesNoticeId: e.target.value }))
              }
            >
              <option value="">None (new notice)</option>
              {activeSupersedeOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.noticeCode} — {item.district} ({formatStatusLabel(item.status)})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="lat-grid-2">
          <div className="lat-field">
            <label htmlFor="lat-pub-from">Effective From (IST) *</label>
            <input
              id="lat-pub-from"
              type="datetime-local"
              value={draft.effectiveFrom}
              onChange={(e) => setDraft((prev) => ({ ...prev, effectiveFrom: e.target.value }))}
            />
          </div>
          <div className="lat-field">
            <label htmlFor="lat-pub-until">Valid Until / Expiry (IST) *</label>
            <input
              id="lat-pub-until"
              type="datetime-local"
              value={draft.validUntil}
              onChange={(e) => setDraft((prev) => ({ ...prev, validUntil: e.target.value }))}
            />
          </div>
        </div>

        <div className="lat-field">
          <label htmlFor="lat-pub-title">Notice Title *</label>
          <input
            id="lat-pub-title"
            type="text"
            placeholder="Plain-language title stating restriction or advisory"
            value={draft.title}
            onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
          />
        </div>

        <div className="lat-field">
          <label htmlFor="lat-pub-source">Allowlisted Official HTTPS Source URL *</label>
          <input
            id="lat-pub-source"
            type="url"
            placeholder="https://chamoli.nic.in/"
            value={draft.sourceUrl}
            onChange={(e) => setDraft((prev) => ({ ...prev, sourceUrl: e.target.value }))}
          />
        </div>

        <div className="lat-field">
          <label htmlFor="lat-pub-summary">Notice Summary (no predictions or unverified detours) *</label>
          <textarea
            id="lat-pub-summary"
            rows={3}
            maxLength={600}
            placeholder="Describe verified road or advisory status in plain language."
            value={draft.summary}
            onChange={(e) => setDraft((prev) => ({ ...prev, summary: e.target.value }))}
          />
        </div>

        <div className="lat-field">
          <label htmlFor="lat-pub-uncertainty">Uncertainty / Reopening Condition (optional)</label>
          <input
            id="lat-pub-uncertainty"
            type="text"
            maxLength={320}
            placeholder="e.g. No reopening timeline confirmed pending engineering review."
            value={draft.uncertaintyNote}
            onChange={(e) => setDraft((prev) => ({ ...prev, uncertaintyNote: e.target.value }))}
          />
        </div>

        {errors.length > 0 && (
          <div className="lat-callout lat-callout--danger" role="alert">
            <strong>Cannot publish notice:</strong>
            <ul className="lat-list">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {warnings.length > 0 && (
          <div className="lat-callout lat-callout--warning" role="status">
            <strong>Warnings:</strong>
            <ul className="lat-list">
              {warnings.map((warn) => (
                <li key={warn}>{warn}</li>
              ))}
            </ul>
          </div>
        )}

        {successText && (
          <p className="lat-callout lat-callout--ok" role="status" aria-live="polite">
            {successText}
          </p>
        )}

        <div className="lat-actions">
          <button type="submit" className="lat-btn lat-btn--primary">
            Publish Time-Bounded Local Notice
          </button>
        </div>
      </form>
    </section>
  );
}

export function ResidentFlagsPanel({
  localFlags,
  onAddFlag,
  onRemoveFlag,
  consentToStore,
  onToggleConsent,
  onClearLocalData,
  storageNotice,
}) {
  const [draft, setDraft] = useState({
    flagCategory: FLAG_CATEGORIES[0].value,
    state: DISTRICT_OPTIONS[0].state,
    district: DISTRICT_OPTIONS[0].district,
    corridorOrTopic: '',
    conflictingNoticeRef: '',
    description: '',
    sourceReferenceUrl: '',
  });
  const [errors, setErrors] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');

  const districtChoices = useMemo(() => {
    const matches = DISTRICT_OPTIONS.filter((opt) => opt.state === draft.state);
    return matches.length > 0 ? matches : DISTRICT_OPTIONS;
  }, [draft.state]);

  function handleSubmit(event) {
    event.preventDefault();
    const res = onAddFlag(draft);
    if (!res.ok) {
      setErrors(res.errors);
      setWarnings(res.warnings || []);
      setStatusMessage('');
      return;
    }
    setErrors([]);
    setWarnings(res.warnings || []);
    setStatusMessage(
      res.flag.hadSensitiveDataRedacted
        ? `Flag saved locally with sensitive values redacted (${res.flag.redactedKinds.join(', ')}). Official notice status was NOT changed.`
        : 'Flag saved locally for reference only. Official notice status was NOT changed and nothing was submitted to a government server.',
    );
    setDraft((prev) => ({
      ...prev,
      corridorOrTopic: '',
      conflictingNoticeRef: '',
      description: '',
      sourceReferenceUrl: '',
    }));
  }

  return (
    <div className="lat-stack">
      <section className="lat-card" aria-labelledby="lat-flag-heading">
        <h2 id="lat-flag-heading" className="lat-h2">
          Flag Missing or Contradictory Information
        </h2>
        <div className="lat-callout lat-callout--info" role="note">
          <strong>Data minimization &amp; separation:</strong> Do not enter names, phones, emails,
          Aadhaar/PAN, vehicle plates, GPS coordinates, victim details, or unverified detour
          suggestions. Flags are kept strictly separate from official notices and never alter road
          status automatically.
        </div>

        <form className="lat-form" onSubmit={handleSubmit} noValidate>
          <div className="lat-grid-3">
            <div className="lat-field">
              <label htmlFor="lat-flag-cat">Issue Type *</label>
              <select
                id="lat-flag-cat"
                value={draft.flagCategory}
                onChange={(e) => setDraft((prev) => ({ ...prev, flagCategory: e.target.value }))}
              >
                {FLAG_CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="lat-field">
              <label htmlFor="lat-flag-state">State *</label>
              <select
                id="lat-flag-state"
                value={draft.state}
                onChange={(e) => {
                  const nextState = e.target.value;
                  const firstDist =
                    DISTRICT_OPTIONS.find((opt) => opt.state === nextState)?.district || '';
                  setDraft((prev) => ({ ...prev, state: nextState, district: firstDist }));
                }}
              >
                {[...new Set(DISTRICT_OPTIONS.map((opt) => opt.state))].map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="lat-field">
              <label htmlFor="lat-flag-district">District *</label>
              <select
                id="lat-flag-district"
                value={draft.district}
                onChange={(e) => setDraft((prev) => ({ ...prev, district: e.target.value }))}
              >
                {districtChoices.map((opt) => (
                  <option key={opt.district} value={opt.district}>
                    {opt.district}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="lat-grid-2">
            <div className="lat-field">
              <label htmlFor="lat-flag-corridor">Affected Road / Topic *</label>
              <input
                id="lat-flag-corridor"
                type="text"
                placeholder="e.g. Sample River Crossing Approach Km 11-13"
                value={draft.corridorOrTopic}
                onChange={(e) => setDraft((prev) => ({ ...prev, corridorOrTopic: e.target.value }))}
              />
            </div>
            <div className="lat-field">
              <label htmlFor="lat-flag-ref">Notice Code (optional)</label>
              <input
                id="lat-flag-ref"
                type="text"
                maxLength={80}
                placeholder="e.g. DEMO-CLS-SK-MNG-010A"
                value={draft.conflictingNoticeRef}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, conflictingNoticeRef: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="lat-field">
            <label htmlFor="lat-flag-desc">What is missing or contradictory? *</label>
            <textarea
              id="lat-flag-desc"
              rows={3}
              maxLength={600}
              placeholder="State which public notice looks outdated, missing, or inconsistent. Avoid personal details or detour suggestions."
              value={draft.description}
              onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value }))}
            />
          </div>

          <div className="lat-field">
            <label htmlFor="lat-flag-url">Public Reference Link (optional http/https)</label>
            <input
              id="lat-flag-url"
              type="url"
              placeholder="https://mangan.nic.in/"
              value={draft.sourceReferenceUrl}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, sourceReferenceUrl: e.target.value }))
              }
            />
          </div>

          {errors.length > 0 && (
            <div className="lat-callout lat-callout--danger" role="alert">
              <strong>Flag could not be saved:</strong>
              <ul className="lat-list">
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {warnings.length > 0 && (
            <div className="lat-callout lat-callout--warning" role="status">
              <strong>Privacy / duplicate notice:</strong>
              <ul className="lat-list">
                {warnings.map((warn) => (
                  <li key={warn}>{warn}</li>
                ))}
              </ul>
            </div>
          )}

          {statusMessage && (
            <p className="lat-callout lat-callout--ok" role="status" aria-live="polite">
              {statusMessage}
            </p>
          )}

          <button type="submit" className="lat-btn lat-btn--primary">
            Save Unverified Local Flag
          </button>
        </form>
      </section>

      <section className="lat-card" aria-labelledby="lat-storage-heading">
        <div className="lat-row-between">
          <h2 id="lat-storage-heading" className="lat-h2">
            Local Unverified Flags ({localFlags.length})
          </h2>
          <button type="button" className="lat-btn lat-btn--ghost" onClick={onClearLocalData}>
            Clear All Local Data
          </button>
        </div>

        <label className="lat-check-label">
          <input
            type="checkbox"
            checked={consentToStore}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>
            Save non-sensitive filters, low-bandwidth mode, and redacted local notes in this
            browser (off by default — memory only).
          </span>
        </label>
        {storageNotice && <p className="lat-muted">{storageNotice}</p>}

        {localFlags.length === 0 ? (
          <p className="lat-muted">No local flags recorded in this session.</p>
        ) : (
          <ul className="lat-stack lat-plain-list">
            {localFlags.map((flag) => {
              const refHref = safeHttpUrl(flag.sourceReferenceUrl);
              return (
                <li key={flag.id} className="lat-subcard">
                  <div className="lat-row-between">
                    <div className="lat-badges">
                      <span className="lat-badge lat-badge--warn">Unverified local flag</span>
                      <span className="lat-chip">
                        {flag.district}, {flag.state}
                      </span>
                      <span className="lat-chip lat-chip--outline">
                        {FLAG_CATEGORIES.find((c) => c.value === flag.flagCategory)?.label ||
                          flag.flagCategory}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="lat-btn lat-btn--ghost"
                      onClick={() => onRemoveFlag(flag.id)}
                      aria-label={`Remove local flag for ${flag.corridorOrTopic}`}
                    >
                      Remove
                    </button>
                  </div>
                  <h3 className="lat-h3">{flag.corridorOrTopic}</h3>
                  <p>{flag.description}</p>
                  <p className="lat-meta">
                    Logged {formatIstTimestamp(flag.createdAt)}
                    {flag.conflictingNoticeRef ? ` · Ref: ${flag.conflictingNoticeRef}` : ''}
                    {' · '}Does NOT alter official notice status.
                  </p>
                  {refHref && (
                    <a
                      href={refHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="lat-btn lat-btn--ghost"
                    >
                      Reference link ({new URL(refHref).hostname})
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

export function SourcesAndOwnershipPanel({
  asOfDate,
  txtExport,
  csvExport,
  jsonExport,
}) {
  return (
    <div className="lat-stack">
      <section className="lat-card" aria-labelledby="lat-export-heading">
        <h2 id="lat-export-heading" className="lat-h2">
          Low-Bandwidth Offline Alert Summaries
        </h2>
        <p className="lat-muted">
          Download compact, privacy-safe snapshots containing timestamps, uncertainty notes, and
          official links. Personal resident flags are excluded from public exports.
        </p>
        <div className="lat-actions">
          <button
            type="button"
            className="lat-btn lat-btn--primary"
            onClick={() =>
              triggerDownload(
                'landslide-advisory-summary.txt',
                txtExport,
                'text/plain;charset=utf-8',
              )
            }
          >
            Download Plain-Text Summary (.txt)
          </button>
          <button
            type="button"
            className="lat-btn lat-btn--secondary"
            onClick={() =>
              triggerDownload(
                'landslide-advisories-closures.csv',
                csvExport,
                'text/csv;charset=utf-8',
              )
            }
          >
            Download Spreadsheet (.csv)
          </button>
          <button
            type="button"
            className="lat-btn lat-btn--ghost"
            onClick={() =>
              triggerDownload(
                'landslide-advisories-closures.json',
                jsonExport,
                'application/json;charset=utf-8',
              )
            }
          >
            Download JSON Snapshot (.json)
          </button>
          <button
            type="button"
            className="lat-btn lat-btn--ghost"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            Print Summary
          </button>
        </div>
      </section>

      <section className="lat-card" aria-labelledby="lat-ownership-heading">
        <h2 id="lat-ownership-heading" className="lat-h2">
          Source Ownership, Update Process &amp; Limitations
        </h2>
        <p className="lat-meta">
          <strong>Maintainer:</strong> {SOURCE_OWNERSHIP_METADATA.owner}
        </p>
        <p className="lat-meta">
          <strong>Authority status:</strong> {SOURCE_OWNERSHIP_METADATA.authorityStatus}
        </p>

        <h3 className="lat-h3">Verification Cadence</h3>
        <ul className="lat-list">
          {SOURCE_OWNERSHIP_METADATA.verificationCadence.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        <h3 className="lat-h3">Maintainer Update Process</h3>
        <ol className="lat-list">
          {SOURCE_OWNERSHIP_METADATA.updateProcess.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>

        <h3 className="lat-h3">Key Limitations</h3>
        <ul className="lat-list">
          {SOURCE_OWNERSHIP_METADATA.limitations.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </section>

      <section className="lat-card" aria-labelledby="lat-sources-heading">
        <h2 id="lat-sources-heading" className="lat-h2">
          Official Sources Directory
        </h2>
        <div className="lat-grid-2">
          {OFFICIAL_SOURCES.map((src) => {
            const freshness = evaluateDateFreshness(src, asOfDate, 'reference_days');
            const href = safeOfficialUrl(src.sourceUrl);
            return (
              <article key={src.id} className="lat-subcard">
                <div className="lat-badges">
                  <span className="lat-chip">{src.jurisdiction}</span>
                  <span className="lat-chip lat-chip--outline">
                    {src.district ? `${src.district}, ${src.state}` : src.state}
                  </span>
                  <span className={getFreshnessBadgeClass(freshness.state)}>
                    {freshness.label}
                  </span>
                </div>
                <h3 className="lat-h3">{src.title}</h3>
                <p className="lat-meta">
                  <strong>Authority:</strong> {src.issuingAuthority}
                </p>
                <p>{src.purpose}</p>
                <p className="lat-meta">
                  <strong>Last verified:</strong> {src.lastVerifiedDate || 'Unavailable'}
                </p>
                {href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="lat-btn lat-btn--ghost"
                  >
                    Open {new URL(href).hostname}
                  </a>
                ) : (
                  <p className="lat-muted">Source URL unconfirmed — marked unavailable.</p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="lat-card" aria-labelledby="lat-glossary-heading">
        <h2 id="lat-glossary-heading" className="lat-h2">
          Plain-Language Guide
        </h2>
        <dl className="lat-glossary">
          {PLAIN_LANGUAGE_GLOSSARY.map((entry) => (
            <div key={entry.term} className="lat-glossary__item">
              <dt>{entry.term}</dt>
              <dd>{entry.meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
