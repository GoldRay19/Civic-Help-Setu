/**
 * @file WorkflowPanels.jsx
 * @description Tab panel components for the Municipal Building Safety Complaint
 * and Structural Risk Referral workflow (Issue #6927).
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RELATED_INTERNAL_GUIDES, STATE_PROFILES } from './catalog.js';
import {
  buildJsonExportPayload,
  buildLocalCorrectionDraft,
  buildPlainTextSummary,
  filterDocuments,
  filterSources,
} from './engine.js';
import {
  BUILDING_AGE_BRACKETS,
  BUILDING_TYPES,
  COMPLAINANT_ROLES,
  CORRECTION_ISSUE_TYPES,
  GOVERNANCE_TIER_LABELS,
  LOCAL_BODY_TYPES,
  NOTICE_STATUSES,
  RISK_SCENARIOS,
  TRACKER_STATUSES,
} from './schema.js';

function FreshnessBadge({ source }) {
  if (!source) return null;
  const cls = `mbsr-badge mbsr-badge-${source.status}`;
  return <span className={cls}>{source.statusLabel}</span>;
}

function PointOfUseSourceBox({ source, showAttentionNote = true }) {
  if (!source) return null;
  return (
    <div className="mbsr-meta" data-testid={`source-meta-${source.id}`}>
      <span>
        <strong>Authority:</strong> {source.authority}
      </span>
      <span>
        <strong>Geography:</strong> {source.geography}
      </span>
      <span>
        <strong>Verified:</strong> {source.lastVerifiedDate || 'Missing'}
      </span>
      <span>
        <strong>Rule Version:</strong> {source.ruleVersion}
      </span>
      <FreshnessBadge source={source} />
      {source.safeUrl ? (
        <a href={source.safeUrl} target="_blank" rel="noopener noreferrer">
          Official link ({source.safeUrl})
          <span className="mbsr-sr-only"> (opens in new tab)</span>
        </a>
      ) : (
        <span className="mbsr-badge mbsr-badge-incomplete">URL unverified / blocked</span>
      )}
      {showAttentionNote && source.needsAttention && (
        <div className="mbsr-point-warning" role="note">
          <span>
            <strong>Source note:</strong> {source.caveat || source.reason}
          </span>
          {source.fallbackChannel && (
            <span>
              {' '}
              <strong>Offline fallback:</strong> {source.fallbackChannel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function GuidedReferralPanel({ plan, answers, onAnswerChange, onJumpToTab }) {
  return (
    <div className="mbsr-panel">
      <section className="mbsr-card" aria-labelledby="mbsr-decision-heading">
        <h2 id="mbsr-decision-heading">Decision Points — Jurisdiction &amp; Risk Screening</h2>
        <p className="mbsr-muted">
          Choose the options that best describe your situation. No personal details, flat numbers,
          or photos are requested or uploaded.
        </p>

        <div className="mbsr-grid">
          <div className="mbsr-field">
            <label htmlFor="mbsr-risk-scenario">Observed Risk / Issue Type</label>
            <select
              id="mbsr-risk-scenario"
              value={answers.riskScenario}
              onChange={(e) => onAnswerChange('riskScenario', e.target.value)}
            >
              {RISK_SCENARIOS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mbsr-field">
            <label htmlFor="mbsr-state-code">State / UT</label>
            <select
              id="mbsr-state-code"
              value={answers.stateCode}
              onChange={(e) => onAnswerChange('stateCode', e.target.value)}
            >
              {STATE_PROFILES.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mbsr-field">
            <label htmlFor="mbsr-local-body">Local Body / Planning Area</label>
            <select
              id="mbsr-local-body"
              value={answers.localBodyType}
              onChange={(e) => onAnswerChange('localBodyType', e.target.value)}
            >
              {LOCAL_BODY_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mbsr-field">
            <label htmlFor="mbsr-building-type">Building / Occupancy Type</label>
            <select
              id="mbsr-building-type"
              value={answers.buildingType}
              onChange={(e) => onAnswerChange('buildingType', e.target.value)}
            >
              {BUILDING_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mbsr-field">
            <label htmlFor="mbsr-building-age">Approximate Building Age</label>
            <select
              id="mbsr-building-age"
              value={answers.buildingAge}
              onChange={(e) => onAnswerChange('buildingAge', e.target.value)}
            >
              {BUILDING_AGE_BRACKETS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mbsr-field">
            <label htmlFor="mbsr-complainant-role">Your Role / Privacy Sensitivity</label>
            <select
              id="mbsr-complainant-role"
              value={answers.complainantRole}
              onChange={(e) => onAnswerChange('complainantRole', e.target.value)}
            >
              {COMPLAINANT_ROLES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mbsr-field">
            <label htmlFor="mbsr-notice-status">Notice / Structural Report Status</label>
            <select
              id="mbsr-notice-status"
              value={answers.noticeStatus}
              onChange={(e) => onAnswerChange('noticeStatus', e.target.value)}
            >
              {NOTICE_STATUSES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {plan.alerts.length > 0 && (
        <section aria-label="Safety and jurisdiction alerts">
          {plan.alerts.map((alert) => (
            <div
              key={alert.id}
              className={`mbsr-banner ${
                alert.level === 'critical'
                  ? 'mbsr-banner-critical'
                  : alert.level === 'warning'
                    ? 'mbsr-banner-warning'
                    : ''
              }`}
              role={alert.level === 'critical' ? 'alert' : 'status'}
            >
              <strong>{alert.title}</strong>
              <p>{alert.message}</p>
            </div>
          ))}
        </section>
      )}

      <section className="mbsr-card" aria-labelledby="mbsr-tiers-heading">
        <div className="mbsr-status-bar">
          <h2 id="mbsr-tiers-heading">Four-Tier Authority Routing</h2>
          <span className="mbsr-badge">Rule Version: {plan.ruleVersion}</span>
        </div>
        <p className="mbsr-muted">
          Local note: {plan.stateProfile.helplineNote}
        </p>

        <ul className="mbsr-tier-list">
          {plan.authorityTiers.map((tierObj) => {
            const linkedSource = plan.allSources.find((s) => s.id === tierObj.sourceId);
            return (
              <li key={tierObj.tier} className="mbsr-list-item">
                <div>
                  <span className="mbsr-badge">
                    {GOVERNANCE_TIER_LABELS[tierObj.tier]}
                  </span>
                </div>
                <h3 style={{ marginTop: '0.45rem' }}>{tierObj.title}</h3>
                <p style={{ margin: '0.2rem 0' }}>
                  <strong>Authority:</strong> {tierObj.body}
                </p>
                <p style={{ margin: '0.2rem 0' }}>{tierObj.role}</p>
                {linkedSource && <PointOfUseSourceBox source={linkedSource} />}
              </li>
            );
          })}
        </ul>
      </section>

      {plan.hasDataQualityWarnings && (
        <section className="mbsr-banner mbsr-banner-warning" role="status">
          <strong>Data Freshness / Conflict Notice ({plan.dataQualityWarnings.length})</strong>
          <p>
            One or more relevant official sources in this view are flagged as aging, stale,
            incomplete, conflicting, or unavailable. Check the{' '}
            <button
              type="button"
              className="mbsr-btn"
              onClick={() => onJumpToTab('sources')}
            >
              Official Sources
            </button>{' '}
            tab for offline fallback channels before filing.
          </p>
        </section>
      )}
    </div>
  );
}

export function DocumentsChecklistPanel({
  plan,
  checkedDocs,
  onToggleDoc,
  onResetDocs,
}) {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');

  const filteredDocs = useMemo(
    () => filterDocuments(plan.documents, { category, query }),
    [plan.documents, category, query],
  );

  const completedCount = plan.documents.filter((d) => checkedDocs.includes(d.id)).length;

  return (
    <div className="mbsr-panel">
      <section className="mbsr-card" aria-labelledby="mbsr-docs-heading">
        <div className="mbsr-status-bar">
          <h2 id="mbsr-docs-heading">
            Document Preparation Checklist ({completedCount} / {plan.documents.length})
          </h2>
          <button type="button" className="mbsr-btn" onClick={onResetDocs}>
            Reset Ticks
          </button>
        </div>
        <p className="mbsr-muted">
          Ticks stay strictly inside your browser. Never upload photos, ownership deeds, Aadhaar,
          or private phone numbers to Civic Help Setu.
        </p>

        <div className="mbsr-grid" style={{ marginBottom: '0.85rem' }}>
          <div className="mbsr-field">
            <label htmlFor="mbsr-doc-category">Filter by category</label>
            <select
              id="mbsr-doc-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="all">All categories</option>
              <option value="core">Core complaint notes</option>
              <option value="evidence">Safe-distance observations</option>
              <option value="technical">Technical / audit records</option>
              <option value="notice">Notice / dispute documents</option>
              <option value="safety">Evacuation readiness</option>
            </select>
          </div>
          <div className="mbsr-field">
            <label htmlFor="mbsr-doc-search">Search checklist</label>
            <input
              id="mbsr-doc-search"
              type="search"
              placeholder="e.g. audit, notice, photo"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {filteredDocs.length === 0 ? (
          <div className="mbsr-empty" role="status">
            <p style={{ margin: '0 0 0.6rem' }}>
              No checklist items match your current filter. Clear the search or choose “All
              categories”.
            </p>
            <button
              type="button"
              className="mbsr-btn"
              onClick={() => {
                setCategory('all');
                setQuery('');
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <ul className="mbsr-doc-list">
            {filteredDocs.map((doc) => {
              const isChecked = checkedDocs.includes(doc.id);
              return (
                <li key={doc.id} className="mbsr-list-item mbsr-doc-item">
                  <input
                    id={`mbsr-check-${doc.id}`}
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleDoc(doc.id)}
                  />
                  <div>
                    <label htmlFor={`mbsr-check-${doc.id}`} style={{ fontWeight: 600 }}>
                      {doc.title}
                    </label>
                    <p style={{ margin: '0.2rem 0' }}>{doc.detail}</p>
                    <p className="mbsr-muted" style={{ margin: 0 }}>
                      <strong>Privacy tip:</strong> {doc.privacyTip}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

export function StagesAndStatusesPanel({ plan }) {
  return (
    <div className="mbsr-panel">
      <section className="mbsr-card" aria-labelledby="mbsr-stages-heading">
        <h2 id="mbsr-stages-heading">Typical Six-Stage Civic Workflow</h2>
        <p className="mbsr-muted">
          Timelines vary by state statute, hazard urgency, and local engineering capacity.
          Civic Help Setu does not track or guarantee government SLA outcomes.
        </p>
        <ol className="mbsr-stage-list">
          {plan.processStages.map((stage) => (
            <li key={stage.id} className="mbsr-list-item">
              <div className="mbsr-status-bar">
                <strong>
                  Stage {stage.step}: {stage.title}
                </strong>
                <span className="mbsr-badge">{stage.typicalTimeframe}</span>
              </div>
              <p style={{ margin: '0.3rem 0' }}>{stage.summary}</p>
              <p className="mbsr-muted" style={{ margin: 0 }}>
                <strong>Primary Actor:</strong> {stage.actor}
              </p>
              {stage.jurisdictionNote && (
                <p className="mbsr-muted" style={{ margin: '0.25rem 0 0' }}>
                  <strong>Selected State Context:</strong> {stage.jurisdictionNote}
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="mbsr-card" aria-labelledby="mbsr-status-glossary-heading">
        <h2 id="mbsr-status-glossary-heading">Status &amp; Notice Classification Guide</h2>
        <ul className="mbsr-stage-list">
          {plan.statusGlossary.map((entry) => (
            <li key={entry.code} className="mbsr-list-item">
              <strong>{entry.code}</strong>
              <p style={{ margin: '0.25rem 0' }}>{entry.meaning}</p>
              <p className="mbsr-muted" style={{ margin: 0 }}>
                <strong>Caution:</strong> {entry.caution}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mbsr-card" aria-labelledby="mbsr-escalation-heading">
        <h2 id="mbsr-escalation-heading">Safe Escalation Options</h2>
        <ul className="mbsr-stage-list">
          {plan.escalationOptions.map((esc) => (
            <li key={esc.id} className="mbsr-list-item">
              <div className="mbsr-status-bar">
                <strong>{esc.title}</strong>
                <span className="mbsr-badge">{esc.level}</span>
              </div>
              <p style={{ margin: '0.25rem 0' }}>
                <strong>When to use:</strong> {esc.whenToUse}
              </p>
              <p style={{ margin: '0.25rem 0' }}>
                <strong>Safe action:</strong> {esc.action}
              </p>
              {esc.source && <PointOfUseSourceBox source={esc.source} />}
            </li>
          ))}
        </ul>
      </section>

      <section className="mbsr-card" aria-labelledby="mbsr-related-heading">
        <h2 id="mbsr-related-heading">Related Civic Help Setu Guides</h2>
        <div className="mbsr-links-grid">
          {RELATED_INTERNAL_GUIDES.map((item) => (
            <div key={item.path} className="mbsr-list-item">
              <Link to={item.path}>{item.title}</Link>
              <p className="mbsr-muted" style={{ margin: '0.25rem 0 0' }}>
                {item.note}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function OfficialSourcesPanel({ plan }) {
  const [tier, setTier] = useState('all');
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');

  const filteredSources = useMemo(
    () => filterSources(plan.allSources, { tier, status, query }),
    [plan.allSources, tier, status, query],
  );

  return (
    <div className="mbsr-panel">
      <section className="mbsr-card" aria-labelledby="mbsr-sources-heading">
        <div className="mbsr-status-bar">
          <h2 id="mbsr-sources-heading">
            Official Source Registry &amp; Freshness ({filteredSources.length} / {plan.allSources.length})
          </h2>
          <span className="mbsr-badge">Reference Date: {plan.referenceDate}</span>
        </div>
        <p className="mbsr-muted">
          Every link is allowlist-checked for HTTPS official government/statutory domains. Aging,
          stale, incomplete, conflicting, and unavailable snapshots are surfaced explicitly.
        </p>

        <div className="mbsr-grid" style={{ marginBottom: '0.85rem' }}>
          <div className="mbsr-field">
            <label htmlFor="mbsr-src-tier">Governance tier</label>
            <select id="mbsr-src-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
              <option value="all">All tiers</option>
              <option value="central">Central</option>
              <option value="state">State / UT</option>
              <option value="district">District</option>
              <option value="local_body">Local body</option>
            </select>
          </div>
          <div className="mbsr-field">
            <label htmlFor="mbsr-src-status">Data quality / freshness</label>
            <select
              id="mbsr-src-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="verified">Verified</option>
              <option value="aging">Aging (&gt;90d)</option>
              <option value="stale">Stale (&gt;180d)</option>
              <option value="conflicting">Conflicting</option>
              <option value="incomplete">Incomplete metadata</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
          <div className="mbsr-field">
            <label htmlFor="mbsr-src-search">Search authority / state</label>
            <input
              id="mbsr-src-search"
              type="search"
              placeholder="e.g. BMC, Kerala, NBC, RTI"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {filteredSources.length === 0 ? (
          <div className="mbsr-empty" role="status">
            <p style={{ margin: '0 0 0.6rem' }}>
              No official sources match your filters. Reset tier, status, or search text.
            </p>
            <button
              type="button"
              className="mbsr-btn"
              onClick={() => {
                setTier('all');
                setStatus('all');
                setQuery('');
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <ul className="mbsr-source-list">
            {filteredSources.map((src) => (
              <li key={src.id} className="mbsr-list-item">
                <div className="mbsr-status-bar">
                  <strong>{src.title}</strong>
                  <FreshnessBadge source={src} />
                </div>
                <PointOfUseSourceBox source={src} showAttentionNote={false} />
                <p style={{ margin: '0.35rem 0 0.2rem' }}>{src.reason}</p>
                <p className="mbsr-muted" style={{ margin: '0.15rem 0' }}>
                  <strong>Caveat:</strong> {src.caveat}
                </p>
                <p className="mbsr-muted" style={{ margin: 0 }}>
                  <strong>Offline / fallback channel:</strong> {src.fallbackChannel}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function TrackerAndFeedbackPanel({
  plan,
  workspaceState,
  onAddTrackerEntry,
  onRemoveTrackerEntry,
  onClearAllData,
  storageMode,
}) {
  const [label, setLabel] = useState('');
  const [statusId, setStatusId] = useState('safety_screening');
  const [rawRef, setRawRef] = useState('');
  const [milestoneDate, setMilestoneDate] = useState('');
  const [note, setNote] = useState('');
  const [trackerErrors, setTrackerErrors] = useState([]);
  const [trackerNotice, setTrackerNotice] = useState('');

  const [exportFormat, setExportFormat] = useState('none');

  const [corrSourceId, setCorrSourceId] = useState(plan.allSources[0]?.id || '');
  const [corrIssueType, setCorrIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [corrSuggestedUrl, setCorrSuggestedUrl] = useState('');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrErrors, setCorrErrors] = useState([]);
  const [corrNotice, setCorrNotice] = useState('');
  const [corrDraft, setCorrDraft] = useState(null);

  function clearStaleCorrectionDraft() {
    if (corrDraft) setCorrDraft(null);
    if (corrNotice) setCorrNotice('');
  }

  const exportOutput = useMemo(() => {
    if (exportFormat === 'text') {
      return buildPlainTextSummary(plan, workspaceState.checkedDocs);
    }
    if (exportFormat === 'json') {
      return JSON.stringify(buildJsonExportPayload(plan, workspaceState), null, 2);
    }
    return '';
  }, [exportFormat, plan, workspaceState]);

  function handleSaveEntry(e) {
    e.preventDefault();
    const res = onAddTrackerEntry({
      label,
      stateCode: plan.answers.stateCode,
      statusId,
      maskedRef: rawRef,
      milestoneDate,
      note,
      updatedAt: plan.referenceDate,
    });
    if (res.errors && res.errors.length > 0) {
      setTrackerErrors(res.errors);
      setTrackerNotice('');
      return;
    }
    setTrackerErrors([]);
    const redactionNote =
      res.redactedKinds && res.redactedKinds.length > 0
        ? ` Auto-redacted sensitive fields: ${res.redactedKinds.join(', ')}.`
        : '';
    const activeMode = res.storageMode || storageMode;
    const storageDescription =
      activeMode === 'memory'
        ? 'Saved for this session only (memory fallback — storage unavailable).'
        : `Saved locally in browser (${activeMode}).`;
    setTrackerNotice(`${storageDescription} Never uploaded.${redactionNote}`);
    setLabel('');
    setRawRef('');
    setMilestoneDate('');
    setNote('');
  }

  function handleBuildCorrectionDraft(e) {
    e.preventDefault();
    const res = buildLocalCorrectionDraft(
      {
        sourceId: corrSourceId,
        issueType: corrIssueType,
        suggestedUrl: corrSuggestedUrl,
        summary: corrSummary,
      },
      plan.referenceDate,
    );
    if (res.errors && res.errors.length > 0) {
      setCorrErrors(res.errors);
      setCorrNotice('');
      setCorrDraft(null);
      return;
    }
    setCorrErrors([]);
    setCorrNotice(
      res.redactedKinds && res.redactedKinds.length > 0
        ? `Auto-redacted sensitive fields in local draft: ${res.redactedKinds.join(', ')}. Nothing was transmitted.`
        : 'Sanitized local correction draft ready. Nothing was transmitted.',
    );
    setCorrDraft(res.draft);
  }

  return (
    <div className="mbsr-panel">
      <section className="mbsr-card" aria-labelledby="mbsr-tracker-heading">
        <div className="mbsr-status-bar">
          <h2 id="mbsr-tracker-heading">Local Non-Personal Progress Tracker</h2>
          <button type="button" className="mbsr-btn mbsr-btn-danger" onClick={onClearAllData}>
            Clear Local Data
          </button>
        </div>
        <p className="mbsr-muted">
          Track dates and masked diary reference tails (last 4 characters only). Browser-only
          storage (max 30 notes; never uploaded or shown in any public view). Names, emails,
          Aadhaar, PAN, phone numbers, GPS coordinates, and flat numbers are auto-redacted.
        </p>

        <form onSubmit={handleSaveEntry} noValidate>
          <div className="mbsr-grid">
            <div className="mbsr-field">
              <label htmlFor="mbsr-entry-label">Short non-personal label *</label>
              <input
                id="mbsr-entry-label"
                type="text"
                placeholder="e.g. East wing beam crack — Ward 9"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                aria-invalid={trackerErrors.some((err) => /label/i.test(err)) || undefined}
                aria-describedby={trackerErrors.length > 0 ? 'mbsr-tracker-errors' : undefined}
              />
            </div>
            <div className="mbsr-field">
              <label htmlFor="mbsr-entry-status">Current stage</label>
              <select
                id="mbsr-entry-status"
                value={statusId}
                onChange={(e) => setStatusId(e.target.value)}
              >
                {TRACKER_STATUSES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="mbsr-field">
              <label htmlFor="mbsr-entry-ref">Optional reference code (auto-masked)</label>
              <input
                id="mbsr-entry-ref"
                type="text"
                placeholder="e.g. BMC-2026-4821"
                value={rawRef}
                onChange={(e) => setRawRef(e.target.value)}
              />
            </div>
            <div className="mbsr-field">
              <label htmlFor="mbsr-entry-date">Milestone date (YYYY-MM-DD)</label>
              <input
                id="mbsr-entry-date"
                type="text"
                placeholder="2026-12-30"
                value={milestoneDate}
                onChange={(e) => setMilestoneDate(e.target.value)}
                aria-invalid={trackerErrors.some((err) => /date/i.test(err)) || undefined}
                aria-describedby={trackerErrors.length > 0 ? 'mbsr-tracker-errors' : undefined}
              />
            </div>
          </div>

          <div className="mbsr-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="mbsr-entry-note">Factual note (no personal info)</label>
            <textarea
              id="mbsr-entry-note"
              rows={2}
              placeholder="e.g. Submitted visual observation log; waiting for ward engineer inspection."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {trackerErrors.length > 0 && (
            <ul id="mbsr-tracker-errors" className="mbsr-errors" role="alert">
              {trackerErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}

          {trackerNotice && (
            <p className="mbsr-banner" role="status" style={{ marginTop: '0.75rem' }}>
              {trackerNotice}
            </p>
          )}

          <div style={{ marginTop: '0.75rem' }}>
            <button type="submit" className="mbsr-btn mbsr-btn-primary">
              Save Local Note
            </button>
          </div>
        </form>

        <div style={{ marginTop: '1rem' }}>
          <h3>Saved Local Entries ({workspaceState.trackerEntries.length})</h3>
          {workspaceState.trackerEntries.length === 0 ? (
            <div className="mbsr-empty" role="status">
              No local tracker notes saved yet. Add a non-personal entry above to track progress.
            </div>
          ) : (
            <ul className="mbsr-stage-list">
              {workspaceState.trackerEntries.map((entry) => {
                const statusObj = TRACKER_STATUSES.find((s) => s.id === entry.statusId);
                return (
                  <li key={entry.id} className="mbsr-list-item">
                    <div className="mbsr-status-bar">
                      <strong>{entry.label}</strong>
                      <button
                        type="button"
                        className="mbsr-btn"
                        onClick={() => onRemoveTrackerEntry(entry.id)}
                      >
                        Remove
                      </button>
                    </div>
                    <div className="mbsr-meta">
                      <span>State: {entry.stateCode}</span>
                      <span>Stage: {statusObj ? statusObj.label : entry.statusId}</span>
                      {entry.maskedRef && <span>Ref: {entry.maskedRef}</span>}
                      {entry.milestoneDate && <span>Date: {entry.milestoneDate}</span>}
                    </div>
                    {entry.note && <p style={{ margin: '0.35rem 0 0' }}>{entry.note}</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <section className="mbsr-card" aria-labelledby="mbsr-export-heading">
        <h2 id="mbsr-export-heading">Safe Summary Export (Local Only)</h2>
        <div className="mbsr-toolbar">
          <button
            type="button"
            className="mbsr-btn"
            aria-pressed={exportFormat === 'text'}
            onClick={() => setExportFormat(exportFormat === 'text' ? 'none' : 'text')}
          >
            Preview Text Summary
          </button>
          <button
            type="button"
            className="mbsr-btn"
            aria-pressed={exportFormat === 'json'}
            onClick={() => setExportFormat(exportFormat === 'json' ? 'none' : 'json')}
          >
            Preview JSON Export
          </button>
        </div>
        {exportFormat !== 'none' && (
          <pre
            className="mbsr-export-box"
            style={{ marginTop: '0.75rem' }}
            tabIndex={0}
            aria-label={
              exportFormat === 'json'
                ? 'Local JSON export preview'
                : 'Local plain-text summary preview'
            }
          >
            {exportOutput}
          </pre>
        )}
      </section>

      <section className="mbsr-card" aria-labelledby="mbsr-corr-heading">
        <h2 id="mbsr-corr-heading">Draft a Source Correction Report (Local Only)</h2>
        <p className="mbsr-muted">
          Spot a broken official link, outdated section number, or conflicting circular? Generate a
          sanitized local draft (<code>transmitted: false</code>,{' '}
          <code>officiallyConfirmed: false</code>) to share with repository maintainers via GitHub
          issues.
        </p>

        <form onSubmit={handleBuildCorrectionDraft} noValidate>
          <div className="mbsr-grid">
            <div className="mbsr-field">
              <label htmlFor="mbsr-corr-source">Official source entry</label>
              <select
                id="mbsr-corr-source"
                value={corrSourceId}
                onChange={(e) => {
                  setCorrSourceId(e.target.value);
                  clearStaleCorrectionDraft();
                }}
              >
                {plan.allSources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="mbsr-field">
              <label htmlFor="mbsr-corr-type">Issue type</label>
              <select
                id="mbsr-corr-type"
                value={corrIssueType}
                onChange={(e) => {
                  setCorrIssueType(e.target.value);
                  clearStaleCorrectionDraft();
                }}
              >
                {CORRECTION_ISSUE_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="mbsr-field">
              <label htmlFor="mbsr-corr-url">Suggested official HTTPS URL (optional)</label>
              <input
                id="mbsr-corr-url"
                type="url"
                placeholder="https://portal.mcgm.gov.in/"
                value={corrSuggestedUrl}
                onChange={(e) => {
                  setCorrSuggestedUrl(e.target.value);
                  clearStaleCorrectionDraft();
                }}
                aria-invalid={corrErrors.some((err) => /url/i.test(err)) || undefined}
                aria-describedby={corrErrors.length > 0 ? 'mbsr-corr-errors' : undefined}
              />
            </div>
          </div>

          <div className="mbsr-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="mbsr-corr-summary">Describe discrepancy (min 12 chars, no PII)</label>
            <textarea
              id="mbsr-corr-summary"
              rows={2}
              placeholder="e.g. Ward structural audit FAQ circular updated with revised deadline."
              value={corrSummary}
              onChange={(e) => {
                setCorrSummary(e.target.value);
                clearStaleCorrectionDraft();
              }}
              aria-invalid={corrErrors.some((err) => /discrepancy/i.test(err)) || undefined}
              aria-describedby={corrErrors.length > 0 ? 'mbsr-corr-errors' : undefined}
            />
          </div>

          {corrErrors.length > 0 && (
            <ul id="mbsr-corr-errors" className="mbsr-errors" role="alert">
              {corrErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}

          <div style={{ marginTop: '0.75rem' }}>
            <button type="submit" className="mbsr-btn mbsr-btn-primary">
              Generate Local Correction Draft
            </button>
          </div>
        </form>

        {corrNotice && (
          <p className="mbsr-banner" role="status" style={{ marginTop: '0.75rem' }}>
            {corrNotice}
          </p>
        )}

        {corrDraft && (
          <pre
            className="mbsr-export-box"
            style={{ marginTop: '0.75rem' }}
            data-testid="correction-draft-output"
            tabIndex={0}
            aria-label="Sanitized local correction report draft JSON"
          >
            {JSON.stringify(corrDraft, null, 2)}
          </pre>
        )}
      </section>
    </div>
  );
}
