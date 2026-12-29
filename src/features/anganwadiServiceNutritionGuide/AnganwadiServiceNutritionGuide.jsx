/**
 * @file AnganwadiServiceNutritionGuide.jsx
 * @description Responsive, keyboard-accessible, jurisdiction-aware workflow for
 * the Anganwadi Service Access and Nutrition Entitlement Grievance Guide (#7331).
 *
 * Independent informational aid only — NOT affiliated with MoWCD/ICDS/Poshan Tracker,
 * NO live centre availability feed, ZERO child/family PII collection.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  BENEFICIARY_CATEGORIES,
  GUIDE_META,
  JURISDICTION_PROFILES,
  PATHWAY_OPTIONS,
  TIER_OPTIONS,
} from './catalog.js';
import {
  buildEvidenceChecklist,
  buildExportJson,
  buildExportText,
  estimateFollowUpMilestones,
  resolveAnganwadiPathway,
  validateDraftPrivacy,
} from './engine.js';
import {
  CorrectionReportPanel,
  EntitlementVsAvailabilityCard,
  EscalationPanel,
  EvidenceChecklistPanel,
  FollowUpTrackerPanel,
  GlossaryPanel,
  ProvenanceBox,
  SourcesPanel,
  StagesAndStatusPanel,
  StatusBadge,
} from './GuidePanels.jsx';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'docs',
  'followUp',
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

export default function AnganwadiServiceNutritionGuide({ initialViewState = 'ready' }) {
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
  const [tierId, setTierId] = useState(savedInitial?.tierId || 'local_body');
  const [pathwayId, setPathwayId] = useState(
    savedInitial?.pathwayId || 'service_eligibility'
  );
  const [beneficiaryId, setBeneficiaryId] = useState(
    savedInitial?.beneficiaryId || 'child_1y_3y'
  );
  const [aspirationalDistrict, setAspirationalDistrict] = useState(
    savedInitial?.aspirationalDistrict || 'unknown'
  );
  const [serviceDate, setServiceDate] = useState(savedInitial?.serviceDate || '');
  const [checkedDocIds, setCheckedDocIds] = useState(
    savedInitial?.checkedDocIds || []
  );

  const [consentGiven, setConsentGiven] = useState(
    savedInitial?.consentGiven === true
  );
  const [notes, setNotes] = useState(savedInitial?.notes || '');
  const [authorityNote, setAuthorityNote] = useState(
    savedInitial?.authorityNote || ''
  );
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
      resolveAnganwadiPathway({
        jurisdictionId,
        tierId,
        pathwayId,
        beneficiaryId,
        aspirationalDistrict,
      }),
    [jurisdictionId, tierId, pathwayId, beneficiaryId, aspirationalDistrict]
  );

  const checklist = useMemo(() => buildEvidenceChecklist(pathwayId), [pathwayId]);

  const milestoneResult = useMemo(
    () => estimateFollowUpMilestones(serviceDate, pathwayId),
    [serviceDate, pathwayId]
  );

  const privacyCheck = useMemo(
    () => validateDraftPrivacy({ notes, authorityNote }),
    [notes, authorityNote]
  );

  useEffect(() => {
    if (!consentGiven) return;
    saveGuideState(
      {
        jurisdictionId,
        tierId,
        pathwayId,
        beneficiaryId,
        aspirationalDistrict,
        serviceDate,
        checkedDocIds,
        notes,
        authorityNote,
      },
      { consentGiven: true }
    );
  }, [
    consentGiven,
    jurisdictionId,
    tierId,
    pathwayId,
    beneficiaryId,
    aspirationalDistrict,
    serviceDate,
    checkedDocIds,
    notes,
    authorityNote,
  ]);

  const handleToggleDoc = (id) => {
    setCheckedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleEnableConsent = () => {
    setConsentGiven(true);
    const saved = saveGuideState(
      {
        jurisdictionId,
        tierId,
        pathwayId,
        beneficiaryId,
        aspirationalDistrict,
        serviceDate,
        checkedDocIds,
        notes,
        authorityNote,
      },
      { consentGiven: true }
    );
    setSaveMessage(
      saved.saved
        ? `Draft saving enabled (${saved.storageMode}).${
            saved.redactedFields.length > 0
              ? ` Sensitive fields auto-redacted: ${saved.redactedFields.join(', ')}.`
              : ''
          }`
        : 'Could not save draft locally.'
    );
  };

  const handleClearDraft = () => {
    setConsentGiven(false);
    setNotes('');
    setAuthorityNote('');
    setServiceDate('');
    setCheckedDocIds([]);
    clearGuideState();
    setSaveMessage('Consent withdrawn and saved browser draft deleted.');
  };

  const handleExportTxt = () => {
    const content = buildExportText({
      routing,
      checklist,
      checkedDocIds,
      milestones: milestoneResult.milestones,
      notes,
      authorityNote,
    });
    downloadTextFile(
      'anganwadi-nutrition-entitlement-guide.txt',
      content,
      'text/plain;charset=utf-8'
    );
  };

  const handleExportJson = () => {
    const content = buildExportJson({
      routing,
      checkedDocIds,
      milestones: milestoneResult.milestones,
      notes,
      authorityNote,
    });
    downloadTextFile(
      'anganwadi-nutrition-entitlement-guide.json',
      content,
      'application/json;charset=utf-8'
    );
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <main className="asng-shell">
      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badgeText}
        badgeType="accent"
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Anganwadi Service & Nutrition Guide' },
        ]}
      />

      <section className="asng-disclaimer" aria-label={copy.disclaimerHeading}>
        <strong>{copy.disclaimerHeading}</strong>
        <p>{copy.disclaimerBody}</p>
      </section>

      {!isOnline && (
        <div className="asng-callout asng-callout--warning" role="status" aria-live="polite">
          {copy.offlineNotice}
        </div>
      )}

      <div className="asng-toolbar">
        <div className="asng-field asng-field--inline">
          <label htmlFor="asng-lang">{copy.languageLabel}</label>
          <select
            id="asng-lang"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
        </div>

        <div className="asng-field asng-field--inline">
          <label htmlFor="asng-view-state">{copy.viewStateLabel}</label>
          <select
            id="asng-view-state"
            value={viewState}
            onChange={(e) => setViewState(e.target.value)}
          >
            <option value="ready">Ready</option>
            <option value="loading">Loading</option>
            <option value="empty">Empty</option>
            <option value="error">Error</option>
          </select>
        </div>

        <div className="asng-toolbar__actions">
          <button type="button" className="asng-btn" onClick={handleExportTxt}>
            {copy.actions.exportTxt}
          </button>
          <button type="button" className="asng-btn" onClick={handleExportJson}>
            {copy.actions.exportJson}
          </button>
          <button
            type="button"
            className="asng-btn"
            onClick={() => typeof window !== 'undefined' && window.print?.()}
          >
            {copy.actions.print}
          </button>
        </div>
      </div>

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
          actionLabel={copy.actions.resetView}
          onAction={() => setViewState('ready')}
        />
      )}

      {viewState === 'error' && (
        <ErrorState
          title={copy.states.errorTitle}
          message={copy.states.errorMessage}
          errorCode="LOCAL_PREVIEW"
          retryLabel={copy.actions.resetView}
          onRetry={() => setViewState('ready')}
        />
      )}

      {viewState === 'ready' && (
        <>
          <div
            className="asng-tablist"
            role="tablist"
            aria-label="Anganwadi guide sections"
          >
            {TAB_KEYS.map((key, idx) => {
              const isSelected = activeTab === key;
              return (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`asng-tab-${key}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`asng-panel-${key}`}
                  tabIndex={isSelected ? 0 : -1}
                  className={`asng-tab${isSelected ? ' is-active' : ''}`}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {copy.tabs[key]}
                </button>
              );
            })}
          </div>

          <div
            id={`asng-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`asng-tab-${activeTab}`}
            className="asng-tabpanel"
          >
            {activeTab === 'route' && (
              <section className="asng-panel">
                <div className="asng-controls-grid">
                  <div className="asng-field">
                    <label htmlFor="asng-jurisdiction">{copy.controls.jurisdiction}</label>
                    <select
                      id="asng-jurisdiction"
                      value={jurisdictionId}
                      onChange={(e) => setJurisdictionId(e.target.value)}
                    >
                      {JURISDICTION_PROFILES.map((j) => (
                        <option key={j.id} value={j.id}>{j.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="asng-field">
                    <label htmlFor="asng-tier">{copy.controls.tier}</label>
                    <select
                      id="asng-tier"
                      value={tierId}
                      onChange={(e) => setTierId(e.target.value)}
                    >
                      {TIER_OPTIONS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {lang === 'hi' ? t.labelHi : t.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="asng-field">
                    <label htmlFor="asng-pathway">{copy.controls.pathway}</label>
                    <select
                      id="asng-pathway"
                      value={pathwayId}
                      onChange={(e) => setPathwayId(e.target.value)}
                    >
                      {PATHWAY_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {lang === 'hi' ? p.labelHi : p.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="asng-field">
                    <label htmlFor="asng-beneficiary">{copy.controls.beneficiary}</label>
                    <select
                      id="asng-beneficiary"
                      value={beneficiaryId}
                      onChange={(e) => setBeneficiaryId(e.target.value)}
                    >
                      {BENEFICIARY_CATEGORIES.map((b) => (
                        <option key={b.id} value={b.id}>
                          {lang === 'hi' ? b.labelHi : b.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {routing.beneficiary.aspirationalOnly && (
                  <div className="asng-field">
                    <label htmlFor="asng-aspirational">{copy.controls.aspirationalDistrict}</label>
                    <select
                      id="asng-aspirational"
                      value={aspirationalDistrict}
                      onChange={(e) => setAspirationalDistrict(e.target.value)}
                    >
                      <option value="unknown">{copy.controls.aspirationalUnknown}</option>
                      <option value="yes">{copy.controls.aspirationalYes}</option>
                      <option value="no">{copy.controls.aspirationalNo}</option>
                    </select>
                  </div>
                )}

                <div className="asng-summary-card">
                  <div className="asng-card__header">
                    <h2>{lang === 'hi' ? routing.pathway.labelHi : routing.pathway.labelEn}</h2>
                    <StatusBadge
                      status={routing.provenance.freshnessStatus}
                      label={routing.provenance.freshnessBadge}
                    />
                  </div>
                  <p>{lang === 'hi' ? routing.pathway.summaryHi : routing.pathway.summaryEn}</p>
                  <dl className="asng-dl">
                    <div>
                      <dt>Competent Authority</dt>
                      <dd>{routing.competentAuthority}</dd>
                    </div>
                    <div>
                      <dt>Statutory Fee</dt>
                      <dd>{routing.feeNote}</dd>
                    </div>
                    <div>
                      <dt>Timeline / Deadline Note</dt>
                      <dd>{routing.deadlineNote}</dd>
                    </div>
                    <div>
                      <dt>Jurisdiction Note</dt>
                      <dd>{routing.jurisdiction.portalNote}</dd>
                    </div>
                  </dl>
                </div>

                {routing.foodAllowanceNotice && (
                  <p className="asng-callout asng-callout--warning" role="note">
                    {routing.foodAllowanceNotice}
                  </p>
                )}

                {routing.warnings.length > 0 && (
                  <div className="asng-callout asng-callout--warning" role="note">
                    <strong>Important verification notes:</strong>
                    <ul>
                      {routing.warnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <EntitlementVsAvailabilityCard
                  routing={routing}
                  copy={copy}
                  lang={lang}
                />

                <ProvenanceBox provenance={routing.provenance} copy={copy} />

                <section className="asng-consent-box" aria-labelledby="asng-consent-heading">
                  <h3 id="asng-consent-heading">{copy.sections.consentHeading}</h3>
                  <p className="asng-small">
                    Zero data is saved to <code>localStorage</code> unless you click{' '}
                    <strong>{copy.actions.saveConsent}</strong>. Sensitive child/family identifiers
                    (Aadhaar, PAN, phone, email, OTP, DOB, RCH/ration-card IDs, names) are automatically
                    redacted before saving or exporting.
                  </p>
                  <div className="asng-controls-grid">
                    <div className="asng-field">
                      <label htmlFor="asng-authority-note">
                        {copy.sections.authorityNoteLabel}
                      </label>
                      <input
                        id="asng-authority-note"
                        type="text"
                        value={authorityNote}
                        onChange={(e) => setAuthorityNote(e.target.value)}
                        placeholder="e.g., Block ICDS Project Office"
                      />
                    </div>
                    <div className="asng-field">
                      <label htmlFor="asng-notes">{copy.sections.notesLabel}</label>
                      <textarea
                        id="asng-notes"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="e.g., Check weekly THR distribution board"
                      />
                    </div>
                  </div>
                  {!privacyCheck.safe && (
                    <p className="asng-callout asng-callout--error" role="alert">
                      Sensitive data detected in{' '}
                      {privacyCheck.flaggedFields
                        .map((f) => `${f.field} (${f.categories.join(', ')})`)
                        .join('; ')}
                      . Values are not echoed and will be redacted on save or export.
                    </p>
                  )}
                  <div className="asng-toolbar__actions">
                    {!consentGiven ? (
                      <button
                        type="button"
                        className="asng-btn asng-btn--primary"
                        onClick={handleEnableConsent}
                      >
                        {copy.actions.saveConsent}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="asng-btn"
                        onClick={handleClearDraft}
                      >
                        {copy.actions.clearDraft}
                      </button>
                    )}
                  </div>
                  {saveMessage && (
                    <p className="asng-small" role="status" aria-live="polite">
                      {saveMessage}
                    </p>
                  )}
                </section>
              </section>
            )}

            {activeTab === 'docs' && (
              <EvidenceChecklistPanel
                checklist={checklist}
                checkedDocIds={checkedDocIds}
                onToggleDoc={handleToggleDoc}
                copy={copy}
              />
            )}

            {activeTab === 'followUp' && (
              <FollowUpTrackerPanel
                serviceDate={serviceDate}
                onChangeServiceDate={setServiceDate}
                milestoneResult={milestoneResult}
                copy={copy}
              />
            )}

            {activeTab === 'stages' && <StagesAndStatusPanel copy={copy} />}

            {activeTab === 'escalation' && (
              <EscalationPanel routing={routing} copy={copy} />
            )}

            {activeTab === 'sources' && <SourcesPanel copy={copy} />}

            {activeTab === 'correction' && <CorrectionReportPanel copy={copy} />}

            {activeTab === 'glossary' && <GlossaryPanel copy={copy} />}
          </div>
        </>
      )}

      <footer className="asng-footer">
        <p>
          Reference date: {GUIDE_META.referenceDate} • {GUIDE_META.officialFeeNotice}
        </p>
      </footer>
    </main>
  );
}
