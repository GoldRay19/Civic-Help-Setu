import { useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  RotateCcw,
  Scale,
  Share2,
  ShieldAlert,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import UntranslatedBadge from '../components/common/UntranslatedBadge';
import { EmptyState, ErrorState, LoadingState } from '../components/common/AsyncStatePanel';
import { LanguageContext } from '../context/LanguageContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { useNetwork } from '../context/NetworkContext';
import { INDIAN_STATES_AND_UTS } from '../data/jurisdictions';
import {
  ANNUAL_REFRESH_CHECKLIST,
  DISABILITY_TAX_RULES,
  NON_FILING_DISCLAIMER,
  TAX_DEDUCTION_VS_CASH_BENEFIT,
  TAX_FILING_CHECKLIST_ITEMS,
  TAX_JURISDICTION_RECORDS,
  TAX_YEAR_OPTIONS,
  WORKED_TAX_EXAMPLES,
} from '../data/disabilityTaxDeductionData';
import {
  PRIVATE_TAX_DATA_NOTICE,
  buildSafeTaxAnalyticsEvent,
  buildSafeTaxShareUrl,
  evaluateDisabilityTaxPreparedness,
  filterTaxRules,
  filterTaxSupportCenters,
  getEffectiveTaxRuleState,
  getLocalizedTaxContent,
  hasSensitivePersonalData,
} from '../services/disabilityTaxDeductionService';
import {
  EMPTY_TAX_PREP_STATE,
  TAX_FILING_PREP_STAGES,
  deleteDisabilityTaxPrep,
  exportDisabilityTaxPrep,
  readDisabilityTaxPrep,
  saveDisabilityTaxPrep,
  setDisabilityTaxStorageConsent,
} from '../services/disabilityTaxDeductionStorage';
import { copyLinkToClipboard } from '../services/directoryShareLinkService';
import { safeHttpUrl } from '../utils/safeContent';
import { FALLBACK_NOTE, isServiceContentTranslated } from '../utils/translationCoverage';
import './DisabilityTaxDeductionPage.css';

const RULE_CATEGORY_LABELS = {
  all: 'All rule topics',
  self_deduction: 'Self disability (80U / 154)',
  dependant_deduction: 'Dependant disability (80DD / 127)',
  certificate_form_10ia: 'Form 10-IA & Rule 11A certificates',
  regime_eligibility: 'Old vs New Tax Regime',
  transport_allowance: 'Transport Allowance (Rule 2BB)',
  medical_treatment_distinction: '80DDB medical disease distinction',
  act_2025_transition: 'Income-tax Act, 2025 transition',
  filing_window: 'Filing windows & deadlines',
};

const STATUS_LABELS = {
  all: 'All statuses',
  active: 'Active',
  awaiting_verification: 'Awaiting verification',
  awaiting_reverification: 'Needs re-verification',
  paused: 'Paused',
  unavailable: 'Unavailable',
  expired: 'Expired',
};

const PREP_STAGE_LABELS = {
  not_started: 'Not started',
  collecting_certificate: 'Obtaining / verifying Form 10-IA & UDID',
  comparing_regimes: 'Comparing Old vs New Tax Regime',
  ready_to_file: 'Ready for ITR Schedule VI-A entry',
  filed_verified: 'Filed & e-verified on incometax.gov.in',
};

export default function DisabilityTaxDeductionPage({
  loadingOverride = false,
  offlineOverride,
  serviceUnavailableOverride = false,
  loadRemoteRules,
  referenceDate,
} = {}) {
  const [searchParams] = useSearchParams();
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
  const isOnline =
    typeof offlineOverride === 'boolean'
      ? !offlineOverride
      : network
        ? network.isOnline !== false
        : true;

  const [isLoading, setIsLoading] = useState(Boolean(loadingOverride));
  const [serviceUnavailable, setServiceUnavailable] = useState(Boolean(serviceUnavailableOverride));
  const [retryCount, setRetryCount] = useState(0);

  // Selected Tax Year / Assessment Year (tabs)
  const initialTaxYear = useMemo(() => {
    const paramYear = searchParams.get('taxYear');
    return TAX_YEAR_OPTIONS.some((y) => y.id === paramYear) ? paramYear : 'AY_2026_27';
  }, [searchParams]);
  const [activeTaxYearId, setActiveTaxYearId] = useState(initialTaxYear);
  const [taxYearFilter, setTaxYearFilter] = useState(searchParams.get('taxYear') || 'all');
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get('category') || 'all');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');
  const [stateFilter, setStateFilter] = useState(searchParams.get('state') || 'all');
  const [queryFilter, setQueryFilter] = useState(() => {
    const raw = searchParams.get('q') || '';
    return hasSensitivePersonalData(raw) ? '' : raw;
  });
  const [searchPrivacyAlert, setSearchPrivacyAlert] = useState('');
  const [shareFeedback, setShareFeedback] = useState('');

  // Coarse preparedness evaluator state (no PAN, Aadhaar, UDID number, or exact income)
  const [claimRole, setClaimRole] = useState('');
  const [disabilitySeverity, setDisabilitySeverity] = useState('');
  const [certificateStatus, setCertificateStatus] = useState('unsure');
  const [residentialStatus, setResidentialStatus] = useState('resident');
  const [taxRegime, setTaxRegime] = useState('old_regime');
  const [salariedCommuteAllowance, setSalariedCommuteAllowance] = useState('no');
  const [incomeLiabilityBand, setIncomeLiabilityBand] = useState('unsure');
  const [prepResult, setPrepResult] = useState(null);
  const [prepValidationError, setPrepValidationError] = useState('');

  // Consent-gated local checklist & private notes
  const [prepState, setPrepState] = useState(() => {
    try {
      return readDisabilityTaxPrep();
    } catch {
      return { ...EMPTY_TAX_PREP_STATE, completedChecklist: {} };
    }
  });
  const [noteError, setNoteError] = useState('');
  const [noteAnnouncement, setNoteAnnouncement] = useState('');

  const tabRefs = useRef([]);

  const activeTaxYearObj = useMemo(
    () => TAX_YEAR_OPTIONS.find((y) => y.id === activeTaxYearId) || TAX_YEAR_OPTIONS[0],
    [activeTaxYearId]
  );

  const filteredRules = useMemo(
    () =>
      filterTaxRules({
        rules: DISABILITY_TAX_RULES,
        taxYearId: taxYearFilter,
        category: categoryFilter,
        status: statusFilter,
        state: stateFilter,
        query: queryFilter,
        referenceDate,
      }),
    [taxYearFilter, categoryFilter, statusFilter, stateFilter, queryFilter, referenceDate]
  );

  const filteredSupportCenters = useMemo(
    () =>
      filterTaxSupportCenters({
        records: TAX_JURISDICTION_RECORDS,
        state: stateFilter,
        status: 'all',
        query: queryFilter,
        referenceDate,
      }),
    [stateFilter, queryFilter, referenceDate]
  );

  const completedChecklistCount = useMemo(
    () =>
      TAX_FILING_CHECKLIST_ITEMS.filter((item) => Boolean(prepState.completedChecklist?.[item.id]))
        .length,
    [prepState.completedChecklist]
  );

  const handleRetrySync = async () => {
    setRetryCount((c) => c + 1);
    if (typeof loadRemoteRules === 'function') {
      setIsLoading(true);
      try {
        await loadRemoteRules();
        setServiceUnavailable(false);
      } catch {
        setServiceUnavailable(true);
      } finally {
        setIsLoading(false);
      }
      return;
    }
    setServiceUnavailable(false);
  };

  const handleSelectTaxYearTab = (yearId) => {
    setActiveTaxYearId(yearId);
    setTaxYearFilter(yearId);
    buildSafeTaxAnalyticsEvent('tax_year_selected', { taxYear: yearId, locale: language });
  };

  const handleTaxYearTabKeyDown = (event, index) => {
    const count = TAX_YEAR_OPTIONS.length;
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % count;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = count - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      handleSelectTaxYearTab(TAX_YEAR_OPTIONS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleQueryChange = (val) => {
    if (hasSensitivePersonalData(val)) {
      setSearchPrivacyAlert(
        'Do not enter PAN, Aadhaar, UDID numbers, phone numbers, email addresses, or IFSC codes in search. Sensitive text was blocked.'
      );
      return;
    }
    setSearchPrivacyAlert('');
    setQueryFilter(val);
  };

  const handleResetFilters = () => {
    setTaxYearFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
    setStateFilter('all');
    setQueryFilter('');
    setSearchPrivacyAlert('');
    setShareFeedback('');
  };

  const handleShareSafeLink = async () => {
    const { path, omitted } = buildSafeTaxShareUrl('/disability-tax-deduction', {
      taxYear: taxYearFilter,
      category: categoryFilter,
      status: statusFilter,
      state: stateFilter,
      q: queryFilter,
      note: prepState.note,
      incomeLiabilityBand,
      claimRole,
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

  const handlePreparednessSubmit = (event) => {
    event.preventDefault();
    const res = evaluateDisabilityTaxPreparedness({
      taxYearId: activeTaxYearId,
      claimRole,
      disabilitySeverity,
      certificateStatus,
      residentialStatus,
      taxRegime,
      salariedCommuteAllowance,
      incomeLiabilityBand,
    });
    if (res.validationError) {
      setPrepValidationError(res.validationError);
      setPrepResult(null);
      return;
    }
    setPrepValidationError('');
    setPrepResult(res);
    buildSafeTaxAnalyticsEvent('disability_tax_prep_checked', {
      taxYear: activeTaxYearId,
      locale: language,
    });
  };

  const handleToggleConsent = (checked) => {
    try {
      const next = setDisabilityTaxStorageConsent(checked);
      if (checked) {
        const merged = saveDisabilityTaxPrep({
          ...prepState,
          consentGranted: true,
        });
        setPrepState(merged);
        setNoteAnnouncement('Local storage consent enabled. Checklist and notes will save on this device.');
      } else {
        setPrepState(next);
        setNoteAnnouncement('Storage consent withdrawn and all local notes deleted.');
      }
      setNoteError('');
    } catch (err) {
      setNoteError(err.message || 'Unable to update local storage consent.');
    }
  };

  const handleToggleChecklistItem = (itemId) => {
    const nextChecklist = {
      ...(prepState.completedChecklist || {}),
      [itemId]: !prepState.completedChecklist?.[itemId],
    };
    const nextState = {
      ...prepState,
      completedChecklist: nextChecklist,
    };
    setPrepState(nextState);
    if (!prepState.consentGranted) {
      setNoteError('');
      setNoteAnnouncement(
        'Checklist updated for this session only. Enable storage consent below to keep it on this device.'
      );
      return;
    }
    try {
      const saved = saveDisabilityTaxPrep(nextState);
      setPrepState(saved);
      setNoteError('');
      setNoteAnnouncement('Checklist progress saved locally on this device.');
    } catch (err) {
      setNoteError(err.message || 'Unable to save checklist progress.');
    }
  };

  const handleSaveNotes = (event) => {
    event.preventDefault();
    if (!prepState.consentGranted) {
      setNoteError('Please tick the storage consent checkbox before saving private notes locally.');
      return;
    }
    try {
      const saved = saveDisabilityTaxPrep(prepState);
      setPrepState(saved);
      setNoteError('');
      setNoteAnnouncement('Private tax preparation notes saved locally on this device.');
    } catch (err) {
      setNoteError(err.message || 'Unable to save private notes.');
    }
  };

  const handleExportNotes = () => {
    const payload = prepState.consentGranted
      ? exportDisabilityTaxPrep()
      : JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            privacyNotice:
              'Session-only disability tax deduction preparation export (not saved to local storage). Do not share publicly.',
            preparation: prepState,
          },
          null,
          2
        );
    if (typeof document !== 'undefined' && typeof Blob !== 'undefined') {
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'disability-tax-prep-notes.json';
      link.click();
      URL.revokeObjectURL(url);
    }
    setNoteAnnouncement('Exported local tax preparation notes as JSON.');
  };

  const handleDeleteNotes = () => {
    deleteDisabilityTaxPrep();
    setPrepState({ ...EMPTY_TAX_PREP_STATE, completedChecklist: {} });
    setNoteError('');
    setNoteAnnouncement('Deleted all local tax preparation notes and cleared consent.');
  };

  const handleReadSummaryAloud = () => {
    if (a11y.isSpeaking) {
      a11y.stopSpeaking();
      return;
    }
    const speechSummary =
      `${activeTaxYearObj.label}. ${TAX_DEDUCTION_VS_CASH_BENEFIT.plainLanguageSummary} ` +
      'Section 80U (self) and Section 80DD (dependant) provide flat deductions of 75,000 rupees for 40 to 79 percent disability or 1,25,000 rupees for 80 percent or higher severe disability under the Old Tax Regime with a valid Form 10-IA certificate.';
    a11y.speakText(speechSummary);
  };

  return (
    <main
      className="dtax-page container"
      aria-label={t('disabilityTax.pageTitle', 'Disability Tax Deduction & Filing Preparation Assistant')}
    >
      <nav className="dtax-skip-links" aria-label="Quick section links">
        <a className="dtax-skip-link" href="#dtax-tax-year">
          Tax-Year Selector
        </a>
        <a className="dtax-skip-link" href="#dtax-deduction-vs-cash">
          Deduction vs Cash Benefit
        </a>
        <a className="dtax-skip-link" href="#dtax-preparedness">
          Eligibility &amp; Document Check
        </a>
        <a className="dtax-skip-link" href="#dtax-rules">
          Verified Tax Rules &amp; Form 10-IA
        </a>
        <a className="dtax-skip-link" href="#dtax-examples">
          Worked Examples &amp; Caveats
        </a>
        <a className="dtax-skip-link" href="#dtax-checklist">
          Filing Checklist
        </a>
        <a className="dtax-skip-link" href="#dtax-notes">
          Local Prep Notes
        </a>
      </nav>

      <StandardPageHeader
        eyebrow={t('disabilityTax.eyebrow', 'Income Tax Deductions & Filing Prep')}
        badgeText={t('disabilityTax.badge', 'Tax-Year Aware • Source-Verified')}
        badgeType="accent"
        title={t('disabilityTax.pageTitle', 'Disability Tax Deduction & Filing Preparation Assistant')}
        subtitle={t(
          'disabilityTax.pageSubtitle',
          'Tax-year-specific explainer for Sections 80U, 80DD, 80DDB, Rule 2BB Transport Allowance, Form 10-IA / Rule 11A requirements, and Income-tax Act, 2025 Sections 154 & 127—plus clear deduction vs cash-benefit guidance.'
        )}
      >
        <div className="dtax-toolbar" role="toolbar" aria-label="Reading and accessibility tools">
          {typeof togglePlainLanguage === 'function' && (
            <button
              type="button"
              className="dtax-btn"
              aria-pressed={isPlainLanguage}
              onClick={togglePlainLanguage}
            >
              <Sparkles size={16} aria-hidden="true" />
              {isPlainLanguage ? 'Plain Language: ON' : 'Plain Language Mode'}
            </button>
          )}
          <button
            type="button"
            className="dtax-btn"
            onClick={a11y.cycleFontSize}
            aria-label={`Cycle text size (current: ${a11y.fontSizeScale})`}
          >
            <Type size={16} aria-hidden="true" />
            Text Size: {a11y.fontSizeScale}
          </button>
          <button
            type="button"
            className="dtax-btn"
            aria-pressed={a11y.isHighContrast}
            onClick={a11y.toggleHighContrast}
          >
            <Eye size={16} aria-hidden="true" />
            {a11y.isHighContrast ? 'High Contrast: ON' : 'High Contrast'}
          </button>
          <button
            type="button"
            className="dtax-btn"
            aria-pressed={a11y.isSpeaking}
            onClick={handleReadSummaryAloud}
          >
            {a11y.isSpeaking ? (
              <>
                <VolumeX size={16} aria-hidden="true" /> Stop Audio Summary
              </>
            ) : (
              <>
                <Volume2 size={16} aria-hidden="true" /> Read Summary Aloud
              </>
            )}
          </button>
        </div>
      </StandardPageHeader>

      {isLoading && (
        <LoadingState
          title="Loading tax deduction guidance"
          message="Loading tax-year rules, certificate requirements, and source verification metadata..."
        />
      )}

      {!isOnline && (
        <div className="dtax-banner dtax-banner--offline" role="status" aria-live="polite">
          <WifiOff size={20} aria-hidden="true" />
          <div>
            <strong>Offline mode:</strong> Statutory rules, worked examples, the filing checklist, and
            your local preparation notes remain usable offline. Live e-filing portal links (
            <code>incometax.gov.in</code> and <code>swavlambancard.gov.in</code>) require an internet
            connection.
          </div>
        </div>
      )}

      {serviceUnavailable && (
        <ErrorState
          title="Live portal verification check unavailable"
          message="Unable to reach remote tax-circular verification status right now. You can continue using the locally cached verified rules below or open the official Income Tax e-Filing portal directly."
          onRetry={handleRetrySync}
          retryLabel="Retry portal check"
          retryCount={retryCount}
          fallbackContent={
            <p style={{ marginTop: '0.75rem' }}>
              <a
                className="dtax-link"
                href="https://www.incometax.gov.in/iec/foportal/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Open Official Income Tax e-Filing Portal <ExternalLink size={14} aria-hidden="true" />
              </a>
            </p>
          }
        />
      )}

      {!isServiceContentTranslated(language) && (
        <div className="dtax-banner dtax-banner--warning" role="status">
          <AlertTriangle size={20} aria-hidden="true" />
          <div>
            <UntranslatedBadge />
            <div>
              <strong>Language fallback active ({language}):</strong> {FALLBACK_NOTE} Rules with
              reviewed translations appear in {language}; any unverified or partial items fall back to
              English with an explicit notice.
            </div>
          </div>
        </div>
      )}

      <div className="dtax-banner dtax-banner--privacy" role="note">
        <ShieldAlert size={20} aria-hidden="true" />
        <div>
          <strong>Informational guidance only:</strong> {NON_FILING_DISCLAIMER}
        </div>
      </div>

      {/* Section 1: Tax-Year / Assessment-Year Switcher */}
      <section id="dtax-tax-year" className="dtax-section" aria-labelledby="dtax-taxyear-heading">
        <h2 id="dtax-taxyear-heading" className="dtax-section-title">
          1. Select Assessment Year / Tax Year (Annual Refresh)
        </h2>
        <p className="dtax-section-subtitle">
          Income-tax provisions and filing deadlines depend on the year income was earned. India
          transitions from the 1961 Act (&ldquo;Assessment Year&rdquo;) to the Income-tax Act, 2025
          (&ldquo;Tax Year&rdquo;) from 1 April 2026.
        </p>

        <div className="dtax-tablist" role="tablist" aria-label="Tax year and assessment year selector">
          {TAX_YEAR_OPTIONS.map((yr, idx) => {
            const selected = yr.id === activeTaxYearId;
            return (
              <button
                key={yr.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                className="dtax-tab"
                onClick={() => handleSelectTaxYearTab(yr.id)}
                onKeyDown={(e) => handleTaxYearTabKeyDown(e, idx)}
              >
                <span>{yr.label}</span>
                <span className={`dtax-badge dtax-badge--${yr.status}`}>
                  {STATUS_LABELS[yr.status] || yr.status}
                </span>
              </button>
            );
          })}
        </div>

        <div className="dtax-result-box" role="status" aria-live="polite">
          <h3 className="dtax-card-title">{activeTaxYearObj.label}</h3>
          <p>
            <strong>Governing Statute:</strong> {activeTaxYearObj.statute}
          </p>
          <p>{activeTaxYearObj.note}</p>
          <div className="dtax-meta">
            <span>
              <strong>Last verified:</strong> {activeTaxYearObj.lastVerifiedAt}
            </span>
            {safeHttpUrl(activeTaxYearObj.officialSourceUrl) && (
              <a
                className="dtax-link"
                href={safeHttpUrl(activeTaxYearObj.officialSourceUrl)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Verify active rules on official portal <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Tax Deduction vs Cash Benefit Distinction */}
      <section
        id="dtax-deduction-vs-cash"
        className="dtax-section"
        aria-labelledby="dtax-distinction-heading"
      >
        <h2 id="dtax-distinction-heading" className="dtax-section-title">
          2. Tax Deduction vs. Cash Benefit — Key Distinction
        </h2>
        <p className="dtax-section-subtitle">
          {isPlainLanguage
            ? TAX_DEDUCTION_VS_CASH_BENEFIT.plainLanguageSummary
            : TAX_DEDUCTION_VS_CASH_BENEFIT.summary}
        </p>

        <div className="dtax-table-wrap">
          <table className="dtax-table">
            <thead>
              <tr>
                <th scope="col">Comparison Point</th>
                <th scope="col">Income-Tax Deduction (80U / 80DD / 154 / 127)</th>
                <th scope="col">Cash Benefit / Pension / Allowance</th>
              </tr>
            </thead>
            <tbody>
              {TAX_DEDUCTION_VS_CASH_BENEFIT.comparisonRows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.dimension}</strong>
                  </td>
                  <td>{row.taxDeduction}</td>
                  <td>{row.cashBenefit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="dtax-actions" aria-label="Related Civic Help Setu services">
          <Link className="dtax-btn" to="/caregiver-benefits">
            <BookOpen size={16} aria-hidden="true" /> Explore Caregiver Cash Benefits
          </Link>
          <Link className="dtax-btn" to="/niramaya-guide">
            <Scale size={16} aria-hidden="true" /> Niramaya Health Insurance Guide
          </Link>
          <Link className="dtax-btn" to="/udid-journey-navigator">
            <FileCheck2 size={16} aria-hidden="true" /> UDID &amp; Disability Certificate Navigator
          </Link>
          <Link className="dtax-btn" to="/disability-benefit-simulator">
            <Calculator size={16} aria-hidden="true" /> Disability Benefit Journey Simulator
          </Link>
        </div>
      </section>

      {/* Section 3: Interactive Document & Eligibility Preparedness Check */}
      <section id="dtax-preparedness" className="dtax-section" aria-labelledby="dtax-prep-heading">
        <h2 id="dtax-prep-heading" className="dtax-section-title">
          3. Eligibility, Tax Regime &amp; Certificate Readiness Check
        </h2>
        <p className="dtax-section-subtitle">
          Uses coarse categories only—never enter PAN, Aadhaar, UDID numbers, or exact salary figures.
        </p>

        <form onSubmit={handlePreparednessSubmit} noValidate>
          <div className="dtax-grid">
            <div className="dtax-field">
              <label htmlFor="dtax-claim-role" className="dtax-label">
                Who has the certified disability? (Required)
              </label>
              <select
                id="dtax-claim-role"
                className="dtax-select"
                value={claimRole}
                onChange={(e) => setClaimRole(e.target.value)}
              >
                <option value="">-- Select claim role --</option>
                <option value="self_80u">Taxpayer themselves (Self — Sec 80U / 154)</option>
                <option value="dependant_80dd">
                  Wholly/mainly dependant family member (Dependant — Sec 80DD / 127)
                </option>
                <option value="unsure">Not sure yet</option>
              </select>
            </div>

            <div className="dtax-field">
              <label htmlFor="dtax-severity" className="dtax-label">
                Certified Disability Percentage (Required)
              </label>
              <select
                id="dtax-severity"
                className="dtax-select"
                value={disabilitySeverity}
                onChange={(e) => setDisabilitySeverity(e.target.value)}
              >
                <option value="">-- Select disability percentage --</option>
                <option value="benchmark_40_79">40% to 79% (Benchmark Disability)</option>
                <option value="severe_80_plus">80% or more (Severe Disability)</option>
                <option value="below_40">Below 40%</option>
                <option value="unsure">Pending medical board percentage</option>
              </select>
            </div>

            <div className="dtax-field">
              <label htmlFor="dtax-cert-status" className="dtax-label">
                Form 10-IA / Medical Certificate Status
              </label>
              <select
                id="dtax-cert-status"
                className="dtax-select"
                value={certificateStatus}
                onChange={(e) => setCertificateStatus(e.target.value)}
              >
                <option value="unsure">Not sure yet</option>
                <option value="form_10ia_valid">
                  Valid Form 10-IA / Rule 11A certificate held
                </option>
                <option value="udid_only_no_10ia">
                  Have UDID card only (need to check Form 10-IA particulars)
                </option>
                <option value="expired_temporary">
                  Temporary certificate passed reassessment/expiry date
                </option>
                <option value="none">No disability certificate yet</option>
              </select>
            </div>

            <div className="dtax-field">
              <label htmlFor="dtax-residency" className="dtax-label">
                Residential Status for Tax Year
              </label>
              <select
                id="dtax-residency"
                className="dtax-select"
                value={residentialStatus}
                onChange={(e) => setResidentialStatus(e.target.value)}
              >
                <option value="resident">Resident in India</option>
                <option value="non_resident">Non-Resident (NRI)</option>
                <option value="unsure">Unsure (need to verify Section 6 rules)</option>
              </select>
            </div>

            <div className="dtax-field">
              <label htmlFor="dtax-regime" className="dtax-label">
                Intended Tax Regime
              </label>
              <select
                id="dtax-regime"
                className="dtax-select"
                value={taxRegime}
                onChange={(e) => setTaxRegime(e.target.value)}
              >
                <option value="old_regime">Old / Opt-Out Regime</option>
                <option value="new_regime">New Tax Regime (Default u/s 115BAC)</option>
                <option value="unsure">Comparing Old vs New Regime</option>
              </select>
            </div>

            <div className="dtax-field">
              <label htmlFor="dtax-transport" className="dtax-label">
                Salaried PwD Transport Allowance (Rule 2BB)?
              </label>
              <select
                id="dtax-transport"
                className="dtax-select"
                value={salariedCommuteAllowance}
                onChange={(e) => setSalariedCommuteAllowance(e.target.value)}
              >
                <option value="no">No / Not applicable</option>
                <option value="yes">
                  Yes — salaried &amp; blind / deaf-mute / lower-limb orthopaedic disability
                </option>
              </select>
            </div>

            <div className="dtax-field">
              <label htmlFor="dtax-income-band" className="dtax-label">
                Taxable Liability Band (Optional — never shared in URLs)
              </label>
              <select
                id="dtax-income-band"
                className="dtax-select"
                value={incomeLiabilityBand}
                onChange={(e) => setIncomeLiabilityBand(e.target.value)}
              >
                <option value="unsure">Prefer not to specify</option>
                <option value="below_tax_threshold">
                  Already ₹0 tax payable (below exemption / Section 87A rebate)
                </option>
                <option value="taxable_slab">Income falls in a taxable slab</option>
              </select>
            </div>
          </div>

          <div className="dtax-actions">
            <button type="submit" className="dtax-btn dtax-btn--primary">
              <Calculator size={16} aria-hidden="true" /> Check Deduction &amp; Document Readiness
            </button>
          </div>
        </form>

        {prepValidationError && (
          <div className="dtax-alert" role="alert">
            {prepValidationError}
          </div>
        )}

        {prepResult && (
          <div className="dtax-result-box" role="status" aria-live="polite">
            <h3 className="dtax-card-title">{prepResult.headline}</h3>
            <p>{prepResult.explanation}</p>
            {prepResult.statutoryProvision && (
              <p>
                <strong>Statutory provision:</strong> {prepResult.statutoryProvision}
              </p>
            )}
            {prepResult.flatDeductionLimit && (
              <p>
                <strong>Statutory cap:</strong> {prepResult.flatDeductionLimit}
              </p>
            )}
            {prepResult.transportAllowanceNote && (
              <p>
                <strong>Transport allowance note:</strong> {prepResult.transportAllowanceNote}
              </p>
            )}
            {prepResult.cashBenefitReminder && (
              <p>
                <strong>Deduction vs cash benefit:</strong> {prepResult.cashBenefitReminder}
              </p>
            )}
            {prepResult.caveats.length > 0 && (
              <>
                <strong>Key caveats:</strong>
                <ul className="dtax-caveat-list">
                  {prepResult.caveats.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </>
            )}
            {prepResult.nextSteps.length > 0 && (
              <>
                <strong>Next preparation steps:</strong>
                <ul className="dtax-caveat-list">
                  {prepResult.nextSteps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </>
            )}
            <p className="dtax-meta">{prepResult.disclaimer}</p>
          </div>
        )}
      </section>

      {/* Section 4: Structured Tax Rules, Form 10-IA & Official Citations */}
      <section id="dtax-rules" className="dtax-section" aria-labelledby="dtax-rules-heading">
        <h2 id="dtax-rules-heading" className="dtax-section-title">
          4. Verified Statutory Provisions, Forms &amp; Source Provenance ({filteredRules.length})
        </h2>
        <p className="dtax-section-subtitle">
          Every rule lists its issuing authority, official source URL, effective/publication date,
          jurisdiction, and last-verified date. Unverified, expired, paused, or stale records are
          transparently labeled.
        </p>

        <div className="dtax-grid" role="search" aria-label="Filter tax rules and jurisdictions">
          <div className="dtax-field">
            <label htmlFor="dtax-filter-year" className="dtax-label">
              Filter by Tax / Assessment Year
            </label>
            <select
              id="dtax-filter-year"
              className="dtax-select"
              value={taxYearFilter}
              onChange={(e) => setTaxYearFilter(e.target.value)}
            >
              <option value="all">All tax years</option>
              {TAX_YEAR_OPTIONS.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.label}
                </option>
              ))}
            </select>
          </div>

          <div className="dtax-field">
            <label htmlFor="dtax-filter-category" className="dtax-label">
              Rule Topic
            </label>
            <select
              id="dtax-filter-category"
              className="dtax-select"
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

          <div className="dtax-field">
            <label htmlFor="dtax-filter-status" className="dtax-label">
              Verification Status
            </label>
            <select
              id="dtax-filter-status"
              className="dtax-select"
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

          <div className="dtax-field">
            <label htmlFor="dtax-filter-state" className="dtax-label">
              State / UT Jurisdiction
            </label>
            <select
              id="dtax-filter-state"
              className="dtax-select"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
            >
              <option value="all">All India / Central</option>
              {INDIAN_STATES_AND_UTS.map((stateName) => (
                <option key={stateName} value={stateName}>
                  {stateName}
                </option>
              ))}
            </select>
          </div>

          <div className="dtax-field">
            <label htmlFor="dtax-filter-query" className="dtax-label">
              Search Provisions &amp; Forms
            </label>
            <input
              id="dtax-filter-query"
              type="search"
              className="dtax-input"
              placeholder="e.g. 80U, 80DD, 10-IA, 154, Rule 2BB"
              value={queryFilter}
              onChange={(e) => handleQueryChange(e.target.value)}
            />
          </div>
        </div>

        {searchPrivacyAlert && (
          <div className="dtax-alert" role="alert">
            {searchPrivacyAlert}
          </div>
        )}

        <div className="dtax-actions">
          <button type="button" className="dtax-btn" onClick={handleResetFilters}>
            <RotateCcw size={16} aria-hidden="true" /> Reset filters
          </button>
          <button type="button" className="dtax-btn" onClick={handleShareSafeLink}>
            <Share2 size={16} aria-hidden="true" /> Share safe link
          </button>
        </div>

        {shareFeedback && (
          <p className="dtax-meta" role="status" aria-live="polite">
            {shareFeedback}
          </p>
        )}

        {filteredRules.length === 0 ? (
          <EmptyState
            title="No matching disability tax rules found"
            message="Try clearing your search term or resetting tax-year, status, or jurisdiction filters."
            actionLabel="Reset all filters"
            onAction={handleResetFilters}
          />
        ) : (
          <div className="dtax-cards" style={{ marginTop: '1rem' }}>
            {filteredRules.map((rule) => {
              const effective = getEffectiveTaxRuleState(rule, referenceDate);
              const localized = getLocalizedTaxContent(rule, language);
              const safeUrl = safeHttpUrl(rule.officialSourceUrl);
              return (
                <article key={rule.id} className="dtax-card">
                  <div className="dtax-card-header">
                    <h3 className="dtax-card-title">{localized.title}</h3>
                    <div className="dtax-badges">
                      <span className={`dtax-badge dtax-badge--${effective.effectiveLabel}`}>
                        {STATUS_LABELS[effective.effectiveLabel] || effective.effectiveLabel}
                      </span>
                      {rule.assessmentYearFlag?.isAssessmentYearSensitive && (
                        <span className="dtax-badge dtax-badge--tax-year">
                          Assessment-year refresh
                        </span>
                      )}
                    </div>
                  </div>

                  <p>
                    <strong>Provision:</strong> {rule.statutoryProvision}
                  </p>
                  <p>{isPlainLanguage ? localized.plainLanguage : rule.summary}</p>

                  {localized.isFallback && (
                    <p className="dtax-meta">
                      <em>{localized.fallbackNotice}</em>
                    </p>
                  )}

                  {effective.transparencyNotice && (
                    <p className="dtax-meta">
                      <strong>Status notice:</strong> {effective.transparencyNotice}
                    </p>
                  )}

                  {Array.isArray(rule.caveats) && rule.caveats.length > 0 && (
                    <ul className="dtax-caveat-list">
                      {rule.caveats.map((cav) => (
                        <li key={cav}>{cav}</li>
                      ))}
                    </ul>
                  )}

                  <div className="dtax-meta">
                    <span>
                      <strong>Issuing authority:</strong> {rule.issuingAuthority}
                    </span>
                    <span>
                      <strong>Jurisdiction:</strong>{' '}
                      {rule.jurisdiction.level === 'national'
                        ? 'All India (Central Statute)'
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
                    {rule.assessmentYearFlag?.refreshNote && (
                      <span>
                        <strong>Annual refresh note:</strong> {rule.assessmentYearFlag.refreshNote}
                      </span>
                    )}
                    {safeUrl && (
                      <a
                        className="dtax-link"
                        href={safeUrl}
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
      </section>

      {/* Section 5: Worked Numerical Examples with Caveats */}
      <section id="dtax-examples" className="dtax-section" aria-labelledby="dtax-examples-heading">
        <h2 id="dtax-examples-heading" className="dtax-section-title">
          5. Illustrative Examples with Caveats
        </h2>
        <p className="dtax-section-subtitle">
          These illustrations show how flat deductions interact with marginal tax slabs, New vs Old
          Regimes, and zero-tax income thresholds. Always verify your own computation on
          incometax.gov.in.
        </p>

        <div className="dtax-cards">
          {WORKED_TAX_EXAMPLES.map((ex) => (
            <article key={ex.id} className="dtax-card">
              <h3 className="dtax-card-title">{ex.title}</h3>
              <p>
                <strong>Provision:</strong> {ex.provision}
              </p>
              <p>
                <strong>Scenario:</strong> {ex.scenario}
              </p>
              <p>
                <strong>Illustration:</strong> {ex.illustration}
              </p>
              <div>
                <strong>Caveats:</strong>
                <ul className="dtax-caveat-list">
                  {ex.caveats.map((cav) => (
                    <li key={cav}>{cav}</li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Section 6: Filing Document Preparation Checklist */}
      <section id="dtax-checklist" className="dtax-section" aria-labelledby="dtax-checklist-heading">
        <h2 id="dtax-checklist-heading" className="dtax-section-title">
          6. Filing Document Preparation Checklist ({completedChecklistCount} of{' '}
          {TAX_FILING_CHECKLIST_ITEMS.length} ready)
        </h2>
        <p className="dtax-section-subtitle">
          Review these items before opening your ITR form. Ticks stay in memory for this session
          unless you explicitly opt into local device storage below.
        </p>

        <ul className="dtax-checklist">
          {TAX_FILING_CHECKLIST_ITEMS.map((item) => {
            const checked = Boolean(prepState.completedChecklist?.[item.id]);
            return (
              <li key={item.id} className="dtax-checklist-item">
                <input
                  id={`dtax-check-${item.id}`}
                  type="checkbox"
                  className="dtax-checkbox"
                  checked={checked}
                  onChange={() => handleToggleChecklistItem(item.id)}
                />
                <label htmlFor={`dtax-check-${item.id}`}>
                  <strong>{item.step}</strong>
                  {item.required ? ' (Required)' : ' (If applicable)'}
                  <div>{item.detail}</div>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Section 7: Jurisdiction-Aware Medical Certification & Tax Facilitation */}
      <section
        id="dtax-jurisdiction"
        className="dtax-section"
        aria-labelledby="dtax-jurisdiction-heading"
      >
        <h2 id="dtax-jurisdiction-heading" className="dtax-section-title">
          7. Central Portal &amp; State/UT Certification Facilitation ({filteredSupportCenters.length})
        </h2>
        <p className="dtax-section-subtitle">
          Income-tax deductions apply uniformly across India under Central law, while underlying
          Government hospital Medical Boards are State/UT routed. Unverified regional schedules are
          clearly marked <em>Awaiting verification</em> or <em>Unavailable</em>.
        </p>

        <div className="dtax-cards">
          {filteredSupportCenters.map((rec) => {
            const effective = getEffectiveTaxRuleState(rec, referenceDate);
            const portalLink = safeHttpUrl(rec.portalUrl || rec.officialSourceUrl);
            return (
              <article key={rec.id} className="dtax-card">
                <div className="dtax-card-header">
                  <h3 className="dtax-card-title">{rec.title}</h3>
                  <span className={`dtax-badge dtax-badge--${effective.effectiveLabel}`}>
                    {STATUS_LABELS[effective.effectiveLabel] || effective.effectiveLabel}
                  </span>
                </div>
                <p>{rec.plainLanguage}</p>
                <p>
                  <strong>Route / Official Info:</strong> {rec.contactSummary}
                </p>
                <div className="dtax-meta">
                  <span>
                    <strong>Authority:</strong> {rec.issuingAuthority}
                  </span>
                  <span>
                    <strong>Last verified:</strong> {rec.lastVerifiedAt}
                  </span>
                  {portalLink && (
                    <a
                      className="dtax-link"
                      href={portalLink}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open official portal <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 8: Privacy-Safe Local Prep Notes & Assessment-Year Refresh Reminder */}
      <section id="dtax-notes" className="dtax-section" aria-labelledby="dtax-notes-heading">
        <h2 id="dtax-notes-heading" className="dtax-section-title">
          8. Privacy-Safe Local Preparation Notes
        </h2>
        <p className="dtax-section-subtitle">{PRIVATE_TAX_DATA_NOTICE}</p>

        <div className="dtax-consent-row">
          <input
            id="dtax-storage-consent"
            type="checkbox"
            className="dtax-checkbox"
            checked={Boolean(prepState.consentGranted)}
            onChange={(e) => handleToggleConsent(e.target.checked)}
          />
          <label htmlFor="dtax-storage-consent">
            <strong>Save my checklist &amp; preparation notes locally in this browser</strong>{' '}
            (optional, explicit consent required; unchecking deletes stored notes immediately).
          </label>
        </div>

        <form onSubmit={handleSaveNotes}>
          <div className="dtax-grid">
            <div className="dtax-field">
              <label htmlFor="dtax-prep-stage" className="dtax-label">
                Filing Preparation Stage
              </label>
              <select
                id="dtax-prep-stage"
                className="dtax-select"
                value={prepState.filingStage}
                onChange={(e) =>
                  setPrepState((prev) => ({ ...prev, filingStage: e.target.value }))
                }
              >
                {TAX_FILING_PREP_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {PREP_STAGE_LABELS[st] || st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="dtax-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="dtax-private-note" className="dtax-label">
              Private Notes (do NOT enter PAN, Aadhaar, UDID numbers, IFSC/bank details, phone, or
              email)
            </label>
            <textarea
              id="dtax-private-note"
              className="dtax-textarea"
              value={prepState.note}
              onChange={(e) => setPrepState((prev) => ({ ...prev, note: e.target.value }))}
              placeholder="Example: Form 10-IA valid until 2028; compare Old vs New Regime in July using Form 16."
            />
          </div>

          <div className="dtax-actions">
            <button type="submit" className="dtax-btn dtax-btn--primary">
              <CheckCircle2 size={16} aria-hidden="true" /> Save local notes
            </button>
            <button type="button" className="dtax-btn" onClick={handleExportNotes}>
              <Download size={16} aria-hidden="true" /> Export JSON
            </button>
            <button
              type="button"
              className="dtax-btn dtax-btn--danger"
              onClick={handleDeleteNotes}
            >
              <Trash2 size={16} aria-hidden="true" /> Delete all local notes
            </button>
          </div>
        </form>

        {noteError && (
          <div className="dtax-alert" role="alert">
            {noteError}
          </div>
        )}

        {noteAnnouncement && (
          <p className="dtax-meta" role="status" aria-live="polite">
            {noteAnnouncement}
          </p>
        )}

        <details style={{ marginTop: '1rem' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
            Annual Assessment-Year Verification Schedule (Maintainers &amp; Taxpayers)
          </summary>
          <ul className="dtax-caveat-list">
            {ANNUAL_REFRESH_CHECKLIST.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </details>
      </section>
    </main>
  );
}
