/**
 * @file ChildProtectionServiceReferral.jsx
 * @description Comprehensive, jurisdiction-aware, accessible interactive directory
 * for Child Protection Service Referral and Case-Safe Follow-Up (Issues #6859 & #6879).
 *
 * Scope boundary: Information and navigation aid only — NOT a government service,
 * legal determination, emergency dispatch system, or mandatory-reporting ruling.
 * Privacy: Session-only in-memory React state (no cookies, no localStorage/sessionStorage,
 * no backend requests, no telemetry). Enforces JJ Act Sec 74 child-identity redaction.
 */

import { Component, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AUTHORITIES_MATRIX,
  BASELINE_ISSUE_ID,
  CHECKLIST_GROUPS,
  DEFAULT_REFERENCE_DATE,
  FEATURE_TITLE,
  FRESHNESS_STATUSES,
  ISSUE_ID,
  JURISDICTION_PROFILES,
  LOCAL_BODY_SETTINGS,
  PROCESS_STAGES,
  REFERRAL_CATEGORIES,
  REPO_ISSUE_REPORT_URL,
  SOURCE_CATALOG,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import {
  buildIssueReportTemplate,
  buildPreparationPacket,
  buildPublicSafePreview,
  computeChecklistProgress,
  filterChecklistGroups,
  filterSources,
  filterStatuses,
  getEnrichedSources,
  resolveJurisdictionRouting,
  validateWorkflowInputs,
} from './engine.js';
import { safeOfficialHttpsUrl } from './privacy.js';
import './workspace.css';

const STEPS = [
  { id: 'jurisdiction', short: 'Jurisdiction', title: 'Jurisdiction & Referral Pathway' },
  { id: 'authorities', short: 'Authorities', title: 'Authority & Escalation Matrix' },
  { id: 'checklist', short: 'Checklist', title: 'Case-Safe Preparation Checklist' },
  { id: 'stages', short: 'Stages & Status', title: 'Process Stages & Status Decoder' },
  { id: 'sources', short: 'Sources', title: 'Official Sources & Freshness Audit' },
  { id: 'packet', short: 'Follow-Up & Report', title: 'Case-Safe Follow-Up Packet & Error Report' },
];

const INITIAL_VALUES = {
  profileId: 'mh-state',
  localBodySettingId: 'urban-municipal',
  categoryId: 'care-protection',
  stageId: 'jurisdiction-check',
  maskedReference: '',
  lastContactDate: '',
  localDistrictNote: '',
  nonIdentifyingSummary: '',
};

const AUTHORITY_TIERS = ['All', ...AUTHORITIES_MATRIX.map((entry) => entry.level)];
const SOURCE_LEVELS = ['all', 'Local / Field', 'District', 'State / UT', 'Central / National'];

function readInitialOnline() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}

class WorkspaceErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="cpsr-root" role="alert">
          <div className="cpsr-banner cpsr-banner--alert">
            <p className="cpsr-banner-title">Unable to display the referral directory right now</p>
            <p>
              If a child is in immediate danger, call <strong>112</strong> or <strong>1098</strong> directly.
              Verify official information on{' '}
              <a className="cpsr-source-link" href="https://missionvatsalya.wcd.gov.in/" target="_blank" rel="noopener noreferrer">
                missionvatsalya.wcd.gov.in
              </a>
              .
            </p>
            <div className="cpsr-actions">
              <button
                type="button"
                className="cpsr-btn"
                onClick={() => this.setState({ hasError: false })}
              >
                Try loading again
              </button>
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function FreshnessBadge({ freshness }) {
  const tone = freshness?.meta?.tone || 'muted';
  const label = freshness?.meta?.label || 'Unverified';
  return (
    <span className={`cpsr-badge cpsr-badge--${tone}`} title={freshness?.meta?.description || ''}>
      {label}
    </span>
  );
}

function SourceCard({ source }) {
  const freshness = source.freshness;
  const safeHref = freshness?.safeUrl || safeOfficialHttpsUrl(source.url);
  const safeReplacement = freshness?.safeReplacementUrl || safeOfficialHttpsUrl(source.replacementUrl);

  return (
    <article className="cpsr-card" data-source-id={source.id}>
      <div className="cpsr-source-card-header">
        <h4>{source.name}</h4>
        <FreshnessBadge freshness={freshness} />
      </div>
      <p>{source.summary}</p>
      <ul className="cpsr-meta-list">
        <li><strong>Issuing authority:</strong> {source.issuingAuthority}</li>
        <li><strong>Tier / Geography:</strong> {source.level} · {source.applicableGeography}</li>
        <li><strong>Rule / Notice version:</strong> {source.ruleVersion}</li>
        <li>
          <strong>Last verified:</strong> {source.lastVerified || 'Not recorded'}
          {freshness?.ageDays !== null && freshness?.ageDays !== undefined
            ? ` (${freshness.ageDays} days before reference date)`
            : ''}
          {freshness?.degradedByAge ? ' — automatically downgraded by age' : ''}
        </li>
      </ul>
      {source.gapNote ? (
        <div className="cpsr-banner cpsr-banner--warn" role="note">
          <p className="cpsr-banner-title">Transparency note</p>
          <p>{source.gapNote}</p>
        </div>
      ) : null}
      <div className="cpsr-actions">
        {safeHref ? (
          <a
            className="cpsr-source-link"
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open official source ({new URL(safeHref).hostname})
          </a>
        ) : (
          <span className="cpsr-help">
            No verified HTTPS URL stored (insecure HTTP or shifting directory links are intentionally withheld).
          </span>
        )}
        {safeReplacement ? (
          <a
            className="cpsr-source-link"
            href={safeReplacement}
            target="_blank"
            rel="noopener noreferrer"
          >
            Current replacement ({new URL(safeReplacement).hostname})
          </a>
        ) : null}
      </div>
    </article>
  );
}

