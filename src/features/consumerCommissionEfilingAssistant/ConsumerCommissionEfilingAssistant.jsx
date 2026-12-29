import { Component, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  BASELINE_ISSUE_ID,
  CHECKLIST_GROUPS,
  DEFAULT_REFERENCE_DATE,
  DISPUTE_CATEGORIES,
  FEATURE_TITLE,
  FILING_TYPES,
  FRESHNESS_STATUSES,
  ISSUE_ID,
  JURISDICTION_PROFILES,
  PORTAL_STATUS_EXPLANATIONS,
  PROCESS_STAGES,
  REPO_ISSUE_REPORT_URL,
  SOURCE_CATALOG,
} from './catalog.js';
import {
  buildIssueReportTemplate,
  buildPacketText,
  buildPublicSafePreview,
  computeChecklistProgress,
  filterChecklistGroups,
  formatInr,
  resolveJurisdictionRouting,
  validateWorkflowInputs,
} from './engine.js';
import { detectSensitiveData, redactSensitiveText } from './privacy.js';
import './workspace.css';

const STEPS = [
  { id: 'jurisdiction', short: 'Jurisdiction', title: 'Jurisdiction, Forum & Timelines' },
  { id: 'authorities', short: 'Authorities', title: 'Authority & Escalation Matrix' },
  { id: 'checklist', short: 'Checklist', title: 'Document & E-Filing Readiness' },
  { id: 'progress', short: 'Case Progress', title: 'Official Stages & Status Explainer' },
  { id: 'sources', short: 'Sources', title: 'Official Sources & Freshness Audit' },
  { id: 'packet', short: 'Packet & Report', title: 'Privacy-Safe Packet & Error Report' },
];

const INITIAL_STATE = {
  profileId: 'mh-state',
  localBodyContext: '',
  disputeCategoryId: 'ecommerce-goods',
  filingType: 'original',
  considerationPaid: '',
  causeOfActionDate: '',
  orderDate: '',
  shortLabel: '',
  caseReference: '',
  factualSummary: '',
};

function readInitialOnline() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}

class WorkspaceErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="ccef-page" role="alert">
          <div className="ccef-banner ccef-banner--error">
            <strong>Unable to render the Consumer Commission assistant</strong>
            <p>{this.state.errorMessage}</p>
            <div className="ccef-banner-actions">
              <button
                type="button"
                className="ccef-btn"
                onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              >
                Retry workspace
              </button>
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function SourceBadgeCard({ source, inline = false }) {
  if (!source) return null;
  const evaluation = source.evaluation || {};
  const status = evaluation.status || source.freshnessStatus || 'unverified';
  const metaLabel = evaluation.meta?.label || status;
  const safeUrl = evaluation.safeUrl || null;
  const safeReplacementUrl = evaluation.safeReplacementUrl || null;

  return (
    <article
      className={inline ? 'ccef-source-card ccef-source-card--inline' : 'ccef-source-card'}
      aria-label={`Official source: ${source.name}`}
    >
      <div className="ccef-badges">
        <span className={`ccef-badge ccef-badge--${status}`}>{metaLabel}</span>
        <span className="ccef-badge ccef-badge--tier">{source.tier}</span>
      </div>
      <strong>{source.name}</strong>
      <div className="ccef-source-meta">
        <span><strong>Issuing authority:</strong> {source.issuingAuthority}</span>
        {' · '}
        <span><strong>Geography:</strong> {source.applicableGeography}</span>
      </div>
      <div className="ccef-source-meta">
        <span><strong>Rule / notice version:</strong> {source.ruleVersion}</span>
        {' · '}
        <span><strong>Last verified:</strong> {source.lastVerified || 'Not recorded'}</span>
      </div>
      {safeUrl ? (
        <a href={safeUrl} target="_blank" rel="noopener noreferrer">
          Open official source: {safeUrl}
        </a>
      ) : (
        <span className="ccef-source-meta">
          <strong>Direct HTTPS link unavailable:</strong> verify via e-Jagriti or the Commission registry.
        </span>
      )}
      {(evaluation.warning || source.freshnessNote) && (
        <p className="ccef-hint">{evaluation.warning || source.freshnessNote}</p>
      )}
      {safeReplacementUrl && status !== 'active' && (
        <a href={safeReplacementUrl} target="_blank" rel="noopener noreferrer">
          Recommended current portal: {safeReplacementUrl}
        </a>
      )}
    </article>
  );
}

