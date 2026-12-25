import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_REFERENCE_DATE,
  DOCUMENT_READINESS_STATUS,
  INDIAN_STATES_AND_UTS,
  JOURNEY_TRANSLATIONS,
  NON_DETERMINATION_NOTICE,
  PRIVACY_GUARDRAIL_NOTICE,
  SOURCE_REVIEW_ISSUE_TYPES,
  SUPPORTED_LANGUAGES,
  TIMELINE_STATUS_OPTIONS,
  WORK_ARRANGEMENTS,
  WORK_ARRANGEMENT_IDS,
} from '../data/gigWorkerJourneyData';
import {
  buildEligibilityEvidenceChecklist,
  buildPrintableJourneySummary,
  buildStateJourneyView,
  createTimelineEntry,
  createSourceCorrectionDraft,
  exportSourceCorrectionDraftsJson,
  exportJourneySummaryJson,
  exportJourneySummaryMarkdown,
  getApplicableDocumentTemplates,
  sortTimelineEntries,
  summarizeDocumentReadiness,
  updateTimelineEntry,
  validateNoCredentialsOrSensitivePII,
  validateDocumentReadinessUpdate,
} from '../services/gigWorkerJourneyService';
import {
  clearGigJourneyWorkspaceState,
  getGigJourneyStorageConsent,
  loadGigJourneyWorkspaceState,
  saveGigJourneyWorkspaceState,
  setGigJourneyStorageConsent,
} from '../services/gigWorkerJourneyStorage';
import { LanguageContext } from '../context/LanguageContext';
import './GigWorkerJourneyPage.css';

const TAB_IDS = ['frameworks', 'stages_evidence', 'readiness_timeline', 'summary_glossary', 'source_review'];

function browserStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(href);
}

