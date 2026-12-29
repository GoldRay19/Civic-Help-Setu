/**
 * @file WorkflowPanels.jsx
 * @description Modular, accessible panels for the Government Recruitment Exam
 * Accessibility Accommodation Workflow (Issue #7499).
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ACCOMMODATION_CATEGORIES,
  ACCOMMODATION_CATEGORY_MAP,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  OFFICIAL_SOURCE_MAP,
  RACI_AUTHORITY_MATRIX,
  RELATED_WORKFLOW_LINKS,
} from './catalog.js';
import {
  buildVersionDiff,
  deriveCaseUncertainty,
  evaluateSourceFreshness,
  evaluateTransitionReadiness,
  resolveJurisdictionConfig,
} from './engine.js';
import {
  containsCredentialOrCertificatePrompt,
  safeHttpsOfficialUrl,
  scanSensitiveContent,
  validateMaskedCaseRef,
} from './privacy.js';
import {
  AMBIGUITY_TYPES,
  STAGE_TRANSITIONS,
  USER_ROLES,
  USER_ROLE_MAP,
  WORKFLOW_STAGES,
  WORKFLOW_STAGE_MAP,
  validateJurisdictionConfigOverride,
} from './schema.js';

function uncertaintyTone(state) {
  if (state === 'verified_aligned') return 'ok';
  if (state === 'conflicting_circulars') return 'danger';
  if (state === 'manual_verification_required' || state === 'needs_source_recheck') return 'warn';
  return 'info';
}

function freshnessTone(freshness) {
  if (freshness === 'current') return 'ok';
  if (freshness === 'aging') return 'info';
  if (freshness === 'stale' || freshness === 'unverified') return 'warn';
  return 'danger';
}

export function WorkflowQueuePanel({
  cases,
  selectedCaseId,
  onSelectCase,
  onOpenReview,
  referenceDate,
  configOverrides,
}) {
  const [stageFilter, setStageFilter] = useState('all');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [uncertaintyFilter, setUncertaintyFilter] = useState('all');

  const enriched = useMemo(
    () =>
      cases.map((item) => ({
        item,
        uncertainty: deriveCaseUncertainty(item, referenceDate, configOverrides),
      })),
    [cases, referenceDate, configOverrides],
  );

  const filtered = enriched.filter(({ item, uncertainty }) => {
    if (stageFilter !== 'all' && item.stageId !== stageFilter) return false;
    if (jurisdictionFilter !== 'all' && item.jurisdictionId !== jurisdictionFilter) return false;
    if (uncertaintyFilter !== 'all' && uncertainty.state !== uncertaintyFilter) return false;
    return true;
  });

  const stats = useMemo(() => {
    const holds = enriched.filter((e) => e.item.stageId === 'ambiguity_hold').length;
    const openAmbiguities = enriched.reduce(
      (sum, e) => sum + e.uncertainty.openAmbiguitiesCount,
      0,
    );
    const conflicting = enriched.filter(
      (e) => e.uncertainty.state === 'conflicting_circulars',
    ).length;
    return { total: enriched.length, holds, openAmbiguities, conflicting };
  }, [enriched]);

  return (
    <section className="gea-panel" aria-labelledby="gea-queue-heading">
      <div className="gea-panel__head">
        <div>
          <h2 id="gea-queue-heading">Accommodation Preparation Queue</h2>
          <p className="gea-muted">
            Select a masked record to review workflow stage transitions, ambiguity holds,
            source freshness, and version history. Every record is informational only.
          </p>
        </div>
      </div>

      <div className="gea-kpi-grid" aria-label="Queue summary metrics">
        <div className="gea-kpi">
          <span className="gea-kpi__val">{stats.total}</span>
          <span className="gea-kpi__label">Local cases</span>
        </div>
        <div className="gea-kpi">
          <span className="gea-kpi__val">{stats.holds}</span>
          <span className="gea-kpi__label">On ambiguity hold</span>
        </div>
        <div className="gea-kpi">
          <span className="gea-kpi__val">{stats.openAmbiguities}</span>
          <span className="gea-kpi__label">Open ambiguities</span>
        </div>
        <div className="gea-kpi">
          <span className="gea-kpi__val">{stats.conflicting}</span>
          <span className="gea-kpi__label">Conflicting/superseded</span>
        </div>
      </div>

      <div className="gea-filter-bar" role="search" aria-label="Filter accommodation cases">
        <label className="gea-field">
          <span>Stage</span>
          <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
            <option value="all">All stages</option>
            {WORKFLOW_STAGES.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.label}
              </option>
            ))}
          </select>
        </label>

        <label className="gea-field">
          <span>Jurisdiction</span>
          <select
            value={jurisdictionFilter}
            onChange={(e) => setJurisdictionFilter(e.target.value)}
          >
            <option value="all">All jurisdictions</option>
            {JURISDICTION_PROFILES.map((j) => (
              <option key={j.id} value={j.id}>
                {j.label}
              </option>
            ))}
          </select>
        </label>

        <label className="gea-field">
          <span>Uncertainty</span>
          <select
            value={uncertaintyFilter}
            onChange={(e) => setUncertaintyFilter(e.target.value)}
          >
            <option value="all">All uncertainty states</option>
            <option value="verified_aligned">Aligned with checked sources</option>
            <option value="needs_source_recheck">Needs source re-check</option>
            <option value="partial_local_gap">Partial local gap</option>
            <option value="manual_verification_required">Manual verification required</option>
            <option value="conflicting_circulars">Conflicting / superseded</option>
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="gea-empty" role="status">
          No cases match the current filters. Adjust filters or create a new masked draft.
        </div>
      ) : (
        <div className="gea-card-grid">
          {filtered.map(({ item, uncertainty }) => {
            const stage = WORKFLOW_STAGE_MAP[item.stageId];
            const isSelected = item.id === selectedCaseId;
            return (
              <article
                key={item.id}
                className={`gea-case-card${isSelected ? ' gea-case-card--selected' : ''}`}
              >
                <div className="gea-case-card__top">
                  <span className="gea-ref">{item.maskedCaseRef}</span>
                  <span className={`gea-badge gea-badge--${uncertaintyTone(uncertainty.state)}`}>
                    {uncertainty.label}
                  </span>
                </div>
                <h3 className="gea-case-card__title">{item.examTitle}</h3>
                <div className="gea-meta-row">
                  <span className="gea-pill">{stage?.label || item.stageId}</span>
                  <span className="gea-pill gea-pill--neutral">
                    {item.isIllustrativeSample ? 'Illustrative sample' : 'Local draft'}
                  </span>
                  <span className="gea-pill gea-pill--neutral">v{item.history.length}</span>
                </div>
                <p className="gea-muted gea-case-card__summary">
                  {item.functionalSummary || 'No functional summary added.'}
                </p>
                <div className="gea-chips">
                  {item.accommodationCategoryIds.map((catId) => (
                    <span key={catId} className="gea-chip-static">
                      {ACCOMMODATION_CATEGORY_MAP[catId]?.shortLabel || catId}
                    </span>
                  ))}
                </div>
                <div className="gea-case-card__footer">
                  <span className="gea-small">
                    Open ambiguities: <strong>{uncertainty.openAmbiguitiesCount}</strong>
                  </span>
                  <button
                    type="button"
                    className="gea-btn gea-btn--primary"
                    onClick={() => {
                      onSelectCase(item.id);
                      onOpenReview();
                    }}
                  >
                    Open workbench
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

export function ReviewAndAmbiguityPanel({
  selectedCase,
  actorRole,
  referenceDate,
  configOverrides,
  onTransition,
  onFlagAmbiguity,
  onResolveAmbiguity,
}) {
  const [targetStageId, setTargetStageId] = useState('');
  const [transitionNote, setTransitionNote] = useState('');
  const [ambType, setAmbType] = useState('circular_conflict');
  const [ambSummary, setAmbSummary] = useState('');
  const [holdOnFlag, setHoldOnFlag] = useState(true);
  const [resolutionNotes, setResolutionNotes] = useState({});
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const uncertainty = useMemo(
    () =>
      selectedCase
        ? deriveCaseUncertainty(selectedCase, referenceDate, configOverrides)
        : null,
    [selectedCase, referenceDate, configOverrides],
  );

  const allowedTargets = selectedCase
    ? STAGE_TRANSITIONS[selectedCase.stageId] || []
    : [];
  const effectiveTarget =
    targetStageId && allowedTargets.includes(targetStageId)
      ? targetStageId
      : allowedTargets[0] || '';

  const readiness = useMemo(() => {
    if (!selectedCase || !effectiveTarget) return null;
    return evaluateTransitionReadiness(
      selectedCase,
      effectiveTarget,
      actorRole,
      referenceDate,
      configOverrides,
    );
  }, [selectedCase, effectiveTarget, actorRole, referenceDate, configOverrides]);

  if (!selectedCase) {
    return (
      <section className="gea-panel">
        <p className="gea-empty">Select a case from the Case Queue first.</p>
      </section>
    );
  }

  const stage = WORKFLOW_STAGE_MAP[selectedCase.stageId];
  const role = USER_ROLE_MAP[actorRole];
  const jurisdiction = resolveJurisdictionConfig(
    selectedCase.jurisdictionId,
    configOverrides,
    referenceDate,
  );

  const handleApplyTransition = (event) => {
    event.preventDefault();
    const res = onTransition(selectedCase.id, effectiveTarget, transitionNote);
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.error });
    } else {
      setTransitionNote('');
      setFeedback({
        type: 'ok',
        text: `Moved ${selectedCase.maskedCaseRef} to ${WORKFLOW_STAGE_MAP[effectiveTarget]?.label}.`,
      });
    }
  };

  const handleFlagSubmit = (event) => {
    event.preventDefault();
    const res = onFlagAmbiguity(selectedCase.id, {
      type: ambType,
      summary: ambSummary,
      holdCase: holdOnFlag,
    });
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.error });
    } else {
      setAmbSummary('');
      setFeedback({
        type: 'ok',
        text: `Logged ambiguity flag${res.redactedCount ? ` (${res.redactedCount} sensitive item(s) redacted)` : ''}.`,
      });
    }
  };

  const handleResolveClick = (ambId, resolutionStatus) => {
    const note = resolutionNotes[ambId] || '';
    const res = onResolveAmbiguity(selectedCase.id, ambId, {
      resolutionStatus,
      resolutionNote: note,
    });
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.error });
    } else {
      setResolutionNotes((prev) => ({ ...prev, [ambId]: '' }));
      setFeedback({
        type: 'ok',
        text: `Ambiguity marked ${resolutionStatus} by ${role?.label}.`,
      });
    }
  };

  return (
    <section className="gea-panel" aria-labelledby="gea-review-heading">
      <div className="gea-panel__head">
        <div>
          <span className="gea-ref">{selectedCase.maskedCaseRef}</span>
          <h2 id="gea-review-heading">{selectedCase.examTitle}</h2>
          <p className="gea-muted">
            Current stage: <strong>{stage?.label}</strong> · Jurisdiction:{' '}
            <strong>{jurisdiction.label}</strong> ({jurisdiction.rulePackVersion})
          </p>
        </div>
        <div className="gea-badge-stack">
          <span className={`gea-badge gea-badge--${uncertaintyTone(uncertainty.state)}`}>
            {uncertainty.label}
          </span>
          <span className="gea-badge gea-badge--info">
            Not officially confirmed
          </span>
        </div>
      </div>

      {feedback.text && (
        <div
          className={`gea-alert gea-alert--${feedback.type === 'error' ? 'danger' : 'ok'}`}
          role={feedback.type === 'error' ? 'alert' : 'status'}
        >
          {feedback.text}
        </div>
      )}

      <div className="gea-alert gea-alert--warn">
        <strong>Uncertainty & Verification Notes</strong>
        <ul className="gea-list">
          {uncertainty.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      </div>

      <div className="gea-two-col">
        <form className="gea-subcard" onSubmit={handleApplyTransition}>
          <h3>Stage Progression ({role?.label})</h3>
          <p className="gea-small gea-muted">
            Civic Help Setu never grants official exam accommodations. Progression prepares
            an informational checklist and review trail.
          </p>
          <label className="gea-field" htmlFor="gea-target-stage">
            <span>Next workflow stage</span>
            <select
              id="gea-target-stage"
              value={effectiveTarget}
              onChange={(e) => setTargetStageId(e.target.value)}
            >
              {allowedTargets.map((id) => (
                <option key={id} value={id}>
                  {WORKFLOW_STAGE_MAP[id]?.label || id}
                </option>
              ))}
            </select>
          </label>
          <label className="gea-field" htmlFor="gea-transition-note">
            <span>Review note (no personal or medical details)</span>
            <textarea
              id="gea-transition-note"
              rows={2}
              value={transitionNote}
              onChange={(e) => setTransitionNote(e.target.value)}
              placeholder="e.g., Confirmed advance-notice annexure check from official portal."
            />
          </label>

          {readiness && readiness.blockers.length > 0 && (
            <div className="gea-alert gea-alert--danger" role="alert">
              <strong>Transition blocked</strong>
              <ul className="gea-list">
                {readiness.blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          )}
          {readiness && readiness.warnings.length > 0 && (
            <div className="gea-alert gea-alert--info" role="status">
              <strong>Caution</strong>
              <ul className="gea-list">
                {readiness.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="submit"
            className="gea-btn gea-btn--primary"
            disabled={!readiness?.allowed}
          >
            Apply stage transition
          </button>
        </form>

        <form className="gea-subcard" onSubmit={handleFlagSubmit}>
          <h3>Flag Policy / Venue Ambiguity</h3>
          <p className="gea-small gea-muted">
            Use this when exam circulars conflict, sources are stale, or centre facilities
            are undisclosed.
          </p>
          <label className="gea-field" htmlFor="gea-amb-type">
            <span>Ambiguity type</span>
            <select
              id="gea-amb-type"
              value={ambType}
              onChange={(e) => setAmbType(e.target.value)}
            >
              {AMBIGUITY_TYPES.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.label}
                </option>
              ))}
            </select>
          </label>
          <label className="gea-field" htmlFor="gea-amb-summary">
            <span>Ambiguity description (redacted automatically if PII appears)</span>
            <textarea
              id="gea-amb-summary"
              rows={2}
              value={ambSummary}
              onChange={(e) => setAmbSummary(e.target.value)}
              placeholder="Describe the unclear rule or missing centre detail."
            />
          </label>
          <label className="gea-checkbox">
            <input
              type="checkbox"
              checked={holdOnFlag}
              onChange={(e) => setHoldOnFlag(e.target.checked)}
            />
            <span>Place case on Ambiguity Hold until reviewed</span>
          </label>
          <button type="submit" className="gea-btn gea-btn--secondary">
            Record ambiguity flag
          </button>
        </form>
      </div>

      <div className="gea-subcard">
        <h3>Ambiguity & Reviewer Resolution Log</h3>
        {selectedCase.ambiguities.length === 0 ? (
          <p className="gea-muted">No ambiguity items logged on this case yet.</p>
        ) : (
          <ul className="gea-amb-list">
            {selectedCase.ambiguities.map((amb) => {
              const typeMeta = AMBIGUITY_TYPES.find((t) => t.id === amb.type);
              const sodBlocked = amb.status === 'open' && amb.raisedByRole === actorRole;
              return (
                <li key={amb.id} className="gea-amb-item">
                  <div className="gea-case-card__top">
                    <strong>{typeMeta?.label || amb.type}</strong>
                    <span
                      className={`gea-badge gea-badge--${
                        amb.status === 'open'
                          ? 'warn'
                          : amb.status === 'escalated'
                            ? 'danger'
                            : 'ok'
                      }`}
                    >
                      {amb.status}
                    </span>
                  </div>
                  <p>{amb.summary}</p>
                  <p className="gea-small gea-muted">
                    Raised by <strong>{USER_ROLE_MAP[amb.raisedByRole]?.label || amb.raisedByRole}</strong>{' '}
                    on {amb.raisedAt}
                  </p>
                  {amb.status !== 'open' ? (
                    <p className="gea-small">
                      <strong>Resolution ({USER_ROLE_MAP[amb.resolvedByRole]?.label || amb.resolvedByRole}):</strong>{' '}
                      {amb.resolutionNote} ({amb.resolvedAt})
                    </p>
                  ) : (
                    <div className="gea-resolve-box">
                      {sodBlocked && (
                        <p className="gea-small gea-text-warn">
                          Separation of duties: switch perspective to a different reviewer role
                          to resolve or escalate this item.
                        </p>
                      )}
                      <label className="gea-field" htmlFor={`res-${amb.id}`}>
                        <span>Resolution / escalation rationale</span>
                        <input
                          id={`res-${amb.id}`}
                          type="text"
                          value={resolutionNotes[amb.id] || ''}
                          onChange={(e) =>
                            setResolutionNotes((prev) => ({
                              ...prev,
                              [amb.id]: e.target.value,
                            }))
                          }
                          placeholder="Cite official circular or explain escalation need (8+ chars)"
                        />
                      </label>
                      <div className="gea-btn-row">
                        <button
                          type="button"
                          className="gea-btn gea-btn--primary"
                          onClick={() => handleResolveClick(amb.id, 'resolved')}
                        >
                          Mark resolved
                        </button>
                        <button
                          type="button"
                          className="gea-btn gea-btn--danger"
                          onClick={() => handleResolveClick(amb.id, 'escalated')}
                        >
                          Escalate ambiguity
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="gea-subcard">
        <h3>Cited Official Sources for This Case</h3>
        <ul className="gea-source-mini">
          {selectedCase.sourceIds.map((srcId) => {
            const src = OFFICIAL_SOURCE_MAP[srcId];
            if (!src) return null;
            const check = evaluateSourceFreshness(src, referenceDate, jurisdiction.freshnessWindowDays);
            return (
              <li key={srcId}>
                <div>
                  <strong>{src.title}</strong>
                  <div className="gea-small gea-muted">
                    Version: {src.ruleVersion} · Published: {src.publishedDate} · Checked:{' '}
                    {src.checkedDate}
                  </div>
                </div>
                <div className="gea-inline-actions">
                  <span className={`gea-badge gea-badge--${freshnessTone(check.freshness)}`}>
                    {check.label}
                  </span>
                  {check.safeUrl && (
                    <a
                      href={check.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="gea-link"
                    >
                      Official site
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function ProvenanceAndConfigPanel({
  actorRole,
  referenceDate,
  configOverrides,
  onSaveOverride,
  onResetOverride,
}) {
  const [selectedJurId, setSelectedJurId] = useState(JURISDICTION_PROFILES[0].id);
  const existing = configOverrides[selectedJurId] || {};
  const [windowDays, setWindowDays] = useState('');
  const [noticeDays, setNoticeDays] = useState('');
  const [verifiedDate, setVerifiedDate] = useState('');
  const [localNote, setLocalNote] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });

  const resolved = resolveJurisdictionConfig(selectedJurId, configOverrides, referenceDate);
  const canEditConfig = Boolean(USER_ROLE_MAP[actorRole]?.canEditConfig);

  const handleSelectJur = (nextId) => {
    setSelectedJurId(nextId);
    const ov = configOverrides[nextId] || {};
    setWindowDays(ov.freshnessWindowDays ? String(ov.freshnessWindowDays) : '');
    setNoticeDays(ov.advanceNoticeDays ? String(ov.advanceNoticeDays) : '');
    setVerifiedDate(ov.customVerifiedDate || '');
    setLocalNote(ov.localNote || '');
    setMsg({ type: '', text: '' });
  };

  const handleSave = (event) => {
    event.preventDefault();
    if (!canEditConfig) {
      setMsg({
        type: 'error',
        text: 'Switch to Policy & Source Verifier role to save local jurisdiction configuration overrides.',
      });
      return;
    }
    const payload = {
      jurisdictionId: selectedJurId,
      freshnessWindowDays: windowDays ? Number(windowDays) : undefined,
      advanceNoticeDays: noticeDays ? Number(noticeDays) : undefined,
      customVerifiedDate: verifiedDate || undefined,
      localNote,
    };
    const check = validateJurisdictionConfigOverride(payload);
    if (!check.valid) {
      setMsg({ type: 'error', text: check.errors.join(' ') });
      return;
    }
    onSaveOverride(selectedJurId, payload);
    setMsg({ type: 'ok', text: `Saved local override for ${resolved.label}.` });
  };

  return (
    <section className="gea-panel" aria-labelledby="gea-prov-heading">
      <div className="gea-panel__head">
        <div>
          <h2 id="gea-prov-heading">Official Sources & Jurisdiction Configuration</h2>
          <p className="gea-muted">
            Every URL is restricted to an HTTPS-only official government/public-body allowlist.
            Freshness windows and advance-notice reminders are calculated against reference date{' '}
            <strong>{referenceDate}</strong>.
          </p>
        </div>
      </div>

      <div className="gea-two-col">
        <div className="gea-subcard">
          <label className="gea-field" htmlFor="gea-jur-select">
            <span>Jurisdiction rule pack</span>
            <select
              id="gea-jur-select"
              value={selectedJurId}
              onChange={(e) => handleSelectJur(e.target.value)}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.label}
                </option>
              ))}
            </select>
          </label>
          <div className="gea-meta-row">
            <span className="gea-pill">Pack {resolved.rulePackVersion}</span>
            <span className={`gea-badge gea-badge--${resolved.configStatus === 'ready' ? 'ok' : resolved.configStatus === 'conflicting' ? 'danger' : 'warn'}`}>
              {resolved.configStatus === 'ready'
                ? 'Complete & current'
                : resolved.configStatus === 'conflicting'
                  ? 'Conflict present'
                  : 'Needs review'}
            </span>
            {resolved.hasOverride && <span className="gea-pill">Local override active</span>}
          </div>
          <p className="gea-small">
            <strong>Scribe policy:</strong> {resolved.scribePolicySummary}
          </p>
          <p className="gea-small">
            <strong>Compensatory time:</strong> {resolved.compensatoryTimeNote}
          </p>
          <p className="gea-small">
            <strong>Grievance channel:</strong> {resolved.grievanceChannel}
          </p>
          <p className="gea-small gea-muted">
            <strong>Known local gap:</strong> {resolved.localGapNote}
          </p>
        </div>

        <form className="gea-subcard" onSubmit={handleSave}>
          <h3>Local Configuration Override</h3>
          <p className="gea-small gea-muted">
            Stored strictly in your browser. Does not alter repository defaults or official rules.
          </p>
          {msg.text && (
            <div
              className={`gea-alert gea-alert--${msg.type === 'error' ? 'danger' : 'ok'}`}
              role={msg.type === 'error' ? 'alert' : 'status'}
            >
              {msg.text}
            </div>
          )}
          <div className="gea-form-row">
            <label className="gea-field" htmlFor="gea-window-days">
              <span>Freshness window (15–365d)</span>
              <input
                id="gea-window-days"
                type="number"
                min="15"
                max="365"
                value={windowDays}
                placeholder={String(resolved.freshnessWindowDays)}
                onChange={(e) => setWindowDays(e.target.value)}
              />
            </label>
            <label className="gea-field" htmlFor="gea-notice-days">
              <span>Advance notice (1–90d)</span>
              <input
                id="gea-notice-days"
                type="number"
                min="1"
                max="90"
                value={noticeDays}
                placeholder={String(resolved.advanceNoticeDays)}
                onChange={(e) => setNoticeDays(e.target.value)}
              />
            </label>
          </div>
          <label className="gea-field" htmlFor="gea-verified-date">
            <span>Local re-verified date (YYYY-MM-DD, optional)</span>
            <input
              id="gea-verified-date"
              type="date"
              value={verifiedDate}
              onChange={(e) => setVerifiedDate(e.target.value)}
            />
          </label>
          <label className="gea-field" htmlFor="gea-local-note">
            <span>Local verification note</span>
            <input
              id="gea-local-note"
              type="text"
              value={localNote}
              onChange={(e) => setLocalNote(e.target.value)}
              placeholder="e.g., Rechecked annexure link before exam cycle."
            />
          </label>
          <div className="gea-btn-row">
            <button type="submit" className="gea-btn gea-btn--primary">
              Save local override
            </button>
            {existing.jurisdictionId && (
              <button
                type="button"
                className="gea-btn gea-btn--secondary"
                onClick={() => {
                  onResetOverride(selectedJurId);
                  setWindowDays('');
                  setNoticeDays('');
                  setVerifiedDate('');
                  setLocalNote('');
                  setMsg({ type: 'ok', text: 'Cleared local override.' });
                }}
              >
                Revert to default
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="gea-subcard">
        <h3>Official Source Directory & Freshness Table</h3>
        <div className="gea-table-wrap">
          <table className="gea-table">
            <thead>
              <tr>
                <th>Source & Authority</th>
                <th>Rule Version</th>
                <th>Published / Checked</th>
                <th>Status</th>
                <th>Link</th>
              </tr>
            </thead>
            <tbody>
              {OFFICIAL_SOURCES.map((source) => {
                const check = evaluateSourceFreshness(source, referenceDate);
                const href = safeHttpsOfficialUrl(source.url);
                return (
                  <tr key={source.id}>
                    <td>
                      <strong>{source.title}</strong>
                      <div className="gea-small gea-muted">{source.authority}</div>
                      <div className="gea-small">{source.statusNote}</div>
                    </td>
                    <td>{source.ruleVersion}</td>
                    <td>
                      <div>Pub: {source.publishedDate}</div>
                      <div className="gea-small gea-muted">Chk: {source.checkedDate}</div>
                    </td>
                    <td>
                      <span className={`gea-badge gea-badge--${freshnessTone(check.freshness)}`}>
                        {check.label}
                      </span>
                    </td>
                    <td>
                      {href ? (
                        <a href={href} target="_blank" rel="noopener noreferrer" className="gea-link">
                          Open portal
                        </a>
                      ) : (
                        <span className="gea-small gea-muted">Blocked</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="gea-subcard">
        <h3>Related Civic Help Setu Workflows</h3>
        <ul className="gea-related-list">
          {RELATED_WORKFLOW_LINKS.map((item) => (
            <li key={item.path}>
              <Link to={item.path} className="gea-link">
                {item.label}
              </Link>
              <span className="gea-small gea-muted"> — {item.reason}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function VersionHistoryAndAuthorityPanel({
  selectedCase,
  onRollbackDraft,
}) {
  const [fromVer, setFromVer] = useState(1);
  const [toVer, setToVer] = useState(selectedCase?.history?.length || 1);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const effectiveTo = selectedCase?.history?.some((h) => h.version === Number(toVer))
    ? Number(toVer)
    : selectedCase?.history?.[selectedCase.history.length - 1]?.version || 1;
  const effectiveFrom = selectedCase?.history?.some((h) => h.version === Number(fromVer))
    ? Number(fromVer)
    : 1;

  const diff = useMemo(
    () =>
      selectedCase ? buildVersionDiff(selectedCase, effectiveFrom, effectiveTo) : null,
    [selectedCase, effectiveFrom, effectiveTo],
  );

  return (
    <section className="gea-panel" aria-labelledby="gea-history-heading">
      <div className="gea-panel__head">
        <div>
          <h2 id="gea-history-heading">Version History, Diffs & Authority Relationships</h2>
          <p className="gea-muted">
            Every workflow transition, ambiguity event, and rollback draft appends an
            immutable snapshot without deleting prior history.
          </p>
        </div>
      </div>

      {selectedCase && (
        <div className="gea-subcard">
          <h3>
            Audit Timeline — {selectedCase.maskedCaseRef} ({selectedCase.history.length} version(s))
          </h3>
          <ol className="gea-timeline">
            {selectedCase.history.map((entry) => (
              <li key={entry.version} className="gea-timeline__item">
                <div className="gea-case-card__top">
                  <strong>
                    v{entry.version} · {entry.action}
                  </strong>
                  <span className="gea-small gea-muted">
                    {entry.timestamp.slice(0, 10)} ·{' '}
                    {USER_ROLE_MAP[entry.actorRole]?.label || entry.actorRole}
                  </span>
                </div>
                <p>{entry.summary}</p>
                <div className="gea-inline-actions">
                  <span className="gea-pill gea-pill--neutral">
                    Stage: {WORKFLOW_STAGE_MAP[entry.snapshot?.stageId]?.shortLabel || entry.snapshot?.stageId}
                  </span>
                  {entry.version !== selectedCase.history[selectedCase.history.length - 1].version && (
                    <button
                      type="button"
                      className="gea-btn gea-btn--secondary gea-btn--sm"
                      onClick={() => {
                        const res = onRollbackDraft(selectedCase.id, entry.version);
                        setFeedback(
                          res.ok
                            ? {
                                type: 'ok',
                                text: `Created non-destructive rollback draft from v${entry.version}.`,
                              }
                            : { type: 'error', text: res.error },
                        );
                      }}
                    >
                      Restore as new draft
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>

          {feedback.text && (
            <div
              className={`gea-alert gea-alert--${feedback.type === 'error' ? 'danger' : 'ok'}`}
              role={feedback.type === 'error' ? 'alert' : 'status'}
            >
              {feedback.text}
            </div>
          )}

          {selectedCase.history.length >= 2 && (
            <div className="gea-diff-box">
              <h4>Compare Snapshots</h4>
              <div className="gea-form-row">
                <label className="gea-field" htmlFor="gea-diff-from">
                  <span>From version</span>
                  <select
                    id="gea-diff-from"
                    value={effectiveFrom}
                    onChange={(e) => setFromVer(Number(e.target.value))}
                  >
                    {selectedCase.history.map((h) => (
                      <option key={h.version} value={h.version}>
                        v{h.version} ({h.action})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="gea-field" htmlFor="gea-diff-to">
                  <span>To version</span>
                  <select
                    id="gea-diff-to"
                    value={effectiveTo}
                    onChange={(e) => setToVer(Number(e.target.value))}
                  >
                    {selectedCase.history.map((h) => (
                      <option key={h.version} value={h.version}>
                        v{h.version} ({h.action})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {diff && diff.changes.length === 0 ? (
                <p className="gea-small gea-muted">No snapshot field changes between selected versions.</p>
              ) : (
                <div className="gea-table-wrap">
                  <table className="gea-table">
                    <thead>
                      <tr>
                        <th>Field</th>
                        <th>Before (v{effectiveFrom})</th>
                        <th>After (v{effectiveTo})</th>
                      </tr>
                    </thead>
                    <tbody>
                      {diff?.changes.map((ch) => (
                        <tr key={ch.field}>
                          <td><code>{ch.field}</code></td>
                          <td>{ch.before}</td>
                          <td>{ch.after}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="gea-subcard">
        <h3>User Roles & RACI Authority Relationships</h3>
        <p className="gea-small gea-muted">
          <strong>R</strong> = Responsible, <strong>A</strong> = Accountable,{' '}
          <strong>C</strong> = Consulted, <strong>I</strong> = Informed,{' '}
          <strong>External</strong> = Strictly outside Civic Help Setu.
        </p>
        <div className="gea-table-wrap">
          <table className="gea-table">
            <thead>
              <tr>
                <th>Activity</th>
                {USER_ROLES.map((r) => (
                  <th key={r.id}>{r.badge}</th>
                ))}
                <th>Boundary Note</th>
              </tr>
            </thead>
            <tbody>
              {RACI_AUTHORITY_MATRIX.map((row) => (
                <tr key={row.activity}>
                  <td><strong>{row.activity}</strong></td>
                  {USER_ROLES.map((r) => (
                    <td key={r.id}>{row[r.id]}</td>
                  ))}
                  <td className="gea-small">{row.officialAuthorityNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function IntakeDraftPanel({ actorRole, onCreateDraft }) {
  const [maskedCaseRef, setMaskedCaseRef] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [jurisdictionId, setJurisdictionId] = useState(JURISDICTION_PROFILES[0].id);
  const [examDate, setExamDate] = useState('');
  const [selectedCategories, setSelectedCategories] = useState(['scribe_or_reader']);
  const [functionalSummary, setFunctionalSummary] = useState('');
  const [centreNote, setCentreNote] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const sensitivePreview = useMemo(() => {
    const combined = `${examTitle} ${functionalSummary} ${centreNote}`;
    return {
      findings: scanSensitiveContent(combined),
      blockedPrompt: containsCredentialOrCertificatePrompt(combined),
    };
  }, [examTitle, functionalSummary, centreNote]);

  const toggleCategory = (catId) => {
    setSelectedCategories((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId],
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    const refCheck = validateMaskedCaseRef(maskedCaseRef);
    if (!refCheck.valid) {
      setError(refCheck.error);
      return;
    }

    const res = onCreateDraft({
      maskedCaseRef: refCheck.value,
      examTitle,
      jurisdictionId,
      examDate,
      accommodationCategoryIds: selectedCategories,
      functionalSummary,
      centreAccessibilityNote: centreNote,
    });

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setMaskedCaseRef('');
    setExamTitle('');
    setExamDate('');
    setFunctionalSummary('');
    setCentreNote('');
    setSuccess(
      `Created local draft ${res.record.maskedCaseRef}${
        res.redactedCount > 0
          ? ` (${res.redactedCount} sensitive item(s) automatically redacted)`
          : ''
      }.`,
    );
  };

  const canCreate = Boolean(USER_ROLE_MAP[actorRole]?.canCreateDraft);

  return (
    <section className="gea-panel" aria-labelledby="gea-intake-heading">
      <div className="gea-panel__head">
        <div>
          <h2 id="gea-intake-heading">New Privacy-Safe Accommodation Draft</h2>
          <p className="gea-muted">
            Record functional preparation needs using a masked label only. Do not enter
            passwords, OTPs, medical diagnoses, disability certificates, UDID/Aadhaar/PAN,
            phone numbers, or personal names.
          </p>
        </div>
      </div>

      {!canCreate && (
        <div className="gea-alert gea-alert--info" role="status">
          Current perspective ({USER_ROLE_MAP[actorRole]?.label}) is review-only. Switch to
          Candidate / Applicant or Support Coordinator to create a new draft.
        </div>
      )}

      {error && (
        <div className="gea-alert gea-alert--danger" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="gea-alert gea-alert--ok" role="status">
          {success}
        </div>
      )}
      {sensitivePreview.blockedPrompt && (
        <div className="gea-alert gea-alert--danger" role="alert">
          Credential or certificate upload wording detected. Remove it before saving.
        </div>
      )}
      {sensitivePreview.findings.length > 0 && !sensitivePreview.blockedPrompt && (
        <div className="gea-alert gea-alert--warn" role="status">
          <strong>Privacy scanner detected sensitive content (will auto-redact on save):</strong>
          <ul className="gea-list">
            {sensitivePreview.findings.map((f) => (
              <li key={f.key}>{f.label}</li>
            ))}
          </ul>
        </div>
      )}

      <form className="gea-subcard" onSubmit={handleSubmit}>
        <div className="gea-form-row">
          <label className="gea-field" htmlFor="gea-ref">
            <span>Masked case reference *</span>
            <input
              id="gea-ref"
              type="text"
              value={maskedCaseRef}
              onChange={(e) => setMaskedCaseRef(e.target.value)}
              placeholder="e.g., EXA-STATE-2026-09"
              required
            />
          </label>
          <label className="gea-field" htmlFor="gea-exam-title">
            <span>Exam label / cycle title *</span>
            <input
              id="gea-exam-title"
              type="text"
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              placeholder="e.g., State Engineering Prelims Prep"
              required
            />
          </label>
        </div>

        <div className="gea-form-row">
          <label className="gea-field" htmlFor="gea-intake-jur">
            <span>Jurisdiction profile *</span>
            <select
              id="gea-intake-jur"
              value={jurisdictionId}
              onChange={(e) => setJurisdictionId(e.target.value)}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.label}
                </option>
              ))}
            </select>
          </label>
          <label className="gea-field" htmlFor="gea-exam-date">
            <span>Target exam date (optional)</span>
            <input
              id="gea-exam-date"
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
            />
          </label>
        </div>

        <fieldset className="gea-fieldset">
          <legend>Non-medical functional accommodation categories *</legend>
          <div className="gea-cat-grid">
            {ACCOMMODATION_CATEGORIES.map((cat) => (
              <label key={cat.id} className="gea-cat-option">
                <input
                  type="checkbox"
                  checked={selectedCategories.includes(cat.id)}
                  onChange={() => toggleCategory(cat.id)}
                />
                <span>
                  <strong>{cat.label}</strong>
                  <span className="gea-small gea-muted">{cat.description}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="gea-field" htmlFor="gea-func-summary">
          <span>Functional preparation notes (no diagnosis or ID numbers)</span>
          <textarea
            id="gea-func-summary"
            rows={3}
            value={functionalSummary}
            onChange={(e) => setFunctionalSummary(e.target.value)}
            placeholder="Describe which rules, annexures, or timing clarifications need review."
          />
        </label>

        <label className="gea-field" htmlFor="gea-centre-note">
          <span>Exam venue accessibility questions (optional)</span>
          <input
            id="gea-centre-note"
            type="text"
            value={centreNote}
            onChange={(e) => setCentreNote(e.target.value)}
            placeholder="e.g., Confirm ramp / ground-floor allocation after admit card release."
          />
        </label>

        <button
          type="submit"
          className="gea-btn gea-btn--primary"
          disabled={!canCreate}
        >
          Save local draft (never transmitted)
        </button>
      </form>
    </section>
  );
}
