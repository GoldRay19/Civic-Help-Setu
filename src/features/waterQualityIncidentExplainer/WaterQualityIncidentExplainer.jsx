import { Component, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  ADVISORY_EXPLAINERS,
  AREA_TYPES,
  AVAILABLE_UNITS,
  BIS_PARAMETERS,
  CHECKLIST_GROUPS,
  CHLORINATION_OPTIONS,
  CORRECTION_ISSUE_TYPES,
  FRESHNESS_STATUSES,
  INCIDENT_CATEGORIES,
  ISSUE_NUMBER,
  JURISDICTIONS,
  LAB_ACCREDITATION_TYPES,
  PROCESS_STAGES,
  SAMPLE_TYPES,
  SOURCE_CATALOG,
  URGENCY_OPTIONS,
} from './catalog.js';
import {
  enrichSource,
  explainLabParameter,
  getTodayIso,
  resolveJurisdictionRouting,
  validateIncidentForm,
  validateSourceCatalog,
} from './engine.js';
import {
  buildCorrectionReportDraft,
  buildPrivateSessionPacket,
  detectSensitiveData,
  safeOfficialHttpsUrl,
  sanitizePublicSummaryRecord,
} from './privacy.js';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'route', label: '1. Route & Jurisdiction' },
  { id: 'lab', label: '2. Lab Result Explainer' },
  { id: 'packet', label: '3. Evidence & Privacy Packet' },
  { id: 'sources', label: '4. Sources & Report Error' },
]);

