import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AUTHORITY_TIER_LABELS,
  DATE_SOURCE_LABELS,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  FACILITY_TYPE_LABELS,
  KNOWLEDGE_LAYERS,
  KNOWLEDGE_LAYER_LABELS,
  MODERATION_STATES,
  OFFICIAL_CHANNELS,
  PLATFORM_BOUNDARIES_NOTICE,
  RECORD_STATUSES,
  RECORD_STATUS_EXPLANATIONS,
  RECORD_STATUS_LABELS,
  RECORD_TYPE_LABELS,
  RELATIONSHIP_LABELS,
  STORAGE_KEY,
  USER_JOURNEY_GUIDE,
  VALUE_KIND_LABELS,
  VALUE_KINDS,
} from './constants.js';
import { CATALOG_REFERENCE_DATE, DISCLOSURE_RECORDS, FACILITIES } from './catalog.js';
import {
  DEFAULT_FILTERS,
  createUserReminder,
  exportComplianceBundleJson,
  exportComplianceRecordsCsv,
  filterAndExplainRecords,
  getExplorerFilterOptions,
  summarizeComplianceCounts,
} from './explorerEngine.js';
import {
  buildChronologicalHistory,
  hasProhibitedPersonalData,
  redactTextForPublicView,
  validateEvidenceUpload,
} from './provenanceAndValidation.js';
import { buildComparableTimeSeries, convertCapacityUnit } from './unitAndPeriodNormalizer.js';
import {
  clearWorkspaceState,
  createEmptyWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import {
  fetchFacilityComplianceSnapshot,
  fetchModerationQueue,
  submitCommunityObservation,
  submitCorrectionRequest,
  submitModerationDecision,
} from './apiClient.js';
import { safeHttpUrl } from '../../utils/safeContent.js';
import './explorer.css';

const TABS = [
  { id: 'explorer', label: '1. Explorer & Workflow' },
  { id: 'capacity', label: '2. Capacity & Time-Series' },
  { id: 'lineage', label: '3. Notices, Lineage & Dates' },
  { id: 'evidence', label: '4. Evidence, Observations & Hand-off' },
  { id: 'moderation', label: '5. Corrections, Moderation & Exports' },
];

const SOLID_TARGET_UNITS = ['TPD', 'kg/day', 'MT/month', 'MT/year'];

function downloadText(filename, content, mimeType = 'text/plain;charset=utf-8') {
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
  setTimeout(() => URL.revokeObjectURL(url), 500);
  return true;
}

function statusClassName(status) {
  return `mswfc-badge mswfc-status-${String(status || 'published').replace(/[^a-z0-9_-]/gi, '')}`;
}

export default function MswFacilityComplianceExplorer({
  offlineOverride,
  initialTab = 'explorer',
  loadSnapshot = fetchFacilityComplianceSnapshot,
  authContext = null,
} = {}) {
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'explorer',
  );
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedFacilityId, setSelectedFacilityId] = useState(FACILITIES[0].id);
  const [selectedRecordId, setSelectedRecordId] = useState(DISCLOSURE_RECORDS[0].id);
  const [targetSolidUnit, setTargetSolidUnit] = useState('TPD');

  const isOffline =
    typeof offlineOverride === 'boolean'
      ? offlineOverride
      : typeof navigator !== 'undefined' && navigator.onLine === false;

  const [facilities, setFacilities] = useState(FACILITIES);
  const [records, setRecords] = useState(DISCLOSURE_RECORDS);
  const [suppressedPendingCount, setSuppressedPendingCount] = useState(null);
  const [loading, setLoading] = useState(Boolean(loadSnapshot && !isOffline));
  const [errorMessage, setErrorMessage] = useState('');
  const [partialDataNotice, setPartialDataNotice] = useState('');
  const [announcement, setAnnouncement] = useState('');

  // Consent-gated local persistence state
  const [workspaceState, setWorkspaceState] = useState(() => loadWorkspaceState());

  // Evidence upload state
  const [uploadResult, setUploadResult] = useState({ errors: [], message: '' });
  const [exifConfirmed, setExifConfirmed] = useState(false);

  // Reminder form state
  const [reminderDate, setReminderDate] = useState('2027-01-15');
  const [reminderNote, setReminderNote] = useState('');
  const [reminderStatus, setReminderStatus] = useState({ error: '', ok: '' });

  // Community observation form state
  const [obsCategory, setObsCategory] = useState('odour_or_emission');
  const [obsDate, setObsDate] = useState(DEFAULT_REFERENCE_DATE);
  const [obsSummary, setObsSummary] = useState('');
  const [obsConsent, setObsConsent] = useState(false);
  const [obsStatus, setObsStatus] = useState({ error: '', ok: '' });

  // Correction request form state
  const [corrField, setCorrField] = useState('capacity_value');
  const [corrProposed, setCorrProposed] = useState('');
  const [corrSourceUrl, setCorrSourceUrl] = useState('');
  const [corrRationale, setCorrRationale] = useState('');
  const [corrStatus, setCorrStatus] = useState({ error: '', ok: '' });

  // Moderation queue state (server-gated)
  const [moderationData, setModerationData] = useState(null);
  const [moderationFeedback, setModerationFeedback] = useState('');

  const tabRefs = useRef([]);

  const applySnapshotPayload = useCallback((data) => {
    if (Array.isArray(data?.facilities) && data.facilities.length > 0) {
      setFacilities(data.facilities);
    }
    if (Array.isArray(data?.records) && data.records.length > 0) {
      const merged = [
        ...data.records,
        ...DISCLOSURE_RECORDS.filter((r) => r.knowledgeLayer === KNOWLEDGE_LAYERS.COMMUNITY),
        ...(Array.isArray(data.publishedCommunityObservations)
          ? data.publishedCommunityObservations.map((obs) => ({
              ...obs,
              version: 1,
              title: `Unverified Community Observation (${obs.category})`,
              recordType: 'environmental_monitoring',
              status: RECORD_STATUSES.UNVERIFIED,
              jurisdiction:
                FACILITIES.find((f) => f.id === obs.facilityId)?.jurisdiction || {},
              responsibleAuthority: { name: 'Resident Observation (Unverified)' },
              publicationDate: obs.observedDate,
              lastVerifiedDate: obs.observedDate,
              metrics: [],
              relationships: [],
            }))
          : []),
      ];
      setRecords(merged);
      setPartialDataNotice('');
    } else {
      setPartialDataNotice(
        'Live API returned partial or empty dataset; showing bundled reference disclosures.',
      );
    }
    setSuppressedPendingCount(data?.suppressedPendingObservationCount ?? null);
  }, []);

  const refreshFromServer = useCallback(async () => {
    if (isOffline || !loadSnapshot) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMessage('');
    try {
      const data = await loadSnapshot();
      applySnapshotPayload(data);
    } catch {
      setPartialDataNotice(
        'Live API snapshot unavailable; operating in partial-data fallback mode with bundled reference records.',
      );
    } finally {
      setLoading(false);
    }
  }, [applySnapshotPayload, isOffline, loadSnapshot]);

  useEffect(() => {
    if (isOffline || !loadSnapshot) return undefined;
    let cancelled = false;
    loadSnapshot()
      .then((data) => {
        if (!cancelled) applySnapshotPayload(data);
      })
      .catch(() => {
        if (!cancelled) {
          setPartialDataNotice(
            'Live API snapshot unavailable; operating in partial-data fallback mode with bundled reference records.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applySnapshotPayload, isOffline, loadSnapshot]);

  const persistIfConsented = useCallback((nextState) => {
    setWorkspaceState(nextState);
    if (nextState.consentGranted) {
      saveWorkspaceState(nextState);
    } else {
      clearWorkspaceState();
    }
  }, []);

  const allDisplayRecords = useMemo(() => {
    const localObsRecords = (workspaceState.localObservations || []).map((obs) => ({
      ...obs,
      version: 1,
      knowledgeLayer: KNOWLEDGE_LAYERS.COMMUNITY,
      verifiedOfficial: false,
      status: RECORD_STATUSES.UNVERIFIED,
    }));
    return [...records, ...localObsRecords];
  }, [records, workspaceState.localObservations]);

  const filterOptions = useMemo(
    () => getExplorerFilterOptions(allDisplayRecords, facilities),
    [allDisplayRecords, facilities],
  );

  const filteredRecords = useMemo(
    () =>
      filterAndExplainRecords(allDisplayRecords, filters, {
        facilities,
        referenceDate: CATALOG_REFERENCE_DATE,
      }),
    [allDisplayRecords, filters, facilities],
  );

  const summaryCounts = useMemo(
    () => summarizeComplianceCounts(filteredRecords),
    [filteredRecords],
  );

  const selectedFacility = useMemo(
    () => facilities.find((f) => f.id === selectedFacilityId) || facilities[0],
    [facilities, selectedFacilityId],
  );

  const selectedRecord = useMemo(
    () =>
      allDisplayRecords.find((r) => r.id === selectedRecordId) ||
      filteredRecords[0] ||
      allDisplayRecords[0],
    [allDisplayRecords, filteredRecords, selectedRecordId],
  );

  const facilityRecords = useMemo(
    () => allDisplayRecords.filter((r) => r.facilityId === selectedFacility?.id),
    [allDisplayRecords, selectedFacility],
  );

  const facilitySolidTimeSeries = useMemo(() => {
    const solidMetrics = [];
    for (const rec of facilityRecords) {
      if (rec.knowledgeLayer !== KNOWLEDGE_LAYERS.OFFICIAL) continue;
      for (const m of rec.metrics || []) {
        if (['TPD', 'kg/day', 'MT/month', 'MT/year', 'TPA'].includes(m.unit)) {
          solidMetrics.push({
            ...m,
            sourceMetadata: {
              recordId: rec.id,
              sourceUrl: rec.sourceUrl,
              authority: rec.responsibleAuthority?.name,
              publicationDate: rec.publicationDate,
              lastVerifiedDate: rec.lastVerifiedDate,
              status: rec.status,
            },
          });
        }
      }
    }
    return buildComparableTimeSeries(solidMetrics, { targetUnit: targetSolidUnit });
  }, [facilityRecords, targetSolidUnit]);

  const facilityMonitoringMetrics = useMemo(() => {
    const list = [];
    for (const rec of facilityRecords) {
      if (rec.knowledgeLayer !== KNOWLEDGE_LAYERS.OFFICIAL) continue;
      for (const m of rec.metrics || []) {
        if (!['TPD', 'kg/day', 'MT/month', 'MT/year', 'TPA'].includes(m.unit)) {
          const normalized = convertCapacityUnit({
            value: m.value,
            fromUnit: m.unit,
            reportingPeriod: m.reportingPeriod,
          });
          list.push({
            ...m,
            normalized: normalized.ok ? normalized : null,
            sourceUrl: rec.sourceUrl,
            lastVerifiedDate: rec.lastVerifiedDate,
            authority: rec.responsibleAuthority?.name,
          });
        }
      }
    }
    return list;
  }, [facilityRecords]);

  const chronologicalHistory = useMemo(
    () => buildChronologicalHistory(selectedRecord, allDisplayRecords),
    [selectedRecord, allDisplayRecords],
  );

  const handleTabKeyDown = (event, idx) => {
    let nextIdx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TABS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setAnnouncement('All explorer filters cleared.');
  };

  const handleToggleChecklist = (itemId) => {
    const exists = workspaceState.checkedChecklistIds.includes(itemId);
    const checkedChecklistIds = exists
      ? workspaceState.checkedChecklistIds.filter((id) => id !== itemId)
      : [...workspaceState.checkedChecklistIds, itemId];
    persistIfConsented({ ...workspaceState, checkedChecklistIds });
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    let bytesPrefix = null;
    try {
      if (typeof file.slice === 'function') {
        const buf = await file.slice(0, 8).arrayBuffer();
        bytesPrefix = new Uint8Array(buf);
      }
    } catch {
      bytesPrefix = null;
    }

    const validation = validateEvidenceUpload({
      name: file.name,
      type: file.type,
      size: file.size,
      bytesPrefix,
      exifStrippedConfirmed: exifConfirmed,
    });

    if (!validation.valid) {
      setUploadResult({ errors: validation.errors, message: '' });
      return;
    }

    const next = {
      ...workspaceState,
      evidenceMetadata: [...workspaceState.evidenceMetadata, validation.sanitizedMetadata],
    };
    try {
      persistIfConsented(next);
      setUploadResult({
        errors: [],
        message: `Validated "${validation.sanitizedMetadata.fileName}" (${validation.sanitizedMetadata.sizeBytes} bytes). Kept private locally; zero raw bytes stored.`,
      });
    } catch (err) {
      setUploadResult({ errors: [err.message], message: '' });
    }
  };

  const handleAddReminder = (event) => {
    event.preventDefault();
    setReminderStatus({ error: '', ok: '' });
    try {
      const rem = createUserReminder({
        facilityId: selectedFacility.id,
        facilityName: selectedFacility.name,
        reminderDate,
        note: reminderNote,
      });
      persistIfConsented({
        ...workspaceState,
        reminders: [...workspaceState.reminders, rem],
      });
      setReminderNote('');
      setReminderStatus({
        error: '',
        ok: `Saved local reminder for ${rem.reminderDate} (explicitly labelled as user-entered, not an official deadline).`,
      });
    } catch (err) {
      setReminderStatus({ error: err.message, ok: '' });
    }
  };

  const handleSubmitObservation = async (event) => {
    event.preventDefault();
    setObsStatus({ error: '', ok: '' });
    if (!obsConsent) {
      setObsStatus({
        error: 'Confirm that this is an unverified observation and not an official government complaint.',
        ok: '',
      });
      return;
    }
    if (hasProhibitedPersonalData(obsSummary)) {
      setObsStatus({
        error: 'Observation blocked: remove Aadhaar, PAN, phone numbers, email addresses, or credentials.',
        ok: '',
      });
      return;
    }
    const cleanSummary = redactTextForPublicView(obsSummary, { max: 800, multiline: false });
    if (cleanSummary.length < 10) {
      setObsStatus({ error: 'Provide at least 10 characters describing what was observed.', ok: '' });
      return;
    }

    const latestEvidence = workspaceState.evidenceMetadata[workspaceState.evidenceMetadata.length - 1];
    const draftEntry = {
      id: `local-obs-${Date.now().toString(36)}`,
      facilityId: selectedFacility.id,
      title: `Unverified Community Observation (${obsCategory})`,
      recordType: 'environmental_monitoring',
      status: RECORD_STATUSES.UNVERIFIED,
      knowledgeLayer: KNOWLEDGE_LAYERS.COMMUNITY,
      verifiedOfficial: false,
      jurisdiction: selectedFacility.jurisdiction,
      responsibleAuthority: { name: 'Resident Observation (Unverified — Kept Separate)' },
      sourceUrl: '',
      publicationDate: obsDate,
      lastVerifiedDate: obsDate,
      dateSource: 'user_entered_reminder_date',
      summary: cleanSummary,
      metrics: [],
      relationships: [],
    };

    try {
      if (!isOffline) {
        const res = await submitCommunityObservation({
          consent: true,
          facilityId: selectedFacility.id,
          category: obsCategory,
          observedDate: obsDate,
          summary: cleanSummary,
          evidenceFile: latestEvidence
            ? {
                name: latestEvidence.fileName,
                type: latestEvidence.mimeType,
                size: latestEvidence.sizeBytes,
                exifStrippedConfirmed: latestEvidence.exifStrippedConfirmed,
              }
            : undefined,
        });
        setObsStatus({
          error: '',
          ok: `${res.message} Receipt: ${res.observation?.id || 'saved'}.`,
        });
      } else {
        setObsStatus({
          error: '',
          ok: 'Saved locally as an unverified observation draft while offline. Civic Help Setu has NOT submitted an official complaint.',
        });
      }
      persistIfConsented({
        ...workspaceState,
        localObservations: [...workspaceState.localObservations, draftEntry],
      });
      setObsSummary('');
    } catch (err) {
      setObsStatus({ error: err.message, ok: '' });
    }
  };

  const handleSubmitCorrection = async (event) => {
    event.preventDefault();
    setCorrStatus({ error: '', ok: '' });
    if (hasProhibitedPersonalData({ corrProposed, corrRationale })) {
      setCorrStatus({ error: 'Correction request rejected: remove personal identifiers or credentials.', ok: '' });
      return;
    }
    if (corrSourceUrl && !safeHttpUrl(corrSourceUrl).startsWith('https://')) {
      setCorrStatus({ error: 'Source URL must begin with https:// when provided.', ok: '' });
      return;
    }
    const cleanRationale = redactTextForPublicView(corrRationale, { max: 800, multiline: false });
    if (cleanRationale.length < 10) {
      setCorrStatus({ error: 'Enter at least 10 characters explaining the factual discrepancy.', ok: '' });
      return;
    }

    try {
      let receipt = `LOCAL-COR-${Date.now().toString(36).toUpperCase()}`;
      if (!isOffline) {
        const res = await submitCorrectionRequest({
          recordId: selectedRecord.id,
          field: corrField,
          proposedValue: redactTextForPublicView(corrProposed, { max: 250, multiline: false }),
          sourceUrl: corrSourceUrl.trim() || undefined,
          rationale: cleanRationale,
        });
        receipt = res.correction?.id || receipt;
      }
      persistIfConsented({
        ...workspaceState,
        localCorrections: [
          ...workspaceState.localCorrections,
          {
            id: receipt,
            recordId: selectedRecord.id,
            field: corrField,
            rationale: cleanRationale,
            moderationState: MODERATION_STATES.PENDING_REVIEW,
            submittedAt: new Date().toISOString().slice(0, 10),
          },
        ],
      });
      setCorrProposed('');
      setCorrRationale('');
      setCorrStatus({
        error: '',
        ok: `Correction queued (${receipt}) for moderator verification. Official records remain unchanged until verified.`,
      });
    } catch (err) {
      setCorrStatus({ error: err.message, ok: '' });
    }
  };

  const handleLoadModerationQueue = async () => {
    setModerationFeedback('');
    try {
      const token = authContext?.getSessionToken ? await authContext.getSessionToken() : '';
      const payload = await fetchModerationQueue(token);
      setModerationData(payload);
      setModerationFeedback('Loaded server-verified moderation queue.');
    } catch (err) {
      setModerationFeedback(`Access denied or unavailable: ${err.message}`);
    }
  };

  const handleDecision = async (targetId, targetKind, nextStatus, expectedRevision) => {
    setModerationFeedback('');
    try {
      const token = authContext?.getSessionToken ? await authContext.getSessionToken() : '';
      const res = await submitModerationDecision(
        { targetId, targetKind, nextStatus, expectedRevision, note: `Reviewed via explorer (${nextStatus})` },
        token,
      );
      setModerationFeedback(`Updated ${targetId} -> ${res.item.moderationState} (rev ${res.item.revision}).`);
      await handleLoadModerationQueue();
    } catch (err) {
      setModerationFeedback(`Decision blocked: ${err.message}`);
    }
  };

  const handleToggleConsent = (checked) => {
    const next = { ...workspaceState, consentGranted: checked };
    persistIfConsented(next);
    setAnnouncement(
      checked
        ? `Local browser persistence enabled under ${STORAGE_KEY}.`
        : 'Local persistence disabled and saved browser drafts cleared.',
    );
  };

  const handleClearLocalData = () => {
    clearWorkspaceState();
    setWorkspaceState(createEmptyWorkspaceState());
    setUploadResult({ errors: [], message: '' });
    setAnnouncement('Cleared all local checklist, reminder, and draft data.');
  };

  const checklistPercent = Math.round(
    (workspaceState.checkedChecklistIds.length / EVIDENCE_CHECKLIST_ITEMS.length) * 100,
  );

  return (
    <main className="mswfc-page" aria-labelledby="mswfc-heading">
      <nav className="mswfc-breadcrumb" aria-label="Breadcrumb">
        <Link to="/services">Services Directory</Link>
        <span aria-hidden="true"> / </span>
        <Link to="/learn">Learning &amp; Public Explorers</Link>
        <span aria-hidden="true"> / </span>
        <span aria-current="page">MSW Facility Compliance Explorer</span>
      </nav>

      <header className="mswfc-hero">
        <div className="mswfc-eyebrow">Municipal Solid Waste Processing · Public Compliance Disclosure</div>
        <h1 id="mswfc-heading">
          Public Municipal Solid Waste Processing Facility Compliance Disclosure Explorer
        </h1>
        <p className="mswfc-subtitle">
          Compare disclosed processing capacity (normalised across TPD, kg/day, MT/month, and TPA),
          operating notices, environmental monitoring, and corrective action history with dated
          primary sources. Planned capacity and measured values remain strictly separate, and missing
          disclosures are never treated as violations.
        </p>
        <div className="mswfc-boundary-banner" role="note">
          <strong>Scope &amp; Non-Government Boundary:</strong> {PLATFORM_BOUNDARIES_NOTICE}
        </div>
      </header>

      {/* Live status & recovery banners */}
      {isOffline && (
        <div className="mswfc-alert mswfc-alert-warning" role="alert">
          <strong>Offline mode active:</strong> Network connectivity is offline. Bundled reference
          disclosures and your local consent-gated notes remain readable, while server moderation
          and live sync wait until you reconnect.
        </div>
      )}
      {partialDataNotice && !isOffline && (
        <div className="mswfc-alert mswfc-alert-info" role="status">
          <strong>Partial-data mode:</strong> {partialDataNotice}{' '}
          <button type="button" className="mswfc-btn-inline" onClick={refreshFromServer}>
            Retry live snapshot
          </button>
        </div>
      )}
      {errorMessage && (
        <div className="mswfc-alert mswfc-alert-danger" role="alert">
          <strong>Error loading disclosures:</strong> {errorMessage}{' '}
          <button type="button" className="mswfc-btn-inline" onClick={refreshFromServer}>
            Retry
          </button>
        </div>
      )}
      {loading && (
        <div className="mswfc-alert mswfc-alert-info" role="status" aria-live="polite">
          Loading municipal waste facility disclosures and source metadata...
        </div>
      )}

      <p className="mswfc-sr-only" role="status" aria-live="polite">
        {announcement || `Showing ${filteredRecords.length} of ${allDisplayRecords.length} records.`}
      </p>

      {/* Accessible Tab Navigation */}
      <div className="mswfc-tabs" role="tablist" aria-label="Compliance explorer workflow sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className={`mswfc-tab ${activeTab === tab.id ? 'is-active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Explorer & Workflow */}
      <section
        id="panel-explorer"
        role="tabpanel"
        aria-labelledby="tab-explorer"
        hidden={activeTab !== 'explorer'}
        className="mswfc-panel"
      >
        <details className="mswfc-workflow-guide">
          <summary>User journey, permissions, completion states, and recovery paths</summary>
          <div className="mswfc-guide-grid">
            <div>
              <h3>Intended Users</h3>
              <ul>
                {USER_JOURNEY_GUIDE.intendedUsers.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <h3>Entry Points</h3>
              <ul>
                {USER_JOURNEY_GUIDE.entryPoints.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Permissions</h3>
              <ul>
                {USER_JOURNEY_GUIDE.permissions.map((perm) => (
                  <li key={perm.role}>
                    <strong>{perm.role}:</strong> {perm.allowed}
                  </li>
                ))}
              </ul>
              <h3>Recovery Paths</h3>
              <ul>
                {USER_JOURNEY_GUIDE.recoveryPaths.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </details>

        {/* Summary KPI Strip */}
        <div className="mswfc-kpi-grid" aria-label="Filtered record summary counts">
          <div className="mswfc-kpi">
            <span>Official Disclosures</span>
            <strong>{summaryCounts.officialCount}</strong>
          </div>
          <div className="mswfc-kpi">
            <span>Explanatory Guidance</span>
            <strong>{summaryCounts.guidanceCount}</strong>
          </div>
          <div className="mswfc-kpi">
            <span>Unverified Observations</span>
            <strong>{summaryCounts.communityCount}</strong>
          </div>
          <div className="mswfc-kpi">
            <span>Missing Disclosures (Not Violations)</span>
            <strong>{summaryCounts.missingDisclosureCount}</strong>
          </div>
          <div className="mswfc-kpi">
            <span>Conflicting / Stale</span>
            <strong>{summaryCounts.conflictingCount + summaryCounts.staleCount}</strong>
          </div>
        </div>

        {suppressedPendingCount !== null && (
          <p className="mswfc-muted">
            Aggregate unverified observations currently awaiting review: {suppressedPendingCount} (raw
            unverified reports are suppressed below threshold and never merged into official totals).
          </p>
        )}

        {/* Search & Combined Filters */}
        <div className="mswfc-filters" aria-label="Search and filter disclosures">
          <div className="mswfc-filter-field mswfc-filter-search">
            <label htmlFor="mswfc-search">Search plain language or official terms</label>
            <input
              id="mswfc-search"
              type="search"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder='Try "bad smell", "leachate", "CTO", "Form II", "missing disclosure"'
            />
          </div>

          <div className="mswfc-filter-field">
            <label htmlFor="mswfc-jurisdiction">Jurisdiction (State)</label>
            <select
              id="mswfc-jurisdiction"
              value={filters.jurisdiction}
              onChange={(e) => setFilters((f) => ({ ...f, jurisdiction: e.target.value }))}
            >
              <option value="all">All jurisdictions</option>
              {filterOptions.states.map((state) => (
                <option key={state} value={state}>{state}</option>
              ))}
            </select>
          </div>

          <div className="mswfc-filter-field">
            <label htmlFor="mswfc-locality">Locality</label>
            <select
              id="mswfc-locality"
              value={filters.locality}
              onChange={(e) => setFilters((f) => ({ ...f, locality: e.target.value }))}
            >
              <option value="all">All localities</option>
              {filterOptions.localities.map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          </div>

          <div className="mswfc-filter-field">
            <label htmlFor="mswfc-authority">Responsible Authority</label>
            <select
              id="mswfc-authority"
              value={filters.authority}
              onChange={(e) => setFilters((f) => ({ ...f, authority: e.target.value }))}
            >
              <option value="all">All authorities</option>
              {filterOptions.authorities.map((auth) => (
                <option key={auth} value={auth}>{auth}</option>
              ))}
            </select>
          </div>

          <div className="mswfc-filter-field">
            <label htmlFor="mswfc-type">Record Type</label>
            <select
              id="mswfc-type"
              value={filters.recordType}
              onChange={(e) => setFilters((f) => ({ ...f, recordType: e.target.value }))}
            >
              <option value="all">All record types</option>
              {filterOptions.recordTypes.map((rt) => (
                <option key={rt} value={rt}>{RECORD_TYPE_LABELS[rt] || rt}</option>
              ))}
            </select>
          </div>

          <div className="mswfc-filter-field">
            <label htmlFor="mswfc-status">Status</label>
            <select
              id="mswfc-status"
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
            >
              <option value="all">All statuses</option>
              {Object.entries(RECORD_STATUS_LABELS).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </div>

          <div className="mswfc-filter-field">
            <label htmlFor="mswfc-layer">Information Layer</label>
            <select
              id="mswfc-layer"
              value={filters.knowledgeLayer}
              onChange={(e) => setFilters((f) => ({ ...f, knowledgeLayer: e.target.value }))}
            >
              <option value="all">All layers (clearly labelled)</option>
              {Object.entries(KNOWLEDGE_LAYER_LABELS).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </div>

          <div className="mswfc-filter-field">
            <label htmlFor="mswfc-date-from">From Date</label>
            <input
              id="mswfc-date-from"
              type="date"
              value={filters.dateFrom}
              onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
            />
          </div>

          <div className="mswfc-filter-field">
            <label htmlFor="mswfc-date-to">To Date</label>
            <input
              id="mswfc-date-to"
              type="date"
              value={filters.dateTo}
              onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
            />
          </div>

          <div className="mswfc-filter-field">
            <label htmlFor="mswfc-sort">Sort Results</label>
            <select
              id="mswfc-sort"
              value={filters.sortBy}
              onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value }))}
            >
              <option value="newest_published">Newest Publication Date</option>
              <option value="last_verified">Most Recently Verified</option>
              <option value="staleness_priority">Conflicts / Stale / Missing First</option>
              <option value="facility_name_az">Facility Name (A–Z)</option>
            </select>
          </div>
        </div>

        <div className="mswfc-toolbar-meta">
          <div className="mswfc-checkbox-row">
            <label>
              <input
                type="checkbox"
                checked={filters.onlyConflicts}
                onChange={(e) => setFilters((f) => ({ ...f, onlyConflicts: e.target.checked }))}
              />
              Only conflicting disclosures
            </label>
            <label>
              <input
                type="checkbox"
                checked={filters.onlyMissingDisclosures}
                onChange={(e) => setFilters((f) => ({ ...f, onlyMissingDisclosures: e.target.checked }))}
              />
              Only missing disclosures
            </label>
          </div>
          <div className="mswfc-count-actions">
            <span>
              <strong>{filteredRecords.length}</strong> of {allDisplayRecords.length} records
            </span>
            <button type="button" className="mswfc-btn-secondary" onClick={resetFilters}>
              Reset all filters
            </button>
          </div>
        </div>

        {/* Empty State */}
        {filteredRecords.length === 0 ? (
          <div className="mswfc-empty" role="region" aria-label="No matching records">
            <h2>No facility compliance disclosures matched your filters</h2>
            <p>
              Try removing a date constraint, switching information layer back to All, or resetting
              all filters. Remember: missing disclosures are recorded explicitly when an official
              period was checked and unpublished.
            </p>
            <button type="button" className="mswfc-btn-primary" onClick={resetFilters}>
              Reset all filters
            </button>
          </div>
        ) : (
          <div className="mswfc-card-list">
            {filteredRecords.map((rec) => {
              const statusExplain = RECORD_STATUS_EXPLANATIONS[rec.effectiveStatus] || {
                plain: rec.freshness?.reason || '',
                nextAction: 'Inspect source details.',
              };
              const safeUrl = safeHttpUrl(rec.sourceUrl);
              return (
                <article key={rec.id} className="mswfc-card">
                  <div className="mswfc-card-head">
                    <div className="mswfc-badges">
                      <span className={`mswfc-layer mswfc-layer-${rec.knowledgeLayer}`}>
                        {KNOWLEDGE_LAYER_LABELS[rec.knowledgeLayer]}
                      </span>
                      <span className={statusClassName(rec.effectiveStatus)}>
                        {RECORD_STATUS_LABELS[rec.effectiveStatus] || rec.effectiveStatus}
                      </span>
                      <span className="mswfc-badge mswfc-badge-neutral">
                        v{rec.version} · {RECORD_TYPE_LABELS[rec.recordType] || rec.recordType}
                      </span>
                    </div>
                    <span className="mswfc-record-id">ID: {rec.id}</span>
                  </div>

                  <h3>{rec.title}</h3>
                  <p className="mswfc-card-facility">
                    <strong>Facility:</strong> {rec.facility?.name || rec.facilityId} ·{' '}
                    <strong>Jurisdiction:</strong> {rec.jurisdiction?.state} /{' '}
                    {rec.jurisdiction?.ulbName} ({rec.jurisdiction?.locality || 'General'})
                  </p>
                  <p>{rec.summary}</p>

                  {rec.hasConflict && rec.conflictSummary && (
                    <div className="mswfc-conflict-box" role="note">
                      <strong>Source Conflict Noted:</strong> {rec.conflictSummary}
                    </div>
                  )}

                  <div className="mswfc-meta-grid">
                    <div>
                      <strong>Responsible Authority:</strong>{' '}
                      {rec.responsibleAuthority?.name}{' '}
                      {rec.responsibleAuthority?.tier
                        ? `(${AUTHORITY_TIER_LABELS[rec.responsibleAuthority.tier] || rec.responsibleAuthority.tier})`
                        : ''}
                    </div>
                    <div>
                      <strong>Dates &amp; Provenance:</strong> Published{' '}
                      {rec.publicationDate || 'Not listed'} · Last verified{' '}
                      {rec.lastVerifiedDate || 'Unverified'}{' '}
                      <small>({DATE_SOURCE_LABELS[rec.dateSource] || 'Dated Record'})</small>
                    </div>
                    <div>
                      <strong>Why it matched:</strong> {rec.matchReasons.join(' | ')}
                    </div>
                    <div>
                      <strong>State in plain language:</strong> {statusExplain.plain}{' '}
                      <em>Next action: {statusExplain.nextAction}</em>
                    </div>
                  </div>

                  <div className="mswfc-card-actions">
                    {safeUrl ? (
                      <a href={safeUrl} target="_blank" rel="noreferrer noopener" className="mswfc-link">
                        Open primary source ({new URL(safeUrl).hostname})
                      </a>
                    ) : (
                      <span className="mswfc-muted">No primary government source URL (unverified observation)</span>
                    )}
                    <button
                      type="button"
                      className="mswfc-btn-secondary"
                      onClick={() => {
                        setSelectedFacilityId(rec.facilityId);
                        setSelectedRecordId(rec.id);
                        setActiveTab('capacity');
                      }}
                    >
                      Inspect capacity &amp; time-series
                    </button>
                    <button
                      type="button"
                      className="mswfc-btn-secondary"
                      onClick={() => {
                        setSelectedFacilityId(rec.facilityId);
                        setSelectedRecordId(rec.id);
                        setActiveTab('lineage');
                      }}
                    >
                      View lineage &amp; versions
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* TAB 2: Capacity & Time-Series */}
      <section
        id="panel-capacity"
        role="tabpanel"
        aria-labelledby="tab-capacity"
        hidden={activeTab !== 'capacity'}
        className="mswfc-panel"
      >
        <h2>Normalized Capacity, Planned vs Measured Values &amp; Time-Series Comparability</h2>
        <p className="mswfc-muted">
          Units (TPD, kg/day, MT/month, TPA) are normalised using exact reporting-period day lengths
          (e.g. 28 days in Feb 2026 vs 30 days in Nov 2026). Planned/authorized limits and measured
          quantities remain strictly separate; missing reporting periods never convert to zero or violations.
        </p>

        <div className="mswfc-controls-row">
          <div className="mswfc-filter-field">
            <label htmlFor="mswfc-cap-facility">Facility</label>
            <select
              id="mswfc-cap-facility"
              value={selectedFacility?.id || ''}
              onChange={(e) => setSelectedFacilityId(e.target.value)}
            >
              {facilities.map((fac) => (
                <option key={fac.id} value={fac.id}>
                  {fac.name} ({fac.jurisdiction.state})
                </option>
              ))}
            </select>
          </div>
          <div className="mswfc-filter-field">
            <label htmlFor="mswfc-cap-unit">Normalize Solid Waste Units To</label>
            <select
              id="mswfc-cap-unit"
              value={targetSolidUnit}
              onChange={(e) => setTargetSolidUnit(e.target.value)}
            >
              {SOLID_TARGET_UNITS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mswfc-facility-summary">
          <strong>{selectedFacility.name}</strong> ({FACILITY_TYPE_LABELS[selectedFacility.facilityType]}) · Code{' '}
          <code>{selectedFacility.facilityCode}</code>
          <p className="mswfc-muted">{selectedFacility.scopeNote}</p>
        </div>

        {facilitySolidTimeSeries.comparabilityWarnings.length > 0 && (
          <div className="mswfc-alert mswfc-alert-info" role="note">
            <strong>Time-Series Comparability Caveats:</strong>
            <ul>
              {facilitySolidTimeSeries.comparabilityWarnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mswfc-table-wrap">
          <table className="mswfc-table">
            <caption>
              Planned vs Measured Solid Waste Capacity &amp; Throughput (Normalised to {targetSolidUnit})
            </caption>
            <thead>
              <tr>
                <th>Reporting Period</th>
                <th>{VALUE_KIND_LABELS[VALUE_KINDS.PLANNED]}</th>
                <th>{VALUE_KIND_LABELS[VALUE_KINDS.MEASURED]}</th>
                <th>Comparison (Neutral)</th>
                <th>Source Metadata</th>
              </tr>
            </thead>
            <tbody>
              {facilitySolidTimeSeries.periodComparisonRows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No solid-waste capacity disclosures indexed for this facility yet.</td>
                </tr>
              ) : (
                facilitySolidTimeSeries.periodComparisonRows.map((row) => (
                  <tr key={row.periodId}>
                    <td>
                      <strong>{row.periodId}</strong>
                      <br />
                      <small>
                        {row.reportingPeriod.startDate} to {row.reportingPeriod.endDate} (
                        {row.reportingPeriod.daysInPeriod}d · {row.reportingPeriod.cadence})
                      </small>
                    </td>
                    <td>
                      {row.planned ? (
                        <div>
                          <strong>
                            {row.planned.normalizedValue} {row.planned.normalizedUnit}
                          </strong>
                          <br />
                          <small>
                            Raw: {row.planned.rawValue} {row.planned.rawUnit} ({row.planned.conversionBasis})
                          </small>
                        </div>
                      ) : (
                        <span className="mswfc-muted">Not disclosed for period</span>
                      )}
                    </td>
                    <td>
                      {row.measured && !row.measured.isMissingDisclosure ? (
                        <div>
                          <strong>
                            {row.measured.normalizedValue} {row.measured.normalizedUnit}
                          </strong>
                          <br />
                          <small>
                            Raw: {row.measured.rawValue} {row.measured.rawUnit} ({row.measured.conversionBasis})
                          </small>
                        </div>
                      ) : (
                        <span className="mswfc-badge mswfc-status-missing_disclosure">
                          Missing Disclosure (Not a Violation)
                        </span>
                      )}
                    </td>
                    <td>
                      {row.utilizationPct !== null ? (
                        <span>
                          {row.utilizationPct}% of planned capacity ({row.deltaNormalized >= 0 ? '+' : ''}
                          {row.deltaNormalized} {targetSolidUnit})
                        </span>
                      ) : (
                        <span className="mswfc-muted">
                          Comparison suppressed (missing value; not treated as breach)
                        </span>
                      )}
                    </td>
                    <td>
                      <small>
                        {row.measured?.sourceMetadata?.authority || row.planned?.sourceMetadata?.authority || 'Authority'}
                        <br />
                        Verified: {row.measured?.sourceMetadata?.lastVerifiedDate || row.planned?.sourceMetadata?.lastVerifiedDate || 'N/A'}
                      </small>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {facilityMonitoringMetrics.length > 0 && (
          <div className="mswfc-subpanel">
            <h3>Environmental Monitoring &amp; Energy Recovery Readings (Separate Dimensions)</h3>
            <ul className="mswfc-list">
              {facilityMonitoringMetrics.map((m) => (
                <li key={m.id}>
                  <strong>{m.metric}</strong> [{VALUE_KIND_LABELS[m.valueKind]}] —{' '}
                  {m.value === null
                    ? 'Missing Disclosure (not treated as violation)'
                    : `${m.value} ${m.unit} (normalised: ${m.normalized?.normalizedValue ?? m.value} ${m.normalized?.normalizedUnit ?? m.unit})`}{' '}
                  · Period: {m.reportingPeriod} · Authority: {m.authority}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* TAB 3: Notices, Lineage & Dates */}
      <section
        id="panel-lineage"
        role="tabpanel"
        aria-labelledby="tab-lineage"
        hidden={activeTab !== 'lineage'}
        className="mswfc-panel"
      >
        <h2>Versioned Record Lineage, Amendments, Referrals &amp; Official vs User Dates</h2>
        <div className="mswfc-controls-row">
          <div className="mswfc-filter-field">
            <label htmlFor="mswfc-lineage-rec">Select Disclosure Record</label>
            <select
              id="mswfc-lineage-rec"
              value={selectedRecord?.id || ''}
              onChange={(e) => setSelectedRecordId(e.target.value)}
            >
              {allDisplayRecords.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  {rec.id} — {rec.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedRecord && (
          <div className="mswfc-lineage-card">
            <h3>{selectedRecord.title}</h3>
            <p>
              <strong>Status:</strong> {RECORD_STATUS_LABELS[selectedRecord.status] || selectedRecord.status} ·{' '}
              <strong>Official Publication Date:</strong> {selectedRecord.publicationDate || 'N/A'} ·{' '}
              <strong>Last Verified:</strong> {selectedRecord.lastVerifiedDate || 'N/A'}
            </p>
            <h4>Linked Amendments, Referrals &amp; Superseding Records</h4>
            {selectedRecord.relationships?.length > 0 ? (
              <ul>
                {selectedRecord.relationships.map((rel, idx) => (
                  <li key={`${rel.type}-${rel.targetRecordId}-${idx}`}>
                    <strong>{RELATIONSHIP_LABELS[rel.type] || rel.type}:</strong>{' '}
                    <button
                      type="button"
                      className="mswfc-btn-inline"
                      onClick={() => setSelectedRecordId(rel.targetRecordId)}
                    >
                      {rel.targetRecordId}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mswfc-muted">No cross-record links recorded on this entry.</p>
            )}

            <h4>Chronological Update History (Preserving Superseded Versions)</h4>
            <ol className="mswfc-timeline">
              {chronologicalHistory.map((item, idx) => (
                <li key={`${item.kind}-${item.date}-${idx}`}>
                  <span className="mswfc-timeline-date">{item.date || 'Undated'}</span>
                  <div>
                    <strong>{item.summary}</strong>{' '}
                    {item.superseded && <span className="mswfc-badge mswfc-status-superseded">Superseded</span>}
                    <br />
                    <small>Date source: {DATE_SOURCE_LABELS[item.dateSource] || item.dateSource}</small>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}

        <div className="mswfc-subpanel">
          <h3>Personal Follow-Up Reminders (User-Entered — Not Official Deadlines)</h3>
          <form onSubmit={handleAddReminder} className="mswfc-inline-form">
            <label>
              Reminder Date
              <input
                type="date"
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
                required
              />
            </label>
            <label className="mswfc-grow">
              Personal Follow-Up Note (no Aadhaar, phone, email, or credentials)
              <input
                type="text"
                value={reminderNote}
                onChange={(e) => setReminderNote(e.target.value)}
                placeholder="e.g. Re-check MPCB CTO renewal portal next month"
                maxLength={250}
              />
            </label>
            <button type="submit" className="mswfc-btn-primary">Save Local Reminder</button>
          </form>
          {reminderStatus.error && <p className="mswfc-error" role="alert">{reminderStatus.error}</p>}
          {reminderStatus.ok && <p className="mswfc-success" role="status">{reminderStatus.ok}</p>}
          <ul className="mswfc-list">
            {workspaceState.reminders.map((rem) => (
              <li key={rem.id}>
                <span className="mswfc-badge mswfc-badge-neutral">User-Entered Reminder (Not Official)</span>{' '}
                <strong>{rem.reminderDate}</strong> — {rem.facilityName}: {rem.note}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* TAB 4: Evidence, Observations & Hand-off */}
      <section
        id="panel-evidence"
        role="tabpanel"
        aria-labelledby="tab-evidence"
        hidden={activeTab !== 'evidence'}
        className="mswfc-panel"
      >
        <h2>Optional Preparation Checklist, Private Evidence Validation &amp; Official Hand-off</h2>

        <div className="mswfc-subpanel">
          <div className="mswfc-panel-head">
            <h3>Optional Verification &amp; Evidence Checklist</h3>
            <strong>{workspaceState.checkedChecklistIds.length}/{EVIDENCE_CHECKLIST_ITEMS.length} · {checklistPercent}%</strong>
          </div>
          <div
            className="mswfc-progress"
            role="progressbar"
            aria-label="Evidence checklist completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={checklistPercent}
          >
            <span style={{ width: `${checklistPercent}%` }} />
          </div>
          <div className="mswfc-checklist">
            {EVIDENCE_CHECKLIST_ITEMS.map((item) => (
              <label key={item.id} className="mswfc-check">
                <input
                  type="checkbox"
                  checked={workspaceState.checkedChecklistIds.includes(item.id)}
                  onChange={() => handleToggleChecklist(item.id)}
                />
                <span>
                  <strong>{item.label}</strong>
                  <small>{item.detail}</small>
                </span>
              </label>
            ))}
          </div>
        </div>

        <div className="mswfc-subpanel">
          <h3>Private Evidence File Validator (PDF, JPEG, PNG up to 5 MB)</h3>
          <p className="mswfc-muted">
            Personal evidence stays private by default on your device. Only sanitized file metadata
            (never raw file bytes) is retained locally when you enable storage consent.
          </p>
          <label className="mswfc-checkbox-inline">
            <input
              type="checkbox"
              checked={exifConfirmed}
              onChange={(e) => setExifConfirmed(e.target.checked)}
            />
            I confirm GPS/EXIF metadata and personal identifiers were removed from this image/PDF
          </label>
          <div className="mswfc-upload-box">
            <label htmlFor="mswfc-file-upload">Select supporting file (PDF, JPG, PNG · max 5 MB)</label>
            <input
              id="mswfc-file-upload"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={handleFileChange}
            />
          </div>
          {uploadResult.errors.length > 0 && (
            <div className="mswfc-error" role="alert">
              {uploadResult.errors.map((err) => <div key={err}>{err}</div>)}
            </div>
          )}
          {uploadResult.message && <p className="mswfc-success" role="status">{uploadResult.message}</p>}
          {workspaceState.evidenceMetadata.length > 0 && (
            <ul className="mswfc-list">
              {workspaceState.evidenceMetadata.map((ev) => (
                <li key={ev.id}>
                  <strong>{ev.fileName}</strong> ({ev.mimeType}, {ev.sizeBytes} bytes) · Private by default · Raw bytes stored: No
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mswfc-subpanel">
          <h3>Submit Unverified Community Observation (Kept Separate from Official Disclosures)</h3>
          <form onSubmit={handleSubmitObservation} className="mswfc-stack-form">
            <div className="mswfc-controls-row">
              <label>
                Observation Category
                <select value={obsCategory} onChange={(e) => setObsCategory(e.target.value)}>
                  <option value="odour_or_emission">Odour, Smoke, or Visible Emission</option>
                  <option value="leachate_runoff">Possible Leachate / Drain Runoff</option>
                  <option value="gate_closure_or_queue">Gate Closure or Waste Truck Queue</option>
                  <option value="notice_board_missing">Missing Public Display Board</option>
                </select>
              </label>
              <label>
                Observation Date
                <input type="date" value={obsDate} onChange={(e) => setObsDate(e.target.value)} required />
              </label>
            </div>
            <label>
              Factual Observation (do not include names, phone numbers, Aadhaar, emails, or allegations)
              <textarea
                rows={3}
                value={obsSummary}
                onChange={(e) => setObsSummary(e.target.value)}
                maxLength={800}
                placeholder="Describe date, approximate gate/boundary zone, and observable condition neutrally."
              />
            </label>
            <label className="mswfc-checkbox-inline">
              <input
                type="checkbox"
                checked={obsConsent}
                onChange={(e) => setObsConsent(e.target.checked)}
              />
              I understand this is labelled &ldquo;Unverified Community Observation&rdquo; and Civic Help Setu does NOT submit an official complaint.
            </label>
            <button type="submit" className="mswfc-btn-primary">Record Unverified Observation</button>
          </form>
          {obsStatus.error && <p className="mswfc-error" role="alert">{obsStatus.error}</p>}
          {obsStatus.ok && <p className="mswfc-success" role="status">{obsStatus.ok}</p>}
        </div>

        <div className="mswfc-subpanel">
          <h3>Official Authority Hand-off Channels (External Government Portals)</h3>
          <p className="mswfc-muted">
            Actions such as statutory grievances, RTI filings, or tribunal petitions must be completed
            directly on the competent authority&apos;s official portal below.
          </p>
          <ul className="mswfc-list">
            {selectedFacility && (
              <li>
                <strong>{selectedFacility.jurisdiction.ulbName} &amp; State Board:</strong>{' '}
                <a href={selectedFacility.primaryPortalUrl} target="_blank" rel="noreferrer noopener">
                  Competent SPCB/PCC Portal
                </a>{' '}
                ·{' '}
                <a href={selectedFacility.ulbPortalUrl} target="_blank" rel="noreferrer noopener">
                  Municipal ULB Portal
                </a>
              </li>
            )}
            {OFFICIAL_CHANNELS.map((ch) => (
              <li key={ch.id}>
                <a href={ch.url} target="_blank" rel="noreferrer noopener">
                  <strong>{ch.name}</strong>
                </a>{' '}
                — {ch.scope} <small>({ch.note})</small>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* TAB 5: Corrections, Moderation & Exports */}
      <section
        id="panel-moderation"
        role="tabpanel"
        aria-labelledby="tab-moderation"
        hidden={activeTab !== 'moderation'}
        className="mswfc-panel"
      >
        <h2>Record Correction Requests, Server Moderation &amp; Privacy-Safe Exports</h2>

        <div className="mswfc-subpanel">
          <h3>Request a Factual Record Correction</h3>
          <form onSubmit={handleSubmitCorrection} className="mswfc-stack-form">
            <div className="mswfc-controls-row">
              <label>
                Field to Correct
                <select value={corrField} onChange={(e) => setCorrField(e.target.value)}>
                  <option value="capacity_value">Capacity Value / Unit</option>
                  <option value="operating_notice">Operating Notice / CTO Reference</option>
                  <option value="monitoring_reading">Environmental Monitoring Reading</option>
                  <option value="source_url">Broken or Updated Source URL</option>
                  <option value="superseded_status">Superseded / Amendment Link</option>
                </select>
              </label>
              <label>
                Proposed Value
                <input
                  type="text"
                  value={corrProposed}
                  onChange={(e) => setCorrProposed(e.target.value)}
                  placeholder="e.g. 480 TPD (revised per SPCB addendum)"
                />
              </label>
              <label>
                Supporting Official Source URL (HTTPS)
                <input
                  type="url"
                  value={corrSourceUrl}
                  onChange={(e) => setCorrSourceUrl(e.target.value)}
                  placeholder="https://..."
                />
              </label>
            </div>
            <label>
              Correction Rationale (no personal data)
              <textarea
                rows={2}
                value={corrRationale}
                onChange={(e) => setCorrRationale(e.target.value)}
                maxLength={800}
                placeholder="Explain what the official source states and why the record needs updating."
              />
            </label>
            <button type="submit" className="mswfc-btn-primary">Submit Correction for Moderation</button>
          </form>
          {corrStatus.error && <p className="mswfc-error" role="alert">{corrStatus.error}</p>}
          {corrStatus.ok && <p className="mswfc-success" role="status">{corrStatus.ok}</p>}
        </div>

        <div className="mswfc-subpanel">
          <h3>Server-Enforced Moderation Queue &amp; Audit History</h3>
          <p className="mswfc-muted">
            Authorised moderators/administrators (verified via Clerk JWT, role, and jurisdiction on the
            server) can review pending corrections and observations. Public viewers cannot modify
            moderation states or official records.
          </p>
          <button type="button" className="mswfc-btn-secondary" onClick={handleLoadModerationQueue}>
            Load Server Moderation Queue
          </button>
          {moderationFeedback && <p className="mswfc-muted" role="status">{moderationFeedback}</p>}
          {moderationData && (
            <div className="mswfc-moderation-box">
              <p>
                <strong>Role:</strong> {moderationData.actorRole} ·{' '}
                <strong>Jurisdiction Scope:</strong> {moderationData.jurisdictionScope}
              </p>
              {(moderationData.corrections || []).map((c) => (
                <div key={c.id} className="mswfc-mod-item">
                  <span>
                    <strong>{c.id}</strong> ({c.field}) · State: {c.moderationState} · rev {c.revision}
                  </span>
                  <div className="mswfc-mod-actions">
                    <button
                      type="button"
                      className="mswfc-btn-inline"
                      onClick={() => handleDecision(c.id, 'correction', MODERATION_STATES.CORRECTION_ACCEPTED, c.revision)}
                    >
                      Accept Correction
                    </button>
                    <button
                      type="button"
                      className="mswfc-btn-inline"
                      onClick={() => handleDecision(c.id, 'correction', MODERATION_STATES.REJECTED, c.revision)}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mswfc-subpanel">
          <h3>Privacy-Safe Exports &amp; Browser Storage Controls</h3>
          <div className="mswfc-actions-row">
            <button
              type="button"
              className="mswfc-btn-secondary"
              onClick={() =>
                downloadText(
                  'msw-facility-compliance-disclosures.csv',
                  exportComplianceRecordsCsv(filteredRecords),
                  'text/csv;charset=utf-8',
                )
              }
            >
              Export CSV (Formula-Safe)
            </button>
            <button
              type="button"
              className="mswfc-btn-secondary"
              onClick={() =>
                downloadText(
                  'msw-facility-compliance-bundle.json',
                  exportComplianceBundleJson({
                    records: filteredRecords,
                    reminders: workspaceState.reminders,
                    filters,
                  }),
                  'application/json;charset=utf-8',
                )
              }
            >
              Export JSON Bundle
            </button>
          </div>
          <label className="mswfc-checkbox-inline">
            <input
              type="checkbox"
              checked={workspaceState.consentGranted}
              onChange={(e) => handleToggleConsent(e.target.checked)}
            />
            Save my non-PII checklist, local reminders, and draft notes in browser storage ({STORAGE_KEY})
          </label>
          <div className="mswfc-actions-row">
            <button type="button" className="mswfc-btn-danger" onClick={handleClearLocalData}>
              Clear All Local Drafts &amp; Reminders
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
