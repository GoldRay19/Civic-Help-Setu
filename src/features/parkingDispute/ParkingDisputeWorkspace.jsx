import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileSearch,
  Flag,
  Landmark,
  Printer,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader';
import UntranslatedBadge from '../../components/common/UntranslatedBadge';
import { useLanguage } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import { useNetwork } from '../../context/NetworkContext';
import {
  APPEAL_TARGETS,
  APPEAL_TARGET_LABELS,
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_LABELS,
  CORRECTION_REASONS,
  CORRECTION_REASON_LABELS,
  CORRECTION_SUBMISSION_KINDS,
  CORRECTION_SUBMISSION_KIND_LABELS,
  DISPUTE_ISSUE_LABELS,
  DISPUTE_ISSUE_TYPES,
  EVIDENCE_POLICY,
  JOURNEY_STEPS,
  ORIGIN_LABELS,
  PRIVACY_AND_BOUNDARY_NOTICES,
  RECEIPT_MODES,
  RECEIPT_MODE_LABELS,
  RECORD_CATEGORIES,
  RECORD_CATEGORY_LABELS,
  RULE_TIER_LABELS,
  SORT_OPTIONS,
  VEHICLE_TYPES,
  VEHICLE_TYPE_LABELS,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_LABELS,
} from '../../constants/parkingDispute';
import {
  classifyRecordHealth,
  evaluateParkingReceiptDiscrepancy,
  explainSearchRanking,
  generateDisputeSummary,
  getParkingCatalog,
  mapIssueToAuthorities,
  reconcileReceiptAgainstSchedule,
  resolveRuleTier,
  scanForSensitiveInput,
  searchParkingRecords,
} from '../../services/parkingDisputeEngine';
import {
  buildJsonChecklistExport,
  clearPrivateDraft,
  loadPrivateDraft,
  savePrivateDraft,
  triggerSafeDownload,
  validateAndPrepareEvidenceFile,
  validateExportableSummary,
} from '../../services/parkingEvidenceService';
import {
  fetchParkingCatalogLive,
  submitParkingCorrection,
} from '../../services/parkingDisputeClient';
import { safeHttpUrl } from '../../utils/safeContent';
import ParkingSourceReviewQueue from './ParkingSourceReviewQueue';
import ParkingReconciliationPanel from './ParkingReconciliationPanel';
import './parkingDispute.css';

const TABS = [
  { id: 'sources', labelKey: 'parkingDispute.tabSources', fallback: 'Tariffs & Authorities' },
  { id: 'receipt', labelKey: 'parkingDispute.tabReceipt', fallback: 'Receipt & Evidence Check' },
  { id: 'reconcile', labelKey: 'parkingDispute.tabReconcile', fallback: 'Schedule Reconciliation' },
  { id: 'summary', labelKey: 'parkingDispute.tabSummary', fallback: 'Draft Summary & Checklist' },
  { id: 'correction', labelKey: 'parkingDispute.tabCorrection', fallback: 'Report Issue or Appeal' },
  { id: 'review', labelKey: 'parkingDispute.tabReview', fallback: 'Maintainer Review' },
];

const statusBadgeClass = (status) => {
  if (status === 'verified') return 'parking-badge parking-badge--verified';
  if (status === 'retired' || status === 'conflicting' || status === 'superseded' || status === 'unavailable') {
    return 'parking-badge parking-badge--danger';
  }
  return 'parking-badge parking-badge--warning';
};

export default function ParkingDisputeWorkspace(props) {
  const auth = useOptionalAuth();
  const userId = auth?.user?.id || null;
  return <ParkingDisputeWorkspaceInner key={userId || 'guest'} userId={userId} {...props} />;
}

