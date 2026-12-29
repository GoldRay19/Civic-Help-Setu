import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ALL_FRESHNESS_STATUSES,
  AUTHORITY_LEVELS,
  BASELINE_ISSUE_ID,
  CLASS_BANDS,
  DATA_FLOW_DISCLOSURE,
  DEFAULT_REFERENCE_DATE,
  FEATURE_TITLE,
  FRESHNESS_META,
  FRESHNESS_POLICY,
  ISSUE_ID,
  JURISDICTION_PROFILES,
  LOCAL_BODY_TYPES,
  REPORT_INCORRECT_INFO_CONFIG,
  SCHOOL_SYSTEMS,
  STATUS_EXPLANATIONS,
  TRANSFER_MODES,
  WORKFLOW_FORM_FIELDS,
} from './catalog.js';
import {
  buildIncorrectInfoReport,
  buildJsonExportPayload,
  buildPreparationPacket,
  filterSources,
  resolveTransferWorkflow,
  validateCaseForm,
} from './engine.js';
import { SESSION_STORAGE_POLICY, assessPrivacyRisk } from './privacy.js';
import './workspace.css';

const TABS = [
  { id: 'route', label: '1. Route & Rules' },
  { id: 'stages', label: '2. Process & Statuses' },
  { id: 'checklist', label: '3. Document Checklist' },
  { id: 'sources', label: '4. Official Sources & Alerts' },
  { id: 'escalation', label: '5. Escalation Packet' },
  { id: 'privacy', label: '6. Data Flow & Report Error' },
];

const DEFAULT_ROUTE_STATE = {
  originStateId: 'maharashtra',
  destinationStateId: 'karnataka',
  schoolSystem: 'state_govt',
  localBodyType: 'municipal_corp',
  classBand: 'elementary_1_8',
  transferMode: 'inter_state',
  tcDelayed: false,
  apaarMismatch: false,
  needsCwsnSupport: false,
  hasScholarshipContinuity: false,
};

function FreshnessBadge({ status, label }) {
  const safeStatus = FRESHNESS_META[status] ? status : 'unverified';
  const text = label || FRESHNESS_META[safeStatus].shortLabel;
  return <span className={`stic-badge is-${safeStatus}`}>{text}</span>;
}

