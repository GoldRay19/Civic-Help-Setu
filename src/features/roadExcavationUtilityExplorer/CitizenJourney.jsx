import { useEffect, useMemo, useState } from 'react';
import { EVIDENCE_CHECKLIST_ITEMS } from './catalog.js';
import { JURISDICTION_TIERS, JURISDICTION_TIER_META, UTILITY_TYPES } from './schema.js';
import { redactSensitiveText } from './privacy.js';
import {
  clearCitizenDraft,
  EMPTY_CITIZEN_DRAFT,
  loadCitizenDraft,
  saveCitizenDraft,
} from './storage.js';
import { getCopy } from './translations.js';

const STEPS = [
  '1. Road Owner & Tier',
  '2. Permit & Utility',
  '3. Evidence Checklist',
  '4. Observations Log',
  '5. Review & Print',
];

export default function CitizenJourney({ locale = 'en', lowBandwidth = false }) {
  const copy = getCopy(locale);
  const initialLoad = useMemo(() => loadCitizenDraft(), []);
  const [draft, setDraft] = useState(initialLoad.draft);
  const [recoveredBanner, setRecoveredBanner] = useState(
    initialLoad.recovered
      ? 'Recovered your previous local draft from this browser.'
      : initialLoad.warning,
  );
  const [statusMsg, setStatusMsg] = useState('');
  const [entryText, setEntryText] = useState('');
  const [entryDate, setEntryDate] = useState('');
  const [entryType, setEntryType] = useState('site_observation');

  useEffect(() => {
    saveCitizenDraft(draft);
  }, [draft]);

  function update(patch) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  function handleNoteChange(raw) {
    const res = redactSensitiveText(raw);
    update({ userNotes: res.text });
    if (res.redacted) {
      setStatusMsg(
        `Sensitive values were automatically redacted (${res.findings.join(', ')}). Never enter passwords, OTPs, Aadhaar, PAN, phone numbers, or bank details.`,
      );
    } else {
      setStatusMsg('');
    }
  }

  function addChronologyEntry(e) {
    e.preventDefault();
    const cleaned = redactSensitiveText(entryText.trim());
    if (!cleaned.text) {
      setStatusMsg('Enter a short factual observation before adding to the chronology.');
      return;
    }
    const item = {
      id: `obs-${Date.now()}-${draft.chronology.length + 1}`,
      date: entryDate || 'Date not noted',
      entryType,
      text: cleaned.text,
      origin: 'user_entered',
      officialStatus: false,
      redacted: cleaned.redacted,
    };
    update({ chronology: [...draft.chronology, item] });
    setEntryText('');
    setEntryDate('');
    setStatusMsg(
      cleaned.redacted
        ? 'Observation added locally (sensitive text redacted). Marked as user-entered, NOT official status.'
        : 'Observation added to your local chronology (user-entered, NOT official status).',
    );
  }

  function removeChronologyEntry(id) {
    update({ chronology: draft.chronology.filter((c) => c.id !== id) });
    setStatusMsg('Removed observation from local chronology.');
  }

  function toggleEvidence(id) {
    const checked = draft.evidenceChecked.includes(id)
      ? draft.evidenceChecked.filter((item) => item !== id)
      : [...draft.evidenceChecked, id];
    update({ evidenceChecked: checked });
  }

  function handleClear() {
    clearCitizenDraft();
    setDraft({ ...EMPTY_CITIZEN_DRAFT });
    setRecoveredBanner('');
    setStatusMsg('Local draft cleared from this browser.');
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  const requiredItems = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.required);
  const optionalItems = EVIDENCE_CHECKLIST_ITEMS.filter((i) => !i.required);
  const requiredDone = requiredItems.filter((i) => draft.evidenceChecked.includes(i.id)).length;
  const totalDone = draft.evidenceChecked.length;
  const progressPct = Math.round(((draft.step + 1) / STEPS.length) * 100);

  return (
    <section className="rex-journey" aria-labelledby="rex-journey-title">
      <div className="rex-section-header">
        <h2 id="rex-journey-title">{copy.journeyHeading}</h2>
        <p className="rex-note-box rex-note-user" role="note">
          <strong>Privacy &amp; status boundary:</strong> {copy.userEnteredNotice} Do not enter
          passwords, OTPs, Aadhaar/PAN, bank credentials, phone numbers, or home addresses.
        </p>
      </div>

      {recoveredBanner && (
        <div className="rex-banner rex-banner-info" role="status">
          <span>{recoveredBanner}</span>
          <button
            type="button"
            className="rex-btn rex-btn-ghost"
            onClick={() => setRecoveredBanner('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Progress indicator */}
      <div className="rex-progress-wrap" aria-label="Journey progress">
        <div className="rex-progress-meta">
          <span>
            Step {draft.step + 1} of {STEPS.length}: <strong>{STEPS[draft.step]}</strong>
          </span>
          <span>
            Required evidence: {requiredDone}/{requiredItems.length} · Total checked: {totalDone}/
            {EVIDENCE_CHECKLIST_ITEMS.length}
          </span>
        </div>
        <div
          className="rex-progress-track"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="rex-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
        {!lowBandwidth && (
          <ol className="rex-step-pills">
            {STEPS.map((label, idx) => (
              <li key={label}>
                <button
                  type="button"
                  className={`rex-step-pill${draft.step === idx ? ' is-active' : ''}${idx < draft.step ? ' is-done' : ''}`}
                  aria-current={draft.step === idx ? 'step' : undefined}
                  onClick={() => update({ step: idx })}
                >
                  {label}
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* Step Panels */}
      <div className="rex-card rex-journey-panel">
        {draft.step === 0 && (
          <div>
            <h3>Step 1 — Confirm the road owner &amp; jurisdiction tier</h3>
            <p className="rex-muted">
              A utility digging the road (water, gas, telecom, power) is often different from the
              authority that owns the road and issues permits. Choose the tier that applies before
              preparing a request.
            </p>
            <div className="rex-field-grid">
              <label className="rex-field">
                Applicable jurisdiction tier
                <select
                  value={draft.selectedTier}
                  onChange={(e) => update({ selectedTier: e.target.value })}
                >
                  {JURISDICTION_TIERS.map((tier) => (
                    <option key={tier} value={tier}>
                      {JURISDICTION_TIER_META[tier].label} — {JURISDICTION_TIER_META[tier].shortLabel}
                    </option>
                  ))}
                </select>
              </label>
              <label className="rex-field">
                Have you confirmed who owns this road?
                <select
                  value={draft.roadOwnerConfirmed}
                  onChange={(e) => update({ roadOwnerConfirmed: e.target.value })}
                >
                  <option value="unknown">Not yet confirmed</option>
                  <option value="municipal">Municipal corporation / council</option>
                  <option value="state_pwd">State PWD / state road agency</option>
                  <option value="national_highway">National highway (NHAI / MoRTH)</option>
                  <option value="institutional">Institutional / campus / private layout</option>
                </select>
              </label>
            </div>
            <p className="rex-helper">
              <strong>Tier guidance:</strong> {JURISDICTION_TIER_META[draft.selectedTier]?.description}
            </p>
          </div>
        )}

        {draft.step === 1 && (
          <div>
            <h3>Step 2 — Note public permit &amp; utility details</h3>
            <p className="rex-muted">
              Only record details visible on a public work board or published notice. Leave unknown
              fields blank — never copy demonstration permit IDs as real records.
            </p>
            <div className="rex-field-grid">
              <label className="rex-field">
                Public permit / work-order ref (optional, no personal IDs)
                <input
                  type="text"
                  maxLength={64}
                  value={draft.permitReference}
                  onChange={(e) => update({ permitReference: redactSensitiveText(e.target.value).text })}
                  placeholder="e.g. PUBLIC-BOARD-REF"
                />
              </label>
              <label className="rex-field">
                Public road stretch / landmark (general only)
                <input
                  type="text"
                  maxLength={120}
                  value={draft.corridorLabel}
                  onChange={(e) => update({ corridorLabel: redactSensitiveText(e.target.value).text })}
                  placeholder="e.g. Main arterial north lane near bus stop"
                />
              </label>
              <label className="rex-field">
                Utility shown on site or notice
                <select
                  value={draft.utilitySeen}
                  onChange={(e) => update({ utilitySeen: e.target.value })}
                >
                  {UTILITY_TYPES.map((u) => (
                    <option key={u} value={u}>
                      {u.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </label>
              <label className="rex-field">
                Latest observation date
                <input
                  type="date"
                  value={draft.observationDate}
                  onChange={(e) => update({ observationDate: e.target.value })}
                />
              </label>
              <label className="rex-field">
                Observed work stage
                <select
                  value={draft.workStage}
                  onChange={(e) => update({ workStage: e.target.value })}
                >
                  <option value="unknown">Not sure / unknown</option>
                  <option value="excavation">Digging / trench open</option>
                  <option value="utility_done">Utility work looks finished</option>
                  <option value="restoring">Road resurfacing underway</option>
                  <option value="patch_defect">Defect after temporary/final patch</option>
                </select>
              </label>
              <label className="rex-field">
                Safety barricading observed
                <select
                  value={draft.barrierCondition}
                  onChange={(e) => update({ barrierCondition: e.target.value })}
                >
                  <option value="unknown">Not checked</option>
                  <option value="present">Barricades present</option>
                  <option value="partial">Partial / gaps visible</option>
                  <option value="missing">Not seen</option>
                </select>
              </label>
            </div>
          </div>
        )}

        {draft.step === 2 && (
          <div>
            <h3>Step 3 — Organize required vs. optional evidence</h3>
            <p className="rex-muted">
              Tick what you already have privately. Do not enter a work zone to gather photos.
            </p>
            <fieldset className="rex-fieldset">
              <legend>Required core facts (for routing to the right authority)</legend>
              {requiredItems.map((item) => (
                <label key={item.id} className="rex-checkbox-row">
                  <input
                    type="checkbox"
                    checked={draft.evidenceChecked.includes(item.id)}
                    onChange={() => toggleEvidence(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <span className="rex-badge rex-badge-required">Required</span>
                    <small>{item.tip}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            <fieldset className="rex-fieldset">
              <legend>Optional supporting evidence</legend>
              {optionalItems.map((item) => (
                <label key={item.id} className="rex-checkbox-row">
                  <input
                    type="checkbox"
                    checked={draft.evidenceChecked.includes(item.id)}
                    onChange={() => toggleEvidence(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <span className="rex-badge rex-badge-optional">Optional</span>
                    <small>{item.tip}</small>
                  </span>
                </label>
              ))}
            </fieldset>
          </div>
        )}

        {draft.step === 3 && (
          <div>
            <h3>Step 4 — Personal observation chronology (User-Entered, Not Official Status)</h3>
            <p className="rex-muted">
              Every item below is clearly labelled <strong>User-Entered</strong> so it can never be
              confused with an officially confirmed permit update or authority decision.
            </p>
            <form onSubmit={addChronologyEntry} className="rex-inline-form">
              <label className="rex-field">
                Date
                <input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                />
              </label>
              <label className="rex-field">
                Entry type
                <select value={entryType} onChange={(e) => setEntryType(e.target.value)}>
                  <option value="site_observation">Safe site observation</option>
                  <option value="notice_board_note">Public notice board note</option>
                  <option value="authority_contact_note">Personal follow-up reminder</option>
                </select>
              </label>
              <label className="rex-field rex-field-wide">
                Factual note (auto-redacts sensitive values)
                <input
                  type="text"
                  maxLength={240}
                  value={entryText}
                  onChange={(e) => setEntryText(e.target.value)}
                  placeholder="Describe visible trench, barrier, or patch condition without naming people."
                />
              </label>
              <button type="submit" className="rex-btn rex-btn-primary">
                Add to chronology
              </button>
            </form>

            {draft.chronology.length === 0 ? (
              <p className="rex-muted">No user-entered observations logged yet.</p>
            ) : (
              <ol className="rex-chronology-list">
                {draft.chronology.map((item) => (
                  <li key={item.id} className="rex-chronology-item">
                    <div>
                      <span className="rex-badge rex-badge-user">User-Entered · Not Official</span>{' '}
                      <strong>{item.date}</strong> · <span>{item.entryType.replace(/_/g, ' ')}</span>
                      <p>{item.text}</p>
                    </div>
                    <button
                      type="button"
                      className="rex-btn rex-btn-ghost"
                      onClick={() => removeChronologyEntry(item.id)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ol>
            )}

            <label className="rex-field">
              Summary notes for your enquiry (user-entered, private to this browser)
              <textarea
                rows={3}
                maxLength={600}
                value={draft.userNotes}
                onChange={(e) => handleNoteChange(e.target.value)}
                placeholder="Write a plain-language summary of what you want the road owner to confirm."
              />
            </label>
          </div>
        )}

        {draft.step === 4 && (
          <div className="rex-print-area">
            <h3>Step 5 — Printable citizen summary</h3>
            <p className="rex-note-box rex-note-user">
              <strong>User-entered preparation sheet — NOT an official permit or complaint receipt.</strong>{' '}
              Nothing has been submitted to any government agency.
            </p>
            <dl className="rex-dl">
              <dt>Jurisdiction tier selected</dt>
              <dd>{JURISDICTION_TIER_META[draft.selectedTier]?.label}</dd>
              <dt>Road owner confirmation</dt>
              <dd>{draft.roadOwnerConfirmed.replace(/_/g, ' ')}</dd>
              <dt>Public permit ref (user-entered)</dt>
              <dd>{draft.permitReference || 'Not entered'}</dd>
              <dt>General road stretch</dt>
              <dd>{draft.corridorLabel || 'Not entered'}</dd>
              <dt>Utility observed</dt>
              <dd>{draft.utilitySeen.replace(/_/g, ' ')}</dd>
              <dt>Observation date</dt>
              <dd>{draft.observationDate || 'Not entered'}</dd>
              <dt>Work stage / barricading</dt>
              <dd>
                {draft.workStage.replace(/_/g, ' ')} · {draft.barrierCondition}
              </dd>
              <dt>Required evidence ready</dt>
              <dd>
                {requiredDone} of {requiredItems.length}
              </dd>
              <dt>User-entered notes</dt>
              <dd>{draft.userNotes || 'None'}</dd>
            </dl>

            {draft.chronology.length > 0 && (
              <div>
                <h4>User-entered observation chronology (unverified)</h4>
                <ul>
                  {draft.chronology.map((item) => (
                    <li key={item.id}>
                      <strong>{item.date}</strong> [{item.entryType.replace(/_/g, ' ')}]: {item.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rex-action-row rex-no-print">
              <button type="button" className="rex-btn rex-btn-primary" onClick={handlePrint}>
                {copy.printSummary}
              </button>
              <button type="button" className="rex-btn rex-btn-ghost" onClick={handleClear}>
                {copy.clearDraft}
              </button>
            </div>
          </div>
        )}

        <div className="rex-wizard-nav rex-no-print">
          <button
            type="button"
            className="rex-btn rex-btn-ghost"
            disabled={draft.step === 0}
            onClick={() => update({ step: Math.max(0, draft.step - 1) })}
          >
            Previous step
          </button>
          <button
            type="button"
            className="rex-btn rex-btn-primary"
            disabled={draft.step === STEPS.length - 1}
            onClick={() => update({ step: Math.min(STEPS.length - 1, draft.step + 1) })}
          >
            Next step
          </button>
        </div>
      </div>

      <p className="rex-status-line" role="status" aria-live="polite">
        {statusMsg || `Draft auto-saves locally in this browser (no server upload).`}
      </p>
    </section>
  );
}
