import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  EDITORIAL_GUIDE,
  HUB_REFERENCE_DATE,
  OBJECTION_CHECKLIST_TEMPLATE,
  WETLAND_RECORDS,
} from './catalog';
import { isSafeOfficialUrl, scanRepresentationNotes } from './privacy';
import {
  clearPreparationState,
  createEmptyPreparationState,
  loadPreparationState,
  savePreparationState,
} from './storage';
import { getHubCopy, getTranslationMeta, TRANSLATION_LANGUAGES } from './translations';
import {
  assessMapStatus,
  assessVerificationFreshness,
  buildConsultationTimeline,
  buildPrintableSummaryText,
  buildRevisionHistory,
  compareNotificationVersions,
  detectOverlappingWetlandNames,
  evaluateSubmissionDeadline,
  filterWetlandRecords,
  getDefaultComparisonPair,
  getFilterOptions,
  sanitizeCatalogRecords,
} from './wetlandHubEngine';
import './wetlandHub.css';

const TAB_IDS = ['overview', 'compare', 'history', 'checklist', 'guide', 'print'];

function stageBadgeClass(stage) {
  if (stage === 'draft') return 'wetland-hub__badge wetland-hub__badge--draft';
  if (stage === 'final') return 'wetland-hub__badge wetland-hub__badge--final';
  if (stage === 'amended') return 'wetland-hub__badge wetland-hub__badge--amended';
  if (stage === 'withdrawn') return 'wetland-hub__badge wetland-hub__badge--withdrawn';
  return 'wetland-hub__badge wetland-hub__badge--demo';
}

function formatDeadlineLabel(status) {
  const map = {
    open: 'Open',
    'closing-soon': 'Closing soon',
    'closing-today': 'Closing today',
    closed: 'Closed',
    withdrawn: 'Withdrawn',
    'not-published': 'Deadline not published',
    unavailable: 'Unavailable',
  };
  return map[status] || status;
}

function formatEventType(eventType) {
  const map = {
    'hearing-scheduled': 'Hearing scheduled',
    'hearing-rescheduled': 'Hearing rescheduled',
    'deadline-extended': 'Deadline extended',
    corrigendum: 'Corrigendum update',
    'minutes-published': 'Minutes published',
    'consultation-closed': 'Consultation closed',
    'notice-withdrawn': 'Notice withdrawn',
  };
  return map[eventType] || eventType;
}