function ParkingDisputeWorkspaceInner({
  userId = null,
  initialRecords = null,
  skipLiveFetch = false,
}) {
  const { t, isPlainLanguage } = useLanguage();
  const network = useNetwork();
  const isOnline = network?.isOnline !== false;

  const [activeTab, setActiveTab] = useState('sources');
  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef({});

  // Catalog state (supports loading, ready, partial, network_error, server_error)
  const [catalogStatus, setCatalogStatus] = useState(() =>
    skipLiveFetch || !isOnline ? 'ready' : 'loading'
  );
  const [catalogMessage, setCatalogMessage] = useState(() =>
    !skipLiveFetch && !isOnline
      ? 'Offline mode: showing bundled public reference data. Live review updates are unavailable.'
      : ''
  );
  const [isPartialData, setIsPartialData] = useState(() => Boolean(!skipLiveFetch && !isOnline));
  const [catalogRecords, setCatalogRecords] = useState(() =>
    getParkingCatalog(initialRecords ? { records: initialRecords } : {})
  );

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [authorityFilter, setAuthorityFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [verificationFilter, setVerificationFilter] = useState('all');
  const [sortBy, setSortBy] = useState('relevance');

  // Receipt check & evidence state
  const [issueType, setIssueType] = useState('overcharge_above_posted');
  const [selectedRecordId, setSelectedRecordId] = useState('PRK-DEL-NDMC-001');
  const [incidentDate, setIncidentDate] = useState('');
  const [stateName, setStateName] = useState('Delhi');
  const [municipality, setMunicipality] = useState('NDMC');
  const [locationLabel, setLocationLabel] = useState('');
  const [vehicleType, setVehicleType] = useState('four_wheeler');
  const [receiptMode, setReceiptMode] = useState('digital_qr_or_app');
  const [durationHours, setDurationHours] = useState('2');
  const [amountPaidInr, setAmountPaidInr] = useState('');
  const [postedHourlyRateInr, setPostedHourlyRateInr] = useState('');
  const [grapActiveConfirmed, setGrapActiveConfirmed] = useState(false);
  const [commercialFirst30Min, setCommercialFirst30Min] = useState(false);
  const [notes, setNotes] = useState('');
  const [evidenceItems, setEvidenceItems] = useState([]);
  const [evidenceError, setEvidenceError] = useState('');
  const [comparison, setComparison] = useState(null);
  const [piiWarnings, setPiiWarnings] = useState([]);
  const [piiErrors, setPiiErrors] = useState([]);

  // Reconciliation, required-vs-optional checklist & chronology state (#6107)
  const [checklistChecked, setChecklistChecked] = useState({});
  const [receiptFieldChecks, setReceiptFieldChecks] = useState({});
  const [chronologyItems, setChronologyItems] = useState([]);

  // Editable summary & draft state (isolated per userId via wrapper key)
  const [editedSummary, setEditedSummary] = useState('');
  const [summaryMeta, setSummaryMeta] = useState(null);
  const [summaryReviewed, setSummaryReviewed] = useState(false);
  const [draftNotice, setDraftNotice] = useState('');
  const [hasSavedDraft, setHasSavedDraft] = useState(() => {
    const loaded = loadPrivateDraft(userId);
    return Boolean(loaded.ok && loaded.draft);
  });

  // Correction & appeal submission state
  const [corrSubmissionKind, setCorrSubmissionKind] = useState('record_correction');
  const [corrAppealTarget, setCorrAppealTarget] = useState('discrepancy_comparison');
  const [corrRecordId, setCorrRecordId] = useState('PRK-DEL-NDMC-001');
  const [corrReason, setCorrReason] = useState('outdated_tariff_rate');
  const [corrDetails, setCorrDetails] = useState('');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrStatus, setCorrStatus] = useState('idle'); // idle | submitting | success | error
  const [corrFeedback, setCorrFeedback] = useState('');

  const announce = useCallback((msg) => {
    setAnnouncement(msg);
  }, []);

  const applyLiveCatalogResult = useCallback((res) => {
    if (!res.ok) {
      setIsPartialData(true);
      setCatalogStatus(res.errorType === 'server_error' ? 'server_error' : 'network_error');
      setCatalogMessage(
        `${res.message} Bundled public reference records remain readable below, but live maintainer review statuses could not be checked.`
      );
      announce('Could not refresh live catalog status. Showing bundled reference records.');
      return;
    }

    const liveRecords = Array.isArray(res.data?.records) ? res.data.records : getParkingCatalog();
    setCatalogRecords(liveRecords);
    setIsPartialData(Boolean(res.data?.partialData));
    setCatalogStatus('ready');
    setCatalogMessage(
      res.data?.partialData
        ? 'Live review database is currently unavailable. Showing validated bundled reference records only.'
        : ''
    );
    announce(`Loaded ${liveRecords.length} parking reference records.`);
  }, [announce]);

  const refreshCatalog = useCallback(async () => {
    if (skipLiveFetch) return;
    if (!isOnline) {
      setCatalogStatus('ready');
      setIsPartialData(true);
      setCatalogMessage('Offline mode: showing bundled public reference data. Live review updates are unavailable.');
      announce('Offline mode active. Showing bundled reference data.');
      return;
    }

    setCatalogStatus('loading');
    setCatalogMessage('');
    const res = await fetchParkingCatalogLive();
    applyLiveCatalogResult(res);
  }, [isOnline, skipLiveFetch, announce, applyLiveCatalogResult]);

  useEffect(() => {
    if (skipLiveFetch || !isOnline) return undefined;
    let active = true;
    fetchParkingCatalogLive().then((res) => {
      if (active) applyLiveCatalogResult(res);
    });
    return () => {
      active = false;
    };
  }, [isOnline, skipLiveFetch, applyLiveCatalogResult]);

  const availableStates = useMemo(() => {
    const set = new Set();
    catalogRecords.forEach((rec) => {
      if (rec.jurisdiction?.state && !rec.jurisdiction.state.toLowerCase().includes('all india')) {
        set.add(rec.jurisdiction.state);
      }
    });
    return ['all', ...Array.from(set).sort()];
  }, [catalogRecords]);

  const searchResults = useMemo(
    () =>
      searchParkingRecords(catalogRecords, {
        query: searchQuery,
        authorityLevel: authorityFilter,
        state: stateFilter,
        category: categoryFilter,
        verificationStatus: verificationFilter,
        sortBy,
      }),
    [catalogRecords, searchQuery, authorityFilter, stateFilter, categoryFilter, verificationFilter, sortBy]
  );

  const activeFilters = useMemo(() => {
    const chips = [];
    if (searchQuery.trim()) chips.push({ key: 'q', label: `Search: "${searchQuery.trim()}"`, clear: () => setSearchQuery('') });
    if (authorityFilter !== 'all') chips.push({ key: 'auth', label: `Level: ${AUTHORITY_LEVEL_LABELS[authorityFilter]}`, clear: () => setAuthorityFilter('all') });
    if (stateFilter !== 'all') chips.push({ key: 'state', label: `State: ${stateFilter}`, clear: () => setStateFilter('all') });
    if (categoryFilter !== 'all') chips.push({ key: 'cat', label: `Category: ${RECORD_CATEGORY_LABELS[categoryFilter]}`, clear: () => setCategoryFilter('all') });
    if (verificationFilter !== 'all') chips.push({ key: 'ver', label: `Status: ${VERIFICATION_STATUS_LABELS[verificationFilter]}`, clear: () => setVerificationFilter('all') });
    if (sortBy !== 'relevance') chips.push({ key: 'sort', label: `Sort: ${SORT_OPTIONS.find((s) => s.value === sortBy)?.label || sortBy}`, clear: () => setSortBy('relevance') });
    return chips;
  }, [searchQuery, authorityFilter, stateFilter, categoryFilter, verificationFilter, sortBy]);

  const resetAllFilters = () => {
    setSearchQuery('');
    setAuthorityFilter('all');
    setStateFilter('all');
    setCategoryFilter('all');
    setVerificationFilter('all');
    setSortBy('relevance');
    announce('All search filters reset.');
  };

  const selectedRecord = useMemo(
    () => catalogRecords.find((r) => r.id === selectedRecordId) || null,
    [catalogRecords, selectedRecordId]
  );

  const authorities = useMemo(
    () => mapIssueToAuthorities(issueType, { state: stateName, municipality }),
    [issueType, stateName, municipality]
  );

  const reconciliation = useMemo(
    () =>
      reconcileReceiptAgainstSchedule(
        {
          incidentDate,
          state: stateName,
          municipality,
          locationLabel,
          vehicleType,
          receiptMode,
          durationHours,
          amountPaidInr,
          postedHourlyRateInr,
          grapActiveConfirmed,
          commercialFirst30Min,
          receiptFieldChecks,
        },
        selectedRecord
      ),
    [
      incidentDate,
      stateName,
      municipality,
      locationLabel,
      vehicleType,
      receiptMode,
      durationHours,
      amountPaidInr,
      postedHourlyRateInr,
      grapActiveConfirmed,
      commercialFirst30Min,
      receiptFieldChecks,
      selectedRecord,
    ]
  );

  const handleToggleChecklist = (itemId, checked) => {
    setChecklistChecked((prev) => ({ ...prev, [itemId]: checked }));
  };

  const handleToggleReceiptField = (fieldKey, checked) => {
    setReceiptFieldChecks((prev) => ({ ...prev, [fieldKey]: checked }));
  };

  const handleAddChronology = (entry) => {
    setChronologyItems((prev) => [...prev, entry]);
  };

  const handleRemoveChronology = (entryId) => {
    setChronologyItems((prev) => prev.filter((item) => item.id !== entryId));
    announce('Removed timeline entry from personal chronology.');
  };

  const handleSelectRuleTier = (tier) => {
    if (tier === 'national') setAuthorityFilter('central');
    else if (tier === 'agency') setAuthorityFilter('central');
    else if (['state', 'district', 'municipal'].includes(tier)) setAuthorityFilter(tier);
    setActiveTab('sources');
    announce(`Filtered tariff and authority list for ${RULE_TIER_LABELS[tier] || tier}.`);
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  };

  const handleEvidenceUpload = async (event) => {
    setEvidenceError('');
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    if (evidenceItems.length + files.length > EVIDENCE_POLICY.maxFiles) {
      const msg = `You can attach up to ${EVIDENCE_POLICY.maxFiles} evidence items per draft.`;
      setEvidenceError(msg);
      announce(msg);
      event.target.value = '';
      return;
    }

    const accepted = [];
    const errors = [];

    for (const file of files) {
      const result = await validateAndPrepareEvidenceFile(file);
      if (result.ok) accepted.push(result.item);
      else errors.push(`${file.name}: ${result.errors.join(' ')}`);
    }

    if (accepted.length > 0) {
      setEvidenceItems((prev) => [...prev, ...accepted]);
      announce(`Added ${accepted.length} private local evidence item(s).`);
    }
    if (errors.length > 0) {
      setEvidenceError(errors.join(' '));
      announce(`Rejected unsupported evidence file: ${errors[0]}`);
    }
    event.target.value = '';
  };

  const removeEvidence = (id) => {
    setEvidenceItems((prev) => prev.filter((item) => item.id !== id));
    announce('Removed evidence item from draft inventory.');
  };

  const handleRunComparison = (event) => {
    event.preventDefault();
    const combinedText = `${locationLabel} ${notes}`;
    const scan = scanForSensitiveInput(combinedText);
    setPiiErrors(scan.errors);
    setPiiWarnings(scan.warnings);

    const result = evaluateParkingReceiptDiscrepancy(
      {
        amountPaidInr,
        durationHours,
        postedHourlyRateInr,
        vehicleType,
        grapActiveConfirmed,
        commercialFirst30Min,
        receiptMode,
      },
      selectedRecord
    );
    setComparison(result);

    const generated = generateDisputeSummary({
      issueType,
      incidentDate,
      locationLabel,
      municipality,
      state: stateName,
      receiptMode,
      vehicleType,
      durationHours,
      amountPaidInr,
      comparison: result,
      reconciliation,
      checklistChecked,
      chronologyItems,
      evidenceItems,
      authorities,
      catalogRecords,
      notes: scan.ok ? notes : '',
    });
    setEditedSummary(generated.text);
    setSummaryMeta(generated);
    setSummaryReviewed(false);
    announce(`Receipt check completed: ${result.label}`);
  };

  const rebuildSummary = () => {
    const generated = generateDisputeSummary({
      issueType,
      incidentDate,
      locationLabel,
      municipality,
      state: stateName,
      receiptMode,
      vehicleType,
      durationHours,
      amountPaidInr,
      comparison,
      reconciliation,
      checklistChecked,
      chronologyItems,
      evidenceItems,
      authorities,
      catalogRecords,
      notes,
    });
    setEditedSummary(generated.text);
    setSummaryMeta(generated);
    setSummaryReviewed(false);
    announce('Draft summary regenerated. Review before copying or sharing.');
  };

  const handleSaveDraft = () => {
    const result = savePrivateDraft(userId, {
      issueType,
      incidentDate,
      state: stateName,
      municipality,
      locationLabel,
      vehicleType,
      receiptMode,
      durationHours,
      amountPaidInr,
      postedHourlyRateInr,
      grapActiveConfirmed,
      commercialFirst30Min,
      notes,
      editedSummary,
      checklistChecked,
      receiptFieldChecks,
      chronologyItems,
      evidenceItems,
    });
    if (result.ok) {
      setHasSavedDraft(true);
      const scopeLabel = userId ? 'your account on this browser' : 'this browser guest session';
      const msg = `Private draft saved locally for ${scopeLabel} at ${result.savedAt.slice(11, 19)} UTC. Raw image files are not persisted to storage.`;
      setDraftNotice(msg);
      announce(msg);
    } else {
      setDraftNotice(result.error);
      announce(result.error);
    }
  };

  const handleLoadDraft = () => {
    const result = loadPrivateDraft(userId);
    if (!result.ok || !result.draft) {
      setDraftNotice(result.error || 'No saved private draft found for this user.');
      return;
    }
    const d = result.draft.data || {};
    setIssueType(d.issueType || 'overcharge_above_posted');
    setIncidentDate(d.incidentDate || '');
    setStateName(d.state || '');
    setMunicipality(d.municipality || '');
    setLocationLabel(d.locationLabel || '');
    setVehicleType(d.vehicleType || 'four_wheeler');
    setReceiptMode(d.receiptMode || 'digital_qr_or_app');
    setDurationHours(d.durationHours || '2');
    setAmountPaidInr(d.amountPaidInr || '');
    setPostedHourlyRateInr(d.postedHourlyRateInr || '');
    setGrapActiveConfirmed(Boolean(d.grapActiveConfirmed));
    setCommercialFirst30Min(Boolean(d.commercialFirst30Min));
    setNotes(d.notes || '');
    setEditedSummary(d.editedSummary || '');
    setChecklistChecked(d.checklistChecked && typeof d.checklistChecked === 'object' ? d.checklistChecked : {});
    setReceiptFieldChecks(d.receiptFieldChecks && typeof d.receiptFieldChecks === 'object' ? d.receiptFieldChecks : {});
    setChronologyItems(Array.isArray(d.chronologyItems) ? d.chronologyItems : []);
    setEvidenceItems(Array.isArray(d.evidenceItems) ? d.evidenceItems : []);
    setSummaryReviewed(false);
    setDraftNotice(`Loaded private draft saved on ${result.draft.savedAt?.slice(0, 10) || 'unknown date'}.`);
    announce('Private draft loaded.');
  };

  const handleDeleteDraft = () => {
    clearPrivateDraft(userId);
    setHasSavedDraft(false);
    setDraftNotice('Local private draft deleted from this browser.');
    announce('Local private draft deleted.');
  };

  const summaryPiiGuard = useMemo(
    () => validateExportableSummary(editedSummary),
    [editedSummary]
  );

  const handleRedactSummaryPii = () => {
    setEditedSummary(summaryPiiGuard.redactedText);
    setSummaryReviewed(false);
    setDraftNotice('Sensitive identifiers were redacted in the draft summary. Please review before exporting.');
    announce('Sensitive identifiers redacted in draft summary.');
  };

  const handleCopySummary = async () => {
    if (!summaryReviewed || !summaryPiiGuard.ok) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(editedSummary);
        setDraftNotice('Reviewed summary copied to clipboard.');
        announce('Reviewed summary copied to clipboard.');
      } else {
        setDraftNotice('Clipboard access unavailable. Select the text box and copy manually.');
      }
    } catch {
      setDraftNotice('Clipboard copy was blocked by the browser.');
    }
  };

  const handleDownloadTxt = () => {
    if (!summaryReviewed || !summaryPiiGuard.ok) return;
    const res = triggerSafeDownload(editedSummary, 'parking-dispute-checklist.txt', 'text/plain;charset=utf-8');
    if (res.ok) announce(`Downloaded ${res.filename}.`);
  };

  const handleDownloadJson = () => {
    if (!summaryReviewed || !summaryPiiGuard.ok) return;
    const payload = buildJsonChecklistExport({
      summaryText: editedSummary,
      summaryMeta,
      authorities,
      comparison,
      reconciliation,
      checklistChecked,
      chronologyItems,
      evidenceItems,
    });
    const res = triggerSafeDownload(payload, 'parking-dispute-checklist.json', 'application/json');
    if (res.ok) announce(`Downloaded ${res.filename}.`);
  };

  const handleCorrectionSubmit = async (event) => {
    event.preventDefault();
    setCorrFeedback('');
    const scan = scanForSensitiveInput(corrDetails);
    if (!scan.ok) {
      setCorrStatus('error');
      setCorrFeedback(scan.errors.join(' '));
      announce(scan.errors[0]);
      return;
    }

    setCorrStatus('submitting');
    const payload = {
      submissionKind: corrSubmissionKind,
      recordId: corrRecordId,
      reason: corrReason,
      details: corrDetails.trim(),
      officialSourceUrl: corrUrl.trim(),
    };
    if (corrSubmissionKind === 'classification_appeal') {
      payload.appealTarget = corrAppealTarget;
    }

    const res = await submitParkingCorrection(payload);

    if (!res.ok) {
      setCorrStatus('error');
      const details = res.details?.length ? ` ${res.details.join(' ')}` : '';
      setCorrFeedback(`${res.message}${details}`);
      announce('Correction request could not be submitted.');
      return;
    }

    setCorrStatus('success');
    setCorrFeedback(
      `${corrSubmissionKind === 'classification_appeal' ? 'Classification appeal' : 'Correction'} queued for maintainer review (${res.data?.receiptCode}). ${res.data?.message}`
    );
    setCorrDetails('');
    setCorrUrl('');
    announce(`Submission queued with reference ${res.data?.receiptCode}.`);
  };

  return (
    <div className="parking-workspace">
      <div className="parking-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <StandardPageHeader
        eyebrow={t('parkingDispute.eyebrow', 'Parking Fee & Receipt Check')}
        badgeText={t('parkingDispute.badge', 'No complaints submitted here')}
        badgeType="accent"
        title={t('parkingDispute.title', 'Municipal Parking Fee Dispute & Digital Receipt Assistant')}
        subtitle={
          isPlainLanguage
            ? t(
                'parkingDispute.subtitlePlain',
                'Check official parking fee rules, keep photos of your receipt private on your device, spot possible overcharges, and get a draft note for the right government office.'
              )
            : t(
                'parkingDispute.subtitle',
                'Verify posted parking tariffs against authoritative public sources, keep private receipt and board evidence locally, flag discrepancies neutrally, and prepare checklists for the responsible authority.'
              )
        }
        align="left"
      >
        <UntranslatedBadge />
      </StandardPageHeader>

      <div className="parking-banner" role="note" aria-label="Privacy and submission boundaries">
        <ShieldCheck size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>{PRIVACY_AND_BOUNDARY_NOTICES.noSubmission}</strong>{' '}
          {PRIVACY_AND_BOUNDARY_NOTICES.noCredentials}
        </div>
      </div>

      {/* Guided Citizen Journey Progress Stepper (#6107) */}
      <nav aria-label="Guided parking dispute journey">
        <ol className="parking-stepper">
          {JOURNEY_STEPS.map((item) => {
            const isCurrent = activeTab === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className="parking-step-btn"
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => setActiveTab(item.id)}
                >
                  <span className="parking-step-kicker">Step {item.step} of {JOURNEY_STEPS.length}</span>
                  <span className="parking-step-title">{item.title}</span>
                  <span className="parking-step-hint">{item.plainHint}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div role="tablist" aria-label="Parking fee dispute assistant sections" className="parking-tablist">
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            id={`parking-tab-${tab.id}`}
            type="button"
            role="tab"
            className="parking-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`parking-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {t(tab.labelKey, tab.fallback)}
          </button>
        ))}
      </div>

      {/* TAB 1: TARIFFS & AUTHORITIES */}
      <div
        id="parking-panel-sources"
        role="tabpanel"
        aria-labelledby="parking-tab-sources"
        hidden={activeTab !== 'sources'}
      >
        <section className="parking-panel" aria-labelledby="sources-search-heading">
          <h2 id="sources-search-heading">
            {t('parkingDispute.sourcesHeading', 'Search Official Parking Tariffs & Grievance Channels')}
          </h2>
          <p className="parking-muted" style={{ marginBottom: '0.9rem' }}>
            {PRIVACY_AND_BOUNDARY_NOTICES.matchDisclaimer}
          </p>

          {(catalogStatus === 'network_error' || catalogStatus === 'server_error') && (
            <div className="parking-banner parking-banner--warning" role="alert">
              <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>
                  {catalogStatus === 'server_error' ? 'Server status check failed:' : 'Network issue:'}
                </strong>{' '}
                {catalogMessage}{' '}
                <button type="button" className="parking-btn" onClick={refreshCatalog} style={{ marginLeft: '0.5rem' }}>
                  Retry live check
                </button>
              </div>
            </div>
          )}

          {catalogStatus === 'ready' && isPartialData && catalogMessage && (
            <div className="parking-banner parking-banner--warning" role="status">
              <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{catalogMessage}</span>
            </div>
          )}

          <div className="parking-grid">
            <div className="parking-field">
              <label htmlFor="parking-search" className="parking-label">
                {t('parkingDispute.searchLabel', 'Search phrase, authority, city, or ID')}
              </label>
              <input
                id="parking-search"
                type="search"
                className="parking-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. NDMC, 155305, PRK-IN-NCH-001, GRAP"
              />
            </div>

            <div className="parking-field">
              <label htmlFor="parking-authority-filter" className="parking-label">
                {t('parkingDispute.authorityLevelLabel', 'Authority level')}
              </label>
              <select
                id="parking-authority-filter"
                className="parking-select"
                value={authorityFilter}
                onChange={(e) => setAuthorityFilter(e.target.value)}
              >
                <option value="all">All levels</option>
                {AUTHORITY_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {AUTHORITY_LEVEL_LABELS[lvl]}
                  </option>
                ))}
              </select>
            </div>

            <div className="parking-field">
              <label htmlFor="parking-state-filter" className="parking-label">
                {t('parkingDispute.stateFilterLabel', 'State / UT')}
              </label>
              <select
                id="parking-state-filter"
                className="parking-select"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
              >
                {availableStates.map((st) => (
                  <option key={st} value={st}>
                    {st === 'all' ? 'All States / UTs' : st}
                  </option>
                ))}
              </select>
            </div>

            <div className="parking-field">
              <label htmlFor="parking-category-filter" className="parking-label">
                {t('parkingDispute.categoryFilterLabel', 'Category')}
              </label>
              <select
                id="parking-category-filter"
                className="parking-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">All categories</option>
                {RECORD_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {RECORD_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div className="parking-field">
              <label htmlFor="parking-verification-filter" className="parking-label">
                {t('parkingDispute.statusFilterLabel', 'Verification status')}
              </label>
              <select
                id="parking-verification-filter"
                className="parking-select"
                value={verificationFilter}
                onChange={(e) => setVerificationFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                {VERIFICATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {VERIFICATION_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="parking-field">
              <label htmlFor="parking-sort" className="parking-label">
                {t('parkingDispute.sortOrderLabel', 'Sort order')}
              </label>
              <select
                id="parking-sort"
                className="parking-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="parking-ranking-note" data-testid="ranking-explanation">
            <strong>Ranking &amp; ordering:</strong> {explainSearchRanking(sortBy)}
          </p>

          {activeFilters.length > 0 && (
            <div className="parking-chips" role="group" aria-label="Active filters">
              {activeFilters.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  className="parking-chip"
                  onClick={chip.clear}
                  aria-label={`Remove filter ${chip.label}`}
                >
                  <span>{chip.label}</span>
                  <span aria-hidden="true">×</span>
                </button>
              ))}
              <button type="button" className="parking-btn" onClick={resetAllFilters}>
                <RotateCcw size={14} aria-hidden="true" />
                {t('parkingDispute.resetFilters', 'Reset filters')}
              </button>
            </div>
          )}
        </section>

        {catalogStatus === 'loading' ? (
          <div className="parking-grid-cards" role="status" aria-live="polite" aria-label="Loading parking sources">
            <div className="parking-skeleton" />
            <div className="parking-skeleton" />
          </div>
        ) : searchResults.length === 0 ? (
          <section className="parking-panel" role="status">
            <h3>{t('parkingDispute.emptyResultsTitle', 'No matching public source records')}</h3>
            <p className="parking-muted" style={{ marginBottom: '0.75rem' }}>
              Try clearing a filter or searching by state, municipal body (MCD, NDMC, BMC, PMC, GHMC, BBMP), or record ID.
            </p>
            <button type="button" className="parking-btn" onClick={resetAllFilters}>
              <RotateCcw size={14} aria-hidden="true" />
              Reset all filters
            </button>
          </section>
        ) : (
          <div className="parking-grid-cards">
            {searchResults.map(({ record, matchExplanation }) => {
              const safeUrl = safeHttpUrl(record.source?.url);
              const health = classifyRecordHealth(record);
              const isStale = Boolean(health.isStale);
              const ruleTier = resolveRuleTier(record);
              return (
                <article key={record.id} className="parking-card" aria-labelledby={`rec-title-${record.id}`}>
                  <div className="parking-card-meta">
                    <span className="parking-badge">{record.id}</span>
                    <span className="parking-badge">v{record.recordVersion || 1}</span>
                    <span className="parking-badge">{RULE_TIER_LABELS[ruleTier] || AUTHORITY_LEVEL_LABELS[record.authorityLevel]}</span>
                    <span className="parking-origin-badge parking-origin-badge--official_reference">
                      {ORIGIN_LABELS.official_reference}
                    </span>
                    <span className={statusBadgeClass(record.verificationStatus)}>
                      {isStale
                        ? 'Stale — needs re-verification'
                        : VERIFICATION_STATUS_LABELS[record.verificationStatus] || record.verificationStatus}
                    </span>
                  </div>

                  {health.healthFlags.length > 0 && (
                    <div className="parking-banner parking-banner--warning" style={{ marginBottom: 0 }}>
                      <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{health.summary}</span>
                    </div>
                  )}

                  <h3 id={`rec-title-${record.id}`}>{record.title}</h3>
                  <p className="parking-muted">
                    <strong>{record.issuingAuthority}</strong> ·{' '}
                    {record.jurisdiction?.municipality
                      ? `${record.jurisdiction.municipality}, ${record.jurisdiction.state}`
                      : record.jurisdiction?.state}
                  </p>
                  <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>{record.summary}</p>

                  {record.conflicts?.length > 0 && (
                    <div className="parking-banner parking-banner--warning" style={{ marginBottom: 0 }}>
                      <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{record.conflicts[0].note}</span>
                    </div>
                  )}

                  {record.tariffs?.length > 0 && !isStale && (
                    <div className="parking-subbox">
                      <strong>Published Base Rates (verify active site/GRAP notices):</strong>
                      <ul>
                        {record.tariffs.map((row) => (
                          <li key={`${record.id}-${row.vehicleType}`}>
                            {VEHICLE_TYPE_LABELS[row.vehicleType] || row.vehicleType}: ₹{row.hourlyRateInr}/hr
                            {row.dailyCapInr ? ` (max ₹${row.dailyCapInr}/day)` : ''}
                            {row.monthlyPassInr ? ` · Monthly pass ₹${row.monthlyPassInr}` : ''}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="parking-subbox">
                    <strong>Official Requirement:</strong>
                    <ul>
                      {(record.officialRequirements || []).map((req, idx) => (
                        <li key={idx}>{req}</li>
                      ))}
                    </ul>
                  </div>

                  {(record.explanatoryTips || []).length > 0 && (
                    <div className="parking-subbox">
                      <strong>Explanatory Tip (not official law):</strong>
                      <ul>
                        {record.explanatoryTips.map((tip, idx) => (
                          <li key={idx}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {(record.maintainerNotes || []).length > 0 && (
                    <div className="parking-subbox">
                      <strong>Maintainer Note:</strong>
                      <ul>
                        {record.maintainerNotes.map((note, idx) => (
                          <li key={idx}>{note}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="parking-muted" style={{ fontSize: '0.8rem' }}>
                    <strong>Source:</strong> {record.source?.title} · Pub date:{' '}
                    {record.source?.publicationDate || 'Not verified'} · Effective date:{' '}
                    {record.source?.effectiveDate || 'Not verified'} · Last verified:{' '}
                    {record.source?.lastVerifiedDate || 'Missing'} · {record.freshness?.label}
                    {record.contacts?.helpline ? ` · Helpline: ${record.contacts.helpline}` : ''}
                    {record.agencyScopeNote ? ` · Scope: ${record.agencyScopeNote}` : ''}
                  </div>

                  <p className="parking-muted" style={{ fontSize: '0.78rem' }}>
                    {matchExplanation}
                  </p>

                  <div className="parking-btn-row" style={{ marginTop: 'auto' }}>
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="parking-link"
                      >
                        Visit official portal (leaves Civic Help Setu)
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    )}
                    <button
                      type="button"
                      className="parking-btn"
                      onClick={() => {
                        setSelectedRecordId(record.id);
                        setStateName(record.jurisdiction?.state?.includes('All India') ? '' : record.jurisdiction?.state || '');
                        setMunicipality(record.jurisdiction?.municipality || '');
                        setActiveTab('receipt');
                      }}
                    >
                      <FileSearch size={14} aria-hidden="true" />
                      Use for receipt check
                    </button>
                    <button
                      type="button"
                      className="parking-btn"
                      onClick={() => {
                        setCorrRecordId(record.id);
                        setActiveTab('correction');
                      }}
                    >
                      <Flag size={14} aria-hidden="true" />
                      Report issue
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* TAB 2: RECEIPT & EVIDENCE CHECK */}
      <div
        id="parking-panel-receipt"
        role="tabpanel"
        aria-labelledby="parking-tab-receipt"
        hidden={activeTab !== 'receipt'}
      >
        <form className="parking-panel" onSubmit={handleRunComparison} aria-labelledby="receipt-form-heading">
          <h2 id="receipt-form-heading">
            {t('parkingDispute.receiptHeading', 'Check Receipt Against Reference or Posted Rate')}
          </h2>
          <p className="parking-muted" style={{ marginBottom: '1rem' }}>
            {PRIVACY_AND_BOUNDARY_NOTICES.neutralObservation}
          </p>

          <div className="parking-grid">
            <div className="parking-field">
              <label htmlFor="issue-type" className="parking-label">Issue category</label>
              <select
                id="issue-type"
                className="parking-select"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              >
                {DISPUTE_ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>{DISPUTE_ISSUE_LABELS[type]}</option>
                ))}
              </select>
            </div>

            <div className="parking-field">
              <label htmlFor="reference-record" className="parking-label">Reference source record</label>
              <select
                id="reference-record"
                className="parking-select"
                value={selectedRecordId}
                onChange={(e) => setSelectedRecordId(e.target.value)}
              >
                <option value="">None (use posted board rate only)</option>
                {catalogRecords.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.id} — {rec.issuingAuthority}
                  </option>
                ))}
              </select>
            </div>

            <div className="parking-field">
              <label htmlFor="incident-date" className="parking-label">Date parked</label>
              <input
                id="incident-date"
                type="date"
                className="parking-input"
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
              />
            </div>

            <div className="parking-field">
              <label htmlFor="state-name" className="parking-label">State / UT</label>
              <input
                id="state-name"
                type="text"
                className="parking-input"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="e.g. Delhi, Maharashtra"
              />
            </div>

            <div className="parking-field">
              <label htmlFor="municipality-name" className="parking-label">Municipal body</label>
              <input
                id="municipality-name"
                type="text"
                className="parking-input"
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                placeholder="e.g. NDMC, MCD, BMC, GHMC"
              />
            </div>

            <div className="parking-field">
              <label htmlFor="lot-landmark" className="parking-label">Parking site landmark (no home address)</label>
              <input
                id="lot-landmark"
                type="text"
                className="parking-input"
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                placeholder="e.g. Outer Circle Block B lot"
              />
            </div>

            <div className="parking-field">
              <label htmlFor="vehicle-type" className="parking-label">Vehicle type</label>
              <select
                id="vehicle-type"
                className="parking-select"
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
              >
                {VEHICLE_TYPES.map((vt) => (
                  <option key={vt} value={vt}>{VEHICLE_TYPE_LABELS[vt]}</option>
                ))}
              </select>
            </div>

            <div className="parking-field">
              <label htmlFor="receipt-mode" className="parking-label">Receipt type</label>
              <select
                id="receipt-mode"
                className="parking-select"
                value={receiptMode}
                onChange={(e) => setReceiptMode(e.target.value)}
              >
                {RECEIPT_MODES.map((mode) => (
                  <option key={mode} value={mode}>{RECEIPT_MODE_LABELS[mode]}</option>
                ))}
              </select>
            </div>

            <div className="parking-field">
              <label htmlFor="duration-hours" className="parking-label">Duration parked (hours)</label>
              <input
                id="duration-hours"
                type="number"
                step="0.25"
                min="0.1"
                max="720"
                className="parking-input"
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
              />
            </div>

            <div className="parking-field">
              <label htmlFor="amount-paid" className="parking-label">Amount charged / paid (₹)</label>
              <input
                id="amount-paid"
                type="number"
                step="1"
                min="0"
                className="parking-input"
                value={amountPaidInr}
                onChange={(e) => setAmountPaidInr(e.target.value)}
                placeholder="e.g. 60"
                required
              />
            </div>

            <div className="parking-field">
              <label htmlFor="posted-rate" className="parking-label">Posted board hourly rate (₹, optional)</label>
              <input
                id="posted-rate"
                type="number"
                step="1"
                min="0"
                className="parking-input"
                value={postedHourlyRateInr}
                onChange={(e) => setPostedHourlyRateInr(e.target.value)}
                placeholder="Enter only if visible on board"
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.9rem' }}>
            <label className="parking-checkbox-row">
              <input
                type="checkbox"
                checked={grapActiveConfirmed}
                onChange={(e) => setGrapActiveConfirmed(e.target.checked)}
              />
              <span>An air-quality / GRAP surge order may be active on this date.</span>
            </label>
            <label className="parking-checkbox-row">
              <input
                type="checkbox"
                checked={commercialFirst30Min}
                onChange={(e) => setCommercialFirst30Min(e.target.checked)}
              />
              <span>This was a commercial mall/multiplex visit of 30 minutes or less.</span>
            </label>
          </div>

          <div className="parking-field" style={{ marginTop: '0.9rem' }}>
            <label htmlFor="observation-notes" className="parking-label">
              Neutral observation notes (no personal IDs, phones, or passwords)
            </label>
            <textarea
              id="observation-notes"
              className="parking-textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={800}
              placeholder="Describe what the rate board showed and what was printed on the receipt."
            />
          </div>

          <div className="parking-btn-row" style={{ marginTop: '1rem' }}>
            <button type="submit" className="parking-btn parking-btn--primary">
              <CheckCircle2 size={16} aria-hidden="true" />
              Compare fee & update draft
            </button>
          </div>
        </form>

        {(piiErrors.length > 0 || piiWarnings.length > 0) && (
          <section className="parking-panel" role="alert">
            {piiErrors.map((err, i) => (
              <p key={`err-${i}`} style={{ color: '#ef4444', margin: '0.25rem 0', fontSize: '0.9rem' }}>
                <strong>Privacy blocker:</strong> {err}
              </p>
            ))}
            {piiWarnings.map((warn, i) => (
              <p key={`warn-${i}`} style={{ color: '#f59e0b', margin: '0.25rem 0', fontSize: '0.9rem' }}>
                <strong>Privacy warning:</strong> {warn}
              </p>
            ))}
          </section>
        )}

        {comparison && (
          <section className="parking-panel" aria-labelledby="comparison-result-heading" role="status">
            <h2 id="comparison-result-heading">Comparison Outcome (Observation Only)</h2>
            <p style={{ fontWeight: 700, margin: '0 0 0.5rem' }}>{comparison.label}</p>
            {comparison.expectedAmountInr !== null && (
              <p className="parking-muted">
                Comparison baseline: ₹{comparison.expectedAmountInr} ({comparison.billedHours} billed hour(s), basis:{' '}
                {comparison.comparisonBasis.replace(/_/g, ' ')}) · Amount entered: ₹{comparison.paidAmountInr}
              </p>
            )}
            {comparison.warnings.length > 0 && (
              <ul className="parking-list">
                {comparison.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}
            {comparison.observations.length > 0 && (
              <ul className="parking-list">
                {comparison.observations.map((o, i) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* Private Local Evidence Section */}
        <section className="parking-panel" aria-labelledby="evidence-heading">
          <h2 id="evidence-heading">
            {t('parkingDispute.evidenceHeading', 'Private Receipt & Tariff Board Evidence')}
          </h2>
          <div className="parking-banner" role="note">
            <ShieldAlert size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Retention & sharing disclosure:</strong> {EVIDENCE_POLICY.retentionNotice}{' '}
              {EVIDENCE_POLICY.metadataNotice}
            </div>
          </div>

          <div className="parking-field">
            <label htmlFor="evidence-upload" className="parking-label">
              Add receipt or rate-board file (JPEG, PNG, WebP, or PDF · max 5 MB · stays local)
            </label>
            <div className="parking-btn-row">
              <label className="parking-btn" htmlFor="evidence-upload">
                <Upload size={15} aria-hidden="true" />
                Select local file
              </label>
              <input
                id="evidence-upload"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleEvidenceUpload}
                className="parking-sr-only"
              />
            </div>
          </div>

          {evidenceError && (
            <div className="parking-banner parking-banner--error" role="alert" style={{ marginTop: '0.8rem' }}>
              <span>{evidenceError}</span>
            </div>
          )}

          {evidenceItems.length > 0 && (
            <div className="parking-grid-cards" style={{ marginTop: '0.9rem' }}>
              {evidenceItems.map((item) => (
                <article key={item.id} className="parking-card">
                  <div className="parking-card-meta">
                    <span className="parking-badge">{item.mimeType}</span>
                    <span className="parking-badge">{item.sizeLabel}</span>
                    <span className={`parking-badge ${item.metadataStripped ? 'parking-badge--verified' : 'parking-badge--warning'}`}>
                      {item.metadataStripped ? 'EXIF stripped locally' : 'Metadata check required'}
                    </span>
                  </div>
                  <strong>{item.name}</strong>
                  {item.previewUrl && (
                    <img
                      src={item.previewUrl}
                      alt={`Local sanitized preview of ${item.name}`}
                      className="parking-preview-img"
                    />
                  )}
                  <p className="parking-muted">{item.exposureNote}</p>
                  <div>
                    <button
                      type="button"
                      className="parking-btn parking-btn--danger"
                      onClick={() => removeEvidence(item.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Authority Routing Map */}
        <section className="parking-panel" aria-labelledby="routing-heading">
          <h2 id="routing-heading">
            <Landmark size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            {t('parkingDispute.routingHeading', 'Responsible Authority Pathway')}
          </h2>
          <p className="parking-muted" style={{ marginBottom: '0.75rem' }}>{authorities.boundaryNote}</p>

          {authorities.tierResponsibilities?.length > 0 && (
            <div style={{ marginBottom: '1rem' }}>
              <h3 style={{ marginBottom: '0.5rem' }}>
                {t('parkingDispute.tierBreakdownHeading', 'Jurisdiction Responsibilities by Government Tier')}
              </h3>
              <div className="parking-tier-grid">
                {authorities.tierResponsibilities.map((tier) => (
                  <article key={tier.level} className="parking-tier-card">
                    <div className="parking-card-meta" style={{ justifyContent: 'space-between' }}>
                      <span className="parking-badge">{tier.level.toUpperCase()}</span>
                      <span className="parking-badge">
                        {tier.recordId || (tier.status === 'unverified_state_portal' ? 'Unverified / check state portal' : 'Site / local body')}
                      </span>
                    </div>
                    <strong style={{ fontSize: '0.88rem' }}>{tier.authority}</strong>
                    <p className="parking-muted" style={{ fontSize: '0.8rem' }}>{tier.scope}</p>
                  </article>
                ))}
              </div>
            </div>
          )}

          <div className="parking-table-wrap">
            <table className="parking-table">
              <thead>
                <tr>
                  <th scope="col">Step</th>
                  <th scope="col">Level</th>
                  <th scope="col">Authority</th>
                  <th scope="col">Purpose</th>
                </tr>
              </thead>
              <tbody>
                {authorities.steps.map((step) => (
                  <tr key={`${step.step}-${step.authority}`}>
                    <td>{step.step}</td>
                    <td>{step.levelLabel}</td>
                    <td>{step.authority}</td>
                    <td>{step.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* TAB 3: SCHEDULE RECONCILIATION, CHECKLIST & CHRONOLOGY (#6107) */}
      <div
        id="parking-panel-reconcile"
        role="tabpanel"
        aria-labelledby="parking-tab-reconcile"
        hidden={activeTab !== 'reconcile'}
      >
        <ParkingReconciliationPanel
          catalogRecords={catalogRecords}
          selectedRecord={selectedRecord}
          reconciliation={reconciliation}
          receiptFieldChecks={receiptFieldChecks}
          onToggleReceiptField={handleToggleReceiptField}
          checklistChecked={checklistChecked}
          onToggleChecklist={handleToggleChecklist}
          chronologyItems={chronologyItems}
          onAddChronology={handleAddChronology}
          onRemoveChronology={handleRemoveChronology}
          onSelectRuleTier={handleSelectRuleTier}
          onOpenReceiptTab={() => setActiveTab('receipt')}
          onOpenSummaryTab={() => setActiveTab('summary')}
          onAnnounce={announce}
        />
      </div>

      {/* TAB 4: DRAFT SUMMARY & CHECKLIST */}
      <div
        id="parking-panel-summary"
        role="tabpanel"
        aria-labelledby="parking-tab-summary"
        hidden={activeTab !== 'summary'}
      >
        <section className="parking-panel" aria-labelledby="summary-heading">
          <h2 id="summary-heading">
            {t('parkingDispute.summaryHeading', 'Editable Summary & Exportable Checklist')}
          </h2>
          <p className="parking-muted" style={{ marginBottom: '0.9rem' }}>
            Save locally without an account (isolated per browser user scope), or download/print with full official source provenance preserved.
          </p>

          {draftNotice && (
            <div className="parking-banner" role="status">
              <span>{draftNotice}</span>
            </div>
          )}

          <div className="parking-btn-row parking-no-print" style={{ marginBottom: '0.9rem' }}>
            <button type="button" className="parking-btn" onClick={rebuildSummary}>
              <ClipboardCheck size={15} aria-hidden="true" />
              Generate / refresh summary
            </button>
            <button type="button" className="parking-btn" onClick={handleSaveDraft}>
              <Save size={15} aria-hidden="true" />
              Save private draft locally
            </button>
            {hasSavedDraft && (
              <>
                <button type="button" className="parking-btn" onClick={handleLoadDraft}>
                  Load saved draft
                </button>
                <button type="button" className="parking-btn parking-btn--danger" onClick={handleDeleteDraft}>
                  <Trash2 size={14} aria-hidden="true" />
                  Clear saved draft
                </button>
              </>
            )}
          </div>

          <div className="parking-field">
            <label htmlFor="editable-summary" className="parking-label">
              Editable draft summary (review and edit before copying or sharing)
            </label>
            <textarea
              id="editable-summary"
              className="parking-textarea parking-summary-textarea"
              value={editedSummary}
              onChange={(e) => {
                setEditedSummary(e.target.value);
                setSummaryReviewed(false);
              }}
              placeholder="Click 'Generate / refresh summary' or complete the Receipt & Evidence Check tab first."
            />
          </div>

          {!summaryPiiGuard.ok && (
            <div className="parking-banner parking-banner--error" role="alert" style={{ marginTop: '0.85rem' }}>
              <ShieldAlert size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Export blocked — personal identifiers detected in edited summary:</strong>{' '}
                {summaryPiiGuard.errors.join(' ')}{' '}
                <button
                  type="button"
                  className="parking-btn"
                  onClick={handleRedactSummaryPii}
                  style={{ marginLeft: '0.5rem' }}
                >
                  Redact sensitive patterns
                </button>
              </div>
            </div>
          )}

          {summaryPiiGuard.warnings.length > 0 && summaryPiiGuard.ok && (
            <div className="parking-banner parking-banner--warning" role="status" style={{ marginTop: '0.85rem' }}>
              <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{summaryPiiGuard.warnings.join(' ')}</span>
            </div>
          )}

          <div style={{ marginTop: '0.9rem' }}>
            <label className="parking-checkbox-row">
              <input
                type="checkbox"
                checked={summaryReviewed}
                onChange={(e) => setSummaryReviewed(e.target.checked)}
                disabled={!editedSummary.trim()}
              />
              <span>
                I have reviewed this draft summary, checked dates and official references, and removed unnecessary personal details before copying or sharing.
              </span>
            </label>
          </div>

          <div className="parking-btn-row parking-no-print" style={{ marginTop: '0.9rem' }}>
            <button
              type="button"
              className="parking-btn parking-btn--primary"
              disabled={!summaryReviewed || !editedSummary.trim() || !summaryPiiGuard.ok}
              onClick={handleCopySummary}
            >
              <Copy size={15} aria-hidden="true" />
              Copy reviewed summary
            </button>
            <button
              type="button"
              className="parking-btn"
              disabled={!summaryReviewed || !editedSummary.trim() || !summaryPiiGuard.ok}
              onClick={handleDownloadTxt}
            >
              <Download size={15} aria-hidden="true" />
              Download TXT
            </button>
            <button
              type="button"
              className="parking-btn"
              disabled={!summaryReviewed || !editedSummary.trim() || !summaryPiiGuard.ok}
              onClick={handleDownloadJson}
            >
              <Download size={15} aria-hidden="true" />
              Download JSON
            </button>
            <button
              type="button"
              className="parking-btn"
              disabled={!summaryReviewed || !editedSummary.trim() || !summaryPiiGuard.ok}
              onClick={() => typeof window !== 'undefined' && window.print?.()}
            >
              <Printer size={15} aria-hidden="true" />
              Print checklist
            </button>
          </div>

          {summaryMeta?.sourceRefs?.length > 0 && (
            <div style={{ marginTop: '1.25rem' }}>
              <h3>Official Destinations (leaves Civic Help Setu)</h3>
              <ul className="parking-list">
                {summaryMeta.sourceRefs.map((ref) => {
                  const href = safeHttpUrl(ref.url);
                  return (
                    <li key={ref.id}>
                      <strong>[{ref.id}] {ref.title}</strong> — {ref.issuingAuthority} (Last verified: {ref.lastVerifiedDate}){' '}
                      {href && (
                        <a href={href} target="_blank" rel="noopener noreferrer" className="parking-link">
                          Open portal (leaves Civic Help Setu)
                          <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* TAB 4: REPORT RECORD ISSUE */}
      <div
        id="parking-panel-correction"
        role="tabpanel"
        aria-labelledby="parking-tab-correction"
        hidden={activeTab !== 'correction'}
      >
        <form className="parking-panel" onSubmit={handleCorrectionSubmit} aria-labelledby="correction-heading">
          <h2 id="correction-heading">
            {t('parkingDispute.correctionHeading', 'Report an Outdated Record or Appeal Automated Classification')}
          </h2>
          <p className="parking-muted" style={{ marginBottom: '0.9rem' }}>
            Use this form if a tariff circular, authority mapping, or official link looks wrong — or to appeal an automated discrepancy or jurisdiction classification. Submissions are rate-limited, require zero personal data, and queue for maintainer review; they do NOT submit a parking complaint.
          </p>

          {corrFeedback && (
            <div
              className={`parking-banner ${
                corrStatus === 'error' ? 'parking-banner--error' : 'parking-banner--success'
              }`}
              role={corrStatus === 'error' ? 'alert' : 'status'}
            >
              <span>{corrFeedback}</span>
            </div>
          )}

          <div className="parking-grid">
            <div className="parking-field">
              <label htmlFor="corr-submission-kind" className="parking-label">Request type</label>
              <select
                id="corr-submission-kind"
                className="parking-select"
                value={corrSubmissionKind}
                onChange={(e) => {
                  const nextKind = e.target.value;
                  setCorrSubmissionKind(nextKind);
                  if (nextKind === 'record_correction' && corrRecordId === 'CASE-CLASSIFICATION') {
                    setCorrRecordId(catalogRecords[0]?.id || 'PRK-DEL-NDMC-001');
                  }
                }}
              >
                {CORRECTION_SUBMISSION_KINDS.map((kind) => (
                  <option key={kind} value={kind}>{CORRECTION_SUBMISSION_KIND_LABELS[kind]}</option>
                ))}
              </select>
            </div>

            {corrSubmissionKind === 'classification_appeal' && (
              <div className="parking-field">
                <label htmlFor="corr-appeal-target" className="parking-label">Appeal focus</label>
                <select
                  id="corr-appeal-target"
                  className="parking-select"
                  value={corrAppealTarget}
                  onChange={(e) => setCorrAppealTarget(e.target.value)}
                >
                  {APPEAL_TARGETS.map((target) => (
                    <option key={target} value={target}>{APPEAL_TARGET_LABELS[target]}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="parking-field">
              <label htmlFor="corr-record-id" className="parking-label">Record ID</label>
              <select
                id="corr-record-id"
                className="parking-select"
                value={corrRecordId}
                onChange={(e) => setCorrRecordId(e.target.value)}
              >
                {corrSubmissionKind === 'classification_appeal' && (
                  <option value="CASE-CLASSIFICATION">CASE-CLASSIFICATION — Automated classification / routing</option>
                )}
                {catalogRecords.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.id} — {rec.issuingAuthority}
                  </option>
                ))}
              </select>
            </div>

            <div className="parking-field">
              <label htmlFor="corr-reason" className="parking-label">Reason</label>
              <select
                id="corr-reason"
                className="parking-select"
                value={corrReason}
                onChange={(e) => setCorrReason(e.target.value)}
              >
                {CORRECTION_REASONS.map((r) => (
                  <option key={r} value={r}>{CORRECTION_REASON_LABELS[r]}</option>
                ))}
              </select>
            </div>

            <div className="parking-field">
              <label htmlFor="corr-url" className="parking-label">Official HTTPS reference URL (optional)</label>
              <input
                id="corr-url"
                type="url"
                className="parking-input"
                value={corrUrl}
                onChange={(e) => setCorrUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="parking-field" style={{ marginTop: '0.9rem' }}>
            <label htmlFor="corr-details" className="parking-label">
              What should be corrected? (10–1200 chars · no names, phones, or IDs)
            </label>
            <textarea
              id="corr-details"
              className="parking-textarea"
              minLength={10}
              maxLength={1200}
              required
              value={corrDetails}
              onChange={(e) => setCorrDetails(e.target.value)}
              placeholder="Describe the discrepancy with the official portal or circular."
            />
          </div>

          <div className="parking-btn-row" style={{ marginTop: '0.9rem' }}>
            <button
              type="submit"
              className="parking-btn parking-btn--primary"
              disabled={corrStatus === 'submitting'}
            >
              <Flag size={15} aria-hidden="true" />
              {corrStatus === 'submitting' ? 'Submitting...' : 'Queue correction request'}
            </button>
          </div>
        </form>
      </div>

      {/* TAB 5: MAINTAINER REVIEW */}
      <div
        id="parking-panel-review"
        role="tabpanel"
        aria-labelledby="parking-tab-review"
        hidden={activeTab !== 'review'}
      >
        <ParkingSourceReviewQueue
          onAnnounce={announce}
          onReviewUpdated={refreshCatalog}
        />
      </div>
    </div>
  );
}