function subscribeOnlineStatus(callback) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot() {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

function getServerOnlineSnapshot() {
  return true;
}

class ExplainerErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Unexpected workspace rendering error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="wqie-banner wqie-banner-bad" role="alert">
          <strong>Workspace encountered an error</strong>
          <p>{this.state.message}</p>
          <div className="wqie-actions">
            <button
              type="button"
              className="wqie-btn"
              onClick={() => this.setState({ hasError: false, message: '' })}
            >
              Retry workspace
            </button>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function SourceCard({ source }) {
  const freshness = source.freshness;
  const href = freshness.linkAllowed ? safeOfficialHttpsUrl(source.url) : null;

  return (
    <article className="wqie-source-card" aria-label={source.title}>
      <div className="wqie-source-top">
        <p className="wqie-source-title">{source.title}</p>
        <span className={`wqie-badge wqie-badge-${freshness.status}`}>
          {freshness.label}
        </span>
      </div>
      <div className="wqie-source-meta">
        <span><strong>Issuing authority:</strong> {source.authority}</span>
        <span><strong>Tier:</strong> {source.tier}</span>
        <span><strong>Applicable geography:</strong> {source.geography}</span>
        <span><strong>Rule / notice version:</strong> {source.ruleVersion}</span>
        <span><strong>Published:</strong> {source.publishedDate || 'Not published on source'}</span>
        <span><strong>Last verified:</strong> {source.lastVerifiedDate}</span>
      </div>
      <p className="wqie-hint">{freshness.reason}</p>
      {source.note ? <p className="wqie-hint">{source.note}</p> : null}
      {href ? (
        <a
          className="wqie-source-link"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open official source: {href}
          <span className="wqie-sr-only"> (opens in a new tab)</span>
        </a>
      ) : (
        <p className="wqie-error">
          Actionable link withheld ({freshness.status}). Verify directly on the official authority portal.
        </p>
      )}
    </article>
  );
}

function WaterQualityIncidentExplainerInner({
  embedded = false,
  catalog = SOURCE_CATALOG,
  todayOverride = '',
  initialLoading = false,
  initialError = '',
}) {
  const baseId = useId();
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );
  const evaluationDate = todayOverride || getTodayIso();

  const [activeTab, setActiveTab] = useState('route');
  const [isLoading, setIsLoading] = useState(Boolean(initialLoading));
  const [workspaceError, setWorkspaceError] = useState(initialError);
  const [statusMessage, setStatusMessage] = useState('');
  const refreshTimerRef = useRef(null);
  const tabRefs = useRef({});
  const labEntrySeqRef = useRef(0);

  // Tab 1: Routing & jurisdiction decisions
  const [urgencyId, setUrgencyId] = useState('active_supply_issue');
  const [areaType, setAreaType] = useState('urban');
  const [stateId, setStateId] = useState('delhi');
  const [localBodyId, setLocalBodyId] = useState('djb_served');
  const [categoryId, setCategoryId] = useState('discolouration_odour_taste');
  const [stageId, setStageId] = useState('initial_check');
  const [simulateStatus, setSimulateStatus] = useState('none');

  // Tab 2: Lab result explainer state
  const [parameterId, setParameterId] = useState('turbidity');
  const [rawValue, setRawValue] = useState('');
  const [unit, setUnit] = useState('NTU');
  const [sampleType, setSampleType] = useState('consumer_tap');
  const [chlorination, setChlorination] = useState('unknown');
  const [sampleDate, setSampleDate] = useState('');
  const [accreditation, setAccreditation] = useState('unknown');
  const [labError, setLabError] = useState('');
  const [labEntries, setLabEntries] = useState([]);

  // Tab 3: Evidence checklist & privacy-minimized packet state
  const [checkedItems, setCheckedItems] = useState({});
  const [incidentValues, setIncidentValues] = useState({
    generalArea: '',
    referenceId: '',
    sampleDate: '',
    factualSummary: '',
  });
  const [incidentErrors, setIncidentErrors] = useState({});
  const [privatePacket, setPrivatePacket] = useState('');
  const [packetSnapshotKey, setPacketSnapshotKey] = useState('');

  // Tab 4: Sources filter & correction draft state
  const [sourceQuery, setSourceQuery] = useState('');
  const [sourceTierFilter, setSourceTierFilter] = useState('All');
  const [sourceStatusFilter, setSourceStatusFilter] = useState('All');
  const [correctionSourceId, setCorrectionSourceId] = useState(catalog[0]?.id || '');
  const [correctionIssueType, setCorrectionIssueType] = useState('');
  const [correctionDescription, setCorrectionDescription] = useState('');
  const [correctionGeography, setCorrectionGeography] = useState('');
  const [correctionError, setCorrectionError] = useState('');
  const [correctionDraft, setCorrectionDraft] = useState('');
  const [correctionPii, setCorrectionPii] = useState([]);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(refreshTimerRef.current);
      }
    };
  }, []);

  const catalogIssues = useMemo(() => validateSourceCatalog(catalog), [catalog]);

  const selectedJurisdiction = useMemo(
    () => JURISDICTIONS.find((j) => j.id === stateId) || JURISDICTIONS[JURISDICTIONS.length - 1],
    [stateId],
  );

  const routing = useMemo(
    () =>
      resolveJurisdictionRouting(
        { stateId, localBodyId, areaType, urgencyId, categoryId, stageId },
        { catalog, today: evaluationDate, simulateStatus },
      ),
    [stateId, localBodyId, areaType, urgencyId, categoryId, stageId, catalog, evaluationDate, simulateStatus],
  );

  const labReferenceSources = useMemo(() => {
    const ids = ['bis-portal', 'cpcb-bis-standards-pdf', 'jjm-wqms-framework', 'nabl-portal'];
    return ids
      .map((id) => catalog.find((entry) => entry.id === id))
      .filter(Boolean)
      .map((entry) => enrichSource(entry, { today: evaluationDate, simulateStatus }));
  }, [catalog, evaluationDate, simulateStatus]);

  const allEnrichedSources = useMemo(
    () => catalog.map((entry) => enrichSource(entry, { today: evaluationDate, simulateStatus })),
    [catalog, evaluationDate, simulateStatus],
  );

  const filteredSources = useMemo(() => {
    const term = sourceQuery.trim().toLowerCase();
    return allEnrichedSources.filter((src) => {
      if (sourceTierFilter !== 'All' && src.tier !== sourceTierFilter) return false;
      if (sourceStatusFilter !== 'All' && src.freshness.status !== sourceStatusFilter) return false;
      if (!term) return true;
      return [src.title, src.authority, src.geography, src.ruleVersion, src.tier]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [allEnrichedSources, sourceQuery, sourceTierFilter, sourceStatusFilter]);

  const sourceTiers = useMemo(
    () => ['All', ...new Set(catalog.map((s) => s.tier))],
    [catalog],
  );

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

  const labRawValuePiiFindings = useMemo(
    () => detectSensitiveData(rawValue),
    [rawValue],
  );

  const incidentPiiFindings = useMemo(() => {
    const seen = new Set();
    const findings = [];
    for (const value of [
      incidentValues.generalArea,
      incidentValues.referenceId,
      incidentValues.sampleDate,
      incidentValues.factualSummary,
    ]) {
      for (const finding of detectSensitiveData(value)) {
        if (!seen.has(finding.id)) {
          seen.add(finding.id);
          findings.push(finding);
        }
      }
    }
    return findings;
  }, [incidentValues]);

  const currentPacketKey = useMemo(
    () =>
      JSON.stringify({
        evaluationDate,
        stateId,
        localBodyId,
        areaType,
        urgencyId,
        categoryId,
        stageId,
        simulateStatus,
        routingStatus: routing.routingStatus,
        checkedItems,
        incidentValues,
        labEntryIds: labEntries.map((entry) => entry.entryId),
      }),
    [
      evaluationDate,
      stateId,
      localBodyId,
      areaType,
      urgencyId,
      categoryId,
      stageId,
      simulateStatus,
      routing.routingStatus,
      checkedItems,
      incidentValues,
      labEntries,
    ],
  );
  const isPacketStale = Boolean(privatePacket) && packetSnapshotKey !== currentPacketKey;

  const publicSafeguardPreview = useMemo(() => {
    const hasExceedance = labEntries.some(
      (entry) => entry.status === 'exceeds_limit' || entry.status === 'below_chlorine_floor',
    );
    return sanitizePublicSummaryRecord({
      jurisdictionId: routing.jurisdiction.id,
      jurisdictionLabel: routing.jurisdiction.label,
      areaType: routing.areaType,
      urgencyId: routing.urgency.id,
      categoryId: routing.category.id,
      stageId: routing.stage.id,
      matchStatus: routing.routingStatus,
      checklistCompleted: completedChecklist,
      checklistTotal: totalChecklist,
      labEntriesCount: labEntries.length,
      hasExceedance,
    });
  }, [routing, completedChecklist, totalChecklist, labEntries]);

  const selectedParameter = useMemo(
    () => BIS_PARAMETERS.find((p) => p.id === parameterId) || BIS_PARAMETERS[0],
    [parameterId],
  );

  const handleStateChange = (nextStateId) => {
    setStateId(nextStateId);
    const nextJurisdiction =
      JURISDICTIONS.find((j) => j.id === nextStateId) || JURISDICTIONS[JURISDICTIONS.length - 1];
    setLocalBodyId(nextJurisdiction.localBodies[0]?.id || '');
    setPrivatePacket('');
    setPacketSnapshotKey('');
    setStatusMessage(`Jurisdiction updated to ${nextJurisdiction.label}.`);
  };

  const handleParameterChange = (nextParamId) => {
    setParameterId(nextParamId);
    const nextParam = BIS_PARAMETERS.find((p) => p.id === nextParamId);
    if (nextParam) {
      setUnit(nextParam.canonicalUnit);
    }
    setLabError('');
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === -1) return;
    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  };

  const handleRefreshSources = () => {
    setIsLoading(true);
    setWorkspaceError('');
    setStatusMessage('Re-evaluating local source registry and freshness dates.');
    if (refreshTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = window.setTimeout(() => {
      setIsLoading(false);
      setStatusMessage(
        `Source freshness check complete for ${catalog.length} catalog entries as of ${evaluationDate}.`,
      );
      refreshTimerRef.current = null;
    }, 180);
  };

  const handleAddLabReading = (event) => {
    event.preventDefault();
    if (!String(rawValue).trim()) {
      setLabError('Enter a reported value (for example 2.4, ND, BDL, or <0.01) before comparing.');
      return;
    }
    setLabError('');
    const result = explainLabParameter(
      { parameterId, rawValue, unit, sampleType, chlorination, sampleDate, accreditation },
      { today: evaluationDate },
    );
    labEntrySeqRef.current += 1;
    const entryId = `${result.parameterId}-${labEntrySeqRef.current}`;
    setLabEntries((current) => [
      ...current,
      { ...result, entryId },
    ]);
    setRawValue('');
    setStatusMessage(`Added ${result.parameterLabel} comparison: ${result.statusLabel}.`);
  };

  const handleRemoveLabEntry = (entryId) => {
    setLabEntries((current) => current.filter((item) => item.entryId !== entryId));
    setStatusMessage('Removed reading from session comparison table.');
  };

  const toggleChecklist = (key) => {
    setCheckedItems((current) => ({ ...current, [key]: !current[key] }));
  };

  const handleGeneratePacket = (event) => {
    event.preventDefault();
    const errors = validateIncidentForm(incidentValues, { today: evaluationDate });
    setIncidentErrors(errors);
    if (Object.keys(errors).length > 0) {
      setPrivatePacket('');
      setPacketSnapshotKey('');
      setStatusMessage('Please fix the highlighted fields before generating your session packet.');
      return;
    }
    const packetText = buildPrivateSessionPacket({
      routing,
      incidentValues,
      checkedCount: completedChecklist,
      totalChecklist,
      checklistGroups: CHECKLIST_GROUPS,
      checkedItems,
      labResults: labEntries,
    });
    setPrivatePacket(packetText);
    setPacketSnapshotKey(currentPacketKey);
    setStatusMessage(
      `Session-only private packet generated (${completedChecklist}/${totalChecklist} checklist items complete).`,
    );
  };

  const handleResetPacket = () => {
    setUrgencyId('active_supply_issue');
    setAreaType('urban');
    setStateId('delhi');
    setLocalBodyId('djb_served');
    setCategoryId('discolouration_odour_taste');
    setStageId('initial_check');
    setSimulateStatus('none');
    setParameterId('turbidity');
    setRawValue('');
    setUnit('NTU');
    setSampleType('consumer_tap');
    setChlorination('unknown');
    setSampleDate('');
    setAccreditation('unknown');
    setLabError('');
    setLabEntries([]);
    setIncidentValues({ generalArea: '', referenceId: '', sampleDate: '', factualSummary: '' });
    setIncidentErrors({});
    setCheckedItems({});
    setPrivatePacket('');
    setPacketSnapshotKey('');
    setSourceQuery('');
    setSourceTierFilter('All');
    setSourceStatusFilter('All');
    setCorrectionSourceId(catalog[0]?.id || '');
    setCorrectionIssueType('');
    setCorrectionDescription('');
    setCorrectionGeography('');
    setCorrectionError('');
    setCorrectionDraft('');
    setCorrectionPii([]);
    setStatusMessage('Cleared all session data, lab readings, checklist selections, packet, and drafts.');
  };

  const handleCopyText = async (text, label) => {
    if (!text) return;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(text);
      setStatusMessage(`${label} copied to clipboard.`);
    } catch {
      setStatusMessage(`Clipboard unavailable. Select and copy the ${label.toLowerCase()} manually.`);
    }
  };

  const handleBuildCorrection = (event) => {
    event.preventDefault();
    if (!correctionIssueType) {
      setCorrectionError('Select an issue category for the source correction report.');
      return;
    }
    if (!correctionDescription.trim()) {
      setCorrectionError('Describe the broken link, jurisdiction mismatch, outdated notice, or conflict.');
      return;
    }
    setCorrectionError('');
    const source = catalog.find((s) => s.id === correctionSourceId) || null;
    const draft = buildCorrectionReportDraft({
      source,
      issueType: correctionIssueType,
      description: correctionDescription,
      geography: correctionGeography,
    });
    setCorrectionDraft(draft.text);
    setCorrectionPii(draft.piiFindings);
    setStatusMessage(
      draft.piiFindings.length
        ? 'Correction draft generated with sensitive patterns redacted. Review before sharing.'
        : 'Privacy-safe source correction draft generated.',
    );
  };

  const HeadingTag = embedded ? 'h2' : 'h1';
  const mainId = `${baseId}-workspace-main`;

  return (
    <div className={embedded ? 'wqie-root wqie-embedded' : 'wqie-root'}>
      {!embedded ? (
        <a className="wqie-skip-link" href={`#${mainId}`}>
          Skip to water quality workflow
        </a>
      ) : null}

      <header className="wqie-header">
        <p className="wqie-eyebrow">
          Civic Help Setu · Issue #{ISSUE_NUMBER} (extends #6862)
        </p>
        <HeadingTag>
          Public Water Quality Incident Reporting and Laboratory Result Explainer
        </HeadingTag>
        <p className="wqie-lead">
          Guided, jurisdiction-aware navigation aid to identify the right public authority, interpret single laboratory readings against BIS IS 10500:2012 reference limits, prepare privacy-safe documentation, and check official source freshness.
        </p>
        <div className="wqie-header-meta">
          <span className="wqie-pill">Information &amp; navigation aid only</span>
          <span className="wqie-pill">Session memory only (zero uploads)</span>
          <span className="wqie-pill">Evaluation date: {evaluationDate}</span>
          <button
            type="button"
            className="wqie-btn"
            onClick={handleRefreshSources}
            disabled={isLoading}
          >
            {isLoading ? 'Checking sources…' : 'Refresh source freshness'}
          </button>
        </div>
      </header>

      <section className="wqie-banner wqie-banner-warn" aria-label="Scope and safety disclaimer">
        <strong>Not a government service, legal determination, or emergency dispatch system</strong>
        <p>
          Civic Help Setu does not submit complaints, test water, approve outcomes, or certify water as safe to drink. For acute illness, chemical/fuel odour, or severe sewage backflow in India, stop ingesting the tap water and call <strong>112</strong> (or local health services) and your water supplier directly.
        </p>
      </section>

      {!isOnline ? (
        <section className="wqie-banner wqie-banner-bad" role="alert" aria-label="Offline notice">
          <strong>You appear to be offline</strong>
          <p>
            Official external government portals cannot be opened live while offline. Local jurisdiction guidance, BIS IS 10500:2012 explainer checks, checklists, and session-only packets remain usable here. Reconnect to verify live advisories.
          </p>
        </section>
      ) : null}

      {catalogIssues.length > 0 ? (
        <section className="wqie-banner wqie-banner-bad" role="alert">
          <strong>Source catalog integrity warning ({catalogIssues.length})</strong>
          <p>
            One or more source records failed metadata or URL validation and are marked unverified.
          </p>
        </section>
      ) : null}

      {workspaceError ? (
        <section className="wqie-banner wqie-banner-bad" role="alert">
          <strong>Unable to load workflow state</strong>
          <p>{workspaceError}</p>
          <div className="wqie-actions">
            <button type="button" className="wqie-btn" onClick={() => setWorkspaceError('')}>
              Dismiss and retry
            </button>
          </div>
        </section>
      ) : null}

      {isLoading ? (
        <div className="wqie-loading" role="status" aria-busy="true">
          <strong>Checking local source registry and freshness dates…</strong>
          <p>No network request or personal-data upload is performed.</p>
        </div>
      ) : null}

      <div id={mainId} aria-busy={isLoading}>
        <div
          className="wqie-tablist"
          role="tablist"
          aria-label="Water quality workflow steps"
        >
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`${baseId}-tab-${tab.id}`}
                type="button"
                role="tab"
                className="wqie-tab"
                aria-selected={selected}
                aria-controls={`${baseId}-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: ROUTE & JURISDICTION */}
        <section
          id={`${baseId}-panel-route`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-route`}
          hidden={activeTab !== 'route'}
          className="wqie-panel"
        >
          <h2>Identify the competent authority for your location</h2>
          <p className="wqie-hint">
            Rules and portals differ across central, state, district, municipal, and rural panchayat authorities. Municipal water-board links are shown only when you confirm their service boundary.
          </p>

          <div className="wqie-grid">
            <div className="wqie-field">
              <label htmlFor={`${baseId}-urgency`}>Urgency / goal</label>
              <select
                id={`${baseId}-urgency`}
                value={urgencyId}
                onChange={(e) => setUrgencyId(e.target.value)}
              >
                {URGENCY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div className="wqie-field">
              <label htmlFor={`${baseId}-area-type`}>Area type</label>
              <select
                id={`${baseId}-area-type`}
                value={areaType}
                onChange={(e) => setAreaType(e.target.value)}
              >
                {AREA_TYPES.map((opt) => (
                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div className="wqie-field">
              <label htmlFor={`${baseId}-state`}>State / Union Territory</label>
              <select
                id={`${baseId}-state`}
                value={stateId}
                onChange={(e) => handleStateChange(e.target.value)}
              >
                {JURISDICTIONS.map((j) => (
                  <option key={j.id} value={j.id}>{j.label}</option>
                ))}
              </select>
            </div>

            <div className="wqie-field">
              <label htmlFor={`${baseId}-local-body`}>Local body / service limit</label>
              <select
                id={`${baseId}-local-body`}
                value={localBodyId}
                onChange={(e) => setLocalBodyId(e.target.value)}
              >
                {selectedJurisdiction.localBodies.map((lb) => (
                  <option key={lb.id} value={lb.id}>{lb.label}</option>
                ))}
              </select>
            </div>

            <div className="wqie-field">
              <label htmlFor={`${baseId}-category`}>Incident category</label>
              <select
                id={`${baseId}-category`}
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {INCIDENT_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.label}</option>
                ))}
              </select>
            </div>

            <div className="wqie-field">
              <label htmlFor={`${baseId}-stage`}>Current process stage</label>
              <select
                id={`${baseId}-stage`}
                value={stageId}
                onChange={(e) => setStageId(e.target.value)}
              >
                {PROCESS_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>{st.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="wqie-field" style={{ marginTop: '0.9rem', maxWidth: 420 }}>
            <label htmlFor={`${baseId}-simulate`}>
              Transparent data-gap handling demo (optional)
            </label>
            <select
              id={`${baseId}-simulate`}
              value={simulateStatus}
              onChange={(e) => setSimulateStatus(e.target.value)}
            >
              <option value="none">Normal catalog status</option>
              <option value="conflicting">Simulate conflicting official notices</option>
              <option value="expired">Simulate expired / superseded notice</option>
              <option value="unavailable">Simulate unavailable official data</option>
            </select>
          </div>

          <div className="wqie-section">
            <div className="wqie-source-top" style={{ marginBottom: '0.6rem' }}>
              <h3>Routing outcome &amp; advisories</h3>
              <span className={`wqie-badge wqie-badge-${routing.routingStatus}`}>
                Routing: {routing.routingStatus}
              </span>
            </div>
            {routing.advisories.length > 0 ? (
              <div className="wqie-banner wqie-banner-info">
                <strong>Important context for this selection</strong>
                <ul className="wqie-caveat-list">
                  {routing.advisories.map((msg) => (
                    <li key={msg}>{msg}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <h3>Authority &amp; safe escalation tiers</h3>
            <div className="wqie-tier-grid">
              {routing.escalationPlan.map((tier) => (
                <article className="wqie-tier-card" key={tier.tier}>
                  <h4>{tier.tier}</h4>
                  <p><strong>{tier.authority}</strong></p>
                  <p>{tier.when}</p>
                  <p className="wqie-hint">{tier.timelineNote}</p>
                </article>
              ))}
            </div>
          </div>

          <div className="wqie-section">
            <h3>Official process stages</h3>
            <ol className="wqie-steps">
              {routing.processStages.map((step) => (
                <li
                  key={step.id}
                  className={step.active ? 'wqie-step wqie-step-active' : 'wqie-step'}
                  aria-current={step.active ? 'step' : undefined}
                >
                  <strong>
                    Step {step.step}: {step.title}
                    {step.active ? ' (current stage)' : ''}
                  </strong>
                  <p className="wqie-hint">{step.detail}</p>
                </li>
              ))}
            </ol>
          </div>

          <div className="wqie-section">
            <h3>Point-of-use official sources for this route</h3>
            <div className="wqie-source-grid">
              {routing.sources.map((src) => (
                <SourceCard key={src.id} source={src} />
              ))}
            </div>
          </div>

          {routing.routingStatus !== 'matched' ? (
            <div className="wqie-section">
              <h3>National fallback starting points</h3>
              <p className="wqie-hint">
                Because local coverage is unavailable, conflicting, or expired for this selection, use these official national starting points to verify the competent authority directly.
              </p>
              <div className="wqie-source-grid">
                {routing.fallbackSources.map((src) => (
                  <SourceCard key={`fallback-${src.id}`} source={src} />
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {/* TAB 2: LAB RESULT EXPLAINER */}
        <section
          id={`${baseId}-panel-lab`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-lab`}
          hidden={activeTab !== 'lab'}
          className="wqie-panel"
        >
          <h2>Laboratory Result Explainer (BIS IS 10500:2012 reference)</h2>
          <p className="wqie-hint">
            Compare an individual parameter reading against BIS IS 10500:2012 acceptable and permissible limits. This is an educational explainer, <strong>not</strong> a medical, legal, or water-safety certification. Meeting one parameter never proves water is safe overall.
          </p>

          <form onSubmit={handleAddLabReading} noValidate>
            <div className="wqie-grid-3">
              <div className="wqie-field">
                <label htmlFor={`${baseId}-param`}>Parameter</label>
                <select
                  id={`${baseId}-param`}
                  value={parameterId}
                  onChange={(e) => handleParameterChange(e.target.value)}
                >
                  {BIS_PARAMETERS.map((param) => (
                    <option key={param.id} value={param.id}>
                      {param.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="wqie-field">
                <label htmlFor={`${baseId}-lab-value`}>Reported reading *</label>
                <input
                  id={`${baseId}-lab-value`}
                  type="text"
                  value={rawValue}
                  onChange={(e) => {
                    setRawValue(e.target.value);
                    if (labError) setLabError('');
                  }}
                  placeholder="e.g., 2.4, <0.01, BDL, ND, Absent"
                  aria-invalid={Boolean(labError)}
                  aria-describedby={labError ? `${baseId}-lab-error` : `${baseId}-lab-hint`}
                />
                <p id={`${baseId}-lab-hint`} className="wqie-hint">
                  Expected unit: {selectedParameter.acceptedUnits.join(' or ')}.
                </p>
                {labError ? (
                  <p id={`${baseId}-lab-error`} className="wqie-error" role="alert">
                    {labError}
                  </p>
                ) : null}
                {labRawValuePiiFindings.length > 0 ? (
                  <p className="wqie-error" role="alert">
                    Possible sensitive data detected ({labRawValuePiiFindings.map((f) => f.label).join(', ')}). Enter only the numeric or qualitative reading.
                  </p>
                ) : null}
              </div>

              <div className="wqie-field">
                <label htmlFor={`${baseId}-unit`}>Unit on report</label>
                <select
                  id={`${baseId}-unit`}
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                >
                  <option value="">(Missing / not printed)</option>
                  {AVAILABLE_UNITS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>

              <div className="wqie-field">
                <label htmlFor={`${baseId}-sample-type`}>Sample type</label>
                <select
                  id={`${baseId}-sample-type`}
                  value={sampleType}
                  onChange={(e) => setSampleType(e.target.value)}
                >
                  {SAMPLE_TYPES.map((st) => (
                    <option key={st.id} value={st.id}>{st.label}</option>
                  ))}
                </select>
              </div>

              <div className="wqie-field">
                <label htmlFor={`${baseId}-accreditation`}>Laboratory accreditation</label>
                <select
                  id={`${baseId}-accreditation`}
                  value={accreditation}
                  onChange={(e) => setAccreditation(e.target.value)}
                >
                  {LAB_ACCREDITATION_TYPES.map((ac) => (
                    <option key={ac.id} value={ac.id}>{ac.label}</option>
                  ))}
                </select>
              </div>

              <div className="wqie-field">
                <label htmlFor={`${baseId}-lab-date`}>Sample date (optional)</label>
                <input
                  id={`${baseId}-lab-date`}
                  type="date"
                  value={sampleDate}
                  onChange={(e) => setSampleDate(e.target.value)}
                />
              </div>
            </div>

            {parameterId === 'free_residual_chlorine' ? (
              <div className="wqie-field" style={{ marginTop: '0.8rem', maxWidth: 340 }}>
                <label htmlFor={`${baseId}-chlorination`}>Is this supply chlorinated?</label>
                <select
                  id={`${baseId}-chlorination`}
                  value={chlorination}
                  onChange={(e) => setChlorination(e.target.value)}
                >
                  {CHLORINATION_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="wqie-actions">
              <button type="submit" className="wqie-btn wqie-btn-primary">
                Explain &amp; add reading
              </button>
              <button
                type="button"
                className="wqie-btn"
                onClick={() => setLabEntries([])}
                disabled={labEntries.length === 0}
              >
                Clear table
              </button>
            </div>
          </form>

          <div className="wqie-section">
            <h3>Comparison table (session memory only)</h3>
            {labEntries.length === 0 ? (
              <div className="wqie-empty">
                <p><strong>No laboratory readings added yet.</strong></p>
                <p className="wqie-hint">
                  Enter a parameter reading above to compare it against BIS IS 10500:2012 reference limits. Missing readings never mean water is safe.
                </p>
              </div>
            ) : (
              <div className="wqie-table-wrap" tabIndex={0} aria-label="Laboratory reading comparisons">
                <table className="wqie-table">
                  <caption>
                    Single-parameter reference checks ({labEntries.length} logged in this session)
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Parameter</th>
                      <th scope="col">Reading</th>
                      <th scope="col">Reference status</th>
                      <th scope="col">Explanation &amp; caveats</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {labEntries.map((entry) => (
                      <tr key={entry.entryId}>
                        <td>
                          <strong>{entry.parameterLabel}</strong>
                          <div className="wqie-hint">{entry.standardClause}</div>
                        </td>
                        <td>
                          {entry.rawValue} {entry.unit || '(no unit)'}
                          <div className="wqie-hint">{entry.sampleTypeLabel}</div>
                        </td>
                        <td>
                          <span className={`wqie-badge wqie-badge-${entry.status}`}>
                            {entry.statusLabel}
                          </span>
                        </td>
                        <td>
                          <p style={{ margin: '0 0 0.25rem' }}>{entry.summary}</p>
                          <p className="wqie-hint" style={{ margin: 0 }}>
                            <strong>Next step:</strong> {entry.followUp}
                          </p>
                          {entry.caveats.length > 0 ? (
                            <ul className="wqie-caveat-list">
                              {entry.caveats.map((caveat) => (
                                <li key={caveat}>{caveat}</li>
                              ))}
                            </ul>
                          ) : null}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="wqie-btn"
                            onClick={() => handleRemoveLabEntry(entry.entryId)}
                            aria-label={`Remove ${entry.parameterLabel} reading`}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="wqie-section">
            <h3>Common drinking-water advisory types (general terminology)</h3>
            <div className="wqie-grid">
              {ADVISORY_EXPLAINERS.map((item) => (
                <article className="wqie-tier-card" key={item.id}>
                  <h4>{item.title}</h4>
                  <p>{item.meaning}</p>
                </article>
              ))}
            </div>
          </div>

          <div className="wqie-section">
            <h3>Standards &amp; laboratory verification sources</h3>
            <div className="wqie-source-grid">
              {labReferenceSources.map((src) => (
                <SourceCard key={`lab-${src.id}`} source={src} />
              ))}
            </div>
          </div>
        </section>

        {/* TAB 3: EVIDENCE & PRIVACY PACKET */}
        <section
          id={`${baseId}-panel-packet`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-packet`}
          hidden={activeTab !== 'packet'}
          className="wqie-panel"
        >
          <h2>Evidence checklist, storage policy &amp; privacy-safe packet</h2>

          <div className="wqie-banner wqie-banner-info">
            <strong>Data minimization &amp; storage explanation</strong>
            <p>
              Only minimal non-sensitive fields are requested. All inputs live strictly inside this page&apos;s React memory and vanish when you reload or reset. Civic Help Setu writes zero cookies, zero <code>localStorage</code>/<code>sessionStorage</code> keys, zero analytics events, and sends zero submissions to any server.
            </p>
          </div>

          <div aria-label="Checklist completion summary">
            <strong>
              Preparation checklist ({completedChecklist}/{totalChecklist} completed · {checklistPercent}%)
            </strong>
            <div
              className="wqie-progress-track"
              role="progressbar"
              aria-valuenow={checklistPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Preparation checklist progress"
            >
              <div className="wqie-progress-fill" style={{ width: `${checklistPercent}%` }} />
            </div>
          </div>

          {CHECKLIST_GROUPS.map((group) => (
            <fieldset className="wqie-fieldset" key={group.heading}>
              <legend>{group.heading}</legend>
              {group.items.map((item, idx) => {
                const key = `${group.heading}:${idx}`;
                return (
                  <label className="wqie-check-row" key={key}>
                    <input
                      type="checkbox"
                      checked={Boolean(checkedItems[key])}
                      onChange={() => toggleChecklist(key)}
                    />
                    <span>{item}</span>
                  </label>
                );
              })}
            </fieldset>
          ))}

          <form onSubmit={handleGeneratePacket} noValidate className="wqie-section">
            <h3>Prepare your private session packet</h3>
            <div className="wqie-grid">
              <div className="wqie-field">
                <label htmlFor={`${baseId}-general-area`}>
                  General area / ward / village *
                </label>
                <input
                  id={`${baseId}-general-area`}
                  type="text"
                  value={incidentValues.generalArea}
                  onChange={(e) => {
                    setIncidentValues((cur) => ({ ...cur, generalArea: e.target.value }));
                    if (incidentErrors.generalArea) {
                      setIncidentErrors((cur) => ({ ...cur, generalArea: '' }));
                    }
                  }}
                  placeholder="Ward or locality only (no house number)"
                  aria-invalid={Boolean(incidentErrors.generalArea)}
                  aria-describedby={incidentErrors.generalArea ? `${baseId}-area-err` : undefined}
                />
                {incidentErrors.generalArea ? (
                  <p id={`${baseId}-area-err`} className="wqie-error" role="alert">
                    {incidentErrors.generalArea}
                  </p>
                ) : null}
              </div>

              <div className="wqie-field">
                <label htmlFor={`${baseId}-ref-id`}>
                  Complaint / lab reference ID (optional)
                </label>
                <input
                  id={`${baseId}-ref-id`}
                  type="text"
                  value={incidentValues.referenceId}
                  onChange={(e) => {
                    setIncidentValues((cur) => ({ ...cur, referenceId: e.target.value }));
                    if (incidentErrors.referenceId) {
                      setIncidentErrors((cur) => ({ ...cur, referenceId: '' }));
                    }
                  }}
                  placeholder="Kept private in memory only"
                  aria-invalid={Boolean(incidentErrors.referenceId)}
                  aria-describedby={incidentErrors.referenceId ? `${baseId}-ref-err` : undefined}
                />
                {incidentErrors.referenceId ? (
                  <p id={`${baseId}-ref-err`} className="wqie-error" role="alert">{incidentErrors.referenceId}</p>
                ) : null}
              </div>

              <div className="wqie-field">
                <label htmlFor={`${baseId}-inc-date`}>
                  Observation / sample date (optional)
                </label>
                <input
                  id={`${baseId}-inc-date`}
                  type="text"
                  value={incidentValues.sampleDate}
                  onChange={(e) => {
                    setIncidentValues((cur) => ({ ...cur, sampleDate: e.target.value }));
                    if (incidentErrors.sampleDate) {
                      setIncidentErrors((cur) => ({ ...cur, sampleDate: '' }));
                    }
                  }}
                  placeholder="YYYY-MM-DD"
                  aria-invalid={Boolean(incidentErrors.sampleDate)}
                  aria-describedby={incidentErrors.sampleDate ? `${baseId}-date-err` : undefined}
                />
                {incidentErrors.sampleDate ? (
                  <p id={`${baseId}-date-err`} className="wqie-error" role="alert">
                    {incidentErrors.sampleDate}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="wqie-field" style={{ marginTop: '0.8rem' }}>
              <label htmlFor={`${baseId}-summary`}>
                Non-sensitive factual summary (optional)
              </label>
              <textarea
                id={`${baseId}-summary`}
                value={incidentValues.factualSummary}
                onChange={(e) => {
                  setIncidentValues((cur) => ({ ...cur, factualSummary: e.target.value }));
                  if (incidentErrors.factualSummary) {
                    setIncidentErrors((cur) => ({ ...cur, factualSummary: '' }));
                  }
                }}
                placeholder="Objective observations only (e.g., cloudy supply since morning). Do not enter Aadhaar, PAN, phone, email, OTP, bank details, or medical records."
                aria-invalid={Boolean(incidentErrors.factualSummary)}
                aria-describedby={incidentErrors.factualSummary ? `${baseId}-summary-err` : undefined}
              />
              {incidentErrors.factualSummary ? (
                <p id={`${baseId}-summary-err`} className="wqie-error" role="alert">{incidentErrors.factualSummary}</p>
              ) : null}
            </div>

            {incidentPiiFindings.length > 0 ? (
              <div className="wqie-banner wqie-banner-bad" role="alert" style={{ marginTop: '0.8rem' }}>
                <strong>Sensitive information detected — please remove it</strong>
                <ul className="wqie-caveat-list">
                  {incidentPiiFindings.map((finding) => (
                    <li key={finding.id}>{finding.label}</li>
                  ))}
                </ul>
                <p>Remove personal identifiers before copying or printing any packet.</p>
              </div>
            ) : null}

            <div className="wqie-actions">
              <button type="submit" className="wqie-btn wqie-btn-primary">
                Generate session packet
              </button>
              <button type="button" className="wqie-btn" onClick={handleResetPacket}>
                Reset all
              </button>
              <button
                type="button"
                className="wqie-btn"
                onClick={() => handleCopyText(privatePacket, 'Session packet')}
                disabled={!privatePacket}
              >
                Copy packet
              </button>
              <button
                type="button"
                className="wqie-btn"
                onClick={() => {
                  if (typeof window !== 'undefined' && window.print) window.print();
                }}
                disabled={!privatePacket}
              >
                Print packet
              </button>
            </div>
          </form>

          <div className="wqie-section wqie-grid">
            <article className="wqie-tier-card" aria-label="Private session packet preview">
              <h4>Private Session Packet (never published)</h4>
              {isPacketStale ? (
                <p className="wqie-error" role="status">
                  Inputs changed since this packet was generated. Click &ldquo;Generate session packet&rdquo; to refresh before copying or printing.
                </p>
              ) : null}
              {privatePacket ? (
                <pre className="wqie-pre">{privatePacket}</pre>
              ) : (
                <div className="wqie-empty">
                  <p>No packet generated yet. Enter a general area and click &ldquo;Generate session packet&rdquo;.</p>
                </div>
              )}
            </article>

            <article className="wqie-tier-card" aria-label="Public-view safeguard preview">
              <h4>Public-View Safeguard Preview (redacted)</h4>
              <p className="wqie-hint">{publicSafeguardPreview.privacyNotice}</p>
              <pre className="wqie-pre">
                {JSON.stringify(publicSafeguardPreview, null, 2)}
              </pre>
            </article>
          </div>
        </section>

        {/* TAB 4: SOURCES & REPORT ERROR */}
        <section
          id={`${baseId}-panel-sources`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-sources`}
          hidden={activeTab !== 'sources'}
          className="wqie-panel"
        >
          <h2>Official source registry &amp; reporting incorrect information</h2>
          <p className="wqie-hint">
            Freshness policy: sources verified within 180 days show <code>active</code>; older entries show <code>stale</code> with a re-verification warning; <code>conflicting</code>, <code>expired</code>, <code>unverified</code>, and <code>unavailable</code> entries withhold clickable action links.
          </p>

          <div className="wqie-grid-3" style={{ marginTop: '0.8rem' }}>
            <div className="wqie-field">
              <label htmlFor={`${baseId}-src-search`}>Search sources</label>
              <input
                id={`${baseId}-src-search`}
                type="search"
                value={sourceQuery}
                onChange={(e) => setSourceQuery(e.target.value)}
                placeholder="Authority, state, BIS, WQMIS…"
              />
            </div>

            <div className="wqie-field">
              <label htmlFor={`${baseId}-src-tier`}>Filter by tier</label>
              <select
                id={`${baseId}-src-tier`}
                value={sourceTierFilter}
                onChange={(e) => setSourceTierFilter(e.target.value)}
              >
                {sourceTiers.map((tier) => (
                  <option key={tier} value={tier}>{tier}</option>
                ))}
              </select>
            </div>

            <div className="wqie-field">
              <label htmlFor={`${baseId}-src-status`}>Filter by freshness status</label>
              <select
                id={`${baseId}-src-status`}
                value={sourceStatusFilter}
                onChange={(e) => setSourceStatusFilter(e.target.value)}
              >
                <option value="All">All</option>
                {FRESHNESS_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="wqie-section">
            <p className="wqie-hint" role="status" aria-live="polite" style={{ marginBottom: '0.6rem' }}>
              Showing {filteredSources.length} of {allEnrichedSources.length} official sources.
            </p>
            {filteredSources.length === 0 ? (
              <div className="wqie-empty">
                <p><strong>No sources match your current filters.</strong></p>
                <button
                  type="button"
                  className="wqie-btn"
                  onClick={() => {
                    setSourceQuery('');
                    setSourceTierFilter('All');
                    setSourceStatusFilter('All');
                  }}
                >
                  Clear source filters
                </button>
              </div>
            ) : (
              <div className="wqie-source-grid">
                {filteredSources.map((src) => (
                  <SourceCard key={`reg-${src.id}`} source={src} />
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleBuildCorrection} noValidate className="wqie-section">
            <h3>Report incorrect or outdated source information</h3>
            <p className="wqie-hint">
              Build a privacy-safe correction draft to submit on the repository issue tracker. Include only public source metadata — never attach receipts, Aadhaar/PAN, phone numbers, emails, private addresses, or personal lab reports.
            </p>
            <div className="wqie-grid">
              <div className="wqie-field">
                <label htmlFor={`${baseId}-corr-source`}>Source entry</label>
                <select
                  id={`${baseId}-corr-source`}
                  value={correctionSourceId}
                  onChange={(e) => setCorrectionSourceId(e.target.value)}
                >
                  {catalog.map((src) => (
                    <option key={src.id} value={src.id}>{src.title}</option>
                  ))}
                </select>
              </div>

              <div className="wqie-field">
                <label htmlFor={`${baseId}-corr-type`}>Issue category *</label>
                <select
                  id={`${baseId}-corr-type`}
                  value={correctionIssueType}
                  onChange={(e) => {
                    setCorrectionIssueType(e.target.value);
                    if (correctionError) setCorrectionError('');
                  }}
                  aria-invalid={Boolean(correctionError && !correctionIssueType)}
                  aria-describedby={correctionError && !correctionIssueType ? `${baseId}-corr-err` : undefined}
                >
                  <option value="">Select issue category</option>
                  {CORRECTION_ISSUE_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="wqie-field" style={{ marginTop: '0.75rem' }}>
              <label htmlFor={`${baseId}-corr-geo`}>Applicable geography (optional)</label>
              <input
                id={`${baseId}-corr-geo`}
                type="text"
                value={correctionGeography}
                onChange={(e) => setCorrectionGeography(e.target.value)}
                placeholder="e.g., Pune municipal limits (not BMC)"
              />
            </div>

            <div className="wqie-field" style={{ marginTop: '0.75rem' }}>
              <label htmlFor={`${baseId}-corr-desc`}>Description of the issue *</label>
              <textarea
                id={`${baseId}-corr-desc`}
                value={correctionDescription}
                onChange={(e) => {
                  setCorrectionDescription(e.target.value);
                  if (correctionError) setCorrectionError('');
                }}
                placeholder="Describe the broken link, wrong jurisdiction, outdated notice version, or conflicting official statement."
                aria-invalid={Boolean(correctionError && correctionIssueType)}
                aria-describedby={correctionError && correctionIssueType ? `${baseId}-corr-err` : undefined}
              />
              {correctionError ? (
                <p id={`${baseId}-corr-err`} className="wqie-error" role="alert">
                  {correctionError}
                </p>
              ) : null}
            </div>

            <div className="wqie-actions">
              <button type="submit" className="wqie-btn wqie-btn-primary">
                Build correction draft
              </button>
              <button
                type="button"
                className="wqie-btn"
                onClick={() => handleCopyText(correctionDraft, 'Correction draft')}
                disabled={!correctionDraft}
              >
                Copy correction draft
              </button>
            </div>

            {correctionPii.length > 0 ? (
              <div className="wqie-banner wqie-banner-warn" role="alert" style={{ marginTop: '0.75rem' }}>
                <strong>Sensitive patterns were automatically redacted</strong>
                <p>
                  Detected and masked: {correctionPii.map((p) => p.label).join(', ')}.
                </p>
              </div>
            ) : null}

            {correctionDraft ? (
              <pre className="wqie-pre" aria-label="Generated source correction draft">
                {correctionDraft}
              </pre>
            ) : null}
          </form>
        </section>

        <p className="wqie-status-live" role="status" aria-live="polite">
          {statusMessage}
        </p>
      </div>
    </div>
  );
}

export default function WaterQualityIncidentExplainer(props) {
  return (
    <ExplainerErrorBoundary>
      <WaterQualityIncidentExplainerInner {...props} />
    </ExplainerErrorBoundary>
  );
}
