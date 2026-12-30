/**
 * @file WorkflowPanels.jsx
 * @description Modular, accessible React panels for Issue #8097:
 * - GuideAndDeadlinesPanel
 * - SchemeComparisonPanel
 * - SafeEvidenceChecklistPanel
 * - AuthoritiesAndAppealsPanel
 * - SourcesAndVariationsPanel
 * - PrivacyAndExportPanel
 */

import { useMemo, useState } from 'react';
import {
  CORRECTION_CATEGORIES,
  CROP_SEASONS,
  CROP_STAGES,
  ENROLMENT_STATUSES,
  PERIL_TYPES,
  SAFETY_LEVELS,
  STATE_OPTIONS,
  TENANCY_TYPES,
  VERIFICATION_STATUS,
} from './schema.js';
import {
  buildCorrectionDraft,
  buildPrintableSummaryText,
  buildPublicSourcesCsv,
  buildSafeExportPacket,
} from './workflowEngine.js';

const SAFETY_LABELS = {
  [SAFETY_LEVELS.SAFE_REMOTE]: 'Safe — Remote Action',
  [SAFETY_LEVELS.SAFE_DOCUMENTS]: 'Safe — Documents / Records',
  [SAFETY_LEVELS.CONDITIONAL_DRY_VANTAGE]: 'Conditional — Dry Safe Vantage Only',
  [SAFETY_LEVELS.OFFICIAL_INSPECTION_ONLY]: 'Official Inspection Only',
};

function StatusBadge({ status }) {
  const safe = status || VERIFICATION_STATUS.PARTIAL;
  const label = safe.replace(/_/g, ' ');
  return <span className={`eclrw-badge eclrw-badge--${safe}`}>{label}</span>;
}

function SourceDateLine({ source }) {
  if (!source) return null;
  return (
    <p className="eclrw-muted">
      <strong>Publication / edition date:</strong>{' '}
      {source.publicationDate || 'Not pinned (verify primary circular)'} &middot;{' '}
      <strong>Last verified:</strong> {source.lastVerifiedDate || 'Unknown'} &middot;{' '}
      <strong>Scope:</strong> {source.jurisdiction === 'IN' ? 'Central Baseline' : source.jurisdiction}
    </p>
  );
}

