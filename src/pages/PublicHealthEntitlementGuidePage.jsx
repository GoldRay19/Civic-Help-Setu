import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  HeartPulse,
  Loader2,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldAlert,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import { useAccessibility } from '../context/AccessibilityContext';
import { LanguageContext } from '../context/LanguageContext';
import { useNetwork } from '../context/NetworkContext';
import { INDIAN_STATES_AND_UTS } from '../data/jurisdictions';
import {
  CERTIFICATION_VS_INSURANCE_MATRIX,
  DISABILITY_CERTIFICATION_LEVELS,
  DISABILITY_GROUPS,
  ENTITLEMENT_PREPARATION_CHECKLIST,
  GRIEVANCE_ROUTES,
  HOUSEHOLD_COVERAGE_CONTEXTS,
  NON_AUTOMATIC_ELIGIBILITY_NOTICE,
  NON_GUARANTEE_DISCLAIMER,
  PUBLIC_HEALTH_SCHEMES,
  PUBLIC_HEALTH_SCHEME_RULES,
  STATE_IMPLEMENTATION_RECORDS,
} from '../data/publicHealthEntitlementData';
import {
  PRIVATE_STORAGE_PRIVACY_NOTE,
  buildSafeAnalyticsEvent,
  buildSafeShareUrl,
  evaluatePublicHealthPathways,
  filterSchemeRules,
  filterStateImplementations,
  getEffectiveRuleState,
  getLocalizedEntry,
  getStateImplementationGuidance,
  hasSensitivePersonalData,
} from '../services/publicHealthEntitlementService';
import {
  PREPARATION_STAGES,
  deletePublicHealthEntitlementNotes,
  exportPublicHealthEntitlementNotes,
  readPublicHealthEntitlementNotes,
  savePublicHealthEntitlementNotes,
} from '../services/publicHealthEntitlementStorage';
import { copyLinkToClipboard } from '../services/directoryShareLinkService';
import { safeHttpUrl } from '../utils/safeContent';
import { FALLBACK_NOTE, isServiceContentTranslated } from '../utils/translationCoverage';
import './PublicHealthEntitlementGuidePage.css';

const SCHEME_FILTER_LABELS = {
  all: 'All schemes & topics',
  'certification-vs-insurance': 'Certification vs. Insurance',
  'ab-pmjay': 'Ayushman Bharat PM-JAY',
  niramaya: 'Niramaya (National Trust)',
  adip: 'ADIP Assistive Devices',
  'nhm-free-care': 'NHM Public Care & RBSK',
  'esic-cghs': 'ESIC & CGHS',
};

const RULE_CATEGORY_LABELS = {
  all: 'All rule dimensions',
  certification_vs_insurance: 'Certification vs. Insurance',
  eligibility: 'Eligibility rules',
  benefits: 'Benefit scope & exclusions',
  enrolment: 'Enrolment & validity',
  exclusions: 'Exclusions & limits',
  portability: 'Portability across states',
};

const STATUS_LABELS = {
  all: 'All statuses',
  active: 'Active',
  awaiting_verification: 'Unverified / Awaiting verification',
  awaiting_reverification: 'Needs re-verification (stale)',
  paused: 'Paused',
  unavailable: 'Unavailable',
  expired: 'Expired',
};

const STAGE_LABELS = {
  not_started: 'Not started',
  checking_certification: 'Checking UDID / Disability Certificate status',
  checking_scheme_eligibility: 'Checking scheme eligibility on official portals',
  preparing_documents: 'Preparing documents & checking hospital empanelment',
  grievance_prepared: 'Preparing grievance or appeal reference log',
};

const FONT_SCALE_LABELS = {
  normal: 'Normal',
  large: 'Large',
  xlarge: 'Extra Large',
};

