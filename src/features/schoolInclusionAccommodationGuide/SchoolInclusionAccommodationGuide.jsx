import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  GUIDE_META,
  OFFICIAL_SOURCES,
  SCHOOL_SYSTEMS,
  STATE_PROFILES,
  STUDENT_STAGES,
  SUPPORT_DOMAINS,
  URGENCY_OPTIONS,
} from './catalog.js';
import {
  buildRoutingPlan,
  mergeSourcesWithOverrides,
} from './engine.js';
import {
  loadAdminAuditLog,
  loadAdminOverrides,
  loadChecklistState,
  loadCorrections,
  loadFollowUps,
  saveAdminAuditLog,
  saveAdminOverrides,
  saveChecklistState,
  saveCorrections,
  saveFollowUps,
} from './storage.js';
import { UI_STRINGS } from './translations.js';
import {
  ChecklistMaterialsPanel,
  DraftAndFollowUpPanel,
  EscalationPanel,
  GlossaryPanel,
  ReportGapPanel,
  SourceCard,
  SourcesDirectoryPanel,
} from './CitizenPanels.jsx';
import AdminPanel from './AdminPanel.jsx';
import './workspace.css';

const TAB_KEYS = [
  'routing',
  'materials',
  'draft',
  'escalation',
  'sources',
  'report',
  'glossary',
];

