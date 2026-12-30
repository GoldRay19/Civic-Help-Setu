/**
 * Focused, accessible UI sub-panels for the Urban Flooding Hotspot Reporting
 * and Drainage Accountability Dashboard (#6895).
 */

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  Flag,
  HelpCircle,
  Lock,
  Printer,
  RotateCcw,
  ShieldAlert,
  Trash2,
  WifiOff,
  XCircle,
} from 'lucide-react';
import {
  AUTHORITY_LEVEL_LABELS,
  CORRECTION_ISSUE_TYPES,
  ISSUE_CATEGORIES,
  RECURRENCE_OPTIONS,
  SEVERITY_LEVELS,
  WATER_DEPTH_BANDS,
} from './schema.js';
import { JURISDICTION_PROFILES } from './catalog.js';

function freshnessIcon(state) {
  if (state === 'fresh') return <CheckCircle2 size={14} aria-hidden="true" />;
  if (state === 'aging') return <Clock size={14} aria-hidden="true" />;
  if (state === 'incomplete' || state === 'missing_date') {
    return <HelpCircle size={14} aria-hidden="true" />;
  }
  if (state === 'unavailable') return <WifiOff size={14} aria-hidden="true" />;
  if (state === 'conflicting') return <AlertTriangle size={14} aria-hidden="true" />;
  return <XCircle size={14} aria-hidden="true" />;
}

export function FreshnessBadge({ freshness }) {
  const state = freshness?.state || 'missing_date';
  const label = freshness?.label || 'Unverified';
  return (
    <span className={`ufhd-badge ufhd-badge--${state}`}>
      {freshnessIcon(state)}
      <span>{label}</span>
    </span>
  );
}

