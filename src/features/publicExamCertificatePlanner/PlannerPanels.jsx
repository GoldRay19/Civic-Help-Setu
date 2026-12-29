import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AMBIGUITY_SEVERITIES,
  AMBIGUITY_TYPES,
  AMBIGUITY_TYPE_LABELS,
  AUTHORITY_TIER_LABELS,
  COMMUNITY_MODERATION_STATUSES,
  COMMUNITY_MODERATION_STATUS_LABELS,
  COMMUNITY_REPORT_CATEGORIES,
  COMMUNITY_REPORT_CATEGORY_LABELS,
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_LABELS,
  RECORD_AVAILABILITY_LABELS,
  RECORD_AVAILABILITY_STATES,
  ROLE_LABELS,
  SERVICE_REQUEST_TYPES,
  SERVICE_REQUEST_TYPE_LABELS,
  UNCERTAINTY_STATES,
  UNCERTAINTY_STATE_LABELS,
  WORKFLOW_STAGES,
  WORKFLOW_STAGE_LABELS,
  WORKFLOW_TRANSITIONS,
} from './schema.js';
import {
  DOCUMENT_CHECKLIST_BY_REQUEST,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  RACI_MATRIX,
  RELATED_INTERNAL_LINKS,
} from './catalog.js';
import {
  checkRolePermission,
  deriveCaseUncertainty,
  diffCaseSnapshots,
  evaluateSourceFreshness,
  filterCases,
  getReadinessBlockers,
  resolveJurisdictionProfile,
} from './engine.js';
import {
  detectCredentialOrUploadPrompt,
  detectSensitiveData,
  redactSensitiveText,
  safeOfficialHttpsUrl,
} from './privacy.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

