/**
 * Disability Certificate and UDID Cross-State Service Navigator (#7271)
 *
 * Accessible, keyboard-navigable, offline-first civic guide distinguishing central statutory
 * rules (RPwD Act 2016, 2024 Amendment Rules, S.O. 1338(E)) from state medical-board procedures.
 */

import { useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  CARD_STATUSES,
  GUIDE_META,
  JOURNEYS,
  PERCENTAGE_BANDS,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildPreparationSummary,
  exportChecklistCsv,
  exportChecklistJson,
  routeJurisdiction,
} from './engine.js';
import {
  AppealsEscalationPanel,
  CentralVsStatePanel,
  DocumentVariantsPanel,
  GapReportPanel,
  GlossaryPanel,
  RouteChecklistPanel,
  SourcesProvenancePanel,
} from './NavigatorPanels.jsx';
import { validateNavigatorInput } from './schema.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import { TRANSLATIONS } from './translations.js';
import './workspace.css';

const DEFAULT_FORM = {
  journey: 'cross_state_move',
  originStateCode: 'MH',
  destinationStateCode: 'KA',
  cardStatus: 'udid_permanent',
  disabilityScope: 'unsure',
  percentageBand: 'unknown',
  rejectionDate: '',
  isMinor: false,
  hasLegacyCert: false,
};

const TAB_KEYS = ['route', 'documents', 'portability', 'appeals', 'sources', 'report', 'glossary'];

