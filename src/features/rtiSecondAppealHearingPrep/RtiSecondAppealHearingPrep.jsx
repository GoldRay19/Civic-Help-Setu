/**
 * @file RtiSecondAppealHearingPrep.jsx
 * @description Responsive, accessible, jurisdiction-aware guided workflow for
 * RTI Information Commission Second Appeal and Hearing Preparation (#6948).
 * Information and navigation aid only — never submits or approves applications.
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
  HEARING_MODE_OPTIONS,
  JURISDICTION_PROFILES,
  PATHWAY_OPTIONS,
  TIER_OPTIONS,
} from './catalog.js';
import {
  buildDocumentChecklist,
  buildExportJson,
  buildExportText,
  buildHearingReadiness,
  estimateTimelineWindow,
  resolveAppealPathway,
  validateDraftPrivacy,
} from './engine.js';
import {
  CorrectionReportPanel,
  DocumentPrepPanel,
  EscalationPanel,
  GlossaryPanel,
  HearingPrepPanel,
  ProvenanceBox,
  SourcesPanel,
  StagesAndStatusPanel,
} from './PreparationPanels.jsx';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import { TRANSLATIONS } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'docs',
  'hearing',
  'stages',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function RtiSecondAppealHearingPrep({
  initialOffline = false,
  initialViewState = 'ready',
} = {}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('route');
  const [viewState, setViewState] = useState(initialViewState);
  const [isOffline, setIsOffline] = useState(() => {
    if (initialOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [jurisdictionId, setJurisdictionId] = useState('central_cic');
  const [tierId, setTierId] = useState('central');
  const [pathwayId, setPathwayId] = useState('faa_order_received');
  const [hearingMode, setHearingMode] = useState('video_conference');
  const [anchorDate, setAnchorDate] = useState('');

  const [checkedDocIds, setCheckedDocIds] = useState([]);
  const [checkedHearingIds, setCheckedHearingIds] = useState([]);
  const [notes, setNotes] = useState('');
  const [publicAuthorityNote, setPublicAuthorityNote] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [storageFeedback, setStorageFeedback] = useState('');

  const tabRefs = useRef([]);
  const copy = TRANSLATIONS[lang] || TRANSLATIONS.en;

  useEffect(() => {
    const saved = loadGuideState();
    if (saved?.consentGiven && saved?.data) {
      setConsentGiven(true);
      setJurisdictionId(saved.data.jurisdictionId || 'central_cic');
      setTierId(saved.data.tierId || 'central');
      setPathwayId(saved.data.pathwayId || 'faa_order_received');
      setHearingMode(saved.data.hearingMode || 'video_conference');
      setAnchorDate(saved.data.anchorDate || '');
      setCheckedDocIds(Array.isArray(saved.data.checkedDocIds) ? saved.data.checkedDocIds : []);
      setCheckedHearingIds(
        Array.isArray(saved.data.checkedHearingIds) ? saved.data.checkedHearingIds : [],
      );
      setNotes(saved.data.notes || '');
      setPublicAuthorityNote(saved.data.publicAuthorityNote || '');
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const resolution = useMemo(
    () => resolveAppealPathway({ jurisdictionId, tierId, pathwayId, hearingMode }),
    [jurisdictionId, tierId, pathwayId, hearingMode],
  );

  const timeline = useMemo(() => estimateTimelineWindow(anchorDate), [anchorDate]);
  const checklist = useMemo(
    () => buildDocumentChecklist(pathwayId, hearingMode),
    [pathwayId, hearingMode],
  );
  const readiness = useMemo(
    () => buildHearingReadiness(checkedHearingIds),
    [checkedHearingIds],
  );
  const privacyCheck = useMemo(
    () => validateDraftPrivacy({ notes, publicAuthorityNote }),
    [notes, publicAuthorityNote],
  );

  const toggleDoc = (id) => {
    setCheckedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleHearingItem = (id) => {
    setCheckedHearingIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSaveDraft = () => {
    const outcome = saveGuideState(
      {
        notes,
        publicAuthorityNote,
        checkedDocIds,
        checkedHearingIds,
        jurisdictionId,
        tierId,
        pathwayId,
        hearingMode,
        anchorDate,
      },
      { consentGiven },
    );
    if (!outcome.saved) {
      setStorageFeedback('Please opt in to local storage consent before saving.');
      return;
    }
    const redactedNote =
      outcome.redactedFields.length > 0
        ? ` Redacted fields: ${outcome.redactedFields.join(', ')}.`
        : '';
    setStorageFeedback(
      `Local draft saved (${outcome.storageMode}). Nothing was sent to any server.${redactedNote}`,
    );
  };

  const handleClearDraft = () => {
    clearGuideState();
    setConsentGiven(false);
    setCheckedDocIds([]);
    setCheckedHearingIds([]);
    setNotes('');
    setPublicAuthorityNote('');
    setAnchorDate('');
    setStorageFeedback('Consent withdrawn and local draft cleared from this browser.');
  };

  const handleExportTxt = () => {
    const text = buildExportText({ resolution, checklist, checkedDocIds, timeline, notes });
    triggerDownload('rti-second-appeal-local-draft.txt', text, 'text/plain;charset=utf-8');
    setStorageFeedback('Generated redacted local .txt export.');
  };

  const handleExportJson = () => {
    const json = buildExportJson({ resolution, checklist, checkedDocIds, timeline, notes });
    triggerDownload(
      'rti-second-appeal-local-draft.json',
      JSON.stringify(json, null, 2),
      'application/json;charset=utf-8',
    );
    setStorageFeedback('Generated redacted local .json export.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <main className="rsa-page" id="main-content">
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
          { label: 'RTI Second Appeal & Hearing Prep' },
        ]}
      />

      <div className="rsa-toolbar no-print" aria-label="Workspace preferences">
        <div className="rsa-toolbar-group" role="group" aria-label={copy.controls.languageLabel}>
          <button
            type="button"
            className="rsa-pill-btn"
            aria-pressed={lang === 'en'}
            onClick={() => setLang('en')}
          >
            English
          </button>
          <button
            type="button"
            className="rsa-pill-btn"
            aria-pressed={lang === 'hi'}
            onClick={() => setLang('hi')}
          >
            हिन्दी
          </button>
        </div>

        <div className="rsa-toolbar-group" role="group" aria-label={copy.controls.viewStateLabel}>
          {Object.keys(copy.states).map((key) => (
            <button
              key={key}
              type="button"
              className="rsa-pill-btn"
              aria-pressed={viewState === key}
              onClick={() => setViewState(key)}
            >
              {copy.states[key]}
            </button>
          ))}
        </div>
      </div>

      <div className="rsa-banner rsa-banner--scope" role="note">
        <h2 className="rsa-banner__title">{copy.scopeBannerTitle}</h2>
        <p className="rsa-banner__body">{copy.scopeBannerBody}</p>
      </div>

      {isOffline && (
        <div className="rsa-banner rsa-banner--offline" role="status" aria-live="polite">
          <h2 className="rsa-banner__title">{copy.offlineTitle}</h2>
          <p className="rsa-banner__body">{copy.offlineBody}</p>
        </div>
      )}

      {viewState === 'loading' && (
        <LoadingState
          title="Loading RTI second appeal guidance"
          message="Preparing jurisdiction rules and source freshness metadata locally..."
        />
      )}

      {viewState === 'empty' && (
        <EmptyState
          title="No active jurisdiction profile selected"
          message="Choose a jurisdiction and public authority tier to inspect routing, document bundles, and hearing preparation steps."
          actionLabel="Return to Guided Workflow"
          onAction={() => setViewState('ready')}
          provenanceNote={`Rule Version: ${GUIDE_META.ruleVersion} · Reference Date: ${GUIDE_META.referenceDate}`}
        />
      )}

      {viewState === 'error' && (
        <ErrorState
          title="Unable to verify live Commission portal"
          errorCode="LOCAL_FALLBACK"
          message="External Information Commission portals cannot be queried directly from this browser tool. Your local preparation checklist and official links remain available."
          retryLabel="Return to Local Guide"
          onRetry={() => setViewState('ready')}
        />
      )}

      {viewState === 'ready' && (
        <>
          <div className="rsa-tablist" role="tablist" aria-label="RTI second appeal preparation sections">
            {TAB_KEYS.map((key, idx) => (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`rsa-tab-${key}`}
                type="button"
                role="tab"
                className="rsa-tab"
                aria-selected={activeTab === key}
                aria-controls={`rsa-panel-${key}`}
                tabIndex={activeTab === key ? 0 : -1}
                onClick={() => setActiveTab(key)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {copy.tabs[key]}
              </button>
            ))}
          </div>

          <div
            id={`rsa-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`rsa-tab-${activeTab}`}
          >
            {activeTab === 'route' && (
              <section aria-labelledby="rsa-route-heading">
                <div className="rsa-card">
                  <h2 id="rsa-route-heading">Decision Points: Identify Your Competent Commission</h2>
                  <div className="rsa-grid rsa-grid--2">
                    <div className="rsa-field">
                      <label htmlFor="rsa-jurisdiction" className="rsa-label">
                        {copy.controls.jurisdiction}
                      </label>
                      <select
                        id="rsa-jurisdiction"
                        className="rsa-select"
                        value={jurisdictionId}
                        onChange={(e) => setJurisdictionId(e.target.value)}
                      >
                        {JURISDICTION_PROFILES.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="rsa-field">
                      <label htmlFor="rsa-tier" className="rsa-label">
                        {copy.controls.tier}
                      </label>
                      <select
                        id="rsa-tier"
                        className="rsa-select"
                        value={tierId}
                        onChange={(e) => setTierId(e.target.value)}
                      >
                        {TIER_OPTIONS.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="rsa-field">
                      <label htmlFor="rsa-pathway" className="rsa-label">
                        {copy.controls.pathway}
                      </label>
                      <select
                        id="rsa-pathway"
                        className="rsa-select"
                        value={pathwayId}
                        onChange={(e) => setPathwayId(e.target.value)}
                      >
                        {PATHWAY_OPTIONS.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="rsa-field">
                      <label htmlFor="rsa-hearing-mode" className="rsa-label">
                        {copy.controls.hearingMode}
                      </label>
                      <select
                        id="rsa-hearing-mode"
                        className="rsa-select"
                        value={hearingMode}
                        onChange={(e) => setHearingMode(e.target.value)}
                      >
                        {HEARING_MODE_OPTIONS.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="rsa-field" style={{ marginTop: '1rem', maxWidth: 460 }}>
                    <label htmlFor="rsa-anchor-date" className="rsa-label">
                      {copy.controls.anchorDate}
                    </label>
                    <input
                      id="rsa-anchor-date"
                      type="date"
                      className="rsa-input"
                      value={anchorDate}
                      onChange={(e) => setAnchorDate(e.target.value)}
                    />
                    <p className="rsa-hint">{copy.controls.anchorDateHint}</p>
                  </div>

                  {timeline.status !== 'empty' && (
                    <div className="rsa-timeline-box" role="status" aria-live="polite">
                      {timeline.status === 'calculated' ? (
                        <>
                          <strong>
                            Non-binding 90-day calendar reference:{' '}
                            {timeline.referenceDeadlineDate}
                          </strong>
                          <p style={{ margin: '0.3rem 0' }}>{timeline.guidanceNote}</p>
                          <p className="rsa-hint">{timeline.nonBindingWarning}</p>
                        </>
                      ) : (
                        <p className="rsa-error-text" style={{ margin: 0 }}>
                          {timeline.message}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="rsa-card" aria-live="polite">
                  <h2>Recommended Routing Summary</h2>
                  <dl className="rsa-provenance__dl">
                    <div>
                      <dt>Competent Commission</dt>
                      <dd>
                        <strong>{resolution.effectiveCommission}</strong>
                      </dd>
                    </div>
                    <div>
                      <dt>Statutory Route</dt>
                      <dd>{resolution.pathway.statutoryRoute}</dd>
                    </div>
                    <div>
                      <dt>Authority Chain</dt>
                      <dd>{resolution.authorityChain}</dd>
                    </div>
                    <div>
                      <dt>Hearing Mode</dt>
                      <dd>{resolution.hearingMode.label}</dd>
                    </div>
                  </dl>

                  <p style={{ marginTop: '0.85rem' }}>{resolution.pathway.summary}</p>
                  <p className="rsa-hint">
                    <strong>Key tier note:</strong> {resolution.tier.routingNote}
                  </p>
                  <p className="rsa-hint">
                    <strong>Local nuance:</strong> {resolution.tier.localNuance}
                  </p>
                  <p className="rsa-hint">
                    <strong>Fee &amp; format note:</strong> {resolution.jurisdiction.filingFeeNote}
                  </p>
                  <p className="rsa-hint">
                    <strong>Common risk:</strong> {resolution.pathway.keyRisk}
                  </p>

                  <h3>Jurisdiction-Specific Guidance</h3>
                  <ul className="rsa-notice-list">
                    {resolution.jurisdiction.specificNotes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>

                  {resolution.uncertaintyNotices.length > 0 && (
                    <div
                      className="rsa-banner rsa-banner--scope"
                      style={{ marginTop: '1rem' }}
                      role="note"
                    >
                      <h3 className="rsa-banner__title">
                        Data Freshness &amp; Routing Notices
                      </h3>
                      <ul className="rsa-notice-list">
                        {resolution.uncertaintyNotices.map((notice) => (
                          <li key={notice}>{notice}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <p className="rsa-hint" style={{ marginTop: '0.75rem' }}>
                    <em>{resolution.disclaimer}</em>
                  </p>

                  <ProvenanceBox
                    source={resolution.primarySource}
                    evaluation={resolution.sourceEvaluation}
                    heading="Primary Authority & Source Metadata"
                  />
                </div>
              </section>
            )}

            {activeTab === 'docs' && (
              <DocumentPrepPanel
                checklist={checklist}
                checkedDocIds={checkedDocIds}
                onToggleDoc={toggleDoc}
                notes={notes}
                onNotesChange={setNotes}
                publicAuthorityNote={publicAuthorityNote}
                onPublicAuthorityNoteChange={setPublicAuthorityNote}
                privacyCheck={privacyCheck}
                consentGiven={consentGiven}
                onConsentChange={setConsentGiven}
                onSaveDraft={handleSaveDraft}
                onClearDraft={handleClearDraft}
                onExportTxt={handleExportTxt}
                onExportJson={handleExportJson}
                storageFeedback={storageFeedback}
                copy={copy}
                primarySource={resolution.primarySource}
                sourceEvaluation={resolution.sourceEvaluation}
              />
            )}

            {activeTab === 'hearing' && (
              <HearingPrepPanel
                hearingMode={resolution.hearingMode}
                readiness={readiness}
                onToggleHearingItem={toggleHearingItem}
                primarySource={resolution.primarySource}
                sourceEvaluation={resolution.sourceEvaluation}
              />
            )}

            {activeTab === 'stages' && (
              <StagesAndStatusPanel
                primarySource={resolution.primarySource}
                sourceEvaluation={resolution.sourceEvaluation}
              />
            )}

            {activeTab === 'escalation' && <EscalationPanel />}
            {activeTab === 'sources' && <SourcesPanel />}
            {activeTab === 'correction' && <CorrectionReportPanel />}
            {activeTab === 'glossary' && <GlossaryPanel />}
          </div>
        </>
      )}
    </main>
  );
}