function OfficialSourceCard({ source, onFlagIncorrect }) {
  return (
    <article className="eclrw-step" data-testid={`source-card-${source.id}`}>
      <div className="eclrw-badges">
        <StatusBadge status={source.freshness.status} />
        <span className="eclrw-badge eclrw-badge--info">
          {source.jurisdiction === 'IN' ? 'Central' : source.jurisdiction}
        </span>
        <span className="eclrw-badge eclrw-badge--info">{source.kind.replace(/_/g, ' ')}</span>
      </div>
      <h3>{source.title}</h3>
      <p className="eclrw-muted">
        <strong>Authority:</strong> {source.authority}
      </p>
      <SourceDateLine source={source} />
      <p>{source.note}</p>
      <p className="eclrw-muted">
        <strong>Version / circular:</strong> {source.ruleVersion}
      </p>
      {source.helpline && (
        <p className="eclrw-muted">
          <strong>Official helpline:</strong> {source.helpline}
        </p>
      )}
      <p className="eclrw-muted">
        <strong>Freshness note:</strong> {source.freshness.reason}
      </p>
      <div className="eclrw-btn-row">
        {source.safeUrl ? (
          <a
            className="eclrw-link"
            href={source.safeUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open official link ({new URL(source.safeUrl).hostname})
          </a>
        ) : (
          <span className="eclrw-error-text">No verified HTTPS link available — confirm offline.</span>
        )}
        {onFlagIncorrect && (
          <button
            type="button"
            className="eclrw-btn eclrw-btn--secondary eclrw-no-print"
            onClick={() => onFlagIncorrect(source.id)}
          >
            Report incorrect info
          </button>
        )}
      </div>
    </article>
  );
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
  return true;
}

export function GuideAndDeadlinesPanel({
  resolved,
  onInputChange,
  onFlagIncorrect,
}) {
  const { input, peril, stateProfile, stateSources, reportingWindows, assessmentSteps, conflicts } =
    resolved;
  const errors = resolved.validationErrors || {};

  return (
    <div className="eclrw-stack">
      <section className="eclrw-card" aria-labelledby="eclrw-config-heading">
        <h2 id="eclrw-config-heading">Configure Your Situation (Client-Side Only)</h2>
        <p className="eclrw-muted">
          Selections never leave your browser. Use approximate details only — do not enter names,
          Aadhaar/PAN, phone numbers, bank/KCC IDs, or exact GPS coordinates.
        </p>

        <div className="eclrw-grid">
          <div className="eclrw-field">
            <label htmlFor="eclrw-state">State / UT</label>
            <select
              id="eclrw-state"
              className="eclrw-select"
              value={input.stateCode}
              onChange={(e) => onInputChange({ stateCode: e.target.value })}
            >
              {STATE_OPTIONS.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="eclrw-field">
            <label htmlFor="eclrw-peril">Disaster / Peril Type</label>
            <select
              id="eclrw-peril"
              className="eclrw-select"
              value={input.perilId}
              onChange={(e) => onInputChange({ perilId: e.target.value })}
            >
              {PERIL_TYPES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="eclrw-field">
            <label htmlFor="eclrw-stage">Crop Stage</label>
            <select
              id="eclrw-stage"
              className="eclrw-select"
              value={input.cropStageId}
              onChange={(e) => onInputChange({ cropStageId: e.target.value })}
            >
              {CROP_STAGES.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.label}
                </option>
              ))}
            </select>
          </div>

          <div className="eclrw-field">
            <label htmlFor="eclrw-season">Crop Season</label>
            <select
              id="eclrw-season"
              className="eclrw-select"
              value={input.seasonId}
              onChange={(e) => onInputChange({ seasonId: e.target.value })}
            >
              {CROP_SEASONS.map((season) => (
                <option key={season.id} value={season.id}>
                  {season.label}
                </option>
              ))}
            </select>
          </div>

          <div className="eclrw-field">
            <label htmlFor="eclrw-enrolment">Crop Insurance Enrolment</label>
            <select
              id="eclrw-enrolment"
              className="eclrw-select"
              value={input.enrolmentStatusId}
              onChange={(e) => onInputChange({ enrolmentStatusId: e.target.value })}
            >
              {ENROLMENT_STATUSES.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="eclrw-field">
            <label htmlFor="eclrw-tenancy">Land Tenure / Cultivation Role</label>
            <select
              id="eclrw-tenancy"
              className="eclrw-select"
              value={input.tenancyTypeId}
              onChange={(e) => onInputChange({ tenancyTypeId: e.target.value })}
            >
              {TENANCY_TYPES.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="eclrw-field">
            <label htmlFor="eclrw-event-date">Damage / Peril Date (Optional)</label>
            <input
              id="eclrw-event-date"
              type="date"
              className="eclrw-input"
              value={input.eventDate}
              onChange={(e) => onInputChange({ eventDate: e.target.value })}
            />
            {errors.eventDate && <span className="eclrw-error-text">{errors.eventDate}</span>}
          </div>

          {(input.perilId === 'post_harvest_loss' || input.cropStageId === 'cut_drying') && (
            <div className="eclrw-field">
              <label htmlFor="eclrw-harvest-date">Harvest Date (For 14-day reference check)</label>
              <input
                id="eclrw-harvest-date"
                type="date"
                className="eclrw-input"
                value={input.harvestDate}
                onChange={(e) => onInputChange({ harvestDate: e.target.value })}
              />
              {errors.harvestDate && <span className="eclrw-error-text">{errors.harvestDate}</span>}
            </div>
          )}
        </div>

        <div style={{ marginTop: '0.85rem' }}>
          <label className="eclrw-checkbox-row">
            <input
              type="checkbox"
              checked={input.hasLostDocuments}
              onChange={(e) => onInputChange({ hasLostDocuments: e.target.checked })}
            />
            <span>Some paper land/identity/enrolment documents were damaged or lost in the disaster</span>
          </label>
        </div>
      </section>

      <section className="eclrw-banner eclrw-banner--safety" role="note">
        <strong>Peril-Specific Safety Reminder:</strong> {peril.safetyCaution}
      </section>

      <section className="eclrw-card" aria-labelledby="eclrw-deadlines-heading">
        <div className="eclrw-badges">
          <span className="eclrw-badge eclrw-badge--info">Estimate Only — Not a Guarantee</span>
          <span className="eclrw-badge eclrw-badge--info">
            Reference Date: {reportingWindows.referenceDate}
          </span>
        </div>
        <h2 id="eclrw-deadlines-heading">Time-Sensitivity &amp; Reporting Window Estimate</h2>
        <p>
          <strong>Crop Insurance (PMFBY / RWBCIS):</strong> {reportingWindows.pmfbySummary}
        </p>
        {reportingWindows.postHarvestCheck && (
          <p>
            <strong>Post-Harvest 14-Day Reference Check:</strong>{' '}
            {reportingWindows.postHarvestCheck.message}
          </p>
        )}
        <p>
          <strong>Government Disaster Relief (SDRF / NDRF &amp; State Schemes):</strong>{' '}
          {reportingWindows.reliefDeadlineNotice}
        </p>
        <p className="eclrw-muted">{reportingWindows.nonPromiseReminder}</p>
      </section>

      <section className="eclrw-card" aria-labelledby="eclrw-state-heading">
        <div className="eclrw-badges">
          <StatusBadge status={stateProfile.verificationStatus} />
          <span className="eclrw-badge eclrw-badge--info">State: {stateProfile.name}</span>
        </div>
        <h2 id="eclrw-state-heading">State-Specific Profile: {stateProfile.name}</h2>
        <div className="eclrw-grid">
          <div>
            <p><strong>Government Relief Route:</strong> {stateProfile.reliefSchemeName}</p>
            <p><strong>Crop Insurance Route:</strong> {stateProfile.insuranceChannel}</p>
            <p><strong>Assessment Process:</strong> {stateProfile.assessmentMethod}</p>
          </div>
          <div>
            <p><strong>Land / Crop Registry:</strong> {stateProfile.landCropRegistry}</p>
            <p><strong>Key State Variation / Caveat:</strong> {stateProfile.stateVariationNote}</p>
            <p><strong>Grievance &amp; Appeal Route:</strong> {stateProfile.grievanceNote}</p>
          </div>
        </div>
        <h3>Linked Official Sources for {stateProfile.name}</h3>
        <div className="eclrw-stack">
          {stateSources.map((src) => (
            <OfficialSourceCard
              key={src.id}
              source={src}
              onFlagIncorrect={onFlagIncorrect}
            />
          ))}
        </div>
      </section>

      <section className="eclrw-card" aria-labelledby="eclrw-steps-heading">
        <h2 id="eclrw-steps-heading">Recommended Preparation &amp; Assessment Workflow</h2>
        <ol className="eclrw-steps">
          {assessmentSteps.map((s) => (
            <li key={s.step} className="eclrw-step">
              <strong>
                Step {s.step}: {s.title}
              </strong>
              <p className="eclrw-muted">
                <strong>Channel / Office:</strong> {s.channel}
              </p>
              <p>{s.action}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="eclrw-card" aria-labelledby="eclrw-conflicts-heading">
        <h2 id="eclrw-conflicts-heading">Known Rule Changes, Conflicts &amp; Unindexed Gaps</h2>
        <div className="eclrw-stack">
          {conflicts.map((item) => (
            <article key={item.id} className="eclrw-step">
              <div className="eclrw-badges">
                <StatusBadge status={item.severity} />
                <span className="eclrw-badge eclrw-badge--info">{item.datedNote}</span>
              </div>
              <h3>{item.title}</h3>
              <p>{item.detail}</p>
              {item.source?.safeUrl && (
                <a
                  className="eclrw-link"
                  href={item.source.safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Verify on {item.source.title} (checked {item.source.lastVerifiedDate})
                </a>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function SchemeComparisonPanel({ resolved }) {
  return (
    <div className="eclrw-stack">
      <section className="eclrw-banner eclrw-banner--guardrail" role="note">
        <strong>Keep Separate Files — Never Conflate Channels:</strong> Crop insurance, government
        disaster relief, and other state/central schemes operate under different laws, deadlines,
        assessments, and offices. None of them guarantee eligibility or compensation.
      </section>

      <div className="eclrw-grid--three">
        {resolved.schemeCards.map((card) => (
          <article key={card.id} className="eclrw-card" data-testid={`scheme-card-${card.id}`}>
            <h2>{card.title}</h2>
            <p><strong>Funding basis:</strong> {card.fundingBasis}</p>
            <p><strong>Who may apply / check:</strong> {card.whoMayApply}</p>
            <p><strong>Trigger &amp; deadline:</strong> {card.triggerAndDeadline}</p>
            <p><strong>Assessment process:</strong> {card.assessmentProcess}</p>
            <p><strong>Nature of payout:</strong> {card.payoutNature}</p>
            <p><strong>Docket separation:</strong> {card.separateDocketNote}</p>
            <p><strong>Escalation / appeal:</strong> {card.appealChannels}</p>
            <hr />
            <p className="eclrw-muted"><strong>Official links &amp; verified dates:</strong></p>
            <ul style={{ paddingLeft: '1.1rem', margin: 0 }}>
              {card.sources.map((src) => (
                <li key={src.id} style={{ marginBottom: '0.35rem' }}>
                  {src.safeUrl ? (
                    <a
                      className="eclrw-link"
                      href={src.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {src.title}
                    </a>
                  ) : (
                    <span>{src.title}</span>
                  )}{' '}
                  <span className="eclrw-muted">(verified {src.lastVerifiedDate})</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <section className="eclrw-card" aria-labelledby="eclrw-table-distinction">
        <h2 id="eclrw-table-distinction">Quick Distinction Reference Table</h2>
        <div className="eclrw-table-wrap">
          <table className="eclrw-table">
            <thead>
              <tr>
                <th scope="col">Feature</th>
                <th scope="col">Crop Insurance (PMFBY/RWBCIS)</th>
                <th scope="col">Government Relief (SDRF/NDRF)</th>
                <th scope="col">Other Schemes</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Requires policy enrolment?</th>
                <td>Yes (season cutoff applies)</td>
                <td>No (triggered by notified calamity)</td>
                <td>Depends on state/scheme portal</td>
              </tr>
              <tr>
                <th scope="row">Typical assessment</th>
                <td>Joint survey / CCE / YES-TECH / weather index</td>
                <td>Revenue panchnama / Girdawari / joint govt. survey</td>
                <td>Concerned department (Cooperation, Forest, Bank, etc.)</td>
              </tr>
              <tr>
                <th scope="row">Purpose of assistance</th>
                <td>Contractual crop-loss indemnity (subject to policy)</td>
                <td>Input subsidy relief (not full market value)</td>
                <td>State crop assistance, credit relief, or special ex-gratia</td>
              </tr>
              <tr>
                <th scope="row">Guaranteed outcome?</th>
                <td>No — depends on verified assessment &amp; policy terms</td>
                <td>No — depends on calamity order &amp; survey verification</td>
                <td>No — depends on active circular &amp; verification</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function SafeEvidenceChecklistPanel({
  resolved,
  checkedEvidenceIds,
  onToggleEvidence,
}) {
  const checkedSet = new Set(checkedEvidenceIds);
  const relevantItems = resolved.checklist.filter((item) => item.isRelevant);
  const checkedCount = relevantItems.filter((item) => checkedSet.has(item.id)).length;

  const grouped = useMemo(() => {
    const map = new Map();
    for (const item of relevantItems) {
      if (!map.has(item.category)) map.set(item.category, []);
      map.get(item.category).push(item);
    }
    return [...map.entries()];
  }, [relevantItems]);

  return (
    <div className="eclrw-stack">
      <section className="eclrw-banner eclrw-banner--safety" role="alert">
        <strong>Safety First — Do NOT Make Unsafe Site Visits:</strong> Never enter flooded or
        waterlogged fields, unstable embankments, landslide zones, lightning storms, damaged
        buildings, areas with downed power lines, or wildlife-active land just to take photos or
        measurements. Wait for official all-clear clearance and rely on remote intimation + official
        joint inspection / Revenue panchnama. For life-threatening emergencies, call{' '}
        <strong>112</strong>.
      </section>

      <section className="eclrw-card" aria-labelledby="eclrw-checklist-heading">
        <div className="eclrw-badges">
          <span className="eclrw-badge eclrw-badge--info">
            Progress: {checkedCount} / {relevantItems.length} applicable items
          </span>
          <span className="eclrw-badge eclrw-badge--info">No File Uploads Here</span>
        </div>
        <h2 id="eclrw-checklist-heading">Safety-First Evidence Preparation Checklist</h2>
        <p className="eclrw-muted">
          Keep original documents and photos privately for official portals/offices only. Civic Help
          Setu does not accept file uploads or identity numbers.
        </p>

        {grouped.map(([category, items]) => (
          <div key={category} style={{ marginTop: '1rem' }}>
            <h3>{category}</h3>
            {items.map((item) => {
              const checked = checkedSet.has(item.id);
              return (
                <div
                  key={item.id}
                  className={`eclrw-checklist-item${checked ? ' eclrw-checklist-item--checked' : ''}`}
                >
                  <label className="eclrw-checkbox-row">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleEvidence(item.id)}
                    />
                    <span>
                      <strong>{item.title}</strong>
                    </span>
                  </label>
                  <div className="eclrw-checklist-meta">
                    <div className="eclrw-badges" style={{ marginTop: '0.25rem' }}>
                      <span
                        className={`eclrw-badge ${
                          item.safetyLevel === SAFETY_LEVELS.CONDITIONAL_DRY_VANTAGE
                            ? 'eclrw-badge--aging'
                            : item.safetyLevel === SAFETY_LEVELS.OFFICIAL_INSPECTION_ONLY
                              ? 'eclrw-badge--info'
                              : 'eclrw-badge--verified'
                        }`}
                      >
                        {SAFETY_LABELS[item.safetyLevel]}
                      </span>
                    </div>
                    <p><strong>Safety guidance:</strong> {item.safetyNote}</p>
                    <p><strong>Safe alternative:</strong> {item.safeAlternative}</p>
                    <p className="eclrw-muted"><strong>Privacy note:</strong> {item.requiredDocsHint}</p>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </section>
    </div>
  );
}

export function AuthoritiesAndAppealsPanel({ resolved, onFlagIncorrect }) {
  const keyChannels = resolved.centralSources.filter((src) =>
    ['portal_and_forms', 'form_or_reporting', 'grievance_channel'].includes(src.kind),
  );

  return (
    <div className="eclrw-stack">
      <section className="eclrw-card" aria-labelledby="eclrw-authorities-heading">
        <h2 id="eclrw-authorities-heading">Responsible Authorities (4-Tier Map)</h2>
        <div className="eclrw-table-wrap">
          <table className="eclrw-table">
            <thead>
              <tr>
                <th scope="col">Tier</th>
                <th scope="col">Crop Insurance Role</th>
                <th scope="col">Government Relief Role</th>
                <th scope="col">Other Schemes Role</th>
                <th scope="col">Key Action</th>
              </tr>
            </thead>
            <tbody>
              {resolved.authorityTiers.map((row) => (
                <tr key={row.tier}>
                  <th scope="row">{row.tier}</th>
                  <td>{row.insuranceRole}</td>
                  <td>{row.reliefRole}</td>
                  <td>{row.otherRole}</td>
                  <td>{row.keyAction}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="eclrw-card" aria-labelledby="eclrw-appeals-heading">
        <h2 id="eclrw-appeals-heading">Grievance Redressal &amp; Appeal Ladder</h2>
        <p className="eclrw-muted">
          Always retain dated ticket numbers, acknowledgement slips, and panchnama copies before
          escalating. Do not rely on unofficial intermediaries.
        </p>
        <ol className="eclrw-steps">
          {resolved.appeals.map((item) => (
            <li key={item.step} className="eclrw-step">
              <strong>
                Level {item.step}: {item.channel}
              </strong>
              <p><strong>Crop Insurance path:</strong> {item.insurancePath}</p>
              <p><strong>Government Relief path:</strong> {item.reliefPath}</p>
              {item.source?.safeUrl && (
                <p className="eclrw-muted">
                  Official link:{' '}
                  <a
                    className="eclrw-link"
                    href={item.source.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {item.source.title}
                  </a>{' '}
                  (last verified {item.source.lastVerifiedDate})
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="eclrw-card" aria-labelledby="eclrw-forms-heading">
        <h2 id="eclrw-forms-heading">Central Official Forms, Portals &amp; Grievance Channels</h2>
        <div className="eclrw-stack">
          {keyChannels.map((src) => (
            <OfficialSourceCard
              key={src.id}
              source={src}
              onFlagIncorrect={onFlagIncorrect}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

export function SourcesAndVariationsPanel({
  resolved,
  correctionSourceId,
  onCorrectionSourceChange,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [category, setCategory] = useState(CORRECTION_CATEGORIES[1].id);
  const [observedDate, setObservedDate] = useState('');
  const [suggestedUrl, setSuggestedUrl] = useState('');
  const [description, setDescription] = useState('');
  const [draft, setDraft] = useState(null);

  const filteredSources = useMemo(() => {
    if (statusFilter === 'all') return resolved.allSources;
    return resolved.allSources.filter((src) => src.freshness.status === statusFilter);
  }, [resolved.allSources, statusFilter]);

  const handleGenerateDraft = (e) => {
    e.preventDefault();
    setDraft(
      buildCorrectionDraft({
        sourceId: correctionSourceId,
        category,
        observedDate,
        suggestedUrl,
        description,
      }),
    );
  };

  return (
    <div className="eclrw-stack">
      <section className="eclrw-card" aria-labelledby="eclrw-matrix-heading">
        <h2 id="eclrw-matrix-heading">State-Specific Variation &amp; Source Date Matrix</h2>
        <p className="eclrw-muted">
          Reference date: <strong>{resolved.referenceDate}</strong>. States marked{' '}
          <strong>conflicting</strong>, <strong>partial</strong>, or <strong>unavailable</strong>{' '}
          require extra local confirmation before filing.
        </p>
        <div className="eclrw-table-wrap">
          <table className="eclrw-table">
            <thead>
              <tr>
                <th scope="col">State / UT</th>
                <th scope="col">Government Relief Route</th>
                <th scope="col">Insurance / State Scheme</th>
                <th scope="col">Land / Crop Registry</th>
                <th scope="col">Status &amp; Verified Date</th>
              </tr>
            </thead>
            <tbody>
              {resolved.stateMatrix.map((row) => (
                <tr key={row.code}>
                  <th scope="row">{row.name}</th>
                  <td>{row.reliefSchemeName}</td>
                  <td>{row.insuranceChannel}</td>
                  <td>{row.landCropRegistry}</td>
                  <td>
                    <StatusBadge status={row.verificationStatus} />
                    <div className="eclrw-muted" style={{ marginTop: '0.25rem' }}>
                      {row.oldestVerification || 'Date unconfirmed'}
                      {row.latestVerification && row.latestVerification !== row.oldestVerification
                        ? ` to ${row.latestVerification}`
                        : ''}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="eclrw-card" aria-labelledby="eclrw-sources-heading">
        <h2 id="eclrw-sources-heading">Official Source Catalog ({resolved.sourceCounts.total} entries)</h2>
        <div className="eclrw-field" style={{ maxWidth: '300px', marginBottom: '1rem' }}>
          <label htmlFor="eclrw-status-filter">Filter by freshness status</label>
          <select
            id="eclrw-status-filter"
            className="eclrw-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All ({resolved.sourceCounts.total})</option>
            {Object.values(VERIFICATION_STATUS).map((status) => (
              <option key={status} value={status}>
                {status.replace(/_/g, ' ')} ({resolved.sourceCounts[status] || 0})
              </option>
            ))}
          </select>
        </div>

        <div className="eclrw-stack">
          {filteredSources.length === 0 ? (
            <p className="eclrw-muted">No sources match the selected status filter.</p>
          ) : (
            filteredSources.map((src) => (
              <OfficialSourceCard
                key={src.id}
                source={src}
                onFlagIncorrect={(id) => onCorrectionSourceChange(id)}
              />
            ))
          )}
        </div>
      </section>

      <section
        id="eclrw-correction-form"
        className="eclrw-card eclrw-no-print"
        aria-labelledby="eclrw-correction-heading"
      >
        <h2 id="eclrw-correction-heading">Report Outdated or Incorrect Source Info (Redacted Draft)</h2>
        <p className="eclrw-muted">
          Generates a local redacted draft only (nothing is submitted automatically). Personal data,
          phone numbers, Aadhaar/PAN, bank/KCC IDs, OTPs, and exact GPS coordinates are scrubbed.
        </p>
        <form onSubmit={handleGenerateDraft} className="eclrw-stack">
          <div className="eclrw-grid">
            <div className="eclrw-field">
              <label htmlFor="eclrw-corr-source">Source Entry</label>
              <select
                id="eclrw-corr-source"
                className="eclrw-select"
                value={correctionSourceId}
                onChange={(e) => onCorrectionSourceChange(e.target.value)}
              >
                {resolved.allSources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="eclrw-field">
              <label htmlFor="eclrw-corr-cat">Issue Category</label>
              <select
                id="eclrw-corr-cat"
                className="eclrw-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CORRECTION_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="eclrw-field">
              <label htmlFor="eclrw-corr-date">Observed Date (Optional)</label>
              <input
                id="eclrw-corr-date"
                type="date"
                className="eclrw-input"
                value={observedDate}
                onChange={(e) => setObservedDate(e.target.value)}
              />
            </div>
            <div className="eclrw-field">
              <label htmlFor="eclrw-corr-url">Suggested Official HTTPS URL (Optional)</label>
              <input
                id="eclrw-corr-url"
                type="url"
                className="eclrw-input"
                placeholder="https://pmfby.gov.in/..."
                value={suggestedUrl}
                onChange={(e) => setSuggestedUrl(e.target.value)}
              />
            </div>
          </div>

          <div className="eclrw-field">
            <label htmlFor="eclrw-corr-desc">What changed? (Avoid personal data)</label>
            <textarea
              id="eclrw-corr-desc"
              className="eclrw-textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the outdated circular, moved link, or state variation..."
            />
          </div>

          <div>
            <button type="submit" className="eclrw-btn">
              Generate redacted draft
            </button>
          </div>
        </form>

        {draft && (
          <div style={{ marginTop: '1rem' }} data-testid="correction-draft-output">
            <h3>Redacted Local Draft (Not Submitted)</h3>
            <p className="eclrw-muted">
              <strong>URL validation:</strong> {draft.urlValidation} &middot;{' '}
              <strong>Redactions applied:</strong>{' '}
              {draft.redactionsApplied.length > 0 ? draft.redactionsApplied.join(', ') : 'None'}
            </p>
            <pre className="eclrw-pre">{JSON.stringify(draft, null, 2)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function PrivacyAndExportPanel({
  resolved,
  consentToStoreLocally,
  storageNotice,
  checkedEvidenceIds,
  onToggleConsent,
  onClearAll,
}) {
  const [optionalRefHint, setOptionalRefHint] = useState('');
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [exportStatus, setExportStatus] = useState('');

  const summaryText = useMemo(
    () => buildPrintableSummaryText(resolved, checkedEvidenceIds, optionalRefHint),
    [resolved, checkedEvidenceIds, optionalRefHint],
  );

  const handleDownloadJson = () => {
    const packet = buildSafeExportPacket(resolved, checkedEvidenceIds, optionalRefHint);
    const ok = triggerDownload(
      `crop-loss-prep-${resolved.stateProfile.code.toLowerCase()}.json`,
      JSON.stringify(packet, null, 2),
      'application/json;charset=utf-8',
    );
    setExportStatus(ok ? 'Prepared safe JSON preparation packet.' : 'Download unavailable in this environment.');
  };

  const handleDownloadText = () => {
    const ok = triggerDownload(
      `crop-loss-prep-${resolved.stateProfile.code.toLowerCase()}.txt`,
      summaryText,
      'text/plain;charset=utf-8',
    );
    setExportStatus(ok ? 'Prepared printable text summary.' : 'Download unavailable in this environment.');
  };

  const handleDownloadCsv = () => {
    const csv = buildPublicSourcesCsv(resolved.referenceDate);
    const ok = triggerDownload(
      'crop-loss-official-sources.csv',
      csv,
      'text/csv;charset=utf-8',
    );
    setExportStatus(ok ? 'Prepared public official sources CSV (formula-neutralized).' : 'Download unavailable in this environment.');
  };

  return (
    <div className="eclrw-stack">
      <section className="eclrw-card" aria-labelledby="eclrw-privacy-heading">
        <h2 id="eclrw-privacy-heading">Privacy &amp; Device-Only Storage Controls</h2>
        <p>
          <strong>Default mode:</strong> Memory-only. Nothing is transmitted to a server, and
          nothing is saved in browser storage unless you opt in below.
        </p>
        <p className="eclrw-muted">
          If enabled, only non-sensitive selections (state, peril, stage, season, enrolment,
          tenancy, optional dates, and checked evidence IDs) are stored locally. Reference hints,
          draft descriptions, Aadhaar/PAN, phone numbers, bank/KCC numbers, and OTPs are{' '}
          <strong>never</strong> stored.
        </p>

        <label className="eclrw-checkbox-row" style={{ marginBottom: '0.85rem' }}>
          <input
            type="checkbox"
            checked={consentToStoreLocally}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>Opt in to save my non-sensitive selections and checklist progress on this device</span>
        </label>

        {storageNotice && (
          <p className="eclrw-banner eclrw-banner--guardrail" role="status">
            {storageNotice}
          </p>
        )}

        <div className="eclrw-btn-row">
          <button type="button" className="eclrw-btn eclrw-btn--danger" onClick={onClearAll}>
            Clear all local data
          </button>
        </div>
      </section>

      <section className="eclrw-card" aria-labelledby="eclrw-export-heading">
        <h2 id="eclrw-export-heading">Printable Summary &amp; Safe Export</h2>
        <div className="eclrw-field" style={{ maxWidth: '380px', marginBottom: '0.85rem' }}>
          <label htmlFor="eclrw-ref-hint">
            Optional docket/ticket reference (masked to last 4 characters in export only — never saved)
          </label>
          <input
            id="eclrw-ref-hint"
            type="text"
            className="eclrw-input"
            value={optionalRefHint}
            onChange={(e) => setOptionalRefHint(e.target.value)}
            placeholder="e.g. KRPH123456 (exported as ****3456)"
            autoComplete="off"
          />
        </div>

        <pre className="eclrw-pre" aria-label="Printable summary preview">
          {summaryText}
        </pre>

        <label className="eclrw-checkbox-row" style={{ margin: '0.85rem 0' }}>
          <input
            type="checkbox"
            checked={reviewConfirmed}
            onChange={(e) => setReviewConfirmed(e.target.checked)}
          />
          <span>
            I reviewed the summary above and understand it is a preparation note only — not an
            official filing, eligibility guarantee, or compensation decision.
          </span>
        </label>

        <div className="eclrw-btn-row eclrw-no-print">
          <button
            type="button"
            className="eclrw-btn"
            disabled={!reviewConfirmed}
            onClick={handleDownloadJson}
          >
            Download safe JSON packet
          </button>
          <button
            type="button"
            className="eclrw-btn eclrw-btn--secondary"
            disabled={!reviewConfirmed}
            onClick={handleDownloadText}
          >
            Download text summary
          </button>
          <button
            type="button"
            className="eclrw-btn eclrw-btn--secondary"
            onClick={handleDownloadCsv}
          >
            Export public sources CSV
          </button>
          <button
            type="button"
            className="eclrw-btn eclrw-btn--secondary"
            onClick={() => typeof window !== 'undefined' && window.print && window.print()}
          >
            Print summary
          </button>
        </div>
        {exportStatus && (
          <p className="eclrw-muted" role="status" style={{ marginTop: '0.6rem' }}>
            {exportStatus}
          </p>
        )}
      </section>
    </div>
  );
}
