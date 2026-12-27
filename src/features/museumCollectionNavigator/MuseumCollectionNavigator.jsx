import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import SourceCard from '../../components/SourceCard.jsx';
import { formatVerificationDate } from '../../services/sourceVerificationService.js';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  ACCESSIBLE_VISIT_GUIDANCE,
  READING_ROOM_AND_HANDLING_RULES,
  REPRODUCTION_ATTRIBUTION_GUIDE,
  SHARED_EDITORIAL_DISCLAIMERS,
} from './editorialGuides.js';
import {
  METADATA_ERROR_CATEGORIES,
  buildInstitutionCatalog,
  buildMetadataCorrectionReport,
  buildPrintablePrepSheet,
  compareInstitutionPolicies,
  createAcknowledgementEntry,
  exportAcknowledgementsCsv,
  filterInstitutions,
  generateRequestChecklist,
  listCollectionAreaOptions,
  loadNavigatorData,
  updateAcknowledgementStage,
} from './navigatorEngine.js';
import {
  APPLICATION_STAGES,
  COLLECTION_ACCESS_TIERS,
  DEFAULT_AS_OF_DATE,
  JURISDICTION_LEVELS,
  REPRODUCTION_USE_TYPES,
} from './schemas.js';
import { clearLocalState, loadLocalState, saveLocalState } from './storage.js';
import './navigator.css';

const TABS = Object.freeze([
  { id: 'explore', label: 'Institutions & Sources' },
  { id: 'compare', label: 'Compare Policies' },
  { id: 'checklist', label: 'Checklists, Rules & Rights' },
  { id: 'tracker', label: 'Acknowledgement Tracker' },
  { id: 'correction', label: 'Report Metadata Error' },
  { id: 'print', label: 'Printable Prep Sheet' },
]);

function formatDateOrPending(dateStr) {
  if (!dateStr) return 'Not published / confirm on official portal';
  return formatVerificationDate(dateStr) || dateStr;
}

function triggerDownload(filename, content, mimeType) {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch {
    // Graceful no-op in environments without Blob/URL support.
  }
}

