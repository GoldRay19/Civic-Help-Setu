/**
 * @file DashboardPanels.jsx
 * @description Accessible, modular UI panels for the Public Utility Outage
 * Correlation & Multi-Department Incident Dashboard (#6963).
 *
 * Every authority/rule displays inline provenance at point of use:
 * authority, source URL (safeHttpUrl-checked), last-verified date, geography,
 * rule version, and freshness status.
 */

import { useState } from 'react';
import {
  ESCALATION_LADDER,
  GLOSSARY_TERMS,
  GUIDE_META,
  JURISDICTION_TIERS,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
  UTILITY_TYPES,
} from './catalog.js';
import {
  buildCorrectionReport,
  buildDocumentChecklist,
  buildRedactedIncidentSummary,
  evaluateSourceFreshness,
  getUtilityMeta,
} from './engine.js';
import { safeExternalUrl, validateIncidentDraft } from './privacy.js';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';

export function QualityBadge({ status, label }) {
  const safeStatus = ['current', 'outdated', 'incomplete', 'conflicting', 'unavailable'].includes(status)
    ? status
    : 'unavailable';
  const defaultLabels = {
    current: 'Current',
    outdated: 'Outdated (>90d)',
    incomplete: 'Incomplete',
    conflicting: 'Conflicting',
    unavailable: 'Unavailable',
  };
  return (
    <span className={`uoc-badge uoc-badge--${safeStatus}`}>
      {label || defaultLabels[safeStatus]}
    </span>
  );
}

export function TierBadge({ tierId }) {
  const tier = JURISDICTION_TIERS.find((t) => t.id === tierId);
  return (
    <span className="uoc-badge uoc-badge--tier">
      {tier ? tier.shortLabel : tierId}
    </span>
  );
}

export function ProvenanceBlock({ source, freshness }) {
  if (!source) {
    return (
      <div className="uoc-provenance">
        <QualityBadge status="unavailable" label="Source metadata missing" />
      </div>
    );
  }
  const safeUrl = safeExternalUrl(source.sourceUrl);
  const f = freshness || evaluateSourceFreshness(source);
  return (
    <div className="uoc-provenance" aria-label={`Source details for ${source.authority}`}>
      <div className="uoc-provenance__row">
        <span><strong>Authority:</strong> {source.authority}</span>
        <TierBadge tierId={source.tier} />
        <QualityBadge status={f.status} label={f.label} />
      </div>
      <div className="uoc-provenance__row" style={{ marginTop: '0.25rem' }}>
        <span><strong>Geography:</strong> {source.geography}</span>
        <span><strong>Rule Version:</strong> {source.ruleVersion}</span>
        <span><strong>Last Verified:</strong> {source.lastVerifiedDate || 'Not recorded'}</span>
        {source.helpline && <span><strong>Helpline:</strong> {source.helpline}</span>}
      </div>
      <div className="uoc-provenance__row" style={{ marginTop: '0.25rem' }}>
        {safeUrl ? (
          <a href={safeUrl} target="_blank" rel="noopener noreferrer">
            Official Source: {safeUrl}
          </a>
        ) : (
          <span><strong>Official Source URL:</strong> Not available — verify manually from utility bill or district NIC portal.</span>
        )}
      </div>
      {f.status !== 'current' && (
        <p style={{ margin: '0.3rem 0 0', fontWeight: 600 }}>
          Freshness note: {f.reason}
        </p>
      )}
    </div>
  );
}

