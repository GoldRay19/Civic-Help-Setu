import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { can } from '../services/accessControl';
import {
  FACILITY_NOTICES,
  OFFICIAL_SOURCES,
  WATERWAY_TERMINALS,
} from '../data/inlandWaterwayData';
import {
  DEFAULT_REFERENCE_DATE,
  ENQUIRY_TYPES,
  OFFICIAL_CARGO_CATEGORIES,
  WATERWAY_GLOSSARY,
  buildEnquiryExportMarkdown,
  buildNoticeTimeline,
  buildPrintableTerminalSummary,
  createWaterwayGovernanceEngine,
  detectRestrictedNavigationDetails,
  detectTerminalConflicts,
  filterAndSearchTerminals,
  hasForbiddenWaterwayPII,
  projectPublicNotices,
  projectPublicSources,
  projectPublicTerminals,
  validateServiceEnquiry,
} from '../services/inlandWaterwayService';
import {
  clearInlandWaterwayState,
  loadInlandWaterwayState,
  saveInlandWaterwayState,
} from '../services/inlandWaterwayStorage';
import './InlandWaterwayWorkspace.css';

const TAB_KEYS = ['terminals', 'notices', 'enquiry', 'reference'];

const EMPTY_FILTERS = {
  query: '',
  waterway: 'all',
  jurisdiction: 'all',
  district: 'all',
  authority: 'all',
  serviceMode: 'all',
  cargoCategory: 'all',
  season: 'all',
  freshness: 'all',
  multiAgencyOnly: false,
  sortBy: 'name',
};

