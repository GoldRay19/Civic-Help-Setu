import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Filter,
  Info,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader';
import UntranslatedBadge from '../../components/common/UntranslatedBadge';
import { useOptionalAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  AUDIT_CHECKLIST_ITEMS,
  AUDIT_DIMENSIONS,
  AUDIT_DIMENSION_LABELS,
  AUTHORITY_LEVEL_LABELS,
  CORRECTION_REASON_LABELS,
  CORRECTION_REASONS,
  FIELD_DATA_STATUS_LABELS,
  FRESHNESS_TIER_LABELS,
  MAX_AUDIT_EVIDENCE_COUNT,
  RECORD_TYPE_LABELS,
  SEARCH_CATEGORY_LABELS,
  SORT_OPTIONS,
  SORT_OPTION_LABELS,
  VERIFICATION_STATUS,
  VERIFICATION_STATUS_LABELS,
} from '../../constants/toiletAuditSchema';
import { TOILET_AUDIT_CATALOG } from '../../data/toiletAuditCatalog';
import {
  applyReviewOverlay,
  buildEditableSummary,
  detectSensitiveContent,
  resolveAuthorityMapping,
  searchAndFilterRecords,
} from '../../services/toiletAuditEngine';
import {
  PDF_METADATA_EXPOSURE_NOTE,
  VISIBLE_PIXEL_EXPOSURE_NOTE,
  clearScopedDraft,
  loadScopedDraft,
  saveScopedDraft,
  validateAndSanitizeEvidence,
} from '../../services/toiletAuditStorage';
import { fetchAuditOverlay, submitCorrectionRequest } from '../../services/toiletAuditClient';
import { safeHttpUrl } from '../../utils/safeContent';
import AuditReviewQueue from './AuditReviewQueue';
import './toiletAudit.css';

const TABS = [
  { id: 'directory', labelKey: 'toiletAuditNetwork.tabs.directory', fallback: '1. Directory & Source Audit' },
  { id: 'checklist', labelKey: 'toiletAuditNetwork.tabs.checklist', fallback: '2. Checklist & Private Evidence' },
  { id: 'summary', labelKey: 'toiletAuditNetwork.tabs.summary', fallback: '3. Summary, Export & Corrections' },
  { id: 'review', labelKey: 'toiletAuditNetwork.tabs.review', fallback: '4. Maintainer Review Queue' },
];

