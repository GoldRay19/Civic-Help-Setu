/**
 * Consumer Product Recall and Unsafe Goods Public Alert Aggregator (#3823).
 *
 * Implements:
 * - Jurisdiction-aware recall filtering (National, State/UT, District, Unknown)
 * - Model & Batch/Lot matching with explicit uncertainty & non-clearance warnings
 * - Traceable dated official sources, supersession & amendment timelines, duplicate linking
 * - Plain-language step-by-step user journey + contextual glossary
 * - Device-local checklists, privacy-screened evidence notes & printable case summaries
 * - Strict separation between official records and unverified user observations
 * - Human review queue & immutable audit history for corrections, conflicts, clauses & sensitive flags
 * - Multilingual support (LanguageContext), keyboard navigation, screen-reader landmarks & low-bandwidth mode
 */

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileWarning,
  GitBranch,
  History,
  Loader2,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import FoodRecall from '../components/foodRecall/FoodRecall';
import FoodRecallWorkspace from '../components/foodRecall/FoodRecallWorkspace';
import StandardPageHeader from '../components/common/StandardPageHeader';
import { LanguageContext } from '../context/LanguageContext';
import {
  CONTEXTUAL_GLOSSARY,
  HUMAN_REVIEW_CATEGORIES,
  PRODUCT_CATEGORIES,
  RECALL_AUTHORITIES,
  RECALL_STATUSES,
  USER_JOURNEY_STEPS,
} from '../data/productRecallFixtures.js';
import { PRODUCT_RECALL_RECORDS, reviewedNotices } from '../data/productRecallNotices.js';
import {
  getRecallTranslationCoverage,
  resolveRecallMessage,
} from '../data/productRecallMessages.js';
import {
  MAX_EVIDENCE_NOTE_LENGTH,
  buildHazardActionSummary,
  buildPrintableCaseSummary,
  buildSafeRecallShareUrl,
  executeRecallLookup,
  filterRecallRecords,
  getRecallJurisdictionOptions,
  matchProductModelAndBatch,
  resolveSupersessionChain,
} from '../services/productRecallService.js';
import {
  RECALL_CHECKLIST_ITEMS,
  appendHumanReviewItem,
  appendUserObservation,
  clearAllRecallWorkspaceData,
  deleteRecallCaseNote,
  loadRecallWorkspaceState,
  recordHumanReviewDecision,
  saveRecallCaseNote,
  exportRecallWorkspaceJson,
} from '../services/productRecallStorage.js';
import { fillTextPrintWindow, PETITION_PRINT_BODY_STYLE } from '../utils/printHtml.js';
import { safeHttpUrl } from '../utils/safeContent.js';
import './ProductRecallAggregatorPage.css';

function parseInitialParams(searchParams) {
  const rawStatus = searchParams.get('status') || 'All';
  return {
    state: searchParams.get('state') || 'All',
    district: searchParams.get('district') || 'All',
    brand: searchParams.get('brand') || 'All',
    category: searchParams.get('cat') || 'All',
    authorityId: searchParams.get('auth') || 'All',
    status: RECALL_STATUSES.includes(rawStatus) ? rawStatus : 'All',
    query: searchParams.get('q') || '',
    groupDuplicates: false,
  };
}

function getStatusBadgeClass(status, isStale) {
  if (status === 'conflicting_notice') return 'recall-badge recall-badge--conflict';
  if (status === 'superseded' || isStale) return 'recall-badge recall-badge--superseded';
  if (status === 'amended') return 'recall-badge recall-badge--amended';
  if (status === 'active_recall') return 'recall-badge recall-badge--active';
  return 'recall-badge recall-badge--unverified';
}

