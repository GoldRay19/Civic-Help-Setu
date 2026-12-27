import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  EDITORIAL_EXPLANATIONS,
  INITIAL_AUDIT_TRAIL,
  VERIFICATION_POLICY,
} from './catalog.js';
import {
  analyzeMashupCompatibility,
  assessLocationPrivacyRisk,
  auditDatasetMetadata,
  buildAttributionExample,
  buildClarificationChecklist,
  classifyReuseDecision,
  createLocalAuditEntry,
  evaluateHumanReviewGate,
  fetchGeospatialCatalogue,
  filterCatalogue,
  formatClarificationDraft,
  formatMetadataSummaryCsv,
  formatMetadataSummaryJson,
  getTodayIsoUtc,
  resolveEffectiveRecord,
  safeHttpsUrl,
} from './licenceEngine.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import './geospatialGuide.css';

const TABS = [
  { id: 'catalogue', label: 'Catalogue' },
  { id: 'detail', label: 'Dataset Details' },
  { id: 'wizard', label: 'Decision Helper' },
  { id: 'compare', label: 'Compare Licences' },
  { id: 'checklist', label: 'Clarification Checklist' },
  { id: 'privacy-audit', label: 'Privacy & Audit Trail' },
];

const ACCESS_TIER_LABELS = {
  open: 'Open data',
  mixed_tiered: 'Mixed / tiered access',
  restricted: 'Restricted access',
  written_permission: 'Written permission required',
  unknown: 'Unknown / unverified',
};

const ACCESS_TIER_BADGE = {
  open: 'gsg-badge-open',
  mixed_tiered: 'gsg-badge-mixed',
  restricted: 'gsg-badge-restricted',
  written_permission: 'gsg-badge-written',
  unknown: 'gsg-badge-neutral',
};

const PERMISSION_LABELS = {
  permitted: 'Permitted',
  conditional: 'Conditional (verify source)',
  prohibited: 'Prohibited',
  written_permission_required: 'Written permission required',
  unspecified: 'Unspecified (clarify)',
};

const OUTCOME_LABELS = {
  proceed_with_attribution: {
    label: 'Likely permitted with attribution (verify source & human review)',
    tone: 'gsg-banner-ok',
  },
  clarification_required: {
    label: 'Clarification required before reuse',
    tone: 'gsg-banner-warning',
  },
  written_permission_required: {
    label: 'Written permission / commercial agreement required',
    tone: 'gsg-banner-error',
  },
  do_not_reuse_as_planned: {
    label: 'Do not reuse as planned (prohibited in recorded metadata)',
    tone: 'gsg-banner-error',
  },
};

