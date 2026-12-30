import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AUTHORITIES,
  DEMO_SCENARIO_RECORDS,
  DISTRICTS,
  EMERGENCY_REPORTING_STEPS,
  OFFICIAL_HELPLINE_CODE,
  OFFICIAL_RECORDS,
  REFERENCE_DATE,
  ROUTINE_APPOINTMENT_STEPS,
  SOURCES,
  STATES,
  VACCINATION_PROGRAMMES,
} from './catalog.js';
import {
  buildOfflineContactSnapshot,
  clearOfflineSnapshot,
  detectJurisdictionOverlaps,
  filterRecords,
  formatOfflineContactsCsv,
  formatOfflineContactsText,
  isClosedRecord,
  loadOfflineSnapshot,
  resolveRedirectAlternatives,
  saveOfflineSnapshot,
  separateCareTracks,
} from './engine.js';
import { SUPPORTED_LANGUAGES, searchGlossary, t } from './i18n.js';
import { safeHttpUrl, safeTelHref } from '../../utils/safeContent.js';
import './workspace.css';

const TAB_IDS = ['directory', 'emergency', 'routine', 'offline'];

const MATCH_TIER_LABELS = {
  direct_district: 'Direct district match',
  overlapping_multi_district: 'Overlapping multi-district coverage',
  state_wide: 'State-wide coverage',
  national: 'National framework',
};

function getSafeStorage() {
  try {
    return typeof window !== 'undefined' && window.localStorage
      ? window.localStorage
      : null;
  } catch {
    return null;
  }
}

function triggerDownload(content, filename, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(href);
  return true;
}

