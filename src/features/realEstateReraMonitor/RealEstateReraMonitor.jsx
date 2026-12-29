/**
 * @file RealEstateReraMonitor.jsx
 * @description State-aware, accessible, responsive workflow for checking real
 * estate project registrations, reviewing quarterly disclosures, distinguishing
 * missing data from legal non-compliance, tracking completion updates, and
 * preparing privacy-safe complaint drafts (#7311).
 *
 * Independent informational platform — never submits complaints, connects to
 * live government registries, or implies government affiliation.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  COMPLAINT_CATEGORIES,
  GUIDE_META,
  STATE_PROFILES,
} from './catalog.js';
import { resolveReraRoute } from './engine.js';
import {
  CorrectionReportPanel,
  DisclosureMonitorPanel,
  EscalationPanel,
  EvidenceChecklistAndDraftPanel,
  FollowUpLogPanel,
  GlossaryPanel,
  SourceLinkCard,
  SourcesDirectoryPanel,
} from './MonitorPanels.jsx';
import { DEFAULT_REFERENCE_DATE, isValidIsoDate } from './schema.js';
import {
  clearMonitorState,
  loadMonitorState,
  saveMonitorState,
} from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'disclosure',
  'checklist',
  'followup',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

export default function RealEstateReraMonitor({
  initialViewState = 'ready',
  initialTab = 'route',
}) {
  const initialSaved = useMemo(() => loadMonitorState(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'route'
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [referenceDate, setReferenceDate] = useState(DEFAULT_REFERENCE_DATE);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );
  const [noticeMessage, setNoticeMessage] = useState('');

  const [stateId, setStateId] = useState(initialSaved.stateId);
  const [haryanaBench, setHaryanaBench] = useState(initialSaved.haryanaBench);
  const [complaintCategory, setComplaintCategory] = useState(
    initialSaved.complaintCategory
  );
  const [landAreaSqm, setLandAreaSqm] = useState(initialSaved.landAreaSqm);
  const [apartmentCount, setApartmentCount] = useState(initialSaved.apartmentCount);
  const [hasPreReraCc, setHasPreReraCc] = useState(initialSaved.hasPreReraCc);
  const [isRenovationOnly, setIsRenovationOnly] = useState(
    initialSaved.isRenovationOnly
  );
  const [checkedChecklistIds, setCheckedChecklistIds] = useState(
    initialSaved.checkedChecklistIds
  );
  const [followUpEntries, setFollowUpEntries] = useState(
    initialSaved.followUpEntries
  );

  const tabRefs = useRef([]);
  const copy = getCopy(lang);
  const effectiveRefDate = isValidIsoDate(referenceDate)
    ? referenceDate
    : DEFAULT_REFERENCE_DATE;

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

  useEffect(() => {
    saveMonitorState({
      stateId,
      haryanaBench,
      complaintCategory,
      landAreaSqm,
      apartmentCount,
      hasPreReraCc,
      isRenovationOnly,
      checkedChecklistIds,
      followUpEntries,
    });
  }, [
    stateId,
    haryanaBench,
    complaintCategory,
    landAreaSqm,
    apartmentCount,
    hasPreReraCc,
    isRenovationOnly,
    checkedChecklistIds,
    followUpEntries,
  ]);

  const route = useMemo(
    () =>
      resolveReraRoute({
        stateId,
        haryanaBench,
        complaintCategory,
        landAreaSqm,
        apartmentCount,
        hasPreReraCc,
        isRenovationOnly,
        referenceDate: effectiveRefDate,
      }),
    [
      stateId,
      haryanaBench,
      complaintCategory,
      landAreaSqm,
      apartmentCount,
      hasPreReraCc,
      isRenovationOnly,
      effectiveRefDate,
    ]
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleToggleChecklist = (id) => {
    setCheckedChecklistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddFollowUp = (entry) => {
    const next = [entry, ...followUpEntries];
    setFollowUpEntries(next);
    const result = saveMonitorState({
      stateId,
      haryanaBench,
      complaintCategory,
      landAreaSqm,
      apartmentCount,
      hasPreReraCc,
      isRenovationOnly,
      checkedChecklistIds,
      followUpEntries: next,
    });
    return result.persisted;
  };

  const handleDeleteFollowUp = (id) => {
    setFollowUpEntries((prev) => prev.filter((item) => item.id !== id));
    setNoticeMessage('Deleted local follow-up entry.');
  };

  const handleClearLocalData = () => {
    clearMonitorState();
    setStateId('maharashtra');
    setHaryanaBench('unspecified');
    setComplaintCategory('missing_or_inaccurate_qpr');
    setLandAreaSqm('');
    setApartmentCount('');
    setHasPreReraCc(false);
    setIsRenovationOnly(false);
    setCheckedChecklistIds([]);
    setFollowUpEntries([]);
    setNoticeMessage('Cleared all local saved RERA monitor notes from this device.');
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setViewState('ready');
  };

  return (
    <div className="reram-shell">
      <a href="#reram-main" className="reram-skip-link">
        Skip to main content
      </a>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Real Estate RERA Monitor' },
        ]}
        title={copy.title}
        subtitle={copy.subtitle}
        badgeText={`Catalog v${GUIDE_META.ruleVersion} • Reviewed ${GUIDE_META.lastReviewedDate}`}
        badgeType="accent"
        align="left"
        maxWidth="920px"
        style={{ marginBottom: '1.25rem' }}
      />

      <div className="reram-banner reram-banner--disclaimer" role="note">
        <strong>Independent Informational Platform:</strong> {copy.disclaimer}
      </div>

      {isOffline && (
        <div className="reram-banner reram-banner--offline" role="status" aria-live="polite">
          {copy.controls.offlineNotice}
        </div>
      )}

      {noticeMessage && (
        <div className="reram-banner reram-banner--success" role="status" aria-live="polite">
          {noticeMessage}
        </div>
      )}

      <div className="reram-toolbar reram-no-print" aria-label="Workspace controls">
        <div className="reram-toolbar__group">
          <div className="reram-field">
            <label htmlFor="reram-lang">{copy.controls.languageLabel}</label>
            <select
              id="reram-lang"
              className="reram-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div className="reram-field">
            <label htmlFor="reram-ref-date">{copy.controls.refDateLabel}</label>
            <input
              id="reram-ref-date"
              type="date"
              className="reram-input"
              value={referenceDate}
              onChange={(e) => setReferenceDate(e.target.value)}
            />
          </div>
        </div>

        <div className="reram-toolbar__group">
          <button
            type="button"
            className="reram-btn reram-btn--secondary"
            onClick={() => setViewState('loading')}
          >
            {copy.controls.simulateLoading}
          </button>
          <button
            type="button"
            className="reram-btn reram-btn--secondary"
            onClick={() => setViewState('error')}
          >
            {copy.controls.simulateError}
          </button>
          <button
            type="button"
            className="reram-btn reram-btn--danger"
            onClick={handleClearLocalData}
          >
            {copy.controls.clearLocalData}
          </button>
        </div>
      </div>

      <main id="reram-main">
        {viewState === 'loading' && (
          <div className="reram-panel">
            <LoadingState
              title="Loading RERA reference rules"
              message="Preparing offline statutory catalog and jurisdiction profiles. No live government portal is queried."
            />
            <div className="reram-actions">
              <button
                type="button"
                className="reram-btn"
                onClick={() => setViewState('ready')}
              >
                {copy.controls.restoreView}
              </button>
            </div>
          </div>
        )}

        {viewState === 'error' && (
          <div className="reram-panel">
            <ErrorState
              title="Unable to reach live registry status"
              errorCode="NO_LIVE_FEED"
              message="Civic Help Setu does not integrate with live State RERA APIs. You can retry returning to the offline reference guide or check official portals directly."
              retryCount={retryCount}
              onRetry={handleRetry}
              retryLabel={copy.controls.restoreView}
              fallbackContent={
                <p className="reram-muted" style={{ marginTop: '0.75rem' }}>
                  Fallback directory:{' '}
                  <a
                    href="https://services.india.gov.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="reram-link"
                  >
                    https://services.india.gov.in/
                  </a>
                </p>
              }
            />
          </div>
        )}

        {viewState === 'ready' && (
          <>
            <div
              className="reram-tabs reram-no-print"
              role="tablist"
              aria-label="RERA monitor sections"
            >
              {TAB_KEYS.map((key, idx) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`reram-tab-${key}`}
                  aria-selected={activeTab === key}
                  aria-controls={`reram-tabpanel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  className="reram-tab"
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {copy.tabs[key]}
                </button>
              ))}
            </div>

            {activeTab === 'route' && (
              <div
                id="reram-tabpanel-route"
                role="tabpanel"
                aria-labelledby="reram-tab-route"
              >
                <section className="reram-panel" aria-labelledby="reram-route-heading">
                  <h2 id="reram-route-heading">{copy.sections.jurisdictionHeading}</h2>
                  <p className="reram-muted">{copy.sections.jurisdictionIntro}</p>

                  <div className="reram-grid reram-grid--2">
                    <div className="reram-field">
                      <label htmlFor="reram-state">State / UT</label>
                      <select
                        id="reram-state"
                        className="reram-select"
                        value={stateId}
                        onChange={(e) => setStateId(e.target.value)}
                      >
                        {STATE_PROFILES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {route.profile.hasDualBench && (
                      <div className="reram-field">
                        <label htmlFor="reram-haryana-bench">
                          Haryana bench jurisdiction
                        </label>
                        <select
                          id="reram-haryana-bench"
                          className="reram-select"
                          value={haryanaBench}
                          onChange={(e) => setHaryanaBench(e.target.value)}
                        >
                          <option value="unspecified">Select bench (verify district)</option>
                          <option value="gurugram">Gurugram Bench (Gurugram District)</option>
                          <option value="panchkula">Panchkula Bench (Rest of Haryana)</option>
                        </select>
                      </div>
                    )}

                    <div className="reram-field">
                      <label htmlFor="reram-category">What do you need help with?</label>
                      <select
                        id="reram-category"
                        className="reram-select"
                        value={complaintCategory}
                        onChange={(e) => setComplaintCategory(e.target.value)}
                      >
                        {COMPLAINT_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="reram-field">
                      <label htmlFor="reram-area">
                        Proposed land area in sq. metres (optional)
                      </label>
                      <input
                        id="reram-area"
                        type="number"
                        min="0"
                        className="reram-input"
                        placeholder="e.g., 450 or 1200"
                        value={landAreaSqm}
                        onChange={(e) => setLandAreaSqm(e.target.value)}
                      />
                    </div>

                    <div className="reram-field">
                      <label htmlFor="reram-units">
                        Total apartments across all phases (optional)
                      </label>
                      <input
                        id="reram-units"
                        type="number"
                        min="0"
                        step="1"
                        className="reram-input"
                        placeholder="e.g., 6 or 40"
                        value={apartmentCount}
                        onChange={(e) => setApartmentCount(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="reram-grid reram-grid--2" style={{ marginTop: '0.5rem' }}>
                    <label className="reram-checkbox-row" htmlFor="reram-prerera-cc">
                      <input
                        id="reram-prerera-cc"
                        type="checkbox"
                        checked={hasPreReraCc}
                        onChange={(e) => setHasPreReraCc(e.target.checked)}
                      />
                      <span>Project received Completion Certificate before RERA commenced</span>
                    </label>
                    <label className="reram-checkbox-row" htmlFor="reram-renovation">
                      <input
                        id="reram-renovation"
                        type="checkbox"
                        checked={isRenovationOnly}
                        onChange={(e) => setIsRenovationOnly(e.target.checked)}
                      />
                      <span>Pure repair/renovation with no new marketing, sale, or allotment</span>
                    </label>
                  </div>

                  <div style={{ marginTop: '1rem' }} aria-live="polite">
                    <article className="reram-card reram-card--accent">
                      <div className="reram-meta-row">
                        <span className="reram-badge reram-badge--neutral">
                          Routed Authority
                        </span>
                        <span className="reram-badge reram-badge--neutral">
                          {route.profile.name}
                        </span>
                      </div>
                      <h3 style={{ marginTop: '0.2rem' }}>{route.effectiveAuthorityName}</h3>
                      <p style={{ margin: '0.25rem 0' }}>
                        <strong>Suggested forum:</strong> {route.forumLabel}
                      </p>
                      <p style={{ margin: '0.25rem 0' }}>{route.forumGuidance}</p>
                      <p style={{ margin: '0.25rem 0' }}>
                        <strong>Issue note:</strong> {route.category.plainSummary}
                      </p>
                      <p style={{ margin: '0.25rem 0' }}>
                        <strong>QPR filing schedule:</strong> {route.profile.qprScheduleNote}
                      </p>
                      <p style={{ margin: '0.25rem 0' }}>
                        <strong>Complaint instructions:</strong> {route.profile.complaintForumNote}
                      </p>
                      <p className="reram-muted" style={{ margin: '0.25rem 0 0' }}>
                        <strong>Separate local planning / CC / OC bodies:</strong>{' '}
                        {route.profile.localBodyExamples}
                      </p>
                    </article>

                    <article
                      className={`reram-card ${
                        route.registrationScope.tone === 'warning'
                          ? 'reram-card--warning'
                          : 'reram-card--accent'
                      }`}
                      style={{ marginTop: '0.85rem' }}
                    >
                      <h3 style={{ marginTop: 0 }}>{route.registrationScope.label}</h3>
                      <p style={{ margin: '0.25rem 0' }}>
                        {route.registrationScope.explanation}
                      </p>
                      <p className="reram-muted" style={{ margin: '0.25rem 0 0' }}>
                        {route.profile.loweredThresholdNote}
                      </p>
                    </article>

                    {route.notices.length > 0 && (
                      <div
                        className="reram-banner reram-banner--warning"
                        style={{ marginTop: '0.85rem', marginBottom: 0 }}
                        role="note"
                      >
                        <strong>Jurisdiction notices:</strong>
                        <ul className="reram-error-list">
                          {route.notices.map((n) => (
                            <li key={n}>{n}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <h3>Official portal & statutory basis</h3>
                  <div className="reram-list">
                    <SourceLinkCard source={route.primarySource} />
                    <SourceLinkCard source={route.actSource} />
                    {route.appellateSource?.id !== route.actSource?.id && (
                      <SourceLinkCard source={route.appellateSource} />
                    )}
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'disclosure' && (
              <div
                id="reram-tabpanel-disclosure"
                role="tabpanel"
                aria-labelledby="reram-tab-disclosure"
              >
                <DisclosureMonitorPanel
                  heading={copy.sections.disclosureHeading}
                  intro={copy.sections.disclosureIntro}
                  landAreaSqm={landAreaSqm}
                  apartmentCount={apartmentCount}
                  hasPreReraCc={hasPreReraCc}
                  referenceDate={effectiveRefDate}
                />
              </div>
            )}

            {activeTab === 'checklist' && (
              <div
                id="reram-tabpanel-checklist"
                role="tabpanel"
                aria-labelledby="reram-tab-checklist"
              >
                <EvidenceChecklistAndDraftPanel
                  heading={copy.sections.checklistHeading}
                  intro={copy.sections.checklistIntro}
                  stateId={stateId}
                  haryanaBench={haryanaBench}
                  complaintCategory={complaintCategory}
                  onChangeComplaintCategory={setComplaintCategory}
                  checkedChecklistIds={checkedChecklistIds}
                  onToggleChecklist={handleToggleChecklist}
                  referenceDate={effectiveRefDate}
                />
              </div>
            )}

            {activeTab === 'followup' && (
              <div
                id="reram-tabpanel-followup"
                role="tabpanel"
                aria-labelledby="reram-tab-followup"
              >
                <FollowUpLogPanel
                  heading={copy.sections.followupHeading}
                  intro={copy.sections.followupIntro}
                  defaultStateId={stateId}
                  defaultHaryanaBench={haryanaBench}
                  entries={followUpEntries}
                  onAddEntry={handleAddFollowUp}
                  onDeleteEntry={handleDeleteFollowUp}
                  referenceDate={effectiveRefDate}
                />
              </div>
            )}

            {activeTab === 'escalation' && (
              <div
                id="reram-tabpanel-escalation"
                role="tabpanel"
                aria-labelledby="reram-tab-escalation"
              >
                <EscalationPanel
                  heading={copy.sections.escalationHeading}
                  intro={copy.sections.escalationIntro}
                />
              </div>
            )}

            {activeTab === 'sources' && (
              <div
                id="reram-tabpanel-sources"
                role="tabpanel"
                aria-labelledby="reram-tab-sources"
              >
                <SourcesDirectoryPanel
                  heading={copy.sections.sourcesHeading}
                  intro={copy.sections.sourcesIntro}
                  referenceDate={effectiveRefDate}
                />
              </div>
            )}

            {activeTab === 'correction' && (
              <div
                id="reram-tabpanel-correction"
                role="tabpanel"
                aria-labelledby="reram-tab-correction"
              >
                <CorrectionReportPanel
                  heading={copy.sections.correctionHeading}
                  intro={copy.sections.correctionIntro}
                  defaultStateId={stateId}
                  referenceDate={effectiveRefDate}
                />
              </div>
            )}

            {activeTab === 'glossary' && (
              <div
                id="reram-tabpanel-glossary"
                role="tabpanel"
                aria-labelledby="reram-tab-glossary"
              >
                <GlossaryPanel
                  heading={copy.sections.glossaryHeading}
                  intro={copy.sections.glossaryIntro}
                />
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
