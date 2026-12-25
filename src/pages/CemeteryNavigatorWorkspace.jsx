import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  Landmark,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import UntranslatedBadge from '../components/common/UntranslatedBadge';
import { LanguageContext } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import {
  BINDING_NATURE,
  CEMETERY_GLOSSARY_TERMS,
  CEMETERY_KINDS,
  CEMETERY_LOCAL_BODIES,
  CHECKLIST_ITEM_STATES,
  CHECKLIST_ITEM_TYPES,
  DEFAULT_REFERENCE_DATE,
  FAMILY_PRIVACY_NOTICE,
  HANDOFF_MILESTONE_STAGES,
  ISSUE_TRACKS,
  MILESTONE_STATUSES,
  NON_OWNERSHIP_DISCLAIMER,
  OFFICIAL_CEMETERY_SOURCES,
  OFFICIAL_CONFIRMATION_NOTICE,
  PUBLISHED_CEMETERY_RULES,
  SETTLEMENT_AREAS,
  SOURCE_REVIEW_STATES,
  UPLOAD_FREE_NOTICE,
  buildStructuredCemeterySummary,
  createCemeteryGovernanceEngine,
  createDefaultCemeteryFilters,
  createDefaultWorkspaceState,
  createHandoffMilestoneEntry,
  evaluateCemeteryEvidencePrep,
  exportCemeteryEvidenceBundle,
  hasForbiddenCemeteryPII,
  prepareCemeterySummarySharePayload,
  searchAndFilterCemeteryNavigator,
} from '../services/cemeteryNavigatorService';
import {
  clearCemeteryNavigatorState,
  exportCemeteryNavigatorStorageJson,
  loadCemeteryNavigatorState,
  saveCemeteryNavigatorState,
} from '../services/cemeteryNavigatorStorage';
import './CemeteryNavigatorWorkspace.css';

const TABS = Object.freeze([
  { id: 'authorities', key: 'cemeteryNavigator.tabs.authorities', fallback: '1. Authority & Rules' },
  { id: 'workflows', key: 'cemeteryNavigator.tabs.workflows', fallback: '2. Issue Tracks & Checklists' },
  { id: 'handoffs', key: 'cemeteryNavigator.tabs.handoffs', fallback: '3. Handoffs & Milestones' },
  { id: 'summary', key: 'cemeteryNavigator.tabs.summary', fallback: '4. Summary, Privacy & Governance' },
]);

const JURISDICTION_OPTIONS = Object.freeze([
  'Delhi',
  'Maharashtra',
  'Karnataka',
  'Uttar Pradesh',
  'All India (Cantonment Areas)',
  'All India (Multi-State)',
  'Goa',
  'Kerala',
  'Tamil Nadu',
  'West Bengal',
]);

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(href);
}

function renderBindingBadge(bindingNature) {
  if (bindingNature === BINDING_NATURE.BINDING_REQUIREMENT) {
    return <span className="chs-cem-badge chs-cem-badge-binding">Binding Rule</span>;
  }
  if (bindingNature === BINDING_NATURE.UNVERIFIED_SUBMISSION) {
    return <span className="chs-cem-badge chs-cem-badge-warn">Unverified / Local Confirm</span>;
  }
  return <span className="chs-cem-badge chs-cem-badge-note">Explanatory Guidance</span>;
}

function renderFreshnessBadge(freshness) {
  if (!freshness) return null;
  if (freshness.status === 'stale' || freshness.status === 'unknown') {
    return <span className="chs-cem-badge chs-cem-badge-danger">Review Overdue / Confirm</span>;
  }
  if (freshness.hasConflict || freshness.officialConfirmationRequired) {
    return <span className="chs-cem-badge chs-cem-badge-warn">Confirm Officially</span>;
  }
  if (freshness.status === 'aging') {
    return <span className="chs-cem-badge chs-cem-badge-warn">Review Due Soon</span>;
  }
  return <span className="chs-cem-badge chs-cem-badge-binding">Source Fresh</span>;
}

export default function CemeteryNavigatorWorkspace(props = {}) {
  const authCtx = useAuth();
  const currentUser = authCtx?.user || null;
  const actorId = currentUser?.id || null;
  return (
    <CemeteryNavigatorWorkspaceInner
      key={actorId || 'guest'}
      currentUser={currentUser}
      actorId={actorId}
      {...props}
    />
  );
}