function RecordCard({
  item,
  lang,
  allRecords,
  sourcesById,
  authoritiesById,
  districtsById,
}) {
  const { record, availability, matchTier } = item;
  const closed = isClosedRecord(record);
  const redirects = closed
    ? resolveRedirectAlternatives(record, allRecords, sourcesById, REFERENCE_DATE)
    : [];
  const primaryAuth = authoritiesById.get(record.primaryAuthorityId);
  const overlapAuths = (record.overlappingAuthorityIds || [])
    .map((id) => authoritiesById.get(id)?.name || id)
    .filter(Boolean);
  const districtLabels = (record.coveredDistricts || []).map((id) =>
    id === '*' ? 'All districts in scope' : districtsById.get(id)?.label || id,
  );
  const telHref = record.helpline ? safeTelHref(record.helpline) : '';

  const trackLabel =
    record.careTrack === 'emergency'
      ? t(lang, 'trackEmergency')
      : record.careTrack === 'routine'
        ? t(lang, 'trackRoutine')
        : t(lang, 'trackBoth');

  const cardTone = closed
    ? 'vadd-card--danger'
    : availability.isConfirmed
      ? 'vadd-card--success'
      : availability.state === 'archived'
        ? 'vadd-card--muted'
        : 'vadd-card--warning';

  return (
    <article className={`vadd-card ${cardTone}`} data-testid={`record-${record.id}`}>
      <div className="vadd-badge-row">
        <span className={`vadd-badge vadd-badge--${availability.badgeVariant}`}>
          {t(lang, availability.labelKey)}
        </span>
        <span
          className={`vadd-badge ${
            record.careTrack === 'emergency' ? 'vadd-badge--danger' : 'vadd-badge--info'
          }`}
        >
          {trackLabel}
        </span>
        {record.dataKind === 'illustrative_demo' && (
          <span className="vadd-badge vadd-badge--neutral">{t(lang, 'statusDemo')}</span>
        )}
        {matchTier && MATCH_TIER_LABELS[matchTier] && (
          <span className="vadd-badge vadd-badge--neutral">
            {MATCH_TIER_LABELS[matchTier]}
          </span>
        )}
      </div>

      <h3 className="vadd-card-title">{record.name}</h3>
      <p className="vadd-meta">
        <strong>{record.code}</strong> · {record.facilityKind} · Districts:{' '}
        {districtLabels.join(', ')}
      </p>
      <p className="vadd-meta">
        Authority: {primaryAuth?.name || record.primaryAuthorityId}
        {overlapAuths.length > 0 ? ` · Overlaps with: ${overlapAuths.join(', ')}` : ''}
      </p>
      <p className="vadd-meta">Last verified: {record.lastVerifiedDate}</p>

      {closed ? (
        <div className="vadd-closure-box" role="alert">
          <strong>{t(lang, availability.labelKey)}:</strong> {availability.reason}
          {redirects.length > 0 && (
            <div>
              <strong>{t(lang, 'redirectHeading')}:</strong>{' '}
              {redirects.map((alt) => alt.record.name).join(' · ')}
            </div>
          )}
        </div>
      ) : availability.isConfirmed ? (
        <div className="vadd-hours-confirmed">
          <strong>Confirmed service hours:</strong> {availability.displayHours}
        </div>
      ) : (
        <div className="vadd-hours-suppressed">
          <strong>Service hours not shown:</strong> {availability.reason}
        </div>
      )}

      <p className="vadd-meta">
        <strong>Contact / channel:</strong> {record.contactChannel}
        {telHref && (
          <>
            {' '}
            <a className="vadd-helpline-pill" href={telHref}>
              {record.helpline}
            </a>
          </>
        )}
      </p>

      {Array.isArray(record.guidanceNotes) && record.guidanceNotes.length > 0 && (
        <ul className="vadd-notes-list">
          {record.guidanceNotes.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      )}

      {Array.isArray(record.sourceIds) && record.sourceIds.length > 0 && (
        <ul className="vadd-source-list">
          {record.sourceIds.map((sid) => {
            const src = sourcesById.get(sid);
            if (!src) return null;
            const href = safeHttpUrl(src.url);
            return (
              <li key={sid}>
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {src.title}
                  </a>
                ) : (
                  src.title
                )}{' '}
                <span className="vadd-meta">({src.authority})</span>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}

export default function VeterinaryAccessDiseaseDirectory() {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('directory');
  const [stateId, setStateId] = useState('all');
  const [districtId, setDistrictId] = useState('all');
  const [recordType, setRecordType] = useState('all');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [includeBroader, setIncludeBroader] = useState(true);
  const [includeDemo, setIncludeDemo] = useState(false);
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [isOnline, setIsOnline] = useState(
    () => (typeof navigator === 'undefined' ? true : navigator.onLine),
  );
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    loadOfflineSnapshot(getSafeStorage()),
  );
  const [feedback, setFeedback] = useState('');
  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const sourcesById = useMemo(() => new Map(SOURCES.map((s) => [s.id, s])), []);
  const authoritiesById = useMemo(() => new Map(AUTHORITIES.map((a) => [a.id, a])), []);
  const districtsById = useMemo(() => new Map(DISTRICTS.map((d) => [d.id, d])), []);

  const allRecords = useMemo(
    () => (includeDemo ? [...OFFICIAL_RECORDS, ...DEMO_SCENARIO_RECORDS] : OFFICIAL_RECORDS),
    [includeDemo],
  );

  const districtOptions = useMemo(() => {
    if (stateId === 'all' || stateId === 'national') return DISTRICTS;
    return DISTRICTS.filter((d) => d.stateId === stateId);
  }, [stateId]);

  const filteredDirectory = useMemo(
    () =>
      filterRecords(
        allRecords,
        {
          stateId,
          districtId,
          includeBroaderJurisdictions: includeBroader,
          recordType,
          availabilityFilter,
          includeDemo,
          query,
        },
        sourcesById,
        districtsById,
        REFERENCE_DATE,
      ),
    [
      allRecords,
      stateId,
      districtId,
      includeBroader,
      recordType,
      availabilityFilter,
      includeDemo,
      query,
      sourcesById,
      districtsById,
    ],
  );

  const { emergency: emergencyRecords, routine: routineRecords } = useMemo(
    () => separateCareTracks(allRecords),
    [allRecords],
  );

  const filteredEmergency = useMemo(
    () =>
      filterRecords(
        emergencyRecords,
        {
          stateId,
          districtId,
          includeBroaderJurisdictions: includeBroader,
          careTrack: 'emergency',
          includeDemo,
          query,
        },
        sourcesById,
        districtsById,
        REFERENCE_DATE,
      ),
    [emergencyRecords, stateId, districtId, includeBroader, includeDemo, query, sourcesById, districtsById],
  );

  const filteredRoutine = useMemo(
    () =>
      filterRecords(
        routineRecords,
        {
          stateId,
          districtId,
          includeBroaderJurisdictions: includeBroader,
          careTrack: 'routine',
          includeDemo,
          query,
        },
        sourcesById,
        districtsById,
        REFERENCE_DATE,
      ),
    [routineRecords, stateId, districtId, includeBroader, includeDemo, query, sourcesById, districtsById],
  );

  const overlaps = useMemo(
    () => detectJurisdictionOverlaps(allRecords, districtId, authoritiesById, districtsById),
    [allRecords, districtId, authoritiesById, districtsById],
  );

  const confirmedCount = useMemo(
    () => filteredDirectory.filter((item) => item.availability.isConfirmed).length,
    [filteredDirectory],
  );
  const closedCount = useMemo(
    () => filteredDirectory.filter((item) => isClosedRecord(item.record)).length,
    [filteredDirectory],
  );

  const offlineSnapshot = useMemo(
    () => savedSnapshot || buildOfflineContactSnapshot(OFFICIAL_RECORDS, sourcesById, REFERENCE_DATE),
    [savedSnapshot, sourcesById],
  );

  const glossaryMatches = useMemo(() => searchGlossary(glossaryQuery), [glossaryQuery]);

  const handleStateChange = (nextState) => {
    setStateId(nextState);
    if (nextState !== 'all' && districtId !== 'all') {
      const dist = districtsById.get(districtId);
      if (dist && dist.stateId !== nextState) {
        setDistrictId('all');
      }
    }
  };

  const handleResetFilters = () => {
    setStateId('all');
    setDistrictId('all');
    setRecordType('all');
    setAvailabilityFilter('all');
    setQuery('');
    setIncludeBroader(true);
    setFeedback('Filters reset.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TAB_IDS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleSaveOffline = () => {
    const fresh = buildOfflineContactSnapshot(OFFICIAL_RECORDS, sourcesById, REFERENCE_DATE);
    const ok = saveOfflineSnapshot(getSafeStorage(), fresh);
    if (ok) {
      setSavedSnapshot(fresh);
      setFeedback(`Offline contact snapshot saved (${fresh.entries.length} official entries).`);
    } else {
      setFeedback('Could not save offline cache in this browser; download or print the sheet instead.');
    }
  };

  const handleClearOffline = () => {
    clearOfflineSnapshot(getSafeStorage());
    setSavedSnapshot(null);
    setFeedback('Saved offline cache cleared. Showing bundled verified snapshot.');
  };

  const handleCopyOffline = async () => {
    const text = formatOfflineContactsText(offlineSnapshot);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        setFeedback('Offline contact card copied to clipboard.');
        return;
      } catch {
        setFeedback('Clipboard access unavailable; use Download text card instead.');
        return;
      }
    }
    setFeedback('Clipboard unavailable in this environment; use Download text card instead.');
  };

  const handleDownloadTxt = () => {
    const ok = triggerDownload(
      formatOfflineContactsText(offlineSnapshot),
      'veterinary-offline-contacts.txt',
      'text/plain;charset=utf-8',
    );
    setFeedback(ok ? 'Downloaded veterinary-offline-contacts.txt.' : 'Download unavailable.');
  };

  const handleDownloadCsv = () => {
    const ok = triggerDownload(
      formatOfflineContactsCsv(offlineSnapshot),
      'veterinary-offline-contacts.csv',
      'text/csv;charset=utf-8',
    );
    setFeedback(ok ? 'Downloaded formula-safe CSV contact sheet.' : 'Download unavailable.');
  };

  const helplineTel = safeTelHref(OFFICIAL_HELPLINE_CODE);

  return (
    <main className="vadd-root" lang={lang}>
      <div className="vadd-container">
        <header>
          <div className="vadd-header-row">
            <div className="vadd-header-copy">
              <h1 className="vadd-title">{t(lang, 'pageTitle')}</h1>
              <p className="vadd-subtitle">{t(lang, 'pageSubtitle')}</p>
            </div>
            <div className="vadd-lang-box">
              <label htmlFor="vadd-language-select">{t(lang, 'languageLabel')}</label>
              <select
                id="vadd-language-select"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeLabel} ({l.label})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="vadd-callout vadd-callout--danger" role="note">
            <strong>{t(lang, 'emergencyBannerTitle')}:</strong> {t(lang, 'emergencyBannerBody')}
          </div>

          <div className="vadd-callout vadd-callout--info">
            {t(lang, 'availabilityRuleNote')}
          </div>

          <div className="vadd-status-bar">
            <span className={`vadd-badge ${isOnline ? 'vadd-badge--success' : 'vadd-badge--warning'}`}>
              {isOnline ? t(lang, 'offlineOnline') : t(lang, 'offlineOffline')}
            </span>
            {helplineTel && (
              <a className="vadd-helpline-pill" href={helplineTel}>
                {OFFICIAL_HELPLINE_CODE}
              </a>
            )}
            <span className="vadd-meta">{t(lang, 'offlineHelplineNote')}</span>
          </div>
        </header>

        <section className="vadd-summary-strip" aria-label="Directory summary">
          <div className="vadd-stat-card">
            <span className="vadd-stat-value">{confirmedCount}</span>
            <span className="vadd-stat-label">{t(lang, 'confirmedCount')}</span>
          </div>
          <div className="vadd-stat-card">
            <span className="vadd-stat-value">{closedCount}</span>
            <span className="vadd-stat-label">{t(lang, 'closedCount')}</span>
          </div>
          <div className="vadd-stat-card">
            <span className="vadd-stat-value">{overlaps.length}</span>
            <span className="vadd-stat-label">{t(lang, 'overlapCount')}</span>
          </div>
          <div className="vadd-stat-card">
            <span className="vadd-stat-value">{VACCINATION_PROGRAMMES.length}</span>
            <span className="vadd-stat-label">National vaccine protocols</span>
          </div>
        </section>

        <nav className="vadd-tablist" role="tablist" aria-label="Veterinary directory views">
          {TAB_IDS.map((id, idx) => {
            const labelKey =
              id === 'directory'
                ? 'tabDirectory'
                : id === 'emergency'
                  ? 'tabEmergency'
                  : id === 'routine'
                    ? 'tabRoutine'
                    : 'tabOffline';
            return (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`vadd-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                aria-controls={`vadd-panel-${id}`}
                tabIndex={activeTab === id ? 0 : -1}
                className={`vadd-tab ${id === 'emergency' ? 'vadd-tab--emergency' : ''} ${
                  activeTab === id ? 'is-active' : ''
                }`}
                onClick={() => setActiveTab(id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {t(lang, labelKey)}
              </button>
            );
          })}
        </nav>

        <div className="vadd-meta" role="status" aria-live="polite">
          {feedback}
        </div>

        {(activeTab === 'directory' || activeTab === 'emergency' || activeTab === 'routine') && (
          <section className="vadd-filters" aria-label="Directory filters">
            <div className="vadd-filter-grid">
              <div className="vadd-field">
                <label htmlFor="vadd-state">{t(lang, 'filterState')}</label>
                <select
                  id="vadd-state"
                  value={stateId}
                  onChange={(e) => handleStateChange(e.target.value)}
                >
                  <option value="all">{t(lang, 'allStates')}</option>
                  {STATES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="vadd-field">
                <label htmlFor="vadd-district">{t(lang, 'filterDistrict')}</label>
                <select
                  id="vadd-district"
                  value={districtId}
                  onChange={(e) => setDistrictId(e.target.value)}
                >
                  <option value="all">{t(lang, 'allDistricts')}</option>
                  {districtOptions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
              {activeTab === 'directory' && (
                <>
                  <div className="vadd-field">
                    <label htmlFor="vadd-type">{t(lang, 'filterRecordType')}</label>
                    <select
                      id="vadd-type"
                      value={recordType}
                      onChange={(e) => setRecordType(e.target.value)}
                    >
                      <option value="all">{t(lang, 'allTypes')}</option>
                      <option value="facility">Veterinary hospital / dispensary</option>
                      <option value="mobile_unit">Mobile veterinary unit (1962)</option>
                      <option value="disease_reporting">Disease reporting channel</option>
                      <option value="portal">State department portal</option>
                    </select>
                  </div>
                  <div className="vadd-field">
                    <label htmlFor="vadd-status">{t(lang, 'filterAvailability')}</label>
                    <select
                      id="vadd-status"
                      value={availabilityFilter}
                      onChange={(e) => setAvailabilityFilter(e.target.value)}
                    >
                      <option value="all">{t(lang, 'allStatuses')}</option>
                      <option value="officially_confirmed">{t(lang, 'statusConfirmed')}</option>
                      <option value="unconfirmed">{t(lang, 'statusUnconfirmed')}</option>
                      <option value="stale_or_unavailable">{t(lang, 'statusStale')}</option>
                      <option value="closed">{t(lang, 'statusTempClosed')} / {t(lang, 'statusPermClosed')}</option>
                    </select>
                  </div>
                </>
              )}
              <div className="vadd-field">
                <label htmlFor="vadd-search">{t(lang, 'filterSearch')}</label>
                <input
                  id="vadd-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="1962, FMD, बर्ड फ्लू, Kollam..."
                />
              </div>
            </div>
            <div className="vadd-toggle-row">
              <label>
                <input
                  type="checkbox"
                  checked={includeBroader}
                  onChange={(e) => setIncludeBroader(e.target.checked)}
                />
                {t(lang, 'includeBroader')}
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={includeDemo}
                  onChange={(e) => setIncludeDemo(e.target.checked)}
                />
                {t(lang, 'includeDemo')}
              </label>
              <button type="button" className="vadd-btn" onClick={handleResetFilters}>
                {t(lang, 'resetFilters')}
              </button>
            </div>
          </section>
        )}

        {overlaps.length > 0 && activeTab !== 'offline' && (
          <section className="vadd-callout vadd-callout--warning" aria-label={t(lang, 'overlapTitle')}>
            <strong>
              {t(lang, 'overlapTitle')} ({overlaps.length}):
            </strong>
            <ul className="vadd-notes-list">
              {overlaps.map((ov) => (
                <li key={ov.districtId}>
                  <strong>{ov.districtLabel}</strong> — {ov.authorityNames.join(' · ')}.{' '}
                  {ov.precedenceNote}
                </li>
              ))}
            </ul>
          </section>
        )}

        {activeTab === 'directory' && (
          <section
            id="vadd-panel-directory"
            role="tabpanel"
            aria-labelledby="vadd-tab-directory"
            className="vadd-panel"
          >
            <h2>
              {t(lang, 'tabDirectory')} ({filteredDirectory.length})
            </h2>
            {filteredDirectory.length === 0 ? (
              <p className="vadd-meta">{t(lang, 'noMatches')}</p>
            ) : (
              <div className="vadd-card-list">
                {filteredDirectory.map((item) => (
                  <RecordCard
                    key={item.record.id}
                    item={item}
                    lang={lang}
                    allRecords={allRecords}
                    sourcesById={sourcesById}
                    authoritiesById={authoritiesById}
                    districtsById={districtsById}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'emergency' && (
          <section
            id="vadd-panel-emergency"
            role="tabpanel"
            aria-labelledby="vadd-tab-emergency"
            className="vadd-panel"
          >
            <h2>{t(lang, 'tabEmergency')}</h2>
            <p className="vadd-subtitle">
              Strictly for sudden livestock deaths, suspected notifiable/zoonotic diseases (such as
              avian influenza), containment zone notices, and urgent animal emergencies. Routine OPD
              appointments are kept separate under the Routine tab.
            </p>
            <div className="vadd-steps-grid">
              {EMERGENCY_REPORTING_STEPS.map((step) => (
                <article key={step.id} className="vadd-step-card">
                  <h3>{step.title}</h3>
                  <p className="vadd-meta">{step.detail}</p>
                </article>
              ))}
            </div>
            <h3>Emergency & Disease Reporting Channels ({filteredEmergency.length})</h3>
            {filteredEmergency.length === 0 ? (
              <p className="vadd-meta">{t(lang, 'noMatches')}</p>
            ) : (
              <div className="vadd-card-list">
                {filteredEmergency.map((item) => (
                  <RecordCard
                    key={item.record.id}
                    item={item}
                    lang={lang}
                    allRecords={allRecords}
                    sourcesById={sourcesById}
                    authoritiesById={authoritiesById}
                    districtsById={districtsById}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'routine' && (
          <section
            id="vadd-panel-routine"
            role="tabpanel"
            aria-labelledby="vadd-tab-routine"
            className="vadd-panel"
          >
            <h2>{t(lang, 'tabRoutine')}</h2>
            <p className="vadd-subtitle">
              Non-urgent OPD visits, health & vaccination certificates, and national DAHD / LHDCP /
              NADCP livestock immunization schedules. Do NOT use routine channels to report active
              outbreaks.
            </p>
            <ol className="vadd-notes-list">
              {ROUTINE_APPOINTMENT_STEPS.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>

            <h3>Public Livestock Vaccination Programmes</h3>
            <div className="vadd-table-wrap">
              <table className="vadd-table">
                <thead>
                  <tr>
                    <th>Disease</th>
                    <th>Programme</th>
                    <th>Species</th>
                    <th>Schedule</th>
                    <th>Local availability note</th>
                  </tr>
                </thead>
                <tbody>
                  {VACCINATION_PROGRAMMES.map((v) => (
                    <tr key={v.id}>
                      <td><strong>{v.diseaseName}</strong></td>
                      <td>{v.programme}</td>
                      <td>{v.species.join(', ')}</td>
                      <td>{v.doseSchedule}</td>
                      <td>{v.localAvailabilityNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3>Routine Facilities & Certification References ({filteredRoutine.length})</h3>
            {filteredRoutine.length === 0 ? (
              <p className="vadd-meta">{t(lang, 'noMatches')}</p>
            ) : (
              <div className="vadd-card-list">
                {filteredRoutine.map((item) => (
                  <RecordCard
                    key={item.record.id}
                    item={item}
                    lang={lang}
                    allRecords={allRecords}
                    sourcesById={sourcesById}
                    authoritiesById={authoritiesById}
                    districtsById={districtsById}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'offline' && (
          <section
            id="vadd-panel-offline"
            role="tabpanel"
            aria-labelledby="vadd-tab-offline"
            className="vadd-panel"
          >
            <h2>{t(lang, 'tabOffline')}</h2>
            <p className="vadd-subtitle">{offlineSnapshot.disclaimer}</p>
            <div className="vadd-actions">
              <button type="button" className="vadd-btn vadd-btn--primary" onClick={handleSaveOffline}>
                {t(lang, 'saveOffline')}
              </button>
              <button type="button" className="vadd-btn" onClick={handleCopyOffline}>
                {t(lang, 'copyOffline')}
              </button>
              <button type="button" className="vadd-btn" onClick={handleDownloadTxt}>
                {t(lang, 'downloadTxt')}
              </button>
              <button type="button" className="vadd-btn" onClick={handleDownloadCsv}>
                {t(lang, 'downloadCsv')}
              </button>
              <button
                type="button"
                className="vadd-btn"
                onClick={() => typeof window !== 'undefined' && window.print?.()}
              >
                {t(lang, 'printPage')}
              </button>
              {savedSnapshot && (
                <button type="button" className="vadd-btn" onClick={handleClearOffline}>
                  {t(lang, 'clearOffline')}
                </button>
              )}
            </div>

            <div className="vadd-table-wrap">
              <table className="vadd-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Facility / Channel</th>
                    <th>Track</th>
                    <th>Availability</th>
                    <th>Helpline / Contact</th>
                    <th>Verified</th>
                  </tr>
                </thead>
                <tbody>
                  {offlineSnapshot.entries.map((entry) => (
                    <tr key={entry.id}>
                      <td>{entry.code}</td>
                      <td>
                        <strong>{entry.name}</strong>
                        {entry.officialUrl && (
                          <div className="vadd-meta">{entry.officialUrl}</div>
                        )}
                      </td>
                      <td>{entry.careTrack}</td>
                      <td>{entry.availabilityState}</td>
                      <td>
                        {entry.helpline ? `${entry.helpline} · ` : ''}
                        {entry.contactChannel}
                      </td>
                      <td>{entry.lastVerifiedDate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3>{t(lang, 'glossaryTitle')}</h3>
            <div className="vadd-field">
              <label htmlFor="vadd-glossary-search">Filter multilingual terms</label>
              <input
                id="vadd-glossary-search"
                type="search"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder="FMD, टीकाकरण, बर्ड फ्लू, கோமாரி, പക്ഷിപ്പനി..."
              />
            </div>
            <div className="vadd-table-wrap">
              <table className="vadd-table">
                <thead>
                  <tr>
                    <th>English</th>
                    <th lang="hi">हिन्दी</th>
                    <th lang="mr">मराठी</th>
                    <th lang="ta">தமிழ்</th>
                    <th lang="ml">മലയാളം</th>
                    <th>Meaning</th>
                  </tr>
                </thead>
                <tbody>
                  {glossaryMatches.map((term) => (
                    <tr key={term.id}>
                      <td><strong>{term.en}</strong></td>
                      <td lang="hi">{term.hi}</td>
                      <td lang="mr">{term.mr}</td>
                      <td lang="ta">{term.ta}</td>
                      <td lang="ml">{term.ml}</td>
                      <td>{term.meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
