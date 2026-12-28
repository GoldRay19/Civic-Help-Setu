/**
 * @file CrossStateEligibilityPanels.jsx
 * @description Modular, accessible presentation panels for the Cross-State
 * Civic Service Eligibility Rules and Jurisdiction Engine (#7339).
 */

import { isOfficialUrl } from './schema.js';

export function StatusBadge({ badge, labelOverride }) {
  if (!badge) return null;
  const tone = badge.tone || 'muted';
  return (
    <span className={`csre-badge csre-badge--${tone}`}>
      <span className="csre-badge__code">{badge.code}</span>{' '}
      <span>{labelOverride || badge.label}</span>
    </span>
  );
}

export function OfficialSourceLink({ source }) {
  if (!source) {
    return <span className="csre-muted">Official source unavailable</span>;
  }
  const safeUrl = source.url && isOfficialUrl(source.url) ? source.url : null;
  return (
    <div className="csre-provenance">
      <StatusBadge badge={source.badge} />
      <span className="csre-provenance__meta">
        <strong>{source.authority}</strong>
        {source.jurisdictionLabel ? ` · ${source.jurisdictionLabel}` : ''}
        {source.lastVerifiedAt ? ` · Last verified: ${source.lastVerifiedAt}` : ' · Last verified: unknown'}
        {typeof source.ageDays === 'number' ? ` (${source.ageDays}d ago)` : ''}
      </span>
      {safeUrl ? (
        <a
          className="csre-source-link"
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {source.title} (opens official portal)
        </a>
      ) : (
        <span className="csre-muted">{source.title}</span>
      )}
    </div>
  );
}

export function OutcomeBanner({ evaluation, headingRef }) {
  if (!evaluation) return null;
  const tone = evaluation.outcomeMeta?.tone || 'muted';
  return (
    <section
      aria-labelledby="csre-outcome-heading"
      className={`csre-outcome csre-outcome--${tone}`}
      role="status"
      aria-live="polite"
    >
      <div className="csre-outcome__header">
        <h2 id="csre-outcome-heading" ref={headingRef} tabIndex={-1}>
          {evaluation.outcomeMeta?.label || evaluation.outcome}
        </h2>
        <span className="csre-pill">Advisory Only · Not a Government Decision</span>
      </div>
      <p className="csre-outcome__summary">{evaluation.outcomeMeta?.summary}</p>
      <dl className="csre-context-grid">
        <div>
          <dt>Service</dt>
          <dd>{evaluation.service?.title || 'Unavailable'}</dd>
        </div>
        <div>
          <dt>Resolved Jurisdiction</dt>
          <dd>{evaluation.jurisdiction?.label || 'Unresolved'}</dd>
        </div>
        <div>
          <dt>Effective Date Checked</dt>
          <dd>{evaluation.asOfDate}</dd>
        </div>
        <div>
          <dt>Live Portal Status</dt>
          <dd>Not integrated (offline static rules)</dd>
        </div>
      </dl>
    </section>
  );
}

