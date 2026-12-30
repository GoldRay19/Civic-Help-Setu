import { useEffect, useMemo, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  SUPPORTED_LANGUAGES,
  normalizeLanguage,
} from '../../utils/languagePreference.js';
import {
  getCurrentActor,
  subscribeActor,
} from '../../services/accessControl.js';
import {
  DATA_KIND_LABELS,
  DEPARTMENT_LABELS,
  DEPARTMENT_STATUS_LABELS,
  DIRECTORY_META,
  EMERGENCY_CHANNELS,
  FACILITY_PROFILES,
  FACILITY_TYPE_LABELS,
  I18N_STRINGS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildPrintableChecklist,
  decorateFacility,
  evaluateSourceFreshness,
  findReferralAlternatives,
  formatReadableTimestamp,
  mergePublishedUpdates,
  searchFacilities,
} from './engine.js';
import {
  detectSensitiveHealthContent,
  safeEmergencyTelHref,
  safeOfficialUrl,
} from './privacy.js';
import {
  DEPARTMENT_IDS,
  DEPARTMENT_STATUSES,
} from './schema.js';
import {
  loadContinuityState,
  saveContinuityState,
} from './storage.js';
import {
  approvePendingDraft,
  checkContinuityPublisherPermission,
  createPendingUpdateDraft,
  publishVerifiedServiceUpdate,
  readAuditEvents,
  recordInformationGap,
  recordReferralLog,
  resolveInformationGap,
  returnPendingDraft,
} from './workflow.js';
import './workspace.css';

const DEFAULT_FILTERS = {
  query: '',
  serviceId: 'all',
  stateId: 'all',
  districtId: 'all',
  statusFilter: 'all',
};

function badgeClassForStatus(status) {
  if (status === 'operational') return 'phcn-badge phcn-badge--operational';
  if (status === 'reduced') return 'phcn-badge phcn-badge--reduced';
  if (status === 'suspended') return 'phcn-badge phcn-badge--suspended';
  return 'phcn-badge phcn-badge--incomplete';
}

