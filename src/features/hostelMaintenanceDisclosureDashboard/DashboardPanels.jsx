/**
 * @file DashboardPanels.jsx
 * @description Accessible, modular tab panels for the Public Government Hostel
 * Maintenance, Occupancy & Essential Service Disclosure Dashboard (#5618).
 */

import { useMemo, useState } from 'react';
import {
  buildSearchableTimeline,
  buildVersionSeriesOptions,
} from './dashboardEngine.js';
import { SAMPLE_INGESTION_BATCHES } from './dataset.js';
import { detectRecordHealth, diffRecordVersions } from './ingestion.js';
import {
  ALLOWED_EDITORIAL_TRANSITIONS,
  EDITORIAL_ROLE_LABELS,
  EDITORIAL_ROLES,
  RETENTION_POLICY,
  REVIEW_REASON_LABELS,
  REVIEW_STATUS_LABELS,
  canPerformEditorialAction,
  redactSensitiveText,
} from './privacy.js';
import {
  CAPACITY_MODE_LABELS,
  DATA_LAYERS,
  DOCUMENT_TYPE_LABELS,
  ESSENTIAL_SERVICE_KEYS,
  ESSENTIAL_SERVICE_LABELS,
  OUT_OF_SCOPE_DISCLAIMER,
  RECORD_STATE_META,
  RECORD_STATES,
  SERVICE_STATE_LABELS,
} from './schemas.js';

function StateBadge({ state }) {
  const meta = RECORD_STATE_META[state] || RECORD_STATE_META[RECORD_STATES.UNAVAILABLE];
  return (
    <span className={`hmd-badge hmd-badge--${meta.tone}`}>
      <span aria-hidden="true">{meta.symbol}</span> {meta.shortLabel}
    </span>
  );
}

function ServiceChipTone(state) {
  if (state === 'operational') return 'ok';
  if (state === 'degraded' || state === 'under_maintenance') return 'warn';
  if (state === 'conflicting') return 'conflict';
  return 'unavailable';
}

