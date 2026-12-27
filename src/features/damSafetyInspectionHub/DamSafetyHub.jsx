import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import SourceCard from '../../components/SourceCard.jsx';
import { safeHttpUrl, safeTelHref } from '../../utils/safeContent.js';
import {
  DAM_SAFETY_GLOSSARY,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_THRESHOLDS,
  NON_EMERGENCY_GRIEVANCE_CHANNELS,
  OFFICIAL_ALERT_PORTALS,
  PREPAREDNESS_GUIDANCE,
  SAMPLE_DAM_SAFETY_NOTICES,
} from './catalog.js';
import {
  buildFilterOptions,
  buildNoticeChain,
  buildPrintableEmergencyCard,
  computeSummaryMetrics,
  detectDuplicateDamNames,
  detectMultiStateBasins,
  detectNoticeConflicts,
  evaluateFreshness,
  fetchDamSafetyNotices,
  filterNotices,
  filterPubliclyApprovedNotices,
  getConflictForDamId,
  getLocalizedDamName,
  getVerifiedEmergencyContacts,
} from './damSafetyEngine.js';
import { createReviewFlag, loadReviewFlags, saveReviewFlags } from './storage.js';
import { SUPPORTED_LANGUAGES, getCopy } from './translations.js';
import './workspace.css';

const EMPTY_FILTERS = {
  query: '',
  authority: 'all',
  basin: 'all',
  state: 'all',
  district: 'all',
  category: 'all',
  status: 'all',
  staleOnly: false,
  includeHistory: true,
};

function interpolate(template, values) {
  return String(template || '').replace(/\{(\w+)\}/g, (_, key) =>
    values[key] !== undefined ? String(values[key]) : '',
  );
}

