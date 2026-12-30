/**
 * @file WorkflowPanels.jsx
 * @description Modular, plain-language, accessible panels for Issue #7863:
 * 1. AuthorityAndStepsPanel — local engineering authority router & plain-language steps
 * 2. EvidenceGuidancePanel — location (incl. no-GPS fallback), photo privacy, checklist
 * 3. PrepareAndFollowUpPanel — complaint draft builder, duplicate-report handling,
 *    self-recorded follow-up log with clear status limitations
 * 4. OfficialSourcesPanel — searchable authoritative sources with URL, last-verified date,
 *    freshness badges, caveats, and offline fallbacks
 */

import { useMemo, useState } from 'react';
import {
  DAMAGE_TYPES,
  FOLLOW_UP_STATUSES,
  LOCAL_BODY_TIERS,
  LOCATION_MODES,
  MAINTENANCE_STATUS_OPTIONS,
  OFFICIAL_CHANNELS,
  PHOTO_STATUSES,
  ROAD_CATEGORIES,
  STATE_UT_OPTIONS,
  URGENCY_LEVELS,
} from './schema.js';
import {
  DUPLICATE_HANDLING_RULES,
  EVIDENCE_CHECKLIST_ITEMS,
  LOCATION_GUIDANCE,
  OFFICIAL_SOURCES,
  PHOTO_GUIDANCE,
  STATUS_LIMITATIONS,
} from './catalog.js';
import {
  buildComplaintDraftText,
  detectDuplicateReports,
  filterOfficialSources,
  summarizeEvidenceReadiness,
  validateCoarseLocationCheck,
  validateReportDraft,
} from './engine.js';
import { maskReferenceId, redactSensitiveText, sanitizeText } from './privacy.js';

