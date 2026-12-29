import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../../utils/safeContent.js';
import { createInitialEquipmentDataset } from './dataset.js';
import {
  adaptFacilityDisclosureExtract,
  createPublicSubmission,
  ingestEquipmentBatch,
  transitionEditorialReviewItem,
} from './ingestion.js';
import {
  ALLOWED_REVIEW_TRANSITIONS,
  PERMISSIONS,
  RETENTION_POLICY,
  ROLES,
  ROLE_LABELS,
  hasPermission,
} from './privacy.js';
import {
  DATA_LAYERS,
  DATA_LAYER_META,
  DOCUMENT_TYPE_LABELS,
  ENTITY_TYPES,
  EQUIPMENT_CATEGORY_LABELS,
  EQUIPMENT_STATE_META,
  EQUIPMENT_STATES,
  FACILITY_TYPE_LABELS,
  HEALTH_STATE_LABELS,
  OUT_OF_SCOPE_NOTICE,
  SCHEMA_VERSION,
} from './schemas.js';
import {
  STORAGE_KEY,
  clearWorkspaceOverlay,
  createEmptyWorkspaceOverlay,
  loadWorkspaceOverlay,
  saveWorkspaceOverlay,
} from './storage.js';
import {
  buildEquipmentPortalSnapshot,
  buildLowBandwidthEquipmentDigest,
  exportEquipmentCsv,
  exportEquipmentJson,
  filterEquipmentInventory,
} from './inventoryEngine.js';
import './portal.css';

const TABS = [
  { id: 'inventory', label: '1. Equipment Inventory' },
  { id: 'timelines', label: '2. Timelines & Update History' },
  { id: 'ingestion', label: '3. Ingestion & Source Health' },
  { id: 'moderation', label: '4. Moderation & Public Submissions' },
  { id: 'governance', label: '5. Retention & Public Exports' },
];

function detectSaveData() {
  if (typeof navigator === 'undefined') return false;
  return Boolean(navigator.connection && navigator.connection.saveData);
}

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
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function LayerBadge({ layer }) {
  const meta = DATA_LAYER_META[layer] || DATA_LAYER_META[DATA_LAYERS.OFFICIAL];
  return (
    <span className={`dhe-badge dhe-badge--${meta.id}`} title={meta.description}>
      {meta.shortLabel}
    </span>
  );
}

function EquipmentStateBadge({ state }) {
  const meta = EQUIPMENT_STATE_META[state] || EQUIPMENT_STATE_META[EQUIPMENT_STATES.UNVERIFIED];
  return (
    <span className={`dhe-badge dhe-badge--${meta.id}`} title={meta.description}>
      {meta.shortLabel}
    </span>
  );
}

function HealthBadge({ state }) {
  const label = HEALTH_STATE_LABELS[state] || state;
  return <span className={`dhe-badge dhe-badge--${state}`}>{label}</span>;
}

function SafeOfficialLink({ url, label }) {
  const safe = safeHttpUrl(url);
  if (!safe) return <span>Missing / Unverified URL</span>;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer">
      {label || safe}
    </a>
  );
}

function ProvenanceInspector({ citation, label = 'Inspect provenance' }) {
  const [open, setOpen] = useState(false);
  if (!citation) return null;
  return (
    <div className="dhe-details">
      <button
        type="button"
        className="dhe-btn"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? 'Hide provenance' : label} (Verified: {citation.lastVerifiedDate || 'Unverified'})
      </button>
      {open && (
        <div style={{ marginTop: '0.5rem' }}>
          <p>
            <strong>Source:</strong> {citation.sourceName} · <strong>Ref:</strong>{' '}
            <span className="dhe-mono">{citation.referenceNumber}</span>
          </p>
          <p>
            <strong>Last Verified:</strong> {citation.lastVerifiedDate || 'Missing'} |{' '}
            <strong>Published:</strong> {citation.publishedAt || 'Missing'} |{' '}
            <strong>Retrieved:</strong> {citation.retrievedAt || 'Missing'} |{' '}
            <strong>Version:</strong> {citation.documentVersion || 'N/A'} |{' '}
            <strong>Status:</strong> {citation.retrievalStatus}
          </p>
          <p>
            <strong>Source URL:</strong> <SafeOfficialLink url={citation.sourceUrl} />
          </p>
          {citation.checksum && (
            <p className="dhe-mono">Checksum: {citation.checksum}</p>
          )}
          {citation.availabilityNote && <p>{citation.availabilityNote}</p>}
        </div>
      )}
    </div>
  );
}

