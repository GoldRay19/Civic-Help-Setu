/**
 * @file DisabilityAssistiveDeviceSchemeGuide.jsx
 * @description Main responsive, keyboard-accessible workspace for the Disability
 * Assistive Device Scheme Assessment and Distribution Guide (#7294).
 *
 * Independent informational platform — never implies government affiliation,
 * never gives medical recommendations or guarantees, and never claims live
 * government portal status.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { GUIDE_META } from './catalog.js';
import {
  AdminMaintenancePanel,
  AssessmentPanel,
  ChannelsAndChecklistPanel,
  DiscoverAndRoutePanel,
  OfficialSourcesPanel,
  RepairAndFollowUpPanel,
} from './GuidePanels.jsx';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'discover',
  'assessment',
  'channels',
  'repair',
  'sources',
  'maintenance',
];

export default function DisabilityAssistiveDeviceSchemeGuide({
  initialTab = 'discover',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const saved = useMemo(() => loadGuideState(), []);

  const [lang, setLang] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'discover'
  );
  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const effectiveLoadState =
    simulateLoadError && retryCount === 0 ? 'error' : loadState;

  const [browserOffline, setBrowserOffline] = useState(() => {
    if (simulateOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [stateId, setStateId] = useState('TN');
  const [stage, setStage] = useState('discovery');
  const [deviceCategory, setDeviceCategory] = useState('mobility');
  const [checkedItems, setCheckedItems] = useState(saved.checkedItems);
  const [followUps, setFollowUps] = useState(saved.followUps);
  const [maintenanceDrafts, setMaintenanceDrafts] = useState(saved.maintenanceDrafts);
  const [communicationPreference, setCommunicationPreference] = useState(
    saved.communicationPreference
  );
  const [caregiverAssisted, setCaregiverAssisted] = useState(saved.caregiverAssisted);
  const [storageMode, setStorageMode] = useState(() =>
    typeof window !== 'undefined' && window.localStorage ? 'localStorage' : 'memory'
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef({});
  const copy = getCopy(lang);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setBrowserOffline(false);
    const handleOffline = () => setBrowserOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  function persistNext(patch) {
    const next = {
      checkedItems,
      followUps,
      maintenanceDrafts,
      communicationPreference,
      caregiverAssisted,
      ...patch,
    };
    const res = saveGuideState(next);
    setStorageMode(res.storageMode);
  }

  function handleToggleChecked(itemId) {
    const next = checkedItems.includes(itemId)
      ? checkedItems.filter((id) => id !== itemId)
      : [...checkedItems, itemId];
    setCheckedItems(next);
    persistNext({ checkedItems: next });
  }

  function handleAddFollowUp(entry) {
    const next = [entry, ...followUps];
    setFollowUps(next);
    persistNext({ followUps: next });
  }

  function handleDeleteFollowUp(entryId) {
    const next = followUps.filter((item) => item.id !== entryId);
    setFollowUps(next);
    persistNext({ followUps: next });
    setLiveAnnouncement('Local follow-up entry removed.');
  }

  function handleAddMaintenanceDraft(draft) {
    const next = [draft, ...maintenanceDrafts];
    setMaintenanceDrafts(next);
    persistNext({ maintenanceDrafts: next });
  }

  function handleDeleteMaintenanceDraft(draftId) {
    const next = maintenanceDrafts.filter((item) => item.id !== draftId);
    setMaintenanceDrafts(next);
    persistNext({ maintenanceDrafts: next });
    setLiveAnnouncement('Local maintenance draft removed.');
  }

  function handleResetLocal() {
    clearGuideState();
    setCheckedItems([]);
    setFollowUps([]);
    setMaintenanceDrafts([]);
    setCommunicationPreference('plain_text');
    setCaregiverAssisted(false);
    setLiveAnnouncement('All local checklist, follow-up, and draft data cleared.');
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;

    event.preventDefault();
    const targetKey = TAB_KEYS[nextIndex];
    setActiveTab(targetKey);
    tabRefs.current[targetKey]?.focus();
  }

  return (
    <main className="section dadg-page">
      <div className="dadg-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          subtitle={copy.subtitle}
          badgeText={`Rule version: ${GUIDE_META.ruleVersion}`}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Assistive Device Scheme Guide' },
          ]}
          align="left"
          maxWidth="840px"
        />

        <div className="dadg-banner-grid">
          <div className="dadg-banner dadg-banner--independent" role="note">
            <strong>{copy.independentBannerTitle}</strong>
            <span>{copy.independentBannerBody}</span>
          </div>
          <div className="dadg-banner dadg-banner--nonmedical" role="note">
            <strong>{copy.nonMedicalBannerTitle}</strong>
            <span>{copy.nonMedicalBannerBody}</span>
          </div>
        </div>

        {(simulateOffline || browserOffline) && (
          <div className="dadg-banner dadg-banner--offline" role="status">
            <strong>Offline Mode:</strong> {copy.offlineNotice}
          </div>
        )}

        <div className="dadg-banner dadg-banner--privacy" role="note">
          <strong>Privacy &amp; Data Minimization:</strong> {copy.privacyWarning}
        </div>

        <div className="dadg-toolbar">
          <div className="dadg-toolbar-group">
            <label htmlFor="dadg-lang-select" className="dadg-meta-line">
              <strong>{copy.languageLabel}:</strong>
            </label>
            <select
              id="dadg-lang-select"
              className="dadg-select"
              style={{ width: 'auto', minWidth: 140 }}
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>
            <span className="dadg-meta-line">
              {copy.liveStatusNotice} Storage: <code>{storageMode}</code> · Reference date:{' '}
              <code>{referenceDate}</code>
            </span>
          </div>

          <button
            type="button"
            className="dadg-btn dadg-btn--secondary"
            onClick={handleResetLocal}
          >
            {copy.resetLocalBtn}
          </button>
        </div>

        <div className="dadg-sr-only" aria-live="polite" role="status">
          {liveAnnouncement}
        </div>

        {effectiveLoadState === 'loading' && (
          <LoadingState
            title="Loading assistive device scheme guide"
            message="Preparing jurisdiction profiles and official source freshness metadata..."
          />
        )}

        {effectiveLoadState === 'error' && (
          <ErrorState
            title="Could not load assistive device guide"
            message="Local catalog initialization encountered an error. No personal data was sent or lost."
            retryLabel={copy.retryLabel}
            retryCount={retryCount}
            onRetry={() => {
              setRetryCount((c) => c + 1);
              setLoadState('ready');
              setLiveAnnouncement('Assistive device scheme guide reloaded.');
            }}
          />
        )}

        {effectiveLoadState === 'ready' && (
          <>
            <div className="dadg-tablist" role="tablist" aria-label="Assistive device guide sections">
              {TAB_KEYS.map((key, index) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[key] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`dadg-tab-${key}`}
                  aria-controls={`dadg-panel-${key}`}
                  aria-selected={activeTab === key}
                  tabIndex={activeTab === key ? 0 : -1}
                  className="dadg-tab"
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[key]}
                </button>
              ))}
            </div>

            <div
              role="tabpanel"
              id={`dadg-panel-${activeTab}`}
              aria-labelledby={`dadg-tab-${activeTab}`}
            >
              {activeTab === 'discover' && (
                <DiscoverAndRoutePanel
                  stateId={stateId}
                  setStateId={setStateId}
                  stage={stage}
                  setStage={setStage}
                  referenceDate={referenceDate}
                  onNavigateTab={setActiveTab}
                />
              )}

              {activeTab === 'assessment' && (
                <AssessmentPanel
                  stateId={stateId}
                  setStateId={setStateId}
                  deviceCategory={deviceCategory}
                  setDeviceCategory={setDeviceCategory}
                  referenceDate={referenceDate}
                  onAnnounce={setLiveAnnouncement}
                />
              )}

              {activeTab === 'channels' && (
                <ChannelsAndChecklistPanel
                  stateId={stateId}
                  deviceCategory={deviceCategory}
                  setDeviceCategory={setDeviceCategory}
                  checkedItems={checkedItems}
                  onToggleChecked={handleToggleChecked}
                  communicationPreference={communicationPreference}
                  setCommunicationPreference={(val) => {
                    setCommunicationPreference(val);
                    persistNext({ communicationPreference: val });
                  }}
                  caregiverAssisted={caregiverAssisted}
                  setCaregiverAssisted={(val) => {
                    setCaregiverAssisted(val);
                    persistNext({ caregiverAssisted: val });
                  }}
                  onAnnounce={setLiveAnnouncement}
                  referenceDate={referenceDate}
                />
              )}

              {activeTab === 'repair' && (
                <RepairAndFollowUpPanel
                  stateId={stateId}
                  followUps={followUps}
                  onAddFollowUp={handleAddFollowUp}
                  onDeleteFollowUp={handleDeleteFollowUp}
                  referenceDate={referenceDate}
                  onAnnounce={setLiveAnnouncement}
                />
              )}

              {activeTab === 'sources' && (
                <OfficialSourcesPanel referenceDate={referenceDate} />
              )}

              {activeTab === 'maintenance' && (
                <AdminMaintenancePanel
                  maintenanceDrafts={maintenanceDrafts}
                  onAddDraft={handleAddMaintenanceDraft}
                  onDeleteDraft={handleDeleteMaintenanceDraft}
                  referenceDate={referenceDate}
                  onAnnounce={setLiveAnnouncement}
                />
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