function createLocalId(prefix) {
  return (
    globalThis.crypto?.randomUUID?.() ||
    `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
}

function downloadTextFile(filename, text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function FreshnessBadge({ freshness }) {
  const status = freshness?.status || 'unknown';
  return (
    <span className={`rrdr-badge rrdr-badge-${status}`}>
      {freshness?.label || 'Verification unavailable'}
    </span>
  );
}

export function AuthorityAndStepsPanel({ selections, onChangeField, plan, isOffline }) {
  return (
    <div className="rrdr-stack">
      {plan.emergencyAlert && (
        <div className="rrdr-callout rrdr-callout-danger" role="alert">
          <h3>Immediate safety warning</h3>
          <p>{plan.emergencyMessage}</p>
          <p>
            Official info:{' '}
            <a href="https://112.gov.in/" target="_blank" rel="noopener noreferrer">
              https://112.gov.in/
            </a>
          </p>
        </div>
      )}

      <section className="rrdr-card" aria-labelledby="rrdr-router-heading">
        <h2 id="rrdr-router-heading">1. Find the right local engineering authority</h2>
        <p className="rrdr-muted">
          Choose what you can see on the ground. If you are not sure who owns the road, pick
          &ldquo;Not sure&rdquo; — this guide will show how to check without guessing.
        </p>

        <div className="rrdr-form-grid">
          <div className="rrdr-field">
            <label htmlFor="rrdr-state">State / Union Territory</label>
            <select
              id="rrdr-state"
              value={selections.stateCode}
              onChange={(e) => onChangeField('stateCode', e.target.value)}
            >
              {STATE_UT_OPTIONS.map((state) => (
                <option key={state.code} value={state.code}>
                  {state.name}
                </option>
              ))}
            </select>
          </div>

          <div className="rrdr-field">
            <label htmlFor="rrdr-road-category">Road type / signboard</label>
            <select
              id="rrdr-road-category"
              value={selections.roadCategoryId}
              onChange={(e) => onChangeField('roadCategoryId', e.target.value)}
            >
              {ROAD_CATEGORIES.map((road) => (
                <option key={road.id} value={road.id}>
                  {road.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rrdr-field">
            <label htmlFor="rrdr-local-tier">Nearest local body tier</label>
            <select
              id="rrdr-local-tier"
              value={selections.localBodyTierId}
              onChange={(e) => onChangeField('localBodyTierId', e.target.value)}
            >
              {LOCAL_BODY_TIERS.map((tier) => (
                <option key={tier.id} value={tier.id}>
                  {tier.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rrdr-field">
            <label htmlFor="rrdr-damage-type">Type of damage</label>
            <select
              id="rrdr-damage-type"
              value={selections.damageTypeId}
              onChange={(e) => onChangeField('damageTypeId', e.target.value)}
            >
              {DAMAGE_TYPES.map((damage) => (
                <option key={damage.id} value={damage.id}>
                  {damage.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rrdr-field">
            <label htmlFor="rrdr-maintenance-status">Maintenance / DLP period on board</label>
            <select
              id="rrdr-maintenance-status"
              value={selections.maintenanceStatusId}
              onChange={(e) => onChangeField('maintenanceStatusId', e.target.value)}
            >
              {MAINTENANCE_STATUS_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rrdr-field">
            <label htmlFor="rrdr-urgency">Safety urgency</label>
            <select
              id="rrdr-urgency"
              value={selections.urgencyId}
              onChange={(e) => onChangeField('urgencyId', e.target.value)}
            >
              {URGENCY_LEVELS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="rrdr-card rrdr-result-card" aria-labelledby="rrdr-authority-result">
        <div className="rrdr-card-head">
          <h2 id="rrdr-authority-result">Suggested authority &amp; jurisdiction</h2>
          <span className="rrdr-badge rrdr-badge-info">{plan.jurisdictionLabel}</span>
        </div>

        <dl className="rrdr-dl">
          <div>
            <dt>Primary engineering authority to check</dt>
            <dd>{plan.primaryAuthority}</dd>
          </div>
          <div>
            <dt>Secondary / monitoring office</dt>
            <dd>{plan.secondaryAuthority}</dd>
          </div>
          <div>
            <dt>If unanswered or closed without repair</dt>
            <dd>{plan.escalationPath}</dd>
          </div>
        </dl>

        <div className="rrdr-callout rrdr-callout-warning">
          <h3>Information unavailable or state-specific in this snapshot</h3>
          <ul>
            {plan.unknowns.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {isOffline && (
            <p className="rrdr-small">
              You appear to be offline. Official links below may not open until reconnected, so use
              the offline office steps above.
            </p>
          )}
        </div>

        <h3>Applicable official links</h3>
        <ul className="rrdr-inline-sources">
          {plan.sources.slice(0, 6).map((source) => (
            <li key={source.id}>
              <strong>{source.title}</strong> ({source.jurisdictionLabel}) —{' '}
              <a href={source.sourceUrl} target="_blank" rel="noopener noreferrer">
                {source.sourceUrl}
              </a>{' '}
              <span className="rrdr-small">
                · Last verified: {source.lastVerifiedDate} ·{' '}
              </span>
              <FreshnessBadge freshness={source.freshness} />
            </li>
          ))}
        </ul>
      </section>

      <section className="rrdr-card" aria-labelledby="rrdr-steps-heading">
        <h2 id="rrdr-steps-heading">Plain-language reporting steps</h2>
        <ol className="rrdr-steps">
          {plan.steps.map((item) => (
            <li key={item.step}>
              <strong>{item.title}:</strong> {item.detail}
            </li>
          ))}
        </ol>
      </section>

      <section className="rrdr-card" aria-labelledby="rrdr-limits-heading">
        <h2 id="rrdr-limits-heading">Clear status limitations</h2>
        <ul className="rrdr-bullet-list">
          {STATUS_LIMITATIONS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function EvidenceGuidancePanel({ checkedIds, onToggleCheck, onClearChecks }) {
  const [latInput, setLatInput] = useState('');
  const [lonInput, setLonInput] = useState('');
  const [gpsUnavailable, setGpsUnavailable] = useState(false);

  const readiness = useMemo(() => summarizeEvidenceReadiness(checkedIds), [checkedIds]);
  const locationCheck = useMemo(
    () => validateCoarseLocationCheck(latInput, lonInput, gpsUnavailable),
    [latInput, lonInput, gpsUnavailable],
  );

  return (
    <div className="rrdr-stack">
      <section className="rrdr-card" aria-labelledby="rrdr-location-heading">
        <h2 id="rrdr-location-heading">Location evidence guidance</h2>
        <div className="rrdr-two-col">
          {LOCATION_GUIDANCE.map((item) => (
            <article key={item.id} className="rrdr-subcard">
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </article>
          ))}
        </div>

        <div className="rrdr-subcard rrdr-coord-checker">
          <h3>Optional coordinate format &amp; privacy check (not saved)</h3>
          <p className="rrdr-muted">
            Type coordinates only if you want to check format or precision. Nothing entered here is
            stored or sent anywhere.
          </p>
          <label className="rrdr-checkbox-row" htmlFor="rrdr-gps-unavailable">
            <input
              id="rrdr-gps-unavailable"
              type="checkbox"
              checked={gpsUnavailable}
              onChange={(e) => setGpsUnavailable(e.target.checked)}
            />
            <span>GPS or mobile signal is unavailable at this site</span>
          </label>
          {!gpsUnavailable && (
            <div className="rrdr-form-grid">
              <div className="rrdr-field">
                <label htmlFor="rrdr-check-lat">Latitude (optional)</label>
                <input
                  id="rrdr-check-lat"
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 19.75"
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                />
              </div>
              <div className="rrdr-field">
                <label htmlFor="rrdr-check-lon">Longitude (optional)</label>
                <input
                  id="rrdr-check-lon"
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 75.71"
                  value={lonInput}
                  onChange={(e) => setLonInput(e.target.value)}
                />
              </div>
            </div>
          )}
          <div
            className={`rrdr-callout ${
              !locationCheck.valid
                ? 'rrdr-callout-danger'
                : locationCheck.warnings.length > 0
                  ? 'rrdr-callout-warning'
                  : 'rrdr-callout-info'
            }`}
            role={!locationCheck.valid ? 'alert' : 'status'}
          >
            <p>{locationCheck.message}</p>
            {locationCheck.coarsePreview && (
              <p className="rrdr-small">
                Coarse preview (~1 km area): <code>{locationCheck.coarsePreview}</code>
              </p>
            )}
            {locationCheck.warnings.map((warning) => (
              <p key={warning} className="rrdr-small">
                <strong>Privacy note:</strong> {warning}
              </p>
            ))}
          </div>
        </div>
      </section>

      <section className="rrdr-card" aria-labelledby="rrdr-photo-heading">
        <h2 id="rrdr-photo-heading">Photo evidence guidance (no uploads in this app)</h2>
        <div className="rrdr-two-col">
          {PHOTO_GUIDANCE.map((item) => (
            <article key={item.id} className="rrdr-subcard">
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rrdr-card" aria-labelledby="rrdr-checklist-heading">
        <div className="rrdr-card-head">
          <h2 id="rrdr-checklist-heading">Pre-filing evidence checklist</h2>
          <span className="rrdr-badge rrdr-badge-info">
            {readiness.completed}/{readiness.total} done ({readiness.percent}%)
          </span>
        </div>

        <div
          className="rrdr-progress-track"
          role="progressbar"
          aria-valuenow={readiness.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Evidence checklist progress"
        >
          <span style={{ width: `${readiness.percent}%` }} />
        </div>

        <p className="rrdr-small rrdr-muted" role="status">
          Critical checks completed: {readiness.criticalCompleted}/{readiness.criticalTotal}.{' '}
          {readiness.readyToPrepare
            ? 'You are ready to prepare your complaint draft.'
            : `${readiness.missingCritical.length} critical check(s) still open.`}
        </p>

        <ul className="rrdr-checklist">
          {EVIDENCE_CHECKLIST_ITEMS.map((item) => {
            const checked = checkedIds.includes(item.id);
            return (
              <li key={item.id}>
                <label className={`rrdr-check-item${checked ? ' is-checked' : ''}`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleCheck(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <small>
                      {item.group} · {item.critical ? 'Essential check' : 'Helpful check'}
                    </small>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        <button type="button" className="rrdr-btn rrdr-btn-sm" onClick={onClearChecks}>
          Clear checklist ticks
        </button>
      </section>
    </div>
  );
}

function emptyDraft(selections, referenceDate) {
  return {
    stateCode: selections.stateCode,
    district: '',
    block: '',
    village: '',
    stretchLabel: '',
    landmark: '',
    roadCategoryId: selections.roadCategoryId,
    damageTypeId: selections.damageTypeId,
    observedDate: referenceDate,
    locationMode: 'landmark_only',
    photoStatus: 'no_photo_written_note',
    channelId: 'not_submitted_yet',
    maskedReferenceId: '',
    statusId: 'draft_local',
    boardInfo: '',
    summary: '',
  };
}

export function PrepareAndFollowUpPanel({
  selections,
  plan,
  reports,
  referenceDate,
  onSaveReport,
  onAttachFollowUp,
  onUpdateStatus,
  onDeleteReport,
  onLoadSample,
  onAnnounce,
}) {
  const [draft, setDraft] = useState(() => emptyDraft(selections, referenceDate));
  const [errors, setErrors] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [pendingDuplicate, setPendingDuplicate] = useState(null);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [statusUpdates, setStatusUpdates] = useState({});

  const updateField = (field, value) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    if (pendingDuplicate) setPendingDuplicate(null);
  };

  const commitNewReport = (candidate) => {
    const cleanRecord = {
      id: createLocalId('rrdr'),
      isSynthetic: false,
      stateCode: candidate.stateCode,
      district: sanitizeText(candidate.district, 100),
      block: sanitizeText(candidate.block, 100),
      village: sanitizeText(candidate.village, 120),
      stretchLabel: redactSensitiveText(sanitizeText(candidate.stretchLabel, 180)),
      landmark: redactSensitiveText(sanitizeText(candidate.landmark, 180)),
      roadCategoryId: candidate.roadCategoryId,
      damageTypeId: candidate.damageTypeId,
      observedDate: candidate.observedDate,
      locationMode: candidate.locationMode,
      photoStatus: candidate.photoStatus,
      channelId: candidate.channelId,
      maskedReferenceId: maskReferenceId(candidate.maskedReferenceId),
      statusId: candidate.statusId,
      boardInfo: redactSensitiveText(sanitizeText(candidate.boardInfo, 160)),
      summary: redactSensitiveText(sanitizeText(candidate.summary, 400)),
      createdAt: `${referenceDate}T00:00:00.000Z`,
      updates: [
        {
          id: createLocalId('upd'),
          date: candidate.observedDate,
          statusId: candidate.statusId,
          note: 'Local draft saved by user (not submitted to any government portal).',
          sourceType: 'self_recorded',
        },
      ],
    };

    onSaveReport(cleanRecord);
    setDraft(emptyDraft(selections, referenceDate));
    setErrors([]);
    setWarnings([]);
    setPendingDuplicate(null);
    setFeedbackMessage('Saved locally as a new complaint preparation draft.');
    onAnnounce('New local draft saved.');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validation = validateReportDraft(draft, referenceDate);
    setErrors(validation.errors);
    setWarnings(validation.warnings);

    if (!validation.valid) {
      setPendingDuplicate(null);
      onAnnounce('Please fix validation errors before saving.');
      return;
    }

    const matches = detectDuplicateReports(draft, reports);
    if (matches.length > 0) {
      setPendingDuplicate({ candidate: { ...draft }, matches });
      setFeedbackMessage(
        `Found ${matches.length} possible matching report(s). Choose whether to attach a follow-up update or save separately.`,
      );
      onAnnounce('Possible duplicate report found. Choose an action.');
      return;
    }

    commitNewReport(draft);
  };

  const handleAttachToMatch = (existingId) => {
    if (!pendingDuplicate) return;
    const candidate = pendingDuplicate.candidate;
    const updateEntry = {
      id: createLocalId('upd'),
      date: candidate.observedDate,
      statusId: candidate.statusId,
      note: redactSensitiveText(
        sanitizeText(
          candidate.summary || `Follow-up note recorded for ${candidate.stretchLabel}`,
          320,
        ),
      ),
      sourceType: 'self_recorded',
    };
    onAttachFollowUp(existingId, updateEntry);
    setDraft(emptyDraft(selections, referenceDate));
    setPendingDuplicate(null);
    setErrors([]);
    setWarnings([]);
    setFeedbackMessage('Attached as a follow-up update to the existing local report.');
    onAnnounce('Follow-up update attached to existing report.');
  };

  const handleCopyDraft = async (report) => {
    const text = buildComplaintDraftText(report, plan);
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setFeedbackMessage('Plain-language draft copied. Paste only into an official channel.');
        onAnnounce('Draft copied to clipboard.');
        return;
      }
    } catch {
      // Fall through to safe manual message
    }
    setFeedbackMessage(
      'Clipboard access was blocked by this browser. Use "Download draft (.txt)" instead.',
    );
    onAnnounce('Clipboard unavailable. Use download instead.');
  };

  const handleDownloadDraft = (report) => {
    const text = buildComplaintDraftText(report, plan);
    downloadTextFile(`rural-road-draft-${report.observedDate}.txt`, text);
    setFeedbackMessage('Downloaded local draft (.txt). This does NOT submit a complaint.');
    onAnnounce('Draft text file downloaded.');
  };

  const handleStatusSave = (reportId) => {
    const next = statusUpdates[reportId];
    if (!next?.statusId) return;
    const updateEntry = {
      id: createLocalId('upd'),
      date: referenceDate,
      statusId: next.statusId,
      note: redactSensitiveText(sanitizeText(next.note || 'Status updated locally by user.', 320)),
      sourceType: 'self_recorded',
    };
    onUpdateStatus(reportId, updateEntry);
    setStatusUpdates((prev) => ({ ...prev, [reportId]: { statusId: next.statusId, note: '' } }));
    setFeedbackMessage('Self-recorded status updated locally.');
  };

  return (
    <div className="rrdr-stack">
      <section className="rrdr-card" aria-labelledby="rrdr-dup-rules">
        <h2 id="rrdr-dup-rules">How duplicate-report checks work</h2>
        <ul className="rrdr-bullet-list">
          {DUPLICATE_HANDLING_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </section>

      <section className="rrdr-card" aria-labelledby="rrdr-draft-heading">
        <h2 id="rrdr-draft-heading">Prepare a complaint draft (local only)</h2>
        <p className="rrdr-muted">
          Do NOT enter your name, phone number, email, Aadhaar/PAN, exact home address, or vehicle
          plate. Enter personal contact details only inside the official government form or office
          submission.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="rrdr-form-grid">
            <div className="rrdr-field">
              <label htmlFor="rrdr-draft-state">State / UT</label>
              <select
                id="rrdr-draft-state"
                value={draft.stateCode}
                onChange={(e) => updateField('stateCode', e.target.value)}
              >
                {STATE_UT_OPTIONS.map((state) => (
                  <option key={state.code} value={state.code}>
                    {state.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="rrdr-field">
              <label htmlFor="rrdr-draft-district">District *</label>
              <input
                id="rrdr-draft-district"
                type="text"
                maxLength={100}
                value={draft.district}
                onChange={(e) => updateField('district', e.target.value)}
                required
              />
            </div>

            <div className="rrdr-field">
              <label htmlFor="rrdr-draft-block">Block / Taluka / Mandal</label>
              <input
                id="rrdr-draft-block"
                type="text"
                maxLength={100}
                value={draft.block}
                onChange={(e) => updateField('block', e.target.value)}
              />
            </div>

            <div className="rrdr-field">
              <label htmlFor="rrdr-draft-village">Village / Gram Panchayat *</label>
              <input
                id="rrdr-draft-village"
                type="text"
                maxLength={120}
                value={draft.village}
                onChange={(e) => updateField('village', e.target.value)}
                required
              />
            </div>

            <div className="rrdr-field rrdr-field-wide">
              <label htmlFor="rrdr-draft-stretch">Affected road stretch *</label>
              <input
                id="rrdr-draft-stretch"
                type="text"
                maxLength={180}
                placeholder="e.g. Market culvert to primary school approach road"
                value={draft.stretchLabel}
                onChange={(e) => updateField('stretchLabel', e.target.value)}
                required
              />
            </div>

            <div className="rrdr-field rrdr-field-wide">
              <label htmlFor="rrdr-draft-landmark">Public landmarks (no house numbers)</label>
              <input
                id="rrdr-draft-landmark"
                type="text"
                maxLength={180}
                placeholder="e.g. About 200 m east of bus shelter near culvert wall"
                value={draft.landmark}
                onChange={(e) => updateField('landmark', e.target.value)}
              />
            </div>

            <div className="rrdr-field">
              <label htmlFor="rrdr-draft-road-cat">Road category</label>
              <select
                id="rrdr-draft-road-cat"
                value={draft.roadCategoryId}
                onChange={(e) => updateField('roadCategoryId', e.target.value)}
              >
                {ROAD_CATEGORIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="rrdr-field">
              <label htmlFor="rrdr-draft-damage">Damage type</label>
              <select
                id="rrdr-draft-damage"
                value={draft.damageTypeId}
                onChange={(e) => updateField('damageTypeId', e.target.value)}
              >
                {DAMAGE_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="rrdr-field">
              <label htmlFor="rrdr-draft-date">Date damage observed *</label>
              <input
                id="rrdr-draft-date"
                type="date"
                max={referenceDate}
                value={draft.observedDate}
                onChange={(e) => updateField('observedDate', e.target.value)}
                required
              />
            </div>

            <div className="rrdr-field">
              <label htmlFor="rrdr-draft-loc-mode">Location method</label>
              <select
                id="rrdr-draft-loc-mode"
                value={draft.locationMode}
                onChange={(e) => updateField('locationMode', e.target.value)}
              >
                {LOCATION_MODES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="rrdr-field">
              <label htmlFor="rrdr-draft-photo">Photo evidence status (kept on your device)</label>
              <select
                id="rrdr-draft-photo"
                value={draft.photoStatus}
                onChange={(e) => updateField('photoStatus', e.target.value)}
              >
                {PHOTO_STATUSES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="rrdr-field">
              <label htmlFor="rrdr-draft-channel">Official channel planned or used</label>
              <select
                id="rrdr-draft-channel"
                value={draft.channelId}
                onChange={(e) => updateField('channelId', e.target.value)}
              >
                {OFFICIAL_CHANNELS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="rrdr-field">
              <label htmlFor="rrdr-draft-status">Self-recorded status</label>
              <select
                id="rrdr-draft-status"
                value={draft.statusId}
                onChange={(e) => updateField('statusId', e.target.value)}
              >
                {FOLLOW_UP_STATUSES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="rrdr-field">
              <label htmlFor="rrdr-draft-ref">Optional complaint ID (last 4 digits kept)</label>
              <input
                id="rrdr-draft-ref"
                type="text"
                maxLength={40}
                placeholder="Auto-masked on save"
                value={draft.maskedReferenceId}
                onChange={(e) => updateField('maskedReferenceId', e.target.value)}
              />
            </div>

            <div className="rrdr-field rrdr-field-wide">
              <label htmlFor="rrdr-draft-board">Roadside board / work package code (if visible)</label>
              <input
                id="rrdr-draft-board"
                type="text"
                maxLength={160}
                placeholder="Leave blank if no board is present"
                value={draft.boardInfo}
                onChange={(e) => updateField('boardInfo', e.target.value)}
              />
            </div>

            <div className="rrdr-field rrdr-field-wide">
              <label htmlFor="rrdr-draft-summary">Plain-language damage &amp; impact summary</label>
              <textarea
                id="rrdr-draft-summary"
                rows={3}
                maxLength={400}
                placeholder="Describe size/extent and whether school, clinic, farm, or bus access is affected."
                value={draft.summary}
                onChange={(e) => updateField('summary', e.target.value)}
              />
            </div>
          </div>

          {errors.length > 0 && (
            <div className="rrdr-callout rrdr-callout-danger" role="alert">
              <h3>Please check these details</h3>
              <ul>
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {warnings.length > 0 && (
            <div className="rrdr-callout rrdr-callout-warning" role="status">
              <h3>Privacy &amp; readiness check</h3>
              <ul>
                {warnings.map((warn) => (
                  <li key={warn}>{warn}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rrdr-actions">
            <button type="submit" className="rrdr-btn rrdr-btn-primary">
              Check duplicates &amp; save draft locally
            </button>
            <button
              type="button"
              className="rrdr-btn"
              onClick={() => {
                setDraft(emptyDraft(selections, referenceDate));
                setErrors([]);
                setWarnings([]);
                setPendingDuplicate(null);
              }}
            >
              Reset form
            </button>
          </div>
        </form>

        {pendingDuplicate && (
          <div className="rrdr-callout rrdr-callout-warning rrdr-duplicate-box" role="alert">
            <h3>Possible duplicate report detected</h3>
            <p>
              We did not save or merge anything yet. Review the match(es) below and choose what to
              do:
            </p>
            <ul className="rrdr-duplicate-list">
              {pendingDuplicate.matches.map((match) => (
                <li key={match.report.id} className="rrdr-subcard">
                  <strong>{match.report.stretchLabel}</strong> ({match.report.village},{' '}
                  {match.report.district}) — observed {match.report.observedDate}{' '}
                  <span className="rrdr-badge rrdr-badge-aging">
                    {match.level === 'high' ? 'High overlap' : 'Possible match'}
                  </span>
                  <ul className="rrdr-small">
                    {match.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                  <div className="rrdr-actions">
                    <button
                      type="button"
                      className="rrdr-btn rrdr-btn-primary rrdr-btn-sm"
                      onClick={() => handleAttachToMatch(match.report.id)}
                    >
                      Attach as follow-up update to this report
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="rrdr-actions">
              <button
                type="button"
                className="rrdr-btn rrdr-btn-sm"
                onClick={() => commitNewReport(pendingDuplicate.candidate)}
              >
                Save as separate report anyway
              </button>
              <button
                type="button"
                className="rrdr-btn rrdr-btn-sm"
                onClick={() => setPendingDuplicate(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {feedbackMessage && (
          <p className="rrdr-feedback" role="status">
            {feedbackMessage}
          </p>
        )}
      </section>

      <section className="rrdr-card" aria-labelledby="rrdr-saved-heading">
        <div className="rrdr-card-head">
          <h2 id="rrdr-saved-heading">Saved follow-up log (self-recorded, unverified)</h2>
          <span className="rrdr-badge rrdr-badge-info">{reports.length} local record(s)</span>
        </div>

        <p className="rrdr-small rrdr-muted">
          These entries are personal reminders stored only in this browser. They are never live
          government ticket statuses.
        </p>

        {reports.length === 0 ? (
          <div className="rrdr-empty">
            <p>No complaint drafts saved yet.</p>
            <button type="button" className="rrdr-btn rrdr-btn-sm" onClick={onLoadSample}>
              Load synthetic example (demo only)
            </button>
          </div>
        ) : (
          <div className="rrdr-stack">
            {reports.map((report) => {
              const statusObj =
                FOLLOW_UP_STATUSES.find((item) => item.id === report.statusId) ||
                FOLLOW_UP_STATUSES[0];
              const channelObj =
                OFFICIAL_CHANNELS.find((item) => item.id === report.channelId) ||
                OFFICIAL_CHANNELS[OFFICIAL_CHANNELS.length - 1];
              const pendingStatus = statusUpdates[report.id] || {
                statusId: report.statusId,
                note: '',
              };

              return (
                <article key={report.id} className="rrdr-subcard rrdr-report-card">
                  <div className="rrdr-card-head">
                    <h3>{report.stretchLabel}</h3>
                    <div className="rrdr-badges">
                      {report.isSynthetic && (
                        <span className="rrdr-badge rrdr-badge-aging">SYNTHETIC EXAMPLE</span>
                      )}
                      <span className="rrdr-badge rrdr-badge-info">Self-recorded</span>
                    </div>
                  </div>
                  <p className="rrdr-small">
                    {report.village}
                    {report.block ? `, ${report.block}` : ''}, {report.district} · Observed:{' '}
                    {report.observedDate} · Channel: {channelObj.label}
                  </p>
                  {report.maskedReferenceId && (
                    <p className="rrdr-small">
                      Masked reference reminder: <code>{report.maskedReferenceId}</code>
                    </p>
                  )}
                  <p>
                    <strong>Current status note:</strong> {statusObj.label}.{' '}
                    <span className="rrdr-muted">{statusObj.note}</span>
                  </p>
                  {report.summary && <p>{report.summary}</p>}

                  {report.updates.length > 0 && (
                    <details className="rrdr-history">
                      <summary>Follow-up history ({report.updates.length})</summary>
                      <ul>
                        {report.updates.map((upd) => (
                          <li key={upd.id}>
                            <strong>{upd.date}</strong> · {upd.note}{' '}
                            <span className="rrdr-small">(self-recorded)</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}

                  <div className="rrdr-inline-update">
                    <div className="rrdr-field">
                      <label htmlFor={`rrdr-upd-status-${report.id}`}>Update status reminder</label>
                      <select
                        id={`rrdr-upd-status-${report.id}`}
                        value={pendingStatus.statusId}
                        onChange={(e) =>
                          setStatusUpdates((prev) => ({
                            ...prev,
                            [report.id]: { ...pendingStatus, statusId: e.target.value },
                          }))
                        }
                      >
                        {FOLLOW_UP_STATUSES.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="rrdr-field">
                      <label htmlFor={`rrdr-upd-note-${report.id}`}>Short non-sensitive note</label>
                      <input
                        id={`rrdr-upd-note-${report.id}`}
                        type="text"
                        maxLength={240}
                        placeholder="e.g. Sent reminder on portal"
                        value={pendingStatus.note}
                        onChange={(e) =>
                          setStatusUpdates((prev) => ({
                            ...prev,
                            [report.id]: { ...pendingStatus, note: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <button
                      type="button"
                      className="rrdr-btn rrdr-btn-sm"
                      onClick={() => handleStatusSave(report.id)}
                    >
                      Add update
                    </button>
                  </div>

                  <div className="rrdr-actions">
                    <button
                      type="button"
                      className="rrdr-btn rrdr-btn-sm"
                      onClick={() => handleCopyDraft(report)}
                    >
                      Copy draft text
                    </button>
                    <button
                      type="button"
                      className="rrdr-btn rrdr-btn-sm"
                      onClick={() => handleDownloadDraft(report)}
                    >
                      Download draft (.txt)
                    </button>
                    <button
                      type="button"
                      className="rrdr-btn rrdr-btn-sm rrdr-btn-danger"
                      onClick={() => onDeleteReport(report.id)}
                    >
                      Delete local record
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function OfficialSourcesPanel({ referenceDate, isOffline }) {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('');
  const [freshnessStatus, setFreshnessStatus] = useState('');

  const rows = useMemo(
    () => filterOfficialSources(OFFICIAL_SOURCES, { query, tier, freshnessStatus }, referenceDate),
    [query, tier, freshnessStatus, referenceDate],
  );

  return (
    <div className="rrdr-stack">
      <section className="rrdr-card" aria-labelledby="rrdr-sources-heading">
        <h2 id="rrdr-sources-heading">Authoritative government sources</h2>
        <p className="rrdr-muted">
          Every link below points to a verified official <code>.gov.in</code> or <code>.nic.in</code>{' '}
          source. Dates show when the source was last checked in this snapshot; publication dates
          stay marked &ldquo;Not established&rdquo; rather than guessed.
        </p>

        {isOffline && (
          <div className="rrdr-callout rrdr-callout-warning" role="status">
            <strong>Offline mode:</strong> External links cannot be re-verified while offline.
            Previously loaded citations and fallback office steps remain visible below.
          </div>
        )}

        <div className="rrdr-form-grid">
          <div className="rrdr-field">
            <label htmlFor="rrdr-source-search">Search sources</label>
            <input
              id="rrdr-source-search"
              type="search"
              maxLength={80}
              placeholder="e.g. Meri Sadak, eMARG, RTI, Panchayat"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="rrdr-field">
            <label htmlFor="rrdr-source-tier">Level / scope</label>
            <select
              id="rrdr-source-tier"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
            >
              <option value="">All levels</option>
              <option value="central">Central / National</option>
              <option value="state">State / UT (unbundled)</option>
              <option value="emergency">Emergency (112)</option>
            </select>
          </div>
          <div className="rrdr-field">
            <label htmlFor="rrdr-source-status">Verification freshness</label>
            <select
              id="rrdr-source-status"
              value={freshnessStatus}
              onChange={(e) => setFreshnessStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="current">Recently verified (≤90 days)</option>
              <option value="aging">Aging (91–180 days)</option>
              <option value="stale">Overdue (&gt;180 days)</option>
              <option value="unavailable">Unavailable / not bundled</option>
            </select>
          </div>
        </div>

        <div className="rrdr-actions">
          <button
            type="button"
            className="rrdr-btn rrdr-btn-sm"
            onClick={() => {
              setQuery('');
              setTier('');
              setFreshnessStatus('');
            }}
          >
            Reset filters
          </button>
          <span className="rrdr-small rrdr-muted" role="status">
            Showing {rows.length} of {OFFICIAL_SOURCES.length} source record(s) (reference date:{' '}
            {referenceDate})
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="rrdr-empty" role="status">
            <p>No matching official sources. Reset filters or check IGOD directly.</p>
          </div>
        ) : (
          <div className="rrdr-source-grid">
            {rows.map((src) => (
              <article key={src.id} className="rrdr-subcard rrdr-source-card">
                <div className="rrdr-card-head">
                  <h3>{src.title}</h3>
                  <FreshnessBadge freshness={src.freshness} />
                </div>
                <p className="rrdr-small">
                  <strong>Authority:</strong> {src.authority}
                </p>
                <p className="rrdr-small">
                  <strong>Jurisdiction:</strong> {src.jurisdictionLabel}
                </p>
                <p className="rrdr-small">
                  <strong>Source URL:</strong>{' '}
                  <a href={src.sourceUrl} target="_blank" rel="noopener noreferrer">
                    {src.sourceUrl}
                  </a>
                </p>
                <p className="rrdr-small">
                  <strong>Last verified:</strong> {src.lastVerifiedDate} ·{' '}
                  <strong>Published:</strong> {src.publishedDate || 'Not established in snapshot'} ·{' '}
                  <strong>Version:</strong> {src.ruleVersion}
                </p>
                <p>{src.summary}</p>
                <p className="rrdr-small rrdr-muted">
                  <strong>Limitation / caveat:</strong> {src.caveat}
                </p>
                <p className="rrdr-small">
                  <strong>Offline / fallback channel:</strong> {src.fallbackChannel}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
