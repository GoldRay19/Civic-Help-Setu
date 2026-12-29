import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import StandardPageHeader from '../../components/common/StandardPageHeader';
import { useLanguage } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import { useNetwork } from '../../context/NetworkContext';
import { safeHttpUrl } from '../../utils/safeContent';
import {
  AUTHORITIES,
  DEFAULT_MILESTONES,
  DEFAULT_SOURCE_URLS,
  EVIDENCE_CHECKLIST_ITEMS,
  EVIDENCE_TYPES,
  INSPECTION_STATUSES,
  JURISDICTIONS,
  JURISDICTION_AUTHORITIES,
  OFFICIAL_HANDOFF_CHANNELS,
  PUBLISHED_REGISTER_RECORDS,
  RECORD_TIERS,
  RECORD_TIER_LABELS,
  RECORD_TYPES,
  RECORD_TYPE_LABELS,
  ROLE_CAPABILITIES,
  STATUS_DESCRIPTIONS,
  detectSensitiveData,
  generateStableId,
  redactRecordForPublic,
  sanitizeText,
} from './catalog.js';
import {
  addCorrectiveAction,
  addFollowUpVisit,
  clearLocalRegisterWorkspace,
  computeMissingFields,
  loadLocalRegisterWorkspace,
  saveLocalRegisterWorkspace,
  todayUtc,
  updateCorrectiveAction,
  deleteCorrectiveAction,
  updateFollowUpVisit,
  validateRecord,
} from './storage.js';
import {
  aggregateRecords,
  canPerformRoleAction,
  createNewRecord,
  detectConflicts,
  filterRecords,
  getFilterSummary,
  getJurisdictionDistribution,
  getStaleThresholdMessage,
  isStale,
  moderateCommunityObservations,
  supersedeRecord,
  transitionStatus,
} from './model.js';
import {
  fetchInspectionRegister,
  preparePrivateEvidenceFile,
  submitCommunityObservation,
} from './client.js';
import './register.css';

const TABS = [
  { id: 'register', labelKey: 'schoolMealInspectionRegister.tabs.register', fallback: '1. Inspection Register' },
  { id: 'community', labelKey: 'schoolMealInspectionRegister.tabs.community', fallback: '2. Community Observations & Moderation' },
  { id: 'evidence', labelKey: 'schoolMealInspectionRegister.tabs.evidence', fallback: '3. Private Evidence, Reminders & Export' },
  { id: 'audit', labelKey: 'schoolMealInspectionRegister.tabs.audit', fallback: '4. Aggregation & Audit History' },
];

const INITIAL_FILTERS = {
  searchTerm: '',
  jurisdiction: '',
  locality: '',
  authority: '',
  recordType: '',
  recordTier: '',
  status: '',
  dateFrom: '',
  dateTo: '',
  staleOnly: false,
  sortBy: 'default_stale_first',
};

function mergeRecords(baseList, customList) {
  const byId = new Map();
  for (const item of baseList || []) {
    if (item?.stableId) byId.set(item.stableId, item);
  }
  for (const item of customList || []) {
    if (item?.stableId) byId.set(item.stableId, item);
  }
  return Array.from(byId.values());
}

function downloadFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL?.createObjectURL !== 'function') return false;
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

function milestoneCompleted(record, milestoneId) {
  switch (milestoneId) {
    case 'verify-source':
      return Boolean(record.jurisdiction && record.authority && safeHttpUrl(record.sourceUrl));
    case 'inspection-recorded':
      return record.status === INSPECTION_STATUSES.OFFICIAL_PUBLISHED || (record.observations || []).length > 0;
    case 'observations-logged':
      return (record.observations || []).length > 0;
    case 'corrective-actions-planned':
      return (record.correctiveActions || []).length > 0;
    case 'follow-up-scheduled':
      return (record.followUpVisits || []).length > 0;
    case 'closure-confirmed':
      return (
        !isStale(record) &&
        (record.correctiveActions || []).length > 0 &&
        (record.correctiveActions || []).every((a) => a.status === 'completed')
      );
    default:
      return false;
  }
}

