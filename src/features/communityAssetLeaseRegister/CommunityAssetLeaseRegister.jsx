/**
 * @file CommunityAssetLeaseRegister.jsx
 * @description Public Community Asset Lease Renewal & Fee Disclosure Register (#5459).
 *
 * Modular, privacy-first civic transparency and process-guidance workspace that:
 * - Organizes records by jurisdiction, authority, category, date, and published status.
 * - Models notices, document dependencies, milestones, acknowledgements, and follow-ups.
 * - Displays source provenance with stale-source and unavailable-source warnings.
 * - Clearly separates public official records, unverified community observations, and private notes.
 * - Provides accessible search/filtering, keyboard-navigable tabs, printable/exportable checklists,
 *   enquiries, correction/reporting routes, and loading/empty/error/unavailable states.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ASSET_CATEGORIES,
  CATALOG_REFERENCE_DATE,
  CORRECTION_REASONS,
  JURISDICTIONS,
  NO_FABRICATION_NOTICE,
  NON_ADJUDICATION_NOTICE,
  NOT_PUBLISHED_LABEL,
  OFFICIAL_SOURCE_REGISTRY,
  PRIVACY_NOTICE,
  PROCESS_STAGES,
  PUBLISHED_STATUSES,
  RECORD_LAYERS,
  REPORTING_CHANNELS,
  RESPONSIBLE_AUTHORITIES,
  SAMPLE_REGISTER_RECORDS,
} from './catalog.js';
import {
  buildChecklistMarkdown,
  buildEnquiryDraft,
  buildStructuredJsonExport,
  createAcknowledgementEntry,
  createCommunityObservation,
  createCorrectionFlag,
  createFollowUpAction,
  createPrivateNote,
  enrichRegisterRecord,
  evaluateDocumentDependencies,
  filterAndSortRecords,
  getStatusMeta,
} from './registerEngine.js';
import { clearRegisterState, loadRegisterState, saveRegisterState } from './storage.js';
import './register.css';

const DETAIL_TABS = [
  { id: 'official', label: 'Official Record & Notices' },
  { id: 'checklist', label: 'Document Dependencies & Export' },
  { id: 'enquiry', label: 'Enquiry & Follow-Up Tracker' },
  { id: 'layers', label: 'Observations & Private Notes' },
  { id: 'correction', label: 'Correction & Source Flags' },
];

const DEFAULT_FILTERS = {
  search: '',
  jurisdictionId: 'all',
  authorityId: 'all',
  categoryId: 'all',
  publishedStatusId: 'all',
  freshness: 'all',
  dateFrom: '',
  dateTo: '',
  sortBy: 'date_desc',
};

function triggerTextDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return true;
}

export default function CommunityAssetLeaseRegister({
  initialRecords = SAMPLE_REGISTER_RECORDS,
  sources = OFFICIAL_SOURCE_REGISTRY,
  referenceDate = CATALOG_REFERENCE_DATE,
  initialViewState = 'ready',
  storageKey = 'default',
}) {
  const [viewState, setViewState] = useState(initialViewState);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [activeTab, setActiveTab] = useState('official');
  const [liveMessage, setLiveMessage] = useState('');
  const [formError, setFormError] = useState('');

  // Persisted local-only additions keyed by record ID
  const [persisted, setPersisted] = useState(() => {
    const { state } = loadRegisterState(storageKey);
    return {
      checkedDocsByRecord: state?.checkedDocsByRecord || {},
      observationsByRecord: state?.observationsByRecord || {},
      privateNotesByRecord: state?.privateNotesByRecord || {},
      acksByRecord: state?.acksByRecord || {},
      followUpsByRecord: state?.followUpsByRecord || {},
      historyByRecord: state?.historyByRecord || {},
      correctionFlags: state?.correctionFlags || [],
    };
  });

  // Form drafts
  const [obsAlias, setObsAlias] = useState('');
  const [obsSummary, setObsSummary] = useState('');
  const [privateNoteText, setPrivateNoteText] = useState('');
  const [enquiryTopic, setEnquiryTopic] = useState('');
  const [enquiryQuestions, setEnquiryQuestions] = useState('');
  const [enquiryDraft, setEnquiryDraft] = useState('');
  const [ackRefInput, setAckRefInput] = useState('');
  const [ackChannelInput, setAckChannelInput] = useState('');
  const [ackSummaryInput, setAckSummaryInput] = useState('');
  const [followUpLabel, setFollowUpLabel] = useState('');
  const [followUpRole, setFollowUpRole] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpNote, setFollowUpNote] = useState('');
  const [corrReasonId, setCorrReasonId] = useState('stale_source');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrDetails, setCorrDetails] = useState('');
  const [includeObsInExport, setIncludeObsInExport] = useState(false);
  const [includeNotesInExport, setIncludeNotesInExport] = useState(false);

  const tabRefs = useRef([]);

  useEffect(() => {
    saveRegisterState(storageKey, persisted);
  }, [storageKey, persisted]);

  const enrichedRecords = useMemo(() => {
    return initialRecords.map((raw) => {
      const merged = {
        ...raw,
        communityObservations: [
          ...(raw.communityObservations || []),
          ...(persisted.observationsByRecord[raw.id] || []),
        ],
        privateNotes: [
          ...(raw.privateNotes || []),
          ...(persisted.privateNotesByRecord[raw.id] || []),
        ],
        acknowledgementRefs: [
          ...(raw.acknowledgementRefs || []),
          ...(persisted.acksByRecord[raw.id] || []),
        ],
        followUpActions: [
          ...(raw.followUpActions || []),
          ...(persisted.followUpsByRecord[raw.id] || []),
        ],
        statusHistory: [
          ...(raw.statusHistory || []),
          ...(persisted.historyByRecord[raw.id] || []),
        ],
      };
      return enrichRegisterRecord(merged, sources, referenceDate);
    });
  }, [initialRecords, persisted, sources, referenceDate]);

  const filteredRecords = useMemo(
    () => filterAndSortRecords(enrichedRecords, filters),
    [enrichedRecords, filters],
  );

  const [selectedRecordId, setSelectedRecordId] = useState(
    () => enrichedRecords[0]?.id || '',
  );

  const selectedRecord = useMemo(() => {
    if (!filteredRecords.length) return null;
    return filteredRecords.find((r) => r.id === selectedRecordId) || filteredRecords[0];
  }, [filteredRecords, selectedRecordId]);

  const checkedDocIds = useMemo(
    () => (selectedRecord ? persisted.checkedDocsByRecord[selectedRecord.id] || [] : []),
    [selectedRecord, persisted.checkedDocsByRecord],
  );

  const depEval = useMemo(
    () => (selectedRecord ? evaluateDocumentDependencies(selectedRecord, checkedDocIds) : null),
    [selectedRecord, checkedDocIds],
  );

  const recordFlags = useMemo(() => {
    if (!selectedRecord) return persisted.correctionFlags;
    return persisted.correctionFlags.filter((f) => f.recordId === selectedRecord.id);
  }, [persisted.correctionFlags, selectedRecord]);

  const staleCount = useMemo(
    () => enrichedRecords.filter((r) => r.isStaleSource).length,
    [enrichedRecords],
  );
  const unavailableCount = useMemo(
    () => enrichedRecords.filter((r) => r.isUnavailableSource).length,
    [enrichedRecords],
  );

  function announce(msg) {
    setLiveMessage(msg);
  }

  function updateFilter(key, value) {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      const count = filterAndSortRecords(enrichedRecords, next).length;
      announce(`Showing ${count} register record${count === 1 ? '' : 's'}.`);
      return next;
    });
  }

  function resetFilters() {
    setFilters(DEFAULT_FILTERS);
    announce(`Filters cleared. Showing ${enrichedRecords.length} register records.`);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % DETAIL_TABS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + DETAIL_TABS.length) % DETAIL_TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = DETAIL_TABS.length - 1;
    else return;

    event.preventDefault();
    const targetTab = DETAIL_TABS[nextIndex];
    setActiveTab(targetTab.id);
    tabRefs.current[nextIndex]?.focus();
  }

  function toggleDocCheck(docId) {
    if (!selectedRecord) return;
    setPersisted((prev) => {
      const current = new Set(prev.checkedDocsByRecord[selectedRecord.id] || []);
      if (current.has(docId)) current.delete(docId);
      else current.add(docId);
      return {
        ...prev,
        checkedDocsByRecord: {
          ...prev.checkedDocsByRecord,
          [selectedRecord.id]: [...current],
        },
      };
    });
    announce('Checklist updated locally.');
  }

  function handleGenerateEnquiry(event) {
    event.preventDefault();
    if (!selectedRecord) return;
    setFormError('');
    const result = buildEnquiryDraft(
      selectedRecord,
      {
        topic: enquiryTopic,
        specificQuestions: enquiryQuestions,
        ackRef: ackRefInput,
      },
      depEval,
    );
    setEnquiryDraft(result.draftText);
    if (result.redactionCount > 0) {
      announce(
        `Enquiry draft generated. ${result.redactionCount} sensitive item(s) redacted automatically (${result.redactedCategories.join(', ')}).`,
      );
    } else {
      announce('Enquiry draft generated locally. Nothing has been submitted externally.');
    }
  }

  function handleAddAck(event) {
    event.preventDefault();
    if (!selectedRecord) return;
    setFormError('');
    const result = createAcknowledgementEntry({
      refRaw: ackRefInput,
      channel: ackChannelInput,
      summary: ackSummaryInput,
    });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    const historyItem = {
      id: `sh-ack-${Date.now()}`,
      timestamp: result.entry.submittedDate,
      statusId: selectedRecord.publishedStatusId,
      layer: 'private_note',
      summary: `Masked acknowledgement reference logged locally (${result.entry.refMasked}).`,
    };
    setPersisted((prev) => ({
      ...prev,
      acksByRecord: {
        ...prev.acksByRecord,
        [selectedRecord.id]: [...(prev.acksByRecord[selectedRecord.id] || []), result.entry],
      },
      historyByRecord: {
        ...prev.historyByRecord,
        [selectedRecord.id]: [...(prev.historyByRecord[selectedRecord.id] || []), historyItem],
      },
    }));
    setAckRefInput('');
    setAckChannelInput('');
    setAckSummaryInput('');
    announce(`Acknowledgement reference masked and logged as ${result.entry.refMasked}.`);
  }

  function handleAddFollowUp(event) {
    event.preventDefault();
    if (!selectedRecord) return;
    setFormError('');
    const result = createFollowUpAction({
      label: followUpLabel,
      ownerRole: followUpRole,
      targetDate: followUpDate,
      note: followUpNote,
    });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    setPersisted((prev) => ({
      ...prev,
      followUpsByRecord: {
        ...prev.followUpsByRecord,
        [selectedRecord.id]: [...(prev.followUpsByRecord[selectedRecord.id] || []), result.entry],
      },
    }));
    setFollowUpLabel('');
    setFollowUpRole('');
    setFollowUpDate('');
    setFollowUpNote('');
    announce('Follow-up action saved locally.');
  }

  function handleAddObservation(event) {
    event.preventDefault();
    if (!selectedRecord) return;
    setFormError('');
    const result = createCommunityObservation({
      authorAlias: obsAlias,
      summary: obsSummary,
    });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    const historyItem = {
      id: `sh-obs-${Date.now()}`,
      timestamp: result.entry.createdAt,
      statusId: selectedRecord.publishedStatusId,
      layer: 'community_observation',
      summary: 'Unverified community observation added (not an official finding).',
    };
    setPersisted((prev) => ({
      ...prev,
      observationsByRecord: {
        ...prev.observationsByRecord,
        [selectedRecord.id]: [
          ...(prev.observationsByRecord[selectedRecord.id] || []),
          result.entry,
        ],
      },
      historyByRecord: {
        ...prev.historyByRecord,
        [selectedRecord.id]: [...(prev.historyByRecord[selectedRecord.id] || []), historyItem],
      },
    }));
    setObsAlias('');
    setObsSummary('');
    announce(
      result.redactionCount > 0
        ? `Unverified observation saved with ${result.redactionCount} redaction(s).`
        : 'Unverified community observation saved separately from official records.',
    );
  }

  function handleAddPrivateNote(event) {
    event.preventDefault();
    if (!selectedRecord) return;
    setFormError('');
    const result = createPrivateNote({ text: privateNoteText });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    setPersisted((prev) => ({
      ...prev,
      privateNotesByRecord: {
        ...prev.privateNotesByRecord,
        [selectedRecord.id]: [
          ...(prev.privateNotesByRecord[selectedRecord.id] || []),
          result.entry,
        ],
      },
    }));
    setPrivateNoteText('');
    announce(
      result.redactionCount > 0
        ? `Private note saved locally with ${result.redactionCount} redaction(s).`
        : 'Private note saved locally in this browser only.',
    );
  }

  function handleSubmitCorrection(event) {
    event.preventDefault();
    if (!selectedRecord) return;
    setFormError('');
    const result = createCorrectionFlag({
      recordId: selectedRecord.id,
      recordTitle: selectedRecord.assetTitle,
      reasonId: corrReasonId,
      suggestedOfficialUrl: corrUrl,
      details: corrDetails,
    });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    setPersisted((prev) => ({
      ...prev,
      correctionFlags: [result.entry, ...prev.correctionFlags],
    }));
    setCorrUrl('');
    setCorrDetails('');
    announce('Correction flag recorded locally with status awaiting_verification.');
  }

  function handleExportMarkdown() {
    if (!selectedRecord) return;
    const md = buildChecklistMarkdown(selectedRecord, {
      checkedDocIds,
      includeCommunityObservations: includeObsInExport,
      includePrivateNotes: includeNotesInExport,
      observations: selectedRecord.communityObservations,
      privateNotes: selectedRecord.privateNotes,
      enquiryDraft,
    });
    triggerTextDownload(`${selectedRecord.id}-checklist.md`, md, 'text/markdown;charset=utf-8');
    announce('Markdown checklist downloaded.');
  }

  function handleExportJson() {
    if (!selectedRecord) return;
    const json = buildStructuredJsonExport(selectedRecord, {
      checkedDocIds,
      includeCommunityObservations: includeObsInExport,
      includePrivateNotes: includeNotesInExport,
      observations: selectedRecord.communityObservations,
      privateNotes: selectedRecord.privateNotes,
      acknowledgementRefs: selectedRecord.acknowledgementRefs,
      followUpActions: selectedRecord.followUpActions,
      correctionFlags: recordFlags,
    });
    triggerTextDownload(`${selectedRecord.id}-register.json`, json, 'application/json;charset=utf-8');
    announce('Structured JSON export downloaded with segregated record layers.');
  }

  function handlePrintChecklist() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
      announce('Opened print preview for checklist.');
    }
  }

  function handleClearLocalData() {
    clearRegisterState(storageKey);
    setPersisted({
      checkedDocsByRecord: {},
      observationsByRecord: {},
      privateNotesByRecord: {},
      acksByRecord: {},
      followUpsByRecord: {},
      historyByRecord: {},
      correctionFlags: [],
    });
    setEnquiryDraft('');
    setFormError('');
    announce('All local browser notes, drafts, flags, and checkmarks cleared.');
  }

  return (
    <main className="section calr-workspace" id="calr-main-content">
      <a className="calr-skip-link" href="#calr-register-content">
        Skip to register records
      </a>
      <div className="container">
        <Link className="calr-back-link calr-link" to="/learn">
          ← Back to civic learning tools
        </Link>

        <header className="calr-header">
          <p className="calr-kicker">
            Civic Transparency &amp; Process Guidance · Local-Only Browser Register
          </p>
          <h1>Public Community Asset Lease Renewal &amp; Fee Disclosure Register</h1>
          <p className="calr-lead">
            Find authoritative public portal pointers, review lease renewal notices and process
            stages, prepare redacted enquiries, log masked acknowledgements, and flag stale or
            unavailable sources.
          </p>
        </header>

        <div className="calr-callout-grid" aria-label="Important disclosures">
          <div className="calr-callout calr-callout--official">
            <strong>Official guidance boundary:</strong> {NON_ADJUDICATION_NOTICE}
          </div>
          <div className="calr-callout calr-callout--privacy">
            <strong>Privacy protection:</strong> {PRIVACY_NOTICE}
          </div>
          <div className="calr-callout calr-callout--warn">
            <strong>Reliability policy:</strong> {NO_FABRICATION_NOTICE}
          </div>
        </div>

        <section className="calr-layer-legend" aria-label="Record layer distinctions">
          {RECORD_LAYERS.map((layer) => (
            <div key={layer.id} className="calr-layer-card">
              <span className={`calr-badge calr-badge--${layer.badgeTone}`}>{layer.label}</span>
              <p>{layer.description}</p>
            </div>
          ))}
        </section>

        <div className="calr-live" role="status" aria-live="polite">
          {liveMessage}
        </div>

        <section className="calr-state-toolbar calr-no-print" aria-label="Register feed status">
          <div>
            <strong>Summary:</strong> {enrichedRecords.length} illustrative records ·{' '}
            {staleCount} stale source{staleCount === 1 ? '' : 's'} · {unavailableCount} unavailable
            source{unavailableCount === 1 ? '' : 's'} · Reference date: {referenceDate}
          </div>
          <div className="calr-state-buttons" role="group" aria-label="Simulate register feed states">
            {[
              { id: 'ready', label: 'Ready' },
              { id: 'loading', label: 'Preview Loading' },
              { id: 'error', label: 'Preview Error' },
              { id: 'unavailable', label: 'Preview Unavailable Source' },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                className={`calr-btn ${viewState === mode.id ? 'calr-btn--active' : ''}`}
                aria-pressed={viewState === mode.id}
                onClick={() => {
                  setViewState(mode.id);
                  announce(`Register state set to ${mode.label}.`);
                }}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </section>

        <div id="calr-register-content">
          {viewState === 'loading' && (
            <section
              className="calr-state-box"
              role="status"
              aria-busy="true"
              aria-live="polite"
            >
              <h2>Loading Register Records…</h2>
              <p>
                Validating official source domains, freshness dates, and masked references locally.
              </p>
            </section>
          )}

          {viewState === 'error' && (
            <section className="calr-callout calr-callout--error" role="alert">
              <h2>Unable to Load Register Data</h2>
              <p>
                A simulated read error prevented the register feed from loading. Your private notes
                remain intact in local browser storage. Verify official notices directly on{' '}
                <a className="calr-link" href="https://igod.gov.in/districts" target="_blank" rel="noreferrer">
                  igod.gov.in/districts
                </a>
                .
              </p>
              <div className="calr-actions-row">
                <button
                  type="button"
                  className="calr-btn calr-btn--primary"
                  onClick={() => {
                    setViewState('ready');
                    announce('Register reloaded successfully.');
                  }}
                >
                  Retry Loading Register
                </button>
              </div>
            </section>
          )}

          {viewState === 'unavailable' && (
            <section className="calr-callout calr-callout--warn" role="alert">
              <h2>Authoritative Source Feed Temporarily Unavailable</h2>
              <p>
                The linked official circular feed could not be reached for live verification. No
                fees, deadlines, contacts, or renewal outcomes are estimated while the source is
                unavailable.
              </p>
              <ul>
                {REPORTING_CHANNELS.map((channel) => (
                  <li key={channel.id}>
                    <a className="calr-link" href={channel.url} target="_blank" rel="noreferrer">
                      {channel.label}
                    </a>{' '}
                    — {channel.note}
                  </li>
                ))}
              </ul>
              <div className="calr-actions-row">
                <button
                  type="button"
                  className="calr-btn calr-btn--primary"
                  onClick={() => {
                    setViewState('ready');
                    announce('Returned to local register view.');
                  }}
                >
                  Return to Available Records
                </button>
              </div>
            </section>
          )}

          {viewState === 'ready' && (
            <>
              <section
                className="calr-panel calr-filters-panel"
                aria-labelledby="calr-filters-heading"
              >
                <h2 id="calr-filters-heading">Search &amp; Filter Register</h2>
                <div className="calr-filters-grid">
                  <div className="calr-field">
                    <label htmlFor="calr-search">Search records or sources</label>
                    <input
                      id="calr-search"
                      className="calr-input"
                      type="search"
                      placeholder="e.g., community hall, MCGM, market"
                      value={filters.search}
                      onChange={(e) => updateFilter('search', e.target.value)}
                    />
                  </div>
                  <div className="calr-field">
                    <label htmlFor="calr-jurisdiction">Jurisdiction</label>
                    <select
                      id="calr-jurisdiction"
                      className="calr-select"
                      value={filters.jurisdictionId}
                      onChange={(e) => updateFilter('jurisdictionId', e.target.value)}
                    >
                      <option value="all">All jurisdictions</option>
                      {JURISDICTIONS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="calr-field">
                    <label htmlFor="calr-authority">Responsible authority</label>
                    <select
                      id="calr-authority"
                      className="calr-select"
                      value={filters.authorityId}
                      onChange={(e) => updateFilter('authorityId', e.target.value)}
                    >
                      <option value="all">All authorities</option>
                      {RESPONSIBLE_AUTHORITIES.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="calr-field">
                    <label htmlFor="calr-category">Asset category</label>
                    <select
                      id="calr-category"
                      className="calr-select"
                      value={filters.categoryId}
                      onChange={(e) => updateFilter('categoryId', e.target.value)}
                    >
                      <option value="all">All categories</option>
                      {ASSET_CATEGORIES.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="calr-field">
                    <label htmlFor="calr-status">Published status</label>
                    <select
                      id="calr-status"
                      className="calr-select"
                      value={filters.publishedStatusId}
                      onChange={(e) => updateFilter('publishedStatusId', e.target.value)}
                    >
                      <option value="all">All statuses</option>
                      {PUBLISHED_STATUSES.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="calr-field">
                    <label htmlFor="calr-freshness">Source freshness</label>
                    <select
                      id="calr-freshness"
                      className="calr-select"
                      value={filters.freshness}
                      onChange={(e) => updateFilter('freshness', e.target.value)}
                    >
                      <option value="all">All freshness levels</option>
                      <option value="fresh">Fresh (≤ 90 days)</option>
                      <option value="stale">Stale (&gt; 90 days)</option>
                      <option value="unavailable">Source unavailable</option>
                    </select>
                  </div>
                  <div className="calr-field">
                    <label htmlFor="calr-date-from">Record date from</label>
                    <input
                      id="calr-date-from"
                      className="calr-input"
                      type="date"
                      value={filters.dateFrom}
                      onChange={(e) => updateFilter('dateFrom', e.target.value)}
                    />
                  </div>
                  <div className="calr-field">
                    <label htmlFor="calr-date-to">Record date to</label>
                    <input
                      id="calr-date-to"
                      className="calr-input"
                      type="date"
                      value={filters.dateTo}
                      onChange={(e) => updateFilter('dateTo', e.target.value)}
                    />
                  </div>
                  <div className="calr-field">
                    <label htmlFor="calr-sort">Sort order</label>
                    <select
                      id="calr-sort"
                      className="calr-select"
                      value={filters.sortBy}
                      onChange={(e) => updateFilter('sortBy', e.target.value)}
                    >
                      <option value="date_desc">Newest record date</option>
                      <option value="date_asc">Oldest record date</option>
                      <option value="stale_first">Stale &amp; unavailable first</option>
                      <option value="title_asc">Title (A–Z)</option>
                    </select>
                  </div>
                </div>
                <div className="calr-actions-row">
                  <button type="button" className="calr-btn" onClick={resetFilters}>
                    Clear Filters
                  </button>
                  <button type="button" className="calr-btn" onClick={handleClearLocalData}>
                    Clear Local Browser Data
                  </button>
                </div>
              </section>

              {filteredRecords.length === 0 ? (
                <section className="calr-state-box" role="status" aria-live="polite">
                  <h2>No Matching Register Records</h2>
                  <p>
                    No entries matched your current search and filter combination. Clear filters to
                    view all available records.
                  </p>
                  <button type="button" className="calr-btn calr-btn--primary" onClick={resetFilters}>
                    Reset Search &amp; Filters
                  </button>
                </section>
              ) : (
                <div className="calr-layout">
                  <section aria-labelledby="calr-list-heading">
                    <h2 id="calr-list-heading">
                      Register Entries ({filteredRecords.length})
                    </h2>
                    <ul className="calr-record-list">
                      {filteredRecords.map((record) => {
                        const isSelected = selectedRecord?.id === record.id;
                        const freshness = record.sourceValidation?.freshness || 'unknown';
                        return (
                          <li key={record.id}>
                            <button
                              type="button"
                              className="calr-record-btn"
                              aria-current={isSelected ? 'true' : undefined}
                              onClick={() => {
                                setSelectedRecordId(record.id);
                                setEnquiryDraft('');
                                setFormError('');
                                announce(`Selected ${record.assetTitle}.`);
                              }}
                            >
                              <span className="calr-record-title">{record.assetTitle}</span>
                              <span className="calr-record-meta">
                                Ref: {record.leaseReferenceMasked} · {record.jurisdictionLabel}
                              </span>
                              <span className="calr-record-meta">
                                {record.authorityLabel} · {record.recordDate}
                              </span>
                              <span className="calr-badge-row">
                                <span className="calr-badge calr-badge--official">
                                  {record.statusLabel}
                                </span>
                                <span className={`calr-badge calr-badge--${freshness}`}>
                                  {freshness === 'fresh'
                                    ? 'Source Fresh'
                                    : freshness === 'stale'
                                      ? 'Stale Source'
                                      : 'Source Unavailable'}
                                </span>
                                {record.isSyntheticDemo && (
                                  <span className="calr-badge calr-badge--demo">
                                    Synthetic Sample
                                  </span>
                                )}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>

                  {selectedRecord && (
                    <section className="calr-panel" aria-labelledby="calr-detail-heading">
                      <h2 id="calr-detail-heading">{selectedRecord.assetTitle}</h2>
                      <div className="calr-badge-row">
                        <span className="calr-badge calr-badge--official">
                          Public Official Record Layer
                        </span>
                        <span className="calr-badge calr-badge--demo">
                          {selectedRecord.statusLabel}
                        </span>
                        {selectedRecord.isSyntheticDemo && (
                          <span className="calr-badge calr-badge--demo">
                            Illustrative Synthetic Record
                          </span>
                        )}
                      </div>

                      {selectedRecord.sourceValidation?.warnings?.map((warning) => (
                        <div
                          key={warning}
                          className={`calr-callout ${
                            selectedRecord.isUnavailableSource
                              ? 'calr-callout--error'
                              : 'calr-callout--warn'
                          }`}
                          role="alert"
                        >
                          {warning}
                        </div>
                      ))}

                      {formError && (
                        <div className="calr-callout calr-callout--error" role="alert">
                          {formError}
                        </div>
                      )}

                      <div
                        className="calr-tablist"
                        role="tablist"
                        aria-label="Selected register record sections"
                      >
                        {DETAIL_TABS.map((tab, idx) => (
                          <button
                            key={tab.id}
                            ref={(el) => {
                              tabRefs.current[idx] = el;
                            }}
                            id={`calr-tab-${tab.id}`}
                            type="button"
                            role="tab"
                            className="calr-tab"
                            aria-selected={activeTab === tab.id}
                            aria-controls={`calr-panel-${tab.id}`}
                            tabIndex={activeTab === tab.id ? 0 : -1}
                            onClick={() => setActiveTab(tab.id)}
                            onKeyDown={(e) => handleTabKeyDown(e, idx)}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      {activeTab === 'official' && (
                        <div
                          id="calr-panel-official"
                          role="tabpanel"
                          aria-labelledby="calr-tab-official"
                        >
                          <h3>Official Record Metadata &amp; Fee Disclosure</h3>
                          <dl className="calr-dl">
                            <dt>Masked Reference</dt>
                            <dd>{selectedRecord.leaseReferenceMasked}</dd>
                            <dt>Jurisdiction</dt>
                            <dd>{selectedRecord.jurisdictionLabel}</dd>
                            <dt>Responsible Authority</dt>
                            <dd>{selectedRecord.authorityLabel}</dd>
                            <dt>Category</dt>
                            <dd>{selectedRecord.categoryLabel}</dd>
                            <dt>Record Date</dt>
                            <dd>{selectedRecord.recordDate || NOT_PUBLISHED_LABEL}</dd>
                            <dt>Published Status</dt>
                            <dd>
                              <strong>{selectedRecord.statusLabel}</strong> —{' '}
                              {selectedRecord.statusDescription}
                            </dd>
                            <dt>Fee Disclosure</dt>
                            <dd>
                              {selectedRecord.feeDisclosure?.amountDisplay || NOT_PUBLISHED_LABEL}
                              <br />
                              <small>{selectedRecord.feeDisclosure?.basisNote}</small>
                            </dd>
                            <dt>Official Contact / Deadline / Eligibility</dt>
                            <dd>{NOT_PUBLISHED_LABEL}</dd>
                          </dl>

                          <h3>Source Provenance</h3>
                          {selectedRecord.source ? (
                            <dl className="calr-dl">
                              <dt>Source Title</dt>
                              <dd>{selectedRecord.source.title}</dd>
                              <dt>Official URL</dt>
                              <dd>
                                <a
                                  className="calr-link"
                                  href={selectedRecord.source.officialUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {selectedRecord.source.officialUrl}
                                </a>
                              </dd>
                              <dt>Jurisdiction</dt>
                              <dd>{selectedRecord.source.jurisdiction}</dd>
                              <dt>Publication / Effective Date</dt>
                              <dd>{selectedRecord.source.publicationOrEffectiveDate}</dd>
                              <dt>Last Verified Date</dt>
                              <dd>
                                {selectedRecord.source.lastVerifiedDate || 'Unavailable'} (
                                {selectedRecord.sourceValidation.freshness}
                                {selectedRecord.sourceValidation.ageDays !== null
                                  ? `, ${selectedRecord.sourceValidation.ageDays} days ago`
                                  : ''}
                                )
                              </dd>
                            </dl>
                          ) : (
                            <p>No official source linked.</p>
                          )}

                          <h3>Process Stages</h3>
                          <ol className="calr-stage-list">
                            {PROCESS_STAGES.map((stage) => (
                              <li key={stage.id} className="calr-stage-item">
                                <strong>
                                  {stage.order}. {stage.label}
                                </strong>
                                <p className="calr-field-help">{stage.description}</p>
                              </li>
                            ))}
                          </ol>

                          <h3>Published Notices</h3>
                          {selectedRecord.notices.length === 0 ? (
                            <p>No notice pointers are currently available for this record.</p>
                          ) : (
                            <ul className="calr-item-list">
                              {selectedRecord.notices.map((notice) => (
                                <li key={notice.id} className="calr-item-card">
                                  <span className="calr-badge calr-badge--official">
                                    Official Notice Pointer
                                  </span>{' '}
                                  <strong>{notice.title}</strong>
                                  <p className="calr-field-help">
                                    Ref: {notice.referenceMasked} · Type: {notice.noticeType} ·
                                    Issued: {notice.issuedDate}
                                  </p>
                                  <p>{notice.summary}</p>
                                </li>
                              ))}
                            </ul>
                          )}

                          <h3>Milestones &amp; Status History</h3>
                          <div className="calr-table-wrap">
                            <table className="calr-table">
                              <caption>Status history for {selectedRecord.assetTitle}</caption>
                              <thead>
                                <tr>
                                  <th scope="col">Date</th>
                                  <th scope="col">Layer</th>
                                  <th scope="col">Status</th>
                                  <th scope="col">Summary</th>
                                </tr>
                              </thead>
                              <tbody>
                                {selectedRecord.statusHistory.map((entry) => (
                                  <tr key={entry.id}>
                                    <td>{entry.timestamp}</td>
                                    <td>
                                      {entry.layer === 'official_record'
                                        ? 'Official Record'
                                        : entry.layer === 'community_observation'
                                          ? 'Community (Unverified)'
                                          : 'Private Note Log'}
                                    </td>
                                    <td>{getStatusMeta(entry.statusId).label}</td>
                                    <td>{entry.summary}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {activeTab === 'checklist' && depEval && (
                        <div
                          id="calr-panel-checklist"
                          role="tabpanel"
                          aria-labelledby="calr-tab-checklist"
                        >
                          <h3>Document Dependency Checklist</h3>
                          <p>
                            Required documents ready:{' '}
                            <strong>
                              {depEval.completedRequired}/{depEval.requiredCount}
                            </strong>{' '}
                            · Blocked by unmet dependencies: <strong>{depEval.blockedCount}</strong>
                          </p>
                          <ul className="calr-checklist">
                            {depEval.items.map((item) => (
                              <li key={item.id} className="calr-check-item">
                                <label className="calr-check-label">
                                  <input
                                    type="checkbox"
                                    checked={item.checked}
                                    onChange={() => toggleDocCheck(item.id)}
                                  />
                                  <span>
                                    {item.label}{' '}
                                    <span
                                      className={`calr-badge calr-badge--${
                                        item.readiness === 'completed'
                                          ? 'fresh'
                                          : item.readiness === 'blocked'
                                            ? 'blocked'
                                            : 'official'
                                      }`}
                                    >
                                      {item.readiness}
                                    </span>
                                  </span>
                                </label>
                                <p className="calr-field-help">
                                  Stage: {item.stageLabel} · {item.required ? 'Required' : 'Optional'}
                                  {item.unmetDependencyLabels.length > 0
                                    ? ` · Depends on: ${item.unmetDependencyLabels.join('; ')}`
                                    : ''}
                                </p>
                                <p className="calr-field-help">{item.description}</p>
                              </li>
                            ))}
                          </ul>

                          <h3>Print or Export Checklist</h3>
                          <p className="calr-field-help">
                            By default, exports contain only the Official Record layer and checklist
                            status. Opt in explicitly if you want to include unverified observations
                            or private notes.
                          </p>
                          <div className="calr-actions-row">
                            <label className="calr-check-label">
                              <input
                                type="checkbox"
                                checked={includeObsInExport}
                                onChange={(e) => setIncludeObsInExport(e.target.checked)}
                              />
                              <span>Include unverified community observations</span>
                            </label>
                            <label className="calr-check-label">
                              <input
                                type="checkbox"
                                checked={includeNotesInExport}
                                onChange={(e) => setIncludeNotesInExport(e.target.checked)}
                              />
                              <span>Include private user notes</span>
                            </label>
                          </div>
                          <div className="calr-actions-row">
                            <button
                              type="button"
                              className="calr-btn calr-btn--primary"
                              onClick={handlePrintChecklist}
                            >
                              Print Checklist
                            </button>
                            <button
                              type="button"
                              className="calr-btn"
                              onClick={handleExportMarkdown}
                            >
                              Export Markdown (.md)
                            </button>
                            <button
                              type="button"
                              className="calr-btn"
                              onClick={handleExportJson}
                            >
                              Export JSON (.json)
                            </button>
                          </div>
                        </div>
                      )}

                      {activeTab === 'enquiry' && (
                        <div
                          id="calr-panel-enquiry"
                          role="tabpanel"
                          aria-labelledby="calr-tab-enquiry"
                        >
                          <h3>Prepare a Redacted Enquiry</h3>
                          <p className="calr-field-help">
                            Generates a local draft referencing the verified official source. Do not
                            include passwords, OTPs, full ID numbers, or bank details.
                          </p>
                          <form onSubmit={handleGenerateEnquiry}>
                            <div className="calr-field">
                              <label htmlFor="calr-enquiry-topic">Enquiry topic</label>
                              <input
                                id="calr-enquiry-topic"
                                className="calr-input"
                                value={enquiryTopic}
                                onChange={(e) => setEnquiryTopic(e.target.value)}
                                placeholder="e.g., Published fee disclosure circular for current term"
                              />
                            </div>
                            <div className="calr-field">
                              <label htmlFor="calr-enquiry-questions">
                                Specific public-record questions
                              </label>
                              <textarea
                                id="calr-enquiry-questions"
                                className="calr-textarea"
                                value={enquiryQuestions}
                                onChange={(e) => setEnquiryQuestions(e.target.value)}
                                placeholder="List specific circulars, effective dates, or public notice references to confirm."
                              />
                            </div>
                            <div className="calr-actions-row">
                              <button type="submit" className="calr-btn calr-btn--primary">
                                Generate Redacted Draft
                              </button>
                            </div>
                          </form>
                          {enquiryDraft && (
                            <pre className="calr-draft-preview" aria-label="Generated enquiry draft">
                              {enquiryDraft}
                            </pre>
                          )}

                          <h3>Acknowledgement References (Masked)</h3>
                          <ul className="calr-item-list">
                            {selectedRecord.acknowledgementRefs.length === 0 ? (
                              <li className="calr-item-card">No acknowledgements logged yet.</li>
                            ) : (
                              selectedRecord.acknowledgementRefs.map((ack) => (
                                <li key={ack.id} className="calr-item-card">
                                  <strong>{ack.refMasked}</strong> · {ack.submittedDate} ·{' '}
                                  {ack.channel}
                                  <p className="calr-field-help">{ack.summary}</p>
                                </li>
                              ))
                            )}
                          </ul>
                          <form onSubmit={handleAddAck}>
                            <div className="calr-form-grid">
                              <div className="calr-field">
                                <label htmlFor="calr-ack-ref">Acknowledgement reference</label>
                                <input
                                  id="calr-ack-ref"
                                  className="calr-input"
                                  value={ackRefInput}
                                  onChange={(e) => setAckRefInput(e.target.value)}
                                  placeholder="Will be masked before saving"
                                />
                              </div>
                              <div className="calr-field">
                                <label htmlFor="calr-ack-channel">Submission channel</label>
                                <input
                                  id="calr-ack-channel"
                                  className="calr-input"
                                  value={ackChannelInput}
                                  onChange={(e) => setAckChannelInput(e.target.value)}
                                  placeholder="e.g., Official municipal desk"
                                />
                              </div>
                            </div>
                            <div className="calr-field">
                              <label htmlFor="calr-ack-summary">Short summary</label>
                              <input
                                id="calr-ack-summary"
                                className="calr-input"
                                value={ackSummaryInput}
                                onChange={(e) => setAckSummaryInput(e.target.value)}
                                placeholder="e.g., Requested latest published fee circular"
                              />
                            </div>
                            <div className="calr-actions-row">
                              <button type="submit" className="calr-btn">
                                Log Masked Acknowledgement
                              </button>
                            </div>
                          </form>

                          <h3>Follow-Up Actions</h3>
                          <ul className="calr-item-list">
                            {selectedRecord.followUpActions.length === 0 ? (
                              <li className="calr-item-card">No follow-up actions logged yet.</li>
                            ) : (
                              selectedRecord.followUpActions.map((fu) => (
                                <li key={fu.id} className="calr-item-card">
                                  <strong>{fu.label}</strong> ({fu.status})
                                  <p className="calr-field-help">
                                    Owner role: {fu.ownerRole} · {fu.targetDateLabel}
                                  </p>
                                  {fu.note && <p className="calr-field-help">{fu.note}</p>}
                                </li>
                              ))
                            )}
                          </ul>
                          <form onSubmit={handleAddFollowUp}>
                            <div className="calr-form-grid">
                              <div className="calr-field">
                                <label htmlFor="calr-fu-label">Follow-up action</label>
                                <input
                                  id="calr-fu-label"
                                  className="calr-input"
                                  value={followUpLabel}
                                  onChange={(e) => setFollowUpLabel(e.target.value)}
                                  placeholder="e.g., Recheck official notice board after review"
                                />
                              </div>
                              <div className="calr-field">
                                <label htmlFor="calr-fu-role">Role label (no personal ID)</label>
                                <input
                                  id="calr-fu-role"
                                  className="calr-input"
                                  value={followUpRole}
                                  onChange={(e) => setFollowUpRole(e.target.value)}
                                  placeholder="e.g., Resident"
                                />
                              </div>
                              <div className="calr-field">
                                <label htmlFor="calr-fu-date">Personal reminder date</label>
                                <input
                                  id="calr-fu-date"
                                  className="calr-input"
                                  type="date"
                                  value={followUpDate}
                                  onChange={(e) => setFollowUpDate(e.target.value)}
                                />
                              </div>
                            </div>
                            <div className="calr-field">
                              <label htmlFor="calr-fu-note">Optional note</label>
                              <input
                                id="calr-fu-note"
                                className="calr-input"
                                value={followUpNote}
                                onChange={(e) => setFollowUpNote(e.target.value)}
                              />
                            </div>
                            <div className="calr-actions-row">
                              <button type="submit" className="calr-btn">
                                Add Follow-Up Action
                              </button>
                            </div>
                          </form>
                        </div>
                      )}

                      {activeTab === 'layers' && (
                        <div
                          id="calr-panel-layers"
                          role="tabpanel"
                          aria-labelledby="calr-tab-layers"
                        >
                          <div className="calr-callout calr-callout--community">
                            <span className="calr-badge calr-badge--community">
                              Unverified Community Observations
                            </span>
                            <p>
                              Observations below are resident-submitted notes awaiting official
                              verification. They are <strong>never</strong> presented as official
                              findings or allegations.
                            </p>
                          </div>
                          <ul className="calr-item-list">
                            {selectedRecord.communityObservations.length === 0 ? (
                              <li className="calr-item-card">
                                No community observations logged for this record.
                              </li>
                            ) : (
                              selectedRecord.communityObservations.map((obs) => (
                                <li key={obs.id} className="calr-item-card">
                                  <span className="calr-badge calr-badge--community">
                                    Unverified — Not an Official Finding
                                  </span>{' '}
                                  <strong>{obs.authorAlias}</strong> · {obs.createdAt}
                                  <p>{obs.summary}</p>
                                </li>
                              ))
                            )}
                          </ul>
                          <form onSubmit={handleAddObservation}>
                            <div className="calr-field">
                              <label htmlFor="calr-obs-alias">Contributor alias (optional)</label>
                              <input
                                id="calr-obs-alias"
                                className="calr-input"
                                value={obsAlias}
                                onChange={(e) => setObsAlias(e.target.value)}
                                placeholder="e.g., Ward resident (alias)"
                              />
                            </div>
                            <div className="calr-field">
                              <label htmlFor="calr-obs-summary">
                                Observation summary (PII automatically redacted)
                              </label>
                              <textarea
                                id="calr-obs-summary"
                                className="calr-textarea"
                                value={obsSummary}
                                onChange={(e) => setObsSummary(e.target.value)}
                                placeholder="Describe factual, publicly observable details without accusing individuals or adding personal IDs."
                              />
                            </div>
                            <div className="calr-actions-row">
                              <button type="submit" className="calr-btn">
                                Log Unverified Observation
                              </button>
                            </div>
                          </form>

                          <div className="calr-callout calr-callout--private">
                            <span className="calr-badge calr-badge--private">
                              Private User Notes (Local Only)
                            </span>
                            <p>
                              Stored exclusively in this browser and excluded from exports unless
                              you explicitly opt in. Never enter passwords, OTPs, or ID numbers.
                            </p>
                          </div>
                          <ul className="calr-item-list">
                            {selectedRecord.privateNotes.length === 0 ? (
                              <li className="calr-item-card">No private notes saved.</li>
                            ) : (
                              selectedRecord.privateNotes.map((note) => (
                                <li key={note.id} className="calr-item-card">
                                  <span className="calr-badge calr-badge--private">
                                    Private Note
                                  </span>{' '}
                                  · {note.createdAt}
                                  <p>{note.text}</p>
                                </li>
                              ))
                            )}
                          </ul>
                          <form onSubmit={handleAddPrivateNote}>
                            <div className="calr-field">
                              <label htmlFor="calr-private-note">
                                Add private local note (redacted automatically)
                              </label>
                              <textarea
                                id="calr-private-note"
                                className="calr-textarea"
                                value={privateNoteText}
                                onChange={(e) => setPrivateNoteText(e.target.value)}
                                placeholder="Personal checklist reminders for your next enquiry."
                              />
                            </div>
                            <div className="calr-actions-row">
                              <button type="submit" className="calr-btn">
                                Save Private Note
                              </button>
                            </div>
                          </form>
                        </div>
                      )}

                      {activeTab === 'correction' && (
                        <div
                          id="calr-panel-correction"
                          role="tabpanel"
                          aria-labelledby="calr-tab-correction"
                        >
                          <h3>Flag Stale, Unavailable, or Incorrect Source Metadata</h3>
                          <p className="calr-field-help">
                            Flags are stored locally with status{' '}
                            <strong>awaiting_verification</strong> so official records are never
                            silently overwritten.
                          </p>
                          <form onSubmit={handleSubmitCorrection}>
                            <div className="calr-form-grid">
                              <div className="calr-field">
                                <label htmlFor="calr-corr-reason">Correction reason</label>
                                <select
                                  id="calr-corr-reason"
                                  className="calr-select"
                                  value={corrReasonId}
                                  onChange={(e) => setCorrReasonId(e.target.value)}
                                >
                                  {CORRECTION_REASONS.map((reason) => (
                                    <option key={reason.id} value={reason.id}>
                                      {reason.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="calr-field">
                                <label htmlFor="calr-corr-url">
                                  Replacement official URL (optional)
                                </label>
                                <input
                                  id="calr-corr-url"
                                  className="calr-input"
                                  type="url"
                                  value={corrUrl}
                                  onChange={(e) => setCorrUrl(e.target.value)}
                                  placeholder="https://example.gov.in/..."
                                />
                              </div>
                            </div>
                            <div className="calr-field">
                              <label htmlFor="calr-corr-details">Issue description</label>
                              <textarea
                                id="calr-corr-details"
                                className="calr-textarea"
                                value={corrDetails}
                                onChange={(e) => setCorrDetails(e.target.value)}
                                placeholder="Describe what is outdated, broken, or missing without personal identifiers."
                              />
                            </div>
                            <div className="calr-actions-row">
                              <button type="submit" className="calr-btn calr-btn--primary">
                                Submit Correction Flag
                              </button>
                            </div>
                          </form>

                          <h3>Logged Correction Flags</h3>
                          <ul className="calr-item-list">
                            {recordFlags.length === 0 ? (
                              <li className="calr-item-card">
                                No correction flags logged for this record.
                              </li>
                            ) : (
                              recordFlags.map((flag) => (
                                <li key={flag.id} className="calr-item-card">
                                  <span className="calr-badge calr-badge--stale">
                                    {flag.status}
                                  </span>{' '}
                                  <strong>{flag.reasonLabel}</strong> · {flag.createdAt}
                                  <p>{flag.details}</p>
                                  {flag.suggestedOfficialUrl && (
                                    <p className="calr-field-help">
                                      Suggested official URL: {flag.suggestedOfficialUrl}
                                    </p>
                                  )}
                                </li>
                              ))
                            )}
                          </ul>

                          <h3>Official Formal Reporting &amp; Escalation Routes</h3>
                          <ul className="calr-item-list">
                            {REPORTING_CHANNELS.map((channel) => (
                              <li key={channel.id} className="calr-item-card">
                                <a
                                  className="calr-link"
                                  href={channel.url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <strong>{channel.label}</strong>
                                </a>
                                <p className="calr-field-help">{channel.note}</p>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </section>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
