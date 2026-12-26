import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  ClipboardCheck,
  ExternalLink,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader';
import PlatformGuidanceNotice from '../../components/services/PlatformGuidanceNotice';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useNetwork } from '../../context/NetworkContext';
import { fillTextPrintWindow, PETITION_PRINT_BODY_STYLE } from '../../utils/printHtml';
import { safeHttpUrl } from '../../utils/safeContent';
import {
  CHANNEL_TYPES,
  CITIZEN_JOURNEY_STEPS,
  EVIDENCE_CHECKLIST_ITEMS,
  JURISDICTION_LEVELS,
  PLAIN_LANGUAGE_GLOSSARY,
  VERIFICATION_STATUSES,
  getDirectoryMessage,
} from './catalog';
import {
  NOTICE_TIME_ZONE_LABEL,
  OUTAGE_SERVICE_DISCLAIMER,
  buildPrintableSummary,
  canManageDirectoryRecords,
  clearCitizenDraft,
  createEmptyCitizenDraft,
  createUserNoteEntry,
  detectDuplicateRecords,
  evaluateRecordFlags,
  filterDirectoryRecords,
  formatNoticeTime,
  getDirectoryAuditLog,
  loadCitizenDraft,
  loadDirectoryState,
  publishDirectoryRecord,
  saveCitizenDraft,
  validateOutageRecord,
} from './engine';
import { PRIVACY_NOTICE } from './privacy';
import './workspace.css';

const TABS = [
  { id: 'directory', label: 'Notices & Alternate Channels' },
  { id: 'journey', label: 'Guided Citizen Checklist & Notes' },
  { id: 'review', label: 'Validate, Duplicate Check & Audit' },
];

const INITIAL_FORM = {
  serviceName: '',
  title: '',
  summary: '',
  issuingAuthority: '',
  jurisdictionLevel: 'national',
  jurisdictionLabel: '',
  noticeType: 'maintenance_window',
  sourceUrl: '',
  sourceName: '',
  publicationDate: '',
  effectiveDate: '',
  lastVerifiedAt: '',
  ttlDays: '14',
  verificationStatus: 'unverified',
  reviewerNotes: '',
};

const getBadgeClass = (tone) => {
  if (tone === 'success') return 'pod-badge pod-badge--success';
  if (tone === 'warning') return 'pod-badge pod-badge--warning';
  if (tone === 'danger') return 'pod-badge pod-badge--danger';
  return 'pod-badge pod-badge--neutral';
};