export function SourceMetadataBlock({ source, compact = false }) {
  if (!source) return null;
  const geo = [
    source.geography?.state,
    source.geography?.district,
    source.geography?.localBody,
    source.geography?.wardScope,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="ufhd-meta-wrap">
      <div className="ufhd-badge-row">
        <span className="ufhd-badge">
          {AUTHORITY_LEVEL_LABELS[source.authorityLevel] || source.authorityLevel}
        </span>
        <FreshnessBadge freshness={source.freshness} />
        <span className="ufhd-badge">{source.ruleOrNoticeVersion}</span>
      </div>
      <dl className="ufhd-meta-grid">
        <div>
          <dt>Issuing authority</dt>
          <dd>{source.issuingAuthority}</dd>
        </div>
        <div>
          <dt>Applicable geography</dt>
          <dd>{geo || 'Not specified'}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Date missing'}</dd>
        </div>
        <div>
          <dt>Official source URL</dt>
          <dd>
            {source.sourceUrl ? (
              <a
                className="ufhd-link"
                href={source.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {source.sourceUrl} <ExternalLink size={12} aria-hidden="true" />
              </a>
            ) : (
              <span>Unavailable (no verified live URL)</span>
            )}
          </dd>
        </div>
      </dl>
      {source.freshness?.reason && (
        <p className="ufhd-muted" style={{ margin: '0.2rem 0 0' }}>
          <strong>Freshness note:</strong> {source.freshness.reason}
        </p>
      )}
      {!compact && source.conflictingNotes && (
        <div className="ufhd-banner ufhd-banner--danger" style={{ marginTop: '0.55rem' }}>
          <AlertTriangle size={16} aria-hidden="true" />
          <span>
            <strong>Overlap / conflict:</strong> {source.conflictingNotes}
          </span>
        </div>
      )}
      {!compact && source.supersededBy && (
        <div className="ufhd-banner ufhd-banner--warn" style={{ marginTop: '0.55rem' }}>
          <Clock size={16} aria-hidden="true" />
          <span>
            <strong>Outdated / superseded:</strong> {source.supersededBy}
          </span>
        </div>
      )}
      {!compact && source.fallbackOfficialUrl && (
        <p className="ufhd-muted" style={{ marginTop: '0.45rem' }}>
          <strong>Fallback official portal:</strong>{' '}
          <a
            className="ufhd-link"
            href={source.fallbackOfficialUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {source.fallbackOfficialUrl} <ExternalLink size={12} aria-hidden="true" />
          </a>
        </p>
      )}
    </div>
  );
}

export function GuidedWorkflowPanel({
  answers,
  onChangeAnswer,
  routeResult,
  checkedChecklistIds,
  onToggleChecklist,
  lowBandwidth,
}) {
  const checkedSet = new Set(checkedChecklistIds);
  const doneCount = routeResult.checklist.filter((item) => checkedSet.has(item.id)).length;
  const pct = routeResult.checklist.length
    ? Math.round((doneCount / routeResult.checklist.length) * 100)
    : 0;

  return (
    <div className="ufhd-panel">
      {routeResult.emergencyBanner && (
        <div className="ufhd-banner ufhd-banner--danger" role="alert">
          <ShieldAlert size={20} aria-hidden="true" />
          <div>
            <strong>Immediate safety concern selected.</strong> Civic Help Setu is{' '}
            <strong>NOT an emergency dispatch system</strong> and cannot send rescue teams. Move to
            a safe dry location away from open drains, downed lines, or moving floodwater, and
            contact your official local emergency services or District Disaster Management
            Authority (DDMA) control room directly.
          </div>
        </div>
      )}

      <section className="ufhd-card" aria-labelledby="ufhd-wizard-heading">
        <h2 id="ufhd-wizard-heading">1. Jurisdiction-Aware Guided Decision Points</h2>
        <p className="ufhd-muted">
          Answer five quick questions to identify the likely public authority, document checklist,
          overlapping-owner warnings, and safe escalation steps. Selections stay in your browser.
        </p>

        <div className="ufhd-card-list" style={{ marginTop: '0.85rem' }}>
          <fieldset className="ufhd-fieldset">
            <legend>Is anyone in immediate danger or is water rising rapidly near live electricity / deep underpasses?</legend>
            <div className="ufhd-radio-row">
              <label className="ufhd-radio-label">
                <input
                  type="radio"
                  name="ufhd-danger"
                  value="no"
                  checked={answers.immediateDanger === 'no'}
                  onChange={() => onChangeAnswer('immediateDanger', 'no')}
                />
                <span>No — planning non-emergency civic reporting</span>
              </label>
              <label className="ufhd-radio-label">
                <input
                  type="radio"
                  name="ufhd-danger"
                  value="yes"
                  checked={answers.immediateDanger === 'yes'}
                  onChange={() => onChangeAnswer('immediateDanger', 'yes')}
                />
                <span>Yes — immediate safety risk</span>
              </label>
            </div>
          </fieldset>

          <div className="ufhd-form-grid">
            <div className="ufhd-field">
              <label htmlFor="ufhd-jurisdiction">Jurisdiction / city profile</label>
              <select
                id="ufhd-jurisdiction"
                className="ufhd-select"
                value={answers.jurisdictionId}
                onChange={(e) => onChangeAnswer('jurisdictionId', e.target.value)}
              >
                {JURISDICTION_PROFILES.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="ufhd-field">
              <label htmlFor="ufhd-issue-category">Flooding or drainage issue type</label>
              <select
                id="ufhd-issue-category"
                className="ufhd-select"
                value={answers.issueCategory}
                onChange={(e) => onChangeAnswer('issueCategory', e.target.value)}
              >
                {ISSUE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="ufhd-field">
              <label htmlFor="ufhd-corridor-type">Road / drain corridor type</label>
              <select
                id="ufhd-corridor-type"
                className="ufhd-select"
                value={answers.corridorType}
                onChange={(e) => onChangeAnswer('corridorType', e.target.value)}
              >
                <option value="local_street">Local municipal street / colony drain</option>
                <option value="highway_railway">Highway underpass / rail culvert</option>
                <option value="major_canal">Major canal / river outfall / floodgate</option>
                <option value="unsure">Unsure / mixed or overlapping road</option>
              </select>
            </div>

            <div className="ufhd-field">
              <label htmlFor="ufhd-prior-ticket">Prior complaint status</label>
              <select
                id="ufhd-prior-ticket"
                className="ufhd-select"
                value={answers.priorTicketStatus}
                onChange={(e) => onChangeAnswer('priorTicketStatus', e.target.value)}
              >
                <option value="none">Not filed externally yet</option>
                <option value="open_delayed">Filed externally — still open / delayed</option>
                <option value="returned_jurisdiction">Returned as &ldquo;not our jurisdiction&rdquo;</option>
                <option value="closed_persists">Marked closed, but flooding persists</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      <section className="ufhd-card" aria-labelledby="ufhd-routing-heading">
        <h2 id="ufhd-routing-heading">2. Likely Responsible Authority &amp; Source Freshness</h2>
        <p className="ufhd-muted">
          <strong>Important:</strong> This routing aid is derived from public reference rules and is{' '}
          <strong>not a legal ownership determination</strong>. Always confirm on the official
          portal below before filing.
        </p>

        <div style={{ marginTop: '0.75rem' }}>
          <h3>{routeResult.primarySource.title}</h3>
          <SourceMetadataBlock source={routeResult.primarySource} compact={lowBandwidth} />
          <p className="ufhd-muted" style={{ marginTop: '0.55rem' }}>
            <strong>Routing note:</strong> {routeResult.profile.routingNote}
          </p>
          <p className="ufhd-muted" style={{ marginTop: '0.25rem' }}>
            <strong>RTI distinction:</strong> {routeResult.profile.rtiGuidance}
          </p>
          <p className="ufhd-muted" style={{ marginTop: '0.25rem' }}>
            <strong>Fees &amp; timelines:</strong> {routeResult.primarySource.feesNote}{' '}
            {routeResult.primarySource.timelineNote}
          </p>
        </div>

        {routeResult.overrideNotes.length > 0 && (
          <div className="ufhd-banner ufhd-banner--warn" style={{ marginTop: '0.75rem' }}>
            <AlertTriangle size={16} aria-hidden="true" />
            <div>
              <strong>Boundary / handoff notes:</strong>
              <ul className="ufhd-list-compact">
                {routeResult.overrideNotes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {!lowBandwidth && routeResult.additionalSources.length > 0 && (
          <details className="ufhd-details" style={{ marginTop: '0.85rem' }}>
            <summary>
              Related escalation &amp; cross-agency official sources (
              {routeResult.additionalSources.length})
            </summary>
            <div className="ufhd-card-list" style={{ marginTop: '0.7rem' }}>
              {routeResult.additionalSources.map((src) => (
                <article key={src.id} className="ufhd-checklist-item">
                  <h4 style={{ margin: '0 0 0.35rem' }}>{src.title}</h4>
                  <SourceMetadataBlock source={src} compact />
                </article>
              ))}
            </div>
          </details>
        )}
      </section>

      <section className="ufhd-card" aria-labelledby="ufhd-checklist-heading">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: '0.5rem',
            alignItems: 'center',
          }}
        >
          <h2 id="ufhd-checklist-heading" style={{ margin: 0 }}>
            3. Document &amp; Safety Preparation Checklist
          </h2>
          <span className="ufhd-badge">
            <FileCheck2 size={14} aria-hidden="true" />
            {doneCount} / {routeResult.checklist.length} ready ({pct}%)
          </span>
        </div>
        <div className="ufhd-progress-bar" aria-hidden="true">
          <div className="ufhd-progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <ul className="ufhd-checklist">
          {routeResult.checklist.map((item) => (
            <li key={item.id} className="ufhd-checklist-item">
              <label className="ufhd-checkbox-label">
                <input
                  type="checkbox"
                  checked={checkedSet.has(item.id)}
                  onChange={() => onToggleChecklist(item.id)}
                />
                <span>
                  <strong>
                    {item.title}
                    {item.required ? ' (Recommended essential)' : ''}
                  </strong>
                  <br />
                  <span className="ufhd-muted">{item.detail}</span>
                </span>
              </label>
              {item.source && (
                <div
                  className="ufhd-badge-row"
                  style={{ marginTop: '0.45rem', marginBottom: 0, paddingLeft: '1.5rem' }}
                >
                  <FreshnessBadge freshness={item.source.freshness} />
                  {item.source.sourceUrl ? (
                    <a
                      className="ufhd-link"
                      href={item.source.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: '0.8rem' }}
                    >
                      {item.source.issuingAuthority}
                    </a>
                  ) : (
                    <span className="ufhd-muted">{item.source.issuingAuthority}</span>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function AccountabilityDashboardPanel({
  filteredHotspots,
  filters,
  onFilterChange,
  onResetFilters,
  states,
  publicProjections,
}) {
  return (
    <div className="ufhd-panel">
      <div className="ufhd-banner ufhd-banner--purple">
        <AlertTriangle size={18} aria-hidden="true" />
        <span>
          <strong>Illustrative sample records — not live government data.</strong> The table below
          contains synthetic area-level examples with no exact GPS coordinates and no real citizen
          submissions. Verify active ward works directly on official portals.
        </span>
      </div>

      <section className="ufhd-card" aria-labelledby="ufhd-filter-heading">
        <h2 id="ufhd-filter-heading">Filter Drainage Accountability Records</h2>
        <div className="ufhd-filters">
          <div className="ufhd-field">
            <label htmlFor="ufhd-hs-search">Search hotspot / gap / authority</label>
            <input
              id="ufhd-hs-search"
              type="search"
              className="ufhd-input"
              placeholder="e.g. Delhi, culvert, outdated"
              value={filters.query}
              onChange={(e) => onFilterChange('query', e.target.value)}
            />
          </div>
          <div className="ufhd-field">
            <label htmlFor="ufhd-hs-level">Authority level</label>
            <select
              id="ufhd-hs-level"
              className="ufhd-select"
              value={filters.authorityLevel}
              onChange={(e) => onFilterChange('authorityLevel', e.target.value)}
            >
              <option value="all">All levels</option>
              <option value="central">Central</option>
              <option value="state">State</option>
              <option value="district">District</option>
              <option value="local_body">Local Body (ULB)</option>
            </select>
          </div>
          <div className="ufhd-field">
            <label htmlFor="ufhd-hs-state">Geography / state</label>
            <select
              id="ufhd-hs-state"
              className="ufhd-select"
              value={filters.state}
              onChange={(e) => onFilterChange('state', e.target.value)}
            >
              <option value="all">All states / scopes</option>
              {states.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="ufhd-field">
            <label htmlFor="ufhd-hs-quality">Source freshness / status</label>
            <select
              id="ufhd-hs-quality"
              className="ufhd-select"
              value={filters.dataQuality}
              onChange={(e) => onFilterChange('dataQuality', e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="fresh">Verified / Fresh</option>
              <option value="aging">Aging</option>
              <option value="outdated">Outdated / Stale</option>
              <option value="conflicting">Conflicting / Overlap</option>
              <option value="incomplete">Incomplete</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
          <div>
            <button type="button" className="ufhd-btn" onClick={onResetFilters}>
              <RotateCcw size={15} aria-hidden="true" />
              Reset filters
            </button>
          </div>
        </div>
        <p className="ufhd-muted" style={{ marginBottom: 0 }}>
          Resetting filters preserves all local drafts, checklist ticks, and queued corrections.
        </p>
      </section>

      <section className="ufhd-card" aria-labelledby="ufhd-hs-table-heading">
        <h2 id="ufhd-hs-table-heading">
          Accountability View ({filteredHotspots.length} sample{' '}
          {filteredHotspots.length === 1 ? 'record' : 'records'})
        </h2>
        {filteredHotspots.length === 0 ? (
          <div className="ufhd-state-box">
            <p style={{ marginTop: 0 }}>
              <strong>No hotspot records match your current filters.</strong>
            </p>
            <p className="ufhd-muted">
              Try broadening your search or resetting filters. Your local drafts remain safe.
            </p>
            <button type="button" className="ufhd-btn" onClick={onResetFilters}>
              <RotateCcw size={15} aria-hidden="true" />
              Reset filters
            </button>
          </div>
        ) : (
          <div className="ufhd-table-wrap">
            <table className="ufhd-table">
              <caption>
                Illustrative urban flooding hotspots with coarse area labels, linked official
                sources, freshness indicators, and accountability gaps (no exact coordinates or
                personal data).
              </caption>
              <thead>
                <tr>
                  <th scope="col">Sample Hotspot &amp; Coarse Area</th>
                  <th scope="col">Authority Level &amp; Official Source</th>
                  <th scope="col">Version &amp; Last Verified</th>
                  <th scope="col">Status &amp; Accountability Gap</th>
                </tr>
              </thead>
              <tbody>
                {filteredHotspots.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="ufhd-badge-row" style={{ marginBottom: '0.3rem' }}>
                        <span className="ufhd-badge ufhd-badge--sample">{item.id} · Sample</span>
                      </div>
                      <strong>{item.title}</strong>
                      <div className="ufhd-muted">{item.wardArea}</div>
                      <div className="ufhd-muted">{item.coarseLandmark}</div>
                    </td>
                    <td>
                      <div className="ufhd-badge-row" style={{ marginBottom: '0.3rem' }}>
                        <span className="ufhd-badge">
                          {AUTHORITY_LEVEL_LABELS[item.authorityLevel] || item.authorityLevel}
                        </span>
                      </div>
                      <div>{item.source?.issuingAuthority || 'Unknown'}</div>
                      {item.source?.sourceUrl ? (
                        <a
                          className="ufhd-link"
                          href={item.source.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {item.source.sourceUrl}
                        </a>
                      ) : (
                        <span className="ufhd-muted">Source URL unavailable</span>
                      )}
                    </td>
                    <td>
                      <FreshnessBadge freshness={item.source?.freshness} />
                      <div className="ufhd-muted" style={{ marginTop: '0.25rem' }}>
                        {item.source?.ruleOrNoticeVersion || 'Unknown version'}
                      </div>
                      <div className="ufhd-muted">
                        Verified: {item.source?.lastVerifiedDate || 'Date missing'}
                      </div>
                    </td>
                    <td>
                      <strong>{item.processStatus}</strong>
                      <div className="ufhd-muted" style={{ marginTop: '0.2rem' }}>
                        {item.accountabilityGap}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ufhd-card" aria-labelledby="ufhd-public-proj-heading">
        <h2 id="ufhd-public-proj-heading">
          Local Redacted Previews ({publicProjections.length})
        </h2>
        <p className="ufhd-muted">
          If you save a local draft in the &ldquo;Local Draft &amp; Export&rdquo; tab, only its
          allowlisted, PII-redacted preview appears here in your own browser. Private notes, phone
          numbers, Aadhaar, emails, vehicle plates, and exact GPS coordinates are excluded. Nothing
          is published publicly or sent to any server.
        </p>
        {publicProjections.length === 0 ? (
          <p className="ufhd-muted" style={{ marginBottom: 0 }}>
            No local hotspot drafts saved yet.
          </p>
        ) : (
          <div className="ufhd-card-list">
            {publicProjections.map((proj) => (
              <article key={proj.id} className="ufhd-checklist-item">
                <div className="ufhd-badge-row">
                  <span className="ufhd-badge ufhd-badge--sample">
                    Local Redacted Preview · Not Published
                  </span>
                  {proj.redactionApplied && (
                    <span className="ufhd-badge ufhd-badge--aging">
                      <Lock size={13} aria-hidden="true" />
                      Redacted ({proj.redactedCategories.join(', ')})
                    </span>
                  )}
                  {proj.privateNotesExcluded && (
                    <span className="ufhd-badge">Private note excluded</span>
                  )}
                </div>
                {proj.visibility === 'blocked_sensitive' ? (
                  <p className="ufhd-error-text">{proj.blockedReasons.join(' ')}</p>
                ) : (
                  <>
                    <h3 style={{ margin: '0.2rem 0' }}>{proj.title}</h3>
                    <p className="ufhd-muted" style={{ margin: '0.15rem 0' }}>
                      {proj.wardArea} · {proj.coarseLandmark} · Observed {proj.observedDate}
                    </p>
                    <p style={{ margin: '0.35rem 0 0' }}>{proj.observationSummary}</p>
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function LocalDraftAndExportPanel({
  draftForm,
  draftErrors,
  draftSensitiveScan,
  onDraftFieldChange,
  onSaveDraft,
  localDrafts,
  publicProjections,
  onDeleteDraft,
  evidenceResult,
  onCheckEvidenceFile,
  exportText,
  exportAcknowledged,
  onToggleAcknowledge,
  exportGate,
  onCopyExport,
  onDownloadExport,
  onPrintExport,
  exportFeedback,
}) {
  return (
    <div className="ufhd-panel">
      <div className="ufhd-banner ufhd-banner--warn">
        <Lock size={18} aria-hidden="true" />
        <span>
          <strong>Private local preparation only.</strong> Drafts are stored in your browser and
          are <strong>NOT sent to any government department or published publicly</strong>. Do not
          enter passwords, OTPs, Aadhaar, phone numbers, UPI IDs, exact GPS coordinates, house
          numbers, or private citizen names.
        </span>
      </div>

      <section className="ufhd-card" aria-labelledby="ufhd-draft-heading">
        <h2 id="ufhd-draft-heading">Save a Local Hotspot Observation Draft</h2>
        {draftSensitiveScan.hasSensitiveData && (
          <div
            className={`ufhd-banner ${
              draftSensitiveScan.hasBlockingData ? 'ufhd-banner--danger' : 'ufhd-banner--warn'
            }`}
            role="alert"
            style={{ marginBottom: '0.85rem' }}
          >
            <ShieldAlert size={18} aria-hidden="true" />
            <div>
              <strong>Sensitive details detected in your draft:</strong>{' '}
              {draftSensitiveScan.findings.map((f) => f.label).join(', ')}. Public/redacted
              previews and exports will redact or block these details automatically. Remove them
              before saving if unnecessary.
            </div>
          </div>
        )}

        {Object.keys(draftErrors).length > 0 && (
          <div className="ufhd-banner ufhd-banner--danger" role="alert" style={{ marginBottom: '0.85rem' }}>
            <XCircle size={18} aria-hidden="true" />
            <div>
              <strong>Please fix {Object.keys(draftErrors).length} validation issue(s):</strong>
              <ul className="ufhd-list-compact">
                {Object.values(draftErrors).map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <form onSubmit={onSaveDraft} noValidate className="ufhd-form-grid">
          <div className="ufhd-field ufhd-field--full">
            <label htmlFor="ufhd-draft-title">Short hotspot title</label>
            <input
              id="ufhd-draft-title"
              className="ufhd-input"
              value={draftForm.title}
              onChange={(e) => onDraftFieldChange('title', e.target.value)}
              placeholder="e.g. Stormwater grate blocked near bus depot road"
              aria-invalid={Boolean(draftErrors.title)}
              aria-describedby={draftErrors.title ? 'ufhd-draft-title-err' : undefined}
            />
            {draftErrors.title && (
              <p id="ufhd-draft-title-err" className="ufhd-error-text">
                {draftErrors.title}
              </p>
            )}
          </div>

          <div className="ufhd-field">
            <label htmlFor="ufhd-draft-jurisdiction">Jurisdiction</label>
            <select
              id="ufhd-draft-jurisdiction"
              className="ufhd-select"
              value={draftForm.jurisdictionId}
              onChange={(e) => onDraftFieldChange('jurisdictionId', e.target.value)}
              aria-invalid={Boolean(draftErrors.jurisdictionId)}
            >
              {JURISDICTION_PROFILES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
              <option value="unsure_overlap">Unsure / Overlapping boundary</option>
            </select>
          </div>

          <div className="ufhd-field">
            <label htmlFor="ufhd-draft-category">Issue category</label>
            <select
              id="ufhd-draft-category"
              className="ufhd-select"
              value={draftForm.issueCategory}
              onChange={(e) => onDraftFieldChange('issueCategory', e.target.value)}
            >
              {ISSUE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ufhd-field">
            <label htmlFor="ufhd-draft-ward">Ward, zone, or general locality</label>
            <input
              id="ufhd-draft-ward"
              className="ufhd-input"
              value={draftForm.wardArea}
              onChange={(e) => onDraftFieldChange('wardArea', e.target.value)}
              placeholder="e.g. Ward East Zone (coarse area)"
              aria-invalid={Boolean(draftErrors.wardArea)}
              aria-describedby={draftErrors.wardArea ? 'ufhd-draft-ward-err' : undefined}
            />
            {draftErrors.wardArea && (
              <p id="ufhd-draft-ward-err" className="ufhd-error-text">
                {draftErrors.wardArea}
              </p>
            )}
          </div>

          <div className="ufhd-field">
            <label htmlFor="ufhd-draft-date">Observed date</label>
            <input
              id="ufhd-draft-date"
              type="date"
              className="ufhd-input"
              value={draftForm.observedDate}
              onChange={(e) => onDraftFieldChange('observedDate', e.target.value)}
              aria-invalid={Boolean(draftErrors.observedDate)}
              aria-describedby={draftErrors.observedDate ? 'ufhd-draft-date-err' : undefined}
            />
            {draftErrors.observedDate && (
              <p id="ufhd-draft-date-err" className="ufhd-error-text">
                {draftErrors.observedDate}
              </p>
            )}
          </div>

          <div className="ufhd-field ufhd-field--full">
            <label htmlFor="ufhd-draft-landmark">
              Public landmark / road stretch (avoid house numbers or exact GPS)
            </label>
            <input
              id="ufhd-draft-landmark"
              className="ufhd-input"
              value={draftForm.landmark}
              onChange={(e) => onDraftFieldChange('landmark', e.target.value)}
              placeholder="e.g. Approach road opposite municipal library junction"
              aria-invalid={Boolean(draftErrors.landmark)}
              aria-describedby={draftErrors.landmark ? 'ufhd-draft-landmark-err' : undefined}
            />
            {draftErrors.landmark && (
              <p id="ufhd-draft-landmark-err" className="ufhd-error-text">
                {draftErrors.landmark}
              </p>
            )}
          </div>

          <div className="ufhd-field">
            <label htmlFor="ufhd-draft-severity">Severity</label>
            <select
              id="ufhd-draft-severity"
              className="ufhd-select"
              value={draftForm.severity}
              onChange={(e) => onDraftFieldChange('severity', e.target.value)}
            >
              {SEVERITY_LEVELS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ufhd-field">
            <label htmlFor="ufhd-draft-depth">Observed depth (from safe distance)</label>
            <select
              id="ufhd-draft-depth"
              className="ufhd-select"
              value={draftForm.waterDepthBand}
              onChange={(e) => onDraftFieldChange('waterDepthBand', e.target.value)}
            >
              {WATER_DEPTH_BANDS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ufhd-field">
            <label htmlFor="ufhd-draft-recurrence">Recurrence</label>
            <select
              id="ufhd-draft-recurrence"
              className="ufhd-select"
              value={draftForm.recurrence}
              onChange={(e) => onDraftFieldChange('recurrence', e.target.value)}
            >
              {RECURRENCE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ufhd-field ufhd-field--full">
            <label htmlFor="ufhd-draft-summary">
              Road / drain observation summary (public-safe facts only)
            </label>
            <textarea
              id="ufhd-draft-summary"
              className="ufhd-textarea"
              value={draftForm.observationSummary}
              onChange={(e) => onDraftFieldChange('observationSummary', e.target.value)}
              placeholder="Describe duration of pooling, blocked inlet conditions, or whether foul odour was noticed."
              aria-invalid={Boolean(draftErrors.observationSummary)}
              aria-describedby={draftErrors.observationSummary ? 'ufhd-draft-summary-err' : undefined}
            />
            {draftErrors.observationSummary && (
              <p id="ufhd-draft-summary-err" className="ufhd-error-text">
                {draftErrors.observationSummary}
              </p>
            )}
          </div>

          <div className="ufhd-field ufhd-field--full">
            <label htmlFor="ufhd-draft-private">
              Private local note (optional — excluded from redacted preview &amp; exports)
            </label>
            <textarea
              id="ufhd-draft-private"
              className="ufhd-textarea"
              value={draftForm.privateNotes}
              onChange={(e) => onDraftFieldChange('privateNotes', e.target.value)}
              placeholder="For your eyes only, e.g. prior municipal ticket reference reminder."
              aria-invalid={Boolean(draftErrors.privateNotes)}
            />
            {draftErrors.privateNotes && (
              <p className="ufhd-error-text">{draftErrors.privateNotes}</p>
            )}
          </div>

          <div className="ufhd-field ufhd-field--full">
            <div className="ufhd-btn-row">
              <button type="submit" className="ufhd-btn ufhd-btn--primary">
                <Lock size={15} aria-hidden="true" />
                Save local draft (not submitted)
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="ufhd-card" aria-labelledby="ufhd-evidence-check-heading">
        <h2 id="ufhd-evidence-check-heading">Optional Attachment Metadata Safety Check</h2>
        <p className="ufhd-muted">
          Check whether a photo or PDF you plan to upload later on an official portal matches
          common format/size limits. <strong>No file bytes are uploaded or saved.</strong>
        </p>
        <div className="ufhd-field" style={{ maxWidth: 420 }}>
          <label htmlFor="ufhd-evidence-file">Inspect a file locally (optional)</label>
          <input
            id="ufhd-evidence-file"
            type="file"
            className="ufhd-input"
            onChange={(e) => onCheckEvidenceFile(e.target.files?.[0] || null)}
          />
        </div>
        {evidenceResult && (
          <div style={{ marginTop: '0.65rem' }}>
            {evidenceResult.valid ? (
              <div className="ufhd-banner">
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>
                  Metadata check passed for <strong>{evidenceResult.sanitizedName}</strong>.
                </span>
              </div>
            ) : (
              <div className="ufhd-banner ufhd-banner--danger" role="alert">
                <XCircle size={16} aria-hidden="true" />
                <ul className="ufhd-list-compact" style={{ margin: 0 }}>
                  {evidenceResult.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
            <ul className="ufhd-list-compact ufhd-muted">
              {evidenceResult.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {localDrafts.length > 0 && (
        <section className="ufhd-card" aria-labelledby="ufhd-saved-drafts-heading">
          <h2 id="ufhd-saved-drafts-heading">Saved Local Drafts ({localDrafts.length})</h2>
          <div className="ufhd-card-list">
            {localDrafts.map((draft, idx) => {
              const proj = publicProjections[idx];
              return (
                <article key={draft.id} className="ufhd-checklist-item">
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      alignItems: 'center',
                    }}
                  >
                    <strong>{proj?.title || draft.title}</strong>
                    <button
                      type="button"
                      className="ufhd-btn ufhd-btn--danger"
                      onClick={() => onDeleteDraft(draft.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                  <p className="ufhd-muted" style={{ margin: '0.25rem 0' }}>
                    {proj?.wardArea} · {proj?.coarseLandmark} · {draft.observedDate}
                  </p>
                  {draft.privateNotes && (
                    <details className="ufhd-details" style={{ marginTop: '0.35rem' }}>
                      <summary>View private local note (excluded from preview &amp; export)</summary>
                      <p className="ufhd-muted" style={{ marginTop: '0.35rem' }}>
                        {draft.privateNotes}
                      </p>
                    </details>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="ufhd-card" aria-labelledby="ufhd-export-heading">
        <h2 id="ufhd-export-heading">Privacy-Gated Redacted Summary Export</h2>
        <p className="ufhd-muted">
          Includes your routing result, official source links, freshness dates, checklist status,
          and redacted preview of the latest local draft (if safe). Private notes are always
          excluded.
        </p>
        <pre className="ufhd-export-preview" aria-label="Redacted summary export preview">
          {exportText}
        </pre>

        <label className="ufhd-checkbox-label" style={{ marginTop: '0.75rem' }}>
          <input
            type="checkbox"
            checked={exportAcknowledged}
            onChange={(e) => onToggleAcknowledge(e.target.checked)}
          />
          <span>
            I reviewed this summary for personal details and understand it is{' '}
            <strong>NOT submitted to any government authority</strong>.
          </span>
        </label>

        {!exportGate.allowed && (
          <div className="ufhd-banner ufhd-banner--warn" style={{ marginTop: '0.65rem' }}>
            <AlertTriangle size={16} aria-hidden="true" />
            <ul className="ufhd-list-compact" style={{ margin: 0 }}>
              {exportGate.blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="ufhd-btn-row" style={{ marginTop: '0.8rem' }}>
          <button
            type="button"
            className="ufhd-btn ufhd-btn--primary"
            disabled={!exportGate.allowed}
            onClick={onCopyExport}
          >
            <Copy size={15} aria-hidden="true" />
            Copy summary
          </button>
          <button
            type="button"
            className="ufhd-btn"
            disabled={!exportGate.allowed}
            onClick={onDownloadExport}
          >
            <Download size={15} aria-hidden="true" />
            Download .txt
          </button>
          <button
            type="button"
            className="ufhd-btn"
            disabled={!exportGate.allowed}
            onClick={onPrintExport}
          >
            <Printer size={15} aria-hidden="true" />
            Print summary
          </button>
        </div>
        {exportFeedback && (
          <p className="ufhd-muted" role="status" style={{ marginTop: '0.5rem' }}>
            {exportFeedback}
          </p>
        )}
      </section>
    </div>
  );
}

export function ProcessAndEscalationPanel({ routeResult }) {
  return (
    <div className="ufhd-panel">
      <section className="ufhd-card" aria-labelledby="ufhd-stages-heading">
        <h2 id="ufhd-stages-heading">Official Process Stages &amp; Status Explanations</h2>
        <p className="ufhd-muted">
          Statuses below explain typical public grievance stages. Exact SLA timelines and portal
          labels vary by state and municipality — verify directly on the linked official portal.
        </p>
        <ol className="ufhd-stage-list">
          {routeResult.stages.map((stage) => (
            <li
              key={stage.id}
              className={`ufhd-stage ${stage.isCurrentFocus ? 'ufhd-stage--active' : ''}`}
            >
              <div className="ufhd-badge-row">
                <span className="ufhd-badge">Stage {stage.step}</span>
                <span className="ufhd-badge">{stage.code}</span>
                {stage.isCurrentFocus && (
                  <span className="ufhd-badge ufhd-badge--fresh">Current focus from workflow</span>
                )}
                {stage.source && <FreshnessBadge freshness={stage.source.freshness} />}
              </div>
              <h3 style={{ margin: '0.15rem 0 0.3rem' }}>{stage.label}</h3>
              <p style={{ margin: '0 0 0.3rem' }}>{stage.meaning}</p>
              <p className="ufhd-muted" style={{ margin: '0 0 0.25rem' }}>
                <strong>What you can do:</strong> {stage.residentAction}
              </p>
              <p className="ufhd-muted" style={{ margin: 0 }}>
                <strong>Caveat:</strong> {stage.caveat}{' '}
                {stage.source?.sourceUrl && (
                  <a
                    className="ufhd-link"
                    href={stage.source.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Official portal ({stage.source.lastVerifiedDate || 'date missing'})
                  </a>
                )}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="ufhd-card" aria-labelledby="ufhd-escalation-heading">
        <h2 id="ufhd-escalation-heading">Safe Escalation Options</h2>
        <p className="ufhd-muted">
          Escalate proportionally using saved acknowledgement numbers kept privately. Remember:
          Civic Help Setu is not a government escalation office or emergency dispatch line.
        </p>
        <div className="ufhd-card-list" style={{ marginTop: '0.75rem' }}>
          {routeResult.escalationOptions.map((opt) => (
            <article key={opt.id} className="ufhd-checklist-item">
              <div className="ufhd-badge-row">
                <span className="ufhd-badge">{opt.tier}</span>
                {opt.source && <FreshnessBadge freshness={opt.source.freshness} />}
              </div>
              <h3 style={{ margin: '0.15rem 0 0.3rem' }}>{opt.title}</h3>
              <p style={{ margin: '0 0 0.3rem' }}>
                <strong>When to use:</strong> {opt.whenToUse}
              </p>
              <p className="ufhd-muted" style={{ margin: '0 0 0.35rem' }}>
                <strong>Safeguard:</strong> {opt.safeguard}
              </p>
              {opt.source?.sourceUrl ? (
                <p style={{ margin: 0, fontSize: '0.86rem' }}>
                  <strong>Source:</strong> {opt.source.issuingAuthority} ({opt.source.ruleOrNoticeVersion}, verified{' '}
                  {opt.source.lastVerifiedDate || 'date missing'}) —{' '}
                  <a
                    className="ufhd-link"
                    href={opt.source.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {opt.source.sourceUrl}
                  </a>
                </p>
              ) : (
                <p className="ufhd-muted" style={{ margin: 0 }}>
                  Official URL unavailable — confirm locally.
                </p>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function SourcesAndCorrectionsPanel({
  allSources,
  filteredSources,
  sourceFilters,
  onSourceFilterChange,
  onResetSourceFilters,
  onDownloadCsv,
  onFlagSource,
  correctionForm,
  correctionErrors,
  onCorrectionFieldChange,
  onSubmitCorrection,
  corrections,
  onDeleteCorrection,
}) {
  return (
    <div className="ufhd-panel">
      <section className="ufhd-card" aria-labelledby="ufhd-sources-heading">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: '0.6rem',
            alignItems: 'center',
            marginBottom: '0.75rem',
          }}
        >
          <h2 id="ufhd-sources-heading" style={{ margin: 0 }}>
            Official Sources, Versions &amp; Freshness Audit ({filteredSources.length})
          </h2>
          <button type="button" className="ufhd-btn" onClick={onDownloadCsv}>
            <Download size={15} aria-hidden="true" />
            Export source audit CSV
          </button>
        </div>

        <div className="ufhd-filters" style={{ marginBottom: '0.85rem' }}>
          <div className="ufhd-field">
            <label htmlFor="ufhd-src-search">Search authority, state, or rule</label>
            <input
              id="ufhd-src-search"
              type="search"
              className="ufhd-input"
              placeholder="e.g. BBMP, RTI, WRD, conflict"
              value={sourceFilters.query}
              onChange={(e) => onSourceFilterChange('query', e.target.value)}
            />
          </div>
          <div className="ufhd-field">
            <label htmlFor="ufhd-src-level">Authority level</label>
            <select
              id="ufhd-src-level"
              className="ufhd-select"
              value={sourceFilters.authorityLevel}
              onChange={(e) => onSourceFilterChange('authorityLevel', e.target.value)}
            >
              <option value="all">All levels</option>
              <option value="central">Central</option>
              <option value="state">State</option>
              <option value="district">District</option>
              <option value="local_body">Local Body (ULB)</option>
            </select>
          </div>
          <div className="ufhd-field">
            <label htmlFor="ufhd-src-status">Freshness / completeness</label>
            <select
              id="ufhd-src-status"
              className="ufhd-select"
              value={sourceFilters.statusFilter}
              onChange={(e) => onSourceFilterChange('statusFilter', e.target.value)}
            >
              <option value="all">All records</option>
              <option value="needs_attention">Needs attention (all flagged)</option>
              <option value="fresh">Verified / Fresh</option>
              <option value="aging">Aging</option>
              <option value="outdated">Outdated / Stale</option>
              <option value="conflicting">Conflicting</option>
              <option value="incomplete">Incomplete</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
          <div>
            <button type="button" className="ufhd-btn" onClick={onResetSourceFilters}>
              <RotateCcw size={15} aria-hidden="true" />
              Reset filters
            </button>
          </div>
        </div>

        {filteredSources.length === 0 ? (
          <div className="ufhd-state-box">
            <p style={{ marginTop: 0 }}>
              <strong>No official sources match those filters.</strong>
            </p>
            <button type="button" className="ufhd-btn" onClick={onResetSourceFilters}>
              Reset source filters
            </button>
          </div>
        ) : (
          <div className="ufhd-card-list">
            {filteredSources.map((src) => (
              <article key={src.id} className="ufhd-checklist-item">
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    alignItems: 'center',
                    marginBottom: '0.4rem',
                  }}
                >
                  <h3 style={{ margin: 0 }}>
                    {src.title} <span className="ufhd-muted">({src.id})</span>
                  </h3>
                  <button
                    type="button"
                    className="ufhd-btn"
                    onClick={() => onFlagSource(src.id)}
                  >
                    <Flag size={14} aria-hidden="true" />
                    Flag / report correction
                  </button>
                </div>
                <p className="ufhd-muted" style={{ margin: '0 0 0.45rem' }}>
                  {src.summary}
                </p>
                <SourceMetadataBlock source={src} />
                {src.missingFields?.length > 0 && (
                  <p className="ufhd-muted" style={{ margin: '0.4rem 0 0' }}>
                    <strong>Missing fields:</strong> {src.missingFields.join(', ')}
                  </p>
                )}
                {src.versionHistory?.length > 0 && (
                  <details className="ufhd-details" style={{ marginTop: '0.45rem' }}>
                    <summary>Version history ({src.versionHistory.length})</summary>
                    <ul className="ufhd-list-compact ufhd-muted">
                      {src.versionHistory.map((v) => (
                        <li key={`${src.id}-${v.version}-${v.date}`}>
                          <strong>{v.version}</strong> ({v.date}): {v.note}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="ufhd-card" aria-labelledby="ufhd-correction-heading">
        <h2 id="ufhd-correction-heading">Report Outdated, Conflicting, or Wrong Information</h2>
        <p className="ufhd-muted">
          Correction reports are queued <strong>locally only</strong> for review reference. They{' '}
          <strong>never mutate official records directly</strong> and are not transmitted to any
          government server. Detected personal details are redacted before queuing.
        </p>

        {Object.keys(correctionErrors).length > 0 && (
          <div className="ufhd-banner ufhd-banner--danger" role="alert" style={{ marginBottom: '0.75rem' }}>
            <XCircle size={18} aria-hidden="true" />
            <ul className="ufhd-list-compact" style={{ margin: 0 }}>
              {Object.values(correctionErrors).map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={onSubmitCorrection} noValidate className="ufhd-form-grid">
          <div className="ufhd-field">
            <label htmlFor="ufhd-corr-target">Source record</label>
            <select
              id="ufhd-corr-target"
              className="ufhd-select"
              value={correctionForm.targetRecordId}
              onChange={(e) => onCorrectionFieldChange('targetRecordId', e.target.value)}
              aria-invalid={Boolean(correctionErrors.targetRecordId)}
            >
              <option value="">Select a record</option>
              {allSources.map((src) => (
                <option key={src.id} value={src.id}>
                  {src.id} — {src.title}
                </option>
              ))}
            </select>
          </div>
          <div className="ufhd-field">
            <label htmlFor="ufhd-corr-type">Discrepancy type</label>
            <select
              id="ufhd-corr-type"
              className="ufhd-select"
              value={correctionForm.issueType}
              onChange={(e) => onCorrectionFieldChange('issueType', e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="ufhd-field ufhd-field--full">
            <label htmlFor="ufhd-corr-url">
              Suggested official replacement URL (optional, HTTPS .gov.in/.nic.in only)
            </label>
            <input
              id="ufhd-corr-url"
              type="url"
              className="ufhd-input"
              placeholder="https://portal.mcgm.gov.in/"
              value={correctionForm.suggestedOfficialUrl}
              onChange={(e) => onCorrectionFieldChange('suggestedOfficialUrl', e.target.value)}
              aria-invalid={Boolean(correctionErrors.suggestedOfficialUrl)}
            />
          </div>
          <div className="ufhd-field ufhd-field--full">
            <label htmlFor="ufhd-corr-summary">What should maintainers verify?</label>
            <textarea
              id="ufhd-corr-summary"
              className="ufhd-textarea"
              placeholder="Describe the outdated notice, overlapping agency, or broken link without personal details."
              value={correctionForm.summary}
              onChange={(e) => onCorrectionFieldChange('summary', e.target.value)}
              aria-invalid={Boolean(correctionErrors.summary)}
            />
          </div>
          <div className="ufhd-field ufhd-field--full">
            <div className="ufhd-btn-row">
              <button type="submit" className="ufhd-btn ufhd-btn--primary">
                <Flag size={15} aria-hidden="true" />
                Queue local correction report
              </button>
            </div>
          </div>
        </form>

        {corrections.length > 0 && (
          <div style={{ marginTop: '1rem' }}>
            <h3>Local Correction Queue ({corrections.length})</h3>
            <div className="ufhd-card-list">
              {corrections.map((item) => (
                <article key={item.id} className="ufhd-checklist-item">
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                    }}
                  >
                    <div className="ufhd-badge-row" style={{ marginBottom: 0 }}>
                      <span className="ufhd-badge">{item.targetRecordId}</span>
                      <span className="ufhd-badge ufhd-badge--aging">
                        Queued locally (not sent)
                      </span>
                      {item.redactionApplied && (
                        <span className="ufhd-badge ufhd-badge--conflicting">
                          Redacted ({item.redactedCategories.join(', ')})
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="ufhd-btn ufhd-btn--danger"
                      onClick={() => onDeleteCorrection(item.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                  <p style={{ margin: '0.45rem 0 0' }}>{item.summary}</p>
                  {item.suggestedOfficialUrl && (
                    <p className="ufhd-muted" style={{ margin: '0.2rem 0 0' }}>
                      Suggested URL: {item.suggestedOfficialUrl}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
