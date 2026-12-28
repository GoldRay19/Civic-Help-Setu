/**
 * @file AuditForm.jsx
 * @description Interactive 7-dimension evidence-led checklist for government school
 * building safety (classrooms, sanitation, drinking water, electrical safety,
 * fire exits, ramps, repair follow-up), with neutral observation validation,
 * appealable automated routing, and client-side EXIF/metadata-stripped evidence upload.
 */

import { useState } from 'react';
import { ShieldAlert, UploadCloud, Trash2, Scale, ExternalLink } from 'lucide-react';
import {
  INSPECTION_DIMENSIONS,
  DIMENSION_META,
} from '../schemas/governmentSchoolBuildingSafetySchema.js';
import {
  CHECKLIST_QUESTIONS_BY_DIMENSION,
  STATE_OPTIONS,
  SCHOOL_CATEGORIES,
} from '../data/governmentSchoolBuildingSources.js';
import { calculateOverallReadiness } from '../utils/sourceUtils.js';
import {
  getComplaintChannelForDimension,
  classifyObservationWithAppealMetadata,
} from '../utils/complaintChannelUtils.js';
import {
  USER_OBSERVATION_LABEL,
  validateNeutralObservationText,
} from '../../../services/governmentSchoolBuildingSafetyService.js';
import {
  EVIDENCE_PRIVACY_DISCLOSURE,
  validateAndSanitizeSchoolEvidence,
} from '../../../services/governmentSchoolBuildingSafetyEvidenceService.js';
import { safeHttpUrl } from '../../../utils/safeContent.js';

