/**
 * @file CropProcurementTokenPaymentTracker.jsx
 * @description Main WCAG-accessible workspace for Issue #7815:
 * Crop procurement centre token and payment delay tracker.
 *
 * Does not claim real-time procurement status; no live portal API integration is available.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA } from './catalog.js';
import { resolveProcurementPlan } from './engine.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import {
  clearTrackerState,
  loadTrackerState,
  saveTrackerState,
} from './storage.js';
import {
  ChannelsAndEscalationPanel,
  PaymentCheckerPanel,
  ReceiptChecklistPanel,
  TokenAndQualityPanel,
  WorkflowOverviewPanel,
} from './TrackerPanels.jsx';
import './workspace.css';

const TABS = [
  { key: 'workflow', label: 'Workflow & Setup' },
  { key: 'token', label: 'Token & Quality' },
  { key: 'payment', label: 'Payment Checker' },
  { key: 'receipts', label: 'Receipt Checklist' },
  { key: 'escalation', label: 'Channels & Escalation' },
];

const DEFAULT_PAYMENT_INPUT = {
  paymentStatus: 'pending_processing',
  procurementDate: '',
  acceptedQuintals: '',
  ratePerQuintal: '',
  authorizedDeductions: '0',
  receivedAmount: '',
};

export default function CropProcurementTokenPaymentTracker({
  initialTab = 'workflow',
  initialLoadState = 'ready',
  initialPortalStatus = 'unknown',
  initialTokenStatus = 'not_issued',
  initialPaymentInput = DEFAULT_PAYMENT_INPUT,
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TABS.some((t) => t.key === initialTab) ? initialTab : 'workflow';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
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

  const [stateCode, setStateCode] = useState('IN');
  const [seasonId, setSeasonId] = useState('kharif');
  const [cropId, setCropId] = useState('paddy');
  const [portalStatus, setPortalStatus] = useState(initialPortalStatus);

  const [tokenStatus, setTokenStatus] = useState(initialTokenStatus);
  const [slotDate, setSlotDate] = useState('');
  const [cancellationReason, setCancellationReason] = useState('');

  const [qualityStatus, setQualityStatus] = useState('pending');
  const [hasWeighmentSlip, setHasWeighmentSlip] = useState(false);
  const [hasQualitySlip, setHasQualitySlip] = useState(false);
  const [hasSignedBill, setHasSignedBill] = useState(false);

  const [paymentInput, setPaymentInput] = useState(() => ({
    ...DEFAULT_PAYMENT_INPUT,
    ...initialPaymentInput,
  }));

  const [persisted, setPersisted] = useState(() => loadTrackerState());
  const [storageMode, setStorageMode] = useState(() =>
    typeof window !== 'undefined' && window.localStorage ? 'localStorage' : 'memory',
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;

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
      resolveProcurementPlan({
        stateCode,
        seasonId,
        cropId,
        portalStatus,
        isOffline,
        tokenStatus,
        slotDate,
        cancellationReason,
        qualityStatus,
        hasWeighmentSlip,
        hasQualitySlip,
        hasSignedBill,
        paymentInput,
        referenceDate,
      }),
    [
      stateCode,
      seasonId,
      cropId,
      portalStatus,
      isOffline,
      tokenStatus,
      slotDate,
      cancellationReason,
      qualityStatus,
      hasWeighmentSlip,
      hasQualitySlip,
      hasSignedBill,
      paymentInput,
      referenceDate,
    ],
  );

  const persistNext = (nextState, announcement = '') => {
    const result = saveTrackerState(nextState);
    setPersisted(result.state);
    setStorageMode(result.mode);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleToggleReceipt = (receiptId) => {
    const exists = persisted.checkedReceipts.includes(receiptId);
    const checkedReceipts = exists
      ? persisted.checkedReceipts.filter((id) => id !== receiptId)
      : [...persisted.checkedReceipts, receiptId];
    persistNext(
      { ...persisted, checkedReceipts },
      exists ? 'Receipt item unchecked.' : 'Receipt item checked.',
    );
  };

  const handleAddEntry = (entry) => {
    persistNext(
      { ...persisted, entries: [entry, ...persisted.entries] },
      `Saved masked local entry ${entry.maskedRef}.`,
    );
  };

  const handleClearAll = () => {
    const cleared = clearTrackerState();
    setPersisted(cleared);
    setLiveAnnouncement('Cleared all saved receipt checks and local log entries.');
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIdx = 0;
    if (event.key === 'End') nextIdx = TABS.length - 1;
    if (nextIdx === null) return;
    event.preventDefault();
    const nextKey = TABS[nextIdx].key;
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setLoadState('ready');
    setLiveAnnouncement('Tracker workspace reloaded.');
  };

  return (
    <main className="proc-tracker">
      <div className="proc-tracker__sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      <StandardPageHeader
        eyebrow="Independent Farmer Workflow Guide"
        badgeText="No Live Portal Status"
        badgeType="warning"
        title="Crop Procurement Token & Payment Delay Tracker"
        subtitle="Understand official procurement centre registration, token or appointment handling, quality assessment records, payment reconciliation, and grievance escalation — without claiming real-time portal integration."
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Crop Procurement Token & Payment Delay Tracker' },
        ]}
      />

      <div className="proc-tracker__banner proc-tracker__banner--guardrail" role="note">
        <strong>{CATALOG_METADATA.issueRef} — Reference workflow only:</strong>{' '}
        {CATALOG_METADATA.nonLiveDisclosure}
      </div>

      {isOffline && (
        <div className="proc-tracker__banner proc-tracker__banner--danger" role="status">
          <strong>Offline mode active:</strong> Remote portal verification is unavailable right now.
          Your local checklist remains usable; rely on physical receipts or Kisan Call Centre (1800-180-1551).
        </div>
      )}

      {effectiveLoadState === 'loading' ? (
        <LoadingState
          title="Loading procurement tracker"
          message="Preparing state configuration, receipt checklist, and escalation references..."
        />
      ) : effectiveLoadState === 'error' ? (
        <ErrorState
          title="Unable to initialize tracker"
          message="A temporary issue prevented loading the procurement workflow workspace."
          errorCode="PROC_TRACKER_INIT"
          onRetry={handleRetry}
          retryCount={retryCount}
        />
      ) : (
        <>
          <div
            className="proc-tracker__tablist proc-tracker__no-print"
            role="tablist"
            aria-label="Crop procurement tracker sections"
          >
            {TABS.map((tab, idx) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  ref={(el) => {
                    tabRefs.current[tab.key] = el;
                  }}
                  id={`proc-tab-${tab.key}`}
                  type="button"
                  role="tab"
                  className="proc-tracker__tab"
                  aria-selected={selected}
                  aria-controls={`proc-panel-${tab.key}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            id={`proc-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`proc-tab-${activeTab}`}
          >
            {activeTab === 'workflow' && (
              <WorkflowOverviewPanel
                plan={plan}
                stateCode={stateCode}
                onStateChange={setStateCode}
                seasonId={seasonId}
                onSeasonChange={setSeasonId}
                cropId={cropId}
                onCropChange={setCropId}
                portalStatus={portalStatus}
                onPortalStatusChange={setPortalStatus}
              />
            )}

            {activeTab === 'token' && (
              <TokenAndQualityPanel
                plan={plan}
                tokenStatus={tokenStatus}
                onTokenStatusChange={setTokenStatus}
                slotDate={slotDate}
                onSlotDateChange={setSlotDate}
                cancellationReason={cancellationReason}
                onCancellationReasonChange={setCancellationReason}
                qualityStatus={qualityStatus}
                onQualityStatusChange={setQualityStatus}
                hasWeighmentSlip={hasWeighmentSlip}
                onToggleWeighmentSlip={setHasWeighmentSlip}
                hasQualitySlip={hasQualitySlip}
                onToggleQualitySlip={setHasQualitySlip}
                hasSignedBill={hasSignedBill}
                onToggleSignedBill={setHasSignedBill}
              />
            )}

            {activeTab === 'payment' && (
              <PaymentCheckerPanel
                plan={plan}
                paymentInput={paymentInput}
                onPaymentInputChange={setPaymentInput}
              />
            )}

            {activeTab === 'receipts' && (
              <ReceiptChecklistPanel
                plan={plan}
                checkedReceipts={persisted.checkedReceipts}
                onToggleReceipt={handleToggleReceipt}
                entries={persisted.entries}
                onAddEntry={handleAddEntry}
                onClearAll={handleClearAll}
                storageMode={storageMode}
              />
            )}

            {activeTab === 'escalation' && (
              <ChannelsAndEscalationPanel plan={plan} />
            )}
          </div>
        </>
      )}
    </main>
  );
}
