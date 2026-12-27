/**
 * @file CitizenJourney.jsx
 * @description Guided citizen journey for public bicycle sharing safety defect
 * preparation (#6108): plain-language steps, required-vs-optional evidence
 * checklist, duplicate detection, sensitive-data redaction, local draft recovery,
 * and printable summary.
 */

import { useMemo } from 'react';
import {
  CITIZEN_JOURNEY_STEPS,
  DEFAULT_AS_OF_DATE,
  DEFECT_CATEGORIES,
  ESCALATION_CHANNELS,
  EVIDENCE_CHECKLIST_ITEMS,
} from './catalog.js';
import { buildPrintableSummary, detectDuplicateDefects } from './engine.js';
import { validateDefectDraft } from './schema.js';
import { safeHttpUrl } from './privacy.js';

export default function CitizenJourney({
  copy,
  docks,
  rules,
  selectedDock,
  existingDefects,
  completedSteps,
  onToggleStep,
  checkedEvidence,
  onToggleEvidence,
  draft,
  onChangeDraft,
  onSaveLocalDefect,
  onClearDraft,
  storageMode,
  lastSavedAt,
  saveNotice,
  onPrint,
}) {
  const validation = useMemo(() => validateDefectDraft(draft), [draft]);
  const duplicateMatches = useMemo(
    () => detectDuplicateDefects(draft, existingDefects),
    [draft, existingDefects],
  );

  const progressPct = Math.round((completedSteps.length / CITIZEN_JOURNEY_STEPS.length) * 100);
  const requiredItems = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.required);
  const checkedRequiredCount = requiredItems.filter((i) => checkedEvidence.includes(i.id)).length;

  const relatedRules = useMemo(() => {
    if (!selectedDock?.ruleIds) return [];
    return rules.filter((r) => selectedDock.ruleIds.includes(r.id));
  }, [rules, selectedDock]);

  const summaryText = useMemo(
    () =>
      buildPrintableSummary({
        dock: selectedDock,
        draft,
        checkedEvidenceLabels: EVIDENCE_CHECKLIST_ITEMS.filter((i) =>
          checkedEvidence.includes(i.id),
        ).map((i) => i.label),
        completedStepsCount: completedSteps.length,
        totalStepsCount: CITIZEN_JOURNEY_STEPS.length,
        relatedRules,
        escalationChannels: ESCALATION_CHANNELS,
        asOfDate: DEFAULT_AS_OF_DATE,
      }),
    [selectedDock, draft, checkedEvidence, completedSteps.length, relatedRules],
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <section className="pbs-panel" aria-labelledby="pbs-journey-heading">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <h2 id="pbs-journey-heading" style={{ margin: 0 }}>
            Guided Safety Defect Journey
          </h2>
          <span className="pbs-badge pbs-badge--warning">{copy.userEnteredBadge}</span>
        </div>

        <p className="pbs-meta">
          Progress: <strong>{completedSteps.length}</strong> of {CITIZEN_JOURNEY_STEPS.length} steps completed (
          {progressPct}%). Draft storage: <strong>{storageMode}</strong>
          {lastSavedAt ? ` · Last auto-saved: ${lastSavedAt}` : ''}.
        </p>

        <div
          className="pbs-progress"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Citizen journey progress"
        >
          <div className="pbs-progress-bar" style={{ width: `${progressPct}%` }} />
        </div>

        <ol className="pbs-list-plain" style={{ marginTop: '1rem' }}>
          {CITIZEN_JOURNEY_STEPS.map((step) => {
            const checked = completedSteps.includes(step.id);
            return (
              <li key={step.id} className="pbs-card">
                <label className="pbs-checkbox-row" style={{ fontWeight: 700 }}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleStep(step.id)}
                  />
                  <span>{step.title}</span>
                </label>
                <p className="pbs-meta" style={{ margin: 0 }}>
                  {step.plainInstruction}
                </p>
                <p className="pbs-meta" style={{ margin: 0 }}>
                  <strong>Outcome:</strong> {step.outcome}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="pbs-panel" aria-labelledby="pbs-evidence-heading">
        <h2 id="pbs-evidence-heading">
          Required vs Optional Evidence ({checkedRequiredCount}/{requiredItems.length} required checked)
        </h2>
        <div className="pbs-grid-2">
          {EVIDENCE_CHECKLIST_ITEMS.map((item) => {
            const checked = checkedEvidence.includes(item.id);
            return (
              <label key={item.id} className="pbs-card" style={{ cursor: 'pointer' }}>
                <div className="pbs-checkbox-row">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleEvidence(item.id)}
                  />
                  <span style={{ fontWeight: 600 }}>{item.label}</span>
                </div>
                <div className="pbs-badge-row" style={{ margin: '0.15rem 0' }}>
                  <span className={`pbs-badge ${item.required ? 'pbs-badge--warning' : ''}`}>
                    {item.required ? 'Required' : 'Optional'}
                  </span>
                </div>
                <span className="pbs-meta">{item.helper}</span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="pbs-panel" aria-labelledby="pbs-draft-heading">
        <h2 id="pbs-draft-heading">Prepare a Privacy-Safe Defect Report Draft</h2>

        <div className="pbs-banner pbs-banner--warning" role="note">
          <div>
            <strong>{copy.privacyWarningTitle}</strong>
            <span>{copy.privacyWarningBody}</span>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveLocalDefect(validation);
          }}
          noValidate
        >
          <div className="pbs-grid-2">
            <div className="pbs-field">
              <label htmlFor="pbs-draft-dock">Dock station *</label>
              <select
                id="pbs-draft-dock"
                className="pbs-select"
                value={draft.dockId}
                onChange={(e) => {
                  const chosen = docks.find((d) => d.id === e.target.value);
                  onChangeDraft({
                    dockId: e.target.value,
                    dockCode: chosen ? chosen.dockCode : '',
                  });
                }}
              >
                <option value="">Select a dock...</option>
                {docks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.dockCode} — {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="pbs-field">
              <label htmlFor="pbs-draft-date">Observation date *</label>
              <input
                id="pbs-draft-date"
                type="date"
                className="pbs-input"
                value={draft.observedAt}
                onChange={(e) => onChangeDraft({ observedAt: e.target.value })}
              />
            </div>

            <div className="pbs-field">
              <label htmlFor="pbs-draft-category">Defect category *</label>
              <select
                id="pbs-draft-category"
                className="pbs-select"
                value={draft.categoryId}
                onChange={(e) => {
                  const cat = DEFECT_CATEGORIES.find((c) => c.id === e.target.value);
                  onChangeDraft({
                    categoryId: e.target.value,
                    severity: cat?.highSafety ? 'critical_safety' : draft.severity,
                  });
                }}
              >
                {DEFECT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="pbs-field">
              <label htmlFor="pbs-draft-severity">Safety risk level *</label>
              <select
                id="pbs-draft-severity"
                className="pbs-select"
                value={draft.severity}
                onChange={(e) => onChangeDraft({ severity: e.target.value })}
              >
                <option value="critical_safety">Critical safety hazard (stop use / warn others)</option>
                <option value="moderate_safety">Moderate safety / usability issue</option>
                <option value="maintenance">General maintenance / signage gap</option>
              </select>
            </div>
          </div>

          <div className="pbs-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="pbs-draft-summary">Plain-language defect summary * (min 10 chars)</label>
            <textarea
              id="pbs-draft-summary"
              className="pbs-textarea"
              value={draft.summary}
              onChange={(e) => onChangeDraft({ summary: e.target.value })}
              placeholder="Example: Dock bay 4 locking latch stuck and front brake feels loose."
            />
          </div>

          <div className="pbs-grid-2" style={{ marginTop: '0.85rem' }}>
            <div className="pbs-field">
              <label htmlFor="pbs-draft-photo-note">Optional equipment photo note (no people/IDs)</label>
              <input
                id="pbs-draft-photo-note"
                type="text"
                className="pbs-input"
                value={draft.evidenceDescription}
                onChange={(e) => onChangeDraft({ evidenceDescription: e.target.value })}
                placeholder="Example: Photo of damaged brake lever only"
              />
            </div>

            <div className="pbs-field">
              <label htmlFor="pbs-draft-ref">Optional existing operator ref note</label>
              <input
                id="pbs-draft-ref"
                type="text"
                className="pbs-input"
                value={draft.operatorRefNote}
                onChange={(e) => onChangeDraft({ operatorRefNote: e.target.value })}
                placeholder="Leave blank if not yet reported"
              />
            </div>
          </div>

          {!validation.valid && (
            <div className="pbs-banner pbs-banner--error" role="alert" style={{ marginTop: '0.9rem' }}>
              <div>
                <strong>Fix before saving draft to local log:</strong>
                <ul className="pbs-list">
                  {validation.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {validation.warnings.length > 0 && (
            <div className="pbs-banner pbs-banner--warning" role="status" style={{ marginTop: '0.9rem' }}>
              <div>
                <strong>Privacy & validation notices</strong>
                <ul className="pbs-list">
                  {validation.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {duplicateMatches.length > 0 && (
            <div className="pbs-banner pbs-banner--warning" role="status" style={{ marginTop: '0.9rem' }}>
              <div>
                <strong>Possible duplicate defect detected ({duplicateMatches.length})</strong>
                <ul className="pbs-list">
                  {duplicateMatches.map((m) => (
                    <li key={m.existingId}>
                      {m.dockCode} · {m.existingId} ({m.reason}, similarity {Math.round(m.similarity * 100)}%): “
                      {m.summaryPreview}”
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {saveNotice && (
            <div className="pbs-banner pbs-banner--info" role="status" aria-live="polite" style={{ marginTop: '0.9rem' }}>
              <div>
                <strong>{saveNotice.title}</strong>
                <span>{saveNotice.message}</span>
              </div>
            </div>
          )}

          <div className="pbs-actions-row pbs-no-print">
            <button type="submit" className="pbs-btn pbs-btn--primary" disabled={!validation.valid}>
              Save to Local Defect Log (Unverified)
            </button>
            <button type="button" className="pbs-btn" onClick={onPrint}>
              {copy.printSummary}
            </button>
            <button type="button" className="pbs-btn pbs-btn--danger" onClick={onClearDraft}>
              {copy.clearDraft}
            </button>
          </div>
        </form>
      </section>

      <section className="pbs-panel" aria-labelledby="pbs-printable-heading">
        <h2 id="pbs-printable-heading">Printable Redacted Summary Preview</h2>
        <pre className="pbs-pre">{summaryText}</pre>
      </section>

      <section className="pbs-panel" aria-labelledby="pbs-escalation-heading">
        <h2 id="pbs-escalation-heading">Official Escalation Order (No Guaranteed SLA)</h2>
        <ol className="pbs-list-plain">
          {ESCALATION_CHANNELS.map((ch) => {
            const href = safeHttpUrl(ch.sourceUrl);
            return (
              <li key={ch.tier} className="pbs-card">
                <div className="pbs-badge-row" style={{ margin: 0 }}>
                  <span className="pbs-badge">Step {ch.order}</span>
                  <span className="pbs-badge">{copy.jurisdictionLabels[ch.tier] || ch.tier}</span>
                </div>
                <h3 style={{ margin: '0.2rem 0 0', fontSize: '1rem' }}>{ch.name}</h3>
                <p className="pbs-meta" style={{ margin: 0 }}>
                  {ch.whenToUse}
                </p>
                <p className="pbs-meta" style={{ margin: 0 }}>
                  <strong>Verify:</strong> {ch.verifyTip} {ch.slaNote}
                </p>
                {href && (
                  <a className="pbs-link" href={href} target="_blank" rel="noopener noreferrer">
                    Open portal reference ({ch.sourceUrl})
                  </a>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
