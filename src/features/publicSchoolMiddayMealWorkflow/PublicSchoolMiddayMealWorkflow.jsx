/**
 * @file PublicSchoolMiddayMealWorkflow.jsx
 * @description Responsive, keyboard-accessible, jurisdiction-aware civic workflow
 * for Public School Midday Meal Quality and Grievance Reporting (#7330).
 *
 * Independent informational guide — NOT affiliated with any government authority,
 * NO live meal status feed, ZERO child-identity collection or file uploads.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  CONCERN_PATHWAYS,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  SCHOOL_TYPES,
  WORKFLOW_META,
} from './catalog.js';
import {
  buildAdaptiveChecklist,
  buildExportJson,
  buildExportText,
  inspectDraftPrivacy,
  resolveWorkflowRoute,
} from './engine.js';
import {
  ChildSafetyPanel,
  CorrectionReportPanel,
  EvidenceChecklistPanel,
  FollowUpRoadmap,
  GlossaryPanel,
  OversightTiersGrid,
  RoutingWarnings,
  SourcesExplorerPanel,
  StatusBadge,
} from './GuidePanels.jsx';
import { maskReferenceCode, safeHttpUrl } from './privacy.js';
import { validateDraftInput } from './schema.js';
import { clearWorkflowState, loadWorkflowState, saveWorkflowState } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'checklist',
  'followUp',
  'sources',
  'safety',
  'glossary',
  'correction',
];

const DEFAULT_DRAFT = {
  stateId: 'delhi',
  districtLabel: '',
  schoolType: 'government',
  concernId: 'meal_quality',
  observedDate: WORKFLOW_META.referenceDate,
  mealSession: 'Midday Meal (Noon)',
  suspectedIllness: false,
  retaliationConcern: false,
  referenceCode: '',
  summary: '',
  checkedIds: [],
};

function downloadFile(filename, content, mimeType) {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export default function PublicSchoolMiddayMealWorkflow({
  initialLoadState = 'ready',
  referenceDate = WORKFLOW_META.referenceDate,
}) {
  const [language, setLanguage] = useState('en');
  const [viewState, setViewState] = useState(initialLoadState);
  const [activeTab, setActiveTab] = useState('route');
  const [draft, setDraft] = useState(() => ({
    ...DEFAULT_DRAFT,
    observedDate: referenceDate,
  }));
  const [consent, setConsent] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const tabRefs = useRef([]);

  useEffect(() => {
    const stored = loadWorkflowState();
    if (stored && stored.consent) {
      setConsent(true);
      setDraft((prev) => ({
        ...prev,
        ...stored.draft,
        referenceCode: stored.draft.maskedReference || '',
      }));
      setStatusMessage('Loaded your previously consented redacted local draft.');
    }
  }, []);

  const copy = useMemo(() => getCopy(language), [language]);

  const route = useMemo(
    () =>
      resolveWorkflowRoute({
        stateId: draft.stateId,
        schoolType: draft.schoolType,
        concernId: draft.concernId,
        suspectedIllness: draft.suspectedIllness,
        retaliationConcern: draft.retaliationConcern,
        referenceDate,
      }),
    [
      draft.stateId,
      draft.schoolType,
      draft.concernId,
      draft.suspectedIllness,
      draft.retaliationConcern,
      referenceDate,
    ],
  );

  const checklistItems = useMemo(
    () => buildAdaptiveChecklist(draft.concernId),
    [draft.concernId],
  );

  const privacyScan = useMemo(
    () => inspectDraftPrivacy(draft.summary, draft.districtLabel),
    [draft.summary, draft.districtLabel],
  );

  const maskedPreview = useMemo(
    () => maskReferenceCode(draft.referenceCode),
    [draft.referenceCode],
  );

  const updateField = (field, value) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setFormErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleToggleChecklist = (id) => {
    setDraft((prev) => {
      const exists = prev.checkedIds.includes(id);
      return {
        ...prev,
        checkedIds: exists
          ? prev.checkedIds.filter((item) => item !== id)
          : [...prev.checkedIds, id],
      };
    });
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIdx = 0;
    if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIdx]);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleSaveDraft = () => {
    const validation = validateDraftInput(draft, referenceDate);
    if (!validation.valid) {
      setFormErrors(validation.errors);
      setErrorMessage('Fix highlighted validation issues before saving.');
      setStatusMessage('');
      return;
    }
    setFormErrors({});
    const res = saveWorkflowState({ consent, draft });
    if (!res.ok) {
      setErrorMessage(res.error || 'Unable to save draft.');
      setStatusMessage('');
      return;
    }
    setErrorMessage(res.error || '');
    setStatusMessage(
      res.persistedTo === 'localStorage'
        ? 'Redacted draft saved locally on this device (raw identifiers stripped).'
        : 'Redacted draft saved temporarily in memory for this session.',
    );
  };

  const handleClearDraft = () => {
    clearWorkflowState();
    setConsent(false);
    setDraft({ ...DEFAULT_DRAFT, observedDate: referenceDate });
    setFormErrors({});
    setErrorMessage('');
    setStatusMessage('Local draft cleared and storage consent withdrawn.');
  };

  const handleExport = (format) => {
    const validation = validateDraftInput(draft, referenceDate);
    if (!validation.valid) {
      setFormErrors(validation.errors);
      setErrorMessage('Fix validation issues before exporting.');
      return;
    }
    const content =
      format === 'json'
        ? buildExportJson({ draft, route, referenceDate })
        : buildExportText({ draft, route, referenceDate });
    const ok = downloadFile(
      format === 'json'
        ? 'midday-meal-workflow-redacted.json'
        : 'midday-meal-workflow-redacted.txt',
      content,
      format === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8',
    );
    if (ok) {
      setErrorMessage('');
      setStatusMessage(`Downloaded redacted ${format.toUpperCase()} summary.`);
    } else {
      setErrorMessage('Download was blocked in this browser environment.');
    }
  };

  const handleCopySummary = async () => {
    const text = buildExportText({ draft, route, referenceDate });
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setStatusMessage('Redacted summary copied to clipboard.');
        setErrorMessage('');
      } else {
        setErrorMessage('Clipboard access is unavailable; use the download button instead.');
      }
    } catch {
      setErrorMessage('Could not copy automatically; use the download button instead.');
    }
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setViewState('ready');
    setStatusMessage('Workflow restored from bundled official references.');
  };

  return (
    <div className="psmm-shell" lang={language}>
      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="success"
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Midday Meal Workflow' },
        ]}
      >
        <div className="psmm-toolbar">
          <div className="psmm-field psmm-field--inline">
            <label htmlFor="psmm-lang">{copy.languageLabel}</label>
            <select
              id="psmm-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </div>
          <span className="psmm-pill">
            Ref date: {referenceDate} · {route.jurisdiction.state}
          </span>
        </div>
      </StandardPageHeader>

      <div className="psmm-alert psmm-alert--scope" role="note">
        <strong>Independent guide:</strong> {copy.independentBanner}
      </div>

      <div className="psmm-alert psmm-alert--emergency" role="note">
        <strong>{copy.emergencyTitle}</strong> {copy.emergencyBody}
      </div>

      {viewState === 'loading' && (
        <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
      )}

      {viewState === 'error' && (
        <ErrorState
          title={copy.errorTitle}
          message={copy.errorMessage}
          errorCode="WORKFLOW_VIEW_ERROR"
          onRetry={handleRetry}
          retryLabel={copy.retryLabel}
          retryCount={retryCount}
        />
      )}

      {viewState === 'empty' && (
        <EmptyState
          title={copy.emptyTitle}
          message={copy.emptyMessage}
          actionLabel={copy.emptyAction}
          onAction={handleRetry}
        />
      )}

      {viewState === 'ready' && (
        <>
          <section className="psmm-panel" aria-labelledby="psmm-controls-heading">
            <h2 id="psmm-controls-heading">{copy.controlsTitle}</h2>
            <div className="psmm-controls-grid">
              <div className="psmm-field">
                <label htmlFor="psmm-state">{copy.stateLabel}</label>
                <select
                  id="psmm-state"
                  value={draft.stateId}
                  onChange={(e) => updateField('stateId', e.target.value)}
                >
                  {JURISDICTION_PROFILES.map((j) => (
                    <option key={j.id} value={j.id}>{j.state}</option>
                  ))}
                </select>
                {formErrors.stateId && <p className="psmm-error" role="alert">{formErrors.stateId}</p>}
              </div>

              <div className="psmm-field">
                <label htmlFor="psmm-school-type">{copy.schoolTypeLabel}</label>
                <select
                  id="psmm-school-type"
                  value={draft.schoolType}
                  onChange={(e) => updateField('schoolType', e.target.value)}
                >
                  {SCHOOL_TYPES.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
                {formErrors.schoolType && <p className="psmm-error" role="alert">{formErrors.schoolType}</p>}
              </div>

              <div className="psmm-field">
                <label htmlFor="psmm-concern">{copy.concernLabel}</label>
                <select
                  id="psmm-concern"
                  value={draft.concernId}
                  onChange={(e) => updateField('concernId', e.target.value)}
                >
                  {CONCERN_PATHWAYS.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
                {formErrors.concernId && <p className="psmm-error" role="alert">{formErrors.concernId}</p>}
              </div>
            </div>

            <div className="psmm-toggle-row">
              <label className="psmm-checkbox" htmlFor="psmm-illness">
                <input
                  id="psmm-illness"
                  type="checkbox"
                  checked={draft.suspectedIllness}
                  onChange={(e) => updateField('suspectedIllness', e.target.checked)}
                />
                <span>{copy.suspectedIllnessLabel}</span>
              </label>

              <label className="psmm-checkbox" htmlFor="psmm-retaliation">
                <input
                  id="psmm-retaliation"
                  type="checkbox"
                  checked={draft.retaliationConcern}
                  onChange={(e) => updateField('retaliationConcern', e.target.checked)}
                />
                <span>{copy.retaliationConcernLabel}</span>
              </label>
            </div>
          </section>

          <div
            className="psmm-tablist"
            role="tablist"
            aria-label="Midday meal workflow sections"
          >
            {TAB_KEYS.map((key, idx) => {
              const selected = activeTab === key;
              return (
                <button
                  key={key}
                  ref={(el) => { tabRefs.current[idx] = el; }}
                  id={`psmm-tab-${key}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`psmm-tabpanel-${key}`}
                  tabIndex={selected ? 0 : -1}
                  className={`psmm-tab${selected ? ' is-active' : ''}`}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {copy.tabs[key]}
                </button>
              );
            })}
          </div>

          <div
            id={`psmm-tabpanel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`psmm-tab-${activeTab}`}
            className="psmm-panel psmm-tabpanel"
          >
            {activeTab === 'route' && (
              <section aria-labelledby="psmm-route-heading">
                <div className="psmm-section-head">
                  <h2 id="psmm-route-heading">{copy.routeSummaryTitle}</h2>
                  <StatusBadge status={route.jurisdiction.portalStatus} />
                </div>

                <RoutingWarnings warnings={route.warnings} />

                <div className="psmm-summary-box">
                  <p><strong>Scheme:</strong> {route.jurisdiction.schemeName}</p>
                  <p><strong>{copy.authorityChainLabel}:</strong> {route.jurisdiction.authorityChain}</p>
                  <p><strong>{copy.feeLabel}:</strong> {route.feeGuidance}</p>
                  <p><strong>{copy.timelineLabel}:</strong> {route.timelineGuidance}</p>
                  <p><strong>Jurisdiction last verified:</strong> {route.jurisdiction.lastVerifiedAt}</p>
                  <p className="psmm-muted">
                    <strong>[UNAVAILABLE] Live status:</strong> {copy.noLiveDataNote}
                  </p>
                </div>

                <h3>School, local, state, and central oversight tiers</h3>
                <OversightTiersGrid tiers={route.tiers} sources={OFFICIAL_SOURCES.map((s) => ({
                  ...s,
                  evaluation: route.linkedSources.find((l) => l.id === s.id)?.evaluation,
                }))} />

                <h3>{copy.sourcesLinkedLabel}</h3>
                <div className="psmm-grid">
                  {route.linkedSources.map((src) => {
                    const href = safeHttpUrl(src.url);
                    return (
                      <article key={src.id} className="psmm-card">
                        <div className="psmm-card__header">
                          <h4 className="psmm-card__title">{src.title}</h4>
                          <StatusBadge status={src.evaluation.status} />
                        </div>
                        <p className="psmm-card__meta">
                          {src.authority} · {src.jurisdiction} · verified {src.lastVerifiedAt}
                        </p>
                        <p>{src.coversRule}</p>
                        <p className="psmm-muted">{src.limitation}</p>
                        {href && (
                          <a className="psmm-link" href={href} target="_blank" rel="noopener noreferrer">
                            Visit official source (leaves Civic Help Setu)
                          </a>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {activeTab === 'checklist' && (
              <EvidenceChecklistPanel
                items={checklistItems}
                checkedIds={draft.checkedIds}
                onToggle={handleToggleChecklist}
              />
            )}

            {activeTab === 'followUp' && (
              <section aria-labelledby="psmm-followup-heading">
                <h2 id="psmm-followup-heading">Follow-up steps &amp; privacy-safe local draft</h2>
                <FollowUpRoadmap />

                <div className="psmm-divider" />

                <h3>Prepare a redacted summary (never submitted here)</h3>
                <div className="psmm-controls-grid">
                  <div className="psmm-field">
                    <label htmlFor="psmm-district">District / Block (optional, no child IDs)</label>
                    <input
                      id="psmm-district"
                      type="text"
                      value={draft.districtLabel}
                      onChange={(e) => updateField('districtLabel', e.target.value)}
                      placeholder="e.g., East District, Block B"
                    />
                  </div>
                  <div className="psmm-field">
                    <label htmlFor="psmm-date">Observed date (YYYY-MM-DD)</label>
                    <input
                      id="psmm-date"
                      type="date"
                      value={draft.observedDate}
                      max={referenceDate}
                      onChange={(e) => updateField('observedDate', e.target.value)}
                      aria-invalid={Boolean(formErrors.observedDate)}
                    />
                    {formErrors.observedDate && (
                      <p className="psmm-error" role="alert">{formErrors.observedDate}</p>
                    )}
                  </div>
                  <div className="psmm-field">
                    <label htmlFor="psmm-ref">Existing grievance ref (stored masked only)</label>
                    <input
                      id="psmm-ref"
                      type="text"
                      value={draft.referenceCode}
                      onChange={(e) => updateField('referenceCode', e.target.value)}
                      placeholder="e.g., PGMS-2026-8472"
                    />
                    {maskedPreview && (
                      <small className="psmm-muted">Masked preview saved: {maskedPreview}</small>
                    )}
                  </div>
                </div>

                <div className="psmm-field">
                  <label htmlFor="psmm-summary">
                    Objective observation note (do NOT enter student names, roll numbers, phone numbers, or Aadhaar)
                  </label>
                  <textarea
                    id="psmm-summary"
                    rows={4}
                    value={draft.summary}
                    onChange={(e) => updateField('summary', e.target.value)}
                    placeholder="Example: On a scheduled Tuesday, drinking water near the serving area had no soap; SMC informed on the same week."
                    aria-invalid={Boolean(formErrors.summary)}
                  />
                  {formErrors.summary && (
                    <p className="psmm-error" role="alert">{formErrors.summary}</p>
                  )}
                </div>

                {privacyScan.hasSensitive && (
                  <div className="psmm-alert psmm-alert--partial" role="alert">
                    <strong>Automatic child-identity redaction active:</strong> Detected{' '}
                    {privacyScan.findings.join(', ')}. These values will be redacted before local save or export.
                  </div>
                )}

                <label className="psmm-checkbox psmm-consent" htmlFor="psmm-consent">
                  <input
                    id="psmm-consent"
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  <span>{copy.saveConsentLabel}</span>
                </label>

                <div className="psmm-actions">
                  <button
                    type="button"
                    className="psmm-btn psmm-btn--primary"
                    onClick={handleSaveDraft}
                    disabled={!consent}
                  >
                    {copy.saveDraftBtn}
                  </button>
                  <button
                    type="button"
                    className="psmm-btn"
                    onClick={() => handleExport('txt')}
                  >
                    {copy.exportTxtBtn}
                  </button>
                  <button
                    type="button"
                    className="psmm-btn"
                    onClick={() => handleExport('json')}
                  >
                    {copy.exportJsonBtn}
                  </button>
                  <button
                    type="button"
                    className="psmm-btn"
                    onClick={handleCopySummary}
                  >
                    {copy.copySummaryBtn}
                  </button>
                  <button
                    type="button"
                    className="psmm-btn"
                    onClick={() => window.print()}
                  >
                    {copy.printBtn}
                  </button>
                  <button
                    type="button"
                    className="psmm-btn psmm-btn--ghost"
                    onClick={handleClearDraft}
                  >
                    {copy.clearDraftBtn}
                  </button>
                </div>

                {errorMessage && (
                  <div className="psmm-alert psmm-alert--emergency" role="alert">
                    {errorMessage}
                  </div>
                )}
                {statusMessage && (
                  <div className="psmm-alert psmm-alert--success" role="status" aria-live="polite">
                    {statusMessage}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'sources' && (
              <SourcesExplorerPanel
                referenceDate={referenceDate}
                emptyTitle={copy.emptyTitle}
                emptyMessage={copy.emptyMessage}
                emptyAction={copy.emptyAction}
              />
            )}

            {activeTab === 'safety' && <ChildSafetyPanel />}
            {activeTab === 'glossary' && <GlossaryPanel />}
            {activeTab === 'correction' && <CorrectionReportPanel />}
          </div>
        </>
      )}

      <footer className="psmm-footer">
        <p>{WORKFLOW_META.disclaimer}</p>
        <p className="psmm-muted">
          Catalog version {WORKFLOW_META.catalogVersion} · Reference date {referenceDate} · Issue #{WORKFLOW_META.issueNumber}
        </p>
      </footer>
    </div>
  );
}
