import { useCallback, useContext, useMemo, useRef, useState } from 'react';
import {
  EDUCATIONAL_DISCLAIMER_NOTICE,
  EVIDENCE_CHECKLISTS,
  FRA_CLAIM_STAGES,
  FRA_CLAIM_TYPES,
  HEARING_BODIES,
  INDIAN_STATES_AND_UTS,
  MINUTES_AND_RESOLUTION_TEMPLATES,
  OBJECTION_STATUSES,
  PRIVACY_DEFAULT_NOTICE,
  SUBMISSION_STATUSES,
  WORKSPACE_ROLES,
  WORKSPACE_TRANSLATIONS,
  SOURCE_FRESHNESS_THRESHOLDS,
  SOURCE_SCHEMA_VERSION,
} from '../data/forestRightsWorkspaceData';
import {
  checkWorkspaceAccess,
  evaluateEvidenceCompleteness,
  exportWorkspaceJson,
  exportWorkspaceMarkdown,
  ForestRightsWorkspaceStore,
  fraWorkspaceStore,
  getStateLanguageHook,
  getVerifiedReferences,
  redactExportBundle,
  searchGlossaryTerms,
  searchSourceRecords,
  resetSourceRecordSort,
} from '../services/forestRightsWorkspaceService';
import {
  clearFraWorkspaceState,
  getFraWorkspaceStorageConsent,
  loadFraWorkspaceState,
  saveFraWorkspaceState,
  setFraWorkspaceStorageConsent,
} from '../services/forestRightsWorkspaceStorage';
import { LanguageContext } from '../context/LanguageContext';
import { useOptionalAuth } from '../context/AuthContext';
import './ForestRightsWorkspacePage.css';

const TAB_IDS = ['stages', 'checklists', 'templates', 'tracker', 'consent', 'glossary'];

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
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(href);
}

