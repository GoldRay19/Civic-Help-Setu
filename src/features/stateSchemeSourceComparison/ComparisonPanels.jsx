/**
 * @file ComparisonPanels.jsx
 * @description Accessible, responsive presentation panels for the State Scheme
 * Eligibility Source Comparison and Change Log (#7898).
 */

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileWarning,
  GitCompare,
  Info,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  CRITERION_DIMENSIONS,
  DEFAULT_REFERENCE_DATE,
  PLAIN_LANGUAGE_STEPS,
  SAFEGUARD_NOTICES,
  validateDraftUpdate,
} from './schema.js';

function StatusIcon({ status }) {
  if (status === 'verified') return <CheckCircle2 size={14} aria-hidden="true" />;
  if (status === 'conflicting' || status === 'unavailable' || status === 'invalid_date') {
    return <ShieldAlert size={14} aria-hidden="true" />;
  }
  if (status === 'stale' || status === 'outdated') return <Clock size={14} aria-hidden="true" />;
  if (status === 'missing') return <FileWarning size={14} aria-hidden="true" />;
  if (status === 'superseded') return <Info size={14} aria-hidden="true" />;
  return <AlertTriangle size={14} aria-hidden="true" />;
}

export function StatusBadge({ status, label, tone = 'neutral' }) {
  return (
    <span className={`ssc-badge ssc-badge--${tone}`}>
      <StatusIcon status={status} />
      <span>{label}</span>
    </span>
  );
}

export function SourceLinkItem({ source, isOffline = false }) {
  const safeUrl = source?.displayUrl ? safeHttpUrl(source.displayUrl) : '';
  return (
    <div className="ssc-source-mini">
      {safeUrl ? (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="ssc-source-link"
        >
          <span>{source.title}</span>
          <ExternalLink size={12} aria-hidden="true" />
          <span className="ssc-sr-only"> (opens in new tab)</span>
        </a>
      ) : (
        <span className="ssc-source-missing">
          {source?.title || 'Source unavailable'} — no usable official link recorded
        </span>
      )}
      <div className="ssc-source-mini__meta">
        <span>{source?.jurisdictionLabel || 'Jurisdiction not recorded'}</span>
        <span>·</span>
        <span>
          Last verified: {source?.lastVerifiedAt || 'unknown'}
          {source?.daysSinceVerified !== null && source?.daysSinceVerified !== undefined
            ? ` (${source.daysSinceVerified}d ago)`
            : ''}
        </span>
        {source && !source.isOfficial && safeUrl && (
          <>
            <span>·</span>
            <strong className="ssc-text-danger">Non-official domain (unverified)</strong>
          </>
        )}
        {isOffline && safeUrl && (
          <>
            <span>·</span>
            <span>May be unreachable offline</span>
          </>
        )}
      </div>
    </div>
  );
}

function CriterionCellBody({ cell, isOffline }) {
  return (
    <div className={`ssc-cell ssc-cell--${cell.statusMeta.tone}`}>
      <div className="ssc-cell__badges">
        <StatusBadge
          status={cell.status}
          label={cell.statusMeta.label}
          tone={cell.statusMeta.tone}
        />
      </div>
      <p className={`ssc-cell__value${cell.hasValue ? '' : ' ssc-cell__value--missing'}`}>
        {cell.valueText}
      </p>
      {cell.note && <p className="ssc-cell__note">{cell.note}</p>}
      <div className="ssc-cell__sources">
        {cell.sources.length > 0 ? (
          cell.sources.map((src) => (
            <SourceLinkItem key={`${cell.schemeId}-${cell.dimensionId}-${src.id}`} source={src} isOffline={isOffline} />
          ))
        ) : (
          <p className="ssc-source-missing">
            No official source linked for this criterion. Verify directly with the state department.
          </p>
        )}
      </div>
    </div>
  );
}

