import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileWarning,
  Flag,
  History,
  Landmark,
  RefreshCw,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  WifiOff,
} from 'lucide-react';
import { LanguageContext } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import { safeHttpUrl } from '../../utils/safeContent';
import {
  AUTHORITIES,
  BASELINE_RECORDS,
  DOCUMENT_READINESS_CHECKLIST_ITEMS,
  EVIDENCE_POLICY,
  FOLLOW_UP_STAGE_TRANSITIONS,
  JURISDICTIONS,
  NON_LEGAL_HEIRSHIP_NOTICE,
  OFFICIAL_HANDOFF_CHANNELS,
  PRIVACY_MINIMIZATION_NOTICE,
  RECORD_TIER_LABELS,
  RECORD_TYPE_LABELS,
  SCHEME_CONTROL_LABELS,
  STATUS_DESCRIPTIONS,
  WORKFLOW_STAGES,
  WORKFLOW_STAGE_LABELS,
  detectSensitiveData,
} from './catalog.js';
import {
  appendFollowUpEvent,
  assessLegalHeirshipBoundary,
  assessWorkflowSeparation,
  buildRedactedExportSummary,
  filterAndSearchRecords,
  getFollowUpStage,
  todayUtc,
} from './model.js';
import {
  buildStateJsonExport,
  clearWorkspaceState,
  createUserReminder,
  loadWorkspaceState,
  parseStateJsonImport,
  saveWorkspaceState,
  validateEvidenceUpload,
} from './storage.js';
import {
  fetchAuditLog,
  fetchModerationQueue,
  fetchTransitionRecords,
  moderateObservationAction,
  submitCommunityObservation,
} from './client.js';
import './workspace.css';

const TABS = [
  { id: 'finder', key: 'pensionFamilyTransition.tabs.finder', fallback: '1. Authority & Scheme Finder' },
  { id: 'workflows', key: 'pensionFamilyTransition.tabs.workflows', fallback: '2. Separated Transition Steps' },
  { id: 'readiness', key: 'pensionFamilyTransition.tabs.readiness', fallback: '3. Document Readiness & Reminders' },
  { id: 'corrections', key: 'pensionFamilyTransition.tabs.corrections', fallback: '4. Corrections & Update History' },
  { id: 'handoff', key: 'pensionFamilyTransition.tabs.handoff', fallback: '5. Official Channels & Export' },
];

const INITIAL_FILTERS = {
  query: '',
  jurisdiction: 'all',
  locality: '',
  authority: 'all',
  schemeControl: 'all',
  recordType: 'all',
  status: 'all',
  workflowStage: 'all',
  dateFrom: '',
  dateTo: '',
  freshnessFilter: 'all',
  sortBy: 'relevance',
};

const SORT_OPTIONS = [
  { value: 'relevance', label: 'Relevance & Match Score' },
  { value: 'last_verified_desc', label: 'Most Recently Verified First' },
  { value: 'authority_tier', label: 'Responsible Authority (A–Z)' },
  { value: 'jurisdiction_asc', label: 'Jurisdiction (A–Z)' },
  { value: 'id_asc', label: 'Record ID (A–Z)' },
];