function triggerTextDownload(filename, content, mimeType) {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export default function GeospatialLicenceGuide({
  loadCatalogue = fetchGeospatialCatalogue,
  referenceDate,
}) {
  const effectiveRefDate = useMemo(
    () => referenceDate || getTodayIsoUtc(),
    [referenceDate]
  );

  const [activeTab, setActiveTab] = useState('catalogue');
  const [sourceMode, setSourceMode] = useState('ready');
  const [loadState, setLoadState] = useState('loading'); // loading | ready | empty | error | unavailable
  const [loadMessage, setLoadMessage] = useState('');
  const [records, setRecords] = useState([]);
  const [selectedId, setSelectedId] = useState('in-lgd-godl');
  const [compareIds, setCompareIds] = useState(['in-lgd-godl', 'in-bhoonidhi-eo-coarse']);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  // Filters
  const [query, setQuery] = useState('');
  const [authorityFilter, setAuthorityFilter] = useState('all');
  const [themeFilter, setThemeFilter] = useState('all');
  const [coverageFilter, setCoverageFilter] = useState('all');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [dataKindFilter, setDataKindFilter] = useState('all');
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [onlyMultiCustodian, setOnlyMultiCustodian] = useState(false);
  const [includeSuperseded, setIncludeSuperseded] = useState(true);

  // Attribution builder state
  const [attrFormat, setAttrFormat] = useState('web_map');
  const [attrModified, setAttrModified] = useState(false);
  const [attrExtraSources, setAttrExtraSources] = useState('');

  // Decision helper state
  const [wizardIntent, setWizardIntent] = useState({
    commercial: false,
    redistributeRaw: false,
    derivativeMap: true,
    bulkDownload: false,
    includesPersonalLocations: false,
  });

  // Clarification checklist user inputs
  const [clarificationPurpose, setClarificationPurpose] = useState('');
  const [clarificationOrg, setClarificationOrg] = useState('Citizen / Researcher / Civic Developer');

  // Privacy checker input
  const [privacySample, setPrivacySample] = useState('');

  // Local persisted state (non-authoritative)
  const [localState, setLocalState] = useState(() => loadGuideState());

  // Proposed audit correction form
  const [auditField, setAuditField] = useState('licenceVersion');
  const [auditValue, setAuditValue] = useState('');
  const [auditReason, setAuditReason] = useState('');
  const [auditUrl, setAuditUrl] = useState('');
  const [auditRole, setAuditRole] = useState('Local Maintainer Draft');
  const [auditFeedback, setAuditFeedback] = useState(null);

  // Download preview feedback
  const [downloadNote, setDownloadNote] = useState('');

  const tabRefs = useRef({});
  const mainRef = useRef(null);

  const persistLocal = useCallback((next) => {
    setLocalState(next);
    saveGuideState(next);
  }, []);

  const announce = useCallback((msg) => {
    setStatusAnnouncement(msg);
  }, []);

  const runLoad = useCallback(
    async (mode = 'ready') => {
      setLoadState('loading');
      setLoadMessage('Loading geospatial licence catalogue…');
      try {
        const result = await loadCatalogue({ mode });
        if (result.status === 'unavailable') {
          setRecords([]);
          setLoadState('unavailable');
          setLoadMessage(result.message || 'Source is currently unavailable.');
          announce('Geospatial source unavailable.');
          return;
        }
        if (result.status === 'empty' || !result.records?.length) {
          setRecords([]);
          setLoadState('empty');
          setLoadMessage(result.message || 'No records available.');
          announce('Catalogue returned no records.');
          return;
        }
        setRecords(result.records);
        setSelectedId((prev) =>
          result.records.some((r) => r.id === prev) ? prev : result.records[0].id
        );
        setLoadState('ready');
        setLoadMessage('');
        announce(`Loaded ${result.records.length} geospatial dataset licence records.`);
      } catch (err) {
        setRecords([]);
        setLoadState('error');
        setLoadMessage(
          err?.message || 'Unable to load the geospatial licence catalogue.'
        );
        announce('Error loading geospatial licence catalogue.');
      }
    },
    [loadCatalogue, announce]
  );

  useEffect(() => {
    runLoad(sourceMode);
  }, [runLoad, sourceMode]);

  const filterOptions = useMemo(() => {
    const authorities = [...new Set(records.map((r) => r.publishingAuthority))].sort();
    const themes = [...new Set(records.map((r) => r.theme))].sort();
    const coverages = [...new Set(records.map((r) => r.geographicCoverage))].sort();
    const jurisdictions = [...new Set(records.map((r) => r.jurisdiction))].sort();
    return { authorities, themes, coverages, jurisdictions };
  }, [records]);

  const filteredRecords = useMemo(
    () =>
      filterCatalogue(
        records,
        {
          query,
          authority: authorityFilter,
          theme: themeFilter,
          coverage: coverageFilter,
          jurisdiction: jurisdictionFilter,
          accessTier: tierFilter,
          dataKind: dataKindFilter,
          onlyFlagged,
          onlyMultiCustodian,
          includeSuperseded,
        },
        { referenceDate: effectiveRefDate }
      ),
    [
      records,
      query,
      authorityFilter,
      themeFilter,
      coverageFilter,
      jurisdictionFilter,
      tierFilter,
      dataKindFilter,
      onlyFlagged,
      onlyMultiCustodian,
      includeSuperseded,
      effectiveRefDate,
    ]
  );

  const selectedRecord = useMemo(
    () => records.find((r) => r.id === selectedId) || records[0] || null,
    [records, selectedId]
  );

  const selectedAudit = useMemo(
    () =>
      selectedRecord
        ? auditDatasetMetadata(selectedRecord, { referenceDate: effectiveRefDate })
        : null,
    [selectedRecord, effectiveRefDate]
  );

  const selectedSuccessor = useMemo(
    () =>
      selectedRecord
        ? resolveEffectiveRecord(selectedRecord.id, records)
        : { effective: null, chain: [], cycleDetected: false },
    [selectedRecord, records]
  );

  const selectedEditorial = selectedRecord
    ? EDITORIAL_EXPLANATIONS[selectedRecord.id] || null
    : null;

  const selectedReviewGate = useMemo(
    () =>
      evaluateHumanReviewGate(
        selectedEditorial,
        selectedRecord ? localState.humanReviews?.[selectedRecord.id] : null
      ),
    [selectedEditorial, selectedRecord, localState.humanReviews]
  );

  const attributionExample = useMemo(
    () =>
      selectedRecord
        ? buildAttributionExample(selectedRecord, {
            format: attrFormat,
            accessDate: effectiveRefDate,
            modified: attrModified,
            additionalSources: attrExtraSources,
          })
        : '',
    [selectedRecord, attrFormat, effectiveRefDate, attrModified, attrExtraSources]
  );

  const wizardResult = useMemo(
    () =>
      selectedRecord
        ? classifyReuseDecision(selectedRecord, wizardIntent, {
            referenceDate: effectiveRefDate,
          })
        : null,
    [selectedRecord, wizardIntent, effectiveRefDate]
  );

  const comparedRecords = useMemo(
    () => records.filter((r) => compareIds.includes(r.id)),
    [records, compareIds]
  );

  const mashupReport = useMemo(
    () => analyzeMashupCompatibility(comparedRecords, { referenceDate: effectiveRefDate }),
    [comparedRecords, effectiveRefDate]
  );

  const checklistItems = useMemo(() => {
    if (!selectedRecord) return [];
    const saved = localState.checklistStates?.[selectedRecord.id] || {};
    return buildClarificationChecklist(selectedRecord, {
      referenceDate: effectiveRefDate,
    }).map((item) => ({
      ...item,
      checked: Boolean(saved[item.id]),
    }));
  }, [selectedRecord, localState.checklistStates, effectiveRefDate]);

  const clarificationDraft = useMemo(() => {
    if (!selectedRecord) return '';
    const checked = checklistItems.filter((i) => i.checked);
    return formatClarificationDraft(selectedRecord, checked, {
      purpose: clarificationPurpose,
      organisationType: clarificationOrg,
    });
  }, [selectedRecord, checklistItems, clarificationPurpose, clarificationOrg]);

  const privacyAssessment = useMemo(
    () => assessLocationPrivacyRisk(privacySample),
    [privacySample]
  );

  const combinedAuditTrail = useMemo(
    () => [...localState.localAuditTrail, ...INITIAL_AUDIT_TRAIL],
    [localState.localAuditTrail]
  );

  const staleCount = useMemo(
    () =>
      records.filter(
        (r) =>
          auditDatasetMetadata(r, { referenceDate: effectiveRefDate }).freshness.status ===
          'stale'
      ).length,
    [records, effectiveRefDate]
  );

  const handleResetFilters = () => {
    setQuery('');
    setAuthorityFilter('all');
    setThemeFilter('all');
    setCoverageFilter('all');
    setJurisdictionFilter('all');
    setTierFilter('all');
    setDataKindFilter('all');
    setOnlyFlagged(false);
    setOnlyMultiCustodian(false);
    setIncludeSuperseded(true);
    announce('All catalogue filters reset.');
  };

  const toggleCompare = (id) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        announce('Removed dataset from comparison.');
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= VERIFICATION_POLICY.maxComparisonItems) {
        announce(
          `Comparison limit of ${VERIFICATION_POLICY.maxComparisonItems} datasets reached.`
        );
        return prev;
      }
      announce('Added dataset to side-by-side comparison.');
      return [...prev, id];
    });
  };

  const toggleChecklistItem = (itemId) => {
    if (!selectedRecord) return;
    const current = localState.checklistStates?.[selectedRecord.id] || {};
    const next = {
      ...localState,
      checklistStates: {
        ...localState.checklistStates,
        [selectedRecord.id]: {
          ...current,
          [itemId]: !current[itemId],
        },
      },
    };
    persistLocal(next);
  };

  const handleAcknowledgeReview = () => {
    if (!selectedRecord) return;
    const entryRes = createLocalAuditEntry({
      datasetId: selectedRecord.id,
      changeType: 'human_review',
      actorRole: 'Local User Review Gate',
      fieldName: 'editorialHumanReview',
      proposedValue: 'Acknowledged as non-legal informational summary',
      reason:
        'Acknowledged local human-review gate before viewing plain-language explanation.',
      sourceUrl: selectedRecord.sourceUrl,
    });
    const next = {
      ...localState,
      humanReviews: {
        ...localState.humanReviews,
        [selectedRecord.id]: {
          status: 'local_acknowledged',
          reviewerRole: 'Local Browser Acknowledgement (Non-Authoritative)',
          reviewedDate: effectiveRefDate,
        },
      },
      localAuditTrail: entryRes.ok
        ? [entryRes.entry, ...localState.localAuditTrail]
        : localState.localAuditTrail,
    };
    persistLocal(next);
    announce('Recorded local review acknowledgement.');
  };

  const handleAddAuditCorrection = (event) => {
    event.preventDefault();
    if (!selectedRecord) return;
    const result = createLocalAuditEntry({
      datasetId: selectedRecord.id,
      changeType: 'correction',
      actorRole: auditRole,
      fieldName: auditField,
      proposedValue: auditValue,
      reason: auditReason,
      sourceUrl: auditUrl,
    });
    if (!result.ok) {
      setAuditFeedback({ ok: false, message: result.error });
      return;
    }
    persistLocal({
      ...localState,
      localAuditTrail: [result.entry, ...localState.localAuditTrail],
    });
    setAuditValue('');
    setAuditReason('');
    setAuditUrl('');
    setAuditFeedback({
      ok: true,
      message:
        'Recorded local proposed correction in this browser’s audit trail. Source records remain unchanged until verified by maintainers.',
    });
    announce('Proposed correction added to local audit trail.');
  };

  const handleDownloadSummary = (format) => {
    const target = filteredRecords.length > 0 ? filteredRecords : records;
    if (format === 'json') {
      const jsonText = formatMetadataSummaryJson(target, {
        referenceDate: effectiveRefDate,
      });
      const ok = triggerTextDownload(
        'geospatial-licence-metadata-summary.json',
        jsonText,
        'application/json'
      );
      setDownloadNote(
        ok
          ? `Prepared JSON metadata summary (${target.length} record(s)) with provenance digest.`
          : 'Download could not start automatically in this environment.'
      );
    } else if (format === 'csv') {
      const csvText = formatMetadataSummaryCsv(target, {
        referenceDate: effectiveRefDate,
      });
      const ok = triggerTextDownload(
        'geospatial-licence-metadata-summary.csv',
        csvText,
        'text/csv;charset=utf-8'
      );
      setDownloadNote(
        ok
          ? `Prepared formula-safe CSV metadata summary (${target.length} record(s)).`
          : 'Download could not start automatically in this environment.'
      );
    } else {
      const ok = triggerTextDownload(
        `clarification-checklist-${selectedRecord?.id || 'dataset'}.txt`,
        clarificationDraft,
        'text/plain;charset=utf-8'
      );
      setDownloadNote(
        ok
          ? 'Prepared PII-minimised plain-text clarification checklist.'
          : 'Download could not start automatically in this environment.'
      );
    }
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TABS.length - 1;
    else return;
    event.preventDefault();
    const targetTab = TABS[nextIdx];
    setActiveTab(targetTab.id);
    tabRefs.current[targetTab.id]?.focus();
  };

  const openDetails = (id) => {
    setSelectedId(id);
    setActiveTab('detail');
    announce('Opened dataset details.');
  };

  return (
    <div className="gsg-wrap">
      <a href="#gsg-main" className="gsg-skip-link">
        Skip to geospatial licence guide content
      </a>

      <div className="gsg-sr-only" aria-live="polite" role="status">
        {statusAnnouncement}
      </div>

      <header className="gsg-header">
        <p className="gsg-eyebrow">Civic Help Setu · Decision-Support Guide</p>
        <h1 className="gsg-title">
          Public Geospatial Data Licence &amp; Reuse Permission Decision Guide
        </h1>
        <p className="gsg-subtitle">
          Compare official metadata across government geospatial datasets, distinguish
          open data from restricted or permission-gated sources, spot stale or
          contradictory licences, prepare source-linked owner clarification requests,
          and check location privacy risks before publishing derivative maps.
        </p>
      </header>

      <div className="gsg-banner gsg-banner-info" role="note">
        <strong>Informational notice:</strong> {VERIFICATION_POLICY.legalNotice} Source
        records are kept separate from editorial explanations, and no government
        contacts, emails, officer names, or response SLAs are fabricated.
      </div>

      <section className="gsg-state-toolbar" aria-label="Catalogue source controls">
        <div>
          <strong>Reference date:</strong> {effectiveRefDate}{' '}
          {staleCount > 0 && loadState === 'ready' && (
            <span className="gsg-badge gsg-badge-restricted">
              {staleCount} stale record(s) (&gt;{VERIFICATION_POLICY.staleThresholdDays} days)
            </span>
          )}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <label htmlFor="gsg-source-mode" style={{ fontWeight: 600 }}>
            Source state test:
          </label>
          <select
            id="gsg-source-mode"
            className="gsg-select"
            style={{ width: 'auto' }}
            value={sourceMode}
            onChange={(e) => setSourceMode(e.target.value)}
          >
            <option value="ready">Active catalogue snapshot</option>
            <option value="empty">Empty source response</option>
            <option value="unavailable">Unavailable source</option>
            <option value="error">Simulated retrieval error</option>
          </select>
          <button
            type="button"
            className="gsg-btn gsg-btn-secondary"
            onClick={() => runLoad(sourceMode)}
          >
            Reload
          </button>
        </div>
      </section>

      <div className="gsg-tabs" role="tablist" aria-label="Geospatial licence guide sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            id={`gsg-tab-${tab.id}`}
            type="button"
            role="tab"
            className="gsg-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`gsg-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
            {tab.id === 'compare' && comparedRecords.length > 0
              ? ` (${comparedRecords.length})`
              : ''}
          </button>
        ))}
      </div>

      <main id="gsg-main" ref={mainRef}>
        {loadState === 'loading' && (
          <div className="gsg-banner gsg-banner-info" role="status">
            <strong>Loading catalogue…</strong> {loadMessage}
          </div>
        )}

        {loadState === 'error' && (
          <div className="gsg-banner gsg-banner-error" role="alert">
            <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>Unable to retrieve catalogue</h2>
            <p>{loadMessage}</p>
            <p className="gsg-muted">
              Recovery: check connectivity, retry retrieval, or switch back to the active
              offline catalogue snapshot.
            </p>
            <div className="gsg-btn-row">
              <button
                type="button"
                className="gsg-btn"
                onClick={() => {
                  setSourceMode('ready');
                  runLoad('ready');
                }}
              >
                Restore active snapshot
              </button>
              <button
                type="button"
                className="gsg-btn gsg-btn-secondary"
                onClick={() => runLoad(sourceMode)}
              >
                Retry failed request
              </button>
            </div>
          </div>
        )}

        {loadState === 'unavailable' && (
          <div className="gsg-banner gsg-banner-warning" role="alert">
            <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>Source temporarily unavailable</h2>
            <p>{loadMessage}</p>
            <p className="gsg-muted">
              Do not assume cached licence terms are current. Verify directly at the
              publishing authority’s official portal or restore the local snapshot for
              reference.
            </p>
            <button
              type="button"
              className="gsg-btn"
              onClick={() => setSourceMode('ready')}
            >
              Load verified reference snapshot
            </button>
          </div>
        )}

        {loadState === 'empty' && (
          <div className="gsg-banner gsg-banner-warning" role="status">
            <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>No datasets returned</h2>
            <p>{loadMessage}</p>
            <button
              type="button"
              className="gsg-btn"
              onClick={() => setSourceMode('ready')}
            >
              Load reference catalogue
            </button>
          </div>
        )}

        {loadState === 'ready' && activeTab === 'catalogue' && (
          <section
            id="gsg-panel-catalogue"
            role="tabpanel"
            aria-labelledby="gsg-tab-catalogue"
          >
            <h2 style={{ marginTop: 0 }}>Dataset Licence Catalogue</h2>
            <fieldset className="gsg-fieldset">
              <legend>Filter datasets</legend>
              <div className="gsg-filter-grid">
                <div className="gsg-field">
                  <label htmlFor="gsg-search">Search title, authority, or licence</label>
                  <input
                    id="gsg-search"
                    type="search"
                    className="gsg-input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g., Bhoonidhi, GODL, UK OGL"
                  />
                </div>
                <div className="gsg-field">
                  <label htmlFor="gsg-authority">Publishing authority</label>
                  <select
                    id="gsg-authority"
                    className="gsg-select"
                    value={authorityFilter}
                    onChange={(e) => setAuthorityFilter(e.target.value)}
                  >
                    <option value="all">All authorities</option>
                    {filterOptions.authorities.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="gsg-field">
                  <label htmlFor="gsg-theme">Theme</label>
                  <select
                    id="gsg-theme"
                    className="gsg-select"
                    value={themeFilter}
                    onChange={(e) => setThemeFilter(e.target.value)}
                  >
                    <option value="all">All themes</option>
                    {filterOptions.themes.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="gsg-field">
                  <label htmlFor="gsg-coverage">Geographic coverage</label>
                  <select
                    id="gsg-coverage"
                    className="gsg-select"
                    value={coverageFilter}
                    onChange={(e) => setCoverageFilter(e.target.value)}
                  >
                    <option value="all">All coverage levels</option>
                    {filterOptions.coverages.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="gsg-field">
                  <label htmlFor="gsg-jurisdiction">Jurisdiction</label>
                  <select
                    id="gsg-jurisdiction"
                    className="gsg-select"
                    value={jurisdictionFilter}
                    onChange={(e) => setJurisdictionFilter(e.target.value)}
                  >
                    <option value="all">All jurisdictions</option>
                    {filterOptions.jurisdictions.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="gsg-field">
                  <label htmlFor="gsg-tier">Access tier</label>
                  <select
                    id="gsg-tier"
                    className="gsg-select"
                    value={tierFilter}
                    onChange={(e) => setTierFilter(e.target.value)}
                  >
                    <option value="all">All access tiers</option>
                    {Object.entries(ACCESS_TIER_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="gsg-field">
                  <label htmlFor="gsg-kind">Record provenance</label>
                  <select
                    id="gsg-kind"
                    className="gsg-select"
                    value={dataKindFilter}
                    onChange={(e) => setDataKindFilter(e.target.value)}
                  >
                    <option value="all">Official &amp; illustrative test cases</option>
                    <option value="official_reference">Official reference only</option>
                    <option value="illustrative_demo">Illustrative test fixtures only</option>
                  </select>
                </div>
              </div>

              <div className="gsg-checkbox-row">
                <label className="gsg-checkbox-label">
                  <input
                    type="checkbox"
                    className="gsg-checkbox"
                    checked={onlyFlagged}
                    onChange={(e) => setOnlyFlagged(e.target.checked)}
                  />
                  Only missing / contradictory / stale metadata
                </label>
                <label className="gsg-checkbox-label">
                  <input
                    type="checkbox"
                    className="gsg-checkbox"
                    checked={onlyMultiCustodian}
                    onChange={(e) => setOnlyMultiCustodian(e.target.checked)}
                  />
                  Only multi-custodian datasets
                </label>
                <label className="gsg-checkbox-label">
                  <input
                    type="checkbox"
                    className="gsg-checkbox"
                    checked={includeSuperseded}
                    onChange={(e) => setIncludeSuperseded(e.target.checked)}
                  />
                  Include superseded / archived records
                </label>
              </div>

              <div className="gsg-btn-row">
                <button
                  type="button"
                  className="gsg-btn gsg-btn-secondary"
                  onClick={handleResetFilters}
                >
                  Reset filters
                </button>
                <button
                  type="button"
                  className="gsg-btn gsg-btn-secondary"
                  onClick={() => handleDownloadSummary('json')}
                >
                  Download JSON summary
                </button>
                <button
                  type="button"
                  className="gsg-btn gsg-btn-secondary"
                  onClick={() => handleDownloadSummary('csv')}
                >
                  Download CSV summary
                </button>
              </div>
              {downloadNote && (
                <p className="gsg-muted" role="status" style={{ marginBottom: 0 }}>
                  {downloadNote}
                </p>
              )}
            </fieldset>

            <p className="gsg-muted">
              Showing <strong>{filteredRecords.length}</strong> of{' '}
              <strong>{records.length}</strong> dataset records.
            </p>

            {filteredRecords.length === 0 ? (
              <div className="gsg-banner gsg-banner-warning" role="status">
                <strong>No matching datasets.</strong> Try widening your search or
                clearing active filters.
                <div className="gsg-btn-row">
                  <button
                    type="button"
                    className="gsg-btn"
                    onClick={handleResetFilters}
                  >
                    Clear all filters
                  </button>
                </div>
              </div>
            ) : (
              filteredRecords.map((record) => {
                const audit = auditDatasetMetadata(record, {
                  referenceDate: effectiveRefDate,
                });
                const isCompared = compareIds.includes(record.id);
                const cardClass = [
                  'gsg-card',
                  audit.hasContradictions || record.linkStatus === 'expired'
                    ? 'gsg-card-flagged'
                    : audit.freshness.status === 'stale'
                      ? 'gsg-card-stale'
                      : '',
                  record.revisionStatus === 'superseded' ? 'gsg-card-superseded' : '',
                ]
                  .filter(Boolean)
                  .join(' ');
                const safeSource = safeHttpsUrl(record.sourceUrl);
                return (
                  <article key={record.id} className={cardClass}>
                    <h3 style={{ margin: '0 0 0.25rem' }}>{record.title}</h3>
                    <p className="gsg-muted" style={{ margin: '0 0 0.4rem' }}>
                      {record.publishingAuthority} · {record.jurisdiction} · {record.theme}{' '}
                      · {record.geographicCoverage}
                    </p>
                    <div className="gsg-badges">
                      <span
                        className={`gsg-badge ${ACCESS_TIER_BADGE[record.accessTier] || 'gsg-badge-neutral'}`}
                      >
                        {ACCESS_TIER_LABELS[record.accessTier] || record.accessTier}
                      </span>
                      {record.dataKind === 'illustrative_demo' && (
                        <span className="gsg-badge gsg-badge-demo">
                          Illustrative test fixture
                        </span>
                      )}
                      {record.revisionStatus === 'superseded' && (
                        <span className="gsg-badge gsg-badge-restricted">
                          Superseded → {record.supersededById || 'verify successor'}
                        </span>
                      )}
                      {audit.freshness.status === 'stale' && (
                        <span className="gsg-badge gsg-badge-restricted">
                          Stale ({audit.freshness.ageDays}d since verification)
                        </span>
                      )}
                      {audit.custodianConflict.hasConflict && (
                        <span className="gsg-badge gsg-badge-written">
                          Multi-custodian conflict
                        </span>
                      )}
                      {audit.hasContradictions && !audit.custodianConflict.hasConflict && (
                        <span className="gsg-badge gsg-badge-written">
                          Contradictory metadata
                        </span>
                      )}
                      {(record.linkStatus === 'expired' ||
                        record.availabilityStatus === 'unavailable') && (
                        <span className="gsg-badge gsg-badge-written">
                          Expired / unavailable link
                        </span>
                      )}
                    </div>

                    <dl className="gsg-dl">
                      <dt>Licence &amp; version</dt>
                      <dd>
                        {record.licenceName || 'Missing'} —{' '}
                        {record.licenceVersion || 'version unspecified'}
                      </dd>
                      <dt>Dataset / verified dates</dt>
                      <dd>
                        Dataset published: {record.datasetPublicationDate || 'unspecified'} ·
                        Licence effective: {record.licenceEffectiveDate || 'unspecified'} ·
                        Last verified: {record.lastVerifiedDate || 'missing'}
                      </dd>
                      <dt>Quick permissions</dt>
                      <dd>
                        Commercial:{' '}
                        <strong>
                          {PERMISSION_LABELS[record.reusePermissions.commercialReuse]}
                        </strong>{' '}
                        · Redistribution:{' '}
                        <strong>
                          {PERMISSION_LABELS[record.reusePermissions.redistribution]}
                        </strong>{' '}
                        · Derivative maps:{' '}
                        <strong>
                          {PERMISSION_LABELS[record.reusePermissions.derivativeMaps]}
                        </strong>
                      </dd>
                    </dl>

                    {audit.hasFlaggedIssues && (
                      <p className="gsg-muted" style={{ margin: '0.5rem 0 0', color: '#991b1b' }}>
                        <strong>Flagged issues ({audit.issues.length}):</strong>{' '}
                        {audit.issues[0].message}
                      </p>
                    )}

                    <div className="gsg-btn-row">
                      <button
                        type="button"
                        className="gsg-btn"
                        onClick={() => openDetails(record.id)}
                      >
                        Inspect details &amp; attribution
                      </button>
                      <button
                        type="button"
                        className="gsg-btn gsg-btn-secondary"
                        aria-pressed={isCompared}
                        onClick={() => toggleCompare(record.id)}
                      >
                        {isCompared ? 'Remove from comparison' : 'Add to comparison'}
                      </button>
                      {safeSource && (
                        <a
                          href={safeSource}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="gsg-btn gsg-btn-secondary"
                          style={{ textDecoration: 'none' }}
                        >
                          Official source link
                        </a>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </section>
        )}

        {loadState === 'ready' && activeTab === 'detail' && selectedRecord && selectedAudit && (
          <section
            id="gsg-panel-detail"
            role="tabpanel"
            aria-labelledby="gsg-tab-detail"
          >
            <div className="gsg-field" style={{ maxWidth: 460, marginBottom: '1rem' }}>
              <label htmlFor="gsg-detail-select">Select dataset record to inspect</label>
              <select
                id="gsg-detail-select"
                className="gsg-select"
                value={selectedRecord.id}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {records.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </div>

            <h2>{selectedRecord.title}</h2>

            {selectedRecord.revisionStatus === 'superseded' &&
              selectedSuccessor.effective &&
              selectedSuccessor.effective.id !== selectedRecord.id && (
                <div className="gsg-banner gsg-banner-warning" role="alert">
                  <strong>Superseded record:</strong> Do not rely on this archived entry.
                  Current successor is{' '}
                  <strong>{selectedSuccessor.effective.title}</strong>.
                  <div className="gsg-btn-row">
                    <button
                      type="button"
                      className="gsg-btn"
                      onClick={() => setSelectedId(selectedSuccessor.effective.id)}
                    >
                      Open successor record
                    </button>
                  </div>
                </div>
              )}

            {(selectedRecord.linkStatus === 'expired' ||
              selectedRecord.availabilityStatus === 'unavailable') && (
              <div className="gsg-banner gsg-banner-error" role="alert">
                <strong>Expired / unavailable source:</strong> This mirror or link is
                marked {selectedRecord.linkStatus}/{selectedRecord.availabilityStatus}.
                Verify directly with the primary publishing authority rather than reusing
                cached tiles or terms.
              </div>
            )}

            <div className="gsg-grid-2">
              <div className="gsg-card">
                <h3 style={{ marginTop: 0 }}>Official Source Metadata (Immutable Record)</h3>
                <dl className="gsg-dl">
                  <dt>Record ID</dt>
                  <dd>
                    <code>{selectedRecord.id}</code>
                  </dd>
                  <dt>Provenance kind</dt>
                  <dd>
                    {selectedRecord.dataKind === 'official_reference'
                      ? 'Official reference'
                      : 'Illustrative test fixture'}
                  </dd>
                  <dt>Jurisdiction</dt>
                  <dd>{selectedRecord.jurisdiction}</dd>
                  <dt>Publishing authority</dt>
                  <dd>{selectedRecord.publishingAuthority}</dd>
                  <dt>Theme / coverage</dt>
                  <dd>
                    {selectedRecord.theme} · {selectedRecord.geographicCoverage}
                  </dd>
                  <dt>Access tier</dt>
                  <dd>{ACCESS_TIER_LABELS[selectedRecord.accessTier]}</dd>
                  <dt>Licence name</dt>
                  <dd>{selectedRecord.licenceName || 'Missing'}</dd>
                  <dt>Licence version</dt>
                  <dd>{selectedRecord.licenceVersion || 'Missing / unspecified'}</dd>
                  <dt>Licence text origin</dt>
                  <dd>{selectedRecord.textOrigin}</dd>
                  <dt>Dataset version</dt>
                  <dd>{selectedRecord.datasetVersion || 'Unspecified'}</dd>
                  <dt>Dataset published</dt>
                  <dd>{selectedRecord.datasetPublicationDate || 'Missing'}</dd>
                  <dt>Dataset effective</dt>
                  <dd>{selectedRecord.datasetEffectiveDate || 'Missing'}</dd>
                  <dt>Licence published</dt>
                  <dd>{selectedRecord.licencePublishedDate || 'Missing / unspecified'}</dd>
                  <dt>Licence effective</dt>
                  <dd>{selectedRecord.licenceEffectiveDate || 'Missing / unspecified'}</dd>
                  <dt>Last verified</dt>
                  <dd>
                    {selectedRecord.lastVerifiedDate || 'Missing'} (
                    {selectedAudit.freshness.status})
                  </dd>
                  <dt>Source URL</dt>
                  <dd>
                    {safeHttpsUrl(selectedRecord.sourceUrl) ? (
                      <a
                        href={safeHttpsUrl(selectedRecord.sourceUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {safeHttpsUrl(selectedRecord.sourceUrl)}
                      </a>
                    ) : (
                      'Missing valid https:// URL'
                    )}
                  </dd>
                  <dt>Licence URL</dt>
                  <dd>
                    {safeHttpsUrl(selectedRecord.licenceUrl) ? (
                      <a
                        href={safeHttpsUrl(selectedRecord.licenceUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {safeHttpsUrl(selectedRecord.licenceUrl)}
                      </a>
                    ) : (
                      'Missing direct licence URL'
                    )}
                  </dd>
                </dl>

                <h4>Recorded Licence Summary</h4>
                <p>{selectedRecord.licenceTextExcerpt || 'No licence text excerpt recorded — inspect source URL directly.'}</p>

                <h4>Recorded Restrictions</h4>
                <ul className="gsg-list">
                  {selectedRecord.restrictions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="gsg-card">
                <h3 style={{ marginTop: 0 }}>
                  Editorial Plain-Language Explanation (Separated &amp; Review-Gated)
                </h3>
                <div
                  className={`gsg-banner ${selectedReviewGate.requiresGate ? 'gsg-banner-warning' : 'gsg-banner-info'}`}
                  role="note"
                >
                  <strong>Human review status:</strong> {selectedReviewGate.bannerLabel}
                  <div className="gsg-muted">
                    Reviewer: {selectedReviewGate.reviewerLabel}
                    {selectedReviewGate.reviewedDate
                      ? ` · Date: ${selectedReviewGate.reviewedDate}`
                      : ''}
                  </div>
                </div>

                {selectedReviewGate.requiresGate ? (
                  <div>
                    <p className="gsg-muted">
                      Plain-language interpretations of legal terms require human review
                      before reliance. Read the official source metadata first. Acknowledge
                      that this explanation is non-legal informational text to reveal it
                      in this browser session.
                    </p>
                    <button
                      type="button"
                      className="gsg-btn"
                      onClick={handleAcknowledgeReview}
                    >
                      Acknowledge human-review notice &amp; view draft summary
                    </button>
                  </div>
                ) : (
                  selectedEditorial && (
                    <div>
                      <p>{selectedEditorial.plainSummary}</p>
                      <h4>Key watchouts</h4>
                      <ul className="gsg-list">
                        {selectedEditorial.keyWatchouts.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                      <p className="gsg-muted">
                        {selectedEditorial.humanReview?.disclaimer}
                      </p>
                    </div>
                  )
                )}

                <h3>Reuse Permissions Matrix</h3>
                <dl className="gsg-dl">
                  <dt>Commercial reuse</dt>
                  <dd>{PERMISSION_LABELS[selectedRecord.reusePermissions.commercialReuse]}</dd>
                  <dt>Redistribution</dt>
                  <dd>{PERMISSION_LABELS[selectedRecord.reusePermissions.redistribution]}</dd>
                  <dt>Derivative maps</dt>
                  <dd>{PERMISSION_LABELS[selectedRecord.reusePermissions.derivativeMaps]}</dd>
                  <dt>Bulk download</dt>
                  <dd>{PERMISSION_LABELS[selectedRecord.reusePermissions.bulkDownload]}</dd>
                  <dt>Offline caching</dt>
                  <dd>{PERMISSION_LABELS[selectedRecord.reusePermissions.offlineCaching]}</dd>
                </dl>

                <h3>Metadata Quality &amp; Contradiction Audit</h3>
                {selectedAudit.issues.length === 0 ? (
                  <p className="gsg-muted">No completeness or contradiction flags raised.</p>
                ) : (
                  <ul className="gsg-list">
                    {selectedAudit.issues.map((issue) => (
                      <li key={`${issue.code}-${issue.message}`}>
                        <strong>[{issue.severity.toUpperCase()}]</strong> {issue.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="gsg-card">
              <h3 style={{ marginTop: 0 }}>Custodians ({selectedRecord.custodians.length})</h3>
              <div className="gsg-table-wrap">
                <table className="gsg-table">
                  <caption>Custodian declarations and licence status</caption>
                  <thead>
                    <tr>
                      <th scope="col">Custodian</th>
                      <th scope="col">Role</th>
                      <th scope="col">Declared access tier</th>
                      <th scope="col">Declared licence</th>
                      <th scope="col">Jurisdiction</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedRecord.custodians.map((c) => (
                      <tr key={`${c.name}-${c.role}`}>
                        <th scope="row">{c.name}</th>
                        <td>{c.role}</td>
                        <td>{ACCESS_TIER_LABELS[c.declaredAccessTier] || c.declaredAccessTier}</td>
                        <td>{c.declaredLicence}</td>
                        <td>{c.jurisdiction}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="gsg-card">
              <h3 style={{ marginTop: 0 }}>
                Compliant Attribution Example (Text Only — No Protected Map Content)
              </h3>
              <p className="gsg-muted">
                This generator produces plain-text provenance credits only. Never copy
                protected map tiles, contours, logos, or crests, and never imply official
                government endorsement.
              </p>
              <div className="gsg-filter-grid">
                <div className="gsg-field">
                  <label htmlFor="gsg-attr-format">Output format</label>
                  <select
                    id="gsg-attr-format"
                    className="gsg-select"
                    value={attrFormat}
                    onChange={(e) => setAttrFormat(e.target.value)}
                  >
                    <option value="web_map">Web map footer</option>
                    <option value="static_report">Static PDF / civic report</option>
                    <option value="academic_citation">Academic / research citation</option>
                  </select>
                </div>
                <div className="gsg-field">
                  <label htmlFor="gsg-attr-extra">Additional combined sources (optional)</label>
                  <input
                    id="gsg-attr-extra"
                    className="gsg-input"
                    value={attrExtraSources}
                    onChange={(e) => setAttrExtraSources(e.target.value)}
                    placeholder="e.g., Ward boundary table"
                  />
                </div>
              </div>
              <div className="gsg-checkbox-row">
                <label className="gsg-checkbox-label">
                  <input
                    type="checkbox"
                    className="gsg-checkbox"
                    checked={attrModified}
                    onChange={(e) => setAttrModified(e.target.checked)}
                  />
                  Mark as adapted / modified from original source
                </label>
              </div>
              <pre className="gsg-pre" aria-label="Generated attribution text">
                {attributionExample}
              </pre>
            </div>

            <div className="gsg-card">
              <h3 style={{ marginTop: 0 }}>Privacy &amp; Security Cautions</h3>
              <p>
                <strong>Location risk level:</strong>{' '}
                {selectedRecord.locationPrivacyRisk.level.toUpperCase()}
              </p>
              <p>{selectedRecord.locationPrivacyRisk.caution}</p>
            </div>
          </section>
        )}

        {loadState === 'ready' && activeTab === 'wizard' && selectedRecord && wizardResult && (
          <section
            id="gsg-panel-wizard"
            role="tabpanel"
            aria-labelledby="gsg-tab-wizard"
          >
            <h2 style={{ marginTop: 0 }}>Reuse Permission Decision Helper</h2>
            <p className="gsg-muted">
              Select a dataset and describe what you plan to build. The tool applies
              conservative rules to highlight conditions, gaps, and when written
              permission or human review is required.
            </p>

            <div className="gsg-card">
              <div className="gsg-field" style={{ maxWidth: 480 }}>
                <label htmlFor="gsg-wizard-dataset">Target dataset</label>
                <select
                  id="gsg-wizard-dataset"
                  className="gsg-select"
                  value={selectedRecord.id}
                  onChange={(e) => setSelectedId(e.target.value)}
                >
                  {records.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </div>

              <fieldset className="gsg-fieldset" style={{ marginTop: '1rem' }}>
                <legend>Planned use</legend>
                <div className="gsg-checkbox-row" style={{ flexDirection: 'column', gap: '0.5rem' }}>
                  {[
                    ['commercial', 'Commercial product, paid service, or monetised app'],
                    ['redistributeRaw', 'Redistribute original raw files or mirrored tiles'],
                    ['derivativeMap', 'Publish derivative maps, charts, or aggregated indicators'],
                    ['bulkDownload', 'Automated or bulk downloading / scraping'],
                    ['includesPersonalLocations', 'Combine with household, owner, or pinpoint personal locations'],
                  ].map(([key, label]) => (
                    <label key={key} className="gsg-checkbox-label">
                      <input
                        type="checkbox"
                        className="gsg-checkbox"
                        checked={wizardIntent[key]}
                        onChange={(e) =>
                          setWizardIntent((prev) => ({
                            ...prev,
                            [key]: e.target.checked,
                          }))
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div
                className={`gsg-banner ${OUTCOME_LABELS[wizardResult.outcome]?.tone || 'gsg-banner-info'}`}
                role="status"
              >
                <h3 style={{ margin: '0 0 0.35rem' }}>
                  {OUTCOME_LABELS[wizardResult.outcome]?.label}
                </h3>
                <p className="gsg-muted" style={{ margin: '0 0 0.4rem' }}>
                  Jurisdiction: {wizardResult.jurisdiction} · Human legal review required:{' '}
                  <strong>Yes</strong>
                </p>
                <ul className="gsg-list">
                  {wizardResult.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
                <div className="gsg-btn-row">
                  <button
                    type="button"
                    className="gsg-btn"
                    onClick={() => setActiveTab('checklist')}
                  >
                    Open source-linked clarification checklist
                  </button>
                  <button
                    type="button"
                    className="gsg-btn gsg-btn-secondary"
                    onClick={() => setActiveTab('detail')}
                  >
                    Review source metadata &amp; attribution
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {loadState === 'ready' && activeTab === 'compare' && (
          <section
            id="gsg-panel-compare"
            role="tabpanel"
            aria-labelledby="gsg-tab-compare"
          >
            <h2 style={{ marginTop: 0 }}>Side-by-Side Licence Comparison</h2>
            <p className="gsg-muted">
              Select up to {VERIFICATION_POLICY.maxComparisonItems} datasets to compare
              licences, dates, permissions, and cross-jurisdiction mashup risks.
            </p>

            <fieldset className="gsg-fieldset">
              <legend>Choose datasets to compare</legend>
              <div className="gsg-filter-grid">
                {records.map((r) => (
                  <label key={r.id} className="gsg-checkbox-label">
                    <input
                      type="checkbox"
                      className="gsg-checkbox"
                      checked={compareIds.includes(r.id)}
                      onChange={() => toggleCompare(r.id)}
                    />
                    <span>{r.title}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {mashupReport.warnings.length > 0 && (
              <div className="gsg-banner gsg-banner-warning" role="alert">
                <strong>Combined derivative-map cautions:</strong>
                <ul className="gsg-list">
                  {mashupReport.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {comparedRecords.length === 0 ? (
              <div className="gsg-banner gsg-banner-info">
                Select at least one dataset above to view side-by-side conditions.
              </div>
            ) : (
              <div className="gsg-table-wrap">
                <table className="gsg-table">
                  <caption>Comparison of geospatial dataset licence conditions</caption>
                  <thead>
                    <tr>
                      <th scope="col">Condition</th>
                      {comparedRecords.map((r) => (
                        <th key={r.id} scope="col">
                          {r.title}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ['Jurisdiction', (r) => r.jurisdiction],
                      ['Publishing authority', (r) => r.publishingAuthority],
                      ['Custodians count', (r) => String(r.custodians.length)],
                      ['Access tier', (r) => ACCESS_TIER_LABELS[r.accessTier]],
                      ['Licence & version', (r) => `${r.licenceName} (${r.licenceVersion || 'unspecified'})`],
                      ['Dataset published', (r) => r.datasetPublicationDate || 'missing'],
                      ['Licence effective', (r) => r.licenceEffectiveDate || 'missing'],
                      ['Last verified', (r) => r.lastVerifiedDate || 'missing'],
                      ['Commercial reuse', (r) => PERMISSION_LABELS[r.reusePermissions.commercialReuse]],
                      ['Redistribution', (r) => PERMISSION_LABELS[r.reusePermissions.redistribution]],
                      ['Derivative maps', (r) => PERMISSION_LABELS[r.reusePermissions.derivativeMaps]],
                      ['Attribution required', (r) => (r.attributionRules.required ? 'Yes' : 'Unspecified')],
                      ['Privacy risk', (r) => r.locationPrivacyRisk.level],
                      ['Link / revision status', (r) => `${r.linkStatus} / ${r.revisionStatus}`],
                      [
                        'Metadata flags',
                        (r) => {
                          const a = auditDatasetMetadata(r, { referenceDate: effectiveRefDate });
                          return a.issues.length ? a.issues.map((i) => i.code).join(', ') : 'None';
                        },
                      ],
                    ].map(([label, getter]) => (
                      <tr key={label}>
                        <th scope="row">{label}</th>
                        {comparedRecords.map((r) => (
                          <td key={`${r.id}-${label}`}>{getter(r)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {loadState === 'ready' && activeTab === 'checklist' && selectedRecord && (
          <section
            id="gsg-panel-checklist"
            role="tabpanel"
            aria-labelledby="gsg-tab-checklist"
          >
            <h2 style={{ marginTop: 0 }}>Source-Linked Owner Clarification Checklist</h2>
            <p className="gsg-muted">
              Check the questions you need answered and prepare a PII-minimised draft
              request. Personal identifiers and raw coordinates entered below are
              automatically redacted in the preview.
            </p>

            <div className="gsg-card">
              <div className="gsg-filter-grid">
                <div className="gsg-field">
                  <label htmlFor="gsg-chk-dataset">Dataset</label>
                  <select
                    id="gsg-chk-dataset"
                    className="gsg-select"
                    value={selectedRecord.id}
                    onChange={(e) => setSelectedId(e.target.value)}
                  >
                    {records.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="gsg-field">
                  <label htmlFor="gsg-chk-org">Requester category</label>
                  <input
                    id="gsg-chk-org"
                    className="gsg-input"
                    value={clarificationOrg}
                    onChange={(e) => setClarificationOrg(e.target.value)}
                  />
                </div>
              </div>
              <div className="gsg-field" style={{ marginTop: '0.75rem' }}>
                <label htmlFor="gsg-chk-purpose">
                  Describe intended use (avoid personal phone/email/IDs)
                </label>
                <textarea
                  id="gsg-chk-purpose"
                  className="gsg-textarea"
                  value={clarificationPurpose}
                  onChange={(e) => setClarificationPurpose(e.target.value)}
                  placeholder="e.g., Building an open flood-preparedness dashboard aggregating ward summaries."
                />
              </div>
            </div>

            <h3>Generated Checklist Items</h3>
            {checklistItems.map((item) => (
              <div key={item.id} className="gsg-checklist-item">
                <label className="gsg-checkbox-label" style={{ alignItems: 'flex-start' }}>
                  <input
                    type="checkbox"
                    className="gsg-checkbox"
                    checked={item.checked}
                    onChange={() => toggleChecklistItem(item.id)}
                  />
                  <span>
                    <strong>
                      [{item.priority.toUpperCase()}] {item.category}:
                    </strong>{' '}
                    {item.question}
                  </span>
                </label>
                <p className="gsg-muted" style={{ margin: '0.3rem 0 0 1.6rem' }}>
                  Why: {item.why}{' '}
                  {safeHttpsUrl(item.sourceUrl) && (
                    <a
                      href={safeHttpsUrl(item.sourceUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Source link
                    </a>
                  )}
                </p>
              </div>
            ))}

            <h3>PII-Minimised Clarification Request Draft</h3>
            <pre className="gsg-pre" aria-label="Clarification request draft">
              {clarificationDraft}
            </pre>
            <div className="gsg-btn-row">
              <button
                type="button"
                className="gsg-btn"
                onClick={() => handleDownloadSummary('checklist')}
              >
                Download clarification draft (.txt)
              </button>
            </div>
            {downloadNote && (
              <p className="gsg-muted" role="status">
                {downloadNote}
              </p>
            )}
          </section>
        )}

        {loadState === 'ready' && activeTab === 'privacy-audit' && (
          <section
            id="gsg-panel-privacy-audit"
            role="tabpanel"
            aria-labelledby="gsg-tab-privacy-audit"
          >
            <h2 style={{ marginTop: 0 }}>Location Privacy Cautions &amp; Audit Trail</h2>

            <div className="gsg-card">
              <h3 style={{ marginTop: 0 }}>Local Location-Linked Privacy Risk Checker</h3>
              <p className="gsg-muted">
                Runs completely inside your browser. Paste sample headers, notes, or
                location snippets to check for coordinates or personal identifiers before
                sharing externally.
              </p>
              <div className="gsg-field">
                <label htmlFor="gsg-privacy-input">Sample text or column headers</label>
                <textarea
                  id="gsg-privacy-input"
                  className="gsg-textarea"
                  value={privacySample}
                  onChange={(e) => setPrivacySample(e.target.value)}
                  placeholder="e.g., owner_name, house_no, 19.0760, 72.8777"
                />
              </div>
              <div
                className={`gsg-banner ${privacyAssessment.hasFindings ? 'gsg-banner-warning' : 'gsg-banner-info'}`}
                style={{ marginTop: '0.75rem' }}
                role="status"
              >
                <strong>
                  Coordinate pairs detected: {privacyAssessment.coordinatePairsFound}
                </strong>
                <ul className="gsg-list">
                  {privacyAssessment.recommendations.map((rec) => (
                    <li key={rec}>{rec}</li>
                  ))}
                </ul>
                {privacyAssessment.redactedPreview && (
                  <pre className="gsg-pre" aria-label="Redacted preview">
                    {privacyAssessment.redactedPreview}
                  </pre>
                )}
              </div>
            </div>

            <div className="gsg-card">
              <h3 style={{ marginTop: 0 }}>Propose a Local Metadata Correction</h3>
              <p className="gsg-muted">
                Proposed corrections are appended to this browser’s local audit trail and
                marked <code>local_draft</code>. Frozen source records are never modified
                without maintainer verification against an official https:// URL.
              </p>
              <form onSubmit={handleAddAuditCorrection}>
                <div className="gsg-filter-grid">
                  <div className="gsg-field">
                    <label htmlFor="gsg-aud-dataset">Dataset</label>
                    <select
                      id="gsg-aud-dataset"
                      className="gsg-select"
                      value={selectedId}
                      onChange={(e) => setSelectedId(e.target.value)}
                    >
                      {records.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="gsg-field">
                    <label htmlFor="gsg-aud-field">Metadata field</label>
                    <select
                      id="gsg-aud-field"
                      className="gsg-select"
                      value={auditField}
                      onChange={(e) => setAuditField(e.target.value)}
                    >
                      <option value="licenceVersion">licenceVersion</option>
                      <option value="accessTier">accessTier</option>
                      <option value="sourceUrl">sourceUrl</option>
                      <option value="lastVerifiedDate">lastVerifiedDate</option>
                      <option value="attributionRules">attributionRules</option>
                      <option value="custodians">custodians</option>
                    </select>
                  </div>
                  <div className="gsg-field">
                    <label htmlFor="gsg-aud-role">Reviewer role</label>
                    <input
                      id="gsg-aud-role"
                      className="gsg-input"
                      value={auditRole}
                      onChange={(e) => setAuditRole(e.target.value)}
                    />
                  </div>
                </div>
                <div className="gsg-filter-grid" style={{ marginTop: '0.6rem' }}>
                  <div className="gsg-field">
                    <label htmlFor="gsg-aud-value">Proposed value</label>
                    <input
                      id="gsg-aud-value"
                      className="gsg-input"
                      value={auditValue}
                      onChange={(e) => setAuditValue(e.target.value)}
                      placeholder="e.g., Updated v2.0"
                    />
                  </div>
                  <div className="gsg-field">
                    <label htmlFor="gsg-aud-url">Supporting official https:// URL</label>
                    <input
                      id="gsg-aud-url"
                      className="gsg-input"
                      value={auditUrl}
                      onChange={(e) => setAuditUrl(e.target.value)}
                      placeholder="https://data.gov.in/..."
                    />
                  </div>
                </div>
                <div className="gsg-field" style={{ marginTop: '0.6rem' }}>
                  <label htmlFor="gsg-aud-reason">Factual reason (min 10 characters)</label>
                  <textarea
                    id="gsg-aud-reason"
                    className="gsg-textarea"
                    value={auditReason}
                    onChange={(e) => setAuditReason(e.target.value)}
                    placeholder="Describe the discrepancy or revised official notice observed."
                  />
                </div>
                <div className="gsg-btn-row">
                  <button type="submit" className="gsg-btn">
                    Record local audit entry
                  </button>
                  <button
                    type="button"
                    className="gsg-btn gsg-btn-secondary"
                    onClick={() => {
                      clearGuideState();
                      setLocalState({
                        localAuditTrail: [],
                        humanReviews: {},
                        checklistStates: {},
                      });
                      setAuditFeedback({
                        ok: true,
                        message: 'Cleared browser-local drafts and review notes.',
                      });
                    }}
                  >
                    Clear local browser drafts
                  </button>
                </div>
              </form>
              {auditFeedback && (
                <div
                  className={`gsg-banner ${auditFeedback.ok ? 'gsg-banner-ok' : 'gsg-banner-error'}`}
                  style={{ marginTop: '0.75rem' }}
                  role="status"
                >
                  {auditFeedback.message}
                </div>
              )}
            </div>

            <div className="gsg-card">
              <h3 style={{ marginTop: 0 }}>
                Audit Trail ({combinedAuditTrail.length} entries)
              </h3>
              <div className="gsg-table-wrap">
                <table className="gsg-table">
                  <caption>History of corrections, superseded records, link checks, and reviews</caption>
                  <thead>
                    <tr>
                      <th scope="col">Timestamp</th>
                      <th scope="col">Dataset</th>
                      <th scope="col">Type</th>
                      <th scope="col">Origin</th>
                      <th scope="col">Actor role</th>
                      <th scope="col">Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combinedAuditTrail.map((entry) => (
                      <tr key={entry.entryId}>
                        <td>{entry.timestamp.slice(0, 10)}</td>
                        <td>
                          <code>{entry.datasetId}</code>
                        </td>
                        <td>{entry.changeType}</td>
                        <td>{entry.origin}</td>
                        <td>{entry.actorRole}</td>
                        <td>{entry.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