export default function PublicHealthFacilityContinuityNavigator({
  initialFacilities = FACILITY_PROFILES,
  initialSources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
  referenceTimestamp = DIRECTORY_META.referenceTimestamp,
  initialLanguage = 'en',
}) {
  const [language, setLanguage] = useState(() => normalizeLanguage(initialLanguage));
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [activeTab, setActiveTab] = useState('search');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedOriginId, setSelectedOriginId] = useState(initialFacilities[0]?.id || '');
  const [altServiceId, setAltServiceId] = useState('opd');
  const [checklistFacilityId, setChecklistFacilityId] = useState(initialFacilities[0]?.id || '');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [storeInfo, setStoreInfo] = useState(() => loadContinuityState());
  const workflowState = storeInfo.state;

  const [actor, setActor] = useState(() => getCurrentActor());
  useEffect(() => subscribeActor(() => setActor(getCurrentActor())), []);

  // Forms
  const [gapForm, setGapForm] = useState({
    facilityId: initialFacilities[0]?.id || '',
    serviceId: 'diagnostics',
    locality: initialFacilities[0]?.locality || '',
    reason: '',
  });
  const [referralForm, setReferralForm] = useState({
    originFacilityId: initialFacilities[0]?.id || '',
    targetFacilityId: initialFacilities[1]?.id || '',
    serviceId: 'opd',
    locality: initialFacilities[0]?.locality || '',
    note: '',
  });
  const [draftForm, setDraftForm] = useState({
    facilityId: initialFacilities[0]?.id || '',
    departmentId: 'opd',
    status: 'reduced',
    hours: '',
    sourceUrl: 'https://arogya.maharashtra.gov.in/',
    note: '',
  });
  const [publishForm, setPublishForm] = useState({
    facilityId: initialFacilities[0]?.id || '',
    departmentId: 'opd',
    status: 'operational',
    hours: '08:30–13:30 IST (Mon–Sat)',
    sourceUrl: 'https://arogya.maharashtra.gov.in/',
    sourceLabel: 'Maharashtra Public Health Department bulletin',
    verifiedAt: referenceTimestamp,
    note: '',
  });

  const t = I18N_STRINGS[language] || I18N_STRINGS.en;

  const mergedFacilities = useMemo(
    () => mergePublishedUpdates(initialFacilities, workflowState.publications),
    [initialFacilities, workflowState.publications],
  );

  const freshnessOptions = useMemo(
    () => ({
      sources: initialSources,
      referenceDate,
      referenceTimestamp,
      staleAfterHours: DIRECTORY_META.noticeStaleAfterHours,
    }),
    [initialSources, referenceDate, referenceTimestamp],
  );

  const filteredFacilities = useMemo(
    () => searchFacilities(mergedFacilities, filters, freshnessOptions),
    [mergedFacilities, filters, freshnessOptions],
  );

  const districtOptions = useMemo(() => {
    if (filters.stateId === 'all') {
      return STATE_PROFILES.flatMap((state) =>
        state.districts.map((district) => ({ ...district, stateName: state.name })),
      );
    }
    const found = STATE_PROFILES.find((s) => s.id === filters.stateId);
    return found ? found.districts.map((d) => ({ ...d, stateName: found.name })) : [];
  }, [filters.stateId]);

  const referralRouting = useMemo(
    () =>
      findReferralAlternatives(mergedFacilities, {
        originFacilityId: selectedOriginId,
        serviceId: altServiceId,
        ...freshnessOptions,
      }),
    [mergedFacilities, selectedOriginId, altServiceId, freshnessOptions],
  );

  const checklistFacility = useMemo(() => {
    const raw =
      mergedFacilities.find((f) => f.id === checklistFacilityId) || mergedFacilities[0] || null;
    return raw ? decorateFacility(raw, freshnessOptions) : null;
  }, [mergedFacilities, checklistFacilityId, freshnessOptions]);

  const checklistAlternatives = useMemo(() => {
    if (!checklistFacility) return [];
    const suspendedDept = Object.entries(checklistFacility.departments || {}).find(
      ([, dept]) => dept.status === 'suspended' || dept.status === 'reduced',
    )?.[0] || 'opd';
    return findReferralAlternatives(mergedFacilities, {
      originFacilityId: checklistFacility.id,
      serviceId: suspendedDept,
      ...freshnessOptions,
    }).alternatives;
  }, [checklistFacility, mergedFacilities, freshnessOptions]);

  const printableText = useMemo(
    () => buildPrintableChecklist(checklistFacility, checklistAlternatives, { referenceTimestamp }),
    [checklistFacility, checklistAlternatives, referenceTimestamp],
  );

  const canPublishGlobal = checkContinuityPublisherPermission({ actor }) === 'ok';
  const auditRead = useMemo(() => readAuditEvents(workflowState, { actor }), [workflowState, actor]);

  function persistNextState(nextState, message, type = 'ok') {
    const saved = saveContinuityState(nextState);
    setStoreInfo({
      state: nextState,
      storageMode: saved.storageMode,
      error: saved.error,
    });
    setFeedback({ type, message });
  }

  function updateFilter(key, value) {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'stateId') next.districtId = 'all';
      return next;
    });
  }

  function handleGapSubmit(event) {
    event.preventDefault();
    const check = detectSensitiveHealthContent(gapForm.reason);
    const result = recordInformationGap(workflowState, {
      ...gapForm,
      reason: check.redacted,
    }, { now: referenceTimestamp });
    if (!result.ok) {
      setFeedback({ type: 'error', message: result.errors.join(' ') });
      return;
    }
    const suffix = check.changed
      ? ' Sensitive personal or medical phrasing was redacted before saving.'
      : '';
    persistNextState(result.state, `Information gap logged locally.${suffix}`);
    setGapForm((prev) => ({ ...prev, reason: '' }));
  }

  function handleReferralSubmit(event) {
    event.preventDefault();
    const check = detectSensitiveHealthContent(referralForm.note);
    const target = mergedFacilities.find((f) => f.id === referralForm.targetFacilityId);
    const result = recordReferralLog(
      workflowState,
      {
        ...referralForm,
        note: check.redacted,
        targetStatus: target?.departments?.[referralForm.serviceId]?.status || 'unknown',
      },
      { now: referenceTimestamp },
    );
    if (!result.ok) {
      setFeedback({ type: 'error', message: result.errors.join(' ') });
      return;
    }
    const suffix = check.changed
      ? ' Sensitive details were redacted before saving.'
      : '';
    persistNextState(result.state, `Referral route logged without patient details.${suffix}`);
    setReferralForm((prev) => ({ ...prev, note: '' }));
  }

  function handleDraftSubmit(event) {
    event.preventDefault();
    const check = detectSensitiveHealthContent(draftForm.note);
    const result = createPendingUpdateDraft(
      workflowState,
      { ...draftForm, note: check.redacted },
      { facilities: mergedFacilities, now: referenceTimestamp },
    );
    if (!result.ok) {
      setFeedback({ type: 'error', message: result.errors.join(' ') });
      return;
    }
    persistNextState(
      result.state,
      'Draft submitted as pending review. It is not published as verified until an authorised reviewer approves it.',
    );
    setDraftForm((prev) => ({ ...prev, note: '' }));
  }

  function handlePublishSubmit(event) {
    event.preventDefault();
    const check = detectSensitiveHealthContent(publishForm.note);
    const result = publishVerifiedServiceUpdate(
      workflowState,
      { ...publishForm, note: check.redacted },
      {
        actor,
        facilities: mergedFacilities,
        sources: initialSources,
        referenceTimestamp,
        now: referenceTimestamp,
      },
    );
    if (!result.ok) {
      setFeedback({ type: 'error', message: result.errors.join(' ') });
      return;
    }
    persistNextState(result.state, 'Verified facility status published in this local preview.');
    setPublishForm((prev) => ({ ...prev, note: '' }));
  }

  function handleApproveDraft(draftId) {
    const result = approvePendingDraft(workflowState, draftId, {
      actor,
      facilities: mergedFacilities,
      sources: initialSources,
      referenceTimestamp,
      now: referenceTimestamp,
    });
    if (!result.ok) {
      setFeedback({ type: 'error', message: result.errors.join(' ') });
      return;
    }
    persistNextState(result.state, 'Pending draft approved and published as verified status.');
  }

  function handleReturnDraft(draftId) {
    const result = returnPendingDraft(
      workflowState,
      draftId,
      'Needs updated official notice URL and verification timestamp.',
      { actor, facilities: mergedFacilities, now: referenceTimestamp },
    );
    if (!result.ok) {
      setFeedback({ type: 'error', message: result.errors.join(' ') });
      return;
    }
    persistNextState(result.state, 'Draft returned for correction.', 'ok');
  }

  function handleResolveGap(gapId) {
    const result = resolveInformationGap(workflowState, gapId, {
      actor,
      facilities: mergedFacilities,
      now: referenceTimestamp,
    });
    if (!result.ok) {
      setFeedback({ type: 'error', message: result.errors.join(' ') });
      return;
    }
    persistNextState(result.state, 'Information gap marked resolved.');
  }

  function handlePrint() {
    setActiveTab('checklist');
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  return (
    <div
      className={`phcn-root${lowBandwidth ? ' phcn-root--low-bandwidth' : ''}`}
      data-low-bandwidth={lowBandwidth ? 'true' : 'false'}
      lang={language}
    >
      <div className="phcn-container">
        <StandardPageHeader
          eyebrow="Public Health Service Continuity"
          badgeText="Illustrative Local Preview • No Patient Records"
          badgeType="warning"
          title={t.pageTitle}
          subtitle={t.pageSubtitle}
          align="left"
          maxWidth="840px"
          className="phcn-no-print"
        />

        <div className="phcn-callout phcn-callout--danger" role="alert">
          <strong>{t.emergencyHeading}</strong>
          <p style={{ margin: '0.35rem 0 0' }}>{t.emergencyBody}</p>
          <div className="phcn-emergency-links">
            {EMERGENCY_CHANNELS.slice(0, 4).map((channel) => {
              const href = safeEmergencyTelHref(channel.number);
              return href ? (
                <a
                  key={channel.id}
                  href={href}
                  className="phcn-btn phcn-btn--danger"
                >
                  Call {channel.number} — {channel.name}
                </a>
              ) : null;
            })}
          </div>
        </div>

        <div className="phcn-toolbar phcn-no-print" role="region" aria-label="Accessibility and language controls">
          <div className="phcn-toolbar-group">
            <label htmlFor="phcn-language-select" style={{ fontWeight: 600, fontSize: '0.9rem' }}>
              {t.languageLabel}:
            </label>
            <select
              id="phcn-language-select"
              className="phcn-select"
              style={{ width: 'auto' }}
              value={language}
              onChange={(event) => setLanguage(normalizeLanguage(event.target.value))}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.native} ({lang.label})
                </option>
              ))}
            </select>
            <button
              type="button"
              className="phcn-btn"
              aria-pressed={lowBandwidth}
              onClick={() => setLowBandwidth((prev) => !prev)}
            >
              {lowBandwidth ? t.lowBandwidthOn : t.lowBandwidthOff}
            </button>
          </div>
          <div className="phcn-toolbar-group">
            <button type="button" className="phcn-btn phcn-btn--primary" onClick={handlePrint}>
              {t.printChecklist}
            </button>
          </div>
        </div>

        <p className="phcn-meta phcn-no-print">
          <strong>{t.privacyNote}</strong> Storage mode: <code>{storeInfo.storageMode}</code>.
          Reference time: {formatReadableTimestamp(referenceTimestamp)}.
        </p>

        {(feedback.message || storeInfo.error) && (
          <div
            className={`phcn-callout${feedback.type === 'error' ? ' phcn-callout--danger' : ' phcn-callout--warning'}`}
            role="status"
            aria-live="polite"
          >
            {feedback.message || storeInfo.error}
          </div>
        )}

        <div className="phcn-tabs phcn-no-print" role="tablist" aria-label="Navigator sections">
          {Object.entries(t.tabs).map(([tabId, label]) => (
            <button
              key={tabId}
              id={`phcn-tab-${tabId}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tabId}
              aria-controls={`phcn-panel-${tabId}`}
              className="phcn-tab"
              onClick={() => setActiveTab(tabId)}
            >
              {label}
            </button>
          ))}
        </div>

        <main>
          {activeTab === 'search' && (
            <section
              id="phcn-panel-search"
              role="tabpanel"
              aria-labelledby="phcn-tab-search"
            >
              <div className="phcn-filter-grid">
                <label className="phcn-field">
                  <span>Search</span>
                  <input
                    type="search"
                    className="phcn-input"
                    placeholder={t.searchPlaceholder}
                    value={filters.query}
                    onChange={(event) => updateFilter('query', event.target.value)}
                  />
                </label>
                <label className="phcn-field">
                  <span>{t.serviceLabel}</span>
                  <select
                    className="phcn-select"
                    value={filters.serviceId}
                    onChange={(event) => {
                      updateFilter('serviceId', event.target.value);
                      if (event.target.value !== 'all') setAltServiceId(event.target.value);
                    }}
                  >
                    <option value="all">All services</option>
                    {DEPARTMENT_IDS.map((deptId) => (
                      <option key={deptId} value={deptId}>
                        {DEPARTMENT_LABELS[deptId]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="phcn-field">
                  <span>{t.stateLabel}</span>
                  <select
                    className="phcn-select"
                    value={filters.stateId}
                    onChange={(event) => updateFilter('stateId', event.target.value)}
                  >
                    <option value="all">All states</option>
                    {STATE_PROFILES.map((state) => (
                      <option key={state.id} value={state.id}>
                        {state.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="phcn-field">
                  <span>{t.districtLabel}</span>
                  <select
                    className="phcn-select"
                    value={filters.districtId}
                    onChange={(event) => updateFilter('districtId', event.target.value)}
                  >
                    <option value="all">All districts</option>
                    {districtOptions.map((district) => (
                      <option key={district.id} value={district.id}>
                        {district.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="phcn-field">
                  <span>{t.statusFilterLabel}</span>
                  <select
                    className="phcn-select"
                    value={filters.statusFilter}
                    onChange={(event) => updateFilter('statusFilter', event.target.value)}
                  >
                    <option value="all">All records</option>
                    <option value="disrupted">With disruption / reduced</option>
                    <option value="operational">Operational only</option>
                    <option value="incomplete">Information incomplete</option>
                    <option value="stale">Stale (&gt;48h)</option>
                  </select>
                </label>
              </div>

              {filteredFacilities.length === 0 ? (
                <EmptyState
                  title="No matching facilities found"
                  description="Clear filters or try another locality, service, or facility name. For urgent guidance call 104, 108, or 112."
                  action={
                    <button
                      type="button"
                      className="phcn-btn"
                      onClick={() => setFilters(DEFAULT_FILTERS)}
                    >
                      Reset filters
                    </button>
                  }
                />
              ) : (
                <div className="phcn-grid">
                  {filteredFacilities.map((facility) => (
                    <article key={facility.id} className="phcn-card">
                      <div>
                        <h3>{facility.name}</h3>
                        <p className="phcn-meta">
                          {FACILITY_TYPE_LABELS[facility.facilityType] || facility.facilityType} •{' '}
                          {facility.locality}, {facility.districtId} ({facility.pincode})
                        </p>
                      </div>
                      <div className="phcn-badge-row">
                        <span className="phcn-badge">
                          {DATA_KIND_LABELS[facility.dataKind]}
                        </span>
                        {facility.hasStaleNotice && (
                          <span className="phcn-badge phcn-badge--stale">
                            Stale (&gt;48h)
                          </span>
                        )}
                        {facility.hasIncompleteInfo && (
                          <span className="phcn-badge phcn-badge--incomplete">
                            Info incomplete
                          </span>
                        )}
                        {facility.hasConflict && (
                          <span className="phcn-badge phcn-badge--conflict">
                            Conflicting notice
                          </span>
                        )}
                      </div>

                      <p className="phcn-meta">
                        <strong>Hours:</strong> {facility.operatingHours}
                      </p>
                      <p className="phcn-meta">
                        <strong>Source:</strong>{' '}
                        {facility.sourceUrl ? (
                          <a href={facility.sourceUrl} target="_blank" rel="noopener noreferrer">
                            {facility.sourceLabel}
                          </a>
                        ) : (
                          facility.sourceLabel
                        )}{' '}
                        • <strong>Last verified:</strong>{' '}
                        {formatReadableTimestamp(facility.lastVerifiedAt)} ({facility.freshness.label})
                      </p>

                      {facility.disruptions.map((dis) => (
                        <div
                          key={dis.id}
                          className={`phcn-callout${dis.freshness.isStale || dis.conflicting ? ' phcn-callout--warning' : ' phcn-callout--danger'}`}
                          style={{ margin: '0.25rem 0' }}
                        >
                          <strong>{dis.title}</strong>
                          <p style={{ margin: '0.25rem 0', fontSize: '0.85rem' }}>{dis.summary}</p>
                          <p className="phcn-meta">
                            Source: {dis.sourceLabel} • Verified:{' '}
                            {formatReadableTimestamp(dis.lastVerifiedAt)} ({dis.freshness.label})
                          </p>
                          {dis.freshness.isStale && (
                            <p className="phcn-meta"><strong>{t.staleWarning}</strong></p>
                          )}
                          {dis.linkStatus === 'broken' && (
                            <p className="phcn-meta">
                              <strong>Broken official link detected — verify via parent portal or call 104.</strong>
                            </p>
                          )}
                        </div>
                      ))}

                      <table className="phcn-dept-table">
                        <thead>
                          <tr>
                            <th>Service</th>
                            <th>Status</th>
                            <th>Hours &amp; Note</th>
                          </tr>
                        </thead>
                        <tbody>
                          {DEPARTMENT_IDS.map((deptId) => {
                            const dept = facility.departments?.[deptId];
                            if (!dept) return null;
                            return (
                              <tr key={deptId}>
                                <td>{DEPARTMENT_LABELS[deptId]}</td>
                                <td>
                                  <span className={badgeClassForStatus(dept.status)}>
                                    {DEPARTMENT_STATUS_LABELS[dept.status]}
                                  </span>
                                </td>
                                <td>
                                  <div>{dept.hours}</div>
                                  <div className="phcn-meta">{dept.note}</div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>

                      <div className="phcn-toolbar-group phcn-no-print">
                        <button
                          type="button"
                          className="phcn-btn"
                          onClick={() => {
                            setSelectedOriginId(facility.id);
                            setChecklistFacilityId(facility.id);
                          }}
                        >
                          Show alternatives from here
                        </button>
                        <button
                          type="button"
                          className="phcn-btn"
                          onClick={() => {
                            setChecklistFacilityId(facility.id);
                            setActiveTab('checklist');
                          }}
                        >
                          Open checklist
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              <section className="phcn-card" style={{ marginTop: '1.25rem' }} aria-labelledby="phcn-alt-heading">
                <h2 id="phcn-alt-heading" style={{ margin: 0 }}>{t.alternativesHeading}</h2>
                <div className="phcn-form-grid">
                  <label className="phcn-field">
                    <span>Origin facility (for location-based alternatives)</span>
                    <select
                      className="phcn-select"
                      value={selectedOriginId}
                      onChange={(event) => setSelectedOriginId(event.target.value)}
                    >
                      {mergedFacilities.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} ({f.locality}, {f.districtId})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="phcn-field">
                    <span>Needed service</span>
                    <select
                      className="phcn-select"
                      value={altServiceId}
                      onChange={(event) => setAltServiceId(event.target.value)}
                    >
                      {DEPARTMENT_IDS.map((deptId) => (
                        <option key={deptId} value={deptId}>
                          {DEPARTMENT_LABELS[deptId]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div
                  className={`phcn-callout${referralRouting.infoCompleteness === 'complete' ? '' : ' phcn-callout--warning'}`}
                >
                  <strong>Status: {referralRouting.infoCompleteness.toUpperCase()}</strong> —{' '}
                  {referralRouting.notice}
                  <div className="phcn-meta">{referralRouting.clinicalDisclaimer}</div>
                </div>

                {referralRouting.alternatives.length > 0 && (
                  <div className="phcn-grid">
                    {referralRouting.alternatives.map((alt) => (
                      <article key={alt.facilityId} className="phcn-card">
                        <h4>{alt.facilityName}</h4>
                        <p className="phcn-meta">
                          {alt.locality}
                          {alt.distanceKm !== null ? ` • ~${alt.distanceKm} km away` : ''}
                        </p>
                        <div className="phcn-badge-row">
                          <span className={badgeClassForStatus(alt.status)}>
                            {DEPARTMENT_STATUS_LABELS[alt.status]}
                          </span>
                          {alt.isIncomplete && (
                            <span className="phcn-badge phcn-badge--incomplete">
                              Incomplete
                            </span>
                          )}
                        </div>
                        <p className="phcn-meta"><strong>Hours:</strong> {alt.hours}</p>
                        {alt.uncertaintyNote && (
                          <p className="phcn-meta"><strong>{alt.uncertaintyNote}</strong></p>
                        )}
                        <p className="phcn-meta">
                          <strong>Source:</strong> {alt.sourceLabel} •{' '}
                          <strong>Last verified:</strong> {formatReadableTimestamp(alt.lastVerifiedAt)}
                        </p>
                      </article>
                    ))}
                  </div>
                )}

                {referralRouting.excludedStale.length > 0 && (
                  <div className="phcn-callout phcn-callout--warning">
                    <strong>Withheld due to stale verification (&gt;48h):</strong>
                    <ul style={{ margin: '0.35rem 0 0' }}>
                      {referralRouting.excludedStale.map((item) => (
                        <li key={item.facilityId}>
                          {item.facilityName} ({item.locality}) — {item.reason} (Last verified:{' '}
                          {formatReadableTimestamp(item.lastVerifiedAt)})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            </section>
          )}

          {activeTab === 'tracker' && (
            <section
              id="phcn-panel-tracker"
              role="tabpanel"
              aria-labelledby="phcn-tab-tracker"
              className="phcn-grid"
            >
              <form className="phcn-card" onSubmit={handleReferralSubmit}>
                <h2 style={{ margin: 0 }}>Log Referral Route (Non-PII)</h2>
                <p className="phcn-meta">{t.privacyNote}</p>
                <label className="phcn-field">
                  <span>Origin facility</span>
                  <select
                    className="phcn-select"
                    value={referralForm.originFacilityId}
                    onChange={(event) =>
                      setReferralForm((prev) => ({ ...prev, originFacilityId: event.target.value }))
                    }
                  >
                    {mergedFacilities.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </label>
                <label className="phcn-field">
                  <span>Target alternative facility</span>
                  <select
                    className="phcn-select"
                    value={referralForm.targetFacilityId}
                    onChange={(event) =>
                      setReferralForm((prev) => ({ ...prev, targetFacilityId: event.target.value }))
                    }
                  >
                    {mergedFacilities.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </label>
                <label className="phcn-field">
                  <span>Service category</span>
                  <select
                    className="phcn-select"
                    value={referralForm.serviceId}
                    onChange={(event) =>
                      setReferralForm((prev) => ({ ...prev, serviceId: event.target.value }))
                    }
                  >
                    {DEPARTMENT_IDS.map((deptId) => (
                      <option key={deptId} value={deptId}>{DEPARTMENT_LABELS[deptId]}</option>
                    ))}
                  </select>
                </label>
                <label className="phcn-field">
                  <span>Locality / block (no street address)</span>
                  <input
                    type="text"
                    className="phcn-input"
                    value={referralForm.locality}
                    onChange={(event) =>
                      setReferralForm((prev) => ({ ...prev, locality: event.target.value }))
                    }
                  />
                </label>
                <label className="phcn-field">
                  <span>Routing note (optional, no personal details)</span>
                  <textarea
                    className="phcn-textarea"
                    rows={2}
                    value={referralForm.note}
                    onChange={(event) =>
                      setReferralForm((prev) => ({ ...prev, note: event.target.value }))
                    }
                  />
                </label>
                <button type="submit" className="phcn-btn phcn-btn--primary">
                  Save referral route locally
                </button>
              </form>

              <form className="phcn-card" onSubmit={handleGapSubmit}>
                <h2 style={{ margin: 0 }}>Report Unresolved Information Gap</h2>
                <p className="phcn-meta">{t.privacyNote}</p>
                <label className="phcn-field">
                  <span>Facility</span>
                  <select
                    className="phcn-select"
                    value={gapForm.facilityId}
                    onChange={(event) =>
                      setGapForm((prev) => ({ ...prev, facilityId: event.target.value }))
                    }
                  >
                    {mergedFacilities.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </label>
                <label className="phcn-field">
                  <span>Service category</span>
                  <select
                    className="phcn-select"
                    value={gapForm.serviceId}
                    onChange={(event) =>
                      setGapForm((prev) => ({ ...prev, serviceId: event.target.value }))
                    }
                  >
                    {DEPARTMENT_IDS.map((deptId) => (
                      <option key={deptId} value={deptId}>{DEPARTMENT_LABELS[deptId]}</option>
                    ))}
                  </select>
                </label>
                <label className="phcn-field">
                  <span>Locality / block</span>
                  <input
                    type="text"
                    className="phcn-input"
                    value={gapForm.locality}
                    onChange={(event) =>
                      setGapForm((prev) => ({ ...prev, locality: event.target.value }))
                    }
                  />
                </label>
                <label className="phcn-field">
                  <span>Missing or conflicting service information</span>
                  <textarea
                    className="phcn-textarea"
                    rows={3}
                    placeholder="e.g. Diagnostic counter hours not posted on noticeboard"
                    value={gapForm.reason}
                    onChange={(event) =>
                      setGapForm((prev) => ({ ...prev, reason: event.target.value }))
                    }
                  />
                </label>
                <button type="submit" className="phcn-btn phcn-btn--primary">
                  Log information gap
                </button>
              </form>

              <article className="phcn-card">
                <h3>Tracked Information Gaps ({workflowState.gaps.length})</h3>
                {workflowState.gaps.map((gap) => (
                  <div key={gap.id} className="phcn-callout" style={{ margin: '0.25rem 0' }}>
                    <strong>{DEPARTMENT_LABELS[gap.serviceId] || gap.serviceId}</strong> • {gap.locality}{' '}
                    <span className={gap.status === 'resolved' ? 'phcn-badge phcn-badge--operational' : 'phcn-badge phcn-badge--incomplete'}>
                      {gap.status}
                    </span>
                    <p style={{ margin: '0.25rem 0' }}>{gap.reason}</p>
                    <p className="phcn-meta">Logged: {formatReadableTimestamp(gap.reportedAt)}</p>
                    {gap.status !== 'resolved' && canPublishGlobal && (
                      <button
                        type="button"
                        className="phcn-btn"
                        onClick={() => handleResolveGap(gap.id)}
                      >
                        Mark resolved (Reviewer)
                      </button>
                    )}
                  </div>
                ))}
              </article>

              <article className="phcn-card">
                <h3>Logged Referral Routes ({workflowState.referrals.length})</h3>
                {workflowState.referrals.length === 0 ? (
                  <p className="phcn-meta">No local referral routes logged yet.</p>
                ) : (
                  workflowState.referrals.map((ref) => (
                    <div key={ref.id} className="phcn-callout" style={{ margin: '0.25rem 0' }}>
                      <strong>{DEPARTMENT_LABELS[ref.serviceId] || ref.serviceId}</strong> • {ref.locality}
                      <p className="phcn-meta">
                        From {ref.originFacilityId} → {ref.targetFacilityId} •{' '}
                        {formatReadableTimestamp(ref.loggedAt)}
                      </p>
                      {ref.note && <p style={{ margin: '0.25rem 0' }}>{ref.note}</p>}
                    </div>
                  ))
                )}
              </article>
            </section>
          )}

          {activeTab === 'reviewer' && (
            <section
              id="phcn-panel-reviewer"
              role="tabpanel"
              aria-labelledby="phcn-tab-reviewer"
              className="phcn-grid"
            >
              <div className="phcn-card" style={{ gridColumn: '1 / -1' }}>
                <h2 style={{ margin: 0 }}>Authorised Reviewer Verification &amp; Publishing</h2>
                <p className="phcn-meta">
                  Access status:{' '}
                  <strong>
                    {canPublishGlobal
                      ? 'Authorised reviewer (can verify & publish locally)'
                      : 'Read-only / unverified contributor (publishing requires admin role)'}
                  </strong>
                  . Enforcement happens inside <code>workflow.js</code> via{' '}
                  <code>accessControl.js</code> (<code>healthContinuity.publish</code>).
                </p>
              </div>

              <form className="phcn-card" onSubmit={handleDraftSubmit}>
                <h3>Submit Unverified Draft Update</h3>
                <p className="phcn-meta">
                  Drafts remain <strong>pending_review</strong> and never change verified facility status automatically.
                </p>
                <label className="phcn-field">
                  <span>Facility</span>
                  <select
                    className="phcn-select"
                    value={draftForm.facilityId}
                    onChange={(event) =>
                      setDraftForm((prev) => ({ ...prev, facilityId: event.target.value }))
                    }
                  >
                    {mergedFacilities.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </label>
                <label className="phcn-field">
                  <span>Department</span>
                  <select
                    className="phcn-select"
                    value={draftForm.departmentId}
                    onChange={(event) =>
                      setDraftForm((prev) => ({ ...prev, departmentId: event.target.value }))
                    }
                  >
                    {DEPARTMENT_IDS.map((d) => (
                      <option key={d} value={d}>{DEPARTMENT_LABELS[d]}</option>
                    ))}
                  </select>
                </label>
                <label className="phcn-field">
                  <span>Proposed status</span>
                  <select
                    className="phcn-select"
                    value={draftForm.status}
                    onChange={(event) =>
                      setDraftForm((prev) => ({ ...prev, status: event.target.value }))
                    }
                  >
                    {DEPARTMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>{DEPARTMENT_STATUS_LABELS[s]}</option>
                    ))}
                  </select>
                </label>
                <label className="phcn-field">
                  <span>Observed hours</span>
                  <input
                    type="text"
                    className="phcn-input"
                    value={draftForm.hours}
                    onChange={(event) =>
                      setDraftForm((prev) => ({ ...prev, hours: event.target.value }))
                    }
                  />
                </label>
                <label className="phcn-field">
                  <span>Source URL</span>
                  <input
                    type="url"
                    className="phcn-input"
                    value={draftForm.sourceUrl}
                    onChange={(event) =>
                      setDraftForm((prev) => ({ ...prev, sourceUrl: event.target.value }))
                    }
                  />
                </label>
                <label className="phcn-field">
                  <span>Public service note (no patient details)</span>
                  <textarea
                    className="phcn-textarea"
                    rows={2}
                    value={draftForm.note}
                    onChange={(event) =>
                      setDraftForm((prev) => ({ ...prev, note: event.target.value }))
                    }
                  />
                </label>
                <button type="submit" className="phcn-btn">Submit draft for review</button>
              </form>

              <form className="phcn-card" onSubmit={handlePublishSubmit}>
                <h3>Publish Verified Status (Authorised Role Only)</h3>
                <p className="phcn-meta">
                  Requires <code>healthContinuity.publish</code> role, approved official source URL, and fresh ISO timestamp.
                </p>
                <label className="phcn-field">
                  <span>Facility</span>
                  <select
                    className="phcn-select"
                    value={publishForm.facilityId}
                    onChange={(event) =>
                      setPublishForm((prev) => ({ ...prev, facilityId: event.target.value }))
                    }
                  >
                    {mergedFacilities.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </label>
                <label className="phcn-field">
                  <span>Department</span>
                  <select
                    className="phcn-select"
                    value={publishForm.departmentId}
                    onChange={(event) =>
                      setPublishForm((prev) => ({ ...prev, departmentId: event.target.value }))
                    }
                  >
                    {DEPARTMENT_IDS.map((d) => (
                      <option key={d} value={d}>{DEPARTMENT_LABELS[d]}</option>
                    ))}
                  </select>
                </label>
                <label className="phcn-field">
                  <span>Verified status</span>
                  <select
                    className="phcn-select"
                    value={publishForm.status}
                    onChange={(event) =>
                      setPublishForm((prev) => ({ ...prev, status: event.target.value }))
                    }
                  >
                    {DEPARTMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>{DEPARTMENT_STATUS_LABELS[s]}</option>
                    ))}
                  </select>
                </label>
                <label className="phcn-field">
                  <span>Official source URL</span>
                  <input
                    type="url"
                    className="phcn-input"
                    value={publishForm.sourceUrl}
                    onChange={(event) =>
                      setPublishForm((prev) => ({ ...prev, sourceUrl: event.target.value }))
                    }
                  />
                </label>
                <label className="phcn-field">
                  <span>Verified timestamp (ISO with timezone)</span>
                  <input
                    type="text"
                    className="phcn-input"
                    value={publishForm.verifiedAt}
                    onChange={(event) =>
                      setPublishForm((prev) => ({ ...prev, verifiedAt: event.target.value }))
                    }
                  />
                </label>
                <label className="phcn-field">
                  <span>Public note</span>
                  <textarea
                    className="phcn-textarea"
                    rows={2}
                    value={publishForm.note}
                    onChange={(event) =>
                      setPublishForm((prev) => ({ ...prev, note: event.target.value }))
                    }
                  />
                </label>
                <button
                  type="submit"
                  className="phcn-btn phcn-btn--primary"
                >
                  Publish verified status
                </button>
              </form>

              <article className="phcn-card">
                <h3>Pending Draft Queue ({workflowState.drafts.length})</h3>
                {workflowState.drafts.length === 0 ? (
                  <p className="phcn-meta">No pending drafts queued.</p>
                ) : (
                  workflowState.drafts.map((draft) => (
                    <div key={draft.id} className="phcn-callout" style={{ margin: '0.25rem 0' }}>
                      <strong>{draft.facilityName}</strong> — {DEPARTMENT_LABELS[draft.departmentId]} →{' '}
                      {DEPARTMENT_STATUS_LABELS[draft.status]} ({draft.reviewState})
                      <p className="phcn-meta">{draft.note || 'No note provided'}</p>
                      {draft.reviewState === 'pending_review' && canPublishGlobal && (
                        <div className="phcn-toolbar-group">
                          <button
                            type="button"
                            className="phcn-btn phcn-btn--primary"
                            onClick={() => handleApproveDraft(draft.id)}
                          >
                            Approve &amp; publish
                          </button>
                          <button
                            type="button"
                            className="phcn-btn"
                            onClick={() => handleReturnDraft(draft.id)}
                          >
                            Return for correction
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </article>

              <article className="phcn-card">
                <h3>Publication Audit Log</h3>
                {auditRead.ok ? (
                  auditRead.events.length === 0 ? (
                    <p className="phcn-meta">No reviewer actions recorded yet.</p>
                  ) : (
                    auditRead.events.map((evt) => (
                      <p key={evt.id} className="phcn-meta">
                        <code>{evt.action}</code> • {evt.facilityId} • {formatReadableTimestamp(evt.at)}
                      </p>
                    ))
                  )
                ) : (
                  <p className="phcn-meta">{auditRead.errors[0]}</p>
                )}
              </article>
            </section>
          )}

          {activeTab === 'channels' && (
            <section
              id="phcn-panel-channels"
              role="tabpanel"
              aria-labelledby="phcn-tab-channels"
              className="phcn-grid"
            >
              <article className="phcn-card">
                <h2 style={{ margin: 0 }}>Emergency &amp; Official Helplines</h2>
                {EMERGENCY_CHANNELS.map((ch) => {
                  const telHref = safeEmergencyTelHref(ch.number);
                  const url = safeOfficialUrl(ch.url);
                  return (
                    <div key={ch.id} className="phcn-callout" style={{ margin: '0.25rem 0' }}>
                      <strong>{ch.number} — {ch.name}</strong>
                      <p className="phcn-meta">{ch.description}</p>
                      <div className="phcn-toolbar-group">
                        {telHref && <a href={telHref} className="phcn-link-btn">Call {ch.number}</a>}
                        {url && (
                          <a href={url} target="_blank" rel="noopener noreferrer" className="phcn-link-btn">
                            Official site
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </article>

              <article className="phcn-card">
                <h2 style={{ margin: 0 }}>Official Health Source Registry</h2>
                {initialSources.map((src) => {
                  const freshness = evaluateSourceFreshness(src.lastVerifiedAt, { referenceDate });
                  const url = safeOfficialUrl(src.url);
                  return (
                    <div key={src.id} className="phcn-callout" style={{ margin: '0.25rem 0' }}>
                      <strong>{src.title}</strong>
                      <p className="phcn-meta">
                        {src.owner} • {src.jurisdiction} • Last verified: {src.lastVerifiedAt} ({freshness.label})
                      </p>
                      {url && (
                        <a href={url} target="_blank" rel="noopener noreferrer">
                          {url}
                        </a>
                      )}
                    </div>
                  );
                })}
              </article>
            </section>
          )}

          {activeTab === 'checklist' && (
            <section
              id="phcn-panel-checklist"
              role="tabpanel"
              aria-labelledby="phcn-tab-checklist"
              className="phcn-card"
            >
              <div className="phcn-toolbar-group phcn-no-print">
                <label className="phcn-field" style={{ minWidth: '260px' }}>
                  <span>Facility for printable checklist</span>
                  <select
                    className="phcn-select"
                    value={checklistFacilityId}
                    onChange={(event) => setChecklistFacilityId(event.target.value)}
                  >
                    {mergedFacilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.locality})
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className="phcn-btn phcn-btn--primary" onClick={handlePrint}>
                  {t.printChecklist}
                </button>
              </div>
              <pre className="phcn-pre" data-testid="printable-checklist">
                {printableText}
              </pre>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
