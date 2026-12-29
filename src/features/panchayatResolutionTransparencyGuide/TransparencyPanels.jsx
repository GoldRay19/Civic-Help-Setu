/**
 * @file TransparencyPanels.jsx
 * @description Modular, accessible UI panels for Issue #7495:
 * Panchayat Resolution and Local Development Work Transparency Portal Guide.
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ESCALATION_LADDER,
  OFFICIAL_SOURCES,
  RELATED_PLATFORM_LINKS,
  STATE_PROFILES,
  TRANSPARENCY_GLOSSARY,
  WORK_CATEGORIES,
} from './catalog.js';
import {
  COMMUNITY_OBSERVATION_TYPES,
  CORRECTION_ISSUE_TYPES,
  DEFAULT_REFERENCE_DATE,
  GOVERNANCE_TIERS,
  GOVERNANCE_TIER_LABELS,
  LOCAL_JURISDICTION_TIERS,
  RESOLUTION_TYPES,
  REVIEW_STATE_LABELS,
  SCHEDULE_AREA_MODES,
  WORK_RECORD_STATUSES,
  WORK_RECORD_STATUS_LABELS,
  WORK_STAGE_IDS,
} from './schema.js';
import {
  buildCsvExport,
  buildJsonExport,
  buildPlainTextSummary,
  buildSourceCorrectionDraft,
  createCommunityReport,
  createOfficialWorkEntry,
  detectRecordConflicts,
  evaluateReviewQueue,
  filterOfficialSources,
} from './engine.js';
import { safeHttpsUrl } from './privacy.js';

const FRESHNESS_CLASS = {
  verified: 'pr-badge--verified',
  aging: 'pr-badge--aging',
  stale: 'pr-badge--stale',
  incomplete: 'pr-badge--incomplete',
  conflicting: 'pr-badge--conflicting',
  unavailable: 'pr-badge--unavailable',
};

const CONFLICT_CLASS = {
  none: 'pr-badge--verified',
  needs_review: 'pr-badge--aging',
  material_mismatch: 'pr-badge--conflicting',
  insufficient_data: 'pr-badge--incomplete',
};

const CONFLICT_LABEL = {
  none: 'No Local Conflict Flagged',
  needs_review: 'Needs Verification',
  material_mismatch: 'Material Mismatch — Verify Officially',
  insufficient_data: 'Insufficient Data',
};

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function SourceProvenanceCard({ source, showOfflineFallback = true }) {
  const safeHref = safeHttpsUrl(source.sourceUrl);
  const freshness = source.freshness || {
    status: 'incomplete',
    label: 'Incomplete',
    reviewLabel: REVIEW_STATE_LABELS.pending_verification,
    needsCaution: true,
    summary: 'Verification metadata missing.',
  };

  return (
    <article className={`pr-card pr-source-card ${freshness.needsCaution ? 'pr-source-card--caution' : ''}`}>
      <div className="pr-card__head">
        <div>
          <span className="pr-tier-pill">{GOVERNANCE_TIER_LABELS[source.tier] || source.tier}</span>
          <h3 className="pr-card__title">{source.title}</h3>
        </div>
        <div className="pr-badge-group">
          <span className={`pr-badge ${FRESHNESS_CLASS[freshness.status] || 'pr-badge--incomplete'}`}>
            {freshness.label}
          </span>
          <span className="pr-badge pr-badge--neutral">
            {freshness.reviewLabel}
          </span>
        </div>
      </div>

      <dl className="pr-meta-list">
        <div>
          <dt>Authority</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Rule version</dt>
          <dd><code>{source.ruleVersion}</code></dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Pending review'}</dd>
        </div>
        <div>
          <dt>Record types</dt>
          <dd>{source.recordTypes}</dd>
        </div>
      </dl>

      <p className="pr-card__note">{freshness.summary}</p>
      {source.notes && <p className="pr-card__note pr-muted">{source.notes}</p>}

      {showOfflineFallback && source.fallbackChannel && (
        <p className="pr-fallback-box">
          <strong>Offline / office fallback:</strong> {source.fallbackChannel}
        </p>
      )}

      <div className="pr-card__actions">
        {safeHref ? (
          <a
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="pr-link-btn"
          >
            Open official portal ↗
          </a>
        ) : (
          <span className="pr-badge pr-badge--unavailable">URL blocked by allowlist</span>
        )}
        <span className="pr-muted pr-small">Source ID: <code>{source.id}</code></span>
      </div>
    </article>
  );
}

export function AuthorityWorkflowPanel({
  stateCode,
  onStateChange,
  localTier,
  onLocalTierChange,
  workCategoryId,
  onWorkCategoryChange,
  scheduleArea,
  onScheduleAreaChange,
  resolutionType,
  onResolutionTypeChange,
  workflowConfig,
  onWorkflowConfigChange,
  workflowPlan,
}) {
  return (
    <div className="pr-stack">
      <section className="pr-panel" aria-labelledby="pr-config-heading">
        <h2 id="pr-config-heading">Configure Jurisdiction &amp; Development Work Workflow</h2>
        <p className="pr-muted">
          Rules, tier names, and Gram Sabha notice requirements vary by State Panchayati Raj Act and Scheduled Area notifications. Adjust these controls to map the right authority chain.
        </p>

        <div className="pr-form-grid">
          <div className="pr-field">
            <label htmlFor="pr-state-select">State / Union Territory</label>
            <select
              id="pr-state-select"
              value={stateCode}
              onChange={(e) => onStateChange(e.target.value)}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div className="pr-field">
            <label htmlFor="pr-tier-select">Panchayat Jurisdiction Tier</label>
            <select
              id="pr-tier-select"
              value={localTier}
              onChange={(e) => onLocalTierChange(e.target.value)}
            >
              {LOCAL_JURISDICTION_TIERS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pr-field">
            <label htmlFor="pr-category-select">Development Work Category</label>
            <select
              id="pr-category-select"
              value={workCategoryId}
              onChange={(e) => onWorkCategoryChange(e.target.value)}
            >
              {WORK_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pr-field">
            <label htmlFor="pr-schedule-select">Constitutional / Schedule Area</label>
            <select
              id="pr-schedule-select"
              value={scheduleArea}
              onChange={(e) => onScheduleAreaChange(e.target.value)}
            >
              {SCHEDULE_AREA_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pr-field">
            <label htmlFor="pr-restype-select">Resolution / Record Type</label>
            <select
              id="pr-restype-select"
              value={resolutionType}
              onChange={(e) => onResolutionTypeChange(e.target.value)}
            >
              {RESOLUTION_TYPES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pr-toggle-row">
          <label className="pr-checkbox">
            <input
              type="checkbox"
              checked={workflowConfig.showUncertainRules}
              onChange={(e) =>
                onWorkflowConfigChange({
                  ...workflowConfig,
                  showUncertainRules: e.target.checked,
                })
              }
            />
            Show uncertain-rule &amp; freshness caution banners
          </label>
          <label className="pr-checkbox">
            <input
              type="checkbox"
              checked={workflowConfig.requireOfflineFallback}
              onChange={(e) =>
                onWorkflowConfigChange({
                  ...workflowConfig,
                  requireOfflineFallback: e.target.checked,
                })
              }
            />
            Show offline / physical office fallback instructions
          </label>
        </div>
      </section>

      {workflowConfig.showUncertainRules && workflowPlan.uncertaintyNotices.length > 0 && (
        <section className="pr-alert pr-alert--warning" role="status" aria-live="polite">
          <strong>Transparent Uncertainty &amp; Freshness Notice</strong>
          <ul>
            {workflowPlan.uncertaintyNotices.map((notice) => (
              <li key={notice}>{notice}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="pr-panel" aria-labelledby="pr-authority-map-heading">
        <h2 id="pr-authority-map-heading">Authority Mapping — {workflowPlan.state.name}</h2>
        <p className="pr-muted">
          <strong>Governing Act reference:</strong> {workflowPlan.state.actName}
        </p>
        <p className="pr-muted">{workflowPlan.state.quorumNote}</p>

        <ol className="pr-authority-chain">
          {workflowPlan.authorityChain.map((item) => (
            <li
              key={item.tier}
              className={`pr-authority-step ${item.tier === localTier ? 'pr-authority-step--active' : ''}`}
            >
              <span className="pr-authority-step__tier">{GOVERNANCE_TIER_LABELS[item.tier]}</span>
              <strong>{item.label}</strong>
            </li>
          ))}
        </ol>

        {workflowConfig.requireOfflineFallback && (
          <p className="pr-fallback-box">
            <strong>Offline escalation route:</strong> {workflowPlan.state.offlineOffice}
          </p>
        )}

        <div className="pr-scheme-box">
          <h3>Typical Schemes &amp; Common Conflict Pattern ({workflowPlan.category.label})</h3>
          <p>
            <strong>Typical funding heads:</strong> {workflowPlan.category.typicalSchemes.join(' · ')}
          </p>
          <p>
            <strong>Common mismatch to check:</strong> {workflowPlan.category.commonConflictPattern}
          </p>
        </div>
      </section>

      <section className="pr-panel" aria-labelledby="pr-stages-heading">
        <h2 id="pr-stages-heading">8-Stage Resolution-to-Completion Lifecycle</h2>
        <p className="pr-muted">
          The highlighted stage corresponds to your selected resolution type (<strong>{workflowPlan.resolutionType.label}</strong>).
          Missing online entries never confirm cancellation or wrongdoing — verify at the listed office.
        </p>
        <ol className="pr-stage-list">
          {workflowPlan.configuredStages.map((stage) => (
            <li
              key={stage.id}
              className={`pr-stage-card ${stage.isHighlighted ? 'pr-stage-card--highlight' : ''}`}
            >
              <div className="pr-stage-card__top">
                <h3>{stage.title}</h3>
                <span className="pr-tier-pill">{stage.resolvedAuthorityLabel}</span>
              </div>
              <dl className="pr-meta-list">
                <div>
                  <dt>Expected artifact</dt>
                  <dd>{stage.officialArtifact}</dd>
                </div>
                <div>
                  <dt>Portal / channel</dt>
                  <dd>{stage.portalOrChannel}</dd>
                </div>
                <div>
                  <dt>If missing online</dt>
                  <dd>{stage.whatMissingMeans}</dd>
                </div>
              </dl>
              <p className="pr-card__note">
                <strong>Check:</strong> {stage.verificationPrompt}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="pr-panel" aria-labelledby="pr-primary-sources-heading">
        <h2 id="pr-primary-sources-heading">Primary Official Sources for This Jurisdiction</h2>
        <div className="pr-card-grid">
          {workflowPlan.applicableSources.map((src) => (
            <SourceProvenanceCard
              key={src.id}
              source={src}
              showOfflineFallback={workflowConfig.requireOfflineFallback}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

export function RecordsChecklistPanel({
  workflowPlan,
  checkedDocs,
  onToggleDoc,
  onClearCheckedDocs,
  officialRefEntries,
  communityReports,
}) {
  const completedCount = workflowPlan.checklist.filter((item) =>
    checkedDocs.includes(item.id),
  ).length;

  const conflictRows = useMemo(
    () =>
      officialRefEntries.map((entry) => ({
        entry,
        check: detectRecordConflicts(entry, communityReports),
      })),
    [officialRefEntries, communityReports],
  );

  return (
    <div className="pr-stack">
      <section className="pr-panel" aria-labelledby="pr-checklist-heading">
        <div className="pr-section-head">
          <div>
            <h2 id="pr-checklist-heading">Privacy-Safe Document Inspection Checklist</h2>
            <p className="pr-muted">
              Progress saved locally on this device only ({completedCount} of {workflowPlan.checklist.length} checked).
              Do not store scanned IDs or citizen names.
            </p>
          </div>
          <button
            type="button"
            className="pr-btn pr-btn--secondary"
            onClick={onClearCheckedDocs}
            disabled={checkedDocs.length === 0}
          >
            Clear Checklist
          </button>
        </div>

        <ul className="pr-checklist">
          {workflowPlan.checklist.map((item) => {
            const isChecked = checkedDocs.includes(item.id);
            return (
              <li key={item.id} className="pr-checklist__item">
                <label className="pr-checkbox">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleDoc(item.id)}
                  />
                  <span>
                    <strong>{item.title}</strong>
                    <span className="pr-checklist__note">{item.note}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="pr-panel" aria-labelledby="pr-conflict-matrix-heading">
        <h2 id="pr-conflict-matrix-heading">Record Conflict &amp; Missing-Data Comparison Matrix</h2>
        <p className="pr-muted">
          Flags gaps or mismatches between logged official references and linked unverified community reports.
          Unverified community observations are <strong>never</strong> promoted to confirmed official facts.
        </p>

        {conflictRows.length === 0 ? (
          <EmptyState
            title="No official references logged yet"
            message="Open Tab 4 (Tracker & Reports) to log a masked resolution/work reference or load clearly labeled illustrative samples to preview conflict checks."
            provenanceNote="Local-only comparison matrix; zero data leaves your browser."
            compact
          />
        ) : (
          <div className="pr-table-wrap">
            <table className="pr-table">
              <caption>Comparison of official reference logs and linked unverified community observations</caption>
              <thead>
                <tr>
                  <th scope="col">Work Reference &amp; Provenance</th>
                  <th scope="col">Logged Status</th>
                  <th scope="col">Conflict State</th>
                  <th scope="col">Findings &amp; Verification Next Step</th>
                </tr>
              </thead>
              <tbody>
                {conflictRows.map(({ entry, check }) => (
                  <tr key={entry.id}>
                    <td>
                      <strong>{entry.maskedWorkRef}</strong>
                      <div className="pr-small pr-muted">{entry.shortTitle}</div>
                      <span className="pr-badge pr-badge--neutral">
                        {entry.isIllustrativeSample
                          ? 'Illustrative Sample · Unconfirmed'
                          : 'User-Logged Ref · Unconfirmed'}
                      </span>
                    </td>
                    <td>
                      {WORK_RECORD_STATUS_LABELS[entry.statusId] || entry.statusId}
                      <div className="pr-small pr-muted">
                        Linked unverified reports: {check.linkedUnverifiedCount}
                      </div>
                    </td>
                    <td>
                      <span className={`pr-badge ${CONFLICT_CLASS[check.conflictSeverity]}`}>
                        {CONFLICT_LABEL[check.conflictSeverity]}
                      </span>
                    </td>
                    <td>
                      {check.flags.length > 0 ? (
                        <ul className="pr-compact-list">
                          {check.flags.map((flag) => (
                            <li key={flag}>{flag}</li>
                          ))}
                        </ul>
                      ) : (
                        <span>No local discrepancy flagged.</span>
                      )}
                      <div className="pr-small pr-muted">
                        <strong>Next check:</strong> {check.recommendedAction}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export function SourcesDirectoryPanel({
  referenceDate = DEFAULT_REFERENCE_DATE,
  workflowConfig,
}) {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState(
    workflowConfig?.sourceFilterMode || 'all',
  );

  const filtered = useMemo(
    () =>
      filterOfficialSources({
        search,
        tier: tierFilter,
        stateCode: stateFilter,
        freshnessFilter,
        referenceDate,
      }),
    [search, tierFilter, stateFilter, freshnessFilter, referenceDate],
  );

  const reviewStats = useMemo(
    () => evaluateReviewQueue([], [], OFFICIAL_SOURCES, referenceDate).sourceStats,
    [referenceDate],
  );

  const resetFilters = () => {
    setSearch('');
    setTierFilter('all');
    setStateFilter('all');
    setFreshnessFilter('all');
  };

  return (
    <div className="pr-stack">
      <section className="pr-panel" aria-labelledby="pr-sources-heading">
        <h2 id="pr-sources-heading">Official Source Directory &amp; Freshness Tracking</h2>
        <p className="pr-muted">
          Every external link is allowlisted to HTTPS <code>.gov.in</code> / <code>.nic.in</code> official domains.
          Stale, incomplete, conflicting, and unavailable entries remain visible with explicit review states.
        </p>

        <div className="pr-stat-strip" role="list" aria-label="Source freshness summary">
          <div className="pr-stat" role="listitem"><strong>{reviewStats.total}</strong><span>Total Sources</span></div>
          <div className="pr-stat pr-stat--ok" role="listitem"><strong>{reviewStats.verified}</strong><span>Verified (≤90d)</span></div>
          <div className="pr-stat pr-stat--warn" role="listitem"><strong>{reviewStats.aging}</strong><span>Aging</span></div>
          <div className="pr-stat pr-stat--bad" role="listitem"><strong>{reviewStats.stale}</strong><span>Stale (&gt;180d)</span></div>
          <div className="pr-stat pr-stat--warn" role="listitem"><strong>{reviewStats.incomplete}</strong><span>Incomplete</span></div>
          <div className="pr-stat pr-stat--bad" role="listitem"><strong>{reviewStats.conflicting}</strong><span>Conflicting</span></div>
          <div className="pr-stat pr-stat--bad" role="listitem"><strong>{reviewStats.unavailable}</strong><span>Unavailable</span></div>
        </div>

        <div className="pr-form-grid">
          <div className="pr-field">
            <label htmlFor="pr-source-search">Search sources</label>
            <input
              id="pr-source-search"
              type="search"
              placeholder="eGramSwaraj, AuditOnline, Kerala, PESA..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="pr-field">
            <label htmlFor="pr-source-tier">Governance Tier</label>
            <select
              id="pr-source-tier"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
            >
              <option value="all">All tiers</option>
              {GOVERNANCE_TIERS.map((tier) => (
                <option key={tier} value={tier}>
                  {GOVERNANCE_TIER_LABELS[tier]}
                </option>
              ))}
            </select>
          </div>

          <div className="pr-field">
            <label htmlFor="pr-source-state">State Applicability</label>
            <select
              id="pr-source-state"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
            >
              <option value="all">All states</option>
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="pr-field">
            <label htmlFor="pr-source-freshness">Freshness &amp; Review State</label>
            <select
              id="pr-source-freshness"
              value={freshnessFilter}
              onChange={(e) => setFreshnessFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="needs_attention">Needs attention (non-verified)</option>
              <option value="verified_only">Verified only (≤90 days)</option>
              <option value="aging">Aging (91–180 days)</option>
              <option value="stale">Stale (&gt;180 days)</option>
              <option value="incomplete">Incomplete metadata</option>
              <option value="conflicting">Conflicting records</option>
              <option value="unavailable">Unavailable feed</option>
            </select>
          </div>
        </div>

        <p className="pr-muted pr-small" aria-live="polite">
          Showing {filtered.length} of {OFFICIAL_SOURCES.length} official sources (evaluated against {referenceDate}).
        </p>

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching official sources"
            message="Adjust your search keyword or reset filters to view all tracked government transparency portals."
            actionLabel="Reset Source Filters"
            onAction={resetFilters}
            compact
          />
        ) : (
          <div className="pr-card-grid">
            {filtered.map((source) => (
              <SourceProvenanceCard
                key={source.id}
                source={source}
                showOfflineFallback={workflowConfig?.requireOfflineFallback ?? true}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function TrackedWorksAndReportsPanel({
  copy,
  defaultStateCode,
  defaultLocalTier,
  defaultWorkCategoryId,
  defaultResolutionType,
  workflowPlan,
  officialRefEntries,
  communityReports,
  checkedDocs,
  referenceDate,
  storageMode,
  onAddOfficialEntry,
  onUpdateOfficialStatus,
  onDeleteOfficialEntry,
  onAddCommunityReport,
  onDeleteCommunityReport,
  onLoadSamples,
  onClearAll,
}) {
  // Official reference form
  const [offForm, setOffForm] = useState({
    maskedWorkRef: '',
    stateCode: defaultStateCode,
    workCategoryId: defaultWorkCategoryId,
    stageId: 'resolution_minuted',
    statusId: 'resolution_passed',
    resolutionDate: '',
    portalUpdatedDate: '',
    sanctionedAmountInr: '',
    reportedSourceLabel: 'eGramSwaraj / GP register',
    shortTitle: '',
    officialSummaryNote: '',
  });
  const [offErrors, setOffErrors] = useState({});
  const [offRedactions, setOffRedactions] = useState([]);

  // Community observation form (strictly separate lane)
  const [comForm, setComForm] = useState({
    linkedWorkRef: '',
    stateCode: defaultStateCode,
    observationType: 'partial_or_poor_quality',
    observedDate: referenceDate,
    reporterTag: '',
    reportedAmountInr: '',
    observationSummary: '',
  });
  const [comErrors, setComErrors] = useState({});
  const [comRedactions, setComRedactions] = useState([]);

  // Source correction draft builder (never transmitted)
  const [corrForm, setCorrForm] = useState({
    sourceId: OFFICIAL_SOURCES[0].id,
    issueType: 'outdated_url',
    replacementUrl: '',
    description: '',
  });
  const [corrErrors, setCorrErrors] = useState({});
  const [corrDraft, setCorrDraft] = useState(null);

  const queueSummary = useMemo(
    () =>
      evaluateReviewQueue(officialRefEntries, communityReports, OFFICIAL_SOURCES, referenceDate),
    [officialRefEntries, communityReports, referenceDate],
  );

  const handleOfficialSubmit = (e) => {
    e.preventDefault();
    const res = createOfficialWorkEntry({
      ...offForm,
      localTier: defaultLocalTier,
      resolutionType: defaultResolutionType,
    });
    if (!res.ok) {
      setOffErrors(res.errors);
      setOffRedactions([]);
      return;
    }
    setOffErrors({});
    setOffRedactions(res.redactions);
    onAddOfficialEntry(res.entry);
    setOffForm((prev) => ({
      ...prev,
      maskedWorkRef: '',
      resolutionDate: '',
      portalUpdatedDate: '',
      sanctionedAmountInr: '',
      shortTitle: '',
      officialSummaryNote: '',
    }));
  };

  const handleCommunitySubmit = (e) => {
    e.preventDefault();
    const res = createCommunityReport(comForm);
    if (!res.ok) {
      setComErrors(res.errors);
      setComRedactions([]);
      return;
    }
    setComErrors({});
    setComRedactions(res.redactions);
    onAddCommunityReport(res.report);
    setComForm((prev) => ({
      ...prev,
      linkedWorkRef: '',
      reporterTag: '',
      reportedAmountInr: '',
      observationSummary: '',
    }));
  };

  const handleCorrectionSubmit = (e) => {
    e.preventDefault();
    const res = buildSourceCorrectionDraft(corrForm);
    if (!res.ok) {
      setCorrErrors(res.errors);
      setCorrDraft(null);
      return;
    }
    setCorrErrors({});
    setCorrDraft(res.draft);
  };

  return (
    <div className="pr-stack">
      <div className="pr-alert pr-alert--info" role="note">
        <strong>{copy.separationBannerTitle}</strong>
        <p>{copy.separationBannerBody}</p>
        <p className="pr-small pr-muted">
          Storage mode: <code>{storageMode}</code> · Zero backend uploads · User-logged official refs: <strong>{queueSummary.officialUserCount}</strong> · Illustrative samples: <strong>{queueSummary.officialSampleCount}</strong> · Flagged conflicts: <strong>{queueSummary.flaggedOfficialCount}</strong> · Unverified community reports (separate): <strong>{queueSummary.communityUnverifiedCount}</strong>
        </p>
        <div className="pr-toolbar pr-mt-sm">
          <button type="button" className="pr-btn pr-btn--secondary" onClick={onLoadSamples}>
            Load Illustrative Samples
          </button>
          <button
            type="button"
            className="pr-btn pr-btn--secondary"
            onClick={() =>
              triggerDownload(
                'panchayat-transparency-export.json',
                buildJsonExport({
                  officialEntries: officialRefEntries,
                  communityReports,
                  checkedDocs,
                  referenceDate,
                }),
                'application/json',
              )
            }
          >
            Export JSON (Separated)
          </button>
          <button
            type="button"
            className="pr-btn pr-btn--secondary"
            onClick={() =>
              triggerDownload(
                'panchayat-transparency-export.csv',
                buildCsvExport(officialRefEntries, communityReports),
                'text/csv;charset=utf-8',
              )
            }
          >
            Export CSV (Safe)
          </button>
          <button
            type="button"
            className="pr-btn pr-btn--secondary"
            onClick={() =>
              triggerDownload(
                'panchayat-transparency-summary.txt',
                buildPlainTextSummary(workflowPlan, officialRefEntries, communityReports),
                'text/plain;charset=utf-8',
              )
            }
          >
            Export Summary TXT
          </button>
          <button type="button" className="pr-btn pr-btn--danger" onClick={onClearAll}>
            Clear All Local Data
          </button>
        </div>
      </div>

      {/* Stream A: Official Reference Log */}
      <section className="pr-panel pr-stream--official" aria-labelledby="pr-official-stream-heading">
        <span className="pr-tier-pill">Stream A · Official Portal / Register References</span>
        <h2 id="pr-official-stream-heading">Log Official Resolution / Work Reference (Local Only)</h2>
        <p className="pr-muted">
          Track masked references you personally viewed on eGramSwaraj, AuditOnline, or physical registers. Client-entered logs always stay marked <code>officiallyConfirmed: false</code>.
        </p>

        <form onSubmit={handleOfficialSubmit} noValidate className="pr-form">
          <div className="pr-form-grid">
            <div className="pr-field">
              <label htmlFor="pr-off-ref">Masked Resolution / Work Reference *</label>
              <input
                id="pr-off-ref"
                value={offForm.maskedWorkRef}
                onChange={(e) => setOffForm({ ...offForm, maskedWorkRef: e.target.value })}
                placeholder="e.g. GP-MH-2026-014"
                aria-invalid={Boolean(offErrors.maskedWorkRef)}
              />
              {offErrors.maskedWorkRef && <p className="pr-error">{offErrors.maskedWorkRef}</p>}
            </div>

            <div className="pr-field">
              <label htmlFor="pr-off-state">State / UT</label>
              <select
                id="pr-off-state"
                value={offForm.stateCode}
                onChange={(e) => setOffForm({ ...offForm, stateCode: e.target.value })}
              >
                {STATE_PROFILES.map((s) => (
                  <option key={s.code} value={s.code}>{s.name}</option>
                ))}
              </select>
            </div>

            <div className="pr-field">
              <label htmlFor="pr-off-category">Work Category</label>
              <select
                id="pr-off-category"
                value={offForm.workCategoryId}
                onChange={(e) => setOffForm({ ...offForm, workCategoryId: e.target.value })}
              >
                {WORK_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>

            <div className="pr-field">
              <label htmlFor="pr-off-stage">Lifecycle Stage</label>
              <select
                id="pr-off-stage"
                value={offForm.stageId}
                onChange={(e) => setOffForm({ ...offForm, stageId: e.target.value })}
              >
                {WORK_STAGE_IDS.map((stageId, idx) => (
                  <option key={stageId} value={stageId}>
                    {idx + 1}. {stageId.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div className="pr-field">
              <label htmlFor="pr-off-status">Portal / Register Status</label>
              <select
                id="pr-off-status"
                value={offForm.statusId}
                onChange={(e) => setOffForm({ ...offForm, statusId: e.target.value })}
              >
                {WORK_RECORD_STATUSES.map((st) => (
                  <option key={st} value={st}>{WORK_RECORD_STATUS_LABELS[st]}</option>
                ))}
              </select>
            </div>

            <div className="pr-field">
              <label htmlFor="pr-off-res-date">Resolution Date (YYYY-MM-DD)</label>
              <input
                id="pr-off-res-date"
                value={offForm.resolutionDate}
                onChange={(e) => setOffForm({ ...offForm, resolutionDate: e.target.value })}
                placeholder="2026-04-12"
                aria-invalid={Boolean(offErrors.resolutionDate)}
              />
              {offErrors.resolutionDate && <p className="pr-error">{offErrors.resolutionDate}</p>}
            </div>

            <div className="pr-field">
              <label htmlFor="pr-off-upd-date">Portal Update Date (YYYY-MM-DD)</label>
              <input
                id="pr-off-upd-date"
                value={offForm.portalUpdatedDate}
                onChange={(e) => setOffForm({ ...offForm, portalUpdatedDate: e.target.value })}
                placeholder="2026-10-02"
                aria-invalid={Boolean(offErrors.portalUpdatedDate)}
              />
              {offErrors.portalUpdatedDate && <p className="pr-error">{offErrors.portalUpdatedDate}</p>}
            </div>

            <div className="pr-field">
              <label htmlFor="pr-off-amount">Sanctioned Amount (INR, optional)</label>
              <input
                id="pr-off-amount"
                inputMode="decimal"
                value={offForm.sanctionedAmountInr}
                onChange={(e) => setOffForm({ ...offForm, sanctionedAmountInr: e.target.value })}
                placeholder="480000"
                aria-invalid={Boolean(offErrors.sanctionedAmountInr)}
              />
              {offErrors.sanctionedAmountInr && (
                <p className="pr-error">{offErrors.sanctionedAmountInr}</p>
              )}
            </div>
          </div>

          <div className="pr-field">
            <label htmlFor="pr-off-title">Short Factual Work Title *</label>
            <input
              id="pr-off-title"
              value={offForm.shortTitle}
              onChange={(e) => setOffForm({ ...offForm, shortTitle: e.target.value })}
              placeholder="e.g. Ward 3 concrete drain repair"
              aria-invalid={Boolean(offErrors.shortTitle)}
            />
            {offErrors.shortTitle && <p className="pr-error">{offErrors.shortTitle}</p>}
          </div>

          <div className="pr-field">
            <label htmlFor="pr-off-notes">Factual Register / Portal Notes (auto-redacted)</label>
            <textarea
              id="pr-off-notes"
              rows={2}
              value={offForm.officialSummaryNote}
              onChange={(e) => setOffForm({ ...offForm, officialSummaryNote: e.target.value })}
              placeholder="Note what the official record displays. Do not enter personal IDs, phone numbers, or names."
            />
          </div>

          <button type="submit" className="pr-btn pr-btn--primary">
            Save Official Reference Log
          </button>
        </form>

        {offRedactions.length > 0 && (
          <div className="pr-alert pr-alert--warning pr-mt-sm" role="status">
            <strong>Auto-redacted sensitive patterns:</strong>{' '}
            {offRedactions.map((r) => r.label).join(', ')}.
          </div>
        )}

        {officialRefEntries.length === 0 ? (
          <EmptyState
            title="No official reference logs saved"
            message="Add a masked work reference above or click 'Load Illustrative Samples' to explore conflict detection."
            compact
          />
        ) : (
          <div className="pr-table-wrap pr-mt-sm">
            <table className="pr-table">
              <caption>Saved official reference logs (unconfirmed user-logged or illustrative samples)</caption>
              <thead>
                <tr>
                  <th scope="col">Reference &amp; Provenance</th>
                  <th scope="col">Title &amp; Notes</th>
                  <th scope="col">Status</th>
                  <th scope="col">Conflict Check</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {officialRefEntries.map((entry) => {
                  const conflict = detectRecordConflicts(entry, communityReports);
                  return (
                    <tr key={entry.id}>
                      <td>
                        <strong>{entry.maskedWorkRef}</strong>
                        <div className="pr-small pr-muted">
                          {entry.stateCode} · {entry.sanctionedAmountInr != null ? `INR ${entry.sanctionedAmountInr}` : 'Amount n/a'}
                        </div>
                        <span className="pr-badge pr-badge--neutral">
                          {entry.isIllustrativeSample
                            ? 'Illustrative Sample · Unconfirmed'
                            : 'User-Logged Ref · Unconfirmed'}
                        </span>
                      </td>
                      <td>
                        <strong>{entry.shortTitle}</strong>
                        <div className="pr-small">{entry.officialSummaryNote}</div>
                      </td>
                      <td>
                        <label htmlFor={`status-${entry.id}`} className="pr-visually-hidden">
                          Update status for {entry.maskedWorkRef}
                        </label>
                        <select
                          id={`status-${entry.id}`}
                          value={entry.statusId}
                          onChange={(e) => onUpdateOfficialStatus(entry.id, e.target.value)}
                        >
                          {WORK_RECORD_STATUSES.map((st) => (
                            <option key={st} value={st}>{WORK_RECORD_STATUS_LABELS[st]}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <span className={`pr-badge ${CONFLICT_CLASS[conflict.conflictSeverity]}`}>
                          {CONFLICT_LABEL[conflict.conflictSeverity]}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="pr-btn pr-btn--secondary"
                          onClick={() => onDeleteOfficialEntry(entry.id)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Stream B: Unverified Community Reports (STRICTLY SEPARATE LANE) */}
      <section className="pr-panel pr-stream--community" aria-labelledby="pr-community-stream-heading">
        <span className="pr-badge pr-badge--conflicting">Stream B · Unverified Community Reports (Kept Separate)</span>
        <h2 id="pr-community-stream-heading">Record Unverified Community Observation (Minimal Data)</h2>
        <p className="pr-muted">
          These observations are <strong>never merged</strong> into official record counts and never establish legal fault or fraud. Leave the reporter label blank to stay anonymous.
        </p>

        <form onSubmit={handleCommunitySubmit} noValidate className="pr-form">
          <div className="pr-form-grid">
            <div className="pr-field">
              <label htmlFor="pr-com-linked-ref">Linked Masked Work Reference (optional)</label>
              <input
                id="pr-com-linked-ref"
                value={comForm.linkedWorkRef}
                onChange={(e) => setComForm({ ...comForm, linkedWorkRef: e.target.value })}
                placeholder="e.g. GP-MH-2026-014"
                aria-invalid={Boolean(comErrors.linkedWorkRef)}
              />
              {comErrors.linkedWorkRef && <p className="pr-error">{comErrors.linkedWorkRef}</p>}
            </div>

            <div className="pr-field">
              <label htmlFor="pr-com-type">Observation Type</label>
              <select
                id="pr-com-type"
                value={comForm.observationType}
                onChange={(e) => setComForm({ ...comForm, observationType: e.target.value })}
              >
                {COMMUNITY_OBSERVATION_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>

            <div className="pr-field">
              <label htmlFor="pr-com-date">Observed Date (YYYY-MM-DD) *</label>
              <input
                id="pr-com-date"
                value={comForm.observedDate}
                onChange={(e) => setComForm({ ...comForm, observedDate: e.target.value })}
                aria-invalid={Boolean(comErrors.observedDate)}
              />
              {comErrors.observedDate && <p className="pr-error">{comErrors.observedDate}</p>}
            </div>

            <div className="pr-field">
              <label htmlFor="pr-com-tag">Optional Ward / Group Label (no personal IDs)</label>
              <input
                id="pr-com-tag"
                value={comForm.reporterTag}
                onChange={(e) => setComForm({ ...comForm, reporterTag: e.target.value })}
                placeholder="Leave blank for Anonymous resident"
                aria-invalid={Boolean(comErrors.reporterTag)}
              />
              {comErrors.reporterTag && <p className="pr-error">{comErrors.reporterTag}</p>}
            </div>

            <div className="pr-field">
              <label htmlFor="pr-com-amount">Board / Quoted Amount Observed (INR, optional)</label>
              <input
                id="pr-com-amount"
                inputMode="decimal"
                value={comForm.reportedAmountInr}
                onChange={(e) => setComForm({ ...comForm, reportedAmountInr: e.target.value })}
                placeholder="Optional figure shown on site board"
                aria-invalid={Boolean(comErrors.reportedAmountInr)}
              />
              {comErrors.reportedAmountInr && (
                <p className="pr-error">{comErrors.reportedAmountInr}</p>
              )}
            </div>
          </div>

          <div className="pr-field">
            <label htmlFor="pr-com-summary">Factual Observation Summary * (auto-redacted)</label>
            <textarea
              id="pr-com-summary"
              rows={2}
              value={comForm.observationSummary}
              onChange={(e) => setComForm({ ...comForm, observationSummary: e.target.value })}
              placeholder="Describe visible physical state only (avoid names, accusations, phone numbers, or 5+ decimal GPS)."
              aria-invalid={Boolean(comErrors.observationSummary)}
            />
            {comErrors.observationSummary && (
              <p className="pr-error">{comErrors.observationSummary}</p>
            )}
          </div>

          <button type="submit" className="pr-btn pr-btn--secondary">
            Save Unverified Community Observation
          </button>
        </form>

        {comRedactions.length > 0 && (
          <div className="pr-alert pr-alert--warning pr-mt-sm" role="status">
            <strong>Auto-redacted sensitive patterns in observation:</strong>{' '}
            {comRedactions.map((r) => r.label).join(', ')}.
          </div>
        )}

        {communityReports.length === 0 ? (
          <EmptyState
            title="No unverified community observations logged"
            message="Community observations remain strictly separate from official records."
            compact
          />
        ) : (
          <ul className="pr-community-list pr-mt-sm">
            {communityReports.map((report) => (
              <li key={report.id} className="pr-community-card">
                <div className="pr-card__head">
                  <div>
                    <strong>{report.reportRef}</strong>{' '}
                    {report.linkedWorkRef && (
                      <span className="pr-small pr-muted">(linked ref: {report.linkedWorkRef})</span>
                    )}
                  </div>
                  <span className="pr-badge pr-badge--conflicting">
                    Unverified — Pending Official Check
                  </span>
                </div>
                <p className="pr-card__note">{report.observationSummary}</p>
                <p className="pr-small pr-muted">
                  Observed: {report.observedDate} · Reporter label: {report.reporterTag} · Officially confirmed: <code>false</code>
                </p>
                <button
                  type="button"
                  className="pr-btn pr-btn--secondary"
                  onClick={() => onDeleteCommunityReport(report.id)}
                >
                  Remove Observation
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Non-transmitted Source Correction Draft Builder */}
      <section className="pr-panel" aria-labelledby="pr-corr-heading">
        <h2 id="pr-corr-heading">Source Correction Report Draft (Never Transmitted)</h2>
        <p className="pr-muted">
          Prepare a PII-redacted JSON note if an official portal URL changed, rules updated, or records conflict. Submit manually via GitHub issue referencing <code>#7495</code>.
        </p>

        <form onSubmit={handleCorrectionSubmit} noValidate className="pr-form">
          <div className="pr-form-grid">
            <div className="pr-field">
              <label htmlFor="pr-corr-source">Official Source</label>
              <select
                id="pr-corr-source"
                value={corrForm.sourceId}
                onChange={(e) => setCorrForm({ ...corrForm, sourceId: e.target.value })}
              >
                {OFFICIAL_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} — {s.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="pr-field">
              <label htmlFor="pr-corr-type">Issue Type</label>
              <select
                id="pr-corr-type"
                value={corrForm.issueType}
                onChange={(e) => setCorrForm({ ...corrForm, issueType: e.target.value })}
              >
                {CORRECTION_ISSUE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>

            <div className="pr-field">
              <label htmlFor="pr-corr-url">Replacement Official HTTPS URL (optional)</label>
              <input
                id="pr-corr-url"
                value={corrForm.replacementUrl}
                onChange={(e) => setCorrForm({ ...corrForm, replacementUrl: e.target.value })}
                placeholder="https://example.gov.in/"
                aria-invalid={Boolean(corrErrors.replacementUrl)}
              />
              {corrErrors.replacementUrl && (
                <p className="pr-error">{corrErrors.replacementUrl}</p>
              )}
            </div>
          </div>

          <div className="pr-field">
            <label htmlFor="pr-corr-desc">What changed or conflicts? *</label>
            <textarea
              id="pr-corr-desc"
              rows={2}
              value={corrForm.description}
              onChange={(e) => setCorrForm({ ...corrForm, description: e.target.value })}
              placeholder="Summarize the URL change, circular update, or record conflict without personal info."
              aria-invalid={Boolean(corrErrors.description)}
            />
            {corrErrors.description && <p className="pr-error">{corrErrors.description}</p>}
          </div>

          <button type="submit" className="pr-btn pr-btn--primary">
            Prepare Redacted Correction Draft
          </button>
        </form>

        {corrDraft && (
          <div className="pr-alert pr-alert--info pr-mt-sm" role="status">
            <strong>Draft Ready (transmitted: false)</strong>
            <pre className="pr-code-block">{JSON.stringify(corrDraft, null, 2)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function EscalationAndGlossaryPanel({ workflowPlan }) {
  return (
    <div className="pr-stack">
      <section className="pr-panel" aria-labelledby="pr-escalation-heading">
        <h2 id="pr-escalation-heading">Escalation Ladder — {workflowPlan.state.name}</h2>
        <p className="pr-muted">
          Follow documented administrative steps in order before escalating. Urgent physical threats or retaliation should be reported immediately to <strong>112</strong>, local police, and DLSA free legal aid via{' '}
          <a href="https://nalsa.gov.in/" target="_blank" rel="noopener noreferrer">
            nalsa.gov.in ↗
          </a>.
        </p>

        <ol className="pr-stage-list">
          {ESCALATION_LADDER.map((item) => (
            <li key={item.step} className="pr-stage-card">
              <div className="pr-stage-card__top">
                <h3>Step {item.step}: {item.role}</h3>
                <span className="pr-tier-pill">{GOVERNANCE_TIER_LABELS[item.tier]}</span>
              </div>
              <p className="pr-card__note">{item.action}</p>
              <p className="pr-small pr-muted">
                <strong>Record tip:</strong> {item.evidenceTip}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="pr-panel" aria-labelledby="pr-related-heading">
        <h2 id="pr-related-heading">Related Civic Help Setu Guides</h2>
        <ul className="pr-related-list">
          {RELATED_PLATFORM_LINKS.map((link) => (
            <li key={link.to} className="pr-card">
              <Link to={link.to} className="pr-related-link">
                {link.title}
              </Link>
              <p className="pr-small pr-muted">{link.why}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="pr-panel" aria-labelledby="pr-glossary-heading">
        <h2 id="pr-glossary-heading">Plain-Language Panchayat Transparency Glossary</h2>
        <dl className="pr-glossary">
          {TRANSPARENCY_GLOSSARY.map((item) => (
            <div key={item.term} className="pr-glossary__item">
              <dt>{item.term}</dt>
              <dd>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
