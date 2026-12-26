import { useMemo, useState } from 'react';
import {
  GOVERNANCE_METADATA,
  REFERENCE_AS_OF,
  getInitialAuditLog,
  getInitialCorrectionQueue,
  getInitialNotices,
  getInitialStations,
} from './catalog.js';
import {
  COMPARISON_EXPORT_COLUMNS,
  buildComparisonRows,
  buildDerivedExplorerView,
  buildPrintableComparisonSummary,
  filterEnrichedStations,
} from './explorerEngine.js';
import {
  canTransitionCorrectionStatus,
  validateCorrectionSubmission,
} from './ingestion.js';
import {
  PERMISSIONS,
  ROLES,
  ROLE_LABELS,
  buildSafeExportPayload,
  detectSensitiveData,
  hasPermission,
  resolveRole,
  rowsToSafeCsv,
} from './privacy.js';
import {
  AVAILABILITY_STATUSES,
  BASE_TARIFF_DISCLAIMER,
  CONNECTOR_STANDARDS,
  CORRECTION_TYPES,
  DATA_LAYERS,
  FRESHNESS_STATUSES,
  NO_LIVE_AVAILABILITY_DISCLAIMER,
  NOTICE_TYPES,
  NOTICE_TYPE_LABELS,
  PRIVACY_COLLECTION_NOTICE,
  isSafeHttpsUrl,
} from './schemas.js';
import { clearExplorerState, loadExplorerState, saveExplorerState } from './storage.js';
import './explorer.css';

const TABS = [
  { id: 'directory', label: 'Station Directory' },
  { id: 'notices', label: 'Dated Notices & Revisions' },
  { id: 'compare', label: 'Compare & Printable Summary' },
  { id: 'corrections', label: 'Corrections & Duplicates' },
  { id: 'governance', label: 'Feed Health & Governance' },
];

const AVAILABILITY_BADGE_CLASS = {
  [AVAILABILITY_STATUSES.LIVE_CONFIRMED]: 'evx-badge evx-badge--live',
  [AVAILABILITY_STATUSES.STALE_FEED]: 'evx-badge evx-badge--warn',
  [AVAILABILITY_STATUSES.STATIC_ONLY]: 'evx-badge evx-badge--info',
  [AVAILABILITY_STATUSES.TEMPORARY_CLOSURE]: 'evx-badge evx-badge--danger',
  [AVAILABILITY_STATUSES.MAINTENANCE_LIMITED]: 'evx-badge evx-badge--warn',
  [AVAILABILITY_STATUSES.FEED_CONFLICT]: 'evx-badge evx-badge--danger',
};

function createFallbackState() {
  return {
    stations: getInitialStations(),
    notices: getInitialNotices(),
    corrections: getInitialCorrectionQueue(),
    auditLog: getInitialAuditLog(),
    lowBandwidth: false,
    selectedCompareIds: ['st_delhi_cp_eesl_01', 'st_blr_indiranagar_01'],
  };
}

function buildQueuedCorrection(sanitized) {
  return {
    id: `corr-${Date.now().toString(36)}`,
    ...sanitized,
    status: 'queued',
    submittedAt: new Date().toISOString(),
  };
}

function buildModerationAuditEntry({ target, nextStatus, actorRole }) {
  return {
    id: `audit-${Date.now().toString(36)}`,
    timestamp: new Date().toISOString(),
    actorRole,
    action: `status_${nextStatus}`,
    targetId: target.id,
    note: `Transitioned ${target.stationId} correction from ${target.status} to ${nextStatus}.`,
  };
}

function downloadTextFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return true;
}

function SafeExternalLink({ url, label }) {
  if (!isSafeHttpsUrl(url)) {
    return <span>Unavailable</span>;
  }
  return (
    <a className="evx-link" href={url} target="_blank" rel="noopener noreferrer">
      {label || url}
    </a>
  );
}

