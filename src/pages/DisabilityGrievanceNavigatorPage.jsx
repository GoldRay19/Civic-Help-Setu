import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  RotateCcw,
  Scale,
  Share2,
  ShieldCheck,
  Trash2,
  Volume2,
  WifiOff,
} from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import { LanguageContext } from '../context/LanguageContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { useNetwork } from '../context/NetworkContext';
import { INDIAN_STATES_AND_UTS } from '../data/jurisdictions';
import {
  DISABILITY_GRIEVANCE_OFFICES,
  OFFICIAL_PORTAL_FALLBACKS,
  RELATED_CIVIC_WORKFLOWS,
} from '../data/disabilityGrievanceNavigatorData';
import {
  NON_GUARANTEE_DISCLAIMER,
  PRIVATE_OMITTED_URL_NOTE,
  buildNeutralComplaintSummary,
  buildSafeGrievanceShareUrl,
  evaluateOfficeChannelEligibility,
  filterGrievanceOffices,
  getEffectiveOfficeState,
  getLocalizedField,
  hasSensitivePersonalData,
  parseGrievanceShareParams,
  recommendGrievancePathway,
  validateChannelFinderInput,
} from '../services/disabilityGrievanceNavigatorService';
import {
  FOLLOW_UP_STATUSES,
  deleteAllGrievanceLocalData,
  deleteNeutralSummaryDraft,
  deletePrivateOfficeNote,
  exportGrievanceLocalDataPayload,
  readGrievanceLocalData,
  saveNeutralSummaryDraft,
  savePrivateOfficeNote,
  setGrievanceStorageConsent,
} from '../services/disabilityGrievanceNavigatorStorage';
import { copyLinkToClipboard } from '../services/directoryShareLinkService';
import { safeHttpUrl } from '../utils/safeContent';
import { FALLBACK_NOTE, isServiceContentTranslated } from '../utils/translationCoverage';
import './DisabilityGrievanceNavigatorPage.css';

const OFFICE_CATEGORY_LABELS = {
  all: 'All grievance offices & tiers',
  grievance_redressal_officer: 'Designated Grievance Redressal / Liaison Officer',
  district_committee: 'District-Level Committee on Disability',
  state_commissioner: 'State Commissioner for Persons with Disabilities',
  chief_commissioner: 'Chief Commissioner for Persons with Disabilities (CCPD)',
  central_grievance_portal: 'DEPwD / CPGRAMS Nodal Channel',
};

const COMPLAINT_DOMAIN_LABELS = {
  all: 'All complaint areas',
  employment_discrimination: 'Employment, promotion & workplace non-discrimination',
  built_environment_accessibility: 'Built-environment, transport & website accessibility',
  education_inclusion: 'Inclusive education & exam accommodations',
  reasonable_accommodation_services: 'Reasonable accommodation & public service delivery',
  equal_opportunity_policy: 'Equal Opportunity Policy & Liaison Officer',
};

const RESPONDENT_SCOPE_LABELS = {
  all: 'All establishment types',
  central_government: 'Central Government / Central PSU / Central body',
  state_government: 'State Government / Municipal / State-aided body',
  private_establishment: 'Private establishment / employer (20+ staff EOP)',
  unspecified: 'Not specified yet',
};

const STATUS_LABELS = {
  active: 'Active',
  expired: 'Expired',
  paused: 'Paused',
  unavailable: 'Unavailable',
  awaiting_verification: 'Awaiting verification',
};

const STATUS_BADGE_CLASS = {
  active: 'dgn-badge--active',
  expired: 'dgn-badge--danger',
  paused: 'dgn-badge--warning',
  unavailable: 'dgn-badge--danger',
  awaiting_verification: 'dgn-badge--warning',
};

const FOLLOW_UP_STATUS_LABELS = {
  reviewing_channel: 'Reviewing office jurisdiction',
  preparing_documents: 'Preparing supporting documents',
  submitted_via_official_portal: 'Submitted on official portal / post',
  awaiting_officer_response: 'Awaiting official notice / response',
};

const OFFICE_CHECKLIST_STEPS = [
  ['jurisdiction_checked', 'Verified Central vs State vs Local jurisdiction'],
  ['gro_first_checked', 'Checked whether establishment GRO (Sec 23) applies first'],
  ['supporting_docs_ready', 'Gathered Disability Certificate copy & dated prior correspondence'],
];

const ENCLOSURE_OPTIONS = [
  'Copy of Disability Certificate / UDID card (attach directly on official portal)',
  'Dated copy of prior representation to Grievance Redressal Officer / Head of Office',
  'Official acknowledgment / speed-post receipt / portal docket screenshot',
  'Relevant rule, Equal Opportunity Policy, or barrier photo/record (non-PII)',
];

const formatJurisdiction = (jurisdiction) => {
  if (!jurisdiction || !jurisdiction.level) return 'Jurisdiction unverified';
  if (jurisdiction.level === 'national') return 'All India (National)';
  if (jurisdiction.level === 'state') return jurisdiction.states?.join(', ') || 'State / UT';
  return `${jurisdiction.districts?.join(', ') || ''} ${jurisdiction.states?.[0] || ''}`.trim();
};

const formatDateOrFallback = (isoDate, fallbackText) => isoDate || fallbackText;

