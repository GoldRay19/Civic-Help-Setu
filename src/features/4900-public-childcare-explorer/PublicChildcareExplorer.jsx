import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { LanguageContext, SUPPORTED_LANGUAGES } from '../../context/LanguageContext.jsx';
import { getServiceFallbackStatus } from '../../utils/translationCoverage.js';
import { safeHttpUrl } from '../../utils/safeContent.js';
import { PETITION_PRINT_BODY_STYLE, fillTextPrintWindow } from '../../utils/printHtml.js';
import {
  CAREGIVER_CHECKLIST_ITEMS,
  CHILDCARE_AUTHORITIES,
  CHILDCARE_FACILITIES,
  FIXTURE_REFERENCE_NOW,
  INSPECTION_AND_COMPLIANCE_RECORDS,
  MODERATED_COMMUNITY_FEEDBACK_FIXTURES,
} from './__fixtures__/publicChildcareFixtures.js';
import {
  ACCESSIBILITY_FEATURES,
  AGE_GROUP_FILTERS,
  AUTHORITY_LEVELS,
  CHILD_PRIVACY_POLICY_NOTICE,
  FACILITY_TYPES,
  NON_GUARANTEE_NOTICE,
  OFFICIAL_VS_COMMUNITY_NOTICE,
  PROGRESS_STATUSES,
  SERVICE_SCOPE_BOUNDARY_NOTICE,
  SUBMISSION_CATEGORIES,
  SUBMISSION_KINDS,
  buildAuditableCorrectionLedger,
  buildChildcareExplorerSnapshot,
  buildPrintableChildcareConcernPacket,
  scanChildPrivacyAndSensitiveInput,
} from './publicChildcareExplorerModel.js';
import {
  CHILDCARE_TERMINOLOGY,
  getChildcareLocale,
} from './publicChildcareExplorerLocales.js';
import {
  createInitialChildcareProgress,
  deleteChildcareExplorerProgress,
  exportChildcareDraftJson,
  importChildcareDraftJson,
  readChildcareExplorerProgress,
  saveChildcareExplorerProgress,
} from './publicChildcareExplorerStorage.js';
import './PublicChildcareExplorer.css';

const TAB_KEYS = ['explorer', 'inspections', 'pathways', 'feedback'];

const FACILITY_TYPE_LABELS = {
  palna_anganwadi_cum_creche: 'Palna Anganwadi-cum-Crèche (AWCC)',
  palna_standalone_creche: 'Palna Standalone Crèche',
  workplace_maternity_creche: 'Workplace Crèche (Maternity Benefit Sec. 11A)',
  bocw_worksite_creche: 'BOCW Construction Worksite Crèche',
  mgnrega_worksite_creche: 'MGNREGA Rural Worksite Crèche',
  state_municipal_daycare_creche: 'State / Municipal Day-Care Crèche',
};

const AGE_GROUP_LABELS = {
  all: 'All ages (6m – 6y)',
  infant_6_18m: 'Infants (6 – 18 months)',
  toddler_18_36m: 'Toddlers (18 – 36 months)',
  preschool_3_6y: 'Pre-schoolers (3 – 6 years)',
};

const ACCESSIBILITY_LABELS = {
  stepFreeEntrance: 'Step-free entrance / ramp',
  accessibleToilet: 'Accessible child-safe toilet',
  safeDrinkingWater: 'Safe filtered drinking water',
  lactationPrivateCorner: 'Screened lactation corner',
  disabilityInclusionReady: 'Disability inclusion readiness',
};

const INSPECTION_OUTCOME_LABELS = {
  compliant: 'Compliant',
  minor_deficiencies_noted: 'Minor deficiencies noted',
  remediation_directed: 'Remediation directed',
  temporarily_suspended: 'Temporarily suspended',
  unpublished: 'Unpublished online',
};

const SUBMISSION_KIND_LABELS = {
  correction_flag: 'Facility / Record Correction Flag',
  community_feedback: 'User-Submitted Community Feedback',
};

const SUBMISSION_CATEGORY_LABELS = {
  wrong_capacity_or_age_range: 'Wrong sanctioned capacity or age range',
  accessibility_mismatch: 'Accessibility feature discrepancy',
  missing_facility_record: 'Missing publicly supported childcare facility',
  duplicate_facility_entry: 'Duplicate facility entries',
  missing_or_outdated_inspection: 'Missing or outdated inspection notice',
  changed_or_superseded_notice: 'Changed or superseded compliance order',
  stale_or_broken_link: 'Stale or broken .gov.in/.nic.in source link',
  conflicting_jurisdiction_data: 'Conflicting authority / district details',
  service_scope_or_hours_feedback: 'Operating hours / service scope experience',
  cleanliness_water_safety_feedback: 'Facility cleanliness, drinking water or gate safety observation',
  general_correction: 'Other facility-level correction',
};

function badgeClass(status) {
  if (status === 'current' || status === 'supported' || status === 'compliant') {
    return 'pcc-badge pcc-badge--ok';
  }
  if (
    status === 'stale' ||
    status === 'conflicting' ||
    status === 'unverified' ||
    status === 'changed' ||
    status === 'minor_deficiencies_noted' ||
    status === 'remediation_directed'
  ) {
    return 'pcc-badge pcc-badge--warn';
  }
  if (
    status === 'expired' ||
    status === 'broken_link' ||
    status === 'unavailable' ||
    status === 'missing' ||
    status === 'unpublished' ||
    status === 'temporarily_suspended'
  ) {
    return 'pcc-badge pcc-badge--danger';
  }
  return 'pcc-badge pcc-badge--neutral';
}

