import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITY_TIERS,
  GUIDE_META,
  JURISDICTION_PROFILES,
  NOISE_PATHWAYS,
  NOISE_ZONES,
} from './catalog.js';
import {
  buildRedactedExportJson,
  buildRedactedSummaryText,
  classifyTimeWindow,
  resolveNoisePathway,
} from './engine.js';
import {
  getInitialDraftState,
  loadDraftState,
  saveDraftState,
  withdrawConsentAndClearStorage,
} from './storage.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { UI_COPY } from './translations.js';
import {
  CorrectionReportPanel,
  EscalationPanel,
  EvidenceChecklistPanel,
  FollowUpTrackerPanel,
  GlossaryPanel,
  ProvenanceBox,
  SourcesPanel,
  StatusBadge,
  TimeWindowCheckPanel,
} from './NavigatorPanels.jsx';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'time',
  'checklist',
  'followup',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

function triggerTextDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function NoisePollutionComplaintNavigator({
  initialTab = 'route',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'route';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [compactPrint, setCompactPrint] = useState(false);

  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const effectiveLoadState = simulateLoadError && retryCount === 0 ? 'error' : loadState;

  const [browserOffline, setBrowserOffline] = useState(() => {
    if (simulateOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const initialStorage = useMemo(() => loadDraftState(), []);
  const [draft, setDraft] = useState(() => initialStorage.draft);
  const [storageMode, setStorageMode] = useState(initialStorage.storageMode);
  const [storageStatus, setStorageStatus] = useState('');
  const [timeSubmitted, setTimeSubmitted] = useState(false);
  const [timeResult, setTimeResult] = useState(null);
  const [announcement, setAnnouncement] = useState('');

  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;
  const copy = UI_COPY[language] || UI_COPY.en;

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

  const plan = useMemo(
    () =>
      resolveNoisePathway({
        stateId: draft.stateId,
        tierId: draft.tierId,
        pathwayId: draft.pathwayId,
        zoneId: draft.zoneId,
        silenceNotified: draft.silenceNotified,
        startTime: draft.startTime,
        endTime: draft.endTime,
        eventDate: draft.eventDate,
        referenceDate,
      }),
    [
      draft.stateId,
      draft.tierId,
      draft.pathwayId,
      draft.zoneId,
      draft.silenceNotified,
      draft.startTime,
      draft.endTime,
      draft.eventDate,
      referenceDate,
    ],
  );

  const updateDraftField = (key, value) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleToggleChecklist = (docId) => {
    setDraft((prev) => {
      const next = new Set(prev.checkedIds);
      if (next.has(docId)) next.delete(docId);
      else next.add(docId);
      return { ...prev, checkedIds: [...next] };
    });
  };

  const handleEvaluateTime = () => {
    setTimeSubmitted(true);
    const res = classifyTimeWindow({
      eventDate: draft.eventDate,
      startTime: draft.startTime,
      endTime: draft.endTime,
      pathwayId: draft.pathwayId,
      zoneId: draft.zoneId,
      silenceNotified: draft.silenceNotified,
    });
    setTimeResult(res);
    setAnnouncement(res.ok ? `Window evaluated: ${res.label}` : `Validation error: ${res.errors.join(' ')}`);
  };

  const handleClearTime = () => {
    setDraft((prev) => ({ ...prev, eventDate: '', startTime: '', endTime: '' }));
    setTimeSubmitted(false);
    setTimeResult(null);
    setAnnouncement('Time-window inputs cleared.');
  };

  const handleSaveDraft = () => {
    const res = saveDraftState(draft);
    setStorageMode(res.storageMode);
    if (!res.ok) {
      setStorageStatus(res.reason);
      setAnnouncement(res.reason);
      return;
    }
    const msg = `Redacted draft saved (${res.storageMode}).`;
    setStorageStatus(msg);
    setAnnouncement(msg);
  };

  const handleWithdrawConsent = () => {
    const res = withdrawConsentAndClearStorage();
    setDraft(getInitialDraftState());
    setStorageMode(res.storageMode);
    setTimeSubmitted(false);
    setTimeResult(null);
    const msg = 'Consent withdrawn and local draft cleared.';
    setStorageStatus(msg);
    setAnnouncement(msg);
  };

  const handleTabKeyDown = (event, index) => {
    let targetIndex = null;
    if (event.key === 'ArrowRight') targetIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') targetIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') targetIndex = 0;
    else if (event.key === 'End') targetIndex = TAB_KEYS.length - 1;
    if (targetIndex === null) return;
    event.preventDefault();
    const nextKey = TAB_KEYS[targetIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  const handleRetry = () => {
    setRetryCount((count) => count + 1);
    setLoadState('ready');
    setAnnouncement('Navigator reloaded.');
  };

  if (effectiveLoadState === 'loading') {
    return (
      <div className="npn-page">
        <StandardPageHeader eyebrow={copy.eyebrow} title={copy.title} subtitle={copy.subtitle} align="left" />
        <LoadingState title={copy.states.loadingTitle} message={copy.states.loadingMessage} />
      </div>
    );
  }

  if (effectiveLoadState === 'error') {
    return (
      <div className="npn-page">
        <StandardPageHeader eyebrow={copy.eyebrow} title={copy.title} subtitle={copy.subtitle} align="left" />
        <ErrorState
          title={copy.states.errorTitle}
          message={copy.states.errorMessage}
          onRetry={handleRetry}
          retryCount={retryCount}
        />
      </div>
    );
  }

  return (
    <div className={`npn-page${compactPrint ? ' npn-page--compact-print' : ''}`}>
      <div className="npn-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Noise Pollution Navigator' },
        ]}
      />

      <div className="npn-banner" role="note">
        <strong>Independent guide:</strong> {copy.independenceBanner}
      </div>

      {isOffline && (
        <div className="npn-banner npn-banner--offline" role="status" aria-live="polite">
          {copy.offlineBanner}
        </div>
      )}

      <div className="npn-toolbar npn-no-print">
        <div className="npn-toolbar__group">
          <label htmlFor="npn-lang-select">
            <strong>{copy.languageLabel}</strong>
          </label>
          <select
            id="npn-lang-select"
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            style={{ minHeight: '44px', borderRadius: '8px', padding: '0 0.6rem' }}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>
        <div className="npn-toolbar__group">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', minHeight: '44px' }}>
            <input
              type="checkbox"
              checked={compactPrint}
              onChange={(event) => setCompactPrint(event.target.checked)}
            />
            {copy.compactPrintLabel}
          </label>
          <button
            type="button"
            className="npn-btn npn-btn--secondary"
            onClick={() => typeof window !== 'undefined' && window.print?.()}
          >
            {copy.printButton}
          </button>
        </div>
      </div>

      <div className="npn-tablist npn-no-print" role="tablist" aria-label="Noise pollution navigator sections">
        {TAB_KEYS.map((key, index) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[key] = el;
            }}
            id={`npn-tab-${key}`}
            type="button"
            role="tab"
            className="npn-tab"
            aria-selected={activeTab === key}
            aria-controls={`npn-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            onClick={() => setActiveTab(key)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {copy.tabs[key]}
          </button>
        ))}
      </div>

      <div id="npn-panel-route" role="tabpanel" aria-labelledby="npn-tab-route" hidden={activeTab !== 'route'}>
        <section className="npn-card" aria-labelledby="npn-routing-heading">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
            <h2 id="npn-routing-heading">Jurisdiction & Event Routing</h2>
            <StatusBadge
              state={plan.jurisdictionHealth}
              label={plan.jurisdictionHealthBadge}
            />
          </div>

          <div className="npn-grid npn-grid--2" style={{ marginTop: '0.75rem' }}>
            <div className="npn-field">
              <label htmlFor="npn-state">{copy.controls.stateLabel}</label>
              <select
                id="npn-state"
                value={draft.stateId}
                onChange={(event) => updateDraftField('stateId', event.target.value)}
              >
                {JURISDICTION_PROFILES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="npn-field">
              <label htmlFor="npn-tier">{copy.controls.tierLabel}</label>
              <select
                id="npn-tier"
                value={draft.tierId}
                onChange={(event) => updateDraftField('tierId', event.target.value)}
              >
                {AUTHORITY_TIERS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="npn-field">
              <label htmlFor="npn-pathway">{copy.controls.pathwayLabel}</label>
              <select
                id="npn-pathway"
                value={draft.pathwayId}
                onChange={(event) => updateDraftField('pathwayId', event.target.value)}
              >
                {NOISE_PATHWAYS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="npn-field">
              <label htmlFor="npn-zone">{copy.controls.zoneLabel}</label>
              <select
                id="npn-zone"
                value={draft.zoneId}
                onChange={(event) => updateDraftField('zoneId', event.target.value)}
              >
                {NOISE_ZONES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {draft.zoneId === 'silence_zone' && (
            <div className="npn-field" style={{ marginTop: '0.85rem' }}>
              <label htmlFor="npn-silence-notified">{copy.controls.silenceNotifiedLabel}</label>
              <select
                id="npn-silence-notified"
                value={draft.silenceNotified}
                onChange={(event) => updateDraftField('silenceNotified', event.target.value)}
              >
                <option value="unknown">{copy.controls.silenceOptions.unknown}</option>
                <option value="yes">{copy.controls.silenceOptions.yes}</option>
                <option value="no">{copy.controls.silenceOptions.no}</option>
              </select>
            </div>
          )}

          {plan.cautions.map((caution) => (
            <div key={caution} className="npn-banner npn-banner--warning" role="alert" style={{ marginTop: '0.85rem' }}>
              {caution}
            </div>
          ))}

          <div className="npn-metrics">
            <div className="npn-metric">
              <div className="npn-metric__label">Day standard (06:00–22:00)</div>
              <div className="npn-metric__value">{plan.limits.dayDbA} dB(A)</div>
            </div>
            <div className="npn-metric">
              <div className="npn-metric__label">Night standard (22:00–06:00)</div>
              <div className="npn-metric__value">{plan.limits.nightDbA} dB(A)</div>
            </div>
            <div className="npn-metric">
              <div className="npn-metric__label">Public-place loudspeaker cap</div>
              <div className="npn-metric__value">{plan.limits.publicPlaceLimitDbA} dB(A)</div>
            </div>
            <div className="npn-metric">
              <div className="npn-metric__label">Private-system boundary cap</div>
              <div className="npn-metric__value">{plan.limits.privatePlaceLimitDbA} dB(A)</div>
            </div>
          </div>

          <div className="npn-banner">
            <p style={{ margin: '0 0 0.4rem' }}>
              <strong>Jurisdiction overview:</strong> {plan.jurisdiction.stateSummary}
            </p>
            <p style={{ margin: '0 0 0.4rem' }}>
              <strong>Recommended channel:</strong> {plan.recommendedChannel}
            </p>
            <p style={{ margin: '0 0 0.4rem' }}>
              <strong>Permission fees:</strong> {plan.feeNote}
            </p>
            <p style={{ margin: '0 0 0.4rem' }}>
              <strong>Application deadlines:</strong> {plan.deadlineNote}
            </p>
            <p style={{ margin: 0 }}>
              <strong>Festival night relaxation (Rule 5(3)):</strong> {plan.jurisdiction.festivalRuleNote}
            </p>
          </div>

          <ProvenanceBox sources={plan.primarySources} referenceDate={referenceDate} />
        </section>
      </div>

      <div id="npn-panel-time" role="tabpanel" aria-labelledby="npn-tab-time" hidden={activeTab !== 'time'}>
        <TimeWindowCheckPanel
          copy={copy}
          eventDate={draft.eventDate}
          startTime={draft.startTime}
          endTime={draft.endTime}
          onChangeField={updateDraftField}
          onEvaluate={handleEvaluateTime}
          onClear={handleClearTime}
          result={timeResult}
          submitted={timeSubmitted}
        />
      </div>

      <div id="npn-panel-checklist" role="tabpanel" aria-labelledby="npn-tab-checklist" hidden={activeTab !== 'checklist'}>
        <EvidenceChecklistPanel
          checklist={plan.checklist}
          checkedIds={draft.checkedIds}
          onToggle={handleToggleChecklist}
          personalNote={draft.personalNote}
          onChangeNote={(value) => updateDraftField('personalNote', value)}
          privacyNotice={GUIDE_META.privacyNotice}
        />
      </div>

      <div id="npn-panel-followup" role="tabpanel" aria-labelledby="npn-tab-followup" hidden={activeTab !== 'followup'}>
        <FollowUpTrackerPanel
          observationDate={draft.observationDate}
          onChangeDate={(value) => updateDraftField('observationDate', value)}
          processStages={plan.processStages}
        />
      </div>

      <div id="npn-panel-escalation" role="tabpanel" aria-labelledby="npn-tab-escalation" hidden={activeTab !== 'escalation'}>
        <EscalationPanel
          escalationSteps={plan.escalationSteps}
          recommendedChannel={plan.recommendedChannel}
        />
      </div>

      <div id="npn-panel-sources" role="tabpanel" aria-labelledby="npn-tab-sources" hidden={activeTab !== 'sources'}>
        <SourcesPanel referenceDate={referenceDate} copy={copy} />
      </div>

      <div id="npn-panel-correction" role="tabpanel" aria-labelledby="npn-tab-correction" hidden={activeTab !== 'correction'}>
        <CorrectionReportPanel referenceDate={referenceDate} />
      </div>

      <div id="npn-panel-glossary" role="tabpanel" aria-labelledby="npn-tab-glossary" hidden={activeTab !== 'glossary'}>
        <GlossaryPanel />
      </div>

      <section className="npn-card npn-no-print" aria-labelledby="npn-privacy-heading">
        <h2 id="npn-privacy-heading">Local Draft Privacy & Export</h2>
        <label className="npn-checklist__label">
          <input
            type="checkbox"
            checked={draft.consentGiven}
            onChange={(event) => updateDraftField('consentGiven', event.target.checked)}
          />
          <span>{copy.storage.consentLabel}</span>
        </label>
        <div className="npn-actions">
          <button type="button" className="npn-btn" onClick={handleSaveDraft}>
            {copy.storage.saveButton}
          </button>
          <button type="button" className="npn-btn npn-btn--danger" onClick={handleWithdrawConsent}>
            {copy.storage.withdrawButton}
          </button>
          <button
            type="button"
            className="npn-btn npn-btn--secondary"
            onClick={() =>
              triggerTextDownload(
                'noise-pollution-navigator-summary.txt',
                buildRedactedSummaryText(plan, draft.checkedIds, draft.personalNote),
                'text/plain;charset=utf-8',
              )
            }
          >
            {copy.storage.exportTxtButton}
          </button>
          <button
            type="button"
            className="npn-btn npn-btn--secondary"
            onClick={() =>
              triggerTextDownload(
                'noise-pollution-navigator-draft.json',
                buildRedactedExportJson(draft, plan),
                'application/json;charset=utf-8',
              )
            }
          >
            {copy.storage.exportJsonButton}
          </button>
        </div>
        {storageStatus && (
          <p className="npn-provenance" role="status" aria-live="polite">
            {storageStatus} (storage mode: {storageMode})
          </p>
        )}
      </section>
    </div>
  );
}
