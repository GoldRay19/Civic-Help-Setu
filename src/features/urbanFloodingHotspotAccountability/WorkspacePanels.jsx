/**
 * @file WorkspacePanels.jsx
 * @description Modular accessible UI panels for Issue #6875:
 *  - GuidedRoutingPanel
 *  - AccountabilityDashboardPanel
 *  - PrivateDraftPanel
 *  - SourcesAndErrorReportPanel
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CORRECTION_ISSUE_TYPES,
  DRAIN_OWNERSHIP_OPTIONS,
  FRESHNESS_LIMITS_DAYS,
  FRESHNESS_STATUSES,
  HOTSPOT_CATEGORIES,
  LOCAL_STATUS_KEYS,
  RECURRENCE_PATTERNS,
  SEVERITY_LEVELS,
} from './schema.js';
import {
  HOTSPOT_CATEGORY_META,
  LOCAL_STATUS_META,
  OWNERSHIP_META,
  RECURRENCE_META,
  SEVERITY_META,
  STATE_PROFILES,
} from './catalog.js';
import { detectSensitivePatterns, sanitizeFilename } from './privacy.js';
import {
  buildCorrectionReportDraft,
  buildRedactedDraftSummary,
  computeAccountabilitySummary,
  createLocalHotspotDraft,
  exportDraftsAsJson,
  exportRecordsAsCsv,
  filterDashboardRecords,
} from './engine.js';

const TIER_LABELS = Object.freeze({
  local_body: 'Local Body / Municipal',
  district: 'District / DDMA',
  state: 'State / UT',
  institutional: 'Institutional Asset Owner (Highway / Rail / Authority)',
  central: 'Central / National Reference',
});

const CORRECTION_LABELS = Object.freeze({
  outdated_link_or_date: 'Outdated link or verification date',
  wrong_jurisdiction_or_owner: 'Wrong jurisdiction or drain owner',
  missing_official_source: 'Missing official source portal',
  conflicting_rule_or_notice: 'Conflicting rule or notice',
  broken_or_unavailable_portal: 'Broken or unavailable portal',
  privacy_or_safety_concern: 'Privacy or safety concern',
});

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = sanitizeFilename(filename);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return true;
}

export function SourceCard({ source, freshnessLabels, isOffline = false }) {
  const status = source.freshness?.status || 'missing';
  const safeUrl = source.freshness?.safeUrl;
  const label = freshnessLabels?.[status] || status;

  return (
    <li className="ufha-card" data-source-id={source.id}>
      <div className="ufha-badge-row">
        <span className={`ufha-badge ufha-badge--${status}`}>{label}</span>
        <span className="ufha-badge">{TIER_LABELS[source.tier] || source.tier}</span>
        <span className="ufha-badge">{source.id}</span>
        {source.dataCompleteness && (
          <span className="ufha-badge">Completeness: {source.dataCompleteness}</span>
        )}
      </div>

      <h3>{source.title}</h3>
      <p>{source.summary}</p>

      <dl className="ufha-meta">
        <div>
          <dt>Issuing authority</dt>
          <dd>{source.issuingAuthority}</dd>
        </div>
        <div>
          <dt>Applicable geography</dt>
          <dd>{source.applicableGeography}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Missing (unverified)'}</dd>
        </div>
        <div>
          <dt>Rule / notice version</dt>
          <dd>{source.ruleOrNoticeVersion}</dd>
        </div>
        <div>
          <dt>Fees / deadlines</dt>
          <dd>
            {source.feesNote} · {source.deadlineNote}
          </dd>
        </div>
        <div>
          <dt>Official source URL</dt>
          <dd>
            {safeUrl ? (
              <a
                className="ufha-link"
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {safeUrl}
                {isOffline ? ' (requires internet)' : ''}
              </a>
            ) : (
              <span>Not linked — verify official site directly</span>
            )}
          </dd>
        </div>
      </dl>

      <p className="ufha-muted">{source.freshness?.explanation}</p>
      {source.conflictNote && (
        <div className="ufha-banner ufha-banner--warning" role="note">
          <strong>Overlap / conflict disclosure</strong>
          {source.conflictNote}
        </div>
      )}
      {source.missingFields?.length > 0 && (
        <p className="ufha-muted">
          Incomplete fields noted: {source.missingFields.join(', ')}
        </p>
      )}
    </li>
  );
}

export function GuidedRoutingPanel({
  routingPlan,
  stateCode,
  localBodyId,
  category,
  drainOwnership,
  recurrence,
  severity,
  onChangeState,
  onChangeLocalBody,
  onChangeCategory,
  onChangeOwnership,
  onChangeRecurrence,
  onChangeSeverity,
  checkedPrepIds,
  onTogglePrep,
  freshnessLabels,
  isOffline,
}) {
  const localBodies = routingPlan.stateProfile.localBodies || [];

  return (
    <div className="ufha-panel">
      <div
        className={`ufha-banner ${routingPlan.safetyBanner.urgent ? 'ufha-banner--danger' : 'ufha-banner--info'}`}
        role={routingPlan.safetyBanner.urgent ? 'alert' : 'note'}
      >
        <strong>{routingPlan.safetyBanner.title}</strong>
        {routingPlan.safetyBanner.message}
      </div>

      <section className="ufha-card" aria-labelledby="ufha-decisions-heading">
        <h2 id="ufha-decisions-heading">1. Jurisdiction &amp; Incident Decision Points</h2>
        <p className="ufha-muted">
          Rules, portals, and drain ownership vary across states and local bodies. No single
          jurisdiction’s rules are applied universally.
        </p>

        <div className="ufha-grid">
          <label className="ufha-field" htmlFor="ufha-state">
            State / Union Territory
            <select
              id="ufha-state"
              className="ufha-select"
              value={stateCode}
              onChange={(e) => onChangeState(e.target.value)}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>

          <label className="ufha-field" htmlFor="ufha-local-body">
            Local body / zone
            <select
              id="ufha-local-body"
              className="ufha-select"
              value={localBodyId || localBodies[0]?.id || ''}
              onChange={(e) => onChangeLocalBody(e.target.value)}
            >
              {localBodies.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </label>

          <label className="ufha-field" htmlFor="ufha-category">
            Hotspot / drainage issue type
            <select
              id="ufha-category"
              className="ufha-select"
              value={category}
              onChange={(e) => onChangeCategory(e.target.value)}
            >
              {HOTSPOT_CATEGORIES.map((key) => (
                <option key={key} value={key}>
                  {HOTSPOT_CATEGORY_META[key].label}
                </option>
              ))}
            </select>
          </label>

          <label className="ufha-field" htmlFor="ufha-ownership">
            Apparent road / drain owner
            <select
              id="ufha-ownership"
              className="ufha-select"
              value={drainOwnership}
              onChange={(e) => onChangeOwnership(e.target.value)}
            >
              {DRAIN_OWNERSHIP_OPTIONS.map((key) => (
                <option key={key} value={key}>
                  {OWNERSHIP_META[key]}
                </option>
              ))}
            </select>
          </label>

          <label className="ufha-field" htmlFor="ufha-recurrence">
            Recurrence pattern
            <select
              id="ufha-recurrence"
              className="ufha-select"
              value={recurrence}
              onChange={(e) => onChangeRecurrence(e.target.value)}
            >
              {RECURRENCE_PATTERNS.map((key) => (
                <option key={key} value={key}>
                  {RECURRENCE_META[key]}
                </option>
              ))}
            </select>
          </label>

          <label className="ufha-field" htmlFor="ufha-severity">
            Observed safety severity
            <select
              id="ufha-severity"
              className="ufha-select"
              value={severity}
              onChange={(e) => onChangeSeverity(e.target.value)}
            >
              {SEVERITY_LEVELS.map((key) => (
                <option key={key} value={key}>
                  {SEVERITY_META[key]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="ufha-banner ufha-banner--info" style={{ marginTop: '1rem', marginBottom: 0 }}>
          <strong>Likely routing path</strong>
          <p style={{ margin: '0.25rem 0' }}>{routingPlan.primaryAuthoritySummary}</p>
          <p className="ufha-muted" style={{ margin: 0 }}>
            {routingPlan.stateProfile.ownershipNote}
          </p>
        </div>

        {routingPlan.uncertaintyFlags.map((flag) => (
          <div
            key={flag.code}
            className={`ufha-banner ${flag.severity === 'warning' ? 'ufha-banner--warning' : 'ufha-banner--info'}`}
            style={{ marginTop: '0.75rem', marginBottom: 0 }}
            role="note"
          >
            <strong>Data certainty disclosure</strong>
            {flag.message}
          </div>
        ))}
      </section>

      <section className="ufha-card" aria-labelledby="ufha-prep-heading">
        <h2 id="ufha-prep-heading">2. Document &amp; Safe Evidence Preparation</h2>
        <p className="ufha-muted">
          Checklist ticks save only in this browser. Camera photos may contain hidden EXIF/GPS
          location data — strip metadata and avoid faces, number plates, or house doors before
          submitting externally.
        </p>
        <ul className="ufha-checklist">
          {routingPlan.preparationChecklist.map((item) => {
            const checked = checkedPrepIds.includes(item.id);
            return (
              <li key={item.id}>
                <label htmlFor={`prep-${item.id}`}>
                  <input
                    id={`prep-${item.id}`}
                    type="checkbox"
                    checked={checked}
                    onChange={() => onTogglePrep(item.id)}
                  />
                  <span>
                    <strong>
                      {item.label}
                      {item.required ? ' (Recommended)' : ''}
                    </strong>
                    <br />
                    <span className="ufha-muted">{item.reason}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="ufha-card" aria-labelledby="ufha-stages-heading">
        <h2 id="ufha-stages-heading">3. Official Process Stages &amp; Status Meanings</h2>
        <p className="ufha-muted">
          Resident preparation steps are separated from official authority stages so Civic Help
          Setu never appears to submit, inspect, or approve a government action.
        </p>
        <ul className="ufha-list">
          {routingPlan.processStages.map((stage) => (
            <li key={stage.id} className="ufha-card" style={{ padding: '0.85rem' }}>
              <div className="ufha-badge-row">
                <span className={`ufha-badge ${stage.actor === 'official' ? 'ufha-badge--aging' : 'ufha-badge--verified'}`}>
                  {stage.actor === 'official' ? 'Official authority stage' : 'Resident preparation'}
                </span>
              </div>
              <h3>{stage.title}</h3>
              <p style={{ margin: 0 }}>{stage.description}</p>
            </li>
          ))}
        </ul>
        <h3 style={{ marginTop: '1rem' }}>Local tracking status explanations</h3>
        <dl className="ufha-meta">
          {LOCAL_STATUS_KEYS.map((key) => (
            <div key={key}>
              <dt>{LOCAL_STATUS_META[key].label}</dt>
              <dd style={{ fontWeight: 400 }}>{LOCAL_STATUS_META[key].meaning}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="ufha-card" aria-labelledby="ufha-sources-inline-heading">
        <h2 id="ufha-sources-inline-heading">
          4. Official Sources by Tier (Reference date: {routingPlan.referenceDate})
        </h2>
        {['local_body', 'district', 'state', 'institutional', 'central'].map((tier) => {
          const items = routingPlan.tieredSources[tier] || [];
          if (items.length === 0) return null;
          return (
            <div key={tier} style={{ marginTop: '1rem' }}>
              <h3>{TIER_LABELS[tier]}</h3>
              <ul className="ufha-list">
                {items.map((src) => (
                  <SourceCard
                    key={src.id}
                    source={src}
                    freshnessLabels={freshnessLabels}
                    isOffline={isOffline}
                  />
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      <section className="ufha-card" aria-labelledby="ufha-escalation-heading">
        <h2 id="ufha-escalation-heading">5. Safe Escalation Ladder</h2>
        <ol style={{ paddingLeft: '1.25rem', display: 'grid', gap: '0.65rem', margin: 0 }}>
          {routingPlan.escalationLadder.map((step) => (
            <li key={step.step}>
              <strong>{step.level}</strong> — {step.whenToUse}{' '}
              {step.officialRef.startsWith('https://') ? (
                <a
                  className="ufha-link"
                  href={step.officialRef}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {step.officialRef}
                </a>
              ) : (
                <span className="ufha-muted">({step.officialRef})</span>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="ufha-card" aria-labelledby="ufha-companion-heading">
        <h2 id="ufha-companion-heading">Related Civic Help Setu Guides</h2>
        <ul className="ufha-companion-links">
          {routingPlan.companionRoutes.map((route) => (
            <li key={route.path}>
              <Link className="ufha-link" to={route.path}>
                {route.label}
              </Link>
              <p className="ufha-muted" style={{ margin: '0.2rem 0 0' }}>
                {route.purpose}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function AccountabilityDashboardPanel({
  publicRecords,
  localDraftCount,
  freshnessLabels,
  isOffline,
}) {
  const [stateFilter, setStateFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [ownershipFilter, setOwnershipFilter] = useState('ALL');
  const [freshnessFilter, setFreshnessFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const filtered = useMemo(
    () =>
      filterDashboardRecords(publicRecords, {
        stateCode: stateFilter,
        category: categoryFilter,
        drainOwnership: ownershipFilter,
        freshnessStatus: freshnessFilter,
        search,
      }),
    [publicRecords, stateFilter, categoryFilter, ownershipFilter, freshnessFilter, search],
  );

  const summary = useMemo(() => computeAccountabilitySummary(filtered), [filtered]);

  const resetFilters = () => {
    setStateFilter('ALL');
    setCategoryFilter('ALL');
    setOwnershipFilter('ALL');
    setFreshnessFilter('ALL');
    setSearch('');
  };

  const handleExportCsv = () => {
    triggerDownload(
      'urban-flood-illustrative-dashboard.csv',
      exportRecordsAsCsv(filtered),
      'text/csv;charset=utf-8',
    );
  };

  return (
    <div className="ufha-panel">
      <div className="ufha-banner ufha-banner--info" role="note">
        <strong>Public view contains synthetic illustrative examples only</strong>
        All records below are invented sample scenarios demonstrating freshness, missing-link, and
        multi-agency handoff states. Your private local drafts ({localDraftCount} saved in this
        browser) are strictly excluded from this public dashboard view.
      </div>

      <section className="ufha-card" aria-labelledby="ufha-kpi-heading">
        <h2 id="ufha-kpi-heading">Drainage Accountability Snapshot (Filtered Synthetic View)</h2>
        <div className="ufha-kpi-grid">
          <div className="ufha-kpi">
            <span className="ufha-kpi-value">{summary.total}</span>
            <span className="ufha-kpi-label">Illustrative hotspots</span>
          </div>
          <div className="ufha-kpi">
            <span className="ufha-kpi-value">{summary.byFreshness.verified}</span>
            <span className="ufha-kpi-label">Verified linked source</span>
          </div>
          <div className="ufha-kpi">
            <span className="ufha-kpi-value">{summary.needsReverification}</span>
            <span className="ufha-kpi-label">Need re-verification / gap</span>
          </div>
          <div className="ufha-kpi">
            <span className="ufha-kpi-value">{summary.byFreshness.conflicting}</span>
            <span className="ufha-kpi-label">Conflicting ownership</span>
          </div>
          <div className="ufha-kpi">
            <span className="ufha-kpi-value">{summary.byFreshness.missing}</span>
            <span className="ufha-kpi-label">Missing official URL</span>
          </div>
        </div>
      </section>

      <section className="ufha-card" aria-labelledby="ufha-filters-heading">
        <h2 id="ufha-filters-heading">Filter Illustrative Accountability Records</h2>
        <div className="ufha-grid">
          <label className="ufha-field" htmlFor="ufha-filter-search">
            Search landmark, ID, or authority
            <input
              id="ufha-filter-search"
              type="search"
              className="ufha-input"
              placeholder="e.g., culvert, MCD, SAMPLE-MH"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label className="ufha-field" htmlFor="ufha-filter-state">
            State / UT
            <select
              id="ufha-filter-state"
              className="ufha-select"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
            >
              <option value="ALL">All states</option>
              {STATE_PROFILES.filter((s) => s.code !== 'OTHER').map((s) => (
                <option key={s.code} value={s.code}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="ufha-field" htmlFor="ufha-filter-category">
            Issue category
            <select
              id="ufha-filter-category"
              className="ufha-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="ALL">All categories</option>
              {HOTSPOT_CATEGORIES.map((k) => (
                <option key={k} value={k}>
                  {HOTSPOT_CATEGORY_META[k].label}
                </option>
              ))}
            </select>
          </label>
          <label className="ufha-field" htmlFor="ufha-filter-ownership">
            Drain ownership
            <select
              id="ufha-filter-ownership"
              className="ufha-select"
              value={ownershipFilter}
              onChange={(e) => setOwnershipFilter(e.target.value)}
            >
              <option value="ALL">All owners</option>
              {DRAIN_OWNERSHIP_OPTIONS.map((k) => (
                <option key={k} value={k}>
                  {OWNERSHIP_META[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="ufha-field" htmlFor="ufha-filter-freshness">
            Linked source freshness
            <select
              id="ufha-filter-freshness"
              className="ufha-select"
              value={freshnessFilter}
              onChange={(e) => setFreshnessFilter(e.target.value)}
            >
              <option value="ALL">All statuses</option>
              {FRESHNESS_STATUSES.map((k) => (
                <option key={k} value={k}>
                  {freshnessLabels[k] || k}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="ufha-inline-actions">
          <button type="button" className="ufha-btn" onClick={resetFilters}>
            Reset filters
          </button>
          <button type="button" className="ufha-btn" onClick={handleExportCsv} disabled={filtered.length === 0}>
            Export CSV (illustrative only)
          </button>
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          title="No illustrative hotspots match those filters"
          message="Try clearing your search or resetting the jurisdiction and freshness filters."
          actionLabel="Reset filters"
          onAction={resetFilters}
          provenanceNote="Private local drafts are intentionally excluded from this public dashboard."
        />
      ) : (
        <ul className="ufha-list" aria-label="Illustrative urban flooding hotspots">
          {filtered.map((item) => {
            const fStatus = item.freshness?.status || 'missing';
            const safeUrl = item.freshness?.safeUrl;
            return (
              <li key={item.id} className="ufha-card">
                <div className="ufha-badge-row">
                  <span className="ufha-badge">Illustrative sample</span>
                  <span className={`ufha-badge ufha-badge--${fStatus}`}>
                    Source: {freshnessLabels[fStatus] || fStatus}
                  </span>
                  <span className="ufha-badge">{item.id}</span>
                  <span className="ufha-badge">{item.stateCode}</span>
                </div>
                <h3>{item.localityLabel}</h3>
                <p>{item.drainageNote}</p>
                <dl className="ufha-meta">
                  <div>
                    <dt>Category</dt>
                    <dd>{HOTSPOT_CATEGORY_META[item.category]?.label || item.category}</dd>
                  </div>
                  <div>
                    <dt>Ownership</dt>
                    <dd>{OWNERSHIP_META[item.drainOwnership] || item.drainOwnership}</dd>
                  </div>
                  <div>
                    <dt>Accountability status</dt>
                    <dd>{item.localStatusLabel}</dd>
                  </div>
                  <div>
                    <dt>Issuing authority &amp; geography</dt>
                    <dd>
                      {item.issuingAuthority} ({item.applicableGeography})
                    </dd>
                  </div>
                  <div>
                    <dt>Last verified &amp; notice version</dt>
                    <dd>
                      {item.lastVerifiedDate || 'Missing'} · {item.ruleOrNoticeVersion}
                    </dd>
                  </div>
                  <div>
                    <dt>Official URL</dt>
                    <dd>
                      {safeUrl ? (
                        <a
                          className="ufha-link"
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {safeUrl}
                          {isOffline ? ' (offline)' : ''}
                        </a>
                      ) : (
                        <span>Missing — do not assume URL</span>
                      )}
                    </dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function PrivateDraftPanel({
  routingPlan,
  localDrafts,
  onSaveDraft,
  onDeleteDraft,
  referenceDate,
}) {
  const [localityLabel, setLocalityLabel] = useState('');
  const [approxLat, setApproxLat] = useState('');
  const [approxLon, setApproxLon] = useState('');
  const [ticketRef, setTicketRef] = useState('');
  const [observedDate, setObservedDate] = useState(referenceDate);
  const [localStatus, setLocalStatus] = useState('draft_local_only');
  const [summaryNote, setSummaryNote] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [formNotice, setFormNotice] = useState('');
  const [selectedDraftId, setSelectedDraftId] = useState(localDrafts[0]?.id || '');

  const livePiiWarnings = useMemo(
    () => detectSensitivePatterns(`${localityLabel}\n${summaryNote}`),
    [localityLabel, summaryNote],
  );

  const activeDraft = useMemo(
    () => localDrafts.find((d) => d.id === selectedDraftId) || localDrafts[0] || null,
    [localDrafts, selectedDraftId],
  );

  const previewText = useMemo(
    () => buildRedactedDraftSummary(activeDraft, routingPlan),
    [activeDraft, routingPlan],
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = createLocalHotspotDraft(
      {
        stateCode: routingPlan.stateProfile.code,
        localBodyLabel: routingPlan.localBody.label,
        localityLabel,
        category: routingPlan.category,
        drainOwnership: routingPlan.drainOwnership,
        recurrence: routingPlan.recurrence,
        severity: routingPlan.severity,
        observedDate,
        localStatus,
        summaryNote,
        ticketRef,
        approxLat,
        approxLon,
      },
      referenceDate,
    );

    if (!result.valid) {
      setFormErrors(result.errors);
      setFormNotice('');
      return;
    }

    onSaveDraft(result.draft);
    setSelectedDraftId(result.draft.id);
    setFormErrors([]);
    const redactionNote = result.redactedFlags.length
      ? ` Auto-redacted: ${result.redactedFlags.join(', ')}.`
      : '';
    const trimNote = result.draft.precisionTrimmed
      ? ' Coordinates trimmed to 3 decimals (~110 m privacy cap).'
      : '';
    setFormNotice(`Saved private local draft ${result.draft.id}.${redactionNote}${trimNote}`);
    setLocalityLabel('');
    setSummaryNote('');
    setTicketRef('');
    setApproxLat('');
    setApproxLon('');
  };

  const handleCopySummary = async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(previewText);
        setFormNotice('Copied redacted summary draft to clipboard.');
        return;
      } catch {
        // Fallback below.
      }
    }
    setFormNotice('Select and copy the summary text below manually.');
  };

  return (
    <div className="ufha-panel">
      <div className="ufha-banner ufha-banner--warning" role="note">
        <strong>Private browser-only draft — never published or transmitted</strong>
        Entries created here are stored solely in this browser (`isPublicView: false`), never sent
        to any government office, and never displayed in the public Accountability Dashboard.
      </div>

      <section className="ufha-card" aria-labelledby="ufha-draft-form-heading">
        <h2 id="ufha-draft-form-heading">Create a Privacy-Minimized Local Hotspot Draft</h2>
        <p className="ufha-muted">
          Using current routing selection: <strong>{routingPlan.stateProfile.label}</strong> ·{' '}
          <strong>{routingPlan.categoryMeta.label}</strong>. Avoid entering names, phones, Aadhaar,
          UPI, house numbers, or exact GPS coordinates.
        </p>

        <form onSubmit={handleSubmit} noValidate style={{ display: 'grid', gap: '0.9rem' }}>
          <div className="ufha-grid">
            <label className="ufha-field" htmlFor="ufha-locality">
              Public landmark or ward label (required)
              <input
                id="ufha-locality"
                className="ufha-input"
                type="text"
                placeholder="e.g., Bus stand junction culvert, Ward 12"
                value={localityLabel}
                onChange={(e) => setLocalityLabel(e.target.value)}
                required
              />
            </label>

            <label className="ufha-field" htmlFor="ufha-observed-date">
              Observed date (YYYY-MM-DD)
              <input
                id="ufha-observed-date"
                className="ufha-input"
                type="date"
                value={observedDate}
                onChange={(e) => setObservedDate(e.target.value)}
              />
            </label>

            <label className="ufha-field" htmlFor="ufha-local-status">
              Local tracking status
              <select
                id="ufha-local-status"
                className="ufha-select"
                value={localStatus}
                onChange={(e) => setLocalStatus(e.target.value)}
              >
                {LOCAL_STATUS_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {LOCAL_STATUS_META[key].label}
                  </option>
                ))}
              </select>
            </label>

            <label className="ufha-field" htmlFor="ufha-ticket-ref">
              Optional ticket/work-order ref (stored masked)
              <input
                id="ufha-ticket-ref"
                className="ufha-input"
                type="text"
                placeholder="e.g., SWD-2026-4821 → XXXX-4821"
                value={ticketRef}
                onChange={(e) => setTicketRef(e.target.value)}
              />
            </label>

            <label className="ufha-field" htmlFor="ufha-lat">
              Optional approx. latitude (capped at 3 decimals)
              <input
                id="ufha-lat"
                className="ufha-input"
                type="text"
                inputMode="decimal"
                placeholder="e.g., 19.076"
                value={approxLat}
                onChange={(e) => setApproxLat(e.target.value)}
              />
            </label>

            <label className="ufha-field" htmlFor="ufha-lon">
              Optional approx. longitude (capped at 3 decimals)
              <input
                id="ufha-lon"
                className="ufha-input"
                type="text"
                inputMode="decimal"
                placeholder="e.g., 72.877"
                value={approxLon}
                onChange={(e) => setApproxLon(e.target.value)}
              />
            </label>
          </div>

          <label className="ufha-field" htmlFor="ufha-summary-note">
            Neutral drainage observation note (max 600 chars)
            <textarea
              id="ufha-summary-note"
              className="ufha-textarea"
              placeholder="Describe standing water, inlet blockage, or rain timing without personal details."
              value={summaryNote}
              onChange={(e) => setSummaryNote(e.target.value)}
            />
          </label>

          {livePiiWarnings.length > 0 && (
            <div className="ufha-banner ufha-banner--danger" role="alert">
              <strong>Sensitive data detected — will be auto-redacted before saving</strong>
              Detected: {livePiiWarnings.map((h) => h.label).join(', ')}. Please remove personal
              details directly.
            </div>
          )}

          {formErrors.length > 0 && (
            <div className="ufha-banner ufha-banner--danger" role="alert">
              <strong>Please fix these validation issues</strong>
              <ul className="ufha-error-list">
                {formErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {formNotice && (
            <div className="ufha-banner ufha-banner--info" role="status" aria-live="polite">
              {formNotice}
            </div>
          )}

          <div className="ufha-inline-actions">
            <button type="submit" className="ufha-btn ufha-btn--primary">
              Save private local draft
            </button>
          </div>
        </form>
      </section>

      <section className="ufha-card" aria-labelledby="ufha-saved-drafts-heading">
        <h2 id="ufha-saved-drafts-heading">Saved Private Drafts ({localDrafts.length})</h2>
        {localDrafts.length === 0 ? (
          <EmptyState
            compact
            title="No private local drafts yet"
            message="Use the form above to prepare a redacted, browser-only observation note."
          />
        ) : (
          <ul className="ufha-list">
            {localDrafts.map((draft) => (
              <li key={draft.id} className="ufha-card" style={{ padding: '0.85rem' }}>
                <div className="ufha-badge-row">
                  <span className="ufha-badge">Private (local only)</span>
                  <span className="ufha-badge">Not submitted</span>
                  <span className="ufha-badge">{draft.id}</span>
                  {draft.redactedFlags?.length > 0 && (
                    <span className="ufha-badge ufha-badge--aging">
                      Redacted: {draft.redactedFlags.length} pattern(s)
                    </span>
                  )}
                </div>
                <h3>{draft.localityLabel}</h3>
                <p className="ufha-muted" style={{ margin: '0.2rem 0' }}>
                  {draft.stateCode} · {draft.observedDate} ·{' '}
                  {LOCAL_STATUS_META[draft.localStatus]?.label || draft.localStatus}
                  {draft.maskedRef ? ` · Ref: ${draft.maskedRef}` : ''}
                </p>
                {draft.summaryNote && <p style={{ margin: '0.35rem 0' }}>{draft.summaryNote}</p>}
                <div className="ufha-inline-actions">
                  <button
                    type="button"
                    className="ufha-btn"
                    onClick={() => setSelectedDraftId(draft.id)}
                  >
                    Preview redacted summary
                  </button>
                  <button
                    type="button"
                    className="ufha-btn ufha-btn--danger"
                    onClick={() => onDeleteDraft(draft.id)}
                  >
                    Delete draft
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ufha-card" aria-labelledby="ufha-preview-heading">
        <h2 id="ufha-preview-heading">Redacted Summary Preview &amp; Export</h2>
        <div className="ufha-inline-actions">
          <button type="button" className="ufha-btn" onClick={handleCopySummary}>
            Copy summary text
          </button>
          <button
            type="button"
            className="ufha-btn"
            onClick={() =>
              triggerDownload('urban-flood-draft-summary.txt', previewText, 'text/plain;charset=utf-8')
            }
          >
            Download .txt summary
          </button>
          <button
            type="button"
            className="ufha-btn"
            disabled={localDrafts.length === 0}
            onClick={() =>
              triggerDownload(
                'urban-flood-local-drafts.json',
                exportDraftsAsJson(localDrafts, referenceDate),
                'application/json;charset=utf-8',
              )
            }
          >
            Export local drafts .json
          </button>
          <button
            type="button"
            className="ufha-btn"
            disabled={localDrafts.length === 0}
            onClick={() =>
              triggerDownload(
                'urban-flood-local-drafts.csv',
                exportRecordsAsCsv(localDrafts),
                'text/csv;charset=utf-8',
              )
            }
          >
            Export local drafts .csv
          </button>
        </div>
        <pre className="ufha-pre" aria-label="Redacted draft summary text">
          {previewText}
        </pre>
      </section>
    </div>
  );
}

export function SourcesAndErrorReportPanel({
  enrichedSources,
  correctionDrafts,
  onSaveCorrectionDraft,
  freshnessLabels,
  referenceDate,
  isOffline,
}) {
  const [sourceId, setSourceId] = useState(enrichedSources[0]?.id || '');
  const [issueType, setIssueType] = useState('outdated_link_or_date');
  const [proposedUrl, setProposedUrl] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState([]);
  const [notice, setNotice] = useState('');

  const handleCorrectionSubmit = (event) => {
    event.preventDefault();
    const res = buildCorrectionReportDraft(
      { sourceId, issueType, proposedUrl, description },
      referenceDate,
    );
    if (!res.valid) {
      setErrors(res.errors);
      setNotice('');
      return;
    }
    onSaveCorrectionDraft(res.draft);
    setErrors([]);
    setNotice(
      `Saved local correction draft ${res.draft.id}. Copy it into the Civic Help Setu GitHub issue tracker — nothing was sent automatically.`,
    );
    setDescription('');
    setProposedUrl('');
  };

  return (
    <div className="ufha-panel">
      <section className="ufha-card" aria-labelledby="ufha-policy-heading">
        <h2 id="ufha-policy-heading">Source Freshness Policy (Review date: {referenceDate})</h2>
        <dl className="ufha-meta">
          {Object.entries(FRESHNESS_LIMITS_DAYS).map(([tier, limits]) => (
            <div key={tier}>
              <dt>{tier.replace(/_/g, ' ')}</dt>
              <dd>
                Verified ≤ {limits.verified}d · Aging ≤ {limits.aging}d · Stale ≤ {limits.stale}d ·
                Expired &gt; {limits.stale}d
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="ufha-card" aria-labelledby="ufha-correction-heading">
        <h2 id="ufha-correction-heading">Report Incorrect, Outdated, or Missing Official Information</h2>
        <p className="ufha-muted">
          This helper prepares a zero-PII local draft for filing a correction issue in the
          Civic Help Setu repository (never transmitted automatically or published publicly here).
        </p>

        <form onSubmit={handleCorrectionSubmit} noValidate style={{ display: 'grid', gap: '0.85rem' }}>
          <div className="ufha-grid">
            <label className="ufha-field" htmlFor="ufha-cor-source">
              Affected source ID
              <select
                id="ufha-cor-source"
                className="ufha-select"
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
              >
                {enrichedSources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} — {s.issuingAuthority}
                  </option>
                ))}
              </select>
            </label>

            <label className="ufha-field" htmlFor="ufha-cor-type">
              Issue type
              <select
                id="ufha-cor-type"
                className="ufha-select"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              >
                {CORRECTION_ISSUE_TYPES.map((k) => (
                  <option key={k} value={k}>
                    {CORRECTION_LABELS[k] || k}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="ufha-field" htmlFor="ufha-cor-url">
            Optional official HTTPS replacement URL
            <input
              id="ufha-cor-url"
              className="ufha-input"
              type="url"
              placeholder="https://..."
              value={proposedUrl}
              onChange={(e) => setProposedUrl(e.target.value)}
            />
          </label>

          <label className="ufha-field" htmlFor="ufha-cor-desc">
            What is incorrect or outdated? (no personal data)
            <textarea
              id="ufha-cor-desc"
              className="ufha-textarea"
              placeholder="Example: Portal moved notice page, or verify updated monsoon circular version."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          {errors.length > 0 && (
            <div className="ufha-banner ufha-banner--danger" role="alert">
              <ul className="ufha-error-list">
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {notice && (
            <div className="ufha-banner ufha-banner--info" role="status" aria-live="polite">
              {notice}
            </div>
          )}

          <div className="ufha-inline-actions">
            <button type="submit" className="ufha-btn ufha-btn--primary">
              Save correction draft locally
            </button>
          </div>
        </form>

        {correctionDrafts.length > 0 && (
          <div style={{ marginTop: '1rem' }}>
            <h3>Saved Local Correction Drafts ({correctionDrafts.length})</h3>
            <ul className="ufha-list">
              {correctionDrafts.map((c) => (
                <li key={c.id} className="ufha-card" style={{ padding: '0.75rem' }}>
                  <div className="ufha-badge-row">
                    <span className="ufha-badge">Not sent to server</span>
                    <span className="ufha-badge">{c.id}</span>
                    <span className="ufha-badge">{c.sourceId}</span>
                  </div>
                  <p style={{ margin: '0.2rem 0' }}>{c.description}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="ufha-card" aria-labelledby="ufha-registry-heading">
        <h2 id="ufha-registry-heading">
          Complete Official Source Registry ({enrichedSources.length} entries)
        </h2>
        <ul className="ufha-list">
          {enrichedSources.map((src) => (
            <SourceCard
              key={src.id}
              source={src}
              freshnessLabels={freshnessLabels}
              isOffline={isOffline}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}
