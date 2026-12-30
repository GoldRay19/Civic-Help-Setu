import { useEffect, useMemo, useState } from 'react';
import {
  ASSET_TYPES,
  DEFAULT_REFERENCE_DATE,
  DEPARTMENT_DIRECTORY,
  INITIAL_ASSETS,
  ISSUE_CATEGORIES,
  LOCAL_REPORT_STAGES,
  LOCATION_PRECISION_LEVELS,
  OFFICIAL_CHANNELS,
  OWNERSHIP_STATES,
  PUBLIC_STATUS_OPTIONS,
} from '../../features/handpumpWaterAssetRepairTracker/catalog.js';
import {
  buildDedupKey,
  buildRepairReportText,
  detectSensitiveText,
  filterAssets,
  findDuplicateAssets,
  indexProvenanceAssets,
  redactSensitiveText,
  resolveOwnershipRouting,
  sanitizeLocation,
  validateSourceUrl,
} from '../../features/handpumpWaterAssetRepairTracker/engine.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
  upsertReportByDedupKey,
} from '../../features/handpumpWaterAssetRepairTracker/storage.js';
import './handpump-water-asset-repair-tracker.css';

function createLocalId(prefix) {
  const random =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().slice(0, 8)
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return `${prefix}-${random}`;
}

function getAssetTypeLabel(typeId) {
  return ASSET_TYPES.find((item) => item.id === typeId)?.label || typeId;
}

function getPublicStatusLabel(statusId) {
  return PUBLIC_STATUS_OPTIONS.find((item) => item.id === statusId)?.label || statusId;
}

function getOwnershipTone(ownershipState) {
  const tone = OWNERSHIP_STATES[ownershipState]?.tone;
  if (tone === 'ok') return 'hwrt-pill--ok';
  if (tone === 'danger') return 'hwrt-pill--danger';
  return 'hwrt-pill--warn';
}

