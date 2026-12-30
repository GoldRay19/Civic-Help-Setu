/**
 * @file EmergencyMarketPriceGrievanceNavigator.jsx
 * @description Accessible, responsive standalone workspace for Issue #8130:
 * Emergency public market closure, essential goods access and price grievance navigator.
 *
 * Independent civic-information directory:
 *  - Attributes market and distribution portals to verified official sources.
 *  - Displays review timestamps and strictly separates reported prices from verified notices.
 *  - Links consumer complaint (NCH 1915, e-Jagriti, CPGRAMS) and Legal Metrology authorities.
 *  - Never promises live stock availability or publishes unverified accusations.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  DEFAULT_REFERENCE_TIMESTAMP,
  ISSUE_NUMBER,
  RECORD_CATEGORIES,
  STATE_OPTIONS,
  TAB_CATEGORY_MAP,
} from './schema.js';
import { filterOfficialDirectory, formatTimestampIst } from './engine.js';
import {
  ClosureNoticesPanel,
  DistributionPointsPanel,
  GrievanceRouterPanel,
  HelplinesAndMetrologyPanel,
  PricesComparisonPanel,
  SourcesAndCorrectionsPanel,
} from './DirectoryPanels.jsx';
import {
  clearLocalPreferences,
  loadLocalPreferences,
  saveLocalPreferences,
} from './storage.js';
import { OFFICIAL_DIRECTORY_RECORDS } from './sources.js';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'closures', label: 'Closure Notices' },
  { id: 'distribution', label: 'Distribution Points' },
  { id: 'prices', label: 'Official vs. Reported Prices' },
  { id: 'helplines', label: 'Helplines & Legal Metrology' },
  { id: 'grievance', label: 'Grievance Router' },
  { id: 'sources', label: 'Sources & Corrections' },
]);

export default function EmergencyMarketPriceGrievanceNavigator({
  initialLoading = false,
  forceError = false,
  initialTab = 'closures',
  referenceTimestamp = DEFAULT_REFERENCE_TIMESTAMP,
}) {
  const initialLoaded = useMemo(() => loadLocalPreferences(), []);
  const [viewState, setViewState] = useState(
    forceError ? 'error' : initialLoading ? 'loading' : 'ready'
  );
  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.id === initialTab) ? initialTab : 'closures'
  );
  const [selectedState, setSelectedState] = useState(initialLoaded.preferences.selectedState);
  const [searchQuery, setSearchQuery] = useState('');
  const [consentToStoreLocally, setConsentToStoreLocally] = useState(
    initialLoaded.preferences.consentToStoreLocally
  );
  const [checkedChecklistIds, setCheckedChecklistIds] = useState(
    initialLoaded.preferences.checkedChecklistIds
  );
  const [storageNotice, setStorageNotice] = useState(initialLoaded.notice);
  // Resident-reported price notes stay strictly in React memory (never persisted or published).
  const [reportedNotes, setReportedNotes] = useState([]);
  const [prefillSourceId, setPrefillSourceId] = useState('');
  const [liveMessage, setLiveMessage] = useState('');
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const tabRefs = useRef([]);
  const referenceDate = referenceTimestamp.slice(0, 10);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  function persistPreferences(nextConsent, nextState, nextChecklist) {
    const result = saveLocalPreferences({
      consentToStoreLocally: nextConsent,
      selectedState: nextState,
      checkedChecklistIds: nextChecklist,
    });
    if (result.notice) {
      setStorageNotice(result.notice);
    } else if (nextConsent && result.saved) {
      setStorageNotice('Optional browser storage active for state selection and checklist ticks only.');
    } else if (!nextConsent) {
      setStorageNotice('Local storage disabled and saved preferences removed.');
    }
  }

  const closureRecords = useMemo(
    () =>
      filterOfficialDirectory(OFFICIAL_DIRECTORY_RECORDS, {
        stateCode: selectedState,
        categories: TAB_CATEGORY_MAP.closures,
        searchQuery,
        referenceTimestamp,
      }),
    [selectedState, searchQuery, referenceTimestamp]
  );

  const distributionRecords = useMemo(
    () =>
      filterOfficialDirectory(OFFICIAL_DIRECTORY_RECORDS, {
        stateCode: selectedState,
        categories: TAB_CATEGORY_MAP.distribution,
        searchQuery,
        referenceTimestamp,
      }),
    [selectedState, searchQuery, referenceTimestamp]
  );

  const benchmarkRecords = useMemo(
    () =>
      filterOfficialDirectory(OFFICIAL_DIRECTORY_RECORDS, {
        stateCode: selectedState,
        categories: TAB_CATEGORY_MAP.prices,
        searchQuery,
        referenceTimestamp,
      }),
    [selectedState, searchQuery, referenceTimestamp]
  );

  const helplineRecords = useMemo(
    () =>
      filterOfficialDirectory(OFFICIAL_DIRECTORY_RECORDS, {
        stateCode: selectedState,
        categories: TAB_CATEGORY_MAP.helplines,
        searchQuery,
        referenceTimestamp,
      }),
    [selectedState, searchQuery, referenceTimestamp]
  );

  const allFilteredRecords = useMemo(
    () =>
      filterOfficialDirectory(OFFICIAL_DIRECTORY_RECORDS, {
        stateCode: selectedState,
        categories: null,
        searchQuery,
        referenceTimestamp,
      }),
    [selectedState, searchQuery, referenceTimestamp]
  );

  const nchHelpline = useMemo(
    () =>
      OFFICIAL_DIRECTORY_RECORDS.find(
        (r) => r.category === RECORD_CATEGORIES.CONSUMER_HELPLINE
      ),
    []
  );

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const target = TABS[nextIndex];
    setActiveTab(target.id);
    setLiveMessage(`Switched to ${target.label} tab.`);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleResetFilters() {
    setSelectedState('ALL');
    setSearchQuery('');
    persistPreferences(consentToStoreLocally, 'ALL', checkedChecklistIds);
    setLiveMessage('Filters reset to All India.');
  }

  function handleFlagSource(id) {
    setPrefillSourceId(id);
    setActiveTab('sources');
    setLiveMessage('Opened outdated-link correction draft for selected official source.');
  }

  function handleToggleChecklist(id) {
    const next = checkedChecklistIds.includes(id)
      ? checkedChecklistIds.filter((item) => item !== id)
      : [...checkedChecklistIds, id];
    setCheckedChecklistIds(next);
    persistPreferences(consentToStoreLocally, selectedState, next);
  }

  function handleClearAllLocalData() {
    clearLocalPreferences();
    setConsentToStoreLocally(false);
    setSelectedState('ALL');
    setSearchQuery('');
    setCheckedChecklistIds([]);
    setReportedNotes([]);
    setPrefillSourceId('');
    setStorageNotice('Cleared all local preferences and temporary resident notes.');
    setLiveMessage('All local data cleared.');
  }

  if (viewState === 'loading') {
    return (
      <main className="empg-page">
        <LoadingState
          title="Loading official market directory"
          message="Checking verified government portals, helplines, and timestamps..."
        />
      </main>
    );
  }

  if (viewState === 'error') {
    return (
      <main className="empg-page">
        <ErrorState
          title="Unable to render market directory view"
          message="Try reloading the local official directory catalog."
          errorCode="EMPG-8130"
          onRetry={() => {
            setViewState('ready');
            setLiveMessage('Directory reloaded from local verified catalog.');
          }}
          retryLabel="Reload directory"
        />
      </main>
    );
  }

  return (
    <main className="empg-page">
      <div className="empg-container">
        <StandardPageHeader
          eyebrow={`Civic Information Directory • Issue #${ISSUE_NUMBER}`}
          badgeText="Independent Guide"
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Market & Price Grievance Navigator' },
          ]}
          title="Emergency Market Closure, Essential Goods & Price Grievance Navigator"
          subtitle="Verified directory of official market closure alert portals, authorized essential-goods distribution networks, consumer helplines (1915), Legal Metrology authorities, and price monitoring channels."
        >
          <a
            className="empg-link-btn"
            href="https://consumerhelpline.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
          >
            National Consumer Helpline (1915)
          </a>
          <a
            className="empg-secondary-link"
            href="https://sachet.ndma.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
          >
            SACHET Disaster Alerts
          </a>
          <a
            className="empg-secondary-link"
            href="https://fcainfoweb.nic.in/"
            target="_blank"
            rel="noopener noreferrer"
          >
            PMD Official Prices
          </a>
        </StandardPageHeader>

        <div className="empg-safety-banner" role="region" aria-label="Verification and safety notice">
          <p>
            <strong>Not a government service or live stock tracker.</strong> All market and
            distribution updates are attributed to official sources with review timestamps (catalog
            checked <strong>{formatTimestampIst(referenceTimestamp)}</strong>). This tool{' '}
            <strong>does not promise stock availability</strong> and{' '}
            <strong>does not publish unverified accusations</strong> or unverified resident price
            claims.
          </p>
          {nchHelpline && (
            <p className="empg-small-note">
              For urgent overcharging or unfair-trade grievances: call{' '}
              <a href="tel:1915">1915</a> or <a href="tel:1800114000">1800-11-4000</a> (8:00 AM –
              8:00 PM IST, except national holidays) or use{' '}
              <a
                href="https://e-jagriti.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
              >
                e-Jagriti
              </a>{' '}
              for formal commission filings.
            </p>
          )}
        </div>

        {isOffline && (
          <div className="empg-alert empg-alert--warn" role="status">
            <strong>Offline mode:</strong> Showing the bundled official portal catalog checked on{' '}
            {formatTimestampIst(referenceTimestamp)}. Live portal redirects require connectivity.
          </div>
        )}

        <div className="empg-controls" role="search" aria-label="Filter official directory">
          <label className="empg-field">
            <span>State / Union Territory</span>
            <select
              value={selectedState}
              onChange={(e) => {
                const nextState = e.target.value;
                setSelectedState(nextState);
                persistPreferences(consentToStoreLocally, nextState, checkedChecklistIds);
                setLiveMessage(`Filtered directory to ${nextState}.`);
              }}
            >
              {STATE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="empg-field empg-field--grow">
            <span>Search official authorities, portals, or commodities</span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. Legal Metrology, Ration, NCH, NAFED, Onion"
            />
          </label>

          {(selectedState !== 'ALL' || searchQuery) && (
            <button type="button" className="empg-secondary-btn" onClick={handleResetFilters}>
              Reset filters
            </button>
          )}
        </div>

        <div className="empg-tablist" role="tablist" aria-label="Navigator sections">
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`empg-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`empg-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                className={`empg-tab${selected ? ' empg-tab--active' : ''}`}
                onClick={() => {
                  setActiveTab(tab.id);
                  setLiveMessage(`Switched to ${tab.label} tab.`);
                }}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
                {tab.id === 'prices' && reportedNotes.length > 0 && (
                  <span className="empg-tab-count" title="Unverified local notes in memory">
                    {reportedNotes.length} local
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div
          id={`empg-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`empg-tab-${activeTab}`}
          className="empg-tabpanel"
        >
          {activeTab === 'closures' && (
            <ClosureNoticesPanel
              records={closureRecords}
              onResetFilters={handleResetFilters}
              onFlagSource={handleFlagSource}
            />
          )}
          {activeTab === 'distribution' && (
            <DistributionPointsPanel
              records={distributionRecords}
              onResetFilters={handleResetFilters}
              onFlagSource={handleFlagSource}
            />
          )}
          {activeTab === 'prices' && (
            <PricesComparisonPanel
              benchmarkRecords={benchmarkRecords}
              stateCode={selectedState}
              referenceDate={referenceDate}
              reportedNotes={reportedNotes}
              onAddReportedNote={(note) => {
                setReportedNotes((prev) => [note, ...prev]);
                setLiveMessage(
                  `Saved unverified local note for ${note.itemName}. Not published to official directory.`
                );
              }}
              onRemoveReportedNote={(id) => {
                setReportedNotes((prev) => prev.filter((item) => item.id !== id));
                setLiveMessage('Removed local note.');
              }}
              onClearReportedNotes={() => {
                setReportedNotes([]);
                setLiveMessage('Cleared all unverified local price notes.');
              }}
              onFlagSource={handleFlagSource}
            />
          )}
          {activeTab === 'helplines' && (
            <HelplinesAndMetrologyPanel
              records={helplineRecords}
              onResetFilters={handleResetFilters}
              onFlagSource={handleFlagSource}
            />
          )}
          {activeTab === 'grievance' && (
            <GrievanceRouterPanel
              stateCode={selectedState}
              referenceDate={referenceDate}
              checkedChecklistIds={checkedChecklistIds}
              onToggleChecklist={handleToggleChecklist}
              onResetChecklist={() => {
                setCheckedChecklistIds([]);
                persistPreferences(consentToStoreLocally, selectedState, []);
              }}
            />
          )}
          {activeTab === 'sources' && (
            <SourcesAndCorrectionsPanel
              records={allFilteredRecords}
              referenceDate={referenceDate}
              selectedSourceId={prefillSourceId || OFFICIAL_DIRECTORY_RECORDS[0].id}
              onSelectSourceId={setPrefillSourceId}
            />
          )}
        </div>

        <footer className="empg-privacy-footer" aria-labelledby="empg-privacy-heading">
          <h2 id="empg-privacy-heading">Privacy &amp; optional local storage</h2>
          <p className="empg-small-note">
            Memory-only by default. Enabling the checkbox below saves only your selected state/UT
            and evidence checklist ticks in this browser. Reported prices, free-text notes, and
            grievance drafts are never written to localStorage and never leave your browser.
          </p>
          <div className="empg-footer-controls">
            <label className="empg-check-label">
              <input
                type="checkbox"
                checked={consentToStoreLocally}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setConsentToStoreLocally(checked);
                  if (!checked) {
                    clearLocalPreferences();
                    setStorageNotice('Local storage disabled and saved preferences removed.');
                  } else {
                    persistPreferences(true, selectedState, checkedChecklistIds);
                  }
                }}
              />
              <span>Remember state selection and checklist ticks on this device</span>
            </label>
            <button
              type="button"
              className="empg-secondary-btn"
              onClick={handleClearAllLocalData}
            >
              Clear all local data
            </button>
          </div>
          {storageNotice && (
            <p className="empg-small-note" role="status">
              {storageNotice}
            </p>
          )}
        </footer>

        <div className="empg-sr-only" role="status" aria-live="polite">
          {liveMessage}
        </div>
      </div>
    </main>
  );
}
