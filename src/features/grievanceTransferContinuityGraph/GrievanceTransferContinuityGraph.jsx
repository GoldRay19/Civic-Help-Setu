import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { INITIAL_DATASET } from './dataset.js';
import { DATA_STATE_META, PROVENANCE_META } from './models.js';
import { assessSourceHealth, validateDatasetIntegrity } from './ingestion.js';
import {
  ALLOWED_EDITORIAL_TRANSITIONS,
  RETENTION_POLICY,
  SECURITY_CONTROLS,
  createCommunityNote,
  createEditorialFlag,
  exportContinuityCsv,
  exportContinuityJson,
  exportLowBandwidthBriefText,
  transitionEditorialReview,
} from './governance.js';
import {
  analyzeCaseContinuity,
  computeGraphSummary,
  createUserMaintainedHandoff,
  filterCaseGraphs,
} from './graphEngine.js';
import {
  STORAGE_KEY,
  clearLocalState,
  createEmptyLocalState,
  loadLocalState,
  saveLocalState,
} from './storage.js';
import './graph.css';

const TABS = [
  { id: 'graph', label: 'Continuity Graph & Search' },
  { id: 'handoff', label: 'Log User-Confirmed Handoff' },
  { id: 'health', label: 'Versions & Source Health' },
  { id: 'editorial', label: 'Editorial Queue & Community' },
  { id: 'privacy', label: 'Privacy, Exports & Scope' },
];

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function ProvenanceBadge({ type }) {
  const meta = PROVENANCE_META[type] || PROVENANCE_META.official;
  return (
    <span className={`gtcg-badge gtcg-badge--${meta.id}`} title={meta.description}>
      {meta.shortLabel}
    </span>
  );
}

function DataStateBadge({ state }) {
  const meta = DATA_STATE_META[state] || DATA_STATE_META.unverified;
  return (
    <span className={`gtcg-badge gtcg-badge--${meta.id}`} title={meta.description}>
      {meta.label}
    </span>
  );
}

function CaseStateBanner({ analyzedCase }) {
  if (!analyzedCase) return null;
  if (analyzedCase.effectiveDataState === 'conflicting') {
    return (
      <div className="gtcg-banner gtcg-banner--conflict" role="alert">
        <strong>Data Conflict Active:</strong> Two cited official circulars disagree on department
        custody for <span className="gtcg-mono">{analyzedCase.caseReferenceAlias}</span>. Confirm
        written jurisdiction ownership with the nodal authority before treating this handoff as
        final.
      </div>
    );
  }
  if (analyzedCase.effectiveDataState === 'unavailable') {
    return (
      <div className="gtcg-banner gtcg-banner--unavailable" role="alert">
        <strong>Source Unavailable:</strong> The cited department circular could not be fetched at
        last verification ({analyzedCase.lastVerifiedDate}). Prior baseline extract is shown with
        explicit unavailable state.
      </div>
    );
  }
  if (analyzedCase.effectiveDataState === 'stale') {
    return (
      <div className="gtcg-banner gtcg-banner--warn" role="alert">
        <strong>Stale Record (&gt;90 days):</strong> Last verified on{' '}
        <strong>{analyzedCase.lastVerifiedDate}</strong>. Re-verify the active department charter
        before escalating.
      </div>
    );
  }
  return null;
}

