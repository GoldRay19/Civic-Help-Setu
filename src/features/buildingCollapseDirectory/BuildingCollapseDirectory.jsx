/**
 * @file BuildingCollapseDirectory.jsx
 * @description Main accessible, responsive, low-bandwidth workspace for Issue #8036:
 * Building Collapse Public Assistance & Relief Coordination Directory.
 *
 * Includes:
 * - Immediate pan-India emergency quick-dial strip (112, 108, 101, 1070, 1077)
 * - Safety & privacy rules (no entry into damaged structures, no responder interference, no victim identities)
 * - All required async & data states: loading, empty, stale-data, error (with retry), unavailable-source
 * - Keyboard-accessible ARIA tabs (ArrowLeft / ArrowRight / Home / End)
 * - Strict separation between confirmed official services and local unverified community leads
 * - Memory-only default with explicit local-storage opt-in and one-click clear
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { OFFICIAL_DIRECTORY_RECORDS, SAFETY_AND_PRIVACY_RULES } from './catalog.js';
import {
  CATALOG_VERSION,
  DEFAULT_REFERENCE_DATE,
  VIEW_TABS,
  normalizeReferenceDate,
} from './schema.js';
import { buildDirectoryViewModel, filterDirectoryRecords } from './directoryEngine.js';
import { clearDirectoryState, loadDirectoryState, saveDirectoryState } from './storage.js';
import {
  CommunityLeadsPanel,
  ContactSheetPanel,
  OfficialDirectoryPanel,
  SourcesOwnershipPanel,
} from './DirectoryPanels.jsx';
import './workspace.css';

const QUICK_DIAL_ITEMS = Object.freeze([
  Object.freeze({ number: '112', label: 'All-in-One Rescue / Police / Fire / Ambulance' }),
  Object.freeze({ number: '108', label: 'Ambulance & Trauma Transport' }),
  Object.freeze({ number: '101', label: 'Fire & Rescue (integrating with 112)' }),
  Object.freeze({ number: '1070', label: 'State Disaster Control Room (SDMA)' }),
  Object.freeze({ number: '1077', label: 'District Disaster Control Room (DDMA)' }),
]);

export default function BuildingCollapseDirectory({
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialOfficialRecords = OFFICIAL_DIRECTORY_RECORDS,
  initialCommunityLeads,
  initialStatus = 'ready',
  initialErrorMessage = '',
  loadDirectory = null,
}) {
  const refDate = normalizeReferenceDate(referenceDate);
  const initialStored = useMemo(() => loadDirectoryState({ referenceDate: refDate }), [refDate]);

  const [activeTab, setActiveTab] = useState('official');
  const [status, setStatus] = useState(initialStatus);
  const [errorMessage, setErrorMessage] = useState(initialErrorMessage);
  const [retryCount, setRetryCount] = useState(0);
  const [officialRecords, setOfficialRecords] = useState(initialOfficialRecords);
  const [communityLeads, setCommunityLeads] = useState(
    Array.isArray(initialCommunityLeads)
      ? initialCommunityLeads
      : initialStored.state.communityLeads
  );
  const [filters, setFilters] = useState(initialStored.state.filters);
  const [consentToStore, setConsentToStore] = useState(initialStored.state.consentToStoreLocally);
  const [storageNotice, setStorageNotice] = useState(initialStored.storageNotice);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef([]);

  const persistIfConsented = useCallback((nextConsent, nextFilters, nextLeads) => {
    const result = saveDirectoryState({
      consentToStoreLocally: nextConsent,
      filters: nextFilters,
      communityLeads: nextLeads,
    });
    setStorageNotice(result.storageNotice);
  }, []);

  const viewModel = useMemo(
    () => buildDirectoryViewModel(officialRecords, communityLeads, { referenceDate: refDate }),
    [officialRecords, communityLeads, refDate]
  );

  const filteredOfficial = useMemo(
    () => filterDirectoryRecords(viewModel.official, filters),
    [viewModel.official, filters]
  );

  const handleFilterChange = (patch) => {
    setFilters((prev) => {
      const next = { ...prev, ...patch };
      persistIfConsented(consentToStore, next, communityLeads);
      return next;
    });
  };

  const handleClearFilters = () => {
    const cleared = { category: 'all', stateCode: 'ALL', freshness: 'all', query: '' };
    setFilters(cleared);
    persistIfConsented(consentToStore, cleared, communityLeads);
    setLiveAnnouncement('All directory filters cleared.');
  };

  const handleAddLead = (sanitizedLead) => {
    setCommunityLeads((prev) => {
      const next = [sanitizedLead, ...prev.filter((item) => item.id !== sanitizedLead.id)];
      persistIfConsented(consentToStore, filters, next);
      return next;
    });
  };

  const handleRemoveLead = (id) => {
    setCommunityLeads((prev) => {
      const next = prev.filter((item) => item.id !== id);
      persistIfConsented(consentToStore, filters, next);
      return next;
    });
    setLiveAnnouncement('Local community lead removed.');
  };

  const handleConsentToggle = (checked) => {
    setConsentToStore(checked);
    persistIfConsented(checked, filters, communityLeads);
    setLiveAnnouncement(
      checked
        ? 'Opt-in local browser storage enabled for non-sensitive filters and redacted leads.'
        : 'Local browser storage turned off and saved browser data cleared.'
    );
  };

  const handleClearAllLocalData = () => {
    clearDirectoryState();
    const clearedFilters = { category: 'all', stateCode: 'ALL', freshness: 'all', query: '' };
    setConsentToStore(false);
    setFilters(clearedFilters);
    setCommunityLeads([]);
    setStorageNotice('');
    setLiveAnnouncement('All local data cleared from memory and browser storage.');
  };

  const handleRefresh = useCallback(async () => {
    if (typeof loadDirectory !== 'function') {
      setStatus('ready');
      setErrorMessage('');
      setLiveAnnouncement('Directory refreshed from verified local catalog snapshot.');
      return;
    }

    setStatus('loading');
    setErrorMessage('');
    setLiveAnnouncement('Refreshing building collapse assistance directory...');
    try {
      const result = await loadDirectory();
      if (result && result.status === 'unavailable') {
        setStatus('unavailable');
        setOfficialRecords(Array.isArray(result.records) ? result.records : []);
        setLiveAnnouncement('Live directory source is currently unavailable.');
        return;
      }
      if (Array.isArray(result)) {
        setOfficialRecords(result);
      } else if (result && Array.isArray(result.records)) {
        setOfficialRecords(result.records);
      }
      setStatus('ready');
      setRetryCount(0);
      setLiveAnnouncement('Directory refreshed.');
    } catch (err) {
      setRetryCount((count) => count + 1);
      setErrorMessage(err instanceof Error ? err.message : 'Unable to reach directory source.');
      setStatus('error');
      setLiveAnnouncement('Error loading directory. Emergency numbers remain available.');
    }
  }, [loadDirectory]);

  const handleTabKeyDown = (event, index) => {
    const count = VIEW_TABS.length;
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % count;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = count - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(VIEW_TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const totalStaleCount = viewModel.summary.staleOfficialCount + viewModel.summary.staleLeadCount;
  const fallbackHelplineBlock = (
    <div className="bcd-banner bcd-banner--safety" style={{ marginTop: '0.85rem' }}>
      <h2>Emergency Fallback (Works Offline)</h2>
      <p>
        Even while directory data cannot load, call <strong>112</strong> (Police, Fire, Ambulance),{' '}
        <strong>108</strong> (Ambulance), <strong>101</strong> (Fire), <strong>1070</strong> (State SDMA), or{' '}
        <strong>1077</strong> (District DDMA).
      </p>
    </div>
  );

  return (
    <div className="bcd-page">
      <a className="bcd-skip-link" href="#bcd-main-content">
        Skip to directory content
      </a>

      <div className="bcd-sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <StandardPageHeader
        className="bcd-header"
        align="left"
        eyebrow="Building Collapse Assistance"
        badgeText="Not a Government Service"
        badgeType="warning"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Building Collapse Assistance Directory' },
        ]}
        title="Building Collapse Public Assistance & Relief Coordination Directory"
        subtitle="Plain-language, low-bandwidth directory of official emergency control rooms, public hospitals, relief desks, temporary shelter guidance, and family assistance channels. Confirmed official sources are strictly separated from unverified community leads."
      />

      <section className="bcd-quick-dial" aria-label="Immediate pan-India emergency numbers">
        <p className="bcd-quick-dial__title">
          Immediate life-safety emergency? Call official rescue directly (this app does not dispatch responders):
        </p>
        {QUICK_DIAL_ITEMS.map((item) => (
          <a key={item.number} className="bcd-quick-dial__item" href={`tel:${item.number}`}>
            <span className="bcd-quick-dial__number">{item.number}</span>{' '}
            <span className="bcd-quick-dial__label">{item.label}</span>
          </a>
        ))}
      </section>

      <div className="bcd-banners">
        <section className="bcd-banner bcd-banner--safety" aria-labelledby="bcd-safety-title">
          <h2 id="bcd-safety-title">Critical Safety &amp; Privacy Notice</h2>
          <ul>
            {SAFETY_AND_PRIVACY_RULES.map((rule) => (
              <li key={rule.id}>
                <strong>{rule.title}:</strong> {rule.detail}
              </li>
            ))}
          </ul>
        </section>

        {totalStaleCount > 0 && status === 'ready' && (
          <section className="bcd-banner bcd-banner--stale" role="status" aria-labelledby="bcd-stale-title">
            <h2 id="bcd-stale-title">Stale-Data &amp; Location Warning</h2>
            <p>
              {viewModel.summary.staleOfficialCount} official record
              {viewModel.summary.staleOfficialCount === 1 ? '' : 's'} and {viewModel.summary.staleLeadCount} local
              community lead{viewModel.summary.staleLeadCount === 1 ? '' : 's'} are marked outdated, relocated, closed,
              or past their re-verification window. Confirm directly before travelling or citing rules.
            </p>
          </section>
        )}

        {viewModel.summary.unavailableOfficialCount > 0 && status === 'ready' && (
          <section className="bcd-banner bcd-banner--unavailable" role="status">
            <h2>Live Sources Unavailable (No Data Invented)</h2>
            <p>
              {viewModel.summary.unavailableOfficialCount} source slot
              {viewModel.summary.unavailableOfficialCount === 1 ? '' : 's'} (including live temporary shelter
              addresses, trauma bed counts, and HTTPS-unconfirmed state portals) are honestly marked unavailable. Use{' '}
              <strong>112</strong>, <strong>1070</strong>, or <strong>1077</strong> for active local updates.
            </p>
          </section>
        )}

        {viewModel.summary.duplicateConflictCount > 0 && status === 'ready' && (
          <section className="bcd-banner bcd-banner--stale" role="status">
            <h2>Possible Duplicate Listings Detected ({viewModel.summary.duplicateConflictCount})</h2>
            <p>
              One or more entries share a matching ID, phone number, URL, or similar name in the same category and
              jurisdiction. Review duplicate badges before sharing contact sheets.
            </p>
          </section>
        )}
      </div>

      <section className="bcd-summary-grid" aria-label="Directory summary counts">
        <div className="bcd-stat">
          <span className="bcd-stat__value">{viewModel.summary.officialConfirmedCount}</span>
          <span className="bcd-stat__label">Confirmed official services</span>
        </div>
        <div className="bcd-stat">
          <span className="bcd-stat__value">{viewModel.summary.officialRoutingCount}</span>
          <span className="bcd-stat__label">Official routing / gap entries</span>
        </div>
        <div className="bcd-stat">
          <span className="bcd-stat__value">{viewModel.summary.unavailableOfficialCount}</span>
          <span className="bcd-stat__label">Unavailable live sources</span>
        </div>
        <div className="bcd-stat">
          <span className="bcd-stat__value">{viewModel.summary.staleOfficialCount}</span>
          <span className="bcd-stat__label">Stale / outdated official items</span>
        </div>
        <div className="bcd-stat">
          <span className="bcd-stat__value">{viewModel.summary.communityLeadCount}</span>
          <span className="bcd-stat__label">Unverified community leads</span>
        </div>
      </section>

      <main id="bcd-main-content">
        {status === 'loading' ? (
          <LoadingState
            title="Loading relief directory"
            message="Checking official control rooms, hospitals, relief desks, shelters, and family support channels..."
          />
        ) : status === 'error' ? (
          <ErrorState
            title="Unable to load directory updates"
            message={errorMessage || 'A network or source error occurred while refreshing the directory.'}
            errorCode="SOURCE_ERROR"
            onRetry={typeof loadDirectory === 'function' ? handleRefresh : null}
            retryCount={retryCount}
            fallbackContent={fallbackHelplineBlock}
          />
        ) : status === 'unavailable' ? (
          <section className="bcd-banner bcd-banner--unavailable" role="alert">
            <h2>Directory Source Currently Unavailable</h2>
            <p>
              The live official source could not be reached. Civic Help Setu does not substitute unverified third-party
              lists or invented contacts.
            </p>
            {typeof loadDirectory === 'function' && (
              <div className="bcd-actions" style={{ marginTop: '0.75rem' }}>
                <button type="button" className="bcd-btn bcd-btn--primary" onClick={handleRefresh}>
                  Try checking source again
                </button>
              </div>
            )}
            {fallbackHelplineBlock}
          </section>
        ) : (
          <>
            <div className="bcd-tablist" role="tablist" aria-label="Directory sections">
              {VIEW_TABS.map((tab, index) => (
                <button
                  key={tab.id}
                  id={`bcd-tab-${tab.id}`}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  className="bcd-tab"
                  aria-selected={activeTab === tab.id}
                  aria-controls={`bcd-panel-${tab.id}`}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {tab.label}
                  {tab.id === 'leads' && communityLeads.length > 0 ? ` (${communityLeads.length})` : ''}
                </button>
              ))}
            </div>

            {activeTab === 'official' && (
              <OfficialDirectoryPanel
                records={filteredOfficial}
                totalOfficialCount={viewModel.official.length}
                filters={filters}
                onFilterChange={handleFilterChange}
                onClearFilters={handleClearFilters}
                onRefresh={typeof loadDirectory === 'function' ? handleRefresh : null}
                isRefreshing={status === 'loading'}
              />
            )}

            {activeTab === 'leads' && (
              <CommunityLeadsPanel
                leads={viewModel.leads}
                referenceDate={refDate}
                onAddLead={handleAddLead}
                onRemoveLead={handleRemoveLead}
                onAnnounce={setLiveAnnouncement}
              />
            )}

            {activeTab === 'contact-sheet' && (
              <ContactSheetPanel
                officialRecords={viewModel.official}
                communityLeads={viewModel.leads}
                referenceDate={refDate}
                onAnnounce={setLiveAnnouncement}
              />
            )}

            {activeTab === 'sources' && (
              <SourcesOwnershipPanel catalogVersion={CATALOG_VERSION} referenceDate={refDate} />
            )}
          </>
        )}
      </main>

      <aside className="bcd-storage-box" aria-label="Local privacy and storage controls">
        <label className="bcd-checkbox" htmlFor="bcd-storage-opt-in">
          <input
            id="bcd-storage-opt-in"
            type="checkbox"
            checked={consentToStore}
            onChange={(e) => handleConsentToggle(e.target.checked)}
          />
          <span>
            Opt in to save filters and redacted local leads in this browser (memory-only by default; zero server
            transmission).
          </span>
        </label>
        <button type="button" className="bcd-btn" onClick={handleClearAllLocalData}>
          Clear all local data
        </button>
        {storageNotice && (
          <p role="status" style={{ width: '100%', margin: 0, color: 'var(--bcd-warn)' }}>
            {storageNotice}
          </p>
        )}
      </aside>
    </div>
  );
}