export default function SchoolInclusionAccommodationGuide({
  initialLoadState = 'ready',
  initialMode = 'citizen',
}) {
  const [lang, setLang] = useState('en');
  const [mode, setMode] = useState(initialMode);
  const [activeTab, setActiveTab] = useState('routing');
  const [loadState, setLoadState] = useState(initialLoadState);
  const [announcement, setAnnouncement] = useState('');

  const [routingInput, setRoutingInput] = useState({
    stateCode: 'MH',
    schoolSystem: 'state_govt_aided',
    supportDomain: 'classroom_exam',
    studentStage: 'primary',
    urgency: 'routine_planning',
  });

  const [checklistState, setChecklistState] = useState(() => loadChecklistState());
  const [followUps, setFollowUps] = useState(() => loadFollowUps());
  const [corrections, setCorrections] = useState(() => loadCorrections());
  const [adminOverrides, setAdminOverrides] = useState(() => loadAdminOverrides());
  const [auditLog, setAuditLog] = useState(() => loadAdminAuditLog());

  const tabRefs = useRef([]);
  const t = UI_STRINGS[lang] || UI_STRINGS.en;

  const effectiveSources = useMemo(
    () => mergeSourcesWithOverrides(OFFICIAL_SOURCES, adminOverrides),
    [adminOverrides],
  );

  const routingPlan = useMemo(
    () => buildRoutingPlan(routingInput, effectiveSources),
    [routingInput, effectiveSources],
  );

  useEffect(() => {
    saveChecklistState(checklistState);
  }, [checklistState]);

  useEffect(() => {
    saveFollowUps(followUps);
  }, [followUps]);

  useEffect(() => {
    saveCorrections(corrections);
  }, [corrections]);

  useEffect(() => {
    saveAdminOverrides(adminOverrides);
  }, [adminOverrides]);

  useEffect(() => {
    saveAdminAuditLog(auditLog);
  }, [auditLog]);

  function appendAudit(action, targetId, summary) {
    setAuditLog((prev) => [
      {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString().slice(0, 19),
        action,
        targetId,
        summary,
      },
      ...prev,
    ]);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TAB_KEYS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleToggleChecklistItem(id) {
    setChecklistState((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  }

  function handleSaveSourceOverride(sourceId, patch) {
    setAdminOverrides((prev) => ({
      ...prev,
      [sourceId]: {
        ...patch,
        updatedAt: new Date().toISOString().slice(0, 19),
      },
    }));
    appendAudit('source_override_saved', sourceId, `Status set to ${patch.dataStatus}; verified ${patch.lastVerifiedDate || 'unset'}.`);
  }

  function handleResetSourceOverride(sourceId) {
    setAdminOverrides((prev) => {
      const next = { ...prev };
      delete next[sourceId];
      return next;
    });
    appendAudit('source_override_reverted', sourceId, 'Reverted to baseline catalog entry.');
    setAnnouncement(`Reverted ${sourceId} to baseline metadata.`);
  }

  function handleReviewCorrection(id, status, adminNote) {
    setCorrections((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status, adminNote } : item)),
    );
    appendAudit('correction_reviewed', id, `Proposal marked ${status}.`);
    setAnnouncement(`Correction ${id} marked ${status}.`);
  }

  function handleResetAllAdmin() {
    setAdminOverrides({});
    appendAudit('admin_overrides_reset', 'all', 'Cleared all local source metadata overrides.');
    setAnnouncement('All local administrator source edits have been reset.');
  }

  return (
    <main className="sira-page" id="sira-main-content">
      <a href="#sira-workspace-body" className="sira-skip-link">
        Skip to workspace content
      </a>

      <div className="sira-live" role="status" aria-live="polite">
        {announcement}
      </div>

      <StandardPageHeader
        eyebrow={t.eyebrow}
        badgeText={`Rule v${GUIDE_META.ruleVersion}`}
        badgeType="accent"
        title={t.title}
        subtitle={t.subtitle}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'School Inclusion Guide' },
        ]}
      >
        <div className="sira-toolbar">
          <button
            type="button"
            className={`sira-btn ${mode === 'citizen' ? 'sira-btn--primary' : ''}`}
            aria-pressed={mode === 'citizen'}
            onClick={() => {
              setMode('citizen');
              setAnnouncement('Switched to Family / Citizen Guide.');
            }}
          >
            {t.modeCitizen}
          </button>
          <button
            type="button"
            className={`sira-btn ${mode === 'admin' ? 'sira-btn--primary' : ''}`}
            aria-pressed={mode === 'admin'}
            onClick={() => {
              setMode('admin');
              setAnnouncement('Switched to Local Admin Maintenance console.');
            }}
          >
            {t.modeAdmin}
          </button>
          <button
            type="button"
            className="sira-btn"
            onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
          >
            {t.langToggle}
          </button>
        </div>
      </StandardPageHeader>

      <div className="sira-banner sira-banner--disclaimer" role="note">
        <strong>{t.disclaimerTitle}</strong>
        <p>{t.disclaimerBody}</p>
      </div>

      <div className="sira-banner sira-banner--privacy" role="note">
        <strong>{t.privacyTitle}</strong>
        <p>{t.privacyBody}</p>
      </div>

      <div id="sira-workspace-body" tabIndex={-1}>
        {loadState === 'loading' ? (
          <LoadingState
            title="Loading inclusion workflow"
            message="Preparing verified statutory references and local guidance..."
          />
        ) : loadState === 'error' ? (
          <ErrorState
            title="Unable to load local catalog snapshot"
            message="Simulated failure state for recovery verification. Retry to reload the embedded statutory reference catalog."
            onRetry={() => setLoadState('ready')}
            retryLabel="Reload baseline catalog"
          />
        ) : mode === 'admin' ? (
          <AdminPanel
            sources={effectiveSources}
            corrections={corrections}
            auditLog={auditLog}
            onSaveSourceOverride={handleSaveSourceOverride}
            onResetSourceOverride={handleResetSourceOverride}
            onReviewCorrection={handleReviewCorrection}
            onResetAllAdmin={handleResetAllAdmin}
            onAnnounce={setAnnouncement}
          />
        ) : (
          <>
            <div
              className="sira-tabs"
              role="tablist"
              aria-label="School inclusion workflow sections"
            >
              {TAB_KEYS.map((key, index) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`sira-tab-${key}`}
                  type="button"
                  role="tab"
                  className="sira-tab"
                  aria-selected={activeTab === key}
                  aria-controls={`sira-panel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {t.tabs[key]}
                </button>
              ))}
            </div>

            {activeTab === 'routing' && (
              <section
                id="sira-panel-routing"
                role="tabpanel"
                aria-labelledby="sira-tab-routing"
                className="sira-panel"
              >
                <h2>Jurisdiction-Aware Routing &amp; Policy vs. Local Reality</h2>
                <p className="sira-muted">
                  Select your State/UT, school system, support need, stage, and urgency to view the applicable statutory rule separately from local school implementation.
                </p>

                <div className="sira-grid">
                  <div className="sira-field">
                    <label htmlFor="sira-state">State / Union Territory</label>
                    <select
                      id="sira-state"
                      value={routingInput.stateCode}
                      onChange={(e) => setRoutingInput((prev) => ({ ...prev, stateCode: e.target.value }))}
                    >
                      {STATE_PROFILES.map((st) => (
                        <option key={st.code} value={st.code}>
                          {st.name} {st.dataStatus === 'stale' ? '(Stale)' : st.dataStatus === 'missing' ? '(Fallback)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sira-field">
                    <label htmlFor="sira-school-system">School System / Board</label>
                    <select
                      id="sira-school-system"
                      value={routingInput.schoolSystem}
                      onChange={(e) => setRoutingInput((prev) => ({ ...prev, schoolSystem: e.target.value }))}
                    >
                      {SCHOOL_SYSTEMS.map((sys) => (
                        <option key={sys.id} value={sys.id}>{sys.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sira-field">
                    <label htmlFor="sira-support-domain">Request / Accommodation Type</label>
                    <select
                      id="sira-support-domain"
                      value={routingInput.supportDomain}
                      onChange={(e) => setRoutingInput((prev) => ({ ...prev, supportDomain: e.target.value }))}
                    >
                      {SUPPORT_DOMAINS.map((dom) => (
                        <option key={dom.id} value={dom.id}>{dom.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sira-field">
                    <label htmlFor="sira-stage">Student Stage</label>
                    <select
                      id="sira-stage"
                      value={routingInput.studentStage}
                      onChange={(e) => setRoutingInput((prev) => ({ ...prev, studentStage: e.target.value }))}
                    >
                      {STUDENT_STAGES.map((st) => (
                        <option key={st.id} value={st.id}>{st.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sira-field">
                    <label htmlFor="sira-urgency">Urgency / Situation</label>
                    <select
                      id="sira-urgency"
                      value={routingInput.urgency}
                      onChange={(e) => setRoutingInput((prev) => ({ ...prev, urgency: e.target.value }))}
                    >
                      {URGENCY_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {routingPlan.ok ? (
                  <div style={{ marginTop: '1.1rem' }}>
                    {routingPlan.warnings.map((warning) => (
                      <div
                        key={warning}
                        className={`sira-banner ${routingPlan.isSafetyRisk || routingPlan.isUrgent ? 'sira-banner--urgent' : 'sira-banner--privacy'}`}
                        role="alert"
                      >
                        <p>{warning}</p>
                      </div>
                    ))}

                    <div className="sira-grid--2" style={{ marginTop: '0.85rem' }}>
                      <article className="sira-card sira-card--policy">
                        <h3 style={{ marginTop: 0 }}>Policy Guidance (National / Statutory)</h3>
                        <p>{routingPlan.statutoryPolicySummary}</p>
                        <p className="sira-muted" style={{ marginBottom: 0 }}>
                          <strong>Authority:</strong> {routingPlan.state.scpdLabel} · {routingPlan.state.scpcrLabel}
                        </p>
                      </article>

                      <article className="sira-card sira-card--local">
                        <h3 style={{ marginTop: 0 }}>Local Implementation Reality</h3>
                        <p>{routingPlan.localImplementationSummary}</p>
                        <p className="sira-muted" style={{ marginBottom: 0 }}>
                          <strong>First point of contact:</strong> {routingPlan.primaryContact}
                        </p>
                      </article>
                    </div>

                    <p className="sira-muted">
                      <strong>Fees:</strong> {routingPlan.feeNotice}
                      <br />
                      <strong>Timelines:</strong> {routingPlan.slaNotice}
                    </p>

                    <h3>Relevant Official Sources &amp; Disclosures</h3>
                    {routingPlan.relevantSources.map((src) => (
                      <SourceCard key={src.id} source={src} freshness={src.freshness} />
                    ))}
                  </div>
                ) : (
                  <ul className="sira-error-list" role="alert">
                    {routingPlan.errors.map((err) => <li key={err}>{err}</li>)}
                  </ul>
                )}
              </section>
            )}

            {activeTab === 'materials' && (
              <div id="sira-panel-materials" role="tabpanel" aria-labelledby="sira-tab-materials">
                <ChecklistMaterialsPanel
                  plan={routingPlan}
                  checklistState={checklistState}
                  onToggleItem={handleToggleChecklistItem}
                />
              </div>
            )}

            {activeTab === 'draft' && (
              <div id="sira-panel-draft" role="tabpanel" aria-labelledby="sira-tab-draft">
                <DraftAndFollowUpPanel
                  routingInput={routingInput}
                  followUps={followUps}
                  onAddFollowUp={(entry) => setFollowUps((prev) => [entry, ...prev])}
                  onDeleteFollowUp={(id) =>
                    setFollowUps((prev) => prev.filter((item) => item.id !== id))
                  }
                  onAnnounce={setAnnouncement}
                />
              </div>
            )}

            {activeTab === 'escalation' && (
              <div id="sira-panel-escalation" role="tabpanel" aria-labelledby="sira-tab-escalation">
                <EscalationPanel plan={routingPlan} />
              </div>
            )}

            {activeTab === 'sources' && (
              <div id="sira-panel-sources" role="tabpanel" aria-labelledby="sira-tab-sources">
                <SourcesDirectoryPanel sources={effectiveSources} />
              </div>
            )}

            {activeTab === 'report' && (
              <div id="sira-panel-report" role="tabpanel" aria-labelledby="sira-tab-report">
                <ReportGapPanel
                  sources={effectiveSources}
                  corrections={corrections}
                  onAddCorrection={(rep) => setCorrections((prev) => [rep, ...prev])}
                  onAnnounce={setAnnouncement}
                />
              </div>
            )}

            {activeTab === 'glossary' && (
              <div id="sira-panel-glossary" role="tabpanel" aria-labelledby="sira-tab-glossary">
                <GlossaryPanel />
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