export default function GrievanceTransferContinuityGraph() {
  const [activeTab, setActiveTab] = useState('graph');
  const [localState, setLocalState] = useState(() => loadLocalState());
  const [statusMessage, setStatusMessage] = useState('');

  // Search & filter state
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [dataStateFilter, setDataStateFilter] = useState('all');
  const [provenanceFilter, setProvenanceFilter] = useState('all');
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [onlyBoundaryCrossings, setOnlyBoundaryCrossings] = useState(false);
  const [selectedCaseId, setSelectedCaseId] = useState(INITIAL_DATASET.caseGraphs[0].id);

  // User-confirmed handoff form state
  const [fromDeptId, setFromDeptId] = useState(INITIAL_DATASET.departments[2].id);
  const [toDeptId, setToDeptId] = useState(INITIAL_DATASET.departments[1].id);
  const [transferredAt, setTransferredAt] = useState('2026-12-26T15:30:00+05:30');
  const [ackRefAlias, setAckRefAlias] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [requestedEvidence, setRequestedEvidence] = useState(['ev-site-photo']);
  const [userConfirmed, setUserConfirmed] = useState(false);
  const [handoffError, setHandoffError] = useState('');

  // Community & editorial flag forms
  const [commCategory, setCommCategory] = useState('counter_practice');
  const [commNote, setCommNote] = useState('');
  const [commError, setCommError] = useState('');

  const [flagTargetId, setFlagTargetId] = useState(INITIAL_DATASET.caseGraphs[0].id);
  const [flagCategory, setFlagCategory] = useState('conflicting_records');
  const [flagUrl, setFlagUrl] = useState('');
  const [flagRationale, setFlagRationale] = useState('');
  const [flagError, setFlagError] = useState('');

  const persistLocal = (updater, message) => {
    setLocalState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveLocalState(next);
      return next;
    });
    if (message) setStatusMessage(message);
  };

  // Merge user-maintained handoffs locally without mutating INITIAL_DATASET
  const effectiveDataset = useMemo(() => {
    const mergedCases = INITIAL_DATASET.caseGraphs.map((c) => {
      const extras = localState.userHandoffsByCase[c.id];
      if (!Array.isArray(extras) || extras.length === 0) return c;
      return {
        ...c,
        handoffEdges: [...c.handoffEdges, ...extras],
      };
    });
    return {
      ...INITIAL_DATASET,
      caseGraphs: mergedCases,
    };
  }, [localState.userHandoffsByCase]);

  const summary = useMemo(() => computeGraphSummary(effectiveDataset), [effectiveDataset]);
  const integrityReport = useMemo(() => validateDatasetIntegrity(effectiveDataset), [effectiveDataset]);
  const sourceHealth = useMemo(() => assessSourceHealth(effectiveDataset), [effectiveDataset]);

  const filteredCases = useMemo(
    () =>
      filterCaseGraphs(effectiveDataset, {
        query,
        stateCode: stateFilter,
        departmentId: deptFilter,
        dataState: dataStateFilter,
        provenance: provenanceFilter,
        onlyDuplicateEvidence: onlyDuplicates,
        onlyBoundaryCrossings,
      }),
    [
      effectiveDataset,
      query,
      stateFilter,
      deptFilter,
      dataStateFilter,
      provenanceFilter,
      onlyDuplicates,
      onlyBoundaryCrossings,
    ]
  );

  const selectedCase = useMemo(() => {
    const base =
      effectiveDataset.caseGraphs.find((c) => c.id === selectedCaseId) ||
      effectiveDataset.caseGraphs[0];
    return analyzeCaseContinuity(base, effectiveDataset);
  }, [effectiveDataset, selectedCaseId]);

  const allCommunityNotes = useMemo(
    () => [...INITIAL_DATASET.communityNotes, ...localState.communitySubmissions],
    [localState.communitySubmissions]
  );

  const mergedReviews = useMemo(() => {
    const baseReviews = INITIAL_DATASET.editorialReviews.map(
      (rev) => localState.reviewOverrides[rev.id] || rev
    );
    const localFlags = (localState.localEditorialFlags || []).map(
      (rev) => localState.reviewOverrides[rev.id] || rev
    );
    return [...localFlags, ...baseReviews];
  }, [localState.reviewOverrides, localState.localEditorialFlags]);

  const statesList = useMemo(
    () =>
      Array.from(
        new Map(INITIAL_DATASET.jurisdictions.map((j) => [j.stateCode, j.state])).entries()
      ),
    []
  );

  const toggleLowBandwidth = () => {
    persistLocal(
      (prev) => ({
        ...prev,
        lowBandwidthMode: !prev.lowBandwidthMode,
      }),
      !localState.lowBandwidthMode
        ? 'Low-bandwidth text-only view enabled.'
        : 'Standard continuity graph view enabled.'
    );
  };

  const handleToggleEvidenceOption = (evId) => {
    setRequestedEvidence((prev) =>
      prev.includes(evId) ? prev.filter((id) => id !== evId) : [...prev, evId]
    );
  };

  const handleHandoffSubmit = (event) => {
    event.preventDefault();
    setHandoffError('');
    const targetCase = effectiveDataset.caseGraphs.find((c) => c.id === selectedCase.id);
    const nowIso = new Date().toISOString();
    const safeConfirmedAt =
      Date.parse(nowIso) >= Date.parse(transferredAt) ? nowIso : transferredAt;
    const result = createUserMaintainedHandoff(
      targetCase,
      {
        fromDepartmentId: fromDeptId,
        toDepartmentId: toDeptId,
        transferredAt,
        confirmedByUser: userConfirmed,
        confirmedAt: safeConfirmedAt,
        transferReason,
        acknowledgedRefAlias: ackRefAlias,
        requestedEvidenceIds: requestedEvidence,
      },
      effectiveDataset
    );

    if (!result.ok) {
      setHandoffError(result.error);
      return;
    }

    persistLocal(
      (prev) => ({
        ...prev,
        userHandoffsByCase: {
          ...prev.userHandoffsByCase,
          [selectedCase.id]: [...(prev.userHandoffsByCase[selectedCase.id] || []), result.newEdge],
        },
      }),
      result.duplicateEvidenceFound.length > 0
        ? `User-confirmed handoff saved locally; ${result.duplicateEvidenceFound.length} duplicate evidence request(s) highlighted.`
        : 'User-confirmed handoff saved locally.'
    );
    setTransferReason('');
    setAckRefAlias('');
    setUserConfirmed(false);
    setActiveTab('graph');
  };

  const handleCommunitySubmit = (event) => {
    event.preventDefault();
    setCommError('');
    const result = createCommunityNote({
      caseId: selectedCase.id,
      category: commCategory,
      note: commNote,
    });
    if (!result.ok) {
      setCommError(result.error);
      return;
    }
    persistLocal(
      (prev) => ({
        ...prev,
        communitySubmissions: [result.observation, ...prev.communitySubmissions],
      }),
      result.observation.redactionApplied
        ? 'Community note saved locally with personal data redacted and held for review.'
        : 'Community note saved locally (isolated from official baselines).'
    );
    setCommNote('');
  };

  const handleEditorialFlagSubmit = (event) => {
    event.preventDefault();
    setFlagError('');
    const result = createEditorialFlag({
      targetId: flagTargetId,
      targetType: flagTargetId.startsWith('doc-') ? 'documents' : 'caseGraphs',
      issueCategory: flagCategory,
      officialSourceUrl: flagUrl,
      rationale: flagRationale,
    });
    if (!result.ok) {
      setFlagError(result.error);
      return;
    }
    persistLocal(
      (prev) => ({
        ...prev,
        localEditorialFlags: [result.review, ...(prev.localEditorialFlags || [])],
      }),
      'Editorial conflict/stale flag queued locally.'
    );
    setFlagUrl('');
    setFlagRationale('');
  };

  const handleReviewTransition = (review, nextStatus) => {
    const result = transitionEditorialReview(review, nextStatus, {
      actor: 'local_reviewer',
      note: `Status transitioned to ${nextStatus} via review queue.`,
    });
    if (!result.ok) {
      setStatusMessage(result.error);
      return;
    }
    persistLocal(
      (prev) => ({
        ...prev,
        reviewOverrides: {
          ...prev.reviewOverrides,
          [review.id]: result.review,
        },
      }),
      `Editorial review ${review.id} moved to ${nextStatus}.`
    );
  };

  const handleToggleCarryover = (alertId) => {
    persistLocal(
      (prev) => ({
        ...prev,
        carryoverChecklist: {
          ...prev.carryoverChecklist,
          [alertId]: !prev.carryoverChecklist[alertId],
        },
      }),
      'Duplicate evidence carryover note updated locally.'
    );
  };

  const handleExportCsv = () => {
    triggerDownload(
      'grievance-transfer-continuity-summary.csv',
      exportContinuityCsv(filteredCases),
      'text/csv;charset=utf-8'
    );
    setStatusMessage('Exported formula-safe continuity CSV.');
  };

  const handleExportJson = () => {
    triggerDownload(
      'grievance-transfer-continuity-export.json',
      exportContinuityJson({
        datasetMeta: INITIAL_DATASET.meta,
        officialRecords: INITIAL_DATASET.documents,
        derivedAnalysis: filteredCases.map((c) => ({
          id: c.id,
          caseReferenceAlias: c.caseReferenceAlias,
          effectiveDataState: c.effectiveDataState,
          currentOwnerLabel: c.currentOwnerLabel,
          hasPingPongLoop: c.hasPingPongLoop,
          duplicateEvidenceAlerts: c.duplicateEvidenceAlerts,
        })),
        userMaintainedHandoffs: localState.userHandoffsByCase,
        communitySubmissions: allCommunityNotes,
        editorialReviews: mergedReviews,
      }),
      'application/json;charset=utf-8'
    );
    setStatusMessage('Exported provenance-separated JSON.');
  };

  const handleExportBrief = () => {
    triggerDownload(
      `grievance-continuity-brief-${selectedCase.id}.txt`,
      exportLowBandwidthBriefText(selectedCase),
      'text/plain;charset=utf-8'
    );
    setStatusMessage('Exported low-bandwidth plain-text continuity brief.');
  };

  const handleClearLocal = () => {
    clearLocalState();
    setLocalState(createEmptyLocalState());
    setStatusMessage('Cleared all local handoffs, community notes, review actions, and preferences.');
  };

  const isLowBw = localState.lowBandwidthMode;

  return (
    <main
      className={`gtcg-root ${isLowBw ? 'gtcg-root--low-bw' : ''}`}
      aria-labelledby="gtcg-title"
    >
      <div className="gtcg-topbar">
        <Link to="/learn" className="gtcg-back">
          ← Back to civic learning tools
        </Link>
        <button
          id="gtcg-low-bandwidth-toggle"
          type="button"
          className="gtcg-bw-toggle"
          aria-pressed={isLowBw}
          onClick={toggleLowBandwidth}
        >
          {isLowBw ? 'Low-bandwidth text view: ON' : 'Low-bandwidth text view: OFF'}
        </button>
      </div>

      <header className="gtcg-header">
        <p className="gtcg-kicker">NSOC26 · Inter-Department Grievance Continuity</p>
        <h1 id="gtcg-title">
          Inter-Department Public Grievance Transfer &amp; Ownership Continuity Graph
        </h1>
        <p className="gtcg-lead">
          Maintain your own masked grievance reference handoffs across departments — tracing{' '}
          <strong>transfer chronology</strong>, <strong>active office ownership</strong>,{' '}
          <strong>duplicate evidence requests</strong>, <strong>response dependencies</strong>, and{' '}
          <strong>escalation guidance</strong> with inspectable source provenance.
        </p>
      </header>

      <div className="gtcg-banner gtcg-banner--warn" role="note" aria-label="Scope and non-access notice">
        <strong>User-Maintained Reference Only — No Government Case System Access:</strong> This tool
        does <strong>not</strong> connect to government portals (CPGRAMS, Jan Sunwai, IPGRS, PGMS, or
        state grievance systems), make automatic submissions, issue legal determinations, or claim
        official endorsement. Every handoff requires explicit user confirmation and keeps personal
        identifiers redacted by default.
      </div>

      <section className="gtcg-kpi-grid" aria-label="Continuity graph summary counts">
        <div className="gtcg-kpi">
          <span className="gtcg-kpi-label">Case tracks</span>
          <span className="gtcg-kpi-value">{summary.totalCases}</span>
        </div>
        <div className="gtcg-kpi">
          <span className="gtcg-kpi-label">Confirmed handoffs</span>
          <span className="gtcg-kpi-value">{summary.totalHandoffs}</span>
        </div>
        <div className="gtcg-kpi">
          <span className="gtcg-kpi-label">Duplicate evidence alerts</span>
          <span className="gtcg-kpi-value">{summary.duplicateEvidenceCases}</span>
        </div>
        <div className="gtcg-kpi">
          <span className="gtcg-kpi-label">Data conflicts</span>
          <span className="gtcg-kpi-value">{summary.conflictingCases}</span>
        </div>
        <div className="gtcg-kpi">
          <span className="gtcg-kpi-label">Stale (&gt;90d)</span>
          <span className="gtcg-kpi-value">{summary.staleCases}</span>
        </div>
        <div className="gtcg-kpi">
          <span className="gtcg-kpi-label">Unavailable sources</span>
          <span className="gtcg-kpi-value">{summary.unavailableSourceCases}</span>
        </div>
      </section>

      <div role="tablist" aria-label="Continuity graph sections" className="gtcg-tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            className="gtcg-tab"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="gtcg-sr-live">
        {statusMessage}
      </div>

      {/* TAB 1: CONTINUITY GRAPH & SEARCH */}
      {activeTab === 'graph' && (
        <section id="panel-graph" role="tabpanel" aria-labelledby="tab-graph">
          <h2>Search &amp; Filter Grievance Continuity Tracks</h2>

          <div className="gtcg-filters">
            <div className="gtcg-field">
              <label htmlFor="gtcg-search">Search alias, department, ward, or reason</label>
              <input
                id="gtcg-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Pune, BBMP, GRV-REF-DL, drainage"
              />
            </div>
            <div className="gtcg-field">
              <label htmlFor="gtcg-state">Jurisdiction state</label>
              <select
                id="gtcg-state"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
              >
                <option value="all">All states</option>
                {statesList.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name} ({code})
                  </option>
                ))}
              </select>
            </div>
            <div className="gtcg-field">
              <label htmlFor="gtcg-dept">Involved department</label>
              <select
                id="gtcg-dept"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
              >
                <option value="all">All departments</option>
                {INITIAL_DATASET.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.shortCode} — {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="gtcg-field">
              <label htmlFor="gtcg-data-state">Data / source state</label>
              <select
                id="gtcg-data-state"
                value={dataStateFilter}
                onChange={(e) => setDataStateFilter(e.target.value)}
              >
                <option value="all">All states</option>
                <option value="current">Current</option>
                <option value="conflicting">Data Conflict</option>
                <option value="stale">Stale (&gt;90d)</option>
                <option value="unavailable">Source Unavailable</option>
              </select>
            </div>
            <div className="gtcg-field">
              <label htmlFor="gtcg-provenance">Provenance layer</label>
              <select
                id="gtcg-provenance"
                value={provenanceFilter}
                onChange={(e) => setProvenanceFilter(e.target.value)}
              >
                <option value="all">All layers</option>
                <option value="official">Official Baseline</option>
                <option value="derived">Derived Graph</option>
              </select>
            </div>
            <div className="gtcg-field">
              <label className="gtcg-check-inline" htmlFor="gtcg-only-dup">
                <input
                  id="gtcg-only-dup"
                  type="checkbox"
                  checked={onlyDuplicates}
                  onChange={(e) => setOnlyDuplicates(e.target.checked)}
                />
                Only duplicate evidence alerts
              </label>
              <label className="gtcg-check-inline" htmlFor="gtcg-only-cross" style={{ marginTop: '0.45rem' }}>
                <input
                  id="gtcg-only-cross"
                  type="checkbox"
                  checked={onlyBoundaryCrossings}
                  onChange={(e) => setOnlyBoundaryCrossings(e.target.checked)}
                />
                Only cross-jurisdiction transfers
              </label>
            </div>
          </div>

          <p className="gtcg-meta">
            Showing {filteredCases.length} of {effectiveDataset.caseGraphs.length} grievance
            continuity track(s). Reference date: {INITIAL_DATASET.meta.referenceDate}.
          </p>

          <div className="gtcg-card-grid">
            {filteredCases.map((item) => {
              const isSelected = item.id === selectedCase.id;
              return (
                <article
                  key={item.id}
                  className={`gtcg-card ${isSelected ? 'gtcg-card--selected' : ''}`}
                  aria-label={`${item.caseReferenceAlias} — ${item.title}`}
                >
                  <div className="gtcg-badges">
                    <ProvenanceBadge type={item.provenance} />
                    <DataStateBadge state={item.effectiveDataState} />
                    {item.duplicateEvidenceAlerts.length > 0 && (
                      <span className="gtcg-badge gtcg-badge--stale">
                        Duplicate Evidence ({item.duplicateEvidenceAlerts.length})
                      </span>
                    )}
                    {item.hasPingPongLoop && (
                      <span className="gtcg-badge gtcg-badge--conflicting">Ping-Pong Loop</span>
                    )}
                  </div>
                  <h3>{item.title}</h3>
                  <p className="gtcg-meta">
                    Alias: <span className="gtcg-mono">{item.caseReferenceAlias}</span> ·{' '}
                    {item.jurisdiction?.state} / {item.jurisdiction?.district}
                  </p>
                  <p>
                    <strong>Derived Current Owner:</strong> {item.currentOwnerLabel}
                  </p>
                  <p className="gtcg-meta">
                    Hops: {item.handoffs.length} · Blocking dependencies:{' '}
                    {item.blockingDependenciesCount} · Last verified:{' '}
                    <strong>{item.lastVerifiedDate}</strong>
                  </p>
                  <div className="gtcg-actions">
                    <button
                      type="button"
                      className={`gtcg-btn ${isSelected ? 'gtcg-btn--primary' : ''}`}
                      onClick={() => {
                        setSelectedCaseId(item.id);
                        setFlagTargetId(item.id);
                        setStatusMessage(`Inspecting continuity graph for ${item.caseReferenceAlias}.`);
                      }}
                    >
                      {isSelected ? 'Inspecting Graph' : 'Inspect Continuity Graph'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <section
            className="gtcg-graph-box"
            aria-labelledby="gtcg-inspector-heading"
          >
            <div className="gtcg-badges">
              <ProvenanceBadge type="derived" />
              <DataStateBadge state={selectedCase.effectiveDataState} />
              <span className="gtcg-badge gtcg-mono">{selectedCase.caseReferenceAlias}</span>
            </div>
            <h2 id="gtcg-inspector-heading">
              Ownership Continuity Graph: {selectedCase.title}
            </h2>

            <CaseStateBanner analyzedCase={selectedCase} />

            {selectedCase.duplicateEvidenceAlerts.length > 0 && (
              <div className="gtcg-banner gtcg-banner--warn" role="status">
                <strong>Duplicate Evidence Request Highlighted:</strong>{' '}
                {selectedCase.duplicateEvidenceAlerts.length} item(s) already supplied at an
                earlier hop were requested again after transfer.
                <ul className="gtcg-checklist">
                  {selectedCase.duplicateEvidenceAlerts.map((alert) => (
                    <li key={alert.id}>
                      <input
                        id={`chk-${alert.id}`}
                        type="checkbox"
                        checked={Boolean(localState.carryoverChecklist[alert.id])}
                        onChange={() => handleToggleCarryover(alert.id)}
                      />
                      <label htmlFor={`chk-${alert.id}`}>
                        <strong>{alert.evidenceLabel}</strong> — {alert.carryoverAdvice}
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {isLowBw ? (
              <div aria-label="Low-bandwidth ownership continuity sequence">
                <h3>Text-Only Ownership Path (Low-Bandwidth View)</h3>
                <ol>
                  {selectedCase.handoffs.map((h) => (
                    <li key={h.id}>
                      <strong>
                        Hop #{h.sequence}: {h.fromDepartmentShort} → {h.toDepartmentShort}
                      </strong>{' '}
                      ({h.transferredAt}) | Confirmed: {h.confirmedByUser ? 'Yes' : 'No'} | Boundary:{' '}
                      {h.boundary.status} | Verified: {h.lastVerifiedDate}
                    </li>
                  ))}
                </ol>
              </div>
            ) : (
              <div>
                <h3>Inter-Department Ownership Graph</h3>
                <p className="gtcg-meta">
                  Derived continuity path across {selectedCase.graphNodes.length} office node(s)
                  and {selectedCase.handoffs.length} confirmed handoff(s). Switch to Low-Bandwidth
                  Text View anytime for a compact list.
                </p>
                <svg
                  viewBox={`0 0 760 ${Math.max(120, selectedCase.handoffs.length * 64 + 44)}`}
                  role="img"
                  aria-label={`Ownership continuity graph for ${selectedCase.caseReferenceAlias}`}
                  style={{ width: '100%', height: 'auto' }}
                >
                  {selectedCase.handoffs.map((hop, idx) => {
                    const y = 32 + idx * 60;
                    const stroke =
                      selectedCase.effectiveDataState === 'conflicting'
                        ? '#dc2626'
                        : selectedCase.effectiveDataState === 'unavailable'
                          ? '#ea580c'
                          : selectedCase.effectiveDataState === 'stale'
                            ? '#d97706'
                            : '#0ea5e9';
                    return (
                      <g key={hop.id}>
                        <rect
                          x="12"
                          y={y - 16}
                          width="230"
                          height="34"
                          rx="6"
                          fill="rgba(56,189,248,0.12)"
                          stroke={stroke}
                        />
                        <text x="22" y={y + 5} fill="currentColor" fontSize="11">
                          {hop.fromDepartmentShort} ({hop.transferredAt.slice(0, 10)})
                        </text>
                        <line
                          x1="242"
                          y1={y}
                          x2="375"
                          y2={y}
                          stroke={stroke}
                          strokeWidth="2"
                        />
                        <text x="252" y={y - 6} fill="currentColor" fontSize="10">
                          Hop #{hop.sequence} · {hop.boundary.status}
                        </text>
                        <rect
                          x="375"
                          y={y - 16}
                          width="245"
                          height="34"
                          rx="6"
                          fill="rgba(13,148,136,0.16)"
                          stroke={stroke}
                        />
                        <text x="385" y={y + 5} fill="currentColor" fontSize="11">
                          {hop.toDepartmentShort} · {hop.acknowledgedRefAlias}
                        </text>
                        <text x="632" y={y + 5} fill="currentColor" fontSize="10.5">
                          {hop.requestedEvidence.some((e) => e.isDuplicateRequest)
                            ? 'Repeat evidence!'
                            : 'User confirmed'}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}

            <h3>Transfer Chronology (Timestamped &amp; User-Confirmed)</h3>
            <ol className="gtcg-timeline">
              {selectedCase.handoffs.map((hop) => (
                <li key={hop.id}>
                  <div className="gtcg-badges">
                    <span className="gtcg-badge">Hop #{hop.sequence}</span>
                    <span className="gtcg-badge gtcg-badge--current">
                      {hop.confirmedByUser
                        ? `User-confirmed ${hop.confirmedAt.slice(0, 10)}`
                        : 'Unconfirmed'}
                    </span>
                    <span className="gtcg-badge">{hop.boundary.status.replace(/_/g, ' ')}</span>
                  </div>
                  <p>
                    <strong>
                      {hop.fromDepartmentName} → {hop.toDepartmentName}
                    </strong>
                    <br />
                    <span className="gtcg-meta">
                      Transferred: <span className="gtcg-mono">{hop.transferredAt}</span> · Ref:{' '}
                      <span className="gtcg-mono">{hop.acknowledgedRefAlias}</span>
                    </span>
                  </p>
                  <p>{hop.transferReason}</p>
                  <p className="gtcg-meta">
                    <strong>Jurisdiction boundary:</strong> {hop.boundary.guidance}
                  </p>
                  <p className="gtcg-meta">
                    <strong>Evidence requested:</strong>{' '}
                    {hop.requestedEvidence.length === 0
                      ? 'None logged'
                      : hop.requestedEvidence.map((ev) => (
                          <span key={ev.id} style={{ marginInlineEnd: '0.5rem' }}>
                            {ev.label}
                            {ev.isDuplicateRequest ? ' [DUPLICATE REQUEST]' : ''}
                          </span>
                        ))}
                  </p>
                </li>
              ))}
            </ol>

            <div className="gtcg-two-col">
              <div className="gtcg-card">
                <h3>Response Dependencies</h3>
                <ul>
                  {selectedCase.dependencies.map((dep) => (
                    <li key={dep.id} style={{ marginBottom: '0.55rem' }}>
                      <strong>{dep.title}</strong> ({dep.status.replace(/_/g, ' ')})
                      <br />
                      <span className="gtcg-meta">
                        Owner: {dep.ownerDepartmentName} · Due: {dep.dueDate} · Verified:{' '}
                        {dep.lastVerifiedDate}
                      </span>
                      <br />
                      {dep.note}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="gtcg-card">
                <h3>Escalation Guidance</h3>
                <ol>
                  {selectedCase.escalationGuidance.map((esc) => (
                    <li key={`${esc.step}-${esc.targetOffice}`} style={{ marginBottom: '0.55rem' }}>
                      <strong>{esc.targetOffice}</strong> ({esc.triggerCondition})
                      <br />
                      {esc.action}
                      <br />
                      <span className="gtcg-meta">
                        Source: {esc.sourceReferenceCode} · Verified: {esc.lastVerifiedDate}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <h3 style={{ marginTop: '1.1rem' }}>
              Material Claims — Source &amp; Last-Verified Inspector
            </h3>
            <div className="gtcg-table-wrap">
              <table className="gtcg-table">
                <thead>
                  <tr>
                    <th scope="col">Claim &amp; Provenance</th>
                    <th scope="col">Cited Source</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">State</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedCase.materialClaims.map((claim) => (
                    <tr key={claim.claimId}>
                      <td>
                        <ProvenanceBadge type={claim.provenance} /> <strong>{claim.claimType}</strong>
                        <br />
                        {claim.claimText}
                      </td>
                      <td>
                        <span className="gtcg-mono">{claim.sourceReferenceCode}</span>
                        <br />
                        {claim.sourceStatus === 'unavailable' ? (
                          <span className="gtcg-meta">
                            Unavailable at check ({claim.unavailableReason})
                          </span>
                        ) : claim.sourceUrl ? (
                          <a href={claim.sourceUrl} target="_blank" rel="noopener noreferrer">
                            Inspect official portal ↗
                          </a>
                        ) : (
                          'User-maintained log'
                        )}
                      </td>
                      <td>
                        <strong>{claim.lastVerifiedDate}</strong>
                        <br />
                        <span className="gtcg-meta">v{claim.version}</span>
                      </td>
                      <td>
                        <DataStateBadge state={claim.dataState} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </section>
      )}

      {/* TAB 2: LOG USER-CONFIRMED HANDOFF */}
      {activeTab === 'handoff' && (
        <section id="panel-handoff" role="tabpanel" aria-labelledby="tab-handoff">
          <h2>Log a Timestamped &amp; User-Confirmed Handoff</h2>
          <p className="gtcg-meta">
            Appends a local handoff edge to{' '}
            <strong className="gtcg-mono">{selectedCase.caseReferenceAlias}</strong>. Stored strictly
            on your device; nothing is submitted to government portals, and personal identifiers are
            scrubbed automatically.
          </p>

          <form onSubmit={handleHandoffSubmit} className="gtcg-card">
            <div className="gtcg-filters" style={{ border: 'none', padding: 0, background: 'transparent' }}>
              <div className="gtcg-field">
                <label htmlFor="hf-case">Target case alias</label>
                <select
                  id="hf-case"
                  value={selectedCase.id}
                  onChange={(e) => setSelectedCaseId(e.target.value)}
                >
                  {effectiveDataset.caseGraphs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.caseReferenceAlias} — {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="gtcg-field">
                <label htmlFor="hf-from">From department</label>
                <select
                  id="hf-from"
                  value={fromDeptId}
                  onChange={(e) => setFromDeptId(e.target.value)}
                >
                  {INITIAL_DATASET.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.shortCode} — {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="gtcg-field">
                <label htmlFor="hf-to">To receiving department</label>
                <select
                  id="hf-to"
                  value={toDeptId}
                  onChange={(e) => setToDeptId(e.target.value)}
                >
                  {INITIAL_DATASET.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.shortCode} — {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="gtcg-field">
                <label htmlFor="hf-timestamp">Handoff ISO timestamp (with timezone)</label>
                <input
                  id="hf-timestamp"
                  value={transferredAt}
                  onChange={(e) => setTransferredAt(e.target.value)}
                  placeholder="2026-12-26T15:30:00+05:30"
                />
              </div>
              <div className="gtcg-field">
                <label htmlFor="hf-ack-ref">Masked acknowledgement alias (no phone/email)</label>
                <input
                  id="hf-ack-ref"
                  value={ackRefAlias}
                  onChange={(e) => setAckRefAlias(e.target.value)}
                  placeholder="e.g. PMC-ROADS-2026-99"
                />
              </div>
            </div>

            <div className="gtcg-field" style={{ marginBottom: '0.75rem' }}>
              <label htmlFor="hf-reason">Transfer reason &amp; office note (PII scrubbed)</label>
              <textarea
                id="hf-reason"
                value={transferReason}
                onChange={(e) => setTransferReason(e.target.value)}
                placeholder="Describe department transfer reason without personal names, Aadhaar, or phone numbers."
              />
            </div>

            <fieldset style={{ border: '1px solid rgba(148,163,184,0.3)', borderRadius: '0.5rem', padding: '0.65rem 0.85rem', marginBottom: '0.75rem' }}>
              <legend style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                Evidence items requested by receiving office (flags duplicates automatically)
              </legend>
              {INITIAL_DATASET.evidenceCatalog.map((ev) => (
                <label key={ev.id} className="gtcg-check-inline" style={{ marginBottom: '0.3rem' }}>
                  <input
                    type="checkbox"
                    checked={requestedEvidence.includes(ev.id)}
                    onChange={() => handleToggleEvidenceOption(ev.id)}
                  />
                  {ev.label}
                </label>
              ))}
            </fieldset>

            <label className="gtcg-check-inline" htmlFor="hf-confirm" style={{ marginBottom: '0.75rem' }}>
              <input
                id="hf-confirm"
                type="checkbox"
                checked={userConfirmed}
                onChange={(e) => setUserConfirmed(e.target.checked)}
              />
              <span>
                <strong>User confirmation required:</strong> I confirm this handoff timestamp,
                office ownership, and evidence log (no live government portal connection).
              </span>
            </label>

            {handoffError && (
              <p className="gtcg-banner gtcg-banner--conflict" role="alert">
                {handoffError}
              </p>
            )}

            <button type="submit" className="gtcg-btn gtcg-btn--primary">
              Save user-confirmed handoff locally
            </button>
          </form>
        </section>
      )}

      {/* TAB 3: VERSIONS & SOURCE HEALTH */}
      {activeTab === 'health' && (
        <section id="panel-health" role="tabpanel" aria-labelledby="tab-health">
          <h2>Versioned Official Sources, Immutable Change History &amp; Source Health</h2>
          <p className="gtcg-meta">
            Ingestion validation:{' '}
            <strong>{integrityReport.valid ? 'PASS' : 'ERRORS FOUND'}</strong> · Healthy:{' '}
            {sourceHealth.healthyCount} · Degraded/Stale: {sourceHealth.degradedCount} · Attention
            required (Conflict/Unavailable): {sourceHealth.attentionRequiredCount}
          </p>

          <div className="gtcg-table-wrap">
            <table className="gtcg-table">
              <thead>
                <tr>
                  <th scope="col">Reference &amp; Title</th>
                  <th scope="col">Effective Window</th>
                  <th scope="col">Version &amp; Digest</th>
                  <th scope="col">Health &amp; Last Verified</th>
                </tr>
              </thead>
              <tbody>
                {sourceHealth.documents.map((doc) => (
                  <tr key={doc.documentId}>
                    <td>
                      <span className="gtcg-mono">{doc.referenceCode}</span>
                      <br />
                      <strong>{doc.title}</strong>
                      <br />
                      {doc.sourceStatus === 'unavailable' ? (
                        <span className="gtcg-meta">{doc.unavailableReason}</span>
                      ) : (
                        <a href={doc.sourceUrl} target="_blank" rel="noopener noreferrer">
                          {doc.sourceUrl} ↗
                        </a>
                      )}
                    </td>
                    <td>
                      From: {doc.effectiveFrom}
                      <br />
                      To: {doc.effectiveTo || 'Active'}
                    </td>
                    <td>
                      v{doc.version} ({doc.versionCount} snapshot(s))
                      <br />
                      <span className="gtcg-mono">
                        {doc.checksumPrefix ? `sha256:${doc.checksumPrefix}…` : 'Digest unavailable'}
                      </span>
                    </td>
                    <td>
                      <DataStateBadge state={doc.state} />
                      <br />
                      Verified: <strong>{doc.lastVerifiedDate}</strong>
                      <br />
                      <span className="gtcg-meta">Age: {doc.ageDays}d</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>Immutable Document Version History</h3>
          <div className="gtcg-card-grid">
            {INITIAL_DATASET.documents.map((doc) => (
              <article key={doc.id} className="gtcg-card">
                <div className="gtcg-badges">
                  <ProvenanceBadge type="official" />
                  <DataStateBadge
                    state={sourceHealth.documents.find((d) => d.documentId === doc.id)?.state || 'current'}
                  />
                </div>
                <h4>{doc.referenceCode}</h4>
                <ul>
                  {(doc.versionHistory || []).map((vh) => (
                    <li key={`${doc.id}-${vh.version}`}>
                      <strong>v{vh.version}</strong> ({vh.superseded ? 'Superseded' : 'Current'}) ·
                      Effective {vh.effectiveFrom}
                      {vh.effectiveTo ? ` to ${vh.effectiveTo}` : ''} · Verified{' '}
                      {vh.lastVerifiedDate}
                      <br />
                      <span className="gtcg-meta">{vh.changeNote}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* TAB 4: EDITORIAL REVIEW QUEUE & COMMUNITY NOTES */}
      {activeTab === 'editorial' && (
        <section id="panel-editorial" role="tabpanel" aria-labelledby="tab-editorial">
          <h2>Editorial Review Queue &amp; Isolated Community Notes</h2>
          <div className="gtcg-banner gtcg-banner--community" role="note">
            <strong>Strict Layer Separation:</strong> Community submissions carry{' '}
            <code>provenance: community</code> and <code>verifiedOfficial: false</code>. They never
            alter official department baselines. Conflicts, stale verification alerts, and
            unavailable sources flow through the editorial review queue with an append-only audit
            trail.
          </div>

          <h3>Editorial Review Queue (Conflicts, Stale Records &amp; Unavailable Sources)</h3>
          <div className="gtcg-card-grid">
            {mergedReviews.map((rev) => {
              const transitions = ALLOWED_EDITORIAL_TRANSITIONS[rev.status] || [];
              return (
                <article key={rev.id} className="gtcg-card">
                  <div className="gtcg-badges">
                    <span className="gtcg-badge gtcg-mono">{rev.id}</span>
                    <span className="gtcg-badge">{rev.issueCategory.replace(/_/g, ' ')}</span>
                    <span className="gtcg-badge gtcg-badge--stale">
                      {rev.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p>
                    <strong>Target:</strong> <span className="gtcg-mono">{rev.targetId}</span>
                  </p>
                  <p>{rev.reason}</p>
                  <p className="gtcg-meta">
                    Audit entries: {(rev.auditTrail || []).length} · Updated:{' '}
                    {rev.updatedAt?.slice(0, 10)}
                  </p>
                  <div className="gtcg-actions">
                    {transitions.slice(0, 3).map((nextStatus) => (
                      <button
                        key={nextStatus}
                        type="button"
                        className="gtcg-btn"
                        onClick={() => handleReviewTransition(rev, nextStatus)}
                      >
                        Move to {nextStatus.replace(/_/g, ' ')}
                      </button>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="gtcg-two-col" style={{ marginTop: '1.15rem' }}>
            <form onSubmit={handleEditorialFlagSubmit} className="gtcg-card">
              <h3>Flag Conflict, Stale Data, or Unavailable Source</h3>
              <div className="gtcg-field" style={{ marginBottom: '0.6rem' }}>
                <label htmlFor="fl-target">Target case or document</label>
                <select
                  id="fl-target"
                  value={flagTargetId}
                  onChange={(e) => setFlagTargetId(e.target.value)}
                >
                  {INITIAL_DATASET.caseGraphs.map((c) => (
                    <option key={c.id} value={c.id}>
                      Case: {c.caseReferenceAlias}
                    </option>
                  ))}
                  {INITIAL_DATASET.documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      Doc: {d.referenceCode}
                    </option>
                  ))}
                </select>
              </div>
              <div className="gtcg-field" style={{ marginBottom: '0.6rem' }}>
                <label htmlFor="fl-cat">Issue category</label>
                <select
                  id="fl-cat"
                  value={flagCategory}
                  onChange={(e) => setFlagCategory(e.target.value)}
                >
                  <option value="conflicting_records">Conflicting official records</option>
                  <option value="stale_data">Stale verification (&gt;90 days)</option>
                  <option value="unavailable_source">Unavailable source portal</option>
                </select>
              </div>
              <div className="gtcg-field" style={{ marginBottom: '0.6rem' }}>
                <label htmlFor="fl-url">Cited official HTTPS URL (optional)</label>
                <input
                  id="fl-url"
                  value={flagUrl}
                  onChange={(e) => setFlagUrl(e.target.value)}
                  placeholder="https://pgportal.gov.in/"
                />
              </div>
              <div className="gtcg-field" style={{ marginBottom: '0.6rem' }}>
                <label htmlFor="fl-rationale">Factual rationale (PII scrubbed)</label>
                <textarea
                  id="fl-rationale"
                  value={flagRationale}
                  onChange={(e) => setFlagRationale(e.target.value)}
                  placeholder="Describe the contradiction, outdated date, or unavailable URL."
                />
              </div>
              {flagError && (
                <p className="gtcg-banner gtcg-banner--conflict" role="alert">
                  {flagError}
                </p>
              )}
              <button type="submit" className="gtcg-btn gtcg-btn--primary">
                Queue editorial review flag
              </button>
            </form>

            <form onSubmit={handleCommunitySubmit} className="gtcg-card">
              <h3>Submit Isolated Community Observation</h3>
              <p className="gtcg-meta">
                Phone numbers, emails, Aadhaar, PAN, UPI, and bank IDs are redacted automatically.
              </p>
              <div className="gtcg-field" style={{ marginBottom: '0.6rem' }}>
                <label htmlFor="comm-cat">Observation category</label>
                <select
                  id="comm-cat"
                  value={commCategory}
                  onChange={(e) => setCommCategory(e.target.value)}
                >
                  <option value="counter_practice">Counter practice / token advice</option>
                  <option value="conflict_observation">Jurisdiction conflict observation</option>
                  <option value="desk_hours_note">Helpdesk / escalation note</option>
                </select>
              </div>
              <div className="gtcg-field" style={{ marginBottom: '0.6rem' }}>
                <label htmlFor="comm-note">Observation note</label>
                <textarea
                  id="comm-note"
                  value={commNote}
                  onChange={(e) => setCommNote(e.target.value)}
                  placeholder="Share practical handoff guidance without personal identifiers."
                />
              </div>
              {commError && (
                <p className="gtcg-banner gtcg-banner--conflict" role="alert">
                  {commError}
                </p>
              )}
              <button type="submit" className="gtcg-btn gtcg-btn--primary">
                Save isolated community note
              </button>
            </form>
          </div>

          <h3 style={{ marginTop: '1.1rem' }}>
            Community Submissions ({allCommunityNotes.length} — Never Merged Into Official Data)
          </h3>
          <div className="gtcg-card-grid">
            {allCommunityNotes.map((note) => (
              <article key={note.id} className="gtcg-card">
                <div className="gtcg-badges">
                  <ProvenanceBadge type="community" />
                  <DataStateBadge state="unverified" />
                  <span className="gtcg-badge">{note.editorialStatus.replace(/_/g, ' ')}</span>
                </div>
                <p>{note.note}</p>
                <p className="gtcg-meta">
                  Submitted: {note.submittedAt?.slice(0, 10)} · verifiedOfficial: false
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* TAB 5: PRIVACY, EXPORTS & SCOPE */}
      {activeTab === 'privacy' && (
        <section id="panel-privacy" role="tabpanel" aria-labelledby="tab-privacy">
          <h2>Privacy-by-Default Controls, Exports &amp; Retention</h2>

          <div className="gtcg-actions" style={{ marginBottom: '1rem' }}>
            <button type="button" className="gtcg-btn gtcg-btn--primary" onClick={handleExportCsv}>
              Export CSV (formula-safe)
            </button>
            <button type="button" className="gtcg-btn" onClick={handleExportJson}>
              Export JSON (layer-separated)
            </button>
            <button type="button" className="gtcg-btn" onClick={handleExportBrief}>
              Export low-bandwidth brief (.txt)
            </button>
            <button type="button" className="gtcg-btn gtcg-btn--danger" onClick={handleClearLocal}>
              Clear all local data
            </button>
          </div>

          <div className="gtcg-card" style={{ marginBottom: '1rem' }}>
            <h3>Security &amp; Out-of-Scope Safeguards</h3>
            <ul>
              {SECURITY_CONTROLS.map((ctrl) => (
                <li key={ctrl}>{ctrl}</li>
              ))}
            </ul>
            <p className="gtcg-meta">
              Browser storage key: <span className="gtcg-mono">{STORAGE_KEY}</span>
            </p>
          </div>

          <h3>Retention Schedule</h3>
          <div className="gtcg-table-wrap">
            <table className="gtcg-table">
              <thead>
                <tr>
                  <th scope="col">Data Category</th>
                  <th scope="col">Retention Period</th>
                  <th scope="col">Rationale &amp; Storage Location</th>
                </tr>
              </thead>
              <tbody>
                {RETENTION_POLICY.map((row) => (
                  <tr key={row.category}>
                    <td>
                      <strong>{row.category}</strong>
                    </td>
                    <td>{row.retentionPeriod}</td>
                    <td>
                      {row.rationale}
                      <br />
                      <span className="gtcg-meta">{row.storageLocation}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