function buildSampleExtractBatch(referenceDate) {
  const validCbnaatRefresh = adaptFacilityDisclosureExtract({
    recordKind: ENTITY_TYPES.STATUS,
    id: 'status-up-cbnaat-v11',
    logicalSeriesId: 'series-status-up-cbnaat',
    equipment_id: 'eq-up-vns-cbnaat',
    location_id: 'loc-up-vns-sdh',
    authority_id: 'auth-up-cmo-varanasi',
    effective_period_id: 'ep-q4-2026',
    operational_state: EQUIPMENT_STATES.OPERATIONAL,
    state_summary:
      'Q4 re-verification confirms 4-module CBNAAT unit active after December cartridge restock.',
    supporting_document_id: 'doc-disc-up-cbnaat-stale',
    effective_from: '2026-12-20',
    source_name: 'UP NTEP District Diagnostic Bulletin',
    portal_url: 'https://uphealth.up.gov.in/ntep/varanasi-q4-2026',
    ref_no: 'UP-VNS-NTEP-2026-Q4',
    published_date: '2026-12-22',
    retrieved_at: `${referenceDate}T08:00:00Z`,
    last_verified_date: referenceDate,
    doc_version: '1.1.0',
  }).record;

  const duplicateDialysis = adaptFacilityDisclosureExtract({
    recordKind: ENTITY_TYPES.STATUS,
    id: 'status-mh-dialysis',
    logicalSeriesId: 'series-status-mh-dialysis',
    equipment_id: 'eq-mh-pune-dialysis',
    location_id: 'loc-mh-pune-maval',
    authority_id: 'auth-mh-dhs-pune',
    effective_period_id: 'ep-proc-fy2627',
    operational_state: EQUIPMENT_STATES.INSTALLED,
    state_summary:
      'Installed on site (8 dialysis stations + RO plant); NOT yet operational pending RO water microbiology clearance.',
    reported_issue_note: 'Commissioning inspection awaited before patient scheduling opens.',
    supportingDocumentIds: ['doc-proc-mh-dialysis', 'doc-inst-mh-dialysis'],
    verified_official: true,
    source_name: 'CHC Maval Biomedical Installation Register',
    portal_url: 'https://nhm.maharashtra.gov.in/disclosures/maval-dialysis-installed',
    ref_no: 'MH-MAV-DIAL-INST-2026-12',
    published_date: '2026-12-14T11:30:00Z',
    retrieved_at: '2026-12-24T12:00:00Z',
    last_verified_date: '2026-12-24',
    doc_version: '1.0.0',
  }).record;

  const rejectedPatientRecord = adaptFacilityDisclosureExtract({
    recordKind: ENTITY_TYPES.STATUS,
    id: 'status-bad-patient-pii',
    equipment_id: 'eq-mh-pune-ct',
    location_id: 'loc-mh-pune-dh',
    authority_id: 'auth-mh-dhs-pune',
    effective_period_id: 'ep-q4-2026',
    operational_state: EQUIPMENT_STATES.OPERATIONAL,
    state_summary: 'Patient: Aarav Kulkarni UHID-998812 scanned on CT unit.',
    supporting_document_id: 'doc-disc-mh-ct-v2',
    source_name: 'Unofficial Blog',
    portal_url: 'https://unofficial-blog.example.org/ct',
    published_date: referenceDate,
    retrieved_at: `${referenceDate}T08:00:00Z`,
    last_verified_date: referenceDate,
  }).record;
  rejectedPatientRecord.patientName = 'Aarav Kulkarni';

  return [validCbnaatRefresh, duplicateDialysis, rejectedPatientRecord];
}

