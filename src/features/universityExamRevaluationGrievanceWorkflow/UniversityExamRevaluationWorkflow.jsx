/**
 * @file UniversityExamRevaluationWorkflow.jsx
 * @description Main accessible, responsive workspace for Issue #7301:
 * University Examination Result Revaluation and Grievance Workflow.
 *
 * Reuses StandardPageHeader and AsyncStatePanel (LoadingState, EmptyState, ErrorState).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import AdminPanel from './AdminPanel.jsx';
import { JURISDICTIONS, OFFICIAL_SOURCES, WORKFLOW_META, WORKFLOW_TRACKS } from './catalog.js';
import {
  DraftAndLogPanel,
  EscalationLadderPanel,
  GapReportPanel,
  GlossaryPanel,
  SourceDirectoryPanel,
  WorkflowChecklistPanel,
} from './CitizenPanels.jsx';
import {
  applyAdminOverrides,
  buildAuditSummary,
  buildNavigationPlan,
  createQueuedGapReport,
} from './engine.js';
import {
  DISPUTE_TYPES,
  PAPER_TYPES,
  PREREQUISITE_STATUSES,
  PROGRAM_LEVELS,
  STUDENT_MODES,
  WINDOW_STATUSES,
} from './schema.js';
import { loadWorkflowState, saveWorkflowState } from './storage.js';
import { TRANSLATIONS } from './translations.js';
import './workspace.css';

const DEFAULT_FORM = Object.freeze({
  track: 'revaluation',
  jurisdiction: 'DU',
  programLevel: 'undergraduate',
  paperType: 'theory',
  studentMode: 'regular_affiliated',
  scriptPrerequisiteStatus: 'not_checked',
  windowStatus: 'unknown_check_circular',
  disputeType: 'none',
  resultDeclaredDate: '',
});

const TAB_ORDER = Object.freeze([
  'guide',
  'draft',
  'escalation',
  'sources',
  'report',
  'glossary',
  'admin',
]);

function formatEnumLabel(value) {
  return value.replaceAll('_', ' ');
}

export default function UniversityExamRevaluationWorkflow({
  initialLanguage = 'en',
  initialTab = 'guide',
}) {
  const [lang, setLang] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const t = TRANSLATIONS[lang];

  const [activeTab, setActiveTab] = useState(TAB_ORDER.includes(initialTab) ? initialTab : 'guide');
  const [form, setForm] = useState(DEFAULT_FORM);
  const [previewState, setPreviewState] = useState('normal');
  const [retryCount, setRetryCount] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [storageWarning, setStorageWarning] = useState('');

  const [persisted, setPersisted] = useState(() => loadWorkflowState().state);
  const tabRefs = useRef({});
  const isFirstSave = useRef(true);

  useEffect(() => {
    const initial = loadWorkflowState();
    if (initial.error) {
      setStorageWarning(initial.error);
    }
  }, []);

  useEffect(() => {
    if (isFirstSave.current) {
      isFirstSave.current = false;
      return;
    }
    const res = saveWorkflowState(persisted);
    if (res.degraded && res.error) {
      setStorageWarning(res.error);
    } else {
      setStorageWarning('');
    }
  }, [persisted]);

  const mergedSources = useMemo(
    () =>
      applyAdminOverrides(
        OFFICIAL_SOURCES,
        persisted.adminOverrides,
        WORKFLOW_META.referenceDate,
      ),
    [persisted.adminOverrides],
  );

  const auditSummary = useMemo(() => buildAuditSummary(mergedSources), [mergedSources]);

  const planResult = useMemo(
    () => buildNavigationPlan(form, mergedSources, WORKFLOW_META.referenceDate),
    [form, mergedSources],
  );

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function appendAudit(prev, action, targetId, detail) {
    return [
      {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        at: new Date().toISOString(),
        action,
        targetId,
        detail,
      },
      ...(prev.auditLog || []),
    ].slice(0, 150);
  }

  function handleTabKeyDown(event, currentTab) {
    const idx = TAB_ORDER.indexOf(currentTab);
    let nextIdx = -1;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_ORDER.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_ORDER.length - 1;
    if (nextIdx === -1) return;
    event.preventDefault();
    const nextTab = TAB_ORDER[nextIdx];
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  }

  function handleToggleDoc(docId) {
    setPersisted((prev) => ({
      ...prev,
      checkedDocs: {
        ...prev.checkedDocs,
        [docId]: !prev.checkedDocs[docId],
      },
    }));
  }

  function handleAddFollowUp(entry) {
    setPersisted((prev) => ({
      ...prev,
      followUpLog: [entry, ...(prev.followUpLog || [])].slice(0, 100),
    }));
  }

  function handleRemoveFollowUp(entryId) {
    setPersisted((prev) => ({
      ...prev,
      followUpLog: (prev.followUpLog || []).filter((item) => item.id !== entryId),
    }));
    setAnnouncement('Follow-up entry removed.');
  }

  function handleSubmitGapReport(input) {
    const res = createQueuedGapReport(input);
    if (!res.ok) {
      setAnnouncement('Gap report validation failed.');
      return res;
    }
    setPersisted((prev) => ({
      ...prev,
      gapReports: [res.report, ...(prev.gapReports || [])].slice(0, 100),
      auditLog: appendAudit(
        prev,
        'gap_report_queued',
        res.report.jurisdiction,
        `${res.report.category}: ${res.report.note.slice(0, 80)}`,
      ),
    }));
    setAnnouncement('Gap report queued locally for admin review.');
    return res;
  }

  function handleSaveOverride(override) {
    setPersisted((prev) => ({
      ...prev,
      adminOverrides: {
        ...prev.adminOverrides,
        [override.sourceId]: override,
      },
      auditLog: appendAudit(
        prev,
        'override_saved',
        override.sourceId,
        `${override.dataStatus} — ${override.changeNote}`,
      ),
    }));
  }

  function handleResetOverride(sourceId) {
    setPersisted((prev) => {
      const next = { ...prev.adminOverrides };
      delete next[sourceId];
      return {
        ...prev,
        adminOverrides: next,
        auditLog: appendAudit(prev, 'override_reverted', sourceId, 'Reverted to catalog baseline'),
      };
    });
  }

  function handleResetAllOverrides() {
    setPersisted((prev) => ({
      ...prev,
      adminOverrides: {},
      auditLog: appendAudit(prev, 'overrides_cleared_all', 'ALL', 'Cleared all local overrides'),
    }));
  }

  function handleReviewGapReport(reportId, nextState) {
    setPersisted((prev) => ({
      ...prev,
      gapReports: (prev.gapReports || []).map((rep) =>
        rep.id === reportId ? { ...rep, reviewState: nextState } : rep,
      ),
      auditLog: appendAudit(prev, 'gap_report_reviewed', reportId, `Status set to ${nextState}`),
    }));
    setAnnouncement(`Gap report marked ${nextState}.`);
  }

  return (
    <div className="ueg-root">
      <a href="#ueg-main" className="ueg-skip-link">
        {t.skipToMain}
      </a>

      <StandardPageHeader
        eyebrow={t.eyebrow}
        badgeText={t.badge}
        badgeType="accent"
        title={t.title}
        subtitle={t.subtitle}
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'University Revaluation & Grievance' },
        ]}
      />

      <div className="ueg-banner" role="note">
        {t.safeguardBanner}
      </div>
      <div className="ueg-banner ueg-banner--privacy" role="note">
        {t.privacyWarning}
      </div>
      {storageWarning && (
        <div className="ueg-banner ueg-banner--storage" role="alert">
          {storageWarning}
        </div>
      )}

      <div className="ueg-toolbar ueg-no-print">
        <div className="ueg-preview-controls" role="group" aria-label={t.previewStatesLabel}>
          <span className="ueg-muted">{t.previewStatesLabel}:</span>
          {[
            ['normal', t.stateNormal],
            ['loading', t.stateLoading],
            ['empty', t.stateEmpty],
            ['error', t.stateError],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`ueg-btn ${previewState === key ? 'ueg-btn--active' : ''}`}
              aria-pressed={previewState === key}
              onClick={() => {
                setPreviewState(key);
                setRetryCount(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="ueg-btn"
          onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
          aria-label="Toggle language between English and Hindi"
        >
          {t.langToggle}
        </button>
      </div>

      <div className="ueg-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      <main id="ueg-main" tabIndex={-1}>
        <section className="ueg-card" aria-labelledby="ueg-config-heading">
          <h2 id="ueg-config-heading">{t.formHeading}</h2>
          <div className="ueg-form-grid ueg-form-grid--three">
            <div className="ueg-field">
              <label htmlFor="ueg-track">{t.trackLabel}</label>
              <select
                id="ueg-track"
                value={form.track}
                onChange={(e) => updateField('track', e.target.value)}
              >
                {WORKFLOW_TRACKS.map((track) => (
                  <option key={track.id} value={track.id}>
                    {track.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-jurisdiction">{t.jurisdictionLabel}</label>
              <select
                id="ueg-jurisdiction"
                value={form.jurisdiction}
                onChange={(e) => updateField('jurisdiction', e.target.value)}
              >
                {JURISDICTIONS.map((jur) => (
                  <option key={jur.id} value={jur.id}>
                    {jur.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-program">{t.programLevelLabel}</label>
              <select
                id="ueg-program"
                value={form.programLevel}
                onChange={(e) => updateField('programLevel', e.target.value)}
              >
                {PROGRAM_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {formatEnumLabel(lvl)}
                  </option>
                ))}
              </select>
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-paper">{t.paperTypeLabel}</label>
              <select
                id="ueg-paper"
                value={form.paperType}
                onChange={(e) => updateField('paperType', e.target.value)}
              >
                {PAPER_TYPES.map((pt) => (
                  <option key={pt} value={pt}>
                    {formatEnumLabel(pt)}
                  </option>
                ))}
              </select>
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-mode">{t.studentModeLabel}</label>
              <select
                id="ueg-mode"
                value={form.studentMode}
                onChange={(e) => updateField('studentMode', e.target.value)}
              >
                {STUDENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {formatEnumLabel(m)}
                  </option>
                ))}
              </select>
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-prereq">{t.prereqLabel}</label>
              <select
                id="ueg-prereq"
                value={form.scriptPrerequisiteStatus}
                onChange={(e) => updateField('scriptPrerequisiteStatus', e.target.value)}
              >
                {PREREQUISITE_STATUSES.map((ps) => (
                  <option key={ps} value={ps}>
                    {formatEnumLabel(ps)}
                  </option>
                ))}
              </select>
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-window">{t.windowLabel}</label>
              <select
                id="ueg-window"
                value={form.windowStatus}
                onChange={(e) => updateField('windowStatus', e.target.value)}
              >
                {WINDOW_STATUSES.map((ws) => (
                  <option key={ws} value={ws}>
                    {formatEnumLabel(ws)}
                  </option>
                ))}
              </select>
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-dispute">{t.disputeLabel}</label>
              <select
                id="ueg-dispute"
                value={form.disputeType}
                onChange={(e) => updateField('disputeType', e.target.value)}
              >
                {DISPUTE_TYPES.map((dt) => (
                  <option key={dt} value={dt}>
                    {formatEnumLabel(dt)}
                  </option>
                ))}
              </select>
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-declared">{t.declaredDateLabel}</label>
              <input
                id="ueg-declared"
                type="text"
                placeholder="YYYY-MM-DD"
                value={form.resultDeclaredDate}
                onChange={(e) => updateField('resultDeclaredDate', e.target.value)}
                aria-invalid={Boolean(planResult.errors?.resultDeclaredDate)}
                aria-describedby={
                  planResult.errors?.resultDeclaredDate ? 'ueg-declared-err' : undefined
                }
              />
              {planResult.errors?.resultDeclaredDate && (
                <p id="ueg-declared-err" className="ueg-field-error" role="alert">
                  {planResult.errors.resultDeclaredDate}
                </p>
              )}
            </div>
          </div>
        </section>

        {previewState === 'loading' ? (
          <LoadingState
            title="Preparing university routing guide"
            message="Previewing loading state — no external university API is being queried."
          />
        ) : previewState === 'empty' ? (
          <EmptyState
            title="No institution calendar selected"
            message="Previewing empty state — return to the live guide to inspect official university sources."
            actionLabel="Return to live guide"
            onAction={() => setPreviewState('normal')}
          />
        ) : previewState === 'error' ? (
          <ErrorState
            title="Official portal preview unavailable"
            errorCode="SIMULATED-OFFLINE"
            message="Previewing error state — live portal status is never fabricated without an official integration."
            retryCount={retryCount}
            maxRetries={3}
            onRetry={() => {
              setRetryCount((c) => c + 1);
              setPreviewState('normal');
              setAnnouncement('Returned to local verified guide.');
            }}
          />
        ) : (
          <>
            <div
              className="ueg-tabs ueg-no-print"
              role="tablist"
              aria-label="Workflow sections"
            >
              {TAB_ORDER.map((tabId) => (
                <button
                  key={tabId}
                  id={`ueg-tab-${tabId}`}
                  ref={(el) => {
                    tabRefs.current[tabId] = el;
                  }}
                  type="button"
                  role="tab"
                  className="ueg-tab"
                  aria-selected={activeTab === tabId}
                  aria-controls={`ueg-panel-${tabId}`}
                  tabIndex={activeTab === tabId ? 0 : -1}
                  onClick={() => setActiveTab(tabId)}
                  onKeyDown={(e) => handleTabKeyDown(e, tabId)}
                >
                  {t.tabs[tabId]}
                </button>
              ))}
            </div>

            {!planResult.valid ? (
              <ErrorState
                title="Invalid workflow configuration"
                message={Object.values(planResult.errors).join(' ')}
                onRetry={() => setForm(DEFAULT_FORM)}
                retryLabel="Reset configuration"
              />
            ) : (
              <>
                <div
                  id="ueg-panel-guide"
                  role="tabpanel"
                  aria-labelledby="ueg-tab-guide"
                  hidden={activeTab !== 'guide'}
                >
                  {activeTab === 'guide' && (
                    <WorkflowChecklistPanel
                      plan={planResult.plan}
                      checkedDocs={persisted.checkedDocs}
                      onToggleDoc={handleToggleDoc}
                    />
                  )}
                </div>

                <div
                  id="ueg-panel-draft"
                  role="tabpanel"
                  aria-labelledby="ueg-tab-draft"
                  hidden={activeTab !== 'draft'}
                >
                  {activeTab === 'draft' && (
                    <DraftAndLogPanel
                      plan={planResult.plan}
                      state={persisted}
                      onAddFollowUp={handleAddFollowUp}
                      onRemoveFollowUp={handleRemoveFollowUp}
                      onNotify={setAnnouncement}
                    />
                  )}
                </div>

                <div
                  id="ueg-panel-escalation"
                  role="tabpanel"
                  aria-labelledby="ueg-tab-escalation"
                  hidden={activeTab !== 'escalation'}
                >
                  {activeTab === 'escalation' && (
                    <EscalationLadderPanel escalation={planResult.plan.escalation} />
                  )}
                </div>

                <div
                  id="ueg-panel-sources"
                  role="tabpanel"
                  aria-labelledby="ueg-tab-sources"
                  hidden={activeTab !== 'sources'}
                >
                  {activeTab === 'sources' && <SourceDirectoryPanel sources={mergedSources} />}
                </div>

                <div
                  id="ueg-panel-report"
                  role="tabpanel"
                  aria-labelledby="ueg-tab-report"
                  hidden={activeTab !== 'report'}
                >
                  {activeTab === 'report' && (
                    <GapReportPanel onSubmitReport={handleSubmitGapReport} />
                  )}
                </div>

                <div
                  id="ueg-panel-glossary"
                  role="tabpanel"
                  aria-labelledby="ueg-tab-glossary"
                  hidden={activeTab !== 'glossary'}
                >
                  {activeTab === 'glossary' && <GlossaryPanel />}
                </div>

                <div
                  id="ueg-panel-admin"
                  role="tabpanel"
                  aria-labelledby="ueg-tab-admin"
                  hidden={activeTab !== 'admin'}
                >
                  {activeTab === 'admin' && (
                    <AdminPanel
                      sources={mergedSources}
                      auditSummary={auditSummary}
                      gapReports={persisted.gapReports}
                      auditLog={persisted.auditLog}
                      onSaveOverride={handleSaveOverride}
                      onResetOverride={handleResetOverride}
                      onResetAllOverrides={handleResetAllOverrides}
                      onReviewGapReport={handleReviewGapReport}
                      onNotify={setAnnouncement}
                    />
                  )}
                </div>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
