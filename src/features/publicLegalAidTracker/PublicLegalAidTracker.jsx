/**
 * @file PublicLegalAidTracker.jsx
 * @description Responsive, accessible, jurisdiction-aware guided workflow for
 * Public Legal Aid Eligibility, Lawyer Assignment and Follow-Up Tracker (#6946).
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
  ELIGIBILITY_CATEGORIES,
  GUIDE_META,
  JURISDICTION_PROFILES,
  MATTER_TYPES,
  TIER_OPTIONS,
} from './catalog.js';
import {
  buildDocumentChecklist,
  buildExportJson,
  buildExportText,
  resolveLegalAidRoute,
  validateDraftPrivacy,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';
import { clearTrackerState, loadTrackerState, saveTrackerState } from './storage.js';
import {
  AssignmentTrackerPanel,
  Badge,
  CorrectionReportPanel,
  DocumentPrepPanel,
  EscalationPanel,
  GlossaryPanel,
  ProvenanceBox,
  SourcesPanel,
  StagesPanel,
} from './TrackerPanels.jsx';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'docs',
  'tracker',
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
  link.click();
  URL.revokeObjectURL(url);
}

export default function PublicLegalAidTracker({
  initialViewState = 'ready',
  initialTab = 'route',
}) {
  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'route'
  );
  const [language, setLanguage] = useState('en');
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' && navigator.onLine === false
  );

  const [jurisdictionId, setJurisdictionId] = useState('national_central');
  const [tierId, setTierId] = useState('district');
  const [eligibilityId, setEligibilityId] = useState('unsure');
  const [matterId, setMatterId] = useState('civil_family');
  const [urgentHearing, setUrgentHearing] = useState(false);
  const [alreadyAssigned, setAlreadyAssigned] = useState(false);
  const [submissionDate, setSubmissionDate] = useState('');
  const [notes, setNotes] = useState('');
  const [followUpNote, setFollowUpNote] = useState('');
  const [checkedDocIds, setCheckedDocIds] = useState([]);
  const [checkedMilestoneIds, setCheckedMilestoneIds] = useState([]);
  const [consentGiven, setConsentGiven] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const tabRefs = useRef({});
  const copy = useMemo(() => getCopy(language), [language]);

  useEffect(() => {
    const saved = loadTrackerState();
    if (saved) {
      setJurisdictionId(saved.jurisdictionId || 'national_central');
      setTierId(saved.tierId || 'district');
      setEligibilityId(saved.eligibilityId || 'unsure');
      setMatterId(saved.matterId || 'civil_family');
      setUrgentHearing(Boolean(saved.urgentHearing));
      setAlreadyAssigned(Boolean(saved.alreadyAssigned));
      setSubmissionDate(saved.submissionDate || '');
      setNotes(saved.notes || '');
      setFollowUpNote(saved.followUpNote || '');
      setCheckedDocIds(Array.isArray(saved.checkedDocIds) ? saved.checkedDocIds : []);
      setCheckedMilestoneIds(
        Array.isArray(saved.checkedMilestoneIds) ? saved.checkedMilestoneIds : []
      );
      setConsentGiven(true);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const route = useMemo(
    () =>
      resolveLegalAidRoute({
        jurisdictionId,
        tierId,
        eligibilityId,
        matterId,
        urgentHearing,
        alreadyAssigned,
      }),
    [jurisdictionId, tierId, eligibilityId, matterId, urgentHearing, alreadyAssigned]
  );

  const docs = useMemo(
    () => buildDocumentChecklist({ eligibilityId, matterId }),
    [eligibilityId, matterId]
  );

  const privacyFlag = useMemo(
    () => validateDraftPrivacy({ notes, followUpNote }),
    [notes, followUpNote]
  );

  const handleToggleDoc = (docId) => {
    setCheckedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleToggleMilestone = (msId) => {
    setCheckedMilestoneIds((prev) =>
      prev.includes(msId) ? prev.filter((id) => id !== msId) : [...prev, msId]
    );
  };

  const handleSave = () => {
    const res = saveTrackerState(
      {
        jurisdictionId,
        tierId,
        eligibilityId,
        matterId,
        urgentHearing,
        alreadyAssigned,
        submissionDate,
        notes,
        followUpNote,
        checkedDocIds,
        checkedMilestoneIds,
      },
      { consentGiven }
    );

    if (!res.saved) {
      setStatusMessage('Please tick the consent checkbox before saving locally.');
      return;
    }

    const redactNote =
      res.redactedFields.length > 0
        ? ` Automatic redaction applied to: ${res.redactedFields.join(', ')}.`
        : '';
    setStatusMessage(`Saved locally (${res.storageMode}).${redactNote}`);
  };

  const handleClear = () => {
    clearTrackerState();
    setConsentGiven(false);
    setCheckedDocIds([]);
    setCheckedMilestoneIds([]);
    setSubmissionDate('');
    setNotes('');
    setFollowUpNote('');
    setStatusMessage('Cleared all saved local draft data from this browser.');
  };

  const handleConsentChange = (checked) => {
    setConsentGiven(checked);
    if (!checked) {
      clearTrackerState();
      setStatusMessage('Consent withdrawn; any saved local draft has been purged.');
    }
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;

    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  const stateObj = {
    jurisdictionId,
    tierId,
    eligibilityId,
    matterId,
    urgentHearing,
    alreadyAssigned,
    submissionDate,
    notes,
    followUpNote,
    checkedDocIds,
    checkedMilestoneIds,
  };

  return (
    <div className="pla-shell">
      <a href="#pla-main" className="pla-skip-link">
        {copy.skipLink}
      </a>
      <div className="pla-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badgeText}
          badgeType="warning"
          align="left"
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: GUIDE_META.shortTitle },
          ]}
        >
          <div className="pla-header-controls">
            <label htmlFor="pla-language" className="pla-inline-label">
              {copy.languageLabel}
            </label>
            <select
              id="pla-language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>
        </StandardPageHeader>

        <section className="pla-alert pla-alert--info" role="note">
          <strong>{copy.disclaimerTitle}:</strong> {GUIDE_META.scopeNotice}
        </section>

        {isOffline && (
          <section className="pla-alert pla-alert--warning" role="status" aria-live="polite">
            {copy.offlineBanner}
          </section>
        )}

        <main id="pla-main">
          {viewState === 'loading' && (
            <LoadingState
              title={copy.loadingTitle}
              message={copy.loadingMessage}
            />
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
              onRetry={() => setViewState('ready')}
              retryLabel={copy.retryLabel}
            />
          )}

          {viewState === 'ready' && (
            <>
              <div
                className="pla-tablist"
                role="tablist"
                aria-label="Public Legal Aid workflow sections"
              >
                {TAB_KEYS.map((key, index) => (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[key] = el;
                    }}
                    id={`pla-tab-${key}`}
                    type="button"
                    role="tab"
                    className={`pla-tab${activeTab === key ? ' pla-tab--active' : ''}`}
                    aria-selected={activeTab === key}
                    aria-controls={`pla-panel-${key}`}
                    tabIndex={activeTab === key ? 0 : -1}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {copy.tabs[key]}
                  </button>
                ))}
              </div>

              <section
                id={`pla-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`pla-tab-${activeTab}`}
                className="pla-panel"
              >
                {activeTab === 'route' && (
                  <div className="pla-stack">
                    <div className="pla-card">
                      <h3>Select Jurisdiction &amp; Decision Points</h3>
                      <div className="pla-form-grid">
                        <div>
                          <label htmlFor="pla-jurisdiction" className="pla-field-label">
                            {copy.controls.jurisdiction}
                          </label>
                          <select
                            id="pla-jurisdiction"
                            className="pla-select"
                            value={jurisdictionId}
                            onChange={(e) => setJurisdictionId(e.target.value)}
                          >
                            {JURISDICTION_PROFILES.map((j) => (
                              <option key={j.id} value={j.id}>
                                {j.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor="pla-tier" className="pla-field-label">
                            {copy.controls.tier}
                          </label>
                          <select
                            id="pla-tier"
                            className="pla-select"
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

                        <div>
                          <label htmlFor="pla-eligibility" className="pla-field-label">
                            {copy.controls.eligibility}
                          </label>
                          <select
                            id="pla-eligibility"
                            className="pla-select"
                            value={eligibilityId}
                            onChange={(e) => setEligibilityId(e.target.value)}
                          >
                            {ELIGIBILITY_CATEGORIES.map((e) => (
                              <option key={e.id} value={e.id}>
                                {e.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor="pla-matter" className="pla-field-label">
                            {copy.controls.matter}
                          </label>
                          <select
                            id="pla-matter"
                            className="pla-select"
                            value={matterId}
                            onChange={(e) => setMatterId(e.target.value)}
                          >
                            {MATTER_TYPES.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="pla-decision-row">
                        <label className="pla-check-inline">
                          <input
                            type="checkbox"
                            checked={urgentHearing}
                            onChange={(e) => setUrgentHearing(e.target.checked)}
                          />
                          <span>{copy.controls.urgentHearing}</span>
                        </label>

                        <label className="pla-check-inline">
                          <input
                            type="checkbox"
                            checked={alreadyAssigned}
                            onChange={(e) => setAlreadyAssigned(e.target.checked)}
                          />
                          <span>{copy.controls.alreadyAssigned}</span>
                        </label>
                      </div>
                    </div>

                    <div className="pla-card pla-route-result" aria-live="polite">
                      <h3>Recommended Official Pathway</h3>
                      <p>
                        <strong>Primary Authority:</strong> {route.primaryAuthority}
                      </p>
                      <p>
                        <strong>Statutory Context:</strong> {route.eligibility.statutoryBasis} —{' '}
                        {route.eligibility.summary}
                      </p>
                      <p>
                        <strong>Next Step:</strong> {route.recommendedAction}
                      </p>
                      <p className="pla-muted pla-small">{route.determinationNotice}</p>

                      {route.guidanceNotes.length > 0 && (
                        <ul className="pla-bullet-list">
                          {route.guidanceNotes.map((note) => (
                            <li key={note}>{note}</li>
                          ))}
                        </ul>
                      )}

                      {route.dataWarnings.length > 0 && (
                        <div className="pla-alert pla-alert--warning" role="status">
                          <strong>Data Freshness &amp; Jurisdiction Notices:</strong>
                          <ul>
                            {route.dataWarnings.map((w, idx) => (
                              <li key={`${w.state}-${idx}`}>
                                <Badge state={w.state} label={w.badge} /> {w.message}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="pla-links-row">
                        {route.sources.map((src) => {
                          const href = safeHttpUrl(src.sourceUrl);
                          if (!href) return null;
                          return (
                            <a
                              key={src.id}
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="pla-btn"
                            >
                              {src.title}
                            </a>
                          );
                        })}
                      </div>
                    </div>

                    <ProvenanceBox route={route} />
                  </div>
                )}

                {activeTab === 'docs' && (
                  <DocumentPrepPanel
                    docs={docs}
                    checkedDocIds={checkedDocIds}
                    onToggleDoc={handleToggleDoc}
                    notes={notes}
                    onChangeNotes={setNotes}
                    privacyFlag={privacyFlag}
                  />
                )}

                {activeTab === 'tracker' && (
                  <AssignmentTrackerPanel
                    checkedMilestoneIds={checkedMilestoneIds}
                    onToggleMilestone={handleToggleMilestone}
                    submissionDate={submissionDate}
                    onChangeSubmissionDate={setSubmissionDate}
                    followUpNote={followUpNote}
                    onChangeFollowUpNote={setFollowUpNote}
                    privacyFlag={privacyFlag}
                  />
                )}

                {activeTab === 'stages' && <StagesPanel />}
                {activeTab === 'escalation' && <EscalationPanel />}
                {activeTab === 'sources' && <SourcesPanel />}
                {activeTab === 'correction' && (
                  <CorrectionReportPanel onDownload={downloadTextFile} />
                )}
                {activeTab === 'glossary' && <GlossaryPanel />}
              </section>

              <section className="pla-card pla-storage-bar" aria-label="Local privacy and export controls">
                <label className="pla-check-label">
                  <input
                    type="checkbox"
                    checked={consentGiven}
                    onChange={(e) => handleConsentChange(e.target.checked)}
                  />
                  <span>{copy.consentLabel}</span>
                </label>

                <div className="pla-btn-row">
                  <button
                    type="button"
                    className="pla-btn pla-btn--primary"
                    onClick={handleSave}
                  >
                    {copy.saveBtn}
                  </button>
                  <button type="button" className="pla-btn" onClick={handleClear}>
                    {copy.clearBtn}
                  </button>
                  <button
                    type="button"
                    className="pla-btn"
                    onClick={() =>
                      downloadTextFile(
                        'public-legal-aid-summary.txt',
                        buildExportText(stateObj, route),
                        'text/plain'
                      )
                    }
                  >
                    {copy.exportTxtBtn}
                  </button>
                  <button
                    type="button"
                    className="pla-btn"
                    onClick={() =>
                      downloadTextFile(
                        'public-legal-aid-draft.json',
                        buildExportJson(stateObj, route),
                        'application/json'
                      )
                    }
                  >
                    {copy.exportJsonBtn}
                  </button>
                </div>

                {statusMessage && (
                  <p className="pla-status" role="status" aria-live="polite">
                    {statusMessage}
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