export default function DistrictHealthEquipmentPortal({
  initialDataset = null,
  defaultRole = ROLES.PUBLIC_VIEWER,
} = {}) {
  const [dataset, setDataset] = useState(() => initialDataset || createInitialEquipmentDataset());
  const [overlay, setOverlay] = useState(() => loadWorkspaceOverlay());
  const [lowBandwidth, setLowBandwidth] = useState(
    () => Boolean(loadWorkspaceOverlay().lowBandwidthMode || detectSaveData()),
  );
  const [role, setRole] = useState(defaultRole);
  const [activeTab, setActiveTab] = useState('inventory');

  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [facilityTypeFilter, setFacilityTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [operationalStateFilter, setOperationalStateFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [selectedEquipmentId, setSelectedEquipmentId] = useState(
    () => (initialDataset || createInitialEquipmentDataset()).equipmentItems[0]?.id || '',
  );

  const [ingestionOutcome, setIngestionOutcome] = useState(null);
  const [includePublicExport, setIncludePublicExport] = useState(false);

  const [subEquipmentId, setSubEquipmentId] = useState(
    () => (initialDataset || createInitialEquipmentDataset()).equipmentItems[0]?.id || '',
  );
  const [subKind, setSubKind] = useState('reported_unavailable');
  const [subSummary, setSubSummary] = useState('');
  const [subUrl, setSubUrl] = useState('');
  const [subNotice, setSubNotice] = useState('');

  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef([]);

  const snapshot = useMemo(() => {
    const mergedSubmissions = [
      ...(dataset.publicSubmissions || []),
      ...(overlay.publicSubmissions || []),
    ];
    return buildEquipmentPortalSnapshot(dataset, {
      referenceDate: dataset.referenceDate,
      publicSubmissions: mergedSubmissions,
      reviewOverrides: overlay.reviewItems || [],
    });
  }, [dataset, overlay]);

  const filterOptions = useMemo(() => {
    const states = new Map();
    const districts = new Set();
    for (const item of snapshot.inventoryItems) {
      if (item.location?.stateCode) {
        states.set(item.location.stateCode, item.location.stateName);
      }
      if (item.location?.district) districts.add(item.location.district);
    }
    return {
      states: Array.from(states.entries()),
      districts: Array.from(districts).sort(),
    };
  }, [snapshot]);

  const filteredItems = useMemo(
    () =>
      filterEquipmentInventory(snapshot.inventoryItems, {
        query,
        stateCode: stateFilter,
        district: districtFilter,
        facilityType: facilityTypeFilter,
        equipmentCategory: categoryFilter,
        operationalState: operationalStateFilter,
        healthState: healthFilter,
      }),
    [
      snapshot.inventoryItems,
      query,
      stateFilter,
      districtFilter,
      facilityTypeFilter,
      categoryFilter,
      operationalStateFilter,
      healthFilter,
    ],
  );

  const selectedItem = useMemo(
    () =>
      filteredItems.find((i) => i.equipment.id === selectedEquipmentId) ||
      filteredItems[0] ||
      null,
    [filteredItems, selectedEquipmentId],
  );

  function persistOverlay(nextOverlay) {
    setOverlay(nextOverlay);
    saveWorkspaceOverlay(nextOverlay);
  }

  function handleToggleLowBandwidth() {
    const nextVal = !lowBandwidth;
    setLowBandwidth(nextVal);
    persistOverlay({ ...overlay, lowBandwidthMode: nextVal });
    setAnnouncement(`Low-bandwidth mode ${nextVal ? 'enabled' : 'disabled'}.`);
  }

  function handleResetFilters() {
    setQuery('');
    setStateFilter('all');
    setDistrictFilter('all');
    setFacilityTypeFilter('all');
    setCategoryFilter('all');
    setOperationalStateFilter('all');
    setHealthFilter('all');
    setAnnouncement('Filters cleared.');
  }

  function handleTabKeyDown(event, index) {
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
  }

  function handleRunIngestionBatch() {
    try {
      const batch = buildSampleExtractBatch(dataset.referenceDate);
      const result = ingestEquipmentBatch(dataset, batch, { role });
      setDataset(result.dataset);
      setIngestionOutcome(result);
      setAnnouncement(
        `Ingestion complete: accepted ${result.accepted.length}, superseded ${result.superseded.length}, deduplicated ${result.duplicatesSkipped.length}, rejected ${result.rejected.length}.`,
      );
    } catch (err) {
      setAnnouncement(err.message);
    }
  }

  function handlePublicSubmit(event) {
    event.preventDefault();
    setSubNotice('');
    try {
      const eq = dataset.equipmentItems.find((e) => e.id === subEquipmentId);
      const submission = createPublicSubmission({
        equipmentId: subEquipmentId,
        locationId: eq?.locationId || '',
        reportKind: subKind,
        summary: subSummary,
        citedOfficialUrl: subUrl,
        submittedAt: dataset.referenceDate,
      });
      const nextOverlay = {
        ...overlay,
        lowBandwidthMode: lowBandwidth,
        publicSubmissions: [...(overlay.publicSubmissions || []), submission],
      };
      persistOverlay(nextOverlay);
      setSubSummary('');
      setSubUrl('');
      const msg =
        submission.redactionFindings.length > 0
          ? `Submission placed under sensitive moderation hold. Automatically redacted: ${submission.redactionFindings.join(', ')}.`
          : 'Public submission queued separately for editorial review (verifiedOfficial: false).';
      setSubNotice(msg);
      setAnnouncement(msg);
    } catch (err) {
      setSubNotice(err.message);
    }
  }

  function handleTransitionModeration(itemId, nextStatus) {
    try {
      const result = transitionEditorialReviewItem({
        reviewItems: snapshot.reviewQueue,
        auditTrail: overlay.auditTrail || [],
        itemId,
        nextStatus,
        role,
        reviewerNote: `Reviewed under role ${ROLE_LABELS[role]}.`,
        timestamp: `${dataset.referenceDate}T12:00:00Z`,
      });
      persistOverlay({
        ...overlay,
        lowBandwidthMode: lowBandwidth,
        reviewItems: result.reviewItems,
        auditTrail: result.auditTrail,
      });
      setAnnouncement(`Moderation item ${itemId} transitioned to ${nextStatus}.`);
    } catch (err) {
      setAnnouncement(err.message);
    }
  }

  function handleResetSandbox() {
    clearWorkspaceOverlay();
    setOverlay(createEmptyWorkspaceOverlay());
    setDataset(createInitialEquipmentDataset());
    setIngestionOutcome(null);
    setLowBandwidth(detectSaveData());
    setAnnouncement('Local submissions and moderation state reset.');
  }

  const rootClass = lowBandwidth ? 'dhe-root dhe-low-bandwidth' : 'dhe-root';

  return (
    <div className={rootClass}>
      <nav aria-label="Breadcrumb">
        <Link to="/learn" className="dhe-back">
          ← Back to Civic Learning Tools
        </Link>
      </nav>

      <header className="dhe-header">
        <div className="dhe-header-row">
          <div>
            <p className="dhe-kicker">
              Civic Help Setu · Schema v{SCHEMA_VERSION} · Issue #5609
            </p>
            <h1>
              District Public Health Facility Equipment Availability &amp; Maintenance Disclosure
              Portal
            </h1>
            <p className="dhe-lead">
              Equipment inventory and update-history portal combining official facility
              disclosures, maintenance notices, and procurement records with distinct operational,
              installed, maintenance, and unverified states.
            </p>
          </div>
          <div className="dhe-toolbar">
            <button
              type="button"
              className={`dhe-btn ${lowBandwidth ? 'dhe-btn--pressed' : ''}`}
              aria-pressed={lowBandwidth}
              onClick={handleToggleLowBandwidth}
            >
              Low-Bandwidth Mode: {lowBandwidth ? 'ON' : 'OFF'}
            </button>
            <label className="dhe-field" style={{ flexDirection: 'row', alignItems: 'center' }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>Role:</span>
              <select
                aria-label="Preview role"
                className="dhe-select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                {Object.entries(ROLE_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="dhe-btn" onClick={handleResetSandbox}>
              Reset Local Overlay
            </button>
          </div>
        </div>

        <div className="dhe-banner" role="region" aria-label="Out-of-scope and privacy disclaimer">
          <strong>Patient Privacy &amp; Out-of-Scope Guard:</strong> {OUT_OF_SCOPE_NOTICE} Zero
          patient data or clinical records are stored or exposed.
        </div>
      </header>

      <div aria-live="polite" className="dhe-banner dhe-banner--ok" hidden={!announcement}>
        {announcement}
      </div>

      {!lowBandwidth && (
        <section aria-label="Equipment status counts" className="dhe-kpi-grid">
          <div className="dhe-kpi">
            <span className="dhe-kpi-value">{snapshot.stateCounts.operational}</span>
            <span className="dhe-kpi-label">Operational (Verified)</span>
          </div>
          <div className="dhe-kpi">
            <span className="dhe-kpi-value">{snapshot.stateCounts.installed}</span>
            <span className="dhe-kpi-label">Installed (Not Commissioned)</span>
          </div>
          <div className="dhe-kpi">
            <span className="dhe-kpi-value">{snapshot.stateCounts.under_maintenance}</span>
            <span className="dhe-kpi-label">Under Maintenance</span>
          </div>
          <div className="dhe-kpi">
            <span className="dhe-kpi-value">{snapshot.stateCounts.unverified}</span>
            <span className="dhe-kpi-label">Unverified / Unavailable</span>
          </div>
          <div className="dhe-kpi">
            <span className="dhe-kpi-value">{snapshot.healthReport.counts.stale}</span>
            <span className="dhe-kpi-label">Stale Disclosures (&gt;90d)</span>
          </div>
        </section>
      )}

      {snapshot.conflicts.length > 0 && (
        <div className="dhe-banner dhe-banner--conflict" role="alert">
          <strong>Conflicting Official Disclosures ({snapshot.conflicts.length}):</strong>{' '}
          Facility and biomedical notices disagree on current availability. Conflicting claims are
          shown side-by-side and marked Unverified until reconciled.
        </div>
      )}
      {snapshot.healthReport.counts.stale > 0 && (
        <div className="dhe-banner dhe-banner--stale" role="alert">
          <strong>Stale Data Visible ({snapshot.healthReport.counts.stale}):</strong> One or more
          equipment records have exceeded the 90-day verification threshold and are queued for
          re-verification.
        </div>
      )}
      {(snapshot.healthReport.counts.unavailable > 0 ||
        snapshot.healthReport.counts.missing_provenance > 0) && (
        <div className="dhe-banner dhe-banner--missing" role="alert">
          <strong>
            Missing or Unavailable Provenance (
            {snapshot.healthReport.counts.unavailable +
              snapshot.healthReport.counts.missing_provenance}
            ):
          </strong>{' '}
          Unreachable notices or incomplete citations are flagged explicitly and withheld from
          derived readiness indicators.
        </div>
      )}

      <section aria-label="Filter equipment inventory" className="dhe-filters">
        <div className="dhe-field">
          <label htmlFor="dhe-search">Search equipment / facility / reference</label>
          <input
            id="dhe-search"
            type="search"
            className="dhe-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. CT Scanner, Maval, PSA, CBNAAT..."
          />
        </div>
        <div className="dhe-field">
          <label htmlFor="dhe-state">State</label>
          <select
            id="dhe-state"
            className="dhe-select"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
          >
            <option value="all">All States</option>
            {filterOptions.states.map(([code, name]) => (
              <option key={code} value={code}>
                {name} ({code})
              </option>
            ))}
          </select>
        </div>
        <div className="dhe-field">
          <label htmlFor="dhe-district">District</label>
          <select
            id="dhe-district"
            className="dhe-select"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
          >
            <option value="all">All Districts</option>
            {filterOptions.districts.map((dist) => (
              <option key={dist} value={dist}>
                {dist}
              </option>
            ))}
          </select>
        </div>
        <div className="dhe-field">
          <label htmlFor="dhe-facility-type">Facility Type</label>
          <select
            id="dhe-facility-type"
            className="dhe-select"
            value={facilityTypeFilter}
            onChange={(e) => setFacilityTypeFilter(e.target.value)}
          >
            <option value="all">All Facilities</option>
            {Object.entries(FACILITY_TYPE_LABELS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="dhe-field">
          <label htmlFor="dhe-category">Equipment Category</label>
          <select
            id="dhe-category"
            className="dhe-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All Categories</option>
            {Object.entries(EQUIPMENT_CATEGORY_LABELS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="dhe-field">
          <label htmlFor="dhe-op-state">Operational State</label>
          <select
            id="dhe-op-state"
            className="dhe-select"
            value={operationalStateFilter}
            onChange={(e) => setOperationalStateFilter(e.target.value)}
          >
            <option value="all">All States</option>
            {Object.values(EQUIPMENT_STATE_META).map((meta) => (
              <option key={meta.id} value={meta.id}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>
        <div className="dhe-field">
          <label htmlFor="dhe-health">Source Health</label>
          <select
            id="dhe-health"
            className="dhe-select"
            value={healthFilter}
            onChange={(e) => setHealthFilter(e.target.value)}
          >
            <option value="all">All Health States</option>
            {Object.entries(HEALTH_STATE_LABELS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="dhe-field" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="dhe-btn" onClick={handleResetFilters}>
            Reset Filters
          </button>
        </div>
      </section>

      {lowBandwidth ? (
        <section aria-label="Compact low-bandwidth equipment digest" className="dhe-card">
          <h2>Low-Bandwidth Equipment Digest ({filteredItems.length})</h2>
          <p>
            Minimal text-only disclosure layout active. Showing {filteredItems.length} equipment
            item(s) with distinct states, provenance URLs, checksums, and verification dates.
          </p>
          {filteredItems.length === 0 ? (
            <p>No equipment records match your active filters.</p>
          ) : (
            filteredItems.map((item) => (
              <article key={item.equipment.id} style={{ marginBottom: '1rem' }}>
                <h3>{item.equipment.equipmentName}</h3>
                <pre className="dhe-pre">{buildLowBandwidthEquipmentDigest(item)}</pre>
              </article>
            ))
          )}
        </section>
      ) : (
        <>
          <div role="tablist" aria-label="Equipment portal views" className="dhe-tablist">
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`dhe-tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls={`dhe-panel-${tab.id}`}
                className="dhe-tab"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB 1: ACCESSIBLE INVENTORY TABLE & DETAILS */}
          <section
            id="dhe-panel-inventory"
            role="tabpanel"
            aria-labelledby="dhe-tab-inventory"
            hidden={activeTab !== 'inventory'}
          >
            <article className="dhe-card">
              <h2>Public Health Facility Equipment Inventory ({filteredItems.length})</h2>
              {filteredItems.length === 0 ? (
                <p>No equipment records match the active filter criteria.</p>
              ) : (
                <div className="dhe-table-wrap">
                  <table className="dhe-table">
                    <caption>
                      District equipment disclosures showing distinct Installed, Operational, Under
                      Maintenance, and Unverified states with provenance and verification dates
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Equipment</th>
                        <th scope="col">Facility &amp; District</th>
                        <th scope="col">Status</th>
                        <th scope="col">Effective Period</th>
                        <th scope="col">Source Health &amp; Last Verified</th>
                        <th scope="col">Inspect</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredItems.map((item) => {
                        const isSelected = selectedItem?.equipment.id === item.equipment.id;
                        const prov = item.primaryStatus?.provenance || item.equipment.provenance;
                        return (
                          <tr key={item.equipment.id} data-selected={isSelected}>
                            <th scope="row" data-label="Equipment">
                              <strong>{item.equipment.equipmentName}</strong>
                              <div className="dhe-mono">{item.equipment.equipmentCode}</div>
                            </th>
                            <td data-label="Facility & District">
                              <div>{item.location?.facilityName || 'Unknown facility'}</div>
                              <div>
                                {item.location?.district}, {item.location?.stateCode}
                              </div>
                            </td>
                            <td data-label="Status">
                              <EquipmentStateBadge state={item.effectiveOperationalState} />
                              <div style={{ marginTop: '0.25rem', fontSize: '0.8rem' }}>
                                {item.primaryStatus?.stateSummary}
                              </div>
                            </td>
                            <td data-label="Effective Period">
                              <div>{item.effectivePeriod?.label || 'Unspecified'}</div>
                              <div className="dhe-mono">
                                {item.effectivePeriod?.effectiveFrom || 'N/A'} →{' '}
                                {item.effectivePeriod?.effectiveTo || 'Open'}
                              </div>
                            </td>
                            <td data-label="Source Health & Last Verified">
                              <HealthBadge state={item.overallHealth} />
                              <div style={{ marginTop: '0.25rem' }}>
                                Verified: {prov?.lastVerifiedDate || 'Missing'}
                              </div>
                              <div>
                                <SafeOfficialLink
                                  url={prov?.sourceUrl}
                                  label={prov?.sourceName || 'Source'}
                                />
                              </div>
                            </td>
                            <td data-label="Inspect">
                              <button
                                type="button"
                                className="dhe-btn"
                                aria-pressed={isSelected}
                                onClick={() => setSelectedEquipmentId(item.equipment.id)}
                              >
                                {isSelected ? 'Selected' : 'View Details'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </article>

            {selectedItem && (
              <>
                <article className="dhe-card">
                  <div className="dhe-badge-row" style={{ marginBottom: '0.5rem' }}>
                    <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                    <EquipmentStateBadge state={selectedItem.effectiveOperationalState} />
                    <HealthBadge state={selectedItem.overallHealth} />
                  </div>
                  <h3>
                    {selectedItem.equipment.equipmentName} (
                    <span className="dhe-mono">{selectedItem.equipment.equipmentCode}</span>)
                  </h3>
                  <p>
                    <strong>Facility:</strong> {selectedItem.location?.facilityName} (
                    {FACILITY_TYPE_LABELS[selectedItem.location?.facilityType] ||
                      selectedItem.location?.facilityType}
                    ) · <strong>Governing Authority:</strong> {selectedItem.authority?.name}
                  </p>
                  <p>
                    <strong>Department / Spec:</strong> {selectedItem.equipment.departmentUnit} ·{' '}
                    {selectedItem.equipment.manufacturerOrModelSpec} ·{' '}
                    <strong>Sanctioned Qty:</strong> {selectedItem.equipment.quantitySanctioned}
                  </p>
                  <p>
                    <strong>Effective Period:</strong> {selectedItem.effectivePeriod?.label} (
                    <span className="dhe-mono">
                      {selectedItem.effectivePeriod?.effectiveFrom} →{' '}
                      {selectedItem.effectivePeriod?.effectiveTo || 'Open'}
                    </span>
                    ) · <strong>Jurisdiction:</strong>{' '}
                    {selectedItem.jurisdictionBoundary.reasons.join(' ')}
                  </p>

                  {selectedItem.itemConflicts.length > 0 && (
                    <div className="dhe-banner dhe-banner--conflict" role="alert">
                      <strong>Side-by-Side Official Conflict:</strong>
                      <ul>
                        {selectedItem.statuses.map((st) => (
                          <li key={st.id}>
                            <strong>{st.provenance?.sourceName}:</strong>{' '}
                            <EquipmentStateBadge state={st.operationalState} /> — {st.stateSummary} (
                            Verified: {st.provenance?.lastVerifiedDate})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <h4>Supporting Official Disclosures, Maintenance &amp; Procurement Records</h4>
                  <div className="dhe-two-col">
                    {selectedItem.documents.map((doc) => (
                      <div key={doc.id} className="dhe-card" style={{ marginBottom: 0 }}>
                        <div className="dhe-badge-row" style={{ marginBottom: '0.4rem' }}>
                          <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                          <span className="dhe-badge dhe-badge--installed">
                            {DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType}
                          </span>
                        </div>
                        <p>
                          <strong>{doc.title}</strong>
                        </p>
                        <p>{doc.summary}</p>
                        <ProvenanceInspector
                          citation={
                            selectedItem.materialClaims.find(
                              (c) => c.claimId === `claim-doc-${doc.id}`,
                            )?.citation
                          }
                        />
                      </div>
                    ))}
                  </div>
                </article>

                <article className="dhe-card">
                  <div className="dhe-badge-row" style={{ marginBottom: '0.5rem' }}>
                    <LayerBadge layer={DATA_LAYERS.DERIVED} />
                  </div>
                  <h3>Derived Readiness Indicators &amp; Material Claims Provenance</h3>
                  {selectedItem.derived.indicatorStatus !== 'computed' ? (
                    <p className="dhe-banner dhe-banner--conflict">
                      <strong>Derived Indicator Withheld:</strong>{' '}
                      {selectedItem.derived.withheldReason}
                    </p>
                  ) : (
                    <p>
                      <strong>Planning Advisory (Derived — Not Official Certification):</strong>{' '}
                      {selectedItem.derived.planningAdvisory} ·{' '}
                      <strong>Days Since Verification:</strong>{' '}
                      {selectedItem.derived.daysSinceLastVerification ?? 'N/A'}d ·{' '}
                      <strong>Procurement Linked:</strong>{' '}
                      {selectedItem.derived.evidenceCompleteness.hasProcurementRecord
                        ? 'Yes'
                        : 'No'}
                    </p>
                  )}

                  <div className="dhe-table-wrap">
                    <table className="dhe-table">
                      <caption>
                        Every material claim linked to its official source, document version,
                        checksum, and last-verified date
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col">Material Claim</th>
                          <th scope="col">Claimed Value</th>
                          <th scope="col">Data Layer</th>
                          <th scope="col">Source &amp; Last Verified</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedItem.materialClaims.map((claim) => (
                          <tr key={claim.claimId}>
                            <th scope="row" data-label="Material Claim">
                              {claim.claimType}
                            </th>
                            <td data-label="Claimed Value">{claim.valueDisplay}</td>
                            <td data-label="Data Layer">
                              <LayerBadge layer={claim.dataLayer} />
                            </td>
                            <td data-label="Source & Last Verified">
                              <div>
                                <span className="dhe-mono">{claim.citation.referenceNumber}</span> ·
                                Verified: {claim.citation.lastVerifiedDate || 'Missing'} · v
                                {claim.citation.documentVersion || 'N/A'}
                              </div>
                              <div>
                                <SafeOfficialLink
                                  url={claim.citation.sourceUrl}
                                  label={claim.citation.sourceName}
                                />
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>

                <article className="dhe-card">
                  <div className="dhe-badge-row" style={{ marginBottom: '0.5rem' }}>
                    <LayerBadge layer={DATA_LAYERS.PUBLIC_SUBMISSION} />
                  </div>
                  <h3>Separate Public Submissions (Unverified)</h3>
                  {selectedItem.publicSubmissions.length === 0 ? (
                    <p>No public reports recorded for this equipment item.</p>
                  ) : (
                    <ul>
                      {selectedItem.publicSubmissions.map((sub) => (
                        <li key={sub.id}>
                          <strong>{sub.submittedAt}</strong> ({sub.status},{' '}
                          <code>verifiedOfficial: false</code>): {sub.summary}
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              </>
            )}
          </section>

          {/* TAB 2: TIMELINES & IMMUTABLE UPDATE HISTORY */}
          <section
            id="dhe-panel-timelines"
            role="tabpanel"
            aria-labelledby="dhe-tab-timelines"
            hidden={activeTab !== 'timelines'}
          >
            <article className="dhe-card">
              <h2>Equipment Disclosure, Maintenance &amp; Procurement Timeline</h2>
              <p>
                Reverse-chronological record of published facility disclosures, maintenance
                notices, procurement orders, archived revisions, and unverified public reports.
              </p>
              <ol className="dhe-timeline">
                {snapshot.timeline.map((ev) => (
                  <li key={ev.id} className="dhe-timeline-item">
                    <div className="dhe-badge-row" style={{ marginBottom: '0.35rem' }}>
                      <LayerBadge layer={ev.dataLayer} />
                      <span className="dhe-mono">{ev.timestamp}</span>
                      {ev.documentVersion && (
                        <span className="dhe-badge dhe-badge--installed">v{ev.documentVersion}</span>
                      )}
                    </div>
                    <strong>{ev.title}</strong> — {ev.equipmentName} ({ev.facilityName})
                    <p style={{ margin: '0.35rem 0' }}>{ev.detail}</p>
                    <div className="dhe-mono">
                      Verified: {ev.lastVerifiedDate} ·{' '}
                      {ev.checksum ? `Checksum: ${ev.checksum.slice(0, 20)}…` : 'No checksum'}{' '}
                      {ev.sourceUrl && (
                        <>
                          · <SafeOfficialLink url={ev.sourceUrl} label="Official Source" />
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </article>

            <article className="dhe-card">
              <h2>Immutable Version Diffs &amp; Closed Effective Periods</h2>
              {snapshot.inventoryItems.every((i) => i.versionHistory.length === 0) ? (
                <p>No superseded versions recorded yet.</p>
              ) : (
                snapshot.inventoryItems
                  .filter((i) => i.versionHistory.length > 0)
                  .map((item) => (
                    <div key={item.equipment.id} style={{ marginBottom: '1rem' }}>
                      <h3>{item.equipment.equipmentName}</h3>
                      {item.versionHistory.map((vh) => (
                        <div key={`${vh.priorId}-${vh.currentId}`}>
                          <p>
                            <span className="dhe-mono">{vh.logicalSeriesId}</span> ·{' '}
                            <strong>v{vh.priorVersion}</strong> ({vh.priorEffectiveFrom} →{' '}
                            {vh.priorEffectiveTo || 'superseded'}) →{' '}
                            <strong>v{vh.currentVersion}</strong> ({vh.currentEffectiveFrom})
                          </p>
                          <div className="dhe-table-wrap">
                            <table className="dhe-table">
                              <thead>
                                <tr>
                                  <th scope="col">Changed Field</th>
                                  <th scope="col">Archived Prior Value</th>
                                  <th scope="col">Current Active Value</th>
                                </tr>
                              </thead>
                              <tbody>
                                {vh.diffs.map((d) => (
                                  <tr key={d.field}>
                                    <th scope="row" data-label="Changed Field" className="dhe-mono">
                                      {d.field}
                                    </th>
                                    <td data-label="Archived Prior Value">
                                      {String(d.previousValue)}
                                    </td>
                                    <td data-label="Current Active Value">
                                      {String(d.currentValue)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ))}
                    </div>
                  ))
              )}
            </article>
          </section>

          {/* TAB 3: INGESTION, DEDUPLICATION & SOURCE HEALTH */}
          <section
            id="dhe-panel-ingestion"
            role="tabpanel"
            aria-labelledby="dhe-tab-ingestion"
            hidden={activeTab !== 'ingestion'}
          >
            <article className="dhe-card">
              <h2>Ingestion Validation, Deduplication &amp; Source-Health Monitor</h2>
              <p>
                Executes extract adaptation, linkage checks, SHA-256 deduplication, immutable
                version archival, and patient-PII / non-official-URL rejection.
              </p>
              <button
                type="button"
                className="dhe-btn dhe-btn--primary"
                disabled={!hasPermission(role, PERMISSIONS.RUN_INGESTION_BATCH)}
                onClick={handleRunIngestionBatch}
              >
                Run Sample Facility Extract Ingestion Batch
              </button>
              {!hasPermission(role, PERMISSIONS.RUN_INGESTION_BATCH) && (
                <p style={{ marginTop: '0.5rem' }}>
                  Permission boundary enforced: switch preview role to{' '}
                  <strong>Data Registry Editor</strong> or <strong>Portal Maintainer</strong> to
                  run batch ingestion.
                </p>
              )}

              {ingestionOutcome && (
                <div className="dhe-banner dhe-banner--ok" style={{ marginTop: '0.75rem' }}>
                  <strong>Batch Summary:</strong> Accepted {ingestionOutcome.accepted.length} ·
                  Superseded {ingestionOutcome.superseded.length} · Duplicates Skipped{' '}
                  {ingestionOutcome.duplicatesSkipped.length} · Rejected{' '}
                  {ingestionOutcome.rejected.length}
                  {ingestionOutcome.rejected.length > 0 && (
                    <ul>
                      {ingestionOutcome.rejected.map((rej) => (
                        <li key={rej.id}>
                          Rejected <span className="dhe-mono">{rej.id}</span>:{' '}
                          {rej.errors.join('; ')}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <h3>Source-Health &amp; Linkage Diagnostics ({snapshot.healthReport.checks.length})</h3>
              <div className="dhe-table-wrap">
                <table className="dhe-table">
                  <thead>
                    <tr>
                      <th scope="col">Record ID</th>
                      <th scope="col">Entity Type</th>
                      <th scope="col">Health State</th>
                      <th scope="col">Last Verified</th>
                      <th scope="col">Diagnostic</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.healthReport.checks.map((chk) => (
                      <tr key={chk.recordId}>
                        <th scope="row" data-label="Record ID" className="dhe-mono">
                          {chk.recordId}
                        </th>
                        <td data-label="Entity Type">{chk.entityType}</td>
                        <td data-label="Health State">
                          <HealthBadge state={chk.healthState} />
                        </td>
                        <td data-label="Last Verified">{chk.lastVerifiedDate || 'Missing'}</td>
                        <td data-label="Diagnostic">{chk.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          </section>

          {/* TAB 4: MODERATION, EDITORIAL REVIEW & PUBLIC SUBMISSIONS */}
          <section
            id="dhe-panel-moderation"
            role="tabpanel"
            aria-labelledby="dhe-tab-moderation"
            hidden={activeTab !== 'moderation'}
          >
            <div className="dhe-two-col">
              <article className="dhe-card">
                <h2>Submit Public Equipment Notice (Auto-Redacted)</h2>
                <p>
                  Public submissions are kept strictly separate from official disclosures (
                  <code>verifiedOfficial: false</code>). Patient names, ABHA/UHID/MRN IDs, clinical
                  diagnoses, and phone numbers are automatically redacted before queuing.
                </p>
                <form onSubmit={handlePublicSubmit}>
                  <div className="dhe-field" style={{ marginBottom: '0.65rem' }}>
                    <label htmlFor="dhe-sub-equipment">Equipment &amp; Facility</label>
                    <select
                      id="dhe-sub-equipment"
                      className="dhe-select"
                      value={subEquipmentId}
                      onChange={(e) => setSubEquipmentId(e.target.value)}
                    >
                      {dataset.equipmentItems.map((eq) => (
                        <option key={eq.id} value={eq.id}>
                          {eq.equipmentName} ({eq.equipmentCode})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="dhe-field" style={{ marginBottom: '0.65rem' }}>
                    <label htmlFor="dhe-sub-kind">Report Category</label>
                    <select
                      id="dhe-sub-kind"
                      className="dhe-select"
                      value={subKind}
                      onChange={(e) => setSubKind(e.target.value)}
                    >
                      <option value="reported_unavailable">Reported Unavailable on Site</option>
                      <option value="notice_mismatch">Notice Board / Portal Mismatch</option>
                      <option value="maintenance_update">Maintenance Notice Update</option>
                    </select>
                  </div>
                  <div className="dhe-field" style={{ marginBottom: '0.65rem' }}>
                    <label htmlFor="dhe-sub-summary">Observation summary (no patient data)</label>
                    <textarea
                      id="dhe-sub-summary"
                      className="dhe-textarea"
                      rows={3}
                      value={subSummary}
                      onChange={(e) => setSubSummary(e.target.value)}
                      placeholder="Describe facility noticeboard or equipment availability mismatch without any patient or staff personal details..."
                    />
                  </div>
                  <div className="dhe-field" style={{ marginBottom: '0.75rem' }}>
                    <label htmlFor="dhe-sub-url">
                      Optional official portal URL (.gov.in / .nic.in)
                    </label>
                    <input
                      id="dhe-sub-url"
                      type="url"
                      className="dhe-input"
                      value={subUrl}
                      onChange={(e) => setSubUrl(e.target.value)}
                      placeholder="https://arogya.maharashtra.gov.in/..."
                    />
                  </div>
                  <button type="submit" className="dhe-btn dhe-btn--primary">
                    Submit to Moderation Queue
                  </button>
                </form>
                {subNotice && (
                  <p className="dhe-banner" role="status" style={{ marginTop: '0.65rem' }}>
                    {subNotice}
                  </p>
                )}
              </article>

              <article className="dhe-card">
                <h2>Editorial Moderation Queue ({snapshot.reviewQueue.length})</h2>
                {!hasPermission(role, PERMISSIONS.VIEW_MODERATION_QUEUE) ? (
                  <p>
                    Permission boundary enforced: switch role to{' '}
                    <strong>Facility Observer / Contributor</strong>,{' '}
                    <strong>Editorial Moderator / Reviewer</strong>, or higher to inspect and triage
                    conflicting or sensitive records.
                  </p>
                ) : (
                  snapshot.reviewQueue.map((item) => {
                    const allowedNext = ALLOWED_REVIEW_TRANSITIONS[item.status] || [];
                    return (
                      <div key={item.id} className="dhe-card" style={{ marginBottom: '0.65rem' }}>
                        <p>
                          <strong className="dhe-mono">{item.id}</strong> ·{' '}
                          <span className="dhe-badge dhe-badge--stale">{item.category}</span> ·{' '}
                          <strong>Status:</strong> {item.status}
                        </p>
                        <p>{item.summary}</p>
                        {hasPermission(role, PERMISSIONS.TRIAGE_MODERATION_ITEM) &&
                          allowedNext.length > 0 && (
                            <div className="dhe-toolbar">
                              {allowedNext.map((next) => (
                                <button
                                  key={next}
                                  type="button"
                                  className="dhe-btn"
                                  onClick={() => handleTransitionModeration(item.id, next)}
                                >
                                  Transition → {next}
                                </button>
                              ))}
                            </div>
                          )}
                      </div>
                    );
                  })
                )}
              </article>
            </div>
          </section>

          {/* TAB 5: RETENTION, CORRECTION WORKFLOWS & PUBLIC EXPORTS */}
          <section
            id="dhe-panel-governance"
            role="tabpanel"
            aria-labelledby="dhe-tab-governance"
            hidden={activeTab !== 'governance'}
          >
            <article className="dhe-card">
              <h2>Retention, Correction &amp; Update Workflows</h2>
              <ul>
                <li>
                  <strong>Official Disclosures:</strong> {RETENTION_POLICY.officialRecords}
                </li>
                <li>
                  <strong>Derived Indicators:</strong> {RETENTION_POLICY.derivedIndicators}
                </li>
                <li>
                  <strong>Public Submissions:</strong> {RETENTION_POLICY.publicSubmissions}
                </li>
                <li>
                  <strong>Zero Patient Data:</strong> {RETENTION_POLICY.patientAndPersonalPii}
                </li>
                <li>
                  <strong>Correction Workflow:</strong> {RETENTION_POLICY.correctionWorkflow}
                </li>
                <li>
                  <strong>Update Workflow:</strong> {RETENTION_POLICY.updateWorkflow}
                </li>
                <li>
                  <strong>Browser Overlay Key:</strong>{' '}
                  <span className="dhe-mono">{STORAGE_KEY}</span>
                </li>
              </ul>

              <div className="dhe-toolbar" style={{ marginTop: '0.85rem' }}>
                <button
                  type="button"
                  className="dhe-btn dhe-btn--primary"
                  onClick={() =>
                    triggerDownload(
                      'district-health-equipment-inventory.csv',
                      exportEquipmentCsv(filteredItems),
                      'text/csv;charset=utf-8',
                    )
                  }
                >
                  Export Public CSV (with Source &amp; Disclaimer)
                </button>
                <button
                  type="button"
                  className="dhe-btn"
                  onClick={() =>
                    triggerDownload(
                      'district-health-equipment-inventory.json',
                      exportEquipmentJson(snapshot, {
                        includePublicSubmissions: includePublicExport,
                        role,
                      }),
                      'application/json;charset=utf-8',
                    )
                  }
                >
                  Export Safe JSON Bundle
                </button>
                {hasPermission(role, PERMISSIONS.EXPORT_PUBLIC_SUBMISSIONS) && (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <input
                      type="checkbox"
                      checked={includePublicExport}
                      onChange={(e) => setIncludePublicExport(e.target.checked)}
                    />
                    Include unverified public submissions in JSON
                  </label>
                )}
              </div>

              <p style={{ marginTop: '1rem' }}>
                Complete data schemas, ingestion deduplication rules, retention periods, and
                correction procedures are documented in{' '}
                <code>docs/issue-5609-district-health-equipment-portal.md</code>.
              </p>
            </article>
          </section>
        </>
      )}
    </div>
  );
}