export default function ProductRecallAggregatorPage({
  loadRecords = null,
  initialRecords = PRODUCT_RECALL_RECORDS,
  nowMs,
  initialOffline,
} = {}) {
  const langCtx = useContext(LanguageContext);
  const [localLang, setLocalLang] = useState(langCtx?.language || 'en');
  const activeLang = langCtx?.language || localLang;
  const t = useCallback(
    (key, fallback) => resolveRecallMessage(activeLang, key, fallback),
    [activeLang]
  );

  const [plainLanguage, setPlainLanguage] = useState(Boolean(langCtx?.isPlainLanguage));
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [showGlossary, setShowGlossary] = useState(false);
  const [glossaryQuery, setGlossaryQuery] = useState('');

  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState(() => parseInitialParams(searchParams));
  const [modelQuery, setModelQuery] = useState('');
  const [batchQuery, setBatchQuery] = useState('');
  const [appliedMatchQuery, setAppliedMatchQuery] = useState({ modelQuery: '', batchQuery: '' });

  const [records, setRecords] = useState(() => (loadRecords ? [] : reviewedNotices(initialRecords)));
  const [loadStatus, setLoadStatus] = useState(() => (loadRecords ? 'loading' : 'ready'));
  const [lookupError, setLookupError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  const [isOffline, setIsOffline] = useState(() =>
    typeof initialOffline === 'boolean'
      ? initialOffline
      : typeof navigator !== 'undefined' && navigator.onLine === false
  );

  const [announcement, setAnnouncement] = useState('');
  const [expandedHistoryId, setExpandedHistoryId] = useState(null);
  const [selectedRecordId, setSelectedRecordId] = useState(() => records[0]?.id || '');

  // Device-local workspace state (private notes, checklist, separated observations, human review queue)
  const initialWorkspace = useMemo(() => loadRecallWorkspaceState(), []);
  const [workspace, setWorkspace] = useState(initialWorkspace.state);
  const storageWarning = initialWorkspace.storageWarning;

  const filteredRecords = useMemo(
    () => filterRecallRecords(records, filters, nowMs),
    [records, filters, nowMs]
  );
  const selectedRecord = filteredRecords.find(r => r.id === selectedRecordId) || filteredRecords[0];
  const effectiveSelectedId = selectedRecord?.id || '';

  const [draftNote, setDraftNote] = useState(
    () => initialWorkspace.state.notesByRecord[effectiveSelectedId]?.note || ''
  );
  const [draftChecklist, setDraftChecklist] = useState(
    () => initialWorkspace.state.notesByRecord[effectiveSelectedId]?.checklist || {}
  );
  const [noteError, setNoteError] = useState('');
  const [noteFeedback, setNoteFeedback] = useState('');
  const [printablePreview, setPrintablePreview] = useState('');
  const [exportPreview, setExportPreview] = useState('');
  const [shareFeedback, setShareFeedback] = useState('');

  // User observation form (strictly separated from official data)
  const [obsProductHint, setObsProductHint] = useState('');
  const [obsLocation, setObsLocation] = useState('');
  const [obsNote, setObsNote] = useState('');
  const [obsError, setObsError] = useState('');
  const [obsSuccess, setObsSuccess] = useState('');

  // Human review form
  const [revCategory, setRevCategory] = useState('correction');
  const [revSummary, setRevSummary] = useState('');
  const [revProposedUpdate, setRevProposedUpdate] = useState('');
  const [revError, setRevError] = useState('');
  const [revFeedback, setRevFeedback] = useState('');
  const [decisionRationales, setDecisionRationales] = useState({});

  const resultsHeadingRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!loadRecords) return undefined;
    let cancelled = false;

    executeRecallLookup(loadRecords, {}, nowMs).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setRecords(res.records);
        setLoadStatus('ready');
      } else {
        setRecords([]);
        setLoadStatus('error');
        setLookupError(res.userMessage || t('state.lookupError'));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [loadRecords, retryCount, nowMs, t]);

  const prevSelectedIdRef = useRef(effectiveSelectedId);
  useEffect(() => {
    if (prevSelectedIdRef.current !== effectiveSelectedId) {
      prevSelectedIdRef.current = effectiveSelectedId;
      setPrintablePreview('');
      const entry = workspace.notesByRecord[effectiveSelectedId];
      setDraftNote(entry?.note || '');
      setDraftChecklist(entry?.checklist || {});
      setNoteError('');
      setNoteFeedback('');
    }
  }, [effectiveSelectedId, workspace.notesByRecord]);

  const jurisdictionOptions = useMemo(() => getRecallJurisdictionOptions(records), [records]);
  const availableDistricts = useMemo(
    () => (filters.state !== 'All' ? jurisdictionOptions.districtsByState[filters.state] || [] : []),
    [filters.state, jurisdictionOptions]
  );

  const selectedMatch = useMemo(() => {
    if (!selectedRecord) return null;
    if (!appliedMatchQuery.modelQuery && !appliedMatchQuery.batchQuery) return null;
    return matchProductModelAndBatch(selectedRecord, { ...appliedMatchQuery, brand: filters.brand }, nowMs);
  }, [selectedRecord, appliedMatchQuery, filters.brand, nowMs]);

  const translationCoverage = useMemo(() => getRecallTranslationCoverage(activeLang), [activeLang]);

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return CONTEXTUAL_GLOSSARY;
    return CONTEXTUAL_GLOSSARY.filter(
      (g) =>
        g.term.toLowerCase().includes(q) ||
        g.plainMeaning.toLowerCase().includes(q) ||
        g.whyItMatters.toLowerCase().includes(q)
    );
  }, [glossaryQuery]);

  const updateFilter = (patch) => {
    const next = { ...filters, ...patch };
    if (patch.state !== undefined && patch.state !== filters.state) {
      next.district = 'All';
    }
    const nextParams = new URLSearchParams();
    if (next.state !== 'All') nextParams.set('state', next.state);
    if (next.district !== 'All') nextParams.set('district', next.district);
    if (next.brand !== 'All') nextParams.set('brand', next.brand);
    if (next.category !== 'All') nextParams.set('cat', next.category);
    if (next.authorityId !== 'All') nextParams.set('auth', next.authorityId);
    if (next.status !== 'All') nextParams.set('status', next.status);
    if (next.query.trim()) nextParams.set('q', next.query.trim());
    setFilters(next);
    setSearchParams(nextParams, { replace: true });
  };

  const handleResetFilters = () => {
    setFilters({
      state: 'All',
      district: 'All',
      brand: 'All',
      category: 'All',
      authorityId: 'All',
      status: 'All',
      query: '',
      groupDuplicates: false,
    });
    setSearchParams(new URLSearchParams(), { replace: true });
    setAnnouncement('All recall filters reset.');
    resultsHeadingRef.current?.focus();
  };

  const handleApplyMatch = (e) => {
    e.preventDefault();
    const query = { modelQuery, batchQuery, brand: filters.brand };
    setAppliedMatchQuery(query);
    const results = filteredRecords.map(record => ({
      record, result: matchProductModelAndBatch(record, query, nowMs),
    }));
    const best = results.find(({ result }) => result.matchedModel && result.matchedBatch)
      || results.find(({ result }) => result.matchedModel)
      || results.find(({ result }) => result.matchedBatch);
    if (best) setSelectedRecordId(best.record.id);
    setPrintablePreview('');
    setAnnouncement(
      `Checked model "${modelQuery || 'none'}" and batch "${batchQuery || 'none'}" against official notices.`
    );
  };

  const handleClearMatch = () => {
    if (filters.brand !== 'All') updateFilter({ brand: 'All' });
    setModelQuery('');
    setBatchQuery('');
    setAppliedMatchQuery({ modelQuery: '', batchQuery: '' });
    setPrintablePreview('');
    setAnnouncement('Cleared model and batch check.');
  };

  const handleCopyShareLink = async () => {
    const url = buildSafeRecallShareUrl(
      filters,
      typeof window !== 'undefined' ? window.location.origin : 'https://civic-help-setu.local'
    );
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      setShareFeedback(`Safe filter link ready (private notes and batch serials excluded): ${url}`);
      setAnnouncement('Copied safe filter link.');
    } catch {
      setShareFeedback(`Safe filter link: ${url}`);
    }
  };

  const handleSaveCaseNote = (e) => {
    e.preventDefault();
    setNoteError('');
    setNoteFeedback('');
    try {
      saveRecallCaseNote(effectiveSelectedId, {
        checklist: draftChecklist,
        note: draftNote,
      });
      const reloaded = loadRecallWorkspaceState();
      setWorkspace(reloaded.state);
      setNoteFeedback('Checklist and private evidence note saved locally on this device only.');
      setAnnouncement('Saved private recall checklist and note locally.');
    } catch (err) {
      setNoteError(err.message);
    }
  };

  const handleDeleteNote = () => {
    setNoteError('');
    setNoteFeedback('');
    try {
      const next = deleteRecallCaseNote(effectiveSelectedId);
      setWorkspace(next);
      setDraftNote('');
      setDraftChecklist({});
      setNoteFeedback('Deleted local note for the selected notice.');
      setAnnouncement('Deleted local note.');
    } catch (err) {
      setNoteError(err.message);
    }
  };

  const handleClearAllLocal = () => {
    setNoteError('');
    setNoteFeedback('');
    try {
      const next = clearAllRecallWorkspaceData();
      setWorkspace(next);
      setDraftNote('');
      setDraftChecklist({});
      setPrintablePreview('');
      setExportPreview('');
      setNoteFeedback('Cleared all device-local recall notes, observations, and review drafts.');
      setAnnouncement('Cleared all local recall workspace data.');
    } catch (err) {
      setNoteError(err.message);
    }
  };

  const handlePrintCaseSummary = () => {
    if (!selectedRecord) return;
    const relatedObs = workspace.observations.filter(
      (obs) => !obs.relatedRecordId || obs.relatedRecordId === selectedRecord.id
    );
    const summaryText = buildPrintableCaseSummary({
      record: selectedRecord,
      matchResult: selectedMatch,
      checklist: draftChecklist,
      checklistItems: RECALL_CHECKLIST_ITEMS,
      privateNote: draftNote,
      observations: relatedObs,
      nowMs,
    });
    setPrintablePreview(summaryText);
    setAnnouncement('Prepared printable case summary separating official record, local notes, and observations.');

    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      try {
        const win = window.open('', '_blank', 'noopener');
        if (win && win.document) {
          fillTextPrintWindow(
            win,
            `Recall Case Summary - ${selectedRecord.noticeReference || selectedRecord.id}`,
            summaryText,
            PETITION_PRINT_BODY_STYLE
          );
          if (typeof win.print === 'function') {
            win.print();
          }
        }
      } catch {
        // Fallback to in-page printable preview already rendered
      }
    }
  };

  const handleExportJson = () => {
    setExportPreview(exportRecallWorkspaceJson());
    setAnnouncement('Exported local recall workspace JSON preview.');
  };

  const handleSubmitObservation = (e) => {
    e.preventDefault();
    setObsError('');
    setObsSuccess('');
    try {
      const { state: nextState } = appendUserObservation({
        productHint: obsProductHint,
        observedLocation: obsLocation,
        note: obsNote,
        relatedRecordId: effectiveSelectedId,
      });
      setWorkspace(nextState);
      setObsProductHint('');
      setObsLocation('');
      setObsNote('');
      setObsSuccess(
        'Saved as an unverified user observation on this device. It remains strictly separated from official recall records until human review.'
      );
      setAnnouncement('Recorded unverified user observation.');
    } catch (err) {
      setObsError(err.message);
    }
  };

  const handleSubmitReviewItem = (e) => {
    e.preventDefault();
    setRevError('');
    setRevFeedback('');
    try {
      const { state: nextState } = appendHumanReviewItem({
        category: revCategory,
        relatedRecordId: effectiveSelectedId || 'general',
        summary: revSummary,
        proposedUpdate: revProposedUpdate,
        submittedByRole: 'civic_contributor',
      });
      setWorkspace(nextState);
      setRevSummary('');
      setRevProposedUpdate('');
      setRevFeedback('Added item to the Human Review Queue with an initial audit entry.');
      setAnnouncement('Added item to human review queue.');
    } catch (err) {
      setRevError(err.message);
    }
  };

  const handleReviewDecision = (reviewId, nextStatus) => {
    setRevError('');
    setRevFeedback('');
    try {
      const rationale = decisionRationales[reviewId] || '';
      const { state: nextState } = recordHumanReviewDecision(reviewId, {
        status: nextStatus,
        rationale,
        actorRole: 'human_reviewer',
      });
      setWorkspace(nextState);
      setDecisionRationales((prev) => ({ ...prev, [reviewId]: '' }));
      setRevFeedback(`Recorded human review decision (${nextStatus}) in immutable audit log.`);
      setAnnouncement(`Human review decision recorded: ${nextStatus}.`);
    } catch (err) {
      setRevError(err.message);
    }
  };

  return (
    <div
      className={`recall-page ${lowBandwidth ? 'recall-page--low-bandwidth' : ''}`}
      data-low-bandwidth={lowBandwidth ? 'true' : 'false'}
    >
      <div className="recall-sr-only" aria-live="polite">
        {announcement}
      </div>

      <StandardPageHeader
        eyebrow={t('page.eyebrow')}
        eyebrowIcon={<ShieldAlert size={16} />}
        title={t('page.title')}
        subtitle={t('page.subtitle')}
        badgeText="Verified & Dated Sources"
        badgeType="accent"
      />

      <FoodRecallWorkspace />
      {/* Mode & Accessibility Controls */}
      <section className="recall-controls-bar recall-no-print" aria-label="Reading, language, and bandwidth controls">
        <div className="recall-controls-group">
          <button
            type="button"
            className="recall-toggle-btn"
            aria-pressed={plainLanguage}
            onClick={() => {
              setPlainLanguage((prev) => !prev);
              setAnnouncement(`Plain-language mode ${!plainLanguage ? 'enabled' : 'disabled'}.`);
            }}
          >
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{t('controls.plainLanguage')}</span>
          </button>

          <button
            type="button"
            className="recall-toggle-btn"
            aria-pressed={lowBandwidth}
            onClick={() => {
              setLowBandwidth((prev) => !prev);
              setAnnouncement(`Low-bandwidth compact mode ${!lowBandwidth ? 'enabled' : 'disabled'}.`);
            }}
          >
            <RefreshCw size={16} aria-hidden="true" />
            <span>{t('controls.lowBandwidth')}</span>
          </button>

          <button
            type="button"
            className="recall-toggle-btn"
            aria-pressed={showGlossary}
            aria-expanded={showGlossary}
            onClick={() => setShowGlossary((prev) => !prev)}
          >
            <BookOpen size={16} aria-hidden="true" />
            <span>{t('controls.glossary')}</span>
          </button>
        </div>

        <div className="recall-controls-group">
          <label htmlFor="recall-locale-select" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
            Language:
          </label>
          <select
            id="recall-locale-select"
            className="recall-select"
            style={{ width: 'auto' }}
            value={activeLang}
            onChange={(e) => {
              const code = e.target.value;
              if (langCtx?.setLanguage) langCtx.setLanguage(code);
              setLocalLang(code);
              setAnnouncement(`Switched interface language to ${code}.`);
            }}
          >
            <option value="en">English (EN)</option>
            <option value="hi">हिन्दी (HI)</option>
            <option value="bn">বাংলা (BN)</option>
            <option value="ta">தமிழ் (TA)</option>
          </select>
        </div>
      </section>

      {/* Essential Boundary, Separation, Privacy, and Offline Banners */}
      <aside className="recall-banners" aria-label="Safety, data separation, and privacy notices">
        <div className="recall-banner recall-banner--warning">
          <AlertTriangle size={20} aria-hidden="true" style={{ flexShrink: 0 }} />
          <div>
            <strong>{t('notice.boundaryTitle')}</strong>
            <div>{t('notice.boundaryBody')}</div>
          </div>
        </div>

        <div className="recall-banner recall-banner--info">
          <ShieldCheck size={20} aria-hidden="true" style={{ flexShrink: 0 }} />
          <div>
            <strong>Data Separation:</strong> {t('notice.separationBanner')}
          </div>
        </div>

        <div className="recall-banner">
          <ShieldAlert size={20} aria-hidden="true" style={{ flexShrink: 0 }} />
          <div>
            <strong>Privacy Guard:</strong> {t('notice.privacyBanner')}
          </div>
        </div>

        {translationCoverage.isPartialFallback && (
          <div className="recall-banner recall-banner--info" role="status">
            <div>{t('notice.translationFallback')}</div>
          </div>
        )}

        {isOffline && (
          <div className="recall-banner recall-banner--warning" role="status">
            <WifiOff size={20} aria-hidden="true" style={{ flexShrink: 0 }} />
            <div>{t('state.offline')}</div>
          </div>
        )}

        {storageWarning && (
          <div className="recall-banner recall-banner--warning" role="status">
            <div>{storageWarning}</div>
          </div>
        )}
      </aside>

      {/* Contextual Glossary Panel */}
      {showGlossary && (
        <section className="recall-panel recall-no-print" aria-labelledby="recall-glossary-heading">
          <h2 id="recall-glossary-heading">{t('controls.glossary')}</h2>
          <div className="recall-field" style={{ maxWidth: '360px' }}>
            <label htmlFor="recall-glossary-search">Filter glossary terms</label>
            <input
              id="recall-glossary-search"
              type="search"
              className="recall-input"
              value={glossaryQuery}
              onChange={(e) => setGlossaryQuery(e.target.value)}
              placeholder="e.g. batch, superseded, conflict..."
            />
          </div>
          <div className="recall-glossary-grid">
            {filteredGlossary.map((item) => {
              const safeUrl = safeHttpUrl(item.sourceUrl);
              return (
                <article key={item.id} className="recall-glossary-item">
                  <h3 style={{ fontSize: '0.98rem', marginBottom: '0.35rem' }}>{item.term}</h3>
                  <p style={{ fontSize: '0.88rem', margin: '0 0 0.4rem' }}>{item.plainMeaning}</p>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0 0 0.4rem' }}>
                    <strong>Why it matters:</strong> {item.whyItMatters}
                  </p>
                  {safeUrl && (
                    <a href={safeUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.8rem' }}>
                      {item.sourceLabel} <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Step-by-step Plain-Language User Journey */}
      <section className="recall-panel recall-no-print" aria-labelledby="recall-journey-heading">
        <h2 id="recall-journey-heading">{t('journey.heading')}</h2>
        <ol className="recall-journey-list">
          {USER_JOURNEY_STEPS.map((step) => (
            <li key={step.id} className="recall-journey-step">
              <span className="recall-journey-step__num">Step {step.stepNumber}</span>
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                {plainLanguage ? step.plainTitle : step.title}
              </div>
              {!lowBandwidth && (
                <p style={{ fontSize: '0.82rem', margin: '0.3rem 0 0', color: 'var(--text-secondary)' }}>
                  {step.description}
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>

      {/* Model & Batch Matcher */}
      <section className="recall-panel recall-no-print" aria-labelledby="recall-matcher-heading">
        <h2 id="recall-matcher-heading">{t('matcher.heading')}</h2>
        <p>Selected India notices only, not a live or complete register. Choose a brand and category,
          then compare the full model and lot or date stamp on the same label. Never enter a serial
          number here. A missing result is not a safety clearance.</p>
        <form onSubmit={handleApplyMatch} onChange={() => {
          setAppliedMatchQuery({ modelQuery: '', batchQuery: '' });
          setPrintablePreview('');
        }}>
          <div className="recall-form-grid">
            <div className="recall-field">
              <label htmlFor="recall-brand-select">Brand</label>
              <select id="recall-brand-select" className="recall-select" value={filters.brand}
                onChange={e => updateFilter({ brand: e.target.value })}>
                <option value="All">All brands</option>
                {[...new Set(PRODUCT_RECALL_RECORDS.map(r => r.brand))].sort().map(brand =>
                  <option key={brand} value={brand}>{brand}</option>
                )}
              </select>
            </div>
            <div className="recall-field">
              <label htmlFor="recall-model-input">{t('matcher.modelLabel')}</label>
              <input
                id="recall-model-input"
                type="text"
                className="recall-input"
                value={modelQuery}
                onChange={(e) => setModelQuery(e.target.value)}
                placeholder="e.g. E2038"
              />
            </div>

            <div className="recall-field">
              <label htmlFor="recall-batch-input">{t('matcher.batchLabel')}</label>
              <input
                id="recall-batch-input"
                type="text"
                className="recall-input"
                value={batchQuery}
                onChange={(e) => setBatchQuery(e.target.value)}
                placeholder="e.g. 2313 or DISPL 50/24"
              />
            </div>

            <div className="recall-btn-row" style={{ marginTop: 0 }}>
              <button type="submit" className="recall-btn recall-btn--primary">
                <Search size={16} aria-hidden="true" />
                <span>{t('matcher.checkButton')}</span>
              </button>
              <button type="button" className="recall-btn" onClick={handleClearMatch}>
                {t('matcher.clearButton')}
              </button>
            </div>
          </div>
        </form>

        {selectedMatch && selectedRecord && (
          <div className="recall-callout recall-callout--match" role="status" style={{ marginTop: '0.85rem' }}>
            <strong>
              Selected notice ({selectedRecord.noticeReference}): {selectedMatch.matchOutcome}
            </strong>
            <div>{selectedMatch.summary}</div>
          </div>
        )}
      </section>

      {/* Jurisdiction & Attribute Filters */}
      <section className="recall-panel recall-no-print" aria-labelledby="recall-filters-heading">
        <h2 id="recall-filters-heading">{t('filters.heading')}</h2>
        <div className="recall-form-grid">
          <div className="recall-field">
            <label htmlFor="recall-state-select">{t('filters.stateLabel')}</label>
            <select
              id="recall-state-select"
              aria-label={t('filters.stateLabel')}
              className="recall-select"
              value={filters.state}
              onChange={(e) => updateFilter({ state: e.target.value })}
            >
              <option value="All">All States &amp; UTs (includes unknown-scope notices)</option>
              {jurisdictionOptions.states.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="recall-field">
            <label htmlFor="recall-district-select">{t('filters.districtLabel')}</label>
            <select
              id="recall-district-select"
              aria-label={t('filters.districtLabel')}
              className="recall-select"
              value={filters.district}
              disabled={filters.state === 'All' || availableDistricts.length === 0}
              onChange={(e) => updateFilter({ district: e.target.value })}
            >
              <option value="All">All Districts</option>
              {availableDistricts.map((dist) => (
                <option key={dist} value={dist}>
                  {dist}
                </option>
              ))}
            </select>
          </div>

          <div className="recall-field">
            <label htmlFor="recall-category-select">{t('filters.categoryLabel')}</label>
            <select
              id="recall-category-select"
              className="recall-select"
              value={filters.category}
              onChange={(e) => updateFilter({ category: e.target.value })}
            >
              <option value="All">All Product Categories</option>
              {PRODUCT_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {plainLanguage ? cat.plainLabel : cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="recall-field">
            <label htmlFor="recall-authority-select">{t('filters.authorityLabel')}</label>
            <select
              id="recall-authority-select"
              className="recall-select"
              value={filters.authorityId}
              onChange={(e) => updateFilter({ authorityId: e.target.value })}
            >
              <option value="All">All Authorities</option>
              {Object.values(RECALL_AUTHORITIES).map((auth) => (
                <option key={auth.id} value={auth.id}>
                  {auth.shortCode} — {auth.name}
                </option>
              ))}
            </select>
          </div>

          <div className="recall-field">
            <label htmlFor="recall-status-select">{t('filters.statusLabel')}</label>
            <select
              id="recall-status-select"
              className="recall-select"
              value={filters.status}
              onChange={(e) => updateFilter({ status: e.target.value })}
            >
              <option value="All">All Statuses</option>
              {RECALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {t(`status.${st}`, st)}
                </option>
              ))}
            </select>
          </div>

          <div className="recall-field">
            <label htmlFor="recall-search-input">{t('filters.searchLabel')}</label>
            <input
              id="recall-search-input"
              type="search"
              className="recall-input"
              value={filters.query}
              onChange={(e) => updateFilter({ query: e.target.value })}
              placeholder="Search IKEA, Thyronorm, BIS..."
            />
          </div>
        </div>

        <div className="recall-btn-row">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem' }}>
            <input
              type="checkbox"
              checked={filters.groupDuplicates}
              onChange={(e) => updateFilter({ groupDuplicates: e.target.checked })}
            />
            <span>{t('filters.groupDuplicates')}</span>
          </label>

          <button type="button" className="recall-btn" onClick={handleResetFilters}>
            <RotateCcw size={15} aria-hidden="true" />
            <span>{t('filters.reset')}</span>
          </button>

          <button type="button" className="recall-btn" onClick={handleCopyShareLink}>
            <Share2 size={15} aria-hidden="true" />
            <span>{t('filters.share')}</span>
          </button>
        </div>

        {shareFeedback && (
          <p role="status" style={{ fontSize: '0.83rem', marginTop: '0.55rem' }}>
            {shareFeedback}
          </p>
        )}
      </section>

      {/* Main Content Grid: Official Notices + Case Workspace */}
      <div className="recall-main-grid">
        <section aria-labelledby="recall-results-heading">
          <h2 id="recall-results-heading" ref={resultsHeadingRef} tabIndex={-1}>
            {t('results.heading')} ({filteredRecords.length})
          </h2>

          {loadStatus === 'loading' && (
            <div className="recall-panel" aria-busy="true">
              <Loader2 size={18} aria-hidden="true" /> <span>{t('state.loading')}</span>
            </div>
          )}

          {loadStatus === 'error' && (
            <div className="recall-banner recall-banner--danger" role="alert">
              <FileWarning size={20} aria-hidden="true" style={{ flexShrink: 0 }} />
              <div>
                <strong>{lookupError || t('state.lookupError')}</strong>
                <div className="recall-btn-row">
                  <button
                    type="button"
                    className="recall-btn recall-btn--primary"
                    onClick={() => {
                      setLoadStatus('loading');
                      setLookupError('');
                      setRetryCount((c) => c + 1);
                    }}
                  >
                    <RefreshCw size={15} aria-hidden="true" />
                    <span>{t('state.retry')}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {loadStatus === 'ready' && filteredRecords.length === 0 && (
            <div className="recall-panel" role="status">
              <p style={{ margin: '0 0 0.65rem' }}>{t('state.empty')}</p>
              <button type="button" className="recall-btn" onClick={handleResetFilters}>
                {t('filters.reset')}
              </button>
            </div>
          )}

          <div className="recall-cards">
            {filteredRecords.map((rec) => {
              const ev = rec.evaluation;
              const isSelected = selectedRecord?.id === rec.id;
              const cardMatch =
                appliedMatchQuery.modelQuery || appliedMatchQuery.batchQuery
                  ? matchProductModelAndBatch(rec, { ...appliedMatchQuery, brand: filters.brand }, nowMs)
                  : null;
              const summary = buildHazardActionSummary(rec, cardMatch, plainLanguage, nowMs);
              const chainInfo = resolveSupersessionChain(rec.id, records);
              const isHistoryOpen = expandedHistoryId === rec.id;
              const safeUrl = safeHttpUrl(rec.officialSourceUrl);

              return (
                <article
                  key={rec.id}
                  className={`recall-card ${isSelected ? 'recall-card--selected' : ''}`}
                  aria-label={rec.productName}
                >
                  <div className="recall-badges">
                    <span className="recall-badge">
                      {rec.recordOrigin === 'official_manufacturer'
                        ? 'Official Manufacturer Notice'
                        : 'Official Regulator Notice'}
                    </span>
                    <span className={getStatusBadgeClass(ev.effectiveStatus, ev.isStale)}>
                      {t(`status.${ev.effectiveStatus}`, ev.effectiveStatus)}
                    </span>
                    <span className="recall-badge">{rec.authority.shortCode}</span>
                    <span className="recall-badge">{rec.geography.label}</span>
                    {ev.isStale && (
                      <span className="recall-badge recall-badge--stale">{t('status.staleTag')}</span>
                    )}
                    {rec.duplicateMeta?.siblingCount > 1 && (
                      <span className="recall-badge">
                        Duplicate linked ({rec.duplicateMeta.siblingCount} notices)
                      </span>
                    )}
                  </div>

                  <h3 style={{ margin: '0.2rem 0 0.35rem', fontSize: '1.08rem' }}>
                    {summary.headline}
                  </h3>
                  <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    <strong>{rec.productName}</strong> · {rec.manufacturerName} · Ref:{' '}
                    <code>{rec.noticeReference}</code>
                  </div>

                  <p style={{ margin: '0.55rem 0', fontSize: '0.92rem' }}>{summary.hazardText}</p>
                  <p style={{ margin: '0.35rem 0', fontSize: '0.88rem' }}>
                    <strong>Remedy Summary:</strong> {summary.remedyText}
                  </p>

                  <div className="recall-meta-grid">
                    <div>
                      <strong>{rec.dateLabel || 'Publication date'}:</strong> {rec.dates.publicationDate || 'Missing'}
                    </div>
                    <div>
                      <strong>Verification Date:</strong> {rec.dates.verificationDate || 'Missing'}
                    </div>
                    <div>
                      <strong>Effective Window:</strong> {rec.dates.effectiveFrom || 'Not specified'} →{' '}
                      {rec.dates.effectiveTo || 'Not specified in notice'}
                    </div>
                    <div>
                      <strong>Models:</strong> {(rec.modelNumbers || []).join(', ') || 'Missing'}
                    </div>
                    <div>
                      <strong>Batches:</strong>{' '}
                      {(rec.batchNumbers || []).join(', ') ||
                        (rec.batchRanges?.length
                          ? rec.batchRanges.map((r) => `${r.prefix}${r.start}..${r.end}`).join(', ')
                          : 'Missing')}
                    </div>
                    <div>
                      <strong>Official India source:</strong>{' '}
                      {safeUrl ? (
                        <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                          Open notice <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      ) : (
                        <span>Unavailable (awaiting verification)</span>
                      )}
                    </div>
                  </div>

                  {rec.datedBulletin && (
                    <p><a href={rec.datedBulletin} target="_blank" rel="noopener noreferrer">Dated IKEA bulletin (Singapore, PDF)</a>
                      {' '}confirms the model and date codes. Use the India notice above for local remedies.</p>
                  )}
                  <p><a href={`https://github.com/GoldRay19/Civic-Help-Setu/issues/new?title=${encodeURIComponent('Recall correction: ' + rec.id)}`}
                    target="_blank" rel="noopener noreferrer">Report a stale or mismatched notice</a>
                    {' '}on public GitHub. Include the official link, date and discrepancy only. Omit personal details and serial numbers.</p>
                  {cardMatch && (
                    <div className="recall-callout recall-callout--match">
                      <strong>Batch/Model Check ({cardMatch.matchOutcome}):</strong> {cardMatch.summary}
                    </div>
                  )}

                  {ev.hasConflicts && (
                    <div className="recall-callout recall-callout--conflict">
                      <strong>Conflicting Source Claims (Human Review Required):</strong>
                      <ul style={{ margin: '0.3rem 0 0', paddingLeft: '1.1rem' }}>
                        {ev.conflicts.map((cf, idx) => (
                          <li key={idx}>
                            {cf.field}: {cf.regulatorClaim} vs. {cf.manufacturerClaim} ({cf.resolutionStatus})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {summary.missingDisclosures.length > 0 && !lowBandwidth && (
                    <div className="recall-callout">
                      <strong>Missing / Unspecified Information (Never Inferred):</strong>{' '}
                      {summary.missingDisclosures.join(' | ')}
                    </div>
                  )}

                  {rec.supersededById && (
                    <div className="recall-callout">
                      <strong>Superseded Notice:</strong> Replaced by{' '}
                      <button
                        type="button"
                        className="recall-btn"
                        style={{ padding: '0.2rem 0.55rem', marginLeft: '0.35rem' }}
                        onClick={() => {
                          setSelectedRecordId(rec.supersededById);
                          setAnnouncement(`Selected replacement notice ${rec.supersededById}.`);
                        }}
                      >
                        Open Replacement Notice
                      </button>
                    </div>
                  )}

                  <div className="recall-btn-row recall-no-print">
                    <button
                      type="button"
                      className={`recall-btn ${isSelected ? 'recall-btn--primary' : ''}`}
                      onClick={() => {
                        setSelectedRecordId(rec.id);
                        setAnnouncement(`Selected ${rec.productName} for case checklist and printable summary.`);
                      }}
                    >
                      <ClipboardCheck size={15} aria-hidden="true" />
                      <span>{isSelected ? 'Selected in Case Workspace' : 'Open in Case Workspace'}</span>
                    </button>

                    <button
                      type="button"
                      className="recall-btn"
                      aria-expanded={isHistoryOpen}
                      onClick={() => setExpandedHistoryId(isHistoryOpen ? null : rec.id)}
                    >
                      <GitBranch size={15} aria-hidden="true" />
                      <span>Supersession &amp; Clauses ({chainInfo.historyEvents.length})</span>
                    </button>
                  </div>

                  {isHistoryOpen && (
                    <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border-light, #e2e8f0)' }}>
                      <strong style={{ fontSize: '0.88rem' }}>Supersession &amp; Correction Timeline:</strong>
                      {chainInfo.historyEvents.length === 0 ? (
                        <p style={{ fontSize: '0.84rem', margin: '0.35rem 0' }}>
                          No dated supersession events recorded yet.
                        </p>
                      ) : (
                        <ul className="recall-history-list">
                          {chainInfo.historyEvents.map((evItem, idx) => (
                            <li key={idx} style={{ fontSize: '0.84rem' }}>
                              <code>{evItem.date}</code> [{evItem.eventType}] ({evItem.noticeReference}):{' '}
                              {evItem.summary}
                            </li>
                          ))}
                        </ul>
                      )}

                      {Array.isArray(rec.extractedClauses) && rec.extractedClauses.length > 0 && (
                        <div style={{ marginTop: '0.6rem' }}>
                          <strong style={{ fontSize: '0.88rem' }}>Extracted Clauses:</strong>
                          <ul className="recall-history-list">
                            {rec.extractedClauses.map((cl) => (
                              <li key={cl.clauseId} style={{ fontSize: '0.84rem' }}>
                                <span>[{cl.reviewStatus}]</span> {cl.text}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {/* Private Device-Local Case Workspace & Printable Summary */}
        <aside className="recall-panel" aria-labelledby="recall-workspace-heading">
          <h2 id="recall-workspace-heading">{t('workspace.heading')}</h2>
          {selectedRecord ? (
            <>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 0 }}>
                Selected notice: <strong>{selectedRecord.productName}</strong> ({selectedRecord.noticeReference})
              </p>

              <form onSubmit={handleSaveCaseNote}>
                <fieldset style={{ border: 'none', padding: 0, margin: '0 0 0.9rem' }}>
                  <legend style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.4rem' }}>
                    Safety &amp; Verification Checklist
                  </legend>
                  <ul className="recall-checklist">
                    {RECALL_CHECKLIST_ITEMS.map((item) => (
                      <li key={item.id}>
                        <label>
                          <input
                            type="checkbox"
                            checked={Boolean(draftChecklist[item.id])}
                            onChange={(e) =>
                              setDraftChecklist((prev) => ({
                                ...prev,
                                [item.id]: e.target.checked,
                              }))
                            }
                          />
                          <span>{item.label}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </fieldset>

                <div className="recall-field">
                  <label htmlFor="recall-private-note">
                    Private evidence note (device-local only; max {MAX_EVIDENCE_NOTE_LENGTH} chars — no phone, email, Aadhaar, PAN, or passwords)
                  </label>
                  <textarea
                    id="recall-private-note"
                    className="recall-textarea"
                    rows={4}
                    maxLength={MAX_EVIDENCE_NOTE_LENGTH}
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    placeholder="e.g. Date stamp checked against the manufacturer notice."
                  />
                </div>

                {noteError && (
                  <p role="alert" style={{ color: '#b91c1c', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                    {noteError}
                  </p>
                )}
                {noteFeedback && (
                  <p role="status" style={{ color: '#0369a1', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                    {noteFeedback}
                  </p>
                )}

                <div className="recall-btn-row recall-no-print">
                  <button type="submit" className="recall-btn recall-btn--primary">
                    <span>{t('workspace.saveNoteButton')}</span>
                  </button>
                  <button type="button" className="recall-btn" onClick={handlePrintCaseSummary}>
                    <Printer size={15} aria-hidden="true" />
                    <span>{t('workspace.printButton')}</span>
                  </button>
                  <button type="button" className="recall-btn" onClick={handleExportJson}>
                    <Download size={15} aria-hidden="true" />
                    <span>{t('workspace.exportJson')}</span>
                  </button>
                  <button type="button" className="recall-btn recall-btn--danger" onClick={handleDeleteNote}>
                    <Trash2 size={15} aria-hidden="true" />
                    <span>{t('workspace.deleteNote')}</span>
                  </button>
                  <button type="button" className="recall-btn recall-btn--danger" onClick={handleClearAllLocal}>
                    <span>{t('workspace.deleteAll')}</span>
                  </button>
                </div>
              </form>

              {printablePreview && (
                <div aria-label="Printable case summary preview">
                  <h3 style={{ fontSize: '0.95rem', marginTop: '1rem' }}>Printable Case Summary</h3>
                  <pre className="recall-printable-preview">{printablePreview}</pre>
                </div>
              )}

              {exportPreview && (
                <div className="recall-no-print" aria-label="Exported workspace JSON preview">
                  <h3 style={{ fontSize: '0.95rem', marginTop: '1rem' }}>Local Workspace JSON Export</h3>
                  <pre className="recall-printable-preview">{exportPreview}</pre>
                </div>
              )}
            </>
          ) : (
            <p style={{ fontSize: '0.88rem' }}>Select a recall notice to view its checklist and printable summary.</p>
          )}
        </aside>
      </div>

      {/* Separated User-Submitted Observations & Human Review Queue */}
      <div className="recall-split-two recall-no-print">
        <section className="recall-panel" aria-labelledby="recall-observations-heading">
          <h2 id="recall-observations-heading">{t('observations.heading')}</h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
            Observations submitted here are explicitly tagged <strong>unverified</strong> and kept separate from official regulator records. Never include personal identifiers or credentials.
          </p>

          <form onSubmit={handleSubmitObservation}>
            <div className="recall-field" style={{ marginBottom: '0.65rem' }}>
              <label htmlFor="obs-product-hint">Observed product / batch label</label>
              <input
                id="obs-product-hint"
                type="text"
                className="recall-input"
                value={obsProductHint}
                onChange={(e) => setObsProductHint(e.target.value)}
                placeholder="e.g. IKEA E2038 date stamp 2313"
              />
            </div>

            <div className="recall-field" style={{ marginBottom: '0.65rem' }}>
              <label htmlFor="obs-location">Market / city (no street address or personal info)</label>
              <input
                id="obs-location"
                type="text"
                className="recall-input"
                value={obsLocation}
                onChange={(e) => setObsLocation(e.target.value)}
                placeholder="e.g. Pune District retail market"
              />
            </div>

            <div className="recall-field">
              <label htmlFor="obs-note">Factual observation</label>
              <textarea
                id="obs-note"
                className="recall-textarea"
                rows={3}
                value={obsNote}
                onChange={(e) => setObsNote(e.target.value)}
                placeholder="e.g. Box observed on clearance shelf despite active recall notice."
              />
            </div>

            {obsError && (
              <p role="alert" style={{ color: '#b91c1c', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                {obsError}
              </p>
            )}
            {obsSuccess && (
              <p role="status" style={{ color: '#0369a1', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                {obsSuccess}
              </p>
            )}

            <div className="recall-btn-row">
              <button type="submit" className="recall-btn recall-btn--primary">
                Submit Unverified Observation
              </button>
            </div>
          </form>

          <div style={{ marginTop: '1rem' }}>
            <h3 style={{ fontSize: '0.95rem' }}>
              Recorded User Observations ({workspace.observations.length})
            </h3>
            {workspace.observations.length === 0 ? (
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                No unverified user observations recorded on this device.
              </p>
            ) : (
              <ul className="recall-history-list">
                {workspace.observations.map((obs) => (
                  <li key={obs.observationId} className="recall-glossary-item">
                    <div className="recall-badges">
                      <span className="recall-badge recall-badge--unverified">Unverified User Observation</span>
                      <span className="recall-badge">{obs.observedLocation}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{obs.productHint}</div>
                    <div style={{ fontSize: '0.84rem', marginTop: '0.25rem' }}>{obs.note}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                      {obs.uncertaintyLabel}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Human Review Queue & Audit History */}
        <section className="recall-panel" aria-labelledby="recall-review-heading">
          <h2 id="recall-review-heading">
            <History size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
            {t('review.heading')} ({workspace.reviewItems.length})
          </h2>

          <p>This review queue stays on your device. Use the report link on a notice to reach the site maintainers.</p>
          <form onSubmit={handleSubmitReviewItem} style={{ marginBottom: '1rem' }}>
            <div className="recall-form-grid">
              <div className="recall-field">
                <label htmlFor="rev-category-select">Review flag type</label>
                <select
                  id="rev-category-select"
                  className="recall-select"
                  value={revCategory}
                  onChange={(e) => setRevCategory(e.target.value)}
                >
                  {HUMAN_REVIEW_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="recall-field">
                <label htmlFor="rev-summary-input">Correction / conflict / clause summary</label>
                <input
                  id="rev-summary-input"
                  type="text"
                  className="recall-input"
                  value={revSummary}
                  onChange={(e) => setRevSummary(e.target.value)}
                  placeholder="Describe the discrepancy or clause to verify"
                />
              </div>
            </div>
            <div className="recall-field" style={{ marginTop: '0.55rem' }}>
              <label htmlFor="rev-proposed-input">Proposed citation or action</label>
              <input
                id="rev-proposed-input"
                type="text"
                className="recall-input"
                value={revProposedUpdate}
                onChange={(e) => setRevProposedUpdate(e.target.value)}
                placeholder="Official notice link and date"
              />
            </div>

            {revError && (
              <p role="alert" style={{ color: '#b91c1c', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                {revError}
              </p>
            )}
            {revFeedback && (
              <p role="status" style={{ color: '#0369a1', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                {revFeedback}
              </p>
            )}

            <div className="recall-btn-row">
              <button type="submit" className="recall-btn">
                Queue for Human Review
              </button>
            </div>
          </form>

          <ul className="recall-history-list">
            {workspace.reviewItems.map((item) => (
              <li key={item.reviewId} className="recall-glossary-item">
                <div className="recall-badges">
                  <span className="recall-badge">{item.category}</span>
                  <span className="recall-badge recall-badge--active">{item.status}</span>
                  <span className="recall-badge">{item.relatedRecordId}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{item.summary}</div>
                <div style={{ fontSize: '0.82rem', marginTop: '0.2rem' }}>{item.proposedUpdate}</div>

                <div className="recall-field" style={{ marginTop: '0.5rem' }}>
                  <label htmlFor={`rev-rationale-${item.reviewId}`}>Reviewer rationale (for audit history)</label>
                  <input
                    id={`rev-rationale-${item.reviewId}`}
                    type="text"
                    className="recall-input"
                    value={decisionRationales[item.reviewId] || ''}
                    onChange={(e) =>
                      setDecisionRationales((prev) => ({
                        ...prev,
                        [item.reviewId]: e.target.value,
                      }))
                    }
                    placeholder="Enter verification note before deciding..."
                  />
                </div>

                <div className="recall-btn-row">
                  <button
                    type="button"
                    className="recall-btn recall-btn--primary"
                    onClick={() => handleReviewDecision(item.reviewId, 'approved')}
                  >
                    Approve Review
                  </button>
                  <button
                    type="button"
                    className="recall-btn"
                    onClick={() => handleReviewDecision(item.reviewId, 'needs_clarification')}
                  >
                    Needs Clarification
                  </button>
                  <button
                    type="button"
                    className="recall-btn recall-btn--danger"
                    onClick={() => handleReviewDecision(item.reviewId, 'rejected')}
                  >
                    Reject
                  </button>
                </div>

                <div style={{ marginTop: '0.55rem' }}>
                  <strong style={{ fontSize: '0.8rem' }}>Audit History ({item.auditHistory?.length || 0}):</strong>
                  <ul className="recall-audit-list">
                    {(item.auditHistory || []).map((entry, idx) => (
                      <li key={idx}>
                        <code>{entry.at}</code> · <strong>{entry.action}</strong> ({entry.actorRole}): {entry.note}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
