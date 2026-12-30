/**
 * @file HostelMaintenanceDisclosureDashboard.jsx
 * @description Main accessible dashboard for Public Government Hostel Maintenance,
 * Occupancy and Essential Service Disclosure (#5618).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ComparisonPanel,
  EvidenceAndPrivacyPanel,
  ObservationsAndReviewPanel,
  OverviewPanel,
  SourceHealthAndIngestionPanel,
  TimelineAndVersionsPanel,
} from './DashboardPanels.jsx';
import {
  buildHostelProfiles,
  buildTraceabilityAudit,
  filterHostelProfiles,
} from './dashboardEngine.js';
import { createInitialHostelDataset } from './dataset.js';
import { buildEntityIndexes, ingestAuthorityBatch } from './ingestion.js';
import {
  EDITORIAL_ROLES,
  buildEvidenceBundleCsv,
  buildEvidenceBundleJson,
  createUserObservation,
  transitionEditorialReviewItem,
} from './privacy.js';
import {
  DATA_LAYER_META,
  DEFAULT_REFERENCE_DATE,
  OUT_OF_SCOPE_DISCLAIMER,
  SCHEMA_VERSION,
} from './schemas.js';
import {
  clearDashboardOverlay,
  createEmptyOverlay,
  loadDashboardOverlay,
  saveDashboardOverlay,
} from './storage.js';
import './dashboard.css';

const TABS = [
  { id: 'overview', label: 'Overview & Profiles' },
  { id: 'compare', label: 'Compare Facilities' },
  { id: 'timeline', label: 'Timeline & Versions' },
  { id: 'health', label: 'Source Health & Ingestion' },
  { id: 'review', label: 'Observations & Review' },
  { id: 'privacy', label: 'Evidence & Privacy' },
];

const INITIAL_FILTERS = {
  search: '',
  stateCode: 'all',
  district: 'all',
  authorityId: 'all',
  recordState: 'all',
  capacityMode: 'all',
};

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return true;
}

export default function HostelMaintenanceDisclosureDashboard({
  initialDataset = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const seedDataset = useMemo(() => initialDataset || createInitialHostelDataset(), [initialDataset]);
  const [activeTab, setActiveTab] = useState('overview');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [role, setRole] = useState(EDITORIAL_ROLES.EDITORIAL_REVIEWER);
  const [exportIncludeObservations, setExportIncludeObservations] = useState(false);
  const [overlay, setOverlay] = useState(() => loadDashboardOverlay(seedDataset.initialReviewQueue || []));
  const [lastIngestionReport, setLastIngestionReport] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef({});

  useEffect(() => {
    saveDashboardOverlay(overlay);
  }, [overlay]);

  // Combine immutable seed dataset with any validated overlay records applied in this browser session.
  const effectiveDataset = useMemo(() => {
    const mergedDocs = [...seedDataset.documents];
    for (const incoming of overlay.ingestedDocuments || []) {
      const idx = mergedDocs.findIndex((d) => d.logicalSeriesId === incoming.logicalSeriesId);
      if (idx === -1) mergedDocs.push(incoming);
      else mergedDocs[idx] = incoming;
    }
    const mergedStatuses = [...seedDataset.statuses];
    for (const incoming of overlay.ingestedStatuses || []) {
      const idx = mergedStatuses.findIndex((s) => s.logicalSeriesId === incoming.logicalSeriesId);
      if (idx === -1) mergedStatuses.push(incoming);
      else mergedStatuses[idx] = incoming;
    }
    return {
      ...seedDataset,
      documents: mergedDocs,
      statuses: mergedStatuses,
    };
  }, [seedDataset, overlay.ingestedDocuments, overlay.ingestedStatuses]);

  const indexes = useMemo(() => buildEntityIndexes(effectiveDataset), [effectiveDataset]);
  const profiles = useMemo(
    () => buildHostelProfiles(effectiveDataset, referenceDate),
    [effectiveDataset, referenceDate],
  );
  const filteredProfiles = useMemo(
    () => filterHostelProfiles(profiles, filters),
    [profiles, filters],
  );
  const traceability = useMemo(
    () => buildTraceabilityAudit(effectiveDataset, referenceDate),
    [effectiveDataset, referenceDate],
  );

  const stateOptions = useMemo(
    () =>
      Array.from(
        new Set(profiles.map((p) => p.jurisdiction?.stateCode).filter(Boolean)),
      ).sort(),
    [profiles],
  );
  const districtOptions = useMemo(() => {
    return Array.from(
      new Set(
        profiles
          .filter((p) => filters.stateCode === 'all' || p.jurisdiction?.stateCode === filters.stateCode)
          .map((p) => p.jurisdiction?.district)
          .filter(Boolean),
      ),
    ).sort();
  }, [profiles, filters.stateCode]);

  const bundlePreview = useMemo(
    () =>
      buildEvidenceBundleJson({
        profiles: filteredProfiles,
        documents: effectiveDataset.documents,
        referenceDate,
        includeUserObservations: exportIncludeObservations,
        userObservations: overlay.userObservations,
        auditTrail: overlay.auditTrail,
        jurisdictionScope:
          filters.district !== 'all'
            ? `${filters.stateCode}/${filters.district}`
            : filters.stateCode,
      }),
    [
      filteredProfiles,
      effectiveDataset.documents,
      referenceDate,
      exportIncludeObservations,
      overlay.userObservations,
      overlay.auditTrail,
      filters.district,
      filters.stateCode,
    ],
  );

  function announce(msg, isError = false) {
    setFeedback({ text: msg, isError });
    setAnnouncement(msg);
  }

  function handleFilterChange(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  }

  function handleRunIngestion(batch, dryRun) {
    const entries = batch.buildEntries(effectiveDataset);
    const result = ingestAuthorityBatch(effectiveDataset, entries, { referenceDate, dryRun });
    setLastIngestionReport({ ...result, batchLabel: batch.label });

    if (!dryRun) {
      const seedDocIds = new Set(seedDataset.documents.map((d) => d.id));
      const seedStatusIds = new Set(seedDataset.statuses.map((s) => s.id));
      const changedDocs = result.nextDataset.documents.filter((d) => !seedDocIds.has(d.id));
      const changedStatuses = result.nextDataset.statuses.filter((s) => !seedStatusIds.has(s.id));
      if (changedDocs.length > 0 || changedStatuses.length > 0) {
        setOverlay((prev) => ({
          ...prev,
          ingestedDocuments: changedDocs,
          ingestedStatuses: changedStatuses,
        }));
      }
      announce(
        `Applied batch "${batch.label}": ${result.summary.inserted} inserted, ${result.summary.updatedNewVersion} updated, ${result.summary.skippedDuplicate} duplicate skipped, ${result.summary.rejectedValidation + result.summary.rejectedCollision + result.summary.rejectedRegression} rejected.`,
      );
    } else {
      announce(`Dry run complete for "${batch.label}". No records were persisted.`);
    }
  }

  function handleSubmitObservation(payload) {
    const { observation, reviewItem } = createUserObservation(payload);
    setOverlay((prev) => ({
      ...prev,
      userObservations: [observation, ...prev.userObservations],
      reviewQueue: [reviewItem, ...prev.reviewQueue],
    }));
    announce(
      observation.wasRedacted
        ? 'Observation redacted and held for human editorial review (never overwrites official records).'
        : 'Observation queued separately for human editorial review.',
    );
  }

  function handleReviewTransition(itemId, targetStatus, note) {
    const target = overlay.reviewQueue.find((item) => item.id === itemId);
    const result = transitionEditorialReviewItem(target, {
      targetStatus,
      actorRole: role,
      note,
    });
    if (!result.ok) {
      announce(result.error, true);
      return false;
    }
    setOverlay((prev) => ({
      ...prev,
      reviewQueue: prev.reviewQueue.map((item) =>
        item.id === itemId ? result.updatedItem : item,
      ),
      auditTrail: [result.auditEntry, ...prev.auditTrail],
    }));
    announce(`Editorial review item moved to "${targetStatus}". Audit trail recorded.`);
    return true;
  }

  function handleDownloadJson() {
    const filename = `hostel-disclosure-evidence-${referenceDate}.json`;
    triggerDownload(filename, JSON.stringify(bundlePreview, null, 2), 'application/json');
    announce(`Downloaded ${filename} (SHA-256 checksum embedded).`);
  }

  function handleDownloadCsv() {
    const csv = buildEvidenceBundleCsv({
      profiles: filteredProfiles,
      referenceDate,
      includeUserObservations: exportIncludeObservations,
      userObservations: overlay.userObservations,
    });
    const filename = `hostel-disclosure-evidence-${referenceDate}.csv`;
    triggerDownload(filename, csv, 'text/csv;charset=utf-8');
    announce(`Downloaded formula-safe ${filename}.`);
  }

  function handleResetOverlay() {
    clearDashboardOverlay();
    setOverlay(createEmptyOverlay(seedDataset.initialReviewQueue || []));
    setLastIngestionReport(null);
    announce('Cleared local observations, editorial overrides, and sandbox ingestion records.');
  }

  return (
    <main className="hmd-root">
      <Link to="/learn" className="hmd-back">
        ← Back to Civic Guides &amp; Dashboards
      </Link>

      <header className="hmd-header">
        <div className="hmd-header-row">
          <div>
            <p className="hmd-kicker">
              NSOC26 Transparency Dashboard · Schema v{SCHEMA_VERSION} · Illustrative Reference Catalog
            </p>
            <h1>Public Government Hostel Maintenance, Occupancy &amp; Essential Service Disclosure</h1>
            <p className="hmd-lead">
              Connects authority-published notices, maintenance schedules, inspection records,
              occupancy rules, essential service disclosures, and institutional grievance desks —
              with explicit source provenance, version history, conflict preservation, and human
              editorial review.
            </p>
          </div>
        </div>

        <div className="hmd-guardrail" role="note">
          <strong>Important Boundaries:</strong> {OUT_OF_SCOPE_DISCLAIMER} Sample records shown
          below are illustrative disclosures linked to official Indian government portal domains for
          demonstration and verification.
        </div>

        <div className="hmd-layer-strip" aria-label="Three separated data layers">
          {Object.values(DATA_LAYER_META).map((meta) => (
            <div key={meta.id} className={`hmd-layer-card hmd-layer-card--${meta.id}`}>
              <strong>{meta.label}</strong>
              <span className="hmd-muted">{meta.description}</span>
            </div>
          ))}
        </div>
      </header>

      <section className="hmd-kpi-grid" aria-label="Disclosure summary indicators">
        <div className="hmd-kpi">
          <div className="hmd-kpi-val">{profiles.length}</div>
          <div className="hmd-kpi-label">Indexed Hostels</div>
        </div>
        <div className="hmd-kpi hmd-kpi--ok">
          <div className="hmd-kpi-val">{traceability.liveCapacityFeedsCount}</div>
          <div className="hmd-kpi-label">Authority Live Feeds (Not Live Otherwise)</div>
        </div>
        <div className="hmd-kpi hmd-kpi--alert">
          <div className="hmd-kpi-val">{traceability.conflictingCount}</div>
          <div className="hmd-kpi-label">Conflicting Disclosures</div>
        </div>
        <div className="hmd-kpi hmd-kpi--warn">
          <div className="hmd-kpi-val">{traceability.staleCount}</div>
          <div className="hmd-kpi-label">Stale / Expired Hostels</div>
        </div>
        <div className="hmd-kpi">
          <div className="hmd-kpi-val">{traceability.unavailableCount}</div>
          <div className="hmd-kpi-label">Unavailable Sources</div>
        </div>
        <div className="hmd-kpi hmd-kpi--ok">
          <div className="hmd-kpi-val">{traceability.traceabilityPct}%</div>
          <div className="hmd-kpi-label">Source &amp; Review Date Traceable</div>
        </div>
      </section>

      <div aria-live="polite" className="hmd-sr-only">
        {announcement}
      </div>

      {feedback && (
        <div
          className={`hmd-feedback ${feedback.isError ? 'hmd-feedback--error' : ''}`}
          role={feedback.isError ? 'alert' : 'status'}
        >
          {feedback.text}
        </div>
      )}

      <nav className="hmd-tablist" role="tablist" aria-label="Hostel disclosure dashboard views">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            id={`hmd-tab-${tab.id}`}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            aria-controls={`hmd-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className="hmd-tab"
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div
        id={`hmd-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`hmd-tab-${activeTab}`}
      >
        {activeTab === 'overview' && (
          <OverviewPanel
            filteredProfiles={filteredProfiles}
            filters={filters}
            onFilterChange={handleFilterChange}
            onResetFilters={() => setFilters(INITIAL_FILTERS)}
            stateOptions={stateOptions}
            districtOptions={districtOptions}
            authorities={effectiveDataset.authorities}
            userObservations={overlay.userObservations}
          />
        )}
        {activeTab === 'compare' && <ComparisonPanel profiles={profiles} />}
        {activeTab === 'timeline' && (
          <TimelineAndVersionsPanel
            dataset={effectiveDataset}
            userObservations={overlay.userObservations}
          />
        )}
        {activeTab === 'health' && (
          <SourceHealthAndIngestionPanel
            dataset={effectiveDataset}
            referenceDate={referenceDate}
            indexes={indexes}
            lastIngestionReport={lastIngestionReport}
            onRunIngestion={handleRunIngestion}
          />
        )}
        {activeTab === 'review' && (
          <ObservationsAndReviewPanel
            facilities={effectiveDataset.facilities}
            userObservations={overlay.userObservations}
            reviewQueue={overlay.reviewQueue}
            auditTrail={overlay.auditTrail}
            role={role}
            onRoleChange={setRole}
            onSubmitObservation={handleSubmitObservation}
            onReviewTransition={handleReviewTransition}
          />
        )}
        {activeTab === 'privacy' && (
          <EvidenceAndPrivacyPanel
            traceability={traceability}
            exportIncludeObservations={exportIncludeObservations}
            onToggleExportObservations={setExportIncludeObservations}
            bundlePreview={bundlePreview}
            onDownloadJson={handleDownloadJson}
            onDownloadCsv={handleDownloadCsv}
            onResetOverlay={handleResetOverlay}
          />
        )}
      </div>

      <footer className="hmd-footer">
        <strong>Reference Date:</strong> {referenceDate} · <strong>Storage:</strong> Browser local
        overlay only (<code>civicbridge_hostel_maintenance_disclosure_v1</code>) for user
        observations, editorial queue actions, and sandbox ingestion runs. No automatic submission
        to government portals occurs.
      </footer>
    </main>
  );
}
