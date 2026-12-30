import { useMemo, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DIRECTORY_META,
  DISTRICTS,
  EMERGENCY_REPORTING_CHANNELS,
  OFFLINE_CONTACTS,
  OFFICIAL_SOURCES,
  ROUTINE_GUIDANCE_CHANNELS,
  STATES,
  VACCINATION_PROGRAMS,
  VETERINARY_FACILITIES,
} from './catalog.js';
import {
  buildDirectorySummary,
  buildOfflineContactCard,
  detectJurisdictionOverlaps,
  evaluateAvailability,
  filterChannels,
  filterFacilities,
  filterVaccinations,
  getClosedFallback,
  safeExternalUrl,
  safePhoneHref,
} from './engine.js';
import {
  GLOSSARY_TERMS,
  SPECIES_LABELS,
  SUPPORTED_LANGUAGES,
  getSpeciesLabel,
  getUiText,
} from './i18n.js';
import './workspace.css';

const DEFAULT_FILTERS = {
  stateId: 'all',
  districtId: 'all',
  species: 'all',
  availability: 'all',
  excludeClosed: false,
  query: '',
};

const TAB_ORDER = [
  'emergency',
  'directory',
  'routine',
  'vaccination',
  'offline',
  'glossary',
];

function SourceLinks({ sourceIds = [], sourceMap, label }) {
  const validSources = sourceIds
    .map((id) => sourceMap.get(id))
    .filter((s) => s && safeExternalUrl(s.url));

  if (validSources.length === 0) return null;
  return (
    <div className="vld-meta">
      <strong>{label}: </strong>
      {validSources.map((src, idx) => (
        <span key={src.id}>
          {idx > 0 ? ' · ' : ''}
          <a
            href={safeExternalUrl(src.url)}
            target="_blank"
            rel="noopener noreferrer"
            className="vld-link"
          >
            {src.title}
          </a>
        </span>
      ))}
    </div>
  );
}