function renderSchemeCard(scheme, plainLanguage) {
  const { evaluation } = scheme;
  return (
    <article
      key={scheme.id}
      className={`gwj-card ${evaluation.isClaimedActive ? 'gwj-card--verified' : 'gwj-card--warn'}`}
      data-testid={`scheme-card-${scheme.id}`}
    >
      <div className="gwj-card-badges">
        <span className="gwj-badge gwj-badge--tier">{scheme.tier}</span>
        <span
          className={`gwj-badge gwj-badge--status ${
            evaluation.isClaimedActive ? 'gwj-badge--active' : 'gwj-badge--caution'
          }`}
        >
          {evaluation.sourceStatus}
        </span>
        <span className="gwj-badge">
          {evaluation.isClaimedActive ? 'Active Verified Source' : 'Not Claimed Active'}
        </span>
      </div>

      <h3>{scheme.title}</h3>
      <p>{plainLanguage ? scheme.plainSummary : scheme.summary}</p>

      {evaluation.staleSourceWarning && (
        <div className="gwj-inline-warn" role="note">
          <strong>Source Warning:</strong> {evaluation.staleSourceWarning}
        </div>
      )}

      <dl className="gwj-meta-grid">
        <div>
          <dt>Administering Authority</dt>
          <dd>{scheme.authority}</dd>
        </div>
        <div>
          <dt>Version / Effective Date</dt>
          <dd>
            {scheme.versionDate || 'MISSING'} (Effective: {scheme.effectiveDate || 'MISSING'})
          </dd>
        </div>
        <div>
          <dt>Last Verified</dt>
          <dd>
            {scheme.lastVerifiedAt || 'MISSING'}
            {evaluation.verificationAgeDays !== null
              ? ` (${evaluation.verificationAgeDays} days ago)`
              : ''}
          </dd>
        </div>
        <div>
          <dt>Official Source</dt>
          <dd>
            {scheme.officialSource?.citation || 'MISSING'} —{' '}
            {evaluation.safeSourceUrl ? (
              <a
                href={evaluation.safeSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open official source for ${scheme.title} in a new tab`}
              >
                {scheme.officialSource?.publisher || 'Official Portal'}
              </a>
            ) : (
              <span className="gwj-unavailable">
                Official link unavailable or stale ({scheme.officialSource?.linkHealth || 'UNVERIFIED'})
              </span>
            )}
          </dd>
        </div>
      </dl>

      <p className="gwj-caveat">
        <strong>Caveat:</strong> {scheme.caveat}
      </p>
    </article>
  );
}

export default function GigWorkerJourneyPage({
  storage: injectedStorage,
  initialState = 'Rajasthan',
  initialArrangement = WORK_ARRANGEMENT_IDS.PLATFORM,
  initialOnline,
  initialLowBandwidth,
  referenceDate = DEFAULT_REFERENCE_DATE,
  schemes: customSchemes,
}) {
  const storage = injectedStorage !== undefined ? injectedStorage : browserStorage();
  const langCtx = useContext(LanguageContext);
  const initialLang =
    langCtx?.language && JOURNEY_TRANSLATIONS[langCtx.language] ? langCtx.language : 'en';

  const [language, setLanguage] = useState(initialLang);
  const [plainLanguage, setPlainLanguage] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(() => {
    if (typeof initialLowBandwidth === 'boolean') return initialLowBandwidth;
    try {
      return Boolean(typeof navigator !== 'undefined' && navigator.connection?.saveData);
    } catch {
      return false;
    }
  });
  const [isOnline, setIsOnline] = useState(() => {
    if (typeof initialOnline === 'boolean') return initialOnline;
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });

  const [consentGranted, setConsentGranted] = useState(() => getGigJourneyStorageConsent(storage));
  const savedWorkspace = useMemo(
    () => (consentGranted ? loadGigJourneyWorkspaceState({ storage }) : null),
    [consentGranted, storage]
  );

  const [selectedState, setSelectedState] = useState(
    () => savedWorkspace?.selectedState || initialState
  );
  const [selectedArrangement, setSelectedArrangement] = useState(
    () => savedWorkspace?.selectedArrangement || initialArrangement
  );
  const [selectedDistrict, setSelectedDistrict] = useState(
    () => savedWorkspace?.selectedDistrict || ''
  );
  const [evidenceStates, setEvidenceStates] = useState(
    () => savedWorkspace?.evidenceStates || {}
  );
  const [docStates, setDocStates] = useState(() => savedWorkspace?.docStates || {});
  const [timelineEntries, setTimelineEntries] = useState(
    () => savedWorkspace?.timelineEntries || []
  );
  const [sourceCorrectionDrafts, setSourceCorrectionDrafts] = useState(
    () => savedWorkspace?.sourceCorrectionDrafts || []
  );

  const [activeTab, setActiveTab] = useState('frameworks');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [glossaryFilter, setGlossaryFilter] = useState('');

  // Local form state for document readiness notes
  const [docNoteDrafts, setDocNoteDrafts] = useState({});

  // Local form state for manual status timeline
  const [tlStage, setTlStage] = useState('registration');
  const [tlStatus, setTlStatus] = useState('submitted');
  const [tlTitle, setTlTitle] = useState('');
  const [tlDate, setTlDate] = useState(referenceDate);
  const [tlPortal, setTlPortal] = useState('');
  const [tlMaskedRef, setTlMaskedRef] = useState('');
  const [tlRemarks, setTlRemarks] = useState('');
  const [reviewSchemeId, setReviewSchemeId] = useState('central_eshram_nduw');
  const [reviewIssueType, setReviewIssueType] = useState(SOURCE_REVIEW_ISSUE_TYPES.STALE_SOURCE);
  const [reviewSourceUrl, setReviewSourceUrl] = useState('');
  const [reviewNote, setReviewNote] = useState('');

  const tabRefs = useRef({});

  useEffect(() => {
    if (typeof initialOnline === 'boolean' || typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [initialOnline]);

  const copy = JOURNEY_TRANSLATIONS[language] || JOURNEY_TRANSLATIONS.en;

  const journeyView = useMemo(
    () =>
      buildStateJourneyView({
        state: selectedState,
        district: selectedDistrict,
        arrangement: selectedArrangement,
        referenceDate,
        schemes: customSchemes,
      }),
    [selectedState, selectedDistrict, selectedArrangement, referenceDate, customSchemes]
  );

  const evidenceChecklist = useMemo(
    () => buildEligibilityEvidenceChecklist(selectedArrangement, evidenceStates),
    [selectedArrangement, evidenceStates]
  );

  const applicableDocTemplates = useMemo(
    () => getApplicableDocumentTemplates(selectedArrangement),
    [selectedArrangement]
  );

  const docReadinessSummary = useMemo(
    () => summarizeDocumentReadiness(docStates, selectedArrangement),
    [docStates, selectedArrangement]
  );

  const sortedTimeline = useMemo(
    () => sortTimelineEntries(timelineEntries),
    [timelineEntries]
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableJourneySummary({
        state: selectedState,
        district: selectedDistrict,
        arrangement: selectedArrangement,
        docStates,
        evidenceStates,
        timelineEntries,
        referenceDate,
      }),
    [selectedState, selectedDistrict, selectedArrangement, docStates, evidenceStates, timelineEntries, referenceDate]
  );

  const filteredGlossary = useMemo(() => {
    const q = glossaryFilter.trim().toLowerCase();
    if (!q) return journeyView.glossary;
    return journeyView.glossary.filter(
      (item) =>
        item.term.toLowerCase().includes(q) || item.plainMeaning.toLowerCase().includes(q)
    );
  }, [glossaryFilter, journeyView.glossary]);

  const persistIfConsented = useCallback(
    (nextPartial) => {
      if (!consentGranted) return { saved: true };
      const payload = {
        selectedState: nextPartial.selectedState ?? selectedState,
        selectedDistrict: nextPartial.selectedDistrict ?? selectedDistrict,
        selectedArrangement: nextPartial.selectedArrangement ?? selectedArrangement,
        evidenceStates: nextPartial.evidenceStates ?? evidenceStates,
        docStates: nextPartial.docStates ?? docStates,
        timelineEntries: nextPartial.timelineEntries ?? timelineEntries,
        sourceCorrectionDrafts: nextPartial.sourceCorrectionDrafts ?? sourceCorrectionDrafts,
      };
      return saveGigJourneyWorkspaceState(payload, { storage });
    },
    [
      consentGranted,
      selectedState,
      selectedDistrict,
      selectedArrangement,
      evidenceStates,
      docStates,
      timelineEntries,
      sourceCorrectionDrafts,
      storage,
    ]
  );

  const handleToggleConsent = () => {
    setErrorMessage('');
    if (!consentGranted) {
      const res = setGigJourneyStorageConsent(true, storage);
      if (res.consentGranted) {
        setConsentGranted(true);
        saveGigJourneyWorkspaceState(
          {
            selectedState,
            selectedDistrict,
            selectedArrangement,
            evidenceStates,
            docStates,
            timelineEntries,
            sourceCorrectionDrafts,
          },
          { storage }
        );
        setStatusMessage('Local-only draft storage enabled. Your drafts remain on this device only.');
      }
    } else {
      clearGigJourneyWorkspaceState({ storage });
      setConsentGranted(false);
      setEvidenceStates({});
      setDocStates({});
      setTimelineEntries([]);
      setSourceCorrectionDrafts([]);
      setDocNoteDrafts({});
      setSelectedDistrict('');
      setReviewSourceUrl('');
      setReviewNote('');
      setStatusMessage('Consent withdrawn and all local-only drafts purged from this browser.');
    }
  };

  const handleStateChange = (nextState) => {
    setSelectedState(nextState);
    setReviewSchemeId('central_eshram_nduw');
    persistIfConsented({ selectedState: nextState });
  };

  const handleDistrictChange = (nextDistrict) => {
    const normalizedDistrict = nextDistrict.slice(0, 80);
    const safeDistrict = validateNoCredentialsOrSensitivePII({ district: normalizedDistrict });
    if (!safeDistrict.safe) {
      setErrorMessage('Use this field for a district name only. Do not enter personal, contact, or identity details.');
      return;
    }
    setErrorMessage('');
    setSelectedDistrict(normalizedDistrict);
    persistIfConsented({ selectedDistrict: normalizedDistrict });
  };

  const handleArrangementChange = (nextArrangement) => {
    setSelectedArrangement(nextArrangement);
    persistIfConsented({ selectedArrangement: nextArrangement });
  };

  const handleEvidenceStatusChange = (itemId, status) => {
    const nextEvidence = { ...evidenceStates, [itemId]: status };
    setEvidenceStates(nextEvidence);
    persistIfConsented({ evidenceStates: nextEvidence });
  };

  const handleDocumentUpdate = (docId, status, noteOverride) => {
    setErrorMessage('');
    const note = noteOverride !== undefined ? noteOverride : docNoteDrafts[docId] ?? docStates[docId]?.note ?? '';
    const validated = validateDocumentReadinessUpdate({ status, note });
    if (!validated.ok) {
      setErrorMessage(validated.error);
      return;
    }
    const nextDocs = { ...docStates, [docId]: validated.value };
    setDocStates(nextDocs);
    const saveRes = persistIfConsented({ docStates: nextDocs });
    if (!saveRes.saved) {
      setErrorMessage(`Could not save locally: ${saveRes.reason}`);
      return;
    }
    setStatusMessage('Document readiness item updated locally.');
  };

  const handleAddTimelineEntry = (event) => {
    event.preventDefault();
    setErrorMessage('');
    const created = createTimelineEntry({
      stage: tlStage,
      status: tlStatus,
      title: tlTitle,
      date: tlDate,
      portalOrOffice: tlPortal,
      maskedRef: tlMaskedRef,
      remarks: tlRemarks,
    });
    if (!created.ok) {
      setErrorMessage(created.error);
      return;
    }
    const nextTimeline = [...timelineEntries, created.entry];
    const saveRes = persistIfConsented({ timelineEntries: nextTimeline });
    if (!saveRes.saved) {
      setErrorMessage(`Could not save timeline entry: ${saveRes.reason}`);
      return;
    }
    setTimelineEntries(nextTimeline);
    setTlTitle('');
    setTlPortal('');
    setTlMaskedRef('');
    setTlRemarks('');
    setStatusMessage('Timeline milestone added.');
  };

  const handleManualTimelineStatusChange = (entryId, nextStatus) => {
    setErrorMessage('');
    const updated = updateTimelineEntry(timelineEntries, entryId, { status: nextStatus });
    if (!updated.ok) {
      setErrorMessage(updated.error);
      return;
    }
    const saveRes = persistIfConsented({ timelineEntries: updated.entries });
    if (!saveRes.saved) {
      setErrorMessage(`Could not persist status change: ${saveRes.reason}`);
      return;
    }
    setTimelineEntries(updated.entries);
    setStatusMessage('Timeline status updated manually.');
  };

  const handleDeleteTimelineEntry = (entryId) => {
    const nextTimeline = timelineEntries.filter((t) => t.id !== entryId);
    setTimelineEntries(nextTimeline);
    persistIfConsented({ timelineEntries: nextTimeline });
    setStatusMessage('Timeline entry removed.');
  };

  const handleAddSourceCorrectionDraft = (event) => {
    event.preventDefault();
    setErrorMessage('');
    const created = createSourceCorrectionDraft(
      {
        schemeId: reviewSchemeId,
        state: selectedState,
        district: selectedDistrict,
        issueType: reviewIssueType,
        sourceUrl: reviewSourceUrl,
        note: reviewNote,
      },
      sourceCorrectionDrafts
    );
    if (!created.ok) {
      setErrorMessage(created.error);
      return;
    }
    if (created.duplicate) {
      setStatusMessage('An equivalent source review draft is already on this device.');
      return;
    }
    const nextDrafts = [...sourceCorrectionDrafts, created.entry];
    const saveRes = persistIfConsented({ sourceCorrectionDrafts: nextDrafts });
    if (!saveRes.saved) {
      setErrorMessage(`Could not save source review draft: ${saveRes.reason}`);
      return;
    }
    setSourceCorrectionDrafts(nextDrafts);
    setReviewSourceUrl('');
    setReviewNote('');
    setStatusMessage('Source review draft added locally. It has not been submitted.');
  };

  const handleDeleteSourceCorrectionDraft = (draftId) => {
    const nextDrafts = sourceCorrectionDrafts.filter((draft) => draft.id !== draftId);
    setSourceCorrectionDrafts(nextDrafts);
    persistIfConsented({ sourceCorrectionDrafts: nextDrafts });
    setStatusMessage('Source review draft removed from this workspace.');
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_IDS.length - 1;
    if (nextIdx === null) return;
    event.preventDefault();
    const nextId = TAB_IDS[nextIdx];
    setActiveTab(nextId);
    tabRefs.current[nextId]?.focus();
  };

  const tabLabels = {
    frameworks: copy.tabFrameworks,
    stages_evidence: copy.tabStagesEvidence,
    readiness_timeline: copy.tabReadinessTimeline,
    summary_glossary: copy.tabSummaryGlossary,
    source_review: copy.tabSourceReview,
  };
  const sourceReviewOptions = [...journeyView.centralSchemes, ...journeyView.stateSchemes];

  return (
    <section
      className={`gwj-page ${lowBandwidth ? 'gwj-page--low-bandwidth' : ''}`}
      aria-labelledby="gwj-page-title"
    >
      <div className="gwj-container">
        <header className="gwj-header">
          <span className="gwj-eyebrow">{copy.eyebrow}</span>
          <h1 id="gwj-page-title">{copy.title}</h1>
          <p className="gwj-subtitle">{copy.subtitle}</p>
          <a href={`/learn/gig-worker-welfare?state=${encodeURIComponent(selectedState)}`}>
            Compare welfare sources, contributions and grievance contacts
          </a>

          <div className="gwj-toolbar" role="region" aria-label="Display and accessibility settings">
            <span
              className={`gwj-net-badge ${isOnline ? 'gwj-net-online' : 'gwj-net-offline'}`}
              data-testid="network-status-badge"
            >
              {isOnline ? copy.onlineBadge : copy.offlineBadge}
            </span>

            {lowBandwidth && (
              <span className="gwj-badge gwj-badge--active" data-testid="low-bandwidth-indicator">
                Low-Bandwidth Mode Active
              </span>
            )}

            <label className="gwj-control-group">
              <span>{copy.languageLabel}</span>
              <select
                aria-label={copy.languageLabel}
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="gwj-control-group">
              <input
                type="checkbox"
                checked={plainLanguage}
                onChange={(e) => setPlainLanguage(e.target.checked)}
                aria-label={copy.plainLanguageLabel}
              />
              <span>{copy.plainLanguageLabel}</span>
            </label>

            <label className="gwj-control-group">
              <input
                type="checkbox"
                checked={lowBandwidth}
                onChange={(e) => setLowBandwidth(e.target.checked)}
                aria-label={copy.lowBandwidthLabel}
              />
              <span>{copy.lowBandwidthLabel}</span>
            </label>
          </div>
        </header>

        <div className="gwj-alert gwj-alert--guardrail" role="note" data-testid="non-determination-banner">
          {NON_DETERMINATION_NOTICE}
        </div>
        <div className="gwj-alert gwj-alert--privacy" role="note" data-testid="privacy-guardrail-banner">
          {PRIVACY_GUARDRAIL_NOTICE}
        </div>

        {(statusMessage || errorMessage) && (
          <div
            className={`gwj-alert ${errorMessage ? 'gwj-alert--error' : 'gwj-alert--info'}`}
            role={errorMessage ? 'alert' : 'status'}
            aria-live="polite"
          >
            {errorMessage || statusMessage}
          </div>
        )}

        <div className="gwj-scope-bar" role="region" aria-label="State and work arrangement selection">
          <div className="gwj-field">
            <label htmlFor="gwj-state-select">{copy.stateLabel}</label>
            <select
              id="gwj-state-select"
              aria-label={copy.stateLabel}
              value={selectedState}
              onChange={(e) => handleStateChange(e.target.value)}
            >
              {INDIAN_STATES_AND_UTS.map((stateName) => (
                <option key={stateName} value={stateName}>
                  {stateName}
                </option>
              ))}
            </select>
          </div>

          <div className="gwj-field">
            <label htmlFor="gwj-district-input">{copy.districtLabel}</label>
            <input
              id="gwj-district-input"
              type="text"
              value={selectedDistrict}
              maxLength={80}
              aria-describedby="gwj-district-hint"
              placeholder={copy.districtPlaceholder}
              onChange={(e) => handleDistrictChange(e.target.value)}
            />
            <small id="gwj-district-hint">{copy.districtHint}</small>
          </div>

          <fieldset className="gwj-arrangement-fieldset">
            <legend>{copy.arrangementLabel}</legend>
            <div className="gwj-arrangement-options" role="radiogroup" aria-label={copy.arrangementLabel}>
              {Object.values(WORK_ARRANGEMENTS).map((arr) => (
                <label
                  key={arr.id}
                  className={`gwj-arrangement-option ${
                    selectedArrangement === arr.id ? 'gwj-arrangement-option--selected' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="gwj-work-arrangement"
                    value={arr.id}
                    checked={selectedArrangement === arr.id}
                    onChange={() => handleArrangementChange(arr.id)}
                  />
                  <span>{arr.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <article className="gwj-arrangement-card" data-testid="arrangement-path-card">
          <h2>Pathway Focus: {journeyView.arrangementPath.label}</h2>
          <p>
            {plainLanguage
              ? journeyView.arrangementPath.plainSummary
              : journeyView.arrangementPath.summary}
          </p>
          <p>
            <strong>Recommended Pathway Focus:</strong>{' '}
            {journeyView.arrangementPath.registrationFocus}
          </p>
          <ul>
            {journeyView.arrangementPath.boundaryNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </article>

        <div className="gwj-tablist" role="tablist" aria-label="Journey sections">
          {TAB_IDS.map((tabId, idx) => {
            const selected = activeTab === tabId;
            return (
              <button
                key={tabId}
                id={`gwj-tab-${tabId}`}
                ref={(el) => {
                  tabRefs.current[tabId] = el;
                }}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`gwj-panel-${tabId}`}
                tabIndex={selected ? 0 : -1}
                className={`gwj-tab ${selected ? 'gwj-tab--active' : ''}`}
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tabLabels[tabId]}
              </button>
            );
          })}
        </div>

        {activeTab === 'frameworks' && (
          <div
            id="gwj-panel-frameworks"
            role="tabpanel"
            aria-labelledby="gwj-tab-frameworks"
            className="gwj-panel"
          >
            <div
              className={`gwj-alert ${
                journeyView.hasActiveVerifiedStateScheme ? 'gwj-alert--info' : 'gwj-alert--warning'
              }`}
              data-testid="state-coverage-gap"
            >
              <h2>
                State Coverage Status ({journeyView.state}): {journeyView.stateCoverageGap.status}
              </h2>
              <p>{journeyView.stateCoverageGap.gapMessage}</p>
              <p>
                Official State Labour Directory:{' '}
                <a
                  href={journeyView.stateCoverageGap.labourDeptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {journeyView.stateCoverageGap.labourDeptUrl}
                </a>
              </p>
            </div>

            {journeyView.staleSourceWarnings.length > 0 && (
              <div className="gwj-alert gwj-alert--warning" data-testid="stale-source-warnings">
                <h3>Stale or Unverified Source Warnings</h3>
                <ul>
                  {journeyView.staleSourceWarnings.map((w) => (
                    <li key={w.schemeId}>
                      <strong>{w.sourceStatus}:</strong> {w.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <section aria-labelledby="gwj-central-heading" data-testid="central-schemes-list">
              <h2 id="gwj-central-heading">Central Framework (All-India Statutory Provisions)</h2>
              <div className="gwj-cards-grid">
                {journeyView.centralSchemes.map((s) => renderSchemeCard(s, plainLanguage))}
              </div>
            </section>

            <section aria-labelledby="gwj-state-heading" data-testid="state-schemes-list">
              <h2 id="gwj-state-heading">State-Specific Implementation ({journeyView.state})</h2>
              {journeyView.stateSchemes.length === 0 ? (
                <div className="gwj-card gwj-card--warn">
                  <p>
                    No notified state-specific gig worker welfare board or scheme is verified in
                    our catalog for <strong>{journeyView.state}</strong>. Use the Central e-Shram
                    pathway above and verify directly with your State Labour Department.
                  </p>
                </div>
              ) : (
                <div className="gwj-cards-grid">
                  {journeyView.stateSchemes.map((s) => renderSchemeCard(s, plainLanguage))}
                </div>
              )}
            </section>

            <section aria-labelledby="gwj-compare-heading" data-testid="gov-vs-platform-table">
              <h2 id="gwj-compare-heading">
                Statutory Social Security vs. Private Platform Perks
              </h2>
              <div className="gwj-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Dimension</th>
                      <th scope="col">Government Statutory Welfare</th>
                      <th scope="col">Private Platform Perks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {journeyView.governmentVsPlatformComparison.map((row) => (
                      <tr key={row.dimension}>
                        <th scope="row">{row.dimension}</th>
                        <td>{row.governmentStatutory}</td>
                        <td>{row.privatePlatformPerk}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'stages_evidence' && (
          <div
            id="gwj-panel-stages_evidence"
            role="tabpanel"
            aria-labelledby="gwj-tab-stages_evidence"
            className="gwj-panel"
          >
            <section aria-labelledby="gwj-stages-heading" data-testid="journey-stages-list">
              <h2 id="gwj-stages-heading">
                4-Stage Guided Lifecycle ({journeyView.arrangementPath.label})
              </h2>
              <div className="gwj-cards-grid">
                {journeyView.stages.map((stage) => (
                  <article key={stage.id} className="gwj-card" data-testid={`stage-card-${stage.id}`}>
                    <span className="gwj-badge gwj-badge--tier">Stage {stage.stepNumber}</span>
                    <h3>{plainLanguage ? stage.plainTitle : stage.title}</h3>
                    <p>{stage.purpose}</p>
                    <p className="gwj-arrangement-tip">
                      <strong>For {journeyView.arrangementPath.shortLabel} Workers:</strong>{' '}
                      {stage.arrangementTip}
                    </p>
                    <ul>
                      {stage.actions.map((action) => (
                        <li key={action}>{action}</li>
                      ))}
                    </ul>
                    <p>
                      Official Reference:{' '}
                      <a href={stage.officialSourceUrl} target="_blank" rel="noopener noreferrer">
                        {stage.officialSourceLabel}
                      </a>
                    </p>
                  </article>
                ))}
              </div>
            </section>

            <section
              aria-labelledby="gwj-evidence-heading"
              data-testid="eligibility-evidence-checklist"
            >
              <h2 id="gwj-evidence-heading">
                Eligibility Evidence Checklist (Preparation Only — Does Not Decide Eligibility)
              </h2>
              <div className="gwj-alert gwj-alert--info">
                <strong>Legal Eligibility Decision:</strong> {evidenceChecklist.legalEligibilityDecision}{' '}
                — {evidenceChecklist.nonDeterminationNotice}
              </div>

              <div className="gwj-checklist-stack">
                {evidenceChecklist.items.map((item) => (
                  <div key={item.id} className="gwj-checklist-item">
                    <div className="gwj-checklist-main">
                      <h3>{item.title}</h3>
                      <p>{item.whyNeeded}</p>
                      <p className="gwj-caveat">
                        <strong>Caveat:</strong> {item.officialCaveat}
                      </p>
                    </div>
                    <label className="gwj-control-group">
                      <span>Preparation Status</span>
                      <select
                        aria-label={`Evidence status for ${item.title}`}
                        value={evidenceStates[item.id] || 'pending'}
                        onChange={(e) => handleEvidenceStatusChange(item.id, e.target.value)}
                      >
                        <option value="pending">Pending Review</option>
                        <option value="gathered">Evidence Ready Offline</option>
                        <option value="needs_check">Needs Authority Verification</option>
                      </select>
                    </label>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'readiness_timeline' && (
          <div
            id="gwj-panel-readiness_timeline"
            role="tabpanel"
            aria-labelledby="gwj-tab-readiness_timeline"
            className="gwj-panel"
          >
            <div className="gwj-consent-box" data-testid="local-storage-consent">
              <div>
                <h2>Local-Only Draft Storage</h2>
                <p>
                  {consentGranted
                    ? 'Enabled: Document readiness and manual timeline entries save only in your browser localStorage.'
                    : 'Off by default: Enable opt-in consent to persist your document readiness and timeline drafts locally on this device.'}
                </p>
              </div>
              <button type="button" className="gwj-btn" onClick={handleToggleConsent}>
                {consentGranted
                  ? 'Withdraw Consent & Purge Drafts'
                  : 'Enable Local-Only Draft Storage'}
              </button>
            </div>

            <section
              aria-labelledby="gwj-doc-readiness-heading"
              data-testid="document-readiness-workspace"
            >
              <h2 id="gwj-doc-readiness-heading">
                Document Readiness Workspace ({docReadinessSummary.ready}/{docReadinessSummary.total}{' '}
                Ready)
              </h2>
              <p className="gwj-subtitle">
                Track readiness status and non-PII prep reminders only. No file uploads or raw
                identity numbers are accepted.
              </p>

              <div className="gwj-checklist-stack">
                {applicableDocTemplates.map((doc) => {
                  const current = docStates[doc.id] || {
                    status: DOCUMENT_READINESS_STATUS.MISSING,
                    note: '',
                  };
                  const noteDraft =
                    docNoteDrafts[doc.id] !== undefined ? docNoteDrafts[doc.id] : current.note;
                  return (
                    <div key={doc.id} className="gwj-doc-row" data-testid={`doc-row-${doc.id}`}>
                      <div className="gwj-doc-info">
                        <h3>{doc.label}</h3>
                        <p className="gwj-caveat">
                          Stage: <strong>{doc.stage}</strong> — {doc.privacyReminder}
                        </p>
                      </div>
                      <div className="gwj-doc-controls">
                        <label>
                          <span>Readiness</span>
                          <select
                            aria-label={`Readiness status for ${doc.label}`}
                            value={current.status}
                            onChange={(e) => handleDocumentUpdate(doc.id, e.target.value)}
                          >
                            <option value={DOCUMENT_READINESS_STATUS.MISSING}>Missing</option>
                            <option value={DOCUMENT_READINESS_STATUS.NEEDS_CORRECTION}>
                              Needs Correction
                            </option>
                            <option value={DOCUMENT_READINESS_STATUS.READY}>Ready</option>
                            <option value={DOCUMENT_READINESS_STATUS.NOT_APPLICABLE}>
                              Not Applicable
                            </option>
                          </select>
                        </label>
                        <label>
                          <span>Non-PII Reminder Note</span>
                          <input
                            type="text"
                            aria-label={`Note for ${doc.label}`}
                            value={noteDraft}
                            placeholder="e.g. Verified branch DBT seeding"
                            onChange={(e) =>
                              setDocNoteDrafts((prev) => ({ ...prev, [doc.id]: e.target.value }))
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="gwj-btn gwj-btn--sm"
                          onClick={() => handleDocumentUpdate(doc.id, current.status, noteDraft)}
                        >
                          Save Note
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section
              aria-labelledby="gwj-timeline-heading"
              data-testid="manual-status-timeline"
            >
              <h2 id="gwj-timeline-heading">Transparent Manual Status Timeline</h2>
              <form className="gwj-timeline-form" onSubmit={handleAddTimelineEntry}>
                <div className="gwj-form-grid">
                  <label>
                    <span>Stage</span>
                    <select
                      aria-label="Timeline stage"
                      value={tlStage}
                      onChange={(e) => setTlStage(e.target.value)}
                    >
                      <option value="registration">Registration</option>
                      <option value="correction">Correction</option>
                      <option value="renewal">Renewal</option>
                      <option value="grievance">Grievance</option>
                    </select>
                  </label>
                  <label>
                    <span>Status</span>
                    <select
                      aria-label="Timeline status"
                      value={tlStatus}
                      onChange={(e) => setTlStatus(e.target.value)}
                    >
                      {TIMELINE_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Date</span>
                    <input
                      type="date"
                      aria-label="Timeline date"
                      value={tlDate}
                      onChange={(e) => setTlDate(e.target.value)}
                    />
                  </label>
                  <label>
                    <span>Milestone Title</span>
                    <input
                      type="text"
                      aria-label="Milestone title"
                      value={tlTitle}
                      placeholder="e.g. Submitted e-Shram registration"
                      onChange={(e) => setTlTitle(e.target.value)}
                    />
                  </label>
                  <label>
                    <span>Portal / Office</span>
                    <input
                      type="text"
                      aria-label="Portal or office"
                      value={tlPortal}
                      placeholder="e.g. eshram.gov.in / Labour Office"
                      onChange={(e) => setTlPortal(e.target.value)}
                    />
                  </label>
                  <label>
                    <span>Masked Receipt / Docket Ref</span>
                    <input
                      type="text"
                      aria-label="Masked receipt reference"
                      value={tlMaskedRef}
                      placeholder="e.g. ESHRAM-XXXX-891"
                      onChange={(e) => setTlMaskedRef(e.target.value)}
                    />
                  </label>
                </div>
                <label className="gwj-full-width">
                  <span>Remarks (No Aadhaar, phone, OTP, or password)</span>
                  <textarea
                    rows={2}
                    aria-label="Timeline remarks"
                    value={tlRemarks}
                    placeholder="e.g. Acknowledgement slip printed; waiting for state verification"
                    onChange={(e) => setTlRemarks(e.target.value)}
                  />
                </label>
                <button type="submit" className="gwj-btn">
                  Add Timeline Milestone
                </button>
              </form>

              {sortedTimeline.length === 0 ? (
                <p className="gwj-empty">
                  No timeline entries yet. Add your registration, correction, renewal, or grievance
                  milestones above and update their status manually as your case progresses.
                </p>
              ) : (
                <ol className="gwj-timeline-list" data-testid="timeline-entries-list">
                  {sortedTimeline.map((entry) => (
                    <li key={entry.id} className="gwj-timeline-item">
                      <div className="gwj-timeline-header">
                        <span className="gwj-badge gwj-badge--tier">{entry.stage}</span>
                        <strong>{entry.date}</strong>
                        <span>{entry.title}</span>
                      </div>
                      <div className="gwj-timeline-meta">
                        {entry.portalOrOffice && <span>Portal/Office: {entry.portalOrOffice}</span>}
                        {entry.maskedRef && <span>Ref: {entry.maskedRef}</span>}
                        {entry.remarks && <span>Remarks: {entry.remarks}</span>}
                      </div>
                      <div className="gwj-timeline-actions">
                        <label>
                          <span>Update Status</span>
                          <select
                            aria-label={`Update status for ${entry.title}`}
                            value={entry.status}
                            onChange={(e) =>
                              handleManualTimelineStatusChange(entry.id, e.target.value)
                            }
                          >
                            {TIMELINE_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="button"
                          className="gwj-btn gwj-btn--sm gwj-btn--danger"
                          onClick={() => handleDeleteTimelineEntry(entry.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        )}

        {activeTab === 'summary_glossary' && (
          <div
            id="gwj-panel-summary_glossary"
            role="tabpanel"
            aria-labelledby="gwj-tab-summary_glossary"
            className="gwj-panel"
          >
            <section aria-labelledby="gwj-summary-heading" data-testid="printable-journey-summary">
              <div className="gwj-summary-actions">
                <h2 id="gwj-summary-heading">Printable Journey Summary</h2>
                <div className="gwj-btn-row">
                  <button
                    type="button"
                    className="gwj-btn"
                    onClick={() => typeof window !== 'undefined' && window.print()}
                  >
                    Print Summary
                  </button>
                  <button
                    type="button"
                    className="gwj-btn gwj-btn--sm"
                    onClick={() =>
                      triggerDownload(
                        'gig-worker-journey-summary.md',
                        exportJourneySummaryMarkdown(printableSummary),
                        'text/markdown'
                      )
                    }
                  >
                    Download Markdown
                  </button>
                  <button
                    type="button"
                    className="gwj-btn gwj-btn--sm"
                    onClick={() =>
                      triggerDownload(
                        'gig-worker-journey-summary.json',
                        exportJourneySummaryJson(printableSummary),
                        'application/json'
                      )
                    }
                  >
                    Download JSON
                  </button>
                </div>
              </div>

              <div className="gwj-card">
                <p>
                  <strong>State:</strong> {printableSummary.state} |{' '}
                  <strong>District context:</strong> {printableSummary.district || 'Not provided'} |{' '}
                  <strong>Arrangement:</strong> {printableSummary.arrangementLabel} |{' '}
                  <strong>Coverage Status:</strong> {printableSummary.stateCoverageGap.status}
                </p>
                <p>
                  <strong>Document Readiness:</strong>{' '}
                  {printableSummary.documentReadiness.summary.ready}/
                  {printableSummary.documentReadiness.summary.total} ready
                </p>
                <p>
                  <strong>Recorded Timeline Entries:</strong> {printableSummary.timeline.length}
                </p>
                {printableSummary.timeline.length > 0 && (
                  <ul>
                    {printableSummary.timeline.map((item) => (
                      <li key={item.id}>
                        {item.date} — {item.stage} ({item.status}): {item.title}
                        {item.maskedRef ? ` [${item.maskedRef}]` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            <section aria-labelledby="gwj-glossary-heading" data-testid="glossary-list">
              <h2 id="gwj-glossary-heading">Plain-Language Social Security Glossary</h2>
              <label className="gwj-control-group">
                <span>Filter Glossary</span>
                <input
                  type="search"
                  aria-label="Filter glossary terms"
                  value={glossaryFilter}
                  placeholder="Search terms e.g. cess, e-Shram, draft..."
                  onChange={(e) => setGlossaryFilter(e.target.value)}
                />
              </label>
              <dl className="gwj-glossary-grid">
                {filteredGlossary.map((entry) => (
                  <div key={entry.term} className="gwj-card">
                    <dt>{entry.term}</dt>
                    <dd>{entry.plainMeaning}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        )}

        {activeTab === 'source_review' && (
          <div
            id="gwj-panel-source_review"
            role="tabpanel"
            aria-labelledby="gwj-tab-source_review"
            className="gwj-panel"
          >
            <section aria-labelledby="gwj-source-review-heading" data-testid="source-review-workspace">
              <h2 id="gwj-source-review-heading">{copy.sourceReviewTitle}</h2>
              <p>{copy.sourceReviewIntro}</p>
              <div className="gwj-alert gwj-alert--warning" role="note">
                {copy.sourceReviewLocalOnly} The guide has no review submission integration; a draft is not evidence that anyone received or reviewed it.
              </div>

              <form className="gwj-timeline-form" onSubmit={handleAddSourceCorrectionDraft}>
                <div className="gwj-form-grid">
                  <label>
                    {copy.sourceReviewScheme}
                    <select
                      value={reviewSchemeId}
                      onChange={(e) => setReviewSchemeId(e.target.value)}
                      aria-label={copy.sourceReviewScheme}
                    >
                      {sourceReviewOptions.map((scheme) => (
                        <option key={scheme.id} value={scheme.id}>
                          {scheme.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {copy.sourceReviewType}
                    <select
                      value={reviewIssueType}
                      onChange={(e) => setReviewIssueType(e.target.value)}
                      aria-label={copy.sourceReviewType}
                    >
                      {Object.values(SOURCE_REVIEW_ISSUE_TYPES).map((issueType) => (
                        <option key={issueType} value={issueType}>
                          {copy.sourceReviewIssueLabels[issueType]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {copy.sourceReviewUrl}
                    <input
                      type="url"
                      value={reviewSourceUrl}
                      onChange={(e) => setReviewSourceUrl(e.target.value)}
                      aria-label={copy.sourceReviewUrl}
                    />
                  </label>
                </div>
                <label className="gwj-full-width">
                  {copy.sourceReviewNote}
                  <textarea
                    value={reviewNote}
                    maxLength={600}
                    onChange={(e) => setReviewNote(e.target.value)}
                    aria-label={copy.sourceReviewNote}
                    rows={3}
                  />
                </label>
                <div className="gwj-btn-row">
                  <button type="submit" className="gwj-btn">
                    {copy.sourceReviewSave}
                  </button>
                  <button
                    type="button"
                    className="gwj-btn gwj-btn--sm"
                    onClick={() =>
                      triggerDownload(
                        'gig-worker-source-review-drafts.json',
                        exportSourceCorrectionDraftsJson(sourceCorrectionDrafts),
                        'application/json'
                      )
                    }
                  >
                    {copy.sourceReviewExport}
                  </button>
                </div>
              </form>

              <ul className="gwj-timeline-list" data-testid="source-review-queue">
                {sourceCorrectionDrafts.length === 0 ? (
                  <li className="gwj-empty">{copy.sourceReviewEmpty}</li>
                ) : sourceCorrectionDrafts.map((draft) => (
                  <li key={draft.id} className="gwj-timeline-item">
                    <div className="gwj-timeline-header">
                      <strong>{copy.sourceReviewIssueLabels[draft.issueType] || draft.issueType}</strong>
                      <span className="gwj-badge gwj-badge--caution">{copy.sourceReviewNotSubmitted}</span>
                    </div>
                    <p>
                      {draft.state}{draft.district ? ` / ${draft.district}` : ''} ·{' '}
                      {sourceReviewOptions.find((scheme) => scheme.id === draft.schemeId)?.title || draft.schemeId}
                    </p>
                    {draft.sourceUrl && (
                      <p>
                        <a href={draft.sourceUrl} target="_blank" rel="noopener noreferrer">
                          {draft.sourceUrl}
                        </a>
                      </p>
                    )}
                    {draft.note && <p>{draft.note}</p>}
                    <button
                      type="button"
                      className="gwj-btn gwj-btn--sm gwj-btn--danger"
                      onClick={() => handleDeleteSourceCorrectionDraft(draft.id)}
                    >
                      {copy.sourceReviewRemove}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </div>
    </section>
  );
}
