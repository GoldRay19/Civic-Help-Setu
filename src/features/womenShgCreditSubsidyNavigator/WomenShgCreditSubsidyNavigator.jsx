/**
 * @file WomenShgCreditSubsidyNavigator.jsx
 * @description Main responsive, WCAG-accessible workspace for the Women Self-Help
 * Group Credit Linkage and Subsidy Navigator (#7296).
 *
 * Independent informational platform — never implies government affiliation,
 * guarantees credit/subsidies, claims live status, or submits applications.
 */

import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import { BASELINE_RECORDS, NAVIGATOR_META } from './catalog.js';
import { enrichRecords } from './engine.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import { getCopy } from './translations.js';
import {
  ChecklistPanel,
  GrievanceDraftPanel,
  OfficialSourcesPanel,
  SchemesAndLendersPanel,
  WorkflowRouterPanel,
} from './CitizenPanels.jsx';
import AdminMaintenancePanel from './AdminMaintenancePanel.jsx';
import './workspace.css';

const TAB_KEYS = ['router', 'schemes', 'checklist', 'grievance', 'sources'];

export default function WomenShgCreditSubsidyNavigator({
  initialLoading = false,
  initialError = '',
} = {}) {
  const [initialLoaded] = useState(() => loadNavigatorState());
  const [lang, setLang] = useState('en');
  const [mode, setMode] = useState('citizen');
  const [activeTab, setActiveTab] = useState('router');

  const [stateCode, setStateCode] = useState('MH');
  const [areaType, setAreaType] = useState('rural');
  const [stage, setStage] = useState('formation');
  const [lenderId, setLenderId] = useState('scb');

  const [checklistDoneIds, setChecklistDoneIds] = useState(
    initialLoaded.state.checklistDoneIds
  );
  const [followUpNotes, setFollowUpNotes] = useState(
    initialLoaded.state.followUpNotes
  );
  const [rawRecords, setRawRecords] = useState(
    initialLoaded.state.customRecords || [...BASELINE_RECORDS]
  );
  const [auditLog, setAuditLog] = useState(initialLoaded.state.adminAuditLog);
  const [storageWarning, setStorageWarning] = useState(initialLoaded.warning);

  const tabRefs = useRef([]);
  const copy = getCopy(lang);

  const enrichedRecords = useMemo(
    () => enrichRecords(rawRecords, NAVIGATOR_META.asOfDate),
    [rawRecords]
  );

  const persist = (overrides = {}) => {
    const next = {
      checklistDoneIds,
      followUpNotes,
      customRecords: rawRecords === BASELINE_RECORDS ? null : rawRecords,
      adminAuditLog: auditLog,
      ...overrides,
    };
    const res = saveNavigatorState(next);
    if (res.fallback) {
      setStorageWarning(
        'Browser storage is unavailable; changes stay in memory for this session only.'
      );
    }
  };

  const handleToggleChecklistItem = (id) => {
    const nextIds = checklistDoneIds.includes(id)
      ? checklistDoneIds.filter((item) => item !== id)
      : [...checklistDoneIds, id];
    setChecklistDoneIds(nextIds);
    persist({ checklistDoneIds: nextIds });
  };

  const handleNotesChange = (val) => {
    setFollowUpNotes(val);
    persist({ followUpNotes: val });
  };

  const handleClearChecklist = () => {
    setChecklistDoneIds([]);
    setFollowUpNotes('');
    persist({ checklistDoneIds: [], followUpNotes: '' });
  };

  const handleSaveAdminRecords = (nextRecords, nextLog) => {
    setRawRecords(nextRecords);
    setAuditLog(nextLog);
    persist({ customRecords: nextRecords, adminAuditLog: nextLog });
  };

  const handleResetBaseline = () => {
    clearNavigatorState();
    setRawRecords([...BASELINE_RECORDS]);
    setAuditLog([]);
    setChecklistDoneIds([]);
    setFollowUpNotes('');
    setStorageWarning('');
  };

  const handleTabKeyDown = (event, index) => {
    let targetIndex = -1;
    if (event.key === 'ArrowRight') targetIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft')
      targetIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') targetIndex = 0;
    else if (event.key === 'End') targetIndex = TAB_KEYS.length - 1;

    if (targetIndex >= 0) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[targetIndex]);
      tabRefs.current[targetIndex]?.focus();
    }
  };

  return (
    <div className="shg-nav">
      <a href="#shg-main-content" className="shg-skip-link">
        {copy.skipLink}
      </a>

      <StandardPageHeader
        align="left"
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="warning"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'SHG Credit & Subsidy Navigator' },
        ]}
        title={copy.title}
        subtitle={copy.subtitle}
      />

      <div className="shg-banner shg-banner--warning" role="note">
        <h2>{copy.safeguardBannerTitle}</h2>
        <p>{copy.safeguardBannerText}</p>
      </div>

      <div className="shg-banner shg-banner--info" role="note">
        <p>
          {copy.noLiveStatusNote}{' '}
          <small>
            (Catalog baseline reviewed: {NAVIGATOR_META.sourceReviewDate} · Rule version:{' '}
            {NAVIGATOR_META.ruleVersion})
          </small>
        </p>
      </div>

      {storageWarning && (
        <div className="shg-banner shg-banner--warning" role="status">
          <p>{storageWarning}</p>
        </div>
      )}

      <div className="shg-toolbar shg-no-print">
        <div className="shg-mode-group" role="group" aria-label="Workspace mode">
          <button
            type="button"
            className={`shg-btn${mode === 'citizen' ? ' shg-btn--primary' : ''}`}
            aria-pressed={mode === 'citizen'}
            onClick={() => setMode('citizen')}
          >
            {copy.modeCitizen}
          </button>
          <button
            type="button"
            className={`shg-btn${mode === 'admin' ? ' shg-btn--primary' : ''}`}
            aria-pressed={mode === 'admin'}
            onClick={() => setMode('admin')}
          >
            {copy.modeAdmin}
          </button>
        </div>

        <div className="shg-action-group">
          <label htmlFor="shg-lang-select" className="shg-sr-only">
            {copy.langLabel}
          </label>
          <select
            id="shg-lang-select"
            className="shg-btn"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            aria-label={copy.langLabel}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
          <button
            type="button"
            className="shg-btn"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            {copy.printGuide}
          </button>
        </div>
      </div>

      <main id="shg-main-content" tabIndex={-1}>
        {initialLoading ? (
          <LoadingState
            title={copy.loadingTitle}
            message={copy.loadingMessage}
          />
        ) : initialError ? (
          <ErrorState
            title={copy.errorTitle}
            message={initialError}
          />
        ) : mode === 'admin' ? (
          <AdminMaintenancePanel
            records={enrichedRecords}
            rawRecords={rawRecords}
            auditLog={auditLog}
            onSaveRecords={handleSaveAdminRecords}
            onResetBaseline={handleResetBaseline}
            asOfDate={NAVIGATOR_META.asOfDate}
            copy={copy}
          />
        ) : (
          <>
            <div
              className="shg-tablist"
              role="tablist"
              aria-label="SHG navigator sections"
            >
              {TAB_KEYS.map((key, idx) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`shg-tab-${key}`}
                  type="button"
                  role="tab"
                  className="shg-tab"
                  aria-selected={activeTab === key}
                  aria-controls={`shg-panel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {copy.tabs[key]}
                </button>
              ))}
            </div>

            <div
              id={`shg-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`shg-tab-${activeTab}`}
            >
              {activeTab === 'router' && (
                <WorkflowRouterPanel
                  records={enrichedRecords}
                  stateCode={stateCode}
                  setStateCode={setStateCode}
                  areaType={areaType}
                  setAreaType={setAreaType}
                  stage={stage}
                  setStage={setStage}
                  lenderId={lenderId}
                  setLenderId={setLenderId}
                  asOfDate={NAVIGATOR_META.asOfDate}
                />
              )}
              {activeTab === 'schemes' && (
                <SchemesAndLendersPanel records={enrichedRecords} />
              )}
              {activeTab === 'checklist' && (
                <ChecklistPanel
                  doneIds={checklistDoneIds}
                  onToggleItem={handleToggleChecklistItem}
                  notes={followUpNotes}
                  onNotesChange={handleNotesChange}
                  onClearChecklist={handleClearChecklist}
                />
              )}
              {activeTab === 'grievance' && (
                <GrievanceDraftPanel
                  stateCode={stateCode}
                  areaType={areaType}
                />
              )}
              {activeTab === 'sources' && (
                <OfficialSourcesPanel records={enrichedRecords} copy={copy} />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
