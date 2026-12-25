import { flushSync } from 'react-dom';
import ReferralFinder from '../components/legalReferral/ReferralFinder';
import ReferralDirectory from '../components/legalReferral/ReferralDirectory';
import { useCallback, useContext, useMemo, useRef, useState } from 'react';
import LegalAidCaseGuide from '../components/LegalAidCaseGuide';
import { legalAidCopy } from '../components/legalAidGuideCopy';
import {
  APPLICANT_ROLES,
  AUTHORITATIVE_GUARDRAIL_NOTICE,
  AUTHORITY_TYPES,
  ELIGIBILITY_ASSESSMENT_STATUS,
  INDIAN_STATES_AND_UTS,
  LEGAL_AID_GLOSSARY,
  LSA_TRANSLATIONS,
  MILESTONE_TYPES,
  OBSERVATION_VISIBILITY,
  PLAIN_LANGUAGE_STEPS,
  PRIVACY_GUARDRAIL_NOTICE,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPE,
  ROLE_CHECKLISTS,
  SECTION_12_CATEGORIES,
  SERVICE_CATEGORIES,
  VERIFICATION_STATUS,
  SUPPORTED_LSA_LANGUAGES,
} from '../data/legalServicesAuthorityData';
import {
  ALLOWED_REVIEWER_ROLES,
  legalServicesAuthorityStore,
} from '../services/legalServicesAuthorityService';
import {
  clearLegalAidWorkspaceState,
  getLegalAidStorageConsent,
  loadLegalAidWorkspaceState,
  saveLegalAidWorkspaceState,
  setLegalAidStorageConsent,
} from '../services/legalServicesAuthorityStorage';
import { LanguageContext } from '../context/LanguageContext';
import { useOptionalAuth } from '../context/AuthContext';
import './LegalServicesAuthorityPage.css';

const TAB_IDS = ['caseGuide', 'eligibility', 'directory', 'guidance', 'timeline', 'observations', 'review'];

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

function badgeClassForVerification(status) {
  switch (status) {
    case VERIFICATION_STATUS.VERIFIED:
      return 'lsa-badge lsa-badge--verified';
    case VERIFICATION_STATUS.STALE:
      return 'lsa-badge lsa-badge--stale';
    case VERIFICATION_STATUS.CONFLICTING:
      return 'lsa-badge lsa-badge--conflict';
    case VERIFICATION_STATUS.INCOMPLETE:
    case VERIFICATION_STATUS.UNVERIFIED:
    default:
      return 'lsa-badge lsa-badge--warn';
  }
}

