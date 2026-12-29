/**
 * @file LokAdalatSettlementGuide.jsx
 * @description Responsive, accessible, jurisdiction-aware guided workflow for
 * Lok Adalat Settlement Readiness and Post-Award Record Guide (#6947).
 * Information and navigation aid only — never submits or approves services.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  GUIDE_META,
  JURISDICTION_PROFILES,
  MATTER_CATEGORIES,
  PATHWAY_OPTIONS,
  TIER_OPTIONS,
} from './catalog.js';
import {
  buildDocumentChecklist,
  buildExportJson,
  buildExportText,
  buildPostAwardChecklist,
  estimatePostAwardMilestones,
  resolveLokAdalatPathway,
  validateDraftPrivacy,
} from './engine.js';
import {
  CorrectionReportPanel,
  DocumentPrepPanel,
  EscalationPanel,
  GlossaryPanel,
  PostAwardRecordPanel,
  ProvenanceBox,
  SourcesPanel,
  StagesAndStatusPanel,
} from './GuidePanels.jsx';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'docs',
  'postAward',
  'stages',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function LokAdalatSettlementGuide({ initialViewState = 'ready' }) {
  const savedInitial = useMemo(() => loadGuideState(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('route');
  const [viewState, setViewState] = useState(initialViewState);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  const [jurisdictionId, setJurisdictionId] = useState(
    savedInitial?.jurisdictionId || 'national_central'
  );
  const [tierId, setTierId] = useState(savedInitial?.tierId || 'district');
  const [pathwayId, setPathwayId] = useState(savedInitial?.pathwayId || 'pre_litigation');
  const [matterCategoryId, setMatterCategoryId] = useState(
    savedInitial?.matterCategoryId || 'public_utility'
  );
  const [awardDate, setAwardDate] = useState(savedInitial?.awardDate || '');

  const [checkedDocIds, setCheckedDocIds] = useState(savedInitial?.checkedDocIds || []);
  const [checkedPostAwardIds, setCheckedPostAwardIds] = useState(
    savedInitial?.checkedPostAwardIds || []
  );

  const [consentGiven, setConsentGiven] = useState(savedInitial?.consentGiven === true);
  const [notes, setNotes] = useState(savedInitial?.notes || '');
  const [authorityNote, setAuthorityNote] = useState(savedInitial?.authorityNote || '');
  const [saveMessage, setSaveMessage] = useState('');

  const tabRefs = useRef([]);
  const copy = useMemo(() => getCopy(lang), [lang]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const routing = useMemo(
    () =>
      resolveLokAdalatPathway({
        jurisdictionId,
        tierId,
        pathwayId,
        matterCategoryId,
      }),
    [jurisdictionId, tierId, pathwayId, matterCategoryId]
  );

  const docChecklist = useMemo(
    () => buildDocumentChecklist({ pathwayId, matterCategoryId, checkedDocIds }),
    [pathwayId, matterCategoryId, checkedDocIds]
  );

  const postAwardChecklist = useMemo(
    () => buildPostAwardChecklist(checkedPostAwardIds),
    [checkedPostAwardIds]
  );

  const milestonesResult = useMemo(() => estimatePostAwardMilestones(awardDate), [awardDate]);
  const privacyCheck = useMemo(
    () => validateDraftPrivacy(notes, authorityNote),
    [notes, authorityNote]
  );

  const toggleDoc = (id) => {
    setCheckedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const togglePostAward = (id) => {
    setCheckedPostAwardIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveDraft = () => {
    const res = saveGuideState(
      {
        jurisdictionId,
        tierId,
        pathwayId,
        matterCategoryId,
        awardDate,
        notes,
        authorityNote,
        checkedDocIds,
        checkedPostAwardIds,
      },
      { consentGiven }
    );
    if (!res.saved) {
      setSaveMessage('Check the consent box first before saving locally in this browser.');
      return;
    }
    const redactedNote =
      res.redactedFields.length > 0
        ? ` Sensitive values were automatically redacted in: ${res.redactedFields.join(', ')}.`
        : '';
    setSaveMessage(`Draft saved locally (${res.storageMode}).${redactedNote}`);
  };

  const handleClearDraft = () => {
    clearGuideState();
    setConsentGiven(false);
    setNotes('');
    setAuthorityNote('');
    setCheckedDocIds([]);
    setCheckedPostAwardIds([]);
    setAwardDate('');
    setSaveMessage('Local draft cleared and storage consent withdrawn.');
  };

  const handleConsentChange = (checked) => {
    setConsentGiven(checked);
    if (!checked) {
      clearGuideState();
      setSaveMessage('Storage consent withdrawn; any saved local draft has been cleared.');
    }
  };

  const handleExportTxt = () => {
    const content = buildExportText({
      routing,
      docChecklist,
      postAwardChecklist,
      notes,
      authorityNote,
    });
    downloadTextFile('lok-adalat-readiness-summary.txt', content, 'text/plain;charset=utf-8');
  };

  const handleExportJson = () => {
    const content = buildExportJson({
      routing,
      docChecklist,
      postAwardChecklist,
      notes,
      authorityNote,
    });
    downloadTextFile(
      'lok-adalat-readiness-summary.json',
      content,
      'application/json;charset=utf-8'
    );
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex >= 0) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className="la-shell">
      <div className="la-container">
        <a href="#la-main-content" className="la-skip-link">
          Skip to guide content
        </a>

        <StandardPageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          subtitle={copy.subtitle}
          badgeText={copy.scopeBadge}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Lok Adalat Guide' },
          ]}
        >
          <div className="la-header-controls">
            <label htmlFor="la-lang-select" className="la-inline-label">
              {copy.languageLabel}
            </label>
            <select
              id="la-lang-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>

            <label htmlFor="la-view-state" className="la-inline-label">
              {copy.controls.viewState}
            </label>
            <select
              id="la-view-state"
              value={viewState}
              onChange={(e) => setViewState(e.target.value)}
            >
              <option value="ready">{copy.controls.restoreReady}</option>
              <option value="loading">{copy.controls.simulateLoading}</option>
              <option value="empty">{copy.controls.simulateEmpty}</option>
              <option value="error">{copy.controls.simulateError}</option>
            </select>
          </div>
        </StandardPageHeader>

        <div className="la-callout la-callout--scope" role="note">
          <strong>Scope Disclaimer:</strong> {GUIDE_META.disclaimer}
        </div>

        {!isOnline && (
          <div className="la-callout la-callout--offline" role="status" aria-live="polite">
            <strong>[OFFLINE] {copy.offlineBannerTitle}</strong> {copy.offlineBannerBody}
          </div>
        )}

        <main id="la-main-content">
          {viewState === 'loading' && (
            <LoadingState
              title={copy.states.loadingTitle}
              message={copy.states.loadingMessage}
            />
          )}

          {viewState === 'empty' && (
            <EmptyState
              title={copy.states.emptyTitle}
              message={copy.states.emptyMessage}
              actionLabel={copy.controls.restoreReady}
              onAction={() => setViewState('ready')}
            />
          )}

          {viewState === 'error' && (
            <ErrorState
              title={copy.states.errorTitle}
              message={copy.states.errorMessage}
              errorCode="LA_LOCAL_VIEW"
              retryLabel={copy.states.retryLabel}
              onRetry={() => setViewState('ready')}
            />
          )}

          {viewState === 'ready' && (
            <>
              <div className="la-tablist" role="tablist" aria-label="Lok Adalat guide sections">
                {TAB_KEYS.map((key, index) => {
                  const selected = activeTab === key;
                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`la-tab-${key}`}
                      aria-selected={selected}
                      aria-controls={`la-panel-${key}`}
                      tabIndex={selected ? 0 : -1}
                      className={`la-tab${selected ? ' la-tab--active' : ''}`}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(event) => handleTabKeyDown(event, index)}
                    >
                      {copy.tabs[key]}
                    </button>
                  );
                })}
              </div>

              <div
                id={`la-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`la-tab-${activeTab}`}
                className="la-tabpanel"
              >
                {activeTab === 'route' && (
                  <section className="la-panel" aria-labelledby="la-route-heading">
                    <h2 id="la-route-heading">Identify Your Competent Authority &amp; Pathway</h2>

                    <div className="la-filters">
                      <div className="la-field">
                        <label htmlFor="la-jurisdiction">{copy.controls.jurisdiction}</label>
                        <select
                          id="la-jurisdiction"
                          value={jurisdictionId}
                          onChange={(e) => setJurisdictionId(e.target.value)}
                        >
                          {JURISDICTION_PROFILES.map((j) => (
                            <option key={j.id} value={j.id}>
                              {j.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="la-field">
                        <label htmlFor="la-tier">{copy.controls.tier}</label>
                        <select
                          id="la-tier"
                          value={tierId}
                          onChange={(e) => setTierId(e.target.value)}
                        >
                          {TIER_OPTIONS.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="la-field">
                        <label htmlFor="la-pathway">{copy.controls.pathway}</label>
                        <select
                          id="la-pathway"
                          value={pathwayId}
                          onChange={(e) => setPathwayId(e.target.value)}
                        >
                          {PATHWAY_OPTIONS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="la-field">
                        <label htmlFor="la-category">{copy.controls.matterCategory}</label>
                        <select
                          id="la-category"
                          value={matterCategoryId}
                          onChange={(e) => setMatterCategoryId(e.target.value)}
                        >
                          {MATTER_CATEGORIES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div
                      className={`la-result-card${
                        routing.isStatutorilyBarred ? ' la-result-card--barred' : ''
                      }`}
                    >
                      <p className="la-eyebrow-sm">Recommended Forum / Authority</p>
                      <h3>{routing.competentAuthority}</h3>
                      <p>{routing.routingBasis}</p>
                      <p>
                        <strong>Statutory basis:</strong> {routing.pathway.statuteRef} ·{' '}
                        <strong>Matter note:</strong> {routing.category.statutoryNote}
                      </p>
                      <p>
                        <strong>State/local variation:</strong>{' '}
                        {routing.jurisdiction.localDifferenceNote}
                      </p>
                      <p>
                        <strong>Court-fee refund note:</strong>{' '}
                        {routing.jurisdiction.courtFeeRefundNote}
                      </p>
                    </div>

                    {routing.warnings.length > 0 && (
                      <div
                        className={`la-callout ${
                          routing.isStatutorilyBarred ? 'la-callout--danger' : 'la-callout--warn'
                        }`}
                        role="alert"
                      >
                        <strong>Important Notices:</strong>
                        <ul>
                          {routing.warnings.map((w) => (
                            <li key={w}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <ProvenanceBox
                      source={routing.primarySource}
                      status={routing.sourceStatus}
                      copy={copy}
                    />
                  </section>
                )}

                {activeTab === 'docs' && (
                  <DocumentPrepPanel
                    checklist={docChecklist}
                    onToggleDoc={toggleDoc}
                    copy={copy}
                  />
                )}

                {activeTab === 'postAward' && (
                  <PostAwardRecordPanel
                    checklist={postAwardChecklist}
                    onTogglePostAward={togglePostAward}
                    awardDate={awardDate}
                    onAwardDateChange={setAwardDate}
                    milestonesResult={milestonesResult}
                    copy={copy}
                  />
                )}

                {activeTab === 'stages' && <StagesAndStatusPanel />}

                {activeTab === 'escalation' && <EscalationPanel routing={routing} />}

                {activeTab === 'sources' && <SourcesPanel copy={copy} />}

                {activeTab === 'correction' && <CorrectionReportPanel />}

                {activeTab === 'glossary' && <GlossaryPanel />}
              </div>

              <section className="la-panel la-draft-panel" aria-labelledby="la-draft-heading">
                <h2 id="la-draft-heading">{copy.draft.heading}</h2>
                <p className="la-callout la-callout--info">
                  <strong>{copy.privacyWarningTitle}:</strong> {GUIDE_META.dataMinimizationNotice}
                </p>

                <div className="la-field">
                  <label htmlFor="la-authority-note">{copy.draft.authorityNoteLabel}</label>
                  <input
                    id="la-authority-note"
                    type="text"
                    value={authorityNote}
                    onChange={(e) => setAuthorityNote(e.target.value)}
                    placeholder={copy.draft.authorityNotePlaceholder}
                  />
                </div>

                <div className="la-field">
                  <label htmlFor="la-notes">{copy.draft.notesLabel}</label>
                  <textarea
                    id="la-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={copy.draft.notesPlaceholder}
                  />
                </div>

                {privacyCheck.hasSensitive && (
                  <p className="la-callout la-callout--danger" role="alert">
                    Sensitive data detected ({privacyCheck.categories.join(', ')}). It will be
                    automatically redacted before local saving or exporting. Please remove it.
                  </p>
                )}

                <label className="la-check-label la-inline-check">
                  <input
                    type="checkbox"
                    checked={consentGiven}
                    onChange={(e) => handleConsentChange(e.target.checked)}
                  />
                  <span>{copy.draft.consentLabel}</span>
                </label>

                <div className="la-actions">
                  <button
                    type="button"
                    className="la-btn la-btn--primary"
                    onClick={handleSaveDraft}
                  >
                    {copy.draft.saveButton}
                  </button>
                  <button type="button" className="la-btn" onClick={handleClearDraft}>
                    {copy.draft.clearButton}
                  </button>
                  <button type="button" className="la-btn" onClick={handleExportTxt}>
                    {copy.draft.exportTxt}
                  </button>
                  <button type="button" className="la-btn" onClick={handleExportJson}>
                    {copy.draft.exportJson}
                  </button>
                </div>

                {saveMessage && (
                  <p className="la-muted" role="status" aria-live="polite">
                    {saveMessage}
                  </p>
                )}
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
