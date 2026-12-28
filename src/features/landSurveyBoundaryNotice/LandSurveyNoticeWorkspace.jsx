import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CATALOG_REFERENCE_DATE,
  HEARING_STATUS_OPTIONS,
  HEARING_VERIFICATION_WARNING,
  MISSING_PAGE_OPTIONS,
  NON_DETERMINATION_NOTICE,
  PARTY_ROLE_OPTIONS,
  RECORD_CATEGORIES,
  SAMPLE_SURVEY_NOTICES,
  SYNTHETIC_FIXTURE_NOTICE,
  STATE_WORKFLOWS,
  USER_RECORD_NOTICE,
  BOUNDARY_DEMARCATION_PROCESSES,
  AREA_CORRECTION_PROCESSES,
  SUBDIVISION_PROCESSES,
  RECORD_MUTATION_PROCESSES,
  NEIGHBOUR_NOTICE_PROCEDURES,
} from './catalog';
import { maskParcelReference, maskSurveyReference, scanSensitiveInput } from './privacy';
import { clearWorkspaceState, loadWorkspaceState, saveWorkspaceState } from './storage';
import {
  addMapVersion,
  addRelatedParty,
  buildNeutralSummaryPacket,
  buildNoticeChronology,
  buildPreparedChecklist,
  evaluateBoundaryDemarcation,
  evaluateAreaCorrection,
  evaluateNoticeRecord,
  evaluateRecordMutation,
  evaluateSubdivision,
  normalizeNoticeRecord,
} from './surveyEngine';
import './workspace.css';

const TABS = [
  { id: 'overview', label: '1. Notice & State Records' },
  { id: 'maps-parties', label: '2. Map Versions, Hearings & Parties' },
  { id: 'checklist-chronology', label: '3. Chronology & Objection Checklist' },
  { id: 'export', label: '4. Neutral Summary Export' },
  { id: 'boundary-demarcation', label: '5. Boundary Demarcation' },
  { id: 'area-correction', label: '6. Area Correction' },
  { id: 'subdivision', label: '7. Subdivision' },
  { id: 'record-mutation', label: '8. Record Mutation' },
];

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildInitialNotices(initialNotices) {
  const source = Array.isArray(initialNotices) && initialNotices.length > 0
    ? initialNotices
    : SAMPLE_SURVEY_NOTICES;
  return source.map((n) => normalizeNoticeRecord(n));
}

