import { useMemo, useState } from 'react';
import {
  AMBIGUITY_ALLOWED_TRANSITIONS,
  AMBIGUITY_CATEGORIES,
  AMBIGUITY_SEVERITIES,
  AMBIGUITY_STATES,
  AUTHORITY_RELATIONSHIPS,
  AUTHORITY_TIERS,
  CORRECTION_ISSUE_TYPES,
  GLOSSARY_TERMS,
  JURISDICTION_PROFILES,
  USER_ROLES,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  filterOfficialSources,
  getCombinedVersionHistory,
  getRoleById,
} from './engine.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

export function StatusBadge({ status, label }) {
  const normalized = String(status || 'neutral').toLowerCase();
  const text = label || `[${normalized.toUpperCase()}]`;
  return (
    <span className={`wsn-badge wsn-badge--${normalized}`}>
      {text}
    </span>
  );
}

export function ProvenanceBox({ sources = [], referenceDate }) {
  if (!Array.isArray(sources) || sources.length === 0) return null;
  return (
    <div className="wsn-provenance" aria-label="Official source provenance">
      <strong>Official Source Provenance</strong>
      {sources.map((src) => (
        <div key={src.id} style={{ marginTop: '0.45rem' }}>
          <div className="wsn-badge-row">
            <StatusBadge status={src.freshness?.status} label={src.freshness?.badge} />
            {src.dataKind === 'illustrative_demo' && (
              <StatusBadge status="demo" label="[DEMO]" />
            )}
            <span>{src.title}</span>
          </div>
          <ul className="wsn-meta-list">
            <li>Authority: {src.authority}</li>
            <li>Verified: {src.lastVerifiedAt}</li>
            <li>Rule: {src.ruleVersion}</li>
            {src.freshness?.ageDays !== null && src.freshness?.ageDays !== undefined && (
              <li>Age vs {referenceDate}: {src.freshness.ageDays}d</li>
            )}
            {src.safeUrl ? (
              <li>
                <a
                  href={src.safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="wsn-link"
                >
                  Open Official Portal
                </a>
              </li>
            ) : (
              <li>[LINK BLOCKED — non-HTTPS or invalid]</li>
            )}
          </ul>
          {src.freshness?.warning && (
            <p className="wsn-alert wsn-alert--warn" style={{ marginBottom: 0 }}>
              {src.freshness.warning}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

export function ConfidentialityMatrixPanel({ overview, referenceDate }) {
  return (
    <section aria-labelledby="wsn-conf-heading">
      <div className="wsn-card wsn-card--warning">
        <div className="wsn-badge-row">
          <StatusBadge status="info" label="[INFO ONLY]" />
          <StatusBadge
            status={overview.jurisdictionFreshness?.status}
            label={overview.jurisdictionFreshness?.badge}
          />
        </div>
        <h2 id="wsn-conf-heading">Confidentiality Expectations & Legal Limits</h2>
        <p>{overview.uncertaintySummary}</p>
        <p>
          <strong>Important:</strong> No web tool can guarantee absolute secrecy or prevent
          statutory disclosure. Always confirm confidentiality terms directly with the official
          body before giving identifying information.
        </p>
      </div>

      <div className="wsn-grid">
        {overview.rules.map((rule) => (
          <article
            key={rule.id}
            className={`wsn-card${rule.jurisdictionUncertainty ? ' wsn-card--warning' : ''}`}
          >
            <div className="wsn-badge-row">
              <StatusBadge
                status={rule.jurisdictionUncertainty ? 'incomplete' : 'verified'}
                label={rule.level.badge}
              />
              {rule.consentRequiredForReferral ? (
                <StatusBadge status="info" label="[CONSENT REFERRAL]" />
              ) : (
                <StatusBadge status="conflicting" label="[EMERGENCY / STATUTORY]" />
              )}
            </div>
            <h3>{rule.title}</h3>
            <p>{rule.typicalConfidentiality}</p>
            <p>
              <strong>Who may access records:</strong> {rule.whoCanAccess.join(' · ')}
            </p>
            <p>
              <strong>Identity requirement:</strong>{' '}
              {rule.identityRequirement === 'optional_call'
                ? 'Optional / anonymous option may exist (confirm track directly)'
                : rule.identityRequirement === 'none_informational'
                  ? 'No identity needed'
                  : 'Verified identity required at official channel for formal action'}
            </p>
            <div>
              <strong>Statutory exceptions & limits:</strong>
              <ul>
                {rule.statutoryExceptions.map((exc) => (
                  <li key={exc}>{exc}</li>
                ))}
              </ul>
            </div>
            <p>
              <strong>Retention & uncertainty:</strong> {rule.retentionUncertainty}
            </p>
            <p>
              <strong>Question to ask:</strong> {rule.uncertaintyNote}
            </p>
            <ProvenanceBox sources={rule.sources} referenceDate={referenceDate} />
          </article>
        ))}
      </div>
    </section>
  );
}

export function AmbiguityReviewPanel({
  activeRoleId,
  jurisdictionId,
  ambiguities = [],
  onAddAmbiguity,
  onTransitionAmbiguity,
}) {
  const activeRole = getRoleById(activeRoleId);
  const [category, setCategory] = useState(AMBIGUITY_CATEGORIES[0].id);
  const [severity, setSeverity] = useState('medium');
  const [summary, setSummary] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [notesById, setNotesById] = useState({});

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = onAddAmbiguity({ jurisdictionId, category, severity, summary });
    if (result?.ok) {
      setSummary('');
      setFeedback({
        type: 'status',
        text: 'Ambiguity flagged for advisory source review (official decision effect: none).',
      });
    } else {
      setFeedback({ type: 'error', text: result?.error || 'Could not flag ambiguity.' });
    }
  };

  const handleTransition = (entry, nextStatus) => {
    const result = onTransitionAmbiguity({
      entry,
      nextStatus,
      reviewerNote: notesById[entry.id] || '',
    });
    if (result?.ok) {
      setFeedback({
        type: 'status',
        text: `Advisory triage updated to "${nextStatus}" (official decision effect: none).`,
      });
    } else {
      setFeedback({ type: 'error', text: result?.error || 'Role guard blocked transition.' });
    }
  };

  return (
    <section aria-labelledby="wsn-ambiguity-heading">
      <div className="wsn-card">
        <div className="wsn-badge-row">
          <StatusBadge status="info" label="[ADVISORY ONLY]" />
          <StatusBadge
            status={activeRole.permissions.canResolveAmbiguityAdvisory ? 'verified' : 'neutral'}
            label={`Role: ${activeRole.shortLabel}`}
          />
        </div>
        <h2 id="wsn-ambiguity-heading">Ambiguity Flagging & Reviewer Handling</h2>
        <p>
          Flag overlapping district rules, outdated circulars, or unclear confidentiality notes.
          Do <strong>not</strong> include personal names, phone numbers, FIR/CNR references, or case stories.
          Only the <strong>Governance Reviewer (Advisory Triage)</strong> role can record triage transitions —
          and every transition has <strong>official decision effect: none</strong>.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="wsn-grid">
            <div className="wsn-field">
              <label htmlFor="wsn-amb-category">Ambiguity Category</label>
              <select
                id="wsn-amb-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {AMBIGUITY_CATEGORIES.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </div>
            <div className="wsn-field">
              <label htmlFor="wsn-amb-severity">Severity</label>
              <select
                id="wsn-amb-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
              >
                {AMBIGUITY_SEVERITIES.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="wsn-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="wsn-amb-summary">Non-identifying description of ambiguity</label>
            <textarea
              id="wsn-amb-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Example: District website lists two conflicting office hours for the Protection Officer desk."
            />
          </div>
          <div className="wsn-btn-row">
            <button type="submit" className="wsn-btn wsn-btn--primary">
              Flag Ambiguity (Advisory Only)
            </button>
          </div>
        </form>

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`wsn-alert wsn-alert--${feedback.type === 'error' ? 'error' : 'status'}`}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {ambiguities.length === 0 ? (
        <EmptyState
          compact
          title="No ambiguities flagged in this session"
          message="Flag conflicting circulars, stale office links, or confidentiality uncertainties above."
        />
      ) : (
        ambiguities.map((entry) => {
          const allowed = AMBIGUITY_ALLOWED_TRANSITIONS[entry.status] || [];
          const catLabel =
            AMBIGUITY_CATEGORIES.find((c) => c.id === entry.category)?.label || entry.category;
          const stateLabel =
            AMBIGUITY_STATES.find((s) => s.id === entry.status)?.label || entry.status;
          return (
            <article key={entry.id} className="wsn-card">
              <div className="wsn-badge-row">
                <StatusBadge status={entry.severity} label={`[${entry.severity.toUpperCase()}]`} />
                <StatusBadge status="info" label={stateLabel} />
                <StatusBadge status="neutral" label="Official Effect: none" />
              </div>
              <h3>{catLabel}</h3>
              <p>{entry.summary}</p>
              <p style={{ fontSize: '0.84rem' }}>
                Flagged by: {entry.flaggedByRole} · Jurisdiction: {entry.jurisdictionId} · Updated: {entry.updatedAt}
              </p>
              {entry.reviewerNote && (
                <p><strong>Advisory reviewer note:</strong> {entry.reviewerNote}</p>
              )}
              <div className="wsn-field" style={{ marginTop: '0.6rem' }}>
                <label htmlFor={`wsn-note-${entry.id}`}>Advisory reviewer rationale (no personal identifiers)</label>
                <input
                  id={`wsn-note-${entry.id}`}
                  type="text"
                  value={notesById[entry.id] || ''}
                  onChange={(e) => setNotesById((prev) => ({ ...prev, [entry.id]: e.target.value }))}
                  placeholder="Note official circular/directory to verify..."
                />
              </div>
              <div className="wsn-btn-row">
                {allowed.map((nextState) => (
                  <button
                    key={nextState}
                    type="button"
                    className="wsn-btn"
                    onClick={() => handleTransition(entry, nextState)}
                  >
                    Move to: {AMBIGUITY_STATES.find((s) => s.id === nextState)?.label || nextState}
                  </button>
                ))}
              </div>
            </article>
          );
        })
      )}
    </section>
  );
}

export function RolesAndAuthorityPanel({ activeRoleId }) {
  return (
    <section aria-labelledby="wsn-roles-heading">
      <div className="wsn-card">
        <h2 id="wsn-roles-heading">User Roles, Authority Boundaries & Separation of Duties</h2>
        <p>
          Civic Help Setu strictly separates informational orientation and advisory source review
          from external statutory power. <strong>No in-app role</strong> can accept legal complaints,
          grant protection orders, override mandatory reporting laws, or store protected case files.
        </p>
        <div className="wsn-table-wrap">
          <table className="wsn-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Flag Ambiguity</th>
                <th>Advisory Triage</th>
                <th>Accept Filing</th>
                <th>Official Decision</th>
                <th>Override Confidentiality</th>
                <th>Boundary</th>
              </tr>
            </thead>
            <tbody>
              {USER_ROLES.map((role) => (
                <tr key={role.id}>
                  <td>
                    <strong>{role.label}</strong>
                    {role.id === activeRoleId && (
                      <div><StatusBadge status="info" label="[ACTIVE VIEW]" /></div>
                    )}
                  </td>
                  <td>{role.permissions.canFlagAmbiguity ? 'Yes' : 'No'}</td>
                  <td>{role.permissions.canResolveAmbiguityAdvisory ? 'Advisory only' : 'No'}</td>
                  <td>{role.permissions.canAcceptSubmission ? 'External Authority Only' : 'No'}</td>
                  <td>{role.permissions.canIssueOfficialDecision ? 'External Authority Only' : 'No'}</td>
                  <td>No (Law-governed)</td>
                  <td>{role.authorityBoundary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="wsn-card">
        <h3>Typed Authority Relationships</h3>
        <div className="wsn-grid">
          {AUTHORITY_RELATIONSHIPS.map((rel) => (
            <article key={rel.id} className="wsn-stage-item">
              <div className="wsn-badge-row">
                <StatusBadge status="info" label={rel.relationshipType} />
                <StatusBadge status="neutral" label={`Effect: ${rel.officialDecisionEffect}`} />
              </div>
              <p><strong>{rel.fromRoleId} → {rel.toRoleId}</strong></p>
              <p>{rel.summary}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function VersionHistoryPanel({ localRevisions = [] }) {
  const { catalogVersions, localRevisions: revisions } = getCombinedVersionHistory(localRevisions);
  return (
    <section aria-labelledby="wsn-version-heading">
      <div className="wsn-card">
        <h2 id="wsn-version-heading">Catalog Guidance Version History</h2>
        <p>Immutable release log tracking statutory source audits, ambiguity flags, and privacy reviews.</p>
        {catalogVersions.map((ver) => (
          <article key={ver.id} className="wsn-stage-item" style={{ marginBottom: '0.75rem' }}>
            <div className="wsn-badge-row">
              <StatusBadge status="verified" label={`v${ver.version}`} />
              <StatusBadge status="info" label={ver.changeType} />
              <span>Released: {ver.releasedAt}</span>
              <span>Author Role: {ver.authorRole}</span>
            </div>
            <p>{ver.summary}</p>
            <p style={{ fontSize: '0.82rem' }}>
              Jurisdictions: {ver.affectedJurisdictions.join(', ')} · Sources: {ver.officialSourceIds.join(', ')}
            </p>
          </article>
        ))}
      </div>

      <div className="wsn-card">
        <h3>Append-Only Local Session Revision Log</h3>
        {revisions.length === 0 ? (
          <EmptyState
            compact
            title="No local revisions recorded yet"
            message="Changes to jurisdiction, checklist items, or ambiguity triage append here without overwriting prior entries."
          />
        ) : (
          <ul style={{ paddingLeft: '1.1rem' }}>
            {revisions.map((rev) => (
              <li key={rev.id} style={{ marginBottom: '0.5rem' }}>
                <strong>{rev.revision}</strong> ({rev.recordedAt} · {rev.actorRole}): {rev.summary}{' '}
                <StatusBadge status="neutral" label="Effect: none" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function SourcesPanel({ referenceDate }) {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [freshness, setFreshness] = useState('all');
  const [dataKind, setDataKind] = useState('all');

  const { items, health } = useMemo(
    () => filterOfficialSources({ query, tier, freshness, dataKind, referenceDate }),
    [query, tier, freshness, dataKind, referenceDate],
  );

  return (
    <section aria-labelledby="wsn-sources-heading">
      <div className="wsn-card">
        <h2 id="wsn-sources-heading">Official Source Provenance Registry</h2>
        <div className="wsn-kpi-row">
          <div className="wsn-kpi"><div className="wsn-kpi__value">{health.total}</div><div className="wsn-kpi__label">Total Sources</div></div>
          <div className="wsn-kpi"><div className="wsn-kpi__value">{health.verified}</div><div className="wsn-kpi__label">[VERIFIED]</div></div>
          <div className="wsn-kpi"><div className="wsn-kpi__value">{health.outdated}</div><div className="wsn-kpi__label">[OUTDATED] &gt;180d</div></div>
          <div className="wsn-kpi"><div className="wsn-kpi__value">{health.conflicting}</div><div className="wsn-kpi__label">[CONFLICT]</div></div>
          <div className="wsn-kpi"><div className="wsn-kpi__value">{health.unavailable}</div><div className="wsn-kpi__label">[UNAVAILABLE]</div></div>
        </div>

        <div className="wsn-toolbar" style={{ marginBottom: 0 }}>
          <div className="wsn-field">
            <label htmlFor="wsn-src-search">Search sources</label>
            <input
              id="wsn-src-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., PoSH, PWDVA, NALSA, Delhi..."
            />
          </div>
          <div className="wsn-field">
            <label htmlFor="wsn-src-tier">Authority tier</label>
            <select id="wsn-src-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
              <option value="all">All tiers</option>
              {AUTHORITY_TIERS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
          <div className="wsn-field">
            <label htmlFor="wsn-src-fresh">Freshness state</label>
            <select id="wsn-src-fresh" value={freshness} onChange={(e) => setFreshness(e.target.value)}>
              <option value="all">All states</option>
              <option value="verified">[VERIFIED]</option>
              <option value="outdated">[OUTDATED]</option>
              <option value="conflicting">[CONFLICT]</option>
              <option value="incomplete">[INCOMPLETE]</option>
              <option value="unavailable">[UNAVAILABLE]</option>
            </select>
          </div>
          <div className="wsn-field">
            <label htmlFor="wsn-src-kind">Record kind</label>
            <select id="wsn-src-kind" value={dataKind} onChange={(e) => setDataKind(e.target.value)}>
              <option value="all">All records</option>
              <option value="official_reference">Official references</option>
              <option value="illustrative_demo">Illustrative demo fixtures</option>
            </select>
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          compact
          title="No matching official sources"
          message="Try clearing your search or broadening the freshness filter."
          actionLabel="Reset filters"
          onAction={() => { setQuery(''); setTier('all'); setFreshness('all'); setDataKind('all'); }}
        />
      ) : (
        <div className="wsn-grid">
          {items.map((src) => (
            <article key={src.id} className="wsn-card">
              <div className="wsn-badge-row">
                <StatusBadge status={src.freshness.status} label={src.freshness.badge} />
                {src.dataKind === 'illustrative_demo' && <StatusBadge status="demo" label="[DEMO]" />}
                <StatusBadge status="neutral" label={src.tier} />
              </div>
              <h3>{src.title}</h3>
              <p>{src.scopeNote}</p>
              <p style={{ fontSize: '0.84rem' }}>
                <strong>Authority:</strong> {src.authority} · <strong>Geography:</strong> {src.geography} · <strong>Verified:</strong> {src.lastVerifiedAt}
              </p>
              {src.freshness.warning && (
                <p className="wsn-alert wsn-alert--warn">{src.freshness.warning}</p>
              )}
              {src.safeUrl && (
                <a href={src.safeUrl} target="_blank" rel="noopener noreferrer" className="wsn-link">
                  Visit Official HTTPS Source
                </a>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function CorrectionReportPanel({ activeRoleId, jurisdictionId }) {
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [suggestedUrl, setSuggestedUrl] = useState('');
  const [details, setDetails] = useState('');
  const [draftResult, setDraftResult] = useState(null);

  const handleBuildDraft = (event) => {
    event.preventDefault();
    const res = buildCorrectionReportDraft(
      { issueType, jurisdictionId, suggestedUrl, details },
      activeRoleId,
    );
    setDraftResult(res);
  };

  return (
    <section aria-labelledby="wsn-corr-heading">
      <div className="wsn-card">
        <div className="wsn-badge-row">
          <StatusBadge status="info" label="[LOCAL UNSENT DRAFT]" />
        </div>
        <h2 id="wsn-corr-heading">Draft a Public-Source Correction (Never Transmitted)</h2>
        <p>
          Prepare a privacy-scanned note to help maintainers verify official URLs or circulars.
          This form never sends data over the network and blocks personal identifiers or credentials.
        </p>
        <form onSubmit={handleBuildDraft}>
          <div className="wsn-grid">
            <div className="wsn-field">
              <label htmlFor="wsn-corr-type">Issue Type</label>
              <select
                id="wsn-corr-type"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              >
                {CORRECTION_ISSUE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>
            <div className="wsn-field">
              <label htmlFor="wsn-corr-url">Official HTTPS .gov.in / .nic.in URL (optional)</label>
              <input
                id="wsn-corr-url"
                type="url"
                value={suggestedUrl}
                onChange={(e) => setSuggestedUrl(e.target.value)}
                placeholder="https://wcd.gov.in/"
              />
            </div>
          </div>
          <div className="wsn-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="wsn-corr-details">Public source issue details (no personal case info)</label>
            <textarea
              id="wsn-corr-details"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Example: Updated state WCD directory published for Protection Officer contacts."
            />
          </div>
          <div className="wsn-btn-row">
            <button type="submit" className="wsn-btn wsn-btn--primary">
              Generate Unsent Local Draft
            </button>
          </div>
        </form>
        {draftResult && !draftResult.ok && (
          <div role="alert" className="wsn-alert wsn-alert--error">
            {draftResult.error}
          </div>
        )}
        {draftResult?.ok && (
          <div role="status" className="wsn-alert wsn-alert--status">
            <strong>Local unsent draft generated (transmitted: false):</strong>
            <pre className="wsn-pre">{JSON.stringify(draftResult.draft, null, 2)}</pre>
          </div>
        )}
      </div>

      <GlossaryPanel />
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <div className="wsn-card">
      <h3>Plain-Language Glossary</h3>
      <dl className="wsn-grid" style={{ margin: 0 }}>
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="wsn-stage-item">
            <dt><strong>{item.term}</strong></dt>
            <dd style={{ margin: '0.35rem 0 0' }}>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function JurisdictionSummaryCard({ context, referenceDate }) {
  const { profile, freshness, hasUncertainty, linkedSources } = context;
  const availableJurisdictions = JURISDICTION_PROFILES.length;
  return (
    <article className={`wsn-card${hasUncertainty ? ' wsn-card--warning' : ''}`}>
      <div className="wsn-badge-row">
        <StatusBadge status={freshness.status} label={freshness.badge} />
        <StatusBadge status="info" label="[INFO ONLY]" />
        <StatusBadge status="neutral" label={`${availableJurisdictions} Profiles Loaded`} />
      </div>
      <h2>{profile.name}</h2>
      <p>{profile.routingSummary}</p>
      <p><strong>Local authority check:</strong> {profile.localBodiesNote}</p>
      <p><strong>Confidentiality caveat:</strong> {profile.confidentialityCaveat}</p>
      {(profile.ambiguityFlag || freshness.warning) && (
        <div role="alert" className="wsn-alert wsn-alert--warn">
          <strong>Uncertainty / Review State:</strong> {profile.ambiguityFlag || freshness.warning}
        </div>
      )}
      <ProvenanceBox sources={linkedSources} referenceDate={referenceDate} />
    </article>
  );
}
