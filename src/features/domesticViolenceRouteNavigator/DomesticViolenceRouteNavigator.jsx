import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CATALOG_REFERENCE_DATE,
  DEVICE_SAFETY_OPTIONS,
  DISTRICT_CONTACT_DIRECTORY,
  ENTRY_CHANNEL_OPTIONS,
  PERSON_ROLE_OPTIONS,
  PREPARATION_DOCUMENTS_TO_ASK,
  PROVENANCE_TYPES,
  SAFE_QUICK_EXIT_URL,
  SAFETY_PRIVACY_GUARDRAIL,
  SITUATION_OPTIONS,
} from './catalog.js';
import {
  buildLocalSafetyBrief,
  evaluateDomesticViolenceRoute,
  exportSafetyPlanCsv,
  filterDistrictContacts,
  filterReliefCategories,
  getVerifiedHelplines,
  performQuickExitCleanup,
  summarizeSafetyChecklist,
  validateLocalPlanDraft,
} from './navigatorEngine.js';
import { clearLocalSafetyState, loadLocalSafetyState, saveLocalSafetyState } from './storage.js';
import './navigator.css';

const TABS = [
  { key: 'route_navigator', label: '1. Protection Officer & Route Navigator' },
  { key: 'relief_citations', label: '2. Relief Categories & Citations' },
  { key: 'district_contacts', label: '3. Verified District Contacts & Support' },
  { key: 'safety_checklist', label: '4. Local-Only Safety Plan & Quick-Exit' },
];

const SUPPORT_TYPE_OPTIONS = [
  { id: 'all', label: 'All Support Channels' },
  { id: 'protection_officer', label: 'Protection Officers (PWDVA Secs. 8–9)' },
  { id: 'one_stop_centre', label: 'One Stop Centres (Sakhi / 181)' },
  { id: 'service_provider', label: 'Registered Service Providers & NCW' },
  { id: 'shelter_home', label: 'Shelter Homes / Shakti Sadan (Sec. 6)' },
  { id: 'medical_facility', label: 'Medical Facilities & MLC Aid (Sec. 7)' },
  { id: 'magistrate_legal_aid', label: 'Magistrate Courts & DLSA Legal Aid' },
];

function getFreshnessBadgeClass(status) {
  if (status === 'fresh') return 'dvrn-badge dvrn-badge-ok';
  if (status === 'aging') return 'dvrn-badge dvrn-badge-warn';
  return 'dvrn-badge dvrn-badge-bad';
}

function downloadLocalFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function DomesticViolenceRouteNavigator({
  onQuickExit = null,
  quickExitTargetUrl = SAFE_QUICK_EXIT_URL,
} = {}) {
  const [activeTab, setActiveTab] = useState('route_navigator');
  const [announcement, setAnnouncement] = useState('');

  // Tab 1: Scenario & Route Navigator
  const [situation, setSituation] = useState('protection_and_court_orders');
  const [personRole, setPersonRole] = useState('wife_spouse');
  const [entryChannel, setEntryChannel] = useState('unsure_safest');
  const [deviceSafety, setDeviceSafety] = useState('private_device');

  // Tab 2: Relief Search
  const [reliefSearch, setReliefSearch] = useState('');

  // Tab 3: Verified District Contact Directory Filters
  const [contactSearch, setContactSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [supportTypeFilter, setSupportTypeFilter] = useState('all');
  const [provenanceFilter, setProvenanceFilter] = useState('all');

  // Tab 4: Opt-In Local-Only Safety Planning Checklist & Draft Notes
  // Read-only lookup on mount; NEVER writes to localStorage unless user explicitly enables local saving.
  const initialStored = useMemo(() => loadLocalSafetyState('safety-plan').state || {}, []);
  const [saveLocallyEnabled, setSaveLocallyEnabled] = useState(
    () => initialStored.saveLocallyEnabled === true,
  );
  const [doubleEscapeExitEnabled, setDoubleEscapeExitEnabled] = useState(false);
  const [checkedIds, setCheckedIds] = useState(() =>
    Array.isArray(initialStored.checkedIds) ? initialStored.checkedIds : [],
  );
  const [districtNote, setDistrictNote] = useState(() =>
    typeof initialStored.districtNote === 'string' ? initialStored.districtNote : '',
  );
  const [safeWordHint, setSafeWordHint] = useState(() =>
    typeof initialStored.safeWordHint === 'string' ? initialStored.safeWordHint : '',
  );
  const [questionsForCounsel, setQuestionsForCounsel] = useState(() =>
    typeof initialStored.questionsForCounsel === 'string'
      ? initialStored.questionsForCounsel
      : '',
  );
  const [safetyReminder, setSafetyReminder] = useState(() =>
    typeof initialStored.safetyReminder === 'string' ? initialStored.safetyReminder : '',
  );
  const [hasUserPersistedMutation, setHasUserPersistedMutation] = useState(false);
  const [draftErrors, setDraftErrors] = useState([]);
  const [generatedBrief, setGeneratedBrief] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const tabRefs = useRef([]);
  const lastEscapeTimestampRef = useRef(0);

  // Persist strictly locally ONLY when user explicitly opted in and mutated state
  useEffect(() => {
    if (!saveLocallyEnabled || !hasUserPersistedMutation) return;
    saveLocalSafetyState('safety-plan', {
      saveLocallyEnabled: true,
      checkedIds,
      districtNote,
      safeWordHint,
      questionsForCounsel,
      safetyReminder,
    });
  }, [
    saveLocallyEnabled,
    hasUserPersistedMutation,
    checkedIds,
    districtNote,
    safeWordHint,
    questionsForCounsel,
    safetyReminder,
  ]);

  const resetAllLocalData = useCallback((nextMessage = '') => {
    setHasUserPersistedMutation(false);
    setSaveLocallyEnabled(false);
    setDoubleEscapeExitEnabled(false);
    clearLocalSafetyState('safety-plan');
    setCheckedIds([]);
    setDistrictNote('');
    setSafeWordHint('');
    setQuestionsForCounsel('');
    setSafetyReminder('');
    setDraftErrors([]);
    setGeneratedBrief('');
    setStatusMessage(nextMessage);
  }, []);

  const handleQuickExit = useCallback(() => {
    const result = performQuickExitCleanup({
      clearStorageFn: () => clearLocalSafetyState('safety-plan'),
      onResetState: () =>
        resetAllLocalData('Quick Exit activated: local checklist and draft notes cleared.'),
      onNavigate: typeof onQuickExit === 'function' ? onQuickExit : undefined,
      targetUrl: quickExitTargetUrl,
    });
    setAnnouncement(`Quick Exit activated. Redirect target: ${result.targetUrl}`);
  }, [onQuickExit, quickExitTargetUrl, resetAllLocalData]);

  // Optional Double-Escape Quick Exit shortcut (disabled by default until user opts in)
  useEffect(() => {
    if (!doubleEscapeExitEnabled) return undefined;
    function onKeyDown(event) {
      if (event.key !== 'Escape') return;
      const now = Date.now();
      if (now - lastEscapeTimestampRef.current <= 1500) {
        lastEscapeTimestampRef.current = 0;
        handleQuickExit();
      } else {
        lastEscapeTimestampRef.current = now;
        setAnnouncement('Press Escape again quickly to trigger Quick Exit.');
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doubleEscapeExitEnabled, handleQuickExit]);

  const helplines = useMemo(() => getVerifiedHelplines(CATALOG_REFERENCE_DATE), []);

  const routeGuidance = useMemo(
    () =>
      evaluateDomesticViolenceRoute({
        situation,
        personRole,
        entryChannel,
        deviceSafety,
        referenceDate: CATALOG_REFERENCE_DATE,
      }),
    [situation, personRole, entryChannel, deviceSafety],
  );

  const filteredReliefs = useMemo(
    () => filterReliefCategories(reliefSearch, CATALOG_REFERENCE_DATE),
    [reliefSearch],
  );

  const availableStates = useMemo(
    () => [...new Set(DISTRICT_CONTACT_DIRECTORY.map((entry) => entry.state))],
    [],
  );

  const filteredContacts = useMemo(
    () =>
      filterDistrictContacts({
        query: contactSearch,
        stateFilter,
        supportTypeFilter,
        provenanceFilter,
        referenceDate: CATALOG_REFERENCE_DATE,
      }),
    [contactSearch, stateFilter, supportTypeFilter, provenanceFilter],
  );

  const checklistSummary = useMemo(() => summarizeSafetyChecklist(checkedIds), [checkedIds]);
  const checklistStages = useMemo(() => {
    const grouped = new Map();
    for (const item of checklistSummary.items) {
      if (!grouped.has(item.stage)) grouped.set(item.stage, []);
      grouped.get(item.stage).push(item);
    }
    return [...grouped.entries()];
  }, [checklistSummary]);

  function selectTab(nextKey) {
    setActiveTab(nextKey);
    const label = TABS.find((t) => t.key === nextKey)?.label || nextKey;
    setAnnouncement(`Switched to ${label}`);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex === null) return;
    event.preventDefault();
    const targetTab = TABS[nextIndex];
    selectTab(targetTab.key);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleToggleLocalSave(checked) {
    if (checked) {
      setSaveLocallyEnabled(true);
      setHasUserPersistedMutation(true);
      saveLocalSafetyState('safety-plan', {
        saveLocallyEnabled: true,
        checkedIds,
        districtNote,
        safeWordHint,
        questionsForCounsel,
        safetyReminder,
      });
      setStatusMessage(
        'Local-only saving enabled for this private browser. Nothing is shared or uploaded.',
      );
      setAnnouncement('Local-only saving enabled on this device.');
    } else {
      setSaveLocallyEnabled(false);
      setHasUserPersistedMutation(false);
      clearLocalSafetyState('safety-plan');
      setStatusMessage(
        'Local browser storage disabled and cleared. Checklist remains active only in temporary tab memory until you clear or close.',
      );
      setAnnouncement('Local browser storage disabled and cleared.');
    }
  }

  function toggleChecklistItem(itemId) {
    if (saveLocallyEnabled) {
      setHasUserPersistedMutation(true);
    }
    setCheckedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  }

  function handleClearLocalOnly() {
    resetAllLocalData(
      'Cleared all local safety checklist selections and draft notes from this browser.',
    );
    setAnnouncement('Local safety checklist and draft notes cleared.');
  }

  function handleGenerateLocalBrief(event) {
    event.preventDefault();
    const validation = validateLocalPlanDraft({
      districtNote,
      safeWordHint,
      questionsForCounsel,
      safetyReminder,
    });
    if (!validation.valid) {
      setDraftErrors(validation.errors);
      setGeneratedBrief('');
      setStatusMessage('');
      return;
    }

    const brief = buildLocalSafetyBrief({
      situation,
      personRole,
      entryChannel,
      deviceSafety,
      districtNote,
      safeWordHint,
      questionsForCounsel,
      safetyReminder,
      checkedIds,
    });
    setDraftErrors([]);
    setGeneratedBrief(brief);
    setStatusMessage('Generated private local-only safety & consultation summary.');
    setAnnouncement('Generated local-only safety summary.');
  }

  return (
    <main className="dvrn-page">
      <Link to="/learn" className="dvrn-breadcrumb">
        ← Back to Learn civic tools
      </Link>

      {/* Persistent Safety, Quick-Exit & Non-Public Guardrail Bar */}
      <section
        className="dvrn-safety-bar"
        aria-label="Urgent safety controls, quick exit, and non-public privacy notice"
      >
        <div className="dvrn-safety-bar-top">
          <div>
            <span className="dvrn-kicker">PWDVA 2005 & Survivor Route Guide · Issue #3302</span>
            <h1>Domestic-Violence Protection Officer and Protection-Order Route Navigator</h1>
          </div>
          <div className="dvrn-exit-controls">
            <button
              type="button"
              className="dvrn-btn dvrn-btn-exit"
              onClick={handleQuickExit}
            >
              Quick Exit (Clear & Leave)
            </button>
            <button
              type="button"
              className="dvrn-btn dvrn-btn-danger"
              onClick={handleClearLocalOnly}
            >
              Clear Local Notes
            </button>
          </div>
        </div>

        <p className="dvrn-subtitle">
          Safe, non-public guidance on Protection Officers, registered service providers, shelter
          homes, One Stop Centres, hospital medical aid, and court relief routes under the
          Protection of Women from Domestic Violence Act, 2005.
        </p>

        <div className="dvrn-guardrail-box">
          <strong>{SAFETY_PRIVACY_GUARDRAIL.heading}</strong>
          <p>{SAFETY_PRIVACY_GUARDRAIL.summary}</p>
          <ul>
            {SAFETY_PRIVACY_GUARDRAIL.points.map((pt) => (
              <li key={pt}>{pt}</li>
            ))}
          </ul>
          <label className="dvrn-inline-toggle">
            <input
              type="checkbox"
              checked={doubleEscapeExitEnabled}
              onChange={(e) => setDoubleEscapeExitEnabled(e.target.checked)}
            />
            <span>Optional shortcut: press Escape twice quickly for Quick Exit</span>
          </label>
        </div>

        <div className="dvrn-helpline-strip" aria-label="Verified 24x7 national emergency helplines">
          {helplines.map((item) => (
            <a key={item.id} href={item.safeTelHref} className="dvrn-helpline-chip">
              <strong>{item.number}</strong> · {item.label}
            </a>
          ))}
        </div>
      </section>

      <div aria-live="polite" className="dvrn-sr-only">
        {announcement}
      </div>

      {/* Accessible Tab Bar */}
      <div className="dvrn-tablist" role="tablist" aria-label="Domestic violence route sections">
        {TABS.map((tab, idx) => {
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`dvrn-tab-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`dvrn-panel-${tab.key}`}
              tabIndex={isSelected ? 0 : -1}
              className="dvrn-tab"
              onClick={() => selectTab(tab.key)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {statusMessage && (
        <p role="status" className="dvrn-status-msg">
          {statusMessage}
        </p>
      )}

      {/* TAB 1: Protection Officer & Route Navigator */}
      {activeTab === 'route_navigator' && (
        <section
          id="dvrn-panel-route_navigator"
          role="tabpanel"
          aria-labelledby="dvrn-tab-route_navigator"
          className="dvrn-panel"
        >
          <article className="dvrn-card">
            <h2>1. Safe Situation & Route Navigator (Local Only)</h2>
            <p className="dvrn-muted">
              Choose the closest situation to view which support officers, shelter/medical
              channels, and court routes apply. Selections stay in your browser memory only.
            </p>

            <div className="dvrn-grid-2">
              <label htmlFor="dvrn-situation" className="dvrn-field">
                Current Situation / Immediate Need
                <select
                  id="dvrn-situation"
                  className="dvrn-select"
                  value={situation}
                  onChange={(e) => setSituation(e.target.value)}
                >
                  {SITUATION_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="dvrn-person-role" className="dvrn-field">
                Who Is Seeking Support / Guidance
                <select
                  id="dvrn-person-role"
                  className="dvrn-select"
                  value={personRole}
                  onChange={(e) => setPersonRole(e.target.value)}
                >
                  {PERSON_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="dvrn-entry-channel" className="dvrn-field">
                Preferred First Contact Channel
                <select
                  id="dvrn-entry-channel"
                  className="dvrn-select"
                  value={entryChannel}
                  onChange={(e) => setEntryChannel(e.target.value)}
                >
                  {ENTRY_CHANNEL_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="dvrn-device-safety" className="dvrn-field">
                Device Privacy Check
                <select
                  id="dvrn-device-safety"
                  className="dvrn-select"
                  value={deviceSafety}
                  onChange={(e) => setDeviceSafety(e.target.value)}
                >
                  {DEVICE_SAFETY_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div
              className={
                routeGuidance.safetyPriority.isUrgent ? 'dvrn-alert-box' : 'dvrn-notice-box'
              }
              role="region"
              aria-label="Route safety priority summary"
            >
              <strong>{routeGuidance.safetyPriority.headline}</strong>
              <p style={{ margin: '0.35rem 0 0' }}>
                {routeGuidance.safetyPriority.devicePrivacyNotice}
              </p>
            </div>

            <div className="dvrn-notice-box">
              <strong>Statutory Relationship & Coverage Context:</strong>
              <p style={{ margin: '0.3rem 0 0' }}>{routeGuidance.roleSpecificNote}</p>
            </div>

            <h3>Priority Support Channels for This Route</h3>
            {routeGuidance.primaryChannels.map((channel) => (
              <article key={channel.id} className="dvrn-subcard">
                <div className="dvrn-meta-row">
                  <span className="dvrn-badge dvrn-badge-info">Priority Support Role</span>
                  <span className={getFreshnessBadgeClass(channel.freshness.status)}>
                    {channel.freshness.label}
                  </span>
                </div>
                <h3>{channel.title}</h3>
                <p className="dvrn-citation">{channel.citation}</p>
                <p className="dvrn-muted">{channel.plainSummary}</p>
                <strong>Key Duties & How They Help:</strong>
                <ul className="dvrn-list">
                  {channel.whatTheyDo.map((duty) => (
                    <li key={duty}>{duty}</li>
                  ))}
                </ul>
                <p className="dvrn-muted">
                  <strong>Confidentiality & Scope:</strong> {channel.confidentialityAndLimits}
                </p>
                {channel.safeSourceUrl && (
                  <a
                    href={channel.safeSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dvrn-link-pill"
                  >
                    {channel.sourceLabel} ↗
                  </a>
                )}
              </article>
            ))}
          </article>

          <article className="dvrn-card">
            <h2>Step-by-Step Protection-Order & Support Route</h2>
            <p className="dvrn-muted">
              Plain-language sequence from immediate stabilization through Magistrate orders under
              PWDVA Sections 12–23 and order-breach protection under Section 31.
            </p>
            <div className="dvrn-grid-2">
              {routeGuidance.courtAndSupportSteps.map((step) => (
                <article key={step.stepNumber} className="dvrn-subcard">
                  <span className="dvrn-badge dvrn-badge-info">Step {step.stepNumber}</span>
                  <h3>{step.heading}</h3>
                  <p className="dvrn-muted" style={{ marginBottom: 0 }}>
                    {step.detail}
                  </p>
                </article>
              ))}
            </div>
          </article>

          <article className="dvrn-card">
            <h2>Additional Support Roles & Confidentiality Safeguards</h2>
            {routeGuidance.secondaryChannels.map((channel) => (
              <article key={channel.id} className="dvrn-subcard">
                <h3>{channel.title}</h3>
                <p className="dvrn-citation">{channel.citation}</p>
                <p className="dvrn-muted">{channel.plainSummary}</p>
                <p className="dvrn-muted" style={{ marginBottom: 0 }}>
                  <strong>Privacy Note:</strong> {channel.confidentialityAndLimits}
                </p>
              </article>
            ))}

            <div className="dvrn-notice-box" style={{ marginTop: '0.75rem' }}>
              <strong>Non-Public Record & Consent Safeguards:</strong>
              <ul className="dvrn-list" style={{ marginBottom: 0 }}>
                {routeGuidance.confidentialityNotices.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          </article>
        </section>
      )}

      {/* TAB 2: Relief Categories & Citations */}
      {activeTab === 'relief_citations' && (
        <section
          id="dvrn-panel-relief_citations"
          role="tabpanel"
          aria-labelledby="dvrn-tab-relief_citations"
          className="dvrn-panel"
        >
          <article className="dvrn-card">
            <h2>2. Available Categories of Relief (Plain Language & Legal Citations)</h2>
            <p className="dvrn-muted">
              Under the Protection of Women from Domestic Violence Act, 2005 (PWDVA), civil
              protection, residence, monetary, custody, and compensation orders can be sought
              without waiting for a divorce decree or criminal FIR.
            </p>

            <label htmlFor="dvrn-relief-search" className="dvrn-field" style={{ marginBottom: '1rem' }}>
              Search Relief Categories, Sections, or Keywords
              <input
                id="dvrn-relief-search"
                type="text"
                className="dvrn-input"
                value={reliefSearch}
                onChange={(e) => setReliefSearch(e.target.value)}
                placeholder="Search Protection Order, Section 19, residence, custody, ex parte, Section 31, BNS 85..."
              />
            </label>

            {filteredReliefs.map((relief) => {
              const isHighlighted = routeGuidance.recommendedReliefs.some(
                (r) => r.id === relief.id,
              );
              return (
                <article key={relief.id} className="dvrn-subcard">
                  <div className="dvrn-meta-row">
                    {isHighlighted && (
                      <span className="dvrn-badge dvrn-badge-ok">Matched to Your Route</span>
                    )}
                    <span className={getFreshnessBadgeClass(relief.freshness.status)}>
                      {relief.freshness.label}
                    </span>
                  </div>
                  <h3>{relief.title}</h3>
                  <p className="dvrn-citation">{relief.citation}</p>
                  <p className="dvrn-muted">{relief.plainLanguageSummary}</p>

                  <strong>What This Covers in Practice:</strong>
                  <ul className="dvrn-list">
                    {relief.examplesCovered.map((ex) => (
                      <li key={ex}>{ex}</li>
                    ))}
                  </ul>

                  <dl className="dvrn-dl">
                    <dt>Who Grants / Provides</dt>
                    <dd>{relief.whoPassesOrProvides}</dd>
                    <dt>Procedure & Proof Note</dt>
                    <dd>{relief.filingAndProofNote}</dd>
                    <dt>Urgent & Safety Note</dt>
                    <dd>{relief.urgentAndConfidentialityNote}</dd>
                  </dl>

                  {relief.safeSourceUrl && (
                    <a
                      href={relief.safeSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dvrn-link-pill"
                    >
                      Verify Statute on Official Portal ↗
                    </a>
                  )}
                </article>
              );
            })}

            {filteredReliefs.length === 0 && (
              <p className="dvrn-muted">No relief categories match that filter.</p>
            )}
          </article>
        </section>
      )}

      {/* TAB 3: Verified District Contacts & Emergency Support */}
      {activeTab === 'district_contacts' && (
        <section
          id="dvrn-panel-district_contacts"
          role="tabpanel"
          aria-labelledby="dvrn-tab-district_contacts"
          className="dvrn-panel"
        >
          <article className="dvrn-card">
            <h2>3. Verified District Contacts, State WCD Portals & Emergency Support</h2>
            <p className="dvrn-muted">
              Verified official portals (`.gov.in` / `.nic.in`) and 24x7 national helplines are
              shown below. Sub-district office numbers that change frequently and confidential
              shelter street addresses are never fabricated or exposed publicly; illustrative
              training examples are kept strictly separate.
            </p>

            <div className="dvrn-grid-2" style={{ marginBottom: '1rem' }}>
              <label htmlFor="dvrn-contact-search" className="dvrn-field">
                Search State, District, Officer, or Portal
                <input
                  id="dvrn-contact-search"
                  type="text"
                  className="dvrn-input"
                  value={contactSearch}
                  onChange={(e) => setContactSearch(e.target.value)}
                  placeholder="Search Delhi, Mumbai, Bengaluru, Kerala, Chennai, Protection Officer, Sakhi..."
                />
              </label>

              <label htmlFor="dvrn-state-filter" className="dvrn-field">
                State / UT Filter
                <select
                  id="dvrn-state-filter"
                  className="dvrn-select"
                  value={stateFilter}
                  onChange={(e) => setStateFilter(e.target.value)}
                >
                  <option value="all">All States & National Portals</option>
                  {availableStates.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="dvrn-support-type" className="dvrn-field">
                Support Channel Type
                <select
                  id="dvrn-support-type"
                  className="dvrn-select"
                  value={supportTypeFilter}
                  onChange={(e) => setSupportTypeFilter(e.target.value)}
                >
                  {SUPPORT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="dvrn-provenance-filter" className="dvrn-field">
                Source Provenance
                <select
                  id="dvrn-provenance-filter"
                  className="dvrn-select"
                  value={provenanceFilter}
                  onChange={(e) => setProvenanceFilter(e.target.value)}
                >
                  <option value="all">All Entries</option>
                  <option value={PROVENANCE_TYPES.OFFICIAL_DIRECTORY}>
                    Verified Official Directories Only
                  </option>
                  <option value={PROVENANCE_TYPES.ILLUSTRATIVE_DEMO}>
                    Illustrative Demo Examples Only
                  </option>
                </select>
              </label>
            </div>

            {filteredContacts.map((entry) => (
              <article key={entry.id} className="dvrn-subcard">
                <div className="dvrn-meta-row">
                  <span
                    className={
                      entry.isIllustrativeDemo
                        ? 'dvrn-badge dvrn-badge-demo'
                        : 'dvrn-badge dvrn-badge-info'
                    }
                  >
                    {entry.isIllustrativeDemo ? 'Illustrative Demo' : 'Official Directory'}
                  </span>
                  <span className={getFreshnessBadgeClass(entry.freshness.status)}>
                    {entry.freshness.label}
                  </span>
                </div>
                <h3>{entry.officeTitle}</h3>
                <dl className="dvrn-dl">
                  <dt>State / Coverage</dt>
                  <dd>
                    {entry.state} — {entry.district}
                  </dd>
                  <dt>Verified Helpline</dt>
                  <dd>
                    {entry.verifiedPhone ? (
                      entry.safeTelHref ? (
                        <a href={entry.safeTelHref} className="dvrn-link-pill">
                          Call {entry.verifiedPhone}
                        </a>
                      ) : (
                        entry.verifiedPhone
                      )
                    ) : (
                      'Not listed statically — confirm live on official State portal or 181'
                    )}
                  </dd>
                  <dt>Location & Access Note</dt>
                  <dd>{entry.officeAddressNote}</dd>
                  <dt>Hours & Availability</dt>
                  <dd>{entry.operatingHours}</dd>
                  <dt>Verification Note</dt>
                  <dd>{entry.verificationNote}</dd>
                </dl>
                {entry.safePortalUrl ? (
                  <a
                    href={entry.safePortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dvrn-link-pill"
                  >
                    {entry.portalLabel} ↗
                  </a>
                ) : (
                  <span className="dvrn-badge dvrn-badge-demo">
                    Sample entry only — no live authority URL
                  </span>
                )}
              </article>
            ))}

            {filteredContacts.length === 0 && (
              <p className="dvrn-muted">No district directory entries match those filters.</p>
            )}
          </article>
        </section>
      )}

      {/* TAB 4: Local-Only Safety Planning Checklist & Quick-Exit */}
      {activeTab === 'safety_checklist' && (
        <section
          id="dvrn-panel-safety_checklist"
          role="tabpanel"
          aria-labelledby="dvrn-tab-safety_checklist"
          className="dvrn-panel"
        >
          <article className="dvrn-card">
            <h2>4. Local-Only Safety Planning Checklist</h2>
            <p className="dvrn-muted">
              Progress: <strong>{checklistSummary.completedCount}</strong> of{' '}
              <strong>{checklistSummary.totalCount}</strong> steps reviewed (
              {checklistSummary.completionPercent}%). Everything stays strictly on this device; no
              shared record or external notification is ever created.
            </p>

            <div className="dvrn-notice-box">
              <label className="dvrn-inline-toggle">
                <input
                  id="dvrn-optin-local-save"
                  type="checkbox"
                  checked={saveLocallyEnabled}
                  onChange={(e) => handleToggleLocalSave(e.target.checked)}
                />
                <span>
                  <strong>
                    Save checklist & notes locally in this browser (OFF by default for shared-device
                    safety)
                  </strong>
                </span>
              </label>
              <p className="dvrn-muted" style={{ margin: '0.35rem 0 0' }}>
                Leave unchecked on shared/family devices so nothing is saved to browser storage. Use
                Quick Exit or Clear Local Notes any time to wipe everything immediately.
              </p>
            </div>

            {checklistStages.map(([stage, items]) => (
              <div key={stage} style={{ marginTop: '0.85rem' }}>
                <h3>{stage}</h3>
                {items.map((item) => (
                  <label key={item.id} className="dvrn-checklist-item">
                    <input
                      type="checkbox"
                      checked={item.completed}
                      onChange={() => toggleChecklistItem(item.id)}
                    />
                    <span>
                      <span className="dvrn-checklist-title">{item.title}</span>
                      <span className="dvrn-checklist-detail">{item.detail}</span>
                    </span>
                  </label>
                ))}
              </div>
            ))}
          </article>

          <article className="dvrn-card">
            <h2>Documents to Ask About (Not Required for Emergency Help)</h2>
            <div className="dvrn-grid-2">
              {PREPARATION_DOCUMENTS_TO_ASK.map((group) => (
                <article key={group.category} className="dvrn-subcard">
                  <h3>{group.category}</h3>
                  <ul className="dvrn-list" style={{ marginBottom: 0 }}>
                    {group.items.map((doc) => (
                      <li key={doc}>{doc}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </article>

          <article className="dvrn-card">
            <h2>Private Local Consultation & Safety Note Builder</h2>
            <p className="dvrn-muted">
              Optional offline scratchpad for preparing questions before calling 181, visiting a
              Protection Officer, or meeting a DLSA lawyer. Do NOT enter Aadhaar, PAN, bank account
              numbers, phone numbers, emails, or passwords—our privacy guard blocks raw identifiers.
            </p>

            {draftErrors.length > 0 && (
              <ul className="dvrn-error-list" role="alert">
                {draftErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            )}

            <form onSubmit={handleGenerateLocalBrief}>
              <div className="dvrn-grid-2">
                <label htmlFor="dvrn-district-note" className="dvrn-field">
                  District / Magistrate Court Reference (Optional)
                  <input
                    id="dvrn-district-note"
                    type="text"
                    className="dvrn-input"
                    value={districtNote}
                    onChange={(e) => {
                      if (saveLocallyEnabled) setHasUserPersistedMutation(true);
                      setDistrictNote(e.target.value);
                    }}
                    placeholder="e.g. South Delhi / Pune JMFC / Local One Stop Centre"
                  />
                </label>

                <label htmlFor="dvrn-safeword-hint" className="dvrn-field">
                  Safe-Word Reminder Only (No Phone Numbers)
                  <input
                    id="dvrn-safeword-hint"
                    type="text"
                    className="dvrn-input"
                    value={safeWordHint}
                    onChange={(e) => {
                      if (saveLocallyEnabled) setHasUserPersistedMutation(true);
                      setSafeWordHint(e.target.value);
                    }}
                    placeholder="e.g. Ask neighbour about yellow umbrella"
                  />
                </label>
              </div>

              <label
                htmlFor="dvrn-questions-counsel"
                className="dvrn-field"
                style={{ marginTop: '0.85rem' }}
              >
                Questions for Protection Officer / DLSA Legal-Aid Counsel
                <textarea
                  id="dvrn-questions-counsel"
                  className="dvrn-textarea"
                  value={questionsForCounsel}
                  onChange={(e) => {
                    if (saveLocallyEnabled) setHasUserPersistedMutation(true);
                    setQuestionsForCounsel(e.target.value);
                  }}
                  placeholder="e.g. Ask about Sec. 23 ex parte interim protection & Sec. 19 residence order without original lease papers."
                />
              </label>

              <label
                htmlFor="dvrn-safety-reminder"
                className="dvrn-field"
                style={{ marginTop: '0.85rem' }}
              >
                Personal Safety Reminder (Private Local Note)
                <textarea
                  id="dvrn-safety-reminder"
                  className="dvrn-textarea"
                  value={safetyReminder}
                  onChange={(e) => {
                    if (saveLocallyEnabled) setHasUserPersistedMutation(true);
                    setSafetyReminder(e.target.value);
                  }}
                  placeholder="e.g. Keep spare keys and prescriptions at workplace locker."
                />
              </label>

              <div className="dvrn-actions">
                <button type="submit" className="dvrn-btn">
                  Generate Local Summary
                </button>
                <button
                  type="button"
                  className="dvrn-btn dvrn-btn-secondary"
                  disabled={!generatedBrief}
                  onClick={() =>
                    downloadLocalFile('dv-local-safety-route-summary.txt', generatedBrief)
                  }
                >
                  Download Summary (.txt)
                </button>
                <button
                  type="button"
                  className="dvrn-btn dvrn-btn-secondary"
                  onClick={() =>
                    downloadLocalFile(
                      'dv-local-safety-checklist.csv',
                      exportSafetyPlanCsv({ checkedIds }),
                      'text/csv;charset=utf-8',
                    )
                  }
                >
                  Export Checklist & Contacts (.csv)
                </button>
                <button
                  type="button"
                  className="dvrn-btn dvrn-btn-danger"
                  onClick={handleClearLocalOnly}
                >
                  Clear Local Checklist & Notes
                </button>
              </div>
            </form>

            {generatedBrief && (
              <div style={{ marginTop: '1rem' }}>
                <h3>Private Local Summary Preview (Never Sent Anywhere)</h3>
                <pre className="dvrn-pre">{generatedBrief}</pre>
              </div>
            )}
          </article>
        </section>
      )}
    </main>
  );
}
