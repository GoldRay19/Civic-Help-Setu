import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_AFTER_DAYS,
  SAMPLE_BRIDGE_NOTICES,
} from './catalog.js';
import {
  TRAVEL_MODES,
  buildFilterOptions,
  buildNoticeChain,
  buildPrintableSummary,
  buildTimestampedHistory,
  computeSummaryMetrics,
  detectNoticeConflicts,
  evaluateStaleness,
  fetchBridgeNotices,
  filterNotices,
  getApprovedDetours,
  getConflictsForNotice,
  getLocalizedBridgeName,
  getSupersededDetours,
  getVerifiedEmergencyContacts,
  normalizeNotice,
} from './bridgeEngine.js';
import { createEditorialFlag, loadEditorialFlags, saveEditorialFlags } from './storage.js';
import { SUPPORTED_LANGUAGES, getCopy } from './translations.js';
import BridgeSchematicMap from './BridgeSchematicMap.jsx';
import './workspace.css';

const MODE_LABEL_KEYS = {
  pedestrian: 'modePedestrian',
  twoWheeler: 'modeTwoWheeler',
  lightMotorVehicle: 'modeLmv',
  heavyVehicle: 'modeHeavy',
};

const EMPTY_FILTERS = {
  query: '',
  bridge: 'all',
  authority: 'all',
  district: 'all',
  jurisdiction: 'all',
  status: 'all',
  restriction: 'all',
  mode: 'all',
  flagsOnly: false,
};