export function ComparisonMatrixPanel({ matrix, isOffline }) {
  const [filterMode, setFilterMode] = useState('all');

  const visibleRows = useMemo(() => {
    if (filterMode === 'attention') {
      return matrix.rows.filter(
        (row) => row.hasAnyConflict || row.hasAnyMissingOrUnavailable || row.hasAnyStaleOrUnverified,
      );
    }
    if (filterMode === 'differences') {
      return matrix.rows.filter((row) => row.crossJurisdictionVariation);
    }
    return matrix.rows;
  }, [matrix.rows, filterMode]);

  return (
    <div className="ssc-panel-stack">
      {matrix.conflicts.length > 0 && (
        <div className="ssc-alert ssc-alert--danger" role="alert">
          <div className="ssc-alert__title">
            <ShieldAlert size={18} aria-hidden="true" />
            <strong>
              Conflict warning ({matrix.conflicts.length} same-jurisdiction source conflict
              {matrix.conflicts.length === 1 ? '' : 's'})
            </strong>
          </div>
          <ul className="ssc-conflict-list">
            {matrix.conflicts.map((conflict) => (
              <li key={conflict.id} className="ssc-conflict-item">
                <p className="ssc-conflict-item__heading">
                  <strong>
                    {conflict.schemeName} ({conflict.jurisdictionLabel}):
                  </strong>{' '}
                  {conflict.title}
                </p>
                <p>{conflict.summary}</p>
                {Array.isArray(conflict.claims) && conflict.claims.length > 0 && (
                  <ul className="ssc-claim-list">
                    {conflict.claims.map((claim, idx) => (
                      <li key={`${conflict.id}-claim-${idx}`}>
                        <span>{claim.statedValue}</span>
                        {claim.effectiveFrom ? ` (effective ${claim.effectiveFrom})` : ' (effective date not stated)'}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="ssc-cell__note">Next step: {conflict.resolutionStep}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="ssc-filter-bar" role="group" aria-label="Filter comparison topics">
        <span className="ssc-filter-bar__label">Show topics:</span>
        {[
          { id: 'all', label: `All (${matrix.rows.length})` },
          {
            id: 'attention',
            label: `Needs attention (${
              matrix.rows.filter(
                (r) => r.hasAnyConflict || r.hasAnyMissingOrUnavailable || r.hasAnyStaleOrUnverified,
              ).length
            })`,
          },
          {
            id: 'differences',
            label: `Cross-state differences (${
              matrix.rows.filter((r) => r.crossJurisdictionVariation).length
            })`,
          },
        ].map((option) => (
          <button
            key={option.id}
            type="button"
            className={`ssc-chip${filterMode === option.id ? ' ssc-chip--active' : ''}`}
            aria-pressed={filterMode === option.id}
            onClick={() => setFilterMode(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <p className="ssc-helper-text">
        <strong>Reading note:</strong> Differences across different state columns reflect separate state
        laws and are <em>not</em> conflicts. Only disagreements within the same state scheme are flagged
        as conflicts.
      </p>

      {visibleRows.length === 0 ? (
        <div className="ssc-empty-inline" role="status">
          No comparison rows match the selected filter. Switch to <strong>All</strong> to view every topic.
        </div>
      ) : (
        <div
          className="ssc-table-wrap"
          tabIndex={0}
          role="region"
          aria-label="State scheme eligibility criteria comparison table"
        >
          <table className="ssc-table">
            <caption className="ssc-sr-only">
              Official eligibility criteria compared across selected state schemes with source links and verification dates.
            </caption>
            <thead>
              <tr>
                <th scope="col" className="ssc-table__sticky">
                  Eligibility topic
                </th>
                {matrix.selectedSchemes.map((scheme) => (
                  <th scope="col" key={scheme.id}>
                    <div className="ssc-col-head">
                      <span className="ssc-col-head__jurisdiction">{scheme.jurisdictionLabel}</span>
                      <span className="ssc-col-head__name">{scheme.name}</span>
                      <span className="ssc-col-head__dept">{scheme.department}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.dimension.id}>
                  <th scope="row" className="ssc-table__sticky">
                    <span className="ssc-row-label">{row.dimension.label}</span>
                    {row.hasAnyConflict && (
                      <span className="ssc-row-flag ssc-row-flag--danger">Conflict</span>
                    )}
                    {!row.hasAnyConflict && row.crossJurisdictionVariation && (
                      <span className="ssc-row-flag ssc-row-flag--info">Varies by state</span>
                    )}
                  </th>
                  {row.cells.map((cell) => {
                    const scheme = matrix.selectedSchemes.find((s) => s.id === cell.schemeId);
                    const schemeLabel = `${scheme?.shortName || cell.schemeId} (${cell.jurisdictionLabel})`;
                    return (
                      <td
                        key={`${row.dimension.id}-${cell.schemeId}`}
                        data-scheme-label={schemeLabel}
                      >
                        <CriterionCellBody cell={cell} isOffline={isOffline} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function ChangeLogPanel({ changeLogs, draftUpdates = [], isOffline }) {
  const [selectedSchemeId, setSelectedSchemeId] = useState('all');

  const visibleLogs = useMemo(() => {
    if (selectedSchemeId === 'all') return changeLogs;
    return changeLogs.filter((log) => log.schemeId === selectedSchemeId);
  }, [changeLogs, selectedSchemeId]);

  return (
    <div className="ssc-panel-stack">
      <div className="ssc-alert ssc-alert--info" role="note">
        <div className="ssc-alert__title">
          <GitCompare size={18} aria-hidden="true" />
          <strong>How to read this revision change log</strong>
        </div>
        <p>{SAFEGUARD_NOTICES.changeLogCaveat}</p>
      </div>

      <div className="ssc-field ssc-field--inline">
        <label htmlFor="ssc-changelog-filter">Filter change log by scheme</label>
        <select
          id="ssc-changelog-filter"
          value={selectedSchemeId}
          onChange={(e) => setSelectedSchemeId(e.target.value)}
        >
          <option value="all">All selected schemes ({changeLogs.length})</option>
          {changeLogs.map((log) => (
            <option key={log.schemeId} value={log.schemeId}>
              {log.schemeName} ({log.jurisdictionLabel})
            </option>
          ))}
        </select>
      </div>

      {visibleLogs.map((log) => (
        <section key={log.schemeId} className="ssc-card" aria-labelledby={`ssc-log-${log.schemeId}`}>
          <header className="ssc-card__header">
            <div>
              <p className="ssc-eyebrow-sm">{log.jurisdictionLabel}</p>
              <h3 id={`ssc-log-${log.schemeId}`}>{log.schemeName}</h3>
            </div>
            <span className="ssc-meta-pill">
              {log.revisions.length} recorded snapshot{log.revisions.length === 1 ? '' : 's'}
            </span>
          </header>

          {log.equalDateConflicts.length > 0 && (
            <div className="ssc-alert ssc-alert--danger" role="alert">
              <strong>Equal-date revision conflict:</strong> Multiple snapshots share effective date{' '}
              {log.equalDateConflicts.join(', ')}. Do not compare them until the issuing authority
              confirms which order controls.
            </div>
          )}

          {log.invalidEntries.length > 0 && (
            <div className="ssc-alert ssc-alert--warning" role="status">
              Skipped {log.invalidEntries.length} malformed revision record(s) so unsupported dates or
              rules are never shown.
            </div>
          )}

          {log.diffs.length > 0 && (
            <div className="ssc-diff-section">
              <h4>Recorded rule changes (diffs)</h4>
              {log.diffs.map((diff) => (
                <article key={diff.id} className="ssc-diff-card">
                  <div className="ssc-diff-card__head">
                    <strong>
                      {diff.fromVersion.effectiveDate} → {diff.toVersion.effectiveDate}
                    </strong>
                    <span className="ssc-diff-counts">
                      {diff.sameEffectiveDateConflict
                        ? 'Blocked: conflicting effective dates'
                        : `${diff.summary.modifiedCount} changed · ${diff.summary.addedCount} added · ${diff.summary.removedCount} absent from later excerpt · ${diff.summary.unchangedCount} unchanged`}
                    </span>
                  </div>
                  {diff.sameEffectiveDateConflict ? (
                    <p className="ssc-cell__note">
                      Comparison withheld because both snapshots carry the same effective date. Confirm
                      the operative government order before acting.
                    </p>
                  ) : (
                    <ul className="ssc-diff-list">
                      {diff.changes.map((change) => (
                        <li key={`${diff.id}-${change.ruleId}`} className={`ssc-diff-item ssc-diff-item--${change.changeType.toLowerCase()}`}>
                          <div className="ssc-diff-item__head">
                            <strong>{change.title}</strong>
                            <span className="ssc-row-flag">{change.changeType}</span>
                          </div>
                          <div className="ssc-diff-cols">
                            <p>
                              <span className="ssc-diff-label">Earlier:</span> {change.before}
                            </p>
                            <p>
                              <span className="ssc-diff-label">Later:</span> {change.after}
                            </p>
                          </div>
                          <p className="ssc-cell__note">Reference: {change.ref}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          )}

          <div className="ssc-timeline">
            <h4>Snapshot timeline</h4>
            <ol className="ssc-timeline__list">
              {log.revisions.map((rev) => (
                <li key={rev.versionId} className="ssc-timeline__item">
                  <div className="ssc-timeline__meta">
                    <strong>Effective: {rev.effectiveDate}</strong>
                    {rev.datePrecision === 'month' && (
                      <span className="ssc-row-flag ssc-row-flag--info">Month-level date</span>
                    )}
                    {rev.flags.includes('stale') && (
                      <span className="ssc-row-flag ssc-row-flag--warning">Stale verification</span>
                    )}
                    {rev.flags.includes('missing_source') && (
                      <span className="ssc-row-flag ssc-row-flag--danger">Missing official link</span>
                    )}
                    {rev.flags.includes('superseded') && (
                      <span className="ssc-row-flag">Historical</span>
                    )}
                    {rev.flags.includes('conflicting_effective_date') && (
                      <span className="ssc-row-flag ssc-row-flag--danger">Conflicting date</span>
                    )}
                  </div>
                  <p className="ssc-cell__note">
                    {rev.versionId} · Recorded: {rev.recordedAt || 'unknown'} · {rev.officialGazetteRef}
                  </p>
                  <p>{rev.note}</p>
                  {rev.source ? (
                    <SourceLinkItem source={rev.source} isOffline={isOffline} />
                  ) : (
                    <p className="ssc-source-missing">No linked official source record.</p>
                  )}
                </li>
              ))}
            </ol>
          </div>
          <p className="ssc-footnote">{log.safeguard}</p>
        </section>
      ))}

      {draftUpdates.length > 0 && (
        <section className="ssc-card" aria-labelledby="ssc-local-drafts-heading">
          <header className="ssc-card__header">
            <div>
              <p className="ssc-eyebrow-sm">Local review drafts · Unofficial</p>
              <h3 id="ssc-local-drafts-heading">Source notes recorded in this session</h3>
            </div>
            <span className="ssc-badge ssc-badge--warning">Not verified official policy</span>
          </header>
          <p className="ssc-cell__note">
            These entries stay in this browser tab only and are never treated as official government
            rules or merged into the verified catalog.
          </p>
          <ul className="ssc-timeline__list">
            {draftUpdates.map((draft) => {
              const safeUrl = safeHttpUrl(draft.sourceUrl);
              return (
                <li key={draft.id} className="ssc-timeline__item">
                  <strong>
                    {draft.schemeName} · {draft.dimensionLabel}
                  </strong>
                  <p className="ssc-cell__note">
                    Revision date: {draft.revisionDate} · Local draft only
                  </p>
                  <p>{draft.note}</p>
                  {safeUrl && (
                    <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="ssc-source-link">
                      <span>{draft.sourceTitle}</span>
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

export function SourcesRegistryPanel({ selectedSchemes, isOffline }) {
  const [filter, setFilter] = useState('all');

  const allSources = useMemo(
    () =>
      selectedSchemes.flatMap((scheme) =>
        scheme.sources.map((src) => ({
          ...src,
          schemeId: scheme.id,
          schemeName: scheme.name,
        })),
      ),
    [selectedSchemes],
  );

  const visibleSources = useMemo(() => {
    if (filter === 'attention') return allSources.filter((src) => src.needsConfirmation);
    if (filter === 'verified') {
      return allSources.filter((src) => src.effectiveStatus === 'verified' && src.isOfficial);
    }
    if (filter === 'missing') {
      return allSources.filter(
        (src) => src.effectiveStatus === 'missing' || src.effectiveStatus === 'unavailable' || !src.hasUsableLink,
      );
    }
    return allSources;
  }, [allSources, filter]);

  return (
    <div className="ssc-panel-stack">
      <div className="ssc-filter-bar" role="group" aria-label="Filter official sources">
        <span className="ssc-filter-bar__label">Filter sources:</span>
        {[
          { id: 'all', label: `All (${allSources.length})` },
          {
            id: 'attention',
            label: `Needs attention (${allSources.filter((s) => s.needsConfirmation).length})`,
          },
          {
            id: 'verified',
            label: `Fresh official (${allSources.filter((s) => s.effectiveStatus === 'verified' && s.isOfficial).length})`,
          },
          {
            id: 'missing',
            label: `Missing / unavailable (${
              allSources.filter(
                (s) => s.effectiveStatus === 'missing' || s.effectiveStatus === 'unavailable' || !s.hasUsableLink,
              ).length
            })`,
          },
        ].map((option) => (
          <button
            key={option.id}
            type="button"
            className={`ssc-chip${filter === option.id ? ' ssc-chip--active' : ''}`}
            aria-pressed={filter === option.id}
            onClick={() => setFilter(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {visibleSources.length === 0 ? (
        <div className="ssc-empty-inline" role="status">
          No source records match this filter.
        </div>
      ) : (
        <div className="ssc-sources-grid">
          {visibleSources.map((source) => {
            const safeUrl = source.displayUrl ? safeHttpUrl(source.displayUrl) : '';
            return (
              <article key={`${source.schemeId}-${source.id}`} className="ssc-card ssc-source-card">
                <header className="ssc-source-card__head">
                  <StatusBadge
                    status={source.effectiveStatus}
                    label={source.statusMeta.label}
                    tone={source.statusMeta.tone}
                  />
                  <span className="ssc-eyebrow-sm">{source.jurisdictionLabel}</span>
                </header>
                <h3>{source.title}</h3>
                <p className="ssc-cell__note">
                  {source.schemeName} · {source.authority}
                </p>
                {safeUrl ? (
                  <p className="ssc-source-card__url">
                    <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="ssc-source-link">
                      <span>{safeUrl}</span>
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  </p>
                ) : (
                  <p className="ssc-source-missing">
                    Source URL unavailable or suppressed. Confirm directly with the issuing department.
                  </p>
                )}
                <dl className="ssc-dl">
                  <div>
                    <dt>Effective date</dt>
                    <dd>
                      {source.effectiveFrom || 'Not stated'}
                      {source.effectiveFrom && source.datePrecision === 'month' ? ' (month-level)' : ''}
                    </dd>
                  </div>
                  <div>
                    <dt>Last verified</dt>
                    <dd>{source.lastVerifiedAt || 'Unknown'}</dd>
                  </div>
                  <div>
                    <dt>Locator</dt>
                    <dd>{source.locator || 'Not recorded'}</dd>
                  </div>
                </dl>
                {source.note && <p>{source.note}</p>}
                {source.warnings.length > 0 && (
                  <ul className="ssc-warning-list">
                    {source.warnings.map((warning, idx) => (
                      <li key={`${source.id}-w-${idx}`}>{warning}</li>
                    ))}
                  </ul>
                )}
                {isOffline && safeUrl && (
                  <p className="ssc-cell__note">Offline: external official portal links may not open.</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ReviewStepsAndDraftPanel({
  selectedSchemes,
  checks,
  storageMessage,
  onToggleCheck,
  onClearChecks,
  onAddDraftUpdate,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [form, setForm] = useState({
    schemeId: selectedSchemes[0]?.id || '',
    criterionId: CRITERION_DIMENSIONS[1].id,
    sourceTitle: '',
    sourceUrl: '',
    revisionDate: '',
    note: '',
  });
  const [errors, setErrors] = useState({});
  const [savedBanner, setSavedBanner] = useState('');

  const requiredCount = PLAIN_LANGUAGE_STEPS.filter((step) => step.required).length;
  const requiredChecked = PLAIN_LANGUAGE_STEPS.filter(
    (step) => step.required && Boolean(checks[step.id]),
  ).length;

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = validateDraftUpdate(
      {
        ...form,
        schemeId: form.schemeId || selectedSchemes[0]?.id || '',
      },
      referenceDate,
    );

    if (!result.valid) {
      setErrors(result.errors);
      setSavedBanner('');
      return;
    }

    const scheme = selectedSchemes.find((s) => s.id === result.sanitized.schemeId);
    const dim = CRITERION_DIMENSIONS.find((d) => d.id === result.sanitized.criterionId);
    onAddDraftUpdate({
      id: `draft-${Date.now()}`,
      ...result.sanitized,
      schemeName: scheme?.name || result.sanitized.schemeId,
      dimensionLabel: dim?.label || result.sanitized.criterionId,
      status: 'unverified_draft',
    });
    setErrors({});
    setSavedBanner('Saved unofficial source review note for this session only.');
    setForm((prev) => ({
      ...prev,
      sourceTitle: '',
      sourceUrl: '',
      revisionDate: '',
      note: '',
    }));
  };

  return (
    <div className="ssc-panel-stack">
      <section className="ssc-card" aria-labelledby="ssc-steps-heading">
        <header className="ssc-card__header">
          <div>
            <p className="ssc-eyebrow-sm">Plain-language review checklist</p>
            <h3 id="ssc-steps-heading">Steps before acting on any state scheme rule</h3>
          </div>
          <button
            type="button"
            className="ssc-btn ssc-btn--secondary"
            onClick={onClearChecks}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Clear checklist</span>
          </button>
        </header>
        <p className="ssc-helper-text">
          Only checkbox ticks are saved in this browser tab. No personal details are asked or sent.
        </p>
        <p role="status" aria-live="polite" className="ssc-status-line">
          {requiredChecked} of {requiredCount} required review steps checked.
          {storageMessage ? ` ${storageMessage}` : ''}
        </p>

        <ol className="ssc-steps-list">
          {PLAIN_LANGUAGE_STEPS.map((step) => (
            <li key={step.id} className="ssc-step-item">
              <label className="ssc-step-label">
                <input
                  type="checkbox"
                  checked={Boolean(checks[step.id])}
                  onChange={() => onToggleCheck(step.id)}
                />
                <span>
                  <strong>
                    {step.order}. {step.title}
                  </strong>{' '}
                  <span className="ssc-row-flag">
                    {step.required ? 'Required for review' : 'Optional'}
                  </span>
                  <span className="ssc-step-detail">{step.detail}</span>
                </span>
              </label>
            </li>
          ))}
        </ol>
      </section>

      <section className="ssc-card" aria-labelledby="ssc-draft-heading">
        <header className="ssc-card__header">
          <div>
            <p className="ssc-eyebrow-sm">Session-only contributor / reviewer note</p>
            <h3 id="ssc-draft-heading">Log a source link and revision date (local draft)</h3>
          </div>
          <span className="ssc-badge ssc-badge--warning">Unofficial · Local only</span>
        </header>
        <p className="ssc-helper-text">{SAFEGUARD_NOTICES.privacy}</p>

        <form onSubmit={handleSubmit} noValidate className="ssc-form">
          <div className="ssc-form-grid">
            <div className="ssc-field">
              <label htmlFor="ssc-draft-scheme">State scheme</label>
              <select
                id="ssc-draft-scheme"
                value={form.schemeId || selectedSchemes[0]?.id || ''}
                onChange={(e) => setForm((prev) => ({ ...prev, schemeId: e.target.value }))}
                aria-invalid={Boolean(errors.schemeId)}
              >
                {selectedSchemes.map((scheme) => (
                  <option key={scheme.id} value={scheme.id}>
                    {scheme.name} ({scheme.jurisdictionLabel})
                  </option>
                ))}
              </select>
              {errors.schemeId && <p className="ssc-field-error" role="alert">{errors.schemeId}</p>}
            </div>

            <div className="ssc-field">
              <label htmlFor="ssc-draft-criterion">Eligibility topic</label>
              <select
                id="ssc-draft-criterion"
                value={form.criterionId}
                onChange={(e) => setForm((prev) => ({ ...prev, criterionId: e.target.value }))}
                aria-invalid={Boolean(errors.criterionId)}
              >
                {CRITERION_DIMENSIONS.map((dim) => (
                  <option key={dim.id} value={dim.id}>
                    {dim.label}
                  </option>
                ))}
              </select>
              {errors.criterionId && <p className="ssc-field-error" role="alert">{errors.criterionId}</p>}
            </div>

            <div className="ssc-field">
              <label htmlFor="ssc-draft-title">Official document or portal title</label>
              <input
                id="ssc-draft-title"
                type="text"
                value={form.sourceTitle}
                onChange={(e) => setForm((prev) => ({ ...prev, sourceTitle: e.target.value }))}
                placeholder="e.g., State WCD circular summary"
                aria-invalid={Boolean(errors.sourceTitle)}
              />
              {errors.sourceTitle && <p className="ssc-field-error" role="alert">{errors.sourceTitle}</p>}
            </div>

            <div className="ssc-field">
              <label htmlFor="ssc-draft-url">Official HTTPS URL (.gov.in / .nic.in)</label>
              <input
                id="ssc-draft-url"
                type="url"
                value={form.sourceUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, sourceUrl: e.target.value }))}
                placeholder="https://example.gov.in/"
                aria-invalid={Boolean(errors.sourceUrl)}
              />
              {errors.sourceUrl && <p className="ssc-field-error" role="alert">{errors.sourceUrl}</p>}
            </div>

            <div className="ssc-field">
              <label htmlFor="ssc-draft-date">Revision date (YYYY-MM-DD)</label>
              <input
                id="ssc-draft-date"
                type="text"
                inputMode="numeric"
                value={form.revisionDate}
                onChange={(e) => setForm((prev) => ({ ...prev, revisionDate: e.target.value }))}
                placeholder="2026-12-15"
                aria-invalid={Boolean(errors.revisionDate)}
              />
              {errors.revisionDate && <p className="ssc-field-error" role="alert">{errors.revisionDate}</p>}
            </div>
          </div>

          <div className="ssc-field">
            <label htmlFor="ssc-draft-note">Plain-language summary of change or conflict (no personal data)</label>
            <textarea
              id="ssc-draft-note"
              rows={3}
              value={form.note}
              onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
              placeholder="Summarize only the published rule change or discrepancy to verify."
              aria-invalid={Boolean(errors.note)}
            />
            {errors.note && <p className="ssc-field-error" role="alert">{errors.note}</p>}
          </div>

          {errors.privacy && (
            <div className="ssc-alert ssc-alert--danger" role="alert">
              {errors.privacy}
            </div>
          )}

          {savedBanner && (
            <div className="ssc-alert ssc-alert--success" role="status" aria-live="polite">
              {savedBanner}
            </div>
          )}

          <div className="ssc-form-actions">
            <button type="submit" className="ssc-btn ssc-btn--primary">
              Record local source note
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