function safeDownloadText(filename, content) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SafeExternalLink({ href, children }) {
  if (!isSafeOfficialUrl(href)) {
    return <span>Unavailable (link failed safety check)</span>;
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

export default function WetlandBoundaryNotificationHub({
  initialRecords = WETLAND_RECORDS,
  loadRecords = null,
  referenceDate = HUB_REFERENCE_DATE,
}) {
  const [recordsState, setRecordsState] = useState(() => {
    if (loadRecords) {
      return { status: 'loading', records: [], errorMessage: '', strippedFields: [] };
    }
    const sanitized = sanitizeCatalogRecords(initialRecords);
    return {
      status: 'ready',
      records: sanitized.records,
      errorMessage: '',
      strippedFields: sanitized.removedFields,
    };
  });

  const [language, setLanguage] = useState('en');
  const [filters, setFilters] = useState({
    state: 'all',
    district: 'all',
    authority: 'all',
    stage: 'all',
    query: '',
  });
  const [selectedRecordId, setSelectedRecordId] = useState(
    () => (loadRecords ? '' : initialRecords[0]?.id || ''),
  );
  const [selectedVersionId, setSelectedVersionId] = useState('');
  const [compareBaseId, setCompareBaseId] = useState('');
  const [compareTargetId, setCompareTargetId] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [statusMessage, setStatusMessage] = useState('');
  const [prepByRecord, setPrepByRecord] = useState({});
  const tabRefs = useRef([]);

  const fetchRecords = useCallback(async () => {
    if (!loadRecords) return;
    setRecordsState({ status: 'loading', records: [], errorMessage: '', strippedFields: [] });
    try {
      const loaded = await loadRecords();
      if (!Array.isArray(loaded)) {
        throw new Error('Source feed returned an invalid payload.');
      }
      const sanitized = sanitizeCatalogRecords(loaded);
      setRecordsState({
        status: 'ready',
        records: sanitized.records,
        errorMessage: '',
        strippedFields: sanitized.removedFields,
      });
      setSelectedRecordId((prev) =>
        prev && sanitized.records.some((r) => r.id === prev)
          ? prev
          : sanitized.records[0]?.id || '',
      );
      setStatusMessage('Wetland notification records loaded.');
    } catch (err) {
      setRecordsState({
        status: 'error',
        records: [],
        errorMessage:
          err instanceof Error && err.message
            ? err.message
            : 'Unable to reach the wetland notification catalog source.',
        strippedFields: [],
      });
      setStatusMessage('Failed to load wetland notification records.');
    }
  }, [loadRecords]);

  useEffect(() => {
    if (loadRecords) {
      fetchRecords();
    }
  }, [fetchRecords, loadRecords]);

  const copy = getHubCopy(language);
  const translationMeta = getTranslationMeta(language);

  const overlappingNames = useMemo(
    () => detectOverlappingWetlandNames(recordsState.records),
    [recordsState.records],
  );

  const filterOptions = useMemo(
    () => getFilterOptions(recordsState.records, filters.state),
    [recordsState.records, filters.state],
  );

  const filteredRecords = useMemo(
    () => filterWetlandRecords(recordsState.records, filters),
    [recordsState.records, filters],
  );

  const selectedRecord = useMemo(() => {
    if (!filteredRecords.length) return null;
    return (
      filteredRecords.find((record) => record.id === selectedRecordId) ||
      filteredRecords[0]
    );
  }, [filteredRecords, selectedRecordId]);

  const selectedVersion = useMemo(() => {
    if (!selectedRecord) return null;
    return (
      selectedRecord.versions.find((v) => v.versionId === selectedVersionId) ||
      selectedRecord.versions.find((v) => v.versionId === selectedRecord.activeVersionId) ||
      selectedRecord.versions[selectedRecord.versions.length - 1]
    );
  }, [selectedRecord, selectedVersionId]);

  const defaultPair = useMemo(
    () => (selectedRecord ? getDefaultComparisonPair(selectedRecord) : null),
    [selectedRecord],
  );

  const resolvedBaseVersion = useMemo(() => {
    if (!selectedRecord || !defaultPair) return null;
    return (
      selectedRecord.versions.find((v) => v.versionId === compareBaseId) ||
      selectedRecord.versions.find((v) => v.versionId === defaultPair.baseVersionId)
    );
  }, [selectedRecord, defaultPair, compareBaseId]);

  const resolvedTargetVersion = useMemo(() => {
    if (!selectedRecord || !defaultPair) return null;
    return (
      selectedRecord.versions.find((v) => v.versionId === compareTargetId) ||
      selectedRecord.versions.find((v) => v.versionId === defaultPair.compareVersionId)
    );
  }, [selectedRecord, defaultPair, compareTargetId]);

  const versionComparison = useMemo(
    () => compareNotificationVersions(resolvedBaseVersion, resolvedTargetVersion),
    [resolvedBaseVersion, resolvedTargetVersion],
  );

  const currentPrep = useMemo(() => {
    if (!selectedRecord) return createEmptyPreparationState();
    return prepByRecord[selectedRecord.id] || loadPreparationState(selectedRecord.id).state;
  }, [prepByRecord, selectedRecord]);

  const noteScan = useMemo(
    () => scanRepresentationNotes(currentPrep.privateNotes),
    [currentPrep.privateNotes],
  );

  const freshness = selectedVersion
    ? assessVerificationFreshness(selectedVersion.lastVerifiedDate, referenceDate)
    : null;
  const mapStatus = selectedVersion ? assessMapStatus(selectedVersion) : null;
  const deadlineInfo = selectedVersion
    ? evaluateSubmissionDeadline(selectedVersion, referenceDate)
    : null;
  const consultations = useMemo(
    () => (selectedRecord ? buildConsultationTimeline(selectedRecord) : []),
    [selectedRecord],
  );
  const revisionHistory = useMemo(
    () => (selectedRecord ? buildRevisionHistory(selectedRecord) : []),
    [selectedRecord],
  );

  const overlapPeers = selectedRecord ? overlappingNames.get(selectedRecord.id) || [] : [];

  const updatePrep = (updater) => {
    if (!selectedRecord) return;
    const prev =
      prepByRecord[selectedRecord.id] || loadPreparationState(selectedRecord.id).state;
    const next = {
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    };
    setPrepByRecord((old) => ({ ...old, [selectedRecord.id]: next }));
    savePreparationState(selectedRecord.id, next);
  };

  const handleSelectRecord = (recordId) => {
    setSelectedRecordId(recordId);
    setSelectedVersionId('');
    setCompareBaseId('');
    setCompareTargetId('');
    setStatusMessage('Updated selected wetland record.');
  };

  const handleResetFilters = () => {
    setFilters({ state: 'all', district: 'all', authority: 'all', stage: 'all', query: '' });
    setStatusMessage('All filters reset.');
  };

  const handleTabKeyDown = (event, index) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    setActiveTab(TAB_IDS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  };

  const printableSummaryText = useMemo(
    () =>
      buildPrintableSummaryText({
        record: selectedRecord,
        version: selectedVersion,
        checkedCount: currentPrep.checkedIds.length,
        totalChecklist: OBJECTION_CHECKLIST_TEMPLATE.length,
        referenceDate,
        languageMeta: translationMeta,
      }),
    [selectedRecord, selectedVersion, currentPrep.checkedIds.length, referenceDate, translationMeta],
  );

  const tabLabels = {
    overview: copy.tabOverview,
    compare: copy.tabCompare,
    history: copy.tabHistory,
    checklist: copy.tabChecklist,
    guide: copy.tabGuide,
    print: copy.tabPrint,
  };

  return (
    <main className="section wetland-hub" lang={language}>
      <div className="container">
        <Link className="wetland-hub__back" to="/learn">
          ← {copy.backToLearn}
        </Link>

        <header className="wetland-hub__header">
          <div className="wetland-hub__header-top">
            <div>
              <p className="wetland-hub__kicker">{copy.kicker}</p>
              <h1>{copy.title}</h1>
              <p className="wetland-hub__lead">{copy.lead}</p>
            </div>

            <div className="wetland-hub__lang-box">
              <label className="wetland-hub__field">
                <span>{copy.languageLabel}</span>
                <select
                  aria-label={copy.languageLabel}
                  value={language}
                  onChange={(e) => {
                    setLanguage(e.target.value);
                    setStatusMessage(`Interface language changed to ${e.target.value}.`);
                  }}
                >
                  {TRANSLATION_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="wetland-hub__badges">
                <span
                  className={
                    translationMeta.reviewStatus === 'expert-reviewed'
                      ? 'wetland-hub__badge wetland-hub__badge--ok'
                      : 'wetland-hub__badge wetland-hub__badge--warn'
                  }
                >
                  {translationMeta.reviewStatusLabel}
                </span>
              </div>
              <small>
                {translationMeta.lastReviewedDate
                  ? `Reviewed: ${translationMeta.lastReviewedDate}`
                  : translationMeta.reviewerRole}
              </small>
            </div>
          </div>

          {translationMeta.reviewStatus !== 'expert-reviewed' && (
            <div className="wetland-hub__callout wetland-hub__callout--warning" role="alert">
              <h2>Translation review warning</h2>
              <p>
                {translationMeta.coverageNote} Status: <strong>{translationMeta.reviewStatusLabel}</strong>.
                Always cross-check dates, deadlines, and survey references against the authoritative gazette document.
              </p>
            </div>
          )}

          <div className="wetland-hub__callout wetland-hub__callout--info">
            <h2>{copy.nonOfficialNoticeTitle}</h2>
            <p>{copy.nonOfficialNoticeBody}</p>
          </div>
        </header>

        <p className="wetland-hub__sr-only" aria-live="polite">
          {statusMessage}
        </p>

        {recordsState.status === 'loading' && (
          <section className="wetland-hub__card" role="status" aria-busy="true">
            <h2>{copy.loadingText}</h2>
            <p>Fetching wetland notification metadata and provenance records.</p>
          </section>
        )}

        {recordsState.status === 'error' && (
          <section className="wetland-hub__callout wetland-hub__callout--danger" role="alert">
            <h2>{copy.errorTitle}</h2>
            <p>{copy.errorBody}</p>
            <p>
              <strong>Details:</strong> {recordsState.errorMessage}
            </p>
            <button
              type="button"
              className="wetland-hub__btn wetland-hub__btn--primary"
              onClick={fetchRecords}
            >
              {copy.retryButton}
            </button>
          </section>
        )}

        {recordsState.status === 'ready' && (
          <>
            <section
              className="wetland-hub__card wetland-hub__filters-card"
              aria-labelledby="wetland-filter-heading"
            >
              <h2 id="wetland-filter-heading">{copy.filterHeading}</h2>
              <div className="wetland-hub__filters">
                <label className="wetland-hub__field">
                  <span>{copy.searchLabel}</span>
                  <input
                    type="search"
                    placeholder={copy.searchPlaceholder}
                    value={filters.query}
                    onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
                  />
                </label>

                <label className="wetland-hub__field">
                  <span>{copy.stateLabel}</span>
                  <select
                    value={filters.state}
                    onChange={(e) =>
                      setFilters((prev) => ({
                        ...prev,
                        state: e.target.value,
                        district: 'all',
                      }))
                    }
                  >
                    <option value="all">{copy.allOption}</option>
                    {filterOptions.states.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="wetland-hub__field">
                  <span>{copy.districtLabel}</span>
                  <select
                    value={filters.district}
                    onChange={(e) => setFilters((prev) => ({ ...prev, district: e.target.value }))}
                  >
                    <option value="all">{copy.allOption}</option>
                    {filterOptions.districts.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="wetland-hub__field">
                  <span>{copy.authorityLabel}</span>
                  <select
                    value={filters.authority}
                    onChange={(e) => setFilters((prev) => ({ ...prev, authority: e.target.value }))}
                  >
                    <option value="all">{copy.allOption}</option>
                    {filterOptions.authorities.map((auth) => (
                      <option key={auth} value={auth}>
                        {auth}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="wetland-hub__field">
                  <span>{copy.stageLabel}</span>
                  <select
                    value={filters.stage}
                    onChange={(e) => setFilters((prev) => ({ ...prev, stage: e.target.value }))}
                  >
                    <option value="all">{copy.allOption}</option>
                    {filterOptions.stages.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="wetland-hub__filter-footer">
                <p role="status">
                  {copy.resultsCount} <strong>{filteredRecords.length}</strong> {copy.ofTotal}{' '}
                  <strong>{recordsState.records.length}</strong> {copy.wetlandRecords}
                </p>
                <button type="button" className="wetland-hub__btn" onClick={handleResetFilters}>
                  {copy.resetFilters}
                </button>
              </div>
            </section>

            {filteredRecords.length === 0 ? (
              <section className="wetland-hub__card" role="status">
                <h2>{copy.emptyTitle}</h2>
                <p>{copy.emptyBody}</p>
                <button
                  type="button"
                  className="wetland-hub__btn wetland-hub__btn--primary"
                  onClick={handleResetFilters}
                >
                  {copy.resetFilters}
                </button>
              </section>
            ) : (
              <div className="wetland-hub__layout">
                <aside className="wetland-hub__sidebar" aria-label="Wetland notification index">
                  <h2>Wetland Index</h2>
                  <ul className="wetland-hub__record-list">
                    {filteredRecords.map((record) => {
                      const activeVer =
                        record.versions.find((v) => v.versionId === record.activeVersionId) ||
                        record.versions[record.versions.length - 1];
                      const hasOverlap = overlappingNames.has(record.id);
                      const mapCheck = assessMapStatus(activeVer);
                      const isSelected = selectedRecord?.id === record.id;

                      return (
                        <li key={record.id}>
                          <button
                            type="button"
                            className="wetland-hub__record-btn"
                            aria-pressed={isSelected}
                            onClick={() => handleSelectRecord(record.id)}
                          >
                            <span className="wetland-hub__record-title">{record.name}</span>
                            <span className="wetland-hub__record-meta">
                              {record.jurisdiction.district}, {record.jurisdiction.state} ·{' '}
                              {record.officialCode}
                            </span>
                            <span className="wetland-hub__badges">
                              <span className={stageBadgeClass(activeVer.stage)}>
                                {activeVer.stage}
                              </span>
                              {record.isIllustrativeDemo && (
                                <span className="wetland-hub__badge wetland-hub__badge--demo">
                                  Illustrative demo
                                </span>
                              )}
                              {hasOverlap && (
                                <span className="wetland-hub__badge wetland-hub__badge--warn">
                                  Overlapping name
                                </span>
                              )}
                              {record.sourceAvailability === 'unavailable' && (
                                <span className="wetland-hub__badge wetland-hub__badge--danger">
                                  Source unavailable
                                </span>
                              )}
                              {mapCheck.hasIssue && (
                                <span className="wetland-hub__badge wetland-hub__badge--warn">
                                  Map: {mapCheck.status}
                                </span>
                              )}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </aside>

                {selectedRecord && selectedVersion && (
                  <article aria-labelledby="selected-wetland-heading">
                    <div className="wetland-hub__card">
                      <h2 id="selected-wetland-heading">
                        {selectedRecord.name}{' '}
                        <span className="wetland-hub__record-meta">
                          ({selectedRecord.officialCode})
                        </span>
                      </h2>
                      <p>
                        <strong>Jurisdiction:</strong> {selectedRecord.jurisdiction.district},{' '}
                        {selectedRecord.jurisdiction.state} ·{' '}
                        <strong>Authority:</strong> {selectedRecord.jurisdiction.authority}
                      </p>

                      <div className="wetland-hub__badges">
                        <span className={stageBadgeClass(selectedVersion.stage)}>
                          Stage: {selectedVersion.stage}
                        </span>
                        <span
                          className={
                            selectedRecord.isIllustrativeDemo
                              ? 'wetland-hub__badge wetland-hub__badge--demo'
                              : 'wetland-hub__badge wetland-hub__badge--ok'
                          }
                        >
                          {selectedRecord.isIllustrativeDemo
                            ? 'Illustrative demo record (not official notice)'
                            : 'Verified public authority profile'}
                        </span>
                        <span
                          className={
                            freshness.status === 'fresh'
                              ? 'wetland-hub__badge wetland-hub__badge--ok'
                              : 'wetland-hub__badge wetland-hub__badge--warn'
                          }
                        >
                          Verification: {freshness.status}
                        </span>
                      </div>

                      {selectedRecord.versions.length > 1 && (
                        <div className="wetland-hub__no-print" style={{ marginTop: '0.85rem' }}>
                          <label className="wetland-hub__field">
                            <span>Notification version (draft, final, amended, withdrawn kept separate)</span>
                            <select
                              aria-label="Notification version"
                              value={selectedVersion.versionId}
                              onChange={(e) => setSelectedVersionId(e.target.value)}
                            >
                              {selectedRecord.versions.map((ver) => (
                                <option key={ver.versionId} value={ver.versionId}>
                                  [{ver.stage.toUpperCase()}] {ver.label}
                                  {ver.versionId === selectedRecord.activeVersionId
                                    ? ' (current)'
                                    : ' (historical)'}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      )}
                    </div>

                    {overlapPeers.length > 0 && (
                      <div
                        className="wetland-hub__callout wetland-hub__callout--warning"
                        role="alert"
                      >
                        <h3>Overlapping wetland name detected</h3>
                        <p>
                          Another distinct record shares the name{' '}
                          <strong>{selectedRecord.name}</strong>:{' '}
                          {overlapPeers
                            .map((p) => `${p.district}, ${p.state} (${p.officialCode})`)
                            .join('; ')}
                          . Confirm the district and official code before commenting.
                        </p>
                      </div>
                    )}

                    {selectedRecord.sourceAvailability === 'unavailable' && (
                      <div
                        className="wetland-hub__callout wetland-hub__callout--danger"
                        role="alert"
                      >
                        <h3>Source currently unavailable</h3>
                        <p>
                          The primary attachment for this record could not be retrieved from the
                          public source. Verify directly on the{' '}
                          <SafeExternalLink href={selectedRecord.jurisdiction.authorityPortalUrl}>
                            authority portal
                          </SafeExternalLink>{' '}
                          — unavailable data does not remove legal wetland protection.
                        </p>
                      </div>
                    )}

                    {freshness.status !== 'fresh' && (
                      <div
                        className="wetland-hub__callout wetland-hub__callout--warning"
                        role="alert"
                      >
                        <h3>Stale or unconfirmed verification ({freshness.status})</h3>
                        <p>{freshness.guidance}</p>
                      </div>
                    )}

                    {selectedVersion.versionId !== selectedRecord.activeVersionId && (
                      <div
                        className="wetland-hub__callout wetland-hub__callout--warning"
                        role="status"
                      >
                        <h3>Viewing historical / superseded version</h3>
                        <p>
                          You are viewing <strong>{selectedVersion.label}</strong>. A newer version
                          is recorded for this wetland.
                        </p>
                        <button
                          type="button"
                          className="wetland-hub__btn"
                          onClick={() => setSelectedVersionId(selectedRecord.activeVersionId)}
                        >
                          Jump to current version
                        </button>
                      </div>
                    )}

                    {selectedVersion.isWithdrawn && (
                      <div
                        className="wetland-hub__callout wetland-hub__callout--danger"
                        role="alert"
                      >
                        <h3>Notice withdrawn</h3>
                        <p>
                          {selectedVersion.withdrawalReason ||
                            'This notification has been withdrawn. Prior versions remain visible in the revision history.'}
                        </p>
                      </div>
                    )}

                    <div
                      className="wetland-hub__tablist"
                      role="tablist"
                      aria-label={copy.tabsLabel}
                    >
                      {TAB_IDS.map((tabId, index) => (
                        <button
                          key={tabId}
                          id={`tab-${tabId}`}
                          ref={(el) => {
                            tabRefs.current[index] = el;
                          }}
                          type="button"
                          role="tab"
                          aria-selected={activeTab === tabId}
                          aria-controls={`panel-${tabId}`}
                          tabIndex={activeTab === tabId ? 0 : -1}
                          className="wetland-hub__tab"
                          onClick={() => setActiveTab(tabId)}
                          onKeyDown={(e) => handleTabKeyDown(e, index)}
                        >
                          {tabLabels[tabId]}
                        </button>
                      ))}
                    </div>

                    {/* ---------------- TAB: OVERVIEW & SOURCES ---------------- */}
                    {activeTab === 'overview' && (
                      <section
                        id="panel-overview"
                        role="tabpanel"
                        aria-labelledby="tab-overview"
                      >
                        <div className="wetland-hub__card">
                          <h3>Notification Metadata & Source Provenance</h3>
                          <dl className="wetland-hub__dl">
                            <dt>Notice number</dt>
                            <dd>{selectedVersion.noticeNumber || 'Not recorded'}</dd>
                            <dt>Gazette reference</dt>
                            <dd>{selectedVersion.gazetteReference || 'Not recorded'}</dd>
                            <dt>Publication date</dt>
                            <dd>{selectedVersion.publicationDate || 'Not recorded'}</dd>
                            <dt>Effective date</dt>
                            <dd>{selectedVersion.effectiveDate || 'Not recorded'}</dd>
                            <dt>Last verified date</dt>
                            <dd>
                              {selectedVersion.lastVerifiedDate || 'Not recorded'} (
                              {freshness.status})
                            </dd>
                            <dt>Official source document</dt>
                            <dd>
                              <SafeExternalLink href={selectedVersion.sourceUrl}>
                                Open official source link
                              </SafeExternalLink>
                            </dd>
                            <dt>Authority portal</dt>
                            <dd>
                              <SafeExternalLink href={selectedRecord.jurisdiction.authorityPortalUrl}>
                                {selectedRecord.jurisdiction.authority}
                              </SafeExternalLink>
                            </dd>
                            <dt>National inventory</dt>
                            <dd>
                              <SafeExternalLink href={selectedVersion.inventoryUrl}>
                                Wetlands of India inventory entry
                              </SafeExternalLink>
                            </dd>
                          </dl>
                        </div>

                        <div className="wetland-hub__card">
                          <h3>Official Submission Channel & Deadline (As Published)</h3>
                          <p>
                            <strong>Status:</strong>{' '}
                            <span
                              className={
                                ['open', 'closing-soon', 'closing-today'].includes(
                                  deadlineInfo.status,
                                )
                                  ? 'wetland-hub__badge wetland-hub__badge--ok'
                                  : 'wetland-hub__badge wetland-hub__badge--warn'
                              }
                            >
                              {formatDeadlineLabel(deadlineInfo.status)}
                              {deadlineInfo.daysRemaining !== null &&
                                deadlineInfo.daysRemaining >= 0 &&
                                ` (${deadlineInfo.daysRemaining} day(s) left as of ${referenceDate})`}
                            </span>
                          </p>
                          <p className="wetland-hub__raw-quote">
                            <strong>Channel:</strong> {selectedVersion.submissionChannel?.rawText}
                          </p>
                          <p className="wetland-hub__raw-quote">
                            <strong>Deadline:</strong> {deadlineInfo.rawText}
                          </p>
                          {deadlineInfo.isExtended && deadlineInfo.previousDeadlineDate && (
                            <p>
                              <strong>Changed deadline:</strong> Extended from{' '}
                              <code>{deadlineInfo.previousDeadlineDate}</code> to{' '}
                              <code>{selectedVersion.submissionDeadline.deadlineDate}</code>.
                            </p>
                          )}
                        </div>

                        <div className="wetland-hub__card">
                          <h3>Map Metadata & Quality Check</h3>
                          {mapStatus.hasIssue && (
                            <div
                              className="wetland-hub__callout wetland-hub__callout--danger"
                              role="alert"
                            >
                              <h4>Map issue flagged: {mapStatus.status.toUpperCase()}</h4>
                              <ul>
                                {mapStatus.reasons.map((reason, idx) => (
                                  <li key={idx}>{reason}</li>
                                ))}
                              </ul>
                              <p>
                                <strong>Recovery guidance:</strong> {mapStatus.recoveryGuidance}
                              </p>
                            </div>
                          )}
                          <dl className="wetland-hub__dl">
                            <dt>Map title</dt>
                            <dd>{selectedVersion.mapMetadata?.title || 'Not recorded'}</dd>
                            <dt>Sheet ID</dt>
                            <dd>{selectedVersion.mapMetadata?.sheetId || 'Not recorded'}</dd>
                            <dt>Scale</dt>
                            <dd>{selectedVersion.mapMetadata?.scale || 'Not recorded'}</dd>
                            <dt>Projection / datum</dt>
                            <dd>{selectedVersion.mapMetadata?.projection || 'Not recorded'}</dd>
                            <dt>Format</dt>
                            <dd>{selectedVersion.mapMetadata?.format || 'Not recorded'}</dd>
                            <dt>Map publication date</dt>
                            <dd>{selectedVersion.mapMetadata?.publicationDate || 'Not recorded'}</dd>
                            <dt>Area (hectares)</dt>
                            <dd>
                              {typeof selectedVersion.mapMetadata?.areaHectares === 'number'
                                ? `${selectedVersion.mapMetadata.areaHectares} ha`
                                : 'Not recorded'}
                            </dd>
                            <dt>Zone of influence</dt>
                            <dd>
                              {selectedVersion.mapMetadata?.zoneOfInfluence || 'Not recorded'}
                            </dd>
                            <dt>File quality status</dt>
                            <dd>{mapStatus.status}</dd>
                          </dl>
                        </div>

                        <div className="wetland-hub__card">
                          <h3>Boundary Schedule Summary</h3>
                          <p>{selectedVersion.boundarySchedule?.summary}</p>
                          <p>
                            <strong>Survey references:</strong>{' '}
                            {selectedVersion.boundarySchedule?.surveyReferencesRaw}
                          </p>
                          <dl className="wetland-hub__dl">
                            <dt>North</dt>
                            <dd>{selectedVersion.boundarySchedule?.cardinalBoundaries?.north}</dd>
                            <dt>South</dt>
                            <dd>{selectedVersion.boundarySchedule?.cardinalBoundaries?.south}</dd>
                            <dt>East</dt>
                            <dd>{selectedVersion.boundarySchedule?.cardinalBoundaries?.east}</dd>
                            <dt>West</dt>
                            <dd>{selectedVersion.boundarySchedule?.cardinalBoundaries?.west}</dd>
                          </dl>
                        </div>

                        <div className="wetland-hub__callout wetland-hub__callout--privacy">
                          <h3>Sensitive ecological coordinate safeguard</h3>
                          <p>
                            {selectedRecord.disclosureNote} Restricted nest, roost, breeding, or
                            private GPS coordinates are excluded from this hub and stripped from
                            exports.
                            {recordsState.strippedFields.length > 0 &&
                              ` (${recordsState.strippedFields.length} restricted field type(s) stripped on load.)`}
                          </p>
                        </div>
                      </section>
                    )}

                    {/* ---------------- TAB: COMPARE VERSIONS ---------------- */}
                    {activeTab === 'compare' && (
                      <section id="panel-compare" role="tabpanel" aria-labelledby="tab-compare">
                        <div className="wetland-hub__card">
                          <h3>Draft vs. Final / Amended Boundary Comparison</h3>
                          {selectedRecord.versions.length < 2 ? (
                            <p>
                              Only one notification version is currently recorded for{' '}
                              <strong>{selectedRecord.name}</strong>. When a draft, final, amended,
                              or withdrawn notice is added, side-by-side boundary comparisons will
                              appear here automatically.
                            </p>
                          ) : (
                            <>
                              <div className="wetland-hub__grid-2">
                                <label className="wetland-hub__field">
                                  <span>Base version</span>
                                  <select
                                    aria-label="Base version"
                                    value={resolvedBaseVersion?.versionId || ''}
                                    onChange={(e) => setCompareBaseId(e.target.value)}
                                  >
                                    {selectedRecord.versions.map((ver) => (
                                      <option key={ver.versionId} value={ver.versionId}>
                                        [{ver.stage.toUpperCase()}] {ver.label}
                                      </option>
                                    ))}
                                  </select>
                                </label>

                                <label className="wetland-hub__field">
                                  <span>Compare against</span>
                                  <select
                                    aria-label="Compare against version"
                                    value={resolvedTargetVersion?.versionId || ''}
                                    onChange={(e) => setCompareTargetId(e.target.value)}
                                  >
                                    {selectedRecord.versions.map((ver) => (
                                      <option key={ver.versionId} value={ver.versionId}>
                                        [{ver.stage.toUpperCase()}] {ver.label}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              </div>

                              {versionComparison && (
                                <>
                                  {versionComparison.warnings.map((warning, idx) => (
                                    <div
                                      key={idx}
                                      className="wetland-hub__callout wetland-hub__callout--warning"
                                      role="alert"
                                    >
                                      <p>{warning}</p>
                                    </div>
                                  ))}

                                  <div className="wetland-hub__table-wrap">
                                    <table className="wetland-hub__table">
                                      <thead>
                                        <tr>
                                          <th>Field</th>
                                          <th>{versionComparison.baseVersion.label}</th>
                                          <th>{versionComparison.compareVersion.label}</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        <tr>
                                          <th>Stage</th>
                                          <td>{versionComparison.baseVersion.stage}</td>
                                          <td>{versionComparison.compareVersion.stage}</td>
                                        </tr>
                                        <tr>
                                          <th>Area (hectares)</th>
                                          <td>
                                            {versionComparison.area.before !== null
                                              ? `${versionComparison.area.before} ha`
                                              : 'Not recorded'}
                                          </td>
                                          <td>
                                            {versionComparison.area.after !== null
                                              ? `${versionComparison.area.after} ha`
                                              : 'Not recorded'}
                                            {versionComparison.area.deltaHectares !== null && (
                                              <>
                                                {' '}
                                                (
                                                {versionComparison.area.deltaHectares >= 0 ? '+' : ''}
                                                {versionComparison.area.deltaHectares} ha)
                                              </>
                                            )}
                                          </td>
                                        </tr>
                                        <tr>
                                          <th>Map scale</th>
                                          <td>{versionComparison.scale.before}</td>
                                          <td>{versionComparison.scale.after}</td>
                                        </tr>
                                        <tr>
                                          <th>Zone of influence</th>
                                          <td>{versionComparison.zoneOfInfluence.before}</td>
                                          <td>{versionComparison.zoneOfInfluence.after}</td>
                                        </tr>
                                        <tr>
                                          <th>Submission deadline</th>
                                          <td>{versionComparison.deadline.before}</td>
                                          <td>{versionComparison.deadline.after}</td>
                                        </tr>
                                        {versionComparison.cardinalChanges.map((item) => (
                                          <tr
                                            key={item.direction}
                                            className={
                                              item.changed ? 'wetland-hub__diff-added' : undefined
                                            }
                                          >
                                            <th>Boundary: {item.direction}</th>
                                            <td>{item.before}</td>
                                            <td>
                                              {item.after} {item.changed ? '(changed)' : ''}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>

                                  <div className="wetland-hub__grid-2" style={{ marginTop: '1rem' }}>
                                    <div className="wetland-hub__card wetland-hub__diff-added">
                                      <h4>Added survey references</h4>
                                      {versionComparison.surveys.added.length === 0 ? (
                                        <p>None detected.</p>
                                      ) : (
                                        <ul>
                                          {versionComparison.surveys.added.map((s) => (
                                            <li key={s}>{s}</li>
                                          ))}
                                        </ul>
                                      )}
                                    </div>
                                    <div className="wetland-hub__card wetland-hub__diff-removed">
                                      <h4>Removed survey references</h4>
                                      {versionComparison.surveys.removed.length === 0 ? (
                                        <p>None detected.</p>
                                      ) : (
                                        <ul>
                                          {versionComparison.surveys.removed.map((s) => (
                                            <li key={s}>{s}</li>
                                          ))}
                                        </ul>
                                      )}
                                    </div>
                                  </div>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </section>
                    )}

                    {/* ---------------- TAB: CONSULTATIONS & HISTORY ---------------- */}
                    {activeTab === 'history' && (
                      <section id="panel-history" role="tabpanel" aria-labelledby="tab-history">
                        <div className="wetland-hub__card">
                          <h3>Public Hearing & Consultation Updates</h3>
                          {consultations.length === 0 ? (
                            <p>
                              No consultation or public hearing updates are recorded in this hub
                              yet. Check the official authority portal directly for notices.
                            </p>
                          ) : (
                            <ul className="wetland-hub__timeline">
                              {consultations.map((event) => (
                                <li
                                  key={event.id}
                                  className={`wetland-hub__timeline-item ${
                                    event.eventType === 'notice-withdrawn'
                                      ? 'wetland-hub__timeline-item--withdrawn'
                                      : event.hasDateChange
                                        ? 'wetland-hub__timeline-item--changed'
                                        : ''
                                  }`}
                                >
                                  <div className="wetland-hub__badges">
                                    <span className="wetland-hub__badge wetland-hub__badge--demo">
                                      {formatEventType(event.eventType)}
                                    </span>
                                    {event.hasDateChange && (
                                      <span className="wetland-hub__badge wetland-hub__badge--warn">
                                        Date changed
                                      </span>
                                    )}
                                  </div>
                                  <h4>{event.title}</h4>
                                  <p>
                                    {event.hasDateChange ? (
                                      <>
                                        <strong>Date change:</strong>{' '}
                                        <code>{event.originalDate}</code> →{' '}
                                        <code>{event.revisedDate}</code>
                                      </>
                                    ) : (
                                      <>
                                        <strong>Date:</strong>{' '}
                                        {event.revisedDate || event.originalDate || 'Not recorded'}
                                      </>
                                    )}
                                  </p>
                                  <p>
                                    <strong>Venue / mode:</strong> {event.venueRaw}
                                  </p>
                                  <p>{event.note}</p>
                                  <p className="wetland-hub__record-meta">
                                    Published: {event.publicationDate || 'Not recorded'} · Verified:{' '}
                                    {event.lastVerifiedDate || 'Not recorded'} ·{' '}
                                    <SafeExternalLink href={event.sourceUrl}>
                                      Source link
                                    </SafeExternalLink>
                                  </p>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <div className="wetland-hub__card">
                          <h3>Corrections, Amendments & Withdrawn Notice History</h3>
                          <ul className="wetland-hub__timeline">
                            {revisionHistory.map((item) => (
                              <li
                                key={item.versionId}
                                className={`wetland-hub__timeline-item ${
                                  item.isWithdrawn ? 'wetland-hub__timeline-item--withdrawn' : ''
                                }`}
                              >
                                <div className="wetland-hub__badges">
                                  <span className={stageBadgeClass(item.stage)}>{item.stage}</span>
                                  {item.isCurrentActive && (
                                    <span className="wetland-hub__badge wetland-hub__badge--ok">
                                      Current record
                                    </span>
                                  )}
                                  {item.supersededByVersionId && (
                                    <span className="wetland-hub__badge wetland-hub__badge--warn">
                                      Superseded
                                    </span>
                                  )}
                                </div>
                                <h4>{item.label}</h4>
                                <p>
                                  Notice: <code>{item.noticeNumber || 'Not recorded'}</code> ·
                                  Published: {item.publicationDate || 'Not recorded'} · Effective:{' '}
                                  {item.effectiveDate || 'Not recorded'} · Map: {item.mapFileStatus}
                                </p>
                                {item.correctionNote && (
                                  <p>
                                    <strong>Correction note:</strong> {item.correctionNote}
                                  </p>
                                )}
                                {item.withdrawalReason && (
                                  <p>
                                    <strong>Withdrawal reason:</strong> {item.withdrawalReason}
                                  </p>
                                )}
                                <button
                                  type="button"
                                  className="wetland-hub__btn"
                                  onClick={() => {
                                    setSelectedVersionId(item.versionId);
                                    setActiveTab('overview');
                                  }}
                                >
                                  Inspect this version
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </section>
                    )}

                    {/* ---------------- TAB: PREPARE OBJECTION ---------------- */}
                    {activeTab === 'checklist' && (
                      <section id="panel-checklist" role="tabpanel" aria-labelledby="tab-checklist">
                        <div className="wetland-hub__card">
                          <h3>Factual Representation / Objection Checklist</h3>
                          <p>
                            Completed{' '}
                            <strong>
                              {currentPrep.checkedIds.length} of{' '}
                              {OBJECTION_CHECKLIST_TEMPLATE.length}
                            </strong>{' '}
                            items locally. Progress is saved in this browser only and is never sent
                            to any server.
                          </p>
                          <ul className="wetland-hub__checklist">
                            {OBJECTION_CHECKLIST_TEMPLATE.map((item) => {
                              const checked = currentPrep.checkedIds.includes(item.id);
                              return (
                                <li key={item.id} className="wetland-hub__checklist-item">
                                  <label>
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={(e) =>
                                        updatePrep((prev) => ({
                                          ...prev,
                                          checkedIds: e.target.checked
                                            ? [...new Set([...prev.checkedIds, item.id])]
                                            : prev.checkedIds.filter((id) => id !== item.id),
                                        }))
                                      }
                                    />
                                    <span>{item.label}</span>
                                  </label>
                                  <p className="wetland-hub__checklist-rationale">
                                    {item.rationale}
                                  </p>
                                </li>
                              );
                            })}
                          </ul>

                          <label className="wetland-hub__field">
                            <span>
                              Private local notes (excluded from print summary & downloaded text)
                            </span>
                            <textarea
                              rows={4}
                              maxLength={1200}
                              value={currentPrep.privateNotes}
                              placeholder="Record factual observations, sheet numbers, or questions for the meeting. Avoid personal IDs or exact sensitive nesting coordinates."
                              onChange={(e) =>
                                updatePrep((prev) => ({
                                  ...prev,
                                  privateNotes: e.target.value,
                                }))
                              }
                            />
                          </label>

                          {noteScan.hasWarnings && (
                            <div
                              className="wetland-hub__callout wetland-hub__callout--warning"
                              role="alert"
                            >
                              <h4>Privacy & sensitive coordinate check</h4>
                              <ul>
                                {noteScan.findings.map((finding) => (
                                  <li key={finding.code}>{finding.message}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          <div className="wetland-hub__actions">
                            <button
                              type="button"
                              className="wetland-hub__btn"
                              onClick={() => {
                                clearPreparationState(selectedRecord.id);
                                setPrepByRecord((old) => ({
                                  ...old,
                                  [selectedRecord.id]: createEmptyPreparationState(),
                                }));
                                setStatusMessage('Cleared local checklist and notes.');
                              }}
                            >
                              {copy.clearDraftButton}
                            </button>
                          </div>
                        </div>
                      </section>
                    )}

                    {/* ---------------- TAB: EDITORIAL GUIDE ---------------- */}
                    {activeTab === 'guide' && (
                      <section id="panel-guide" role="tabpanel" aria-labelledby="tab-guide">
                        <div className="wetland-hub__callout wetland-hub__callout--info">
                          <h3>Editorial explanation (not an official government record)</h3>
                          <p>{EDITORIAL_GUIDE.disclaimer}</p>
                        </div>
                        <div className="wetland-hub__card">
                          <h3>How to Read Boundary Schedules & Survey References</h3>
                          {EDITORIAL_GUIDE.sections.map((section) => (
                            <section key={section.id} style={{ marginBottom: '1rem' }}>
                              <h4>{section.title}</h4>
                              <p>{section.body}</p>
                            </section>
                          ))}
                        </div>
                        <div className="wetland-hub__card">
                          <h3>Plain-Language Glossary</h3>
                          <dl className="wetland-hub__dl">
                            {EDITORIAL_GUIDE.glossary.map((item) => (
                              <div key={item.term} style={{ display: 'contents' }}>
                                <dt>{item.term}</dt>
                                <dd>{item.definition}</dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                      </section>
                    )}

                    {/* ---------------- TAB: PRINT SUMMARY ---------------- */}
                    {activeTab === 'print' && (
                      <section id="panel-print" role="tabpanel" aria-labelledby="tab-print">
                        <div className="wetland-hub__actions wetland-hub__no-print">
                          <button
                            type="button"
                            className="wetland-hub__btn wetland-hub__btn--primary"
                            onClick={() => {
                              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                                window.print();
                              }
                            }}
                          >
                            {copy.printButton}
                          </button>
                          <button
                            type="button"
                            className="wetland-hub__btn"
                            onClick={() => {
                              safeDownloadText(
                                `${selectedRecord.id}-meeting-summary.txt`,
                                printableSummaryText,
                              );
                              setStatusMessage('Downloaded meeting summary text file.');
                            }}
                          >
                            {copy.downloadButton}
                          </button>
                        </div>

                        <div className="wetland-hub__print-sheet">
                          <h3>Community Meeting Summary — {selectedRecord.name}</h3>
                          <p>
                            <strong>Record classification:</strong>{' '}
                            {selectedRecord.isIllustrativeDemo
                              ? 'ILLUSTRATIVE DEMO (not an official government notice)'
                              : 'Verified public authority profile'}
                          </p>
                          <p>
                            <strong>Official Code:</strong> {selectedRecord.officialCode} |{' '}
                            <strong>Jurisdiction:</strong> {selectedRecord.jurisdiction.district},{' '}
                            {selectedRecord.jurisdiction.state} | <strong>Authority:</strong>{' '}
                            {selectedRecord.jurisdiction.authority}
                          </p>
                          <p>
                            <strong>Selected Version:</strong> [{selectedVersion.stage.toUpperCase()}]{' '}
                            {selectedVersion.label} | <strong>Notice No.:</strong>{' '}
                            {selectedVersion.noticeNumber || 'Not recorded'}
                          </p>
                          <p>
                            <strong>Published:</strong>{' '}
                            {selectedVersion.publicationDate || 'Not recorded'} |{' '}
                            <strong>Effective:</strong>{' '}
                            {selectedVersion.effectiveDate || 'Not recorded'} |{' '}
                            <strong>Last Verified:</strong>{' '}
                            {selectedVersion.lastVerifiedDate || 'Not recorded'} ({freshness.status})
                          </p>
                          <p>
                            <strong>Submission Channel (verbatim):</strong>{' '}
                            {selectedVersion.submissionChannel?.rawText}
                          </p>
                          <p>
                            <strong>Deadline (verbatim):</strong> {deadlineInfo.rawText}
                          </p>
                          <p>
                            <strong>Map:</strong> {selectedVersion.mapMetadata?.title} | Sheet:{' '}
                            {selectedVersion.mapMetadata?.sheetId || 'Not recorded'} | Scale:{' '}
                            {selectedVersion.mapMetadata?.scale || 'Not recorded'} | Quality:{' '}
                            {mapStatus.status.toUpperCase()}
                          </p>
                          <p>
                            <strong>Checklist progress:</strong> {currentPrep.checkedIds.length} of{' '}
                            {OBJECTION_CHECKLIST_TEMPLATE.length} completed locally. Private notes
                            and sensitive ecological coordinates are excluded from this handout.
                          </p>
                          <p>
                            <strong>Language view:</strong> {translationMeta.label} (
                            {translationMeta.reviewStatusLabel})
                          </p>
                          <p>
                            <strong>Source URL:</strong>{' '}
                            <SafeExternalLink href={selectedVersion.sourceUrl}>
                              {selectedVersion.sourceUrl}
                            </SafeExternalLink>
                          </p>
                        </div>
                      </section>
                    )}
                  </article>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
