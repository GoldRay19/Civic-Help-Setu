import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ACCESSIBILITY_FEATURES,
  CATALOG_METADATA,
  COMMUNICATION_SUPPORT_FEATURES,
  DOCUMENT_CHECKLIST_GROUPS,
  JURISDICTIONS,
  OFFICIAL_CHANNELS,
  UI_COPY,
  fetchCampDirectorySources,
} from './data';
import {
  buildAccommodationQueryTemplate,
  evaluateJurisdictionAccess,
  filterCamps,
  parseCampRecord,
} from './engine';
import './styles.css';

const TABS = [
  { id: 'directory', copyKey: 'tabDirectory' },
  { id: 'checklist', copyKey: 'tabChecklist' },
  { id: 'channels', copyKey: 'tabChannels' },
  { id: 'query', copyKey: 'tabQuery' },
];

const SUPPORT_STATUS_LABELS = {
  en: {
    available: { text: 'Available', tone: 'ok' },
    limited: { text: 'Limited — confirm', tone: 'warn' },
    'request-ahead': { text: 'Request ahead', tone: 'info' },
    unavailable: { text: 'Not available', tone: 'danger' },
    unknown: { text: 'Confirm before visit', tone: 'warn' },
    unconfirmed: { text: 'Confirm before visit', tone: 'warn' },
  },
  hi: {
    available: { text: 'उपलब्ध', tone: 'ok' },
    limited: { text: 'सीमित — पुष्टि करें', tone: 'warn' },
    'request-ahead': { text: 'पहले अनुरोध करें', tone: 'info' },
    unavailable: { text: 'उपलब्ध नहीं', tone: 'danger' },
    unknown: { text: 'जाने से पहले पुष्टि करें', tone: 'warn' },
    unconfirmed: { text: 'जाने से पहले पुष्टि करें', tone: 'warn' },
  },
};

function getStatusBadge(value, language) {
  const dict = SUPPORT_STATUS_LABELS[language] || SUPPORT_STATUS_LABELS.en;
  return dict[value] || dict.unknown;
}

