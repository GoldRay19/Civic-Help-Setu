import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DISPUTE_TYPES,
  GUIDE_META,
  JURISDICTION_PROFILES,
  TERRITORIAL_BASES,
} from './catalog.js';
import {
  buildRedactedExportJson,
  buildRedactedSummaryText,
  evaluateStatutoryTimelines,
  formatInr,
  resolveConsumerFilingPlan,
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
  CaseProgressPanel,
  CorrectionReportPanel,
  EFilingStepsPanel,
  EvidenceChecklistPanel,
  FeeScheduleTable,
  GlossaryPanel,
  ProvenanceBox,
  SourcesPanel,
  StatusBadge,
  TimelinesPanel,
} from './GuidePanels.jsx';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'checklist',
  'efiling',
  'timelines',
  'progress',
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

export default function ConsumerCommissionEFilingGuide({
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
  const [routeSubmitted, setRouteSubmitted] = useState(false);
  const [timelineSubmitted, setTimelineSubmitted] = useState(false);
  const [timelineResult, setTimelineResult] = useState(null);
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
      resolveConsumerFilingPlan({
        stateId: draft.stateId,
        disputeType: draft.disputeType,
        territorialBasisId: draft.territorialBasisId,
        considerationPaid: draft.considerationPaid,
        compensationClaimed: draft.compensationClaimed,
        requiresTesting: draft.requiresTesting,
        referenceDate,
      }),
    [
      draft.stateId,
      draft.disputeType,
      draft.territorialBasisId,
      draft.considerationPaid,
      draft.compensationClaimed,
      draft.requiresTesting,
      referenceDate,
    ],
  );

  const updateDraftField = (key, value) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleToggleChecklist = (itemId) => {
    setDraft((prev) => {
      const next = new Set(prev.checkedIds);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return { ...prev, checkedIds: [...next] };
    });
  };

  const handleCheckRouting = () => {
    setRouteSubmitted(true);
    if (plan.amountValidation.valid && plan.routingResult && plan.feeSlab) {
      setAnnouncement(
        `Appropriate commission: ${plan.routingResult.commissionName}. Filing fee: ${plan.feeSlab.feeLabel}.`,
      );
    } else {
      setAnnouncement(`Validation error: ${plan.amountValidation.errors.join(' ')}`);
    }
  };

  const handleClearAmounts = () => {
    setDraft((prev) => ({ ...prev, considerationPaid: '', compensationClaimed: '' }));
    setRouteSubmitted(false);
    setAnnouncement('Amount inputs cleared.');
  };

  const handleEvaluateTimelines = () => {
    setTimelineSubmitted(true);
    const res = evaluateStatutoryTimelines({
      causeOfActionDate: draft.causeOfActionDate,
      admissionDate: draft.admissionDate,
      noticeReceivedDate: draft.noticeReceivedDate,
      orderDate: draft.orderDate,
      commissionTier: plan.routingResult?.tierId || 'district',
      requiresTesting: draft.requiresTesting,
      referenceDate,
    });
    setTimelineResult(res);
    setAnnouncement(
      res.ok
        ? `Estimated ${res.milestones.length} informational milestones.`
        : `Validation error: ${res.errors.join(' ')}`,
    );
  };

  const handleClearTimelines = () => {
    setDraft((prev) => ({
      ...prev,
      causeOfActionDate: '',
      admissionDate: '',
      noticeReceivedDate: '',
      orderDate: '',
    }));
    setTimelineSubmitted(false);
    setTimelineResult(null);
    setAnnouncement('Timeline inputs cleared.');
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
    setRouteSubmitted(false);
    setTimelineSubmitted(false);
    setTimelineResult(null);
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
    setAnnouncement('Guide reloaded.');
  };

  if (effectiveLoadState === 'loading') {
    return (
      <div className="ccg-page">
        <StandardPageHeader eyebrow={copy.eyebrow} title={copy.title} subtitle={copy.subtitle} align="left" />
        <LoadingState title={copy.states.loadingTitle} message={copy.states.loadingMessage} />
      </div>
    );
  }

  if (effectiveLoadState === 'error') {
    return (
      <div className="ccg-page">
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
    <div className={`ccg-page${compactPrint ? ' ccg-page--compact-print' : ''}`}>
      <div className="ccg-sr-only" aria-live="polite" aria-atomic="true">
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
          { label: 'Consumer Commission E-Filing Guide' },
        ]}
      />

      <div className="ccg-banner" role="note">
        <strong>Independent guide:</strong> {copy.independenceBanner}
      </div>

      {isOffline && (
        <div className="ccg-banner ccg-banner--offline" role="status" aria-live="polite">
          {copy.offlineBanner}
        </div>
      )}

      <div className="ccg-toolbar ccg-no-print">
        <div className="ccg-toolbar__group">
          <label htmlFor="ccg-lang-select">
            <strong>{copy.languageLabel}</strong>
          </label>
          <select
            id="ccg-lang-select"
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            style={{ minHeight: '44px', borderRadius: '8px', padding: '0 0.6rem' }}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>
        <div className="ccg-toolbar__group">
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
            className="ccg-btn ccg-btn--secondary"
            onClick={() => typeof window !== 'undefined' && window.print?.()}
          >
            {copy.printButton}
          </button>
        </div>
      </div>

      <div
        className="ccg-tablist ccg-no-print"
        role="tablist"
        aria-label="Consumer commission e-filing guide sections"
      >
        {TAB_KEYS.map((key, index) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[key] = el;
            }}
            id={`ccg-tab-${key}`}
            type="button"
            role="tab"
            className="ccg-tab"
            aria-selected={activeTab === key}
            aria-controls={`ccg-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            onClick={() => setActiveTab(key)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {copy.tabs[key]}
          </button>
        ))}
      </div>

      <div
        id="ccg-panel-route"
        role="tabpanel"
        aria-labelledby="ccg-tab-route"
        hidden={activeTab !== 'route'}
      >
        <section className="ccg-card" aria-labelledby="ccg-routing-heading">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
            <h2 id="ccg-routing-heading">Jurisdiction & Statutory Filing Fee Calculator</h2>
            <StatusBadge
              state={plan.jurisdictionHealth}
              label={plan.jurisdictionHealthBadge}
            />
          </div>

          <div className="ccg-grid ccg-grid--2" style={{ marginTop: '0.75rem' }}>
            <div className="ccg-field">
              <label htmlFor="ccg-state">{copy.controls.stateLabel}</label>
              <select
                id="ccg-state"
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
            <div className="ccg-field">
              <label htmlFor="ccg-dispute">{copy.controls.disputeLabel}</label>
              <select
                id="ccg-dispute"
                value={draft.disputeType}
                onChange={(event) => updateDraftField('disputeType', event.target.value)}
              >
                {DISPUTE_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="ccg-field">
              <label htmlFor="ccg-consideration">{copy.controls.considerationLabel}</label>
              <input
                id="ccg-consideration"
                type="text"
                inputMode="decimal"
                value={draft.considerationPaid}
                onChange={(event) => updateDraftField('considerationPaid', event.target.value)}
                placeholder="e.g. 450000"
                aria-invalid={Boolean(routeSubmitted && plan.amountValidation.fieldErrors.considerationPaid)}
              />
              {routeSubmitted && plan.amountValidation.fieldErrors.considerationPaid && (
                <span className="ccg-field__error" role="alert">
                  {plan.amountValidation.fieldErrors.considerationPaid}
                </span>
              )}
            </div>
            <div className="ccg-field">
              <label htmlFor="ccg-compensation">{copy.controls.compensationLabel}</label>
              <input
                id="ccg-compensation"
                type="text"
                inputMode="decimal"
                value={draft.compensationClaimed}
                onChange={(event) => updateDraftField('compensationClaimed', event.target.value)}
                placeholder="Does not affect tier or fee"
                aria-invalid={Boolean(routeSubmitted && plan.amountValidation.fieldErrors.compensationClaimed)}
              />
              {routeSubmitted && plan.amountValidation.fieldErrors.compensationClaimed && (
                <span className="ccg-field__error" role="alert">
                  {plan.amountValidation.fieldErrors.compensationClaimed}
                </span>
              )}
            </div>
          </div>

          <div className="ccg-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="ccg-territory">{copy.controls.territoryLabel}</label>
            <select
              id="ccg-territory"
              value={draft.territorialBasisId}
              onChange={(event) => updateDraftField('territorialBasisId', event.target.value)}
            >
              {TERRITORIAL_BASES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ccg-actions">
            <button type="button" className="ccg-btn" onClick={handleCheckRouting}>
              {copy.controls.calculateButton}
            </button>
            <button type="button" className="ccg-btn ccg-btn--secondary" onClick={handleClearAmounts}>
              {copy.controls.clearButton}
            </button>
          </div>

          {routeSubmitted && !plan.amountValidation.valid && (
            <div className="ccg-banner ccg-banner--warning" role="alert" style={{ marginTop: '0.85rem' }}>
              {plan.amountValidation.errors.join(' ')}
            </div>
          )}

          {plan.cautions.map((caution) => (
            <div key={caution} className="ccg-banner ccg-banner--warning" role="alert" style={{ marginTop: '0.85rem' }}>
              {caution}
            </div>
          ))}

          {plan.routingResult && plan.feeSlab && (
            <div role="status" aria-live="polite">
              <div className="ccg-metrics">
                <div className="ccg-metric">
                  <div className="ccg-metric__label">Appropriate Commission</div>
                  <div className="ccg-metric__value">{plan.routingResult.commissionName}</div>
                </div>
                <div className="ccg-metric">
                  <div className="ccg-metric__label">Consideration Paid</div>
                  <div className="ccg-metric__value">
                    {formatInr(plan.amountValidation.parsed.considerationPaid)}
                  </div>
                </div>
                <div className="ccg-metric">
                  <div className="ccg-metric__label">Rule 7 Filing Fee</div>
                  <div className="ccg-metric__value">{plan.feeSlab.feeLabel}</div>
                </div>
                <div className="ccg-metric">
                  <div className="ccg-metric__label">Appeal Forum & Window</div>
                  <div className="ccg-metric__value">{plan.routingResult.appealDays} days</div>
                </div>
              </div>
              <div className="ccg-banner ccg-banner--success">
                <p style={{ margin: '0 0 0.35rem' }}>
                  <strong>Rule basis:</strong> {plan.routingResult.ruleBasis}
                </p>
                <p style={{ margin: '0 0 0.35rem' }}>
                  <strong>Territorial note:</strong> {plan.territory.explanation}
                </p>
                <p style={{ margin: '0 0 0.35rem' }}>
                  <strong>Registry / ancillary fees:</strong> {plan.jurisdiction.registryFeeNote}
                </p>
                <p style={{ margin: 0 }}>
                  <strong>Next appellate forum:</strong> {plan.routingResult.appealForum}
                </p>
              </div>
            </div>
          )}

          {!plan.routingResult && (
            <div className="ccg-banner" style={{ marginTop: '0.85rem' }}>
              <p style={{ margin: '0 0 0.35rem' }}>
                <strong>Jurisdiction overview:</strong> {plan.jurisdiction.portalNote}
              </p>
              <p style={{ margin: '0 0 0.35rem' }}>
                <strong>Registry / ancillary fees:</strong> {plan.jurisdiction.registryFeeNote}
              </p>
              <p style={{ margin: 0 }}>
                <strong>Language note:</strong> {plan.jurisdiction.languageNote}
              </p>
            </div>
          )}

          <FeeScheduleTable activeSlabId={plan.feeSlab?.id || ''} />
          <ProvenanceBox sources={plan.primarySources} referenceDate={referenceDate} />
        </section>
      </div>

      <div
        id="ccg-panel-checklist"
        role="tabpanel"
        aria-labelledby="ccg-tab-checklist"
        hidden={activeTab !== 'checklist'}
      >
        <EvidenceChecklistPanel
          checklist={plan.checklist}
          checkedIds={draft.checkedIds}
          onToggle={handleToggleChecklist}
          personalNote={draft.personalNote}
          onChangeNote={(value) => updateDraftField('personalNote', value)}
          privacyNotice={GUIDE_META.privacyNotice}
          referenceDate={referenceDate}
        />
      </div>

      <div
        id="ccg-panel-efiling"
        role="tabpanel"
        aria-labelledby="ccg-tab-efiling"
        hidden={activeTab !== 'efiling'}
      >
        <EFilingStepsPanel
          steps={plan.efilingSteps}
          portalNote={plan.jurisdiction.portalNote}
          referenceDate={referenceDate}
        />
      </div>

      <div
        id="ccg-panel-timelines"
        role="tabpanel"
        aria-labelledby="ccg-tab-timelines"
        hidden={activeTab !== 'timelines'}
      >
        <TimelinesPanel
          causeOfActionDate={draft.causeOfActionDate}
          admissionDate={draft.admissionDate}
          noticeReceivedDate={draft.noticeReceivedDate}
          orderDate={draft.orderDate}
          requiresTesting={draft.requiresTesting}
          onChangeField={updateDraftField}
          onEvaluate={handleEvaluateTimelines}
          onClear={handleClearTimelines}
          result={timelineResult}
          submitted={timelineSubmitted}
          referenceDate={referenceDate}
        />
      </div>

      <div
        id="ccg-panel-progress"
        role="tabpanel"
        aria-labelledby="ccg-tab-progress"
        hidden={activeTab !== 'progress'}
      >
        <CaseProgressPanel stages={plan.progressStages} referenceDate={referenceDate} />
      </div>

      <div
        id="ccg-panel-sources"
        role="tabpanel"
        aria-labelledby="ccg-tab-sources"
        hidden={activeTab !== 'sources'}
      >
        <SourcesPanel referenceDate={referenceDate} copy={copy} />
      </div>

      <div
        id="ccg-panel-correction"
        role="tabpanel"
        aria-labelledby="ccg-tab-correction"
        hidden={activeTab !== 'correction'}
      >
        <CorrectionReportPanel referenceDate={referenceDate} />
      </div>

      <div
        id="ccg-panel-glossary"
        role="tabpanel"
        aria-labelledby="ccg-tab-glossary"
        hidden={activeTab !== 'glossary'}
      >
        <GlossaryPanel />
      </div>

      <section className="ccg-card ccg-no-print" aria-labelledby="ccg-privacy-heading">
        <h2 id="ccg-privacy-heading">Local Draft Privacy & Export</h2>
        <label className="ccg-checklist__label">
          <input
            type="checkbox"
            checked={draft.consentGiven}
            onChange={(event) => updateDraftField('consentGiven', event.target.checked)}
          />
          <span>{copy.storage.consentLabel}</span>
        </label>
        <div className="ccg-actions">
          <button type="button" className="ccg-btn" onClick={handleSaveDraft}>
            {copy.storage.saveButton}
          </button>
          <button type="button" className="ccg-btn ccg-btn--danger" onClick={handleWithdrawConsent}>
            {copy.storage.withdrawButton}
          </button>
          <button
            type="button"
            className="ccg-btn ccg-btn--secondary"
            onClick={() =>
              triggerTextDownload(
                'consumer-commission-guide-summary.txt',
                buildRedactedSummaryText(plan, draft.checkedIds, draft.personalNote),
                'text/plain;charset=utf-8',
              )
            }
          >
            {copy.storage.exportTxtButton}
          </button>
          <button
            type="button"
            className="ccg-btn ccg-btn--secondary"
            onClick={() =>
              triggerTextDownload(
                'consumer-commission-guide-draft.json',
                buildRedactedExportJson(draft, plan),
                'application/json;charset=utf-8',
              )
            }
          >
            {copy.storage.exportJsonButton}
          </button>
        </div>
        {storageStatus && (
          <p className="ccg-provenance" role="status" aria-live="polite">
            {storageStatus} (storage mode: {storageMode})
          </p>
        )}
      </section>
    </div>
  );
}