export default function AuditForm({
  draft,
  onUpdateDraft,
  onAddEvidence,
  onRemoveEvidence,
  onSubmitAppeal,
  lowBandwidth = false,
  onCompleteChecklist,
}) {
  const [activeDim, setActiveDim] = useState(INSPECTION_DIMENSIONS[0]);
  const [obsError, setObsError] = useState('');
  const [obsWarning, setObsWarning] = useState('');
  const [childPrivacyConfirmed, setChildPrivacyConfirmed] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadStatus, setUploadStatus] = useState('');
  const [appealReason, setAppealReason] = useState('');
  const [appealSeverity, setAppealSeverity] = useState('moderate');
  const [appealFeedback, setAppealFeedback] = useState('');

  const dimensions = draft?.dimensions || {};
  const checkedIds = draft?.checkedItemIds || [];
  const observations = draft?.observations || {};
  const evidenceInventory = draft?.evidenceInventory || [];
  const overallReadiness = calculateOverallReadiness(dimensions);

  const dimQuestions = CHECKLIST_QUESTIONS_BY_DIMENSION[activeDim] || [];
  const flaggedForActiveDim = dimQuestions.filter((q) => !checkedIds.includes(q.id));
  const classification = classifyObservationWithAppealMetadata({
    dimensionId: activeDim,
    readinessScore: dimensions[activeDim] ?? 60,
    flaggedCount: flaggedForActiveDim.length,
    schoolType: draft?.schoolType || 'government',
  });
  const channel = getComplaintChannelForDimension(activeDim);
  const safeChannelUrl = safeHttpUrl(channel.portalUrl);

  const handleFieldChange = (field, value) => {
    onUpdateDraft({ [field]: value });
  };

  const handleDimensionScoreChange = (dimId, rawScore) => {
    const num = Math.max(0, Math.min(100, Number(rawScore) || 0));
    onUpdateDraft({
      dimensions: { ...dimensions, [dimId]: num },
    });
  };

  const handleToggleCheck = (checkId) => {
    const exists = checkedIds.includes(checkId);
    const next = exists ? checkedIds.filter((id) => id !== checkId) : [...checkedIds, checkId];
    onUpdateDraft({ checkedItemIds: next });
  };

  const handleObservationChange = (dimId, rawValue) => {
    const verdict = validateNeutralObservationText(rawValue);
    if (!verdict.valid) {
      setObsError(verdict.errors[0]);
      setObsWarning('');
      return;
    }
    setObsError('');
    setObsWarning(verdict.warnings[0] || '');
    onUpdateDraft({
      observations: { ...observations, [dimId]: verdict.cleanText },
    });
  };

  const handleFileChange = async (event) => {
    const file = event.target?.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploadStatus('');
    const result = await validateAndSanitizeSchoolEvidence(file, {
      noMinorFacesOrPiiConfirmed: childPrivacyConfirmed,
      existingItems: evidenceInventory,
    });
    if (!result.ok) {
      setUploadError(result.error?.message || 'Attachment rejected.');
      event.target.value = '';
      return;
    }
    onAddEvidence(result.item);
    setUploadStatus(
      `Prepared "${result.item.displayName}" (${result.item.sizeLabel}). Metadata stripped: ${result.item.metadataRemoved.length ? result.item.metadataRemoved.join(', ') : 'none found'}.`
    );
    event.target.value = '';
  };

  const handleAppealClassification = (event) => {
    event.preventDefault();
    setAppealFeedback('');
    if (!appealReason || appealReason.trim().length < 12) {
      setAppealFeedback('Please enter a factual explanation of at least 12 characters without personal details.');
      return;
    }
    const verdict = validateNeutralObservationText(appealReason);
    if (!verdict.valid) {
      setAppealFeedback(verdict.errors[0]);
      return;
    }
    onSubmitAppeal?.({
      dimensionId: activeDim,
      requestedSeverity: appealSeverity,
      requestedTier: classification.suggestedTier,
      reason: verdict.cleanText,
    });
    setAppealReason('');
    setAppealFeedback('Classification appeal recorded in your checklist summary and queued if server review is available.');
  };

  return (
    <div>
      <div className="gsbs-banner gsbs-banner--info">
        <span>
          <strong>{USER_OBSERVATION_LABEL}.</strong> Checklist scores and notes reflect your on-site observations only; never collect Aadhaar, passwords, student names, faces, or payment credentials.
        </span>
        <span className="gsbs-badge gsbs-badge--user">Readiness index: {overallReadiness}/100</span>
      </div>

      {/* School Context */}
      <div className="gsbs-card" style={{ marginBottom: '1rem' }}>
        <h3 style={{ marginTop: 0 }}>School &amp; Location Context (Minimal &amp; Non-Identifying)</h3>
        <div className="gsbs-grid">
          <div className="gsbs-field">
            <label className="gsbs-label" htmlFor="gsbs-school-alias">School alias / public name</label>
            <input
              id="gsbs-school-alias"
              type="text"
              className="gsbs-input"
              maxLength={100}
              value={draft?.schoolAlias || ''}
              onChange={(e) => handleFieldChange('schoolAlias', e.target.value)}
              placeholder="e.g., Govt Upper Primary School, Block A"
            />
          </div>

          <div className="gsbs-field">
            <label className="gsbs-label" htmlFor="gsbs-udise-code">11-digit UDISE+ code (optional)</label>
            <input
              id="gsbs-udise-code"
              type="text"
              inputMode="numeric"
              maxLength={11}
              className="gsbs-input"
              value={draft?.udiseCode || ''}
              onChange={(e) => handleFieldChange('udiseCode', e.target.value.replace(/\D/g, '').slice(0, 11))}
              placeholder="11 digits (e.g., 09150101101)"
            />
          </div>

          <div className="gsbs-field">
            <label className="gsbs-label" htmlFor="gsbs-draft-state">State / UT</label>
            <select
              id="gsbs-draft-state"
              className="gsbs-select"
              value={draft?.stateCode || 'ALL'}
              onChange={(e) => handleFieldChange('stateCode', e.target.value)}
            >
              {STATE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div className="gsbs-field">
            <label className="gsbs-label" htmlFor="gsbs-district-ward">District / Block / Municipal Ward</label>
            <input
              id="gsbs-district-ward"
              type="text"
              className="gsbs-input"
              maxLength={80}
              value={draft?.districtOrWard || ''}
              onChange={(e) => handleFieldChange('districtOrWard', e.target.value)}
              placeholder="e.g., Block North / Ward 14"
            />
          </div>

          <div className="gsbs-field">
            <label className="gsbs-label" htmlFor="gsbs-school-type">Management category</label>
            <select
              id="gsbs-school-type"
              className="gsbs-select"
              value={draft?.schoolType || 'government'}
              onChange={(e) => handleFieldChange('schoolType', e.target.value)}
            >
              {SCHOOL_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 7-Dimension Selector */}
      <div className="gsbs-card" style={{ marginBottom: '1rem' }}>
        <h3 style={{ marginTop: 0 }}>7 Essential Safety &amp; Facility Dimensions</h3>
        <div className="gsbs-actions" style={{ marginBottom: '0.9rem' }} role="group" aria-label="Inspection categories">
          {INSPECTION_DIMENSIONS.map((dimId) => {
            const meta = DIMENSION_META[dimId];
            const selected = activeDim === dimId;
            return (
              <button
                key={dimId}
                type="button"
                className={`gsbs-btn ${selected ? 'gsbs-btn--primary' : ''}`}
                aria-pressed={selected}
                onClick={() => setActiveDim(dimId)}
              >
                {meta.label} ({dimensions[dimId] ?? 60}%)
              </button>
            );
          })}
        </div>

        <div className="gsbs-grid--wide">
          <div>
            <h4 style={{ marginTop: 0 }}>{DIMENSION_META[activeDim].plainLabel}</h4>
            <fieldset style={{ border: '1px solid var(--border-main)', borderRadius: '0.6rem', padding: '0.75rem' }}>
              <legend style={{ fontWeight: 700, fontSize: '0.85rem', padding: '0 0.35rem' }}>
                Verify physical conditions (check items confirmed working)
              </legend>
              {dimQuestions.map((item) => (
                <label key={item.id} className="gsbs-check-row" htmlFor={`chk-${item.id}`}>
                  <input
                    id={`chk-${item.id}`}
                    type="checkbox"
                    checked={checkedIds.includes(item.id)}
                    onChange={() => handleToggleCheck(item.id)}
                  />
                  <span>
                    {item.label} <small style={{ color: 'var(--text-secondary)' }}>({item.officialNormRef})</small>
                  </span>
                </label>
              ))}
            </fieldset>

            <div className="gsbs-field" style={{ marginTop: '0.85rem' }}>
              <label className="gsbs-label" htmlFor={`score-${activeDim}`}>
                User-estimated condition score for {DIMENSION_META[activeDim].label}: {dimensions[activeDim] ?? 60}/100
              </label>
              <input
                id={`score-${activeDim}`}
                type="range"
                min={0}
                max={100}
                step={5}
                value={dimensions[activeDim] ?? 60}
                onChange={(e) => handleDimensionScoreChange(activeDim, e.target.value)}
              />
            </div>

            <div className="gsbs-field" style={{ marginTop: '0.85rem' }}>
              <label className="gsbs-label" htmlFor={`obs-${activeDim}`}>
                Neutral observation note ({USER_OBSERVATION_LABEL})
              </label>
              <textarea
                id={`obs-${activeDim}`}
                rows={3}
                className="gsbs-textarea"
                value={observations[activeDim] || ''}
                onChange={(e) => handleObservationChange(activeDim, e.target.value)}
                placeholder="Describe physical facts and counts (e.g., '2 of 4 girls toilet doors lack latches; observed on 2026-12-20'). Never enter names or personal IDs."
              />
              {obsError && (
                <p className="gsbs-banner gsbs-banner--danger" role="alert" style={{ marginTop: '0.4rem' }}>
                  {obsError}
                </p>
              )}
              {obsWarning && (
                <p className="gsbs-banner gsbs-banner--warn" role="status" style={{ marginTop: '0.4rem' }}>
                  {obsWarning}
                </p>
              )}
            </div>
          </div>

          {/* Routing & Appealable Classification */}
          <div className="gsbs-card" style={{ background: 'var(--bg-card)' }}>
            <h4 style={{ marginTop: 0 }}>
              <Scale size={16} aria-hidden="true" /> Responsible Authority &amp; Indicative Routing
            </h4>
            <p style={{ fontSize: '0.85rem', marginTop: 0 }}>
              <span className="gsbs-badge gsbs-badge--stale">Indicative • Appealable</span>{' '}
              Severity: <strong>{classification.suggestedSeverity}</strong> · Tier: <strong>{classification.suggestedTier}</strong>
            </p>
            <p style={{ fontSize: '0.86rem' }}>{classification.rationale}</p>
            <p style={{ fontSize: '0.86rem' }}>
              <strong>Channel:</strong> {channel.name.standard} ({channel.tier})
            </p>
            {!lowBandwidth && (
              <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                <strong>Required evidence:</strong> {channel.requiredEvidence.plain}
              </p>
            )}
            {safeChannelUrl && (
              <p>
                <a href={safeChannelUrl} target="_blank" rel="noopener noreferrer" className="gsbs-btn">
                  Visit official guidance portal <ExternalLink size={13} aria-hidden="true" />
                </a>
                <span style={{ display: 'block', fontSize: '0.75rem', marginTop: '0.25rem', color: 'var(--text-secondary)' }}>
                  Leaves Civic Help Setu. Does not submit an application.
                </span>
              </p>
            )}

            <form onSubmit={handleAppealClassification} style={{ marginTop: '0.85rem', borderTop: '1px solid var(--border-main)', paddingTop: '0.75rem' }}>
              <p style={{ fontSize: '0.82rem', fontWeight: 700, marginTop: 0 }}>
                Dispute or appeal this automated classification
              </p>
              <div className="gsbs-field" style={{ marginBottom: '0.5rem' }}>
                <label className="gsbs-label" htmlFor="gsbs-appeal-severity">Requested severity</label>
                <select
                  id="gsbs-appeal-severity"
                  className="gsbs-select"
                  value={appealSeverity}
                  onChange={(e) => setAppealSeverity(e.target.value)}
                >
                  <option value="critical">Critical hazard</option>
                  <option value="moderate">Moderate gap</option>
                  <option value="advisory">Advisory maintenance</option>
                </select>
              </div>
              <div className="gsbs-field" style={{ marginBottom: '0.5rem' }}>
                <label className="gsbs-label" htmlFor="gsbs-appeal-reason">Factual reason for appeal</label>
                <input
                  id="gsbs-appeal-reason"
                  type="text"
                  className="gsbs-input"
                  value={appealReason}
                  onChange={(e) => setAppealReason(e.target.value)}
                  placeholder="Why should severity or authority tier differ?"
                />
              </div>
              <button type="submit" className="gsbs-btn">
                Record classification appeal
              </button>
              {appealFeedback && (
                <p role="status" style={{ fontSize: '0.82rem', marginTop: '0.4rem' }}>{appealFeedback}</p>
              )}
            </form>
          </div>
        </div>
      </div>

      {/* Privacy-First Evidence Sanitization */}
      <div className="gsbs-card">
        <h3 style={{ marginTop: 0 }}>
          <UploadCloud size={18} aria-hidden="true" /> Private Facility Evidence Preparation (Device-Only)
        </h3>
        <div className="gsbs-banner gsbs-banner--warn">
          <span>
            <ShieldAlert size={16} aria-hidden="true" /> {EVIDENCE_PRIVACY_DISCLOSURE}
          </span>
        </div>

        <label className="gsbs-check-row" htmlFor="gsbs-child-privacy-confirm">
          <input
            id="gsbs-child-privacy-confirm"
            type="checkbox"
            checked={childPrivacyConfirmed}
            onChange={(e) => setChildPrivacyConfirmed(e.target.checked)}
          />
          <span>
            I confirm this file depicts physical facilities only and contains NO student faces, student names, Aadhaar numbers, or personal identity documents.
          </span>
        </label>

        <div className="gsbs-field" style={{ maxWidth: '420px', marginTop: '0.5rem' }}>
          <label className="gsbs-label" htmlFor="gsbs-evidence-file">
            Attach facility photo or PDF (JPEG, PNG, WebP, or PDF up to 5 MB)
          </label>
          <input
            id="gsbs-evidence-file"
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleFileChange}
            className="gsbs-input"
          />
        </div>

        {uploadError && (
          <p className="gsbs-banner gsbs-banner--danger" role="alert" style={{ marginTop: '0.6rem' }}>
            {uploadError}
          </p>
        )}
        {uploadStatus && (
          <p className="gsbs-banner gsbs-banner--info" role="status" style={{ marginTop: '0.6rem' }}>
            {uploadStatus}
          </p>
        )}

        {evidenceInventory.length > 0 && (
          <ul style={{ marginTop: '0.85rem', paddingLeft: '1.1rem' }}>
            {evidenceInventory.map((item) => (
              <li key={item.id} style={{ marginBottom: '0.5rem' }}>
                <strong>{item.displayName}</strong> ({item.mime}, {item.sizeLabel}, SHA-256 <code>{item.sha256.slice(0, 12)}…</code>)
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Removed: {item.metadataRemoved?.length ? item.metadataRemoved.join(', ') : 'none present'}. {item.remainingExposureNote}
                </div>
                <button
                  type="button"
                  className="gsbs-btn"
                  onClick={() => onRemoveEvidence(item.id)}
                  style={{ marginTop: '0.25rem' }}
                >
                  <Trash2 size={13} aria-hidden="true" /> Remove from checklist
                </button>
              </li>
            ))}
          </ul>
        )}

        {onCompleteChecklist && (
          <div style={{ marginTop: '1rem' }}>
            <button type="button" className="gsbs-btn gsbs-btn--primary" onClick={onCompleteChecklist}>
              Proceed to Summary &amp; Export
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
