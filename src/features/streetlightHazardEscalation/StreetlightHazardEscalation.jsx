/**
 * @file StreetlightHazardEscalation.jsx
 * @description Responsive, accessible, jurisdiction-aware workflow for the
 * Municipal Streetlight Outage and Electrical Hazard Escalation System (#7332).
 * Independent informational platform only — never submits, dispatches, or
 * implies live government status.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  DEMO_ASSET_REPORTS,
  GUIDE_META,
  ISSUE_CATEGORIES,
  JURISDICTION_PROFILES,
  ROAD_OWNERSHIP_TIERS,
} from './catalog.js';
import {
  buildEvidenceChecklist,
  buildExportJson,
  buildExportText,
  createLocalTrackingEntry,
  evaluateFollowUpMilestones,
  groupPotentialDuplicates,
  resolveAgencyRouting,
} from './engine.js';
import {
  AssetAndDuplicatePanel,
  CorrectionReportPanel,
  EscalationLadderPanel,
  EvidenceChecklistPanel,
  GlossaryPanel,
  HazardSafetyBanner,
  ProvenanceBox,
  SourcesPanel,
  StatusBadge,
  StatusTrackerPanel,
} from './EscalationPanels.jsx';
import { safeHttpUrl } from './privacy.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'assets',
  'evidence',
  'tracker',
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

export default function StreetlightHazardEscalation({ initialViewState = 'ready' }) {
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
  const [issueCategoryId, setIssueCategoryId] = useState(
    savedInitial?.issueCategoryId || 'single_pole_outage'
  );
  const [ownershipId, setOwnershipId] = useState(
    savedInitial?.ownershipId || 'municipal_ulb'
  );
  const [assetRef, setAssetRef] = useState(savedInitial?.assetRef || '');
  const [ward, setWard] = useState(savedInitial?.ward || '');
  const [corridor, setCorridor] = useState(savedInitial?.corridor || '');
  const [observedDate, setObservedDate] = useState(savedInitial?.observedDate || '');
  const [priorFailures, setPriorFailures] = useState(savedInitial?.priorFailures ?? 0);
  const [notes, setNotes] = useState(savedInitial?.notes || '');
  const [checkedEvidenceIds, setCheckedEvidenceIds] = useState(
    savedInitial?.checkedEvidenceIds || []
  );
  const [trackerEntries, setTrackerEntries] = useState(
    savedInitial?.trackerEntries || []
  );

  const [consentGiven, setConsentGiven] = useState(Boolean(savedInitial?.consentGiven));
  const [storageNotice, setStorageNotice] = useState('');
  const [trackerFeedback, setTrackerFeedback] = useState(null);

  const tabRefs = useRef([]);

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

  const copy = getCopy(lang);

  const routing = useMemo(
    () =>
      resolveAgencyRouting({
        jurisdictionId,
        issueCategoryId,
        ownershipId,
        priorFailures,
      }),
    [jurisdictionId, issueCategoryId, ownershipId, priorFailures]
  );

  const duplicateResult = useMemo(
    () =>
      groupPotentialDuplicates({
        candidate: {
          assetRef,
          ward,
          corridor,
          issueCategoryId,
          jurisdictionId,
        },
        existingReports: [...DEMO_ASSET_REPORTS, ...trackerEntries],
        jurisdictionId: jurisdictionId === 'national_central' || jurisdictionId === 'other_state_ut'
          ? ''
          : jurisdictionId,
      }),
    [assetRef, ward, corridor, issueCategoryId, jurisdictionId, trackerEntries]
  );

  const evidenceItems = useMemo(
    () =>
      buildEvidenceChecklist({
        issueCategoryId,
        ownershipId,
        priorFailures,
      }),
    [issueCategoryId, ownershipId, priorFailures]
  );

  const milestones = useMemo(
    () =>
      evaluateFollowUpMilestones({
        observedDate,
        issueCategoryId,
        priorFailures,
      }),
    [observedDate, issueCategoryId, priorFailures]
  );

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleToggleEvidence(id) {
    setCheckedEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleAddTrackerEntry({ statusId, notes: entryNotes }) {
    const built = createLocalTrackingEntry({
      jurisdictionId,
      issueCategoryId,
      ownershipId,
      assetRef,
      ward,
      corridor,
      priorFailures,
      statusId,
      notes: entryNotes || notes,
      reportedDate: observedDate,
    });
    if (!built.ok) {
      setTrackerFeedback({ type: 'error', messages: built.errors });
      return false;
    }
    setTrackerEntries((prev) => [built.entry, ...prev]);
    setTrackerFeedback({
      type: 'success',
      message: 'Local draft added to tracker (not submitted to any government portal).',
    });
    return true;
  }

  function handleUpdateTrackerStatus(id, statusId) {
    setTrackerEntries((prev) =>
      prev.map((item) => (item.id === id ? { ...item, statusId } : item))
    );
  }

  function handleRemoveTrackerEntry(id) {
    setTrackerEntries((prev) => prev.filter((item) => item.id !== id));
  }

  function handleSaveLocal() {
    const res = saveGuideState(
      {
        jurisdictionId,
        issueCategoryId,
        ownershipId,
        assetRef,
        ward,
        corridor,
        observedDate,
        priorFailures,
        notes,
        checkedEvidenceIds,
        trackerEntries,
      },
      { consentGiven }
    );
    if (!res.saved) {
      setStorageNotice('Consent is required before saving anything locally.');
      return;
    }
    const redactedNote =
      res.redactedFields.length > 0
        ? ` Sensitive patterns redacted in: ${res.redactedFields.join(', ')}.`
        : '';
    setStorageNotice(`Saved locally via ${res.storageMode} (nothing sent externally).${redactedNote}`);
  }

  function handleClearLocal() {
    clearGuideState();
    setConsentGiven(false);
    setStorageNotice('Consent withdrawn and locally saved data cleared.');
  }

  function handleExport(format) {
    if (format === 'txt') {
      const content = buildExportText({
        routing,
        assetRef,
        ward,
        corridor,
        checkedEvidenceIds,
        trackerEntries,
        notes,
      });
      downloadTextFile('streetlight-escalation-summary.txt', content, 'text/plain;charset=utf-8');
      return;
    }
    const json = buildExportJson({
      jurisdictionId,
      issueCategoryId,
      ownershipId,
      assetRef,
      ward,
      corridor,
      priorFailures,
      checkedEvidenceIds,
      trackerEntries,
      notes,
    });
    downloadTextFile('streetlight-escalation-summary.json', json, 'application/json;charset=utf-8');
  }

  const portalHref = safeHttpUrl(routing.primaryPortalUrl);

  return (
    <div className="sh-shell">
      <a href="#sh-main" className="sh-skip-link">
        Skip to streetlight escalation workflow
      </a>

      <div className="sh-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={`Issue #${GUIDE_META.issueNumber} · v${GUIDE_META.version}`}
          badgeType="accent"
          title={copy.title}
          subtitle={copy.subtitle}
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Streetlight Outage & Hazard Escalation' },
          ]}
        >
          <div className="sh-header-controls">
            <label htmlFor="sh-lang-select" className="sh-inline-label">
              {copy.languageLabel}
            </label>
            <select
              id="sh-lang-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </StandardPageHeader>

        <div className="sh-disclaimer" role="note" aria-label={copy.disclaimerTitle}>
          <strong>{copy.disclaimerTitle}:</strong> {copy.disclaimerBody}
        </div>

        {!isOnline && (
          <div className="sh-offline-banner" role="status" aria-live="polite">
            {copy.offlineNotice}
          </div>
        )}

        <HazardSafetyBanner visible={routing.emergencySafetyAlert} />

        <div className="sh-state-toolbar" aria-label="View state controls">
          <button
            type="button"
            className="sh-btn sh-btn--ghost"
            onClick={() => setViewState('loading')}
          >
            {copy.controls.simulateLoading}
          </button>
          <button
            type="button"
            className="sh-btn sh-btn--ghost"
            onClick={() => setViewState('empty')}
          >
            {copy.controls.simulateEmpty}
          </button>
          <button
            type="button"
            className="sh-btn sh-btn--ghost"
            onClick={() => setViewState('error')}
          >
            {copy.controls.simulateError}
          </button>
          {viewState !== 'ready' && (
            <button
              type="button"
              className="sh-btn sh-btn--primary"
              onClick={() => setViewState('ready')}
            >
              {copy.controls.resetView}
            </button>
          )}
        </div>

        <main id="sh-main" tabIndex={-1}>
          {viewState === 'loading' && (
            <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
          )}

          {viewState === 'empty' && (
            <EmptyState
              title={copy.emptyTitle}
              message={copy.emptyMessage}
              actionLabel={copy.controls.resetView}
              onAction={() => setViewState('ready')}
              provenanceNote="No live municipal feed is connected to Civic Help Setu."
            />
          )}

          {viewState === 'error' && (
            <ErrorState
              title={copy.errorTitle}
              message={copy.errorMessage}
              errorCode="SH_LOCAL_VIEW"
              onRetry={() => setViewState('ready')}
              retryLabel={copy.controls.resetView}
            />
          )}

          {viewState === 'ready' && (
            <>
              <div className="sh-tablist" role="tablist" aria-label="Workflow sections">
                {TAB_KEYS.map((key, idx) => (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    id={`sh-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === key}
                    aria-controls={`sh-panel-${key}`}
                    tabIndex={activeTab === key ? 0 : -1}
                    className={`sh-tab${activeTab === key ? ' sh-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {copy.tabs[key]}
                  </button>
                ))}
              </div>

              {activeTab === 'route' && (
                <div
                  id="sh-panel-route"
                  role="tabpanel"
                  aria-labelledby="sh-tab-route"
                >
                  <section className="sh-panel" aria-labelledby="sh-route-heading">
                    <div className="sh-panel__header">
                      <h2 id="sh-route-heading">Jurisdiction &amp; Hazard-Aware Agency Routing</h2>
                      <StatusBadge
                        state={routing.jurisdiction.freshnessState}
                        label={routing.jurisdictionBadge}
                      />
                    </div>

                    <div className="sh-grid">
                      <div className="sh-field">
                        <label htmlFor="sh-jurisdiction">
                          {copy.controls.jurisdictionLabel}
                        </label>
                        <select
                          id="sh-jurisdiction"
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

                      <div className="sh-field">
                        <label htmlFor="sh-issue-cat">
                          {copy.controls.issueCategoryLabel}
                        </label>
                        <select
                          id="sh-issue-cat"
                          value={issueCategoryId}
                          onChange={(e) => setIssueCategoryId(e.target.value)}
                        >
                          {ISSUE_CATEGORIES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sh-field">
                        <label htmlFor="sh-ownership">
                          {copy.controls.roadOwnershipLabel}
                        </label>
                        <select
                          id="sh-ownership"
                          value={ownershipId}
                          onChange={(e) => setOwnershipId(e.target.value)}
                        >
                          {ROAD_OWNERSHIP_TIERS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sh-field">
                        <label htmlFor="sh-prior-failures">
                          {copy.controls.priorFailuresLabel}
                        </label>
                        <input
                          id="sh-prior-failures"
                          type="number"
                          min={0}
                          max={50}
                          value={priorFailures}
                          onChange={(e) =>
                            setPriorFailures(Math.max(0, Math.min(50, Number(e.target.value) || 0)))
                          }
                        />
                      </div>
                    </div>

                    <div className="sh-routing-result">
                      <div className="sh-card__head">
                        <h3>Recommended Primary Agency</h3>
                        <div className="sh-badge-group">
                          {routing.emergencySafetyAlert && (
                            <StatusBadge state="urgent" label="[URGENT_SAFETY]" />
                          )}
                          {routing.repeatEscalationFlag && (
                            <StatusBadge state="conflicting" label="[REPEAT_OUTAGE]" />
                          )}
                          <StatusBadge state="unavailable" label="NO LIVE STATUS" />
                        </div>
                      </div>
                      <p className="sh-agency-name">{routing.primaryAgency}</p>
                      <p>{routing.issue.description}</p>
                      <p>
                        <strong>Helpline guidance:</strong> {routing.helplineNote}
                      </p>
                      <p>
                        <strong>Fees:</strong> {routing.feeDisclosure}
                      </p>
                      <p>
                        <strong>Deadlines / SLA:</strong> {routing.deadlineDisclosure}
                      </p>
                      {portalHref && (
                        <p>
                          <a
                            className="sh-btn sh-btn--primary sh-link-btn"
                            href={portalHref}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Open official portal (external site)
                          </a>
                        </p>
                      )}

                      {routing.routingNotes.length > 0 && (
                        <ul className="sh-note-list">
                          {routing.routingNotes.map((note) => (
                            <li key={note}>{note}</li>
                          ))}
                        </ul>
                      )}

                      <div className="sh-subsection">
                        <h4>Clear Follow-Up Steps</h4>
                        <ol className="sh-steps">
                          {routing.recommendedSteps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    </div>

                    <ProvenanceBox
                      heading={copy.provenanceHeading}
                      provenance={routing.provenance}
                    />
                  </section>
                </div>
              )}

              {activeTab === 'assets' && (
                <div
                  id="sh-panel-assets"
                  role="tabpanel"
                  aria-labelledby="sh-tab-assets"
                >
                  <AssetAndDuplicatePanel
                    assetRef={assetRef}
                    onAssetRefChange={setAssetRef}
                    ward={ward}
                    onWardChange={setWard}
                    corridor={corridor}
                    onCorridorChange={setCorridor}
                    duplicateResult={duplicateResult}
                    controls={copy.controls}
                  />
                </div>
              )}

              {activeTab === 'evidence' && (
                <div
                  id="sh-panel-evidence"
                  role="tabpanel"
                  aria-labelledby="sh-tab-evidence"
                >
                  <EvidenceChecklistPanel
                    items={evidenceItems}
                    checkedIds={checkedEvidenceIds}
                    onToggle={handleToggleEvidence}
                    emergencyHazard={routing.emergencySafetyAlert}
                  />
                </div>
              )}

              {activeTab === 'tracker' && (
                <div
                  id="sh-panel-tracker"
                  role="tabpanel"
                  aria-labelledby="sh-tab-tracker"
                >
                  <StatusTrackerPanel
                    entries={trackerEntries}
                    onAddEntry={handleAddTrackerEntry}
                    onUpdateStatus={handleUpdateTrackerStatus}
                    onRemoveEntry={handleRemoveTrackerEntry}
                    observedDate={observedDate}
                    onObservedDateChange={setObservedDate}
                    milestones={milestones}
                    addFeedback={trackerFeedback}
                  />
                </div>
              )}

              {activeTab === 'escalation' && (
                <div
                  id="sh-panel-escalation"
                  role="tabpanel"
                  aria-labelledby="sh-tab-escalation"
                >
                  <EscalationLadderPanel />
                </div>
              )}

              {activeTab === 'sources' && (
                <div
                  id="sh-panel-sources"
                  role="tabpanel"
                  aria-labelledby="sh-tab-sources"
                >
                  <SourcesPanel />
                </div>
              )}

              {activeTab === 'correction' && (
                <div
                  id="sh-panel-correction"
                  role="tabpanel"
                  aria-labelledby="sh-tab-correction"
                >
                  <CorrectionReportPanel />
                </div>
              )}

              {activeTab === 'glossary' && (
                <div
                  id="sh-panel-glossary"
                  role="tabpanel"
                  aria-labelledby="sh-tab-glossary"
                >
                  <GlossaryPanel />
                </div>
              )}

              <section className="sh-panel sh-privacy-panel" aria-labelledby="sh-privacy-heading">
                <h2 id="sh-privacy-heading">{copy.privacy.heading}</h2>
                <div className="sh-field">
                  <label htmlFor="sh-notes">Draft notes (redacted before saving or exporting)</label>
                  <textarea
                    id="sh-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Keep notes limited to public location cues and pole observations."
                  />
                </div>
                <label className="sh-check-label sh-field--spacer">
                  <input
                    type="checkbox"
                    checked={consentGiven}
                    onChange={(e) => setConsentGiven(e.target.checked)}
                  />
                  <span>{copy.privacy.consentLabel}</span>
                </label>
                <p className="sh-muted">{copy.privacy.noConsentNote}</p>
                <div className="sh-actions-row">
                  <button
                    type="button"
                    className="sh-btn sh-btn--primary"
                    onClick={handleSaveLocal}
                  >
                    {copy.privacy.saveBtn}
                  </button>
                  <button
                    type="button"
                    className="sh-btn sh-btn--secondary"
                    onClick={handleClearLocal}
                  >
                    {copy.privacy.clearBtn}
                  </button>
                  <button
                    type="button"
                    className="sh-btn sh-btn--ghost"
                    onClick={() => handleExport('txt')}
                  >
                    {copy.privacy.exportTxtBtn}
                  </button>
                  <button
                    type="button"
                    className="sh-btn sh-btn--ghost"
                    onClick={() => handleExport('json')}
                  >
                    {copy.privacy.exportJsonBtn}
                  </button>
                </div>
                {storageNotice && (
                  <p className="sh-success-text" role="status" aria-live="polite">
                    {storageNotice}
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