function ChildProtectionServiceReferralInner({
  embedded = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialLoading = false,
  initialError = '',
}) {
  const idPrefix = useId();
  const tabRefs = useRef([]);
  const loadingTimerRef = useRef(null);

  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [values, setValues] = useState(INITIAL_VALUES);
  const [checkedMap, setCheckedMap] = useState({});
  const [authorityTierFilter, setAuthorityTierFilter] = useState('All');
  const [checklistQuery, setChecklistQuery] = useState('');
  const [checklistLevel, setChecklistLevel] = useState('All');
  const [statusQuery, setStatusQuery] = useState('');
  const [sourceQuery, setSourceQuery] = useState('');
  const [sourceStatusFilter, setSourceStatusFilter] = useState('all');
  const [sourceLevelFilter, setSourceLevelFilter] = useState('all');

  const [validationState, setValidationState] = useState({ fieldErrors: {}, privacyWarnings: [] });
  const [generatedPacket, setGeneratedPacket] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [runtimeError, setRuntimeError] = useState(initialError);
  const [isLoadingSources, setIsLoadingSources] = useState(initialLoading);
  const [isOnline, setIsOnline] = useState(readInitialOnline);

  const [reportSourceId, setReportSourceId] = useState('karnataka-dwcd-https');
  const [reportIssueType, setReportIssueType] = useState('outdated');
  const [reportDetails, setReportDetails] = useState('');
  const [reportReplacementUrl, setReportReplacementUrl] = useState('');
  const [reportMessage, setReportMessage] = useState('');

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

  useEffect(() => {
    return () => {
      if (loadingTimerRef.current) {
        clearTimeout(loadingTimerRef.current);
      }
    };
  }, []);

  const enrichedSources = useMemo(
    () => getEnrichedSources(referenceDate),
    [referenceDate],
  );

  const routing = useMemo(
    () =>
      resolveJurisdictionRouting({
        profileId: values.profileId,
        localBodySettingId: values.localBodySettingId,
        categoryId: values.categoryId,
        referenceDate,
      }),
    [values.profileId, values.localBodySettingId, values.categoryId, referenceDate],
  );

  const visibleAuthorities = useMemo(
    () =>
      authorityTierFilter === 'All'
        ? AUTHORITIES_MATRIX
        : AUTHORITIES_MATRIX.filter((entry) => entry.level === authorityTierFilter),
    [authorityTierFilter],
  );

  const checklistProgress = useMemo(
    () => computeChecklistProgress(CHECKLIST_GROUPS, checkedMap),
    [checkedMap],
  );

  const filteredChecklist = useMemo(
    () => filterChecklistGroups(CHECKLIST_GROUPS, { query: checklistQuery, level: checklistLevel }),
    [checklistQuery, checklistLevel],
  );

  const filteredStatuses = useMemo(
    () => filterStatuses(STATUS_EXPLANATIONS, statusQuery),
    [statusQuery],
  );

  const filteredSources = useMemo(
    () =>
      filterSources(enrichedSources, {
        query: sourceQuery,
        status: sourceStatusFilter,
        level: sourceLevelFilter,
      }),
    [enrichedSources, sourceQuery, sourceStatusFilter, sourceLevelFilter],
  );

  const publicSafePreview = useMemo(
    () => buildPublicSafePreview(values, routing, checkedMap),
    [values, routing, checkedMap],
  );

  const reportTemplate = useMemo(
    () =>
      buildIssueReportTemplate({
        sourceId: reportSourceId,
        issueType: reportIssueType,
        details: reportDetails,
        replacementUrl: reportReplacementUrl,
        referenceDate,
      }),
    [reportSourceId, reportIssueType, reportDetails, reportReplacementUrl, referenceDate],
  );

  const livePrivacyCheck = useMemo(
    () => validateWorkflowInputs(values, referenceDate).privacyWarnings,
    [values, referenceDate],
  );

  const updateField = (field, nextValue) => {
    setValues((current) => ({ ...current, [field]: nextValue }));
    setGeneratedPacket('');
    setStatusMessage('');
    setRuntimeError('');
    setValidationState((current) => {
      if (!current.fieldErrors[field]) return current;
      const nextErrors = { ...current.fieldErrors };
      delete nextErrors[field];
      return { ...current, fieldErrors: nextErrors };
    });
  };

  const toggleChecklistItem = (itemId) => {
    setCheckedMap((current) => ({ ...current, [itemId]: !current[itemId] }));
  };

  const focusStep = (nextIndex) => {
    const bounded = (nextIndex + STEPS.length) % STEPS.length;
    setActiveStepIndex(bounded);
    const el = tabRefs.current[bounded];
    if (el && typeof el.focus === 'function') {
      el.focus();
    }
  };

  const handleTabKeyDown = (event, index) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusStep(index + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusStep(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusStep(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusStep(STEPS.length - 1);
    }
  };

  const handleRecheckFreshness = () => {
    setIsLoadingSources(true);
    setRuntimeError('');
    setStatusMessage('Re-evaluating source freshness against the local catalog...');
    if (loadingTimerRef.current) clearTimeout(loadingTimerRef.current);
    loadingTimerRef.current = setTimeout(() => {
      setIsLoadingSources(false);
      setStatusMessage(
        `Evaluated ${enrichedSources.length} catalog entries locally against reference date ${referenceDate}. No external server was queried.`,
      );
    }, 120);
  };

  const handleGeneratePacket = (event) => {
    event.preventDefault();
    setRuntimeError('');
    const result = validateWorkflowInputs(values, referenceDate);
    setValidationState(result);
    if (!result.isValid) {
      setGeneratedPacket('');
      setStatusMessage('Please fix the highlighted validation errors before generating your packet.');
      return;
    }
    const packet = buildPreparationPacket(values, checkedMap, routing, referenceDate);
    setGeneratedPacket(packet);
    setStatusMessage(
      result.privacyWarnings.length > 0
        ? `Session-only packet generated with ${result.privacyWarnings.length} redaction warning(s). Sensitive patterns were masked.`
        : `Session-only packet generated (${checklistProgress.completed}/${checklistProgress.total} checklist items completed).`,
    );
  };

  const handleResetAll = () => {
    setValues(INITIAL_VALUES);
    setCheckedMap({});
    setValidationState({ fieldErrors: {}, privacyWarnings: [] });
    setGeneratedPacket('');
    setRuntimeError('');
    setStatusMessage('All session-only inputs and checklist selections have been cleared.');
  };

  const handleCopyText = async (text, onStatus, label) => {
    if (!text) return;
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(text);
      onStatus(`${label} copied to clipboard.`);
    } catch {
      onStatus(`Clipboard unavailable. Please select and copy the ${label.toLowerCase()} manually.`);
    }
  };

  const handleDownloadPacket = () => {
    if (!generatedPacket) return;
    try {
      const blob = new Blob([generatedPacket], { type: 'text/plain;charset=utf-8' });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = 'child-protection-case-safe-followup.txt';
      link.click();
      URL.revokeObjectURL(objectUrl);
      setStatusMessage('Downloaded redacted session-only follow-up packet (.txt).');
    } catch {
      setRuntimeError('Download unavailable in this browser context. Copy or print the packet text instead.');
    }
  };

  const HeadingTag = embedded ? 'h2' : 'h1';
  const activeStep = STEPS[activeStepIndex];

  return (
    <div className={`cpsr-root${embedded ? ' cpsr-root--embedded' : ''}`}>
      {!embedded ? (
        <a className="cpsr-skip-link" href={`#${idPrefix}-panel`}>
          Skip to directory workflow
        </a>
      ) : null}

      <header className="cpsr-hero">
        <p className="cpsr-eyebrow">
          Civic Navigation Aid · Issues #{BASELINE_ISSUE_ID} &amp; #{ISSUE_ID} · Verified {referenceDate}
        </p>
        <HeadingTag className="cpsr-title">{FEATURE_TITLE}</HeadingTag>
        <p className="cpsr-subtitle">
          Jurisdiction-aware guidance across central, state/UT, district, and local-body child protection authorities,
          official process stages, source freshness checks, and case-safe follow-up preparation.
        </p>

        <div className="cpsr-banner cpsr-banner--alert" role="note" aria-label="Emergency help and scope boundary">
          <p className="cpsr-banner-title">
            Emergency first — Civic Help Setu is <strong>not</strong> a government service or emergency dispatch system
          </p>
          <p>
            This directory is an information and navigation aid only — not a legal determination, mandatory-reporting ruling,
            or guarantee of eligibility or outcome. If a child is in immediate danger, contact official emergency services first.
          </p>
          <div className="cpsr-helpline-strip">
            <a className="cpsr-helpline-chip" href="tel:112">Emergency: 112 (ERSS)</a>
            <a className="cpsr-helpline-chip" href="tel:1098">Child Helpline: 1098</a>
            <a
              className="cpsr-helpline-chip"
              href="https://missionvatsalya.wcd.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Mission Vatsalya Portal
            </a>
            <a
              className="cpsr-helpline-chip"
              href="https://cybercrime.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Online Harm: cybercrime.gov.in
            </a>
          </div>
        </div>

        <div className="cpsr-banner cpsr-banner--info" role="note">
          <p className="cpsr-banner-title">Storage disclosure &amp; JJ Act Section 74 child-data protection</p>
          <p>
            All inputs stay strictly in temporary browser memory for this session only: <strong>no server uploads, no cookies,
            no localStorage/sessionStorage, and no analytics</strong>. Never enter a child’s name, photo, school, address,
            Aadhaar, PAN, phone number, or incident narrative here.
          </p>
        </div>
      </header>

      {!isOnline ? (
        <div className="cpsr-banner cpsr-banner--warn" role="status">
          <p className="cpsr-banner-title">Offline mode detected</p>
          <p>
            You can continue using the local jurisdiction guide, checklists, and redacted packet builder offline.
            External official government links require an internet connection to re-verify live updates.
          </p>
        </div>
      ) : null}

      {runtimeError ? (
        <div className="cpsr-banner cpsr-banner--alert" role="alert">
          <p className="cpsr-banner-title">Action error</p>
          <p>{runtimeError}</p>
          <div className="cpsr-actions">
            <button type="button" className="cpsr-btn" onClick={() => setRuntimeError('')}>
              Dismiss error
            </button>
          </div>
        </div>
      ) : null}

      <nav aria-label="Directory workflow steps">
        <div className="cpsr-tablist" role="tablist" aria-label="Workflow sections">
          {STEPS.map((step, index) => (
            <button
              key={step.id}
              ref={(node) => { tabRefs.current[index] = node; }}
              id={`${idPrefix}-tab-${step.id}`}
              type="button"
              role="tab"
              aria-selected={activeStepIndex === index}
              aria-controls={`${idPrefix}-panel`}
              tabIndex={activeStepIndex === index ? 0 : -1}
              className="cpsr-tab"
              onClick={() => setActiveStepIndex(index)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              <span className="cpsr-tab-index">Step {index + 1}</span>
              <span className="cpsr-tab-label">{step.short}</span>
            </button>
          ))}
        </div>
      </nav>

      <main
        id={`${idPrefix}-panel`}
        className="cpsr-panel"
        role="tabpanel"
        aria-labelledby={`${idPrefix}-tab-${activeStep.id}`}
        tabIndex={-1}
      >
        <h3 className="cpsr-panel-heading">
          Step {activeStepIndex + 1}: {activeStep.title}
        </h3>

        {activeStep.id === 'jurisdiction' ? (
          <div>
            <p className="cpsr-panel-intro">
              Child protection procedures, committees, and portal links vary across Central, State/UT, District, and
              local-body settings. Select the closest match below — rules from one state are never applied universally.
            </p>

            <div className="cpsr-grid cpsr-grid--three">
              <div className="cpsr-field">
                <label htmlFor={`${idPrefix}-profile`}>State / UT / Central profile</label>
                <select
                  id={`${idPrefix}-profile`}
                  value={values.profileId}
                  onChange={(e) => updateField('profileId', e.target.value)}
                >
                  {JURISDICTION_PROFILES.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.stateName}
                    </option>
                  ))}
                </select>
                <span className="cpsr-help">Use “Other State / UT / District” if yours is not pre-loaded.</span>
              </div>

              <div className="cpsr-field">
                <label htmlFor={`${idPrefix}-local-body`}>Local-body / setting</label>
                <select
                  id={`${idPrefix}-local-body`}
                  value={values.localBodySettingId}
                  onChange={(e) => updateField('localBodySettingId', e.target.value)}
                >
                  {LOCAL_BODY_SETTINGS.map((setting) => (
                    <option key={setting.id} value={setting.id}>
                      {setting.label}
                    </option>
                  ))}
                </select>
                <span className="cpsr-help">Distinguishes municipal ward, rural panchayat, transit, school, and online paths.</span>
              </div>

              <div className="cpsr-field">
                <label htmlFor={`${idPrefix}-category`}>Referral situation (non-graphic)</label>
                <select
                  id={`${idPrefix}-category`}
                  value={values.categoryId}
                  onChange={(e) => updateField('categoryId', e.target.value)}
                >
                  {REFERRAL_CATEGORIES.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label}
                    </option>
                  ))}
                </select>
                <span className="cpsr-help">Choose the closest route — never describe what happened to a child here.</span>
              </div>
            </div>

            {routing.alerts.map((alert) => (
              <div
                key={alert.id}
                className={`cpsr-banner cpsr-banner--${alert.severity === 'alert' ? 'alert' : alert.severity === 'info' ? 'info' : 'warn'}`}
                role={alert.severity === 'alert' ? 'alert' : 'note'}
              >
                <p className="cpsr-banner-title">{alert.title}</p>
                <p>{alert.body}</p>
              </div>
            ))}

            <div className="cpsr-grid cpsr-grid--two">
              <section className="cpsr-card cpsr-card--alt" aria-label="Recommended official pathway">
                <div className="cpsr-source-card-header">
                  <h4>Resolved Pathway: {routing.profile.stateName}</h4>
                  <FreshnessBadge
                    freshness={{
                      meta: FRESHNESS_STATUSES[routing.profile.verificationStatus] || FRESHNESS_STATUSES.unverified,
                    }}
                  />
                </div>
                <p><strong>Authority chain:</strong> {routing.category.primaryPath}</p>
                <p>{routing.category.decisionPrompt}</p>
                <ul className="cpsr-meta-list">
                  <li><strong>Tier coverage:</strong> {routing.profile.tierCoverage}</li>
                  <li><strong>State nodal body:</strong> {routing.profile.stateDepartment}</li>
                  <li><strong>Local-body contact tier:</strong> {routing.localSetting.localAuthority}</li>
                  <li><strong>Helpline note:</strong> {routing.profile.helplineNote}</li>
                </ul>
              </section>

              <section className="cpsr-card cpsr-card--alt" aria-label="Local variation and statutory references">
                <h4>Local-Body Guidance &amp; Statutory Caveats</h4>
                <p>{routing.localSetting.guidance}</p>
                <p><strong>State commission note:</strong> {routing.profile.stateCommissionNote}</p>
                <p><strong>Local coordination:</strong> {routing.profile.localBodyNote}</p>
                <ul className="cpsr-meta-list">
                  {routing.category.statutoryRefs.map((ref) => (
                    <li key={ref}><strong>Reference:</strong> {ref}</li>
                  ))}
                  {routing.category.caveats.map((caveat) => (
                    <li key={caveat}><strong>Caveat:</strong> {caveat}</li>
                  ))}
                </ul>
              </section>
            </div>

            <h4 style={{ marginTop: '1.1rem', marginBottom: '0.5rem' }}>
              Official sources &amp; freshness indicators for this selection ({routing.sources.length})
            </h4>
            <div className="cpsr-grid cpsr-grid--two">
              {routing.sources.map((source) => (
                <SourceCard key={source.id} source={source} />
              ))}
            </div>
          </div>
        ) : null}

        {activeStep.id === 'authorities' ? (
          <div>
            <p className="cpsr-panel-intro">
              Use the ordered authority matrix below to identify which public tier holds responsibility and when to
              escalate safely. Never skip emergency help (112/1098) when immediate safety is at stake.
            </p>
            <div className="cpsr-actions" role="group" aria-label="Filter authorities by government tier">
              {AUTHORITY_TIERS.map((tier) => (
                <button
                  key={tier}
                  type="button"
                  className="cpsr-btn"
                  aria-pressed={authorityTierFilter === tier}
                  onClick={() => setAuthorityTierFilter(tier)}
                >
                  {tier}
                </button>
              ))}
            </div>

            <div className="cpsr-grid">
              {visibleAuthorities.map((entry) => (
                <article key={entry.level} className="cpsr-card">
                  <h4>{entry.level} — {entry.body}</h4>
                  <p><strong>Statutory / public role:</strong> {entry.role}</p>
                  <p><strong>Escalate upward when:</strong> {entry.escalationTrigger}</p>
                  <ul className="cpsr-meta-list">
                    {entry.sourceIds.map((srcId) => {
                      const src = enrichedSources.find((item) => item.id === srcId);
                      if (!src) return null;
                      return (
                        <li key={src.id}>
                          <FreshnessBadge freshness={src.freshness} />{' '}
                          {src.freshness.safeUrl ? (
                            <a className="cpsr-source-link" href={src.freshness.safeUrl} target="_blank" rel="noopener noreferrer">
                              {src.name}
                            </a>
                          ) : (
                            <span>{src.name} (no verified HTTPS link stored)</span>
                          )}{' '}
                          <span>· Verified {src.lastVerified || 'unknown'}</span>
                        </li>
                      );
                    })}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        ) : null}

        {activeStep.id === 'checklist' ? (
          <div>
            <p className="cpsr-panel-intro">
              Prepare non-identifying documentation and verify child-centred safeguarding boundaries before contacting
              or following up with an authority. Progress stays in memory for this session only.
            </p>

            <div>
              <p className="cpsr-help" style={{ margin: 0 }}>
                <strong>Checklist progress:</strong> {checklistProgress.completed} of {checklistProgress.total} items ({checklistProgress.percent}%)
              </p>
              <div
                className="cpsr-progress-track"
                role="progressbar"
                aria-label="Checklist completion"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={checklistProgress.percent}
              >
                <div className="cpsr-progress-fill" style={{ width: `${checklistProgress.percent}%` }} />
              </div>
            </div>

            <div className="cpsr-grid cpsr-grid--two">
              <div className="cpsr-field">
                <label htmlFor={`${idPrefix}-chk-search`}>Search checklist items</label>
                <input
                  id={`${idPrefix}-chk-search`}
                  type="search"
                  value={checklistQuery}
                  onChange={(e) => setChecklistQuery(e.target.value)}
                  placeholder="e.g., Section 74, masked, DLSA"
                />
              </div>
              <div className="cpsr-field">
                <label htmlFor={`${idPrefix}-chk-level`}>Filter by focus tier</label>
                <select
                  id={`${idPrefix}-chk-level`}
                  value={checklistLevel}
                  onChange={(e) => setChecklistLevel(e.target.value)}
                >
                  <option value="All">All tiers</option>
                  <option value="Local / Field">Local / Field</option>
                  <option value="District">District</option>
                  <option value="State / UT">State / UT</option>
                </select>
              </div>
            </div>

            <div className="cpsr-actions">
              <button
                type="button"
                className="cpsr-btn"
                onClick={() => {
                  setChecklistQuery('');
                  setChecklistLevel('All');
                }}
              >
                Clear filters
              </button>
              <button
                type="button"
                className="cpsr-btn"
                onClick={() => setCheckedMap({})}
                disabled={checklistProgress.completed === 0}
              >
                Clear checked items
              </button>
            </div>

            {filteredChecklist.length === 0 ? (
              <div className="cpsr-empty" role="status">
                <p>No checklist items match your current filter.</p>
                <button
                  type="button"
                  className="cpsr-btn"
                  onClick={() => {
                    setChecklistQuery('');
                    setChecklistLevel('All');
                  }}
                >
                  Show all checklist items
                </button>
              </div>
            ) : (
              filteredChecklist.map((group) => (
                <fieldset key={group.id} className="cpsr-fieldset">
                  <legend>{group.heading} ({group.level})</legend>
                  {group.items.map((item) => (
                    <label key={item.id} className="cpsr-checkbox-row">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedMap[item.id])}
                        onChange={() => toggleChecklistItem(item.id)}
                      />
                      <span>{item.text}</span>
                    </label>
                  ))}
                </fieldset>
              ))
            )}
          </div>
        ) : null}

        {activeStep.id === 'stages' ? (
          <div>
            <p className="cpsr-panel-intro">
              Understand the typical public referral sequence and plain-language status labels. Actual procedures and
              timelines depend on State JJ Rules, case category, and the receiving authority.
            </p>

            <h4>Standard 8-stage referral &amp; case-safe follow-up flow</h4>
            <ol className="cpsr-stage-list" style={{ marginBottom: '1.25rem' }}>
              {PROCESS_STAGES.map((stage) => (
                <li key={stage.id} className="cpsr-stage-item">
                  <div className="cpsr-stage-num" aria-hidden="true">{stage.order}</div>
                  <div>
                    <strong>{stage.title}</strong>
                    <p style={{ margin: '0.15rem 0', fontSize: '0.86rem', color: '#334155' }}>
                      Authority: {stage.authority}
                    </p>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.92rem' }}>{stage.detail}</p>
                  </div>
                </li>
              ))}
            </ol>

            <h4>Status decoder (plain-language explanations)</h4>
            <div className="cpsr-field" style={{ maxWidth: 420 }}>
              <label htmlFor={`${idPrefix}-status-search`}>Search official status terms</label>
              <input
                id={`${idPrefix}-status-search`}
                type="search"
                value={statusQuery}
                onChange={(e) => setStatusQuery(e.target.value)}
                placeholder="e.g., CWC, transferred, DM, conflicting"
              />
            </div>

            {filteredStatuses.length === 0 ? (
              <div className="cpsr-empty" role="status">
                <p>No status explanations match “{statusQuery}”.</p>
                <button type="button" className="cpsr-btn" onClick={() => setStatusQuery('')}>
                  Clear status search
                </button>
              </div>
            ) : (
              <div className="cpsr-grid cpsr-grid--two">
                {filteredStatuses.map((status) => (
                  <article key={status.id} className="cpsr-card cpsr-card--alt">
                    <h4>{status.label}</h4>
                    <p><strong>Meaning:</strong> {status.meaning}</p>
                    <p><strong>Safe next step:</strong> {status.nextSafeAction}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {activeStep.id === 'sources' ? (
          <div>
            <p className="cpsr-panel-intro">
              Every official source carries its issuing authority, applicable geography, rule/notice version,
              last-verified date, and transparent freshness status. Entries older than 180 days automatically degrade
              to <strong>Stale</strong>; entries older than 365 days degrade to <strong>Expired</strong>.
            </p>

            <div className="cpsr-grid cpsr-grid--three">
              <div className="cpsr-field">
                <label htmlFor={`${idPrefix}-src-search`}>Search sources</label>
                <input
                  id={`${idPrefix}-src-search`}
                  type="search"
                  value={sourceQuery}
                  onChange={(e) => setSourceQuery(e.target.value)}
                  placeholder="e.g., NCPCR, Maharashtra, 2021, Karnataka"
                />
              </div>
              <div className="cpsr-field">
                <label htmlFor={`${idPrefix}-src-status`}>Freshness status</label>
                <select
                  id={`${idPrefix}-src-status`}
                  value={sourceStatusFilter}
                  onChange={(e) => setSourceStatusFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  {Object.values(FRESHNESS_STATUSES).map((st) => (
                    <option key={st.id} value={st.id}>{st.label}</option>
                  ))}
                </select>
              </div>
              <div className="cpsr-field">
                <label htmlFor={`${idPrefix}-src-level`}>Authority tier</label>
                <select
                  id={`${idPrefix}-src-level`}
                  value={sourceLevelFilter}
                  onChange={(e) => setSourceLevelFilter(e.target.value)}
                >
                  {SOURCE_LEVELS.map((level) => (
                    <option key={level} value={level}>{level === 'all' ? 'All tiers' : level}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="cpsr-actions">
              <button
                type="button"
                className="cpsr-btn cpsr-btn--primary"
                onClick={handleRecheckFreshness}
                disabled={isLoadingSources}
              >
                {isLoadingSources ? 'Checking freshness…' : 'Re-check source freshness'}
              </button>
              <button
                type="button"
                className="cpsr-btn"
                onClick={() => {
                  setSourceQuery('');
                  setSourceStatusFilter('all');
                  setSourceLevelFilter('all');
                }}
              >
                Reset source filters
              </button>
            </div>

            {isLoadingSources ? (
              <div className="cpsr-loading" role="status" aria-live="polite" aria-busy="true">
                Checking official source freshness timestamps against {referenceDate}…
              </div>
            ) : filteredSources.length === 0 ? (
              <div className="cpsr-empty" role="status">
                <p>No official sources match these filters.</p>
                <button
                  type="button"
                  className="cpsr-btn"
                  onClick={() => {
                    setSourceQuery('');
                    setSourceStatusFilter('all');
                    setSourceLevelFilter('all');
                  }}
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="cpsr-grid cpsr-grid--two">
                {filteredSources.map((source) => (
                  <SourceCard key={source.id} source={source} />
                ))}
              </div>
            )}
          </div>
        ) : null}

        {activeStep.id === 'packet' ? (
          <div>
            <p className="cpsr-panel-intro">
              Build a strictly non-identifying, session-only follow-up checklist packet for your own records, inspect
              the public-safe preview (showing what fields are excluded from public views), or copy a redacted report
              template if an official link or rule appears incorrect.
            </p>

            <form onSubmit={handleGeneratePacket} noValidate>
              <div className="cpsr-grid cpsr-grid--two">
                <div className="cpsr-field">
                  <label htmlFor={`${idPrefix}-stage`}>Current process stage *</label>
                  <select
                    id={`${idPrefix}-stage`}
                    value={values.stageId}
                    onChange={(e) => updateField('stageId', e.target.value)}
                    aria-invalid={Boolean(validationState.fieldErrors.stageId)}
                    aria-describedby={validationState.fieldErrors.stageId ? `${idPrefix}-err-stage` : undefined}
                  >
                    <option value="">Select current stage</option>
                    {PROCESS_STAGES.map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stage.order}. {stage.title}
                      </option>
                    ))}
                  </select>
                  {validationState.fieldErrors.stageId ? (
                    <span id={`${idPrefix}-err-stage`} className="cpsr-error" role="alert">
                      {validationState.fieldErrors.stageId}
                    </span>
                  ) : null}
                </div>

                <div className="cpsr-field">
                  <label htmlFor={`${idPrefix}-masked-ref`}>Masked local reference label (optional)</label>
                  <input
                    id={`${idPrefix}-masked-ref`}
                    type="text"
                    value={values.maskedReference}
                    onChange={(e) => updateField('maskedReference', e.target.value)}
                    placeholder="e.g., REF-MH-2026-XX04"
                    aria-invalid={Boolean(validationState.fieldErrors.maskedReference)}
                    aria-describedby={`${idPrefix}-help-ref${validationState.fieldErrors.maskedReference ? ` ${idPrefix}-err-ref` : ''}`}
                  />
                  <span id={`${idPrefix}-help-ref`} className="cpsr-help">
                    Do NOT enter full official case/FIR numbers, names, phones, or Aadhaar.
                  </span>
                  {validationState.fieldErrors.maskedReference ? (
                    <span id={`${idPrefix}-err-ref`} className="cpsr-error" role="alert">
                      {validationState.fieldErrors.maskedReference}
                    </span>
                  ) : null}
                </div>

                <div className="cpsr-field">
                  <label htmlFor={`${idPrefix}-contact-date`}>Last contact date (optional)</label>
                  <input
                    id={`${idPrefix}-contact-date`}
                    type="date"
                    value={values.lastContactDate}
                    onChange={(e) => updateField('lastContactDate', e.target.value)}
                    aria-invalid={Boolean(validationState.fieldErrors.lastContactDate)}
                    aria-describedby={validationState.fieldErrors.lastContactDate ? `${idPrefix}-err-date` : undefined}
                  />
                  {validationState.fieldErrors.lastContactDate ? (
                    <span id={`${idPrefix}-err-date`} className="cpsr-error" role="alert">
                      {validationState.fieldErrors.lastContactDate}
                    </span>
                  ) : null}
                </div>

                <div className="cpsr-field">
                  <label htmlFor={`${idPrefix}-district`}>Broad district / block label (optional, no home address)</label>
                  <input
                    id={`${idPrefix}-district`}
                    type="text"
                    value={values.localDistrictNote}
                    onChange={(e) => updateField('localDistrictNote', e.target.value)}
                    placeholder="e.g., Pune district (general only)"
                  />
                </div>
              </div>

              <div className="cpsr-field">
                <label htmlFor={`${idPrefix}-summary`}>Non-identifying follow-up note (optional)</label>
                <textarea
                  id={`${idPrefix}-summary`}
                  value={values.nonIdentifyingSummary}
                  onChange={(e) => updateField('nonIdentifyingSummary', e.target.value)}
                  placeholder="Example: Verified official State WCD link; requested next check-in date from district desk. Do NOT enter child names, school, address, photos, Aadhaar, or incident details."
                />
              </div>

              {livePrivacyCheck.length > 0 ? (
                <div className="cpsr-banner cpsr-banner--alert" role="alert">
                  <p className="cpsr-banner-title">Privacy protection triggered — remove identifying details</p>
                  {livePrivacyCheck.map((warning) => (
                    <p key={warning.field}>{warning.message}</p>
                  ))}
                </div>
              ) : null}

              <div className="cpsr-actions">
                <button type="submit" className="cpsr-btn cpsr-btn--primary">
                  Generate session-only packet
                </button>
                <button type="button" className="cpsr-btn" onClick={handleResetAll}>
                  Reset session data
                </button>
              </div>
            </form>

            {generatedPacket ? (
              <section className="cpsr-card cpsr-card--alt" aria-label="Generated session-only preparation packet">
                <h4>Redacted session-only follow-up packet</h4>
                <pre className="cpsr-pre">{generatedPacket}</pre>
                <div className="cpsr-actions">
                  <button
                    type="button"
                    className="cpsr-btn"
                    onClick={() => handleCopyText(generatedPacket, setStatusMessage, 'Packet')}
                  >
                    Copy packet
                  </button>
                  <button type="button" className="cpsr-btn" onClick={handleDownloadPacket}>
                    Download .txt
                  </button>
                  <button type="button" className="cpsr-btn" onClick={() => window.print()}>
                    Print packet
                  </button>
                </div>
              </section>
            ) : null}

            <section className="cpsr-card" style={{ marginTop: '1rem' }} aria-label="Public-safe view exclusion preview">
              <h4>Public-Safe View Preview (Sensitive Submissions Excluded)</h4>
              <p className="cpsr-help">
                If Civic Help Setu ever displays aggregate/public directory context, sensitive keys (child name, school,
                address, masked reference, district notes, and follow-up notes) are stripped before rendering.
              </p>
              <table className="cpsr-kv-table">
                <tbody>
                  {Object.entries(publicSafePreview).map(([key, val]) => (
                    <tr key={key}>
                      <th>{key}</th>
                      <td>{String(val)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="cpsr-card cpsr-card--alt" style={{ marginTop: '1rem' }} aria-label="Report incorrect official information">
              <h4>Report incorrect, outdated, or broken official information</h4>
              <p className="cpsr-help">
                Do NOT include any child identity, case/FIR number, phone number, Aadhaar, or incident narrative in your report.
                All entered details below are automatically redacted before copying.
              </p>
              <div className="cpsr-grid cpsr-grid--three">
                <div className="cpsr-field">
                  <label htmlFor={`${idPrefix}-rep-source`}>Affected source</label>
                  <select
                    id={`${idPrefix}-rep-source`}
                    value={reportSourceId}
                    onChange={(e) => setReportSourceId(e.target.value)}
                  >
                    <option value="">General directory / jurisdiction gap</option>
                    {SOURCE_CATALOG.map((src) => (
                      <option key={src.id} value={src.id}>{src.name}</option>
                    ))}
                  </select>
                </div>
                <div className="cpsr-field">
                  <label htmlFor={`${idPrefix}-rep-type`}>Issue type</label>
                  <select
                    id={`${idPrefix}-rep-type`}
                    value={reportIssueType}
                    onChange={(e) => setReportIssueType(e.target.value)}
                  >
                    <option value="outdated">Outdated / superseded link or rule</option>
                    <option value="conflicting">Conflicting official notices</option>
                    <option value="broken">Broken / unavailable URL</option>
                    <option value="incomplete">Missing HTTPS / jurisdiction info</option>
                  </select>
                </div>
                <div className="cpsr-field">
                  <label htmlFor={`${idPrefix}-rep-url`}>Official replacement URL (optional)</label>
                  <input
                    id={`${idPrefix}-rep-url`}
                    type="text"
                    value={reportReplacementUrl}
                    onChange={(e) => setReportReplacementUrl(e.target.value)}
                    placeholder="https://...gov.in/"
                  />
                </div>
              </div>
              <div className="cpsr-field">
                <label htmlFor={`${idPrefix}-rep-details`}>What looks incorrect? (non-sensitive only)</label>
                <textarea
                  id={`${idPrefix}-rep-details`}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Describe the link, circular number, or jurisdiction gap without personal or case data."
                />
              </div>
              <pre className="cpsr-pre">{reportTemplate}</pre>
              <div className="cpsr-actions">
                <button
                  type="button"
                  className="cpsr-btn"
                  onClick={() => handleCopyText(reportTemplate, setReportMessage, 'Report template')}
                >
                  Copy report template
                </button>
                <a
                  className="cpsr-btn cpsr-btn--primary"
                  href={REPO_ISSUE_REPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open GitHub issue form
                </a>
              </div>
              {reportMessage ? <p className="cpsr-help" role="status">{reportMessage}</p> : null}
            </section>
          </div>
        ) : null}

        {statusMessage ? (
          <div className="cpsr-banner cpsr-banner--ok" role="status" aria-live="polite" style={{ marginTop: '1rem' }}>
            <p>{statusMessage}</p>
          </div>
        ) : null}

        <div className="cpsr-step-footer cpsr-no-print">
          <button
            type="button"
            className="cpsr-btn"
            onClick={() => focusStep(activeStepIndex - 1)}
            disabled={activeStepIndex === 0}
          >
            Previous step
          </button>
          <span className="cpsr-help">
            Step {activeStepIndex + 1} of {STEPS.length}
          </span>
          <button
            type="button"
            className="cpsr-btn cpsr-btn--primary"
            onClick={() => focusStep(activeStepIndex + 1)}
            disabled={activeStepIndex === STEPS.length - 1}
          >
            Next step
          </button>
        </div>
      </main>

      <footer className="cpsr-footer-note">
        <strong>Scope reminder:</strong> Civic Help Setu is an open-source information and navigation aid, not a
        government portal, legal advisor, emergency dispatch system, or mandatory-reporting determination. Always verify
        current rules, helpline routing, and contacts directly on official <code>.gov.in</code> / <code>.nic.in</code>{' '}
        websites.
      </footer>
    </div>
  );
}

export default function ChildProtectionServiceReferral(props) {
  return (
    <WorkspaceErrorBoundary>
      <ChildProtectionServiceReferralInner {...props} />
    </WorkspaceErrorBoundary>
  );
}