export default function MuseumCollectionNavigator({
  dataLoader = null,
  initialStatus = 'ready',
  asOfDate = DEFAULT_AS_OF_DATE,
}) {
  const defaultCatalog = useMemo(() => buildInstitutionCatalog({ asOfDate }), [asOfDate]);

  const [loadState, setLoadState] = useState(() => ({
    status: dataLoader ? 'loading' : initialStatus,
    catalog: dataLoader || initialStatus !== 'ready' ? [] : defaultCatalog,
    error: null,
    recoveryGuidance:
      initialStatus === 'unavailable'
        ? 'Authoritative source records are temporarily unavailable. Visit museumsofindia.gov.in directly and retry.'
        : null,
  }));

  const [activeTab, setActiveTab] = useState('explore');
  const [query, setQuery] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [collectionAreaFilter, setCollectionAreaFilter] = useState('all');
  const [issueFilter, setIssueFilter] = useState('all');
  const [accessTierFilter, setAccessTierFilter] = useState('all');

  const [compareFirstId, setCompareFirstId] = useState('national-museum-delhi');
  const [compareSecondId, setCompareSecondId] = useState('govt-museum-chennai');

  const [selectedInstitutionId, setSelectedInstitutionId] = useState('national-museum-delhi');
  const [requestType, setRequestType] = useState('research_appointment');
  const [intendedUse, setIntendedUse] = useState(REPRODUCTION_USE_TYPES.PERSONAL_RESEARCH);
  const [itemIdentifier, setItemIdentifier] = useState('');
  const [isForeignResearcher, setIsForeignResearcher] = useState(false);
  const [needsAccessibleVisit, setNeedsAccessibleVisit] = useState(false);

  const [localState, setLocalState] = useState(() => loadLocalState());

  // Acknowledgement tracker form state
  const [ackInstitutionId, setAckInstitutionId] = useState('national-museum-delhi');
  const [ackRequestType, setAckRequestType] = useState('research_appointment');
  const [ackRef, setAckRef] = useState('');
  const [ackDate, setAckDate] = useState(asOfDate);
  const [ackStage, setAckStage] = useState('submitted_ack_received');
  const [ackNotes, setAckNotes] = useState('');
  const [ackFeedback, setAckFeedback] = useState(null);

  // Metadata error correction report state
  const [corrInstitutionId, setCorrInstitutionId] = useState('national-museum-delhi');
  const [corrItemId, setCorrItemId] = useState('');
  const [corrCategory, setCorrCategory] = useState('incorrect_title_or_date');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrObserved, setCorrObserved] = useState('');
  const [corrProposed, setCorrProposed] = useState('');
  const [corrSourceRef, setCorrSourceRef] = useState('');
  const [corrNote, setCorrNote] = useState('');
  const [corrFeedback, setCorrFeedback] = useState(null);

  const runLoad = async (loaderFn) => {
    setLoadState((prev) => ({ ...prev, status: 'loading', error: null }));
    const result = await loadNavigatorData({ fetcher: loaderFn, asOfDate });
    setLoadState(result);
  };

  useEffect(() => {
    if (!dataLoader) return;
    let active = true;
    loadNavigatorData({ fetcher: dataLoader, asOfDate }).then((result) => {
      if (active) setLoadState(result);
    });
    return () => {
      active = false;
    };
  }, [dataLoader, asOfDate]);

  useEffect(() => {
    saveLocalState(localState);
  }, [localState]);

  const catalog = loadState.catalog;
  const areaOptions = useMemo(() => listCollectionAreaOptions(catalog), [catalog]);

  const filteredCatalog = useMemo(
    () =>
      filterInstitutions(catalog, {
        query,
        jurisdictionLevel: jurisdictionFilter,
        collectionArea: collectionAreaFilter,
        issueFilter,
        accessTier: accessTierFilter,
      }),
    [catalog, query, jurisdictionFilter, collectionAreaFilter, issueFilter, accessTierFilter]
  );

  const selectedInstitution = useMemo(
    () => catalog.find((i) => i.id === selectedInstitutionId) || catalog[0] || null,
    [catalog, selectedInstitutionId]
  );

  const comparison = useMemo(() => {
    const first = catalog.find((i) => i.id === compareFirstId) || catalog[0];
    const second = catalog.find((i) => i.id === compareSecondId) || catalog[1] || catalog[0];
    return compareInstitutionPolicies(first, second);
  }, [catalog, compareFirstId, compareSecondId]);

  const checklist = useMemo(
    () =>
      generateRequestChecklist({
        institution: selectedInstitution,
        requestType,
        intendedUse,
        itemIdentifier,
        isForeignResearcher,
        needsAccessibleVisit,
      }),
    [
      selectedInstitution,
      requestType,
      intendedUse,
      itemIdentifier,
      isForeignResearcher,
      needsAccessibleVisit,
    ]
  );

  const prepSheet = useMemo(
    () =>
      buildPrintablePrepSheet({
        institution: selectedInstitution,
        checklist,
        acknowledgementEntries: localState.acknowledgements,
        checkedItems: localState.checkedItems,
        asOfDate,
      }),
    [selectedInstitution, checklist, localState.acknowledgements, localState.checkedItems, asOfDate]
  );

  const kpis = useMemo(() => {
    const staleCount = catalog.filter((i) => i.statusSummary.hasStaleData).length;
    const flaggedCount = catalog.filter((i) => i.statusSummary.hasLinkOrContactFlag).length;
    const suspensionCount = catalog.filter((i) => i.statusSummary.hasSuspensionNotice).length;
    return {
      total: catalog.length,
      staleCount,
      flaggedCount,
      suspensionCount,
    };
  }, [catalog]);

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      const el = document.getElementById(`tab-${targetTab.id}`);
      if (el) el.focus();
    }
  };

  const handleToggleChecklistItem = (key) => {
    setLocalState((prev) => ({
      ...prev,
      checkedItems: {
        ...prev.checkedItems,
        [key]: !prev.checkedItems[key],
      },
    }));
  };

  const handleAddAcknowledgement = (event) => {
    event.preventDefault();
    const result = createAcknowledgementEntry({
      institutionId: ackInstitutionId,
      requestType: ackRequestType,
      acknowledgementRef: ackRef,
      submittedDate: ackDate,
      stage: ackStage,
      notes: ackNotes,
    });
    if (!result.ok) {
      setAckFeedback({ type: 'error', message: result.error });
      return;
    }
    setLocalState((prev) => ({
      ...prev,
      acknowledgements: [result.entry, ...prev.acknowledgements],
    }));
    setAckRef('');
    setAckNotes('');
    setAckFeedback({
      type: 'ok',
      message: `Saved ${result.entry.acknowledgementRef} locally. Stages are self-reported only and not verified against any government server.`,
    });
  };

  const handleStageChange = (entryId, nextStage) => {
    setLocalState((prev) => ({
      ...prev,
      acknowledgements: updateAcknowledgementStage(prev.acknowledgements, entryId, nextStage),
    }));
  };

  const handleDeleteAcknowledgement = (entryId) => {
    setLocalState((prev) => ({
      ...prev,
      acknowledgements: prev.acknowledgements.filter((a) => a.id !== entryId),
    }));
  };

  const handleSubmitCorrectionReport = (event) => {
    event.preventDefault();
    const result = buildMetadataCorrectionReport({
      institutionId: corrInstitutionId,
      catalogueItemId: corrItemId,
      errorCategory: corrCategory,
      publicPageUrl: corrUrl,
      observedText: corrObserved,
      proposedCorrection: corrProposed,
      sourceReference: corrSourceRef,
      reporterNote: corrNote,
    });
    if (!result.ok) {
      setCorrFeedback({ type: 'error', message: result.errors.join(' ') });
      return;
    }
    setLocalState((prev) => ({
      ...prev,
      correctionReports: [result.report, ...prev.correctionReports],
    }));
    setCorrItemId('');
    setCorrUrl('');
    setCorrObserved('');
    setCorrProposed('');
    setCorrSourceRef('');
    setCorrNote('');
    setCorrFeedback({
      type: 'ok',
      message:
        'Structured correction draft saved locally on this device. Send it through the institution’s official portal — this tool does not submit reports automatically.',
    });
  };

  const resetFilters = () => {
    setQuery('');
    setJurisdictionFilter('all');
    setCollectionAreaFilter('all');
    setIssueFilter('all');
    setAccessTierFilter('all');
  };

  const resetAllLocalData = () => {
    clearLocalState();
    setLocalState({
      acknowledgements: [],
      checkedItems: {},
      correctionReports: [],
      savedInstitutionIds: [],
    });
    setAckFeedback({ type: 'ok', message: 'Local tracker and draft records cleared.' });
    setCorrFeedback(null);
  };

  return (
    <main className="mcn-root" aria-labelledby="mcn-page-title">
      <div className="mcn-top-row mcn-no-print">
        <Link className="mcn-back" to="/learn">
          ← Back to Learn tools
        </Link>
        <span className="mcn-meta-line">Reference review date: {formatDateOrPending(asOfDate)}</span>
      </div>

      <header className="mcn-header mcn-no-print">
        <p className="mcn-kicker">Public Heritage &amp; Research Access · Issue #6213</p>
        <h1 id="mcn-page-title">
          Government Museum Collection Access, Reproduction Permission &amp; Research Request Navigator
        </h1>
        <p className="mcn-lead">
          Compare public museum and archive policies across jurisdictions, prepare reading-room and
          reproduction checklists, review source freshness and flagged links, and generate printable
          research visit sheets.
        </p>
      </header>

      <section className="mcn-banner mcn-no-print" aria-label="Source separation notice">
        <strong>Official sources vs. editorial guidance:</strong> Every government-facing source
        record lists explicit jurisdiction, URL, effective date, publication date, and
        last-verified date. {SHARED_EDITORIAL_DISCLAIMERS.noFabricatedStatus}
      </section>

      <section className="mcn-banner mcn-banner--privacy mcn-no-print" aria-label="Privacy safeguard">
        <strong>Privacy &amp; security safeguard:</strong>{' '}
        {SHARED_EDITORIAL_DISCLAIMERS.privacyGuarantee}{' '}
        {SHARED_EDITORIAL_DISCLAIMERS.acknowledgementOnly}
      </section>

      {loadState.status === 'loading' && (
        <section className="mcn-state-box" role="status" aria-live="polite">
          <h2>Loading museum policy records…</h2>
          <p>Checking explicit provenance fields, link flags, and freshness thresholds.</p>
        </section>
      )}

      {loadState.status === 'error' && (
        <section className="mcn-state-box mcn-banner--error" role="alert">
          <h2>Could not retrieve museum policy records</h2>
          <p>{loadState.error || 'An unexpected error occurred while reading source data.'}</p>
          <p>{loadState.recoveryGuidance}</p>
          <div className="mcn-actions">
            <button type="button" className="mcn-btn mcn-btn--primary" onClick={() => runLoad(dataLoader)}>
              Retry loading records
            </button>
            <button type="button" className="mcn-btn" onClick={() => runLoad(null)}>
              Load bundled reference dataset
            </button>
          </div>
        </section>
      )}

      {loadState.status === 'unavailable' && (
        <section className="mcn-state-box mcn-banner--warn" role="alert">
          <h2>Authoritative source records unavailable</h2>
          <p>{loadState.recoveryGuidance}</p>
          <div className="mcn-actions">
            <button type="button" className="mcn-btn mcn-btn--primary" onClick={() => runLoad(dataLoader)}>
              Retry source check
            </button>
            <button type="button" className="mcn-btn" onClick={() => runLoad(null)}>
              View bundled reference directory
            </button>
          </div>
        </section>
      )}

      {loadState.status === 'empty' && (
        <section className="mcn-state-box" role="status">
          <h2>No museum institution records loaded</h2>
          <p>{loadState.recoveryGuidance}</p>
          <div className="mcn-actions">
            <button type="button" className="mcn-btn mcn-btn--primary" onClick={() => runLoad(null)}>
              Load default museum directory
            </button>
          </div>
        </section>
      )}

      {(loadState.status === 'ready' || loadState.status === 'stale') && (
        <>
          {loadState.status === 'stale' && (
            <section className="mcn-banner mcn-banner--warn" role="alert">
              <strong>Stale source warning:</strong> {loadState.recoveryGuidance}
            </section>
          )}

          <section className="mcn-kpi-grid mcn-no-print" aria-label="Directory summary metrics">
            <div className="mcn-kpi">
              <span className="mcn-kpi-value">{kpis.total}</span>
              <span className="mcn-kpi-label">Public institutions tracked</span>
            </div>
            <div className="mcn-kpi">
              <span className="mcn-kpi-value">{kpis.staleCount}</span>
              <span className="mcn-kpi-label">With stale records (&gt;180d)</span>
            </div>
            <div className="mcn-kpi">
              <span className="mcn-kpi-value">{kpis.flaggedCount}</span>
              <span className="mcn-kpi-label">With link / contact flags</span>
            </div>
            <div className="mcn-kpi">
              <span className="mcn-kpi-value">{kpis.suspensionCount}</span>
              <span className="mcn-kpi-label">Suspension check slots</span>
            </div>
          </section>

          <div className="mcn-tablist" role="tablist" aria-label="Museum collection navigator sections">
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                type="button"
                role="tab"
                className="mcn-tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`panel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'explore' && (
            <section
              id="panel-explore"
              role="tabpanel"
              aria-labelledby="tab-explore"
              className="mcn-panel"
            >
              <h2>Institution Profiles &amp; Official Policy Sources</h2>
              <div className="mcn-filters">
                <div className="mcn-field">
                  <label htmlFor="mcn-search">Search institution, city, or collection</label>
                  <input
                    id="mcn-search"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. manuscripts, Kolkata, Chennai"
                  />
                </div>
                <div className="mcn-field">
                  <label htmlFor="mcn-jurisdiction">Jurisdiction</label>
                  <select
                    id="mcn-jurisdiction"
                    value={jurisdictionFilter}
                    onChange={(e) => setJurisdictionFilter(e.target.value)}
                  >
                    <option value="all">All jurisdictions</option>
                    <option value={JURISDICTION_LEVELS.CENTRAL}>Central Government</option>
                    <option value={JURISDICTION_LEVELS.STATE}>State Government</option>
                  </select>
                </div>
                <div className="mcn-field">
                  <label htmlFor="mcn-collection-area">Collection area</label>
                  <select
                    id="mcn-collection-area"
                    value={collectionAreaFilter}
                    onChange={(e) => setCollectionAreaFilter(e.target.value)}
                  >
                    <option value="all">All collection areas</option>
                    {areaOptions.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mcn-field">
                  <label htmlFor="mcn-access-tier">Access tier</label>
                  <select
                    id="mcn-access-tier"
                    value={accessTierFilter}
                    onChange={(e) => setAccessTierFilter(e.target.value)}
                  >
                    <option value="all">All access tiers</option>
                    <option value={COLLECTION_ACCESS_TIERS.PUBLIC_CATALOGUE}>
                      Public catalogue
                    </option>
                    <option value={COLLECTION_ACCESS_TIERS.READING_ROOM}>
                      Reading room / study visit
                    </option>
                    <option value={COLLECTION_ACCESS_TIERS.RESTRICTED_COLLECTION}>
                      Restricted collection
                    </option>
                  </select>
                </div>
                <div className="mcn-field">
                  <label htmlFor="mcn-issue-filter">Verification &amp; notice filter</label>
                  <select
                    id="mcn-issue-filter"
                    value={issueFilter}
                    onChange={(e) => setIssueFilter(e.target.value)}
                  >
                    <option value="all">All records</option>
                    <option value="has_suspension">Has suspension check notice</option>
                    <option value="has_stale">Has stale data (&gt;180 days)</option>
                    <option value="has_link_or_contact_flag">Outdated contact / broken link</option>
                    <option value="has_superseded">Has superseded record history</option>
                  </select>
                </div>
              </div>

              {filteredCatalog.length === 0 ? (
                <div className="mcn-state-box" role="status">
                  <h3>No institutions match these filters</h3>
                  <p>Broaden your search term or reset filters to view all tracked public institutions.</p>
                  <button type="button" className="mcn-btn mcn-btn--primary" onClick={resetFilters}>
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="mcn-card-grid">
                  {filteredCatalog.map((inst) => (
                    <article key={inst.id} className="mcn-card">
                      <div>
                        <h3>{inst.name}</h3>
                        <p className="mcn-meta-line">
                          {inst.city}, {inst.state} · {inst.institutionType}
                        </p>
                      </div>

                      <div className="mcn-badges">
                        <span className="mcn-badge mcn-badge--info">
                          {inst.jurisdiction.level === 'state' ? 'State Govt' : 'Central Govt'}
                        </span>
                        {inst.statusSummary.hasStaleData && (
                          <span className="mcn-badge mcn-badge--warn">Stale record flagged</span>
                        )}
                        {inst.statusSummary.hasSuspensionNotice && (
                          <span className="mcn-badge mcn-badge--warn">
                            Check suspension notice
                          </span>
                        )}
                        {inst.statusSummary.hasUnavailableSource && (
                          <span className="mcn-badge mcn-badge--error">Broken link flagged</span>
                        )}
                        {inst.statusSummary.hasSupersededHistory && (
                          <span className="mcn-badge">Superseded history</span>
                        )}
                      </div>

                      <p className="mcn-meta-line">
                        <strong>Collection areas:</strong> {inst.collectionAreas.join(', ')}
                      </p>

                      <div className="mcn-split">
                        <div className="mcn-subbox">
                          <h4>Public Catalogue Access</h4>
                          <p>{inst.publicCatalogueLabel}</p>
                          {inst.editorialGuide && (
                            <p>{inst.editorialGuide.publicCatalogueExplanation}</p>
                          )}
                        </div>
                        <div className="mcn-subbox">
                          <h4>Restricted Collection Access</h4>
                          <ul>
                            {inst.restrictedAccessRequires.map((req) => (
                              <li key={req}>{req}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {inst.suspensionNotices.map((notice) => (
                        <div key={notice.id} className="mcn-banner mcn-banner--warn" role="note">
                          <strong>Temporary access suspension check:</strong>{' '}
                          {notice.suspensionNotice.reasonSummary}{' '}
                          <span>({notice.suspensionNotice.scope})</span>
                        </div>
                      ))}

                      {inst.supersededRecords.length > 0 && (
                        <div className="mcn-banner mcn-banner--warn" role="note">
                          <strong>Superseded record history:</strong>{' '}
                          {inst.supersededRecords.map((rec) => (
                            <span key={rec.id}>
                              &ldquo;{rec.documentTitle}&rdquo; was superseded by{' '}
                              {rec.supersededBy?.label || rec.supersededBy?.recordId}
                              {rec.supersededBy?.effectiveDate
                                ? ` (effective ${rec.supersededBy.effectiveDate})`
                                : ''}
                              .{' '}
                            </span>
                          ))}
                        </div>
                      )}

                      {inst.primarySourceRecord && (
                        <div className="mcn-source-block">
                          <strong>Authoritative Source Record (separated from editorial copy)</strong>
                          <dl className="mcn-dl">
                            <dt>Jurisdiction</dt>
                            <dd>
                              {inst.primarySourceRecord.jurisdiction.governingAuthority} (
                              {inst.primarySourceRecord.jurisdiction.region})
                            </dd>
                            <dt>Source URL</dt>
                            <dd>
                              <a
                                href={safeHttpUrl(inst.primarySourceRecord.sourceUrl) || undefined}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {inst.primarySourceRecord.sourceUrl}
                              </a>
                            </dd>
                            <dt>Effective date</dt>
                            <dd>{formatDateOrPending(inst.primarySourceRecord.effectiveDate)}</dd>
                            <dt>Publication date</dt>
                            <dd>{formatDateOrPending(inst.primarySourceRecord.publicationDate)}</dd>
                            <dt>Last verified</dt>
                            <dd>
                              {formatDateOrPending(inst.primarySourceRecord.lastVerifiedDate)} (
                              {inst.primarySourceRecord.freshness.label})
                            </dd>
                          </dl>
                        </div>
                      )}

                      {inst.flaggedIssues.some((f) => f.severity === 'warning' || f.severity === 'error') && (
                        <div className="mcn-subbox">
                          <h4>Flagged Link &amp; Contact Warnings</h4>
                          <ul>
                            {inst.flaggedIssues
                              .filter((f) => f.severity === 'warning' || f.severity === 'error')
                              .map((flag, idx) => (
                                <li key={`${flag.sourceRecordId}-${flag.code}-${idx}`}>
                                  {flag.message}
                                </li>
                              ))}
                          </ul>
                        </div>
                      )}

                      <SourceCard
                        source={{
                          name: `${inst.name} — Official Portal`,
                          url: inst.officialPortalUrl,
                          verified:
                            inst.primarySourceRecord?.verificationStatus === 'verified',
                        }}
                      />

                      <div className="mcn-actions">
                        <button
                          type="button"
                          className="mcn-btn mcn-btn--primary"
                          onClick={() => {
                            setSelectedInstitutionId(inst.id);
                            setActiveTab('checklist');
                          }}
                        >
                          Prepare request checklist
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'compare' && (
            <section
              id="panel-compare"
              role="tabpanel"
              aria-labelledby="tab-compare"
              className="mcn-panel"
            >
              <h2>Compare Policies Across Institutions</h2>
              <p className="mcn-meta-line">
                Rows where requirements differ across institutions are highlighted.
              </p>
              <div className="mcn-form-grid">
                <div className="mcn-field">
                  <label htmlFor="mcn-compare-a">Institution A</label>
                  <select
                    id="mcn-compare-a"
                    value={compareFirstId}
                    onChange={(e) => setCompareFirstId(e.target.value)}
                  >
                    {catalog.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mcn-field">
                  <label htmlFor="mcn-compare-b">Institution B</label>
                  <select
                    id="mcn-compare-b"
                    value={compareSecondId}
                    onChange={(e) => setCompareSecondId(e.target.value)}
                  >
                    {catalog.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {comparison.comparable && (
                <>
                  <p className="mcn-meta-line" style={{ marginTop: '0.7rem' }}>
                    <strong>{comparison.differencesCount}</strong> policy difference(s) found
                    between {comparison.firstInstitutionName} and{' '}
                    {comparison.secondInstitutionName}.
                  </p>
                  <div className="mcn-table-wrap">
                    <table className="mcn-table">
                      <thead>
                        <tr>
                          <th scope="col">Policy dimension</th>
                          <th scope="col">{comparison.firstInstitutionName}</th>
                          <th scope="col">{comparison.secondInstitutionName}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {comparison.rows.map((row) => (
                          <tr key={row.field} className={row.differs ? 'mcn-diff-row' : ''}>
                            <th scope="row">
                              {row.field}
                              {row.differs ? ' (Differs)' : ''}
                            </th>
                            <td>{row.firstValue}</td>
                            <td>{row.secondValue}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          )}

          {activeTab === 'checklist' && (
            <section
              id="panel-checklist"
              role="tabpanel"
              aria-labelledby="tab-checklist"
              className="mcn-panel"
            >
              <h2>Request Checklist, Handling Rules, Fees &amp; Accessibility</h2>
              <div className="mcn-form-grid">
                <div className="mcn-field">
                  <label htmlFor="mcn-req-inst">Holding institution</label>
                  <select
                    id="mcn-req-inst"
                    value={selectedInstitution?.id || ''}
                    onChange={(e) => setSelectedInstitutionId(e.target.value)}
                  >
                    {catalog.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mcn-field">
                  <label htmlFor="mcn-req-type">Request type</label>
                  <select
                    id="mcn-req-type"
                    value={requestType}
                    onChange={(e) => setRequestType(e.target.value)}
                  >
                    <option value="research_appointment">Research appointment / study visit</option>
                    <option value="reproduction_permission">
                      Image / document reproduction permission
                    </option>
                  </select>
                </div>
                <div className="mcn-field">
                  <label htmlFor="mcn-req-use">Intended use (for reproduction rights)</label>
                  <select
                    id="mcn-req-use"
                    value={intendedUse}
                    onChange={(e) => setIntendedUse(e.target.value)}
                  >
                    {REPRODUCTION_ATTRIBUTION_GUIDE.map((entry) => (
                      <option key={entry.useType} value={entry.useType}>
                        {entry.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mcn-field">
                  <label htmlFor="mcn-item-id">Public catalogue / accession number (optional)</label>
                  <input
                    id="mcn-item-id"
                    type="text"
                    value={itemIdentifier}
                    onChange={(e) => setItemIdentifier(e.target.value)}
                    placeholder="e.g. MS-123 or File No. from public index"
                  />
                </div>
              </div>

              <div className="mcn-split" style={{ marginTop: '0.6rem' }}>
                <label className="mcn-check-row">
                  <input
                    type="checkbox"
                    checked={isForeignResearcher}
                    onChange={(e) => setIsForeignResearcher(e.target.checked)}
                  />
                  <span>Include foreign researcher clearance steps</span>
                </label>
                <label className="mcn-check-row">
                  <input
                    type="checkbox"
                    checked={needsAccessibleVisit}
                    onChange={(e) => setNeedsAccessibleVisit(e.target.checked)}
                  />
                  <span>Include accessible formats / assisted visit steps</span>
                </label>
              </div>

              {checklist.valid && (
                <>
                  <div className="mcn-banner mcn-banner--warn" role="note">
                    {checklist.disclaimer}
                  </div>
                  <ul className="mcn-checklist">
                    {checklist.items.map((item) => {
                      const key = `${selectedInstitution.id}:${checklist.requestType}:${item.id}`;
                      const checked = Boolean(localState.checkedItems[key]);
                      return (
                        <li key={item.id} className="mcn-checklist-item">
                          <label className="mcn-check-row">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleChecklistItem(key)}
                            />
                            <span>
                              <strong>
                                [{item.category}] {item.label}
                              </strong>
                              <br />
                              <span className="mcn-meta-line">{item.detail}</span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mcn-actions">
                    <button
                      type="button"
                      className="mcn-btn mcn-btn--primary"
                      onClick={() => setActiveTab('print')}
                    >
                      Open printable prep sheet
                    </button>
                  </div>
                </>
              )}

              <div className="mcn-split" style={{ marginTop: '1.25rem' }}>
                <div className="mcn-subbox">
                  <h3>Fee Schedules &amp; Payment Channels</h3>
                  <p>
                    <strong>Disclosure status:</strong>{' '}
                    {selectedInstitution?.feeDisclosure?.status === 'schedule_not_online'
                      ? 'Schedule not published online'
                      : 'Verify directly on official source notification'}
                  </p>
                  <p>
                    <strong>Source date:</strong>{' '}
                    {formatDateOrPending(selectedInstitution?.feeDisclosure?.sourceDate)}
                  </p>
                  <p>{selectedInstitution?.feeDisclosure?.note}</p>
                  <p>
                    <em>
                      No fee amounts are fabricated in this guide. Always obtain an official
                      written quotation or current gazette notice before paying.
                    </em>
                  </p>
                </div>

                <div className="mcn-subbox">
                  <h3>Rights &amp; Attribution Requirements</h3>
                  {REPRODUCTION_ATTRIBUTION_GUIDE.map((guide) => (
                    <div key={guide.useType} style={{ marginBottom: '0.65rem' }}>
                      <strong>{guide.label}</strong>
                      <p>{guide.approvalRequired}</p>
                      <p>
                        <em>Credit template:</em> {guide.attributionTemplate}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mcn-split" style={{ marginTop: '1rem' }}>
                <div className="mcn-subbox">
                  <h3>Reading-Room, Study-Visit &amp; Object-Handling Rules</h3>
                  <ul>
                    {READING_ROOM_AND_HANDLING_RULES.map((rule) => (
                      <li key={rule.id}>
                        <strong>{rule.title}:</strong> {rule.guidance}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mcn-subbox">
                  <h3>Accessible Formats &amp; Assisted Visits</h3>
                  <ul>
                    {ACCESSIBLE_VISIT_GUIDANCE.map((item) => (
                      <li key={item.id}>
                        <strong>{item.title}:</strong> {item.guidance}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'tracker' && (
            <section
              id="panel-tracker"
              role="tabpanel"
              aria-labelledby="tab-tracker"
              className="mcn-panel"
            >
              <h2>Application Stage Tracker (User-Entered Acknowledgements Only)</h2>
              <div className="mcn-banner mcn-banner--privacy">
                {SHARED_EDITORIAL_DISCLAIMERS.acknowledgementOnly} Do not enter phone numbers,
                Aadhaar/ID numbers, or restricted vault codes.
              </div>

              <form onSubmit={handleAddAcknowledgement}>
                <div className="mcn-form-grid">
                  <div className="mcn-field">
                    <label htmlFor="mcn-ack-inst">Institution</label>
                    <select
                      id="mcn-ack-inst"
                      value={ackInstitutionId}
                      onChange={(e) => setAckInstitutionId(e.target.value)}
                    >
                      {catalog.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mcn-field">
                    <label htmlFor="mcn-ack-type">Request type</label>
                    <select
                      id="mcn-ack-type"
                      value={ackRequestType}
                      onChange={(e) => setAckRequestType(e.target.value)}
                    >
                      <option value="research_appointment">Research appointment</option>
                      <option value="reproduction_permission">Reproduction permission</option>
                    </select>
                  </div>
                  <div className="mcn-field">
                    <label htmlFor="mcn-ack-ref">Acknowledgement reference *</label>
                    <input
                      id="mcn-ack-ref"
                      type="text"
                      value={ackRef}
                      onChange={(e) => setAckRef(e.target.value)}
                      placeholder="e.g. NM-2026-REQ-042"
                    />
                  </div>
                  <div className="mcn-field">
                    <label htmlFor="mcn-ack-date">Submission date (YYYY-MM-DD)</label>
                    <input
                      id="mcn-ack-date"
                      type="date"
                      value={ackDate}
                      onChange={(e) => setAckDate(e.target.value)}
                    />
                  </div>
                  <div className="mcn-field">
                    <label htmlFor="mcn-ack-stage">Current self-reported stage</label>
                    <select
                      id="mcn-ack-stage"
                      value={ackStage}
                      onChange={(e) => setAckStage(e.target.value)}
                    >
                      {APPLICATION_STAGES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="mcn-field" style={{ marginTop: '0.7rem' }}>
                  <label htmlFor="mcn-ack-notes">Local notes (sensitive IDs are auto-redacted)</label>
                  <textarea
                    id="mcn-ack-notes"
                    value={ackNotes}
                    onChange={(e) => setAckNotes(e.target.value)}
                    placeholder="e.g. Follow up with library desk after holiday closure"
                  />
                </div>
                <div className="mcn-actions">
                  <button type="submit" className="mcn-btn mcn-btn--primary">
                    Save acknowledgement locally
                  </button>
                  {localState.acknowledgements.length > 0 && (
                    <button
                      type="button"
                      className="mcn-btn"
                      onClick={() =>
                        triggerDownload(
                          'museum-acknowledgements.csv',
                          exportAcknowledgementsCsv(localState.acknowledgements, catalog),
                          'text/csv;charset=utf-8'
                        )
                      }
                    >
                      Export tracker CSV
                    </button>
                  )}
                  <button type="button" className="mcn-btn mcn-btn--danger" onClick={resetAllLocalData}>
                    Clear all local data
                  </button>
                </div>
              </form>

              {ackFeedback && (
                <p
                  role={ackFeedback.type === 'error' ? 'alert' : 'status'}
                  className={`mcn-banner ${ackFeedback.type === 'error' ? 'mcn-banner--error' : 'mcn-banner--privacy'}`}
                  style={{ marginTop: '0.85rem' }}
                >
                  {ackFeedback.message}
                </p>
              )}

              {localState.acknowledgements.length === 0 ? (
                <div className="mcn-state-box" style={{ marginTop: '1rem' }}>
                  <h3>No acknowledgement references saved yet</h3>
                  <p>
                    Once you receive an official receipt or acknowledgement number from a museum or
                    archive, record it above to track your progress locally.
                  </p>
                </div>
              ) : (
                <div className="mcn-table-wrap">
                  <table className="mcn-table">
                    <thead>
                      <tr>
                        <th scope="col">Reference</th>
                        <th scope="col">Institution</th>
                        <th scope="col">Submitted</th>
                        <th scope="col">Self-reported stage</th>
                        <th scope="col">Notes</th>
                        <th scope="col">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {localState.acknowledgements.map((entry) => {
                        const instName =
                          catalog.find((i) => i.id === entry.institutionId)?.name ||
                          entry.institutionId;
                        return (
                          <tr key={entry.id}>
                            <td>
                              <strong>{entry.acknowledgementRef}</strong>
                              <br />
                              <span className="mcn-meta-line">User-entered only</span>
                            </td>
                            <td>{instName}</td>
                            <td>{entry.submittedDate}</td>
                            <td>
                              <label className="sr-only" htmlFor={`stage-${entry.id}`}>
                                Stage for {entry.acknowledgementRef}
                              </label>
                              <select
                                id={`stage-${entry.id}`}
                                value={entry.stage}
                                onChange={(e) => handleStageChange(entry.id, e.target.value)}
                              >
                                {APPLICATION_STAGES.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.label}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td>{entry.notes || '—'}</td>
                            <td>
                              <button
                                type="button"
                                className="mcn-btn mcn-btn--danger"
                                onClick={() => handleDeleteAcknowledgement(entry.id)}
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activeTab === 'correction' && (
            <section
              id="panel-correction"
              role="tabpanel"
              aria-labelledby="tab-correction"
              className="mcn-panel"
            >
              <h2>Structured Catalogue Metadata Error Report</h2>
              <p className="mcn-lead">
                Draft a structured correction for errors in <strong>public</strong> catalogue
                entries (wrong dates, accession numbers, broken links, or missing attribution).
                Never include restricted storage/vault locations or personal contact IDs.
              </p>

              <form onSubmit={handleSubmitCorrectionReport}>
                <div className="mcn-form-grid">
                  <div className="mcn-field">
                    <label htmlFor="mcn-corr-inst">Institution</label>
                    <select
                      id="mcn-corr-inst"
                      value={corrInstitutionId}
                      onChange={(e) => setCorrInstitutionId(e.target.value)}
                    >
                      {catalog.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mcn-field">
                    <label htmlFor="mcn-corr-item">Public catalogue / accession ID *</label>
                    <input
                      id="mcn-corr-item"
                      type="text"
                      value={corrItemId}
                      onChange={(e) => setCorrItemId(e.target.value)}
                      placeholder="e.g. ACC-1972-04"
                    />
                  </div>
                  <div className="mcn-field">
                    <label htmlFor="mcn-corr-cat">Error category</label>
                    <select
                      id="mcn-corr-cat"
                      value={corrCategory}
                      onChange={(e) => setCorrCategory(e.target.value)}
                    >
                      {METADATA_ERROR_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mcn-field">
                    <label htmlFor="mcn-corr-url">Public catalogue page URL (optional)</label>
                    <input
                      id="mcn-corr-url"
                      type="url"
                      value={corrUrl}
                      onChange={(e) => setCorrUrl(e.target.value)}
                      placeholder="https://museumsofindia.gov.in/..."
                    />
                  </div>
                </div>

                <div className="mcn-form-grid" style={{ marginTop: '0.7rem' }}>
                  <div className="mcn-field">
                    <label htmlFor="mcn-corr-obs">Observed public metadata text *</label>
                    <textarea
                      id="mcn-corr-obs"
                      value={corrObserved}
                      onChange={(e) => setCorrObserved(e.target.value)}
                      placeholder="Quote the incorrect field shown on the public catalogue."
                    />
                  </div>
                  <div className="mcn-field">
                    <label htmlFor="mcn-corr-prop">Proposed factual correction *</label>
                    <textarea
                      id="mcn-corr-prop"
                      value={corrProposed}
                      onChange={(e) => setCorrProposed(e.target.value)}
                      placeholder="State the corrected text clearly."
                    />
                  </div>
                </div>

                <div className="mcn-form-grid" style={{ marginTop: '0.7rem' }}>
                  <div className="mcn-field">
                    <label htmlFor="mcn-corr-source">Supporting published source reference</label>
                    <input
                      id="mcn-corr-source"
                      type="text"
                      value={corrSourceRef}
                      onChange={(e) => setCorrSourceRef(e.target.value)}
                      placeholder="e.g. Published catalogue volume & page"
                    />
                  </div>
                  <div className="mcn-field">
                    <label htmlFor="mcn-corr-note">Additional note (optional)</label>
                    <input
                      id="mcn-corr-note"
                      type="text"
                      value={corrNote}
                      onChange={(e) => setCorrNote(e.target.value)}
                    />
                  </div>
                </div>

                <div className="mcn-actions">
                  <button type="submit" className="mcn-btn mcn-btn--primary">
                    Save correction draft locally
                  </button>
                </div>
              </form>

              {corrFeedback && (
                <p
                  role={corrFeedback.type === 'error' ? 'alert' : 'status'}
                  className={`mcn-banner ${corrFeedback.type === 'error' ? 'mcn-banner--error' : 'mcn-banner--privacy'}`}
                  style={{ marginTop: '0.85rem' }}
                >
                  {corrFeedback.message}
                </p>
              )}

              {localState.correctionReports.length > 0 && (
                <div style={{ marginTop: '1rem' }}>
                  <h3>Saved Local Correction Drafts ({localState.correctionReports.length})</h3>
                  {localState.correctionReports.map((report) => (
                    <article key={report.id} className="mcn-subbox" style={{ marginTop: '0.6rem' }}>
                      <strong>{report.catalogueItemId}</strong> ·{' '}
                      <span className="mcn-badge">{report.errorCategory}</span> ·{' '}
                      <span className="mcn-meta-line">Draft only (not submitted)</span>
                      <p>
                        <strong>Observed:</strong> {report.observedText}
                      </p>
                      <p>
                        <strong>Proposed:</strong> {report.proposedCorrection}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'print' && (
            <section
              id="panel-print"
              role="tabpanel"
              aria-labelledby="tab-print"
              className="mcn-panel"
            >
              <div className="mcn-no-print">
                <h2>Printable Research Visit Preparation Sheet</h2>
                <p className="mcn-meta-line">
                  Use Print to save a paper or PDF copy, or download the plain-text summary for
                  low-bandwidth offline use.
                </p>
                <div className="mcn-actions">
                  <button
                    type="button"
                    className="mcn-btn mcn-btn--primary"
                    onClick={() => {
                      if (typeof window !== 'undefined' && typeof window.print === 'function') {
                        window.print();
                      }
                    }}
                  >
                    Print preparation sheet
                  </button>
                  {prepSheet && (
                    <button
                      type="button"
                      className="mcn-btn"
                      onClick={() =>
                        triggerDownload(
                          `${selectedInstitution?.id || 'museum'}-prep-sheet.txt`,
                          prepSheet.plainText,
                          'text/plain;charset=utf-8'
                        )
                      }
                    >
                      Download plain-text sheet (.txt)
                    </button>
                  )}
                </div>
              </div>

              {prepSheet && (
                <article className="mcn-print-sheet" aria-label="Printable preparation sheet">
                  <h3>{prepSheet.title}</h3>
                  <dl className="mcn-dl">
                    <dt>Generated on</dt>
                    <dd>{prepSheet.generatedDate} (not a booking confirmation)</dd>
                    <dt>Jurisdiction</dt>
                    <dd>{prepSheet.jurisdictionLabel}</dd>
                    <dt>Official portal</dt>
                    <dd>{prepSheet.officialPortalUrl}</dd>
                    <dt>Digital catalogue</dt>
                    <dd>{prepSheet.digitalCatalogueUrl}</dd>
                  </dl>
                  {(prepSheet.hasStaleWarning || prepSheet.hasSuspensionWarning) && (
                    <div className="mcn-banner mcn-banner--warn">
                      {prepSheet.hasStaleWarning && (
                        <span>Stale source warning: re-verify policy dates before travel. </span>
                      )}
                      {prepSheet.hasSuspensionWarning && (
                        <span>Check active suspension notices on the official portal.</span>
                      )}
                    </div>
                  )}
                  <h4>Checklist Items</h4>
                  <pre className="mcn-pre">{prepSheet.plainText}</pre>
                </article>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}