export function OverviewPanel({
  filteredProfiles,
  filters,
  onFilterChange,
  onResetFilters,
  stateOptions,
  districtOptions,
  authorities,
  userObservations,
}) {
  return (
    <section aria-labelledby="hmd-overview-heading">
      <h2 id="hmd-overview-heading" className="hmd-sr-only">
        Hostel Profiles and Disclosure Filters
      </h2>

      <div className="hmd-filters" role="search" aria-label="Filter hostel disclosures">
        <div className="hmd-field">
          <label htmlFor="hmd-search">Search hostels, notices, or desks</label>
          <input
            id="hmd-search"
            className="hmd-input"
            type="search"
            value={filters.search}
            placeholder="e.g., Lucknow, generator, plumbing..."
            onChange={(e) => onFilterChange('search', e.target.value)}
          />
        </div>

        <div className="hmd-field">
          <label htmlFor="hmd-state">State / UT</label>
          <select
            id="hmd-state"
            className="hmd-select"
            value={filters.stateCode}
            onChange={(e) => {
              onFilterChange('stateCode', e.target.value);
              onFilterChange('district', 'all');
            }}
          >
            <option value="all">All states</option>
            {stateOptions.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </div>

        <div className="hmd-field">
          <label htmlFor="hmd-district">District</label>
          <select
            id="hmd-district"
            className="hmd-select"
            value={filters.district}
            onChange={(e) => onFilterChange('district', e.target.value)}
          >
            <option value="all">All districts</option>
            {districtOptions.map((dist) => (
              <option key={dist} value={dist}>
                {dist}
              </option>
            ))}
          </select>
        </div>

        <div className="hmd-field">
          <label htmlFor="hmd-authority">Authority</label>
          <select
            id="hmd-authority"
            className="hmd-select"
            value={filters.authorityId}
            onChange={(e) => onFilterChange('authorityId', e.target.value)}
          >
            <option value="all">All authorities</option>
            {authorities.map((auth) => (
              <option key={auth.id} value={auth.id}>
                {auth.name}
              </option>
            ))}
          </select>
        </div>

        <div className="hmd-field">
          <label htmlFor="hmd-record-state">Disclosure State</label>
          <select
            id="hmd-record-state"
            className="hmd-select"
            value={filters.recordState}
            onChange={(e) => onFilterChange('recordState', e.target.value)}
          >
            <option value="all">All states</option>
            {Object.values(RECORD_STATES).map((st) => (
              <option key={st} value={st}>
                {RECORD_STATE_META[st].label}
              </option>
            ))}
          </select>
        </div>

        <div className="hmd-field">
          <label htmlFor="hmd-capacity-mode">Capacity Disclosure Mode</label>
          <select
            id="hmd-capacity-mode"
            className="hmd-select"
            value={filters.capacityMode}
            onChange={(e) => onFilterChange('capacityMode', e.target.value)}
          >
            <option value="all">All modes</option>
            {Object.entries(CAPACITY_MODE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="hmd-field" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="hmd-btn" onClick={onResetFilters}>
            Reset Filters
          </button>
        </div>
      </div>

      <p className="hmd-muted">
        Showing <strong>{filteredProfiles.length}</strong> authority-indexed hostel profile(s).
        {userObservations.length > 0 && (
          <>
            {' '}
            <strong>{userObservations.length}</strong> user-submitted observation(s) remain strictly
            isolated in the Observations &amp; Editorial Review tab.
          </>
        )}
      </p>

      {filteredProfiles.length === 0 ? (
        <div className="hmd-panel">
          <h3>No matching hostel disclosures</h3>
          <p className="hmd-muted">Try clearing one or more jurisdiction or state filters.</p>
        </div>
      ) : (
        <div className="hmd-cards">
          {filteredProfiles.map((profile) => {
            const { facility, authority, jurisdiction, capacityDisplay } = profile;
            const stateMeta = RECORD_STATE_META[profile.recordState];
            const cardTone =
              profile.recordState === RECORD_STATES.CONFLICTING
                ? 'conflict'
                : profile.recordState === RECORD_STATES.STALE
                  ? 'stale'
                  : profile.recordState === RECORD_STATES.UNAVAILABLE ||
                      profile.recordState === RECORD_STATES.MISSING_PROVENANCE
                    ? 'unavailable'
                    : 'ok';

            return (
              <article
                key={facility.id}
                className={`hmd-facility-card hmd-facility-card--${cardTone}`}
              >
                <div className="hmd-facility-head">
                  <div>
                    <div className="hmd-badge-row">
                      <span className="hmd-badge hmd-badge--info">
                        Official Record · {facility.facilityCode}
                      </span>
                      <StateBadge state={profile.recordState} />
                      <span
                        className={`hmd-badge ${capacityDisplay.isLive ? 'hmd-badge--ok' : 'hmd-badge--unavailable'}`}
                      >
                        {capacityDisplay.liveBadgeText}
                      </span>
                    </div>
                    <h3>{facility.name}</h3>
                    <p className="hmd-muted" style={{ margin: 0 }}>
                      {facility.programmeName} · {jurisdiction?.label} ·{' '}
                      {authority?.name || 'Unknown authority'}
                    </p>
                  </div>
                </div>

                <p style={{ margin: '0.4rem 0' }}>{facility.summary}</p>

                {profile.recordState !== RECORD_STATES.PUBLISHED && (
                  <p className="hmd-muted" style={{ margin: '0.35rem 0' }}>
                    <strong>{stateMeta.label}:</strong> {profile.healthReasons.join(' ')}
                  </p>
                )}

                <div className="hmd-capacity-box">
                  <strong>{capacityDisplay.modeLabel}:</strong> {capacityDisplay.headline}
                  <div className="hmd-muted">{capacityDisplay.detail}</div>
                </div>

                {profile.conflicts.length > 0 && (
                  <div className="hmd-conflict-box" role="alert">
                    <strong>
                      ⇄ Conflicting Official Disclosures Detected ({profile.conflicts.length}) —
                      Displayed Side-by-Side (No Automated Winner)
                    </strong>
                    {profile.conflicts.map((conflict) => (
                      <div key={conflict.id} className="hmd-conflict-grid">
                        {[conflict.recordA, conflict.recordB].map((side) => (
                          <div key={side.id} className="hmd-conflict-side">
                            <strong>{side.title}</strong>
                            <div className="hmd-muted">
                              Value:{' '}
                              {side.category === 'occupancy'
                                ? `${side.sanctionedCapacity ?? '—'} beds`
                                : side.statusValue}
                            </div>
                            <div className="hmd-muted">
                              Ref: {side.provenance?.referenceNumber} · v
                              {side.provenance?.documentVersion} · Verified{' '}
                              {side.provenance?.lastVerifiedDate}
                            </div>
                            {side.provenance?.sourceUrl && (
                              <a
                                href={side.provenance.sourceUrl}
                                className="hmd-link"
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Official Source
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}

                <div className="hmd-subgrid">
                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.92rem' }}>
                      Maintenance &amp; Inspections ({profile.maintenanceItems.length + profile.inspectionItems.length})
                    </h4>
                    <ul className="hmd-mini-list">
                      {[...profile.maintenanceItems, ...profile.inspectionItems].length === 0 ? (
                        <li className="hmd-muted">No current maintenance/inspection record disclosed.</li>
                      ) : (
                        [...profile.maintenanceItems, ...profile.inspectionItems].map((item) => (
                          <li key={item.id}>
                            <strong>{item.title}</strong>
                            <div className="hmd-muted">
                              Status: {item.statusValue} · Period:{' '}
                              {item.effectivePeriod?.effectiveFrom || '—'} to{' '}
                              {item.effectivePeriod?.effectiveTo || 'Open'}
                            </div>
                            <div className="hmd-muted">
                              Ref: {item.provenance?.referenceNumber} · Verified{' '}
                              {item.provenance?.lastVerifiedDate}{' '}
                              {item.provenance?.sourceUrl && (
                                <a
                                  href={item.provenance.sourceUrl}
                                  className="hmd-link"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  (Source)
                                </a>
                              )}
                            </div>
                          </li>
                        ))
                      )}
                    </ul>
                  </div>

                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.92rem' }}>
                      Essential Service Disclosures
                    </h4>
                    <ul className="hmd-mini-list">
                      {profile.essentialServices.map((svc) => (
                        <li
                          key={svc.serviceKey}
                          style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}
                        >
                          <span>{svc.label}</span>
                          <span className={`hmd-badge hmd-badge--${ServiceChipTone(svc.state)}`}>
                            {svc.state === 'conflicting'
                              ? '⇄ Conflicting'
                              : SERVICE_STATE_LABELS[svc.state] || svc.state}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.92rem' }}>
                      Institutional Grievance Contacts
                    </h4>
                    <ul className="hmd-mini-list">
                      {profile.grievanceContacts.map((desk) => (
                        <li key={desk.deskName}>
                          <strong>{desk.deskName}</strong>
                          <div className="hmd-muted">{desk.role}</div>
                          {desk.phone && <div className="hmd-muted">Helpline: {desk.phone}</div>}
                          {desk.email && <div className="hmd-muted">Office Email: {desk.email}</div>}
                          <div className="hmd-muted">
                            {desk.officeHours} · Verified {desk.lastVerifiedDate}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="hmd-meta-line">
                  <span>
                    <strong>Derived Indicator:</strong>{' '}
                    {profile.derived.disclosureCompletenessPct !== null
                      ? `${profile.derived.disclosureCompletenessPct}% section completeness (not official rating)`
                      : profile.derived.advisorySuppressedReason}
                  </span>
                  <span>
                    Source: {facility.provenance?.sourceName} · v{facility.provenance?.documentVersion}
                  </span>
                  <span>Ref: {facility.provenance?.referenceNumber}</span>
                  <span>Retrieved: {facility.provenance?.retrievedAt}</span>
                  <span>Review Date: {facility.provenance?.lastVerifiedDate}</span>
                  {facility.provenance?.sourceUrl && (
                    <a
                      href={facility.provenance.sourceUrl}
                      className="hmd-link"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Official Portal
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function ComparisonPanel({ profiles }) {
  const [selectedIds, setSelectedIds] = useState(() => profiles.map((p) => p.facility.id));

  const compared = useMemo(
    () => profiles.filter((p) => selectedIds.includes(p.facility.id)),
    [profiles, selectedIds],
  );

  function toggleId(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  return (
    <section aria-labelledby="hmd-compare-heading" className="hmd-panel">
      <h2 id="hmd-compare-heading">Side-by-Side Facility Comparison</h2>
      <p className="hmd-muted">
        Select hostels to compare disclosure states, occupancy policy mode (never labeled live
        without an authority-published feed), essential services, maintenance records, and review
        dates.
      </p>

      <div className="hmd-checkbox-row" role="group" aria-label="Select hostels to compare">
        {profiles.map((p) => (
          <label key={p.facility.id} className="hmd-checkbox-label">
            <input
              type="checkbox"
              checked={selectedIds.includes(p.facility.id)}
              onChange={() => toggleId(p.facility.id)}
            />
            {p.facility.name}
          </label>
        ))}
      </div>

      {compared.length === 0 ? (
        <p className="hmd-muted">Select at least one hostel above to populate the comparison table.</p>
      ) : (
        <div className="hmd-table-wrap">
          <table className="hmd-table">
            <caption>
              Government hostel disclosure comparison ({compared.length} facility/facilities)
            </caption>
            <thead>
              <tr>
                <th scope="col">Disclosure Dimension</th>
                {compared.map((p) => (
                  <th key={p.facility.id} scope="col">
                    {p.facility.name}
                    <div className="hmd-muted" style={{ fontWeight: 400 }}>
                      {p.jurisdiction?.label}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Record State</th>
                {compared.map((p) => (
                  <td key={p.facility.id}>
                    <StateBadge state={p.recordState} />
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Occupancy / Capacity Disclosure</th>
                {compared.map((p) => (
                  <td key={p.facility.id}>
                    <strong>{p.capacityDisplay.liveBadgeText}</strong>
                    <div className="hmd-muted">{p.capacityDisplay.headline}</div>
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Maintenance &amp; Inspection Count</th>
                {compared.map((p) => (
                  <td key={p.facility.id}>
                    {p.maintenanceItems.length} maintenance · {p.inspectionItems.length} inspection
                  </td>
                ))}
              </tr>
              {ESSENTIAL_SERVICE_KEYS.map((svcKey) => (
                <tr key={svcKey}>
                  <th scope="row">{ESSENTIAL_SERVICE_LABELS[svcKey]}</th>
                  {compared.map((p) => {
                    const svc = p.essentialServices.find((s) => s.serviceKey === svcKey);
                    return (
                      <td key={p.facility.id}>
                        <span className={`hmd-badge hmd-badge--${ServiceChipTone(svc?.state)}`}>
                          {svc?.state === 'conflicting'
                            ? '⇄ Conflicting'
                            : SERVICE_STATE_LABELS[svc?.state] || 'Not Disclosed'}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <th scope="row">Grievance Desks</th>
                {compared.map((p) => (
                  <td key={p.facility.id}>
                    {p.grievanceContacts.map((g) => g.deskName).join('; ')}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Version &amp; Review Date</th>
                {compared.map((p) => (
                  <td key={p.facility.id}>
                    v{p.facility.provenance?.documentVersion} ·{' '}
                    {p.facility.provenance?.lastVerifiedDate}
                    <div className="hmd-muted">
                      {p.facility.provenance?.referenceNumber}
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function TimelineAndVersionsPanel({ dataset, userObservations }) {
  const [search, setSearch] = useState('');
  const [facilityId, setFacilityId] = useState('all');
  const [layerFilter, setLayerFilter] = useState('all');
  const [includeObservations, setIncludeObservations] = useState(true);

  const seriesOptions = useMemo(() => buildVersionSeriesOptions(dataset), [dataset]);
  const [selectedSeriesId, setSelectedSeriesId] = useState(
    () => seriesOptions[0]?.logicalSeriesId || '',
  );
  const activeSeries =
    seriesOptions.find((s) => s.logicalSeriesId === selectedSeriesId) || seriesOptions[0] || null;

  const [olderId, setOlderId] = useState('');
  const [newerId, setNewerId] = useState('');

  const resolvedOlder =
    activeSeries?.versions.find((v) => v.id === olderId) || activeSeries?.versions[0] || null;
  const resolvedNewer =
    activeSeries?.versions.find((v) => v.id === newerId) ||
    activeSeries?.versions[activeSeries.versions.length - 1] ||
    null;

  const diff = useMemo(
    () => diffRecordVersions(resolvedOlder, resolvedNewer),
    [resolvedOlder, resolvedNewer],
  );

  const timelineEvents = useMemo(
    () =>
      buildSearchableTimeline(dataset, {
        facilityId,
        search,
        layerFilter,
        includeUserObservations: includeObservations,
        userObservations,
      }),
    [dataset, facilityId, search, layerFilter, includeObservations, userObservations],
  );

  return (
    <section aria-labelledby="hmd-timeline-heading">
      <div className="hmd-panel">
        <h2 id="hmd-timeline-heading">Document Version Comparison</h2>
        <p className="hmd-muted">
          Compare archived and active semver revisions field-by-field with effective periods and
          SHA-256 content hashes.
        </p>

        {!activeSeries ? (
          <p className="hmd-muted">No multi-version document series available yet.</p>
        ) : (
          <>
            <div className="hmd-filters" style={{ marginBottom: '0.85rem' }}>
              <div className="hmd-field">
                <label htmlFor="hmd-series-select">Document Series</label>
                <select
                  id="hmd-series-select"
                  className="hmd-select"
                  value={activeSeries.logicalSeriesId}
                  onChange={(e) => {
                    setSelectedSeriesId(e.target.value);
                    setOlderId('');
                    setNewerId('');
                  }}
                >
                  {seriesOptions.map((s) => (
                    <option key={s.logicalSeriesId} value={s.logicalSeriesId}>
                      {s.title} ({s.versions.length} versions)
                    </option>
                  ))}
                </select>
              </div>
              <div className="hmd-field">
                <label htmlFor="hmd-older-version">Older Version</label>
                <select
                  id="hmd-older-version"
                  className="hmd-select"
                  value={resolvedOlder?.id || ''}
                  onChange={(e) => setOlderId(e.target.value)}
                >
                  {activeSeries.versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.provenance?.documentVersion} ({v.effectivePeriod?.effectiveFrom})
                    </option>
                  ))}
                </select>
              </div>
              <div className="hmd-field">
                <label htmlFor="hmd-newer-version">Newer Version</label>
                <select
                  id="hmd-newer-version"
                  className="hmd-select"
                  value={resolvedNewer?.id || ''}
                  onChange={(e) => setNewerId(e.target.value)}
                >
                  {activeSeries.versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.provenance?.documentVersion} ({v.effectivePeriod?.effectiveFrom})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <p className="hmd-muted">{diff.summary}</p>
            {diff.changes.length > 0 && (
              <div className="hmd-table-wrap">
                <table className="hmd-table">
                  <caption>
                    Field-level diff: v{diff.olderVersion} → v{diff.newerVersion}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Field</th>
                      <th scope="col">Change</th>
                      <th scope="col">v{diff.olderVersion}</th>
                      <th scope="col">v{diff.newerVersion}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diff.changes.map((ch) => (
                      <tr key={ch.field}>
                        <th scope="row">{ch.label}</th>
                        <td>
                          <span className="hmd-badge hmd-badge--info">{ch.changeType}</span>
                        </td>
                        <td className={ch.field === 'contentHash' ? 'hmd-mono' : ''}>
                          {ch.before}
                        </td>
                        <td className={ch.field === 'contentHash' ? 'hmd-mono' : ''}>
                          {ch.after}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      <div className="hmd-panel">
        <h2>Searchable Disclosure Timeline</h2>
        <div className="hmd-filters">
          <div className="hmd-field">
            <label htmlFor="hmd-tl-search">Search timeline</label>
            <input
              id="hmd-tl-search"
              className="hmd-input"
              type="search"
              value={search}
              placeholder="Notice ref, version, maintenance..."
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="hmd-field">
            <label htmlFor="hmd-tl-facility">Hostel</label>
            <select
              id="hmd-tl-facility"
              className="hmd-select"
              value={facilityId}
              onChange={(e) => setFacilityId(e.target.value)}
            >
              <option value="all">All hostels</option>
              {dataset.facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <div className="hmd-field">
            <label htmlFor="hmd-tl-layer">Data Layer</label>
            <select
              id="hmd-tl-layer"
              className="hmd-select"
              value={layerFilter}
              onChange={(e) => setLayerFilter(e.target.value)}
            >
              <option value="all">All layers</option>
              <option value={DATA_LAYERS.OFFICIAL}>Official Records Only</option>
              <option value={DATA_LAYERS.USER_OBSERVATION}>User Observations Only</option>
            </select>
          </div>
          <label className="hmd-checkbox-label" style={{ alignSelf: 'end' }}>
            <input
              type="checkbox"
              checked={includeObservations}
              onChange={(e) => setIncludeObservations(e.target.checked)}
            />
            Show user observations (separated)
          </label>
        </div>

        <ol className="hmd-timeline">
          {timelineEvents.map((ev) => (
            <li
              key={ev.id}
              className={`hmd-timeline-item ${ev.layer === DATA_LAYERS.USER_OBSERVATION ? 'hmd-timeline-item--user' : ev.isArchived ? 'hmd-timeline-item--archived' : ''}`}
            >
              <div className="hmd-badge-row">
                <span
                  className={`hmd-badge ${ev.layer === DATA_LAYERS.USER_OBSERVATION ? 'hmd-badge--user' : 'hmd-badge--info'}`}
                >
                  {ev.layer === DATA_LAYERS.USER_OBSERVATION
                    ? 'User Observation · Unverified'
                    : ev.isArchived
                      ? 'Official · Archived Revision'
                      : 'Official Record'}
                </span>
                <span className="hmd-badge hmd-badge--unavailable">
                  {DOCUMENT_TYPE_LABELS[ev.eventKind] || ev.eventKind}
                </span>
                <span className="hmd-muted">{ev.date}</span>
                {ev.version && <span className="hmd-muted">v{ev.version}</span>}
              </div>
              <h3 style={{ margin: '0.35rem 0 0.2rem' }}>{ev.title}</h3>
              <p className="hmd-muted" style={{ margin: 0 }}>
                {ev.facilityName} · {ev.jurisdictionLabel}
              </p>
              <p style={{ margin: '0.35rem 0' }}>{ev.summary}</p>
              <div className="hmd-meta-line">
                <span>Ref: {ev.referenceNumber}</span>
                {ev.effectivePeriod && (
                  <span>
                    Effective: {ev.effectivePeriod.effectiveFrom} to{' '}
                    {ev.effectivePeriod.effectiveTo || 'Open'}
                  </span>
                )}
                {ev.retrievedAt && <span>Retrieved: {ev.retrievedAt}</span>}
                {ev.lastVerifiedDate && <span>Review Date: {ev.lastVerifiedDate}</span>}
                {ev.sourceUrl && (
                  <a
                    href={ev.sourceUrl}
                    className="hmd-link"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Official Source
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function SourceHealthAndIngestionPanel({
  dataset,
  referenceDate,
  indexes,
  lastIngestionReport,
  onRunIngestion,
}) {
  return (
    <section aria-labelledby="hmd-health-heading">
      <div className="hmd-panel">
        <h2 id="hmd-health-heading">Document Source Health &amp; Freshness Audit</h2>
        <p className="hmd-muted">
          Reference date: <strong>{referenceDate}</strong>. Freshness rules: Current (≤60 days),
          Review Due Soon (61–90 days), Stale (&gt;90 days or expired effective period), Unavailable,
          Conflicting, or Missing Provenance.
        </p>

        <div className="hmd-table-wrap">
          <table className="hmd-table">
            <caption>Source health of all authority documents</caption>
            <thead>
              <tr>
                <th scope="col">Document &amp; Ref</th>
                <th scope="col">Version</th>
                <th scope="col">Effective Period</th>
                <th scope="col">Retrieved / Review</th>
                <th scope="col">Health State</th>
                <th scope="col">SHA-256 Checksum</th>
              </tr>
            </thead>
            <tbody>
              {dataset.documents.map((doc) => {
                const health = detectRecordHealth(doc, { referenceDate, indexes });
                return (
                  <tr key={doc.id}>
                    <td>
                      <strong>{doc.title}</strong>
                      <div className="hmd-muted">{doc.provenance?.referenceNumber}</div>
                      {doc.provenance?.sourceUrl && (
                        <a
                          href={doc.provenance.sourceUrl}
                          className="hmd-link"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {doc.provenance.sourceUrl}
                        </a>
                      )}
                    </td>
                    <td>
                      v{doc.provenance?.documentVersion}
                      {doc.archivedHistory?.length > 0 && (
                        <div className="hmd-muted">
                          {doc.archivedHistory.length} archived
                        </div>
                      )}
                    </td>
                    <td>
                      {doc.effectivePeriod?.effectiveFrom} to{' '}
                      {doc.effectivePeriod?.effectiveTo || 'Open'}
                    </td>
                    <td>
                      <div>Ret: {doc.provenance?.retrievedAt?.slice(0, 10)}</div>
                      <div className="hmd-muted">Rev: {doc.provenance?.lastVerifiedDate}</div>
                    </td>
                    <td>
                      <StateBadge state={health.state} />
                      <div className="hmd-muted">{health.reasons[0]}</div>
                    </td>
                    <td className="hmd-mono">
                      {doc.provenance?.contentHash
                        ? `${doc.provenance.contentHash.slice(0, 22)}…`
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="hmd-panel">
        <h2>Source Ingestion Sandbox (Validation, Deduplication &amp; Archival)</h2>
        <p className="hmd-muted">
          Test deterministic ingestion rules locally without altering repository seed files. Run
          dry-run preview or commit valid higher-semver updates into your browser overlay.
        </p>

        <div className="hmd-subgrid">
          {SAMPLE_INGESTION_BATCHES.map((batch) => (
            <div key={batch.id} className="hmd-layer-card">
              <strong>{batch.label}</strong>
              <p className="hmd-muted" style={{ margin: '0.3rem 0 0.65rem' }}>
                {batch.description}
              </p>
              <div className="hmd-toolbar" style={{ margin: 0 }}>
                <button
                  type="button"
                  className="hmd-btn"
                  onClick={() => onRunIngestion(batch, true)}
                >
                  Dry Run
                </button>
                <button
                  type="button"
                  className="hmd-btn hmd-btn--primary"
                  onClick={() => onRunIngestion(batch, false)}
                >
                  Run &amp; Apply
                </button>
              </div>
            </div>
          ))}
        </div>

        {lastIngestionReport && (
          <div className="hmd-preview-box" role="status">
            <strong>
              Last Batch Result ({lastIngestionReport.dryRun ? 'Dry Run' : 'Applied to Local Overlay'}):
            </strong>{' '}
            {lastIngestionReport.batchLabel} — Inserted: {lastIngestionReport.summary.inserted},
            Updated: {lastIngestionReport.summary.updatedNewVersion}, Duplicate Skipped:{' '}
            {lastIngestionReport.summary.skippedDuplicate}, Validation Rejected:{' '}
            {lastIngestionReport.summary.rejectedValidation}, Collision Rejected:{' '}
            {lastIngestionReport.summary.rejectedCollision}, Regression Rejected:{' '}
            {lastIngestionReport.summary.rejectedRegression}, Conflicts:{' '}
            {lastIngestionReport.summary.conflictsDetected}
            <ul className="hmd-mini-list">
              {lastIngestionReport.decisions.map((d, idx) => (
                <li key={`${d.id}-${idx}`}>
                  <strong>{d.id}</strong> — <code>{d.outcome}</code>
                  {d.previousVersion && d.version ? ` (v${d.previousVersion} → v${d.version})` : ''}
                  {d.errors && d.errors.length > 0 && (
                    <div className="hmd-muted">{d.errors.join(' | ')}</div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

export function ObservationsAndReviewPanel({
  facilities,
  userObservations,
  reviewQueue,
  auditTrail,
  role,
  onRoleChange,
  onSubmitObservation,
  onReviewTransition,
}) {
  const [obsFacilityId, setObsFacilityId] = useState(facilities[0]?.id || '');
  const [obsCategory, setObsCategory] = useState('maintenance_gap');
  const [obsSummary, setObsSummary] = useState('');
  const [obsDate, setObsDate] = useState('2026-12-30');
  const [reviewNotes, setReviewNotes] = useState({});

  const liveRedaction = useMemo(() => redactSensitiveText(obsSummary), [obsSummary]);

  function handleSubmit(e) {
    e.preventDefault();
    if (!obsSummary.trim()) return;
    onSubmitObservation({
      facilityId: obsFacilityId,
      category: obsCategory,
      summary: obsSummary,
      observedDate: obsDate,
    });
    setObsSummary('');
  }

  return (
    <section aria-labelledby="hmd-review-heading">
      <div className="hmd-panel">
        <h2 id="hmd-review-heading">Submit Separated User Observation (Privacy-Safe)</h2>
        <p className="hmd-muted">
          User observations are stored strictly separately from authority-published records, carry{' '}
          <code>verifiedOfficial: false</code>, and never overwrite official disclosures. Avoid
          entering names, Aadhaar, PAN, phone numbers, emails, or room/roll identifiers — automatic
          redaction will mask detected identifiers and hold the item for human review.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="hmd-filters">
            <div className="hmd-field">
              <label htmlFor="hmd-obs-facility">Hostel Facility</label>
              <select
                id="hmd-obs-facility"
                className="hmd-select"
                value={obsFacilityId}
                onChange={(e) => setObsFacilityId(e.target.value)}
              >
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="hmd-field">
              <label htmlFor="hmd-obs-category">Observation Category</label>
              <select
                id="hmd-obs-category"
                className="hmd-select"
                value={obsCategory}
                onChange={(e) => setObsCategory(e.target.value)}
              >
                <option value="maintenance_gap">Maintenance Notice Gap</option>
                <option value="service_outage">Essential Service Disruption</option>
                <option value="stale_contact">Stale Grievance Contact</option>
                <option value="occupancy_discrepancy">Occupancy Notice Discrepancy</option>
                <option value="source_link_broken">Broken Official Source Link</option>
              </select>
            </div>
            <div className="hmd-field">
              <label htmlFor="hmd-obs-date">Observed Date</label>
              <input
                id="hmd-obs-date"
                className="hmd-input"
                type="date"
                value={obsDate}
                onChange={(e) => setObsDate(e.target.value)}
              />
            </div>
          </div>

          <div className="hmd-field" style={{ marginBottom: '0.75rem' }}>
            <label htmlFor="hmd-obs-summary">De-identified Observation Summary</label>
            <textarea
              id="hmd-obs-summary"
              className="hmd-textarea"
              value={obsSummary}
              placeholder="Describe the disclosure gap without personal identifiers (e.g., 'Published tank-cleaning date passed without updated circular on portal.')"
              onChange={(e) => setObsSummary(e.target.value)}
            />
          </div>

          {liveRedaction.wasRedacted && (
            <div className="hmd-feedback" role="alert">
              <strong>Automatic PII Redaction Preview:</strong> Sensitive pattern(s) detected (
              {liveRedaction.findings.map((f) => f.label).join(', ')}). Text queued will be masked as:{' '}
              <code>{liveRedaction.sanitized}</code>
            </div>
          )}

          <button type="submit" className="hmd-btn hmd-btn--primary" disabled={!obsSummary.trim()}>
            Queue Observation for Human Review
          </button>
        </form>

        {userObservations.length > 0 && (
          <div style={{ marginTop: '1rem' }}>
            <h3>Separated User Observations ({userObservations.length})</h3>
            <ul className="hmd-mini-list">
              {userObservations.map((obs) => (
                <li key={obs.id}>
                  <span className="hmd-badge hmd-badge--user">
                    User Observation · Unverified
                  </span>{' '}
                  <strong>{obs.category.replace(/_/g, ' ')}</strong> ({obs.observedDate})
                  {obs.wasRedacted && (
                    <span className="hmd-badge hmd-badge--warn" style={{ marginLeft: '0.4rem' }}>
                      Redacted
                    </span>
                  )}
                  <div style={{ marginTop: '0.25rem' }}>{obs.summary}</div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="hmd-panel">
        <div className="hmd-header-row">
          <div>
            <h2>Human Editorial Review Queue</h2>
            <p className="hmd-muted">
              Conflicts, sensitive/PII content, and legal ambiguity require explicit human review
              with a rationale note. No automated approval or legal decision is ever issued.
            </p>
          </div>
          <div className="hmd-field">
            <label htmlFor="hmd-role-select">Active Reviewer Role (Demo RBAC)</label>
            <select
              id="hmd-role-select"
              className="hmd-select"
              value={role}
              onChange={(e) => onRoleChange(e.target.value)}
            >
              {Object.values(EDITORIAL_ROLES).map((r) => (
                <option key={r} value={r}>
                  {EDITORIAL_ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <ul className="hmd-mini-list">
          {reviewQueue.map((item) => {
            const nextTargets = (ALLOWED_EDITORIAL_TRANSITIONS[item.status] || []).filter((st) =>
              canPerformEditorialAction(role, st),
            );
            const noteVal = reviewNotes[item.id] || '';
            return (
              <li key={item.id} style={{ padding: '0.8rem' }}>
                <div className="hmd-badge-row">
                  <span className="hmd-badge hmd-badge--info">
                    {REVIEW_REASON_LABELS[item.reason] || item.reason}
                  </span>
                  <span className="hmd-badge hmd-badge--warn">
                    {REVIEW_STATUS_LABELS[item.status] || item.status}
                  </span>
                </div>
                <h3 style={{ margin: '0.35rem 0 0.2rem' }}>{item.title}</h3>
                <p style={{ margin: '0 0 0.35rem' }}>{item.summary}</p>
                <div className="hmd-muted">
                  Latest note ({item.lastActorRole}): {item.decisionNote}
                </div>

                {nextTargets.length > 0 ? (
                  <div style={{ marginTop: '0.6rem' }}>
                    <label htmlFor={`hmd-note-${item.id}`} className="hmd-muted">
                      Human rationale note (min 10 chars)
                    </label>
                    <input
                      id={`hmd-note-${item.id}`}
                      className="hmd-input"
                      style={{ width: '100%', marginTop: '0.25rem' }}
                      type="text"
                      value={noteVal}
                      placeholder="Record source verification or escalation reason..."
                      onChange={(e) =>
                        setReviewNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                    />
                    <div className="hmd-toolbar">
                      {nextTargets.map((target) => (
                        <button
                          key={target}
                          type="button"
                          className="hmd-btn"
                          onClick={() => {
                            const ok = onReviewTransition(item.id, target, noteVal);
                            if (ok) {
                              setReviewNotes((prev) => ({ ...prev, [item.id]: '' }));
                            }
                          }}
                        >
                          Move → {REVIEW_STATUS_LABELS[target]}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="hmd-muted" style={{ marginTop: '0.45rem' }}>
                    {role === EDITORIAL_ROLES.PUBLIC_VIEWER
                      ? 'Switch role to Editorial Reviewer or Registry Editor to record human review actions.'
                      : 'No further permitted transitions from this status for your role.'}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {auditTrail.length > 0 && (
        <div className="hmd-panel">
          <h2>Editorial Audit Trail ({auditTrail.length})</h2>
          <div className="hmd-table-wrap">
            <table className="hmd-table">
              <caption>Immutable log of human editorial review transitions</caption>
              <thead>
                <tr>
                  <th scope="col">Timestamp</th>
                  <th scope="col">Review Item</th>
                  <th scope="col">Transition</th>
                  <th scope="col">Role</th>
                  <th scope="col">Note</th>
                </tr>
              </thead>
              <tbody>
                {auditTrail.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.timestamp}</td>
                    <td>{entry.reviewItemId}</td>
                    <td>
                      {entry.fromStatus} → {entry.toStatus}
                    </td>
                    <td>{entry.actorRole}</td>
                    <td>{entry.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

export function EvidenceAndPrivacyPanel({
  traceability,
  exportIncludeObservations,
  onToggleExportObservations,
  bundlePreview,
  onDownloadJson,
  onDownloadCsv,
  onResetOverlay,
}) {
  return (
    <section aria-labelledby="hmd-privacy-heading">
      <div className="hmd-panel">
        <h2 id="hmd-privacy-heading">Exportable Evidence Bundles</h2>
        <p className="hmd-muted">
          Download structured, formula-safe CSV or SHA-256 checksummed JSON evidence bundles linking
          official records, versions, effective periods, retrieval timestamps, review dates,
          conflicts, and out-of-scope disclaimers.
        </p>

        <label className="hmd-checkbox-label">
          <input
            type="checkbox"
            checked={exportIncludeObservations}
            onChange={(e) => onToggleExportObservations(e.target.checked)}
          />
          Include redacted user-submitted observations (strictly labeled unverified)
        </label>

        <div className="hmd-toolbar">
          <button type="button" className="hmd-btn hmd-btn--primary" onClick={onDownloadJson}>
            Download JSON Evidence Bundle
          </button>
          <button type="button" className="hmd-btn" onClick={onDownloadCsv}>
            Download CSV Evidence Bundle
          </button>
          <button type="button" className="hmd-btn" onClick={onResetOverlay}>
            Clear Local Overlay Data
          </button>
        </div>

        <div className="hmd-preview-box">
          <div>
            <strong>Bundle Scope:</strong> {bundlePreview.summary.facilityCount} facilities ·{' '}
            {bundlePreview.summary.documentCount} documents ·{' '}
            {bundlePreview.summary.liveCapacityFeedsCount} live feeds ·{' '}
            {bundlePreview.summary.conflictingFacilitiesCount} conflicting ·{' '}
            {bundlePreview.summary.userObservationsIncluded} user observations
          </div>
          <div className="hmd-mono" style={{ marginTop: '0.35rem' }}>
            SHA-256 Bundle Checksum: {bundlePreview.bundleChecksum}
          </div>
        </div>
      </div>

      <div className="hmd-panel">
        <h2>Traceability Audit (Derived Check)</h2>
        <p className="hmd-muted">
          {traceability.traceableCount} / {traceability.totalRecordsChecked} active documents and
          status records ({traceability.traceabilityPct}%) carry a valid official HTTPS `.gov.in` /
          `.nic.in` source URL, linked authority, and explicit review date.
        </p>
        {traceability.gaps.length > 0 && (
          <ul className="hmd-mini-list">
            {traceability.gaps.map((g) => (
              <li key={g.id}>
                <strong>{g.title}</strong>: {g.issue}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="hmd-panel">
        <h2>Privacy-by-Design &amp; Retention Policy</h2>
        <div className="hmd-table-wrap">
          <table className="hmd-table">
            <caption>Data retention and personal-data boundary matrix</caption>
            <thead>
              <tr>
                <th scope="col">Data Category</th>
                <th scope="col">Layer</th>
                <th scope="col">Retention Window</th>
                <th scope="col">Personal Data Policy</th>
              </tr>
            </thead>
            <tbody>
              {RETENTION_POLICY.map((row) => (
                <tr key={row.category}>
                  <th scope="row">{row.category}</th>
                  <td>{row.layer}</td>
                  <td>{row.retentionWindow}</td>
                  <td>{row.personalDataAllowed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hmd-muted" style={{ marginTop: '0.75rem' }}>
          <strong>Out-of-scope reminder:</strong> {OUT_OF_SCOPE_DISCLAIMER}
        </p>
      </div>
    </section>
  );
}
