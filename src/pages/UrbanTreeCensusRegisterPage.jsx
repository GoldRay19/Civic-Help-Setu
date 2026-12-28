import { useState, useEffect, useMemo, useRef, useContext } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Download,
  EyeOff,
  Lock,
  Printer,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { LanguageContext } from '../context/LanguageContext.jsx';
import { can } from '../services/accessControl.js';
import {
  INITIAL_TREE_REGISTER_RECORDS,
  JURISDICTION_LEVELS,
  REGISTER_CATEGORIES,
  VERIFICATION_STATUSES,
  GUIDED_JOURNEY_STEPS,
  EVIDENCE_CHECKLIST_ITEMS,
  TREE_CENSUS_GLOSSARY,
  RELATED_EXISTING_ROUTES,
} from '../data/urbanTreeCensusData.js';
import {
  DISCLAIMER_TEXT,
  USER_NOTE_LABEL,
  filterRegisterRecords,
  groupByJurisdiction,
  computeChecklistProgress,
  detectSensitiveData,
  redactSensitiveText,
  createUrbanTreeCensusGovernanceEngine,
  verifyAuditChain,
  buildPrintableSummary,
} from '../services/urbanTreeCensusService.js';
import {
  loadDraftState,
  saveDraftState,
  clearScopedDraft,
  purgeAllOnConsentWithdrawal,
  exportRedactedDraftJson,
} from '../services/urbanTreeCensusStorage.js';
import TreeCensusRecordCard from '../components/urbanTreeCensus/TreeCensusRecordCard.jsx';
import './UrbanTreeCensusRegisterPage.css';

const TABS = [
  { id: 'register', labelKey: 'urbanTreeCensus.tabs.register', fallback: '1. Register & Sources', icon: Search },
  { id: 'journey', labelKey: 'urbanTreeCensus.tabs.journey', fallback: '2. Guided Objection Journey', icon: ClipboardCheck },
  { id: 'notes', labelKey: 'urbanTreeCensus.tabs.notes', fallback: '3. Private Notes & Drafts', icon: Lock },
  { id: 'summary', labelKey: 'urbanTreeCensus.tabs.summary', fallback: '4. Glossary & Print Summary', icon: BookOpen },
  { id: 'review', labelKey: 'urbanTreeCensus.tabs.review', fallback: '5. Record Review & Audit', icon: Scale },
];