export default function BridgeClosureHub({
  initialNotices = SAMPLE_BRIDGE_NOTICES,
  initialReferenceDate = DEFAULT_REFERENCE_DATE,
  initialLanguage = 'en',
  initialLoading = false,
  initialError = null,
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
  loadNoticesFn = fetchBridgeNotices,
  storage,
} = {}) {
  const [language, setLanguage] = useState(initialLanguage);
  const [referenceDate, setReferenceDate] = useState(initialReferenceDate);
  const [notices, setNotices] = useState(() =>
    (Array.isArray(initialNotices) ? initialNotices : [])
      .map(normalizeNotice)
      .filter(Boolean),
  );
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [loadError, setLoadError] = useState(initialError);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [selectedId, setSelectedId] = useState(() => {
    const first = (Array.isArray(initialNotices) ? initialNotices : [])[0];
    return first?.id || null;
  });
  const [copyStatus, setCopyStatus] = useState('');
  const [showPrintPreview, setShowPrintPreview] = useState(false);

  const [editorialFlags, setEditorialFlags] = useState(() => loadEditorialFlags(storage));
  const [flagReason, setFlagReason] = useState('contradictory_notice');
  const [flagNote, setFlagNote] = useState('');
  const [flagFeedback, setFlagFeedback] = useState('');

  const copy = useMemo(() => getCopy(language), [language]);
  const emergencyContacts = useMemo(() => getVerifiedEmergencyContacts(), []);
  const conflicts = useMemo(() => detectNoticeConflicts(notices), [notices]);
  const filterOptions = useMemo(() => buildFilterOptions(notices), [notices]);

  const metrics = useMemo(
    () =>
      computeSummaryMetrics(notices, {
        conflicts,
        referenceDate,
        staleAfterDays,
      }),
    [notices, conflicts, referenceDate, staleAfterDays],
  );

  const filteredNotices = useMemo(
    () =>
      filterNotices(notices, filters, {
        conflicts,
        referenceDate,
        staleAfterDays,
      }),
    [notices, filters, conflicts, referenceDate, staleAfterDays],
  );

  const activeNotice = useMemo(() => {
    if (filteredNotices.length === 0) return null;
    return filteredNotices.find((n) => n.id === selectedId) || filteredNotices[0];
  }, [filteredNotices, selectedId]);

  useEffect(() => {
    saveEditorialFlags(editorialFlags, storage);
  }, [editorialFlags, storage]);

  const reloadNotices = useCallback(
    async ({ simulateFailure = false } = {}) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const result = await loadNoticesFn({
          seedNotices: initialNotices,
          simulateFailure,
        });
        const normalized = (Array.isArray(result) ? result : [])
          .map(normalizeNotice)
          .filter(Boolean);
        setNotices(normalized);
        setSelectedId((prev) =>
          normalized.some((n) => n.id === prev) ? prev : normalized[0]?.id || null,
        );
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : String(err));
      } finally {
        setIsLoading(false);
      }
    },
    [initialNotices, loadNoticesFn],
  );

  const updateFilter = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
  };

  const activeConflicts = activeNotice ? getConflictsForNotice(activeNotice.id, conflicts) : [];
  const activeStaleness = activeNotice
    ? evaluateStaleness(activeNotice, referenceDate, staleAfterDays)
    : null;
  const approvedDetours = activeNotice ? getApprovedDetours(activeNotice) : [];
  const supersededDetours = activeNotice ? getSupersededDetours(activeNotice) : [];
  const noticeChain = activeNotice ? buildNoticeChain(activeNotice, notices) : [];
  const noticeHistory = activeNotice ? buildTimestampedHistory(activeNotice, notices) : [];
  const printableSummary = useMemo(
    () =>
      activeNotice
        ? buildPrintableSummary({
            notice: activeNotice,
            conflicts,
            referenceDate,
            staleAfterDays,
          })
        : '',
    [activeNotice, conflicts, referenceDate, staleAfterDays],
  );

  const handleCopySummary = async () => {
    if (!printableSummary) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(printableSummary);
        setCopyStatus(copy.copiedFeedback);
      } else {
        setShowPrintPreview(true);
        setCopyStatus(copy.copyFailedFeedback);
      }
    } catch {
      setShowPrintPreview(true);
      setCopyStatus(copy.copyFailedFeedback);
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleFlagSubmit = (event) => {
    event.preventDefault();
    if (!activeNotice) return;
    const { flag, wasRedacted } = createEditorialFlag({
      noticeId: activeNotice.id,
      bridgeName: activeNotice.bridgeName,
      reason: flagReason,
      note: flagNote,
    });
    setEditorialFlags((prev) => [flag, ...prev]);
    setFlagNote('');
    setFlagFeedback(
      wasRedacted
        ? copy.editorialRedactionAlert
        : 'Local editorial flag saved on this device.',
    );
  };

  const handleRemoveFlag = (flagId) => {
    setEditorialFlags((prev) => prev.filter((f) => f.id !== flagId));
  };

  const flagsForActiveNotice = activeNotice
    ? editorialFlags.filter((f) => f.noticeId === activeNotice.id)
    : [];

  return (
    <main className="section bic-workspace" lang={language}>
      <div className="container">
        <Link className="bic-back-link bic-no-print" to="/learn">
          {copy.backToLearn}
        </Link>

        <header className="bic-header">
          <div className="bic-header-text">
            <p className="bic-kicker">{copy.kicker}</p>
            <h1>{copy.title}</h1>
            <p className="bic-lead">{copy.lead}</p>
          </div>

          <div className="bic-header-controls bic-no-print">
            <div className="bic-field">
              <label htmlFor="bic-language">{copy.languageLabel}</label>
              <select
                id="bic-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeLabel} ({lang.label})
                  </option>
                ))}
              </select>
            </div>

            <div className="bic-field">
              <label htmlFor="bic-ref-date">{copy.referenceDateLabel}</label>
              <input
                id="bic-ref-date"
                type="date"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value || DEFAULT_REFERENCE_DATE)}
              />
            </div>
          </div>
        </header>

        <aside className="bic-callout bic-callout--sample" aria-label={copy.sampleBannerTitle}>
          <strong>{copy.sampleBannerTitle}</strong>
          <p>{copy.sampleBannerBody}</p>
        </aside>

        <aside className="bic-callout bic-callout--safety" aria-label={copy.safetyBannerTitle}>
          <strong>{copy.safetyBannerTitle}</strong>
          <p>{copy.safetyBannerBody}</p>
        </aside>

        <section className="bic-summary-grid" aria-label="Notice summary counters">
          <div className="bic-stat">
            <span className="bic-stat-value">{metrics.total}</span>
            <span className="bic-stat-label">{copy.summaryTotal}</span>
          </div>
          <div className="bic-stat">
            <span className="bic-stat-value">{metrics.activeClosures}</span>
            <span className="bic-stat-label">{copy.summaryActive}</span>
          </div>
          <div className="bic-stat">
            <span className="bic-stat-value">{metrics.conflictsCount}</span>
            <span className="bic-stat-label">{copy.summaryConflicts}</span>
          </div>
          <div className="bic-stat">
            <span className="bic-stat-value">{metrics.staleCount}</span>
            <span className="bic-stat-label">{copy.summaryStale}</span>
          </div>
        </section>

        <section className="bic-filters bic-no-print" aria-label="Filter bridge notices">
          <div className="bic-filter-grid">
            <div className="bic-field">
              <label htmlFor="bic-search">{copy.searchLabel}</label>
              <input
                id="bic-search"
                type="search"
                value={filters.query}
                placeholder={copy.searchPlaceholder}
                onChange={(e) => updateFilter('query', e.target.value)}
              />
            </div>

            <div className="bic-field">
              <label htmlFor="bic-bridge">{copy.filterBridge}</label>
              <select
                id="bic-bridge"
                value={filters.bridge}
                onChange={(e) => updateFilter('bridge', e.target.value)}
              >
                <option value="all">{copy.allOption}</option>
                {filterOptions.bridges.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            <div className="bic-field">
              <label htmlFor="bic-authority">{copy.filterAuthority}</label>
              <select
                id="bic-authority"
                value={filters.authority}
                onChange={(e) => updateFilter('authority', e.target.value)}
              >
                <option value="all">{copy.allOption}</option>
                {filterOptions.authorities.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>

            <div className="bic-field">
              <label htmlFor="bic-district">{copy.filterDistrict}</label>
              <select
                id="bic-district"
                value={filters.district}
                onChange={(e) => updateFilter('district', e.target.value)}
              >
                <option value="all">{copy.allOption}</option>
                {filterOptions.districts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div className="bic-field">
              <label htmlFor="bic-jurisdiction">{copy.filterJurisdiction}</label>
              <select
                id="bic-jurisdiction"
                value={filters.jurisdiction}
                onChange={(e) => updateFilter('jurisdiction', e.target.value)}
              >
                <option value="all">{copy.allOption}</option>
                {filterOptions.jurisdictions.map((j) => (
                  <option key={j} value={j}>{j}</option>
                ))}
              </select>
            </div>

            <div className="bic-field">
              <label htmlFor="bic-status">{copy.filterStatus}</label>
              <select
                id="bic-status"
                value={filters.status}
                onChange={(e) => updateFilter('status', e.target.value)}
              >
                <option value="all">{copy.allOption}</option>
                {filterOptions.statuses.map((s) => (
                  <option key={s} value={s}>{copy.statuses[s] || s}</option>
                ))}
              </select>
            </div>

            <div className="bic-field">
              <label htmlFor="bic-restriction">{copy.filterRestriction}</label>
              <select
                id="bic-restriction"
                value={filters.restriction}
                onChange={(e) => updateFilter('restriction', e.target.value)}
              >
                <option value="all">{copy.allOption}</option>
                {filterOptions.restrictions.map((r) => (
                  <option key={r} value={r}>{copy.restrictions[r] || r}</option>
                ))}
              </select>
            </div>

            <div className="bic-field">
              <label htmlFor="bic-mode">{copy.filterMode}</label>
              <select
                id="bic-mode"
                value={filters.mode}
                onChange={(e) => updateFilter('mode', e.target.value)}
              >
                <option value="all">{copy.allOption}</option>
                {TRAVEL_MODES.map((m) => (
                  <option key={m} value={m}>{copy[MODE_LABEL_KEYS[m]]}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="bic-filter-footer">
            <label className="bic-checkbox">
              <input
                type="checkbox"
                checked={filters.flagsOnly}
                onChange={(e) => updateFilter('flagsOnly', e.target.checked)}
              />
              <span>{copy.filterFlagsOnly}</span>
            </label>

            <div className="bic-actions">
              <button type="button" className="bic-btn" onClick={resetFilters}>
                {copy.resetFilters}
              </button>
              <button
                type="button"
                className="bic-btn bic-btn--danger"
                onClick={() => reloadNotices({ simulateFailure: true })}
              >
                {copy.simulateError}
              </button>
            </div>
          </div>
        </section>

        {isLoading && (
          <section className="bic-state-box" role="status" aria-busy="true">
            <h2>{copy.loadingTitle}</h2>
            <p>{copy.loadingBody}</p>
          </section>
        )}

        {!isLoading && loadError && (
          <section className="bic-state-box bic-callout--conflict" role="alert">
            <h2>{copy.errorTitle}</h2>
            <p>{loadError}</p>
            <p>{copy.errorBody}</p>
            <div className="bic-actions">
              <button
                type="button"
                className="bic-btn bic-btn--primary"
                onClick={() => reloadNotices({ simulateFailure: false })}
              >
                {copy.retryLoad}
              </button>
            </div>
          </section>
        )}

        {!isLoading && !loadError && filteredNotices.length === 0 && (
          <section className="bic-state-box" role="status">
            <h2>{copy.emptyTitle}</h2>
            <p>{copy.emptyBody}</p>
            <button type="button" className="bic-btn bic-btn--primary" onClick={resetFilters}>
              {copy.resetFilters}
            </button>
          </section>
        )}

        {!isLoading && !loadError && filteredNotices.length > 0 && activeNotice && (
          <div className="bic-layout">
            <section className="bic-list-panel bic-no-print" aria-label={copy.noticeListHeading}>
              <h2>
                {copy.noticeListHeading} ({filteredNotices.length})
              </h2>
              <ul className="bic-notice-list">
                {filteredNotices.map((notice) => {
                  const isSelected = activeNotice.id === notice.id;
                  const itemConflicts = getConflictsForNotice(notice.id, conflicts);
                  const itemStale = evaluateStaleness(notice, referenceDate, staleAfterDays);

                  return (
                    <li key={notice.id}>
                      <button
                        type="button"
                        className={`bic-notice-item${isSelected ? ' is-selected' : ''}`}
                        aria-current={isSelected ? 'true' : undefined}
                        onClick={() => {
                          setSelectedId(notice.id);
                          setCopyStatus('');
                          setFlagFeedback('');
                        }}
                      >
                        <span className="bic-item-title">
                          {getLocalizedBridgeName(notice, language)}
                        </span>
                        <span className="bic-item-meta">
                          {notice.id} · {notice.district} · {notice.issuingAuthority}
                        </span>
                        <span className="bic-pill-row">
                          <span className={`bic-pill bic-pill--${notice.status}`}>
                            {copy.statuses[notice.status] || notice.status}
                          </span>
                          {notice.multiAgency && (
                            <span className="bic-pill bic-pill--multi">{copy.multiAgencyBadge}</span>
                          )}
                          {itemConflicts.length > 0 && (
                            <span className="bic-pill bic-pill--conflict">Conflict flagged</span>
                          )}
                          {itemStale.isStale && (
                            <span className="bic-pill bic-pill--stale">Stale</span>
                          )}
                          {notice.sourceAvailability === 'unavailable' && (
                            <span className="bic-pill bic-pill--unavailable">Source unavailable</span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            <div className="bic-detail-panel">
              <article className="bic-card" aria-labelledby="bic-detail-heading">
                <p className="bic-muted" style={{ marginTop: 0 }}>
                  {copy.selectedPrefix}: <strong>{activeNotice.id}</strong>
                </p>
                <h2 id="bic-detail-heading">
                  {getLocalizedBridgeName(activeNotice, language)}
                </h2>
                <p>{activeNotice.summary}</p>

                <div className="bic-pill-row">
                  <span className={`bic-pill bic-pill--${activeNotice.status}`}>
                    {copy.statuses[activeNotice.status] || activeNotice.status}
                  </span>
                  <span className="bic-pill">
                    {copy.restrictions[activeNotice.restrictionType] || activeNotice.restrictionType}
                  </span>
                  {activeNotice.multiAgency && (
                    <span className="bic-pill bic-pill--multi">{copy.multiAgencyBadge}</span>
                  )}
                </div>

                {activeConflicts.length > 0 && (
                  <div className="bic-callout bic-callout--conflict" role="alert">
                    <strong>{copy.conflictBannerTitle}</strong>
                    <p>{copy.conflictBannerBody}</p>
                    <ul>
                      {activeConflicts.flatMap((c) =>
                        c.reasons.map((r, i) => (
                          <li key={`${c.id}-${r.type}-${i}`}>{r.detail}</li>
                        )),
                      )}
                    </ul>
                  </div>
                )}

                {activeStaleness?.isStale && (
                  <div className="bic-callout bic-callout--stale" role="alert">
                    <strong>{copy.staleBannerTitle}</strong>
                    <p>
                      {copy.staleBannerBody} (Last verified: {activeNotice.lastVerifiedDate || 'Unknown'}
                      {activeStaleness.ageDays !== null ? `, ${activeStaleness.ageDays} days ago` : ''}.)
                    </p>
                  </div>
                )}

                {activeNotice.sourceAvailability === 'unavailable' && (
                  <div className="bic-callout bic-callout--unavailable" role="alert">
                    <strong>{copy.unavailableSourceTitle}</strong>
                    <p>{copy.unavailableSourceBody}</p>
                  </div>
                )}

                <h3 style={{ marginTop: '1rem' }}>{copy.provenanceHeading}</h3>
                <dl className="bic-dl">
                  <div>
                    <dt>{copy.labelJurisdiction}</dt>
                    <dd>{activeNotice.jurisdiction}</dd>
                  </div>
                  <div>
                    <dt>{copy.filterDistrict}</dt>
                    <dd>{activeNotice.district}</dd>
                  </div>
                  <div>
                    <dt>{copy.labelIssuingAuthority}</dt>
                    <dd>{activeNotice.issuingAuthority}</dd>
                  </div>
                  <div>
                    <dt>{copy.labelRoadAuthorities}</dt>
                    <dd>{activeNotice.roadAuthorities.join('; ')}</dd>
                  </div>
                  <div>
                    <dt>{copy.labelRestrictionType}</dt>
                    <dd>{copy.restrictions[activeNotice.restrictionType] || activeNotice.restrictionType}</dd>
                  </div>
                  <div>
                    <dt>{copy.labelOfficialRef}</dt>
                    <dd>{activeNotice.officialNoticeRef}</dd>
                  </div>
                  <div>
                    <dt>{copy.labelPublicationDate}</dt>
                    <dd>{activeNotice.publicationDate || 'Not specified'}</dd>
                  </div>
                  <div>
                    <dt>{copy.labelEffectivePeriod}</dt>
                    <dd>
                      {activeNotice.effectiveFrom || 'Not specified'} →{' '}
                      {activeNotice.effectiveTo || copy.untilFurtherNotice}
                      {activeNotice.originalEffectiveTo
                        ? ` (originally ${activeNotice.originalEffectiveTo})`
                        : ''}
                    </dd>
                  </div>
                  <div>
                    <dt>{copy.labelLastVerified}</dt>
                    <dd>{activeNotice.lastVerifiedDate || 'Not verified'}</dd>
                  </div>
                  <div>
                    <dt>{copy.labelOfficialSource}</dt>
                    <dd>
                      {activeNotice.officialSourceUrl ? (
                        <a
                          href={activeNotice.officialSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {activeNotice.officialSourceLabel || copy.openOfficialSource}
                        </a>
                      ) : (
                        <span>{copy.noPublicUrl}</span>
                      )}
                    </dd>
                  </div>
                </dl>

                <div className="bic-actions bic-no-print" style={{ marginTop: '1rem' }}>
                  <button type="button" className="bic-btn bic-btn--primary" onClick={handlePrint}>
                    {copy.printSummary}
                  </button>
                  <button type="button" className="bic-btn" onClick={handleCopySummary}>
                    {copy.copySummary}
                  </button>
                  <button
                    type="button"
                    className="bic-btn"
                    onClick={() => setShowPrintPreview((prev) => !prev)}
                  >
                    {showPrintPreview ? 'Hide text preview' : 'Show text preview'}
                  </button>
                </div>

                {copyStatus && (
                  <p className="bic-muted" role="status" aria-live="polite">
                    {copyStatus}
                  </p>
                )}

                {showPrintPreview && (
                  <pre className="bic-print-preview" aria-label="Printable diversion summary text">
                    {printableSummary}
                  </pre>
                )}
              </article>

              {activeNotice.phases.length > 0 && (
                <section className="bic-card" aria-labelledby="bic-phases-heading">
                  <h3 id="bic-phases-heading">Phased closure schedule</h3>
                  <div className="bic-table-wrap">
                    <table className="bic-table">
                      <thead>
                        <tr>
                          <th scope="col">Phase</th>
                          <th scope="col">Window</th>
                          <th scope="col">Restriction</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeNotice.phases.map((phase) => (
                          <tr key={phase.id}>
                            <td><strong>{phase.label}</strong></td>
                            <td>{phase.window}</td>
                            <td>{phase.detail}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              <section className="bic-card" aria-labelledby="bic-restrictions-heading">
                <h3 id="bic-restrictions-heading">{copy.restrictionsHeading}</h3>
                <div className="bic-table-wrap">
                  <table className="bic-table">
                    <thead>
                      <tr>
                        <th scope="col">{copy.modeColMode}</th>
                        <th scope="col">{copy.modeColStatus}</th>
                        <th scope="col">{copy.modeColLimit}</th>
                        <th scope="col">{copy.modeColNotes}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {TRAVEL_MODES.map((mode) => {
                        const row = activeNotice.vehicleRestrictions[mode];
                        return (
                          <tr key={mode}>
                            <th scope="row">{copy[MODE_LABEL_KEYS[mode]]}</th>
                            <td>
                              <span className={`bic-pill bic-pill--${row.status}`}>
                                {copy.modeStatuses[row.status] || row.status}
                              </span>
                            </td>
                            <td>{row.limit}</td>
                            <td>{row.note || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="bic-card" aria-labelledby="bic-detours-heading">
                <h3 id="bic-detours-heading">{copy.detourHeading}</h3>
                {approvedDetours.length === 0 ? (
                  <div className="bic-callout bic-callout--stale">
                    <strong>{copy.detourNoneTitle}</strong>
                    <p>{copy.detourNoneBody}</p>
                  </div>
                ) : (
                  approvedDetours.map((detour) => (
                    <div key={detour.id} className="bic-detour-card">
                      <span className="bic-pill bic-pill--open">{copy.detourApprovedBadge}</span>
                      <h4 style={{ margin: '0.45rem 0 0.25rem' }}>{detour.title}</h4>
                      <p style={{ margin: '0.2rem 0' }}>{detour.routeSummary}</p>
                      <p className="bic-muted" style={{ margin: '0.2rem 0' }}>
                        <strong>{copy.detourPublishedBy}:</strong> {detour.publishedBy}
                        {detour.sourceRef ? ` · Ref: ${detour.sourceRef}` : ''}
                      </p>
                      {detour.vehicleNote && (
                        <p className="bic-muted" style={{ margin: '0.2rem 0' }}>
                          <strong>{copy.detourRestrictions}:</strong> {detour.vehicleNote}
                        </p>
                      )}
                      {detour.distanceNote && (
                        <p className="bic-muted" style={{ margin: '0.2rem 0 0' }}>
                          {detour.distanceNote}
                        </p>
                      )}
                    </div>
                  ))
                )}

                {supersededDetours.length > 0 && (
                  <div style={{ marginTop: '1rem' }}>
                    <h4>{copy.detourSupersededHeading}</h4>
                    {supersededDetours.map((detour) => (
                      <div key={detour.id} className="bic-detour-card bic-detour-card--superseded">
                        <span className="bic-pill bic-pill--superseded">
                          {copy.detourSupersededBadge}
                        </span>
                        <h4 style={{ margin: '0.4rem 0 0.2rem' }}>{detour.title}</h4>
                        <p style={{ margin: '0.2rem 0' }}>{detour.routeSummary}</p>
                        <p className="bic-muted" style={{ margin: '0.2rem 0 0' }}>
                          {detour.vehicleNote}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <BridgeSchematicMap notice={activeNotice} copy={copy} />

              <section className="bic-card" aria-labelledby="bic-access-heading">
                <h3 id="bic-access-heading">{copy.accessibilityHeading}</h3>
                <dl className="bic-dl">
                  <div>
                    <dt>{copy.labelStepFree}</dt>
                    <dd>{activeNotice.accessibility.stepFreeAccess}</dd>
                  </div>
                  <div>
                    <dt>{copy.labelSurface}</dt>
                    <dd>{activeNotice.accessibility.surfaceNote}</dd>
                  </div>
                  <div>
                    <dt>{copy.labelTactile}</dt>
                    <dd>{activeNotice.accessibility.tactileNote}</dd>
                  </div>
                  <div>
                    <dt>{copy.labelNearestAccessible}</dt>
                    <dd>{activeNotice.accessibility.nearestAccessibleCrossing}</dd>
                  </div>
                  <div>
                    <dt>{copy.labelTransitAssist}</dt>
                    <dd>{activeNotice.accessibility.transitAssist}</dd>
                  </div>
                </dl>
              </section>

              <section className="bic-card" aria-labelledby="bic-history-heading">
                <h3 id="bic-history-heading">{copy.historyHeading}</h3>
                {noticeChain.length > 1 && (
                  <div style={{ marginBottom: '0.9rem' }}>
                    <h4>{copy.relatedHeading}</h4>
                    <div className="bic-actions bic-no-print">
                      {noticeChain.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={`bic-btn${item.id === activeNotice.id ? ' bic-btn--primary' : ''}`}
                          onClick={() => setSelectedId(item.id)}
                        >
                          {item.id} ({copy.statuses[item.status] || item.status})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <ol className="bic-timeline">
                  {noticeHistory.map((event, idx) => (
                    <li key={`${event.noticeId}-${event.timestamp}-${idx}`}>
                      <strong>{event.timestamp}</strong> · <span>{event.noticeId}</span> ·{' '}
                      <span className="bic-pill">{event.eventType}</span>
                      <p style={{ margin: '0.2rem 0 0' }}>{event.summary}</p>
                      <p className="bic-muted" style={{ margin: '0.15rem 0 0' }}>
                        {event.agency}
                        {event.sourceRef ? ` · Ref: ${event.sourceRef}` : ''}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="bic-card" aria-labelledby="bic-emergency-heading">
                <h3 id="bic-emergency-heading">{copy.emergencyHeading}</h3>
                <p className="bic-muted">{copy.emergencyDisclaimer}</p>
                <div className="bic-emergency-grid">
                  {emergencyContacts.map((contact) => (
                    <div key={contact.id} className="bic-emergency-item">
                      <strong>{contact.label}</strong>
                      {contact.shortNumber && (
                        <p style={{ margin: '0.25rem 0' }}>
                          <a href={`tel:${contact.shortNumber}`}>
                            Call {contact.shortNumber}
                          </a>
                        </p>
                      )}
                      <p className="bic-muted" style={{ margin: '0.25rem 0' }}>
                        {contact.coverage}
                      </p>
                      <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem' }}>
                        <a
                          href={contact.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {contact.officialUrl}
                        </a>
                        {' · '}Checked {contact.lastVerifiedDate}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bic-card bic-no-print" aria-labelledby="bic-editorial-heading">
                <h3 id="bic-editorial-heading">{copy.editorialHeading}</h3>
                <p className="bic-muted">{copy.editorialDesc}</p>

                <form onSubmit={handleFlagSubmit}>
                  <div className="bic-filter-grid">
                    <div className="bic-field">
                      <label htmlFor="bic-flag-reason">{copy.editorialReasonLabel}</label>
                      <select
                        id="bic-flag-reason"
                        value={flagReason}
                        onChange={(e) => setFlagReason(e.target.value)}
                      >
                        {Object.entries(copy.flagReasons).map(([key, label]) => (
                          <option key={key} value={key}>{label}</option>
                        ))}
                      </select>
                    </div>

                    <div className="bic-field">
                      <label htmlFor="bic-flag-note">{copy.editorialNoteLabel}</label>
                      <textarea
                        id="bic-flag-note"
                        rows={2}
                        value={flagNote}
                        onChange={(e) => setFlagNote(e.target.value)}
                        placeholder="Example: Signage at approach disagrees with reopening date."
                      />
                    </div>
                  </div>
                  <div className="bic-actions" style={{ marginTop: '0.65rem' }}>
                    <button type="submit" className="bic-btn bic-btn--primary">
                      {copy.editorialSubmit}
                    </button>
                  </div>
                </form>

                {flagFeedback && (
                  <p className="bic-muted" role="status" aria-live="polite">
                    {flagFeedback}
                  </p>
                )}

                {flagsForActiveNotice.length > 0 && (
                  <div style={{ marginTop: '0.85rem' }}>
                    <h4>{copy.editorialSavedHeading}</h4>
                    <ul className="bic-notice-list">
                      {flagsForActiveNotice.map((flag) => (
                        <li key={flag.id} className="bic-detour-card">
                          <strong>{copy.flagReasons[flag.reason] || flag.reason}</strong>
                          {flag.note && <p style={{ margin: '0.2rem 0' }}>{flag.note}</p>}
                          <p className="bic-muted" style={{ margin: '0.15rem 0 0.4rem' }}>
                            Saved locally: {flag.createdAt}
                          </p>
                          <button
                            type="button"
                            className="bic-btn"
                            onClick={() => handleRemoveFlag(flag.id)}
                          >
                            {copy.editorialClear}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