export default function PortalOutageDirectoryWorkspace({
  initialRecords = null,
  initialLoading = false,
  initialError = '',
  customStorage = null,
  evaluationNow = null,
} = {}) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { isOnline } = useNetwork();
  const tDir = useCallback((key) => getDirectoryMessage(language, key), [language]);

  const canReview = canManageDirectoryRecords(user);
  const nowRef = useMemo(() => (evaluationNow ? new Date(evaluationNow) : new Date()), [evaluationNow]);

  const [activeTab, setActiveTab] = useState('directory');
  const [records, setRecords] = useState(() =>
    Array.isArray(initialRecords) ? initialRecords : loadDirectoryState(customStorage).records
  );
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [loadError, setLoadError] = useState(initialError);
  const [recoveredNotice, setRecoveredNotice] = useState(() => {
    if (Array.isArray(initialRecords)) return false;
    return loadDirectoryState(customStorage).recoveredFromCorrupt;
  });

  // Filters
  const [query, setQuery] = useState('');
  const [jurisdictionLevel, setJurisdictionLevel] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [channelTypeFilter, setChannelTypeFilter] = useState('all');
  const [includeSuperseded, setIncludeSuperseded] = useState(false);

  // Citizen draft & journey state
  const [draftInit] = useState(() => loadCitizenDraft(customStorage));
  const [draft, setDraft] = useState(() => draftInit.draft);
  const [draftBanner, setDraftBanner] = useState(() =>
    draftInit.recoveredFromCorrupt
      ? 'Saved browser draft could not be read and was safely reset to a blank checklist.'
      : draftInit.hasSavedDraft
        ? tDir('draftRestoredBanner')
        : ''
  );
  const [noteInput, setNoteInput] = useState('');
  const [noteFeedback, setNoteFeedback] = useState('');

  // Submission / validation / audit state
  const [formState, setFormState] = useState(INITIAL_FORM);
  const [validationResult, setValidationResult] = useState(null);
  const [duplicateHits, setDuplicateHits] = useState([]);
  const [formMessage, setFormMessage] = useState('');
  const [auditEntries, setAuditEntries] = useState([]);
  const [auditMessage, setAuditMessage] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    if (!canReview) {
      setAuditEntries([]);
      return;
    }
    try {
      setAuditEntries(getDirectoryAuditLog({ actor: user, customStorage }));
    } catch {
      setAuditEntries([]);
    }
  }, [canReview, user, customStorage, records]);

  const filteredItems = useMemo(
    () =>
      filterDirectoryRecords(records, {
        query,
        jurisdictionLevel,
        status: statusFilter,
        channelType: channelTypeFilter,
        includeSuperseded,
        now: nowRef,
      }),
    [records, query, jurisdictionLevel, statusFilter, channelTypeFilter, includeSuperseded, nowRef]
  );

  const flaggedCount = useMemo(
    () => records.filter((rec) => evaluateRecordFlags(rec, records, nowRef).needsReview).length,
    [records, nowRef]
  );

  const stepProgress = useMemo(() => {
    const doneSteps = draft.completedStepIds.length;
    const totalSteps = CITIZEN_JOURNEY_STEPS.length;
    return {
      doneSteps,
      totalSteps,
      percent: totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0,
    };
  }, [draft.completedStepIds]);

  const requiredEvidenceDone = useMemo(() => {
    const requiredIds = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.required).map((i) => i.id);
    const done = requiredIds.filter((id) => draft.checkedEvidenceIds.includes(id)).length;
    return { done, total: requiredIds.length };
  }, [draft.checkedEvidenceIds]);

  const handleRefresh = useCallback(() => {
    setIsLoading(true);
    setLoadError('');
    try {
      const loaded = loadDirectoryState(customStorage);
      setRecords(loaded.records);
      setRecoveredNotice(loaded.recoveredFromCorrupt);
      setAnnouncement(`Refreshed ${loaded.records.length} directory records.`);
    } catch (err) {
      setLoadError(err?.message || 'Unable to load portal outage records.');
      setAnnouncement('Failed to refresh directory records.');
    } finally {
      setIsLoading(false);
    }
  }, [customStorage]);

  const handleResetFilters = () => {
    setQuery('');
    setJurisdictionLevel('all');
    setStatusFilter('all');
    setChannelTypeFilter('all');
    setIncludeSuperseded(false);
    setAnnouncement('All directory filters cleared.');
  };

  const handleTabKeyDown = (event, index) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') {
      return;
    }
    event.preventDefault();
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const persistDraft = (nextDraft) => {
    const { draft: saved, redactionCount } = saveCitizenDraft(nextDraft, customStorage);
    setDraft(saved);
    return redactionCount;
  };

  const toggleStep = (stepId) => {
    const exists = draft.completedStepIds.includes(stepId);
    const nextIds = exists
      ? draft.completedStepIds.filter((id) => id !== stepId)
      : [...draft.completedStepIds, stepId];
    persistDraft({ ...draft, completedStepIds: nextIds });
  };

  const toggleEvidence = (evidenceId) => {
    const exists = draft.checkedEvidenceIds.includes(evidenceId);
    const nextIds = exists
      ? draft.checkedEvidenceIds.filter((id) => id !== evidenceId)
      : [...draft.checkedEvidenceIds, evidenceId];
    persistDraft({ ...draft, checkedEvidenceIds: nextIds });
  };

  const handleAddNote = (event) => {
    event.preventDefault();
    setNoteFeedback('');
    try {
      const { entry, redactionCount } = createUserNoteEntry(noteInput);
      const nextNotes = [entry, ...draft.personalNotes];
      persistDraft({ ...draft, personalNotes: nextNotes });
      setNoteInput('');
      const msg =
        redactionCount > 0
          ? `Added as a user-entered note (NOT official status). ${redactionCount} sensitive pattern(s) redacted automatically.`
          : 'Added as a user-entered note (NOT official status).';
      setNoteFeedback(msg);
      setAnnouncement(msg);
    } catch (err) {
      setNoteFeedback(err.message);
    }
  };

  const handleDiscardDraft = () => {
    setDraft(clearCitizenDraft(customStorage));
    setDraftBanner('Local draft cleared. Public directory records were not changed.');
    setAnnouncement('Local draft cleared.');
  };

  const handlePrintSummary = () => {
    const text = buildPrintableSummary({
      draft,
      selectedRecords: filteredItems.slice(0, 8),
      evidenceItems: EVIDENCE_CHECKLIST_ITEMS,
    });
    if (typeof window === 'undefined' || typeof window.open !== 'function') {
      setAnnouncement('Print window is unavailable in this environment.');
      return;
    }
    const win = window.open('', '_blank', 'noopener,noreferrer');
    if (!win) {
      setAnnouncement('Please allow pop-ups to open the printable summary.');
      return;
    }
    fillTextPrintWindow(
      win,
      'Civic Help Setu — Portal Outage & Alternate Channel Summary',
      text,
      PETITION_PRINT_BODY_STYLE
    );
    if (typeof win.print === 'function') {
      win.print();
    }
  };

  const handleFormCheck = () => {
    setFormMessage('');
    const candidate = {
      ...formState,
      ttlDays: Number(formState.ttlDays) || 14,
      sourceName: formState.sourceName || formState.issuingAuthority,
    };
    const res = validateOutageRecord(candidate);
    const dupes = detectDuplicateRecords(candidate, records);
    setValidationResult(res);
    setDuplicateHits(dupes);
    setAnnouncement(
      res.isValid
        ? `Validation passed with ${dupes.length} potential duplicate(s).`
        : `Validation found ${res.errors.length} error(s).`
    );
  };

  const handlePublishRecord = (event) => {
    event.preventDefault();
    setFormMessage('');
    try {
      const candidate = {
        ...formState,
        ttlDays: Number(formState.ttlDays) || 14,
        sourceName: formState.sourceName || formState.issuingAuthority,
      };
      const result = publishDirectoryRecord(candidate, {
        actor: user,
        customStorage,
        now: nowRef,
      });
      setRecords(result.state.records);
      setAuditEntries(result.state.auditLog);
      setFormState(INITIAL_FORM);
      setValidationResult(null);
      setDuplicateHits([]);
      setFormMessage(`Published record ${result.record.id} with audit entry ${result.auditEntry.auditId}.`);
      setAnnouncement('Directory record published.');
    } catch (err) {
      setFormMessage(err.message);
      setAnnouncement(err.message);
    }
  };

  const handleRefreshAudit = () => {
    setAuditMessage('');
    try {
      setAuditEntries(getDirectoryAuditLog({ actor: user, customStorage }));
      setAuditMessage('Audit log refreshed.');
    } catch (err) {
      setAuditEntries([]);
      setAuditMessage(err.message);
    }
  };

  return (
    <main className="pod-workspace" aria-label={tDir('pageTitle')}>
      <a href="#pod-main-content" className="pod-skip-link">
        Skip to directory content
      </a>

      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <StandardPageHeader
        eyebrow={tDir('pageEyebrow')}
        title={tDir('pageTitle')}
        subtitle={tDir('pageSubtitle')}
        badgeText={tDir('notLiveBadge')}
        badgeType="warning"
        align="left"
        maxWidth="820px"
      >
        <button
          type="button"
          className="pod-btn pod-btn--secondary"
          onClick={handleRefresh}
          disabled={isLoading}
        >
          <RefreshCw size={15} aria-hidden="true" />
          {isLoading ? 'Refreshing…' : tDir('retryButton')}
        </button>
        <button type="button" className="pod-btn" onClick={handlePrintSummary}>
          <Printer size={15} aria-hidden="true" />
          {tDir('printButton')}
        </button>
      </StandardPageHeader>

      <PlatformGuidanceNotice />

      <div className="pod-banner pod-banner--neutral" role="note" aria-label="Scope and privacy disclaimer">
        <div>
          <strong>Independent reference directory — no live probing or fabricated status.</strong>{' '}
          {OUTAGE_SERVICE_DISCLAIMER} Seeded entries marked <em>Illustrative Reference Sample</em> demonstrate
          how real advisories, staleness flags, and conflicts work; always confirm live status directly at the
          official authority website.
        </div>
      </div>

      {!isOnline && (
        <div className="pod-banner pod-banner--warning" role="status" aria-live="polite">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <WifiOff size={16} aria-hidden="true" />
            {tDir('offlineBanner')}
          </span>
        </div>
      )}

      {recoveredNotice && (
        <div className="pod-banner pod-banner--info" role="status">
          Saved directory state could not be parsed; loaded verified default reference records safely.
        </div>
      )}

      {loadError && (
        <div className="pod-banner pod-banner--danger" role="alert">
          <span>
            <AlertTriangle size={16} aria-hidden="true" /> {loadError}
          </span>
          <button type="button" className="pod-btn pod-btn--secondary" onClick={handleRefresh}>
            Retry
          </button>
        </div>
      )}

      <details className="pod-section-card">
        <summary style={{ cursor: 'pointer', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <BookOpen size={17} aria-hidden="true" />
          Official terminology explained in plain language
        </summary>
        <div className="pod-glossary-grid">
          {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
            <div key={item.term} className="pod-glossary-item">
              <strong>{item.term}</strong>
              <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)' }}>{item.meaning}</p>
            </div>
          ))}
        </div>
      </details>

      <div className="pod-tablist" role="tablist" aria-label="Portal outage directory sections">
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`pod-tab-${tab.id}`}
            type="button"
            role="tab"
            className="pod-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`pod-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div id="pod-main-content">
        {activeTab === 'directory' && (
          <section
            id="pod-panel-directory"
            role="tabpanel"
            aria-labelledby="pod-tab-directory"
          >
            <div className="pod-jurisdiction-bar" role="group" aria-label="Filter by jurisdiction boundary">
              <button
                type="button"
                className="pod-pill"
                aria-pressed={jurisdictionLevel === 'all'}
                onClick={() => setJurisdictionLevel('all')}
              >
                All Jurisdictions (Separated Below)
              </button>
              {JURISDICTION_LEVELS.map((level) => (
                <button
                  key={level.id}
                  type="button"
                  className="pod-pill"
                  aria-pressed={jurisdictionLevel === level.id}
                  onClick={() => setJurisdictionLevel(level.id)}
                  title={level.description}
                >
                  {level.label}
                </button>
              ))}
            </div>

            <div className="pod-toolbar" role="search" aria-label="Filter outage notices and alternate channels">
              <div className="pod-field">
                <label htmlFor="pod-search-input">Search portal, authority, or jurisdiction</label>
                <input
                  id="pod-search-input"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g., Parivahan, UIDAI, MCD, Maharashtra"
                />
              </div>
              <div className="pod-field">
                <label htmlFor="pod-status-select">Verification status</label>
                <select
                  id="pod-status-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All active &amp; flagged statuses</option>
                  {Object.values(VERIFICATION_STATUSES).map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pod-field">
                <label htmlFor="pod-channel-select">Alternate channel type</label>
                <select
                  id="pod-channel-select"
                  value={channelTypeFilter}
                  onChange={(e) => setChannelTypeFilter(e.target.value)}
                >
                  <option value="all">Any channel type</option>
                  {CHANNEL_TYPES.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pod-field" style={{ justifyContent: 'flex-end' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={includeSuperseded}
                    onChange={(e) => setIncludeSuperseded(e.target.checked)}
                    style={{ width: 'auto' }}
                  />
                  Show superseded history
                </label>
                <button type="button" className="pod-btn pod-btn--secondary" onClick={handleResetFilters}>
                  <RotateCcw size={14} aria-hidden="true" />
                  {tDir('resetFilters')}
                </button>
              </div>
            </div>

            <div className="pod-summary-strip">
              <span>
                Showing <strong>{filteredItems.length}</strong> notice record(s).{' '}
                <strong>{flaggedCount}</strong> total record(s) flagged for review (stale, conflicting, incomplete, unavailable, or unverified).
              </span>
              <span>
                Related:{' '}
                <Link to="/services">Services Directory</Link> ·{' '}
                <Link to="/service-status">Platform Status</Link>
              </span>
            </div>

            {isLoading ? (
              <p role="status" aria-live="polite">
                Loading portal outage notices and alternate service channels…
              </p>
            ) : filteredItems.length === 0 ? (
              <div className="pod-empty" role="status">
                <h2>{tDir('noResultsTitle')}</h2>
                <p>{tDir('noResultsHint')}</p>
                <button type="button" className="pod-btn pod-btn--secondary" onClick={handleResetFilters}>
                  {tDir('resetFilters')}
                </button>
              </div>
            ) : (
              <div className="pod-grid">
                {filteredItems.map(({ record, meta }) => {
                  const jurMeta = JURISDICTION_LEVELS.find((j) => j.id === record.jurisdictionLevel);
                  const safeSource = safeHttpUrl(record.sourceUrl);
                  return (
                    <article
                      key={record.id}
                      className="pod-card"
                      aria-labelledby={`pod-card-title-${record.id}`}
                    >
                      <header className="pod-card__header">
                        <div className="pod-card__badges">
                          <span className="pod-badge pod-badge--jurisdiction">
                            {jurMeta ? jurMeta.shortLabel : record.jurisdictionLevel}: {record.jurisdictionLabel}
                          </span>
                          <span className={getBadgeClass(meta.statusMeta.tone)}>
                            {meta.effectiveStatus === 'verified' ? (
                              <ShieldCheck size={13} aria-hidden="true" />
                            ) : (
                              <AlertTriangle size={13} aria-hidden="true" />
                            )}
                            {meta.statusMeta.shortLabel}
                          </span>
                          <span className="pod-badge pod-badge--neutral">
                            {record.isReferenceSample ? 'Illustrative Reference Sample' : `v${record.version}`}
                          </span>
                        </div>
                        <h2 id={`pod-card-title-${record.id}`} style={{ margin: '0.25rem 0 0', fontSize: '1.05rem' }}>
                          {record.serviceName}
                        </h2>
                        <p style={{ margin: 0, fontWeight: 600, fontSize: '0.92rem' }}>{record.title}</p>
                      </header>

                      {meta.needsReview && (
                        <div className="pod-banner pod-banner--warning" role="note" style={{ margin: 0, padding: '0.55rem 0.7rem', fontSize: '0.82rem' }}>
                          <span>
                            <strong>Review flag ({meta.flags.join(', ')}):</strong> {meta.statusMeta.meaning}
                          </span>
                        </div>
                      )}

                      <p style={{ margin: 0, fontSize: '0.9rem' }}>{record.summary}</p>

                      <dl className="pod-meta">
                        <div>
                          <dt>Issuing authority</dt>
                          <dd>{record.issuingAuthority}</dd>
                        </div>
                        <div>
                          <dt>Publication / effective date</dt>
                          <dd>
                            {record.publicationDate || 'Missing'} / {record.effectiveDate || 'Missing'}
                          </dd>
                        </div>
                        <div>
                          <dt>Last verified ({NOTICE_TIME_ZONE_LABEL})</dt>
                          <dd>
                            {record.lastVerifiedAt
                              ? `${formatNoticeTime(record.lastVerifiedAt)}${meta.ageDays !== null ? ` (${meta.ageDays}d ago)` : ''}`
                              : 'Not recorded'}
                          </dd>
                        </div>
                        <div>
                          <dt>Official source</dt>
                          <dd>
                            {safeSource && record.sourceReachable !== false ? (
                              <a href={safeSource} target="_blank" rel="noopener noreferrer">
                                {record.sourceName || 'Open official source'}{' '}
                                <ExternalLink size={12} aria-hidden="true" />
                                <span className="sr-only"> (opens in a new tab)</span>
                              </a>
                            ) : (
                              <span>
                                {record.sourceReachable === false
                                  ? 'Source unavailable on last check'
                                  : 'Source URL missing'}
                              </span>
                            )}
                          </dd>
                        </div>
                      </dl>

                      <div>
                        <strong style={{ fontSize: '0.88rem' }}>Authorized alternate service channels</strong>
                        {record.alternateChannels && record.alternateChannels.length > 0 ? (
                          <ul className="pod-channel-list">
                            {record.alternateChannels.map((ch, idx) => {
                              const chUrl = safeHttpUrl(ch.url);
                              const chType = CHANNEL_TYPES.find((c) => c.id === ch.type);
                              return (
                                <li key={`${record.id}-ch-${idx}`} className="pod-channel-item">
                                  <strong>{ch.label}</strong>{' '}
                                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                                    ({chType ? chType.label : ch.type})
                                  </span>
                                  <div style={{ marginTop: '0.2rem' }}>{ch.description}</div>
                                  {chUrl && (
                                    <a href={chUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', marginTop: '0.2rem' }}>
                                      Verify at official site <ExternalLink size={11} aria-hidden="true" />
                                    </a>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p style={{ margin: '0.25rem 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                            No verified alternate channel recorded. Confirm directly with the issuing authority.
                          </p>
                        )}
                      </div>

                      <details className="pod-details">
                        <summary>Version history, reviewer notes &amp; terminology (v{record.version})</summary>
                        <p style={{ margin: '0.4rem 0' }}>
                          <strong>Amendment note:</strong> {record.amendmentReason || 'Initial entry'}
                        </p>
                        <p style={{ margin: '0.4rem 0' }}>
                          <strong>Reviewer note:</strong> {record.reviewerNotes || 'None recorded.'}
                        </p>
                        {record.supersededById && (
                          <p style={{ margin: '0.4rem 0' }}>
                            <strong>Superseded by:</strong> <code>{record.supersededById}</code>
                          </p>
                        )}
                        {record.versionHistory && record.versionHistory.length > 0 && (
                          <ul style={{ margin: '0.35rem 0', paddingLeft: '1.1rem' }}>
                            {record.versionHistory.map((vh) => (
                              <li key={`${record.id}-v${vh.version}`}>
                                v{vh.version} ({formatNoticeTime(vh.recordedAt) || vh.recordedAt}): {vh.summary}
                              </li>
                            ))}
                          </ul>
                        )}
                        {record.terminologyNotes && record.terminologyNotes.length > 0 && (
                          <p style={{ margin: '0.35rem 0 0', color: 'var(--text-secondary)' }}>
                            <strong>Terms:</strong> {record.terminologyNotes.join(' · ')}
                          </p>
                        )}
                      </details>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'journey' && (
          <section id="pod-panel-journey" role="tabpanel" aria-labelledby="pod-tab-journey">
            {draftBanner && (
              <div className="pod-banner pod-banner--info" role="status">
                <span>{draftBanner}</span>
                <button type="button" className="pod-btn pod-btn--secondary" onClick={handleDiscardDraft}>
                  <Trash2 size={14} aria-hidden="true" />
                  Discard local draft
                </button>
              </div>
            )}

            <div className="pod-section-card">
              <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <ClipboardCheck size={20} aria-hidden="true" />
                Guided citizen preparation steps ({stepProgress.doneSteps} of {stepProgress.totalSteps} complete)
              </h2>
              <div
                className="pod-progress"
                role="progressbar"
                aria-label="Guided checklist progress"
                aria-valuenow={stepProgress.percent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="pod-progress__fill" style={{ width: `${stepProgress.percent}%` }} />
              </div>

              <div className="pod-form-grid" style={{ marginTop: '0.75rem' }}>
                <div className="pod-field">
                  <label htmlFor="pod-draft-portal">Portal you are checking (general guidance)</label>
                  <input
                    id="pod-draft-portal"
                    type="text"
                    value={draft.portalName}
                    onChange={(e) => persistDraft({ ...draft, portalName: e.target.value })}
                    placeholder="e.g., State e-District Portal"
                  />
                </div>
                <div className="pod-field">
                  <label htmlFor="pod-draft-jurisdiction">Jurisdiction level</label>
                  <select
                    id="pod-draft-jurisdiction"
                    value={draft.jurisdictionLevel}
                    onChange={(e) => persistDraft({ ...draft, jurisdictionLevel: e.target.value })}
                  >
                    {JURISDICTION_LEVELS.map((lvl) => (
                      <option key={lvl.id} value={lvl.id}>
                        {lvl.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <ul className="pod-checklist">
                {CITIZEN_JOURNEY_STEPS.map((step) => {
                  const checked = draft.completedStepIds.includes(step.id);
                  return (
                    <li key={step.id}>
                      <label>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleStep(step.id)}
                        />
                        <span>
                          <strong>{step.title}</strong>
                          <span style={{ display: 'block', color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                            {step.detail}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="pod-section-card">
              <h2 style={{ marginTop: 0 }}>
                Evidence checklist (required: {requiredEvidenceDone.done}/{requiredEvidenceDone.total})
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: 0 }}>
                {PRIVACY_NOTICE}
              </p>
              <ul className="pod-checklist">
                {EVIDENCE_CHECKLIST_ITEMS.map((item) => {
                  const checked = draft.checkedEvidenceIds.includes(item.id);
                  return (
                    <li key={item.id}>
                      <label>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleEvidence(item.id)}
                        />
                        <span>
                          <span className={item.required ? 'pod-badge pod-badge--danger' : 'pod-badge pod-badge--neutral'}>
                            {item.required ? 'Required' : 'Optional'}
                          </span>{' '}
                          <strong>{item.label}</strong>
                          <span style={{ display: 'block', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                            {item.note}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="pod-section-card">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', justifyContent: 'space-between' }}>
                <h2 style={{ margin: 0 }}>Your personal chronology notes</h2>
                <span className="pod-badge pod-badge--user-note">{tDir('userNoteBadge')}</span>
              </div>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                Notes you save here stay in this browser as personal preparation only. They never update public
                notices or represent an official government case status.
              </p>
              <form onSubmit={handleAddNote}>
                <div className="pod-field">
                  <label htmlFor="pod-personal-note">Add a non-sensitive observation</label>
                  <textarea
                    id="pod-personal-note"
                    rows={3}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Example: Portal showed maintenance screen at 10:15 IST. Will visit authorized counter tomorrow."
                  />
                </div>
                <div className="pod-actions-row">
                  <button type="submit" className="pod-btn">
                    Save personal note
                  </button>
                  <button type="button" className="pod-btn pod-btn--secondary" onClick={handlePrintSummary}>
                    <Printer size={15} aria-hidden="true" />
                    Print preparation summary
                  </button>
                  <button type="button" className="pod-btn pod-btn--secondary" onClick={handleDiscardDraft}>
                    Clear draft
                  </button>
                </div>
              </form>
              {noteFeedback && (
                <p role="status" style={{ fontSize: '0.88rem', marginTop: '0.6rem', fontWeight: 600 }}>
                  {noteFeedback}
                </p>
              )}

              {draft.personalNotes.length === 0 ? (
                <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginTop: '0.85rem' }}>
                  No personal notes saved yet.
                </p>
              ) : (
                <ul className="pod-note-list">
                  {draft.personalNotes.map((note) => (
                    <li key={note.id} className="pod-note-item">
                      <span className="pod-badge pod-badge--user-note">
                        User-entered note — NOT official case status
                      </span>{' '}
                      <span style={{ fontSize: '0.8rem', color: '#4c1d95' }}>
                        {formatNoticeTime(note.timestamp) || note.timestamp}
                      </span>
                      <p style={{ margin: '0.35rem 0 0' }}>{note.text}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {activeTab === 'review' && (
          <section id="pod-panel-review" role="tabpanel" aria-labelledby="pod-tab-review">
            <div className="pod-section-card">
              <h2 style={{ marginTop: 0 }}>Validate record &amp; check duplicates</h2>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginTop: 0 }}>
                Anyone may run client-side schema, official-URL, privacy, and duplicate checks. Publishing to the
                public directory and reading the reviewer audit trail require the authorized reviewer permission
                (<code>availabilityNotices.manage</code>).
              </p>

              <form onSubmit={handlePublishRecord}>
                <div className="pod-form-grid">
                  <div className="pod-field">
                    <label htmlFor="pod-form-service">Portal / service name *</label>
                    <input
                      id="pod-form-service"
                      type="text"
                      value={formState.serviceName}
                      onChange={(e) => setFormState({ ...formState, serviceName: e.target.value })}
                    />
                  </div>
                  <div className="pod-field">
                    <label htmlFor="pod-form-title">Notice title *</label>
                    <input
                      id="pod-form-title"
                      type="text"
                      value={formState.title}
                      onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                    />
                  </div>
                  <div className="pod-field">
                    <label htmlFor="pod-form-authority">Issuing authority *</label>
                    <input
                      id="pod-form-authority"
                      type="text"
                      value={formState.issuingAuthority}
                      onChange={(e) => setFormState({ ...formState, issuingAuthority: e.target.value })}
                    />
                  </div>
                  <div className="pod-field">
                    <label htmlFor="pod-form-jur-level">Jurisdiction level *</label>
                    <select
                      id="pod-form-jur-level"
                      value={formState.jurisdictionLevel}
                      onChange={(e) => setFormState({ ...formState, jurisdictionLevel: e.target.value })}
                    >
                      {JURISDICTION_LEVELS.map((lvl) => (
                        <option key={lvl.id} value={lvl.id}>
                          {lvl.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="pod-field">
                    <label htmlFor="pod-form-jur-label">Jurisdiction boundary label *</label>
                    <input
                      id="pod-form-jur-label"
                      type="text"
                      value={formState.jurisdictionLabel}
                      onChange={(e) => setFormState({ ...formState, jurisdictionLabel: e.target.value })}
                      placeholder="e.g., Maharashtra, Pune City, All India"
                    />
                  </div>
                  <div className="pod-field">
                    <label htmlFor="pod-form-source-url">Authoritative source URL (HTTPS .gov.in / .nic.in)</label>
                    <input
                      id="pod-form-source-url"
                      type="url"
                      value={formState.sourceUrl}
                      onChange={(e) => setFormState({ ...formState, sourceUrl: e.target.value })}
                      placeholder="https://example.gov.in/"
                    />
                  </div>
                  <div className="pod-field">
                    <label htmlFor="pod-form-pub-date">Publication date</label>
                    <input
                      id="pod-form-pub-date"
                      type="date"
                      value={formState.publicationDate}
                      onChange={(e) => setFormState({ ...formState, publicationDate: e.target.value })}
                    />
                  </div>
                  <div className="pod-field">
                    <label htmlFor="pod-form-eff-date">Effective date</label>
                    <input
                      id="pod-form-eff-date"
                      type="date"
                      value={formState.effectiveDate}
                      onChange={(e) => setFormState({ ...formState, effectiveDate: e.target.value })}
                    />
                  </div>
                  <div className="pod-field">
                    <label htmlFor="pod-form-verified-at">Last-verified date (ISO or date)</label>
                    <input
                      id="pod-form-verified-at"
                      type="date"
                      value={formState.lastVerifiedAt}
                      onChange={(e) => setFormState({ ...formState, lastVerifiedAt: e.target.value })}
                    />
                  </div>
                  <div className="pod-field">
                    <label htmlFor="pod-form-status">Verification status</label>
                    <select
                      id="pod-form-status"
                      value={formState.verificationStatus}
                      onChange={(e) => setFormState({ ...formState, verificationStatus: e.target.value })}
                    >
                      {Object.values(VERIFICATION_STATUSES).map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pod-field" style={{ marginTop: '0.75rem' }}>
                  <label htmlFor="pod-form-summary">Plain-language summary (no personal data)</label>
                  <textarea
                    id="pod-form-summary"
                    rows={2}
                    value={formState.summary}
                    onChange={(e) => setFormState({ ...formState, summary: e.target.value })}
                  />
                </div>
                <div className="pod-field" style={{ marginTop: '0.75rem' }}>
                  <label htmlFor="pod-form-reviewer-notes">Reviewer notes</label>
                  <textarea
                    id="pod-form-reviewer-notes"
                    rows={2}
                    value={formState.reviewerNotes}
                    onChange={(e) => setFormState({ ...formState, reviewerNotes: e.target.value })}
                  />
                </div>

                <div className="pod-actions-row">
                  <button type="button" className="pod-btn pod-btn--secondary" onClick={handleFormCheck}>
                    Run validation &amp; duplicate check
                  </button>
                  <button type="submit" className="pod-btn" disabled={!canReview}>
                    {canReview ? 'Publish to directory' : 'Reviewer role required to publish'}
                  </button>
                </div>
              </form>

              {formMessage && (
                <p role="status" style={{ fontWeight: 600, marginTop: '0.75rem' }}>
                  {formMessage}
                </p>
              )}

              {validationResult && (
                <div
                  className={validationResult.isValid ? 'pod-banner pod-banner--info' : 'pod-banner pod-banner--danger'}
                  role="status"
                  style={{ flexDirection: 'column' }}
                >
                  <strong>
                    {validationResult.isValid
                      ? 'Schema validation passed.'
                      : `Validation failed (${validationResult.errors.length} error(s)).`}
                  </strong>
                  {validationResult.errors.length > 0 && (
                    <ul style={{ margin: '0.25rem 0', paddingLeft: '1.1rem' }}>
                      {validationResult.errors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                  )}
                  {validationResult.warnings.length > 0 && (
                    <ul style={{ margin: '0.25rem 0', paddingLeft: '1.1rem' }}>
                      {validationResult.warnings.map((w) => (
                        <li key={w}>Warning: {w}</li>
                      ))}
                    </ul>
                  )}
                  {duplicateHits.length > 0 && (
                    <div>
                      <strong>Potential duplicates detected ({duplicateHits.length}):</strong>
                      <ul style={{ margin: '0.25rem 0', paddingLeft: '1.1rem' }}>
                        {duplicateHits.map((d) => (
                          <li key={d.existingId}>
                            <code>{d.existingId}</code> — {d.existingTitle} ({d.reason})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="pod-section-card">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0 }}>Auditable change history</h2>
                <button type="button" className="pod-btn pod-btn--secondary" onClick={handleRefreshAudit}>
                  Refresh audit log
                </button>
              </div>
              {!canReview ? (
                <p role="status" style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  Restricted: sign in as an authorized reviewer (<code>availabilityNotices.manage</code>) to view
                  the public record change history.
                </p>
              ) : auditEntries.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  No editorial changes recorded in this browser session yet.
                </p>
              ) : (
                <ul className="pod-audit-list">
                  {auditEntries.map((entry) => (
                    <li key={entry.auditId} className="pod-audit-item">
                      <strong>{entry.action}</strong> on <code>{entry.recordId}</code> ({entry.jurisdictionLevel},{' '}
                      {entry.verificationStatus}) — {entry.actor} at{' '}
                      {formatNoticeTime(entry.timestamp) || entry.timestamp}
                      {entry.reviewerNote && <div style={{ marginTop: '0.2rem' }}>{entry.reviewerNote}</div>}
                    </li>
                  ))}
                </ul>
              )}
              {auditMessage && (
                <p role="status" style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
                  {auditMessage}
                </p>
              )}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
