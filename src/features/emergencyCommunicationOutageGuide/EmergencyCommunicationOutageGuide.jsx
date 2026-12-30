/**
 * @file EmergencyCommunicationOutageGuide.jsx
 * @description Main responsive, keyboard-accessible, text-first workspace for
 * Issue #8059: Emergency communication outage and alternate channel guide.
 *
 * Reuses Civic Help Setu components and utilities:
 * - StandardPageHeader
 * - AsyncStatePanel (LoadingState, ErrorState)
 * - useOptionalAuth (SSR-safe)
 * - fillTextPrintWindow / PETITION_PRINT_BODY_STYLE
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { useOptionalAuth } from '../../context/AuthContext.jsx';
import {
  PETITION_PRINT_BODY_STYLE,
  fillTextPrintWindow,
} from '../../utils/printHtml.js';
import {
  DISTRICT_PROFILES,
  GUIDE_DISCLAIMER,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  addOrAmendOutageNotice,
  buildOfflineCardJson,
  buildOfflineContactCard,
  buildSourceMap,
  canMaintainGuide,
  evaluateChannel,
  evaluateOutageNotices,
  exportChannelsCsv,
  filterChannels,
  filterNotices,
  formatOfflineCardText,
  updateChannelVerificationStatus,
} from './engine.js';
import { redactText } from './privacy.js';
import {
  CHANNEL_TYPES,
  DATA_KINDS,
  DEFAULT_REFERENCE_TIME,
} from './schema.js';
import {
  clearCardNotesState,
  loadCardNotesState,
  loadGuideState,
  saveCardNotesState,
  saveGuideState,
} from './storage.js';
import {
  ChannelsPanel,
  GuideAndSourcesPanel,
  MaintainerPanel,
  OfflineCardPanel,
  OutageNoticesPanel,
} from './WorkspacePanels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'notices', label: 'Outage Notices' },
  { id: 'channels', label: 'Alternate Channels' },
  { id: 'card', label: 'Offline Contact Card' },
  { id: 'maintainer', label: 'Maintainer Review' },
  { id: 'sources', label: 'Guide & Sources' },
]);

function triggerDownload(filename, content, mimeType) {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof Blob === 'undefined'
  ) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return true;
}

export default function EmergencyCommunicationOutageGuide({
  initialState = 'ready',
  initialError = '',
  initialChannels = null,
  initialNotices = null,
  initialSources = OFFICIAL_SOURCES,
  referenceTime = DEFAULT_REFERENCE_TIME,
  customStorage = null,
  actorOverride = undefined,
} = {}) {
  const auth = useOptionalAuth();
  const actor = actorOverride !== undefined ? actorOverride : auth?.user || null;
  const canMaintain = canMaintainGuide(actor);

  const [viewState, setViewState] = useState(initialState);
  const [errorMsg, setErrorMsg] = useState(initialError);
  const [retryCount, setRetryCount] = useState(0);
  const [activeTab, setActiveTab] = useState('notices');
  const [liveStatus, setLiveStatus] = useState('');
  const [isBrowserOffline, setIsBrowserOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );

  const tabRefs = useRef([]);

  // Loaded directory state
  const [guideInit] = useState(() => {
    if (Array.isArray(initialChannels) || Array.isArray(initialNotices)) {
      return {
        channels: Array.isArray(initialChannels) ? initialChannels : [],
        notices: Array.isArray(initialNotices) ? initialNotices : [],
        auditLog: [],
        recoveredFromCorrupt: false,
        storageStatus: 'ready',
      };
    }
    return loadGuideState(customStorage);
  });

  const [channels, setChannels] = useState(guideInit.channels);
  const [notices, setNotices] = useState(guideInit.notices);
  const [auditLog, setAuditLog] = useState(guideInit.auditLog);
  const [storageBanner, setStorageBanner] = useState(() =>
    guideInit.recoveredFromCorrupt
      ? 'Saved directory data could not be validated. Seeded reference data has been restored safely.'
      : ''
  );

  const [notesInit] = useState(() => loadCardNotesState(customStorage));
  const [localNotes, setLocalNotes] = useState(notesInit.state.notes);

  // Filters
  const [districtCode, setDistrictCode] = useState('OD-BAL');
  const [channelType, setChannelType] = useState('all');
  const [channelStatus, setChannelStatus] = useState('all');
  const [includeNational, setIncludeNational] = useState(true);
  const [includeSuperseded, setIncludeSuperseded] = useState(false);
  const [includeDemo, setIncludeDemo] = useState(true);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOffline = () => setIsBrowserOffline(true);
    const goOnline = () => setIsBrowserOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  const sourceMap = useMemo(() => buildSourceMap(initialSources), [initialSources]);
  const unavailableSourceCount = useMemo(
    () => initialSources.filter((s) => s.availabilityStatus === 'unavailable').length,
    [initialSources]
  );

  const evaluatedChannels = useMemo(
    () =>
      channels.map((ch) =>
        evaluateChannel(ch, { sourceMap, referenceTime })
      ),
    [channels, sourceMap, referenceTime]
  );

  const { evaluated: evaluatedNotices, conflictGroups } = useMemo(
    () =>
      evaluateOutageNotices(notices, { sourceMap, referenceTime }),
    [notices, sourceMap, referenceTime]
  );

  const filteredChannels = useMemo(
    () =>
      filterChannels(evaluatedChannels, {
        districtCode,
        includeNational,
        channelType,
        status: channelStatus,
        includeSuperseded,
        includeDemo,
        query,
      }),
    [evaluatedChannels, districtCode, includeNational, channelType, channelStatus, includeSuperseded, includeDemo, query]
  );

  const filteredNotices = useMemo(
    () =>
      filterNotices(evaluatedNotices, {
        districtCode,
        includeDemo,
        query,
      }),
    [evaluatedNotices, districtCode, includeDemo, query]
  );

  const selectedDistrictProfile = useMemo(
    () =>
      DISTRICT_PROFILES.find((d) => d.code === districtCode) || {
        code: 'ALL',
        label: 'All Listed Districts',
      },
    [districtCode]
  );

  const offlineCard = useMemo(
    () =>
      buildOfflineContactCard({
        districtProfile: selectedDistrictProfile,
        evaluatedChannels,
        evaluatedNotices,
        localNotes,
        referenceTime,
      }),
    [selectedDistrictProfile, evaluatedChannels, evaluatedNotices, localNotes, referenceTime]
  );

  const stats = useMemo(() => {
    const activeCh = filteredChannels.filter((c) => c.effectiveStatus !== 'superseded');
    return {
      verified: activeCh.filter((c) => c.effectiveStatus === 'verified').length,
      stale: activeCh.filter((c) => c.effectiveStatus === 'stale' || c.effectiveStatus === 'outdated').length,
      flagged: activeCh.filter((c) => c.effectiveStatus === 'unverified' || c.effectiveStatus === 'unavailable').length,
      conflicts: filteredNotices.filter((n) => n.isConflicting).length,
    };
  }, [filteredChannels, filteredNotices]);

  const referenceDate = String(referenceTime).slice(0, 10);

  const resetFilters = useCallback(() => {
    setChannelType('all');
    setChannelStatus('all');
    setQuery('');
    setIncludeDemo(true);
    setLiveStatus('Filters reset.');
  }, []);

  const handleRetry = useCallback(() => {
    setRetryCount((count) => count + 1);
    const reloaded = loadGuideState(customStorage);
    setChannels(reloaded.channels);
    setNotices(reloaded.notices);
    setAuditLog(reloaded.auditLog);
    setErrorMsg('');
    setViewState('ready');
    setLiveStatus('Directory reloaded from local reference catalog.');
  }, [customStorage]);

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === -1) return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleAddNote = useCallback(
    ({ label, text }) => {
      const cleanLabel = redactText(label, { max: 80, multiline: false });
      const cleanText = redactText(text, { max: 320 });
      const nextNotes = [
        {
          id: `note-${Date.now().toString(36)}-${localNotes.length}`,
          districtCode: selectedDistrictProfile.code,
          label: cleanLabel.text || 'Local note',
          text: cleanText.text,
          createdAt: referenceTime,
          provenance: DATA_KINDS.USER_ENTERED,
          isOfficialStatus: false,
        },
        ...localNotes,
      ];
      const saved = saveCardNotesState({ notes: nextNotes }, customStorage);
      setLocalNotes(saved.state.notes);
      const redactions = cleanLabel.redactionCount + cleanText.redactionCount;
      setLiveStatus(
        redactions > 0
          ? `Note saved locally with ${redactions} sensitive pattern(s) redacted.`
          : saved.ok
            ? 'Personal backup note saved locally.'
            : saved.reason
      );
      if (!saved.ok) setStorageBanner(saved.reason);
    },
    [localNotes, selectedDistrictProfile.code, referenceTime, customStorage]
  );

  const handleDeleteNote = useCallback(
    (noteId) => {
      const nextNotes = localNotes.filter((n) => n.id !== noteId);
      const saved = saveCardNotesState({ notes: nextNotes }, customStorage);
      setLocalNotes(saved.state.notes);
      setLiveStatus('Local note removed.');
    },
    [localNotes, customStorage]
  );

  const handleClearNotes = useCallback(() => {
    const empty = clearCardNotesState(customStorage);
    setLocalNotes(empty.notes);
    setLiveStatus('All local backup notes cleared.');
  }, [customStorage]);

  const handleCopyChannelText = useCallback((ch) => {
    const summary = [
      ch.title,
      `Status: ${ch.effectiveStatus}`,
      `Jurisdiction: ${ch.jurisdiction?.label}`,
      ch.shortcode ? `Shortcode: ${ch.shortcode}` : null,
      `Last verified: ${ch.lastVerifiedDate || 'Not verified'}`,
      `Source: ${ch.resolvedUrl || 'None'}`,
      `Note: ${ch.uncertaintyNote}`,
    ]
      .filter(Boolean)
      .join(' | ');
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(summary).then(
        () => setLiveStatus(`Copied summary for ${ch.title}.`),
        () => setLiveStatus('Clipboard unavailable; select and copy text directly.')
      );
    } else {
      setLiveStatus('Clipboard unavailable; open the Offline Contact Card tab to download text.');
    }
  }, []);

  const handlePrintCard = useCallback(() => {
    if (typeof window === 'undefined' || typeof window.open !== 'function') return;
    const win = window.open('', '_blank');
    if (!win) {
      setLiveStatus('Print window blocked; use Download .txt instead.');
      return;
    }
    fillTextPrintWindow(
      win,
      `Offline Emergency Card - ${offlineCard.districtLabel}`,
      formatOfflineCardText(offlineCard),
      PETITION_PRINT_BODY_STYLE
    );
    win.print?.();
    setLiveStatus('Opened printable offline contact card.');
  }, [offlineCard]);

  const handleDownloadTxt = useCallback(() => {
    const slug = selectedDistrictProfile.code.toLowerCase();
    triggerDownload(
      `offline-comm-card-${slug}.txt`,
      formatOfflineCardText(offlineCard),
      'text/plain;charset=utf-8'
    );
    setLiveStatus('Offline contact card (.txt) downloaded.');
  }, [offlineCard, selectedDistrictProfile.code]);

  const handleDownloadJson = useCallback(() => {
    const slug = selectedDistrictProfile.code.toLowerCase();
    triggerDownload(
      `offline-comm-card-${slug}.json`,
      buildOfflineCardJson(offlineCard),
      'application/json;charset=utf-8'
    );
    setLiveStatus('Offline contact card (.json) downloaded.');
  }, [offlineCard, selectedDistrictProfile.code]);

  const handleDownloadCsv = useCallback(() => {
    triggerDownload(
      `comm-channels-${selectedDistrictProfile.code.toLowerCase()}.csv`,
      exportChannelsCsv(filteredChannels),
      'text/csv;charset=utf-8'
    );
    setLiveStatus('Filtered channel directory (.csv) exported.');
  }, [filteredChannels, selectedDistrictProfile.code]);

  const handleUpdateChannelStatus = useCallback(
    (payload) => {
      try {
        const res = updateChannelVerificationStatus({
          channels,
          auditLog,
          ...payload,
          actor,
          nowIso: referenceTime,
          sourceMap,
        });
        if (!res.ok) return res;
        setChannels(res.channels);
        setAuditLog(res.auditLog);
        const saved = saveGuideState(
          { channels: res.channels, notices, auditLog: res.auditLog },
          customStorage
        );
        if (!saved.ok) setStorageBanner(saved.reason);
        setLiveStatus(`Updated channel status to ${payload.nextStatus}.`);
        return res;
      } catch (err) {
        return { ok: false, errors: [err.message || 'Action denied.'] };
      }
    },
    [channels, auditLog, notices, actor, referenceTime, sourceMap, customStorage]
  );

  const handleAddNotice = useCallback(
    (draftNotice) => {
      try {
        const res = addOrAmendOutageNotice({
          notices,
          auditLog,
          draftNotice,
          actor,
          nowIso: referenceTime,
          sourceMap,
        });
        if (!res.ok) return res;
        setNotices(res.notices);
        setAuditLog(res.auditLog);
        const saved = saveGuideState(
          { channels, notices: res.notices, auditLog: res.auditLog },
          customStorage
        );
        if (!saved.ok) setStorageBanner(saved.reason);
        setLiveStatus('Outage notice version saved locally.');
        return res;
      } catch (err) {
        return { ok: false, errors: [err.message || 'Action denied.'] };
      }
    },
    [notices, auditLog, channels, actor, referenceTime, sourceMap, customStorage]
  );

  const handleResetWorkspace = useCallback(() => {
    const fresh = loadGuideState({
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    });
    setChannels(fresh.channels);
    setNotices(fresh.notices);
    setAuditLog([]);
    saveGuideState({ channels: fresh.channels, notices: fresh.notices, auditLog: [] }, customStorage);
    setLiveStatus('Reset workspace to seeded official references and demo edge cases.');
  }, [customStorage]);

  return (
    <main className="ecog-page" lang="en">
      <div className="ecog-container">
        <StandardPageHeader
          eyebrow="Emergency Preparedness"
          badgeText="Text-first · Low bandwidth"
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Communication Outage Guide' },
          ]}
          title="Emergency Communication Outage & Alternate Channel Guide"
          subtitle="District-level guide to official communication outage notices and alternate public information channels—radio, government websites, control rooms, and notice locations—with timestamps, source links, and offline contact cards."
        />

        <div className="ecog-disclaimer" role="note" aria-label="Important scope and safety disclaimer">
          <strong>Important:</strong> {GUIDE_DISCLAIMER}
        </div>

        {isBrowserOffline && (
          <div className="ecog-banner ecog-banner--warning" role="status" aria-live="polite">
            <strong>Browser reports offline.</strong> Previously loaded references and the Offline
            Contact Card remain readable. Browser offline state does not prove a wider telecom
            outage, and being online does not confirm emergency channels are reachable.
          </div>
        )}

        {storageBanner && (
          <div className="ecog-banner ecog-banner--warning" role="status" aria-live="polite">
            {storageBanner}
          </div>
        )}

        {unavailableSourceCount > 0 && viewState === 'ready' && (
          <div className="ecog-banner ecog-banner--info" role="note">
            <strong>Unavailable source notice:</strong> {unavailableSourceCount} source reference
            in this catalog is marked unavailable (demo edge case). Affected entries are flagged
            and excluded from verified offline card recommendations.
          </div>
        )}

        {viewState === 'loading' && (
          <LoadingState
            title="Loading communication outage guide"
            message="Preparing district references, freshness checks, and offline contact cards..."
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to load communication outage guide"
            message={errorMsg || 'The local directory data could not be loaded.'}
            errorCode="OUTAGE_GUIDE_LOAD_ERROR"
            onRetry={handleRetry}
            retryLabel="Retry loading guide"
            retryCount={retryCount}
            fallbackContent={
              <p className="ecog-muted">
                If reachable on a phone network, try national emergency shortcode 112 or check
                your district portal via igod.gov.in/districts.
              </p>
            }
          />
        )}

        {viewState === 'unavailable' && (
          <section className="ecog-banner ecog-banner--danger" role="alert">
            <h2>Source directory unavailable</h2>
            <p>
              Authoritative outage notices could not be fetched or verified. Do not assume any
              network is operational. Retry below or listen to local Akashvani bulletins on a
              battery-powered radio.
            </p>
            <div className="ecog-actions">
              <button type="button" className="ecog-btn" onClick={handleRetry}>
                Retry directory
              </button>
            </div>
          </section>
        )}

        {viewState === 'ready' && (
          <>
            <section className="ecog-toolbar ecog-no-print" aria-label="District and channel filters">
              <div className="ecog-field">
                <label htmlFor="ecog-district">District jurisdiction</label>
                <select
                  id="ecog-district"
                  value={districtCode}
                  onChange={(e) => setDistrictCode(e.target.value)}
                >
                  {DISTRICT_PROFILES.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.label}
                    </option>
                  ))}
                  <option value="ALL">All listed districts</option>
                </select>
              </div>

              <div className="ecog-field">
                <label htmlFor="ecog-search">Search text</label>
                <input
                  id="ecog-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Radio, control room, SACHET..."
                />
              </div>

              <div className="ecog-field">
                <label htmlFor="ecog-type">Channel type</label>
                <select
                  id="ecog-type"
                  value={channelType}
                  onChange={(e) => setChannelType(e.target.value)}
                >
                  <option value="all">All types</option>
                  {CHANNEL_TYPES.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ecog-field">
                <label htmlFor="ecog-status">Verification status</label>
                <select
                  id="ecog-status"
                  value={channelStatus}
                  onChange={(e) => setChannelStatus(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  <option value="verified">Verified</option>
                  <option value="stale">Stale (&gt;30d)</option>
                  <option value="outdated">Outdated (&gt;90d)</option>
                  <option value="unverified">Unverified</option>
                  <option value="unavailable">Unavailable</option>
                </select>
              </div>

              <label className="ecog-checkbox-row">
                <input
                  type="checkbox"
                  checked={includeNational}
                  onChange={(e) => setIncludeNational(e.target.checked)}
                />
                Include national channels
              </label>

              <label className="ecog-checkbox-row">
                <input
                  type="checkbox"
                  checked={includeDemo}
                  onChange={(e) => setIncludeDemo(e.target.checked)}
                />
                Show illustrative edge-case samples
              </label>

              <label className="ecog-checkbox-row">
                <input
                  type="checkbox"
                  checked={includeSuperseded}
                  onChange={(e) => setIncludeSuperseded(e.target.checked)}
                />
                Show superseded history
              </label>
            </section>

            <section className="ecog-summary-strip" aria-label="Current filter summary">
              <div className="ecog-stat">
                <span className="ecog-stat__num">{stats.verified}</span>
                <span className="ecog-stat__label">Verified references</span>
              </div>
              <div className="ecog-stat">
                <span className="ecog-stat__num">{stats.stale}</span>
                <span className="ecog-stat__label">Stale / outdated contacts</span>
              </div>
              <div className="ecog-stat">
                <span className="ecog-stat__num">{stats.flagged}</span>
                <span className="ecog-stat__label">Unverified / unavailable</span>
              </div>
              <div className="ecog-stat">
                <span className="ecog-stat__num">{stats.conflicts}</span>
                <span className="ecog-stat__label">Conflicting notices</span>
              </div>
            </section>

            <div className="ecog-tabs ecog-no-print" role="tablist" aria-label="Guide sections">
              {TABS.map((tab, index) => (
                <button
                  key={tab.id}
                  id={`ecog-tab-${tab.id}`}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  className="ecog-tab"
                  aria-selected={activeTab === tab.id}
                  aria-controls={`ecog-panel-${tab.id}`}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              id={`ecog-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`ecog-tab-${activeTab}`}
              tabIndex={0}
            >
              {activeTab === 'notices' && (
                <OutageNoticesPanel
                  notices={filteredNotices}
                  conflictGroups={conflictGroups}
                  includeDemo={includeDemo}
                  onToggleDemo={() => setIncludeDemo(true)}
                  onResetFilters={resetFilters}
                />
              )}

              {activeTab === 'channels' && (
                <ChannelsPanel
                  channels={filteredChannels}
                  onResetFilters={resetFilters}
                  onCopyChannelText={handleCopyChannelText}
                />
              )}

              {activeTab === 'card' && (
                <OfflineCardPanel
                  card={offlineCard}
                  localNotes={localNotes}
                  onAddNote={handleAddNote}
                  onDeleteNote={handleDeleteNote}
                  onClearNotes={handleClearNotes}
                  onPrintCard={handlePrintCard}
                  onDownloadTxt={handleDownloadTxt}
                  onDownloadJson={handleDownloadJson}
                  onDownloadCsv={handleDownloadCsv}
                />
              )}

              {activeTab === 'maintainer' && (
                <MaintainerPanel
                  canMaintain={canMaintain}
                  channels={evaluatedChannels}
                  notices={evaluatedNotices}
                  auditLog={auditLog}
                  referenceDate={referenceDate}
                  districtLabel={selectedDistrictProfile.label}
                  onUpdateChannelStatus={handleUpdateChannelStatus}
                  onAddNotice={handleAddNotice}
                  onResetWorkspace={handleResetWorkspace}
                />
              )}

              {activeTab === 'sources' && (
                <GuideAndSourcesPanel sources={initialSources} />
              )}
            </div>
          </>
        )}

        <p className="ecog-sr-only" role="status" aria-live="polite">
          {liveStatus}
        </p>
      </div>
    </main>
  );
}
