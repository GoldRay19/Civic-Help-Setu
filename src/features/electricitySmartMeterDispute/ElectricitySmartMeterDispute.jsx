import {
  Component,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  ALL_FRESHNESS_STATUSES,
  ANOMALY_SCENARIOS,
  BASELINE_ISSUE_ID,
  CHECKLIST_GROUPS,
  DEFAULT_REFERENCE_DATE,
  FEATURE_TITLE,
  ISSUE_ID,
  JURISDICTION_PROFILES,
  REVIEW_ISSUE_ID,
  SOURCE_CATALOG,
} from './catalog.js';
import {
  analyzeBillingAnomaly,
  buildCorrectionReportDraft,
  buildDisputePacket,
  getEvaluatedSources,
  getOfflineFallbackSummary,
  resolveJurisdictionRouting,
  validateDisputeInputs,
} from './engine.js';
import { detectSensitiveData, hasEmbeddedUrlCredentials } from './privacy.js';
import './workspace.css';

const TABS = [
  { id: 'jurisdiction', label: '1. Jurisdiction & Authority' },
  { id: 'anomaly', label: '2. Anomaly Check & Prep' },
  { id: 'packet', label: '3. Evidence & Privacy Packet' },
  { id: 'sources', label: '4. Sources & Report Error' },
];

const STAGE_OPTIONS = [
  'Initial bill & reading verification',
  'Evidence preparation',
  'Internal utility complaint filed / awaiting response',
  'Meter inspection / lab test requested',
  'Escalated to CGRF',
  'Electricity Ombudsman representation',
  'Section 126/135 separate statutory review',
];

