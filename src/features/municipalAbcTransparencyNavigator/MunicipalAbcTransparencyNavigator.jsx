/**
 * @file MunicipalAbcTransparencyNavigator.jsx
 * @description Responsive, accessible, jurisdiction-aware civic-service workflow
 * for the Municipal Animal Birth Control Programme Transparency Navigator (#7328).
 * Information and navigation aid only — never transmits user data or directs
 * untrained animal handling.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  AUTHORITY_TIERS,
  CONCERN_CATEGORIES,
  GUIDE_META,
  JURISDICTION_PROFILES,
  PATHWAY_OPTIONS,
} from './catalog.js';
import {
  buildEvidenceChecklist,
  buildExportJson,
  buildExportText,
  resolveAbcRouting,
  validateDraftPrivacy,
} from './engine.js';
import {
  CorrectionReportPanel,
  EscalationPanel,
  EvidenceChecklistPanel,
  ExternalOfficialLink,
  FollowUpAndStatusPanel,
  GlossaryPanel,
  OversightStagesPanel,
  ProvenanceBox,
  SourcesPanel,
} from './NavigatorPanels.jsx';
import { clearNavigatorState, loadNavigatorState, saveNavigatorState } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'checklist',
  'oversight',
  'followup',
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

export default function MunicipalAbcTransparencyNavigator({ initialViewState = 'ready' }) {
  const savedInitial = useMemo(() => loadNavigatorState(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('route');
  const [viewState, setViewState] = useState(initialViewState);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  const [jurisdictionId, setJurisdictionId] = useState(
    savedInitial?.jurisdictionId || 'national_central'
  );
  const [tierId, setTierId] = useState(savedInitial?.tierId || 'local_body');
  const [pathwayId, setPathwayId] = useState(
    savedInitial?.pathwayId || 'verify_authorised_programme'
  );
  const [concernId, setConcernId] = useState(savedInitial?.concernId || 'missed_coverage');
  const [filingDate, setFilingDate] = useState(savedInitial?.filingDate || '');
  const [checkedIds, setCheckedIds] = useState(savedInitial?.checkedIds || []);

  const [consentGiven, setConsentGiven] = useState(savedInitial?.consentGiven === true);
  const [notes, setNotes] = useState(savedInitial?.notes || '');
  const [authorityNote, setAuthorityNote] = useState(savedInitial?.authorityNote || '');
  const [feedback, setFeedback] = useState(null);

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
      resolveAbcRouting({
        jurisdictionId,
        tierId,
        pathwayId,
        concernId,
      }),
    [jurisdictionId, tierId, pathwayId, concernId]
  );

  const checklist = useMemo(
    () => buildEvidenceChecklist(pathwayId, concernId),
    [pathwayId, concernId]
  );

  const privacyCheck = useMemo(
    () => validateDraftPrivacy({ notes, authorityNote }),
    [notes, authorityNote]
  );

  const handleToggleChecklist = (id) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleTabKeyDown = (event, index) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = (index + 1) % TAB_KEYS.length;
      setActiveTab(TAB_KEYS[next]);
      tabRefs.current[next]?.focus();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
      setActiveTab(TAB_KEYS[prev]);
      tabRefs.current[prev]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveTab(TAB_KEYS[0]);
      tabRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      const last = TAB_KEYS.length - 1;
      setActiveTab(TAB_KEYS[last]);
      tabRefs.current[last]?.focus();
    }
  };

  const handleSaveDraft = () => {
    if (!consentGiven) {
      setFeedback({ type: 'error', text: copy.consentRequiredError });
      return;
    }
    const result = saveNavigatorState(
      {
        jurisdictionId,
        tierId,
        pathwayId,
        concernId,
        filingDate,
        checkedIds,
        notes,
        authorityNote,
      },
      { consentGiven: true }
    );
    if (result.saved) {
      const redactedMsg =
        result.redactedFields.length > 0
          ? ` Redacted sensitive fields: ${result.redactedFields.join(', ')}.`
          : '';
      setFeedback({
        type: 'success',
        text: `${copy.successSaved} (${result.storageMode})${redactedMsg}`,
      });
    } else {
      setFeedback({ type: 'error', text: copy.consentRequiredError });
    }
  };

  const handleClearDraft = () => {
    clearNavigatorState();
    setConsentGiven(false);
    setNotes('');
    setAuthorityNote('');
    setFilingDate('');
    setCheckedIds([]);
    setFeedback({ type: 'success', text: copy.successCleared });
  };

  const handleExportTxt = () => {
    const content = buildExportText({
      routing,
      checkedIds,
      checklist,
      notes,
      authorityNote,
      filingDate,
    });
    downloadTextFile('abc-transparency-summary.txt', content, 'text/plain;charset=utf-8');
    setFeedback({ type: 'success', text: 'Redacted .txt summary prepared locally.' });
  };

  const handleExportJson = () => {
    const content = buildExportJson({
      routing,
      checkedIds,
      checklist,
      notes,
      authorityNote,
      filingDate,
    });
    downloadTextFile('abc-transparency-summary.json', content, 'application/json;charset=utf-8');
    setFeedback({ type: 'success', text: 'Redacted .json summary prepared locally.' });
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const tabLabelMap = new Map([
    ['route', copy.tabs.route],
    ['checklist', copy.tabs.checklist],
    ['oversight', copy.tabs.oversight],
    ['followup', copy.tabs.followup],
    ['escalation', copy.tabs.escalation],
    ['sources', copy.tabs.sources],
    ['correction', copy.tabs.correction],
    ['glossary', copy.tabs.glossary],
  ]);

  return (
    <main className="abc-nav-shell" aria-label={copy.title}>
      <StandardPageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        subtitle={copy.subtitle}
        badgeText={copy.badge}
        badgeType="warning"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'ABC Transparency Navigator' },
        ]}
      >
        <div className="abc-nav-toolbar">
          <div className="abc-nav-inline-control">
            <label htmlFor="abc-lang-select">{copy.languageLabel}</label>
            <select
              id="abc-lang-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </div>
          <div className="abc-nav-inline-control">
            <label htmlFor="abc-view-state">{copy.demoStateLabel}</label>
            <select
              id="abc-view-state"
              value={viewState}
              onChange={(e) => setViewState(e.target.value)}
            >
              <option value="ready">Ready (Live Catalog)</option>
              <option value="loading">Preview Loading</option>
              <option value="empty">Preview Empty</option>
              <option value="error">Preview Error</option>
            </select>
          </div>
        </div>
      </StandardPageHeader>

      {!isOnline && (
        <div className="abc-nav-alert abc-nav-alert--offline" role="status" aria-live="polite">
          {copy.offlineBanner}
        </div>
      )}

      <aside className="abc-nav-disclaimer" aria-label="Independent platform disclaimer">
        <p>
          <strong>Independent Platform Notice:</strong> {GUIDE_META.disclaimer}
        </p>
        <p className="abc-nav-small">
          Catalog Reference Date: <strong>{GUIDE_META.referenceDate}</strong> · Automatic staleness threshold: <strong>{GUIDE_META.staleThresholdDays} days</strong>
        </p>
      </aside>

      <aside className="abc-nav-safety" role="region" aria-label={copy.safetyHeading}>
        <h2>{copy.safetyHeading}</h2>
        <p>{GUIDE_META.safetyNotice}</p>
      </aside>

      {viewState === 'loading' && (
        <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
      )}

      {viewState === 'empty' && (
        <EmptyState
          title={copy.emptyTitle}
          message={copy.emptyMessage}
          actionLabel={copy.retryLabel}
          onAction={() => setViewState('ready')}
        />
      )}

      {viewState === 'error' && (
        <ErrorState
          title={copy.errorTitle}
          message={copy.errorMessage}
          errorCode="LOCAL_VIEW_RESET"
          retryLabel={copy.retryLabel}
          onRetry={() => setViewState('ready')}
        />
      )}

      {viewState === 'ready' && (
        <>
          <div className="abc-nav-tablist" role="tablist" aria-label="ABC navigator sections">
            {TAB_KEYS.map((key, idx) => {
              const selected = activeTab === key;
              return (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`abc-tab-${key}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`abc-panel-${key}`}
                  tabIndex={selected ? 0 : -1}
                  className={`abc-nav-tab${selected ? ' is-active' : ''}`}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {tabLabelMap.get(key)}
                </button>
              );
            })}
          </div>

          <div
            id={`abc-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`abc-tab-${activeTab}`}
            className="abc-nav-panel"
          >
            {activeTab === 'route' && (
              <div className="abc-nav-stack">
                <section className="abc-nav-card" aria-labelledby="abc-routing-heading">
                  <h2 id="abc-routing-heading">{copy.routingHeading}</h2>
                  <p className="abc-nav-muted">{copy.routingIntro}</p>

                  <div className="abc-nav-grid-2">
                    <div className="abc-nav-field">
                      <label htmlFor="abc-jurisdiction">{copy.jurisdictionLabel}</label>
                      <select
                        id="abc-jurisdiction"
                        value={jurisdictionId}
                        onChange={(e) => setJurisdictionId(e.target.value)}
                      >
                        {JURISDICTION_PROFILES.map((j) => (
                          <option key={j.id} value={j.id}>{j.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="abc-nav-field">
                      <label htmlFor="abc-tier">{copy.tierLabel}</label>
                      <select
                        id="abc-tier"
                        value={tierId}
                        onChange={(e) => setTierId(e.target.value)}
                      >
                        {AUTHORITY_TIERS.map((t) => (
                          <option key={t.id} value={t.id}>{t.label}</option>
                        ))}
                      </select>
                    </div>

                    <div className="abc-nav-field">
                      <label htmlFor="abc-pathway">{copy.pathwayLabel}</label>
                      <select
                        id="abc-pathway"
                        value={pathwayId}
                        onChange={(e) => setPathwayId(e.target.value)}
                      >
                        {PATHWAY_OPTIONS.map((p) => (
                          <option key={p.id} value={p.id}>{p.label}</option>
                        ))}
                      </select>
                    </div>

                    <div className="abc-nav-field">
                      <label htmlFor="abc-concern">{copy.concernLabel}</label>
                      <select
                        id="abc-concern"
                        value={concernId}
                        onChange={(e) => setConcernId(e.target.value)}
                      >
                        {CONCERN_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>{c.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <p className="abc-nav-alert abc-nav-alert--info">{copy.noLiveNote}</p>

                  {routing.cautions.length > 0 && (
                    <div
                      className={`abc-nav-alert ${routing.isUrgentRedirect ? 'abc-nav-alert--error' : 'abc-nav-alert--warn'}`}
                      role={routing.isUrgentRedirect ? 'alert' : 'status'}
                      aria-live={routing.isUrgentRedirect ? 'assertive' : 'polite'}
                    >
                      <ul>
                        {routing.cautions.map((msg, idx) => (
                          <li key={idx}>{msg}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="abc-nav-grid-2">
                    <div className="abc-nav-subcard">
                      <h3>{copy.feeHeading}</h3>
                      <p>{routing.pathway.feeNote}</p>
                      <p className="abc-nav-small">
                        Source: <ExternalOfficialLink url={routing.pathway.feeSourceUrl} />
                      </p>
                    </div>
                    <div className="abc-nav-subcard">
                      <h3>{copy.deadlineHeading}</h3>
                      <p>{routing.pathway.deadlineNote}</p>
                      <p className="abc-nav-small">
                        Source: <ExternalOfficialLink url={routing.pathway.deadlineSourceUrl} />
                      </p>
                    </div>
                  </div>

                  <div className="abc-nav-subcard">
                    <h3>Jurisdiction Guidance & Role Summary</h3>
                    <p><strong>Selected Tier Role:</strong> {routing.tier.roleSummary}</p>
                    <p><strong>Coverage Note:</strong> {routing.jurisdiction.coverageNote}</p>
                    <p><strong>Grievance Routing Note:</strong> {routing.jurisdiction.grievanceNote}</p>
                  </div>

                  <ProvenanceBox title={copy.provenanceTitle} provenance={routing.provenance} />
                </section>

                <section className="abc-nav-card" aria-labelledby="abc-draft-heading">
                  <h2 id="abc-draft-heading">{copy.saveDraftHeading}</h2>
                  <div className="abc-nav-grid-2">
                    <div className="abc-nav-field">
                      <label htmlFor="abc-authority-note">{copy.authorityNoteLabel}</label>
                      <input
                        id="abc-authority-note"
                        type="text"
                        value={authorityNote}
                        onChange={(e) => setAuthorityNote(e.target.value)}
                        placeholder={copy.authorityNotePlaceholder}
                      />
                    </div>
                    <div className="abc-nav-field">
                      <label htmlFor="abc-notes">{copy.notesLabel}</label>
                      <textarea
                        id="abc-notes"
                        rows={3}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={copy.notesPlaceholder}
                      />
                    </div>
                  </div>

                  {privacyCheck.hasSensitive && (
                    <div className="abc-nav-alert abc-nav-alert--warn" role="alert">
                      {copy.sensitiveWarningPrefix}:{' '}
                      {privacyCheck.hits.map((h) => `${h.field} (${h.categories.join(', ')})`).join('; ')}.
                      Values will be redacted before local save or export.
                    </div>
                  )}

                  <label className="abc-nav-checkbox-inline">
                    <input
                      type="checkbox"
                      checked={consentGiven}
                      onChange={(e) => setConsentGiven(e.target.checked)}
                    />
                    <span>{copy.consentLabel}</span>
                  </label>

                  <div className="abc-nav-actions">
                    <button type="button" className="abc-nav-btn abc-nav-btn--primary" onClick={handleSaveDraft}>
                      {copy.saveBtn}
                    </button>
                    <button type="button" className="abc-nav-btn" onClick={handleClearDraft}>
                      {copy.clearBtn}
                    </button>
                    <button type="button" className="abc-nav-btn" onClick={handleExportTxt}>
                      {copy.exportTxtBtn}
                    </button>
                    <button type="button" className="abc-nav-btn" onClick={handleExportJson}>
                      {copy.exportJsonBtn}
                    </button>
                    <button type="button" className="abc-nav-btn" onClick={handlePrint}>
                      {copy.printBtn}
                    </button>
                  </div>

                  {feedback && (
                    <div
                      className={`abc-nav-alert ${feedback.type === 'error' ? 'abc-nav-alert--error' : 'abc-nav-alert--success'}`}
                      role={feedback.type === 'error' ? 'alert' : 'status'}
                      aria-live="polite"
                    >
                      {feedback.text}
                    </div>
                  )}
                </section>
              </div>
            )}

            {activeTab === 'checklist' && (
              <EvidenceChecklistPanel
                checklist={checklist}
                checkedIds={checkedIds}
                onToggle={handleToggleChecklist}
                pathwayLabel={routing.pathway.label}
              />
            )}

            {activeTab === 'oversight' && <OversightStagesPanel />}

            {activeTab === 'followup' && (
              <FollowUpAndStatusPanel
                filingDate={filingDate}
                onFilingDateChange={setFilingDate}
                copy={copy}
              />
            )}

            {activeTab === 'escalation' && <EscalationPanel />}

            {activeTab === 'sources' && (
              <SourcesPanel emptyTitle={copy.emptyTitle} emptyMessage={copy.emptyMessage} />
            )}

            {activeTab === 'correction' && <CorrectionReportPanel />}

            {activeTab === 'glossary' && <GlossaryPanel />}
          </div>
        </>
      )}
    </main>
  );
}
