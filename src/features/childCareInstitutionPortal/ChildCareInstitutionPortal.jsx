/**
 * @file ChildCareInstitutionPortal.jsx
 * @description Public directory, inspection summary explorer, corrective-action
 * disclosure tracker, authority/steps guide, and safe reporting route for
 * Child Care Institutions under the JJ Act, 2015 (Issue #6462).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { SAMPLE_INSTITUTIONS, STATE_PROFILES } from './catalog.js';
import {
  buildSafeCsvExport,
  buildSafeExportPayload,
  computeSummaryMetrics,
  enrichInstitutions,
  filterInstitutions,
  getDistrictOptions,
} from './engine.js';
import {
  AuthorityGuidancePanel,
  OfficialSourcesPanel,
  SafeReportingPanel,
} from './SafeReportingAndGuidance.jsx';
import {
  CORRECTIVE_ACTION_STATUSES,
  INSPECTION_STATUSES,
  INSTITUTION_TYPES,
  RECOGNITION_STATUSES,
  SOURCE_HEALTH_STATUSES,
} from './schema.js';
import {
  clearLocalReferences,
  loadLocalReferences,
  saveLocalReferences,
} from './storage.js';
import './portal.css';

const TABS = Object.freeze([
  { id: 'directory', label: 'Public CCI Directory' },
  { id: 'authority', label: 'Authority, Steps & Documents' },
  { id: 'reporting', label: 'Safe Reporting Route' },
  { id: 'sources', label: 'Official Sources & Limits' },
]);

function toneClass(tone) {
  if (tone === 'ok') return 'cci-badge-ok';
  if (tone === 'warn') return 'cci-badge-warn';
  if (tone === 'alert') return 'cci-badge-alert';
  return 'cci-badge-muted';
}

function triggerFileDownload(content, filename, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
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

export default function ChildCareInstitutionPortal({
  institutions = SAMPLE_INSTITUTIONS,
  referenceDate,
  dataError = '',
}) {
  const [activeTab, setActiveTab] = useState('directory');
  const [query, setQuery] = useState('');
  const [stateCode, setStateCode] = useState('ALL');
  const [district, setDistrict] = useState('ALL');
  const [institutionType, setInstitutionType] = useState('ALL');
  const [recognitionStatus, setRecognitionStatus] = useState('ALL');
  const [sourceHealthFilter, setSourceHealthFilter] = useState('ALL');
  const [onlyOpenActions, setOnlyOpenActions] = useState(false);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [statusMessage, setStatusMessage] = useState('');

  const [storageState, setStorageState] = useState(() => loadLocalReferences());
  const tabRefs = useRef({});

  useEffect(() => {
    saveLocalReferences(storageState.references);
  }, [storageState.references]);

  const enriched = useMemo(
    () => enrichInstitutions(institutions, referenceDate),
    [institutions, referenceDate]
  );

  const metrics = useMemo(() => computeSummaryMetrics(enriched), [enriched]);

  const districtOptions = useMemo(
    () => getDistrictOptions(stateCode, institutions),
    [stateCode, institutions]
  );

  const filteredRecords = useMemo(
    () =>
      filterInstitutions(enriched, {
        query,
        stateCode,
        district,
        institutionType,
        recognitionStatus,
        sourceHealth: sourceHealthFilter,
        onlyOpenCorrectiveActions: onlyOpenActions,
      }),
    [
      enriched,
      query,
      stateCode,
      district,
      institutionType,
      recognitionStatus,
      sourceHealthFilter,
      onlyOpenActions,
    ]
  );

  function handleStateFilterChange(nextState) {
    setStateCode(nextState);
    setDistrict('ALL');
  }

  function resetFilters() {
    setQuery('');
    setStateCode('ALL');
    setDistrict('ALL');
    setInstitutionType('ALL');
    setRecognitionStatus('ALL');
    setSourceHealthFilter('ALL');
    setOnlyOpenActions(false);
    setStatusMessage('Directory filters cleared. Showing all sample disclosure records.');
  }

  function toggleDetails(id) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handleTabKeyDown(event, index) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') {
      return;
    }
    event.preventDefault();
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  }

  function handleExportJson() {
    const payload = buildSafeExportPayload(filteredRecords, referenceDate);
    triggerFileDownload(
      JSON.stringify(payload, null, 2),
      'cci-safeguarding-sample-disclosures.json',
      'application/json'
    );
    setStatusMessage(`Prepared privacy-safe JSON export with ${payload.recordCount} sample record(s).`);
  }

  function handleExportCsv() {
    const csv = buildSafeCsvExport(filteredRecords);
    triggerFileDownload(csv, 'cci-safeguarding-sample-disclosures.csv', 'text/csv;charset=utf-8');
    setStatusMessage(`Prepared privacy-safe CSV export with ${filteredRecords.length} sample record(s).`);
  }

  function handleAddReference(entry) {
    setStorageState((prev) => ({
      ...prev,
      recoveredFromCorruption: false,
      references: [entry, ...prev.references],
    }));
    setStatusMessage(`Saved masked reference ${entry.maskedReference} on this device only.`);
  }

  function handleDeleteReference(id) {
    setStorageState((prev) => ({
      ...prev,
      references: prev.references.filter((item) => item.id !== id),
    }));
    setStatusMessage('Removed local masked reference from this device.');
  }

  function handleClearAllReferences() {
    clearLocalReferences();
    setStorageState({
      references: [],
      recoveredFromCorruption: false,
      usedFallbackStorage: storageState.usedFallbackStorage,
    });
    setStatusMessage('Cleared all local masked references from this device.');
  }

  return (
    <main className="cci-root" id="main-content">
      <header className="cci-header">
        <span className="cci-eyebrow">JJ Act 2015 &middot; Public Safeguarding Disclosure</span>
        <h1>Child Care Institution Recognition, Inspection &amp; Safeguarding Portal</h1>
        <p className="cci-subtitle">
          Explore how authorized Child Care Institutions (CCIs) are recognized under Section 41, inspected quarterly
          under Section 54, and tracked for publishable corrective actions — with a safe reporting route and strict
          child-identity protection under Section 74.
        </p>
      </header>

      <div className="cci-emergency-strip" role="region" aria-label="Urgent child safety helplines">
        <div>
          <strong>Immediate safety first:</strong> Call <strong>112</strong> if a child is in immediate danger, or{' '}
          <strong>Childline 1098</strong> (24&times;7 toll-free) for care, protection, neglect, or abuse concerns.
        </div>
        <button
          type="button"
          className="cci-btn"
          onClick={() => setActiveTab('reporting')}
        >
          Open safe reporting route
        </button>
      </div>

      <div className="cci-banner-grid">
        <div className="cci-banner cci-banner-privacy">
          <strong>Privacy Safeguard (JJ Act Section 74)</strong>
          No child or resident names, ages, photographs, schools, or identifying case details are collected or published
          here.
        </div>
        <div className="cci-banner cci-banner-limit">
          <strong>Illustrative Sample &amp; Non-Submission Notice</strong>
          Directory rows are privacy-safe sample records grounded in authentic <code>.gov.in</code> /{' '}
          <code>.nic.in</code> frameworks. This portal does not submit applications or verify live eligibility or
          compliance.
        </div>
      </div>

      <section className="cci-kpi-grid" aria-label="Directory summary counts">
        <div className="cci-kpi-card">
          <div className="cci-kpi-value">{metrics.total}</div>
          <div className="cci-kpi-label">Illustrative CCI records</div>
        </div>
        <div className="cci-kpi-card">
          <div className="cci-kpi-value">{metrics.registered}</div>
          <div className="cci-kpi-label">Active sample Form 28</div>
        </div>
        <div className="cci-kpi-card">
          <div className="cci-kpi-value">{metrics.actionAttention}</div>
          <div className="cci-kpi-label">Open / conflicting actions</div>
        </div>
        <div className="cci-kpi-card">
          <div className="cci-kpi-value">{metrics.staleOrUnavailable}</div>
          <div className="cci-kpi-label">Stale or unavailable sources</div>
        </div>
      </section>

      <div className="cci-tablist" role="tablist" aria-label="Portal sections">
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            id={`cci-tab-${tab.id}`}
            type="button"
            role="tab"
            className="cci-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`cci-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="cci-sr-only" aria-live="polite">
        {statusMessage}
      </div>

      {activeTab === 'directory' && (
        <section
          id="cci-panel-directory"
          role="tabpanel"
          aria-labelledby="cci-tab-directory"
          className="cci-panel"
        >
          <div>
            <h2>Public Child Care Institution Directory (Sample Disclosure View)</h2>
            <p className="cci-helper">
              <strong>Recognition &ne; Inspection &ne; Corrective Action:</strong> Each stage is displayed separately so
              a registration certificate never implies a clean inspection or closed corrective action. No facility
              ratings or scores are assigned.
            </p>
          </div>

          {dataError && (
            <div className="cci-alert-error" role="alert">
              <strong>Source feed unavailable:</strong> {dataError} Contact the official state WCD department or
              District Child Protection Unit directly.
            </div>
          )}

          <div className="cci-filters" role="search" aria-label="Filter institution disclosures">
            <div className="cci-field">
              <label htmlFor="cci-filter-query">Search code, district, or type</label>
              <input
                id="cci-filter-query"
                type="search"
                className="cci-input"
                placeholder="e.g., Pune, SAA, SAMPLE-KA"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="cci-field">
              <label htmlFor="cci-filter-state">State / UT</label>
              <select
                id="cci-filter-state"
                className="cci-select"
                value={stateCode}
                onChange={(e) => handleStateFilterChange(e.target.value)}
              >
                <option value="ALL">All States / UTs</option>
                {STATE_PROFILES.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="cci-field">
              <label htmlFor="cci-filter-district">District</label>
              <select
                id="cci-filter-district"
                className="cci-select"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              >
                <option value="ALL">All Districts</option>
                {districtOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="cci-field">
              <label htmlFor="cci-filter-type">Institution Type</label>
              <select
                id="cci-filter-type"
                className="cci-select"
                value={institutionType}
                onChange={(e) => setInstitutionType(e.target.value)}
              >
                <option value="ALL">All Types</option>
                {INSTITUTION_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="cci-field">
              <label htmlFor="cci-filter-recog">Recognition Status</label>
              <select
                id="cci-filter-recog"
                className="cci-select"
                value={recognitionStatus}
                onChange={(e) => setRecognitionStatus(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                {Object.values(RECOGNITION_STATUSES).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="cci-field">
              <label htmlFor="cci-filter-health">Source Freshness</label>
              <select
                id="cci-filter-health"
                className="cci-select"
                value={sourceHealthFilter}
                onChange={(e) => setSourceHealthFilter(e.target.value)}
              >
                <option value="ALL">All Freshness States</option>
                {Object.values(SOURCE_HEALTH_STATUSES).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="cci-filter-actions">
            <label className="cci-checkbox-label">
              <input
                type="checkbox"
                checked={onlyOpenActions}
                onChange={(e) => setOnlyOpenActions(e.target.checked)}
              />
              Show only open or conflicting corrective actions
            </label>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button type="button" className="cci-btn" onClick={resetFilters}>
                Reset filters
              </button>
              <button type="button" className="cci-btn" onClick={handleExportJson}>
                Export safe JSON
              </button>
              <button type="button" className="cci-btn" onClick={handleExportCsv}>
                Export safe CSV
              </button>
            </div>
          </div>

          <p className="cci-helper" aria-live="polite">
            Showing <strong>{filteredRecords.length}</strong> of <strong>{enriched.length}</strong> illustrative
            record(s).
          </p>

          {filteredRecords.length === 0 ? (
            <div className="cci-empty" role="status">
              <p style={{ marginTop: 0 }}>
                <strong>No records match the current filters.</strong>
              </p>
              <p className="cci-helper" style={{ marginBottom: '0.75rem' }}>
                Try broadening your district, institution type, or freshness filter — or check the official state WCD
                portal directly.
              </p>
              <button type="button" className="cci-btn cci-btn-primary" onClick={resetFilters}>
                Clear all filters
              </button>
            </div>
          ) : (
            <div className="cci-record-list">
              {filteredRecords.map((rec) => {
                const recogMeta = RECOGNITION_STATUSES[rec.recognition?.status] || RECOGNITION_STATUSES.unverified;
                const inspMeta = INSPECTION_STATUSES[rec.inspection?.status] || INSPECTION_STATUSES.unavailable;
                const actionMeta =
                  CORRECTIVE_ACTION_STATUSES[rec.correctiveAction?.status] ||
                  CORRECTIVE_ACTION_STATUSES.not_published;
                const isExpanded = expandedIds.has(rec.id);

                return (
                  <article key={rec.id} className="cci-card">
                    <div className="cci-card-header">
                      <div>
                        <h3>{rec.displayName}</h3>
                        <p className="cci-card-meta">
                          <code>{rec.institutionCode}</code> &middot; {rec.typeMeta.label} ({rec.typeMeta.categoryGroup})
                          &middot; {rec.district}, {rec.stateName}
                        </p>
                      </div>
                      <div className="cci-badge-row">
                        <span className="cci-badge cci-badge-sample">Illustrative sample</span>
                        <span className={`cci-badge ${toneClass(rec.sourceHealth.meta.tone)}`}>
                          {rec.sourceHealth.meta.label}
                        </span>
                      </div>
                    </div>

                    <div className="cci-stage-grid">
                      <div className="cci-stage-box">
                        <div className="cci-stage-title">1. Recognition (Sec 41)</div>
                        <span className={`cci-badge ${toneClass(recogMeta.tone)}`}>{recogMeta.label}</span>
                        <p className="cci-helper" style={{ marginTop: '0.35rem' }}>
                          {rec.recognition.formReference}
                          {rec.recognition.validUntil ? ` · Valid until ${rec.recognition.validUntil}` : ''}
                        </p>
                      </div>

                      <div className="cci-stage-box">
                        <div className="cci-stage-title">2. Inspection (Sec 54)</div>
                        <span className={`cci-badge ${toneClass(inspMeta.tone)}`}>{inspMeta.label}</span>
                        <p className="cci-helper" style={{ marginTop: '0.35rem' }}>
                          {rec.inspection.lastInspectionDate
                            ? `Last visit: ${rec.inspection.lastInspectionDate}`
                            : 'No verified visit date published'}
                        </p>
                      </div>

                      <div className="cci-stage-box">
                        <div className="cci-stage-title">3. Corrective Action</div>
                        <span className={`cci-badge ${toneClass(actionMeta.tone)}`}>{actionMeta.label}</span>
                        <p className="cci-helper" style={{ marginTop: '0.35rem' }}>
                          Sanctioned capacity:{' '}
                          {rec.sanctionedCapacity == null ? 'Unavailable' : `${rec.sanctionedCapacity} beds`}
                        </p>
                      </div>
                    </div>

                    {(rec.sourceHealth.status === 'stale' ||
                      rec.sourceHealth.status === 'unavailable' ||
                      rec.sourceHealth.status === 'missing_provenance') && (
                      <div className="cci-alert-warn" role="status">
                        <strong>{rec.sourceHealth.meta.label}:</strong> {rec.sourceHealth.detail}{' '}
                        {rec.recognition.note}
                      </div>
                    )}

                    {Array.isArray(rec.conflicts) && rec.conflicts.length > 0 && (
                      <div className="cci-conflict-box" role="status">
                        <strong>Conflicting official disclosures flagged (no auto-resolution):</strong>
                        <table className="cci-conflict-table">
                          <thead>
                            <tr>
                              <th scope="col">Field</th>
                              <th scope="col">Notice A</th>
                              <th scope="col">Notice B</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rec.conflicts.map((conflict) => (
                              <tr key={conflict.field}>
                                <td>{conflict.label}</td>
                                <td>
                                  <strong>{conflict.noticeA.value}</strong>
                                  <div className="cci-helper">{conflict.noticeA.sourceLabel}</div>
                                </td>
                                <td>
                                  <strong>{conflict.noticeB.value}</strong>
                                  <div className="cci-helper">{conflict.noticeB.sourceLabel}</div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    <div className="cci-provenance">
                      <span>
                        Jurisdiction: <strong>{rec.provenance.jurisdiction}</strong> &middot; Published:{' '}
                        <strong>{rec.provenance.publishedAt}</strong> &middot; Last verified:{' '}
                        <strong>{rec.provenance.verifiedAt}</strong>
                      </span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
                        <a
                          href={rec.provenance.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cci-link"
                        >
                          Official portal
                        </a>
                        <button
                          type="button"
                          className="cci-btn"
                          aria-expanded={isExpanded}
                          aria-controls={`cci-detail-${rec.id}`}
                          onClick={() => toggleDetails(rec.id)}
                        >
                          {isExpanded ? 'Hide disclosure details' : 'View inspection & action details'}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div id={`cci-detail-${rec.id}`} className="cci-detail-box">
                        <p className="cci-helper">
                          <strong>Department:</strong> {rec.department} &middot; <strong>Management category:</strong>{' '}
                          {rec.operatedByCategory}
                        </p>
                        <p className="cci-helper">{rec.capacityDisclosedNote}</p>

                        <div>
                          <strong>Inspection summary ({rec.inspection.formReference}):</strong>
                          <p className="cci-helper">{rec.inspection.committeeSummary}</p>
                          <ul>
                            {rec.inspection.summaryFindings.map((finding) => (
                              <li key={finding}>{finding}</li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <strong>Corrective-action disclosure:</strong>
                          <p className="cci-helper">{rec.correctiveAction.summary}</p>
                          {rec.correctiveAction.items.length > 0 ? (
                            <ul>
                              {rec.correctiveAction.items.map((item) => (
                                <li key={item.id}>
                                  <strong>[{item.status.toUpperCase()}]</strong> {item.issue} — Target:{' '}
                                  {item.targetDate} ({item.closureNote})
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="cci-helper">No individual corrective-action rows listed.</p>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'authority' && (
        <div id="cci-panel-authority" role="tabpanel" aria-labelledby="cci-tab-authority">
          <AuthorityGuidancePanel referenceDate={referenceDate} />
        </div>
      )}

      {activeTab === 'reporting' && (
        <div id="cci-panel-reporting" role="tabpanel" aria-labelledby="cci-tab-reporting">
          <SafeReportingPanel
            references={storageState.references}
            onAddReference={handleAddReference}
            onDeleteReference={handleDeleteReference}
            onClearAllReferences={handleClearAllReferences}
            recoveredFromCorruption={storageState.recoveredFromCorruption}
            referenceDate={referenceDate}
          />
        </div>
      )}

      {activeTab === 'sources' && (
        <div id="cci-panel-sources" role="tabpanel" aria-labelledby="cci-tab-sources">
          <OfficialSourcesPanel referenceDate={referenceDate} />
        </div>
      )}
    </main>
  );
}