function subscribeOnlineStatus(callback) {
  if (typeof window === 'undefined') {
    return () => {};
  }
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

class SmartMeterErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="esmd-shell" role="alert">
          <div className="esmd-banner esmd-banner-danger">
            <strong>Unable to display smart meter dispute guidance</strong>
            <p>{this.state.message}</p>
            <button
              type="button"
              className="esmd-btn"
              onClick={() => this.setState({ hasError: false, message: '' })}
            >
              Try again
            </button>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function SourceBadge({ evaluation }) {
  const toneClass =
    evaluation.badgeTone === 'ok'
      ? 'esmd-pill esmd-pill-ok'
      : evaluation.badgeTone === 'danger'
        ? 'esmd-pill esmd-pill-danger'
        : 'esmd-pill esmd-pill-warning';
  return <span className={toneClass}>{evaluation.label}</span>;
}

function SourceCard({ source, onReportSource }) {
  const { evaluation } = source;
  return (
    <article className="esmd-source-card" data-source-id={source.id}>
      <div className="esmd-stage-head">
        <strong>{source.title}</strong>
        <SourceBadge evaluation={evaluation} />
      </div>
      <div className="esmd-source-meta">
        <span>Authority: {source.authority}</span>
        <span>Tier: {source.tier}</span>
        <span>Geography: {source.geography}</span>
        <span>Rule / notice version: {source.ruleVersion}</span>
        <span>
          Source URL:{' '}
          {evaluation.linkAllowed && evaluation.shareableUrl
            ? evaluation.shareableUrl
            : 'Withheld pending verification'}
        </span>
        <span>Published: {source.publishedDate || 'Not published'}</span>
        {source.effectiveDate && <span>Effective: {source.effectiveDate}</span>}
        {source.expiresOn && <span>Expires: {source.expiresOn}</span>}
        <span>Last verified: {source.lastVerifiedDate}</span>
      </div>
      <p className="esmd-muted">{evaluation.reason}</p>
      {source.note && evaluation.status === 'active' && (
        <p className="esmd-muted">{source.note}</p>
      )}
      {evaluation.linkAllowed && evaluation.safeUrl ? (
        <div className="esmd-actions">
          <a
            className="esmd-link"
            href={evaluation.safeUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {evaluation.status === 'stale'
              ? 'Open official portal (re-verify currency) ↗'
              : 'Open official source ↗'}
          </a>
          {onReportSource && (
            <button
              type="button"
              className="esmd-btn"
              onClick={() => onReportSource(source)}
            >
              Report outdated / wrong info
            </button>
          )}
        </div>
      ) : (
        <div className="esmd-banner esmd-banner-warn" role="note">
          <strong>Action link withheld:</strong> {evaluation.fallbackNote}{' '}
          {onReportSource && (
            <button
              type="button"
              className="esmd-btn"
              onClick={() => onReportSource(source)}
            >
              Draft correction notice
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function ElectricitySmartMeterDisputeInner({
  embedded = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialLoading = false,
  initialError = '',
}) {
  const uid = useId();
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );
  const tabRefs = useRef([]);
  const reportTitleRef = useRef(null);
  const stageSelectRef = useRef(null);
  const refreshTimerRef = useRef(null);
  const [focusReportRequestId, setFocusReportRequestId] = useState(0);

  useEffect(() => () => {
    if (refreshTimerRef.current !== null) {
      window.clearTimeout(refreshTimerRef.current);
    }
  }, []);

  const [activeTab, setActiveTab] = useState('jurisdiction');
  const [loadError, setLoadError] = useState(initialError);
  const [isRefreshing, setIsRefreshing] = useState(initialLoading);

  const [profileId, setProfileId] = useState('mh-msedcl');
  const [districtOrCircle, setDistrictOrCircle] = useState('');
  const [anomalyId, setAnomalyId] = useState('spike');

  const [meterInputs, setMeterInputs] = useState({
    currentUnits: '',
    baselineAvgUnits: '',
    billingDays: '',
    priorReading: '',
    currentReading: '',
    multiplier: '1',
    hasReplacement: false,
    isEstimated: false,
    hasSolarNetMeter: false,
    isPrepaid: false,
  });

  const [checkedItems, setCheckedItems] = useState({});
  const [stage, setStage] = useState(STAGE_OPTIONS[0]);
  const [referenceId, setReferenceId] = useState('');
  const [summaryNotes, setSummaryNotes] = useState('');

  const [packetOutput, setPacketOutput] = useState(null);
  const [packetErrors, setPacketErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');

  const [sourceQuery, setSourceQuery] = useState('');
  const [sourceTier, setSourceTier] = useState('All');
  const [sourceStatus, setSourceStatus] = useState('All');

  const [reportDraftInput, setReportDraftInput] = useState({
    sourceId: '',
    sourceTitle: '',
    sourceUrl: '',
    sourceVersion: '',
    lastVerifiedDate: '',
    sourceStatus: '',
    geography: '',
    issueType: 'Outdated or broken official link',
    description: '',
  });
  const [reportResult, setReportResult] = useState(null);

  useEffect(() => {
    if (activeTab === 'sources' && focusReportRequestId > 0) {
      reportTitleRef.current?.focus();
    }
  }, [activeTab, focusReportRequestId]);

  const routing = useMemo(
    () =>
      resolveJurisdictionRouting({
        profileId,
        districtOrCircle,
        anomalyId,
        today: referenceDate,
      }),
    [profileId, districtOrCircle, anomalyId, referenceDate],
  );

  const anomalyResult = useMemo(
    () => analyzeBillingAnomaly(meterInputs),
    [meterInputs],
  );

  const evaluatedCatalog = useMemo(
    () => getEvaluatedSources(SOURCE_CATALOG, referenceDate),
    [referenceDate],
  );

  const filteredSources = useMemo(() => {
    const q = sourceQuery.trim().toLowerCase();
    return evaluatedCatalog.filter((source) => {
      if (sourceTier !== 'All' && source.tier !== sourceTier) return false;
      if (sourceStatus !== 'All' && source.evaluation.status !== sourceStatus) return false;
      if (!q) return true;
      const haystack = [
        source.title,
        source.authority,
        source.geography,
        source.ruleVersion,
        source.note,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [evaluatedCatalog, sourceQuery, sourceTier, sourceStatus]);

  const totalChecklist = useMemo(
    () => CHECKLIST_GROUPS.reduce((sum, group) => sum + group.items.length, 0),
    [],
  );

  const completedChecklist = useMemo(
    () => Object.values(checkedItems).filter(Boolean).length,
    [checkedItems],
  );

  const checklistPercent = totalChecklist
    ? Math.round((completedChecklist / totalChecklist) * 100)
    : 0;

  const districtSensitivity = useMemo(
    () => detectSensitiveData(districtOrCircle),
    [districtOrCircle],
  );

  const liveSensitivity = useMemo(
    () =>
      detectSensitiveData(
        [districtOrCircle, stage, referenceId, summaryNotes].filter(Boolean).join('\n'),
      ),
    [districtOrCircle, stage, referenceId, summaryNotes],
  );

  const liveReportSensitivity = useMemo(() => {
    const check = detectSensitiveData(
      [
        reportDraftInput.sourceTitle,
        reportDraftInput.sourceUrl,
        reportDraftInput.sourceVersion,
        reportDraftInput.geography,
        reportDraftInput.issueType,
        reportDraftInput.description,
      ]
        .filter(Boolean)
        .join('\n'),
    );
    if (hasEmbeddedUrlCredentials(reportDraftInput.sourceUrl)) {
      return {
        hasSensitiveData: true,
        categories: check.categories.includes('credential-or-otp')
          ? check.categories
          : [...check.categories, 'credential-or-otp'],
        labels: check.labels.includes('Embedded URL credentials')
          ? check.labels
          : [...check.labels, 'Embedded URL credentials'],
      };
    }
    return check;
  }, [reportDraftInput]);

  const isInvalidMeterField = (key) => {
    const raw = String(meterInputs[key] ?? '').trim();
    if (!raw) return false;
    const num = Number(raw);
    if (!Number.isFinite(num)) return true;
    if (key === 'billingDays') return num <= 0 || num > 366;
    if (key === 'multiplier') return num <= 0 || num > 10000;
    return num < 0;
  };

  const HeadingTag = embedded ? 'h2' : 'h1';

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleRefreshSources = () => {
    if (refreshTimerRef.current !== null) {
      window.clearTimeout(refreshTimerRef.current);
    }
    setLoadError('');
    setIsRefreshing(true);
    setStatusMessage('Checking source metadata and freshness windows...');
    refreshTimerRef.current = window.setTimeout(() => {
      refreshTimerRef.current = null;
      setIsRefreshing(false);
      setStatusMessage(
        `Source freshness evaluated against ${referenceDate}. Remember to confirm live portals directly.`,
      );
    }, 150);
  };

  const handleReportSource = (source) => {
    setReportDraftInput({
      sourceId: source.id,
      sourceTitle: source.title,
      sourceUrl: source.url || '',
      sourceVersion: source.ruleVersion || '',
      lastVerifiedDate: source.lastVerifiedDate || '',
      sourceStatus: source.evaluation?.status || source.status || '',
      geography: source.geography,
      issueType:
        source.evaluation.status === 'conflicting'
          ? 'Conflicting official guidance'
          : 'Outdated or broken official link',
      description: '',
    });
    setReportResult(null);
    setActiveTab('sources');
    setFocusReportRequestId((count) => count + 1);
    setStatusMessage(`Loaded "${source.title}" into the source-correction draft form.`);
  };

  const updateReportDraftField = (key, value) => {
    setReportDraftInput((current) => {
      const next = { ...current, [key]: value };
      if (key === 'sourceTitle' && !String(value || '').trim()) {
        next.sourceId = '';
        next.sourceVersion = '';
        next.lastVerifiedDate = '';
        next.sourceStatus = '';
      }
      return next;
    });
    setReportResult(null);
  };

  const handleClearLinkedSource = () => {
    setReportDraftInput((current) => ({
      ...current,
      sourceId: '',
      sourceVersion: '',
      lastVerifiedDate: '',
      sourceStatus: '',
    }));
    setReportResult(null);
    setStatusMessage('Cleared linked source metadata from correction draft.');
  };

  const updateMeterField = (key, value) => {
    setMeterInputs((current) => ({ ...current, [key]: value }));
    setPacketOutput(null);
  };

  const toggleChecklistItem = (key) => {
    setCheckedItems((current) => ({ ...current, [key]: !current[key] }));
    setPacketOutput(null);
  };

  const handleMarkAllChecklist = () => {
    const next = {};
    CHECKLIST_GROUPS.forEach((group) => {
      group.items.forEach((_, idx) => {
        next[`${group.heading}:${idx}`] = true;
      });
    });
    setCheckedItems(next);
    setPacketOutput(null);
    setStatusMessage(`Marked all ${totalChecklist} preparation items complete.`);
  };

  const handleClearChecklist = () => {
    setCheckedItems({});
    setPacketOutput(null);
    setStatusMessage('Checklist selections cleared.');
  };

  const handleGeneratePacket = (event) => {
    event.preventDefault();
    const validation = validateDisputeInputs({
      profileId,
      stage,
      districtOrCircle,
      referenceId,
      summaryNotes,
    });
    if (!validation.isValid) {
      setPacketErrors(validation.missing);
      setPacketOutput(null);
      setStatusMessage(`Missing required fields: ${validation.missing.join(', ')}`);
      if (validation.missing.includes('Current process stage')) {
        stageSelectRef.current?.focus();
      }
      return;
    }
    setPacketErrors([]);
    const packet = buildDisputePacket({
      values: {
        profileId,
        districtOrCircle,
        anomalyId,
        stage,
        referenceId,
        summaryNotes,
      },
      checkedItems,
      anomalyResult,
      routing,
      today: referenceDate,
    });
    setPacketOutput(packet);
    setStatusMessage(
      packet.sensitiveWarnings.hasSensitiveData
        ? 'Preparation packet generated with sensitive patterns redacted. Review the public-view preview before sharing anything.'
        : `Preparation packet generated (${packet.completedCount}/${packet.totalCount} checklist items checked).`,
    );
  };

  const handleCopyText = async (text, label) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setStatusMessage(`${label} copied to clipboard.`);
    } catch {
      setStatusMessage(`Clipboard unavailable. Select and copy the ${label.toLowerCase()} manually.`);
    }
  };

  const handleDownloadPacket = () => {
    if (!packetOutput?.privatePacketText) return;
    const blob = new Blob([packetOutput.privatePacketText], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `smart-meter-dispute-prep-${ISSUE_ID}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setStatusMessage('Preparation packet downloaded as plain text.');
  };

  const handleResetAll = () => {
    setDistrictOrCircle('');
    setAnomalyId('spike');
    setMeterInputs({
      currentUnits: '',
      baselineAvgUnits: '',
      billingDays: '',
      priorReading: '',
      currentReading: '',
      multiplier: '1',
      hasReplacement: false,
      isEstimated: false,
      hasSolarNetMeter: false,
      isPrepaid: false,
    });
    setCheckedItems({});
    setStage(STAGE_OPTIONS[0]);
    setReferenceId('');
    setSummaryNotes('');
    setPacketOutput(null);
    setPacketErrors([]);
    setReportResult(null);
    setStatusMessage('All in-session inputs, checklist items, and previews cleared.');
  };

  const handleGenerateReportDraft = (event) => {
    event.preventDefault();
    const draft = buildCorrectionReportDraft(reportDraftInput);
    setReportResult(draft);
    setStatusMessage(
      draft.redacted
        ? 'Correction draft generated with accidental sensitive details redacted.'
        : 'Privacy-safe source-correction draft generated.',
    );
  };

  return (
    <div className="esmd-shell" id={`${uid}-top`}>
      <a className="esmd-skip-link" href={`#${uid}-panel`}>
        Skip to smart meter workflow
      </a>

      <header className="esmd-hero">
        <p className="esmd-eyebrow">
          CIVIC HELP SETU · ISSUE #{ISSUE_ID} (BASELINE #{BASELINE_ISSUE_ID} · REVIEW #{REVIEW_ISSUE_ID})
        </p>
        <HeadingTag>{FEATURE_TITLE}</HeadingTag>
        <p>
          Jurisdiction-aware guidance to identify your electricity distribution licensee,
          consumer grievance forum (CGRF), Electricity Ombudsman pathway, meter-testing
          preparation, and official-source freshness status.
        </p>
        <div className="esmd-hero-meta">
          <span className="esmd-pill">Session-only · No server upload</span>
          <span className="esmd-pill">Central · State · District · Local Body</span>
          <span className="esmd-pill">Source reference date: {referenceDate}</span>
        </div>
        <div className="esmd-banner" role="note">
          <strong>Important boundary:</strong> Civic Help Setu is an information and navigation
          aid — <strong>not</strong> a government service, utility portal, legal determination,
          certified meter test, emergency dispatch system, or guarantee of eligibility, stay, or
          refund. For live sparking, shock hazards, or fire emergencies, stay clear and contact{' '}
          <strong>112</strong> and your utility emergency helpline immediately. Looking only to
          reconcile multi-month meter readings? Visit the companion{' '}
          <a className="esmd-link" href="/learn/smart-meter-reconciliation">
            Smart Meter Reading Reconciliation worksheet
          </a>
          .
        </div>
      </header>

      {!isOnline && (
        <div className="esmd-banner esmd-banner-warn" role="status" aria-live="polite">
          <strong>Offline mode detected:</strong> {getOfflineFallbackSummary(routing)}
        </div>
      )}

      {loadError && (
        <div className="esmd-banner esmd-banner-danger" role="alert">
          <strong>Unable to refresh guidance:</strong> {loadError}{' '}
          <button
            type="button"
            className="esmd-btn"
            onClick={handleRefreshSources}
          >
            Retry
          </button>
        </div>
      )}

      <div
        className="esmd-tablist"
        role="tablist"
        aria-label="Smart meter dispute workflow steps"
      >
        {TABS.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`${uid}-tab-${tab.id}`}
              type="button"
              role="tab"
              className="esmd-tab"
              aria-selected={isSelected}
              aria-controls={`${uid}-panel`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <p
        role="status"
        aria-live="polite"
        className={statusMessage ? 'esmd-muted esmd-status-line' : 'esmd-status-line esmd-status-empty'}
      >
        {statusMessage}
      </p>

      <section
        id={`${uid}-panel`}
        className="esmd-panel"
        role="tabpanel"
        aria-labelledby={`${uid}-tab-${activeTab}`}
        aria-busy={isRefreshing}
      >
        {isRefreshing && activeTab !== 'sources' && (
          <div className="esmd-banner" role="status">
            Checking official source metadata and freshness windows...
          </div>
        )}
        {activeTab === 'jurisdiction' && (
          <div>
            <h2>Step 1: Confirm jurisdiction, local body &amp; dispute scenario</h2>
            <p className="esmd-muted">
              Electricity rules, Ombudsman benches, appeal windows, and municipal undertaking
              portals vary by state, district, and licensee. Do not assume one jurisdiction’s
              rules apply elsewhere.
            </p>

            <div className="esmd-grid-3">
              <div className="esmd-field">
                <label htmlFor={`${uid}-profile`}>State / local body / licensee</label>
                <select
                  id={`${uid}-profile`}
                  value={profileId}
                  onChange={(event) => {
                    setProfileId(event.target.value);
                    setPacketOutput(null);
                  }}
                >
                  {JURISDICTION_PROFILES.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.label}
                    </option>
                  ))}
                </select>
                <span className="esmd-hint">
                  Check the utility logo printed on your electricity bill header.
                </span>
              </div>

              <div className="esmd-field">
                <label htmlFor={`${uid}-district`}>
                  District / circle / ward (general only)
                </label>
                <input
                  id={`${uid}-district`}
                  type="text"
                  value={districtOrCircle}
                  aria-describedby={
                    districtSensitivity.hasSensitiveData
                      ? `${uid}-district-hint ${uid}-district-warn`
                      : `${uid}-district-hint`
                  }
                  onChange={(event) => {
                    setDistrictOrCircle(event.target.value);
                    setPacketOutput(null);
                  }}
                  placeholder="e.g., Nagpur, Ward A, Rohini"
                />
                <span id={`${uid}-district-hint`} className="esmd-hint">
                  {routing.profile.districtHint}
                </span>
              </div>

              <div className="esmd-field">
                <label htmlFor={`${uid}-anomaly`}>Issue / decision point</label>
                <select
                  id={`${uid}-anomaly`}
                  value={anomalyId}
                  onChange={(event) => {
                    setAnomalyId(event.target.value);
                    setPacketOutput(null);
                  }}
                >
                  {ANOMALY_SCENARIOS.map((scenario) => (
                    <option key={scenario.id} value={scenario.id}>
                      {scenario.label}
                    </option>
                  ))}
                </select>
                <span className="esmd-hint">Category: {routing.scenario.category}</span>
              </div>
            </div>

            {districtSensitivity.hasSensitiveData && (
              <div id={`${uid}-district-warn`} className="esmd-banner esmd-banner-danger" role="alert">
                <strong>Sensitive pattern detected:</strong>{' '}
                {districtSensitivity.labels.join(', ')}. Enter only a general district, circle, or
                ward name; detected patterns are masked in generated packets and previews.
              </div>
            )}

            {routing.warnings.map((warning) => (
              <div
                key={warning}
                className={
                  warning.startsWith('Statutory exclusion alert:')
                    ? 'esmd-banner esmd-banner-danger'
                    : 'esmd-banner esmd-banner-warn'
                }
                role="note"
              >
                {warning}
              </div>
            ))}

            <div className="esmd-grid-2">
              <div className="esmd-card">
                <h4>Selected authority summary</h4>
                <ul>
                  <li>
                    <strong>Licensee:</strong> {routing.profile.licensee}
                  </li>
                  <li>
                    <strong>Local-body type:</strong> {routing.profile.localBodyType}
                  </li>
                  <li>
                    <strong>Supply scope:</strong> {routing.profile.geographyScope}
                  </li>
                  <li>
                    <strong>Helpline reference:</strong> {routing.profile.helpline}
                  </li>
                  <li>
                    <strong>Internal review note:</strong> {routing.profile.internalWindowNote}
                  </li>
                  <li>
                    <strong>Ombudsman appeal note:</strong> {routing.profile.ombudsmanAppealNote}
                  </li>
                  <li>
                    <strong>Meter accuracy test note:</strong> {routing.profile.meterTestNote}
                  </li>
                </ul>
              </div>

              <div className="esmd-card">
                <h4>Decision point: {routing.scenario.label}</h4>
                <p>{routing.scenario.decisionPrompt}</p>
                <ul>
                  {routing.scenario.watchouts.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <p>
                  <strong>Routing impact:</strong> {routing.scenario.routeImpact}
                </p>
              </div>
            </div>

            <h3>Authority &amp; escalation matrix (all tiers)</h3>
            <div
              className="esmd-table-wrap"
              tabIndex={0}
              aria-label="Authority and escalation matrix table"
            >
              <table className="esmd-table">
                <caption>
                  Four-tier electricity dispute governance (Local, District, State, National)
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Tier</th>
                    <th scope="col">Authority / Body</th>
                    <th scope="col">Primary Role</th>
                  </tr>
                </thead>
                <tbody>
                  {routing.authorities.map((entry) => (
                    <tr key={entry.level}>
                      <th scope="row">{entry.level}</th>
                      <td>{entry.body}</td>
                      <td>{entry.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3>Official process stages &amp; status meanings</h3>
            <ol className="esmd-stages">
              {routing.stages.map((stageItem) => (
                <li key={stageItem.id} className="esmd-stage-card">
                  <div className="esmd-stage-head">
                    <strong>
                      Stage {stageItem.step}: {stageItem.title}
                    </strong>
                    <span className="esmd-pill">{stageItem.authorityTier}</span>
                  </div>
                  <p>{stageItem.statusMeaning}</p>
                  <p className="esmd-muted">
                    <strong>Typical records:</strong> {stageItem.evidence}
                  </p>
                </li>
              ))}
            </ol>

            <h3>Official sources &amp; freshness for {routing.profile.label}</h3>
            <div className="esmd-source-list">
              {routing.sources.map((source) => (
                <SourceCard
                  key={source.id}
                  source={source}
                  onReportSource={handleReportSource}
                />
              ))}
            </div>
          </div>
        )}

        {activeTab === 'anomaly' && (
          <div>
            <h2>Step 2: Billing anomaly cross-check &amp; document checklist</h2>
            <p className="esmd-muted">
              Optional arithmetic cross-check to spot reading-delta or 6-cycle baseline anomalies
              before filing a utility complaint. Values stay in browser memory only.
            </p>

            <div className="esmd-grid-3">
              <div className="esmd-field">
                <label htmlFor={`${uid}-cur-units`}>Current billed units (kWh/kVAh)</label>
                <input
                  id={`${uid}-cur-units`}
                  type="number"
                  min="0"
                  step="any"
                  aria-invalid={isInvalidMeterField('currentUnits')}
                  aria-describedby={
                    isInvalidMeterField('currentUnits') ? `${uid}-anomaly-errors` : undefined
                  }
                  value={meterInputs.currentUnits}
                  onChange={(e) => updateMeterField('currentUnits', e.target.value)}
                  placeholder="e.g., 640"
                />
              </div>
              <div className="esmd-field">
                <label htmlFor={`${uid}-avg-units`}>Previous 6-cycle avg units</label>
                <input
                  id={`${uid}-avg-units`}
                  type="number"
                  min="0"
                  step="any"
                  aria-invalid={isInvalidMeterField('baselineAvgUnits')}
                  aria-describedby={
                    isInvalidMeterField('baselineAvgUnits') ? `${uid}-anomaly-errors` : undefined
                  }
                  value={meterInputs.baselineAvgUnits}
                  onChange={(e) => updateMeterField('baselineAvgUnits', e.target.value)}
                  placeholder="e.g., 120"
                />
              </div>
              <div className="esmd-field">
                <label htmlFor={`${uid}-days`}>Billing cycle days</label>
                <input
                  id={`${uid}-days`}
                  type="number"
                  min="1"
                  max="366"
                  step="1"
                  aria-invalid={isInvalidMeterField('billingDays')}
                  aria-describedby={
                    isInvalidMeterField('billingDays') ? `${uid}-anomaly-errors` : undefined
                  }
                  value={meterInputs.billingDays}
                  onChange={(e) => updateMeterField('billingDays', e.target.value)}
                  placeholder="30"
                />
              </div>
              <div className="esmd-field">
                <label htmlFor={`${uid}-prev-read`}>Previous meter reading</label>
                <input
                  id={`${uid}-prev-read`}
                  type="number"
                  min="0"
                  step="any"
                  aria-invalid={isInvalidMeterField('priorReading')}
                  aria-describedby={
                    isInvalidMeterField('priorReading') ? `${uid}-anomaly-errors` : undefined
                  }
                  value={meterInputs.priorReading}
                  onChange={(e) => updateMeterField('priorReading', e.target.value)}
                  placeholder="e.g., 14200"
                />
              </div>
              <div className="esmd-field">
                <label htmlFor={`${uid}-cur-read`}>Current meter reading</label>
                <input
                  id={`${uid}-cur-read`}
                  type="number"
                  min="0"
                  step="any"
                  aria-invalid={isInvalidMeterField('currentReading')}
                  aria-describedby={
                    isInvalidMeterField('currentReading') ? `${uid}-anomaly-errors` : undefined
                  }
                  value={meterInputs.currentReading}
                  onChange={(e) => updateMeterField('currentReading', e.target.value)}
                  placeholder="e.g., 14840"
                />
              </div>
              <div className="esmd-field">
                <label htmlFor={`${uid}-mf`}>Multiplying factor (MF)</label>
                <input
                  id={`${uid}-mf`}
                  type="number"
                  min="0.01"
                  max="10000"
                  step="any"
                  aria-invalid={isInvalidMeterField('multiplier')}
                  aria-describedby={
                    isInvalidMeterField('multiplier') ? `${uid}-anomaly-errors` : undefined
                  }
                  value={meterInputs.multiplier}
                  onChange={(e) => updateMeterField('multiplier', e.target.value)}
                  placeholder="1"
                />
              </div>
            </div>

            <fieldset className="esmd-fieldset">
              <legend>Metering conditions affecting this bill</legend>
              <label className="esmd-check-row">
                <input
                  type="checkbox"
                  checked={meterInputs.hasReplacement}
                  onChange={(e) => updateMeterField('hasReplacement', e.target.checked)}
                />
                <span>Old meter replaced with smart meter during or before this cycle</span>
              </label>
              <label className="esmd-check-row">
                <input
                  type="checkbox"
                  checked={meterInputs.isEstimated}
                  onChange={(e) => updateMeterField('isEstimated', e.target.checked)}
                />
                <span>Bill says Estimated / Provisional / Average / Non-Communicating</span>
              </label>
              <label className="esmd-check-row">
                <input
                  type="checkbox"
                  checked={meterInputs.hasSolarNetMeter}
                  onChange={(e) => updateMeterField('hasSolarNetMeter', e.target.checked)}
                />
                <span>Rooftop solar / bi-directional net-metering connection</span>
              </label>
              <label className="esmd-check-row">
                <input
                  type="checkbox"
                  checked={meterInputs.isPrepaid}
                  onChange={(e) => updateMeterField('isPrepaid', e.target.checked)}
                />
                <span>Smart prepaid meter (daily rupee deduction / balance issue)</span>
              </label>
            </fieldset>

            {anomalyResult.status === 'invalid' ? (
              <div id={`${uid}-anomaly-errors`} className="esmd-banner esmd-banner-danger" role="alert">
                <strong>{anomalyResult.headline}</strong>
                <ul>
                  {anomalyResult.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            ) : anomalyResult.status === 'empty' ? (
              <div className="esmd-empty">
                <strong>{anomalyResult.headline}</strong>
                <p>
                  Enter billed units, your 6-cycle average, or prior/current readings above to run
                  a transparent arithmetic cross-check.
                </p>
              </div>
            ) : (
              <div
                className={
                  ['flagged-high', 'flagged-low', 'reading-mismatch', 'rollover-or-replacement'].includes(
                    anomalyResult.status,
                  )
                    ? 'esmd-banner esmd-banner-warn'
                    : 'esmd-banner esmd-banner-ok'
                }
                role="status"
              >
                <strong>{anomalyResult.headline}</strong>
                <ul>
                  {anomalyResult.findings.map((finding) => (
                    <li key={finding}>{finding}</li>
                  ))}
                </ul>
                {anomalyResult.caveats.length > 0 && (
                  <ul>
                    {anomalyResult.caveats.map((caveat) => (
                      <li key={caveat}>
                        <strong>Caveat:</strong> {caveat}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="esmd-muted">{anomalyResult.disclaimer}</p>
              </div>
            )}

            <h3>
              Document &amp; escalation checklist ({completedChecklist}/{totalChecklist} complete)
            </h3>
            <div
              className="esmd-progress-track"
              role="progressbar"
              aria-label="Preparation checklist completion"
              aria-valuenow={checklistPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="esmd-progress-fill"
                style={{ width: `${checklistPercent}%` }}
              />
            </div>
            <div className="esmd-actions">
              <button type="button" className="esmd-btn" onClick={handleMarkAllChecklist}>
                Mark all complete
              </button>
              <button type="button" className="esmd-btn" onClick={handleClearChecklist}>
                Clear checklist
              </button>
            </div>

            {CHECKLIST_GROUPS.map((group) => (
              <fieldset key={group.heading} className="esmd-fieldset">
                <legend>{group.heading}</legend>
                {group.items.map((itemText, index) => {
                  const key = `${group.heading}:${index}`;
                  return (
                    <label key={key} className="esmd-check-row">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedItems[key])}
                        onChange={() => toggleChecklistItem(key)}
                      />
                      <span>{itemText}</span>
                    </label>
                  );
                })}
              </fieldset>
            ))}
          </div>
        )}

        {activeTab === 'packet' && (
          <div>
            <h2>Step 3: Build a privacy-safe preparation packet</h2>
            <div className="esmd-banner" role="note">
              <strong>Data minimization &amp; storage notice:</strong> Civic Help Setu collects
              no Aadhaar, PAN, passport, OTP, password, bank account, UPI ID, phone, email, or
              utility login credentials. Entries live only in temporary browser memory and are{' '}
              <strong>never</strong> uploaded, logged, or persisted to localStorage. Closing or
              reloading this tab clears everything.
            </div>

            {liveSensitivity.hasSensitiveData && (
              <div id={`${uid}-packet-warn`} className="esmd-banner esmd-banner-danger" role="alert">
                <strong>Sensitive pattern detected:</strong> {liveSensitivity.labels.join(', ')}.
                Please remove personal identifiers before printing or sharing. Generated previews
                automatically mask detected patterns.
              </div>
            )}

            <form onSubmit={handleGeneratePacket} noValidate>
              <div className="esmd-grid-2">
                <div className="esmd-field">
                  <label htmlFor={`${uid}-stage`}>Current process stage *</label>
                  <select
                    ref={stageSelectRef}
                    id={`${uid}-stage`}
                    value={stage}
                    aria-invalid={packetErrors.includes('Current process stage')}
                    aria-describedby={packetErrors.length > 0 ? `${uid}-packet-errors` : undefined}
                    onChange={(event) => {
                      setStage(event.target.value);
                      setPacketOutput(null);
                    }}
                    required
                  >
                    <option value="">Choose a stage</option>
                    {STAGE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="esmd-field">
                  <label htmlFor={`${uid}-ref`}>
                    Complaint docket / reference (optional, private only)
                  </label>
                  <input
                    id={`${uid}-ref`}
                    type="text"
                    value={referenceId}
                    aria-describedby={
                      liveSensitivity.hasSensitiveData
                        ? `${uid}-ref-hint ${uid}-packet-warn`
                        : `${uid}-ref-hint`
                    }
                    onChange={(event) => {
                      setReferenceId(event.target.value);
                      setPacketOutput(null);
                    }}
                    placeholder="Never shown in public preview"
                  />
                  <span id={`${uid}-ref-hint`} className="esmd-hint">
                    Do not enter your consumer number, CA number, or meter serial.
                  </span>
                </div>
              </div>

              <div className="esmd-field" style={{ marginTop: '0.85rem' }}>
                <label htmlFor={`${uid}-notes`}>
                  Non-sensitive factual summary (optional, private only)
                </label>
                <textarea
                  id={`${uid}-notes`}
                  value={summaryNotes}
                  aria-describedby={
                    liveSensitivity.hasSensitiveData ? `${uid}-packet-warn` : undefined
                  }
                  onChange={(event) => {
                    setSummaryNotes(event.target.value);
                    setPacketOutput(null);
                  }}
                  placeholder="Example: Smart meter installed in October; December bill flagged estimated with double reading."
                />
              </div>

              {packetErrors.length > 0 && (
                <div
                  id={`${uid}-packet-errors`}
                  className="esmd-banner esmd-banner-danger"
                  role="alert"
                >
                  <strong>Please complete required fields:</strong> {packetErrors.join(', ')}
                </div>
              )}

              <div className="esmd-actions">
                <button type="submit" className="esmd-btn esmd-btn-primary">
                  Generate preparation packet
                </button>
                <button type="button" className="esmd-btn" onClick={handleResetAll}>
                  Reset session data
                </button>
                <button
                  type="button"
                  className="esmd-btn"
                  disabled={!packetOutput}
                  onClick={() => window.print()}
                >
                  Print packet
                </button>
              </div>
            </form>

            {!packetOutput ? (
              <div className="esmd-empty">
                <strong>No preparation packet generated yet</strong>
                <p>
                  Select your stage above and click “Generate preparation packet” to inspect your
                  private summary alongside the redacted public-view safeguard preview.
                </p>
              </div>
            ) : (
              <div className="esmd-grid-2" style={{ marginTop: '1rem' }}>
                <div className="esmd-card">
                  <h4>Private session packet (never published)</h4>
                  <pre className="esmd-pre">{packetOutput.privatePacketText}</pre>
                  <div className="esmd-actions">
                    <button
                      type="button"
                      className="esmd-btn"
                      onClick={() =>
                        handleCopyText(packetOutput.privatePacketText, 'Private packet')
                      }
                    >
                      Copy private packet
                    </button>
                    <button
                      type="button"
                      className="esmd-btn"
                      onClick={handleDownloadPacket}
                    >
                      Download .txt
                    </button>
                  </div>
                </div>

                <div className="esmd-card">
                  <h4>Public-view safeguard preview</h4>
                  <p className="esmd-muted">
                    Sensitive inputs, docket references, private notes, and raw readings are
                    excluded from public views.
                  </p>
                  <pre className="esmd-pre">{packetOutput.publicPreviewText}</pre>
                  <div className="esmd-actions">
                    <button
                      type="button"
                      className="esmd-btn"
                      onClick={() =>
                        handleCopyText(packetOutput.publicPreviewText, 'Public preview')
                      }
                    >
                      Copy public preview
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'sources' && (
          <div>
            <h2>Step 4: Official source registry &amp; report incorrect info</h2>
            <p className="esmd-muted">
              Every record displays its issuing authority, geography, rule/notice version,
              published date (when stated), last-verified date, and freshness status. Non-active
              links marked conflicting, expired, unverified, or unavailable withhold direct action
              links pending verification.
            </p>

            <div className="esmd-grid-3">
              <div className="esmd-field">
                <label htmlFor={`${uid}-src-q`}>Search sources</label>
                <input
                  id={`${uid}-src-q`}
                  type="search"
                  value={sourceQuery}
                  onChange={(event) => setSourceQuery(event.target.value)}
                  placeholder="Search MERC, BEST, NDMC, BESCOM, CGRF..."
                />
              </div>

              <div className="esmd-field">
                <label htmlFor={`${uid}-src-tier`}>Filter by tier</label>
                <select
                  id={`${uid}-src-tier`}
                  value={sourceTier}
                  onChange={(event) => setSourceTier(event.target.value)}
                >
                  <option value="All">All tiers</option>
                  <option value="National">National</option>
                  <option value="State">State</option>
                  <option value="District">District</option>
                  <option value="Local / Field">Local / Field</option>
                </select>
              </div>

              <div className="esmd-field">
                <label htmlFor={`${uid}-src-status`}>Filter by freshness status</label>
                <select
                  id={`${uid}-src-status`}
                  value={sourceStatus}
                  onChange={(event) => setSourceStatus(event.target.value)}
                >
                  <option value="All">All statuses</option>
                  {ALL_FRESHNESS_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="esmd-actions">
              <button
                type="button"
                className="esmd-btn"
                onClick={handleRefreshSources}
                disabled={isRefreshing}
              >
                {isRefreshing ? 'Checking sources...' : 'Refresh freshness check'}
              </button>
              <button
                type="button"
                className="esmd-btn"
                onClick={() => {
                  setSourceQuery('');
                  setSourceTier('All');
                  setSourceStatus('All');
                }}
              >
                Clear filters
              </button>
            </div>

            {isRefreshing ? (
              <div className="esmd-empty" role="status">
                Loading and validating official source metadata...
              </div>
            ) : filteredSources.length === 0 ? (
              <div className="esmd-empty">
                <strong>No sources match your filters</strong>
                <p>Try clearing the search term or selecting “All” for tier and status.</p>
              </div>
            ) : (
              <div className="esmd-source-list">
                {filteredSources.map((source) => (
                  <SourceCard
                    key={source.id}
                    source={source}
                    onReportSource={handleReportSource}
                  />
                ))}
              </div>
            )}

            <h3>Report incorrect, outdated, or conflicting information</h3>
            <p className="esmd-muted">
              Draft a privacy-safe correction notice to file on the repository issue tracker.
              Never attach bills, consumer numbers, meter photos, phone numbers, emails, OTPs, or
              identity documents.
            </p>
            {liveReportSensitivity.hasSensitiveData && (
              <div id={`${uid}-report-warn`} className="esmd-banner esmd-banner-danger" role="alert">
                <strong>Sensitive pattern detected:</strong>{' '}
                {liveReportSensitivity.labels.join(', ')}. Remove personal identifiers before
                submitting anywhere; generated drafts automatically mask detected patterns.
              </div>
            )}

            {reportDraftInput.sourceId && (
              <div className="esmd-linked-meta" role="note">
                <span>
                  Linked source: <strong>{reportDraftInput.sourceId}</strong>
                  {reportDraftInput.sourceVersion ? ` · Version: ${reportDraftInput.sourceVersion}` : ''}
                  {reportDraftInput.lastVerifiedDate ? ` · Verified: ${reportDraftInput.lastVerifiedDate}` : ''}
                  {reportDraftInput.sourceStatus ? ` · Status: ${reportDraftInput.sourceStatus}` : ''}
                </span>
                <button
                  type="button"
                  className="esmd-btn"
                  onClick={handleClearLinkedSource}
                >
                  Clear linked source
                </button>
              </div>
            )}

            <form onSubmit={handleGenerateReportDraft} noValidate>
              <div className="esmd-grid-2">
                <div className="esmd-field">
                  <label htmlFor={`${uid}-rep-title`}>Source title / reference</label>
                  <input
                    ref={reportTitleRef}
                    id={`${uid}-rep-title`}
                    type="text"
                    value={reportDraftInput.sourceTitle}
                    onChange={(e) => updateReportDraftField('sourceTitle', e.target.value)}
                    placeholder="e.g., Legacy TANGEDCO CCMS Portal"
                  />
                </div>
                <div className="esmd-field">
                  <label htmlFor={`${uid}-rep-type`}>Issue type</label>
                  <select
                    id={`${uid}-rep-type`}
                    value={reportDraftInput.issueType}
                    onChange={(e) => updateReportDraftField('issueType', e.target.value)}
                  >
                    <option value="Outdated or broken official link">
                      Outdated or broken official link
                    </option>
                    <option value="Wrong jurisdiction or local-body mapping">
                      Wrong jurisdiction or local-body mapping
                    </option>
                    <option value="Conflicting official guidance">
                      Conflicting official guidance
                    </option>
                    <option value="Superseded rule or notice version">
                      Superseded rule or notice version
                    </option>
                    <option value="Accessibility or wording problem">
                      Accessibility or wording problem
                    </option>
                  </select>
                </div>
                <div className="esmd-field">
                  <label htmlFor={`${uid}-rep-url`}>Public official URL (optional)</label>
                  <input
                    id={`${uid}-rep-url`}
                    type="url"
                    value={reportDraftInput.sourceUrl}
                    aria-describedby={
                      liveReportSensitivity.hasSensitiveData ? `${uid}-report-warn` : undefined
                    }
                    onChange={(e) => updateReportDraftField('sourceUrl', e.target.value)}
                    placeholder="https://..."
                  />
                </div>
                <div className="esmd-field">
                  <label htmlFor={`${uid}-rep-geo`}>Applicable geography (general only)</label>
                  <input
                    id={`${uid}-rep-geo`}
                    type="text"
                    value={reportDraftInput.geography}
                    onChange={(e) => updateReportDraftField('geography', e.target.value)}
                    placeholder="e.g., Maharashtra · Nagpur district"
                  />
                </div>
              </div>
              <div className="esmd-field" style={{ marginTop: '0.85rem' }}>
                <label htmlFor={`${uid}-rep-desc`}>Description of correction needed</label>
                <textarea
                  id={`${uid}-rep-desc`}
                  value={reportDraftInput.description}
                  aria-describedby={
                    liveReportSensitivity.hasSensitiveData ? `${uid}-report-warn` : undefined
                  }
                  onChange={(e) => updateReportDraftField('description', e.target.value)}
                  placeholder="Describe what changed (non-sensitive details only)."
                />
              </div>
              <div className="esmd-actions">
                <button type="submit" className="esmd-btn esmd-btn-primary">
                  Build privacy-safe correction draft
                </button>
              </div>
            </form>

            {reportResult && (
              <div className="esmd-card" style={{ marginTop: '1rem' }}>
                {reportResult.urlWithheldReason && (
                  <div className="esmd-banner esmd-banner-warn" role="note">
                    <strong>URL withheld:</strong> {reportResult.urlWithheldReason}
                  </div>
                )}
                {reportResult.redacted && (
                  <div className="esmd-banner esmd-banner-warn" role="alert">
                    <strong>Sensitive information masked:</strong>{' '}
                    {reportResult.redactedLabels.join(', ')} was replaced before generating this
                    draft.
                  </div>
                )}
                <h4>Correction report draft</h4>
                <pre className="esmd-pre">{reportResult.draftText}</pre>
                <div className="esmd-actions">
                  <button
                    type="button"
                    className="esmd-btn"
                    onClick={() =>
                      handleCopyText(reportResult.draftText, 'Correction report draft')
                    }
                  >
                    Copy correction draft
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export default function ElectricitySmartMeterDispute(props) {
  return (
    <SmartMeterErrorBoundary>
      <ElectricitySmartMeterDisputeInner {...props} />
    </SmartMeterErrorBoundary>
  );
}
