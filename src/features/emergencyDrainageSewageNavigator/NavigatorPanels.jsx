/**
 * @file NavigatorPanels.jsx
 * @description Modular, plain-language, WCAG-accessible workflow panels for Issue #8120:
 * 1. ReportAndTriagePanel (urgency triage, privacy location controls, duplicate check, draft save)
 * 2. RoutingAndEscalationPanel (cross-agency routing, boundary handoff notes, escalation checklist, cross-links)
 * 3. SafetyAndEvidencePanel (never-do rules, safe observation checklist, local photo metadata stripper, glossary)
 * 4. ReportsHistoryPanel (local reports, status history timeline, privacy-gated draft & CSV/JSON/TXT exports)
 * 5. SourcesAndStatusPanel (source ownership, freshness table, stale/unavailable/missing/conflicting states)
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  Info,
  MapPin,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  LOCATION_STATUS,
  canRequestLocation,
  getLocationFailureCopy,
  queryGeolocationPermission,
  readDeniedFlag,
  statusFromErrorKind,
  writeDeniedFlag,
} from '../../utils/locationPermission.js';
import { stripImageMetadata } from '../../utils/imageMetadataStripper.js';
import {
  DATA_LAYERS,
  FRESHNESS_STATES,
  HAZARD_FLAG_OPTIONS,
  LOCATION_COMPLETENESS,
  LOCATION_PRECISION_OPTIONS,
  REPORT_STATUS_OPTIONS,
  SERVICE_AREA_OPTIONS,
  URGENCY_LEVELS,
  URGENCY_META,
  WEATHER_CONTEXT_OPTIONS,
} from './schema.js';
import {
  CATALOG_METADATA,
  COMPANION_ROUTES,
  ESCALATION_LADDER,
  ISSUE_CATEGORIES,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  SAFE_EVIDENCE_CHECKLIST,
  STATE_PROFILES,
} from './sources.js';
import {
  buildSafeCsvExport,
  buildSafeDispatchDraft,
  buildSafeJsonExport,
  detectDuplicateReports,
  evaluateSourceFreshness,
  getCategoryById,
  getStateProfile,
  getStatusLabel,
  resolveRoutingPlan,
} from './routingEngine.js';
import {
  checkAttachmentNameSafety,
  redactSensitiveText,
  roundCoordinatesForPrivacy,
  safeOfficialHttpsUrl,
  validateMaskedReference,
} from './privacy.js';

function downloadTextFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
  return true;
}

function UrgencyBadge({ level }) {
  const meta = URGENCY_META[level] || URGENCY_META[URGENCY_LEVELS.ROUTINE_MAINTENANCE];
  const cls =
    level === URGENCY_LEVELS.EMERGENCY_IMMEDIATE
      ? 'edsn-badge--danger'
      : level === URGENCY_LEVELS.URGENT_HAZARD
        ? 'edsn-badge--warning'
        : level === URGENCY_LEVELS.PRIORITY_RAIN_RISK
          ? 'edsn-badge--info'
          : 'edsn-badge--neutral';
  return (
    <span className={`edsn-badge ${cls}`}>
      {meta.shortLabel}
    </span>
  );
}

function FreshnessBadge({ freshness }) {
  const cls =
    freshness.state === FRESHNESS_STATES.VERIFIED
      ? 'edsn-badge--ok'
      : freshness.state === FRESHNESS_STATES.AGING
        ? 'edsn-badge--info'
        : freshness.state === FRESHNESS_STATES.UNAVAILABLE ||
            freshness.state === FRESHNESS_STATES.EXPIRED
          ? 'edsn-badge--danger'
          : 'edsn-badge--warning';
  return <span className={`edsn-badge ${cls}`}>{freshness.label}</span>;
}

export function ReportAndTriagePanel({
  draft,
  onDraftChange,
  routingPlan,
  existingReports,
  plainLanguage,
  lowBandwidth,
  onSaveReport,
  onLinkFollowUp,
  onGoToTab,
  onAnnounce,
}) {
  const [geoStatus, setGeoStatus] = useState(() =>
    readDeniedFlag() ? LOCATION_STATUS.DENIED : LOCATION_STATUS.IDLE,
  );
  const [geoMessage, setGeoMessage] = useState('');
  const [validationError, setValidationError] = useState('');
  const [redactionNotice, setRedactionNotice] = useState('');
  const [refError, setRefError] = useState('');
  const [refWarning, setRefWarning] = useState('');

  const candidateForDuplicateCheck = useMemo(
    () => ({
      id: '__draft__',
      categoryId: draft.categoryId,
      stateCode: draft.stateCode,
      district: draft.district,
      wardOrZone: draft.wardOrZone,
      landmark: draft.landmark,
      title: draft.title,
      approxCoords: draft.approxCoords,
      observedDate: draft.observedDate,
    }),
    [
      draft.approxCoords,
      draft.categoryId,
      draft.district,
      draft.landmark,
      draft.observedDate,
      draft.stateCode,
      draft.title,
      draft.wardOrZone,
    ],
  );

  const duplicateMatches = useMemo(
    () => detectDuplicateReports(candidateForDuplicateCheck, existingReports),
    [candidateForDuplicateCheck, existingReports],
  );

  const liveRedactionCheck = useMemo(
    () => redactSensitiveText(`${draft.title} ${draft.landmark} ${draft.summary}`),
    [draft.landmark, draft.summary, draft.title],
  );

  function toggleHazardFlag(flagId) {
    const exists = draft.hazardFlags.includes(flagId);
    const nextFlags = exists
      ? draft.hazardFlags.filter((id) => id !== flagId)
      : [...draft.hazardFlags, flagId];
    onDraftChange({ hazardFlags: nextFlags });
  }

  function handlePrecisionChange(nextPrecision) {
    if (nextPrecision === 'omit') {
      onDraftChange({
        locationPrecision: 'omit',
        approxCoords: null,
        includeCoordsInExport: false,
      });
      setGeoMessage('Coordinates cleared. Manual landmark/ward only.');
      return;
    }
    if (draft.approxCoords) {
      const rerounded = roundCoordinatesForPrivacy(
        draft.approxCoords.lat,
        draft.approxCoords.lng,
        nextPrecision,
      );
      onDraftChange({ locationPrecision: nextPrecision, approxCoords: rerounded });
      setGeoMessage(`Coordinates rounded to ${nextPrecision === 'approx_3dp' ? '3 decimals (~110 m)' : '2 decimals (~1.1 km)'}.`);
    } else {
      onDraftChange({ locationPrecision: nextPrecision });
    }
  }

  async function handleRequestLocation() {
    const permission = await queryGeolocationPermission();
    if (!canRequestLocation({ status: geoStatus, permissionState: permission.state })) {
      const copy = getLocationFailureCopy(LOCATION_STATUS.DENIED);
      setGeoStatus(LOCATION_STATUS.DENIED);
      setGeoMessage(copy ? copy.message : 'Location access is blocked. Enter public landmark manually.');
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const copy = getLocationFailureCopy(LOCATION_STATUS.UNSUPPORTED);
      setGeoStatus(LOCATION_STATUS.UNSUPPORTED);
      setGeoMessage(copy.message);
      return;
    }

    setGeoStatus(LOCATION_STATUS.REQUESTING);
    setGeoMessage('Requesting approximate location from your browser...');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const chosenPrecision =
          draft.locationPrecision === 'omit' ? 'coarse_2dp' : draft.locationPrecision;
        const rounded = roundCoordinatesForPrivacy(
          position.coords?.latitude,
          position.coords?.longitude,
          chosenPrecision,
        );
        if (!rounded) {
          setGeoStatus(LOCATION_STATUS.UNAVAILABLE);
          setGeoMessage(
            'Location was outside supported bounds for India or invalid. Use manual ward and landmark entry instead.',
          );
          return;
        }
        writeDeniedFlag(false);
        setGeoStatus(LOCATION_STATUS.IDLE);
        onDraftChange({
          locationPrecision: rounded.precision,
          approxCoords: rounded,
        });
        setGeoMessage(
          `Saved rounded public-area point (${rounded.lat}, ${rounded.lng}) — exact coordinates were discarded immediately.`,
        );
        onAnnounce('Approximate location rounded and stored locally only.');
      },
      (error) => {
        const kind =
          error?.code === 1 ? 'denied' : error?.code === 3 ? 'timeout' : 'unavailable';
        const nextStatus = statusFromErrorKind(kind);
        if (nextStatus === LOCATION_STATUS.DENIED) writeDeniedFlag(true);
        setGeoStatus(nextStatus);
        const copy = getLocationFailureCopy(nextStatus);
        setGeoMessage(copy ? copy.message : 'Could not determine location. Enter public landmark manually.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  }

  function validateAndSubmit(event, { linkedParentId = null, allowIncomplete = true } = {}) {
    event.preventDefault();
    setValidationError('');
    setRedactionNotice('');

    const refCheck = validateMaskedReference(draft.maskedRef);
    setRefError(refCheck.error || '');
    setRefWarning(refCheck.warning || '');
    if (!refCheck.valid) {
      setValidationError('Fix the masked reference field before saving.');
      return;
    }

    if (!draft.title.trim() && !draft.summary.trim() && !draft.landmark.trim()) {
      setValidationError(
        'Add at least a brief title, observation note, or public landmark so your local draft is meaningful.',
      );
      return;
    }

    if (!allowIncomplete && !routingPlan.locationAssessment.readyForOfficialDispatch) {
      setValidationError(
        `Complete missing public location fields first: ${routingPlan.locationAssessment.missingFields.join(', ')}.`,
      );
      return;
    }

    if (liveRedactionCheck.hadRedactions) {
      setRedactionNotice(
        `Privacy filter will automatically redact: ${liveRedactionCheck.redactions.map((r) => r.label).join(', ')}.`,
      );
    }

    onSaveReport({
      ...draft,
      maskedRef: refCheck.value,
      linkedParentId,
      forcedStatus: linkedParentId
        ? 'duplicate_linked_note'
        : routingPlan.locationAssessment.readyForOfficialDispatch
          ? 'ready_to_file'
          : 'incomplete_draft',
    });
  }

  const geoFailureCopy = getLocationFailureCopy(geoStatus);
  const urgency = routingPlan.urgency;

  return (
    <div className="edsn-panel">
      <div className="edsn-panel__head">
        <h2>Report Details &amp; Urgency Triage</h2>
        <p className="edsn-muted">
          {plainLanguage
            ? 'Tell us what you saw from a safe spot. We help sort urgent dangers from routine repairs and point you to the right office. Nothing is sent to the government from here.'
            : 'Classify the drainage or sanitation issue, screen immediate public-safety hazards, configure location privacy controls, check for duplicate local logs, and prepare a redacted non-submitted draft.'}
        </p>
      </div>

      <div
        className={`edsn-callout ${
          urgency.isEmergency
            ? 'edsn-callout--danger'
            : urgency.isUrgentOrHigher
              ? 'edsn-callout--warning'
              : 'edsn-callout--info'
        }`}
        role={urgency.isEmergency ? 'alert' : 'status'}
      >
        {!lowBandwidth && <AlertTriangle size={20} aria-hidden="true" />}
        <div>
          <div className="edsn-inline-row">
            <UrgencyBadge level={urgency.level} />
            <strong>{urgency.meta.label}</strong>
          </div>
          <p className="edsn-small">{urgency.meta.plainSummary}</p>
          <ul className="edsn-compact-list">
            {urgency.reasons.map((reason, idx) => (
              <li key={idx}>{reason}</li>
            ))}
          </ul>
          {urgency.isEmergency && (
            <p className="edsn-small">
              <strong>Emergency channel (India):</strong> Dial <strong>112</strong> (ERSS) —{' '}
              <a
                href="https://112.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="edsn-link"
              >
                112.gov.in <ExternalLink size={12} aria-hidden="true" />
              </a>
              . Keep everyone far back until trained crews secure the hazard.
            </p>
          )}
        </div>
      </div>

      <form className="edsn-form" onSubmit={(e) => validateAndSubmit(e)} noValidate>
        <fieldset className="edsn-fieldset">
          <legend>1. What kind of drainage or sanitation issue?</legend>
          <div className="edsn-grid">
            <label className="edsn-field">
              <span>Issue category</span>
              <select
                value={draft.categoryId}
                onChange={(e) => onDraftChange({ categoryId: e.target.value })}
              >
                {ISSUE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {plainLanguage ? cat.plainLabel : cat.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="edsn-field">
              <span>Weather or emergency condition</span>
              <select
                value={draft.weatherContext}
                onChange={(e) => onDraftChange({ weatherContext: e.target.value })}
              >
                {WEATHER_CONTEXT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="edsn-field">
              <span>State / UT</span>
              <select
                value={draft.stateCode}
                onChange={(e) => onDraftChange({ stateCode: e.target.value })}
              >
                {STATE_PROFILES.map((profile) => (
                  <option key={profile.code} value={profile.code}>
                    {profile.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="edsn-field">
              <span>Area / road ownership type</span>
              <select
                value={draft.serviceAreaId}
                onChange={(e) => onDraftChange({ serviceAreaId: e.target.value })}
              >
                {SERVICE_AREA_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="edsn-small edsn-muted">{getCategoryById(draft.categoryId).description}</p>
        </fieldset>

        <fieldset className="edsn-fieldset">
          <legend>2. Immediate hazard check (tick all that apply)</legend>
          <p className="edsn-small edsn-muted">
            Checking any life-safety item upgrades triage immediately so you are advised not to wait on a web portal.
          </p>
          <div className="edsn-checkbox-grid">
            {HAZARD_FLAG_OPTIONS.map((flag) => (
              <label key={flag.id} className="edsn-checkbox-card">
                <input
                  type="checkbox"
                  checked={draft.hazardFlags.includes(flag.id)}
                  onChange={() => toggleHazardFlag(flag.id)}
                />
                <span>
                  <strong>{flag.label}</strong>
                  <span className="edsn-small edsn-muted edsn-block">{flag.note}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="edsn-fieldset">
          <legend>3. Location &amp; privacy controls (no home address)</legend>
          <p className="edsn-small edsn-muted">
            Enter public-area details only (city, ward/zone, nearest road junction or public building). Do NOT enter house/flat numbers or personal names.
          </p>
          <div className="edsn-grid">
            <label className="edsn-field">
              <span>City / District</span>
              <input
                type="text"
                maxLength={80}
                value={draft.district}
                onChange={(e) => onDraftChange({ district: e.target.value })}
                placeholder="e.g., Central Delhi or Pune"
              />
            </label>

            <label className="edsn-field">
              <span>Ward, Zone, or Panchayat label</span>
              <input
                type="text"
                maxLength={80}
                value={draft.wardOrZone}
                onChange={(e) => onDraftChange({ wardOrZone: e.target.value })}
                placeholder="e.g., Ward 14 / Zone B"
              />
            </label>

            <label className="edsn-field edsn-field--wide">
              <span>Nearest public landmark or road junction</span>
              <input
                type="text"
                maxLength={160}
                value={draft.landmark}
                onChange={(e) => onDraftChange({ landmark: e.target.value })}
                placeholder="e.g., Outside Market Bus Stop Junction"
              />
            </label>

            <label className="edsn-field">
              <span>Observed date</span>
              <input
                type="date"
                value={draft.observedDate}
                onChange={(e) => onDraftChange({ observedDate: e.target.value })}
              />
            </label>

            <label className="edsn-field">
              <span>Coordinate precision (optional)</span>
              <select
                value={draft.locationPrecision}
                onChange={(e) => handlePrecisionChange(e.target.value)}
              >
                {LOCATION_PRECISION_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="edsn-inline-actions">
            <button
              type="button"
              className="edsn-btn edsn-btn--secondary"
              onClick={handleRequestLocation}
              disabled={geoStatus === LOCATION_STATUS.REQUESTING || geoStatus === LOCATION_STATUS.UNSUPPORTED}
            >
              {!lowBandwidth && <MapPin size={15} aria-hidden="true" />}
              {geoStatus === LOCATION_STATUS.REQUESTING
                ? 'Requesting location…'
                : 'Use approximate browser location'}
            </button>
            {draft.approxCoords && (
              <button
                type="button"
                className="edsn-btn edsn-btn--secondary"
                onClick={() => handlePrecisionChange('omit')}
              >
                Clear coordinates
              </button>
            )}
          </div>

          {draft.approxCoords && (
            <div className="edsn-inline-row edsn-spacer-top">
              <span className="edsn-badge edsn-badge--info">
                Rounded point: {draft.approxCoords.lat}, {draft.approxCoords.lng} ({draft.approxCoords.precision})
              </span>
              <label className="edsn-checkbox-inline">
                <input
                  type="checkbox"
                  checked={draft.includeCoordsInExport}
                  onChange={(e) => onDraftChange({ includeCoordsInExport: e.target.checked })}
                />
                <span>Include rounded coordinates in copied/exported drafts</span>
              </label>
            </div>
          )}

          <p className="edsn-small edsn-muted">
            Privacy disclosure: Requesting browser location may contact your browser’s location provider. Exact GPS values are rounded immediately and never uploaded by Civic Help Setu.
          </p>

          {(geoMessage || geoFailureCopy) && (
            <p className="edsn-small edsn-status-text" role="status">
              {geoMessage || geoFailureCopy?.message}
            </p>
          )}

          <div
            className={`edsn-callout ${
              routingPlan.locationAssessment.readyForOfficialDispatch
                ? 'edsn-callout--ok'
                : 'edsn-callout--warning'
            }`}
            role="status"
          >
            {!lowBandwidth && (
              routingPlan.locationAssessment.readyForOfficialDispatch
                ? <CheckCircle2 size={18} aria-hidden="true" />
                : <Info size={18} aria-hidden="true" />
            )}
            <div>
              <strong>Location readiness: {routingPlan.locationAssessment.label}</strong>
              <p className="edsn-small">{routingPlan.locationAssessment.guidance}</p>
              {routingPlan.locationAssessment.missingFields.length > 0 && (
                <p className="edsn-small">
                  <strong>Missing for official filing:</strong>{' '}
                  {routingPlan.locationAssessment.missingFields.join(' · ')}
                </p>
              )}
              {routingPlan.locationAssessment.warnings.map((warning, idx) => (
                <p key={idx} className="edsn-small">
                  <strong>Check:</strong> {warning}
                </p>
              ))}
            </div>
          </div>
        </fieldset>

        <fieldset className="edsn-fieldset">
          <legend>4. Safe observation notes (auto-redacted locally)</legend>
          <div className="edsn-grid">
            <label className="edsn-field edsn-field--wide">
              <span>Short report title</span>
              <input
                type="text"
                maxLength={120}
                value={draft.title}
                onChange={(e) => onDraftChange({ title: e.target.value })}
                placeholder="e.g., Overflowing manhole near school lane junction"
              />
            </label>

            <label className="edsn-field edsn-field--wide">
              <span>What you observed safely (no names, phone numbers, or flat numbers)</span>
              <textarea
                rows={3}
                maxLength={500}
                value={draft.summary}
                onChange={(e) => onDraftChange({ summary: e.target.value })}
                placeholder="Describe visible overflow/damage, weather, duration, and whether it is recurring."
              />
            </label>

            <label className="edsn-field">
              <span>Masked external docket ref (optional)</span>
              <input
                type="text"
                maxLength={48}
                value={draft.maskedRef}
                onChange={(e) => {
                  const next = e.target.value;
                  onDraftChange({ maskedRef: next });
                  const check = validateMaskedReference(next);
                  setRefError(check.error || '');
                  setRefWarning(check.warning || '');
                }}
                placeholder="e.g., DJB-***4821"
                aria-invalid={Boolean(refError)}
              />
              {refError && <span className="edsn-error-text" role="alert">{refError}</span>}
              {refWarning && !refError && <span className="edsn-small edsn-muted">{refWarning}</span>}
            </label>
          </div>

          {liveRedactionCheck.hadRedactions && (
            <div className="edsn-callout edsn-callout--warning" role="status">
              <span>
                <strong>Sensitive text detected:</strong> Before saving or exporting, these items will be auto-redacted:{' '}
                {liveRedactionCheck.redactions.map((item) => item.label).join(', ')}.
              </span>
            </div>
          )}
        </fieldset>

        {duplicateMatches.length > 0 && (
          <div className="edsn-callout edsn-callout--warning" role="region" aria-label="Possible duplicate reports found">
            <div>
              <strong>Possible duplicate or recurring report found ({duplicateMatches.length})</strong>
              <p className="edsn-small">
                Check existing local reports before creating another entry. Linking as a follow-up keeps chronology together without losing recurrence history.
              </p>
              <ul className="edsn-duplicate-list">
                {duplicateMatches.slice(0, 3).map((match) => (
                  <li key={match.report.id} className="edsn-duplicate-item">
                    <div>
                      <strong>{match.report.title}</strong>{' '}
                      <span className="edsn-badge edsn-badge--warning">
                        {match.confidence === 'high' ? 'Likely match' : 'Possible match'} ({match.score}%)
                      </span>
                      {match.report.isSynthetic && (
                        <span className="edsn-badge edsn-badge--neutral">Synthetic sample</span>
                      )}
                      <p className="edsn-small edsn-muted">
                        {match.reasons.join(' · ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="edsn-btn edsn-btn--secondary"
                      onClick={() => onLinkFollowUp(match.report.id, draft)}
                    >
                      Log as follow-up on this report
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {validationError && (
          <div className="edsn-callout edsn-callout--danger" role="alert">
            <span>{validationError}</span>
          </div>
        )}
        {redactionNotice && (
          <div className="edsn-callout edsn-callout--info" role="status">
            <span>{redactionNotice}</span>
          </div>
        )}

        <div className="edsn-inline-actions">
          <button type="submit" className="edsn-btn edsn-btn--primary">
            {routingPlan.locationAssessment.readyForOfficialDispatch
              ? 'Save prepared local draft'
              : 'Save incomplete draft locally'}
          </button>
          <button
            type="button"
            className="edsn-btn edsn-btn--secondary"
            onClick={() => onGoToTab('routing')}
          >
            Review cross-agency routing
          </button>
          <button
            type="button"
            className="edsn-btn edsn-btn--secondary"
            onClick={() => onGoToTab('evidence')}
          >
            Check safety &amp; evidence rules
          </button>
        </div>
      </form>
    </div>
  );
}

export function RoutingAndEscalationPanel({
  routingPlan,
  completedEscalationIds,
  onToggleEscalationStep,
  onResetEscalation,
  lowBandwidth,
  plainLanguage,
}) {
  const { stateProfile, safeStateLinks } = routingPlan;
  return (
    <div className="edsn-panel">
      <div className="edsn-panel__head">
        <h2>Cross-Agency Routing &amp; Official Escalation</h2>
        <p className="edsn-muted">
          {plainLanguage
            ? 'Different offices handle sewage pipes, rain drains, public toilets, highways, and pollution. Use the routing plan below so your complaint reaches the right authority.'
            : 'Deterministic cross-agency routing based on your selected hazard category, ownership boundary, weather context, and jurisdiction. Confirm current Citizen Charter terms directly on official portals.'}
        </p>
      </div>

      {routingPlan.locationAssessment.status !== LOCATION_COMPLETENESS.COMPLETE_COARSE && (
        <div className="edsn-callout edsn-callout--warning" role="status">
          <span>
            <strong>Provisional routing (incomplete location):</strong>{' '}
            {routingPlan.locationAssessment.guidance}
          </span>
        </div>
      )}

      <div className="edsn-card-grid">
        {routingPlan.emergencyFirst && (
          <article className="edsn-card edsn-card--danger">
            <span className="edsn-badge edsn-badge--danger">Emergency first</span>
            <h3>{routingPlan.emergencyFirst.name}</h3>
            <p className="edsn-small">{routingPlan.emergencyFirst.role}</p>
            <p className="edsn-small">
              <strong>Channel:</strong> {routingPlan.emergencyFirst.channelLabel}
            </p>
            <p className="edsn-small edsn-muted">{routingPlan.emergencyFirst.note}</p>
          </article>
        )}

        <article className="edsn-card edsn-card--accent">
          <span className="edsn-badge edsn-badge--ok">Primary authority</span>
          <h3>{routingPlan.primaryAuthority.name}</h3>
          <p className="edsn-small">{routingPlan.primaryAuthority.role}</p>
          <p className="edsn-small">
            <strong>Channel:</strong> {routingPlan.primaryAuthority.channelLabel}
          </p>
          <p className="edsn-small edsn-muted">{routingPlan.primaryAuthority.note}</p>
        </article>

        {routingPlan.parallelAuthorities.map((authority) => (
          <article key={authority.id} className="edsn-card">
            <span className="edsn-badge edsn-badge--info">Parallel / cross-agency</span>
            <h3>{authority.name}</h3>
            <p className="edsn-small">{authority.role}</p>
            <p className="edsn-small">
              <strong>Channel:</strong> {authority.channelLabel}
            </p>
            <p className="edsn-small edsn-muted">{authority.note}</p>
          </article>
        ))}
      </div>

      <section className="edsn-card" aria-labelledby="edsn-state-portal-heading">
        <div className="edsn-inline-row">
          <h3 id="edsn-state-portal-heading">Verified Portal Context: {stateProfile.name}</h3>
          <span
            className={`edsn-badge ${
              stateProfile.status === 'verified' ? 'edsn-badge--ok' : 'edsn-badge--warning'
            }`}
          >
            {stateProfile.status === 'verified' ? 'Verified portal list' : 'Partial / fallback'}
          </span>
        </div>
        <dl className="edsn-dl">
          <div>
            <dt>Water / Sewerage / ULB</dt>
            <dd>
              {stateProfile.waterBoardName}
              {safeStateLinks.waterBoardUrl ? (
                <>
                  {' '}
                  —{' '}
                  <a
                    href={safeStateLinks.waterBoardUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="edsn-link"
                  >
                    Open official portal {!lowBandwidth && <ExternalLink size={12} aria-hidden="true" />}
                  </a>
                </>
              ) : (
                <span className="edsn-muted"> (local URL unavailable — confirm with your municipality)</span>
              )}
            </dd>
          </div>
          <div>
            <dt>Helpline (verified scope only)</dt>
            <dd>{stateProfile.verifiedHelpline}</dd>
          </div>
          <div>
            <dt>State / Central Grievance Portal</dt>
            <dd>
              {stateProfile.grievancePortalName}
              {safeStateLinks.grievancePortalUrl ? (
                <>
                  {' '}
                  —{' '}
                  <a
                    href={safeStateLinks.grievancePortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="edsn-link"
                  >
                    Open portal {!lowBandwidth && <ExternalLink size={12} aria-hidden="true" />}
                  </a>
                </>
              ) : (
                <span className="edsn-muted"> (unavailable)</span>
              )}
            </dd>
          </div>
          <div>
            <dt>Pollution Control Board / PCC</dt>
            <dd>
              {stateProfile.pollutionBoardName || 'Not preloaded for this state'}
              {safeStateLinks.pollutionBoardUrl ? (
                <>
                  {' '}
                  —{' '}
                  <a
                    href={safeStateLinks.pollutionBoardUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="edsn-link"
                  >
                    Open portal {!lowBandwidth && <ExternalLink size={12} aria-hidden="true" />}
                  </a>
                </>
              ) : (
                <span className="edsn-muted"> (check cpcb.gov.in directory)</span>
              )}
            </dd>
          </div>
          <div>
            <dt>Fees &amp; Timelines</dt>
            <dd>{stateProfile.feeAndSlaNote}</dd>
          </div>
          <div>
            <dt>Last verified</dt>
            <dd>{stateProfile.lastVerifiedDate}</dd>
          </div>
        </dl>
      </section>

      <section className="edsn-card" aria-labelledby="edsn-handoff-heading">
        <h3 id="edsn-handoff-heading">Cross-Agency Handoff &amp; Uncertainty Notes</h3>
        <ul className="edsn-compact-list">
          {routingPlan.handoffNotes.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
        <p className="edsn-small edsn-muted">{routingPlan.uncertaintyNote}</p>
      </section>

      <section className="edsn-card" aria-labelledby="edsn-escalation-heading">
        <div className="edsn-inline-row edsn-space-between">
          <h3 id="edsn-escalation-heading">Official Escalation Ladder (local checklist)</h3>
          <button type="button" className="edsn-btn edsn-btn--secondary" onClick={onResetEscalation}>
            Reset checklist
          </button>
        </div>
        <ol className="edsn-escalation-list">
          {ESCALATION_LADDER.map((item) => {
            const done = completedEscalationIds.includes(item.id);
            const src = OFFICIAL_SOURCES.find((s) => s.id === item.sourceId);
            const safeUrl = src?.sourceUrl ? safeOfficialHttpsUrl(src.sourceUrl) : null;
            return (
              <li key={item.id} className={`edsn-escalation-item${done ? ' edsn-escalation-item--done' : ''}`}>
                <label className="edsn-checkbox-inline">
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() => onToggleEscalationStep(item.id)}
                  />
                  <strong>
                    Step {item.step}: {item.title}
                  </strong>
                </label>
                <p className="edsn-small">
                  <strong>When:</strong> {item.when}
                </p>
                <p className="edsn-small">
                  <strong>Authority:</strong> {item.authority}
                </p>
                <p className="edsn-small edsn-muted">
                  <strong>Prerequisite:</strong> {item.prerequisite} · {item.timelineNote}
                </p>
                {safeUrl && src && (
                  <p className="edsn-small">
                    <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="edsn-link">
                      {src.title}
                    </a>{' '}
                    <span className="edsn-muted">
                      ({src.jurisdiction} · Verified {src.lastVerifiedDate || 'date unavailable'})
                    </span>
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="edsn-card" aria-labelledby="edsn-companion-heading">
        <h3 id="edsn-companion-heading">Related Civic Help Setu Workflows</h3>
        <p className="edsn-small edsn-muted">
          Use these companion tools for city-specific review queues, outfall pollution benchmarks, desilting audits, or connection services.
        </p>
        <ul className="edsn-companion-grid">
          {COMPANION_ROUTES.map((route) => (
            <li key={route.to} className="edsn-companion-card">
              <Link to={route.to} className="edsn-link">
                {route.title}
              </Link>
              <p className="edsn-small edsn-muted">{route.scope}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function SafetyAndEvidencePanel({
  categoryId,
  onEvidenceNoteReady,
  plainLanguage,
  lowBandwidth,
}) {
  const [checkedItems, setCheckedItems] = useState([]);
  const [photoStatus, setPhotoStatus] = useState('');
  const [photoError, setPhotoError] = useState('');
  const category = getCategoryById(categoryId);
  const items = [
    ...SAFE_EVIDENCE_CHECKLIST.common,
    ...(SAFE_EVIDENCE_CHECKLIST.byCategory[categoryId] || []),
  ];

  function toggleItem(text) {
    setCheckedItems((prev) =>
      prev.includes(text) ? prev.filter((entry) => entry !== text) : [...prev, text],
    );
  }

  async function handlePhotoCheck(event) {
    setPhotoStatus('');
    setPhotoError('');
    const file = event.target.files?.[0];
    if (!file) return;

    const nameCheck = checkAttachmentNameSafety(file.name);
    if (!nameCheck.ok) {
      setPhotoError(nameCheck.reason);
      return;
    }

    const result = await stripImageMetadata(file);
    if (!result.ok) {
      setPhotoError(result.reason || 'Photo metadata could not be verified safely.');
      return;
    }
    const note = `${result.notice} Original file stays on your device — not uploaded. Remember: faces, children, and vehicle plates inside image pixels are NOT automatically blurred.`;
    setPhotoStatus(note);
    onEvidenceNoteReady(
      `Local photo checked (${result.status}, ${result.byteLength} bytes, not uploaded).`,
    );
  }

  return (
    <div className="edsn-panel">
      <div className="edsn-panel__head">
        <h2>Safety Rules &amp; Safe Evidence Guidance</h2>
        <p className="edsn-muted">
          {plainLanguage
            ? 'Your safety comes first. Do not touch sewage, open drains, or wires. Only note what you can see safely from dry ground.'
            : 'Strict exposure-avoidance guidance grounded in CDC floodwater precautions and India’s statutory ban on hazardous manual cleaning. Civic Help Setu never provides DIY sewer or chemical cleanup instructions.'}
        </p>
      </div>

      <section className="edsn-callout edsn-callout--danger" role="region" aria-label="Unsafe actions to avoid">
        {!lowBandwidth && <ShieldAlert size={22} aria-hidden="true" />}
        <div>
          <h3>Never do these (no DIY cleanup)</h3>
          <ul className="edsn-compact-list">
            {SAFE_EVIDENCE_CHECKLIST.neverDo.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          <p className="edsn-small">
            References:{' '}
            <a
              href="https://www.indiacode.nic.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="edsn-link"
            >
              India Code — Manual Scavengers Act, 2013
            </a>{' '}
            ·{' '}
            <a
              href="https://www.cdc.gov/floods/safety/floodwater-after-a-disaster-or-emergency-safety.html"
              target="_blank"
              rel="noopener noreferrer"
              className="edsn-link"
            >
              US CDC Floodwater Safety (general guidance)
            </a>
          </p>
        </div>
      </section>

      <section className="edsn-card" aria-labelledby="edsn-evidence-checklist-heading">
        <h3 id="edsn-evidence-checklist-heading">
          Safe Observation Checklist — {category.label}
        </h3>
        <ul className="edsn-checklist">
          {items.map((text) => (
            <li key={text}>
              <label className="edsn-checkbox-inline">
                <input
                  type="checkbox"
                  checked={checkedItems.includes(text)}
                  onChange={() => toggleItem(text)}
                />
                <span>{text}</span>
              </label>
            </li>
          ))}
        </ul>
        <p className="edsn-small edsn-muted">
          Checked {checkedItems.length} of {items.length} observation reminders locally.
        </p>
      </section>

      <section className="edsn-card" aria-labelledby="edsn-photo-check-heading">
        <h3 id="edsn-photo-check-heading">Optional Local Photo Metadata Check (Never Uploaded)</h3>
        <p className="edsn-small edsn-muted">
          Uses Civic Help Setu’s client-side metadata stripper to check JPEG/PNG/WebP photos for EXIF/GPS tags locally. SVG, HTML, executables, and double-extension files are blocked. Files are never sent to any server.
        </p>
        <label className="edsn-field">
          <span>Select a photo to inspect locally</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoCheck} />
        </label>
        {photoError && (
          <div className="edsn-callout edsn-callout--danger" role="alert">
            <span>{photoError}</span>
          </div>
        )}
        {photoStatus && (
          <div className="edsn-callout edsn-callout--ok" role="status">
            <span>{photoStatus}</span>
          </div>
        )}
      </section>

      <section className="edsn-card" aria-labelledby="edsn-glossary-heading">
        <h3 id="edsn-glossary-heading">Plain-Language Civic Terms</h3>
        <dl className="edsn-dl">
          {PLAIN_LANGUAGE_GLOSSARY.map((entry) => (
            <div key={entry.term}>
              <dt>{entry.term}</dt>
              <dd>{entry.plain}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

export function ReportsHistoryPanel({
  reports,
  storageMode,
  storageError,
  referenceDate,
  onUpdateStatus,
  onDeleteReport,
  onLoadSamples,
  onClearAll,
  onAnnounce,
  lowBandwidth,
}) {
  const [filterUrgency, setFilterUrgency] = useState('all');
  const [selectedReportId, setSelectedReportId] = useState(null);
  const [exportAck, setExportAck] = useState(false);
  const [statusUpdates, setStatusUpdates] = useState({});
  const [copyMessage, setCopyMessage] = useState('');

  const filtered = useMemo(() => {
    if (filterUrgency === 'all') return reports;
    return reports.filter((rep) => rep.urgencyId === filterUrgency);
  }, [filterUrgency, reports]);

  const activeDraftReport =
    reports.find((r) => r.id === selectedReportId) || filtered[0] || null;

  const activeDraftText = useMemo(() => {
    if (!activeDraftReport) return '';
    const plan = resolveRoutingPlan({
      categoryId: activeDraftReport.categoryId,
      hazardFlags: activeDraftReport.hazardFlags,
      weatherContext: activeDraftReport.weatherContext,
      stateCode: activeDraftReport.stateCode,
      serviceAreaId: activeDraftReport.serviceAreaId,
      district: activeDraftReport.district,
      wardOrZone: activeDraftReport.wardOrZone,
      landmark: activeDraftReport.landmark,
      approxCoords: activeDraftReport.approxCoords,
      referenceDate,
    });
    return buildSafeDispatchDraft(activeDraftReport, plan);
  }, [activeDraftReport, referenceDate]);

  async function handleCopyDraft() {
    if (!exportAck || !activeDraftText) return;
    try {
      await navigator.clipboard.writeText(activeDraftText);
      setCopyMessage('Redacted draft copied. Nothing was submitted to any authority.');
      onAnnounce('Redacted draft copied to clipboard.');
    } catch {
      setCopyMessage('Clipboard unavailable. Select text inside the preview box and copy manually.');
    }
  }

  return (
    <div className="edsn-panel">
      <div className="edsn-panel__head">
        <h2>Local Reports, Duplicate Links &amp; Status History</h2>
        <p className="edsn-muted">
          Storage mode: <strong>{storageMode === 'localStorage' ? 'Browser localStorage (device only)' : 'In-memory session fallback'}</strong>. All entries are private local notes — Civic Help Setu never submits or verifies official statuses.
        </p>
      </div>

      {storageError && (
        <div className="edsn-callout edsn-callout--warning" role="alert">
          <span>{storageError}</span>
        </div>
      )}

      <div className="edsn-inline-row edsn-space-between">
        <div className="edsn-inline-actions">
          <label className="edsn-inline-row">
            <span className="edsn-small">Filter urgency</span>
            <select
              value={filterUrgency}
              onChange={(e) => setFilterUrgency(e.target.value)}
            >
              <option value="all">All ({reports.length})</option>
              {Object.values(URGENCY_META).map((meta) => (
                <option key={meta.id} value={meta.id}>
                  {meta.shortLabel}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="edsn-inline-actions">
          {reports.length > 0 && (
            <>
              <button type="button" className="edsn-btn edsn-btn--secondary" onClick={onLoadSamples}>
                Load synthetic samples
              </button>
              <button type="button" className="edsn-btn edsn-btn--secondary" onClick={onClearAll}>
                Clear all local notes
              </button>
            </>
          )}
        </div>
      </div>

      {reports.length === 0 ? (
        <EmptyState
          title="No local drainage reports saved yet"
          message="Create a report draft in the Report & Triage tab, or load clearly labelled synthetic sample records to explore duplicate detection and status history."
          actionLabel="Load synthetic samples"
          onAction={onLoadSamples}
          provenanceNote="Local browser notes only — no server sync or public incident map."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No reports match this urgency filter"
          message="Switch the filter back to All to inspect every local note."
          actionLabel="Show all reports"
          onAction={() => setFilterUrgency('all')}
        />
      ) : (
        <div className="edsn-report-list">
          {filtered.map((report) => {
            const updateDraft = statusUpdates[report.id] || {
              status: report.status,
              note: '',
            };
            const isSynthetic =
              report.isSynthetic || report.dataLayer === DATA_LAYERS.SYNTHETIC_SAMPLE;
            return (
              <article key={report.id} className="edsn-card">
                <div className="edsn-inline-row edsn-space-between">
                  <div className="edsn-inline-row">
                    <UrgencyBadge level={report.urgencyId} />
                    <span className="edsn-badge edsn-badge--neutral">
                      {getStatusLabel(report.status)}
                    </span>
                    <span className="edsn-badge edsn-badge--warning">Not submitted</span>
                    {isSynthetic && (
                      <span className="edsn-badge edsn-badge--info">
                        Illustrative Sample — Synthetic
                      </span>
                    )}
                    {report.locationCompleteness !== LOCATION_COMPLETENESS.COMPLETE_COARSE && (
                      <span className="edsn-badge edsn-badge--warning">Incomplete location</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="edsn-btn edsn-btn--secondary"
                    aria-label={`Delete local report ${report.title}`}
                    onClick={() => onDeleteReport(report.id)}
                  >
                    {!lowBandwidth && <Trash2 size={14} aria-hidden="true" />} Delete
                  </button>
                </div>

                <h3>{report.title}</h3>
                <p className="edsn-small edsn-muted">
                  {getCategoryById(report.categoryId).label} ·{' '}
                  {getStateProfile(report.stateCode).name} · {report.district || 'District missing'} ·{' '}
                  {report.wardOrZone || 'Ward missing'} · Landmark: {report.landmark || 'Missing'} ·{' '}
                  Observed: {report.observedDate}
                </p>
                {report.linkedParentId && (
                  <p className="edsn-small">
                    <strong>Linked duplicate / follow-up parent:</strong> {report.linkedParentId}
                  </p>
                )}
                {report.maskedRef && (
                  <p className="edsn-small">
                    <strong>Masked reference:</strong> {report.maskedRef}
                  </p>
                )}
                {report.summary && <p className="edsn-small">{report.summary}</p>}

                <div className="edsn-inline-actions">
                  <button
                    type="button"
                    className="edsn-btn edsn-btn--secondary"
                    onClick={() => setSelectedReportId(report.id)}
                  >
                    Preview draft for export
                  </button>
                </div>

                <details className="edsn-details">
                  <summary>Status history ({report.statusHistory.length} event{report.statusHistory.length === 1 ? '' : 's'})</summary>
                  <ol className="edsn-timeline">
                    {report.statusHistory.map((evt) => (
                      <li key={evt.id}>
                        <strong>{getStatusLabel(evt.status)}</strong>{' '}
                        <span className="edsn-muted">
                          ({evt.timestamp.slice(0, 16).replace('T', ' ')} UTC ·{' '}
                          {evt.source === 'system_check' ? 'privacy check' : 'user note'})
                        </span>
                        <p className="edsn-small">{evt.note}</p>
                      </li>
                    ))}
                  </ol>

                  <div className="edsn-grid edsn-spacer-top">
                    <label className="edsn-field">
                      <span>Add status update (local note)</span>
                      <select
                        value={updateDraft.status}
                        onChange={(e) =>
                          setStatusUpdates((prev) => ({
                            ...prev,
                            [report.id]: { ...updateDraft, status: e.target.value },
                          }))
                        }
                      >
                        {REPORT_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="edsn-field">
                      <span>Note (auto-redacted)</span>
                      <input
                        type="text"
                        maxLength={240}
                        value={updateDraft.note}
                        onChange={(e) =>
                          setStatusUpdates((prev) => ({
                            ...prev,
                            [report.id]: { ...updateDraft, note: e.target.value },
                          }))
                        }
                        placeholder="e.g., Recurred after rain; called helpline"
                      />
                    </label>
                  </div>
                  <div className="edsn-inline-actions">
                    <button
                      type="button"
                      className="edsn-btn edsn-btn--secondary"
                      onClick={() => {
                        onUpdateStatus(report.id, updateDraft.status, updateDraft.note);
                        setStatusUpdates((prev) => ({
                          ...prev,
                          [report.id]: { status: updateDraft.status, note: '' },
                        }));
                      }}
                    >
                      Append status event
                    </button>
                  </div>
                </details>
              </article>
            );
          })}
        </div>
      )}

      {reports.length > 0 && activeDraftReport && (
        <section className="edsn-card" aria-labelledby="edsn-export-heading">
          <h3 id="edsn-export-heading">Privacy-Gated Draft &amp; Exports</h3>
          <p className="edsn-small edsn-muted">
            Previewing: <strong>{activeDraftReport.title}</strong>. CSV cells neutralize spreadsheet formulas (CWE-1236) and JSON strips forbidden sensitive keys.
          </p>
          <pre className="edsn-pre" tabIndex={0}>
            {activeDraftText}
          </pre>

          <label className="edsn-checkbox-inline edsn-spacer-top">
            <input
              type="checkbox"
              checked={exportAck}
              onChange={(e) => setExportAck(e.target.checked)}
            />
            <span>
              I understand this export is a local draft (NOT submitted to any government authority) and contains no private personal identifiers.
            </span>
          </label>

          <div className="edsn-inline-actions">
            <button
              type="button"
              className="edsn-btn edsn-btn--primary"
              disabled={!exportAck}
              onClick={handleCopyDraft}
            >
              {!lowBandwidth && <ClipboardCopy size={14} aria-hidden="true" />} Copy draft text
            </button>
            <button
              type="button"
              className="edsn-btn edsn-btn--secondary"
              disabled={!exportAck}
              onClick={() => {
                downloadTextFile('drainage-report-draft.txt', activeDraftText, 'text/plain;charset=utf-8');
                onAnnounce('Downloaded redacted TXT draft.');
              }}
            >
              {!lowBandwidth && <Download size={14} aria-hidden="true" />} Download .txt
            </button>
            <button
              type="button"
              className="edsn-btn edsn-btn--secondary"
              disabled={!exportAck}
              onClick={() => {
                downloadTextFile(
                  'drainage-reports-local.csv',
                  buildSafeCsvExport(reports),
                  'text/csv;charset=utf-8',
                );
                onAnnounce('Downloaded formula-safe CSV export.');
              }}
            >
              Download .csv (safe)
            </button>
            <button
              type="button"
              className="edsn-btn edsn-btn--secondary"
              disabled={!exportAck}
              onClick={() => {
                downloadTextFile(
                  'drainage-reports-local.json',
                  buildSafeJsonExport(reports),
                  'application/json;charset=utf-8',
                );
                onAnnounce('Downloaded sanitized JSON export.');
              }}
            >
              Download .json (safe)
            </button>
          </div>
          {copyMessage && <p className="edsn-small edsn-status-text" role="status">{copyMessage}</p>}
        </section>
      )}
    </div>
  );
}

export function SourcesAndStatusPanel({ referenceDate, summary, lowBandwidth }) {
  const [filterState, setFilterState] = useState('all');
  const [query, setQuery] = useState('');

  const enriched = useMemo(
    () =>
      OFFICIAL_SOURCES.map((src) => ({
        ...src,
        freshness: evaluateSourceFreshness(src, referenceDate),
      })),
    [referenceDate],
  );

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return enriched.filter((src) => {
      if (filterState !== 'all' && src.freshness.state !== filterState) return false;
      if (!term) return true;
      return `${src.title} ${src.authority} ${src.jurisdiction} ${src.summary} ${src.uncertaintyNote}`
        .toLowerCase()
        .includes(term);
    });
  }, [enriched, filterState, query]);

  return (
    <div className="edsn-panel">
      <div className="edsn-panel__head">
        <h2>Official Sources, Freshness &amp; Data Limitations</h2>
        <p className="edsn-muted">
          Owner: {CATALOG_METADATA.ownerTeam} · Ruleset {CATALOG_METADATA.ruleVersion} · Reference date: {referenceDate}
        </p>
      </div>

      <div className="edsn-kpi-grid" role="region" aria-label="Source freshness summary">
        <div className="edsn-kpi">
          <strong>{summary.verified}</strong>
          <span className="edsn-small edsn-muted">Verified</span>
        </div>
        <div className="edsn-kpi">
          <strong>{summary.stale + summary.expired}</strong>
          <span className="edsn-small edsn-muted">Stale / Expired</span>
        </div>
        <div className="edsn-kpi">
          <strong>{summary.unavailable}</strong>
          <span className="edsn-small edsn-muted">Unavailable</span>
        </div>
        <div className="edsn-kpi">
          <strong>{summary.missing + summary.conflicting + summary.incomplete}</strong>
          <span className="edsn-small edsn-muted">Missing / Conflicting / Partial</span>
        </div>
      </div>

      {summary.hasUnavailableSources && (
        <div className="edsn-callout edsn-callout--warning" role="status">
          <span>
            <strong>Unavailable live feeds:</strong> No unified live municipal complaint API or live rainfall stream is connected. Status entries inside this app remain manual local notes only.
          </span>
        </div>
      )}

      <div className="edsn-grid">
        <label className="edsn-field">
          <span>Filter by source status</span>
          <select value={filterState} onChange={(e) => setFilterState(e.target.value)}>
            <option value="all">All statuses ({enriched.length})</option>
            {Object.values(FRESHNESS_STATES).map((state) => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </select>
        </label>
        <label className="edsn-field">
          <span>Search sources or jurisdictions</span>
          <input
            type="search"
            maxLength={80}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Delhi, BWSSB, CDC, culvert"
          />
        </label>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="No matching official sources"
          message="Try clearing your search words or selecting All statuses."
          actionLabel="Reset source filters"
          onAction={() => {
            setFilterState('all');
            setQuery('');
          }}
        />
      ) : (
        <div className="edsn-table-wrap">
          <table className="edsn-table">
            <caption>
              Authoritative sources with URL, jurisdiction, publication/last-verified date, freshness status, and uncertainty notes
            </caption>
            <thead>
              <tr>
                <th scope="col">Source &amp; Authority</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Official URL</th>
                <th scope="col">Dates</th>
                <th scope="col">Status &amp; Uncertainty</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((src) => (
                <tr key={src.id}>
                  <td>
                    <strong>{src.title}</strong>
                    <div className="edsn-small edsn-muted">{src.authority}</div>
                    <div className="edsn-small">{src.summary}</div>
                  </td>
                  <td className="edsn-small">{src.jurisdiction}</td>
                  <td className="edsn-small">
                    {src.freshness.safeUrl ? (
                      <a
                        href={src.freshness.safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="edsn-link edsn-wrap"
                      >
                        {src.freshness.safeUrl}{' '}
                        {!lowBandwidth && <ExternalLink size={12} aria-hidden="true" />}
                      </a>
                    ) : (
                      <span className="edsn-muted">Unavailable</span>
                    )}
                  </td>
                  <td className="edsn-small">
                    <div>Published: {src.publishedDate || 'Unavailable'}</div>
                    <div>Verified: {src.lastVerifiedDate || 'Unavailable'}</div>
                  </td>
                  <td>
                    <FreshnessBadge freshness={src.freshness} />
                    <div className="edsn-small edsn-muted">{src.freshness.reason}</div>
                    <div className="edsn-small">{src.uncertaintyNote}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section className="edsn-card" aria-labelledby="edsn-maintenance-heading">
        <h3 id="edsn-maintenance-heading">Source Ownership &amp; Review Cadence</h3>
        <p className="edsn-small">{CATALOG_METADATA.reviewCadenceSummary}</p>
        <p className="edsn-small edsn-muted">
          Maintainers re-verify HTTPS reachability, official domain ownership, jurisdiction scope, and helpline wording in Git pull requests. Uncertain fees, office hours, and SLAs are explicitly left unstated rather than estimated.
        </p>
      </section>
    </div>
  );
}