function AssistantContent({
  embedded = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialLoading = false,
  initialError = '',
  forceOffline = null,
}) {
  const headingId = useId();
  const mainPanelId = useId();
  const stepButtonRefs = useRef([]);
  const panelHeadingRef = useRef(null);
  const refreshTimerRef = useRef(null);

  const [stepIndex, setStepIndex] = useState(0);
  const [form, setForm] = useState(INITIAL_STATE);
  const [checkedMap, setCheckedMap] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const [authorityFilter, setAuthorityFilter] = useState('All');
  const [checklistQuery, setChecklistQuery] = useState('');
  const [checklistFilter, setChecklistFilter] = useState('all');
  const [statusQuery, setStatusQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [sourceQuery, setSourceQuery] = useState('');

  const [reportSourceId, setReportSourceId] = useState('edaakhil-legacy');
  const [reportNote, setReportNote] = useState('');

  const [isLoading, setIsLoading] = useState(Boolean(initialLoading));
  const [runtimeError, setRuntimeError] = useState(String(initialError || ''));
  const [isOnline, setIsOnline] = useState(readInitialOnline);
  const [announcement, setAnnouncement] = useState('');
  const [hasInteractedStep, setHasInteractedStep] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (hasInteractedStep && panelHeadingRef.current) {
      panelHeadingRef.current.focus();
    }
  }, [stepIndex, hasInteractedStep]);

  const effectiveOnline = forceOffline === null ? isOnline : !forceOffline;

  const routing = useMemo(
    () =>
      resolveJurisdictionRouting({
        profileId: form.profileId,
        localBodyContext: form.localBodyContext,
        disputeCategoryId: form.disputeCategoryId,
        filingType: form.filingType,
        considerationPaidRaw: form.considerationPaid,
        causeOfActionDate: form.causeOfActionDate,
        orderDate: form.orderDate,
        referenceDate,
      }),
    [form, referenceDate],
  );

  const validation = useMemo(
    () => validateWorkflowInputs(form, referenceDate),
    [form, referenceDate],
  );

  const sourceById = useMemo(() => {
    const map = {};
    routing.allSources.forEach((src) => {
      map[src.id] = src;
    });
    return map;
  }, [routing.allSources]);

  const progress = useMemo(() => computeChecklistProgress(checkedMap), [checkedMap]);

  const visibleChecklist = useMemo(
    () => filterChecklistGroups(checklistQuery, checklistFilter, checkedMap),
    [checklistQuery, checklistFilter, checkedMap],
  );

  const visibleAuthorities = useMemo(
    () =>
      authorityFilter === 'All'
        ? routing.authorities
        : routing.authorities.filter((entry) => entry.level === authorityFilter),
    [authorityFilter, routing.authorities],
  );

  const visibleStatusTerms = useMemo(() => {
    const term = statusQuery.trim().toLowerCase();
    if (!term) return PORTAL_STATUS_EXPLANATIONS;
    return PORTAL_STATUS_EXPLANATIONS.filter((item) =>
      `${item.term} ${item.stage} ${item.meaning} ${item.nextStep} ${item.escalation}`
        .toLowerCase()
        .includes(term),
    );
  }, [statusQuery]);

  const visibleSources = useMemo(() => {
    const term = sourceQuery.trim().toLowerCase();
    return routing.allSources.filter((src) => {
      if (sourceFilter !== 'all' && src.evaluation.status !== sourceFilter) return false;
      if (!term) return true;
      return `${src.name} ${src.issuingAuthority} ${src.applicableGeography} ${src.ruleVersion} ${src.freshnessNote}`
        .toLowerCase()
        .includes(term);
    });
  }, [routing.allSources, sourceFilter, sourceQuery]);

  const publicPreview = useMemo(
    () => buildPublicSafePreview({ state: form, routing, checkedMap }),
    [form, routing, checkedMap],
  );

  const sessionPacket = useMemo(
    () => buildPacketText({ state: form, routing, checkedMap, mode: 'session', referenceDate }),
    [form, routing, checkedMap, referenceDate],
  );

  const publicPacket = useMemo(
    () => buildPacketText({ state: form, routing, checkedMap, mode: 'public', referenceDate }),
    [form, routing, checkedMap, referenceDate],
  );

  const reportTemplate = useMemo(
    () => buildIssueReportTemplate({ sourceId: reportSourceId, routing, reportNote, referenceDate }),
    [reportSourceId, routing, reportNote, referenceDate],
  );

  const reportPii = useMemo(() => detectSensitiveData(reportNote), [reportNote]);
  const caseRefPii = useMemo(() => detectSensitiveData(form.caseReference), [form.caseReference]);

  const updateField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const toggleCheck = (id) => {
    setCheckedMap((current) => ({ ...current, [id]: !current[id] }));
  };

  const goToStep = (nextIndex) => {
    const bounded = Math.max(0, Math.min(STEPS.length - 1, nextIndex));
    setHasInteractedStep(true);
    setStepIndex(bounded);
    setAnnouncement(`Step ${bounded + 1} of ${STEPS.length}: ${STEPS[bounded].title}`);
  };

  const handleStepKeyDown = (event, index) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const target = (index + 1) % STEPS.length;
      stepButtonRefs.current[target]?.focus();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const target = (index - 1 + STEPS.length) % STEPS.length;
      stepButtonRefs.current[target]?.focus();
    }
  };

  const handleValidateAndProceed = (event) => {
    event.preventDefault();
    setSubmitted(true);
    if (!validation.isValid) {
      setAnnouncement(
        `Please fix ${Object.keys(validation.errors).length} validation issue(s) before proceeding.`,
      );
      return;
    }
    goToStep(1);
  };

  const handleRecheckSources = () => {
    if (!effectiveOnline) {
      setAnnouncement(
        'Offline mode: showing bundled source metadata last verified on ' + referenceDate + '.',
      );
      return;
    }
    setRuntimeError('');
    setIsLoading(true);
    setAnnouncement('Re-evaluating official source freshness against ' + referenceDate + '...');
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      setIsLoading(false);
      setAnnouncement(
        `Source freshness check complete: ${routing.allSources.length} catalog entries reviewed against ${referenceDate}. Live external portal checks still require opening official links directly.`,
      );
    }, 150);
  };

  const handleCopy = async (text, label) => {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(text);
      setAnnouncement(`${label} copied to clipboard.`);
    } catch {
      setAnnouncement(`Clipboard unavailable. Select and copy the ${label.toLowerCase()} manually or use Download.`);
    }
  };

  const handleDownload = (filename, content) => {
    try {
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setAnnouncement(`Downloaded ${filename}.`);
    } catch {
      setAnnouncement('Download failed in this browser. Select and copy the text instead.');
    }
  };

  const handlePrint = () => {
    try {
      window.print();
      setAnnouncement('Print dialog requested.');
    } catch {
      setAnnouncement('Printing is unavailable in this environment.');
    }
  };

  const handleResetAll = () => {
    setForm(INITIAL_STATE);
    setCheckedMap({});
    setSubmitted(false);
    setChecklistQuery('');
    setChecklistFilter('all');
    setStatusQuery('');
    setSourceFilter('all');
    setSourceQuery('');
    setReportNote('');
    setRuntimeError('');
    setAnnouncement('All session inputs and checklist selections cleared.');
  };

  const HeadingTag = embedded ? 'h2' : 'h1';
  const currentStep = STEPS[stepIndex];
  const needsOrderDate = [
    'appeal-district-to-state',
    'appeal-state-to-national',
    'appeal-national-to-sc',
    'review',
  ].includes(form.filingType);

  return (
    <div className={embedded ? 'ccef-page ccef-page--embedded' : 'ccef-page'}>
      {!embedded && (
        <a className="ccef-skip-link" href={`#${mainPanelId}`}>
          Skip to workflow step
        </a>
      )}

      <header className="ccef-hero" aria-labelledby={headingId}>
        <p className="ccef-eyebrow">
          Civic Help Setu · Consumer Rights · Issue #{ISSUE_ID} (enhances #{BASELINE_ISSUE_ID})
        </p>
        <HeadingTag id={headingId}>{FEATURE_TITLE}</HeadingTag>
        <p>
          Prepare for Consumer Commission e-filing, understand central/state/district/local-body
          variations, decode official e-Jagriti process stages, and inspect source freshness before
          you submit anything on a government portal.
        </p>
        <div className="ccef-hero-pills">
          <span className="ccef-hero-pill">
            {SOURCE_CATALOG.length} catalogued official/legacy references
          </span>
          <span className="ccef-hero-pill">
            {progress.completed}/{progress.total} checklist items ready ({progress.percent}%)
          </span>
          <span className="ccef-hero-pill">Session-only · No server storage</span>
        </div>
      </header>

      <div className="ccef-banner ccef-banner--warn" role="note">
        <strong>Scope boundary (not a government service):</strong>
        <p>
          Civic Help Setu is an information and navigation aid, <strong>not</strong> a government
          service, e-filing portal, legal determination, emergency dispatch system, or guarantee of
          eligibility, maintainability, or outcome. Submit filings and verify orders only on
          official commission channels (such as e-Jagriti).
        </p>
      </div>

      {!effectiveOnline && (
        <div className="ccef-banner ccef-banner--warn" role="alert">
          <strong>Offline mode detected</strong>
          <p>
            You can continue organizing your checklist and reading bundled guidance offline, using
            metadata last verified on {referenceDate}. Reconnect before opening e-Jagriti, verifying
            live cause lists, or paying filing fees.
          </p>
        </div>
      )}

      {runtimeError && (
        <div className="ccef-banner ccef-banner--error" role="alert">
          <strong>Source status warning</strong>
          <p>{runtimeError}</p>
          <div className="ccef-banner-actions">
            <button type="button" className="ccef-btn" onClick={handleRecheckSources}>
              Retry freshness check
            </button>
            <button
              type="button"
              className="ccef-btn ccef-btn--secondary"
              onClick={() => setRuntimeError('')}
            >
              Dismiss notice
            </button>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="ccef-banner ccef-banner--info" role="status" aria-busy="true">
          <strong>Checking bundled source freshness…</strong>
          <p>Evaluating rules, staleness thresholds, and conflict markers against {referenceDate}.</p>
        </div>
      )}

      <div className="ccef-toolbar-strip">
        <span>
          <strong>Storage disclosure:</strong> All inputs remain strictly in browser memory for this
          session (zero API uploads, zero cookies, zero <code>localStorage</code>/
          <code>sessionStorage</code>).
        </span>
        <button
          type="button"
          className="ccef-btn ccef-btn--secondary"
          onClick={handleRecheckSources}
          disabled={isLoading}
        >
          {isLoading ? 'Checking…' : 'Re-check source freshness'}
        </button>
      </div>

      <nav aria-label="Consumer Commission workflow steps">
        <ol className="ccef-stepper">
          {STEPS.map((step, index) => (
            <li key={step.id}>
              <button
                ref={(el) => {
                  stepButtonRefs.current[index] = el;
                }}
                type="button"
                className="ccef-step-btn"
                aria-current={stepIndex === index ? 'step' : undefined}
                onClick={() => goToStep(index)}
                onKeyDown={(e) => handleStepKeyDown(e, index)}
              >
                <span className="ccef-step-num">Step {index + 1}</span>
                <span className="ccef-step-label">{step.short}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <main id={mainPanelId} aria-busy={isLoading ? 'true' : undefined}>
        {stepIndex === 0 && (
          <section className="ccef-panel" aria-labelledby="ccef-step-heading-0">
            <h2 id="ccef-step-heading-0" ref={panelHeadingRef} tabIndex={-1}>
              Step 1: {STEPS[0].title}
            </h2>
            <p className="ccef-panel-lead">
              Rules, bench allocation, hard-copy requirements, and languages vary by state, district,
              and local body. Start by choosing your geography and pathway — no single jurisdiction
              is assumed universally.
            </p>

            {submitted && !validation.isValid && (
              <div className="ccef-banner ccef-banner--error" role="alert">
                <strong>Please review the highlighted fields:</strong>
                <ul>
                  {Object.entries(validation.errors).map(([key, msg]) => (
                    <li key={key}>{msg}</li>
                  ))}
                </ul>
              </div>
            )}

            <form onSubmit={handleValidateAndProceed} noValidate>
              <div className="ccef-grid-2">
                <div className="ccef-field">
                  <label htmlFor="ccef-profile">State / UT / National jurisdiction *</label>
                  <select
                    id="ccef-profile"
                    value={form.profileId}
                    aria-invalid={Boolean(validation.errors.profileId)}
                    onChange={(e) => updateField('profileId', e.target.value)}
                  >
                    {JURISDICTION_PROFILES.map((profile) => (
                      <option key={profile.id} value={profile.id}>
                        {profile.label}
                      </option>
                    ))}
                  </select>
                  {validation.errors.profileId && (
                    <p className="ccef-field-error">{validation.errors.profileId}</p>
                  )}
                </div>

                <div className="ccef-field">
                  <label htmlFor="ccef-locality">District / Municipality / Local body (general)</label>
                  <input
                    id="ccef-locality"
                    type="text"
                    value={form.localBodyContext}
                    onChange={(e) => updateField('localBodyContext', e.target.value)}
                    placeholder="e.g., Pune district / BMC ward (no street address)"
                  />
                  <p className="ccef-hint">Keep locality general only — omit home addresses or PINs if sensitive.</p>
                </div>

                <div className="ccef-field">
                  <label htmlFor="ccef-category">Dispute category</label>
                  <select
                    id="ccef-category"
                    value={form.disputeCategoryId}
                    onChange={(e) => updateField('disputeCategoryId', e.target.value)}
                  >
                    {DISPUTE_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ccef-field">
                  <label htmlFor="ccef-filing-type">Filing or progress pathway *</label>
                  <select
                    id="ccef-filing-type"
                    value={form.filingType}
                    aria-invalid={Boolean(validation.errors.filingType)}
                    onChange={(e) => updateField('filingType', e.target.value)}
                  >
                    {FILING_TYPES.map((ft) => (
                      <option key={ft.id} value={ft.id}>
                        {ft.label}
                      </option>
                    ))}
                  </select>
                </div>

                {form.filingType === 'original' && (
                  <div className="ccef-field">
                    <label htmlFor="ccef-consideration">
                      Actual consideration paid (INR, optional)
                    </label>
                    <input
                      id="ccef-consideration"
                      type="text"
                      inputMode="numeric"
                      value={form.considerationPaid}
                      aria-invalid={Boolean(validation.errors.considerationPaid)}
                      aria-describedby="ccef-consideration-hint"
                      onChange={(e) => updateField('considerationPaid', e.target.value)}
                      placeholder="e.g., 45000 or 7500000"
                    />
                    <p id="ccef-consideration-hint" className="ccef-hint">
                      Use money PAID for goods/services — NOT damages or compensation claimed.
                    </p>
                    {validation.errors.considerationPaid && (
                      <p className="ccef-field-error">{validation.errors.considerationPaid}</p>
                    )}
                  </div>
                )}

                {form.filingType === 'original' && (
                  <div className="ccef-field">
                    <label htmlFor="ccef-cause-date">Cause-of-action date (optional)</label>
                    <input
                      id="ccef-cause-date"
                      type="date"
                      value={form.causeOfActionDate}
                      aria-invalid={Boolean(validation.errors.causeOfActionDate)}
                      onChange={(e) => updateField('causeOfActionDate', e.target.value)}
                    />
                    <p className="ccef-hint">Checks baseline 2-year Section 69 window against {referenceDate}.</p>
                    {validation.errors.causeOfActionDate && (
                      <p className="ccef-field-error">{validation.errors.causeOfActionDate}</p>
                    )}
                  </div>
                )}

                {needsOrderDate && (
                  <div className="ccef-field">
                    <label htmlFor="ccef-order-date">Order date (optional)</label>
                    <input
                      id="ccef-order-date"
                      type="date"
                      value={form.orderDate}
                      aria-invalid={Boolean(validation.errors.orderDate)}
                      onChange={(e) => updateField('orderDate', e.target.value)}
                    />
                    <p className="ccef-hint">Estimates statutory appeal (45d / 30d) or review (30d) window.</p>
                    {validation.errors.orderDate && (
                      <p className="ccef-field-error">{validation.errors.orderDate}</p>
                    )}
                  </div>
                )}
              </div>

              {validation.warnings.privacy && (
                <div className="ccef-banner ccef-banner--warn" role="status">
                  <strong>Privacy safeguard active:</strong>
                  <p>{validation.warnings.privacy}</p>
                </div>
              )}

              <div className="ccef-result-box" aria-live="polite">
                <h3>Indicative Routing &amp; Variation Summary</h3>
                <div className="ccef-kv">
                  <div className="ccef-kv-item">
                    <span>Indicative forum</span>
                    <strong>{routing.pecuniary.forum}</strong>
                  </div>
                  <div className="ccef-kv-item">
                    <span>Reference Rule 7 fee</span>
                    <strong>
                      {routing.pecuniary.feeInr === null
                        ? 'Verify in e-Jagriti / registry'
                        : routing.pecuniary.feeInr === 0
                          ? 'Nil (₹0)'
                          : formatInr(routing.pecuniary.feeInr)}
                    </strong>
                  </div>
                  <div className="ccef-kv-item">
                    <span>State Commission profile</span>
                    <strong>{routing.profile.stateCommission}</strong>
                  </div>
                  <div className="ccef-kv-item">
                    <span>Profile data status</span>
                    <strong>{routing.profile.profileFreshness.toUpperCase()}</strong>
                  </div>
                </div>

                <p className="ccef-hint" style={{ marginTop: 10 }}>
                  <strong>District variation:</strong> {routing.profile.districtNote}
                </p>
                <p className="ccef-hint" style={{ marginTop: 6 }}>
                  <strong>Local-body distinction:</strong> {routing.profile.localBodyNote}
                </p>
                <p className="ccef-hint" style={{ marginTop: 6 }}>
                  <strong>Language &amp; hearing note:</strong> {routing.profile.languageNote}
                </p>
                <p className="ccef-hint" style={{ marginTop: 6 }}>
                  <strong>Limitation reference ({routing.limitation.statutoryBasis}):</strong>{' '}
                  {routing.limitation.summary}
                </p>

                {routing.alerts.map((alert) => (
                  <div
                    key={alert.title}
                    className={`ccef-banner ccef-banner--${alert.severity === 'error' ? 'error' : alert.severity === 'info' ? 'info' : 'warn'}`}
                    role={alert.severity === 'error' ? 'alert' : 'note'}
                  >
                    <strong>{alert.title}</strong>
                    <p>{alert.detail}</p>
                  </div>
                ))}

                <h4 style={{ marginTop: 14 }}>Official sources at point of use</h4>
                <div className="ccef-source-grid">
                  {routing.relevantSources.map((source) => (
                    <SourceBadgeCard key={source.id} source={source} inline />
                  ))}
                </div>
              </div>

              <div className="ccef-actions">
                <button type="submit" className="ccef-btn">
                  Validate &amp; view authority matrix
                </button>
                <button type="button" className="ccef-btn ccef-btn--secondary" onClick={handleResetAll}>
                  Reset session
                </button>
              </div>
            </form>
          </section>
        )}

        {stepIndex === 1 && (
          <section className="ccef-panel" aria-labelledby="ccef-step-heading-1">
            <h2 id="ccef-step-heading-1" ref={panelHeadingRef} tabIndex={-1}>
              Step 2: {STEPS[1].title}
            </h2>
            <p className="ccef-panel-lead">
              Filter by tier across Local/Field, District, State, and National bodies. Always confirm
              whether a parallel sectoral forum (like Electricity CGRF, RERA, RBI Ombudsman, or NCH
              1915) applies before paying commission filing fees.
            </p>

            <div className="ccef-chip-row" role="group" aria-label="Filter authority tiers">
              {['All', ...routing.authorities.map((a) => a.level)].map((level) => (
                <button
                  key={level}
                  type="button"
                  className="ccef-chip"
                  aria-pressed={authorityFilter === level}
                  onClick={() => setAuthorityFilter(level)}
                >
                  {level}
                </button>
              ))}
            </div>

            <div className="ccef-grid-2">
              {visibleAuthorities.map((entry) => (
                <article key={entry.level} className="ccef-authority-card">
                  <div className="ccef-badges">
                    <span className="ccef-badge ccef-badge--tier">{entry.level}</span>
                  </div>
                  <h3>{entry.body}</h3>
                  <p>{entry.role}</p>
                  {entry.sourceIds.slice(0, 1).map((id) => (
                    <SourceBadgeCard key={id} source={sourceById[id]} inline />
                  ))}
                </article>
              ))}
            </div>

            <div className="ccef-banner ccef-banner--info" role="note">
              <strong>Parallel forum note for "{routing.category.label}"</strong>
              <p>{routing.category.parallelForum}</p>
              <p>{routing.category.notes}</p>
            </div>

            <div className="ccef-result-box">
              <h3>Companion Civic Help Setu learning guides</h3>
              <p className="ccef-hint">
                These existing workspace tools complement this workflow (kept separate and unchanged):
              </p>
              <ul>
                <li>
                  <a href="/learn/consumer-complaint-evidence-preparation">
                    Consumer complaint evidence preparation checklist
                  </a>
                </li>
                <li>
                  <a href="/learn/district-consumer-commission-case-status">
                    District consumer commission case status access guide
                  </a>
                </li>
              </ul>
            </div>

            <div className="ccef-step-footer">
              <button type="button" className="ccef-btn ccef-btn--secondary" onClick={() => goToStep(0)}>
                Back: Jurisdiction
              </button>
              <button type="button" className="ccef-btn" onClick={() => goToStep(2)}>
                Next: Document checklist
              </button>
            </div>
          </section>
        )}

        {stepIndex === 2 && (
          <section className="ccef-panel" aria-labelledby="ccef-step-heading-2">
            <h2 id="ccef-step-heading-2" ref={panelHeadingRef} tabIndex={-1}>
              Step 3: {STEPS[2].title}
            </h2>
            <p className="ccef-panel-lead">
              Track non-sensitive preparation steps to avoid common e-Jagriti scrutiny defects such
              as missing index numbers, unverified affidavits, or oversized unreadable scans.
            </p>

            <div>
              <strong>
                Progress: {progress.completed}/{progress.total} complete ({progress.percent}%) ·{' '}
                {progress.requiredCompleted}/{progress.requiredTotal} required checks done
              </strong>
              <div
                className="ccef-progress-bar"
                role="progressbar"
                aria-valuenow={progress.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="E-filing readiness checklist progress"
              >
                <span style={{ width: `${progress.percent}%` }} />
              </div>
            </div>

            <div className="ccef-grid-2" style={{ marginTop: 12 }}>
              <div className="ccef-field">
                <label htmlFor="ccef-check-search">Search checklist items</label>
                <input
                  id="ccef-check-search"
                  type="search"
                  value={checklistQuery}
                  onChange={(e) => setChecklistQuery(e.target.value)}
                  placeholder="Search affidavit, fee, cause list, limitation…"
                />
              </div>
              <div className="ccef-field">
                <label htmlFor="ccef-check-filter">Show items</label>
                <select
                  id="ccef-check-filter"
                  value={checklistFilter}
                  onChange={(e) => setChecklistFilter(e.target.value)}
                >
                  <option value="all">All items</option>
                  <option value="required">Required only</option>
                  <option value="pending">Pending only</option>
                  <option value="completed">Completed only</option>
                </select>
              </div>
            </div>

            {visibleChecklist.length === 0 ? (
              <div className="ccef-empty" style={{ marginTop: 14 }}>
                <p>No checklist items match your current search or filter.</p>
                <button
                  type="button"
                  className="ccef-btn ccef-btn--secondary"
                  onClick={() => {
                    setChecklistQuery('');
                    setChecklistFilter('all');
                  }}
                >
                  Clear checklist filters
                </button>
              </div>
            ) : (
              visibleChecklist.map((group) => (
                <fieldset key={group.id} className="ccef-checklist-group">
                  <legend>{group.heading}</legend>
                  {group.items.map((item) => (
                    <label key={item.id} className="ccef-task">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedMap[item.id])}
                        onChange={() => toggleCheck(item.id)}
                      />
                      <span>
                        {item.text}{' '}
                        <span className="ccef-hint">
                          ({item.required ? 'Required' : 'Recommended'})
                        </span>
                      </span>
                    </label>
                  ))}
                  <SourceBadgeCard source={sourceById[group.sourceId]} inline />
                </fieldset>
              ))
            )}

            <div className="ccef-actions">
              <button
                type="button"
                className="ccef-btn ccef-btn--secondary"
                onClick={() => {
                  const next = {};
                  CHECKLIST_GROUPS.forEach((g) => g.items.forEach((i) => { next[i.id] = true; }));
                  setCheckedMap(next);
                  setAnnouncement('All checklist items marked complete.');
                }}
              >
                Mark all complete
              </button>
              <button
                type="button"
                className="ccef-btn ccef-btn--secondary"
                onClick={() => {
                  setCheckedMap({});
                  setAnnouncement('Checklist selections cleared.');
                }}
              >
                Clear checklist
              </button>
            </div>

            <div className="ccef-step-footer">
              <button type="button" className="ccef-btn ccef-btn--secondary" onClick={() => goToStep(1)}>
                Back: Authorities
              </button>
              <button type="button" className="ccef-btn" onClick={() => goToStep(3)}>
                Next: Case progress &amp; statuses
              </button>
            </div>
          </section>
        )}

        {stepIndex === 3 && (
          <section className="ccef-panel" aria-labelledby="ccef-step-heading-3">
            <h2 id="ccef-step-heading-3" ref={panelHeadingRef} tabIndex={-1}>
              Step 4: {STEPS[3].title}
            </h2>
            <p className="ccef-panel-lead">
              Understand the 10 standard stages under the Consumer Protection Act, 2019 and translate
              common e-Jagriti / registry status terms into practical next steps.
            </p>

            <h3>Statutory stage timeline</h3>
            <ol className="ccef-stage-list">
              {PROCESS_STAGES.map((stage) => (
                <li key={stage.id} className="ccef-stage-item">
                  <div className="ccef-stage-head">
                    <strong>
                      {stage.step}. {stage.title}
                    </strong>
                    <span className="ccef-stage-window">{stage.window}</span>
                  </div>
                  <p style={{ margin: '6px 0' }}>{stage.summary}</p>
                  <p className="ccef-hint">
                    <strong>Watch out:</strong> {stage.caution}
                  </p>
                </li>
              ))}
            </ol>

            <h3 style={{ marginTop: 22 }}>Official status-term decoder</h3>
            <div className="ccef-field">
              <label htmlFor="ccef-status-search">Search portal status term</label>
              <input
                id="ccef-status-search"
                type="search"
                value={statusQuery}
                onChange={(e) => setStatusQuery(e.target.value)}
                placeholder="Search defect, mediation, ex-parte, reserved, mismatch…"
              />
            </div>

            {visibleStatusTerms.length === 0 ? (
              <div className="ccef-empty" style={{ marginTop: 12 }}>
                <p>No status terms match "{statusQuery}".</p>
                <button
                  type="button"
                  className="ccef-btn ccef-btn--secondary"
                  onClick={() => setStatusQuery('')}
                >
                  Clear status search
                </button>
              </div>
            ) : (
              <div className="ccef-source-grid">
                {visibleStatusTerms.map((item) => (
                  <article key={item.code} className="ccef-source-card">
                    <span className="ccef-badge ccef-badge--tier">{item.stage}</span>
                    <strong>{item.term}</strong>
                    <p style={{ margin: 0 }}>{item.meaning}</p>
                    <p className="ccef-hint">
                      <strong>Next step:</strong> {item.nextStep}
                    </p>
                    <p className="ccef-hint">
                      <strong>If delayed / unclear:</strong> {item.escalation}
                    </p>
                  </article>
                ))}
              </div>
            )}

            <SourceBadgeCard source={sourceById['ejagriti-portal']} inline />

            <div className="ccef-step-footer">
              <button type="button" className="ccef-btn ccef-btn--secondary" onClick={() => goToStep(2)}>
                Back: Checklist
              </button>
              <button type="button" className="ccef-btn" onClick={() => goToStep(4)}>
                Next: Sources &amp; freshness audit
              </button>
            </div>
          </section>
        )}

        {stepIndex === 4 && (
          <section className="ccef-panel" aria-labelledby="ccef-step-heading-4">
            <h2 id="ccef-step-heading-4" ref={panelHeadingRef} tabIndex={-1}>
              Step 5: {STEPS[4].title}
            </h2>
            <p className="ccef-panel-lead">
              Every official source includes its issuing authority, verified HTTPS link (or explicit
              unavailability note), applicable geography, rule version, last-verified date, and
              freshness indicator. Legacy portals are preserved transparently so residents spot
              outdated guidance immediately.
            </p>

            <div className="ccef-banner ccef-banner--warn" role="note">
              <strong>Portal migration &amp; rule-conflict highlights:</strong>
              <p>
                <strong>e-Daakhil &amp; CONFONET → e-Jagriti:</strong> Launched 2025-01-01 as the
                unified platform. Old links (including baseline Issue #6860) are flagged{' '}
                <code>superseded</code> / <code>stale</code> with direct e-Jagriti pointers.
              </p>
              <p>
                <strong>2020 Rule 7 headings vs 2021 G.S.R. 912(E):</strong> Pecuniary thresholds
                changed to ≤ ₹50L / ₹50L–₹2Cr / &gt; ₹2Cr, so fees in the ₹50L–₹1Cr and ₹2Cr–₹10Cr
                slabs are flagged <code>conflicting</code> for direct registry confirmation.
              </p>
            </div>

            <div className="ccef-field" style={{ marginTop: 12 }}>
              <label htmlFor="ccef-source-search">Search official sources &amp; rules</label>
              <input
                id="ccef-source-search"
                type="search"
                value={sourceQuery}
                onChange={(e) => setSourceQuery(e.target.value)}
                placeholder="Search e-Jagriti, Rule 7, NCDRC, Maharashtra, legacy…"
              />
            </div>

            <div className="ccef-chip-row" role="group" aria-label="Filter by source freshness status">
              {['all', ...FRESHNESS_STATUSES].map((status) => (
                <button
                  key={status}
                  type="button"
                  className="ccef-chip"
                  aria-pressed={sourceFilter === status}
                  onClick={() => setSourceFilter(status)}
                >
                  {status === 'all' ? 'All statuses' : status}
                </button>
              ))}
            </div>

            {visibleSources.length === 0 ? (
              <div className="ccef-empty">
                <p>No official source entries match this freshness status and search filter.</p>
                <button
                  type="button"
                  className="ccef-btn ccef-btn--secondary"
                  onClick={() => {
                    setSourceFilter('all');
                    setSourceQuery('');
                  }}
                >
                  Show all sources
                </button>
              </div>
            ) : (
              <div className="ccef-source-grid">
                {visibleSources.map((src) => (
                  <SourceBadgeCard key={src.id} source={src} />
                ))}
              </div>
            )}

            <div className="ccef-step-footer">
              <button type="button" className="ccef-btn ccef-btn--secondary" onClick={() => goToStep(3)}>
                Back: Case progress
              </button>
              <button type="button" className="ccef-btn" onClick={() => goToStep(5)}>
                Next: Privacy-safe packet &amp; report
              </button>
            </div>
          </section>
        )}

        {stepIndex === 5 && (
          <section className="ccef-panel" aria-labelledby="ccef-step-heading-5">
            <h2 id="ccef-step-heading-5" ref={panelHeadingRef} tabIndex={-1}>
              Step 6: {STEPS[5].title}
            </h2>
            <p className="ccef-panel-lead">
              Keep personal details out of this browser tool. Anything resembling Aadhaar, PAN, OTP,
              passwords, email, phone, UPI, bank/card numbers, party names, or case/diary IDs is
              redacted in the session packet and excluded completely from the public-safe preview.
            </p>

            <div className="ccef-grid-2">
              <div className="ccef-field">
                <label htmlFor="ccef-short-label">Short personal label (optional, private)</label>
                <input
                  id="ccef-short-label"
                  type="text"
                  value={form.shortLabel}
                  onChange={(e) => updateField('shortLabel', e.target.value)}
                  placeholder="e.g., Appliance warranty reminder"
                />
              </div>

              <div className="ccef-field">
                <label htmlFor="ccef-case-ref">
                  Case / diary reference (DO NOT enter publicly)
                </label>
                <input
                  id="ccef-case-ref"
                  type="text"
                  value={form.caseReference}
                  onChange={(e) => updateField('caseReference', e.target.value)}
                  placeholder="Excluded from public preview"
                />
                {caseRefPii.hasSensitiveData && (
                  <p className="ccef-hint">
                    Sensitive pattern detected ({caseRefPii.labels.join(', ')}) — blocked from public
                    preview and redacted from packets.
                  </p>
                )}
              </div>

              <div className="ccef-field ccef-field--wide">
                <label htmlFor="ccef-summary">Non-sensitive factual reminder (optional)</label>
                <textarea
                  id="ccef-summary"
                  rows={3}
                  value={form.factualSummary}
                  onChange={(e) => updateField('factualSummary', e.target.value)}
                  placeholder="General timeline notes only. Do not enter Aadhaar, passwords, OTPs, bank details, or party names."
                />
              </div>
            </div>

            {validation.warnings.privacy && (
              <div className="ccef-banner ccef-banner--warn" role="status">
                <strong>Automatic redaction triggered:</strong>
                <p>{validation.warnings.privacy}</p>
              </div>
            )}

            <div className="ccef-grid-2" style={{ marginTop: 14 }}>
              <div className="ccef-result-box">
                <h3>Session-only personal packet (redacted)</h3>
                <p className="ccef-hint">Kept in memory only; never uploaded.</p>
                <pre className="ccef-pre">{sessionPacket}</pre>
                <div className="ccef-actions">
                  <button
                    type="button"
                    className="ccef-btn"
                    onClick={() => handleCopy(sessionPacket, 'Session packet')}
                  >
                    Copy session packet
                  </button>
                  <button
                    type="button"
                    className="ccef-btn ccef-btn--secondary"
                    onClick={() => handleDownload('consumer-commission-readiness.txt', sessionPacket)}
                  >
                    Download .txt
                  </button>
                  <button type="button" className="ccef-btn ccef-btn--secondary" onClick={handlePrint}>
                    Print
                  </button>
                </div>
              </div>

              <div className="ccef-result-box">
                <h3>Public-safe preview (sensitive fields stripped)</h3>
                <p className="ccef-hint">
                  Proves personal labels, case/diary references, and free-text notes cannot appear in
                  public views.
                </p>
                <dl className="ccef-hint" style={{ margin: '8px 0 0' }}>
                  <div>
                    <strong>Jurisdiction:</strong> {publicPreview.jurisdictionLabel}
                  </div>
                  <div>
                    <strong>Locality (redacted):</strong> {publicPreview.generalLocality}
                  </div>
                  <div>
                    <strong>Pathway:</strong> {publicPreview.filingPathway}
                  </div>
                  <div>
                    <strong>Indicative forum:</strong> {publicPreview.indicativeForum}
                  </div>
                  <div>
                    <strong>Checklist progress:</strong> {publicPreview.checklistProgress}
                  </div>
                </dl>
                <pre className="ccef-pre">{publicPacket}</pre>
                <div className="ccef-actions">
                  <button
                    type="button"
                    className="ccef-btn ccef-btn--secondary"
                    onClick={() => handleCopy(publicPacket, 'Public-safe summary')}
                  >
                    Copy public-safe summary
                  </button>
                </div>
              </div>
            </div>

            <div className="ccef-result-box">
              <h3>Report incorrect, outdated, or conflicting information</h3>
              <p className="ccef-hint">
                Nothing is sent automatically. Prepare a redacted report below, verify it contains no
                personal or case data, and submit it via the project GitHub issue form.
              </p>
              <div className="ccef-grid-2">
                <div className="ccef-field">
                  <label htmlFor="ccef-report-source">Affected official source</label>
                  <select
                    id="ccef-report-source"
                    value={reportSourceId}
                    onChange={(e) => setReportSourceId(e.target.value)}
                  >
                    {SOURCE_CATALOG.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ccef-field">
                  <label htmlFor="ccef-report-note">What looks wrong or outdated?</label>
                  <input
                    id="ccef-report-note"
                    type="text"
                    value={reportNote}
                    onChange={(e) => setReportNote(e.target.value)}
                    placeholder="e.g., District bench link changed or circular updated"
                  />
                  {reportPii.hasSensitiveData && (
                    <p className="ccef-hint">
                      Redacted in template: {redactSensitiveText(reportNote)}
                    </p>
                  )}
                </div>
              </div>
              <pre className="ccef-pre">{reportTemplate}</pre>
              <div className="ccef-actions">
                <button
                  type="button"
                  className="ccef-btn ccef-btn--secondary"
                  onClick={() => handleCopy(reportTemplate, 'Issue report template')}
                >
                  Copy report template
                </button>
                <a
                  className="ccef-btn"
                  href={REPO_ISSUE_REPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
                >
                  Open GitHub issue form
                </a>
              </div>
            </div>

            <div className="ccef-step-footer">
              <button type="button" className="ccef-btn ccef-btn--secondary" onClick={() => goToStep(4)}>
                Back: Sources
              </button>
              <button type="button" className="ccef-btn ccef-btn--secondary" onClick={handleResetAll}>
                Clear all session data
              </button>
            </div>
          </section>
        )}
      </main>

      <p className="ccef-status-line" role="status" aria-live="polite">
        {announcement || `Viewing step ${stepIndex + 1} of ${STEPS.length}: ${currentStep.title}.`}
      </p>
    </div>
  );
}

export default function ConsumerCommissionEfilingAssistant(props) {
  return (
    <WorkspaceErrorBoundary>
      <AssistantContent {...props} />
    </WorkspaceErrorBoundary>
  );
}
