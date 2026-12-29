/**
 * @file GuidePanels.jsx
 * @description Accessible sub-panels for the Public Utility Right-of-Way
 * Damage Compensation Guide (#7313): contractor/agency ID helper, evidence
 * preservation checklist & draft builder, local follow-up log, escalation
 * ladder, official sources directory, gap/correction report, and glossary.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CONTRACTOR_ID_GUIDES,
  DAMAGE_TYPES,
  DATA_STATUS_META,
  ESCALATION_LADDER,
  EVIDENCE_CHECKLIST,
  FOLLOW_UP_STAGES,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  UTILITY_TYPES,
} from './catalog.js';
import {
  buildPrivacySafeClaimDraft,
  exportFollowUpsToCsv,
  exportFollowUpsToJson,
  formatCorrectionDraft,
  getAnnotatedSources,
  identifyAgencyFromClues,
  resolveSourceWithFreshness,
} from './engine.js';
import { detectSensitivePatterns, redactCivicNote } from './privacy.js';
import {
  isValidIsoDate,
  MAX_LOCAL_RECORDS,
  validateCorrectionDraft,
  validateFollowUpEntry,
} from './schema.js';
import { GLOSSARY_ITEMS } from './translations.js';

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function SourceLinkCard({ source }) {
  if (!source) return null;
  const { freshness } = source;
  const tone = freshness?.badge?.tone || 'unverified';
  const symbol = freshness?.badge?.symbol || '?';
  const label = freshness?.badge?.label || 'Unverified';

  return (
    <article className="row-guide__source-card">
      <div className="row-guide__source-head">
        <strong>{source.title}</strong>
        <span className={`row-guide__badge row-guide__badge--${tone}`}>
          <span aria-hidden="true">{symbol}</span> {label}
        </span>
      </div>
      <p className="row-guide__source-meta">
        <strong>Authority:</strong> {source.authority} · <strong>Jurisdiction:</strong> {source.jurisdiction}
      </p>
      <p className="row-guide__source-meta">
        <strong>Last verified:</strong> {source.lastVerifiedDate || 'Not recorded'}
        {source.dataKind === 'illustrative_edge_case' ? ' · Illustrative edge-case record' : ''}
      </p>
      <p className="row-guide__source-meta">{source.covers}</p>
      <p className="row-guide__source-meta">
        <strong>Fees:</strong> {source.feeNote} · <strong>Deadlines:</strong> {source.deadlineNote}
      </p>
      {freshness?.warning && (
        <p className="row-guide__error" role="note">
          ⚠ {freshness.warning}
        </p>
      )}
      {freshness?.safeUrl ? (
        <p className="row-guide__source-meta">
          <a href={freshness.safeUrl} target="_blank" rel="noopener noreferrer">
            Open official source ({freshness.safeUrl})
          </a>
        </p>
      ) : (
        <p className="row-guide__source-meta">
          <em>No verified HTTPS link currently available — do not rely on guessed URLs.</em>
        </p>
      )}
    </article>
  );
}

export function ContractorIdentificationPanel({ onApplyUtilityType, referenceDate }) {
  const [clues, setClues] = useState({
    hasPermitBoard: false,
    hasOrangeDuct: false,
    hasHvTowerPlate: false,
    hasStreetPoleOrTransformer: false,
    hasYellowGasMarker: false,
    hasMunicipalWaterStencil: false,
    nearNationalHighway: false,
  });

  const result = useMemo(() => identifyAgencyFromClues(clues), [clues]);

  const toggle = (key) => {
    setClues((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="row-guide__grid">
      <section className="row-guide__card">
        <h2>Identify Principal Agency &amp; Executing Contractor</h2>
        <p>
          Contractors and subcontractors often perform digging or stringing work without naming the asset owner. Select any visible site clues from a safe public vantage point:
        </p>
        <div className="row-guide__grid row-guide__grid--2">
          <label className="row-guide__checkbox">
            <input type="checkbox" checked={clues.hasPermitBoard} onChange={() => toggle('hasPermitBoard')} />
            <span>Site notice board / road-cutting permit visible</span>
          </label>
          <label className="row-guide__checkbox">
            <input type="checkbox" checked={clues.hasOrangeDuct} onChange={() => toggle('hasOrangeDuct')} />
            <span>Orange/blue HDPE duct or OFC/fibre manhole cover</span>
          </label>
          <label className="row-guide__checkbox">
            <input type="checkbox" checked={clues.hasHvTowerPlate} onChange={() => toggle('hasHvTowerPlate')} />
            <span>High steel lattice tower / &ge;66 kV danger plate</span>
          </label>
          <label className="row-guide__checkbox">
            <input
              type="checkbox"
              checked={clues.hasStreetPoleOrTransformer}
              onChange={() => toggle('hasStreetPoleOrTransformer')}
            />
            <span>Street pole, LT/11 kV cable, or local transformer</span>
          </label>
          <label className="row-guide__checkbox">
            <input type="checkbox" checked={clues.hasYellowGasMarker} onChange={() => toggle('hasYellowGasMarker')} />
            <span>Yellow pipeline marker post / CGD gas trenching</span>
          </label>
          <label className="row-guide__checkbox">
            <input
              type="checkbox"
              checked={clues.hasMunicipalWaterStencil}
              onChange={() => toggle('hasMunicipalWaterStencil')}
            />
            <span>Municipal/Jal Board stencil, RCC/DI water or sewer pipe</span>
          </label>
          <label className="row-guide__checkbox">
            <input type="checkbox" checked={clues.nearNationalHighway} onChange={() => toggle('nearNationalHighway')} />
            <span>Directly inside or beside a National Highway corridor</span>
          </label>
        </div>

        <div
          className={`row-guide__banner ${result.identified ? 'row-guide__banner--info' : 'row-guide__banner--warning'}`}
          role="status"
          aria-live="polite"
          style={{ marginTop: '1rem' }}
        >
          <strong>{result.summary}</strong>
          {result.matches.length > 0 && (
            <ul className="row-guide__list">
              {result.matches.map((m) => (
                <li key={m.utilityType}>
                  <strong>{m.label}:</strong> {m.action}
                </li>
              ))}
            </ul>
          )}
          <div className="row-guide__btn-row">
            <button
              type="button"
              className="row-guide__btn"
              onClick={() => onApplyUtilityType(result.recommendedUtilityType)}
            >
              Use &ldquo;{UTILITY_TYPES[result.recommendedUtilityType]?.label || 'Selected'}&rdquo; in Routing Tab
            </button>
          </div>
        </div>
      </section>

      <section className="row-guide__card">
        <h3>Visual Field-Clue Reference</h3>
        <div className="row-guide__grid row-guide__grid--2">
          {CONTRACTOR_ID_GUIDES.map((guide) => {
            const src = resolveSourceWithFreshness(guide.sourceId, referenceDate);
            return (
              <article key={guide.cue} className="row-guide__source-card">
                <p className="row-guide__source-meta"><strong>Clue:</strong> {guide.cue}</p>
                <p className="row-guide__source-meta"><strong>Likely principal agency:</strong> {guide.likelyAgency}</p>
                <p className="row-guide__source-meta"><strong>How to verify:</strong> {guide.verifyStep}</p>
                {src?.freshness?.safeUrl && (
                  <p className="row-guide__source-meta">
                    <a href={src.freshness.safeUrl} target="_blank" rel="noopener noreferrer">
                      Source: {src.title}
                    </a>
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function EvidenceChecklistAndDraftPanel({
  route,
  checkedChecklistIds,
  onToggleChecklist,
  referenceDate,
}) {
  const [areaHint, setAreaHint] = useState('');
  const [incidentDate, setIncidentDate] = useState(referenceDate);
  const [observedAgency, setObservedAgency] = useState('');
  const [damageSummary, setDamageSummary] = useState('');
  const [copyFeedback, setCopyFeedback] = useState('');

  const sensitiveFindings = useMemo(
    () =>
      detectSensitivePatterns(
        [areaHint, observedAgency, damageSummary].filter(Boolean).join('\n')
      ),
    [areaHint, observedAgency, damageSummary]
  );

  const dateInvalid = incidentDate && !isValidIsoDate(incidentDate);

  const draft = useMemo(
    () =>
      buildPrivacySafeClaimDraft({
        route,
        areaHint,
        incidentDate,
        observedAgency,
        damageSummary,
        checkedChecklistIds,
      }),
    [route, areaHint, incidentDate, observedAgency, damageSummary, checkedChecklistIds]
  );

  const handleCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(draft);
        setCopyFeedback('Sanitized draft copied to clipboard.');
      } else {
        setCopyFeedback('Clipboard API unavailable — select and copy text from the preview box.');
      }
    } catch {
      setCopyFeedback('Could not copy automatically — select and copy text from the preview box.');
    }
  };

  return (
    <div className="row-guide__grid">
      <section className="row-guide__card">
        <h2>
          Evidence Preservation Checklist ({checkedChecklistIds.length}/{EVIDENCE_CHECKLIST.length})
        </h2>
        <p>
          Complete safely from public ground before repair crews backfill or clear debris. Checkboxes save locally in this browser only.
        </p>
        <div className="row-guide__grid">
          {EVIDENCE_CHECKLIST.map((item) => {
            const checked = checkedChecklistIds.includes(item.id);
            return (
              <label key={item.id} className="row-guide__checkbox">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleChecklist(item.id)}
                />
                <span>
                  <strong>[{item.category}]</strong> {item.text}
                  <br />
                  <small>Why it matters: {item.why}</small>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="row-guide__card">
        <h3>Privacy-Safe Notice / Inspection Request Draft</h3>
        <p>
          Prepares a plain-language written notice requesting agency/contractor confirmation and a joint site inspection (panchnama). Personal data patterns are auto-redacted.
        </p>

        {sensitiveFindings.length > 0 && (
          <div className="row-guide__banner row-guide__banner--warning" role="alert">
            <strong>Privacy Shield Active:</strong> Sensitive patterns detected ({sensitiveFindings.join(', ')}). They are automatically redacted in the generated draft below.
          </div>
        )}

        <div className="row-guide__grid row-guide__grid--2">
          <div className="row-guide__field">
            <label htmlFor="draft-area">General Ward / Village / Landmark</label>
            <input
              id="draft-area"
              className="row-guide__input"
              type="text"
              placeholder="e.g., Ward 14 main market junction"
              value={areaHint}
              onChange={(e) => setAreaHint(e.target.value)}
            />
          </div>
          <div className="row-guide__field">
            <label htmlFor="draft-date">Date Damage Noticed (YYYY-MM-DD)</label>
            <input
              id="draft-date"
              className="row-guide__input"
              type="date"
              value={incidentDate}
              onChange={(e) => setIncidentDate(e.target.value)}
              aria-invalid={Boolean(dateInvalid)}
            />
            {dateInvalid && <p className="row-guide__error">Enter a valid YYYY-MM-DD calendar date.</p>}
          </div>
        </div>

        <div className="row-guide__field" style={{ marginTop: '0.8rem' }}>
          <label htmlFor="draft-agency">Observed Agency / Utility Name (optional)</label>
          <input
            id="draft-agency"
            className="row-guide__input"
            type="text"
            placeholder="e.g., Local DISCOM / Telecom licensee / Municipal water dept"
            value={observedAgency}
            onChange={(e) => setObservedAgency(e.target.value)}
          />
        </div>

        <div className="row-guide__field" style={{ marginTop: '0.8rem' }}>
          <label htmlFor="draft-summary">Brief Description of Damage</label>
          <textarea
            id="draft-summary"
            className="row-guide__textarea"
            placeholder="Describe what happened without Aadhaar, PAN, phone, bank account, or exact flat/survey numbers."
            value={damageSummary}
            onChange={(e) => setDamageSummary(e.target.value)}
          />
        </div>

        <div className="row-guide__btn-row">
          <button type="button" className="row-guide__btn" onClick={handleCopy}>
            Copy Sanitized Draft
          </button>
          <button
            type="button"
            className="row-guide__btn row-guide__btn--secondary"
            onClick={() => triggerDownload('row-damage-notice-draft.txt', draft, 'text/plain;charset=utf-8')}
          >
            Download .TXT Draft
          </button>
        </div>
        {copyFeedback && (
          <p role="status" aria-live="polite" style={{ marginTop: '0.5rem', fontWeight: 600 }}>
            {copyFeedback}
          </p>
        )}

        <pre className="row-guide__pre" aria-label="Generated sanitized notice draft">
          {draft}
        </pre>
      </section>
    </div>
  );
}

export function FollowUpLogPanel({
  entries,
  defaultStateId,
  defaultUtilityType,
  defaultDamageType,
  defaultLandTenure,
  referenceDate,
  onAddEntry,
  onDeleteEntry,
  onClearAll,
}) {
  const [shortLabel, setShortLabel] = useState('');
  const [areaHint, setAreaHint] = useState('');
  const [stateId, setStateId] = useState(defaultStateId);
  const [utilityType, setUtilityType] = useState(defaultUtilityType);
  const [damageType, setDamageType] = useState(defaultDamageType);
  const [stage, setStage] = useState('evidence_collected');
  const [incidentDate, setIncidentDate] = useState(referenceDate);
  const [nextReviewDate, setNextReviewDate] = useState('');
  const [agencyRoleObserved, setAgencyRoleObserved] = useState('');
  const [summaryNotes, setSummaryNotes] = useState('');
  const [permitBoardSeen, setPermitBoardSeen] = useState(false);
  const [photosWithScaleTaken, setPhotosWithScaleTaken] = useState(false);
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setFeedback('');

    const candidate = {
      shortLabel,
      stateId,
      utilityType,
      damageType,
      landTenure: defaultLandTenure,
      stage,
      incidentDate,
      nextReviewDate,
      summaryNotes,
    };

    const validation = validateFollowUpEntry(candidate, referenceDate);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    if (entries.length >= MAX_LOCAL_RECORDS) {
      setErrors({ general: `Maximum ${MAX_LOCAL_RECORDS} local notes allowed. Export and clear old entries first.` });
      return;
    }

    setErrors({});
    onAddEntry({
      id: `note-${Date.now()}`,
      shortLabel: redactCivicNote(shortLabel, { max: 100, multiline: false }),
      areaHint: redactCivicNote(areaHint, { max: 120, multiline: false }),
      stateId,
      utilityType,
      damageType,
      landTenure: defaultLandTenure,
      stage,
      incidentDate,
      nextReviewDate,
      agencyRoleObserved: redactCivicNote(agencyRoleObserved, { max: 120, multiline: false }),
      summaryNotes: redactCivicNote(summaryNotes, { max: 600, multiline: true }),
      permitBoardSeen,
      photosWithScaleTaken,
      dataKind: 'local_draft_unverified',
      updatedAt: new Date().toISOString().slice(0, 10),
    });

    setShortLabel('');
    setAreaHint('');
    setAgencyRoleObserved('');
    setSummaryNotes('');
    setNextReviewDate('');
    setFeedback('Local follow-up note saved (browser storage only; auto-redacted).');
  };

  return (
    <div className="row-guide__grid">
      <section className="row-guide__card">
        <h2>Add Local Follow-Up Note (Unverified Draft)</h2>
        <p>
          Track your own documentation progress locally. Nothing is transmitted to any server or government office.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          {errors.general && (
            <p className="row-guide__error" role="alert">
              {errors.general}
            </p>
          )}
          <div className="row-guide__grid row-guide__grid--2">
            <div className="row-guide__field">
              <label htmlFor="log-label">Short Label *</label>
              <input
                id="log-label"
                className="row-guide__input"
                type="text"
                value={shortLabel}
                onChange={(e) => setShortLabel(e.target.value)}
                placeholder="e.g., Corner wall crack after ducting"
                aria-invalid={Boolean(errors.shortLabel)}
              />
              {errors.shortLabel && <p className="row-guide__error">{errors.shortLabel}</p>}
            </div>

            <div className="row-guide__field">
              <label htmlFor="log-area">General Area Hint</label>
              <input
                id="log-area"
                className="row-guide__input"
                type="text"
                value={areaHint}
                onChange={(e) => setAreaHint(e.target.value)}
                placeholder="Ward / village landmark only"
              />
            </div>

            <div className="row-guide__field">
              <label htmlFor="log-state">Jurisdiction</label>
              <select
                id="log-state"
                className="row-guide__select"
                value={stateId}
                onChange={(e) => setStateId(e.target.value)}
              >
                {STATE_PROFILES.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>

            <div className="row-guide__field">
              <label htmlFor="log-utility">Utility Type</label>
              <select
                id="log-utility"
                className="row-guide__select"
                value={utilityType}
                onChange={(e) => setUtilityType(e.target.value)}
              >
                {Object.values(UTILITY_TYPES).map((u) => (
                  <option key={u.id} value={u.id}>{u.label}</option>
                ))}
              </select>
            </div>

            <div className="row-guide__field">
              <label htmlFor="log-damage">Damage Type</label>
              <select
                id="log-damage"
                className="row-guide__select"
                value={damageType}
                onChange={(e) => setDamageType(e.target.value)}
              >
                {Object.values(DAMAGE_TYPES).map((d) => (
                  <option key={d.id} value={d.id}>{d.label}</option>
                ))}
              </select>
            </div>

            <div className="row-guide__field">
              <label htmlFor="log-stage">Current Stage</label>
              <select
                id="log-stage"
                className="row-guide__select"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
              >
                {FOLLOW_UP_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>{st.label}</option>
                ))}
              </select>
            </div>

            <div className="row-guide__field">
              <label htmlFor="log-date">Incident Date *</label>
              <input
                id="log-date"
                className="row-guide__input"
                type="date"
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                aria-invalid={Boolean(errors.incidentDate)}
              />
              {errors.incidentDate && <p className="row-guide__error">{errors.incidentDate}</p>}
            </div>

            <div className="row-guide__field">
              <label htmlFor="log-review">Next Follow-Up Reminder Date (optional)</label>
              <input
                id="log-review"
                className="row-guide__input"
                type="date"
                value={nextReviewDate}
                onChange={(e) => setNextReviewDate(e.target.value)}
                aria-invalid={Boolean(errors.nextReviewDate)}
              />
              {errors.nextReviewDate && <p className="row-guide__error">{errors.nextReviewDate}</p>}
            </div>
          </div>

          <div className="row-guide__field" style={{ marginTop: '0.8rem' }}>
            <label htmlFor="log-agency">Observed Agency Role / Department</label>
            <input
              id="log-agency"
              className="row-guide__input"
              type="text"
              value={agencyRoleObserved}
              onChange={(e) => setAgencyRoleObserved(e.target.value)}
              placeholder="e.g., Ward junior engineer / DISCOM sub-division"
            />
          </div>

          <div className="row-guide__field" style={{ marginTop: '0.8rem' }}>
            <label htmlFor="log-notes">Notes (Auto-redacted before save)</label>
            <textarea
              id="log-notes"
              className="row-guide__textarea"
              value={summaryNotes}
              onChange={(e) => setSummaryNotes(e.target.value)}
              placeholder="Keep brief factual notes without personal identifiers or sensitive claim numbers."
              aria-invalid={Boolean(errors.summaryNotes)}
            />
            {errors.summaryNotes && <p className="row-guide__error">{errors.summaryNotes}</p>}
          </div>

          <div className="row-guide__grid row-guide__grid--2" style={{ marginTop: '0.8rem' }}>
            <label className="row-guide__checkbox">
              <input
                type="checkbox"
                checked={permitBoardSeen}
                onChange={(e) => setPermitBoardSeen(e.target.checked)}
              />
              <span>Permit / notice board photographed</span>
            </label>
            <label className="row-guide__checkbox">
              <input
                type="checkbox"
                checked={photosWithScaleTaken}
                onChange={(e) => setPhotosWithScaleTaken(e.target.checked)}
              />
              <span>Close-up photos taken with measuring scale</span>
            </label>
          </div>

          <div className="row-guide__btn-row">
            <button type="submit" className="row-guide__btn">
              Save Local Note
            </button>
          </div>
          {feedback && (
            <div className="row-guide__banner row-guide__banner--success" role="status" aria-live="polite" style={{ marginTop: '0.75rem' }}>
              {feedback}
            </div>
          )}
        </form>
      </section>

      <section className="row-guide__card">
        <h3>Saved Local Notes ({entries.length}/{MAX_LOCAL_RECORDS})</h3>
        {entries.length === 0 ? (
          <EmptyState
            title="No local follow-up notes yet"
            message="Save your first evidence or joint-inspection reminder above. Entries stay only in this browser and are marked unverified local drafts."
            provenanceNote="No live government status is synced."
            compact
          />
        ) : (
          <>
            <div className="row-guide__btn-row" style={{ marginBottom: '0.9rem' }}>
              <button
                type="button"
                className="row-guide__btn row-guide__btn--secondary"
                onClick={() =>
                  triggerDownload(
                    'row-damage-followups.json',
                    exportFollowUpsToJson(entries, referenceDate),
                    'application/json;charset=utf-8'
                  )
                }
              >
                Export JSON
              </button>
              <button
                type="button"
                className="row-guide__btn row-guide__btn--secondary"
                onClick={() =>
                  triggerDownload(
                    'row-damage-followups.csv',
                    exportFollowUpsToCsv(entries),
                    'text/csv;charset=utf-8'
                  )
                }
              >
                Export CSV (Safe Escaped)
              </button>
              <button type="button" className="row-guide__btn row-guide__btn--danger" onClick={onClearAll}>
                Clear All Local Notes
              </button>
            </div>
            {entries.map((entry) => {
              const stageLabel = FOLLOW_UP_STAGES.find((s) => s.id === entry.stage)?.label || entry.stage;
              return (
                <article key={entry.id} className="row-guide__log-item">
                  <div className="row-guide__source-head">
                    <strong>{entry.shortLabel}</strong>
                    <span className="row-guide__badge row-guide__badge--unverified">
                      Local Draft · {stageLabel}
                    </span>
                  </div>
                  <p className="row-guide__source-meta">
                    <strong>Incident:</strong> {entry.incidentDate}
                    {entry.nextReviewDate ? ` · Next review: ${entry.nextReviewDate}` : ''}
                  </p>
                  <p className="row-guide__source-meta">
                    <strong>Utility:</strong> {UTILITY_TYPES[entry.utilityType]?.label || entry.utilityType}
                  </p>
                  {entry.areaHint && <p className="row-guide__source-meta"><strong>Area:</strong> {entry.areaHint}</p>}
                  {entry.summaryNotes && <p className="row-guide__source-meta">{entry.summaryNotes}</p>}
                  <button
                    type="button"
                    className="row-guide__btn row-guide__btn--secondary"
                    onClick={() => onDeleteEntry(entry.id)}
                  >
                    Remove Note
                  </button>
                </article>
              );
            })}
          </>
        )}
      </section>
    </div>
  );
}

export function EscalationPanel({ referenceDate }) {
  return (
    <section className="row-guide__card">
      <h2>Step-by-Step Escalation Ladder</h2>
      <p>
        Follow channels in order and keep dated copies offline. Timelines and fees depend on your specific state notification and forum — always verify on the linked official portal.
      </p>
      <div className="row-guide__grid">
        {ESCALATION_LADDER.map((item) => {
          const src = resolveSourceWithFreshness(item.sourceId, referenceDate);
          return (
            <article key={item.step} className="row-guide__source-card">
              <h3>
                Step {item.step}: {item.level}
              </h3>
              <p>{item.action}</p>
              {src?.freshness?.safeUrl && (
                <p className="row-guide__source-meta">
                  <a href={src.freshness.safeUrl} target="_blank" rel="noopener noreferrer">
                    Official reference: {src.title}
                  </a>{' '}
                  (verified {src.lastVerifiedDate})
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function SourcesDirectoryPanel({ referenceDate }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () => getAnnotatedSources({ referenceDate, statusFilter, query }),
    [referenceDate, statusFilter, query]
  );

  return (
    <section className="row-guide__card">
      <h2>Official Sources &amp; Freshness Directory</h2>
      <p>
        Every cited law, authority, portal, and edge case is listed transparently with jurisdiction, last-verified date, and status. Records older than 180 days from <strong>{referenceDate}</strong> are automatically flagged stale.
      </p>

      <div className="row-guide__grid row-guide__grid--2" style={{ marginBottom: '1rem' }}>
        <div className="row-guide__field">
          <label htmlFor="src-search">Filter by keyword, state, or act</label>
          <input
            id="src-search"
            className="row-guide__input"
            type="search"
            placeholder="e.g., transmission, pipeline, Maharashtra, telecom"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="row-guide__field">
          <label htmlFor="src-status">Freshness / Data Status</label>
          <select
            id="src-status"
            className="row-guide__select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            {Object.entries(DATA_STATUS_META).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.symbol} {meta.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching sources found"
          message="Try clearing your search text or selecting 'All statuses'."
          actionLabel="Reset Source Filters"
          onAction={() => {
            setQuery('');
            setStatusFilter('all');
          }}
          compact
        />
      ) : (
        <div className="row-guide__grid">
          {filtered.map((source) => (
            <SourceLinkCard key={source.id} source={source} />
          ))}
        </div>
      )}
    </section>
  );
}

export function CorrectionReportPanel() {
  const [sourceId, setSourceId] = useState(OFFICIAL_SOURCES[0].id);
  const [issueType, setIssueType] = useState('outdated_rule');
  const [officialUrlHint, setOfficialUrlHint] = useState('');
  const [details, setDetails] = useState('');
  const [errors, setErrors] = useState({});
  const [preview, setPreview] = useState('');

  const handleBuild = (e) => {
    e.preventDefault();
    const validation = validateCorrectionDraft({ sourceId, issueType, officialUrlHint, details });
    if (!validation.valid) {
      setErrors(validation.errors);
      setPreview('');
      return;
    }
    setErrors({});
    setPreview(formatCorrectionDraft({ sourceId, issueType, officialUrlHint, details }));
  };

  return (
    <section className="row-guide__card">
      <h2>Report Missing, Outdated, or Conflicting Information</h2>
      <p>
        Spot a broken link, a new state RoW notification, or conflicting local fee details? Build a sanitized correction report to share with maintainers — never include personal data.
      </p>
      <form onSubmit={handleBuild} noValidate>
        <div className="row-guide__grid row-guide__grid--2">
          <div className="row-guide__field">
            <label htmlFor="corr-source">Affected Source Record</label>
            <select
              id="corr-source"
              className="row-guide__select"
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
            >
              {OFFICIAL_SOURCES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
          <div className="row-guide__field">
            <label htmlFor="corr-type">Issue Type</label>
            <select
              id="corr-type"
              className="row-guide__select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              <option value="outdated_rule">Outdated / superseded rule or rate</option>
              <option value="broken_link">Broken or moved official URL</option>
              <option value="conflicting_info">Conflicting agency guidance</option>
              <option value="missing_state_detail">Missing state/UT notification detail</option>
            </select>
          </div>
        </div>
        <div className="row-guide__field" style={{ marginTop: '0.8rem' }}>
          <label htmlFor="corr-url">Suggested Official HTTPS URL (optional)</label>
          <input
            id="corr-url"
            className="row-guide__input"
            type="url"
            placeholder="https://example.gov.in/notification"
            value={officialUrlHint}
            onChange={(e) => setOfficialUrlHint(e.target.value)}
            aria-invalid={Boolean(errors.officialUrlHint)}
          />
          {errors.officialUrlHint && <p className="row-guide__error">{errors.officialUrlHint}</p>}
        </div>
        <div className="row-guide__field" style={{ marginTop: '0.8rem' }}>
          <label htmlFor="corr-details">Sanitized Description *</label>
          <textarea
            id="corr-details"
            className="row-guide__textarea"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Explain what changed, notification number/date if known, with zero personal data."
            aria-invalid={Boolean(errors.details)}
          />
          {errors.details && <p className="row-guide__error">{errors.details}</p>}
        </div>
        <div className="row-guide__btn-row">
          <button type="submit" className="row-guide__btn">
            Generate Sanitized Report Draft
          </button>
        </div>
      </form>
      {preview && (
        <div style={{ marginTop: '1rem' }}>
          <div className="row-guide__banner row-guide__banner--success" role="status">
            Draft generated locally. Review before pasting into a repository issue.
          </div>
          <pre className="row-guide__pre" aria-label="Sanitized gap report draft">
            {preview}
          </pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="row-guide__card">
      <h2>Plain-Language Glossary</h2>
      <p>Short explanations of statutory and public-works terms used across this guide.</p>
      <div className="row-guide__grid row-guide__grid--2">
        {GLOSSARY_ITEMS.map((item) => (
          <article key={item.term} className="row-guide__source-card">
            <h3>{item.term}</h3>
            <p className="row-guide__source-meta">{item.definition}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
