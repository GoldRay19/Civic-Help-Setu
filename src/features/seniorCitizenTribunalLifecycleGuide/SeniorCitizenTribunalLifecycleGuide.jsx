/**
 * @file SeniorCitizenTribunalLifecycleGuide.jsx
 * @description State-specific, accessible, responsive Senior Citizen Maintenance
 * Tribunal Case Lifecycle Guide (#7292). Independent informational platform —
 * never implies government affiliation, guarantees outcomes, or collects
 * sensitive personal data unnecessarily.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AdminMaintenancePanel } from './AdminMaintenancePanel.jsx';
import { GUIDE_META, STATE_PROFILES } from './catalog.js';
import { resolveTribunalRoute } from './engine.js';
import {
  ChecklistAndExportPanel,
  FormsAndSupportPanel,
  LifecycleStagesPanel,
  SourceCard,
  SourcesDirectoryPanel,
  StatusBadge,
  TimelineAndDiaryPanel,
} from './GuidePanels.jsx';
import {
  APPLICANT_ROLES,
  CLAIM_TYPES,
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
  PARALLEL_CLAIM_OPTIONS,
  RESIDENCE_BASES,
  SUPPORTED_LANGUAGES,
} from './schema.js';
import {
  clearGuideState,
  getDefaultGuideState,
  loadGuideState,
  saveGuideState,
} from './storage.js';
import { getCopy } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'lifecycle',
  'forms',
  'checklist',
  'timeline',
  'sources',
  'admin',
];

export default function SeniorCitizenTribunalLifecycleGuide({
  initialViewState = 'ready',
  initialTab = 'route',
}) {
  const initialSaved = useMemo(() => loadGuideState(), []);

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
  const [statusMessage, setStatusMessage] = useState('');

  const [stateId, setStateId] = useState(initialSaved.stateId);
  const [applicantRole, setApplicantRole] = useState(initialSaved.applicantRole);
  const [claimType, setClaimType] = useState(initialSaved.claimType);
  const [residenceBasis, setResidenceBasis] = useState(initialSaved.residenceBasis);
  const [parallelClaim, setParallelClaim] = useState(initialSaved.parallelClaim);
  const [immediateSafetyRisk, setImmediateSafetyRisk] = useState(
    initialSaved.immediateSafetyRisk
  );
  const [checkedChecklistIds, setCheckedChecklistIds] = useState(
    initialSaved.checkedChecklistIds
  );
  const [followUpEntries, setFollowUpEntries] = useState(initialSaved.followUpEntries);
  const [adminDrafts, setAdminDrafts] = useState(initialSaved.adminDrafts);

  const tabRefs = useRef([]);
  const copy = getCopy(lang);
  const refDateError =
    referenceDate && !isValidIsoDate(referenceDate)
      ? 'Use a valid YYYY-MM-DD calendar date. Falling back to default review date.'
      : '';
  const effectiveRefDate = isValidIsoDate(referenceDate)
    ? referenceDate
    : DEFAULT_REFERENCE_DATE;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    saveGuideState({
      stateId,
      applicantRole,
      claimType,
      residenceBasis,
      parallelClaim,
      immediateSafetyRisk,
      checkedChecklistIds,
      followUpEntries,
      adminDrafts,
    });
  }, [
    stateId,
    applicantRole,
    claimType,
    residenceBasis,
    parallelClaim,
    immediateSafetyRisk,
    checkedChecklistIds,
    followUpEntries,
    adminDrafts,
  ]);

  const route = useMemo(
    () =>
      resolveTribunalRoute({
        stateId,
        applicantRole,
        claimType,
        residenceBasis,
        parallelClaim,
        immediateSafetyRisk,
        referenceDate: effectiveRefDate,
      }),
    [
      stateId,
      applicantRole,
      claimType,
      residenceBasis,
      parallelClaim,
      immediateSafetyRisk,
      effectiveRefDate,
    ]
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;

    event.preventDefault();
    setActiveTab(TAB_KEYS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleToggleChecklist = (id) => {
    setCheckedChecklistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddFollowUp = (entry) => {
    setFollowUpEntries((prev) => [entry, ...prev].slice(0, 50));
  };

  const handleDeleteFollowUp = (id) => {
    setFollowUpEntries((prev) => prev.filter((item) => item.id !== id));
    setStatusMessage('Local milestone removed.');
  };

  const handleSaveAdminDraft = (draft) => {
    setAdminDrafts((prev) => {
      const rest = prev.filter((d) => d.id !== draft.id);
      return [draft, ...rest].slice(0, 25);
    });
  };

  const handleRemoveAdminDraft = (id) => {
    setAdminDrafts((prev) => prev.filter((d) => d.id !== id));
    setStatusMessage('Local maintainer draft removed.');
  };

  const handleResetLocalData = () => {
    clearGuideState();
    const defaults = getDefaultGuideState();
    setStateId(defaults.stateId);
    setApplicantRole(defaults.applicantRole);
    setClaimType(defaults.claimType);
    setResidenceBasis(defaults.residenceBasis);
    setParallelClaim(defaults.parallelClaim);
    setImmediateSafetyRisk(defaults.immediateSafetyRisk);
    setCheckedChecklistIds([]);
    setFollowUpEntries([]);
    setAdminDrafts([]);
    setReferenceDate(DEFAULT_REFERENCE_DATE);
    setStatusMessage('All locally saved notes, checklist marks, and drafts were cleared.');
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    setViewState('ready');
    setStatusMessage('Guide reloaded from local static reference catalog.');
  };

  return (
    <div className="sct-page">
      <div className="sct-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="neutral"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Senior Citizen Tribunal Lifecycle Guide' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="sct-header-controls">
            <div role="group" aria-label="Language selection" className="sct-lang-switch">
              {SUPPORTED_LANGUAGES.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`sct-btn sct-btn--small ${lang === code ? 'sct-btn--active' : ''}`}
                  aria-pressed={lang === code}
                  onClick={() => setLang(code)}
                >
                  {code === 'en' ? 'English' : 'हिन्दी'}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="sct-btn sct-btn--small"
              onClick={() => setViewState(viewState === 'loading' ? 'ready' : 'loading')}
            >
              {viewState === 'loading' ? copy.stateToggles.returnReady : copy.stateToggles.previewLoading}
            </button>
            <button
              type="button"
              className="sct-btn sct-btn--small"
              onClick={() => setViewState(viewState === 'error' ? 'ready' : 'error')}
            >
              {viewState === 'error' ? copy.stateToggles.returnReady : copy.stateToggles.previewError}
            </button>
          </div>
        </StandardPageHeader>

        <div className="sct-banner sct-banner--safeguard" role="note">
          <strong>{copy.safeguardTitle}:</strong> {copy.safeguardBody}
        </div>

        {isOffline && (
          <div className="sct-banner sct-banner--warning" role="status" aria-live="polite">
            {copy.offlineBanner}
          </div>
        )}

        {statusMessage && (
          <div className="sct-feedback sct-feedback--success" role="status" aria-live="polite">
            {statusMessage}
          </div>
        )}

        {viewState === 'loading' && (
          <LoadingState
            title="Loading tribunal lifecycle guidance"
            message="Preparing verified statutory references and state-specific rules..."
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to load live tribunal reference data"
            errorCode="LOCAL_PREVIEW_ERROR"
            message="Live government portals are not connected. Retry to return to the offline static statutory guide."
            onRetry={handleRetry}
            retryCount={retryCount}
            maxRetries={3}
          />
        )}

        {viewState === 'ready' && (
          <>
            <div
              className="sct-tablist"
              role="tablist"
              aria-label="Senior citizen maintenance tribunal guide sections"
            >
              {TAB_KEYS.map((key, index) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`sct-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`sct-tabpanel-${key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`sct-tab ${selected ? 'sct-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                  >
                    {copy.tabs[key]}
                  </button>
                );
              })}
            </div>

            <div
              id={`sct-tabpanel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`sct-tab-${activeTab}`}
              className="sct-tabpanel"
            >
              {activeTab === 'route' && (
                <section className="sct-panel" aria-labelledby="sct-route-heading">
                  <h2 id="sct-route-heading">Jurisdiction-Aware Routing &amp; Safeguards Check</h2>
                  <div className="sct-card sct-form">
                    <div className="sct-grid sct-grid--two">
                      <div className="sct-field">
                        <label htmlFor="sct-state">{copy.labels.state}</label>
                        <select
                          id="sct-state"
                          value={stateId}
                          onChange={(e) => setStateId(e.target.value)}
                        >
                          {STATE_PROFILES.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sct-field">
                        <label htmlFor="sct-role">{copy.labels.role}</label>
                        <select
                          id="sct-role"
                          value={applicantRole}
                          onChange={(e) => setApplicantRole(e.target.value)}
                        >
                          {APPLICANT_ROLES.map((roleKey) => (
                            <option key={roleKey} value={roleKey}>
                              {copy.roles[roleKey]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sct-field">
                        <label htmlFor="sct-claim">{copy.labels.claimType}</label>
                        <select
                          id="sct-claim"
                          value={claimType}
                          onChange={(e) => setClaimType(e.target.value)}
                        >
                          {CLAIM_TYPES.map((claimKey) => (
                            <option key={claimKey} value={claimKey}>
                              {copy.claims[claimKey]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sct-field">
                        <label htmlFor="sct-residence">{copy.labels.residence}</label>
                        <select
                          id="sct-residence"
                          value={residenceBasis}
                          onChange={(e) => setResidenceBasis(e.target.value)}
                        >
                          {RESIDENCE_BASES.map((resKey) => (
                            <option key={resKey} value={resKey}>
                              {copy.residenceOptions[resKey]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sct-field">
                        <label htmlFor="sct-parallel">{copy.labels.parallelClaim}</label>
                        <select
                          id="sct-parallel"
                          value={parallelClaim}
                          onChange={(e) => setParallelClaim(e.target.value)}
                        >
                          {PARALLEL_CLAIM_OPTIONS.map((pKey) => (
                            <option key={pKey} value={pKey}>
                              {copy.parallelOptions[pKey]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sct-field">
                        <label htmlFor="sct-ref-date">{copy.labels.referenceDate}</label>
                        <input
                          id="sct-ref-date"
                          type="date"
                          value={referenceDate}
                          onChange={(e) => setReferenceDate(e.target.value)}
                          aria-invalid={Boolean(refDateError)}
                        />
                        {refDateError && <span className="sct-field-error">{refDateError}</span>}
                      </div>
                    </div>

                    <label className="sct-check-label sct-check-label--compact">
                      <input
                        type="checkbox"
                        checked={immediateSafetyRisk}
                        onChange={(e) => setImmediateSafetyRisk(e.target.checked)}
                      />
                      <span>{copy.labels.safetyRisk}</span>
                    </label>
                  </div>

                  {route.ok && (
                    <div className="sct-route-result" aria-live="polite">
                      <div className="sct-card sct-route-summary">
                        <div className="sct-card__header">
                          <h3>Recommended Forum &amp; Starting Stage</h3>
                          <StatusBadge
                            status={
                              route.urgencyLevel === 'urgent'
                                ? 'unavailable'
                                : route.urgencyLevel === 'priority'
                                  ? 'stale'
                                  : 'verified'
                            }
                            label={
                              route.urgencyLevel === 'urgent'
                                ? 'Urgent Safety Priority'
                                : route.urgencyLevel === 'priority'
                                  ? 'Priority Interim Support'
                                  : 'Standard Statutory Path'
                            }
                          />
                        </div>
                        <dl className="sct-dl">
                          <div>
                            <dt>State / UT Rules</dt>
                            <dd>{route.profile.stateRulesTitle}</dd>
                          </div>
                          <div>
                            <dt>Competent Forum</dt>
                            <dd>{route.recommendedForum}</dd>
                          </div>
                          <div>
                            <dt>Recommended Lifecycle Stage</dt>
                            <dd>
                              Stage {route.recommendedStage.number}: {route.recommendedStage.title}{' '}
                              ({route.recommendedStage.statutoryRef})
                            </dd>
                          </div>
                          <div>
                            <dt>Filing Fee Transparency</dt>
                            <dd>{route.feeTransparencyNote}</dd>
                          </div>
                          <div>
                            <dt>Monthly Maintenance Cap Note</dt>
                            <dd>{route.section9CapNote}</dd>
                          </div>
                          <div>
                            <dt>Live Status Notice</dt>
                            <dd>{route.liveStatusNotice}</dd>
                          </div>
                        </dl>
                      </div>

                      {route.warnings.length > 0 && (
                        <div className="sct-banner sct-banner--warning" role="alert">
                          <h3>Important Caveats &amp; Legal Transparency Notes</h3>
                          <ul className="sct-bullets">
                            {route.warnings.map((w) => (
                              <li key={w}>{w}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="sct-card">
                        <h3>Clear Follow-Up Steps</h3>
                        <ol className="sct-ordered">
                          {route.nextSteps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>

                      <h3>Traceable Official Sources for {route.profile.name}</h3>
                      <div className="sct-stack">
                        {route.traceableSources.map((src) => (
                          <SourceCard
                            key={src.id}
                            source={src}
                            referenceDate={effectiveRefDate}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="sct-actions">
                    <button type="button" className="sct-btn" onClick={handleResetLocalData}>
                      {copy.labels.resetBtn}
                    </button>
                  </div>
                </section>
              )}

              {activeTab === 'lifecycle' && (
                <LifecycleStagesPanel
                  recommendedStageId={route.ok ? route.recommendedStage.id : 'stage-1-prepare'}
                  referenceDate={effectiveRefDate}
                />
              )}

              {activeTab === 'forms' && route.ok && <FormsAndSupportPanel route={route} />}

              {activeTab === 'checklist' && route.ok && (
                <ChecklistAndExportPanel
                  route={route}
                  checkedIds={checkedChecklistIds}
                  onToggleChecklist={handleToggleChecklist}
                  followUpEntries={followUpEntries}
                />
              )}

              {activeTab === 'timeline' && (
                <TimelineAndDiaryPanel
                  referenceDate={effectiveRefDate}
                  followUpEntries={followUpEntries}
                  onAddEntry={handleAddFollowUp}
                  onDeleteEntry={handleDeleteFollowUp}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesDirectoryPanel referenceDate={effectiveRefDate} />
              )}

              {activeTab === 'admin' && (
                <AdminMaintenancePanel
                  referenceDate={effectiveRefDate}
                  adminDrafts={adminDrafts}
                  onSaveDraft={handleSaveAdminDraft}
                  onRemoveDraft={handleRemoveAdminDraft}
                />
              )}
            </div>
          </>
        )}

        <footer className="sct-footer">
          <p>
            Rule version <code>{GUIDE_META.ruleVersion}</code> · Last reviewed{' '}
            <strong>{GUIDE_META.lastReviewedDate}</strong> · Act:{' '}
            {GUIDE_META.centralActName}.
          </p>
        </footer>
      </div>
    </div>
  );
}
