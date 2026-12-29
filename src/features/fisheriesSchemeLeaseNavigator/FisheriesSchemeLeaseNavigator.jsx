/**
 * Fisheries Beneficiary Scheme Application and Pond Lease Notice Navigator (#6451)
 *
 * Route: /learn/fisheries-scheme-pond-lease-navigator
 * - Plain-language guide to fisheries schemes, beneficiary checklists, illustrative
 *   pond/waterbody lease notices, application stages, and appeal pathways.
 * - Strictly informational: does NOT submit applications or verify legal/technical eligibility.
 * - Offline-first local browser drafts with privacy masking and synthetic non-PII samples.
 */

import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  BENEFICIARY_TYPES,
  DEFAULT_REFERENCE_DATE,
  DEPARTMENT_TRACKS,
  LOCALITY_TIERS,
  SERVICE_VARIATIONS,
  WATERBODY_TYPES,
} from './schema.js';
import {
  FISHERIES_SCHEMES,
  SAMPLE_LEASE_NOTICES,
  STATE_PROFILES,
} from './catalog.js';
import {
  createDraftCase,
  resolveJurisdictionWorkflow,
  summarizeSourceHealth,
} from './engine.js';
import {
  loadNavigatorState,
  resetNavigatorState,
  saveNavigatorState,
} from './storage.js';
import {
  AppealPathwaysPanel,
  AuthorityContextPanel,
  ChecklistStagesPanel,
  LeaseNoticesPanel,
  LocalDraftsPanel,
  SchemesPanel,
  SourcesAuditPanel,
} from './NavigatorPanels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'schemes', label: 'Schemes & Eligibility' },
  { id: 'notices', label: 'Pond Lease Notices' },
  { id: 'checklist', label: 'Checklist & Stages' },
  { id: 'appeals', label: 'Correction & Appeals' },
  { id: 'sources', label: 'Official Sources' },
  { id: 'drafts', label: 'My Local Drafts' },
]);