function RecordFormModal({ mode, initialRecord, onClose, onSubmit, formError }) {
  const titleId = useId();
  const [title, setTitle] = useState(initialRecord?.title || '');
  const [jurisdiction, setJurisdiction] = useState(initialRecord?.jurisdiction || 'IN');
  const [locality, setLocality] = useState(initialRecord?.locality || '');
  const [authority, setAuthority] = useState(initialRecord?.authority || 'IN_MOE');
  const [recordType, setRecordType] = useState(initialRecord?.recordType || RECORD_TYPES.INSPECTION_SUMMARY);
  const [recordTier, setRecordTier] = useState(initialRecord?.recordTier || RECORD_TIERS.OFFICIAL_PUBLIC);
  const [sourceUrl, setSourceUrl] = useState(initialRecord?.sourceUrl || DEFAULT_SOURCE_URLS.IN);
  const [sourceTitle, setSourceTitle] = useState(initialRecord?.sourceTitle || '');
  const [publicationDate, setPublicationDate] = useState(initialRecord?.publicationDate || todayUtc());
  const [lastVerified, setLastVerified] = useState(initialRecord?.lastVerified || todayUtc());
  const [findingText, setFindingText] = useState(
    initialRecord?.observations?.[0]?.text || ''
  );
  const [actionOwner, setActionOwner] = useState('');
  const [actionDueDate, setActionDueDate] = useState('');
  const [actionDescription, setActionDescription] = useState('');
  const [localError, setLocalError] = useState('');

  const availableAuthorities = JURISDICTION_AUTHORITIES[jurisdiction] || Object.keys(AUTHORITIES);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleJurisdictionChange = (nextJur) => {
    setJurisdiction(nextJur);
    const mapped = JURISDICTION_AUTHORITIES[nextJur] || [];
    if (mapped.length > 0 && !mapped.includes(authority)) {
      setAuthority(mapped[0]);
    }
    if (!initialRecord && DEFAULT_SOURCE_URLS[nextJur]) {
      setSourceUrl(DEFAULT_SOURCE_URLS[nextJur]);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setLocalError('');
    if (actionDescription.trim() && (!actionOwner.trim() || !actionDueDate)) {
      setLocalError('Corrective actions require both an owner role and a due date.');
      return;
    }
    onSubmit({
      title: title.trim(),
      jurisdiction,
      locality: locality.trim(),
      authority,
      recordType,
      recordTier,
      sourceUrl: sourceUrl.trim(),
      sourceTitle: sourceTitle.trim(),
      publicationDate,
      lastVerified,
      findingText: findingText.trim(),
      newAction:
        actionOwner.trim() && actionDueDate
          ? {
              owner: actionOwner.trim(),
              dueDate: actionDueDate,
              description: actionDescription.trim() || 'Follow-up corrective action',
            }
          : null,
    });
  };

  const modalTitle =
    mode === 'supersede'
      ? `Create Superseding Version (${initialRecord?.stableId})`
      : mode === 'edit'
        ? `Update Inspection Record (${initialRecord?.stableId})`
        : 'Create Local Inspection Register Entry';

  return (
    <div className="smir-modal-backdrop" role="presentation">
      <div className="smir-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="smir-toolbar">
          <h2 id={titleId} style={{ margin: 0 }}>{modalTitle}</h2>
          <button type="button" className="smir-btn" onClick={onClose} aria-label="Close modal">
            Close
          </button>
        </div>
        {(localError || formError) && (
          <div className="smir-banner smir-banner--error" role="alert">
            {localError || formError}
          </div>
        )}
        <form onSubmit={handleSubmit}>
          <div className="smir-filter-grid">
            <div className="smir-field">
              <label htmlFor="smir-form-title">Record Title (No child names/IDs)</label>
              <input
                id="smir-form-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="e.g., Block Kitchen Hygiene Summary"
              />
            </div>
            <div className="smir-field">
              <label htmlFor="smir-form-jur">Jurisdiction</label>
              <select
                id="smir-form-jur"
                value={jurisdiction}
                onChange={(e) => handleJurisdictionChange(e.target.value)}
              >
                {Object.entries(JURISDICTIONS).map(([code, label]) => (
                  <option key={code} value={code}>{label}</option>
                ))}
              </select>
            </div>
            <div className="smir-field">
              <label htmlFor="smir-form-auth">Responsible Authority</label>
              <select
                id="smir-form-auth"
                value={authority}
                onChange={(e) => setAuthority(e.target.value)}
              >
                {availableAuthorities.map((code) => (
                  <option key={code} value={code}>{AUTHORITIES[code] || code}</option>
                ))}
              </select>
            </div>
            <div className="smir-field">
              <label htmlFor="smir-form-locality">Locality (District / Block / Ward)</label>
              <input
                id="smir-form-locality"
                type="text"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="e.g., East Delhi — Ward Cluster"
              />
            </div>
            <div className="smir-field">
              <label htmlFor="smir-form-type">Record Type</label>
              <select
                id="smir-form-type"
                value={recordType}
                onChange={(e) => setRecordType(e.target.value)}
              >
                {Object.entries(RECORD_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div className="smir-field">
              <label htmlFor="smir-form-tier">Record Tier</label>
              <select
                id="smir-form-tier"
                value={recordTier}
                onChange={(e) => setRecordTier(e.target.value)}
              >
                <option value={RECORD_TIERS.OFFICIAL_PUBLIC}>{RECORD_TIER_LABELS[RECORD_TIERS.OFFICIAL_PUBLIC]}</option>
                <option value={RECORD_TIERS.EXPLANATORY_GUIDANCE}>{RECORD_TIER_LABELS[RECORD_TIERS.EXPLANATORY_GUIDANCE]}</option>
                <option value={RECORD_TIERS.COMMUNITY_OBSERVATION}>{RECORD_TIER_LABELS[RECORD_TIERS.COMMUNITY_OBSERVATION]}</option>
              </select>
            </div>
            <div className="smir-field">
              <label htmlFor="smir-form-url">Primary Source URL (HTTPS required)</label>
              <input
                id="smir-form-url"
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                required
              />
            </div>
            <div className="smir-field">
              <label htmlFor="smir-form-source-title">Source Document / Portal Title</label>
              <input
                id="smir-form-source-title"
                type="text"
                value={sourceTitle}
                onChange={(e) => setSourceTitle(e.target.value)}
                placeholder="e.g., State Food Safety Portal Circular"
              />
            </div>
            <div className="smir-field">
              <label htmlFor="smir-form-pub">Official Publication Date</label>
              <input
                id="smir-form-pub"
                type="date"
                value={publicationDate}
                onChange={(e) => setPublicationDate(e.target.value)}
                required
              />
            </div>
            <div className="smir-field">
              <label htmlFor="smir-form-ver">Last-Verified Date</label>
              <input
                id="smir-form-ver"
                type="date"
                value={lastVerified}
                onChange={(e) => setLastVerified(e.target.value)}
              />
            </div>
          </div>
          <div className="smir-field" style={{ marginBottom: '0.75rem' }}>
            <label htmlFor="smir-form-finding">Published Summary / Observation (Zero child PII)</label>
            <textarea
              id="smir-form-finding"
              rows={3}
              value={findingText}
              onChange={(e) => setFindingText(e.target.value)}
              placeholder="Describe factual inspection or kitchen hygiene summary without naming students."
            />
          </div>
          {mode === 'create' && (
            <fieldset className="smir-subpanel" style={{ marginBottom: '0.85rem' }}>
              <legend style={{ fontWeight: 600 }}>Optional Initial Corrective Action</legend>
              <div className="smir-filter-grid">
                <div className="smir-field">
                  <label htmlFor="smir-form-ca-owner">Action Owner (Role)</label>
                  <input
                    id="smir-form-ca-owner"
                    type="text"
                    value={actionOwner}
                    onChange={(e) => setActionOwner(e.target.value)}
                    placeholder="e.g., Block Education Officer"
                  />
                </div>
                <div className="smir-field">
                  <label htmlFor="smir-form-ca-due">Action Due Date</label>
                  <input
                    id="smir-form-ca-due"
                    type="date"
                    value={actionDueDate}
                    onChange={(e) => setActionDueDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="smir-field">
                <label htmlFor="smir-form-ca-desc">Corrective Action Description</label>
                <input
                  id="smir-form-ca-desc"
                  type="text"
                  value={actionDescription}
                  onChange={(e) => setActionDescription(e.target.value)}
                  placeholder="Describe corrective action required"
                />
              </div>
            </fieldset>
          )}
          <div className="smir-row">
            <button type="submit" className="smir-btn smir-btn--primary">
              {mode === 'supersede' ? 'Publish Superseding Version' : 'Save Record'}
            </button>
            <button type="button" className="smir-btn" onClick={onClose}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function SchoolMealInspectionRegister() {
  const { t } = useLanguage();
  const auth = useOptionalAuth();
  const network = useNetwork();
  const isOnline = network?.isOnline !== false;
  const userId = auth?.user?.id || 'guest';
  const authRole = auth?.user?.publicMetadata?.role || 'citizen';
  const activeRole = Object.hasOwn(ROLE_CAPABILITIES, authRole) ? authRole : 'citizen';

  const initialWorkspace = useMemo(() => loadLocalRegisterWorkspace(userId)?.data || {}, [userId]);

  const [activeTab, setActiveTab] = useState('register');
  const [serverRecords, setServerRecords] = useState(PUBLISHED_REGISTER_RECORDS);
  const [customRecords, setCustomRecords] = useState(() => initialWorkspace.customRecords || []);
  const [userReminders, setUserReminders] = useState(() => initialWorkspace.userReminders || []);
  const [checklistDone, setChecklistDone] = useState(() => initialWorkspace.checklistDone || []);
  const [privateEvidence, setPrivateEvidence] = useState(() => initialWorkspace.privateEvidence || []);
  const [storageConsent, setStorageConsent] = useState(true);

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [loading, setLoading] = useState(() => isOnline);
  const [liveStatus, setLiveStatus] = useState(() => (isOnline ? 'connecting' : 'offline'));
  const [loadError, setLoadError] = useState(() =>
    isOnline
      ? ''
      : 'Offline mode: displaying bundled authoritative frameworks and your locally saved workspace.'
  );
  const [statusMessage, setStatusMessage] = useState('');
  const [expandedHistory, setExpandedHistory] = useState({});

  // Modal & inline editors
  const [modalState, setModalState] = useState(null); // { mode: 'create' | 'edit' | 'supersede', record }
  const [modalError, setModalError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [actionDrafts, setActionDrafts] = useState({});
  const [followUpDrafts, setFollowUpDrafts] = useState({});

  // Community observation & correction submission form
  const [obsKind, setObsKind] = useState('community_observation');
  const [obsJurisdiction, setObsJurisdiction] = useState('UP');
  const [obsLocality, setObsLocality] = useState('');
  const [obsTargetId, setObsTargetId] = useState('');
  const [obsText, setObsText] = useState('');
  const [obsSourceUrl, setObsSourceUrl] = useState('');
  const [obsResult, setObsResult] = useState(null);
  const [obsError, setObsError] = useState('');

  // User reminder form
  const [remRecordId, setRemRecordId] = useState(PUBLISHED_REGISTER_RECORDS[0]?.stableId || '');
  const [remDate, setRemDate] = useState('');
  const [remNote, setRemNote] = useState('');
  const [evidenceStatus, setEvidenceStatus] = useState('');
  const [evidenceCategory, setEvidenceCategory] = useState(EVIDENCE_TYPES.PHOTO_EVIDENCE);

  const tabRefs = useRef([]);

  const loadRegisterData = useCallback(async () => {
    if (!isOnline) {
      setLiveStatus('offline');
      setLoadError('Offline mode: displaying bundled authoritative frameworks and your locally saved workspace.');
      return;
    }
    setLoading(true);
    setLoadError('');
    try {
      const data = await fetchInspectionRegister({});
      if (Array.isArray(data?.records) && data.records.length > 0) {
        setServerRecords(data.records);
      }
      setLiveStatus(data?.liveStatus || 'connected');
    } catch {
      setLiveStatus('unavailable');
      setLoadError('Live register service is temporarily unreachable. Showing bundled verified frameworks and local workspace.');
    } finally {
      setLoading(false);
    }
  }, [isOnline]);

  useEffect(() => {
    if (!isOnline) return undefined;
    const controller = new AbortController();
    fetchInspectionRegister({}, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (Array.isArray(data?.records) && data.records.length > 0) {
          setServerRecords(data.records);
        }
        setLiveStatus(data?.liveStatus || 'connected');
        setLoadError('');
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setLiveStatus('unavailable');
        setLoadError('Live register service is temporarily unreachable. Showing bundled verified frameworks and local workspace.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [isOnline]);

  const persistWorkspace = useCallback(
    (nextCustom, nextReminders, nextChecklist, nextEvidence) => {
      if (!storageConsent) return;
      saveLocalRegisterWorkspace(userId, {
        customRecords: nextCustom,
        userReminders: nextReminders,
        checklistDone: nextChecklist,
        privateEvidence: nextEvidence,
      });
    },
    [storageConsent, userId]
  );

  const allRecords = useMemo(
    () =>
      mergeRecords(serverRecords, customRecords).map((rec) => ({
        ...rec,
        missingFields: computeMissingFields(rec),
        conflicts: detectConflicts(rec),
      })),
    [serverRecords, customRecords]
  );

  const filteredRecords = useMemo(() => filterRecords(allRecords, filters), [allRecords, filters]);
  const filterSummary = useMemo(() => getFilterSummary(filteredRecords, filters), [filteredRecords, filters]);
  const stats = useMemo(() => aggregateRecords(filteredRecords), [filteredRecords]);
  const jurisdictionDistribution = useMemo(
    () => getJurisdictionDistribution(filteredRecords),
    [filteredRecords]
  );

  const upsertCustomRecord = useCallback(
    (nextRecord) => {
      setCustomRecords((prev) => {
        const idx = prev.findIndex((r) => r.stableId === nextRecord.stableId);
        const nextList = idx === -1 ? [...prev, nextRecord] : prev.map((r) => (r.stableId === nextRecord.stableId ? nextRecord : r));
        persistWorkspace(nextList, userReminders, checklistDone, privateEvidence);
        return nextList;
      });
    },
    [persistWorkspace, userReminders, checklistDone, privateEvidence]
  );

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setStatusMessage('All register filters cleared.');
  };

  const handleTabKeyDown = (index, event) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleSaveModalRecord = (formValues) => {
    setModalError('');
    try {
      if (modalState?.mode === 'create') {
        const created = createNewRecord({
          title: formValues.title,
          jurisdiction: formValues.jurisdiction,
          locality: formValues.locality,
          authority: formValues.authority,
          recordType: formValues.recordType,
          recordTier: formValues.recordTier,
          sourceUrl: formValues.sourceUrl,
          sourceTitle: formValues.sourceTitle,
          publicationDate: formValues.publicationDate,
          lastVerified: formValues.lastVerified,
          status:
            formValues.recordTier === RECORD_TIERS.COMMUNITY_OBSERVATION
              ? INSPECTION_STATUSES.COMMUNITY_FLAGGED
              : INSPECTION_STATUSES.DRAFT,
          observations:
            formValues.recordTier !== RECORD_TIERS.COMMUNITY_OBSERVATION && formValues.findingText
              ? [
                  {
                    id: `obs-${Date.now()}`,
                    text: formValues.findingText,
                    source: formValues.sourceTitle || AUTHORITIES[formValues.authority],
                    sourceUrl: formValues.sourceUrl,
                    verified: formValues.recordTier === RECORD_TIERS.OFFICIAL_PUBLIC,
                    publishedDate: formValues.publicationDate,
                  },
                ]
              : [],
          parentObservations:
            formValues.recordTier === RECORD_TIERS.COMMUNITY_OBSERVATION && formValues.findingText
              ? [
                  {
                    id: `pobs-${Date.now()}`,
                    text: formValues.findingText,
                    source: 'parent_or_community',
                    submittedAt: new Date().toISOString(),
                    verified: false,
                    moderationStatus: 'pending_review',
                  },
                ]
              : [],
          correctiveActions: formValues.newAction
            ? [
                {
                  id: `ca-${Date.now()}`,
                  owner: formValues.newAction.owner,
                  dueDate: formValues.newAction.dueDate,
                  description: formValues.newAction.description,
                  status: 'pending',
                },
              ]
            : [],
          stableId: generateStableId(
            formValues.jurisdiction,
            formValues.authority,
            formValues.publicationDate,
            allRecords.length + 1
          ),
        });
        upsertCustomRecord(created);
        setStatusMessage(`Created local register record ${created.stableId}.`);
        setModalState(null);
      } else if (modalState?.mode === 'edit' && modalState.record) {
        const base = modalState.record;
        const updatedCandidate = {
          ...base,
          title: formValues.title,
          jurisdiction: formValues.jurisdiction,
          locality: formValues.locality,
          authority: formValues.authority,
          recordType: formValues.recordType,
          recordTier: formValues.recordTier,
          sourceUrl: formValues.sourceUrl,
          sourceTitle: formValues.sourceTitle,
          publicationDate: formValues.publicationDate,
          lastVerified: formValues.lastVerified,
          updatedAt: new Date().toISOString(),
          changeHistory: [
            ...(base.changeHistory || []),
            {
              id: `hist-edit-${Date.now()}`,
              at: new Date().toISOString(),
              date: todayUtc(),
              eventType: 'record_updated',
              actor: userId,
              note: 'Updated record metadata locally',
            },
          ],
        };
        const check = validateRecord(updatedCandidate);
        if (!check.isValid) {
          setModalError(check.errors.join('; '));
          return;
        }
        upsertCustomRecord(updatedCandidate);
        setStatusMessage(`Updated record ${updatedCandidate.stableId}.`);
        setModalState(null);
      } else if (modalState?.mode === 'supersede' && modalState.record) {
        const { supersededOldRecord, newRecord } = supersedeRecord(
          modalState.record,
          {
            title: formValues.title,
            jurisdiction: formValues.jurisdiction,
            locality: formValues.locality,
            authority: formValues.authority,
            recordType: formValues.recordType,
            recordTier: formValues.recordTier,
            sourceUrl: formValues.sourceUrl,
            sourceTitle: formValues.sourceTitle,
            publicationDate: formValues.publicationDate,
            lastVerified: formValues.lastVerified,
            status: INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
            observations: formValues.findingText
              ? [
                  {
                    id: `obs-sup-${Date.now()}`,
                    text: formValues.findingText,
                    source: formValues.sourceTitle || AUTHORITIES[formValues.authority],
                    sourceUrl: formValues.sourceUrl,
                    verified: true,
                    publishedDate: formValues.publicationDate,
                  },
                ]
              : modalState.record.observations,
            stableId: generateStableId(
              formValues.jurisdiction,
              formValues.authority,
              formValues.publicationDate,
              allRecords.length + 1
            ),
          },
          new Date().toISOString(),
          userId
        );
        upsertCustomRecord(supersededOldRecord);
        upsertCustomRecord(newRecord);
        setStatusMessage(`Published superseding record ${newRecord.stableId} and preserved ${supersededOldRecord.stableId}.`);
        setModalState(null);
      }
    } catch (err) {
      setModalError(err.message);
    }
  };

  const handleStatusTransition = (record, newStatus) => {
    try {
      const result = transitionStatus(record, newStatus, `Status updated to ${newStatus}`, new Date().toISOString(), userId);
      upsertCustomRecord(result.record);
      setStatusMessage(
        result.staleFlagged
          ? `Record ${record.stableId} flagged stale (${result.staleMessage}).`
          : `Updated ${record.stableId} status to ${newStatus}.`
      );
    } catch (err) {
      setStatusMessage(`Cannot transition status: ${err.message}`);
    }
  };

  const handleAddAction = (record) => {
    const draft = actionDrafts[record.stableId] || {};
    try {
      const updated = addCorrectiveAction(
        record,
        draft.owner || '',
        draft.dueDate || '',
        draft.description || ''
      );
      upsertCustomRecord(updated);
      setActionDrafts((prev) => ({ ...prev, [record.stableId]: { owner: '', dueDate: '', description: '' } }));
      setStatusMessage(`Added corrective action for ${record.stableId}.`);
    } catch (err) {
      setStatusMessage(err.message);
    }
  };

  const handleUpdateAction = (record, actionId, updates) => {
    try {
      const updated = updateCorrectiveAction(record, actionId, updates);
      upsertCustomRecord(updated);
      setStatusMessage(`Updated corrective action on ${record.stableId}.`);
    } catch (err) {
      setStatusMessage(err.message);
    }
  };

  const handleDeleteAction = (record, actionId) => {
    try {
      const updated = deleteCorrectiveAction(record, actionId);
      upsertCustomRecord(updated);
      setStatusMessage(`Removed corrective action from ${record.stableId}.`);
    } catch (err) {
      setStatusMessage(err.message);
    }
  };

  const handleAddVisit = (record) => {
    const draft = followUpDrafts[record.stableId] || {};
    try {
      const updated = addFollowUpVisit(
        record,
        draft.date || '',
        draft.status || 'pending',
        draft.notes || ''
      );
      upsertCustomRecord(updated);
      setFollowUpDrafts((prev) => ({ ...prev, [record.stableId]: { date: '', status: 'pending', notes: '' } }));
      setStatusMessage(`Logged follow-up visit for ${record.stableId}.`);
    } catch (err) {
      setStatusMessage(err.message);
    }
  };

  const handleUpdateVisit = (record, visitId, updates) => {
    try {
      const updated = updateFollowUpVisit(record, visitId, updates);
      upsertCustomRecord(updated);
      setStatusMessage(`Updated follow-up visit on ${record.stableId}.`);
    } catch (err) {
      setStatusMessage(err.message);
    }
  };

  const handleDeleteCustomRecord = (stableId) => {
    setCustomRecords((prev) => {
      const next = prev.filter((r) => r.stableId !== stableId);
      persistWorkspace(next, userReminders, checklistDone, privateEvidence);
      return next;
    });
    setConfirmDeleteId(null);
    setStatusMessage(`Removed local draft ${stableId}.`);
  };

  const handleSubmitCommunityObservation = async (e) => {
    e.preventDefault();
    setObsError('');
    setObsResult(null);

    const pii = [...detectSensitiveData(obsText), ...detectSensitiveData(obsLocality)];
    if (pii.length > 0) {
      setObsError(
        `Blocked personal/child identifiers (${pii.map((f) => f.label).join(', ')}). Remove names, roll numbers, Aadhaar, and phone numbers.`
      );
      return;
    }

    const payload = {
      submissionKind: obsKind,
      jurisdiction: obsJurisdiction,
      locality: obsLocality.trim(),
      targetRecordId: obsTargetId.trim() || undefined,
      text: obsText.trim(),
      suggestedUrl: obsSourceUrl.trim() || undefined,
    };

    try {
      let apiOutcome = null;
      if (isOnline) {
        try {
          apiOutcome = await submitCommunityObservation(payload);
        } catch (err) {
          if (/4\d\d|Validation|Sensitive|child/i.test(err.message)) {
            setObsError(err.message);
            return;
          }
          apiOutcome = null;
        }
      }

      const localEntry = createNewRecord({
        title:
          obsKind === 'correction_request'
            ? `Correction Request (${JURISDICTIONS[obsJurisdiction]})`
            : `Community Meal Observation (${JURISDICTIONS[obsJurisdiction]})`,
        jurisdiction: obsJurisdiction,
        locality: obsLocality.trim(),
        authority: (JURISDICTION_AUTHORITIES[obsJurisdiction] || ['IN_FSSAI'])[0],
        sourceUrl: obsSourceUrl.trim() || DEFAULT_SOURCE_URLS[obsJurisdiction] || DEFAULT_SOURCE_URLS.IN,
        sourceTitle: 'Unverified Community Submission Queue (Not Official)',
        publicationDate: todayUtc(),
        lastVerified: todayUtc(),
        status: INSPECTION_STATUSES.COMMUNITY_FLAGGED,
        recordTier: RECORD_TIERS.COMMUNITY_OBSERVATION,
        recordType: RECORD_TYPES.COMMUNITY_OBSERVATION,
        referredRecords: obsTargetId ? [obsTargetId] : [],
        parentObservations: [
          {
            id: apiOutcome?.receiptCode || `pobs-${Date.now()}`,
            text: sanitizeText(obsText.trim(), 500),
            source: 'parent_or_community',
            submittedAt: new Date().toISOString(),
            verified: false,
            moderationStatus: 'pending_review',
          },
        ],
      });
      upsertCustomRecord(localEntry);

      setObsResult({
        receiptCode: apiOutcome?.receiptCode || localEntry.stableId,
        persistedRemotely: Boolean(apiOutcome?.persisted),
        message:
          apiOutcome?.message ||
          'Saved locally as an unverified community observation. No official government complaint was filed.',
      });
      setObsText('');
      setObsLocality('');
      setObsSourceUrl('');
      setStatusMessage('Unverified community observation logged separately from official findings.');
    } catch (err) {
      setObsError(err.message);
    }
  };

  const handleModerateObservation = (record, obsId, moderationStatus) => {
    const updated = moderateCommunityObservations(
      record,
      [{ id: obsId, moderationStatus, reason: `Moderator marked ${moderationStatus}` }],
      new Date().toISOString(),
      userId
    );
    upsertCustomRecord(updated);
    setStatusMessage(`Moderated community observation (${moderationStatus}) while preserving unverified origin.`);
  };

  const handleAttachEvidence = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setEvidenceStatus('');
    const result = await preparePrivateEvidenceFile(file, evidenceCategory);
    if (!result.ok) {
      setEvidenceStatus(`Upload rejected: ${result.errors.join(' ')}`);
      return;
    }
    const nextEvidence = [...privateEvidence, result.item];
    setPrivateEvidence(nextEvidence);
    persistWorkspace(customRecords, userReminders, checklistDone, nextEvidence);
    setEvidenceStatus(
      `Attached privately on device (${result.item.name}, ${result.item.metadataStripped ? 'image EXIF stripped' : 'check document for identifiers'}). ${result.warnings.join(' ')}`
    );
  };

  const handleAddReminder = (e) => {
    e.preventDefault();
    if (!remDate || !remNote.trim()) return;
    const pii = detectSensitiveData(remNote);
    if (pii.length > 0) {
      setStatusMessage(`Blocked PII in reminder (${pii.map((f) => f.label).join(', ')}).`);
      return;
    }
    const nextReminders = [
      ...userReminders,
      {
        id: `rem-${Date.now()}`,
        recordId: remRecordId,
        reminderDate: remDate,
        note: sanitizeText(remNote, 240),
        source: 'user_reminder',
      },
    ];
    setUserReminders(nextReminders);
    persistWorkspace(customRecords, nextReminders, checklistDone, privateEvidence);
    setRemDate('');
    setRemNote('');
    setStatusMessage('Personal reminder saved locally (distinguished from official dates).');
  };

  const handleExportText = () => {
    const lines = [
      'PUBLIC GOVERNMENT SCHOOL MEAL QUALITY INSPECTION REGISTER — REDACTED SUMMARY',
      `Exported: ${new Date().toISOString()}`,
      'Disclaimer: Independent preparation & audit summary from Civic Help Setu. NOT an official government filing.',
      `Records included: ${filteredRecords.length}`,
      '',
      ...filteredRecords.map((raw) => {
        const r = redactRecordForPublic(raw);
        return [
          `[${r.stableId}] ${r.title}`,
          `  Tier: ${RECORD_TIER_LABELS[r.recordTier] || r.recordTier} | Status: ${r.status}${isStale(r) ? ' (STALE)' : ''}`,
          `  Jurisdiction: ${JURISDICTIONS[r.jurisdiction] || r.jurisdiction} | Locality: ${r.locality || 'Unspecified'}`,
          `  Authority: ${AUTHORITIES[r.authority] || r.authority}`,
          `  Official Source: ${r.sourceUrl}`,
          `  Official Publication Date: ${r.publicationDate} (${r.dateSource || 'official date'}) | Last Verified: ${r.lastVerified || 'Missing'}`,
          `  Corrective Actions: ${(r.correctiveActions || []).length} | Follow-Up Visits: ${(r.followUpVisits || []).length}`,
          '',
        ].join('\n');
      }),
      ...(userReminders.length > 0
        ? [
            'USER-ENTERED PERSONAL REMINDERS (NOT OFFICIAL AUTHORITY DATES):',
            ...userReminders.map((rem) => `- ${rem.reminderDate} [${rem.recordId}]: ${rem.note}`),
          ]
        : []),
    ];
    downloadFile('school-meal-inspection-register-summary.txt', lines.join('\n'));
    setStatusMessage('Downloaded redacted register summary (.txt).');
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      {
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        disclaimer: 'Independent Civic Help Setu export — child PII stripped; private evidence bytes excluded.',
        records: filteredRecords.map((r) => redactRecordForPublic(r)),
        userReminders,
        checklistDone,
        privateEvidenceMetadata: privateEvidence,
      },
      null,
      2
    );
    downloadFile('school-meal-inspection-register.json', payload, 'application/json;charset=utf-8');
    setStatusMessage('Downloaded JSON backup.');
  };

  const handleClearWorkspace = () => {
    clearLocalRegisterWorkspace(userId);
    setCustomRecords([]);
    setUserReminders([]);
    setChecklistDone([]);
    setPrivateEvidence([]);
    setStatusMessage('Cleared local custom records, reminders, checklist, and evidence metadata.');
  };

  const communityRecords = useMemo(
    () =>
      allRecords.filter(
        (r) =>
          r.recordTier === RECORD_TIERS.COMMUNITY_OBSERVATION ||
          (r.parentObservations || []).length > 0
      ),
    [allRecords]
  );

  const combinedAuditEntries = useMemo(() => {
    const list = [];
    for (const r of allRecords) {
      for (const entry of r.changeHistory || []) {
        list.push({ ...entry, stableId: r.stableId, jurisdiction: r.jurisdiction });
      }
    }
    return list.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  }, [allRecords]);

  return (
    <main className="smir-page">
      <StandardPageHeader
        eyebrow="School Nutrition & Food Safety Accountability"
        title={t(
          'schoolMealInspectionRegister.title',
          'Public Government School Meal Quality Inspection and Corrective Action Register'
        )}
        subtitle={t(
          'schoolMealInspectionRegister.subtitle',
          'Auditable register for published school meal inspection summaries, food-safety observations, corrective actions with owners and due dates, follow-up visits, and separated community observations.'
        )}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Services', to: '/services' },
          { label: 'School Meal Inspection Register' },
        ]}
        align="left"
        maxWidth="960px"
      />

      <div className="smir-banner" role="note">
        <strong>Independent Civic Register — Not a Government Portal:</strong> Official findings trace to dated government/statutory URLs and stay strictly separate from unverified parent/community observations. Child identities are never published. Civic Help Setu does not submit official complaints, grant approvals, or guarantee resolution.{' '}
        <Link to="/school-midday-meal-oversight">Compare daily midday meals &amp; prepare grievance checklists →</Link>
        <div className="smir-banner__actions">
          <span className="smir-badge smir-badge--neutral">
            Active Role: {ROLE_CAPABILITIES[activeRole]?.label}
          </span>
          <span className="smir-badge smir-badge--neutral">
            Sync Status: {isOnline ? liveStatus : 'offline'}
          </span>
          {loadError && (
            <button type="button" className="smir-btn" onClick={loadRegisterData}>
              Retry Live Sync
            </button>
          )}
        </div>
      </div>

      {loadError && (
        <div className="smir-banner smir-banner--warn" role="status">
          {loadError}
        </div>
      )}

      {loading && (
        <div className="smir-banner" role="status" aria-busy="true">
          Loading inspection register records…
        </div>
      )}

      <div className="smir-sr-only" aria-live="polite">
        {statusMessage}
      </div>

      {/* Aggregation Statistics */}
      <section className="smir-stats" aria-label="Register summary statistics">
        <div className="smir-stat-card">
          <div className="smir-stat-value">{stats.totalRecords}</div>
          <div className="smir-stat-label">Matching Records</div>
        </div>
        <div className="smir-stat-card">
          <div className="smir-stat-value smir-stat-value--stale">{stats.staleCount}</div>
          <div className="smir-stat-label">Stale Inspections</div>
        </div>
        <div className="smir-stat-card">
          <div className="smir-stat-value">{stats.totalCorrectiveActions}</div>
          <div className="smir-stat-label">Corrective Actions ({stats.overdueCorrectiveActions} overdue)</div>
        </div>
        <div className="smir-stat-card">
          <div className="smir-stat-value">{stats.totalFollowUpVisits}</div>
          <div className="smir-stat-label">Follow-Up Visits</div>
        </div>
        <div className="smir-stat-card">
          <div className="smir-stat-value">{stats.conflictCount}</div>
          <div className="smir-stat-label">Open Conflicts</div>
        </div>
        <div className="smir-stat-card">
          <div className="smir-stat-value">{stats.averageDaysSinceVerification}d</div>
          <div className="smir-stat-label">Avg Verification Age</div>
        </div>
      </section>

      {/* Accessible Tabs */}
      <div className="smir-tablist" role="tablist" aria-label="Register views">
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`smir-tab-${tab.id}`}
            type="button"
            role="tab"
            className="smir-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`smir-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(index, e)}
          >
            {t(tab.labelKey, tab.fallback)}
          </button>
        ))}
      </div>

      {/* TAB 1: INSPECTION REGISTER */}
      {activeTab === 'register' && (
        <section id="smir-panel-register" role="tabpanel" aria-labelledby="smir-tab-register">
          <div className="smir-card">
            <div className="smir-toolbar">
              <h2 style={{ margin: 0 }}>Search &amp; Filter Register</h2>
              <div className="smir-row">
                <button
                  type="button"
                  className="smir-btn smir-btn--primary"
                  onClick={() => {
                    setModalError('');
                    setModalState({ mode: 'create', record: null });
                  }}
                >
                  + Create Inspection Draft
                </button>
                <button type="button" className="smir-btn" onClick={handleResetFilters}>
                  Reset All Filters
                </button>
              </div>
            </div>

            <div className="smir-filter-grid">
              <div className="smir-field">
                <label htmlFor="smir-search">Plain-Language / Official Search</label>
                <input
                  id="smir-search"
                  type="text"
                  value={filters.searchTerm}
                  onChange={(e) => handleFilterChange('searchTerm', e.target.value)}
                  placeholder="e.g., PM POSHAN, kitchen, soap, FSSAI, pallet"
                />
              </div>
              <div className="smir-field">
                <label htmlFor="smir-filter-jur">Jurisdiction</label>
                <select
                  id="smir-filter-jur"
                  value={filters.jurisdiction}
                  onChange={(e) => handleFilterChange('jurisdiction', e.target.value)}
                >
                  <option value="">All Jurisdictions</option>
                  {Object.entries(JURISDICTIONS).map(([code, label]) => (
                    <option key={code} value={code}>{label}</option>
                  ))}
                </select>
              </div>
              <div className="smir-field">
                <label htmlFor="smir-filter-locality">Locality (District / Block / Ward)</label>
                <input
                  id="smir-filter-locality"
                  type="text"
                  value={filters.locality}
                  onChange={(e) => handleFilterChange('locality', e.target.value)}
                  placeholder="Filter by locality..."
                />
              </div>
              <div className="smir-field">
                <label htmlFor="smir-filter-auth">Responsible Authority</label>
                <select
                  id="smir-filter-auth"
                  value={filters.authority}
                  onChange={(e) => handleFilterChange('authority', e.target.value)}
                >
                  <option value="">All Authorities</option>
                  {Object.entries(AUTHORITIES).map(([code, label]) => (
                    <option key={code} value={code}>{label}</option>
                  ))}
                </select>
              </div>
              <div className="smir-field">
                <label htmlFor="smir-filter-type">Record Type</label>
                <select
                  id="smir-filter-type"
                  value={filters.recordType}
                  onChange={(e) => handleFilterChange('recordType', e.target.value)}
                >
                  <option value="">All Record Types</option>
                  {Object.entries(RECORD_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="smir-field">
                <label htmlFor="smir-filter-tier">Record Tier</label>
                <select
                  id="smir-filter-tier"
                  value={filters.recordTier}
                  onChange={(e) => handleFilterChange('recordTier', e.target.value)}
                >
                  <option value="">All Tiers</option>
                  {Object.entries(RECORD_TIER_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="smir-field">
                <label htmlFor="smir-filter-status">Status</label>
                <select
                  id="smir-filter-status"
                  value={filters.status}
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                >
                  <option value="">All Statuses</option>
                  {Object.values(INSPECTION_STATUSES).map((s) => (
                    <option key={s} value={s}>{STATUS_DESCRIPTIONS[s]?.label || s}</option>
                  ))}
                </select>
              </div>
              <div className="smir-field">
                <label htmlFor="smir-filter-sort">Sort Order</label>
                <select
                  id="smir-filter-sort"
                  value={filters.sortBy}
                  onChange={(e) => handleFilterChange('sortBy', e.target.value)}
                >
                  <option value="default_stale_first">Stale first, then newest publication</option>
                  <option value="publication_desc">Newest publication date first</option>
                  <option value="publication_asc">Oldest publication date first</option>
                  <option value="verification_oldest">Oldest verification date first</option>
                  <option value="title_asc">Title (A–Z)</option>
                </select>
              </div>
              <div className="smir-field">
                <label htmlFor="smir-filter-from">Published From</label>
                <input
                  id="smir-filter-from"
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
                />
              </div>
              <div className="smir-field">
                <label htmlFor="smir-filter-to">Published To</label>
                <input
                  id="smir-filter-to"
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => handleFilterChange('dateTo', e.target.value)}
                />
              </div>
            </div>

            <div className="smir-row" style={{ justifyContent: 'space-between' }}>
              <label htmlFor="smir-filter-stale" className="smir-row" style={{ cursor: 'pointer' }}>
                <input
                  id="smir-filter-stale"
                  type="checkbox"
                  checked={filters.staleOnly}
                  onChange={(e) => handleFilterChange('staleOnly', e.target.checked)}
                />
                <span>Show stale inspections only</span>
              </label>
              <span className="smir-stat-label" aria-live="polite">
                {filterSummary.explain()}
              </span>
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="smir-card" role="status">
              <h3>No register records match the selected criteria</h3>
              <p>Try clearing filters or broadening your search terms.</p>
              <button type="button" className="smir-btn smir-btn--primary" onClick={handleResetFilters}>
                Reset All Filters
              </button>
            </div>
          ) : (
            filteredRecords.map((record) => {
              const stale = isStale(record);
              const safeUrl = safeHttpUrl(record.sourceUrl);
              const statusMeta = STATUS_DESCRIPTIONS[record.status];
              const isCommunity = record.recordTier === RECORD_TIERS.COMMUNITY_OBSERVATION;
              const isCustom = customRecords.some((c) => c.stableId === record.stableId);
              const channels = [
                ...(OFFICIAL_HANDOFF_CHANNELS[record.jurisdiction] || []),
                ...(record.jurisdiction !== 'IN' ? OFFICIAL_HANDOFF_CHANNELS.IN || [] : []),
              ];
              const actionDraft = actionDrafts[record.stableId] || {};
              const visitDraft = followUpDrafts[record.stableId] || {};

              return (
                <article
                  key={record.stableId}
                  className={`smir-card ${isCommunity ? 'smir-card--community' : 'smir-card--official'}`}
                >
                  <div className="smir-toolbar">
                    <div>
                      <h3 style={{ margin: 0 }}>{record.title}</h3>
                      <div className="smir-stat-label">
                        ID: <code>{record.stableId}</code> · v{record.version || 1} · {RECORD_TYPE_LABELS[record.recordType] || record.recordType}
                      </div>
                    </div>
                    <div className="smir-row">
                      <span className={`smir-badge ${isCommunity ? 'smir-badge--community' : 'smir-badge--official'}`}>
                        {RECORD_TIER_LABELS[record.recordTier] || record.recordTier}
                      </span>
                      <span className="smir-badge smir-badge--neutral">
                        {statusMeta?.label || record.status}
                      </span>
                      {stale && (
                        <span className="smir-badge smir-badge--stale">Stale Inspection</span>
                      )}
                    </div>
                  </div>

                  {statusMeta && (
                    <p style={{ margin: '0.35rem 0', fontSize: '0.9rem' }}>
                      <strong>State Explanation:</strong> {statusMeta.plainLanguage}{' '}
                      <strong>Next Action:</strong> {statusMeta.nextAction}
                    </p>
                  )}

                  {record.whyMatched?.length > 0 && (
                    <div className="smir-row" style={{ marginBottom: '0.5rem' }}>
                      {record.whyMatched.map((reason) => (
                        <span key={reason} className="smir-badge smir-badge--neutral">
                          {reason}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="smir-meta-grid">
                    <div><strong>Jurisdiction:</strong> {JURISDICTIONS[record.jurisdiction] || record.jurisdiction}</div>
                    <div><strong>Locality:</strong> {record.locality || 'Not specified'}</div>
                    <div><strong>Authority:</strong> {AUTHORITIES[record.authority] || record.authority}</div>
                    <div>
                      <strong>Official Source:</strong>{' '}
                      {safeUrl ? (
                        <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                          {record.sourceTitle || safeUrl} (leaves Civic Help Setu)
                        </a>
                      ) : (
                        'Invalid or missing source URL'
                      )}
                    </div>
                    <div>
                      <strong>Published Date:</strong> {record.publicationDate}{' '}
                      <span className="smir-stat-label">({record.dateSource || 'official source'})</span>
                    </div>
                    <div>
                      <strong>Last Verified:</strong> {record.lastVerified || 'Missing'}{' '}
                      <span className="smir-stat-label">({getStaleThresholdMessage(record)})</span>
                    </div>
                  </div>

                  {stale && (
                    <div className="smir-subpanel smir-subpanel--conflict" role="note">
                      <strong>⚠ Stale Source Flag:</strong> {getStaleThresholdMessage(record)}
                    </div>
                  )}

                  {(record.conflicts?.length > 0 || record.missingFields?.length > 0) && (
                    <div className="smir-subpanel smir-subpanel--conflict">
                      {record.conflicts?.map((c) => (
                        <div key={c.id}><strong>Conflict ({c.field}):</strong> {c.summary}</div>
                      ))}
                      {record.missingFields?.length > 0 && (
                        <div><strong>Missing Information:</strong> {record.missingFields.join(', ')}</div>
                      )}
                    </div>
                  )}

                  {/* Official Inspection Findings */}
                  {!isCommunity && (record.observations || []).length > 0 && (
                    <div className="smir-subpanel smir-subpanel--official">
                      <h4 style={{ margin: '0 0 0.4rem' }}>Published Official Findings</h4>
                      <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                        {record.observations.map((obs, i) => (
                          <li key={obs.id || i}>
                            {typeof obs === 'string' ? obs : obs.text}{' '}
                            <span className="smir-stat-label">
                              — {obs.source || AUTHORITIES[record.authority]} ({obs.publishedDate || record.publicationDate})
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Explanatory Guidance */}
                  {(record.explanatoryGuidance || []).length > 0 && (
                    <div className="smir-subpanel">
                      <h4 style={{ margin: '0 0 0.4rem' }}>Explanatory Guidance (Non-Statutory Aid)</h4>
                      {record.explanatoryGuidance.map((g, i) => (
                        <p key={g.id || i} style={{ margin: '0.2rem 0' }}>{g.text}</p>
                      ))}
                    </div>
                  )}

                  {/* Unverified Parent / Community Observations (Strictly Separate) */}
                  {(record.parentObservations || []).length > 0 && (
                    <div className="smir-subpanel smir-subpanel--community">
                      <h4 style={{ margin: '0 0 0.4rem' }}>
                        Unverified Parent / Community Observations (Separate from Official Findings)
                      </h4>
                      {record.parentObservations.map((obs) => (
                        <div key={obs.id} style={{ marginBottom: '0.4rem' }}>
                          <div>{obs.text}</div>
                          <div className="smir-stat-label">
                            Submitted: {obs.submittedAt?.slice(0, 10)} · Status: {obs.moderationStatus || 'pending_review'} · Unverified community report
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Corrective Actions */}
                  <div className="smir-subpanel">
                    <h4 style={{ margin: '0 0 0.4rem' }}>Corrective Actions ({(record.correctiveActions || []).length})</h4>
                    {(record.correctiveActions || []).length === 0 ? (
                      <p className="smir-stat-label" style={{ margin: '0 0 0.5rem' }}>No corrective actions recorded yet.</p>
                    ) : (
                      <ul style={{ margin: '0 0 0.6rem', paddingLeft: '1.2rem' }}>
                        {record.correctiveActions.map((ca) => {
                          const overdue = ca.status !== 'completed' && ca.dueDate && ca.dueDate < todayUtc();
                          return (
                            <li key={ca.id} style={{ marginBottom: '0.4rem' }}>
                              <strong>Owner:</strong> {ca.owner} · <strong>Due:</strong> {ca.dueDate}{' '}
                              {overdue && <span className="smir-badge smir-badge--stale">Overdue</span>} ·{' '}
                              <strong>Status:</strong> {ca.status}
                              <div>{ca.description}</div>
                              <div className="smir-row" style={{ marginTop: '0.25rem' }}>
                                {ca.status !== 'completed' && (
                                  <button
                                    type="button"
                                    className="smir-btn smir-btn--success"
                                    onClick={() => handleUpdateAction(record, ca.id, { status: 'completed' })}
                                  >
                                    Mark Action Complete
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="smir-btn smir-btn--danger"
                                  onClick={() => handleDeleteAction(record, ca.id)}
                                >
                                  Remove Action
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    <div className="smir-filter-grid">
                      <div className="smir-field">
                        <label htmlFor={`ca-owner-${record.stableId}`}>New Action Owner</label>
                        <input
                          id={`ca-owner-${record.stableId}`}
                          type="text"
                          value={actionDraft.owner || ''}
                          onChange={(e) =>
                            setActionDrafts((p) => ({
                              ...p,
                              [record.stableId]: { ...actionDraft, owner: e.target.value },
                            }))
                          }
                          placeholder="e.g., Block Education Officer"
                        />
                      </div>
                      <div className="smir-field">
                        <label htmlFor={`ca-due-${record.stableId}`}>Due Date</label>
                        <input
                          id={`ca-due-${record.stableId}`}
                          type="date"
                          value={actionDraft.dueDate || ''}
                          onChange={(e) =>
                            setActionDrafts((p) => ({
                              ...p,
                              [record.stableId]: { ...actionDraft, dueDate: e.target.value },
                            }))
                          }
                        />
                      </div>
                      <div className="smir-field">
                        <label htmlFor={`ca-desc-${record.stableId}`}>Action Details</label>
                        <input
                          id={`ca-desc-${record.stableId}`}
                          type="text"
                          value={actionDraft.description || ''}
                          onChange={(e) =>
                            setActionDrafts((p) => ({
                              ...p,
                              [record.stableId]: { ...actionDraft, description: e.target.value },
                            }))
                          }
                          placeholder="Describe required remediation"
                        />
                      </div>
                    </div>
                    <button type="button" className="smir-btn" onClick={() => handleAddAction(record)}>
                      Add Corrective Action
                    </button>
                  </div>

                  {/* Follow-Up Visits */}
                  <div className="smir-subpanel">
                    <h4 style={{ margin: '0 0 0.4rem' }}>Follow-Up Visits ({(record.followUpVisits || []).length})</h4>
                    {(record.followUpVisits || []).map((v) => (
                      <div key={v.id} className="smir-row" style={{ justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                        <span>
                          <strong>{v.date}</strong> ({v.status}): {v.notes}
                        </span>
                        {v.status !== 'completed' && (
                          <button
                            type="button"
                            className="smir-btn smir-btn--success"
                            onClick={() => handleUpdateVisit(record, v.id, { status: 'completed' })}
                          >
                            Mark Complete
                          </button>
                        )}
                      </div>
                    ))}
                    <div className="smir-filter-grid" style={{ marginTop: '0.4rem' }}>
                      <div className="smir-field">
                        <label htmlFor={`fu-date-${record.stableId}`}>Visit Date</label>
                        <input
                          id={`fu-date-${record.stableId}`}
                          type="date"
                          value={visitDraft.date || ''}
                          onChange={(e) =>
                            setFollowUpDrafts((p) => ({
                              ...p,
                              [record.stableId]: { ...visitDraft, date: e.target.value },
                            }))
                          }
                        />
                      </div>
                      <div className="smir-field">
                        <label htmlFor={`fu-status-${record.stableId}`}>Visit Status</label>
                        <select
                          id={`fu-status-${record.stableId}`}
                          value={visitDraft.status || 'pending'}
                          onChange={(e) =>
                            setFollowUpDrafts((p) => ({
                              ...p,
                              [record.stableId]: { ...visitDraft, status: e.target.value },
                            }))
                          }
                        >
                          <option value="pending">Pending</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>
                      <div className="smir-field">
                        <label htmlFor={`fu-notes-${record.stableId}`}>Visit Notes</label>
                        <input
                          id={`fu-notes-${record.stableId}`}
                          type="text"
                          value={visitDraft.notes || ''}
                          onChange={(e) =>
                            setFollowUpDrafts((p) => ({
                              ...p,
                              [record.stableId]: { ...visitDraft, notes: e.target.value },
                            }))
                          }
                          placeholder="Verification visit summary"
                        />
                      </div>
                    </div>
                    <button type="button" className="smir-btn" onClick={() => handleAddVisit(record)}>
                      Log Follow-Up Visit
                    </button>
                  </div>

                  {/* Milestones & Relationships */}
                  <div className="smir-row" style={{ marginTop: '0.75rem' }}>
                    {DEFAULT_MILESTONES.map((m) => (
                      <span
                        key={m.id}
                        className={`smir-badge ${milestoneCompleted(record, m.id) ? 'smir-badge--official' : 'smir-badge--neutral'}`}
                      >
                        {m.stage}. {m.label}
                      </span>
                    ))}
                  </div>

                  {(record.supersedesRecordId || record.supersedingRecordId || record.amendments?.length > 0 || record.referredRecords?.length > 0) && (
                    <div className="smir-subpanel">
                      <strong>Linked Version &amp; Referral Relationships:</strong>{' '}
                      {record.supersedesRecordId && <span>Supersedes: <code>{record.supersedesRecordId}</code> · </span>}
                      {record.supersedingRecordId && <span>Superseded by: <code>{record.supersedingRecordId}</code> · </span>}
                      {record.referredRecords?.length > 0 && <span>Related: {record.referredRecords.join(', ')} · </span>}
                      {record.amendments?.length > 0 && <span>Amendments: {record.amendments.length}</span>}
                    </div>
                  )}

                  {/* Official Hand-off Channels */}
                  <div className="smir-subpanel">
                    <strong>Official Authority Channels (No Auto-Submission):</strong>
                    <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
                      {channels.map((ch) => (
                        <li key={ch.url}>
                          <a href={ch.url} target="_blank" rel="noopener noreferrer">
                            {ch.label} (leaves Civic Help Setu)
                          </a>{' '}
                          — {ch.purpose}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Record Actions & Audit History Toggle */}
                  <div className="smir-toolbar" style={{ marginTop: '0.85rem', marginBottom: 0 }}>
                    <div className="smir-row">
                      <label htmlFor={`status-select-${record.stableId}`} className="smir-sr-only">
                        Update status for {record.title}
                      </label>
                      <select
                        id={`status-select-${record.stableId}`}
                        value={record.status}
                        onChange={(e) => handleStatusTransition(record, e.target.value)}
                      >
                        {Object.values(INSPECTION_STATUSES).map((s) => (
                          <option key={s} value={s}>{STATUS_DESCRIPTIONS[s]?.label || s}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="smir-btn"
                        onClick={() => {
                          setModalError('');
                          setModalState({ mode: 'edit', record });
                        }}
                      >
                        Edit Record
                      </button>
                      <button
                        type="button"
                        className="smir-btn"
                        onClick={() => {
                          setModalError('');
                          setModalState({ mode: 'supersede', record });
                        }}
                      >
                        Supersede Version
                      </button>
                      {isCustom && (
                        <button
                          type="button"
                          className="smir-btn smir-btn--danger"
                          onClick={() => setConfirmDeleteId(record.stableId)}
                        >
                          Delete Local Draft
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      className="smir-btn"
                      aria-expanded={Boolean(expandedHistory[record.stableId])}
                      onClick={() =>
                        setExpandedHistory((prev) => ({
                          ...prev,
                          [record.stableId]: !prev[record.stableId],
                        }))
                      }
                    >
                      {expandedHistory[record.stableId] ? 'Hide Update History' : `Update History (${(record.changeHistory || []).length})`}
                    </button>
                  </div>

                  {expandedHistory[record.stableId] && (
                    <div className="smir-subpanel">
                      <strong>Chronological Update &amp; Audit History</strong>
                      <ul className="smir-timeline">
                        {(record.changeHistory || []).map((entry) => (
                          <li key={entry.id}>
                            <code>{entry.date || entry.at?.slice(0, 10)}</code> · <strong>{entry.eventType}</strong>{' '}
                            ({entry.actor || 'system'}): {entry.note}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}

      {/* TAB 2: COMMUNITY OBSERVATIONS & MODERATION */}
      {activeTab === 'community' && (
        <section id="smir-panel-community" role="tabpanel" aria-labelledby="smir-tab-community">
          <div className="smir-card smir-card--community">
            <h2>Submit Unverified Community Observation or Correction Request</h2>
            <p>
              Submissions here are screened against child identities and personal contact details, kept{' '}
              <strong>strictly separate</strong> from official inspection findings, and{' '}
              <strong>never automatically submitted</strong> to any government department.
            </p>
            {obsError && (
              <div className="smir-banner smir-banner--error" role="alert">
                {obsError}
              </div>
            )}
            {obsResult && (
              <div className="smir-banner" role="status">
                <strong>Receipt: <code>{obsResult.receiptCode}</code></strong> — {obsResult.message}
              </div>
            )}
            <form onSubmit={handleSubmitCommunityObservation}>
              <div className="smir-filter-grid">
                <div className="smir-field">
                  <label htmlFor="smir-obs-kind">Submission Type</label>
                  <select id="smir-obs-kind" value={obsKind} onChange={(e) => setObsKind(e.target.value)}>
                    <option value="community_observation">Unverified Parent / Community Observation</option>
                    <option value="correction_request">Source / Record Correction Request</option>
                  </select>
                </div>
                <div className="smir-field">
                  <label htmlFor="smir-obs-jur">Jurisdiction</label>
                  <select id="smir-obs-jur" value={obsJurisdiction} onChange={(e) => setObsJurisdiction(e.target.value)}>
                    {Object.entries(JURISDICTIONS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div className="smir-field">
                  <label htmlFor="smir-obs-loc">Locality (District / Block / Ward)</label>
                  <input
                    id="smir-obs-loc"
                    type="text"
                    value={obsLocality}
                    onChange={(e) => setObsLocality(e.target.value)}
                    placeholder="No student or home address"
                  />
                </div>
                <div className="smir-field">
                  <label htmlFor="smir-obs-target">Linked Register Record (Optional)</label>
                  <select id="smir-obs-target" value={obsTargetId} onChange={(e) => setObsTargetId(e.target.value)}>
                    <option value="">None / General Locality Observation</option>
                    {allRecords.map((r) => (
                      <option key={r.stableId} value={r.stableId}>{r.stableId} — {r.title}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="smir-field" style={{ marginBottom: '0.75rem' }}>
                <label htmlFor="smir-obs-text">Factual Observation or Correction Note (Zero child PII)</label>
                <textarea
                  id="smir-obs-text"
                  rows={3}
                  value={obsText}
                  onChange={(e) => setObsText(e.target.value)}
                  required
                  minLength={10}
                  placeholder="Describe meal hygiene, water access, or broken official source links without child names, roll numbers, or phone numbers."
                />
              </div>
              <div className="smir-field" style={{ marginBottom: '0.75rem' }}>
                <label htmlFor="smir-obs-url">Official Supporting URL (Optional, HTTPS only)</label>
                <input
                  id="smir-obs-url"
                  type="url"
                  value={obsSourceUrl}
                  onChange={(e) => setObsSourceUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
              <button type="submit" className="smir-btn smir-btn--primary">
                Submit Community Observation / Correction
              </button>
            </form>
          </div>

          <div className="smir-card">
            <h3>Community Observation Queue &amp; Moderation Pathway</h3>
            <p className="smir-stat-label">
              Moderators review unverified observations without overwriting official authority records. Server endpoints require verified Clerk Inspector/Admin metadata; local preview controls below operate on local workspace copies only.
            </p>
            {communityRecords.length === 0 ? (
              <p>No community observations currently queued.</p>
            ) : (
              communityRecords.map((rec) => (
                <div key={rec.stableId} className="smir-subpanel smir-subpanel--community">
                  <strong>{rec.title}</strong> (<code>{rec.stableId}</code>)
                  {(rec.parentObservations || []).map((obs) => (
                    <div key={obs.id} style={{ marginTop: '0.5rem' }}>
                      <div>{obs.text}</div>
                      <div className="smir-row" style={{ marginTop: '0.35rem' }}>
                        <span className="smir-badge smir-badge--community">
                          {obs.moderationStatus || 'pending_review'} (Unverified)
                        </span>
                        {canPerformRoleAction(activeRole, 'canModerateObservations') ? (
                          <>
                            <button
                              type="button"
                              className="smir-btn"
                              onClick={() => handleModerateObservation(rec, obs.id, 'corroborated_note')}
                            >
                              Mark Corroborated Note
                            </button>
                            <button
                              type="button"
                              className="smir-btn"
                              onClick={() => handleModerateObservation(rec, obs.id, 'needs_clarification')}
                            >
                              Needs Clarification
                            </button>
                          </>
                        ) : (
                          <span className="smir-stat-label">
                            Moderation requires verified Inspector/Admin role on the server.
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* TAB 3: PRIVATE EVIDENCE, REMINDERS & EXPORT */}
      {activeTab === 'evidence' && (
        <section id="smir-panel-evidence" role="tabpanel" aria-labelledby="smir-tab-evidence">
          <div className="smir-card">
            <h2>Optional Evidence Preparation Checklist &amp; Private File Check</h2>
            <p>
              <strong>Private by default:</strong> Files selected below are validated locally (JPG, PNG, WebP, PDF up to 5 MB; SVG/HTML/executables rejected), raster image EXIF metadata is stripped via canvas where supported, and raw file bytes are never uploaded or saved in browser storage.
            </p>
            <fieldset style={{ border: '1px solid var(--smir-border)', borderRadius: 8, padding: '0.75rem', marginBottom: '1rem' }}>
              <legend style={{ fontWeight: 600 }}>Preparation Checklist</legend>
              {EVIDENCE_CHECKLIST_ITEMS.map((item) => {
                const checked = checklistDone.includes(item.id);
                return (
                  <label
                    key={item.id}
                    htmlFor={`chk-${item.id}`}
                    style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', cursor: 'pointer' }}
                  >
                    <input
                      id={`chk-${item.id}`}
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = checked
                          ? checklistDone.filter((x) => x !== item.id)
                          : [...checklistDone, item.id];
                        setChecklistDone(next);
                        persistWorkspace(customRecords, userReminders, next, privateEvidence);
                      }}
                    />
                    <span>
                      <strong>{item.label}</strong>
                      <br />
                      <small className="smir-stat-label">{item.requiredNote}</small>
                    </span>
                  </label>
                );
              })}
            </fieldset>

            <div className="smir-filter-grid">
              <div className="smir-field">
                <label htmlFor="smir-ev-category">Evidence Category</label>
                <select
                  id="smir-ev-category"
                  value={evidenceCategory}
                  onChange={(e) => setEvidenceCategory(e.target.value)}
                >
                  <option value={EVIDENCE_TYPES.PHOTO_EVIDENCE}>Photo Evidence (JPG/PNG/WebP)</option>
                  <option value={EVIDENCE_TYPES.INSPECTION_REPORT}>Published Inspection Report (PDF)</option>
                  <option value={EVIDENCE_TYPES.DOCUMENT}>Supporting Document</option>
                  <option value={EVIDENCE_TYPES.VERIFICATION_CERTIFICATE}>Verification Certificate</option>
                </select>
              </div>
              <div className="smir-field">
                <label htmlFor="smir-ev-file">Attach Local Evidence File (Private Only)</label>
                <input
                  id="smir-ev-file"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleAttachEvidence}
                />
              </div>
            </div>
            {evidenceStatus && (
              <div className="smir-banner" role="status">
                {evidenceStatus}
              </div>
            )}
            {privateEvidence.length > 0 && (
              <ul style={{ paddingLeft: '1.2rem' }}>
                {privateEvidence.map((ev) => (
                  <li key={ev.id} style={{ marginBottom: '0.35rem' }}>
                    <span className="smir-badge smir-badge--private">Private</span> {ev.name} ({ev.mimeType}, {Math.round(ev.sizeBytes / 1024)} KB) —{' '}
                    {ev.metadataStripped ? 'EXIF stripped locally' : 'Verify document is PII-free'}{' '}
                    <button
                      type="button"
                      className="smir-btn"
                      onClick={() => {
                        const next = privateEvidence.filter((x) => x.id !== ev.id);
                        setPrivateEvidence(next);
                        persistWorkspace(customRecords, userReminders, checklistDone, next);
                      }}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="smir-card">
            <h3>User-Entered Follow-Up Reminders (Distinct from Official Dates)</h3>
            <p className="smir-stat-label">
              Personal reminders stay on your device and never alter official publication dates, last-verified dates, or authority corrective-action deadlines.
            </p>
            <form onSubmit={handleAddReminder} className="smir-filter-grid">
              <div className="smir-field">
                <label htmlFor="smir-rem-rec">Register Record</label>
                <select id="smir-rem-rec" value={remRecordId} onChange={(e) => setRemRecordId(e.target.value)}>
                  {allRecords.map((r) => (
                    <option key={r.stableId} value={r.stableId}>{r.stableId}</option>
                  ))}
                </select>
              </div>
              <div className="smir-field">
                <label htmlFor="smir-rem-date">Personal Reminder Date</label>
                <input id="smir-rem-date" type="date" value={remDate} onChange={(e) => setRemDate(e.target.value)} required />
              </div>
              <div className="smir-field">
                <label htmlFor="smir-rem-note">Reminder Note (Zero PII)</label>
                <input
                  id="smir-rem-note"
                  type="text"
                  value={remNote}
                  onChange={(e) => setRemNote(e.target.value)}
                  placeholder="e.g., Check if follow-up report was published"
                  required
                />
              </div>
              <div className="smir-field" style={{ justifyContent: 'flex-end' }}>
                <button type="submit" className="smir-btn smir-btn--primary">Add Personal Reminder</button>
              </div>
            </form>
            {userReminders.length > 0 && (
              <ul style={{ paddingLeft: '1.2rem' }}>
                {userReminders.map((rem) => (
                  <li key={rem.id}>
                    <span className="smir-badge smir-badge--neutral">User-Entered Reminder</span>{' '}
                    <strong>{rem.reminderDate}</strong> [{rem.recordId}]: {rem.note}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="smir-card">
            <h3>Local Storage &amp; Redacted Exports</h3>
            <label htmlFor="smir-consent" className="smir-row" style={{ marginBottom: '0.75rem', cursor: 'pointer' }}>
              <input
                id="smir-consent"
                type="checkbox"
                checked={storageConsent}
                onChange={(e) => setStorageConsent(e.target.checked)}
              />
              <span>Allow device-local persistence under <code>chs_school_meal_inspection_register_v1</code> (scoped per user)</span>
            </label>
            <div className="smir-row">
              <button type="button" className="smir-btn smir-btn--primary" onClick={handleExportText}>
                Download Redacted Summary (.txt)
              </button>
              <button type="button" className="smir-btn" onClick={handleExportJson}>
                Export JSON Backup
              </button>
              <button type="button" className="smir-btn smir-btn--danger" onClick={handleClearWorkspace}>
                Clear Local Workspace
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: AGGREGATION & AUDIT HISTORY */}
      {activeTab === 'audit' && (
        <section id="smir-panel-audit" role="tabpanel" aria-labelledby="smir-tab-audit">
          <div className="smir-card">
            <h2>Register Aggregation Breakdown</h2>
            <div className="smir-meta-grid">
              <div>
                <strong>By Status:</strong>
                <ul>
                  {Object.entries(stats.byStatus).map(([k, v]) => (
                    <li key={k}>{STATUS_DESCRIPTIONS[k]?.label || k}: {v}</li>
                  ))}
                </ul>
              </div>
              <div>
                <strong>By Record Tier:</strong>
                <ul>
                  {Object.entries(stats.byTier).map(([k, v]) => (
                    <li key={k}>{RECORD_TIER_LABELS[k] || k}: {v}</li>
                  ))}
                </ul>
              </div>
              <div>
                <strong>By Jurisdiction (%):</strong>
                <ul>
                  {Object.entries(jurisdictionDistribution).map(([k, pct]) => (
                    <li key={k}>{JURISDICTIONS[k] || k}: {pct}% ({stats.byJurisdiction[k] || 0})</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="smir-card">
            <h2>Combined Chronological Audit History</h2>
            <ul className="smir-timeline">
              {combinedAuditEntries.map((entry, idx) => (
                <li key={`${entry.stableId}-${entry.id || idx}`}>
                  <code>{entry.date || entry.at?.slice(0, 10)}</code> · <code>{entry.stableId}</code> ·{' '}
                  <strong>{entry.eventType}</strong> ({entry.actor || 'system'}): {entry.note}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {modalState && (
        <RecordFormModal
          mode={modalState.mode}
          initialRecord={modalState.record}
          formError={modalError}
          onClose={() => setModalState(null)}
          onSubmit={handleSaveModalRecord}
        />
      )}

      {confirmDeleteId && (
        <div className="smir-modal-backdrop" role="presentation">
          <div className="smir-modal" role="dialog" aria-modal="true" aria-labelledby="smir-del-title">
            <h2 id="smir-del-title">Confirm Delete Local Draft</h2>
            <p>
              Remove local custom draft <code>{confirmDeleteId}</code> from this browser? Published server records are preserved.
            </p>
            <div className="smir-row">
              <button
                type="button"
                className="smir-btn smir-btn--danger"
                onClick={() => handleDeleteCustomRecord(confirmDeleteId)}
              >
                Confirm Delete
              </button>
              <button type="button" className="smir-btn" onClick={() => setConfirmDeleteId(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
