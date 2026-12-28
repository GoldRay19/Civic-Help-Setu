import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  History,
  Info,
  ShieldAlert,
} from 'lucide-react';
import {
  computeReviewFlags,
  formatStatusBadge,
  getEffectiveStatus,
  isSafeHttpUrl,
} from '../../services/urbanTreeCensusService.js';

function StatusIcon({ tone }) {
  if (tone === 'verified') return <CheckCircle2 size={14} aria-hidden="true" />;
  if (tone === 'danger') return <ShieldAlert size={14} aria-hidden="true" />;
  if (tone === 'warning') return <AlertTriangle size={14} aria-hidden="true" />;
  return <Info size={14} aria-hidden="true" />;
}

export default function TreeCensusRecordCard({
  record,
  categoryLabel = '',
  referenceDate = new Date(),
  onSelectSuperseded,
}) {
  const [showHistory, setShowHistory] = useState(false);

  const effectiveStatus = getEffectiveStatus(record, referenceDate);
  const badge = formatStatusBadge(effectiveStatus);
  const reviewFlags = computeReviewFlags(record, referenceDate);
  const hasSafeUrl = isSafeHttpUrl(record.sourceUrl);
  const history = Array.isArray(record.amendmentHistory) ? record.amendmentHistory : [];

  return (
    <article
      className="chs-utc-card"
      data-record-id={record.id}
      data-status={effectiveStatus}
      aria-labelledby={`utc-title-${record.id}`}
    >
      <div className="chs-utc-card-top">
        <div className="chs-utc-card-badges">
          <span className={`chs-utc-badge chs-utc-badge-${badge.tone}`}>
            <StatusIcon tone={badge.tone} />
            {badge.label}
          </span>
          {categoryLabel ? <span className="chs-utc-tag">{categoryLabel}</span> : null}
          <span className="chs-utc-tag">v{record.version || '1.0'}</span>
        </div>

        <h4 id={`utc-title-${record.id}`} className="chs-utc-card-title">
          {record.title}
        </h4>

        <p className="chs-utc-meta">
          <strong>Issuing authority:</strong> {record.authority}
          {' · '}
          <strong>Location:</strong> {record.cityOrDistrict ? `${record.cityOrDistrict}, ` : ''}
          {record.state}
        </p>
      </div>

      <p className="chs-utc-card-summary">{record.summary}</p>

      <dl className="chs-utc-facts">
        <div>
          <dt>Published</dt>
          <dd>{record.publishedDate || 'Not recorded'}</dd>
        </div>
        <div>
          <dt>Effective</dt>
          <dd>{record.effectiveDate || 'Not recorded'}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{record.lastVerifiedAt ? record.lastVerifiedAt.slice(0, 10) : 'Not verified'}</dd>
        </div>
        <div>
          <dt>Source type</dt>
          <dd>{record.contentType === 'general-guidance' ? 'General guidance' : 'Official source'}</dd>
        </div>
      </dl>

      {record.objectionWindowNote ? (
        <div className="chs-utc-note-box">
          <strong>Objection / notice window:</strong> {record.objectionWindowNote}
        </div>
      ) : null}

      {reviewFlags.length > 0 ? (
        <div className="chs-utc-flags" role="note" aria-label="Review flags">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>Review flags: {reviewFlags.join(', ')}</span>
        </div>
      ) : null}

      {record.supersededBy ? (
        <div className="chs-utc-superseded-box">
          Superseded by record <code>{record.supersededBy}</code>.
          {onSelectSuperseded ? (
            <button
              type="button"
              className="chs-utc-link-btn"
              onClick={() => onSelectSuperseded(record.supersededBy)}
            >
              Jump to current version
            </button>
          ) : null}
        </div>
      ) : null}

      {Array.isArray(record.caveats) && record.caveats.length > 0 ? (
        <ul className="chs-utc-caveats">
          {record.caveats.map((caveat, idx) => (
            <li key={`${record.id}-caveat-${idx}`}>{caveat}</li>
          ))}
        </ul>
      ) : null}

      <div className="chs-utc-card-actions">
        {hasSafeUrl ? (
          <a
            href={record.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="chs-utc-btn chs-utc-btn-primary"
          >
            <span>Open official source</span>
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        ) : (
          <span className="chs-utc-no-url">No confirmed official URL attached</span>
        )}

        {history.length > 0 ? (
          <button
            type="button"
            className="chs-utc-btn chs-utc-btn-ghost"
            aria-expanded={showHistory}
            onClick={() => setShowHistory((prev) => !prev)}
          >
            <History size={14} aria-hidden="true" />
            <span>{showHistory ? 'Hide history' : `Amendment history (${history.length})`}</span>
          </button>
        ) : null}
      </div>

      {showHistory && history.length > 0 ? (
        <ol className="chs-utc-history-list" aria-label={`Amendment history for ${record.title}`}>
          {history.map((entry, idx) => (
            <li key={`${record.id}-hist-${entry.version}-${idx}`}>
              <strong>v{entry.version}</strong> ({entry.date || 'undated'}): {entry.summary}
              {isSafeHttpUrl(entry.sourceUrl) ? (
                <>
                  {' '}
                  <a href={entry.sourceUrl} target="_blank" rel="noopener noreferrer">
                    source
                  </a>
                </>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
    </article>
  );
}