export default function FisheriesSchemeLeaseNavigator({
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const initial = useMemo(() => loadNavigatorState(), []);
  const [activeTab, setActiveTab] = useState('schemes');
  const [cases, setCases] = useState(initial.state.cases);
  const [lowBandwidth, setLowBandwidth] = useState(initial.state.lowBandwidthMode);
  const [storageWarning, setStorageWarning] = useState(initial.errorMessage);
  const [announcement, setAnnouncement] = useState('');
  const [checklistStatus, setChecklistStatus] = useState({
    'chk-notice-copy': false,
    'chk-custody-confirm': false,
  });
  const [currentStage, setCurrentStage] = useState('authority_check');
  const [context, setContext] = useState({
    stateId: STATE_PROFILES.some((s) => s.id === initial.state.selectedStateId)
      ? initial.state.selectedStateId
      : 'up',
    localityTier: LOCALITY_TIERS.GRAM_PANCHAYAT,
    departmentTrack: DEPARTMENT_TRACKS.FISHERIES_DEPT,
    serviceVariation: SERVICE_VARIATIONS.SCHEME_APPLICATION,
    beneficiaryType: BENEFICIARY_TYPES.INDIVIDUAL_FISHER,
    waterbodyType: WATERBODY_TYPES.GRAM_PANCHAYAT_POND,
  });

  const tabRefs = useRef([]);

  const workflow = useMemo(
    () =>
      resolveJurisdictionWorkflow({
        stateId: context.stateId,
        localityTier: context.localityTier,
        departmentTrack: context.departmentTrack,
        serviceVariation: context.serviceVariation,
        referenceDate,
      }),
    [context, referenceDate],
  );

  const sourceHealth = useMemo(
    () => summarizeSourceHealth(undefined, referenceDate),
    [referenceDate],
  );

  const persistState = (nextCases, nextStateId, nextLowBandwidth) => {
    const res = saveNavigatorState({
      cases: nextCases,
      selectedStateId: nextStateId,
      lowBandwidthMode: nextLowBandwidth,
    });
    setStorageWarning(res.ok ? '' : res.errorMessage);
  };

  const announce = (msg) => setAnnouncement(msg);

  const handleChangeContext = (patch) => {
    const nextContext = { ...context, ...patch };
    setContext(nextContext);
    if (patch.stateId) {
      persistState(cases, patch.stateId, lowBandwidth);
    }
  };

  const handleToggleChecklist = (itemId) => {
    setChecklistStatus((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  const handleSaveCase = (record) => {
    setCases((prev) => {
      const exists = prev.some((c) => c.id === record.id);
      const next = exists ? prev.map((c) => (c.id === record.id ? record : c)) : [record, ...prev];
      persistState(next, context.stateId, lowBandwidth);
      return next;
    });
  };

  const handleDeleteCase = (caseId) => {
    setCases((prev) => {
      const next = prev.filter((c) => c.id !== caseId);
      persistState(next, context.stateId, lowBandwidth);
      return next;
    });
    announce('Deleted local draft from this browser.');
  };

  const handleResetSamples = () => {
    const restored = resetNavigatorState();
    setCases(restored.cases);
    setStorageWarning('');
    announce('Cleared local drafts and restored synthetic non-PII sample cases.');
  };

  const handleStartDraftFromScheme = (scheme, currentContext) => {
    const draft = createDraftCase(
      {
        title: `${scheme.code} local checklist draft`,
        stateId: currentContext.stateId,
        localityTier: currentContext.localityTier,
        departmentTrack: currentContext.departmentTrack,
        serviceVariation: SERVICE_VARIATIONS.SCHEME_APPLICATION,
        beneficiaryType: currentContext.beneficiaryType,
        waterbodyType: currentContext.waterbodyType,
        currentStage: 'authority_check',
        notes: `Preparing checklist for ${scheme.title}. Verify active circular on the official portal.`,
      },
      referenceDate,
    );
    handleSaveCase(draft);
    setActiveTab('drafts');
    announce(`Created local draft for ${scheme.code}.`);
  };

  const handleTrackNoticeDraft = (notice, currentContext) => {
    const draft = createDraftCase(
      {
        title: `Practice check: ${notice.noticeRef}`,
        stateId: notice.stateId,
        districtLabel: notice.districtLabel,
        localityTier: currentContext.localityTier,
        departmentTrack: currentContext.departmentTrack,
        serviceVariation: SERVICE_VARIATIONS.POND_LEASE_BID,
        beneficiaryType: currentContext.beneficiaryType,
        waterbodyType: notice.waterbodyType,
        areaHectares: notice.areaHectares,
        leaseYears: notice.tenureYears,
        maskedRef: notice.noticeRef,
        targetDeadline: notice.closingDate,
        currentStage: 'authority_check',
        notes: 'Copied from illustrative sample notice. Confirm live notice on official portal before taking any action.',
      },
      referenceDate,
    );
    handleSaveCase(draft);
    setActiveTab('drafts');
    announce(`Copied illustrative notice ${notice.noticeRef} to local drafts.`);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      const btn = tabRefs.current[nextIndex];
      if (btn) btn.focus();
    }
  };

  const toggleLowBandwidth = () => {
    const next = !lowBandwidth;
    setLowBandwidth(next);
    persistState(cases, context.stateId, next);
    announce(next ? 'Compact low-bandwidth view enabled.' : 'Standard view enabled.');
  };

  return (
    <div className={`fsln-shell${lowBandwidth ? ' fsln-compact' : ''}`}>
      <a className="fsln-skip-link" href="#fsln-main-workspace">
        Skip to navigator workspace
      </a>

      <div className="fsln-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <StandardPageHeader
        align="left"
        eyebrow="Civic Learning Tool · Issue #6451"
        badgeText="Informational Guide Only"
        badgeType="accent"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Fisheries Scheme & Pond Lease Navigator' },
        ]}
        title="Fisheries Beneficiary Scheme & Pond Lease Notice Navigator"
        subtitle="Explore fisheries department schemes, indicative beneficiary checklists, illustrative pond or waterbody lease notices, application stages, official dated sources, and correction or appeal pathways across states and districts."
      />

      <div className="fsln-disclaimer" role="region" aria-label="Scope and privacy disclaimer">
        <strong>Important Notice:</strong> Civic Help Setu is an independent, plain-language guide.
        This workflow does <strong>not</strong> submit applications or bids, collect deposits, or verify
        legal/technical eligibility or waterbody custody. All sample notices and starter cases use{' '}
        <strong>synthetic non-PII data</strong>. Never enter Aadhaar, PAN, phone numbers, bank accounts,
        UPI IDs, or OTPs here — local drafts auto-redact sensitive patterns and stay strictly in your browser.
      </div>

      <div className="fsln-toolbar">
        <div className="fsln-badge-row">
          <span className="fsln-badge fsln-badge--info">Last Catalog Review: {referenceDate}</span>
          <span className="fsln-badge">
            {sourceHealth.needsAttention} source(s) flagged stale/unavailable/conflicting/undated
          </span>
        </div>
        <div className="fsln-btn-row">
          <button
            type="button"
            className="fsln-btn"
            aria-pressed={lowBandwidth}
            onClick={toggleLowBandwidth}
          >
            {lowBandwidth ? 'Standard View' : 'Compact / Low-Bandwidth View'}
          </button>
          <button
            type="button"
            className="fsln-btn"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            Print Guide
          </button>
        </div>
      </div>

      <div className="fsln-stats-row" aria-label="Catalog summary counts">
        <div className="fsln-stat-card">
          <div className="fsln-stat-value">{FISHERIES_SCHEMES.length}</div>
          <div className="fsln-stat-label">Scheme Guides</div>
        </div>
        <div className="fsln-stat-card">
          <div className="fsln-stat-value">{SAMPLE_LEASE_NOTICES.length}</div>
          <div className="fsln-stat-label">Illustrative Lease Notices</div>
        </div>
        <div className="fsln-stat-card">
          <div className="fsln-stat-value">{STATE_PROFILES.length}</div>
          <div className="fsln-stat-label">Jurisdiction Profiles (incl. Fallback)</div>
        </div>
        <div className="fsln-stat-card">
          <div className="fsln-stat-value">
            {sourceHealth.active}/{sourceHealth.total}
          </div>
          <div className="fsln-stat-label">Verified Active Official Sources</div>
        </div>
        <div className="fsln-stat-card">
          <div className="fsln-stat-value">{cases.length}</div>
          <div className="fsln-stat-label">Local Drafts in Browser</div>
        </div>
      </div>

      <main id="fsln-main-workspace">
        <AuthorityContextPanel
          context={context}
          onChangeContext={handleChangeContext}
          workflow={workflow}
          referenceDate={referenceDate}
        />

        <div
          className="fsln-tablist"
          role="tablist"
          aria-label="Fisheries navigator sections"
        >
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`fsln-tab-${tab.id}`}
                type="button"
                role="tab"
                className="fsln-tab"
                aria-selected={selected}
                aria-controls={`fsln-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <section
          id={`fsln-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`fsln-tab-${activeTab}`}
          className="fsln-tabpanel"
        >
          {activeTab === 'schemes' && (
            <SchemesPanel
              context={context}
              referenceDate={referenceDate}
              onStartDraftFromScheme={handleStartDraftFromScheme}
            />
          )}
          {activeTab === 'notices' && (
            <LeaseNoticesPanel
              context={context}
              referenceDate={referenceDate}
              onTrackNoticeDraft={handleTrackNoticeDraft}
            />
          )}
          {activeTab === 'checklist' && (
            <ChecklistStagesPanel
              context={context}
              checklistStatus={checklistStatus}
              onToggleChecklist={handleToggleChecklist}
              currentStage={currentStage}
              onSelectStage={setCurrentStage}
            />
          )}
          {activeTab === 'appeals' && (
            <AppealPathwaysPanel workflow={workflow} referenceDate={referenceDate} />
          )}
          {activeTab === 'sources' && (
            <SourcesAuditPanel referenceDate={referenceDate} sourceHealth={sourceHealth} />
          )}
          {activeTab === 'drafts' && (
            <LocalDraftsPanel
              cases={cases}
              context={context}
              referenceDate={referenceDate}
              storageWarning={storageWarning}
              onSaveCase={handleSaveCase}
              onDeleteCase={handleDeleteCase}
              onResetSamples={handleResetSamples}
              onAnnounce={announce}
            />
          )}
        </section>
      </main>
    </div>
  );
}
