import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DISTRICTS,
  GUIDED_STAGES,
  NAVIGATOR_META,
  REFERRAL_MODES,
  SERVICE_CATEGORIES,
  SUPPORT_PERSONA_OPTIONS,
  URGENCY_OPTIONS,
  URGENT_SAFETY_HELPLINES,
} from './catalog.js';
import {
  buildEligibilityChecklist,
  buildReferralBrief,
  evaluateSafetyRouting,
  formatReferralBriefText,
  searchServices,
} from './engine.js';
import {
  CrossJurisdictionPanel,
  DistrictCoveragePanel,
  GlossaryAndRightsPanel,
  SafetyRoutingPanel,
  ServiceCard,
  SourcesAndVerificationPanel,
} from './ReferralPanels.jsx';
import {
  createDefaultPersistedState,
  loadSavedState,
  purgeSavedState,
  saveStateWithConsent,
} from './storage.js';
import { UI_COPY } from './translations.js';
import './workspace.css';

function triggerDownload(filename, content, mimeType) {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export default function ProbationAftercareReferralNavigator() {
  const initialLoad = useMemo(() => loadSavedState(), []);
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('guided');
  const [persona, setPersona] = useState(initialLoad.state.persona);
  const [homeDistrictId, setHomeDistrictId] = useState(initialLoad.state.homeDistrictId);
  const [currentDistrictId, setCurrentDistrictId] = useState(initialLoad.state.currentDistrictId);
  const [category, setCategory] = useState(initialLoad.state.category);
  const [referralMode, setReferralMode] = useState(initialLoad.state.referralMode);
  const [urgency, setUrgency] = useState(initialLoad.state.urgency);
  const [safetyFlags, setSafetyFlags] = useState([]);
  const [hasTransferOrderOrNoc, setHasTransferOrderOrNoc] = useState(
    initialLoad.state.hasTransferOrderOrNoc,
  );
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedServiceIds, setSelectedServiceIds] = useState(
    initialLoad.state.selectedServiceIds,
  );
  const [checkedChecklistIds, setCheckedChecklistIds] = useState(
    initialLoad.state.checkedChecklistIds,
  );
  const [briefNote, setBriefNote] = useState('');
  const [briefResult, setBriefResult] = useState(null);
  const [briefTextPreview, setBriefTextPreview] = useState('');
  const [consentGiven, setConsentGiven] = useState(initialLoad.state.consentGiven);
  const [storageFeedback, setStorageFeedback] = useState(
    initialLoad.ok ? null : { type: 'error', text: initialLoad.error },
  );

  const tabRefs = useRef([]);
  const copy = UI_COPY[lang] || UI_COPY.en;

  const safetyResult = useMemo(
    () => evaluateSafetyRouting({ urgency, safetyFlags }),
    [urgency, safetyFlags],
  );

  const directoryResult = useMemo(
    () =>
      searchServices({
        homeDistrictId,
        currentDistrictId,
        category,
        referralMode,
        availabilityFilter,
        query: searchQuery,
        includeUnavailable: true,
        hasTransferOrderOrNoc,
        referenceDate: NAVIGATOR_META.referenceDate,
      }),
    [
      homeDistrictId,
      currentDistrictId,
      category,
      referralMode,
      availabilityFilter,
      searchQuery,
      hasTransferOrderOrNoc,
    ],
  );

  const checklist = useMemo(
    () => buildEligibilityChecklist(selectedServiceIds, checkedChecklistIds),
    [selectedServiceIds, checkedChecklistIds],
  );

  const toggleSafetyFlag = (flagId) => {
    setSafetyFlags((prev) =>
      prev.includes(flagId) ? prev.filter((id) => id !== flagId) : [...prev, flagId],
    );
  };

  const toggleServiceSelection = (serviceId) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId],
    );
  };

  const toggleChecklistItem = (itemId) => {
    setCheckedChecklistIds((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const handleGenerateBrief = () => {
    const res = buildReferralBrief({
      persona,
      homeDistrictId,
      currentDistrictId,
      category,
      urgency,
      safetyFlags,
      referralMode,
      hasTransferOrderOrNoc,
      selectedServiceIds,
      notes: briefNote,
      referenceDate: NAVIGATOR_META.referenceDate,
    });
    setBriefResult(res);
    setBriefTextPreview(res.ok ? formatReferralBriefText(res.brief) : '');
  };

  const handleDownloadBrief = () => {
    const res =
      briefResult && briefResult.ok
        ? briefResult
        : buildReferralBrief({
            persona,
            homeDistrictId,
            currentDistrictId,
            category,
            urgency,
            safetyFlags,
            referralMode,
            hasTransferOrderOrNoc,
            selectedServiceIds,
            notes: briefNote,
            referenceDate: NAVIGATOR_META.referenceDate,
          });
    setBriefResult(res);
    if (!res.ok) {
      setBriefTextPreview('');
      return;
    }
    const text = formatReferralBriefText(res.brief);
    setBriefTextPreview(text);
    const downloaded = triggerDownload(
      'probation-aftercare-referral-brief-redacted.txt',
      text,
      'text/plain;charset=utf-8',
    );
    setStorageFeedback({
      type: 'status',
      text: downloaded
        ? 'Redacted .txt referral brief generated locally.'
        : 'Redacted .txt preview shown below (file download unavailable in this environment).',
    });
  };

  const handleSaveLocally = () => {
    const res = saveStateWithConsent({
      consentGiven,
      privacyMode: consentGiven ? 'consent_saved' : 'session_only',
      homeDistrictId,
      currentDistrictId,
      category,
      referralMode,
      urgency,
      persona,
      hasTransferOrderOrNoc,
      checkedChecklistIds,
      selectedServiceIds,
    });
    setStorageFeedback({ type: res.ok ? 'status' : 'error', text: res.message });
  };

  const handleQuickClear = () => {
    const res = purgeSavedState();
    const defaults = createDefaultPersistedState();
    setPersona(defaults.persona);
    setHomeDistrictId(defaults.homeDistrictId);
    setCurrentDistrictId(defaults.currentDistrictId);
    setCategory(defaults.category);
    setReferralMode(defaults.referralMode);
    setUrgency(defaults.urgency);
    setSafetyFlags([]);
    setHasTransferOrderOrNoc(false);
    setAvailabilityFilter('all');
    setSearchQuery('');
    setSelectedServiceIds([]);
    setCheckedChecklistIds({});
    setBriefNote('');
    setBriefResult(null);
    setBriefTextPreview('');
    setConsentGiven(false);
    setActiveTab('guided');
    setStorageFeedback({
      type: 'status',
      text: `${res.message} Session reset to defaults.`,
    });
  };

  const handleTabKeyDown = (event, idx) => {
    const total = copy.tabs.length;
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % total;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + total) % total;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = total - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      setActiveTab(copy.tabs[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleInspectDistrict = (districtId) => {
    setCurrentDistrictId(districtId);
    setActiveTab('directory');
  };

  return (
    <main className="parn-page" id="main-content">
      <div
        className="parn-emergency-strip parn-no-print"
        role="region"
        aria-label="Official emergency helplines and safe exit"
      >
        <div className="parn-emergency-links">
          {URGENT_SAFETY_HELPLINES.map((h) => (
            <a key={h.id} href={h.telHref} className="parn-helpline-chip" title={h.note}>
              <span>{h.number}</span>
              <span>{h.shortLabel}</span>
            </a>
          ))}
        </div>
        <button type="button" className="parn-btn-danger" onClick={handleQuickClear}>
          {copy.quickClear}
        </button>
      </div>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={`[INFO ONLY] · v${NAVIGATOR_META.schemaVersion} · ${NAVIGATOR_META.issueRef}`}
        badgeType="accent"
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Probation & Aftercare Navigator' },
        ]}
      />

      <section className="parn-info-banner" role="note" aria-label="Informational disclaimer">
        <p className="parn-info-banner__title">{copy.infoBannerTitle}</p>
        <p>{copy.infoBannerBody}</p>
      </section>

      <p className="parn-privacy-note" role="status">
        <strong>Session-Only & Privacy First:</strong> {copy.privacyReminder}
      </p>

      <section className="parn-toolbar parn-no-print" aria-label="Referral filters and context">
        <div className="parn-field">
          <label htmlFor="parn-lang">{copy.languageLabel}</label>
          <select id="parn-lang" value={lang} onChange={(e) => setLang(e.target.value)}>
            <option value="en">English (Plain Language)</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>

        <div className="parn-field">
          <label htmlFor="parn-persona">{copy.personaLabel}</label>
          <select id="parn-persona" value={persona} onChange={(e) => setPersona(e.target.value)}>
            {SUPPORT_PERSONA_OPTIONS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>

        <div className="parn-field">
          <label htmlFor="parn-home-district">{copy.homeDistrictLabel}</label>
          <select
            id="parn-home-district"
            value={homeDistrictId}
            onChange={(e) => setHomeDistrictId(e.target.value)}
          >
            {DISTRICTS.map((d) => (
              <option key={d.id} value={d.id}>{d.name}, {d.stateName}</option>
            ))}
          </select>
        </div>

        <div className="parn-field">
          <label htmlFor="parn-current-district">{copy.currentDistrictLabel}</label>
          <select
            id="parn-current-district"
            value={currentDistrictId}
            onChange={(e) => setCurrentDistrictId(e.target.value)}
          >
            {DISTRICTS.map((d) => (
              <option key={d.id} value={d.id}>{d.name}, {d.stateName}</option>
            ))}
          </select>
        </div>

        <div className="parn-field">
          <label htmlFor="parn-category">{copy.categoryLabel}</label>
          <select id="parn-category" value={category} onChange={(e) => setCategory(e.target.value)}>
            {SERVICE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </div>

        <div className="parn-field">
          <label htmlFor="parn-referral-mode">{copy.referralModeLabel}</label>
          <select
            id="parn-referral-mode"
            value={referralMode}
            onChange={(e) => setReferralMode(e.target.value)}
          >
            {REFERRAL_MODES.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </div>

        <div className="parn-field">
          <label htmlFor="parn-urgency">{copy.urgencyLabel}</label>
          <select id="parn-urgency" value={urgency} onChange={(e) => setUrgency(e.target.value)}>
            {URGENCY_OPTIONS.map((u) => (
              <option key={u.id} value={u.id}>{u.label}</option>
            ))}
          </select>
        </div>
      </section>

      <div className="parn-tablist" role="tablist" aria-label="Navigator sections">
        {copy.tabs.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => { tabRefs.current[idx] = el; }}
            id={`parn-tab-${tab.id}`}
            type="button"
            role="tab"
            className="parn-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`parn-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'guided' && (
        <div id="parn-panel-guided" role="tabpanel" aria-labelledby="parn-tab-guided">
          <section className="parn-card" aria-labelledby="parn-stages-heading">
            <h2 id="parn-stages-heading">5-Step Guided Referral Workflow</h2>
            <ol className="parn-stage-list">
              {GUIDED_STAGES.map((stage) => (
                <li key={stage.id} className="parn-stage-item">
                  <strong>{stage.order}. {stage.title}</strong>
                  <p style={{ margin: '0.25rem 0 0' }}>{stage.description}</p>
                </li>
              ))}
            </ol>
          </section>

          <SafetyRoutingPanel
            safetyFlags={safetyFlags}
            onToggleFlag={toggleSafetyFlag}
            safetyResult={safetyResult}
          />

          <CrossJurisdictionPanel
            crossContext={directoryResult.crossContext}
            nocChecked={hasTransferOrderOrNoc}
            onToggleNoc={() => setHasTransferOrderOrNoc((v) => !v)}
          />

          <section className="parn-card" aria-labelledby="parn-readiness-heading">
            <h2 id="parn-readiness-heading">Step 4 & 5: Offline Readiness & Redacted Referral Brief</h2>
            <p>
              Selected services: <strong>{selectedServiceIds.length}</strong>. Choose services in the
              Service Directory tab to see typical offline documents, or build a general referral brief
              right now for DLSA (15100) / a supervising office.
            </p>

            {checklist.items.length > 0 && (
              <div>
                <p>
                  Offline document preparation: <strong>{checklist.summary.completed}/{checklist.summary.total}</strong>{' '}
                  ({checklist.summary.percent}%). Keep all originals offline.
                </p>
                <div className="parn-checkbox-grid">
                  {checklist.items.map((item) => (
                    <label key={item.id} className="parn-checkbox-row">
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={() => toggleChecklistItem(item.id)}
                      />
                      <span>
                        <strong>{item.label}</strong> ({item.serviceName})
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="parn-field" style={{ marginTop: '0.75rem' }}>
              <label htmlFor="parn-brief-note">
                Optional general question (no names, phone numbers, FIR/CNR/prison IDs, or addresses)
              </label>
              <textarea
                id="parn-brief-note"
                value={briefNote}
                onChange={(e) => setBriefNote(e.target.value)}
                placeholder="Example: What office hours apply for an inter-district probation transfer enquiry?"
              />
            </div>

            <div className="parn-btn-row">
              <button type="button" className="parn-btn parn-btn--primary" onClick={handleGenerateBrief}>
                {copy.generateBriefBtn}
              </button>
              <button type="button" className="parn-btn" onClick={handleDownloadBrief}>
                {copy.downloadTxtBtn}
              </button>
            </div>

            {briefResult && !briefResult.ok && (
              <div className="parn-alert parn-alert--error" role="alert">
                {briefResult.error}
              </div>
            )}

            {briefTextPreview && (
              <pre className="parn-pre" aria-label="Redacted referral brief preview">
                {briefTextPreview}
              </pre>
            )}
          </section>
        </div>
      )}

      {activeTab === 'directory' && (
        <div id="parn-panel-directory" role="tabpanel" aria-labelledby="parn-tab-directory">
          <section className="parn-card parn-no-print" aria-label="Directory search controls">
            <div className="parn-toolbar" style={{ marginBottom: 0 }}>
              <div className="parn-field">
                <label htmlFor="parn-dir-search">Search directory</label>
                <input
                  id="parn-dir-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. Probation, Aftercare, IRCA, 14416"
                />
              </div>
              <div className="parn-field">
                <label htmlFor="parn-dir-avail">Availability filter</label>
                <select
                  id="parn-dir-avail"
                  value={availabilityFilter}
                  onChange={(e) => setAvailabilityFilter(e.target.value)}
                >
                  <option value="all">All availability states</option>
                  <option value="active">Active only</option>
                  <option value="limited">Limited / waitlist</option>
                  <option value="unavailable">Unavailable (gap view)</option>
                  <option value="unverified">Unverified / outdated</option>
                </select>
              </div>
            </div>
          </section>

          {directoryResult.hasUnavailableInScope && (
            <div className="parn-alert parn-alert--warn" role="status">
              <strong>Unavailable service notice:</strong> One or more local listings in{' '}
              {directoryResult.crossContext.currentDistrict.name} are unavailable or could not be
              confirmed. Verified pan-India remote fallbacks are shown below.
            </div>
          )}

          {directoryResult.availableServices.length > 0 && (
            <section aria-labelledby="parn-active-heading">
              <h2 id="parn-active-heading">
                Active & Limited Services ({directoryResult.availableServices.length})
              </h2>
              <div className="parn-grid">
                {directoryResult.availableServices.map((svc) => (
                  <ServiceCard
                    key={svc.id}
                    service={svc}
                    isSelected={selectedServiceIds.includes(svc.id)}
                    onToggleSelect={toggleServiceSelection}
                  />
                ))}
              </div>
            </section>
          )}

          {directoryResult.unavailableOrUnverifiedServices.length > 0 && (
            <section aria-labelledby="parn-unavail-heading" style={{ marginTop: '1rem' }}>
              <h2 id="parn-unavail-heading">
                Unavailable or Unverified Local Listings ({directoryResult.unavailableOrUnverifiedServices.length})
              </h2>
              <div className="parn-grid">
                {directoryResult.unavailableOrUnverifiedServices.map((svc) => (
                  <ServiceCard
                    key={svc.id}
                    service={svc}
                    isSelected={selectedServiceIds.includes(svc.id)}
                    onToggleSelect={toggleServiceSelection}
                  />
                ))}
              </div>
            </section>
          )}

          {directoryResult.allMatches.length === 0 && (
            <EmptyState
              compact
              title="No local listings matched these filters"
              message="Try broadening Support Type to All, or use the pan-India remote fallback services below."
              actionLabel="Show all services"
              onAction={() => {
                setCategory('all');
                setReferralMode('all');
                setAvailabilityFilter('all');
                setSearchQuery('');
              }}
            />
          )}

          {directoryResult.fallbackServices.length > 0 && (
            <section aria-labelledby="parn-fallback-heading" style={{ marginTop: '1.25rem' }}>
              <h2 id="parn-fallback-heading">
                Pan-India Remote Fallback Support ({directoryResult.fallbackServices.length})
              </h2>
              <div className="parn-grid">
                {directoryResult.fallbackServices.map((svc) => (
                  <ServiceCard
                    key={svc.id}
                    service={svc}
                    isFallback
                    isSelected={selectedServiceIds.includes(svc.id)}
                    onToggleSelect={toggleServiceSelection}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {activeTab === 'jurisdiction' && (
        <div id="parn-panel-jurisdiction" role="tabpanel" aria-labelledby="parn-tab-jurisdiction">
          <CrossJurisdictionPanel
            crossContext={directoryResult.crossContext}
            nocChecked={hasTransferOrderOrNoc}
            onToggleNoc={() => setHasTransferOrderOrNoc((v) => !v)}
          />
        </div>
      )}

      {activeTab === 'coverage' && (
        <div id="parn-panel-coverage" role="tabpanel" aria-labelledby="parn-tab-coverage">
          <DistrictCoveragePanel onSelectDistrict={handleInspectDistrict} />
        </div>
      )}

      {activeTab === 'sources' && (
        <div id="parn-panel-sources" role="tabpanel" aria-labelledby="parn-tab-sources">
          <SourcesAndVerificationPanel defaultDistrictId={currentDistrictId} />
        </div>
      )}

      {activeTab === 'glossary' && (
        <div id="parn-panel-glossary" role="tabpanel" aria-labelledby="parn-tab-glossary">
          <GlossaryAndRightsPanel />
        </div>
      )}

      <section className="parn-card parn-no-print" aria-labelledby="parn-storage-heading" style={{ marginTop: '1.5rem' }}>
        <h2 id="parn-storage-heading">Privacy & Optional Local Preferences</h2>
        <p>
          Default mode is <strong>Session-Only</strong> (zero bytes saved). You may opt in to save
          non-identifying filter choices in this browser only.
        </p>
        <label className="parn-checkbox-row">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => setConsentGiven(e.target.checked)}
          />
          <span>{copy.saveConsentLabel}</span>
        </label>
        <div className="parn-btn-row">
          <button type="button" className="parn-btn parn-btn--primary" onClick={handleSaveLocally}>
            {copy.saveBtn}
          </button>
          <button type="button" className="parn-btn" onClick={handleQuickClear}>
            {copy.purgeBtn}
          </button>
        </div>
        {storageFeedback && (
          <div
            role={storageFeedback.type === 'error' ? 'alert' : 'status'}
            className={`parn-alert parn-alert--${storageFeedback.type === 'error' ? 'error' : 'status'}`}
          >
            {storageFeedback.text}
          </div>
        )}
      </section>
    </main>
  );
}
