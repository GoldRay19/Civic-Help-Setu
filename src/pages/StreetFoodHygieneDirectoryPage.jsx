import { useState, useEffect, useMemo, useRef, useContext } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Printer,
  Download,
  RefreshCw,
  WifiOff,
  Search,
  BookOpen,
  ClipboardCheck,
  Lock,
  Trash2,
  History,
  Info,
  Scale,
  ArrowRight,
  EyeOff,
  FileText,
} from 'lucide-react';
import { LanguageContext } from '../context/LanguageContext.jsx';
import { can } from '../services/accessControl.js';
import {
  INITIAL_DIRECTORY_RECORDS,
  JURISDICTION_LEVELS,
  DIRECTORY_CATEGORIES,
  VERIFICATION_STATUSES,
  GUIDED_JOURNEY_STEPS,
  EVIDENCE_CHECKLIST_ITEMS,
  HYGIENE_GLOSSARY,
  RELATED_EXISTING_ROUTES,
} from '../data/streetFoodHygieneData.js';
import {
  DISCLAIMER_TEXT,
  USER_NOTE_LABEL,
  filterDirectoryRecords,
  groupByJurisdiction,
  computeChecklistProgress,
  validateDirectoryRecord,
  detectDuplicates,
  detectSensitiveData,
  redactSensitiveText,
  createStreetFoodHygieneGovernanceEngine,
  verifyAuditChain,
  buildPrintableSummary,
} from '../services/streetFoodHygieneService.js';
import {
  loadDraftState,
  saveDraftState,
  clearScopedDraft,
  purgeAllOnConsentWithdrawal,
  exportRedactedDraftJson,
} from '../services/streetFoodHygieneStorage.js';
import './StreetFoodHygieneDirectoryPage.css';

const TABS = [
  { id: 'directory', labelKey: 'streetFoodHygiene.tabs.directory', fallback: '1. Directory & Sources', icon: Search },
  { id: 'journey', labelKey: 'streetFoodHygiene.tabs.journey', fallback: '2. Guided Journey', icon: ClipboardCheck },
  { id: 'notes', labelKey: 'streetFoodHygiene.tabs.notes', fallback: '3. Private Notes & Drafts', icon: Lock },
  { id: 'summary', labelKey: 'streetFoodHygiene.tabs.summary', fallback: '4. Glossary & Print Summary', icon: BookOpen },
  { id: 'review', labelKey: 'streetFoodHygiene.tabs.review', fallback: '5. Record Review & Audit', icon: Scale },
];

const STATUS_BADGE_MAP = {
  verified: { className: 'chs-sfh-badge-verified', label: 'Verified source' },
  unverified: { className: 'chs-sfh-badge-guidance', label: 'Unverified / guidance' },
  stale: { className: 'chs-sfh-badge-warn', label: 'Stale — re-verify' },
  conflicting: { className: 'chs-sfh-badge-danger', label: 'Conflicting info' },
  incomplete: { className: 'chs-sfh-badge-warn', label: 'Incomplete record' },
  unavailable: { className: 'chs-sfh-badge-danger', label: 'Source unavailable' },
  superseded: { className: 'chs-sfh-badge-danger', label: 'Superseded' },
};

const EMPTY_REVIEW_FORM = {
  title: '',
  issuingAuthority: '',
  jurisdictionLevel: 'municipal',
  jurisdictionName: '',
  category: 'hygiene_training',
  contentType: 'official_source',
  sourceUrl: '',
  verificationStatus: 'unverified',
  plainSummary: '',
  officialScopeNote: '',
  reviewerNotes: '',
};