function downloadTextFile(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function PensionFamilyTransitionWorkspace(props) {
  const auth = useOptionalAuth();
  const userId = auth?.user?.id || null;
  return <PensionFamilyTransitionInner key={userId || 'guest'} auth={auth} userId={userId} {...props} />;
}

function PensionFamilyTransitionInner({
  auth,
  userId,
  initialTab = 'finder',
  skipLiveFetch = false,
  initialRecords = null,
}) {
  const langCtx = useContext(LanguageContext);
  const t = useCallback(
    (key, fallback) => (langCtx?.t ? langCtx.t(key, fallback) : fallback),
    [langCtx]
  );

  const [activeTab, setActiveTab] = useState(initialTab);
  const tabRefs = useRef([]);

  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );
  const [loadState, setLoadState] = useState(
    skipLiveFetch ? 'ready' : isOffline ? 'offline' : 'loading'
  );
  const [loadError, setLoadError] = useState('');
  const [records, setRecords] = useState(() =>
    Array.isArray(initialRecords) ? initialRecords : BASELINE_RECORDS
  );
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Persisted device-local state (consent-gated)
  const [localState, setLocalState] = useState(() => loadWorkspaceState(userId));
  const [storageWarning, setStorageWarning] = useState('');
  const [selectedRecordId, setSelectedRecordId] = useState(
    () => localState.selectedRecordId || (Array.isArray(initialRecords) ? initialRecords[0]?.stableId : BASELINE_RECORDS[0].stableId) || ''
  );

  // Legal heirship boundary query check
  const [heirshipQuestion, setHeirshipQuestion] = useState('');

  // Tab 3: Follow-up event, reminder, upload & private note states
  const [nextEventLabel, setNextEventLabel] = useState('');
  const [nextEventDate, setNextEventDate] = useState(todayUtc);
  const [eventError, setEventError] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [reminderNote, setReminderNote] = useState('');
  const [reminderError, setReminderError] = useState('');
  const [uploadCategory, setUploadCategory] = useState('death_certificate');
  const [uploadFeedback, setUploadFeedback] = useState('');
  const [noteError, setNoteError] = useState('');

  // Tab 4: Community observation / correction & reviewer moderation states
  const [obsKind, setObsKind] = useState('community_observation');
  const [obsStage, setObsStage] = useState(WORKFLOW_STAGES.FAMILY_BENEFIT);
  const [obsDate, setObsDate] = useState(todayUtc);
  const [obsSourceUrl, setObsSourceUrl] = useState('');
  const [obsSummary, setObsSummary] = useState('');
  const [obsDuplicateId, setObsDuplicateId] = useState('');
  const [obsStatusMsg, setObsStatusMsg] = useState('');
  const [obsError, setObsError] = useState('');
  const [moderationQueue, setModerationQueue] = useState([]);
  const [auditEntries, setAuditEntries] = useState([]);
  const [reviewerMsg, setReviewerMsg] = useState('');

  // Tab 5: Export review & JSON import
  const [exportReviewed, setExportReviewed] = useState(false);
  const [jsonImportText, setJsonImportText] = useState('');
  const [jsonImportFeedback, setJsonImportFeedback] = useState('');

  const today = todayUtc();

  const loadLiveRecords = useCallback(async () => {
    if (skipLiveFetch) {
      setLoadState('ready');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOffline(true);
      setLoadState('offline');
      return;
    }
    setLoadState('loading');
    setLoadError('');
    const res = await fetchTransitionRecords();
    if (res.ok && Array.isArray(res.data?.records)) {
      setRecords(res.data.records);
      setLoadState('ready');
    } else if (res.offline) {
      setIsOffline(true);
      setLoadState('offline');
    } else {
      setLoadState('error');
      setLoadError(res.error || 'Could not refresh live guidance. Showing baseline verified records.');
    }
  }, [skipLiveFetch]);

  useEffect(() => {
    if (skipLiveFetch) return undefined;
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setIsOffline(true);
        setLoadState('offline');
        return;
      }
      const res = await fetchTransitionRecords();
      if (!active) return;
      if (res.ok && Array.isArray(res.data?.records)) {
        setRecords(res.data.records);
        setLoadState('ready');
      } else if (res.offline) {
        setIsOffline(true);
        setLoadState('offline');
      } else {
        setLoadState('error');
        setLoadError(res.error || 'Could not refresh live guidance. Showing baseline verified records.');
      }
    });
    return () => {
      active = false;
    };
  }, [skipLiveFetch]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => {
      setIsOffline(false);
      loadLiveRecords();
    };
    const onOffline = () => {
      setIsOffline(true);
      setLoadState('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [loadLiveRecords]);

  const updateLocalState = useCallback(
    (updater) => {
      setLocalState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
        if (next.consentGranted) {
          const result = saveWorkspaceState(next, userId);
          if (!result.saved) {
            setStorageWarning(result.reason || 'Could not save locally.');
            return prev;
          }
          setStorageWarning('');
        }
        return next;
      });
    },
    [userId]
  );

  const searchResults = useMemo(
    () => filterAndSearchRecords(records, filters, today),
    [records, filters, today]
  );

  const activeEntry = useMemo(() => {
    return (
      searchResults.find((item) => item.record.stableId === selectedRecordId) ||
      searchResults[0] ||
      (records[0] ? filterAndSearchRecords([records[0]], {}, today)[0] : null)
    );
  }, [searchResults, selectedRecordId, records, today]);

  const activeRecord = activeEntry?.record || null;

  const activeCheckedDocs = useMemo(
    () => (activeRecord ? localState.checkedDocumentsByRecord[activeRecord.stableId] || [] : []),
    [activeRecord, localState.checkedDocumentsByRecord]
  );

  const activeHistory = useMemo(
    () => (activeRecord ? localState.followUpHistoryByRecord[activeRecord.stableId] || [] : []),
    [activeRecord, localState.followUpHistoryByRecord]
  );

  const activeReminder = useMemo(
    () => (activeRecord ? localState.remindersByRecord[activeRecord.stableId] || null : null),
    [activeRecord, localState.remindersByRecord]
  );

  const activePrivateNote = useMemo(
    () => (activeRecord ? localState.privateNotesByRecord[activeRecord.stableId] || '' : ''),
    [activeRecord, localState.privateNotesByRecord]
  );

  const activeEvidenceItems = useMemo(
    () => (activeRecord ? localState.evidenceInventoryByRecord[activeRecord.stableId] || [] : []),
    [activeRecord, localState.evidenceInventoryByRecord]
  );

  const currentStage = getFollowUpStage(activeHistory);
  const availableNextEvents = FOLLOW_UP_STAGE_TRANSITIONS[currentStage] || [];
  const heirshipBoundary = useMemo(
    () => assessLegalHeirshipBoundary(heirshipQuestion),
    [heirshipQuestion]
  );
  const workflowSeparation = useMemo(
    () => (activeRecord ? assessWorkflowSeparation(activeRecord) : { separated: true, issues: [] }),
    [activeRecord]
  );

  const checklistTotal = activeRecord?.documentChecklist?.length || DOCUMENT_READINESS_CHECKLIST_ITEMS.length;
  const checklistCompleted = activeCheckedDocs.length;
  const checklistPercent = Math.round((checklistCompleted / Math.max(1, checklistTotal)) * 100);

  const exportSummaryText = useMemo(() => {
    if (!activeRecord) return '';
    return buildRedactedExportSummary({
      record: activeRecord,
      checkedDocs: activeCheckedDocs,
      followUpHistory: activeHistory,
      reminder: activeReminder,
      nowDate: today,
    });
  }, [activeRecord, activeCheckedDocs, activeHistory, activeReminder, today]);

  const handleTabKeyDown = (e, idx) => {
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TABS.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      setActiveTab(TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const resetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setLiveAnnouncement('All search filters reset.');
  };

  const toggleConsent = (granted) => {
    if (!granted) {
      clearWorkspaceState(userId);
      setLocalState({
        schemaVersion: 1,
        consentGranted: false,
        updatedAt: null,
        selectedRecordId: activeRecord?.stableId || '',
        checkedDocumentsByRecord: {},
        followUpHistoryByRecord: {},
        remindersByRecord: {},
        privateNotesByRecord: {},
        evidenceInventoryByRecord: {},
      });
      setExportReviewed(false);
      setLiveAnnouncement('Device-local storage consent withdrawn and local drafts purged.');
      return;
    }
    const nextState = {
      ...localState,
      consentGranted: true,
      selectedRecordId: activeRecord?.stableId || '',
    };
    const res = saveWorkspaceState(nextState, userId);
    if (res.saved) {
      setLocalState(nextState);
      setStorageWarning('');
      setLiveAnnouncement('Consent enabled. Non-sensitive checklists stay strictly in your browser.');
    } else {
      setStorageWarning(res.reason || 'Could not enable storage.');
    }
  };

  const handleToggleChecklistDoc = (docLabel) => {
    if (!activeRecord) return;
    setExportReviewed(false);
    const id = activeRecord.stableId;
    const exists = activeCheckedDocs.includes(docLabel);
    const nextDocs = exists
      ? activeCheckedDocs.filter((item) => item !== docLabel)
      : [...activeCheckedDocs, docLabel];
    updateLocalState((prev) => ({
      ...prev,
      checkedDocumentsByRecord: { ...prev.checkedDocumentsByRecord, [id]: nextDocs },
    }));
  };

  const handleRecordFollowUpEvent = (e) => {
    e.preventDefault();
    if (!activeRecord) return;
    setEventError('');
    setExportReviewed(false);
    try {
      const nextHistory = appendFollowUpEvent(activeHistory, nextEventLabel, nextEventDate, today);
      updateLocalState((prev) => ({
        ...prev,
        followUpHistoryByRecord: {
          ...prev.followUpHistoryByRecord,
          [activeRecord.stableId]: nextHistory,
        },
      }));
      setNextEventLabel('');
      setLiveAnnouncement(`Recorded transition milestone: ${nextEventLabel}.`);
    } catch (err) {
      setEventError(err.message);
    }
  };

  const handleUndoEvent = () => {
    if (!activeRecord || !activeHistory.length) return;
    setExportReviewed(false);
    updateLocalState((prev) => ({
      ...prev,
      followUpHistoryByRecord: {
        ...prev.followUpHistoryByRecord,
        [activeRecord.stableId]: activeHistory.slice(0, -1),
      },
    }));
    setLiveAnnouncement('Removed last personal follow-up event.');
  };

  const handleSaveReminder = (e) => {
    e.preventDefault();
    if (!activeRecord) return;
    setReminderError('');
    setExportReviewed(false);
    try {
      const reminder = createUserReminder({ date: reminderDate, note: reminderNote }, today);
      updateLocalState((prev) => ({
        ...prev,
        remindersByRecord: { ...prev.remindersByRecord, [activeRecord.stableId]: reminder },
      }));
      setLiveAnnouncement(`Personal reminder saved for ${reminder.date}.`);
    } catch (err) {
      setReminderError(err.message);
    }
  };

  const handleEvidenceFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeRecord) return;
    setUploadFeedback('');
    try {
      let bytes = null;
      if (typeof file.arrayBuffer === 'function') {
        bytes = new Uint8Array(await file.arrayBuffer());
      }
      const verdict = validateEvidenceUpload({
        name: file.name,
        type: file.type,
        size: file.size,
        bytes,
        category: uploadCategory,
      });
      if (!verdict.valid) {
        setUploadFeedback(verdict.error);
        e.target.value = '';
        return;
      }
      const id = activeRecord.stableId;
      const nextList = [...activeEvidenceItems, verdict.metadataItem].slice(0, EVIDENCE_POLICY.maxItems);
      updateLocalState((prev) => ({
        ...prev,
        evidenceInventoryByRecord: { ...prev.evidenceInventoryByRecord, [id]: nextList },
      }));
      setUploadFeedback(
        verdict.metadataStripped
          ? 'File validated locally, EXIF/metadata stripped, and private checklist item logged (bytes never uploaded).'
          : 'File validated locally and private checklist item logged (bytes never uploaded).'
      );
      e.target.value = '';
    } catch {
      setUploadFeedback('Could not inspect selected file locally.');
    }
  };

  const handleRemoveEvidenceItem = (evId) => {
    if (!activeRecord) return;
    const id = activeRecord.stableId;
    updateLocalState((prev) => ({
      ...prev,
      evidenceInventoryByRecord: {
        ...prev.evidenceInventoryByRecord,
        [id]: activeEvidenceItems.filter((item) => item.id !== evId),
      },
    }));
  };

  const handlePrivateNoteChange = (val) => {
    if (!activeRecord) return;
    const pii = detectSensitiveData(val);
    if (pii.length > 0) {
      setNoteError(`Blocked for privacy (${pii.join(', ')}). Never enter Aadhaar, PAN, PPO, bank numbers, phone, email, or OTPs.`);
      return;
    }
    setNoteError('');
    updateLocalState((prev) => ({
      ...prev,
      privateNotesByRecord: { ...prev.privateNotesByRecord, [activeRecord.stableId]: val.slice(0, 240) },
    }));
  };

  const handleSubmitObservation = async (e) => {
    e.preventDefault();
    setObsError('');
    setObsStatusMsg('');
    const pii = detectSensitiveData([obsSummary, obsSourceUrl, obsDuplicateId].join(' '));
    if (pii.length > 0) {
      setObsError(`Submission blocked (${pii.join(', ')}). Remove personal identifiers before submitting.`);
      return;
    }
    const payload = {
      targetRecordId: activeRecord?.stableId || '',
      submissionKind: obsKind,
      workflowStage: obsStage,
      jurisdiction: activeRecord?.jurisdiction || 'IN',
      observedDate: obsDate,
      suggestedSourceUrl: obsSourceUrl.trim() || undefined,
      duplicateOfId: obsDuplicateId.trim() || undefined,
      summary: obsSummary.trim(),
    };
    const res = await submitCommunityObservation(payload);
    if (!res.ok) {
      setObsError(res.error || 'Could not record observation.');
      return;
    }
    if (res.data?.observation && activeRecord) {
      setRecords((prev) =>
        prev.map((rec) =>
          rec.stableId === activeRecord.stableId
            ? {
                ...rec,
                communityObservations: [...(rec.communityObservations || []), res.data.observation],
              }
            : rec
        )
      );
    }
    setObsSummary('');
    setObsSourceUrl('');
    setObsDuplicateId('');
    setObsStatusMsg(
      `Recorded unverified feedback (${res.data?.receiptCode || 'local'}). ${res.data?.disclaimer || 'Nothing was submitted to any pension authority.'}`
    );
  };

  const handleLoadModeration = async () => {
    setReviewerMsg('');
    try {
      const token = auth?.getToken ? await auth.getToken() : '';
      const [qRes, aRes] = await Promise.all([fetchModerationQueue(token), fetchAuditLog(token)]);
      if (!qRes.ok) {
        setReviewerMsg(qRes.error || 'Reviewer sign-in required for moderation queue.');
        return;
      }
      setModerationQueue(qRes.data?.pendingObservations || []);
      setAuditEntries(aRes.data?.auditLog || []);
      setReviewerMsg(`Loaded ${(qRes.data?.pendingObservations || []).length} queued items.`);
    } catch {
      setReviewerMsg('Could not load reviewer queue.');
    }
  };

  const handleModerate = async (observationId, decision) => {
    setReviewerMsg('');
    try {
      const token = auth?.getToken ? await auth.getToken() : '';
      const res = await moderateObservationAction({ observationId, decision }, token);
      if (!res.ok) {
        setReviewerMsg(res.error || 'Moderation failed.');
        return;
      }
      setReviewerMsg(`Moderation applied (${decision}).`);
      handleLoadModeration();
    } catch {
      setReviewerMsg('Moderation request failed.');
    }
  };

  const handleImportJsonBackup = (e) => {
    e.preventDefault();
    const parsed = parseStateJsonImport(jsonImportText);
    if (!parsed.valid) {
      setJsonImportFeedback(parsed.error);
      return;
    }
    updateLocalState((prev) => ({
      ...prev,
      ...parsed.patch,
    }));
    setJsonImportFeedback('Redacted JSON backup restored locally.');
    setJsonImportText('');
  };

  const currentStatusMeta = activeRecord
    ? STATUS_DESCRIPTIONS[activeRecord.status] || {
        label: activeRecord.status,
        plainMeaning: 'Verify status directly with the issuing authority.',
        nextAction: 'Check the official source link below.',
      }
    : null;

  return (
    <section className="pft-workspace" aria-labelledby="pft-main-heading">
      <div className="pft-container">
        <nav className="pft-breadcrumb" aria-label="Breadcrumb">
          <Link to="/services">← All Services</Link>
          <span> · </span>
          <Link to="/learn/family-transition">Welfare Death-Claim Guide</Link>
          <span> · </span>
          <Link to="/pension-life-certificate">Life Certificate Guide</Link>
        </nav>

        <header className="pft-hero">
          <p className="pft-eyebrow">
            {t('pensionFamilyTransition.eyebrow', 'Pension Transition & Family Readiness Workspace (#5233)')}
          </p>
          <h1 id="pft-main-heading">
            {t(
              'pensionFamilyTransition.title',
              'Public Government Pension Family Benefit Transition & Document Readiness Planner'
            )}
          </h1>
          <p className="pft-subtitle">
            {t(
              'pensionFamilyTransition.subtitle',
              'Step-by-step private planner for families after a pensioner’s death: separate death notification, family pension claims, bank account closure, and arrears follow-up without collecting sensitive IDs.'
            )}
          </p>

          <div className="pft-notice-grid">
            <div className="pft-notice-banner pft-notice-warn" role="note">
              <Scale size={18} aria-hidden="true" />
              <div>
                <strong>Legal Heirship & Eligibility Boundary:</strong> {NON_LEGAL_HEIRSHIP_NOTICE}
              </div>
            </div>
            <div className="pft-notice-banner pft-notice-privacy" role="note">
              <ShieldCheck size={18} aria-hidden="true" />
              <div>
                <strong>Zero Sensitive Data Collection:</strong> {PRIVACY_MINIMIZATION_NOTICE}
              </div>
            </div>
          </div>

          <div className="pft-consent-bar">
            <label className="pft-consent-toggle">
              <input
                type="checkbox"
                checked={Boolean(localState.consentGranted)}
                onChange={(e) => toggleConsent(e.target.checked)}
              />
              <span>Save checklists, reminders, and follow-up chronology locally in this browser (consent-gated)</span>
            </label>
            <div className="pft-consent-actions">
              <button
                type="button"
                className="pft-btn-secondary"
                onClick={() => toggleConsent(false)}
              >
                <Trash2 size={15} aria-hidden="true" /> Purge local drafts
              </button>
            </div>
          </div>
          {storageWarning && (
            <p className="pft-alert" role="alert">
              {storageWarning}
            </p>
          )}
        </header>

        {isOffline && (
          <div className="pft-status-banner pft-offline-banner" role="status">
            <WifiOff size={18} aria-hidden="true" />
            <span>
              Offline mode active: live updates paused; baseline verified records and device-local checklists remain available.
            </span>
          </div>
        )}

        {loadState === 'loading' && (
          <p className="pft-status-banner" role="status">
            Loading official pension transition guidance…
          </p>
        )}

        {loadState === 'error' && (
          <div className="pft-alert-banner" role="alert">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>{loadError}</span>
            <button type="button" className="pft-btn-secondary" onClick={loadLiveRecords}>
              <RefreshCw size={14} aria-hidden="true" /> Retry
            </button>
          </div>
        )}

        <div className="pft-sr-live" role="status" aria-live="polite">
          {liveAnnouncement}
        </div>

        <div className="pft-tablist" role="tablist" aria-label="Pension transition planner stages">
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`pft-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`pft-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={`pft-tab ${activeTab === tab.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {t(tab.key, tab.fallback)}
            </button>
          ))}
        </div>

        {/* TAB 1: AUTHORITY & SCHEME FINDER */}
        {activeTab === 'finder' && (
          <div
            role="tabpanel"
            id="pft-panel-finder"
            aria-labelledby="pft-tab-finder"
            className="pft-panel"
          >
            <h2>Search & Filter by Pension Authority, Scheme Control & Jurisdiction</h2>
            <p className="pft-muted">
              Search using plain language or official terms (e.g., <code>PPO</code>, <code>Form 14</code>,{' '}
              <code>SPARSH</code>, <code>Form 10D</code>, <code>NPS</code>, <code>joint account</code>,{' '}
              <code>arrears</code>, <code>treasury</code>).
            </p>

            <div className="pft-filter-grid">
              <label>
                Search (plain language or official term)
                <input
                  type="search"
                  value={filters.query}
                  maxLength={100}
                  autoComplete="off"
                  placeholder="e.g. Form 14, SPARSH, joint account, arrears"
                  onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                />
              </label>

              <label>
                Jurisdiction
                <select
                  value={filters.jurisdiction}
                  onChange={(e) => setFilters((f) => ({ ...f, jurisdiction: e.target.value }))}
                >
                  <option value="all">All Jurisdictions</option>
                  {Object.entries(JURISDICTIONS).map(([code, label]) => (
                    <option key={code} value={code}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Scheme Control Tier
                <select
                  value={filters.schemeControl}
                  onChange={(e) => setFilters((f) => ({ ...f, schemeControl: e.target.value }))}
                >
                  <option value="all">All Scheme Controls</option>
                  {Object.entries(SCHEME_CONTROL_LABELS).map(([code, label]) => (
                    <option key={code} value={code}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Responsible Authority
                <select
                  value={filters.authority}
                  onChange={(e) => setFilters((f) => ({ ...f, authority: e.target.value }))}
                >
                  <option value="all">All Authorities</option>
                  {Object.entries(AUTHORITIES).map(([code, label]) => (
                    <option key={code} value={code}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Record Type
                <select
                  value={filters.recordType}
                  onChange={(e) => setFilters((f) => ({ ...f, recordType: e.target.value }))}
                >
                  <option value="all">All Record Types</option>
                  {Object.entries(RECORD_TYPE_LABELS).map(([code, label]) => (
                    <option key={code} value={code}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Source Status
                <select
                  value={filters.status}
                  onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
                >
                  <option value="all">All Statuses</option>
                  {Object.entries(STATUS_DESCRIPTIONS).map(([code, info]) => (
                    <option key={code} value={code}>
                      {info.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Transition Track
                <select
                  value={filters.workflowStage}
                  onChange={(e) => setFilters((f) => ({ ...f, workflowStage: e.target.value }))}
                >
                  <option value="all">All Tracks</option>
                  {Object.entries(WORKFLOW_STAGE_LABELS).map(([code, label]) => (
                    <option key={code} value={code}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Locality / Department Filter
                <input
                  type="text"
                  value={filters.locality}
                  maxLength={80}
                  placeholder="e.g. Defence, Treasury, Bank"
                  onChange={(e) => setFilters((f) => ({ ...f, locality: e.target.value }))}
                />
              </label>

              <label>
                Verified From Date
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
                />
              </label>

              <label>
                Verified To Date
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
                />
              </label>

              <label>
                Sort Results
                <select
                  value={filters.sortBy}
                  onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value }))}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pft-filter-actions">
              <button type="button" className="pft-btn-secondary" onClick={resetFilters}>
                <RotateCcw size={15} aria-hidden="true" /> Reset filters
              </button>
              <span className="pft-count-pill" role="status">
                Showing {searchResults.length} of {records.length} transition pathways
              </span>
            </div>

            {searchResults.length === 0 ? (
              <div className="pft-empty-box" role="status">
                <p>No pension transition pathways match the current filters.</p>
                <button type="button" className="pft-btn-primary" onClick={resetFilters}>
                  Clear search & filters
                </button>
              </div>
            ) : (
              <div className="pft-card-grid">
                {searchResults.map(({ record, matchReasons, freshness, conflicts, missingFields }) => {
                  const selected = activeRecord?.stableId === record.stableId;
                  const statusMeta = STATUS_DESCRIPTIONS[record.status] || { label: record.status };
                  return (
                    <article
                      key={record.stableId}
                      className={`pft-record-card ${selected ? 'is-selected' : ''}`}
                    >
                      <div className="pft-record-header">
                        <span className="pft-badge">{JURISDICTIONS[record.jurisdiction] || record.jurisdiction}</span>
                        <span className={`pft-badge ${freshness.isStale ? 'is-warn' : 'is-ok'}`}>
                          {freshness.label}
                        </span>
                        <span className="pft-badge">{statusMeta.label}</span>
                      </div>
                      <h3>{record.title}</h3>
                      <p className="pft-meta-line">
                        <strong>Authority:</strong> {AUTHORITIES[record.authority] || record.authority}
                      </p>
                      <p className="pft-meta-line">
                        <strong>Scheme Control:</strong>{' '}
                        {SCHEME_CONTROL_LABELS[record.schemeControl] || record.schemeControl}
                      </p>
                      <p className="pft-meta-line">
                        <strong>Official Dates:</strong> Published {record.publicationDate || 'N/A'} · Verified{' '}
                        {record.lastVerifiedDate || 'Unverified'} · v{record.version}
                      </p>

                      {missingFields.length > 0 && (
                        <p className="pft-partial-flag" role="status">
                          <FileWarning size={14} aria-hidden="true" /> Incomplete provenance fields:{' '}
                          {missingFields.join(', ')}
                        </p>
                      )}

                      {conflicts.length > 0 && (
                        <ul className="pft-conflict-list" aria-label="Source caveats">
                          {conflicts.map((c, idx) => (
                            <li key={idx}>
                              <AlertTriangle size={13} aria-hidden="true" /> {c.message}
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="pft-match-reasons">
                        <strong>Why matched:</strong> {matchReasons.join(' · ')}
                      </div>

                      <div className="pft-card-actions">
                        <button
                          type="button"
                          className={selected ? 'pft-btn-primary' : 'pft-btn-secondary'}
                          aria-pressed={selected}
                          onClick={() => {
                            setSelectedRecordId(record.stableId);
                            setActiveTab('workflows');
                            setLiveAnnouncement(`Selected ${record.title}.`);
                          }}
                        >
                          {selected ? 'Active Pathway · View Steps' : 'Plan With This Pathway'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SEPARATED TRANSITION WORKFLOWS */}
        {activeTab === 'workflows' && activeRecord && (
          <div
            role="tabpanel"
            id="pft-panel-workflows"
            aria-labelledby="pft-tab-workflows"
            className="pft-panel"
          >
            <div className="pft-active-header">
              <div>
                <p className="pft-eyebrow">
                  {activeRecord.stableId} · v{activeRecord.version} ·{' '}
                  {RECORD_TIER_LABELS[activeRecord.recordTier]}
                </p>
                <h2>{activeRecord.title}</h2>
                <p className="pft-meta-line">
                  <strong>Responsible Authority:</strong>{' '}
                  {AUTHORITIES[activeRecord.authority] || activeRecord.authority} ·{' '}
                  <strong>Jurisdiction:</strong>{' '}
                  {JURISDICTIONS[activeRecord.jurisdiction] || activeRecord.jurisdiction}
                </p>
              </div>
              <div className="pft-state-box">
                <strong>Current Source State: {currentStatusMeta?.label}</strong>
                <p>{currentStatusMeta?.plainMeaning}</p>
                <p>
                  <strong>Next Action:</strong> {currentStatusMeta?.nextAction}
                </p>
              </div>
            </div>

            <div className="pft-claim-split">
              <div className="pft-claim-official">
                <h3>Official Source Claim ({activeRecord.sourceTitle})</h3>
                <p>{activeRecord.officialClaim}</p>
                <p className="pft-meta-line">
                  Published: {activeRecord.publicationDate || 'Unavailable'} · Effective:{' '}
                  {activeRecord.effectiveDate || 'Unavailable'} · Last Verified:{' '}
                  {activeRecord.lastVerifiedDate || 'Unverified'}
                </p>
                {safeHttpUrl(activeRecord.sourceUrl) && (
                  <a href={safeHttpUrl(activeRecord.sourceUrl)} target="_blank" rel="noopener noreferrer">
                    Open Official Authority Portal (leaves Civic Help Setu) <ExternalLink size={14} />
                  </a>
                )}
              </div>
              <div className="pft-claim-guidance">
                <h3>Explanatory Guidance (Non-Statutory)</h3>
                <p>{activeRecord.explanatoryGuidance}</p>
                <p className="pft-meta-line">{activeRecord.provenanceNote}</p>
              </div>
            </div>

            {!workflowSeparation.separated && (
              <div className="pft-alert-banner" role="alert">
                <ShieldAlert size={18} aria-hidden="true" />
                <span>Workflow separation check flagged issues: {workflowSeparation.issues.join(' ')}</span>
              </div>
            )}

            <h3 className="pft-section-title">
              Separated Family Transition Workflows (Never Combine Family Benefit Sanction with Bank Account Closure)
            </h3>
            <div className="pft-tracks-grid">
              <section className="pft-track-card pft-track-notify" aria-label="Death notification and pension stoppage">
                <h4>1. Death Notification & Pension Stoppage</h4>
                <p className="pft-track-tag">Stops regular pension credit · Do NOT file Jeevan Pramaan DLC</p>
                <ol>
                  {(activeRecord.notificationSteps || []).map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </section>

              <section className="pft-track-card pft-track-benefit" aria-label="Family pension and benefit claim">
                <h4>2. Family Pension / Survivor Benefit Claim</h4>
                <p className="pft-track-tag">Handled by Pension Sanctioning Authority / PDA</p>
                <ol>
                  {(activeRecord.familyBenefitSteps || []).map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </section>

              <section className="pft-track-card pft-track-closure" aria-label="Bank account closure or conversion">
                <h4>3. Bank Account Closure / Joint Conversion</h4>
                <p className="pft-track-tag">Separate RBI / Bank branch action — NOT pension sanction</p>
                <ol>
                  {(activeRecord.accountClosureSteps || []).map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </section>

              <section className="pft-track-card pft-track-followup" aria-label="Arrears and payment follow-up">
                <h4>4. Lifetime Arrears & Payment Follow-Up</h4>
                <p className="pft-track-tag">Reconcile LTA, terminal dues & first family pension</p>
                <ol>
                  {(activeRecord.paymentFollowUpSteps || []).map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </section>
            </div>

            <section className="pft-heirship-box" aria-label="Legal heirship non-determination check">
              <h3>
                <Landmark size={18} aria-hidden="true" /> Legal Heirship & Eligibility Non-Determination Guard
              </h3>
              <label>
                Check where to ask a legal heirship or entitlement question (no personal details)
                <input
                  type="text"
                  value={heirshipQuestion}
                  maxLength={140}
                  placeholder="e.g. Who is the legal heir or eligible for family pension share?"
                  onChange={(e) => setHeirshipQuestion(e.target.value)}
                />
              </label>
              <p className="pft-meta-line">{heirshipBoundary.notice}</p>
              <ul>
                {heirshipBoundary.recommendedAuthorities.map((item) => (
                  <li key={item.label}>
                    <strong>{item.label}:</strong> {item.role}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}

        {/* TAB 3: DOCUMENT READINESS, EVIDENCE & REMINDERS */}
        {activeTab === 'readiness' && activeRecord && (
          <div
            role="tabpanel"
            id="pft-panel-readiness"
            aria-labelledby="pft-tab-readiness"
            className="pft-panel"
          >
            <h2>Document Readiness, Private Evidence Check & Follow-Up Chronology</h2>

            <div className="pft-progress-header">
              <strong role="status">
                {checklistCompleted} of {checklistTotal} document readiness items located ({checklistPercent}%)
              </strong>
              <div
                className="pft-progress-track"
                role="progressbar"
                aria-valuenow={checklistPercent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span style={{ width: `${checklistPercent}%` }} />
              </div>
            </div>

            <div className="pft-two-col">
              <fieldset className="pft-fieldset">
                <legend>Pathway-Specific Document Categories ({activeRecord.stableId})</legend>
                {(activeRecord.documentChecklist || []).map((doc) => (
                  <label key={doc} className="pft-check-item">
                    <input
                      type="checkbox"
                      checked={activeCheckedDocs.includes(doc)}
                      onChange={() => handleToggleChecklistDoc(doc)}
                    />
                    <span>{doc}</span>
                  </label>
                ))}
              </fieldset>

              <fieldset className="pft-fieldset">
                <legend>Separated Stage Readiness (Core Safeguards)</legend>
                {DOCUMENT_READINESS_CHECKLIST_ITEMS.map((item) => (
                  <label key={item.id} className="pft-check-item">
                    <input
                      type="checkbox"
                      checked={activeCheckedDocs.includes(item.label)}
                      onChange={() => handleToggleChecklistDoc(item.label)}
                    />
                    <span>
                      <strong>[{WORKFLOW_STAGE_LABELS[item.track]}]</strong> {item.label}
                      <small>{item.requiredNote}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
            </div>

            <section className="pft-subcard" aria-label="Optional local file verification">
              <h3>
                <Upload size={17} aria-hidden="true" /> Optional Local Document File Check (Private on Device)
              </h3>
              <p className="pft-muted">{EVIDENCE_POLICY.requirementSummary}</p>
              <div className="pft-inline-form">
                <label>
                  Document Category
                  <select value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value)}>
                    <option value="death_certificate">Death Certificate (Local Check)</option>
                    <option value="ppo_copy">PPO / Pension Order (Local Check)</option>
                    <option value="bank_passbook">Bank Account Mode Proof (Local Check)</option>
                    <option value="stoppage_receipt">Death Intimation Receipt (Local Check)</option>
                  </select>
                </label>
                <label>
                  Select File (JPG, PNG, WEBP, PDF ≤ 5 MB)
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                    onChange={handleEvidenceFileChange}
                  />
                </label>
              </div>
              {uploadFeedback && (
                <p className="pft-status-banner" role="status">
                  {uploadFeedback}
                </p>
              )}
              {activeEvidenceItems.length > 0 && (
                <ul className="pft-evidence-list">
                  {activeEvidenceItems.map((ev) => (
                    <li key={ev.id}>
                      <span>
                        {ev.displayLabel} · Checked {ev.checkedDate} ·{' '}
                        {ev.metadataStripped ? 'EXIF/metadata stripped' : 'Local metadata only'} · Not uploaded
                      </span>
                      <button
                        type="button"
                        className="pft-btn-secondary"
                        onClick={() => handleRemoveEvidenceItem(ev.id)}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="pft-two-col">
              <section className="pft-subcard" aria-label="Payment and notice follow-up chronology">
                <h3>Payment & Notice Follow-Up Chronology (User-Reported)</h3>
                <p role="status">
                  Current family stage: <strong>{currentStage}</strong>
                </p>
                {activeHistory.length > 0 ? (
                  <ol className="pft-timeline">
                    {activeHistory.map((item, idx) => (
                      <li key={idx}>
                        <strong>{item.date}</strong> · {item.label}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="pft-muted">No offline events recorded yet.</p>
                )}

                <form onSubmit={handleRecordFollowUpEvent} className="pft-stack-form">
                  <label>
                    Next Transition Event
                    <select value={nextEventLabel} onChange={(e) => setNextEventLabel(e.target.value)}>
                      <option value="">Choose an event</option>
                      {availableNextEvents.map((step) => (
                        <option key={step} value={step}>
                          {step}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Event Date (Not Future)
                    <input
                      type="date"
                      max={today}
                      value={nextEventDate}
                      onChange={(e) => setNextEventDate(e.target.value)}
                    />
                  </label>
                  <div className="pft-btn-row">
                    <button type="submit" className="pft-btn-primary">
                      Record Event
                    </button>
                    <button
                      type="button"
                      className="pft-btn-secondary"
                      disabled={!activeHistory.length}
                      onClick={handleUndoEvent}
                    >
                      Undo Last Event
                    </button>
                  </div>
                </form>
                {eventError && (
                  <p className="pft-alert" role="alert">
                    {eventError}
                  </p>
                )}
              </section>

              <section className="pft-subcard" aria-label="Personal reminder and private note">
                <h3>User-Entered Personal Reminder (Distinct from Official Dates)</h3>
                <p className="pft-muted">
                  Personal reminders do not create official deadlines or send server notifications.
                </p>
                <form onSubmit={handleSaveReminder} className="pft-stack-form">
                  <label>
                    Personal Follow-Up Reminder Date
                    <input
                      type="date"
                      value={reminderDate}
                      onChange={(e) => setReminderDate(e.target.value)}
                    />
                  </label>
                  <label>
                    Reminder Label (No IDs, PPOs, or phone numbers)
                    <input
                      type="text"
                      maxLength={140}
                      value={reminderNote}
                      placeholder="e.g. Check CPPC branch acknowledgement"
                      onChange={(e) => setReminderNote(e.target.value)}
                    />
                  </label>
                  <button type="submit" className="pft-btn-secondary">
                    Save Personal Reminder
                  </button>
                </form>
                {reminderError && (
                  <p className="pft-alert" role="alert">
                    {reminderError}
                  </p>
                )}
                {activeReminder && (
                  <p className="pft-status-banner" role="status">
                    {activeReminder.sourceLabel}: <strong>{activeReminder.date}</strong>
                    {activeReminder.note ? ` — ${activeReminder.note}` : ''}
                    {activeReminder.isDueOrPast ? ' (Reminder date reached — check directly with office)' : ''}
                  </p>
                )}

                <label className="pft-note-label">
                  Private Scratch Note (Words only · Excluded from official export)
                  <textarea
                    rows={3}
                    maxLength={240}
                    autoComplete="off"
                    aria-invalid={Boolean(noteError)}
                    aria-describedby={noteError ? 'pft-note-error' : undefined}
                    value={activePrivateNote}
                    onChange={(e) => handlePrivateNoteChange(e.target.value)}
                  />
                </label>
                {noteError && (
                  <p id="pft-note-error" className="pft-alert" role="alert">
                    {noteError}
                  </p>
                )}
              </section>
            </div>
          </div>
        )}

        {/* TAB 4: CORRECTIONS, OBSERVATIONS & MODERATION */}
        {activeTab === 'corrections' && activeRecord && (
          <div
            role="tabpanel"
            id="pft-panel-corrections"
            aria-labelledby="pft-tab-corrections"
            className="pft-panel"
          >
            <h2>Corrections, Separated Community Reports & Chronological Update History</h2>

            <div className="pft-two-col">
              <section className="pft-subcard" aria-label="Chronological update history">
                <h3>
                  <History size={17} aria-hidden="true" /> Versioned Update & Superseding History
                </h3>
                <p className="pft-meta-line">
                  Superseding notices preserve prior records without deleting history.
                  {activeRecord.relationships?.supersedesId &&
                    ` Supersedes: ${activeRecord.relationships.supersedesId}.`}
                  {activeRecord.relationships?.supersededById &&
                    ` Superseded by: ${activeRecord.relationships.supersededById}.`}
                </p>
                <ol className="pft-timeline">
                  {(activeRecord.history || []).map((entry, idx) => (
                    <li key={idx}>
                      <strong>v{entry.version}</strong> · {entry.date} · [{entry.action}] {entry.summary}
                    </li>
                  ))}
                </ol>

                <h4>Unverified Community Observations (Separated from Official Guidance)</h4>
                {(activeRecord.communityObservations || []).length === 0 ? (
                  <p className="pft-muted">No unverified community observations recorded for this pathway.</p>
                ) : (
                  <ul className="pft-evidence-list">
                    {activeRecord.communityObservations.map((obs) => (
                      <li key={obs.id}>
                        <span>
                          <strong>[{obs.moderationStatus}]</strong> {obs.observedDate} · {obs.summary}
                          {obs.duplicateOfId ? ` (Duplicate of ${obs.duplicateOfId})` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="pft-subcard" aria-label="Report correction or observation">
                <h3>
                  <Flag size={17} aria-hidden="true" /> Submit Source Correction or Observation (Zero PII)
                </h3>
                <p className="pft-muted">
                  Reports are tagged as unverified until reviewed. Never imply an official pension claim was submitted here.
                </p>
                <form onSubmit={handleSubmitObservation} className="pft-stack-form">
                  <label>
                    Submission Kind
                    <select value={obsKind} onChange={(e) => setObsKind(e.target.value)}>
                      <option value="community_observation">Unverified Counter Observation</option>
                      <option value="source_correction">Broken Link / Outdated Circular Correction</option>
                      <option value="duplicate_link_proposal">Duplicate Record Link Proposal</option>
                    </select>
                  </label>
                  <label>
                    Affected Workflow Track
                    <select value={obsStage} onChange={(e) => setObsStage(e.target.value)}>
                      {Object.entries(WORKFLOW_STAGE_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Observed Date
                    <input
                      type="date"
                      max={today}
                      value={obsDate}
                      onChange={(e) => setObsDate(e.target.value)}
                    />
                  </label>
                  <label>
                    Official Circular URL (Optional HTTPS .gov.in / .nic.in)
                    <input
                      type="url"
                      value={obsSourceUrl}
                      placeholder="https://cpao.nic.in/"
                      onChange={(e) => setObsSourceUrl(e.target.value)}
                    />
                  </label>
                  {obsKind === 'duplicate_link_proposal' && (
                    <label>
                      Existing Observation / Record ID to Link
                      <input
                        type="text"
                        maxLength={64}
                        value={obsDuplicateId}
                        onChange={(e) => setObsDuplicateId(e.target.value)}
                      />
                    </label>
                  )}
                  <label>
                    Non-Personal Observation Summary (No IDs, names, PPOs, phone, or bank details)
                    <textarea
                      rows={3}
                      maxLength={300}
                      value={obsSummary}
                      onChange={(e) => setObsSummary(e.target.value)}
                    />
                  </label>
                  <button type="submit" className="pft-btn-primary">
                    Submit for Editorial Review
                  </button>
                </form>
                {obsError && (
                  <p className="pft-alert" role="alert">
                    {obsError}
                  </p>
                )}
                {obsStatusMsg && (
                  <p className="pft-status-banner" role="status">
                    {obsStatusMsg}
                  </p>
                )}
              </section>
            </div>

            <section className="pft-subcard" aria-label="Reviewer moderation queue">
              <h3>Editorial Reviewer Queue & Audit History (Server-Enforced RBAC)</h3>
              <p className="pft-muted">
                Requires signed-in reviewer/admin Clerk session matching jurisdiction.
              </p>
              <button type="button" className="pft-btn-secondary" onClick={handleLoadModeration}>
                Load Reviewer Queue & Audit Log
              </button>
              {reviewerMsg && (
                <p className="pft-status-banner" role="status">
                  {reviewerMsg}
                </p>
              )}
              {moderationQueue.length > 0 && (
                <ul className="pft-evidence-list">
                  {moderationQueue.map((item) => (
                    <li key={item.id}>
                      <span>
                        <strong>{item.id}</strong> ({item.jurisdiction}) — {item.summary}
                      </span>
                      <div className="pft-btn-row">
                        <button
                          type="button"
                          className="pft-btn-secondary"
                          onClick={() => handleModerate(item.id, 'approve_as_note')}
                        >
                          Verify Note
                        </button>
                        <button
                          type="button"
                          className="pft-btn-secondary"
                          onClick={() => handleModerate(item.id, 'flag_conflict')}
                        >
                          Flag Conflict
                        </button>
                        <button
                          type="button"
                          className="pft-btn-secondary"
                          onClick={() => handleModerate(item.id, 'reject')}
                        >
                          Reject
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {auditEntries.length > 0 && (
                <ol className="pft-timeline">
                  {auditEntries.map((entry, idx) => (
                    <li key={idx}>
                      {entry.timestamp} · {entry.action} · {entry.targetId}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        )}

        {/* TAB 5: OFFICIAL CHANNELS & REDACTED EXPORTS */}
        {activeTab === 'handoff' && activeRecord && (
          <div
            role="tabpanel"
            id="pft-panel-handoff"
            aria-labelledby="pft-tab-handoff"
            className="pft-panel"
          >
            <h2>Official Authority Channels & Redacted Family Readiness Export</h2>

            <div className="pft-handoff-grid">
              {OFFICIAL_HANDOFF_CHANNELS.map((ch) => (
                <article key={ch.id} className="pft-subcard">
                  <h3>{ch.name}</h3>
                  <p>{ch.purpose}</p>
                  <p className="pft-muted">{ch.cannotDoNote}</p>
                  <div className="pft-btn-row">
                    {safeHttpUrl(ch.url) && (
                      <a href={safeHttpUrl(ch.url)} target="_blank" rel="noopener noreferrer">
                        Official Portal (external) <ExternalLink size={14} />
                      </a>
                    )}
                    {safeHttpUrl(ch.grievanceUrl) && (
                      <a href={safeHttpUrl(ch.grievanceUrl)} target="_blank" rel="noopener noreferrer">
                        {ch.grievanceLabel} (external) <ExternalLink size={14} />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>

            <section className="pft-subcard" aria-label="Redacted export summary">
              <h3>
                <ClipboardCheck size={17} aria-hidden="true" /> Reviewed & Redacted Readiness Summary
              </h3>
              <p className="pft-muted">
                All emails, phone numbers, Aadhaar/VID, PAN, IFSC, PPO/UAN/PRAN, and bank numbers are automatically
                redacted. Private scratch notes are excluded.
              </p>
              <label>
                Export Preview (Redacted)
                <textarea readOnly rows={14} value={exportSummaryText} />
              </label>
              <label className="pft-check-item">
                <input
                  type="checkbox"
                  checked={exportReviewed}
                  onChange={(e) => setExportReviewed(e.target.checked)}
                />
                <span>
                  I reviewed the separated steps, follow-up chronology, and non-legal-heirship disclaimer before exporting.
                </span>
              </label>
              <div className="pft-btn-row">
                <button
                  type="button"
                  className="pft-btn-primary"
                  disabled={!exportReviewed}
                  onClick={() =>
                    downloadTextFile(`pension-family-transition-${activeRecord.stableId}.txt`, exportSummaryText)
                  }
                >
                  <Download size={15} aria-hidden="true" /> Download Redacted Summary (.txt)
                </button>
                <button
                  type="button"
                  className="pft-btn-secondary"
                  disabled={!exportReviewed}
                  onClick={() =>
                    downloadTextFile(
                      `pension-family-transition-${activeRecord.stableId}.json`,
                      buildStateJsonExport(localState),
                      'application/json;charset=utf-8'
                    )
                  }
                >
                  <Download size={15} aria-hidden="true" /> Download Redacted JSON Backup
                </button>
                <button
                  type="button"
                  className="pft-btn-secondary"
                  disabled={!exportReviewed}
                  onClick={() => window.print()}
                >
                  Print Summary
                </button>
              </div>
            </section>

            <section className="pft-subcard" aria-label="Restore redacted JSON backup">
              <h3>Restore Redacted JSON Backup</h3>
              <form onSubmit={handleImportJsonBackup} className="pft-stack-form">
                <label>
                  Paste Redacted JSON Backup
                  <textarea
                    rows={4}
                    value={jsonImportText}
                    onChange={(e) => setJsonImportText(e.target.value)}
                  />
                </label>
                <button type="submit" className="pft-btn-secondary">
                  <CheckCircle2 size={15} aria-hidden="true" /> Restore Backup Locally
                </button>
              </form>
              {jsonImportFeedback && (
                <p className="pft-status-banner" role="status">
                  {jsonImportFeedback}
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </section>
  );
}