function getInitialOnlineStatus() {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

function downloadFile(filename, content, mimeType) {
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

const EMPTY_REPORT_DRAFT = {
  assetId: '',
  assetCode: '',
  assetName: '',
  assetType: 'handpump-im2',
  state: 'Uttar Pradesh',
  district: '',
  block: '',
  gramPanchayat: '',
  landmark: '',
  ownershipState: 'uncertain',
  primaryDepartmentId: '',
  category: 'non-functional',
  observedDate: DEFAULT_REFERENCE_DATE,
  precision: 'block-village',
  rawLat: '',
  rawLng: '',
  description: '',
  externalReference: '',
};

const EMPTY_ASSET_DRAFT = {
  assetCode: '',
  name: '',
  assetType: 'handpump-im2',
  state: 'Uttar Pradesh',
  district: '',
  block: '',
  gramPanchayat: '',
  landmark: '',
  precision: 'block-village',
  rawLat: '',
  rawLng: '',
  ownershipState: 'uncertain',
  primaryDepartmentId: '',
  ownershipNote: '',
};

export default function HandpumpWaterAssetRepairTracker({ guide }) {
  const initialLoaded = useMemo(() => loadWorkspaceState(), []);
  const [customAssets, setCustomAssets] = useState(initialLoaded.state.customAssets);
  const [reports, setReports] = useState(initialLoaded.state.reports);
  const [checklistDone, setChecklistDone] = useState(initialLoaded.state.checklistDone);
  const [storageWarning, setStorageWarning] = useState(initialLoaded.warning);
  const [persistenceMode, setPersistenceMode] = useState(initialLoaded.persistenceMode);
  const [isOnline, setIsOnline] = useState(getInitialOnlineStatus);
  const [tab, setTab] = useState('directory');
  const [message, setMessage] = useState('');

  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('All');
  const [ownershipFilter, setOwnershipFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [selectedAssetId, setSelectedAssetId] = useState(INITIAL_ASSETS[0].id);

  const [reportDraft, setReportDraft] = useState(EMPTY_REPORT_DRAFT);
  const [assetDraft, setAssetDraft] = useState(EMPTY_ASSET_DRAFT);
  const [selectedReportKey, setSelectedReportKey] = useState('');

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const result = saveWorkspaceState({ customAssets, reports, checklistDone });
    setPersistenceMode(result.persistenceMode);
    if (result.warning) setStorageWarning(result.warning);
  }, [customAssets, reports, checklistDone]);

  const indexedCatalog = useMemo(() => indexProvenanceAssets(INITIAL_ASSETS, DEFAULT_REFERENCE_DATE), []);
  const allAssets = useMemo(
    () => [...customAssets, ...indexedCatalog.valid],
    [customAssets, indexedCatalog.valid]
  );

  const availableStates = useMemo(
    () => ['All', ...new Set(allAssets.map((item) => item.state).filter(Boolean))],
    [allAssets]
  );

  const filteredAssets = useMemo(
    () =>
      filterAssets(allAssets, {
        query,
        state: stateFilter,
        ownership: ownershipFilter,
        status: statusFilter,
        type: typeFilter,
      }),
    [allAssets, query, stateFilter, ownershipFilter, statusFilter, typeFilter]
  );

  const activeAsset = useMemo(
    () => filteredAssets.find((item) => item.id === selectedAssetId) || filteredAssets[0] || null,
    [filteredAssets, selectedAssetId]
  );

  const activeRouting = useMemo(
    () => (activeAsset ? resolveOwnershipRouting(activeAsset) : null),
    [activeAsset]
  );

  const queuedOfflineCount = useMemo(
    () => reports.filter((item) => item.localStatus === 'Queued offline').length,
    [reports]
  );

  const reportCoordsInput = useMemo(() => {
    if (reportDraft.rawLat === '' || reportDraft.rawLng === '') return null;
    const lat = Number(reportDraft.rawLat);
    const lng = Number(reportDraft.rawLng);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  }, [reportDraft.rawLat, reportDraft.rawLng]);

  const reportLocationPreview = useMemo(
    () => sanitizeLocation(reportCoordsInput, reportDraft.precision),
    [reportCoordsInput, reportDraft.precision]
  );

  const reportSensitiveFlags = useMemo(
    () => detectSensitiveText(`${reportDraft.landmark} ${reportDraft.description}`),
    [reportDraft.landmark, reportDraft.description]
  );

  const reportDuplicateMatches = useMemo(() => {
    if (!reportDraft.assetName.trim() && !reportDraft.assetCode.trim() && !reportDraft.landmark.trim()) return [];
    if (reportDraft.assetId) return [];
    return findDuplicateAssets(
      {
        assetCode: reportDraft.assetCode,
        name: reportDraft.assetName,
        assetType: reportDraft.assetType,
        state: reportDraft.state,
        district: reportDraft.district,
        gramPanchayat: reportDraft.gramPanchayat,
        landmark: reportDraft.landmark,
        coordinates: reportLocationPreview.coordinates,
        primaryDepartmentId: reportDraft.ownershipState === 'confirmed' ? reportDraft.primaryDepartmentId : null,
      },
      allAssets
    );
  }, [reportDraft, reportLocationPreview.coordinates, allAssets]);

  const reportRoutingPreview = useMemo(
    () =>
      resolveOwnershipRouting({
        state: reportDraft.state,
        ownershipState: reportDraft.ownershipState,
        primaryDepartmentId: reportDraft.ownershipState === 'confirmed' ? reportDraft.primaryDepartmentId : null,
        candidateDepartmentIds: activeAsset?.id === reportDraft.assetId ? activeAsset.candidateDepartmentIds : undefined,
        channelIds: activeAsset?.id === reportDraft.assetId ? activeAsset.channelIds : undefined,
      }),
    [reportDraft, activeAsset]
  );

  const assetCoordsInput = useMemo(() => {
    if (assetDraft.rawLat === '' || assetDraft.rawLng === '') return null;
    const lat = Number(assetDraft.rawLat);
    const lng = Number(assetDraft.rawLng);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  }, [assetDraft.rawLat, assetDraft.rawLng]);

  const assetLocationPreview = useMemo(
    () => sanitizeLocation(assetCoordsInput, assetDraft.precision),
    [assetCoordsInput, assetDraft.precision]
  );

  const assetDuplicateMatches = useMemo(() => {
    if (!assetDraft.name.trim() && !assetDraft.assetCode.trim()) return [];
    return findDuplicateAssets(
      {
        assetCode: assetDraft.assetCode,
        name: assetDraft.name,
        assetType: assetDraft.assetType,
        state: assetDraft.state,
        district: assetDraft.district,
        gramPanchayat: assetDraft.gramPanchayat,
        landmark: assetDraft.landmark,
        coordinates: assetLocationPreview.coordinates,
        primaryDepartmentId: assetDraft.ownershipState === 'confirmed' ? assetDraft.primaryDepartmentId : null,
      },
      allAssets
    );
  }, [assetDraft, assetLocationPreview.coordinates, allAssets]);

  const activeIssueMeta = useMemo(
    () => ISSUE_CATEGORIES.find((item) => item.id === reportDraft.category) || ISSUE_CATEGORIES[1],
    [reportDraft.category]
  );

  const checklistItems = guide?.checklist || [];
  const checklistPercent = Math.round((checklistDone.length / Math.max(checklistItems.length, 1)) * 100);

  const selectedReport = useMemo(
    () => reports.find((item) => item.dedupKey === selectedReportKey) || reports[0] || null,
    [reports, selectedReportKey]
  );

  function startReportForAsset(asset) {
    setSelectedAssetId(asset.id);
    setReportDraft({
      assetId: asset.id,
      assetCode: asset.assetCode || '',
      assetName: asset.name,
      assetType: asset.assetType,
      state: asset.state,
      district: asset.district,
      block: asset.block,
      gramPanchayat: asset.gramPanchayat,
      landmark: asset.landmark,
      ownershipState: asset.ownershipState,
      primaryDepartmentId: asset.primaryDepartmentId || '',
      category: asset.activeIssueFlags?.[0] || 'non-functional',
      observedDate: DEFAULT_REFERENCE_DATE,
      precision: asset.precision || 'block-village',
      rawLat: asset.coordinates ? String(asset.coordinates.lat) : '',
      rawLng: asset.coordinates ? String(asset.coordinates.lng) : '',
      description: '',
      externalReference: '',
    });
    setTab('report');
    setMessage(`Loaded ${asset.name} into the repair report form.`);
  }

  function handleSaveReport(event, forceOfflineQueue = false) {
    event.preventDefault();
    if (!reportDraft.assetName.trim() || !reportDraft.landmark.trim() || !reportDraft.description.trim()) {
      setMessage('Enter an asset name, public landmark, and factual observation before saving.');
      return;
    }

    const cleanedDescription = redactSensitiveText(reportDraft.description);
    const cleanedLandmark = redactSensitiveText(reportDraft.landmark);
    const dedupKey = buildDedupKey({
      assetId: reportDraft.assetId,
      assetCode: reportDraft.assetCode,
      category: reportDraft.category,
      state: reportDraft.state,
      district: reportDraft.district,
      landmark: cleanedLandmark,
      observedDate: reportDraft.observedDate,
    });

    const localStatus = forceOfflineQueue || !isOnline ? 'Queued offline' : 'Draft';
    const record = {
      id: createLocalId('rep'),
      dedupKey,
      assetId: reportDraft.assetId || null,
      assetCode: reportDraft.assetCode.trim(),
      assetName: reportDraft.assetName.trim(),
      assetType: reportDraft.assetType,
      state: reportDraft.state.trim(),
      district: reportDraft.district.trim(),
      block: reportDraft.block.trim(),
      gramPanchayat: reportDraft.gramPanchayat.trim(),
      landmark: cleanedLandmark.trim(),
      ownershipState: reportDraft.ownershipState,
      primaryDepartmentId: reportDraft.ownershipState === 'confirmed' ? reportDraft.primaryDepartmentId : null,
      category: reportDraft.category,
      observedDate: reportDraft.observedDate,
      location: reportLocationPreview,
      description: cleanedDescription.trim(),
      externalReference: reportDraft.externalReference.trim(),
      localStatus,
      createdAt: new Date().toISOString(),
      redacted: cleanedDescription !== reportDraft.description || cleanedLandmark !== reportDraft.landmark,
      formattedText: '',
    };
    record.formattedText = buildRepairReportText(record, reportRoutingPreview);

    const { reports: nextReports, deduplicated } = upsertReportByDedupKey(reports, record);
    setReports(nextReports);
    setSelectedReportKey(dedupKey);
    setTab('saved');
    setMessage(
      deduplicated
        ? `Updated existing local report (${dedupKey}) instead of creating a duplicate.`
        : `Report saved locally as "${localStatus}" (${dedupKey}). Nothing was transmitted to any authority.`
    );
  }

  function handleAddAsset(event) {
    event.preventDefault();
    if (!assetDraft.name.trim() || !assetDraft.district.trim() || !assetDraft.landmark.trim()) {
      setMessage('Enter asset name, district, and public landmark to log a local asset record.');
      return;
    }

    const cleanedLandmark = redactSensitiveText(assetDraft.landmark);
    const hasConflict = assetDuplicateMatches.some((match) => match.ownershipConflict);
    const newAsset = {
      id: createLocalId('local-asset'),
      assetCode: assetDraft.assetCode.trim() || `LOCAL-${Date.now().toString(36).toUpperCase()}`,
      version: 1,
      name: assetDraft.name.trim(),
      assetType: assetDraft.assetType,
      state: assetDraft.state.trim() || 'Other / Verify State',
      district: assetDraft.district.trim(),
      block: assetDraft.block.trim() || 'Verify block',
      gramPanchayat: assetDraft.gramPanchayat.trim() || 'Verify Panchayat',
      landmark: cleanedLandmark.trim(),
      coordinates: assetLocationPreview.coordinates,
      precision: assetLocationPreview.precision,
      publicStatus: 'public-data-unavailable',
      activeIssueFlags: [],
      ownershipState: hasConflict ? 'disputed' : assetDraft.ownershipState,
      primaryDepartmentId:
        !hasConflict && assetDraft.ownershipState === 'confirmed' ? assetDraft.primaryDepartmentId || null : null,
      candidateDepartmentIds: ['dept-gp-vwsc', 'dept-phed-rwss', 'dept-block-dev'],
      ownershipNote: assetDraft.ownershipNote.trim() || 'Local resident observation; department ownership not independently verified.',
      channelIds: ['ch-jjm-guidelines', 'ch-india-services', 'ch-cpgrams'],
      provenance: {
        recordId: createLocalId('prov-local'),
        sourceTitle: 'Resident local asset observation',
        authority: 'Local browser entry (unverified)',
        sourceUrl: '',
        sourceKind: 'resident-local-draft',
        publishedDate: null,
        lastVerifiedAt: DEFAULT_REFERENCE_DATE,
        verificationState: 'local-only',
        note:
          assetDuplicateMatches.length > 0
            ? `Saved with ${assetDuplicateMatches.length} potential duplicate flag(s) for review.`
            : 'Saved locally in this browser only.',
      },
      provenanceFreshness: { status: 'local-only', ageDays: 0, isStale: false, isLive: false, errors: [] },
      duplicateMatches: assetDuplicateMatches,
    };

    setCustomAssets((old) => [newAsset, ...old]);
    setSelectedAssetId(newAsset.id);
    setAssetDraft(EMPTY_ASSET_DRAFT);
    setTab('directory');
    setMessage(
      assetDuplicateMatches.length > 0
        ? `Added local asset with ${assetDuplicateMatches.length} possible duplicate match(es) flagged${hasConflict ? ' and ownership escalated to disputed.' : '.'}`
        : 'Added local asset observation to this browser workspace.'
    );
  }

  function updateReportStatus(dedupKey, nextStatus) {
    setReports((old) =>
      old.map((item) => (item.dedupKey === dedupKey ? { ...item, localStatus: nextStatus } : item))
    );
    setMessage(`Updated local tracking status to "${nextStatus}". No government status was checked.`);
  }

  function toggleChecklist(id) {
    setChecklistDone((old) => (old.includes(id) ? old.filter((item) => item !== id) : [...old, id]));
  }

  async function copyReportText(text) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Prepared report summary copied to clipboard.');
    } catch {
      setMessage('Clipboard unavailable. Use Download text instead.');
    }
  }

  function exportWorkspaceJson() {
    downloadFile(
      'handpump-rural-water-repair-tracker.json',
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          guideId: guide?.id || 'public-handpump-rural-water-repair-tracker',
          note: 'Local citizen workspace export. Not an official government record.',
          customAssets,
          reports,
          checklistDone,
        },
        null,
        2
      ),
      'application/json'
    );
    setMessage('Exported local workspace records as JSON.');
  }

  function handleClearWorkspace() {
    clearWorkspaceState();
    setCustomAssets([]);
    setReports([]);
    setChecklistDone([]);
    setReportDraft(EMPTY_REPORT_DRAFT);
    setAssetDraft(EMPTY_ASSET_DRAFT);
    setSelectedAssetId(INITIAL_ASSETS[0].id);
    setSelectedReportKey('');
    setStorageWarning('');
    setMessage('Cleared all local drafts, queued reports, and custom assets from this browser.');
  }

  return (
    <section className="hwrt-root" aria-label={guide?.title || 'Public handpump repair tracker'}>
      <header className="hwrt-hero">
        <div>
          <span className="hwrt-eyebrow">Offline-first rural water workspace</span>
          <h2>{guide?.title || 'Public Handpump and Rural Drinking Water Asset Repair Tracker'}</h2>
          <p>{guide?.summary}</p>
          <div className="hwrt-pill-row">
            <span className={`hwrt-pill ${isOnline ? 'hwrt-pill--ok' : 'hwrt-pill--warn'}`}>
              {isOnline ? 'Online' : 'Offline mode active'}
            </span>
            <span className="hwrt-pill">
              Storage: {persistenceMode === 'localStorage' ? 'Offline localStorage' : 'Memory fallback'}
            </span>
            <span className={`hwrt-pill ${queuedOfflineCount > 0 ? 'hwrt-pill--warn' : ''}`}>
              Offline queue: {queuedOfflineCount}
            </span>
            <span className="hwrt-pill">Tracked assets: {allAssets.length}</span>
          </div>
        </div>
        <div className="hwrt-status-box">
          <strong>{checklistPercent}%</strong>
          <span className="hwrt-muted">Report readiness ({checklistDone.length}/{checklistItems.length})</span>
          <div
            className="hwrt-progress"
            role="progressbar"
            aria-label="Readiness checklist progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={checklistPercent}
          >
            <span style={{ width: `${checklistPercent}%` }} />
          </div>
          <div className="hwrt-actions">
            <button type="button" className="hwrt-btn" onClick={() => setTab('report')}>
              Prepare report
            </button>
          </div>
        </div>
      </header>

      <aside className="hwrt-banner hwrt-banner--warn" role="note">
        <strong>Data &amp; safety notice:</strong> Seeded asset entries are <em>illustrative reference records</em> —
        live public handpump repair status is not connected. Never drink water that looks discoloured or smells
        contaminated, and do not climb tanks, open electrical panels, or enter pits to collect evidence.
      </aside>

      {storageWarning && (
        <aside className="hwrt-banner hwrt-banner--danger" role="alert">
          <strong>Offline storage warning:</strong> {storageWarning}
        </aside>
      )}

      <nav className="hwrt-tabs" aria-label="Tracker sections">
        {[
          ['directory', `Asset directory (${allAssets.length})`],
          ['report', 'Prepare report'],
          ['saved', `Offline queue & saved (${reports.length})`],
          ['add-asset', 'Add / check asset'],
          ['channels', 'Channels & provenance'],
        ].map(([id, label]) => (
          <button
            type="button"
            key={id}
            className={`hwrt-tab ${tab === id ? 'is-active' : ''}`}
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === 'directory' && (
        <section className="hwrt-panel">
          <div className="hwrt-panel-head">
            <div>
              <span className="hwrt-kicker">01 / Public asset directory</span>
              <h3>Handpumps &amp; rural drinking water assets</h3>
            </div>
            <button type="button" className="hwrt-btn hwrt-btn--secondary" onClick={() => setTab('add-asset')}>
              Add / check duplicate
            </button>
          </div>

          <div className="hwrt-filters">
            <label>
              Search assets
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Code, landmark, GP, district..."
              />
            </label>
            <label>
              State
              <select value={stateFilter} onChange={(event) => setStateFilter(event.target.value)}>
                {availableStates.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ownership certainty
              <select value={ownershipFilter} onChange={(event) => setOwnershipFilter(event.target.value)}>
                <option value="All">All ownership states</option>
                {Object.values(OWNERSHIP_STATES).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Public status
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="All">All statuses</option>
                {PUBLIC_STATUS_OPTIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Asset type
              <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
                <option value="All">All types</option>
                {ASSET_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p className="hwrt-muted" aria-live="polite">
            Showing {filteredAssets.length} of {allAssets.length} asset records.
          </p>

          {filteredAssets.length === 0 ? (
            <div className="hwrt-banner">
              No assets match your current filters. Try clearing filters or add a local asset observation.
            </div>
          ) : (
            <div className="hwrt-asset-layout">
              <div className="hwrt-card-list">
                {filteredAssets.map((asset) => {
                  const ownershipMeta = OWNERSHIP_STATES[asset.ownershipState] || OWNERSHIP_STATES.uncertain;
                  const freshness = asset.provenanceFreshness;
                  return (
                    <button
                      type="button"
                      key={asset.id}
                      className={`hwrt-asset-card ${activeAsset?.id === asset.id ? 'is-selected' : ''}`}
                      onClick={() => setSelectedAssetId(asset.id)}
                    >
                      <strong>{asset.name}</strong>
                      <span className="hwrt-muted">
                        {asset.assetCode} · {getAssetTypeLabel(asset.assetType)} · {asset.district}, {asset.state}
                      </span>
                      <div className="hwrt-pill-row">
                        <span className={`hwrt-pill ${getOwnershipTone(asset.ownershipState)}`}>
                          {ownershipMeta.label}
                        </span>
                        <span className="hwrt-pill">{getPublicStatusLabel(asset.publicStatus)}</span>
                        {freshness?.isStale && (
                          <span className="hwrt-pill hwrt-pill--warn">Stale source ({freshness.ageDays}d)</span>
                        )}
                        {asset.duplicateMatches?.length > 0 && (
                          <span className="hwrt-pill hwrt-pill--danger">
                            {asset.duplicateMatches.length} duplicate flag(s)
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeAsset && activeRouting && (
                <article className="hwrt-detail-card" aria-label={`Details for ${activeAsset.name}`}>
                  <span className="hwrt-kicker">{activeAsset.assetCode}</span>
                  <h4>{activeAsset.name}</h4>
                  <dl className="hwrt-dl">
                    <div>
                      <dt>Asset type</dt>
                      <dd>{getAssetTypeLabel(activeAsset.assetType)}</dd>
                    </div>
                    <div>
                      <dt>Public data status</dt>
                      <dd>{getPublicStatusLabel(activeAsset.publicStatus)}</dd>
                    </div>
                    <div>
                      <dt>Jurisdiction</dt>
                      <dd>
                        {activeAsset.gramPanchayat}, {activeAsset.block}, {activeAsset.district}, {activeAsset.state}
                      </dd>
                    </div>
                    <div>
                      <dt>Location precision</dt>
                      <dd>
                        {LOCATION_PRECISION_LEVELS.find((item) => item.id === activeAsset.precision)?.label ||
                          activeAsset.precision}
                        {activeAsset.coordinates
                          ? ` (${activeAsset.coordinates.lat}, ${activeAsset.coordinates.lng})`
                          : ' (coordinates omitted)'}
                      </dd>
                    </div>
                    <div>
                      <dt>Ownership certainty</dt>
                      <dd>{activeRouting.ownershipLabel}</dd>
                    </div>
                    <div>
                      <dt>Primary custodian</dt>
                      <dd>
                        {activeRouting.primaryDepartment
                          ? activeRouting.primaryDepartment.name
                          : 'Unconfirmed — check candidate departments'}
                      </dd>
                    </div>
                  </dl>

                  {activeRouting.requiresCustodyConfirmation && (
                    <div className="hwrt-banner hwrt-banner--warn">
                      <strong>Uncertain / disputed ownership:</strong> {activeRouting.recommendedAction}
                      <ul className="hwrt-list">
                        {activeRouting.candidateDepartments.map((dept) => (
                          <li key={dept.id}>{dept.name}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="hwrt-banner">
                    <strong>Provenance metadata:</strong> {activeAsset.provenance.sourceTitle} ·{' '}
                    {activeAsset.provenance.authority} · Checked {activeAsset.provenance.lastVerifiedAt.slice(0, 10)} ·
                    Published: {activeAsset.provenance.publishedDate || 'Unknown'} · Status:{' '}
                    {activeAsset.provenanceFreshness?.status || activeAsset.provenance.verificationState}
                    {activeAsset.provenance.sourceUrl && validateSourceUrl(activeAsset.provenance.sourceUrl).valid && (
                      <>
                        {' '}
                        <a href={activeAsset.provenance.sourceUrl} target="_blank" rel="noreferrer">
                          Open source
                        </a>
                      </>
                    )}
                    <p className="hwrt-muted">{activeAsset.provenance.note}</p>
                  </div>

                  <div className="hwrt-actions">
                    <button type="button" className="hwrt-btn" onClick={() => startReportForAsset(activeAsset)}>
                      Prepare repair report
                    </button>
                  </div>
                </article>
              )}
            </div>
          )}
        </section>
      )}

      {tab === 'report' && (
        <section className="hwrt-panel">
          <div className="hwrt-panel-head">
            <div>
              <span className="hwrt-kicker">02 / Resident report preparation</span>
              <h3>Report an unsafe, non-functional, or contaminated asset</h3>
            </div>
          </div>

          <div
            className={`hwrt-banner ${
              activeIssueMeta.id === 'contaminated'
                ? 'hwrt-banner--danger'
                : activeIssueMeta.id === 'unsafe'
                ? 'hwrt-banner--warn'
                : ''
            }`}
            role="note"
          >
            <strong>{activeIssueMeta.label} safety note:</strong> {activeIssueMeta.safetyNote}
          </div>

          <form className="hwrt-grid" onSubmit={(event) => handleSaveReport(event, false)}>
            <label>
              Issue category
              <select
                value={reportDraft.category}
                onChange={(event) => setReportDraft({ ...reportDraft, category: event.target.value })}
              >
                {ISSUE_CATEGORIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label} — {item.summary}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Asset name
              <input
                value={reportDraft.assetName}
                onChange={(event) => setReportDraft({ ...reportDraft, assetName: event.target.value, assetId: '' })}
                placeholder="e.g. Primary School Junction Handpump"
                required
              />
            </label>
            <label>
              Asset code (optional)
              <input
                value={reportDraft.assetCode}
                onChange={(event) => setReportDraft({ ...reportDraft, assetCode: event.target.value, assetId: '' })}
                placeholder="Asset tag if painted on platform"
              />
            </label>
            <label>
              Asset type
              <select
                value={reportDraft.assetType}
                onChange={(event) => setReportDraft({ ...reportDraft, assetType: event.target.value })}
              >
                {ASSET_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              State / UT
              <input
                value={reportDraft.state}
                onChange={(event) => setReportDraft({ ...reportDraft, state: event.target.value })}
              />
            </label>
            <label>
              District
              <input
                value={reportDraft.district}
                onChange={(event) => setReportDraft({ ...reportDraft, district: event.target.value })}
                placeholder="District name"
              />
            </label>
            <label>
              Block
              <input
                value={reportDraft.block}
                onChange={(event) => setReportDraft({ ...reportDraft, block: event.target.value })}
              />
            </label>
            <label>
              Gram Panchayat / village
              <input
                value={reportDraft.gramPanchayat}
                onChange={(event) => setReportDraft({ ...reportDraft, gramPanchayat: event.target.value })}
              />
            </label>
            <label className="hwrt-wide">
              Public landmark (avoid private home addresses)
              <input
                value={reportDraft.landmark}
                onChange={(event) => setReportDraft({ ...reportDraft, landmark: event.target.value })}
                placeholder="e.g. Outside government primary school gate"
                required
              />
            </label>
            <label>
              Location privacy precision
              <select
                value={reportDraft.precision}
                onChange={(event) => setReportDraft({ ...reportDraft, precision: event.target.value })}
              >
                {LOCATION_PRECISION_LEVELS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Latitude (optional — auto-rounded)
              <input
                type="number"
                step="any"
                value={reportDraft.rawLat}
                onChange={(event) => setReportDraft({ ...reportDraft, rawLat: event.target.value })}
                placeholder="e.g. 25.78123"
                disabled={reportDraft.precision === 'omit'}
              />
            </label>
            <label>
              Longitude (optional — auto-rounded)
              <input
                type="number"
                step="any"
                value={reportDraft.rawLng}
                onChange={(event) => setReportDraft({ ...reportDraft, rawLng: event.target.value })}
                placeholder="e.g. 81.11456"
                disabled={reportDraft.precision === 'omit'}
              />
            </label>
            <label>
              Ownership certainty
              <select
                value={reportDraft.ownershipState}
                onChange={(event) => setReportDraft({ ...reportDraft, ownershipState: event.target.value })}
              >
                {Object.values(OWNERSHIP_STATES).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            {reportDraft.ownershipState === 'confirmed' && (
              <label>
                Primary department
                <select
                  value={reportDraft.primaryDepartmentId}
                  onChange={(event) => setReportDraft({ ...reportDraft, primaryDepartmentId: event.target.value })}
                >
                  <option value="">Select responsible department</option>
                  {DEPARTMENT_DIRECTORY.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Date observed
              <input
                type="date"
                value={reportDraft.observedDate}
                onChange={(event) => setReportDraft({ ...reportDraft, observedDate: event.target.value })}
              />
            </label>
            <label>
              External ticket / ref (optional)
              <input
                value={reportDraft.externalReference}
                onChange={(event) => setReportDraft({ ...reportDraft, externalReference: event.target.value })}
                placeholder="Only if filed externally"
              />
            </label>
            <label className="hwrt-wide">
              Factual observation (sensitive IDs, phone numbers &amp; exact GPS are redacted on save)
              <textarea
                value={reportDraft.description}
                onChange={(event) => setReportDraft({ ...reportDraft, description: event.target.value })}
                placeholder="Describe visible damage, dry yield, or contamination indicators safely."
                required
              />
            </label>

            <div className="hwrt-wide hwrt-banner">
              <strong>Safe location preview:</strong> {reportLocationPreview.note}
              {reportLocationPreview.coordinates && (
                <span>
                  {' '}
                  Stored coords: {reportLocationPreview.coordinates.lat}, {reportLocationPreview.coordinates.lng}
                </span>
              )}
            </div>

            {reportSensitiveFlags.length > 0 && (
              <div className="hwrt-wide hwrt-banner hwrt-banner--danger" role="alert">
                <strong>Privacy check warning:</strong>
                <ul className="hwrt-list">
                  {reportSensitiveFlags.map((flag) => (
                    <li key={flag.type}>{flag.message}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="hwrt-btn hwrt-btn--secondary"
                  onClick={() =>
                    setReportDraft((old) => ({
                      ...old,
                      landmark: redactSensitiveText(old.landmark),
                      description: redactSensitiveText(old.description),
                    }))
                  }
                >
                  Redact sensitive details now
                </button>
              </div>
            )}

            {reportDuplicateMatches.length > 0 && (
              <div className="hwrt-wide hwrt-banner hwrt-banner--warn" role="alert">
                <strong>Possible duplicate asset detected:</strong>
                <ul className="hwrt-list">
                  {reportDuplicateMatches.map((match) => (
                    <li key={match.existingId}>
                      {match.existingName} ({match.existingCode}) — reasons: {match.reasons.join(', ')}
                      {match.distanceMeters !== null ? ` · ~${match.distanceMeters} m` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {reportRoutingPreview.requiresCustodyConfirmation && (
              <div className="hwrt-wide hwrt-banner hwrt-banner--warn">
                <strong>Custody clarification included:</strong> Because ownership is {reportRoutingPreview.ownershipLabel.toLowerCase()},
                the generated draft asks candidate agencies to confirm responsibility first.
              </div>
            )}

            <div className="hwrt-wide hwrt-actions">
              <button type="submit" className="hwrt-btn">
                {isOnline ? 'Save local draft' : 'Queue report offline'}
              </button>
              <button
                type="button"
                className="hwrt-btn hwrt-btn--secondary"
                onClick={(event) => handleSaveReport(event, true)}
              >
                Save to offline queue
              </button>
            </div>
          </form>

          <div className="hwrt-banner">
            <h4>Readiness checklist</h4>
            {checklistItems.map((item) => (
              <label key={item.id} className="hwrt-check">
                <input
                  type="checkbox"
                  checked={checklistDone.includes(item.id)}
                  onChange={() => toggleChecklist(item.id)}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </section>
      )}

      {tab === 'saved' && (
        <section className="hwrt-panel">
          <div className="hwrt-panel-head">
            <div>
              <span className="hwrt-kicker">03 / Offline queue &amp; local register</span>
              <h3>Saved repair reports (local browser only)</h3>
            </div>
            <button type="button" className="hwrt-btn hwrt-btn--secondary" onClick={exportWorkspaceJson}>
              Export JSON backup
            </button>
          </div>

          {reports.length === 0 ? (
            <div className="hwrt-banner">
              No local reports saved yet. Prepare a report to queue it offline or export a formatted request summary.
            </div>
          ) : (
            <div className="hwrt-asset-layout">
              <div className="hwrt-card-list">
                {reports.map((report) => (
                  <button
                    type="button"
                    key={report.dedupKey}
                    className={`hwrt-asset-card ${selectedReport?.dedupKey === report.dedupKey ? 'is-selected' : ''}`}
                    onClick={() => setSelectedReportKey(report.dedupKey)}
                  >
                    <strong>{report.assetName}</strong>
                    <span className="hwrt-muted">
                      {report.dedupKey} · {report.category} · {report.landmark}
                    </span>
                    <div className="hwrt-pill-row">
                      <span
                        className={`hwrt-pill ${
                          report.localStatus === 'Queued offline' ? 'hwrt-pill--warn' : 'hwrt-pill--ok'
                        }`}
                      >
                        {report.localStatus}
                      </span>
                      {report.redacted && <span className="hwrt-pill">PII redacted</span>}
                    </div>
                  </button>
                ))}
              </div>

              {selectedReport && (
                <article className="hwrt-detail-card">
                  <span className="hwrt-kicker">Dedup key: {selectedReport.dedupKey}</span>
                  <h4>{selectedReport.assetName}</h4>
                  <label>
                    Local tracking stage (separate from official department status)
                    <select
                      value={selectedReport.localStatus}
                      onChange={(event) => updateReportStatus(selectedReport.dedupKey, event.target.value)}
                    >
                      {LOCAL_REPORT_STAGES.map((stage) => (
                        <option key={stage} value={stage}>
                          {stage}
                        </option>
                      ))}
                    </select>
                  </label>
                  <pre className="hwrt-pre">{selectedReport.formattedText}</pre>
                  <div className="hwrt-actions">
                    <button
                      type="button"
                      className="hwrt-btn"
                      onClick={() => copyReportText(selectedReport.formattedText)}
                    >
                      Copy summary
                    </button>
                    <button
                      type="button"
                      className="hwrt-btn hwrt-btn--secondary"
                      onClick={() =>
                        downloadFile(`${selectedReport.dedupKey}.txt`, selectedReport.formattedText, 'text/plain;charset=utf-8')
                      }
                    >
                      Download text
                    </button>
                  </div>
                </article>
              )}
            </div>
          )}
        </section>
      )}

      {tab === 'add-asset' && (
        <section className="hwrt-panel">
          <div className="hwrt-panel-head">
            <div>
              <span className="hwrt-kicker">04 / Local asset intake &amp; duplicate guard</span>
              <h3>Add an unindexed handpump or water asset</h3>
            </div>
          </div>

          <form className="hwrt-grid" onSubmit={handleAddAsset}>
            <label>
              Asset name
              <input
                value={assetDraft.name}
                onChange={(event) => setAssetDraft({ ...assetDraft, name: event.target.value })}
                placeholder="e.g. Panchayat Bhawan Handpump"
                required
              />
            </label>
            <label>
              Asset code (if visible)
              <input
                value={assetDraft.assetCode}
                onChange={(event) => setAssetDraft({ ...assetDraft, assetCode: event.target.value })}
              />
            </label>
            <label>
              Asset type
              <select
                value={assetDraft.assetType}
                onChange={(event) => setAssetDraft({ ...assetDraft, assetType: event.target.value })}
              >
                {ASSET_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              State
              <input
                value={assetDraft.state}
                onChange={(event) => setAssetDraft({ ...assetDraft, state: event.target.value })}
              />
            </label>
            <label>
              District
              <input
                value={assetDraft.district}
                onChange={(event) => setAssetDraft({ ...assetDraft, district: event.target.value })}
                required
              />
            </label>
            <label>
              Block
              <input
                value={assetDraft.block}
                onChange={(event) => setAssetDraft({ ...assetDraft, block: event.target.value })}
              />
            </label>
            <label>
              Gram Panchayat
              <input
                value={assetDraft.gramPanchayat}
                onChange={(event) => setAssetDraft({ ...assetDraft, gramPanchayat: event.target.value })}
              />
            </label>
            <label>
              Public landmark
              <input
                value={assetDraft.landmark}
                onChange={(event) => setAssetDraft({ ...assetDraft, landmark: event.target.value })}
                required
              />
            </label>
            <label>
              Location precision
              <select
                value={assetDraft.precision}
                onChange={(event) => setAssetDraft({ ...assetDraft, precision: event.target.value })}
              >
                {LOCATION_PRECISION_LEVELS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Latitude (optional)
              <input
                type="number"
                step="any"
                value={assetDraft.rawLat}
                onChange={(event) => setAssetDraft({ ...assetDraft, rawLat: event.target.value })}
                disabled={assetDraft.precision === 'omit'}
              />
            </label>
            <label>
              Longitude (optional)
              <input
                type="number"
                step="any"
                value={assetDraft.rawLng}
                onChange={(event) => setAssetDraft({ ...assetDraft, rawLng: event.target.value })}
                disabled={assetDraft.precision === 'omit'}
              />
            </label>
            <label>
              Ownership certainty
              <select
                value={assetDraft.ownershipState}
                onChange={(event) => setAssetDraft({ ...assetDraft, ownershipState: event.target.value })}
              >
                {Object.values(OWNERSHIP_STATES).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            {assetDraft.ownershipState === 'confirmed' && (
              <label>
                Primary department
                <select
                  value={assetDraft.primaryDepartmentId}
                  onChange={(event) => setAssetDraft({ ...assetDraft, primaryDepartmentId: event.target.value })}
                >
                  <option value="">Select department</option>
                  {DEPARTMENT_DIRECTORY.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="hwrt-wide">
              Ownership / provenance note
              <input
                value={assetDraft.ownershipNote}
                onChange={(event) => setAssetDraft({ ...assetDraft, ownershipNote: event.target.value })}
                placeholder="Note any painted board or handover uncertainty"
              />
            </label>

            {assetDuplicateMatches.length > 0 && (
              <div className="hwrt-wide hwrt-banner hwrt-banner--danger" role="alert">
                <strong>Duplicate check alert ({assetDuplicateMatches.length} match):</strong>
                <ul className="hwrt-list">
                  {assetDuplicateMatches.map((match) => (
                    <li key={match.existingId}>
                      {match.existingName} ({match.existingCode}) · {match.reasons.join(', ')}
                      {match.ownershipConflict ? ' · Ownership conflict (will flag disputed)' : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="hwrt-wide hwrt-actions">
              <button type="submit" className="hwrt-btn">
                Save local asset record
              </button>
            </div>
          </form>
        </section>
      )}

      {tab === 'channels' && (
        <section className="hwrt-panel">
          <div>
            <span className="hwrt-kicker">05 / Department mapping &amp; provenance</span>
            <h3>Official channels &amp; verified source metadata</h3>
          </div>

          <div className="hwrt-channel-grid">
            {OFFICIAL_CHANNELS.map((channel) => (
              <article key={channel.id} className="hwrt-channel-card">
                <strong>{channel.title}</strong>
                <span className="hwrt-muted">
                  {channel.authority} · Scope: {channel.state}
                </span>
                <p className="hwrt-muted">{channel.channelNote}</p>
                <div className="hwrt-pill-row">
                  <span className="hwrt-pill">{channel.verificationState}</span>
                  <span className="hwrt-pill">Checked {channel.lastVerifiedAt.slice(0, 10)}</span>
                </div>
                {validateSourceUrl(channel.url).valid && (
                  <a href={channel.url} target="_blank" rel="noreferrer">
                    Open official source
                  </a>
                )}
              </article>
            ))}
          </div>

          <h4>Responsible department mapping reference</h4>
          <div className="hwrt-channel-grid">
            {DEPARTMENT_DIRECTORY.map((dept) => (
              <article key={dept.id} className="hwrt-channel-card">
                <strong>{dept.name}</strong>
                <span className="hwrt-pill">{dept.level}</span>
                <p className="hwrt-muted">{dept.scope}</p>
              </article>
            ))}
          </div>

          {indexedCatalog.rejected.length > 0 && (
            <div className="hwrt-banner hwrt-banner--danger">
              <strong>Rejected invalid catalog records:</strong> {indexedCatalog.rejected.length}
            </div>
          )}
        </section>
      )}

      <footer className="hwrt-footer">
        <p className="hwrt-muted" role="status" aria-live="polite">
          {message || 'Local browser workspace only. No report is sent to a government server.'}
        </p>
        <div className="hwrt-actions">
          <button type="button" className="hwrt-btn hwrt-btn--secondary" onClick={exportWorkspaceJson}>
            Export JSON
          </button>
          <button type="button" className="hwrt-btn hwrt-btn--danger" onClick={handleClearWorkspace}>
            Clear local data
          </button>
        </div>
      </footer>
    </section>
  );
}
