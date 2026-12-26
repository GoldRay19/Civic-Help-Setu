import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CORRECTION_HISTORY,
  DATA_ORIGIN_LABELS,
  LAMP_TECHNOLOGIES,
  LOCAL_BODIES,
  OFFICIAL_REFERENCES,
  PROJECT_DISCLOSURES,
} from './catalog.js';
import {
  buildAccessibleWardSummaryRows,
  buildEnergySeparationSummary,
  buildPrintableWardSummary,
  collectComparablePeriods,
  compareAuditPeriods,
  detectOverlappingContracts,
  evaluateContractPeriod,
  evaluateFreshness,
  filterProjects,
  findDuplicateStreetNames,
  getSortedCorrectionHistory,
  getTodayIso,
  indexProjectRecords,
  resolveAggregateComplaintStatus,
  resolveDepartmentRoute,
  validatePublicReportDraft,
} from './auditEngine.js';
import { clearDrafts, loadDrafts, saveDrafts } from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'index', label: '1. Audits & Contracts' },
  { id: 'compare', label: '2. Compare Periods' },
  { id: 'report', label: '3. Report Dark Stretch' },
  { id: 'map-print', label: '4. Accessible Map & Print' },
  { id: 'history', label: '5. Sources & History' },
];

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeIndex(rawRecords) {
  try {
    return { records: indexProjectRecords(rawRecords), error: null };
  } catch (err) {
    return { records: [], error: err?.message || 'Invalid disclosure dataset.' };
  }
}

