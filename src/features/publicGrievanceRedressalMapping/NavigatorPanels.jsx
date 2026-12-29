/**
 * @file NavigatorPanels.jsx
 * @description Citizen-facing accessible panels for route & escalation results,
 * evidence checklists, local follow-up logs, source freshness registry, and
 * glossary (#7307).
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  buildPrivacySafeComplaintDraft,
  evaluateSourceFreshness,
  exportFollowUpsToCsv,
} from './engine.js';
import { detectSensitiveData, redactCivicText, safeShareableHttpsUrl } from './privacy.js';
import { FOLLOWUP_STAGES, validateFollowUpEntry } from './schema.js';
import {
  FOLLOWUP_STAGE_LABELS,
  GLOSSARY_TERMS,
  STATUS_LABELS,
} from './translations.js';

export function StatusBadge({ status }) {
  const meta = STATUS_LABELS[status] || STATUS_LABELS.unavailable;
  return (
    <span className={`pgrem-badge pgrem-badge--${meta.tone}`}>
      <span aria-hidden="true">{meta.symbol}</span>
      <span>{meta.label}</span>
    </span>
  );
}

export function RouteResultPanel({ routeResult, intake, onJumpToChecklist }) {
  const [draftCopied, setDraftCopied] = useState(false);

  if (!routeResult || routeResult.status === 'invalid_input') {
    return (
      <EmptyState
        title="No route computed yet"
        message="Choose your state, locality type, and complaint category in the Navigator tab to compute a jurisdiction-aware routing plan."
      />
    );
  }

  const draftText = buildPrivacySafeComplaintDraft(intake, routeResult);

  const handleCopyDraft = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(draftText);
        setDraftCopied(true);
      }
    } catch {
      setDraftCopied(false);
    }
  };

  if (routeResult.status === 'emergency_redirect') {
    return (
      <section className="pgrem-panel" aria-labelledby="route-heading">
        <h2 id="route-heading">Immediate Emergency Triage — Do Not Use Routine Portals</h2>
        <div className="pgrem-alert pgrem-alert--error" role="alert">
          <p>{routeResult.explanation}</p>
        </div>
        <div className="pgrem-btn-row">
          {routeResult.emergencyContacts.map((c) => (
            <a key={c.number} className="pgrem-btn pgrem-btn--danger" href={`tel:${c.number}`}>
              Call {c.number} — {c.label}
            </a>
          ))}
        </div>
        {routeResult.warnings?.map((w) => (
          <p key={w} className="pgrem-hint">{w}</p>
        ))}
      </section>
    );
  }

  if (routeResult.status === 'unsupported') {
    return (
      <section className="pgrem-panel" aria-labelledby="route-heading">
        <h2 id="route-heading">Unsupported Routing Prevented</h2>
        <StatusBadge status="unavailable" />
        <div className="pgrem-alert pgrem-alert--warning" role="status">
          <p>{routeResult.explanation}</p>
        </div>
        {routeResult.safeAlternative && (
          <div className="pgrem-kv-item">
            <h3>Recommended Next Step</h3>
            <p><strong>{routeResult.safeAlternative.title}</strong></p>
            <p>{routeResult.safeAlternative.description}</p>
            {routeResult.safeAlternative.url && (
              <a
                className="pgrem-btn pgrem-btn--primary"
                href={routeResult.safeAlternative.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open Official Referral Portal
              </a>
            )}
            {routeResult.safeAlternative.source?.lastVerifiedDate && (
              <p className="pgrem-hint">
                Jurisdiction: {routeResult.safeAlternative.source.jurisdiction} | Last verified:{' '}
                {routeResult.safeAlternative.source.lastVerifiedDate}
              </p>
            )}
          </div>
        )}
      </section>
    );
  }

  if (routeResult.status === 'blocked_conflicting' || routeResult.status === 'blocked_expired') {
    const isConflict = routeResult.status === 'blocked_conflicting';
    return (
      <section className="pgrem-panel" aria-labelledby="route-heading">
        <h2 id="route-heading">
          {isConflict
            ? 'Routing Blocked — Conflicting Jurisdiction Mandate'
            : 'Routing Blocked — Expired / Superseded Rule'}
        </h2>
        <StatusBadge status={isConflict ? 'conflicting' : 'expired'} />
        <div className="pgrem-alert pgrem-alert--warning" role="alert">
          <p>{routeResult.explanation}</p>
        </div>
        <dl className="pgrem-kv-list">
          <div className="pgrem-kv-item">
            <dt>Rule Version</dt>
            <dd>v{routeResult.rule?.version || routeResult.activeVersion}</dd>
          </div>
          <div className="pgrem-kv-item">
            <dt>Jurisdiction</dt>
            <dd>{routeResult.rule?.jurisdiction}</dd>
          </div>
          <div className="pgrem-kv-item">
            <dt>Last Verified</dt>
            <dd>{routeResult.rule?.lastVerifiedDate || 'Not recorded'}</dd>
          </div>
        </dl>

        {isConflict && routeResult.conflictCandidates?.length > 0 && (
          <div>
            <h3>Candidate Authorities (Verify Asset Ownership First)</h3>
            <ul>
              {routeResult.conflictCandidates.map((c) => (
                <li key={c.authority}>
                  <strong>{c.authority}</strong>: {c.scope}{' '}
                  {c.sourceUrl && (
                    <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer">
                      (Official source, verified {c.lastVerifiedDate || 'unverified'})
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {routeResult.escalationSteps?.length > 0 && (
          <div>
            <h3>Safe Resolution & Coordination Channels</h3>
            <ol className="pgrem-escalation-list">
              {routeResult.escalationSteps.map((step) => (
                <li key={step.level} className="pgrem-escalation-card">
                  <strong>Level {step.level}: {step.role}</strong>
                  <p>{step.channel}</p>
                  <p className="pgrem-hint">Trigger: {step.trigger}</p>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="pgrem-panel" aria-labelledby="route-heading">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
        <h2 id="route-heading" style={{ margin: 0 }}>Matched Department & Escalation Plan</h2>
        <StatusBadge status={routeResult.freshness?.effectiveStatus || 'verified'} />
      </div>
      <p style={{ marginTop: '0.6rem' }}>{routeResult.explanation}</p>

      {routeResult.warnings?.length > 0 && (
        <div className="pgrem-alert pgrem-alert--warning" role="status">
          <strong>Transparency notices</strong>
          <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
            {routeResult.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <dl className="pgrem-kv-list">
        <div className="pgrem-kv-item">
          <dt>Department</dt>
          <dd>{routeResult.rule?.department}</dd>
        </div>
        <div className="pgrem-kv-item">
          <dt>Local Authority</dt>
          <dd>{routeResult.rule?.localAuthority}</dd>
        </div>
        <div className="pgrem-kv-item">
          <dt>Jurisdiction</dt>
          <dd>{routeResult.rule?.jurisdiction}</dd>
        </div>
        <div className="pgrem-kv-item">
          <dt>Rule Version & Last Verified</dt>
          <dd>
            v{routeResult.rule?.version || routeResult.activeVersion} •{' '}
            {routeResult.rule?.lastVerifiedDate || 'Unverified'}
          </dd>
        </div>
        <div className="pgrem-kv-item">
          <dt>Fee Status</dt>
          <dd>{routeResult.rule?.feeInfo || 'Not verified — check official portal'}</dd>
        </div>
        <div className="pgrem-kv-item">
          <dt>Published Deadline / SLA</dt>
          <dd>{routeResult.rule?.deadlineInfo || 'Not verified — check official portal'}</dd>
        </div>
      </dl>

      <div className="pgrem-alert pgrem-alert--info">
        <strong>Eligibility & scope note:</strong> {routeResult.rule?.eligibilityNote}
      </div>

      <div className="pgrem-btn-row">
        {routeResult.portalUrl ? (
          <a
            className="pgrem-btn pgrem-btn--primary"
            href={routeResult.portalUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open Official Portal ({new URL(routeResult.portalUrl).hostname})
          </a>
        ) : (
          <span className="pgrem-hint">Official HTTPS portal link is unavailable for this entry.</span>
        )}
        <button type="button" className="pgrem-btn" onClick={onJumpToChecklist}>
          Prepare Evidence & Follow-Up
        </button>
      </div>

      {routeResult.matchedCriteria?.length > 0 && (
        <>
          <h3>Why This Route Matched (Deterministic Rules)</h3>
          <ul>
            {routeResult.matchedCriteria.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}

      <h3>Multi-Tier Escalation Ladder</h3>
      <ol className="pgrem-escalation-list">
        {(routeResult.escalationSteps || []).map((step) => (
          <li
            key={step.level}
            className={`pgrem-escalation-card${step.isRecommended ? ' pgrem-escalation-card--active' : ''}`}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <strong>Level {step.level}: {step.role}</strong>
              {step.isRecommended && (
                <span className="pgrem-badge pgrem-badge--verified">Recommended starting tier</span>
              )}
            </div>
            <p style={{ margin: '0.35rem 0' }}>Channel: {step.channel}</p>
            <p className="pgrem-hint">Escalation trigger: {step.trigger}</p>
            {step.sourceUrl && (
              <p className="pgrem-hint">
                Source:{' '}
                <a href={step.sourceUrl} target="_blank" rel="noopener noreferrer">
                  {step.sourceTitle}
                </a>{' '}
                (verified {step.lastVerifiedDate || 'not recorded'})
              </p>
            )}
          </li>
        ))}
      </ol>

      <h3>Privacy-Safe Offline Preparation Draft</h3>
      <pre className="pgrem-code-box" aria-label="Offline complaint preparation draft">
        {draftText}
      </pre>
      <div className="pgrem-btn-row">
        <button type="button" className="pgrem-btn" onClick={handleCopyDraft}>
          {draftCopied ? 'Draft Copied' : 'Copy Redacted Draft'}
        </button>
      </div>
    </section>
  );
}

export function ChecklistAndFollowUpPanel({
  routeResult,
  checkedChecklistIds,
  onToggleChecklist,
  followUpEntries,
  onAddFollowUp,
  onDeleteFollowUp,
  referenceDate,
}) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(referenceDate);
  const [stage, setStage] = useState('preparing');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('');
  const [csvPreview, setCsvPreview] = useState('');

  const checklist = routeResult?.checklist || [];
  const sensitiveInNote = detectSensitiveData(`${title} ${note}`);

  const handleSubmit = (e) => {
    e.preventDefault();
    const candidate = {
      title: redactCivicText(title, { max: 120, multiline: false }),
      date,
      stage,
      department: routeResult?.rule?.department || 'Unassigned / Verify',
      note: redactCivicText(note, { max: 500, multiline: true }),
    };
    const res = validateFollowUpEntry(candidate);
    if (!res.valid) {
      setErrors(res.errors);
      setFeedback('');
      return;
    }
    setErrors({});
    onAddFollowUp({
      ...candidate,
      id: `fu-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    });
    setTitle('');
    setNote('');
    setFeedback(
      sensitiveInNote.length > 0
        ? `Follow-up saved locally with sensitive patterns redacted (${sensitiveInNote.join(', ')}).`
        : 'Follow-up saved locally in your browser.',
    );
  };

  return (
    <section className="pgrem-panel" aria-labelledby="checklist-heading">
      <h2 id="checklist-heading">Document / Evidence Checklist & Local Follow-Up Log</h2>
      <p className="pgrem-hint">
        Everything stays in your browser only. Do not enter Aadhaar, PAN, phone numbers, email addresses,
        bank account details, or complaint reference IDs — inputs are automatically redacted.
      </p>

      <h3>Preparation Checklist</h3>
      {checklist.length === 0 ? (
        <EmptyState
          compact
          title="No checklist items for this selection"
          message="Select a complaint category in the Navigator tab to load tailored evidence preparation steps."
        />
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: '0.5rem 0 1.25rem' }}>
          {checklist.map((item, idx) => {
            const id = `${routeResult?.category?.id || 'gen'}-item-${idx}`;
            const checked = checkedChecklistIds.includes(id);
            return (
              <li key={id}>
                <label className="pgrem-checkbox-row">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleChecklist(id)}
                  />
                  <span>{item}</span>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <h3>Add Follow-Up Entry (Off-Platform Record)</h3>
      {sensitiveInNote.length > 0 && (
        <div className="pgrem-alert pgrem-alert--warning" role="status">
          Privacy guard detected potential {sensitiveInNote.join(', ')}. It will be redacted before saving.
        </div>
      )}
      {feedback && (
        <div className="pgrem-alert pgrem-alert--success" role="status">
          {feedback}
        </div>
      )}
      <form onSubmit={handleSubmit} noValidate>
        <div className="pgrem-grid">
          <div className="pgrem-field">
            <label htmlFor="fu-title">Follow-up milestone title *</label>
            <input
              id="fu-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Submitted complaint on state portal"
              aria-invalid={Boolean(errors.title)}
            />
            {errors.title && <p className="pgrem-error-text">{errors.title}</p>}
          </div>
          <div className="pgrem-field">
            <label htmlFor="fu-date">Date (YYYY-MM-DD) *</label>
            <input
              id="fu-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={Boolean(errors.date)}
            />
            {errors.date && <p className="pgrem-error-text">{errors.date}</p>}
          </div>
          <div className="pgrem-field">
            <label htmlFor="fu-stage">Stage *</label>
            <select
              id="fu-stage"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              aria-invalid={Boolean(errors.stage)}
            >
              {FOLLOWUP_STAGES.map((st) => (
                <option key={st} value={st}>
                  {FOLLOWUP_STAGE_LABELS[st]}
                </option>
              ))}
            </select>
            {errors.stage && <p className="pgrem-error-text">{errors.stage}</p>}
          </div>
        </div>
        <div className="pgrem-field">
          <label htmlFor="fu-note">Short non-personal note</label>
          <textarea
            id="fu-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Record summary of action taken without personal IDs or phone numbers."
          />
        </div>
        <div className="pgrem-btn-row">
          <button type="submit" className="pgrem-btn pgrem-btn--primary">
            Save Follow-Up Entry
          </button>
          {followUpEntries.length > 0 && (
            <button
              type="button"
              className="pgrem-btn"
              onClick={() => setCsvPreview(exportFollowUpsToCsv(followUpEntries))}
            >
              Preview Safe CSV Export
            </button>
          )}
        </div>
      </form>

      {csvPreview && (
        <div style={{ marginTop: '0.85rem' }}>
          <pre className="pgrem-code-box" aria-label="Sanitized CSV export preview">{csvPreview}</pre>
        </div>
      )}

      <h3>Saved Follow-Up History ({followUpEntries.length})</h3>
      {followUpEntries.length === 0 ? (
        <EmptyState
          compact
          title="No follow-up entries yet"
          message="Add milestones above to track your off-platform complaint progress privately."
        />
      ) : (
        <div className="pgrem-table-wrap">
          <table className="pgrem-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Title</th>
                <th>Stage</th>
                <th>Department</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {followUpEntries.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.date}</td>
                  <td>
                    <strong>{entry.title}</strong>
                    {entry.note && <div className="pgrem-hint">{entry.note}</div>}
                  </td>
                  <td>{FOLLOWUP_STAGE_LABELS[entry.stage] || entry.stage}</td>
                  <td>{entry.department}</td>
                  <td>
                    <button
                      type="button"
                      className="pgrem-btn"
                      onClick={() => onDeleteFollowUp(entry.id)}
                      aria-label={`Remove follow-up ${entry.title}`}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function SourcesRegistryPanel({ sources, rules, referenceDate, activeVersion }) {
  const [filterStatus, setFilterStatus] = useState('all');

  const enrichedSources = sources.map((s) => ({
    ...s,
    freshness: evaluateSourceFreshness(s, referenceDate),
  }));
  const filtered =
    filterStatus === 'all'
      ? enrichedSources
      : enrichedSources.filter((s) => s.freshness.effectiveStatus === filterStatus);

  return (
    <section className="pgrem-panel" aria-labelledby="sources-heading">
      <h2 id="sources-heading">Official Sources & Rule Freshness Registry (v{activeVersion})</h2>
      <p className="pgrem-hint">
        Showing {filtered.length} of {enrichedSources.length} source records evaluated against{' '}
        {referenceDate}. Entries older than 180 days are flagged stale automatically. Active rule
        count: {rules.length}.
      </p>

      <div className="pgrem-field" style={{ maxWidth: 280 }}>
        <label htmlFor="source-status-filter">Filter by verification status</label>
        <select
          id="source-status-filter"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="verified">Verified</option>
          <option value="stale">Stale (&gt;180 days)</option>
          <option value="conflicting">Conflicting</option>
          <option value="expired">Expired</option>
          <option value="unavailable">Unavailable</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          compact
          title="No sources match this filter"
          message="Change the verification status filter to view other official references."
          actionLabel="Show All Sources"
          onAction={() => setFilterStatus('all')}
        />
      ) : (
        <div className="pgrem-table-wrap">
          <table className="pgrem-table">
            <thead>
              <tr>
                <th>Source & Kind</th>
                <th>Jurisdiction</th>
                <th>Status</th>
                <th>Last Verified</th>
                <th>Official Link</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const safeUrl = safeShareableHttpsUrl(s.url);
                return (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.title}</strong>
                      <div className="pgrem-hint">{s.notes}</div>
                      {s.dataKind === 'illustrative_edge_case' && (
                        <div className="pgrem-hint"><em>Illustrative edge-case record</em></div>
                      )}
                    </td>
                    <td>{s.jurisdiction}</td>
                    <td>
                      <StatusBadge status={s.freshness.effectiveStatus} />
                    </td>
                    <td>{s.lastVerifiedDate || 'Not recorded'}</td>
                    <td>
                      {safeUrl ? (
                        <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                          {new URL(safeUrl).hostname}
                        </a>
                      ) : (
                        <span className="pgrem-hint">Unavailable</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="pgrem-panel" aria-labelledby="glossary-heading">
      <h2 id="glossary-heading">Glossary, Assumptions & Update Guide</h2>
      <dl className="pgrem-kv-list">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="pgrem-kv-item">
            <dt>{item.term} — {item.full}</dt>
            <dd style={{ fontWeight: 400 }}>{item.definition}</dd>
          </div>
        ))}
      </dl>
      <div className="pgrem-alert pgrem-alert--info">
        <strong>Core Safeguards</strong>
        <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
          <li>Independent informational platform — no government affiliation or live status API.</li>
          <li>Fees and SLAs are explicitly marked <em>Not verified</em> unless backed by an official source.</li>
          <li>Unsupported categories, unmapped areas, conflicts, and expired rules block silent auto-routing.</li>
          <li>Maintainers review mappings every 180 days using semantic versions and change logs.</li>
        </ul>
      </div>
    </section>
  );
}