export default function UrbanTreeCensusRegisterPage({
  initialTab = 'register',
  initialViewState = 'ready',
  initialRecords = INITIAL_TREE_REGISTER_RECORDS,
  accountScope = 'local-device',
  referenceDate,
}) {
  const langContext = useContext(LanguageContext);
  const t = (key, fallback) => {
    if (langContext && typeof langContext.t === 'function') {
      const value = langContext.t(key);
      if (value && value !== key) return value;
    }
    return fallback;
  };

  const effectiveRefDate = useMemo(() => referenceDate || new Date(), [referenceDate]);

  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.id === initialTab) ? initialTab : 'register'
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [announcement, setAnnouncement] = useState('');
  const [isOffline, setIsOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );

  // Governance engine holds working register + audit trail for admin reviewers
  const engineRef = useRef(null);
  if (!engineRef.current) {
    engineRef.current = createUrbanTreeCensusGovernanceEngine({
      initialRecords,
      enforceClientPermission: true,
    });
  }

  const [records, setRecords] = useState(() => engineRef.current.getRecords());

  // Filter state
  const [query, setQuery] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  // Draft / consent state
  const initialDraft = useMemo(() => loadDraftState(accountScope), [accountScope]);
  const [consentGranted, setConsentGranted] = useState(initialDraft.consentGranted);
  const [checkedIds, setCheckedIds] = useState(initialDraft.draft.checkedIds);
  const [userNotes, setUserNotes] = useState(initialDraft.draft.userNotes);
  const [lowBandwidth, setLowBandwidth] = useState(initialDraft.draft.lowBandwidth);
  const [draftFeedback, setDraftFeedback] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [noteCategory, setNoteCategory] = useState('observation');
  const [noteError, setNoteError] = useState('');

  // Review form state (admin only)
  const canReview = can('urbanTreeCensus.review');
  const canAudit = can('urbanTreeCensus.audit');
  const [newRecordForm, setNewRecordForm] = useState({
    title: '',
    authority: '',
    jurisdictionLevel: 'municipal',
    category: 'tree-census',
    state: '',
    cityOrDistrict: '',
    sourceUrl: '',
    publishedDate: '',
    effectiveDate: '',
    lastVerifiedAt: '',
    verificationStatus: 'incomplete',
    objectionWindowNote: '',
    summary: '',
    reviewerNote: '',
  });
  const [reviewFormFeedback, setReviewFormFeedback] = useState('');
  const [reviewFormErrors, setReviewFormErrors] = useState([]);
  const [statusChangeTargetId, setStatusChangeTargetId] = useState(records[0]?.id || '');
  const [statusChangeNext, setStatusChangeNext] = useState('stale');
  const [statusChangeReason, setStatusChangeReason] = useState('');
  const [statusChangeSupersededBy, setStatusChangeSupersededBy] = useState('');
  const [statusChangeFeedback, setStatusChangeFeedback] = useState('');

  const tabButtonRefs = useRef({});

  useEffect(() => {
    const onOnline = () => {
      setIsOffline(false);
      setAnnouncement('Connection restored. Cached directory remains available.');
    };
    const onOffline = () => {
      setIsOffline(true);
      setAnnouncement('You appear to be offline. Showing saved reference data.');
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
      }
    };
  }, []);

  const stateOptions = useMemo(
    () => Array.from(new Set(records.map((r) => r.state).filter(Boolean))).sort(),
    [records]
  );

  const categoryLabels = useMemo(() => {
    const map = {};
    for (const c of REGISTER_CATEGORIES) map[c.id] = c.label;
    return map;
  }, []);

  const filteredRecords = useMemo(
    () =>
      filterRegisterRecords(
        records,
        {
          query,
          jurisdictionLevel: jurisdictionFilter,
          category: categoryFilter,
          status: statusFilter,
          state: stateFilter,
          flaggedOnly,
        },
        effectiveRefDate
      ),
    [records, query, jurisdictionFilter, categoryFilter, statusFilter, stateFilter, flaggedOnly, effectiveRefDate]
  );

  const jurisdictionGroups = useMemo(
    () => groupByJurisdiction(filteredRecords),
    [filteredRecords]
  );

  const progress = useMemo(
    () => computeChecklistProgress(checkedIds, EVIDENCE_CHECKLIST_ITEMS),
    [checkedIds]
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableSummary({
        records: filteredRecords,
        checkedIds,
        userNotes,
        selectedJurisdiction: jurisdictionFilter,
        selectedState: stateFilter === 'all' ? '' : stateFilter,
      }),
    [filteredRecords, checkedIds, userNotes, jurisdictionFilter, stateFilter]
  );

  const auditEntries = useMemo(() => {
    if (!canAudit) return [];
    try {
      return engineRef.current.getAuditLog();
    } catch {
      return [];
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAudit, records]);

  const auditIntegrity = useMemo(() => verifyAuditChain(auditEntries), [auditEntries]);

  const persistDraftIfConsented = (nextChecked, nextNotes, nextLowBw, granted = consentGranted) => {
    if (!granted) return;
    const res = saveDraftState({
      consentGranted: true,
      accountScope,
      draft: {
        checkedIds: nextChecked,
        selectedJurisdiction: jurisdictionFilter,
        selectedState: stateFilter === 'all' ? '' : stateFilter,
        userNotes: nextNotes,
        lowBandwidth: nextLowBw,
      },
    });
    if (!res.ok) {
      setDraftFeedback(res.message);
    } else {
      setDraftFeedback('Draft saved locally on this device.');
    }
  };

  const handleConsentToggle = (checked) => {
    setConsentGranted(checked);
    if (!checked) {
      purgeAllOnConsentWithdrawal();
      setDraftFeedback('Local storage consent withdrawn. Saved drafts purged from this device.');
      setAnnouncement('Local storage consent withdrawn and drafts purged.');
    } else {
      persistDraftIfConsented(checkedIds, userNotes, lowBandwidth, true);
      setAnnouncement('Local draft saving enabled.');
    }
  };

  const handleToggleChecklist = (id) => {
    const next = checkedIds.includes(id)
      ? checkedIds.filter((item) => item !== id)
      : [...checkedIds, id];
    setCheckedIds(next);
    persistDraftIfConsented(next, userNotes, lowBandwidth);
  };

  const handleAddNote = (e) => {
    e.preventDefault();
    setNoteError('');
    const trimmed = noteInput.trim();
    if (trimmed.length < 3) {
      setNoteError('Enter at least 3 characters for a personal note.');
      return;
    }
    const sensitive = detectSensitiveData(trimmed);
    if (sensitive.hasSensitiveData) {
      setNoteError(
        `Blocked: sensitive values detected (${sensitive.matches.map((m) => m.label).join(', ')}). Never enter passwords, OTPs, ID numbers, bank details, emails, or phone numbers.`
      );
      return;
    }
    const nextNote = {
      id: `note-${Date.now()}`,
      text: redactSensitiveText(trimmed, 500),
      category: noteCategory,
      createdAt: new Date().toISOString(),
      label: USER_NOTE_LABEL,
    };
    const nextNotes = [nextNote, ...userNotes];
    setUserNotes(nextNotes);
    setNoteInput('');
    setAnnouncement('Personal user-entered note added. Not official status.');
    persistDraftIfConsented(checkedIds, nextNotes, lowBandwidth);
  };

  const handleDeleteNote = (id) => {
    const nextNotes = userNotes.filter((n) => n.id !== id);
    setUserNotes(nextNotes);
    persistDraftIfConsented(checkedIds, nextNotes, lowBandwidth);
  };

  const handleClearDraft = () => {
    clearScopedDraft(accountScope);
    setCheckedIds([]);
    setUserNotes([]);
    setDraftFeedback('Draft cleared for this account scope.');
    setAnnouncement('Local draft cleared.');
  };

  const handleResetFilters = () => {
    setQuery('');
    setJurisdictionFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
    setStateFilter('all');
    setFlaggedOnly(false);
    setAnnouncement('Filters reset to show all register entries.');
  };

  const handleJumpToSupersededTarget = (targetId) => {
    handleResetFilters();
    setActiveTab('register');
    setAnnouncement(`Showing record ${targetId}.`);
    if (typeof document !== 'undefined') {
      const el = document.querySelector(`[data-record-id="${targetId}"]`);
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  };

  const handleTabKeyDown = (e, currentIdx) => {
    let targetIdx = null;
    if (e.key === 'ArrowRight') targetIdx = (currentIdx + 1) % TABS.length;
    if (e.key === 'ArrowLeft') targetIdx = (currentIdx - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') targetIdx = 0;
    if (e.key === 'End') targetIdx = TABS.length - 1;
    if (targetIdx !== null) {
      e.preventDefault();
      const targetTab = TABS[targetIdx];
      setActiveTab(targetTab.id);
      const btn = tabButtonRefs.current[targetTab.id];
      if (btn && typeof btn.focus === 'function') btn.focus();
    }
  };

  const handleExportJson = () => {
    try {
      const content = exportRedactedDraftJson(printableSummary);
      const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'urban-tree-census-summary-redacted.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setAnnouncement('Redacted JSON summary exported.');
    } catch {
      setAnnouncement('Could not export summary in this environment.');
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleSubmitNewRecord = (e) => {
    e.preventDefault();
    setReviewFormErrors([]);
    setReviewFormFeedback('');
    try {
      const res = engineRef.current.submitRecord(newRecordForm);
      if (!res.ok) {
        setReviewFormErrors(res.errors);
        return;
      }
      setRecords(engineRef.current.getRecords());
      setReviewFormFeedback(`Added record "${res.record.title}" with audit log entry.`);
      setNewRecordForm({
        title: '',
        authority: '',
        jurisdictionLevel: 'municipal',
        category: 'tree-census',
        state: '',
        cityOrDistrict: '',
        sourceUrl: '',
        publishedDate: '',
        effectiveDate: '',
        lastVerifiedAt: '',
        verificationStatus: 'incomplete',
        objectionWindowNote: '',
        summary: '',
        reviewerNote: '',
      });
    } catch (err) {
      setReviewFormErrors([err?.message || 'Permission denied for adding public records.']);
    }
  };

  const handleStatusUpdate = (e) => {
    e.preventDefault();
    setStatusChangeFeedback('');
    try {
      const res = engineRef.current.reviewRecord({
        recordId: statusChangeTargetId,
        nextStatus: statusChangeNext,
        reason: statusChangeReason,
        supersededBy: statusChangeSupersededBy,
      });
      if (!res.ok) {
        setStatusChangeFeedback(res.errors.join(' '));
        return;
      }
      setRecords(engineRef.current.getRecords());
      setStatusChangeReason('');
      setStatusChangeSupersededBy('');
      setStatusChangeFeedback(`Updated ${res.record.id} to ${res.record.verificationStatus} (v${res.record.version}).`);
    } catch (err) {
      setStatusChangeFeedback(err?.message || 'Permission denied for reviewing records.');
    }
  };

  return (
    <main className={`chs-utc-page ${lowBandwidth ? 'chs-utc-low-bw' : ''}`}>
      <a href="#utc-main-panel" className="chs-utc-skip-link">
        Skip to register content
      </a>

      <div aria-live="polite" className="chs-utc-sr-only">
        {announcement}
      </div>

      <header className="chs-utc-header">
        <p className="chs-utc-eyebrow">
          {t('urbanTreeCensus.eyebrow', 'Urban Canopy · Tree Protection & Public Notices')}
        </p>

        <div className="chs-utc-header-row">
          <div>
            <h1 className="chs-utc-title">
              {t(
                'urbanTreeCensus.title',
                'Urban Tree Census, Pruning Permission & Citizen Objection Register'
              )}
            </h1>
            <p className="chs-utc-subtitle">
              {t(
                'urbanTreeCensus.subtitle',
                'Browse source-linked municipal tree census entries, pruning and felling permission desks, public tree notices, and citizen objection channels — kept strictly separate by national, state, district, municipal, and agency authority.'
              )}
            </p>
          </div>

          <div className="chs-utc-header-controls">
            <label className="chs-utc-toggle-label">
              <input
                type="checkbox"
                checked={lowBandwidth}
                onChange={(e) => {
                  const next = e.target.checked;
                  setLowBandwidth(next);
                  persistDraftIfConsented(checkedIds, userNotes, next);
                }}
              />
              <EyeOff size={15} aria-hidden="true" />
              <span>Low-bandwidth mode</span>
            </label>
          </div>
        </div>

        <div className="chs-utc-banner" role="note">
          <ShieldAlert size={18} aria-hidden="true" />
          <span>{DISCLAIMER_TEXT}</span>
        </div>

        {isOffline ? (
          <div className="chs-utc-banner chs-utc-banner-offline" role="status">
            <WifiOff size={18} aria-hidden="true" />
            <span>
              You are currently offline. Published reference records stay readable and consent-gated local drafts remain on this device.
            </span>
          </div>
        ) : null}
      </header>

      <div role="tablist" aria-label="Urban tree census register sections" className="chs-utc-tablist">
        {TABS.map((tab, index) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`utc-tab-${tab.id}`}
              ref={(el) => {
                tabButtonRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`utc-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className="chs-utc-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{t(tab.labelKey, tab.fallback)}</span>
            </button>
          );
        })}
      </div>

      <section
        id="utc-main-panel"
        className="chs-utc-panel"
        tabIndex={-1}
      >
        {viewState === 'loading' ? (
          <div className="chs-utc-state-box" role="status">
            <RefreshCw size={24} aria-hidden="true" />
            <h2>Loading tree census &amp; notice register…</h2>
            <p>Checking saved sources and freshness indicators.</p>
          </div>
        ) : viewState === 'error' ? (
          <div className="chs-utc-state-box" role="alert">
            <AlertTriangle size={24} aria-hidden="true" />
            <h2>Could not refresh register data</h2>
            <p>The source snapshot could not be loaded right now. Retry to restore the verified directory view.</p>
            <button
              type="button"
              className="chs-utc-btn chs-utc-btn-primary"
              onClick={() => {
                setViewState('ready');
                setAnnouncement('Register reloaded.');
              }}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>Retry loading register</span>
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'register' ? (
              <div
                id="utc-panel-register"
                role="tabpanel"
                aria-labelledby="utc-tab-register"
              >
                <div className="chs-utc-filters" role="search" aria-label="Filter tree register records">
                  <div className="chs-utc-field">
                    <label htmlFor="utc-search">Search authority, city, or notice</label>
                    <input
                      id="utc-search"
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="e.g., PMC, DPTA, census, heritage"
                    />
                  </div>

                  <div className="chs-utc-field">
                    <label htmlFor="utc-jurisdiction">Jurisdiction tier</label>
                    <select
                      id="utc-jurisdiction"
                      value={jurisdictionFilter}
                      onChange={(e) => setJurisdictionFilter(e.target.value)}
                    >
                      <option value="all">All tiers (kept separate)</option>
                      {JURISDICTION_LEVELS.map((tier) => (
                        <option key={tier.id} value={tier.id}>
                          {tier.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="chs-utc-field">
                    <label htmlFor="utc-category">Register category</label>
                    <select
                      id="utc-category"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                    >
                      <option value="all">All categories</option>
                      {REGISTER_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="chs-utc-field">
                    <label htmlFor="utc-state">State / region</label>
                    <select
                      id="utc-state"
                      value={stateFilter}
                      onChange={(e) => setStateFilter(e.target.value)}
                    >
                      <option value="all">All states &amp; UTs</option>
                      {stateOptions.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="chs-utc-field">
                    <label htmlFor="utc-status">Verification status</label>
                    <select
                      id="utc-status"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                    >
                      <option value="all">All statuses</option>
                      {VERIFICATION_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="chs-utc-filter-check">
                    <input
                      type="checkbox"
                      checked={flaggedOnly}
                      onChange={(e) => setFlaggedOnly(e.target.checked)}
                    />
                    <span>Flagged for review only</span>
                  </label>
                </div>

                {filteredRecords.length === 0 ? (
                  <div className="chs-utc-state-box">
                    <Search size={24} aria-hidden="true" />
                    <h2>No records match your filters</h2>
                    <p>Reset filters to browse all published national, state, district, municipal, and agency entries.</p>
                    <button type="button" className="chs-utc-btn chs-utc-btn-secondary" onClick={handleResetFilters}>
                      Reset filters
                    </button>
                  </div>
                ) : (
                  jurisdictionGroups.map((tier) => (
                    <section key={tier.id} className="chs-utc-tier-section" aria-labelledby={`utc-tier-${tier.id}`}>
                      <div className="chs-utc-tier-header">
                        <div>
                          <h3 id={`utc-tier-${tier.id}`}>{tier.label}</h3>
                          <p className="chs-utc-tier-desc">{tier.description}</p>
                        </div>
                        <span className="chs-utc-count-pill">
                          {tier.records.length} {tier.records.length === 1 ? 'record' : 'records'}
                        </span>
                      </div>

                      {tier.records.length === 0 ? (
                        <p className="chs-utc-meta">No entries in this jurisdiction tier match the active filters.</p>
                      ) : (
                        <div className="chs-utc-card-grid">
                          {tier.records.map((rec) => (
                            <TreeCensusRecordCard
                              key={rec.id}
                              record={rec}
                              categoryLabel={categoryLabels[rec.category] || rec.category}
                              referenceDate={effectiveRefDate}
                              onSelectSuperseded={handleJumpToSupersededTarget}
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  ))
                )}
              </div>
            ) : null}

            {activeTab === 'journey' ? (
              <div
                id="utc-panel-journey"
                role="tabpanel"
                aria-labelledby="utc-tab-journey"
              >
                <h2>Guided citizen objection &amp; verification journey</h2>
                <p className="chs-utc-subtitle">
                  Follow these plain-language steps for any specific authority notice. Always verify exact objection deadlines and rules on the issuing authority’s portal.
                </p>

                <ol className="chs-utc-steps-list">
                  {GUIDED_JOURNEY_STEPS.map((step) => (
                    <li key={step.id} className="chs-utc-card">
                      <h3>{step.title}</h3>
                      <p className="chs-utc-card-summary">{step.description}</p>
                      <p className="chs-utc-meta"><strong>Tip:</strong> {step.tip}</p>
                    </li>
                  ))}
                </ol>

                <h2>Required vs optional evidence checklist</h2>
                <div className="chs-utc-progress-wrap">
                  <label htmlFor="utc-checklist-progress">
                    Required: {progress.requiredDone}/{progress.requiredTotal} ({progress.requiredPercent}%) · Optional: {progress.optionalDone}/{progress.optionalTotal}
                  </label>
                  <progress
                    id="utc-checklist-progress"
                    max={progress.requiredTotal || 1}
                    value={progress.requiredDone}
                  />
                </div>

                <ul className="chs-utc-checklist">
                  {EVIDENCE_CHECKLIST_ITEMS.map((item) => (
                    <li key={item.id} className="chs-utc-checklist-item">
                      <input
                        id={item.id}
                        type="checkbox"
                        checked={checkedIds.includes(item.id)}
                        onChange={() => handleToggleChecklist(item.id)}
                      />
                      <label htmlFor={item.id}>
                        <strong>{item.required ? 'Required check' : 'Optional check'}</strong> ({item.category}): {item.label}
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {activeTab === 'notes' ? (
              <div
                id="utc-panel-notes"
                role="tabpanel"
                aria-labelledby="utc-tab-notes"
              >
                <h2>Private notes &amp; consent-gated local drafts</h2>
                <div className="chs-utc-banner" role="note">
                  <Lock size={18} aria-hidden="true" />
                  <span>
                    Every entry below is marked <strong>{USER_NOTE_LABEL}</strong>. Sensitive values are blocked automatically — never enter passwords, OTPs, full ID numbers, bank/IFSC details, phone numbers, or emails.
                  </span>
                </div>

                <div className="chs-utc-card" style={{ marginTop: '1rem' }}>
                  <div className="chs-utc-header-controls">
                    <label className="chs-utc-toggle-label">
                      <input
                        type="checkbox"
                        checked={consentGranted}
                        onChange={(e) => handleConsentToggle(e.target.checked)}
                      />
                      <span>Allow local draft saving on this device</span>
                    </label>
                    <button
                      type="button"
                      className="chs-utc-btn chs-utc-btn-secondary"
                      onClick={handleClearDraft}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>Clear draft</span>
                    </button>
                  </div>
                  {draftFeedback ? <p className="chs-utc-meta">{draftFeedback}</p> : null}
                </div>

                <form onSubmit={handleAddNote} className="chs-utc-card" style={{ marginTop: '1rem' }}>
                  <div className="chs-utc-field">
                    <label htmlFor="utc-note-category">Note type</label>
                    <select
                      id="utc-note-category"
                      value={noteCategory}
                      onChange={(e) => setNoteCategory(e.target.value)}
                    >
                      <option value="observation">Site / notice observation</option>
                      <option value="objection-prep">Objection drafting reminder</option>
                      <option value="followup">Personal follow-up reminder</option>
                    </select>
                  </div>
                  <div className="chs-utc-field">
                    <label htmlFor="utc-note-text">Personal note (non-sensitive only)</label>
                    <textarea
                      id="utc-note-text"
                      rows={3}
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Example: Posted ward notice lists 4 trees near east park gate; re-check official PDF before closing date."
                    />
                  </div>
                  {noteError ? (
                    <div className="chs-utc-banner chs-utc-banner-error" role="alert">
                      <span>{noteError}</span>
                    </div>
                  ) : null}
                  <div>
                    <button type="submit" className="chs-utc-btn chs-utc-btn-primary">
                      Add user-entered note
                    </button>
                  </div>
                </form>

                <div style={{ marginTop: '1rem', display: 'grid', gap: '0.75rem' }}>
                  {userNotes.length === 0 ? (
                    <p className="chs-utc-meta">No personal reminders recorded yet.</p>
                  ) : (
                    userNotes.map((note) => (
                      <div key={note.id} className="chs-utc-note-card">
                        <span className="chs-utc-user-label">{USER_NOTE_LABEL}</span>
                        <p className="chs-utc-card-summary">{note.text}</p>
                        <div className="chs-utc-card-actions">
                          <span className="chs-utc-meta">Category: {note.category}</span>
                          <button
                            type="button"
                            className="chs-utc-btn chs-utc-btn-secondary"
                            onClick={() => handleDeleteNote(note.id)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : null}

            {activeTab === 'summary' ? (
              <div
                id="utc-panel-summary"
                role="tabpanel"
                aria-labelledby="utc-tab-summary"
              >
                <h2>Plain-language glossary</h2>
                <div className="chs-utc-glossary-grid">
                  {TREE_CENSUS_GLOSSARY.map((item) => (
                    <article key={item.term} className="chs-utc-card">
                      <h3>{item.term}</h3>
                      <p className="chs-utc-card-summary">{item.plainMeaning}</p>
                    </article>
                  ))}
                </div>

                <h2>Printable preparation summary</h2>
                <div className="chs-utc-card-actions" style={{ marginBottom: '0.75rem' }}>
                  <button type="button" className="chs-utc-btn chs-utc-btn-primary" onClick={handlePrint}>
                    <Printer size={15} aria-hidden="true" />
                    <span>Print summary</span>
                  </button>
                  <button type="button" className="chs-utc-btn chs-utc-btn-secondary" onClick={handleExportJson}>
                    <Download size={15} aria-hidden="true" />
                    <span>Export redacted JSON</span>
                  </button>
                </div>

                <pre className="chs-utc-summary-pre">
                  {exportRedactedDraftJson(printableSummary)}
                </pre>
              </div>
            ) : null}

            {activeTab === 'review' ? (
              <div
                id="utc-panel-review"
                role="tabpanel"
                aria-labelledby="utc-tab-review"
              >
                <h2>Record review, validation &amp; audit trail</h2>
                {!canReview && !canAudit ? (
                  <div className="chs-utc-banner" role="note">
                    <Lock size={18} aria-hidden="true" />
                    <span>
                      Public record creation, status changes, and audit logs require admin reviewer permissions (<code>urbanTreeCensus.review</code> / <code>urbanTreeCensus.audit</code>).
                    </span>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: '1.25rem' }}>
                    {canReview ? (
                      <>
                        <form onSubmit={handleSubmitNewRecord} className="chs-utc-card">
                          <h3>Add validated register record</h3>
                          <div className="chs-utc-form-grid">
                            <div className="chs-utc-field">
                              <label htmlFor="utc-new-title">Title</label>
                              <input
                                id="utc-new-title"
                                value={newRecordForm.title}
                                onChange={(e) => setNewRecordForm({ ...newRecordForm, title: e.target.value })}
                                required
                              />
                            </div>
                            <div className="chs-utc-field">
                              <label htmlFor="utc-new-authority">Issuing authority</label>
                              <input
                                id="utc-new-authority"
                                value={newRecordForm.authority}
                                onChange={(e) => setNewRecordForm({ ...newRecordForm, authority: e.target.value })}
                                required
                              />
                            </div>
                            <div className="chs-utc-field">
                              <label htmlFor="utc-new-tier">Jurisdiction tier</label>
                              <select
                                id="utc-new-tier"
                                value={newRecordForm.jurisdictionLevel}
                                onChange={(e) => setNewRecordForm({ ...newRecordForm, jurisdictionLevel: e.target.value })}
                              >
                                {JURISDICTION_LEVELS.map((tier) => (
                                  <option key={tier.id} value={tier.id}>{tier.label}</option>
                                ))}
                              </select>
                            </div>
                            <div className="chs-utc-field">
                              <label htmlFor="utc-new-cat">Category</label>
                              <select
                                id="utc-new-cat"
                                value={newRecordForm.category}
                                onChange={(e) => setNewRecordForm({ ...newRecordForm, category: e.target.value })}
                              >
                                {REGISTER_CATEGORIES.map((cat) => (
                                  <option key={cat.id} value={cat.id}>{cat.label}</option>
                                ))}
                              </select>
                            </div>
                            <div className="chs-utc-field">
                              <label htmlFor="utc-new-state">State / region</label>
                              <input
                                id="utc-new-state"
                                value={newRecordForm.state}
                                onChange={(e) => setNewRecordForm({ ...newRecordForm, state: e.target.value })}
                                required
                              />
                            </div>
                            <div className="chs-utc-field">
                              <label htmlFor="utc-new-url">Source URL</label>
                              <input
                                id="utc-new-url"
                                type="url"
                                value={newRecordForm.sourceUrl}
                                onChange={(e) => setNewRecordForm({ ...newRecordForm, sourceUrl: e.target.value })}
                                placeholder="https://"
                              />
                            </div>
                            <div className="chs-utc-field">
                              <label htmlFor="utc-new-pub">Published date</label>
                              <input
                                id="utc-new-pub"
                                type="date"
                                value={newRecordForm.publishedDate}
                                onChange={(e) => setNewRecordForm({ ...newRecordForm, publishedDate: e.target.value })}
                              />
                            </div>
                            <div className="chs-utc-field">
                              <label htmlFor="utc-new-eff">Effective date</label>
                              <input
                                id="utc-new-eff"
                                type="date"
                                value={newRecordForm.effectiveDate}
                                onChange={(e) => setNewRecordForm({ ...newRecordForm, effectiveDate: e.target.value })}
                              />
                            </div>
                            <div className="chs-utc-field">
                              <label htmlFor="utc-new-status">Status</label>
                              <select
                                id="utc-new-status"
                                value={newRecordForm.verificationStatus}
                                onChange={(e) => setNewRecordForm({ ...newRecordForm, verificationStatus: e.target.value })}
                              >
                                {VERIFICATION_STATUSES.map((st) => (
                                  <option key={st} value={st}>{st}</option>
                                ))}
                              </select>
                            </div>
                            <div className="chs-utc-field">
                              <label htmlFor="utc-new-note">Reviewer note</label>
                              <input
                                id="utc-new-note"
                                value={newRecordForm.reviewerNote}
                                onChange={(e) => setNewRecordForm({ ...newRecordForm, reviewerNote: e.target.value })}
                              />
                            </div>
                          </div>

                          {reviewFormErrors.length > 0 ? (
                            <div className="chs-utc-banner chs-utc-banner-error" role="alert">
                              <ul>
                                {reviewFormErrors.map((err, i) => <li key={i}>{err}</li>)}
                              </ul>
                            </div>
                          ) : null}
                          {reviewFormFeedback ? (
                            <div className="chs-utc-banner chs-utc-banner-ok" role="status">
                              <span>{reviewFormFeedback}</span>
                            </div>
                          ) : null}
                          <div>
                            <button type="submit" className="chs-utc-btn chs-utc-btn-primary">
                              Validate &amp; add record
                            </button>
                          </div>
                        </form>

                        <form onSubmit={handleStatusUpdate} className="chs-utc-card">
                          <h3>Flag / supersede existing record</h3>
                          <div className="chs-utc-form-grid">
                            <div className="chs-utc-field">
                              <label htmlFor="utc-rev-target">Record</label>
                              <select
                                id="utc-rev-target"
                                value={statusChangeTargetId}
                                onChange={(e) => setStatusChangeTargetId(e.target.value)}
                              >
                                {records.map((rec) => (
                                  <option key={rec.id} value={rec.id}>{rec.title}</option>
                                ))}
                              </select>
                            </div>
                            <div className="chs-utc-field">
                              <label htmlFor="utc-rev-status">New status</label>
                              <select
                                id="utc-rev-status"
                                value={statusChangeNext}
                                onChange={(e) => setStatusChangeNext(e.target.value)}
                              >
                                {VERIFICATION_STATUSES.map((st) => (
                                  <option key={st} value={st}>{st}</option>
                                ))}
                              </select>
                            </div>
                            <div className="chs-utc-field">
                              <label htmlFor="utc-rev-sup">Superseded by ID (if superseded)</label>
                              <input
                                id="utc-rev-sup"
                                value={statusChangeSupersededBy}
                                onChange={(e) => setStatusChangeSupersededBy(e.target.value)}
                              />
                            </div>
                            <div className="chs-utc-field">
                              <label htmlFor="utc-rev-reason">Reviewer note (required)</label>
                              <input
                                id="utc-rev-reason"
                                value={statusChangeReason}
                                onChange={(e) => setStatusChangeReason(e.target.value)}
                                required
                              />
                            </div>
                          </div>
                          {statusChangeFeedback ? <p className="chs-utc-meta">{statusChangeFeedback}</p> : null}
                          <div>
                            <button type="submit" className="chs-utc-btn chs-utc-btn-secondary">
                              Record amendment
                            </button>
                          </div>
                        </form>
                      </>
                    ) : null}

                    {canAudit ? (
                      <section className="chs-utc-card" aria-label="Hash-chained audit log">
                        <h3>Auditable change log</h3>
                        <p className="chs-utc-meta">
                          Chain integrity: {auditIntegrity.valid ? `Valid (${auditEntries.length} entries)` : `Broken at #${auditIntegrity.brokenAtIndex}`}
                        </p>
                        {auditEntries.length === 0 ? (
                          <p className="chs-utc-meta">No reviewer mutations recorded in this session yet.</p>
                        ) : (
                          <ol className="chs-utc-audit-list">
                            {auditEntries.map((entry) => (
                              <li key={entry.hash}>
                                <strong>#{entry.seq} {entry.action}</strong> on <code>{entry.recordId}</code>: {entry.note} ({entry.timestamp.slice(0, 19)}Z)
                              </li>
                            ))}
                          </ol>
                        )}
                      </section>
                    ) : null}
                  </div>
                )}
              </div>
            ) : null}
          </>
        )}
      </section>

      <aside className="chs-utc-related" aria-label="Related existing Civic Help Setu workspaces">
        <h2>Related existing Civic Help Setu workspaces</h2>
        <p className="chs-utc-meta">
          This register complements (and does not duplicate) existing tree health, permission, hazard, and plantation survival pages.
        </p>
        <div className="chs-utc-related-grid">
          {RELATED_EXISTING_ROUTES.map((item) => (
            <Link key={item.to} to={item.to} className="chs-utc-related-link">
              <strong>
                {item.label} <ArrowRight size={13} aria-hidden="true" />
              </strong>
              <span>{item.description}</span>
            </Link>
          ))}
        </div>
      </aside>
    </main>
  );
}
