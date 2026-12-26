import YearGuide from '../features/reassessmentGuide/YearGuide';
import { useContext, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileWarning,
  Printer,
  RotateCcw,
  Save,
  Scale,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { LanguageContext } from '../context/LanguageContext';
import {
  AUTHORITY_REGISTRY,
  GEOGRAPHY_UNITS,
  PROPERTY_TAX_CATEGORIES,
  PROPERTY_TAX_REASSESSMENT_GLOSSARY,
  REALISTIC_NOTICE_FIXTURES,
  REFERENCE_EVALUATION_DATE,
  SAMPLE_HUMAN_REVIEW_ITEMS,
} from '../data/propertyTaxReassessmentFixtures.js';
import { getPlannerMessage } from '../data/propertyTaxReassessmentMessages.js';
import {
  CASE_TRACKER_STATUS,
  HUMAN_REVIEW_STATUS,
  HUMAN_REVIEW_TYPES,
  RULE_SOURCE_STATUS,
} from '../services/propertyTaxReassessmentModels.js';
import {
  buildObjectionJourneyChecklist,
  buildPrintableCaseSummary,
  computeTransparentWorksheet,
  createPrivateEvidenceNote,
  createReassessmentCase,
  linkAmendedNoticeToCase,
  lookupJurisdictionRules,
  registerCaseWithDuplicateCheck,
  resolveHumanReviewItem,
  submitForHumanReview,
  transitionCaseStatus,
} from '../services/propertyTaxReassessmentService.js';
import {
  clearPlannerState,
  loadPlannerState,
  savePlannerState,
} from '../services/propertyTaxReassessmentStorage.js';
import './PropertyTaxReassessmentPlannerPage.css';

const STEPS = [
  { id: 'step-1', key: 'step.1' },
  { id: 'step-2', key: 'step.2' },
  { id: 'step-3', key: 'step.3' },
  { id: 'step-4', key: 'step.4' },
  { id: 'step-5', key: 'step.5' },
];

const OCCUPANCY_CATEGORIES = PROPERTY_TAX_CATEGORIES.filter((c) => c.domain === 'occupancy');
const OBJECTION_GROUND_CATEGORIES = PROPERTY_TAX_CATEGORIES.filter((c) => c.domain === 'objection_ground');

function statusBadgeClass(status) {
  if (status === RULE_SOURCE_STATUS.VERIFIED) return 'ptax-badge ptax-badge--verified';
  if (status === RULE_SOURCE_STATUS.AMENDED) return 'ptax-badge ptax-badge--official';
  if (status === RULE_SOURCE_STATUS.CONFLICTING) return 'ptax-badge ptax-badge--danger';
  if (status === RULE_SOURCE_STATUS.STALE || status === RULE_SOURCE_STATUS.UNVERIFIED) {
    return 'ptax-badge ptax-badge--warning';
  }
  return 'ptax-badge ptax-badge--muted';
}

function localizeGlossaryItem(item, lang) {
  if (lang === 'hi') return { term: item.hiTerm || item.term, meaning: item.hiMeaning || item.plainMeaning };
  if (lang === 'bn') return { term: item.bnTerm || item.term, meaning: item.bnMeaning || item.plainMeaning };
  if (lang === 'ta') return { term: item.taTerm || item.term, meaning: item.taMeaning || item.plainMeaning };
  return { term: item.term, meaning: item.plainMeaning };
}

export default function PropertyTaxReassessmentPlannerPage({
  storage,
  todayIso = REFERENCE_EVALUATION_DATE,
  onPrint,
} = {}) {
  const langCtx = useContext(LanguageContext);
  const [localLang, setLocalLang] = useState(langCtx?.language || 'en');
  const activeLang = langCtx?.language || localLang;

  const t = (key, fallback = '') => getPlannerMessage(activeLang, key, fallback);
  const initialSaved = useMemo(() => loadPlannerState(storage), [storage]);

  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [lowBandwidthMode, setLowBandwidthMode] = useState(() => Boolean(initialSaved.state.lowBandwidthMode));
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [highlightedGlossaryId, setHighlightedGlossaryId] = useState(null);
  const tabRefs = useRef([]);

  // Step 1: Authority, geography & category state
  const [selectedAuthorityId, setSelectedAuthorityId] = useState(
    () => initialSaved.state.selectedAuthorityId || 'IN-DL-MCD'
  );
  const [selectedGeographyId, setSelectedGeographyId] = useState(
    () => initialSaved.state.selectedGeographyId || 'DL-MCD-CAT-C'
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    () => initialSaved.state.selectedCategoryId || 'self_occupied_residential'
  );
  const [assessmentDate, setAssessmentDate] = useState(todayIso);

  // Step 3: User-submitted worksheet observations
  const [coveredAreaSqM, setCoveredAreaSqM] = useState('85');
  const [buildingAgeYears, setBuildingAgeYears] = useState('14');
  const [assessedAnnualTaxInr, setAssessedAnnualTaxInr] = useState('18500');
  const [earlyPaymentEligible, setEarlyPaymentEligible] = useState(true);
  const [seniorCitizenEligible, setSeniorCitizenEligible] = useState(false);
  const [maskedPropertyRef, setMaskedPropertyRef] = useState('UPIC-XXXX-1042');
  const [noticeNumber, setNoticeNumber] = useState('MCD/2026/SN-4412');
  const [issuedDate, setIssuedDate] = useState('2026-11-05');
  const [serviceDate, setServiceDate] = useState('2026-11-10');

  // Step 4: Checklist, private notes & human review queue
  const [selectedGrounds, setSelectedGrounds] = useState(['wrong_usage_factor']);
  const [checkedMap, setCheckedMap] = useState(() => initialSaved.state.checkedMap || {});
  const [notes, setNotes] = useState(() => initialSaved.state.notes || []);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteError, setNoteError] = useState('');

  const [humanReviewItems, setHumanReviewItems] = useState(() =>
    initialSaved.state.humanReviewItems?.length
      ? initialSaved.state.humanReviewItems
      : [...SAMPLE_HUMAN_REVIEW_ITEMS]
  );
  const [reviewDraft, setReviewDraft] = useState({
    reviewType: HUMAN_REVIEW_TYPES.EXTRACTED_CLAUSE,
    title: '',
    summary: '',
    sourceUrl: '',
    extractedClauseText: '',
    confidence: '0.68',
  });
  const [reviewActorRole, setReviewActorRole] = useState('reviewer');
  const [reviewRationaleMap, setReviewRationaleMap] = useState({});
  const [reviewNotice, setReviewNotice] = useState('');

  // Step 5: Reassessment & appeal tracker + amended/duplicate notices + print preview
  const [cases, setCases] = useState(() => initialSaved.state.cases || []);
  const [caseError, setCaseError] = useState('');
  const [amendedDraft, setAmendedDraft] = useState({
    caseId: '',
    noticeNumber: '',
    issuedDate: '',
    serviceDate: '',
    assessedAnnualTaxInr: '',
    reason: '',
  });
  const [persistenceStatus, setPersistenceStatus] = useState(
    initialSaved.error || (initialSaved.state.savedAt ? `Loaded local draft (${initialSaved.state.savedAt.slice(0, 10)}).` : '')
  );
  const [printablePreview, setPrintablePreview] = useState('');

  const availableGeographies = useMemo(
    () => GEOGRAPHY_UNITS.filter((g) => g.authorityId === selectedAuthorityId),
    [selectedAuthorityId]
  );

  const lookup = useMemo(
    () =>
      lookupJurisdictionRules({
        authorityId: selectedAuthorityId,
        geographyId: selectedGeographyId,
        categoryId: selectedCategoryId,
        assessmentDate,
        referenceDate: todayIso,
      }),
    [selectedAuthorityId, selectedGeographyId, selectedCategoryId, assessmentDate, todayIso]
  );

  const worksheet = useMemo(
    () =>
      computeTransparentWorksheet({
        authorityId: selectedAuthorityId,
        geographyId: selectedGeographyId,
        categoryId: selectedCategoryId,
        assessmentDate,
        referenceDate: todayIso,
        inputs: {
          coveredAreaSqM,
          buildingAgeYears,
          assessedAnnualTaxInr,
          earlyPaymentEligible,
          seniorCitizenEligible,
        },
      }),
    [
      selectedAuthorityId,
      selectedGeographyId,
      selectedCategoryId,
      assessmentDate,
      todayIso,
      coveredAreaSqM,
      buildingAgeYears,
      assessedAnnualTaxInr,
      earlyPaymentEligible,
      seniorCitizenEligible,
    ]
  );

  const duplicateCheck = useMemo(() => {
    if (cases.length < 2) return [];
    const grouped = [];
    const seen = new Map();
    cases.forEach((c) => {
      const k = `${c.authorityId}::${c.maskedPropertyRef}::${c.assessmentYear}`;
      if (!seen.has(k)) seen.set(k, []);
      seen.get(k).push(c);
    });
    for (const [groupKey, list] of seen.entries()) {
      if (list.length > 1) {
        const amounts = new Set(list.map((x) => x.assessedAnnualTaxInr).filter((v) => v !== null));
        grouped.push({
          groupKey,
          count: list.length,
          hasConflictingAmounts: amounts.size > 1,
          message:
            amounts.size > 1
              ? `Conflicting duplicate records (${list.length}) for ${list[0].maskedPropertyRef} (${list[0].assessmentYear}).`
              : `Duplicate records (${list.length}) detected for ${list[0].maskedPropertyRef} (${list[0].assessmentYear}).`,
        });
      }
    }
    return grouped;
  }, [cases]);

  const checklist = useMemo(
    () =>
      buildObjectionJourneyChecklist({
        lookup,
        objectionGroundIds: selectedGrounds,
        duplicateFindings: duplicateCheck,
        serviceDate,
        checkedMap,
      }),
    [lookup, selectedGrounds, duplicateCheck, serviceDate, checkedMap]
  );

  const openGlossaryTerm = (termId) => {
    setHighlightedGlossaryId(termId);
    setGlossaryOpen(true);
  };

  const handleLanguageChange = (nextLang) => {
    if (langCtx?.setLanguage) langCtx.setLanguage(nextLang);
    setLocalLang(nextLang);
  };

  const handleAuthorityChange = (nextAuthId) => {
    setSelectedAuthorityId(nextAuthId);
    const matching = GEOGRAPHY_UNITS.filter((g) => g.authorityId === nextAuthId);
    setSelectedGeographyId(matching[0]?.id || '');
  };

  const handleLoadFixture = (fixtureId) => {
    const fixture = REALISTIC_NOTICE_FIXTURES.find((f) => f.fixtureId === fixtureId);
    if (!fixture) return;
    setSelectedAuthorityId(fixture.authorityId);
    setSelectedGeographyId(fixture.geographyId);
    setSelectedCategoryId(fixture.categoryId);
    setAssessmentDate(fixture.assessmentDate);
    setCoveredAreaSqM(String(fixture.coveredAreaSqM));
    setBuildingAgeYears(String(fixture.buildingAgeYears));
    setAssessedAnnualTaxInr(String(fixture.assessedAnnualTaxInr));
    setEarlyPaymentEligible(Boolean(fixture.earlyPaymentEligible));
    setSeniorCitizenEligible(Boolean(fixture.seniorCitizenEligible));
    setMaskedPropertyRef(fixture.maskedPropertyRef);
    setNoticeNumber(fixture.noticeNumber);
    setIssuedDate(fixture.issuedDate);
    setServiceDate(fixture.serviceDate);
    setSelectedGrounds(fixture.objectionGroundIds);

    const fixtureLookup = lookupJurisdictionRules({
      authorityId: fixture.authorityId,
      geographyId: fixture.geographyId,
      categoryId: fixture.categoryId,
      assessmentDate: fixture.assessmentDate,
      referenceDate: todayIso,
    });
    const baseCaseRes = createReassessmentCase({
      authorityId: fixture.authorityId,
      geographyId: fixture.geographyId,
      categoryId: fixture.categoryId,
      maskedPropertyRef: fixture.maskedPropertyRef,
      noticeNumber: fixture.noticeNumber,
      issuedDate: fixture.issuedDate,
      serviceDate: fixture.serviceDate,
      assessedAnnualTaxInr: fixture.assessedAnnualTaxInr,
      assessmentYear: fixture.assessmentYear,
      objectionGroundIds: fixture.objectionGroundIds,
      lookup: fixtureLookup,
      nowIso: `${todayIso}T09:00:00Z`,
    });

    if (baseCaseRes.ok) {
      let seededCase = baseCaseRes.caseRecord;
      if (fixture.amendedNotice) {
        const linked = linkAmendedNoticeToCase({
          caseRecord: seededCase,
          amendedNotice: fixture.amendedNotice,
          lookup: fixtureLookup,
          nowIso: `${todayIso}T09:05:00Z`,
        });
        if (linked.ok) seededCase = linked.caseRecord;
      }
      let nextCases = [seededCase];
      if (fixture.duplicateNotice) {
        const dupRes = createReassessmentCase({
          authorityId: fixture.authorityId,
          geographyId: fixture.geographyId,
          categoryId: fixture.categoryId,
          maskedPropertyRef: fixture.maskedPropertyRef,
          noticeNumber: fixture.duplicateNotice.noticeNumber,
          issuedDate: fixture.duplicateNotice.issuedDate,
          serviceDate: fixture.duplicateNotice.serviceDate,
          assessedAnnualTaxInr: fixture.duplicateNotice.assessedAnnualTaxInr,
          assessmentYear: fixture.assessmentYear,
          objectionGroundIds: fixture.objectionGroundIds,
          lookup: fixtureLookup,
          nowIso: `${todayIso}T09:10:00Z`,
        });
        if (dupRes.ok) nextCases = [dupRes.caseRecord, ...nextCases];
      }
      setCases((prev) => [...nextCases, ...prev]);
    }
    setPersistenceStatus(`Loaded realistic fixture "${fixture.label}".`);
  };

  const handleStepKeyDown = (e, idx) => {
    let nextIdx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % STEPS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + STEPS.length) % STEPS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = STEPS.length - 1;
    else return;
    e.preventDefault();
    setActiveStepIndex(nextIdx);
    tabRefs.current[nextIdx]?.focus();
  };

  const handleAddNote = (e) => {
    e.preventDefault();
    setNoteError('');
    const res = createPrivateEvidenceNote({
      title: noteTitle,
      body: noteBody,
      relatedNoticeNumber: noticeNumber,
      nowIso: `${todayIso}T10:00:00Z`,
    });
    if (!res.ok) {
      setNoteError(res.error);
      return;
    }
    setNotes((prev) => [res.note, ...prev]);
    setNoteTitle('');
    setNoteBody('');
  };

  const handleSubmitReviewItem = (e) => {
    e.preventDefault();
    setReviewNotice('');
    const res = submitForHumanReview({
      reviewType: reviewDraft.reviewType,
      authorityId: selectedAuthorityId,
      title: reviewDraft.title,
      summary: reviewDraft.summary,
      sourceUrl: reviewDraft.sourceUrl,
      extractedClauseText: reviewDraft.extractedClauseText,
      confidence: reviewDraft.confidence,
      nowIso: `${todayIso}T10:15:00Z`,
    });
    if (!res.ok) {
      setReviewNotice(res.error);
      return;
    }
    setHumanReviewItems((prev) => [res.item, ...prev]);
    setReviewDraft({
      reviewType: HUMAN_REVIEW_TYPES.EXTRACTED_CLAUSE,
      title: '',
      summary: '',
      sourceUrl: '',
      extractedClauseText: '',
      confidence: '0.68',
    });
    setReviewNotice('Submitted to human review queue.');
  };

  const handleResolveReview = (reviewId, decision) => {
    setReviewNotice('');
    const target = humanReviewItems.find((item) => item.reviewId === reviewId);
    const res = resolveHumanReviewItem({
      item: target,
      decision,
      reviewerActor: { userId: 'local-reviewer-1', role: reviewActorRole },
      rationale: reviewRationaleMap[reviewId] || '',
      nowIso: `${todayIso}T10:30:00Z`,
    });
    if (!res.ok) {
      setReviewNotice(res.error);
      return;
    }
    setHumanReviewItems((prev) => prev.map((item) => (item.reviewId === reviewId ? res.item : item)));
    setReviewNotice(`Review item updated to "${decision}".`);
  };

  const handleCreateCase = () => {
    setCaseError('');
    const res = createReassessmentCase({
      authorityId: selectedAuthorityId,
      geographyId: selectedGeographyId,
      categoryId: selectedCategoryId,
      maskedPropertyRef,
      noticeNumber,
      issuedDate,
      serviceDate,
      assessedAnnualTaxInr,
      objectionGroundIds: selectedGrounds,
      lookup,
      nowIso: `${todayIso}T11:00:00Z`,
    });
    if (!res.ok) {
      setCaseError(res.error);
      return;
    }
    const checked = registerCaseWithDuplicateCheck(cases, res.caseRecord);
    setCases(checked.cases);
    setCaseError(
      checked.hasDuplicateOrConflict
        ? `Case added, and duplicate/conflict check flagged ${checked.duplicateFindings.length} matching group(s).`
        : ''
    );
  };

  const handleLinkAmendedNotice = (e) => {
    e.preventDefault();
    setCaseError('');
    const targetId = amendedDraft.caseId || cases[0]?.caseId;
    const target = cases.find((c) => c.caseId === targetId);
    if (!target) {
      setCaseError('Log or load a base assessment case first before linking an amended notice.');
      return;
    }
    const res = linkAmendedNoticeToCase({
      caseRecord: target,
      amendedNotice: amendedDraft,
      lookup,
      nowIso: `${todayIso}T11:30:00Z`,
    });
    if (!res.ok) {
      setCaseError(res.error);
      return;
    }
    setCases((prev) => prev.map((c) => (c.caseId === target.caseId ? res.caseRecord : c)));
    setAmendedDraft({
      caseId: '',
      noticeNumber: '',
      issuedDate: '',
      serviceDate: '',
      assessedAnnualTaxInr: '',
      reason: '',
    });
  };

  const handleTransitionCase = (caseId, toStatus) => {
    const target = cases.find((c) => c.caseId === caseId);
    const res = transitionCaseStatus({
      caseRecord: target,
      toStatus,
      nowIso: `${todayIso}T12:00:00Z`,
    });
    if (!res.ok) {
      setCaseError(res.error);
      return;
    }
    setCases((prev) => prev.map((c) => (c.caseId === caseId ? res.caseRecord : c)));
  };

  const handleSaveLocal = () => {
    const res = savePlannerState(
      {
        selectedAuthorityId,
        selectedGeographyId,
        selectedCategoryId,
        checkedMap,
        notes,
        cases,
        humanReviewItems,
        lowBandwidthMode,
      },
      storage
    );
    setPersistenceStatus(res.ok ? `Saved locally in this browser (${res.savedAt.slice(0, 10)}).` : res.error);
  };

  const handleClearLocal = () => {
    const res = clearPlannerState(storage);
    setCheckedMap({});
    setNotes([]);
    setCases([]);
    setHumanReviewItems([...SAMPLE_HUMAN_REVIEW_ITEMS]);
    setPrintablePreview('');
    setPersistenceStatus(res.ok ? 'Cleared saved planner data from this browser.' : res.error);
  };

  const handlePrintPreview = () => {
    const summaryText = buildPrintableCaseSummary({
      lookup,
      worksheet,
      checklist,
      notes,
      cases,
      humanReviewItems,
      duplicateFindings: duplicateCheck,
      generatedAt: `${todayIso}T12:00:00Z`,
    });
    setPrintablePreview(summaryText);
    if (onPrint) onPrint(summaryText);
    else if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <main
      id="main-content"
      className={`ptax-planner ${lowBandwidthMode ? 'ptax-planner--low-bw' : ''}`}
      aria-label={t('page.title')}
    >
      <header className="ptax-header">
        <div className="ptax-header__top">
          <p className="ptax-eyebrow">{t('page.eyebrow')}</p>
          <div className="ptax-controls ptax-no-print">
            <label htmlFor="ptax-lang-select" className="ptax-label">
              Language
              <select
                id="ptax-lang-select"
                className="ptax-select"
                value={activeLang}
                onChange={(e) => handleLanguageChange(e.target.value)}
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="bn">বাংলা (Bengali)</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </select>
            </label>

            <button
              type="button"
              className="ptax-btn"
              aria-pressed={lowBandwidthMode}
              onClick={() => setLowBandwidthMode((v) => !v)}
            >
              {lowBandwidthMode ? t('banner.lowBandwidthOn') : t('banner.lowBandwidthOff')}
            </button>

            <button
              type="button"
              className="ptax-btn"
              aria-expanded={glossaryOpen}
              aria-controls="ptax-glossary-drawer"
              onClick={() => setGlossaryOpen((v) => !v)}
            >
              <BookOpen size={15} aria-hidden="true" />
              <span>{t('glossary.toggle')}</span>
            </button>
          </div>
        </div>

        <h1 className="ptax-title">{t('page.title')}</h1>
        <p className="ptax-subtitle">{t('page.subtitle')}</p>
      </header>

      <div className="ptax-banner" role="region" aria-label="Official vs User Data Separation">
        <strong>{t('banner.separation')}</strong>{' '}
        <span>{t('banner.languageNote')}</span>
      </div>

      <div className="ptax-banner ptax-banner--warning" role="note">
        <AlertTriangle size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
        <strong>{t('banner.noLegalConclusion')}</strong>{' '}
        <span>{t('privacy.notice')}</span>
      </div>

      <YearGuide />

      {glossaryOpen && (
        <aside id="ptax-glossary-drawer" className="ptax-glossary-drawer" aria-label={t('glossary.title')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{t('glossary.title')}</h2>
            <button type="button" className="ptax-btn" onClick={() => setGlossaryOpen(false)}>
              Close Glossary
            </button>
          </div>
          <div className="ptax-grid" style={{ marginTop: '0.75rem' }}>
            {PROPERTY_TAX_REASSESSMENT_GLOSSARY.map((item) => {
              const loc = localizeGlossaryItem(item, activeLang);
              const isHighlighted = highlightedGlossaryId === item.id;
              return (
                <article
                  key={item.id}
                  className="ptax-card"
                  style={{
                    marginBottom: 0,
                    borderColor: isHighlighted ? '#1d4ed8' : undefined,
                    borderWidth: isHighlighted ? '2px' : undefined,
                  }}
                >
                  <h3 style={{ margin: '0 0 0.35rem', fontSize: '0.96rem' }}>{loc.term}</h3>
                  <p style={{ margin: '0 0 0.45rem', fontSize: '0.86rem' }}>{loc.meaning}</p>
                  <a
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: '0.78rem', color: '#1e3a8a' }}
                  >
                    {item.sourceLabel}
                  </a>
                </article>
              );
            })}
          </div>
        </aside>
      )}

      <nav className="ptax-stepper ptax-no-print" role="tablist" aria-label="Planner Workflow Steps">
        {STEPS.map((step, idx) => (
          <button
            key={step.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`${step.id}-tab`}
            type="button"
            role="tab"
            className="ptax-step-tab"
            aria-selected={activeStepIndex === idx}
            aria-controls={`${step.id}-panel`}
            tabIndex={activeStepIndex === idx ? 0 : -1}
            onClick={() => setActiveStepIndex(idx)}
            onKeyDown={(e) => handleStepKeyDown(e, idx)}
          >
            {t(step.key)}
          </button>
        ))}
      </nav>

      {/* STEP 1: Authority, Geography & Fixtures */}
      {activeStepIndex === 0 && (
        <section
          id="step-1-panel"
          role="tabpanel"
          aria-labelledby="step-1-tab"
          className="ptax-card ptax-card--official"
        >
          <h2 style={{ marginTop: 0 }}>Step 1: Select Municipal Authority, Geography &amp; Property Category</h2>
          <div className="ptax-grid">
            <div className="ptax-field">
              <label htmlFor="ptax-authority" className="ptax-label">
                Municipal Authority (ULB)
              </label>
              <select
                id="ptax-authority"
                className="ptax-select"
                value={selectedAuthorityId}
                onChange={(e) => handleAuthorityChange(e.target.value)}
              >
                {AUTHORITY_REGISTRY.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.stateName}) {a.verified ? '— Verified Registry' : '— Unverified'}
                  </option>
                ))}
                <option value="IN-XX-UNKNOWN">Simulate Unknown ULB (Failed Lookup Test)</option>
              </select>
            </div>

            <div className="ptax-field">
              <label htmlFor="ptax-geography" className="ptax-label">
                Zone / Ward / Street Category
              </label>
              <select
                id="ptax-geography"
                className="ptax-select"
                value={selectedGeographyId}
                onChange={(e) => setSelectedGeographyId(e.target.value)}
              >
                {availableGeographies.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} {g.hasVerifiedRateSchedule ? '' : '(Missing Rate Schedule)'}
                  </option>
                ))}
                {availableGeographies.length === 0 && (
                  <option value="">No geographies indexed for this authority</option>
                )}
              </select>
            </div>

            <div className="ptax-field">
              <label htmlFor="ptax-category" className="ptax-label">
                Occupancy Category
              </label>
              <select
                id="ptax-category"
                className="ptax-select"
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
              >
                {OCCUPANCY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="ptax-field">
              <label htmlFor="ptax-assessment-date" className="ptax-label">
                Assessment / Notice Effective Date
              </label>
              <input
                id="ptax-assessment-date"
                type="date"
                className="ptax-input"
                value={assessmentDate}
                onChange={(e) => setAssessmentDate(e.target.value)}
              />
            </div>
          </div>

          <div style={{ marginTop: '1rem' }} aria-live="polite">
            {!lookup.ok ? (
              <div className="ptax-banner ptax-banner--danger" role="alert">
                <strong>Lookup Failed ({lookup.errorCode}):</strong> {lookup.error}
              </div>
            ) : (
              <div className="ptax-card" style={{ marginBottom: 0, background: '#f8fafc' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  <span className="ptax-badge ptax-badge--official">Official Authority</span>
                  <strong>{lookup.authority.name}</strong>
                  <span className={lookup.authority.verified ? 'ptax-badge ptax-badge--verified' : 'ptax-badge ptax-badge--warning'}>
                    {lookup.authority.verified ? 'Verified Portal' : 'Unverified Schedule'}
                  </span>
                </div>
                <p style={{ margin: '0.5rem 0', fontSize: '0.88rem' }}>
                  <strong>Statute:</strong> {lookup.authority.statutoryAct || 'Unverified'} &bull;{' '}
                  <strong>Method:</strong> {lookup.authority.assessmentSystem || 'Unverified'}
                </p>
                {lookup.uncertaintyFlags.length > 0 && (
                  <ul className="ptax-list" aria-label="Jurisdiction uncertainty flags">
                    {lookup.uncertaintyFlags.map((flag) => (
                      <li key={flag} style={{ color: '#92400e', fontSize: '0.86rem' }}>
                        {flag}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div style={{ marginTop: '1rem' }} className="ptax-no-print">
            <h3 style={{ fontSize: '0.96rem', marginBottom: '0.5rem' }}>Load Realistic Case Fixtures (Optional)</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {REALISTIC_NOTICE_FIXTURES.map((fx) => (
                <button
                  key={fx.fixtureId}
                  type="button"
                  className="ptax-btn"
                  onClick={() => handleLoadFixture(fx.fixtureId)}
                >
                  {fx.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* STEP 2: Official Rules, Sources, Freshness, Conflicts & Supersession */}
      {activeStepIndex === 1 && (
        <section
          id="step-2-panel"
          role="tabpanel"
          aria-labelledby="step-2-tab"
          className="ptax-card ptax-card--official"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0 }}>Step 2: Official Rules, Dated Sources &amp; Supersession History</h2>
            <span className="ptax-badge ptax-badge--official">Origin: Official Verified</span>
          </div>

          {lookup.uncertaintyFlags.length > 0 && (
            <div className="ptax-banner ptax-banner--warning" role="status" style={{ marginTop: '0.85rem' }}>
              <strong>Missing / Stale / Conflicting Rule Alerts:</strong>
              <ul className="ptax-list">
                {lookup.uncertaintyFlags.map((flag) => (
                  <li key={flag}>{flag}</li>
                ))}
              </ul>
            </div>
          )}

          {lookup.activeRules.length === 0 ? (
            <div className="ptax-banner ptax-banner--danger" role="alert" style={{ marginTop: '0.85rem' }}>
              No active verified valuation or rebate rules exist for this authority/geography on {assessmentDate}.
              Rates, fees, rebates, and objection deadlines will NOT be invented.
            </div>
          ) : (
            lookup.activeRules.map((rule) => (
              <article key={rule.ruleId} className="ptax-card" style={{ marginTop: '0.85rem' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{rule.title}</h3>
                  <span className={statusBadgeClass(rule.status)}>{rule.status}</span>
                  <span className="ptax-badge ptax-badge--muted">
                    Freshness: {rule.freshness?.state || 'unknown'}
                  </span>
                </div>

                <dl className="ptax-grid" style={{ marginTop: '0.75rem', fontSize: '0.86rem' }}>
                  <div>
                    <dt><strong>Source Circular &amp; Authority</strong></dt>
                    <dd style={{ margin: 0 }}>
                      {rule.source.circularNumber || 'Not specified'} — {rule.source.authorityName}
                    </dd>
                  </div>
                  <div>
                    <dt><strong>Publication &amp; Verification Dates</strong></dt>
                    <dd style={{ margin: 0 }}>
                      Published: {rule.source.publicationDate || 'Missing'} | Verified:{' '}
                      {rule.source.verificationDate || 'Missing'}
                    </dd>
                  </div>
                  <div>
                    <dt><strong>Effective Date Window</strong></dt>
                    <dd style={{ margin: 0 }}>
                      {rule.effectiveDates.effectiveFrom || 'Unknown'} to{' '}
                      {rule.effectiveDates.effectiveTo || 'Currently Active'} (AY {rule.effectiveDates.assessmentYear || 'N/A'})
                    </dd>
                  </div>
                  <div>
                    <dt><strong>Dated Official Source Link</strong></dt>
                    <dd style={{ margin: 0 }}>
                      {rule.source.url ? (
                        <a href={rule.source.url} target="_blank" rel="noopener noreferrer">
                          {rule.source.url} <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      ) : (
                        'Missing URL'
                      )}
                    </dd>
                  </div>
                </dl>

                <div style={{ marginTop: '0.75rem', fontSize: '0.86rem' }}>
                  <strong>Objection Rule ({rule.objectionRules?.statutorySection || 'Verify Statute'}):</strong>{' '}
                  {rule.objectionRules?.channelSummary || 'Unverified'} |{' '}
                  <strong>Filing Fee:</strong>{' '}
                  {rule.objectionRules?.filingFeeInr !== null && rule.objectionRules?.filingFeeInr !== undefined
                    ? `INR ${rule.objectionRules.filingFeeInr}`
                    : 'Unverified — confirm at municipal counter'}
                </div>

                {rule.rebates?.length > 0 && (
                  <div style={{ marginTop: '0.75rem' }}>
                    <strong style={{ fontSize: '0.86rem' }}>Published Rebates (Subject to Documentary Proof):</strong>
                    <ul className="ptax-list" style={{ fontSize: '0.85rem' }}>
                      {rule.rebates.map((rb) => (
                        <li key={rb.id}>
                          <strong>{rb.label}:</strong> {rb.eligibilityCondition}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {rule.source.supersessionHistory?.length > 0 && (
                  <div style={{ marginTop: '0.75rem' }}>
                    <strong style={{ fontSize: '0.86rem' }}>
                      Supersession History{' '}
                      <button
                        type="button"
                        className="ptax-glossary-trigger"
                        onClick={() => openGlossaryTerm('amended-notice')}
                      >
                        ? Explain
                      </button>
                    </strong>
                    <ul className="ptax-list" style={{ fontSize: '0.84rem' }}>
                      {rule.source.supersessionHistory.map((h, idx) => (
                        <li key={`${rule.ruleId}-hist-${idx}`}>
                          {h.circularNumber || h.version} (Published {h.publicationDate || 'N/A'}, Effective{' '}
                          {h.effectiveFrom || '?'} to {h.effectiveTo || '?'}) → Superseded by {h.supersededBy}:{' '}
                          {h.changeSummary}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            ))
          )}

          {lookup.supersededRules.length > 0 && (
            <div className="ptax-card" style={{ marginTop: '0.85rem', background: '#f8fafc' }}>
              <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Superseded / Historical Rules for Reference</h3>
              <ul className="ptax-list" style={{ fontSize: '0.85rem' }}>
                {lookup.supersededRules.map((sr) => (
                  <li key={sr.ruleId}>
                    <strong>{sr.title}</strong> ({sr.effectiveDates.effectiveFrom} to {sr.effectiveDates.effectiveTo}) —{' '}
                    <span className="ptax-badge ptax-badge--muted">{sr.status}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* STEP 3: Transparent Calculation Worksheet */}
      {activeStepIndex === 2 && (
        <section id="step-3-panel" role="tabpanel" aria-labelledby="step-3-tab">
          <div className="ptax-card ptax-card--user">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0 }}>Step 3: Transparent Calculation Worksheet</h2>
              <span className="ptax-badge ptax-badge--user">Inputs: User-Submitted Observations</span>
            </div>

            <div className="ptax-grid" style={{ marginTop: '0.85rem' }}>
              <div className="ptax-field">
                <label htmlFor="ptax-area" className="ptax-label">
                  Covered / Built-Up Area (sq.m)
                  <button
                    type="button"
                    className="ptax-glossary-trigger"
                    onClick={() => openGlossaryTerm('unit-area-method')}
                  >
                    ? UAV/CVS
                  </button>
                </label>
                <input
                  id="ptax-area"
                  type="number"
                  min="0.1"
                  step="0.1"
                  className="ptax-input"
                  value={coveredAreaSqM}
                  onChange={(e) => setCoveredAreaSqM(e.target.value)}
                />
              </div>

              <div className="ptax-field">
                <label htmlFor="ptax-age" className="ptax-label">
                  Building Age (years)
                  <button
                    type="button"
                    className="ptax-glossary-trigger"
                    onClick={() => openGlossaryTerm('age-depreciation')}
                  >
                    ? Depreciation
                  </button>
                </label>
                <input
                  id="ptax-age"
                  type="number"
                  min="0"
                  max="150"
                  className="ptax-input"
                  value={buildingAgeYears}
                  onChange={(e) => setBuildingAgeYears(e.target.value)}
                />
              </div>

              <div className="ptax-field">
                <label htmlFor="ptax-demand" className="ptax-label">
                  Notice Demand Amount (INR)
                </label>
                <input
                  id="ptax-demand"
                  type="number"
                  min="0"
                  className="ptax-input"
                  value={assessedAnnualTaxInr}
                  onChange={(e) => setAssessedAnnualTaxInr(e.target.value)}
                />
              </div>

              <div className="ptax-field">
                <label htmlFor="ptax-prop-ref" className="ptax-label">
                  Masked Property Ref (e.g. UPIC-XXXX-1042)
                </label>
                <input
                  id="ptax-prop-ref"
                  type="text"
                  className="ptax-input"
                  value={maskedPropertyRef}
                  onChange={(e) => setMaskedPropertyRef(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', marginTop: '0.85rem', fontSize: '0.88rem' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <input
                  type="checkbox"
                  checked={earlyPaymentEligible}
                  onChange={(e) => setEarlyPaymentEligible(e.target.checked)}
                />
                Evaluate Early-Bird Rebate (if published by ULB)
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <input
                  type="checkbox"
                  checked={seniorCitizenEligible}
                  onChange={(e) => setSeniorCitizenEligible(e.target.checked)}
                />
                Evaluate Senior Citizen / Women / PwD Rebate (if published)
              </label>
            </div>
          </div>

          <div className="ptax-card ptax-card--official" aria-live="polite">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3 style={{ margin: 0 }}>Rule-Based Worksheet Breakdown</h3>
              <span className="ptax-badge ptax-badge--official">
                Status: {worksheet.calculationStatus}
              </span>
            </div>

            {!worksheet.ok ? (
              <div className="ptax-banner ptax-banner--danger" role="alert" style={{ marginTop: '0.85rem' }}>
                <strong>Calculation Halted:</strong> {worksheet.error}
              </div>
            ) : (
              <>
                {worksheet.requiresHumanVerification && (
                  <div className="ptax-banner ptax-banner--warning" role="status" style={{ marginTop: '0.85rem' }}>
                    <strong>Provisional Worksheet Warning:</strong> This rule has stale or conflicting source flags.
                    Verify with a human reviewer or municipal circular before filing.
                  </div>
                )}

                <div className="ptax-table-wrap" style={{ marginTop: '0.85rem' }}>
                  <table className="ptax-table">
                    <thead>
                      <tr>
                        <th scope="col">Step</th>
                        <th scope="col">Formula Applied</th>
                        <th scope="col">Result</th>
                        <th scope="col">Source Origin &amp; Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {worksheet.steps.map((s) => (
                        <tr key={s.stepId}>
                          <th scope="row">{s.label}</th>
                          <td><code>{s.formulaText}</code></td>
                          <td>
                            {s.value} {s.unit}
                          </td>
                          <td>
                            {s.dataOrigin} ({s.publicationDate || 'N/A'})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <dl className="ptax-grid" style={{ marginTop: '0.9rem', fontSize: '0.9rem' }}>
                  <div className="ptax-card" style={{ marginBottom: 0 }}>
                    <dt><strong>Worksheet Net Estimate</strong></dt>
                    <dd style={{ margin: '0.25rem 0 0', fontSize: '1.2rem', fontWeight: 700 }}>
                      INR {worksheet.estimatedTaxInr}
                    </dd>
                  </div>
                  <div className="ptax-card" style={{ marginBottom: 0 }}>
                    <dt><strong>Entered Notice Demand</strong></dt>
                    <dd style={{ margin: '0.25rem 0 0', fontSize: '1.2rem', fontWeight: 700 }}>
                      {worksheet.userSubmittedObservations.assessedAnnualTaxInr !== null
                        ? `INR ${worksheet.userSubmittedObservations.assessedAnnualTaxInr}`
                        : 'Not entered'}
                    </dd>
                  </div>
                  <div className="ptax-card" style={{ marginBottom: 0 }}>
                    <dt><strong>Notice Variance (Demand − Estimate)</strong></dt>
                    <dd style={{ margin: '0.25rem 0 0', fontSize: '1.2rem', fontWeight: 700 }}>
                      {worksheet.varianceFromNoticeInr !== null ? `INR ${worksheet.varianceFromNoticeInr}` : 'N/A'}
                    </dd>
                  </div>
                </dl>

                <p style={{ marginTop: '0.75rem', fontSize: '0.84rem', color: '#475569' }}>
                  {worksheet.nonBindingNotice}
                </p>
              </>
            )}
          </div>
        </section>
      )}

      {/* STEP 4: Checklists, Private Evidence Notes & Human Review Queue */}
      {activeStepIndex === 3 && (
        <section id="step-4-panel" role="tabpanel" aria-labelledby="step-4-tab">
          <div className="ptax-card ptax-card--user">
            <h2 style={{ marginTop: 0 }}>
              <ClipboardCheck size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
              Step 4: Objection Checklist &amp; Private Evidence Notes
            </h2>

            <fieldset style={{ border: '1px solid #cbd5e1', borderRadius: 6, padding: '0.75rem' }}>
              <legend style={{ fontWeight: 700, fontSize: '0.88rem', padding: '0 0.4rem' }}>
                Select Applicable Objection Grounds
              </legend>
              <div className="ptax-grid">
                {OBJECTION_GROUND_CATEGORIES.map((ground) => (
                  <label key={ground.id} style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-start', fontSize: '0.86rem' }}>
                    <input
                      type="checkbox"
                      checked={selectedGrounds.includes(ground.id)}
                      onChange={() =>
                        setSelectedGrounds((prev) =>
                          prev.includes(ground.id) ? prev.filter((id) => id !== ground.id) : [...prev, ground.id]
                        )
                      }
                    />
                    <span>
                      <strong>{ground.label}</strong>
                      <br />
                      <small style={{ color: '#475569' }}>{ground.plainLanguageHint}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div style={{ marginTop: '1rem' }}>
              <h3 style={{ fontSize: '1rem' }}>Preparation Checklist</h3>
              {checklist.map((item) => (
                <div key={item.id} className="ptax-checklist-item">
                  <input
                    id={`chk-${item.id}`}
                    type="checkbox"
                    checked={item.checked}
                    onChange={() =>
                      setCheckedMap((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
                  />
                  <label htmlFor={`chk-${item.id}`} style={{ fontSize: '0.88rem', cursor: 'pointer' }}>
                    <span className="ptax-badge ptax-badge--muted" style={{ marginRight: 6 }}>{item.stage}</span>
                    {item.label}
                    {item.uncertaintyNote && (
                      <div style={{ color: '#92400e', fontSize: '0.82rem', marginTop: '0.2rem' }}>
                        {item.uncertaintyNote}
                      </div>
                    )}
                  </label>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddNote} style={{ marginTop: '1.15rem' }}>
              <h3 style={{ fontSize: '1rem' }}>Add Private Evidence Note (User-Submitted, Local Only)</h3>
              <div className="ptax-grid">
                <div className="ptax-field">
                  <label htmlFor="ptax-note-title" className="ptax-label">Note Title</label>
                  <input
                    id="ptax-note-title"
                    type="text"
                    className="ptax-input"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="e.g. Architect plinth measurement vs notice"
                  />
                </div>
                <div className="ptax-field">
                  <label htmlFor="ptax-note-body" className="ptax-label">Observation Details (No Aadhaar/PAN/Passwords)</label>
                  <textarea
                    id="ptax-note-body"
                    rows={2}
                    className="ptax-textarea"
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder="Summarize discrepancy or document page reference"
                  />
                </div>
              </div>
              {noteError && (
                <p role="alert" style={{ color: '#991b1b', fontWeight: 700, fontSize: '0.85rem' }}>
                  {noteError}
                </p>
              )}
              <button type="submit" className="ptax-btn ptax-btn--primary" style={{ marginTop: '0.65rem' }}>
                Add Private Evidence Note
              </button>
            </form>

            {notes.length > 0 && (
              <ul className="ptax-list" style={{ marginTop: '0.85rem' }}>
                {notes.map((n) => (
                  <li key={n.noteId} style={{ marginBottom: '0.4rem', fontSize: '0.87rem' }}>
                    <span className="ptax-badge ptax-badge--user">User Note</span>{' '}
                    <strong>{n.title}:</strong> {n.body}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="ptax-card ptax-card--official">
            <h2 style={{ marginTop: 0 }}>
              <UserCheck size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
              Human Review Queue (Corrections, Conflicts, Extracted Clauses &amp; Sensitive Submissions)
            </h2>

            <form onSubmit={handleSubmitReviewItem} className="ptax-card" style={{ background: '#f8fafc' }}>
              <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Flag Item for Human Review</h3>
              <div className="ptax-grid">
                <div className="ptax-field">
                  <label htmlFor="ptax-rev-type" className="ptax-label">Review Category</label>
                  <select
                    id="ptax-rev-type"
                    className="ptax-select"
                    value={reviewDraft.reviewType}
                    onChange={(e) => setReviewDraft((p) => ({ ...p, reviewType: e.target.value }))}
                  >
                    <option value={HUMAN_REVIEW_TYPES.EXTRACTED_CLAUSE}>Extracted Notice Clause</option>
                    <option value={HUMAN_REVIEW_TYPES.RULE_CORRECTION}>Rule / Rate Correction Proposal</option>
                    <option value={HUMAN_REVIEW_TYPES.SOURCE_OR_NOTICE_CONFLICT}>Source or Notice Conflict</option>
                    <option value={HUMAN_REVIEW_TYPES.SENSITIVE_SUBMISSION}>Sensitive Submission Redaction Review</option>
                  </select>
                </div>

                <div className="ptax-field">
                  <label htmlFor="ptax-rev-title" className="ptax-label">Review Title</label>
                  <input
                    id="ptax-rev-title"
                    type="text"
                    className="ptax-input"
                    value={reviewDraft.title}
                    onChange={(e) => setReviewDraft((p) => ({ ...p, title: e.target.value }))}
                  />
                </div>

                <div className="ptax-field">
                  <label htmlFor="ptax-rev-url" className="ptax-label">Official Source URL (required to approve rule corrections)</label>
                  <input
                    id="ptax-rev-url"
                    type="url"
                    className="ptax-input"
                    value={reviewDraft.sourceUrl}
                    onChange={(e) => setReviewDraft((p) => ({ ...p, sourceUrl: e.target.value }))}
                    placeholder="https://mcdonline.nic.in/..."
                  />
                </div>

                <div className="ptax-field">
                  <label htmlFor="ptax-rev-summary" className="ptax-label">Summary / Conflict Details</label>
                  <input
                    id="ptax-rev-summary"
                    type="text"
                    className="ptax-input"
                    value={reviewDraft.summary}
                    onChange={(e) => setReviewDraft((p) => ({ ...p, summary: e.target.value }))}
                  />
                </div>
              </div>
              <button type="submit" className="ptax-btn ptax-btn--primary" style={{ marginTop: '0.7rem' }}>
                Submit to Human Review Queue
              </button>
            </form>

            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
              <label htmlFor="ptax-reviewer-role" className="ptax-label">
                Active Actor Role (for review decisions):
                <select
                  id="ptax-reviewer-role"
                  className="ptax-select"
                  value={reviewActorRole}
                  onChange={(e) => setReviewActorRole(e.target.value)}
                >
                  <option value="reviewer">Human Reviewer</option>
                  <option value="tax_assessor">Municipal Tax Assessor</option>
                  <option value="citizen">Citizen (Read-Only on Decisions)</option>
                </select>
              </label>
            </div>

            {reviewNotice && (
              <div className="ptax-banner ptax-banner--warning" role="status">
                {reviewNotice}
              </div>
            )}

            {humanReviewItems.map((rev) => (
              <article key={rev.reviewId} className="ptax-card" style={{ marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                  <strong>{rev.title}</strong>
                  <span className="ptax-badge ptax-badge--muted">{rev.reviewType}</span>
                  <span className={rev.status === HUMAN_REVIEW_STATUS.APPROVED ? 'ptax-badge ptax-badge--verified' : 'ptax-badge ptax-badge--warning'}>
                    {rev.status}
                  </span>
                </div>
                <p style={{ margin: '0.4rem 0', fontSize: '0.86rem' }}>{rev.summary}</p>
                {rev.reviewerRationale && (
                  <p style={{ margin: '0.25rem 0', fontSize: '0.83rem', color: '#14532d' }}>
                    <strong>Reviewer Decision Note:</strong> {rev.reviewerRationale}
                  </p>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="text"
                    className="ptax-input"
                    aria-label={`Reviewer rationale for ${rev.title}`}
                    placeholder="Reviewer rationale (required)"
                    value={reviewRationaleMap[rev.reviewId] || ''}
                    onChange={(e) =>
                      setReviewRationaleMap((p) => ({ ...p, [rev.reviewId]: e.target.value }))
                    }
                  />
                  <button
                    type="button"
                    className="ptax-btn"
                    onClick={() => handleResolveReview(rev.reviewId, HUMAN_REVIEW_STATUS.APPROVED)}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="ptax-btn"
                    onClick={() => handleResolveReview(rev.reviewId, HUMAN_REVIEW_STATUS.NEEDS_CLARIFICATION)}
                  >
                    Needs Clarification
                  </button>
                  <button
                    type="button"
                    className="ptax-btn"
                    onClick={() => handleResolveReview(rev.reviewId, HUMAN_REVIEW_STATUS.ESCALATED)}
                  >
                    Escalate
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* STEP 5: Reassessment & Appeal Tracker, Amended & Duplicate Notices, Print Summary */}
      {activeStepIndex === 4 && (
        <section id="step-5-panel" role="tabpanel" aria-labelledby="step-5-tab">
          <div className="ptax-card ptax-card--user">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0 }}>
                <Scale size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                Step 5: Reassessment &amp; Appeal Tracker
              </h2>
              <button
                type="button"
                className="ptax-glossary-trigger"
                onClick={() => openGlossaryTerm('objection-vs-appeal')}
              >
                ? Objection vs Appeal
              </button>
            </div>

            <div className="ptax-grid" style={{ marginTop: '0.85rem' }}>
              <div className="ptax-field">
                <label htmlFor="ptax-notice-no" className="ptax-label">Notice Number</label>
                <input
                  id="ptax-notice-no"
                  type="text"
                  className="ptax-input"
                  value={noticeNumber}
                  onChange={(e) => setNoticeNumber(e.target.value)}
                />
              </div>
              <div className="ptax-field">
                <label htmlFor="ptax-issued-date" className="ptax-label">Notice Issue Date</label>
                <input
                  id="ptax-issued-date"
                  type="date"
                  className="ptax-input"
                  value={issuedDate}
                  onChange={(e) => setIssuedDate(e.target.value)}
                />
              </div>
              <div className="ptax-field">
                <label htmlFor="ptax-service-date" className="ptax-label">Notice Service Date (leave blank if unknown)</label>
                <input
                  id="ptax-service-date"
                  type="date"
                  className="ptax-input"
                  value={serviceDate}
                  onChange={(e) => setServiceDate(e.target.value)}
                />
              </div>
            </div>

            <div style={{ marginTop: '0.75rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button type="button" className="ptax-btn ptax-btn--primary" onClick={handleCreateCase}>
                Log Assessment Notice in Tracker
              </button>
            </div>

            {caseError && (
              <div className="ptax-banner ptax-banner--warning" role="alert" style={{ marginTop: '0.75rem' }}>
                {caseError}
              </div>
            )}

            {duplicateCheck.length > 0 && (
              <div className="ptax-banner ptax-banner--danger" role="alert" style={{ marginTop: '0.75rem' }}>
                <FileWarning size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                <strong>Duplicate / Conflicting Notice Alert:</strong>
                <ul className="ptax-list">
                  {duplicateCheck.map((d) => (
                    <li key={d.groupKey}>{d.message}</li>
                  ))}
                </ul>
              </div>
            )}

            <form onSubmit={handleLinkAmendedNotice} className="ptax-card" style={{ marginTop: '1rem', background: '#f8fafc' }}>
              <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Link Amended / Superseding Notice</h3>
              <div className="ptax-grid">
                <div className="ptax-field">
                  <label htmlFor="ptax-amend-no" className="ptax-label">Amended Notice Number</label>
                  <input
                    id="ptax-amend-no"
                    type="text"
                    className="ptax-input"
                    value={amendedDraft.noticeNumber}
                    onChange={(e) => setAmendedDraft((p) => ({ ...p, noticeNumber: e.target.value }))}
                  />
                </div>
                <div className="ptax-field">
                  <label htmlFor="ptax-amend-service" className="ptax-label">Amended Service Date</label>
                  <input
                    id="ptax-amend-service"
                    type="date"
                    className="ptax-input"
                    value={amendedDraft.serviceDate}
                    onChange={(e) => setAmendedDraft((p) => ({ ...p, serviceDate: e.target.value }))}
                  />
                </div>
                <div className="ptax-field">
                  <label htmlFor="ptax-amend-amount" className="ptax-label">Amended Demand (INR)</label>
                  <input
                    id="ptax-amend-amount"
                    type="number"
                    min="0"
                    className="ptax-input"
                    value={amendedDraft.assessedAnnualTaxInr}
                    onChange={(e) => setAmendedDraft((p) => ({ ...p, assessedAnnualTaxInr: e.target.value }))}
                  />
                </div>
                <div className="ptax-field">
                  <label htmlFor="ptax-amend-reason" className="ptax-label">Amendment Summary</label>
                  <input
                    id="ptax-amend-reason"
                    type="text"
                    className="ptax-input"
                    value={amendedDraft.reason}
                    onChange={(e) => setAmendedDraft((p) => ({ ...p, reason: e.target.value }))}
                  />
                </div>
              </div>
              <button type="submit" className="ptax-btn" style={{ marginTop: '0.65rem' }}>
                Link Amended Notice to Latest Case
              </button>
            </form>

            {cases.map((c) => (
              <article key={c.caseId} className="ptax-card" style={{ marginTop: '0.85rem' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  <strong>{c.activeNoticeNumber || c.noticeNumber}</strong>
                  <span>({c.maskedPropertyRef} · AY {c.assessmentYear})</span>
                  <span className="ptax-badge ptax-badge--official">{c.status}</span>
                </div>
                <p style={{ margin: '0.4rem 0', fontSize: '0.85rem' }}>
                  <strong>Demand:</strong>{' '}
                  {c.activeDemandInr ?? c.assessedAnnualTaxInr ? `INR ${c.activeDemandInr ?? c.assessedAnnualTaxInr}` : 'Not entered'} &bull;{' '}
                  <strong>Reference Filing Window End:</strong>{' '}
                  {c.tentativeFilingWindowEnd || 'Unverified / Missing Service Date'}
                </p>
                {c.uncertaintyReasons?.length > 0 && (
                  <ul className="ptax-list" style={{ fontSize: '0.82rem', color: '#92400e' }}>
                    {c.uncertaintyReasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.45rem' }} className="ptax-no-print">
                  {c.status !== CASE_TRACKER_STATUS.READY_TO_FILE && c.status !== CASE_TRACKER_STATUS.OBJECTION_FILED && (
                    <button
                      type="button"
                      className="ptax-btn"
                      onClick={() => handleTransitionCase(c.caseId, CASE_TRACKER_STATUS.READY_TO_FILE)}
                    >
                      Mark Ready to File
                    </button>
                  )}
                  {c.status === CASE_TRACKER_STATUS.READY_TO_FILE && (
                    <button
                      type="button"
                      className="ptax-btn"
                      onClick={() => handleTransitionCase(c.caseId, CASE_TRACKER_STATUS.OBJECTION_FILED)}
                    >
                      Mark Objection Filed
                    </button>
                  )}
                  {c.status === CASE_TRACKER_STATUS.OBJECTION_FILED && (
                    <button
                      type="button"
                      className="ptax-btn"
                      onClick={() => handleTransitionCase(c.caseId, CASE_TRACKER_STATUS.REASSESSMENT_ISSUED)}
                    >
                      Record Reassessment Order
                    </button>
                  )}
                  {c.status === CASE_TRACKER_STATUS.REASSESSMENT_ISSUED && (
                    <button
                      type="button"
                      className="ptax-btn"
                      onClick={() => handleTransitionCase(c.caseId, CASE_TRACKER_STATUS.APPEAL_FILED)}
                    >
                      File Statutory Appeal
                    </button>
                  )}
                </div>
                <details style={{ marginTop: '0.5rem', fontSize: '0.82rem' }}>
                  <summary>Audit History ({c.auditHistory?.length || 0} entries)</summary>
                  <ul className="ptax-list">
                    {(c.auditHistory || []).map((a) => (
                      <li key={a.auditId}>
                        [{a.timestamp.slice(0, 10)}] <strong>{a.action}:</strong> {a.detail}
                      </li>
                    ))}
                  </ul>
                </details>
              </article>
            ))}
          </div>

          <div className="ptax-card">
            <h3 style={{ marginTop: 0 }}>Local Save &amp; Printable Case Summary</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }} className="ptax-no-print">
              <button type="button" className="ptax-btn ptax-btn--primary" onClick={handleSaveLocal}>
                <Save size={15} aria-hidden="true" />
                <span>{t('actions.saveLocal')}</span>
              </button>
              <button type="button" className="ptax-btn" onClick={handlePrintPreview}>
                <Printer size={15} aria-hidden="true" />
                <span>{t('actions.printSummary')}</span>
              </button>
              <button type="button" className="ptax-btn ptax-btn--danger" onClick={handleClearLocal}>
                <RotateCcw size={15} aria-hidden="true" />
                <span>{t('actions.clearLocal')}</span>
              </button>
            </div>

            {persistenceStatus && (
              <p role="status" aria-live="polite" style={{ marginTop: '0.65rem', fontSize: '0.85rem', color: '#1e3a8a' }}>
                <CheckCircle2 size={14} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                {persistenceStatus}
              </p>
            )}

            {printablePreview && (
              <pre className="ptax-summary-pre" aria-label="Printable Case Summary Output">
                {printablePreview}
              </pre>
            )}
          </div>
        </section>
      )}

      <footer className="ptax-step-footer ptax-no-print">
        <button
          type="button"
          className="ptax-btn"
          disabled={activeStepIndex === 0}
          onClick={() => setActiveStepIndex((i) => Math.max(0, i - 1))}
        >
          Previous Step
        </button>
        <div style={{ fontSize: '0.82rem', color: '#475569', alignSelf: 'center' }}>
          <ShieldAlert size={14} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 4 }} />
          Step {activeStepIndex + 1} of {STEPS.length}
        </div>
        <button
          type="button"
          className="ptax-btn ptax-btn--primary"
          disabled={activeStepIndex === STEPS.length - 1}
          onClick={() => setActiveStepIndex((i) => Math.min(STEPS.length - 1, i + 1))}
        >
          Next Step
        </button>
      </footer>
    </main>
  );
}
