/**
 * @file OfficialNoticeTranslationVerification.jsx
 * @description Main accessible, responsive workflow page for Issue #7337:
 * Official Notice Translation and Plain-Language Verification Workflow.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_REFERENCE_DATE, GOVERNANCE_TIER_LABELS, GOVERNANCE_TIERS, NOTICE_CATEGORIES } from './schema.js';
import { JURISDICTIONS, OFFICIAL_SOURCES, SAMPLE_NOTICES } from './catalog.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import {
  buildCsvExport,
  buildRedactedTextExport,
  buildSourceMap,
  buildVersionEntry,
  computeWorkflowMetrics,
  resolveJurisdictionRoute,
  validateEditorialDraft,
} from './engine.js';
import { clearWorkflowState, loadWorkflowState, saveWorkflowState } from './storage.js';
import {
  BilingualReviewPanel,
  ChecklistsAndFollowUpPanel,
  GlossaryPanel,
  OfficialSourcesPanel,
  PlainLanguageClausesPanel,
  RouteAndPrecedencePanel,
  VersionHistoryPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'clauses',
  'review',
  'history',
  'checklist',
  'sources',
  'glossary',
];

function createInitialDraft(referenceDate) {
  return {
    noticeRefMasked: '',
    sourceUrl: 'https://egazette.gov.in/',
    lastVerifiedDate: referenceDate,
    targetStatus: 'needs_legal_check',
    plainEn: '',
    plainHi: '',
    changeNote: '',
    precedenceAcknowledged: false,
    legalMeaningCheck: {
      negationPreserved: false,
      modalsPreserved: false,
      numbersAndDatesExact: false,
      exceptionsRetained: false,
      authorityMatched: false,
    },
  };
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function OfficialNoticeTranslationVerification({
  initialTab = 'route',
  initialLanguage = 'en',
  initialStateCode = 'IN',
  initialTier = 'central',
  initialViewState = 'ready',
  simulateOffline = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [lang, setLang] = useState(initialLanguage);
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'route',
  );
  const [stateCode, setStateCode] = useState(initialStateCode);
  const [tier, setTier] = useState(initialTier);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedNoticeId, setSelectedNoticeId] = useState(SAMPLE_NOTICES[0].id);
  const [viewState, setViewState] = useState(initialViewState);
  const [sourceFilter, setSourceFilter] = useState('all');
  const [isOffline, setIsOffline] = useState(
    simulateOffline || (typeof navigator !== 'undefined' && navigator.onLine === false),
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const [persistedState, setPersistedState] = useState(() => loadWorkflowState());
  const [consentGiven, setConsentGiven] = useState(() => loadWorkflowState().consentGiven);
  const [draftForm, setDraftForm] = useState(() => createInitialDraft(referenceDate));
  const [draftErrors, setDraftErrors] = useState({});
  const [draftWarnings, setDraftWarnings] = useState([]);
  const [feedbackMessage, setFeedbackMessage] = useState(null);

  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const copy = useMemo(() => getCopy(lang), [lang]);
  const sourcesById = useMemo(() => buildSourceMap(OFFICIAL_SOURCES), []);

  const filteredNotices = useMemo(() => {
    if (categoryFilter === 'all') return SAMPLE_NOTICES;
    return SAMPLE_NOTICES.filter((n) => n.category === categoryFilter);
  }, [categoryFilter]);

  const activeNotice = useMemo(
    () =>
      filteredNotices.find((n) => n.id === selectedNoticeId) ||
      filteredNotices[0] ||
      SAMPLE_NOTICES[0],
    [filteredNotices, selectedNoticeId],
  );

  const route = useMemo(
    () =>
      resolveJurisdictionRoute({
        stateCode,
        tier,
        referenceDate,
        sources: OFFICIAL_SOURCES,
      }),
    [stateCode, tier, referenceDate],
  );

  const metrics = useMemo(
    () =>
      computeWorkflowMetrics({
        notices: SAMPLE_NOTICES,
        sources: OFFICIAL_SOURCES,
        referenceDate,
      }),
    [referenceDate],
  );

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TAB_KEYS[nextIndex];
      setActiveTab(nextTab);
      setLiveAnnouncement(copy.tabs[nextTab]);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleDraftChange(field, value) {
    setDraftForm((prev) => ({ ...prev, [field]: value }));
    setDraftErrors((prev) => {
      if (!prev[field]) return prev;
      const copyErrors = { ...prev };
      delete copyErrors[field];
      return copyErrors;
    });
  }

  function handleSaveDraft(event) {
    event.preventDefault();
    const validation = validateEditorialDraft(draftForm, referenceDate);
    setDraftErrors(validation.fieldErrors);
    setDraftWarnings(validation.warnings);

    if (!validation.valid) {
      setFeedbackMessage({
        type: 'error',
        text: 'Validation failed. Fix the highlighted fields before saving.',
      });
      setLiveAnnouncement('Validation failed. Review form errors.');
      return;
    }

    if (!consentGiven) {
      setFeedbackMessage({
        type: 'error',
        text: 'Check the local storage consent box before saving a draft.',
      });
      setLiveAnnouncement('Consent required to save draft locally.');
      return;
    }

    const newDraft = {
      id: `draft-${Date.now()}`,
      noticeRefMasked: validation.sanitizedDraft.noticeRefMasked,
      stateCode,
      tier,
      reviewStatus: draftForm.targetStatus,
      sourceUrl: validation.sanitizedDraft.sourceUrl,
      lastVerifiedDate: validation.sanitizedDraft.lastVerifiedDate,
      plainEn: validation.sanitizedDraft.plainEn,
      plainHi: validation.sanitizedDraft.plainHi,
      changeNote: validation.sanitizedDraft.changeNote,
      precedenceAcknowledged: Boolean(draftForm.precedenceAcknowledged),
      savedAt: new Date().toISOString(),
    };

    const newVersion = buildVersionEntry({
      existingHistory: [
        ...(activeNotice.versionHistory || []),
        ...(persistedState.customVersions || []),
      ],
      role: 'Local Editorial Draft',
      status: draftForm.targetStatus,
      sourceVersion: validation.sanitizedDraft.lastVerifiedDate,
      summary: `${validation.sanitizedDraft.noticeRefMasked}: ${validation.sanitizedDraft.changeNote}`,
      date: referenceDate,
    });

    const nextState = {
      ...persistedState,
      consentGiven: true,
      drafts: [newDraft, ...(persistedState.drafts || [])].slice(0, 50),
      customVersions: [...(persistedState.customVersions || []), newVersion],
    };

    const result = saveWorkflowState(nextState);
    setPersistedState(result.state);
    setFeedbackMessage({
      type: 'success',
      text:
        validation.redactedCount > 0
          ? `Draft saved (${result.mode}) with ${validation.redactedCount} sensitive pattern(s) automatically redacted.`
          : `Draft validated and saved locally (${result.mode}).`,
    });
    setLiveAnnouncement('Editorial draft saved locally.');
  }

  function handleClearData() {
    clearWorkflowState();
    setConsentGiven(false);
    setPersistedState({
      schemaVersion: '1.0.0',
      consentGiven: false,
      drafts: [],
      checkedDocs: [],
      customVersions: [],
      savedAt: null,
    });
    setDraftForm(createInitialDraft(referenceDate));
    setDraftErrors({});
    setDraftWarnings([]);
    setFeedbackMessage({
      type: 'success',
      text: 'All local drafts, checklist ticks, and consent cleared.',
    });
    setLiveAnnouncement('Local data cleared and consent withdrawn.');
  }

  function handleToggleChecklist(itemId) {
    const exists = persistedState.checkedDocs.includes(itemId);
    const checkedDocs = exists
      ? persistedState.checkedDocs.filter((id) => id !== itemId)
      : [...persistedState.checkedDocs, itemId];
    const nextState = { ...persistedState, checkedDocs, consentGiven };
    setPersistedState(nextState);
    if (consentGiven) {
      saveWorkflowState(nextState);
    }
  }

  function handleResetFilters() {
    setStateCode('IN');
    setTier('central');
    setCategoryFilter('all');
    setSourceFilter('all');
    setSelectedNoticeId(SAMPLE_NOTICES[0].id);
    setViewState('ready');
  }

  return (
    <div className="ontv-workspace">
      <a className="ontv-skip-link" href="#ontv-main-panel">
        Skip to workflow panel
      </a>
      <div className="ontv-sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      <div className="ontv-container">
        <header className="ontv-header">
          <div className="ontv-eyebrow-row">
            <span className="ontv-eyebrow">{copy.eyebrow}</span>
            <div className="ontv-toolbar">
              <span className="ontv-badge">{copy.independentBadge}</span>
              <span className="ontv-badge">
                {copy.referenceDateLabel}: {referenceDate}
              </span>
              <label htmlFor="ontv-lang-select" className="ontv-sr-only">
                {copy.languageLabel}
              </label>
              <select
                id="ontv-lang-select"
                aria-label={copy.languageLabel}
                value={lang}
                onChange={(e) => setLang(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <h1>{copy.title}</h1>
          <p className="ontv-subtitle">{copy.subtitle}</p>
        </header>

        {isOffline && (
          <div className="ontv-alert ontv-alert--danger" role="alert">
            <strong>[OFFLINE] {copy.offlineTitle}</strong>
            <span>{copy.offlineBody}</span>
          </div>
        )}

        <div className="ontv-alerts-grid">
          <div className="ontv-alert ontv-alert--precedence" role="alert">
            <strong>{copy.precedenceTitle}</strong>
            <span>{copy.precedenceBody}</span>
          </div>
          <div className="ontv-alert ontv-alert--info">
            <strong>{copy.staticSnapshotBannerTitle}</strong>
            <span>{copy.staticSnapshotBannerBody}</span>
          </div>
        </div>

        <section className="ontv-metrics" aria-label="Workflow verification metrics">
          <div className="ontv-metric-card">
            <div className="ontv-metric-value">{metrics.linkedClaims}</div>
            <div className="ontv-metric-label">{copy.metrics.linkedClaims}</div>
          </div>
          <div className="ontv-metric-card">
            <div className="ontv-metric-value">{metrics.flaggedSources}</div>
            <div className="ontv-metric-label">{copy.metrics.flaggedSources}</div>
          </div>
          <div className="ontv-metric-card">
            <div className="ontv-metric-value">{metrics.bilingualReady}</div>
            <div className="ontv-metric-label">{copy.metrics.bilingualReady}</div>
          </div>
          <div className="ontv-metric-card">
            <div className="ontv-metric-value">
              {metrics.versionsLogged + persistedState.customVersions.length}
            </div>
            <div className="ontv-metric-label">{copy.metrics.versionsLogged}</div>
          </div>
        </section>

        <section className="ontv-controls" aria-label="Jurisdiction and workflow controls">
          <div className="ontv-field">
            <label htmlFor="ontv-state-select">{copy.controls.state}</label>
            <select
              id="ontv-state-select"
              value={stateCode}
              onChange={(e) => {
                const nextState = e.target.value;
                setStateCode(nextState);
                if (nextState === 'IN' && tier === 'state') {
                  setTier('central');
                } else if (nextState !== 'IN' && tier === 'central') {
                  setTier('state');
                }
              }}
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.code} value={j.code}>
                  {j.label[lang]}
                </option>
              ))}
            </select>
          </div>

          <div className="ontv-field">
            <label htmlFor="ontv-tier-select">{copy.controls.tier}</label>
            <select
              id="ontv-tier-select"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
            >
              {GOVERNANCE_TIERS.map((t) => (
                <option key={t} value={t}>
                  {GOVERNANCE_TIER_LABELS[t][lang]}
                </option>
              ))}
            </select>
          </div>

          <div className="ontv-field">
            <label htmlFor="ontv-category-select">{copy.controls.category}</label>
            <select
              id="ontv-category-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All categories</option>
              {NOTICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="ontv-field">
            <label htmlFor="ontv-notice-select">{copy.controls.notice}</label>
            <select
              id="ontv-notice-select"
              value={activeNotice.id}
              onChange={(e) => setSelectedNoticeId(e.target.value)}
            >
              {filteredNotices.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.code} — {n.title[lang]}
                </option>
              ))}
            </select>
          </div>

          <div className="ontv-field">
            <label htmlFor="ontv-view-state">{copy.controls.viewState}</label>
            <select
              id="ontv-view-state"
              value={viewState}
              onChange={(e) => setViewState(e.target.value)}
            >
              <option value="ready">{copy.controls.ready}</option>
              <option value="loading">{copy.controls.loading}</option>
              <option value="empty">{copy.controls.empty}</option>
              <option value="error">{copy.controls.error}</option>
            </select>
          </div>
        </section>

        {viewState === 'loading' && (
          <div id="ontv-main-panel" className="ontv-state-box" role="status">
            <h2>{copy.states.loadingTitle}</h2>
            <p>{copy.states.loadingBody}</p>
          </div>
        )}

        {viewState === 'empty' && (
          <div id="ontv-main-panel" className="ontv-state-box">
            <h2>{copy.states.emptyTitle}</h2>
            <p>{copy.states.emptyBody}</p>
            <button type="button" className="ontv-btn" onClick={handleResetFilters}>
              {copy.states.emptyAction}
            </button>
          </div>
        )}

        {viewState === 'error' && (
          <div id="ontv-main-panel" className="ontv-state-box" role="alert">
            <h2>{copy.states.errorTitle}</h2>
            <p>{copy.states.errorBody}</p>
            <button
              type="button"
              className="ontv-btn ontv-btn--primary"
              onClick={() => setViewState('ready')}
            >
              {copy.controls.restore}
            </button>
          </div>
        )}

        {viewState === 'ready' && (
          <>
            <div
              className="ontv-tablist"
              role="tablist"
              aria-label="Notice verification workflow sections"
            >
              {TAB_KEYS.map((key, index) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`ontv-tab-${key}`}
                  type="button"
                  role="tab"
                  className="ontv-tab"
                  aria-selected={activeTab === key}
                  aria-controls={`ontv-panel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  onClick={() => {
                    setActiveTab(key);
                    setLiveAnnouncement(copy.tabs[key]);
                  }}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[key]}
                </button>
              ))}
            </div>

            <main id="ontv-main-panel" className="ontv-panel">
              <div
                id={`ontv-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`ontv-tab-${activeTab}`}
              >
              {activeTab === 'route' && (
                <RouteAndPrecedencePanel
                  route={route}
                  notice={activeNotice}
                  copy={copy}
                  lang={lang}
                />
              )}
              {activeTab === 'clauses' && (
                <PlainLanguageClausesPanel
                  notice={activeNotice}
                  sourcesById={sourcesById}
                  referenceDate={referenceDate}
                  copy={copy}
                  lang={lang}
                />
              )}
              {activeTab === 'review' && (
                <BilingualReviewPanel
                  draftForm={draftForm}
                  onDraftChange={handleDraftChange}
                  draftErrors={draftErrors}
                  draftWarnings={draftWarnings}
                  feedbackMessage={feedbackMessage}
                  consentGiven={consentGiven}
                  onConsentChange={setConsentGiven}
                  savedDrafts={persistedState.drafts}
                  onSaveDraft={handleSaveDraft}
                  onClearData={handleClearData}
                  onExportTxt={() =>
                    triggerDownload(
                      'official-notice-summary.txt',
                      buildRedactedTextExport(persistedState.drafts, referenceDate),
                      'text/plain;charset=utf-8',
                    )
                  }
                  onExportJson={() =>
                    triggerDownload(
                      'official-notice-drafts.json',
                      JSON.stringify(
                        {
                          schemaVersion: '1.0.0',
                          referenceDate,
                          drafts: persistedState.drafts,
                        },
                        null,
                        2,
                      ),
                      'application/json;charset=utf-8',
                    )
                  }
                  onExportCsv={() =>
                    triggerDownload(
                      'official-notice-drafts.csv',
                      buildCsvExport(persistedState.drafts),
                      'text/csv;charset=utf-8',
                    )
                  }
                  copy={copy}
                  lang={lang}
                />
              )}
              {activeTab === 'history' && (
                <VersionHistoryPanel
                  notice={activeNotice}
                  customVersions={persistedState.customVersions}
                  copy={copy}
                  lang={lang}
                />
              )}
              {activeTab === 'checklist' && (
                <ChecklistsAndFollowUpPanel
                  checkedDocs={persistedState.checkedDocs}
                  onToggleCheck={handleToggleChecklist}
                  copy={copy}
                  lang={lang}
                />
              )}
              {activeTab === 'sources' && (
                <OfficialSourcesPanel
                  sources={OFFICIAL_SOURCES}
                  referenceDate={referenceDate}
                  sourceFilter={sourceFilter}
                  onFilterChange={setSourceFilter}
                  copy={copy}
                />
              )}
              {activeTab === 'glossary' && <GlossaryPanel copy={copy} lang={lang} />}
              </div>
            </main>
          </>
        )}
      </div>
    </div>
  );
}
