/**
 * @file GuidePanels.jsx
 * @description Accessible panels for discovery routing, scheme vs clinical
 * pre-check, authorised channels & evidence checklist, repair & local follow-up
 * tracker, official source provenance, and administrator content maintenance (#7294).
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORISED_CHANNELS,
  DEVICE_CATEGORIES,
  ESCALATION_LADDER,
  EVIDENCE_CHECKLIST,
  MAINTENANCE_GOVERNANCE_CHECKLIST,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildAppointmentSummaryText,
  buildFollowUpCsv,
  buildFollowUpJson,
  buildMaintenancePatchMarkdown,
  computeSourceAuditSummary,
  evaluateAdministrativeEligibility,
  evaluateSourceFreshness,
  filterAuditedSources,
  getSourceById,
  resolveJurisdictionRoute,
} from './engine.js';
import {
  detectSensitivePatterns,
  redactCivicText,
  safeHttpsUrl,
} from './privacy.js';
import {
  ALLOWED_AGE_BANDS,
  ALLOWED_DATA_STATUSES,
  ALLOWED_DISABILITY_BENCHMARKS,
  ALLOWED_FOLLOWUP_STAGES,
  ALLOWED_INCOME_SLABS,
  ALLOWED_SOURCE_ISSUES,
  ALLOWED_UDID_STATUSES,
  ALLOWED_WORKFLOW_STAGES,
  DEFAULT_REFERENCE_DATE,
  validateFollowUpEntry,
  validateMaintenanceDraft,
} from './schema.js';
import { GLOSSARY_ITEMS } from './translations.js';

function triggerDownload(filename, content, mimeType) {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export function FreshnessBadge({ freshness }) {
  const status = freshness?.effectiveStatus || 'incomplete';
  return (
    <span className={`dadg-badge dadg-badge--${status}`}>
      <span aria-hidden="true">{freshness?.badgeSymbol || '?'}</span>
      <span>{freshness?.badgeLabel || 'Incomplete'}</span>
    </span>
  );
}

export function SourceCard({ source, referenceDate = DEFAULT_REFERENCE_DATE }) {
  if (!source) return null;
  const freshness = source.freshness || evaluateSourceFreshness(source, referenceDate);
  const safeUrl = safeHttpsUrl(source.url);

  return (
    <article className="dadg-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0 }}>{source.title}</h3>
        <FreshnessBadge freshness={freshness} />
      </div>
      <p className="dadg-meta-line" style={{ margin: '0.35rem 0' }}>
        <strong>Authority:</strong> {source.authority} · <strong>Jurisdiction:</strong> {source.jurisdiction}
      </p>
      <p className="dadg-meta-line" style={{ margin: '0.25rem 0' }}>
        <strong>Effective period:</strong> {source.effectivePeriod || 'Not stated'} ·{' '}
        <strong>Last verified:</strong> {source.lastVerifiedDate || 'Not yet verified'}
      </p>
      <p className="dadg-meta-line" style={{ margin: '0.25rem 0' }}>
        <strong>Data type:</strong>{' '}
        {source.dataKind === 'illustrative_edge_case'
          ? 'Illustrative edge case (transparent gap/conflict example)'
          : 'Official reference metadata'}
      </p>
      <p style={{ margin: '0.4rem 0' }}>{source.notes}</p>
      <p className="dadg-meta-line" style={{ margin: '0.25rem 0' }}>
        <strong>Fee note:</strong> {source.feeSummary}
      </p>
      <p className="dadg-meta-line" style={{ margin: '0.25rem 0' }}>
        <strong>Timeline note:</strong> {source.timelineSummary}
      </p>
      {freshness.reasons.length > 0 && (
        <ul style={{ margin: '0.4rem 0', paddingLeft: '1.2rem' }}>
          {freshness.reasons.map((reason) => (
            <li key={reason} className="dadg-error-text">
              {reason}
            </li>
          ))}
        </ul>
      )}
      {safeUrl ? (
        <a
          className="dadg-link"
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open official portal ({safeUrl})
        </a>
      ) : (
        <span className="dadg-meta-line">
          No verified active HTTPS link available — confirm directly with issuing office.
        </span>
      )}
    </article>
  );
}

const STAGE_LABELS = {
  discovery: 'Scheme discovery',
  assessment: 'Assessment (scheme vs clinical)',
  eligibility: 'Eligibility pre-check',
  authorised_channel: 'Authorised channels',
  distribution: 'Distribution & receipts',
  repair_support: 'Repair & maintenance',
};

export function DiscoverAndRoutePanel({
  stateId,
  setStateId,
  stage,
  setStage,
  referenceDate,
  onNavigateTab,
}) {
  const route = useMemo(
    () => resolveJurisdictionRoute(stateId, stage, referenceDate),
    [stateId, stage, referenceDate]
  );

  return (
    <section className="dadg-panel" aria-labelledby="dadg-discover-heading">
      <h2 id="dadg-discover-heading">Jurisdiction-Aware Scheme Discovery &amp; Routing</h2>
      <p>
        Select your State/UT and current workflow step to see official authorities, central and state
        scheme notes, verification status, and safe next steps.
      </p>

      <div className="dadg-form-grid">
        <div className="dadg-field">
          <label htmlFor="dadg-route-state">State / Union Territory</label>
          <select
            id="dadg-route-state"
            className="dadg-select"
            value={stateId}
            onChange={(e) => setStateId(e.target.value)}
          >
            {STATE_PROFILES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="dadg-field">
          <label htmlFor="dadg-route-stage">Current Journey Stage</label>
          <select
            id="dadg-route-stage"
            className="dadg-select"
            value={stage}
            onChange={(e) => setStage(e.target.value)}
          >
            {ALLOWED_WORKFLOW_STAGES.map((key) => (
              <option key={key} value={key}>
                {STAGE_LABELS[key] || key}
              </option>
            ))}
          </select>
        </div>
      </div>

      {route.warnings.length > 0 && (
        <div className="dadg-result-box dadg-result-box--warn" role="note">
          <strong>Important Verification Alerts</strong>
          <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem' }}>
            {route.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="dadg-card" style={{ marginTop: '0.9rem' }}>
        <h3 style={{ marginTop: 0 }}>{route.profile.name} — Routing Summary</h3>
        <p style={{ margin: '0.25rem 0' }}>
          <strong>State department:</strong> {route.profile.stateDepartment}
        </p>
        <p style={{ margin: '0.25rem 0' }}>
          <strong>Local office:</strong> {route.profile.localOffice}
        </p>
        <p style={{ margin: '0.25rem 0' }}>
          <strong>State programme note:</strong> {route.profile.stateSchemeName} —{' '}
          {route.profile.stateSchemeNote}
        </p>
        <p style={{ margin: '0.45rem 0 0' }}>
          <strong>Stage guidance ({STAGE_LABELS[stage]}):</strong> {route.stageGuidance}
        </p>
        <div className="dadg-btn-row">
          <button
            type="button"
            className="dadg-btn"
            onClick={() => onNavigateTab('assessment')}
          >
            Go to Administrative Pre-Check
          </button>
          <button
            type="button"
            className="dadg-btn dadg-btn--secondary"
            onClick={() => onNavigateTab('channels')}
          >
            View Authorised Channels &amp; Checklist
          </button>
        </div>
      </div>

      <h3>Traceable Official Sources for {route.profile.name}</h3>
      <div className="dadg-grid">
        {route.sources.map((src) => (
          <SourceCard key={src.id} source={src} referenceDate={referenceDate} />
        ))}
      </div>
    </section>
  );
}

const BENCHMARK_LABELS = {
  yes_40_plus: 'Certified benchmark disability (≥40%)',
  under_40: 'Certified disability below 40%',
  assessment_pending: 'Assessment / certificate pending',
  unsure: 'Not sure yet',
};

const UDID_LABELS = {
  has_udid_or_enrolment: 'Have UDID card or enrolment number',
  state_cert_only: 'Have state disability certificate only',
  none_yet: 'No certificate / UDID yet',
  unsure: 'Unsure',
};

const INCOME_LABELS = {
  up_to_15000: 'Up to ₹15,000 / month',
  '15001_to_22500': '₹15,001 to ₹22,500 / month',
  '22501_to_30000': '₹22,501 to ₹30,000 / month',
  above_30000: 'Above ₹30,000 / month',
  bpl_card_holder: 'BPL card holder / notified exemption',
  unsure: 'Unsure (need income verification)',
};

const AGE_LABELS = {
  under_12: 'Under 12 years',
  '12_to_17': '12 to 17 years',
  '18_to_59': '18 to 59 years',
  '60_plus': '60 years or older',
  unsure: 'Unsure',
};

export function AssessmentPanel({
  stateId,
  setStateId,
  deviceCategory,
  setDeviceCategory,
  referenceDate,
  onAnnounce,
}) {
  const [ageBand, setAgeBand] = useState('18_to_59');
  const [disabilityBenchmark, setDisabilityBenchmark] = useState('yes_40_plus');
  const [udidStatus, setUdidStatus] = useState('has_udid_or_enrolment');
  const [incomeSlab, setIncomeSlab] = useState('15001_to_22500');
  const [receivedSameDeviceBefore, setReceivedSameDeviceBefore] = useState('no');
  const [lastIssueDate, setLastIssueDate] = useState('');
  const [result, setResult] = useState(null);
  const [errors, setErrors] = useState({});

  function handleSubmit(event) {
    event.preventDefault();
    const evaluation = evaluateAdministrativeEligibility(
      {
        stateId,
        ageBand,
        disabilityBenchmark,
        udidStatus,
        incomeSlab,
        deviceCategory,
        receivedSameDeviceBefore,
        lastIssueDate,
      },
      referenceDate
    );
    setResult(evaluation);
    setErrors(evaluation.errors || {});
    if (!evaluation.valid) {
      onAnnounce('Please correct the highlighted pre-check validation errors.');
    } else {
      onAnnounce(`Pre-check ready: ${evaluation.headline}`);
    }
  }

  return (
    <section className="dadg-panel" aria-labelledby="dadg-assess-heading">
      <h2 id="dadg-assess-heading">Administrative Eligibility Pre-Check (Separate from Clinical Assessment)</h2>
      <div className="dadg-grid" style={{ marginBottom: '1rem' }}>
        <div className="dadg-card">
          <h3 style={{ marginTop: 0 }}>What this check covers (Administrative)</h3>
          <p style={{ margin: 0 }}>
            Published scheme thresholds such as ≥40% benchmark disability, UDID requirement, monthly
            family income slab, age-based RVY pathway, and repeat-issue intervals.
          </p>
        </div>
        <div className="dadg-card">
          <h3 style={{ marginTop: 0 }}>What this check does NOT do (Clinical)</h3>
          <p style={{ margin: 0 }}>
            It does NOT diagnose conditions, evaluate medical suitability, or recommend specific
            devices/models. Always undergo in-person functional fitting at an authorised centre.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="dadg-form-grid">
          <div className="dadg-field">
            <label htmlFor="dadg-assess-state">State / Union Territory</label>
            <select
              id="dadg-assess-state"
              className="dadg-select"
              value={stateId}
              onChange={(e) => setStateId(e.target.value)}
              aria-invalid={Boolean(errors.stateId)}
            >
              {STATE_PROFILES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            {errors.stateId && <span className="dadg-error-text" role="alert">{errors.stateId}</span>}
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-assess-age">Age Band</label>
            <select
              id="dadg-assess-age"
              className="dadg-select"
              value={ageBand}
              onChange={(e) => setAgeBand(e.target.value)}
              aria-invalid={Boolean(errors.ageBand)}
            >
              {ALLOWED_AGE_BANDS.map((band) => (
                <option key={band} value={band}>
                  {AGE_LABELS[band]}
                </option>
              ))}
            </select>
            {errors.ageBand && <span className="dadg-error-text" role="alert">{errors.ageBand}</span>}
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-assess-benchmark">Disability Certification Status</label>
            <select
              id="dadg-assess-benchmark"
              className="dadg-select"
              value={disabilityBenchmark}
              onChange={(e) => setDisabilityBenchmark(e.target.value)}
              aria-invalid={Boolean(errors.disabilityBenchmark)}
            >
              {ALLOWED_DISABILITY_BENCHMARKS.map((val) => (
                <option key={val} value={val}>
                  {BENCHMARK_LABELS[val]}
                </option>
              ))}
            </select>
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-assess-udid">UDID / Certificate Type</label>
            <select
              id="dadg-assess-udid"
              className="dadg-select"
              value={udidStatus}
              onChange={(e) => setUdidStatus(e.target.value)}
              aria-invalid={Boolean(errors.udidStatus)}
            >
              {ALLOWED_UDID_STATUSES.map((val) => (
                <option key={val} value={val}>
                  {UDID_LABELS[val]}
                </option>
              ))}
            </select>
            <span className="dadg-helper-text">Do not enter your UDID or certificate number.</span>
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-assess-income">Monthly Family Income Slab</label>
            <select
              id="dadg-assess-income"
              className="dadg-select"
              value={incomeSlab}
              onChange={(e) => setIncomeSlab(e.target.value)}
              aria-invalid={Boolean(errors.incomeSlab)}
            >
              {ALLOWED_INCOME_SLABS.map((val) => (
                <option key={val} value={val}>
                  {INCOME_LABELS[val]}
                </option>
              ))}
            </select>
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-assess-category">Functional Support Category (Non-Medical)</label>
            <select
              id="dadg-assess-category"
              className="dadg-select"
              value={deviceCategory}
              onChange={(e) => setDeviceCategory(e.target.value)}
            >
              {DEVICE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-assess-repeat">Received same device type under a scheme before?</label>
            <select
              id="dadg-assess-repeat"
              className="dadg-select"
              value={receivedSameDeviceBefore}
              onChange={(e) => {
                setReceivedSameDeviceBefore(e.target.value);
                if (e.target.value !== 'yes') setLastIssueDate('');
              }}
            >
              <option value="no">No / First enquiry</option>
              <option value="yes">Yes — check repeat-issue interval</option>
              <option value="unsure">Unsure</option>
            </select>
          </div>

          {receivedSameDeviceBefore === 'yes' && (
            <div className="dadg-field">
              <label htmlFor="dadg-assess-lastdate">Approximate previous issue date</label>
              <input
                id="dadg-assess-lastdate"
                type="date"
                className="dadg-input"
                max={referenceDate}
                value={lastIssueDate}
                onChange={(e) => setLastIssueDate(e.target.value)}
                aria-invalid={Boolean(errors.lastIssueDate)}
                aria-describedby={errors.lastIssueDate ? 'dadg-lastdate-err' : undefined}
              />
              {errors.lastIssueDate && (
                <span id="dadg-lastdate-err" className="dadg-error-text" role="alert">
                  {errors.lastIssueDate}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="dadg-btn-row">
          <button type="submit" className="dadg-btn">
            Check Indicative Scheme Pathway
          </button>
        </div>
      </form>

      {result && result.valid && (
        <div
          className={`dadg-result-box${
            ['cooling_period_review', 'below_adip_benchmark', 'income_above_adip_limit', 'outside_india_confirm'].includes(
              result.outcomeCode
            )
              ? ' dadg-result-box--warn'
              : ''
          }`}
          role="region"
          aria-live="polite"
          aria-label="Administrative pre-check result"
        >
          <h3 style={{ marginTop: 0 }}>{result.headline}</h3>
          <p>{result.administrativeSummary}</p>
          <p className="dadg-meta-line">
            <strong>Indicative tier:</strong> {result.subsidyBand} ·{' '}
            <strong>Repeat rule:</strong> {result.repeatIntervalRule}
          </p>
          <p>
            <strong>Clinical boundary:</strong> {result.clinicalBoundaryNote}
          </p>
          <h3>Recommended Next Steps</h3>
          <ol style={{ paddingLeft: '1.25rem' }}>
            {result.nextSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <h3>Caveats &amp; Verification Status</h3>
          <ul style={{ paddingLeft: '1.25rem' }}>
            {result.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
          <p className="dadg-meta-line">
            <strong>Traceable sources:</strong>{' '}
            {result.sourceIds
              .map((id) => getSourceById(id)?.title)
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      )}
    </section>
  );
}

export function ChannelsAndChecklistPanel({
  stateId,
  deviceCategory,
  setDeviceCategory,
  checkedItems,
  onToggleChecked,
  communicationPreference,
  setCommunicationPreference,
  caregiverAssisted,
  setCaregiverAssisted,
  onAnnounce,
  referenceDate,
}) {
  const [summaryStatus, setSummaryStatus] = useState('');
  const selectedCategory =
    DEVICE_CATEGORIES.find((cat) => cat.id === deviceCategory) ||
    DEVICE_CATEGORIES[DEVICE_CATEGORIES.length - 1];

  const checkedLabels = EVIDENCE_CHECKLIST.filter((item) =>
    checkedItems.includes(item.id)
  ).map((item) => item.label);

  const summaryText = useMemo(
    () =>
      buildAppointmentSummaryText({
        stateId,
        deviceCategory,
        checkedItemLabels: checkedLabels,
        communicationPreference,
        caregiverAssisted,
      }),
    [stateId, deviceCategory, checkedLabels, communicationPreference, caregiverAssisted]
  );

  function handleDownloadSummary() {
    const ok = triggerDownload(
      'assistive-device-appointment-prep.txt',
      summaryText,
      'text/plain;charset=utf-8'
    );
    const msg = ok
      ? 'Appointment preparation summary downloaded locally.'
      : 'Download blocked by browser — copy the text preview below.';
    setSummaryStatus(msg);
    onAnnounce(msg);
  }

  return (
    <section className="dadg-panel" aria-labelledby="dadg-channels-heading">
      <h2 id="dadg-channels-heading">Authorised Channels &amp; Document Checklist</h2>

      <div className="dadg-result-box dadg-result-box--warn" role="note">
        <strong>Authorised Channel Rule:</strong> Under published ADIP guidelines, assistive devices
        are issued through approved government agencies and camps (ARJUN, ALIMCO, PMD-VKs, National
        Institutes, CRCs, DDRCs). <strong>Do not purchase privately first</strong> expecting ADIP
        reimbursement.
      </div>

      <h3>Non-Medical Functional Device Category</h3>
      <div className="dadg-form-grid">
        <div className="dadg-field">
          <label htmlFor="dadg-channel-cat">Explore functional category</label>
          <select
            id="dadg-channel-cat"
            className="dadg-select"
            value={deviceCategory}
            onChange={(e) => setDeviceCategory(e.target.value)}
          >
            {DEVICE_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>
        <div className="dadg-field">
          <label htmlFor="dadg-comm-pref">Preferred communication format for appointments</label>
          <select
            id="dadg-comm-pref"
            className="dadg-select"
            value={communicationPreference}
            onChange={(e) => setCommunicationPreference(e.target.value)}
          >
            <option value="plain_text">Plain-text written follow-up</option>
            <option value="large_print">Large print</option>
            <option value="screen_reader">Screen-reader-friendly digital copy</option>
            <option value="sign_language">Sign-language / interpreter support</option>
            <option value="assisted_audio">Audio / verbal explanation</option>
          </select>
        </div>
      </div>

      <div className="dadg-card">
        <p style={{ margin: '0 0 0.3rem' }}>
          <strong>{selectedCategory.label}:</strong> {selectedCategory.examples}
        </p>
        <p style={{ margin: '0 0 0.3rem' }}>
          <strong>Typical authorised channels:</strong> {selectedCategory.channelHint}
        </p>
        <p style={{ margin: 0 }}>
          <strong>Clinical distinction:</strong> {selectedCategory.clinicalNotice}
        </p>
      </div>

      <h3>Authorised Distribution &amp; Assessment Channels</h3>
      <div className="dadg-grid">
        {AUTHORISED_CHANNELS.map((channel) => {
          const src = getSourceById(channel.sourceId);
          const url = safeHttpsUrl(src?.url);
          const freshness = evaluateSourceFreshness(src, referenceDate);
          return (
            <article key={channel.id} className="dadg-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
                <h4 style={{ margin: 0 }}>{channel.name}</h4>
                <FreshnessBadge freshness={freshness} />
              </div>
              <p className="dadg-meta-line" style={{ margin: '0.35rem 0' }}>
                <strong>Role:</strong> {channel.role}
              </p>
              <p style={{ margin: '0.25rem 0' }}>{channel.bestFor}</p>
              <p className="dadg-meta-line" style={{ margin: '0.25rem 0' }}>
                <strong>Caution:</strong> {channel.warning}
              </p>
              {url && (
                <a className="dadg-link" href={url} target="_blank" rel="noopener noreferrer">
                  Visit {src.title}
                </a>
              )}
            </article>
          );
        })}
      </div>

      <h3>Document &amp; Appointment Preparation Checklist ({checkedItems.length}/{EVIDENCE_CHECKLIST.length} checked)</h3>
      <div>
        {EVIDENCE_CHECKLIST.map((item) => (
          <label key={item.id} className="dadg-checklist-item">
            <input
              type="checkbox"
              checked={checkedItems.includes(item.id)}
              onChange={() => onToggleChecked(item.id)}
            />
            <span>
              <strong>{item.label}</strong>
              <span className="dadg-meta-line" style={{ display: 'block' }}>
                {item.category} · Used for: {item.requiredFor}
              </span>
              <span className="dadg-helper-text" style={{ display: 'block' }}>
                {item.note}
              </span>
            </span>
          </label>
        ))}
      </div>

      <label className="dadg-checklist-item">
        <input
          type="checkbox"
          checked={caregiverAssisted}
          onChange={(e) => setCaregiverAssisted(e.target.checked)}
        />
        <span>
          <strong>A caregiver or support person will accompany me</strong>
          <span className="dadg-helper-text" style={{ display: 'block' }}>
            Helps include companion seating/access reminders in your printable appointment summary.
          </span>
        </span>
      </label>

      <h3>Printable Appointment Preparation Sheet (Local Only)</h3>
      <pre className="dadg-pre" aria-label="Appointment preparation summary preview">
        {summaryText}
      </pre>
      {summaryStatus && (
        <div className="dadg-result-box dadg-result-box--success" role="status">
          {summaryStatus}
        </div>
      )}
      <div className="dadg-btn-row">
        <button type="button" className="dadg-btn" onClick={handleDownloadSummary}>
          Download Summary (.txt)
        </button>
        <button
          type="button"
          className="dadg-btn dadg-btn--secondary"
          onClick={() => typeof window !== 'undefined' && window.print && window.print()}
        >
          Print Preparation Sheet
        </button>
      </div>
    </section>
  );
}

const STAGE_FOLLOWUP_LABELS = {
  exploring_schemes: 'Exploring schemes',
  assessment_scheduled: 'Assessment scheduled',
  application_prepared: 'Application prepared',
  camp_or_centre_visited: 'Camp / centre visited',
  awaiting_distribution: 'Awaiting distribution',
  device_received: 'Device received',
  repair_or_warranty_enquiry: 'Repair / warranty enquiry',
  grievance_escalated: 'Grievance escalated',
};

export function RepairAndFollowUpPanel({
  stateId,
  followUps,
  onAddFollowUp,
  onDeleteFollowUp,
  referenceDate,
  onAnnounce,
}) {
  const [shortLabel, setShortLabel] = useState('');
  const [deviceCategory, setDeviceCategory] = useState('mobility');
  const [stage, setStage] = useState('repair_or_warranty_enquiry');
  const [channelType, setChannelType] = useState('ALIMCO / PMD-VK');
  const [eventDate, setEventDate] = useState(referenceDate);
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [accessibilityNote, setAccessibilityNote] = useState('');
  const [functionalNote, setFunctionalNote] = useState('');
  const [errors, setErrors] = useState({});
  const [sensitiveAlert, setSensitiveAlert] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');

  function handleSave(event) {
    event.preventDefault();
    const candidate = {
      shortLabel,
      deviceCategory,
      stage,
      eventDate,
      nextFollowUpDate,
    };
    const validation = validateFollowUpEntry(candidate, referenceDate);
    if (!validation.valid) {
      setErrors(validation.errors);
      setStatusMessage('');
      onAnnounce('Fix highlighted errors before saving the local follow-up record.');
      return;
    }

    const combinedText = `${shortLabel} ${accessibilityNote} ${functionalNote}`;
    const detected = detectSensitivePatterns(combinedText);
    setSensitiveAlert(detected);

    onAddFollowUp({
      id: `fu-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      shortLabel: redactCivicText(shortLabel, { max: 100, multiline: false }),
      stateId,
      deviceCategory,
      stage,
      channelType,
      eventDate,
      nextFollowUpDate,
      accessibilityNote: redactCivicText(accessibilityNote, { max: 240, multiline: true }),
      functionalNote: redactCivicText(functionalNote, { max: 400, multiline: true }),
      updatedAt: new Date().toISOString().slice(0, 19),
    });

    setErrors({});
    setShortLabel('');
    setNextFollowUpDate('');
    setAccessibilityNote('');
    setFunctionalNote('');
    const message =
      detected.length > 0
        ? `Saved locally with automatic PII redaction (${detected.join(', ')}).`
        : 'Saved locally to your browser follow-up log.';
    setStatusMessage(message);
    onAnnounce(message);
  }

  return (
    <section className="dadg-panel" aria-labelledby="dadg-repair-heading">
      <h2 id="dadg-repair-heading">Distribution, Repair Support &amp; Local Follow-Up Log</h2>

      <div className="dadg-grid" style={{ marginBottom: '1rem' }}>
        <div className="dadg-card">
          <h3 style={{ marginTop: 0 }}>Safety &amp; Repair Rule</h3>
          <p style={{ margin: 0 }}>
            Do not attempt unsafe self-repairs on mobility, battery, or powered devices. Describe
            functional issues only (e.g., “brake not holding” or “battery not charging”) without
            medical diagnoses.
          </p>
        </div>
        <div className="dadg-card">
          <h3 style={{ marginTop: 0 }}>Related Civic Help Setu Guides</h3>
          <ul style={{ margin: 0, paddingLeft: '1.15rem' }}>
            <li>
              <Link className="dadg-link" to="/device-support">
                Assistive device repair &amp; warranty guide
              </Link>
            </li>
            <li>
              <Link className="dadg-link" to="/assistive-device-lifecycle">
                Assistive device lifecycle navigator
              </Link>
            </li>
            <li>
              <Link className="dadg-link" to="/pwd-disaster-support">
                Disaster relief &amp; damaged device replacement
              </Link>
            </li>
            <li>
              <Link className="dadg-link" to="/learn/rti-application-transfer-first-appeal-checklist">
                RTI application &amp; first appeal checklist
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <h3>Grievance Escalation Ladder</h3>
      <ol style={{ paddingLeft: '1.25rem' }}>
        {ESCALATION_LADDER.map((step) => {
          const src = getSourceById(step.sourceId);
          const url = safeHttpsUrl(src?.url);
          return (
            <li key={step.step} style={{ marginBottom: '0.55rem' }}>
              <strong>{step.level}:</strong> {step.authority} — {step.whenToUse}{' '}
              {url && (
                <a className="dadg-link" href={url} target="_blank" rel="noopener noreferrer">
                  ({step.channelLabel})
                </a>
              )}
            </li>
          );
        })}
      </ol>

      <h3>Add Local Follow-Up Entry (Privacy-Safe, Stored Only on This Device)</h3>
      <form onSubmit={handleSave} noValidate autoComplete="off">
        <div className="dadg-form-grid">
          <div className="dadg-field">
            <label htmlFor="dadg-fu-label">Short non-identifying label</label>
            <input
              id="dadg-fu-label"
              className="dadg-input"
              placeholder="e.g., Mobility aid camp follow-up"
              value={shortLabel}
              onChange={(e) => setShortLabel(e.target.value)}
              aria-invalid={Boolean(errors.shortLabel)}
            />
            {errors.shortLabel && <span className="dadg-error-text" role="alert">{errors.shortLabel}</span>}
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-fu-category">Device category</label>
            <select
              id="dadg-fu-category"
              className="dadg-select"
              value={deviceCategory}
              onChange={(e) => setDeviceCategory(e.target.value)}
            >
              {DEVICE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-fu-stage">Stage</label>
            <select
              id="dadg-fu-stage"
              className="dadg-select"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              {ALLOWED_FOLLOWUP_STAGES.map((st) => (
                <option key={st} value={st}>
                  {STAGE_FOLLOWUP_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-fu-channel">Authorised channel</label>
            <select
              id="dadg-fu-channel"
              className="dadg-select"
              value={channelType}
              onChange={(e) => setChannelType(e.target.value)}
            >
              <option value="ALIMCO / PMD-VK">ALIMCO / PMD-VK</option>
              <option value="ARJUN Portal">ARJUN Portal</option>
              <option value="DDRC">DDRC</option>
              <option value="National Institute / CRC">National Institute / CRC</option>
              <option value="State Welfare Office">State Welfare Office</option>
              <option value="Undecided">Undecided</option>
            </select>
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-fu-date">Event date</label>
            <input
              id="dadg-fu-date"
              type="date"
              className="dadg-input"
              max={referenceDate}
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              aria-invalid={Boolean(errors.eventDate)}
            />
            {errors.eventDate && <span className="dadg-error-text" role="alert">{errors.eventDate}</span>}
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-fu-next">Next follow-up date (optional)</label>
            <input
              id="dadg-fu-next"
              type="date"
              className="dadg-input"
              value={nextFollowUpDate}
              onChange={(e) => setNextFollowUpDate(e.target.value)}
              aria-invalid={Boolean(errors.nextFollowUpDate)}
            />
            {errors.nextFollowUpDate && (
              <span className="dadg-error-text" role="alert">{errors.nextFollowUpDate}</span>
            )}
          </div>
        </div>

        <div className="dadg-form-grid">
          <div className="dadg-field">
            <label htmlFor="dadg-fu-access">Accessibility need note (optional)</label>
            <textarea
              id="dadg-fu-access"
              className="dadg-textarea"
              placeholder="e.g., Request step-free entry or sign-language support"
              value={accessibilityNote}
              onChange={(e) => setAccessibilityNote(e.target.value)}
            />
          </div>
          <div className="dadg-field">
            <label htmlFor="dadg-fu-note">Functional note (no diagnosis, UDID, phone, or serial #)</label>
            <textarea
              id="dadg-fu-note"
              className="dadg-textarea"
              placeholder="e.g., Asked whether spare wheel support is available under warranty"
              value={functionalNote}
              onChange={(e) => setFunctionalNote(e.target.value)}
            />
          </div>
        </div>

        {sensitiveAlert.length > 0 && (
          <div className="dadg-banner dadg-banner--privacy" role="alert">
            <strong>Privacy Shield Activated:</strong> Sensitive pattern(s) detected and
            automatically redacted before saving ({sensitiveAlert.join(', ')}).
          </div>
        )}

        {statusMessage && (
          <div className="dadg-result-box dadg-result-box--success" role="status">
            {statusMessage}
          </div>
        )}

        <div className="dadg-btn-row">
          <button type="submit" className="dadg-btn">
            Save Follow-Up Locally
          </button>
          <button
            type="button"
            className="dadg-btn dadg-btn--secondary"
            disabled={followUps.length === 0}
            onClick={() => {
              triggerDownload('assistive-device-followup.json', buildFollowUpJson(followUps), 'application/json');
              onAnnounce('Exported privacy-safe JSON follow-up log.');
            }}
          >
            Export JSON
          </button>
          <button
            type="button"
            className="dadg-btn dadg-btn--secondary"
            disabled={followUps.length === 0}
            onClick={() => {
              triggerDownload('assistive-device-followup.csv', buildFollowUpCsv(followUps), 'text/csv;charset=utf-8');
              onAnnounce('Exported privacy-safe CSV follow-up log.');
            }}
          >
            Export CSV
          </button>
        </div>
      </form>

      <h3>Saved Follow-Up Entries ({followUps.length})</h3>
      {followUps.length === 0 ? (
        <EmptyState
          compact
          title="No local follow-up entries yet"
          message="Add a privacy-safe milestone above to track assessments, camp visits, distribution slips, or repair enquiries on this device."
        />
      ) : (
        <div className="dadg-grid">
          {followUps.map((entry) => (
            <article key={entry.id} className="dadg-card">
              <h4 style={{ margin: '0 0 0.3rem' }}>{entry.shortLabel}</h4>
              <p className="dadg-meta-line" style={{ margin: '0.2rem 0' }}>
                <strong>Stage:</strong> {STAGE_FOLLOWUP_LABELS[entry.stage] || entry.stage} ·{' '}
                <strong>Channel:</strong> {entry.channelType}
              </p>
              <p className="dadg-meta-line" style={{ margin: '0.2rem 0' }}>
                <strong>Event date:</strong> {entry.eventDate}
                {entry.nextFollowUpDate ? ` · Next review: ${entry.nextFollowUpDate}` : ''}
              </p>
              {entry.accessibilityNote && (
                <p className="dadg-meta-line" style={{ margin: '0.25rem 0' }}>
                  <strong>Access note:</strong> {entry.accessibilityNote}
                </p>
              )}
              {entry.functionalNote && <p style={{ margin: '0.25rem 0' }}>{entry.functionalNote}</p>}
              <div className="dadg-btn-row">
                <button
                  type="button"
                  className="dadg-btn dadg-btn--danger"
                  onClick={() => onDeleteFollowUp(entry.id)}
                >
                  Remove
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function OfficialSourcesPanel({ referenceDate }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const { counts, audited } = useMemo(
    () => computeSourceAuditSummary(OFFICIAL_SOURCES, referenceDate),
    [referenceDate]
  );

  const filtered = useMemo(
    () => filterAuditedSources(audited, { statusFilter, query }),
    [audited, statusFilter, query]
  );

  return (
    <section className="dadg-panel" aria-labelledby="dadg-sources-heading">
      <h2 id="dadg-sources-heading">Official Source Provenance &amp; Freshness Directory</h2>
      <p>
        Every eligibility rule, subsidy bracket, authority, and portal link is linked to its
        jurisdiction and verification status. Expired, stale, conflicting, unavailable, and
        incomplete entries are surfaced openly instead of hidden.
      </p>

      <div className="dadg-form-grid">
        <div className="dadg-field">
          <label htmlFor="dadg-src-filter">Filter by verification status</label>
          <select
            id="dadg-src-filter"
            className="dadg-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All sources ({counts.total})</option>
            <option value="verified">Verified ({counts.verified})</option>
            <option value="needs_review">Needs review ({counts.needsReview})</option>
            <option value="expired">Expired / review due ({counts.expired})</option>
            <option value="stale">Stale &gt;180 days ({counts.stale})</option>
            <option value="conflicting">Conflicting ({counts.conflicting})</option>
            <option value="unavailable">Unavailable ({counts.unavailable})</option>
            <option value="incomplete">Incomplete / missing ({counts.incomplete})</option>
          </select>
        </div>

        <div className="dadg-field">
          <label htmlFor="dadg-src-search">Search authority, state, or scheme</label>
          <input
            id="dadg-src-search"
            className="dadg-input"
            placeholder="e.g., ADIP, Kerala, ALIMCO, DDRC..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No sources match your filter"
          message="Try clearing the search text or selecting All sources."
          actionLabel="Clear filters"
          onAction={() => {
            setStatusFilter('all');
            setQuery('');
          }}
        />
      ) : (
        <div className="dadg-grid">
          {filtered.map((source) => (
            <SourceCard key={source.id} source={source} referenceDate={referenceDate} />
          ))}
        </div>
      )}

      <h3>Plain-Language Glossary</h3>
      <div className="dadg-grid">
        {GLOSSARY_ITEMS.map((item) => (
          <article key={item.term} className="dadg-card">
            <h4 style={{ margin: '0 0 0.25rem' }}>{item.term}</h4>
            <p style={{ margin: 0 }}>{item.plain}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

const ISSUE_LABELS = {
  expired_period: 'Expired funding period / circular',
  broken_or_moved_link: 'Broken or moved official link',
  conflicting_rule: 'Conflicting rule across notices',
  outdated_fee_or_limit: 'Outdated fee, income limit, or repeat rule',
  missing_local_office: 'Missing district/state office record',
  new_state_circular: 'New state circular or portal',
};

export function AdminMaintenancePanel({
  maintenanceDrafts,
  onAddDraft,
  onDeleteDraft,
  referenceDate,
  onAnnounce,
}) {
  const { counts, audited } = useMemo(
    () => computeSourceAuditSummary(OFFICIAL_SOURCES, referenceDate),
    [referenceDate]
  );

  const [auditFilter, setAuditFilter] = useState('needs_review');
  const [targetSourceId, setTargetSourceId] = useState('src-depwd-adip');
  const [issueType, setIssueType] = useState('expired_period');
  const [jurisdiction, setJurisdiction] = useState('India (Central)');
  const [authority, setAuthority] = useState('DEPwD, MoSJE');
  const [proposedStatus, setProposedStatus] = useState('expired');
  const [proposedUrl, setProposedUrl] = useState('');
  const [verifiedDate, setVerifiedDate] = useState(referenceDate);
  const [proposedPeriodEnd, setProposedPeriodEnd] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState({});
  const [latestMarkdown, setLatestMarkdown] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const filteredAudit = useMemo(
    () => filterAuditedSources(audited, { statusFilter: auditFilter }),
    [audited, auditFilter]
  );

  function handleDraftSubmit(event) {
    event.preventDefault();
    const candidate = {
      targetSourceId,
      issueType,
      jurisdiction,
      authority,
      proposedStatus,
      proposedUrl,
      verifiedDate,
      proposedPeriodEnd,
      summary,
    };
    const validation = validateMaintenanceDraft(candidate);
    if (!validation.valid) {
      setErrors(validation.errors);
      setStatusMsg('');
      onAnnounce('Please correct validation errors in the maintenance draft.');
      return;
    }

    const saved = {
      id: `md-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      ...candidate,
      createdAt: new Date().toISOString().slice(0, 19),
    };
    onAddDraft(saved);
    setLatestMarkdown(buildMaintenancePatchMarkdown(saved));
    setErrors({});
    setSummary('');
    setStatusMsg('Local maintenance draft created. Review carefully before opening a repository PR.');
    onAnnounce('Maintenance draft validated and saved locally.');
  }

  return (
    <section className="dadg-panel" aria-labelledby="dadg-admin-heading">
      <h2 id="dadg-admin-heading">Administrator &amp; Content Maintenance Console</h2>
      <p>
        Audit official source freshness, identify expired/conflicting/missing rules, and prepare
        validated, PII-free maintenance drafts for repository review. <strong>Drafts stay local</strong>{' '}
        — nothing is auto-published or sent to a server.
      </p>

      <div className="dadg-kpi-grid" role="region" aria-label="Source audit summary counts">
        <div className="dadg-kpi">
          <span className="dadg-kpi-value">{counts.total}</span>
          <span>Total records</span>
        </div>
        <div className="dadg-kpi">
          <span className="dadg-kpi-value">{counts.verified}</span>
          <span>Verified</span>
        </div>
        <div className="dadg-kpi">
          <span className="dadg-kpi-value">{counts.expired}</span>
          <span>Expired</span>
        </div>
        <div className="dadg-kpi">
          <span className="dadg-kpi-value">{counts.stale}</span>
          <span>Stale (&gt;180d)</span>
        </div>
        <div className="dadg-kpi">
          <span className="dadg-kpi-value">{counts.conflicting + counts.unavailable + counts.incomplete}</span>
          <span>Gap / Conflict</span>
        </div>
      </div>

      <div className="dadg-field" style={{ maxWidth: 320 }}>
        <label htmlFor="dadg-audit-filter">Audit queue view</label>
        <select
          id="dadg-audit-filter"
          className="dadg-select"
          value={auditFilter}
          onChange={(e) => setAuditFilter(e.target.value)}
        >
          <option value="needs_review">Needs review ({counts.needsReview})</option>
          <option value="all">All records ({counts.total})</option>
          <option value="expired">Expired ({counts.expired})</option>
          <option value="stale">Stale ({counts.stale})</option>
          <option value="conflicting">Conflicting ({counts.conflicting})</option>
          <option value="unavailable">Unavailable ({counts.unavailable})</option>
          <option value="incomplete">Incomplete ({counts.incomplete})</option>
        </select>
      </div>

      <div className="dadg-table-wrap">
        <table className="dadg-table">
          <thead>
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Source &amp; Authority</th>
              <th scope="col">Jurisdiction</th>
              <th scope="col">Status</th>
              <th scope="col">Last Verified</th>
              <th scope="col">Action Needed</th>
            </tr>
          </thead>
          <tbody>
            {filteredAudit.map((row) => (
              <tr key={row.id}>
                <td><code>{row.id}</code></td>
                <td>
                  <strong>{row.title}</strong>
                  <br />
                  <span className="dadg-helper-text">{row.authority}</span>
                </td>
                <td>{row.jurisdiction}</td>
                <td><FreshnessBadge freshness={row.freshness} /></td>
                <td>{row.lastVerifiedDate || 'Missing'}</td>
                <td>
                  {row.freshness.reasons.length > 0
                    ? row.freshness.reasons.join(' ')
                    : 'Routine 90-day check'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Prepare Validated Source-Update / Correction Draft</h3>
      <form onSubmit={handleDraftSubmit} noValidate>
        <div className="dadg-form-grid">
          <div className="dadg-field">
            <label htmlFor="dadg-md-source">Target source record</label>
            <select
              id="dadg-md-source"
              className="dadg-select"
              value={targetSourceId}
              onChange={(e) => {
                setTargetSourceId(e.target.value);
                const match = getSourceById(e.target.value);
                if (match) {
                  setJurisdiction(match.jurisdiction);
                  setAuthority(match.authority);
                  setProposedStatus(match.dataStatus);
                  setProposedUrl(safeHttpsUrl(match.url));
                  setProposedPeriodEnd(match.effectivePeriodEnd || '');
                }
              }}
            >
              {OFFICIAL_SOURCES.map((src) => (
                <option key={src.id} value={src.id}>
                  {src.id} — {src.title}
                </option>
              ))}
              <option value="new-source-record">New source record (not yet listed)</option>
            </select>
            {errors.targetSourceId && <span className="dadg-error-text" role="alert">{errors.targetSourceId}</span>}
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-md-issue">Update / discrepancy type</label>
            <select
              id="dadg-md-issue"
              className="dadg-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {ALLOWED_SOURCE_ISSUES.map((key) => (
                <option key={key} value={key}>
                  {ISSUE_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-md-jurisdiction">Jurisdiction</label>
            <input
              id="dadg-md-jurisdiction"
              className="dadg-input"
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              aria-invalid={Boolean(errors.jurisdiction)}
            />
            {errors.jurisdiction && <span className="dadg-error-text" role="alert">{errors.jurisdiction}</span>}
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-md-authority">Issuing authority</label>
            <input
              id="dadg-md-authority"
              className="dadg-input"
              value={authority}
              onChange={(e) => setAuthority(e.target.value)}
              aria-invalid={Boolean(errors.authority)}
            />
            {errors.authority && <span className="dadg-error-text" role="alert">{errors.authority}</span>}
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-md-status">Proposed status</label>
            <select
              id="dadg-md-status"
              className="dadg-select"
              value={proposedStatus}
              onChange={(e) => setProposedStatus(e.target.value)}
            >
              {ALLOWED_DATA_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-md-url">Official HTTPS URL</label>
            <input
              id="dadg-md-url"
              type="url"
              className="dadg-input"
              placeholder="https://depwd.gov.in/..."
              value={proposedUrl}
              onChange={(e) => setProposedUrl(e.target.value)}
              aria-invalid={Boolean(errors.proposedUrl)}
            />
            {errors.proposedUrl && <span className="dadg-error-text" role="alert">{errors.proposedUrl}</span>}
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-md-vdate">Verification date</label>
            <input
              id="dadg-md-vdate"
              type="date"
              className="dadg-input"
              value={verifiedDate}
              onChange={(e) => setVerifiedDate(e.target.value)}
              aria-invalid={Boolean(errors.verifiedDate)}
            />
            {errors.verifiedDate && <span className="dadg-error-text" role="alert">{errors.verifiedDate}</span>}
          </div>

          <div className="dadg-field">
            <label htmlFor="dadg-md-end">Effective period end (optional)</label>
            <input
              id="dadg-md-end"
              type="date"
              className="dadg-input"
              value={proposedPeriodEnd}
              onChange={(e) => setProposedPeriodEnd(e.target.value)}
              aria-invalid={Boolean(errors.proposedPeriodEnd)}
            />
            {errors.proposedPeriodEnd && (
              <span className="dadg-error-text" role="alert">{errors.proposedPeriodEnd}</span>
            )}
          </div>
        </div>

        <div className="dadg-field">
          <label htmlFor="dadg-md-summary">Summary of update or discrepancy (min. 10 chars, no personal data)</label>
          <textarea
            id="dadg-md-summary"
            className="dadg-textarea"
            placeholder="Describe the official notification, changed ceiling, moved link, or conflict found..."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            aria-invalid={Boolean(errors.summary)}
          />
          {errors.summary && <span className="dadg-error-text" role="alert">{errors.summary}</span>}
        </div>

        {statusMsg && (
          <div className="dadg-result-box dadg-result-box--success" role="status">
            {statusMsg}
          </div>
        )}

        <div className="dadg-btn-row">
          <button type="submit" className="dadg-btn">
            Validate &amp; Save Maintenance Draft
          </button>
          {latestMarkdown && (
            <button
              type="button"
              className="dadg-btn dadg-btn--secondary"
              onClick={() => triggerDownload('source-maintenance-draft.md', latestMarkdown, 'text/markdown;charset=utf-8')}
            >
              Download Markdown Patch
            </button>
          )}
        </div>
      </form>

      {latestMarkdown && (
        <pre className="dadg-pre" aria-label="Generated maintenance Markdown patch">
          {latestMarkdown}
        </pre>
      )}

      <h3>Saved Local Maintenance Drafts ({maintenanceDrafts.length})</h3>
      {maintenanceDrafts.length === 0 ? (
        <EmptyState
          compact
          title="No maintenance drafts yet"
          message="Use the form above to record a verified link change, expired circular, or conflict note for PR review."
        />
      ) : (
        <div className="dadg-grid">
          {maintenanceDrafts.map((draft) => (
            <article key={draft.id} className="dadg-card">
              <h4 style={{ margin: '0 0 0.25rem' }}>{draft.targetSourceId}</h4>
              <p className="dadg-meta-line" style={{ margin: '0.2rem 0' }}>
                {draft.jurisdiction} · Proposed: <strong>{draft.proposedStatus}</strong>
              </p>
              <p style={{ margin: '0.3rem 0' }}>{draft.summary}</p>
              <button
                type="button"
                className="dadg-btn dadg-btn--danger"
                onClick={() => onDeleteDraft(draft.id)}
              >
                Delete Draft
              </button>
            </article>
          ))}
        </div>
      )}

      <h3>Content-Update Governance Checklist</h3>
      <ul style={{ paddingLeft: '1.25rem' }}>
        {MAINTENANCE_GOVERNANCE_CHECKLIST.map((rule) => (
          <li key={rule} style={{ marginBottom: '0.3rem' }}>
            {rule}
          </li>
        ))}
      </ul>
    </section>
  );
}
