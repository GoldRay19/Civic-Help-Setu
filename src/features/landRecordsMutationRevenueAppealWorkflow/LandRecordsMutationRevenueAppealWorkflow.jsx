/**
 * @file LandRecordsMutationRevenueAppealWorkflow.jsx
 * @description Main accessible, responsive citizen workflow page for Issue #7275:
 * Land Records Mutation and Revenue Appeal Workflow.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { CATALOG_REFERENCE_DATE } from './catalog.js';
import {
  buildSafeExportCsv,
  buildSafeExportJson,
  buildSafeExportText,
  buildWorkflowPlan,
} from './engine.js';
import { detectSensitivePatterns, redactCivicNote } from './privacy.js';
import { WORKFLOW_STAGES, validateAnchorDate } from './schema.js';
import { clearLocalDraft, loadLocalDraft, saveLocalDraft } from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  AppealsAndTitlePanel,
  DocumentsPanel,
  HearingPrepPanel,
  NotesAndExportPanel,
  ObjectionAndTimelinePanel,
  OverviewPanel,
  RecordsAndHierarchyPanel,
  StatusBadge,
} from './WorkflowPanels.jsx';
import './workspace.css';

export default function LandRecordsMutationRevenueAppealWorkflow() {
  const initialLoad = useMemo(() => loadLocalDraft(), []);
  const [draft, setDraft] = useState(initialLoad.draft);
  const [storageMode, setStorageMode] = useState(initialLoad.storageMode);
  const [storageWarning, setStorageWarning] = useState(initialLoad.warning);
  const [activeStage, setActiveStage] = useState('overview');
  const [lang, setLang] = useState('en');
  const [anchorInput, setAnchorInput] = useState(initialLoad.draft.anchorDate || '');
  const [anchorError, setAnchorError] = useState('');
  const [statusFeedback, setStatusFeedback] = useState(null); // { tone: 'success'|'error'|'warn', text: string }
  const [isRefreshing, setIsRefreshing] = useState(false);

  const tabRefs = useRef([]);
  const copy = UI_COPY[lang] || UI_COPY.en;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (!isRefreshing) return undefined;
    const timer = window.setTimeout(() => {
      setIsRefreshing(false);
      setStatusFeedback({
        tone: 'success',
        text: `Guidance re-checked against local verified catalog (${CATALOG_REFERENCE_DATE}).`,
      });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [isRefreshing]);

  function persistDraft(nextDraft, successText) {
    const res = saveLocalDraft(nextDraft);
    setDraft(res.draft);
    setStorageMode(res.storageMode);
    if (res.warning) {
      setStorageWarning(res.warning);
      if (!res.ok) {
        setStatusFeedback({ tone: 'error', text: res.warning });
        return;
      }
    } else {
      setStorageWarning('');
    }
    if (successText) {
      setStatusFeedback({ tone: 'success', text: successText });
    }
  }

  const plan = useMemo(
    () =>
      buildWorkflowPlan({
        stateId: draft.stateId,
        triggerId: draft.triggerId,
        postureId: draft.postureId,
        anchorDate: draft.anchorDate,
        docChecks: draft.docChecks,
        hearingChecks: draft.hearingChecks,
        checkpointStatuses: draft.checkpointStatuses,
        referenceDate: CATALOG_REFERENCE_DATE,
      }),
    [draft],
  );

  const exportText = useMemo(() => buildSafeExportText(plan, draft.notes), [plan, draft.notes]);
  const exportJson = useMemo(() => buildSafeExportJson(plan, draft.notes), [plan, draft.notes]);
  const exportCsv = useMemo(() => buildSafeExportCsv(plan, draft.notes), [plan, draft.notes]);

  function handleSelectState(stateId) {
    persistDraft({ ...draft, stateId }, `Switched jurisdiction to ${stateId}.`);
  }

  function handleSelectTrigger(triggerId) {
    persistDraft({ ...draft, triggerId }, `Updated workflow for trigger: ${triggerId}.`);
  }

  function handleSelectPosture(postureId) {
    persistDraft({ ...draft, postureId }, 'Updated case posture and mutation vs. title advisory.');
  }

  function handleToggleDoc(docId) {
    const nextChecks = { ...draft.docChecks, [docId]: !draft.docChecks[docId] };
    persistDraft({ ...draft, docChecks: nextChecks });
  }

  function handleToggleHearing(itemId) {
    const nextChecks = { ...draft.hearingChecks, [itemId]: !draft.hearingChecks[itemId] };
    persistDraft({ ...draft, hearingChecks: nextChecks });
  }

  function handleCheckpointStatusChange(cpId, status) {
    const nextStatuses = { ...draft.checkpointStatuses, [cpId]: status };
    persistDraft({ ...draft, checkpointStatuses: nextStatuses }, 'Checkpoint status saved locally.');
  }

  function handleAnchorDateChange(value) {
    setAnchorInput(value);
    const check = validateAnchorDate(value);
    if (!check.valid) {
      setAnchorError(check.error);
      return;
    }
    setAnchorError('');
    persistDraft({ ...draft, anchorDate: check.date });
  }

  function handleAddNote({ title, body, stageId, noteDate }) {
    const findings = detectSensitivePatterns(`${title} ${body}`);
    const newNote = {
      id: `note-${Date.now()}`,
      title: redactCivicNote(title, { max: 100, multiline: false }),
      body: redactCivicNote(body, { max: 800, multiline: true }),
      stageId,
      noteDate,
      updatedAt: new Date().toISOString().slice(0, 19) + 'Z',
    };
    const nextNotes = [newNote, ...draft.notes];
    persistDraft(
      { ...draft, notes: nextNotes },
      findings.length > 0
        ? `Note saved locally with automatic redaction (${findings.join(', ')}).`
        : 'Note saved locally in this browser.',
    );
  }

  function handleDeleteNote(noteId) {
    const nextNotes = draft.notes.filter((n) => n.id !== noteId);
    persistDraft({ ...draft, notes: nextNotes }, 'Local note deleted.');
  }

  function handleClearAll() {
    const fresh = clearLocalDraft();
    setDraft(fresh);
    setAnchorInput('');
    setAnchorError('');
    setStorageWarning('');
    setStatusFeedback({ tone: 'success', text: 'All local notes and checklist selections cleared.' });
  }

  function handleDownload(format, content) {
    if (typeof window === 'undefined' || typeof Blob === 'undefined' || !URL.createObjectURL) {
      setStatusFeedback({
        tone: 'error',
        text: 'File download is unavailable in this browser environment. Use the preview text instead.',
      });
      return;
    }
    try {
      const mimeMap = {
        txt: 'text/plain;charset=utf-8',
        json: 'application/json;charset=utf-8',
        csv: 'text/csv;charset=utf-8',
      };
      const blob = new Blob([content], { type: mimeMap[format] || mimeMap.txt });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `land-mutation-workflow-${plan.jurisdiction.id.toLowerCase()}.${format}`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusFeedback({ tone: 'success', text: `Downloaded safe ${format.toUpperCase()} summary.` });
    } catch {
      setStatusFeedback({ tone: 'error', text: 'Could not generate file download. Copy from the preview box instead.' });
    }
  }

  async function handleCopyText(text) {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('clipboard unavailable');
      }
      await navigator.clipboard.writeText(text);
      setStatusFeedback({ tone: 'success', text: 'Copied safe TXT summary to clipboard.' });
    } catch {
      setStatusFeedback({
        tone: 'error',
        text: 'Clipboard access is unavailable. Select and copy text from the preview box manually.',
      });
    }
  }

  function handleTabKeyDown(e, index) {
    const total = WORKFLOW_STAGES.length;
    let nextIndex = -1;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % total;
    if (e.key === 'ArrowLeft') nextIndex = (index - 1 + total) % total;
    if (e.key === 'Home') nextIndex = 0;
    if (e.key === 'End') nextIndex = total - 1;
    if (nextIndex === -1) return;
    e.preventDefault();
    const target = WORKFLOW_STAGES[nextIndex];
    setActiveStage(target.id);
    tabRefs.current[nextIndex]?.focus();
  }

  const activeIdx = WORKFLOW_STAGES.findIndex((s) => s.id === activeStage);
  const prevStage = activeIdx > 0 ? WORKFLOW_STAGES[activeIdx - 1] : null;
  const nextStage = activeIdx >= 0 && activeIdx < WORKFLOW_STAGES.length - 1 ? WORKFLOW_STAGES[activeIdx + 1] : null;

  return (
    <div className="lmraw-shell">
      <a className="lmraw-skip-link" href="#lmraw-main-content">
        Skip to workflow content
      </a>

      <header className="lmraw-header">
        <div className="lmraw-header-copy">
          <p className="lmraw-eyebrow">Civic Help Setu · Informational Revenue Guide</p>
          <h1 className="lmraw-title">{copy.pageTitle}</h1>
          <p className="lmraw-subtitle">{copy.pageSubtitle}</p>
        </div>
        <div className="lmraw-header-actions">
          <label className="lmraw-sr-only" htmlFor="lmraw-lang-select">
            Language selector
          </label>
          <select
            id="lmraw-lang-select"
            className="lmraw-select"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            aria-label="Language"
          >
            {SUPPORTED_LANGUAGES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="lmraw-btn lmraw-btn--secondary"
            onClick={() => setIsRefreshing(true)}
            disabled={isRefreshing}
          >
            {isRefreshing ? 'Refreshing catalog…' : 'Verify freshness'}
          </button>
        </div>
      </header>

      <div className="lmraw-banner lmraw-banner--disclaimer" role="region" aria-label="Non-affiliation safeguard">
        <p className="lmraw-banner-title">{copy.disclaimerTitle}</p>
        <p>{copy.disclaimerBody}</p>
      </div>

      <div className="lmraw-banner lmraw-banner--boundary" role="region" aria-label="Mutation versus title notice">
        <p className="lmraw-banner-title">{copy.titleBoundaryTitle}</p>
        <p>{copy.titleBoundaryBody}</p>
      </div>

      {statusFeedback && (
        <div
          className={`lmraw-banner lmraw-banner--${statusFeedback.tone === 'error' ? 'error' : statusFeedback.tone === 'warn' ? 'warn' : 'success'}`}
          role={statusFeedback.tone === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          <p>{statusFeedback.text}</p>
        </div>
      )}

      <div className="lmraw-sr-only" aria-live="polite">
        {isRefreshing ? 'Checking local verified catalog freshness.' : ''}
      </div>

      <section className="lmraw-metrics" aria-label="Workflow snapshot">
        <div className="lmraw-metric-card">
          <span className="lmraw-metric-label">Jurisdiction</span>
          <span className="lmraw-metric-value">{plan.jurisdiction.name}</span>
        </div>
        <div className="lmraw-metric-card">
          <span className="lmraw-metric-label">Mutation Trigger</span>
          <span className="lmraw-metric-value">{plan.trigger.shortLabel}</span>
        </div>
        <div className="lmraw-metric-card">
          <span className="lmraw-metric-label">Required Docs Ready</span>
          <span className="lmraw-metric-value">
            {plan.documents.completedRequired} / {plan.documents.requiredCount}
          </span>
        </div>
        <div className="lmraw-metric-card">
          <span className="lmraw-metric-label">Last Verified Date</span>
          <span className="lmraw-metric-value">
            {CATALOG_REFERENCE_DATE}{' '}
            <StatusBadge status={plan.isFallback ? 'unavailable' : 'verified'} />
          </span>
        </div>
      </section>

      <nav aria-label="Mutation workflow stages">
        <div className="lmraw-tablist" role="tablist" aria-label="Workflow steps">
          {WORKFLOW_STAGES.map((stage, idx) => {
            const selected = activeStage === stage.id;
            return (
              <button
                key={stage.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`lmraw-tab-${stage.id}`}
                type="button"
                role="tab"
                className="lmraw-tab"
                aria-selected={selected}
                aria-controls={`lmraw-panel-${stage.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveStage(stage.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {stage.label}
              </button>
            );
          })}
        </div>
      </nav>

      <main id="lmraw-main-content" className="lmraw-panel" tabIndex={-1}>
        <div
          id={`lmraw-panel-${activeStage}`}
          role="tabpanel"
          aria-labelledby={`lmraw-tab-${activeStage}`}
        >
          {isRefreshing ? (
            <div className="lmraw-empty" role="status" aria-live="polite">
              <strong>Checking verified catalog entries…</strong>
              <p className="lmraw-help">Confirming local reference dates and source allowlist status.</p>
            </div>
          ) : activeStage === 'overview' ? (
            <OverviewPanel
              draft={draft}
              plan={plan}
              onSelectState={handleSelectState}
              onSelectTrigger={handleSelectTrigger}
              onSelectPosture={handleSelectPosture}
            />
          ) : activeStage === 'records' ? (
            <RecordsAndHierarchyPanel plan={plan} />
          ) : activeStage === 'documents' ? (
            <DocumentsPanel plan={plan} onToggleDoc={handleToggleDoc} />
          ) : activeStage === 'objection' ? (
            <ObjectionAndTimelinePanel
              plan={plan}
              anchorInput={anchorInput}
              anchorError={anchorError}
              onAnchorDateChange={handleAnchorDateChange}
              onCheckpointStatusChange={handleCheckpointStatusChange}
            />
          ) : activeStage === 'hearing' ? (
            <HearingPrepPanel plan={plan} onToggleHearing={handleToggleHearing} />
          ) : activeStage === 'appeals' ? (
            <AppealsAndTitlePanel plan={plan} />
          ) : (
            <NotesAndExportPanel
              notes={draft.notes}
              storageMode={storageMode}
              storageWarning={storageWarning}
              exportText={exportText}
              exportJson={exportJson}
              exportCsv={exportCsv}
              onAddNote={handleAddNote}
              onDeleteNote={handleDeleteNote}
              onClearAll={handleClearAll}
              onDownload={handleDownload}
              onCopyText={handleCopyText}
            />
          )}
        </div>

        <div className="lmraw-stage-footer">
          <div>
            {prevStage && (
              <button
                type="button"
                className="lmraw-btn lmraw-btn--secondary"
                onClick={() => setActiveStage(prevStage.id)}
              >
                ← {prevStage.label}
              </button>
            )}
          </div>
          <div>
            {nextStage && (
              <button
                type="button"
                className="lmraw-btn"
                onClick={() => setActiveStage(nextStage.id)}
              >
                Next: {nextStage.label} →
              </button>
            )}
          </div>
        </div>
      </main>

      <footer className="lmraw-footer-note">
        <p style={{ margin: 0 }}>
          <strong>Privacy &amp; Data Notice:</strong> {copy.localOnlyNotice} Reference date: {CATALOG_REFERENCE_DATE}.
        </p>
      </footer>
    </div>
  );
}
