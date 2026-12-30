/**
 * @file AnganwadiCentreServiceNavigator.jsx
 * @description Public-facing, low-bandwidth, keyboard-accessible navigator for
 * locating Anganwadi services, understanding the six publicly documented core
 * service categories, and preparing facility-level grievances (#7865).
 *
 * Independent civic information guide — NOT affiliated with MoWCD/ICDS,
 * no live centre feeds, no guaranteed outcomes, and zero unnecessary PII.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildGrievancePrepDraft,
  buildLowBandwidthSummary,
  filterServiceCategories,
  filterSources,
  getJurisdictionGuidance,
  resolveGrievanceRoute,
  summarizeSourceHealth,
} from './engine.js';
import {
  GrievancePanel,
  LocatePanel,
  ServicesPanel,
  SourcesPanel,
} from './NavigatorPanels.jsx';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'locate', label: 'Locate services' },
  { id: 'services', label: 'Service categories' },
  { id: 'grievance', label: 'Raise a grievance' },
  { id: 'sources', label: 'Sources & dates' },
]);

function downloadTextFile(filename, content) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function AnganwadiCentreServiceNavigator({
  initialViewState = 'ready',
  referenceDate = GUIDE_META.referenceDate,
}) {
  const loaded = useMemo(() => loadNavigatorState(), []);
  const tabRefs = useRef([]);

  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState('locate');
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  const [jurisdictionId, setJurisdictionId] = useState(
    loaded.state?.jurisdictionId || 'national'
  );
  const [deliveryMode, setDeliveryMode] = useState('all');
  const [beneficiaryGroup, setBeneficiaryGroup] = useState('all');
  const [serviceQuery, setServiceQuery] = useState('');

  const [issueId, setIssueId] = useState(
    loaded.state?.issueId || 'centre_closed_timings'
  );
  const [priorContacted, setPriorContacted] = useState(
    loaded.state?.priorContacted || 'none'
  );
  const [locality, setLocality] = useState(loaded.state?.locality || '');
  const [observedDate, setObservedDate] = useState(loaded.state?.observedDate || '');
  const [summary, setSummary] = useState(loaded.state?.summary || '');
  const [prepResult, setPrepResult] = useState(null);

  const [sourceCategory, setSourceCategory] = useState('all');
  const [sourceStatus, setSourceStatus] = useState('all');
  const [sourceQuery, setSourceQuery] = useState('');

  const [storageConsent, setStorageConsent] = useState(false);
  const [storageNotice, setStorageNotice] = useState(() =>
    loaded.corrupted
      ? 'Saved browser data could not be read and was ignored. Use Clear saved data to reset.'
      : ''
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const guidance = useMemo(
    () => getJurisdictionGuidance(jurisdictionId, referenceDate),
    [jurisdictionId, referenceDate]
  );

  const filteredServices = useMemo(
    () =>
      filterServiceCategories({
        deliveryMode,
        beneficiaryGroup,
        query: serviceQuery,
      }),
    [deliveryMode, beneficiaryGroup, serviceQuery]
  );

  const grievanceRoute = useMemo(
    () =>
      resolveGrievanceRoute(
        { jurisdictionId, issueId, priorContacted },
        referenceDate
      ),
    [jurisdictionId, issueId, priorContacted, referenceDate]
  );

  const sourceHealth = useMemo(
    () => summarizeSourceHealth(OFFICIAL_SOURCES, referenceDate),
    [referenceDate]
  );

  const filteredSources = useMemo(
    () =>
      filterSources(
        {
          jurisdictionId: activeTab === 'sources' ? 'all' : jurisdictionId,
          category: sourceCategory,
          status: sourceStatus,
          query: sourceQuery,
        },
        referenceDate
      ),
    [activeTab, jurisdictionId, sourceCategory, sourceStatus, sourceQuery, referenceDate]
  );

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  function handlePrepareDraft() {
    const result = buildGrievancePrepDraft(
      {
        jurisdictionId,
        issueId,
        priorContacted,
        locality,
        observedDate,
        summary,
      },
      referenceDate
    );
    setPrepResult(result);
  }

  function handleDownloadSummary() {
    const text = buildLowBandwidthSummary(jurisdictionId, referenceDate);
    downloadTextFile(`anganwadi-guide-${jurisdictionId}.txt`, text);
  }

  function handleDownloadDraft() {
    if (!prepResult?.ok) return;
    downloadTextFile('anganwadi-grievance-unsent-note.txt', prepResult.exportText);
  }

  function handleConsentToggle(checked) {
    setStorageConsent(checked);
    if (!checked) {
      clearNavigatorState();
      setStorageNotice('Local storage permission removed and saved browser data cleared.');
    } else {
      setStorageNotice('Consent enabled. Nothing is stored until you click Save locally.');
    }
  }

  function handleSaveDraft() {
    const result = saveNavigatorState(
      {
        jurisdictionId,
        issueId,
        priorContacted,
        locality,
        observedDate,
        summary,
      },
      { consent: storageConsent }
    );
    if (result.saved) {
      const redactMsg =
        result.redactedFields.length > 0
          ? ` Redacted sensitive fields: ${result.redactedFields.join(', ')}.`
          : '';
      setStorageNotice(`Saved locally on this device (${result.storage}).${redactMsg}`);
    } else if (result.reason === 'consent_required') {
      setStorageNotice('Check the consent box before saving locally.');
    } else {
      setStorageNotice('Browser storage is unavailable; kept only in temporary memory.');
    }
  }

  function handleClearSaved() {
    clearNavigatorState();
    setStorageConsent(false);
    setLocality('');
    setObservedDate('');
    setSummary('');
    setPrepResult(null);
    setStorageNotice('Saved data cleared from this device.');
  }

  return (
    <div className={`acsn-root${lowBandwidth ? ' acsn-root--low-bandwidth' : ''}`}>
      <a className="acsn-skip-link" href="#acsn-main-content">
        Skip to navigator content
      </a>

      <div className="acsn-container">
        <StandardPageHeader
          eyebrow="Independent Public Guide"
          title={GUIDE_META.title}
          subtitle={GUIDE_META.subtitle}
          badgeText={`Verified ref: ${referenceDate}`}
          badgeType="neutral"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Anganwadi Service Navigator' },
          ]}
        />

        <div className="acsn-notice" role="note">
          <p>{GUIDE_META.disclaimer}</p>
        </div>

        {!isOnline && (
          <div className="acsn-callout acsn-callout--warn" role="status" aria-live="polite">
            <strong>Offline mode:</strong> Your browser reports no internet connection.
            Core guide text remains readable locally; official external links require a
            connection, or call helpline <strong>{GUIDE_META.helplineCurrent}</strong>.
          </div>
        )}

        <div className="acsn-toolbar" aria-label="Jurisdiction and reading controls">
          <div className="acsn-field acsn-toolbar__select">
            <label htmlFor="acsn-jurisdiction">State / Union Territory</label>
            <select
              id="acsn-jurisdiction"
              value={jurisdictionId}
              onChange={(e) => {
                setJurisdictionId(e.target.value);
                setPrepResult(null);
              }}
            >
              {JURISDICTION_PROFILES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="acsn-toolbar__actions">
            <button
              type="button"
              className={`acsn-btn${lowBandwidth ? '' : ' acsn-btn--secondary'}`}
              aria-pressed={lowBandwidth}
              onClick={() => setLowBandwidth((prev) => !prev)}
            >
              {lowBandwidth ? 'Low-bandwidth mode: ON' : 'Low-bandwidth mode: OFF'}
            </button>
          </div>
        </div>

        {viewState === 'loading' && (
          <LoadingState
            title="Loading Anganwadi service guide"
            message="Preparing verified static source catalog..."
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to display guide view"
            message="The guide hit a temporary display error. Retry to load the local verified reference."
            onRetry={() => setViewState('ready')}
            retryLabel="Retry loading guide"
          />
        )}

        {viewState === 'ready' && (
          <>
            <div className="acsn-tablist" role="tablist" aria-label="Navigator sections">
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
                    id={`acsn-tab-${tab.id}`}
                    aria-selected={selected}
                    aria-controls={`acsn-panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    className={`acsn-tab${selected ? ' acsn-tab--active' : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <main
              id="acsn-main-content"
              className="acsn-panel"
              role="tabpanel"
              aria-labelledby={`acsn-tab-${activeTab}`}
              tabIndex={-1}
            >
              {activeTab === 'locate' && (
                <LocatePanel
                  guidance={guidance}
                  onDownloadSummary={handleDownloadSummary}
                />
              )}

              {activeTab === 'services' && (
                <ServicesPanel
                  services={filteredServices}
                  deliveryMode={deliveryMode}
                  beneficiaryGroup={beneficiaryGroup}
                  serviceQuery={serviceQuery}
                  onDeliveryModeChange={setDeliveryMode}
                  onBeneficiaryChange={setBeneficiaryGroup}
                  onQueryChange={setServiceQuery}
                  onResetFilters={() => {
                    setDeliveryMode('all');
                    setBeneficiaryGroup('all');
                    setServiceQuery('');
                  }}
                />
              )}

              {activeTab === 'grievance' && (
                <GrievancePanel
                  issueId={issueId}
                  priorContacted={priorContacted}
                  locality={locality}
                  observedDate={observedDate}
                  summary={summary}
                  route={grievanceRoute}
                  prepResult={prepResult}
                  storageConsent={storageConsent}
                  storageNotice={storageNotice}
                  onIssueChange={(val) => {
                    setIssueId(val);
                    setPrepResult(null);
                  }}
                  onPriorContactedChange={(val) => {
                    setPriorContacted(val);
                    setPrepResult(null);
                  }}
                  onLocalityChange={setLocality}
                  onObservedDateChange={setObservedDate}
                  onSummaryChange={setSummary}
                  onPrepareDraft={handlePrepareDraft}
                  onDownloadDraft={handleDownloadDraft}
                  onConsentToggle={handleConsentToggle}
                  onSaveDraft={handleSaveDraft}
                  onClearSaved={handleClearSaved}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesPanel
                  sources={filteredSources}
                  health={sourceHealth}
                  category={sourceCategory}
                  statusFilter={sourceStatus}
                  query={sourceQuery}
                  onCategoryChange={setSourceCategory}
                  onStatusChange={setSourceStatus}
                  onQueryChange={setSourceQuery}
                  onResetFilters={() => {
                    setSourceCategory('all');
                    setSourceStatus('all');
                    setSourceQuery('');
                  }}
                />
              )}
            </main>
          </>
        )}
      </div>
    </div>
  );
}
