/**
 * @file PublicEventCrowdSafetyGuide.jsx
 * @description Responsive, keyboard-accessible, jurisdiction-aware workflow
 * for Public Event Crowd Safety Permission and Complaint Guide (#7325).
 * Independent informational guide — never affiliated with any government agency.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  CONCERN_TYPES,
  GUIDE_META,
  JURISDICTION_PROFILES,
  PATHWAY_OPTIONS,
  TIER_OPTIONS,
  VENUE_TYPES,
} from './catalog.js';
import {
  assessCrowdSafetyPlan,
  buildDocumentChecklist,
  buildExportJson,
  buildExportText,
  evaluateSafetyConcern,
  resolveCrowdSafetyPathway,
  validateDraftPrivacy,
} from './engine.js';
import {
  CorrectionReportPanel,
  DocumentEvidencePanel,
  EmergencyBanner,
  EscalationPanel,
  GlossaryPanel,
  ProvenanceBox,
  SafetyAssessmentPanel,
  SourcesPanel,
  StagesAndStatusPanel,
} from './GuidePanels.jsx';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'safety',
  'docs',
  'stages',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function PublicEventCrowdSafetyGuide({ initialViewState = 'ready' }) {
  const savedInitial = useMemo(() => loadGuideState(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('route');
  const [viewState, setViewState] = useState(initialViewState);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  const [jurisdictionId, setJurisdictionId] = useState(
    savedInitial?.jurisdictionId || 'national_central'
  );
  const [tierId, setTierId] = useState(savedInitial?.tierId || 'district');
  const [pathwayId, setPathwayId] = useState(
    savedInitial?.pathwayId || 'permission_planning'
  );
  const [venueTypeId, setVenueTypeId] = useState(savedInitial?.venueTypeId || 'open_ground');
  const [crowdCount, setCrowdCount] = useState(savedInitial?.crowdCount || '');
  const [eventDate, setEventDate] = useState(savedInitial?.eventDate || '');
  const [endTime24h, setEndTime24h] = useState(savedInitial?.endTime24h || '');
  const [hasTemporaryStructure, setHasTemporaryStructure] = useState(
    Boolean(savedInitial?.hasTemporaryStructure)
  );
  const [usesLoudspeaker, setUsesLoudspeaker] = useState(
    Boolean(savedInitial?.usesLoudspeaker)
  );
  const [concernTypeId, setConcernTypeId] = useState(
    savedInitial?.concernTypeId || 'blocked_exits_pre_event'
  );

  const [checkedDocIds, setCheckedDocIds] = useState(savedInitial?.checkedDocIds || []);
  const [checkedSafetyIds, setCheckedSafetyIds] = useState(
    savedInitial?.checkedSafetyIds || []
  );

  const [consentGiven, setConsentGiven] = useState(savedInitial?.consentGiven === true);
  const [notes, setNotes] = useState(savedInitial?.notes || '');
  const [statusMessage, setStatusMessage] = useState('');

  const tabRefs = useRef([]);
  const copy = useMemo(() => getCopy(lang), [lang]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const routing = useMemo(
    () =>
      resolveCrowdSafetyPathway({
        jurisdictionId,
        tierId,
        pathwayId,
        venueTypeId,
        hasTemporaryStructure,
        usesLoudspeaker,
        crowdCount,
        concernTypeId,
      }),
    [
      jurisdictionId,
      tierId,
      pathwayId,
      venueTypeId,
      hasTemporaryStructure,
      usesLoudspeaker,
      crowdCount,
      concernTypeId,
    ]
  );

  const assessment = useMemo(
    () =>
      assessCrowdSafetyPlan({
        crowdCount,
        venueTypeId,
        hasTemporaryStructure,
        usesLoudspeaker,
        eventDate,
        endTime24h,
      }),
    [crowdCount, venueTypeId, hasTemporaryStructure, usesLoudspeaker, eventDate, endTime24h]
  );

  const checklist = useMemo(
    () =>
      buildDocumentChecklist({
        pathwayId,
        venueTypeId,
        hasTemporaryStructure,
        usesLoudspeaker,
        crowdCount,
      }),
    [pathwayId, venueTypeId, hasTemporaryStructure, usesLoudspeaker, crowdCount]
  );

  const concernTriage = useMemo(
    () => evaluateSafetyConcern(concernTypeId),
    [concernTypeId]
  );

  const notesPrivacy = useMemo(() => validateDraftPrivacy(notes), [notes]);

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const toggleId = (setter, id) => {
    setter((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveDraft = () => {
    const res = saveGuideState({
      consentGiven,
      jurisdictionId,
      tierId,
      pathwayId,
      venueTypeId,
      crowdCount,
      eventDate,
      endTime24h,
      hasTemporaryStructure,
      usesLoudspeaker,
      concernTypeId,
      checkedDocIds,
      checkedSafetyIds,
      notes,
    });
    if (res.saved) {
      setStatusMessage(
        'Draft saved locally with automatic redaction. Nothing was sent to any server.'
      );
    } else {
      setStatusMessage('Opt-in consent is required before saving locally.');
    }
  };

  const handleWithdrawConsent = () => {
    clearGuideState();
    setConsentGiven(false);
    setStatusMessage('Consent withdrawn and local draft purged from this browser.');
  };

  const handleExportTxt = () => {
    const content = buildExportText({
      routing,
      assessment,
      checklist,
      checkedDocIds,
      checkedSafetyIds,
      notes,
    });
    downloadTextFile(
      'public-event-crowd-safety-summary.txt',
      content,
      'text/plain;charset=utf-8'
    );
    setStatusMessage('Redacted .txt summary exported locally.');
  };

  const handleExportJson = () => {
    const content = buildExportJson({
      routing,
      assessment,
      checklist,
      checkedDocIds,
      checkedSafetyIds,
      notes,
    });
    downloadTextFile(
      'public-event-crowd-safety-draft.json',
      content,
      'application/json;charset=utf-8'
    );
    setStatusMessage('Redacted .json draft exported locally.');
  };

  const handleResetFilters = () => {
    setJurisdictionId('national_central');
    setTierId('district');
    setPathwayId('permission_planning');
    setVenueTypeId('open_ground');
    setCrowdCount('');
    setEventDate('');
    setEndTime24h('');
    setHasTemporaryStructure(false);
    setUsesLoudspeaker(false);
    setConcernTypeId('blocked_exits_pre_event');
    setViewState('ready');
    setStatusMessage('Selections reset to defaults.');
  };

  return (
    <main className="csg-page" id="main-content">
      <a href="#csg-workspace" className="csg-skip-link">
        Skip to crowd safety guide workspace
      </a>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="warning"
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Public Event Crowd Safety Guide' },
        ]}
      />

      {!isOnline && (
        <div className="csg-offline-banner" role="status" aria-live="polite">
          {copy.offlineBanner}
        </div>
      )}

      <div className="csg-notice" role="note">
        <strong>Independent Platform Notice:</strong> {copy.independentNotice} · Rule Version:{' '}
        <code>{GUIDE_META.ruleVersion}</code> · Reference Date:{' '}
        <code>{GUIDE_META.referenceDate}</code>
      </div>

      <EmergencyBanner
        title={copy.emergencyStripTitle}
        text={copy.emergencyStripText}
        active={routing.isImmediateEmergency}
      />

      <div className="csg-toolbar csg-no-print" aria-label="Language and view state controls">
        <div className="csg-toolbar-group">
          <label htmlFor="csg-lang">
            <strong>{copy.languageLabel}:</strong>
          </label>
          <select
            id="csg-lang"
            className="csg-select"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="csg-toolbar-group">
          <button
            type="button"
            className="csg-btn"
            onClick={() => setViewState('loading')}
          >
            {copy.controls.simulateLoading}
          </button>
          <button
            type="button"
            className="csg-btn"
            onClick={() => setViewState('empty')}
          >
            {copy.controls.simulateEmpty}
          </button>
          <button
            type="button"
            className="csg-btn"
            onClick={() => setViewState('error')}
          >
            {copy.controls.simulateError}
          </button>
          {viewState !== 'ready' && (
            <button
              type="button"
              className="csg-btn csg-btn--primary"
              onClick={() => setViewState('ready')}
            >
              {copy.controls.resetReady}
            </button>
          )}
          <button
            type="button"
            className="csg-btn"
            onClick={() => {
              if (typeof window !== 'undefined' && window.print) window.print();
            }}
          >
            {copy.storage.printBtn}
          </button>
        </div>
      </div>

      <section id="csg-workspace" aria-label="Interactive crowd safety workflow">
        {viewState === 'loading' && (
          <LoadingState
            title="Loading crowd safety guidance"
            message="Preparing local jurisdiction rules and official .gov.in source metadata..."
          />
        )}

        {viewState === 'empty' && (
          <EmptyState
            title="No matching guidance selected"
            message="Reset your selections to load the pan-India baseline and official source directory."
            provenanceNote={`Static local catalog · Rule version ${GUIDE_META.ruleVersion}`}
            actionLabel={copy.controls.resetReady}
            onAction={handleResetFilters}
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to display local view"
            message="No external request failed. This preview demonstrates recoverable error handling while keeping emergency numbers (112 / 100 / 101 / 108) visible above."
            errorCode="LOCAL_PREVIEW"
            retryLabel={copy.controls.resetReady}
            onRetry={() => setViewState('ready')}
          />
        )}

        {viewState === 'ready' && (
          <>
            <div className="csg-tablist" role="tablist" aria-label="Guide sections">
              {TAB_KEYS.map((key, idx) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`csg-tab-${key}`}
                  aria-selected={activeTab === key}
                  aria-controls={`csg-panel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  className="csg-tab"
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {copy.tabs[key]}
                </button>
              ))}
            </div>

            <div
              id={`csg-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`csg-tab-${activeTab}`}
              tabIndex={0}
            >
              {activeTab === 'route' && (
                <div className="csg-panel">
                  <h2>Jurisdiction-Aware Event &amp; Concern Routing</h2>

                  <div className="csg-grid csg-grid--two">
                    <div className="csg-field">
                      <label htmlFor="csg-jurisdiction">{copy.controls.jurisdiction}</label>
                      <select
                        id="csg-jurisdiction"
                        className="csg-select"
                        value={jurisdictionId}
                        onChange={(e) => setJurisdictionId(e.target.value)}
                      >
                        {JURISDICTION_PROFILES.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="csg-field">
                      <label htmlFor="csg-tier">{copy.controls.tier}</label>
                      <select
                        id="csg-tier"
                        className="csg-select"
                        value={tierId}
                        onChange={(e) => setTierId(e.target.value)}
                      >
                        {TIER_OPTIONS.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="csg-field">
                      <label htmlFor="csg-pathway">{copy.controls.pathway}</label>
                      <select
                        id="csg-pathway"
                        className="csg-select"
                        value={pathwayId}
                        onChange={(e) => setPathwayId(e.target.value)}
                      >
                        {PATHWAY_OPTIONS.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="csg-field">
                      <label htmlFor="csg-venue">{copy.controls.venueType}</label>
                      <select
                        id="csg-venue"
                        className="csg-select"
                        value={venueTypeId}
                        onChange={(e) => setVenueTypeId(e.target.value)}
                      >
                        {VENUE_TYPES.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="csg-field">
                      <label htmlFor="csg-crowd">{copy.controls.crowdCount}</label>
                      <input
                        id="csg-crowd"
                        className="csg-input"
                        type="number"
                        min="1"
                        max="1000000"
                        value={crowdCount}
                        onChange={(e) => setCrowdCount(e.target.value)}
                        aria-invalid={Boolean(assessment.inputValidation.errors.crowdCount)}
                        placeholder="e.g., 600"
                      />
                      {assessment.inputValidation.errors.crowdCount && (
                        <p className="csg-error-text" role="alert">
                          {assessment.inputValidation.errors.crowdCount}
                        </p>
                      )}
                    </div>

                    <div className="csg-field">
                      <label htmlFor="csg-date">{copy.controls.eventDate}</label>
                      <input
                        id="csg-date"
                        className="csg-input"
                        type="text"
                        value={eventDate}
                        onChange={(e) => setEventDate(e.target.value)}
                        aria-invalid={Boolean(assessment.inputValidation.errors.eventDate)}
                        placeholder="YYYY-MM-DD"
                      />
                      {assessment.inputValidation.errors.eventDate && (
                        <p className="csg-error-text" role="alert">
                          {assessment.inputValidation.errors.eventDate}
                        </p>
                      )}
                    </div>

                    <div className="csg-field">
                      <label htmlFor="csg-endtime">{copy.controls.endTime24h}</label>
                      <input
                        id="csg-endtime"
                        className="csg-input"
                        type="text"
                        value={endTime24h}
                        onChange={(e) => setEndTime24h(e.target.value)}
                        aria-invalid={Boolean(assessment.inputValidation.errors.endTime24h)}
                        placeholder="e.g., 21:30"
                      />
                      {assessment.inputValidation.errors.endTime24h && (
                        <p className="csg-error-text" role="alert">
                          {assessment.inputValidation.errors.endTime24h}
                        </p>
                      )}
                    </div>

                    {pathwayId === 'safety_complaint' && (
                      <div className="csg-field">
                        <label htmlFor="csg-concern">{copy.controls.concernType}</label>
                        <select
                          id="csg-concern"
                          className="csg-select"
                          value={concernTypeId}
                          onChange={(e) => setConcernTypeId(e.target.value)}
                        >
                          {CONCERN_TYPES.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="csg-grid csg-grid--two" style={{ marginTop: '0.85rem' }}>
                    <label className="csg-checkbox-row" htmlFor="csg-temp-structure">
                      <input
                        id="csg-temp-structure"
                        type="checkbox"
                        checked={hasTemporaryStructure}
                        onChange={(e) => setHasTemporaryStructure(e.target.checked)}
                      />
                      <span>{copy.controls.hasTemporaryStructure}</span>
                    </label>

                    <label className="csg-checkbox-row" htmlFor="csg-loudspeaker">
                      <input
                        id="csg-loudspeaker"
                        type="checkbox"
                        checked={usesLoudspeaker}
                        onChange={(e) => setUsesLoudspeaker(e.target.checked)}
                      />
                      <span>{copy.controls.usesLoudspeaker}</span>
                    </label>
                  </div>

                  {routing.warnings.map((warning) => (
                    <div key={warning} className="csg-warning-box" role="alert">
                      {warning}
                    </div>
                  ))}

                  <div className="csg-card" style={{ marginTop: '1rem' }}>
                    <h3 style={{ marginBottom: '0.35rem' }}>
                      Recommended Authority ({routing.tier.label})
                    </h3>
                    <p style={{ margin: 0 }}>
                      <strong>Office:</strong> {routing.tierContact?.name}
                      <br />
                      <strong>Role:</strong> {routing.tierContact?.role}
                      <br />
                      <strong>Policing Model:</strong> {routing.jurisdiction.policingModel}
                      <br />
                      <strong>Fees:</strong> {routing.feeDisclosure}
                      <br />
                      <strong>Deadlines / Lead Time:</strong> {routing.leadTimeDisclosure}
                    </p>
                    <h4 style={{ margin: '0.75rem 0 0.3rem' }}>Agencies to Coordinate With</h4>
                    <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                      {routing.requiredAgencies.map((agency) => (
                        <li key={agency}>{agency}</li>
                      ))}
                    </ul>
                  </div>

                  <ProvenanceBox provenance={routing.provenance} />
                </div>
              )}

              {activeTab === 'safety' && (
                <SafetyAssessmentPanel
                  assessment={assessment}
                  checkedSafetyIds={checkedSafetyIds}
                  onToggleSafety={(id) => toggleId(setCheckedSafetyIds, id)}
                />
              )}

              {activeTab === 'docs' && (
                <DocumentEvidencePanel
                  checklist={checklist}
                  checkedDocIds={checkedDocIds}
                  onToggleDoc={(id) => toggleId(setCheckedDocIds, id)}
                  pathwayLabel={routing.pathway.label}
                />
              )}

              {activeTab === 'stages' && <StagesAndStatusPanel />}

              {activeTab === 'escalation' && (
                <EscalationPanel concernTriage={concernTriage} />
              )}

              {activeTab === 'sources' && <SourcesPanel />}

              {activeTab === 'correction' && <CorrectionReportPanel />}

              {activeTab === 'glossary' && <GlossaryPanel />}
            </div>

            <section className="csg-panel csg-no-print" aria-label={copy.storage.heading}>
              <h2>{copy.storage.heading}</h2>
              <div className="csg-field" style={{ marginBottom: '0.75rem' }}>
                <label htmlFor="csg-notes">{copy.storage.notesLabel}</label>
                <textarea
                  id="csg-notes"
                  className="csg-textarea"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Example: Confirm east gate width with ward office before submitting."
                />
                {notesPrivacy.hasSensitiveData && (
                  <p className="csg-error-text" role="alert">
                    Possible sensitive data detected ({notesPrivacy.categories.join(', ')}). It will
                    be automatically redacted before local save or export.
                  </p>
                )}
              </div>

              <label className="csg-checkbox-row" htmlFor="csg-consent">
                <input
                  id="csg-consent"
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                />
                <span>{copy.storage.consentLabel}</span>
              </label>

              <div className="csg-toolbar-group" style={{ marginTop: '0.85rem' }}>
                <button
                  type="button"
                  className="csg-btn csg-btn--primary"
                  onClick={handleSaveDraft}
                >
                  {copy.storage.saveBtn}
                </button>
                <button
                  type="button"
                  className="csg-btn csg-btn--danger"
                  onClick={handleWithdrawConsent}
                >
                  {copy.storage.clearBtn}
                </button>
                <button type="button" className="csg-btn" onClick={handleExportTxt}>
                  {copy.storage.exportTxtBtn}
                </button>
                <button type="button" className="csg-btn" onClick={handleExportJson}>
                  {copy.storage.exportJsonBtn}
                </button>
              </div>

              {statusMessage && (
                <div className="csg-success-box" role="status" aria-live="polite">
                  {statusMessage}
                </div>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  );
}