function triggerDownload(filename, content, mimeType) {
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
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export default function InlandWaterwayWorkspace({
  storage: customStorage = null,
  fetcher = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialTab = 'terminals',
  disableRemoteFetch = false,
} = {}) {
  const { language, setLanguage, supportedLanguages, t, isPlainLanguage } = useLanguage();
  const { user } = useAuth();
  const actorId = user?.id || null;
  const isReviewer = can('inlandWaterway.review', user);

  const [activeTab, setActiveTab] = useState(TAB_KEYS.includes(initialTab) ? initialTab : 'terminals');
  const [dataStatus, setDataStatus] = useState(disableRemoteFetch ? 'ready' : 'loading');
  const [sourceMessage, setSourceMessage] = useState('');
  const [rawSources, setRawSources] = useState(OFFICIAL_SOURCES);
  const [rawTerminals, setRawTerminals] = useState(WATERWAY_TERMINALS);
  const [rawNotices, setRawNotices] = useState(FACILITY_NOTICES);
  const [usingFallbackSnapshot, setUsingFallbackSnapshot] = useState(false);

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [includeHistoricalNotices, setIncludeHistoricalNotices] = useState(true);
  const [selectedNoticeTerminal, setSelectedNoticeTerminal] = useState('all');
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [printTargetId, setPrintTargetId] = useState(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Flag conflict modal/inline state
  const [flaggingTerminalId, setFlaggingTerminalId] = useState(null);
  const [flagReason, setFlagReason] = useState('');
  const [flagStatus, setFlagStatus] = useState(null);

  // Persisted enquiry state (consent-gated)
  const [persisted, setPersisted] = useState(() =>
    loadInlandWaterwayState({ storage: customStorage, actorId })
  );
  const [enquiryForm, setEnquiryForm] = useState(() => persisted.enquiryDraft);
  const [enquiryStatus, setEnquiryStatus] = useState(null);
  const [reviewConfirmed, setReviewConfirmed] = useState(Boolean(persisted.reviewConfirmed));
  const [lowBandwidth, setLowBandwidth] = useState(Boolean(persisted.lowBandwidth));
  const [consentGranted, setConsentGranted] = useState(Boolean(persisted.consentGranted));

  // Editorial review state (admin/reviewer only)
  const [reviewMessage, setReviewMessage] = useState('');
  const [governanceEngine] = useState(() =>
    createWaterwayGovernanceEngine({
      sources: OFFICIAL_SOURCES,
      terminals: WATERWAY_TERMINALS,
      notices: FACILITY_NOTICES,
      enforceClientPermission: true,
    })
  );

  const tabRefs = useRef([]);

  useEffect(() => {
    const loaded = loadInlandWaterwayState({ storage: customStorage, actorId });
    setPersisted(loaded);
    setEnquiryForm(loaded.enquiryDraft);
    setLowBandwidth(Boolean(loaded.lowBandwidth));
    setConsentGranted(Boolean(loaded.consentGranted));
    setReviewConfirmed(Boolean(loaded.reviewConfirmed));
  }, [actorId, customStorage]);

  const loadDirectory = useCallback(async () => {
    if (disableRemoteFetch) {
      setRawSources(OFFICIAL_SOURCES);
      setRawTerminals(WATERWAY_TERMINALS);
      setRawNotices(FACILITY_NOTICES);
      setUsingFallbackSnapshot(true);
      setDataStatus('ready');
      setSourceMessage('Using bundled reference directory snapshot (verify live notices on official portals).');
      return;
    }

    const activeFetch = fetcher || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    if (!activeFetch) {
      setUsingFallbackSnapshot(true);
      setDataStatus('unavailable');
      setSourceMessage('Network source retrieval is unavailable. Showing last bundled snapshot with verification warnings.');
      return;
    }

    setDataStatus('loading');
    setSourceMessage('');
    try {
      const response = await activeFetch(
        `/api/inland-waterway/directory?referenceDate=${encodeURIComponent(referenceDate)}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!response || !response.ok) {
        throw new Error(`HTTP ${response?.status || 'unavailable'}`);
      }
      const payload = await response.json();
      if (!payload || payload.ok === false || !Array.isArray(payload.terminals)) {
        throw new Error('Malformed directory payload');
      }
      setRawSources(Array.isArray(payload.sources) ? payload.sources : OFFICIAL_SOURCES);
      setRawTerminals(payload.terminals);
      setRawNotices(Array.isArray(payload.notices) ? payload.notices : FACILITY_NOTICES);
      setUsingFallbackSnapshot(false);
      setDataStatus('ready');
      setLiveAnnouncement(`Loaded ${payload.terminals.length} inland waterway terminal records.`);
    } catch (err) {
      setRawSources(OFFICIAL_SOURCES);
      setRawTerminals(WATERWAY_TERMINALS);
      setRawNotices(FACILITY_NOTICES);
      setUsingFallbackSnapshot(true);
      setDataStatus('error');
      setSourceMessage(
        `Could not retrieve live directory API (${err?.message || 'source unavailable'}). Falling back to the bundled reference snapshot — confirm current schedules and notices on official portals.`
      );
      setLiveAnnouncement('Directory API unavailable. Showing bundled fallback snapshot.');
    }
  }, [disableRemoteFetch, fetcher, referenceDate]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const sources = useMemo(
    () => projectPublicSources(rawSources, { referenceDate }),
    [rawSources, referenceDate]
  );

  const terminals = useMemo(
    () => projectPublicTerminals(rawTerminals, rawSources, { referenceDate }),
    [rawTerminals, rawSources, referenceDate]
  );

  const notices = useMemo(
    () => projectPublicNotices(rawNotices, { referenceDate, includeHistorical: includeHistoricalNotices }),
    [rawNotices, referenceDate, includeHistoricalNotices]
  );

  const allProjectedNotices = useMemo(
    () => projectPublicNotices(rawNotices, { referenceDate, includeHistorical: true }),
    [rawNotices, referenceDate]
  );

  const filterResult = useMemo(
    () => filterAndSearchTerminals(terminals, filters, { referenceDate }),
    [terminals, filters, referenceDate]
  );

  const conflicts = useMemo(
    () => detectTerminalConflicts(terminals, allProjectedNotices),
    [terminals, allProjectedNotices]
  );

  const noticeTimeline = useMemo(
    () => buildNoticeTimeline(notices, selectedNoticeTerminal === 'all' ? null : selectedNoticeTerminal),
    [notices, selectedNoticeTerminal]
  );

  const filterOptions = useMemo(() => {
    const waterways = new Set();
    const jurisdictions = new Set();
    const districts = new Set();
    const authorities = new Set();
    for (const term of terminals) {
      if (term.waterwayCode) waterways.add(term.waterwayCode);
      if (term.jurisdiction) jurisdictions.add(term.jurisdiction);
      if (term.district) districts.add(term.district);
      if (term.primaryAuthority) authorities.add(term.primaryAuthority);
      for (const a of term.operatingAuthorities || []) {
        if (a.name) authorities.add(a.name);
      }
    }
    return {
      waterways: Array.from(waterways).sort(),
      jurisdictions: Array.from(jurisdictions).sort(),
      districts: Array.from(districts).sort(),
      authorities: Array.from(authorities).sort(),
    };
  }, [terminals]);

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return WATERWAY_GLOSSARY;
    return WATERWAY_GLOSSARY.filter(
      (g) => g.term.toLowerCase().includes(q) || g.category.toLowerCase().includes(q) || g.definition.toLowerCase().includes(q)
    );
  }, [glossaryQuery]);

  const selectedEnquiryTerminal = useMemo(
    () => terminals.find((item) => item.id === enquiryForm.terminalId) || null,
    [terminals, enquiryForm.terminalId]
  );

  const enquiryValidation = useMemo(
    () => validateServiceEnquiry(enquiryForm),
    [enquiryForm]
  );

  const livePiiWarning = useMemo(
    () => hasForbiddenWaterwayPII(`${enquiryForm.organisationLabel} ${enquiryForm.vesselOrShipmentNote} ${enquiryForm.questionSummary}`),
    [enquiryForm]
  );

  const liveRestrictedWarning = useMemo(
    () => detectRestrictedNavigationDetails(`${enquiryForm.organisationLabel} ${enquiryForm.vesselOrShipmentNote} ${enquiryForm.questionSummary}`),
    [enquiryForm]
  );

  const printableSummaryText = useMemo(() => {
    const target = terminals.find((item) => item.id === printTargetId) || filterResult.items[0] || terminals[0];
    return target ? buildPrintableTerminalSummary(target, allProjectedNotices, { referenceDate }) : '';
  }, [terminals, printTargetId, filterResult.items, allProjectedNotices, referenceDate]);

  const staleCount = useMemo(
    () => terminals.filter((item) => item.freshness?.isStale).length,
    [terminals]
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setLiveAnnouncement('All terminal filters cleared.');
  };

  const updateEnquiryField = (field, value) => {
    setReviewConfirmed(false);
    setEnquiryStatus(null);
    setEnquiryForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleToggleConsent = (checked) => {
    setConsentGranted(checked);
    if (!checked) {
      clearInlandWaterwayState({ storage: customStorage, actorId });
      setEnquiryStatus({ type: 'info', text: 'Local storage consent withdrawn and saved browser drafts cleared.' });
    }
  };

  const handleSaveDraft = () => {
    if (!consentGranted) {
      setEnquiryStatus({ type: 'warning', text: 'Enable local browser storage consent before saving a draft.' });
      return;
    }
    if (!enquiryValidation.valid) {
      setEnquiryStatus({ type: 'error', text: 'Resolve validation, PII, or restricted-detail alerts before saving.' });
      return;
    }
    const result = saveInlandWaterwayState(
      {
        consentGranted: true,
        lowBandwidth,
        reviewConfirmed,
        enquiryDraft: enquiryValidation.sanitized,
        savedEnquiries: [
          {
            id: `draft-${Date.now()}`,
            createdAt: new Date().toISOString(),
            terminalId: enquiryValidation.sanitized.terminalId,
            enquiryType: enquiryValidation.sanitized.enquiryType,
            serviceCategory: enquiryValidation.sanitized.serviceCategory,
            questionSummary: enquiryValidation.sanitized.questionSummary,
          },
          ...(persisted.savedEnquiries || []),
        ].slice(0, 10),
      },
      { storage: customStorage, actorId }
    );
    if (!result.ok) {
      setEnquiryStatus({ type: 'error', text: `Draft not saved (${result.reason}).` });
      return;
    }
    setPersisted(result.state);
    setEnquiryStatus({ type: 'success', text: 'Sanitized enquiry draft saved locally in your browser.' });
    setLiveAnnouncement('Enquiry draft saved locally.');
  };

  const handleExportMarkdown = () => {
    if (!enquiryValidation.valid) {
      setEnquiryStatus({ type: 'error', text: 'Fix validation, PII, or restricted-detail issues before exporting.' });
      return;
    }
    const md = buildEnquiryExportMarkdown(enquiryValidation.sanitized, selectedEnquiryTerminal);
    triggerDownload('inland-waterway-enquiry.md', md, 'text/markdown;charset=utf-8');
    setEnquiryStatus({ type: 'success', text: 'Markdown enquiry draft exported (preparation only — not submitted).' });
  };

  const handleExportJson = () => {
    if (!enquiryValidation.valid) {
      setEnquiryStatus({ type: 'error', text: 'Fix validation, PII, or restricted-detail issues before exporting.' });
      return;
    }
    const payload = {
      schemaVersion: 'chs-inland-waterway/v1',
      nonSubmissionNotice: 'Prepared locally for reference. Civic Help Setu does not submit enquiries.',
      exportedAt: new Date().toISOString(),
      terminal: selectedEnquiryTerminal
        ? {
            id: selectedEnquiryTerminal.id,
            name: selectedEnquiryTerminal.name,
            waterway: selectedEnquiryTerminal.waterway,
            jurisdiction: selectedEnquiryTerminal.jurisdiction,
            officialSourceUrl: selectedEnquiryTerminal.officialSourceUrl,
          }
        : null,
      enquiry: enquiryValidation.sanitized,
    };
    triggerDownload('inland-waterway-enquiry.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    setEnquiryStatus({ type: 'success', text: 'JSON enquiry draft exported (preparation only — not submitted).' });
  };

  const handleSubmitFlag = async (terminalId) => {
    const clean = flagReason.trim();
    if (clean.length < 10) {
      setFlagStatus({ type: 'error', text: 'Enter at least 10 characters explaining the schedule or data conflict.' });
      return;
    }
    const pii = hasForbiddenWaterwayPII(clean);
    if (pii.hasPII) {
      setFlagStatus({ type: 'error', text: `Remove personal data (${pii.reasons.join(', ')}) before flagging.` });
      return;
    }
    const restricted = detectRestrictedNavigationDetails(clean);
    if (restricted.restricted) {
      setFlagStatus({ type: 'error', text: 'Restricted navigation or security details cannot be submitted.' });
      return;
    }
    const activeFetch = fetcher || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    if (!disableRemoteFetch && activeFetch) {
      try {
        const res = await activeFetch('/api/inland-waterway/flags', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetId: terminalId, flagType: 'schedule_conflict', reason: clean }),
        });
        if (!res.ok) {
          const errPayload = await res.json().catch(() => ({}));
          setFlagStatus({ type: 'error', text: errPayload.error || `Unable to submit flag (${res.status}).` });
          return;
        }
        setFlagStatus({ type: 'success', text: 'Flag queued for editorial review (awaiting_verification).' });
      } catch {
        setFlagStatus({ type: 'warning', text: 'Offline or API unavailable. Copy this note and report through the official authority portal or retry later.' });
      }
    } else {
      setFlagStatus({ type: 'success', text: 'Editorial conflict flag recorded locally for review in this session.' });
    }
    setFlagReason('');
  };

  const handlePrintTerminal = (terminalId) => {
    setPrintTargetId(terminalId);
    setLiveAnnouncement('Prepared printable terminal summary.');
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const reviewQueue = useMemo(() => {
    if (!isReviewer) return null;
    try {
      return governanceEngine.getReviewQueue(user);
    } catch {
      return null;
    }
  }, [governanceEngine, isReviewer, user]);

  const handleModeratorAttemptApprove = (targetKind, targetId) => {
    try {
      const result = governanceEngine.moderateItem(user, {
        targetKind,
        targetId,
        decision: 'approved',
        reason: 'Checked official source record in editorial review panel',
        actorRef: user?.id || 'reviewer',
      });
      setReviewMessage(result.ok ? `Approved ${targetId} (audit recorded).` : `Blocked: ${result.error}`);
    } catch (err) {
      setReviewMessage(`Not authorized: ${err.message}`);
    }
  };

  const tabLabels = {
    terminals: t('inlandWaterway.tabs.terminals', '1. Terminals & Search'),
    notices: t('inlandWaterway.tabs.notices', '2. Notices & Timeline'),
    enquiry: t('inlandWaterway.tabs.enquiry', '3. Service Enquiry Prep'),
    reference: t('inlandWaterway.tabs.reference', '4. Glossary, Tariffs & Review'),
  };

  return (
    <main id="main-content" className={`iw-workspace${lowBandwidth ? ' iw-low-bandwidth' : ''}`}>
      <div className="iw-sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      <section className="iw-print-only" aria-label="Printable terminal summary">
        {printableSummaryText}
      </section>

      <header className="iw-header">
        <p className="iw-eyebrow">
          {t('inlandWaterway.eyebrow', 'Inland Waterway Public Directory & Notice Tracker')}
        </p>
        <h1 className="iw-title">
          {t('inlandWaterway.title', 'Inland Waterway Terminal Facility & Cargo Service Notice Directory')}
        </h1>
        <p className="iw-subtitle">
          {isPlainLanguage
            ? t(
                'inlandWaterway.subtitlePlain',
                'Find inland river terminals, check passenger ferries separately from cargo handling, read closure or dredging notices, and prepare a clean service enquiry.'
              )
            : t(
                'inlandWaterway.subtitle',
                'Verified directory index of inland waterway terminals, multi-agency responsibilities, officially listed cargo categories, seasonal schedules, notice timelines, tariff links, and structured enquiry preparation.'
              )}
        </p>

        <div className="iw-header-controls">
          <div className="iw-control-inline">
            <label htmlFor="iw-lang-select">{t('inlandWaterway.languageLabel', 'Language')}:</label>
            <select
              id="iw-lang-select"
              className="iw-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {(supportedLanguages || ['en', 'hi', 'bn', 'ta']).map((lang) => {
                const code = typeof lang === 'string' ? lang : lang.code;
                const label = typeof lang === 'string' ? lang.toUpperCase() : lang.label || lang.code.toUpperCase();
                return (
                  <option key={code} value={code}>
                    {label}
                  </option>
                );
              })}
            </select>
          </div>

          <label className="iw-control-inline">
            <input
              type="checkbox"
              checked={lowBandwidth}
              onChange={(e) => setLowBandwidth(e.target.checked)}
            />
            {t('inlandWaterway.lowBandwidth', 'Low-bandwidth compact mode')}
          </label>

          <button type="button" className="iw-btn" onClick={() => handlePrintTerminal(filterResult.items[0]?.id || terminals[0]?.id)}>
            {t('inlandWaterway.printSummary', 'Print summary')}
          </button>

          <button type="button" className="iw-btn" onClick={loadDirectory}>
            {t('inlandWaterway.refresh', 'Refresh directory')}
          </button>
        </div>
      </header>

      {language !== 'en' && (
        <div className="iw-banner iw-banner-info" role="note">
          Unofficial UI translation ({language.toUpperCase()}). Always verify official notices, schedules, and tariff circulars in their published language on the authority portal.
        </div>
      )}

      <div className="iw-banner iw-banner-info" role="note">
        <strong>Transparency & safety:</strong> Restricted navigation and security details are excluded from this directory. Reference date: <strong>{referenceDate}</strong>.
        {staleCount > 0 && ` ${staleCount} terminal record(s) are stale and flagged below.`}
        {conflicts.length > 0 && ` ${conflicts.length} conflict flag(s) await editorial review.`}
      </div>

      {dataStatus === 'loading' && (
        <div className="iw-banner iw-banner-info" role="status">
          Loading inland waterway terminal directory and facility notices…
        </div>
      )}

      {(dataStatus === 'error' || dataStatus === 'unavailable') && (
        <div className="iw-banner iw-banner-warning" role="alert">
          <p style={{ margin: '0 0 0.5rem' }}>{sourceMessage}</p>
          <button type="button" className="iw-btn" onClick={loadDirectory}>
            Retry source retrieval
          </button>
        </div>
      )}

      {dataStatus === 'ready' && usingFallbackSnapshot && sourceMessage && (
        <div className="iw-banner iw-banner-warning" role="note">
          {sourceMessage}
        </div>
      )}

      <div role="tablist" aria-label="Inland waterway directory sections" className="iw-tablist">
        {TAB_KEYS.map((key, index) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`iw-tab-${key}`}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            aria-controls={`iw-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            className="iw-tab"
            onClick={() => setActiveTab(key)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {tabLabels[key]}
          </button>
        ))}
      </div>

      {/* TAB 1: TERMINALS & SEARCH */}
      <section
        id="iw-panel-terminals"
        role="tabpanel"
        aria-labelledby="iw-tab-terminals"
        hidden={activeTab !== 'terminals'}
      >
        <div className="iw-panel">
          <h2>Filter & index terminals</h2>
          <div className="iw-filter-grid">
            <div className="iw-field">
              <label htmlFor="iw-q">Search terminal, waterway, or district</label>
              <input
                id="iw-q"
                type="search"
                className="iw-input"
                placeholder="e.g. Varanasi, NW-2, Ro-Ro"
                value={filters.query}
                onChange={(e) => setFilters((p) => ({ ...p, query: e.target.value }))}
              />
            </div>

            <div className="iw-field">
              <label htmlFor="iw-waterway">Waterway</label>
              <select
                id="iw-waterway"
                className="iw-select"
                value={filters.waterway}
                onChange={(e) => setFilters((p) => ({ ...p, waterway: e.target.value }))}
              >
                <option value="all">All waterways</option>
                {filterOptions.waterways.map((ww) => (
                  <option key={ww} value={ww}>{ww}</option>
                ))}
              </select>
            </div>

            <div className="iw-field">
              <label htmlFor="iw-jurisdiction">Jurisdiction (State)</label>
              <select
                id="iw-jurisdiction"
                className="iw-select"
                value={filters.jurisdiction}
                onChange={(e) => setFilters((p) => ({ ...p, jurisdiction: e.target.value }))}
              >
                <option value="all">All jurisdictions</option>
                {filterOptions.jurisdictions.map((j) => (
                  <option key={j} value={j}>{j}</option>
                ))}
              </select>
            </div>

            <div className="iw-field">
              <label htmlFor="iw-district">District</label>
              <select
                id="iw-district"
                className="iw-select"
                value={filters.district}
                onChange={(e) => setFilters((p) => ({ ...p, district: e.target.value }))}
              >
                <option value="all">All districts</option>
                {filterOptions.districts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div className="iw-field">
              <label htmlFor="iw-authority">Operating authority</label>
              <select
                id="iw-authority"
                className="iw-select"
                value={filters.authority}
                onChange={(e) => setFilters((p) => ({ ...p, authority: e.target.value }))}
              >
                <option value="all">All authorities</option>
                {filterOptions.authorities.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>

            <div className="iw-field">
              <label htmlFor="iw-service-mode">Service type (Passenger vs Cargo)</label>
              <select
                id="iw-service-mode"
                className="iw-select"
                value={filters.serviceMode}
                onChange={(e) => setFilters((p) => ({ ...p, serviceMode: e.target.value }))}
              >
                <option value="all">All facility types</option>
                <option value="passenger">Passenger services</option>
                <option value="cargo">Officially listed cargo facilities</option>
                <option value="mixed">Mixed (separated passenger & cargo)</option>
              </select>
            </div>

            <div className="iw-field">
              <label htmlFor="iw-cargo-cat">Cargo category (officially listed only)</label>
              <select
                id="iw-cargo-cat"
                className="iw-select"
                value={filters.cargoCategory}
                onChange={(e) => setFilters((p) => ({ ...p, cargoCategory: e.target.value }))}
              >
                <option value="all">Any / Not filtered</option>
                {OFFICIAL_CARGO_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>

            <div className="iw-field">
              <label htmlFor="iw-season">Seasonal schedule</label>
              <select
                id="iw-season"
                className="iw-select"
                value={filters.season}
                onChange={(e) => setFilters((p) => ({ ...p, season: e.target.value }))}
              >
                <option value="all">All seasons</option>
                <option value="monsoon">Monsoon window</option>
                <option value="post_monsoon">Post-monsoon / Winter</option>
                <option value="dry_lean">Dry-lean / Low water</option>
                <option value="all_season">Year-round commuter</option>
              </select>
            </div>

            <div className="iw-field">
              <label htmlFor="iw-freshness">Verification & conflict filter</label>
              <select
                id="iw-freshness"
                className="iw-select"
                value={filters.freshness}
                onChange={(e) => setFilters((p) => ({ ...p, freshness: e.target.value }))}
              >
                <option value="all">All records</option>
                <option value="current">Recently verified</option>
                <option value="stale">Stale (past review window)</option>
                <option value="conflicting">Conflict flagged for review</option>
              </select>
            </div>

            <div className="iw-field">
              <label htmlFor="iw-sort">Sort order</label>
              <select
                id="iw-sort"
                className="iw-select"
                value={filters.sortBy}
                onChange={(e) => setFilters((p) => ({ ...p, sortBy: e.target.value }))}
              >
                <option value="name">Terminal name (A–Z)</option>
                <option value="waterway">Waterway code</option>
                <option value="newest_verified">Newest verified first</option>
                <option value="conflicts_first">Conflicts first</option>
              </select>
            </div>
          </div>

          <div className="iw-header-controls">
            <label className="iw-control-inline">
              <input
                type="checkbox"
                checked={filters.multiAgencyOnly}
                onChange={(e) => setFilters((p) => ({ ...p, multiAgencyOnly: e.target.checked }))}
              />
              Multi-agency terminals only
            </label>
            <button type="button" className="iw-btn" onClick={resetFilters}>
              Reset all filters
            </button>
            <span style={{ fontSize: '0.88rem' }}>
              Showing <strong>{filterResult.total}</strong> of {terminals.length} terminals. {filterResult.orderingNote}
            </span>
          </div>
        </div>

        {filterResult.items.length === 0 ? (
          <div className="iw-panel" role="status">
            <h3>No matching terminals found</h3>
            <p>Try clearing one or more filters or switching the cargo/service mode filter. Only officially listed cargo facilities appear when filtering by cargo category.</p>
            <button type="button" className="iw-btn iw-btn-primary" onClick={resetFilters}>
              Reset all filters
            </button>
          </div>
        ) : (
          <div className="iw-card-grid">
            {filterResult.items.map((terminal) => {
              const cardClass = `iw-card${terminal.hasConflict ? ' iw-card-conflict' : ''}${terminal.freshness?.isStale ? ' iw-card-stale' : ''}`;
              return (
                <article key={terminal.id} className={cardClass}>
                  <h3>
                    {terminal.name}{' '}
                    <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>({terminal.code})</span>
                  </h3>
                  <p style={{ margin: '0.2rem 0' }}>
                    <strong>{terminal.waterway}</strong> · {terminal.district}, {terminal.jurisdiction}
                  </p>

                  <div className="iw-badge-row">
                    <span className={`iw-badge ${terminal.freshness?.isStale ? 'iw-badge-stale' : 'iw-badge-current'}`}>
                      {terminal.freshness?.isStale
                        ? `Stale (${terminal.freshness.ageDays ?? '?'}d since check)`
                        : `Verified (${terminal.lastVerifiedDate})`}
                    </span>
                    {terminal.hasConflict && (
                      <span className="iw-badge iw-badge-conflict">
                        Conflict flagged for editorial review
                      </span>
                    )}
                    {terminal.isMultiAgency && (
                      <span className="iw-badge iw-badge-multi">
                        Multi-agency ({terminal.operatingAuthorities.length})
                      </span>
                    )}
                    {terminal.passengerServices?.available && (
                      <span className="iw-badge">Passenger service</span>
                    )}
                    {terminal.cargoFacilities?.listed ? (
                      <span className="iw-badge">Cargo (officially listed)</span>
                    ) : (
                      terminal.rawCargoListedFlag === false &&
                      terminal.serviceModes.includes('cargo') && (
                        <span className="iw-badge iw-badge-conflict">
                          Cargo list unverified — withheld
                        </span>
                      )
                    )}
                  </div>

                  {terminal.hasConflict && (
                    <div className="iw-banner iw-banner-warning" role="alert">
                      <strong>Editorial review flag:</strong> {terminal.conflictDetails?.summary || 'Conflicting schedule data detected.'}
                    </div>
                  )}

                  <p>{terminal.summaryNote}</p>

                  <div className="iw-split-grid">
                    <div className="iw-subbox">
                      <h4>Passenger Services (Separate)</h4>
                      {terminal.passengerServices?.available ? (
                        <>
                          <p style={{ margin: '0 0 0.35rem' }}><strong>{terminal.passengerServices.label}</strong></p>
                          <p style={{ margin: '0 0 0.35rem', fontSize: '0.88rem' }}>{terminal.passengerServices.scheduleSummary}</p>
                          <p style={{ margin: 0, fontSize: '0.82rem' }}>{terminal.passengerServices.accessibilityNote}</p>
                        </>
                      ) : (
                        <p style={{ margin: 0, fontSize: '0.88rem' }}>
                          No public passenger ferry service is listed at this facility.
                        </p>
                      )}
                    </div>

                    <div className="iw-subbox">
                      <h4>Cargo Handling Facilities (Officially Listed Only)</h4>
                      {terminal.cargoFacilities?.listed ? (
                        <>
                          <p style={{ margin: '0 0 0.35rem', fontSize: '0.88rem' }}>
                            <strong>Categories:</strong>{' '}
                            {terminal.cargoFacilities.cargoCategories
                              .map((id) => OFFICIAL_CARGO_CATEGORIES.find((c) => c.id === id)?.label || id)
                              .join(', ')}
                          </p>
                          <ul className="iw-meta-list">
                            {terminal.cargoFacilities.handlingServices.map((svc) => (
                              <li key={svc}>{svc}</li>
                            ))}
                          </ul>
                          <p style={{ margin: 0, fontSize: '0.82rem' }}>{terminal.cargoFacilities.verificationNote}</p>
                        </>
                      ) : (
                        <p style={{ margin: 0, fontSize: '0.88rem' }}>
                          {terminal.cargoFacilities?.verificationNote || 'Cargo handling services are not officially listed for this facility.'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="iw-split-grid">
                    <div className="iw-subbox">
                      <h4>Operating Authorities & Contact</h4>
                      <ul className="iw-meta-list">
                        {terminal.operatingAuthorities.map((auth) => (
                          <li key={auth.name}>
                            <strong>{auth.name}</strong> ({auth.level}) — {auth.role}{' '}
                            {auth.officialUrl && (
                              <a href={auth.officialUrl} target="_blank" rel="noopener noreferrer">
                                Official portal
                              </a>
                            )}
                          </li>
                        ))}
                      </ul>
                      <p style={{ margin: '0.35rem 0 0', fontSize: '0.84rem' }}>
                        <strong>Desk:</strong> {terminal.contact.officeName}. {terminal.contact.addressNote}{' '}
                        {terminal.contact.missingContactNotice}
                      </p>
                    </div>

                    <div className="iw-subbox">
                      <h4>Published Schedule & Tariff Link</h4>
                      <p style={{ margin: '0 0 0.35rem', fontSize: '0.88rem' }}>
                        {terminal.publishedSchedule.standardHours}
                      </p>
                      <ul className="iw-meta-list">
                        {terminal.publishedSchedule.seasonalSchedules.map((sch) => (
                          <li key={sch.id}>
                            <strong>{sch.label}</strong> ({sch.effectiveFrom} to {sch.effectiveTo}) —{' '}
                            <span>{sch.evaluation?.status || sch.status}</span>: {sch.summary}
                          </li>
                        ))}
                      </ul>
                      <p style={{ margin: '0.35rem 0 0', fontSize: '0.85rem' }}>
                        <strong>Tariff:</strong> {terminal.tariffSchedule.title}{' '}
                        {terminal.tariffSchedule.effectiveDate ? `(Effective: ${terminal.tariffSchedule.effectiveDate})` : '(Effective date pending)'}{' '}
                        {terminal.tariffSchedule.officialUrl && (
                          <a href={terminal.tariffSchedule.officialUrl} target="_blank" rel="noopener noreferrer">
                            Open official tariff portal
                          </a>
                        )}
                      </p>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.84rem', margin: '0.5rem 0 0' }}>
                    <strong>Provenance:</strong> Publication {terminal.publicationDate || 'N/A'} · Effective {terminal.effectiveDate || 'N/A'} · Last verified {terminal.lastVerifiedDate || 'Unverified'}{' '}
                    {terminal.officialSourceUrl && (
                      <>
                        · <a href={terminal.officialSourceUrl} target="_blank" rel="noopener noreferrer">Source ({terminal.sourceName || 'Official portal'})</a>
                      </>
                    )}
                    {terminal.missingFields.length > 0 && ` · Missing in extract: ${terminal.missingFields.join(', ')}`}
                  </p>

                  <div className="iw-actions-row">
                    <button
                      type="button"
                      className="iw-btn"
                      onClick={() => handlePrintTerminal(terminal.id)}
                    >
                      Print terminal summary
                    </button>
                    <button
                      type="button"
                      className="iw-btn"
                      onClick={() => {
                        setEnquiryForm((prev) => ({
                          ...prev,
                          terminalId: terminal.id,
                          jurisdiction: terminal.jurisdiction,
                          serviceCategory: terminal.cargoFacilities?.listed ? 'cargo' : 'passenger',
                        }));
                        setActiveTab('enquiry');
                      }}
                    >
                      Prepare enquiry
                    </button>
                    <button
                      type="button"
                      className="iw-btn"
                      onClick={() => {
                        setFlaggingTerminalId(flaggingTerminalId === terminal.id ? null : terminal.id);
                        setFlagStatus(null);
                      }}
                    >
                      Flag conflicting schedule
                    </button>
                  </div>

                  {flaggingTerminalId === terminal.id && (
                    <div className="iw-subbox" style={{ marginTop: '0.75rem' }}>
                      <label htmlFor={`iw-flag-${terminal.id}`}>Describe the conflicting schedule or stale detail (no PII or restricted security info)</label>
                      <textarea
                        id={`iw-flag-${terminal.id}`}
                        className="iw-textarea"
                        value={flagReason}
                        onChange={(e) => setFlagReason(e.target.value)}
                        placeholder="e.g., Official circular lists a revised seasonal date window."
                      />
                      <div className="iw-actions-row">
                        <button type="button" className="iw-btn iw-btn-primary" onClick={() => handleSubmitFlag(terminal.id)}>
                          Submit editorial flag
                        </button>
                        <button type="button" className="iw-btn" onClick={() => setFlaggingTerminalId(null)}>
                          Cancel
                        </button>
                      </div>
                      {flagStatus && (
                        <div className={`iw-banner iw-banner-${flagStatus.type === 'error' ? 'error' : flagStatus.type === 'success' ? 'success' : 'warning'}`} style={{ marginTop: '0.6rem', marginBottom: 0 }}>
                          {flagStatus.text}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* TAB 2: NOTICES & TIMELINE */}
      <section
        id="iw-panel-notices"
        role="tabpanel"
        aria-labelledby="iw-tab-notices"
        hidden={activeTab !== 'notices'}
      >
        <div className="iw-panel">
          <h2>Temporary closures, dredging advisories & navigation notices</h2>
          <div className="iw-header-controls">
            <div className="iw-field" style={{ minWidth: '240px' }}>
              <label htmlFor="iw-notice-terminal">Filter by terminal</label>
              <select
                id="iw-notice-terminal"
                className="iw-select"
                value={selectedNoticeTerminal}
                onChange={(e) => setSelectedNoticeTerminal(e.target.value)}
              >
                <option value="all">All terminals</option>
                {terminals.map((term) => (
                  <option key={term.id} value={term.id}>{term.name}</option>
                ))}
              </select>
            </div>
            <label className="iw-control-inline">
              <input
                type="checkbox"
                checked={includeHistoricalNotices}
                onChange={(e) => setIncludeHistoricalNotices(e.target.checked)}
              />
              Show superseded, cancelled & expired notices
            </label>
          </div>
        </div>

        <div className="iw-card-grid">
          {notices
            .filter((n) => selectedNoticeTerminal === 'all' || n.terminalId === selectedNoticeTerminal)
            .map((notice) => (
              <article key={notice.id} className="iw-card">
                <h3>{notice.title}</h3>
                <div className="iw-badge-row">
                  <span className={`iw-badge iw-badge-${notice.status}`}>Status: {notice.status}</span>
                  <span className="iw-badge">{notice.type.replace(/_/g, ' ')}</span>
                  <span className="iw-badge">{notice.waterwayCode} · {notice.district}, {notice.jurisdiction}</span>
                </div>
                <p>{notice.summary}</p>
                <p style={{ fontSize: '0.86rem' }}>
                  Published: {notice.publicationDate || 'N/A'} · Effective: {notice.effectiveFrom || 'Pending'} to {notice.effectiveTo || 'Open'} · Last verified: {notice.lastVerifiedDate || 'Unverified'}
                  {notice.supersedesNoticeId && ` · Supersedes: ${notice.supersedesNoticeId}`}
                  {notice.supersededByNoticeId && ` · Superseded by: ${notice.supersededByNoticeId}`}
                </p>
                {notice.officialSourceUrl && (
                  <a href={notice.officialSourceUrl} target="_blank" rel="noopener noreferrer">
                    Verify on official portal
                  </a>
                )}
              </article>
            ))}
        </div>

        <div className="iw-panel" style={{ marginTop: '1rem' }}>
          <h3>Update & cancellation timeline</h3>
          {noticeTimeline.length === 0 ? (
            <p>No notice timeline events match the current filter.</p>
          ) : (
            <ol className="iw-timeline">
              {noticeTimeline.map((evt, idx) => (
                <li key={`${evt.noticeId}-${evt.date}-${idx}`} className="iw-timeline-item">
                  <strong>{evt.date}</strong> — <em>{evt.action}</em> ({evt.noticeStatus}) · <strong>{evt.noticeTitle}</strong>
                  <div style={{ fontSize: '0.88rem' }}>{evt.summary}</div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      {/* TAB 3: SERVICE ENQUIRY PREP */}
      <section
        id="iw-panel-enquiry"
        role="tabpanel"
        aria-labelledby="iw-tab-enquiry"
        hidden={activeTab !== 'enquiry'}
      >
        <div className="iw-panel">
          <h2>Prepare a structured service enquiry</h2>
          <p>
            Use this form to prepare a clear, structured enquiry draft before contacting the responsible authority through its official channel.
            <strong> Civic Help Setu does not transmit or submit enquiries.</strong>
          </p>

          <div className="iw-filter-grid">
            <div className="iw-field">
              <label htmlFor="iw-enq-terminal">Terminal *</label>
              <select
                id="iw-enq-terminal"
                className="iw-select"
                value={enquiryForm.terminalId}
                onChange={(e) => {
                  const chosen = terminals.find((item) => item.id === e.target.value);
                  updateEnquiryField('terminalId', e.target.value);
                  if (chosen) updateEnquiryField('jurisdiction', chosen.jurisdiction);
                }}
              >
                <option value="">Select a terminal…</option>
                {terminals.map((term) => (
                  <option key={term.id} value={term.id}>
                    {term.name} ({term.waterwayCode})
                  </option>
                ))}
              </select>
            </div>

            <div className="iw-field">
              <label htmlFor="iw-enq-type">Enquiry type *</label>
              <select
                id="iw-enq-type"
                className="iw-select"
                value={enquiryForm.enquiryType}
                onChange={(e) => updateEnquiryField('enquiryType', e.target.value)}
              >
                {ENQUIRY_TYPES.map((type) => (
                  <option key={type.id} value={type.id}>{type.label}</option>
                ))}
              </select>
            </div>

            <div className="iw-field">
              <label htmlFor="iw-enq-mode">Service category</label>
              <select
                id="iw-enq-mode"
                className="iw-select"
                value={enquiryForm.serviceCategory}
                onChange={(e) => updateEnquiryField('serviceCategory', e.target.value)}
              >
                <option value="cargo">Cargo handling</option>
                <option value="passenger">Passenger service</option>
                <option value="general">General / Notice</option>
              </select>
            </div>

            {enquiryForm.serviceCategory === 'cargo' && (
              <div className="iw-field">
                <label htmlFor="iw-enq-cargo">Cargo category (optional)</label>
                <select
                  id="iw-enq-cargo"
                  className="iw-select"
                  value={enquiryForm.cargoCategory}
                  onChange={(e) => updateEnquiryField('cargoCategory', e.target.value)}
                >
                  <option value="">Not specified</option>
                  {OFFICIAL_CARGO_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="iw-field">
              <label htmlFor="iw-enq-date">Preferred date (YYYY-MM-DD)</label>
              <input
                id="iw-enq-date"
                type="date"
                className="iw-input"
                value={enquiryForm.preferredDate}
                onChange={(e) => updateEnquiryField('preferredDate', e.target.value)}
              />
            </div>

            <div className="iw-field">
              <label htmlFor="iw-enq-org">Small business / role label (no personal IDs)</label>
              <input
                id="iw-enq-org"
                type="text"
                className="iw-input"
                value={enquiryForm.organisationLabel}
                onChange={(e) => updateEnquiryField('organisationLabel', e.target.value)}
                placeholder="e.g., Cooperative Logistics Desk"
              />
            </div>
          </div>

          <div className="iw-field" style={{ marginBottom: '0.75rem' }}>
            <label htmlFor="iw-enq-vessel">Vessel / consignment note (optional, non-sensitive)</label>
            <input
              id="iw-enq-vessel"
              type="text"
              className="iw-input"
              value={enquiryForm.vesselOrShipmentNote}
              onChange={(e) => updateEnquiryField('vesselOrShipmentNote', e.target.value)}
              placeholder="e.g., General bagged agricultural produce enquiry; no personal or security IDs"
            />
          </div>

          <div className="iw-field" style={{ marginBottom: '0.75rem' }}>
            <label htmlFor="iw-enq-summary">Enquiry question summary * (min 15 characters)</label>
            <textarea
              id="iw-enq-summary"
              className="iw-textarea"
              value={enquiryForm.questionSummary}
              onChange={(e) => updateEnquiryField('questionSummary', e.target.value)}
              placeholder="Ask about officially published handling slots, effective tariff dates, seasonal ferry timings, or notice clarification…"
            />
          </div>

          {livePiiWarning.hasPII && (
            <div className="iw-banner iw-banner-error" role="alert">
              Personal or sensitive data detected ({livePiiWarning.reasons.join(', ')}). Remove it before saving or exporting.
            </div>
          )}

          {liveRestrictedWarning.restricted && (
            <div className="iw-banner iw-banner-error" role="alert">
              Restricted navigation or security detail detected ({liveRestrictedWarning.matches.map((m) => m.label).join(', ')}). Remove it before saving or exporting.
            </div>
          )}

          <div className="iw-subbox">
            <label className="iw-control-inline">
              <input
                type="checkbox"
                checked={consentGranted}
                onChange={(e) => handleToggleConsent(e.target.checked)}
              />
              Consent to save sanitized drafts locally in this browser (`chs_inland_waterway_v1`). No personal data is stored.
            </label>
            <label className="iw-control-inline">
              <input
                type="checkbox"
                checked={reviewConfirmed}
                onChange={(e) => setReviewConfirmed(e.target.checked)}
              />
              I reviewed this draft and confirm it omits personal IDs, contact numbers, and restricted navigation details.
            </label>
          </div>

          <div className="iw-actions-row">
            <button type="button" className="iw-btn iw-btn-primary" onClick={handleSaveDraft}>
              Save draft locally
            </button>
            <button type="button" className="iw-btn" onClick={handleExportMarkdown} disabled={!reviewConfirmed}>
              Export Markdown (.md)
            </button>
            <button type="button" className="iw-btn" onClick={handleExportJson} disabled={!reviewConfirmed}>
              Export JSON (.json)
            </button>
          </div>

          {enquiryStatus && (
            <div className={`iw-banner iw-banner-${enquiryStatus.type === 'error' ? 'error' : enquiryStatus.type === 'success' ? 'success' : enquiryStatus.type === 'warning' ? 'warning' : 'info'}`} role="status" style={{ marginTop: '0.75rem' }}>
              {enquiryStatus.text}
            </div>
          )}

          {!enquiryValidation.valid && Object.keys(enquiryValidation.errors).length > 0 && (
            <ul className="iw-meta-list" style={{ color: '#991b1b' }}>
              {Object.entries(enquiryValidation.errors).map(([key, msg]) => (
                <li key={key}>{msg}</li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* TAB 4: GLOSSARY, TARIFFS & REVIEW */}
      <section
        id="iw-panel-reference"
        role="tabpanel"
        aria-labelledby="iw-tab-reference"
        hidden={activeTab !== 'reference'}
      >
        <div className="iw-panel">
          <h2>Glossary: terminal, jetty, draft & handling terms</h2>
          <div className="iw-field" style={{ maxWidth: '360px', marginBottom: '0.75rem' }}>
            <label htmlFor="iw-glossary-q">Search glossary</label>
            <input
              id="iw-glossary-q"
              type="search"
              className="iw-input"
              value={glossaryQuery}
              onChange={(e) => setGlossaryQuery(e.target.value)}
              placeholder="Search draft, jetty, Ro-Ro, LAD…"
            />
          </div>
          <dl>
            {filteredGlossary.map((item) => (
              <div key={item.term} className="iw-subbox" style={{ marginBottom: '0.5rem' }}>
                <dt style={{ fontWeight: 700 }}>
                  {item.term} <span className="iw-badge">{item.category}</span>
                </dt>
                <dd style={{ margin: '0.25rem 0 0' }}>{item.definition}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="iw-panel">
          <h2>Official tariff schedules & effective dates</h2>
          <div className="iw-table-wrap">
            <table className="iw-table">
              <thead>
                <tr>
                  <th>Terminal</th>
                  <th>Waterway / Jurisdiction</th>
                  <th>Status</th>
                  <th>Effective Date</th>
                  <th>Official Link</th>
                </tr>
              </thead>
              <tbody>
                {terminals.map((term) => (
                  <tr key={term.id}>
                    <td>{term.name}</td>
                    <td>{term.waterwayCode} · {term.jurisdiction}</td>
                    <td>{term.tariffSchedule.status.replace(/_/g, ' ')}</td>
                    <td>{term.tariffSchedule.effectiveDate || 'Not listed'}</td>
                    <td>
                      {term.tariffSchedule.officialUrl ? (
                        <a href={term.tariffSchedule.officialUrl} target="_blank" rel="noopener noreferrer">
                          {term.tariffSchedule.title}
                        </a>
                      ) : (
                        'Pending verification'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="iw-panel">
          <h2>Official sources & verification status</h2>
          <div className="iw-table-wrap">
            <table className="iw-table">
              <thead>
                <tr>
                  <th>Source / Authority</th>
                  <th>Jurisdiction</th>
                  <th>Published / Verified</th>
                  <th>Status</th>
                  <th>Missing fields</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((src) => (
                  <tr key={src.id}>
                    <td>
                      <strong>{src.sourceName}</strong>
                      <br />
                      {src.hasOfficialUrl ? (
                        <a href={src.url} target="_blank" rel="noopener noreferrer">{src.url}</a>
                      ) : (
                        <span>No official URL attached</span>
                      )}
                    </td>
                    <td>{src.jurisdiction}</td>
                    <td>
                      Pub: {src.publicationDate || 'N/A'}<br />
                      Eff: {src.effectiveDate || 'N/A'}<br />
                      Verified: {src.lastVerifiedDate || 'Unverified'}
                    </td>
                    <td>
                      <span className={`iw-badge ${src.freshness.isStale ? 'iw-badge-stale' : 'iw-badge-current'}`}>
                        {src.freshness.status}
                      </span>{' '}
                      {src.hasConflict && <span className="iw-badge iw-badge-conflict">conflict</span>}
                    </td>
                    <td>{src.missingFields.length > 0 ? src.missingFields.join(', ') : 'None'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {isReviewer && reviewQueue && (
          <div className="iw-panel">
            <h2>Editorial Review Queue (Admin / Reviewer Only)</h2>
            <p>
              Unresolved conflicts or sources without valid official HTTPS URLs cannot be approved.
            </p>
            {reviewMessage && (
              <div className="iw-banner iw-banner-info" role="status">{reviewMessage}</div>
            )}
            <ul className="iw-meta-list">
              {reviewQueue.sources.map((s) => (
                <li key={s.id} style={{ marginBottom: '0.45rem' }}>
                  <strong>{s.sourceName}</strong> — {s.reviewStatus} {s.hasConflict ? '(conflict)' : ''}{' '}
                  <button
                    type="button"
                    className="iw-btn"
                    onClick={() => handleModeratorAttemptApprove('source', s.id)}
                  >
                    Try approve
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </main>
  );
}
