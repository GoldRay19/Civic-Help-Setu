import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { CATALOG_LAST_VERIFIED, EMERGENCY_SIGNPOST } from './catalog.js';
import {
  buildRedactedDraftSummary,
  buildRoutingPlan,
  filterProvenanceRecords,
  filterResources,
} from './engine.js';
import { detectSensitiveContent, validateEmergencyTelHref, validateOfficialHttpsUrl } from './privacy.js';
import {
  deleteDraft,
  loadChecklistState,
  loadCorrections,
  loadDrafts,
  resetAllLocalData,
  saveChecklistState,
  saveCorrectionDraft,
  saveDraft,
} from './storage.js';
import { COPY } from './translations.js';
import {
  ChecklistFollowUpPanel,
  RouteAuthoritiesPanel,
  SafetyEmergencyPanel,
  SourcesDataGapsPanel,
} from './GuidePanels.jsx';
import './workspace.css';

const TAB_ORDER = ['route', 'safety', 'checklist', 'sources'];

export default function HeatwaveWorkerProtectionGrievanceGuide() {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('route');
  const tabRefs = useRef([]);

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' ? navigator.onLine : true,
  );

  const [formState, setFormState] = useState({
    category: 'missing_drinking_water',
    workerSetting: 'construction_site',
    stateCode: 'DL',
    localBodyType: 'municipal_corporation',
    retaliationConcern: false,
    isEmergencyNow: false,
  });

  const [resourceQuery, setResourceQuery] = useState('');
  const [resourceTier, setResourceTier] = useState('all');

  const [sourceFilters, setSourceFilters] = useState({ status: 'all', origin: 'all', query: '' });
  const [previewState, setPreviewState] = useState('ready');
  const [retryCount, setRetryCount] = useState(0);

  const initialChecklist = useMemo(() => loadChecklistState(), []);
  const initialDrafts = useMemo(() => loadDrafts(), []);
  const initialCorrections = useMemo(() => loadCorrections(), []);

  const [checkedIds, setCheckedIds] = useState(initialChecklist.ids);
  const [drafts, setDrafts] = useState(initialDrafts.drafts);
  const [corrections, setCorrections] = useState(initialCorrections.corrections);
  const hadCorruptStorage =
    initialChecklist.corrupted || initialDrafts.corrupted || initialCorrections.corrupted;

  const [draftForm, setDraftForm] = useState({ wardOrLandmark: '', ticketRef: '', summaryText: '' });
  const [draftError, setDraftError] = useState('');
  const [draftStatus, setDraftStatus] = useState('');

  const [corrForm, setCorrForm] = useState({
    recordId: 'general',
    issueType: 'outdated',
    details: '',
    suggestedUrl: '',
  });
  const [corrError, setCorrError] = useState('');
  const [corrStatus, setCorrStatus] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const copy = COPY[lang] || COPY.en;

  const plan = useMemo(() => buildRoutingPlan(formState), [formState]);
  const filteredResources = useMemo(
    () => filterResources({ query: resourceQuery, tier: resourceTier }),
    [resourceQuery, resourceTier],
  );
  const filteredRecords = useMemo(
    () => filterProvenanceRecords(sourceFilters),
    [sourceFilters],
  );

  const handleTabKeyDown = (e, index) => {
    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TAB_ORDER.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TAB_ORDER.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      setActiveTab(TAB_ORDER[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleToggleCheck = (id) => {
    setCheckedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      saveChecklistState(next);
      return next;
    });
  };

  const handleSaveDraft = (e) => {
    e.preventDefault();
    setDraftError('');
    setDraftStatus('');
    const text = draftForm.summaryText.trim();
    if (text.length < 10) {
      setDraftError(copy.checklist.validationNotesRequired);
      return;
    }
    const redactedAny =
      detectSensitiveContent(draftForm.wardOrLandmark) || detectSensitiveContent(draftForm.summaryText);
    const saved = saveDraft({
      category: formState.category,
      workerSetting: formState.workerSetting,
      stateCode: formState.stateCode,
      wardOrLandmark: draftForm.wardOrLandmark,
      summaryText: draftForm.summaryText,
      ticketRef: draftForm.ticketRef,
    });
    setDrafts(saved.drafts);
    setDraftForm({ wardOrLandmark: '', ticketRef: '', summaryText: '' });
    setDraftStatus(
      redactedAny
        ? `${copy.checklist.draftSaved} ${copy.checklist.redactionNotice}`
        : copy.checklist.draftSaved,
    );
  };

  const handleDeleteDraft = (id) => {
    setDrafts(deleteDraft(id));
  };

  const handleCopySummary = async () => {
    const summary = buildRedactedDraftSummary({
      category: formState.category,
      workerSetting: formState.workerSetting,
      stateCode: formState.stateCode,
      wardOrLandmark: draftForm.wardOrLandmark,
      summaryText: draftForm.summaryText,
      ticketRef: draftForm.ticketRef,
      checkedChecklistIds: checkedIds,
    });
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(summary);
        setDraftStatus(copy.checklist.copiedSuccess);
      } else {
        setDraftStatus(copy.checklist.copyFailed);
      }
    } catch {
      setDraftStatus(copy.checklist.copyFailed);
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleClearAll = () => {
    resetAllLocalData();
    setCheckedIds([]);
    setDrafts([]);
    setCorrections([]);
    setDraftError('');
    setDraftStatus(copy.checklist.clearedSuccess);
  };

  const handleSaveCorrection = (e) => {
    e.preventDefault();
    setCorrError('');
    setCorrStatus('');
    if (corrForm.details.trim().length < 10) {
      setCorrError(copy.sources.corrErrorDetails);
      return;
    }
    const rawUrl = corrForm.suggestedUrl.trim();
    const safeUrl = rawUrl ? validateOfficialHttpsUrl(rawUrl) : '';
    if (rawUrl && !safeUrl) {
      setCorrError(copy.sources.corrErrorUrl);
      return;
    }
    const saved = saveCorrectionDraft({
      recordId: corrForm.recordId,
      issueType: corrForm.issueType,
      details: corrForm.details,
      suggestedUrl: safeUrl,
    });
    setCorrections(saved.corrections);
    setCorrForm({ recordId: 'general', issueType: 'outdated', details: '', suggestedUrl: '' });
    setCorrStatus(copy.sources.corrSaved);
  };

  const handleRetryPreview = () => {
    setRetryCount((prev) => prev + 1);
    setPreviewState('ready');
  };

  return (
    <div className="hwg-page">
      <a href="#hwg-main-content" className="hwg-skip-link">
        {copy.skipLink}
      </a>

      <div className="hwg-toolbar hwg-no-print">
        <span className="hwg-meta">
          {copy.lastVerifiedLabel}: <strong>{CATALOG_LAST_VERIFIED}</strong>
        </span>
        <div className="hwg-lang-group" role="group" aria-label="Language selection">
          <button
            type="button"
            className={`hwg-btn ${lang === 'en' ? 'hwg-btn--active' : ''}`}
            aria-pressed={lang === 'en'}
            onClick={() => setLang('en')}
          >
            English
          </button>
          <button
            type="button"
            className={`hwg-btn ${lang === 'hi' ? 'hwg-btn--active' : ''}`}
            aria-pressed={lang === 'hi'}
            onClick={() => setLang('hi')}
          >
            हिन्दी
          </button>
        </div>
      </div>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="warning"
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Heatwave Grievance Guide' },
        ]}
      />

      <main id="hwg-main-content">
        <div className="hwg-banner hwg-banner--info" role="note">
          <strong>{copy.nonGovtBannerTitle}</strong> {copy.nonGovtBannerBody}
        </div>

        {!isOnline && (
          <div className="hwg-banner hwg-banner--warning" role="status">
            {copy.offlineNotice}
          </div>
        )}

        {hadCorruptStorage && (
          <div className="hwg-banner hwg-banner--warning" role="status">
            {copy.corruptStorageNotice}
          </div>
        )}

        <section className="hwg-emergency-box" aria-label={copy.emergencyTitle}>
          <div>
            <strong>{copy.emergencyTitle}</strong>
            <p style={{ margin: '0.25rem 0 0' }}>{copy.emergencySubtitle}</p>
          </div>
          <div className="hwg-emergency-actions">
            {EMERGENCY_SIGNPOST.numbers.map((num) => {
              const telHref = validateEmergencyTelHref(num.code);
              return telHref ? (
                <a key={num.code} className="hwg-btn hwg-btn--danger" href={telHref}>
                  {num.code}
                </a>
              ) : null;
            })}
          </div>
        </section>

        <div className="hwg-tablist" role="tablist" aria-label="Guide sections">
          {TAB_ORDER.map((key, index) => (
            <button
              key={key}
              id={`hwg-tab-${key}`}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              className="hwg-tab"
              aria-selected={activeTab === key}
              aria-controls={`hwg-tabpanel-${key}`}
              tabIndex={activeTab === key ? 0 : -1}
              onClick={() => setActiveTab(key)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {copy.tabs[key]}
            </button>
          ))}
        </div>

        {activeTab === 'route' && (
          <RouteAuthoritiesPanel
            lang={lang}
            copy={copy}
            formState={formState}
            onFormChange={(patch) => setFormState((prev) => ({ ...prev, ...patch }))}
            plan={plan}
          />
        )}

        {activeTab === 'safety' && (
          <SafetyEmergencyPanel
            lang={lang}
            copy={copy}
            searchQuery={resourceQuery}
            onSearchChange={setResourceQuery}
            tierFilter={resourceTier}
            onTierChange={setResourceTier}
            resources={filteredResources}
          />
        )}

        {activeTab === 'checklist' && (
          <ChecklistFollowUpPanel
            lang={lang}
            copy={copy}
            plan={plan}
            checkedIds={checkedIds}
            onToggleCheck={handleToggleCheck}
            draftForm={draftForm}
            onDraftFormChange={(patch) => setDraftForm((prev) => ({ ...prev, ...patch }))}
            draftError={draftError}
            draftStatus={draftStatus}
            drafts={drafts}
            onSaveDraft={handleSaveDraft}
            onDeleteDraft={handleDeleteDraft}
            onCopySummary={handleCopySummary}
            onPrint={handlePrint}
            onClearAll={handleClearAll}
          />
        )}

        {activeTab === 'sources' && (
          <SourcesDataGapsPanel
            lang={lang}
            copy={copy}
            filters={sourceFilters}
            onFiltersChange={(patch) => setSourceFilters((prev) => ({ ...prev, ...patch }))}
            records={filteredRecords}
            previewState={previewState}
            onPreviewStateChange={setPreviewState}
            retryCount={retryCount}
            onRetryPreview={handleRetryPreview}
            corrForm={corrForm}
            onCorrFormChange={(patch) => setCorrForm((prev) => ({ ...prev, ...patch }))}
            corrError={corrError}
            corrStatus={corrStatus}
            corrections={corrections}
            onSaveCorrection={handleSaveCorrection}
          />
        )}
      </main>
    </div>
  );
}