function StationCard({
  station,
  isCompared,
  onToggleCompare,
  lowBandwidth,
}) {
  const badgeClass =
    AVAILABILITY_BADGE_CLASS[station.availability.status] || 'evx-badge';

  if (lowBandwidth) {
    return (
      <article className="evx-card" aria-labelledby={`evx-station-${station.id}`}>
        <div className="evx-card-header">
          <div>
            <h3 className="evx-card-title" id={`evx-station-${station.id}`}>
              {station.name} ({station.id})
            </h3>
            <p className="evx-meta-line">
              Operator: {station.operator} | Jurisdiction: {station.jurisdiction} | Locality: {station.locality}
            </p>
          </div>
          <label className="evx-checkbox">
            <input
              type="checkbox"
              checked={isCompared}
              onChange={() => onToggleCompare(station.id)}
            />
            Compare
          </label>
        </div>
        <p className="evx-meta-line">
          <strong>Status:</strong> {station.availability.badgeLabel} — {station.availability.message}
        </p>
        <p className="evx-meta-line">
          <strong>Connectors:</strong>{' '}
          {(station.connectors || []).map((c) => `${c.type} ${c.powerKw}kW`).join(', ')}
          {' | '}
          <strong>Base tariff:</strong> ₹{Number(station.tariff?.energyRatePerKwh ?? 0).toFixed(2)}/kWh
          {' '}(eff. {station.tariffEffectiveDate}; excludes taxes, parking & session fees)
        </p>
        <p className="evx-meta-line">
          <strong>Accessibility:</strong> {station.accessibility.summaryLabel} |{' '}
          <strong>Last verified:</strong> {station.lastVerifiedAt} |{' '}
          <strong>Source:</strong> <SafeExternalLink url={station.sourceUrl} label={station.sourceTitle || station.sourceUrl} />
        </p>
      </article>
    );
  }

  return (
    <article className="evx-card" aria-labelledby={`evx-station-${station.id}`}>
      <div className="evx-card-header">
        <div>
          <h3 className="evx-card-title" id={`evx-station-${station.id}`}>
            {station.name}
          </h3>
          <p className="evx-meta-line">
            <strong>Operator:</strong> {station.operator} · <strong>Jurisdiction:</strong>{' '}
            {station.jurisdiction} · <strong>Locality:</strong> {station.locality}
          </p>
          <div className="evx-badges">
            <span className={badgeClass}>{station.availability.badgeLabel}</span>
            <span className="evx-badge evx-badge--info">
              {station.freshness.label}
            </span>
            <span className="evx-badge">
              Accessibility: {station.accessibility.coverageStatus === 'full' ? '5/5 Confirmed' : station.accessibility.coverageStatus === 'partial' ? `${station.accessibility.confirmedCount}/5 Confirmed (Partial)` : 'Not Published'}
            </span>
            {station.isTestFixture && (
              <span className="evx-badge">Reference Test Fixture</span>
            )}
          </div>
        </div>
        <label className="evx-checkbox">
          <input
            type="checkbox"
            checked={isCompared}
            onChange={() => onToggleCompare(station.id)}
          />
          Compare
        </label>
      </div>

      {station.duplicateFlags.hasDuplicateName && (
        <div className="evx-alert" role="note">
          <strong>Duplicate Station Name Alert:</strong>{' '}
          {station.duplicateFlags.isCoLocatedDuplicate
            ? 'Co-located or duplicate record detected within 50 m under the same operator. Check tariff effective dates before relying on older entries.'
            : 'Another public station in a different locality shares this exact name. Confirm jurisdiction and locality before travelling.'}
        </div>
      )}

      <div className="evx-layer-grid">
        <section className="evx-layer-box" aria-label="Official static directory and tariff">
          <h4>1. Static Directory &amp; Base Tariff (Official)</h4>
          <dl className="evx-dl">
            <div>
              <dt>Connectors:</dt>
              <dd>
                {(station.connectors || [])
                  .map((c) => `${c.type} (${c.powerKw} kW ${c.current}, ${c.bays || 1} bay)`)
                  .join('; ')}
              </dd>
            </div>
            <div>
              <dt>Base tariff:</dt>
              <dd>
                ₹{Number(station.tariff?.energyRatePerKwh ?? 0).toFixed(2)}/kWh
                {station.tariff?.acEnergyRatePerKwh != null
                  ? ` (AC: ₹${Number(station.tariff.acEnergyRatePerKwh).toFixed(2)}/kWh)`
                  : ''}
                {station.tariff?.sessionFee ? `, Session fee: ₹${station.tariff.sessionFee}` : ''}
                {station.tariff?.idleFeePerHour
                  ? `, Idle fee: ₹${station.tariff.idleFeePerHour}/hr after ${station.tariff.idleGraceMinutes} min`
                  : ''}
              </dd>
            </div>
            <div>
              <dt>Tariff note:</dt>
              <dd>
                {station.tariff?.timeOfDayNotes || 'Published base tariff only.'} Final bill may include GST/taxes, parking fees, or session-specific charges.
              </dd>
            </div>
            <div>
              <dt>Tariff effective date:</dt>
              <dd>{station.tariffEffectiveDate}</dd>
            </div>
            <div>
              <dt>Operating hours:</dt>
              <dd>
                {station.attributesResolved.hours.known
                  ? `${station.attributesResolved.hours.value}${station.attributesResolved.hours.stale ? ' (Stale >180d)' : ''}`
                  : 'Not known'}
              </dd>
            </div>
            <div>
              <dt>Last verification:</dt>
              <dd>{station.lastVerifiedAt}</dd>
            </div>
            <div>
              <dt>Source URL:</dt>
              <dd>
                <SafeExternalLink url={station.sourceUrl} label={station.sourceTitle || station.sourceUrl} />
              </dd>
            </div>
          </dl>
        </section>

        <section className="evx-layer-box" aria-label="Operator live feed vs status">
          <h4>2. Operator Live Status vs Static Feed</h4>
          <p>{station.availability.message}</p>
          {station.availability.canShowLiveCounts ? (
            <p>
              <strong>Confirmed Open Bays:</strong> {station.availability.available} of{' '}
              {station.availability.total} (Feed timestamp: {station.availability.updatedAt})
            </p>
          ) : (
            <p>
              <strong>Live Bay Count:</strong> Unavailable — never inferred from static listings.
            </p>
          )}
          <p>
            <strong>Payment modes (static):</strong>{' '}
            {station.attributesResolved.payment.known
              ? `${station.attributesResolved.payment.value}${station.attributesResolved.payment.stale ? ' (Stale >180d)' : ''}`
              : 'Not known'}
          </p>
          <h4>3. Community Observations (Unconfirmed)</h4>
          <p>
            <strong>{station.observations.label}:</strong>{' '}
            {station.observations.reports > 0
              ? `${station.observations.reports} approved report(s) in last 24h (Working: ${station.observations.counts.working}, Occupied: ${station.observations.counts.occupied}, Broken: ${station.observations.counts.broken})`
              : 'No recent community reports.'}
          </p>
        </section>

        <section className="evx-layer-box" aria-label="Accessibility disclosure">
          <h4>Accessibility Disclosure ({station.accessibility.summaryLabel})</h4>
          <ul className="evx-list">
            {station.accessibility.details.map((item) => (
              <li key={item.key}>
                <strong>{item.label}:</strong>{' '}
                {item.known
                  ? `${item.value}${item.stale ? ' [Stale >180d]' : ''}`
                  : 'Not known'}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </article>
  );
}

export default function EvChargingStationExplorer({ initialAsOf } = {}) {
  const [state, setState] = useState(() => loadExplorerState(createFallbackState()));
  const [activeTab, setActiveTab] = useState('directory');
  const [role, setRole] = useState(ROLES.PUBLIC_VIEWER);
  const [statusMessage, setStatusMessage] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [connectorFilter, setConnectorFilter] = useState('');
  const [minPowerFilter, setMinPowerFilter] = useState('');
  const [operatorFilter, setOperatorFilter] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [accessibilityFilter, setAccessibilityFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [liveFeedOnly, setLiveFeedOnly] = useState(false);

  // Notices filter
  const [noticeTypeFilter, setNoticeTypeFilter] = useState('all');

  // Correction form state
  const [corrStationId, setCorrStationId] = useState('st_hyd_hitec_01');
  const [corrType, setCorrType] = useState(CORRECTION_TYPES[0].id);
  const [corrSummary, setCorrSummary] = useState('');
  const [corrNotes, setCorrNotes] = useState('');
  const [corrSourceUrl, setCorrSourceUrl] = useState('');
  const [corrErrors, setCorrErrors] = useState([]);
  const [corrFeedback, setCorrFeedback] = useState('');

  const effectiveAsOf = initialAsOf || REFERENCE_AS_OF;
  const effectiveRole = resolveRole(role);

  const derived = useMemo(
    () =>
      buildDerivedExplorerView(state.stations, state.notices, state.corrections, {
        asOf: effectiveAsOf,
      }),
    [state.stations, state.notices, state.corrections, effectiveAsOf]
  );

  const operators = useMemo(
    () => Array.from(new Set(state.stations.map((s) => s.operator))).sort(),
    [state.stations]
  );

  const jurisdictions = useMemo(
    () => Array.from(new Set(state.stations.map((s) => s.jurisdiction))).sort(),
    [state.stations]
  );

  const filteredStations = useMemo(
    () =>
      filterEnrichedStations(derived.stations, {
        search,
        connector: connectorFilter,
        minPowerKw: minPowerFilter,
        operator: operatorFilter,
        jurisdiction: jurisdictionFilter,
        accessibility: accessibilityFilter,
        freshness: freshnessFilter,
        liveFeedOnly,
      }),
    [
      derived.stations,
      search,
      connectorFilter,
      minPowerFilter,
      operatorFilter,
      jurisdictionFilter,
      accessibilityFilter,
      freshnessFilter,
      liveFeedOnly,
    ]
  );

  const filteredNotices = useMemo(() => {
    if (noticeTypeFilter === 'all') return derived.notices;
    return derived.notices.filter((n) => n.noticeType === noticeTypeFilter);
  }, [derived.notices, noticeTypeFilter]);

  const comparedStations = useMemo(() => {
    const selectedSet = new Set(state.selectedCompareIds || []);
    return derived.stations.filter((s) => selectedSet.has(s.id));
  }, [derived.stations, state.selectedCompareIds]);

  const comparisonRows = useMemo(
    () => buildComparisonRows(comparedStations),
    [comparedStations]
  );

  const printableSummary = useMemo(
    () => buildPrintableComparisonSummary(comparedStations, { asOf: derived.asOf }),
    [comparedStations, derived.asOf]
  );

  const livePrivacyWarnings = useMemo(
    () => detectSensitiveData(`${corrSummary} ${corrNotes}`),
    [corrSummary, corrNotes]
  );

  const canViewQueue = hasPermission(effectiveRole, PERMISSIONS.VIEW_CORRECTION_QUEUE);
  const canTriage = hasPermission(effectiveRole, PERMISSIONS.TRIAGE_CORRECTION);
  const canVerify = hasPermission(effectiveRole, PERMISSIONS.VERIFY_CORRECTION);
  const canViewAudit = hasPermission(effectiveRole, PERMISSIONS.VIEW_AUDIT_LOG);

  function commitState(nextState) {
    setState(nextState);
    saveExplorerState(nextState);
  }

  function handleResetFilters() {
    setSearch('');
    setConnectorFilter('');
    setMinPowerFilter('');
    setOperatorFilter('');
    setJurisdictionFilter('all');
    setAccessibilityFilter('all');
    setFreshnessFilter('all');
    setLiveFeedOnly(false);
    setStatusMessage('All station directory filters reset.');
  }

  function handleToggleLowBandwidth() {
    const nextLow = !state.lowBandwidth;
    commitState({ ...state, lowBandwidth: nextLow });
    setStatusMessage(
      nextLow
        ? 'Low-bandwidth text view enabled.'
        : 'Standard explorer view enabled.'
    );
  }

  function handleToggleCompare(stationId) {
    const current = new Set(state.selectedCompareIds || []);
    if (current.has(stationId)) {
      current.delete(stationId);
    } else {
      current.add(stationId);
    }
    const nextIds = Array.from(current);
    commitState({ ...state, selectedCompareIds: nextIds });
    setStatusMessage(`${nextIds.length} station(s) selected for comparison.`);
  }

  function handleSubmitCorrection(event) {
    event.preventDefault();
    const validation = validateCorrectionSubmission({
      stationId: corrStationId,
      correctionType: corrType,
      summary: corrSummary,
      evidenceNotes: corrNotes,
      sourceUrl: corrSourceUrl,
    });

    if (!validation.valid) {
      setCorrErrors(validation.errors);
      setCorrFeedback('');
      return;
    }

    const newItem = buildQueuedCorrection(validation.sanitized);

    const nextState = {
      ...state,
      corrections: [newItem, ...state.corrections],
    };
    commitState(nextState);
    setCorrErrors([]);
    setCorrSummary('');
    setCorrNotes('');
    setCorrSourceUrl('');
    setCorrFeedback(
      validation.redactedCount > 0
        ? `Correction queued for review (${validation.redactedCount} sensitive item(s) automatically redacted for privacy).`
        : 'Correction queued for editorial review as an unverified public submission.'
    );
  }

  function handleModerationTransition(correctionId, nextStatus) {
    const target = state.corrections.find((c) => c.id === correctionId);
    if (!target || !canTransitionCorrectionStatus(target.status, nextStatus)) return;
    if (nextStatus === 'verified_for_draft' && !canVerify) return;
    if (nextStatus !== 'verified_for_draft' && !canTriage) return;

    const updatedCorrections = state.corrections.map((c) =>
      c.id === correctionId ? { ...c, status: nextStatus } : c
    );
    const auditEntry = buildModerationAuditEntry({
      target,
      nextStatus,
      actorRole: effectiveRole,
    });
    commitState({
      ...state,
      corrections: updatedCorrections,
      auditLog: [auditEntry, ...state.auditLog],
    });
    setStatusMessage(`Updated correction ${correctionId} to ${nextStatus}.`);
  }

  function handlePrintSummary() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
      setStatusMessage('Opened browser print dialog for comparison summary.');
    }
  }

  function handleDownloadTextSummary() {
    downloadTextFile(
      'ev-charging-comparison-summary.txt',
      printableSummary,
      'text/plain;charset=utf-8'
    );
    setStatusMessage('Downloaded printable text comparison summary.');
  }

  function handleDownloadCsv() {
    const csv = rowsToSafeCsv(COMPARISON_EXPORT_COLUMNS, comparisonRows);
    downloadTextFile('ev-charging-comparison.csv', csv, 'text/csv;charset=utf-8');
    setStatusMessage('Exported formula-safe comparison CSV.');
  }

  function handleDownloadJson() {
    const payload = buildSafeExportPayload({
      role: effectiveRole,
      includePublicSubmissions: false,
      stations: state.stations,
      notices: state.notices,
      corrections: state.corrections,
      comparisonRows,
      generatedAt: derived.asOf,
    });
    downloadTextFile(
      'ev-charging-directory-export.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    setStatusMessage('Exported privacy-filtered JSON directory.');
  }

  function handleResetWorkspace() {
    clearExplorerState();
    const fresh = createFallbackState();
    setState(fresh);
    setStatusMessage('Reset explorer state to initial reference catalog.');
  }

  const stationNameById = useMemo(
    () => new Map(state.stations.map((s) => [s.id, s.name])),
    [state.stations]
  );

  return (
    <div className={`evx-root ${state.lowBandwidth ? 'evx-low-bandwidth' : ''}`}>
      <a className="evx-skip-link" href="#evx-workspace">
        Skip to EV charging explorer workspace
      </a>

      <header className="evx-header">
        <p className="evx-kicker">Public EV Infrastructure Transparency · Issue #5508</p>
        <h1>Public Electric Vehicle Charging Station Tariff, Uptime &amp; Accessibility Explorer</h1>
        <p className="evx-subtitle">
          Compare officially published EV charging station locations, connector standards, base
          tariffs, dated revision/outage notices, and accessibility disclosures — separating
          verified operator feeds, static directories, and unconfirmed community observations.
        </p>

        <div className="evx-disclosure-grid">
          <div className="evx-banner evx-banner--warn" role="note">
            <strong>Live Availability Policy</strong>
            {NO_LIVE_AVAILABILITY_DISCLAIMER}
          </div>
          <div className="evx-banner evx-banner--tariff" role="note">
            <strong>Base Tariff &amp; Final Billing Notice</strong>
            {BASE_TARIFF_DISCLAIMER}
          </div>
          <div className="evx-banner evx-banner--privacy" role="note">
            <strong>Zero Sensitive Collection Guarantee</strong>
            {PRIVACY_COLLECTION_NOTICE}
          </div>
        </div>
      </header>

      <div className="evx-toolbar evx-no-print">
        <div className="evx-toolbar-group">
          <button
            type="button"
            className="evx-btn evx-btn--secondary"
            aria-pressed={state.lowBandwidth}
            onClick={handleToggleLowBandwidth}
          >
            {state.lowBandwidth ? 'Switch to Standard View' : 'Low-Bandwidth Text View'}
          </button>
          <button
            type="button"
            className="evx-btn evx-btn--secondary"
            onClick={() => setActiveTab('compare')}
          >
            Compare &amp; Print ({comparedStations.length})
          </button>
        </div>

        <div className="evx-toolbar-group">
          <label htmlFor="evx-role-select">Role preview:</label>
          <select
            id="evx-role-select"
            className="evx-select"
            value={effectiveRole}
            onChange={(e) => setRole(e.target.value)}
          >
            {Object.entries(ROLE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className="evx-kpi-grid" aria-label="Directory disclosure summary">
        <div className="evx-kpi-card">
          <span className="evx-kpi-value">{derived.kpis.totalStations}</span>
          <span className="evx-kpi-label">Catalogued stations</span>
        </div>
        <div className="evx-kpi-card">
          <span className="evx-kpi-value">{derived.kpis.liveFeedsCount}</span>
          <span className="evx-kpi-label">Fresh live feeds (&le;10m)</span>
        </div>
        <div className="evx-kpi-card">
          <span className="evx-kpi-value">{derived.kpis.activeOutagesCount}</span>
          <span className="evx-kpi-label">Closure / maintenance notices</span>
        </div>
        <div className="evx-kpi-card">
          <span className="evx-kpi-value">{derived.kpis.partialOrMissingAccessibilityCount}</span>
          <span className="evx-kpi-label">Partial / missing accessibility</span>
        </div>
        <div className="evx-kpi-card">
          <span className="evx-kpi-value">{derived.kpis.duplicateNameWarningsCount}</span>
          <span className="evx-kpi-label">Duplicate name groups</span>
        </div>
      </section>

      <div className="evx-live-region" role="status" aria-live="polite">
        {statusMessage}
      </div>

      <nav className="evx-tabs evx-no-print" role="tablist" aria-label="Explorer sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`evx-tab-${tab.id}`}
            aria-controls={`evx-panel-${tab.id}`}
            aria-selected={activeTab === tab.id}
            className="evx-tab"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <section id="evx-workspace">
        {activeTab === 'directory' && (
          <div role="tabpanel" id="evx-panel-directory" aria-labelledby="evx-tab-directory">
            <section className="evx-filters evx-no-print" aria-label="Filter charging stations">
              <div className="evx-field">
                <label htmlFor="evx-search">Search stations, localities, or notices</label>
                <input
                  id="evx-search"
                  type="search"
                  className="evx-input"
                  placeholder="Station name, locality, CCS2, reference..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="evx-field">
                <label htmlFor="evx-connector">Connector standard</label>
                <select
                  id="evx-connector"
                  className="evx-select"
                  value={connectorFilter}
                  onChange={(e) => setConnectorFilter(e.target.value)}
                >
                  <option value="">All connector standards</option>
                  {CONNECTOR_STANDARDS.map((conn) => (
                    <option key={conn} value={conn}>
                      {conn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="evx-field">
                <label htmlFor="evx-power">Min power (kW)</label>
                <select
                  id="evx-power"
                  className="evx-select"
                  value={minPowerFilter}
                  onChange={(e) => setMinPowerFilter(e.target.value)}
                >
                  <option value="">Any power rating</option>
                  <option value="10">10+ kW</option>
                  <option value="22">22+ kW</option>
                  <option value="50">50+ kW (Fast DC)</option>
                  <option value="100">100+ kW (Ultra-Fast DC)</option>
                </select>
              </div>

              <div className="evx-field">
                <label htmlFor="evx-operator">Operator</label>
                <select
                  id="evx-operator"
                  className="evx-select"
                  value={operatorFilter}
                  onChange={(e) => setOperatorFilter(e.target.value)}
                >
                  <option value="">All operators</option>
                  {operators.map((op) => (
                    <option key={op} value={op}>
                      {op}
                    </option>
                  ))}
                </select>
              </div>

              <div className="evx-field">
                <label htmlFor="evx-jurisdiction">Jurisdiction</label>
                <select
                  id="evx-jurisdiction"
                  className="evx-select"
                  value={jurisdictionFilter}
                  onChange={(e) => setJurisdictionFilter(e.target.value)}
                >
                  <option value="all">All jurisdictions</option>
                  {jurisdictions.map((jur) => (
                    <option key={jur} value={jur}>
                      {jur}
                    </option>
                  ))}
                </select>
              </div>

              <div className="evx-field">
                <label htmlFor="evx-accessibility">Accessibility disclosure</label>
                <select
                  id="evx-accessibility"
                  className="evx-select"
                  value={accessibilityFilter}
                  onChange={(e) => setAccessibilityFilter(e.target.value)}
                >
                  <option value="all">All disclosure levels</option>
                  <option value="full">Full 5/5 confirmed</option>
                  <option value="confirmed_any">At least 1 attribute confirmed</option>
                  <option value="incomplete">Partial or missing only</option>
                </select>
              </div>

              <div className="evx-field">
                <label htmlFor="evx-freshness">Record freshness</label>
                <select
                  id="evx-freshness"
                  className="evx-select"
                  value={freshnessFilter}
                  onChange={(e) => setFreshnessFilter(e.target.value)}
                >
                  <option value="all">All health statuses</option>
                  <option value={FRESHNESS_STATUSES.HEALTHY}>Verified &amp; Current</option>
                  <option value={FRESHNESS_STATUSES.STALE}>Stale (&gt;180d or Stale Feed)</option>
                  <option value={FRESHNESS_STATUSES.CONFLICTING}>Conflicting / Duplicate</option>
                </select>
              </div>

              <div className="evx-field">
                <label className="evx-checkbox">
                  <input
                    type="checkbox"
                    checked={liveFeedOnly}
                    onChange={(e) => setLiveFeedOnly(e.target.checked)}
                  />
                  Only confirmed live feeds (&le;10m)
                </label>
                <button
                  type="button"
                  className="evx-btn evx-btn--secondary"
                  onClick={handleResetFilters}
                >
                  Reset filters
                </button>
              </div>
            </section>

            <div className="evx-status-bar">
              <span>
                Showing <strong>{filteredStations.length}</strong> of{' '}
                <strong>{derived.stations.length}</strong> public charging records
              </span>
            </div>

            {filteredStations.length === 0 ? (
              <div className="evx-panel" role="status">
                <p>No charging stations match your selected filters.</p>
                <button
                  type="button"
                  className="evx-btn"
                  onClick={handleResetFilters}
                >
                  Clear all filters
                </button>
              </div>
            ) : (
              <div className="evx-card-list">
                {filteredStations.map((station) => (
                  <StationCard
                    key={station.id}
                    station={station}
                    isCompared={(state.selectedCompareIds || []).includes(station.id)}
                    onToggleCompare={handleToggleCompare}
                    lowBandwidth={state.lowBandwidth}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'notices' && (
          <div role="tabpanel" id="evx-panel-notices" aria-labelledby="evx-tab-notices">
            <div className="evx-panel">
              <h2>Dated Tariff Revisions, Closures, Maintenance &amp; Commissioning Notices</h2>
              <div className="evx-field" style={{ maxWidth: 320 }}>
                <label htmlFor="evx-notice-type">Filter notice type</label>
                <select
                  id="evx-notice-type"
                  className="evx-select"
                  value={noticeTypeFilter}
                  onChange={(e) => setNoticeTypeFilter(e.target.value)}
                >
                  <option value="all">All notice categories</option>
                  {NOTICE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {NOTICE_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="evx-card-list">
              {filteredNotices.map((notice) => (
                <article key={notice.id} className="evx-card">
                  <div className="evx-card-header">
                    <div>
                      <h3 className="evx-card-title">{notice.title}</h3>
                      <p className="evx-meta-line">
                        Station: <strong>{stationNameById.get(notice.stationId) || notice.stationId}</strong> ({notice.stationId})
                      </p>
                    </div>
                    <span className="evx-badge evx-badge--info">
                      {NOTICE_TYPE_LABELS[notice.noticeType] || notice.noticeType}
                    </span>
                  </div>
                  <p>{notice.summary}</p>
                  <p className="evx-meta-line">
                    <strong>Published:</strong> {notice.publishedAt} ·{' '}
                    <strong>Effective:</strong> {notice.effectiveFrom}
                    {notice.effectiveUntil ? ` to ${notice.effectiveUntil}` : ' onwards'} ·{' '}
                    <strong>Ref:</strong> {notice.referenceNo || 'N/A'}
                  </p>
                  {notice.noticeType === 'tariff_revision' && (
                    <p className="evx-meta-line">
                      <strong>Tariff change:</strong>{' '}
                      {notice.previousTariffPerKwh != null
                        ? `₹${notice.previousTariffPerKwh.toFixed(2)}/kWh → `
                        : ''}
                      ₹{Number(notice.revisedTariffPerKwh).toFixed(2)}/kWh (base energy rate; GST/parking/session fees may apply separately)
                    </p>
                  )}
                  <p className="evx-meta-line">
                    <strong>Affected connectors:</strong>{' '}
                    {(notice.affectedConnectors || []).join(', ') || 'All station connectors'} ·{' '}
                    <strong>Source:</strong> <SafeExternalLink url={notice.sourceUrl} />
                  </p>
                </article>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'compare' && (
          <div role="tabpanel" id="evx-panel-compare" aria-labelledby="evx-tab-compare">
            <div className="evx-panel">
              <h2>Station Comparison &amp; Printable Summary</h2>
              <p>{BASE_TARIFF_DISCLAIMER}</p>
              <div className="evx-actions evx-no-print">
                <button type="button" className="evx-btn" onClick={handlePrintSummary}>
                  Print comparison summary
                </button>
                <button
                  type="button"
                  className="evx-btn evx-btn--secondary"
                  onClick={handleDownloadTextSummary}
                >
                  Download summary (.txt)
                </button>
                <button
                  type="button"
                  className="evx-btn evx-btn--secondary"
                  onClick={handleDownloadCsv}
                >
                  Export comparison CSV
                </button>
                <button
                  type="button"
                  className="evx-btn evx-btn--secondary"
                  onClick={handleDownloadJson}
                >
                  Export JSON
                </button>
              </div>
            </div>

            {comparisonRows.length === 0 ? (
              <div className="evx-panel">
                <p>Select one or more stations in the Station Directory to compare them side-by-side.</p>
              </div>
            ) : (
              <>
                <div className="evx-table-wrap">
                  <table className="evx-table" aria-label="Charging station comparison table">
                    <thead>
                      <tr>
                        <th>Station</th>
                        <th>Operator &amp; Jurisdiction</th>
                        <th>Connectors</th>
                        <th>Base Tariff &amp; Effective Date</th>
                        <th>Operating Hours</th>
                        <th>Live Feed vs Static Status</th>
                        <th>Community Reports</th>
                        <th>Accessibility</th>
                        <th>Source &amp; Last Verified</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparisonRows.map((row) => (
                        <tr key={row.id}>
                          <td data-label="Station">
                            <strong>{row.name}</strong> ({row.locality})
                          </td>
                          <td data-label="Operator & Jurisdiction">
                            {row.operator} — {row.jurisdiction}
                          </td>
                          <td data-label="Connectors">{row.connectorsSummary}</td>
                          <td data-label="Base Tariff & Effective Date">
                            {row.baseTariff}. {row.tariffNotes}
                          </td>
                          <td data-label="Operating Hours">{row.operatingHours}</td>
                          <td data-label="Live Feed vs Static Status">{row.availabilityDisclosure}</td>
                          <td data-label="Community Reports">{row.communityObservations}</td>
                          <td data-label="Accessibility">{row.accessibilitySummary}</td>
                          <td data-label="Source & Last Verified">
                            <SafeExternalLink url={row.sourceUrl} /> (Verified: {row.lastVerifiedAt})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="evx-panel" style={{ marginTop: '1rem' }}>
                  <h3>Printable Comparison Digest</h3>
                  <pre className="evx-pre" data-testid="printable-comparison-summary">
                    {printableSummary}
                  </pre>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'corrections' && (
          <div role="tabpanel" id="evx-panel-corrections" aria-labelledby="evx-tab-corrections">
            <section className="evx-panel" aria-labelledby="evx-dup-heading">
              <h2 id="evx-dup-heading">Duplicate Station &amp; Name Collision Review</h2>
              {derived.duplicateInfo.exactOrClosePairs.length === 0 &&
              derived.duplicateInfo.nameCollisionGroups.length === 0 ? (
                <p>No duplicate candidates detected.</p>
              ) : (
                <ul className="evx-list">
                  {derived.duplicateInfo.exactOrClosePairs.map((pair) => (
                    <li key={pair.stationIds.join('-')}>
                      <strong>Co-located / Exact Duplicate:</strong> {pair.stationName} (
                      {pair.stationIds.join(' vs ')}) — {pair.reason}
                    </li>
                  ))}
                  {derived.duplicateInfo.nameCollisionGroups.map((grp) => (
                    <li key={grp.stationIds.join('-')}>
                      <strong>Shared Station Name ({grp.stationName}):</strong>{' '}
                      {grp.stationIds.join(', ')} across localities {grp.localities.join(' / ')}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="evx-panel" aria-labelledby="evx-corr-form-heading">
              <h2 id="evx-corr-form-heading">Submit Structured Station Correction</h2>
              <p>{PRIVACY_COLLECTION_NOTICE}</p>

              <form onSubmit={handleSubmitCorrection} noValidate>
                <div className="evx-filters" style={{ marginBottom: '0.75rem' }}>
                  <div className="evx-field">
                    <label htmlFor="evx-corr-station">Target charging station</label>
                    <select
                      id="evx-corr-station"
                      className="evx-select"
                      value={corrStationId}
                      onChange={(e) => setCorrStationId(e.target.value)}
                    >
                      {state.stations.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} — {s.locality} ({s.id})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="evx-field">
                    <label htmlFor="evx-corr-type">Issue / discrepancy category</label>
                    <select
                      id="evx-corr-type"
                      className="evx-select"
                      value={corrType}
                      onChange={(e) => setCorrType(e.target.value)}
                    >
                      {CORRECTION_TYPES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="evx-field">
                    <label htmlFor="evx-corr-url">Official / operator reference URL (optional)</label>
                    <input
                      id="evx-corr-url"
                      type="url"
                      className="evx-input"
                      placeholder="https://..."
                      value={corrSourceUrl}
                      onChange={(e) => setCorrSourceUrl(e.target.value)}
                    />
                  </div>
                </div>

                <div className="evx-field" style={{ marginBottom: '0.75rem' }}>
                  <label htmlFor="evx-corr-summary">Factual correction summary</label>
                  <textarea
                    id="evx-corr-summary"
                    className="evx-textarea"
                    placeholder="Describe the missing, stale, or contradictory tariff, connector, outage, or accessibility detail without personal/vehicle/payment details..."
                    value={corrSummary}
                    onChange={(e) => setCorrSummary(e.target.value)}
                  />
                </div>

                <div className="evx-field" style={{ marginBottom: '0.75rem' }}>
                  <label htmlFor="evx-corr-notes">Supporting notice reference or field notes (optional)</label>
                  <input
                    id="evx-corr-notes"
                    type="text"
                    className="evx-input"
                    value={corrNotes}
                    onChange={(e) => setCorrNotes(e.target.value)}
                  />
                </div>

                {livePrivacyWarnings.length > 0 && (
                  <div className="evx-alert" role="alert">
                    <strong>Sensitive information detected and will be auto-redacted:</strong>{' '}
                    {livePrivacyWarnings.map((w) => w.label).join(', ')}.
                  </div>
                )}

                {corrErrors.length > 0 && (
                  <div className="evx-alert evx-alert--error" role="alert">
                    <ul className="evx-list">
                      {corrErrors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {corrFeedback && (
                  <div className="evx-banner evx-banner--privacy" role="status">
                    {corrFeedback}
                  </div>
                )}

                <div className="evx-actions">
                  <button type="submit" className="evx-btn">
                    Queue correction request
                  </button>
                </div>
              </form>
            </section>

            <section className="evx-panel" aria-labelledby="evx-queue-heading">
              <h2 id="evx-queue-heading">Moderation Queue &amp; Editorial Audit</h2>
              {!canViewQueue ? (
                <p>
                  Public submissions are stored in the unverified{' '}
                  <code>{DATA_LAYERS.PUBLIC_SUBMISSION}</code> layer. Switch Role Preview to{' '}
                  <strong>Contributor</strong> or <strong>Moderator / Reviewer</strong> to inspect
                  or triage the correction queue.
                </p>
              ) : (
                <>
                  <div className="evx-card-list">
                    {state.corrections.map((item) => (
                      <article key={item.id} className="evx-card">
                        <p className="evx-meta-line">
                          <strong>{item.id}</strong> · Station: {item.stationId} · Category:{' '}
                          {item.correctionType} · Status: <strong>{item.status}</strong> (Unverified public submission)
                        </p>
                        <p>{item.summary}</p>
                        {item.evidenceNotes && (
                          <p className="evx-meta-line">Notes: {item.evidenceNotes}</p>
                        )}
                        <div className="evx-actions">
                          {canTriage && item.status === 'queued' && (
                            <button
                              type="button"
                              className="evx-btn evx-btn--secondary"
                              onClick={() => handleModerationTransition(item.id, 'under_review')}
                            >
                              Mark Under Review
                            </button>
                          )}
                          {canVerify &&
                            (item.status === 'under_review' || item.status === 'needs_evidence') && (
                              <button
                                type="button"
                                className="evx-btn"
                                onClick={() =>
                                  handleModerationTransition(item.id, 'verified_for_draft')
                                }
                              >
                                Verify for Draft
                              </button>
                            )}
                          {canTriage &&
                            item.status !== 'rejected' &&
                            item.status !== 'verified_for_draft' && (
                              <button
                                type="button"
                                className="evx-btn evx-btn--secondary"
                                onClick={() => handleModerationTransition(item.id, 'rejected')}
                              >
                                Reject
                              </button>
                            )}
                        </div>
                      </article>
                    ))}
                  </div>

                  {canViewAudit && (
                    <div style={{ marginTop: '1rem' }}>
                      <h3>Editorial Audit Log</h3>
                      <ul className="evx-list">
                        {state.auditLog.map((entry) => (
                          <li key={entry.id}>
                            [{entry.timestamp}] ({entry.actorRole}) {entry.action} — {entry.note}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        )}

        {activeTab === 'governance' && (
          <div role="tabpanel" id="evx-panel-governance" aria-labelledby="evx-tab-governance">
            <section className="evx-panel">
              <h2>Feed Freshness, Data Boundaries &amp; Governance</h2>
              <dl className="evx-dl">
                <div>
                  <dt>Maintainers:</dt>
                  <dd>{GOVERNANCE_METADATA.maintainers}</dd>
                </div>
                <div>
                  <dt>Review cadence:</dt>
                  <dd>{GOVERNANCE_METADATA.reviewCadence}</dd>
                </div>
                <div>
                  <dt>Operator feed policy:</dt>
                  <dd>{GOVERNANCE_METADATA.feedPolicy}</dd>
                </div>
                <div>
                  <dt>Privacy guarantee:</dt>
                  <dd>{GOVERNANCE_METADATA.privacyGuarantee}</dd>
                </div>
                <div>
                  <dt>Escalation channel:</dt>
                  <dd>{GOVERNANCE_METADATA.escalationChannel}</dd>
                </div>
              </dl>

              <div className="evx-actions">
                <button
                  type="button"
                  className="evx-btn evx-btn--secondary"
                  onClick={handleResetWorkspace}
                >
                  Reset local explorer data
                </button>
              </div>
            </section>
          </div>
        )}
      </section>
    </div>
  );
}
