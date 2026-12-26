import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BUILDING_CATEGORIES,
  CATALOG_REFERENCE_DATE,
  CITIZEN_HAZARD_CHECKLIST,
  EMERGENCY_CALLOUT,
  FIRE_JURISDICTIONS,
  JURISDICTION_SOURCE_DISCLOSURE,
  MISSING_RECORD_LABEL,
  PORTAL_NON_DECLARATION_RULE,
  RECORD_STAGE_DEFINITIONS,
  SAMPLE_DATA_DISCLOSURE,
  SAMPLE_BUILDING_RECORDS,
} from './catalog';
import {
  RECORD_STATUS_LABELS,
  buildCitizenReportChecklist,
  filterBuildingRecords,
  getJurisdictionTerminology,
  resolveBuildingRecord,
  resolveJurisdiction,
  validatePublicCorrectionSubmission,
} from './explorerEngine';
import { loadWorkspaceState, saveWorkspaceState } from './storage';
import './explorer.css';

const TABS = [
  { key: 'explorer', label: 'Explorer & Records' },
  { key: 'guide', label: 'Clearance & Notice Guide' },
  { key: 'notices', label: 'Public Notices & Corrections' },
  { key: 'checklist', label: 'Citizen Safety Checklist' },
];

function createEmptyWorkspace() {
  return {
    checkedIds: [],
    observationNotes: '',
    localCorrections: [],
  };
}

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function FireNocTransparencyExplorer() {
  const [activeTab, setActiveTab] = useState('explorer');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecordId, setSelectedRecordId] = useState(SAMPLE_BUILDING_RECORDS[0].id);
  const [guideJurisdictionId, setGuideJurisdictionId] = useState('delhi_dfs');
  const [announcement, setAnnouncement] = useState('');

  // Per-building local-only workspace state (checklist + user-submitted verified notice logs)
  const [workspaces, setWorkspaces] = useState(() => {
    const initial = {};
    for (const rec of SAMPLE_BUILDING_RECORDS) {
      const loaded = loadWorkspaceState(rec.id);
      initial[rec.id] = loaded.state || createEmptyWorkspace();
    }
    return initial;
  });

  // Public notice / factual correction form state
  const [corrType, setCorrType] = useState('correction');
  const [corrTitle, setCorrTitle] = useState('');
  const [corrRef, setCorrRef] = useState('');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrFeedback, setCorrFeedback] = useState({ errors: [], success: '' });

  // Citizen checklist report preview
  const [reportResult, setReportResult] = useState(null);

  const tabRefs = useRef([]);

  const resolvedRecords = useMemo(
    () =>
      SAMPLE_BUILDING_RECORDS.map((raw) => {
        const localCorrections = workspaces[raw.id]?.localCorrections || [];
        const combinedRaw = {
          ...raw,
          notices: [...(raw.notices || []), ...localCorrections],
        };
        return resolveBuildingRecord(combinedRaw, CATALOG_REFERENCE_DATE);
      }),
    [workspaces],
  );

  const filteredRecords = useMemo(
    () =>
      filterBuildingRecords(resolvedRecords, {
        jurisdictionId: jurisdictionFilter,
        category: categoryFilter,
        status: statusFilter,
        query: searchQuery,
      }),
    [resolvedRecords, jurisdictionFilter, categoryFilter, statusFilter, searchQuery],
  );

  const currentRecord = useMemo(
    () =>
      filteredRecords.find((r) => r.id === selectedRecordId) ||
      filteredRecords[0] ||
      resolvedRecords[0],
    [filteredRecords, selectedRecordId, resolvedRecords],
  );

  const currentWorkspace = workspaces[currentRecord.id] || createEmptyWorkspace();

  useEffect(() => {
    saveWorkspaceState(currentRecord.id, currentWorkspace);
  }, [currentRecord.id, currentWorkspace]);

  const guideJurisdiction = useMemo(
    () => resolveJurisdiction(guideJurisdictionId),
    [guideJurisdictionId],
  );

  const handleTabKeyDown = (event, idx) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const nextIdx =
      event.key === 'ArrowRight'
        ? (idx + 1) % TABS.length
        : (idx - 1 + TABS.length) % TABS.length;
    setActiveTab(TABS[nextIdx].key);
    tabRefs.current[nextIdx]?.focus();
  };

  const toggleChecklistItem = (itemId) => {
    setWorkspaces((prev) => {
      const ws = prev[currentRecord.id] || createEmptyWorkspace();
      const exists = ws.checkedIds.includes(itemId);
      const checkedIds = exists
        ? ws.checkedIds.filter((id) => id !== itemId)
        : [...ws.checkedIds, itemId];
      return {
        ...prev,
        [currentRecord.id]: { ...ws, checkedIds },
      };
    });
    setReportResult(null);
  };

  const handleObservationChange = (value) => {
    setWorkspaces((prev) => {
      const ws = prev[currentRecord.id] || createEmptyWorkspace();
      return {
        ...prev,
        [currentRecord.id]: { ...ws, observationNotes: value },
      };
    });
    setReportResult(null);
  };

  const handleGenerateChecklistReport = () => {
    const result = buildCitizenReportChecklist({
      checkedIds: currentWorkspace.checkedIds,
      observationNotes: currentWorkspace.observationNotes,
      record: currentRecord,
    });
    setReportResult(result);
    setAnnouncement(
      result.blocked
        ? 'Citizen report blocked by privacy or allegation check.'
        : 'Citizen observation summary generated for competent authority.',
    );
  };

  const handleCorrectionSubmit = (event) => {
    event.preventDefault();
    const validation = validatePublicCorrectionSubmission({
      noticeType: corrType,
      title: corrTitle,
      referenceNumber: corrRef,
      sourceUrl: corrUrl,
      summary: corrSummary,
    });
    if (!validation.valid) {
      setCorrFeedback({ errors: validation.errors, success: '' });
      return;
    }

    setWorkspaces((prev) => {
      const ws = prev[currentRecord.id] || createEmptyWorkspace();
      return {
        ...prev,
        [currentRecord.id]: {
          ...ws,
          localCorrections: [...(ws.localCorrections || []), validation.entry],
        },
      };
    });

    setCorrTitle('');
    setCorrRef('');
    setCorrUrl('');
    setCorrSummary('');
    setCorrFeedback({
      errors: [],
      success:
        'Source-referenced notice/correction logged locally for this building without publishing unverified allegations.',
    });
    setAnnouncement('Notice correction entry logged.');
  };

  return (
    <div className="fne-page">
      <Link to="/learn" className="fne-breadcrumb">
        &larr; Back to Learn Tools
      </Link>

      <header className="fne-header">
        <span className="fne-kicker">NSOC26 · Public Safety Record Transparency</span>
        <h1>Public Building Fire NOC Renewal &amp; Inspection Record Explorer</h1>
        <p className="fne-subtitle">
          Compare provisional clearances, final NOCs, renewals, inspections, and compliance notices
          where records are lawfully public. Review authority references, jurisdiction terminology,
          and missing or conflicting public disclosures without exposing personal data or restricted
          floor plans.
        </p>
      </header>

      <section className="fne-emergency-banner" aria-label="Emergency safety instruction">
        <strong>{EMERGENCY_CALLOUT.title}</strong>
        <p>
          <strong>Emergency Numbers: {EMERGENCY_CALLOUT.numbers.join(' | ')}</strong> —{' '}
          {EMERGENCY_CALLOUT.instruction}
        </p>
      </section>

      <section className="fne-guardrail-banner" aria-label="Portal non-declaration disclosure">
        <strong>Important Legal &amp; Safety Disclosure:</strong> {PORTAL_NON_DECLARATION_RULE}
      </section>

      <section className="fne-fixture-banner" role="note" aria-label="Demonstration data disclosure">
        <strong>Demonstration fixtures only — not public building records.</strong>{' '}
        {SAMPLE_DATA_DISCLOSURE} Record statuses use a fixed example date of {CATALOG_REFERENCE_DATE}.
      </section>

      <div className="fne-sr-only" aria-live="polite">
        {announcement}
      </div>

      <div className="fne-tablist" role="tablist" aria-label="Fire NOC explorer sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.key}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`fne-tab-${tab.key}`}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.key}
            aria-controls={`fne-panel-${tab.key}`}
            tabIndex={activeTab === tab.key ? 0 : -1}
            className="fne-tab"
            onClick={() => setActiveTab(tab.key)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'explorer' && (
        <section
          id="fne-panel-explorer"
          role="tabpanel"
          aria-labelledby="fne-tab-explorer"
        >
          <div className="fne-filters">
            <div className="fne-field">
              <label htmlFor="fne-filter-jurisdiction">Jurisdiction / Fire Authority</label>
              <select
                id="fne-filter-jurisdiction"
                className="fne-select"
                value={jurisdictionFilter}
                onChange={(e) => setJurisdictionFilter(e.target.value)}
              >
                <option value="all">All Jurisdictions</option>
                {FIRE_JURISDICTIONS.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="fne-field">
              <label htmlFor="fne-filter-category">Building Category</label>
              <select
                id="fne-filter-category"
                className="fne-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                {BUILDING_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="fne-field">
              <label htmlFor="fne-filter-status">Public Record Status</label>
              <select
                id="fne-filter-status"
                className="fne-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Record States</option>
                {Object.entries(RECORD_STATUS_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="fne-field">
              <label htmlFor="fne-filter-query">Search Building or Reference</label>
              <input
                id="fne-filter-query"
                type="search"
                className="fne-input"
                placeholder="Building name, authority, or docket..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="fne-explorer-grid">
            <div className="fne-record-list" aria-label="Matching public building records">
              {filteredRecords.length === 0 ? (
                <div className="fne-card">
                  <p>No sample public building records match the selected filters.</p>
                </div>
              ) : (
                filteredRecords.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    className={`fne-record-item ${currentRecord.id === rec.id ? 'is-selected' : ''}`}
                    onClick={() => {
                      setSelectedRecordId(rec.id);
                      setReportResult(null);
                    }}
                  >
                    <span className={`fne-badge fne-badge--${rec.resolvedStatus}`}>
                      {rec.resolvedStatusLabel}
                    </span>
                    <h3>{rec.buildingName}</h3>
                    <div className="fne-record-meta">
                      {rec.jurisdiction.state} · {rec.authorityDisplay}
                    </div>
                    <div className="fne-record-meta">Ref: {rec.referenceDisplay}</div>
                  </button>
                ))
              )}
            </div>

            <article className="fne-card" aria-label="Selected building record details">
              <span className={`fne-badge fne-badge--${currentRecord.resolvedStatus}`}>
                {currentRecord.resolvedStatusLabel}
              </span>
              <h2 style={{ marginTop: '0.5rem' }}>{currentRecord.buildingName}</h2>
              <p className="fne-record-meta">{currentRecord.locality}</p>

              <div className="fne-alert-box">
                <strong>Portal Non-Declaration Status:</strong>{' '}
                <span>
                  {currentRecord.safetyStatus} — {currentRecord.nonDeclarationNotice}
                </span>
              </div>

              {currentRecord.conflictResult.hasConflict && (
                <div className="fne-alert-box fne-alert-box--conflict" role="status">
                  <strong>Conflicting Public Records Detected</strong>
                  <ul style={{ marginBottom: 0 }}>
                    {currentRecord.conflictResult.conflicts.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {currentRecord.hasMissingData && (
                <div className="fne-alert-box fne-alert-box--missing" role="status">
                  <strong>Missing or Unavailable Public Disclosures:</strong>{' '}
                  Fields not published by the linked authority are explicitly marked{' '}
                  <code>{MISSING_RECORD_LABEL}</code> ({currentRecord.missingFields.join(', ')}).
                </div>
              )}

              <div className="fne-kv-grid">
                <div className="fne-kv-box">
                  <span className="fne-kv-label">Competent Authority</span>
                  <span className="fne-kv-value">{currentRecord.authorityDisplay}</span>
                </div>
                <div className="fne-kv-box">
                  <span className="fne-kv-label">Building Category</span>
                  <span className="fne-kv-value">
                    {BUILDING_CATEGORIES.find((c) => c.id === currentRecord.buildingCategory)?.label ||
                      currentRecord.buildingCategory}
                  </span>
                </div>
                <div className="fne-kv-box">
                  <span className="fne-kv-label">Official Record Term ({currentRecord.jurisdiction.state})</span>
                  <span className="fne-kv-value">{currentRecord.terminology.officialTerm}</span>
                </div>
                <div className="fne-kv-box">
                  <span className="fne-kv-label">Document Date</span>
                  <span className="fne-kv-value">{currentRecord.documentDateDisplay}</span>
                </div>
                <div className="fne-kv-box">
                  <span className="fne-kv-label">Validity End Date</span>
                  <span className="fne-kv-value">{currentRecord.validityEndDisplay}</span>
                </div>
                <div className="fne-kv-box">
                  <span className="fne-kv-label">Last Inspection Date</span>
                  <span className="fne-kv-value">{currentRecord.lastInspectionDisplay}</span>
                </div>
                <div className="fne-kv-box">
                  <span className="fne-kv-label">Document / Docket Reference</span>
                  <span className="fne-kv-value">{currentRecord.referenceDisplay}</span>
                </div>
                <div className="fne-kv-box">
                <span className="fne-kv-label">
                  {currentRecord.terminology.verified
                    ? 'Statutory Renewal Cycle'
                    : 'Unverified Renewal-Cycle Example'}
                </span>
                  <span className="fne-kv-value">{currentRecord.terminology.renewalCycle}</span>
                </div>
              </div>

              {currentRecord.pendingApplicationNumber && (
                <p>
                  <strong>Pending Renewal Application Docket:</strong>{' '}
                  {currentRecord.pendingApplicationNumber}
                </p>
              )}

              <p>{currentRecord.disclosureNotes}</p>

              {currentRecord.mixedUse.isMixedUse && (
                <div className="fne-card" style={{ marginTop: '1rem' }}>
                  <h3>Mixed-Use Occupancy Breakdown</h3>
                  <p>{currentRecord.mixedUse.compositeSummary}</p>
                  {currentRecord.mixedUse.components.map((comp) => (
                    <div key={comp.referenceNumber} className="fne-kv-box" style={{ marginBottom: '0.5rem' }}>
                      <strong>{comp.componentName}</strong>
                      <div className="fne-record-meta">
                        Ref: {comp.referenceNumber} · Cycle: {comp.renewalCycle} · Validity:{' '}
                        {comp.validityDisplay} · Status:{' '}
                        {RECORD_STATUS_LABELS[comp.derivedStatus] || comp.derivedStatus}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <h3>Public Source References</h3>
              {currentRecord.sourceReferences.length === 0 ? (
                <p className="fne-record-meta">{MISSING_RECORD_LABEL}</p>
              ) : (
                <ul>
                  {currentRecord.sourceReferences.map((src) => (
                    <li key={`${src.label}-${src.publishedDateDisplay}`}>
                      <strong>{src.label}</strong> — Published: {src.publishedDateDisplay} ·
                      Reported Status: <code>{src.reportedStatus}</code> (Validity:{' '}
                      {src.validityEndDate || MISSING_RECORD_LABEL}){' '}
                      {src.safeUrl ? (
                        <a href={src.safeUrl} target="_blank" rel="noopener noreferrer">
                          Official Portal Link
                        </a>
                      ) : (
                        <span>({MISSING_RECORD_LABEL})</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              <div className="fne-actions-row">
                <button
                  type="button"
                  className="fne-btn"
                  onClick={() => setActiveTab('notices')}
                >
                  Inspect Notices &amp; Corrections ({currentRecord.noticeLineage.orderedNotices.length})
                </button>
                <button
                  type="button"
                  className="fne-btn fne-btn--secondary"
                  onClick={() => setActiveTab('checklist')}
                >
                  Open Citizen Reporting Checklist
                </button>
              </div>
            </article>
          </div>
        </section>
      )}

      {activeTab === 'guide' && (
        <section id="fne-panel-guide" role="tabpanel" aria-labelledby="fne-tab-guide">
          <div className="fne-card">
            <h2>Provisional Clearance vs Final NOC vs Renewal vs Inspection vs Compliance Notice</h2>
            <p>
              Citizens often encounter these five terms interchangeably on municipal websites, but
              each carries a distinct legal scope and never replaces physical inspection verification.
            </p>

            <div className="fne-stage-grid">
              {RECORD_STAGE_DEFINITIONS.map((stage) => {
                const jTerm = getJurisdictionTerminology(guideJurisdictionId, stage.key);
                return (
                  <article key={stage.key} className="fne-kv-box">
                    <h3>{stage.title}</h3>
                    <p>
                      <strong>Local Official Term ({guideJurisdiction.state}):</strong>{' '}
                      {jTerm.officialTerm}
                    </p>
                    <p>
                      <strong>Issued When:</strong> {stage.whenIssued}
                    </p>
                    <p>
                      <strong>Authorizes Occupancy?</strong>{' '}
                      {stage.authorizesOccupancy ? 'Prerequisite for occupancy/operation' : 'No'}
                    </p>
                    <p>{stage.purpose}</p>
                    <p className="fne-record-meta">
                      <strong>Limitation:</strong> {stage.limitation}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>

          <div className="fne-card">
            <h2>Jurisdiction Reference Terms and Examples</h2>
            <div className="fne-unverified-banner" role="note">
              <strong>Needs current official verification.</strong> {JURISDICTION_SOURCE_DISCLOSURE}
            </div>
            <div className="fne-field" style={{ maxWidth: 440, marginBottom: '1rem' }}>
              <label htmlFor="fne-guide-jurisdiction">Select Jurisdiction</label>
              <select
                id="fne-guide-jurisdiction"
                className="fne-select"
                value={guideJurisdictionId}
                onChange={(e) => setGuideJurisdictionId(e.target.value)}
              >
                {FIRE_JURISDICTIONS.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="fne-kv-grid">
              <div className="fne-kv-box">
                <span className="fne-kv-label">Competent Authority</span>
                <span className="fne-kv-value">{guideJurisdiction.authorityName}</span>
              </div>
              <div className="fne-kv-box">
                <span className="fne-kv-label">Governing Statute</span>
                <span className="fne-kv-value">{guideJurisdiction.statutoryAct}</span>
              </div>
              <div className="fne-kv-box">
                <span className="fne-kv-label">Official Portal</span>
                <span className="fne-kv-value">{guideJurisdiction.portalName}</span>
              </div>
              <div className="fne-kv-box">
                <span className="fne-kv-label">Mixed-Use Renewal Rule</span>
                <span className="fne-kv-value">{guideJurisdiction.renewalCycles.mixed_use}</span>
              </div>
            </div>
            <p className="fne-record-meta">
              <strong>Verification status:</strong>{' '}
              {guideJurisdiction.verified ? 'Verified' : 'Unverified — confirm with the authority'}
            </p>
            <p>{guideJurisdiction.jurisdictionRuleNote}</p>
          </div>
        </section>
      )}

      {activeTab === 'notices' && (
        <section id="fne-panel-notices" role="tabpanel" aria-labelledby="fne-tab-notices">
          <div className="fne-card">
            <h2>Public Notices, Amendments &amp; Corrections — {currentRecord.buildingName}</h2>
            <p>
              Tracks official public notices, corrigenda, and source-verified record corrections.
              Superseded notices remain visible in the historical chain so amendments are never
              hidden. Unverified allegations, personal data, and restricted floor plans are blocked.
            </p>

            {currentRecord.noticeLineage.orderedNotices.length === 0 ? (
              <div className="fne-alert-box fne-alert-box--missing">
                {MISSING_RECORD_LABEL} — No public notices or inspection logs are published for this
                building record.
              </div>
            ) : (
              currentRecord.noticeLineage.orderedNotices.map((notice) => (
                <article key={notice.id} className="fne-kv-box" style={{ marginBottom: '0.75rem' }}>
                  <span className={`fne-badge fne-badge--${notice.effectiveStatus}`}>
                    {notice.effectiveStatus.toUpperCase()}
                  </span>
                  <h3 style={{ marginTop: '0.4rem' }}>{notice.title}</h3>
                  <p className="fne-record-meta">
                    Ref: {notice.referenceNumber} · Date: {notice.issuedDate}
                    {notice.amendsReference ? ` · Amends/Supersedes: ${notice.amendsReference}` : ''}
                  </p>
                  <p>{notice.summary}</p>
                  {notice.safeSourceUrl ? (
                    <a href={notice.safeSourceUrl} target="_blank" rel="noopener noreferrer">
                      Verify Official Source
                    </a>
                  ) : (
                    <span className="fne-record-meta">{MISSING_RECORD_LABEL}</span>
                  )}
                </article>
              ))
            )}
          </div>

          <form className="fne-card" onSubmit={handleCorrectionSubmit}>
            <h3>Log Official Public Notice or Factual Record Correction</h3>
            <p className="fne-record-meta">
              Requires an official reference number and https:// source URL. Unverified allegations,
              personal data, and restricted floor-plan/security details are rejected.
            </p>

            {corrFeedback.errors.length > 0 && (
              <div className="fne-alert-box fne-alert-box--error" role="alert">
                <strong>Entry Blocked:</strong>
                <ul style={{ marginBottom: 0 }}>
                  {corrFeedback.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {corrFeedback.success && (
              <div className="fne-alert-box" role="status">
                {corrFeedback.success}
              </div>
            )}

            <div className="fne-filters" style={{ marginBottom: '0.75rem' }}>
              <div className="fne-field">
                <label htmlFor="fne-corr-type">Entry Type</label>
                <select
                  id="fne-corr-type"
                  className="fne-select"
                  value={corrType}
                  onChange={(e) => setCorrType(e.target.value)}
                >
                  <option value="correction">Factual Record Correction</option>
                  <option value="corrigendum">Amended Notice / Corrigendum</option>
                  <option value="compliance_notice">Official Compliance Notice</option>
                </select>
              </div>
              <div className="fne-field">
                <label htmlFor="fne-corr-title">Notice / Correction Title</label>
                <input
                  id="fne-corr-title"
                  className="fne-input"
                  value={corrTitle}
                  onChange={(e) => setCorrTitle(e.target.value)}
                  placeholder="e.g. Corrigendum updating renewal validity date"
                />
              </div>
              <div className="fne-field">
                <label htmlFor="fne-corr-ref">Official Reference Number</label>
                <input
                  id="fne-corr-ref"
                  className="fne-input"
                  value={corrRef}
                  onChange={(e) => setCorrRef(e.target.value)}
                  placeholder="e.g. DFS/CORR/2026/104"
                />
              </div>
              <div className="fne-field">
                <label htmlFor="fne-corr-url">Official HTTPS Source URL</label>
                <input
                  id="fne-corr-url"
                  className="fne-input"
                  value={corrUrl}
                  onChange={(e) => setCorrUrl(e.target.value)}
                  placeholder="https://dfs.delhigovt.nic.in/..."
                />
              </div>
            </div>

            <div className="fne-field">
              <label htmlFor="fne-corr-summary">Factual Summary (No Allegations or Personal Data)</label>
              <textarea
                id="fne-corr-summary"
                rows={3}
                className="fne-textarea"
                value={corrSummary}
                onChange={(e) => setCorrSummary(e.target.value)}
                placeholder="State only what the official public document records..."
              />
            </div>

            <div className="fne-actions-row">
              <button type="submit" className="fne-btn">
                Log Source-Verified Entry
              </button>
            </div>
          </form>
        </section>
      )}

      {activeTab === 'checklist' && (
        <section id="fne-panel-checklist" role="tabpanel" aria-labelledby="fne-tab-checklist">
          <div className="fne-card">
            <h2>Citizen Checklist for Reporting Visibly Unsafe Conditions</h2>
            <p>
              Target Building: <strong>{currentRecord.buildingName}</strong> · Competent Authority:{' '}
              <strong>{currentRecord.authorityDisplay}</strong>
            </p>
            <p className="fne-record-meta">
              Privacy &amp; Security Guardrail: Report only publicly visible conditions. Do not
              upload restricted floor plans, security layouts, CCTV maps, or personal data.
              Observations remain private in your browser until you submit them to an authority.
            </p>

            {CITIZEN_HAZARD_CHECKLIST.map((item) => {
              const checked = currentWorkspace.checkedIds.includes(item.id);
              return (
                <label key={item.id} className="fne-checklist-item">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleChecklistItem(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <br />
                    <small className="fne-record-meta">{item.guidance}</small>
                  </span>
                </label>
              );
            })}

            <div className="fne-field" style={{ marginTop: '1rem' }}>
              <label htmlFor="fne-citizen-notes">
                Factual Public-Area Observation Notes (Auto-checked for PII &amp; Restricted Layouts)
              </label>
              <textarea
                id="fne-citizen-notes"
                rows={3}
                className="fne-textarea"
                value={currentWorkspace.observationNotes}
                onChange={(e) => handleObservationChange(e.target.value)}
                placeholder="e.g. East ground-floor public corridor exit door locked with padlock at 14:30..."
              />
            </div>

            <div className="fne-actions-row">
              <button
                type="button"
                className="fne-btn"
                onClick={handleGenerateChecklistReport}
              >
                Generate Authority Observation Summary
              </button>
              {reportResult && !reportResult.blocked && (
                <button
                  type="button"
                  className="fne-btn fne-btn--secondary"
                  onClick={() =>
                    downloadTextFile(`${currentRecord.id}-fire-observation.txt`, reportResult.packetText)
                  }
                >
                  Download Observation Text
                </button>
              )}
            </div>

            {reportResult?.blocked && (
              <div className="fne-alert-box fne-alert-box--error" role="alert" style={{ marginTop: '1rem' }}>
                {reportResult.reasons.map((reason) => (
                  <p key={reason} style={{ margin: 0 }}>
                    {reason}
                  </p>
                ))}
              </div>
            )}

            {reportResult && !reportResult.blocked && (
              <div style={{ marginTop: '1rem' }}>
                {reportResult.redactionApplied && (
                  <p className="fne-record-meta">
                    Personal contact/ID details detected in your notes were automatically redacted.
                  </p>
                )}
                <pre className="fne-pre">{reportResult.packetText}</pre>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