export default function DisabilityCertificationCampDirectory({
  loader = fetchCampDirectorySources,
  referenceDate = CATALOG_METADATA.referenceDate,
}) {
  const [language, setLanguage] = useState('en');
  const [plainLanguage, setPlainLanguage] = useState(false);
  const [activeTab, setActiveTab] = useState('directory');

  // Async source retrieval states (loading / error / ready)
  const [loadState, setLoadState] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [sources, setSources] = useState([]);
  const [rawCamps, setRawCamps] = useState([]);

  // Filters & district jurisdiction state
  const [stateFilter, setStateFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [authorityTypeFilter, setAuthorityTypeFilter] = useState('all');
  const [dateWindowFilter, setDateWindowFilter] = useState('all');
  const [appointmentModeFilter, setAppointmentModeFilter] = useState('all');
  const [queryText, setQueryText] = useState('');
  const [requireStepFree, setRequireStepFree] = useState(false);
  const [requireAccessibleToilet, setRequireAccessibleToilet] = useState(false);
  const [requireInterpreter, setRequireInterpreter] = useState(false);
  const [requireCaregiverPermitted, setRequireCaregiverPermitted] = useState(false);
  const [includeCancelled, setIncludeCancelled] = useState(true);
  const [includeStale, setIncludeStale] = useState(true);

  // User district selection for jurisdiction checking
  const [userDistrict, setUserDistrict] = useState('');
  const [userState, setUserState] = useState('');

  // Document checklist (React memory only — never persisted)
  const [checkedDocIds, setCheckedDocIds] = useState({});

  // Accommodation query builder state
  const [selectedCampId, setSelectedCampId] = useState('');
  const [requestedSupports, setRequestedSupports] = useState([
    'Step-free entrance / ramp access',
    'Accessible toilet availability',
  ]);
  const [caregiverAccompanying, setCaregiverAccompanying] = useState(false);
  const [representativeAssistance, setRepresentativeAssistance] = useState(false);
  const [preferredCommunication, setPreferredCommunication] = useState('written');
  const [extraNote, setExtraNote] = useState('');
  const [copyFeedback, setCopyFeedback] = useState('');

  // Screen-reader announcement
  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef({});
  const t = UI_COPY[language] || UI_COPY.en;

  const loadData = useCallback(
    async (shouldFail = false) => {
      setLoadState('loading');
      setLoadError('');
      try {
        const result = await loader({ simulateError: shouldFail, delayMs: 0 });
        setSources(Array.isArray(result?.sources) ? result.sources : []);
        setRawCamps(Array.isArray(result?.camps) ? result.camps : []);
        setLoadState('ready');
        setAnnouncement(
          language === 'hi'
            ? `${(result?.camps || []).length} शिविर रिकॉर्ड लोड हुए।`
            : `Loaded ${(result?.camps || []).length} camp records.`,
        );
      } catch (err) {
        setLoadError(err?.message || 'Unable to retrieve camp source registry.');
        setLoadState('error');
        setAnnouncement(t.errorTitle);
      }
    },
    [loader, language, t.errorTitle],
  );

  useEffect(() => {
    loadData(simulateFailure);
  }, [loadData, simulateFailure]);

  const sourcesById = useMemo(() => {
    const map = new Map();
    sources.forEach((src) => map.set(src.id, src));
    return map;
  }, [sources]);

  const parsedCamps = useMemo(
    () =>
      rawCamps
        .map((camp) => parseCampRecord(camp, sourcesById, { referenceDate }))
        .filter(Boolean),
    [rawCamps, sourcesById, referenceDate],
  );

  const staleCount = useMemo(
    () => parsedCamps.filter((c) => c.freshness?.status === 'stale').length,
    [parsedCamps],
  );
  const unavailableCount = useMemo(
    () => parsedCamps.filter((c) => c.freshness?.isUnavailable).length,
    [parsedCamps],
  );

  const availableDistricts = useMemo(() => {
    if (stateFilter === 'all') {
      return JURISDICTIONS.flatMap((j) => j.districts);
    }
    const found = JURISDICTIONS.find((j) => j.state === stateFilter);
    return found ? found.districts : [];
  }, [stateFilter]);

  const filteredCamps = useMemo(
    () =>
      filterCamps(parsedCamps, {
        state: stateFilter,
        district: districtFilter,
        authorityType: authorityTypeFilter,
        dateWindow: dateWindowFilter,
        appointmentMode: appointmentModeFilter,
        requireStepFree,
        requireAccessibleToilet,
        requireInterpreter,
        requireCaregiverPermitted,
        includeCancelled,
        includeStale,
        query: queryText,
      }),
    [
      parsedCamps,
      stateFilter,
      districtFilter,
      authorityTypeFilter,
      dateWindowFilter,
      appointmentModeFilter,
      requireStepFree,
      requireAccessibleToilet,
      requireInterpreter,
      requireCaregiverPermitted,
      includeCancelled,
      includeStale,
      queryText,
    ],
  );

  const activeCampForQuery = useMemo(() => {
    if (selectedCampId) {
      return parsedCamps.find((c) => c.id === selectedCampId) || parsedCamps[0] || null;
    }
    return filteredCamps[0] || parsedCamps[0] || null;
  }, [selectedCampId, parsedCamps, filteredCamps]);

  const queryDraft = useMemo(
    () =>
      buildAccommodationQueryTemplate({
        camp: activeCampForQuery,
        language,
        requestedSupports,
        caregiverAccompanying,
        representativeAssistance,
        preferredCommunication,
        extraNote,
      }),
    [
      activeCampForQuery,
      language,
      requestedSupports,
      caregiverAccompanying,
      representativeAssistance,
      preferredCommunication,
      extraNote,
    ],
  );

  const handleClearFilters = () => {
    setStateFilter('all');
    setDistrictFilter('all');
    setAuthorityTypeFilter('all');
    setDateWindowFilter('all');
    setAppointmentModeFilter('all');
    setQueryText('');
    setRequireStepFree(false);
    setRequireAccessibleToilet(false);
    setRequireInterpreter(false);
    setRequireCaregiverPermitted(false);
    setIncludeCancelled(true);
    setIncludeStale(true);
    setAnnouncement(language === 'hi' ? 'सभी फ़िल्टर हटा दिए गए।' : 'All filters cleared.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  };

  const handleOpenQueryForCamp = (camp) => {
    setSelectedCampId(camp.id);
    const missingPrompts = [
      ...camp.accessibilityGaps.missingVenue.map((g) => `Confirm ${g.label.toLowerCase()}`),
      ...camp.accessibilityGaps.missingCommunication.map((g) => `Confirm ${g.label.toLowerCase()}`),
    ];
    if (missingPrompts.length > 0) {
      setRequestedSupports(missingPrompts);
    }
    setActiveTab('query');
    setAnnouncement(
      language === 'hi'
        ? `${camp.district} शिविर के लिए सुविधा अनुरोध प्रारूप खोला गया।`
        : `Opened accommodation query template for ${camp.district} camp.`,
    );
  };

  const handleToggleSupport = (label) => {
    setRequestedSupports((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label],
    );
  };

  const handleCopyDraft = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(queryDraft.text);
        setCopyFeedback(language === 'hi' ? 'ड्राफ्ट कॉपी हो गया।' : 'Draft copied to clipboard.');
        setAnnouncement(language === 'hi' ? 'ड्राफ्ट कॉपी हो गया।' : 'Accommodation query draft copied.');
      } else {
        setCopyFeedback(
          language === 'hi'
            ? 'क्लिपबोर्ड उपलब्ध नहीं — नीचे के बॉक्स से चुनकर कॉपी करें।'
            : 'Clipboard unavailable — select and copy text from the preview box.',
        );
      }
    } catch {
      setCopyFeedback(
        language === 'hi'
          ? 'कॉपी विफल — नीचे के बॉक्स से मैन्युअल कॉपी करें।'
          : 'Could not copy automatically — select text from the preview box.',
      );
    }
  };

  const totalChecklistItems = useMemo(
    () => DOCUMENT_CHECKLIST_GROUPS.reduce((sum, group) => sum + group.items.length, 0),
    [],
  );
  const completedChecklistCount = Object.values(checkedDocIds).filter(Boolean).length;

  return (
    <div className="dccd-page" lang={language}>
      <a href="#dccd-main-content" className="dccd-skip-link">
        {language === 'hi' ? 'मुख्य सामग्री पर जाएं' : 'Skip to main content'}
      </a>

      <div className="dccd-container">
        <div className="dccd-top-bar">
          <Link to="/learn" className="dccd-back-link">
            ← {t.backLink}
          </Link>

          <div className="dccd-pref-controls">
            <label className="dccd-inline-control">
              <span>{t.languageLabel}:</span>
              <select
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  setAnnouncement(
                    e.target.value === 'hi' ? 'भाषा हिन्दी चुनी गई।' : 'Language set to English.',
                  );
                }}
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </label>

            <label className="dccd-check">
              <input
                type="checkbox"
                checked={plainLanguage}
                onChange={(e) => setPlainLanguage(e.target.checked)}
              />
              <span>{t.plainLanguageLabel}</span>
            </label>
          </div>
        </div>

        <header className="dccd-hero">
          <p className="dccd-kicker">{t.kicker}</p>
          <h1>{t.title}</h1>
          <p className="dccd-lead">{plainLanguage ? t.plainLead : t.lead}</p>
        </header>

        <section
          className="dccd-callout-grid"
          aria-label={language === 'hi' ? 'महत्वपूर्ण सूचनाएं' : 'Important notices'}
        >
          <div className="dccd-callout dccd-callout--warn">
            <h2>{t.sampleBannerTitle}</h2>
            <p>{t.sampleBannerBody}</p>
          </div>
          <div className="dccd-callout dccd-callout--info">
            <h2>{t.distinctionTitle}</h2>
            <p>{plainLanguage ? t.distinctionPlain : t.distinctionBody}</p>
          </div>
          <div className="dccd-callout dccd-callout--privacy">
            <h2>{t.privacyTitle}</h2>
            <p>{t.privacyBody}</p>
          </div>
        </section>

        {loadState === 'ready' && (staleCount > 0 || unavailableCount > 0) && (
          <div className="dccd-alert-stack" role="region" aria-label="Data freshness alerts">
            {staleCount > 0 && (
              <div className="dccd-callout dccd-callout--warn">
                <strong>
                  {t.staleBannerTitle}: {staleCount}
                </strong>
                <p>
                  {language === 'hi'
                    ? 'कुछ शिविर रिकॉर्ड 90 दिनों से अधिक समय पहले सत्यापित किए गए थे। यात्रा से पहले आधिकारिक जिला पोर्टल पर पुनः पुष्टि करें।'
                    : 'Some camp records were last verified more than 90 days ago. Re-verify current details on the linked official district portal before travelling.'}
                </p>
              </div>
            )}
            {unavailableCount > 0 && (
              <div className="dccd-callout dccd-callout--danger">
                <strong>
                  {t.unavailableBannerTitle}: {unavailableCount}
                </strong>
                <p>
                  {language === 'hi'
                    ? 'कुछ आधिकारिक स्रोतों से पिछली जांच में डेटा प्राप्त नहीं हो सका। उन शिविरों की उपलब्धता या सुगम्यता पर बिना सीधी पुष्टि के भरोसा न करें।'
                    : 'Some upstream source endpoints could not be retrieved during the last check. Do not rely on those camp dates or accessibility flags without direct official confirmation.'}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="dccd-sr-only" role="status" aria-live="polite" aria-atomic="true">
          {announcement}
        </div>

        <nav
          className="dccd-tabs"
          role="tablist"
          aria-label={language === 'hi' ? 'निर्देशिका अनुभाग' : 'Directory sections'}
        >
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`dccd-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`dccd-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="dccd-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {t[tab.copyKey]}
            </button>
          ))}
        </nav>

        <main id="dccd-main-content">
          {activeTab === 'directory' && (
            <section
              id="dccd-panel-directory"
              role="tabpanel"
              aria-labelledby="dccd-tab-directory"
            >
              <div className="dccd-filters">
                <div className="dccd-filters-header">
                  <h2>{language === 'hi' ? 'शिविर खोजें और फ़िल्टर करें' : 'Search & Filter Camps'}</h2>
                  <div className="dccd-pref-controls">
                    <label className="dccd-check">
                      <input
                        type="checkbox"
                        checked={simulateFailure}
                        onChange={(e) => setSimulateFailure(e.target.checked)}
                      />
                      <span>{t.simulateFailureLabel}</span>
                    </label>
                    <button type="button" className="dccd-btn dccd-btn--ghost" onClick={handleClearFilters}>
                      {t.clearFilters}
                    </button>
                  </div>
                </div>

                <div className="dccd-filter-grid">
                  <div className="dccd-field">
                    <label htmlFor="dccd-search">
                      {language === 'hi' ? 'खोज (जिला, स्थान, प्राधिकारी)' : 'Search (district, venue, authority)'}
                    </label>
                    <input
                      id="dccd-search"
                      type="search"
                      value={queryText}
                      onChange={(e) => setQueryText(e.target.value)}
                      placeholder={language === 'hi' ? 'जैसे पुणे, लखनऊ, दुभाषिया' : 'e.g. Pune, Lucknow, Tamil'}
                    />
                  </div>

                  <div className="dccd-field">
                    <label htmlFor="dccd-state">
                      {language === 'hi' ? 'राज्य' : 'State'}
                    </label>
                    <select
                      id="dccd-state"
                      value={stateFilter}
                      onChange={(e) => {
                        setStateFilter(e.target.value);
                        setDistrictFilter('all');
                      }}
                    >
                      <option value="all">{language === 'hi' ? 'सभी राज्य' : 'All states'}</option>
                      {JURISDICTIONS.map((j) => (
                        <option key={j.stateCode} value={j.state}>
                          {j.state}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="dccd-field">
                    <label htmlFor="dccd-district">
                      {language === 'hi' ? 'जिला' : 'District'}
                    </label>
                    <select
                      id="dccd-district"
                      value={districtFilter}
                      onChange={(e) => setDistrictFilter(e.target.value)}
                    >
                      <option value="all">{language === 'hi' ? 'सभी जिले' : 'All districts'}</option>
                      {availableDistricts.map((dist) => (
                        <option key={dist} value={dist}>
                          {dist}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="dccd-field">
                    <label htmlFor="dccd-user-district">
                      {language === 'hi' ? 'आपका निवास जिला (अधिकार क्षेत्र जांच)' : 'Your home district (jurisdiction check)'}
                    </label>
                    <select
                      id="dccd-user-district"
                      value={userDistrict}
                      onChange={(e) => {
                        const dist = e.target.value;
                        setUserDistrict(dist);
                        const match = JURISDICTIONS.find((j) => j.districts.includes(dist));
                        setUserState(match ? match.state : '');
                      }}
                    >
                      <option value="">{language === 'hi' ? 'चुनें नहीं गया' : 'Not selected'}</option>
                      {JURISDICTIONS.flatMap((j) =>
                        j.districts.map((dist) => (
                          <option key={`${j.stateCode}-${dist}`} value={dist}>
                            {dist} ({j.state})
                          </option>
                        )),
                      )}
                    </select>
                  </div>

                  <div className="dccd-field">
                    <label htmlFor="dccd-authority-type">
                      {language === 'hi' ? 'प्राधिकारी प्रकार' : 'Authority type'}
                    </label>
                    <select
                      id="dccd-authority-type"
                      value={authorityTypeFilter}
                      onChange={(e) => setAuthorityTypeFilter(e.target.value)}
                    >
                      <option value="all">{language === 'hi' ? 'सभी प्राधिकारी' : 'All authorities'}</option>
                      <option value="medical-board">District Medical Board</option>
                      <option value="sub-divisional-board">Sub-Divisional Board</option>
                      <option value="cmo-office">CMO Office</option>
                      <option value="welfare-office-board">DDAWO / Welfare Board</option>
                      <option value="ddrc-unit">DDRC / Mobile Unit</option>
                    </select>
                  </div>

                  <div className="dccd-field">
                    <label htmlFor="dccd-date-window">
                      {language === 'hi' ? 'तिथि सीमा' : 'Date window'}
                    </label>
                    <select
                      id="dccd-date-window"
                      value={dateWindowFilter}
                      onChange={(e) => setDateWindowFilter(e.target.value)}
                    >
                      <option value="all">{language === 'hi' ? 'सभी तिथियाँ' : 'All dates'}</option>
                      <option value="upcoming-and-today">{language === 'hi' ? 'आज और आगामी' : 'Today & upcoming'}</option>
                      <option value="next-7-days">{language === 'hi' ? 'अगले 7 दिन' : 'Next 7 days'}</option>
                      <option value="past">{language === 'hi' ? 'पिछली तिथियाँ' : 'Past dates'}</option>
                    </select>
                  </div>

                  <div className="dccd-field">
                    <label htmlFor="dccd-appointment-mode">
                      {language === 'hi' ? 'अपॉइंटमेंट नियम' : 'Appointment requirement'}
                    </label>
                    <select
                      id="dccd-appointment-mode"
                      value={appointmentModeFilter}
                      onChange={(e) => setAppointmentModeFilter(e.target.value)}
                    >
                      <option value="all">{language === 'hi' ? 'सभी प्रकार' : 'All modes'}</option>
                      <option value="walk-in">Walk-in</option>
                      <option value="appointment-only">Appointment only</option>
                      <option value="hybrid">Hybrid (pre-reg + walk-in)</option>
                      <option value="unknown">Unconfirmed</option>
                    </select>
                  </div>
                </div>

                <div className="dccd-checkbox-row">
                  <label className="dccd-check">
                    <input
                      type="checkbox"
                      checked={requireStepFree}
                      onChange={(e) => setRequireStepFree(e.target.checked)}
                    />
                    <span>{language === 'hi' ? 'केवल रैंप / बिना सीढ़ी प्रवेश' : 'Step-free access confirmed'}</span>
                  </label>
                  <label className="dccd-check">
                    <input
                      type="checkbox"
                      checked={requireAccessibleToilet}
                      onChange={(e) => setRequireAccessibleToilet(e.target.checked)}
                    />
                    <span>{language === 'hi' ? 'केवल सुगम्य शौचालय' : 'Accessible toilets confirmed'}</span>
                  </label>
                  <label className="dccd-check">
                    <input
                      type="checkbox"
                      checked={requireInterpreter}
                      onChange={(e) => setRequireInterpreter(e.target.checked)}
                    />
                    <span>{language === 'hi' ? 'दुभाषिया / लिखित निर्देश उपलब्ध' : 'Interpreter or written support'}</span>
                  </label>
                  <label className="dccd-check">
                    <input
                      type="checkbox"
                      checked={requireCaregiverPermitted}
                      onChange={(e) => setRequireCaregiverPermitted(e.target.checked)}
                    />
                    <span>{language === 'hi' ? 'देखभालकर्ता की अनुमति' : 'Caregiver permitted'}</span>
                  </label>
                  <label className="dccd-check">
                    <input
                      type="checkbox"
                      checked={includeCancelled}
                      onChange={(e) => setIncludeCancelled(e.target.checked)}
                    />
                    <span>{language === 'hi' ? 'रद्द शिविर दिखाएं' : 'Include cancelled'}</span>
                  </label>
                  <label className="dccd-check">
                    <input
                      type="checkbox"
                      checked={includeStale}
                      onChange={(e) => setIncludeStale(e.target.checked)}
                    />
                    <span>{language === 'hi' ? 'पुराने / अनुपलब्ध स्रोत दिखाएं' : 'Include stale & unavailable'}</span>
                  </label>
                </div>
              </div>

              {loadState === 'loading' && (
                <div className="dccd-state-box" role="status" aria-live="polite">
                  <h2>{t.loadingText}</h2>
                </div>
              )}

              {loadState === 'error' && (
                <div className="dccd-state-box dccd-callout--danger" role="alert">
                  <h2>{t.errorTitle}</h2>
                  <p>{loadError}</p>
                  <p>{t.errorHint}</p>
                  <button
                    type="button"
                    className="dccd-btn dccd-btn--primary"
                    onClick={() => {
                      setSimulateFailure(false);
                      loadData(false);
                    }}
                  >
                    {t.retryButton}
                  </button>
                </div>
              )}

              {loadState === 'ready' && filteredCamps.length === 0 && (
                <div className="dccd-state-box" role="status">
                  <h2>{t.emptyTitle}</h2>
                  <p>{t.emptyHint}</p>
                  <button type="button" className="dccd-btn dccd-btn--primary" onClick={handleClearFilters}>
                    {t.clearFilters}
                  </button>
                </div>
              )}

              {loadState === 'ready' && filteredCamps.length > 0 && (
                <>
                  <div className="dccd-results-meta">
                    <p style={{ margin: 0, fontWeight: 600 }}>
                      {language === 'hi'
                        ? `${filteredCamps.length} में से ${parsedCamps.length} कुल रिकॉर्ड प्रदर्शित`
                        : `Showing ${filteredCamps.length} of ${parsedCamps.length} illustrative records`}
                    </p>
                    <span className="dccd-card-sub">
                      {language === 'hi'
                        ? `संदर्भ तिथि: ${referenceDate}`
                        : `Reference date: ${referenceDate}`}
                    </span>
                  </div>

                  <div className="dccd-card-list">
                    {filteredCamps.map((camp) => {
                      const jurisdictionCheck = evaluateJurisdictionAccess(camp, {
                        state: userState,
                        district: userDistrict,
                      });
                      const isCancelled = camp.status === 'cancelled';
                      const isUnavailable = camp.freshness?.isUnavailable;
                      const isStale = camp.freshness?.status === 'stale';
                      const cardClasses = [
                        'dccd-card',
                        isCancelled ? 'dccd-card--cancelled' : '',
                        isUnavailable ? 'dccd-card--unavailable' : isStale ? 'dccd-card--stale' : '',
                      ]
                        .filter(Boolean)
                        .join(' ');

                      return (
                        <article key={camp.id} className={cardClasses} aria-labelledby={`camp-title-${camp.id}`}>
                          <div className="dccd-card-head">
                            <div>
                              <div className="dccd-badges">
                                <span className="dccd-badge dccd-badge--neutral">{t.sampleBadge}</span>
                                {isCancelled && (
                                  <span className="dccd-badge dccd-badge--danger">{t.cancelledBadge}</span>
                                )}
                                {camp.status === 'rescheduled' && (
                                  <span className="dccd-badge dccd-badge--warn">{t.rescheduledBadge}</span>
                                )}
                                {camp.venue?.venueChanged && (
                                  <span className="dccd-badge dccd-badge--warn">{t.changedVenueBadge}</span>
                                )}
                                {camp.slotStatus?.isLimited && (
                                  <span className="dccd-badge dccd-badge--warn">{t.limitedSlotsBadge}</span>
                                )}
                                {isStale && (
                                  <span className="dccd-badge dccd-badge--warn">{t.staleBadge}</span>
                                )}
                                {isUnavailable && (
                                  <span className="dccd-badge dccd-badge--danger">{t.unavailableBadge}</span>
                                )}
                                {camp.dateWindow?.isNotYetEffective && (
                                  <span className="dccd-badge dccd-badge--info">
                                    {language === 'hi'
                                      ? `प्रभावी तिथि: ${camp.effectiveDate}`
                                      : `Effective from ${camp.effectiveDate}`}
                                  </span>
                                )}
                                {camp.accessibilityGaps?.needsPreVisitConfirmation && (
                                  <span className="dccd-badge dccd-badge--warn">
                                    {camp.accessibilityGaps.totalMissing} {t.missingFlagLabel}
                                  </span>
                                )}
                              </div>

                              <h3 id={`camp-title-${camp.id}`}>
                                {language === 'hi' && camp.titleHi ? camp.titleHi : camp.title}
                              </h3>
                              <p className="dccd-card-sub">
                                <strong>{camp.district}, {camp.state}</strong> · {camp.authority} ·{' '}
                                <span>{camp.campDate}{camp.endDate && camp.endDate !== camp.campDate ? ` to ${camp.endDate}` : ''}</span>
                              </p>
                            </div>
                          </div>

                          {camp.venue?.venueChanged && camp.venue?.previousVenueName && (
                            <div className="dccd-venue-change" role="note">
                              <strong>
                                {language === 'hi' ? 'स्थान बदला गया — पुराना स्थान उपयोग न करें:' : 'Venue changed — do not visit the old location:'}
                              </strong>{' '}
                              {camp.venue.previousVenueName} → <strong>{camp.venue.name}</strong>
                            </div>
                          )}

                          {userDistrict && (
                            <div
                              className={`dccd-callout ${
                                jurisdictionCheck.eligible === true
                                  ? 'dccd-callout--privacy'
                                  : jurisdictionCheck.eligible === false
                                    ? 'dccd-callout--danger'
                                    : 'dccd-callout--info'
                              }`}
                              style={{ marginBlock: '0.65rem' }}
                            >
                              <strong>{jurisdictionCheck.label}</strong>
                              <p>{camp.jurisdictionNote}</p>
                            </div>
                          )}

                          <div className="dccd-detail-grid">
                            <div className="dccd-subpanel">
                              <h4>{language === 'hi' ? 'स्थान एवं अपॉइंटमेंट' : 'Venue & Appointments'}</h4>
                              <ul className="dccd-list">
                                <li>
                                  <span>{language === 'hi' ? 'स्थान' : 'Venue'}</span>
                                  <strong>{camp.venue?.name}</strong>
                                </li>
                                <li>
                                  <span>{language === 'hi' ? 'समय' : 'Timings'}</span>
                                  <span>{camp.timings}</span>
                                </li>
                                <li>
                                  <span>{language === 'hi' ? 'स्लॉट स्थिति' : 'Slot status'}</span>
                                  <strong>{camp.slotStatus?.label}</strong>
                                </li>
                                <li>
                                  <span>{language === 'hi' ? 'पंजीकरण' : 'Registration'}</span>
                                  <span>{camp.appointment?.registrationChannelLabel}</span>
                                </li>
                                <li>
                                  <span>{language === 'hi' ? 'संपर्क' : 'Contact'}</span>
                                  <span>{camp.appointment?.officialHelpline || t.noContactInvented}</span>
                                </li>
                              </ul>
                            </div>

                            <div className="dccd-subpanel">
                              <h4>{language === 'hi' ? 'स्थान की सुगम्यता' : 'Venue Accessibility'}</h4>
                              <ul className="dccd-list">
                                {ACCESSIBILITY_FEATURES.map((feat) => {
                                  const statusBadge = getStatusBadge(camp.accessibility?.[feat.key], language);
                                  return (
                                    <li key={feat.key}>
                                      <span>
                                        {plainLanguage
                                          ? feat.plain
                                          : language === 'hi'
                                            ? feat.labelHi
                                            : feat.label}
                                      </span>
                                      <span className={`dccd-badge dccd-badge--${statusBadge.tone}`}>
                                        {statusBadge.text}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>

                            <div className="dccd-subpanel">
                              <h4>{language === 'hi' ? 'दुभाषिया एवं संचार सहायता' : 'Interpreter & Communication Support'}</h4>
                              <ul className="dccd-list">
                                {COMMUNICATION_SUPPORT_FEATURES.map((feat) => {
                                  const statusBadge = getStatusBadge(camp.communicationSupport?.[feat.key], language);
                                  return (
                                    <li key={feat.key}>
                                      <span>
                                        {plainLanguage
                                          ? feat.plain
                                          : language === 'hi'
                                            ? feat.labelHi
                                            : feat.label}
                                      </span>
                                      <span className={`dccd-badge dccd-badge--${statusBadge.tone}`}>
                                        {statusBadge.text}
                                      </span>
                                    </li>
                                  );
                                })}
                                <li>
                                  <span>{language === 'hi' ? 'प्रकाशित भाषाएँ' : 'Published languages'}</span>
                                  <span>
                                    {(camp.communicationSupport?.languages || []).length > 0
                                      ? camp.communicationSupport.languages.join(', ')
                                      : t.missingFlagLabel}
                                  </span>
                                </li>
                              </ul>
                            </div>

                            <div className="dccd-subpanel">
                              <h4>{t.caregiverLabel}</h4>
                              <ul className="dccd-list">
                                <li>
                                  <span>{language === 'hi' ? 'देखभालकर्ता अनुमति' : 'Caregiver permitted'}</span>
                                  <strong>
                                    {camp.caregiverSupport?.permitted === true
                                      ? language === 'hi' ? 'हाँ' : 'Yes'
                                      : camp.caregiverSupport?.permitted === false
                                        ? language === 'hi' ? 'नहीं' : 'No'
                                        : t.missingFlagLabel}
                                  </strong>
                                </li>
                                <li>
                                  <span>{language === 'hi' ? 'प्रशासनिक प्रतिनिधि' : 'Representative (admin steps)'}</span>
                                  <span>
                                    {camp.caregiverSupport?.representativeForAdminSteps === true
                                      ? language === 'hi' ? 'हाँ (सत्यापित करें)' : 'Yes (verify rules)'
                                      : camp.caregiverSupport?.representativeForAdminSteps === false
                                        ? language === 'hi' ? 'स्पष्ट अनुमति नहीं' : 'Not confirmed'
                                        : t.missingFlagLabel}
                                  </span>
                                </li>
                              </ul>
                              <p className="dccd-card-sub" style={{ marginTop: '0.5rem' }}>
                                {camp.caregiverSupport?.guidance}
                              </p>
                            </div>
                          </div>

                          <div className="dccd-meta-row" aria-label={t.provenanceLabel}>
                            <span>
                              <strong>{language === 'hi' ? 'अधिकार क्षेत्र:' : 'Jurisdiction:'}</strong>{' '}
                              {camp.state} &gt; {camp.district}
                            </span>
                            <span>
                              <strong>{language === 'hi' ? 'प्रकाशन:' : 'Published:'}</strong> {camp.publicationDate}
                            </span>
                            <span>
                              <strong>{language === 'hi' ? 'प्रभावी:' : 'Effective:'}</strong> {camp.effectiveDate}
                            </span>
                            <span>
                              <strong>{language === 'hi' ? 'अंतिम सत्यापन:' : 'Last verified:'}</strong> {camp.lastVerifiedDate} ({camp.freshness?.label})
                            </span>
                            <span>
                              <strong>v{camp.version}</strong>
                            </span>
                            {camp.source?.url && (
                              <a href={camp.source.url} target="_blank" rel="noopener noreferrer">
                                {language === 'hi' ? 'आधिकारिक स्रोत खोलें' : 'Official source'} ↗
                              </a>
                            )}
                          </div>

                          <details className="dccd-details">
                            <summary>
                              {t.historyLabel} ({camp.noticeTimeline?.entries.length || 0}
                              {camp.noticeTimeline?.supersededCount
                                ? ` · ${camp.noticeTimeline.supersededCount} superseded`
                                : ''}
                              )
                            </summary>
                            <ol className="dccd-timeline">
                              {(camp.noticeTimeline?.entries || []).map((notice) => (
                                <li
                                  key={notice.noticeId}
                                  className={`dccd-timeline-item ${
                                    notice.status === 'superseded' ? 'dccd-timeline-item--superseded' : ''
                                  }`}
                                >
                                  <strong>
                                    v{notice.version} · {notice.type.toUpperCase()} · {notice.status}
                                  </strong>{' '}
                                  ({notice.issuedDate}, effective {notice.effectiveDate}): {notice.summary}
                                  {notice.previousVenue && notice.updatedVenue && (
                                    <div className="dccd-card-sub">
                                      Venue: {notice.previousVenue} → {notice.updatedVenue}
                                    </div>
                                  )}
                                </li>
                              ))}
                            </ol>
                          </details>

                          <div className="dccd-card-actions">
                            <button
                              type="button"
                              className="dccd-btn dccd-btn--primary"
                              onClick={() => handleOpenQueryForCamp(camp)}
                            >
                              {language === 'hi'
                                ? 'सुविधा अनुरोध प्रारूप बनाएं'
                                : 'Prepare accommodation query'}
                            </button>
                            {camp.appointment?.registrationUrl && (
                              <a
                                href={camp.appointment.registrationUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="dccd-btn"
                              >
                                {language === 'hi' ? 'आधिकारिक पंजीकरण पोर्टल' : 'Official registration portal'} ↗
                              </a>
                            )}
                            <button
                              type="button"
                              className="dccd-btn dccd-btn--ghost"
                              onClick={() => setActiveTab('checklist')}
                            >
                              {t.tabChecklist}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          )}

          {activeTab === 'checklist' && (
            <section
              id="dccd-panel-checklist"
              role="tabpanel"
              aria-labelledby="dccd-tab-checklist"
            >
              <div className="dccd-results-meta">
                <div>
                  <h2 style={{ margin: 0 }}>{t.tabChecklist}</h2>
                  <p className="dccd-card-sub">
                    {language === 'hi'
                      ? `${completedChecklistCount} / ${totalChecklistItems} तैयार · केवल ब्राउज़र मेमोरी में`
                      : `${completedChecklistCount} of ${totalChecklistItems} checked · kept in browser memory only`}
                  </p>
                </div>
                <button
                  type="button"
                  className="dccd-btn"
                  onClick={() => window.print()}
                >
                  {language === 'hi' ? 'सूची प्रिंट करें' : 'Print checklist'}
                </button>
              </div>

              <div className="dccd-callout dccd-callout--privacy" style={{ marginBottom: '1rem' }}>
                <strong>
                  {language === 'hi'
                    ? 'कोई फ़ाइल अपलोड सुविधा नहीं'
                    : 'No file upload or document scanning'}
                </strong>
                <p>
                  {language === 'hi'
                    ? 'इस निर्देशिका में कोई निदान रिपोर्ट या दिव्यांगता प्रमाण पत्र स्कैन अपलोड न करें। मूल चिकित्सीय कागजात केवल अधिकृत मेडिकल बोर्ड को सीधे दिखाएं।'
                    : 'This directory deliberately has no file upload inputs. Carry diagnosis reports and prior certificates directly in a private folder to the authorized Medical Board only.'}
                </p>
              </div>

              {DOCUMENT_CHECKLIST_GROUPS.map((group) => (
                <div key={group.id} className="dccd-checklist-group">
                  <h3>{language === 'hi' ? group.headingHi : group.heading}</h3>
                  {group.items.map((item) => {
                    const src = sourcesById.get(item.sourceId);
                    return (
                      <label key={item.id} className="dccd-checklist-item">
                        <input
                          type="checkbox"
                          checked={Boolean(checkedDocIds[item.id])}
                          onChange={(e) =>
                            setCheckedDocIds((prev) => ({ ...prev, [item.id]: e.target.checked }))
                          }
                        />
                        <span>
                          <strong>
                            {plainLanguage
                              ? item.plain
                              : language === 'hi'
                                ? item.labelHi
                                : item.label}
                          </strong>
                          {item.required && (
                            <span className="dccd-badge dccd-badge--info" style={{ marginInlineStart: '0.4rem' }}>
                              {language === 'hi' ? 'सामान्यतः आवश्यक' : 'Usually required'}
                            </span>
                          )}
                          {item.privacyNote && (
                            <span className="dccd-item-note">{item.privacyNote}</span>
                          )}
                          {src && (
                            <span className="dccd-item-note">
                              Source:{' '}
                              <a href={src.url} target="_blank" rel="noopener noreferrer">
                                {src.title}
                              </a>{' '}
                              (verified {src.lastVerifiedDate})
                            </span>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
              ))}
            </section>
          )}

          {activeTab === 'channels' && (
            <section
              id="dccd-panel-channels"
              role="tabpanel"
              aria-labelledby="dccd-tab-channels"
            >
              <h2 style={{ marginTop: 0 }}>{t.tabChannels}</h2>
              <p className="dccd-card-sub" style={{ marginBottom: '1rem' }}>
                {language === 'hi'
                  ? 'आवेदन, स्थिति जांच, नाम/पता सुधार, नवीनीकरण, खोए कार्ड, और शिकायत के लिए केवल आधिकारिक .gov.in / .nic.in पोर्टल उपयोग करें।'
                  : 'Use verified official .gov.in / .nic.in channels for applications, status checks, profile corrections, renewals, lost cards, assistive devices, and statutory grievances.'}
              </p>

              <div className="dccd-channel-grid">
                {OFFICIAL_CHANNELS.map((channel) => {
                  const src = sourcesById.get(channel.sourceId);
                  return (
                    <article key={channel.id} className="dccd-channel-card">
                      <span className="dccd-badge dccd-badge--info" style={{ alignSelf: 'flex-start' }}>
                        {channel.category}
                      </span>
                      <h3>{language === 'hi' ? channel.titleHi : channel.title}</h3>
                      <p style={{ margin: 0, fontSize: '0.92rem' }}>
                        {plainLanguage ? channel.plainLanguage : channel.description}
                      </p>
                      <p className="dccd-card-sub" style={{ margin: 0 }}>
                        {channel.actionHint}
                      </p>
                      {src && (
                        <p className="dccd-card-sub" style={{ margin: 0, fontSize: '0.82rem' }}>
                          {src.jurisdiction} · Published {src.publicationDate} · Verified {src.lastVerifiedDate}
                        </p>
                      )}
                      <a
                        href={channel.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dccd-btn dccd-btn--primary"
                        style={{ alignSelf: 'flex-start', marginTop: '0.35rem' }}
                      >
                        {language === 'hi' ? 'आधिकारिक पोर्टल खोलें' : 'Open official portal'} ↗
                      </a>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {activeTab === 'query' && (
            <section
              id="dccd-panel-query"
              role="tabpanel"
              aria-labelledby="dccd-tab-query"
            >
              <h2 style={{ marginTop: 0 }}>{t.tabQuery}</h2>
              <p className="dccd-card-sub" style={{ marginBottom: '1rem' }}>
                {language === 'hi'
                  ? 'यह संदेश प्रारूप केवल आपकी सहायता के लिए है। इसमें निदान विवरण या पहचान संख्या न लिखें — यह स्वचालित रूप से सबमिट नहीं होता।'
                  : 'Generate a structured, privacy-safe request to confirm camp accessibility before travelling. Do not enter diagnosis details or ID numbers; this tool does not submit messages automatically.'}
              </p>

              <div className="dccd-query-layout">
                <div className="dccd-subpanel">
                  <div className="dccd-field" style={{ marginBottom: '0.85rem' }}>
                    <label htmlFor="dccd-query-camp">
                      {language === 'hi' ? 'शिविर चुनें' : 'Select camp record'}
                    </label>
                    <select
                      id="dccd-query-camp"
                      value={activeCampForQuery?.id || ''}
                      onChange={(e) => setSelectedCampId(e.target.value)}
                    >
                      {parsedCamps.map((camp) => (
                        <option key={camp.id} value={camp.id}>
                          {camp.district} — {language === 'hi' && camp.titleHi ? camp.titleHi : camp.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <fieldset style={{ border: 0, padding: 0, margin: '0 0 0.85rem' }}>
                    <legend style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                      {language === 'hi'
                        ? 'पुष्टि करने के लिए व्यावहारिक सहायता चुनें'
                        : 'Select practical supports to confirm'}
                    </legend>
                    <div className="dccd-support-grid">
                      {[
                        'Step-free entrance / ramp access',
                        'Accessible toilet availability',
                        'Indian Sign Language (ISL) interpreter',
                        'Written / captioned instructions',
                        'Reserved shaded seating / quiet waiting zone',
                        'Large-print / reader assistance',
                        'Accessible drop-off point near entrance',
                      ].map((label) => (
                        <label key={label} className="dccd-check">
                          <input
                            type="checkbox"
                            checked={requestedSupports.includes(label)}
                            onChange={() => handleToggleSupport(label)}
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.85rem' }}>
                    <label className="dccd-check">
                      <input
                        type="checkbox"
                        checked={caregiverAccompanying}
                        onChange={(e) => setCaregiverAccompanying(e.target.checked)}
                      />
                      <span>
                        {language === 'hi'
                          ? 'देखभालकर्ता साथ आएंगे (अनुमति की पुष्टि करें)'
                          : 'Caregiver accompanying me (confirm entry rules)'}
                      </span>
                    </label>
                    <label className="dccd-check">
                      <input
                        type="checkbox"
                        checked={representativeAssistance}
                        onChange={(e) => setRepresentativeAssistance(e.target.checked)}
                      />
                      <span>
                        {language === 'hi'
                          ? 'प्रशासनिक सहायता हेतु अधिकृत प्रतिनिधि का प्रश्न जोड़ें'
                          : 'Ask about authorized representative rules for admin steps'}
                      </span>
                    </label>
                  </div>

                  <div className="dccd-field" style={{ marginBottom: '0.85rem' }}>
                    <label htmlFor="dccd-pref-format">
                      {language === 'hi' ? 'पसंदीदा उत्तर माध्यम' : 'Preferred confirmation format'}
                    </label>
                    <select
                      id="dccd-pref-format"
                      value={preferredCommunication}
                      onChange={(e) => setPreferredCommunication(e.target.value)}
                    >
                      <option value="written">Written / Email / SMS text</option>
                      <option value="large-print">Large-print / accessible notice</option>
                      <option value="local-language">Local language summary</option>
                      <option value="sign-language">Video / ISL relay confirmation</option>
                    </select>
                  </div>

                  <div className="dccd-field">
                    <label htmlFor="dccd-extra-note">
                      {language === 'hi'
                        ? 'अतिरिक्त गैर-चिकित्सीय नोट (कोई निदान/ID न लिखें)'
                        : 'Optional non-medical logistics note (no diagnosis or ID numbers)'}
                    </label>
                    <textarea
                      id="dccd-extra-note"
                      value={extraNote}
                      onChange={(e) => setExtraNote(e.target.value)}
                      placeholder={
                        language === 'hi'
                          ? 'जैसे: कृपया गेट नंबर और रैंप की दूरी बताएं।'
                          : 'e.g. Please confirm which entrance gate has the step-free ramp.'
                      }
                    />
                  </div>

                  {queryDraft.warnings.length > 0 && (
                    <div className="dccd-callout dccd-callout--danger" role="alert" style={{ marginTop: '0.75rem' }}>
                      <strong>
                        {language === 'hi' ? 'गोपनीयता चेतावनी — विवरण हटाया गया' : 'Privacy warning — sensitive details scrubbed'}
                      </strong>
                      <ul style={{ margin: '0.25rem 0 0', paddingInlineStart: '1.1rem' }}>
                        {queryDraft.warnings.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="dccd-subpanel">
                  <label htmlFor="dccd-query-output" style={{ fontWeight: 700, display: 'block', marginBottom: '0.5rem' }}>
                    {language === 'hi' ? 'तैयार संदेश प्रारूप' : 'Prepared query template preview'}
                  </label>
                  <textarea
                    id="dccd-query-output"
                    className="dccd-query-preview"
                    readOnly
                    value={queryDraft.text}
                  />
                  <div className="dccd-card-actions">
                    <button type="button" className="dccd-btn dccd-btn--primary" onClick={handleCopyDraft}>
                      {language === 'hi' ? 'प्रारूप कॉपी करें' : 'Copy template'}
                    </button>
                    <button type="button" className="dccd-btn" onClick={() => window.print()}>
                      {language === 'hi' ? 'प्रिंट करें' : 'Print'}
                    </button>
                  </div>
                  {copyFeedback && (
                    <p role="status" className="dccd-card-sub" style={{ marginTop: '0.5rem' }}>
                      {copyFeedback}
                    </p>
                  )}
                </div>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