export default function LandSurveyNoticeWorkspace({ initialNotices = null }) {
  const [savedState] = useState(() => (initialNotices ? null : loadWorkspaceState('default').state));
  const [notices, setNotices] = useState(() => {
    if (!initialNotices && Array.isArray(savedState?.notices) && savedState.notices.length > 0) {
      return savedState.notices.map((n) => normalizeNoticeRecord(n));
    }
    return buildInitialNotices(initialNotices);
  });
  const [activeNoticeId, setActiveNoticeId] = useState(
    () => savedState?.activeNoticeId || (notices[0] ? notices[0].id : ''),
  );
  const [checkedIdsByNotice, setCheckedIdsByNotice] = useState(
    () => savedState?.checkedIdsByNotice || {},
  );
  const [chronologyEventsByNotice, setChronologyEventsByNotice] = useState(
    () => savedState?.chronologyEventsByNotice || {},
  );
  const [activeTab, setActiveTab] = useState('overview');
  const [exportAllNotices, setExportAllNotices] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const storageNote = useRef(null);

  // Add new notice form state
  const [showNewNoticeForm, setShowNewNoticeForm] = useState(false);
  const [newNoticeState, setNewNoticeState] = useState('mh');
  const [newNoticeIssuer, setNewNoticeIssuer] = useState('');
  const [newVillageWard, setNewVillageWard] = useState('');
  const [newSurveyRef, setNewSurveyRef] = useState('');
  const [newParcelRef, setNewParcelRef] = useState('');
  const [newParcelType, setNewParcelType] = useState('single');
  const [newHearingDate, setNewHearingDate] = useState('');
  const [newHearingStatus, setNewHearingStatus] = useState('scheduled');

  // Add party form
  const [partyLabel, setPartyLabel] = useState('');
  const [partyRole, setPartyRole] = useState('co_sharer');
  const [partyServed, setPartyServed] = useState('unknown');
  const [partyFeedback, setPartyFeedback] = useState('');

  // Add map version form
  const [mapSourceLabel, setMapSourceLabel] = useState('');
  const [mapDate, setMapDate] = useState('');
  const [mapArea, setMapArea] = useState('');
  const [mapScale, setMapScale] = useState('');
  const [mapDiscrepancy, setMapDiscrepancy] = useState('');

  // Add hearing update form
  const [hearingUpdateDate, setHearingUpdateDate] = useState('');
  const [hearingUpdateStatus, setHearingUpdateStatus] = useState('rescheduled');
  const [hearingUpdateNote, setHearingUpdateNote] = useState('');
  const [hearingUpdateConfirmed, setHearingUpdateConfirmed] = useState(false);

  // Add chronology milestone form
  const [milestoneDate, setMilestoneDate] = useState('');
  const [milestoneCategory, setMilestoneCategory] = useState('Record Request');
  const [milestoneSummary, setMilestoneSummary] = useState('');
  const [milestoneNote, setMilestoneNote] = useState('');

  const tabRefs = useRef([]);

  const activeNotice = useMemo(
    () => notices.find((n) => n.id === activeNoticeId) || notices[0],
    [notices, activeNoticeId],
  );

  const evaluation = useMemo(() => evaluateNoticeRecord(activeNotice), [activeNotice]);
  const { notice, stateWorkflow, mapConflicts, hearing, completeness, jointParcel } = evaluation;

  const checklist = useMemo(
    () => buildPreparedChecklist(notice, checkedIdsByNotice[notice.id] || {}),
    [notice, checkedIdsByNotice],
  );

  const chronology = useMemo(
    () => buildNoticeChronology(notice, chronologyEventsByNotice[notice.id] || []),
    [notice, chronologyEventsByNotice],
  );

  function selectNotice(id) {
    setActiveNoticeId(id);
  }

  function selectTab(id) {
    setActiveTab(id);
  }

  const summaryPacket = useMemo(
    () =>
      buildNeutralSummaryPacket({
        notices,
        activeNoticeId: exportAllNotices ? null : notice.id,
        checkedIdsByNotice,
        chronologyEventsByNotice,
      }),
    [notices, exportAllNotices, notice.id, checkedIdsByNotice, chronologyEventsByNotice],
  );

  useEffect(() => {
    if (initialNotices) return;
    const res = saveWorkspaceState('default', {
      notices,
      activeNoticeId: notice.id,
      checkedIdsByNotice,
      chronologyEventsByNotice,
    });
    storageNote.current.textContent = res.storageMode === 'localStorage'
        ? 'Draft notices and checklists are saved locally in this browser only (nothing is transmitted).'
        : 'Draft notices and checklists are kept in session memory only.';
  }, [initialNotices, notices, notice.id, checkedIdsByNotice, chronologyEventsByNotice]);

  const updateActiveNotice = (updater) => {
    setNotices((prev) =>
      prev.map((item) => {
        if (item.id !== notice.id) return item;
        const nextRaw = typeof updater === 'function' ? updater(item) : { ...item, ...updater };
        return normalizeNoticeRecord(nextRaw);
      }),
    );
  };

  const handleCreateNotice = (e) => {
    e.preventDefault();
    const created = normalizeNoticeRecord({
      id: `notice-${Date.now()}`,
      stateId: newNoticeState,
      noticeIssuer: newNoticeIssuer,
      villageOrWard: newVillageWard,
      rawSurveyRef: newSurveyRef,
      rawParcelRef: newParcelRef,
      parcelType: newParcelType,
      hearingDate: newHearingDate,
      hearingStatus: newHearingStatus,
      missingPages: [],
      relatedParties: [],
      mapVersions: [],
      notes: '',
    });
    setNotices((prev) => [...prev, created]);
    selectNotice(created.id);
    setShowNewNoticeForm(false);
    setNewNoticeIssuer('');
    setNewVillageWard('');
    setNewSurveyRef('');
    setNewParcelRef('');
    setNewHearingDate('');
    setAnnouncement(`Added notice ${created.maskedSurveyRef} with masked identifiers.`);
  };

  const handleRemoveActiveNotice = () => {
    if (notices.length <= 1) return;
    const remaining = notices.filter((n) => n.id !== notice.id);
    setNotices(remaining);
    selectNotice(remaining[0].id);
    setAnnouncement('Removed selected notice from workspace.');
  };

  const handleToggleMissingPage = (pageId) => {
    const exists = notice.missingPages.includes(pageId);
    const nextPages = exists
      ? notice.missingPages.filter((id) => id !== pageId)
      : [...notice.missingPages, pageId];
    updateActiveNotice({ missingPages: nextPages });
  };

  const handleAddParty = (e) => {
    e.preventDefault();
    const scan = scanSensitiveInput(partyLabel);
    const result = addRelatedParty(notice, {
      label: partyLabel,
      role: partyRole,
      noticeServed: partyServed,
    });
    updateActiveNotice(result.notice);
    setPartyLabel('');
    if (scan.blocked || result.piiDetected) {
      setPartyFeedback(
        `Sensitive personal identifier detected (${result.categories.join(', ')}) and automatically redacted into a privacy-safe label.`,
      );
    } else {
      setPartyFeedback(`Added privacy-safe party label: ${result.addedParty.label}`);
    }
  };

  const handleRemoveParty = (partyId) => {
    updateActiveNotice({
      relatedParties: notice.relatedParties.filter((p) => p.id !== partyId),
    });
  };

  const handleAddMapVersion = (e) => {
    e.preventDefault();
    if (!mapSourceLabel.trim()) return;
    const updated = addMapVersion(notice, {
      sourceLabel: mapSourceLabel,
      versionDate: mapDate,
      recordedArea: mapArea,
      scaleNote: mapScale,
      discrepancyNote: mapDiscrepancy,
    });
    updateActiveNotice(updated);
    setMapSourceLabel('');
    setMapDate('');
    setMapArea('');
    setMapScale('');
    setMapDiscrepancy('');
    setAnnouncement('Added map version record for comparison.');
  };

  const handleAddHearingUpdate = (e) => {
    e.preventDefault();
    if (!hearingUpdateDate.trim()) return;
    const nextHistory = [
      ...notice.hearingHistory,
      {
        date: hearingUpdateDate.trim(),
        status: hearingUpdateStatus,
        note: hearingUpdateNote.trim() || 'Updated hearing / measurement schedule',
        verifiedWithOffice: hearingUpdateConfirmed,
      },
    ];
    updateActiveNotice({
      hearingDate: hearingUpdateDate.trim(),
      hearingStatus: hearingUpdateStatus,
      hearingHistory: nextHistory,
    });
    setHearingUpdateDate('');
    setHearingUpdateNote('');
    setHearingUpdateConfirmed(false);
    setAnnouncement('Added hearing schedule update. Verify directly with issuing office.');
  };

  const handleToggleChecklist = (itemId) => {
    setCheckedIdsByNotice((prev) => {
      const current = prev[notice.id] || {};
      return {
        ...prev,
        [notice.id]: {
          ...current,
          [itemId]: !current[itemId],
        },
      };
    });
  };

  const handleAddMilestone = (e) => {
    e.preventDefault();
    if (!milestoneSummary.trim()) return;
    const newEvent = {
      id: `ms-${Date.now()}`,
      date: milestoneDate.trim(),
      category: milestoneCategory,
      summary: milestoneSummary.trim(),
      note: milestoneNote.trim(),
    };
    setChronologyEventsByNotice((prev) => ({
      ...prev,
      [notice.id]: [...(prev[notice.id] || []), newEvent],
    }));
    setMilestoneDate('');
    setMilestoneSummary('');
    setMilestoneNote('');
    setAnnouncement('Added chronology milestone.');
  };

  const handleResetWorkspace = () => {
    clearWorkspaceState('default');
    const resetNotices = buildInitialNotices(null);
    setNotices(resetNotices);
    setActiveNoticeId(resetNotices[0].id);
    setCheckedIdsByNotice({});
    setChronologyEventsByNotice({});
    setExportAllNotices(false);
    setAnnouncement('Cleared saved workspace data and restored synthetic sample notices.');
  };

  const handleTabKeyDown = (event, index) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const nextIdx =
      event.key === 'ArrowRight' ? (index + 1) % TABS.length : (index - 1 + TABS.length) % TABS.length;
    selectTab(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  return (
    <section className="section lsbn-workspace" aria-labelledby="lsbn-title">
      <div className="container">
        <Link to="/learn" className="lsbn-back-link">
          ← Back to Learn tools
        </Link>

        <header className="lsbn-header">
          <p className="lsbn-kicker">NSOC26 · Land Survey &amp; Demarcation Preparation (#5492)</p>
          <h1 id="lsbn-title">
            Government Land Survey Boundary Notice &amp; Objection Preparation Workspace
          </h1>
          <Link to="/learn/land-acquisition-planner">Preparing an acquisition objection or checking an award?</Link>
          <p className="lsbn-lead">
            Organize official boundary survey notices, compare map versions, track rescheduled hearings,
            manage joint-parcel co-sharer labels, and export a neutral, masked-by-default summary packet.
          </p>
        </header>

        <div className="lsbn-callout lsbn-callout--non-determination" role="note">
          <strong>Does not determine ownership, boundaries, or legal rights:</strong>{' '}
          {NON_DETERMINATION_NOTICE}
        </div>

        <div className="lsbn-callout lsbn-callout--hearing" role="alert">
          <strong>Verify hearing &amp; measurement dates directly:</strong>{' '}
          {HEARING_VERIFICATION_WARNING}
        </div>

        {notice.recordOrigin === 'synthetic_fixture' && (
          <div className="lsbn-callout" role="note">
            <strong>Synthetic sample:</strong> {SYNTHETIC_FIXTURE_NOTICE}
          </div>
        )}
        {notice.recordOrigin === 'user_entered' && (
          <div className="lsbn-callout" role="note">
            <strong>User-entered record:</strong> {USER_RECORD_NOTICE}
          </div>
        )}

        <div className="lsbn-notice-bar">
          <label className="lsbn-field lsbn-notice-select">
            <span>Active notice ({notices.length} in workspace)</span>
            <select
              value={notice.id}
              onChange={(e) => selectNotice(e.target.value)}
              aria-label="Select active land survey notice"
            >
              {notices.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title} — {n.maskedParcelRef} ({n.maskedSurveyRef})
                </option>
              ))}
            </select>
          </label>
          <div className="lsbn-notice-actions">
            <button
              type="button"
              className="lsbn-btn lsbn-btn--primary"
              onClick={() => setShowNewNoticeForm((v) => !v)}
            >
              {showNewNoticeForm ? 'Close new notice form' : '+ Add another notice'}
            </button>
            {notices.length > 1 && (
              <button type="button" className="lsbn-btn" onClick={handleRemoveActiveNotice}>
                Remove active notice
              </button>
            )}
          </div>
        </div>

        {showNewNoticeForm && (
          <form className="lsbn-card lsbn-form-grid" onSubmit={handleCreateNotice}>
            <h2>Add a survey or demarcation notice</h2>
            <p className="lsbn-muted">
              Parcel and survey references are masked automatically in summaries and exports. Avoid
              entering Aadhaar, PAN, phone numbers, or personal names.
            </p>
            <div className="lsbn-grid-2">
              <label className="lsbn-field">
                <span>State / Union Territory</span>
                <select value={newNoticeState} onChange={(e) => setNewNoticeState(e.target.value)}>
                  {Object.values(STATE_WORKFLOWS).map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="lsbn-field">
                <span>Notice issuer (office / designation)</span>
                <input
                  type="text"
                  value={newNoticeIssuer}
                  onChange={(e) => setNewNoticeIssuer(e.target.value)}
                  placeholder="e.g., TILR / Tahsildar Survey Office"
                  required
                />
              </label>
              <label className="lsbn-field">
                <span>Village / Ward / Taluk</span>
                <input
                  type="text"
                  value={newVillageWard}
                  onChange={(e) => setNewVillageWard(e.target.value)}
                  placeholder="e.g., Mauje Shirur, Ward 4"
                  required
                />
              </label>
              <label className="lsbn-field">
                <span>
                  Survey / Case reference (preview: {maskSurveyReference(newSurveyRef)})
                </span>
                <input
                  type="text"
                  value={newSurveyRef}
                  onChange={(e) => setNewSurveyRef(e.target.value)}
                  placeholder="e.g., TILR/MOJNI/2026/4418"
                />
              </label>
              <label className="lsbn-field">
                <span>
                  Affected parcel reference (preview: {maskParcelReference(newParcelRef)})
                </span>
                <input
                  type="text"
                  value={newParcelRef}
                  onChange={(e) => setNewParcelRef(e.target.value)}
                  placeholder="e.g., Gat No. 318/2B or Khasra 89/4"
                />
              </label>
              <label className="lsbn-field">
                <span>Parcel holding structure</span>
                <select value={newParcelType} onChange={(e) => setNewParcelType(e.target.value)}>
                  <option value="single">Single parcel / individual entry</option>
                  <option value="joint">Joint parcel / co-sharers / Minjumla</option>
                </select>
              </label>
              <label className="lsbn-field">
                <span>Printed hearing / survey date</span>
                <input
                  type="date"
                  value={newHearingDate}
                  onChange={(e) => setNewHearingDate(e.target.value)}
                />
              </label>
              <label className="lsbn-field">
                <span>Hearing status</span>
                <select
                  value={newHearingStatus}
                  onChange={(e) => setNewHearingStatus(e.target.value)}
                >
                  {HEARING_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div>
              <button type="submit" className="lsbn-btn lsbn-btn--primary">
                Save notice to workspace
              </button>
            </div>
          </form>
        )}

        <div className="lsbn-status-strip" aria-label="Active notice alerts">
          <span className="lsbn-pill">Masked Parcel: {notice.maskedParcelRef}</span>
          <span className="lsbn-pill">Masked Ref: {notice.maskedSurveyRef}</span>
          <span className="lsbn-pill">State: {stateWorkflow.name}</span>
          {hearing.isRescheduled && (
            <span className="lsbn-pill lsbn-pill--warn">Rescheduled / Adjourned Hearing</span>
          )}
          {mapConflicts.hasConflict && (
            <span className="lsbn-pill lsbn-pill--warn">Conflicting Map Versions</span>
          )}
          {jointParcel.isJointParcel && (
            <span className="lsbn-pill lsbn-pill--info">Joint Parcel ({jointParcel.partyCount} parties)</span>
          )}
          {completeness.isIncomplete && (
            <span className="lsbn-pill lsbn-pill--warn">
              Incomplete / Missing Pages ({completeness.missingPageItems.length})
            </span>
          )}
        </div>

        <div className="lsbn-tabs" role="tablist" aria-label="Workspace sections">
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`lsbn-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`lsbn-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={`lsbn-tab ${activeTab === tab.id ? 'is-active' : ''}`}
              onClick={() => selectTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="lsbn-live" role="status" aria-live="polite">
          {announcement}
          <span ref={storageNote} hidden={Boolean(announcement)} />
        </div>

        {activeTab === 'overview' && (
          <div
            id="lsbn-panel-overview"
            role="tabpanel"
            aria-labelledby="lsbn-tab-overview"
            className="lsbn-panel"
          >
            <div className="lsbn-card">
              <h2>Active Notice Details (Masked Identifiers Shown)</h2>
              <div className="lsbn-grid-2">
                <label className="lsbn-field">
                  <span>State / UT workflow</span>
                  <select
                    value={notice.stateId}
                    onChange={(e) => updateActiveNotice({ stateId: e.target.value })}
                  >
                    {Object.values(STATE_WORKFLOWS).map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="lsbn-field">
                  <span>Notice issuer</span>
                  <input
                    type="text"
                    value={notice.noticeIssuer}
                    onChange={(e) => updateActiveNotice({ noticeIssuer: e.target.value })}
                  />
                </label>
                <label className="lsbn-field">
                  <span>Village / Ward</span>
                  <input
                    type="text"
                    value={notice.villageOrWard}
                    onChange={(e) => updateActiveNotice({ villageOrWard: e.target.value })}
                  />
                </label>
                <label className="lsbn-field">
                  <span>Affected parcel reference (masked: {notice.maskedParcelRef})</span>
                  <input
                    type="text"
                    value={notice.rawParcelRef}
                    onChange={(e) => updateActiveNotice({ rawParcelRef: e.target.value })}
                  />
                </label>
                <label className="lsbn-field">
                  <span>Survey / case reference (masked: {notice.maskedSurveyRef})</span>
                  <input
                    type="text"
                    value={notice.rawSurveyRef}
                    onChange={(e) => updateActiveNotice({ rawSurveyRef: e.target.value })}
                  />
                </label>
                <label className="lsbn-field">
                  <span>Parcel type</span>
                  <select
                    value={notice.parcelType}
                    onChange={(e) => updateActiveNotice({ parcelType: e.target.value })}
                  >
                    <option value="single">Single parcel</option>
                    <option value="joint">Joint parcel / co-sharers</option>
                  </select>
                </label>
                <label className="lsbn-field">
                  <span>Current hearing / measurement date</span>
                  <input
                    type="date"
                    value={notice.hearingDate}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      updateActiveNotice((prev) => ({
                        ...prev,
                        hearingDate: nextDate,
                        hearingHistory:
                          prev.hearingHistory.length <= 1
                            ? nextDate
                              ? [
                                  {
                                    date: nextDate,
                                    status: prev.hearingStatus,
                                    note:
                                      prev.hearingHistory[0]?.note || 'Printed notice date',
                                    verifiedWithOffice: false,
                                  },
                                ]
                              : []
                            : nextDate
                              ? [...prev.hearingHistory, {
                                  date: nextDate, status: prev.hearingStatus,
                                  note: 'Edited hearing date', verifiedWithOffice: false,
                                }]
                              : prev.hearingHistory,
                      }));
                    }}
                  />
                </label>
                <label className="lsbn-field">
                  <span>Hearing status</span>
                  <select
                    value={notice.hearingStatus}
                    onChange={(e) => {
                      const nextStatus = e.target.value;
                      updateActiveNotice((prev) => ({
                        ...prev,
                        hearingStatus: nextStatus,
                        hearingHistory:
                          prev.hearingHistory.length === 1
                            ? [{ ...prev.hearingHistory[0], status: nextStatus }]
                            : prev.hearingHistory,
                      }));
                    }}
                  >
                    {HEARING_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <fieldset className="lsbn-fieldset">
                <legend>Missing notice pages or attachments</legend>
                <div className="lsbn-checkbox-grid">
                  {MISSING_PAGE_OPTIONS.map((page) => (
                    <label key={page.id} className="lsbn-check-row">
                      <input
                        type="checkbox"
                        checked={notice.missingPages.includes(page.id)}
                        onChange={() => handleToggleMissingPage(page.id)}
                      />
                      <span>{page.label}</span>
                    </label>
                  ))}
                </div>
                {completeness.warnings.length > 0 && (
                  <ul className="lsbn-warning-list">
                    {completeness.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                )}
              </fieldset>

              <label className="lsbn-field">
                <span>Private preparation notes (PII automatically redacted in summaries)</span>
                <textarea
                  rows={3}
                  value={notice.notes}
                  onChange={(e) => updateActiveNotice({ notes: e.target.value })}
                />
              </label>
            </div>

            <div className="lsbn-card">
              <h2>
                State-Specific Terminology &amp; Source Provenance · {stateWorkflow.name}
              </h2>
              <p className="lsbn-muted">
                <strong>Issuing Department:</strong> {stateWorkflow.issuingDepartment} ·{' '}
                <strong>Portal links reviewed:</strong> {CATALOG_REFERENCE_DATE}. This review confirms
                the destination is an official portal; it does not verify a user's notice, local
                procedure, hearing date, or record contents.
              </p>
              <dl className="lsbn-term-grid">
                <div>
                  <dt>Record of Rights (RoR)</dt>
                  <dd>{stateWorkflow.terminology.ror}</dd>
                </div>
                <div>
                  <dt>Cadastral Map</dt>
                  <dd>{stateWorkflow.terminology.map}</dd>
                </div>
                <div>
                  <dt>Boundary Survey / Measurement</dt>
                  <dd>{stateWorkflow.terminology.measurement}</dd>
                </div>
                <div>
                  <dt>Parcel Identifier Term</dt>
                  <dd>{stateWorkflow.terminology.parcelUnit}</dd>
                </div>
                <div>
                  <dt>Primary Survey / Revenue Officers</dt>
                  <dd>{stateWorkflow.terminology.officer}</dd>
                </div>
                <div>
                  <dt>Appellate / Supervisory Authority</dt>
                  <dd>{stateWorkflow.terminology.appellateAuthority}</dd>
                </div>
              </dl>

              <h3>Official {stateWorkflow.name} Land Record &amp; Survey Portals</h3>
              <ul className="lsbn-portal-list">
                {stateWorkflow.portals.map((portal, portalIndex) => (
                  <li key={`${portal.url}-${portalIndex}`}>
                    <a href={portal.url} target="_blank" rel="noopener noreferrer">
                      {portal.label}
                    </a>{' '}
                    <span className="lsbn-muted">
                      — {portal.coverage} Issuing authority: {portal.issuingAuthority}. Jurisdiction:{' '}
                      {portal.jurisdiction}. Link last verified: {portal.lastVerifiedDate}. Publication
                      date: {portal.publicationDate || 'not stated on this portal entry'}. Effective
                      date: {portal.effectiveDate || 'not stated on this portal entry'}. Status: official
                      portal link reviewed.
                    </span>
                  </li>
                ))}
              </ul>
              <p className="lsbn-muted">{stateWorkflow.provenanceNote}</p>
            </div>

            <div className="lsbn-card">
              <h2>Difference Between Cadastral Maps, Ownership, Possession &amp; Survey Records</h2>
              <p className="lsbn-muted">
                These are plain-language descriptions of document types, not legal findings. The
                meaning and effect of a record can depend on its issuing authority, jurisdiction,
                version, and applicable law. Ask the issuing office or a qualified professional about
                a specific document.
              </p>
              <div className="lsbn-explainer-grid">
                {RECORD_CATEGORIES.map((cat) => (
                  <article key={cat.id} className="lsbn-explainer-item">
                    <h3>{cat.title}</h3>
                    <p className="lsbn-muted">
                      <strong>Examples:</strong> {cat.examples}
                    </p>
                    <p>
                      <strong>What it shows:</strong> {cat.whatItShows}
                    </p>
                    <p>
                      <strong>What it does not prove:</strong> {cat.whatItDoesNotProve}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'maps-parties' && (
          <div
            id="lsbn-panel-maps-parties"
            role="tabpanel"
            aria-labelledby="lsbn-tab-maps-parties"
            className="lsbn-panel"
          >
            <div className="lsbn-card">
              <h2>Map Versions &amp; Discrepancy Comparison</h2>
              {mapConflicts.hasConflict && (
                <div className="lsbn-callout lsbn-callout--warn" role="alert">
                  <strong>Conflicting map versions detected:</strong>
                  <ul>
                    {mapConflicts.conflictReasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                  <p>{mapConflicts.nonConclusiveGuidance}</p>
                </div>
              )}

              {notice.mapVersions.length > 0 ? (
                <div className="lsbn-table-wrap">
                  <table className="lsbn-table">
                    <thead>
                      <tr>
                        <th>Map / Sheet Source</th>
                        <th>Date</th>
                        <th>Recorded Area</th>
                        <th>Scale / Sheet</th>
                        <th>Observed Difference</th>
                      </tr>
                    </thead>
                    <tbody>
                      {notice.mapVersions.map((mv) => (
                        <tr key={mv.id}>
                          <td>{mv.sourceLabel}</td>
                          <td>{mv.versionDate || 'Undated'}</td>
                          <td>{mv.recordedArea || 'Not noted'}</td>
                          <td>{mv.scaleNote || '—'}</td>
                          <td>{mv.discrepancyNote || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="lsbn-muted">No map versions logged for this notice yet.</p>
              )}

              <form className="lsbn-subform" onSubmit={handleAddMapVersion}>
                <h3>Add a map version for comparison</h3>
                <div className="lsbn-grid-2">
                  <label className="lsbn-field">
                    <span>Map / sheet source</span>
                    <input
                      type="text"
                      value={mapSourceLabel}
                      onChange={(e) => setMapSourceLabel(e.target.value)}
                      placeholder="e.g., Certified 1978 Tippan or Draft Resurvey Sheet"
                      required
                    />
                  </label>
                  <label className="lsbn-field">
                    <span>Map / survey date</span>
                    <input
                      type="date"
                      value={mapDate}
                      onChange={(e) => setMapDate(e.target.value)}
                    />
                  </label>
                  <label className="lsbn-field">
                    <span>Recorded area</span>
                    <input
                      type="text"
                      value={mapArea}
                      onChange={(e) => setMapArea(e.target.value)}
                      placeholder="e.g., 0.84 Hectare"
                    />
                  </label>
                  <label className="lsbn-field">
                    <span>Scale / sheet note</span>
                    <input
                      type="text"
                      value={mapScale}
                      onChange={(e) => setMapScale(e.target.value)}
                      placeholder="e.g., 1:2000 certified village sheet"
                    />
                  </label>
                </div>
                <label className="lsbn-field">
                  <span>Observed boundary / numbering difference</span>
                  <input
                    type="text"
                    value={mapDiscrepancy}
                    onChange={(e) => setMapDiscrepancy(e.target.value)}
                    placeholder="e.g., Eastern boundary line differs from online BhuNaksha"
                  />
                </label>
                <button type="submit" className="lsbn-btn">
                  Add map version
                </button>
              </form>
            </div>

            <div className="lsbn-card">
              <h2>Hearing Schedule &amp; Rescheduling Log</h2>
              <p>
                <strong>Latest Recorded Date:</strong> {hearing.effectiveDate} ·{' '}
                <strong>Status:</strong> {hearing.statusLabel} ·{' '}
                <strong>Office Confirmation:</strong>{' '}
                {hearing.verifiedWithOffice
                  ? 'Marked verified by user'
                  : 'Unconfirmed — verify directly with issuing office'}
              </p>
              <ul className="lsbn-history-list">
                {hearing.history.map((h, idx) => (
                  <li key={`${h.date}-${idx}`}>
                    <strong>{h.date || 'Date pending'}</strong> ({h.status}) — {h.note}{' '}
                    <span className="lsbn-muted">
                      [{h.verifiedWithOffice ? 'Verified with office' : 'Verify directly'}]
                    </span>
                  </li>
                ))}
              </ul>

              <form className="lsbn-subform" onSubmit={handleAddHearingUpdate}>
                <h3>Log a rescheduled hearing or corrigendum</h3>
                <div className="lsbn-grid-2">
                  <label className="lsbn-field">
                    <span>New / updated hearing date</span>
                    <input
                      type="date"
                      value={hearingUpdateDate}
                      onChange={(e) => setHearingUpdateDate(e.target.value)}
                      required
                    />
                  </label>
                  <label className="lsbn-field">
                    <span>Updated status</span>
                    <select
                      value={hearingUpdateStatus}
                      onChange={(e) => setHearingUpdateStatus(e.target.value)}
                    >
                      {HEARING_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="lsbn-field">
                  <span>Reason / corrigendum note</span>
                  <input
                    type="text"
                    value={hearingUpdateNote}
                    onChange={(e) => setHearingUpdateNote(e.target.value)}
                    placeholder="e.g., Adjourned on office cause list to revised date"
                  />
                </label>
                <label className="lsbn-check-row">
                  <input
                    type="checkbox"
                    checked={hearingUpdateConfirmed}
                    onChange={(e) => setHearingUpdateConfirmed(e.target.checked)}
                  />
                  <span>I directly verified this updated date with the issuing office</span>
                </label>
                <button type="submit" className="lsbn-btn">
                  Add hearing update
                </button>
              </form>
            </div>

            <div className="lsbn-card">
              <h2>Joint Parcels &amp; Related Parties (Privacy-Safe Labels)</h2>
              <p className="lsbn-muted">{jointParcel.jointGuidance}</p>
              {partyFeedback && (
                <p className="lsbn-callout lsbn-callout--info" role="status">
                  {partyFeedback}
                </p>
              )}

              <ul className="lsbn-party-list">
                {notice.relatedParties.map((party) => (
                  <li key={party.id} className="lsbn-party-row">
                    <div>
                      <strong>{party.label}</strong>{' '}
                      <span className="lsbn-muted">
                        ({PARTY_ROLE_OPTIONS.find((r) => r.id === party.role)?.label || party.role})
                        · Notice: {party.noticeServed.replace('_', ' ')}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="lsbn-btn lsbn-btn--small"
                      onClick={() => handleRemoveParty(party.id)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>

              <form className="lsbn-subform" onSubmit={handleAddParty}>
                <h3>Add related party using privacy-safe alias</h3>
                <div className="lsbn-grid-2">
                  <label className="lsbn-field">
                    <span>Privacy-safe label (e.g., Co-sharer C, Adjoining Holder South)</span>
                    <input
                      type="text"
                      value={partyLabel}
                      onChange={(e) => setPartyLabel(e.target.value)}
                      placeholder="e.g., Co-sharer C"
                    />
                  </label>
                  <label className="lsbn-field">
                    <span>Role</span>
                    <select value={partyRole} onChange={(e) => setPartyRole(e.target.value)}>
                      {PARTY_ROLE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="lsbn-field">
                    <span>Notice service status</span>
                    <select value={partyServed} onChange={(e) => setPartyServed(e.target.value)}>
                      <option value="served">Notice served</option>
                      <option value="not_served">Not served</option>
                      <option value="unknown">Unknown / unverified</option>
                    </select>
                  </label>
                </div>
                <button type="submit" className="lsbn-btn">
                  Add privacy-safe party
                </button>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'checklist-chronology' && (
          <div
            id="lsbn-panel-checklist-chronology"
            role="tabpanel"
            aria-labelledby="lsbn-tab-checklist-chronology"
            className="lsbn-panel"
          >
            <div className="lsbn-card">
              <h2>
                Evidence &amp; Objection Preparation Checklist ({checklist.completedCount}/
                {checklist.totalCount} reviewed)
              </h2>
              <p className="lsbn-muted">
                High-priority items are surfaced automatically when missing notice pages, conflicting
                maps, rescheduled hearings, or joint parcels are recorded.
              </p>
              <div className="lsbn-checklist">
                {checklist.items.map((item) => (
                  <label key={item.id} className="lsbn-checklist-item">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={() => handleToggleChecklist(item.id)}
                    />
                    <div>
                      <strong>
                        {item.label}{' '}
                        {item.priority === 'high' && (
                          <span className="lsbn-pill lsbn-pill--warn">Priority</span>
                        )}
                      </strong>
                      <p className="lsbn-muted">{item.detail}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="lsbn-card">
              <h2>{stateWorkflow.name} · Record Request &amp; Objection Procedure</h2>
              <div className="lsbn-grid-2">
                <div>
                  <h3>1. Requesting Official Records</h3>
                  <ol>
                    {stateWorkflow.requestSteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
                <div>
                  <h3>2. Submitting an Objection or Re-measurement Request</h3>
                  <ol>
                    {stateWorkflow.objectionSteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>

            <div className="lsbn-card">
              <h2>Chronology of Maps, Hearings &amp; Preparation Actions</h2>
              <ul className="lsbn-history-list">
                {chronology.map((entry) => (
                  <li key={entry.id}>
                    <strong>{entry.date || 'Date pending'}</strong> · {entry.category}:{' '}
                    {entry.summary}
                    {entry.note ? ` — ${entry.note}` : ''}
                  </li>
                ))}
              </ul>

              <form className="lsbn-subform" onSubmit={handleAddMilestone}>
                <h3>Add record request or objection milestone</h3>
                <div className="lsbn-grid-2">
                  <label className="lsbn-field">
                    <span>Date</span>
                    <input
                      type="date"
                      value={milestoneDate}
                      onChange={(e) => setMilestoneDate(e.target.value)}
                    />
                  </label>
                  <label className="lsbn-field">
                    <span>Milestone category</span>
                    <select
                      value={milestoneCategory}
                      onChange={(e) => setMilestoneCategory(e.target.value)}
                    >
                      <option value="Record Request">Certified Record Request</option>
                      <option value="Objection Filed">Written Objection Submitted</option>
                      <option value="Office Verification">Issuing Office Verification</option>
                      <option value="Site Observation">Factual Site Observation</option>
                    </select>
                  </label>
                </div>
                <label className="lsbn-field">
                  <span>Milestone summary</span>
                  <input
                    type="text"
                    value={milestoneSummary}
                    onChange={(e) => setMilestoneSummary(e.target.value)}
                    placeholder="e.g., Applied for certified 1972 Tippan and Kamjasti Patrak"
                    required
                  />
                </label>
                <label className="lsbn-field">
                  <span>Notes / inward acknowledgement number (masked)</span>
                  <input
                    type="text"
                    value={milestoneNote}
                    onChange={(e) => setMilestoneNote(e.target.value)}
                    placeholder="e.g., Inward receipt dated, copy retained"
                  />
                </label>
                <button type="submit" className="lsbn-btn">
                  Add milestone
                </button>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'export' && (
          <div
            id="lsbn-panel-export"
            role="tabpanel"
            aria-labelledby="lsbn-tab-export"
            className="lsbn-panel"
          >
            <div className="lsbn-card">
              <h2>Export Neutral Summary (Masked by Default)</h2>
              <p className="lsbn-muted">
                Full parcel and survey references are always masked in exports. Party labels,
                locality, notice issuer, and private notes are omitted. Review the preview before
                sharing. The summary makes no ownership or boundary determination.
              </p>

              <label className="lsbn-check-row">
                <input
                  type="checkbox"
                  checked={exportAllNotices}
                  onChange={(e) => {
                    setExportAllNotices(e.target.checked);
                  }}
                />
                <span>
                  Include all {notices.length} notices in workspace (instead of active notice only)
                </span>
              </label>

              <div className="lsbn-export-actions">
                <button
                  type="button"
                  className="lsbn-btn lsbn-btn--primary"
                  onClick={() =>
                    triggerDownload(
                      `land-survey-summary-${notice.stateId}.txt`,
                      summaryPacket.textSummary,
                      'text/plain;charset=utf-8',
                    )
                  }
                >
                  Download neutral text summary (.txt)
                </button>
                <button
                  type="button"
                  className="lsbn-btn"
                  onClick={() =>
                    triggerDownload(
                      `land-survey-summary-${notice.stateId}.json`,
                      JSON.stringify(summaryPacket.packet, null, 2),
                      'application/json;charset=utf-8',
                    )
                  }
                >
                  Download structured packet (.json)
                </button>
                <button
                  type="button"
                  className="lsbn-btn"
                  onClick={() => window.print()}
                >
                  Print summary
                </button>
                <button type="button" className="lsbn-btn" onClick={handleResetWorkspace}>
                  Reset local workspace
                </button>
              </div>

              <label className="lsbn-field">
                <span>Neutral summary preview</span>
                <textarea
                  readOnly
                  rows={16}
                  value={summaryPacket.textSummary}
                  aria-label="Neutral summary preview"
                />
              </label>
              <pre className="lsbn-print-summary" aria-hidden="true">{summaryPacket.textSummary}</pre>
            </div>
          </div>
        )}

        {activeTab === 'boundary-demarcation' && (
          <div
            id="lsbn-panel-boundary-demarcation"
            role="tabpanel"
            aria-labelledby="lsbn-tab-boundary-demarcation"
            className="lsbn-panel"
          >
            <div className="lsbn-card">
              <h2>Boundary Demarcation Process</h2>
              <p className="lsbn-muted">
                This workspace helps you record and track the boundary demarcation process for your
                land record. It does not determine the legally controlling boundary. Confirm all
                steps directly with the issuing office.
              </p>

              <div className="lsbn-grid-2">
                <div>
                  <h3>State Workflow</h3>
                  <select
                    id="boundary-state-select"
                    onChange={(e) => updateActiveNotice({ stateId: e.target.value })}
                  >
                    {Object.keys(STATE_WORKFLOWS).map((stId) => (
                      <option key={stId} value={stId}>
                        {STATE_WORKFLOWS[stId].name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <h3>Competent Office</h3>
                  <select
                    id="boundary-competent-office"
                    disabled
                  >
                    <option value="">Select a state workflow first</option>
                  </select>
                </div>
              </div>

              <div className="lsbn-grid-2">
                <div>
                  <h3>Application Reference</h3>
                  <input
                    type="text"
                    id="boundary-application-ref"
                    disabled
                    placeholder="Application format shown after state selection"
                  />
                </div>
                <div>
                  <h3>Fee Source</h3>
                  <input
                    type="text"
                    id="boundary-fee-source"
                    disabled
                    placeholder="Fee source shown after state selection"
                  />
                </div>
              </div>

              <fieldset className="lsbn-fieldset">
                <legend>Demarcation Procedure Steps</legend>
                <ol>
                  {NEIGHBOUR_NOTICE_PROCEDURES[notice.stateId || 'other']
                    ?.steps
                    .map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                    || <li>No procedure defined for this state</li>
                </ol>
              </fieldset>

              <div className="lsbn-card">
                <h3>Map Version Comparison</h3>
                <p className="lsbn-muted">
                  Compare available map versions by source and date. The comparison does not
                  determine which version controls or establishes a legal boundary.
                </p>
                {notice.mapVersions.length > 0 ? (
                  <div className="lsbn-table-wrap">
                    <table className="lsbn-table">
                      <thead>
                        <tr>
                          <th>Map / Sheet Source</th>
                          <th>Date</th>
                          <th>Recorded Area</th>
                          <th>Scale / Sheet</th>
                          <th>Observed Difference</th>
                        </tr>
                      </thead>
                      <tbody>
                        {notice.mapVersions.map((mv) => (
                          <tr key={mv.id}>
                            <td>{mv.sourceLabel}</td>
                            <td>{mv.versionDate || 'Undated'}</td>
                            <td>{mv.recordedArea || 'Not noted'}</td>
                            <td>{mv.scaleNote || '—'}</td>
                            <td>{mv.discrepancyNote || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="lsbn-muted">No map versions logged for this notice yet.</p>
                )}

                <form className="lsbn-subform" onSubmit={handleAddMapVersion}>
                  <h3>Add a map version for comparison</h3>
                  <div className="lsbn-grid-2">
                    <label className="lsbn-field">
                      <span>Map / sheet source</span>
                      <input
                        type="text"
                        value={mapSourceLabel}
                        onChange={(e) => setMapSourceLabel(e.target.value)}
                        placeholder="e.g., Certified 1972 Tippan or Draft Resurvey Sheet"
                        required
                      />
                    </label>
                    <label className="lsbn-field">
                      <span>Map / survey date</span>
                      <input
                        type="date"
                        value={mapDate}
                        onChange={(e) => setMapDate(e.target.value)}
                      />
                    </label>
                    <label className="lsbn-field">
                      <span>Recorded area</span>
                      <input
                        type="text"
                        value={mapArea}
                        onChange={(e) => setMapArea(e.target.value)}
                        placeholder="e.g., 0.84 Hectare"
                      />
                    </label>
                    <label className="lsbn-field">
                      <span>Scale / sheet note</span>
                      <input
                        type="text"
                        value={mapScale}
                        onChange={(e) => setMapScale(e.target.value)}
                        placeholder="e.g., 1:2000 certified village sheet"
                      />
                    </label>
                  </div>
                  <label className="lsbn-field">
                    <span>Observed boundary / numbering difference</span>
                    <input
                      type="text"
                      value={mapDiscrepancy}
                      onChange={(e) => setMapDiscrepancy(e.target.value)}
                      placeholder="e.g., Eastern boundary line differs from online BhuNaksha"
                    />
                  </label>
                  <button type="submit" className="lsbn-btn">
                    Add map version
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'export' && (
          <div
            id="lsbn-panel-export"
            role="tabpanel"
            aria-labelledby="lsbn-tab-export"
            className="lsbn-panel"
          >
            <div className="lsbn-card">
              <h2>Export Neutral Summary (Masked by Default)</h2>
              <p className="lsbn-muted">
                Full parcel and survey references are always masked in exports. Party labels,
                locality, notice issuer, and private notes are omitted. Review the preview before
                sharing. The summary makes no ownership or boundary determination.
              </p>

              <label className="lsbn-check-row">
                <input
                  type="checkbox"
                  checked={exportAllNotices}
                  onChange={(e) => {
                    setExportAllNotices(e.target.checked);
                  }}
                />
                <span>
                  Include all {notices.length} notices in workspace (instead of active notice only)
                </span>
              </label>

              <div className="lsbn-export-actions">
                <button
                  type="button"
                  className="lsbn-btn lsbn-btn--primary"
                  onClick={() =>
                    triggerDownload(
                      `land-survey-summary-${notice.stateId}.txt`,
                      summaryPacket.textSummary,
                      'text/plain;charset=utf-8',
                    )
                  }
                >
                  Download neutral text summary (.txt)
                </button>
                <button
                  type="button"
                  className="lsbn-btn"
                  onClick={() =>
                    triggerDownload(
                      `land-survey-summary-${notice.stateId}.json`,
                      JSON.stringify(summaryPacket.packet, null, 2),
                      'application/json;charset=utf-8',
                    )
                  }
                >
                  Download structured packet (.json)
                </button>
                <button
                  type="button"
                  className="lsbn-btn"
                  onClick={() => window.print()}
                >
                  Print summary
                </button>
                <button type="button" className="lsbn-btn" onClick={handleResetWorkspace}>
                  Reset local workspace
                </button>
              </div>

              <label className="lsbn-field">
                <span>Neutral summary preview</span>
                <textarea
                  readOnly
                  rows={16}
                  value={summaryPacket.textSummary}
                  aria-label="Neutral summary preview"
                />
              </label>
              <pre className="lsbn-print-summary" aria-hidden="true">{summaryPacket.textSummary}</pre>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