export function CaseQueuePanel({
  cases,
  selectedCaseId,
  onSelectCase,
  configOverrides,
  referenceDate,
}) {
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [requestTypeFilter, setRequestTypeFilter] = useState('all');
  const [uncertaintyFilter, setUncertaintyFilter] = useState('all');

  const filtered = useMemo(
    () =>
      filterCases(
        cases,
        {
          query,
          stage: stageFilter,
          jurisdictionId: jurisdictionFilter,
          requestType: requestTypeFilter,
          uncertaintyState: uncertaintyFilter,
        },
        { sources: OFFICIAL_SOURCES, configOverrides, referenceDate },
      ),
    [
      cases,
      query,
      stageFilter,
      jurisdictionFilter,
      requestTypeFilter,
      uncertaintyFilter,
      configOverrides,
      referenceDate,
    ],
  );

  const resetFilters = () => {
    setQuery('');
    setStageFilter('all');
    setJurisdictionFilter('all');
    setRequestTypeFilter('all');
    setUncertaintyFilter('all');
  };

  return (
    <section aria-labelledby="pec-queue-heading" className="pec-section">
      <div className="pec-section__head">
        <h2 id="pec-queue-heading">Illustrative Planning Cases</h2>
        <p className="pec-muted">
          Filter privacy-safe drafts by stage, board jurisdiction, request type, or source certainty state. All records are informational only.
        </p>
      </div>

      <div className="pec-filters" role="search" aria-label="Filter certificate planning cases">
        <label className="pec-field">
          <span>Search masked ref or title</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., PEC-CBSE or spelling"
          />
        </label>

        <label className="pec-field">
          <span>Stage</span>
          <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
            <option value="all">All stages</option>
            {WORKFLOW_STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {WORKFLOW_STAGE_LABELS[stage]}
              </option>
            ))}
          </select>
        </label>

        <label className="pec-field">
          <span>Board / Jurisdiction</span>
          <select
            value={jurisdictionFilter}
            onChange={(e) => setJurisdictionFilter(e.target.value)}
          >
            <option value="all">All boards</option>
            {JURISDICTION_PROFILES.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>
        </label>

        <label className="pec-field">
          <span>Request Type</span>
          <select
            value={requestTypeFilter}
            onChange={(e) => setRequestTypeFilter(e.target.value)}
          >
            <option value="all">All types</option>
            {SERVICE_REQUEST_TYPES.map((t) => (
              <option key={t} value={t}>
                {SERVICE_REQUEST_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </label>

        <label className="pec-field">
          <span>Certainty / Data State</span>
          <select
            value={uncertaintyFilter}
            onChange={(e) => setUncertaintyFilter(e.target.value)}
          >
            <option value="all">All states</option>
            {UNCERTAINTY_STATES.map((u) => (
              <option key={u} value={u}>
                {UNCERTAINTY_STATE_LABELS[u]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching planning drafts"
          message="No cases match the active filters."
          actionLabel="Reset filters"
          onAction={resetFilters}
          provenanceNote="Informational workspace only; zero personal records are fetched from external servers."
        />
      ) : (
        <div className="pec-case-grid">
          {filtered.map((item) => {
            const profile = resolveJurisdictionProfile(
              item.jurisdictionId,
              configOverrides,
              referenceDate,
            );
            const uncertainty = deriveCaseUncertainty(
              item,
              OFFICIAL_SOURCES,
              profile,
              referenceDate,
            );
            const openAmbCount = (item.ambiguities || []).filter(
              (a) => a.status === 'open',
            ).length;
            const isSelected = item.id === selectedCaseId;

            return (
              <article
                key={item.id}
                className={`pec-card ${isSelected ? 'pec-card--selected' : ''}`}
              >
                <div className="pec-card__top">
                  <span className="pec-ref-pill">{item.maskedRef}</span>
                  <span className={`pec-badge pec-badge--${uncertainty.state}`}>
                    {uncertainty.label}
                  </span>
                </div>
                <h3 className="pec-card__title">{item.title}</h3>
                <dl className="pec-kv">
                  <div>
                    <dt>Board</dt>
                    <dd>{profile.name}</dd>
                  </div>
                  <div>
                    <dt>Request</dt>
                    <dd>{SERVICE_REQUEST_TYPE_LABELS[item.requestType]}</dd>
                  </div>
                  <div>
                    <dt>Stage</dt>
                    <dd>{WORKFLOW_STAGE_LABELS[item.stage]}</dd>
                  </div>
                  <div>
                    <dt>Open Holds</dt>
                    <dd>{openAmbCount}</dd>
                  </div>
                </dl>
                <div className="pec-card__footer">
                  <span className="pec-pill-neutral">Not officially confirmed</span>
                  <button
                    type="button"
                    className="pec-btn pec-btn--primary"
                    onClick={() => onSelectCase(item.id)}
                  >
                    Open Review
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

export function ReviewWorkbenchPanel({
  selectedCase,
  activeRole,
  configOverrides,
  referenceDate,
  onTransitionStage,
  onFlagAmbiguity,
  onResolveAmbiguity,
  onToggleChecklist,
}) {
  const [targetStage, setTargetStage] = useState('');
  const [stageNote, setStageNote] = useState('');
  const [ambType, setAmbType] = useState(AMBIGUITY_TYPES[0]);
  const [ambSeverity, setAmbSeverity] = useState('medium');
  const [ambSummary, setAmbSummary] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState({});

  if (!selectedCase) {
    return (
      <EmptyState
        title="Select a planning case"
        message="Choose a case from the Case Queue to inspect authority mapping, checklists, ambiguity holds, and readiness gates."
      />
    );
  }

  const profile = resolveJurisdictionProfile(
    selectedCase.jurisdictionId,
    configOverrides,
    referenceDate,
  );
  const uncertainty = deriveCaseUncertainty(
    selectedCase,
    OFFICIAL_SOURCES,
    profile,
    referenceDate,
  );
  const blockers = getReadinessBlockers(
    selectedCase,
    OFFICIAL_SOURCES,
    profile,
    referenceDate,
  );
  const checklist = DOCUMENT_CHECKLIST_BY_REQUEST[selectedCase.requestType] || [];
  const allowedNextStages = WORKFLOW_TRANSITIONS[selectedCase.stage] || [];
  const effectiveTarget =
    targetStage && allowedNextStages.includes(targetStage)
      ? targetStage
      : allowedNextStages[0] || '';

  const canResolvePerm = checkRolePermission(activeRole, 'canResolveAmbiguity');
  const canFlagPerm = checkRolePermission(activeRole, 'canFlagAmbiguity');
  const canAdvancePerm = checkRolePermission(activeRole, 'canAdvanceStage');

  const handleStageSubmit = (e) => {
    e.preventDefault();
    if (!effectiveTarget) return;
    onTransitionStage(selectedCase.id, effectiveTarget, stageNote);
    setStageNote('');
  };

  const handleFlagSubmit = (e) => {
    e.preventDefault();
    onFlagAmbiguity(selectedCase.id, {
      type: ambType,
      severity: ambSeverity,
      summary: ambSummary,
    });
    setAmbSummary('');
  };

  return (
    <section aria-labelledby="pec-workbench-heading" className="pec-section">
      <div className="pec-section__head">
        <div className="pec-inline-badges">
          <span className="pec-ref-pill">{selectedCase.maskedRef}</span>
          <span className="pec-pill-neutral">
            {WORKFLOW_STAGE_LABELS[selectedCase.stage]}
          </span>
          <span className={`pec-badge pec-badge--${uncertainty.state}`}>
            {uncertainty.label}
          </span>
        </div>
        <h2 id="pec-workbench-heading">{selectedCase.title}</h2>
        <p className="pec-muted">{uncertainty.reason}</p>
      </div>

      {blockers.length > 0 && (
        <div className="pec-alert pec-alert--warn" role="status">
          <strong>Checklist Readiness Blockers ({blockers.length}):</strong>
          <ul>
            {blockers.map((b, idx) => (
              <li key={idx}>{b}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="pec-two-col">
        <div className="pec-panel">
          <h3>Authority Escalation Chain ({profile.level})</h3>
          <p className="pec-muted">{profile.forwardingRule}</p>
          <ol className="pec-chain">
            {profile.authorityChain.map((step, index) => (
              <li key={`${step.tier}-${index}`}>
                <strong>{AUTHORITY_TIER_LABELS[step.tier] || step.tier}</strong>
                <span>{step.unit}</span>
              </li>
            ))}
          </ol>
          <dl className="pec-kv">
            <div>
              <dt>Estimated processing (unconfirmed)</dt>
              <dd>
                {profile.effectiveMinDays}–{profile.effectiveMaxDays} days (indicative)
              </dd>
            </div>
            <div>
              <dt>Fee note</dt>
              <dd>{profile.feeGuidanceNote}</dd>
            </div>
            <div>
              <dt>Record availability</dt>
              <dd>{RECORD_AVAILABILITY_LABELS[selectedCase.recordAvailability]}</dd>
            </div>
            <div>
              <dt>Digital repository</dt>
              <dd>{profile.digitalRepositoryStatus}</dd>
            </div>
          </dl>
        </div>

        <div className="pec-panel">
          <h3>Document Preparation Checklist</h3>
          <p className="pec-muted">
            Local progress only. Never upload or paste scanned certificates or ID numbers into this browser tool.
          </p>
          <ul className="pec-checklist">
            {checklist.map((item, idx) => {
              const checked = (selectedCase.completedChecklistIndices || []).includes(idx);
              return (
                <li key={idx}>
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!canAdvancePerm.allowed}
                      onChange={() => onToggleChecklist(selectedCase.id, idx)}
                    />
                    <span>{item}</span>
                  </label>
                </li>
              );
            })}
          </ul>

          <form onSubmit={handleStageSubmit} className="pec-form-stack">
            <h4>Transition Workflow Stage</h4>
            <label className="pec-field">
              <span>Next stage</span>
              <select
                value={effectiveTarget}
                onChange={(e) => setTargetStage(e.target.value)}
                disabled={!canAdvancePerm.allowed}
              >
                {allowedNextStages.map((s) => (
                  <option key={s} value={s}>
                    {WORKFLOW_STAGE_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="pec-field">
              <span>Transition note (PII auto-redacted)</span>
              <input
                type="text"
                value={stageNote}
                onChange={(e) => setStageNote(e.target.value)}
                placeholder="Brief non-identifying reason"
                disabled={!canAdvancePerm.allowed}
              />
            </label>
            <button
              type="submit"
              className="pec-btn pec-btn--primary"
              disabled={!canAdvancePerm.allowed}
            >
              Update Stage
            </button>
            {!canAdvancePerm.allowed && (
              <p className="pec-hint">{canAdvancePerm.reason}</p>
            )}
          </form>
        </div>
      </div>

      <div className="pec-panel">
        <h3>Ambiguity Holds & Separation-of-Duties Review</h3>
        <p className="pec-muted">
          The role that raises an ambiguity hold cannot resolve it. Switch to another reviewer role (e.g., Records & Compliance Reviewer) to clear or escalate externally.
        </p>

        {(selectedCase.ambiguities || []).length === 0 ? (
          <p className="pec-muted">No ambiguity holds recorded on this draft.</p>
        ) : (
          <div className="pec-amb-list">
            {selectedCase.ambiguities.map((amb) => {
              const sameRole = amb.raisedByRole === activeRole;
              const noteValue = resolutionNotes[amb.id] || '';
              return (
                <article
                  key={amb.id}
                  className={`pec-amb-card pec-amb-card--${amb.status}`}
                >
                  <div className="pec-card__top">
                    <span className="pec-pill-neutral">
                      {AMBIGUITY_TYPE_LABELS[amb.type] || amb.type}
                    </span>
                    <span className={`pec-badge pec-badge--sev-${amb.severity}`}>
                      Severity: {amb.severity} · {amb.status}
                    </span>
                  </div>
                  <p>{amb.summary}</p>
                  <p className="pec-small">
                    Raised by <strong>{ROLE_LABELS[amb.raisedByRole]}</strong> on {amb.raisedAt}
                  </p>
                  {amb.status !== 'open' ? (
                    <p className="pec-small">
                      <strong>Outcome ({amb.status}):</strong> {amb.resolutionNote} (by{' '}
                      {ROLE_LABELS[amb.resolvedByRole] || amb.resolvedByRole} on {amb.resolvedAt})
                    </p>
                  ) : (
                    <div className="pec-amb-resolve">
                      <label className="pec-field">
                        <span>Review note (min 8 chars)</span>
                        <input
                          type="text"
                          value={noteValue}
                          onChange={(e) =>
                            setResolutionNotes((prev) => ({
                              ...prev,
                              [amb.id]: e.target.value,
                            }))
                          }
                          placeholder="Document official circular check or external escalation step"
                          disabled={!canResolvePerm.allowed}
                        />
                      </label>
                      <div className="pec-btn-row">
                        <button
                          type="button"
                          className="pec-btn pec-btn--primary"
                          disabled={!canResolvePerm.allowed}
                          onClick={() =>
                            onResolveAmbiguity(
                              selectedCase.id,
                              amb.id,
                              'resolved',
                              noteValue,
                            )
                          }
                        >
                          Resolve Ambiguity
                        </button>
                        <button
                          type="button"
                          className="pec-btn"
                          disabled={!canResolvePerm.allowed}
                          onClick={() =>
                            onResolveAmbiguity(
                              selectedCase.id,
                              amb.id,
                              'escalated_external',
                              noteValue,
                            )
                          }
                        >
                          Escalate Externally
                        </button>
                      </div>
                      {sameRole && canResolvePerm.allowed && (
                        <p className="pec-hint">
                          Separation of duties applies: switching away from{' '}
                          <strong>{ROLE_LABELS[activeRole]}</strong> is required to resolve this hold.
                        </p>
                      )}
                      {!canResolvePerm.allowed && (
                        <p className="pec-hint">{canResolvePerm.reason}</p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        <form onSubmit={handleFlagSubmit} className="pec-form-grid">
          <h4>Flag New Ambiguity Hold</h4>
          <label className="pec-field">
            <span>Ambiguity type</span>
            <select value={ambType} onChange={(e) => setAmbType(e.target.value)}>
              {AMBIGUITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {AMBIGUITY_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="pec-field">
            <span>Severity</span>
            <select
              value={ambSeverity}
              onChange={(e) => setAmbSeverity(e.target.value)}
            >
              {AMBIGUITY_SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="pec-field pec-field--wide">
            <span>Summary (min 8 chars, PII redacted)</span>
            <input
              type="text"
              value={ambSummary}
              onChange={(e) => setAmbSummary(e.target.value)}
              placeholder="Describe conflicting circular, missing fee schedule, or legacy record issue"
              disabled={!canFlagPerm.allowed}
            />
          </label>
          <button
            type="submit"
            className="pec-btn"
            disabled={!canFlagPerm.allowed}
          >
            Add Ambiguity Hold
          </button>
        </form>
      </div>
    </section>
  );
}

export function SourcesAndConfigPanel({
  activeRole,
  configOverrides,
  referenceDate,
  isOffline,
  onSaveOverride,
  onRevertOverride,
}) {
  const [selectedJId, setSelectedJId] = useState(JURISDICTION_PROFILES[0].id);
  const resolved = resolveJurisdictionProfile(selectedJId, configOverrides, referenceDate);
  const [windowDays, setWindowDays] = useState(String(resolved.effectiveFreshnessWindowDays));
  const [minDays, setMinDays] = useState(String(resolved.effectiveMinDays));
  const [maxDays, setMaxDays] = useState(String(resolved.effectiveMaxDays));
  const [customDate, setCustomDate] = useState(
    resolved.localOverride?.customVerifiedDate || '',
  );
  const [localNote, setLocalNote] = useState(resolved.localOverride?.localNote || '');

  const editPerm = checkRolePermission(activeRole, 'canEditConfig');

  const handleSelectJurisdiction = (id) => {
    setSelectedJId(id);
    const next = resolveJurisdictionProfile(id, configOverrides, referenceDate);
    setWindowDays(String(next.effectiveFreshnessWindowDays));
    setMinDays(String(next.effectiveMinDays));
    setMaxDays(String(next.effectiveMaxDays));
    setCustomDate(next.localOverride?.customVerifiedDate || '');
    setLocalNote(next.localOverride?.localNote || '');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveOverride(selectedJId, {
      freshnessWindowDays: Number(windowDays),
      expectedProcessingMinDays: Number(minDays),
      expectedProcessingMaxDays: Number(maxDays),
      customVerifiedDate: customDate.trim() || undefined,
      localNote,
    });
  };

  return (
    <section aria-labelledby="pec-sources-heading" className="pec-section">
      <div className="pec-section__head">
        <h2 id="pec-sources-heading">Official Source Provenance & Freshness</h2>
        <p className="pec-muted">
          Only HTTPS allowlisted official board and government portals appear here. Unverified community reports are kept in a separate tab and never listed as official sources.
        </p>
      </div>

      <div className="pec-source-grid">
        {OFFICIAL_SOURCES.map((source) => {
          const freshness = evaluateSourceFreshness(source, referenceDate);
          const safeUrl = safeOfficialHttpsUrl(source.url);
          return (
            <article
              key={source.id}
              className={`pec-source-card pec-source-card--${freshness.status}`}
            >
              <div className="pec-card__top">
                <span className="pec-pill-neutral">{source.ruleVersion}</span>
                <span className={`pec-badge pec-badge--fresh-${freshness.status}`}>
                  {freshness.label}
                </span>
              </div>
              <h3>{source.title}</h3>
              <p className="pec-small">{source.authority}</p>
              <p>{source.scopeNote}</p>
              {source.conflictNote && (
                <p className="pec-alert pec-alert--warn">
                  <strong>Conflict note:</strong> {source.conflictNote}
                </p>
              )}
              <dl className="pec-kv">
                <div>
                  <dt>Published</dt>
                  <dd>{source.publishedDate}</dd>
                </div>
                <div>
                  <dt>Last checked</dt>
                  <dd>
                    {source.checkedDate}
                    {freshness.ageDays !== null ? ` (${freshness.ageDays}d ago)` : ''}
                  </dd>
                </div>
                <div>
                  <dt>Freshness window</dt>
                  <dd>{freshness.windowDays} days</dd>
                </div>
              </dl>
              <p className="pec-small">{source.provenanceNote}</p>
              {safeUrl && !isOffline ? (
                <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="pec-link">
                  Open official portal
                </a>
              ) : (
                <span className="pec-small">
                  {isOffline ? 'External link paused while offline.' : 'No verified official URL.'}
                </span>
              )}
            </article>
          );
        })}
      </div>

      <div className="pec-panel">
        <h3>Configurable Board / Jurisdiction Overrides (Local Only)</h3>
        <p className="pec-muted">
          Policy & Source Verifier role may save local freshness/window overrides without mutating repository defaults.
        </p>
        <form onSubmit={handleSubmit} className="pec-form-grid">
          <label className="pec-field pec-field--wide">
            <span>Jurisdiction profile</span>
            <select
              value={selectedJId}
              onChange={(e) => handleSelectJurisdiction(e.target.value)}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name} {configOverrides[j.id] ? '[Local override active]' : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="pec-field">
            <span>Freshness window (15–365 days)</span>
            <input
              type="number"
              min="15"
              max="365"
              value={windowDays}
              onChange={(e) => setWindowDays(e.target.value)}
              disabled={!editPerm.allowed}
            />
          </label>
          <label className="pec-field">
            <span>Min processing days</span>
            <input
              type="number"
              min="1"
              max="180"
              value={minDays}
              onChange={(e) => setMinDays(e.target.value)}
              disabled={!editPerm.allowed}
            />
          </label>
          <label className="pec-field">
            <span>Max processing days</span>
            <input
              type="number"
              min="1"
              max="365"
              value={maxDays}
              onChange={(e) => setMaxDays(e.target.value)}
              disabled={!editPerm.allowed}
            />
          </label>
          <label className="pec-field">
            <span>Custom verified date (YYYY-MM-DD)</span>
            <input
              type="text"
              placeholder="2026-12-20"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              disabled={!editPerm.allowed}
            />
          </label>
          <label className="pec-field pec-field--wide">
            <span>Local verification note</span>
            <input
              type="text"
              value={localNote}
              onChange={(e) => setLocalNote(e.target.value)}
              placeholder="Note circular check date or regional office update"
              disabled={!editPerm.allowed}
            />
          </label>
          <div className="pec-btn-row">
            <button
              type="submit"
              className="pec-btn pec-btn--primary"
              disabled={!editPerm.allowed}
            >
              Save Local Override
            </button>
            {configOverrides[selectedJId] && (
              <button
                type="button"
                className="pec-btn"
                disabled={!editPerm.allowed}
                onClick={() => onRevertOverride(selectedJId)}
              >
                Revert to Default
              </button>
            )}
          </div>
          {!editPerm.allowed && <p className="pec-hint">{editPerm.reason}</p>}
        </form>
      </div>
    </section>
  );
}

export function CommunityReportsPanel({
  reports,
  activeRole,
  onSubmitReport,
  onModerateReport,
}) {
  const [jurisdictionId, setJurisdictionId] = useState('central_cbse');
  const [category, setCategory] = useState(COMMUNITY_REPORT_CATEGORIES[0]);
  const [summary, setSummary] = useState('');
  const [modNotes, setModNotes] = useState({});

  const submitPerm = checkRolePermission(activeRole, 'canSubmitCommunityReport');
  const modPerm = checkRolePermission(activeRole, 'canModerateCommunityReport');

  const promptPreview = detectCredentialOrUploadPrompt(summary);
  const piiPreview = detectSensitiveData(summary);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmitReport({ jurisdictionId, category, summary });
    setSummary('');
  };

  return (
    <section aria-labelledby="pec-community-heading" className="pec-section">
      <div className="pec-alert pec-alert--community" role="note">
        <strong id="pec-community-heading">
          Unverified Community Reports — Strictly Separate from Official Rules
        </strong>
        <p>
          These citizen observations are anecdotal (`isOfficial: false`) and are NEVER merged into official board checklists, fees, or timelines. Always confirm requirements on official board portals.
        </p>
      </div>

      <div className="pec-source-grid">
        {reports.map((report) => {
          const board = JURISDICTION_PROFILES.find((j) => j.id === report.jurisdictionId);
          return (
            <article key={report.id} className="pec-community-card">
              <div className="pec-card__top">
                <span className="pec-badge pec-badge--unverified">
                  UNVERIFIED — NOT OFFICIAL
                </span>
                <span className="pec-pill-neutral">
                  {COMMUNITY_REPORT_CATEGORY_LABELS[report.category]}
                </span>
              </div>
              <p className="pec-small">
                <strong>Board:</strong> {board ? board.name : report.jurisdictionId} · Reported{' '}
                {report.reportedDate}
              </p>
              <p>{report.summary}</p>
              <p className="pec-small">
                <strong>Moderation state:</strong>{' '}
                {COMMUNITY_MODERATION_STATUS_LABELS[report.moderationStatus]}
              </p>
              {report.moderatorNote && (
                <p className="pec-small">
                  <strong>Moderator note:</strong> {report.moderatorNote}
                </p>
              )}

              {modPerm.allowed && (
                <div className="pec-amb-resolve">
                  <label className="pec-field">
                    <span>Moderator note</span>
                    <input
                      type="text"
                      value={modNotes[report.id] || ''}
                      onChange={(e) =>
                        setModNotes((prev) => ({ ...prev, [report.id]: e.target.value }))
                      }
                      placeholder="Link verification status (never marks report as official)"
                    />
                  </label>
                  <div className="pec-btn-row">
                    {COMMUNITY_MODERATION_STATUSES.map((status) => (
                      <button
                        key={status}
                        type="button"
                        className="pec-btn"
                        onClick={() =>
                          onModerateReport(report.id, status, modNotes[report.id] || '')
                        }
                      >
                        {status === 'flagged_needs_source_check'
                          ? 'Flag for check'
                          : status === 'corroborated_link_submitted'
                            ? 'Mark link submitted'
                            : status === 'archived_outdated'
                              ? 'Archive'
                              : 'Keep unverified'}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <div className="pec-panel">
        <h3>Submit Privacy-Safe Community Observation (Local Only)</h3>
        <form onSubmit={handleSubmit} className="pec-form-grid">
          <label className="pec-field">
            <span>Board / Jurisdiction</span>
            <select
              value={jurisdictionId}
              onChange={(e) => setJurisdictionId(e.target.value)}
              disabled={!submitPerm.allowed}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name}
                </option>
              ))}
            </select>
          </label>
          <label className="pec-field">
            <span>Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={!submitPerm.allowed}
            >
              {COMMUNITY_REPORT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {COMMUNITY_REPORT_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="pec-field pec-field--wide">
            <span>Observation (min 12 chars; PII auto-redacted)</span>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Share general portal downtime or counter queue notes without personal details"
              disabled={!submitPerm.allowed}
            />
          </label>
          {promptPreview.blocked && (
            <p className="pec-alert pec-alert--error">
              Blocked: remove credential/upload language ({promptPreview.matches.join(', ')}).
            </p>
          )}
          {piiPreview.hasSensitiveData && (
            <p className="pec-alert pec-alert--warn">
              Auto-redaction preview: <code>{redactSensitiveText(summary)}</code>
            </p>
          )}
          <button
            type="submit"
            className="pec-btn pec-btn--primary"
            disabled={!submitPerm.allowed}
          >
            Add Unverified Report
          </button>
          {!submitPerm.allowed && <p className="pec-hint">{submitPerm.reason}</p>}
        </form>
      </div>
    </section>
  );
}

export function VersionsAndRaciPanel({
  selectedCase,
  activeRole,
  onRestoreVersion,
}) {
  const history = useMemo(() => selectedCase?.versionHistory || [], [selectedCase]);
  const [fromVer, setFromVer] = useState(history[0]?.version || 1);
  const [toVer, setToVer] = useState(history[history.length - 1]?.version || 1);

  const restorePerm = checkRolePermission(activeRole, 'canRestoreVersion');
  const fromEntry = history.find((v) => v.version === Number(fromVer)) || history[0];
  const toEntry =
    history.find((v) => v.version === Number(toVer)) || history[history.length - 1];
  const diffRows = diffCaseSnapshots(fromEntry, toEntry);

  return (
    <section aria-labelledby="pec-versions-heading" className="pec-section">
      <div className="pec-section__head">
        <h2 id="pec-versions-heading">Version History, RACI & Related Tools</h2>
        <p className="pec-muted">
          Immutable local audit trail for the selected case draft. Restoring a snapshot creates a non-destructive new draft entry.
        </p>
      </div>

      {selectedCase && history.length > 0 && (
        <div className="pec-panel">
          <h3>{selectedCase.maskedRef} — Snapshot History</h3>
          <div className="pec-table-wrap">
            <table className="pec-table">
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Date</th>
                  <th>Role</th>
                  <th>Action</th>
                  <th>Stage</th>
                  <th>Note</th>
                  <th>Restore</th>
                </tr>
              </thead>
              <tbody>
                {history.map((entry) => (
                  <tr key={entry.version}>
                    <td>v{entry.version}</td>
                    <td>{entry.timestamp}</td>
                    <td>{ROLE_LABELS[entry.actorRole] || entry.actorRole}</td>
                    <td>{entry.action}</td>
                    <td>{WORKFLOW_STAGE_LABELS[entry.stage] || entry.stage}</td>
                    <td>{entry.note}</td>
                    <td>
                      <button
                        type="button"
                        className="pec-btn"
                        disabled={!restorePerm.allowed}
                        onClick={() => onRestoreVersion(selectedCase.id, entry.version)}
                      >
                        Restore as new draft
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {history.length > 1 && (
            <div className="pec-diff-box">
              <h4>Compare Two Snapshots</h4>
              <div className="pec-btn-row">
                <label className="pec-field">
                  <span>From</span>
                  <select value={fromVer} onChange={(e) => setFromVer(e.target.value)}>
                    {history.map((h) => (
                      <option key={h.version} value={h.version}>
                        v{h.version}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="pec-field">
                  <span>To</span>
                  <select value={toVer} onChange={(e) => setToVer(e.target.value)}>
                    {history.map((h) => (
                      <option key={h.version} value={h.version}>
                        v{h.version}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {diffRows.length === 0 ? (
                <p className="pec-muted">No differences between selected snapshots.</p>
              ) : (
                <ul>
                  {diffRows.map((row) => (
                    <li key={row.field}>
                      <strong>{row.field}:</strong> {row.from} → {row.to}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      <div className="pec-panel">
        <h3>Authority & Review RACI Matrix</h3>
        <div className="pec-table-wrap">
          <table className="pec-table">
            <thead>
              <tr>
                <th>Activity</th>
                <th>Citizen</th>
                <th>Coordinator</th>
                <th>Source Verifier</th>
                <th>Compliance Reviewer</th>
                <th>Examination Board</th>
              </tr>
            </thead>
            <tbody>
              {RACI_MATRIX.map((row, idx) => (
                <tr key={idx}>
                  <td>{row.activity}</td>
                  <td>{row.citizen_applicant}</td>
                  <td>{row.intake_coordinator}</td>
                  <td>{row.source_verifier}</td>
                  <td>{row.compliance_reviewer}</td>
                  <td>{row.board_external}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="pec-panel">
        <h3>Related Civic Help Setu Guides</h3>
        <ul className="pec-related-list">
          {RELATED_INTERNAL_LINKS.map((link) => (
            <li key={link.to}>
              <Link to={link.to}>{link.label}</Link>
              <span className="pec-muted"> — {link.note}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function IntakeDraftPanel({ activeRole, onCreateDraft }) {
  const [maskedRef, setMaskedRef] = useState('PEC-CBSE-2026-05');
  const [title, setTitle] = useState('');
  const [requestType, setRequestType] = useState(SERVICE_REQUEST_TYPES[0]);
  const [documentType, setDocumentType] = useState(DOCUMENT_TYPES[0]);
  const [jurisdictionId, setJurisdictionId] = useState(JURISDICTION_PROFILES[0].id);
  const [examDecade, setExamDecade] = useState('2020');
  const [recordAvailability, setRecordAvailability] = useState(RECORD_AVAILABILITY_STATES[4]);
  const [needsSchoolForwarding, setNeedsSchoolForwarding] = useState(true);
  const [hasCourtOrderQuestion, setHasCourtOrderQuestion] = useState(false);
  const [note, setNote] = useState('');

  const createPerm = checkRolePermission(activeRole, 'canCreateDraft');
  const combined = `${title} ${note}`;
  const promptPreview = detectCredentialOrUploadPrompt(combined);
  const piiPreview = detectSensitiveData(combined);

  const handleSubmit = (e) => {
    e.preventDefault();
    onCreateDraft({
      maskedRef,
      title,
      requestType,
      documentType,
      jurisdictionId,
      examDecade: Number(examDecade),
      recordAvailability,
      needsSchoolForwarding,
      hasCourtOrderQuestion,
      note,
    });
  };

  return (
    <section aria-labelledby="pec-intake-heading" className="pec-section">
      <div className="pec-section__head">
        <h2 id="pec-intake-heading">Create Privacy-Safe Planning Draft</h2>
        <p className="pec-muted">
          Saved strictly inside your browser. Do not enter student names, roll numbers, Aadhaar, PAN, DOBs, phone numbers, or portal passwords.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="pec-panel pec-form-grid">
        <label className="pec-field">
          <span>Masked reference (PREFIX-BOARD-YYYY-XX)</span>
          <input
            type="text"
            value={maskedRef}
            onChange={(e) => setMaskedRef(e.target.value)}
            disabled={!createPerm.allowed}
            required
          />
        </label>
        <label className="pec-field">
          <span>Board / Jurisdiction</span>
          <select
            value={jurisdictionId}
            onChange={(e) => setJurisdictionId(e.target.value)}
            disabled={!createPerm.allowed}
          >
            {JURISDICTION_PROFILES.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>
        </label>
        <label className="pec-field pec-field--wide">
          <span>Non-identifying case title</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Duplicate Class 10 marksheet checklist for regional office"
            disabled={!createPerm.allowed}
            required
          />
        </label>
        <label className="pec-field">
          <span>Request type</span>
          <select
            value={requestType}
            onChange={(e) => setRequestType(e.target.value)}
            disabled={!createPerm.allowed}
          >
            {SERVICE_REQUEST_TYPES.map((t) => (
              <option key={t} value={t}>
                {SERVICE_REQUEST_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="pec-field">
          <span>Document type</span>
          <select
            value={documentType}
            onChange={(e) => setDocumentType(e.target.value)}
            disabled={!createPerm.allowed}
          >
            {DOCUMENT_TYPES.map((d) => (
              <option key={d} value={d}>
                {DOCUMENT_TYPE_LABELS[d]}
              </option>
            ))}
          </select>
        </label>
        <label className="pec-field">
          <span>Exam decade (coarse — no exact date)</span>
          <select
            value={examDecade}
            onChange={(e) => setExamDecade(e.target.value)}
            disabled={!createPerm.allowed}
          >
            {[1970, 1980, 1990, 2000, 2010, 2020].map((d) => (
              <option key={d} value={d}>
                {d}s
              </option>
            ))}
          </select>
        </label>
        <label className="pec-field">
          <span>Record availability</span>
          <select
            value={recordAvailability}
            onChange={(e) => setRecordAvailability(e.target.value)}
            disabled={!createPerm.allowed}
          >
            {RECORD_AVAILABILITY_STATES.map((s) => (
              <option key={s} value={s}>
                {RECORD_AVAILABILITY_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="pec-checkbox pec-field--wide">
          <input
            type="checkbox"
            checked={needsSchoolForwarding}
            onChange={(e) => setNeedsSchoolForwarding(e.target.checked)}
            disabled={!createPerm.allowed}
          />
          <span>Likely needs school / forwarding institution verification</span>
        </label>
        <label className="pec-checkbox pec-field--wide">
          <input
            type="checkbox"
            checked={hasCourtOrderQuestion}
            onChange={(e) => setHasCourtOrderQuestion(e.target.checked)}
            disabled={!createPerm.allowed}
          />
          <span>Unsure whether gazette / court order / condonation applies</span>
        </label>
        <label className="pec-field pec-field--wide">
          <span>Planning notes (sensitive IDs auto-redacted)</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Track questions for the regional office without entering personal identifiers"
            disabled={!createPerm.allowed}
          />
        </label>

        {promptPreview.blocked && (
          <p className="pec-alert pec-alert--error pec-field--wide" role="alert">
            Privacy guard blocked credential or upload prompt ({promptPreview.matches.join(', ')}).
          </p>
        )}
        {piiPreview.hasSensitiveData && (
          <p className="pec-alert pec-alert--warn pec-field--wide" role="status">
            Sensitive tokens detected ({piiPreview.categories.join(', ')}). Redacted preview:{' '}
            <code>{redactSensitiveText(note || title)}</code>
          </p>
        )}

        <div className="pec-btn-row pec-field--wide">
          <button
            type="submit"
            className="pec-btn pec-btn--primary"
            disabled={!createPerm.allowed}
          >
            Create Local Draft
          </button>
        </div>
        {!createPerm.allowed && (
          <p className="pec-hint pec-field--wide">{createPerm.reason}</p>
        )}
      </form>
    </section>
  );
}
