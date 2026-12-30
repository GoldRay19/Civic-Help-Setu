/**
 * @file EmergencyCompensationAppealOrganiser.jsx
 * @description Responsive, plain-language, keyboard-accessible case-preparation
 * workspace for Emergency Compensation Appeal and Delayed Relief Grievance
 * Organiser (#8060).
 *
 * - Privacy by default: zero localStorage writes until explicit user opt-in.
 * - Independent informational tool: no legal rulings, no eligibility decisions,
 *   no live claim status integration, and no payout promises.
 * - Auto-discovered via src/learn/routes/emergency-compensation-appeal-grievance-organiser.js.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  DEFAULT_REFERENCE_DATE,
  ISSUE_TYPES,
  SCHEMES,
  STATE_PROFILES,
} from './catalog.js';
import { buildEvidenceChecklist, resolveAppealPathway } from './engine.js';
import {
  AppealPathwayPanel,
  EvidenceChecklistPanel,
  GlossaryPanel,
  ReferenceTrackerPanel,
  SourcesRegistryPanel,
  SummaryExportPanel,
} from './OrganiserPanels.jsx';
import { clearDraft, loadDraft, saveDraft } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['appeal', 'checklist', 'references', 'summary', 'sources', 'glossary'];

function detectLowBandwidthDefault() {
  if (typeof navigator === 'undefined') return false;
  if (navigator.onLine === false) return true;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return ['slow-2g', '2g', '3g'].includes(String(conn.effectiveType || '').toLowerCase());
}

const EMPTY_DEADLINE_INPUTS = {
  eventDate: '',
  applicationDate: '',
  decisionDate: '',
  appealFiledDate: '',
  statedWindowDays: '',
};

export default function EmergencyCompensationAppealOrganiser({
  initialViewState = 'ready',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const initialDraft = useMemo(() => loadDraft(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('appeal');
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );
  const [lowBandwidth, setLowBandwidth] = useState(() => detectLowBandwidthDefault());

  const [saveConsent, setSaveConsent] = useState(() => Boolean(initialDraft?.consent));
  const [schemeId, setSchemeId] = useState(initialDraft?.schemeId || 'sdrf_ndrf_ex_gratia');
  const [stateId, setStateId] = useState(initialDraft?.stateId || 'all_india');
  const [issueId, setIssueId] = useState(initialDraft?.issueId || 'delayed');
  const [hasReference, setHasReference] = useState(
    initialDraft ? Boolean(initialDraft.hasReference) : true,
  );
  const [checkedIds, setCheckedIds] = useState(initialDraft?.checkedIds || []);
  const [references, setReferences] = useState(initialDraft?.references || []);
  const [deadlineInputs, setDeadlineInputs] = useState(
    initialDraft?.deadlineInputs || EMPTY_DEADLINE_INPUTS,
  );
  const [statusMessage, setStatusMessage] = useState('');

  const tabRefs = useRef([]);
  const reloadTimerRef = useRef(null);
  const t = getCopy(lang);

  useEffect(() => () => {
    if (reloadTimerRef.current !== null) {
      clearTimeout(reloadTimerRef.current);
      reloadTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => {
      setIsOnline(false);
      setLowBandwidth(true);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Only persist when the user has explicitly opted in; never write by default.
  useEffect(() => {
    if (!saveConsent) return;
    saveDraft(
      {
        schemeId,
        stateId,
        issueId,
        hasReference,
        checkedIds,
        references,
        deadlineInputs,
      },
      { consent: true },
    );
  }, [saveConsent, schemeId, stateId, issueId, hasReference, checkedIds, references, deadlineInputs]);

  const pathway = useMemo(
    () => resolveAppealPathway({ schemeId, stateId, issueId, referenceDate }),
    [schemeId, stateId, issueId, referenceDate],
  );

  const checklistItems = useMemo(
    () => buildEvidenceChecklist({ schemeId, issueId, hasReference, referenceDate }),
    [schemeId, issueId, hasReference, referenceDate],
  );

  const handleToggleConsent = (checked) => {
    setSaveConsent(checked);
    if (checked) {
      saveDraft(
        {
          schemeId,
          stateId,
          issueId,
          hasReference,
          checkedIds,
          references,
          deadlineInputs,
        },
        { consent: true },
      );
      setStatusMessage(t.savedNotice);
    } else {
      clearDraft();
      setStatusMessage(t.noSavedNotice);
    }
  };

  const handleClearAll = () => {
    clearDraft();
    setSaveConsent(false);
    setSchemeId('sdrf_ndrf_ex_gratia');
    setStateId('all_india');
    setIssueId('delayed');
    setHasReference(true);
    setCheckedIds([]);
    setReferences([]);
    setDeadlineInputs(EMPTY_DEADLINE_INPUTS);
    setStatusMessage(t.clearedNotice);
  };

  const handleToggleChecklistItem = (id) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleAddReference = (entry) => {
    setReferences((prev) => [...prev, entry]);
  };

  const handleRemoveReference = (id) => {
    setReferences((prev) => prev.filter((entry) => entry.id !== id));
  };

  const handleChangeDeadlineInput = (field, value) => {
    setDeadlineInputs((prev) => ({ ...prev, [field]: value }));
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;

    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    setViewState('ready');
    setStatusMessage('Guidance reloaded from bundled verified reference catalog.');
  };

  const summaryParams = {
    schemeId,
    stateId,
    issueId,
    hasReference,
    checkedIds,
    references,
    deadlineInputs,
    referenceDate,
  };

  return (
    <main
      className={`ecao-page${lowBandwidth ? ' ecao-page--compact' : ''}`}
      data-low-bandwidth={lowBandwidth ? 'true' : 'false'}
    >
      <div className="ecao-container">
        <StandardPageHeader
          eyebrow={t.eyebrow}
          badgeText="Case Prep · Offline-Ready"
          badgeType="accent"
          align="left"
          maxWidth="820px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Compensation Appeal Organiser' },
          ]}
          title={t.title}
          subtitle={t.subtitle}
        >
          <div className="ecao-toolbar" role="group" aria-label="Language and display controls">
            {SUPPORTED_LANGUAGES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`ecao-btn ${lang === opt.id ? 'ecao-btn--primary' : 'ecao-btn--secondary'}`}
                aria-pressed={lang === opt.id}
                onClick={() => setLang(opt.id)}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              className={`ecao-btn ${lowBandwidth ? 'ecao-btn--primary' : 'ecao-btn--secondary'}`}
              aria-pressed={lowBandwidth}
              onClick={() => setLowBandwidth((prev) => !prev)}
            >
              {lowBandwidth ? t.lowBandwidthOn : t.lowBandwidthEnable}
            </button>
            <button
              type="button"
              className="ecao-btn ecao-btn--secondary"
              onClick={() => {
                if (reloadTimerRef.current !== null) {
                  clearTimeout(reloadTimerRef.current);
                }
                setViewState('loading');
                reloadTimerRef.current = setTimeout(() => {
                  reloadTimerRef.current = null;
                  setViewState('ready');
                }, 0);
              }}
            >
              {t.reloadGuidance}
            </button>
          </div>
        </StandardPageHeader>

        {!isOnline && (
          <div className="ecao-callout ecao-callout--warning" role="status" aria-live="polite">
            <p className="ecao-callout__title">Offline connection detected</p>
            <p>
              Core guidance, checklist, reference tracker, and local summary downloads still work
              without internet. Re-verify live orders once online.
            </p>
          </div>
        )}

        <div className="ecao-callout ecao-callout--danger" role="note">
          <p className="ecao-callout__title">{t.disclaimerTitle}</p>
          <p>{t.disclaimerBody}</p>
        </div>

        <div className="ecao-callout ecao-callout--info" role="region" aria-label="Privacy controls">
          <p className="ecao-callout__title">{t.privacyBannerTitle}</p>
          <p>{t.privacyBannerBody}</p>
          <div className="ecao-privacy-controls">
            <label className="ecao-check-inline" htmlFor="ecao-save-consent">
              <input
                id="ecao-save-consent"
                type="checkbox"
                checked={saveConsent}
                onChange={(e) => handleToggleConsent(e.target.checked)}
              />
              <span>{t.optInLabel}</span>
            </label>
            <button
              type="button"
              className="ecao-btn ecao-btn--secondary ecao-btn--small"
              onClick={handleClearAll}
            >
              {t.clearDataBtn}
            </button>
          </div>
          <p className="ecao-muted" role="status" aria-live="polite">
            {statusMessage || (saveConsent ? t.savedNotice : t.noSavedNotice)}
          </p>
        </div>

        {viewState === 'loading' && (
          <LoadingState
            title="Loading appeal guidance"
            message="Preparing bundled official source records, appeal tiers, and checklist rules..."
          />
        )}

        {viewState === 'empty' && (
          <EmptyState
            title="No case guidance selected"
            message="Reset to the default All-India baseline to start preparing your appeal or grievance packet."
            actionLabel="Load default guidance"
            onAction={() => {
              setViewState('ready');
              setSchemeId('sdrf_ndrf_ex_gratia');
              setStateId('all_india');
              setIssueId('delayed');
            }}
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to load live guidance"
            message="Could not refresh remote circular metadata. This workspace can fall back to the bundled reference snapshot."
            errorCode="SOURCE_UNAVAILABLE"
            onRetry={handleRetry}
            retryLabel="Use bundled reference snapshot"
            retryCount={retryCount}
            maxRetries={3}
          />
        )}

        {viewState === 'ready' && (
          <>
            <section className="ecao-card" aria-labelledby="ecao-controls-heading">
              <h2 id="ecao-controls-heading">{t.controlsHeading}</h2>
              <div className="ecao-form-grid">
                <div className="ecao-field">
                  <label htmlFor="ecao-scheme">{t.schemeLabel}</label>
                  <select
                    id="ecao-scheme"
                    value={schemeId}
                    onChange={(e) => setSchemeId(e.target.value)}
                  >
                    {SCHEMES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ecao-field">
                  <label htmlFor="ecao-state">{t.stateLabel}</label>
                  <select
                    id="ecao-state"
                    value={stateId}
                    onChange={(e) => setStateId(e.target.value)}
                  >
                    {STATE_PROFILES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ecao-field">
                  <label htmlFor="ecao-issue">{t.issueLabel}</label>
                  <select
                    id="ecao-issue"
                    value={issueId}
                    onChange={(e) => setIssueId(e.target.value)}
                  >
                    {ISSUE_TYPES.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="ecao-check-inline" htmlFor="ecao-missing-ref-toggle">
                <input
                  id="ecao-missing-ref-toggle"
                  type="checkbox"
                  checked={!hasReference}
                  onChange={(e) => setHasReference(!e.target.checked)}
                />
                <span>{t.missingRefToggle}</span>
              </label>

              <p className="ecao-muted">
                <strong>{t.channelSeparatorTitle}:</strong> {t.channelSeparatorBody}
              </p>

              {pathway.warnings.map((w) => (
                <div
                  key={`${w.kind}-${w.title}`}
                  className={`ecao-callout ${
                    w.kind === 'unavailable' ? 'ecao-callout--danger' : 'ecao-callout--warning'
                  }`}
                  role="status"
                  aria-live="polite"
                >
                  <p className="ecao-callout__title">
                    {w.kind === 'stale'
                      ? t.staleBannerTitle
                      : w.kind === 'unavailable'
                        ? t.unavailableBannerTitle
                        : w.kind === 'conflicting'
                          ? t.conflictBannerTitle
                          : w.kind === 'fallback'
                            ? t.fallbackBannerTitle
                            : w.title}
                  </p>
                  <p>{w.message}</p>
                </div>
              ))}
            </section>

            <div className="ecao-tablist" role="tablist" aria-label="Appeal organiser sections">
              {TAB_KEYS.map((key, index) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`ecao-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`ecao-panel-${key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`ecao-tab${selected ? ' ecao-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {t.tabs[key]}
                  </button>
                );
              })}
            </div>

            <div
              id={`ecao-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`ecao-tab-${activeTab}`}
            >
              {activeTab === 'appeal' && (
                <AppealPathwayPanel
                  pathway={pathway}
                  deadlineInputs={deadlineInputs}
                  onChangeDeadlineInput={handleChangeDeadlineInput}
                  referenceDate={referenceDate}
                />
              )}
              {activeTab === 'checklist' && (
                <EvidenceChecklistPanel
                  items={checklistItems}
                  checkedIds={checkedIds}
                  hasReference={hasReference}
                  onToggleItem={handleToggleChecklistItem}
                  onResetChecklist={() => setCheckedIds([])}
                />
              )}
              {activeTab === 'references' && (
                <ReferenceTrackerPanel
                  references={references}
                  onAddReference={handleAddReference}
                  onRemoveReference={handleRemoveReference}
                  referenceDate={referenceDate}
                />
              )}
              {activeTab === 'summary' && (
                <SummaryExportPanel
                  summaryParams={summaryParams}
                  onClearAllData={handleClearAll}
                />
              )}
              {activeTab === 'sources' && (
                <SourcesRegistryPanel referenceDate={referenceDate} />
              )}
              {activeTab === 'glossary' && (
                <GlossaryPanel referenceDate={referenceDate} />
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