function ExternalOfficialLink({ url, label }) {
  const safe = safeHttpUrl(url);
  if (!safe) {
    return <span>{label || 'Official URL unavailable'}</span>;
  }
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className="tan-ext-link"
    >
      <span>{label || safe}</span>
      <ExternalLink size={13} aria-hidden="true" />
      <span style={{ fontSize: '0.76rem', fontWeight: 500 }}>(leaves Civic Help Setu)</span>
    </a>
  );
}

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ToiletAuditWorkspace({
  initialOverlayFetch = fetchAuditOverlay,
  initialCorrectionSubmit = submitCorrectionRequest,
  referenceNow,
} = {}) {
  const auth = useOptionalAuth();
  const { t, isPlainLanguage } = useLanguage();
  const userId = auth?.user?.id || null;

  const [activeTab, setActiveTab] = useState('directory');
  const tabRefs = useRef({});

  // Live catalog overlay status
  const [overlayState, setOverlayState] = useState('loading');
  const [overlayMessage, setOverlayMessage] = useState('');
  const [catalog, setCatalog] = useState(() => applyReviewOverlay({
    records: TOILET_AUDIT_CATALOG,
    ...(referenceNow ? { now: referenceNow } : {}),
  }));

  // Search & combined filter controls
  const [query, setQuery] = useState('');
  const [authorityLevel, setAuthorityLevel] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [category, setCategory] = useState('all');
  const [recordType, setRecordType] = useState('all');
  const [verificationStatus, setVerificationStatus] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [sortBy, setSortBy] = useState(SORT_OPTIONS.RELEVANCE);

  // Checklist & private local evidence (no login required)
  const [selectedRecordId, setSelectedRecordId] = useState(TOILET_AUDIT_CATALOG[0]?.id || '');
  const [issueCategory, setIssueCategory] = useState(AUDIT_DIMENSIONS.CLEANLINESS);
  const [observationDate, setObservationDate] = useState('');
  const [checkedItems, setCheckedItems] = useState([]);
  const [observationNotes, setObservationNotes] = useState('');
  const [evidenceItems, setEvidenceItems] = useState([]);
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const [evidenceError, setEvidenceError] = useState('');
  const [draftStatus, setDraftStatus] = useState('');

  // Summary, mandatory review gate & export
  const [summaryText, setSummaryText] = useState(() => buildEditableSummary({
    record: applyReviewOverlay({
      records: [TOILET_AUDIT_CATALOG[0]],
      ...(referenceNow ? { now: referenceNow } : {}),
    })[0] || null,
    issueCategory: AUDIT_DIMENSIONS.CLEANLINESS,
    ...(referenceNow ? { now: referenceNow } : {}),
  }));
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [exportStatus, setExportStatus] = useState('');

  // Zero-PII record correction form
  const [corrRecordId, setCorrRecordId] = useState(TOILET_AUDIT_CATALOG[0]?.id || '');
  const [corrReason, setCorrReason] = useState(CORRECTION_REASONS[0]);
  const [corrUrl, setCorrUrl] = useState('');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrTrap, setCorrTrap] = useState('');
  const [corrBusy, setCorrBusy] = useState(false);
  const [corrError, setCorrError] = useState('');
  const [corrReceipt, setCorrReceipt] = useState(null);

  const loadOverlay = useCallback(async () => {
    setOverlayState('loading');
    setOverlayMessage('');
    const result = await initialOverlayFetch();
    if (result.state === 'ok' && Array.isArray(result.data?.records) && result.data.records.length > 0) {
      setCatalog(result.data.records);
      setOverlayState('ok');
      return;
    }
    if (result.state === 'partial') {
      if (Array.isArray(result.data?.records) && result.data.records.length > 0) {
        setCatalog(result.data.records);
      }
      setOverlayState('partial');
      setOverlayMessage(result.message || 'Live maintainer review overlay is unavailable; showing bundled catalog records.');
      return;
    }
    setOverlayState(result.state === 'server_error' ? 'server_error' : 'network_error');
    setOverlayMessage(result.message || 'Showing bundled offline-safe catalog records.');
  }, [initialOverlayFetch]);

  useEffect(() => {
    loadOverlay();
  }, [loadOverlay]);

  const availableStates = useMemo(() => (
    Array.from(new Set(catalog.map((rec) => rec.jurisdiction?.state).filter(Boolean))).sort()
  ), [catalog]);

  const results = useMemo(() => searchAndFilterRecords(catalog, {
    query,
    authorityLevel,
    state: stateFilter,
    category,
    recordType,
    verificationStatus,
    freshnessFilter,
    sortBy,
  }), [catalog, query, authorityLevel, stateFilter, category, recordType, verificationStatus, freshnessFilter, sortBy]);

  const selectedRecord = useMemo(
    () => catalog.find((rec) => rec.id === selectedRecordId) || null,
    [catalog, selectedRecordId],
  );

  const authoritySteps = useMemo(() => (
    resolveAuthorityMapping(Object.values(AUDIT_DIMENSIONS).includes(category) ? category : null)
  ), [category]);

  const notesPiiHits = useMemo(() => detectSensitiveContent(observationNotes), [observationNotes]);

  const activeFilters = useMemo(() => {
    const chips = [];
    if (query.trim()) chips.push({ key: 'query', label: `Search: "${query.trim()}"`, clear: () => setQuery('') });
    if (authorityLevel !== 'all') chips.push({ key: 'auth', label: `Authority: ${AUTHORITY_LEVEL_LABELS[authorityLevel]}`, clear: () => setAuthorityLevel('all') });
    if (stateFilter !== 'all') chips.push({ key: 'state', label: `State: ${stateFilter}`, clear: () => setStateFilter('all') });
    if (category !== 'all') chips.push({ key: 'cat', label: `Category: ${SEARCH_CATEGORY_LABELS[category]}`, clear: () => setCategory('all') });
    if (recordType !== 'all') chips.push({ key: 'type', label: `Type: ${RECORD_TYPE_LABELS[recordType]}`, clear: () => setRecordType('all') });
    if (verificationStatus !== 'all') chips.push({ key: 'status', label: `Status: ${VERIFICATION_STATUS_LABELS[verificationStatus]}`, clear: () => setVerificationStatus('all') });
    if (freshnessFilter !== 'all') {
      chips.push({
        key: 'fresh',
        label: freshnessFilter === 'current_verified' ? 'Freshness: Current verified only' : 'Freshness: Flagged / stale only',
        clear: () => setFreshnessFilter('all'),
      });
    }
    return chips;
  }, [query, authorityLevel, stateFilter, category, recordType, verificationStatus, freshnessFilter]);

  const resetFilters = () => {
    setQuery('');
    setAuthorityLevel('all');
    setStateFilter('all');
    setCategory('all');
    setRecordType('all');
    setVerificationStatus('all');
    setFreshnessFilter('all');
    setSortBy(SORT_OPTIONS.RELEVANCE);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const target = TABS[nextIndex];
      setActiveTab(target.id);
      tabRefs.current[target.id]?.focus();
    }
  };

  const toggleChecklistItem = (id) => {
    setCheckedItems((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
    setReviewConfirmed(false);
  };

  const regenerateSummary = (overrideRecord = null) => {
    const rec = overrideRecord || selectedRecord;
    setSummaryText(buildEditableSummary({
      record: rec,
      issueCategory,
      observationDate,
      checkedItems,
      observationNotes,
      evidenceInventory: evidenceItems,
      ...(referenceNow ? { now: referenceNow } : {}),
    }));
    setReviewConfirmed(false);
    setExportStatus('Summary regenerated from current checklist. Review before copying or exporting.');
  };

  const handleAuditRecord = (record) => {
    setSelectedRecordId(record.id);
    setCorrRecordId(record.id);
    setSummaryText(buildEditableSummary({
      record,
      issueCategory,
      observationDate,
      checkedItems,
      observationNotes,
      evidenceInventory: evidenceItems,
      ...(referenceNow ? { now: referenceNow } : {}),
    }));
    setReviewConfirmed(false);
    setActiveTab('checklist');
    tabRefs.current.checklist?.focus();
  };

  const handleEvidenceChange = async (event) => {
    setEvidenceError('');
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (evidenceItems.length >= MAX_AUDIT_EVIDENCE_COUNT) {
      setEvidenceError(`Maximum of ${MAX_AUDIT_EVIDENCE_COUNT} local evidence items reached.`);
      return;
    }
    setEvidenceBusy(true);
    try {
      const result = await validateAndSanitizeEvidence(file);
      if (!result.ok) {
        setEvidenceError(result.reason || 'File was rejected.');
        return;
      }
      setEvidenceItems((prev) => [...prev, result.item]);
      setReviewConfirmed(false);
    } finally {
      setEvidenceBusy(false);
    }
  };

  const removeEvidence = (id) => {
    setEvidenceItems((prev) => prev.filter((ev) => ev.id !== id));
    setReviewConfirmed(false);
  };

  const handleSaveDraft = () => {
    const res = saveScopedDraft(userId, {
      selectedRecordId,
      issueCategory,
      observationDate,
      checkedItems,
      observationNotes,
      editableSummary: summaryText,
      evidenceInventory: evidenceItems,
    });
    if (res.ok) {
      setDraftStatus(`Draft saved locally in this browser (${userId ? 'account-scoped' : 'guest scope'}). Raw image bytes are not stored.`);
    } else {
      setDraftStatus(res.reason || 'Could not save draft.');
    }
  };

  const handleLoadDraft = () => {
    const res = loadScopedDraft(userId);
    if (!res.ok) {
      setDraftStatus(res.reason || 'Saved draft could not be loaded.');
      return;
    }
    if (!res.draft) {
      setDraftStatus('No saved draft found for your current browser scope.');
      return;
    }
    if (res.draft.selectedRecordId) setSelectedRecordId(res.draft.selectedRecordId);
    if (res.draft.issueCategory) setIssueCategory(res.draft.issueCategory);
    setObservationDate(res.draft.observationDate || '');
    setCheckedItems(Array.isArray(res.draft.checkedItems) ? res.draft.checkedItems : []);
    setObservationNotes(res.draft.observationNotes || '');
    setEvidenceItems(Array.isArray(res.draft.evidenceInventory) ? res.draft.evidenceInventory : []);
    if (res.draft.editableSummary) setSummaryText(res.draft.editableSummary);
    setReviewConfirmed(false);
    setDraftStatus(`Loaded saved draft from ${res.draft.savedAt?.slice(0, 10) || 'local storage'}. Review before exporting.`);
  };

  const handleClearDraft = () => {
    clearScopedDraft(userId);
    setCheckedItems([]);
    setObservationNotes('');
    setObservationDate('');
    setEvidenceItems([]);
    setReviewConfirmed(false);
    setDraftStatus('Cleared saved browser draft for your current scope.');
  };

  const handleCopySummary = async () => {
    if (!reviewConfirmed) return;
    try {
      await navigator.clipboard.writeText(summaryText);
      setExportStatus('Reviewed summary copied to clipboard. Remember: it has NOT been submitted.');
    } catch {
      setExportStatus('Clipboard unavailable; select and copy the summary text manually.');
    }
  };

  const handleDownloadTxt = () => {
    if (!reviewConfirmed) return;
    downloadBlob(summaryText, `public-toilet-audit-${selectedRecordId || 'draft'}.txt`, 'text/plain;charset=utf-8');
    setExportStatus('Downloaded reviewed TXT summary with official source context.');
  };

  const handleDownloadJson = () => {
    if (!reviewConfirmed) return;
    const bundle = {
      schemaVersion: '2.0.0',
      exportedAs: 'personal_unverified_observation',
      submittedToGovernment: false,
      issueCategory,
      observationDate: observationDate || null,
      sourceContext: selectedRecord
        ? {
            id: selectedRecord.id,
            title: selectedRecord.title,
            issuingAuthority: selectedRecord.source?.issuingAuthority,
            jurisdiction: selectedRecord.source?.jurisdiction,
            url: selectedRecord.source?.url,
            publicationDate: selectedRecord.source?.publicationDate,
            lastVerifiedDate: selectedRecord.source?.lastVerifiedDate,
            verificationStatus: selectedRecord.verificationStatus,
            freshness: selectedRecord.freshness,
          }
        : null,
      checkedItems,
      evidenceInventory: evidenceItems.map(({ sanitizedName, mimeType, byteLength, metadataStripped, metadataNotice }) => ({
        sanitizedName,
        mimeType,
        byteLength,
        metadataStripped,
        metadataNotice,
      })),
      reviewedSummary: summaryText,
    };
    downloadBlob(JSON.stringify(bundle, null, 2), `public-toilet-audit-${selectedRecordId || 'draft'}.json`, 'application/json;charset=utf-8');
    setExportStatus('Downloaded reviewed JSON checklist preserving official provenance.');
  };

  const handlePrint = () => {
    if (!reviewConfirmed) return;
    window.print();
  };

  const handleCorrectionSubmit = async (event) => {
    event.preventDefault();
    setCorrError('');
    setCorrReceipt(null);
    const hits = detectSensitiveContent(corrSummary);
    if (hits.length > 0) {
      setCorrError(`Remove personal or sensitive details before queuing: ${hits.map((h) => h.label).join(', ')}.`);
      return;
    }
    if (corrSummary.trim().length < 10) {
      setCorrError('Provide a factual description (at least 10 characters).');
      return;
    }
    setCorrBusy(true);
    try {
      const res = await initialCorrectionSubmit({
        recordId: corrRecordId,
        reasonCode: corrReason,
        referenceUrl: corrUrl.trim(),
        summary: corrSummary.trim(),
        website_trap: corrTrap,
      });
      if (!res.ok) {
        setCorrError(res.error || 'Could not queue correction request.');
        return;
      }
      setCorrReceipt(res.data);
      setCorrSummary('');
      setCorrUrl('');
    } finally {
      setCorrBusy(false);
    }
  };

  const isUnavailableSearch = results.length === 0 && (query.trim().length > 0 || stateFilter !== 'all');

  return (
    <div className="tan-shell">
      <StandardPageHeader
        eyebrow={t('toiletAuditNetwork.eyebrow', 'Civic Sanitation Audit Network · #4317')}
        badgeText={t('toiletAuditNetwork.badge', 'Source-Verified · Zero-PII · Not a Submission Portal')}
        badgeType="accent"
        title={isPlainLanguage
          ? 'Check Public Toilets & Report Maintenance Gaps'
          : t('toiletAuditNetwork.title', 'Public Toilet Availability, Accessibility & Maintenance Audit Network')}
        subtitle={t(
          'toiletAuditNetwork.subtitle',
          'Search authoritative public toilet standards, multi-state facility audit records, and official authority pathways; prepare neutral checklists and private local evidence; and queue source corrections for maintainer review.',
        )}
      />

      <UntranslatedBadge />

      <nav className="tan-crosslinks tan-no-print" aria-label="Related public toilet tools">
        <a href="/public-toilets" className="tan-crosslink">Status Board &amp; Map</a>
        <a href="/public-toilet-reporter" className="tan-crosslink">Quick Anonymous Reporter</a>
        <a href="/toilet-inspections" className="tan-crosslink">Staff Inspection Workflow</a>
        <a href="/services/public-toilet-directory" className="tan-crosslink">Service Guide</a>
      </nav>

      <div className="tan-notice tan-notice--info" role="note">
        <Info size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
        <div>
          <strong>Directory &amp; preparation workspace only:</strong> This page{' '}
          <strong>does not confirm live availability</strong> and{' '}
          <strong>does not submit complaints or applications</strong> to any government body.
          Submit official grievances directly via your municipal portal, Swachhata-MoHUA (1969), or
          CPGRAMS.
        </div>
      </div>

      {overlayState === 'loading' && (
        <div role="status" aria-live="polite" className="tan-notice tan-notice--info">
          <RefreshCw size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>Checking live maintainer review overlay (bundled offline-safe catalog ready below)...</span>
        </div>
      )}

      {overlayState === 'partial' && (
        <div role="status" aria-live="polite" className="tan-notice tan-notice--warning">
          <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ flex: 1 }}>
            <strong>Partial data:</strong> {overlayMessage}
          </div>
          <button type="button" className="tan-btn" onClick={loadOverlay}>Retry</button>
        </div>
      )}

      {(overlayState === 'network_error' || overlayState === 'server_error') && (
        <div role="alert" className="tan-notice tan-notice--danger">
          <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ flex: 1 }}>
            <strong>{overlayState === 'server_error' ? 'Server error:' : 'Network unavailable:'}</strong>{' '}
            {overlayMessage}
          </div>
          <button type="button" className="tan-btn" onClick={loadOverlay}>Retry</button>
        </div>
      )}

      <div role="tablist" aria-label="Public toilet audit network sections" className="tan-tablist">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => { tabRefs.current[tab.id] = el; }}
            id={`tan-tab-${tab.id}`}
            type="button"
            role="tab"
            className="tan-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`tan-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {t(tab.labelKey, tab.fallback)}
          </button>
        ))}
      </div>

      {/* PANEL 1: DIRECTORY & SOURCE AUDIT */}
      <div
        id="tan-panel-directory"
        role="tabpanel"
        aria-labelledby="tan-tab-directory"
        hidden={activeTab !== 'directory'}
        style={{ display: activeTab === 'directory' ? 'flex' : 'none', flexDirection: 'column', gap: '1rem' }}
      >
        <section className="tan-panel" aria-labelledby="tan-authorities-heading">
          <h2 id="tan-authorities-heading" className="tan-panel-title">
            <ShieldCheck size={18} aria-hidden="true" /> Authority Mapping Across Workflow Steps
          </h2>
          <p className="tan-muted" style={{ marginTop: '0.35rem', marginBottom: '0.85rem' }}>
            Each audit step maps to the responsible Central, State, District, Municipal, or
            Institutional authority. Selecting a dimension filter highlights matching steps.
          </p>
          <div className="tan-authority-grid">
            {authoritySteps.map((step) => (
              <article
                key={step.id}
                className={`tan-authority-card ${step.highlighted ? 'tan-authority-card--highlighted' : ''}`}
              >
                <div className="tan-badge-row">
                  <span className="tan-badge">Step {step.stepNumber}</span>
                  <span className="tan-badge">{step.levelLabel}</span>
                </div>
                <strong style={{ fontSize: '0.92rem' }}>{step.title}</strong>
                <span className="tan-muted">{step.authorityName}</span>
                <ExternalOfficialLink url={step.destinationUrl} label={step.destinationLabel} />
                <span className="tan-muted" style={{ fontSize: '0.8rem' }}>{step.boundaryNote}</span>
              </article>
            ))}
          </div>
        </section>

        <section className="tan-panel" aria-labelledby="tan-search-heading">
          <div className="tan-panel-header">
            <h2 id="tan-search-heading" className="tan-panel-title">
              <Filter size={18} aria-hidden="true" /> Search &amp; Combined Filters
            </h2>
            <button type="button" className="tan-btn" onClick={resetFilters}>
              <RotateCcw size={14} aria-hidden="true" /> Reset all filters
            </button>
          </div>

          <div className="tan-field">
            <label htmlFor="tan-search-input">Search by plain-language phrase, authority, location, category, or record ID</label>
            <div className="tan-search-wrap">
              <Search size={16} className="tan-search-icon" aria-hidden="true" />
              <input
                id="tan-search-input"
                type="search"
                className="tan-input tan-input--search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. wheelchair ramp, BBMP, Dadar, PTA-IN-MOHUA-001"
              />
            </div>
          </div>

          <div className="tan-filters-grid">
            <div className="tan-field">
              <label htmlFor="tan-filter-authority">Authority level</label>
              <select
                id="tan-filter-authority"
                className="tan-select"
                value={authorityLevel}
                onChange={(e) => setAuthorityLevel(e.target.value)}
              >
                <option value="all">All authority levels</option>
                {Object.entries(AUTHORITY_LEVEL_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>

            <div className="tan-field">
              <label htmlFor="tan-filter-state">State / UT</label>
              <select
                id="tan-filter-state"
                className="tan-select"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
              >
                <option value="all">All covered states / UTs</option>
                {availableStates.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div className="tan-field">
              <label htmlFor="tan-filter-category">Audit category</label>
              <select
                id="tan-filter-category"
                className="tan-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="all">All categories</option>
                {Object.entries(SEARCH_CATEGORY_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>

            <div className="tan-field">
              <label htmlFor="tan-filter-type">Record type</label>
              <select
                id="tan-filter-type"
                className="tan-select"
                value={recordType}
                onChange={(e) => setRecordType(e.target.value)}
              >
                <option value="all">All record types</option>
                {Object.entries(RECORD_TYPE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>

            <div className="tan-field">
              <label htmlFor="tan-filter-status">Verification status</label>
              <select
                id="tan-filter-status"
                className="tan-select"
                value={verificationStatus}
                onChange={(e) => setVerificationStatus(e.target.value)}
              >
                <option value="all">All statuses</option>
                {Object.entries(VERIFICATION_STATUS_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>

            <div className="tan-field">
              <label htmlFor="tan-filter-freshness">Freshness filter</label>
              <select
                id="tan-filter-freshness"
                className="tan-select"
                value={freshnessFilter}
                onChange={(e) => setFreshnessFilter(e.target.value)}
              >
                <option value="all">Show all (flag stale &amp; conflicts)</option>
                <option value="current_verified">Current verified sources only</option>
                <option value="flagged_stale">Flagged / stale records only</option>
              </select>
            </div>

            <div className="tan-field">
              <label htmlFor="tan-filter-sort">Sort order</label>
              <select
                id="tan-filter-sort"
                className="tan-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                {Object.entries(SORT_OPTION_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>
          </div>

          {activeFilters.length > 0 && (
            <div className="tan-chip-row" aria-label="Active filters">
              {activeFilters.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  className="tan-chip"
                  onClick={chip.clear}
                  aria-label={`Remove ${chip.label} filter`}
                >
                  <span>{chip.label}</span>
                  <span aria-hidden="true">×</span>
                </button>
              ))}
            </div>
          )}

          <p aria-live="polite" style={{ marginTop: '0.85rem', marginBottom: 0, fontSize: '0.88rem', fontWeight: 600 }}>
            Showing {results.length} of {catalog.length} catalog records (ordered by {SORT_OPTION_LABELS[sortBy]}).
          </p>

          {overlayState === 'loading' && catalog.length === 0 && (
            <div role="status" aria-label="Loading catalog">
              <div className="tan-skeleton" />
              <div className="tan-skeleton" />
            </div>
          )}

          {results.length === 0 && (
            <div className="tan-empty" style={{ marginTop: '1rem' }}>
              <AlertTriangle size={28} aria-hidden="true" />
              <strong>
                {isUnavailableSearch
                  ? 'Authority or locality not currently covered in this catalog'
                  : 'No records match the current combined filters'}
              </strong>
              <p className="tan-muted" style={{ maxWidth: '58ch' }}>
                {isUnavailableSearch
                  ? 'We do not guess contact URLs, hours, or fees for unlisted municipalities. Check Swachh Bharat Mission (Urban) or helpline 1969, or reset filters to browse covered states.'
                  : 'Clear one or more active filters to view available records.'}
              </p>
              <ExternalOfficialLink url="https://sbmurban.org/" label="Swachh Bharat Mission (Urban) Portal" />
              <button type="button" className="tan-btn" onClick={resetFilters}>Reset all filters</button>
            </div>
          )}

          <div className="tan-results-list">
            {results.map(({ record, matchedFields, matchDisclaimer }) => {
              const isStale = Boolean(record.freshness?.isStale);
              const isConflicting = record.verificationStatus === VERIFICATION_STATUS.CONFLICTING;
              const isCurrentVerified = Boolean(record.freshness?.canPresentAsCurrentVerified);
              const badgeClass = isConflicting
                ? 'tan-badge tan-badge--danger'
                : isCurrentVerified
                  ? 'tan-badge tan-badge--verified'
                  : 'tan-badge tan-badge--warning';

              return (
                <article key={record.id} className="tan-record-card" aria-labelledby={`rec-title-${record.id}`}>
                  <div className="tan-record-header">
                    <div style={{ minWidth: 0, flex: '1 1 280px' }}>
                      <div className="tan-badge-row">
                        <span className="tan-badge"><code>{record.id}</code></span>
                        <span className="tan-badge">v{record.schemaVersion} · rev {record.revision || record.recordVersion || 1}</span>
                        <span className={badgeClass}>
                          {isCurrentVerified ? (
                            <CheckCircle2 size={13} aria-hidden="true" />
                          ) : (
                            <AlertTriangle size={13} aria-hidden="true" />
                          )}
                          {isConflicting
                            ? 'Conflicting sources — verify before acting'
                            : isStale
                              ? 'Stale — not shown as current verified fact'
                              : (VERIFICATION_STATUS_LABELS[record.verificationStatus] || record.verificationStatus)}
                        </span>
                        <span className="tan-badge">{AUTHORITY_LEVEL_LABELS[record.authorityLevel]}</span>
                      </div>
                      <h3 id={`rec-title-${record.id}`} className="tan-record-title">
                        {isPlainLanguage && record.plainLanguageTitle ? record.plainLanguageTitle : record.title}
                      </h3>
                      <p className="tan-muted" style={{ marginTop: '0.2rem' }}>
                        {record.jurisdiction?.state}
                        {record.jurisdiction?.municipality ? ` · ${record.jurisdiction.municipality}` : ''}
                        {record.jurisdiction?.ward ? ` · ${record.jurisdiction.ward}` : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      className="tan-btn tan-btn--primary tan-no-print"
                      onClick={() => handleAuditRecord(record)}
                    >
                      <ClipboardCheck size={15} aria-hidden="true" /> Audit in Checklist
                    </button>
                  </div>

                  {(isStale || isConflicting) && (
                    <div className={`tan-notice ${isConflicting ? 'tan-notice--danger' : 'tan-notice--warning'}`} role="note">
                      <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <div>
                        <strong>{isConflicting ? 'Conflict flagged:' : 'Freshness warning:'}</strong>{' '}
                        {isConflicting ? record.conflictNote : record.freshness?.reason}
                      </div>
                    </div>
                  )}

                  <div className="tan-notice tan-notice--info" role="note" style={{ fontSize: '0.82rem' }}>
                    <Info size={15} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>
                      <strong>Why this matched:</strong> {matchedFields.join(', ')}. {matchDisclaimer}
                    </span>
                  </div>

                  <div className="tan-subblock">
                    <h4>Source Provenance</h4>
                    <p style={{ margin: '0 0 0.35rem' }}>
                      <strong>{record.source?.title}</strong> — {record.source?.issuingAuthority} ({record.source?.jurisdiction})
                    </p>
                    <p className="tan-muted" style={{ marginBottom: '0.35rem' }}>
                      <strong>Publication date:</strong>{' '}
                      {record.source?.publicationDate || `Not verified — ${record.source?.publicationDateNote || 'check official portal'}`}
                      {' · '}
                      <strong>Last verified:</strong> {record.source?.lastVerifiedDate || 'Missing'}
                      {' · '}
                      <strong>Window:</strong> {FRESHNESS_TIER_LABELS[record.freshnessTier]}
                    </p>
                    <ExternalOfficialLink url={record.source?.url} label={record.source?.url} />
                    {record.fieldStatuses && Object.keys(record.fieldStatuses).length > 0 && (
                      <div className="tan-badge-row" style={{ marginTop: '0.5rem' }}>
                        {Object.entries(record.fieldStatuses).map(([field, st]) => (
                          <span key={field} className="tan-badge">
                            {field}: {FIELD_DATA_STATUS_LABELS[st] || st}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {record.dimensionSummaries && (
                    <div className="tan-dimensions-grid" aria-label="Six audit dimensions">
                      {Object.entries(AUDIT_DIMENSION_LABELS).map(([dim, label]) => (
                        <div key={dim} className="tan-dimension-box">
                          <strong>{label}</strong>
                          <p className="tan-muted" style={{ marginTop: '0.2rem' }}>
                            {record.dimensionSummaries[dim] || 'Not recorded — mark unverified on site.'}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="tan-blocks-grid">
                    <div className="tan-subblock">
                      <h4>Official Requirements</h4>
                      {record.officialRequirements?.length > 0 ? (
                        <ul>
                          {record.officialRequirements.map((item, i) => <li key={i}>{item}</li>)}
                        </ul>
                      ) : (
                        <p className="tan-muted">No statutory text reproduced; consult cited official source.</p>
                      )}
                      {record.procedure && (
                        <p className="tan-muted" style={{ marginTop: '0.4rem' }}>
                          <strong>Procedure:</strong> {record.procedure}
                        </p>
                      )}
                      {record.fees && (
                        <p className="tan-muted" style={{ marginTop: '0.25rem' }}>
                          <strong>Fees:</strong> {record.fees}
                        </p>
                      )}
                    </div>

                    <div className="tan-subblock">
                      <h4>Explanatory Tips (Non-Binding)</h4>
                      {record.explanatoryTips?.length > 0 ? (
                        <ul>
                          {record.explanatoryTips.map((item, i) => <li key={i}>{item}</li>)}
                        </ul>
                      ) : (
                        <p className="tan-muted">No tips recorded.</p>
                      )}
                    </div>

                    <div className="tan-subblock">
                      <h4>User Observations (Unverified)</h4>
                      {record.userObservations?.length > 0 ? (
                        <ul>
                          {record.userObservations.map((item, i) => <li key={i}>{item}</li>)}
                        </ul>
                      ) : (
                        <p className="tan-muted">
                          No public user observations stored here. Quick local logs live separately at{' '}
                          <a href="/public-toilets">/public-toilets</a>.
                        </p>
                      )}
                    </div>

                    <div className="tan-subblock">
                      <h4>Maintainer Notes</h4>
                      {record.maintainerNotes?.length > 0 ? (
                        <ul>
                          {record.maintainerNotes.map((item, i) => <li key={i}>{item}</li>)}
                        </ul>
                      ) : (
                        <p className="tan-muted">No maintainer notes recorded.</p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      {/* PANEL 2: CHECKLIST & PRIVATE EVIDENCE */}
      <div
        id="tan-panel-checklist"
        role="tabpanel"
        aria-labelledby="tan-tab-checklist"
        hidden={activeTab !== 'checklist'}
        style={{ display: activeTab === 'checklist' ? 'flex' : 'none', flexDirection: 'column', gap: '1rem' }}
      >
        <section className="tan-panel" aria-labelledby="tan-checklist-heading">
          <h2 id="tan-checklist-heading" className="tan-panel-title">
            <ClipboardCheck size={18} aria-hidden="true" /> Neutral Audit Checklist (No Account Required)
          </h2>
          <p className="tan-muted" style={{ marginTop: '0.35rem' }}>
            Record observable facility conditions without names, faces, phone numbers, Aadhaar/PAN,
            passwords, or allegations. Drafts save strictly inside your browser scope (
            <code>{userId ? 'signed-in user scope' : 'guest scope'}</code>).
          </p>

          <div className="tan-filters-grid" style={{ marginTop: '0.85rem' }}>
            <div className="tan-field">
              <label htmlFor="tan-chk-record">Linked catalog record</label>
              <select
                id="tan-chk-record"
                className="tan-select"
                value={selectedRecordId}
                onChange={(e) => {
                  setSelectedRecordId(e.target.value);
                  setReviewConfirmed(false);
                }}
              >
                {catalog.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.id} — {rec.plainLanguageTitle || rec.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="tan-field">
              <label htmlFor="tan-chk-category">Primary issue category</label>
              <select
                id="tan-chk-category"
                className="tan-select"
                value={issueCategory}
                onChange={(e) => {
                  setIssueCategory(e.target.value);
                  setReviewConfirmed(false);
                }}
              >
                {Object.entries(AUDIT_DIMENSION_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>

            <div className="tan-field">
              <label htmlFor="tan-chk-date">Observation date</label>
              <input
                id="tan-chk-date"
                type="date"
                className="tan-input"
                value={observationDate}
                onChange={(e) => {
                  setObservationDate(e.target.value);
                  setReviewConfirmed(false);
                }}
              />
            </div>
          </div>

          <div className="tan-checklist-group" role="group" aria-label="Six-dimension toilet audit checklist">
            {AUDIT_CHECKLIST_ITEMS.map((item) => (
              <label key={item.id} className="tan-check-item">
                <input
                  type="checkbox"
                  checked={checkedItems.includes(item.id)}
                  onChange={() => toggleChecklistItem(item.id)}
                />
                <span>
                  <strong style={{ display: 'block', fontSize: '0.88rem' }}>
                    {item.label}
                  </strong>
                  <span className="tan-muted" style={{ fontSize: '0.8rem' }}>
                    ({AUDIT_DIMENSION_LABELS[item.dimension]}) {item.plainHint}
                  </span>
                </span>
              </label>
            ))}
          </div>

          <div className="tan-field" style={{ marginTop: '1rem' }}>
            <label htmlFor="tan-chk-notes">Neutral observation notes (no personal data or allegations)</label>
            <textarea
              id="tan-chk-notes"
              className="tan-textarea"
              maxLength={1200}
              value={observationNotes}
              onChange={(e) => {
                setObservationNotes(e.target.value);
                setReviewConfirmed(false);
              }}
              placeholder="Example: Tap inside accessible stall had low water pressure at 10:15 AM; entrance ramp was clear."
            />
          </div>

          {notesPiiHits.length > 0 && (
            <div role="alert" className="tan-notice tan-notice--danger" style={{ marginTop: '0.75rem' }}>
              <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                <strong>Remove personal or sensitive details:</strong> Detected{' '}
                {notesPiiHits.map((hit) => hit.label).join(', ')}. Never enter phone numbers, ID
                numbers, emails, passwords, or payment credentials.
              </span>
            </div>
          )}

          <div style={{ marginTop: '1.25rem' }}>
            <h3 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.45rem', margin: '0 0 0.55rem' }}>
              <Upload size={16} aria-hidden="true" /> Optional Private Evidence (Local Browser Only)
            </h3>
            <div className="tan-notice tan-notice--warning" role="note">
              <ShieldAlert size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Retention &amp; privacy before you attach a file:</strong> Selected files are
                private by default, processed strictly in browser memory, and{' '}
                <strong>never uploaded to Civic Help Setu servers</strong> or saved as raw bytes in{' '}
                <code>localStorage</code>. Allowed: JPEG, PNG, WebP, or PDF (max 5 MB, up to{' '}
                {MAX_AUDIT_EVIDENCE_COUNT} files). Image EXIF/GPS metadata is stripped locally, but{' '}
                {VISIBLE_PIXEL_EXPOSURE_NOTE} {PDF_METADATA_EXPOSURE_NOTE}
              </div>
            </div>

            <div className="tan-field" style={{ marginTop: '0.75rem' }}>
              <label htmlFor="tan-evidence-input">Attach local evidence photo or PDF (optional)</label>
              <input
                id="tan-evidence-input"
                type="file"
                className="tan-input"
                accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleEvidenceChange}
                disabled={evidenceBusy}
              />
            </div>

            {evidenceBusy && (
              <p role="status" className="tan-muted" style={{ marginTop: '0.5rem' }}>
                Validating file and stripping image metadata locally...
              </p>
            )}

            {evidenceError && (
              <div role="alert" className="tan-notice tan-notice--danger" style={{ marginTop: '0.6rem' }}>
                <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{evidenceError}</span>
              </div>
            )}

            {evidenceItems.length > 0 && (
              <ul className="tan-evidence-list" aria-label="Local evidence inventory">
                {evidenceItems.map((ev) => (
                  <li key={ev.id} className="tan-evidence-row">
                    <div style={{ minWidth: 0, flex: '1 1 240px' }}>
                      <strong>{ev.sanitizedName}</strong>{' '}
                      <span className="tan-muted">
                        ({ev.mimeType}, {Math.max(1, Math.round((ev.byteLength || 0) / 1024))} KB)
                      </span>
                      <p className="tan-muted" style={{ marginTop: '0.2rem', fontSize: '0.8rem' }}>
                        {ev.metadataNotice}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="tan-btn tan-btn--danger"
                      onClick={() => removeEvidence(ev.id)}
                      aria-label={`Remove ${ev.sanitizedName}`}
                    >
                      <Trash2 size={14} aria-hidden="true" /> Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="tan-actions-row tan-no-print">
            <button type="button" className="tan-btn tan-btn--primary" onClick={handleSaveDraft}>
              <Save size={15} aria-hidden="true" /> Save draft locally
            </button>
            <button type="button" className="tan-btn" onClick={handleLoadDraft}>
              Load saved draft
            </button>
            <button type="button" className="tan-btn tan-btn--danger" onClick={handleClearDraft}>
              Clear draft
            </button>
            <button
              type="button"
              className="tan-btn"
              onClick={() => {
                regenerateSummary();
                setActiveTab('summary');
                tabRefs.current.summary?.focus();
              }}
            >
              <FileText size={15} aria-hidden="true" /> Build editable summary
            </button>
          </div>

          {draftStatus && (
            <p role="status" aria-live="polite" className="tan-muted" style={{ marginTop: '0.6rem' }}>
              {draftStatus}
            </p>
          )}
        </section>
      </div>

      {/* PANEL 3: SUMMARY, EXPORT & CORRECTIONS */}
      <div
        id="tan-panel-summary"
        role="tabpanel"
        aria-labelledby="tan-tab-summary"
        hidden={activeTab !== 'summary'}
        style={{ display: activeTab === 'summary' ? 'flex' : 'none', flexDirection: 'column', gap: '1rem' }}
      >
        <section className="tan-panel" aria-labelledby="tan-summary-heading">
          <div className="tan-panel-header">
            <h2 id="tan-summary-heading" className="tan-panel-title">
              <FileText size={18} aria-hidden="true" /> Editable Summary &amp; Export
            </h2>
            <button type="button" className="tan-btn tan-no-print" onClick={() => regenerateSummary()}>
              <RefreshCw size={14} aria-hidden="true" /> Regenerate from checklist
            </button>
          </div>

          <div className="tan-field">
            <label htmlFor="tan-editable-summary">Editable preparation summary (review before sharing)</label>
            <textarea
              id="tan-editable-summary"
              className="tan-textarea"
              style={{ minHeight: '240px', fontFamily: 'monospace', fontSize: '0.84rem' }}
              value={summaryText}
              onChange={(e) => {
                setSummaryText(e.target.value);
                setReviewConfirmed(false);
              }}
            />
          </div>

          <label className="tan-consent-label tan-no-print">
            <input
              id="tan-review-gate-checkbox"
              type="checkbox"
              checked={reviewConfirmed}
              onChange={(e) => setReviewConfirmed(e.target.checked)}
            />
            <span>
              <strong>Required before export:</strong> I have reviewed this editable summary,
              removed any personal identifiers or allegations, and understand it is NOT an official
              submission to any government authority.
            </span>
          </label>

          <div className="tan-actions-row tan-no-print">
            <button type="button" className="tan-btn tan-btn--primary" disabled={!reviewConfirmed} onClick={handleCopySummary}>
              <Copy size={15} aria-hidden="true" /> Copy summary
            </button>
            <button type="button" className="tan-btn" disabled={!reviewConfirmed} onClick={handleDownloadTxt}>
              <Download size={15} aria-hidden="true" /> Download TXT
            </button>
            <button type="button" className="tan-btn" disabled={!reviewConfirmed} onClick={handleDownloadJson}>
              <Download size={15} aria-hidden="true" /> Download JSON
            </button>
            <button type="button" className="tan-btn" disabled={!reviewConfirmed} onClick={handlePrint}>
              <Printer size={15} aria-hidden="true" /> Print checklist
            </button>
          </div>

          {exportStatus && (
            <p role="status" aria-live="polite" className="tan-muted" style={{ marginTop: '0.6rem' }}>
              {exportStatus}
            </p>
          )}
        </section>

        <section className="tan-panel tan-no-print" aria-labelledby="tan-correction-heading">
          <h2 id="tan-correction-heading" className="tan-panel-title">
            <AlertTriangle size={18} aria-hidden="true" /> Request a Record Correction (Zero-PII)
          </h2>
          <p className="tan-muted" style={{ marginTop: '0.35rem' }}>
            Corrections queue for Civic Help Setu maintainer review — they do <strong>not</strong>{' '}
            submit a complaint to any government department. Never enter personal names, phone
            numbers, Aadhaar/PAN, or emails.
          </p>

          {corrError && (
            <div role="alert" className="tan-notice tan-notice--danger" style={{ marginTop: '0.75rem' }}>
              <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{corrError}</span>
            </div>
          )}

          {corrReceipt && (
            <div role="status" aria-live="polite" className="tan-notice tan-notice--success" style={{ marginTop: '0.75rem' }}>
              <CheckCircle2 size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Queued for maintainer review:</strong> receipt{' '}
                <code>{corrReceipt.receiptCode}</code>. {corrReceipt.message}
              </div>
            </div>
          )}

          <form onSubmit={handleCorrectionSubmit} style={{ marginTop: '0.85rem' }}>
            <div className="tan-honeypot" aria-hidden="true">
              <label htmlFor="tan-corr-hp">Leave blank</label>
              <input
                id="tan-corr-hp"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={corrTrap}
                onChange={(e) => setCorrTrap(e.target.value)}
              />
            </div>

            <div className="tan-filters-grid">
              <div className="tan-field">
                <label htmlFor="tan-corr-record">Catalog record to correct</label>
                <select
                  id="tan-corr-record"
                  className="tan-select"
                  value={corrRecordId}
                  onChange={(e) => setCorrRecordId(e.target.value)}
                >
                  {catalog.map((rec) => (
                    <option key={rec.id} value={rec.id}>{rec.id} — {rec.title}</option>
                  ))}
                </select>
              </div>

              <div className="tan-field">
                <label htmlFor="tan-corr-reason">Correction reason</label>
                <select
                  id="tan-corr-reason"
                  className="tan-select"
                  value={corrReason}
                  onChange={(e) => setCorrReason(e.target.value)}
                >
                  {Object.entries(CORRECTION_REASON_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>{label}</option>
                  ))}
                </select>
              </div>

              <div className="tan-field">
                <label htmlFor="tan-corr-url">Official supporting URL (optional)</label>
                <input
                  id="tan-corr-url"
                  type="url"
                  className="tan-input"
                  value={corrUrl}
                  onChange={(e) => setCorrUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
            </div>

            <div className="tan-field" style={{ marginTop: '0.85rem' }}>
              <label htmlFor="tan-corr-summary">Factual correction description (zero PII)</label>
              <textarea
                id="tan-corr-summary"
                className="tan-textarea"
                maxLength={500}
                value={corrSummary}
                onChange={(e) => setCorrSummary(e.target.value)}
                placeholder="Describe what changed in the official circular, hours board, or portal link."
              />
            </div>

            <div className="tan-actions-row">
              <button type="submit" className="tan-btn tan-btn--primary" disabled={corrBusy}>
                {corrBusy ? 'Queuing correction...' : 'Queue correction for review'}
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* PANEL 4: MAINTAINER REVIEW QUEUE */}
      <div
        id="tan-panel-review"
        role="tabpanel"
        aria-labelledby="tan-tab-review"
        hidden={activeTab !== 'review'}
        style={{ display: activeTab === 'review' ? 'block' : 'none' }}
      >
        <AuditReviewQueue auth={auth} />
      </div>
    </div>
  );
}