export default function ForestRightsWorkspacePage({
  store: propStore,
  storage = browserStorage(),
  initialRole = 'COMMUNITY_MEMBER',
  initialState = 'Odisha',
  initialOnline = typeof navigator !== 'undefined' ? navigator.onLine : true,
  initialLowBandwidth = false,
  initialError = '',
}) {
  const store = useMemo(() => propStore || fraWorkspaceStore || new ForestRightsWorkspaceStore(), [propStore]);
  const langContext = useContext(LanguageContext);
  const auth = useOptionalAuth();
  const actorId = auth?.user?.id || auth?.user?.email || 'community_local_actor';

  const [localLang, setLocalLang] = useState(
    WORKSPACE_TRANSLATIONS[langContext?.language] ? langContext.language : 'en'
  );
  const [plainLanguage, setPlainLanguage] = useState(Boolean(langContext?.isPlainLanguage));
  const activeLang = WORKSPACE_TRANSLATIONS[localLang] ? localLang : 'en';
  const copy = WORKSPACE_TRANSLATIONS[activeLang] || WORKSPACE_TRANSLATIONS.en;

  const [activeRole, setActiveRole] = useState(WORKSPACE_ROLES[initialRole] ? initialRole : 'COMMUNITY_MEMBER');
  const [selectedState, setSelectedState] = useState(initialState);
  const [isOnline] = useState(initialOnline);
  const [lowBandwidth, setLowBandwidth] = useState(() => {
    if (initialLowBandwidth || !initialOnline) return true;
    if (typeof navigator !== 'undefined' && navigator.connection?.saveData) return true;
    return false;
  });

  const [activeTab, setActiveTab] = useState('stages');
  const tabRefs = useRef({});
  const [liveStatus, setLiveStatus] = useState('');
  const [errorBanner, setErrorBanner] = useState(initialError);

  const [storageConsent, setStorageConsentState] = useState(() =>
    getFraWorkspaceStorageConsent(storage, actorId)
  );
  const [savedState] = useState(() => loadFraWorkspaceState({ storage, actorId }));
  const [checklistProgress, setChecklistProgress] = useState(
    () => savedState?.checklistProgress || { IFR: [], CR: [], CFR: [] }
  );
  const [activeClaimType, setActiveClaimType] = useState('IFR');
  const [storeVersion, setStoreVersion] = useState(0);
  const bumpStore = useCallback(() => setStoreVersion((v) => v + 1), []);

  // Minutes / Resolution form
  const [templateId, setTemplateId] = useState(MINUTES_AND_RESOLUTION_TEMPLATES[0].id);
  const [gramSabhaCode, setGramSabhaCode] = useState('');
  const [meetingDate, setMeetingDate] = useState('2026-12-19');
  const [quorumCount, setQuorumCount] = useState('24');
  const [womenPresentCount, setWomenPresentCount] = useState('10');
  const [claimantNameDraft, setClaimantNameDraft] = useState('');
  const [mapReferenceDraft, setMapReferenceDraft] = useState('');
  const [communityEvidenceDraft, setCommunityEvidenceDraft] = useState('');
  const [resolutionText, setResolutionText] = useState('');

  // Tracker forms
  const [objectionCode, setObjectionCode] = useState('');
  const [objectionSummary, setObjectionSummary] = useState('');
  const [objectionHearingDate, setObjectionHearingDate] = useState('');
  const [hearingBody, setHearingBody] = useState('GRAM_SABHA_FRC');
  const [hearingDate, setHearingDate] = useState('');
  const [hearingSummary, setHearingSummary] = useState('');
  const [submissionBody, setSubmissionBody] = useState('GRAM_SABHA_FRC');
  const [submissionDate, setSubmissionDate] = useState('2026-12-19');
  const [submissionAckRef, setSubmissionAckRef] = useState('');
  const [submissionStatus, setSubmissionStatus] = useState('SUBMITTED_TO_FRC');

  // Glossary & Export state
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [communityExportConsent, setCommunityExportConsent] = useState(false);
  const [exportPreviewText, setExportPreviewText] = useState('');

  // Source records search and filter state
  const [sourceQuery, setSourceQuery] = useState('');
  const [sourceFilters, setSourceFilters] = useState({ status: 'all', recordType: 'all', jurisdiction: 'all' });
  const [sourceRecords, setSourceRecords] = useState([]);
  const [sourceStaleWarning, setSourceStaleWarning] = useState('');

  const persistSnapshot = useCallback(
    (nextChecklist = checklistProgress) => {
      if (!storageConsent) return;
      const snap = store.snapshot();
      saveFraWorkspaceState(
        {
          checklistProgress: nextChecklist,
          ...snap,
        },
        { storage, actorId }
      );
    },
    [actorId, checklistProgress, storage, storageConsent, store]
  );

  const stateHook = useMemo(() => getStateLanguageHook(selectedState), [selectedState]);
  const verifiedReferences = useMemo(() => getVerifiedReferences(), []);
  const glossaryItems = useMemo(() => searchGlossaryTerms(glossaryQuery), [glossaryQuery]);
  const sourceStaleRef = useMemo(() => {
    const { records, results } = searchSourceRecords(sourceQuery, sourceFilters);
    setSourceRecords(results);
    // Check if any records are stale and update warning
    if (results.length > 0) {
      const staleResults = results.filter(
        (r) => r.status !== 'APPROVED' && r.staleWarning
      );
      setSourceStaleWarning(staleResults.length > 0 ? 'Some source records are stale and pending review.' : '');
    } else {
      setSourceStaleWarning('');
    }
  }, [sourceQuery, sourceFilters]);

  const evidenceSummary = useMemo(
    () => evaluateEvidenceCompleteness(activeClaimType, checklistProgress[activeClaimType] || []),
    [activeClaimType, checklistProgress]
  );

  const visibleMinutes = useMemo(() => {
    void storeVersion;
    return store.getMinutesForRole(activeRole);
  }, [activeRole, store, storeVersion]);

  const trackerSnapshot = useMemo(() => {
    void storeVersion;
    return store.getTrackerForRole(activeRole);
  }, [activeRole, store, storeVersion]);

  const auditLogView = useMemo(() => {
    void storeVersion;
    if (!checkWorkspaceAccess(activeRole, 'fra.audit.read').allowed) {
      return { allowed: false, entries: [] };
    }
    return { allowed: true, entries: store.getAccessAuditLog(activeRole) };
  }, [activeRole, store, storeVersion]);

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_IDS.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      const targetId = TAB_IDS[nextIdx];
      setActiveTab(targetId);
      tabRefs.current[targetId]?.focus();
    }
  };

  const handleChecklistToggle = (itemId) => {
    setErrorBanner('');
    const access = checkWorkspaceAccess(activeRole, 'fra.checklist.edit');
    if (!access.allowed) {
      const msg = `Access denied for ${activeRole}: cannot modify checklist (${access.reason}).`;
      setErrorBanner(msg);
      setLiveStatus(msg);
      return;
    }
    const current = new Set(checklistProgress[activeClaimType] || []);
    if (current.has(itemId)) current.delete(itemId);
    else current.add(itemId);
    const updated = {
      ...checklistProgress,
      [activeClaimType]: [...current],
    };
    setChecklistProgress(updated);
    persistSnapshot(updated);
    setLiveStatus(`Updated ${activeClaimType} evidence checklist.`);
  };

  const handleDraftResolution = (e) => {
    e.preventDefault();
    setErrorBanner('');
    try {
      const created = store.createMinutesOrResolution(activeRole, {
        templateId,
        claimType: activeClaimType,
        gramSabhaCode,
        meetingDate,
        quorumCount: Number(quorumCount),
        womenPresentCount: Number(womenPresentCount),
        claimantName: claimantNameDraft,
        mapReference: mapReferenceDraft,
        communityEvidenceSummary: communityEvidenceDraft,
        resolutionText,
      });
      bumpStore();
      persistSnapshot();
      setGramSabhaCode('');
      setClaimantNameDraft('');
      setMapReferenceDraft('');
      setCommunityEvidenceDraft('');
      setResolutionText('');
      setLiveStatus(`Saved private local resolution draft ${created.id} (unpublished by default).`);
    } catch (err) {
      setErrorBanner(err.message);
      setLiveStatus(err.message);
    }
  };

  const handleApproveResolution = (recordId) => {
    setErrorBanner('');
    try {
      store.approveCommunityResolution(activeRole, recordId);
      bumpStore();
      persistSnapshot();
      setLiveStatus(`Resolution ${recordId} marked community-approved (still private & unpublished by default).`);
    } catch (err) {
      setErrorBanner(err.message);
      setLiveStatus(err.message);
    }
  };

  const handleToggleRecordConsent = (record) => {
    setErrorBanner('');
    try {
      const nextConsent = !record.communityConsentRecorded;
      store.updateRecordConsent(activeRole, record.id, {
        communityConsentRecorded: nextConsent,
        published: false,
        claimantNamesRedacted: true,
        mapsRedacted: true,
        communityEvidenceRedacted: true,
      });
      bumpStore();
      persistSnapshot();
      setLiveStatus(`Updated community consent status for ${record.id}.`);
    } catch (err) {
      setErrorBanner(err.message);
      setLiveStatus(err.message);
    }
  };

  const handlePublishRedactedSummary = (record) => {
    setErrorBanner('');
    try {
      store.updateRecordConsent(activeRole, record.id, {
        communityConsentRecorded: record.communityConsentRecorded,
        published: !record.published,
        claimantNamesRedacted: true,
        mapsRedacted: true,
        communityEvidenceRedacted: true,
      });
      bumpStore();
      persistSnapshot();
      setLiveStatus(
        !record.published
          ? `Published redacted summary for ${record.id} (claimant names, maps & evidence remain redacted).`
          : `Unpublished ${record.id} back to PRIVATE_LOCAL.`
      );
    } catch (err) {
      setErrorBanner(err.message);
      setLiveStatus(err.message);
    }
  };

  const handleAddObjection = (e) => {
    e.preventDefault();
    setErrorBanner('');
    try {
      const obj = store.addObjection(activeRole, {
        objectionCode,
        claimType: activeClaimType,
        objectionSummary,
        hearingDate: objectionHearingDate,
      });
      bumpStore();
      persistSnapshot();
      setObjectionCode('');
      setObjectionSummary('');
      setObjectionHearingDate('');
      setLiveStatus(`Logged manual objection ${obj.objectionCode}.`);
    } catch (err) {
      setErrorBanner(err.message);
      setLiveStatus(err.message);
    }
  };

  const handleAdvanceObjection = (obj) => {
    setErrorBanner('');
    const idx = OBJECTION_STATUSES.indexOf(obj.status);
    const nextStatus = OBJECTION_STATUSES[(idx + 1) % OBJECTION_STATUSES.length];
    try {
      store.updateObjectionStatus(activeRole, obj.id, nextStatus);
      bumpStore();
      persistSnapshot();
      setLiveStatus(`Updated objection ${obj.objectionCode} to ${nextStatus}.`);
    } catch (err) {
      setErrorBanner(err.message);
    }
  };

  const handleAddHearing = (e) => {
    e.preventDefault();
    setErrorBanner('');
    try {
      const h = store.addHearing(activeRole, {
        body: hearingBody,
        hearingDate,
        summary: hearingSummary,
      });
      bumpStore();
      persistSnapshot();
      setHearingDate('');
      setHearingSummary('');
      setLiveStatus(`Logged hearing date ${h.hearingDate}.`);
    } catch (err) {
      setErrorBanner(err.message);
      setLiveStatus(err.message);
    }
  };

  const handleAddSubmission = (e) => {
    e.preventDefault();
    setErrorBanner('');
    try {
      const sub = store.addDocumentSubmission(activeRole, {
        claimType: activeClaimType,
        recipientBody: submissionBody,
        submissionDate,
        acknowledgementRef: submissionAckRef,
        status: submissionStatus,
      });
      bumpStore();
      persistSnapshot();
      setSubmissionAckRef('');
      setLiveStatus(`Logged manual submission ${sub.acknowledgementRef}.`);
    } catch (err) {
      setErrorBanner(err.message);
      setLiveStatus(err.message);
    }
  };

  const handleToggleStorageConsent = () => {
    const next = !storageConsent;
    const res = setFraWorkspaceStorageConsent(next, storage, actorId);
    setStorageConsentState(res.consentGranted);
    if (!next) {
      setLiveStatus('Local storage consent revoked and device records purged.');
    } else {
      persistSnapshot();
      setLiveStatus('Local storage consent granted. Private drafts stay on this device.');
    }
  };

  const handleSubmitSourceRecord = (e) => {
    e.preventDefault();
    setErrorBanner('');
    try {
      const submitted = fraWorkspaceStore.submitSourceCorrection(activeRole, {
        title: '',
        description: '',
        jurisdiction: sourceFilters.jurisdiction,
        evidence: '',
        relatedReference: '',
        communityConsent: false,
      });
      bumpStore();
      persistSnapshot();
      setLiveStatus(`Source observation ${submitted.id} submitted for maintainer review (PENDING_REVIEW).`);
    } catch (err) {
      setErrorBanner(err.message);
      setLiveStatus(err.message);
    }
  };

  const handleClearWorkspace = () => {
    clearFraWorkspaceState({ storage, actorId });
    setChecklistProgress({ IFR: [], CR: [], CFR: [] });
    setLiveStatus('Cleared locally saved FRA preparation workspace.');
  };

  const buildExportBundle = () => ({
    claimType: activeClaimType,
    stateName: selectedState,
    checkedIds: checklistProgress[activeClaimType] || [],
    evidenceCompleteness: evidenceSummary,
    ...store.snapshot(),
  });

  const handleExportMarkdown = () => {
    setErrorBanner('');
    const access = checkWorkspaceAccess(activeRole, 'fra.export.redacted');
    if (!access.allowed) {
      setErrorBanner(`Access denied: ${activeRole} cannot export workspace records.`);
      return;
    }
    const md = exportWorkspaceMarkdown(buildExportBundle(), {
      actorRole: activeRole,
      communityConsentGranted: communityExportConsent,
    });
    setExportPreviewText(md);
    triggerDownload(`fra-${activeClaimType.toLowerCase()}-redacted-export.md`, md, 'text/markdown;charset=utf-8');
    setLiveStatus('Generated redacted offline Markdown export.');
  };

  const handleExportJson = () => {
    setErrorBanner('');
    const access = checkWorkspaceAccess(activeRole, 'fra.export.redacted');
    if (!access.allowed) {
      setErrorBanner(`Access denied: ${activeRole} cannot export workspace records.`);
      return;
    }
    const json = exportWorkspaceJson(buildExportBundle(), {
      actorRole: activeRole,
      communityConsentGranted: communityExportConsent,
    });
    setExportPreviewText(json);
    triggerDownload(`fra-${activeClaimType.toLowerCase()}-redacted-export.json`, json, 'application/json;charset=utf-8');
    setLiveStatus('Generated redacted offline JSON export.');
  };

  const redactedPreviewSummary = useMemo(() => {
    void storeVersion;
    return redactExportBundle(
      {
        claimType: activeClaimType,
        stateName: selectedState,
        checkedIds: checklistProgress[activeClaimType] || [],
        evidenceCompleteness: evidenceSummary,
        ...store.snapshot(),
      },
      { actorRole: activeRole, communityConsentGranted: communityExportConsent }
    );
  }, [activeClaimType, activeRole, checklistProgress, communityExportConsent, evidenceSummary, selectedState, store, storeVersion]);

  return (
    <main className={`fra-page ${lowBandwidth ? 'fra-low-bandwidth' : ''}`}>
      <header className="fra-header">
        <span className="fra-badge-edu" data-testid="educational-distinction-badge">
          {copy.educationalBadge}
        </span>
        <h1>{copy.pageTitle}</h1>
        <p className="fra-subtitle">{copy.pageSubtitle}</p>

        <div className="fra-banner fra-banner-edu" role="note">
          <strong>Educational Guidance vs. Official Submission:</strong> {EDUCATIONAL_DISCLAIMER_NOTICE}
        </div>
        <div className="fra-banner fra-banner-privacy" role="note">
          <strong>Privacy Guardrail:</strong> {PRIVACY_DEFAULT_NOTICE}
        </div>
        {(!isOnline || lowBandwidth) && (
          <div className="fra-banner fra-banner-offline" role="status">
            <strong>{!isOnline ? 'Offline Mode:' : 'Offline / Low-Bandwidth Mode:'}</strong> {copy.offlineBanner}
          </div>
        )}
        {errorBanner && (
          <div className="fra-banner fra-banner-error" role="alert">
            {errorBanner}
          </div>
        )}
      </header>

      <section className="fra-toolbar" aria-label="Workspace configuration controls">
        <label className="fra-control">
          <span>{copy.roleLabel}</span>
          <select
            aria-label={copy.roleLabel}
            value={activeRole}
            onChange={(e) => {
              setActiveRole(e.target.value);
              setErrorBanner('');
              setLiveStatus(`Switched active role to ${e.target.value}.`);
            }}
          >
            {Object.values(WORKSPACE_ROLES).map((role) => (
              <option key={role.id} value={role.id}>
                {role.label}
              </option>
            ))}
          </select>
        </label>

        <label className="fra-control">
          <span>{copy.stateLabel}</span>
          <select
            aria-label={copy.stateLabel}
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
          >
            {INDIAN_STATES_AND_UTS.map((stateName) => (
              <option key={stateName} value={stateName}>
                {stateName}
              </option>
            ))}
          </select>
        </label>

        <label className="fra-control">
          <span>{copy.languageLabel}</span>
          <select
            aria-label={copy.languageLabel}
            value={activeLang}
            onChange={(e) => setLocalLang(e.target.value)}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
            <option value="bn">বাংলা (Bengali)</option>
            <option value="ta">தமிழ் (Tamil)</option>
          </select>
        </label>

        <label className="fra-toggle">
          <input
            type="checkbox"
            checked={plainLanguage}
            onChange={(e) => setPlainLanguage(e.target.checked)}
          />
          <span>{copy.plainLanguageLabel}</span>
        </label>

        <label className="fra-toggle">
          <input
            type="checkbox"
            checked={lowBandwidth}
            onChange={(e) => setLowBandwidth(e.target.checked)}
          />
          <span>{copy.lowBandwidthLabel}</span>
        </label>
      </section>

      <div className="fra-sr-live" aria-live="polite">
        {liveStatus}
      </div>

      <nav className="fra-tabs" role="tablist" aria-label="FRA workspace sections">
        {TAB_IDS.map((tabId, idx) => (
          <button
            key={tabId}
            id={`fra-tab-${tabId}`}
            ref={(el) => {
              tabRefs.current[tabId] = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeTab === tabId}
            aria-controls={`fra-panel-${tabId}`}
            tabIndex={activeTab === tabId ? 0 : -1}
            className={`fra-tab-btn ${activeTab === tabId ? 'is-active' : ''}`}
            onClick={() => setActiveTab(tabId)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {copy.tabs[tabId]}
          </button>
        ))}
      </nav>

      {activeTab === 'stages' && (
        <section
          id="fra-panel-stages"
          role="tabpanel"
          aria-labelledby="fra-tab-stages"
          className="fra-panel"
        >
          <h2>State-Language Content Hook & Claim Types</h2>
          <div className="fra-card fra-hook-card" data-testid="state-language-hook">
            <div className="fra-card-head">
              <strong>{stateHook.state}</strong>
              <span className={`fra-pill ${stateHook.configured ? 'is-ok' : 'is-warn'}`}>
                {stateHook.verificationStatus}
              </span>
            </div>
            <p>
              <strong>State Language Hook:</strong> {stateHook.stateLanguageLabel} (`{stateHook.stateLanguageCode}`)
            </p>
            <p>
              <strong>Nodal Department:</strong> {stateHook.nodalDepartment}
            </p>
            <ul className="fra-terms-list">
              <li><strong>Gram Sabha Term:</strong> {stateHook.localTerms.gramSabha}</li>
              <li><strong>FRC Term:</strong> {stateHook.localTerms.frc}</li>
              <li><strong>Title / Patta:</strong> {stateHook.localTerms.title}</li>
              <li><strong>Nistar / Customary Term:</strong> {stateHook.localTerms.nistar}</li>
            </ul>
            <p>{stateHook.operationalHook}</p>
            <a href={stateHook.statePortalUrl} target="_blank" rel="noopener noreferrer">
              Official Nodal Reference ({stateHook.statePortalUrl})
            </a>
          </div>

          <h3>Forest Rights Claim Categories (Form A, Form B & Form C)</h3>
          <div className="fra-grid">
            {Object.values(FRA_CLAIM_TYPES).map((claim) => (
              <article key={claim.id} className="fra-card">
                <div className="fra-card-head">
                  <strong>{claim.title}</strong>
                  <span className="fra-pill">{claim.formCode}</span>
                </div>
                <p className="fra-muted">{claim.statutoryRef}</p>
                <p>{plainLanguage ? claim.plainTitle : claim.summary}</p>
              </article>
            ))}
          </div>

          <h3>Claim Stages & Roles: Gram Sabha, SDLC, DLC & SLMC</h3>
          <div className="fra-grid">
            {FRA_CLAIM_STAGES.map((stage) => (
              <article key={stage.id} className="fra-card" data-testid={`stage-${stage.id}`}>
                <div className="fra-card-head">
                  <strong>
                    Stage {stage.order}: {stage.body}
                  </strong>
                  <span className="fra-pill">{stage.statutoryRef}</span>
                </div>
                <p>{stage.roleSummary}</p>
                <ul>
                  {stage.keyResponsibilities.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <p className="fra-muted">
                  <strong>Common Pitfall:</strong> {stage.commonPitfall}
                </p>
              </article>
            ))}
          </div>

          <h3>Verified Statutory References</h3>
          <ul className="fra-ref-list" data-testid="verified-references-list">
            {verifiedReferences.map((ref) => (
              <li key={ref.id} className="fra-card">
                <strong>{ref.title}</strong> ({ref.sectionRef}) — {ref.authority} [Verified {ref.lastVerified}]
                <p>{ref.summary}</p>
                {ref.sourceUrl && (
                  <a href={ref.sourceUrl} target="_blank" rel="noopener noreferrer">
                    {ref.sourceUrl}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {activeTab === 'checklists' && (
        <section
          id="fra-panel-checklists"
          role="tabpanel"
          aria-labelledby="fra-tab-checklists"
          className="fra-panel"
        >
          <h2>Distinct Evidence Checklists (IFR vs CR vs CFR)</h2>
          <div className="fra-claim-switcher" role="group" aria-label="Select claim type checklist">
            {Object.values(FRA_CLAIM_TYPES).map((claim) => (
              <button
                key={claim.id}
                type="button"
                className={`fra-chip-btn ${activeClaimType === claim.id ? 'is-selected' : ''}`}
                onClick={() => setActiveClaimType(claim.id)}
              >
                {claim.id} ({claim.formCode})
              </button>
            ))}
          </div>

          <div className="fra-card fra-completeness-card" data-testid="evidence-completeness-card">
            <div className="fra-card-head">
              <strong>
                {FRA_CLAIM_TYPES[activeClaimType].title} — Evidence Readiness State
              </strong>
              <span
                className={`fra-pill ${
                  evidenceSummary.state === 'PREPARATION_COMPLETE' ? 'is-ok' : 'is-warn'
                }`}
              >
                {evidenceSummary.state}
              </span>
            </div>
            <p>{evidenceSummary.summaryMessage}</p>
            <p className="fra-muted">
              Mandatory items completed: {evidenceSummary.completedMandatoryCount} / {evidenceSummary.mandatoryCount} | Rule 13 categories covered:{' '}
              {evidenceSummary.categoriesCovered.length}
            </p>
            {evidenceSummary.missingMandatoryItems.length > 0 && (
              <p className="fra-warn-text">
                Missing mandatory items:{' '}
                {evidenceSummary.missingMandatoryItems.map((m) => m.id).join(', ')}
              </p>
            )}
          </div>

          <ul className="fra-checklist" data-testid="evidence-checklist-items">
            {(EVIDENCE_CHECKLISTS[activeClaimType] || []).map((item) => {
              const checked = (checklistProgress[activeClaimType] || []).includes(item.id);
              return (
                <li key={item.id} className="fra-checklist-item">
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleChecklistToggle(item.id)}
                    />
                    <div>
                      <strong>{plainLanguage ? item.plainLabel : item.label}</strong>
                      <div className="fra-muted">
                        {item.category} | {item.ruleRef} | {item.mandatory ? 'Mandatory' : 'Optional'}
                        {item.containsSensitiveByDefault ? ' | Unpublished & Redacted by Default' : ''}
                      </div>
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {activeTab === 'templates' && (
        <section
          id="fra-panel-templates"
          role="tabpanel"
          aria-labelledby="fra-tab-templates"
          className="fra-panel"
        >
          <h2>Gram Sabha Meeting Minutes & Resolution Templates</h2>
          <div className="fra-grid">
            {MINUTES_AND_RESOLUTION_TEMPLATES.map((tpl) => (
              <article key={tpl.id} className="fra-card">
                <div className="fra-card-head">
                  <strong>{tpl.title}</strong>
                  <span className="fra-pill">{tpl.ruleRef}</span>
                </div>
                <p className="fra-muted">{tpl.privacyNote}</p>
                <ol>
                  {tpl.sections.map((sec) => (
                    <li key={sec}>{sec}</li>
                  ))}
                </ol>
              </article>
            ))}
          </div>

          <h3>Draft Gram Sabha Resolution / Minutes (Local Private Draft)</h3>
          <form className="fra-form" onSubmit={handleDraftResolution}>
            <div className="fra-form-row">
              <label>
                Template
                <select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                  {MINUTES_AND_RESOLUTION_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Claim Type
                <select value={activeClaimType} onChange={(e) => setActiveClaimType(e.target.value)}>
                  <option value="IFR">IFR (Form A)</option>
                  <option value="CR">CR (Form B)</option>
                  <option value="CFR">CFR (Form C)</option>
                </select>
              </label>
            </div>

            <div className="fra-form-row">
              <label>
                Gram Sabha / Hamlet Code (masked)
                <input
                  type="text"
                  value={gramSabhaCode}
                  onChange={(e) => setGramSabhaCode(e.target.value)}
                  placeholder="e.g. GS-HAMLET-04"
                  required
                />
              </label>
              <label>
                Meeting Date
                <input
                  type="date"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                />
              </label>
              <label>
                Quorum Count
                <input
                  type="number"
                  min="1"
                  value={quorumCount}
                  onChange={(e) => setQuorumCount(e.target.value)}
                />
              </label>
              <label>
                Women Present
                <input
                  type="number"
                  min="0"
                  value={womenPresentCount}
                  onChange={(e) => setWomenPresentCount(e.target.value)}
                />
              </label>
            </div>

            <div className="fra-form-row">
              <label>
                Private Claimant Reference / Name (never published by default)
                <input
                  type="text"
                  value={claimantNameDraft}
                  onChange={(e) => setClaimantNameDraft(e.target.value)}
                  placeholder="Kept private locally and redacted in exports"
                />
              </label>
              <label>
                Private Map / Compartment Reference (never published by default)
                <input
                  type="text"
                  value={mapReferenceDraft}
                  onChange={(e) => setMapReferenceDraft(e.target.value)}
                  placeholder="Kept private locally and redacted in exports"
                />
              </label>
            </div>

            <label>
              Private Community Evidence Summary (never published by default)
              <input
                type="text"
                value={communityEvidenceDraft}
                onChange={(e) => setCommunityEvidenceDraft(e.target.value)}
                placeholder="Elder statements / physical landmarks summary"
              />
            </label>

            <label>
              Resolution & Minutes Summary (no Aadhaar, PAN, phone, email, or OTP)
              <textarea
                rows="3"
                value={resolutionText}
                onChange={(e) => setResolutionText(e.target.value)}
                placeholder="Summarize quorum verification, Rule 13 evidence reviewed, and Gram Sabha decision"
              />
            </label>

            <button type="submit" className="fra-btn-primary">
              Save Private Resolution Draft
            </button>
          </form>

          <h3>Recorded Minutes & Resolutions ({visibleMinutes.length})</h3>
          <div className="fra-list" data-testid="minutes-list">
            {visibleMinutes.length === 0 ? (
              <p className="fra-muted">
                No visible records for role `{activeRole}`. Private drafts stay hidden from Public Visitors by default.
              </p>
            ) : (
              visibleMinutes.map((rec) => (
                <article key={rec.id} className="fra-card">
                  <div className="fra-card-head">
                    <strong>{rec.templateTitle}</strong>
                    <span className="fra-pill">{rec.approvalStatus}</span>
                  </div>
                  <p className="fra-muted">
                    Visibility: {rec.visibility} | Published: {String(rec.published)} | Meeting: {rec.meetingDate} | Quorum: {rec.quorumCount}
                  </p>
                  <p>{rec.resolutionText || 'No summary text recorded.'}</p>
                  <div className="fra-actions">
                    {rec.approvalStatus !== 'COMMUNITY_APPROVED' && (
                      <button
                        type="button"
                        className="fra-btn-secondary"
                        onClick={() => handleApproveResolution(rec.id)}
                      >
                        Mark Community-Approved
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      )}

      {activeTab === 'tracker' && (
        <section
          id="fra-panel-tracker"
          role="tabpanel"
          aria-labelledby="fra-tab-tracker"
          className="fra-panel"
        >
          <h2>Manual Objections, Hearing Dates & Document Submissions Tracker</h2>
          {trackerSnapshot.restricted ? (
            <div className="fra-banner fra-banner-privacy" data-testid="tracker-restricted-banner">
              Role `{activeRole}` cannot access private community objections, hearings, or submission records. Switch to Community Member, FRC Secretary, or Gram Sabha Coordinator.
            </div>
          ) : (
            <div className="fra-grid-3">
              <form className="fra-card fra-form" onSubmit={handleAddObjection}>
                <h3>Log Objection</h3>
                <label>
                  Objection Code
                  <input
                    type="text"
                    value={objectionCode}
                    onChange={(e) => setObjectionCode(e.target.value)}
                    placeholder="OBJ-2026-01"
                  />
                </label>
                <label>
                  Objection Summary
                  <textarea
                    rows="2"
                    value={objectionSummary}
                    onChange={(e) => setObjectionSummary(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Hearing Date
                  <input
                    type="date"
                    value={objectionHearingDate}
                    onChange={(e) => setObjectionHearingDate(e.target.value)}
                  />
                </label>
                <button type="submit" className="fra-btn-primary">
                  Add Objection
                </button>
                <ul className="fra-mini-list" data-testid="objections-list">
                  {trackerSnapshot.objections.map((obj) => (
                    <li key={obj.id}>
                      <strong>{obj.objectionCode}</strong> [{obj.status}] — {obj.objectionSummary}
                      <button
                        type="button"
                        className="fra-link-btn"
                        onClick={() => handleAdvanceObjection(obj)}
                      >
                        Advance Status
                      </button>
                    </li>
                  ))}
                </ul>
              </form>

              <form className="fra-card fra-form" onSubmit={handleAddHearing}>
                <h3>Log Hearing Date</h3>
                <label>
                  Hearing Body
                  <select value={hearingBody} onChange={(e) => setHearingBody(e.target.value)}>
                    {HEARING_BODIES.map((body) => (
                      <option key={body} value={body}>
                        {body}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Hearing Date
                  <input
                    type="date"
                    value={hearingDate}
                    onChange={(e) => setHearingDate(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Agenda / Note
                  <input
                    type="text"
                    value={hearingSummary}
                    onChange={(e) => setHearingSummary(e.target.value)}
                    placeholder="Site inspection / SDLC petition"
                  />
                </label>
                <button type="submit" className="fra-btn-primary">
                  Add Hearing Date
                </button>
                <ul className="fra-mini-list" data-testid="hearings-list">
                  {trackerSnapshot.hearings.map((h) => (
                    <li key={h.id}>
                      <strong>{h.body}</strong> ({h.hearingDate}) — {h.summary}
                    </li>
                  ))}
                </ul>
              </form>

              <form className="fra-card fra-form" onSubmit={handleAddSubmission}>
                <h3>Log Document Submission</h3>
                <label>
                  Receiving Committee
                  <select value={submissionBody} onChange={(e) => setSubmissionBody(e.target.value)}>
                    {HEARING_BODIES.map((body) => (
                      <option key={body} value={body}>
                        {body}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Submission Date
                  <input
                    type="date"
                    value={submissionDate}
                    onChange={(e) => setSubmissionDate(e.target.value)}
                  />
                </label>
                <label>
                  Masked Receipt / Reference
                  <input
                    type="text"
                    value={submissionAckRef}
                    onChange={(e) => setSubmissionAckRef(e.target.value)}
                    placeholder="FRC-ACK-009"
                  />
                </label>
                <label>
                  Status
                  <select value={submissionStatus} onChange={(e) => setSubmissionStatus(e.target.value)}>
                    {SUBMISSION_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="submit" className="fra-btn-primary">
                  Add Submission
                </button>
                <ul className="fra-mini-list" data-testid="submissions-list">
                  {trackerSnapshot.submissions.map((s) => (
                    <li key={s.id}>
                      <strong>{s.claimType}</strong> -&gt; {s.recipientBody} [{s.status}] ({s.acknowledgementRef})
                    </li>
                  ))}
                </ul>
              </form>
            </div>
          )}
        </section>
      )}

      {activeTab === 'consent' && (
        <section
          id="fra-panel-consent"
          role="tabpanel"
          aria-labelledby="fra-tab-consent"
          className="fra-panel"
        >
          <h2>Consent & Role-Based Access Controls</h2>
          <div className="fra-card">
            <h3>Device Storage Consent</h3>
            <p>
              Browser persistence is disabled until you explicitly opt in. Revoking consent purges stored data for this actor.
            </p>
            <div className="fra-actions">
              <button
                type="button"
                className="fra-btn-primary"
                data-testid="toggle-storage-consent"
                onClick={handleToggleStorageConsent}
              >
                {storageConsent ? 'Revoke Consent & Purge Local Data' : 'Grant Local Storage Consent'}
              </button>
              <button type="button" className="fra-btn-secondary" onClick={handleClearWorkspace}>
                Clear Saved Workspace
              </button>
            </div>
          </div>

          <div className="fra-card">
            <h3>Community Record Consent & Publication Controls</h3>
            <p className="fra-muted">
              Claimant names, maps, and community evidence are never published by default. Only a Gram Sabha Coordinator or Authorized Reviewer can record community consent or publish a redacted summary.
            </p>
            {visibleMinutes.map((rec) => (
              <div key={rec.id} className="fra-consent-row">
                <div>
                  <strong>{rec.templateTitle}</strong> ({rec.visibility} | Consent: {String(rec.communityConsentRecorded)} | Published: {String(rec.published)})
                </div>
                <div className="fra-actions">
                  <button
                    type="button"
                    className="fra-btn-secondary"
                    onClick={() => handleToggleRecordConsent(rec)}
                  >
                    {rec.communityConsentRecorded ? 'Revoke Record Consent' : 'Record Community Consent'}
                  </button>
                  <button
                    type="button"
                    className="fra-btn-secondary"
                    onClick={() => handlePublishRedactedSummary(rec)}
                  >
                    {rec.published ? 'Unpublish' : 'Publish Redacted Summary'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="fra-card" data-testid="source-records-panel">
            <h3>Source Records & Maintainer Review</h3>
            <p className="fra-muted">
              Community-sourced observations and corrected references for FRA claim data. Records submitted here undergo maintainer review before being marked APPROVED or REJECTED. Unverified records are labeled accordingly.
            </p>

            {/* Source search and filter toolbar */}
            <div className="fra-toolbar fra-toolbar-small" aria-label="Source records search and filter">
              <label className="fra-control">
                <span>Search</span>
                <input
                  type="search"
                  aria-label="Search source records"
                  value={sourceQuery}
                  onChange={(e) => setSourceQuery(e.target.value)}
                  placeholder="Search title, description, evidence..."
                />
              </label>

              <label className="fra-control">
                <span>Status</span>
                <select
                  aria-label="Filter by status"
                  value={sourceFilters.status}
                  onChange={(e) => setSourceFilters({ ...sourceFilters, status: e.target.value })}
                >
                  <option value="all">All</option>
                  <option value="PENDING_REVIEW">Pending Review</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </label>

              <label className="fra-control">
                <span>Type</span>
                <select
                  aria-label="Filter by record type"
                  value={sourceFilters.recordType}
                  onChange={(e) => setSourceFilters({ ...sourceFilters, recordType: e.target.value })}
                >
                  <option value="all">All</option>
                  <option value="community_observation">Community Observation</option>
                  <option value="verified_reference">Verified Reference</option>
                </select>
              </label>

              <label className="fra-control">
                <span>Jurisdiction</span>
                <select
                  aria-label="Filter by jurisdiction"
                  value={sourceFilters.jurisdiction}
                  onChange={(e) => setSourceFilters({ ...sourceFilters, jurisdiction: e.target.value })}
                >
                  <option value="all">All</option>
                  <option value="national">National</option>
                </select>
              </label>
            </div>

            {/* Stale source warning */}
            {sourceStaleWarning && (
              <div className="fra-banner fra-banner-warn" role="alert">
                {sourceStaleWarning}
              </div>
            )}

            {/* Source records list */}
            <div className="fra-list" data-testid="source-records-list">
              {sourceRecords.length === 0 ? (
                <p className="fra-muted">
                  No source records found. Submit a new observation using the form below.
                </p>
              ) : (
                <ul>
                  {sourceRecords.map((rec) => (
                    <li key={rec.id} className="fra-card">
                      <div className="fra-card-head">
                        <strong>{rec.title || 'Untitled source observation'}</strong>
                        <span className="fra-pill fra-pill-small">{rec.status}</span>
                        <span className="fra-pill fra-pill-tiny">{rec.recordType}</span>
                      </div>
                      <p className="fra-muted">
                        Jurisdiction: {rec.jurisdiction || '—'} | Noted by: {rec.notedBy} · {rec.notedAt}
                      </p>
                      <p className="fra-small">
                        {rec.evidence || 'No evidence described'}
                      </p>
                      {rec.relatedReference && (
                        <p className="fra-small">
                          Related ref: {rec.relatedReference}
                        </p>
                      )}
                      <div className="fra-actions fra-actions-small">
                        {!rec.communityConsent && (
                          <button
                            type="button"
                            className="fra-link-btn fra-link-btn-small"
                            onClick={() => {
                              // TODO: trigger consent update for this record
                            }}
                          >
                            Update Consent
                          </button>
                        )}
                        {rec.status === 'PENDING_REVIEW' && (
                        <>
                          {rec.notedBy !== 'REVIEWER_ADMIN' && (
                            <button
                              type="button"
                              className="fra-link-btn fra-link-btn-small"
                              onClick={() => {
                                // TODO: initiate maintainer review
                              }}
                            >
                              Under Review
                            </button>
                          )}
                          {rec.notedBy === 'REVIEWER_ADMIN' && (
                            <>
                              <button
                                type="button"
                                className="fra-link-btn fra-link-btn-small"
                                onClick={() => {
                                  // TODO: approve/reject from admin
                                }}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="fra-link-btn fra-link-btn-small"
                                style={{ marginLeft: '4px' }}
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </>
                      )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Submit new source record form */}
            <form className="fra-form fra-form-small" onSubmit={(e) => handleSubmitSourceRecord(e)}>
              <h4>Submit Source Observation</h4>
              <input type="hidden" value={activeRole} name="actorRole" />
              <div className="fra-form-row">
                <label>Title <em>(required)</em></label>
                <input type="text" required placeholder="e.g. Community elder statement on nistar rights" />
              </div>
              <div className="fra-form-row">
                <label>Description</label>
                <textarea placeholder="Describe the community observation or corrected reference"></textarea>
              </div>
              <div className="fra-form-row">
                <label>Jurisdiction</label>
                <select>
                  <option value="national">National</option>
                  {/* Dynamic state/UT options */}
                </select>
              </div>
              <div className="fra-form-row">
                <label>Related Reference ID</label>
                <input type="text" placeholder="e.g. ref-fra-act-2006" />
              </div>
              <div className="fra-form-row">
                <label>Evidence Summary</label>
                <textarea placeholder="Summary of community evidence or correction basis"></textarea>
              </div>
              <button type="submit" className="fra-btn-primary">Submit for Review</button>
            </form>
          </div>

          <div className="fra-card" data-testid="audit-log-panel">
            <h3>Access Audit Trail (Reviewer / Archivist Role Only)</h3>
            {!auditLogView.allowed ? (
              <p className="fra-muted">
                Access denied for role `{activeRole}`. Switch to Authorized Reviewer / Archivist to inspect access audit logs.
              </p>
            ) : (
              <ul className="fra-mini-list">
                {auditLogView.entries.map((entry) => (
                  <li key={entry.id}>
                    [{entry.outcome}] {entry.actorRole} &gt; {entry.action}: {entry.detail}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {activeTab === 'glossary' && (
        <section
          id="fra-panel-glossary"
          role="tabpanel"
          aria-labelledby="fra-tab-glossary"
          className="fra-panel"
        >
          <h2>Offline Export & Source-Linked Terminology Glossary</h2>
          <div className="fra-card" data-testid="export-controls-card">
            <h3>Offline Redacted Export</h3>
            <p className="fra-muted">
              Claimant names, map references/coordinates, community evidence, and PII are automatically redacted in exports by default.
            </p>
            <label className="fra-toggle">
              <input
                type="checkbox"
                checked={communityExportConsent}
                onChange={(e) => setCommunityExportConsent(e.target.checked)}
              />
              <span>Record explicit community export consent (still redacts sensitive fields unless explicitly authorized)</span>
            </label>
            <div className="fra-actions">
              <button type="button" className="fra-btn-primary" onClick={handleExportMarkdown}>
                Export Redacted Markdown (.md)
              </button>
              <button type="button" className="fra-btn-secondary" onClick={handleExportJson}>
                Export Redacted JSON (.json)
              </button>
            </div>
            <p className="fra-muted" data-testid="redaction-status-summary">
              Redaction Summary — Claimant Names: {String(redactedPreviewSummary.redactionSummary.claimantNamesRedacted)} | Maps:{' '}
              {String(redactedPreviewSummary.redactionSummary.mapsRedacted)} | Community Evidence:{' '}
              {String(redactedPreviewSummary.redactionSummary.communityEvidenceRedacted)}
            </p>
            {exportPreviewText && (
              <pre className="fra-export-preview" data-testid="export-preview">
                {exportPreviewText}
              </pre>
            )}
          </div>

          <div className="fra-card">
            <h3>Source-Linked FRA Terminology Glossary</h3>
            <label className="fra-control">
              <span>Search FRA Glossary</span>
              <input
                type="search"
                aria-label="Search FRA Glossary"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder="Search Gram Sabha, SDLC, DLC, CFR, Rule 13..."
              />
            </label>
            <ul className="fra-glossary-list" data-testid="glossary-list">
              {glossaryItems.map((term) => (
                <li key={term.id} className="fra-glossary-item">
                  <div className="fra-card-head">
                    <strong>{term.term}</strong>
                    <span className="fra-pill">{term.statutoryRef}</span>
                  </div>
                  <p>{term.plainDefinition}</p>
                  {term.sourceUrl && (
                    <a href={term.sourceUrl} target="_blank" rel="noopener noreferrer">
                      Official Source ({term.sourceUrl})
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </main>
  );
}
