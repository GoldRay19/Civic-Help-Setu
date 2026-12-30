import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './government-iti-admission-counselling.css';
import {
  DEFAULT_MAX_NOTICE_AGE_DAYS,
  STORAGE_KEY,
  buildPreparationSummary,
  detectSensitiveData,
  evaluateDeadlineStatus,
  evaluateNoticeFreshness,
  filterTrades,
  getDomainTrustInfo,
  isValidHttpsUrl,
  loadSavedState,
  partitionNoticesForDisplay,
  resolveStateConfig,
  saveState,
  validateInstituteContact,
  validateNoticeEntry,
  validateStateSourceConfig,
} from './governmentItiAdmissionHelpers.js';

const EMPTY_LIST = [];

const TABS = [
  { id: 'stages', label: 'Admission stages' },
  { id: 'trades', label: 'Trade guide' },
  { id: 'documents', label: 'Document checklist' },
  { id: 'deadlines', label: 'Deadlines & notices' },
  { id: 'sources', label: 'State sources' },
  { id: 'contacts', label: 'Institute contacts' },
];

const EMPTY_STATE_FORM = {
  stateName: '',
  authority: '',
  portalUrl: '',
  lastVerified: '',
  cycleLabel: '',
  deadlineDate: '',
  contactNote: '',
};

const EMPTY_NOTICE_FORM = {
  title: '',
  authority: '',
  jurisdiction: '',
  noticeType: 'admission',
  cycleYear: '',
  publishedAt: '',
  lastVerified: '',
  deadlineDate: '',
  status: 'verified',
  sourceUrl: '',
  summary: '',
};

const EMPTY_CONTACT_FORM = {
  instituteName: '',
  district: '',
  officialUrl: '',
  lastVerified: '',
  officeHoursNote: '',
};