export default function PublicHealthEntitlementGuidePage({
  loadingOverride = false,
  offlineOverride,
  serviceUnavailableOverride = false,
  loadEntitlementSnapshot,
  referenceDate,
} = {}) {
  const [searchParams] = useSearchParams();
  const langCtx = useContext(LanguageContext);
  const language = langCtx?.language || 'en';
  const isPlainLanguage = Boolean(langCtx?.isPlainLanguage);
  const togglePlainLanguage = langCtx?.togglePlainLanguage;
  const t = useCallback(
    (key, fallback) => (langCtx?.t ? langCtx.t(key, fallback) : fallback),
    [langCtx]
  );

  const a11y = useAccessibility();
  const network = useNetwork() || { isOnline: true };
  const isOnline =
    typeof offlineOverride === 'boolean' ? !offlineOverride : network.isOnline !== false;

  const [rulesData, setRulesData] = useState(PUBLIC_HEALTH_SCHEME_RULES);
  const [stateData, setStateData] = useState(STATE_IMPLEMENTATION_RECORDS);
  const [asyncLoading, setAsyncLoading] = useState(Boolean(loadEntitlementSnapshot));
  const [snapshotUnavailable, setSnapshotUnavailable] = useState(false);
  const [dismissedUnavailable, setDismissedUnavailable] = useState(false);

  const isLoading = Boolean(loadingOverride) || asyncLoading;
  const serviceUnavailable =
    (Boolean(serviceUnavailableOverride) && !dismissedUnavailable) || snapshotUnavailable;

  const syncSnapshot = useCallback(async () => {
    if (!loadEntitlementSnapshot) {
      setDismissedUnavailable(true);
      setSnapshotUnavailable(false);
      setAsyncLoading(false);
      return;
    }
    setAsyncLoading(true);
    setSnapshotUnavailable(false);
    try {
      const payload = await loadEntitlementSnapshot();
      if (!payload || !Array.isArray(payload.rules)) {
        throw new Error('Snapshot missing rules');
      }
      setRulesData(payload.rules);
      if (Array.isArray(payload.stateRecords)) {
        setStateData(payload.stateRecords);
      }
    } catch {
      setRulesData(PUBLIC_HEALTH_SCHEME_RULES);
      setStateData(STATE_IMPLEMENTATION_RECORDS);
      setSnapshotUnavailable(true);
    } finally {
      setAsyncLoading(false);
    }
  }, [loadEntitlementSnapshot]);

  useEffect(() => {
    if (!loadEntitlementSnapshot) return undefined;
    let active = true;
    async function loadInitial() {
      try {
        const payload = await loadEntitlementSnapshot();
        if (!active) return;
        if (!payload || !Array.isArray(payload.rules)) {
          throw new Error('Snapshot missing rules');
        }
        setRulesData(payload.rules);
        if (Array.isArray(payload.stateRecords)) {
          setStateData(payload.stateRecords);
        }
        setSnapshotUnavailable(false);
      } catch {
        if (!active) return;
        setRulesData(PUBLIC_HEALTH_SCHEME_RULES);
        setStateData(STATE_IMPLEMENTATION_RECORDS);
        setSnapshotUnavailable(true);
      } finally {
        if (active) setAsyncLoading(false);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, [loadEntitlementSnapshot]);

  // Pathway checker state (coarse categorical choices only; never persisted in URL or analytics)
  const [certificationStatus, setCertificationStatus] = useState('unknown');
  const [disabilityGroup, setDisabilityGroup] = useState('');
  const [householdContext, setHouseholdContext] = useState('unknown');
  const [checkerState, setCheckerState] = useState('all');
  const [pathwayError, setPathwayError] = useState('');
  const [pathwayResult, setPathwayResult] = useState(null);

  // Rule & State implementation filters (allowlisted query params only)
  const [schemeFilter, setSchemeFilter] = useState(searchParams.get('scheme') || 'all');
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get('category') || 'all');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');
  const [stateFilter, setStateFilter] = useState(searchParams.get('state') || 'all');
  const [queryFilter, setQueryFilter] = useState(() => {
    const raw = searchParams.get('q') || '';
    return hasSensitivePersonalData(raw) ? '' : raw;
  });
  const [searchError, setSearchError] = useState('');
  const [shareFeedback, setShareFeedback] = useState('');

  // Privacy-safe local notes & checklist
  const [notesState, setNotesState] = useState(() => {
    try {
      return readPublicHealthEntitlementNotes();
    } catch {
      return {
        consentGranted: false,
        stage: 'not_started',
        note: '',
        completedChecklist: {},
        updatedAt: '',
      };
    }
  });
  const [noteError, setNoteError] = useState('');
  const [noteAnnouncement, setNoteAnnouncement] = useState('');
  const [exportPreview, setExportPreview] = useState('');

  const filteredRules = useMemo(
    () =>
      filterSchemeRules({
        rules: rulesData,
        schemeId: schemeFilter,
        category: categoryFilter,
        status: statusFilter,
        state: stateFilter,
        query: queryFilter,
        referenceDate,
      }),
    [rulesData, schemeFilter, categoryFilter, statusFilter, stateFilter, queryFilter, referenceDate]
  );

  const filteredStates = useMemo(
    () =>
      filterStateImplementations({
        records: stateData,
        state: stateFilter,
        status: statusFilter,
        query: queryFilter,
        referenceDate,
      }),
    [stateData, stateFilter, statusFilter, queryFilter, referenceDate]
  );

  const stateGuidance = useMemo(
    () => getStateImplementationGuidance(stateFilter, stateData, referenceDate),
    [stateFilter, stateData, referenceDate]
  );

  const completedChecklistCount = useMemo(
    () =>
      ENTITLEMENT_PREPARATION_CHECKLIST.filter((item) =>
        Boolean(notesState.completedChecklist?.[item.id])
      ).length,
    [notesState.completedChecklist]
  );

  const handlePathwaySubmit = (event) => {
    event.preventDefault();
    const res = evaluatePublicHealthPathways({
      certificationStatus,
      disabilityGroup,
      householdContext,
      state: checkerState,
      referenceDate,
    });
    if (res.validationError) {
      setPathwayError(res.validationError);
      setPathwayResult(null);
      return;
    }
    setPathwayError('');
    setPathwayResult(res);
    buildSafeAnalyticsEvent('public_health_pathway_checked', {
      state: checkerState,
      locale: language,
      stepCount: res.potentiallyApplicable.length,
    });
  };

  const handleSearchInput = (value) => {
    if (hasSensitivePersonalData(value)) {
      setSearchError(
        'Do not enter Aadhaar, UDID numbers, ABHA IDs, PAN, phone numbers, emails, or bank/IFSC details in search.'
      );
      return;
    }
    setSearchError('');
    setQueryFilter(value);
  };

  const handleResetFilters = () => {
    setSchemeFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
    setStateFilter('all');
    setQueryFilter('');
    setSearchError('');
    setShareFeedback('');
  };

  const handleShareSafeLink = async () => {
    const { path, omitted } = buildSafeShareUrl('/public-health-insurance-guide', {
      scheme: schemeFilter,
      category: categoryFilter,
      state: stateFilter,
      status: statusFilter,
      q: queryFilter,
      note: notesState.note,
      certificationStatus,
      householdContext,
    });
    const fullUrl =
      typeof window !== 'undefined' && window.location?.origin
        ? `${window.location.origin}${path}`
        : path;
    await copyLinkToClipboard(fullUrl);
    setShareFeedback(
      omitted.length > 0
        ? `Copied safe link (${path}). Excluded private/sensitive fields: ${omitted.join(', ')}.`
        : `Copied safe link (${path}).`
    );
  };

  const handleToggleChecklistItem = (itemId) => {
    const nextChecklist = {
      ...(notesState.completedChecklist || {}),
      [itemId]: !notesState.completedChecklist?.[itemId],
    };
    const nextDraft = {
      ...notesState,
      completedChecklist: nextChecklist,
      consentGranted: true,
    };
    try {
      const saved = savePublicHealthEntitlementNotes(nextDraft);
      setNotesState(saved);
      setNoteError('');
      setNoteAnnouncement('Checklist progress saved locally on this device.');
    } catch (err) {
      setNoteError(err.message || 'Unable to save checklist progress.');
    }
  };

  const handleToggleStorageConsent = (checked) => {
    if (!checked) {
      deletePublicHealthEntitlementNotes();
      setNotesState((prev) => ({
        ...prev,
        consentGranted: false,
        note: '',
        completedChecklist: {},
        updatedAt: '',
      }));
      setExportPreview('');
      setNoteError('');
      setNoteAnnouncement('Local browser storage consent withdrawn and saved data deleted.');
      return;
    }
    try {
      const saved = savePublicHealthEntitlementNotes({ ...notesState, consentGranted: true });
      setNotesState(saved);
      setNoteError('');
      setNoteAnnouncement('Local browser storage consent enabled on this device.');
    } catch (err) {
      setNoteError(err.message || 'Unable to update consent.');
    }
  };

  const handleSaveNotes = (event) => {
    event.preventDefault();
    try {
      const saved = savePublicHealthEntitlementNotes({
        ...notesState,
        consentGranted: true,
      });
      setNotesState(saved);
      setNoteError('');
      setNoteAnnouncement('Private preparation notes saved locally on this device.');
    } catch (err) {
      setNoteError(err.message || 'Unable to save local notes.');
    }
  };

  const handleExportNotes = () => {
    const payload = exportPublicHealthEntitlementNotes();
    setExportPreview(payload);
    if (typeof document !== 'undefined' && typeof Blob !== 'undefined') {
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'public-health-entitlement-local-notes.json';
      link.click();
      URL.revokeObjectURL(url);
    }
    setNoteAnnouncement('Exported local public health entitlement notes as JSON.');
  };

  const handleDeleteNotes = () => {
    deletePublicHealthEntitlementNotes();
    setNotesState({
      consentGranted: false,
      stage: 'not_started',
      note: '',
      completedChecklist: {},
      updatedAt: '',
    });
    setExportPreview('');
    setNoteError('');
    setNoteAnnouncement('Deleted all local health entitlement notes and checklist progress.');
  };

  const handleReadAloud = () => {
    if (a11y.isSpeaking) {
      a11y.stopSpeaking();
      return;
    }
    const summaryText =
      'Public Health Insurance and Government Treatment Entitlement Guide for Persons with Disabilities. ' +
      NON_AUTOMATIC_ELIGIBILITY_NOTICE;
    a11y.speakText(summaryText);
  };

  return (
    <main
      className="ph-entitlement-page container"
      aria-label="Accessible Public Health Insurance and Government Treatment Entitlement Guide"
    >
      <nav className="ph-entitlement-skip-links" aria-label="Quick section links">
        <a className="ph-entitlement-skip-link" href="#entitlement-distinction">
          Certification vs. Insurance
        </a>
        <a className="ph-entitlement-skip-link" href="#entitlement-checker">
          Check Coverage Pathways
        </a>
        <a className="ph-entitlement-skip-link" href="#entitlement-schemes">
          Schemes Overview
        </a>
        <a className="ph-entitlement-skip-link" href="#entitlement-rules">
          Rules &amp; State Differences
        </a>
        <a className="ph-entitlement-skip-link" href="#entitlement-grievance">
          Grievance Routes
        </a>
        <a className="ph-entitlement-skip-link" href="#entitlement-notes">
          Local Notes &amp; Checklist
        </a>
      </nav>

      <StandardPageHeader
        eyebrow={t('publicHealthEntitlement.eyebrow', 'Disability & Public Health Access')}
        eyebrowIcon={<HeartPulse size={16} />}
        badgeText={t('publicHealthEntitlement.badge', 'Source-Verified Guide')}
        badgeType="accent"
        title={t(
          'publicHealthEntitlement.title',
          'Public Health Insurance & Government Treatment Entitlement Guide'
        )}
        subtitle={t(
          'publicHealthEntitlement.subtitle',
          'Compare AB-PMJAY, Niramaya, ADIP assistive aids, public-hospital free medicines & diagnostics, ESIC/CGHS, and State implementation rules—without assuming disability certification grants automatic insurance.'
        )}
      >
        <div className="ph-entitlement-a11y-bar" role="group" aria-label="Display and reading controls">
          {togglePlainLanguage && (
            <button
              type="button"
              className={`ph-entitlement-btn ${isPlainLanguage ? 'ph-entitlement-btn--active' : ''}`}
              aria-pressed={isPlainLanguage}
              onClick={togglePlainLanguage}
            >
              <BookOpen size={16} aria-hidden="true" />
              {isPlainLanguage ? 'Plain Language: ON' : 'Plain Language: OFF'}
            </button>
          )}
          <button
            type="button"
            className="ph-entitlement-btn"
            onClick={a11y.cycleFontSize}
          >
            <Type size={16} aria-hidden="true" />
            Text Size: {FONT_SCALE_LABELS[a11y.fontSizeScale] || 'Normal'}
          </button>
          <button
            type="button"
            className={`ph-entitlement-btn ${a11y.isHighContrast ? 'ph-entitlement-btn--active' : ''}`}
            aria-pressed={a11y.isHighContrast}
            onClick={a11y.toggleHighContrast}
          >
            <Eye size={16} aria-hidden="true" />
            {a11y.isHighContrast ? 'High Contrast: ON' : 'High Contrast: OFF'}
          </button>
          <button
            type="button"
            className={`ph-entitlement-btn ${a11y.isSpeaking ? 'ph-entitlement-btn--active' : ''}`}
            aria-pressed={a11y.isSpeaking}
            onClick={handleReadAloud}
          >
            {a11y.isSpeaking ? (
              <VolumeX size={16} aria-hidden="true" />
            ) : (
              <Volume2 size={16} aria-hidden="true" />
            )}
            {a11y.isSpeaking ? 'Stop Reading' : 'Read Summary Aloud'}
          </button>
        </div>
      </StandardPageHeader>

      {isLoading && (
        <div className="ph-entitlement-banner" role="status" aria-live="polite">
          <Loader2 size={20} aria-hidden="true" />
          <span>Loading public health insurance rules and state implementation metadata…</span>
        </div>
      )}

      {!isOnline && (
        <div className="ph-entitlement-banner ph-entitlement-banner--offline" role="status" aria-live="polite">
          <WifiOff size={20} aria-hidden="true" />
          <div>
            <strong>Offline mode:</strong> Scheme comparisons, certification-vs-insurance rules,
            pathway checks, checklist progress, and local notes continue to work offline. External{' '}
            <code>.gov.in</code> portals require connectivity to check live beneficiary status.
          </div>
        </div>
      )}

      {serviceUnavailable && (
        <div className="ph-entitlement-banner ph-entitlement-banner--error" role="alert">
          <AlertTriangle size={20} aria-hidden="true" />
          <div>
            <strong>Live verification sync unavailable:</strong> Unable to reach remote verification
            status right now. Showing locally bundled verified and unverified records. Confirm live
            beneficiary status directly at{' '}
            <a
              className="ph-entitlement-link"
              href="https://beneficiary.nha.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
            >
              beneficiary.nha.gov.in <ExternalLink size={14} aria-hidden="true" />
            </a>
            .
            <div className="ph-entitlement-actions">
              <button type="button" className="ph-entitlement-btn" onClick={syncSnapshot}>
                <RefreshCw size={16} aria-hidden="true" /> Retry sync
              </button>
            </div>
          </div>
        </div>
      )}

      {!isServiceContentTranslated(language) && (
        <div className="ph-entitlement-banner ph-entitlement-banner--warning" role="status">
          <AlertTriangle size={20} aria-hidden="true" />
          <div>
            <strong>Language fallback active ({language}):</strong> {FALLBACK_NOTE} Any scheme rule
            without a reviewed translation displays in English with a fallback label.
          </div>
        </div>
      )}

      <div className="ph-entitlement-banner ph-entitlement-banner--privacy" role="note">
        <ShieldAlert size={20} aria-hidden="true" />
        <div>
          <strong>Disability Certification ≠ Automatic Health Insurance:</strong>{' '}
          {NON_AUTOMATIC_ELIGIBILITY_NOTICE} {NON_GUARANTEE_DISCLAIMER}
        </div>
      </div>

      {/* Section 1: Certification vs. Health Insurance Distinction */}
      <section
        id="entitlement-distinction"
        className="ph-entitlement-section"
        aria-labelledby="distinction-heading"
      >
        <h2 id="distinction-heading" className="ph-entitlement-section-title">
          1. Disability Certification vs. Health Insurance Eligibility
        </h2>
        <p className="ph-entitlement-section-subtitle">
          A UDID Card or Disability Certificate is statutory proof of disability—not an insurance
          policy. Review how each entitlement works and jump directly to Civic Help Setu’s existing
          dedicated guides where available.
        </p>

        <div className="ph-entitlement-table-wrap" tabIndex={0} aria-label="Certification vs insurance comparison table">
          <table className="ph-entitlement-table">
            <thead>
              <tr>
                <th scope="col">Entitlement / Document</th>
                <th scope="col">Auto-Grants Health Insurance?</th>
                <th scope="col">What It Covers &amp; Requires</th>
                <th scope="col">Official Portal &amp; Existing Guide</th>
              </tr>
            </thead>
            <tbody>
              {CERTIFICATION_VS_INSURANCE_MATRIX.map((row) => {
                const safeUrl = safeHttpUrl(row.officialSourceUrl);
                return (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.concept}</strong>
                      <div>
                        <small>{row.legalBasis}</small>
                      </div>
                    </td>
                    <td>
                      {row.grantsHealthInsuranceByItself === false
                        ? 'No — never automatic by disability alone'
                        : 'Scheme-specific household / employment rules apply'}
                    </td>
                    <td>
                      <div>{row.purpose}</div>
                      <small>{row.whatItUnlocks}</small>
                    </td>
                    <td>
                      {safeUrl && (
                        <div>
                          <a
                            className="ph-entitlement-link"
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {row.issuingAuthority} <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        </div>
                      )}
                      {row.existingGuideRoute && (
                        <div style={{ marginTop: '0.35rem' }}>
                          <Link className="ph-entitlement-link" to={row.existingGuideRoute}>
                            {row.existingGuideLabel}
                          </Link>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 2: Interactive Pathway Checker */}
      <section
        id="entitlement-checker"
        className="ph-entitlement-section"
        aria-labelledby="checker-heading"
      >
        <h2 id="checker-heading" className="ph-entitlement-section-title">
          2. Check Relevant Public Health Coverage Pathways (Non-Inferring)
        </h2>
        <p className="ph-entitlement-section-subtitle">
          Select broad, non-identifying categories below to see which public schemes may warrant
          checking on official portals—and which exclusions apply. No personal identifiers are
          collected or stored in URLs.
        </p>

        <form onSubmit={handlePathwaySubmit} noValidate>
          <div className="ph-entitlement-grid">
            <div className="ph-entitlement-field">
              <label htmlFor="checker-cert-status" className="ph-entitlement-label">
                UDID / Disability Certification Status
              </label>
              <select
                id="checker-cert-status"
                className="ph-entitlement-select"
                value={certificationStatus}
                onChange={(e) => setCertificationStatus(e.target.value)}
              >
                {DISABILITY_CERTIFICATION_LEVELS.map((opt) => {
                  const loc = getLocalizedEntry(opt, language, ['label']);
                  return (
                    <option key={opt.id} value={opt.id}>
                      {loc.label}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="ph-entitlement-field">
              <label htmlFor="checker-disability-group" className="ph-entitlement-label">
                Disability Category (Required for scheme scope)
              </label>
              <select
                id="checker-disability-group"
                className="ph-entitlement-select"
                value={disabilityGroup}
                onChange={(e) => setDisabilityGroup(e.target.value)}
              >
                <option value="">-- Select disability category --</option>
                {DISABILITY_GROUPS.map((opt) => {
                  const loc = getLocalizedEntry(opt, language, ['label']);
                  return (
                    <option key={opt.id} value={opt.id}>
                      {loc.label}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="ph-entitlement-field">
              <label htmlFor="checker-household-context" className="ph-entitlement-label">
                Household / Employment Scheme Context
              </label>
              <select
                id="checker-household-context"
                className="ph-entitlement-select"
                value={householdContext}
                onChange={(e) => setHouseholdContext(e.target.value)}
              >
                {HOUSEHOLD_COVERAGE_CONTEXTS.map((opt) => {
                  const loc = getLocalizedEntry(opt, language, ['label']);
                  return (
                    <option key={opt.id} value={opt.id}>
                      {loc.label}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="ph-entitlement-field">
              <label htmlFor="checker-state" className="ph-entitlement-label">
                State / UT
              </label>
              <select
                id="checker-state"
                className="ph-entitlement-select"
                value={checkerState}
                onChange={(e) => setCheckerState(e.target.value)}
              >
                <option value="all">All India (National baseline)</option>
                {INDIAN_STATES_AND_UTS.map((stateName) => (
                  <option key={stateName} value={stateName}>
                    {stateName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="ph-entitlement-actions">
            <button type="submit" className="ph-entitlement-btn ph-entitlement-btn--primary">
              Evaluate Coverage Pathways
            </button>
          </div>
        </form>

        {pathwayError && (
          <div className="ph-entitlement-alert" role="alert">
            {pathwayError}
          </div>
        )}

        {pathwayResult && (
          <div className="ph-entitlement-result-box" role="status" aria-live="polite">
            <p>
              <strong>Important distinction:</strong> {pathwayResult.certificationNotice}
            </p>

            <div>
              <h3 className="ph-entitlement-card-title">
                Pathways to Check on Official Portals ({pathwayResult.potentiallyApplicable.length})
              </h3>
              <ul>
                {pathwayResult.potentiallyApplicable.map((item) => (
                  <li key={item.schemeId} style={{ marginTop: '0.45rem' }}>
                    <strong>{item.name}</strong> — <em>{item.statusLabel}</em>: {item.reason}{' '}
                    {item.route && (
                      <Link className="ph-entitlement-link" to={item.route}>
                        {item.routeLabel}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {pathwayResult.excludedOrConditional.length > 0 && (
              <div>
                <h3 className="ph-entitlement-card-title">
                  Schemes Not Automatically Available / Excluded
                </h3>
                <ul>
                  {pathwayResult.excludedOrConditional.map((item) => (
                    <li key={item.schemeId} style={{ marginTop: '0.45rem' }}>
                      <strong>{item.name}:</strong> {item.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {checkerState !== 'all' && (
              <div>
                <h3 className="ph-entitlement-card-title">
                  State Implementation Status ({pathwayResult.stateGuidance.stateName})
                </h3>
                {pathwayResult.stateGuidance.hasSpecificRecord ? (
                  <p>{pathwayResult.stateGuidance.records[0].plainLanguage}</p>
                ) : (
                  <p>
                    {pathwayResult.stateGuidance.notice}{' '}
                    <a
                      className="ph-entitlement-link"
                      href={pathwayResult.stateGuidance.officialFallbackUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Official State Health Agencies <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  </p>
                )}
              </div>
            )}

            <p className="ph-entitlement-meta">{pathwayResult.disclaimer}</p>
          </div>
        )}
      </section>

      {/* Section 3: Scheme-by-Scheme Overview & Integration Links */}
      <section
        id="entitlement-schemes"
        className="ph-entitlement-section"
        aria-labelledby="schemes-heading"
      >
        <h2 id="schemes-heading" className="ph-entitlement-section-title">
          3. National Public Health Schemes &amp; Entitlements Overview
        </h2>
        <p className="ph-entitlement-section-subtitle">
          Verified eligibility basis, benefit scope, enrolment, exclusions, portability, and
          grievance routes across central public coverage schemes.
        </p>

        <div className="ph-entitlement-cards">
          {PUBLIC_HEALTH_SCHEMES.map((scheme) => {
            const effective = getEffectiveRuleState(scheme, referenceDate);
            const localized = getLocalizedEntry(scheme, language, ['name', 'benefitsSummary']);
            const officialUrl = safeHttpUrl(scheme.officialSourceUrl);
            const grievanceUrl = safeHttpUrl(scheme.grievanceUrl);
            return (
              <article key={scheme.id} className="ph-entitlement-card">
                <div className="ph-entitlement-card-header">
                  <h3 className="ph-entitlement-card-title">{localized.name}</h3>
                  <div className="ph-entitlement-badges">
                    <span className={`ph-entitlement-badge ph-entitlement-badge--${effective.effectiveLabel}`}>
                      {STATUS_LABELS[effective.effectiveLabel] || effective.effectiveLabel}
                    </span>
                    <span className="ph-entitlement-badge ph-entitlement-badge--neutral">
                      Disability alone does not auto-qualify
                    </span>
                  </div>
                </div>

                <p>
                  <strong>Coverage:</strong> {scheme.coverageType}
                </p>

                <ul className="ph-entitlement-scheme-meta-list">
                  <li>
                    <strong>Auto-qualify check:</strong> {scheme.autoQualifyNote}
                  </li>
                  <li>
                    <strong>Eligibility basis:</strong> {scheme.eligibilityBasis}
                  </li>
                  <li>
                    <strong>Benefits:</strong>{' '}
                    {isPlainLanguage ? localized.benefitsSummary : scheme.benefitsSummary}
                  </li>
                  <li>
                    <strong>Enrolment:</strong> {scheme.enrolmentRoute}
                  </li>
                  <li>
                    <strong>Exclusions:</strong> {scheme.exclusions}
                  </li>
                  <li>
                    <strong>Portability:</strong> {scheme.portability}
                  </li>
                  <li>
                    <strong>Grievance route:</strong> {scheme.grievanceRoute}
                  </li>
                </ul>

                {localized.isFallback && (
                  <p className="ph-entitlement-meta">
                    <em>{localized.fallbackNotice}</em>
                  </p>
                )}

                {effective.transparencyNotice && (
                  <p className="ph-entitlement-meta">
                    <strong>Verification notice:</strong> {effective.transparencyNotice}
                  </p>
                )}

                <div className="ph-entitlement-meta">
                  <span>
                    <strong>Authority:</strong> {scheme.issuingAuthority}
                  </span>
                  <span>
                    <strong>Jurisdiction:</strong> All India (National)
                  </span>
                  <span>
                    <strong>Publication / Effective date:</strong>{' '}
                    {scheme.publicationDate || 'Not printed on source'} /{' '}
                    {scheme.effectiveDate || 'Not printed on source'}
                  </span>
                  <span>
                    <strong>Last verified:</strong> {scheme.lastVerifiedAt}
                  </span>
                  <div className="ph-entitlement-actions" style={{ marginTop: '0.35rem' }}>
                    {officialUrl && (
                      <a
                        className="ph-entitlement-link"
                        href={officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Official source <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    )}
                    {grievanceUrl && (
                      <a
                        className="ph-entitlement-link"
                        href={grievanceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Grievance portal <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    )}
                    {scheme.existingGuideRoute && (
                      <Link className="ph-entitlement-link" to={scheme.existingGuideRoute}>
                        {scheme.existingGuideLabel}
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 4: Filterable Rules & State Implementation Differences */}
      <section
        id="entitlement-rules"
        className="ph-entitlement-section"
        aria-labelledby="rules-heading"
      >
        <h2 id="rules-heading" className="ph-entitlement-section-title">
          4. Verified Scheme Rules &amp; State Implementation Differences
        </h2>
        <p className="ph-entitlement-section-subtitle">
          Filter rules by scheme, topic, verification status, or State/UT. Expired, paused,
          unavailable, and unverified records are labelled explicitly rather than omitted or guessed.
        </p>

        <div className="ph-entitlement-grid" role="search" aria-label="Filter scheme rules and states">
          <div className="ph-entitlement-field">
            <label htmlFor="filter-scheme" className="ph-entitlement-label">
              Scheme / Topic
            </label>
            <select
              id="filter-scheme"
              className="ph-entitlement-select"
              value={schemeFilter}
              onChange={(e) => setSchemeFilter(e.target.value)}
            >
              {Object.entries(SCHEME_FILTER_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="ph-entitlement-field">
            <label htmlFor="filter-category" className="ph-entitlement-label">
              Rule Dimension
            </label>
            <select
              id="filter-category"
              className="ph-entitlement-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              {Object.entries(RULE_CATEGORY_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="ph-entitlement-field">
            <label htmlFor="filter-status" className="ph-entitlement-label">
              Verification Status
            </label>
            <select
              id="filter-status"
              className="ph-entitlement-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {Object.entries(STATUS_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="ph-entitlement-field">
            <label htmlFor="filter-state" className="ph-entitlement-label">
              State / UT Jurisdiction
            </label>
            <select
              id="filter-state"
              className="ph-entitlement-select"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
            >
              <option value="all">All India / National</option>
              {INDIAN_STATES_AND_UTS.map((stateName) => (
                <option key={stateName} value={stateName}>
                  {stateName}
                </option>
              ))}
            </select>
          </div>

          <div className="ph-entitlement-field">
            <label htmlFor="filter-query" className="ph-entitlement-label">
              Search Rules &amp; States
            </label>
            <input
              id="filter-query"
              type="search"
              className="ph-entitlement-input"
              placeholder="e.g. portability, RSBY, Kerala, OPD"
              value={queryFilter}
              onChange={(e) => handleSearchInput(e.target.value)}
            />
          </div>
        </div>

        {searchError && (
          <div className="ph-entitlement-alert" role="alert">
            {searchError}
          </div>
        )}

        <div className="ph-entitlement-actions">
          <button type="button" className="ph-entitlement-btn" onClick={handleResetFilters}>
            <RotateCcw size={16} aria-hidden="true" /> Reset all filters
          </button>
          <button type="button" className="ph-entitlement-btn" onClick={handleShareSafeLink}>
            <Share2 size={16} aria-hidden="true" /> Share safe link
          </button>
        </div>

        {shareFeedback && (
          <p className="ph-entitlement-meta" role="status" aria-live="polite">
            {shareFeedback}
          </p>
        )}

        <p className="ph-entitlement-section-subtitle" role="status" aria-live="polite" style={{ marginTop: '0.75rem' }}>
          Showing {filteredRules.length} scheme rule(s) and {filteredStates.length} state
          implementation record(s).
        </p>

        {filteredRules.length === 0 && filteredStates.length === 0 ? (
          <div className="ph-entitlement-result-box" role="status">
            <strong>No matching rules or state implementation records found.</strong> Clear your
            search text or reset filters to view all verified records.
            <div className="ph-entitlement-actions">
              {queryFilter && (
                <button
                  type="button"
                  className="ph-entitlement-btn"
                  onClick={() => setQueryFilter('')}
                >
                  Clear search
                </button>
              )}
              <button type="button" className="ph-entitlement-btn" onClick={handleResetFilters}>
                Reset all filters
              </button>
            </div>
          </div>
        ) : (
          <>
            {filteredRules.length > 0 && (
              <div className="ph-entitlement-cards">
                {filteredRules.map((rule) => {
                  const effective = getEffectiveRuleState(rule, referenceDate);
                  const localized = getLocalizedEntry(rule, language, ['title', 'plainLanguage']);
                  const officialUrl = safeHttpUrl(rule.officialSourceUrl);
                  return (
                    <article key={rule.id} className="ph-entitlement-card">
                      <div className="ph-entitlement-card-header">
                        <h3 className="ph-entitlement-card-title">{localized.title}</h3>
                        <span
                          className={`ph-entitlement-badge ph-entitlement-badge--${effective.effectiveLabel}`}
                        >
                          {STATUS_LABELS[effective.effectiveLabel] || effective.effectiveLabel}
                        </span>
                      </div>

                      <p>{isPlainLanguage ? localized.plainLanguage : rule.summary}</p>

                      {localized.isFallback && (
                        <p className="ph-entitlement-meta">
                          <em>{localized.fallbackNotice}</em>
                        </p>
                      )}

                      {effective.transparencyNotice && (
                        <p className="ph-entitlement-meta">
                          <strong>Transparency notice:</strong> {effective.transparencyNotice}
                        </p>
                      )}

                      <div className="ph-entitlement-meta">
                        <span>
                          <strong>Authority:</strong> {rule.issuingAuthority}
                        </span>
                        <span>
                          <strong>Jurisdiction:</strong>{' '}
                          {rule.jurisdiction.level === 'national'
                            ? 'All India (National)'
                            : rule.jurisdiction.states.join(', ')}
                        </span>
                        <span>
                          <strong>Publication / Effective date:</strong>{' '}
                          {rule.publicationDate || 'Not printed on source'} /{' '}
                          {rule.effectiveDate || 'Not printed on source'}
                        </span>
                        <span>
                          <strong>Last verified:</strong> {rule.lastVerifiedAt}
                        </span>
                        {officialUrl && (
                          <a
                            className="ph-entitlement-link"
                            href={officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Official source <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <div id="entitlement-state-rules" style={{ marginTop: '1.5rem' }}>
              <h3 className="ph-entitlement-section-title" style={{ fontSize: '1.1rem' }}>
                State / UT Implementation Differences ({filteredStates.length})
              </h3>

              {stateFilter !== 'all' && !stateGuidance.hasSpecificRecord && (
                <div className="ph-entitlement-banner ph-entitlement-banner--warning" role="status">
                  <AlertTriangle size={20} aria-hidden="true" />
                  <div>
                    <strong>Unverified / Unavailable state implementation record ({stateFilter}):</strong>{' '}
                    {stateGuidance.notice}{' '}
                    <a
                      className="ph-entitlement-link"
                      href={stateGuidance.officialFallbackUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open NHA State Health Agencies Directory{' '}
                      <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  </div>
                </div>
              )}

              {filteredStates.length > 0 && (
                <div className="ph-entitlement-cards">
                  {filteredStates.map((rec) => {
                    const effective = getEffectiveRuleState(rec, referenceDate);
                    const officialUrl = safeHttpUrl(rec.officialSourceUrl);
                    const secondaryUrl = safeHttpUrl(rec.secondarySourceUrl);
                    return (
                      <article key={rec.id} className="ph-entitlement-card">
                        <div className="ph-entitlement-card-header">
                          <h4 className="ph-entitlement-card-title">
                            {rec.stateName} — {rec.schemeName}
                          </h4>
                          <span
                            className={`ph-entitlement-badge ph-entitlement-badge--${effective.effectiveLabel}`}
                          >
                            {STATUS_LABELS[effective.effectiveLabel] || effective.effectiveLabel}
                          </span>
                        </div>

                        <p>{isPlainLanguage ? rec.plainLanguage : rec.eligibilityDifference}</p>

                        <ul className="ph-entitlement-scheme-meta-list">
                          <li>
                            <strong>Implementation model:</strong> {rec.implementationModel}
                          </li>
                          <li>
                            <strong>Portability:</strong> {rec.portabilityNote}
                          </li>
                          <li>
                            <strong>Grievance route:</strong> {rec.grievanceRoute}
                          </li>
                        </ul>

                        {effective.transparencyNotice && (
                          <p className="ph-entitlement-meta">
                            <strong>Transparency notice:</strong> {effective.transparencyNotice}
                          </p>
                        )}

                        <div className="ph-entitlement-meta">
                          <span>
                            <strong>Authority:</strong> {rec.issuingAuthority}
                          </span>
                          <span>
                            <strong>Publication / Effective date:</strong>{' '}
                            {rec.publicationDate || 'Not printed on source'} /{' '}
                            {rec.effectiveDate || 'Not printed on source'}
                          </span>
                          <span>
                            <strong>Last verified:</strong> {rec.lastVerifiedAt}
                          </span>
                          <div className="ph-entitlement-actions" style={{ marginTop: '0.25rem' }}>
                            {officialUrl && (
                              <a
                                className="ph-entitlement-link"
                                href={officialUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Official state portal <ExternalLink size={14} aria-hidden="true" />
                              </a>
                            )}
                            {secondaryUrl && (
                              <a
                                className="ph-entitlement-link"
                                href={secondaryUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Secondary official portal{' '}
                                <ExternalLink size={14} aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* Section 5: Grievance Routes & Related Civic Help Setu Guides */}
      <section
        id="entitlement-grievance"
        className="ph-entitlement-section"
        aria-labelledby="grievance-heading"
      >
        <h2 id="grievance-heading" className="ph-entitlement-section-title">
          5. Official Grievance Routes &amp; Related Civic Help Setu Guides
        </h2>
        <p className="ph-entitlement-section-subtitle">
          Every escalation path points to an official statutory portal or helpline. Never share
          Aadhaar, OTPs, or unredacted medical files in public posts.
        </p>

        <div className="ph-entitlement-cards">
          {GRIEVANCE_ROUTES.map((route) => {
            const safeUrl = safeHttpUrl(route.officialSourceUrl);
            return (
              <article key={route.id} className="ph-entitlement-card">
                <div className="ph-entitlement-card-header">
                  <h3 className="ph-entitlement-card-title">{route.issueType}</h3>
                  <span className={`ph-entitlement-badge ph-entitlement-badge--${route.status}`}>
                    {STATUS_LABELS[route.status] || route.status}
                  </span>
                </div>
                <p>
                  <strong>First step:</strong> {route.firstStep}
                </p>
                <p>
                  <strong>Helpline / escalation desk:</strong> {route.helplineOrDesk}
                </p>
                <div className="ph-entitlement-meta">
                  <span>
                    <strong>Authority:</strong> {route.issuingAuthority}
                  </span>
                  <span>
                    <strong>Last verified:</strong> {route.lastVerifiedAt}
                  </span>
                  {safeUrl && (
                    <a
                      className="ph-entitlement-link"
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {route.officialPortalLabel} <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className="ph-entitlement-actions" aria-label="Related Civic Help Setu guides">
          <Link className="ph-entitlement-btn" to="/niramaya-guide">
            Niramaya Health Insurance Guide
          </Link>
          <Link className="ph-entitlement-btn" to="/services/ayushman-bharat-card">
            Ayushman Bharat Card Guide
          </Link>
          <Link className="ph-entitlement-btn" to="/udid-journey-navigator">
            UDID &amp; Disability Certificate Navigator
          </Link>
          <Link className="ph-entitlement-btn" to="/early-intervention-directory">
            Early Intervention &amp; ADIP Directory
          </Link>
          <Link className="ph-entitlement-btn" to="/caregiver-benefits">
            Caregiver Benefits Directory
          </Link>
          <Link className="ph-entitlement-btn" to="/women-disability-support">
            Women &amp; Disability Support
          </Link>
          <Link className="ph-entitlement-btn" to="/health-services">
            Public Health Services Directory
          </Link>
        </div>
      </section>

      {/* Section 6: Privacy-Safe Local Checklist & Notes */}
      <section
        id="entitlement-notes"
        className="ph-entitlement-section"
        aria-labelledby="notes-heading"
      >
        <h2 id="notes-heading" className="ph-entitlement-section-title">
          6. Privacy-Safe Local Preparation Checklist &amp; Notes ({completedChecklistCount} of{' '}
          {ENTITLEMENT_PREPARATION_CHECKLIST.length} ready)
        </h2>
        <p className="ph-entitlement-section-subtitle">{PRIVATE_STORAGE_PRIVACY_NOTE}</p>

        <ul className="ph-entitlement-checklist" style={{ marginBottom: '1.1rem' }}>
          {ENTITLEMENT_PREPARATION_CHECKLIST.map((item) => {
            const checked = Boolean(notesState.completedChecklist?.[item.id]);
            return (
              <li key={item.id} className="ph-entitlement-checklist-item">
                <input
                  id={`entitlement-check-${item.id}`}
                  type="checkbox"
                  className="ph-entitlement-checkbox"
                  checked={checked}
                  onChange={() => handleToggleChecklistItem(item.id)}
                />
                <label htmlFor={`entitlement-check-${item.id}`}>
                  <strong>{item.step}</strong>
                  {item.required ? ' (Recommended)' : ' (Optional)'}
                  <div>{item.detail}</div>
                </label>
              </li>
            );
          })}
        </ul>

        <form onSubmit={handleSaveNotes}>
          <div className="ph-entitlement-consent-row">
            <input
              id="entitlement-storage-consent"
              type="checkbox"
              className="ph-entitlement-checkbox"
              checked={Boolean(notesState.consentGranted)}
              onChange={(e) => handleToggleStorageConsent(e.target.checked)}
            />
            <label htmlFor="entitlement-storage-consent">
              <strong>Store checklist progress and private notes locally in this browser</strong>{' '}
              (consent-gated; unchecking deletes all saved local notes immediately).
            </label>
          </div>

          <div className="ph-entitlement-grid">
            <div className="ph-entitlement-field">
              <label htmlFor="entitlement-stage" className="ph-entitlement-label">
                Preparation Stage
              </label>
              <select
                id="entitlement-stage"
                className="ph-entitlement-select"
                value={notesState.stage}
                onChange={(e) =>
                  setNotesState((prev) => ({ ...prev, stage: e.target.value }))
                }
              >
                {PREPARATION_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {STAGE_LABELS[st] || st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="ph-entitlement-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="entitlement-private-note" className="ph-entitlement-label">
              Private Notes (do NOT enter Aadhaar, UDID numbers, ABHA IDs, phone, email, or bank/IFSC)
            </label>
            <textarea
              id="entitlement-private-note"
              className="ph-entitlement-textarea"
              value={notesState.note}
              onChange={(e) =>
                setNotesState((prev) => ({ ...prev, note: e.target.value }))
              }
              placeholder="Example: Verified SECC listing with Ayushman Mitra; need to confirm empanelled ENT centre before admission."
            />
          </div>

          <div className="ph-entitlement-actions">
            <button type="submit" className="ph-entitlement-btn ph-entitlement-btn--primary">
              <CheckCircle2 size={16} aria-hidden="true" /> Save local notes
            </button>
            <button type="button" className="ph-entitlement-btn" onClick={handleExportNotes}>
              <Download size={16} aria-hidden="true" /> Export JSON
            </button>
            <button
              type="button"
              className="ph-entitlement-btn ph-entitlement-btn--danger"
              onClick={handleDeleteNotes}
            >
              <Trash2 size={16} aria-hidden="true" /> Delete all local data
            </button>
          </div>
        </form>

        {noteError && (
          <div className="ph-entitlement-alert" role="alert">
            {noteError}
          </div>
        )}

        {noteAnnouncement && (
          <p className="ph-entitlement-meta" role="status" aria-live="polite">
            {noteAnnouncement}
          </p>
        )}

        {exportPreview && (
          <div className="ph-entitlement-field" style={{ marginTop: '0.9rem' }}>
            <label htmlFor="entitlement-export-preview" className="ph-entitlement-label">
              Exported Local Data Preview (JSON)
            </label>
            <textarea
              id="entitlement-export-preview"
              className="ph-entitlement-textarea"
              readOnly
              value={exportPreview}
            />
          </div>
        )}
      </section>
    </main>
  );
}