function CemeteryNavigatorWorkspaceInner({
  currentUser,
  actorId,
  loadInitialData,
  storage: customStorage,
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialOffline,
} = {}) {
  const langCtx = useContext(LanguageContext);
  const t = useCallback(
    (path, fallback) => (langCtx?.t ? langCtx.t(path, fallback) : fallback || path),
    [langCtx]
  );

  const isReviewerOrAdmin = currentUser?.role === 'admin' || currentUser?.role === 'reviewer';

  const [plainLanguage, setPlainLanguage] = useState(Boolean(langCtx?.isPlainLanguage));
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [activeTab, setActiveTab] = useState('authorities');
  const [liveMessage, setLiveMessage] = useState('');

  // Async lifecycle states: loading | ready | partial | failure
  const [loadStatus, setLoadStatus] = useState(loadInitialData ? 'loading' : 'ready');
  const [loadError, setLoadError] = useState('');
  const [partialNotice, setPartialNotice] = useState('');
  const [isOffline, setIsOffline] = useState(() => {
    if (typeof initialOffline === 'boolean') return initialOffline;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  // Governance engine & public rules/sources
  const [governanceEngine] = useState(() =>
    createCemeteryGovernanceEngine({
      initialSources: OFFICIAL_CEMETERY_SOURCES,
      initialRules: PUBLISHED_CEMETERY_RULES,
      enforceClientPermission: false,
    })
  );
  const [sources, setSources] = useState(() => governanceEngine.listSources());
  const [rules, setRules] = useState(() => governanceEngine.listRules());
  const [submissions, setSubmissions] = useState(() => governanceEngine.listSubmissions());
  const [auditEntries, setAuditEntries] = useState([]);

  // Account-isolated consent-gated persisted workspace state
  const initialStored = useMemo(
    () => loadCemeteryNavigatorState({ storage: customStorage, actorId }),
    [customStorage, actorId]
  );

  const [consentGranted, setConsentGranted] = useState(Boolean(initialStored.consentGranted));
  const [jurisdiction, setJurisdiction] = useState(initialStored.jurisdiction);
  const [settlementArea, setSettlementArea] = useState(initialStored.settlementArea);
  const [cemeteryKind, setCemeteryKind] = useState(initialStored.cemeteryKind);
  const [trackId, setTrackId] = useState(initialStored.trackId);
  const [cemeteryZoneLabel, setCemeteryZoneLabel] = useState(initialStored.cemeteryZoneLabel);
  const [checklistStates, setChecklistStates] = useState(initialStored.checklistStates || {});
  const [handoffMilestones, setHandoffMilestones] = useState(initialStored.handoffMilestones || []);
  const [summaryDraft, setSummaryDraft] = useState(initialStored.summaryDraft || '');
  const [reviewedConfirmed, setReviewedConfirmed] = useState(false);

  // Rule catalog filters
  const [filters, setFilters] = useState(() => createDefaultCemeteryFilters());

  // Handoff milestone form state
  const [msStageId, setMsStageId] = useState('submitted_to_custodian');
  const [msStatus, setMsStatus] = useState('acknowledged');
  const [msDate, setMsDate] = useState(referenceDate);
  const [msFromAuthority, setMsFromAuthority] = useState('Family / Applicant');
  const [msToAuthority, setMsToAuthority] = useState('');
  const [msRefSuffix, setMsRefSuffix] = useState('');
  const [msSummary, setMsSummary] = useState('');
  const [msFeedback, setMsFeedback] = useState(null);

  // Public submission / flag form state
  const [propTitle, setPropTitle] = useState('');
  const [propJurisdiction, setPropJurisdiction] = useState('Maharashtra');
  const [propSourceUrl, setPropSourceUrl] = useState('');
  const [propSummary, setPropSummary] = useState('');
  const [propFeedback, setPropFeedback] = useState(null);

  // Moderation form state (admin/reviewer only)
  const [modTargetId, setModTargetId] = useState('src-cem-trust-unconfirmed-notice');
  const [modDecision, setModDecision] = useState(SOURCE_REVIEW_STATES.NEEDS_CORRECTION);
  const [modReason, setModReason] = useState('');
  const [modFeedback, setModFeedback] = useState(null);

  const [shareFeedback, setShareFeedback] = useState(null);
  const tabRefs = useRef({});

  const applyLoaderResult = useCallback((result) => {
    if (result?.sources) setSources(result.sources);
    if (result?.rules) setRules(result.rules);
    if (result?.partial) {
      setLoadStatus('partial');
      setPartialNotice(
        result.partialMessage ||
          'Some local cemetery records await official confirmation; verified federal and municipal guidance remains available.'
      );
    } else {
      setLoadStatus('ready');
    }
  }, []);

  const syncFromLoader = useCallback(async () => {
    if (!loadInitialData) return;
    setLoadStatus('loading');
    setLoadError('');
    setPartialNotice('');
    try {
      const result = await loadInitialData();
      applyLoaderResult(result);
    } catch (err) {
      setLoadStatus('failure');
      setLoadError(err?.message || 'Unable to load remote cemetery directory; retry or continue with bundled guidance.');
    }
  }, [loadInitialData, applyLoaderResult]);

  useEffect(() => {
    if (!loadInitialData) return undefined;
    let active = true;
    Promise.resolve(loadInitialData())
      .then((result) => {
        if (!active) return;
        setLoadError('');
        setPartialNotice('');
        applyLoaderResult(result);
      })
      .catch((err) => {
        if (!active) return;
        setLoadStatus('failure');
        setLoadError(err?.message || 'Unable to load remote cemetery directory; retry or continue with bundled guidance.');
      });
    return () => {
      active = false;
    };
  }, [loadInitialData, applyLoaderResult]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const currentIntake = useMemo(
    () => ({
      jurisdiction,
      settlementArea,
      cemeteryKind,
      trackId,
      cemeteryZoneLabel,
      checklistStates,
      handoffMilestones,
    }),
    [jurisdiction, settlementArea, cemeteryKind, trackId, cemeteryZoneLabel, checklistStates, handoffMilestones]
  );

  const evaluation = useMemo(
    () =>
      evaluateCemeteryEvidencePrep(currentIntake, {
        authorities: CEMETERY_LOCAL_BODIES,
        sources,
        referenceDate,
      }),
    [currentIntake, sources, referenceDate]
  );

  const catalogResult = useMemo(
    () =>
      searchAndFilterCemeteryNavigator({
        rules,
        sources,
        filters,
        referenceDate,
      }),
    [rules, sources, filters, referenceDate]
  );

  const generatedSummary = useMemo(
    () => buildStructuredCemeterySummary(evaluation, currentIntake),
    [evaluation, currentIntake]
  );

  const activeSummaryText = summaryDraft || generatedSummary;

  const persistIfConsented = useCallback(
    (overrides = {}) => {
      const nextConsent = overrides.consentGranted !== undefined ? overrides.consentGranted : consentGranted;
      if (!nextConsent) return { ok: false, reason: 'CONSENT_REQUIRED' };
      return saveCemeteryNavigatorState(
        {
          ...createDefaultWorkspaceState(actorId),
          ...currentIntake,
          summaryDraft,
          consentGranted: nextConsent,
          ...overrides,
        },
        { storage: customStorage, actorId }
      );
    },
    [consentGranted, actorId, currentIntake, summaryDraft, customStorage]
  );

  useEffect(() => {
    if (consentGranted) {
      persistIfConsented();
    }
  }, [consentGranted, persistIfConsented]);

  const handleToggleConsent = (checked) => {
    setConsentGranted(checked);
    if (!checked) {
      clearCemeteryNavigatorState({ storage: customStorage, actorId });
      setLiveMessage('Device storage consent withdrawn and local cemetery navigator data purged.');
    } else {
      const res = persistIfConsented({ consentGranted: true });
      setLiveMessage(
        res.ok
          ? 'Device storage consent granted. Non-PII checklist and milestone progress saved locally.'
          : 'Consent noted, but personal or deceased-person identifiers must be removed before saving locally.'
      );
    }
  };

  const handleClearDeviceData = () => {
    clearCemeteryNavigatorState({ storage: customStorage, actorId });
    const reset = createDefaultWorkspaceState(actorId);
    setConsentGranted(false);
    setJurisdiction(reset.jurisdiction);
    setSettlementArea(reset.settlementArea);
    setCemeteryKind(reset.cemeteryKind);
    setTrackId(reset.trackId);
    setCemeteryZoneLabel('');
    setChecklistStates({});
    setHandoffMilestones([]);
    setSummaryDraft('');
    setReviewedConfirmed(false);
    setLiveMessage('All local cemetery navigator drafts and milestones have been cleared from this device.');
  };

  const handleTabKeyDown = (event, index) => {
    const ids = TABS.map((tab) => tab.id);
    let nextIdx;
    if (event.key === 'ArrowRight') nextIdx = (index + 1) % ids.length;
    else if (event.key === 'ArrowLeft') nextIdx = (index - 1 + ids.length) % ids.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = ids.length - 1;
    else return;
    event.preventDefault();
    const nextId = ids[nextIdx];
    setActiveTab(nextId);
    tabRefs.current[nextId]?.focus();
  };

  const handleChecklistChange = (itemId, patch) => {
    setChecklistStates((prev) => ({
      ...prev,
      [itemId]: {
        status: prev[itemId]?.status || 'not_checked',
        referenceSuffix: prev[itemId]?.referenceSuffix || '',
        noteDate: prev[itemId]?.noteDate || '',
        summaryNote: prev[itemId]?.summaryNote || '',
        ...patch,
      },
    }));
    setReviewedConfirmed(false);
    setLiveMessage('Updated upload-free checklist item.');
  };

  const handleAddMilestone = (e) => {
    e.preventDefault();
    const res = createHandoffMilestoneEntry({
      stageId: msStageId,
      status: msStatus,
      date: msDate,
      fromAuthority: msFromAuthority,
      toAuthority:
        msToAuthority ||
        evaluation.authorityResolution.primaryManagingAuthority?.shortName ||
        'Local Custodian Desk',
      referenceSuffix: msRefSuffix,
      summary: msSummary,
    });
    if (!res.ok) {
      setMsFeedback({ type: 'error', message: res.error });
      return;
    }
    setHandoffMilestones((prev) => [...prev, res.milestone]);
    setMsRefSuffix('');
    setMsSummary('');
    setReviewedConfirmed(false);
    setMsFeedback({ type: 'success', message: 'Authority handoff / response milestone logged locally.' });
    setLiveMessage('Logged new authority handoff milestone.');
  };

  const handleUpdateMilestoneStatus = (id, nextStatus) => {
    setHandoffMilestones((prev) =>
      prev.map((m) => (m.id === id ? { ...m, status: nextStatus } : m))
    );
    setReviewedConfirmed(false);
    setLiveMessage(`Updated milestone status to ${nextStatus}.`);
  };

  const handleDeleteMilestone = (id) => {
    setHandoffMilestones((prev) => prev.filter((m) => m.id !== id));
    setReviewedConfirmed(false);
    setLiveMessage('Removed milestone entry.');
  };

  const handleExportBundle = (kind) => {
    if (evaluation.piiBlocked) {
      setShareFeedback({
        type: 'error',
        message: 'Remove personal, family, or deceased-person identifiers before exporting.',
      });
      return;
    }
    const { markdown, jsonIndex } = exportCemeteryEvidenceBundle(evaluation, currentIntake);
    if (kind === 'md') {
      triggerDownload(`cemetery-evidence-${trackId}.md`, markdown, 'text/markdown;charset=utf-8');
      setLiveMessage('Exported upload-free checklist and handoff packet as Markdown.');
    } else {
      triggerDownload(`cemetery-evidence-${trackId}.json`, jsonIndex, 'application/json;charset=utf-8');
      setLiveMessage('Exported evidence index JSON.');
    }
  };

  const handleCopySummary = async () => {
    const res = prepareCemeterySummarySharePayload({
      summaryText: activeSummaryText,
      reviewedConfirmed,
    });
    if (!res.ok) {
      setShareFeedback({ type: 'error', message: res.error });
      return;
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(res.text);
      }
      setShareFeedback({ type: 'success', message: 'Reviewed non-PII summary copied to clipboard.' });
      setLiveMessage('Reviewed summary copied.');
    } catch {
      setShareFeedback({ type: 'error', message: 'Clipboard access unavailable; use Export (.md) instead.' });
    }
  };

  const handlePrintSummary = () => {
    const res = prepareCemeterySummarySharePayload({
      summaryText: activeSummaryText,
      reviewedConfirmed,
    });
    if (!res.ok) {
      setShareFeedback({ type: 'error', message: res.error });
      return;
    }
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
    setShareFeedback({ type: 'success', message: 'Print dialog prepared with non-ownership disclaimer.' });
  };

  const handlePublicProposalSubmit = (e) => {
    e.preventDefault();
    const res = governanceEngine.submitPublicRuleProposal(
      {
        title: propTitle,
        jurisdiction: propJurisdiction,
        cemeteryKind,
        trackId,
        sourceUrl: propSourceUrl,
        summary: propSummary,
      },
      { now: `${referenceDate}T10:00:00.000Z` }
    );
    if (!res.ok) {
      setPropFeedback({ type: 'error', message: res.error });
      return;
    }
    setRules(governanceEngine.listRules());
    setPropTitle('');
    setPropSourceUrl('');
    setPropSummary('');
    setPropFeedback({
      type: 'success',
      message: 'Local rule note queued as awaiting verification (zero personal data exposed).',
    });
    setLiveMessage('Submitted rule update for verification.');
  };

  const handleModerate = (e) => {
    e.preventDefault();
    if (!isReviewerOrAdmin) {
      setModFeedback({ type: 'error', message: 'Reviewer or administrator sign-in required.' });
      return;
    }
    const res = governanceEngine.moderateItem(currentUser, {
      targetKind: 'source',
      targetId: modTargetId,
      decision: modDecision,
      reason: modReason,
      at: `${referenceDate}T10:30:00.000Z`,
    });
    if (!res.ok) {
      setModFeedback({ type: 'error', message: res.error });
      return;
    }
    setSources(governanceEngine.listSources());
    setSubmissions(governanceEngine.listSubmissions());
    const log = governanceEngine.getAuditLog(currentUser);
    if (log.ok) setAuditEntries(log.entries);
    setModReason('');
    setModFeedback({ type: 'success', message: `Source ${modTargetId} updated to ${res.item.reviewStatus}.` });
  };

  const handleResetFilters = () => {
    setFilters(createDefaultCemeteryFilters());
    setLiveMessage('All cemetery rule filters reset.');
  };

  return (
    <div className={lowBandwidth ? 'chs-cem-compact' : ''}>
      <a className="chs-cem-skip-link" href="#chs-cem-main">
        {t('cemeteryNavigator.skipLink', 'Skip to cemetery evidence navigator')}
      </a>

      <main id="chs-cem-main" className="chs-cem-workspace" tabIndex={-1}>
        <StandardPageHeader
          eyebrow={t('cemeteryNavigator.eyebrow', 'Civic Public Records & Grievance Prep · #4901')}
          eyebrowIcon={<Landmark size={15} />}
          badgeText={t('cemeteryNavigator.badge', 'No Uploads Required · Non-Title Guidance')}
          badgeType="accent"
          title={
            plainLanguage
              ? t(
                  'cemeteryNavigator.plainTitle',
                  'Find Who Manages a Public Cemetery and Prepare Your Evidence Without Uploads'
                )
              : t(
                  'cemeteryNavigator.title',
                  'Public Cemetery Land Record, Plot Allocation & Maintenance Grievance Navigator'
                )
          }
          subtitle={
            plainLanguage
              ? t(
                  'cemeteryNavigator.subtitlePlain',
                  'Identify the likely managing authority, separate record enquiries from repairs, access, or fee complaints, track handoffs, and protect family privacy.'
                )
              : t(
                  'cemeteryNavigator.subtitle',
                  'Jurisdiction-specific authority catalogue, source-backed procedures with review dates, upload-free checklists for receipts and reference numbers, and handoff milestone tracking.'
                )
          }
        />

        <UntranslatedBadge />

        <div className="chs-cem-sr-only" aria-live="polite" data-testid="chs-cem-live-region">
          {liveMessage}
        </div>

        {/* Non-Ownership & Family Privacy Boundary Banner */}
        <section
          className="chs-cem-banner chs-cem-banner-info"
          role="note"
          aria-label="Ownership boundary and privacy protections"
          data-testid="chs-cem-boundary-banner"
        >
          <div>
            <p style={{ margin: '0 0 0.35rem' }}>
              <ShieldCheck size={16} style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
              <strong>Non-Ownership &amp; Non-Title Guarantee:</strong> {NON_OWNERSHIP_DISCLAIMER}
            </p>
            <p style={{ margin: '0 0 0.35rem' }}>
              <strong>Family &amp; Deceased Privacy:</strong> {FAMILY_PRIVACY_NOTICE}
            </p>
            <p style={{ margin: 0 }}>
              <strong>Upload-Free Preparation:</strong> {UPLOAD_FREE_NOTICE}
            </p>
          </div>
        </section>

        {/* Status banners (Offline, Loading, Partial, Failure, PII alert) */}
        {isOffline && (
          <div className="chs-cem-banner chs-cem-banner-offline" data-testid="chs-cem-offline-banner">
            <span>
              <WifiOff size={16} style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
              <strong>Offline Mode:</strong> Using bundled jurisdiction rules and local consent-gated notes.
            </span>
          </div>
        )}

        {loadStatus === 'loading' && (
          <div className="chs-cem-banner chs-cem-banner-info" data-testid="chs-cem-loading">
            <span>Loading latest cemetery authority catalogue and review dates...</span>
          </div>
        )}

        {loadStatus === 'partial' && partialNotice && (
          <div className="chs-cem-banner chs-cem-banner-warning" data-testid="chs-cem-partial-banner">
            <span>
              <AlertTriangle size={16} style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
              <strong>Partial Rules Loaded:</strong> {partialNotice}
            </span>
          </div>
        )}

        {loadStatus === 'failure' && (
          <div className="chs-cem-banner chs-cem-banner-danger" data-testid="chs-cem-failure-banner">
            <span>{loadError}</span>
            <button type="button" className="chs-cem-btn" onClick={syncFromLoader}>
              <RefreshCw size={15} /> Retry
            </button>
          </div>
        )}

        {evaluation.piiBlocked && (
          <div
            className="chs-cem-banner chs-cem-banner-danger"
            role="alert"
            data-testid="chs-cem-pii-alert"
          >
            <div>
              <ShieldAlert size={16} style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
              <strong>Family / Deceased-Person Information Detected &amp; Blocked:</strong>{' '}
              Remove {evaluation.piiMatches.map((m) => m.label).join(', ')} before saving locally or exporting.
            </div>
          </div>
        )}

        {/* Toolbar */}
        <section className="chs-cem-toolbar chs-cem-no-print" aria-label="Workspace controls">
          <div className="chs-cem-toolbar-group">
            <button
              type="button"
              className="chs-cem-btn"
              aria-pressed={plainLanguage}
              onClick={() => {
                setPlainLanguage((v) => !v);
                setLiveMessage(`Plain-language mode ${!plainLanguage ? 'enabled' : 'disabled'}.`);
              }}
            >
              <BookOpen size={15} />
              {plainLanguage ? 'Standard Terms' : 'Plain Language'}
            </button>

            <button
              type="button"
              className="chs-cem-btn"
              aria-pressed={lowBandwidth}
              onClick={() => {
                setLowBandwidth((v) => !v);
                setLiveMessage(`Compact low-bandwidth mode ${!lowBandwidth ? 'enabled' : 'disabled'}.`);
              }}
            >
              {lowBandwidth ? 'Comfortable Layout' : 'Low-Bandwidth Mode'}
            </button>

            <label
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', minHeight: '44px', cursor: 'pointer' }}
            >
              <input
                type="checkbox"
                checked={consentGranted}
                onChange={(e) => handleToggleConsent(e.target.checked)}
                data-testid="chs-cem-consent-checkbox"
              />
              <span>Save non-PII progress on this device</span>
            </label>
          </div>

          <div className="chs-cem-toolbar-group">
            <button
              type="button"
              className="chs-cem-btn"
              onClick={() => handleExportBundle('md')}
            >
              <Download size={15} /> Export Checklist (.md)
            </button>
            <button
              type="button"
              className="chs-cem-btn"
              onClick={() => handleExportBundle('json')}
            >
              <Download size={15} /> Export Evidence Index (.json)
            </button>
            {consentGranted && (
              <button
                type="button"
                className="chs-cem-btn"
                onClick={() =>
                  triggerDownload(
                    'cemetery-navigator-device-backup.json',
                    exportCemeteryNavigatorStorageJson({ storage: customStorage, actorId }),
                    'application/json;charset=utf-8'
                  )
                }
              >
                Backup Device JSON
              </button>
            )}
            <button
              type="button"
              className="chs-cem-btn chs-cem-btn-danger"
              onClick={handleClearDeviceData}
            >
              <Trash2 size={15} /> Clear Device Data
            </button>
          </div>
        </section>

        {/* Tabs */}
        <div className="chs-cem-tablist" role="tablist" aria-label="Cemetery navigator sections">
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="chs-cem-tab"
              onClick={() => {
                setActiveTab(tab.id);
                setLiveMessage(`Switched to ${t(tab.key, tab.fallback)}`);
              }}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {t(tab.key, tab.fallback)}
            </button>
          ))}
        </div>

        {/* TAB 1: Authority Identifier & Published Rules */}
        {activeTab === 'authorities' && (
          <section id="panel-authorities" role="tabpanel" aria-labelledby="tab-authorities">
            <div className="chs-cem-panel">
              <h2>1. Identify Likely Managing Authority &amp; Custody Separation</h2>
              <p className="chs-cem-muted">
                Select your state/jurisdiction, settlement type, and cemetery management kind. When local procedures are unlisted, expired, or disputed, the navigator routes you to official written confirmation.
              </p>

              <div className="chs-cem-grid" style={{ marginBottom: '1rem' }}>
                <div className="chs-cem-field">
                  <label htmlFor="cem-jurisdiction">State / Jurisdiction</label>
                  <select
                    id="cem-jurisdiction"
                    className="chs-cem-select"
                    value={jurisdiction}
                    onChange={(e) => setJurisdiction(e.target.value)}
                  >
                    {JURISDICTION_OPTIONS.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="chs-cem-field">
                  <label htmlFor="cem-settlement">Settlement / Area Type</label>
                  <select
                    id="cem-settlement"
                    className="chs-cem-select"
                    value={settlementArea}
                    onChange={(e) => setSettlementArea(e.target.value)}
                  >
                    {SETTLEMENT_AREAS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="chs-cem-field">
                  <label htmlFor="cem-kind">Cemetery Management Type</label>
                  <select
                    id="cem-kind"
                    className="chs-cem-select"
                    value={cemeteryKind}
                    onChange={(e) => setCemeteryKind(e.target.value)}
                  >
                    {CEMETERY_KINDS.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="chs-cem-grid-2">
                <article className="chs-cem-card chs-cem-card-highlight" data-testid="chs-cem-authority-result">
                  <div className="chs-cem-badge-row">
                    <Building2 size={16} />
                    <strong>Likely Managing Authority (Register, Maintenance &amp; Fees)</strong>
                    {renderFreshnessBadge(evaluation.authorityResolution.freshness)}
                  </div>
                  <h3 style={{ margin: '0.2rem 0' }}>
                    {evaluation.authorityResolution.primaryManagingAuthority?.name}
                  </h3>
                  <p className="chs-cem-muted" style={{ margin: 0 }}>
                    {evaluation.authorityResolution.primaryManagingAuthority?.notes}
                  </p>
                  <p style={{ margin: '0.25rem 0 0', fontSize: '0.88rem' }}>
                    <strong>Grievance / Inward Channel:</strong>{' '}
                    {evaluation.authorityResolution.primaryManagingAuthority?.grievanceChannel}
                  </p>
                  <p style={{ margin: 0, fontSize: '0.85rem' }}>
                    <strong>Last Reviewed:</strong>{' '}
                    {evaluation.authorityResolution.primaryManagingAuthority?.lastReviewedAt} ·{' '}
                    <strong>Next Review Due:</strong>{' '}
                    {evaluation.authorityResolution.primaryManagingAuthority?.reviewDueDate}
                  </p>
                  {evaluation.authorityResolution.primaryManagingAuthority?.officialPortalUrl && (
                    <a
                      className="chs-cem-link"
                      href={evaluation.authorityResolution.primaryManagingAuthority.officialPortalUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Official Authority Portal <ExternalLink size={14} />
                    </a>
                  )}
                </article>

                <article className="chs-cem-card">
                  <div className="chs-cem-badge-row">
                    <Landmark size={16} />
                    <strong>Underlying Land-Record Custodian (Non-Title Reference)</strong>
                    <span className="chs-cem-badge chs-cem-badge-note">Does Not Validate Plot Title</span>
                  </div>
                  <h3 style={{ margin: '0.2rem 0' }}>
                    {evaluation.authorityResolution.landRecordCustodian?.name}
                  </h3>
                  <p className="chs-cem-muted" style={{ margin: 0 }}>
                    {evaluation.authorityResolution.landRecordCustodian?.notes}
                  </p>
                  <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem' }}>
                    <strong>Typical Authority Handoff Ladder:</strong>{' '}
                    {evaluation.authorityResolution.handoffChain.join(' → ')}
                  </p>
                </article>
              </div>

              {/* Official Confirmation Routing when unknown, stale, or conflicted */}
              {evaluation.authorityResolution.officialConfirmationRequired && (
                <div
                  className="chs-cem-banner chs-cem-banner-warning"
                  style={{ marginTop: '1rem', marginBottom: 0 }}
                  data-testid="chs-cem-official-confirmation-box"
                >
                  <div>
                    <p style={{ margin: '0 0 0.4rem' }}>
                      <AlertTriangle size={16} style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
                      <strong>Unknown or Unconfirmed Local Procedure — Routed to Official Confirmation:</strong>{' '}
                      {OFFICIAL_CONFIRMATION_NOTICE}
                    </p>
                    <ul style={{ margin: '0.25rem 0 0.5rem 1.2rem', padding: 0 }}>
                      {evaluation.authorityResolution.confirmationReasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                    <div className="chs-cem-grid">
                      {evaluation.authorityResolution.confirmationRoutes.map((route) => (
                        <div key={route.label} className="chs-cem-card">
                          <strong>{route.label}</strong>
                          <span className="chs-cem-muted">{route.action}</span>
                          <a className="chs-cem-link" href={route.url} target="_blank" rel="noreferrer">
                            Open Official Channel <ExternalLink size={13} />
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Catalogue Filter & Published Rules */}
            <div className="chs-cem-panel">
              <h2>Published Cemetery Rules &amp; Local Body Catalogue</h2>
              <div className="chs-cem-grid" style={{ marginBottom: '1rem' }}>
                <div className="chs-cem-field">
                  <label htmlFor="cem-filter-query">Search rules, offices, or scope</label>
                  <input
                    id="cem-filter-query"
                    type="text"
                    className="chs-cem-input"
                    value={filters.query}
                    placeholder="e.g., burial register, khasra, Waqf, ramp, receipt..."
                    onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                  />
                </div>
                <div className="chs-cem-field">
                  <label htmlFor="cem-filter-jur">Filter by Jurisdiction</label>
                  <select
                    id="cem-filter-jur"
                    className="chs-cem-select"
                    value={filters.jurisdiction}
                    onChange={(e) => setFilters((f) => ({ ...f, jurisdiction: e.target.value }))}
                  >
                    <option value="All">All Jurisdictions</option>
                    <option value="Delhi">Delhi</option>
                    <option value="Maharashtra">Maharashtra</option>
                    <option value="Karnataka">Karnataka</option>
                    <option value="Uttar Pradesh">Uttar Pradesh</option>
                    <option value="All India (Cantonment Areas)">Cantonment Areas</option>
                    <option value="All India (Multi-State)">All India (Multi-State)</option>
                  </select>
                </div>
                <div className="chs-cem-field">
                  <label htmlFor="cem-filter-track">Filter by Issue Track</label>
                  <select
                    id="cem-filter-track"
                    className="chs-cem-select"
                    value={filters.trackId}
                    onChange={(e) => setFilters((f) => ({ ...f, trackId: e.target.value }))}
                  >
                    <option value="all">All 4 Tracks</option>
                    {ISSUE_TRACKS.map((tr) => (
                      <option key={tr.id} value={tr.id}>
                        {tr.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-cem-field">
                  <label htmlFor="cem-filter-sort">Sort Rules</label>
                  <select
                    id="cem-filter-sort"
                    className="chs-cem-select"
                    value={filters.sortBy}
                    onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value }))}
                  >
                    <option value="review_newest">Newest Review Date</option>
                    <option value="review_oldest">Oldest Review Date</option>
                    <option value="confirmation_first">Official Confirmation Needed First</option>
                    <option value="title_asc">Title A–Z</option>
                  </select>
                </div>
              </div>

              <div className="chs-cem-toolbar-group" style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', minHeight: '44px' }}>
                  <input
                    type="checkbox"
                    checked={filters.confirmationOnly}
                    onChange={(e) => setFilters((f) => ({ ...f, confirmationOnly: e.target.checked }))}
                  />
                  <span>Only show entries routed for official local confirmation</span>
                </label>
                <button type="button" className="chs-cem-btn" onClick={handleResetFilters}>
                  <RotateCcw size={15} /> Reset all filters
                </button>
              </div>

              {catalogResult.rules.length === 0 ? (
                <div className="chs-cem-card" data-testid="chs-cem-empty-rules">
                  <strong>No published cemetery rules match your current filters.</strong>
                  <p className="chs-cem-muted">
                    When a local rule is absent from our catalogue, treat the procedure as unconfirmed and route your enquiry for written confirmation at the local ULB, Panchayat, Waqf, or Revenue office.
                  </p>
                  <button type="button" className="chs-cem-btn" onClick={handleResetFilters}>
                    Reset all filters
                  </button>
                </div>
              ) : (
                <div className="chs-cem-grid-2">
                  {catalogResult.rules.map((rule) => (
                    <article key={rule.id} className="chs-cem-card">
                      <div className="chs-cem-badge-row">
                        {renderBindingBadge(rule.bindingNature)}
                        {renderFreshnessBadge(rule.freshness)}
                        <span className="chs-cem-badge">{rule.jurisdiction}</span>
                      </div>
                      <h3 style={{ margin: '0.2rem 0' }}>{rule.title}</h3>
                      <p className="chs-cem-muted" style={{ margin: 0 }}>
                        {rule.summary}
                      </p>
                      <p style={{ margin: 0, fontSize: '0.84rem' }}>
                        <strong>Authority:</strong> {rule.authorityName}
                      </p>
                      <p style={{ margin: 0, fontSize: '0.84rem' }}>
                        <strong>Last Reviewed:</strong> {rule.lastReviewedAt || 'Unknown'} ·{' '}
                        <strong>Review Due:</strong> {rule.reviewDueDate || 'Confirm locally'}
                      </p>
                      <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                        <strong>Confirmation Note:</strong> {rule.confirmationNote}
                      </p>
                      <a className="chs-cem-link" href={rule.sourceUrl} target="_blank" rel="noreferrer">
                        Source Documentation <ExternalLink size={13} />
                      </a>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 2: Separated Issue Tracks & Upload-Free Checklists */}
        {activeTab === 'workflows' && (
          <section id="panel-workflows" role="tabpanel" aria-labelledby="tab-workflows">
            <div className="chs-cem-panel">
              <h2>2. Separate Issue Track &amp; Source-Backed Steps</h2>
              <p className="chs-cem-muted">
                Choose exactly one issue category so plot-record enquiries, maintenance complaints, access concerns, and fee disputes remain cleanly separated with dedicated official steps and review dates.
              </p>

              <div className="chs-cem-track-grid" role="group" aria-label="Select cemetery issue track">
                {ISSUE_TRACKS.map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    className="chs-cem-track-btn"
                    aria-pressed={trackId === tr.id}
                    data-testid={`chs-cem-track-${tr.id}`}
                    onClick={() => {
                      setTrackId(tr.id);
                      setReviewedConfirmed(false);
                      setLiveMessage(`Selected ${tr.label} workflow.`);
                    }}
                  >
                    <strong>{tr.label}</strong>
                    <span className="chs-cem-muted" style={{ fontSize: '0.82rem' }}>
                      {tr.checklistFocus}
                    </span>
                    <span style={{ fontSize: '0.76rem' }}>
                      Reviewed: {tr.reviewDate} · Due: {tr.reviewDueDate}
                    </span>
                  </button>
                ))}
              </div>

              <div className="chs-cem-card chs-cem-card-highlight" style={{ marginBottom: '1rem' }}>
                <div className="chs-cem-badge-row">
                  <ClipboardCheck size={16} />
                  <strong>{evaluation.track.label}</strong>
                  <span className="chs-cem-badge">Track Review Date: {evaluation.track.reviewDate}</span>
                  <span className="chs-cem-badge">Next Review Due: {evaluation.track.reviewDueDate}</span>
                </div>
                <p style={{ margin: 0 }}>{evaluation.track.description}</p>
                <p className="chs-cem-muted" style={{ margin: 0 }}>
                  <strong>Boundary Guarantee:</strong> {evaluation.track.nonTitleGuarantee}
                </p>
              </div>

              <h3>Source-Backed Process Steps</h3>
              <ol className="chs-cem-step-list">
                {evaluation.track.steps.map((step) => (
                  <li key={step.id} className="chs-cem-step-item">
                    <div className="chs-cem-badge-row" style={{ marginBottom: '0.35rem' }}>
                      <span className="chs-cem-badge">Step {step.step}</span>
                      {renderBindingBadge(step.bindingNature)}
                      {renderFreshnessBadge(step.freshness)}
                      <span className="chs-cem-badge">Reviewed: {step.lastReviewedAt}</span>
                      <span className="chs-cem-badge">Due: {step.reviewDueDate}</span>
                    </div>
                    <strong style={{ display: 'block', marginBottom: '0.25rem' }}>{step.title}</strong>
                    <p className="chs-cem-muted" style={{ margin: '0 0 0.35rem' }}>
                      {step.detail}
                    </p>
                    <a className="chs-cem-link" href={step.sourceUrl} target="_blank" rel="noreferrer">
                      {step.sourceName} <ExternalLink size={13} />
                    </a>
                  </li>
                ))}
              </ol>
            </div>

            {/* Upload-free Checklist */}
            <div className="chs-cem-panel">
              <h2>Upload-Free Checklist: Receipts, Correspondence &amp; Reference Numbers</h2>
              <p className="chs-cem-muted">
                Record what you already hold without uploading files or scans. Keep notes strictly free of deceased-person names, cause of death, family names, phone numbers, Aadhaar, PAN, or exact grave GPS coordinates.
              </p>

              <div className="chs-cem-field" style={{ marginBottom: '1rem' }}>
                <label htmlFor="cem-zone-label">Public Cemetery / Ward Section Label (Non-PII)</label>
                <input
                  id="cem-zone-label"
                  type="text"
                  className="chs-cem-input"
                  value={cemeteryZoneLabel}
                  placeholder="e.g., Ward 14 North Municipal Cemetery Section B (no deceased or family names)"
                  onChange={(e) => {
                    setCemeteryZoneLabel(e.target.value);
                    setReviewedConfirmed(false);
                  }}
                />
              </div>

              <div className="chs-cem-stat-row">
                <div className="chs-cem-stat">
                  <span className="chs-cem-stat-value">
                    {evaluation.checklist.heldCount}/{evaluation.checklist.totalApplicable}
                  </span>
                  <span className="chs-cem-stat-label">
                    Held ({evaluation.checklist.readinessPercent}%) · Uploads Required: 0
                  </span>
                </div>
                {evaluation.checklist.byType.map((bt) => (
                  <div key={bt.type} className="chs-cem-stat">
                    <span className="chs-cem-stat-value">
                      {bt.held}/{bt.total}
                    </span>
                    <span className="chs-cem-stat-label">{bt.label}</span>
                  </div>
                ))}
              </div>

              <div className="chs-cem-grid-2">
                {evaluation.checklist.items.map((item) => {
                  const typeLabel =
                    CHECKLIST_ITEM_TYPES.find((tDef) => tDef.id === item.itemType)?.label || item.itemType;
                  return (
                    <article key={item.id} className="chs-cem-card">
                      <div className="chs-cem-badge-row">
                        <span className="chs-cem-badge chs-cem-badge-note">{typeLabel}</span>
                        <span className="chs-cem-badge">No Upload Required</span>
                      </div>
                      <strong>{item.label}</strong>
                      <p className="chs-cem-muted" style={{ margin: 0 }}>
                        {item.guidance}
                      </p>
                      <p style={{ margin: 0, fontSize: '0.8rem', color: '#fbbf24' }}>
                        Privacy guard: {item.privacyGuardHint}
                      </p>
                      <div className="chs-cem-grid">
                        <div className="chs-cem-field">
                          <label htmlFor={`chk-status-${item.id}`}>Status</label>
                          <select
                            id={`chk-status-${item.id}`}
                            className="chs-cem-select"
                            value={item.status}
                            onChange={(e) => handleChecklistChange(item.id, { status: e.target.value })}
                          >
                            {CHECKLIST_ITEM_STATES.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="chs-cem-field">
                          <label htmlFor={`chk-ref-${item.id}`}>Masked Reference Suffix</label>
                          <input
                            id={`chk-ref-${item.id}`}
                            type="text"
                            className="chs-cem-input"
                            value={item.referenceSuffix}
                            placeholder="e.g., REC-4812"
                            onChange={(e) =>
                              handleChecklistChange(item.id, { referenceSuffix: e.target.value })
                            }
                          />
                        </div>
                        <div className="chs-cem-field">
                          <label htmlFor={`chk-date-${item.id}`}>Date (YYYY-MM-DD)</label>
                          <input
                            id={`chk-date-${item.id}`}
                            type="text"
                            className="chs-cem-input"
                            value={item.noteDate}
                            placeholder="2026-12-10"
                            onChange={(e) => handleChecklistChange(item.id, { noteDate: e.target.value })}
                          />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: Authority Handoffs & User-Entered Response Milestones */}
        {activeTab === 'handoffs' && (
          <section id="panel-handoffs" role="tabpanel" aria-labelledby="tab-handoffs">
            <div className="chs-cem-panel">
              <h2>3. Authority Handoffs &amp; Response Milestone Tracker</h2>
              <p className="chs-cem-muted">
                Track every office handoff and user-entered response milestone across Cemetery Caretaker, Municipal Health/Engineering, Revenue/Land Records, Waqf Board, or Appellate Grievance desks.
              </p>

              <div className="chs-cem-stat-row">
                <div className="chs-cem-stat">
                  <span className="chs-cem-stat-value">{evaluation.handoffTimeline.totalMilestones}</span>
                  <span className="chs-cem-stat-label">Logged Milestones</span>
                </div>
                <div className="chs-cem-stat">
                  <span className="chs-cem-stat-value">{evaluation.handoffTimeline.handoffCount}</span>
                  <span className="chs-cem-stat-label">Authority Handoffs</span>
                </div>
                <div className="chs-cem-stat">
                  <span className="chs-cem-stat-value">{evaluation.handoffTimeline.responseCount}</span>
                  <span className="chs-cem-stat-label">Responses Received</span>
                </div>
                <div className="chs-cem-stat">
                  <span className="chs-cem-stat-value" style={{ fontSize: '1rem' }}>
                    {evaluation.handoffTimeline.currentCustodian}
                  </span>
                  <span className="chs-cem-stat-label">Current Recorded Custodian</span>
                </div>
              </div>

              {evaluation.handoffTimeline.responseWindowExceeded && (
                <div className="chs-cem-banner chs-cem-banner-warning">
                  <span>
                    <AlertTriangle size={16} style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
                    Latest milestone is {evaluation.handoffTimeline.daysSinceLastUpdate} days old (past typical{' '}
                    {evaluation.handoffTimeline.expectedResponseDays}-day window). Route to official written confirmation or appellate grievance portal.
                  </span>
                </div>
              )}

              <form onSubmit={handleAddMilestone} className="chs-cem-card" style={{ marginBottom: '1rem' }}>
                <h3 style={{ margin: 0 }}>Log Handoff or Response Milestone (Non-PII)</h3>
                <div className="chs-cem-grid">
                  <div className="chs-cem-field">
                    <label htmlFor="ms-stage">Milestone Stage</label>
                    <select
                      id="ms-stage"
                      className="chs-cem-select"
                      value={msStageId}
                      onChange={(e) => setMsStageId(e.target.value)}
                    >
                      {HANDOFF_MILESTONE_STAGES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-cem-field">
                    <label htmlFor="ms-status">Milestone Status</label>
                    <select
                      id="ms-status"
                      className="chs-cem-select"
                      value={msStatus}
                      onChange={(e) => setMsStatus(e.target.value)}
                    >
                      {MILESTONE_STATUSES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-cem-field">
                    <label htmlFor="ms-date">Date (YYYY-MM-DD)</label>
                    <input
                      id="ms-date"
                      type="text"
                      className="chs-cem-input"
                      value={msDate}
                      onChange={(e) => setMsDate(e.target.value)}
                    />
                  </div>
                  <div className="chs-cem-field">
                    <label htmlFor="ms-from">From Authority / Desk</label>
                    <input
                      id="ms-from"
                      type="text"
                      className="chs-cem-input"
                      value={msFromAuthority}
                      onChange={(e) => setMsFromAuthority(e.target.value)}
                    />
                  </div>
                  <div className="chs-cem-field">
                    <label htmlFor="ms-to">To Receiving Authority / Wing</label>
                    <input
                      id="ms-to"
                      type="text"
                      className="chs-cem-input"
                      value={msToAuthority}
                      placeholder={
                        evaluation.authorityResolution.primaryManagingAuthority?.shortName ||
                        'e.g., Zonal Health / Tehsildar'
                      }
                      onChange={(e) => setMsToAuthority(e.target.value)}
                    />
                  </div>
                  <div className="chs-cem-field">
                    <label htmlFor="ms-ref">Masked Docket / Inward Suffix</label>
                    <input
                      id="ms-ref"
                      type="text"
                      className="chs-cem-input"
                      value={msRefSuffix}
                      placeholder="e.g., INW-2210"
                      onChange={(e) => setMsRefSuffix(e.target.value)}
                    />
                  </div>
                </div>
                <div className="chs-cem-field">
                  <label htmlFor="ms-summary">Non-PII Response / Handoff Summary</label>
                  <textarea
                    id="ms-summary"
                    className="chs-cem-textarea"
                    value={msSummary}
                    placeholder="Factual note (e.g., Matter transferred from Burial Wing to Revenue Desk for khasra check). Do not enter names or phone numbers."
                    onChange={(e) => setMsSummary(e.target.value)}
                  />
                </div>
                {msFeedback && (
                  <p
                    role="status"
                    style={{
                      margin: 0,
                      color: msFeedback.type === 'error' ? '#fca5a5' : '#34d399',
                      fontWeight: 600,
                    }}
                  >
                    {msFeedback.message}
                  </p>
                )}
                <div>
                  <button type="submit" className="chs-cem-btn chs-cem-btn-primary">
                    Log Milestone
                  </button>
                </div>
              </form>

              <h3>Recorded Timeline</h3>
              {evaluation.handoffTimeline.milestones.length === 0 ? (
                <p className="chs-cem-muted">No milestones logged yet. Add your first inward submission or authority handoff above.</p>
              ) : (
                <ol className="chs-cem-step-list" data-testid="chs-cem-milestone-list">
                  {evaluation.handoffTimeline.milestones.map((m) => (
                    <li key={m.id} className="chs-cem-step-item">
                      <div className="chs-cem-badge-row" style={{ marginBottom: '0.35rem' }}>
                        <span className="chs-cem-badge">{m.date}</span>
                        <span className="chs-cem-badge chs-cem-badge-note">{m.stageId}</span>
                        <span className="chs-cem-badge">{m.status}</span>
                        {m.referenceSuffix && <span className="chs-cem-badge">Ref: {m.referenceSuffix}</span>}
                      </div>
                      <strong>
                        {m.fromAuthority} → {m.toAuthority}
                      </strong>
                      <p className="chs-cem-muted" style={{ margin: '0.25rem 0 0.5rem' }}>
                        {m.summary}
                      </p>
                      <div className="chs-cem-toolbar-group">
                        <label htmlFor={`ms-upd-${m.id}`} className="chs-cem-sr-only">
                          Update status for milestone {m.id}
                        </label>
                        <select
                          id={`ms-upd-${m.id}`}
                          className="chs-cem-select"
                          style={{ width: 'auto' }}
                          value={m.status}
                          onChange={(e) => handleUpdateMilestoneStatus(m.id, e.target.value)}
                        >
                          {MILESTONE_STATUSES.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="chs-cem-btn chs-cem-btn-danger"
                          onClick={() => handleDeleteMilestone(m.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>
        )}

        {/* TAB 4: Summary, Privacy Gate, Rule Proposal & Glossary */}
        {activeTab === 'summary' && (
          <section id="panel-summary" role="tabpanel" aria-labelledby="tab-summary">
            <div className="chs-cem-panel">
              <h2>4. Editable Evidence Summary &amp; Privacy/Title Review Gate</h2>
              <p className="chs-cem-muted">
                Review and edit your structured packet before copying or printing. Civic Help Setu never submits requests directly to an authority and does not claim ownership or validate plot title.
              </p>

              <div className="chs-cem-field" style={{ marginBottom: '0.75rem' }}>
                <label htmlFor="cem-summary-editor">Editable Non-PII Summary Packet</label>
                <textarea
                  id="cem-summary-editor"
                  className="chs-cem-textarea"
                  style={{ minHeight: '220px' }}
                  value={activeSummaryText}
                  onChange={(e) => {
                    setSummaryDraft(e.target.value);
                    setReviewedConfirmed(false);
                  }}
                />
              </div>

              {hasForbiddenCemeteryPII(activeSummaryText) && (
                <div className="chs-cem-banner chs-cem-banner-danger" role="alert">
                  <span>
                    Personal, family, or deceased-person identifiers detected in summary text. Remove them before copying or printing.
                  </span>
                </div>
              )}

              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.5rem',
                  minHeight: '44px',
                  marginBottom: '0.75rem',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={reviewedConfirmed}
                  data-testid="chs-cem-review-confirm"
                  onChange={(e) => setReviewedConfirmed(e.target.checked)}
                />
                <span>
                  I confirm this summary contains zero family or deceased-person personal identifiers and acknowledge that this tool does not claim ownership or validate plot title.
                </span>
              </label>

              <div className="chs-cem-toolbar-group" style={{ marginBottom: '0.75rem' }}>
                <button
                  type="button"
                  className="chs-cem-btn chs-cem-btn-primary"
                  disabled={!reviewedConfirmed || hasForbiddenCemeteryPII(activeSummaryText)}
                  onClick={handleCopySummary}
                >
                  <Copy size={15} /> Copy Reviewed Summary
                </button>
                <button
                  type="button"
                  className="chs-cem-btn"
                  disabled={!reviewedConfirmed || hasForbiddenCemeteryPII(activeSummaryText)}
                  onClick={handlePrintSummary}
                >
                  <Printer size={15} /> Print Summary
                </button>
                <button
                  type="button"
                  className="chs-cem-btn"
                  onClick={() => {
                    setSummaryDraft('');
                    setReviewedConfirmed(false);
                  }}
                >
                  Regenerate From Inputs
                </button>
              </div>

              {shareFeedback && (
                <p
                  role="status"
                  style={{
                    margin: 0,
                    color: shareFeedback.type === 'error' ? '#fca5a5' : '#34d399',
                    fontWeight: 600,
                  }}
                >
                  {shareFeedback.message}
                </p>
              )}
            </div>

            {/* Public Rule Proposal (Strictly PII-Free) */}
            <div className="chs-cem-panel">
              <h2>Propose a Published Local Cemetery Rule (PII-Free, Queued for Review)</h2>
              <form onSubmit={handlePublicProposalSubmit} className="chs-cem-grid">
                <div className="chs-cem-field">
                  <label htmlFor="prop-title">Rule / Circular Title</label>
                  <input
                    id="prop-title"
                    type="text"
                    className="chs-cem-input"
                    value={propTitle}
                    onChange={(e) => setPropTitle(e.target.value)}
                  />
                </div>
                <div className="chs-cem-field">
                  <label htmlFor="prop-jur">Jurisdiction</label>
                  <input
                    id="prop-jur"
                    type="text"
                    className="chs-cem-input"
                    value={propJurisdiction}
                    onChange={(e) => setPropJurisdiction(e.target.value)}
                  />
                </div>
                <div className="chs-cem-field">
                  <label htmlFor="prop-url">Official HTTPS Source URL</label>
                  <input
                    id="prop-url"
                    type="url"
                    className="chs-cem-input"
                    value={propSourceUrl}
                    placeholder="https://example.gov.in/cemetery-rules"
                    onChange={(e) => setPropSourceUrl(e.target.value)}
                  />
                </div>
                <div className="chs-cem-field" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="prop-summary">Rule Summary (No Family or Deceased PII)</label>
                  <textarea
                    id="prop-summary"
                    className="chs-cem-textarea"
                    value={propSummary}
                    onChange={(e) => setPropSummary(e.target.value)}
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <button type="submit" className="chs-cem-btn">
                    Submit Local Rule for Verification
                  </button>
                  {propFeedback && (
                    <p
                      role="status"
                      style={{
                        marginTop: '0.5rem',
                        color: propFeedback.type === 'error' ? '#fca5a5' : '#34d399',
                        fontWeight: 600,
                      }}
                    >
                      {propFeedback.message}
                    </p>
                  )}
                </div>
              </form>
            </div>

            {/* Reviewer / Admin Moderation Queue */}
            {isReviewerOrAdmin && (
              <div className="chs-cem-panel" data-testid="chs-cem-moderation-panel">
                <h2>Reviewer / Admin Source Moderation Queue ({submissions.length} Flags)</h2>
                <form onSubmit={handleModerate} className="chs-cem-grid">
                  <div className="chs-cem-field">
                    <label htmlFor="mod-target">Source Record</label>
                    <select
                      id="mod-target"
                      className="chs-cem-select"
                      value={modTargetId}
                      onChange={(e) => setModTargetId(e.target.value)}
                    >
                      {sources.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.id} ({s.reviewStatus})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-cem-field">
                    <label htmlFor="mod-decision">Decision</label>
                    <select
                      id="mod-decision"
                      className="chs-cem-select"
                      value={modDecision}
                      onChange={(e) => setModDecision(e.target.value)}
                    >
                      {Object.values(SOURCE_REVIEW_STATES).map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-cem-field">
                    <label htmlFor="mod-reason">Moderation Reason (&gt;= 5 chars)</label>
                    <input
                      id="mod-reason"
                      type="text"
                      className="chs-cem-input"
                      value={modReason}
                      onChange={(e) => setModReason(e.target.value)}
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <button type="submit" className="chs-cem-btn chs-cem-btn-primary">
                      Apply Moderation Decision
                    </button>
                    {modFeedback && (
                      <p role="status" style={{ marginTop: '0.5rem', fontWeight: 600 }}>
                        {modFeedback.message}
                      </p>
                    )}
                    {auditEntries.length > 0 && (
                      <p className="chs-cem-muted" style={{ marginTop: '0.5rem' }}>
                        <CheckCircle2 size={14} style={{ verticalAlign: 'text-bottom', marginRight: '0.25rem' }} />
                        Hash-chained audit entries recorded: {auditEntries.length}
                      </p>
                    )}
                  </div>
                </form>
              </div>
            )}

            {/* Plain-Language Glossary */}
            <div className="chs-cem-panel">
              <h2>Plain-Language Cemetery Records &amp; Governance Glossary</h2>
              <div className="chs-cem-grid">
                {CEMETERY_GLOSSARY_TERMS.map((item) => (
                  <article key={item.id} className="chs-cem-card">
                    <strong>{item.term}</strong>
                    <p className="chs-cem-muted" style={{ margin: 0 }}>
                      {item.plainMeaning}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
