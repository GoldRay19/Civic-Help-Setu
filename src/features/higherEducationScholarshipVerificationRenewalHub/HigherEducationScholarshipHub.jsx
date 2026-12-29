/**
 * @file HigherEducationScholarshipHub.jsx
 * @description Main accessible, responsive workspace for Issue #7302:
 * Higher Education Scholarship Institute Verification and Renewal Hub.
 *
 * Reuses StandardPageHeader and AsyncStatePanel (LoadingState, EmptyState, ErrorState).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import AdminPanel from './AdminPanel.jsx';
import {
  HUB_META,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  SCHEMES,
  WORKFLOW_TRACKS,
} from './catalog.js';
import {
  ContactsLadderPanel,
  DraftAndLogPanel,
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
import { loadHubState, saveHubState } from './storage.js';
import { TRANSLATIONS } from './translations.js';
import './workspace.css';

const DEFAULT_FORM = Object.freeze({
  track: 'institute_verification',
  schemeId: 'nsp_central_sector',
  jurisdiction: 'NATIONAL',
  applicationType: 'fresh',
  courseMode: 'regular',
  instituteType: 'government',
  attendanceBand: 'meets_or_above',
  pendingDays: '',
  statusDate: '',
});

const TAB_ORDER = ['workflow', 'draft', 'contacts', 'sources', 'report', 'glossary'];

export default function HigherEducationScholarshipHub() {
  const [lang, setLang] = useState('en');
  const [mode, setMode] = useState('citizen');
  const [activeTab, setActiveTab] = useState('workflow');
  const [viewState, setViewState] = useState('normal');
  const [retryCount, setRetryCount] = useState(0);
  const [announcement, setAnnouncement] = useState('');

  const [formInput, setFormInput] = useState({ ...DEFAULT_FORM });
  const [committedInput, setCommittedInput] = useState({ ...DEFAULT_FORM });
  const [validationErrors, setValidationErrors] = useState({});

  const [persisted, setPersisted] = useState(() => loadHubState());
  const tabRefs = useRef([]);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  useEffect(() => {
    saveHubState(persisted);
  }, [persisted]);

  const effectiveSources = useMemo(
    () => applyAdminOverrides(OFFICIAL_SOURCES, persisted.adminOverrides),
    [persisted.adminOverrides],
  );

  const auditSummary = useMemo(
    () => buildAuditSummary(effectiveSources, HUB_META.referenceDate),
    [effectiveSources],
  );

  const planResult = useMemo(
    () => buildNavigationPlan(committedInput, effectiveSources, HUB_META.referenceDate),
    [committedInput, effectiveSources],
  );

  const updateField = (key, value) => {
    setFormInput((prev) => ({ ...prev, [key]: value }));
  };

  const handleBuildPlan = (e) => {
    e.preventDefault();
    const check = buildNavigationPlan(formInput, effectiveSources, HUB_META.referenceDate);
    if (!check.valid) {
      setValidationErrors(check.errors);
      setAnnouncement('Validation failed. Review the highlighted form fields.');
      return;
    }
    setValidationErrors({});
    setCommittedInput(formInput);
    setViewState('normal');
    setAnnouncement(`Updated plan for ${check.plan.track.label} in ${check.plan.jurisdiction.label}.`);
  };

  const handleResetForm = () => {
    setFormInput({ ...DEFAULT_FORM });
    setCommittedInput({ ...DEFAULT_FORM });
    setValidationErrors({});
    setViewState('normal');
    setAnnouncement('Form reset to default pathway.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_ORDER.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_ORDER.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_ORDER[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleToggleCheck = (id) => {
    setPersisted((prev) => ({
      ...prev,
      checkedIds: { ...prev.checkedIds, [id]: !prev.checkedIds[id] },
    }));
  };

  const handleAddLog = (entry) => {
    setPersisted((prev) => ({
      ...prev,
      followUpLogs: [entry, ...prev.followUpLogs],
    }));
    setAnnouncement('Follow-up entry saved locally.');
  };

  const handleDeleteLog = (id) => {
    setPersisted((prev) => ({
      ...prev,
      followUpLogs: prev.followUpLogs.filter((item) => item.id !== id),
    }));
    setAnnouncement('Follow-up entry removed.');
  };

  const handleSubmitGapReport = (report) => {
    const queued = createQueuedGapReport(report);
    if (!queued.valid || !queued.item) return;
    setPersisted((prev) => ({
      ...prev,
      gapReports: [queued.item, ...prev.gapReports],
      auditLog: [
        {
          id: `aud-${Date.now().toString(36)}`,
          at: new Date().toISOString(),
          action: 'gap_report_queued',
          target: queued.item.sourceId,
          detail: queued.item.category,
        },
        ...prev.auditLog,
      ],
    }));
    setAnnouncement('Gap report queued for local administrator review.');
  };

  const handleSaveOverride = (override) => {
    setPersisted((prev) => ({
      ...prev,
      adminOverrides: { ...prev.adminOverrides, [override.sourceId]: override },
      auditLog: [
        {
          id: `aud-${Date.now().toString(36)}`,
          at: new Date().toISOString(),
          action: 'override_saved',
          target: override.sourceId,
          detail: `status=${override.dataStatus}; verified=${override.lastVerifiedDate || 'none'}`,
        },
        ...prev.auditLog,
      ],
    }));
    setAnnouncement(`Saved local override for ${override.sourceId}.`);
  };

  const handleRevertOverride = (sourceId) => {
    setPersisted((prev) => {
      const nextOverrides = { ...prev.adminOverrides };
      delete nextOverrides[sourceId];
      return {
        ...prev,
        adminOverrides: nextOverrides,
        auditLog: [
          {
            id: `aud-${Date.now().toString(36)}`,
            at: new Date().toISOString(),
            action: 'override_reverted',
            target: sourceId,
            detail: 'Restored bundled catalog metadata',
          },
          ...prev.auditLog,
        ],
      };
    });
    setAnnouncement(`Reverted local override for ${sourceId}.`);
  };

  const handleResetAllOverrides = () => {
    setPersisted((prev) => ({
      ...prev,
      adminOverrides: {},
      auditLog: [
        {
          id: `aud-${Date.now().toString(36)}`,
          at: new Date().toISOString(),
          action: 'overrides_reset_all',
          target: 'all',
          detail: 'Cleared all local browser overrides',
        },
        ...prev.auditLog,
      ],
    }));
    setAnnouncement('Cleared all local overrides.');
  };

  const handleUpdateReportStatus = (id, status) => {
    setPersisted((prev) => ({
      ...prev,
      gapReports: prev.gapReports.map((rep) => (rep.id === id ? { ...rep, status } : rep)),
      auditLog: [
        {
          id: `aud-${Date.now().toString(36)}`,
          at: new Date().toISOString(),
          action: `gap_report_${status}`,
          target: id,
          detail: `Updated report status to ${status}`,
        },
        ...prev.auditLog,
      ],
    }));
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <div className="hesh-hub">
      <a href="#hesh-main-content" className="hesh-skip-link">
        {t.skipLink}
      </a>

      <div className="hesh-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <StandardPageHeader
        eyebrow={t.eyebrow}
        badgeText={`Rule v${HUB_META.ruleVersion} · Ref ${HUB_META.referenceDate}`}
        badgeType="accent"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Scholarship Verification & Renewal Hub' },
        ]}
        title={t.title}
        subtitle={t.subtitle}
      >
        <div className="hesh-toolbar">
          <button
            type="button"
            className={`hesh-btn hesh-btn--sm ${mode === 'citizen' ? 'hesh-btn--active' : ''}`}
            onClick={() => setMode('citizen')}
            aria-pressed={mode === 'citizen'}
          >
            {t.modeCitizen}
          </button>
          <button
            type="button"
            className={`hesh-btn hesh-btn--sm ${mode === 'admin' ? 'hesh-btn--active' : ''}`}
            onClick={() => setMode('admin')}
            aria-pressed={mode === 'admin'}
          >
            {t.modeAdmin}
            {persisted.gapReports.filter((r) => r.status === 'pending_review').length > 0 && (
              <span> ({persisted.gapReports.filter((r) => r.status === 'pending_review').length})</span>
            )}
          </button>
          <button
            type="button"
            className="hesh-btn hesh-btn--sm"
            onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
            aria-label={`${t.languageLabel}: toggle English or Hindi`}
          >
            {lang === 'en' ? 'हिन्दी' : 'English'}
          </button>
        </div>
      </StandardPageHeader>

      <div className="hesh-banner hesh-banner--safeguard" role="note">
        <strong>{t.safeguardTitle}</strong>
        <p>{HUB_META.disclaimer}</p>
        <p>{HUB_META.privacyNotice}</p>
      </div>

      <main id="hesh-main-content">
        {mode === 'admin' ? (
          <AdminPanel
            auditSummary={auditSummary}
            gapReports={persisted.gapReports}
            auditLog={persisted.auditLog}
            referenceDate={HUB_META.referenceDate}
            onSaveOverride={handleSaveOverride}
            onRevertOverride={handleRevertOverride}
            onResetAllOverrides={handleResetAllOverrides}
            onUpdateReportStatus={handleUpdateReportStatus}
          />
        ) : (
          <>
            <section className="hesh-card" aria-labelledby="hesh-form-heading">
              <div className="hesh-source-card__top">
                <h2 id="hesh-form-heading">{t.form.heading}</h2>
                <div className="hesh-toolbar hesh-no-print" role="group" aria-label={t.states.previewLabel}>
                  <button
                    type="button"
                    className={`hesh-btn hesh-btn--sm ${viewState === 'normal' ? 'hesh-btn--active' : ''}`}
                    onClick={() => setViewState('normal')}
                  >
                    {t.states.normal}
                  </button>
                  <button
                    type="button"
                    className={`hesh-btn hesh-btn--sm ${viewState === 'loading' ? 'hesh-btn--active' : ''}`}
                    onClick={() => setViewState('loading')}
                  >
                    {t.states.loading}
                  </button>
                  <button
                    type="button"
                    className={`hesh-btn hesh-btn--sm ${viewState === 'error' ? 'hesh-btn--active' : ''}`}
                    onClick={() => setViewState('error')}
                  >
                    {t.states.error}
                  </button>
                </div>
              </div>

              {Object.keys(validationErrors).length > 0 && (
                <div className="hesh-banner hesh-banner--error" role="alert">
                  <strong>Please fix the following input issues:</strong>
                  <ul>
                    {Object.entries(validationErrors).map(([key, msg]) => (
                      <li key={key}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              <form onSubmit={handleBuildPlan} noValidate>
                <div className="hesh-form-grid">
                  <div className="hesh-field">
                    <label htmlFor="hesh-track">{t.form.track}</label>
                    <select id="hesh-track" value={formInput.track} onChange={(e) => updateField('track', e.target.value)}>
                      {WORKFLOW_TRACKS.map((tr) => (
                        <option key={tr.id} value={tr.id}>{tr.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="hesh-field">
                    <label htmlFor="hesh-scheme">{t.form.scheme}</label>
                    <select id="hesh-scheme" value={formInput.schemeId} onChange={(e) => updateField('schemeId', e.target.value)}>
                      {SCHEMES.map((sc) => (
                        <option key={sc.id} value={sc.id}>{sc.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="hesh-field">
                    <label htmlFor="hesh-jurisdiction">{t.form.jurisdiction}</label>
                    <select id="hesh-jurisdiction" value={formInput.jurisdiction} onChange={(e) => updateField('jurisdiction', e.target.value)}>
                      {JURISDICTIONS.map((jur) => (
                        <option key={jur.id} value={jur.id}>{jur.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="hesh-field">
                    <label htmlFor="hesh-app-type">{t.form.applicationType}</label>
                    <select id="hesh-app-type" value={formInput.applicationType} onChange={(e) => updateField('applicationType', e.target.value)}>
                      <option value="fresh">Fresh application</option>
                      <option value="renewal">Renewal application</option>
                      <option value="unsure">Not sure</option>
                    </select>
                  </div>

                  <div className="hesh-field">
                    <label htmlFor="hesh-course-mode">{t.form.courseMode}</label>
                    <select id="hesh-course-mode" value={formInput.courseMode} onChange={(e) => updateField('courseMode', e.target.value)}>
                      <option value="regular">Regular full-time degree</option>
                      <option value="diploma">Diploma</option>
                      <option value="integrated">Integrated course (e.g., 5-year)</option>
                      <option value="lateral_entry">Lateral entry (2nd year)</option>
                      <option value="odl_online">ODL / Online mode</option>
                      <option value="unsure">Not sure</option>
                    </select>
                  </div>

                  <div className="hesh-field">
                    <label htmlFor="hesh-inst-type">{t.form.instituteType}</label>
                    <select id="hesh-inst-type" value={formInput.instituteType} onChange={(e) => updateField('instituteType', e.target.value)}>
                      <option value="government">Government institution</option>
                      <option value="government_aided">Government-aided institution</option>
                      <option value="private_recognized">Private recognized institution</option>
                      <option value="central_university_ini">Central University / INI</option>
                      <option value="unsure">Not sure</option>
                    </select>
                  </div>

                  <div className="hesh-field">
                    <label htmlFor="hesh-attendance">{t.form.attendanceBand}</label>
                    <select id="hesh-attendance" value={formInput.attendanceBand} onChange={(e) => updateField('attendanceBand', e.target.value)}>
                      <option value="meets_or_above">Meets scheme requirement / no notice</option>
                      <option value="borderline_or_low">Shortfall / borderline warning</option>
                      <option value="medical_leave">Documented medical / official leave</option>
                      <option value="unsure">Not sure</option>
                    </select>
                  </div>

                  <div className="hesh-field">
                    <label htmlFor="hesh-pending-days">{t.form.pendingDays}</label>
                    <input
                      id="hesh-pending-days"
                      type="number"
                      min="0"
                      max="1095"
                      value={formInput.pendingDays}
                      onChange={(e) => updateField('pendingDays', e.target.value)}
                      placeholder="e.g., 18"
                    />
                    {validationErrors.pendingDays && (
                      <span className="hesh-field-error" role="alert">{validationErrors.pendingDays}</span>
                    )}
                  </div>

                  <div className="hesh-field">
                    <label htmlFor="hesh-status-date">{t.form.statusDate}</label>
                    <input
                      id="hesh-status-date"
                      type="text"
                      value={formInput.statusDate}
                      onChange={(e) => updateField('statusDate', e.target.value)}
                      placeholder="YYYY-MM-DD"
                    />
                    {validationErrors.statusDate && (
                      <span className="hesh-field-error" role="alert">{validationErrors.statusDate}</span>
                    )}
                  </div>
                </div>

                <div className="hesh-form-actions">
                  <button type="submit" className="hesh-btn hesh-btn--primary">{t.form.buildPlan}</button>
                  <button type="button" className="hesh-btn" onClick={handleResetForm}>{t.form.reset}</button>
                </div>
              </form>
            </section>

            {viewState === 'loading' && (
              <LoadingState
                title="Preparing pathway guidance"
                message="Evaluating official source freshness, scheme branching, and jurisdiction rules locally..."
              />
            )}

            {viewState === 'error' && (
              <ErrorState
                title="Simulated portal guidance outage"
                errorCode="DEMO-OFFLINE-503"
                message="This simulates a temporary failure state. Civic Help Setu has no live connection to NSP, PFMS, or State portals; retry to return to your offline pathway guidance."
                retryCount={retryCount}
                onRetry={() => {
                  setRetryCount((c) => c + 1);
                  setViewState('normal');
                  setAnnouncement('Returned to local offline pathway guidance.');
                }}
                retryLabel="Return to Offline Plan"
              />
            )}

            {viewState === 'normal' && planResult.plan && (
              <>
                <div className="hesh-tabs hesh-no-print" role="tablist" aria-label="Scholarship hub sections">
                  {TAB_ORDER.map((tabId, idx) => (
                    <button
                      key={tabId}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`hesh-tab-${tabId}`}
                      type="button"
                      role="tab"
                      className="hesh-tab"
                      aria-selected={activeTab === tabId}
                      aria-controls={`hesh-panel-${tabId}`}
                      tabIndex={activeTab === tabId ? 0 : -1}
                      onClick={() => setActiveTab(tabId)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    >
                      {t.tabs[tabId]}
                    </button>
                  ))}
                </div>

                <div
                  id={`hesh-panel-${activeTab}`}
                  role="tabpanel"
                  aria-labelledby={`hesh-tab-${activeTab}`}
                >
                  {activeTab === 'workflow' && (
                    <WorkflowChecklistPanel
                      plan={planResult.plan}
                      checkedIds={persisted.checkedIds}
                      onToggleCheck={handleToggleCheck}
                      onPrint={handlePrint}
                    />
                  )}
                  {activeTab === 'draft' && (
                    <DraftAndLogPanel
                      plan={planResult.plan}
                      checkedIds={persisted.checkedIds}
                      draftNote={persisted.draftNote}
                      onDraftNoteChange={(val) => setPersisted((prev) => ({ ...prev, draftNote: val }))}
                      followUpLogs={persisted.followUpLogs}
                      onAddLog={handleAddLog}
                      onDeleteLog={handleDeleteLog}
                    />
                  )}
                  {activeTab === 'contacts' && (
                    <ContactsLadderPanel plan={planResult.plan} />
                  )}
                  {activeTab === 'sources' && (
                    <SourceDirectoryPanel evaluatedSources={auditSummary.evaluated} />
                  )}
                  {activeTab === 'report' && (
                    <GapReportPanel
                      evaluatedSources={auditSummary.evaluated}
                      onSubmitReport={handleSubmitGapReport}
                    />
                  )}
                  {activeTab === 'glossary' && <GlossaryPanel />}
                </div>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
