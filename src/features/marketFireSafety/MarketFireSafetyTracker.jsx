import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Flag,
  Landmark,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { LanguageContext } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import { getServiceFallbackStatus } from '../../utils/translationCoverage';
import {
  APPEAL_TARGETS,
  APPEAL_TARGET_LABELS,
  AUTHORITY_LEVELS,
  CORRECTIVE_FOLLOWUP_LABELS,
  CORRECTIVE_FOLLOWUP_STATUSES,
  CORRECTION_REASONS,
  CORRECTION_REASON_LABELS,
  EXIT_CONDITION_OPTIONS,
  EXTINGUISHER_ACCESS_OPTIONS,
  HAZARD_CATEGORIES,
  HAZARD_CATEGORY_LABELS,
  MARKET_FIRE_GLOSSARY,
  MARKET_TYPES,
  MARKET_TYPE_LABELS,
  PRIVACY_AND_BOUNDARY_NOTICES,
  RECORD_CATEGORIES,
  RECORD_CATEGORY_LABELS,
  RECORD_TIERS,
  RECORD_TIER_LABELS,
  SORT_OPTIONS,
  SORT_OPTION_LABELS,
  SUBMISSION_KINDS,
  SUBMISSION_KIND_LABELS,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_LABELS,
  WIRING_CONDITION_OPTIONS,
  WORKFLOW_STAGES,
  WORKFLOW_STAGE_LABELS,
} from '../../constants/marketFireSafety';
import {
  MARKET_FIRE_SOURCE_CATALOG,
  MARKET_FIRE_SUPPORTED_STATES,
} from '../../data/marketFireSafetyCatalog';
import { SYNTHETIC_MARKET_DISCLOSURES } from '../../data/marketFireSafetyFixtures';
import {
  buildMarketAggregateMetrics,
  generateMarketFireSummary,
  getMarketFireCatalog,
  mapMarketHazardToAuthorities,
  scanForMarketFireSensitiveInput,
  searchMarketFireRecords,
} from '../../services/marketFireSafetyEngine';
import {
  buildMarketJsonExport,
  clearPrivateMarketDraft,
  loadPrivateMarketDraft,
  parseMarketChecklistImport,
  revokeEvidencePreviewUrls,
  savePrivateMarketDraft,
  triggerSafeDownload,
  validateAndPrepareMarketEvidenceFile,
} from '../../services/marketFireSafetyEvidenceService';
import {
  fetchMarketFireCatalog,
  submitMarketFireCorrection,
} from '../../services/marketFireSafetyClient';
import { safeHttpUrl } from '../../utils/safeContent';
import MarketFireSafetyChecklist from './MarketFireSafetyChecklist';
import MarketSourceReviewQueue from './MarketSourceReviewQueue';
import './marketFireSafety.css';

const TABS = [
  { id: 'report', key: 'marketFireSafety.tabs.report', fallback: '1. Hazard Report & Authority Map' },
  { id: 'disclosures', key: 'marketFireSafety.tabs.disclosures', fallback: '2. Inspection Disclosures & Appeals' },
  { id: 'evidence', key: 'marketFireSafety.tabs.evidence', fallback: '3. Private Evidence & Checklist' },
  { id: 'summary', key: 'marketFireSafety.tabs.summary', fallback: '4. Editable Summary & Export' },
];

const STATE_OPTIONS = [...MARKET_FIRE_SUPPORTED_STATES, 'Other / Unlisted State or UT'];

const INITIAL_FORM = {
  state: 'Delhi',
  marketType: 'not_selected',
  hazardCategory: 'not_selected',
  marketLabel: '',
  localityZone: '',
  exitCondition: 'Not checked',
  wiringCondition: 'Not checked',
  extinguisherAccess: 'Not checked',
  followupStatus: 'observed_unverified',
  observationDate: '',
  followupDate: '',
  userNotes: '',
};

const INITIAL_FILTERS = {
  query: '',
  state: '',
  authorityLevel: '',
  category: '',
  hazardScope: '',
  workflowStage: '',
  recordTier: '',
  verificationStatus: '',
  freshnessState: '',
  sortBy: 'relevance',
};

export default function MarketFireSafetyTracker(props) {
  const auth = useOptionalAuth();
  const userId = auth?.user?.id || null;
  return <MarketFireSafetyWorkspace key={userId || 'guest'} userId={userId} {...props} />;
}