export default function DamSafetyHub({
  initialNotices = SAMPLE_DAM_SAFETY_NOTICES,
  initialReferenceDate = DEFAULT_REFERENCE_DATE,
  initialLanguage = 'en',
  initialLoading = false,
  initialError = null,
  staleThresholds = DEFAULT_STALE_THRESHOLDS,
  loadNoticesFn = fetchDamSafetyNotices,
  storage,
} = {}) {
  const [language, setLanguage] = useState(initialLanguage);
  const [referenceDate, setReferenceDate] = useState(initialReferenceDate);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [notices, setNotices] = useState(() =>
    filterPubliclyApprovedNotices(initialNotices),
  );
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [loadError, setLoadError] = useState(initialError);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [selectedId, setSelectedId] = useState(() => {
    const approved = filterPubliclyApprovedNotices(initialNotices);
    return approved[0]?.id || null;
  });
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');

  const [reviewFlags, setReviewFlags] = useState(() => loadReviewFlags(storage));
  const [flagReason, setFlagReason] = useState('stale_advisory');
  const [flagNote, setFlagNote] = useState('');
  const [flagStatusMsg, setFlagStatusMsg] = useState('');

  const copy = useMemo(() => getCopy(language), [language]);
  const emergencyContacts = useMemo(() => getVerifiedEmergencyContacts(), []);
  const conflicts = useMemo(() => detectNoticeConflicts(notices), [notices]);
  const duplicateNames = useMemo(() => detectDuplicateDamNames(notices), [notices]);
  const multiStateBasins = useMemo(() => detectMultiStateBasins(notices), [notices]);
  const filterOptions = useMemo(() => buildFilterOptions(notices), [notices]);

  const metrics = useMemo(
    () =>
      computeSummaryMetrics(notices, {
        referenceDate,
        thresholds: staleThresholds,
        conflicts,
        duplicateNames,
        multiStateBasins,
      }),
    [notices, referenceDate, staleThresholds, conflicts, duplicateNames, multiStateBasins],
  );

  const filteredNotices = useMemo(
    () =>
      filterNotices(notices, filters, {
        referenceDate,
        thresholds: staleThresholds,
      }),
    [notices, filters, referenceDate, staleThresholds],
  );

  const groupedNotices = useMemo(() => {
    const emergency = [];
    const routine = [];
    const historical = [];
    for (const notice of filteredNotices) {
      const { status, noticeCategory } = notice.sourceRecord;
      if (status === 'superseded' || status === 'withdrawn') {
        historical.push(notice);
      } else if (noticeCategory === 'emergency_warning') {
        emergency.push(notice);
      } else {
        routine.push(notice);
      }
    }
    return { emergency, routine, historical };
  }, [filteredNotices]);

  const activeNotice = useMemo(() => {
    if (filteredNotices.length === 0) return null;
    return filteredNotices.find((n) => n.id === selectedId) || filteredNotices[0];
  }, [filteredNotices, selectedId]);

  const activeFreshness = useMemo(
    () =>
      activeNotice
        ? evaluateFreshness(activeNotice, referenceDate, staleThresholds)
        : null,
    [activeNotice, referenceDate, staleThresholds],
  );

  const activeConflict = useMemo(
    () =>
      activeNotice
        ? getConflictForDamId(activeNotice.sourceRecord.damId, conflicts)
        : null,
    [activeNotice, conflicts],
  );

  const activeDuplicateInfo = useMemo(() => {
    if (!activeNotice) return null;
    const key = activeNotice.sourceRecord.damName.trim().toLowerCase();
    return duplicateNames.find((d) => d.normalizedName === key) || null;
  }, [activeNotice, duplicateNames]);

  const activeMultiStateBasin = useMemo(() => {
    if (!activeNotice) return null;
    return (
      multiStateBasins.find((b) => b.basin === activeNotice.sourceRecord.riverBasin) ||
      null
    );
  }, [activeNotice, multiStateBasins]);

  const activeChain = useMemo(
    () => (activeNotice ? buildNoticeChain(activeNotice, notices) : []),
    [activeNotice, notices],
  );

  const printableCardText = useMemo(
    () =>
      buildPrintableEmergencyCard(activeNotice, {
        referenceDate,
        thresholds: staleThresholds,
        isDuplicateName: Boolean(activeDuplicateInfo),
      }),
    [activeNotice, referenceDate, staleThresholds, activeDuplicateInfo],
  );

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return DAM_SAFETY_GLOSSARY;
    return DAM_SAFETY_GLOSSARY.filter((entry) => {
      const hay = [
        entry.term.en,
        entry.term.hi,
        entry.definition.en,
        entry.definition.hi,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [glossaryQuery]);

  useEffect(() => {
    saveReviewFlags(reviewFlags, storage);
  }, [reviewFlags, storage]);

  const reloadNotices = useCallback(
    async ({ simulateFailure = false } = {}) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const result = await loadNoticesFn({
          simulateFailure,
          dataset: initialNotices,
        });
        const approved = filterPubliclyApprovedNotices(result);
        setNotices(approved);
        setSelectedId((prev) =>
          approved.some((n) => n.id === prev) ? prev : approved[0]?.id || null,
        );
      } catch (err) {
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to retrieve dam safety notices.',
        );
      } finally {
        setIsLoading(false);
      }
    },
    [loadNoticesFn, initialNotices],
  );

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleCopyCard = async () => {
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function'
      ) {
        await navigator.clipboard.writeText(printableCardText);
        setCopyStatus(copy.copiedStatus);
        return;
      }
      setCopyStatus(copy.copyFailedStatus);
    } catch {
      setCopyStatus(copy.copyFailedStatus);
    }
  };

  const handleFlagSubmit = (e) => {
    e.preventDefault();
    if (!activeNotice) return;
    const { flag, piiRedacted, securityRedacted } = createReviewFlag({
      noticeId: activeNotice.id,
      damId: activeNotice.sourceRecord.damId,
      reason: flagReason,
      note: flagNote,
      referenceDate,
    });
    setReviewFlags((prev) => [flag, ...prev].slice(0, 50));
    setFlagNote('');
    setFlagStatusMsg(
      piiRedacted || securityRedacted ? copy.flagRedactedMsg : copy.flagSavedMsg,
    );
  };

  const renderNoticeButton = (notice) => {
    const src = notice.sourceRecord;
    const freshness = evaluateFreshness(notice, referenceDate, staleThresholds);
    const conflict = getConflictForDamId(src.damId, conflicts);
    const isSelected = activeNotice?.id === notice.id;
    const isDuplicate = duplicateNames.some(
      (d) => d.normalizedName === src.damName.trim().toLowerCase(),
    );

    return (
      <button
        key={notice.id}
        type="button"
        className={`dsh-notice-item dsh-notice-item--${src.noticeCategory} ${
          isSelected ? 'is-selected' : ''
        }`}
        aria-pressed={isSelected}
        onClick={() => setSelectedId(notice.id)}
      >
        <div className="dsh-notice-top">
          <span className="dsh-notice-id">{notice.id}</span>
          <span className="dsh-dam-id">{src.damId}</span>
        </div>
        <div className="dsh-notice-title">
          {getLocalizedDamName(notice, language)}
        </div>
        <div className="dsh-notice-meta">
          <span>
            {src.district}, {src.state}
          </span>
          <span>{src.riverBasin}</span>
        </div>
        <div className="dsh-badge-row">
          <span className={`dsh-badge dsh-badge--status-${src.status}`}>
            {copy.statusLabels[src.status] || src.status}
          </span>
          <span
            className={`dsh-badge ${
              freshness.isStale ? 'dsh-badge--warn' : 'dsh-badge--ok'
            }`}
          >
            {copy.freshnessLabels[freshness.state] || freshness.state}
          </span>
          {conflict && (
            <span className="dsh-badge dsh-badge--danger">Conflict</span>
          )}
          {isDuplicate && (
            <span className="dsh-badge dsh-badge--info">Duplicate name</span>
          )}
          {(src.sourceStatus === 'unavailable' ||
            src.officialBulletin?.status === 'unavailable') && (
            <span className="dsh-badge dsh-badge--muted">Source unavailable</span>
          )}
        </div>
      </button>
    );
  };

  return (
    <main
      className={`section dsh-workspace ${lowBandwidth ? 'dsh-low-bandwidth' : ''}`}
      lang={language}
    >
      <div className="container">
        <Link className="dsh-back-link no-print" to="/learn">
          &larr; {copy.backToLearn}
        </Link>

        <header className="dsh-header">
          <div className="dsh-header-text">
            <p className="dsh-kicker">{copy.kicker}</p>
            <h1>{copy.title}</h1>
            <p className="dsh-lead">{copy.lead}</p>
          </div>

          <div className="dsh-header-controls no-print">
            <div className="dsh-field">
              <label htmlFor="dsh-language-select">{copy.languageLabel}</label>
              <select
                id="dsh-language-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dsh-field">
              <label htmlFor="dsh-reference-date">
                {copy.referenceDateLabel}
              </label>
              <input
                id="dsh-reference-date"
                type="date"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value)}
              />
            </div>

            <button
              type="button"
              className="dsh-btn"
              aria-pressed={lowBandwidth}
              onClick={() => setLowBandwidth((prev) => !prev)}
            >
              {lowBandwidth ? copy.lowBandwidthOn : copy.lowBandwidthOff}
            </button>
          </div>
        </header>

        <section
          className="dsh-callout dsh-callout--sample"
          aria-labelledby="dsh-sample-banner-title"
        >
          <strong id="dsh-sample-banner-title">{copy.sampleBannerTitle}</strong>
          <p>{copy.sampleBannerBody}</p>
        </section>

        <section
          className="dsh-callout dsh-callout--safety"
          aria-labelledby="dsh-safety-banner-title"
        >
          <strong id="dsh-safety-banner-title">{copy.safetyBannerTitle}</strong>
          <p>{copy.safetyBannerBody}</p>
        </section>

        <section
          className="dsh-stats-grid no-print"
          aria-label="Directory summary metrics"
        >
          <div className="dsh-stat dsh-stat--danger">
            <span className="dsh-stat-value">{metrics.emergencyActive}</span>
            <span className="dsh-stat-label">{copy.statEmergency}</span>
          </div>
          <div className="dsh-stat">
            <span className="dsh-stat-value">{metrics.routineCurrent}</span>
            <span className="dsh-stat-label">{copy.statRoutine}</span>
          </div>
          <div className="dsh-stat dsh-stat--warn">
            <span className="dsh-stat-value">{metrics.staleCount}</span>
            <span className="dsh-stat-label">{copy.statStale}</span>
          </div>
          <div className="dsh-stat">
            <span className="dsh-stat-value">{metrics.withdrawnCount}</span>
            <span className="dsh-stat-label">{copy.statWithdrawn}</span>
          </div>
          <div className="dsh-stat dsh-stat--danger">
            <span className="dsh-stat-value">{metrics.conflictCount}</span>
            <span className="dsh-stat-label">{copy.statConflicts}</span>
          </div>
          <div className="dsh-stat">
            <span className="dsh-stat-value">
              {metrics.multiStateBasinCount}
            </span>
            <span className="dsh-stat-label">{copy.statMultiState}</span>
          </div>
          <div className="dsh-stat">
            <span className="dsh-stat-value">
              {metrics.duplicateDamNameCount}
            </span>
            <span className="dsh-stat-label">{copy.statDuplicateNames}</span>
          </div>
          <div className="dsh-stat dsh-stat--warn">
            <span className="dsh-stat-value">{metrics.unavailableCount}</span>
            <span className="dsh-stat-label">{copy.statUnavailable}</span>
          </div>
        </section>

        <section
          className="dsh-panel no-print"
          aria-labelledby="dsh-filters-heading"
        >
          <div className="dsh-panel-header">
            <h2 id="dsh-filters-heading">{copy.filtersHeading}</h2>
            <div className="dsh-inline-actions">
              <button
                type="button"
                className="dsh-btn"
                onClick={() => reloadNotices({ simulateFailure: false })}
              >
                {copy.reloadBtn}
              </button>
              <button
                type="button"
                className="dsh-btn"
                onClick={() => reloadNotices({ simulateFailure: true })}
              >
                {copy.simulateErrorBtn}
              </button>
              <button
                type="button"
                className="dsh-btn"
                onClick={resetFilters}
              >
                {copy.resetFilters}
              </button>
            </div>
          </div>

          <div className="dsh-filters-grid">
            <div className="dsh-field dsh-field--wide">
              <label htmlFor="dsh-search">{copy.searchLabel}</label>
              <input
                id="dsh-search"
                type="search"
                value={filters.query}
                placeholder={copy.searchPlaceholder}
                onChange={(e) => handleFilterChange('query', e.target.value)}
              />
            </div>

            <div className="dsh-field">
              <label htmlFor="dsh-authority">{copy.authorityLabel}</label>
              <select
                id="dsh-authority"
                value={filters.authority}
                onChange={(e) => handleFilterChange('authority', e.target.value)}
              >
                <option value="all">{copy.allOption}</option>
                {filterOptions.authorities.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div className="dsh-field">
              <label htmlFor="dsh-basin">{copy.basinLabel}</label>
              <select
                id="dsh-basin"
                value={filters.basin}
                onChange={(e) => handleFilterChange('basin', e.target.value)}
              >
                <option value="all">{copy.allOption}</option>
                {filterOptions.basins.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div className="dsh-field">
              <label htmlFor="dsh-state">{copy.stateLabel}</label>
              <select
                id="dsh-state"
                value={filters.state}
                onChange={(e) => handleFilterChange('state', e.target.value)}
              >
                <option value="all">{copy.allOption}</option>
                {filterOptions.states.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="dsh-field">
              <label htmlFor="dsh-district">{copy.districtLabel}</label>
              <select
                id="dsh-district"
                value={filters.district}
                onChange={(e) => handleFilterChange('district', e.target.value)}
              >
                <option value="all">{copy.allOption}</option>
                {filterOptions.districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="dsh-field">
              <label htmlFor="dsh-category">{copy.categoryLabel}</label>
              <select
                id="dsh-category"
                value={filters.category}
                onChange={(e) => handleFilterChange('category', e.target.value)}
              >
                <option value="all">{copy.allOption}</option>
                <option value="emergency_warning">
                  {copy.categoryEmergency}
                </option>
                <option value="routine_maintenance">
                  {copy.categoryRoutine}
                </option>
              </select>
            </div>

            <div className="dsh-field">
              <label htmlFor="dsh-status">{copy.statusLabel}</label>
              <select
                id="dsh-status"
                value={filters.status}
                onChange={(e) => handleFilterChange('status', e.target.value)}
              >
                <option value="all">{copy.allOption}</option>
                <option value="active">{copy.statusActive}</option>
                <option value="scheduled">{copy.statusScheduled}</option>
                <option value="corrected">{copy.statusCorrected}</option>
                <option value="superseded">{copy.statusSuperseded}</option>
                <option value="withdrawn">{copy.statusWithdrawn}</option>
              </select>
            </div>
          </div>

          <div className="dsh-checkbox-row">
            <label className="dsh-checkbox">
              <input
                type="checkbox"
                checked={filters.staleOnly}
                onChange={(e) =>
                  handleFilterChange('staleOnly', e.target.checked)
                }
              />
              <span>{copy.staleOnlyLabel}</span>
            </label>

            <label className="dsh-checkbox">
              <input
                type="checkbox"
                checked={filters.includeHistory}
                onChange={(e) =>
                  handleFilterChange('includeHistory', e.target.checked)
                }
              />
              <span>{copy.includeHistoryLabel}</span>
            </label>
          </div>

          <p className="dsh-results-count" role="status" aria-live="polite">
            {interpolate(copy.resultsCount, { count: filteredNotices.length })}
          </p>
        </section>

        {isLoading && (
          <section className="dsh-state-box" role="status" aria-live="polite">
            <h2>{copy.loadingTitle}</h2>
            <p>{copy.loadingBody}</p>
          </section>
        )}

        {!isLoading && loadError && (
          <section
            className="dsh-state-box dsh-state-box--error"
            role="alert"
            aria-live="assertive"
          >
            <h2>{copy.errorTitle}</h2>
            <p>{loadError}</p>
            <p>{copy.errorRecovery}</p>
            <div className="dsh-inline-actions">
              <button
                type="button"
                className="dsh-btn dsh-btn--primary"
                onClick={() => reloadNotices({ simulateFailure: false })}
              >
                {copy.retryBtn}
              </button>
              <a
                className="dsh-btn"
                href={safeTelHref('112') || undefined}
              >
                Call 112
              </a>
            </div>
          </section>
        )}

        {!isLoading && !loadError && filteredNotices.length === 0 && (
          <section className="dsh-state-box" role="status" aria-live="polite">
            <h2>{copy.emptyTitle}</h2>
            <p>{copy.emptyBody}</p>
            <button
              type="button"
              className="dsh-btn dsh-btn--primary"
              onClick={resetFilters}
            >
              {copy.resetFilters}
            </button>
          </section>
        )}

        {!isLoading && !loadError && filteredNotices.length > 0 && (
          <div className="dsh-layout">
            <div className="dsh-list-column no-print">
              <section
                className="dsh-group dsh-group--emergency"
                aria-labelledby="dsh-emergency-section-title"
              >
                <h2 id="dsh-emergency-section-title">
                  {copy.emergencySectionTitle}
                </h2>
                <p className="dsh-group-lead">{copy.emergencySectionLead}</p>
                {groupedNotices.emergency.length === 0 ? (
                  <p className="dsh-muted">{copy.noEmergencyMatch}</p>
                ) : (
                  <div className="dsh-notice-list">
                    {groupedNotices.emergency.map(renderNoticeButton)}
                  </div>
                )}
              </section>

              <section
                className="dsh-group dsh-group--routine"
                aria-labelledby="dsh-routine-section-title"
              >
                <h2 id="dsh-routine-section-title">
                  {copy.routineSectionTitle}
                </h2>
                <p className="dsh-group-lead">{copy.routineSectionLead}</p>
                {groupedNotices.routine.length === 0 ? (
                  <p className="dsh-muted">{copy.noRoutineMatch}</p>
                ) : (
                  <div className="dsh-notice-list">
                    {groupedNotices.routine.map(renderNoticeButton)}
                  </div>
                )}
              </section>

              {groupedNotices.historical.length > 0 && (
                <section
                  className="dsh-group dsh-group--history"
                  aria-labelledby="dsh-history-section-title"
                >
                  <h2 id="dsh-history-section-title">
                    {copy.historySectionTitle}
                  </h2>
                  <p className="dsh-group-lead">{copy.historySectionLead}</p>
                  <div className="dsh-notice-list">
                    {groupedNotices.historical.map(renderNoticeButton)}
                  </div>
                </section>
              )}
            </div>

            {activeNotice && (
              <article
                className="dsh-detail-column"
                aria-labelledby="dsh-detail-heading"
              >
                <h2 id="dsh-detail-heading">{copy.detailHeading}</h2>

                {activeNotice.sourceRecord.status === 'withdrawn' && (
                  <div
                    className="dsh-callout dsh-callout--conflict"
                    role="alert"
                  >
                    <strong>{copy.withdrawnTitle}</strong>
                    <p>{copy.withdrawnBody}</p>
                    {activeNotice.sourceRecord.withdrawalReason && (
                      <p>{activeNotice.sourceRecord.withdrawalReason}</p>
                    )}
                  </div>
                )}

                {activeNotice.sourceRecord.status === 'superseded' && (
                  <div
                    className="dsh-callout dsh-callout--stale"
                    role="alert"
                  >
                    <strong>{copy.supersededTitle}</strong>
                    <p>{copy.supersededBody}</p>
                    {activeNotice.sourceRecord.supersededByNoticeId && (
                      <button
                        type="button"
                        className="dsh-btn"
                        onClick={() =>
                          setSelectedId(
                            activeNotice.sourceRecord.supersededByNoticeId,
                          )
                        }
                      >
                        {copy.metaViewSuperseding}:{' '}
                        {activeNotice.sourceRecord.supersededByNoticeId}
                      </button>
                    )}
                  </div>
                )}

                {activeConflict && (
                  <div
                    className="dsh-callout dsh-callout--conflict"
                    role="alert"
                  >
                    <strong>{copy.conflictTitle}</strong>
                    <p>
                      {interpolate(copy.conflictBody, {
                        damId: activeNotice.sourceRecord.damId,
                      })}
                    </p>
                    <p>
                      Conflicting IDs:{' '}
                      {activeConflict.noticeIds.join(', ')}
                    </p>
                  </div>
                )}

                {activeFreshness?.state === 'stale' && (
                  <div
                    className="dsh-callout dsh-callout--stale"
                    role="alert"
                  >
                    <strong>{copy.staleTitle}</strong>
                    <p>
                      {interpolate(copy.staleBody, {
                        ageLabel: activeFreshness.ageLabel,
                      })}
                    </p>
                  </div>
                )}

                {activeFreshness?.state === 'future_date' && (
                  <div
                    className="dsh-callout dsh-callout--stale"
                    role="alert"
                  >
                    <strong>{copy.futureDateTitle}</strong>
                    <p>{copy.futureDateBody}</p>
                  </div>
                )}

                {activeFreshness?.state === 'missing_date' && (
                  <div
                    className="dsh-callout dsh-callout--stale"
                    role="alert"
                  >
                    <strong>{copy.missingDateTitle}</strong>
                    <p>{copy.missingDateBody}</p>
                  </div>
                )}

                {(activeNotice.sourceRecord.sourceStatus === 'unavailable' ||
                  activeNotice.sourceRecord.officialBulletin?.status ===
                    'unavailable') && (
                  <div className="dsh-callout dsh-callout--unavailable">
                    <strong>{copy.unavailableSourceTitle}</strong>
                    <p>{copy.unavailableSourceBody}</p>
                  </div>
                )}

                <section className="dsh-source-card">
                  <span className="dsh-section-tag dsh-section-tag--source">
                    {copy.sourceRecordTag}
                  </span>
                  <h3>
                    {getLocalizedDamName(activeNotice, language)} (
                    {activeNotice.id})
                  </h3>
                  <p>{activeNotice.sourceRecord.approvedSummary}</p>

                  <dl className="dsh-meta-grid">
                    <div>
                      <dt>{copy.metaDamId}</dt>
                      <dd>{activeNotice.sourceRecord.damId}</dd>
                    </div>
                    <div>
                      <dt>{copy.metaAuthority}</dt>
                      <dd>{activeNotice.sourceRecord.authority}</dd>
                    </div>
                    <div>
                      <dt>{copy.metaBasin}</dt>
                      <dd>{activeNotice.sourceRecord.riverBasin}</dd>
                    </div>
                    <div>
                      <dt>{copy.metaDistrictState}</dt>
                      <dd>
                        {activeNotice.sourceRecord.district},{' '}
                        {activeNotice.sourceRecord.state}
                      </dd>
                    </div>
                    <div>
                      <dt>{copy.metaJurisdiction}</dt>
                      <dd>{activeNotice.sourceRecord.jurisdiction}</dd>
                    </div>
                    <div>
                      <dt>{copy.metaApproval}</dt>
                      <dd>
                        {copy.approvalLabels[
                          activeNotice.sourceRecord.approvalStatus
                        ] || activeNotice.sourceRecord.approvalStatus}
                      </dd>
                    </div>
                    <div>
                      <dt>{copy.metaCategory}</dt>
                      <dd>
                        {activeNotice.sourceRecord.noticeCategory ===
                        'emergency_warning'
                          ? copy.categoryEmergency
                          : copy.categoryRoutine}
                      </dd>
                    </div>
                    <div>
                      <dt>{copy.metaStatus}</dt>
                      <dd>
                        {copy.statusLabels[activeNotice.sourceRecord.status] ||
                          activeNotice.sourceRecord.status}
                      </dd>
                    </div>
                    <div>
                      <dt>{copy.metaInspection}</dt>
                      <dd>
                        {activeNotice.sourceRecord.inspectionDate ||
                          'Not recorded'}
                      </dd>
                    </div>
                    <div>
                      <dt>{copy.metaEffective}</dt>
                      <dd>
                        {activeNotice.sourceRecord.effectiveDate ||
                          'Not recorded'}
                      </dd>
                    </div>
                    <div>
                      <dt>{copy.metaPublished}</dt>
                      <dd>
                        {activeNotice.sourceRecord.publicationDate ||
                          'Not recorded'}
                      </dd>
                    </div>
                    <div>
                      <dt>{copy.metaVerified}</dt>
                      <dd>
                        {activeNotice.sourceRecord.lastVerifiedDate ||
                          'Missing date'}
                      </dd>
                    </div>
                    <div>
                      <dt>{copy.metaNextReview}</dt>
                      <dd>
                        {activeNotice.sourceRecord.nextScheduledReviewDate ||
                          'Not scheduled'}
                      </dd>
                    </div>
                    <div>
                      <dt>{copy.metaSourceStatus}</dt>
                      <dd>{activeNotice.sourceRecord.sourceStatus}</dd>
                    </div>
                  </dl>

                  {activeNotice.sourceRecord.supersedesNoticeId && (
                    <p className="no-print">
                      <button
                        type="button"
                        className="dsh-btn"
                        onClick={() =>
                          setSelectedId(
                            activeNotice.sourceRecord.supersedesNoticeId,
                          )
                        }
                      >
                        {copy.metaViewPrevious}:{' '}
                        {activeNotice.sourceRecord.supersedesNoticeId}
                      </button>
                    </p>
                  )}

                  <div className="dsh-sources-stack">
                    <div>
                      <h4>{copy.metaSourceUrl}</h4>
                      <SourceCard
                        source={{
                          name: activeNotice.sourceRecord.sourceName,
                          url:
                            activeNotice.sourceRecord.sourceStatus ===
                            'available'
                              ? activeNotice.sourceRecord.sourceUrl
                              : '',
                          verified:
                            activeNotice.sourceRecord.sourceStatus ===
                            'available',
                        }}
                      />
                    </div>
                    <div>
                      <h4>{copy.metaBulletin}</h4>
                      <SourceCard
                        source={{
                          name:
                            activeNotice.sourceRecord.officialBulletin?.name ||
                            'Official reservoir / flood bulletin unavailable',
                          url:
                            activeNotice.sourceRecord.officialBulletin
                              ?.status === 'available'
                              ? activeNotice.sourceRecord.officialBulletin.url
                              : '',
                          verified:
                            activeNotice.sourceRecord.officialBulletin
                              ?.status === 'available',
                        }}
                      />
                    </div>
                  </div>
                </section>

                <section className="dsh-editorial-card">
                  <span className="dsh-section-tag dsh-section-tag--editorial">
                    {copy.editorialTag}
                  </span>
                  <p>
                    {activeNotice.editorialExplanation[language] ||
                      activeNotice.editorialExplanation.en}
                  </p>

                  {activeDuplicateInfo && (
                    <div className="dsh-callout dsh-callout--sample">
                      <strong>{copy.duplicateWarningTitle}</strong>
                      <p>
                        {interpolate(copy.duplicateWarningBody, {
                          damId: activeNotice.sourceRecord.damId,
                        })}
                      </p>
                      <ul>
                        {activeDuplicateInfo.dams.map((dam) => (
                          <li key={dam.damId}>
                            <strong>{dam.damId}</strong> — {dam.district},{' '}
                            {dam.state} ({dam.authority})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {activeMultiStateBasin && (
                    <div className="dsh-callout dsh-callout--safety">
                      <strong>{copy.multiStateTitle}</strong>
                      <p>
                        {interpolate(copy.multiStateBody, {
                          basin: activeMultiStateBasin.basin,
                          states: activeMultiStateBasin.states.join(', '),
                        })}
                      </p>
                    </div>
                  )}
                </section>

                <section className="dsh-panel">
                  <h3>{copy.revisionHeading}</h3>
                  {activeChain.length > 1 && (
                    <div className="dsh-chain no-print">
                      {activeChain.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={`dsh-btn ${
                            item.id === activeNotice.id ? 'dsh-btn--primary' : ''
                          }`}
                          onClick={() => setSelectedId(item.id)}
                        >
                          {item.id} ({item.sourceRecord.status})
                        </button>
                      ))}
                    </div>
                  )}
                  <ol className="dsh-timeline">
                    {activeNotice.sourceRecord.revisionHistory.map((rev) => (
                      <li key={`${rev.revision}-${rev.date}`}>
                        <span className="dsh-timeline-date">{rev.date}</span>{' '}
                        <span className="dsh-badge dsh-badge--info">
                          {rev.changeType}
                        </span>
                        <p>{rev.summary}</p>
                        {rev.previousSourceUrl &&
                          rev.newSourceUrl &&
                          rev.previousSourceUrl !== rev.newSourceUrl && (
                            <p className="dsh-source-change">
                              <strong>{copy.revisionSourceChanged}:</strong>{' '}
                              {rev.previousSourceUrl} &rarr; {rev.newSourceUrl}
                            </p>
                          )}
                      </li>
                    ))}
                  </ol>
                </section>

                <section
                  className="dsh-panel dsh-print-card"
                  aria-labelledby="dsh-print-card-heading"
                >
                  <h3 id="dsh-print-card-heading">{copy.printCardHeading}</h3>
                  <p className="no-print">{copy.printCardLead}</p>
                  <div className="dsh-inline-actions no-print">
                    <button
                      type="button"
                      className="dsh-btn dsh-btn--primary"
                      onClick={handlePrint}
                    >
                      {copy.printBtn}
                    </button>
                    <button
                      type="button"
                      className="dsh-btn"
                      aria-expanded={showPrintPreview}
                      onClick={() => setShowPrintPreview((prev) => !prev)}
                    >
                      {showPrintPreview
                        ? copy.previewToggleHide
                        : copy.previewToggleShow}
                    </button>
                    <button
                      type="button"
                      className="dsh-btn"
                      onClick={handleCopyCard}
                    >
                      {copy.copyBtn}
                    </button>
                  </div>
                  {copyStatus && (
                    <p className="dsh-status-msg no-print" role="status">
                      {copyStatus}
                    </p>
                  )}
                  <pre
                    className={`dsh-print-preview ${
                      showPrintPreview ? 'is-visible' : 'print-only'
                    }`}
                  >
                    {printableCardText}
                  </pre>
                </section>

                <section
                  className="dsh-panel no-print"
                  aria-labelledby="dsh-flag-heading"
                >
                  <h3 id="dsh-flag-heading">{copy.flagHeading}</h3>
                  <form className="dsh-flag-form" onSubmit={handleFlagSubmit}>
                    <div className="dsh-field">
                      <label htmlFor="dsh-flag-reason">
                        {copy.flagReasonLabel}
                      </label>
                      <select
                        id="dsh-flag-reason"
                        value={flagReason}
                        onChange={(e) => setFlagReason(e.target.value)}
                      >
                        {Object.entries(copy.flagReasonOptions).map(
                          ([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                    <div className="dsh-field">
                      <label htmlFor="dsh-flag-note">
                        {copy.flagNoteLabel}
                      </label>
                      <textarea
                        id="dsh-flag-note"
                        rows={2}
                        value={flagNote}
                        onChange={(e) => setFlagNote(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="dsh-btn dsh-btn--primary">
                      {copy.flagSubmitBtn}
                    </button>
                    {flagStatusMsg && (
                      <p className="dsh-status-msg" role="status">
                        {flagStatusMsg}
                      </p>
                    )}
                  </form>
                  {reviewFlags.length === 0 ? (
                    <p className="dsh-muted">{copy.flagEmptyMsg}</p>
                  ) : (
                    <ul className="dsh-flag-list">
                      {reviewFlags.map((flag) => (
                        <li key={flag.id}>
                          <strong>{flag.noticeId}</strong> ({flag.damId}) —{' '}
                          {copy.flagReasonOptions[flag.reason] || flag.reason}{' '}
                          <span>[{flag.createdAt}]</span>
                          {flag.note && <p>{flag.note}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </article>
            )}
          </div>
        )}

        <section
          className="dsh-panel"
          aria-labelledby="dsh-contacts-heading"
        >
          <h2 id="dsh-contacts-heading">{copy.contactsHeading}</h2>

          <h3>{copy.emergencyContactsSub}</h3>
          <div className="dsh-contacts-grid">
            {emergencyContacts.map((contact) => (
              <div key={contact.id} className="dsh-contact-card">
                <strong>
                  {contact.label[language] || contact.label.en}
                </strong>
                <div className="dsh-contact-number">
                  <a href={safeTelHref(contact.number) || undefined}>
                    {contact.number}
                  </a>
                </div>
                <p>{contact.note[language] || contact.note.en}</p>
                <a
                  href={safeHttpUrl(contact.url) || undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {contact.domainLabel}
                </a>
              </div>
            ))}
          </div>

          <div className="dsh-sources-grid">
            {OFFICIAL_ALERT_PORTALS.map((portal) => (
              <SourceCard key={portal.id} source={portal} />
            ))}
          </div>

          <h3>{copy.grievanceContactsSub}</h3>
          <p className="dsh-muted">{copy.grievanceNote}</p>
          <div className="dsh-sources-grid">
            {NON_EMERGENCY_GRIEVANCE_CHANNELS.map((channel) => (
              <div key={channel.id} className="dsh-grievance-item">
                <p className="dsh-grievance-meta">
                  <strong>{channel.jurisdiction}</strong> —{' '}
                  {channel.channelType}
                </p>
                <SourceCard
                  source={{
                    name: channel.name,
                    url: channel.url,
                    verified: channel.verified,
                  }}
                />
              </div>
            ))}
          </div>
        </section>

        <section
          className="dsh-panel"
          aria-labelledby="dsh-preparedness-heading"
        >
          <div className="dsh-panel-header">
            <h2 id="dsh-preparedness-heading">{copy.preparednessHeading}</h2>
            <span className="dsh-section-tag dsh-section-tag--editorial">
              {copy.preparednessBadge}
            </span>
          </div>
          <div className="dsh-guidance-grid">
            {PREPAREDNESS_GUIDANCE.map((item) => (
              <div key={item.id} className="dsh-guidance-card">
                <h3>{item.title[language] || item.title.en}</h3>
                <p>{item.body[language] || item.body.en}</p>
              </div>
            ))}
          </div>
        </section>

        <section
          className="dsh-panel no-print"
          aria-labelledby="dsh-glossary-heading"
        >
          <div className="dsh-panel-header">
            <h2 id="dsh-glossary-heading">{copy.glossaryHeading}</h2>
            <span className="dsh-section-tag dsh-section-tag--editorial">
              {copy.glossaryBadge}
            </span>
          </div>
          <div className="dsh-field dsh-field--wide">
            <label htmlFor="dsh-glossary-search">
              {copy.glossarySearchLabel}
            </label>
            <input
              id="dsh-glossary-search"
              type="search"
              value={glossaryQuery}
              placeholder={copy.glossarySearchPlaceholder}
              onChange={(e) => setGlossaryQuery(e.target.value)}
            />
          </div>
          <div className="dsh-glossary-list">
            {filteredGlossary.map((entry) => (
              <details key={entry.id} className="dsh-glossary-item">
                <summary>{entry.term[language] || entry.term.en}</summary>
                <p>{entry.definition[language] || entry.definition.en}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
