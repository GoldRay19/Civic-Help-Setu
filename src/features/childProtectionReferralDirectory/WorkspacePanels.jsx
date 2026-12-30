/**
 * @file WorkspacePanels.jsx
 * @description Accessible, modular UI panels for the Child Protection Service
 * Referral and Case-Safe Follow-Up Directory (#6899).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DECISION_QUESTIONS,
  EMERGENCY_CHANNELS,
  ESCALATION_LADDER,
  GUIDE_METADATA,
  PROCESS_STAGES,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import {
  buildSafeFollowUpSummary,
  validateCorrectionReport,
  validateFollowUpEntry,
} from './privacy.js';
import {
  AREA_TYPE_META,
  AREA_TYPES,
  CORRECTION_ISSUE_TYPES,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_META,
  FRESHNESS_STATUS,
  GEOGRAPHY_TIER_META,
  GEOGRAPHY_TIERS,
  sanitizeOfficialUrl,
} from './schema.js';

export function FreshnessBadge({ freshness }) {
  const meta = freshness?.meta || FRESHNESS_META[FRESHNESS_STATUS.INCOMPLETE];
  return (
    <span
      className={`cprd-badge cprd-badge--${meta.tone}`}
      title={meta.description}
    >
      <span aria-hidden="true">{meta.symbol}</span>{' '}
      <span>{meta.label}</span>
    </span>
  );
}

export function EmergencySafetyBanner() {
  return (
    <section
      className="cprd-emergency-banner"
      aria-labelledby="cprd-emergency-heading"
    >
      <div className="cprd-emergency-header">
        <h2 id="cprd-emergency-heading" className="cprd-emergency-title">
          Immediate Safety &amp; Safeguarding First
        </h2>
        <p className="cprd-emergency-disclaimer">
          <strong>Not a government service:</strong> {GUIDE_METADATA.scopeNotice}
        </p>
      </div>

      <div className="cprd-emergency-grid">
        {EMERGENCY_CHANNELS.map((channel) => {
          const urlCheck = sanitizeOfficialUrl(channel.sourceUrl);
          return (
            <div key={channel.id} className="cprd-emergency-card">
              <div className="cprd-emergency-num-row">
                <span className="cprd-emergency-number">{channel.number}</span>
                <span className="cprd-emergency-name">{channel.name}</span>
              </div>
              <p className="cprd-small-text">{channel.whenToUse}</p>
              <p className="cprd-meta-line">
                <span>Authority: {channel.issuingAuthority}</span>
                {' · '}
                <span>Version: {channel.ruleVersion}</span>
                {' · '}
                <span>Verified: {channel.lastVerifiedDate}</span>
                {' · '}
                {urlCheck.ok ? (
                  <a
                    href={urlCheck.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cprd-link"
                  >
                    Official source
                  </a>
                ) : (
                  <span>Official link unavailable</span>
                )}
              </p>
            </div>
          );
        })}
      </div>

      <p className="cprd-safeguard-strip">
        <strong>Section 74 JJ Act, 2015 Safeguard:</strong> {GUIDE_METADATA.safeguardingNotice}
      </p>
    </section>
  );
}

export function SourceProvenanceCard({ record, compact = false }) {
  if (!record) return null;
  const freshness = record.freshness;
  const safeUrl = freshness?.safeUrl || '';

  return (
    <article
      className={`cprd-source-card${compact ? ' cprd-source-card--compact' : ''}`}
      data-freshness={freshness?.status || 'unknown'}
    >
      <div className="cprd-source-card__top">
        <div>
          <span className="cprd-tier-pill">{record.tierLabel || record.tier}</span>
          <h4 className="cprd-source-card__title">{record.name}</h4>
        </div>
        <FreshnessBadge freshness={freshness} />
      </div>

      {!compact && <p className="cprd-small-text">{record.roleSummary}</p>}

      <dl className="cprd-meta-grid">
        <div>
          <dt>Issuing authority</dt>
          <dd>{record.issuingAuthority || 'Not specified (incomplete metadata)'}</dd>
        </div>
        <div>
          <dt>Applicable geography</dt>
          <dd>{record.applicableGeography || 'Not specified'}</dd>
        </div>
        <div>
          <dt>Rule / notice version</dt>
          <dd>{record.ruleVersion || 'Missing version'}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{record.lastVerifiedDate || 'Unverified / missing date'}</dd>
        </div>
        <div>
          <dt>Official source URL</dt>
          <dd>
            {safeUrl ? (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cprd-link"
              >
                {safeUrl}
              </a>
            ) : (
              <span>Unavailable or invalid official link</span>
            )}
          </dd>
        </div>
        {!compact && (
          <div>
            <dt>Public contact route</dt>
            <dd>{record.publicContactRoute || 'Confirm on official portal'}</dd>
          </div>
        )}
      </dl>

      {freshness?.reasons?.length > 0 && (
        <p className="cprd-source-card__note">
          <strong>Freshness note:</strong> {freshness.reasons.join(' ')}{' '}
          {freshness.meta?.userAction}
        </p>
      )}

      {record.supersededBy && (
        <p className="cprd-alert-inline cprd-alert-inline--danger">
          <strong>Superseded notice:</strong> Replaced by{' '}
          {record.supersededByLabel || record.supersededBy}
          {record.supersededByVersion ? ` (${record.supersededByVersion})` : ''}.
        </p>
      )}
    </article>
  );
}

export function DataQualityAlertBanner({ summary, fallbackAuthority }) {
  if (!summary?.hasIssues) return null;
  return (
    <section
      className="cprd-quality-banner"
      aria-label="Source quality and freshness alerts"
    >
      <h3 className="cprd-quality-banner__title">
        Transparent Source-Quality Alerts ({summary.alerts.length})
      </h3>
      <ul className="cprd-bullet-list">
        {summary.alerts.map((alert) => (
          <li key={alert}>{alert}</li>
        ))}
      </ul>
      {fallbackAuthority && (
        <p className="cprd-small-text">
          <strong>Verified fallback authority:</strong> {fallbackAuthority.name}
          {fallbackAuthority.freshness?.safeUrl ? (
            <>
              {' '}
              (
              <a
                href={fallbackAuthority.freshness.safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cprd-link"
              >
                {fallbackAuthority.freshness.safeUrl}
              </a>
              )
            </>
          ) : null}{' '}
          — also dial 1098 / 112 for urgent matters.
        </p>
      )}
    </section>
  );
}

export function GuidedWorkflowPanel({
  stateCode,
  onStateChange,
  areaType,
  onAreaTypeChange,
  answers,
  onAnswerChange,
  jurisdictionContext,
  workflowResult,
  onOpenTab,
}) {
  const { stateProfile, areaMeta, dataQualitySummary, fallbackAuthority, conflictGroups } =
    jurisdictionContext;

  return (
    <div className="cprd-stack">
      <section className="cprd-card" aria-labelledby="cprd-jurisdiction-heading">
        <h2 id="cprd-jurisdiction-heading" className="cprd-section-title">
          Step 1: Choose Jurisdiction &amp; Local Area Type
        </h2>
        <p className="cprd-muted-text">
          Child protection offices, helpline integration, and local committees vary across
          Central, State/UT, District, and Urban vs. Rural bodies.
        </p>

        <div className="cprd-form-grid">
          <div className="cprd-field">
            <label htmlFor="cprd-state-select" className="cprd-label">
              State / Union Territory
            </label>
            <select
              id="cprd-state-select"
              className="cprd-select"
              value={stateCode}
              onChange={(e) => onStateChange(e.target.value)}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name} ({s.kind})
                </option>
              ))}
            </select>
          </div>

          <fieldset className="cprd-fieldset">
            <legend className="cprd-label">Local Body Area Type</legend>
            <div className="cprd-radio-row">
              {Object.values(AREA_TYPES).map((type) => (
                <label key={type} className="cprd-radio-label">
                  <input
                    type="radio"
                    name="cprd-area-type"
                    value={type}
                    checked={areaType === type}
                    onChange={() => onAreaTypeChange(type)}
                  />
                  <span>{AREA_TYPE_META[type].label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="cprd-variation-box">
          <h3 className="cprd-subsection-title">
            {stateProfile.name} — {areaMeta.label} Structure
          </h3>
          <dl className="cprd-meta-grid">
            <div>
              <dt>District unit model</dt>
              <dd>{stateProfile.dcpuModel}</dd>
            </div>
            <div>
              <dt>Police special unit (SJPU)</dt>
              <dd>{stateProfile.sjpuModel}</dd>
            </div>
            <div>
              <dt>Local body committee</dt>
              <dd>{stateProfile.localBodySummary[areaType]}</dd>
            </div>
            <div>
              <dt>Helpline &amp; portal note</dt>
              <dd>
                {stateProfile.helplineIntegrationNote}{' '}
                {(() => {
                  const statePortal = sanitizeOfficialUrl(stateProfile.officialPortalUrl);
                  return statePortal.ok ? (
                    <a
                      href={statePortal.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cprd-link"
                    >
                      Official State portal
                    </a>
                  ) : (
                    <span>Official State portal link unavailable</span>
                  );
                })()}
              </dd>
            </div>
          </dl>
        </div>

        <DataQualityAlertBanner
          summary={dataQualitySummary}
          fallbackAuthority={fallbackAuthority}
        />

        {conflictGroups.length > 0 && (
          <section
            className="cprd-conflict-panel"
            aria-label="Conflicting official notices comparison"
          >
            <h3 className="cprd-subsection-title">
              Side-by-Side Comparison of Conflicting Official Notices
            </h3>
            {conflictGroups.map((group) => (
              <div key={group.groupId} className="cprd-conflict-group">
                <p className="cprd-small-text">{group.summary}</p>
                <div className="cprd-two-col">
                  {group.records.map((rec) => (
                    <SourceProvenanceCard key={rec.id} record={rec} compact />
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}
      </section>

      <section className="cprd-card" aria-labelledby="cprd-decisions-heading">
        <h2 id="cprd-decisions-heading" className="cprd-section-title">
          Step 2: Guided Decision Points (No Personal Data Required)
        </h2>
        <div className="cprd-stack">
          {DECISION_QUESTIONS.map((q) => (
            <fieldset key={q.id} className="cprd-fieldset">
              <legend className="cprd-label">{q.prompt}</legend>
              <p className="cprd-hint-text">{q.help}</p>
              <div className="cprd-option-grid">
                {q.options.map((opt) => {
                  const isSelected = answers[q.id] === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`cprd-choice-card${isSelected ? ' cprd-choice-card--selected' : ''}`}
                    >
                      <input
                        type="radio"
                        name={`cprd-q-${q.id}`}
                        value={opt.id}
                        checked={isSelected}
                        onChange={() => onAnswerChange(q.id, opt.id)}
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
      </section>

      <section
        className={`cprd-card cprd-outcome cprd-outcome--${workflowResult.priorityLevel}`}
        aria-labelledby="cprd-outcome-heading"
        aria-live="polite"
      >
        <div className="cprd-outcome__header">
          <span className="cprd-tier-pill">
            {workflowResult.priorityLevel === 'emergency'
              ? '⚠ Immediate Safety Priority'
              : workflowResult.priorityLevel === 'urgent_statutory'
                ? '● Urgent Statutory Route'
                : '○ Guided Navigation'}
          </span>
          <h2 id="cprd-outcome-heading" className="cprd-section-title">
            {workflowResult.headline}
          </h2>
        </div>

        <p>{workflowResult.summary}</p>
        <p className="cprd-small-text">
          <strong>Primary official authority:</strong> {workflowResult.primaryAuthorityLabel}
        </p>

        <div className="cprd-two-col">
          <div>
            <h3 className="cprd-subsection-title">Recommended Immediate Actions</h3>
            <ol className="cprd-numbered-list">
              {workflowResult.immediateSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
          <div>
            <h3 className="cprd-subsection-title">Tailored Guidance for Your Selection</h3>
            <p className="cprd-small-text">
              <strong>For your role:</strong> {workflowResult.roleGuidance}
            </p>
            <p className="cprd-small-text">
              <strong>Follow-up stage:</strong> {workflowResult.statusGuidance}
            </p>
            {workflowResult.fallbackNote && (
              <p className="cprd-alert-inline cprd-alert-inline--warn">
                {workflowResult.fallbackNote}
              </p>
            )}
          </div>
        </div>

        <div className="cprd-action-row">
          <button
            type="button"
            className="cprd-btn cprd-btn--primary"
            onClick={() => onOpenTab('checklist')}
          >
            Open Preparation Checklist &amp; Stages
          </button>
          <button
            type="button"
            className="cprd-btn cprd-btn--secondary"
            onClick={() => onOpenTab('directory')}
          >
            Inspect Full 4-Tier Directory
          </button>
          <button
            type="button"
            className="cprd-btn cprd-btn--secondary"
            onClick={() => onOpenTab('followup')}
          >
            Open Case-Safe Follow-Up Log
          </button>
        </div>

        <h3 className="cprd-subsection-title">
          Point-of-Use Official Sources &amp; Freshness
        </h3>
        <div className="cprd-source-grid">
          {workflowResult.linkedRecords.map((rec) => (
            <SourceProvenanceCard key={rec.id} record={rec} compact />
          ))}
        </div>
      </section>
    </div>
  );
}

export function DirectoryExplorerPanel({
  filteredRecords,
  filters,
  onFilterChange,
  onResetFilters,
  onReportCorrectionFor,
}) {
  const [selectedId, setSelectedId] = useState(null);
  const selectedRecord = filteredRecords.find((r) => r.id === selectedId) || null;

  return (
    <div className="cprd-stack">
      <section className="cprd-card" aria-labelledby="cprd-dir-heading">
        <h2 id="cprd-dir-heading" className="cprd-section-title">
          4-Tier Authority &amp; Official Source Directory
        </h2>
        <p className="cprd-muted-text">
          Filter across Central, State/UT, District, and Local Body records. Outdated,
          conflicting, stale, incomplete, and unavailable entries remain openly flagged.
        </p>

        <div className="cprd-filter-grid">
          <div className="cprd-field">
            <label htmlFor="cprd-search-input" className="cprd-label">
              Search directory
            </label>
            <input
              id="cprd-search-input"
              type="search"
              className="cprd-input"
              placeholder="e.g., CWC, TrackChild, Karnataka, VLCPC"
              value={filters.query}
              onChange={(e) => onFilterChange('query', e.target.value)}
            />
          </div>

          <div className="cprd-field">
            <label htmlFor="cprd-filter-state" className="cprd-label">
              State / UT
            </label>
            <select
              id="cprd-filter-state"
              className="cprd-select"
              value={filters.stateCode}
              onChange={(e) => onFilterChange('stateCode', e.target.value)}
            >
              <option value="ALL_STATES">All States &amp; Central</option>
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="cprd-field">
            <label htmlFor="cprd-filter-tier" className="cprd-label">
              Authority Tier
            </label>
            <select
              id="cprd-filter-tier"
              className="cprd-select"
              value={filters.tier}
              onChange={(e) => onFilterChange('tier', e.target.value)}
            >
              <option value="ALL_TIERS">All 4 Tiers</option>
              {Object.values(GEOGRAPHY_TIERS).map((tier) => (
                <option key={tier} value={tier}>
                  {GEOGRAPHY_TIER_META[tier].label}
                </option>
              ))}
            </select>
          </div>

          <div className="cprd-field">
            <label htmlFor="cprd-filter-area" className="cprd-label">
              Area Type
            </label>
            <select
              id="cprd-filter-area"
              className="cprd-select"
              value={filters.areaType}
              onChange={(e) => onFilterChange('areaType', e.target.value)}
            >
              <option value="ALL_AREAS">Urban &amp; Rural</option>
              {Object.values(AREA_TYPES).map((area) => (
                <option key={area} value={area}>
                  {AREA_TYPE_META[area].label}
                </option>
              ))}
            </select>
          </div>

          <div className="cprd-field">
            <label htmlFor="cprd-filter-freshness" className="cprd-label">
              Freshness Status
            </label>
            <select
              id="cprd-filter-freshness"
              className="cprd-select"
              value={filters.freshnessStatus}
              onChange={(e) => onFilterChange('freshnessStatus', e.target.value)}
            >
              <option value="ALL_STATUSES">All Freshness States</option>
              {Object.values(FRESHNESS_STATUS).map((status) => (
                <option key={status} value={status}>
                  {FRESHNESS_META[status].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="cprd-split-header">
          <p className="cprd-hint-text" aria-live="polite">
            Showing {filteredRecords.length} directory record{filteredRecords.length === 1 ? '' : 's'}.
            Only verified public metadata is displayed — no personal submissions ever appear here.
          </p>
          {(filters.query ||
            filters.stateCode !== 'ALL_STATES' ||
            filters.tier !== 'ALL_TIERS' ||
            filters.areaType !== 'ALL_AREAS' ||
            filters.freshnessStatus !== 'ALL_STATUSES') &&
            filteredRecords.length > 0 && (
              <button
                type="button"
                className="cprd-btn cprd-btn--small"
                onClick={onResetFilters}
              >
                Reset filters
              </button>
            )}
        </div>

        {filteredRecords.length === 0 ? (
          <EmptyState
            title="No matching directory entries"
            message="No authority records match your current search and filter combination. Statutory child protection services remain active — dial 1098 or 112 for urgent help."
            actionLabel="Reset all filters"
            onAction={onResetFilters}
            provenanceNote="National fallback: https://missionvatsalya.wcd.gov.in/ and https://ncpcr.gov.in/"
          />
        ) : (
          <div className="cprd-table-wrap">
            <table className="cprd-table">
              <caption>
                Child protection authorities across Central, State/UT, District, and Local tiers
                with provenance and freshness status
              </caption>
              <thead>
                <tr>
                  <th scope="col">Tier</th>
                  <th scope="col">Authority / Record</th>
                  <th scope="col">Geography &amp; Version</th>
                  <th scope="col">Last Verified</th>
                  <th scope="col">Freshness</th>
                  <th scope="col">Official Source &amp; Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((rec) => (
                  <tr key={rec.id}>
                    <td>
                      <span className="cprd-tier-pill">{rec.tierLabel}</span>
                    </td>
                    <td>
                      <strong>{rec.name}</strong>
                      <div className="cprd-table-sub">{rec.issuingAuthority || 'Missing authority'}</div>
                    </td>
                    <td>
                      <div>{rec.applicableGeography}</div>
                      <div className="cprd-table-sub">Version: {rec.ruleVersion || 'Missing'}</div>
                    </td>
                    <td>{rec.lastVerifiedDate || 'Unverified'}</td>
                    <td>
                      <FreshnessBadge freshness={rec.freshness} />
                    </td>
                    <td>
                      <div className="cprd-table-actions">
                        {rec.freshness.safeUrl ? (
                          <a
                            href={rec.freshness.safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="cprd-link"
                          >
                            Official link
                          </a>
                        ) : (
                          <span className="cprd-muted-text">No link</span>
                        )}
                        <button
                          type="button"
                          className="cprd-btn cprd-btn--small"
                          aria-expanded={selectedId === rec.id}
                          onClick={() =>
                            setSelectedId((prev) => (prev === rec.id ? null : rec.id))
                          }
                        >
                          {selectedId === rec.id ? 'Hide details' : 'Inspect'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {selectedRecord && (
          <div className="cprd-detail-drawer">
            <SourceProvenanceCard record={selectedRecord} />
            <div className="cprd-action-row">
              <button
                type="button"
                className="cprd-btn cprd-btn--secondary"
                onClick={() => onReportCorrectionFor(selectedRecord.id)}
              >
                Draft Source Correction for This Record
              </button>
              <button
                type="button"
                className="cprd-btn cprd-btn--small"
                onClick={() => setSelectedId(null)}
              >
                Close details
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export function ChecklistAndStagesPanel({
  checklistItems,
  checkedIds,
  onToggleChecked,
  enrichedRecords,
  situationLabel,
  areaLabel,
}) {
  const byId = useMemo(() => new Map(enrichedRecords.map((r) => [r.id, r])), [enrichedRecords]);
  const completedCount = checklistItems.filter((item) => checkedIds.includes(item.id)).length;

  return (
    <div className="cprd-stack">
      <section className="cprd-card" aria-labelledby="cprd-checklist-heading">
        <div className="cprd-split-header">
          <div>
            <h2 id="cprd-checklist-heading" className="cprd-section-title">
              Safe Preparation Checklist
            </h2>
            <p className="cprd-muted-text">
              Tailored for <strong>{situationLabel}</strong> · <strong>{areaLabel}</strong>.
              Checkboxes stay strictly in your browser.
            </p>
          </div>
          <span className="cprd-progress-pill" aria-live="polite">
            {completedCount} / {checklistItems.length} prepared
          </span>
        </div>

        {checklistItems.length === 0 ? (
          <EmptyState
            title="No checklist items for this selection"
            message="Dial 112 for immediate danger or 1098 for child care and protection guidance while verifying local requirements with your district DCPU or CWC."
            provenanceNote="National fallback: https://missionvatsalya.wcd.gov.in/"
          />
        ) : (
          <ul className="cprd-checklist">
            {checklistItems.map((item) => {
              const isChecked = checkedIds.includes(item.id);
              const reqMeta = item.requirementMeta;
              const src = item.sourceRecord;
              return (
                <li key={item.id} className="cprd-checklist__item">
                  <label className="cprd-checklist__label">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => onToggleChecked(item.id)}
                    />
                    <span>
                      <span className={`cprd-req-pill cprd-req-pill--${reqMeta.id}`}>
                        <span aria-hidden="true">{reqMeta.symbol}</span> {reqMeta.shortLabel}
                      </span>{' '}
                      <strong>{item.label}</strong>
                    </span>
                  </label>
                  <p className="cprd-checklist__meta">
                    {item.note} <em>({reqMeta.doesNotMean})</em>
                    {src && src.freshness?.safeUrl && (
                      <>
                        {' · '}
                        <a
                          href={src.freshness.safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cprd-link"
                        >
                          Source ({src.ruleVersion}, verified {src.lastVerifiedDate})
                        </a>
                      </>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="cprd-card" aria-labelledby="cprd-stages-heading">
        <h2 id="cprd-stages-heading" className="cprd-section-title">
          Official Process Stages &amp; What Each Stage Does Not Mean
        </h2>
        <ol className="cprd-stages-list">
          {PROCESS_STAGES.map((stage) => (
            <li key={stage.id} className="cprd-stage-card">
              <div className="cprd-stage-card__head">
                <span className="cprd-stage-num">Stage {stage.order}</span>
                <h3 className="cprd-subsection-title">{stage.title}</h3>
              </div>
              <p className="cprd-small-text">
                <strong>Authority:</strong> {stage.authorityLabel}
              </p>
              <p className="cprd-small-text">
                <strong>Official meaning:</strong> {stage.officialMeaning}
              </p>
              <p className="cprd-alert-inline cprd-alert-inline--warn">
                <strong>What this does NOT mean:</strong> {stage.doesNotMean}
              </p>
              <p className="cprd-meta-line">
                <strong>Timeline note:</strong> {stage.typicalWindow}
              </p>
              <div className="cprd-stage-sources">
                {stage.sourceIds
                  .map((id) => byId.get(id))
                  .filter((src) => Boolean(src?.freshness?.safeUrl))
                  .map((src) => (
                    <a
                      key={src.id}
                      href={src.freshness.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cprd-link"
                    >
                      {src.ruleVersion} · {src.freshness.meta.shortLabel} ({src.lastVerifiedDate})
                    </a>
                  ))}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="cprd-card" aria-labelledby="cprd-status-heading">
        <h2 id="cprd-status-heading" className="cprd-section-title">
          Status &amp; Terminology Explanations
        </h2>
        <div className="cprd-two-col">
          {STATUS_EXPLANATIONS.map((entry) => (
            <article key={entry.id} className="cprd-mini-card">
              <span className="cprd-tier-pill">{entry.category}</span>
              <h3 className="cprd-subsection-title">{entry.label}</h3>
              <p className="cprd-small-text">{entry.explanation}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function FollowUpTrackerPanel({
  followUpEntries,
  onAddEntry,
  onRemoveEntry,
  optInPersistence,
  onToggleOptIn,
  storageMessage,
  onClearAll,
  jurisdictionContext,
  checklistItems,
  checkedIds,
  workflowTitle,
}) {
  const [stageId, setStageId] = useState(PROCESS_STAGES[1].id);
  const [authorityTier, setAuthorityTier] = useState(GEOGRAPHY_TIERS.DISTRICT);
  const [actionDate, setActionDate] = useState(
    jurisdictionContext.referenceDate || DEFAULT_REFERENCE_DATE,
  );
  const [statusLabel, setStatusLabel] = useState('Awaiting official acknowledgement');
  const [publicRefTag, setPublicRefTag] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('');
  const [showExport, setShowExport] = useState(false);

  const summary = useMemo(() => {
    const checkedLabels = checklistItems
      .filter((item) => checkedIds.includes(item.id))
      .map((item) => item.label);
    return buildSafeFollowUpSummary({
      stateName: jurisdictionContext.stateProfile.name,
      areaTypeLabel: jurisdictionContext.areaMeta.label,
      referenceDate: jurisdictionContext.referenceDate,
      workflowTitle,
      checkedItems: checkedLabels,
      authorities: jurisdictionContext.scopedRecords,
      followUpEntries,
      qualityAlerts: jurisdictionContext.dataQualitySummary.alerts,
    });
  }, [checklistItems, checkedIds, jurisdictionContext, workflowTitle, followUpEntries]);

  function handleSubmit(event) {
    event.preventDefault();
    const result = validateFollowUpEntry({
      stageId,
      authorityTier,
      actionDate,
      statusLabel,
      publicRefTag,
      note,
    });
    if (!result.ok) {
      setErrors(result.errors);
      setFeedback('Entry blocked. Review the safeguarding and validation messages below.');
      return;
    }
    setErrors({});
    onAddEntry(result.entry);
    setPublicRefTag('');
    setNote('');
    setFeedback('Private non-identifying reminder added to this browser session.');
  }

  return (
    <div className="cprd-stack">
      <section className="cprd-card" aria-labelledby="cprd-followup-heading">
        <h2 id="cprd-followup-heading" className="cprd-section-title">
          Case-Safe Follow-Up Tracker (Private Session Only)
        </h2>
        <p className="cprd-alert-inline cprd-alert-inline--danger">
          <strong>Privacy guard active:</strong> Do NOT enter child names, school details,
          Aadhaar/PAN, phone numbers, emails, addresses, or descriptions of harm. Blocked
          patterns will be rejected and never stored or displayed publicly.
        </p>

        <div className="cprd-persistence-bar">
          <label className="cprd-checkbox-inline">
            <input
              type="checkbox"
              checked={optInPersistence}
              onChange={(e) => onToggleOptIn(e.target.checked)}
            />
            <span>
              Optionally save non-identifying progress on this device (off by default for
              shared-device safety)
            </span>
          </label>
          <button
            type="button"
            className="cprd-btn cprd-btn--danger"
            onClick={onClearAll}
          >
            Clear all local data
          </button>
        </div>
        {storageMessage && (
          <p className="cprd-hint-text" role="status" aria-live="polite">
            {storageMessage}
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate className="cprd-form">
          <div className="cprd-form-grid">
            <div className="cprd-field">
              <label htmlFor="cprd-fu-stage" className="cprd-label">
                Process Stage
              </label>
              <select
                id="cprd-fu-stage"
                className="cprd-select"
                value={stageId}
                onChange={(e) => setStageId(e.target.value)}
                aria-invalid={Boolean(errors.stageId)}
                aria-describedby={errors.stageId ? 'cprd-fu-stage-err' : undefined}
              >
                {PROCESS_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    Stage {st.order}: {st.title}
                  </option>
                ))}
              </select>
              {errors.stageId && (
                <p id="cprd-fu-stage-err" className="cprd-error-text" role="alert">
                  {errors.stageId}
                </p>
              )}
            </div>

            <div className="cprd-field">
              <label htmlFor="cprd-fu-tier" className="cprd-label">
                Authority Tier Contacted
              </label>
              <select
                id="cprd-fu-tier"
                className="cprd-select"
                value={authorityTier}
                onChange={(e) => setAuthorityTier(e.target.value)}
                aria-invalid={Boolean(errors.authorityTier)}
                aria-describedby={errors.authorityTier ? 'cprd-fu-tier-err' : undefined}
              >
                {Object.values(GEOGRAPHY_TIERS).map((tier) => (
                  <option key={tier} value={tier}>
                    {GEOGRAPHY_TIER_META[tier].label}
                  </option>
                ))}
              </select>
              {errors.authorityTier && (
                <p id="cprd-fu-tier-err" className="cprd-error-text" role="alert">
                  {errors.authorityTier}
                </p>
              )}
            </div>

            <div className="cprd-field">
              <label htmlFor="cprd-fu-date" className="cprd-label">
                Date (YYYY-MM-DD)
              </label>
              <input
                id="cprd-fu-date"
                type="date"
                className="cprd-input"
                value={actionDate}
                onChange={(e) => setActionDate(e.target.value)}
                aria-invalid={Boolean(errors.actionDate)}
                aria-describedby={errors.actionDate ? 'cprd-fu-date-err' : undefined}
              />
              {errors.actionDate && (
                <p id="cprd-fu-date-err" className="cprd-error-text" role="alert">
                  {errors.actionDate}
                </p>
              )}
            </div>

            <div className="cprd-field">
              <label htmlFor="cprd-fu-status" className="cprd-label">
                Personal Reminder Status
              </label>
              <select
                id="cprd-fu-status"
                className="cprd-select"
                value={statusLabel}
                onChange={(e) => setStatusLabel(e.target.value)}
              >
                <option value="Awaiting official acknowledgement">
                  Awaiting official acknowledgement
                </option>
                <option value="Reference received — pending review">
                  Reference received — pending review
                </option>
                <option value="Follow-up call scheduled">Follow-up call scheduled</option>
                <option value="Escalation step planned">Escalation step planned</option>
                <option value="Closed / transitioned per authority">
                  Closed / transitioned per authority
                </option>
              </select>
            </div>
          </div>

          <div className="cprd-field">
            <label htmlFor="cprd-fu-tag" className="cprd-label">
              Non-identifying Reminder Tag (optional)
            </label>
            <input
              id="cprd-fu-tag"
              type="text"
              className="cprd-input"
              placeholder="e.g., REF-2026-A (no phone/Aadhaar/name)"
              value={publicRefTag}
              onChange={(e) => setPublicRefTag(e.target.value)}
              aria-invalid={Boolean(errors.publicRefTag)}
              aria-describedby={errors.publicRefTag ? 'cprd-fu-tag-err' : 'cprd-fu-tag-hint'}
            />
            <p id="cprd-fu-tag-hint" className="cprd-hint-text">
              Short alphanumeric tag only; 10–12 digit numbers are blocked.
            </p>
            {errors.publicRefTag && (
              <p id="cprd-fu-tag-err" className="cprd-error-text" role="alert">
                {errors.publicRefTag}
              </p>
            )}
          </div>

          <div className="cprd-field">
            <label htmlFor="cprd-fu-note" className="cprd-label">
              Case-Safe Process Note (optional, max 300 chars)
            </label>
            <textarea
              id="cprd-fu-note"
              rows={3}
              className="cprd-textarea"
              placeholder="e.g., Asked district desk for updated sitting hours; follow up next week."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              aria-invalid={Boolean(errors.note)}
              aria-describedby={errors.note ? 'cprd-fu-note-err cprd-fu-note-count' : 'cprd-fu-note-count'}
            />
            <p id="cprd-fu-note-count" className="cprd-hint-text">
              {note.length} / 300 characters (non-identifying process notes only)
            </p>
            {errors.note && (
              <p id="cprd-fu-note-err" className="cprd-error-text" role="alert">
                {errors.note}
              </p>
            )}
          </div>

          <div className="cprd-action-row">
            <button type="submit" className="cprd-btn cprd-btn--primary">
              Add Private Follow-Up Reminder
            </button>
            <button
              type="button"
              className="cprd-btn cprd-btn--secondary"
              onClick={() => setShowExport((v) => !v)}
            >
              {showExport ? 'Hide Sanitized Summary' : 'Preview Sanitized Export Summary'}
            </button>
          </div>

          {feedback && (
            <p className="cprd-hint-text" role="status" aria-live="polite">
              {feedback}
            </p>
          )}
        </form>

        <div className="cprd-log-list">
          <h3 className="cprd-subsection-title">
            Your Session Reminders ({followUpEntries.length})
          </h3>
          {followUpEntries.length === 0 ? (
            <p className="cprd-muted-text">
              No private follow-up reminders recorded yet. Nothing entered here is sent to any server.
            </p>
          ) : (
            <ul className="cprd-reminder-ul">
              {followUpEntries.map((entry) => (
                <li key={entry.id} className="cprd-reminder-item">
                  <div>
                    <strong>{entry.actionDate}</strong> · {entry.authorityTier} · {entry.statusLabel}
                    <div className="cprd-table-sub">
                      Stage: {entry.stageId} · Tag: {entry.publicRefTag} · Private session only
                    </div>
                    {entry.note && <p className="cprd-small-text">{entry.note}</p>}
                  </div>
                  <button
                    type="button"
                    className="cprd-btn cprd-btn--small"
                    onClick={() => onRemoveEntry(entry.id)}
                    aria-label={`Remove reminder dated ${entry.actionDate}`}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {showExport && (
          <div className="cprd-export-box">
            <h3 className="cprd-subsection-title">Sanitized Plain-Text Preparation Summary</h3>
            <p className="cprd-hint-text">
              Redacted for defense-in-depth. Private preparation copy only — do not post publicly.
            </p>
            <pre className="cprd-pre">{summary.text}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function EscalationAndSourcesPanel({
  enrichedRecords,
  referenceDate = DEFAULT_REFERENCE_DATE,
  selectedRecordId,
  onSelectedRecordIdChange,
  correctionDrafts,
  onAddCorrectionDraft,
  onRemoveCorrectionDraft,
}) {
  const byId = useMemo(() => new Map(enrichedRecords.map((r) => [r.id, r])), [enrichedRecords]);
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [summary, setSummary] = useState('');
  const [officialEvidenceUrl, setOfficialEvidenceUrl] = useState('');
  const [suggestedVersion, setSuggestedVersion] = useState('');
  const [errors, setErrors] = useState({});
  const [statusMsg, setStatusMsg] = useState('');

  const effectiveRecordId = selectedRecordId || enrichedRecords[0]?.id || '';

  function handleCorrectionSubmit(event) {
    event.preventDefault();
    const result = validateCorrectionReport({
      recordId: effectiveRecordId,
      issueType,
      summary,
      officialEvidenceUrl,
      suggestedVersion,
      createdOn: referenceDate,
    });
    if (!result.ok) {
      setErrors(result.errors);
      setStatusMsg('Correction draft blocked. Fix the validation or privacy warnings below.');
      return;
    }
    setErrors({});
    onAddCorrectionDraft(result.report);
    setSummary('');
    setOfficialEvidenceUrl('');
    setSuggestedVersion('');
    setStatusMsg(
      'Private correction draft prepared locally (not transmitted and never shown in the public directory).',
    );
  }

  return (
    <div className="cprd-stack">
      <section className="cprd-card" aria-labelledby="cprd-escalation-heading">
        <h2 id="cprd-escalation-heading" className="cprd-section-title">
          Safe Ordered Escalation Ladder
        </h2>
        <ol className="cprd-stages-list">
          {ESCALATION_LADDER.map((tier) => {
            const src = byId.get(tier.sourceId);
            return (
              <li key={tier.step} className="cprd-stage-card">
                <div className="cprd-stage-card__head">
                  <span className="cprd-stage-num">Step {tier.step}</span>
                  <h3 className="cprd-subsection-title">{tier.title}</h3>
                </div>
                <p className="cprd-small-text">
                  <strong>Authorities:</strong> {tier.bodies}
                </p>
                <p className="cprd-small-text">
                  <strong>When to escalate:</strong> {tier.whenToEscalate}
                </p>
                {src && (
                  <div className="cprd-stage-sources">
                    <FreshnessBadge freshness={src.freshness} />
                    <span className="cprd-meta-line">
                      {src.freshness?.safeUrl ? (
                        <a
                          href={src.freshness.safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cprd-link"
                        >
                          {src.issuingAuthority}
                        </a>
                      ) : (
                        <span>{src.issuingAuthority || 'Source link unavailable'}</span>
                      )}
                      {' · '}
                      <span>{src.ruleVersion || 'Missing version'}</span>
                      {' · '}
                      <span>Verified {src.lastVerifiedDate || 'Unverified'}</span>
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="cprd-card" aria-labelledby="cprd-correction-heading">
        <h2 id="cprd-correction-heading" className="cprd-section-title">
          Report Outdated, Broken, or Conflicting Directory Metadata
        </h2>
        <p className="cprd-muted-text">
          Draft a non-identifying source correction note. Drafts are flagged{' '}
          <code>private_review_only</code> and <strong>never appear in the public directory</strong>.
          This browser tool does not transmit reports over the network.
        </p>

        <form onSubmit={handleCorrectionSubmit} noValidate className="cprd-form">
          <div className="cprd-form-grid">
            <div className="cprd-field">
              <label htmlFor="cprd-corr-record" className="cprd-label">
                Directory Record
              </label>
              <select
                id="cprd-corr-record"
                className="cprd-select"
                value={effectiveRecordId}
                onChange={(e) => onSelectedRecordIdChange(e.target.value)}
                aria-invalid={Boolean(errors.recordId)}
                aria-describedby={errors.recordId ? 'cprd-corr-record-err' : undefined}
              >
                {enrichedRecords.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    [{rec.tierLabel}] {rec.name} ({rec.freshness.meta.shortLabel})
                  </option>
                ))}
              </select>
              {errors.recordId && (
                <p id="cprd-corr-record-err" className="cprd-error-text" role="alert">
                  {errors.recordId}
                </p>
              )}
            </div>

            <div className="cprd-field">
              <label htmlFor="cprd-corr-type" className="cprd-label">
                Correction Category
              </label>
              <select
                id="cprd-corr-type"
                className="cprd-select"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              >
                {CORRECTION_ISSUE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="cprd-form-grid">
            <div className="cprd-field">
              <label htmlFor="cprd-corr-url" className="cprd-label">
                Official Evidence URL (optional, HTTPS .gov.in / .nic.in)
              </label>
              <input
                id="cprd-corr-url"
                type="url"
                className="cprd-input"
                placeholder="https://wcd.gov.in/..."
                value={officialEvidenceUrl}
                onChange={(e) => setOfficialEvidenceUrl(e.target.value)}
                aria-invalid={Boolean(errors.officialEvidenceUrl)}
                aria-describedby={errors.officialEvidenceUrl ? 'cprd-corr-url-err' : undefined}
              />
              {errors.officialEvidenceUrl && (
                <p id="cprd-corr-url-err" className="cprd-error-text" role="alert">
                  {errors.officialEvidenceUrl}
                </p>
              )}
            </div>

            <div className="cprd-field">
              <label htmlFor="cprd-corr-ver" className="cprd-label">
                New Circular / Version Reference (optional)
              </label>
              <input
                id="cprd-corr-ver"
                type="text"
                className="cprd-input"
                placeholder="e.g., MV-Circular-2026-Rev3"
                value={suggestedVersion}
                onChange={(e) => setSuggestedVersion(e.target.value)}
                aria-invalid={Boolean(errors.suggestedVersion)}
                aria-describedby={errors.suggestedVersion ? 'cprd-corr-ver-err' : undefined}
              />
              {errors.suggestedVersion && (
                <p id="cprd-corr-ver-err" className="cprd-error-text" role="alert">
                  {errors.suggestedVersion}
                </p>
              )}
            </div>
          </div>

          <div className="cprd-field">
            <label htmlFor="cprd-corr-summary" className="cprd-label">
              Metadata Issue Summary (min 15 chars, NO child or case details)
            </label>
            <textarea
              id="cprd-corr-summary"
              rows={3}
              className="cprd-textarea"
              placeholder="Explain which published link, circular version, or office notice needs updating."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              aria-invalid={Boolean(errors.summary)}
              aria-describedby={
                errors.summary ? 'cprd-corr-summary-err cprd-corr-summary-count' : 'cprd-corr-summary-count'
              }
            />
            <p id="cprd-corr-summary-count" className="cprd-hint-text">
              {summary.length} / 500 characters (minimum 15 characters; metadata only)
            </p>
            {errors.summary && (
              <p id="cprd-corr-summary-err" className="cprd-error-text" role="alert">
                {errors.summary}
              </p>
            )}
          </div>

          <button type="submit" className="cprd-btn cprd-btn--primary">
            Save Private Correction Draft
          </button>

          {statusMsg && (
            <p className="cprd-hint-text" role="status" aria-live="polite">
              {statusMsg}
            </p>
          )}
        </form>

        {correctionDrafts.length > 0 && (
          <div className="cprd-log-list">
            <h3 className="cprd-subsection-title">
              Private Correction Drafts ({correctionDrafts.length} — Not Public)
            </h3>
            <ul className="cprd-reminder-ul">
              {correctionDrafts.map((draft) => (
                <li key={draft.id} className="cprd-reminder-item">
                  <div>
                    <strong>{draft.recordId}</strong> · {draft.issueType} ·{' '}
                    <span className="cprd-tier-pill">{draft.visibility}</span>
                    <p className="cprd-small-text">{draft.summary}</p>
                    {draft.officialEvidenceUrl && (
                      <a
                        href={draft.officialEvidenceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cprd-link"
                      >
                        {draft.officialEvidenceUrl}
                      </a>
                    )}
                  </div>
                  {onRemoveCorrectionDraft && (
                    <button
                      type="button"
                      className="cprd-btn cprd-btn--small"
                      onClick={() => onRemoveCorrectionDraft(draft.id)}
                      aria-label={`Remove correction draft for ${draft.recordId}`}
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="cprd-card" aria-labelledby="cprd-ledger-heading">
        <h2 id="cprd-ledger-heading" className="cprd-section-title">
          Complete Official Source &amp; Freshness Legend
        </h2>
        <div className="cprd-legend-grid">
          {Object.values(FRESHNESS_STATUS).map((status) => {
            const meta = FRESHNESS_META[status];
            return (
              <div key={status} className="cprd-mini-card">
                <FreshnessBadge freshness={{ status, meta }} />
                <p className="cprd-small-text">{meta.description}</p>
              </div>
            );
          })}
        </div>
        <div className="cprd-source-grid cprd-mt">
          {enrichedRecords.map((rec) => (
            <SourceProvenanceCard key={rec.id} record={rec} compact />
          ))}
        </div>
      </section>
    </div>
  );
}
