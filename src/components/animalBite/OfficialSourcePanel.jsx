import { useMemo, useState } from 'react';
import { JURISDICTION_LEVELS } from '../../data/animalBiteReferralData.js';
import {
  evaluateSourceFreshness,
  filterSourcesByJurisdiction,
  groupSourcesByJurisdiction,
} from '../../services/animalBiteReferralService.js';

const STATUS_LABELS = {
  verified: 'Verified',
  unverified: 'Unverified',
  stale: 'Stale — re-check',
  conflicting: 'Conflicting info',
  superseded: 'Superseded',
  unavailable: 'Unavailable',
  incomplete: 'Incomplete',
};

function JurisdictionBadge({ level }) {
  const match = JURISDICTION_LEVELS.find((j) => j.id === level);
  return <span className="abr-badge is-jurisdiction">{match ? match.label.en : level}</span>;
}

function SourceRecordCard({ record, onFlagSubmit }) {
  const freshness = evaluateSourceFreshness(record);
  const [showHistory, setShowHistory] = useState(false);
  const [showFlagForm, setShowFlagForm] = useState(false);
  const [flagReason, setFlagReason] = useState('stale');
  const [flagNote, setFlagNote] = useState('');
  const [flagFeedback, setFlagFeedback] = useState('');

  const statusLabel = STATUS_LABELS[freshness.effectiveStatus] || freshness.effectiveStatus;
  const needsCaution = freshness.needsReview || freshness.effectiveStatus === 'superseded';

  function handleFlag(event) {
    event.preventDefault();
    const res = onFlagSubmit({ recordId: record.id, reason: flagReason, note: flagNote });
    if (res?.ok) {
      setFlagFeedback('Flag recorded for reviewer check (does not alter official status).');
      setFlagNote('');
      setShowFlagForm(false);
    } else {
      setFlagFeedback(res?.error || 'Could not record flag.');
    }
  }

  return (
    <article
      className={needsCaution ? 'abr-source-card is-flagged' : 'abr-source-card'}
      data-testid={`source-card-${record.id}`}
    >
      <div className="abr-badge-row">
        <JurisdictionBadge level={record.jurisdictionLevel} />
        <span className={`abr-badge is-status-${freshness.effectiveStatus}`}>
          {statusLabel}
        </span>
        <span className="abr-badge is-official">Version {record.version || '1.0'}</span>
      </div>

      <h3>{record.title}</h3>
      <p className="abr-source-summary">{record.summary}</p>

      <dl className="abr-meta-grid">
        <div>
          <dt>Issuing authority</dt>
          <dd>{record.issuingAuthority}</dd>
        </div>
        <div>
          <dt>Jurisdiction boundary</dt>
          <dd>{record.jurisdictionScope}</dd>
        </div>
        <div>
          <dt>Published / effective</dt>
          <dd>{record.publishedDate || 'Not listed'} / {record.effectiveDate || 'Not listed'}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>
            {record.lastVerifiedAt || 'Not yet verified'}
            {freshness.ageDays !== null ? ` (${freshness.ageDays}d ago)` : ''}
          </dd>
        </div>
      </dl>

      {freshness.flags.length > 0 ? (
        <p className="abr-caution-note" role="note">
          <strong>Review flags:</strong> {freshness.flags.join(', ')} — {record.limitations}
        </p>
      ) : (
        <p className="abr-muted-note">{record.limitations}</p>
      )}

      {record.contactNote ? (
        <p className="abr-muted-note">
          <strong>Channel caveat:</strong> {record.contactNote}
        </p>
      ) : null}

      <div className="abr-source-footer">
        <a href={record.sourceUrl} target="_blank" rel="noreferrer noopener" className="abr-link">
          Visit authoritative source ↗
        </a>

        <div className="abr-inline-actions abr-no-print">
          <button
            type="button"
            className="abr-btn-link"
            aria-expanded={showHistory}
            onClick={() => setShowHistory((v) => !v)}
          >
            {showHistory ? 'Hide history' : `Amendment history (${(record.amendmentHistory || []).length})`}
          </button>
          <button
            type="button"
            className="abr-btn-link"
            aria-expanded={showFlagForm}
            onClick={() => setShowFlagForm((v) => !v)}
          >
            Flag for review
          </button>
        </div>
      </div>

      {showHistory ? (
        <ul className="abr-history-list" aria-label={`Amendment history for ${record.title}`}>
          {(record.amendmentHistory || []).map((entry) => (
            <li key={`${record.id}-${entry.version}-${entry.date}`}>
              <strong>v{entry.version}</strong> ({entry.date}) — {entry.note}
            </li>
          ))}
        </ul>
      ) : null}

      {showFlagForm ? (
        <form className="abr-flag-form abr-no-print" onSubmit={handleFlag}>
          <label htmlFor={`flag-reason-${record.id}`}>
            Issue type
            <select
              id={`flag-reason-${record.id}`}
              value={flagReason}
              onChange={(e) => setFlagReason(e.target.value)}
            >
              <option value="stale">Stale / outdated link</option>
              <option value="conflicting">Conflicting information</option>
              <option value="unavailable">Unavailable / broken page</option>
              <option value="incomplete">Incomplete jurisdiction details</option>
              <option value="superseded">Superseded by newer notice</option>
            </select>
          </label>
          <label htmlFor={`flag-note-${record.id}`}>
            Brief note (no personal data)
            <input
              id={`flag-note-${record.id}`}
              type="text"
              maxLength={160}
              value={flagNote}
              onChange={(e) => setFlagNote(e.target.value)}
              placeholder="Example: Portal link redirects to a new page."
            />
          </label>
          <button type="submit" className="abr-btn">Submit review flag</button>
        </form>
      ) : null}

      {flagFeedback ? (
        <p className="abr-status-line" role="status" aria-live="polite">{flagFeedback}</p>
      ) : null}
    </article>
  );
}

