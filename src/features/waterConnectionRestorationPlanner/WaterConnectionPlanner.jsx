import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ACTOR_TYPES,
  createBlankCase,
  DAMAGE_SEVERITY_OPTIONS,
  DOCUMENT_STATUS_OPTIONS,
  FEE_CATEGORIES,
  FEE_CATEGORY_BY_ID,
  FEE_VERIFICATION_STATUSES,
  HANDOFF_STATUS_OPTIONS,
  ISSUE_TRACKS,
  JURISDICTION_RULES,
  MILESTONE_STATUS_OPTIONS,
  PLANNER_DISCLAIMER,
  PRIVACY_NOTICE,
  REJECTION_REASON_MODES,
  REQUIRED_APPLICATION_DOCS,
  SAMPLE_SCENARIOS,
  TRACK_BY_ID,
  TRACK_STATUS_OPTIONS,
} from './catalog.js';
import {
  analyzeCase,
  buildFollowUpDossier,
  generateChronology,
  generateEvidenceChecklist,
} from './plannerEngine.js';
import {
  clearSavedCase,
  loadSavedCase,
  normalizeLoadedCase,
  redactCaseRecord,
  sanitizeSourceUrl,
  saveCaseLocally,
} from './privacy.js';
import './WaterConnectionPlanner.css';

const TABS = [
  { id: 'overview', label: 'Overview & Tracks' },
  { id: 'milestones', label: 'Milestones & Docs' },
  { id: 'inspections', label: 'Inspections & Rejections' },
  { id: 'fees', label: 'Fees & Schedules' },
  { id: 'actors', label: 'Departments & Contractors' },
  { id: 'chronology', label: 'Chronology & Export' },
];

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function cloneData(data) {
  return JSON.parse(JSON.stringify(data));
}

function todayIso() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function trackLabel(trackId) {
  return TRACK_BY_ID[trackId]?.shortLabel || trackId;
}

function formatInr(amount) {
  const num = Number(amount);
  return `₹${(Number.isFinite(num) ? num : 0).toLocaleString('en-IN')}`;
}

