/**
 * @file HubPanels.jsx
 * @description Modular accessible tab panels and provenance box for the
 * Government Scheme Beneficiary Data Correction and Identity Mismatch Hub (#7334).
 */

import { GLOSSARY, HUB_META } from './catalog.js';
import { safeHttpUrl } from './privacy.js';

export function VerificationBadge({ tag = 'UNVERIFIED' }) {
  return <span className={`bdc-badge bdc-badge--${tag}`}>[{tag}]</span>;
}

export function ProvenanceBox({ jurisdiction, lastReviewed, sources = [] }) {
  const primarySources = sources.slice(0, 3);
  return (
    <aside className="bdc-banner bdc-banner--info" aria-label="Point-of-Use Provenance">
      <strong>Point-of-Use Provenance:</strong>{' '}
      Jurisdiction: <strong>{jurisdiction?.name || 'Central / All-India Baseline'}</strong>{' '}
      · Last verified: <strong>{lastReviewed}</strong>{' '}
      <VerificationBadge tag={jurisdiction?.tag || 'VERIFIED'} />
      <p className="bdc-meta-line">{HUB_META.noLiveIntegrationNotice}</p>
      {primarySources.length > 0 && (
        <p className="bdc-meta-line">
          Key official sources:{' '}
          {primarySources.map((src, idx) => (
            <span key={src.id}>
              {idx > 0 ? ' · ' : ''}
              {src.safeUrl ? (
                <a
                  href={src.safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bdc-link"
                >
                  {src.authority}
                </a>
              ) : (
                src.authority
              )}
            </span>
          ))}
        </p>
      )}
    </aside>
  );
}

export function RoutingPanel({ plan }) {
  const { mismatch, scheme, jurisdiction, agencies, warnings, channelGuidance, schemeMismatchNote } =
    plan;
  const schemeUrl = safeHttpUrl(scheme.portalUrl);
  const statePortalUrl = safeHttpUrl(jurisdiction.statePortalUrl);

  return (
    <section className="bdc-panel" aria-labelledby="routing-heading">
      <div className="bdc-panel__header">
        <h2 id="routing-heading">Authoritative Agency Routing &amp; Order of Fixes</h2>
        <VerificationBadge tag={jurisdiction.tag} />
      </div>

      <p>{mismatch.plainExplanation}</p>

      <div className="bdc-banner bdc-banner--success" role="note">
        <strong>Golden Rule:</strong> {mismatch.goldenRule}
      </div>

      {warnings.map((w) => (
        <div
          key={w.id}
          className={`bdc-banner bdc-banner--${w.level === 'alert' ? 'alert' : w.level === 'warning' ? 'warning' : 'info'}`}
          role={w.level === 'alert' ? 'alert' : 'note'}
        >
          <strong>{w.title}</strong> <VerificationBadge tag={w.tag} />
          <div>{w.message}</div>
        </div>
      ))}

      <h3>Scheme-specific note: {scheme.name}</h3>
      <p>
        {schemeMismatchNote}{' '}
        {schemeUrl && (
          <a href={schemeUrl} target="_blank" rel="noopener noreferrer" className="bdc-link">
            Open official scheme portal ({scheme.portalUrl})
          </a>
        )}
      </p>
      <p className="bdc-meta-line">
        Scheme implementing office: {scheme.authorityLabel} · Last verified: {scheme.lastVerified}{' '}
        <VerificationBadge tag={scheme.tag} />
      </p>

      <h3>Jurisdiction channel: {jurisdiction.name}</h3>
      <p>
        <strong>Local office:</strong> {jurisdiction.localOfficeHint}
        <br />
        <strong>State / UT portal:</strong>{' '}
        {statePortalUrl ? (
          <a href={statePortalUrl} target="_blank" rel="noopener noreferrer" className="bdc-link">
            {jurisdiction.statePortalLabel}
          </a>
        ) : (
          jurisdiction.statePortalLabel
        )}
      </p>
      <p className="bdc-meta-line">
        <strong>Fee note:</strong> {jurisdiction.cscFeeNote}
      </p>

      <h3>Selected submission channel: {channelGuidance.title}</h3>
      <p>{channelGuidance.note}</p>
      <p className="bdc-meta-line">
        <strong>Fee reminder:</strong> {channelGuidance.feeReminder}
      </p>

      <h3>Who Can vs Cannot Change This Record</h3>
      <div className="bdc-card-grid">
        {agencies.map((agency, idx) => (
          <article key={agency.id} className="bdc-card">
            <div className="bdc-card__top">
              <strong>
                {idx + 1}. {agency.name}
              </strong>
              <VerificationBadge tag={agency.feeTag} />
            </div>
            <p className="bdc-meta-line">{agency.level}</p>
            <p>
              <strong>Official fee:</strong> {agency.feeSummary}
            </p>
            <p>
              <strong>Key limit / rule:</strong> {agency.limitSummary}
            </p>
            <p className="bdc-meta-line">
              <strong>Cannot change:</strong> {agency.cannotChange.join('; ')}
            </p>
            <p className="bdc-meta-line">
              Last verified: {agency.lastVerified} ·{' '}
              {agency.sources.map((src, sIdx) => (
                <span key={src.id}>
                  {sIdx > 0 ? ', ' : ''}
                  <a
                    href={src.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bdc-link"
                  >
                    {src.title}
                  </a>
                </span>
              ))}
            </p>
          </article>
        ))}
      </div>

      <h3>Recommended correction sequence</h3>
      <ol className="bdc-ordered-list">
        {mismatch.correctionOrder.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </ol>

      <h3>Common mistakes to avoid</h3>
      <ul className="bdc-ordered-list">
        {mismatch.commonTraps.map((trap, i) => (
          <li key={i}>{trap}</li>
        ))}
      </ul>
    </section>
  );
}

export function ChecklistPanel({ checklist, checkedDocIds, onToggleDoc }) {
  const completedCount = checklist.filter((item) => checkedDocIds.includes(item.id)).length;
  return (
    <section className="bdc-panel" aria-labelledby="checklist-heading">
      <div className="bdc-panel__header">
        <h2 id="checklist-heading">Evidence &amp; Document Preparation Checklist</h2>
        <span className="bdc-counter" aria-live="polite">
          {completedCount} / {checklist.length} ready
        </span>
      </div>
      <p className="bdc-meta-line">
        Do not upload scans here. Use this checklist to prepare originals and self-attested/masked
        copies before visiting an official portal, Aadhaar Seva Kendra, or bank branch.
      </p>
      <ul className="bdc-checklist">
        {checklist.map((item) => {
          const checked = checkedDocIds.includes(item.id);
          return (
            <li key={item.id}>
              <label className="bdc-check">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleDoc(item.id)}
                />
                <span>
                  {item.label}{' '}
                  <strong>{item.required ? '(Core requirement)' : '(Conditional / Helpful)'}</strong>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function FollowUpPanel({ followUpSteps, checkedStepIds, onToggleStep }) {
  const completedCount = followUpSteps.filter((step) => checkedStepIds.includes(step.id)).length;
  return (
    <section className="bdc-panel" aria-labelledby="followup-heading">
      <div className="bdc-panel__header">
        <h2 id="followup-heading">Clear Follow-Up &amp; Verification Steps</h2>
        <span className="bdc-counter" aria-live="polite">
          {completedCount} / {followUpSteps.length} done
        </span>
      </div>
      <p className="bdc-meta-line">
        Civic Help Setu does not query live government databases. Complete each verification step
        directly on the official portal and keep dated acknowledgement slips.
      </p>
      <ul className="bdc-checklist">
        {followUpSteps.map((step) => {
          const checked = checkedStepIds.includes(step.id);
          return (
            <li key={step.id}>
              <label className="bdc-check">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleStep(step.id)}
                />
                <span>
                  <strong>{step.stage}:</strong> {step.label}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function SafetyPanel({ rules }) {
  return (
    <section className="bdc-panel" aria-labelledby="safety-heading">
      <h2 id="safety-heading">Credential Safety &amp; Anti-Fraud Safeguards</h2>
      <div className="bdc-banner bdc-banner--alert" role="alert">
        <strong>Strict Warning:</strong> {HUB_META.credentialWarning}
      </div>
      <div className="bdc-card-grid">
        {rules.map((rule) => (
          <article key={rule.id} className="bdc-card bdc-card--warning">
            <h3>{rule.title}</h3>
            <p>{rule.detail}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function EscalationPanel({ escalation }) {
  return (
    <section className="bdc-panel" aria-labelledby="escalation-heading">
      <h2 id="escalation-heading">Free Official Escalation &amp; Grievance Pathways</h2>
      <p className="bdc-meta-line">{escalation.safeSubmissionHint}</p>
      <div className="bdc-card-grid">
        {escalation.channels.map((ch) => (
          <article key={ch.id} className="bdc-card">
            <p className="bdc-meta-line">{ch.level}</p>
            <h3>{ch.name}</h3>
            <p>
              <strong>Official filing fee:</strong> {ch.cost}
            </p>
            <p>{ch.note}</p>
            {ch.url && (
              <p>
                <a
                  href={ch.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bdc-link"
                >
                  Open official portal ({ch.url})
                </a>
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export function SourcesPanel({ sources, lastReviewed }) {
  return (
    <section className="bdc-panel" aria-labelledby="sources-heading">
      <div className="bdc-panel__header">
        <h2 id="sources-heading">Official Sources, Jurisdictions &amp; Verification Dates</h2>
        <span className="bdc-counter">Reviewed: {lastReviewed}</span>
      </div>
      <p className="bdc-meta-line">
        Sources older than 90 days are automatically downgraded from [VERIFIED] to [UNVERIFIED].
        Time-bound windows past their <code>validUntil</code> date are flagged [EXPIRED].
      </p>
      {sources.map((src) => (
        <div key={src.id} className="bdc-source-row">
          <div className="bdc-card__top">
            <strong>{src.title}</strong>
            <VerificationBadge tag={src.freshness.status} />
          </div>
          <p className="bdc-meta-line">
            Authority: {src.authority} · Jurisdiction: {src.jurisdiction} · Last verified:{' '}
            {src.lastVerified}
            {src.validUntil ? ` · Valid until: ${src.validUntil}` : ''}
          </p>
          <p>{src.summary}</p>
          {src.safeUrl && (
            <a href={src.safeUrl} target="_blank" rel="noopener noreferrer" className="bdc-link">
              {src.safeUrl}
            </a>
          )}
        </div>
      ))}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="bdc-panel" aria-labelledby="glossary-heading">
      <h2 id="glossary-heading">Plain-Language Glossary</h2>
      {GLOSSARY.map((item) => (
        <div key={item.term}>
          <p className="bdc-glossary-term">{item.term}</p>
          <p className="bdc-glossary-def">{item.definition}</p>
        </div>
      ))}
    </section>
  );
}