function MarketFireSafetyWorkspace({
  userId,
  initialTab = 'report',
  skipLiveFetch = false,
  initialRecords = null,
}) {
  const langCtx = useContext(LanguageContext);
  const t = useCallback(
    (key, fallback) => (langCtx?.t ? langCtx.t(key, fallback) : fallback),
    [langCtx]
  );
  const fallbackStatus = useMemo(
    () => getServiceFallbackStatus(langCtx?.language || 'en'),
    [langCtx?.language]
  );

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [lowBandwidth, setLowBandwidth] = useState(() =>
    typeof navigator !== 'undefined' ? Boolean(navigator.connection?.saveData) : false
  );
  const [plainMode, setPlainMode] = useState(() => Boolean(langCtx?.isPlainLanguage));

  const initialSaved = useMemo(() => loadPrivateMarketDraft(userId), [userId]);

  const [activeTab, setActiveTab] = useState(initialTab);
  const tabRefs = useRef([]);
  const evidenceRef = useRef([]);

  const [catalogRecords, setCatalogRecords] = useState(() =>
    initialRecords || getMarketFireCatalog({ records: MARKET_FIRE_SOURCE_CATALOG })
  );
  const [catalogLoadState, setCatalogLoadState] = useState(
    skipLiveFetch ? 'partial_offline' : !isOnline ? 'partial_offline' : 'loading'
  );
  const [catalogNotice, setCatalogNotice] = useState(() =>
    !isOnline
      ? 'Offline mode: showing bundled authoritative fire & electrical disclosures. Live review updates are unavailable.'
      : ''
  );

  const [storageConsent, setStorageConsent] = useState(
    () => Boolean(initialSaved?.consentGranted)
  );
  const [form, setForm] = useState(() => ({
    ...INITIAL_FORM,
    ...(initialSaved?.draft?.form || {}),
  }));
  const [checkedIds, setCheckedIds] = useState(() => initialSaved?.draft?.checkedIds || {});
  const [timelineEntries, setTimelineEntries] = useState(
    () => initialSaved?.draft?.timelineEntries || []
  );
  const [evidenceItems, setEvidenceItems] = useState(
    () => initialSaved?.draft?.evidenceItems || []
  );
  const [customSummary, setCustomSummary] = useState(
    () => initialSaved?.draft?.customSummary || ''
  );
  const [summaryEdited, setSummaryEdited] = useState(false);
  const [summaryConfirmed, setSummaryConfirmed] = useState(false);

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [evidenceError, setEvidenceError] = useState('');
  const [draftFeedback, setDraftFeedback] = useState('');
  const [announcement, setAnnouncement] = useState('');

  // Public correction & classification appeal form state
  const [submissionKind, setSubmissionKind] = useState('source_correction');
  const [appealTarget, setAppealTarget] = useState('authority_mapping');
  const [corrRecordId, setCorrRecordId] = useState(
    MARKET_FIRE_SOURCE_CATALOG[0]?.id || 'MFS-IN-NBC4-001'
  );
  const [corrReason, setCorrReason] = useState(CORRECTION_REASONS[0]);
  const [corrSuggestedUrl, setCorrSuggestedUrl] = useState('');
  const [corrNote, setCorrNote] = useState('');
  const [corrResult, setCorrResult] = useState(null);
  const [corrError, setCorrError] = useState('');
  const [corrSubmitting, setCorrSubmitting] = useState(false);

  const syncCatalog = useCallback(async ({ isInitial = false } = {}) => {
    if (skipLiveFetch || initialRecords) {
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOnline(false);
      setCatalogLoadState('partial_offline');
      setCatalogNotice('Offline mode: bundled authoritative sources remain available locally.');
      return;
    }
    if (!isInitial) {
      setCatalogLoadState('loading');
      setCatalogNotice('');
    }
    try {
      const data = await fetchMarketFireCatalog();
      if (Array.isArray(data?.items)) {
        setCatalogRecords(data.items);
      }
      if (data?.liveReviewStatus === 'connected') {
        setCatalogLoadState('ready');
      } else {
        setCatalogLoadState('partial_offline');
        setCatalogNotice(
          'Live review sync is unavailable; displaying bundled verified market fire-safety catalog.'
        );
      }
    } catch (err) {
      setCatalogLoadState('error');
      setCatalogNotice(
        `${err?.message || 'Unable to sync live disclosures'}. Bundled authoritative references remain active below.`
      );
    }
  }, [skipLiveFetch, initialRecords]);

  useEffect(() => {
    if (skipLiveFetch || initialRecords) return undefined;
    let active = true;
    (async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (!active) return;
        setIsOnline(false);
        setCatalogLoadState('partial_offline');
        setCatalogNotice('Offline mode: bundled authoritative sources remain available locally.');
        return;
      }
      try {
        const data = await fetchMarketFireCatalog();
        if (!active) return;
        if (Array.isArray(data?.items)) {
          setCatalogRecords(data.items);
        }
        if (data?.liveReviewStatus === 'connected') {
          setCatalogLoadState('ready');
        } else {
          setCatalogLoadState('partial_offline');
          setCatalogNotice(
            'Live review sync is unavailable; displaying bundled verified market fire-safety catalog.'
          );
        }
      } catch (err) {
        if (!active) return;
        setCatalogLoadState('error');
        setCatalogNotice(
          `${err?.message || 'Unable to sync live disclosures'}. Bundled authoritative references remain active below.`
        );
      }
    })();
    return () => {
      active = false;
    };
  }, [skipLiveFetch, initialRecords]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => {
      setIsOnline(true);
      setAnnouncement('Network connection restored.');
    };
    const onOffline = () => {
      setIsOnline(false);
      setCatalogLoadState('partial_offline');
      setCatalogNotice('Offline mode: showing bundled authoritative market fire disclosures.');
      setAnnouncement('You appear offline. Bundled guidance and local checklists remain usable.');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    evidenceRef.current = evidenceItems;
  }, [evidenceItems]);

  useEffect(() => () => revokeEvidencePreviewUrls(evidenceRef.current), []);

  const authorityPlan = useMemo(
    () =>
      mapMarketHazardToAuthorities(
        {
          state: form.state,
          marketType: form.marketType,
          hazardCategory: form.hazardCategory,
        },
        catalogRecords
      ),
    [form.state, form.marketType, form.hazardCategory, catalogRecords]
  );

  const searchOutcome = useMemo(
    () => searchMarketFireRecords(catalogRecords, filters),
    [catalogRecords, filters]
  );

  const aggregateMetrics = useMemo(
    () => buildMarketAggregateMetrics(catalogRecords, SYNTHETIC_MARKET_DISCLOSURES),
    [catalogRecords]
  );

  const generatedSummary = useMemo(
    () =>
      generateMarketFireSummary({
        form,
        checkedIds,
        checklistItems: [
          { id: 'chk-exit-clearance', label: 'Exits, staircases & market aisles checked' },
          { id: 'chk-electrical-wiring', label: 'Overhead wiring & distribution panels checked' },
          { id: 'chk-extinguisher-access', label: 'Extinguisher visibility & gauge checked' },
          { id: 'chk-hydrant-water', label: 'Hydrant/hose access & fire-tender lane checked' },
          { id: 'chk-disclosures-verified', label: 'Published NOC & trade-licence disclosures compared' },
          { id: 'chk-corrective-log', label: 'Corrective-action timeline & re-inspection tracked' },
        ],
        evidenceItems,
        timelineEntries,
        catalogRecords,
      }),
    [form, checkedIds, evidenceItems, timelineEntries, catalogRecords]
  );

  const activeSummaryText = summaryEdited ? customSummary : generatedSummary.text;

  const livePiiWarning = useMemo(() => {
    const check = scanForMarketFireSensitiveInput(
      `${form.marketLabel} ${form.localityZone} ${form.userNotes}`
    );
    return check.hasSensitive
      ? `Blocked sensitive pattern detected (${check.hits.map((h) => h.label).join(', ')}). Remove before saving or exporting.`
      : '';
  }, [form.marketLabel, form.localityZone, form.userNotes]);

  const handleTabKeyDown = (index, e) => {
    let nextIdx;
    if (e.key === 'ArrowRight') nextIdx = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TABS.length - 1;
    else return;
    e.preventDefault();
    setActiveTab(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
    setAnnouncement(`Switched to ${t(TABS[nextIdx].key, TABS[nextIdx].fallback)}`);
  };

  const handleFormChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSummaryConfirmed(false);
  };

  const handleSaveDraft = () => {
    setDraftFeedback('');
    const res = savePrivateMarketDraft(
      {
        form,
        checkedIds,
        timelineEntries,
        evidenceItems,
        customSummary: summaryEdited ? customSummary : '',
      },
      { userId, consentGranted: storageConsent }
    );
    if (!res.ok) {
      setDraftFeedback(res.error);
      setAnnouncement(res.error);
      return;
    }
    const msg = 'Private observation draft saved locally on this device.';
    setDraftFeedback(msg);
    setAnnouncement(msg);
  };

  const handleClearDraft = () => {
    clearPrivateMarketDraft(userId);
    revokeEvidencePreviewUrls(evidenceItems);
    setForm(INITIAL_FORM);
    setCheckedIds({});
    setTimelineEntries([]);
    setEvidenceItems([]);
    setCustomSummary('');
    setSummaryEdited(false);
    setSummaryConfirmed(false);
    const msg = 'Cleared local draft for the current user scope.';
    setDraftFeedback(msg);
    setAnnouncement(msg);
  };

  const handleEvidenceUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setEvidenceError('');
    if (!file) return;
    const res = await validateAndPrepareMarketEvidenceFile(file, {
      existingCount: evidenceItems.length,
    });
    if (!res.ok) {
      setEvidenceError(res.error);
      setAnnouncement(res.error);
      return;
    }
    setEvidenceItems((prev) => [...prev, res.item]);
    setSummaryConfirmed(false);
    setAnnouncement(
      `Prepared local evidence "${res.item.fileName}". ${res.item.metadataStripped ? 'EXIF metadata stripped.' : 'Review manual redaction note.'}`
    );
  };

  const handleRemoveEvidence = (id) => {
    setEvidenceItems((prev) => {
      const target = prev.find((x) => x.id === id);
      if (target) revokeEvidencePreviewUrls([target]);
      return prev.filter((x) => x.id !== id);
    });
    setSummaryConfirmed(false);
  };

  const handleAddTimelineEntry = ({ date, status, note }) => {
    const textCheck = scanForMarketFireSensitiveInput(note);
    if (textCheck.hasSensitive) {
      return {
        ok: false,
        error: `Remove sensitive identifiers before adding timeline entry (${textCheck.hits.map((h) => h.label).join(', ')}).`,
      };
    }
    const entry = {
      id: `tl-${Date.now()}-${timelineEntries.length + 1}`,
      date,
      status,
      note,
    };
    setTimelineEntries((prev) => [...prev, entry]);
    setForm((prev) => ({ ...prev, followupStatus: status }));
    setSummaryConfirmed(false);
    setAnnouncement(`Added timeline milestone for ${date}.`);
    return { ok: true };
  };

  const handleRemoveTimelineEntry = (id) => {
    setTimelineEntries((prev) => prev.filter((x) => x.id !== id));
    setSummaryConfirmed(false);
  };

  const handleExportJson = () => {
    const json = buildMarketJsonExport({
      form,
      checkedIds,
      timelineEntries,
      evidenceItems,
      references: generatedSummary.references,
    });
    triggerSafeDownload(
      json,
      'market-fire-safety-checklist-backup.json',
      'application/json;charset=utf-8'
    );
    setAnnouncement('Downloaded JSON checklist backup.');
  };

  const handleImportJson = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setDraftFeedback('');
    if (!file) return;
    const res = await parseMarketChecklistImport(file);
    if (!res.ok) {
      setDraftFeedback(res.error);
      setAnnouncement(res.error);
      return;
    }
    setForm((prev) => ({ ...prev, ...res.draft.form }));
    setCheckedIds(res.draft.checkedIds || {});
    setTimelineEntries(res.draft.timelineEntries || []);
    setSummaryEdited(false);
    setSummaryConfirmed(false);
    const msg = 'Restored checklist backup locally. Live authoritative references remain active.';
    setDraftFeedback(msg);
    setAnnouncement(msg);
  };

  const handleCopySummary = async () => {
    if (!summaryConfirmed) return;
    try {
      await navigator.clipboard?.writeText(activeSummaryText);
      setAnnouncement('Copied reviewed observation summary to clipboard.');
    } catch {
      setAnnouncement('Clipboard access unavailable; use Download Summary instead.');
    }
  };

  const handleDownloadSummary = () => {
    if (!summaryConfirmed) return;
    triggerSafeDownload(activeSummaryText, 'market-fire-safety-observation-summary.txt');
    setAnnouncement('Downloaded reviewed observation summary.');
  };

  const handleSubmitCorrection = async (e) => {
    e.preventDefault();
    setCorrError('');
    setCorrResult(null);
    setCorrSubmitting(true);
    try {
      const res = await submitMarketFireCorrection({
        submissionKind,
        appealTarget: submissionKind === 'classification_appeal' ? appealTarget : undefined,
        recordId:
          submissionKind === 'classification_appeal' ? 'MARKET-CLASSIFICATION' : corrRecordId,
        reason: corrReason,
        suggestedUrl: corrSuggestedUrl || undefined,
        note: corrNote,
      });
      setCorrResult(res);
      setCorrNote('');
      setCorrSuggestedUrl('');
      setAnnouncement(
        `Submitted request ${res.receiptCode || ''}. Marked pending maintainer review.`
      );
    } catch (err) {
      setCorrError(err?.message || 'Unable to submit correction or appeal.');
    } finally {
      setCorrSubmitting(false);
    }
  };

  const handleLoadDemoScenario = (demo) => {
    setForm((prev) => ({
      ...prev,
      state: demo.state,
      marketType: demo.marketType,
      hazardCategory: demo.hazardFlags?.[0] || 'blocked_exits',
      marketLabel: `${demo.marketName} [DEMO]`,
      localityZone: demo.locality,
      followupStatus: demo.disclosureStatus || 'observed_unverified',
      observationDate: demo.lastInspectionDate || '',
    }));
    setSummaryConfirmed(false);
    setAnnouncement(`Loaded demonstration scenario ${demo.id} into local form.`);
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setAnnouncement('Reset all inspection disclosure search filters.');
  };

  const channelLinks = useMemo(
    () =>
      catalogRecords.filter(
        (r) =>
          r.source?.url &&
          (r.jurisdiction?.state === form.state || r.jurisdiction?.state === 'All-India / Central')
      ),
    [catalogRecords, form.state]
  );

  return (
    <div className={`mfs-root ${lowBandwidth ? 'mfs-low-bandwidth' : ''}`}>
      <div className="mfs-top-nav">
        <div className="mfs-nav-links">
          <Link to="/services" className="mfs-back-link">
            ← {t('marketFireSafety.backServices', 'All Services')}
          </Link>
          <Link to="/services/fire-noc-guide" className="mfs-back-link">
            {t('marketFireSafety.fireNocGuideLink', 'Building Fire NOC Guide')}
          </Link>
        </div>

        <div className="mfs-mode-controls">
          <button
            type="button"
            className="mfs-toggle-pill"
            aria-pressed={plainMode}
            onClick={() => setPlainMode((v) => !v)}
          >
            {plainMode ? 'Plain-Language: ON' : 'Plain-Language Mode'}
          </button>
          <button
            type="button"
            className="mfs-toggle-pill"
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((v) => !v)}
          >
            {lowBandwidth ? 'Low-Bandwidth Mode: ON' : 'Low-Bandwidth Mode'}
          </button>
        </div>
      </div>

      <header className="mfs-hero">
        <p className="mfs-eyebrow">
          <Flame size={15} aria-hidden="true" />{' '}
          {t('marketFireSafety.eyebrow', 'Market Life-Safety & Corrective Action Transparency')}
          <span className="mfs-badge">
            {t('marketFireSafety.badge', 'No account required · Local-only evidence')}
          </span>
        </p>
        <h1>
          {t(
            'marketFireSafety.title',
            'Local Market Fire Safety Inspection & Corrective Action Transparency Tracker'
          )}
        </h1>
        <p className="mfs-subtitle">
          {plainMode
            ? t(
                'marketFireSafety.subtitlePlain',
                'Check fire inspection rules, spot missing or old records, report blocked market exits, unsafe wiring, or blocked fire extinguishers in your private log, and find the right municipal, fire, or electricity office without filing anything automatically.'
              )
            : t(
                'marketFireSafety.subtitle',
                'Surface verified fire and electrical inspection disclosures across local markets, distinguish statutory requirements from unverified community observations, document blocked exits, unsafe wiring, and extinguisher access privately, and track corrective-action follow-up.'
              )}
        </p>
      </header>

      <div className="mfs-emergency-banner" role="note" aria-label="Emergency life safety guidance">
        <AlertTriangle size={20} aria-hidden="true" />
        <div>
          <strong>Immediate Life-Safety Hazard? Call 112 or 101 Now.</strong>{' '}
          {PRIVACY_AND_BOUNDARY_NOTICES.emergencyCallout}
        </div>
      </div>

      {fallbackStatus.usesEnglishServiceFallback && (
        <div className="mfs-notice-banner" role="note">
          <strong>{PRIVACY_AND_BOUNDARY_NOTICES.translationNotice}</strong> (Interface coverage:{' '}
          {fallbackStatus.interfaceCoverage.percent}% · Official rules remain in verified source
          wording.)
        </div>
      )}

      <div className="mfs-metrics-grid" aria-label="Non-personal disclosure aggregate metrics">
        <div className="mfs-metric-card">
          <span className="mfs-metric-num">{aggregateMetrics.totalCatalogSources}</span>
          <span className="mfs-metric-label">Catalogued Statutory &amp; Disclosure Sources</span>
        </div>
        <div className="mfs-metric-card">
          <span className="mfs-metric-num">{aggregateMetrics.currentVerifiedCount}</span>
          <span className="mfs-metric-label">Fresh Verified Official Links</span>
        </div>
        <div className="mfs-metric-card">
          <span className="mfs-metric-num">{aggregateMetrics.staleCount}</span>
          <span className="mfs-metric-label">Stale / Unverified Warnings Flagged</span>
        </div>
        <div className="mfs-metric-card">
          <span className="mfs-metric-num">{aggregateMetrics.demoDisclosureCount}</span>
          <span className="mfs-metric-label">Synthetic Demo Scenarios (Zero PII)</span>
        </div>
      </div>

      <div className="mfs-sr-live" aria-live="polite" role="status">
        {announcement}
      </div>

      <div className="mfs-tablist" role="tablist" aria-label="Market fire safety tracker sections">
        {TABS.map((tab, idx) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`mfs-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`mfs-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className={`mfs-tab-btn ${selected ? 'mfs-tab-active' : ''}`}
              onClick={() => {
                setActiveTab(tab.id);
                setAnnouncement(`Opened ${t(tab.key, tab.fallback)}`);
              }}
              onKeyDown={(e) => handleTabKeyDown(idx, e)}
            >
              {t(tab.key, tab.fallback)}
            </button>
          );
        })}
      </div>

      {activeTab === 'report' && (
        <section
          id="mfs-panel-report"
          role="tabpanel"
          aria-labelledby="mfs-tab-report"
          className="mfs-panel"
        >
          <div className="mfs-boundary-box">
            <ShieldAlert size={18} aria-hidden="true" />
            <div>
              <strong>Unverified Observation Boundary:</strong>{' '}
              {PRIVACY_AND_BOUNDARY_NOTICES.unverifiedLabel} {PRIVACY_AND_BOUNDARY_NOTICES.zeroPii}
            </div>
          </div>

          <div className="mfs-card">
            <h2>Structured Market Hazard Observation &amp; Follow-Up Intake</h2>
            <p className="mfs-muted">
              Record non-personal observations about blocked exits, unsafe wiring, extinguisher
              access, and corrective-action follow-up.
            </p>

            {livePiiWarning && (
              <div className="mfs-error-banner" role="alert">
                {livePiiWarning}
              </div>
            )}

            <div className="mfs-form-grid">
              <div className="mfs-field">
                <label htmlFor="mfs-state">State / Union Territory</label>
                <select
                  id="mfs-state"
                  value={form.state}
                  onChange={(e) => handleFormChange('state', e.target.value)}
                >
                  {STATE_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-market-type">Market occupancy / structure</label>
                <select
                  id="mfs-market-type"
                  value={form.marketType}
                  onChange={(e) => handleFormChange('marketType', e.target.value)}
                >
                  {MARKET_TYPES.map((mt) => (
                    <option key={mt} value={mt}>
                      {MARKET_TYPE_LABELS[mt]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-hazard-cat">Primary hazard / follow-up category</label>
                <select
                  id="mfs-hazard-cat"
                  value={form.hazardCategory}
                  onChange={(e) => handleFormChange('hazardCategory', e.target.value)}
                >
                  {HAZARD_CATEGORIES.map((hz) => (
                    <option key={hz} value={hz}>
                      {HAZARD_CATEGORY_LABELS[hz]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-market-label">Market complex or wing name (no personal names)</label>
                <input
                  id="mfs-market-label"
                  type="text"
                  maxLength={120}
                  value={form.marketLabel}
                  onChange={(e) => handleFormChange('marketLabel', e.target.value)}
                  placeholder="e.g., Central Cloth Market Block B"
                />
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-locality">Ward / municipal zone / landmark</label>
                <input
                  id="mfs-locality"
                  type="text"
                  maxLength={120}
                  value={form.localityZone}
                  onChange={(e) => handleFormChange('localityZone', e.target.value)}
                  placeholder="e.g., Ward 14, Near Bus Stand Gate 2"
                />
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-exit-cond">Blocked exits &amp; aisle condition</label>
                <select
                  id="mfs-exit-cond"
                  value={form.exitCondition}
                  onChange={(e) => handleFormChange('exitCondition', e.target.value)}
                >
                  {EXIT_CONDITION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-wiring-cond">Unsafe wiring &amp; meter panel condition</label>
                <select
                  id="mfs-wiring-cond"
                  value={form.wiringCondition}
                  onChange={(e) => handleFormChange('wiringCondition', e.target.value)}
                >
                  {WIRING_CONDITION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-ext-access">Fire extinguisher &amp; hose access</label>
                <select
                  id="mfs-ext-access"
                  value={form.extinguisherAccess}
                  onChange={(e) => handleFormChange('extinguisherAccess', e.target.value)}
                >
                  {EXTINGUISHER_ACCESS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-followup-status">Corrective-action follow-up status</label>
                <select
                  id="mfs-followup-status"
                  value={form.followupStatus}
                  onChange={(e) => handleFormChange('followupStatus', e.target.value)}
                >
                  {CORRECTIVE_FOLLOWUP_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {CORRECTIVE_FOLLOWUP_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-obs-date">Observation / notice date</label>
                <input
                  id="mfs-obs-date"
                  type="date"
                  value={form.observationDate}
                  onChange={(e) => handleFormChange('observationDate', e.target.value)}
                />
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-follow-date">Target follow-up date</label>
                <input
                  id="mfs-follow-date"
                  type="date"
                  value={form.followupDate}
                  onChange={(e) => handleFormChange('followupDate', e.target.value)}
                />
              </div>

              <div className="mfs-field mfs-field-wide">
                <label htmlFor="mfs-notes">
                  Factual observation notes (keep shopkeeper names, Aadhaar &amp; phone numbers out)
                </label>
                <textarea
                  id="mfs-notes"
                  rows={3}
                  maxLength={1000}
                  value={form.userNotes}
                  onChange={(e) => handleFormChange('userNotes', e.target.value)}
                  placeholder="Describe corridor gate obstruction, sparking junction box location, or notice date without personal identifiers."
                />
              </div>
            </div>
          </div>

          <div className="mfs-card">
            <h3>
              <Landmark size={18} aria-hidden="true" /> 5-Tier Competent Authority &amp; Workflow
              Stage Matrix
            </h3>
            {authorityPlan.unlistedStateWarning && (
              <div className="mfs-notice-banner" role="note">
                {authorityPlan.unlistedStateWarning}
              </div>
            )}
            {authorityPlan.hazardNotes.map((note) => (
              <p key={note} className="mfs-muted">
                • {note}
              </p>
            ))}

            <div className="mfs-tier-grid">
              {authorityPlan.tiers.map((tier) => {
                const rec = tier.record;
                const safeUrl = rec?.source?.url ? safeHttpUrl(rec.source.url) : '';
                return (
                  <article key={tier.level} className="mfs-tier-card">
                    <span className="mfs-tier-badge">{tier.level.toUpperCase()}</span>
                    <h4>{tier.label}</h4>
                    {rec ? (
                      <>
                        <p className="mfs-tier-title">{rec.title}</p>
                        <p className="mfs-muted">
                          {plainMode ? rec.officialGuidance : rec.statutoryRequirement}
                        </p>
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="mfs-ext-link"
                          >
                            Official Portal (Leaves Civic Help Setu){' '}
                            <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        ) : (
                          <p className="mfs-unavailable-tag">
                            Online register unavailable centrally — verify at local office notice board.
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="mfs-unavailable-tag">No authority record mapped.</p>
                    )}
                  </article>
                );
              })}
            </div>

            <h4 style={{ marginTop: '1.25rem' }}>Workflow Stage Responsibility Guide</h4>
            <ol className="mfs-stage-list">
              {authorityPlan.stageGuidance.map((stg) => (
                <li key={stg.stage}>
                  <strong>{stg.stageLabel}</strong> — Lead tier: <em>{stg.leadTierLabel}</em>
                </li>
              ))}
            </ol>
          </div>

          <div className="mfs-card">
            <h3>Sample Synthetic Market Inspection Disclosures (Demonstration Only)</h3>
            <p className="mfs-muted">
              Synthetic demonstration fixtures illustrate blocked exits, unsafe wiring, extinguisher
              follow-up, conflicting portals, and missing online registers. They are NOT real
              building records.
            </p>
            <div className="mfs-demo-grid">
              {SYNTHETIC_MARKET_DISCLOSURES.map((demo) => (
                <article key={demo.id} className="mfs-subcard">
                  <span className="mfs-demo-badge">{demo.verificationStateLabel}</span>
                  <h4>{demo.marketName}</h4>
                  <p className="mfs-muted">
                    {demo.locality} · {demo.authorityName} · Docket: {demo.referenceDocket}
                  </p>
                  <p>{demo.summary}</p>
                  <button
                    type="button"
                    className="mfs-btn-secondary"
                    onClick={() => handleLoadDemoScenario(demo)}
                  >
                    Load Demo Context into Form
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'disclosures' && (
        <section
          id="mfs-panel-disclosures"
          role="tabpanel"
          aria-labelledby="mfs-tab-disclosures"
          className="mfs-panel"
          aria-busy={catalogLoadState === 'loading'}
        >
          {catalogLoadState === 'loading' && (
            <div className="mfs-notice-banner" role="status">
              Loading latest verified disclosure review status...
            </div>
          )}
          {catalogLoadState === 'partial_offline' && catalogNotice && (
            <div className="mfs-notice-banner" role="status">
              {catalogNotice}
            </div>
          )}
          {catalogLoadState === 'error' && (
            <div className="mfs-error-banner" role="alert">
              <span>{catalogNotice}</span>
              <button type="button" className="mfs-btn-secondary" onClick={syncCatalog}>
                <RefreshCw size={14} aria-hidden="true" /> Retry live sync
              </button>
            </div>
          )}

          <div className="mfs-card">
            <div className="mfs-card-header">
              <div>
                <h2>Verified Inspection Disclosures &amp; Statutory Rules</h2>
                <p className="mfs-muted">{searchOutcome.explanationNote}</p>
              </div>
              <button
                type="button"
                className="mfs-btn-secondary"
                onClick={handleResetFilters}
              >
                <RotateCcw size={14} aria-hidden="true" />{' '}
                {t('marketFireSafety.resetFilters', 'Reset filters')}
              </button>
            </div>

            <div className="mfs-filter-grid">
              <div className="mfs-field mfs-field-wide">
                <label htmlFor="mfs-search-query">
                  Search plain-language terms, authority, hazard, or record ID
                </label>
                <input
                  id="mfs-search-query"
                  type="search"
                  value={filters.query}
                  onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                  placeholder="Try: blocked exit, unsafe wiring, extinguisher, Mumbai, MFS-DL-DFSP-005"
                />
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-filter-state">Filter by State / Scope</label>
                <select
                  id="mfs-filter-state"
                  value={filters.state}
                  onChange={(e) => setFilters((f) => ({ ...f, state: e.target.value }))}
                >
                  <option value="">All States &amp; Central</option>
                  {MARKET_FIRE_SUPPORTED_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-filter-tier">Authority tier</label>
                <select
                  id="mfs-filter-tier"
                  value={filters.authorityLevel}
                  onChange={(e) => setFilters((f) => ({ ...f, authorityLevel: e.target.value }))}
                >
                  <option value="">All Authority Tiers</option>
                  {AUTHORITY_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-filter-hazard">Hazard focus</label>
                <select
                  id="mfs-filter-hazard"
                  value={filters.hazardScope}
                  onChange={(e) => setFilters((f) => ({ ...f, hazardScope: e.target.value }))}
                >
                  <option value="">All Hazard Types</option>
                  {HAZARD_CATEGORIES.filter((h) => h !== 'not_selected').map((h) => (
                    <option key={h} value={h}>
                      {HAZARD_CATEGORY_LABELS[h]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-filter-stage">Workflow stage</label>
                <select
                  id="mfs-filter-stage"
                  value={filters.workflowStage}
                  onChange={(e) => setFilters((f) => ({ ...f, workflowStage: e.target.value }))}
                >
                  <option value="">All Workflow Stages</option>
                  {WORKFLOW_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {WORKFLOW_STAGE_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-filter-rectier">Record separation tier</label>
                <select
                  id="mfs-filter-rectier"
                  value={filters.recordTier}
                  onChange={(e) => setFilters((f) => ({ ...f, recordTier: e.target.value }))}
                >
                  <option value="">All Tiers (Statute / Guidance / Disclosure)</option>
                  {RECORD_TIERS.filter((rt) => rt !== 'community_observation').map((rt) => (
                    <option key={rt} value={rt}>
                      {RECORD_TIER_LABELS[rt]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-filter-cat">Record category</label>
                <select
                  id="mfs-filter-cat"
                  value={filters.category}
                  onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
                >
                  <option value="">All Categories</option>
                  {RECORD_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {RECORD_CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-filter-ver">Verification status</label>
                <select
                  id="mfs-filter-ver"
                  value={filters.verificationStatus}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, verificationStatus: e.target.value }))
                  }
                >
                  <option value="">All Statuses</option>
                  {VERIFICATION_STATUSES.filter((v) => v !== 'retired').map((v) => (
                    <option key={v} value={v}>
                      {VERIFICATION_STATUS_LABELS[v]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-filter-fresh">Freshness filter</label>
                <select
                  id="mfs-filter-fresh"
                  value={filters.freshnessState}
                  onChange={(e) => setFilters((f) => ({ ...f, freshnessState: e.target.value }))}
                >
                  <option value="">All Ages</option>
                  <option value="current_verified">Current Verified Only</option>
                  <option value="fresh">Fresh Only</option>
                  <option value="stale">Stale Records Only</option>
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-filter-sort">Sort order</label>
                <select
                  id="mfs-filter-sort"
                  value={filters.sortBy}
                  onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value }))}
                >
                  {SORT_OPTIONS.map((so) => (
                    <option key={so} value={so}>
                      {SORT_OPTION_LABELS[so]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <p className="mfs-muted">
              Showing {searchOutcome.filteredCount} of {searchOutcome.totalCount} records.
            </p>

            {searchOutcome.items.length === 0 ? (
              <div className="mfs-empty-state" role="status">
                <p>No inspection disclosures or official rules match your current filters.</p>
                <button
                  type="button"
                  className="mfs-btn-primary"
                  onClick={handleResetFilters}
                >
                  Reset filters to view all sources
                </button>
              </div>
            ) : (
              <div className="mfs-source-list">
                {searchOutcome.items.map((rec) => {
                  const safeUrl = rec.source?.url ? safeHttpUrl(rec.source.url) : '';
                  const isStale = Boolean(rec.freshness?.isStale);
                  return (
                    <article key={rec.id} className="mfs-source-card">
                      <div className="mfs-source-meta-row">
                        <span className="mfs-code-pill">{rec.id}</span>
                        <span className="mfs-pill">{rec.authorityLevel.toUpperCase()}</span>
                        <span className="mfs-pill">
                          {RECORD_TIER_LABELS[rec.recordTier] || rec.recordTier}
                        </span>
                        <span
                          className={`mfs-status-pill mfs-status-${rec.verificationStatus}`}
                        >
                          {VERIFICATION_STATUS_LABELS[rec.verificationStatus] ||
                            rec.verificationStatus}
                        </span>
                      </div>

                      <h3>{rec.title}</h3>
                      <p className="mfs-muted">
                        <strong>Issuing Authority:</strong> {rec.source.issuingAuthority} ·{' '}
                        <strong>Jurisdiction:</strong> {rec.jurisdiction.state}
                        {rec.jurisdiction.municipality ? ` (${rec.jurisdiction.municipality})` : ''}
                      </p>
                      <p className="mfs-muted">
                        <strong>Publication Date:</strong>{' '}
                        {rec.source.publicationDate || 'Unavailable on source header'} ·{' '}
                        <strong>Last Verified:</strong> {rec.source.lastVerifiedDate} ·{' '}
                        <strong>Freshness:</strong> {rec.freshness?.label}
                      </p>

                      {isStale && (
                        <div className="mfs-stale-warning" role="note">
                          <strong>Stale record warning:</strong> {rec.freshness.label}. Excluded
                          from current verified citations until re-verified by a maintainer.
                        </div>
                      )}

                      {rec.verificationStatus === 'conflicting' && (
                        <div className="mfs-stale-warning" role="note">
                          <strong>Conflicting authority disclosure:</strong> Municipal trade
                          licences and Fire Service inspections are maintained separately; verify
                          both registers directly.
                        </div>
                      )}

                      <div className="mfs-requirement-box">
                        <p>
                          <strong>Statutory / Official Requirement (Official Wording Preserved):</strong>{' '}
                          {rec.statutoryRequirement}
                        </p>
                        <p>
                          <strong>Plain-Language Guidance:</strong> {rec.officialGuidance}
                        </p>
                        <p className="mfs-muted">
                          <strong>Limitation:</strong> {rec.limitationNotice}
                        </p>
                        <p className="mfs-match-note">{rec.matchExplanation}</p>
                      </div>

                      <div className="mfs-card-footer">
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="mfs-ext-link"
                          >
                            Visit Authoritative Source (Leaves Civic Help Setu){' '}
                            <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="mfs-unavailable-tag">
                            Local register unavailable online — verify on-site or at local Fire
                            Station
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mfs-card">
            <h3>
              <Flag size={18} aria-hidden="true" /> Report Source Correction or Classification Appeal
            </h3>
            <p className="mfs-muted">
              Flag broken links, stale inspection circulars, conflicting municipal vs fire portals,
              or appeal authority/hazard classification. Submissions enter maintainer review as
              unverified pending requests (zero PII allowed).
            </p>

            <form onSubmit={handleSubmitCorrection} className="mfs-form-grid">
              <div className="mfs-field">
                <label htmlFor="mfs-cor-kind">Request type</label>
                <select
                  id="mfs-cor-kind"
                  value={submissionKind}
                  onChange={(e) => setSubmissionKind(e.target.value)}
                >
                  {SUBMISSION_KINDS.map((sk) => (
                    <option key={sk} value={sk}>
                      {SUBMISSION_KIND_LABELS[sk]}
                    </option>
                  ))}
                </select>
              </div>

              {submissionKind === 'classification_appeal' ? (
                <div className="mfs-field">
                  <label htmlFor="mfs-cor-target">Classification / mapping target</label>
                  <select
                    id="mfs-cor-target"
                    value={appealTarget}
                    onChange={(e) => setAppealTarget(e.target.value)}
                  >
                    {APPEAL_TARGETS.map((at) => (
                      <option key={at} value={at}>
                        {APPEAL_TARGET_LABELS[at]}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="mfs-field">
                  <label htmlFor="mfs-cor-recid">Source record ID</label>
                  <select
                    id="mfs-cor-recid"
                    value={corrRecordId}
                    onChange={(e) => setCorrRecordId(e.target.value)}
                  >
                    {catalogRecords.map((rec) => (
                      <option key={rec.id} value={rec.id}>
                        {rec.id} — {rec.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="mfs-field">
                <label htmlFor="mfs-cor-reason">Reason</label>
                <select
                  id="mfs-cor-reason"
                  value={corrReason}
                  onChange={(e) => setCorrReason(e.target.value)}
                >
                  {CORRECTION_REASONS.map((cr) => (
                    <option key={cr} value={cr}>
                      {CORRECTION_REASON_LABELS[cr]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mfs-field">
                <label htmlFor="mfs-cor-url">Suggested official HTTPS URL (optional)</label>
                <input
                  id="mfs-cor-url"
                  type="url"
                  value={corrSuggestedUrl}
                  onChange={(e) => setCorrSuggestedUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>

              <div className="mfs-field mfs-field-wide">
                <label htmlFor="mfs-cor-note">
                  Non-personal factual note (required, min 10 characters)
                </label>
                <textarea
                  id="mfs-cor-note"
                  rows={2}
                  required
                  minLength={10}
                  maxLength={800}
                  value={corrNote}
                  onChange={(e) => setCorrNote(e.target.value)}
                  placeholder="Explain the outdated portal link, conflicting circular, or disputed authority mapping without personal details."
                />
              </div>

              <div className="mfs-field">
                <button
                  type="submit"
                  className="mfs-btn-primary"
                  disabled={corrSubmitting}
                >
                  {corrSubmitting ? 'Submitting...' : 'Submit to Maintainer Review Queue'}
                </button>
              </div>
            </form>

            {corrError && (
              <div className="mfs-error-banner" role="alert">
                {corrError}
              </div>
            )}
            {corrResult && (
              <div className="mfs-status-banner" role="status">
                <CheckCircle2 size={16} aria-hidden="true" />{' '}
                <strong>Receipt: {corrResult.receiptCode}</strong> — {corrResult.message} (Status:{' '}
                <code>{corrResult.status || 'pending_review'}</code>)
              </div>
            )}
          </div>

          <MarketSourceReviewQueue onCatalogUpdated={syncCatalog} />
        </section>
      )}

      {activeTab === 'evidence' && (
        <section
          id="mfs-panel-evidence"
          role="tabpanel"
          aria-labelledby="mfs-tab-evidence"
          className="mfs-panel"
        >
          <div className="mfs-card">
            <h2>Private Evidence Preparation &amp; Device-Scoped Drafts</h2>
            <p className="mfs-muted">
              Files stay strictly on your device. Raster EXIF/GPS/XMP/comment metadata is stripped
              locally before creating a temporary preview; raw bytes are never uploaded to servers
              or stored in <code>localStorage</code>.
            </p>

            <div className="mfs-consent-box">
              <input
                id="mfs-storage-consent"
                type="checkbox"
                checked={storageConsent}
                onChange={(e) => setStorageConsent(e.target.checked)}
              />
              <label htmlFor="mfs-storage-consent">
                I consent to storing my non-personal draft checklist locally on this browser (scoped
                separately per signed-in user or guest; purge anytime via Clear Draft).
              </label>
            </div>

            <div className="mfs-btn-row" style={{ marginTop: '0.75rem' }}>
              <button type="button" className="mfs-btn-primary" onClick={handleSaveDraft}>
                Save local draft
              </button>
              <button type="button" className="mfs-btn-secondary" onClick={handleClearDraft}>
                Clear my draft
              </button>
              <button type="button" className="mfs-btn-secondary" onClick={handleExportJson}>
                <Download size={14} aria-hidden="true" /> Export JSON backup
              </button>
              <label htmlFor="mfs-import-json" className="mfs-btn-secondary mfs-file-btn">
                <Upload size={14} aria-hidden="true" /> Restore JSON backup
                <input
                  id="mfs-import-json"
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJson}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            {draftFeedback && (
              <p className="mfs-status-banner" role="status" style={{ marginTop: '0.75rem' }}>
                {draftFeedback}
              </p>
            )}

            <div className="mfs-upload-box" style={{ marginTop: '1rem' }}>
              <label htmlFor="mfs-evidence-file">
                Add redacted market hazard photo or notice PDF (JPG, PNG, WEBP, PDF · max 5 MB)
              </label>
              <input
                id="mfs-evidence-file"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf"
                onChange={handleEvidenceUpload}
              />
              {evidenceError && (
                <p className="mfs-error-banner" role="alert">
                  {evidenceError}
                </p>
              )}

              {evidenceItems.length > 0 && (
                <ul className="mfs-evidence-list">
                  {evidenceItems.map((ev) => (
                    <li key={ev.id} className="mfs-evidence-item">
                      <div>
                        <strong>{ev.fileName}</strong> · {ev.mimeType} · {ev.sizeLabel} ·{' '}
                        <span className="mfs-pill">
                          {ev.metadataStripped ? 'EXIF Metadata Stripped' : 'Manual Redaction Needed'}
                        </span>
                        <p className="mfs-muted">{ev.remainingExposureNote}</p>
                      </div>
                      <button
                        type="button"
                        className="mfs-btn-secondary"
                        onClick={() => handleRemoveEvidence(ev.id)}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <MarketFireSafetyChecklist
            checkedIds={checkedIds}
            onToggleItem={(id) => {
              setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
              setSummaryConfirmed(false);
            }}
            onResetChecklist={() => {
              setCheckedIds({});
              setSummaryConfirmed(false);
              setAnnouncement('Reset checklist checks.');
            }}
            timelineEntries={timelineEntries}
            currentStatus={form.followupStatus}
            onAddTimelineEntry={handleAddTimelineEntry}
            onRemoveTimelineEntry={handleRemoveTimelineEntry}
            onPrint={() => typeof window !== 'undefined' && window.print?.()}
          />
        </section>
      )}

      {activeTab === 'summary' && (
        <section
          id="mfs-panel-summary"
          role="tabpanel"
          aria-labelledby="mfs-tab-summary"
          className="mfs-panel"
        >
          <div className="mfs-card">
            <div className="mfs-card-header">
              <div>
                <h2>
                  <ClipboardCheck size={18} aria-hidden="true" /> Editable Observation Summary &amp;
                  Authoritative Submission Links
                </h2>
                <p className="mfs-muted">
                  Review and edit your timeline, evidence inventory, and dated official source
                  references before downloading or copying. Stale/unavailable records are excluded
                  from verified citations.
                </p>
              </div>
              <div className="mfs-btn-row">
                {summaryEdited && (
                  <button
                    type="button"
                    className="mfs-btn-secondary"
                    onClick={() => {
                      setSummaryEdited(false);
                      setCustomSummary('');
                      setSummaryConfirmed(false);
                    }}
                  >
                    <RotateCcw size={14} aria-hidden="true" /> Regenerate from Form
                  </button>
                )}
                <button
                  type="button"
                  className="mfs-btn-secondary"
                  onClick={() => typeof window !== 'undefined' && window.print?.()}
                >
                  <Printer size={14} aria-hidden="true" /> Print Dossier
                </button>
              </div>
            </div>

            <div className="mfs-field">
              <label htmlFor="mfs-summary-editor">
                Editable market fire-safety summary &amp; next steps
              </label>
              <textarea
                id="mfs-summary-editor"
                rows={16}
                value={activeSummaryText}
                onChange={(e) => {
                  setSummaryEdited(true);
                  setCustomSummary(e.target.value);
                  setSummaryConfirmed(false);
                }}
              />
            </div>

            <div className="mfs-consent-box" style={{ marginTop: '0.75rem' }}>
              <input
                id="mfs-confirm-summary"
                type="checkbox"
                checked={summaryConfirmed}
                onChange={(e) => setSummaryConfirmed(e.target.checked)}
              />
              <label htmlFor="mfs-confirm-summary">
                I reviewed this summary, confirmed no personal identifiers remain, and understand
                Civic Help Setu does not file complaints or certify fire compliance.
              </label>
            </div>

            <div className="mfs-btn-row" style={{ marginTop: '0.75rem' }}>
              <button
                type="button"
                className="mfs-btn-primary"
                disabled={!summaryConfirmed}
                onClick={handleDownloadSummary}
              >
                <Download size={15} aria-hidden="true" /> Download Summary (.txt)
              </button>
              <button
                type="button"
                className="mfs-btn-secondary"
                disabled={!summaryConfirmed}
                onClick={handleCopySummary}
              >
                <Copy size={15} aria-hidden="true" /> Copy Reviewed Summary
              </button>
            </div>

            <div className="mfs-subcard" style={{ marginTop: '1.25rem' }}>
              <h3>Authoritative External Reporting &amp; Disclosure Channels</h3>
              <p className="mfs-muted">{PRIVACY_AND_BOUNDARY_NOTICES.externalPortalWarning}</p>
              <ul className="mfs-channel-list">
                {channelLinks.map((rec) => {
                  const safeUrl = safeHttpUrl(rec.source.url);
                  if (!safeUrl) return null;
                  return (
                    <li key={rec.id}>
                      <strong>{rec.title}</strong> ({rec.source.issuingAuthority}) —{' '}
                      <a href={safeUrl} target="_blank" rel="noreferrer noopener">
                        Open Official Channel (Leaves Civic Help Setu){' '}
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>
      )}

      <section className="mfs-card mfs-glossary-card" aria-labelledby="mfs-glossary-heading">
        <h2 id="mfs-glossary-heading">
          <BookOpen size={18} aria-hidden="true" /> Plain-Language Market Fire Safety Glossary
        </h2>
        <dl className="mfs-glossary-grid">
          {MARKET_FIRE_GLOSSARY.map((entry) => (
            <div key={entry.term} className="mfs-glossary-item">
              <dt>{entry.term}</dt>
              <dd>{entry.plainMeaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
