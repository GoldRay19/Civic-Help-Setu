import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ENTITY_DISTINCTIONS,
  CATALOG_REFERENCE_DATE,
  CITIZEN_HYGIENE_CHECKLIST,
  NOTICE_STATUS_LIFECYCLE,
  RECORD_STAGE_DEFINITIONS,
  SAMPLE_FOOD_SAFETY_RECORDS,
} from './catalog';
import {
  filterAndSortRecords,
  formatNoticeStatus,
  isNoticeActive,
  isNoticeObsolete,
  getFreshnessStatus,
  isStaleSource,
  CORRECTION_REASONS,
  validDate,
  todayUtc,
} from './catalog.js';
import { loadWorkspaceState, saveWorkspaceState } from './storage';
import './explorer.css';

/**
 * Tabs for the explorer interface.
 */
const TABS = [
  { key: 'explorer', label: 'Explorer & Records' },
  { key: 'guide', label: 'Notice & Order Guide' },
  { key: 'notices', label: 'Public Notices & Corrections' },
  { key: 'checklist', label: 'Citizen Hygiene Checklist' },
  { key: 'export', label: 'Export & Disclaimer' },
];

/**
 * Create an empty workspace state for a given source record.
 */
function createEmptyWorkspace(sourceRecord) {
  return {
    checkedIds: [],
    observationNotes: '',
    localCorrections: [],
    selectedRecordId: sourceRecord.id,
  };
}

/**
 * Download a text file to the user's device.
 */
function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Resolve a source record with freshness status and notice lifecycle information.
 * @param {object} rawRecord
 * @returns {object} resolved record with additional metadata
 */
function resolveSourceRecord(rawRecord) {
  const freshness = getFreshnessStatus(rawRecord);
  const noticeStatus = rawRecord.recordStage === 'notice'
    ? (rawRecord.noticeStatus || NOTICE_STATUS_LIFECYCLE.INTERIM)
    : null;
  const isNoticeActiveStatus = noticeStatus ? isNoticeActive(noticeStatus) : false;
  const isNoticeObsoleteStatus = noticeStatus ? isNoticeObsolete(noticeStatus) : false;

  return {
    ...rawRecord,
    freshness,
    noticeStatus,
    isNoticeActiveStatus,
    isNoticeObsoleteStatus,
    recordStageDisplay:
      ENTITY_DISTINCTIONS[rawRecord.recordStage] ||
      rawRecord.recordStage ||
      '—',
    noticeStatusDisplay: noticeStatus ? formatNoticeStatus(noticeStatus) : '—',
    freshnessLabel: freshness.label,
    isFresh: !freshness.isStale,
    isStale: freshness.isStale,
  };
}

/**
 * Main component for the Food Business Hygiene Inspection Order and Corrective-Action Disclosure Explorer.
 */
