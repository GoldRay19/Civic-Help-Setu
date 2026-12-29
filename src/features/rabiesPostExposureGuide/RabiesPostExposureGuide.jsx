/**
 * @file RabiesPostExposureGuide.jsx
 * @description Safety-first, responsive, accessible, jurisdiction-aware workflow
 * for the Rabies Post-Exposure Public Health Referral and Vaccine Availability
 * Guide (#7329). Informational aid only — never diagnoses, shows live stock,
 * dispatches ambulances, or submits complaints.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  CARE_PATHWAYS,
  EXPOSURE_CONTEXTS,
  GUIDE_META,
  JURISDICTION_PROFILES,
  TIER_OPTIONS,
} from './catalog.js';
import {
  buildDocumentChecklist,
  buildExportJson,
  buildExportText,
  resolveReferralPathway,
  validateDraftPrivacy,
} from './engine.js';
import {
  CorrectionReportPanel,
  DocumentPrepPanel,
  EscalationPanel,
  FacilityDiscoveryPanel,
  FollowUpPanel,
  GlossaryPanel,
  ProvenanceBox,
  SourcesPanel,
  StatusBadge,
  UrgentStepsPanel,
} from './GuidePanels.jsx';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'facilities',
  'docs',
  'followUp',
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

export default function RabiesPostExposureGuide({ initialViewState = 'ready' }) {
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
  const [pathwayId, setPathwayId] = useState(savedInitial?.pathwayId || 'urgent_exposure');
  const [exposureContextId, setExposureContextId] = useState(
    savedInitial?.exposureContextId || 'unsure_exposure'
  );
  const [dayZeroDate, setDayZeroDate] = useState(savedInitial?.dayZeroDate || '');
  const [regimenId, setRegimenId] = useState(savedInitial?.regimenId || 'clinician_decided');
  const [notes, setNotes] = useState(savedInitial?.notes || '');
  const [checkedDocIds, setCheckedDocIds] = useState(
    Array.isArray(savedInitial?.checkedDocIds) ? savedInitial.checkedDocIds : []
  );
  const [consentGiven, setConsentGiven] = useState(Boolean(savedInitial?.consentGiven));
  const [storageFeedback, setStorageFeedback] = useState(null);

  const tabRefs = useRef({});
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
      resolveReferralPathway({
        jurisdictionId,
        tierId,
        pathwayId,
        exposureContextId,
      }),
    [jurisdictionId, tierId, pathwayId, exposureContextId]
  );

  const checklist = useMemo(() => buildDocumentChecklist(pathwayId), [pathwayId]);
  const livePrivacyCheck = useMemo(() => validateDraftPrivacy(notes), [notes]);

  const handleToggleChecklist = (itemId) => {
    setCheckedDocIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const handleSaveDraft = () => {
    const result = saveGuideState(
      {
        jurisdictionId,
        tierId,
        pathwayId,
        exposureContextId,
        dayZeroDate,
        regimenId,
        notes,
        checkedDocIds,
      },
      { consentGiven }
    );

    if (!result.saved) {
      setStorageFeedback({ type: 'error', text: copy.storage.consentRequired });
      return;
    }

    const suffix =
      result.redactedFields.length > 0
        ? ` ${copy.storage.redactionWarningPrefix} ${result.redactedFields.join(', ')}.`
        : '';
    setStorageFeedback({
      type: 'success',
      text: `${copy.storage.savedSuccess}${suffix}`,
    });
  };

  const handleClearDraft = () => {
    clearGuideState();
    setConsentGiven(false);
    setNotes('');
    setCheckedDocIds([]);
    setDayZeroDate('');
    setRegimenId('clinician_decided');
    setStorageFeedback({ type: 'success', text: copy.storage.clearedSuccess });
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  const exportState = {
    jurisdictionId,
    tierId,
    pathwayId,
    exposureContextId,
    dayZeroDate,
    regimenId,
    notes,
    checkedDocIds,
  };

  return (
    <div className="rpe-shell">
      <a className="rpe-skip-link" href="#rpe-main-content">
        Skip to rabies referral workflow
      </a>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badgeText}
        badgeType="warning"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Rabies Post-Exposure Referral Guide' },
        ]}
        title={copy.title}
        subtitle={copy.subtitle}
      >
        <div className="rpe-lang-picker">
          <label htmlFor="rpe-lang-select">{copy.languageLabel}:</label>
          <select
            id="rpe-lang-select"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </StandardPageHeader>

      <section className="rpe-emergency-banner" aria-label={copy.emergencyHeading}>
        <h2>{copy.emergencyHeading}</h2>
        <p>{GUIDE_META.emergencyNotice}</p>
        <p className="rpe-emergency-meta">
          <strong>{copy.disclaimerLabel}</strong> {GUIDE_META.disclaimer}
        </p>
      </section>

      {!isOnline && (
        <div className="rpe-callout rpe-callout--offline" role="status" aria-live="polite">
          {copy.offlineBanner}
        </div>
      )}

      <div className="rpe-callout rpe-callout--warning" role="note">
        {copy.liveStockBanner}
      </div>

      <div className="rpe-toolbar" role="group" aria-label={copy.viewControls.heading}>
        <span className="rpe-toolbar__label">{copy.viewControls.heading}:</span>
        {['ready', 'loading', 'empty', 'error'].map((st) => (
          <button
            key={st}
            type="button"
            className={`rpe-chip${viewState === st ? ' rpe-chip--active' : ''}`}
            onClick={() => setViewState(st)}
            aria-pressed={viewState === st}
          >
            {copy.viewControls[st]}
          </button>
        ))}
      </div>

      <main id="rpe-main-content">
        {viewState === 'loading' && (
          <LoadingState title={copy.states.loadingTitle} message={copy.states.loadingMsg} />
        )}

        {viewState === 'empty' && (
          <EmptyState
            title={copy.states.emptyTitle}
            message={copy.states.emptyMsg}
            actionLabel={copy.states.resetAction}
            onAction={() => setViewState('ready')}
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title={copy.states.errorTitle}
            message={copy.states.errorMsg}
            errorCode="RPE_VIEW_ERROR"
            onRetry={() => setViewState('ready')}
            retryLabel={copy.states.retryLabel}
          />
        )}

        {viewState === 'ready' && (
          <>
            <div className="rpe-tablist" role="tablist" aria-label="Rabies referral sections">
              {TAB_KEYS.map((key, index) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[key] = el;
                  }}
                  id={`rpe-tab-${key}`}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === key}
                  aria-controls={`rpe-panel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  className={`rpe-tab${activeTab === key ? ' rpe-tab--active' : ''}`}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[key]}
                </button>
              ))}
            </div>

            <div
              id="rpe-panel-route"
              role="tabpanel"
              aria-labelledby="rpe-tab-route"
              hidden={activeTab !== 'route'}
            >
              <section className="rpe-card" aria-labelledby="rpe-routing-heading">
                <h2 id="rpe-routing-heading">Jurisdiction-Aware Care Routing</h2>
                <div className="rpe-form-grid">
                  <div className="rpe-field">
                    <label htmlFor="rpe-jurisdiction">{copy.routing.jurisdictionLabel}</label>
                    <select
                      id="rpe-jurisdiction"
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

                  <div className="rpe-field">
                    <label htmlFor="rpe-tier">{copy.routing.tierLabel}</label>
                    <select
                      id="rpe-tier"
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

                  <div className="rpe-field">
                    <label htmlFor="rpe-pathway">{copy.routing.pathwayLabel}</label>
                    <select
                      id="rpe-pathway"
                      value={pathwayId}
                      onChange={(e) => setPathwayId(e.target.value)}
                    >
                      {CARE_PATHWAYS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rpe-field">
                    <label htmlFor="rpe-exposure">{copy.routing.exposureLabel}</label>
                    <select
                      id="rpe-exposure"
                      value={exposureContextId}
                      onChange={(e) => setExposureContextId(e.target.value)}
                    >
                      {EXPOSURE_CONTEXTS.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {routing.exposure.urgencyLevel === 'immediate_emergency' && (
                  <div className="rpe-callout rpe-callout--danger" role="alert">
                    <strong>URGENT EMERGENCY ASSESSMENT:</strong> {routing.exposure.pepGuidance}{' '}
                    {routing.exposure.rigNote}
                  </div>
                )}

                <div className="rpe-summary-grid">
                  <div className="rpe-subcard">
                    <div className="rpe-subcard__head">
                      <h3>{routing.pathway.label}</h3>
                      <StatusBadge
                        status={routing.statusEvaluation.status}
                        label={routing.statusEvaluation.badge}
                      />
                    </div>
                    <p>{routing.pathway.summary}</p>
                    <p>
                      <strong>{routing.tier.shortLabel}:</strong> {routing.tier.description}
                    </p>
                    <p className="rpe-muted">{copy.routing.clinicalBoundary}</p>
                  </div>

                  <div className="rpe-subcard">
                    <h3>Exposure Reference Notes</h3>
                    <p>
                      <strong>Wound care:</strong> {routing.exposure.woundCareNote}
                    </p>
                    <p>
                      <strong>PEP guidance:</strong> {routing.exposure.pepGuidance}
                    </p>
                    <p>
                      <strong>RIG note:</strong> {routing.exposure.rigNote}
                    </p>
                  </div>
                </div>

                <dl className="rpe-policy-grid">
                  <div>
                    <dt>{copy.routing.feeNoteLabel}</dt>
                    <dd>{routing.jurisdiction.feePolicyNote}</dd>
                  </div>
                  <div>
                    <dt>{copy.routing.deadlineNoteLabel}</dt>
                    <dd>{routing.jurisdiction.deadlineNote}</dd>
                  </div>
                  <div>
                    <dt>{copy.routing.stockNoteLabel}</dt>
                    <dd>{routing.jurisdiction.liveStockNote}</dd>
                  </div>
                  <div>
                    <dt>{copy.routing.boundaryNoteLabel}</dt>
                    <dd>{routing.jurisdiction.boundaryNote}</dd>
                  </div>
                </dl>

                <ProvenanceBox provenance={routing.provenance} copy={copy} />
              </section>

              <UrgentStepsPanel copy={copy} />
            </div>

            <div
              id="rpe-panel-facilities"
              role="tabpanel"
              aria-labelledby="rpe-tab-facilities"
              hidden={activeTab !== 'facilities'}
            >
              <FacilityDiscoveryPanel />
            </div>

            <div
              id="rpe-panel-docs"
              role="tabpanel"
              aria-labelledby="rpe-tab-docs"
              hidden={activeTab !== 'docs'}
            >
              <DocumentPrepPanel
                checklist={checklist}
                checkedIds={checkedDocIds}
                onToggle={handleToggleChecklist}
              />
            </div>

            <div
              id="rpe-panel-followUp"
              role="tabpanel"
              aria-labelledby="rpe-tab-followUp"
              hidden={activeTab !== 'followUp'}
            >
              <FollowUpPanel
                dayZeroDate={dayZeroDate}
                regimenId={regimenId}
                onDayZeroChange={setDayZeroDate}
                onRegimenChange={setRegimenId}
              />
            </div>

            <div
              id="rpe-panel-escalation"
              role="tabpanel"
              aria-labelledby="rpe-tab-escalation"
              hidden={activeTab !== 'escalation'}
            >
              <EscalationPanel grievanceSource={routing.grievanceSource} />
            </div>

            <div
              id="rpe-panel-sources"
              role="tabpanel"
              aria-labelledby="rpe-tab-sources"
              hidden={activeTab !== 'sources'}
            >
              <SourcesPanel copy={copy} />
            </div>

            <div
              id="rpe-panel-correction"
              role="tabpanel"
              aria-labelledby="rpe-tab-correction"
              hidden={activeTab !== 'correction'}
            >
              <CorrectionReportPanel copy={copy} onDownloadJson={downloadTextFile} />
            </div>

            <div
              id="rpe-panel-glossary"
              role="tabpanel"
              aria-labelledby="rpe-tab-glossary"
              hidden={activeTab !== 'glossary'}
            >
              <GlossaryPanel copy={copy} />
            </div>

            <section className="rpe-card" aria-labelledby="rpe-storage-heading">
              <h2 id="rpe-storage-heading">{copy.storage.heading}</h2>
              <p className="rpe-muted">{GUIDE_META.dataMinimizationNotice}</p>
              <div className="rpe-field">
                <label htmlFor="rpe-notes">{copy.storage.notesLabel}</label>
                <textarea
                  id="rpe-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={copy.storage.notesPlaceholder}
                />
              </div>

              {livePrivacyCheck.hasSensitive && (
                <div className="rpe-callout rpe-callout--warning" role="alert">
                  Sensitive pattern detected ({livePrivacyCheck.categories.join(', ')}). It will be
                  redacted before saving or exporting.
                </div>
              )}

              <label className="rpe-consent-row" htmlFor="rpe-consent">
                <input
                  id="rpe-consent"
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                />
                <span>{copy.storage.consentLabel}</span>
              </label>

              <div className="rpe-btn-row">
                <button
                  type="button"
                  className="rpe-btn rpe-btn--primary"
                  onClick={handleSaveDraft}
                >
                  {copy.storage.saveBtn}
                </button>
                <button type="button" className="rpe-btn" onClick={handleClearDraft}>
                  {copy.storage.clearBtn}
                </button>
                <button
                  type="button"
                  className="rpe-btn"
                  onClick={() =>
                    downloadTextFile(
                      'rabies-referral-guide-summary.txt',
                      buildExportText(exportState),
                      'text/plain;charset=utf-8'
                    )
                  }
                >
                  {copy.storage.exportTxtBtn}
                </button>
                <button
                  type="button"
                  className="rpe-btn"
                  onClick={() =>
                    downloadTextFile(
                      'rabies-referral-guide-summary.json',
                      buildExportJson(exportState),
                      'application/json'
                    )
                  }
                >
                  {copy.storage.exportJsonBtn}
                </button>
              </div>

              {storageFeedback && (
                <div
                  className={`rpe-callout ${
                    storageFeedback.type === 'error'
                      ? 'rpe-callout--danger'
                      : 'rpe-callout--success'
                  }`}
                  role={storageFeedback.type === 'error' ? 'alert' : 'status'}
                  aria-live="polite"
                >
                  {storageFeedback.text}
                </div>
              )}
            </section>

            <section className="rpe-card rpe-companions" aria-label="Companion Civic Help Setu tools">
              <h2>Related Tools in Civic Help Setu</h2>
              <ul>
                <li>
                  <Link to="/animal-bite-official-care-locator">
                    Animal Bite Official Care Locator
                  </Link>{' '}
                  — incident chronology &amp; municipal referral records.
                </li>
                <li>
                  <Link to="/stray-animal-workspace">Stray Animal &amp; Rabies PEP Workspace</Link>{' '}
                  — ABC Rules 2023 compliance &amp; municipal requisition templates.
                </li>
              </ul>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