export function CorrelationBoardPanel({
  clusters,
  filters,
  onFilterChange,
  onResetFilters,
  onInspectCluster,
  asyncStatus,
  asyncError,
  onRetry,
  retryCount,
}) {
  return (
    <section
      id="panel-dashboard"
      role="tabpanel"
      aria-labelledby="tab-dashboard"
      className="uoc-panel"
    >
      <div className="uoc-banner uoc-banner--warning" role="note">
        <div>
          <strong>Illustrative Synthetic Scenarios:</strong> {GUIDE_META.syntheticBanner}
        </div>
      </div>

      <div className="uoc-card">
        <h2>Filter Multi-Department Incident Clusters</h2>
        <div className="uoc-grid-controls">
          <div className="uoc-field">
            <label htmlFor="uoc-filter-state">Jurisdiction / State</label>
            <select
              id="uoc-filter-state"
              value={filters.stateId}
              onChange={(e) => onFilterChange('stateId', e.target.value)}
            >
              <option value="ALL">All indexed states</option>
              {STATE_PROFILES.filter((s) => s.id !== 'IN-UNINDEXED').map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
              <option value="IN-UNINDEXED">Other / Unindexed State</option>
            </select>
          </div>

          <div className="uoc-field">
            <label htmlFor="uoc-filter-utility">Affected Utility</label>
            <select
              id="uoc-filter-utility"
              value={filters.utilityType}
              onChange={(e) => onFilterChange('utilityType', e.target.value)}
            >
              <option value="ALL">All utilities</option>
              {UTILITY_TYPES.map((u) => (
                <option key={u.id} value={u.id}>{u.label}</option>
              ))}
            </select>
          </div>

          <div className="uoc-field">
            <label htmlFor="uoc-filter-tier">Authority Tier</label>
            <select
              id="uoc-filter-tier"
              value={filters.tier}
              onChange={(e) => onFilterChange('tier', e.target.value)}
            >
              <option value="ALL">All tiers (Central to Local)</option>
              {JURISDICTION_TIERS.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>

          <div className="uoc-field">
            <label htmlFor="uoc-filter-quality">Data Quality Flag</label>
            <select
              id="uoc-filter-quality"
              value={filters.qualityFlag}
              onChange={(e) => onFilterChange('qualityFlag', e.target.value)}
            >
              <option value="ALL">Any status</option>
              <option value="conflicting">Conflicting ETAs / claims</option>
              <option value="outdated">Outdated sources (&gt;90d)</option>
              <option value="incomplete">Incomplete records</option>
              <option value="unavailable">Unavailable portal feeds</option>
            </select>
          </div>

          <div className="uoc-field">
            <label htmlFor="uoc-filter-search">Search Corridor or Department</label>
            <input
              id="uoc-filter-search"
              type="search"
              value={filters.search}
              placeholder="e.g. booster, feeder, DDMA, gas"
              onChange={(e) => onFilterChange('search', e.target.value)}
            />
          </div>
        </div>
        <div className="uoc-btn-row">
          <button type="button" className="uoc-btn uoc-btn--secondary" onClick={onResetFilters}>
            Reset filters
          </button>
          <span role="status" aria-live="polite" style={{ fontSize: '0.86rem' }}>
            Showing {clusters.length} correlated incident cluster{clusters.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {asyncStatus === 'loading' && (
        <LoadingState
          title="Loading correlation view"
          message="Evaluating utility dependencies, authority tiers, and source freshness..."
        />
      )}

      {asyncStatus === 'error' && (
        <ErrorState
          title="Unable to refresh correlation dataset"
          message={asyncError || 'The local scenario refresh failed. You can retry or inspect cached guidance.'}
          errorCode="UOC_LOAD_ERR"
          onRetry={onRetry}
          retryCount={retryCount}
          maxRetries={3}
        />
      )}

      {asyncStatus === 'ready' && clusters.length === 0 && (
        <EmptyState
          title="No matching incident clusters"
          message="No synthetic outage clusters match your current filters. Try resetting filters or switching to the Guided Authority Finder for unindexed jurisdictions."
          actionLabel="Reset filters"
          onAction={onResetFilters}
          provenanceNote="Note: Unindexed states have no pre-seeded incident rows. Use Central baseline links and verify state portals directly."
        />
      )}

      {asyncStatus === 'ready' && clusters.map((cluster) => (
        <article
          key={cluster.correlationKey}
          className={`uoc-card${cluster.hasHazard ? ' uoc-card--hazard' : cluster.hasEtaConflict ? ' uoc-card--conflict' : ''}`}
          aria-labelledby={`cluster-heading-${cluster.correlationKey}`}
        >
          <div className="uoc-badge-row">
            <span className="uoc-badge uoc-badge--synthetic">Synthetic Scenario</span>
            <span className="uoc-badge uoc-badge--tier">{cluster.stateName}</span>
            {cluster.hasHazard && <QualityBadge status="conflicting" label="Life-Safety Hazard — Call 112" />}
            {cluster.isMultiDepartment && <span className="uoc-badge uoc-badge--tier">Multi-Department ({cluster.departments.length})</span>}
            {cluster.qualityFlags.map((flag) => (
              <QualityBadge key={flag} status={flag} />
            ))}
          </div>

          <h3 id={`cluster-heading-${cluster.correlationKey}`}>
            {cluster.corridor} — {cluster.causeTag}
          </h3>
          <p style={{ margin: '0.2rem 0 0.5rem', fontSize: '0.9rem' }}>
            <strong>Correlation Key:</strong> <code>{cluster.correlationKey}</code>
            {' | '}
            <strong>Suggested Lead Agency:</strong> {cluster.recommendedLead}{' '}
            <TierBadge tierId={cluster.recommendedLeadTier} />
            {' | '}
            <strong>Affected Utilities:</strong>{' '}
            {cluster.utilityTypes.map((u) => getUtilityMeta(u)?.shortLabel || u).join(', ')}
          </p>

          {cluster.cascades.length > 0 && (
            <div className="uoc-cascade-list">
              <strong>Detected Cascading Dependencies:</strong>
              <ul>
                {cluster.cascades.map((c, idx) => (
                  <li key={`${c.from}-${c.to}-${idx}`}>
                    {getUtilityMeta(c.from)?.shortLabel || c.from} → {getUtilityMeta(c.to)?.shortLabel || c.to}: {c.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {cluster.hasEtaConflict && (
            <div className="uoc-banner uoc-banner--warning" role="note">
              <div>
                <strong>Conflicting Status / ETA Detected:</strong>{' '}
                {cluster.conflictNotes.length > 0
                  ? cluster.conflictNotes.join(' ')
                  : 'Participating departments list different restoration ETAs. Follow the conservative safety advisory until every responsible agency confirms restoration.'}
              </div>
            </div>
          )}

          {cluster.items.map((item) => (
            <div key={item.id} className="uoc-incident-item">
              <div className="uoc-badge-row">
                <strong>{item.department}</strong>
                <TierBadge tierId={item.tier} />
                <span className="uoc-badge uoc-badge--synthetic">
                  {getUtilityMeta(item.utilityType)?.shortLabel || item.utilityType}
                </span>
              </div>
              <p style={{ margin: '0.2rem 0', fontSize: '0.89rem' }}>
                <strong>Status:</strong> {item.reportedStatus}
                {' | '}
                <strong>ETA:</strong> {item.etaText || 'Not provided (Incomplete)'}
              </p>
              <p style={{ margin: '0.2rem 0', fontSize: '0.86rem', color: 'var(--text-secondary, #475569)' }}>
                {item.notes}
              </p>
              {item.qualityWarnings.length > 0 && (
                <p style={{ margin: '0.2rem 0', fontSize: '0.83rem', color: '#92400e', fontWeight: 600 }}>
                  Data-quality note: {item.qualityWarnings.join(' ')}
                </p>
              )}
              <ProvenanceBlock source={item.source} freshness={item.freshness} />
            </div>
          ))}

          <div className="uoc-btn-row">
            <button
              type="button"
              className="uoc-btn"
              onClick={() => onInspectCluster(cluster)}
            >
              Load into Guided Prep &amp; Checklist
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}

export function GuidedWorkflowPanel({
  stateId,
  onStateChange,
  selectedUtilities,
  onToggleUtility,
  isEmergency,
  onEmergencyChange,
  authorityMatrix,
  onProceedToDocs,
}) {
  return (
    <section
      id="panel-guide"
      role="tabpanel"
      aria-labelledby="tab-guide"
      className="uoc-panel"
    >
      <div className="uoc-card">
        <h2>Step 1 — Decision Point: Safety Triage &amp; Jurisdiction</h2>
        <div className="uoc-grid-2">
          <div className="uoc-field">
            <label htmlFor="uoc-guide-state">Select State / Jurisdiction Profile</label>
            <select
              id="uoc-guide-state"
              value={stateId}
              onChange={(e) => onStateChange(e.target.value)}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <p className="uoc-field__hint">{authorityMatrix.profile.stateNotes}</p>
          </div>

          <fieldset style={{ border: '1px solid var(--border-main, #cbd5e1)', borderRadius: '0.5rem', padding: '0.7rem' }}>
            <legend style={{ fontWeight: 700, fontSize: '0.86rem', padding: '0 0.35rem' }}>
              Is there an immediate safety hazard?
            </legend>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.35rem', cursor: 'pointer' }}>
              <input
                type="radio"
                name="uoc-triage"
                checked={!isEmergency}
                onChange={() => onEmergencyChange(false)}
              />
              Routine outage / service disruption (no active danger)
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
              <input
                type="radio"
                name="uoc-triage"
                checked={isEmergency}
                onChange={() => onEmergencyChange(true)}
              />
              Hazard present (gas smell, fallen live wire, flooded meter, burst main, open manhole)
            </label>
          </fieldset>
        </div>

        <fieldset style={{ border: 'none', padding: 0, marginTop: '1rem' }}>
          <legend style={{ fontWeight: 700, fontSize: '0.88rem' }}>
            Step 2 — Select Affected Utilities (pick multiple to see cross-department links)
          </legend>
          <div className="uoc-chip-group">
            {UTILITY_TYPES.map((u) => {
              const checked = selectedUtilities.includes(u.id);
              return (
                <label
                  key={u.id}
                  className={`uoc-chip-label${checked ? ' uoc-chip-label--active' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleUtility(u.id)}
                  />
                  {u.shortLabel}
                </label>
              );
            })}
          </div>
        </fieldset>

        {isEmergency && (
          <div className="uoc-banner uoc-banner--emergency" role="alert">
            <div>
              <strong>Immediate Life-Safety Action Required:</strong> Civic Help Setu is NOT an emergency dispatch system.
              Call the relevant official helpline immediately from a safe location:
              <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem' }}>
                {authorityMatrix.emergencyGuidance.map((g) => (
                  <li key={g.utilityId}>
                    <strong>{g.label} ({g.emergencyNumber}):</strong> {g.safetyNotices.join(' ')}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {authorityMatrix.suggestedCascades.length > 0 && (
          <div className="uoc-cascade-list">
            <strong>Likely Multi-Department Dependencies for Your Selection:</strong>
            <ul>
              {authorityMatrix.suggestedCascades.map((c, idx) => (
                <li key={`${c.from}-${c.to}-${idx}`}>
                  <strong>{c.from} → {c.to}:</strong> {c.guidance}
                </li>
              ))}
            </ul>
          </div>
        )}

        {authorityMatrix.isUnindexed && (
          <div className="uoc-banner uoc-banner--warning" role="note">
            <div>
              <strong>Unindexed Region Notice:</strong> State, district, and municipal portals for this selection are not indexed here. Only Central baseline authorities are verified. Always check your electricity/water bill or district NIC portal before submitting complaints.
            </div>
          </div>
        )}
      </div>

      <div className="uoc-card">
        <h2>Step 3 — Responsible Authorities by Governance Tier</h2>
        <p style={{ margin: '0 0 0.75rem', fontSize: '0.9rem' }}>
          Central, State, District, and Local-Body responsibilities are intentionally separated below with inline source freshness and rule versions.
        </p>

        {authorityMatrix.tiers.map((tier) => (
          <div key={tier.id} className="uoc-card" style={{ marginTop: '0.7rem' }}>
            <div className="uoc-badge-row">
              <TierBadge tierId={tier.id} />
              <h3 style={{ margin: 0 }}>{tier.label}</h3>
              {tier.hasDataWarnings && (
                <QualityBadge status="outdated" label="Contains source warnings" />
              )}
            </div>
            <p style={{ margin: '0.25rem 0 0.5rem', fontSize: '0.88rem' }}>
              {tier.ruleSummary}
            </p>

            {tier.authorities.length === 0 ? (
              <p style={{ fontSize: '0.86rem', fontStyle: 'italic' }}>
                No specific source indexed for this utility combination at the {tier.shortLabel} tier.
              </p>
            ) : (
              tier.authorities.map((auth) => (
                <div key={auth.id} style={{ marginTop: '0.5rem' }}>
                  <p style={{ margin: '0 0 0.2rem', fontSize: '0.87rem' }}>
                    <strong>Scope:</strong> {auth.scopeNote}
                  </p>
                  <ProvenanceBlock source={auth} freshness={auth.freshness} />
                </div>
              ))
            )}
          </div>
        ))}

        <div className="uoc-btn-row">
          <button type="button" className="uoc-btn" onClick={onProceedToDocs}>
            Continue to Document Preparation &amp; Summary
          </button>
        </div>
      </div>
    </section>
  );
}

export function DocumentPrepPanel({
  stateId,
  selectedUtilities,
  isEmergency,
  checkedDocs,
  onToggleDoc,
  draft,
  onDraftChange,
}) {
  const [copyFeedback, setCopyFeedback] = useState('');
  const checklist = buildDocumentChecklist({
    selectedUtilities,
    hasHazard: isEmergency,
    isMultiDepartment: selectedUtilities.length > 1,
  });
  const validation = validateIncidentDraft(draft);
  const summary = buildRedactedIncidentSummary({
    stateId,
    selectedUtilities,
    isEmergency,
    draft,
    checkedDocs,
  });

  const handleCopy = async () => {
    setCopyFeedback('');
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      setCopyFeedback('Clipboard unavailable in this browser. Select the summary box below to copy manually.');
      return;
    }
    try {
      await navigator.clipboard.writeText(summary.text);
      setCopyFeedback('Privacy-safe summary copied to clipboard.');
    } catch {
      setCopyFeedback('Could not copy automatically. Select the text below to copy manually.');
    }
  };

  const handleDownload = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const blob = new Blob([summary.text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `utility-outage-brief-${stateId.toLowerCase()}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setCopyFeedback('Downloaded local text brief (nothing was sent to any server).');
  };

  return (
    <section
      id="panel-documents"
      role="tabpanel"
      aria-labelledby="tab-documents"
      className="uoc-panel"
    >
      <div className="uoc-card">
        <h2>Document &amp; Evidence Preparation Checklist</h2>
        <p style={{ margin: '0 0 0.5rem', fontSize: '0.9rem' }}>
          Prepare these items privately before logging complaints directly on each department&apos;s official portal. Zero file uploads happen in Civic Help Setu.
        </p>

        <ul className="uoc-checklist">
          {checklist.map((item) => {
            const isChecked = Boolean(checkedDocs[item.id]);
            return (
              <li key={item.id}>
                <input
                  id={`doc-check-${item.id}`}
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleDoc(item.id)}
                />
                <label htmlFor={`doc-check-${item.id}`} style={{ cursor: 'pointer', flex: 1 }}>
                  <span>{item.label}</span>
                  <div className="uoc-badge-row">
                    <span className="uoc-badge uoc-badge--synthetic">{item.priority}</span>
                    {item.keepPrivate && (
                      <span className="uoc-badge uoc-badge--incomplete">Keep on official portal only</span>
                    )}
                  </div>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="uoc-card">
        <h2>Privacy-Safe Multi-Department Summary Builder</h2>
        <p style={{ margin: '0 0 0.7rem', fontSize: '0.88rem' }}>
          Do NOT enter Aadhaar, PAN, phone numbers, email addresses, OTPs, passwords, UPI handles, consumer/meter IDs, or exact house numbers. Detected identifiers are flagged and automatically redacted in the preview below.
        </p>

        <div className="uoc-grid-2">
          <div className="uoc-field">
            <label htmlFor="uoc-draft-corridor">Area / Ward / Corridor Landmark</label>
            <input
              id="uoc-draft-corridor"
              type="text"
              value={draft.corridor}
              placeholder="e.g. Ward 14 main arterial road near water tank"
              aria-invalid={Boolean(validation.errors.corridor)}
              onChange={(e) => onDraftChange('corridor', e.target.value)}
            />
            {validation.errors.corridor && (
              <p className="uoc-field__error" role="alert">{validation.errors.corridor}</p>
            )}
          </div>

          <div className="uoc-field">
            <label htmlFor="uoc-draft-since">Observed Since (date &amp; approximate time)</label>
            <input
              id="uoc-draft-since"
              type="text"
              value={draft.observedSince}
              placeholder="e.g. 2026-12-28 06:30 IST"
              onChange={(e) => onDraftChange('observedSince', e.target.value)}
            />
          </div>
        </div>

        <div className="uoc-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="uoc-draft-notes">Non-Personal Incident Notes (optional)</label>
          <textarea
            id="uoc-draft-notes"
            rows={3}
            value={draft.notes}
            placeholder="Describe visible impact or conflicting department notices (no personal data)."
            aria-invalid={Boolean(validation.errors.notes)}
            onChange={(e) => onDraftChange('notes', e.target.value)}
          />
          {validation.errors.notes && (
            <p className="uoc-field__error" role="alert">{validation.errors.notes}</p>
          )}
        </div>

        {validation.piiFindings.length > 0 && (
          <div className="uoc-banner uoc-banner--emergency" role="alert">
            <div>
              <strong>Sensitive data detected:</strong> {validation.piiFindings.join(', ')}. These values are redacted in the preview below — please remove them from the inputs.
            </div>
          </div>
        )}

        <h3 style={{ marginTop: '1rem' }}>Redacted Local Brief Preview</h3>
        <pre className="uoc-summary-pre" aria-label="Redacted multi-department incident summary">{summary.text}</pre>

        <div className="uoc-btn-row">
          <button type="button" className="uoc-btn" onClick={handleCopy}>
            Copy Redacted Summary
          </button>
          <button type="button" className="uoc-btn uoc-btn--secondary" onClick={handleDownload}>
            Download .txt Brief
          </button>
          {copyFeedback && (
            <span role="status" aria-live="polite" style={{ fontSize: '0.86rem', fontWeight: 600 }}>
              {copyFeedback}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

export function StagesAndStatusPanel() {
  return (
    <section
      id="panel-stages"
      role="tabpanel"
      aria-labelledby="tab-stages"
      className="uoc-panel"
    >
      <div className="uoc-card">
        <h2>End-to-End Multi-Department Resolution Stages</h2>
        {PROCESS_STAGES.map((stage) => (
          <div key={stage.id} className="uoc-incident-item">
            <h3>Stage {stage.step}: {stage.title}</h3>
            <p style={{ margin: '0.2rem 0' }}>{stage.summary}</p>
            <p style={{ margin: '0.2rem 0', fontSize: '0.86rem', color: 'var(--text-secondary, #475569)' }}>
              <strong>Key boundary:</strong> {stage.ownerNote}
            </p>
            <div className="uoc-badge-row">
              {stage.outputs.map((out) => (
                <span key={out} className="uoc-badge uoc-badge--synthetic">{out}</span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="uoc-card">
        <h2>Status &amp; Data-Quality Label Explanations</h2>
        <div className="uoc-table-wrap">
          <table className="uoc-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>What It Means</th>
                <th>Safe Next Action</th>
              </tr>
            </thead>
            <tbody>
              {STATUS_EXPLANATIONS.map((s) => (
                <tr key={s.code}>
                  <td><QualityBadge status={s.code} label={s.label} /></td>
                  <td>{s.meaning}</td>
                  <td>{s.nextAction}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="uoc-card">
        <h2>Safe Escalation Ladder</h2>
        {ESCALATION_LADDER.map((tier) => (
          <div key={tier.level} className="uoc-incident-item">
            <h3>{tier.level}</h3>
            <p style={{ margin: '0.15rem 0' }}><strong>Who:</strong> {tier.who}</p>
            <p style={{ margin: '0.15rem 0' }}><strong>When:</strong> {tier.when}</p>
            <p style={{ margin: '0.15rem 0', fontSize: '0.86rem' }}><strong>Tip:</strong> {tier.tip}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function SourcesAndHealthPanel({ dataHealth }) {
  return (
    <section
      id="panel-sources"
      role="tabpanel"
      aria-labelledby="tab-sources"
      className="uoc-panel"
    >
      <div className="uoc-card">
        <h2>Source Freshness &amp; Maintenance Ledger</h2>
        <p style={{ margin: '0 0 0.7rem', fontSize: '0.9rem' }}>
          Freshness threshold: <strong>{GUIDE_META.maxSourceAgeDays} days</strong> (evaluated relative to {GUIDE_META.referenceDateIso.slice(0, 10)}). Outdated, incomplete, and unavailable entries remain visible rather than hidden.
        </p>

        <div className="uoc-kpi-grid">
          <div className="uoc-kpi-card">
            <div className="uoc-kpi-card__value">{dataHealth.sources.current}</div>
            <div className="uoc-kpi-card__label">Current Sources</div>
          </div>
          <div className="uoc-kpi-card">
            <div className="uoc-kpi-card__value">{dataHealth.sources.outdated}</div>
            <div className="uoc-kpi-card__label">Outdated (&gt;90d)</div>
          </div>
          <div className="uoc-kpi-card">
            <div className="uoc-kpi-card__value">{dataHealth.sources.incomplete}</div>
            <div className="uoc-kpi-card__label">Incomplete Records</div>
          </div>
          <div className="uoc-kpi-card">
            <div className="uoc-kpi-card__value">{dataHealth.sources.unavailable}</div>
            <div className="uoc-kpi-card__label">Unavailable Feeds</div>
          </div>
        </div>

        <div className="uoc-table-wrap">
          <table className="uoc-table">
            <thead>
              <tr>
                <th>Authority</th>
                <th>Tier</th>
                <th>Geography</th>
                <th>Rule Version</th>
                <th>Last Verified</th>
                <th>Freshness</th>
                <th>Official URL</th>
              </tr>
            </thead>
            <tbody>
              {OFFICIAL_SOURCES.map((src) => {
                const f = evaluateSourceFreshness(src);
                const safeUrl = safeExternalUrl(src.sourceUrl);
                return (
                  <tr key={src.id}>
                    <td>
                      <strong>{src.authority}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #475569)' }}>
                        {src.verificationNotes}
                      </div>
                    </td>
                    <td><TierBadge tierId={src.tier} /></td>
                    <td>{src.geography}</td>
                    <td><code>{src.ruleVersion}</code></td>
                    <td>{src.lastVerifiedDate || 'Missing'}</td>
                    <td><QualityBadge status={f.status} label={f.label} /></td>
                    <td>
                      {safeUrl ? (
                        <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                          {safeUrl}
                        </a>
                      ) : (
                        <span>Not available</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function CorrectionReportPanel({ localCorrections, onAddCorrection }) {
  const [sourceId, setSourceId] = useState(OFFICIAL_SOURCES[0].id);
  const [issueType, setIssueType] = useState('outdated');
  const [suggestedUrl, setSuggestedUrl] = useState('');
  const [details, setDetails] = useState('');
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setFeedback('');
    const result = buildCorrectionReport({ sourceId, issueType, suggestedUrl, details });
    if (!result.ok) {
      setErrors(result.validation.errors);
      return;
    }
    setErrors({});
    onAddCorrection(result.record);
    setSuggestedUrl('');
    setDetails('');
    setFeedback('Correction draft saved locally. Nothing was transmitted externally — download JSON to attach to an issue or PR.');
  };

  const handleExportJson = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const blob = new Blob([JSON.stringify(localCorrections, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'utility-outage-source-corrections.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="panel-correction"
      role="tabpanel"
      aria-labelledby="tab-correction"
      className="uoc-panel"
    >
      <div className="uoc-card">
        <h2>Report Outdated, Broken, or Conflicting Source Data</h2>
        <p style={{ margin: '0 0 0.75rem', fontSize: '0.9rem' }}>
          This form validates locally and stores drafts ONLY if you enable local saving (zero network upload). Do not include personal contact details.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="uoc-grid-2">
            <div className="uoc-field">
              <label htmlFor="uoc-cor-source">Source Record</label>
              <select
                id="uoc-cor-source"
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
              >
                {OFFICIAL_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>{s.authority} ({s.ruleVersion})</option>
                ))}
              </select>
              {errors.sourceId && <p className="uoc-field__error" role="alert">{errors.sourceId}</p>}
            </div>

            <div className="uoc-field">
              <label htmlFor="uoc-cor-type">Issue Type</label>
              <select
                id="uoc-cor-type"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              >
                <option value="outdated">Outdated date / superseded rule version</option>
                <option value="broken_link">Broken or redirected official link</option>
                <option value="wrong_authority">Incorrect authority or tier mapping</option>
                <option value="conflicting_rule">Conflicting department notice</option>
                <option value="missing_jurisdiction">Missing state / district entry</option>
              </select>
              {errors.issueType && <p className="uoc-field__error" role="alert">{errors.issueType}</p>}
            </div>
          </div>

          <div className="uoc-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="uoc-cor-url">Suggested Official HTTPS URL (optional)</label>
            <input
              id="uoc-cor-url"
              type="url"
              value={suggestedUrl}
              placeholder="https://example.gov.in/outage-notice"
              aria-invalid={Boolean(errors.suggestedUrl)}
              onChange={(e) => setSuggestedUrl(e.target.value)}
            />
            {errors.suggestedUrl && <p className="uoc-field__error" role="alert">{errors.suggestedUrl}</p>}
          </div>

          <div className="uoc-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="uoc-cor-details">What Needs Correction? (min 15 chars, no personal data)</label>
            <textarea
              id="uoc-cor-details"
              rows={3}
              value={details}
              placeholder="State which circular, helpline, or authority mapping changed."
              aria-invalid={Boolean(errors.details)}
              onChange={(e) => setDetails(e.target.value)}
            />
            {errors.details && <p className="uoc-field__error" role="alert">{errors.details}</p>}
          </div>

          <div className="uoc-btn-row">
            <button type="submit" className="uoc-btn">Validate &amp; Stage Local Correction</button>
            {localCorrections.length > 0 && (
              <button type="button" className="uoc-btn uoc-btn--secondary" onClick={handleExportJson}>
                Download Staged Corrections ({localCorrections.length})
              </button>
            )}
          </div>
          {feedback && (
            <p role="status" aria-live="polite" style={{ marginTop: '0.5rem', fontWeight: 600 }}>
              {feedback}
            </p>
          )}
        </form>

        {localCorrections.length > 0 && (
          <div style={{ marginTop: '1rem' }}>
            <h3>Staged Local Correction Drafts</h3>
            {localCorrections.map((c) => (
              <div key={c.id} className="uoc-incident-item">
                <div className="uoc-badge-row">
                  <strong>{c.sourceId}</strong>
                  <span className="uoc-badge uoc-badge--incomplete">{c.issueType}</span>
                  <span className="uoc-badge uoc-badge--synthetic">Local draft only</span>
                </div>
                <p style={{ margin: '0.2rem 0' }}>{c.details}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section
      id="panel-glossary"
      role="tabpanel"
      aria-labelledby="tab-glossary"
      className="uoc-panel"
    >
      <div className="uoc-card">
        <h2>Plain-Language Civic Utility Glossary</h2>
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="uoc-incident-item">
            <h3>{item.term}</h3>
            <p style={{ margin: '0.15rem 0' }}>{item.definition}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
