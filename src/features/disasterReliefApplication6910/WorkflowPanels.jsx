/**
 * @file WorkflowPanels.jsx
 * @description Accessible, responsive UI panels for Issue #6910:
 * Disaster Relief Application and Multi-Agency Benefit Coordination.
 */

import { useState } from 'react';
import {
  CLAIM_STAGES,
  CORRECTION_CATEGORIES,
  DECISION_OPTIONS,
  EMERGENCY_NOTICE,
  FRESHNESS_STATUSES,
  HAZARD_TYPES,
  HOUSEHOLD_FLAGS,
  LOCAL_BODY_TYPES,
  LOSS_CATEGORIES,
  OUT_OF_SCOPE_NOTICE,
  SCHEMA_VERSION,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
  STORAGE_KEY,
} from './schema.js';
import {
  buildCorrectionDraft,
  buildPrivatePreparationPacket,
  buildPublicCatalogCsv,
  calculateReadinessSummary,
  filterSources,
  filterStatuses,
} from './workflowEngine.js';
import { detectSensitiveKinds, maskReference, redactDisasterReliefText } from './privacy.js';

function downloadLocalFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return true;
}

async function copyTextSafely(text) {
  if (typeof navigator === 'undefined' || !navigator.clipboard || !navigator.clipboard.writeText) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function FreshnessBadge({ freshness }) {
  return (
    <span className={`drap-badge drap-badge--${freshness.status}`} title={freshness.reason}>
      {freshness.label}
    </span>
  );
}

function SourceCitationCard({ source, onReportSource, compact = false }) {
  const { freshness } = source;
  return (
    <article className={`drap-source-card ${compact ? 'drap-source-card--compact' : ''}`}>
      <div className="drap-source-head">
        <h4 className="drap-source-title">{source.title}</h4>
        <FreshnessBadge freshness={freshness} />
      </div>
      <dl className="drap-meta-grid">
        <div>
          <dt>Issuing authority</dt>
          <dd>{source.issuingAuthority}</dd>
        </div>
        <div>
          <dt>Applicable geography</dt>
          <dd>{source.applicableGeography}</dd>
        </div>
        <div>
          <dt>Rule / notice version</dt>
          <dd>{source.ruleOrNoticeVersion}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>
            {source.lastVerifiedDate || 'Not recorded'}
            {freshness.ageDays !== null && freshness.ageDays >= 0
              ? ` (${freshness.ageDays}d ago)`
              : ''}
          </dd>
        </div>
      </dl>
      {source.conflictOrGapNote && (
        <p className="drap-source-note">{source.conflictOrGapNote}</p>
      )}
      {!source.conflictOrGapNote && freshness.status !== 'verified' && (
        <p className="drap-source-note">{freshness.reason}</p>
      )}
      <div className="drap-source-actions">
        {freshness.safeUrl ? (
          <a
            className="drap-link-btn"
            href={freshness.safeUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open official source
            <span className="drap-sr-only"> (opens in new tab: {freshness.safeUrl})</span>
          </a>
        ) : (
          <span className="drap-unavailable-pill" role="status">
            Direct URL unavailable — verify at official office
          </span>
        )}
        {onReportSource && (
          <button
            type="button"
            className="drap-btn drap-btn--ghost"
            onClick={() => onReportSource(source.id)}
          >
            Report incorrect info
          </button>
        )}
      </div>
    </article>
  );
}

export function EmergencyAndScopeBanner({ isOffline, referenceDate }) {
  return (
    <div className="drap-banners">
      <div className="drap-banner drap-banner--scope" role="note">
        <strong>Independent Civic Aid (Not a Government Service)</strong>
        <p>{OUT_OF_SCOPE_NOTICE}</p>
        <span className="drap-banner-meta">
          Source freshness evaluated against: <code>{referenceDate}</code>
        </span>
      </div>
      <div className="drap-banner drap-banner--emergency" role="region" aria-label="Emergency notice">
        <strong>Emergency Safety First</strong>
        <p>{EMERGENCY_NOTICE}</p>
        <div className="drap-banner-links">
          <a href="https://112.gov.in/" target="_blank" rel="noopener noreferrer">
            Official 112 ERSS Portal
          </a>
          <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">
            Sachet Live Disaster Alerts (NDMA)
          </a>
        </div>
      </div>
      {isOffline && (
        <div className="drap-banner drap-banner--offline" role="status" aria-live="polite">
          <strong>Offline mode active</strong>
          <p>
            You appear to be offline. This loaded workflow continues to compute jurisdiction
            routing, decision guidance, checklists, and redacted drafts locally in your browser,
            but external official portal links cannot be checked until connectivity returns.
          </p>
        </div>
      )}
    </div>
  );
}

export function GuidedNavigatorPanel({
  guideInput,
  validationErrors,
  resolved,
  onUpdateField,
  onToggleArrayValue,
  onReportSource,
}) {
  return (
    <div className="drap-stack">
      <section className="drap-card" aria-labelledby="drap-intake-heading">
        <div className="drap-card-header">
          <h2 id="drap-intake-heading">Guided Jurisdiction &amp; Relief Selector</h2>
          <p>
            All selections remain in browser memory unless you explicitly opt in to local storage
            under <strong>Privacy &amp; Storage</strong>.
          </p>
        </div>

        <div className="drap-form-grid">
          <div className="drap-field">
            <label htmlFor="drap-state">State / Union Territory</label>
            <select
              id="drap-state"
              value={guideInput.stateCode}
              aria-invalid={Boolean(validationErrors.stateCode)}
              onChange={(e) => onUpdateField('stateCode', e.target.value)}
            >
              {STATE_PROFILES.map((state) => (
                <option key={state.code} value={state.code}>
                  {state.name}
                </option>
              ))}
            </select>
            {validationErrors.stateCode && (
              <p className="drap-error" role="alert">
                {validationErrors.stateCode}
              </p>
            )}
          </div>

          <div className="drap-field">
            <label htmlFor="drap-local-body">Local Body / Administration Type</label>
            <select
              id="drap-local-body"
              value={guideInput.localBodyType}
              aria-invalid={Boolean(validationErrors.localBodyType)}
              onChange={(e) => onUpdateField('localBodyType', e.target.value)}
            >
              {LOCAL_BODY_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            {validationErrors.localBodyType && (
              <p className="drap-error" role="alert">
                {validationErrors.localBodyType}
              </p>
            )}
          </div>

          <div className="drap-field">
            <label htmlFor="drap-hazard">Hazard Type</label>
            <select
              id="drap-hazard"
              value={guideInput.hazardType}
              onChange={(e) => onUpdateField('hazardType', e.target.value)}
            >
              {HAZARD_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="drap-field">
            <label htmlFor="drap-stage">Current Process Stage</label>
            <select
              id="drap-stage"
              value={guideInput.claimStage}
              onChange={(e) => onUpdateField('claimStage', e.target.value)}
            >
              {CLAIM_STAGES.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="drap-fieldset">
          <legend>Impacts &amp; benefits to coordinate (select at least one)</legend>
          <div className="drap-check-grid">
            {LOSS_CATEGORIES.map((category) => {
              const checked = guideInput.lossCategories.includes(category.id);
              return (
                <label key={category.id} className={`drap-check-card ${checked ? 'is-checked' : ''}`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleArrayValue('lossCategories', category.id)}
                  />
                  <span>
                    <strong>{category.label}</strong>
                    <small>{category.description}</small>
                  </span>
                </label>
              );
            })}
          </div>
          {validationErrors.lossCategories && (
            <p className="drap-error" role="alert">
              {validationErrors.lossCategories}
            </p>
          )}
        </fieldset>

        <div className="drap-decision-grid">
          <div className="drap-field">
            <label htmlFor="drap-notified">Decision point: Disaster officially notified?</label>
            <select
              id="drap-notified"
              value={guideInput.disasterNotified}
              onChange={(e) => onUpdateField('disasterNotified', e.target.value)}
            >
              {DECISION_OPTIONS.disasterNotified.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="drap-field">
            <label htmlFor="drap-survey">Decision point: Field survey / panchnama status</label>
            <select
              id="drap-survey"
              value={guideInput.surveyCompleted}
              onChange={(e) => onUpdateField('surveyCompleted', e.target.value)}
            >
              {DECISION_OPTIONS.surveyCompleted.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="drap-field">
            <label htmlFor="drap-prior">Decision point: Prior/parallel claim filed?</label>
            <select
              id="drap-prior"
              value={guideInput.priorBenefitFiled}
              onChange={(e) => onUpdateField('priorBenefitFiled', e.target.value)}
            >
              {DECISION_OPTIONS.priorBenefitFiled.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="drap-field">
            <label htmlFor="drap-dbt">Decision point: DBT / payment status</label>
            <select
              id="drap-dbt"
              value={guideInput.dbtIssue}
              onChange={(e) => onUpdateField('dbtIssue', e.target.value)}
            >
              {DECISION_OPTIONS.dbtIssue.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="drap-fieldset">
          <legend>Household context flags (optional — non-identifying)</legend>
          <div className="drap-flag-grid">
            {HOUSEHOLD_FLAGS.map((flag) => {
              const checked = guideInput.householdFlags.includes(flag.id);
              return (
                <label key={flag.id} className="drap-flag-item">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleArrayValue('householdFlags', flag.id)}
                  />
                  <span>{flag.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </section>

      <section className="drap-card" aria-labelledby="drap-decisions-heading">
        <div className="drap-card-header">
          <h2 id="drap-decisions-heading">Recommended Next Steps from Your Decision Points</h2>
        </div>
        <div className="drap-alert-list">
          {resolved.decisionGuidance.map((item) => (
            <div key={item.id} className={`drap-decision-callout drap-decision-callout--${item.tone}`}>
              <strong>{item.title}</strong>
              <p>{item.action}</p>
            </div>
          ))}
        </div>
      </section>

      {resolved.gapAlerts.length > 0 && (
        <section className="drap-card" aria-labelledby="drap-gaps-heading">
          <h2 id="drap-gaps-heading">Data Freshness, Conflict &amp; Availability Notices</h2>
          <div className="drap-alert-list">
            {resolved.gapAlerts.map((alert) => (
              <div key={alert.id} className={`drap-alert drap-alert--${alert.severity}`} role="status">
                <strong>{alert.title}</strong>
                <p>{alert.message}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="drap-card" aria-labelledby="drap-comparison-heading">
        <div className="drap-card-header">
          <h2 id="drap-comparison-heading">Central, State/UT, District &amp; Local-Body Differences</h2>
          <p>
            <strong>Selected state note ({resolved.stateProfile.name}):</strong>{' '}
            {resolved.stateProfile.udmaNote}
          </p>
        </div>
        <div className="drap-table-wrap">
          <table className="drap-table">
            <caption className="drap-sr-only">
              Comparison of Central, State/UT, District, and Local-Body disaster relief roles
            </caption>
            <thead>
              <tr>
                <th scope="col">Tier</th>
                <th scope="col">Typical Authority</th>
                <th scope="col">Primary Role</th>
                <th scope="col">Sanctions Household Claim?</th>
                <th scope="col">Jurisdiction Variation Note</th>
              </tr>
            </thead>
            <tbody>
              {resolved.tierComparison.map((row) => (
                <tr key={row.tier}>
                  <th scope="row">{row.level}</th>
                  <td>{row.typicalAuthority}</td>
                  <td>{row.coreRole}</td>
                  <td>{row.sanctionsHouseholdClaim}</td>
                  <td>{row.variationNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="drap-card" aria-labelledby="drap-tiers-heading">
        <div className="drap-card-header">
          <h2 id="drap-tiers-heading">4-Tier Official Sources for {resolved.stateProfile.name}</h2>
          <p>
            <strong>Frontline desk ({resolved.localBodyProfile.fieldDesk}):</strong>{' '}
            {resolved.localBodyProfile.scopeNote}
          </p>
        </div>

        {['local', 'district', 'state', 'central'].map((tier) => {
          const tierSources = resolved.authorityTiers[tier] || [];
          const headingMap = {
            local: 'Local Body / Field Verification Desk',
            district: 'District Authority (Primary Sanctioning Tier)',
            state: `State / UT Level (${resolved.stateProfile.name})`,
            central: 'Central / National Frameworks, Alerts & Portals',
          };
          return (
            <div key={tier} className="drap-tier-block">
              <h3>{headingMap[tier]}</h3>
              {tierSources.length === 0 ? (
                <p className="drap-muted">
                  No verified portal link mapped for this tier yet. Verify directly via your State
                  SDMA / District Collector office.
                </p>
              ) : (
                <div className="drap-source-grid">
                  {tierSources.map((source) => (
                    <SourceCitationCard
                      key={source.id}
                      source={source}
                      onReportSource={onReportSource}
                      compact
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}

export function BenefitCoordinationPanel({ resolved, onReportSource }) {
  return (
    <div className="drap-stack">
      <section className="drap-card" aria-labelledby="drap-matrix-heading">
        <div className="drap-card-header">
          <h2 id="drap-matrix-heading">Multi-Agency Benefit Coordination Matrix</h2>
          <p>
            Guidance tailored to your {resolved.coordinationMatrix.length} selected impact
            category{resolved.coordinationMatrix.length === 1 ? '' : 'ies'} in{' '}
            <strong>{resolved.stateProfile.name}</strong>.
          </p>
        </div>

        <div className="drap-stack">
          {resolved.coordinationMatrix.map((entry) => (
            <article key={entry.lossCategoryId} className="drap-matrix-card">
              <div className="drap-matrix-head">
                <h3>{entry.lossCategoryLabel}</h3>
                {entry.hasConflict && (
                  <span className="drap-badge drap-badge--conflicting">Overlap Check Needed</span>
                )}
              </div>
              <p className="drap-matrix-lead">
                <strong>Lead authority:</strong> {entry.leadAuthority}
              </p>

              <div className="drap-two-col">
                <div>
                  <h4>Parallel / linked programs</h4>
                  <ul className="drap-list">
                    {entry.parallelPrograms.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4>Recommended safe sequencing</h4>
                  <ol className="drap-list">
                    {entry.sequencingSteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
              </div>

              {entry.overlapConflictWarning && (
                <div className="drap-alert drap-alert--conflicting" role="note">
                  <strong>Non-duplication warning:</strong> {entry.overlapConflictWarning}
                </div>
              )}

              <div className="drap-inline-sources">
                <h4>Point-of-use official sources</h4>
                <div className="drap-source-grid">
                  {entry.sources.map((src) => (
                    <SourceCitationCard
                      key={`${entry.lossCategoryId}-${src.id}`}
                      source={src}
                      onReportSource={onReportSource}
                      compact
                    />
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function StagesAndStatusPanel({ resolved, onReportSource }) {
  const [statusQuery, setStatusQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('all');

  const filteredStatuses = filterStatuses(STATUS_EXPLANATIONS, {
    query: statusQuery,
    stage: stageFilter,
  });

  return (
    <div className="drap-stack">
      <section className="drap-card" aria-labelledby="drap-stages-heading">
        <div className="drap-card-header">
          <h2 id="drap-stages-heading">7 Official Process Stages</h2>
          <p>
            Highlighted stage matches your current selector:{' '}
            <strong>
              {CLAIM_STAGES.find((s) => s.id === resolved.input.claimStage)?.label}
            </strong>
          </p>
        </div>

        <ol className="drap-stage-list">
          {resolved.processStages.map((stage) => (
            <li
              key={stage.id}
              className={`drap-stage-item ${stage.isCurrent ? 'is-current' : ''}`}
            >
              <div className="drap-stage-head">
                <strong>{stage.label}</strong>
                {stage.isCurrent && (
                  <span className="drap-badge drap-badge--verified">Your Stage</span>
                )}
              </div>
              {stage.sources.length > 0 && (
                <ul className="drap-inline-source-list">
                  {stage.sources.map((src) => (
                    <li key={`${stage.id}-${src.id}`} className="drap-inline-source">
                      {src.freshness.safeUrl ? (
                        <a href={src.freshness.safeUrl} target="_blank" rel="noopener noreferrer">
                          {src.title}
                        </a>
                      ) : (
                        <span>{src.title}</span>
                      )}{' '}
                      <small>
                        ({src.freshness.label}, verified {src.lastVerifiedDate || 'not recorded'})
                      </small>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="drap-card" aria-labelledby="drap-status-heading">
        <div className="drap-card-header">
          <h2 id="drap-status-heading">Status Explanations &amp; Safe Next Actions</h2>
          <p>Search common portal or offline register messages without entering real claim IDs.</p>
        </div>

        <div className="drap-filter-bar">
          <div className="drap-field">
            <label htmlFor="drap-status-search">Search status wording</label>
            <input
              id="drap-status-search"
              type="search"
              value={statusQuery}
              placeholder="e.g., PFMS, panchnama, duplicate, DBT"
              onChange={(e) => setStatusQuery(e.target.value)}
            />
          </div>
          <div className="drap-field">
            <label htmlFor="drap-status-stage">Filter by stage</label>
            <select
              id="drap-status-stage"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
            >
              <option value="all">All stages</option>
              {CLAIM_STAGES.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredStatuses.length === 0 ? (
          <div className="drap-empty" role="status">
            <strong>No status explanations match your filter.</strong>
            <p>Clear the search query or switch stage filter back to All stages.</p>
            <button
              type="button"
              className="drap-btn"
              onClick={() => {
                setStatusQuery('');
                setStageFilter('all');
              }}
            >
              Reset status filters
            </button>
          </div>
        ) : (
          <div className="drap-status-grid">
            {filteredStatuses.map((item) => (
              <article key={item.id} className="drap-status-card">
                <h3>{item.code}</h3>
                <p>
                  <strong>Meaning:</strong> {item.meaning}
                </p>
                <p>
                  <strong>Next safe action:</strong> {item.nextSafeAction}
                </p>
                <p className="drap-muted">
                  <strong>Escalation hint:</strong> {item.escalationHint}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="drap-card" aria-labelledby="drap-escalation-heading">
        <div className="drap-card-header">
          <h2 id="drap-escalation-heading">Ordered Safe Escalation Ladder</h2>
          <p>Follow the administrative sequence below using written acknowledgements and official channels.</p>
        </div>
        <div className="drap-stack">
          {resolved.escalationLadder.map((rung) => (
            <article key={rung.step} className="drap-rung-card">
              <h3>
                Step {rung.step}: {rung.level} — {rung.authority}
              </h3>
              <p>
                <strong>When to use:</strong> {rung.whenToUse}
              </p>
              <p>
                <strong>What to prepare:</strong> {rung.whatToBring}
              </p>
              <div className="drap-source-grid">
                {rung.sources.map((src) => (
                  <SourceCitationCard
                    key={`rung-${rung.step}-${src.id}`}
                    source={src}
                    onReportSource={onReportSource}
                    compact
                  />
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function DocumentsChecklistPanel({
  resolved,
  checkedDocIds,
  onToggleDoc,
  onResetChecklist,
}) {
  const [personalNotes, setPersonalNotes] = useState('');
  const [referenceHint, setReferenceHint] = useState('');
  const [exportMessage, setExportMessage] = useState('');

  const readiness = calculateReadinessSummary(resolved.documents, checkedDocIds);
  const noteSensitiveKinds = detectSensitiveKinds(personalNotes);
  const maskedPreview = maskReference(referenceHint);

  const handleDownloadPacket = () => {
    const packet = buildPrivatePreparationPacket({
      resolved,
      checkedDocIds,
      personalNotes,
      referenceHint,
    });
    const ok = downloadLocalFile(
      'disaster-relief-6910-private-packet.json',
      JSON.stringify(packet, null, 2),
      'application/json'
    );
    setExportMessage(
      ok
        ? 'Downloaded private redacted preparation packet (isPublicView: false).'
        : 'Prepared private packet in memory (browser download API unavailable).'
    );
  };

  const handleCopyPacket = async () => {
    const packet = buildPrivatePreparationPacket({
      resolved,
      checkedDocIds,
      personalNotes,
      referenceHint,
    });
    const ok = await copyTextSafely(JSON.stringify(packet, null, 2));
    setExportMessage(
      ok
        ? 'Copied private redacted preparation packet to clipboard.'
        : 'Clipboard unavailable — use Download JSON instead.'
    );
  };

  const handleExportPublicCsv = () => {
    const csv = buildPublicCatalogCsv(resolved.allSources);
    const ok = downloadLocalFile(
      'disaster-relief-6910-public-sources.csv',
      csv,
      'text/csv;charset=utf-8'
    );
    setExportMessage(
      ok
        ? 'Exported public-only official source catalog CSV (formula-injection protected).'
        : 'Prepared public CSV in memory (browser download API unavailable).'
    );
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    } else {
      setExportMessage('Print dialog is unavailable in this environment.');
    }
  };

  return (
    <div className="drap-stack">
      <section className="drap-card" aria-labelledby="drap-docs-heading">
        <div className="drap-card-header">
          <h2 id="drap-docs-heading">Dynamic Document Preparation Checklist</h2>
          <p>
            Ready: <strong>{readiness.completedTotal}</strong> / {readiness.total} total (
            <strong>{readiness.completedRequired}</strong> / {readiness.requiredTotal} required —{' '}
            {readiness.percentComplete}%)
          </p>
        </div>

        <div className="drap-progress" aria-label="Document readiness progress">
          <div className="drap-progress-bar" style={{ width: `${readiness.percentComplete}%` }} />
        </div>

        <div className="drap-check-list">
          {resolved.documents.map((doc) => {
            const checked = checkedDocIds.includes(doc.id);
            return (
              <label key={doc.id} className={`drap-doc-item ${checked ? 'is-checked' : ''}`}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleDoc(doc.id)}
                />
                <span>
                  <span className="drap-doc-title-row">
                    <strong>{doc.title}</strong>
                    <span className={`drap-badge ${doc.required ? 'drap-badge--partial' : 'drap-badge--verified'}`}>
                      {doc.required ? 'Required' : 'Helpful'}
                    </span>
                  </span>
                  <small>
                    <strong>Why needed:</strong> {doc.whyNeeded}
                  </small>
                  <small>
                    <strong>If lost/damaged in disaster:</strong> {doc.disasterLossFallback}
                  </small>
                </span>
              </label>
            );
          })}
        </div>

        <div className="drap-btn-row">
          <button type="button" className="drap-btn" onClick={onResetChecklist}>
            Reset checklist checks
          </button>
          <button type="button" className="drap-btn" onClick={handlePrint}>
            Print checklist
          </button>
        </div>
      </section>

      <section className="drap-card" aria-labelledby="drap-export-heading">
        <div className="drap-card-header">
          <h2 id="drap-export-heading">Private Notes &amp; Safe Local Exports</h2>
          <p>
            Free-text notes and optional reference hints stay in <strong>memory only</strong> and
            are never written to <code>localStorage</code> or sent to any server.
          </p>
        </div>

        <div className="drap-field">
          <label htmlFor="drap-ref-hint">
            Optional tracking reference hint (masked to last 4 characters on export)
          </label>
          <input
            id="drap-ref-hint"
            type="text"
            value={referenceHint}
            placeholder="e.g., notice/register suffix (never OTPs or bank account numbers)"
            onChange={(e) => setReferenceHint(e.target.value)}
            autoComplete="off"
          />
          {maskedPreview && (
            <small className="drap-muted">
              Masked export preview: <code>{maskedPreview}</code>
            </small>
          )}
        </div>

        <div className="drap-field">
          <label htmlFor="drap-personal-notes">
            Session-only preparation notes (auto-redacted in exported packet)
          </label>
          <textarea
            id="drap-personal-notes"
            rows={4}
            value={personalNotes}
            placeholder="Do NOT enter Aadhaar, bank account numbers, IFSC, UPI, OTPs, PAN, or exact GPS coordinates."
            onChange={(e) => setPersonalNotes(e.target.value)}
          />
          {noteSensitiveKinds.length > 0 && (
            <p className="drap-alert drap-alert--conflicting" role="alert">
              Sensitive pattern detected ({noteSensitiveKinds.join(', ')}). It will be stripped
              automatically when generating the redacted preparation packet.
            </p>
          )}
          {personalNotes && (
            <small className="drap-muted">
              Redacted preview: {redactDisasterReliefText(personalNotes).text || '(empty after redaction)'}
            </small>
          )}
        </div>

        <div className="drap-btn-row">
          <button type="button" className="drap-btn drap-btn--primary" onClick={handleDownloadPacket}>
            Download private JSON packet
          </button>
          <button type="button" className="drap-btn" onClick={handleCopyPacket}>
            Copy private packet
          </button>
          <button type="button" className="drap-btn" onClick={handleExportPublicCsv}>
            Export public source catalog CSV
          </button>
        </div>

        {exportMessage && (
          <p className="drap-status-inline" role="status" aria-live="polite">
            {exportMessage}
          </p>
        )}
      </section>
    </div>
  );
}

export function SourcesAndCorrectionPanel({
  resolved,
  correctionSourceId,
  onChangeCorrectionSourceId,
}) {
  const [sourceQuery, setSourceQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [category, setCategory] = useState(CORRECTION_CATEGORIES[0].id);
  const [observedDate, setObservedDate] = useState('');
  const [officialReferenceUrl, setOfficialReferenceUrl] = useState('');
  const [description, setDescription] = useState('');
  const [draftResult, setDraftResult] = useState(null);
  const [copyStatus, setCopyStatus] = useState('');

  const filteredSources = filterSources(resolved.allSources, {
    query: sourceQuery,
    tier: tierFilter,
    status: statusFilter,
  });

  const handleGenerateDraft = (event) => {
    event.preventDefault();
    const res = buildCorrectionDraft(
      {
        sourceId: correctionSourceId,
        category,
        observedDate,
        officialReferenceUrl,
        description,
      },
      resolved.allSources,
      resolved.referenceDate
    );
    setDraftResult(res);
    setCopyStatus('');
  };

  const handleCopyDraft = async () => {
    if (!draftResult || !draftResult.draft) return;
    const ok = await copyTextSafely(draftResult.draft.markdown);
    setCopyStatus(ok ? 'Redacted markdown draft copied to clipboard.' : 'Clipboard unavailable — copy manually below.');
  };

  return (
    <div className="drap-stack">
      <section className="drap-card" aria-labelledby="drap-catalog-heading">
        <div className="drap-card-header">
          <h2 id="drap-catalog-heading">Official Source Catalog &amp; Freshness Audit</h2>
          <p>
            Showing <strong>{filteredSources.length}</strong> of {resolved.allSources.length}{' '}
            catalog entries. Legacy, conflicting, partial, unavailable, and out-of-scope records
            remain visible transparently.
          </p>
        </div>

        <div className="drap-filter-bar drap-filter-bar--3">
          <div className="drap-field">
            <label htmlFor="drap-src-search">Search catalog</label>
            <input
              id="drap-src-search"
              type="search"
              value={sourceQuery}
              placeholder="e.g., Odisha, PMFBY, Delhi, MPSDMA, PFMS"
              onChange={(e) => setSourceQuery(e.target.value)}
            />
          </div>
          <div className="drap-field">
            <label htmlFor="drap-src-tier">Tier</label>
            <select
              id="drap-src-tier"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
            >
              <option value="all">All tiers</option>
              <option value="central">Central / National</option>
              <option value="state">State / UT</option>
              <option value="district">District</option>
              <option value="local">Local Body</option>
            </select>
          </div>
          <div className="drap-field">
            <label htmlFor="drap-src-status">Freshness / status</label>
            <select
              id="drap-src-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {FRESHNESS_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredSources.length === 0 ? (
          <div className="drap-empty" role="status">
            <strong>No official sources match your current filter.</strong>
            <p>Reset filters to view all Central, State/UT, District, and Local-Body records.</p>
            <button
              type="button"
              className="drap-btn"
              onClick={() => {
                setSourceQuery('');
                setTierFilter('all');
                setStatusFilter('all');
              }}
            >
              Reset source filters
            </button>
          </div>
        ) : (
          <div className="drap-source-grid">
            {filteredSources.map((src) => (
              <SourceCitationCard
                key={src.id}
                source={src}
                onReportSource={onChangeCorrectionSourceId}
              />
            ))}
          </div>
        )}
      </section>

      <section className="drap-card" aria-labelledby="drap-correction-heading">
        <div className="drap-card-header">
          <h2 id="drap-correction-heading">Report Incorrect or Outdated Information (Local Draft)</h2>
          <p>
            Generates a redacted local markdown draft (<code>isPublicView: false</code>) with
            sensitive data stripped and unofficial/non-HTTPS links rejected. Nothing is transmitted
            automatically.
          </p>
        </div>

        <form className="drap-stack" onSubmit={handleGenerateDraft} noValidate>
          <div className="drap-form-grid">
            <div className="drap-field">
              <label htmlFor="drap-corr-source">Source entry</label>
              <select
                id="drap-corr-source"
                value={correctionSourceId}
                onChange={(e) => onChangeCorrectionSourceId(e.target.value)}
              >
                {resolved.allSources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.title}
                  </option>
                ))}
              </select>
              {draftResult?.errors?.sourceId && (
                <p className="drap-error" role="alert">
                  {draftResult.errors.sourceId}
                </p>
              )}
            </div>

            <div className="drap-field">
              <label htmlFor="drap-corr-category">Issue category</label>
              <select
                id="drap-corr-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CORRECTION_CATEGORIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="drap-field">
              <label htmlFor="drap-corr-date">Observed date (optional YYYY-MM-DD)</label>
              <input
                id="drap-corr-date"
                type="text"
                value={observedDate}
                placeholder="2026-12-30"
                onChange={(e) => setObservedDate(e.target.value)}
              />
              {draftResult?.errors?.observedDate && (
                <p className="drap-error" role="alert">
                  {draftResult.errors.observedDate}
                </p>
              )}
            </div>

            <div className="drap-field">
              <label htmlFor="drap-corr-url">Official HTTPS URL reference (optional)</label>
              <input
                id="drap-corr-url"
                type="url"
                value={officialReferenceUrl}
                placeholder="https://ndmindia.mha.gov.in/"
                onChange={(e) => setOfficialReferenceUrl(e.target.value)}
              />
              {draftResult?.errors?.officialReferenceUrl && (
                <p className="drap-error" role="alert">
                  {draftResult.errors.officialReferenceUrl}
                </p>
              )}
            </div>
          </div>

          <div className="drap-field">
            <label htmlFor="drap-corr-desc">Describe what changed (no personal data)</label>
            <textarea
              id="drap-corr-desc"
              rows={4}
              value={description}
              placeholder="Example: State portal URL redirected or a newer relief GO superseded the listed version."
              onChange={(e) => setDescription(e.target.value)}
            />
            {draftResult?.errors?.description && (
              <p className="drap-error" role="alert">
                {draftResult.errors.description}
              </p>
            )}
          </div>

          <div className="drap-btn-row">
            <button type="submit" className="drap-btn drap-btn--primary">
              Generate redacted draft
            </button>
          </div>
        </form>

        {draftResult?.valid && draftResult.draft && (
          <div className="drap-draft-output" role="status" aria-live="polite">
            <div className="drap-draft-head">
              <strong>Local Redacted Correction Draft Ready</strong>
              <button type="button" className="drap-btn" onClick={handleCopyDraft}>
                Copy markdown draft
              </button>
            </div>
            {draftResult.draft.wasRedacted && (
              <p className="drap-alert drap-alert--conflicting">
                Sensitive content was automatically redacted:{' '}
                {draftResult.draft.redactedKinds.join(', ') || 'sanitized'}.
              </p>
            )}
            <pre className="drap-pre">{draftResult.draft.markdown}</pre>
            {copyStatus && <p className="drap-status-inline">{copyStatus}</p>}
          </div>
        )}
      </section>
    </div>
  );
}

export function PrivacyAndStoragePanel({
  consentToStoreLocally,
  storageAvailable,
  storageNotice,
  onToggleConsent,
  onClearAllData,
}) {
  return (
    <div className="drap-stack">
      <section className="drap-card" aria-labelledby="drap-privacy-heading">
        <div className="drap-card-header">
          <h2 id="drap-privacy-heading">Privacy-Minimized Local Storage Controls</h2>
          <p>
            By default, this workflow runs strictly in <strong>memory-only mode</strong>. Nothing is
            transmitted to any backend server.
          </p>
        </div>

        <label className="drap-consent-toggle">
          <input
            type="checkbox"
            checked={consentToStoreLocally}
            disabled={!storageAvailable}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>
            <strong>Opt in to remember non-sensitive selections in this browser</strong>
            <small>
              Saves only allowlisted fields (<code>schemaVersion</code>,{' '}
              <code>consentToStoreLocally</code>, jurisdiction/decision selections, and checklist
              IDs) under <code>{STORAGE_KEY}</code> (schema <code>{SCHEMA_VERSION}</code>).
              Free-text notes and tracking references are <strong>never</strong> written to{' '}
              <code>localStorage</code>.
            </small>
          </span>
        </label>

        {storageNotice && (
          <div className="drap-alert drap-alert--partial" role="status" aria-live="polite">
            {storageNotice}
          </div>
        )}

        <div className="drap-btn-row">
          <button type="button" className="drap-btn drap-btn--danger" onClick={onClearAllData}>
            Clear all local data
          </button>
        </div>

        <div className="drap-two-col">
          <div>
            <h3>What this tool minimizes / rejects</h3>
            <ul className="drap-list">
              <li>No Aadhaar/VID, ABHA, PAN, bank account numbers, IFSC, UPI, OTPs, or PINs.</li>
              <li>No backend API calls, tracking cookies, or hidden telemetry.</li>
              <li>Unallowlisted or non-HTTPS URLs are blocked automatically.</li>
            </ul>
          </div>
          <div>
            <h3>Safe verification reminders</h3>
            <ul className="drap-list">
              <li>Never share OTPs or bank PINs with anyone claiming to expedite disaster relief.</li>
              <li>Always confirm deadlines and sanction orders directly with your official office.</li>
              <li>For life-safety emergencies, call 112 directly.</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
