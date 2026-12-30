import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUDIENCES,
  EMERGENCY_CHANNELS,
  HUB_META,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  getScopedWorkflowData,
  safeHelplineHref,
  summarizeSourceHealth,
} from './engine.js';
import {
  clearLocalPreferences,
  loadLocalPreferences,
  saveLocalPreferences,
} from './storage.js';
import {
  EvidencePrivacyPanel,
  ImmediateEmergencyPanel,
  OfficialSourcesPanel,
  PostIncidentPanel,
} from './HubPanels.jsx';
import './workspace.css';

const TABS = [
  { id: 'immediate', label: '1. Immediate Emergency', emergency: true },
  { id: 'post', label: '2. Post-Incident Help & Procedures', emergency: false },
  { id: 'evidence', label: '3. Privacy-Safe Evidence & Checklist', emergency: false },
  { id: 'sources', label: '4. Official Sources & States', emergency: false },
];

export default function RoadCrashVictimAssistanceHub({
  initialTab = 'immediate',
  initialAudience = 'witness',
  initialJurisdiction = 'ALL',
  initialLoadState = 'ready',
  simulateLoadError = false,
  simulateOffline = false,
  referenceDate = HUB_META.referenceDate,
}) {
  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.id === initialTab) ? initialTab : 'immediate',
  );
  const [loadState, setLoadState] = useState(simulateLoadError ? 'error' : initialLoadState);
  const [isOffline, setIsOffline] = useState(
    simulateOffline || (typeof navigator !== 'undefined' ? navigator.onLine === false : false),
  );
  const [audience, setAudience] = useState(() => {
    const saved = loadLocalPreferences();
    return saved?.audience || initialAudience;
  });
  const [jurisdictionCode, setJurisdictionCode] = useState(() => {
    const saved = loadLocalPreferences();
    return saved?.jurisdiction || initialJurisdiction;
  });
  const [checkedIds, setCheckedIds] = useState(() => {
    const saved = loadLocalPreferences();
    return saved?.checkedIds || [];
  });
  const [consentGranted, setConsentGranted] = useState(false);
  const [storageMessage, setStorageMessage] = useState('');

  const tabRefs = useRef(new Map());

  useEffect(() => {
    if (simulateOffline || typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [simulateOffline]);

  const sourceMap = useMemo(
    () => new Map(OFFICIAL_SOURCES.map((source) => [source.id, source])),
    [],
  );

  const sourceHealth = useMemo(
    () => summarizeSourceHealth(OFFICIAL_SOURCES, referenceDate),
    [referenceDate],
  );

  const scopedData = useMemo(
    () => getScopedWorkflowData(audience, jurisdictionCode, referenceDate),
    [audience, jurisdictionCode, referenceDate],
  );

  const activeAudienceMeta = AUDIENCES.find((item) => item.id === audience) || AUDIENCES[0];

  const handleToggleChecklist = (id) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSavePreferences = () => {
    if (!consentGranted) {
      setStorageMessage('Tick the consent box first to save locally. Nothing was written.');
      return;
    }
    const result = saveLocalPreferences(
      { audience, jurisdiction: jurisdictionCode, checkedIds },
      true,
    );
    if (result.saved) {
      setStorageMessage(
        result.storage === 'localStorage'
          ? 'Saved non-identifying selections and checklist ticks in this browser.'
          : 'Browser storage unavailable — kept in session memory only.',
      );
    } else {
      setStorageMessage('Could not save preferences locally. Nothing was sent anywhere.');
    }
  };

  const handleClearPreferences = () => {
    clearLocalPreferences();
    setConsentGranted(false);
    setCheckedIds([]);
    setStorageMessage('Consent withdrawn and saved local selections deleted.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current.get(nextTab.id)?.focus();
  };

  return (
    <main className="rcvh-workspace">
      <StandardPageHeader
        eyebrow="Road Safety & Emergency Information"
        badgeText={`Verified baseline: ${referenceDate}`}
        badgeType={
          sourceHealth.unavailable > 0 || sourceHealth.stale > 0 ? 'warning' : 'success'
        }
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Road Crash Victim Assistance Hub' },
        ]}
        title="Road Crash Victim Assistance & Emergency Response Hub"
        subtitle="Plain-language guide for witnesses and affected families. Separates immediate official emergency contact (112 / 108 / 1033) from post-incident hospital info, police reporting, victim assistance services, and privacy-safe evidence handling."
      />

      {isOffline && (
        <div className="rcvh-notice rcvh-notice--offline" role="status" aria-live="polite">
          <strong>[OFFLINE]</strong> Network connection unavailable. Emergency numbers (112, 108,
          1033) and locally bundled official guidance remain readable; external government URLs
          cannot be opened until connectivity returns.
        </div>
      )}

      <div className="rcvh-boundary-grid">
        <div className="rcvh-notice" role="note">
          <strong>Civic information notice:</strong> {HUB_META.disclaimer}
        </div>
        <div className="rcvh-notice rcvh-notice--safety" role="note">
          <strong>No medical instructions / no victim photos:</strong> {HUB_META.medicalBoundary}
        </div>
      </div>

      <section className="rcvh-emergency-bar" aria-label="Immediate official emergency helplines">
        <h2>Immediate emergency response (call first if anyone may be hurt)</h2>
        <p className="rcvh-emergency-lead">
          Direct official channels only — no invented local numbers, bed counts, or arrival times.
        </p>
        <div className="rcvh-helpline-grid">
          {EMERGENCY_CHANNELS.map((channel) => {
            const href = safeHelplineHref(channel.number);
            return (
              <div key={channel.id} className="rcvh-helpline-card">
                {href && (
                  <a
                    className="rcvh-helpline-link"
                    href={href}
                    aria-label={`Dial ${channel.number} for ${channel.name}`}
                  >
                    {channel.number}
                  </a>
                )}
                <div className="rcvh-helpline-meta">
                  <strong>{channel.name}</strong>
                  <span>
                    {channel.coverage} • {channel.hours}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="rcvh-controls-bar" role="region" aria-label="Role and jurisdiction settings">
        <div className="rcvh-field">
          <label htmlFor="rcvh-audience">Who needs guidance right now?</label>
          <select
            id="rcvh-audience"
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
          >
            {AUDIENCES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
          <p className="rcvh-audience-note">{activeAudienceMeta.summary}</p>
        </div>

        <div className="rcvh-field">
          <label htmlFor="rcvh-jurisdiction">State / Union Territory</label>
          <select
            id="rcvh-jurisdiction"
            value={jurisdictionCode}
            onChange={(e) => setJurisdictionCode(e.target.value)}
          >
            {JURISDICTIONS.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </select>
          <p className="rcvh-audience-note">
            State records include verified links, stale-data warnings (e.g., UP), and unavailable
            source fallbacks (e.g., RJ).
          </p>
        </div>
      </div>

      <div className="rcvh-health-strip" aria-label="Source catalog health summary">
        <span className="rcvh-badge rcvh-badge--verified">{sourceHealth.verified} verified</span>
        <span className="rcvh-badge rcvh-badge--stale">{sourceHealth.stale} stale</span>
        <span className="rcvh-badge rcvh-badge--conflicting">
          {sourceHealth.conflicting} conflicting
        </span>
        <span className="rcvh-badge rcvh-badge--unavailable">
          {sourceHealth.unavailable} unavailable
        </span>
        <div className="rcvh-state-tools">
          <button
            type="button"
            className="rcvh-btn rcvh-btn--secondary rcvh-btn--sm"
            onClick={() => setLoadState('loading')}
          >
            Preview loading
          </button>
          <button
            type="button"
            className="rcvh-btn rcvh-btn--secondary rcvh-btn--sm"
            onClick={() => setLoadState('error')}
          >
            Preview source error
          </button>
        </div>
      </div>

      {loadState === 'loading' && (
        <LoadingState
          title="Loading road crash guidance catalog"
          message="Checking bundled official source metadata and jurisdiction verification dates..."
        />
      )}

      {loadState === 'error' && (
        <ErrorState
          title="Unable to load road crash guidance workspace"
          message="Upstream source metadata could not be refreshed. Call 112, 108, or 1033 directly for emergencies while retrying."
          retryLabel="Retry loading hub"
          onRetry={() => setLoadState('ready')}
          fallbackContent={
            <p>
              Verified emergency fallback links:{' '}
              <a href="https://112.gov.in/" target="_blank" rel="noopener noreferrer">
                112.gov.in
              </a>
              ,{' '}
              <a href="https://nhm.gov.in/" target="_blank" rel="noopener noreferrer">
                nhm.gov.in
              </a>
              ,{' '}
              <a href="https://nalsa.gov.in/" target="_blank" rel="noopener noreferrer">
                nalsa.gov.in
              </a>
              .
            </p>
          }
        />
      )}

      {loadState === 'ready' && (
        <>
          <div className="rcvh-tablist" role="tablist" aria-label="Road crash assistance sections">
            {TABS.map((tab, index) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`rcvh-tab-${tab.id}`}
                  ref={(node) => {
                    if (node) tabRefs.current.set(tab.id, node);
                    else tabRefs.current.delete(tab.id);
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`rcvh-panel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  className={`rcvh-tab${tab.emergency ? ' rcvh-tab--emergency' : ''}${
                    isSelected ? ' rcvh-tab--active' : ''
                  }`}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <section
            id={`rcvh-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`rcvh-tab-${activeTab}`}
            className="rcvh-tabpanel"
          >
            {activeTab === 'immediate' && (
              <ImmediateEmergencyPanel
                audience={audience}
                jurisdictionSummary={scopedData.jurisdictionSummary}
                sourceMap={sourceMap}
              />
            )}

            {activeTab === 'post' && (
              <PostIncidentPanel scopedData={scopedData} sourceMap={sourceMap} />
            )}

            {activeTab === 'evidence' && (
              <EvidencePrivacyPanel
                audience={audience}
                jurisdictionCode={jurisdictionCode}
                checklist={scopedData.checklist}
                checkedIds={checkedIds}
                onToggleChecklist={handleToggleChecklist}
                consentGranted={consentGranted}
                onToggleConsent={setConsentGranted}
                onSavePreferences={handleSavePreferences}
                onClearPreferences={handleClearPreferences}
                storageMessage={storageMessage}
              />
            )}

            {activeTab === 'sources' && (
              <OfficialSourcesPanel
                jurisdictionCode={jurisdictionCode}
                onChangeJurisdiction={setJurisdictionCode}
                referenceDate={referenceDate}
              />
            )}
          </section>
        </>
      )}

      <footer className="rcvh-related-footer">
        <strong>Related Civic Help Setu guide:</strong> After immediate emergency care and initial
        documentation, see the{' '}
        <Link to="/learn/road-accident-emergency-compensation-navigator">
          Road Accident Victim Emergency Support &amp; Compensation Navigator
        </Link>{' '}
        for detailed PM-RAHAT, Hit-and-Run 2022, and MACT compensation comparisons.
      </footer>
    </main>
  );
}