export default function LegalServicesAuthorityPage({
  store = legalServicesAuthorityStore,
  storage: injectedStorage,
  initialOnline,
  referenceDate,
} = {}) {
  const langCtx = useContext(LanguageContext);
  const auth = useOptionalAuth();
  const activeStorage = injectedStorage !== undefined ? injectedStorage : browserStorage();
  const actorId = auth?.user?.id || 'guest';

  const initialSaved = useMemo(
    () => loadLegalAidWorkspaceState({ storage: activeStorage, actorId }),
    [activeStorage, actorId]
  );

  const [language, setLanguage] = useState(() => {
    const ctxLang = langCtx?.language;
    return LSA_TRANSLATIONS[ctxLang] ? ctxLang : 'en';
  });
  const [plainLanguage, setPlainLanguage] = useState(true);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [activeTab, setActiveTab] = useState('caseGuide');
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [storageConsent, setStorageConsent] = useState(() =>
    getLegalAidStorageConsent(activeStorage, actorId)
  );
  const [isOnline] = useState(() => {
    if (typeof initialOnline === 'boolean') return initialOnline;
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });

  // Jurisdiction & service filters
  const [selectedState, setSelectedState] = useState('ALL');
  const [selectedDistrict, setSelectedDistrict] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedAuthorityType, setSelectedAuthorityType] = useState('ALL');
  const [includeNational, setIncludeNational] = useState(true);
  const [includeHistorical, setIncludeHistorical] = useState(false);

  // Interactive Eligibility Check state
  const [checkState, setCheckState] = useState('Delhi');
  const [checkCategory, setCheckCategory] = useState('INCOME_BELOW_STATE_CEILING');
  const [checkIncome, setCheckIncome] = useState('');
  const [eligibilityResult, setEligibilityResult] = useState(null);

  // Guidance: glossary search & role checklist
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('CITIZEN_APPLICANT');
  const [checklistProgress, setChecklistProgress] = useState(
    () => initialSaved?.checklistProgress || {}
  );

  // Private Case Milestones
  const [milestones, setMilestones] = useState(() => {
    const existing = store.getCaseMilestones(actorId);
    if (existing.length > 0) return existing;
    return Array.isArray(initialSaved?.milestones) ? initialSaved.milestones : [];
  });
  const [msCaseTitle, setMsCaseTitle] = useState('');
  const [msAuthorityType, setMsAuthorityType] = useState('DLSA');
  const [msType, setMsType] = useState('application_submitted');
  const [msDate, setMsDate] = useState('2026-12-19');
  const [msRefId, setMsRefId] = useState('');
  const [msNotes, setMsNotes] = useState('');
  const [msError, setMsError] = useState('');

  // Community Observations (strictly separate & private by default)
  const [obsRevision, setObsRevision] = useState(0);
  const [obsTargetId, setObsTargetId] = useState('dir-dl-central-dlsa');
  const [obsCategory, setObsCategory] = useState('ACCESSIBILITY_AND_QUEUE');
  const [obsTitle, setObsTitle] = useState('');
  const [obsNotes, setObsNotes] = useState('');
  const [obsShareForModeration, setObsShareForModeration] = useState(false);
  const [obsError, setObsError] = useState('');
  const [obsFeedback, setObsFeedback] = useState('');
  const [modRole, setModRole] = useState('citizen');
  const [modRationaleMap, setModRationaleMap] = useState({});

  // Human Review Queue & Audit History
  const [rqRevision, setRqRevision] = useState(0);
  const [rqTargetId, setRqTargetId] = useState('rule-ka-slsa-income-stale');
  const [rqTargetKind, setRqTargetKind] = useState('ELIGIBILITY_RULE');
  const [rqType, setRqType] = useState(REVIEW_QUEUE_TYPE.OUTDATED_ENTRY);
  const [rqSummary, setRqSummary] = useState('');
  const [rqEvidenceUrl, setRqEvidenceUrl] = useState('');
  const [rqConflictClaim, setRqConflictClaim] = useState('');
  const [rqError, setRqError] = useState('');
  const [rqNotice, setRqNotice] = useState('');
  const [rqFilterStatus, setRqFilterStatus] = useState('ALL');
  const [rqReviewerRole, setRqReviewerRole] = useState('reviewer');
  const [rqResolutionNotesMap, setRqResolutionNotesMap] = useState({});

  const tabRefs = useRef({});
  const t = LSA_TRANSLATIONS[language] || LSA_TRANSLATIONS.en;

  const persistWorkspace = useCallback(
    (nextChecklist, nextMilestones) => {
      if (!storageConsent) return;
      saveLegalAidWorkspaceState(
        {
          checklistProgress: nextChecklist,
          milestones: nextMilestones,
        },
        { storage: activeStorage, actorId }
      );
    },
    [activeStorage, actorId, storageConsent]
  );

  const handleToggleConsent = (granted) => {
    const res = setLegalAidStorageConsent(granted, activeStorage, actorId);
    setStorageConsent(res.consentGranted);
    if (res.consentGranted) {
      saveLegalAidWorkspaceState(
        { checklistProgress, milestones },
        { storage: activeStorage, actorId }
      );
      setLiveAnnouncement('Local browser storage consent enabled for private checklists and milestones.');
    } else {
      clearLegalAidWorkspaceState({ storage: activeStorage, actorId });
      setLiveAnnouncement('Local browser storage consent withdrawn and saved data purged.');
    }
  };

  const officialRules = useMemo(
    () =>
      store.getOfficialRules({
        state: selectedState,
        district: selectedDistrict,
        serviceCategory: selectedCategory,
        includeNational,
        includeHistorical,
        referenceDate,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, selectedState, selectedDistrict, selectedCategory, includeNational, includeHistorical, referenceDate, rqRevision]
  );

  const officialDirectory = useMemo(
    () =>
      store.getOfficialDirectory({
        state: selectedState,
        district: selectedDistrict,
        authorityType: selectedAuthorityType,
        serviceCategory: selectedCategory,
        includeNational,
        referenceDate,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, selectedState, selectedDistrict, selectedAuthorityType, selectedCategory, includeNational, referenceDate, rqRevision]
  );

  const availableDistricts = useMemo(() => {
    const set = new Set();
    for (const d of store.directoryEntries) {
      if (selectedState === 'ALL' || d.geography?.state === selectedState) {
        if (d.geography?.district) set.add(d.geography.district);
      }
    }
    return Array.from(set).sort();
  }, [store, selectedState]);

  const observations = useMemo(
    () =>
      store.getCommunityObservations({
        state: selectedState,
        viewerActorId: actorId,
        includeModeratedPublic: true,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, selectedState, actorId, obsRevision]
  );

  const reviewQueueItems = useMemo(
    () => store.getReviewQueue({ status: rqFilterStatus }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, rqFilterStatus, rqRevision]
  );

  const auditHistory = useMemo(
    () => store.getAuditHistory({ limit: 40 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, obsRevision, rqRevision, milestones]
  );

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return LEGAL_AID_GLOSSARY;
    return LEGAL_AID_GLOSSARY.filter(
      (g) =>
        g.term.toLowerCase().includes(q) ||
        g.plainTerm.toLowerCase().includes(q) ||
        g.definition.toLowerCase().includes(q)
    );
  }, [glossaryQuery]);

  const handleTabKeyDown = (e, currentId) => {
    const idx = TAB_IDS.indexOf(currentId);
    if (idx === -1) return;
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_IDS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TAB_IDS.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      const nextId = TAB_IDS[nextIdx];
      setActiveTab(nextId);
      tabRefs.current[nextId]?.focus();
      setLiveAnnouncement(`Switched to ${nextId === 'caseGuide' ? legalAidCopy(language).tab : t.tabs[nextId]} tab.`);
    }
  };

  const handleRunEligibilityCheck = (e) => {
    e.preventDefault();
    const result = store.assessEligibility({
      state: checkState,
      statutoryCategoryCode: checkCategory,
      annualIncomeInr: checkIncome === '' ? null : Number(checkIncome),
      referenceDate,
    });
    setEligibilityResult(result);
    setLiveAnnouncement(`Eligibility check completed: ${result.status}`);
  };

  const handleToggleChecklistItem = (itemId) => {
    const next = { ...checklistProgress, [itemId]: !checklistProgress[itemId] };
    setChecklistProgress(next);
    persistWorkspace(next, milestones);
  };

  const handleAddMilestone = (e) => {
    e.preventDefault();
    setMsError('');
    const res = store.addCaseMilestone({
      caseTitle: msCaseTitle,
      authorityType: msAuthorityType,
      state: selectedState === 'ALL' ? '' : selectedState,
      district: selectedDistrict === 'ALL' ? '' : selectedDistrict,
      milestoneType: msType,
      milestoneDate: msDate,
      maskedReferenceId: msRefId,
      notes: msNotes,
      actorId,
    });
    if (!res.ok) {
      setMsError(res.error);
      setLiveAnnouncement(`Milestone validation error: ${res.error}`);
      return;
    }
    const nextList = store.getCaseMilestones(actorId);
    setMilestones(nextList);
    persistWorkspace(checklistProgress, nextList);
    setMsCaseTitle('');
    setMsRefId('');
    setMsNotes('');
    setLiveAnnouncement('Private case milestone added.');
  };

  const handleDeleteMilestone = (id) => {
    const res = store.deleteCaseMilestone(id, actorId);
    if (res.ok) {
      const nextList = store.getCaseMilestones(actorId);
      setMilestones(nextList);
      persistWorkspace(checklistProgress, nextList);
      setLiveAnnouncement('Private case milestone deleted.');
    }
  };

  const handleDownloadChronology = (format) => {
    const chronology = store.buildCaseChronology({
      state: selectedState,
      district: selectedDistrict,
      actorId,
      referenceDate,
    });
    if (format === 'json') {
      triggerDownload(
        'legal-aid-private-chronology.json',
        store.exportChronologyJson(chronology),
        'application/json'
      );
      setLiveAnnouncement('Downloaded private case chronology as JSON.');
    } else {
      triggerDownload(
        'legal-aid-private-chronology.md',
        store.exportChronologyMarkdown(chronology),
        'text/markdown'
      );
      setLiveAnnouncement('Downloaded private case chronology as Markdown.');
    }
  };

  const handleSubmitObservation = (e) => {
    e.preventDefault();
    setObsError('');
    setObsFeedback('');
    const res = store.submitCommunityObservation({
      targetId: obsTargetId,
      state: selectedState === 'ALL' ? 'Delhi' : selectedState,
      district: selectedDistrict === 'ALL' ? 'Unspecified' : selectedDistrict,
      category: obsCategory,
      title: obsTitle,
      notes: obsNotes,
      shareForModeration: obsShareForModeration,
      actorId,
    });
    if (!res.ok) {
      setObsError(res.error);
      setLiveAnnouncement(`Observation error: ${res.error}`);
      return;
    }
    setObsTitle('');
    setObsNotes('');
    setObsShareForModeration(false);
    setObsRevision((v) => v + 1);
    const msg =
      res.observation.visibility === OBSERVATION_VISIBILITY.PRIVATE
        ? 'Observation saved as PRIVATE (only visible to you).'
        : 'Observation submitted to moderation queue (pending moderator approval).';
    setObsFeedback(msg);
    setLiveAnnouncement(msg);
  };

  const handleShareObservation = (id) => {
    const res = store.shareObservationForModeration(id, actorId);
    if (res.ok) {
      setObsRevision((v) => v + 1);
      setObsFeedback('Private observation submitted for human moderation.');
    } else {
      setObsError(res.error);
    }
  };

  const handleModerateObservation = (id, decision) => {
    setObsError('');
    const rationale = modRationaleMap[id] || '';
    const res = store.moderateCommunityObservation({
      observationId: id,
      decision,
      rationale,
      actorRole: modRole,
      actorId: `${modRole}-user`,
    });
    if (!res.ok) {
      setObsError(res.error);
      return;
    }
    setObsRevision((v) => v + 1);
    setObsFeedback(`Observation marked ${res.observation.visibility}.`);
  };

  const handleSubmitReviewItem = (e) => {
    e.preventDefault();
    setRqError('');
    setRqNotice('');
    const res = store.submitReviewQueueItem({
      targetId: rqTargetId,
      targetKind: rqTargetKind,
      reportType: rqType,
      summary: rqSummary,
      evidenceUrl: rqEvidenceUrl,
      conflictingClaim: rqConflictClaim,
      actorId,
    });
    if (!res.ok) {
      setRqError(res.error);
      setLiveAnnouncement(`Review submission error: ${res.error}`);
      return;
    }
    setRqSummary('');
    setRqEvidenceUrl('');
    setRqConflictClaim('');
    setRqRevision((v) => v + 1);
    const notice = res.duplicateDetected
      ? `Duplicate pending report detected and merged into ${res.item.id} (total reports: ${res.item.duplicateCount}).`
      : `Review report ${res.item.id} submitted to human review queue.`;
    setRqNotice(notice);
    setLiveAnnouncement(notice);
  };

  const handleResolveReviewItem = (itemId, status) => {
    setRqError('');
    const resolutionNotes = rqResolutionNotesMap[itemId] || '';
    const res = store.resolveReviewQueueItem({
      itemId,
      status,
      resolutionNotes,
      actorRole: rqReviewerRole,
      actorId: `${rqReviewerRole}-staff`,
    });
    if (!res.ok) {
      setRqError(res.error);
      return;
    }
    setRqRevision((v) => v + 1);
    setRqNotice(`Review item ${itemId} resolved as ${status}.`);
  };

  const handleJumpToReview = (targetId, targetKind, reportType) => {
    setRqTargetId(targetId);
    setRqTargetKind(targetKind);
    setRqType(reportType);
    setActiveTab('review');
    setLiveAnnouncement(`Opened Review Queue to report ${targetId}.`);
  };

  const activeChecklist = ROLE_CHECKLISTS[selectedRole] || [];
  const completedCount = activeChecklist.filter((i) => Boolean(checklistProgress[i.id])).length;

  return (
    <main
      id="main-content"
      lang={language}
      className={`lsa-page ${lowBandwidth ? 'lsa-page--low-bandwidth' : ''}`}
    >
      <div className="lsa-live-region" aria-live="polite" role="status">
        {liveAnnouncement}
      </div>

      <header className="lsa-header">
        <div>
          <h1 className="lsa-title">{t.pageTitle}</h1>
          <p className="lsa-subtitle">{t.pageSubtitle}</p>
        </div>

        <div className="lsa-toolbar" role="group" aria-label="Display and accessibility controls">
          <label className="lsa-control-label" htmlFor="lsa-lang-select">
            Language
            <select
              id="lsa-lang-select"
              aria-label="Select guide language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {SUPPORTED_LSA_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className={`lsa-toggle-btn ${plainLanguage ? 'is-active' : ''}`}
            aria-pressed={plainLanguage}
            onClick={() => setPlainLanguage((v) => !v)}
          >
            {t.plainLanguageLabel}
          </button>

          <button
            type="button"
            className={`lsa-toggle-btn ${lowBandwidth ? 'is-active' : ''}`}
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((v) => !v)}
          >
            {t.lowBandwidthLabel}
          </button>
        </div>
      </header>

      <ReferralFinder onReport={(id) => {
        flushSync(() => handleJumpToReview(id, 'DIRECTORY_ENTRY', REVIEW_QUEUE_TYPE.OUTDATED_ENTRY));
        document.getElementById('lsa-rq-target')?.focus();
      }} />

      {!isOnline && (
        <section className="lsa-banner lsa-banner--offline" role="status">
          <strong>{t.offlineBannerTitle}:</strong> {t.offlineBannerBody}
        </section>
      )}

      {activeTab !== 'caseGuide' && <>
      <section className="lsa-guardrails" aria-label="Authoritative source and privacy guardrails">
        <div className="lsa-banner lsa-banner--authority">
          <strong>Authoritative Source Guardrail:</strong>{' '}
          {AUTHORITATIVE_GUARDRAIL_NOTICE.replace('Authoritative Source Guardrail: ', '')}
        </div>
        <div className="lsa-banner lsa-banner--privacy">
          <strong>Zero-Credential Privacy Guard:</strong>{' '}
          {PRIVACY_GUARDRAIL_NOTICE.replace('Zero-Credential Privacy Guard: ', '')}
          <div className="lsa-consent-bar">
            <label>
              <input
                type="checkbox"
                checked={storageConsent}
                onChange={(e) => handleToggleConsent(e.target.checked)}
              />{' '}
              Save my private milestones and checklists locally on this device (consent required)
            </label>
          </div>
        </div>
      </section>

      <section className="lsa-filters" aria-label={t.filtersTitle}>
        <ReferralDirectory />

        <h2 className="lsa-section-heading">{t.filtersTitle}</h2>
        <div className="lsa-filter-grid">
          <label htmlFor="lsa-filter-state">
            {t.stateLabel}
            <select
              id="lsa-filter-state"
              value={selectedState}
              onChange={(e) => {
                setSelectedState(e.target.value);
                setSelectedDistrict('ALL');
              }}
            >
              <option value="ALL">{t.allStatesOption}</option>
              {INDIAN_STATES_AND_UTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="lsa-filter-district">
            {t.districtLabel}
            <select
              id="lsa-filter-district"
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
            >
              <option value="ALL">{t.allDistrictsOption}</option>
              {availableDistricts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="lsa-filter-category">
            {t.categoryLabel}
            <select
              id="lsa-filter-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="ALL">{t.allCategoriesOption}</option>
              {Object.values(SERVICE_CATEGORIES).map((c) => (
                <option key={c.id} value={c.id}>
                  {plainLanguage ? c.plainLabel : c.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="lsa-filter-checks">
          <label>
            <input
              type="checkbox"
              checked={includeNational}
              onChange={(e) => setIncludeNational(e.target.checked)}
            />{' '}
            {t.includeNationalLabel}
          </label>
          <label>
            <input
              type="checkbox"
              checked={includeHistorical}
              onChange={(e) => setIncludeHistorical(e.target.checked)}
            />{' '}
            {t.includeHistoricalLabel}
          </label>
        </div>
      </section>
      </>}

      <nav aria-label="Legal aid workflow sections">
        <div className="lsa-tablist" role="tablist">
          {TAB_IDS.map((id) => {
            const selected = activeTab === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[id] = el;
                }}
                id={`lsa-tab-${id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls={`lsa-panel-${id}`}
                tabIndex={selected ? 0 : -1}
                className={`lsa-tab ${selected ? 'is-selected' : ''}`}
                onClick={() => setActiveTab(id)}
                onKeyDown={(e) => handleTabKeyDown(e, id)}
              >
                {id === 'caseGuide' ? legalAidCopy(language).tab : t.tabs[id]}
              </button>
            );
          })}
        </div>
      </nav>

      <section id="lsa-panel-caseGuide" role="tabpanel" aria-labelledby="lsa-tab-caseGuide"
        className="lsa-panel" hidden={activeTab !== 'caseGuide'}>
        <LegalAidCaseGuide language={language} />
      </section>

      {/* TAB 1: ELIGIBILITY & OFFICIAL RULES */}
      {activeTab === 'eligibility' && (
        <section
          id="lsa-panel-eligibility"
          role="tabpanel"
          aria-labelledby="lsa-tab-eligibility"
          className="lsa-panel"
        >
          <h2>Jurisdiction-Aware Eligibility Check (Non-Inferring)</h2>
          <form className="lsa-form-card" onSubmit={handleRunEligibilityCheck}>
            <div className="lsa-form-grid">
              <label htmlFor="lsa-check-state">
                State / UT for Rule Lookup
                <select
                  id="lsa-check-state"
                  value={checkState}
                  onChange={(e) => setCheckState(e.target.value)}
                >
                  <option value="">-- Unspecified --</option>
                  {INDIAN_STATES_AND_UTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="lsa-check-category">
                Statutory / Income Category
                <select
                  id="lsa-check-category"
                  value={checkCategory}
                  onChange={(e) => setCheckCategory(e.target.value)}
                >
                  {SECTION_12_CATEGORIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.statuteSection}: {plainLanguage ? c.plainLabel : c.label}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="lsa-check-income">
                Annual Household Income (INR, optional for Section 12(a)–(g))
                <input
                  id="lsa-check-income"
                  type="number"
                  min="0"
                  placeholder="e.g. 240000"
                  value={checkIncome}
                  onChange={(e) => setCheckIncome(e.target.value)}
                />
              </label>
            </div>
            <button type="submit" className="lsa-primary-btn">
              Check Official Eligibility Rule
            </button>
          </form>

          {eligibilityResult && (
            <div className="lsa-result-card" role="region" aria-label="Eligibility assessment result">
              <div className="lsa-result-header">
                <strong>Assessment Status:</strong>{' '}
                <span className="lsa-badge">{eligibilityResult.status}</span>
                {eligibilityResult.status !==
                  ELIGIBILITY_ASSESSMENT_STATUS.AUTHORITATIVE_MATCH_STATUTORY_EXEMPT &&
                  eligibilityResult.status !==
                    ELIGIBILITY_ASSESSMENT_STATUS.AUTHORITATIVE_MATCH_INCOME_WITHIN_CEILING &&
                  eligibilityResult.status !==
                    ELIGIBILITY_ASSESSMENT_STATUS.AUTHORITATIVE_INCOME_ABOVE_CEILING && (
                    <span className="lsa-badge lsa-badge--warn">NO INFERENCE MADE</span>
                  )}
              </div>
              <p>{eligibilityResult.reason}</p>
              <dl className="lsa-meta-list">
                <div>
                  <dt>Category</dt>
                  <dd>{eligibilityResult.categoryLabel}</dd>
                </div>
                <div>
                  <dt>Applicable Income Ceiling</dt>
                  <dd>{eligibilityResult.appliedIncomeCeilingDisplay}</dd>
                </div>
                <div>
                  <dt>Fee</dt>
                  <dd>{eligibilityResult.feeDisplay}</dd>
                </div>
                <div>
                  <dt>Turnaround / Deadline</dt>
                  <dd>{eligibilityResult.deadlineDisplay}</dd>
                </div>
              </dl>
              {eligibilityResult.officialSourceUrl ? (
                <p>
                  Official Source:{' '}
                  <a
                    href={eligibilityResult.officialSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {eligibilityResult.officialSourceUrl}
                  </a>
                </p>
              ) : (
                <p className="lsa-muted">Official Source URL: UNAVAILABLE</p>
              )}
              <p className="lsa-disclaimer">{eligibilityResult.disclaimer}</p>
            </div>
          )}

          <h2>Official Legal Aid Eligibility Rules &amp; State Ceilings</h2>
          {officialRules.length === 0 ? (
            <p className="lsa-empty">
              No official eligibility rules match the selected jurisdiction and filters. No ceiling
              or eligibility is inferred.
            </p>
          ) : (
            <div className="lsa-card-list">
              {officialRules.map((rule) => (
                <article key={rule.id} className="lsa-record-card">
                  <div className="lsa-card-top">
                    <span className="lsa-badge lsa-badge--official">OFFICIAL RECORD</span>
                    <span className={badgeClassForVerification(rule.evaluation.verificationStatus)}>
                      {rule.evaluation.verificationStatus}
                    </span>
                    <span className="lsa-badge">{rule.evaluation.effectiveLifecycleStatus}</span>
                  </div>
                  <h3>{plainLanguage ? rule.plainTitle : rule.title}</h3>
                  <p className="lsa-muted">{rule.statuteSection}</p>
                  {rule.source?.conflictNote && (
                    <p className="lsa-alert-inline" role="alert">
                      <strong>CONFLICTING:</strong> {rule.source.conflictNote}
                    </p>
                  )}
                  {rule.evaluation.missingFields.length > 0 && (
                    <p className="lsa-alert-inline" role="alert">
                      <strong>INCOMPLETE:</strong> Missing fields:{' '}
                      {rule.evaluation.missingFields.join(', ')}
                    </p>
                  )}
                  <dl className="lsa-meta-list">
                    <div>
                      <dt>Authority</dt>
                      <dd>
                        {rule.authority.name} ({rule.authority.authorityType})
                      </dd>
                    </div>
                    <div>
                      <dt>Geography</dt>
                      <dd>
                        {rule.geography.state} ({rule.geography.jurisdictionLevel})
                      </dd>
                    </div>
                    <div>
                      <dt>Income Ceiling</dt>
                      <dd>{rule.displayCeiling}</dd>
                    </div>
                    <div>
                      <dt>Fee / Turnaround</dt>
                      <dd>
                        {rule.displayFee} | Timeline: {rule.displayTimeline}
                      </dd>
                    </div>
                    <div>
                      <dt>Publication / Effective / Verified</dt>
                      <dd>
                        Pub: {rule.effectivePeriod?.publicationDate || 'UNKNOWN'} | Eff:{' '}
                        {rule.effectivePeriod?.effectiveFrom || 'UNKNOWN'} to{' '}
                        {rule.effectivePeriod?.effectiveTo || 'Active'} | Verified:{' '}
                        {rule.effectivePeriod?.lastVerifiedAt || 'UNKNOWN'}
                      </dd>
                    </div>
                    <div>
                      <dt>Official Source</dt>
                      <dd>
                        {rule.evaluation.safeOfficialUrl ? (
                          <a
                            href={rule.evaluation.safeOfficialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {rule.source?.sourceTitle || rule.evaluation.safeOfficialUrl}
                          </a>
                        ) : (
                          'UNAVAILABLE'
                        )}
                      </dd>
                    </div>
                  </dl>
                  <div className="lsa-card-actions">
                    <button
                      type="button"
                      className="lsa-link-btn"
                      onClick={() =>
                        handleJumpToReview(
                          rule.id,
                          'ELIGIBILITY_RULE',
                          REVIEW_QUEUE_TYPE.OUTDATED_ENTRY
                        )
                      }
                    >
                      Flag Outdated / Correction
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: DLSA / SLSA / TLSC DIRECTORY */}
      {activeTab === 'directory' && (
        <section
          id="lsa-panel-directory"
          role="tabpanel"
          aria-labelledby="lsa-tab-directory"
          className="lsa-panel"
        >
          <div className="lsa-panel-header">
            <h2>DLSA / SLSA / TLSC / NALSA Official Directory</h2>
            <label htmlFor="lsa-filter-authority-type">
              Authority Level
              <select
                id="lsa-filter-authority-type"
                value={selectedAuthorityType}
                onChange={(e) => setSelectedAuthorityType(e.target.value)}
              >
                <option value="ALL">All Levels (NALSA / SLSA / DLSA / TLSC)</option>
                {Object.values(AUTHORITY_TYPES).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.shortLabel} — {a.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {officialDirectory.length === 0 ? (
            <p className="lsa-empty">
              No verified directory offices match the selected state, district, or authority type.
            </p>
          ) : (
            <div className="lsa-card-list">
              {officialDirectory.map((entry) => (
                <article key={entry.id} className="lsa-record-card">
                  <div className="lsa-card-top">
                    <span className="lsa-badge lsa-badge--official">
                      {entry.authority.authorityType}
                    </span>
                    <span className={badgeClassForVerification(entry.evaluation.verificationStatus)}>
                      {entry.evaluation.verificationStatus}
                    </span>
                  </div>
                  <h3>{entry.authority.name}</h3>
                  <p>{entry.address}</p>
                  {entry.source?.conflictNote && (
                    <p className="lsa-alert-inline" role="alert">
                      <strong>CONFLICTING:</strong> {entry.source.conflictNote}
                    </p>
                  )}
                  <dl className="lsa-meta-list">
                    <div>
                      <dt>Jurisdiction</dt>
                      <dd>
                        {entry.geography.state}
                        {entry.geography.district ? ` / ${entry.geography.district}` : ''}
                        {entry.geography.taluk ? ` / Taluk: ${entry.geography.taluk}` : ''}
                      </dd>
                    </div>
                    <div>
                      <dt>Front Office &amp; Hours</dt>
                      <dd>
                        Front Office: {entry.displayFrontOffice} | Hours:{' '}
                        {entry.displayOfficeHours}
                      </dd>
                    </div>
                    <div>
                      <dt>Helpline &amp; Channel</dt>
                      <dd>
                        Helpline: {entry.authority.helpline} | {entry.authority.applicationChannel}
                      </dd>
                    </div>
                    <div>
                      <dt>Accessibility</dt>
                      <dd>{entry.accessibilityNotes || 'UNKNOWN'}</dd>
                    </div>
                    <div>
                      <dt>Dates (Pub / Eff / Verified)</dt>
                      <dd>
                        {entry.effectivePeriod?.publicationDate || 'UNKNOWN'} /{' '}
                        {entry.effectivePeriod?.effectiveFrom || 'UNKNOWN'} /{' '}
                        {entry.effectivePeriod?.lastVerifiedAt || 'UNKNOWN'}
                      </dd>
                    </div>
                    <div>
                      <dt>Official Source</dt>
                      <dd>
                        {entry.evaluation.safeOfficialUrl ? (
                          <a
                            href={entry.evaluation.safeOfficialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {entry.source?.sourceTitle || entry.evaluation.safeOfficialUrl}
                          </a>
                        ) : (
                          'UNAVAILABLE'
                        )}
                      </dd>
                    </div>
                  </dl>
                  <div className="lsa-card-actions">
                    <button
                      type="button"
                      className="lsa-link-btn"
                      onClick={() =>
                        handleJumpToReview(
                          entry.id,
                          'DIRECTORY_ENTRY',
                          REVIEW_QUEUE_TYPE.CORRECTION
                        )
                      }
                    >
                      Report Directory Correction
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: PLAIN-LANGUAGE STEPS, GLOSSARY & ROLE CHECKLISTS */}
      {activeTab === 'guidance' && (
        <section
          id="lsa-panel-guidance"
          role="tabpanel"
          aria-labelledby="lsa-tab-guidance"
          className="lsa-panel"
        >
          <h2>Plain-Language Application Steps</h2>
          <ol className="lsa-steps-list">
            {PLAIN_LANGUAGE_STEPS.map((step) => (
              <li key={step.id} className="lsa-step-card">
                <h3>
                  Step {step.stepNumber}: {step.title}
                </h3>
                <p>
                  {language !== 'en' && step.translations[language]
                    ? step.translations[language]
                    : step.plainSummary}
                </p>
              </li>
            ))}
          </ol>

          <h2>Role-Specific Application Checklists</h2>
          <div className="lsa-form-card">
            <label htmlFor="lsa-role-select">
              Select Applicant / Helper Role
              <select
                id="lsa-role-select"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
              >
                {Object.values(APPLICANT_ROLES).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="lsa-muted">
              Checklist progress: {completedCount} of {activeChecklist.length} completed
            </p>
            <ul className="lsa-checklist">
              {activeChecklist.map((item) => (
                <li key={item.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={Boolean(checklistProgress[item.id])}
                      onChange={() => handleToggleChecklistItem(item.id)}
                    />{' '}
                    {item.text}
                  </label>
                </li>
              ))}
            </ul>
          </div>

          <h2>Legal Aid Glossary</h2>
          <label htmlFor="lsa-glossary-search" className="lsa-glossary-search">
            Filter Glossary Terms
            <input
              id="lsa-glossary-search"
              type="search"
              placeholder="Search NALSA, DLSA, TLSC, PLV, Lok Adalat..."
              value={glossaryQuery}
              onChange={(e) => setGlossaryQuery(e.target.value)}
            />
          </label>
          <dl className="lsa-glossary-list">
            {filteredGlossary.map((g) => (
              <div key={g.term} className="lsa-glossary-item">
                <dt>
                  {g.term} {plainLanguage ? `(${g.plainTerm})` : ''}
                </dt>
                <dd>{g.definition}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* TAB 4: PRIVATE CASE TIMELINE & CHRONOLOGY DOWNLOAD */}
      {activeTab === 'timeline' && (
        <section
          id="lsa-panel-timeline"
          role="tabpanel"
          aria-labelledby="lsa-tab-timeline"
          className="lsa-panel"
        >
          <h2>Private Case Progress Milestones</h2>
          <p className="lsa-muted">
            Case milestones are private to your session. Use masked diary numbers only (for example,
            DLSA-2026-XX42); never enter Aadhaar, PAN, phone numbers, emails, or OTPs.
          </p>

          {msError && (
            <div className="lsa-alert-box" role="alert">
              {msError}
            </div>
          )}

          <form className="lsa-form-card" onSubmit={handleAddMilestone}>
            <div className="lsa-form-grid">
              <label htmlFor="lsa-ms-case-title">
                Case / Matter Label (Non-PII)
                <input
                  id="lsa-ms-case-title"
                  type="text"
                  required
                  placeholder="e.g. Wage Dispute Bail Application"
                  value={msCaseTitle}
                  onChange={(e) => setMsCaseTitle(e.target.value)}
                />
              </label>

              <label htmlFor="lsa-ms-authority">
                Authority Type
                <select
                  id="lsa-ms-authority"
                  value={msAuthorityType}
                  onChange={(e) => setMsAuthorityType(e.target.value)}
                >
                  {Object.keys(AUTHORITY_TYPES).map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="lsa-ms-type">
                Milestone Type
                <select
                  id="lsa-ms-type"
                  value={msType}
                  onChange={(e) => setMsType(e.target.value)}
                >
                  {MILESTONE_TYPES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="lsa-ms-date">
                Milestone Date
                <input
                  id="lsa-ms-date"
                  type="date"
                  required
                  value={msDate}
                  onChange={(e) => setMsDate(e.target.value)}
                />
              </label>

              <label htmlFor="lsa-ms-ref">
                Masked Diary / Reference ID (Optional)
                <input
                  id="lsa-ms-ref"
                  type="text"
                  placeholder="e.g. LSAMS-XX89"
                  value={msRefId}
                  onChange={(e) => setMsRefId(e.target.value)}
                />
              </label>
            </div>

            <label htmlFor="lsa-ms-notes">
              Factual Notes (No Sensitive PII)
              <textarea
                id="lsa-ms-notes"
                rows={3}
                value={msNotes}
                onChange={(e) => setMsNotes(e.target.value)}
              />
            </label>

            <div className="lsa-form-actions">
              <button type="submit" className="lsa-primary-btn">
                Add Private Milestone
              </button>
              <button
                type="button"
                className="lsa-secondary-btn"
                onClick={() => handleDownloadChronology('json')}
              >
                Download Chronology (JSON)
              </button>
              <button
                type="button"
                className="lsa-secondary-btn"
                onClick={() => handleDownloadChronology('markdown')}
              >
                Download Chronology (Markdown)
              </button>
            </div>
          </form>

          {milestones.length === 0 ? (
            <p className="lsa-empty">No private case milestones logged yet.</p>
          ) : (
            <ul className="lsa-card-list">
              {milestones.map((m) => (
                <li key={m.id} className="lsa-record-card">
                  <div className="lsa-card-top">
                    <span className="lsa-badge lsa-badge--private">{m.visibility}</span>
                    <span className="lsa-badge">{m.authorityType}</span>
                    <span>{m.milestoneDate}</span>
                  </div>
                  <h3>{m.caseTitle}</h3>
                  <p>
                    {MILESTONE_TYPES.find((tItem) => tItem.id === m.milestoneType)?.label ||
                      m.milestoneType}
                    {m.maskedReferenceId ? ` — Ref: ${m.maskedReferenceId}` : ''}
                  </p>
                  {m.notes && <p className="lsa-muted">{m.notes}</p>}
                  <button
                    type="button"
                    className="lsa-link-btn"
                    onClick={() => handleDeleteMilestone(m.id)}
                  >
                    Remove Milestone
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* TAB 5: COMMUNITY OBSERVATIONS (PRIVATE BY DEFAULT & SEPARATED) */}
      {activeTab === 'observations' && (
        <section
          id="lsa-panel-observations"
          role="tabpanel"
          aria-labelledby="lsa-tab-observations"
          className="lsa-panel"
        >
          <h2>Community Observations (Separate from Official Records)</h2>
          <p className="lsa-banner lsa-banner--warn">
            Community observations describe practical counter/accessibility conditions and are{' '}
            <strong>never</strong> official legal rules. New entries stay <strong>PRIVATE</strong>{' '}
            unless you explicitly share them and a moderator approves publication.
          </p>

          {obsError && (
            <div className="lsa-alert-box" role="alert">
              {obsError}
            </div>
          )}
          {obsFeedback && (
            <div className="lsa-banner lsa-banner--verified" role="status">
              {obsFeedback}
            </div>
          )}

          <form className="lsa-form-card" onSubmit={handleSubmitObservation}>
            <div className="lsa-form-grid">
              <label htmlFor="lsa-obs-target">
                Related Authority Office
                <select
                  id="lsa-obs-target"
                  value={obsTargetId}
                  onChange={(e) => setObsTargetId(e.target.value)}
                >
                  {store.directoryEntries.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.authority.name}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="lsa-obs-category">
                Observation Category
                <select
                  id="lsa-obs-category"
                  value={obsCategory}
                  onChange={(e) => setObsCategory(e.target.value)}
                >
                  <option value="ACCESSIBILITY_AND_QUEUE">Accessibility &amp; Signage</option>
                  <option value="COUNTER_WAIT_TIME">Front Office Queue / Desk Availability</option>
                  <option value="PLV_ASSISTANCE">Para-Legal Volunteer Desk</option>
                </select>
              </label>
            </div>

            <label htmlFor="lsa-obs-title">
              Observation Summary
              <input
                id="lsa-obs-title"
                type="text"
                required
                placeholder="e.g. Wheelchair ramp available at East Gate"
                value={obsTitle}
                onChange={(e) => setObsTitle(e.target.value)}
              />
            </label>

            <label htmlFor="lsa-obs-notes">
              Factual Details (No Sensitive PII)
              <textarea
                id="lsa-obs-notes"
                rows={3}
                required
                value={obsNotes}
                onChange={(e) => setObsNotes(e.target.value)}
              />
            </label>

            <label className="lsa-inline-check">
              <input
                type="checkbox"
                checked={obsShareForModeration}
                onChange={(e) => setObsShareForModeration(e.target.checked)}
              />{' '}
              Explicitly share for human moderation (unchecked = keep strictly PRIVATE)
            </label>

            <button type="submit" className="lsa-primary-btn">
              Save Observation
            </button>
          </form>

          <div className="lsa-panel-header">
            <h3>Visible Observations</h3>
            <label htmlFor="lsa-obs-mod-role">
              Acting Role
              <select
                id="lsa-obs-mod-role"
                value={modRole}
                onChange={(e) => setModRole(e.target.value)}
              >
                <option value="citizen">Citizen</option>
                {ALLOWED_REVIEWER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <ul className="lsa-card-list">
            {observations.map((obs) => (
              <li key={obs.id} className="lsa-record-card">
                <div className="lsa-card-top">
                  <span className="lsa-badge">COMMUNITY OBSERVATION (NON-OFFICIAL)</span>
                  <span className="lsa-badge lsa-badge--private">{obs.visibility}</span>
                </div>
                <h3>{obs.title}</h3>
                <p>{obs.notes}</p>
                <p className="lsa-muted">
                  State: {obs.state} | Target: {obs.targetId}
                </p>
                {obs.visibility === OBSERVATION_VISIBILITY.PRIVATE && obs.createdBy === actorId && (
                  <button
                    type="button"
                    className="lsa-secondary-btn"
                    onClick={() => handleShareObservation(obs.id)}
                  >
                    Share for Moderation
                  </button>
                )}
                {obs.visibility === OBSERVATION_VISIBILITY.SHARED_PENDING_MODERATION && (
                  <div className="lsa-mod-controls">
                    <input
                      type="text"
                      aria-label={`Moderation rationale for ${obs.id}`}
                      placeholder="Moderation rationale..."
                      value={modRationaleMap[obs.id] || ''}
                      onChange={(e) =>
                        setModRationaleMap((prev) => ({ ...prev, [obs.id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="lsa-secondary-btn"
                      onClick={() => handleModerateObservation(obs.id, 'APPROVE')}
                    >
                      Approve Public
                    </button>
                    <button
                      type="button"
                      className="lsa-link-btn"
                      onClick={() => handleModerateObservation(obs.id, 'REJECT')}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* TAB 6: HUMAN REVIEW QUEUE & AUDIT HISTORY */}
      {activeTab === 'review' && (
        <section
          id="lsa-panel-review"
          role="tabpanel"
          aria-labelledby="lsa-tab-review"
          className="lsa-panel"
        >
          <h2>Human Review Queue (Corrections, Conflicts &amp; Outdated Entries)</h2>

          {rqError && (
            <div className="lsa-alert-box" role="alert">
              {rqError}
            </div>
          )}
          {rqNotice && (
            <div className="lsa-banner lsa-banner--verified" role="status">
              {rqNotice}
            </div>
          )}

          <form className="lsa-form-card" onSubmit={handleSubmitReviewItem}>
            <div className="lsa-form-grid">
              <label htmlFor="lsa-rq-target">
                Target Record ID
                <input
                  id="lsa-rq-target"
                  type="text"
                  required
                  value={rqTargetId}
                  onChange={(e) => setRqTargetId(e.target.value)}
                />
              </label>

              <label htmlFor="lsa-rq-kind">
                Target Record Type
                <select
                  id="lsa-rq-kind"
                  value={rqTargetKind}
                  onChange={(e) => setRqTargetKind(e.target.value)}
                >
                  <option value="ELIGIBILITY_RULE">Eligibility Rule</option>
                  <option value="DIRECTORY_ENTRY">Directory Entry</option>
                </select>
              </label>

              <label htmlFor="lsa-rq-type">
                Report Type
                <select
                  id="lsa-rq-type"
                  value={rqType}
                  onChange={(e) => setRqType(e.target.value)}
                >
                  {Object.values(REVIEW_QUEUE_TYPE).map((rt) => (
                    <option key={rt} value={rt}>
                      {rt}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="lsa-rq-url">
                Official Evidence URL (Optional)
                <input
                  id="lsa-rq-url"
                  type="url"
                  placeholder="https://..."
                  value={rqEvidenceUrl}
                  onChange={(e) => setRqEvidenceUrl(e.target.value)}
                />
              </label>
            </div>

            <label htmlFor="lsa-rq-summary">
              Factual Report Summary
              <input
                id="lsa-rq-summary"
                type="text"
                required
                placeholder="Describe what is outdated, missing, conflicting, or duplicated"
                value={rqSummary}
                onChange={(e) => setRqSummary(e.target.value)}
              />
            </label>

            <label htmlFor="lsa-rq-conflict">
              Conflicting Official Claim (Optional)
              <input
                id="lsa-rq-conflict"
                type="text"
                value={rqConflictClaim}
                onChange={(e) => setRqConflictClaim(e.target.value)}
              />
            </label>

            <button type="submit" className="lsa-primary-btn">
              Submit to Human Review Queue
            </button>
          </form>

          <div className="lsa-panel-header">
            <h3>Queue Items</h3>
            <div className="lsa-inline-controls">
              <label htmlFor="lsa-rq-filter-status">
                Status
                <select
                  id="lsa-rq-filter-status"
                  value={rqFilterStatus}
                  onChange={(e) => setRqFilterStatus(e.target.value)}
                >
                  <option value="ALL">All Statuses</option>
                  {Object.values(REVIEW_QUEUE_STATUS).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor="lsa-rq-reviewer-role">
                Reviewer Role
                <select
                  id="lsa-rq-reviewer-role"
                  value={rqReviewerRole}
                  onChange={(e) => setRqReviewerRole(e.target.value)}
                >
                  {ALLOWED_REVIEWER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                  <option value="citizen">citizen (cannot resolve)</option>
                </select>
              </label>
            </div>
          </div>

          <ul className="lsa-card-list">
            {reviewQueueItems.map((item) => (
              <li key={item.id} className="lsa-record-card">
                <div className="lsa-card-top">
                  <span className="lsa-badge">{item.reportType}</span>
                  <span className="lsa-badge lsa-badge--warn">{item.status}</span>
                  <span>Reports: {item.duplicateCount || 1}</span>
                </div>
                <h3>
                  {item.targetId} ({item.targetKind})
                </h3>
                <p>{item.summary}</p>
                {item.conflictingClaim && (
                  <p className="lsa-muted">Conflicting claim: {item.conflictingClaim}</p>
                )}
                {item.resolutionNotes && (
                  <p className="lsa-muted">
                    Resolution ({item.resolvedBy}): {item.resolutionNotes}
                  </p>
                )}
                {item.status === REVIEW_QUEUE_STATUS.PENDING_REVIEW && (
                  <div className="lsa-mod-controls">
                    <input
                      type="text"
                      aria-label={`Resolution rationale for ${item.id}`}
                      placeholder="Mandatory resolution rationale..."
                      value={rqResolutionNotesMap[item.id] || ''}
                      onChange={(e) =>
                        setRqResolutionNotesMap((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="lsa-secondary-btn"
                      onClick={() =>
                        handleResolveReviewItem(item.id, REVIEW_QUEUE_STATUS.RESOLVED_APPROVED)
                      }
                    >
                      Verify / Approve
                    </button>
                    <button
                      type="button"
                      className="lsa-secondary-btn"
                      onClick={() =>
                        handleResolveReviewItem(item.id, REVIEW_QUEUE_STATUS.RESOLVED_CONFLICT)
                      }
                    >
                      Mark Conflicting
                    </button>
                    <button
                      type="button"
                      className="lsa-secondary-btn"
                      onClick={() =>
                        handleResolveReviewItem(item.id, REVIEW_QUEUE_STATUS.MARKED_OUTDATED)
                      }
                    >
                      Mark Outdated
                    </button>
                    <button
                      type="button"
                      className="lsa-link-btn"
                      onClick={() =>
                        handleResolveReviewItem(item.id, REVIEW_QUEUE_STATUS.MARKED_DUPLICATE)
                      }
                    >
                      Mark Duplicate
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>

          <h3>Immutable Audit History</h3>
          <ul className="lsa-audit-list">
            {auditHistory.map((a) => (
              <li key={a.id}>
                <code>{a.timestamp}</code> — <strong>{a.action}</strong> ({a.actorRole}:{' '}
                {a.actorId}) on <code>{a.targetId}</code>: {a.summary}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
