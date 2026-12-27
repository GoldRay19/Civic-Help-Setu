import { useState } from 'react';
import {
  JURISDICTION_LEVELS,
  JURISDICTION_META,
  SEASON_TYPES,
  VERIFICATION_STATUSES,
  hasRolePermission,
  safeSourceUrl,
} from './schemas.js';
import { buildVersionChain, classifyReviewFlags, evaluateFreshness } from './engine.js';

const STATUS_LABELS = {
  verified: 'Verified reference',
  stale: 'Stale — re-verify',
  conflicting: 'Conflicting',
  superseded: 'Superseded',
  incomplete: 'Incomplete',
  unavailable: 'Unavailable',
  unverified: 'Unverified',
  duplicate: 'Duplicate cluster',
  invalid_url: 'Invalid source URL',
  pii_warning: 'Sensitive data warning',
};

const SEASON_LABELS = {
  all_season: 'All-season',
  fair_weather: 'Fair-weather',
  monsoon_suspended: 'Monsoon suspended',
  tidal_window: 'Tidal window',
  special_festival: 'Special / festival',
};

export function StatusBadge({ status }) {
  return (
    <span className={`fws-badge fws-badge-${status}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}

export function DataKindBadge({ dataKind, labels }) {
  if (dataKind === 'official_reference') {
    return <span className="fws-badge fws-badge-official">{labels.dataKindOfficial}</span>;
  }
  if (dataKind === 'user_note') {
    return <span className="fws-badge fws-badge-user">{labels.dataKindUser}</span>;
  }
  return <span className="fws-badge fws-badge-demo">{labels.dataKindDemo}</span>;
}

export function ProvenanceMeta({ record, freshness }) {
  const safeUrl = safeSourceUrl(record.sourceUrl);
  return (
    <dl className="fws-meta-grid">
      <div>
        <dt>Issuing authority</dt>
        <dd>{record.issuingAuthority || 'Not provided'}</dd>
      </div>
      <div>
        <dt>Jurisdiction tier</dt>
        <dd>{JURISDICTION_META[record.jurisdiction]?.label || record.jurisdiction}</dd>
      </div>
      <div>
        <dt>Published / Effective</dt>
        <dd>
          {record.publicationDate || 'Missing'} / {record.effectiveDate || 'Missing'}
        </dd>
      </div>
      <div>
        <dt>Last verified</dt>
        <dd>
          {record.lastVerifiedAt || 'Missing'}
          {freshness?.ageDays !== null && freshness?.ageDays !== undefined
            ? ` (${freshness.ageDays}d ago)`
            : ''}
        </dd>
      </div>
      <div>
        <dt>Source link</dt>
        <dd>
          {safeUrl ? (
            <a href={safeUrl} target="_blank" rel="noopener noreferrer">
              {safeUrl}
            </a>
          ) : (
            <span>Unavailable / not verified</span>
          )}
        </dd>
      </div>
      {record.version ? (
        <div>
          <dt>Version</dt>
          <dd>v{record.version}</dd>
        </div>
      ) : null}
    </dl>
  );
}

export function RouteCard({
  record,
  selected,
  onSelect,
  flagContext,
  labels,
  reviewerNotes,
}) {
  const flags = classifyReviewFlags(record, flagContext);
  const freshness = evaluateFreshness(record);
  const linkedNotes = reviewerNotes.filter((n) => n.recordId === record.id);

  return (
    <article
      className={selected ? 'fws-record is-selected' : 'fws-record'}
      aria-labelledby={`route-title-${record.id}`}
    >
      <div className="fws-head">
        <div className="fws-badges">
          <DataKindBadge dataKind={record.dataKind} labels={labels} />
          <StatusBadge status={record.verificationStatus} />
          <span className="fws-badge fws-badge-tier">
            {JURISDICTION_META[record.jurisdiction]?.label || record.jurisdiction}
          </span>
          <span className="fws-badge fws-badge-tier">
            {SEASON_LABELS[record.season] || record.season}
          </span>
        </div>
      </div>

      <div>
        <h3 id={`route-title-${record.id}`}>{record.title}</h3>
        <p className="fws-muted">
          <strong>Terminals:</strong> {record.origin} ↔ {record.destination}
        </p>
        <p>{record.scheduleSummary}</p>
        <p className="fws-muted">
          <strong>Season note:</strong> {record.seasonalWindow}
        </p>
      </div>

      {flags.length > 0 && (
        <div className="fws-badges" aria-label="Review flags">
          {flags.map((flag) => (
            <StatusBadge key={flag} status={flag} />
          ))}
        </div>
      )}

      <ProvenanceMeta record={record} freshness={freshness} />

      {record.accessibility && (
        <div>
          <strong className="fws-muted">Accessibility &amp; safety details:</strong>
          <ul className="fws-access-list">
            <li>Ramp/boarding: {record.accessibility.wheelchairRamp}</li>
            <li>Floating pontoon: {record.accessibility.floatingPontoon ? 'Yes' : 'No / unconfirmed'}</li>
            <li>Priority seating: {record.accessibility.prioritySeating ? 'Yes' : 'Not confirmed'}</li>
            <li>Audio/visual: {record.accessibility.audioAnnouncements ? 'Audio' : 'No audio'} / {record.accessibility.visualBoards ? 'Visual board' : 'No visual board'}</li>
            <li>Life-jackets: {record.accessibility.lifeJackets}</li>
          </ul>
        </div>
      )}

      <p className="fws-muted" aria-live="off">
        <strong>Freshness check:</strong> {freshness.reason}
      </p>

      {linkedNotes.length > 0 && (
        <div className="fws-note-card">
          <strong>Reviewer notes (local preview — not official status):</strong>
          <ul>
            {linkedNotes.map((n) => (
              <li key={n.id}>
                [{n.createdAt} · {n.decision}] {n.note}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="fws-record-actions">
        <button
          type="button"
          className={selected ? 'fws-btn fws-btn-small' : 'fws-btn fws-btn-secondary fws-btn-small'}
          onClick={() => onSelect(record.id)}
          aria-pressed={selected}
        >
          {selected ? 'Selected for travel summary' : 'Use in travel summary'}
        </button>
      </div>
    </article>
  );
}

export function NoticeVersionPanel({ notices, routes, duplicates, conflicts, flagContext, labels }) {
  const allRecords = [...routes, ...notices];
  const coastalChain = buildVersionChain('route-coastal-main-v2', allRecords);
  const noticeChain = buildVersionChain('notice-lifejacket-v2', allRecords);

  return (
    <div className="fws-main">
      <section className="fws-card">
        <h2>Duplicate &amp; conflict detection</h2>
        {duplicates.length === 0 && conflicts.length === 0 ? (
          <p className="fws-muted">No active duplicates or conflicts detected.</p>
        ) : (
          <div className="fws-record-list">
            {conflicts.map((conflict) => (
              <div key={conflict.pairKey} className="fws-alert fws-alert-error" role="status">
                <strong>Conflicting schedule flagged:</strong> {conflict.label}
                <ul>
                  {conflict.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
                <span className="fws-muted">Records: {conflict.recordIds.join(', ')}</span>
              </div>
            ))}
            {duplicates.map((cluster) => (
              <div key={cluster.key} className="fws-alert" role="status">
                <strong>Duplicate review cluster:</strong> {cluster.label}
                <div className="fws-muted">Records: {cluster.recordIds.join(', ')}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="fws-card">
        <h2>Safety notices &amp; review flags</h2>
        <div className="fws-record-list">
          {notices.map((notice) => {
            const flags = classifyReviewFlags(notice, flagContext);
            const freshness = evaluateFreshness(notice);
            return (
              <article key={notice.id} className="fws-record">
                <div className="fws-badges">
                  <DataKindBadge dataKind={notice.dataKind} labels={labels} />
                  <StatusBadge status={notice.verificationStatus} />
                  <span className="fws-badge fws-badge-tier">{notice.severity}</span>
                  <span className="fws-badge fws-badge-tier">
                    {JURISDICTION_META[notice.jurisdiction]?.label || notice.jurisdiction}
                  </span>
                </div>
                <h3>{notice.title}</h3>
                <p>{notice.summary}</p>
                {flags.length > 0 && (
                  <div className="fws-badges">
                    {flags.map((flag) => (
                      <StatusBadge key={flag} status={flag} />
                    ))}
                  </div>
                )}
                <ProvenanceMeta record={notice} freshness={freshness} />
                <p className="fws-muted">
                  <strong>Change note:</strong> {notice.changeSummary}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="fws-card">
        <h2>Source versions &amp; amendment history</h2>
        <p className="fws-muted">
          Superseded versions remain visible for auditability. Always follow the latest active record.
        </p>
        <h3>Coastal route revision chain</h3>
        <ol className="fws-chain">
          {coastalChain.map((item) => (
            <li
              key={item.id}
              className={item.supersededById ? 'fws-chain-item' : 'fws-chain-item is-current'}
            >
              <strong>
                v{item.version || 1} · {item.title}
              </strong>{' '}
              <StatusBadge status={item.verificationStatus} />
              <div className="fws-muted">
                Published: {item.publicationDate || 'N/A'} · Effective: {item.effectiveDate || 'N/A'} — {item.changeSummary}
              </div>
            </li>
          ))}
        </ol>
        <h3 style={{ marginTop: '1rem' }}>Safety notice revision chain</h3>
        <ol className="fws-chain">
          {noticeChain.map((item) => (
            <li
              key={item.id}
              className={item.supersededById ? 'fws-chain-item' : 'fws-chain-item is-current'}
            >
              <strong>
                v{item.version || 1} · {item.title}
              </strong>{' '}
              <StatusBadge status={item.verificationStatus} />
              <div className="fws-muted">
                Published: {item.publicationDate || 'N/A'} · Effective: {item.effectiveDate || 'N/A'} — {item.changeSummary}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function JurisdictionSection({ groupedRules, labels }) {
  return (
    <section className="fws-card">
      <h2>Jurisdiction rules — kept separate by authority level</h2>
      <p className="fws-muted">
        Different government levels control different parts of a ferry journey. Do not treat a municipal
        approach-road update as a maritime safety clearance or vice versa.
      </p>
      <div className="fws-jurisdiction-grid">
        {JURISDICTION_LEVELS.map((level) => {
          const meta = JURISDICTION_META[level];
          const rules = groupedRules[level] || [];
          return (
            <div key={level} className="fws-tier-card">
              <div className="fws-badges">
                <span className="fws-badge fws-badge-tier">{meta.label}</span>
                <DataKindBadge dataKind="official_reference" labels={labels} />
              </div>
              <h3>{meta.label} tier</h3>
              <p className="fws-muted">{meta.scopeNote}</p>
              {rules.map((rule) => {
                const url = safeSourceUrl(rule.sourceUrl);
                return (
                  <div key={rule.id} style={{ marginTop: '0.6rem' }}>
                    <strong>{rule.title}</strong>
                    <p>{rule.plainLanguage}</p>
                    <p className="fws-muted">
                      <strong>What to check:</strong> {rule.whatToCheck}
                    </p>
                    <p className="fws-muted">
                      Authority: {rule.issuingAuthority} · Last verified: {rule.lastVerifiedAt}{' '}
                      {url ? (
                        <a href={url} target="_blank" rel="noopener noreferrer">
                          Official source
                        </a>
                      ) : null}
                    </p>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function ReviewerDesk({
  role,
  records,
  reviewerNotes,
  auditLog,
  onAddReviewerNote,
  onAddRecord,
}) {
  const canReview = hasRolePermission(role, 'add_reviewer_note');
  const [targetId, setTargetId] = useState(records[0]?.id || '');
  const [decision, setDecision] = useState('needs_review');
  const [noteText, setNoteText] = useState('');
  const [noteStatus, setNoteStatus] = useState('');

  const [newRec, setNewRec] = useState({
    id: '',
    title: '',
    origin: '',
    destination: '',
    issuingAuthority: '',
    jurisdiction: 'state',
    season: 'fair_weather',
    verificationStatus: 'unverified',
    dataKind: 'illustrative_demo',
    sourceUrl: '',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '',
    scheduleSummary: '',
    seasonalWindow: '',
  });
  const [recordFeedback, setRecordFeedback] = useState('');

  function submitReviewerNote(e) {
    e.preventDefault();
    const res = onAddReviewerNote({ recordId: targetId, note: noteText, decision });
    if (!res.ok) {
      setNoteStatus(res.error);
      return;
    }
    setNoteText('');
    setNoteStatus('Reviewer note recorded in local audit preview (not an official government determination).');
  }

  function submitNewRecord(e) {
    e.preventDefault();
    const res = onAddRecord({ ...newRec, recordType: 'route' });
    if (!res.ok) {
      setRecordFeedback(`Validation failed: ${res.error}`);
      return;
    }
    setRecordFeedback(
      res.duplicates.length
        ? `Record saved locally and flagged ${res.duplicates.length} duplicate/overlapping cluster(s).`
        : 'Record validated and saved in local preview with audit log entry.',
    );
    setNewRec({
      id: '',
      title: '',
      origin: '',
      destination: '',
      issuingAuthority: '',
      jurisdiction: 'state',
      season: 'fair_weather',
      verificationStatus: 'unverified',
      dataKind: 'illustrative_demo',
      sourceUrl: '',
      publicationDate: '',
      effectiveDate: '',
      lastVerifiedAt: '',
      scheduleSummary: '',
      seasonalWindow: '',
    });
  }

  return (
    <div className="fws-main">
      {!canReview && (
        <div className="fws-alert" role="note">
          <strong>Permission boundary:</strong> You are in <em>Citizen view</em>. Adding reviewer notes
          or public catalog records requires switching to <em>Reviewer preview (local only)</em> in the header.
          This is a client-side demonstration of role permissions — not government authentication.
        </div>
      )}

      <section className="fws-card">
        <h2>Attach reviewer note</h2>
        <form onSubmit={submitReviewerNote} className="fws-fields">
          <label>
            Record ID
            <select value={targetId} onChange={(e) => setTargetId(e.target.value)} disabled={!canReview}>
              {records.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} — {r.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Review flag / decision
            <select value={decision} onChange={(e) => setDecision(e.target.value)} disabled={!canReview}>
              <option value="needs_review">Needs source re-check</option>
              <option value="stale">Flag stale</option>
              <option value="conflicting">Flag conflicting</option>
              <option value="incomplete">Flag incomplete</option>
              <option value="unavailable">Mark upstream unavailable</option>
            </select>
          </label>
          <label className="fws-wide">
            Reviewer note (auto-redacts sensitive values)
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              disabled={!canReview}
              placeholder="Document source check outcome without personal names, phone numbers, or IDs."
            />
          </label>
          <div className="fws-wide fws-actions">
            <button type="submit" className="fws-btn" disabled={!canReview}>
              Save reviewer note
            </button>
          </div>
        </form>
        {noteStatus && <p className="fws-status" role="status">{noteStatus}</p>}

        {reviewerNotes.length > 0 && (
          <ul className="fws-note-list">
            {reviewerNotes.map((entry) => (
              <li key={entry.id} className="fws-note-card">
                <strong>
                  {entry.recordId} · {entry.decision}
                </strong>{' '}
                <span className="fws-muted">({entry.createdAt}, local preview)</span>
                <div>{entry.note}</div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="fws-card">
        <h2>Validate &amp; add catalog record (local preview)</h2>
        <p className="fws-muted">
          Tests schema validation, URL safety checks, duplicate ID/terminal-pair detection, and PII redaction.
        </p>
        <form onSubmit={submitNewRecord} className="fws-fields">
          <label>
            Record ID *
            <input
              value={newRec.id}
              onChange={(e) => setNewRec({ ...newRec, id: e.target.value })}
              disabled={!canReview}
              placeholder="e.g. route-bay-demo-v1"
            />
          </label>
          <label>
            Title *
            <input
              value={newRec.title}
              onChange={(e) => setNewRec({ ...newRec, title: e.target.value })}
              disabled={!canReview}
              placeholder="Route or notice title"
            />
          </label>
          <label>
            Origin jetty
            <input
              value={newRec.origin}
              onChange={(e) => setNewRec({ ...newRec, origin: e.target.value })}
              disabled={!canReview}
            />
          </label>
          <label>
            Destination jetty
            <input
              value={newRec.destination}
              onChange={(e) => setNewRec({ ...newRec, destination: e.target.value })}
              disabled={!canReview}
            />
          </label>
          <label>
            Issuing authority *
            <input
              value={newRec.issuingAuthority}
              onChange={(e) => setNewRec({ ...newRec, issuingAuthority: e.target.value })}
              disabled={!canReview}
            />
          </label>
          <label>
            Jurisdiction *
            <select
              value={newRec.jurisdiction}
              onChange={(e) => setNewRec({ ...newRec, jurisdiction: e.target.value })}
              disabled={!canReview}
            >
              {JURISDICTION_LEVELS.map((j) => (
                <option key={j} value={j}>
                  {JURISDICTION_META[j].label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Season
            <select
              value={newRec.season}
              onChange={(e) => setNewRec({ ...newRec, season: e.target.value })}
              disabled={!canReview}
            >
              {SEASON_TYPES.map((s) => (
                <option key={s} value={s}>
                  {SEASON_LABELS[s] || s}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status *
            <select
              value={newRec.verificationStatus}
              onChange={(e) => setNewRec({ ...newRec, verificationStatus: e.target.value })}
              disabled={!canReview}
            >
              {VERIFICATION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st] || st}
                </option>
              ))}
            </select>
          </label>
          <label className="fws-wide">
            Authoritative source URL (http/https) *
            <input
              type="url"
              value={newRec.sourceUrl}
              onChange={(e) => setNewRec({ ...newRec, sourceUrl: e.target.value })}
              disabled={!canReview}
              placeholder="https://iwai.nic.in"
            />
          </label>
          <label>
            Publication date *
            <input
              type="date"
              value={newRec.publicationDate}
              onChange={(e) => setNewRec({ ...newRec, publicationDate: e.target.value })}
              disabled={!canReview}
            />
          </label>
          <label>
            Effective date
            <input
              type="date"
              value={newRec.effectiveDate}
              onChange={(e) => setNewRec({ ...newRec, effectiveDate: e.target.value })}
              disabled={!canReview}
            />
          </label>
          <label>
            Last verified date
            <input
              type="date"
              value={newRec.lastVerifiedAt}
              onChange={(e) => setNewRec({ ...newRec, lastVerifiedAt: e.target.value })}
              disabled={!canReview}
            />
          </label>
          <label className="fws-wide">
            Schedule summary
            <textarea
              value={newRec.scheduleSummary}
              onChange={(e) => setNewRec({ ...newRec, scheduleSummary: e.target.value })}
              disabled={!canReview}
            />
          </label>
          <div className="fws-wide fws-actions">
            <button type="submit" className="fws-btn" disabled={!canReview}>
              Validate &amp; add record
            </button>
          </div>
        </form>
        {recordFeedback && <p className="fws-status" role="status">{recordFeedback}</p>}
      </section>

      <section className="fws-card">
        <h2>Auditable change history</h2>
        <ol className="fws-audit-list">
          {auditLog.map((entry) => (
            <li key={entry.id} className="fws-audit-item">
              <strong>{entry.action}</strong> · <span>{entry.recordId}</span>{' '}
              <span className="fws-muted">
                ({entry.timestamp} · {entry.actorRole})
              </span>
              <div>{entry.summary}</div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