function downloadTextFile(filename, content, mimeType) {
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

export default function DisabilityUdidNavigator() {
  const initialSaved = useMemo(() => loadNavigatorState(), []);
  const [lang, setLang] = useState('en');
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  const [form, setForm] = useState(() => ({
    ...DEFAULT_FORM,
    ...(initialSaved
      ? {
          journey: initialSaved.journey || DEFAULT_FORM.journey,
          originStateCode: initialSaved.originStateCode || DEFAULT_FORM.originStateCode,
          destinationStateCode:
            initialSaved.destinationStateCode || DEFAULT_FORM.destinationStateCode,
          cardStatus: initialSaved.cardStatus || DEFAULT_FORM.cardStatus,
          disabilityScope: initialSaved.disabilityScope || DEFAULT_FORM.disabilityScope,
          percentageBand: initialSaved.percentageBand || DEFAULT_FORM.percentageBand,
          rejectionDate: initialSaved.rejectionDate || '',
          isMinor: Boolean(initialSaved.isMinor),
          hasLegacyCert: Boolean(initialSaved.hasLegacyCert),
        }
      : {}),
  }));
  const [appliedForm, setAppliedForm] = useState(form);
  const [checkedItems, setCheckedItems] = useState(() => initialSaved?.checkedItems || {});
  const [formErrors, setFormErrors] = useState({});
  const [activeTab, setActiveTab] = useState('route');
  const [viewMode, setViewMode] = useState('normal'); // normal | loading | empty | error
  const [retryCount, setRetryCount] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusTone, setStatusTone] = useState('info'); // info | success | error
  const [summaryPreview, setSummaryPreview] = useState('');
  const tabRefs = useRef({});

  const result = useMemo(
    () => routeJurisdiction(appliedForm, GUIDE_META.referenceDate),
    [appliedForm],
  );

  const announce = (msg, tone = 'info') => {
    setStatusMessage(msg);
    setStatusTone(tone);
  };

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleApply = (event) => {
    event.preventDefault();
    const check = validateNavigatorInput(form);
    if (!check.valid) {
      setFormErrors(check.errors);
      announce('Please fix the highlighted fields before updating your route.', 'error');
      return;
    }
    setFormErrors({});
    setAppliedForm(form);
    setViewMode('normal');
    setSummaryPreview('');
    announce('Route and checklist updated based on your selected journey and state(s).', 'success');
  };

  const handleReset = () => {
    setForm(DEFAULT_FORM);
    setAppliedForm(DEFAULT_FORM);
    setCheckedItems({});
    setFormErrors({});
    setViewMode('normal');
    setSummaryPreview('');
    announce('Selections reset to default cross-state example.', 'info');
  };

  const handleToggleItem = (itemId) => {
    setCheckedItems((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  const handleSave = () => {
    const saved = saveNavigatorState({ ...appliedForm, checkedItems });
    if (saved.ok) {
      announce(
        saved.storage === 'localStorage'
          ? 'Non-sensitive checklist progress saved locally in this browser.'
          : 'Saved in session memory (browser storage unavailable).',
        'success',
      );
    } else {
      announce('Storage restricted — progress kept in session memory only.', 'error');
    }
  };

  const handleClearSaved = () => {
    clearNavigatorState();
    setCheckedItems({});
    announce('Cleared saved local data from this browser.', 'info');
  };

  const handleCopySummary = async () => {
    const text = buildPreparationSummary(result, checkedItems);
    setSummaryPreview(text);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        announce('Plain-text preparation summary copied to clipboard.', 'success');
      } else {
        announce('Summary prepared below — copy it manually.', 'info');
      }
    } catch {
      announce('Summary prepared below — clipboard access was denied.', 'info');
    }
  };

  const handleExportJson = () => {
    const ok = downloadTextFile(
      'udid-cross-state-checklist.json',
      exportChecklistJson(result, checkedItems),
      'application/json',
    );
    announce(ok ? 'Checklist exported as JSON.' : 'Unable to trigger download in this environment.', ok ? 'success' : 'error');
  };

  const handleExportCsv = () => {
    const ok = downloadTextFile(
      'udid-cross-state-checklist.csv',
      exportChecklistCsv(result, checkedItems),
      'text/csv;charset=utf-8',
    );
    announce(ok ? 'Checklist exported as CSV.' : 'Unable to trigger download in this environment.', ok ? 'success' : 'error');
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      const node = tabRefs.current[nextKey];
      if (node && typeof node.focus === 'function') node.focus();
    }
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setViewMode('normal');
    announce('Recovered view and restored verified offline reference data.', 'success');
  };

  return (
    <div className="dun-shell">
      <a className="dun-skip-link" href="#udid-nav-main">
        {t.skipLink}
      </a>

      <div className="dun-container">
        <StandardPageHeader
          eyebrow={t.eyebrow}
          title={t.title}
          subtitle={t.subtitle}
          badgeText={`Rule v${GUIDE_META.ruleVersion} • Verified ${GUIDE_META.referenceDate}`}
          badgeType="accent"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Disability & UDID Navigator' },
          ]}
        >
          <div className="dun-header-controls">
            <label className="dun-control-inline">
              <span>{t.languageLabel}</span>
              <select value={lang} onChange={(e) => setLang(e.target.value)}>
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </label>
            <label className="dun-control-inline">
              <span>{t.demoStatesLabel}</span>
              <select
                value={viewMode}
                onChange={(e) => {
                  setViewMode(e.target.value);
                  if (e.target.value === 'normal') setRetryCount(0);
                }}
              >
                <option value="normal">{t.previewNormal}</option>
                <option value="loading">{t.previewLoading}</option>
                <option value="empty">{t.previewEmpty}</option>
                <option value="error">{t.previewError}</option>
              </select>
            </label>
          </div>
        </StandardPageHeader>

        <aside className="dun-banner dun-banner--safeguard" role="note" aria-label="Safeguards and affiliation disclaimer">
          <strong>{t.safeguardTitle}:</strong> {t.safeguardBody}
        </aside>

        <main id="udid-nav-main" tabIndex={-1}>
          {/* Live status feedback region */}
          <div
            className={`dun-live ${statusMessage ? `dun-banner dun-banner--${statusTone}` : 'dun-sr-only'}`}
            role={statusTone === 'error' ? 'alert' : 'status'}
            aria-live={statusTone === 'error' ? 'assertive' : 'polite'}
          >
            {statusMessage}
          </div>

          {/* Routing wizard form */}
          <form className="dun-card dun-form" onSubmit={handleApply} noValidate aria-label="Service journey and state selector">
            <fieldset className="dun-fieldset">
              <legend>{t.formLegend}</legend>

              {Object.keys(formErrors).length > 0 && (
                <div className="dun-banner dun-banner--error" role="alert">
                  <strong>Please review these inputs:</strong>
                  <ul className="dun-list">
                    {Object.values(formErrors).map((msg, i) => (
                      <li key={i}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="dun-grid-2">
                <div className="dun-field">
                  <label htmlFor="dun-journey">{t.journeyLabel}</label>
                  <select
                    id="dun-journey"
                    value={form.journey}
                    onChange={(e) => handleFieldChange('journey', e.target.value)}
                    aria-invalid={Boolean(formErrors.journey)}
                  >
                    {JOURNEYS.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="dun-field">
                  <label htmlFor="dun-card-status">{t.cardStatusLabel}</label>
                  <select
                    id="dun-card-status"
                    value={form.cardStatus}
                    onChange={(e) => handleFieldChange('cardStatus', e.target.value)}
                  >
                    {CARD_STATUSES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="dun-field">
                  <label htmlFor="dun-origin-state">{t.originStateLabel}</label>
                  <select
                    id="dun-origin-state"
                    value={form.originStateCode}
                    onChange={(e) => handleFieldChange('originStateCode', e.target.value)}
                    aria-invalid={Boolean(formErrors.originStateCode)}
                  >
                    {STATE_PROFILES.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                {form.journey === 'cross_state_move' && (
                  <div className="dun-field">
                    <label htmlFor="dun-dest-state">{t.destinationStateLabel}</label>
                    <select
                      id="dun-dest-state"
                      value={form.destinationStateCode}
                      onChange={(e) => handleFieldChange('destinationStateCode', e.target.value)}
                      aria-invalid={Boolean(formErrors.destinationStateCode)}
                      aria-describedby={formErrors.destinationStateCode ? 'dun-dest-err' : undefined}
                    >
                      {STATE_PROFILES.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    {formErrors.destinationStateCode && (
                      <p id="dun-dest-err" className="dun-err" role="alert">
                        {formErrors.destinationStateCode}
                      </p>
                    )}
                  </div>
                )}

                <div className="dun-field">
                  <label htmlFor="dun-scope">{t.scopeLabel}</label>
                  <select
                    id="dun-scope"
                    value={form.disabilityScope}
                    onChange={(e) => handleFieldChange('disabilityScope', e.target.value)}
                  >
                    <option value="unsure">Unsure / show both Form-V &amp; Form-VI</option>
                    <option value="single">Single specified disability (Form-V)</option>
                    <option value="multiple">Multiple disabilities (Form-VI)</option>
                  </select>
                </div>

                <div className="dun-field">
                  <label htmlFor="dun-band">{t.bandLabel}</label>
                  <select
                    id="dun-band"
                    value={form.percentageBand}
                    onChange={(e) => handleFieldChange('percentageBand', e.target.value)}
                  >
                    {PERCENTAGE_BANDS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                {(form.journey === 'appeal_rejection' || form.cardStatus === 'rejected_form_viii') && (
                  <div className="dun-field">
                    <label htmlFor="dun-rejection-date">{t.rejectionDateLabel}</label>
                    <input
                      id="dun-rejection-date"
                      type="text"
                      placeholder="YYYY-MM-DD"
                      value={form.rejectionDate}
                      onChange={(e) => handleFieldChange('rejectionDate', e.target.value)}
                      aria-invalid={Boolean(formErrors.rejectionDate)}
                      aria-describedby={formErrors.rejectionDate ? 'dun-rej-err' : undefined}
                    />
                    {formErrors.rejectionDate && (
                      <p id="dun-rej-err" className="dun-err" role="alert">
                        {formErrors.rejectionDate}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="dun-checkbox-row">
                <label className="dun-check-inline">
                  <input
                    type="checkbox"
                    checked={form.isMinor}
                    onChange={(e) => handleFieldChange('isMinor', e.target.checked)}
                  />
                  <span>{t.minorLabel}</span>
                </label>
                <label className="dun-check-inline">
                  <input
                    type="checkbox"
                    checked={form.hasLegacyCert}
                    onChange={(e) => handleFieldChange('hasLegacyCert', e.target.checked)}
                  />
                  <span>{t.legacyLabel}</span>
                </label>
              </div>

              <div className="dun-actions">
                <button type="submit" className="dun-btn dun-btn--primary">
                  {t.applyBtn}
                </button>
                <button type="button" className="dun-btn" onClick={handleReset}>
                  {t.resetBtn}
                </button>
                <button type="button" className="dun-btn" onClick={handleSave}>
                  {t.saveBtn}
                </button>
                <button type="button" className="dun-btn" onClick={handleClearSaved}>
                  {t.clearSavedBtn}
                </button>
                <button type="button" className="dun-btn" onClick={handleCopySummary}>
                  {t.copySummaryBtn}
                </button>
                <button type="button" className="dun-btn" onClick={handleExportJson}>
                  {t.exportJsonBtn}
                </button>
                <button type="button" className="dun-btn" onClick={handleExportCsv}>
                  {t.exportCsvBtn}
                </button>
                <button type="button" className="dun-btn" onClick={() => window.print()}>
                  {t.printBtn}
                </button>
              </div>
            </fieldset>
          </form>

          {summaryPreview && (
            <section className="dun-card dun-card--success" aria-label="Plain-text summary preview">
              <h3>Plain-Text Summary (Redacted, Local Only)</h3>
              <pre className="dun-pre">{summaryPreview}</pre>
            </section>
          )}

          {/* Async view states demonstration */}
          {viewMode === 'loading' && (
            <LoadingState
              title="Loading official jurisdiction guidance"
              message="Preparing verified RPwD rules and state medical-board references..."
            />
          )}

          {viewMode === 'empty' && (
            <EmptyState
              title="No checklist steps loaded"
              message="Choose a journey and state above, or return to the live offline reference view."
              actionLabel="Restore Live View"
              onAction={() => setViewMode('normal')}
              provenanceNote={`Static offline rule set v${GUIDE_META.ruleVersion}`}
            />
          )}

          {viewMode === 'error' && (
            <ErrorState
              title="State portal reference could not be loaded"
              errorCode="OFFLINE_PREVIEW"
              message="Simulated error state: live government portals may be temporarily unreachable. Use verified offline statutory rules or retry."
              onRetry={handleRetry}
              retryLabel="Restore Offline Guide"
              retryCount={retryCount}
              maxRetries={3}
            />
          )}

          {viewMode === 'normal' && (
            <>
              <div
                className="dun-tablist"
                role="tablist"
                aria-label="Disability and UDID navigator sections"
              >
                {TAB_KEYS.map((key, index) => {
                  const selected = activeTab === key;
                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        tabRefs.current[key] = el;
                      }}
                      id={`dun-tab-${key}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`dun-panel-${key}`}
                      tabIndex={selected ? 0 : -1}
                      className={`dun-tab ${selected ? 'is-active' : ''}`}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                    >
                      {t.tabs[key]}
                    </button>
                  );
                })}
              </div>

              <div
                id={`dun-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`dun-tab-${activeTab}`}
                tabIndex={0}
                className="dun-tabpanel"
              >
                {activeTab === 'route' && (
                  <RouteChecklistPanel
                    result={result}
                    checkedItems={checkedItems}
                    onToggleItem={handleToggleItem}
                  />
                )}
                {activeTab === 'documents' && <DocumentVariantsPanel result={result} />}
                {activeTab === 'portability' && <CentralVsStatePanel />}
                {activeTab === 'appeals' && <AppealsEscalationPanel result={result} />}
                {activeTab === 'sources' && <SourcesProvenancePanel />}
                {activeTab === 'report' && (
                  <GapReportPanel onAnnounce={(msg) => announce(msg, 'success')} />
                )}
                {activeTab === 'glossary' && <GlossaryPanel />}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