function formatBoolFeature(val) {
  if (val === true) return 'Verified Yes';
  if (val === false) return 'No / Remediation needed';
  return 'Unpublished';
}

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function PublicChildcareExplorer({
  offlineOverride,
  initialTab = 'explorer',
  now = FIXTURE_REFERENCE_NOW,
} = {}) {
  const langCtx = useContext(LanguageContext);
  const baseId = useId();
  const [localLang, setLocalLang] = useState(langCtx?.language || 'en');
  const activeLang = langCtx?.language || localLang;
  const setLang = useCallback(
    (code) => {
      setLocalLang(code);
      if (typeof langCtx?.changeLanguage === 'function') langCtx.changeLanguage(code);
    },
    [langCtx]
  );

  const locale = getChildcareLocale(activeLang);
  const fallbackStatus = useMemo(() => getServiceFallbackStatus(activeLang), [activeLang]);
  const [plainMode, setPlainMode] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [activeTab, setActiveTab] = useState(TAB_KEYS.includes(initialTab) ? initialTab : 'explorer');
  const tabRefs = useRef([]);

  const [stateFilter, setStateFilter] = useState('All');
  const [districtFilter, setDistrictFilter] = useState('All');
  const [authorityLevelFilter, setAuthorityLevelFilter] = useState('All');
  const [facilityTypeFilter, setFacilityTypeFilter] = useState('All');
  const [ageGroupFilter, setAgeGroupFilter] = useState('all');
  const [accessibilityFilter, setAccessibilityFilter] = useState('All');
  const [freshnessFilter, setFreshnessFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);

  const [selectedFacilityId, setSelectedFacilityId] = useState(CHILDCARE_FACILITIES[0].id);
  const [comparedIds, setComparedIds] = useState([
    CHILDCARE_FACILITIES[0].id,
    CHILDCARE_FACILITIES[2].id,
  ]);

  const [progress, setProgress] = useState(() => {
    try {
      const saved = readChildcareExplorerProgress();
      return saved.consentGranted ? saved : createInitialChildcareProgress(CHILDCARE_FACILITIES[0]);
    } catch {
      return createInitialChildcareProgress(CHILDCARE_FACILITIES[0]);
    }
  });
  const [draftImportText, setDraftImportText] = useState('');
  const [draftFeedback, setDraftFeedback] = useState('');

  // Report / community feedback form state (zero child-level fields!)
  const [submissionKind, setSubmissionKind] = useState('community_feedback');
  const [reportCategory, setReportCategory] = useState('cleanliness_water_safety_feedback');
  const [observedDate, setObservedDate] = useState('2026-12-20');
  const [officialSourceUrl, setOfficialSourceUrl] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reportConsent, setReportConsent] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const [submissionMessage, setSubmissionMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [publicSummary, setPublicSummary] = useState(null);
  const [liveApprovedFeedback, setLiveApprovedFeedback] = useState([]);
  const [auditEntries, setAuditEntries] = useState([]);

  const isOffline =
    typeof offlineOverride === 'boolean'
      ? offlineOverride
      : typeof navigator !== 'undefined' && navigator.onLine === false;

  const statesList = useMemo(
    () => [
      'All',
      ...Array.from(
        new Set(CHILDCARE_FACILITIES.flatMap((f) => f.jurisdiction?.states || []))
      ).sort(),
    ],
    []
  );

  const districtsList = useMemo(() => {
    const scoped =
      stateFilter === 'All'
        ? CHILDCARE_FACILITIES
        : CHILDCARE_FACILITIES.filter((f) => (f.jurisdiction?.states || []).includes(stateFilter));
    return [
      'All',
      ...Array.from(new Set(scoped.flatMap((f) => f.jurisdiction?.districts || []))).sort(),
    ];
  }, [stateFilter]);

  const combinedCommunityFeedback = useMemo(() => {
    const seen = new Set(MODERATED_COMMUNITY_FEEDBACK_FIXTURES.map((f) => f.id));
    const extras = (liveApprovedFeedback || []).filter((f) => f && !seen.has(f.id));
    return [...extras, ...MODERATED_COMMUNITY_FEEDBACK_FIXTURES];
  }, [liveApprovedFeedback]);

  const snapshot = useMemo(
    () =>
      buildChildcareExplorerSnapshot({
        authorities: CHILDCARE_AUTHORITIES,
        facilities: CHILDCARE_FACILITIES,
        inspections: INSPECTION_AND_COMPLIANCE_RECORDS,
        communityFeedback: combinedCommunityFeedback,
        filters: {
          state: stateFilter,
          district: districtFilter,
          authorityLevel: authorityLevelFilter,
          facilityType: facilityTypeFilter,
          ageGroup: ageGroupFilter,
          accessibilityFeature: accessibilityFilter,
          freshnessStatus: freshnessFilter,
          search: searchQuery,
          includeArchived,
        },
        now,
      }),
    [
      combinedCommunityFeedback,
      stateFilter,
      districtFilter,
      authorityLevelFilter,
      facilityTypeFilter,
      ageGroupFilter,
      accessibilityFilter,
      freshnessFilter,
      searchQuery,
      includeArchived,
      now,
    ]
  );

  const selectedFacility = useMemo(() => {
    return (
      snapshot.facilities.find((f) => f.id === selectedFacilityId) ||
      snapshot.facilities[0] ||
      null
    );
  }, [snapshot.facilities, selectedFacilityId]);

  const comparedFacilities = useMemo(() => {
    return comparedIds
      .map((id) => snapshot.facilities.find((f) => f.id === id))
      .filter(Boolean);
  }, [comparedIds, snapshot.facilities]);

  const filteredInspections = useMemo(() => {
    if (!selectedFacility) return snapshot.inspections;
    return snapshot.inspections.filter((i) => i.facilityId === selectedFacility.id);
  }, [snapshot.inspections, selectedFacility]);

  useEffect(() => {
    if (isOffline) return undefined;
    let active = true;
    fetch('/api/public-childcare-reports', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setPublicSummary(data);
          if (Array.isArray(data.moderatedFeedback)) {
            setLiveApprovedFeedback(data.moderatedFeedback);
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOffline]);

  const persistIfConsented = useCallback((nextProgress) => {
    setProgress(nextProgress);
    try {
      if (nextProgress.consentGranted) {
        saveChildcareExplorerProgress(nextProgress);
        setDraftFeedback('Saved privately on this device (zero child-level data).');
      } else {
        deleteChildcareExplorerProgress();
      }
    } catch (err) {
      setDraftFeedback(err.message || 'Unable to save draft locally.');
    }
  }, []);

  const handleToggleCompare = (facilityId) => {
    setComparedIds((prev) => {
      if (prev.includes(facilityId)) {
        return prev.filter((id) => id !== facilityId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), facilityId];
      }
      return [...prev, facilityId];
    });
  };

  const handleChecklistToggle = (itemId) => {
    const exists = progress.completedChecklistIds.includes(itemId);
    const nextIds = exists
      ? progress.completedChecklistIds.filter((id) => id !== itemId)
      : [...progress.completedChecklistIds, itemId];
    persistIfConsented({
      ...progress,
      facilityId: selectedFacility?.id || progress.facilityId,
      facilityRevision: selectedFacility?.revision || progress.facilityRevision,
      completedChecklistIds: nextIds,
    });
  };

  const handleNotesChange = (nextNotes) => {
    const scan = scanChildPrivacyAndSensitiveInput({ notes: nextNotes });
    if (!scan.safe) {
      setDraftFeedback(scan.message);
      return;
    }
    setDraftFeedback('');
    persistIfConsented({
      ...progress,
      notes: nextNotes,
    });
  };

  const handleExportDraft = () => {
    try {
      const json = exportChildcareDraftJson(progress, selectedFacility);
      downloadTextFile(
        `childcare-explorer-draft-${selectedFacility?.id || 'notes'}.json`,
        json,
        'application/json'
      );
      setDraftFeedback('Sanitized draft JSON exported (zero child-level data).');
    } catch (err) {
      setDraftFeedback(err.message || 'Export blocked.');
    }
  };

  const handleImportDraft = () => {
    try {
      const { progress: imported, revisionResetNotice } = importChildcareDraftJson(
        draftImportText,
        selectedFacility
      );
      persistIfConsented({
        ...imported,
        consentGranted: progress.consentGranted,
      });
      setDraftFeedback(
        revisionResetNotice || 'Sanitized JSON draft imported into current session.'
      );
    } catch (err) {
      setDraftFeedback(err.message || 'Could not import draft.');
    }
  };

  const concernPacketText = useMemo(
    () =>
      buildPrintableChildcareConcernPacket({
        facility: selectedFacility,
        authority: selectedFacility?.authority,
        latestInspection: selectedFacility?.latestInspection,
        concernCategory: reportCategory,
        observationNote: progress.notes,
        checkedChecklistIds: progress.completedChecklistIds,
      }),
    [selectedFacility, reportCategory, progress.notes, progress.completedChecklistIds]
  );

  const handlePrintConcernPacket = () => {
    const win = window.open('', '_blank', 'noopener,noreferrer');
    if (!win) {
      setDraftFeedback('Popup blocked — use Download Concern Summary (.txt) instead.');
      return;
    }
    fillTextPrintWindow(
      win,
      'Public Childcare Concern Summary Packet',
      concernPacketText,
      PETITION_PRINT_BODY_STYLE
    );
    if (typeof win.print === 'function') win.print();
  };

  const handleTabKeyDown = (event, index) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = (index + 1) % TAB_KEYS.length;
      setActiveTab(TAB_KEYS[next]);
      tabRefs.current[next]?.focus();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
      setActiveTab(TAB_KEYS[prev]);
      tabRefs.current[prev]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveTab(TAB_KEYS[0]);
      tabRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      const last = TAB_KEYS.length - 1;
      setActiveTab(TAB_KEYS[last]);
      tabRefs.current[last]?.focus();
    }
  };

  const handleSubmitReportOrFeedback = async (event) => {
    event.preventDefault();
    setSubmissionError('');
    setSubmissionMessage('');

    const payload = {
      consent: reportConsent,
      submissionKind,
      authorityId: selectedFacility?.authorityId || CHILDCARE_AUTHORITIES[0].id,
      facilityId: selectedFacility?.id || null,
      revision: selectedFacility?.revision || 1,
      jurisdictionLabel: selectedFacility?.jurisdictionLabel || 'National',
      schemeYear: selectedFacility?.schemeYear || '2026-27',
      category: reportCategory,
      observedDate: observedDate || null,
      officialSourceUrl: officialSourceUrl.trim() || null,
      details: reportDetails.trim(),
    };

    const privacyCheck = scanChildPrivacyAndSensitiveInput(payload);
    if (!privacyCheck.safe) {
      setSubmissionError(privacyCheck.message);
      return;
    }
    if (!payload.consent) {
      setSubmissionError('Please confirm the zero child-level data and privacy notice first.');
      return;
    }
    if (payload.details.length < 10) {
      setSubmissionError('Please provide at least 10 characters describing the facility-level observation or correction.');
      return;
    }

    if (isOffline) {
      setSubmissionMessage(
        'Offline mode: submission not sent to server. Export your sanitized concern packet or draft JSON locally and submit via the official authority portal.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public-childcare-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Submission rejected by moderation intake.');
      }
      setSubmissionMessage(
        `Queued (${data.reportId}) as user-submitted pending human moderation. Official facility and inspection records remain unchanged.`
      );
      setAuditEntries((prev) => [
        {
          id: `local-${data.reportId}`,
          recordId: data.reportId,
          timestamp: new Date().toISOString(),
          previousStatus: 'submitted',
          nextStatus: data.status || 'pending_review',
          reason: `${SUBMISSION_KIND_LABELS[submissionKind]} queued for human moderation.`,
          reviewerId: 'intake-queue',
          jurisdictionLabel: payload.jurisdictionLabel,
          schemeYear: payload.schemeYear,
        },
        ...prev,
      ]);
      setReportDetails('');
      setOfficialSourceUrl('');
    } catch (err) {
      setSubmissionError(err.message || 'Unable to submit right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetFilters = () => {
    setStateFilter('All');
    setDistrictFilter('All');
    setAuthorityLevelFilter('All');
    setFacilityTypeFilter('All');
    setAgeGroupFilter('all');
    setAccessibilityFilter('All');
    setFreshnessFilter('All');
    setSearchQuery('');
    setIncludeArchived(false);
  };

  const auditLedger = useMemo(() => buildAuditableCorrectionLedger(auditEntries), [auditEntries]);

  return (
    <div className={`pcc-shell${lowBandwidth ? ' pcc-shell--low-bw' : ''}`}>
      <header className="pcc-header">
        <div>
          <span className="pcc-badge pcc-badge--neutral">
            Issue #4900 · Public Childcare Explorer · Provenance-Aware
          </span>
          <h1 style={{ margin: '0.4rem 0 0.25rem', fontSize: '1.45rem' }}>{locale.title}</h1>
          <p className="pcc-muted" style={{ margin: 0 }}>
            {plainMode
              ? 'Compare public crèches and Anganwadi-cum-crèche centres safely. See verified age limits, seats, ramp/water access, government inspection links, moderated parent notes, and where to report problems.'
              : locale.subtitle}
          </p>
        </div>

        <div className="pcc-controls">
          <label className="pcc-field" style={{ minWidth: '140px' }}>
            <span>Language</span>
            <select
              aria-label="Interface language"
              className="pcc-select"
              value={activeLang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeLabel || l.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={`pcc-btn${plainMode ? ' pcc-btn--primary' : ''}`}
            aria-pressed={plainMode}
            onClick={() => setPlainMode((v) => !v)}
          >
            {plainMode ? locale.standardLabel : locale.plainToggle}
          </button>
          <button
            type="button"
            className={`pcc-btn${lowBandwidth ? ' pcc-btn--primary' : ''}`}
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((v) => !v)}
          >
            {lowBandwidth ? locale.standardView : locale.lowBandwidth}
          </button>
        </div>
      </header>

      {isOffline && (
        <div className="pcc-banner pcc-banner--warn" role="status">
          <strong>Offline / Low-Bandwidth Snapshot:</strong> {locale.offlineBanner}
        </div>
      )}

      <div className="pcc-banner pcc-banner--privacy" role="note">
        <strong>Child Privacy Guarantee:</strong> {locale.privacyBanner}
      </div>

      <div className="pcc-banner pcc-banner--info" role="note">
        <strong>Official vs. Community Separation:</strong> {locale.sourceSeparationBanner}
        {fallbackStatus.usesEnglishServiceFallback && (
          <div className="pcc-muted" style={{ marginTop: '0.25rem' }}>
            Interface labels follow {fallbackStatus.language.toUpperCase()}; official statutory notices remain in English for legal precision.
          </div>
        )}
      </div>

      <div role="tablist" aria-label="Public Childcare Explorer Sections" className="pcc-tablist">
        {TAB_KEYS.map((key, idx) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`${baseId}-tab-${key}`}
            role="tab"
            type="button"
            className="pcc-tab"
            aria-selected={activeTab === key}
            aria-controls={`${baseId}-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            onClick={() => setActiveTab(key)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {locale.tabs[key]}
          </button>
        ))}
      </div>

      {activeTab === 'explorer' && (
        <section
          id={`${baseId}-panel-explorer`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-explorer`}
        >
          <div className="pcc-filters" aria-label="Jurisdiction and facility filters">
            <label className="pcc-field">
              <span>{locale.filters.state}</span>
              <select
                className="pcc-select"
                value={stateFilter}
                onChange={(e) => {
                  setStateFilter(e.target.value);
                  setDistrictFilter('All');
                }}
              >
                {statesList.map((st) => (
                  <option key={st} value={st}>
                    {st === 'All' ? locale.filters.all : st}
                  </option>
                ))}
              </select>
            </label>

            <label className="pcc-field">
              <span>{locale.filters.district}</span>
              <select
                className="pcc-select"
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
              >
                {districtsList.map((dist) => (
                  <option key={dist} value={dist}>
                    {dist === 'All' ? locale.filters.all : dist}
                  </option>
                ))}
              </select>
            </label>

            <label className="pcc-field">
              <span>{locale.filters.authorityLevel}</span>
              <select
                className="pcc-select"
                value={authorityLevelFilter}
                onChange={(e) => setAuthorityLevelFilter(e.target.value)}
              >
                <option value="All">{locale.filters.all}</option>
                {AUTHORITY_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>

            <label className="pcc-field">
              <span>{locale.filters.facilityType}</span>
              <select
                className="pcc-select"
                value={facilityTypeFilter}
                onChange={(e) => setFacilityTypeFilter(e.target.value)}
              >
                <option value="All">{locale.filters.all}</option>
                {FACILITY_TYPES.map((ft) => (
                  <option key={ft} value={ft}>
                    {FACILITY_TYPE_LABELS[ft]}
                  </option>
                ))}
              </select>
            </label>

            <label className="pcc-field">
              <span>{locale.filters.ageGroup}</span>
              <select
                className="pcc-select"
                value={ageGroupFilter}
                onChange={(e) => setAgeGroupFilter(e.target.value)}
              >
                {AGE_GROUP_FILTERS.map((ag) => (
                  <option key={ag} value={ag}>
                    {AGE_GROUP_LABELS[ag]}
                  </option>
                ))}
              </select>
            </label>

            <label className="pcc-field">
              <span>{locale.filters.accessibility}</span>
              <select
                className="pcc-select"
                value={accessibilityFilter}
                onChange={(e) => setAccessibilityFilter(e.target.value)}
              >
                <option value="All">{locale.filters.all}</option>
                {ACCESSIBILITY_FEATURES.map((feat) => (
                  <option key={feat} value={feat}>
                    {ACCESSIBILITY_LABELS[feat]}
                  </option>
                ))}
              </select>
            </label>

            <label className="pcc-field">
              <span>{locale.filters.freshness}</span>
              <select
                className="pcc-select"
                value={freshnessFilter}
                onChange={(e) => setFreshnessFilter(e.target.value)}
              >
                <option value="All">{locale.filters.all}</option>
                <option value="current">Current (&le; 90d)</option>
                <option value="stale">Stale (&gt; 90d)</option>
                <option value="conflicting">Conflicting</option>
                <option value="missing">Missing / Unpublished</option>
                <option value="broken_link">Broken link</option>
              </select>
            </label>

            <label className="pcc-field">
              <span>{locale.filters.search}</span>
              <input
                type="search"
                className="pcc-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. Palna, Chennai, BOCW, ramp"
              />
            </label>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.6rem',
              marginBottom: '0.9rem',
            }}
          >
            <div aria-live="polite" style={{ fontSize: '0.9rem', fontWeight: 600 }}>
              Showing {snapshot.facilities.length} of {snapshot.allFacilitiesCount} publicly supported childcare facilities (comparing {comparedFacilities.length}/3)
            </div>
            <div className="pcc-controls">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={includeArchived}
                  onChange={(e) => setIncludeArchived(e.target.checked)}
                />
                Show archived/superseded records
              </label>
              <button type="button" className="pcc-btn" onClick={resetFilters}>
                {locale.filters.reset}
              </button>
            </div>
          </div>

          {snapshot.facilities.length === 0 ? (
            <div className="pcc-banner pcc-banner--warn" role="status">
              No childcare facilities match the selected jurisdiction or accessibility filters.{' '}
              <button type="button" className="pcc-btn" onClick={resetFilters}>
                {locale.filters.reset}
              </button>
            </div>
          ) : (
            <div className="pcc-grid">
              {snapshot.facilities.map((facility) => {
                const isCompared = comparedIds.includes(facility.id);
                const safeSrc = safeHttpUrl(facility.source?.sourceUrl || '');
                const freshText =
                  locale.freshnessBadges[facility.effectiveStatus] ||
                  facility.sourceStatus?.label ||
                  'Verified';
                const latest = facility.latestInspection;

                return (
                  <article
                    key={facility.id}
                    className="pcc-card pcc-card--official"
                    data-origin="official_record"
                    aria-label={facility.facilityName}
                  >
                    <div className="pcc-badge-row">
                      <span className="pcc-badge pcc-badge--neutral">Official Record</span>
                      <span className={badgeClass(facility.effectiveStatus)}>{freshText}{' '}
                  {facility.effectiveStatus === 'unavailable' && (
                    <span className="pcc-badge pcc-badge--danger">Unavailable</span>
                  )}
                </span>
                      <span className="pcc-badge pcc-badge--neutral">
                        {FACILITY_TYPE_LABELS[facility.facilityType]}
                      </span>
                      {facility.effectiveStatus === 'unavailable' && (
                        <span className="pcc-badge pcc-badge--danger">
                          Unavailable Record
                        </span>
                      )}
                    </div>

                    <h2 style={{ margin: '0.2rem 0 0', fontSize: '1.08rem' }}>
                      {facility.facilityName}
                    </h2>
                    <div className="pcc-muted">
                      <strong>Jurisdiction:</strong> {facility.jurisdictionLabel} ·{' '}
                      <strong>Year:</strong> {facility.schemeYear} ·{' '}
                      <strong>Code:</strong> {facility.operatingAuthority.facilityCode}
                    </div>

                    {(facility.effectiveStatus === 'stale' ||
                      facility.effectiveStatus === 'conflicting' ||
                      facility.effectiveStatus === 'missing' ||
                      facility.hasDuplicateFlag) && (
                      <div className="pcc-banner pcc-banner--warn" role="alert" style={{ margin: '0.25rem 0' }}>
                        {facility.effectiveStatus === 'conflicting' &&
                          'Conflicting official capacity figures detected across departmental notices — verify with the listed supervisory office.'}
                        {facility.effectiveStatus === 'missing' &&
                          'Digital inspection or capacity record is currently unpublished; absence online is not proof of closure or non-compliance.'}
                        {facility.effectiveStatus === 'stale' &&
                          `Source verification is stale (${facility.sourceStatus.ageDays}d old). Confirm current timings and vacancies directly.`}
                        {facility.hasDuplicateFlag &&
                          ` Duplicate facility entries detected (${facility.duplicateIds.join(', ')}) — inspect side-by-side.`}
                      </div>
                    )}

                    <ul className="pcc-meta-list">
                      <li>
                        <strong>Age range:</strong> {facility.ageRange.label}
                      </li>
                      <li>
                        <strong>Capacity:</strong>{' '}
                        {facility.capacity.sanctionedCapacity !== null
                          ? `${facility.capacity.sanctionedCapacity} sanctioned seats`
                          : 'Sanctioned seats unpublished'}{' '}
                        — {facility.capacity.occupancyBand} ({facility.capacity.staffingNormSummary})
                      </li>
                      <li>
                        <strong>Operating authority:</strong> {facility.operatingAuthority.operatorName} ·{' '}
                        {facility.operatingAuthority.administeringScheme} ({facility.operatingAuthority.supervisoryOfficer})
                      </li>
                      <li>
                        <strong>Accessibility:</strong> {facility.accessibility.summary}
                      </li>
                      <li>
                        <strong>Service scope:</strong> {facility.serviceScope.operatingHours} ·{' '}
                        {facility.serviceScope.coreServices.join('; ')}
                      </li>
                      <li>
                        <strong>Scope boundary:</strong> {facility.serviceScope.nonScopeBoundary}
                      </li>
                      <li>
                        <strong>Verified dates:</strong> Published {facility.source.publishedAt} · Verified{' '}
                        {facility.source.verifiedAt.slice(0, 10)} · Effective from {facility.effectiveFrom}
                      {facility.source?.publishedAt && (
                        <div style={{ marginTop: '0.2rem', fontSize: '0.85rem' }}>
                          <strong>Source Date:</strong> {facility.source.publishedAt}
                        </div>
                      )}
                      {facility.authority?.complaintOfficeTitle && (
                        <div style={{ marginTop: '0.2rem', fontSize: '0.85rem' }}>
                          <strong>Competent Authority:</strong> {facility.authority.complaintOfficeTitle}
                        </div>
                      )}
                      </li>
                      <li>
                        <strong>Latest official inspection:</strong>{' '}
                        {latest
                          ? `${INSPECTION_OUTCOME_LABELS[latest.summaryOutcome]} (${latest.inspectionDate || 'Date unpublished'})`
                          : 'Not published'}
                      </li>
                      <li>
                        <strong>Moderated community notes:</strong> {facility.moderatedFeedback.length} user-submitted
                      </li>
                    </ul>

                    <div className="pcc-controls" style={{ marginTop: 'auto', paddingTop: '0.4rem' }}>
                      <button
                        type="button"
                        className={`pcc-btn${isCompared ? ' pcc-btn--primary' : ''}`}
                        aria-pressed={isCompared}
                        onClick={() => handleToggleCompare(facility.id)}
                      >
                        {isCompared ? 'Selected for Compare' : 'Compare Facility'}
                      </button>
                      <button
                        type="button"
                        className="pcc-btn"
                        onClick={() => {
                          setSelectedFacilityId(facility.id);
                          setActiveTab('inspections');
                        }}
                      >
                        Inspections &amp; Feedback
                      </button>
                      <button
                        type="button"
                        className="pcc-btn"
                        onClick={() => {
                          setSelectedFacilityId(facility.id);
                          setActiveTab('pathways');
                        }}
                      >
                        Complaint Pathway
                      </button>
                      {safeSrc && (
                        <a
                          href={safeSrc}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="pcc-btn"
                        >
                          Official Authority Source
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {comparedFacilities.length > 0 && (
            <div className="pcc-compare-wrap" aria-label="Side-by-side childcare facility comparison">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.6rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
                  Side-by-Side Facility Comparison ({comparedFacilities.length}/3)
                </h2>
                <button type="button" className="pcc-btn" onClick={() => setComparedIds([])}>
                  Clear Comparison
                </button>
              </div>
              <table className="pcc-compare-table">
                <thead>
                  <tr>
                    <th scope="col">Comparison Dimension</th>
                    {comparedFacilities.map((fac) => (
                      <th key={fac.id} scope="col">
                        {fac.facilityName}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Jurisdiction &amp; Year</th>
                    {comparedFacilities.map((fac) => (
                      <td key={fac.id}>
                        {fac.jurisdictionLabel} ({fac.schemeYear})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Age Range</th>
                    {comparedFacilities.map((fac) => (
                      <td key={fac.id}>{fac.ageRange.label}</td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Sanctioned Capacity &amp; Staffing</th>
                    {comparedFacilities.map((fac) => (
                      <td key={fac.id}>
                        {fac.capacity.sanctionedCapacity !== null
                          ? `${fac.capacity.sanctionedCapacity} seats`
                          : 'Unpublished'}{' '}
                        · {fac.capacity.staffingNormSummary}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Operating Authority</th>
                    {comparedFacilities.map((fac) => (
                      <td key={fac.id}>
                        {fac.operatingAuthority.operatorName} ({fac.operatingAuthority.supervisoryOfficer})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Accessibility Flags</th>
                    {comparedFacilities.map((fac) => (
                      <td key={fac.id}>
                        Ramp: {formatBoolFeature(fac.accessibility.stepFreeEntrance)} · Toilet:{' '}
                        {formatBoolFeature(fac.accessibility.accessibleToilet)} · Water:{' '}
                        {formatBoolFeature(fac.accessibility.safeDrinkingWater)} · Lactation:{' '}
                        {formatBoolFeature(fac.accessibility.lactationPrivateCorner)} · Inclusion:{' '}
                        {formatBoolFeature(fac.accessibility.disabilityInclusionReady)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Service Scope &amp; Hours</th>
                    {comparedFacilities.map((fac) => (
                      <td key={fac.id}>
                        {fac.serviceScope.operatingHours} — {fac.serviceScope.coreServices.join(', ')}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Latest Official Inspection</th>
                    {comparedFacilities.map((fac) => {
                      const ins = fac.latestInspection;
                      const url = safeHttpUrl(ins?.source?.sourceUrl || '');
                      return (
                        <td key={fac.id}>
                          {ins ? (
                            <>
                              <div>
                                <strong>{INSPECTION_OUTCOME_LABELS[ins.summaryOutcome]}</strong> (
                                {ins.inspectionDate || 'Unpublished date'})
                              </div>
                              <div>{ins.complianceStatus}</div>
                              {url && (
                                <a href={url} target="_blank" rel="noopener noreferrer">
                                  Original authority source
                                </a>
                              )}
                            </>
                          ) : (
                            'Unpublished'
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <th scope="row">Source Freshness &amp; Verified Date</th>
                    {comparedFacilities.map((fac) => (
                      <td key={fac.id}>
                        {locale.freshnessBadges[fac.effectiveStatus] || fac.sourceStatus.label} (Verified{' '}
                        {fac.source.verifiedAt.slice(0, 10)})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Responsible Complaint Office</th>
                    {comparedFacilities.map((fac) => (
                      <td key={fac.id}>
                        {fac.authority?.complaintOfficeTitle || fac.operatingAuthority.supervisoryOfficer}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'inspections' && (
        <section
          id={`${baseId}-panel-inspections`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-inspections`}
        >
          <div className="pcc-filters">
            <label className="pcc-field">
              <span>Inspecting records for facility</span>
              <select
                className="pcc-select"
                value={selectedFacility?.id || ''}
                onChange={(e) => setSelectedFacilityId(e.target.value)}
              >
                {CHILDCARE_FACILITIES.map((fac) => (
                  <option key={fac.id} value={fac.id}>
                    {fac.facilityName}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pcc-section-split">
            <div>
              <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
                Official Inspection Summaries &amp; Compliance Notices
              </h2>
              <p className="pcc-muted">
                Every official record links directly to its originating .gov.in / .nic.in authority disclosure and shows publication and verification dates.
              </p>

              {filteredInspections.map((ins) => {
                const srcUrl = safeHttpUrl(ins.source?.sourceUrl || '');
                return (
                  <article
                    key={ins.id}
                    className="pcc-card pcc-card--official"
                    data-origin="official_record"
                    style={{ marginBottom: '0.85rem' }}
                  >
                    <div className="pcc-badge-row">
                      <span className="pcc-badge pcc-badge--neutral">Official Authority Finding</span>
                      <span className={badgeClass(ins.summaryOutcome)}>
                        {INSPECTION_OUTCOME_LABELS[ins.summaryOutcome]}
                      </span>
                      <span className={badgeClass(ins.effectiveStatus)}>
                        {locale.freshnessBadges[ins.effectiveStatus] || ins.sourceStatus.label}
                      </span>
                      {ins.effectiveStatus === 'unavailable' && (
                        <span className="pcc-badge pcc-badge--danger">
                          Unavailable Record
                        </span>
                      )}
                      {ins.isChangedNotice && (
                        <span className="pcc-badge pcc-badge--warn">Supersedes Prior Notice</span>
                      )}
                      {ins.archived && (
                        <span className="pcc-badge pcc-badge--neutral">
                          Archived ({ins.archivedBecause})
                        </span>
                      )}
                    </div>

                    <h3 style={{ margin: '0.2rem 0 0', fontSize: '1rem' }}>
                      {ins.source?.sourceTitle}
                    </h3>
                    <div className="pcc-muted">
                      <strong>Issuing Authority:</strong> {ins.source?.issuingAuthority} ·{' '}
                      <strong>Competent Authority:</strong> {ins.source?.issuingAuthority} ·{' '}
                      <strong>Inspection Date:</strong> {ins.inspectionDate || 'Unpublished'} ·{' '}
                      <strong>Published:</strong> {ins.source?.publishedAt} ·{' '}
                      <strong>Verified:</strong> {ins.source?.verifiedAt?.slice(0, 10)} ·{' '}
                      <strong>Source Date:</strong> {ins.source?.publishedAt} ·{' '}
                      <strong>Complaint Route:</strong> {ins.source?.issuingAuthority ? (
                        <a href={safeHttpUrl(ins.source?.complaintPortalUrl || 'https://ncpcr.gov.in/')} target="_blank" rel="noopener noreferrer">
                          {ins.source?.complaintOfficeTitle || 'District Officer / CDPO'}
                        </a>
                      ) : (
                        'Contact local authority for complaint route'
                      )}
                    </div>

                    {(!ins.legallyPublished || ins.effectiveStatus === 'broken_link' || ins.conflictFlag) && (
                      <div className="pcc-banner pcc-banner--warn" role="alert">
                        {!ins.legallyPublished &&
                          'Not legally published online: absence of an online inspection summary does not imply non-compliance. Contact the District Officer directly.'}
                        {ins.effectiveStatus === 'unavailable' &&
                          'Inspection record is currently unavailable online. This does not indicate compliance or non-compliance. Contact the District Officer for physical records.'}
                        {ins.effectiveStatus === 'broken_link' &&
                          'Direct inspection PDF link was reported broken during verification. Use the authority portal or office contact.'}
                        {ins.conflictFlag &&
                          'Conflicting figures across departmental summaries; both records remain visible without guessing a winner.'}
                      </div>
                    )}

                    <p style={{ margin: 0 }}>{ins.summaryText}</p>
                    <ul className="pcc-meta-list">
                      {ins.keyFindings.map((finding) => (
                        <li key={finding}>{finding}</li>
                      ))}
                    </ul>
                    {ins.correctiveDeadline && (
                      <div className="pcc-muted">
                        <strong>Corrective action deadline:</strong> {ins.correctiveDeadline}
                      </div>
                    )}
                    {srcUrl && (
                      <div>
                        <a href={srcUrl} target="_blank" rel="noopener noreferrer" className="pcc-btn">
                          View Original Authority Source ({ins.source?.issuingAuthority})
                        </a>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            <div>
              <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
                Community Feedback (User-Submitted &amp; Moderated)
              </h2>
              <div className="pcc-banner pcc-banner--warn" role="note">
                <strong>Not an official inspection finding:</strong> Entries below are submitted by caregivers/community members, verified to contain zero child-level data, and published only after human moderation.
              </div>

              {(selectedFacility?.moderatedFeedback?.length
                ? selectedFacility.moderatedFeedback
                : snapshot.moderatedCommunityFeedback
              ).map((fb) => (
                <article
                  key={fb.id}
                  className="pcc-card pcc-card--community"
                  data-origin="user_submitted"
                  style={{ marginBottom: '0.85rem' }}
                >
                  <div className="pcc-badge-row">
                    <span className="pcc-badge pcc-badge--community">
                      User-Submitted · Moderated ({fb.moderationStatus})
                    </span>
                    <span className="pcc-badge pcc-badge--neutral">
                      {SUBMISSION_CATEGORY_LABELS[fb.category] || fb.category}
                    </span>
                  </div>
                  <p style={{ margin: 0 }}>{fb.details}</p>
                  <div className="pcc-muted">
                    <strong>Observed:</strong> {fb.observedDate || 'N/A'} ·{' '}
                    <strong>Moderated at:</strong> {fb.moderatedAt?.slice(0, 10) || 'Verified'} ·{' '}
                    <strong>Jurisdiction:</strong> {fb.jurisdictionLabel}
                  </div>
                  {fb.moderationNote && (
                    <div className="pcc-muted">
                      <strong>Moderator note:</strong> {fb.moderationNote}
                    </div>
                  )}
                </article>
              ))}

              {publicSummary && (
                <div className="pcc-card" style={{ marginTop: '0.75rem' }}>
                  <h3 style={{ margin: 0, fontSize: '0.95rem' }}>
                    Aggregate Community Queue Counts (Small-cell &lt; 5 suppressed)
                  </h3>
                  <div className="pcc-muted">
                    Total queued/reviewed submissions: {publicSummary.totalSubmissions ?? 0} · Correction flags:{' '}
                    {publicSummary.byKind?.correction_flag?.display ?? '0'} · Community feedback:{' '}
                    {publicSummary.byKind?.community_feedback?.display ?? '0'}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'pathways' && (
        <section
          id={`${baseId}-panel-pathways`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-pathways`}
        >
          <div className="pcc-banner pcc-banner--info" role="note">
            <strong>Service Scope Boundary:</strong> {SERVICE_SCOPE_BOUNDARY_NOTICE}
          </div>
          <div className="pcc-banner pcc-banner--warn" role="note">
            {NON_GUARANTEE_NOTICE}
          </div>

          {selectedFacility?.authority && (
            <article className="pcc-card pcc-card--official" style={{ marginBottom: '1rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
                Responsible Authority &amp; Complaint Pathway — {selectedFacility.facilityName}
              </h2>
              <p style={{ margin: 0 }}>
                <strong>Primary Supervisory Office:</strong> {selectedFacility.authority.complaintOfficeTitle}
              </p>
              <p style={{ margin: 0 }}>
                <strong>Helpline / Grievance Desk:</strong> {selectedFacility.authority.helplineNumber}
              </p>
              <ol className="pcc-meta-list">
                {selectedFacility.authority.escalationSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <div className="pcc-controls">
                {safeHttpUrl(selectedFacility.authority.complaintPortalUrl) && (
                  <a
                    href={safeHttpUrl(selectedFacility.authority.complaintPortalUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pcc-btn pcc-btn--primary"
                  >
                    Open Responsible Authority Portal
                  </a>
                )}
                <a
                  href="https://ncpcr.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pcc-btn"
                >
                  NCPCR Child Rights Portal
                </a>
                <a
                  href="https://pgportal.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pcc-btn"
                >
                  CPGRAMS Public Grievance
                </a>
              </div>
            </article>
          )}

          <div className="pcc-section-split">
            <div className="pcc-card">
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
                Caregiver Visit &amp; Accessibility Checklist
              </h2>
              <p className="pcc-muted">
                Verify facility quality and safety without recording children&apos;s names, photos, or attendance sheets.
              </p>
              {CAREGIVER_CHECKLIST_ITEMS.map((item) => {
                const checked = progress.completedChecklistIds.includes(item.id);
                return (
                  <label key={item.id} className="pcc-checklist-item">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleChecklistToggle(item.id)}
                    />
                    <span>
                      <strong>{item.label}</strong>
                      <div className="pcc-muted">{item.detail}</div>
                    </span>
                  </label>
                );
              })}

              <label className="pcc-field" style={{ marginTop: '0.5rem' }}>
                <span>Private facility-level visit notes (zero child names/PII)</span>
                <textarea
                  className="pcc-textarea"
                  value={progress.notes}
                  onChange={(e) => handleNotesChange(e.target.value)}
                  placeholder="Example: Ground-floor ramp checked; ask CDPO about accessible toilet timeline."
                />
              </label>
              {draftFeedback && (
                <p role="status" className="pcc-muted" style={{ fontWeight: 600 }}>
                  {draftFeedback}
                </p>
              )}
            </div>

            <div className="pcc-card">
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
                Printable Concern Summary Packet &amp; Terminology
              </h2>
              <pre className="pcc-pre">{concernPacketText}</pre>
              <div className="pcc-controls">
                <button
                  type="button"
                  className="pcc-btn pcc-btn--primary"
                  onClick={handlePrintConcernPacket}
                >
                  Print Concern Packet
                </button>
                <button
                  type="button"
                  className="pcc-btn"
                  onClick={() =>
                    downloadTextFile(
                      `childcare-concern-${selectedFacility?.id || 'packet'}.txt`,
                      concernPacketText,
                      'text/plain;charset=utf-8'
                    )
                  }
                >
                  Download Concern Summary (.txt)
                </button>
              </div>

              <h3 style={{ margin: '0.75rem 0 0.25rem', fontSize: '0.98rem' }}>
                Childcare &amp; Oversight Glossary
              </h3>
              <ul className="pcc-meta-list">
                {CHILDCARE_TERMINOLOGY.map((item) => (
                  <li key={item.term}>
                    <strong>{item.term}:</strong> {item.plain}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'feedback' && (
        <section
          id={`${baseId}-panel-feedback`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-feedback`}
        >
          <div className="pcc-banner pcc-banner--privacy" role="note">
            <strong>Mandatory Child-Privacy &amp; Moderation Rule:</strong> {CHILD_PRIVACY_POLICY_NOTICE} {OFFICIAL_VS_COMMUNITY_NOTICE}
          </div>

          <div className="pcc-section-split">
            <form className="pcc-card" onSubmit={handleSubmitReportOrFeedback}>
              <h2 style={{ margin: 0, fontSize: '1.08rem' }}>
                Submit Facility Correction or Community Feedback
              </h2>
              <p className="pcc-muted" style={{ margin: 0 }}>
                All submissions enter a human-moderated review queue as <strong>User-Submitted</strong> and never alter official records automatically.
              </p>

              <label className="pcc-field">
                <span>Submission Type</span>
                <select
                  className="pcc-select"
                  value={submissionKind}
                  onChange={(e) => setSubmissionKind(e.target.value)}
                >
                  {SUBMISSION_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {SUBMISSION_KIND_LABELS[kind]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="pcc-field">
                <span>Target Childcare Facility</span>
                <select
                  className="pcc-select"
                  value={selectedFacility?.id || ''}
                  onChange={(e) => setSelectedFacilityId(e.target.value)}
                >
                  {CHILDCARE_FACILITIES.map((fac) => (
                    <option key={fac.id} value={fac.id}>
                      {fac.facilityName} ({fac.jurisdiction?.states?.[0]})
                    </option>
                  ))}
                </select>
              </label>

              <label className="pcc-field">
                <span>Category</span>
                <select
                  className="pcc-select"
                  value={reportCategory}
                  onChange={(e) => setReportCategory(e.target.value)}
                >
                  {SUBMISSION_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {SUBMISSION_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="pcc-field">
                <span>Observation Date</span>
                <input
                  type="date"
                  className="pcc-input"
                  value={observedDate}
                  onChange={(e) => setObservedDate(e.target.value)}
                />
              </label>

              <label className="pcc-field">
                <span>Supporting Official .gov.in / .nic.in Source URL (optional)</span>
                <input
                  type="url"
                  className="pcc-input"
                  value={officialSourceUrl}
                  onChange={(e) => setOfficialSourceUrl(e.target.value)}
                  placeholder="https://wcd.nic.in/..."
                />
              </label>

              <label className="pcc-field">
                <span>Facility-Level Details (min 10 chars; no child names, photos, or attendance)</span>
                <textarea
                  className="pcc-textarea"
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Describe capacity signage, ramp/washroom access, operating hours, or outdated inspection link without child or personal details."
                />
              </label>

              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', fontSize: '0.86rem' }}>
                <input
                  type="checkbox"
                  checked={reportConsent}
                  onChange={(e) => setReportConsent(e.target.checked)}
                />
                <span>
                  I confirm this submission contains zero children&apos;s names, photos/videos, individual attendance logs, or personal identity numbers, and understand it will be labelled user-submitted and reviewed by a moderator.
                </span>
              </label>

              {submissionError && (
                <div className="pcc-banner pcc-banner--danger" role="alert">
                  {submissionError}
                </div>
              )}
              {submissionMessage && (
                <div className="pcc-banner pcc-banner--privacy" role="status">
                  {submissionMessage}
                </div>
              )}

              <div className="pcc-controls">
                <button type="submit" className="pcc-btn pcc-btn--primary" disabled={submitting}>
                  {submitting ? 'Submitting…' : 'Submit to Moderation Queue'}
                </button>
              </div>
            </form>

            <div className="pcc-card">
              <h2 style={{ margin: 0, fontSize: '1.08rem' }}>
                Device-Local Storage Consent, Draft Export &amp; Audit Trail
              </h2>
              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', fontSize: '0.86rem' }}>
                <input
                  type="checkbox"
                  checked={progress.consentGranted}
                  onChange={(e) => {
                    const next = { ...progress, consentGranted: e.target.checked };
                    persistIfConsented(next);
                  }}
                />
                <span>
                  Allow storing checklist &amp; facility notes in browser storage (`chs_public_childcare_explorer_v1`). Default is memory-only.
                </span>
              </label>

              <label className="pcc-field">
                <span>Workflow Progress Status</span>
                <select
                  className="pcc-select"
                  value={progress.status}
                  onChange={(e) => persistIfConsented({ ...progress, status: e.target.value })}
                >
                  {PROGRESS_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <div className="pcc-controls">
                <button type="button" className="pcc-btn" onClick={handleExportDraft}>
                  Export Sanitized Draft JSON
                </button>
                <button
                  type="button"
                  className="pcc-btn pcc-btn--danger"
                  onClick={() => {
                    deleteChildcareExplorerProgress();
                    setProgress(createInitialChildcareProgress(selectedFacility));
                    setDraftFeedback('Local childcare explorer draft deleted.');
                  }}
                >
                  Delete Local Draft
                </button>
              </div>

              <label className="pcc-field">
                <span>Import Sanitized Draft JSON</span>
                <textarea
                  className="pcc-textarea"
                  value={draftImportText}
                  onChange={(e) => setDraftImportText(e.target.value)}
                  placeholder="Paste exported JSON draft here..."
                />
              </label>
              <div>
                <button type="button" className="pcc-btn" onClick={handleImportDraft}>
                  Import Draft JSON
                </button>
              </div>

              {draftFeedback && (
                <p role="status" className="pcc-muted" style={{ fontWeight: 600 }}>
                  {draftFeedback}
                </p>
              )}

              <h3 style={{ margin: '0.6rem 0 0.25rem', fontSize: '0.98rem' }}>
                Session Moderation Audit Log
              </h3>
              {auditLedger.length === 0 ? (
                <p className="pcc-muted">
                  No submissions recorded in this session yet. Moderators review queued items in the Admin Console without altering official authority files.
                </p>
              ) : (
                <ul className="pcc-meta-list">
                  {auditLedger.map((entry) => (
                    <li key={entry.id}>
                      <strong>{entry.recordId}</strong> · {entry.nextStatus} · {entry.reason} (
                      {entry.jurisdictionLabel})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
