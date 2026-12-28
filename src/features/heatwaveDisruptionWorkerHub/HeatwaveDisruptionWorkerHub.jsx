import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import { RULE_CATALOG } from './catalog.js';
import {
  buildGuidedRecommendation,
  buildPrintableSummary,
  filterRuleRecords,
  getTodayIstIso,
  parseAndEnrichCatalog,
  summarizeCatalogMetrics,
} from './engine.js';
import {
  CatalogPanel,
  GuidedFlowPanel,
  NotesAndCorrectionsPanel,
  ProcessPanel,
} from './GuidedPanels.jsx';
import {
  buildRedactedCorrectionDraft,
  buildRedactedLocalNote,
} from './privacy.js';
import {
  clearCorrectionDrafts,
  clearSavedNotes,
  loadCheckedDocs,
  loadCorrectionDrafts,
  loadSavedNotes,
  saveCheckedDocs,
  saveCorrectionDrafts,
  saveNotes,
} from './storage.js';
import { TRANSLATIONS } from './translations.js';
import './workspace.css';

const defaultLoader = async () => RULE_CATALOG;
const TAB_ORDER = ['guided', 'catalog', 'process', 'notes'];

export default function HeatwaveDisruptionWorkerHub({
  loadData = defaultLoader,
  today = undefined,
  initialOnline = undefined,
}) {
  const referenceDate = useMemo(() => today || getTodayIstIso(), [today]);
  const [lang, setLang] = useState('en');
  const t = TRANSLATIONS[lang];

  const [isOnline, setIsOnline] = useState(() => {
    if (typeof initialOnline === 'boolean') return initialOnline;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return navigator.onLine;
    }
    return true;
  });

  const [loadState, setLoadState] = useState('loading');
  const [records, setRecords] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);

  const [activeTab, setActiveTab] = useState('guided');

  const [answers, setAnswers] = useState({
    emergency: 'no',
    role: 'outdoor_worker',
    category: 'outdoor_work_safety',
    stateCode: 'DL',
    localBodyType: 'municipal_corporation',
    retaliationRisk: 'no',
  });

  const [filters, setFilters] = useState({
    search: '',
    stateCode: '',
    tier: '',
    category: '',
    dataOrigin: '',
    status: '',
  });

  const [checkedDocs, setCheckedDocs] = useState(() => loadCheckedDocs());
  const [copyFeedback, setCopyFeedback] = useState('');

  const [refCode, setRefCode] = useState('');
  const [noteText, setNoteText] = useState('');
  const [noteError, setNoteError] = useState('');
  const [lastRedactions, setLastRedactions] = useState([]);
  const [savedNotes, setSavedNotes] = useState(() => loadSavedNotes());

  const [corrRecordId, setCorrRecordId] = useState('general');
  const [corrType, setCorrType] = useState('outdated');
  const [corrDetail, setCorrDetail] = useState('');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrError, setCorrError] = useState('');
  const [corrections, setCorrections] = useState(() => loadCorrectionDrafts());

  useEffect(() => {
    if (typeof initialOnline === 'boolean' || typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [initialOnline]);

  useEffect(() => {
    let active = true;

    Promise.resolve()
      .then(loadData)
      .then((rows) => parseAndEnrichCatalog(rows, referenceDate))
      .then((enriched) => {
        if (!active) return;
        setRecords(enriched);
        setLoadError('');
        setLoadState('ready');
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err?.message || 'Unable to load heatwave guidance catalog.');
        setLoadState('error');
      });

    return () => {
      active = false;
    };
  }, [loadData, referenceDate, attempt]);

  const metrics = useMemo(() => summarizeCatalogMetrics(records), [records]);
  const filteredRecords = useMemo(() => filterRuleRecords(records, filters), [records, filters]);
  const recommendation = useMemo(
    () => buildGuidedRecommendation(answers, records),
    [answers, records],
  );

  const handleAnswerChange = (key, value) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
    setCopyFeedback('');
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetFilters = () => {
    setFilters({
      search: '',
      stateCode: '',
      tier: '',
      category: '',
      dataOrigin: '',
      status: '',
    });
  };

  const handleToggleDoc = (docId) => {
    setCheckedDocs((prev) => {
      const next = prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId];
      saveCheckedDocs(next);
      return next;
    });
  };

  const handleCopySummary = async () => {
    const text = buildPrintableSummary({
      recommendation,
      checkedDocIds: checkedDocs,
      savedNotes,
      referenceDate,
      lang,
    });
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopyFeedback(t.copiedFeedback);
      } else {
        setCopyFeedback(t.copyFailedFeedback);
      }
    } catch {
      setCopyFeedback(t.copyFailedFeedback);
    }
  };

  const handlePrintSummary = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleSaveNote = (e) => {
    e.preventDefault();
    const res = buildRedactedLocalNote({
      referenceCode: refCode,
      note: noteText,
      stateCode: answers.stateCode,
      category: answers.category,
      tier: recommendation.primaryTier,
    });

    if (!res.ok) {
      setNoteError(res.error);
      return;
    }

    const next = [res.entry, ...savedNotes];
    setSavedNotes(next);
    saveNotes(next);
    setNoteError('');
    setLastRedactions(res.entry.redactions);
    setRefCode('');
    setNoteText('');
  };

  const handleRemoveNote = (id) => {
    const next = savedNotes.filter((n) => n.id !== id);
    setSavedNotes(next);
    saveNotes(next);
  };

  const handleClearNotes = () => {
    setSavedNotes([]);
    setLastRedactions([]);
    clearSavedNotes();
  };

  const handleSaveCorrection = (e) => {
    e.preventDefault();
    const res = buildRedactedCorrectionDraft({
      recordId: corrRecordId,
      issueType: corrType,
      detail: corrDetail,
      suggestedUrl: corrUrl,
    });
    if (!res.ok) {
      setCorrError(res.error);
      return;
    }
    const next = [res.draft, ...corrections];
    setCorrections(next);
    saveCorrectionDrafts(next);
    setCorrError('');
    setCorrDetail('');
    setCorrUrl('');
  };

  const handleRemoveCorrection = (id) => {
    const next = corrections.filter((d) => d.id !== id);
    setCorrections(next);
    saveCorrectionDrafts(next);
  };

  const handleClearCorrections = () => {
    setCorrections([]);
    clearCorrectionDrafts();
  };

  const handleTabKeyDown = (e, currentIdx) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const delta = e.key === 'ArrowRight' ? 1 : -1;
      const nextIdx = (currentIdx + delta + TAB_ORDER.length) % TAB_ORDER.length;
      setActiveTab(TAB_ORDER[nextIdx]);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveTab(TAB_ORDER[0]);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveTab(TAB_ORDER[TAB_ORDER.length - 1]);
    }
  };

  const handleRetry = () => {
    setLoadState('loading');
    setAttempt((n) => n + 1);
  };

  return (
    <div className="hw-hub section">
      <div className="container hw-container">
        <StandardPageHeader
          eyebrow={t.eyebrow}
          badgeText={t.badge}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: t.backToLearn, to: '/learn' },
            { label: t.title },
          ]}
          title={t.title}
          subtitle={t.subtitle}
        >
          <div className="hw-toolbar">
            <span className="hw-muted hw-small">
              {t.lastCheckedPrefix} <strong>{referenceDate}</strong>
            </span>
            <div className="hw-lang-group" role="group" aria-label={t.languageLabel}>
              <button
                type="button"
                className={`hw-btn hw-btn--chip${lang === 'en' ? ' is-active' : ''}`}
                aria-pressed={lang === 'en'}
                onClick={() => setLang('en')}
              >
                English
              </button>
              <button
                type="button"
                className={`hw-btn hw-btn--chip${lang === 'hi' ? ' is-active' : ''}`}
                aria-pressed={lang === 'hi'}
                onClick={() => setLang('hi')}
              >
                हिन्दी
              </button>
            </div>
            <Link to="/learn" className="hw-btn hw-btn--secondary">
              ← {t.backToLearn}
            </Link>
          </div>
        </StandardPageHeader>

        <aside className="hw-scope-banner" role="note">
          <strong>{t.scopeBannerTitle}:</strong> {t.scopeBannerText}
        </aside>

        {!isOnline && (
          <div className="hw-offline-banner" role="status" aria-live="polite">
            <strong>{t.offlineTitle}:</strong> {t.offlineText}
          </div>
        )}

        <div
          className="hw-tabs"
          role="tablist"
          aria-label="Heatwave hub sections"
        >
          {TAB_ORDER.map((tabKey, idx) => (
            <button
              key={tabKey}
              type="button"
              role="tab"
              id={`hw-tab-${tabKey}`}
              aria-selected={activeTab === tabKey}
              aria-controls={`hw-panel-${tabKey}`}
              tabIndex={activeTab === tabKey ? 0 : -1}
              className={`hw-tab${activeTab === tabKey ? ' is-active' : ''}`}
              onClick={() => setActiveTab(tabKey)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {t.tabs[tabKey]}
            </button>
          ))}
        </div>

        {loadState === 'loading' && (
          <LoadingState
            title="Loading heatwave guidance"
            message="Validating official references, rule versions, and freshness windows..."
          />
        )}

        {loadState === 'error' && (
          <ErrorState
            title="Unable to load heatwave guidance"
            message={loadError}
            onRetry={handleRetry}
            retryLabel={t.retryLabel}
          />
        )}

        {loadState === 'ready' && (
          <div
            role="tabpanel"
            id={`hw-panel-${activeTab}`}
            aria-labelledby={`hw-tab-${activeTab}`}
          >
            {activeTab === 'guided' && (
              <GuidedFlowPanel
                answers={answers}
                onAnswerChange={handleAnswerChange}
                recommendation={recommendation}
                checkedDocs={checkedDocs}
                onToggleDoc={handleToggleDoc}
                onCopySummary={handleCopySummary}
                onPrintSummary={handlePrintSummary}
                copyFeedback={copyFeedback}
                lang={lang}
                t={t}
              />
            )}

            {activeTab === 'catalog' && (
              <CatalogPanel
                metrics={metrics}
                filters={filters}
                onFilterChange={handleFilterChange}
                onResetFilters={handleResetFilters}
                filteredRecords={filteredRecords}
                lang={lang}
                t={t}
              />
            )}

            {activeTab === 'process' && <ProcessPanel lang={lang} t={t} />}

            {activeTab === 'notes' && (
              <NotesAndCorrectionsPanel
                refCode={refCode}
                onRefCodeChange={setRefCode}
                noteText={noteText}
                onNoteTextChange={setNoteText}
                noteError={noteError}
                lastRedactions={lastRedactions}
                onSaveNote={handleSaveNote}
                savedNotes={savedNotes}
                onRemoveNote={handleRemoveNote}
                onClearNotes={handleClearNotes}
                corrRecordId={corrRecordId}
                onCorrRecordIdChange={setCorrRecordId}
                corrType={corrType}
                onCorrTypeChange={setCorrType}
                corrDetail={corrDetail}
                onCorrDetailChange={setCorrDetail}
                corrUrl={corrUrl}
                onCorrUrlChange={setCorrUrl}
                corrError={corrError}
                onSaveCorrection={handleSaveCorrection}
                corrections={corrections}
                onRemoveCorrection={handleRemoveCorrection}
                onClearCorrections={handleClearCorrections}
                records={records}
                t={t}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
