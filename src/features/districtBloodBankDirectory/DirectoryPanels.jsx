/**
 * @file DirectoryPanels.jsx
 * @description Modular, accessible UI panels for the District Blood Bank Licence,
 * Component Availability and Voluntary Donation Directory (#6442).
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CENTRE_TYPES,
  COMPONENT_SERVICES,
  LICENCE_STATUS_LABELS,
  REPORT_CATEGORIES,
  SOURCE_HEALTH_META,
  getSafeExternalUrl,
  isOfficialGovernmentUrl,
  isValidLicenceReferenceFormat,
} from './schemas.js';
import {
  AUTHORITY_GUIDES,
  CDSCO_URL,
  ERAKTKOSH_DIRECTORY_URL,
  VOLUNTARY_DONATION_OVERVIEW,
} from './catalog.js';
import { evaluateProvenanceFreshness, formatReportSummaryText } from './engine.js';
import { maskReferenceForDisplay } from './privacy.js';

const COMPONENT_LABEL_BY_ID = Object.fromEntries(
  COMPONENT_SERVICES.map((item) => [item.id, `${item.label} (${item.shortLabel})`]),
);

const CENTRE_TYPE_LABEL_BY_ID = Object.fromEntries(
  CENTRE_TYPES.map((item) => [item.id, item.label]),
);

function HealthBadge({ health }) {
  return (
    <span className={`dbb-badge dbb-badge--${health.tone}`}>
      [{health.prefix}] {health.label}
    </span>
  );
}

export function CentreDirectoryPanel({
  centres,
  totalCount,
  filters,
  filterOptions,
  bookmarkedIds,
  onFilterChange,
  onResetFilters,
  onToggleBookmark,
  onStartReport,
  onExportCsv,
  onExportJson,
}) {
  const availableDistricts =
    filters.stateCode !== 'all'
      ? filterOptions.districtsByState[filters.stateCode] || []
      : filterOptions.allDistricts;

  return (
    <section aria-labelledby="dbb-directory-heading" className="dbb-panel">
      <div className="dbb-card">
        <h2 id="dbb-directory-heading">Search &amp; Filter Blood Centres</h2>
        <p className="dbb-muted">
          Filter across states, districts, departments, centre types, licensed components, and
          data freshness states. Live blood stock is <strong>not</strong> mirrored here — follow
          each card’s official e-RaktKosh link and call the centre directly.
        </p>

        <div className="dbb-filters">
          <div className="dbb-field dbb-field--full">
            <label htmlFor="dbb-search-input">
              Search by centre name, district, authority, component, or licence ref
            </label>
            <input
              id="dbb-search-input"
              type="search"
              value={filters.query}
              onChange={(e) => onFilterChange('query', e.target.value)}
              placeholder="e.g. Pune, PRBC, apheresis, MH-DEMO-28C-0001"
            />
          </div>

          <div className="dbb-field">
            <label htmlFor="dbb-filter-state">State / UT</label>
            <select
              id="dbb-filter-state"
              value={filters.stateCode}
              onChange={(e) => {
                onFilterChange('stateCode', e.target.value);
                onFilterChange('district', 'all');
              }}
            >
              <option value="all">All states / UTs ({filterOptions.states.length})</option>
              {filterOptions.states.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="dbb-field">
            <label htmlFor="dbb-filter-district">District</label>
            <select
              id="dbb-filter-district"
              value={filters.district}
              onChange={(e) => onFilterChange('district', e.target.value)}
            >
              <option value="all">All districts ({availableDistricts.length})</option>
              {availableDistricts.map((dist) => (
                <option key={dist} value={dist}>
                  {dist}
                </option>
              ))}
            </select>
          </div>

          <div className="dbb-field">
            <label htmlFor="dbb-filter-department">Department / Network</label>
            <select
              id="dbb-filter-department"
              value={filters.department}
              onChange={(e) => onFilterChange('department', e.target.value)}
            >
              <option value="all">All departments</option>
              {filterOptions.departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="dbb-field">
            <label htmlFor="dbb-filter-type">Centre type</label>
            <select
              id="dbb-filter-type"
              value={filters.centreType}
              onChange={(e) => onFilterChange('centreType', e.target.value)}
            >
              <option value="all">All centre types</option>
              {CENTRE_TYPES.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div className="dbb-field">
            <label htmlFor="dbb-filter-component">Licensed component service</label>
            <select
              id="dbb-filter-component"
              value={filters.component}
              onChange={(e) => onFilterChange('component', e.target.value)}
            >
              <option value="all">All components</option>
              {COMPONENT_SERVICES.map((comp) => (
                <option key={comp.id} value={comp.id}>
                  {comp.label} ({comp.shortLabel})
                </option>
              ))}
            </select>
          </div>

          <div className="dbb-field">
            <label htmlFor="dbb-filter-health">Data freshness / source state</label>
            <select
              id="dbb-filter-health"
              value={filters.healthStatus}
              onChange={(e) => onFilterChange('healthStatus', e.target.value)}
            >
              <option value="all">All source states</option>
              {Object.values(SOURCE_HEALTH_META).map((meta) => (
                <option key={meta.id} value={meta.id}>
                  [{meta.prefix}] {meta.label}
                </option>
              ))}
            </select>
          </div>

          <div className="dbb-field">
            <label htmlFor="dbb-sort-by">Sort order</label>
            <select
              id="dbb-sort-by"
              value={filters.sortBy}
              onChange={(e) => onFilterChange('sortBy', e.target.value)}
            >
              <option value="name">Centre name (A–Z)</option>
              <option value="freshness">Needs attention first (source health)</option>
              <option value="verified_newest">Most recently verified date</option>
              <option value="state_district">State and district</option>
            </select>
          </div>
        </div>

        <div className="dbb-checkbox-row">
          <label className="dbb-checkbox">
            <input
              type="checkbox"
              checked={filters.voluntaryOnly}
              onChange={(e) => onFilterChange('voluntaryOnly', e.target.checked)}
            />
            <span>Voluntary donation desk listed</span>
          </label>
          <label className="dbb-checkbox">
            <input
              type="checkbox"
              checked={filters.only24x7}
              onChange={(e) => onFilterChange('only24x7', e.target.checked)}
            />
            <span>24 x 7 issue window listed</span>
          </label>
          <label className="dbb-checkbox">
            <input
              type="checkbox"
              checked={filters.bookmarkedOnly}
              onChange={(e) => onFilterChange('bookmarkedOnly', e.target.checked)}
            />
            <span>Saved bookmarks only ({bookmarkedIds.length})</span>
          </label>
        </div>
      </div>

      <div className="dbb-results-bar">
        <p className="dbb-muted" role="status" aria-live="polite">
          Showing <strong>{centres.length}</strong> of <strong>{totalCount}</strong> sample blood
          centre records.
        </p>
        <div className="dbb-toolbar">
          <button type="button" className="dbb-btn dbb-btn--subtle" onClick={onResetFilters}>
            Reset filters
          </button>
          <button type="button" className="dbb-btn" onClick={onExportCsv}>
            Export CSV (provenance + formula-safe)
          </button>
          <button type="button" className="dbb-btn" onClick={onExportJson}>
            Export JSON
          </button>
        </div>
      </div>

      {centres.length === 0 ? (
        <div className="dbb-empty" role="status">
          <h3>No matching blood centre records</h3>
          <p className="dbb-muted">
            No listings matched your current filter combination. Clear filters to view all states
            and districts, or check the official e-RaktKosh directory for live listings.
          </p>
          <div className="dbb-toolbar" style={{ justifyContent: 'center', marginTop: '0.75rem' }}>
            <button type="button" className="dbb-btn dbb-btn--primary" onClick={onResetFilters}>
              Clear all filters
            </button>
            <a
              className="dbb-btn"
              href={ERAKTKOSH_DIRECTORY_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open e-RaktKosh Directory
            </a>
          </div>
        </div>
      ) : (
        <div className="dbb-grid">
          {centres.map((centre) => {
            const isBookmarked = bookmarkedIds.includes(centre.id);
            const safeSourceUrl = getSafeExternalUrl(centre.provenance?.sourceUrl);
            const safeAvailUrl = getSafeExternalUrl(centre.officialAvailabilityUrl);
            const health = centre.derived.sourceHealth;
            const win = centre.derived.licenceWindow;

            return (
              <article
                key={centre.id}
                className="dbb-centre-card"
                aria-labelledby={`centre-title-${centre.id}`}
              >
                <div className="dbb-badge-row">
                  <HealthBadge health={health} />
                  {centre.isSyntheticSample && (
                    <span className="dbb-badge dbb-badge--layer">Synthetic sample</span>
                  )}
                  {centre.migratedFromVersion && (
                    <span className="dbb-badge dbb-badge--layer">
                      Migrated v{centre.migratedFromVersion}
                    </span>
                  )}
                </div>

                <div>
                  <h3 id={`centre-title-${centre.id}`}>{centre.name}</h3>
                  <p className="dbb-muted">
                    {CENTRE_TYPE_LABEL_BY_ID[centre.centreType] || centre.centreType} ·{' '}
                    <strong>
                      {centre.district}, {centre.stateName}
                    </strong>
                  </p>
                </div>

                <dl className="dbb-meta-list">
                  <div className="dbb-meta-row">
                    <dt>Department:</dt>
                    <dd>{centre.department || 'Not specified'}</dd>
                  </div>
                  {centre.addressArea && (
                    <div className="dbb-meta-row">
                      <dt>Area / location note:</dt>
                      <dd>{centre.addressArea}</dd>
                    </div>
                  )}
                  <div className="dbb-meta-row">
                    <dt>Licensing authority:</dt>
                    <dd>
                      {centre.authority?.shortName || 'Unmapped authority'}
                      {Array.isArray(centre.licence?.issuingAuthorities) &&
                      centre.licence.issuingAuthorities.length > 0
                        ? ` (${centre.licence.issuingAuthorities.join(' + ')})`
                        : ''}
                    </dd>
                  </div>
                  <div className="dbb-meta-row">
                    <dt>Licence ref ({centre.licence?.formType || 'Form 28-C'}):</dt>
                    <dd>
                      <code>{centre.licence?.referenceNumber || 'Not recorded'}</code> —{' '}
                      {LICENCE_STATUS_LABELS[centre.licence?.statusReported] || 'Unverified'}
                    </dd>
                  </div>
                  <div className="dbb-meta-row">
                    <dt>Listed validity (derived):</dt>
                    <dd>
                      {centre.licence?.validUntil ? `${centre.licence.validFrom || '?'} to ${centre.licence.validUntil} · ` : ''}
                      {win.label}
                    </dd>
                  </div>
                  {centre.licence?.verificationNote && (
                    <div className="dbb-meta-row">
                      <dt>Licence note:</dt>
                      <dd>{centre.licence.verificationNote}</dd>
                    </div>
                  )}
                  <div className="dbb-meta-row">
                    <dt>Operating details:</dt>
                    <dd>{centre.operatingHours}</dd>
                  </div>
                  <div className="dbb-meta-row">
                    <dt>Contact channel:</dt>
                    <dd>{centre.contactGuidance}</dd>
                  </div>
                  <div className="dbb-meta-row">
                    <dt>Voluntary donation:</dt>
                    <dd>
                      {centre.voluntaryDonationAccepted
                        ? `Yes — ${centre.campOutreachInfo}`
                        : `No walk-in collection — ${centre.campOutreachInfo}`}
                    </dd>
                  </div>
                  <div className="dbb-meta-row">
                    <dt>Last verified:</dt>
                    <dd>
                      {centre.provenance?.lastVerifiedDate || 'Not recorded'}
                      {health.ageDays !== null ? ` (${health.ageDays}d old)` : ''}
                    </dd>
                  </div>
                </dl>

                <div>
                  <span className="dbb-muted">
                    <strong>Licensed component capabilities (live stock NOT connected):</strong>
                  </span>
                  <ul className="dbb-chip-list" aria-label="Licensed components">
                    {(centre.componentsLicensed || []).map((compId) => (
                      <li key={compId} className="dbb-chip">
                        {COMPONENT_LABEL_BY_ID[compId] || compId}
                      </li>
                    ))}
                  </ul>
                </div>

                {centre.derived.advisoryWithheldReason ? (
                  <div className="dbb-banner dbb-banner--warning" role="note">
                    <p>{centre.derived.advisoryWithheldReason}</p>
                    {health.reasons.length > 0 && (
                      <p className="dbb-muted">{health.reasons.join(' ')}</p>
                    )}
                  </div>
                ) : (
                  health.status !== 'healthy' &&
                  health.reasons.length > 0 && (
                    <div className="dbb-banner dbb-banner--warning" role="note">
                      <p>{health.reasons.join(' ')}</p>
                    </div>
                  )
                )}

                {Array.isArray(centre.conflictingDisclosures) &&
                  centre.conflictingDisclosures.length > 1 && (
                    <div className="dbb-conflict-box" role="note">
                      <strong>Conflicting Official Disclosures (shown side-by-side):</strong>
                      <div className="dbb-conflict-grid">
                        {centre.conflictingDisclosures.map((item) => {
                          const conflictUrl = getSafeExternalUrl(item.sourceUrl);
                          return (
                            <div key={`${item.sourceName}-${item.publishedAt}`} className="dbb-conflict-item">
                              <p style={{ margin: 0 }}>
                                <strong>{item.sourceName}</strong> ({item.publishedAt})
                              </p>
                              <p style={{ margin: '0.25rem 0' }}>{item.claim}</p>
                              {conflictUrl && (
                                <a
                                  href={conflictUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="dbb-link"
                                >
                                  View official portal
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                <div className="dbb-badge-row">
                  {safeAvailUrl ? (
                    <a
                      href={safeAvailUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dbb-link"
                    >
                      Check official availability (e-RaktKosh)
                    </a>
                  ) : (
                    <span className="dbb-muted">No official availability URL recorded.</span>
                  )}
                  {safeSourceUrl ? (
                    <a
                      href={safeSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dbb-link"
                    >
                      Source portal ({isOfficialGovernmentUrl(safeSourceUrl) ? '.gov.in/.nic.in' : 'verify'})
                    </a>
                  ) : (
                    <span className="dbb-muted">Official source URL missing.</span>
                  )}
                </div>

                <div className="dbb-card-actions">
                  <button
                    type="button"
                    className={`dbb-btn ${isBookmarked ? 'dbb-btn--pressed' : ''}`}
                    aria-pressed={isBookmarked}
                    onClick={() => onToggleBookmark(centre.id)}
                  >
                    {isBookmarked ? 'Saved' : 'Save bookmark'}
                  </button>
                  <button
                    type="button"
                    className="dbb-btn dbb-btn--subtle"
                    onClick={() => onStartReport(centre.id)}
                  >
                    Report incorrect listing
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

export function AuthorityAndDonationGuidePanel({ referenceDate }) {
  const [selectedGuideId, setSelectedGuideId] = useState(AUTHORITY_GUIDES[0].id);
  const selectedGuide =
    AUTHORITY_GUIDES.find((guide) => guide.id === selectedGuideId) || AUTHORITY_GUIDES[0];
  const guideHealth = evaluateProvenanceFreshness(
    {
      url: selectedGuide.officialLinks[0]?.url || '',
      lastVerifiedDate: selectedGuide.lastVerifiedDate,
      jurisdiction: selectedGuide.jurisdiction,
      retrievalStatus: 'ok',
    },
    referenceDate,
  );
  const voluntaryHealth = evaluateProvenanceFreshness(
    {
      url: VOLUNTARY_DONATION_OVERVIEW.sourceUrl,
      lastVerifiedDate: VOLUNTARY_DONATION_OVERVIEW.lastVerifiedDate,
      jurisdiction: 'All India',
      retrievalStatus: 'ok',
    },
    referenceDate,
  );

  return (
    <section aria-labelledby="dbb-guide-heading" className="dbb-panel">
      <div className="dbb-card">
        <h2 id="dbb-guide-heading">Identify the Right Authority, Steps &amp; Documents</h2>
        <p className="dbb-muted">
          Choose what you need to do below. Every statutory step links directly to official Indian
          government portals with visible last-verified dates.
        </p>

        <div className="dbb-field" style={{ maxWidth: '34rem', marginTop: '0.75rem' }}>
          <label htmlFor="dbb-guide-select">What do you need help with?</label>
          <select
            id="dbb-guide-select"
            value={selectedGuideId}
            onChange={(e) => setSelectedGuideId(e.target.value)}
          >
            {AUTHORITY_GUIDES.map((guide) => (
              <option key={guide.id} value={guide.id}>
                {guide.taskTitle}
              </option>
            ))}
          </select>
        </div>

        <div className="dbb-card" style={{ marginTop: '1rem' }}>
          <div className="dbb-badge-row">
            <span className="dbb-badge dbb-badge--layer">Official guidance mapping</span>
            <HealthBadge health={guideHealth} />
            <span className="dbb-badge dbb-badge--layer">
              Last verified: {selectedGuide.lastVerifiedDate}
            </span>
          </div>
          {guideHealth.status !== 'healthy' && guideHealth.reasons.length > 0 && (
            <div className="dbb-banner dbb-banner--warning" role="note">
              <p>{guideHealth.reasons.join(' ')}</p>
            </div>
          )}
          <h3>{selectedGuide.taskTitle}</h3>
          <p className="dbb-muted">{selectedGuide.whenToUse}</p>

          <dl className="dbb-meta-list" style={{ marginTop: '0.6rem' }}>
            <div className="dbb-meta-row">
              <dt>Responsible authority:</dt>
              <dd>{selectedGuide.responsibleAuthority}</dd>
            </div>
            <div className="dbb-meta-row">
              <dt>Jurisdiction:</dt>
              <dd>{selectedGuide.jurisdiction}</dd>
            </div>
          </dl>

          <div className="dbb-guide-grid" style={{ marginTop: '0.9rem' }}>
            <div>
              <h3>Steps to follow</h3>
              <ol className="dbb-list">
                {selectedGuide.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
            <div>
              <h3>Documents / details to prepare</h3>
              <ul className="dbb-list">
                {selectedGuide.documents.map((doc) => (
                  <li key={doc}>{doc}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="dbb-badge-row" style={{ marginTop: '0.9rem' }}>
            {selectedGuide.officialLinks.map((link) => {
              const safeUrl = getSafeExternalUrl(link.url);
              if (!safeUrl) return null;
              return (
                <a
                  key={link.url}
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dbb-btn"
                >
                  {link.label} (.gov.in)
                </a>
              );
            })}
          </div>
        </div>
      </div>

      <div className="dbb-card">
        <div className="dbb-badge-row">
          <span className="dbb-badge dbb-badge--layer">Awareness only — not medical advice</span>
          <HealthBadge health={voluntaryHealth} />
          <span className="dbb-badge dbb-badge--layer">
            Last verified: {VOLUNTARY_DONATION_OVERVIEW.lastVerifiedDate}
          </span>
        </div>
        {voluntaryHealth.status !== 'healthy' && voluntaryHealth.reasons.length > 0 && (
          <div className="dbb-banner dbb-banner--warning" role="note">
            <p>{voluntaryHealth.reasons.join(' ')}</p>
          </div>
        )}
        <h2>Voluntary Blood Donation Overview (NBTC / Dte.GHS)</h2>
        <p className="dbb-muted">{VOLUNTARY_DONATION_OVERVIEW.policyBasis}</p>
        <div className="dbb-banner dbb-banner--warning" role="note">
          <p>{VOLUNTARY_DONATION_OVERVIEW.medicalCaveat}</p>
        </div>
        <ul className="dbb-list">
          {VOLUNTARY_DONATION_OVERVIEW.generalPublishedCriteria.map((item) => (
            <li key={item.label}>
              <strong>{item.label}:</strong> {item.detail}
            </li>
          ))}
        </ul>
        <div className="dbb-badge-row" style={{ marginTop: '0.85rem' }}>
          <a
            href={VOLUNTARY_DONATION_OVERVIEW.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="dbb-link"
          >
            MoHFW / NBTC Official Portal
          </a>
          <Link to="/learn/district-blood-donation-camp-directory" className="dbb-link">
            Open Camp Schedule Directory
          </Link>
          <Link
            to="/learn/government-blood-bank-donation-eligibility-information"
            className="dbb-link"
          >
            Open Donor Eligibility Information Guide
          </Link>
        </div>
      </div>
    </section>
  );
}

export function LicenceCheckPanel({ authorities, centres, referenceDate }) {
  const [enteredRef, setEnteredRef] = useState('');
  const [selectedState, setSelectedState] = useState('MH');

  const refValidation = enteredRef.trim() ? isValidLicenceReferenceFormat(enteredRef) : null;
  const maskedDisplay = enteredRef.trim() ? maskReferenceForDisplay(enteredRef) : '';
  const stateAuthority =
    authorities.find((auth) => auth.stateCode === selectedState) || null;
  const authorityHealth = stateAuthority
    ? evaluateProvenanceFreshness(
        {
          url: stateAuthority.officialPortalUrl,
          lastVerifiedDate: stateAuthority.lastVerifiedDate,
          jurisdiction: stateAuthority.jurisdiction,
          retrievalStatus: stateAuthority.retrievalStatus,
        },
        referenceDate,
      )
    : null;
  const sampleMatches = refValidation?.valid
    ? centres.filter(
        (c) =>
          (c.licence?.referenceNumber || '').toUpperCase() === refValidation.normalized,
      )
    : [];

  return (
    <section aria-labelledby="dbb-licence-heading" className="dbb-panel">
      <div className="dbb-card">
        <h2 id="dbb-licence-heading">Licence Verification Reference Helper</h2>
        <p className="dbb-muted">
          Check the structure of a Form 28-C licence reference locally and jump directly to the
          right State Licensing Authority (SLA) and CDSCO portal. Your input stays in this browser
          tab only and is <strong>never</strong> verified against a live government registry.
        </p>

        <div className="dbb-filters">
          <div className="dbb-field">
            <label htmlFor="dbb-licence-state">State / UT (SLA jurisdiction)</label>
            <select
              id="dbb-licence-state"
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
            >
              {authorities
                .filter((a) => a.authorityKind === 'sla')
                .map((auth) => (
                  <option key={auth.id} value={auth.stateCode}>
                    {auth.jurisdiction} — {auth.shortName}
                  </option>
                ))}
            </select>
          </div>

          <div className="dbb-field">
            <label htmlFor="dbb-licence-ref">
              Licence reference number (public Form 28-C code only)
            </label>
            <input
              id="dbb-licence-ref"
              type="text"
              value={enteredRef}
              onChange={(e) => setEnteredRef(e.target.value)}
              placeholder="e.g. MH-DEMO-28C-0001"
              aria-invalid={refValidation ? !refValidation.valid : undefined}
              aria-describedby="dbb-licence-ref-help"
            />
            <span id="dbb-licence-ref-help" className="dbb-muted">
              Do not enter Aadhaar, ABHA, patient IDs, phone numbers, or OTPs.
            </span>
          </div>
        </div>

        {refValidation && (
          <div
            className={`dbb-banner ${refValidation.valid ? '' : 'dbb-banner--warning'}`}
            role="status"
            aria-live="polite"
          >
            <p>
              <strong>
                {refValidation.containsSensitiveData
                  ? 'Sensitive input rejected (NOT saved or verified):'
                  : 'Local format check (NOT official verification):'}
              </strong>{' '}
              {refValidation.reason}
            </p>
            {maskedDisplay !== enteredRef.trim() && (
              <p>
                <strong>Privacy protection applied:</strong> Sensitive text was masked ({maskedDisplay}).
              </p>
            )}
            {sampleMatches.length > 0 && (
              <p>
                Matches local synthetic sample record:{' '}
                <strong>{sampleMatches[0].name}</strong> ({sampleMatches[0].licence?.formType}).
              </p>
            )}
          </div>
        )}

        {stateAuthority && (
          <div className="dbb-card" style={{ marginTop: '1rem' }}>
            <div className="dbb-badge-row">
              <span className="dbb-badge dbb-badge--layer">Official dual-licensing authority</span>
              {authorityHealth && <HealthBadge health={authorityHealth} />}
              <span className="dbb-badge dbb-badge--layer">
                Last verified: {stateAuthority.lastVerifiedDate || 'Not recorded'}
                {authorityHealth?.ageDays !== null && authorityHealth?.ageDays !== undefined
                  ? ` (${authorityHealth.ageDays}d old)`
                  : ''}
              </span>
            </div>
            {authorityHealth &&
              authorityHealth.status !== 'healthy' &&
              authorityHealth.reasons.length > 0 && (
                <div className="dbb-banner dbb-banner--warning" role="note">
                  <p>{authorityHealth.reasons.join(' ')}</p>
                </div>
              )}
            <h3>{stateAuthority.name}</h3>
            <p className="dbb-muted">{stateAuthority.roleSummary}</p>
            <div className="dbb-badge-row" style={{ marginTop: '0.6rem' }}>
              {getSafeExternalUrl(stateAuthority.officialPortalUrl) && (
                <a
                  href={getSafeExternalUrl(stateAuthority.officialPortalUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dbb-btn dbb-btn--primary"
                >
                  Open {stateAuthority.shortName}
                </a>
              )}
              <a
                href={CDSCO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="dbb-btn"
              >
                Open CDSCO (CLAA)
              </a>
              <a
                href={ERAKTKOSH_DIRECTORY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="dbb-btn"
              >
                Open e-RaktKosh Directory
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function ReportListingPanel({
  centres,
  reportDraft,
  reportErrors,
  localReports,
  reportHeadingRef,
  onFieldChange,
  onSubmitReport,
  onDeleteReport,
  onClearAllReports,
  onCopySummary,
  copiedReportId,
}) {
  return (
    <section aria-labelledby="dbb-report-heading" className="dbb-panel">
      <div className="dbb-card">
        <h2 id="dbb-report-heading" ref={reportHeadingRef} tabIndex={-1}>
          Report an Incorrect or Stale Listing (Local Draft)
        </h2>
        <div className="dbb-banner dbb-banner--warning" role="note">
          <p>
            <strong>No automatic submission:</strong> This form does <strong>not</strong> send
            reports to any government portal. It redacts sensitive patterns locally, saves a draft
            in your browser only, and gives you a clean summary to submit through the official State
            Drugs Control / FDA portal or e-RaktKosh channel.
          </p>
        </div>

        <form onSubmit={onSubmitReport} noValidate>
          <div className="dbb-filters">
            <div className="dbb-field">
              <label htmlFor="dbb-report-centre">Blood centre</label>
              <select
                id="dbb-report-centre"
                value={reportDraft.centreId}
                onChange={(e) => onFieldChange('centreId', e.target.value)}
                aria-invalid={Boolean(reportErrors.centreId)}
                aria-describedby={reportErrors.centreId ? 'dbb-err-centre' : undefined}
              >
                <option value="">Select a centre</option>
                {centres.map((centre) => (
                  <option key={centre.id} value={centre.id}>
                    {centre.name} ({centre.district}, {centre.stateName})
                  </option>
                ))}
              </select>
              {reportErrors.centreId && (
                <p id="dbb-err-centre" className="dbb-error" role="alert">
                  {reportErrors.centreId}
                </p>
              )}
            </div>

            <div className="dbb-field">
              <label htmlFor="dbb-report-category">Issue category</label>
              <select
                id="dbb-report-category"
                value={reportDraft.category}
                onChange={(e) => onFieldChange('category', e.target.value)}
                aria-invalid={Boolean(reportErrors.category)}
                aria-describedby={reportErrors.category ? 'dbb-err-category' : undefined}
              >
                <option value="">Choose a category</option>
                {REPORT_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
              {reportErrors.category && (
                <p id="dbb-err-category" className="dbb-error" role="alert">
                  {reportErrors.category}
                </p>
              )}
            </div>

            <div className="dbb-field">
              <label htmlFor="dbb-report-ref">Public licence reference (optional)</label>
              <input
                id="dbb-report-ref"
                type="text"
                value={reportDraft.userLicenceRef}
                onChange={(e) => onFieldChange('userLicenceRef', e.target.value)}
                placeholder="e.g. MH-DEMO-28C-0001"
              />
            </div>

            <div className="dbb-field">
              <label htmlFor="dbb-report-url">Supporting official HTTPS URL (optional)</label>
              <input
                id="dbb-report-url"
                type="url"
                value={reportDraft.supportingSourceUrl}
                onChange={(e) => onFieldChange('supportingSourceUrl', e.target.value)}
                placeholder="https://eraktkosh.mohfw.gov.in/..."
                aria-invalid={Boolean(reportErrors.supportingSourceUrl)}
                aria-describedby={reportErrors.supportingSourceUrl ? 'dbb-err-url' : undefined}
              />
              {reportErrors.supportingSourceUrl && (
                <p id="dbb-err-url" className="dbb-error" role="alert">
                  {reportErrors.supportingSourceUrl}
                </p>
              )}
            </div>

            <div className="dbb-field dbb-field--full">
              <label htmlFor="dbb-report-summary">
                Factual description of the discrepancy (no personal or patient info)
              </label>
              <textarea
                id="dbb-report-summary"
                value={reportDraft.summary}
                onChange={(e) => onFieldChange('summary', e.target.value)}
                maxLength={600}
                placeholder="Example: Operating hours listed on portal differ from notice board dated 2026-12-20."
                aria-invalid={Boolean(reportErrors.summary)}
                aria-describedby={reportErrors.summary ? 'dbb-summary-hint dbb-err-summary' : 'dbb-summary-hint'}
              />
              <span id="dbb-summary-hint" className="dbb-muted">
                Aadhaar, ABHA, PAN, phone numbers, emails, UHID/MRN, OTPs, and patient-linked blood
                requests are automatically redacted before saving locally.
              </span>
              {reportErrors.summary && (
                <p id="dbb-err-summary" className="dbb-error" role="alert">
                  {reportErrors.summary}
                </p>
              )}
            </div>

            <div className="dbb-field dbb-field--full">
              <label htmlFor="dbb-report-evidence">Additional non-sensitive note (optional)</label>
              <input
                id="dbb-report-evidence"
                type="text"
                value={reportDraft.evidenceNote}
                onChange={(e) => onFieldChange('evidenceNote', e.target.value)}
                maxLength={400}
                placeholder="e.g. Checked official notice date and desk timing"
              />
            </div>
          </div>

          <div className="dbb-toolbar" style={{ marginTop: '0.9rem' }}>
            <button type="submit" className="dbb-btn dbb-btn--primary">
              Save redacted local draft
            </button>
          </div>
        </form>
      </div>

      <div className="dbb-card">
        <div className="dbb-results-bar" style={{ margin: '0 0 0.75rem' }}>
          <h3 style={{ margin: 0 }}>Saved Local Report Drafts ({localReports.length})</h3>
          {localReports.length > 0 && (
            <button
              type="button"
              className="dbb-btn dbb-btn--subtle"
              onClick={onClearAllReports}
            >
              Clear all local drafts
            </button>
          )}
        </div>

        {localReports.length === 0 ? (
          <p className="dbb-muted">
            No local discrepancy drafts saved yet. Saved drafts remain exclusively in this browser
            and are never mixed with official records or default CSV/JSON exports.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: '0.9rem' }}>
            {localReports.map((report) => {
              const summaryText = formatReportSummaryText(report);
              return (
                <article key={report.id} className="dbb-card" style={{ marginBottom: 0 }}>
                  <div className="dbb-badge-row">
                    <span className="dbb-badge dbb-badge--layer">Local draft (not submitted)</span>
                    {report.redactionApplied && (
                      <span className="dbb-badge dbb-badge--warning">
                        Redacted: {report.redactedTypes.join(', ')}
                      </span>
                    )}
                  </div>
                  <h3>{report.centreName}</h3>
                  <p className="dbb-muted">
                    {report.categoryLabel} · {report.createdAt}
                  </p>
                  <pre className="dbb-summary-pre">{summaryText}</pre>
                  <div className="dbb-toolbar">
                    <button
                      type="button"
                      className="dbb-btn dbb-btn--primary"
                      onClick={() => onCopySummary(report.id, summaryText)}
                    >
                      {copiedReportId === report.id ? 'Copied summary' : 'Copy redacted summary'}
                    </button>
                    <button
                      type="button"
                      className="dbb-btn dbb-btn--subtle"
                      onClick={() => onDeleteReport(report.id)}
                    >
                      Delete draft
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export function SourcesAuditPanel({ sources, referenceDate }) {
  return (
    <section aria-labelledby="dbb-sources-heading" className="dbb-panel">
      <div className="dbb-card">
        <h2 id="dbb-sources-heading">Official Government Sources &amp; Freshness Audit</h2>
        <p className="dbb-muted">
          Reference date for age calculations: <strong>{referenceDate}</strong>. All links point to
          official Indian government portals (<code>.gov.in</code> / <code>.nic.in</code>).
        </p>

        <div className="dbb-table-wrap">
          <table className="dbb-table">
            <thead>
              <tr>
                <th scope="col">Source</th>
                <th scope="col">Publisher</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Published / Verified</th>
                <th scope="col">Status</th>
                <th scope="col">Notes</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((src) => {
                const safeUrl = getSafeExternalUrl(src.url);
                const sourceHealth = evaluateProvenanceFreshness(
                  {
                    url: src.url,
                    lastVerifiedDate: src.lastVerifiedDate,
                    jurisdiction: src.jurisdiction,
                    retrievalStatus: src.retrievalStatus,
                  },
                  referenceDate,
                );
                return (
                  <tr key={src.id}>
                    <td>
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="dbb-link"
                        >
                          {src.title}
                        </a>
                      ) : (
                        src.title
                      )}
                    </td>
                    <td>{src.publisher}</td>
                    <td>{src.jurisdiction}</td>
                    <td>
                      Pub: {src.publishedAt || '—'}
                      <br />
                      Verified: {src.lastVerifiedDate || '—'}
                      {sourceHealth.ageDays !== null ? ` (${sourceHealth.ageDays}d old)` : ''}
                    </td>
                    <td>
                      <HealthBadge health={sourceHealth} />
                    </td>
                    <td>{src.coverageNote}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