export function PolicyDetailGrid({ details = {} }) {
  const rows = [
    { key: 'fee', label: 'Fee / Charges' },
    { key: 'deadline', label: 'Deadline / Statutory Timeline' },
    { key: 'authority', label: 'Responsible Authority' },
    { key: 'portal', label: 'Official Portal / Routing' },
  ];

  return (
    <section aria-labelledby="csre-details-heading" className="csre-panel">
      <h2 id="csre-details-heading">Jurisdiction-Routed Service Details &amp; Provenance</h2>
      <div className="csre-detail-grid">
        {rows.map(({ key, label }) => {
          const item = details[key];
          if (!item) return null;
          const isMissing = item.value === null || item.value === undefined || item.value === '';
          const portalUrl = key === 'portal' && isOfficialUrl(item.value) ? item.value : null;

          return (
            <article key={key} className="csre-detail-card">
              <div className="csre-detail-card__top">
                <h3>{label}</h3>
                <StatusBadge badge={item.badge} />
              </div>
              <p className="csre-detail-card__value">
                {isMissing ? (
                  <em>Not published / not locally verified — confirm at official portal.</em>
                ) : portalUrl ? (
                  <a href={portalUrl} target="_blank" rel="noopener noreferrer" className="csre-source-link">
                    {portalUrl}
                  </a>
                ) : (
                  item.value
                )}
              </p>
              <p className="csre-detail-card__note">{item.note}</p>
              {item.scopeLabel && (
                <p className="csre-detail-card__scope">
                  Applied from: <strong>{item.scopeLabel}</strong>
                  {item.layerTitle ? ` (${item.layerTitle})` : ''}
                </p>
              )}
              {Array.isArray(item.competingClaims) && item.competingClaims.length > 0 && (
                <div className="csre-conflicts-inline">
                  <p className="csre-conflicts-inline__title">Competing official claims:</p>
                  <ul>
                    {item.competingClaims.map((cc, idx) => (
                      <li key={idx}>
                        <span>{cc.claim}</span>
                        {cc.source && <OfficialSourceLink source={cc.source} />}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <OfficialSourceLink source={item.source} />
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function ConflictAndGapPanel({ conflicts = [], dataGaps = [], overrides = [] }) {
  if (conflicts.length === 0 && dataGaps.length === 0 && overrides.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="csre-gaps-heading" className="csre-panel">
      <h2 id="csre-gaps-heading">Data Gaps, Conflicts &amp; Layer Overrides</h2>

      {conflicts.length > 0 && (
        <div className="csre-callout csre-callout--warn" role="note">
          <h3>Conflicts Requiring Official Verification ({conflicts.length})</h3>
          <ul>
            {conflicts.map((conflict, idx) => (
              <li key={idx}>
                <strong>{conflict.field}:</strong> {conflict.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {dataGaps.length > 0 && (
        <div className="csre-subsection">
          <h3>Missing, Stale, Expired, or Upcoming Information ({dataGaps.length})</h3>
          <ul className="csre-gap-list">
            {dataGaps.map((gap, idx) => (
              <li key={idx}>
                <StatusBadge badge={gap.badge} />{' '}
                <span>
                  <strong>{gap.field}:</strong> {gap.message}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {overrides.length > 0 && (
        <div className="csre-subsection">
          <h3>Specificity Precedence Overrides ({overrides.length})</h3>
          <p className="csre-muted">
            Higher-specificity active layers overrode broader baseline entries as shown below.
          </p>
          <div className="csre-table-wrap">
            <table className="csre-table">
              <thead>
                <tr>
                  <th scope="col">Field</th>
                  <th scope="col">Broader Layer Overridden</th>
                  <th scope="col">Applied Layer</th>
                </tr>
              </thead>
              <tbody>
                {overrides.map((ov, idx) => (
                  <tr key={idx}>
                    <td>{ov.field}</td>
                    <td>
                      {ov.overriddenScope}
                      {ov.overriddenValue ? `: ${ov.overriddenValue}` : ' (not specified)'}
                    </td>
                    <td>
                      <strong>{ov.winningScope}</strong>
                      {ov.winningValue ? `: ${ov.winningValue}` : ' (not specified)'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

export function ExplanationTracePanel({ criterionTrace = [] }) {
  if (criterionTrace.length === 0) return null;

  const labelFor = (status) => {
    if (status === 'met') return { code: '[MET]', label: 'Appears met', tone: 'ok' };
    if (status === 'not_met') return { code: '[NOT MET]', label: 'Not met', tone: 'warn' };
    return { code: '[NEEDED]', label: 'Needs information', tone: 'muted' };
  };

  return (
    <section aria-labelledby="csre-trace-heading" className="csre-panel">
      <h2 id="csre-trace-heading">Plain-Language Rule Explanation Trace</h2>
      <ul className="csre-trace-list">
        {criterionTrace.map((item) => {
          const badge = labelFor(item.status);
          return (
            <li key={`${item.layerId}-${item.id}`} className="csre-trace-item">
              <div className="csre-trace-item__head">
                <StatusBadge badge={badge} />
                <span className="csre-scope-tag">{item.scopeLabel}</span>
              </div>
              <p className="csre-trace-item__text">{item.text}</p>
              <OfficialSourceLink source={item.source} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function LayerPrecedencePanel({ layers }) {
  if (!layers) return null;
  const active = layers.active || [];
  const expired = layers.expired || [];
  const notYetEffective = layers.notYetEffective || [];

  return (
    <section aria-labelledby="csre-layers-heading" className="csre-panel">
      <h2 id="csre-layers-heading">Applied Rule Layers (Precedence Order)</h2>
      {active.length === 0 ? (
        <p className="csre-muted">No active layers matched this jurisdiction and date.</p>
      ) : (
        <ol className="csre-layer-list">
          {active.map((layer) => (
            <li key={layer.id} className="csre-layer-item">
              <div className="csre-layer-item__top">
                <strong>{layer.title}</strong>
                <span className="csre-scope-tag">{layer.scopeLabel}</span>
              </div>
              <p className="csre-muted">
                Effective: {layer.effectiveFrom}
                {layer.effectiveTo ? ` to ${layer.effectiveTo}` : ' onwards (no end date printed)'}
              </p>
              <OfficialSourceLink source={layer.source} />
            </li>
          ))}
        </ol>
      )}

      {(expired.length > 0 || notYetEffective.length > 0) && (
        <div className="csre-subsection">
          <h3>Excluded Out-of-Window Layers</h3>
          <ul className="csre-gap-list">
            {expired.map((layer) => (
              <li key={layer.id}>
                <StatusBadge badge={{ code: '[EXPIRED]', label: 'Excluded', tone: 'danger' }} />{' '}
                <strong>{layer.title}</strong> (ended {layer.effectiveTo})
              </li>
            ))}
            {notYetEffective.map((layer) => (
              <li key={layer.id}>
                <StatusBadge badge={{ code: '[UPCOMING]', label: 'Not Yet Active', tone: 'muted' }} />{' '}
                <strong>{layer.title}</strong> (starts {layer.effectiveFrom})
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function EvidenceChecklistPanel({ items = [], checkedMap = {}, onToggle }) {
  return (
    <section aria-labelledby="csre-checklist-heading" className="csre-panel">
      <h2 id="csre-checklist-heading">Evidence &amp; Document Readiness Checklist</h2>
      <p className="csre-muted">
        Checkboxes stay strictly in your browser to help you prepare. File uploads are disabled for privacy.
      </p>
      {items.length === 0 ? (
        <p className="csre-muted">No document checklist entries are indexed for this selection.</p>
      ) : (
        <ul className="csre-checklist">
          {items.map((item) => {
            const checked = Boolean(checkedMap[item.id]);
            const inputId = `csre-doc-${item.id}`;
            return (
              <li key={item.id} className="csre-checklist__item">
                <div className="csre-checklist__row">
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggle(item.id)}
                  />
                  <label htmlFor={inputId}>
                    <span>{item.label}</span>{' '}
                    <span className="csre-scope-tag">
                      {item.required ? 'Required' : 'If applicable'} · {item.appliesTo || item.scopeLabel}
                    </span>
                  </label>
                </div>
                <OfficialSourceLink source={item.source} />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function FollowUpStepsPanel({ steps = [], appealPaths = [] }) {
  return (
    <section aria-labelledby="csre-followup-heading" className="csre-panel">
      <h2 id="csre-followup-heading">Follow-Up &amp; Official Escalation Steps</h2>
      {steps.length === 0 ? (
        <p className="csre-muted">No specific follow-up steps indexed for this selection.</p>
      ) : (
        <ol className="csre-steps">
          {steps.map((step, idx) => (
            <li key={idx}>
              <p>{step.text}</p>
              <span className="csre-muted">Source scope: {step.scopeLabel}</span>
            </li>
          ))}
        </ol>
      )}
      {appealPaths.length > 0 && (
        <div className="csre-callout csre-callout--info">
          <h3>Official Review / Appeal / Grievance Path</h3>
          {appealPaths.map((ap, idx) => (
            <div key={idx} className="csre-appeal-item">
              <p>{ap.text}</p>
              <OfficialSourceLink source={ap.source} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
