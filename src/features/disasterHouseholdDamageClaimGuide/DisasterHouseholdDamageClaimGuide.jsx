/**
 * @file DisasterHouseholdDamageClaimGuide.jsx
 * @description Responsive, accessible, jurisdiction-aware multi-hazard workflow
 * for Disaster Relief Household Damage Assessment and Claim Guide (#7322).
 *
 * Independent informational platform only — not affiliated with any government
 * agency, no live status integration, no guarantees of eligibility or relief.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  DAMAGE_TYPE_OPTIONS,
  GUIDE_META,
  HAZARD_OPTIONS,
  JURISDICTION_PROFILES,
  OUTCOME_OPTIONS,
  PATHWAY_OPTIONS,
  TIER_OPTIONS,
} from './catalog.js';
import {
  buildEvidenceChecklist,
  buildExportPayload,
  buildExportText,
  getEscalationLadder,
  getStagesWithProvenance,
  resolveClaimPathway,
} from './engine.js';
import {
  AssessmentStagesPanel,
  CorrectionReportPanel,
  EscalationPanel,
  EvidenceChecklistPanel,
  GlossaryPanel,
  ProvenanceMeta,
  SafeOfficialLink,
  SourcesPanel,
  StatusBadge,
} from './GuidePanels.jsx';
import { clearDraft, loadDraft, saveDraft } from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'checklist',
  'stages',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

function downloadLocalFile(filename, content, mimeType) {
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

export default function DisasterHouseholdDamageClaimGuide({
  initialViewState = 'ready',
} = {}) {
  const initialDraft = useMemo(() => loadDraft(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('route');
  const [viewState, setViewState] = useState(initialViewState);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );

  const [jurisdictionId, setJurisdictionId] = useState(
    initialDraft?.jurisdictionId || 'national_central',
  );
  const [tierId, setTierId] = useState(initialDraft?.tierId || 'local_body');
  const [hazardId, setHazardId] = useState(
    initialDraft?.hazardId || 'flood_inundation',
  );
  const [pathwayId, setPathwayId] = useState(
    initialDraft?.pathwayId || 'report_damage',
  );
  const [damageTypeId, setDamageTypeId] = useState(
    initialDraft?.damageTypeId || 'kutcha_or_pucca_house',
  );
  const [outcomeId, setOutcomeId] = useState(
    initialDraft?.outcomeId || 'none_yet',
  );
  const [checkedIds, setCheckedIds] = useState(
    Array.isArray(initialDraft?.checkedIds) ? initialDraft.checkedIds : [],
  );
  const [note, setNote] = useState(initialDraft?.note || '');
  const [consent, setConsent] = useState(initialDraft?.consent === true);
  const [feedback, setFeedback] = useState(null);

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

  const resolved = useMemo(
    () =>
      resolveClaimPathway({
        jurisdictionId,
        tierId,
        hazardId,
        pathwayId,
        damageTypeId,
        outcomeId,
      }),
    [jurisdictionId, tierId, hazardId, pathwayId, damageTypeId, outcomeId],
  );

  const checklist = useMemo(
    () => buildEvidenceChecklist({ hazardId, damageTypeId, pathwayId }),
    [hazardId, damageTypeId, pathwayId],
  );

  const stages = useMemo(() => getStagesWithProvenance(), []);
  const escalationSteps = useMemo(
    () => getEscalationLadder({ outcomeId }),
    [outcomeId],
  );

  const persistIfConsented = (nextState, nextConsent = consent) => {
    if (!nextConsent) return;
    const res = saveDraft(nextState, { consent: true });
    if (res.saved) {
      setFeedback({
        kind: 'success',
        text:
          res.storage === 'localStorage'
            ? '[SUCCESS] Draft saved locally in this browser with sensitive-data redaction.'
            : '[SUCCESS] Browser storage unavailable; draft kept temporarily in memory only.',
      });
    }
  };

  const currentSelection = {
    jurisdictionId,
    tierId,
    hazardId,
    pathwayId,
    damageTypeId,
    outcomeId,
    checkedIds,
    note,
  };

  const handleConsentChange = (checked) => {
    setConsent(checked);
    if (checked) {
      persistIfConsented(currentSelection, true);
    } else {
      clearDraft();
      setFeedback({
        kind: 'info',
        text: 'Consent withdrawn. Saved local draft has been deleted from this browser.',
      });
    }
  };

  const handleToggleChecklist = (id) => {
    const next = checkedIds.includes(id)
      ? checkedIds.filter((item) => item !== id)
      : [...checkedIds, id];
    setCheckedIds(next);
    persistIfConsented({ ...currentSelection, checkedIds: next });
  };

  const handleResetChecklist = () => {
    setCheckedIds([]);
    persistIfConsented({ ...currentSelection, checkedIds: [] });
  };

  const handleClearAll = () => {
    clearDraft();
    setConsent(false);
    setCheckedIds([]);
    setNote('');
    setFeedback({
      kind: 'info',
      text: 'Cleared saved local draft, checklist ticks, and reminder note.',
    });
  };

  const handleExportTxt = () => {
    const text = buildExportText({
      selection: {
        jurisdictionId,
        tierId,
        hazardId,
        pathwayId,
        damageTypeId,
        outcomeId,
      },
      checkedIds,
      note,
    });
    downloadLocalFile(
      'disaster-damage-claim-guide-summary.txt',
      text,
      'text/plain;charset=utf-8',
    );
    setFeedback({
      kind: 'success',
      text: '[SUCCESS] Exported redacted plain-text summary locally. Nothing was transmitted.',
    });
  };

  const handleExportJson = () => {
    const payload = buildExportPayload({
      selection: {
        jurisdictionId,
        tierId,
        hazardId,
        pathwayId,
        damageTypeId,
        outcomeId,
      },
      checkedIds,
      note,
    });
    downloadLocalFile(
      'disaster-damage-claim-guide-summary.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    setFeedback({
      kind: 'success',
      text: '[SUCCESS] Exported redacted JSON summary locally. Nothing was transmitted.',
    });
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
      tabRefs.current[nextKey]?.focus();
    }
  };

  return (
    <div className="dhdc-page">
      <div className="dhdc-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badgeText}
          badgeType="warning"
          title={copy.title}
          subtitle={copy.subtitle}
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Disaster Damage Claim Guide' },
          ]}
        >
          <div className="dhdc-toolbar" aria-label="Guide display controls">
            <div role="group" aria-label="Language" className="dhdc-segmented">
              {SUPPORTED_LANGUAGES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  className={`dhdc-btn dhdc-btn--chip${lang === item.code ? ' is-active' : ''}`}
                  aria-pressed={lang === item.code}
                  onClick={() => setLang(item.code)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div role="group" aria-label={copy.statePreviewLabel} className="dhdc-segmented">
              {[
                ['ready', copy.stateReady],
                ['loading', copy.stateLoading],
                ['empty', copy.stateEmpty],
                ['error', copy.stateError],
              ].map(([stateKey, stateLabel]) => (
                <button
                  key={stateKey}
                  type="button"
                  className={`dhdc-btn dhdc-btn--chip${viewState === stateKey ? ' is-active' : ''}`}
                  aria-pressed={viewState === stateKey}
                  onClick={() => setViewState(stateKey)}
                >
                  {stateLabel}
                </button>
              ))}
            </div>
          </div>
        </StandardPageHeader>

        {!isOnline && (
          <div className="dhdc-callout dhdc-callout--warning" role="status" aria-live="polite">
            {copy.offlineBanner}
          </div>
        )}

        <section
          aria-labelledby="dhdc-emergency-heading"
          className="dhdc-split-banner"
        >
          <h2 id="dhdc-emergency-heading" className="dhdc-sr-only">
            {copy.emergencyHeading}
          </h2>
          <div className="dhdc-split-banner__box dhdc-split-banner__box--emergency">
            <span className="dhdc-badge dhdc-badge--emergency">[EMERGENCY — CALL 112]</span>
            <h3>{copy.emergencyTitle}</h3>
            <p>{copy.emergencyBody}</p>
            <SafeOfficialLink
              url="https://sachet.ndma.gov.in/"
              label="NDMA SACHET Live Hazard Alerts"
            />
          </div>
          <div className="dhdc-split-banner__box dhdc-split-banner__box--claim">
            <span className="dhdc-badge dhdc-badge--info">[INFORMATION ONLY — NO GUARANTEE]</span>
            <h3>{copy.claimTitle}</h3>
            <p>{copy.claimBody}</p>
            <span className="dhdc-muted">
              Reference snapshot: {GUIDE_META.referenceDate} · Version {GUIDE_META.version}
            </span>
          </div>
        </section>

        {viewState === 'loading' && (
          <LoadingState
            title="Loading disaster relief workflow"
            message="Preparing bundled multi-hazard guidance and official source metadata..."
          />
        )}

        {viewState === 'empty' && (
          <EmptyState
            title="No local scenario selected"
            message="This empty preview illustrates how the guide behaves when no records or local drafts are loaded."
            actionLabel="Return to interactive guide"
            onAction={() => setViewState('ready')}
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to display live portal data"
            errorCode="NO_LIVE_FEED"
            message="External portal status is unavailable. All static guidance and checklists remain safely available offline."
            retryLabel="Restore offline guide"
            onRetry={() => setViewState('ready')}
          />
        )}

        {viewState === 'ready' && (
          <>
            <section
              aria-labelledby="dhdc-controls-heading"
              className="dhdc-card dhdc-no-print"
            >
              <h2 id="dhdc-controls-heading">{copy.controlsHeading}</h2>
              <div className="dhdc-controls-grid">
                <div className="dhdc-field">
                  <label htmlFor="dhdc-state">{copy.stateLabel}</label>
                  <select
                    id="dhdc-state"
                    value={jurisdictionId}
                    onChange={(e) => {
                      setJurisdictionId(e.target.value);
                      persistIfConsented({ ...currentSelection, jurisdictionId: e.target.value });
                    }}
                  >
                    {JURISDICTION_PROFILES.map((j) => (
                      <option key={j.id} value={j.id}>{j.label}</option>
                    ))}
                  </select>
                </div>

                <div className="dhdc-field">
                  <label htmlFor="dhdc-tier">{copy.tierLabel}</label>
                  <select
                    id="dhdc-tier"
                    value={tierId}
                    onChange={(e) => {
                      setTierId(e.target.value);
                      persistIfConsented({ ...currentSelection, tierId: e.target.value });
                    }}
                  >
                    {TIER_OPTIONS.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </div>

                <div className="dhdc-field">
                  <label htmlFor="dhdc-hazard">{copy.hazardLabel}</label>
                  <select
                    id="dhdc-hazard"
                    value={hazardId}
                    onChange={(e) => {
                      setHazardId(e.target.value);
                      persistIfConsented({ ...currentSelection, hazardId: e.target.value });
                    }}
                  >
                    {HAZARD_OPTIONS.map((h) => (
                      <option key={h.id} value={h.id}>{h.label}</option>
                    ))}
                  </select>
                </div>

                <div className="dhdc-field">
                  <label htmlFor="dhdc-pathway">{copy.pathwayLabel}</label>
                  <select
                    id="dhdc-pathway"
                    value={pathwayId}
                    onChange={(e) => {
                      setPathwayId(e.target.value);
                      persistIfConsented({ ...currentSelection, pathwayId: e.target.value });
                    }}
                  >
                    {PATHWAY_OPTIONS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </div>

                <div className="dhdc-field">
                  <label htmlFor="dhdc-damage">{copy.damageTypeLabel}</label>
                  <select
                    id="dhdc-damage"
                    value={damageTypeId}
                    onChange={(e) => {
                      setDamageTypeId(e.target.value);
                      persistIfConsented({ ...currentSelection, damageTypeId: e.target.value });
                    }}
                  >
                    {DAMAGE_TYPE_OPTIONS.map((d) => (
                      <option key={d.id} value={d.id}>{d.label}</option>
                    ))}
                  </select>
                </div>

                <div className="dhdc-field">
                  <label htmlFor="dhdc-outcome">{copy.outcomeLabel}</label>
                  <select
                    id="dhdc-outcome"
                    value={outcomeId}
                    onChange={(e) => {
                      setOutcomeId(e.target.value);
                      persistIfConsented({ ...currentSelection, outcomeId: e.target.value });
                    }}
                  >
                    {OUTCOME_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>{o.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            <div className="dhdc-tablist-wrap dhdc-no-print">
              <div role="tablist" aria-label="Claim guide sections" className="dhdc-tablist">
                {TAB_KEYS.map((key, index) => (
                  <button
                    key={key}
                    ref={(el) => { tabRefs.current[key] = el; }}
                    id={`dhdc-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === key}
                    aria-controls={`dhdc-panel-${key}`}
                    tabIndex={activeTab === key ? 0 : -1}
                    className={`dhdc-tab${activeTab === key ? ' is-active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {copy.tabs[key]}
                  </button>
                ))}
              </div>
            </div>

            <div
              id={`dhdc-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`dhdc-tab-${activeTab}`}
              tabIndex={0}
            >
              {activeTab === 'route' && (
                <section aria-labelledby="dhdc-route-heading" className="dhdc-card">
                  <div className="dhdc-card__header">
                    <div>
                      <h2 id="dhdc-route-heading">
                        {resolved.jurisdiction.label} — {resolved.hazard.label}
                      </h2>
                      <p className="dhdc-muted">{resolved.pathway.summary}</p>
                    </div>
                    <StatusBadge status={resolved.primarySource.effectiveStatus} />
                  </div>

                  <div className="dhdc-callout dhdc-callout--warning">
                    {copy.noLiveStatusNote}
                  </div>

                  {resolved.warnings.length > 0 && (
                    <ul className="dhdc-warnings" aria-label="Data and eligibility caveats">
                      {resolved.warnings.map((w, idx) => (
                        <li key={`${w.code}-${idx}`} className="dhdc-callout dhdc-callout--warning">
                          <strong>{w.code}</strong> {w.message}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="dhdc-info-grid">
                    <article className="dhdc-subcard">
                      <h3>Competent Authority ({resolved.tier.shortLabel})</h3>
                      <p><strong>{resolved.tier.authorityName}</strong></p>
                      <p>{resolved.tier.roleSummary}</p>
                      <p><strong>Fee disclosure:</strong> {resolved.jurisdiction.feeDisclosure}</p>
                      <p><strong>Deadline disclosure:</strong> {resolved.jurisdiction.deadlineDisclosure}</p>
                      <ProvenanceMeta source={resolved.tierSource} compact />
                    </article>

                    <article className="dhdc-subcard">
                      <h3>Hazard Guidance: {resolved.hazard.label}</h3>
                      <p><strong>Emergency first:</strong> {resolved.hazard.emergencyNote}</p>
                      <p><strong>Assessment focus:</strong> {resolved.hazard.assessmentNuance}</p>
                      <p><strong>Variation warning:</strong> {resolved.hazard.variationWarning}</p>
                      <ProvenanceMeta source={resolved.hazardSource} compact />
                    </article>

                    <article className="dhdc-subcard">
                      <h3>Official Portals for {resolved.jurisdiction.label}</h3>
                      <p><strong>SDMA / State office:</strong> {resolved.jurisdiction.sdmaName}</p>
                      <p className="dhdc-muted">{resolved.jurisdiction.caveat}</p>
                      <ProvenanceMeta source={resolved.primarySource} compact />
                      <ProvenanceMeta source={resolved.grievanceSource} compact />
                    </article>
                  </div>

                  <section aria-labelledby="dhdc-eligibility-heading" className="dhdc-subcard">
                    <h3 id="dhdc-eligibility-heading">
                      Indicative Eligibility Factors (Not a Guarantee)
                    </h3>
                    <ul className="dhdc-elig-list">
                      {resolved.eligibilityFactors.map((factor) => (
                        <li key={factor.id}>
                          <strong>{factor.factor}:</strong> {factor.explanation}{' '}
                          <span className="dhdc-muted">({factor.guaranteeStatus})</span>
                          <ProvenanceMeta source={factor.source} compact />
                        </li>
                      ))}
                    </ul>
                  </section>
                </section>
              )}

              {activeTab === 'checklist' && (
                <EvidenceChecklistPanel
                  items={checklist}
                  checkedIds={checkedIds}
                  onToggleItem={handleToggleChecklist}
                  onResetTicks={handleResetChecklist}
                />
              )}

              {activeTab === 'stages' && (
                <AssessmentStagesPanel stages={stages} />
              )}

              {activeTab === 'escalation' && (
                <EscalationPanel
                  steps={escalationSteps}
                  outcome={resolved.outcome}
                  outcomeSource={resolved.outcomeSource}
                />
              )}

              {activeTab === 'sources' && <SourcesPanel />}

              {activeTab === 'correction' && <CorrectionReportPanel />}

              {activeTab === 'glossary' && <GlossaryPanel />}
            </div>

            <section
              aria-labelledby="dhdc-save-heading"
              className="dhdc-card dhdc-no-print"
            >
              <h2 id="dhdc-save-heading">Privacy-Safe Local Notes & Export</h2>
              <div className="dhdc-field">
                <label htmlFor="dhdc-note">{copy.noteLabel}</label>
                <textarea
                  id="dhdc-note"
                  rows={3}
                  value={note}
                  placeholder={copy.notePlaceholder}
                  onChange={(e) => {
                    setNote(e.target.value);
                    persistIfConsented({ ...currentSelection, note: e.target.value });
                  }}
                />
              </div>

              <div className="dhdc-consent">
                <input
                  id="dhdc-consent"
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => handleConsentChange(e.target.checked)}
                />
                <label htmlFor="dhdc-consent">{copy.consentLabel}</label>
              </div>

              <div className="dhdc-actions">
                <button type="button" className="dhdc-btn dhdc-btn--primary" onClick={handleExportTxt}>
                  {copy.exportTxt}
                </button>
                <button type="button" className="dhdc-btn dhdc-btn--secondary" onClick={handleExportJson}>
                  {copy.exportJson}
                </button>
                <button
                  type="button"
                  className="dhdc-btn dhdc-btn--secondary"
                  onClick={() => typeof window !== 'undefined' && window.print?.()}
                >
                  {copy.printGuide}
                </button>
                <button type="button" className="dhdc-btn dhdc-btn--danger" onClick={handleClearAll}>
                  {copy.clearSaved}
                </button>
              </div>

              {feedback && (
                <div
                  className={`dhdc-callout dhdc-callout--${feedback.kind === 'success' ? 'success' : 'info'}`}
                  role="status"
                  aria-live="polite"
                >
                  {feedback.text}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