export default function VeterinaryLivestockDirectory({
  facilities = VETERINARY_FACILITIES,
  emergencyChannels = EMERGENCY_REPORTING_CHANNELS,
  routineChannels = ROUTINE_GUIDANCE_CHANNELS,
  vaccinationPrograms = VACCINATION_PROGRAMS,
  offlineContacts = OFFLINE_CONTACTS,
  sources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
}) {
  const [language, setLanguage] = useState('en');
  const [activeTab, setActiveTab] = useState('emergency');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [copiedOffline, setCopiedOffline] = useState(false);

  const t = useMemo(() => getUiText(language), [language]);
  const sourceMap = useMemo(
    () => new Map(sources.map((s) => [s.id, s])),
    [sources],
  );
  const districtMap = useMemo(
    () => new Map(DISTRICTS.map((d) => [d.id, d.name])),
    [],
  );
  const stateMap = useMemo(
    () => new Map(STATES.map((s) => [s.id, s.name])),
    [],
  );

  const availableDistricts = useMemo(() => {
    if (filters.stateId === 'all') return DISTRICTS;
    return DISTRICTS.filter((d) => d.stateId === filters.stateId);
  }, [filters.stateId]);

  const summary = useMemo(
    () =>
      buildDirectorySummary({
        facilities,
        emergencyChannels,
        routineChannels,
        vaccinationPrograms,
        sources,
        referenceDate,
      }),
    [facilities, emergencyChannels, routineChannels, vaccinationPrograms, sources, referenceDate],
  );

  const filteredFacilities = useMemo(
    () => filterFacilities(facilities, filters, { sources, referenceDate }),
    [facilities, filters, sources, referenceDate],
  );

  const filteredEmergency = useMemo(
    () =>
      filterChannels(emergencyChannels, filters, {
        includeNational: true,
        sources,
        referenceDate,
      }),
    [emergencyChannels, filters, sources, referenceDate],
  );

  const filteredRoutine = useMemo(
    () =>
      filterChannels(routineChannels, filters, {
        includeNational: true,
        sources,
        referenceDate,
      }),
    [routineChannels, filters, sources, referenceDate],
  );

  const filteredVaccines = useMemo(
    () => filterVaccinations(vaccinationPrograms, filters),
    [vaccinationPrograms, filters],
  );

  const activeOverlaps = useMemo(
    () =>
      detectJurisdictionOverlaps(
        facilities.filter(
          (f) => filters.stateId === 'all' || f.stateId === filters.stateId,
        ),
        filters.districtId,
      ),
    [facilities, filters.stateId, filters.districtId],
  );

  const offlineCard = useMemo(
    () =>
      buildOfflineContactCard({
        districtId: filters.districtId,
        language,
        contacts: offlineContacts,
        facilities,
        sources,
        referenceDate,
      }),
    [filters.districtId, language, offlineContacts, facilities, sources, referenceDate],
  );

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return GLOSSARY_TERMS;
    return GLOSSARY_TERMS.filter((term) =>
      `${term.en} ${term.hi} ${term.mr} ${term.meaning}`.toLowerCase().includes(q),
    );
  }, [glossaryQuery]);

  const handleStateChange = (stateId) => {
    setFilters((prev) => ({
      ...prev,
      stateId,
      districtId: 'all',
    }));
  };

  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  const handleCopyOffline = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(offlineCard.plainText);
      }
      setCopiedOffline(true);
      setTimeout(() => setCopiedOffline(false), 2500);
    } catch {
      setCopiedOffline(false);
    }
  };

  const handleDownloadOffline = () => {
    const blob = new Blob([offlineCard.plainText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `veterinary-offline-contacts-${filters.districtId || 'all'}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const renderAvailabilityBox = (record) => {
    const ev = evaluateAvailability(record, { sources, referenceDate });
    if (ev.isClosed) {
      const fallback = getClosedFallback(record, facilities, { sources, referenceDate });
      return (
        <div className="vld-box vld-box--closed" role="alert">
          <strong>{t.closed.heading}</strong>
          <div>
            <strong>{t.closed.reasonLabel}:</strong> {ev.reason}
          </div>
          <div>{t.closed.suppressedNote}</div>
          <div>
            <strong>{t.closed.fallbackLabel}:</strong>{' '}
            {fallback ? fallback.name : t.closed.noFallbackLabel}
          </div>
        </div>
      );
    }

    if (ev.showConfirmedAvailability) {
      return (
        <div className="vld-box vld-box--confirmed">
          <strong>{t.availability.confirmedLabel}:</strong> {ev.confirmedAvailabilityText}
          <div className="vld-meta">
            {t.availability.confirmationRefLabel}: <code>{ev.confirmationRef}</code> ·{' '}
            {t.availability.lastVerifiedLabel}: {record.lastVerifiedAt}
          </div>
        </div>
      );
    }

    return (
      <div className="vld-box vld-box--suppressed">
        <strong>{t.availability.suppressedHeading}</strong>
        <div>{t.status[ev.statusCode] || t.status.unconfirmed}</div>
        <div className="vld-meta">{ev.reason}</div>
      </div>
    );
  };

  const officialEmergency = filteredEmergency.filter((c) => c.layer === 'official_public');
  const broadcasterEmergency = filteredEmergency.filter(
    (c) => c.layer === 'broadcaster_report',
  );
  const archivedEmergency = filteredEmergency.filter(
    (c) => c.layer === 'archived_official',
  );

  return (
    <div className="vld-root" data-language={language}>
      <div className="vld-container">
        <div className="vld-lang-bar" role="group" aria-label={t.languageLabel}>
          <span className="vld-meta">{t.languageLabel}:</span>
          {SUPPORTED_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              className={`vld-lang-btn${language === lang.code ? ' vld-lang-btn--active' : ''}`}
              aria-pressed={language === lang.code}
              onClick={() => setLanguage(lang.code)}
            >
              {lang.nativeLabel}
            </button>
          ))}
        </div>

        <StandardPageHeader
          eyebrow={t.eyebrow}
          title={t.title}
          subtitle={t.subtitle}
          align="left"
          maxWidth="880px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: t.title },
          ]}
        />

        <div className="vld-callout vld-callout--info" role="note">
          <strong>{t.disclaimerTitle}:</strong> {t.disclaimerBody}
        </div>

        <div className="vld-summary-strip" aria-label="Directory summary">
          <div className="vld-stat-card">
            <span className="vld-stat-value">{summary.confirmedAvailable}</span>
            <span className="vld-stat-label">{t.stats.confirmed}</span>
          </div>
          <div className="vld-stat-card">
            <span className="vld-stat-value">{summary.closedCount}</span>
            <span className="vld-stat-label">{t.stats.closed}</span>
          </div>
          <div className="vld-stat-card">
            <span className="vld-stat-value">{summary.overlappingDistricts}</span>
            <span className="vld-stat-label">{t.stats.overlaps}</span>
          </div>
          <div className="vld-stat-card">
            <span className="vld-stat-value">{summary.emergencyChannelCount}</span>
            <span className="vld-stat-label">{t.stats.emergency}</span>
          </div>
          <div className="vld-stat-card">
            <span className="vld-stat-value">{summary.routineChannelCount}</span>
            <span className="vld-stat-label">{t.stats.routine}</span>
          </div>
          <div className="vld-stat-card">
            <span className="vld-stat-value">{summary.vaccinationCount}</span>
            <span className="vld-stat-label">{t.stats.vaccines}</span>
          </div>
        </div>

        <section className="vld-filters" aria-label={t.filters.heading}>
          <h2>{t.filters.heading}</h2>
          <div className="vld-filter-grid">
            <div className="vld-field">
              <label htmlFor="vld-state-filter">{t.filters.state}</label>
              <select
                id="vld-state-filter"
                value={filters.stateId}
                onChange={(e) => handleStateChange(e.target.value)}
              >
                <option value="all">{t.filters.allStates}</option>
                {STATES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="vld-field">
              <label htmlFor="vld-district-filter">{t.filters.district}</label>
              <select
                id="vld-district-filter"
                value={filters.districtId}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, districtId: e.target.value }))
                }
              >
                <option value="all">{t.filters.allDistricts}</option>
                {availableDistricts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="vld-field">
              <label htmlFor="vld-species-filter">{t.filters.species}</label>
              <select
                id="vld-species-filter"
                value={filters.species}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, species: e.target.value }))
                }
              >
                <option value="all">{t.filters.allSpecies}</option>
                {Object.keys(SPECIES_LABELS).map((sid) => (
                  <option key={sid} value={sid}>
                    {getSpeciesLabel(sid, language)}
                  </option>
                ))}
              </select>
            </div>

            <div className="vld-field">
              <label htmlFor="vld-availability-filter">{t.filters.availability}</label>
              <select
                id="vld-availability-filter"
                value={filters.availability}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, availability: e.target.value }))
                }
              >
                <option value="all">{t.filters.availabilityAll}</option>
                <option value="confirmed_only">{t.filters.availabilityConfirmed}</option>
                <option value="closed_only">{t.filters.availabilityClosed}</option>
                <option value="unconfirmed_or_stale">{t.filters.availabilityUnconfirmed}</option>
                <option value="overlapping_only">{t.filters.availabilityOverlap}</option>
              </select>
            </div>

            <div className="vld-field">
              <label htmlFor="vld-search-filter">{t.filters.search}</label>
              <input
                id="vld-search-filter"
                type="search"
                value={filters.query}
                placeholder={t.filters.searchPlaceholder}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, query: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="vld-filter-actions">
            <label className="vld-checkbox">
              <input
                type="checkbox"
                checked={filters.excludeClosed}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, excludeClosed: e.target.checked }))
                }
              />
              <span>{t.filters.excludeClosed}</span>
            </label>
            <button type="button" className="vld-btn" onClick={resetFilters}>
              {t.filters.reset}
            </button>
          </div>
        </section>

        {filters.districtId !== 'all' && activeOverlaps.length > 0 && (
          <section className="vld-callout vld-callout--overlap" aria-label={t.overlap.heading}>
            <strong>
              {t.overlap.heading}: {activeOverlaps[0].districtName}
            </strong>
            <p className="vld-meta" style={{ marginTop: '0.25rem' }}>
              {t.overlap.summary}
            </p>
            <ul className="vld-list">
              <li>
                <strong>{t.overlap.primaryLabel}:</strong>{' '}
                {activeOverlaps[0].primaryAuthority?.name} (
                {activeOverlaps[0].primaryAuthority?.scope})
              </li>
              {activeOverlaps[0].secondaryAuthorities.map((auth) => (
                <li key={auth.id}>
                  <strong>{t.overlap.secondaryLabel}:</strong> {auth.name} ({auth.scope})
                </li>
              ))}
              <li>
                <strong>{t.overlap.emergencyRouteLabel}:</strong>{' '}
                {activeOverlaps[0].emergencyRoutingNote}
              </li>
              <li>
                <strong>{t.overlap.routineRouteLabel}:</strong>{' '}
                {activeOverlaps[0].routineRoutingNote}
              </li>
            </ul>
          </section>
        )}

        <div className="vld-tabs" role="tablist" aria-label="Directory sections">
          {TAB_ORDER.map((tabId) => (
            <button
              key={tabId}
              id={`vld-tab-${tabId}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tabId}
              aria-controls={`vld-panel-${tabId}`}
              className={`vld-tab${tabId === 'emergency' ? ' vld-tab--emergency' : ''}${activeTab === tabId ? ' vld-tab--active' : ''}`}
              onClick={() => setActiveTab(tabId)}
            >
              {t.tabs[tabId]}
            </button>
          ))}
        </div>

        {activeTab === 'emergency' && (
          <section
            id="vld-panel-emergency"
            role="tabpanel"
            aria-labelledby="vld-tab-emergency"
          >
            <div className="vld-callout vld-callout--danger" role="alert">
              <strong>{t.lanes.emergencyBannerTitle}</strong>
              <div>{t.lanes.emergencyBannerBody}</div>
            </div>

            {filteredEmergency.length === 0 ? (
              <EmptyState
                title={t.emptyTitle}
                message={t.emptyMessage}
                actionLabel={t.filters.reset}
                onAction={resetFilters}
              />
            ) : (
              <>
                <h2 className="vld-section-heading">{t.lanes.officialLayerHeading}</h2>
                <div className="vld-grid">
                  {officialEmergency.map((channel) => {
                    const ev = evaluateAvailability(channel, { sources, referenceDate });
                    const telHref = safePhoneHref(channel.offlinePhone);
                    return (
                      <article key={channel.id} className="vld-card vld-card--emergency">
                        <div className="vld-badge-row">
                          <span className="vld-badge vld-badge--danger">{channel.channelKind}</span>
                          <span
                            className={`vld-badge ${ev.showConfirmedAvailability ? 'vld-badge--confirmed' : 'vld-badge--unconfirmed'}`}
                          >
                            {t.status[ev.statusCode] || t.status.unconfirmed}
                          </span>
                        </div>
                        <h3>{channel.title}</h3>
                        <p className="vld-meta">
                          {channel.authorityName} ·{' '}
                          {districtMap.get(channel.districtId) || channel.districtId}
                        </p>
                        {renderAvailabilityBox(channel)}
                        <p className="vld-meta">{channel.reportingInstructions}</p>
                        {telHref && (
                          <div>
                            <a href={telHref} className="vld-phone-pill">
                              {channel.offlinePhone}
                            </a>
                          </div>
                        )}
                        <SourceLinks
                          sourceIds={channel.sourceIds}
                          sourceMap={sourceMap}
                          label={t.availability.sourceLabel}
                        />
                      </article>
                    );
                  })}
                </div>

                {broadcasterEmergency.length > 0 && (
                  <>
                    <h2 className="vld-section-heading">{t.lanes.broadcasterLayerHeading}</h2>
                    <div className="vld-grid">
                      {broadcasterEmergency.map((channel) => (
                        <article key={channel.id} className="vld-card">
                          <div className="vld-badge-row">
                            <span className="vld-badge vld-badge--unconfirmed">
                              {channel.channelKind}
                            </span>
                          </div>
                          <h3>{channel.title}</h3>
                          {renderAvailabilityBox(channel)}
                          <p className="vld-meta">{channel.reportingInstructions}</p>
                          <SourceLinks
                            sourceIds={channel.sourceIds}
                            sourceMap={sourceMap}
                            label={t.availability.sourceLabel}
                          />
                        </article>
                      ))}
                    </div>
                  </>
                )}

                {archivedEmergency.length > 0 && (
                  <>
                    <h2 className="vld-section-heading">{t.lanes.archiveLayerHeading}</h2>
                    <div className="vld-grid">
                      {archivedEmergency.map((channel) => (
                        <article key={channel.id} className="vld-card">
                          <div className="vld-badge-row">
                            <span className="vld-badge vld-badge--neutral">
                              {t.status.archived}
                            </span>
                          </div>
                          <h3>{channel.title}</h3>
                          {renderAvailabilityBox(channel)}
                          <p className="vld-meta">{channel.reportingInstructions}</p>
                          <SourceLinks
                            sourceIds={channel.sourceIds}
                            sourceMap={sourceMap}
                            label={t.availability.sourceLabel}
                          />
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </section>
        )}

        {activeTab === 'directory' && (
          <section
            id="vld-panel-directory"
            role="tabpanel"
            aria-labelledby="vld-tab-directory"
          >
            {filteredFacilities.length === 0 ? (
              <EmptyState
                title={t.emptyTitle}
                message={t.emptyMessage}
                actionLabel={t.filters.reset}
                onAction={resetFilters}
              />
            ) : (
              <div className="vld-grid">
                {filteredFacilities.map((facility) => {
                  const ev = evaluateAvailability(facility, { sources, referenceDate });
                  return (
                    <article
                      key={facility.id}
                      className={`vld-card${ev.isClosed ? ' vld-card--closed' : facility.careLane === 'emergency_reporting' ? ' vld-card--emergency' : ' vld-card--routine'}`}
                    >
                      <div className="vld-badge-row">
                        <span
                          className={`vld-badge ${ev.isClosed ? 'vld-badge--closed' : ev.showConfirmedAvailability ? 'vld-badge--confirmed' : 'vld-badge--unconfirmed'}`}
                        >
                          {t.status[ev.statusCode] || t.status.unconfirmed}
                        </span>
                        <span
                          className={`vld-badge ${facility.careLane === 'emergency_reporting' ? 'vld-badge--danger' : 'vld-badge--neutral'}`}
                        >
                          {facility.careLane === 'emergency_reporting'
                            ? t.tabs.emergency
                            : t.tabs.routine}
                        </span>
                        {facility.overlappingJurisdiction && (
                          <span className="vld-badge vld-badge--overlap">{t.overlap.badge}</span>
                        )}
                        <span className="vld-badge vld-badge--neutral">
                          {facility.dataKind === 'illustrative_demo'
                            ? t.demoBadge
                            : t.officialBadge}
                        </span>
                      </div>

                      <h3>{facility.name}</h3>
                      <p className="vld-meta">
                        {stateMap.get(facility.stateId) || facility.stateId} ·{' '}
                        {districtMap.get(facility.districtId) || facility.districtId}
                      </p>
                      <p className="vld-meta">
                        <strong>Authority:</strong> {facility.authorityName}
                      </p>

                      {renderAvailabilityBox(facility)}

                      {facility.overlappingJurisdiction && (
                        <div className="vld-box vld-box--overlap">
                          <strong>{t.overlap.heading}</strong>
                          <ul className="vld-list">
                            {facility.jurisdictionAuthorities.map((auth) => (
                              <li key={auth.id}>
                                <strong>{auth.role}:</strong> {auth.name} — {auth.scope}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <p className="vld-meta">
                        <strong>{t.filters.species}:</strong>{' '}
                        {facility.speciesSupported
                          .map((sid) => getSpeciesLabel(sid, language))
                          .join(', ')}
                      </p>
                      <p className="vld-meta">{facility.publishedContact}</p>
                      <SourceLinks
                        sourceIds={facility.sourceIds}
                        sourceMap={sourceMap}
                        label={t.availability.sourceLabel}
                      />
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'routine' && (
          <section
            id="vld-panel-routine"
            role="tabpanel"
            aria-labelledby="vld-tab-routine"
          >
            <div className="vld-callout vld-callout--info">
              <strong>{t.lanes.routineBannerTitle}</strong>
              <div>{t.lanes.routineBannerBody}</div>
            </div>

            {filteredRoutine.length === 0 ? (
              <EmptyState
                title={t.emptyTitle}
                message={t.emptyMessage}
                actionLabel={t.filters.reset}
                onAction={resetFilters}
              />
            ) : (
              <div className="vld-grid">
                {filteredRoutine.map((channel) => {
                  const ev = evaluateAvailability(channel, { sources, referenceDate });
                  return (
                    <article key={channel.id} className="vld-card vld-card--routine">
                      <div className="vld-badge-row">
                        <span className="vld-badge vld-badge--neutral">{channel.channelKind}</span>
                        <span
                          className={`vld-badge ${ev.showConfirmedAvailability ? 'vld-badge--confirmed' : 'vld-badge--unconfirmed'}`}
                        >
                          {t.status[ev.statusCode] || t.status.unconfirmed}
                        </span>
                      </div>
                      <h3>{channel.title}</h3>
                      <p className="vld-meta">
                        {channel.authorityName} ·{' '}
                        {districtMap.get(channel.districtId) || channel.districtId}
                      </p>
                      {renderAvailabilityBox(channel)}
                      <ul className="vld-list">
                        {(channel.guidanceSteps || []).map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ul>
                      <SourceLinks
                        sourceIds={channel.sourceIds}
                        sourceMap={sourceMap}
                        label={t.availability.sourceLabel}
                      />
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'vaccination' && (
          <section
            id="vld-panel-vaccination"
            role="tabpanel"
            aria-labelledby="vld-tab-vaccination"
          >
            {filteredVaccines.length === 0 ? (
              <EmptyState
                title={t.emptyTitle}
                message={t.emptyMessage}
                actionLabel={t.filters.reset}
                onAction={resetFilters}
              />
            ) : (
              <div className="vld-grid">
                {filteredVaccines.map((vax) => (
                  <article key={vax.id} className="vld-card vld-card--routine">
                    <div className="vld-badge-row">
                      <span className="vld-badge vld-badge--neutral">{vax.programme}</span>
                      <span
                        className={`vld-badge ${vax.availabilityStatus === 'officially_confirmed' ? 'vld-badge--confirmed' : 'vld-badge--unconfirmed'}`}
                      >
                        {t.status[vax.availabilityStatus] || t.status.unconfirmed}
                      </span>
                    </div>
                    <h3>{vax.diseaseName}</h3>
                    <p className="vld-meta">
                      <strong>{t.filters.species}:</strong>{' '}
                      {vax.speciesSupported
                        .map((sid) => getSpeciesLabel(sid, language))
                        .join(', ')}
                    </p>
                    <p className="vld-meta">
                      <strong>Target age:</strong> {vax.targetAge}
                    </p>
                    <p className="vld-meta">
                      <strong>Schedule:</strong> {vax.scheduleSummary}
                    </p>
                    <p className="vld-meta">
                      <strong>Local camp check:</strong> {vax.localCampNote}
                    </p>
                    <SourceLinks
                      sourceIds={vax.sourceIds}
                      sourceMap={sourceMap}
                      label={t.availability.sourceLabel}
                    />
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'offline' && (
          <section
            id="vld-panel-offline"
            role="tabpanel"
            aria-labelledby="vld-tab-offline"
          >
            <h2 className="vld-section-heading">{t.offline.heading}</h2>
            <p className="vld-meta">{t.offline.subtitle}</p>
            <div className="vld-actions-row">
              <button
                type="button"
                className="vld-btn vld-btn--primary"
                onClick={handleCopyOffline}
              >
                {copiedOffline ? t.offline.copiedBtn : t.offline.copyBtn}
              </button>
              <button type="button" className="vld-btn" onClick={handleDownloadOffline}>
                {t.offline.downloadBtn}
              </button>
              <button
                type="button"
                className="vld-btn"
                onClick={() => window?.print?.()}
              >
                {t.offline.printBtn}
              </button>
            </div>

            <h3 className="vld-section-heading">{t.offline.emergencySection}</h3>
            <div className="vld-grid">
              {offlineCard.emergencyContacts.map((c) => {
                const telHref = safePhoneHref(c.phone);
                return (
                  <article key={c.id} className="vld-card vld-card--emergency">
                    <h3>{c.title}</h3>
                    {telHref ? (
                      <a href={telHref} className="vld-phone-pill">
                        {c.phone}
                      </a>
                    ) : (
                      <p className="vld-meta">{t.offline.noVerifiedPhone}</p>
                    )}
                    <p className="vld-meta">{c.note}</p>
                    <SourceLinks
                      sourceIds={c.sourceIds}
                      sourceMap={sourceMap}
                      label={t.availability.sourceLabel}
                    />
                  </article>
                );
              })}
            </div>

            <h3 className="vld-section-heading">{t.offline.routineSection}</h3>
            <div className="vld-grid">
              {offlineCard.routineContacts.map((c) => (
                <article key={c.id} className="vld-card vld-card--routine">
                  <h3>{c.title}</h3>
                  <p className="vld-meta">{c.note}</p>
                  <SourceLinks
                    sourceIds={c.sourceIds}
                    sourceMap={sourceMap}
                    label={t.availability.sourceLabel}
                  />
                </article>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'glossary' && (
          <section
            id="vld-panel-glossary"
            role="tabpanel"
            aria-labelledby="vld-tab-glossary"
          >
            <h2 className="vld-section-heading">{t.glossary.heading}</h2>
            <div className="vld-field" style={{ maxWidth: '380px', marginBottom: '0.75rem' }}>
              <label htmlFor="vld-glossary-search">{t.glossary.searchLabel}</label>
              <input
                id="vld-glossary-search"
                type="search"
                value={glossaryQuery}
                placeholder={t.glossary.searchPlaceholder}
                onChange={(e) => setGlossaryQuery(e.target.value)}
              />
            </div>

            <div className="vld-table-wrap">
              <table className="vld-table">
                <thead>
                  <tr>
                    <th>{t.glossary.colEnglish}</th>
                    <th>{t.glossary.colHindi}</th>
                    <th>{t.glossary.colMarathi}</th>
                    <th>{t.glossary.colMeaning}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredGlossary.map((term) => (
                    <tr key={term.id}>
                      <td>{term.en}</td>
                      <td>{term.hi}</td>
                      <td>{term.mr}</td>
                      <td>{term.meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