export default function StreetlightEnergyAuditExplorer({
  initialRecords = PROJECT_DISCLOSURES,
  initialHistory = CORRECTION_HISTORY,
  initialSourceState = 'ready',
  sourceLoader = null,
  referenceDate = null,
}) {
  const activeReferenceDate = referenceDate || getTodayIso();

  const [sourceState, setSourceState] = useState(sourceLoader ? 'loading' : initialSourceState);
  const [sourceError, setSourceError] = useState('');
  const [records, setRecords] = useState(() => {
    if (sourceLoader || ['loading', 'error', 'unavailable'].includes(initialSourceState)) {
      return [];
    }
    return safeIndex(initialRecords).records;
  });
  const [announcement, setAnnouncement] = useState('');
  const [activeTab, setActiveTab] = useState('index');
  const tabRefs = useRef({});

  // Filters
  const [localBodyId, setLocalBodyId] = useState('');
  const [wardId, setWardId] = useState('');
  const [lampTech, setLampTech] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [includeSuperseded, setIncludeSuperseded] = useState(true);

  // Comparison selections
  const [leftPeriodKey, setLeftPeriodKey] = useState('');
  const [rightPeriodKey, setRightPeriodKey] = useState('');

  // Public report form (local privacy-safe draft only — does NOT submit to government)
  const [savedDrafts, setSavedDrafts] = useState(() => loadDrafts('drafts').drafts);
  const [draftRecordId, setDraftRecordId] = useState('');
  const [issueType, setIssueType] = useState('dark_stretch');
  const [observedDate, setObservedDate] = useState(activeReferenceDate);
  const [publicLandmark, setPublicLandmark] = useState('');
  const [previousRefLabel, setPreviousRefLabel] = useState('');
  const [description, setDescription] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [formWarnings, setFormWarnings] = useState([]);
  const [formMessage, setFormMessage] = useState('');

  // Accessible map print selection
  const [selectedMapWard, setSelectedMapWard] = useState('');

  const runLoader = useCallback(async () => {
    if (!sourceLoader) {
      const { records: next, error } = safeIndex(initialRecords);
      if (error) {
        setRecords([]);
        setSourceError(error);
        setSourceState('error');
        setAnnouncement(`Source data error: ${error}`);
        return;
      }
      setRecords(next);
      setSourceError('');
      setSourceState(next.length === 0 ? 'empty' : 'ready');
      setAnnouncement(`Loaded ${next.length} streetlight disclosure records.`);
      return;
    }

    setSourceState('loading');
    setSourceError('');
    setAnnouncement('Loading streetlight disclosure records…');
    try {
      const payload = await sourceLoader();
      const rows = Array.isArray(payload) ? payload : payload?.records || [];
      const { records: next, error } = safeIndex(rows);
      if (error) throw new Error(error);
      setRecords(next);
      if (next.length === 0) {
        setSourceState('empty');
        setAnnouncement('No streetlight disclosure records were returned.');
      } else if (payload?.stale) {
        setSourceState('stale');
        setAnnouncement(`Loaded ${next.length} stale disclosure records. Verify with the authority.`);
      } else {
        setSourceState('ready');
        setAnnouncement(`Loaded ${next.length} streetlight disclosure records.`);
      }
    } catch (err) {
      setRecords([]);
      const message = err?.message || 'Unable to retrieve disclosure source.';
      setSourceError(message);
      setSourceState('error');
      setAnnouncement(`Failed to load disclosure records: ${message}`);
    }
  }, [initialRecords, sourceLoader]);

  useEffect(() => {
    if (sourceLoader) {
      runLoader();
    }
  }, [sourceLoader, runLoader]);

  const availableWards = useMemo(() => {
    const map = new Map();
    for (const r of records) {
      if (localBodyId && r.localBodyId !== localBodyId) continue;
      if (!map.has(r.wardId)) map.set(r.wardId, `${r.wardName || r.wardId} (${r.localBodyId.toUpperCase()})`);
    }
    return [...map.entries()].map(([id, label]) => ({ id, label }));
  }, [records, localBodyId]);

  const duplicateStreets = useMemo(() => findDuplicateStreetNames(records), [records]);
  const overlaps = useMemo(
    () => detectOverlappingContracts(records, activeReferenceDate),
    [records, activeReferenceDate],
  );
  const overlapRecordIds = useMemo(
    () => new Set(overlaps.flatMap((o) => o.contracts.map((c) => c.recordId))),
    [overlaps],
  );

  const filteredRecords = useMemo(
    () =>
      filterProjects(
        records,
        { localBodyId, wardId, lampTechnology: lampTech, statusFilter, search, includeSuperseded },
        activeReferenceDate,
      ),
    [records, localBodyId, wardId, lampTech, statusFilter, search, includeSuperseded, activeReferenceDate],
  );

  const comparablePeriods = useMemo(() => collectComparablePeriods(records), [records]);
  const effectiveLeftKey = leftPeriodKey || comparablePeriods[0]?.key || '';
  const effectiveRightKey =
    rightPeriodKey || comparablePeriods[1]?.key || comparablePeriods[0]?.key || '';

  const comparisonResult = useMemo(() => {
    const left = comparablePeriods.find((p) => p.key === effectiveLeftKey);
    const right = comparablePeriods.find((p) => p.key === effectiveRightKey);
    return compareAuditPeriods(left, right);
  }, [comparablePeriods, effectiveLeftKey, effectiveRightKey]);

  const activeCorridorOptions = useMemo(
    () => records.filter((r) => !['superseded', 'retracted'].includes(r.recordStatus)),
    [records],
  );
  const selectedDraftRecord = records.find((r) => r.id === (draftRecordId || activeCorridorOptions[0]?.id));
  const routingResult = useMemo(
    () => resolveDepartmentRoute(selectedDraftRecord, records, activeReferenceDate),
    [selectedDraftRecord, records, activeReferenceDate],
  );

  const mapRecords = useMemo(
    () => records.filter((r) => !selectedMapWard || r.wardId === selectedMapWard),
    [records, selectedMapWard],
  );
  const wardSummaryRows = useMemo(
    () => buildAccessibleWardSummaryRows(mapRecords, activeReferenceDate),
    [mapRecords, activeReferenceDate],
  );
  const printableSummaryText = useMemo(
    () =>
      buildPrintableWardSummary(
        mapRecords,
        selectedMapWard ? `Ward ${selectedMapWard}` : 'All wards',
        activeReferenceDate,
      ),
    [mapRecords, selectedMapWard, activeReferenceDate],
  );

  const sortedHistory = useMemo(() => getSortedCorrectionHistory(initialHistory), [initialHistory]);

  const staleCount = useMemo(
    () => records.filter((r) => evaluateFreshness(r.lastVerifiedDate, r.staleAfterDays, activeReferenceDate).isStale).length,
    [records, activeReferenceDate],
  );
  const missingAttachmentCount = useMemo(
    () => records.filter((r) => r.attachmentStatus === 'missing').length,
    [records],
  );

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      const target = TABS[nextIndex];
      setActiveTab(target.id);
      tabRefs.current[target.id]?.focus();
    }
  }

  function resetFilters() {
    setLocalBodyId('');
    setWardId('');
    setLampTech('');
    setStatusFilter('all');
    setSearch('');
    setIncludeSuperseded(true);
    setAnnouncement('Filters reset. Showing all available records.');
  }

  function handleDraftSubmit(event) {
    event.preventDefault();
    const targetId = draftRecordId || activeCorridorOptions[0]?.id || '';
    const result = validatePublicReportDraft(
      {
        recordId: targetId,
        issueType,
        observedDate,
        publicLandmark,
        previousRefLabel,
        description,
        referenceDate: activeReferenceDate,
      },
      records,
    );

    setFormErrors(result.errors);
    setFormWarnings(result.warnings);
    if (!result.valid) {
      setFormMessage('Draft not saved. Fix the highlighted issues.');
      setAnnouncement(`Report draft blocked: ${result.errors[0]}`);
      return;
    }

    const record = records.find((r) => r.id === targetId);
    const entry = {
      id: `draft-${Date.now()}`,
      createdAt: activeReferenceDate,
      recordId: targetId,
      streetLabel: record?.disambiguatedStreetLabel || targetId,
      jurisdiction: record?.jurisdiction || '',
      issueType,
      observedDate,
      publicLandmark: result.sanitized.publicLandmark,
      previousRefLabel: result.sanitized.previousRefLabel,
      description: result.sanitized.description,
      routingStatus: routingResult.status,
      officialChannelUrl: routingResult.officialChannelUrl || null,
    };

    const next = [entry, ...savedDrafts];
    setSavedDrafts(next);
    saveDrafts('drafts', next);
    setPublicLandmark('');
    setPreviousRefLabel('');
    setDescription('');
    setFormMessage(
      'Local privacy-safe draft saved on this device. No complaint was sent to any municipal authority.',
    );
    setAnnouncement('Local draft saved. No complaint was submitted.');
  }

  function handleClearDrafts() {
    setSavedDrafts([]);
    clearDrafts('drafts');
    setFormMessage('All local drafts cleared from this device.');
    setAnnouncement('Local drafts cleared.');
  }

  return (
    <main className="section slsea-explorer">
      <div className="container">
        <Link to="/learn" className="slsea-back-link">
          ← All learning tools
        </Link>

        <header className="slsea-header">
          <p className="slsea-kicker">Municipal Transparency &amp; Public Accountability</p>
          <h1>Streetlight Energy Audit and Repair Contract Disclosure Explorer</h1>
          <p className="slsea-lead">
            Inspect ward-level streetlight energy audits, separate estimated savings from measured
            consumption, check repair contract periods and service standards, spot overlapping
            contractors or missing attachments, and prepare privacy-safe public outage drafts.
          </p>
        </header>

        <section className="slsea-banner slsea-banner--demo" aria-label="Provenance and non-official notice">
          <strong>Provenance &amp; Scope Notice</strong>
          <p>
            Official portal links point to verified municipal pages (Greater Chennai Corporation and
            Brihanmumbai Municipal Corporation). Project-level energy figures, audit summaries, and
            contractor labels in this starter view are explicitly marked{' '}
            <em>illustrative demonstration records</em> — not official municipal filings. This tool
            does not submit government complaints or verify legal outcomes.
          </p>
        </section>

        <p role="status" aria-live="polite" className="slsea-meta-note">
          {announcement || `Reference date: ${activeReferenceDate}. Showing ${records.length} indexed records.`}
        </p>

        {/* Source retrieval states */}
        {sourceState === 'loading' && (
          <section className="slsea-banner slsea-banner--info" aria-label="Loading disclosures">
            <strong>Loading streetlight disclosures…</strong>
            <p>Retrieving audit summaries, repair contracts, and source verification metadata.</p>
          </section>
        )}

        {sourceState === 'error' && (
          <section className="slsea-banner slsea-banner--error" role="alert">
            <strong>Unable to retrieve disclosure source</strong>
            <p>{sourceError || 'The disclosure feed failed to load.'}</p>
            <p>
              Recovery guidance: check your connection and retry, or consult the official municipal
              portals listed in Tab 5 (Sources &amp; History) directly.
            </p>
            <button type="button" className="slsea-btn" onClick={runLoader}>
              Retry loading disclosures
            </button>
          </section>
        )}

        {sourceState === 'unavailable' && (
          <section className="slsea-banner slsea-banner--error" role="alert">
            <strong>Source temporarily unavailable</strong>
            <p>
              The municipal disclosure feed could not be reached. Do not assume previous figures are
              current. Check directly with the local body lighting department.
            </p>
            <button type="button" className="slsea-btn" onClick={runLoader}>
              Check source again
            </button>
          </section>
        )}

        {sourceState === 'stale' && (
          <section className="slsea-banner slsea-banner--stale" aria-label="Stale data notice">
            <strong>Stale disclosure feed</strong>
            <p>
              Returned records have exceeded their review window. Confirm active contracts and audit
              attachments directly with the municipal authority before relying on these details.
            </p>
          </section>
        )}

        {sourceState === 'empty' && (
          <section className="slsea-banner slsea-banner--info" aria-label="Empty disclosure dataset">
            <strong>No disclosure records available</strong>
            <p>
              This feed returned zero streetlight audit records. Confirm whether your local body
              publishes disclosures separately, or reload later.
            </p>
            <button type="button" className="slsea-btn" onClick={runLoader}>
              Reload disclosures
            </button>
          </section>
        )}

        <div role="tablist" aria-label="Explorer sections" className="slsea-tablist">
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              id={`slsea-tab-${tab.id}`}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`slsea-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="slsea-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: Audits & Contracts */}
        <section
          id="slsea-panel-index"
          role="tabpanel"
          aria-labelledby="slsea-tab-index"
          hidden={activeTab !== 'index'}
        >
          <h2>Streetlight Audits &amp; Repair Contracts</h2>

          {records.length > 0 && (
            <div className="slsea-badges" aria-label="Dataset health indicators">
              <span className="slsea-badge slsea-badge--warn">
                Stale / unverified: {staleCount}
              </span>
              <span className="slsea-badge slsea-badge--warn">
                Missing attachments: {missingAttachmentCount}
              </span>
              <span className="slsea-badge slsea-badge--error">
                Overlapping contractor pairs: {overlaps.length}
              </span>
              <span className="slsea-badge slsea-badge--info">
                Duplicate street names: {duplicateStreets.size}
              </span>
            </div>
          )}

          {duplicateStreets.size > 0 && (
            <div className="slsea-banner slsea-banner--info">
              <strong>Duplicate street names detected</strong>
              <p>
                Street names like{' '}
                {[...duplicateStreets.values()]
                  .map((list) => `"${list[0].streetName}" (${list.length} corridors)`)
                  .join(', ')}{' '}
                appear in multiple wards or local bodies. Always check local body, ward ID, and
                segment code before selecting or reporting.
              </p>
            </div>
          )}

          {overlaps.length > 0 && (
            <div className="slsea-banner slsea-banner--error">
              <strong>Overlapping contractor jurisdictions flagged</strong>
              <p>
                {overlaps.map((ov) => (
                  <span key={ov.key}>
                    {ov.streetName} ({ov.wardId}, {ov.streetSegmentId}) has overlapping contracts{' '}
                    {ov.contracts.map((c) => c.contractId).join(' & ')} from {ov.overlapStart} to{' '}
                    {ov.overlapEnd}. Confirm pole ownership with the municipal ward office.{' '}
                  </span>
                ))}
              </p>
            </div>
          )}

          <div className="slsea-filters" aria-label="Filter streetlight disclosures">
            <label>
              Local body
              <select
                value={localBodyId}
                onChange={(e) => {
                  setLocalBodyId(e.target.value);
                  setWardId('');
                }}
              >
                <option value="">All local bodies</option>
                {LOCAL_BODIES.map((lb) => (
                  <option key={lb.id} value={lb.id}>
                    {lb.shortName}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Ward
              <select value={wardId} onChange={(e) => setWardId(e.target.value)}>
                <option value="">All wards</option>
                {availableWards.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Lamp technology
              <select value={lampTech} onChange={(e) => setLampTech(e.target.value)}>
                <option value="">All technologies</option>
                {LAMP_TECHNOLOGIES.map((tech) => (
                  <option key={tech} value={tech}>
                    {tech}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Review / flag filter
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">All records</option>
                <option value="stale">Stale / unverified only</option>
                <option value="missing_attachment">Missing attachment only</option>
                <option value="overlapping">Overlapping contractor only</option>
                <option value="amended">Amended / superseded only</option>
              </select>
            </label>

            <label>
              Search street, ward, contract, or ID
              <input
                type="search"
                value={search}
                maxLength={100}
                placeholder="e.g., Station Road, W-101, LED"
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          </div>

          <div className="slsea-toolbar">
            <label className="slsea-checkbox-label">
              <input
                type="checkbox"
                checked={includeSuperseded}
                onChange={(e) => setIncludeSuperseded(e.target.checked)}
              />
              Show superseded &amp; retracted revisions
            </label>
            <button type="button" className="slsea-btn slsea-btn--secondary" onClick={resetFilters}>
              Reset filters
            </button>
          </div>

          <p className="slsea-summary-line" role="status" aria-live="polite">
            {filteredRecords.length} {filteredRecords.length === 1 ? 'disclosure' : 'disclosures'} shown
          </p>

          {filteredRecords.length === 0 ? (
            <div className="slsea-banner slsea-banner--info">
              <strong>No matching records</strong>
              <p>
                {records.length === 0
                  ? 'No records are loaded right now.'
                  : 'Try clearing a filter, enabling superseded revisions, or searching with fewer words.'}
              </p>
              {records.length > 0 && (
                <button type="button" className="slsea-btn slsea-btn--secondary" onClick={resetFilters}>
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <div className="slsea-card-list">
              {filteredRecords.map((record) => {
                const freshness = evaluateFreshness(
                  record.lastVerifiedDate,
                  record.staleAfterDays,
                  activeReferenceDate,
                );
                const contractState = evaluateContractPeriod(record.contract, activeReferenceDate);
                const energy = buildEnergySeparationSummary(record);
                const aggStatus = resolveAggregateComplaintStatus(record, activeReferenceDate);
                const hasOverlap = overlapRecordIds.has(record.id);

                const cardClasses = [
                  'slsea-card',
                  ['superseded', 'retracted'].includes(record.recordStatus) ? 'slsea-card--superseded' : '',
                  freshness.isStale ? 'slsea-card--stale' : '',
                  hasOverlap ? 'slsea-card--overlap' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <article key={record.id} className={cardClasses} data-record-id={record.id}>
                    <div className="slsea-badges">
                      <span className="slsea-badge slsea-badge--info">
                        {DATA_ORIGIN_LABELS[record.dataOrigin]}
                      </span>
                      <span className="slsea-badge">
                        Revision {record.revision} · {record.recordStatus}
                      </span>
                      <span
                        className={`slsea-badge ${freshness.isStale ? 'slsea-badge--warn' : 'slsea-badge--ok'}`}
                      >
                        {freshness.label}
                      </span>
                      {record.attachmentStatus === 'missing' && (
                        <span className="slsea-badge slsea-badge--warn">Missing attachment</span>
                      )}
                      {hasOverlap && (
                        <span className="slsea-badge slsea-badge--error">
                          Overlapping contractor
                        </span>
                      )}
                    </div>

                    <h3>{record.title}</h3>
                    <p className="slsea-meta-note">
                      <strong>Corridor:</strong> {record.disambiguatedStreetLabel}
                    </p>

                    {record.recordStatus === 'superseded' && record.supersededById && (
                      <p className="slsea-banner slsea-banner--stale">
                        <strong>Superseded revision.</strong> Replaced by active record{' '}
                        <code>{record.supersededById}</code>. Retained here for audit history only.
                      </p>
                    )}

                    <dl className="slsea-meta-grid">
                      <div>
                        <dt>
                          <strong>Jurisdiction</strong>
                        </dt>
                        <dd>{record.jurisdiction}</dd>
                      </div>
                      <div>
                        <dt>
                          <strong>Lamp technology &amp; coverage</strong>
                        </dt>
                        <dd>
                          {record.lampTechnology} ·{' '}
                          {typeof record.coverage?.percentage === 'number'
                            ? `${record.coverage.percentage}% (${record.coverage.auditedUnits}/${record.coverage.totalUnits} ${record.coverage.unit})`
                            : 'Coverage not disclosed'}
                        </dd>
                      </div>
                      <div>
                        <dt>
                          <strong>Publication date</strong>
                        </dt>
                        <dd>{record.publicationDate || 'Unavailable'}</dd>
                      </div>
                      <div>
                        <dt>
                          <strong>Effective date</strong>
                        </dt>
                        <dd>{record.effectiveDate || 'Unavailable'}</dd>
                      </div>
                      <div>
                        <dt>
                          <strong>Last-verified date</strong>
                        </dt>
                        <dd>{record.lastVerifiedDate || 'Unavailable'}</dd>
                      </div>
                      <div>
                        <dt>
                          <strong>Official source</strong>
                        </dt>
                        <dd>
                          {record.officialSourceValid ? (
                            <a href={record.officialSourceUrl} target="_blank" rel="noopener noreferrer">
                              {record.officialSourceLabel} (external)
                            </a>
                          ) : (
                            <span>Unavailable — {record.officialSourceReason}</span>
                          )}
                        </dd>
                      </div>
                    </dl>

                    {/* Strict Estimated vs Measured Separation */}
                    <div className="slsea-energy-split" aria-label="Estimated savings versus measured consumption">
                      <div className="slsea-energy-box slsea-energy-box--estimated">
                        <p className="slsea-meta-note">
                          <strong>{energy.estimatedSavings.classification}</strong>
                        </p>
                        <p className="slsea-energy-value">{energy.estimatedSavings.label}</p>
                        <p className="slsea-meta-note">Basis: {energy.estimatedSavings.basis}</p>
                      </div>
                      <div className="slsea-energy-box slsea-energy-box--measured">
                        <p className="slsea-meta-note">
                          <strong>{energy.measuredConsumption.classification}</strong>
                        </p>
                        <p className="slsea-energy-value">{energy.measuredConsumption.label}</p>
                        <p className="slsea-meta-note">
                          Metering: {energy.measuredConsumption.meteringBasis}
                        </p>
                      </div>
                    </div>

                    {energy.unitWarning && (
                      <p className="slsea-banner slsea-banner--stale">{energy.unitWarning}</p>
                    )}

                    {/* Contract Period & SLA */}
                    <div className="slsea-meta-note">
                      <strong>Repair Contract:</strong> {record.contract?.contractId || 'Not disclosed'} ·{' '}
                      {record.contract?.phaseLabel || 'Phase not specified'} ·{' '}
                      {record.contract?.contractorLabel || 'Contractor not disclosed'} ·{' '}
                      <strong>{contractState.label}</strong>
                    </div>
                    <p className="slsea-meta-note">
                      <strong>Published service standard:</strong>{' '}
                      {record.contract?.slaRepairHours
                        ? `${record.contract.slaRepairHours} hours`
                        : 'Not verified'}{' '}
                      — {record.contract?.slaSourceNote || 'Confirm directly with the authority.'}
                    </p>
                    <p className="slsea-meta-note">
                      <strong>Attachment status:</strong>{' '}
                      {record.attachmentStatus === 'linked' && record.attachmentUrl ? (
                        <a href={record.attachmentUrl} target="_blank" rel="noopener noreferrer">
                          View linked source document (external)
                        </a>
                      ) : (
                        <span>Missing — {record.attachmentNote}</span>
                      )}
                    </p>

                    {/* Gated Aggregate Complaint Status */}
                    <div className="slsea-meta-note">
                      <strong>Aggregate complaint status:</strong>{' '}
                      {aggStatus.available ? (
                        <span>
                          Received {aggStatus.totalReceived} · Resolved {aggStatus.totalResolved} ·
                          Pending {aggStatus.totalPending} ({aggStatus.reportingPeriod}) ·{' '}
                          <a
                            href={aggStatus.officialSourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Official complaint summary
                          </a>{' '}
                          (verified {aggStatus.lastVerifiedDate})
                        </span>
                      ) : (
                        <span>Not shown — {aggStatus.reason}</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* TAB 2: Comparison View */}
        <section
          id="slsea-panel-compare"
          role="tabpanel"
          aria-labelledby="slsea-tab-compare"
          hidden={activeTab !== 'compare'}
        >
          <h2>Compare Audit Periods &amp; Contract Phases</h2>
          <p>
            Select two audit periods to review changes in lamp technology, coverage, estimated
            savings, and measured consumption. Incompatible units are flagged and never subtracted.
          </p>

          {comparablePeriods.length < 2 ? (
            <div className="slsea-banner slsea-banner--info">
              <strong>Comparison unavailable</strong>
              <p>At least two published audit periods are needed for side-by-side comparison.</p>
            </div>
          ) : (
            <>
              <div className="slsea-filters">
                <label>
                  Period A (baseline / earlier)
                  <select
                    value={effectiveLeftKey}
                    onChange={(e) => setLeftPeriodKey(e.target.value)}
                  >
                    {comparablePeriods.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label} — {p.streetLabel}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Period B (comparison / later)
                  <select
                    value={effectiveRightKey}
                    onChange={(e) => setRightPeriodKey(e.target.value)}
                  >
                    {comparablePeriods.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label} — {p.streetLabel}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {comparisonResult.valid && (
                <>
                  {comparisonResult.warnings.length > 0 && (
                    <div className="slsea-banner slsea-banner--stale">
                      <strong>Comparison cautions</strong>
                      <ul>
                        {comparisonResult.warnings.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="slsea-compare-grid">
                    {[comparisonResult.left, comparisonResult.right].map((entry, idx) => (
                      <article key={`${entry.key}-${idx}`} className="slsea-card">
                        <h3>
                          {idx === 0 ? 'Period A' : 'Period B'}: {entry.label}
                        </h3>
                        <p className="slsea-meta-note">{entry.streetLabel}</p>
                        <p className="slsea-meta-note">
                          <strong>Window:</strong> {entry.startDate} to {entry.endDate}
                        </p>
                        <p className="slsea-meta-note">
                          <strong>Contract phase:</strong> {entry.contractPhase}
                        </p>
                        <p className="slsea-meta-note">
                          <strong>Lamp technology:</strong> {entry.lampTechnology}
                        </p>
                        <p className="slsea-meta-note">
                          <strong>Coverage:</strong>{' '}
                          {typeof entry.coveragePercentage === 'number'
                            ? `${entry.coveragePercentage}%`
                            : 'Not disclosed'}
                        </p>
                        <p className="slsea-meta-note">
                          <strong>Estimated savings:</strong>{' '}
                          {typeof entry.estimatedSavings?.value === 'number'
                            ? `${entry.estimatedSavings.value.toLocaleString('en-IN')} ${entry.estimatedSavings.unit}`
                            : 'Not published'}
                        </p>
                        <p className="slsea-meta-note">
                          <strong>Measured consumption:</strong>{' '}
                          {typeof entry.measuredConsumption?.value === 'number'
                            ? `${entry.measuredConsumption.value.toLocaleString('en-IN')} ${entry.measuredConsumption.unit}`
                            : 'Not published'}
                        </p>
                        <p className="slsea-meta-note">
                          <strong>Attachment:</strong> {entry.attachmentStatus}
                        </p>
                      </article>
                    ))}
                  </div>

                  <div className="slsea-banner slsea-banner--info">
                    <strong>Calculated Deltas (same-unit only)</strong>
                    <p>
                      Coverage change:{' '}
                      {comparisonResult.coverageDelta !== null
                        ? `${comparisonResult.coverageDelta > 0 ? '+' : ''}${comparisonResult.coverageDelta} percentage points`
                        : 'Unavailable'}{' '}
                      · Measured consumption delta:{' '}
                      {comparisonResult.measuredDelta !== null
                        ? `${comparisonResult.measuredDelta > 0 ? '+' : ''}${comparisonResult.measuredDelta.toLocaleString('en-IN')} ${comparisonResult.measuredUnit}`
                        : 'Suppressed / unavailable'}{' '}
                      · Estimated savings delta:{' '}
                      {comparisonResult.estimatedDelta !== null
                        ? `${comparisonResult.estimatedDelta > 0 ? '+' : ''}${comparisonResult.estimatedDelta.toLocaleString('en-IN')} ${comparisonResult.estimatedUnit}`
                        : 'Suppressed / unavailable'}
                    </p>
                  </div>
                </>
              )}
            </>
          )}
        </section>

        {/* TAB 3: Public Report Form */}
        <section
          id="slsea-panel-report"
          role="tabpanel"
          aria-labelledby="slsea-tab-report"
          hidden={activeTab !== 'report'}
        >
          <h2>Prepare a Dark Stretch or Repeat Failure Draft</h2>
          <p>
            Drafts stay strictly on this device and are <strong>not submitted</strong> to any
            municipality. Do not include personal names, phone numbers, emails, house/flat numbers,
            precise GPS coordinates, or unsafe infrastructure access details (locks, panel keys, or
            credentials).
          </p>

          <form onSubmit={handleDraftSubmit} className="slsea-form" noValidate>
            <label>
              Street corridor (disambiguated by local body, ward &amp; segment)
              <select
                value={draftRecordId || activeCorridorOptions[0]?.id || ''}
                onChange={(e) => setDraftRecordId(e.target.value)}
              >
                {activeCorridorOptions.length === 0 ? (
                  <option value="">No active corridors available</option>
                ) : (
                  activeCorridorOptions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.disambiguatedStreetLabel}
                    </option>
                  ))
                )}
              </select>
            </label>

            {/* Routing status preview */}
            <div
              className={`slsea-banner ${
                routingResult.status === 'verified' ? 'slsea-banner--info' : 'slsea-banner--stale'
              }`}
            >
              <strong>
                Ward &amp; Department Routing:{' '}
                {routingResult.status === 'verified'
                  ? 'Verified mapping'
                  : routingResult.status === 'ambiguous_overlap'
                    ? 'Ambiguous (overlapping contractors)'
                    : 'Unverified / manual confirmation required'}
              </strong>
              <p>{routingResult.message}</p>
              {routingResult.departmentName && (
                <p>Department: {routingResult.departmentName}</p>
              )}
              {routingResult.officialChannelUrl && (
                <p>
                  <a
                    href={routingResult.officialChannelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Official municipal channel (external)
                  </a>
                  {routingResult.helpline ? ` · Helpline: ${routingResult.helpline}` : ''}
                </p>
              )}
            </div>

            <label>
              Issue type
              <select value={issueType} onChange={(e) => setIssueType(e.target.value)}>
                <option value="dark_stretch">Dark stretch (multiple lights off)</option>
                <option value="repeat_failure">Repeat failure after prior repair</option>
                <option value="flickering_crossing">Flickering crossing / junction</option>
              </select>
            </label>

            <label>
              Observation date
              <input
                type="date"
                value={observedDate}
                max={activeReferenceDate}
                onChange={(e) => setObservedDate(e.target.value)}
              />
            </label>

            <label>
              Public landmark (no house/flat numbers)
              <input
                type="text"
                maxLength={120}
                placeholder="e.g., North pedestrian crossing near bus bay"
                value={publicLandmark}
                onChange={(e) => setPublicLandmark(e.target.value)}
              />
            </label>

            {issueType === 'repeat_failure' && (
              <label>
                Prior observation note (non-personal)
                <input
                  type="text"
                  maxLength={120}
                  placeholder="e.g., Returned dark 5 days after prior repair check"
                  value={previousRefLabel}
                  onChange={(e) => setPreviousRefLabel(e.target.value)}
                />
              </label>
            )}

            <label>
              Public lighting issue description
              <textarea
                rows={4}
                maxLength={500}
                placeholder="Describe which public stretch is dark and any pedestrian visibility impact."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>

            {formErrors.length > 0 && (
              <div className="slsea-banner slsea-banner--error" role="alert">
                <strong>Please fix before saving:</strong>
                <ul>
                  {formErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {formWarnings.length > 0 && (
              <div className="slsea-banner slsea-banner--stale">
                <ul>
                  {formWarnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <button type="submit" className="slsea-btn" disabled={activeCorridorOptions.length === 0}>
                Save privacy-safe draft locally
              </button>
            </div>

            {formMessage && (
              <p role="status" aria-live="polite">
                {formMessage}
              </p>
            )}
          </form>

          <h3>Saved Local Drafts ({savedDrafts.length})</h3>
          {savedDrafts.length === 0 ? (
            <p>No local drafts saved on this device.</p>
          ) : (
            <>
              <div className="slsea-card-list">
                {savedDrafts.map((d) => (
                  <article key={d.id} className="slsea-card">
                    <p className="slsea-meta-note">
                      <strong>{d.streetLabel}</strong> · {d.issueType} · Observed {d.observedDate}
                    </p>
                    <p>{d.publicLandmark}</p>
                    <p>{d.description}</p>
                    {d.previousRefLabel && (
                      <p className="slsea-meta-note">Prior note: {d.previousRefLabel}</p>
                    )}
                    <p className="slsea-meta-note">Routing status: {d.routingStatus}</p>
                  </article>
                ))}
              </div>
              <button
                type="button"
                className="slsea-btn slsea-btn--secondary"
                onClick={handleClearDrafts}
              >
                Clear saved drafts
              </button>
            </>
          )}
        </section>

        {/* TAB 4: Accessible Map Alternative & Printable Ward Summary */}
        <section
          id="slsea-panel-map-print"
          role="tabpanel"
          aria-labelledby="slsea-tab-map-print"
          hidden={activeTab !== 'map-print'}
        >
          <h2>Accessible Corridor Map Alternative &amp; Printable Ward Summary</h2>
          <p>
            This structured corridor grid and table provide a full keyboard- and screen-reader
            alternative to a geographic map. Coordinates and household locations are intentionally
            excluded.
          </p>

          <div className="slsea-toolbar">
            <label>
              Filter ward summary
              <select
                value={selectedMapWard}
                onChange={(e) => setSelectedMapWard(e.target.value)}
              >
                <option value="">All wards</option>
                {[...new Set(records.map((r) => r.wardId))].map((w) => (
                  <option key={w} value={w}>
                    Ward {w}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <button
                type="button"
                className="slsea-btn"
                onClick={() => window.print()}
              >
                Print ward summary
              </button>
              <button
                type="button"
                className="slsea-btn slsea-btn--secondary"
                onClick={() =>
                  downloadTextFile(
                    `streetlight-ward-summary-${selectedMapWard || 'all'}.txt`,
                    printableSummaryText,
                  )
                }
              >
                Download text summary
              </button>
            </div>
          </div>

          <h3>Schematic Ward Corridor Grid (Text Alternative)</h3>
          <div className="slsea-ward-grid" aria-label="Accessible ward corridor grid">
            {wardSummaryRows.map((row) => (
              <div key={row.id} className="slsea-grid-cell">
                <strong>{row.streetLabel}</strong>
                <p className="slsea-meta-note">Lamp: {row.lampTechnology} · {row.coverageLabel}</p>
                <p className="slsea-meta-note">
                  {row.isStale ? 'Stale' : 'Current'} ·{' '}
                  {row.attachmentMissing ? 'Missing attachment' : 'Source linked'}
                  {row.hasOverlap ? ' · Overlapping contract' : ''}
                </p>
              </div>
            ))}
          </div>

          <h3>Ward Disclosure Summary Table</h3>
          <div className="slsea-table-wrap">
            <table className="slsea-table">
              <caption>
                Streetlight energy audit and repair contract summary ({selectedMapWard || 'All wards'})
              </caption>
              <thead>
                <tr>
                  <th scope="col">Disambiguated Corridor</th>
                  <th scope="col">Lamp Tech &amp; Coverage</th>
                  <th scope="col">Estimated Savings</th>
                  <th scope="col">Measured Consumption</th>
                  <th scope="col">Contract Status</th>
                  <th scope="col">Flags</th>
                </tr>
              </thead>
              <tbody>
                {wardSummaryRows.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No disclosures match the selected ward.</td>
                  </tr>
                ) : (
                  wardSummaryRows.map((row) => (
                    <tr key={row.id}>
                      <td>{row.streetLabel}</td>
                      <td>
                        {row.lampTechnology}
                        <br />
                        {row.coverageLabel}
                      </td>
                      <td>{row.estimatedSavingsLabel}</td>
                      <td>{row.measuredConsumptionLabel}</td>
                      <td>{row.contractStatus}</td>
                      <td>
                        {[
                          row.recordStatus === 'superseded' ? 'Superseded' : '',
                          row.isStale ? 'Stale' : '',
                          row.attachmentMissing ? 'Missing attachment' : '',
                          row.hasOverlap ? 'Contractor overlap' : '',
                        ]
                          .filter(Boolean)
                          .join(', ') || 'None'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <h3>Plain-Text Printable Summary</h3>
          <pre className="slsea-print-pre">{printableSummaryText}</pre>
        </section>

        {/* TAB 5: Sources & Correction History */}
        <section
          id="slsea-panel-history"
          role="tabpanel"
          aria-labelledby="slsea-tab-history"
          hidden={activeTab !== 'history'}
        >
          <h2>Official Sources &amp; Correction History</h2>
          <p>
            Every verified official portal reference lists its jurisdiction, host, publication date,
            effective date, last-verified date, and review cycle.
          </p>

          <h3>Verified Official Portal References</h3>
          <div className="slsea-card-list">
            {OFFICIAL_REFERENCES.map((ref) => {
              const freshness = evaluateFreshness(
                ref.lastVerifiedDate,
                ref.staleAfterDays,
                activeReferenceDate,
              );
              return (
                <article key={ref.id} className="slsea-card">
                  <div className="slsea-badges">
                    <span className="slsea-badge slsea-badge--ok">
                      {DATA_ORIGIN_LABELS.official_source_reference}
                    </span>
                    <span
                      className={`slsea-badge ${freshness.isStale ? 'slsea-badge--warn' : 'slsea-badge--info'}`}
                    >
                      {freshness.label}
                    </span>
                  </div>
                  <h3>{ref.title}</h3>
                  <p className="slsea-meta-note">{ref.scope}</p>
                  <p className="slsea-meta-note">
                    Published: {ref.publicationDate || 'Unavailable'} · Effective:{' '}
                    {ref.effectiveDate || 'Unavailable'} · Last verified: {ref.lastVerifiedDate} ·
                    Review cycle: {ref.staleAfterDays} days
                  </p>
                  <a href={ref.url} target="_blank" rel="noopener noreferrer">
                    Open official source (external)
                  </a>
                </article>
              );
            })}
          </div>

          <h3>Editorial &amp; Correction History</h3>
          {sortedHistory.length === 0 ? (
            <p>No correction history entries recorded yet.</p>
          ) : (
            <ul className="slsea-history-list">
              {sortedHistory.map((item) => (
                <li key={item.eventId} className="slsea-history-item">
                  <strong>
                    {item.date} · {item.action.toUpperCase()}
                  </strong>{' '}
                  — <code>{item.recordId}</code>
                  <p className="slsea-meta-note">{item.summary}</p>
                  <p className="slsea-meta-note">
                    Reviewer: {item.actorRole} · Verified:{' '}
                    {item.verified ? 'Yes (portal link checked)' : 'No (draft entry)'}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <div className="slsea-banner slsea-banner--info">
            <strong>Maintenance &amp; Editorial Review</strong>
            <p>
              Do not submit personal grievances or confidential documents as source corrections.
              Maintainers review official source links every 30 days (service standards) and 45–60
              days (portals and audit disclosures) using documented procedures in{' '}
              <code>docs/streetlight-energy-audit-explorer.md</code>.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