function PointOfUseSourceList({ sources }) {
  if (!sources || sources.length === 0) {
    return (
      <p className="stic-unavailable-note">
        No linked online official source is recorded for this step; verify at the local BEO or
        Municipal Education Office.
      </p>
    );
  }
  return (
    <div className="stic-inline-sources" aria-label="Linked official sources and freshness">
      {sources.map((src) => (
        <div className="stic-inline-source-row" key={src.id}>
          <div>
            <FreshnessBadge status={src.freshnessStatus} label={src.freshnessShortLabel} />{' '}
            <strong>{src.name}</strong>{' '}
            <span className="stic-field-hint">
              · {src.issuingAuthority} · Verified {src.lastVerified || 'Unverified'} ·{' '}
              {src.ruleVersion}
            </span>
          </div>
          {src.safeUrl ? (
            <a
              className="stic-link"
              href={src.safeUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Official source ↗
            </a>
          ) : (
            <span className="stic-unavailable-note">
              Link unavailable — verify at issuing office
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

export default function SchoolTransferInterstateContinuity({
  embedded = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialLoading = false,
  initialOffline = null,
  initialError = null,
  initialTab = 'route',
}) {
  const baseId = useId();
  const tabRefs = useRef([]);
  const errorSummaryRef = useRef(null);
  const mainPanelRef = useRef(null);
  const HeadingTag = embedded ? 'h2' : 'h1';
  const SubHeadingTag = embedded ? 'h3' : 'h2';
  const WrapperTag = embedded ? 'section' : 'main';

  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.id === initialTab) ? initialTab : 'route',
  );
  const [routeState, setRouteState] = useState(DEFAULT_ROUTE_STATE);
  const [checkedItems, setCheckedItems] = useState({});
  const [formValues, setFormValues] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [generatedPacket, setGeneratedPacket] = useState('');
  const [sourceLevelFilter, setSourceLevelFilter] = useState('All');
  const [sourceStatusFilter, setSourceStatusFilter] = useState('All');
  const [sourceQuery, setSourceQuery] = useState('');
  const [checklistQuery, setChecklistQuery] = useState('');
  const [statusQuery, setStatusQuery] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [isLoading, setIsLoading] = useState(Boolean(initialLoading));
  const [runtimeError, setRuntimeError] = useState(initialError);
  const [reportDraft, setReportDraft] = useState({
    sourceId: '',
    issueCategory: 'outdated-circular',
    officialUrl: '',
    description: '',
  });
  const [generatedReport, setGeneratedReport] = useState(null);
  const [isOffline, setIsOffline] = useState(() => {
    if (typeof initialOffline === 'boolean') return initialOffline;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  useEffect(() => {
    if (typeof initialOffline === 'boolean' || typeof window === 'undefined') return undefined;
    const handleOffline = () => {
      setIsOffline(true);
      setAnnouncement(
        'You appear to be offline. Session guidance remains available, but live official portal verification requires connectivity.',
      );
    };
    const handleOnline = () => {
      setIsOffline(false);
      setAnnouncement('Connection restored. Verify linked official portals directly.');
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [initialOffline]);

  const resolvedResult = useMemo(() => {
    try {
      return {
        workflow: resolveTransferWorkflow(routeState, referenceDate),
        error: null,
      };
    } catch (err) {
      return {
        workflow: null,
        error: err instanceof Error ? err.message : 'Unable to resolve transfer pathway.',
      };
    }
  }, [routeState, referenceDate]);

  const workflow = resolvedResult.workflow;
  const effectiveError = runtimeError || resolvedResult.error;

  const filteredSources = useMemo(() => {
    if (!workflow) return [];
    return filterSources(workflow.sources, {
      level: sourceLevelFilter,
      status: sourceStatusFilter,
      query: sourceQuery,
    });
  }, [workflow, sourceLevelFilter, sourceStatusFilter, sourceQuery]);

  const filteredStatuses = useMemo(() => {
    const term = statusQuery.trim().toLowerCase();
    if (!term) return STATUS_EXPLANATIONS;
    return STATUS_EXPLANATIONS.filter((item) =>
      [item.label, item.meaning, item.nextStep, item.authorityLevel]
        .join(' ')
        .toLowerCase()
        .includes(term),
    );
  }, [statusQuery]);

  const filteredChecklistGroups = useMemo(() => {
    if (!workflow) return [];
    const term = checklistQuery.trim().toLowerCase();
    if (!term) return workflow.checklistGroups;
    return workflow.checklistGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) =>
          [item.text, item.reason, group.heading].join(' ').toLowerCase().includes(term),
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [workflow, checklistQuery]);

  const checklistStats = useMemo(() => {
    if (!workflow) return { total: 0, completed: 0, percent: 0 };
    const allItems = workflow.checklistGroups.flatMap((group) => group.items);
    const completed = allItems.filter((item) => Boolean(checkedItems[item.id])).length;
    const total = allItems.length;
    return {
      total,
      completed,
      percent: total ? Math.round((completed / total) * 100) : 0,
    };
  }, [workflow, checkedItems]);

  const livePrivacy = useMemo(() => assessPrivacyRisk(formValues), [formValues]);

  const handleRouteChange = (key, value) => {
    setRouteState((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'transferMode' && value !== 'inter_state') {
        next.destinationStateId = next.originStateId;
      } else if (
        key === 'originStateId' &&
        prev.transferMode !== 'inter_state'
      ) {
        next.destinationStateId = value;
      } else if (
        key === 'schoolSystem' &&
        (value === 'kvs' || value === 'nvs')
      ) {
        next.localBodyType = 'central_campus';
      }
      return next;
    });
    setGeneratedPacket('');
    setAnnouncement('Transfer pathway updated to match the selected jurisdiction rules.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[nextIndex]?.focus();
      setAnnouncement(`Switched to ${targetTab.label}`);
    }
  };

  const toggleChecklistItem = (id) => {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleMarkAllChecklist = () => {
    if (!workflow) return;
    const next = { ...checkedItems };
    workflow.checklistGroups.forEach((group) => {
      group.items.forEach((item) => {
        next[item.id] = true;
      });
    });
    setCheckedItems(next);
    setAnnouncement('All visible checklist items marked ready.');
  };

  const handleClearChecklist = () => {
    setCheckedItems({});
    setAnnouncement('Checklist progress cleared.');
  };

  const handleFormValueChange = (fieldId, value) => {
    setFormValues((prev) => ({ ...prev, [fieldId]: value }));
    setFieldErrors((prev) => {
      if (!prev[fieldId]) return prev;
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
    setGeneratedPacket('');
  };

  const handleGeneratePacket = (event) => {
    event.preventDefault();
    if (!workflow) return;
    const result = validateCaseForm(formValues);
    setFieldErrors(result.fieldErrors);
    if (!result.valid) {
      setGeneratedPacket('');
      setAnnouncement(`Please fix ${result.errors.length} validation error(s) before generating.`);
      window.setTimeout(() => errorSummaryRef.current?.focus(), 0);
      return;
    }
    const packet = buildPreparationPacket(workflow, formValues, checkedItems, { redact: true });
    setGeneratedPacket(packet);
    setAnnouncement(
      result.privacy.hasSensitiveData
        ? 'Preparation packet generated with automatic sensitive-data redaction applied.'
        : 'Preparation packet generated in current browser session only.',
    );
  };

  const handleCopyText = async (text, label) => {
    if (!text) return;
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(text);
      setAnnouncement(`${label} copied to clipboard.`);
    } catch {
      setAnnouncement(
        `Clipboard is unavailable in this browser. Select the text manually or use Download.`,
      );
    }
  };

  const handleDownloadFile = (filename, content, mimeType, label) => {
    try {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setAnnouncement(`${label} downloaded.`);
    } catch {
      setRuntimeError(`Unable to download ${label}. Copy the visible text manually instead.`);
    }
  };

  const handleDownloadJson = () => {
    if (!workflow) return;
    const validation = validateCaseForm(formValues);
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setAnnouncement('Complete required fields before downloading JSON.');
      window.setTimeout(() => errorSummaryRef.current?.focus(), 0);
      return;
    }
    const payload = buildJsonExportPayload(workflow, formValues, checkedItems);
    handleDownloadFile(
      'school-transfer-preparation-packet.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
      'Redacted JSON packet',
    );
  };

  const handleResetSession = () => {
    setRouteState(DEFAULT_ROUTE_STATE);
    setCheckedItems({});
    setFormValues({});
    setFieldErrors({});
    setGeneratedPacket('');
    setSourceLevelFilter('All');
    setSourceStatusFilter('All');
    setSourceQuery('');
    setChecklistQuery('');
    setStatusQuery('');
    setReportDraft({
      sourceId: '',
      issueCategory: 'outdated-circular',
      officialUrl: '',
      description: '',
    });
    setGeneratedReport(null);
    setRuntimeError(null);
    setIsLoading(false);
    setAnnouncement('All session-only inputs, filters, and checklist progress have been cleared.');
  };

  const handleBuildReport = (event) => {
    event.preventDefault();
    const report = buildIncorrectInfoReport({
      ...reportDraft,
      context: {
        originStateId: routeState.originStateId,
        destinationStateId: routeState.destinationStateId,
        schoolSystem: routeState.schoolSystem,
        localBodyType: routeState.localBodyType,
        classBand: routeState.classBand,
        transferMode: routeState.transferMode,
      },
    });
    setGeneratedReport(report);
    setAnnouncement(
      report.hadRedactions
        ? 'Public report draft generated with detected sensitive details redacted.'
        : 'Public report draft generated. Review before opening an issue.',
    );
  };

  const handleRetryFromError = () => {
    setRuntimeError(null);
    setIsLoading(false);
    setAnnouncement('Workspace state reset after error recovery.');
  };

  const errorEntries = Object.entries(fieldErrors);

  return (
    <WrapperTag
      className={`stic-shell${embedded ? ' is-embedded' : ''}`}
      data-testid="school-transfer-interstate-continuity"
      aria-label={FEATURE_TITLE}
    >
      <a
        href={`#${baseId}-tabpanel-${activeTab}`}
        className="stic-skip-link"
        onClick={(e) => {
          e.preventDefault();
          mainPanelRef.current?.focus();
        }}
      >
        Skip to active workflow section
      </a>

      <header className="stic-hero">
        <p className="stic-eyebrow">
          Civic Help Setu · Education & Continuity · Issue #{BASELINE_ISSUE_ID} / #{ISSUE_ID}
        </p>
        <HeadingTag>{FEATURE_TITLE}</HeadingTag>
        <p className="stic-hero-lead">
          Navigate government school transfers and inter-state student record continuity across
          Central, State/UT, District, and Local-Body authorities — with verified official sources,
          freshness checks, conflict flags, and privacy-safe preparation tools.
        </p>

        <div className="stic-scope-banner" role="note">
          <strong>Important scope boundary:</strong> Civic Help Setu is an{' '}
          <strong>information and navigation aid only</strong>. It is{' '}
          <strong>not</strong> a government service, admission portal, legal determination,
          emergency dispatch system, or guarantee of transfer approval, eligibility, or outcome.
          Always confirm current deadlines directly with the competent authority.
        </div>

        {isOffline ? (
          <div className="stic-status-banner is-offline" role="status">
            <strong>Offline mode active:</strong> You can still configure your transfer route,
            checklist, and session-only preparation packet locally. Opening linked official portals
            and verifying newly published circulars requires an internet connection.
          </div>
        ) : null}

        <div className="stic-hero-meta" aria-label="Workspace guarantees">
          <span className="stic-pill">Session-only memory (zero server storage)</span>
          <span className="stic-pill">No public submission feed</span>
          <span className="stic-pill">Auto-redaction on export</span>
          <span className="stic-pill">Reference date: {referenceDate}</span>
        </div>
      </header>

      {isLoading ? (
        <section
          className="stic-panel stic-loading-state"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <SubHeadingTag>Loading jurisdiction guidance…</SubHeadingTag>
          <p>Evaluating official source freshness and authority pathways.</p>
          <div className="stic-actions" style={{ justifyContent: 'center' }}>
            <button
              type="button"
              className="stic-btn is-secondary"
              onClick={() => setIsLoading(false)}
            >
              Show workspace now
            </button>
          </div>
        </section>
      ) : effectiveError ? (
        <section
          className="stic-status-banner is-error"
          role="alert"
          aria-live="assertive"
        >
          <SubHeadingTag>Unable to render transfer workflow</SubHeadingTag>
          <p>{effectiveError}</p>
          <div className="stic-actions">
            <button type="button" className="stic-btn" onClick={handleRetryFromError}>
              Retry & recover
            </button>
            <button
              type="button"
              className="stic-btn is-secondary"
              onClick={handleResetSession}
            >
              Reset session data
            </button>
          </div>
        </section>
      ) : workflow ? (
        <>
          <section className="stic-summary-strip" aria-label="Current transfer snapshot">
            <div className="stic-metric-card">
              <span className="stic-metric-label">Route</span>
              <span className="stic-metric-value">
                {workflow.jurisdictionSummary.routeLabel}
              </span>
            </div>
            <div className="stic-metric-card">
              <span className="stic-metric-label">School system</span>
              <span className="stic-metric-value">{workflow.schoolSystem.shortLabel}</span>
            </div>
            <div className="stic-metric-card">
              <span className="stic-metric-label">RTE Sec. 5(3)</span>
              <span className="stic-metric-value">
                {workflow.classBand.rteProtected ? 'Covered (1–8)' : 'Check Board Rules'}
              </span>
            </div>
            <div className="stic-metric-card">
              <span className="stic-metric-label">Checklist ready</span>
              <span className="stic-metric-value">
                {checklistStats.completed} / {checklistStats.total} ({checklistStats.percent}%)
              </span>
            </div>
            <div className="stic-metric-card">
              <span className="stic-metric-label">Source alerts</span>
              <span className="stic-metric-value">
                {workflow.freshnessCounts.conflicting} conflict · {workflow.freshnessCounts.stale}{' '}
                stale · {workflow.freshnessCounts.unavailable} unavailable
              </span>
            </div>
          </section>

          <div
            className="stic-tablist"
            role="tablist"
            aria-label="Government school transfer workflow sections"
          >
            {TABS.map((tab, index) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`${baseId}-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  className="stic-tab"
                  aria-selected={selected}
                  aria-controls={`${baseId}-tabpanel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setAnnouncement(`Opened ${tab.label}`);
                  }}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            ref={mainPanelRef}
            tabIndex={-1}
            id={`${baseId}-tabpanel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${activeTab}`}
          >
            {activeTab === 'route' ? (
              <section className="stic-panel" aria-label="Jurisdiction selector and decision points">
                <div className="stic-panel-header">
                  <div>
                    <SubHeadingTag>Select your jurisdiction & transfer conditions</SubHeadingTag>
                    <p>
                      Rules differ across central autonomous bodies, states/UTs, districts, and
                      municipal/panchayat offices. One jurisdiction’s rule is never applied
                      universally.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="stic-btn is-secondary"
                    onClick={handleResetSession}
                  >
                    Reset session data
                  </button>
                </div>

                <div className="stic-grid">
                  <div className="stic-field">
                    <label htmlFor={`${baseId}-transfer-mode`}>Transfer type</label>
                    <select
                      id={`${baseId}-transfer-mode`}
                      value={routeState.transferMode}
                      onChange={(e) => handleRouteChange('transferMode', e.target.value)}
                    >
                      {TRANSFER_MODES.map((mode) => (
                        <option key={mode.id} value={mode.id}>
                          {mode.label}
                        </option>
                      ))}
                    </select>
                    <p className="stic-field-hint">{workflow.transferMode.note}</p>
                  </div>

                  <div className="stic-field">
                    <label htmlFor={`${baseId}-origin-state`}>Origin State / UT</label>
                    <select
                      id={`${baseId}-origin-state`}
                      value={routeState.originStateId}
                      onChange={(e) => handleRouteChange('originStateId', e.target.value)}
                    >
                      {JURISDICTION_PROFILES.map((profile) => (
                        <option key={profile.id} value={profile.id}>
                          {profile.name}
                        </option>
                      ))}
                    </select>
                    <p className="stic-field-hint">
                      EMIS: {workflow.originProfile.emisPortalName}
                    </p>
                  </div>

                  <div className="stic-field">
                    <label htmlFor={`${baseId}-dest-state`}>Destination State / UT</label>
                    <select
                      id={`${baseId}-dest-state`}
                      value={routeState.destinationStateId}
                      disabled={routeState.transferMode !== 'inter_state'}
                      onChange={(e) => handleRouteChange('destinationStateId', e.target.value)}
                    >
                      {JURISDICTION_PROFILES.map((profile) => (
                        <option key={profile.id} value={profile.id}>
                          {profile.name}
                        </option>
                      ))}
                    </select>
                    <p className="stic-field-hint">
                      EMIS: {workflow.destinationProfile.emisPortalName}
                    </p>
                  </div>

                  <div className="stic-field">
                    <label htmlFor={`${baseId}-school-system`}>School governance / system</label>
                    <select
                      id={`${baseId}-school-system`}
                      value={routeState.schoolSystem}
                      onChange={(e) => handleRouteChange('schoolSystem', e.target.value)}
                    >
                      {SCHOOL_SYSTEMS.map((sys) => (
                        <option key={sys.id} value={sys.id}>
                          {sys.label}
                        </option>
                      ))}
                    </select>
                    <p className="stic-field-hint">{workflow.schoolSystem.rteApplicability}</p>
                  </div>

                  <div className="stic-field">
                    <label htmlFor={`${baseId}-local-body`}>Local-body context</label>
                    <select
                      id={`${baseId}-local-body`}
                      value={routeState.localBodyType}
                      onChange={(e) => handleRouteChange('localBodyType', e.target.value)}
                    >
                      {LOCAL_BODY_TYPES.map((body) => (
                        <option key={body.id} value={body.id}>
                          {body.label}
                        </option>
                      ))}
                    </select>
                    <p className="stic-field-hint">{workflow.localBody.officeName}</p>
                  </div>

                  <div className="stic-field">
                    <label htmlFor={`${baseId}-class-band`}>Class band</label>
                    <select
                      id={`${baseId}-class-band`}
                      value={routeState.classBand}
                      onChange={(e) => handleRouteChange('classBand', e.target.value)}
                    >
                      {CLASS_BANDS.map((band) => (
                        <option key={band.id} value={band.id}>
                          {band.label}
                        </option>
                      ))}
                    </select>
                    <p className="stic-field-hint">{workflow.classBand.note}</p>
                  </div>
                </div>

                <div className="stic-toggles" role="group" aria-label="Special continuity flags">
                  <label className="stic-checkbox-row">
                    <input
                      type="checkbox"
                      checked={routeState.tcDelayed}
                      onChange={(e) => handleRouteChange('tcDelayed', e.target.checked)}
                    />
                    <span>Physical TC is delayed, withheld, or unavailable</span>
                  </label>
                  <label className="stic-checkbox-row">
                    <input
                      type="checkbox"
                      checked={routeState.apaarMismatch}
                      onChange={(e) => handleRouteChange('apaarMismatch', e.target.checked)}
                    />
                    <span>APAAR / Aadhaar demographic mismatch or consent declined</span>
                  </label>
                  <label className="stic-checkbox-row">
                    <input
                      type="checkbox"
                      checked={routeState.needsCwsnSupport}
                      onChange={(e) => handleRouteChange('needsCwsnSupport', e.target.checked)}
                    />
                    <span>CWSN / IEP / exam-accommodation continuity needed</span>
                  </label>
                  <label className="stic-checkbox-row">
                    <input
                      type="checkbox"
                      checked={routeState.hasScholarshipContinuity}
                      onChange={(e) =>
                        handleRouteChange('hasScholarshipContinuity', e.target.checked)
                      }
                    />
                    <span>State scholarship / DBT / welfare continuity active</span>
                  </label>
                </div>

                {workflow.gaps.length > 0 ? (
                  <div className="stic-stack" style={{ marginTop: '1rem' }} aria-label="Coverage and freshness gaps">
                    {workflow.gaps.map((gap) => (
                      <div key={gap.id} className={`stic-card is-${gap.status}`} role="note">
                        <div className="stic-card-top">
                          <strong>Data freshness / coverage notice</strong>
                          <FreshnessBadge status={gap.status} />
                        </div>
                        <p>{gap.message}</p>
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="stic-grid-2" style={{ marginTop: '1rem' }}>
                  <div className="stic-card is-muted">
                    <h3>Origin nuance ({workflow.originProfile.name})</h3>
                    <p>{workflow.originProfile.tcWorkflowNote}</p>
                    <p className="stic-field-hint">{workflow.originProfile.localBodyNuance}</p>
                    <p className="stic-field-hint">
                      <strong>Caution:</strong> {workflow.originProfile.caveat}
                    </p>
                  </div>
                  <div className="stic-card is-muted">
                    <h3>Destination nuance ({workflow.destinationProfile.name})</h3>
                    <p>{workflow.destinationProfile.migrationNote}</p>
                    <p className="stic-field-hint">
                      {workflow.destinationProfile.localBodyNuance}
                    </p>
                    <p className="stic-field-hint">
                      <strong>Caution:</strong> {workflow.destinationProfile.caveat}
                    </p>
                  </div>
                </div>

                <div style={{ marginTop: '1rem' }}>
                  <h3>Decision points triggered for this route</h3>
                  <div className="stic-grid">
                    {workflow.decisionNotes.map((note) => (
                      <div className="stic-card" key={note.id}>
                        <div className="stic-card-top">
                          <h4>{note.question}</h4>
                          <span className="stic-pill">{note.level}</span>
                        </div>
                        <p>{note.outcome}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ marginTop: '1rem' }}>
                  <h3>Competent authority & escalation ladder</h3>
                  <div className="stic-grid">
                    {workflow.authorityPathway.map((entry) => (
                      <div className="stic-card" key={`${entry.level}-${entry.body}`}>
                        <span className="stic-pill">{entry.level}</span>
                        <h4 style={{ marginTop: '0.45rem' }}>{entry.body}</h4>
                        <p>{entry.role}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            ) : null}

            {activeTab === 'stages' ? (
              <section className="stic-panel" aria-label="Official process stages and status explanations">
                <div className="stic-panel-header">
                  <div>
                    <SubHeadingTag>Official process stages</SubHeadingTag>
                    <p>
                      Each stage shows its issuing authority level, blocking risks, and linked
                      official sources with freshness indicators at the point of use.
                    </p>
                  </div>
                </div>

                <div className="stic-stack">
                  {workflow.stages.map((stage) => (
                    <article className="stic-card" key={stage.id}>
                      <div className="stic-card-top">
                        <h3>
                          Stage {stage.step}: {stage.title}
                        </h3>
                        <span className="stic-pill">{stage.level}</span>
                      </div>
                      <p>{stage.summary}</p>
                      <div className="stic-source-meta">
                        <div>
                          <strong>Typical timeline:</strong> {stage.typicalWindow}
                        </div>
                        <div>
                          <strong>Expected output:</strong> {stage.output}
                        </div>
                        <div>
                          <strong>Common blocker:</strong> {stage.blockingRisk}
                        </div>
                      </div>
                      <PointOfUseSourceList sources={stage.sources} />
                    </article>
                  ))}
                </div>

                <div style={{ marginTop: '1.5rem' }}>
                  <div className="stic-panel-header">
                    <div>
                      <h3>Status explanations (plain language)</h3>
                      <p>Search what a status on a school desk, UDISE+, or EMIS screen means.</p>
                    </div>
                    <div className="stic-field" style={{ minWidth: '240px' }}>
                      <label htmlFor={`${baseId}-status-search`}>Filter statuses</label>
                      <input
                        id={`${baseId}-status-search`}
                        type="search"
                        value={statusQuery}
                        onChange={(e) => setStatusQuery(e.target.value)}
                        placeholder="e.g., provisional, APAAR, mismatch…"
                      />
                    </div>
                  </div>

                  {filteredStatuses.length === 0 ? (
                    <div className="stic-empty-state">
                      <p>No status explanations match “{statusQuery}”.</p>
                      <button
                        type="button"
                        className="stic-btn is-secondary"
                        onClick={() => setStatusQuery('')}
                      >
                        Clear status filter
                      </button>
                    </div>
                  ) : (
                    <div className="stic-grid">
                      {filteredStatuses.map((item) => (
                        <article className="stic-card is-muted" key={item.code}>
                          <div className="stic-card-top">
                            <h4>{item.label}</h4>
                            <span className="stic-pill">{item.authorityLevel}</span>
                          </div>
                          <p>
                            <strong>Meaning:</strong> {item.meaning}
                          </p>
                          <p>
                            <strong>Next step:</strong> {item.nextStep}
                          </p>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            ) : null}

            {activeTab === 'checklist' ? (
              <section className="stic-panel" aria-label="Document preparation checklist">
                <div className="stic-panel-header">
                  <div>
                    <SubHeadingTag>Tailored document & preparation checklist</SubHeadingTag>
                    <p>
                      {checklistStats.completed} of {checklistStats.total} items marked ready (
                      {checklistStats.percent}%). Keep original documents offline — do not upload
                      or type student IDs here.
                    </p>
                  </div>
                  <div className="stic-field" style={{ minWidth: '230px' }}>
                    <label htmlFor={`${baseId}-checklist-search`}>Filter checklist</label>
                    <input
                      id={`${baseId}-checklist-search`}
                      type="search"
                      value={checklistQuery}
                      onChange={(e) => setChecklistQuery(e.target.value)}
                      placeholder="e.g., PEN, migration, IEP…"
                    />
                  </div>
                </div>

                <div
                  className="stic-progress-track"
                  role="progressbar"
                  aria-valuenow={checklistStats.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Document preparation progress"
                >
                  <div
                    className="stic-progress-fill"
                    style={{ width: `${checklistStats.percent}%` }}
                  />
                </div>

                <div className="stic-actions" style={{ marginTop: 0, marginBottom: '1rem' }}>
                  <button type="button" className="stic-btn" onClick={handleMarkAllChecklist}>
                    Mark all ready
                  </button>
                  <button
                    type="button"
                    className="stic-btn is-secondary"
                    onClick={handleClearChecklist}
                  >
                    Clear checklist
                  </button>
                  {checklistQuery ? (
                    <button
                      type="button"
                      className="stic-btn is-secondary"
                      onClick={() => setChecklistQuery('')}
                    >
                      Clear filter
                    </button>
                  ) : null}
                </div>

                {filteredChecklistGroups.length === 0 ? (
                  <div className="stic-empty-state">
                    <p>No checklist items match “{checklistQuery}”.</p>
                    <button
                      type="button"
                      className="stic-btn is-secondary"
                      onClick={() => setChecklistQuery('')}
                    >
                      Show full checklist
                    </button>
                  </div>
                ) : (
                  filteredChecklistGroups.map((group) => (
                    <fieldset className="stic-checklist-group" key={group.id}>
                      <legend>{group.heading}</legend>
                      {group.items.map((item) => (
                        <label className="stic-checklist-item" key={item.id}>
                          <input
                            type="checkbox"
                            checked={Boolean(checkedItems[item.id])}
                            onChange={() => toggleChecklistItem(item.id)}
                          />
                          <span>
                            <strong>{item.text}</strong>{' '}
                            {item.required ? (
                              <span className="stic-pill">Core</span>
                            ) : (
                              <span className="stic-pill">Situational</span>
                            )}
                            <br />
                            <span className="stic-field-hint">{item.reason}</span>
                          </span>
                        </label>
                      ))}
                    </fieldset>
                  ))
                )}
              </section>
            ) : null}

            {activeTab === 'sources' ? (
              <section className="stic-panel" aria-label="Official sources, freshness and conflict alerts">
                <div className="stic-panel-header">
                  <div>
                    <SubHeadingTag>Official sources, freshness & conflict alerts</SubHeadingTag>
                    <p>
                      Review policy: {FRESHNESS_POLICY.reviewCadenceLabel} Incomplete,
                      conflicting, expired, and unavailable notices are shown explicitly rather than
                      hidden.
                    </p>
                  </div>
                </div>

                <div className="stic-stack" style={{ marginBottom: '1.25rem' }}>
                  <h3>Active conflict, outdated & coverage alerts</h3>
                  {workflow.alerts.map((alert) => (
                    <article className={`stic-card is-${alert.type}`} key={alert.id}>
                      <div className="stic-card-top">
                        <h4>{alert.title}</h4>
                        <FreshnessBadge status={alert.type} />
                      </div>
                      <p>{alert.summary}</p>
                      <p>
                        <strong>What to verify:</strong> {alert.whatToVerify}
                      </p>
                      <PointOfUseSourceList sources={alert.sources} />
                    </article>
                  ))}
                </div>

                <div className="stic-grid" style={{ marginBottom: '1rem' }}>
                  <div className="stic-field">
                    <label htmlFor={`${baseId}-src-query`}>Search official sources</label>
                    <input
                      id={`${baseId}-src-query`}
                      type="search"
                      value={sourceQuery}
                      onChange={(e) => setSourceQuery(e.target.value)}
                      placeholder="e.g., UDISE+, KVS, SARAL, RTE…"
                    />
                  </div>
                  <div className="stic-field">
                    <label htmlFor={`${baseId}-src-level`}>Authority level</label>
                    <select
                      id={`${baseId}-src-level`}
                      value={sourceLevelFilter}
                      onChange={(e) => setSourceLevelFilter(e.target.value)}
                    >
                      <option value="All">All levels</option>
                      {AUTHORITY_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="stic-field">
                    <label htmlFor={`${baseId}-src-status`}>Freshness status</label>
                    <select
                      id={`${baseId}-src-status`}
                      value={sourceStatusFilter}
                      onChange={(e) => setSourceStatusFilter(e.target.value)}
                    >
                      <option value="All">All statuses</option>
                      {ALL_FRESHNESS_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {FRESHNESS_META[st].shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {filteredSources.length === 0 ? (
                  <div className="stic-empty-state">
                    <p>No official sources match the selected filters.</p>
                    <button
                      type="button"
                      className="stic-btn is-secondary"
                      onClick={() => {
                        setSourceLevelFilter('All');
                        setSourceStatusFilter('All');
                        setSourceQuery('');
                      }}
                    >
                      Reset source filters
                    </button>
                  </div>
                ) : (
                  <div className="stic-stack">
                    {filteredSources.map((src) => (
                      <article className={`stic-card is-${src.freshnessStatus}`} key={src.id}>
                        <div className="stic-card-top">
                          <h4>{src.name}</h4>
                          <div>
                            <span className="stic-pill">{src.level}</span>{' '}
                            <FreshnessBadge
                              status={src.freshnessStatus}
                              label={src.freshnessLabel}
                            />
                          </div>
                        </div>
                        <p>{src.summary}</p>
                        <div className="stic-source-meta">
                          <div>
                            <strong>Issuing authority:</strong> {src.issuingAuthority}
                          </div>
                          <div>
                            <strong>Applicable geography:</strong> {src.applicableGeography}
                          </div>
                          <div>
                            <strong>Rule / notice version:</strong> {src.ruleVersion}
                          </div>
                          <div>
                            <strong>Last verified:</strong> {src.lastVerified || 'Unverified'}
                            {src.ageDays !== null ? ` (${src.ageDays}d ago)` : ''}
                          </div>
                        </div>
                        <p className="stic-field-hint">
                          <strong>Freshness guidance:</strong> {src.statusReason}{' '}
                          {src.freshnessAction}
                        </p>
                        <p className="stic-field-hint">
                          <strong>Availability:</strong> {src.availabilityNote}
                        </p>
                        <div className="stic-actions">
                          {src.safeUrl ? (
                            <a
                              className="stic-btn is-secondary"
                              href={src.safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Open official portal ↗
                            </a>
                          ) : (
                            <span className="stic-unavailable-note">
                              No canonical HTTPS URL available — confirm at District / Local office
                            </span>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            ) : null}

            {activeTab === 'escalation' ? (
              <section className="stic-panel" aria-label="Safe escalation preparation packet">
                <div className="stic-panel-header">
                  <div>
                    <SubHeadingTag>Session-only escalation & follow-up packet</SubHeadingTag>
                    <p>
                      Enter only minimal non-sensitive facts. Values stay in page memory only and
                      are automatically redacted for PII before copying or downloading.
                    </p>
                  </div>
                </div>

                {errorEntries.length > 0 ? (
                  <div
                    ref={errorSummaryRef}
                    tabIndex={-1}
                    className="stic-error-summary"
                    role="alert"
                  >
                    <strong>Please correct these fields before generating your packet:</strong>
                    <ul>
                      {errorEntries.map(([fieldId, msg]) => (
                        <li key={fieldId}>{msg}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {livePrivacy.hasSensitiveData ? (
                  <div className="stic-privacy-warning" role="alert">
                    <strong>Privacy safeguard active:</strong> {livePrivacy.warnings[0]}
                  </div>
                ) : null}

                <form onSubmit={handleGeneratePacket} noValidate>
                  <div className="stic-grid-2">
                    {WORKFLOW_FORM_FIELDS.map((field) => {
                      const errorMsg = fieldErrors[field.id];
                      const inputId = `${baseId}-form-${field.id}`;
                      const errId = `${inputId}-error`;
                      return (
                        <div className="stic-field" key={field.id}>
                          <label htmlFor={inputId}>
                            {field.label}
                            {field.required ? ' *' : ''}
                          </label>
                          {field.type === 'select' ? (
                            <select
                              id={inputId}
                              value={formValues[field.id] || ''}
                              aria-invalid={Boolean(errorMsg)}
                              aria-describedby={errorMsg ? errId : undefined}
                              onChange={(e) => handleFormValueChange(field.id, e.target.value)}
                            >
                              <option value="">Choose an option</option>
                              {(field.options || []).map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : field.type === 'textarea' ? (
                            <textarea
                              id={inputId}
                              rows={4}
                              value={formValues[field.id] || ''}
                              placeholder={field.placeholder}
                              aria-invalid={Boolean(errorMsg)}
                              aria-describedby={errorMsg ? errId : undefined}
                              onChange={(e) => handleFormValueChange(field.id, e.target.value)}
                            />
                          ) : (
                            <input
                              id={inputId}
                              type="text"
                              value={formValues[field.id] || ''}
                              placeholder={field.placeholder}
                              aria-invalid={Boolean(errorMsg)}
                              aria-describedby={errorMsg ? errId : undefined}
                              onChange={(e) => handleFormValueChange(field.id, e.target.value)}
                            />
                          )}
                          {errorMsg ? (
                            <p id={errId} className="stic-field-error">
                              {errorMsg}
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>

                  <div className="stic-actions">
                    <button type="submit" className="stic-btn">
                      Generate redacted packet
                    </button>
                    <button
                      type="button"
                      className="stic-btn is-secondary"
                      onClick={handleDownloadJson}
                    >
                      Download redacted JSON
                    </button>
                    <button
                      type="button"
                      className="stic-btn is-secondary"
                      onClick={() => window.print()}
                      disabled={!generatedPacket}
                    >
                      Print packet
                    </button>
                    <button
                      type="button"
                      className="stic-btn is-danger"
                      onClick={handleResetSession}
                    >
                      Reset all session data
                    </button>
                  </div>
                </form>

                {generatedPacket ? (
                  <div style={{ marginTop: '1rem' }}>
                    <h3>Generated redacted preparation record</h3>
                    <pre className="stic-pre" data-testid="generated-packet">
                      {generatedPacket}
                    </pre>
                    <div className="stic-actions">
                      <button
                        type="button"
                        className="stic-btn is-secondary"
                        onClick={() => handleCopyText(generatedPacket, 'Preparation packet')}
                      >
                        Copy packet
                      </button>
                      <button
                        type="button"
                        className="stic-btn is-secondary"
                        onClick={() =>
                          handleDownloadFile(
                            'school-transfer-preparation-packet.txt',
                            generatedPacket,
                            'text/plain;charset=utf-8',
                            'Preparation packet',
                          )
                        }
                      >
                        Download .txt packet
                      </button>
                    </div>
                  </div>
                ) : null}
              </section>
            ) : null}

            {activeTab === 'privacy' ? (
              <section className="stic-panel" aria-label="Data flow, storage policy and report incorrect information">
                <div className="stic-panel-header">
                  <div>
                    <SubHeadingTag>Data flow, privacy & report incorrect information</SubHeadingTag>
                    <p>
                      How this workflow handles data minimization, local memory, and source
                      maintenance.
                    </p>
                  </div>
                </div>

                <div className="stic-grid-2" style={{ marginBottom: '1.25rem' }}>
                  <div className="stic-card is-active">
                    <h3>Storage & privacy disclosure</h3>
                    <p>
                      <strong>Storage mode:</strong> {DATA_FLOW_DISCLOSURE.storageMode}
                    </p>
                    <p>
                      <strong>Server transmission:</strong> {DATA_FLOW_DISCLOSURE.serverTransmission}
                    </p>
                    <p>
                      <strong>Browser persistence:</strong> {DATA_FLOW_DISCLOSURE.browserPersistence}
                    </p>
                    <p>
                      <strong>Public views:</strong> {DATA_FLOW_DISCLOSURE.publicViewProtection}
                    </p>
                    <p className="stic-field-hint">
                      Policy flags: localStorage={String(SESSION_STORAGE_POLICY.usesLocalStorage)},
                      sessionStorage={String(SESSION_STORAGE_POLICY.usesSessionStorage)}, cookies=
                      {String(SESSION_STORAGE_POLICY.usesCookies)}, publicFeed=
                      {String(SESSION_STORAGE_POLICY.hasPublicSubmissionFeed)}
                    </p>
                  </div>
                  <div className="stic-card is-muted">
                    <h3>Source maintenance & freshness policy</h3>
                    <p>
                      <strong>Review cadence:</strong> {FRESHNESS_POLICY.reviewCadenceLabel}
                    </p>
                    <ul>
                      <li>
                        <strong>Active:</strong> Verified ≤ {FRESHNESS_POLICY.activeMaxDays} days
                        ago.
                      </li>
                      <li>
                        <strong>Stale:</strong> {FRESHNESS_POLICY.activeMaxDays + 1}–
                        {FRESHNESS_POLICY.staleMaxDays} days since review.
                      </li>
                      <li>
                        <strong>Expired:</strong> &gt; {FRESHNESS_POLICY.staleMaxDays} days or
                        superseded academic-session order.
                      </li>
                      <li>
                        <strong>Conflicting / Unverified / Unavailable:</strong> Surfaced inline so
                        users always verify directly with the issuing authority.
                      </li>
                    </ul>
                  </div>
                </div>

                <form className="stic-card" onSubmit={handleBuildReport} noValidate>
                  <h3>Report outdated or incorrect official information</h3>
                  <p className="stic-field-hint">{REPORT_INCORRECT_INFO_CONFIG.privacyRule}</p>
                  <div className="stic-grid" style={{ marginTop: '0.75rem' }}>
                    <div className="stic-field">
                      <label htmlFor={`${baseId}-rep-source`}>Affected source</label>
                      <select
                        id={`${baseId}-rep-source`}
                        value={reportDraft.sourceId}
                        onChange={(e) =>
                          setReportDraft((prev) => ({ ...prev, sourceId: e.target.value }))
                        }
                      >
                        <option value="">General / multiple sources</option>
                        {workflow.sources.map((src) => (
                          <option key={src.id} value={src.id}>
                            {src.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="stic-field">
                      <label htmlFor={`${baseId}-rep-cat`}>Issue category</label>
                      <select
                        id={`${baseId}-rep-cat`}
                        value={reportDraft.issueCategory}
                        onChange={(e) =>
                          setReportDraft((prev) => ({ ...prev, issueCategory: e.target.value }))
                        }
                      >
                        <option value="outdated-circular">Outdated / superseded circular</option>
                        <option value="broken-link">Broken or moved official URL</option>
                        <option value="conflicting-rule">Conflicting authority instruction</option>
                        <option value="missing-jurisdiction">
                          Missing state / district / local-body detail
                        </option>
                      </select>
                    </div>
                    <div className="stic-field">
                      <label htmlFor={`${baseId}-rep-url`}>
                        Replacement official HTTPS URL (optional)
                      </label>
                      <input
                        id={`${baseId}-rep-url`}
                        type="url"
                        value={reportDraft.officialUrl}
                        placeholder="https://..."
                        onChange={(e) =>
                          setReportDraft((prev) => ({ ...prev, officialUrl: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                  <div className="stic-field" style={{ marginTop: '0.75rem' }}>
                    <label htmlFor={`${baseId}-rep-desc`}>
                      Describe the change (no student or family personal data)
                    </label>
                    <textarea
                      id={`${baseId}-rep-desc`}
                      rows={3}
                      value={reportDraft.description}
                      onChange={(e) =>
                        setReportDraft((prev) => ({ ...prev, description: e.target.value }))
                      }
                      placeholder="State the circular date, department, and what needs correction."
                    />
                  </div>
                  <div className="stic-actions">
                    <button type="submit" className="stic-btn">
                      Draft redacted issue text
                    </button>
                    <a
                      className="stic-btn is-secondary"
                      href={REPORT_INCORRECT_INFO_CONFIG.issueTemplateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open GitHub issue tracker ↗
                    </a>
                  </div>
                </form>

                {generatedReport ? (
                  <div style={{ marginTop: '1rem' }}>
                    <h4>Public-safe issue draft</h4>
                    {generatedReport.hadRedactions ? (
                      <p className="stic-privacy-warning" role="status">
                        Sensitive patterns were detected and redacted automatically before creating
                        this public draft.
                      </p>
                    ) : null}
                    <pre className="stic-pre" data-testid="generated-report">
                      {generatedReport.markdown}
                    </pre>
                    <div className="stic-actions">
                      <button
                        type="button"
                        className="stic-btn is-secondary"
                        onClick={() =>
                          handleCopyText(generatedReport.markdown, 'Incorrect-info report')
                        }
                      >
                        Copy report draft
                      </button>
                    </div>
                  </div>
                ) : null}
              </section>
            ) : null}
          </div>

          <div
            className={announcement ? 'stic-live-region' : 'stic-sr-only'}
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {announcement}
          </div>
        </>
      ) : null}

      <footer className="stic-footer">
        <strong>Disclaimer & safety notice:</strong> Civic Help Setu does not issue Transfer
        Certificates, process UDISE+/APAAR updates, approve admissions, or provide legal rulings.
        All user entries stay in current-page memory only and never appear in any public view.
      </footer>
    </WrapperTag>
  );
}