export default function OfficialSourcePanel({
  records,
  lang,
  onFlagSubmit,
  isOffline,
}) {
  const [selectedLevel, setSelectedLevel] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [includeSuperseded, setIncludeSuperseded] = useState(true);

  const filtered = useMemo(
    () =>
      filterSourcesByJurisdiction(records, selectedLevel, {
        includeSuperseded,
        query: searchQuery,
      }),
    [records, selectedLevel, includeSuperseded, searchQuery]
  );

  const grouped = useMemo(() => groupSourcesByJurisdiction(filtered), [filtered]);
  const levelOrder =
    selectedLevel === 'all'
      ? ['national', 'state', 'district', 'municipal', 'agency']
      : [selectedLevel];

  return (
    <section className="abr-panel" aria-labelledby="abr-sources-heading">
      <div className="abr-section-head">
        <span className="abr-eyebrow">
          {lang === 'hi' ? 'अधिकार क्षेत्र अनुसार पृथक' : 'Separated by jurisdiction boundary'}
        </span>
        <h2 id="abr-sources-heading">
          {lang === 'hi' ? 'आधिकारिक स्वास्थ्य एवं नगर निकाय स्रोत' : 'Official health-facility links & municipal contacts'}
        </h2>
        <p>
          {lang === 'hi'
            ? 'विभिन्न प्राधिकरणों के नियमों को कभी एक साथ नहीं मिलाया जाता। प्रत्येक कार्ड में जारीकर्ता, तिथि और सत्यापन स्थिति दी गई है।'
            : 'Rules from national, state, district, municipal, and agency authorities are kept strictly separate. Unverified, stale, conflicting, incomplete, unavailable, and superseded entries are explicitly labelled.'}
        </p>
      </div>

      {isOffline ? (
        <p className="abr-caution-note" role="status">
          Offline mode: source metadata remains readable below, but external links require internet access.
        </p>
      ) : null}

      <div className="abr-filter-bar abr-no-print">
        <label htmlFor="abr-jurisdiction-filter">
          Jurisdiction tier
          <select
            id="abr-jurisdiction-filter"
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
          >
            {JURISDICTION_LEVELS.map((tier) => (
              <option key={tier.id} value={tier.id}>
                {tier.label[lang] || tier.label.en}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="abr-source-search">
          Search sources
          <input
            id="abr-source-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by authority, portal, or rule…"
          />
        </label>

        <label className="abr-checkbox-inline" htmlFor="abr-show-superseded">
          <input
            id="abr-show-superseded"
            type="checkbox"
            checked={includeSuperseded}
            onChange={(e) => setIncludeSuperseded(e.target.checked)}
          />
          <span>Show superseded history</span>
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="abr-empty" role="status">
          No source records match the current jurisdiction filter and search text.
        </div>
      ) : (
        levelOrder.map((levelId) => {
          const items = grouped[levelId] || [];
          if (!items.length) return null;
          const tier = JURISDICTION_LEVELS.find((j) => j.id === levelId);
          return (
            <div key={levelId} className="abr-jurisdiction-group">
              <h3 className="abr-group-heading">
                {tier ? tier.label[lang] || tier.label.en : levelId}{' '}
                <span className="abr-muted-inline">({items.length})</span>
              </h3>
              <div className="abr-source-grid">
                {items.map((record) => (
                  <SourceRecordCard
                    key={record.id}
                    record={record}
                    onFlagSubmit={onFlagSubmit}
                  />
                ))}
              </div>
            </div>
          );
        })
      )}
    </section>
  );
}