export default function StreetFoodHygieneDirectoryPage({
  accountScope = 'local-device',
  initialViewState = 'ready', // 'ready' | 'loading' | 'error'
  initialTab = 'directory',
}) {
  const langCtx = useContext(LanguageContext);
  const t = useMemo(
    () => (langCtx?.t ? langCtx.t : (_key, fallback) => fallback || _key),
    [langCtx]
  );

  const initialLoaded = useMemo(() => loadDraftState(accountScope), [accountScope]);
  const engineRef = useRef(null);
  if (!engineRef.current) {
    engineRef.current = createStreetFoodHygieneGovernanceEngine({
      initialRecords: INITIAL_DIRECTORY_RECORDS,
      enforceClientPermission: true,
    });
  }

  const [records, setRecords] = useState(() => engineRef.current.listRecords());
  const [activeTab, setActiveTab] = useState(initialTab);
  const [viewState, setViewState] = useState(initialViewState);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [liveMessage, setLiveMessage] = useState('');
  const [expandedHistoryIds, setExpandedHistoryIds] = useState(() => new Set());

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState(initialLoaded.draft.selectedJurisdiction || 'all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(false);

  // Citizen state & consent-gated draft persistence
  const [consentGranted, setConsentGranted] = useState(initialLoaded.consentGranted);
  const [checkedIds, setCheckedIds] = useState(initialLoaded.draft.checkedIds);
  const [selectedState, setSelectedState] = useState(initialLoaded.draft.selectedState);
  const [userNotes, setUserNotes] = useState(initialLoaded.draft.userNotes);
  const [lowBandwidth, setLowBandwidth] = useState(initialLoaded.draft.lowBandwidth);
  const [lastSavedAt, setLastSavedAt] = useState(initialLoaded.draft.updatedAt);
  const [storageWarning, setStorageWarning] = useState('');

  // Note entry form
  const [noteInput, setNoteInput] = useState('');
  const [noteCategory, setNoteCategory] = useState('training');
  const [noteError, setNoteError] = useState('');

  // Review & audit state
  const [reviewForm, setReviewForm] = useState(EMPTY_REVIEW_FORM);
  const [reviewFeedback, setReviewFeedback] = useState(null);
  const [auditEntries, setAuditEntries] = useState([]);
  const [auditError, setAuditError] = useState('');
  const [selectedReviewRecordId, setSelectedReviewRecordId] = useState(INITIAL_DIRECTORY_RECORDS[0]?.id || '');
  const [moderationStatus, setModerationStatus] = useState('stale');
  const [moderationReason, setModerationReason] = useState('');

  const tabRefs = useRef({});
  const canReview = can('streetFoodHygiene.review');
  const canAudit = can('streetFoodHygiene.audit');

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setLiveMessage('Connection restored. Official links can be opened again; no live government feed is auto-synced.');
    };
    const handleOffline = () => {
      setIsOnline(false);
      setLiveMessage('You are offline. Cached directory entries and your local checklist remain available.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const filteredRecords = useMemo(
    () =>
      filterDirectoryRecords(records, {
        search: searchQuery,
        jurisdictionLevel: jurisdictionFilter,
        category: categoryFilter,
        verificationStatus: statusFilter,
        freshness: freshnessFilter,
        onlyNeedsReview,
      }),
    [records, searchQuery, jurisdictionFilter, categoryFilter, statusFilter, freshnessFilter, onlyNeedsReview]
  );

  const groupedRecords = useMemo(() => groupByJurisdiction(filteredRecords), [filteredRecords]);
  const progress = useMemo(() => computeChecklistProgress(checkedIds), [checkedIds]);
  const needsReviewCount = useMemo(
    () => filterDirectoryRecords(records, { onlyNeedsReview: true }).length,
    [records]
  );

  const liveValidation = useMemo(() => validateDirectoryRecord(reviewForm), [reviewForm]);
  const liveDuplicates = useMemo(() => detectDuplicates(reviewForm, records), [reviewForm, records]);

  const printableSummary = useMemo(
    () =>
      buildPrintableSummary({
        selectedJurisdiction: jurisdictionFilter,
        checkedIds,
        userNotes,
        filteredRecords,
      }),
    [jurisdictionFilter, checkedIds, userNotes, filteredRecords]
  );

  const persistIfConsented = (nextDraft, nextConsent = consentGranted) => {
    if (!nextConsent) return;
    const res = saveDraftState({
      consentGranted: true,
      draft: nextDraft,
      accountScope,
    });
    if (res.saved) {
      setLastSavedAt(res.updatedAt);
      setStorageWarning('');
    } else if (res.reason === 'SENSITIVE_DATA_BLOCKED') {
      setStorageWarning(
        `Draft not saved: prohibited sensitive data detected (${(res.matches || []).map((m) => m.label).join(', ')}).`
      );
    } else {
      setStorageWarning(`Draft could not be saved locally (${res.reason}).`);
    }
  };

  const buildCurrentDraft = (overrides = {}) => ({
    checkedIds,
    selectedJurisdiction: jurisdictionFilter,
    selectedState,
    userNotes,
    lowBandwidth,
    ...overrides,
  });

  const handleToggleChecklist = (id) => {
    const nextIds = checkedIds.includes(id)
      ? checkedIds.filter((item) => item !== id)
      : [...checkedIds, id];
    setCheckedIds(nextIds);
    persistIfConsented(buildCurrentDraft({ checkedIds: nextIds }));
    const nextProgress = computeChecklistProgress(nextIds);
    setLiveMessage(`Checklist updated: ${nextProgress.requiredDone} of ${nextProgress.requiredCount} required items completed.`);
  };

  const handleAddNote = (event) => {
    event.preventDefault();
    const trimmed = noteInput.trim();
    if (!trimmed) {
      setNoteError('Enter a short non-sensitive reminder before adding.');
      return;
    }
    const sensitive = detectSensitiveData(trimmed);
    if (sensitive.hasSensitiveData) {
      setNoteError(
        `Blocked sensitive information (${sensitive.matches.map((m) => m.label).join(', ')}). Do not enter passwords, OTPs, full ID numbers, bank details, phone numbers, or emails.`
      );
      return;
    }
    const newNote = {
      id: `note-${Date.now()}`,
      category: noteCategory,
      createdAt: new Date().toISOString(),
      label: USER_NOTE_LABEL,
      text: redactSensitiveText(trimmed, 500),
    };
    const nextNotes = [newNote, ...userNotes];
    setUserNotes(nextNotes);
    setNoteInput('');
    setNoteError('');
    persistIfConsented(buildCurrentDraft({ userNotes: nextNotes }));
    setLiveMessage('User-entered reminder added. It is labelled as not official status.');
  };

  const handleDeleteNote = (id) => {
    const nextNotes = userNotes.filter((n) => n.id !== id);
    setUserNotes(nextNotes);
    persistIfConsented(buildCurrentDraft({ userNotes: nextNotes }));
    setLiveMessage('User-entered note removed.');
  };

  const handleToggleConsent = () => {
    if (consentGranted) {
      purgeAllOnConsentWithdrawal();
      setConsentGranted(false);
      setLastSavedAt(null);
      setStorageWarning('');
      setLiveMessage('Storage consent withdrawn. Saved local drafts for this directory were purged.');
    } else {
      setConsentGranted(true);
      persistIfConsented(buildCurrentDraft(), true);
      setLiveMessage('Local device draft storage enabled with consent.');
    }
  };

  const handleClearDraft = () => {
    clearScopedDraft(accountScope);
    setCheckedIds([]);
    setSelectedState('');
    setUserNotes([]);
    setLastSavedAt(null);
    setStorageWarning('');
    setLiveMessage('Local checklist and notes cleared.');
  };

  const handleExportDraft = () => {
    const json = exportRedactedDraftJson(buildCurrentDraft(), accountScope);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'street-food-hygiene-redacted-summary.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setLiveMessage('Redacted JSON summary downloaded.');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleTabKeyDown = (event, index) => {
    let targetIndex = -1;
    if (event.key === 'ArrowRight') targetIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') targetIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') targetIndex = 0;
    if (event.key === 'End') targetIndex = TABS.length - 1;
    if (targetIndex !== -1) {
      event.preventDefault();
      const targetTab = TABS[targetIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  };

  const toggleHistory = (id) => {
    setExpandedHistoryIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmitNewRecord = (event) => {
    event.preventDefault();
    try {
      const result = engineRef.current.proposeOrAddRecord(reviewForm);
      if (!result.ok) {
        setReviewFeedback({
          type: 'danger',
          title: 'Validation or duplicate check blocked submission',
          messages: [
            ...result.errors,
            ...(result.duplicates || []).map((d) => `Duplicate match: "${d.existingTitle}" (${d.reason})`),
          ],
        });
        return;
      }
      setRecords(engineRef.current.listRecords());
      setReviewForm(EMPTY_REVIEW_FORM);
      setReviewFeedback({
        type: 'success',
        title: 'Validated record added and logged',
        messages: [`Added "${result.record.title}" with status "${result.record.verificationStatus}".`],
      });
      if (canAudit) {
        setAuditEntries(engineRef.current.getAuditLog());
      }
    } catch (error) {
      setReviewFeedback({
        type: 'danger',
        title: 'Permission denied',
        messages: [error.message || 'Admin reviewer permission is required to modify public records.'],
      });
    }
  };

  const handleModerateRecord = (event) => {
    event.preventDefault();
    try {
      const updated = engineRef.current.reviewRecord({
        recordId: selectedReviewRecordId,
        nextStatus: moderationStatus,
        reason: moderationReason,
      });
      setRecords(engineRef.current.listRecords());
      setModerationReason('');
      setReviewFeedback({
        type: 'success',
        title: 'Record status updated with version history',
        messages: [`"${updated.title}" moved to ${updated.verificationStatus} (${updated.sourceVersion}).`],
      });
      if (canAudit) {
        setAuditEntries(engineRef.current.getAuditLog());
      }
    } catch (error) {
      setReviewFeedback({
        type: 'danger',
        title: 'Moderation blocked',
        messages: [error.message || 'Unable to update record.'],
      });
    }
  };

  const handleLoadAuditLog = () => {
    try {
      const log = engineRef.current.getAuditLog();
      setAuditEntries(log);
      setAuditError('');
      setLiveMessage(`Loaded ${log.length} audit log entries.`);
    } catch (error) {
      setAuditError(error.message || 'Admin audit permission required to view public record audit log.');
      setAuditEntries([]);
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setJurisdictionFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
    setFreshnessFilter('all');
    setOnlyNeedsReview(false);
    setLiveMessage('Directory filters reset.');
  };

  const auditChainStatus = useMemo(() => verifyAuditChain(auditEntries), [auditEntries]);

  return (
    <main
      id="sfh-main"
      className={`chs-sfh-page ${lowBandwidth ? 'chs-sfh-low-bw' : ''}`}
      aria-labelledby="sfh-page-title"
    >
      <a href="#sfh-panel-region" className="chs-sfh-skip-link">
        Skip to directory workspace content
      </a>

      <div className="sr-only" aria-live="polite" role="status">
        {liveMessage}
      </div>

      <header className="chs-sfh-header">
        <p className="chs-sfh-eyebrow">
          {t('streetFoodHygiene.eyebrow', 'Urban Livelihoods · Food Hygiene & Municipal Support')}
        </p>
        <div className="chs-sfh-title-row">
          <div>
            <h1 id="sfh-page-title" className="chs-sfh-title">
              {t(
                'streetFoodHygiene.title',
                'Street Food Vendor Hygiene Training & Municipal Support Directory'
              )}
            </h1>
            <p className="chs-sfh-subtitle">
              {t(
                'streetFoodHygiene.subtitle',
                'Explore source-linked hygiene training, licensing desks, potable-water standards, and public-health guidance with national, state, district, municipal, and agency rules kept separate.'
              )}
            </p>
          </div>
          <div className="chs-sfh-header-actions chs-sfh-no-print">
            <button
              type="button"
              className="chs-sfh-btn"
              onClick={() => {
                const next = !lowBandwidth;
                setLowBandwidth(next);
                persistIfConsented(buildCurrentDraft({ lowBandwidth: next }));
              }}
              aria-pressed={lowBandwidth}
            >
              <EyeOff size={15} aria-hidden="true" />
              {lowBandwidth ? 'Low-bandwidth: ON' : 'Low-bandwidth mode'}
            </button>
            <button type="button" className="chs-sfh-btn" onClick={handlePrint}>
              <Printer size={15} aria-hidden="true" />
              Print summary
            </button>
          </div>
        </div>
      </header>

      <section className="chs-sfh-banner chs-sfh-banner-warning" aria-label="Independent platform disclaimer">
        <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'flex-start' }}>
          <ShieldAlert size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
          <div>
            <strong>Independent civic information — not a government authority. </strong>
            {DISCLAIMER_TEXT}
          </div>
        </div>
      </section>

      {!isOnline && (
        <section className="chs-sfh-banner chs-sfh-banner-danger" role="alert">
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <WifiOff size={18} aria-hidden="true" />
            <span>
              <strong>Offline mode:</strong> External official links cannot open right now. Previously loaded directory
              guidance and your local checklist stay readable here.
            </span>
          </div>
          <button
            type="button"
            className="chs-sfh-btn"
            onClick={() => setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true)}
          >
            <RefreshCw size={14} aria-hidden="true" />
            Check connection
          </button>
        </section>
      )}

      {storageWarning && (
        <section className="chs-sfh-banner chs-sfh-banner-danger" role="alert">
          <span>{storageWarning}</span>
        </section>
      )}

      <nav
        className="chs-sfh-tablist"
        role="tablist"
        aria-label="Street food vendor hygiene workspace sections"
      >
        {TABS.map((tab, idx) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              id={`sfh-tab-${tab.id}`}
              aria-selected={isSelected}
              aria-controls={`sfh-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              className="chs-sfh-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              <Icon size={16} aria-hidden="true" />
              {t(tab.labelKey, tab.fallback)}
            </button>
          );
        })}
      </nav>

      <div id="sfh-panel-region">
        {/* TAB 1: DIRECTORY & SOURCES */}
        {activeTab === 'directory' && (
          <section
            id="sfh-panel-directory"
            role="tabpanel"
            aria-labelledby="sfh-tab-directory"
          >
            <div className="chs-sfh-banner chs-sfh-banner-info">
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
                <Info size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                <div>
                  <strong>{records.length}</strong> catalogued records ({needsReviewCount} flagged stale, conflicting,
                  unavailable, superseded, or needing review). <strong>No live fee, training seat, or tap status is
                  fabricated.</strong>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="chs-sfh-btn"
                  onClick={() => {
                    setViewState('loading');
                    setTimeout(() => setViewState('ready'), 250);
                  }}
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  Reload catalog
                </button>
              </div>
            </div>

            <div className="chs-sfh-filters" aria-label="Directory filters">
              <div className="chs-sfh-field">
                <label htmlFor="sfh-search">Search directory</label>
                <input
                  id="sfh-search"
                  type="search"
                  placeholder="e.g. FoSTaC, water, FoSCoS, TVC"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="chs-sfh-field">
                <label htmlFor="sfh-jurisdiction">Jurisdiction level</label>
                <select
                  id="sfh-jurisdiction"
                  value={jurisdictionFilter}
                  onChange={(e) => {
                    const next = e.target.value;
                    setJurisdictionFilter(next);
                    persistIfConsented(buildCurrentDraft({ selectedJurisdiction: next }));
                  }}
                >
                  <option value="all">All levels (kept grouped separately)</option>
                  {JURISDICTION_LEVELS.map((lvl) => (
                    <option key={lvl.id} value={lvl.id}>
                      {lvl.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="chs-sfh-field">
                <label htmlFor="sfh-category">Support category</label>
                <select
                  id="sfh-category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">All categories</option>
                  {DIRECTORY_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="chs-sfh-field">
                <label htmlFor="sfh-status">Verification status</label>
                <select
                  id="sfh-status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  {VERIFICATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st.charAt(0).toUpperCase() + st.slice(1)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="chs-sfh-field">
                <label htmlFor="sfh-freshness">Source freshness</label>
                <select
                  id="sfh-freshness"
                  value={freshnessFilter}
                  onChange={(e) => setFreshnessFilter(e.target.value)}
                >
                  <option value="all">Any freshness</option>
                  <option value="fresh">Recently verified</option>
                  <option value="stale">Stale / unavailable / needs check</option>
                </select>
              </div>

              <div className="chs-sfh-field" style={{ justifyContent: 'flex-end' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={onlyNeedsReview}
                    onChange={(e) => setOnlyNeedsReview(e.target.checked)}
                    style={{ width: 'auto' }}
                  />
                  Only flagged for review
                </label>
                <button type="button" className="chs-sfh-btn" onClick={handleResetFilters}>
                  Reset filters
                </button>
              </div>
            </div>

            {viewState === 'loading' && (
              <div className="chs-sfh-state-box" role="status" aria-live="polite">
                <p><strong>Loading directory sources…</strong> Please wait before relying on cached results.</p>
              </div>
            )}

            {viewState === 'error' && (
              <div className="chs-sfh-state-box" role="alert">
                <AlertTriangle size={24} aria-hidden="true" />
                <p><strong>Could not refresh directory data.</strong> Live updates are unavailable right now.</p>
                <button
                  type="button"
                  className="chs-sfh-btn chs-sfh-btn-primary"
                  onClick={() => setViewState('ready')}
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  Retry loading catalog
                </button>
              </div>
            )}

            {viewState === 'ready' && filteredRecords.length === 0 && (
              <div className="chs-sfh-state-box" role="status">
                <p><strong>No matching records found.</strong> Try clearing filters or checking another jurisdiction level.</p>
                <button type="button" className="chs-sfh-btn" onClick={handleResetFilters}>
                  Show all records
                </button>
              </div>
            )}

            {viewState === 'ready' &&
              filteredRecords.length > 0 &&
              JURISDICTION_LEVELS.map((level) => {
                const items = groupedRecords[level.id] || [];
                if (items.length === 0) return null;
                return (
                  <section
                    key={level.id}
                    aria-labelledby={`sfh-group-${level.id}`}
                    style={{ marginBottom: '1.75rem' }}
                  >
                    <h2 id={`sfh-group-${level.id}`} style={{ marginBottom: '0.25rem', fontSize: '1.2rem' }}>
                      {level.label} ({items.length})
                    </h2>
                    <p style={{ margin: '0 0 0.75rem', fontSize: '0.88rem', color: 'var(--text-secondary, #475569)' }}>
                      {level.description}
                    </p>
                    <div className="chs-sfh-grid">
                      {items.map((rec) => {
                        const badgeInfo = STATUS_BADGE_MAP[rec.verificationStatus] || STATUS_BADGE_MAP.unverified;
                        const historyOpen = expandedHistoryIds.has(rec.id);
                        return (
                          <article key={rec.id} className="chs-sfh-card">
                            <div className="chs-sfh-card-head">
                              <h3>{rec.title}</h3>
                              <div className="chs-sfh-badges">
                                <span className={`chs-sfh-badge ${badgeInfo.className}`}>
                                  {badgeInfo.label}
                                </span>
                                <span className="chs-sfh-badge">
                                  {rec.contentType === 'general_guidance' ? 'General guidance' : 'Official source'}
                                </span>
                              </div>
                            </div>

                            <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>{rec.plainSummary}</p>

                            <dl className="chs-sfh-meta">
                              <div>
                                <dt>Issuing authority</dt>
                                <dd>{rec.issuingAuthority}</dd>
                              </div>
                              <div>
                                <dt>Jurisdiction</dt>
                                <dd>{rec.jurisdictionName}</dd>
                              </div>
                              <div>
                                <dt>Publication / Effective</dt>
                                <dd>
                                  {rec.publicationDate || 'Not stated'} / {rec.effectiveDate || 'Not stated'}
                                </dd>
                              </div>
                              <div>
                                <dt>Last verified &amp; freshness</dt>
                                <dd>
                                  {rec.lastVerifiedAt ? rec.lastVerifiedAt.slice(0, 10) : 'Not verified'} —{' '}
                                  {rec.freshness.label}
                                </dd>
                              </div>
                              <div>
                                <dt>Version</dt>
                                <dd>{rec.sourceVersion}</dd>
                              </div>
                              <div>
                                <dt>Fees note</dt>
                                <dd>{rec.feesNote || 'Not stated here.'}</dd>
                              </div>
                            </dl>

                            <p
                              style={{
                                margin: 0,
                                fontSize: '0.84rem',
                                padding: '0.55rem 0.65rem',
                                borderRadius: '0.5rem',
                                background: rec.needsReview
                                  ? 'rgba(245, 158, 11, 0.14)'
                                  : 'var(--bg-card, #f8fafc)',
                              }}
                            >
                              <strong>Scope note: </strong>
                              {rec.officialScopeNote}
                            </p>

                            <p style={{ margin: 0, fontSize: '0.85rem' }}>
                              <strong>Official next step: </strong>
                              {rec.nextAction}
                            </p>

                            <div className="chs-sfh-badges">
                              {rec.computedFlags.map((flag) => (
                                <span key={flag} className="chs-sfh-badge chs-sfh-badge-warn">
                                  {flag.replace(/_/g, ' ')}
                                </span>
                              ))}
                            </div>

                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: 'auto' }}>
                              <a
                                href={rec.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="chs-sfh-btn chs-sfh-btn-primary"
                              >
                                Open authoritative source
                                <ExternalLink size={14} aria-hidden="true" />
                              </a>
                              <button
                                type="button"
                                className="chs-sfh-btn"
                                aria-expanded={historyOpen}
                                onClick={() => toggleHistory(rec.id)}
                              >
                                <History size={14} aria-hidden="true" />
                                History ({rec.amendmentHistory?.length || 0})
                              </button>
                            </div>

                            {historyOpen && (
                              <ul className="chs-sfh-history" aria-label={`Amendment history for ${rec.title}`}>
                                {rec.amendmentHistory && rec.amendmentHistory.length > 0 ? (
                                  rec.amendmentHistory.map((h, i) => (
                                    <li key={`${rec.id}-h-${i}`}>
                                      <strong>{h.version}</strong> ({h.recordedAt.slice(0, 10)}): {h.previousStatus} →{' '}
                                      {h.nextStatus} — {h.summary}
                                    </li>
                                  ))
                                ) : (
                                  <li>No amendments recorded beyond initial catalog entry.</li>
                                )}
                              </ul>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

            <section aria-labelledby="sfh-related-title" style={{ marginTop: '2rem' }}>
              <h2 id="sfh-related-title" style={{ fontSize: '1.15rem', marginBottom: '0.35rem' }}>
                Related existing Civic Help Setu workspaces (no duplication)
              </h2>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary, #475569)' }}>
                Use these existing tools for vending certificates, eviction/seizure grievances, or consumer complaints.
              </p>
              <div className="chs-sfh-related">
                {RELATED_EXISTING_ROUTES.map((route) => (
                  <Link key={route.to} to={route.to} className="chs-sfh-related-link">
                    <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.9rem' }}>
                      {route.label}
                      <ArrowRight size={14} aria-hidden="true" />
                    </strong>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary, #475569)' }}>
                      {route.note}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          </section>
        )}

        {/* TAB 2: GUIDED JOURNEY */}
        {activeTab === 'journey' && (
          <section
            id="sfh-panel-journey"
            role="tabpanel"
            aria-labelledby="sfh-tab-journey"
          >
            <h2 style={{ marginTop: 0 }}>Guided vendor readiness journey</h2>
            <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary, #475569)' }}>
              Plain-language preparation steps. Decisions, fees, approvals, and training slots are confirmed only by the
              responsible authority.
            </p>

            <ol className="chs-sfh-steps">
              {GUIDED_JOURNEY_STEPS.map((step) => (
                <li key={step.id} className="chs-sfh-step">
                  <span className="chs-sfh-step-num" aria-hidden="true">
                    {step.order}
                  </span>
                  <div>
                    <h3 style={{ margin: '0 0 0.25rem', fontSize: '1rem' }}>{step.title}</h3>
                    <p style={{ margin: '0 0 0.35rem', fontSize: '0.9rem', lineHeight: 1.5 }}>{step.plainLanguage}</p>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary, #475569)' }}>
                      <strong>Tip:</strong> {step.tip}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="chs-sfh-card">
              <div className="chs-sfh-card-head">
                <h3 style={{ margin: 0 }}>Required vs optional preparation checklist</h3>
                <span className="chs-sfh-badge chs-sfh-badge-verified" aria-live="polite">
                  Required: {progress.requiredDone}/{progress.requiredCount} ({progress.requiredPercent}%) · Total:{' '}
                  {progress.totalDone}/{progress.totalCount}
                </span>
              </div>

              <div className="chs-sfh-progress-wrap">
                <label htmlFor="sfh-checklist-progress" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  Required preparation progress ({progress.requiredPercent}%)
                </label>
                <progress
                  id="sfh-checklist-progress"
                  value={progress.requiredDone}
                  max={progress.requiredCount}
                />
              </div>

              <ul className="chs-sfh-checklist">
                {EVIDENCE_CHECKLIST_ITEMS.map((item) => (
                  <li key={item.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={checkedIds.includes(item.id)}
                        onChange={() => handleToggleChecklist(item.id)}
                      />
                      <div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                          <strong>{item.label}</strong>
                          <span
                            className={`chs-sfh-badge ${
                              item.requirement === 'required' ? 'chs-sfh-badge-warn' : 'chs-sfh-badge-guidance'
                            }`}
                          >
                            {item.requirement === 'required' ? 'Required check' : 'Optional check'}
                          </span>
                          <span className="chs-sfh-badge">{item.authorityScope}</span>
                        </div>
                        <p style={{ margin: '0.25rem 0 0', fontSize: '0.84rem' }}>{item.plainExplanation}</p>
                        <p style={{ margin: '0.15rem 0 0', fontSize: '0.78rem', color: 'var(--text-secondary, #475569)' }}>
                          Privacy: {item.privacyNote}
                        </p>
                      </div>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* TAB 3: PRIVATE NOTES & DRAFTS */}
        {activeTab === 'notes' && (
          <section
            id="sfh-panel-notes"
            role="tabpanel"
            aria-labelledby="sfh-tab-notes"
          >
            <div className="chs-sfh-banner chs-sfh-banner-info">
              <div>
                <strong>{USER_NOTE_LABEL}:</strong> Personal notes entered here stay strictly separate from verified
                official records. Never enter passwords, OTPs, full identity numbers, bank credentials, phone numbers, or
                email addresses.
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                <button
                  type="button"
                  className={`chs-sfh-btn ${consentGranted ? 'chs-sfh-btn-primary' : ''}`}
                  aria-pressed={consentGranted}
                  onClick={handleToggleConsent}
                >
                  <Lock size={14} aria-hidden="true" />
                  {consentGranted ? 'Draft saving: ON (click to withdraw & purge)' : 'Allow local draft saving'}
                </button>
                <button type="button" className="chs-sfh-btn chs-sfh-btn-danger" onClick={handleClearDraft}>
                  <Trash2 size={14} aria-hidden="true" />
                  Clear draft
                </button>
              </div>
            </div>

            {lastSavedAt && (
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary, #475569)' }}>
                Draft recovery available — last saved locally on {lastSavedAt.slice(0, 19).replace('T', ' ')} UTC.
              </p>
            )}

            <div className="chs-sfh-card" style={{ marginBottom: '1rem' }}>
              <div className="chs-sfh-field" style={{ maxWidth: '320px' }}>
                <label htmlFor="sfh-state-note">State / City label (optional, non-sensitive)</label>
                <input
                  id="sfh-state-note"
                  type="text"
                  maxLength={60}
                  placeholder="e.g. Maharashtra — Ward 4 market area"
                  value={selectedState}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSelectedState(next);
                    persistIfConsented(buildCurrentDraft({ selectedState: next }));
                  }}
                />
              </div>

              <form onSubmit={handleAddNote} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div className="chs-sfh-field">
                  <label htmlFor="sfh-note-category">Note category</label>
                  <select
                    id="sfh-note-category"
                    value={noteCategory}
                    onChange={(e) => setNoteCategory(e.target.value)}
                  >
                    <option value="training">Hygiene training enquiry</option>
                    <option value="licensing">Licensing desk question</option>
                    <option value="water">Potable water / sanitation check</option>
                    <option value="general">General reminder</option>
                  </select>
                </div>

                <div className="chs-sfh-field">
                  <label htmlFor="sfh-note-text">Personal preparation reminder (not official status)</label>
                  <textarea
                    id="sfh-note-text"
                    rows={3}
                    maxLength={500}
                    placeholder="Example: Ask municipal health desk when next FoSTaC street food batch is announced."
                    value={noteInput}
                    onChange={(e) => {
                      setNoteInput(e.target.value);
                      if (noteError) setNoteError('');
                    }}
                  />
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #475569)' }}>
                    {noteInput.length}/500 characters. Sensitive values are blocked automatically.
                  </span>
                </div>

                {noteError && (
                  <p role="alert" className="chs-sfh-banner chs-sfh-banner-danger" style={{ margin: 0 }}>
                    {noteError}
                  </p>
                )}

                <div>
                  <button type="submit" className="chs-sfh-btn chs-sfh-btn-primary">
                    <FileText size={14} aria-hidden="true" />
                    Add user-entered reminder
                  </button>
                </div>
              </form>
            </div>

            <h3>Your user-entered reminders ({userNotes.length})</h3>
            {userNotes.length === 0 ? (
              <div className="chs-sfh-state-box">
                <p>No personal reminders recorded yet.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {userNotes.map((note) => (
                  <article key={note.id} className="chs-sfh-note-card">
                    <div className="chs-sfh-card-head">
                      <span className="chs-sfh-badge chs-sfh-badge-guidance">{USER_NOTE_LABEL}</span>
                      <button
                        type="button"
                        className="chs-sfh-btn chs-sfh-btn-danger"
                        onClick={() => handleDeleteNote(note.id)}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                    <p style={{ margin: '0.45rem 0 0.2rem', fontSize: '0.92rem' }}>{note.text}</p>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary, #475569)' }}>
                      Category: {note.category} · Recorded locally: {note.createdAt.slice(0, 10)}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 4: GLOSSARY & PRINT SUMMARY */}
        {activeTab === 'summary' && (
          <section
            id="sfh-panel-summary"
            role="tabpanel"
            aria-labelledby="sfh-tab-summary"
          >
            <div className="chs-sfh-card" style={{ marginBottom: '1.25rem' }}>
              <div className="chs-sfh-card-head">
                <h2 style={{ margin: 0 }}>Printable preparation summary</h2>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }} className="chs-sfh-no-print">
                  <button type="button" className="chs-sfh-btn chs-sfh-btn-primary" onClick={handlePrint}>
                    <Printer size={14} aria-hidden="true" />
                    Print summary
                  </button>
                  <button type="button" className="chs-sfh-btn" onClick={handleExportDraft}>
                    <Download size={14} aria-hidden="true" />
                    Export redacted JSON
                  </button>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: '0.88rem' }}>{printableSummary.disclaimer}</p>
              <dl className="chs-sfh-meta">
                <div>
                  <dt>Jurisdiction filter</dt>
                  <dd>{printableSummary.jurisdictionFilter}</dd>
                </div>
                <div>
                  <dt>Required checklist progress</dt>
                  <dd>
                    {printableSummary.checklistProgress.requiredDone}/
                    {printableSummary.checklistProgress.requiredCount} (
                    {printableSummary.checklistProgress.requiredPercent}%)
                  </dd>
                </div>
                <div>
                  <dt>Records included</dt>
                  <dd>{printableSummary.includedOfficialAndGuidanceRecords.length}</dd>
                </div>
                <div>
                  <dt>User-entered notes (non-official)</dt>
                  <dd>{printableSummary.userEnteredNotes.length}</dd>
                </div>
              </dl>

              {printableSummary.uncheckedRequiredEvidence.length > 0 && (
                <div>
                  <h3 style={{ fontSize: '0.95rem', marginBottom: '0.35rem' }}>Remaining required checks</h3>
                  <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.88rem' }}>
                    {printableSummary.uncheckedRequiredEvidence.map((item) => (
                      <li key={item.id}>
                        {item.label} ({item.authorityScope})
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <h2>Plain-language glossary (official terminology)</h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary, #475569)' }}>
              Content is structured for multilingual localization via repository locale dictionaries (en, hi, bn, ta).
              Always verify legal terms on the issuing authority’s published page.
            </p>
            <div className="chs-sfh-grid">
              {HYGIENE_GLOSSARY.map((entry) => (
                <article key={entry.id} className="chs-sfh-card">
                  <div className="chs-sfh-card-head">
                    <h3>{entry.term}</h3>
                    <span className="chs-sfh-badge">{entry.jurisdiction}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary, #475569)' }}>
                    {entry.fullForm}
                  </p>
                  <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>{entry.plainMeaning}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* TAB 5: RECORD REVIEW & AUDIT */}
        {activeTab === 'review' && (
          <section
            id="sfh-panel-review"
            role="tabpanel"
            aria-labelledby="sfh-tab-review"
          >
            <div className="chs-sfh-banner chs-sfh-banner-info">
              <div>
                <strong>Public record governance &amp; permissions:</strong> Anyone can preview validation and duplicate
                checks below. Publishing new records, updating verification status, and reading the audit trail require
                admin reviewer permissions (`streetFoodHygiene.review` / `streetFoodHygiene.audit`).
              </div>
              <span className={`chs-sfh-badge ${canReview ? 'chs-sfh-badge-verified' : 'chs-sfh-badge-warn'}`}>
                {canReview ? 'Admin reviewer active' : 'Read-only citizen view'}
              </span>
            </div>

            {reviewFeedback && (
              <div
                role={reviewFeedback.type === 'danger' ? 'alert' : 'status'}
                className={`chs-sfh-banner ${
                  reviewFeedback.type === 'danger' ? 'chs-sfh-banner-danger' : 'chs-sfh-banner-success'
                }`}
              >
                <div>
                  <strong>{reviewFeedback.title}</strong>
                  <ul style={{ margin: '0.3rem 0 0', paddingLeft: '1.1rem' }}>
                    {reviewFeedback.messages.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <div className="chs-sfh-grid" style={{ marginBottom: '1.25rem' }}>
              <form className="chs-sfh-card" onSubmit={handleSubmitNewRecord}>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Validate &amp; check duplicates for a new record</h2>

                <div className="chs-sfh-field">
                  <label htmlFor="sfh-rev-title">Record title</label>
                  <input
                    id="sfh-rev-title"
                    value={reviewForm.title}
                    onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))}
                  />
                </div>
                <div className="chs-sfh-field">
                  <label htmlFor="sfh-rev-auth">Issuing authority</label>
                  <input
                    id="sfh-rev-auth"
                    value={reviewForm.issuingAuthority}
                    onChange={(e) => setReviewForm((f) => ({ ...f, issuingAuthority: e.target.value }))}
                  />
                </div>
                <div className="chs-sfh-field">
                  <label htmlFor="sfh-rev-level">Jurisdiction level</label>
                  <select
                    id="sfh-rev-level"
                    value={reviewForm.jurisdictionLevel}
                    onChange={(e) => setReviewForm((f) => ({ ...f, jurisdictionLevel: e.target.value }))}
                  >
                    {JURISDICTION_LEVELS.map((lvl) => (
                      <option key={lvl.id} value={lvl.id}>
                        {lvl.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-sfh-field">
                  <label htmlFor="sfh-rev-jname">Jurisdiction name</label>
                  <input
                    id="sfh-rev-jname"
                    value={reviewForm.jurisdictionName}
                    onChange={(e) => setReviewForm((f) => ({ ...f, jurisdictionName: e.target.value }))}
                  />
                </div>
                <div className="chs-sfh-field">
                  <label htmlFor="sfh-rev-cat">Category</label>
                  <select
                    id="sfh-rev-cat"
                    value={reviewForm.category}
                    onChange={(e) => setReviewForm((f) => ({ ...f, category: e.target.value }))}
                  >
                    {DIRECTORY_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-sfh-field">
                  <label htmlFor="sfh-rev-url">Authoritative source URL (https://)</label>
                  <input
                    id="sfh-rev-url"
                    type="url"
                    placeholder="https://fssai.gov.in/"
                    value={reviewForm.sourceUrl}
                    onChange={(e) => setReviewForm((f) => ({ ...f, sourceUrl: e.target.value }))}
                  />
                </div>
                <div className="chs-sfh-field">
                  <label htmlFor="sfh-rev-summary">Plain-language summary</label>
                  <textarea
                    id="sfh-rev-summary"
                    rows={2}
                    value={reviewForm.plainSummary}
                    onChange={(e) => setReviewForm((f) => ({ ...f, plainSummary: e.target.value }))}
                  />
                </div>
                <div className="chs-sfh-field">
                  <label htmlFor="sfh-rev-notes">Reviewer notes (no personal data)</label>
                  <input
                    id="sfh-rev-notes"
                    value={reviewForm.reviewerNotes}
                    onChange={(e) => setReviewForm((f) => ({ ...f, reviewerNotes: e.target.value }))}
                  />
                </div>

                <div style={{ fontSize: '0.82rem' }}>
                  <strong>Live check: </strong>
                  {liveValidation.valid ? 'Schema valid' : `${liveValidation.errors.length} validation issue(s)`} ·{' '}
                  {liveDuplicates.hasPotentialDuplicate
                    ? `${liveDuplicates.matches.length} potential duplicate(s)`
                    : 'No duplicates detected'}
                </div>

                <button type="submit" className="chs-sfh-btn chs-sfh-btn-primary">
                  <CheckCircle2 size={14} aria-hidden="true" />
                  Submit record (admin gated)
                </button>
              </form>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <form className="chs-sfh-card" onSubmit={handleModerateRecord}>
                  <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Update verification status</h2>
                  <div className="chs-sfh-field">
                    <label htmlFor="sfh-mod-record">Existing record</label>
                    <select
                      id="sfh-mod-record"
                      value={selectedReviewRecordId}
                      onChange={(e) => setSelectedReviewRecordId(e.target.value)}
                    >
                      {records.map((rec) => (
                        <option key={rec.id} value={rec.id}>
                          {rec.title} ({rec.verificationStatus})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-sfh-field">
                    <label htmlFor="sfh-mod-status">New verification status</label>
                    <select
                      id="sfh-mod-status"
                      value={moderationStatus}
                      onChange={(e) => setModerationStatus(e.target.value)}
                    >
                      {VERIFICATION_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-sfh-field">
                    <label htmlFor="sfh-mod-reason">Amendment / review reason</label>
                    <input
                      id="sfh-mod-reason"
                      placeholder="Explain why status changed"
                      value={moderationReason}
                      onChange={(e) => setModerationReason(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="chs-sfh-btn chs-sfh-btn-primary">
                    Record review decision
                  </button>
                </form>

                <section className="chs-sfh-card" aria-labelledby="sfh-audit-heading">
                  <div className="chs-sfh-card-head">
                    <h2 id="sfh-audit-heading" style={{ margin: 0, fontSize: '1.1rem' }}>
                      Auditable change history
                    </h2>
                    <button type="button" className="chs-sfh-btn" onClick={handleLoadAuditLog}>
                      Load audit log
                    </button>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary, #475569)' }}>
                    Access: {canAudit ? 'Authorized' : 'Restricted to admin audit role'}. Hash chain:{' '}
                    {auditEntries.length === 0 ? 'No entries loaded' : auditChainStatus.intact ? 'Intact' : 'Broken'}.
                  </p>
                  {auditError && (
                    <p role="alert" className="chs-sfh-banner chs-sfh-banner-danger" style={{ margin: 0 }}>
                      {auditError}
                    </p>
                  )}
                  {auditEntries.length > 0 && (
                    <ul className="chs-sfh-history">
                      {auditEntries.map((entry) => (
                        <li key={entry.auditId}>
                          <strong>{entry.action}</strong> ({entry.recordId}): {entry.previousStatus} →{' '}
                          {entry.nextStatus} — {entry.reason} [hash: {entry.entryHash}]
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