export default function WaterConnectionPlanner({
  initialCase = null,
  referenceDate = undefined,
} = {}) {
  const [caseData, setCaseData] = useState(() => {
    const fallback = createBlankCase();
    if (initialCase) return normalizeLoadedCase(cloneData(initialCase), fallback);
    const saved = loadSavedCase();
    return normalizeLoadedCase(saved || cloneData(SAMPLE_SCENARIOS[0].data), fallback);
  });
  const [activeTab, setActiveTab] = useState('overview');
  const [trackFilter, setTrackFilter] = useState('all');
  const [redactView, setRedactView] = useState(true);
  const [statusMessage, setStatusMessage] = useState('');
  const tabRefs = useRef({});

  // Form drafts
  const [milestoneDraft, setMilestoneDraft] = useState({
    date: todayIso(),
    track: 'connection_eligibility',
    actorId: '',
    title: '',
    status: 'completed',
    reference: '',
    notes: '',
  });
  const [docDraft, setDocDraft] = useState({
    track: 'connection_eligibility',
    name: '',
    requestedBy: '',
    requestedDate: todayIso(),
    dueDate: '',
    submittedDate: '',
    status: 'requested',
    notes: '',
  });
  const [inspectionDraft, setInspectionDraft] = useState({
    date: todayIso(),
    track: 'reinstatement',
    actorId: '',
    inspectorRole: '',
    observation: '',
    damageSeverity: 'none',
    followUpAction: '',
    evidenceTag: '',
  });
  const [rejectionDraft, setRejectionDraft] = useState({
    date: todayIso(),
    track: 'connection_eligibility',
    authority: '',
    reasonMode: 'no_written_reason',
    statedReason: '',
    policyCited: '',
    appealDeadline: '',
    writtenOrderRequested: false,
    notes: '',
  });
  const [feeDraft, setFeeDraft] = useState({
    track: 'connection_eligibility',
    category: 'official_fee',
    label: '',
    amount: '',
    payee: '',
    scheduleVersion: '',
    date: todayIso(),
    receiptRef: '',
    paymentMethod: '',
    verificationStatus: 'pending_receipt',
    notes: '',
  });
  const [actorDraft, setActorDraft] = useState({
    name: '',
    type: 'contractor',
    role: '',
    tracks: ['reinstatement'],
    referenceChannel: '',
  });
  const [handoffDraft, setHandoffDraft] = useState({
    date: todayIso(),
    track: 'reinstatement',
    fromActorId: '',
    toActorId: '',
    status: 'incomplete',
    handoverDocRef: '',
    openItems: '',
    notes: '',
  });
  const [sourceDraft, setSourceDraft] = useState({
    title: '',
    authority: '',
    sourceUrl: '',
    publishedDate: '',
    lastVerified: todayIso(),
  });

  const displayCase = useMemo(
    () => (redactView ? redactCaseRecord(caseData) : caseData),
    [caseData, redactView]
  );

  const analysis = useMemo(
    () => analyzeCase(caseData, { referenceDate }),
    [caseData, referenceDate]
  );
  const chronology = useMemo(
    () => generateChronology(caseData, { redact: redactView }),
    [caseData, redactView]
  );
  const evidence = useMemo(
    () => generateEvidenceChecklist(caseData, analysis),
    [caseData, analysis]
  );
  const dossierText = useMemo(
    () => buildFollowUpDossier(caseData, { redact: redactView, referenceDate }),
    [caseData, redactView, referenceDate]
  );

  const filteredFlags = useMemo(
    () =>
      trackFilter === 'all'
        ? analysis.flags
        : analysis.flags.filter((flag) => flag.track === trackFilter),
    [analysis.flags, trackFilter]
  );

  const filteredRules = useMemo(
    () =>
      trackFilter === 'all'
        ? analysis.rulesWithFreshness
        : analysis.rulesWithFreshness.filter((rule) => rule.track === trackFilter),
    [analysis.rulesWithFreshness, trackFilter]
  );

  const filteredRoutes = useMemo(
    () =>
      trackFilter === 'all'
        ? analysis.routesWithFreshness
        : analysis.routesWithFreshness.filter((route) => route.track === trackFilter),
    [analysis.routesWithFreshness, trackFilter]
  );

  const filteredHandoffs = useMemo(
    () =>
      trackFilter === 'all'
        ? displayCase.handoffs || []
        : (displayCase.handoffs || []).filter((h) => (h.track || 'reinstatement') === trackFilter),
    [displayCase.handoffs, trackFilter]
  );

  const filteredChronology = useMemo(
    () =>
      trackFilter === 'all'
        ? chronology
        : chronology.filter((event) => event.track === trackFilter),
    [chronology, trackFilter]
  );

  const filteredMilestones = useMemo(
    () =>
      trackFilter === 'all'
        ? displayCase.milestones || []
        : (displayCase.milestones || []).filter((m) => m.track === trackFilter),
    [displayCase.milestones, trackFilter]
  );

  const filteredDocs = useMemo(
    () =>
      trackFilter === 'all'
        ? displayCase.documents || []
        : (displayCase.documents || []).filter((d) => d.track === trackFilter),
    [displayCase.documents, trackFilter]
  );

  const filteredInspections = useMemo(
    () =>
      trackFilter === 'all'
        ? displayCase.inspections || []
        : (displayCase.inspections || []).filter((i) => i.track === trackFilter),
    [displayCase.inspections, trackFilter]
  );

  const filteredRejections = useMemo(
    () =>
      trackFilter === 'all'
        ? displayCase.rejections || []
        : (displayCase.rejections || []).filter((r) => r.track === trackFilter),
    [displayCase.rejections, trackFilter]
  );

  const filteredFees = useMemo(
    () =>
      trackFilter === 'all'
        ? displayCase.fees || []
        : (displayCase.fees || []).filter((f) => f.track === trackFilter),
    [displayCase.fees, trackFilter]
  );

  function updateField(field, value) {
    setCaseData((prev) => ({ ...prev, [field]: value }));
    setStatusMessage('');
  }

  function updateTrackStatus(trackId, status) {
    setCaseData((prev) => ({
      ...prev,
      trackStatuses: { ...(prev.trackStatuses || {}), [trackId]: status },
    }));
  }

  function loadScenario(scenarioId) {
    const found = SAMPLE_SCENARIOS.find((s) => s.id === scenarioId);
    if (!found) return;
    setCaseData(cloneData(found.data));
    setTrackFilter('all');
    setStatusMessage(`Loaded synthetic scenario: ${found.label}.`);
  }

  function resetToBlank() {
    setCaseData(createBlankCase(caseData.jurisdictionId));
    clearSavedCase();
    setTrackFilter('all');
    setStatusMessage('Started a blank local case and cleared saved browser snapshot.');
  }

  function handleSaveLocal() {
    const result = saveCaseLocally(caseData);
    if (result.saved) {
      setStatusMessage(
        `Saved redacted snapshot locally (${result.storageMode}). Household IDs and payment refs were masked.`
      );
    } else {
      setStatusMessage(
        `Save blocked: remove sensitive values first (${result.findings.join(', ')}).`
      );
    }
  }

  function handleToggleEvidence(id) {
    setCaseData((prev) => {
      const existing = new Set(prev.checkedEvidenceIds || []);
      if (existing.has(id)) {
        existing.delete(id);
      } else {
        existing.add(id);
      }
      return { ...prev, checkedEvidenceIds: Array.from(existing) };
    });
  }

  function handleAddMilestone(e) {
    e.preventDefault();
    if (!milestoneDraft.title.trim()) {
      setStatusMessage('Enter a milestone title before adding.');
      return;
    }
    setCaseData((prev) => ({
      ...prev,
      milestones: [
        ...(prev.milestones || []),
        { ...milestoneDraft, id: makeId('ms'), title: milestoneDraft.title.trim() },
      ],
    }));
    setMilestoneDraft((prev) => ({ ...prev, title: '', reference: '', notes: '' }));
    setStatusMessage('Milestone added to case session.');
  }

  function handleAddDoc(e) {
    e.preventDefault();
    if (!docDraft.name.trim()) {
      setStatusMessage('Enter a document name before adding.');
      return;
    }
    setCaseData((prev) => ({
      ...prev,
      documents: [
        ...(prev.documents || []),
        { ...docDraft, id: makeId('doc'), name: docDraft.name.trim() },
      ],
    }));
    setDocDraft((prev) => ({ ...prev, name: '', notes: '', submittedDate: '' }));
    setStatusMessage('Document request added.');
  }

  function handleUpdateDocStatus(docId, nextStatus) {
    setCaseData((prev) => ({
      ...prev,
      documents: (prev.documents || []).map((doc) =>
        doc.id === docId ? { ...doc, status: nextStatus } : doc
      ),
    }));
  }

  function handleAddInspection(e) {
    e.preventDefault();
    if (!inspectionDraft.observation.trim()) {
      setStatusMessage('Enter an inspection observation before adding.');
      return;
    }
    const targetTrack =
      inspectionDraft.damageSeverity !== 'none' ? 'reinstatement' : inspectionDraft.track;
    setCaseData((prev) => ({
      ...prev,
      inspections: [
        ...(prev.inspections || []),
        {
          ...inspectionDraft,
          id: makeId('insp'),
          track: targetTrack,
          observation: inspectionDraft.observation.trim(),
        },
      ],
    }));
    setInspectionDraft((prev) => ({
      ...prev,
      observation: '',
      followUpAction: '',
      evidenceTag: '',
      damageSeverity: 'none',
    }));
    setStatusMessage(
      targetTrack === 'reinstatement' && inspectionDraft.damageSeverity !== 'none'
        ? 'Post-work road damage logged under the Reinstatement track.'
        : 'Inspection note logged.'
    );
  }

  function handleAddRejection(e) {
    e.preventDefault();
    setCaseData((prev) => ({
      ...prev,
      rejections: [
        ...(prev.rejections || []),
        {
          ...rejectionDraft,
          id: makeId('rej'),
          authority:
            rejectionDraft.authority.trim() || analysis.jurisdiction.waterAuthority,
        },
      ],
      trackStatuses: {
        ...(prev.trackStatuses || {}),
        [rejectionDraft.track]: 'rejected',
      },
    }));
    setRejectionDraft((prev) => ({
      ...prev,
      statedReason: '',
      policyCited: '',
      notes: '',
      writtenOrderRequested: false,
    }));
    setStatusMessage('Rejection / refusal entry recorded.');
  }

  function handleAddFee(e) {
    e.preventDefault();
    if (!feeDraft.label.trim()) {
      setStatusMessage('Enter a fee or demand label.');
      return;
    }
    const amount = Number(feeDraft.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      setStatusMessage('Enter a valid non-negative INR amount.');
      return;
    }
    setCaseData((prev) => ({
      ...prev,
      fees: [
        ...(prev.fees || []),
        {
          ...feeDraft,
          id: makeId('fee'),
          label: feeDraft.label.trim(),
          amount,
          scheduleVersion:
            feeDraft.scheduleVersion.trim() ||
            (feeDraft.category === 'official_fee'
              ? analysis.jurisdiction.activeFeeSchedule?.version || 'LOCAL-VERIFY-REQUIRED'
              : feeDraft.category === 'contractor_quotation'
                ? 'PRIVATE-QUOTE'
                : 'NONE'),
        },
      ],
    }));
    setFeeDraft((prev) => ({
      ...prev,
      label: '',
      amount: '',
      receiptRef: '',
      paymentMethod: '',
      notes: '',
    }));
    setStatusMessage('Fee / quotation / demand entry added to its separate ledger category.');
  }

  function handleAddActor(e) {
    e.preventDefault();
    if (!actorDraft.name.trim()) {
      setStatusMessage('Enter a department or contractor name.');
      return;
    }
    setCaseData((prev) => ({
      ...prev,
      actors: [
        ...(prev.actors || []),
        {
          ...actorDraft,
          id: makeId('actor'),
          name: actorDraft.name.trim(),
          tracks: actorDraft.tracks.length ? actorDraft.tracks : ['reinstatement'],
        },
      ],
    }));
    setActorDraft((prev) => ({ ...prev, name: '', role: '', referenceChannel: '' }));
    setStatusMessage('Department / contractor added to this case.');
  }

  function toggleActorDraftTrack(trackId) {
    setActorDraft((prev) => {
      const has = prev.tracks.includes(trackId);
      const next = has
        ? prev.tracks.filter((id) => id !== trackId)
        : [...prev.tracks, trackId];
      return { ...prev, tracks: next };
    });
  }

  function handleAddHandoff(e) {
    e.preventDefault();
    if (!handoffDraft.fromActorId || !handoffDraft.toActorId) {
      setStatusMessage('Select both sender and receiver actors for the handoff.');
      return;
    }
    if (handoffDraft.fromActorId === handoffDraft.toActorId) {
      setStatusMessage('Select two different departments or contractors for a handoff.');
      return;
    }
    setCaseData((prev) => ({
      ...prev,
      handoffs: [
        ...(prev.handoffs || []),
        { ...handoffDraft, id: makeId('ho') },
      ],
    }));
    setHandoffDraft((prev) => ({ ...prev, handoverDocRef: '', openItems: '', notes: '' }));
    setStatusMessage('Department / contractor handoff logged.');
  }

  function handleAddCustomSource(e) {
    e.preventDefault();
    if (!sourceDraft.title.trim() || !sourceDraft.sourceUrl.trim()) {
      setStatusMessage('Enter both source title and HTTPS URL.');
      return;
    }
    const cleanUrl = sanitizeSourceUrl(sourceDraft.sourceUrl);
    if (!cleanUrl) {
      setStatusMessage('Enter a valid HTTPS official URL (query strings and fragments are removed).');
      return;
    }
    setCaseData((prev) => ({
      ...prev,
      customSources: [
        ...(prev.customSources || []),
        {
          ...sourceDraft,
          id: makeId('src'),
          title: sourceDraft.title.trim(),
          sourceUrl: cleanUrl,
        },
      ],
    }));
    setSourceDraft({
      title: '',
      authority: '',
      sourceUrl: '',
      publishedDate: '',
      lastVerified: todayIso(),
    });
    setStatusMessage('User-entered source saved (marked as unverified local note).');
  }

  function handleQuickAddRequiredDoc(docLabel) {
    const exists = (caseData.documents || []).some(
      (doc) => doc.name.toLowerCase() === docLabel.toLowerCase()
    );
    if (exists) {
      setStatusMessage(`"${docLabel}" is already in this case document list.`);
      return;
    }
    setCaseData((prev) => ({
      ...prev,
      documents: [
        ...(prev.documents || []),
        {
          id: makeId('doc'),
          track: 'connection_eligibility',
          name: docLabel,
          requestedBy: analysis.jurisdiction.waterAuthority,
          requestedDate: todayIso(),
          dueDate: '',
          submittedDate: '',
          status: 'missing',
          notes: 'Added from common baseline checklist; verify accepted local format.',
        },
      ],
    }));
    setStatusMessage(`Added missing document prompt: "${docLabel}".`);
  }

  function handleTabKeyDown(e, index) {
    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    e.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  }

  function handleRemoveItem(collection, id) {
    setCaseData((prev) => ({
      ...prev,
      [collection]: (prev[collection] || []).filter((item) => item.id !== id),
    }));
    setStatusMessage('Entry removed from this case session.');
  }

  function handleCopyDossier() {
    if (!navigator.clipboard?.writeText) {
      setStatusMessage('Clipboard unavailable. Use Download or Print instead.');
      return;
    }
    navigator.clipboard
      .writeText(dossierText)
      .then(() =>
        setStatusMessage(
          redactView
            ? 'Redacted follow-up dossier copied.'
            : 'Unredacted follow-up dossier copied — review before sharing.'
        )
      )
      .catch(() => setStatusMessage('Copy failed. Use Download instead.'));
  }

  function handleDownloadDossier() {
    downloadTextFile('water-connection-road-restoration-dossier.txt', dossierText);
    setStatusMessage('Follow-up dossier downloaded locally.');
  }

  const actors = caseData.actors || [];

  return (
    <main className="wcp-page">
      <div className="wcp-back-link wcp-no-print">
        <Link to="/learn">← Back to learning tools</Link>
      </div>

      <header className="wcp-hero">
        <span className="wcp-eyebrow">Civic Follow-up Workspace · Issues #5482 &amp; #5502</span>
        <h1>Public Water Connection Rejection &amp; Road Restoration Planner</h1>
        <p>
          Organize delayed or rejected water connection applications separately from
          road excavation, post-work reinstatement, and service activation. Track
          multiple departments and contractors, keep official fees distinct from
          quotations or unverified demands, and generate a redacted chronology and
          evidence checklist.
        </p>
        <div className="wcp-invariant-row">
          <span className="wcp-pill wcp-pill--info">Feasibility: Not Assessed</span>
          <span className="wcp-pill wcp-pill--info">Approval: Not Guaranteed</span>
          <span className="wcp-pill wcp-pill--safe">
            {redactView ? 'Redaction: ON (Default)' : 'Redaction: OFF (Private View)'}
          </span>
          <span className="wcp-pill">
            Actors: {analysis.actorSummary.departmentCount} dept ·{' '}
            {analysis.actorSummary.contractorCount} contractor
          </span>
        </div>
      </header>

      <aside className="wcp-alert wcp-alert--warn" role="note">
        <strong>Important non-inference notice</strong>
        <p>{PLANNER_DISCLAIMER}</p>
      </aside>

      <aside className="wcp-alert wcp-alert--info" role="note">
        <strong>Privacy &amp; default redaction</strong>
        <p>{PRIVACY_NOTICE}</p>
      </aside>

      {analysis.sensitivity.detected && (
        <div className="wcp-alert wcp-alert--danger" role="alert">
          <strong>
            {analysis.sensitivity.hasHardSecret
              ? 'Sensitive secret pattern detected — raw secrets are never persisted; remove Aadhaar/PAN/OTP/PIN/card values'
              : 'Household or payment identifiers detected in raw entries'}
          </strong>
          <p>
            Detected: {analysis.sensitivity.findings.join(', ')}. Default redaction masks
            these values in display and exported dossiers.
          </p>
        </div>
      )}

      <div className="wcp-toolbar wcp-no-print" aria-label="Workspace controls">
        <div className="wcp-toolbar-group">
          <label className="wcp-field" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>Jurisdiction</span>
            <select
              aria-label="Jurisdiction"
              value={caseData.jurisdictionId}
              onChange={(e) => updateField('jurisdictionId', e.target.value)}
            >
              {JURISDICTION_RULES.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={redactView ? 'wcp-btn wcp-btn--active' : 'wcp-btn wcp-btn--danger'}
            aria-pressed={redactView}
            onClick={() => {
              setRedactView((prev) => !prev);
              setStatusMessage(
                redactView
                  ? 'Switched to unredacted private view. Switch redaction back ON before sharing.'
                  : 'Redaction ON — household identifiers and payment details are masked.'
              );
            }}
          >
            {redactView ? 'Redaction ON (hide IDs)' : 'Redaction OFF (showing raw)'}
          </button>
        </div>

        <div className="wcp-toolbar-group">
          <button type="button" className="wcp-btn wcp-btn--secondary" onClick={handleSaveLocal}>
            Save redacted snapshot
          </button>
          <button type="button" className="wcp-btn wcp-btn--secondary" onClick={resetToBlank}>
            New blank case
          </button>
        </div>
      </div>

      <section className="wcp-panel wcp-no-print" aria-label="Synthetic sample cases">
        <h2>Try a synthetic scenario</h2>
        <p className="wcp-panel-sub">
          All scenarios use invented records to test incomplete applications, missing written
          reasons, road damage after work, contractor handoffs, and revised fee schedules.
        </p>
        <div className="wcp-scenario-grid">
          {SAMPLE_SCENARIOS.map((scenario) => (
            <button
              key={scenario.id}
              type="button"
              className="wcp-scenario-btn"
              onClick={() => loadScenario(scenario.id)}
            >
              <span className="wcp-pill">{scenario.shortTag}</span>
              <strong>{scenario.label}</strong>
              <small>{scenario.description}</small>
            </button>
          ))}
        </div>
      </section>

      <div className="wcp-tabs wcp-no-print" role="tablist" aria-label="Planner sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            id={`wcp-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`wcp-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className={
              activeTab === tab.id ? 'wcp-btn wcp-btn--active' : 'wcp-btn wcp-btn--secondary'
            }
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section className="wcp-panel" aria-label="Separated issue tracks">
        <div className="wcp-record-head">
          <div>
            <h2>Four separated issue tracks</h2>
            <p className="wcp-panel-sub" style={{ marginBottom: 0 }}>
              Eligibility disputes are kept distinct from excavation, road reinstatement,
              and water service activation.
            </p>
          </div>
          <div className="wcp-toolbar-group wcp-no-print" aria-label="Filter records by track">
            <button
              type="button"
              className={
                trackFilter === 'all'
                  ? 'wcp-btn wcp-btn--sm wcp-btn--active'
                  : 'wcp-btn wcp-btn--sm wcp-btn--secondary'
              }
              onClick={() => setTrackFilter('all')}
            >
              All tracks
            </button>
            {ISSUE_TRACKS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={
                  trackFilter === t.id
                    ? 'wcp-btn wcp-btn--sm wcp-btn--active'
                    : 'wcp-btn wcp-btn--sm wcp-btn--secondary'
                }
                onClick={() => setTrackFilter(t.id)}
              >
                {t.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="wcp-track-grid" style={{ marginTop: 12 }}>
          {analysis.trackSummaries.map((track) => (
            <article key={track.id} className={`wcp-track-card ${track.badgeClass}`}>
              <strong>{track.label}</strong>
              <label className="wcp-field">
                <span>Status</span>
                <select
                  aria-label={`${track.shortLabel} track status`}
                  value={track.status}
                  onChange={(e) => updateTrackStatus(track.id, e.target.value)}
                >
                  {TRACK_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <p className="wcp-track-meta">
                {track.milestoneCount} milestones · {track.openDocumentCount} open docs ·{' '}
                {track.inspectionCount} inspections
              </p>
              <p className="wcp-track-meta">
                Owners:{' '}
                {track.owners.length
                  ? track.owners.map((o) => o.name).join(', ')
                  : 'Unassigned'}
              </p>
              {track.flagCount > 0 && (
                <span className="wcp-pill wcp-pill--high">
                  {track.flagCount} flag{track.flagCount === 1 ? '' : 's'}
                </span>
              )}
            </article>
          ))}
        </div>

        {trackFilter !== 'all' && (
          <div className="wcp-filter-banner wcp-no-print" role="status">
            <span>
              Filtering records by track: <strong>{trackLabel(trackFilter)}</strong>
            </span>
            <button
              type="button"
              className="wcp-btn wcp-btn--sm wcp-btn--secondary"
              onClick={() => setTrackFilter('all')}
            >
              Show all tracks
            </button>
          </div>
        )}
      </section>

      <div
        role="tabpanel"
        id={`wcp-panel-${activeTab}`}
        aria-labelledby={`wcp-tab-${activeTab}`}
      >
      {activeTab === 'overview' && (
        <>
          <section className="wcp-panel">
            <h2>Case details &amp; identifiers</h2>
            <p className="wcp-panel-sub">
              Displayed values are{' '}
              <strong>{redactView ? 'redacted by default' : 'unredacted'}</strong>.
            </p>
            <div className="wcp-form-grid">
              <label className="wcp-field">
                <span>Case title</span>
                <input
                  value={caseData.title}
                  onChange={(e) => updateField('title', e.target.value)}
                />
              </label>
              <label className="wcp-field">
                <span>Applied date</span>
                <input
                  type="date"
                  value={caseData.appliedDate}
                  onChange={(e) => updateField('appliedDate', e.target.value)}
                />
              </label>
              <label className="wcp-field">
                <span>Locality / ward (non-sensitive)</span>
                <input
                  value={caseData.localityLabel}
                  onChange={(e) => updateField('localityLabel', e.target.value)}
                  placeholder="Ward / zone label only"
                />
              </label>
              <label className="wcp-field">
                <span>Household / door ref (masked: {displayCase.householdRef || 'none'})</span>
                <input
                  value={redactView ? displayCase.householdRef : caseData.householdRef}
                  readOnly={redactView}
                  onChange={(e) => updateField('householdRef', e.target.value)}
                  placeholder="Toggle redaction off to edit raw value"
                />
              </label>
              <label className="wcp-field">
                <span>Application ref (masked: {displayCase.applicationRef || 'none'})</span>
                <input
                  value={redactView ? displayCase.applicationRef : caseData.applicationRef}
                  readOnly={redactView}
                  onChange={(e) => updateField('applicationRef', e.target.value)}
                  placeholder="Toggle redaction off to edit raw value"
                />
              </label>
              <label className="wcp-field">
                <span>Consumer / account ref (masked: {displayCase.consumerRef || 'none'})</span>
                <input
                  value={redactView ? displayCase.consumerRef : caseData.consumerRef}
                  readOnly={redactView}
                  onChange={(e) => updateField('consumerRef', e.target.value)}
                  placeholder="Optional; masked by default"
                />
              </label>
            </div>
          </section>

          <section className="wcp-panel">
            <h2>Active follow-up flags ({filteredFlags.length})</h2>
            <p className="wcp-panel-sub">
              Flags summarize gaps in records you entered. They do not determine eligibility
              or guarantee outcomes.
            </p>
            {filteredFlags.length ? (
              <div className="wcp-record-list">
                {filteredFlags.map((flag) => (
                  <article key={flag.id} className="wcp-record-card wcp-record-card--flag">
                    <div className="wcp-record-head">
                      <strong>{flag.title}</strong>
                      <div className="wcp-toolbar-group">
                        <span className="wcp-track-badge">{trackLabel(flag.track)}</span>
                        <span
                          className={
                            flag.severity === 'high'
                              ? 'wcp-pill wcp-pill--high'
                              : 'wcp-pill wcp-pill--warn'
                          }
                        >
                          {flag.severity === 'high' ? 'High priority' : 'Review'}
                        </span>
                      </div>
                    </div>
                    <p className="wcp-record-meta">{flag.detail}</p>
                  </article>
                ))}
              </div>
            ) : (
              <div className="wcp-empty">
                No automated record gaps flagged for this filter. Add milestones, documents,
                rejections, fees, or handoffs in the tabs above.
              </div>
            )}
          </section>

          <section className="wcp-panel">
            <h2>Local rules &amp; source verification dates</h2>
            <p className="wcp-panel-sub">
              Official fee circular status:{' '}
              <strong>{analysis.jurisdiction.activeFeeSchedule?.label}</strong>
              {caseData.applicableScheduleVersion
                ? ` · User-recorded circular tag (unverified): ${caseData.applicableScheduleVersion}`
                : ''}
              . {analysis.jurisdiction.activeFeeSchedule?.summary}
            </p>
            <ul className="wcp-source-list">
              {filteredRules.map((rule) => (
                <li key={rule.id} className="wcp-source-item">
                  <div className="wcp-record-head">
                    <strong>{rule.title}</strong>
                    <div className="wcp-toolbar-group">
                      <span className="wcp-track-badge">{trackLabel(rule.track)}</span>
                      <span className="wcp-pill">
                        {rule.sourceType === 'primary_document'
                          ? 'Published document'
                          : 'Official portal'}
                      </span>
                      <span
                        className={
                          rule.freshness.isStale
                            ? 'wcp-pill wcp-pill--warn'
                            : 'wcp-pill wcp-pill--safe'
                        }
                      >
                        {rule.freshness.label}
                      </span>
                    </div>
                  </div>
                  <p className="wcp-record-meta">
                    {rule.authority}
                    {rule.scope ? ` · Scope: ${rule.scope}` : ''}
                    {` · Published: ${rule.publishedDate || 'Unavailable'}`}
                    {` · Effective: ${rule.effectiveDate || 'Verify locally'}`}
                  </p>
                  <p className="wcp-record-meta">{rule.summary}</p>
                  {rule.safeUrl ? (
                    <a href={rule.sourceUrl} target="_blank" rel="noreferrer noopener">
                      {rule.sourceUrl}
                    </a>
                  ) : (
                    <span className="wcp-record-meta">Link unavailable (non-HTTPS URL)</span>
                  )}
                </li>
              ))}
              {analysis.customSourcesWithFreshness.map((src) => (
                <li key={src.id} className="wcp-source-item">
                  <div className="wcp-record-head">
                    <strong>{src.title}</strong>
                    <div className="wcp-toolbar-group">
                      <span className="wcp-pill wcp-pill--warn">
                        User-entered · not independently verified
                      </span>
                      <span className="wcp-pill wcp-pill--warn">{src.freshness.label}</span>
                      <button
                        type="button"
                        className="wcp-btn wcp-btn--sm wcp-btn--secondary wcp-no-print"
                        onClick={() => handleRemoveItem('customSources', src.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <p className="wcp-record-meta">
                    {src.authority || 'User-entered authority'}
                    {src.publishedDate ? ` · Published ${src.publishedDate}` : ''}
                  </p>
                  {src.safeUrl ? (
                    <a href={src.sourceUrl} target="_blank" rel="noreferrer noopener">
                      {src.sourceUrl}
                    </a>
                  ) : (
                    <span className="wcp-record-meta">URL removed (HTTPS required)</span>
                  )}
                </li>
              ))}
            </ul>

            <form onSubmit={handleAddCustomSource} className="wcp-no-print" style={{ marginTop: 14 }}>
              <h3>Add a local official source you verified</h3>
              <div className="wcp-form-grid">
                <label className="wcp-field">
                  <span>Source title</span>
                  <input
                    value={sourceDraft.title}
                    onChange={(e) => setSourceDraft((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. City Water Board Tariff Order"
                  />
                </label>
                <label className="wcp-field">
                  <span>Authority</span>
                  <input
                    value={sourceDraft.authority}
                    onChange={(e) => setSourceDraft((p) => ({ ...p, authority: e.target.value }))}
                  />
                </label>
                <label className="wcp-field">
                  <span>Official HTTPS URL</span>
                  <input
                    type="url"
                    value={sourceDraft.sourceUrl}
                    onChange={(e) => setSourceDraft((p) => ({ ...p, sourceUrl: e.target.value }))}
                    placeholder="https://..."
                  />
                </label>
                <label className="wcp-field">
                  <span>Date last checked</span>
                  <input
                    type="date"
                    value={sourceDraft.lastVerified}
                    onChange={(e) =>
                      setSourceDraft((p) => ({ ...p, lastVerified: e.target.value }))
                    }
                  />
                </label>
              </div>
              <button type="submit" className="wcp-btn wcp-btn--secondary">
                Add local source note
              </button>
            </form>
          </section>

          <section className="wcp-panel">
            <h2>Official appeal &amp; grievance routes</h2>
            <p className="wcp-panel-sub">
              Routes are grouped by track so road restoration complaints go to the road
              authority rather than stalling inside water application support.
            </p>
            <ul className="wcp-source-list">
              {filteredRoutes.map((route) => (
                <li key={route.id} className="wcp-source-item">
                  <div className="wcp-record-head">
                    <strong>{route.label}</strong>
                    <div className="wcp-toolbar-group">
                      <span className="wcp-track-badge">{trackLabel(route.track)}</span>
                      <span className="wcp-pill">{route.stage}</span>
                      <span
                        className={
                          route.freshness.isStale
                            ? 'wcp-pill wcp-pill--warn'
                            : 'wcp-pill wcp-pill--safe'
                        }
                      >
                        {route.freshness.label}
                      </span>
                    </div>
                  </div>
                  <p className="wcp-record-meta">
                    {route.authority} · Verified {route.lastVerified} — {route.notes}
                  </p>
                  {route.safeUrl ? (
                    <a href={route.url} target="_blank" rel="noreferrer noopener">
                      {route.url}
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {activeTab === 'milestones' && (
        <>
          <section className="wcp-panel">
            <h2>Application milestones</h2>
            <form onSubmit={handleAddMilestone} className="wcp-no-print">
              <div className="wcp-form-grid">
                <label className="wcp-field">
                  <span>Milestone title</span>
                  <input
                    value={milestoneDraft.title}
                    onChange={(e) => setMilestoneDraft((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Site inspection scheduled"
                  />
                </label>
                <label className="wcp-field">
                  <span>Track</span>
                  <select
                    value={milestoneDraft.track}
                    onChange={(e) => setMilestoneDraft((p) => ({ ...p, track: e.target.value }))}
                  >
                    {ISSUE_TRACKS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field">
                  <span>Date</span>
                  <input
                    type="date"
                    value={milestoneDraft.date}
                    onChange={(e) => setMilestoneDraft((p) => ({ ...p, date: e.target.value }))}
                  />
                </label>
                <label className="wcp-field">
                  <span>Status</span>
                  <select
                    value={milestoneDraft.status}
                    onChange={(e) => setMilestoneDraft((p) => ({ ...p, status: e.target.value }))}
                  >
                    {MILESTONE_STATUS_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field">
                  <span>Department / Contractor</span>
                  <select
                    value={milestoneDraft.actorId}
                    onChange={(e) => setMilestoneDraft((p) => ({ ...p, actorId: e.target.value }))}
                  >
                    <option value="">Unassigned</option>
                    {actors.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.type})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field">
                  <span>Reference (masked by default)</span>
                  <input
                    value={milestoneDraft.reference}
                    onChange={(e) =>
                      setMilestoneDraft((p) => ({ ...p, reference: e.target.value }))
                    }
                  />
                </label>
                <label className="wcp-field wcp-field--full">
                  <span>Notes</span>
                  <textarea
                    value={milestoneDraft.notes}
                    onChange={(e) => setMilestoneDraft((p) => ({ ...p, notes: e.target.value }))}
                  />
                </label>
              </div>
              <button type="submit" className="wcp-btn">
                Add milestone
              </button>
            </form>

            <div className="wcp-record-list">
              {filteredMilestones.length ? (
                filteredMilestones.map((ms) => (
                  <article key={ms.id} className="wcp-record-card">
                    <div className="wcp-record-head">
                      <strong>
                        {ms.date || 'No date'} · {ms.title}
                      </strong>
                      <div className="wcp-toolbar-group">
                        <span className="wcp-track-badge">{trackLabel(ms.track)}</span>
                        <span className="wcp-pill">{ms.status}</span>
                        <button
                          type="button"
                          className="wcp-btn wcp-btn--sm wcp-btn--secondary wcp-no-print"
                          onClick={() => handleRemoveItem('milestones', ms.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    <p className="wcp-record-meta">
                      {ms.actorId && analysis.actorSummary.actorById[ms.actorId]
                        ? `Actor: ${analysis.actorSummary.actorById[ms.actorId].name} · `
                        : ''}
                      {ms.reference ? `Ref: ${ms.reference} · ` : ''}
                      {ms.notes}
                    </p>
                  </article>
                ))
              ) : (
                <div className="wcp-empty">No milestones logged for this track filter.</div>
              )}
            </div>
          </section>

          <section className="wcp-panel">
            <h2>Document requests &amp; deficiencies</h2>
            <div className="wcp-quick-docs wcp-no-print">
              <p className="wcp-panel-sub" style={{ marginBottom: 8 }}>
                Common application document prompts (verify the exact accepted list with your local utility):
              </p>
              <div className="wcp-toolbar-group">
                {REQUIRED_APPLICATION_DOCS.map((docLabel) => (
                  <button
                    key={docLabel}
                    type="button"
                    className="wcp-btn wcp-btn--sm wcp-btn--secondary"
                    onClick={() => handleQuickAddRequiredDoc(docLabel)}
                  >
                    + {docLabel}
                  </button>
                ))}
              </div>
            </div>
            <form onSubmit={handleAddDoc} className="wcp-no-print">
              <div className="wcp-form-grid">
                <label className="wcp-field">
                  <span>Document name</span>
                  <input
                    value={docDraft.name}
                    onChange={(e) => setDocDraft((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Occupancy proof"
                  />
                </label>
                <label className="wcp-field">
                  <span>Track</span>
                  <select
                    value={docDraft.track}
                    onChange={(e) => setDocDraft((p) => ({ ...p, track: e.target.value }))}
                  >
                    {ISSUE_TRACKS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field">
                  <span>Requested by</span>
                  <input
                    value={docDraft.requestedBy}
                    onChange={(e) => setDocDraft((p) => ({ ...p, requestedBy: e.target.value }))}
                  />
                </label>
                <label className="wcp-field">
                  <span>Status</span>
                  <select
                    value={docDraft.status}
                    onChange={(e) => setDocDraft((p) => ({ ...p, status: e.target.value }))}
                  >
                    {DOCUMENT_STATUS_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field">
                  <span>Requested date</span>
                  <input
                    type="date"
                    value={docDraft.requestedDate}
                    onChange={(e) =>
                      setDocDraft((p) => ({ ...p, requestedDate: e.target.value }))
                    }
                  />
                </label>
                <label className="wcp-field">
                  <span>Due date</span>
                  <input
                    type="date"
                    value={docDraft.dueDate}
                    onChange={(e) => setDocDraft((p) => ({ ...p, dueDate: e.target.value }))}
                  />
                </label>
                <label className="wcp-field wcp-field--full">
                  <span>Notes</span>
                  <textarea
                    value={docDraft.notes}
                    onChange={(e) => setDocDraft((p) => ({ ...p, notes: e.target.value }))}
                  />
                </label>
              </div>
              <button type="submit" className="wcp-btn">
                Add document request
              </button>
            </form>

            <div className="wcp-record-list">
              {filteredDocs.length ? (
                filteredDocs.map((doc) => (
                  <article key={doc.id} className="wcp-record-card">
                    <div className="wcp-record-head">
                      <strong>{doc.name}</strong>
                      <div className="wcp-toolbar-group">
                        <span className="wcp-track-badge">{trackLabel(doc.track)}</span>
                        <select
                          aria-label={`Status for ${doc.name}`}
                          value={doc.status}
                          onChange={(e) => handleUpdateDocStatus(doc.id, e.target.value)}
                        >
                          {DOCUMENT_STATUS_OPTIONS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="wcp-btn wcp-btn--sm wcp-btn--secondary wcp-no-print"
                          onClick={() => handleRemoveItem('documents', doc.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    <p className="wcp-record-meta">
                      {doc.requestedBy ? `Requested by ${doc.requestedBy}` : 'Authority not noted'}
                      {doc.dueDate ? ` · Due ${doc.dueDate}` : ''}
                      {doc.notes ? ` · ${doc.notes}` : ''}
                    </p>
                  </article>
                ))
              ) : (
                <div className="wcp-empty">No document requests logged for this filter.</div>
              )}
            </div>
          </section>
        </>
      )}

      {activeTab === 'inspections' && (
        <>
          <section className="wcp-panel">
            <h2>Inspection notes &amp; post-work road damage</h2>
            <p className="wcp-panel-sub">
              Any reported road defect (minor/moderate/severe) is automatically routed to the
              Road Restoration &amp; Reinstatement track.
            </p>
            <form onSubmit={handleAddInspection} className="wcp-no-print">
              <div className="wcp-form-grid">
                <label className="wcp-field">
                  <span>Date</span>
                  <input
                    type="date"
                    value={inspectionDraft.date}
                    onChange={(e) => setInspectionDraft((p) => ({ ...p, date: e.target.value }))}
                  />
                </label>
                <label className="wcp-field">
                  <span>Track</span>
                  <select
                    value={inspectionDraft.track}
                    onChange={(e) => setInspectionDraft((p) => ({ ...p, track: e.target.value }))}
                  >
                    {ISSUE_TRACKS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field">
                  <span>Road damage severity after work</span>
                  <select
                    value={inspectionDraft.damageSeverity}
                    onChange={(e) =>
                      setInspectionDraft((p) => ({ ...p, damageSeverity: e.target.value }))
                    }
                  >
                    {DAMAGE_SEVERITY_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field">
                  <span>Inspector / observer role</span>
                  <input
                    value={inspectionDraft.inspectorRole}
                    onChange={(e) =>
                      setInspectionDraft((p) => ({ ...p, inspectorRole: e.target.value }))
                    }
                    placeholder="e.g. Ward engineer / Resident observation"
                  />
                </label>
                <label className="wcp-field">
                  <span>Department / Contractor</span>
                  <select
                    value={inspectionDraft.actorId}
                    onChange={(e) =>
                      setInspectionDraft((p) => ({ ...p, actorId: e.target.value }))
                    }
                  >
                    <option value="">Unassigned</option>
                    {actors.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.type})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field wcp-field--full">
                  <span>Factual observation</span>
                  <textarea
                    value={inspectionDraft.observation}
                    onChange={(e) =>
                      setInspectionDraft((p) => ({ ...p, observation: e.target.value }))
                    }
                  />
                </label>
                <label className="wcp-field">
                  <span>Follow-up action</span>
                  <input
                    value={inspectionDraft.followUpAction}
                    onChange={(e) =>
                      setInspectionDraft((p) => ({ ...p, followUpAction: e.target.value }))
                    }
                  />
                </label>
                <label className="wcp-field">
                  <span>Evidence note (do not upload raw IDs)</span>
                  <input
                    value={inspectionDraft.evidenceTag}
                    onChange={(e) =>
                      setInspectionDraft((p) => ({ ...p, evidenceTag: e.target.value }))
                    }
                    placeholder="e.g. Dated wide-angle road photo"
                  />
                </label>
              </div>
              <button type="submit" className="wcp-btn">
                Log inspection note
              </button>
            </form>

            <div className="wcp-record-list">
              {filteredInspections.length ? (
                filteredInspections.map((insp) => (
                  <article
                    key={insp.id}
                    className={
                      insp.damageSeverity !== 'none'
                        ? 'wcp-record-card wcp-record-card--flag'
                        : 'wcp-record-card'
                    }
                  >
                    <div className="wcp-record-head">
                      <strong>
                        {insp.date || 'No date'} · {insp.inspectorRole || 'Observation'}
                      </strong>
                      <div className="wcp-toolbar-group">
                        <span className="wcp-track-badge">{trackLabel(insp.track)}</span>
                        {insp.damageSeverity !== 'none' && (
                          <span className="wcp-pill wcp-pill--high">
                            Road defect: {insp.damageSeverity}
                          </span>
                        )}
                        <button
                          type="button"
                          className="wcp-btn wcp-btn--sm wcp-btn--secondary wcp-no-print"
                          onClick={() => handleRemoveItem('inspections', insp.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    <p className="wcp-record-meta">
                      {insp.actorId && analysis.actorSummary.actorById[insp.actorId]
                        ? `Actor: ${analysis.actorSummary.actorById[insp.actorId].name} · `
                        : ''}
                      {insp.observation}
                    </p>
                    {insp.followUpAction && (
                      <p className="wcp-record-meta">Next: {insp.followUpAction}</p>
                    )}
                  </article>
                ))
              ) : (
                <div className="wcp-empty">No inspection notes logged yet.</div>
              )}
            </div>
          </section>

          <section className="wcp-panel">
            <h2>Written rejection reasons</h2>
            <p className="wcp-panel-sub">
              Verbal refusals or blank portal statuses are flagged automatically so you can
              request a formal written speaking order before filing an appeal.
            </p>
            <form onSubmit={handleAddRejection} className="wcp-no-print">
              <div className="wcp-form-grid">
                <label className="wcp-field">
                  <span>Date</span>
                  <input
                    type="date"
                    value={rejectionDraft.date}
                    onChange={(e) => setRejectionDraft((p) => ({ ...p, date: e.target.value }))}
                  />
                </label>
                <label className="wcp-field">
                  <span>Reason mode</span>
                  <select
                    value={rejectionDraft.reasonMode}
                    onChange={(e) =>
                      setRejectionDraft((p) => ({ ...p, reasonMode: e.target.value }))
                    }
                  >
                    {REJECTION_REASON_MODES.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field">
                  <span>Track</span>
                  <select
                    value={rejectionDraft.track}
                    onChange={(e) =>
                      setRejectionDraft((p) => ({ ...p, track: e.target.value }))
                    }
                  >
                    {ISSUE_TRACKS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field">
                  <span>Authority / office</span>
                  <input
                    value={rejectionDraft.authority}
                    onChange={(e) =>
                      setRejectionDraft((p) => ({ ...p, authority: e.target.value }))
                    }
                    placeholder={analysis.jurisdiction.waterAuthority}
                  />
                </label>
                <label className="wcp-field">
                  <span>Appeal deadline noted</span>
                  <input
                    type="date"
                    value={rejectionDraft.appealDeadline}
                    onChange={(e) =>
                      setRejectionDraft((p) => ({ ...p, appealDeadline: e.target.value }))
                    }
                  />
                </label>
                <label className="wcp-field wcp-field--full">
                  <span>Stated reason (or leave blank if no written reason given)</span>
                  <textarea
                    value={rejectionDraft.statedReason}
                    onChange={(e) =>
                      setRejectionDraft((p) => ({ ...p, statedReason: e.target.value }))
                    }
                  />
                </label>
                <label className="wcp-field">
                  <span>Policy / rule cited</span>
                  <input
                    value={rejectionDraft.policyCited}
                    onChange={(e) =>
                      setRejectionDraft((p) => ({ ...p, policyCited: e.target.value }))
                    }
                  />
                </label>
                <label className="wcp-checkbox-row">
                  <input
                    type="checkbox"
                    checked={rejectionDraft.writtenOrderRequested}
                    onChange={(e) =>
                      setRejectionDraft((p) => ({
                        ...p,
                        writtenOrderRequested: e.target.checked,
                      }))
                    }
                  />
                  <span>Written speaking order already requested</span>
                </label>
              </div>
              <button type="submit" className="wcp-btn">
                Record rejection / refusal
              </button>
            </form>

            <div className="wcp-record-list">
              {filteredRejections.length ? (
                filteredRejections.map((rej) => {
                  const noWritten =
                    rej.reasonMode !== 'written_reason_given' || !rej.statedReason?.trim();
                  return (
                    <article
                      key={rej.id}
                      className={
                        noWritten ? 'wcp-record-card wcp-record-card--flag' : 'wcp-record-card'
                      }
                    >
                      <div className="wcp-record-head">
                        <strong>
                          {rej.date || 'No date'} · {rej.authority}
                        </strong>
                        <div className="wcp-toolbar-group">
                          <span className="wcp-track-badge">{trackLabel(rej.track)}</span>
                          <span
                            className={
                              noWritten ? 'wcp-pill wcp-pill--high' : 'wcp-pill wcp-pill--info'
                            }
                          >
                            {noWritten ? 'No written reason' : 'Written reason recorded'}
                          </span>
                          <button
                            type="button"
                            className="wcp-btn wcp-btn--sm wcp-btn--secondary wcp-no-print"
                            onClick={() => handleRemoveItem('rejections', rej.id)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                      <p className="wcp-record-meta">
                        {rej.statedReason || 'No written explanation recorded.'}
                        {rej.policyCited ? ` · Policy: ${rej.policyCited}` : ''}
                        {rej.appealDeadline ? ` · Appeal date noted: ${rej.appealDeadline}` : ''}
                      </p>
                    </article>
                  );
                })
              ) : (
                <div className="wcp-empty">No rejection notices logged.</div>
              )}
            </div>
          </section>
        </>
      )}

      {activeTab === 'fees' && (
        <section className="wcp-panel">
          <h2>Separated fee ledger (never combined)</h2>
          <p className="wcp-panel-sub">
            Official fees, private contractor quotations, and unverified payment demands are
            tracked separately. Schedule reference:{' '}
            <strong>{analysis.feeSummary.activeScheduleVersion}</strong>
            {analysis.feeSummary.scheduleReferenceSource === 'user_entered_unverified'
              ? ' (user-recorded — verify against official circular)'
              : ''}.
          </p>

          <div className="wcp-form-grid wcp-no-print" style={{ marginBottom: 14 }}>
            <label className="wcp-field wcp-field--full">
              <span>Current official circular / schedule version (user-recorded from utility portal, optional)</span>
              <input
                value={caseData.applicableScheduleVersion || ''}
                onChange={(e) => updateField('applicableScheduleVersion', e.target.value)}
                placeholder="e.g. circular reference printed on current official portal"
              />
            </label>
          </div>

          <div className="wcp-fee-grid" aria-label="Separate fee category totals">
            <article className="wcp-fee-card wcp-fee--official">
              <span className="wcp-eyebrow">Official Fees / Deposits</span>
              <div className="wcp-fee-amount">
                {formatInr(analysis.feeSummary.officialFees.total)}
              </div>
              <p className="wcp-record-meta">
                {analysis.feeSummary.officialFees.count} entry/entries · Verify against official
                receipt and active tariff schedule.
              </p>
            </article>
            <article className="wcp-fee-card wcp-fee--quote">
              <span className="wcp-eyebrow">Contractor Quotations (Non-official)</span>
              <div className="wcp-fee-amount">
                {formatInr(analysis.feeSummary.contractorQuotations.total)}
              </div>
              <p className="wcp-record-meta">
                {analysis.feeSummary.contractorQuotations.count} quote(s) · Private estimates
                are NOT government fees.
              </p>
            </article>
            <article className="wcp-fee-card wcp-fee--unverified">
              <span className="wcp-eyebrow">Unverified Demands</span>
              <div className="wcp-fee-amount">
                {formatInr(analysis.feeSummary.unverifiedDemands.total)}
              </div>
              <p className="wcp-record-meta">
                {analysis.feeSummary.unverifiedDemands.count} request(s) · Do not treat as
                payable without written official confirmation.
              </p>
            </article>
          </div>

          {analysis.feeSummary.hasRevisedScheduleMismatch && (
            <div className="wcp-alert wcp-alert--warn" role="alert">
              <strong>Revised fee schedule notice</strong>
              <p>
                Official entries reference differing or superseded schedules (
                {analysis.feeSummary.seenOfficialScheduleVersions.join(', ')}). Confirm in
                writing which schedule effective date governs your application date.
              </p>
            </div>
          )}

          {analysis.feeSummary.classificationWarnings.length > 0 && (
            <div className="wcp-alert wcp-alert--warn" role="alert">
              <strong>Fee category verification needed</strong>
              <p>{analysis.feeSummary.classificationWarnings[0].reason}</p>
            </div>
          )}

          <form onSubmit={handleAddFee} className="wcp-no-print">
            <div className="wcp-form-grid">
              <label className="wcp-field">
                <span>Fee category</span>
                <select
                  value={feeDraft.category}
                  onChange={(e) => setFeeDraft((p) => ({ ...p, category: e.target.value }))}
                >
                  {FEE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="wcp-field">
                <span>Track</span>
                <select
                  value={feeDraft.track}
                  onChange={(e) => setFeeDraft((p) => ({ ...p, track: e.target.value }))}
                >
                  {ISSUE_TRACKS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="wcp-field">
                <span>Label / description</span>
                <input
                  value={feeDraft.label}
                  onChange={(e) => setFeeDraft((p) => ({ ...p, label: e.target.value }))}
                  placeholder="e.g. Road-cut deposit"
                />
              </label>
              <label className="wcp-field">
                <span>Amount (INR)</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={feeDraft.amount}
                  onChange={(e) => setFeeDraft((p) => ({ ...p, amount: e.target.value }))}
                />
              </label>
              <label className="wcp-field">
                <span>Payee / requester</span>
                <input
                  value={feeDraft.payee}
                  onChange={(e) => setFeeDraft((p) => ({ ...p, payee: e.target.value }))}
                />
              </label>
              <label className="wcp-field">
                <span>Schedule version tag</span>
                <input
                  value={feeDraft.scheduleVersion}
                  onChange={(e) =>
                    setFeeDraft((p) => ({ ...p, scheduleVersion: e.target.value }))
                  }
                  placeholder={analysis.feeSummary.activeScheduleVersion}
                />
              </label>
              <label className="wcp-field">
                <span>Receipt ref (redacted by default)</span>
                <input
                  value={feeDraft.receiptRef}
                  onChange={(e) => setFeeDraft((p) => ({ ...p, receiptRef: e.target.value }))}
                />
              </label>
              <label className="wcp-field">
                <span>Verification status</span>
                <select
                  value={feeDraft.verificationStatus}
                  onChange={(e) =>
                    setFeeDraft((p) => ({ ...p, verificationStatus: e.target.value }))
                  }
                >
                  {FEE_VERIFICATION_STATUSES.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button type="submit" className="wcp-btn">
              Add fee / quotation / demand
            </button>
          </form>

          <div className="wcp-record-list">
            {filteredFees.length ? (
              filteredFees.map((fee) => {
                const meta = FEE_CATEGORY_BY_ID[fee.category] || FEE_CATEGORIES[2];
                return (
                  <article key={fee.id} className={`wcp-record-card ${meta.badgeClass}`}>
                    <div className="wcp-record-head">
                      <strong>
                        {fee.label} — {formatInr(fee.amount)}
                      </strong>
                      <div className="wcp-toolbar-group">
                        <span className="wcp-pill">{meta.shortLabel}</span>
                        <span className="wcp-track-badge">{trackLabel(fee.track)}</span>
                        <button
                          type="button"
                          className="wcp-btn wcp-btn--sm wcp-btn--secondary wcp-no-print"
                          onClick={() => handleRemoveItem('fees', fee.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    <p className="wcp-record-meta">
                      Payee: {fee.payee || 'Unspecified'} · Schedule:{' '}
                      {fee.scheduleVersion || 'None'} · Receipt:{' '}
                      {fee.receiptRef || 'Not recorded'}
                      {fee.paymentMethod ? ` · Method: ${fee.paymentMethod}` : ''}
                    </p>
                    {fee.notes && <p className="wcp-record-meta">{fee.notes}</p>}
                  </article>
                );
              })
            ) : (
              <div className="wcp-empty">No fee entries logged for this filter.</div>
            )}
          </div>
        </section>
      )}

      {activeTab === 'actors' && (
        <>
          <section className="wcp-panel">
            <h2>Departments &amp; contractors ({actors.length})</h2>
            <p className="wcp-panel-sub">
              Add multiple municipal/utility departments and multiple contractors to track who
              owns eligibility, excavation, reinstatement, and service activation.
            </p>
            <form onSubmit={handleAddActor} className="wcp-no-print">
              <div className="wcp-form-grid">
                <label className="wcp-field">
                  <span>Name</span>
                  <input
                    value={actorDraft.name}
                    onChange={(e) => setActorDraft((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Contractor B — Road Reinstatement"
                  />
                </label>
                <label className="wcp-field">
                  <span>Type</span>
                  <select
                    value={actorDraft.type}
                    onChange={(e) => setActorDraft((p) => ({ ...p, type: e.target.value }))}
                  >
                    {ACTOR_TYPES.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field">
                  <span>Role</span>
                  <input
                    value={actorDraft.role}
                    onChange={(e) => setActorDraft((p) => ({ ...p, role: e.target.value }))}
                    placeholder="e.g. Surface sealing & compaction"
                  />
                </label>
                <label className="wcp-field">
                  <span>Official channel label</span>
                  <input
                    value={actorDraft.referenceChannel}
                    onChange={(e) =>
                      setActorDraft((p) => ({ ...p, referenceChannel: e.target.value }))
                    }
                    placeholder="e.g. Ward engineering work order"
                  />
                </label>
              </div>
              <div className="wcp-toolbar-group" style={{ marginBottom: 12 }}>
                <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>Assigned tracks:</span>
                {ISSUE_TRACKS.map((t) => (
                  <label key={t.id} className="wcp-checkbox-row">
                    <input
                      type="checkbox"
                      checked={actorDraft.tracks.includes(t.id)}
                      onChange={() => toggleActorDraftTrack(t.id)}
                    />
                    <span>{t.shortLabel}</span>
                  </label>
                ))}
              </div>
              <button type="submit" className="wcp-btn">
                Add department / contractor
              </button>
            </form>

            <div className="wcp-record-list">
              {actors.map((actor) => (
                <article key={actor.id} className="wcp-record-card">
                  <div className="wcp-record-head">
                    <strong>{actor.name}</strong>
                    <div className="wcp-toolbar-group">
                      <span className="wcp-pill">
                        {actor.type === 'department' ? 'Department' : 'Contractor'}
                      </span>
                      {(actor.tracks || []).map((t) => (
                        <span key={t} className="wcp-track-badge">
                          {trackLabel(t)}
                        </span>
                      ))}
                      <button
                        type="button"
                        className="wcp-btn wcp-btn--sm wcp-btn--secondary wcp-no-print"
                        onClick={() => handleRemoveItem('actors', actor.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <p className="wcp-record-meta">
                    {actor.role}
                    {actor.referenceChannel ? ` · Channel: ${actor.referenceChannel}` : ''}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section className="wcp-panel">
            <h2>Contractor &amp; department handoff log</h2>
            <form onSubmit={handleAddHandoff} className="wcp-no-print">
              <div className="wcp-form-grid">
                <label className="wcp-field">
                  <span>From</span>
                  <select
                    value={handoffDraft.fromActorId}
                    onChange={(e) =>
                      setHandoffDraft((p) => ({ ...p, fromActorId: e.target.value }))
                    }
                  >
                    <option value="">Select sender</option>
                    {actors.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field">
                  <span>To</span>
                  <select
                    value={handoffDraft.toActorId}
                    onChange={(e) =>
                      setHandoffDraft((p) => ({ ...p, toActorId: e.target.value }))
                    }
                  >
                    <option value="">Select receiver</option>
                    {actors.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field">
                  <span>Date</span>
                  <input
                    type="date"
                    value={handoffDraft.date}
                    onChange={(e) => setHandoffDraft((p) => ({ ...p, date: e.target.value }))}
                  />
                </label>
                <label className="wcp-field">
                  <span>Track</span>
                  <select
                    value={handoffDraft.track}
                    onChange={(e) => setHandoffDraft((p) => ({ ...p, track: e.target.value }))}
                  >
                    {ISSUE_TRACKS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field">
                  <span>Handoff status</span>
                  <select
                    value={handoffDraft.status}
                    onChange={(e) => setHandoffDraft((p) => ({ ...p, status: e.target.value }))}
                  >
                    {HANDOFF_STATUS_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="wcp-field">
                  <span>Handover memo ref</span>
                  <input
                    value={handoffDraft.handoverDocRef}
                    onChange={(e) =>
                      setHandoffDraft((p) => ({ ...p, handoverDocRef: e.target.value }))
                    }
                  />
                </label>
                <label className="wcp-field">
                  <span>Open items</span>
                  <input
                    value={handoffDraft.openItems}
                    onChange={(e) =>
                      setHandoffDraft((p) => ({ ...p, openItems: e.target.value }))
                    }
                  />
                </label>
              </div>
              <button type="submit" className="wcp-btn">
                Log handoff
              </button>
            </form>

            <div className="wcp-record-list">
              {filteredHandoffs.length ? (
                filteredHandoffs.map((ho) => {
                  const fromName =
                    analysis.actorSummary.actorById[ho.fromActorId]?.name || 'Sender';
                  const toName =
                    analysis.actorSummary.actorById[ho.toActorId]?.name || 'Receiver';
                  const isGap = ho.status !== 'complete' || !ho.handoverDocRef;
                  return (
                    <article
                      key={ho.id}
                      className={isGap ? 'wcp-record-card wcp-record-card--flag' : 'wcp-record-card'}
                    >
                      <div className="wcp-record-head">
                        <strong>
                          {ho.date} · {fromName} → {toName}
                        </strong>
                        <div className="wcp-toolbar-group">
                          <span className="wcp-track-badge">{trackLabel(ho.track)}</span>
                          <span
                            className={isGap ? 'wcp-pill wcp-pill--high' : 'wcp-pill wcp-pill--safe'}
                          >
                            {ho.status}
                          </span>
                          <button
                            type="button"
                            className="wcp-btn wcp-btn--sm wcp-btn--secondary wcp-no-print"
                            onClick={() => handleRemoveItem('handoffs', ho.id)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                      <p className="wcp-record-meta">
                        Memo: {ho.handoverDocRef || 'Missing'}
                        {ho.openItems ? ` · Open: ${ho.openItems}` : ''}
                      </p>
                    </article>
                  );
                })
              ) : (
                <div className="wcp-empty">No contractor or department handoffs logged.</div>
              )}
            </div>
          </section>
        </>
      )}

      {activeTab === 'chronology' && (
        <>
          <section className="wcp-panel">
            <h2>Evidence checklist ({evidence.completedCount}/{evidence.totalCount})</h2>
            <div
              className="wcp-progress-track"
              role="progressbar"
              aria-label="Evidence checklist progress"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={evidence.progressPercent}
            >
              <span style={{ width: `${evidence.progressPercent}%` }} />
            </div>
            <div className="wcp-record-list">
              {evidence.items.map((item) => (
                <label
                  key={item.id}
                  className={
                    item.checked ? 'wcp-check-item wcp-check-item--done' : 'wcp-check-item'
                  }
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => handleToggleEvidence(item.id)}
                  />
                  <div>
                    <div className="wcp-toolbar-group">
                      <strong>{item.label}</strong>
                      <span className="wcp-track-badge">{trackLabel(item.track)}</span>
                      {item.priority === 'high' && (
                        <span className="wcp-pill wcp-pill--high">Priority</span>
                      )}
                    </div>
                    <p className="wcp-record-meta">{item.detail}</p>
                  </div>
                </label>
              ))}
            </div>
          </section>

          <section className="wcp-panel">
            <h2>Generated chronology ({filteredChronology.length} events)</h2>
            <div className="wcp-record-list">
              {filteredChronology.length ? (
                filteredChronology.map((event) => (
                  <article
                    key={event.id}
                    className={
                      event.warning ? 'wcp-record-card wcp-record-card--flag' : 'wcp-record-card'
                    }
                  >
                    <div className="wcp-record-head">
                      <strong>
                        {event.date || 'Date missing'} · {event.title}
                      </strong>
                      <span className="wcp-track-badge">{trackLabel(event.track)}</span>
                    </div>
                    {event.actor && (
                      <p className="wcp-record-meta">Actor: {event.actor}</p>
                    )}
                    {event.detail && <p className="wcp-record-meta">{event.detail}</p>}
                    {event.warning && (
                      <p className="wcp-record-meta" style={{ color: '#991b1b', fontWeight: 700 }}>
                        Flag: {event.warning}
                      </p>
                    )}
                  </article>
                ))
              ) : (
                <div className="wcp-empty">No chronological entries for this filter.</div>
              )}
            </div>
          </section>

          <section className="wcp-panel">
            <h2>Follow-up dossier export</h2>
            <p className="wcp-panel-sub">
              Generated output is{' '}
              <strong>{redactView ? 'redacted by default' : 'UNREDACTED'}</strong>.
            </p>
            <div className="wcp-toolbar-group wcp-no-print" style={{ marginBottom: 12 }}>
              <button type="button" className="wcp-btn" onClick={handleCopyDossier}>
                Copy dossier
              </button>
              <button
                type="button"
                className="wcp-btn wcp-btn--secondary"
                onClick={handleDownloadDossier}
              >
                Download dossier (.txt)
              </button>
              <button
                type="button"
                className="wcp-btn wcp-btn--secondary"
                onClick={() => window.print()}
              >
                Print dossier
              </button>
            </div>
            <pre className="wcp-dossier" aria-label="Generated follow-up dossier">
              {dossierText}
            </pre>
          </section>
        </>
      )}
      </div>

      <p className="wcp-status-msg" role="status" aria-live="polite">
        {statusMessage}
      </p>
    </main>
  );
}