function makeLocalId(prefix) {
  return globalThis.crypto?.randomUUID?.()
    || `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getSafeStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function SafeExternalLink({ url, children, className = 'iti-link' }) {
  if (!isValidHttpsUrl(url)) {
    return <span className="iti-muted">Official URL unavailable or invalid (link withheld)</span>;
  }
  return (
    <a href={url.trim()} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <span className="iti-sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function badgeModifier(status) {
  if (status === 'current' || status === 'verified' || status === 'gov') return 'iti-badge--ok';
  if (status === 'urgent' || status === 'outdated' || status === 'state-council' || status === 'external-verify' || status === 'unverified') {
    return 'iti-badge--warn';
  }
  if (status === 'expired' || status === 'superseded' || status === 'passed' || status === 'invalid-url' || status === 'invalid-date') {
    return 'iti-badge--danger';
  }
  return 'iti-badge--muted';
}

export default function GovernmentItiAdmissionCounsellingGuide({
  guide,
  asOfDate = guide?.defaultAsOfDate || '2026-12-30',
}) {
  const maxNoticeAgeDays = guide?.maxNoticeAgeDays || DEFAULT_MAX_NOTICE_AGE_DAYS;
  const statesAndUts = guide?.statesAndUts ?? EMPTY_LIST;
  const nationalSources = guide?.nationalSources ?? EMPTY_LIST;
  const preloadedStateConfigs = guide?.stateSourceConfigs ?? EMPTY_LIST;
  const stages = guide?.admissionStages ?? EMPTY_LIST;
  const trades = guide?.trades ?? EMPTY_LIST;
  const documents = guide?.documentChecklist ?? EMPTY_LIST;
  const initialNotices = guide?.initialNotices ?? EMPTY_LIST;

  const [initialLoaded] = useState(() => loadSavedState(getSafeStorage(), STORAGE_KEY));
  const [savedData, setSavedData] = useState(initialLoaded.data);
  const [storageWarning, setStorageWarning] = useState(initialLoaded.warning);

  const [activeTab, setActiveTab] = useState('stages');
  const [statusMessage, setStatusMessage] = useState('');
  const [exportError, setExportError] = useState('');

  const [tradeFilters, setTradeFilters] = useState({
    query: '',
    type: 'all',
    education: 'all',
    duration: 'all',
  });
  const [docFilter, setDocFilter] = useState('all');
  const [showQuarantined, setShowQuarantined] = useState(false);

  const [stateForm, setStateForm] = useState(() => ({
    ...EMPTY_STATE_FORM,
    stateName: initialLoaded.data.selectedState || 'Maharashtra',
    lastVerified: asOfDate,
  }));
  const [stateErrors, setStateErrors] = useState([]);

  const [noticeForm, setNoticeForm] = useState(() => ({
    ...EMPTY_NOTICE_FORM,
    jurisdiction: initialLoaded.data.selectedState || '',
    lastVerified: asOfDate,
  }));
  const [noticeErrors, setNoticeErrors] = useState([]);

  const [contactForm, setContactForm] = useState(() => ({
    ...EMPTY_CONTACT_FORM,
    lastVerified: asOfDate,
  }));
  const [contactErrors, setContactErrors] = useState([]);

  const tabRefs = useRef([]);

  function updateSavedData(updater) {
    setSavedData((current) => {
      const next = typeof updater === 'function' ? updater(current) : updater;
      const result = saveState(getSafeStorage(), next, STORAGE_KEY);
      if (!result.ok) {
        setStorageWarning(result.error);
      }
      return next;
    });
  }

  const activeStateConfig = useMemo(
    () => resolveStateConfig(savedData.selectedState, preloadedStateConfigs, savedData.customStateConfigs),
    [savedData.selectedState, preloadedStateConfigs, savedData.customStateConfigs],
  );

  const activeStateDeadline = useMemo(
    () => evaluateDeadlineStatus(activeStateConfig.deadlineDate, asOfDate),
    [activeStateConfig.deadlineDate, asOfDate],
  );

  const combinedNotices = useMemo(
    () => [...initialNotices, ...savedData.customNotices],
    [initialNotices, savedData.customNotices],
  );

  const { currentNotices, quarantinedNotices, hiddenOutdatedCount } = useMemo(
    () => partitionNoticesForDisplay(combinedNotices, asOfDate, maxNoticeAgeDays),
    [combinedNotices, asOfDate, maxNoticeAgeDays],
  );

  const filteredTrades = useMemo(
    () => filterTrades(trades, tradeFilters),
    [trades, tradeFilters],
  );

  const comparedTrades = useMemo(
    () => trades.filter((trade) => savedData.savedTradeIds.includes(trade.id)),
    [trades, savedData.savedTradeIds],
  );

  const filteredDocs = useMemo(() => {
    if (docFilter === 'usually-required') {
      return documents.filter((doc) => doc.requiredType === 'usually-required');
    }
    if (docFilter === 'conditional') {
      return documents.filter((doc) => doc.requiredType === 'conditional');
    }
    if (docFilter === 'remaining') {
      return documents.filter((doc) => !savedData.checkedDocs.includes(doc.id));
    }
    return documents;
  }, [documents, docFilter, savedData.checkedDocs]);

  const stageProgressPercent = Math.round(
    (savedData.checkedStages.filter((id) => stages.some((stage) => stage.id === id)).length
      / Math.max(stages.length, 1))
      * 100,
  );
  const docProgressPercent = Math.round(
    (savedData.checkedDocs.filter((id) => documents.some((doc) => doc.id === id)).length
      / Math.max(documents.length, 1))
      * 100,
  );

  const noteSensitiveFindings = useMemo(
    () => detectSensitiveData(savedData.personalNote),
    [savedData.personalNote],
  );

  const summaryText = useMemo(
    () => buildPreparationSummary({
      guideTitle: guide.title,
      selectedState: savedData.selectedState,
      stateConfig: activeStateConfig,
      stages,
      checkedStages: savedData.checkedStages,
      documents,
      checkedDocs: savedData.checkedDocs,
      trades,
      savedTradeIds: savedData.savedTradeIds,
      currentNotices,
      quarantinedCount: quarantinedNotices.length,
      savedContacts: savedData.savedContacts,
      personalNote: savedData.personalNote,
      asOfDate,
    }),
    [
      guide.title,
      savedData.selectedState,
      activeStateConfig,
      stages,
      savedData.checkedStages,
      documents,
      savedData.checkedDocs,
      trades,
      savedData.savedTradeIds,
      currentNotices,
      quarantinedNotices.length,
      savedData.savedContacts,
      savedData.personalNote,
      asOfDate,
    ],
  );

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleSelectState(nextState) {
    updateSavedData((current) => ({ ...current, selectedState: nextState }));
    setStateForm((current) => ({ ...current, stateName: nextState }));
    setNoticeForm((current) => ({ ...current, jurisdiction: nextState }));
    setStatusMessage(`Jurisdiction changed to ${nextState}. Confirm current notices and seat rules on the official portal.`);
  }

  function toggleStage(stageId) {
    updateSavedData((current) => ({
      ...current,
      checkedStages: current.checkedStages.includes(stageId)
        ? current.checkedStages.filter((id) => id !== stageId)
        : [...current.checkedStages, stageId],
    }));
  }

  function toggleDocument(docId) {
    updateSavedData((current) => ({
      ...current,
      checkedDocs: current.checkedDocs.includes(docId)
        ? current.checkedDocs.filter((id) => id !== docId)
        : [...current.checkedDocs, docId],
    }));
  }

  function toggleCompareTrade(tradeId) {
    if (savedData.savedTradeIds.includes(tradeId)) {
      updateSavedData((current) => ({
        ...current,
        savedTradeIds: current.savedTradeIds.filter((id) => id !== tradeId),
      }));
      setStatusMessage('Trade removed from your comparison shortlist.');
      return;
    }
    if (savedData.savedTradeIds.length >= 3) {
      setStatusMessage('You can compare up to 3 shortlisted trades at a time. Remove one first.');
      return;
    }
    updateSavedData((current) => ({
      ...current,
      savedTradeIds: [...current.savedTradeIds, tradeId],
    }));
    setStatusMessage('Trade added to your comparison shortlist.');
  }

  function handleSaveStateConfig(event) {
    event.preventDefault();
    const validation = validateStateSourceConfig(stateForm, asOfDate);
    setStateErrors(validation.errors);
    if (!validation.valid) return;

    const cleanState = stateForm.stateName.trim();
    const record = {
      stateName: cleanState,
      authority: stateForm.authority.trim(),
      portalUrl: stateForm.portalUrl.trim(),
      lastVerified: stateForm.lastVerified.trim(),
      cycleLabel: stateForm.cycleLabel.trim() || 'Confirm current academic cycle on portal',
      deadlineDate: stateForm.deadlineDate.trim(),
      contactNote: stateForm.contactNote.trim() || 'Configured locally by user — verify independently.',
      status: 'verified',
      domainTier: getDomainTrustInfo(stateForm.portalUrl).tier,
      admissionMode: 'User-configured official State/UT portal',
    };

    updateSavedData((current) => ({
      ...current,
      selectedState: cleanState,
      customStateConfigs: {
        ...current.customStateConfigs,
        [cleanState]: record,
      },
    }));
    setStateErrors([]);
    setStatusMessage(`Saved official source configuration for ${cleanState} on this device.`);
  }

  function handleResetStateConfig(stateName) {
    updateSavedData((current) => {
      const next = { ...current.customStateConfigs };
      delete next[stateName];
      return { ...current, customStateConfigs: next };
    });
    setStatusMessage(`Reverted ${stateName} to the default guide configuration.`);
  }

  function handleAddNotice(event) {
    event.preventDefault();
    const validation = validateNoticeEntry(noticeForm, asOfDate);
    setNoticeErrors(validation.errors);
    if (!validation.valid) return;

    const parsedYear = noticeForm.cycleYear.trim() ? Number(noticeForm.cycleYear.trim()) : null;
    const entry = {
      id: makeLocalId('notice'),
      title: noticeForm.title.trim(),
      authority: noticeForm.authority.trim(),
      jurisdiction: noticeForm.jurisdiction.trim() || savedData.selectedState || 'State / UT-specific',
      stateName: savedData.selectedState || 'State / UT-specific',
      noticeType: noticeForm.noticeType,
      cycleYear: parsedYear,
      publishedAt: noticeForm.publishedAt.trim(),
      lastVerified: noticeForm.lastVerified.trim(),
      deadlineDate: noticeForm.deadlineDate.trim(),
      status: noticeForm.status,
      sourceUrl: noticeForm.sourceUrl.trim(),
      summary: noticeForm.summary.trim() || 'User-recorded official notice reference.',
      isCustom: true,
    };

    const freshness = evaluateNoticeFreshness(entry, asOfDate, maxNoticeAgeDays);
    updateSavedData((current) => ({ ...current, customNotices: [entry, ...current.customNotices] }));
    setNoticeErrors([]);
    setNoticeForm({
      ...EMPTY_NOTICE_FORM,
      jurisdiction: savedData.selectedState || '',
      lastVerified: asOfDate,
    });
    if (freshness.canTreatAsCurrent) {
      setStatusMessage('Notice added under Current verified notices.');
    } else {
      setShowQuarantined(true);
      setStatusMessage(`Notice saved in Outdated / Quarantined notices (${freshness.label}) and blocked from appearing current.`);
    }
  }

  function removeCustomNotice(noticeId) {
    updateSavedData((current) => ({
      ...current,
      customNotices: current.customNotices.filter((item) => item.id !== noticeId),
    }));
    setStatusMessage('Removed local notice entry.');
  }

  function handleAddContact(event) {
    event.preventDefault();
    const validation = validateInstituteContact(contactForm, asOfDate);
    setContactErrors(validation.errors);
    if (!validation.valid) return;

    const entry = {
      id: makeLocalId('contact'),
      instituteName: contactForm.instituteName.trim(),
      district: contactForm.district.trim(),
      stateName: savedData.selectedState,
      officialUrl: contactForm.officialUrl.trim(),
      lastVerified: contactForm.lastVerified.trim(),
      officeHoursNote: contactForm.officeHoursNote.trim(),
    };
    updateSavedData((current) => ({ ...current, savedContacts: [entry, ...current.savedContacts] }));
    setContactForm({ ...EMPTY_CONTACT_FORM, lastVerified: asOfDate });
    setContactErrors([]);
    setStatusMessage('Saved official institute contact link locally.');
  }

  function removeContact(contactId) {
    updateSavedData((current) => ({
      ...current,
      savedContacts: current.savedContacts.filter((item) => item.id !== contactId),
    }));
    setStatusMessage('Removed saved institute contact.');
  }

  async function handleCopySummary() {
    setExportError('');
    if (noteSensitiveFindings.length > 0) {
      setExportError(`Copy blocked — remove possible sensitive information from notes first (${noteSensitiveFindings.join(', ')}).`);
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(summaryText);
      setStatusMessage('Preparation summary copied to clipboard.');
    } catch {
      setExportError('Clipboard is unavailable in this browser. Use Download note (.txt) instead.');
    }
  }

  function handleDownloadSummary() {
    setExportError('');
    if (noteSensitiveFindings.length > 0) {
      setExportError(`Download blocked — remove possible sensitive information from notes first (${noteSensitiveFindings.join(', ')}).`);
      return;
    }
    try {
      const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'government-iti-admission-preparation.txt';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusMessage('Preparation summary downloaded.');
    } catch {
      setExportError('Download failed in this browser environment. Try copying the note text manually.');
    }
  }

  function handlePrintSummary() {
    setExportError('');
    if (noteSensitiveFindings.length > 0) {
      setExportError(`Print blocked — remove possible sensitive information from notes first (${noteSensitiveFindings.join(', ')}).`);
      return;
    }
    try {
      window.print();
    } catch {
      setExportError('Printing failed or is unavailable. Use Download note (.txt) instead.');
    }
  }

  function handleResetAll() {
    updateSavedData({
      selectedState: 'Maharashtra',
      checkedStages: [],
      checkedDocs: [],
      savedTradeIds: [],
      customStateConfigs: {},
      customNotices: [],
      savedContacts: [],
      personalNote: '',
    });
    setExportError('');
    setStatusMessage('All local checklist progress, custom sources, notices, contacts, and notes have been cleared.');
  }

  const activeTrust = getDomainTrustInfo(activeStateConfig.portalUrl);

  return (
    <div className="iti-guide">
      <div className="iti-top-nav">
        <Link to="/nsoc26-guides" className="iti-back-link">← All service guides</Link>
        <span className="iti-meta-pill">Last verified: {guide.lastVerified} · Freshness limit: {maxNoticeAgeDays} days</span>
      </div>

      <header className="iti-hero">
        <div className="iti-hero-eyebrow">
          <span className="iti-tag">Public service guide</span>
          <span className="iti-tag">State / UT-specific rules</span>
        </div>
        <h1>{guide.title}</h1>
        <p className="iti-hero-summary">{guide.summary}</p>
        <p className="iti-hero-focus">{guide.focus}</p>

        <div className="iti-jurisdiction-bar">
          <label htmlFor="iti-state-select">Your State / UT</label>
          <select
            id="iti-state-select"
            value={savedData.selectedState}
            onChange={(event) => handleSelectState(event.target.value)}
          >
            {statesAndUts.map((stateName) => (
              <option key={stateName} value={stateName}>{stateName}</option>
            ))}
          </select>
          <div className="iti-jurisdiction-meta">
            <span className={`iti-badge ${badgeModifier(activeStateConfig.portalUrl ? activeTrust.tier : 'unavailable')}`}>
              {activeStateConfig.portalUrl ? activeTrust.label : 'Portal not pre-verified — configure below'}
            </span>
            {activeStateConfig.portalUrl && (
              <SafeExternalLink url={activeStateConfig.portalUrl}>
                Official portal ({activeStateConfig.stateName})
              </SafeExternalLink>
            )}
          </div>
        </div>
      </header>

      <section className="iti-disclaimer" role="note" aria-label="Official accuracy and privacy notice">
        <strong>Independent preparation guide — no guarantees:</strong> {guide.jurisdictionNote} This tool does not submit applications, confirm eligibility, reserve seats, or display live merit lists. Do <strong>not</strong> enter Aadhaar, PAN, phone numbers, emails, passwords, OTPs, bank accounts, or application IDs.
      </section>

      {storageWarning && (
        <div className="iti-alert iti-alert--warn" role="alert">
          {storageWarning}
        </div>
      )}

      <div className="iti-status-strip" aria-label="Preparation overview">
        <div className="iti-stat">
          <span className="iti-stat-label">Stages ready</span>
          <strong className="iti-stat-value">{savedData.checkedStages.filter((id) => stages.some((s) => s.id === id)).length}/{stages.length}</strong>
        </div>
        <div className="iti-stat">
          <span className="iti-stat-label">Documents ready</span>
          <strong className="iti-stat-value">{savedData.checkedDocs.filter((id) => documents.some((d) => d.id === id)).length}/{documents.length}</strong>
        </div>
        <div className="iti-stat">
          <span className="iti-stat-label">Trades shortlisted</span>
          <strong className="iti-stat-value">{comparedTrades.length}/3</strong>
        </div>
        <div className="iti-stat">
          <span className="iti-stat-label">Current verified notices</span>
          <strong className="iti-stat-value">{currentNotices.length}</strong>
        </div>
      </div>

      <div className="iti-tablist" role="tablist" aria-label="ITI admission counselling sections">
        {TABS.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => { tabRefs.current[index] = el; }}
              id={`iti-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`iti-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              className={`iti-tab ${isSelected ? 'iti-tab--active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <p className="iti-live-status" aria-live="polite">{statusMessage}</p>

      {activeTab === 'stages' && (
        <section
          id="iti-panel-stages"
          role="tabpanel"
          aria-labelledby="iti-tab-stages"
          className="iti-panel"
        >
          <div className="iti-panel-head">
            <div>
              <h2>Admission stages for {savedData.selectedState}</h2>
              <p className="iti-muted">Work through each stage in order. Progress stays only on this device.</p>
            </div>
            <strong>{stageProgressPercent}% complete</strong>
          </div>
          <div
            className="iti-progress"
            role="progressbar"
            aria-label="Admission stages completion"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={stageProgressPercent}
          >
            <span style={{ width: `${stageProgressPercent}%` }} />
          </div>

          <ol className="iti-stage-list">
            {stages.map((stage) => {
              const checked = savedData.checkedStages.includes(stage.id);
              return (
                <li key={stage.id} className={`iti-stage-card ${checked ? 'iti-stage-card--done' : ''}`}>
                  <div className="iti-stage-head">
                    <label className="iti-check-label">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleStage(stage.id)}
                      />
                      <span>
                        <span className="iti-stage-num">Stage {stage.order}</span>
                        <h3>{stage.title}</h3>
                      </span>
                    </label>
                  </div>
                  <p>{stage.summary}</p>
                  <ul className="iti-bullet-list">
                    {stage.actions.map((action) => <li key={action}>{action}</li>)}
                  </ul>
                  <p className="iti-watchout"><strong>Watch out:</strong> {stage.watchOut}</p>
                </li>
              );
            })}
          </ol>

          <div className="iti-subpanel">
            <h3>Common situations & next steps</h3>
            <div className="iti-grid-3">
              {guide.scenarios.map((scenario) => (
                <article key={scenario.title} className="iti-mini-card">
                  <h4>{scenario.title}</h4>
                  <p>{scenario.response}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'trades' && (
        <section
          id="iti-panel-trades"
          role="tabpanel"
          aria-labelledby="iti-tab-trades"
          className="iti-panel"
        >
          <div className="iti-panel-head">
            <div>
              <h2>Trade selection guide (DGT CTS reference)</h2>
              <p className="iti-muted">Filter by minimum education, trade group, duration, or keyword. Confirm NCVT/SCVT affiliation, active shifts, and exact seat availability on your official State/UT prospectus.</p>
            </div>
            <span className="iti-badge iti-badge--ok">Verified {guide.lastVerified}</span>
          </div>

          <div className="iti-filter-grid">
            <label htmlFor="iti-trade-search">
              Search trades
              <input
                id="iti-trade-search"
                type="search"
                value={tradeFilters.query}
                placeholder="e.g. wiring, CAD, computer, welding"
                onChange={(event) => setTradeFilters((curr) => ({ ...curr, query: event.target.value }))}
              />
            </label>
            <label htmlFor="iti-trade-education">
              Your qualification
              <select
                id="iti-trade-education"
                value={tradeFilters.education}
                onChange={(event) => setTradeFilters((curr) => ({ ...curr, education: event.target.value }))}
              >
                <option value="all">All qualifications</option>
                <option value="8th">8th pass</option>
                <option value="10th">10th pass (any subjects)</option>
                <option value="10th-science-math">10th pass with Science & Maths</option>
              </select>
            </label>
            <label htmlFor="iti-trade-type">
              Trade type
              <select
                id="iti-trade-type"
                value={tradeFilters.type}
                onChange={(event) => setTradeFilters((curr) => ({ ...curr, type: event.target.value }))}
              >
                <option value="all">Engineering & Non-Engineering</option>
                <option value="Engineering">Engineering</option>
                <option value="Non-Engineering">Non-Engineering</option>
              </select>
            </label>
            <label htmlFor="iti-trade-duration">
              Duration
              <select
                id="iti-trade-duration"
                value={tradeFilters.duration}
                onChange={(event) => setTradeFilters((curr) => ({ ...curr, duration: event.target.value }))}
              >
                <option value="all">1 or 2 years</option>
                <option value="1">1 year</option>
                <option value="2">2 years</option>
              </select>
            </label>
          </div>

          {comparedTrades.length > 0 && (
            <div className="iti-subpanel iti-compare-box" aria-label="Shortlisted trade comparison">
              <div className="iti-panel-head">
                <h3>Comparing shortlisted trades ({comparedTrades.length}/3)</h3>
                <button
                  type="button"
                  className="iti-btn iti-btn--secondary"
                  onClick={() => updateSavedData((curr) => ({ ...curr, savedTradeIds: [] }))}
                >
                  Clear shortlist
                </button>
              </div>
              <div className="iti-table-wrap">
                <table className="iti-table">
                  <thead>
                    <tr>
                      <th scope="col">Trade</th>
                      <th scope="col">Type</th>
                      <th scope="col">Duration</th>
                      <th scope="col">Minimum education</th>
                      <th scope="col">Typical work contexts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparedTrades.map((trade) => (
                      <tr key={trade.id}>
                        <th scope="row">{trade.name}</th>
                        <td>{trade.type}</td>
                        <td>{trade.durationYears} yr</td>
                        <td>{trade.minEducation}</td>
                        <td>{trade.workContexts}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <p className="iti-muted" aria-live="polite">
            Showing {filteredTrades.length} of {trades.length} reference trades.
          </p>

          {filteredTrades.length === 0 ? (
            <div className="iti-empty">
              <h3>No trades match your filters</h3>
              <p>Try widening the education level, duration, or search keyword.</p>
              <button
                type="button"
                className="iti-btn iti-btn--secondary"
                onClick={() => setTradeFilters({ query: '', type: 'all', education: 'all', duration: 'all' })}
              >
                Reset trade filters
              </button>
            </div>
          ) : (
            <div className="iti-card-grid">
              {filteredTrades.map((trade) => {
                const isShortlisted = savedData.savedTradeIds.includes(trade.id);
                return (
                  <article key={trade.id} className="iti-card">
                    <div className="iti-card-top">
                      <span className="iti-badge iti-badge--muted">{trade.type}</span>
                      <span className="iti-badge iti-badge--muted">{trade.durationYears} {trade.durationYears === 1 ? 'year' : 'years'}</span>
                    </div>
                    <h3>{trade.name}</h3>
                    <p className="iti-muted">Sector: {trade.sector}</p>
                    <p><strong>Typical eligibility:</strong> {trade.minEducation}</p>
                    <p><strong>Age norm:</strong> {trade.minAgeNote}</p>
                    <p><strong>Skills focus:</strong> {trade.skillsFocus}</p>
                    <p><strong>Work contexts:</strong> {trade.workContexts}</p>
                    <p className="iti-muted"><strong>Safety / fit check:</strong> {trade.safetyAndFitNotes}</p>
                    <div className="iti-card-footer">
                      <div className="iti-source-meta">
                        <SafeExternalLink url={trade.officialSourceUrl}>DGT / BharatSkills reference</SafeExternalLink>
                        <small>Verified {trade.lastVerified}</small>
                      </div>
                      <button
                        type="button"
                        className={`iti-btn ${isShortlisted ? 'iti-btn--primary' : 'iti-btn--secondary'}`}
                        aria-pressed={isShortlisted}
                        onClick={() => toggleCompareTrade(trade.id)}
                      >
                        {isShortlisted ? 'Shortlisted' : 'Compare'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'documents' && (
        <section
          id="iti-panel-documents"
          role="tabpanel"
          aria-labelledby="iti-tab-documents"
          className="iti-panel"
        >
          <div className="iti-panel-head">
            <div>
              <h2>Document verification checklist</h2>
              <p className="iti-muted">Prepare physical originals and required self-attested copies for reporting. Exact formats depend on your State/UT prospectus.</p>
            </div>
            <strong>{docProgressPercent}% ready</strong>
          </div>
          <div
            className="iti-progress"
            role="progressbar"
            aria-label="Document checklist completion"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={docProgressPercent}
          >
            <span style={{ width: `${docProgressPercent}%` }} />
          </div>

          <div className="iti-pill-row" role="group" aria-label="Filter documents">
            {[
              { id: 'all', label: 'All documents' },
              { id: 'usually-required', label: 'Usually required' },
              { id: 'conditional', label: 'Conditional / if claiming' },
              { id: 'remaining', label: 'Still pending' },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                className={`iti-pill ${docFilter === option.id ? 'iti-pill--active' : ''}`}
                aria-pressed={docFilter === option.id}
                onClick={() => setDocFilter(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="iti-checklist">
            {filteredDocs.length === 0 ? (
              <div className="iti-empty">
                <h3>No documents in this filter</h3>
                <button type="button" className="iti-btn iti-btn--secondary" onClick={() => setDocFilter('all')}>
                  Show all documents
                </button>
              </div>
            ) : (
              filteredDocs.map((doc) => {
                const checked = savedData.checkedDocs.includes(doc.id);
                return (
                  <label key={doc.id} className={`iti-check-item ${checked ? 'iti-check-item--done' : ''}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDocument(doc.id)}
                    />
                    <span>
                      <span className="iti-check-meta">
                        <span className="iti-badge iti-badge--muted">{doc.group}</span>
                        <span className={`iti-badge ${doc.requiredType === 'usually-required' ? 'iti-badge--ok' : 'iti-badge--warn'}`}>
                          {doc.requiredType === 'usually-required' ? 'Usually required' : 'Conditional'}
                        </span>
                      </span>
                      <strong>{doc.label}</strong>
                      <small>{doc.detail}</small>
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </section>
      )}

      {activeTab === 'deadlines' && (
        <section
          id="iti-panel-deadlines"
          role="tabpanel"
          aria-labelledby="iti-tab-deadlines"
          className="iti-panel"
        >
          <div className="iti-panel-head">
            <div>
              <h2>Deadlines & notice freshness check</h2>
              <p className="iti-muted">
                As-of check date: <strong>{asOfDate}</strong>. Notices older than {maxNoticeAgeDays} days, from a prior admission cycle, past deadline, marked superseded, missing a valid HTTPS URL, or missing verification dates are automatically blocked from appearing current.
              </p>
            </div>
          </div>

          <div className="iti-deadline-card">
            <h3>Selected jurisdiction deadline ({savedData.selectedState})</h3>
            <p className={`iti-badge ${badgeModifier(activeStateDeadline.status)}`}>
              {activeStateDeadline.label}
            </p>
            <p className="iti-muted">
              Portal last verified: {activeStateConfig.lastVerified || 'Unverified'} · Cycle: {activeStateConfig.cycleLabel}
            </p>
            {activeStateConfig.portalUrl && (
              <SafeExternalLink url={activeStateConfig.portalUrl}>
                Check live schedule on {activeStateConfig.stateName} portal
              </SafeExternalLink>
            )}
          </div>

          <div className="iti-subpanel">
            <h3>Current verified notices ({currentNotices.length})</h3>
            {currentNotices.length === 0 ? (
              <div className="iti-empty">
                <p>No verified current notices are available. Check your official State/UT portal directly.</p>
              </div>
            ) : (
              <div className="iti-card-grid">
                {currentNotices.map((notice) => (
                  <article key={notice.id} className="iti-card">
                    <div className="iti-card-top">
                      <span className="iti-badge iti-badge--ok">{notice.assessment.label}</span>
                      <span className="iti-badge iti-badge--muted">{notice.jurisdiction}</span>
                    </div>
                    <h4>{notice.title}</h4>
                    <p><strong>Authority:</strong> {notice.authority}</p>
                    <p>{notice.summary}</p>
                    <p className="iti-muted">
                      Last verified: {notice.lastVerified}
                      {notice.deadlineDate ? ` · Deadline: ${notice.deadlineDate}` : ' · No fixed closing date'}
                    </p>
                    <div className="iti-card-footer">
                      <SafeExternalLink url={notice.sourceUrl}>View official source</SafeExternalLink>
                      {notice.isCustom && (
                        <button type="button" className="iti-btn iti-btn--secondary" onClick={() => removeCustomNotice(notice.id)}>
                          Remove
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="iti-subpanel">
            <div className="iti-panel-head">
              <div>
                <h3>Quarantined: outdated, expired, superseded & unavailable ({quarantinedNotices.length})</h3>
                <p className="iti-muted">{hiddenOutdatedCount} outdated/expired/superseded notice(s) are strictly excluded from the Current section above.</p>
              </div>
              <button
                type="button"
                className="iti-btn iti-btn--secondary"
                aria-expanded={showQuarantined}
                onClick={() => setShowQuarantined((open) => !open)}
              >
                {showQuarantined ? 'Hide archived notices' : 'Inspect archived notices'}
              </button>
            </div>

            {showQuarantined && (
              <div className="iti-card-grid">
                {quarantinedNotices.map((notice) => (
                  <article key={notice.id} className="iti-card iti-card--archived">
                    <div className="iti-card-top">
                      <span className={`iti-badge ${badgeModifier(notice.assessment.status)}`}>
                        {notice.assessment.label}
                      </span>
                      <span className="iti-badge iti-badge--muted">{notice.jurisdiction}</span>
                    </div>
                    <h4>{notice.title}</h4>
                    <p><strong>Why blocked from current:</strong> {notice.assessment.reason}</p>
                    <p>{notice.summary}</p>
                    <p className="iti-muted">
                      Last verified: {notice.lastVerified || 'Unavailable'}
                      {notice.deadlineDate ? ` · Listed deadline: ${notice.deadlineDate}` : ''}
                    </p>
                    <div className="iti-card-footer">
                      {notice.sourceUrl ? (
                        <SafeExternalLink url={notice.sourceUrl}>Original URL (historical only)</SafeExternalLink>
                      ) : (
                        <span className="iti-muted">No live URL bundled</span>
                      )}
                      {notice.isCustom && (
                        <button type="button" className="iti-btn iti-btn--secondary" onClick={() => removeCustomNotice(notice.id)}>
                          Remove
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <form className="iti-subpanel iti-form" onSubmit={handleAddNotice} noValidate>
            <h3>Record & verify an official admission notice</h3>
            <p className="iti-muted">Outdated dates, past deadlines, superseded notices, or invalid URLs will be rejected or quarantined automatically.</p>
            {noticeErrors.length > 0 && (
              <div className="iti-alert iti-alert--danger" role="alert">
                <ul>{noticeErrors.map((err) => <li key={err}>{err}</li>)}</ul>
              </div>
            )}
            <div className="iti-form-grid">
              <label htmlFor="iti-notice-title">
                Notice title
                <input
                  id="iti-notice-title"
                  type="text"
                  value={noticeForm.title}
                  onChange={(e) => setNoticeForm((c) => ({ ...c, title: e.target.value }))}
                  placeholder="e.g. Round 1 Counselling Schedule"
                />
              </label>
              <label htmlFor="iti-notice-authority">
                Issuing authority
                <input
                  id="iti-notice-authority"
                  type="text"
                  value={noticeForm.authority}
                  onChange={(e) => setNoticeForm((c) => ({ ...c, authority: e.target.value }))}
                  placeholder="e.g. DVET Maharashtra"
                />
              </label>
              <label htmlFor="iti-notice-url">
                Official HTTPS URL
                <input
                  id="iti-notice-url"
                  type="url"
                  value={noticeForm.sourceUrl}
                  onChange={(e) => setNoticeForm((c) => ({ ...c, sourceUrl: e.target.value }))}
                  placeholder="https://..."
                />
              </label>
              <label htmlFor="iti-notice-verified">
                Last-verified date
                <input
                  id="iti-notice-verified"
                  type="date"
                  value={noticeForm.lastVerified}
                  onChange={(e) => setNoticeForm((c) => ({ ...c, lastVerified: e.target.value }))}
                />
              </label>
              <label htmlFor="iti-notice-deadline">
                Closing deadline (optional)
                <input
                  id="iti-notice-deadline"
                  type="date"
                  value={noticeForm.deadlineDate}
                  onChange={(e) => setNoticeForm((c) => ({ ...c, deadlineDate: e.target.value }))}
                />
              </label>
              <label htmlFor="iti-notice-cycle">
                Admission cycle year (optional)
                <input
                  id="iti-notice-cycle"
                  type="text"
                  inputMode="numeric"
                  value={noticeForm.cycleYear}
                  onChange={(e) => setNoticeForm((c) => ({ ...c, cycleYear: e.target.value }))}
                  placeholder="e.g. 2026"
                />
              </label>
              <label htmlFor="iti-notice-status">
                Notice status
                <select
                  id="iti-notice-status"
                  value={noticeForm.status}
                  onChange={(e) => setNoticeForm((c) => ({ ...c, status: e.target.value }))}
                >
                  <option value="verified">Verified active</option>
                  <option value="unverified">Unverified</option>
                  <option value="superseded">Superseded by corrigendum</option>
                </select>
              </label>
              <label htmlFor="iti-notice-jurisdiction">
                Jurisdiction label
                <input
                  id="iti-notice-jurisdiction"
                  type="text"
                  value={noticeForm.jurisdiction}
                  onChange={(e) => setNoticeForm((c) => ({ ...c, jurisdiction: e.target.value }))}
                />
              </label>
            </div>
            <label htmlFor="iti-notice-summary" className="iti-field-full">
              Brief factual summary (no personal identifiers)
              <textarea
                id="iti-notice-summary"
                rows={2}
                value={noticeForm.summary}
                onChange={(e) => setNoticeForm((c) => ({ ...c, summary: e.target.value }))}
              />
            </label>
            <button type="submit" className="iti-btn iti-btn--primary">Validate & save notice</button>
          </form>
        </section>
      )}

      {activeTab === 'sources' && (
        <section
          id="iti-panel-sources"
          role="tabpanel"
          aria-labelledby="iti-tab-sources"
          className="iti-panel"
        >
          <h2>Authoritative national & State/UT sources</h2>
          <p className="iti-muted">Configure or override your State/UT official admission portal locally if your state is not pre-verified or has published a new portal URL.</p>

          <div className="iti-subpanel">
            <h3>National authorities & CTS resources</h3>
            <div className="iti-table-wrap">
              <table className="iti-table">
                <thead>
                  <tr>
                    <th scope="col">Source & purpose</th>
                    <th scope="col">Jurisdiction</th>
                    <th scope="col">Official link</th>
                    <th scope="col">Last verified</th>
                  </tr>
                </thead>
                <tbody>
                  {nationalSources.map((src) => (
                    <tr key={src.id}>
                      <th scope="row">
                        <div>{src.title}</div>
                        <small className="iti-muted">{src.purpose}</small>
                      </th>
                      <td>{src.jurisdictionLabel}</td>
                      <td><SafeExternalLink url={src.url}>{src.url}</SafeExternalLink></td>
                      <td>{src.lastVerified}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="iti-subpanel">
            <h3>Pre-configured State / UT portals ({preloadedStateConfigs.length} of {statesAndUts.length})</h3>
            <p className="iti-muted">Remaining States/UTs are intentionally marked unavailable rather than guessing portal URLs.</p>
            <div className="iti-table-wrap">
              <table className="iti-table">
                <thead>
                  <tr>
                    <th scope="col">State / UT</th>
                    <th scope="col">Authority</th>
                    <th scope="col">Portal & trust check</th>
                    <th scope="col">Last verified</th>
                  </tr>
                </thead>
                <tbody>
                  {preloadedStateConfigs.map((cfg) => {
                    const effective = resolveStateConfig(cfg.stateName, preloadedStateConfigs, savedData.customStateConfigs);
                    const trust = getDomainTrustInfo(effective.portalUrl);
                    return (
                      <tr key={cfg.stateCode}>
                        <th scope="row">
                          {cfg.stateName}
                          {effective.isCustom && <div className="iti-badge iti-badge--warn">Custom override</div>}
                        </th>
                        <td>{effective.authority}</td>
                        <td>
                          <SafeExternalLink url={effective.portalUrl}>{effective.portalUrl}</SafeExternalLink>
                          <div><span className={`iti-badge ${badgeModifier(trust.tier)}`}>{trust.label}</span></div>
                        </td>
                        <td>
                          {effective.lastVerified}
                          {effective.isCustom && (
                            <div>
                              <button type="button" className="iti-link-btn" onClick={() => handleResetStateConfig(cfg.stateName)}>
                                Reset default
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <form className="iti-subpanel iti-form" onSubmit={handleSaveStateConfig} noValidate>
            <h3>Configure or update a State / UT source</h3>
            {stateErrors.length > 0 && (
              <div className="iti-alert iti-alert--danger" role="alert">
                <ul>{stateErrors.map((err) => <li key={err}>{err}</li>)}</ul>
              </div>
            )}
            <div className="iti-form-grid">
              <label htmlFor="iti-config-state">
                State / UT
                <select
                  id="iti-config-state"
                  value={stateForm.stateName}
                  onChange={(e) => setStateForm((c) => ({ ...c, stateName: e.target.value }))}
                >
                  <option value="">Select State / UT</option>
                  {statesAndUts.map((stateName) => (
                    <option key={stateName} value={stateName}>{stateName}</option>
                  ))}
                </select>
              </label>
              <label htmlFor="iti-config-authority">
                Responsible directorate / council
                <input
                  id="iti-config-authority"
                  type="text"
                  value={stateForm.authority}
                  onChange={(e) => setStateForm((c) => ({ ...c, authority: e.target.value }))}
                  placeholder="e.g. Directorate of Training"
                />
              </label>
              <label htmlFor="iti-config-url">
                Official HTTPS portal URL
                <input
                  id="iti-config-url"
                  type="url"
                  value={stateForm.portalUrl}
                  onChange={(e) => setStateForm((c) => ({ ...c, portalUrl: e.target.value }))}
                  placeholder="https://..."
                />
              </label>
              <label htmlFor="iti-config-verified">
                Last-verified date
                <input
                  id="iti-config-verified"
                  type="date"
                  value={stateForm.lastVerified}
                  onChange={(e) => setStateForm((c) => ({ ...c, lastVerified: e.target.value }))}
                />
              </label>
              <label htmlFor="iti-config-cycle">
                Admission cycle label (optional)
                <input
                  id="iti-config-cycle"
                  type="text"
                  value={stateForm.cycleLabel}
                  onChange={(e) => setStateForm((c) => ({ ...c, cycleLabel: e.target.value }))}
                  placeholder="e.g. 2026-27 Round 1"
                />
              </label>
              <label htmlFor="iti-config-deadline">
                Current deadline (optional)
                <input
                  id="iti-config-deadline"
                  type="date"
                  value={stateForm.deadlineDate}
                  onChange={(e) => setStateForm((c) => ({ ...c, deadlineDate: e.target.value }))}
                />
              </label>
            </div>
            <label htmlFor="iti-config-note" className="iti-field-full">
              Official helpline or verification note (do not enter personal phone/email)
              <textarea
                id="iti-config-note"
                rows={2}
                value={stateForm.contactNote}
                onChange={(e) => setStateForm((c) => ({ ...c, contactNote: e.target.value }))}
              />
            </label>
            <button type="submit" className="iti-btn iti-btn--primary">Save State / UT source</button>
          </form>
        </section>
      )}

      {activeTab === 'contacts' && (
        <section
          id="iti-panel-contacts"
          role="tabpanel"
          aria-labelledby="iti-tab-contacts"
          className="iti-panel"
        >
          <h2>Official institute contacts</h2>
          <p className="iti-muted">
            To avoid inventing outdated telephone numbers or addresses, Civic Help Setu links directly to each official State/UT directorate directory. Verify office hours, reporting desks, and nodal officers there before visiting.
          </p>

          <div className="iti-subpanel">
            <h3>Selected State/UT contact directory ({savedData.selectedState})</h3>
            <p><strong>Authority:</strong> {activeStateConfig.authority}</p>
            <p>{activeStateConfig.contactNote}</p>
            <p>
              <strong>Official directory link:</strong>{' '}
              {activeStateConfig.portalUrl
                ? <SafeExternalLink url={activeStateConfig.portalUrl}>{activeStateConfig.portalUrl}</SafeExternalLink>
                : <span className="iti-muted">Unavailable — locate via dgt.gov.in or india.gov.in and configure in State sources.</span>}
            </p>
            <p className="iti-muted">Last verified: {activeStateConfig.lastVerified || 'Unverified'} · Telephone/street address: Check official portal directly.</p>
          </div>

          <form className="iti-subpanel iti-form" onSubmit={handleAddContact} noValidate>
            <h3>Save a verified Government ITI contact link</h3>
            <p className="iti-muted">Store only public institute URLs and general office-hour notes (no personal phone numbers or emails).</p>
            {contactErrors.length > 0 && (
              <div className="iti-alert iti-alert--danger" role="alert">
                <ul>{contactErrors.map((err) => <li key={err}>{err}</li>)}</ul>
              </div>
            )}
            <div className="iti-form-grid">
              <label htmlFor="iti-contact-name">
                Official institute name
                <input
                  id="iti-contact-name"
                  type="text"
                  value={contactForm.instituteName}
                  onChange={(e) => setContactForm((c) => ({ ...c, instituteName: e.target.value }))}
                  placeholder="e.g. Government ITI (District)"
                />
              </label>
              <label htmlFor="iti-contact-district">
                District / city
                <input
                  id="iti-contact-district"
                  type="text"
                  value={contactForm.district}
                  onChange={(e) => setContactForm((c) => ({ ...c, district: e.target.value }))}
                />
              </label>
              <label htmlFor="iti-contact-url">
                Official HTTPS page URL
                <input
                  id="iti-contact-url"
                  type="url"
                  value={contactForm.officialUrl}
                  onChange={(e) => setContactForm((c) => ({ ...c, officialUrl: e.target.value }))}
                  placeholder="https://..."
                />
              </label>
              <label htmlFor="iti-contact-verified">
                Last-verified date
                <input
                  id="iti-contact-verified"
                  type="date"
                  value={contactForm.lastVerified}
                  onChange={(e) => setContactForm((c) => ({ ...c, lastVerified: e.target.value }))}
                />
              </label>
            </div>
            <label htmlFor="iti-contact-hours" className="iti-field-full">
              Published office-hours / reporting desk note (optional)
              <input
                id="iti-contact-hours"
                type="text"
                value={contactForm.officeHoursNote}
                onChange={(e) => setContactForm((c) => ({ ...c, officeHoursNote: e.target.value }))}
                placeholder="e.g. Confirm verification desk hours before travel"
              />
            </label>
            <button type="submit" className="iti-btn iti-btn--primary">Save institute contact</button>
          </form>

          <div className="iti-subpanel">
            <h3>Your saved institute contacts ({savedData.savedContacts.length})</h3>
            {savedData.savedContacts.length === 0 ? (
              <p className="iti-muted">No contacts saved yet. Add links you verified from your official State/UT portal above.</p>
            ) : (
              <div className="iti-card-grid">
                {savedData.savedContacts.map((contact) => {
                  const trust = getDomainTrustInfo(contact.officialUrl);
                  return (
                    <article key={contact.id} className="iti-card">
                      <h4>{contact.instituteName}</h4>
                      <p className="iti-muted">{contact.district} · {contact.stateName}</p>
                      <p><span className={`iti-badge ${badgeModifier(trust.tier)}`}>{trust.label}</span></p>
                      {contact.officeHoursNote && <p>{contact.officeHoursNote}</p>}
                      <p className="iti-muted">Last verified: {contact.lastVerified}</p>
                      <div className="iti-card-footer">
                        <SafeExternalLink url={contact.officialUrl}>Open official page</SafeExternalLink>
                        <button type="button" className="iti-btn iti-btn--secondary" onClick={() => removeContact(contact.id)}>
                          Remove
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      <section className="iti-panel iti-summary-panel">
        <h2>Private preparation notes & export</h2>
        <label htmlFor="iti-personal-note" className="iti-field-full">
          Reminder notes (questions to ask, missing documents, commute notes — never enter IDs, phone numbers, emails, OTPs, or passwords)
          <textarea
            id="iti-personal-note"
            rows={3}
            maxLength={1200}
            value={savedData.personalNote}
            onChange={(event) => {
              updateSavedData((curr) => ({ ...curr, personalNote: event.target.value }));
              setExportError('');
            }}
            placeholder="e.g. Confirm whether NCVT Electrician morning shift is open in Round 1."
          />
        </label>

        {noteSensitiveFindings.length > 0 && (
          <div className="iti-alert iti-alert--danger" role="alert">
            Possible sensitive information detected ({noteSensitiveFindings.join(', ')}). Remove it before copying, downloading, or printing.
          </div>
        )}
        {exportError && (
          <div className="iti-alert iti-alert--danger" role="alert">{exportError}</div>
        )}

        <div className="iti-action-row">
          <button type="button" className="iti-btn iti-btn--primary" onClick={handleCopySummary}>
            Copy summary
          </button>
          <button type="button" className="iti-btn iti-btn--secondary" onClick={handleDownloadSummary}>
            Download note (.txt)
          </button>
          <button type="button" className="iti-btn iti-btn--secondary" onClick={handlePrintSummary}>
            Print summary
          </button>
          <button type="button" className="iti-btn iti-btn--ghost" onClick={handleResetAll}>
            Clear saved data
          </button>
        </div>
        <p className="iti-muted">
          Privacy: checklist progress, custom portals, notices, contacts, and notes are stored only in your browser on this device and are not sent to Civic Help Setu servers.
        </p>
      </section>
    </div>
  );
}