export default function DisabilityGrievanceNavigatorPage({
  initialOffices = DISABILITY_GRIEVANCE_OFFICES,
  initialDirectoryState = 'ready',
  loadOffices,
  offlineOverride,
  referenceDate,
} = {}) {
  const langCtx = useContext(LanguageContext);
  const language = langCtx?.language || 'en';
  const isPlainLanguage = langCtx?.isPlainLanguage || false;
  const togglePlainLanguage = langCtx?.togglePlainLanguage;
  const t = useCallback(
    (key, fallback) => (langCtx?.t ? langCtx.t(key, fallback) : fallback),
    [langCtx]
  );

  const a11y = useAccessibility();
  const network = useNetwork();

  const isOffline =
    typeof offlineOverride === 'boolean'
      ? offlineOverride
      : network
        ? !network.isOnline
        : typeof navigator !== 'undefined'
          ? !navigator.onLine
          : false;

  const [searchParams, setSearchParams] = useSearchParams();
  const initialFromUrl = useMemo(() => parseGrievanceShareParams(searchParams), [searchParams]);

  const [directoryState, setDirectoryState] = useState(initialDirectoryState);
  const [offices, setOffices] = useState(() =>
    initialDirectoryState === 'ready' ? initialOffices : []
  );
  const [loadError, setLoadError] = useState('');
  const [announcement, setAnnouncement] = useState('');

  // Directory filters
  const [officeCategory, setOfficeCategory] = useState(initialFromUrl.officeCategory);
  const [complaintDomain, setComplaintDomain] = useState(initialFromUrl.complaintDomain);
  const [respondentScope, setRespondentScope] = useState(initialFromUrl.respondentScope);
  const [selectedState, setSelectedState] = useState(initialFromUrl.state);
  const [includeNational, setIncludeNational] = useState(true);
  const [statusFilter, setStatusFilter] = useState(initialFromUrl.status);
  const [hideStale, setHideStale] = useState(false);
  const [query, setQuery] = useState(initialFromUrl.query);
  const [searchPrivacyNotice, setSearchPrivacyNotice] = useState(
    initialFromUrl.queryBlockedForPrivacy
      ? 'Text resembling personal details was removed from the URL search parameter for privacy.'
      : ''
  );

  // Channel eligibility / pathway finder
  const [finderScope, setFinderScope] = useState('unspecified');
  const [finderState, setFinderState] = useState('All');
  const [finderDomain, setFinderDomain] = useState('reasonable_accommodation_services');
  const [priorGroFiled, setPriorGroFiled] = useState('unspecified');

  // Local storage & privacy state
  const initialLocal = useMemo(() => {
    try {
      return readGrievanceLocalData();
    } catch {
      return { consentGranted: false, notes: {}, summaryDraft: null };
    }
  }, []);
  const [storageConsent, setStorageConsent] = useState(initialLocal.consentGranted);
  const [privateNotes, setPrivateNotes] = useState(initialLocal.notes || {});
  const [noteDrafts, setNoteDrafts] = useState({});
  const [noteErrors, setNoteErrors] = useState({});
  const [openNotesId, setOpenNotesId] = useState(null);
  const [privacyFeedback, setPrivacyFeedback] = useState('');
  const [shareFeedback, setShareFeedback] = useState('');

  // Neutral complaint summary builder state
  const [builderOfficeId, setBuilderOfficeId] = useState(
    initialLocal.summaryDraft?.targetOfficeId || 'ccpd-central-channel'
  );
  const [builderScope, setBuilderScope] = useState(
    initialLocal.summaryDraft?.respondentScope || 'central_government'
  );
  const [builderState, setBuilderState] = useState(initialLocal.summaryDraft?.state || 'All');
  const [builderDomain, setBuilderDomain] = useState(
    initialLocal.summaryDraft?.complaintDomain || 'reasonable_accommodation_services'
  );
  const [builderSubject, setBuilderSubject] = useState(
    initialLocal.summaryDraft?.subjectLine || ''
  );
  const [builderRespondent, setBuilderRespondent] = useState(
    initialLocal.summaryDraft?.respondentOffice || ''
  );
  const [builderIncidentDate, setBuilderIncidentDate] = useState(
    initialLocal.summaryDraft?.incidentDate || ''
  );
  const [builderFacts, setBuilderFacts] = useState(
    initialLocal.summaryDraft?.factsSummary || ''
  );
  const [builderAccommodation, setBuilderAccommodation] = useState(
    initialLocal.summaryDraft?.accommodationRequested || ''
  );
  const [builderPriorGro, setBuilderPriorGro] = useState(
    initialLocal.summaryDraft?.priorGroStep || ''
  );
  const [builderEnclosures, setBuilderEnclosures] = useState(
    initialLocal.summaryDraft?.enclosures || []
  );
  const [builderResult, setBuilderResult] = useState(null);
  const [builderError, setBuilderError] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);

  const resultsRegionRef = useRef(null);
  const summaryHeadingRef = useRef(null);

  useEffect(() => {
    document.title = `${t(
      'disabilityGrievanceNavigator.title',
      'Disability Grievance Redressal Officer & Commissioner Navigator'
    )} | Civic Help Setu`;
  }, [t]);

  const refDate = useMemo(() => referenceDate || new Date(), [referenceDate]);

  const handleRetryLoad = useCallback(async () => {
    setDirectoryState('loading');
    setLoadError('');
    try {
      const next = loadOffices ? await loadOffices() : initialOffices;
      setOffices(Array.isArray(next) ? next : []);
      setDirectoryState('ready');
      setAnnouncement('Disability grievance directory loaded.');
      resultsRegionRef.current?.focus();
    } catch {
      setDirectoryState('error');
      setLoadError(
        'The disability grievance office directory could not be loaded right now. Use the verified official portal links below or retry.'
      );
    }
  }, [initialOffices, loadOffices]);

  const filteredOffices = useMemo(() => {
    return filterGrievanceOffices(
      offices,
      {
        officeCategory,
        complaintDomain,
        respondentScope,
        state: selectedState,
        includeNational,
        status: statusFilter,
        hideStale,
        query,
      },
      refDate
    );
  }, [
    offices,
    officeCategory,
    complaintDomain,
    respondentScope,
    selectedState,
    includeNational,
    statusFilter,
    hideStale,
    query,
    refDate,
  ]);

  const finderValidation = useMemo(
    () => validateChannelFinderInput({ respondentScope: finderScope, state: finderState }),
    [finderScope, finderState]
  );

  const pathwayRecommendation = useMemo(
    () =>
      recommendGrievancePathway(
        {
          respondentScope: finderScope,
          complaintDomain: finderDomain,
          state: finderState,
          priorGroFiled,
        },
        offices,
        refDate
      ),
    [finderScope, finderDomain, finderState, priorGroFiled, offices, refDate]
  );

  const hasActiveFilters = Boolean(
    officeCategory !== 'all' ||
      complaintDomain !== 'all' ||
      respondentScope !== 'all' ||
      selectedState !== 'All' ||
      !includeNational ||
      statusFilter !== 'all' ||
      hideStale ||
      query.trim() !== ''
  );

  const syncUrlParams = useCallback(
    (overrides = {}) => {
      const next = {
        officeCategory,
        complaintDomain,
        respondentScope,
        state: selectedState,
        status: statusFilter,
        query,
        ...overrides,
      };
      const { path } = buildSafeGrievanceShareUrl('', next);
      const qs = path.includes('?') ? path.split('?')[1] : '';
      setSearchParams(new URLSearchParams(qs), { replace: true });
    },
    [
      officeCategory,
      complaintDomain,
      respondentScope,
      selectedState,
      statusFilter,
      query,
      setSearchParams,
    ]
  );

  const handleQueryChange = (value) => {
    if (hasSensitivePersonalData(value)) {
      setSearchPrivacyNotice(
        'Do not enter Aadhaar, PAN, UDID numbers, phone numbers, email addresses, or case numbers. Sensitive text was blocked from the search and URL.'
      );
      return;
    }
    setSearchPrivacyNotice('');
    setQuery(value);
    syncUrlParams({ query: value });
  };

  const handleResetFilters = () => {
    setOfficeCategory('all');
    setComplaintDomain('all');
    setRespondentScope('all');
    setSelectedState('All');
    setIncludeNational(true);
    setStatusFilter('all');
    setHideStale(false);
    setQuery('');
    setSearchPrivacyNotice('');
    setSearchParams({}, { replace: true });
    setAnnouncement('All directory filters reset.');
  };

  const handleShareLink = async () => {
    const { path, omitted } = buildSafeGrievanceShareUrl('/disability-grievance-navigator', {
      officeCategory,
      complaintDomain,
      respondentScope,
      state: selectedState,
      status: statusFilter,
      query,
      hasPrivateNotes: Object.keys(privateNotes).length > 0,
      hasSummaryDraft: Boolean(builderSubject.trim() || builderFacts.trim()),
    });
    const fullUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${path}` : path;
    const copyResult = await copyLinkToClipboard(fullUrl);
    const omittedText =
      omitted.length > 0 ? ` Excluded for privacy: ${omitted.join(', ')}.` : '';
    setShareFeedback(
      copyResult === 'copied'
        ? `Shareable filter link copied.${omittedText}`
        : `Shareable filter link ready: ${fullUrl}.${omittedText}`
    );
  };

  const handleToggleConsent = (granted) => {
    try {
      const updated = setGrievanceStorageConsent(granted);
      setStorageConsent(Boolean(updated.consentGranted));
      if (!granted) {
        setPrivateNotes({});
        setNoteDrafts({});
        setNoteErrors({});
        setPrivacyFeedback(
          'Browser storage consent withdrawn and all saved private notes and drafts removed from this device.'
        );
      } else {
        setPrivacyFeedback(
          'Local browser storage consent enabled. Saved notes and drafts stay only in this browser and are screened for personal identifiers.'
        );
      }
    } catch (err) {
      setPrivacyFeedback(err.message);
    }
  };

  const getNoteDraft = (id) =>
    noteDrafts[id] ||
    privateNotes[id] || {
      followUpStatus: 'reviewing_channel',
      note: '',
      completedChecklist: {},
    };

  const updateNoteDraft = (id, patch) => {
    setNoteDrafts((prev) => ({
      ...prev,
      [id]: { ...getNoteDraft(id), ...patch },
    }));
  };

  const handleSaveNote = (id) => {
    try {
      const saved = savePrivateOfficeNote(id, getNoteDraft(id));
      setPrivateNotes((prev) => ({ ...prev, [id]: saved }));
      setNoteErrors((prev) => ({ ...prev, [id]: '' }));
      setPrivacyFeedback('Private follow-up note saved locally on this device only.');
    } catch (err) {
      setNoteErrors((prev) => ({ ...prev, [id]: err.message }));
    }
  };

  const handleDeleteNote = (id) => {
    try {
      const remaining = deletePrivateOfficeNote(id);
      setPrivateNotes(remaining);
      setNoteDrafts((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setNoteErrors((prev) => ({ ...prev, [id]: '' }));
      setPrivacyFeedback('Saved private note deleted from this browser.');
    } catch (err) {
      setNoteErrors((prev) => ({ ...prev, [id]: err.message }));
    }
  };

  const handleDeleteAllLocal = () => {
    try {
      deleteAllGrievanceLocalData();
      setStorageConsent(false);
      setPrivateNotes({});
      setNoteDrafts({});
      setNoteErrors({});
      setPrivacyFeedback('All locally stored notes and drafts deleted from this browser.');
    } catch (err) {
      setPrivacyFeedback(err.message);
    }
  };

  const handleExportLocal = () => {
    try {
      const payload = exportGrievanceLocalDataPayload();
      const json = JSON.stringify(payload, null, 2);
      if (
        typeof document !== 'undefined' &&
        typeof URL !== 'undefined' &&
        URL.createObjectURL
      ) {
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'disability-grievance-private-notes.json';
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      }
      setPrivacyFeedback('Local notes and draft metadata exported as JSON (device only).');
    } catch (err) {
      setPrivacyFeedback(err.message);
    }
  };

  const handleUseInBuilder = (office) => {
    setBuilderOfficeId(office.id);
    if (office.jurisdiction?.level === 'state' && office.jurisdiction.states?.[0]) {
      setBuilderState(office.jurisdiction.states[0]);
      setBuilderScope('state_government');
    } else if (office.officeCategory === 'chief_commissioner') {
      setBuilderScope('central_government');
    } else if (office.respondentScopes?.[0]) {
      setBuilderScope(office.respondentScopes[0]);
    }
    setAnnouncement(`Selected ${office.title} in neutral complaint summary builder.`);
    summaryHeadingRef.current?.focus();
  };

  const handleToggleEnclosure = (label) => {
    setBuilderEnclosures((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleGenerateSummary = (e) => {
    e.preventDefault();
    const res = buildNeutralComplaintSummary({
      targetOfficeId: builderOfficeId,
      respondentScope: builderScope,
      state: builderState,
      complaintDomain: builderDomain,
      subjectLine: builderSubject,
      respondentOffice: builderRespondent,
      incidentDate: builderIncidentDate,
      factsSummary: builderFacts,
      accommodationRequested: builderAccommodation,
      priorGroStep: builderPriorGro,
      enclosures: builderEnclosures,
    });
    if (!res.valid) {
      setBuilderError(res.error);
      setBuilderResult(null);
      return;
    }
    setBuilderError('');
    setBuilderResult(res);
    setAnnouncement('Neutral complaint summary draft generated locally.');
  };

  const handleSaveBuilderDraft = () => {
    try {
      saveNeutralSummaryDraft({
        targetOfficeId: builderOfficeId,
        respondentScope: builderScope,
        state: builderState,
        complaintDomain: builderDomain,
        subjectLine: builderSubject,
        respondentOffice: builderRespondent,
        incidentDate: builderIncidentDate,
        factsSummary: builderFacts,
        accommodationRequested: builderAccommodation,
        priorGroStep: builderPriorGro,
        enclosures: builderEnclosures,
      });
      setBuilderError('');
      setPrivacyFeedback('Neutral summary draft saved locally in this browser.');
    } catch (err) {
      setBuilderError(err.message);
    }
  };

  const handleClearBuilderDraft = () => {
    setBuilderSubject('');
    setBuilderRespondent('');
    setBuilderIncidentDate('');
    setBuilderFacts('');
    setBuilderAccommodation('');
    setBuilderPriorGro('');
    setBuilderEnclosures([]);
    setBuilderResult(null);
    setBuilderError('');
    try {
      if (storageConsent) deleteNeutralSummaryDraft();
    } catch {
      // ignore if storage unavailable
    }
    setPrivacyFeedback('Complaint summary builder inputs cleared.');
  };

  const handleCopySummary = async () => {
    if (!builderResult?.summaryText) return;
    const result = await copyLinkToClipboard(builderResult.summaryText);
    if (result === 'copied') {
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    }
  };

  const handleDownloadSummary = () => {
    if (!builderResult?.markdownText) return;
    if (
      typeof document === 'undefined' ||
      typeof URL === 'undefined' ||
      !URL.createObjectURL
    ) {
      return;
    }
    const blob = new Blob([builderResult.markdownText], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'neutral-disability-grievance-summary.md';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const showLanguageFallback = !isServiceContentTranslated(language);

  const renderOfficeCard = (office) => {
    const effective = getEffectiveOfficeState(office, refDate);
    const localizedTitle = getLocalizedField(office, 'title', language);
    const localizedSummary = getLocalizedField(office, 'plainLanguageOverview', language);
    const officialLink = safeHttpUrl(office.officialSourceUrl);
    const portalLink = safeHttpUrl(office.submissionPortalUrl);
    const channelCheck = evaluateOfficeChannelEligibility(
      office,
      {
        respondentScope: finderScope,
        complaintDomain: finderDomain,
        state: finderState,
        priorGroFiled,
      },
      refDate
    );

    const isNotesOpen = openNotesId === office.id;
    const draft = getNoteDraft(office.id);
    const hasSavedNote = Boolean(privateNotes[office.id]);

    const followUpText =
      !effective.canShowVerifiedDetails && effective.isStale
        ? 'Needs re-verification: source verified more than 180 days ago — recheck deadlines and filing registry on the official website.'
        : (isPlainLanguage ? office.rules.followUp.plainLanguage : office.rules.followUp.summary) ||
          office.rules.followUp.plainLanguage ||
          'Unavailable — not verified from an official source.';

    return (
      <article
        key={office.id}
        className="dgn-card"
        aria-labelledby={`dgn-title-${office.id}`}
        data-testid={`grievance-card-${office.id}`}
      >
        <div className="dgn-badges">
          <span className="dgn-badge dgn-badge--tier">
            {OFFICE_CATEGORY_LABELS[office.officeCategory] || office.officeCategory}
          </span>
          <span className={`dgn-badge ${STATUS_BADGE_CLASS[effective.status] || ''}`}>
            {STATUS_LABELS[effective.status] || effective.status}
          </span>
          {effective.isStale && (
            <span className="dgn-badge dgn-badge--warning">
              Stale source ({effective.ageDays ?? '>180'} days)
            </span>
          )}
        </div>

        <h3 id={`dgn-title-${office.id}`} className="dgn-card-title">
          {localizedTitle.text}
        </h3>

        {localizedTitle.isFallback && language !== 'en' && (
          <p className="dgn-card-summary" style={{ fontSize: '0.82rem' }}>
            Shown in English (official translation unavailable in selected language).
          </p>
        )}

        <p className="dgn-card-summary">{localizedSummary.text}</p>

        {effective.transparencyNotice && (
          <div className="dgn-banner dgn-banner--offline" role="status">
            <strong>Status notice:</strong> {effective.transparencyNotice}
          </div>
        )}

        <dl className="dgn-rule-list">
          <div className="dgn-rule-item">
            <dt>Complaints received</dt>
            <dd>
              {(isPlainLanguage
                ? office.rules.receivableComplaints.plainLanguage
                : office.rules.receivableComplaints.summary) ||
                office.rules.receivableComplaints.plainLanguage ||
                'Unavailable — not verified from an official source.'}
            </dd>
          </div>

          <div className="dgn-rule-item">
            <dt>Jurisdiction</dt>
            <dd>
              {(isPlainLanguage
                ? office.rules.jurisdictionRule.plainLanguage
                : office.rules.jurisdictionRule.summary) ||
                office.rules.jurisdictionRule.plainLanguage ||
                'Unavailable — verify on official portal.'}
            </dd>
          </div>

          <div className="dgn-rule-item">
            <dt>Submission method &amp; fees</dt>
            <dd>
              {(isPlainLanguage
                ? office.rules.submissionMethod.plainLanguage
                : office.rules.submissionMethod.summary) ||
                office.rules.submissionMethod.plainLanguage ||
                'Unavailable — check official portal.'}
              {office.feeInfo?.summary ? ` Fee note: ${office.feeInfo.summary}` : ''}
            </dd>
          </div>

          <div className="dgn-rule-item">
            <dt>Required supporting material</dt>
            <dd>
              {(isPlainLanguage
                ? office.rules.requiredMaterial.plainLanguage
                : office.rules.requiredMaterial.summary) ||
                office.rules.requiredMaterial.plainLanguage ||
                'Unavailable — confirm enclosures on official portal.'}
            </dd>
          </div>

          <div className="dgn-rule-item">
            <dt>Follow-up &amp; review timelines</dt>
            <dd>{followUpText}</dd>
          </div>

          <div className="dgn-rule-item">
            <dt>Official desk / contact verification</dt>
            <dd>
              {office.contactDetails?.officeAddress ? `${office.contactDetails.officeAddress}. ` : ''}
              {office.contactDetails?.helplineOrPhone ? `Helpline: ${office.contactDetails.helplineOrPhone}. ` : ''}
              {office.contactDetails?.email ? `Email: ${office.contactDetails.email}. ` : ''}
              {office.contactDetails?.contactVerificationNote ||
                'Verify current officer contacts directly on the official portal.'}
            </dd>
          </div>
        </dl>

        <div className="dgn-banner" role="note" aria-label={`Channel applicability for ${office.title}`}>
          <strong>Channel check:</strong> {channelCheck.label}
          {channelCheck.reasons.length > 0 && ` — ${channelCheck.reasons[0]}`}
          {channelCheck.caveats.length > 0 && ` ${channelCheck.caveats[0]}`}
        </div>

        <dl className="dgn-provenance" aria-label="Source provenance">
          <div>
            <dt>Issuing authority:</dt>
            <dd>{office.issuingAuthority}</dd>
          </div>
          <div>
            <dt>Statutory basis:</dt>
            <dd>{office.statutoryBasis}</dd>
          </div>
          <div>
            <dt>Jurisdiction:</dt>
            <dd>{formatJurisdiction(office.jurisdiction)}</dd>
          </div>
          <div>
            <dt>Publication date:</dt>
            <dd>{formatDateOrFallback(office.publicationDate, 'Unavailable / unprinted on source')}</dd>
          </div>
          <div>
            <dt>Effective date:</dt>
            <dd>{formatDateOrFallback(office.effectiveDate, 'Unknown / unstated on source')}</dd>
          </div>
          <div>
            <dt>Last verified:</dt>
            <dd>{office.lastVerifiedAt}</dd>
          </div>
          <div>
            <dt>Official source:</dt>
            <dd>
              {officialLink ? (
                <a
                  href={officialLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dgn-link"
                >
                  Open official source <ExternalLink size={13} aria-hidden="true" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                'Unavailable'
              )}
              {portalLink && portalLink !== officialLink && (
                <>
                  {' · '}
                  <a
                    href={portalLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dgn-link"
                  >
                    Complaint portal <ExternalLink size={13} aria-hidden="true" />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </>
              )}
            </dd>
          </div>
        </dl>

        <div className="dgn-actions-row">
          <button
            type="button"
            className="dgn-btn dgn-btn--primary"
            onClick={() => handleUseInBuilder(office)}
          >
            <FileText size={15} aria-hidden="true" />
            <span>Draft neutral summary</span>
          </button>

          <button
            type="button"
            className="dgn-btn"
            aria-expanded={isNotesOpen}
            onClick={() => setOpenNotesId(isNotesOpen ? null : office.id)}
          >
            {hasSavedNote ? 'Edit private note (saved locally)' : 'Private follow-up note'}
          </button>

          {a11y?.speakText && (
            <button
              type="button"
              className="dgn-btn"
              onClick={() =>
                a11y.isSpeaking
                  ? a11y.stopSpeaking()
                  : a11y.speakText(`${office.title}. ${office.plainLanguageOverview}`)
              }
            >
              <Volume2 size={15} aria-hidden="true" />
              <span>{a11y.isSpeaking ? 'Stop audio' : 'Read aloud'}</span>
            </button>
          )}
        </div>

        {isNotesOpen && (
          <div className="dgn-notes-box" aria-label={`Private follow-up notes for ${office.title}`}>
            <p style={{ margin: 0, fontSize: '0.84rem' }}>
              Saved only in this browser when local storage consent is enabled. Never enter Aadhaar, PAN, UDID numbers, phones, emails, or case numbers.
            </p>

            <div className="dgn-field">
              <label htmlFor={`dgn-note-status-${office.id}`} className="dgn-label">
                Follow-up status
              </label>
              <select
                id={`dgn-note-status-${office.id}`}
                className="dgn-select"
                value={draft.followUpStatus}
                onChange={(e) => updateNoteDraft(office.id, { followUpStatus: e.target.value })}
              >
                {FOLLOW_UP_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {FOLLOW_UP_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              {OFFICE_CHECKLIST_STEPS.map(([stepId, stepLabel]) => (
                <label key={stepId} className="dgn-checkbox-label">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.completedChecklist?.[stepId])}
                    onChange={(e) =>
                      updateNoteDraft(office.id, {
                        completedChecklist: {
                          ...(draft.completedChecklist || {}),
                          [stepId]: e.target.checked,
                        },
                      })
                    }
                  />
                  <span>{stepLabel}</span>
                </label>
              ))}
            </div>

            <div className="dgn-field">
              <label htmlFor={`dgn-note-text-${office.id}`} className="dgn-label">
                Private follow-up reminders (no personal identifiers)
              </label>
              <textarea
                id={`dgn-note-text-${office.id}`}
                className="dgn-textarea"
                maxLength={1000}
                value={draft.note || ''}
                onChange={(e) => updateNoteDraft(office.id, { note: e.target.value })}
              />
            </div>

            {noteErrors[office.id] && (
              <p className="dgn-error-text" role="alert">
                {noteErrors[office.id]}
              </p>
            )}

            <div className="dgn-actions-row">
              <button
                type="button"
                className="dgn-btn dgn-btn--primary"
                onClick={() => handleSaveNote(office.id)}
              >
                Save private note
              </button>
              {hasSavedNote && (
                <button
                  type="button"
                  className="dgn-btn dgn-btn--danger"
                  onClick={() => handleDeleteNote(office.id)}
                >
                  <Trash2 size={15} aria-hidden="true" />
                  <span>Delete note</span>
                </button>
              )}
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="section dgn-navigator">
      <div className="container">
        <StandardPageHeader
          eyebrow={t('disabilityGrievanceNavigator.eyebrow', 'RPwD Act 2016 Redressal Channels')}
          eyebrowIcon={<Scale size={16} aria-hidden="true" />}
          badgeText={t('disabilityGrievanceNavigator.badge', 'Source-Verified & Privacy-First')}
          badgeType="accent"
          title={t(
            'disabilityGrievanceNavigator.title',
            'Disability Grievance Redressal Officer & Commissioner Navigator'
          )}
          subtitle={t(
            'disabilityGrievanceNavigator.subtitle',
            'Navigate designated Grievance Redressal Officers, District Committees, State Commissioners, and the Chief Commissioner channel with source dates, submission material, and a neutral summary builder.'
          )}
          maxWidth="820px"
        />

        <nav className="dgn-skip-links" aria-label="Navigator quick jumps">
          <a href="#dgn-pathway-finder" className="dgn-skip-link">
            Channel eligibility finder
          </a>
          <a href="#dgn-filters" className="dgn-skip-link">
            Directory filters
          </a>
          <a href="#dgn-office-results" className="dgn-skip-link">
            Office directory ({filteredOffices.length})
          </a>
          <a href="#dgn-summary-builder" className="dgn-skip-link">
            Neutral summary builder
          </a>
          <a href="#dgn-privacy-controls" className="dgn-skip-link">
            Privacy &amp; local data
          </a>
          <Link to="/accessibility-tracker" className="dgn-skip-link">
            Accessibility Complaint Tracker
          </Link>
        </nav>

        {isOffline && (
          <div className="dgn-banner dgn-banner--offline" role="status" aria-live="polite">
            <WifiOff
              size={16}
              aria-hidden="true"
              style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }}
            />
            <strong>Offline mode:</strong> Showing cached official office rules, channel eligibility guidance, and local browser notes. External government filing portals require an internet connection.
          </div>
        )}

        {showLanguageFallback && (
          <div className="dgn-banner dgn-banner--language" role="status">
            <strong>Language note:</strong> {FALLBACK_NOTE} Office rules without a reviewed translation fall back to English transparently.
          </div>
        )}

        <div className="dgn-banner dgn-banner--privacy" role="note">
          <strong>Non-guarantee &amp; privacy notice:</strong> {NON_GUARANTEE_DISCLAIMER}{' '}
          {PRIVATE_OMITTED_URL_NOTE}
        </div>

        {/* Office tier quick tabs & plain language */}
        <div
          className="dgn-tabs"
          role="group"
          aria-label={t('disabilityGrievanceNavigator.tierLabel', 'Filter by grievance office tier')}
        >
          {[
            ['all', `All channels (${offices.length})`],
            ['grievance_redressal_officer', 'Establishment GRO / Liaison'],
            ['district_committee', 'District Committee'],
            ['state_commissioner', 'State Commissioners'],
            ['chief_commissioner', 'Chief Commissioner (CCPD)'],
            ['central_grievance_portal', 'DEPwD / CPGRAMS'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="dgn-tab"
              aria-pressed={officeCategory === value}
              onClick={() => {
                setOfficeCategory(value);
                syncUrlParams({ officeCategory: value });
              }}
            >
              {label}
            </button>
          ))}
          {togglePlainLanguage && (
            <button
              type="button"
              className="dgn-tab"
              aria-pressed={isPlainLanguage}
              onClick={togglePlainLanguage}
            >
              {isPlainLanguage ? 'Plain language: On' : 'Plain language: Off'}
            </button>
          )}
        </div>

        {/* Channel Eligibility & Jurisdiction Finder */}
        <section
          id="dgn-pathway-finder"
          className="dgn-panel"
          aria-labelledby="dgn-pathway-heading"
        >
          <h2 id="dgn-pathway-heading">
            1. Check which office receives your complaint (non-binding guidance)
          </h2>
          <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
            Under the RPwD Act, 2016, jurisdiction depends on whether the establishment is Central Government, State/Local Government, or Private, and whether an internal Grievance Redressal Officer (Section 23) was approached first.
          </p>

          <div className="dgn-grid">
            <div className="dgn-field">
              <label htmlFor="dgn-finder-scope" className="dgn-label">
                Which establishment is the complaint about?
              </label>
              <select
                id="dgn-finder-scope"
                className="dgn-select"
                value={finderScope}
                onChange={(e) => setFinderScope(e.target.value)}
              >
                <option value="unspecified">Select establishment type…</option>
                <option value="central_government">{RESPONDENT_SCOPE_LABELS.central_government}</option>
                <option value="state_government">{RESPONDENT_SCOPE_LABELS.state_government}</option>
                <option value="private_establishment">{RESPONDENT_SCOPE_LABELS.private_establishment}</option>
              </select>
            </div>

            <div className="dgn-field">
              <label htmlFor="dgn-finder-state" className="dgn-label">
                State / Union Territory
              </label>
              <select
                id="dgn-finder-state"
                className="dgn-select"
                value={finderState}
                aria-invalid={!finderValidation.valid && finderValidation.errors.state ? 'true' : undefined}
                aria-describedby={
                  !finderValidation.valid && finderValidation.errors.state
                    ? 'dgn-finder-state-error'
                    : undefined
                }
                onChange={(e) => setFinderState(e.target.value)}
              >
                <option value="All">All / Central-level check</option>
                {INDIAN_STATES_AND_UTS.map((stateName) => (
                  <option key={stateName} value={stateName}>
                    {stateName}
                  </option>
                ))}
              </select>
              {!finderValidation.valid && finderValidation.errors.state && (
                <p id="dgn-finder-state-error" className="dgn-error-text" role="alert">
                  {finderValidation.errors.state}
                </p>
              )}
            </div>

            <div className="dgn-field">
              <label htmlFor="dgn-finder-domain" className="dgn-label">
                Complaint area
              </label>
              <select
                id="dgn-finder-domain"
                className="dgn-select"
                value={finderDomain}
                onChange={(e) => setFinderDomain(e.target.value)}
              >
                {Object.entries(COMPLAINT_DOMAIN_LABELS)
                  .filter(([k]) => k !== 'all')
                  .map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
              </select>
            </div>

            <div className="dgn-field">
              <label htmlFor="dgn-finder-gro" className="dgn-label">
                Have you written to the establishment GRO yet?
              </label>
              <select
                id="dgn-finder-gro"
                className="dgn-select"
                value={priorGroFiled}
                onChange={(e) => setPriorGroFiled(e.target.value)}
              >
                <option value="unspecified">Prefer not to say</option>
                <option value="no">No — starting first step</option>
                <option value="yes">Yes — over 2 weeks / unsatisfactory reply</option>
              </select>
            </div>
          </div>

          {pathwayRecommendation.valid && (
            <div className="dgn-pathway-grid" aria-live="polite">
              <div className="dgn-pathway-box">
                <h3>First-step / Administrative channels</h3>
                {pathwayRecommendation.primaryOffices.length > 0 ? (
                  <ul>
                    {pathwayRecommendation.primaryOffices.map((o) => (
                      <li key={o.id}>
                        <strong>{o.title}</strong> ({o.statutoryBasis})
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p style={{ margin: '0.4rem 0 0', fontSize: '0.88rem' }}>
                    No active first-step GRO record verified for this combination; verify whether the entity publishes an Equal Opportunity Policy or GRO on its official website.
                  </p>
                )}
              </div>

              <div className="dgn-pathway-box">
                <h3>Statutory escalation / Commissioner channels</h3>
                {pathwayRecommendation.escalationOffices.length > 0 ? (
                  <ul>
                    {pathwayRecommendation.escalationOffices.map((o) => (
                      <li key={o.id}>
                        <strong>{o.title}</strong> ({o.statutoryBasis})
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p style={{ margin: '0.4rem 0 0', fontSize: '0.88rem' }}>
                    No active verified State Commissioner record matched for the selected state — check the{' '}
                    <a
                      href="https://www.ccdisabilities.nic.in/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dgn-link"
                    >
                      CCPD State/UT Commissioners directory
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                    .
                  </p>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Directory Filters */}
        <section id="dgn-filters" className="dgn-panel" aria-labelledby="dgn-filters-heading">
          <h2 id="dgn-filters-heading">
            {t(
              'disabilityGrievanceNavigator.filtersHeading',
              '2. Filter directory by jurisdiction, office tier & verification status'
            )}
          </h2>

          <div className="dgn-grid">
            <div className="dgn-field">
              <label htmlFor="dgn-search" className="dgn-label">
                {t('disabilityGrievanceNavigator.searchLabel', 'Keyword search')}
              </label>
              <input
                id="dgn-search"
                type="search"
                className="dgn-input"
                maxLength={100}
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                placeholder="e.g. CCPD, Section 23, Rule 38, Maharashtra"
              />
            </div>

            <div className="dgn-field">
              <label htmlFor="dgn-state" className="dgn-label">
                {t('disabilityGrievanceNavigator.stateLabel', 'State / Union Territory')}
              </label>
              <select
                id="dgn-state"
                className="dgn-select"
                value={selectedState}
                onChange={(e) => {
                  setSelectedState(e.target.value);
                  syncUrlParams({ state: e.target.value });
                }}
              >
                <option value="All">All States &amp; UTs</option>
                {INDIAN_STATES_AND_UTS.map((stateName) => (
                  <option key={stateName} value={stateName}>
                    {stateName}
                  </option>
                ))}
              </select>
            </div>

            <div className="dgn-field">
              <label htmlFor="dgn-domain" className="dgn-label">
                Complaint domain
              </label>
              <select
                id="dgn-domain"
                className="dgn-select"
                value={complaintDomain}
                onChange={(e) => {
                  setComplaintDomain(e.target.value);
                  syncUrlParams({ complaintDomain: e.target.value });
                }}
              >
                {Object.entries(COMPLAINT_DOMAIN_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dgn-field">
              <label htmlFor="dgn-scope" className="dgn-label">
                Establishment type
              </label>
              <select
                id="dgn-scope"
                className="dgn-select"
                value={respondentScope}
                onChange={(e) => {
                  setRespondentScope(e.target.value);
                  syncUrlParams({ respondentScope: e.target.value });
                }}
              >
                <option value="all">{RESPONDENT_SCOPE_LABELS.all}</option>
                <option value="central_government">{RESPONDENT_SCOPE_LABELS.central_government}</option>
                <option value="state_government">{RESPONDENT_SCOPE_LABELS.state_government}</option>
                <option value="private_establishment">{RESPONDENT_SCOPE_LABELS.private_establishment}</option>
              </select>
            </div>

            <div className="dgn-field">
              <label htmlFor="dgn-status" className="dgn-label">
                Verification status
              </label>
              <select
                id="dgn-status"
                className="dgn-select"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  syncUrlParams({ status: e.target.value });
                }}
              >
                <option value="all">All statuses</option>
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {searchPrivacyNotice && (
            <p className="dgn-error-text" role="alert">
              {searchPrivacyNotice}
            </p>
          )}

          <div className="dgn-checkbox-row">
            <label className="dgn-checkbox-label">
              <input
                type="checkbox"
                checked={includeNational}
                onChange={(e) => setIncludeNational(e.target.checked)}
              />
              <span>Include All-India (CCPD / GRO / CPGRAMS) channels when a state is selected</span>
            </label>

            <label className="dgn-checkbox-label">
              <input
                type="checkbox"
                checked={hideStale}
                onChange={(e) => setHideStale(e.target.checked)}
              />
              <span>Hide records verified more than 180 days ago</span>
            </label>
          </div>

          <div className="dgn-actions-row">
            {hasActiveFilters && (
              <button type="button" className="dgn-btn" onClick={handleResetFilters}>
                <RotateCcw size={15} aria-hidden="true" />
                <span>Reset filters</span>
              </button>
            )}

            <button type="button" className="dgn-btn" onClick={handleShareLink}>
              <Share2 size={15} aria-hidden="true" />
              <span>Copy safe filter link</span>
            </button>
          </div>

          {shareFeedback && (
            <p role="status" aria-live="polite" style={{ margin: '0.6rem 0 0', fontSize: '0.88rem' }}>
              {shareFeedback}
            </p>
          )}
        </section>

        {/* Directory Results / Loading / Service-Unavailable / Empty */}
        <div
          id="dgn-office-results"
          ref={resultsRegionRef}
          tabIndex={-1}
          role="region"
          aria-label="Disability grievance office directory results"
        >
          {directoryState === 'loading' ? (
            <section className="dgn-panel" role="status" aria-live="polite" aria-busy="true">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <Loader2 size={20} className="animate-spin" aria-hidden="true" />
                <h2 style={{ margin: 0 }}>Loading disability grievance directory…</h2>
              </div>
              <p style={{ margin: '0.5rem 0 0' }}>
                Preparing verified Grievance Redressal Officer, State Commissioner, and Chief Commissioner records.
              </p>
            </section>
          ) : directoryState === 'error' ? (
            <section className="dgn-banner dgn-banner--error" role="alert" aria-live="assertive">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                <AlertTriangle size={20} aria-hidden="true" />
                <div>
                  <h2 style={{ margin: '0 0 0.35rem' }}>Directory service temporarily unavailable</h2>
                  <p style={{ margin: '0 0 0.65rem' }}>
                    {loadError ||
                      'We could not load the office directory right now. Official statutory channels remain available via the government portals below.'}
                  </p>
                  <button type="button" className="dgn-btn dgn-btn--primary" onClick={handleRetryLoad}>
                    <RefreshCw size={15} aria-hidden="true" />
                    <span>Retry loading directory</span>
                  </button>
                  <ul className="dgn-portal-list">
                    {OFFICIAL_PORTAL_FALLBACKS.map((portal) => (
                      <li key={portal.url}>
                        <a
                          href={portal.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="dgn-link"
                        >
                          {portal.name}
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>{' '}
                        — {portal.scope}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          ) : filteredOffices.length === 0 ? (
            <section className="dgn-panel" role="status" aria-live="polite">
              <h2>No matching grievance offices in this filtered view</h2>
              <p>
                Zero matches here does not mean no official grievance authority exists for your state. You can reset filters or consult the verified central directories below.
              </p>
              <div className="dgn-actions-row">
                {hasActiveFilters && (
                  <button type="button" className="dgn-btn dgn-btn--primary" onClick={handleResetFilters}>
                    <RotateCcw size={15} aria-hidden="true" />
                    <span>Reset all filters</span>
                  </button>
                )}
                {query && (
                  <button type="button" className="dgn-btn" onClick={() => handleQueryChange('')}>
                    Clear search
                  </button>
                )}
              </div>
              <ul className="dgn-portal-list">
                {OFFICIAL_PORTAL_FALLBACKS.slice(0, 3).map((portal) => (
                  <li key={portal.url}>
                    <a
                      href={portal.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dgn-link"
                    >
                      {portal.name}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>{' '}
                    — {portal.scope}
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <section aria-labelledby="dgn-results-heading">
              <div className="dgn-section-heading">
                <h2 id="dgn-results-heading">
                  Verified offices, rules &amp; provenance ({filteredOffices.length})
                </h2>
                <p>
                  Every rule shows its issuing authority, official source URL, effective/publication dates (or unavailable), and last-verified date.
                </p>
              </div>
              <div className="dgn-cards-grid">{filteredOffices.map(renderOfficeCard)}</div>
            </section>
          )}
        </div>

        {/* Neutral Complaint Summary Builder */}
        <section
          id="dgn-summary-builder"
          className="dgn-panel"
          aria-labelledby="dgn-builder-heading"
          style={{ marginTop: '1.5rem' }}
        >
          <h2 id="dgn-builder-heading" ref={summaryHeadingRef} tabIndex={-1}>
            3. Neutral Complaint Summary Builder (no personal identifiers, no outcome promises)
          </h2>
          <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
            Prepare a calm, dated, factual summary before visiting an official portal such as ccpdcourt.gov.in, pgportal.gov.in, or a State Commissioner registry. Add your personal contact details and Disability Certificate copy offline or directly on the official portal.
          </p>

          <form onSubmit={handleGenerateSummary} noValidate>
            <div className="dgn-grid">
              <div className="dgn-field">
                <label htmlFor="dgn-builder-office" className="dgn-label">
                  Intended grievance office
                </label>
                <select
                  id="dgn-builder-office"
                  className="dgn-select"
                  value={builderOfficeId}
                  onChange={(e) => setBuilderOfficeId(e.target.value)}
                >
                  {offices
                    .filter((o) => o.status !== 'expired')
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.title}
                      </option>
                    ))}
                </select>
              </div>

              <div className="dgn-field">
                <label htmlFor="dgn-builder-scope" className="dgn-label">
                  Establishment tier
                </label>
                <select
                  id="dgn-builder-scope"
                  className="dgn-select"
                  value={builderScope}
                  onChange={(e) => setBuilderScope(e.target.value)}
                >
                  <option value="central_government">{RESPONDENT_SCOPE_LABELS.central_government}</option>
                  <option value="state_government">{RESPONDENT_SCOPE_LABELS.state_government}</option>
                  <option value="private_establishment">{RESPONDENT_SCOPE_LABELS.private_establishment}</option>
                  <option value="unspecified">{RESPONDENT_SCOPE_LABELS.unspecified}</option>
                </select>
              </div>

              <div className="dgn-field">
                <label htmlFor="dgn-builder-state" className="dgn-label">
                  State / UT
                </label>
                <select
                  id="dgn-builder-state"
                  className="dgn-select"
                  value={builderState}
                  onChange={(e) => setBuilderState(e.target.value)}
                >
                  <option value="All">All India / Not state-specific</option>
                  {INDIAN_STATES_AND_UTS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dgn-field">
                <label htmlFor="dgn-builder-domain" className="dgn-label">
                  Complaint topic
                </label>
                <select
                  id="dgn-builder-domain"
                  className="dgn-select"
                  value={builderDomain}
                  onChange={(e) => setBuilderDomain(e.target.value)}
                >
                  {Object.entries(COMPLAINT_DOMAIN_LABELS)
                    .filter(([k]) => k !== 'all')
                    .map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                </select>
              </div>

              <div className="dgn-field">
                <label htmlFor="dgn-builder-subject" className="dgn-label">
                  Neutral subject line (required)
                </label>
                <input
                  id="dgn-builder-subject"
                  type="text"
                  className="dgn-input"
                  maxLength={160}
                  value={builderSubject}
                  aria-invalid={builderError && !builderSubject.trim() ? 'true' : undefined}
                  onChange={(e) => setBuilderSubject(e.target.value)}
                  placeholder="e.g. Request for accessible exam seating and scribe instruction"
                />
              </div>

              <div className="dgn-field">
                <label htmlFor="dgn-builder-respondent" className="dgn-label">
                  Respondent establishment / office name
                </label>
                <input
                  id="dgn-builder-respondent"
                  type="text"
                  className="dgn-input"
                  maxLength={180}
                  value={builderRespondent}
                  onChange={(e) => setBuilderRespondent(e.target.value)}
                  placeholder="e.g. Regional Exam Centre / Municipal Zonal Office"
                />
              </div>

              <div className="dgn-field">
                <label htmlFor="dgn-builder-date" className="dgn-label">
                  Incident date (optional, YYYY-MM-DD)
                </label>
                <input
                  id="dgn-builder-date"
                  type="text"
                  className="dgn-input"
                  maxLength={20}
                  value={builderIncidentDate}
                  aria-invalid={builderError && builderError.includes('YYYY-MM-DD') ? 'true' : undefined}
                  onChange={(e) => setBuilderIncidentDate(e.target.value)}
                  placeholder="YYYY-MM-DD"
                />
              </div>
            </div>

            <div className="dgn-grid" style={{ marginTop: '0.9rem' }}>
              <div className="dgn-field">
                <label htmlFor="dgn-builder-facts" className="dgn-label">
                  Factual chronological summary (required, no ID/phone/email numbers)
                </label>
                <textarea
                  id="dgn-builder-facts"
                  className="dgn-textarea"
                  maxLength={1200}
                  value={builderFacts}
                  aria-invalid={builderError && !builderFacts.trim() ? 'true' : undefined}
                  onChange={(e) => setBuilderFacts(e.target.value)}
                  placeholder="Describe dates, what barrier or denial occurred, and what written response (if any) was received."
                />
              </div>

              <div className="dgn-field">
                <label htmlFor="dgn-builder-relief" className="dgn-label">
                  Accommodation or action requested
                </label>
                <textarea
                  id="dgn-builder-relief"
                  className="dgn-textarea"
                  maxLength={600}
                  value={builderAccommodation}
                  onChange={(e) => setBuilderAccommodation(e.target.value)}
                  placeholder="e.g. Ground-floor accessible room, screen-reader compatible notice, or GRO review."
                />
              </div>

              <div className="dgn-field">
                <label htmlFor="dgn-builder-gro" className="dgn-label">
                  Prior Grievance Redressal Officer (GRO) step (optional)
                </label>
                <textarea
                  id="dgn-builder-gro"
                  className="dgn-textarea"
                  maxLength={400}
                  value={builderPriorGro}
                  onChange={(e) => setBuilderPriorGro(e.target.value)}
                  placeholder="e.g. Written request submitted to establishment GRO on 2026-11-10; no response within 14 days."
                />
              </div>
            </div>

            <fieldset style={{ border: 'none', padding: 0, margin: '0.9rem 0 0' }}>
              <legend className="dgn-label">Supporting material checklist (tick items you will attach offline/on portal)</legend>
              <div className="dgn-checkbox-row" style={{ marginTop: '0.35rem' }}>
                {ENCLOSURE_OPTIONS.map((item) => (
                  <label key={item} className="dgn-checkbox-label">
                    <input
                      type="checkbox"
                      checked={builderEnclosures.includes(item)}
                      onChange={() => handleToggleEnclosure(item)}
                    />
                    <span>{item}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {builderError && (
              <p className="dgn-error-text" role="alert">
                {builderError}
              </p>
            )}

            <div className="dgn-actions-row">
              <button type="submit" className="dgn-btn dgn-btn--primary">
                <FileText size={15} aria-hidden="true" />
                <span>Generate neutral summary</span>
              </button>

              <button type="button" className="dgn-btn" onClick={handleSaveBuilderDraft}>
                Save draft locally
              </button>

              <button type="button" className="dgn-btn" onClick={handleClearBuilderDraft}>
                Clear builder
              </button>

              {builderResult?.summaryText && (
                <>
                  <button type="button" className="dgn-btn" onClick={handleCopySummary}>
                    {copiedSummary ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                    <span>{copiedSummary ? 'Copied summary' : 'Copy summary'}</span>
                  </button>

                  <button type="button" className="dgn-btn" onClick={handleDownloadSummary}>
                    <Download size={15} aria-hidden="true" />
                    <span>Download (.md)</span>
                  </button>
                </>
              )}
            </div>
          </form>

          {builderResult?.summaryText && (
            <pre className="dgn-summary-output" aria-live="polite" data-testid="neutral-summary-output">
              {builderResult.summaryText}
            </pre>
          )}
        </section>

        {/* Privacy & Local Data Controls */}
        <section
          id="dgn-privacy-controls"
          className="dgn-panel"
          aria-labelledby="dgn-privacy-heading"
        >
          <h2 id="dgn-privacy-heading">
            <ShieldCheck size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }} />
            4. Privacy Controls &amp; Device-Local Storage
          </h2>
          <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
            Personal identifiers are blocked from search URLs, notes, and drafts. Saving follow-up notes or summary drafts in your browser requires explicit opt-in consent and can be exported or purged anytime.
          </p>

          <div className="dgn-checkbox-row">
            <label className="dgn-checkbox-label">
              <input
                type="checkbox"
                checked={storageConsent}
                onChange={(e) => handleToggleConsent(e.target.checked)}
              />
              <span>Enable browser-local storage for private follow-up notes and summary drafts (optional)</span>
            </label>
          </div>

          <div className="dgn-actions-row">
            <button type="button" className="dgn-btn" onClick={handleExportLocal}>
              <Download size={15} aria-hidden="true" />
              <span>Export saved notes &amp; draft (JSON)</span>
            </button>

            <button type="button" className="dgn-btn dgn-btn--danger" onClick={handleDeleteAllLocal}>
              <Trash2 size={15} aria-hidden="true" />
              <span>Delete all local data &amp; withdraw consent</span>
            </button>
          </div>

          {privacyFeedback && (
            <p role="status" aria-live="polite" style={{ margin: '0.65rem 0 0', fontSize: '0.88rem' }}>
              {privacyFeedback}
            </p>
          )}
        </section>

        {/* Existing Civic Help Setu Workflow Integrations */}
        <section className="dgn-panel" aria-labelledby="dgn-related-heading">
          <h2 id="dgn-related-heading">
            5. Integrated Civic Help Setu Workflows
          </h2>
          <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
            Continue with existing specialized Civic Help Setu workspaces instead of duplicating case logs or checklists:
          </p>
          <ul className="dgn-portal-list">
            {RELATED_CIVIC_WORKFLOWS.map((item) => (
              <li key={item.path}>
                <Link to={item.path} className="dgn-link">
                  {item.title}
                </Link>{' '}
                — {item.description}
              </li>
            ))}
          </ul>
        </section>

        <p className="sr-only" role="status" aria-live="polite">
          {announcement}
        </p>
      </div>
    </div>
  );
}
