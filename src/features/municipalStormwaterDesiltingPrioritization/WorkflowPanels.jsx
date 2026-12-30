/**
 * @file WorkflowPanels.jsx
 * @description 5-step citizen preparation workflow for Municipal Stormwater Asset
 * Inventory and Catchment-Level Desilting Prioritization (#5794).
 * Includes draft recovery banner, step validation, automatic PII redaction,
 * duplicate detection, auditable local status transitions, escalation guidance,
 * print-friendly packet preview, and TXT/JSON download.
 */

import { useMemo, useState } from 'react';
import {
  CITIZEN_CHECKLIST_ITEMS,
  ESCALATION_LADDER,
  SOURCE_DOCUMENTS,
} from './catalog.js';
import {
  buildCitizenPacketJson,
  buildCitizenPacketText,
  computeCatchmentPriorityScore,
  getDistrictOptions,
  getMunicipalityOptions,
  getStateOptions,
  validateDraftStep,
} from './engine.js';
import { getSafeHttpsUrl, redactSensitiveText } from './privacy.js';
import {
  ALLOWED_PACKET_TRANSITIONS,
  DEFAULT_REFERENCE_DATE,
  PACKET_STATUSES,
  WORKFLOW_STEPS,
} from './schema.js';

function formatLabel(value) {
  return String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function downloadFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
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

export default function WorkflowPanels({
  language = 'en',
  draft,
  savedPackets = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
  onUpdateDraft,
  onSavePacket,
  onTransitionPacket,
  onTogglePrintPreview,
  storageMode = 'localStorage',
}) {
  const [stepErrors, setStepErrors] = useState([]);
  const [stepWarnings, setStepWarnings] = useState([]);
  const [actionMessage, setActionMessage] = useState('');
  const [transitionNote, setTransitionNote] = useState('');

  const activeStep = draft.activeStep || 1;
  const stateOptions = useMemo(() => getStateOptions(), []);
  const districtOptions = useMemo(() => getDistrictOptions(draft.stateCode), [draft.stateCode]);
  const municipalityOptions = useMemo(
    () => getMunicipalityOptions(draft.stateCode, draft.district),
    [draft.stateCode, draft.district],
  );

  const matchingDocs = useMemo(
    () =>
      SOURCE_DOCUMENTS.filter(
        (doc) => !draft.stateCode || doc.stateCode === draft.stateCode || doc.stateCode === 'IN',
      ),
    [draft.stateCode],
  );

  const livePriorityPreview = useMemo(
    () =>
      computeCatchmentPriorityScore(
        {
          floodRecurrenceScore: draft.publishedFloodRecurrence,
          siltationRatioPct: draft.publishedSiltationRatioPct,
          outfallBottleneckScore: draft.publishedOutfallBottleneck,
          criticalFacilityExposureScore: draft.publishedFacilityExposure,
          lastDesiltedDate: draft.lastDesiltedDate || null,
        },
        referenceDate,
      ),
    [
      draft.publishedFloodRecurrence,
      draft.publishedSiltationRatioPct,
      draft.publishedOutfallBottleneck,
      draft.publishedFacilityExposure,
      draft.lastDesiltedDate,
      referenceDate,
    ],
  );

  const goToStep = (nextStep) => {
    const check = nextStep > activeStep ? validateDraftStep(draft, activeStep) : { valid: true, errors: [], warnings: [] };
    setStepErrors(check.errors);
    setStepWarnings(check.warnings);
    if (!check.valid && nextStep > activeStep) return;
    onUpdateDraft({ activeStep: nextStep });
    setActionMessage('');
  };

  const handleNotesBlur = () => {
    const res = redactSensitiveText(draft.notes || '', 600);
    if (res.redactions.length > 0) {
      onUpdateDraft({
        notes: res.sanitized,
        redactionsApplied: [...new Set([...(draft.redactionsApplied || []), ...res.redactions])],
      });
      setActionMessage(`Privacy guard redacted sensitive pattern(s): ${res.redactions.join(', ')}.`);
    }
  };

  const handleToggleDocument = (docId) => {
    const current = Array.isArray(draft.linkedDocumentIds) ? draft.linkedDocumentIds : [];
    const next = current.includes(docId) ? current.filter((id) => id !== docId) : [...current, docId];
    onUpdateDraft({ linkedDocumentIds: next });
  };

  const handleToggleChecklist = (itemId) => {
    const current = Array.isArray(draft.checklistDone) ? draft.checklistDone : [];
    const next = current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId];
    onUpdateDraft({ checklistDone: next });
  };

  const handleCreatePacket = () => {
    const res = onSavePacket?.();
    if (!res?.ok) {
      setStepErrors(res?.errors || ['Could not validate preparation packet.']);
      setStepWarnings(res?.warnings || []);
      return;
    }
    setStepErrors([]);
    setStepWarnings(res.warnings || []);
    setActionMessage(
      `Saved local-only packet ${res.packet.id}. Not submitted to any government authority.`,
    );
  };

  const latestPacket = savedPackets[0] || null;

  return (
    <div className="msw-stack">
      <section className="msw-panel" aria-labelledby="msw-workflow-heading">
        <div className="msw-panel__header">
          <div>
            <h2 id="msw-workflow-heading">Multi-Step Stormwater Enquiry Preparation Workflow</h2>
            <p className="msw-muted msw-small">
              Storage mode: <strong>{storageMode}</strong>. All drafts stay private on this device and are never sent to government servers.
            </p>
          </div>
          <button type="button" className="msw-btn msw-btn--secondary" onClick={onTogglePrintPreview}>
            Open Print-Friendly Summary
          </button>
        </div>

        <nav aria-label="Workflow steps" className="msw-stepper">
          {WORKFLOW_STEPS.map((step) => (
            <button
              key={step.id}
              type="button"
              className={`msw-step-btn ${activeStep === step.id ? 'is-active' : ''}`}
              aria-current={activeStep === step.id ? 'step' : undefined}
              onClick={() => goToStep(step.id)}
            >
              <span className="msw-step-btn__num">{step.id}</span>
              <span>{language === 'hi' ? step.titleHi : step.titleEn}</span>
            </button>
          ))}
        </nav>

        {stepErrors.length > 0 && (
          <div className="msw-alert msw-alert--danger" role="alert">
            <strong>Fix the following before continuing:</strong>
            <ul>
              {stepErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {stepWarnings.length > 0 && (
          <div className="msw-alert msw-alert--warn" role="status">
            <strong>Helpful warnings:</strong>
            <ul>
              {stepWarnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {actionMessage && (
          <div className="msw-alert msw-alert--ok" role="status" aria-live="polite">
            {actionMessage}
          </div>
        )}

        {activeStep === 1 && (
          <div className="msw-step-body">
            <h3>Step 1: {language === 'hi' ? WORKFLOW_STEPS[0].titleHi : WORKFLOW_STEPS[0].titleEn}</h3>
            <p className="msw-muted">{language === 'hi' ? WORKFLOW_STEPS[0].summaryHi : WORKFLOW_STEPS[0].summaryEn}</p>
            <div className="msw-filter-grid">
              <div className="msw-field">
                <label htmlFor="msw-wf-journey">Citizen Journey</label>
                <select
                  id="msw-wf-journey"
                  value={draft.journeyType}
                  onChange={(e) => onUpdateDraft({ journeyType: e.target.value })}
                >
                  <option value="catchment_desilting_enquiry">Pre-monsoon desilting readiness enquiry</option>
                  <option value="asset_ownership_check">Verify drain ownership (municipal vs PWD/highway)</option>
                  <option value="chronic_blockage_note">Prepare neutral blockage / waterlogging note</option>
                  <option value="rti_record_prep">Prepare Measurement Book / RTI checklist</option>
                </select>
              </div>
              <div className="msw-field">
                <label htmlFor="msw-wf-state">State / UT *</label>
                <select
                  id="msw-wf-state"
                  value={draft.stateCode}
                  onChange={(e) =>
                    onUpdateDraft({
                      stateCode: e.target.value,
                      district: '',
                      municipality: '',
                      linkedDocumentIds: [],
                    })
                  }
                >
                  <option value="">Select state...</option>
                  {stateOptions.map((st) => (
                    <option key={st.stateCode} value={st.stateCode}>
                      {st.stateName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="msw-field">
                <label htmlFor="msw-wf-district">District *</label>
                <select
                  id="msw-wf-district"
                  value={draft.district}
                  disabled={!draft.stateCode}
                  onChange={(e) => onUpdateDraft({ district: e.target.value, municipality: '' })}
                >
                  <option value="">Select district...</option>
                  {districtOptions.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div className="msw-field">
                <label htmlFor="msw-wf-muni">Municipality / Authority *</label>
                <select
                  id="msw-wf-muni"
                  value={draft.municipality}
                  disabled={!draft.stateCode}
                  onChange={(e) => {
                    const selected = municipalityOptions.find((m) => m.municipality === e.target.value);
                    onUpdateDraft({
                      municipality: e.target.value,
                      authorityId: selected ? selected.authorityId : '',
                    });
                  }}
                >
                  <option value="">Select municipality...</option>
                  {municipalityOptions.map((m) => (
                    <option key={m.authorityId} value={m.municipality}>
                      {m.municipality}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="msw-btn-row msw-mt">
              <button type="button" className="msw-btn msw-btn--primary" onClick={() => goToStep(2)}>
                Next: Catchment & Source
              </button>
            </div>
          </div>
        )}

        {activeStep === 2 && (
          <div className="msw-step-body">
            <h3>Step 2: {language === 'hi' ? WORKFLOW_STEPS[1].titleHi : WORKFLOW_STEPS[1].titleEn}</h3>
            <p className="msw-muted">{language === 'hi' ? WORKFLOW_STEPS[1].summaryHi : WORKFLOW_STEPS[1].summaryEn}</p>
            <div className="msw-filter-grid">
              <div className="msw-field">
                <label htmlFor="msw-wf-catchment">Catchment Reference</label>
                <input
                  id="msw-wf-catchment"
                  type="text"
                  value={draft.catchmentId}
                  onChange={(e) => onUpdateDraft({ catchmentId: e.target.value })}
                  placeholder="e.g. cat-bmc-k-west or ward basin label"
                />
              </div>
              <div className="msw-field">
                <label htmlFor="msw-wf-asset-code">Masked Municipal Asset / Drain Code</label>
                <input
                  id="msw-wf-asset-code"
                  type="text"
                  value={draft.assetCode}
                  onChange={(e) => onUpdateDraft({ assetCode: e.target.value })}
                  placeholder="e.g. BMC-SWD-KW-TRK-01 (no PII/GPS)"
                />
              </div>
              <div className="msw-field">
                <label htmlFor="msw-wf-network">Drain Network Type</label>
                <select
                  id="msw-wf-network"
                  value={draft.networkType}
                  onChange={(e) => onUpdateDraft({ networkType: e.target.value })}
                >
                  <option value="stormwater_only">Stormwater only (rain runoff)</option>
                  <option value="combined_drain">Combined drain</option>
                  <option value="unconfirmed_stormwater_vs_sewer">Unconfirmed (stormwater vs sewer)</option>
                </select>
              </div>
            </div>

            <fieldset className="msw-fieldset">
              <legend>Link Official Reference Notices (check active vs superseded/withdrawn)</legend>
              <div className="msw-checkbox-list">
                {matchingDocs.map((doc) => (
                  <label key={doc.documentId} className="msw-checkbox-item">
                    <input
                      type="checkbox"
                      checked={(draft.linkedDocumentIds || []).includes(doc.documentId)}
                      onChange={() => handleToggleDocument(doc.documentId)}
                    />
                    <span>
                      <strong>{doc.title}</strong> ({doc.version}) —{' '}
                      <span className={`msw-badge msw-badge--doc-${doc.lifecycleState}`}>
                        {formatLabel(doc.lifecycleState)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="msw-btn-row msw-mt">
              <button type="button" className="msw-btn msw-btn--secondary" onClick={() => goToStep(1)}>
                Back
              </button>
              <button type="button" className="msw-btn msw-btn--primary" onClick={() => goToStep(3)}>
                Next: Conditions & Inputs
              </button>
            </div>
          </div>
        )}

        {activeStep === 3 && (
          <div className="msw-step-body">
            <h3>Step 3: {language === 'hi' ? WORKFLOW_STEPS[2].titleHi : WORKFLOW_STEPS[2].titleEn}</h3>
            <p className="msw-muted">
              Leave any unpublished municipal parameter blank — never guess zero. Free-text notes automatically redact Aadhaar, PAN, phone, email, OTP, bank/UPI, vehicle plates, door numbers, GPS coordinates, and labeled personal names before local save.
            </p>
            <div className="msw-filter-grid">
              <div className="msw-field">
                <label htmlFor="msw-wf-obs-cat">Observation Category</label>
                <select
                  id="msw-wf-obs-cat"
                  value={draft.observationCategory}
                  onChange={(e) => onUpdateDraft({ observationCategory: e.target.value })}
                >
                  <option value="chronic_silt_accumulation">Chronic silt accumulation</option>
                  <option value="blocked_culvert_inlet">Blocked culvert or inlet grate</option>
                  <option value="uncollected_desilted_silt">Desilted silt left uncollected</option>
                  <option value="post_rain_standing_water">Persistent standing water after rain</option>
                  <option value="missing_published_schedule">Missing published desilting schedule</option>
                </select>
              </div>
              <div className="msw-field">
                <label htmlFor="msw-wf-obs-date">Observed Date (YYYY-MM-DD)</label>
                <input
                  id="msw-wf-obs-date"
                  type="date"
                  value={draft.observedDate}
                  onChange={(e) => onUpdateDraft({ observedDate: e.target.value })}
                />
              </div>
              <div className="msw-field">
                <label htmlFor="msw-wf-last-desilt">Last Published Desilted Date</label>
                <input
                  id="msw-wf-last-desilt"
                  type="date"
                  value={draft.lastDesiltedDate}
                  onChange={(e) => onUpdateDraft({ lastDesiltedDate: e.target.value })}
                />
              </div>
              <div className="msw-field">
                <label htmlFor="msw-wf-flood-score">Published Flood Recurrence (0–100)</label>
                <input
                  id="msw-wf-flood-score"
                  type="number"
                  min="0"
                  max="100"
                  value={draft.publishedFloodRecurrence}
                  onChange={(e) => onUpdateDraft({ publishedFloodRecurrence: e.target.value })}
                  placeholder="Blank if unpublished"
                />
              </div>
              <div className="msw-field">
                <label htmlFor="msw-wf-silt">Published Siltation Ratio % (0–100)</label>
                <input
                  id="msw-wf-silt"
                  type="number"
                  min="0"
                  max="100"
                  value={draft.publishedSiltationRatioPct}
                  onChange={(e) => onUpdateDraft({ publishedSiltationRatioPct: e.target.value })}
                  placeholder="Blank if unpublished"
                />
              </div>
              <div className="msw-field">
                <label htmlFor="msw-wf-outfall">Outfall Bottleneck Score (0–100)</label>
                <input
                  id="msw-wf-outfall"
                  type="number"
                  min="0"
                  max="100"
                  value={draft.publishedOutfallBottleneck}
                  onChange={(e) => onUpdateDraft({ publishedOutfallBottleneck: e.target.value })}
                  placeholder="Blank if unpublished"
                />
              </div>
              <div className="msw-field">
                <label htmlFor="msw-wf-facility">Critical Facility Exposure (0–100)</label>
                <input
                  id="msw-wf-facility"
                  type="number"
                  min="0"
                  max="100"
                  value={draft.publishedFacilityExposure}
                  onChange={(e) => onUpdateDraft({ publishedFacilityExposure: e.target.value })}
                  placeholder="Blank if unpublished"
                />
              </div>
              <div className="msw-field">
                <label htmlFor="msw-wf-standing-hrs">Hours Water Remained Standing</label>
                <input
                  id="msw-wf-standing-hrs"
                  type="number"
                  min="0"
                  value={draft.standingWaterAfterHours}
                  onChange={(e) => onUpdateDraft({ standingWaterAfterHours: e.target.value })}
                  placeholder="Optional observation"
                />
              </div>
            </div>

            <div className="msw-field msw-mt">
              <label htmlFor="msw-wf-notes">Neutral Observation Notes (auto-redacts sensitive identifiers)</label>
              <textarea
                id="msw-wf-notes"
                rows={4}
                value={draft.notes}
                onChange={(e) => onUpdateDraft({ notes: e.target.value })}
                onBlur={handleNotesBlur}
                placeholder="Describe visible drain condition near a public landmark. Do NOT include phone numbers, names, Aadhaar, or house numbers."
              />
            </div>

            {draft.redactionsApplied?.length > 0 && (
              <p className="msw-small msw-notice msw-notice--warn" role="status">
                Privacy redactions recorded: {draft.redactionsApplied.join(', ')}
              </p>
            )}

            <div className="msw-btn-row msw-mt">
              <button type="button" className="msw-btn msw-btn--secondary" onClick={() => goToStep(2)}>
                Back
              </button>
              <button type="button" className="msw-btn msw-btn--primary" onClick={() => goToStep(4)}>
                Next: Review & Escalation
              </button>
            </div>
          </div>
        )}

        {activeStep === 4 && (
          <div className="msw-step-body">
            <h3>Step 4: {language === 'hi' ? WORKFLOW_STEPS[3].titleHi : WORKFLOW_STEPS[3].titleEn}</h3>
            <div className={`msw-notice ${livePriorityPreview.rankable ? 'msw-notice--info' : 'msw-notice--warn'}`}>
              <strong>
                Priority Check:{' '}
                {livePriorityPreview.rankable
                  ? `${livePriorityPreview.score}/100 (${formatLabel(livePriorityPreview.tier)})`
                  : `Insufficient Data — Not Ranked (${livePriorityPreview.coveragePct}% inputs present)`}
              </strong>
              <p className="msw-small">{livePriorityPreview.caveat}</p>
            </div>

            <fieldset className="msw-fieldset">
              <legend>Pre-Enquiry Verification Checklist</legend>
              <div className="msw-checkbox-list">
                {CITIZEN_CHECKLIST_ITEMS.map((item) => (
                  <label key={item.id} className="msw-checkbox-item">
                    <input
                      type="checkbox"
                      checked={(draft.checklistDone || []).includes(item.id)}
                      onChange={() => handleToggleChecklist(item.id)}
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <h4>Official Escalation Ladder (Verify Directly on Government Portals)</h4>
            <ol className="msw-escalation-list">
              {ESCALATION_LADDER.map((step) => {
                const safeUrl = getSafeHttpsUrl(step.url, { officialOnly: true });
                return (
                  <li key={step.level} className="msw-card">
                    <strong>{step.level}</strong>
                    <p className="msw-small">{step.whenToUse}</p>
                    <p className="msw-small"><strong>Official Channel:</strong> {step.officialChannel}</p>
                    <p className="msw-small msw-muted">{step.note}</p>
                    {safeUrl && (
                      <a className="msw-link" href={safeUrl} target="_blank" rel="noopener noreferrer">
                        Open Official Portal ↗
                      </a>
                    )}
                  </li>
                );
              })}
            </ol>

            <div className="msw-btn-row msw-mt">
              <button type="button" className="msw-btn msw-btn--secondary" onClick={() => goToStep(3)}>
                Back
              </button>
              <button type="button" className="msw-btn msw-btn--primary" onClick={handleCreatePacket}>
                Validate & Save Local Packet
              </button>
            </div>
          </div>
        )}

        {activeStep === 5 && (
          <div className="msw-step-body">
            <h3>Step 5: {language === 'hi' ? WORKFLOW_STEPS[4].titleHi : WORKFLOW_STEPS[4].titleEn}</h3>
            {savedPackets.length === 0 ? (
              <p className="msw-muted">
                No local preparation packets saved yet. Complete Steps 1–4 and select “Validate & Save Local Packet”.
              </p>
            ) : (
              <div className="msw-stack">
                {savedPackets.map((pkt) => {
                  const allowedNext = ALLOWED_PACKET_TRANSITIONS[pkt.status] || [];
                  return (
                    <article key={pkt.id} className="msw-card">
                      <div className="msw-panel__header">
                        <div>
                          <h4>
                            Local Packet <code>{pkt.id}</code>
                          </h4>
                          <p className="msw-small msw-muted">
                            Jurisdiction: <code>{pkt.jurisdictionKey}</code> · Asset: <code>{pkt.assetCode}</code> · Status:{' '}
                            <strong>{formatLabel(pkt.status)}</strong> (local only, NOT government status)
                          </p>
                        </div>
                        <div className="msw-btn-row">
                          <button
                            type="button"
                            className="msw-btn msw-btn--secondary"
                            onClick={() =>
                              downloadFile(`${pkt.id}.txt`, buildCitizenPacketText(pkt), 'text/plain;charset=utf-8')
                            }
                          >
                            Download TXT
                          </button>
                          <button
                            type="button"
                            className="msw-btn msw-btn--secondary"
                            onClick={() =>
                              downloadFile(`${pkt.id}.json`, buildCitizenPacketJson(pkt), 'application/json')
                            }
                          >
                            Download JSON
                          </button>
                        </div>
                      </div>

                      {pkt.duplicateWarning && (
                        <p className="msw-small msw-notice msw-notice--warn" role="alert">
                          {pkt.duplicateWarning}
                        </p>
                      )}
                      {pkt.redactionsApplied?.length > 0 && (
                        <p className="msw-small msw-muted">
                          Redacted tokens before save: {pkt.redactionsApplied.join(', ')}
                        </p>
                      )}
                      <p className="msw-small">{pkt.notes || 'No observation notes provided.'}</p>

                      {allowedNext.length > 0 && (
                        <div className="msw-transition-box">
                          <div className="msw-field">
                            <label htmlFor={`msw-note-${pkt.id}`}>Optional transition note (source/reason)</label>
                            <input
                              id={`msw-note-${pkt.id}`}
                              type="text"
                              value={transitionNote}
                              onChange={(e) => setTransitionNote(e.target.value)}
                              placeholder="e.g. Logged manually on official BMC portal"
                            />
                          </div>
                          <div className="msw-btn-row">
                            {allowedNext.map((nextStatus) => (
                              <button
                                key={nextStatus}
                                type="button"
                                className="msw-btn msw-btn--secondary"
                                onClick={() => {
                                  onTransitionPacket?.(pkt.id, nextStatus, transitionNote);
                                  setTransitionNote('');
                                }}
                              >
                                Mark: {formatLabel(nextStatus)}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <h5>Auditable Event History (Source-Attributed, Local Only)</h5>
                      <ol className="msw-audit-list">
                        {(pkt.auditEvents || []).map((evt) => (
                          <li key={evt.eventId} className="msw-small">
                            <strong>{evt.action}</strong> → <code>{evt.toStatus}</code> ({evt.actorRole}) ·{' '}
                            <span>{evt.timestamp}</span>
                            <br />
                            <span className="msw-muted">Source: {evt.sourceAttribution} — {evt.note}</span>
                          </li>
                        ))}
                      </ol>
                    </article>
                  );
                })}
              </div>
            )}

            {latestPacket && latestPacket.status !== PACKET_STATUSES.DRAFT && (
              <div className="msw-btn-row msw-mt">
                <button type="button" className="msw-btn msw-btn--secondary" onClick={() => goToStep(1)}>
                  Start Another Draft
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