export default function FoodBusinessHygieneInspectionExplorer() {
  const [activeTab, setActiveTab] = useState('explorer');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecordId, setSelectedRecordId] = useState(
    SAMPLE_FOOD_SAFETY_RECORDS[0].id,
  );
  const [guideJurisdictionId, setGuideJurisdictionId] = useState('in_fssai');
  const [announcement, setAnnouncement] = useState('');

  // Per-record local-only workspace state (checklist + user notes)
  const [workspaces, setWorkspaces] = useState(() => {
    const initial = {};
    for (const rec of SAMPLE_FOOD_SAFETY_RECORDS) {
      const loaded = loadWorkspaceState(rec.id);
      initial[rec.id] = loaded.state || createEmptyWorkspace(rec);
    }
    return initial;
  });

  // Public notice / factual correction form state
  const [corrType, setCorrType] = useState('correction');
  const [corrTitle, setCorrTitle] = useState('');
  const [corrReference, setCorrReference] = useState('');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrFeedback, setCorrFeedback] = useState({ errors: [], success: '' });

  // Citizen checklist report preview
  const [reportResult, setReportResult] = useState(null);

  const tabRefs = useRef([]);

  // Resolve all records with freshness and status metadata
  const resolvedRecords = useMemo(
    () => SAMPLE_FOOD_SAFETY_RECORDS.map(resolveSourceRecord),
    [],
  );

  // Filter and sort records based on user selections
  const filteredRecords = useMemo(
    () =>
      filterAndSortRecords(resolvedRecords, {
        query: searchQuery,
        jurisdiction: jurisdictionFilter || '',
        authority: '',
        category: categoryFilter || '',
        status: statusFilter || '',
        sortBy: 'jurisdiction',
      }),
    [searchQuery, jurisdictionFilter, categoryFilter, statusFilter],
  );

  // Highlight records that match the current search (for visual feedback)
  const highlightedRecordIds = useMemo(() => {
    const terms = (searchQuery || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (terms.length === 0) return new Set();
    const ids = new Set();
    for (const rec of resolvedRecords) {
      const haystack = [
        rec.id,
        rec.title,
        rec.jurisdiction,
        rec.responsibleAuthority,
        rec.category,
        rec.publishedStatus,
        rec.summary,
        rec.guidanceNote,
      ]
        .join(' ')
        .toLowerCase();
      if (terms.every((t) => haystack.includes(t))) {
        ids.add(rec.id);
      }
    }
    return ids;
  }, [searchQuery]);

  // Handle tab change
  const handleTabChange = (key) => {
    setActiveTab(key);
    // Reset search when switching tabs
    setSearchQuery('');
    setSelectedRecordId(
      key === 'explorer'
        ? filteredRecords[0]?.id || SAMPLE_FOOD_SAFETY_RECORDS[0].id
        : SAMPLE_FOOD_SAFETY_RECORDS[0].id,
    );
  };

  // Handle record selection
  const handleRecordSelect = (recordId) => {
    setSelectedRecordId(recordId);
    setSearchQuery('');
    // Save workspace state when switching records
    const workspace = workspaces[recordId];
    if (workspace) {
      saveWorkspaceState(recordId, workspace);
    }
  };

  // Handle filter changes
  const handleFilterChange = (filterType, value) => {
    if (filterType === 'jurisdiction') setJurisdictionFilter(value);
    if (filterType === 'category') setCategoryFilter(value);
    if (filterType === 'status') setStatusFilter(value);
    setSearchQuery('');
  };

  // Add a citizen hygiene checklist observation
  const handleAddObservation = () => {
    if (!observationNotes.trim()) return;
    try {
      const newState = addCommunityObservation(
        workspaces[selectedRecordId],
        {
          category: 'Food‑contact surface condition', // default; could be selected from a UI
          jurisdiction: jurisdictionFilter || 'IN',
          summary: observationNotes,
          observedDate: validDate(todayUtc()) ? todayUtc() : null,
        },
        new Date().toISOString(),
      );
      setWorkspaces({
        ...workspaces,
        [selectedRecordId]: newState,
      });
      setObservationNotes('');
      setAnnouncement('Observation recorded locally with disclaimer: unverified community observation — NOT an official finding.');
    } catch (e) {
      setAnnouncement(`Error recording observation: ${e.message}`);
    }
  };

  // Add a follow-up action
  const handleAddFollowUp = () => {
    if (!followUpActionLabel.trim()) return;
    try {
      const newState = addFollowUpAction(
        workspaces[selectedRecordId],
        followUpActionLabel,
        followUpActionTargetDate,
      );
      setWorkspaces({
        ...workspaces,
        [selectedRecordId]: newState,
      });
      setFollowUpActionLabel('');
      setFollowUpActionTargetDate('');
      setAnnouncement('Follow-up action added.');
    } catch (e) {
      setAnnouncement(`Error adding follow-up action: ${e.message}`);
    }
  };

  // Submit a correction request
  const handleSubmitCorrection = () => {
    if (!corrTitle.trim() || !corrReference.trim() || !corrUrl.trim() || !corrSummary.trim()) {
      setCorrFeedback({ errors: ['All fields (title, reference number, URL, summary) are required.'], success: '' });
      return;
    }
    // Validate the submission using the engine function
    const validation = validatePublicCorrectionSubmission({
      title: corrTitle,
      referenceNumber: corrReference,
      sourceUrl: corrUrl,
      summary: corrSummary,
      noticeType: corrType,
    });
    if (!validation.valid) {
      setCorrFeedback({ errors: validation.errors, success: '' });
      setAnnouncement('Correction submission has errors — please review and fix.');
      return;
    }
    // Save the correction as a local note in the workspace
    const newState = {
      ...workspaces[selectedRecordId],
      localCorrections: [
        ...(workspaces[selectedRecordId].localCorrections || []),
        {
          id: `corr-${Date.now()}`,
          title: corrTitle,
          referenceNumber: corrReference,
          url: corrUrl,
          summary: corrSummary,
          type: corrType,
          dateLogged: todayUtc(),
        },
      ],
    };
    setWorkspaces({
      ...workspaces,
      [selectedRecordId]: newState,
    });
    setCorrTitle('');
    setCorrReference('');
    setCorrUrl('');
    setCorrSummary('');
    setCorrFeedback({ errors: [], success: 'Correction request logged locally. Please submit to the official portal for portal‑level update.' });
    setAnnouncement('Correction request logged locally with official source reference.');
  };

  // Reset the announcement
  const resetAnnouncement = () => setAnnouncement('');

  return (
    <div className="food-business-hygiene-explorer">
      <header className="explorer-header">
        <h1>
          <Link to="/">Food Business Hygiene Inspection Order &amp; Corrective-Action Disclosure Explorer</Link>
        </h1>
        <p className="explorer-subtitle">
          Public disclosure of inspection orders, corrective actions, and notice lifecycles from competent authorities.
          Never infer a hygiene rating from complaints or missing records.
        </p>
      </header>

      <section className="explorer-controls">
        <div className="filter-group">
          <label>Jurisdiction:</label>
          <select
            value={jurisdictionFilter || 'all'}
            onChange={(e) => handleFilterChange('jurisdiction', e.target.value)}
          >
            <option value="all">All</option>
            {FOOD_SAFETY_JURISDICTIONS.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label>Record Stage:</label>
          <select
            value={categoryFilter || 'all'}
            onChange={(e) => handleFilterChange('category', e.target.value)}
          >
            <option value="all">All</option>
            {[
              ENTITY_DISTINCTIONS.COMPLAINT,
              ENTITY_DISTINCTIONS.INSPECTION_OBSERVATION,
              ENTITY_DISTINCTIONS.NOTICE,
              ENTITY_DISTINCTIONS.FINAL_ORDER,
              ENTITY_DISTINCTIONS.APPEAL_OUTCOME,
            ].map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label>Status:</label>
          <select
            value={statusFilter || 'all'}
            onChange={(e) => handleFilterChange('status', e.target.value)}
          >
            <option value="all">All</option>
            {CHECKLIST_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label>Search:</label>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search business name, locality, reference, or summary..."
            className="search-input"
          />
        </div>
      </section>

      <section className="explorer-main">
        {/* Tab navigation */}
        <div className="tab-navigation">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              className={`tab-button ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => handleTabChange(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        {activeTab === 'explorer' && <ExplorerTab />}
        {activeTab === 'guide' && <GuideTab />}
        {activeTab === 'notices' && <NoticesTab />}
        {activeTab === 'checklist' && <ChecklistTab />}
        {activeTab === 'export' && <ExportTab />}
      </section>

      {/* Global announcement banner */}
      {announcement && (
        <div className="announcement-banner">
          {announcement}
        </div>
      )}
    </div>
  );
}

/** ---------- Tab Components ---------- */

/** Tab: Explorer & Records – list and view individual records */
function ExplorerTab() {
  const [selectedRecord, setSelectedRecord] = useState(
    filteredRecords.find((r) => r.id === selectedRecordId) || filteredRecords[0],
  );

  // Update workspace when record changes
  useEffect(() => {
    const workspace = workspaces[selectedRecordId];
    if (workspace) {
      setSelectedRecord({ ...selectedRecord, ...workspace });
    } else {
      setSelectedRecord(selectedRecord);
    }
  }, [selectedRecordId]);

  // Save workspace when record changes
  useEffect(() => {
    if (selectedRecordId) {
      saveWorkspaceState(selectedRecordId, workspaces[selectedRecordId]);
    }
  }, [selectedRecordId, workspaces[selectedRecordId]]);

  return (
    <div className="explorer-tab">
      <h2>Published Inspection Orders &amp; Corrective-Action Records</h2>

      {filteredRecords.length === 0
        ? <p>No records match the current filter criteria.</p>
        : null}

      <div className="records-list">
        {filteredRecords.map((rec) => {
          const isHighlighted = highlightedRecordIds.has(rec.id);
          const ws = workspaces[rec.id] || createEmptyWorkspace(rec);

          return (
            <div
              key={rec.id}
              className={`record-item ${isHighlighted ? 'highlighted' : ''}
                ${ws.status === CHECKLIST_STATUSES[5] ? 'complied' : ''}
                ${ws.status === CHECKLIST_STATUSES[6] ? 'stayed' : ''}`}
              onClick={() => setSelectedRecordId(rec.id)}
            >
              <div className="record-header">
                <span className="record-stage">{rec.recordStageDisplay}</span>
                <span className="record-jurisdiction">{rec.jurisdiction}</span>
                <span className="record-authority">{rec.responsibleAuthority}</span>
              </div>

              <h3 className="record-title">
                <Link to={`/food-business-hygiene/${rec.id}`}>
                  {rec.businessName || rec.title || '—'}
                </Link>
              </h3>

              <div className="record-meta">
                <span>📅 {rec.publishedDate || '—'}</span>
                <span>📋 {rec.publishedStatus || '—'}</span>
                {rec.freshnessLabel && (
                  <span className={`freshness ${rec.isFresh ? 'fresh' : 'stale'}`}>
                    {rec.freshnessLabel}
                  </span>
                )}
              </div>

              <p className="record-summary">
                {rec.summary || 'No summary available.'}
              </p>

              {/* Notice/status specific info */}
              {rec.recordStage === 'notice' && (
                <div className="notice-info">
                  <strong>Notice Status:</strong> {rec.noticeStatusDisplay}
                  {rec.isNoticeActiveStatus && (
                    <span className="notice-active">(active)</span>
                  )}
                  {rec.isNoticeObsoleteStatus && (
                    <span className="notice-obsolete">(superseded/stayed)</span>
                  )}
                </div>
              )}

              {rec.recordStage === 'appeal_outcome' && (
                <div className="appeal-info">
                  <strong>Appeal Outcome:</strong> {rec.appealOutcome}
                  {rec.stayGranted && <span className="appeal-stay">(stay granted)</span>}
                </div>
              )}

              {/* Freshness status badge */}
              {rec.isStale && (
                <div className="staleness-badge">
                  ⚠️ Stale source — verify on official portal
                </div>
              )}

              {!rec.isStale && rec.isFresh && (
                <div className="freshness-badge">
                  ✓ Verified within window
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Tab: Notice & Order Guide – educate users about the notice lifecycle */
function GuideTab() {
  const jurisdiction = FOOD_SAFETY_JURISDICTIONS.find((j) => j.id === guideJurisdictionId) ||
    FOOD_SAFETY_JURISDICTIONS[0];

  return (
    <div className="explorer-tab">
      <h2>Notice &amp; Order Lifecycle Guide</h2>

      <p>
        This guide explains the five distinctions required by NSOC26 #3146:
      </p>

      <ol>
        <li>
          <strong>Complaint:</strong> A citizen‑submitted concern. An allegation — not an official finding.
          Never use a complaint to infer a hygiene rating.
        </li>
        <li>
          <strong>Inspection Observation:</strong> Dated field notes from an official inspector.
          A single observation carries no regulatory weight on its own.
        </li>
        <li>
          <strong>Notice (Interim / Show-Cause):</strong> A formal communication directing
          corrective action. May be interim, complied with, stayed, or superseded.
        </li>
        <li>
          <strong>Final Order:</strong> A legally enforceable order (closure, improvement,
          licence cancellation). May be stayed on appeal.
        </li>
        <li>
          <strong>Appeal Outcome:</strong> The disposition of a formal appeal (upheld,
          dismissed, quashed, remitted). A stay is temporary and case‑specific.
        </li>
      </ol>

      <h3>Jurisdiction-Specific Terminology</h3>
      <dl>
        <dt>Authority:</dt>
        <dd>{jurisdiction.authorityName}</dd>
        <dt>Statutory Act:</dt>
        <dd>{jurisdiction.statutoryAct}</dd>
        <dt>Portal:</dt>
        <dd>{jurisdiction.portalName}</dd>
        <dt>Terminology:</dt>
        <dd>
          <ul>
            {Object.entries(jurisdiction.terminology).map(([key, term]) => (
              <li key={key}>
                <strong>{key}:</strong> {term}
              </li>
            ))}
          </ul>
        </dd>
      </dl>

      <h3>Notice Status Lifecycle</h3>
      <p>
        Source records may specify a notice status from the following lifecycle:
      </p>
      <ul>
        <li>Interim: Issued, awaiting business response</li>
        <li>Complied with: Business has satisfied the notice requirements</li>
        <li>Stayed: Order paused pending appeal (temporary)</li>
        <li>Superseded: Replaced by a later order or corrigendum</li>
        <li>Withdrawn: Formally withdrawn by the authority</li>
      </ul>

      <p>
        <strong>Important:</strong> A notice's status must be read from the source record.
        Do not re‑interpret or infer status from the absence of a record.
      </p>

      <h3>Defamation‑Safe Display Principles</h3>
      <ul>
        <li>Complaints are allegations, not official findings.</li>
        <li>A notice's status (interim, complied with, stayed, superseded) is taken directly
        from the source record. Do not re‑interpret the status.</li>
        <li>An appeal stay is temporary and case‑specific; it does not erase the original order.</li>
        <li>Same‑name businesses are distinguished by locality and jurisdiction.</li>
        <li>OCR corrections are recorded as notes; the underlying factual finding stands.</li>
        <li>Never infer a hygiene rating from complaints or missing records.</li>
      </ul>
    </div>
  );
}

/** Tab: Public Notices &amp; Corrections – view and submit corrections */
function NoticesTab() {
  const selectedRecord = filteredRecords.find((r) => r.id === selectedRecordId);

  return (
    <div className="explorer-tab">
      <h2>Public Notices &amp; Correction Submissions</h2>

      {selectedRecord && selectedRecord.recordStage === 'notice' && (
        <div className="notice-detail">
          <h3>Notice Details</h3>
          <dl>
            <dt>Notice Reference:</dt>
            <dd>{selectedRecord.noticeReference || '—'}</dd>
            <dt>Notice Type:</dt>
            <dd>{selectedRecord.noticeType || '—'}</dd>
            <dt>Issued Date:</dt>
            <dd>{selectedRecord.noticeDate || '—'}</dd>
            <dt>Status:</dt>
            <dd>{formatNoticeStatus(selectedRecord.noticeStatus || NOTICE_STATUS_LIFECYCLE.INTERIM)}</dd>
            <dt>Superseded By:</dt>
            <dd>
              {selectedRecord.supersededByNoticeId
                ? `Notice ${selectedRecord.supersededByNoticeId}`
                : '—'}
            </dd>
          </dl>

          <p>
            <strong>Notice Status Lifecycle:</strong> {formatNoticeStatus(
              selectedRecord.noticeStatus || NOTICE_STATUS_LIFECYCLE.INTERIM,
            )}
          </p>

          {selectedRecord.isNoticeObsoleteStatus && (
            <p className="obsolete-notice">
              This notice is {formatNoticeStatus(
                selectedRecord.noticeStatus || NOTICE_STATUS_LIFECYCLE.SUPERSEDED,
              )} and no longer the operative order.
            </p>
          )}

          {selectedRecord.isNoticeActiveStatus && (
            <p className="active-notice">
              This notice is {formatNoticeStatus(
                selectedRecord.noticeStatus || NOTICE_STATUS_LIFECYCLE.INTERIM,
              )} and remains the operative order.
            </p>
          )}
        </div>
      )}

      {/* Correction Submission Form */}
      <div className="correction-form">
        <h3>Submit a Correction or Clarification</h3>
        <p>
          If you have identified a mistaken business identity match, an OCR error, an amended
          order, or any other discrepancy in the published records, you may submit a correction
          request. All submissions are logged locally with an official source reference.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmitCorrection();
          }}
        >
          <div className="form-row">
            <div className="form-group">
              <label>Notice/Correction Type</label>
              <select
                value={corrType}
                onChange={(e) => setCorrType(e.target.value)}
              >
                <option value="correction">Correction</option>
                <option value="amendment">Amendment</option>
                <option value="corrigendum">Corrigendum</option>
                <option value="clarification">Clarification</option>
              </select>
            </div>

            <div className="form-group">
              <label>Official Reference Number</label>
              <input
                type="text"
                value={corrReference}
                onChange={(e) => setCorrReference(e.target.value)}
                placeholder="e.g., DFS/Delhi/SC/2026/0442"
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Official Source URL</label>
              <input
                type="url"
                value={corrUrl}
                onChange={(e) => setCorrUrl(e.target.value)}
                placeholder="https://foscos.fssai.gov.in"
                required
              />
            </div>

            <div className="form-group">
              <label>Summary of Correction</label>
              <textarea
                value={corrSummary}
                onChange={(e) => setCorrSummary(e.target.value)}
                rows={3}
                placeholder="Describe the correction or discrepancy factually..."
                required
              ></textarea>
            </div>
          </div>

          <button type="submit" className="submit-btn">
            Log Correction Locally
          </button>

          {corrFeedback.errors.length > 0 && (
            <div className="feedback-errors">
              {corrFeedback.errors.map((err, idx) => (
                <key key={idx}>{err}</key>
              ))}
            </div>
          )}

          {corrFeedback.success && (
            <div className="feedback-success">
              {corrFeedback.success}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

/** Tab: Citizen Hygiene Checklist – report observable conditions */
function ChecklistTab() {
  const selectedRecord = filteredRecords.find((r) => r.id === selectedRecordId);

  return (
    <div className="explorer-tab">
      <h2>Citizen Hygiene Observation Checklist</h2>

      <p>
        Use this checklist to report visibly unsafe food‑business conditions you observe in
        public areas. All observations are unverified and are NOT official findings. Do not
        infer a hygiene rating from these observations alone.
      </p>

      {selectedRecord && (
        <div className="record-context">
          <p>
            <strong>Record context:</strong> {selectedRecord.businessName || selectedRecord.title}
            {selectedRecord.jurisdiction && (
              <span>, {selectedRecord.jurisdiction}</span>
            )}
          </p>
        </div>
      )}

      <form onSubmit={(e) => {
        e.preventDefault();
        handleAddObservation();
      }}>
        <div className="checklist-grid">
          {CITIZEN_HYGIENE_CHECKLIST.map((item) => (
            <div
              key={item.id}
              className="checklist-item"
            >
              <label>
                <input
                  type="checkbox"
                  checked={false}
                  onChange={() => {}}
                  data-id={item.id}
                />
                {item.label}
              </label>
              <span className="guidance">
                {item.guidance}
              </span>
            </div>
          ))}
        </div>

        <div className="observation-input">
          <label>Factual Observation Summary</label>
          <textarea
            value={observationNotes}
            onChange={(e) => setObservationNotes(e.target.value)}
            rows={3}
            placeholder="Describe what you observed factually (e.g., 'Visible dust on food-preparation surface')..."
            required
          ></textarea>
        </div>

        <button type="submit" className="submit-btn">
          Record Observation Locally
        </button>

        {announcement && (
          <div className="observation-announcement">
            {announcement}
          </div>
        )}
      </form>
    </div>
  );
}

/** Tab: Export & Disclaimer – export the current workspace state */
function ExportTab() {
  const selectedRecord = filteredRecords.find((r) => r.id === selectedRecordId);
  const ws = workspaces[selectedRecordId] || createEmptyWorkspace(selectedRecord);

  return (
    <div className="explorer-tab">
      <h2>Export &amp; Disclaimer</h2>

      <p>
        This export is a private local file. It is NOT an official government record, notice,
        submission receipt, or legal advice. Community observations are unverified and are not
        official findings. Never infer a hygiene rating from complaints or missing records.
      </p>

      {selectedRecord && (
        <div className="export-summary">
          <h3>Export Summary</h3>
          <dl>
            <dt>Business Name:</dt>
            <dd>{selectedRecord.businessName || '—'}</dd>
            <dt>Record Stage:</dt>
            <dd>{selectedRecord.recordStageDisplay}</dd>
            <dt>Jurisdiction:</dt>
            <dd>{selectedRecord.jurisdiction}</dd>
            <dt>Authority:</dt>
            <dd>{selectedRecord.responsibleAuthority}</dd>
            <dt>Published Status:</dt>
            <dd>{selectedRecord.publishedStatus || '—'}</dd>
            <dt>Last Verified:</dt>
            <dd>{selectedRecord.lastVerifiedDate || '—'}</dd>
            <dt>Freshness:</dt>
            <dd>{selectedRecord.isFresh ? 'Within verification window' : 'Stale — verify on portal'}</dd>
          </dl>
        </div>
      )}

      <div className="export-actions">
        <h3>Export Options</h3>

        <button
          onClick={() => {
            const payload = buildExportJsonPayload(ws, selectedRecord);
            const markdown = buildExportMarkdown(ws, selectedRecord);
            const jsonFilename = `food-business-hygiene-${selectedRecordId}-export.json`;
            const mdFilename = `food-business-hygiene-${selectedRecordId}-export.md`;
            downloadTextFile(jsonFilename, JSON.stringify(payload, null, 2));
            downloadTextFile(mdFilename, markdown);
            setAnnouncement(
              `Exported ${jsonFilename} and ${mdFilename} to your device.`,
            );
          }}
          className="export-btn"
        >
          Export JSON + Markdown
        </button>

        <button
          onClick={() => {
            // Export just the markdown
            const markdown = buildExportMarkdown(ws, selectedRecord);
            const mdFilename = `food-business-hygiene-${selectedRecordId}-export.md`;
            downloadTextFile(mdFilename, markdown);
            setAnnouncement(`Exported ${mdFilename} to your device.`);
          }}
          className="export-btn"
        >
          Export Markdown Only
        </button>

        <button
          onClick={() => {
            // Reset the workspace for the selected record
            setWorkspaces({
              ...workspaces,
              [selectedRecordId]: createEmptyWorkspace(selectedRecord),
            });
            setAnnouncement('Workspace reset for selected record.');
          }}
          className="export-btn"
        >
          Reset Workspace
        </button>
      </div>

      <div className="defamation-safe">
        <h3>Defamation-Safe Display Principles (always observe)</h3>
        <ul>
          <li>
          Complaints are allegations, not official findings. No hygiene rating is inferred from
          a complaint or the absence of a record.
          </li>
          <li>
          A notice's status (interim, complied with, stayed, superseded) is taken directly from
          the source record. Do not re‑interpret the status.
          </li>
          <li>
          An appeal stay is temporary and case‑specific; it does not erase the original order.
          </li>
          <li>
          Same‑name businesses are distinguished by locality and jurisdiction. Correction requests
          are provided for mistaken identity matches.
          </li>
          <li>
          OCR corrections are recorded as notes; the underlying factual finding stands.
          </li>
        </ul>
      </div>
    </div>
  );
}