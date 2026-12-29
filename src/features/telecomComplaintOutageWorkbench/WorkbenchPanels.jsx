/**
 * Modular, accessible UI panels for the Telecom Complaint Escalation &
 * Network Outage Evidence Workbench (#6078).
 *
 * All dynamic text is rendered as React children (zero raw HTML injection).
 * Every interactive control has an explicit associated `<label>`.
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions.js';
import {
  ACTOR_ROLES,
  APPEAL_STATES,
  BILLING_DISPUTE_CATEGORIES,
  BILLING_DISPUTE_STATUSES,
  CITIZEN_JOURNEY_STEPS,
  JURISDICTION_LEVELS,
  OFFICIAL_GLOSSARY,
  OUTAGE_IMPACT_TYPES,
  PRIVACY_NOTICE,
  RELATED_CIVIC_TOOLS,
  SERVICE_TYPES,
  TICKET_RESPONSES,
  VERIFICATION_STATUSES,
} from './catalog.js';
import { sanitizeSourceUrl } from './privacy.js';
import {
  buildEscalationGuidance,
  buildEvidenceChronology,
  computeChecklistProgress,
  computeOutageSummary,
  evaluateSourceHealth,
} from './workbenchEngine.js';

function statusBadgeClass(status) {
  if (status === 'verified') return 'tcow-pill tcow-pill--ok';
  if (status === 'conflicting' || status === 'unavailable') return 'tcow-pill tcow-pill--danger';
  return 'tcow-pill tcow-pill--warn';
}

function cardVariantClass(health, isSynthetic) {
  if (health.flags.includes('conflicting') || health.flags.includes('unavailable')) {
    return 'tcow-card tcow-card--danger';
  }
  if (isSynthetic || health.needsReview) return 'tcow-card tcow-card--warn';
  return 'tcow-card tcow-card--official';
}

export function SourcesAndRoutesPanel({
  records,
  caseData,
  conflicts,
  referenceDate,
  messages,
}) {
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = records.filter((rec) => {
    if (levelFilter !== 'all' && rec.jurisdiction?.level !== levelFilter) return false;
    if (statusFilter !== 'all' && rec.verificationStatus !== statusFilter) return false;
    return true;
  });

  const guidance = buildEscalationGuidance(caseData, records);

  return (
    <div id="tcow-panel-sources" role="tabpanel" aria-labelledby="tcow-tab-sources">
      {conflicts.length > 0 && (
        <aside className="tcow-conflict" aria-labelledby="tcow-conflict-heading">
          <h2 id="tcow-conflict-heading">{messages.conflictHeading}</h2>
          <p>
            TRAI’s Fourth Amendment (07 of 2026, effective 2 December 2026) substitutes <strong>15 days</strong> for
            the Regulation 9(3) appeal period, whereas the TRAI complaint FAQ page still displays{' '}
            <strong>30 days</strong>. Do not rely on the older FAQ deadline; verify the current rule and
            your provider’s circle instructions directly. This workbench never computes a binding filing deadline.
          </p>
          <ul>
            {conflicts.map((c) => (
              <li key={c.topicKey}>{c.summary}</li>
            ))}
          </ul>
        </aside>
      )}

      <section className="tcow-panel" aria-labelledby="tcow-next-heading">
        <h2 id="tcow-next-heading">Jurisdiction-separated escalation routes</h2>
        <p className="tcow-notice">
          <strong>Guidance hint (not legal advice):</strong> {guidance.currentHint}
        </p>
        <p className="tcow-muted">
          Rules from central regulators, state/telecom circles, district commissions, municipal desks, and
          telecom providers are kept separate below — never combine them into one unqualified checklist.
        </p>
        {guidance.routes.map((route) => {
          const jur = JURISDICTION_LEVELS.find((j) => j.id === route.jurisdictionLevel);
          return (
            <article key={route.id} className="tcow-card tcow-card--official">
              <div className="tcow-badges">
                <span className="tcow-pill">Step {route.order}</span>
                <span className="tcow-pill">{jur?.label || route.jurisdictionLevel}</span>
                <span className={statusBadgeClass(route.sourceStatus)}>
                  Source status: {route.sourceStatus}
                </span>
              </div>
              <h3>{route.authority}</h3>
              <p><strong>When to use:</strong> {route.whenToUse}</p>
              <p><strong>What to keep:</strong> {route.whatToKeep}</p>
              <p className="tcow-muted"><strong>Boundary caveat:</strong> {route.caveat}</p>
              {route.sourceUrl && (
                <p>
                  <a href={route.sourceUrl} target="_blank" rel="noopener noreferrer">
                    Open referenced portal / document (external)
                  </a>
                </p>
              )}
            </article>
          );
        })}
      </section>

      <section className="tcow-panel" aria-labelledby="tcow-registry-heading">
        <h2 id="tcow-registry-heading">Structured official sources &amp; illustrative records</h2>
        <div className="tcow-grid">
          <label className="tcow-field" htmlFor="tcow-level-filter">
            Filter by jurisdiction boundary
            <select
              id="tcow-level-filter"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
            >
              <option value="all">All jurisdictions</option>
              {JURISDICTION_LEVELS.map((j) => (
                <option key={j.id} value={j.id}>{j.label}</option>
              ))}
            </select>
          </label>
          <label className="tcow-field" htmlFor="tcow-status-filter">
            Filter by verification status
            <select
              id="tcow-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {VERIFICATION_STATUSES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </label>
        </div>
        <p className="tcow-muted" role="status">
          Showing {filtered.length} of {records.length} indexed records (reference date: {referenceDate}).
        </p>

        {filtered.length === 0 ? (
          <p className="tcow-muted">No records match the selected filters.</p>
        ) : (
          filtered.map((rec) => {
            const health = evaluateSourceHealth(rec, referenceDate);
            const urlInfo = sanitizeSourceUrl(rec.sourceUrl);
            const jurLabel =
              JURISDICTION_LEVELS.find((j) => j.id === rec.jurisdiction?.level)?.label ||
              rec.jurisdiction?.level;
            return (
              <article key={rec.id} className={cardVariantClass(health, rec.isSyntheticExample)}>
                <div className="tcow-badges">
                  <span className="tcow-pill">{jurLabel}</span>
                  <span className={statusBadgeClass(rec.verificationStatus)}>
                    {rec.verificationStatus}
                  </span>
                  <span className="tcow-pill">Freshness: {health.freshness}</span>
                  {rec.isSyntheticExample && (
                    <span className="tcow-pill tcow-pill--warn">
                      Synthetic illustrative example
                    </span>
                  )}
                  {health.flags.map((flag) => (
                    <span key={flag} className="tcow-pill tcow-pill--danger">Flag: {flag}</span>
                  ))}
                </div>
                <h3>{rec.title}</h3>
                <p>
                  <strong>Authority:</strong> {rec.issuingAuthority} ·{' '}
                  <strong>Jurisdiction:</strong> {rec.jurisdiction?.name}
                </p>
                <p>
                  <strong>Ref:</strong> {rec.sourceRef || 'Missing'} ·{' '}
                  <strong>Version:</strong> {rec.sourceVersion} ·{' '}
                  <strong>Published:</strong> {rec.publicationDate || 'Not shown'} ·{' '}
                  <strong>Effective:</strong> {rec.effectiveDate || 'Not separately stated'} ·{' '}
                  <strong>Last verified:</strong> {rec.lastVerifiedAt || 'Missing'}
                </p>
                <p>{rec.summary}</p>
                {urlInfo.valid ? (
                  <p>
                    <a href={urlInfo.displayUrl} target="_blank" rel="noopener noreferrer">
                      {urlInfo.url} (external HTTPS)
                    </a>
                  </p>
                ) : (
                  <p className="tcow-muted">Source URL missing or unavailable: {urlInfo.reason}</p>
                )}
                {health.reasons.length > 0 && (
                  <ul className="tcow-warn-list">
                    {health.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                )}
                {rec.versionHistory?.length > 0 && (
                  <details>
                    <summary>Version &amp; amendment history ({rec.versionHistory.length})</summary>
                    <ul>
                      {rec.versionHistory.map((v, idx) => (
                        <li key={`${rec.id}-vh-${idx}`}>
                          <strong>{v.version}</strong> ({v.status}) — Published:{' '}
                          {v.publicationDate || 'unknown'} · Effective: {v.effectiveDate || 'unknown'} ·{' '}
                          {v.note}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            );
          })
        )}
      </section>

      <section className="tcow-panel" aria-labelledby="tcow-related-heading">
        <h2 id="tcow-related-heading">Related Civic Help Setu tools</h2>
        <p className="tcow-muted">
          Use these existing specialized pages instead of duplicating workflows:
        </p>
        <div className="tcow-related">
          {RELATED_CIVIC_TOOLS.map((tool) => (
            <article key={tool.to} className="tcow-card">
              <Link to={tool.to}>{tool.label}</Link>
              <p className="tcow-muted">{tool.scope}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function OutageAndDocketsPanel({
  caseData,
  onUpdateContext,
  onAddWindow,
  onRemoveWindow,
  onAddTicket,
  onRemoveTicket,
  messages,
}) {
  const [windowDraft, setWindowDraft] = useState({
    start: '',
    end: '',
    impact: OUTAGE_IMPACT_TYPES[0],
    note: '',
  });
  const [windowFeedback, setWindowFeedback] = useState({ errors: [], warnings: [] });

  const [ticketDraft, setTicketDraft] = useState({
    docketRef: '',
    loggedAt: '',
    ackAt: '',
    promisedDate: '',
    response: TICKET_RESPONSES[0],
    replyAt: '',
    appeal: APPEAL_STATES[0],
    appealedAt: '',
    summary: '',
  });
  const [ticketFeedback, setTicketFeedback] = useState({ errors: [], warnings: [] });

  const outageSummary = computeOutageSummary(caseData.windows);

  function submitWindow(e) {
    e.preventDefault();
    const res = onAddWindow(windowDraft);
    if (!res.valid) {
      setWindowFeedback({ errors: res.errors, warnings: [] });
      return;
    }
    setWindowFeedback({
      errors: [],
      warnings: res.sensitiveFindings?.length
        ? [`Sensitive details were redacted (${res.sensitiveFindings.map((f) => f.label).join(', ')}).`]
        : [],
    });
    setWindowDraft({ start: '', end: '', impact: OUTAGE_IMPACT_TYPES[0], note: '' });
  }

  function submitTicket(e) {
    e.preventDefault();
    const res = onAddTicket(ticketDraft);
    if (!res.valid) {
      setTicketFeedback({ errors: res.errors, warnings: [] });
      return;
    }
    const warns = [...(res.warnings || [])];
    if (res.sensitiveFindings?.length) {
      warns.push(
        `Sensitive details were redacted (${res.sensitiveFindings.map((f) => f.label).join(', ')}).`,
      );
    }
    setTicketFeedback({ errors: [], warnings: warns });
    setTicketDraft({
      docketRef: '',
      loggedAt: '',
      ackAt: '',
      promisedDate: '',
      response: TICKET_RESPONSES[0],
      replyAt: '',
      appeal: APPEAL_STATES[0],
      appealedAt: '',
      summary: '',
    });
  }

  return (
    <div id="tcow-panel-outage" role="tabpanel" aria-labelledby="tcow-tab-outage">
      <section className="tcow-panel" aria-labelledby="tcow-ctx-heading">
        <h2 id="tcow-ctx-heading">1. Provider &amp; jurisdiction context</h2>
        <p className="tcow-muted">{PRIVACY_NOTICE}</p>
        <div className="tcow-grid">
          <label className="tcow-field" htmlFor="tcow-provider-alias">
            Provider name or alias
            <input
              id="tcow-provider-alias"
              type="text"
              maxLength={40}
              value={caseData.providerAlias}
              onChange={(e) => onUpdateContext({ providerAlias: e.target.value })}
              placeholder="e.g., Fiber Provider A"
            />
          </label>
          <label className="tcow-field" htmlFor="tcow-service-type">
            Service type
            <select
              id="tcow-service-type"
              value={caseData.serviceType}
              onChange={(e) => onUpdateContext({ serviceType: e.target.value })}
            >
              {SERVICE_TYPES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </label>
          <label className="tcow-field" htmlFor="tcow-state-ut">
            State / UT (telecom circle / LSA)
            <select
              id="tcow-state-ut"
              value={caseData.stateOrUt}
              onChange={(e) => onUpdateContext({ stateOrUt: e.target.value })}
            >
              <option value="">Select State / UT</option>
              {INDIAN_STATES_AND_UTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="tcow-field" htmlFor="tcow-locality">
            Coarse town or district
            <input
              id="tcow-locality"
              type="text"
              maxLength={50}
              value={caseData.locality}
              onChange={(e) => onUpdateContext({ locality: e.target.value })}
              placeholder="No street address or flat number"
            />
          </label>
          <label className="tcow-field" htmlFor="tcow-plan-label">
            Broad plan category (optional)
            <input
              id="tcow-plan-label"
              type="text"
              maxLength={50}
              value={caseData.planLabel}
              onChange={(e) => onUpdateContext({ planLabel: e.target.value })}
              placeholder="e.g., Postpaid broadband"
            />
          </label>
        </div>
      </section>

      <section className="tcow-panel" aria-labelledby="tcow-outage-heading">
        <h2 id="tcow-outage-heading">2. Network outage observations (IST)</h2>
        <div className="tcow-stats">
          <div className="tcow-stat">
            <strong>{outageSummary.uniqueMinutes}</strong>
            <span>Deduplicated outage min</span>
          </div>
          <div className="tcow-stat">
            <strong>{outageSummary.completedWindows}</strong>
            <span>Completed intervals</span>
          </div>
          <div className="tcow-stat">
            <strong>{outageSummary.openCount}</strong>
            <span>Open (excluded)</span>
          </div>
        </div>
        {outageSummary.overlap && (
          <p className="tcow-notice">
            Overlapping outage observations detected — shared minutes are counted once.
          </p>
        )}

        <form onSubmit={submitWindow} noValidate>
          <div className="tcow-grid">
            <label className="tcow-field" htmlFor="tcow-out-start">
              Outage start (IST)
              <input
                id="tcow-out-start"
                type="datetime-local"
                value={windowDraft.start}
                onChange={(e) => setWindowDraft((d) => ({ ...d, start: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-out-end">
              Outage end (IST, blank if ongoing)
              <input
                id="tcow-out-end"
                type="datetime-local"
                value={windowDraft.end}
                onChange={(e) => setWindowDraft((d) => ({ ...d, end: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-out-impact">
              Observed impact
              <select
                id="tcow-out-impact"
                value={windowDraft.impact}
                onChange={(e) => setWindowDraft((d) => ({ ...d, impact: e.target.value }))}
              >
                {OUTAGE_IMPACT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="tcow-field" htmlFor="tcow-out-note">
              Brief observation note (optional)
              <input
                id="tcow-out-note"
                type="text"
                maxLength={180}
                value={windowDraft.note}
                onChange={(e) => setWindowDraft((d) => ({ ...d, note: e.target.value }))}
                placeholder="No phone numbers or OTPs"
              />
            </label>
          </div>
          {windowFeedback.errors.length > 0 && (
            <ul className="tcow-alert-list" role="alert">
              {windowFeedback.errors.map((err) => <li key={err}>{err}</li>)}
            </ul>
          )}
          {windowFeedback.warnings.length > 0 && (
            <ul className="tcow-warn-list" role="status">
              {windowFeedback.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          )}
          <div className="tcow-actions">
            <button type="submit" className="tcow-btn">Add outage observation</button>
          </div>
        </form>

        {caseData.windows.length === 0 ? (
          <p className="tcow-muted">No outage observations recorded yet.</p>
        ) : (
          caseData.windows.map((w) => (
            <article key={w.id} className="tcow-card tcow-card--user">
              <div className="tcow-badges">
                <span className="tcow-pill tcow-pill--user">{messages.userNoteBadge}</span>
                {!w.end && <span className="tcow-pill tcow-pill--warn">Open — excluded from minutes</span>}
              </div>
              <p>
                <strong>{w.start.replace('T', ' ')} → {w.end ? w.end.replace('T', ' ') : 'Ongoing'} IST</strong> · {w.impact}
              </p>
              {w.note && <p>{w.note}</p>}
              <button
                type="button"
                className="tcow-btn tcow-btn--secondary"
                onClick={() => onRemoveWindow(w.id)}
              >
                Remove observation
              </button>
            </article>
          ))
        )}
      </section>

      <section className="tcow-panel" aria-labelledby="tcow-ticket-heading">
        <h2 id="tcow-ticket-heading">3. Masked complaint docket tracker</h2>
        <p className="tcow-muted">
          Only the last 4 alphanumeric characters of any docket reference are retained. User-entered
          statuses are never presented as live provider or government status.
        </p>

        <form onSubmit={submitTicket} noValidate>
          <div className="tcow-grid">
            <label className="tcow-field" htmlFor="tcow-tkt-ref">
              Docket suffix (auto-masked to last 4 chars)
              <input
                id="tcow-tkt-ref"
                type="text"
                maxLength={24}
                value={ticketDraft.docketRef}
                onChange={(e) => setTicketDraft((d) => ({ ...d, docketRef: e.target.value }))}
                placeholder="Last 4 characters only"
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-tkt-logged">
              Complaint logged (IST)
              <input
                id="tcow-tkt-logged"
                type="datetime-local"
                value={ticketDraft.loggedAt}
                onChange={(e) => setTicketDraft((d) => ({ ...d, loggedAt: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-tkt-ack">
              Acknowledged (IST, optional)
              <input
                id="tcow-tkt-ack"
                type="datetime-local"
                value={ticketDraft.ackAt}
                onChange={(e) => setTicketDraft((d) => ({ ...d, ackAt: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-tkt-promised">
              Provider target date (not statutory)
              <input
                id="tcow-tkt-promised"
                type="date"
                value={ticketDraft.promisedDate}
                onChange={(e) => setTicketDraft((d) => ({ ...d, promisedDate: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-tkt-response">
              Provider response (user-recorded)
              <select
                id="tcow-tkt-response"
                value={ticketDraft.response}
                onChange={(e) => setTicketDraft((d) => ({ ...d, response: e.target.value }))}
              >
                {TICKET_RESPONSES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </label>
            <label className="tcow-field" htmlFor="tcow-tkt-appeal">
              Appeal stage (user-recorded)
              <select
                id="tcow-tkt-appeal"
                value={ticketDraft.appeal}
                onChange={(e) => setTicketDraft((d) => ({ ...d, appeal: e.target.value }))}
              >
                {APPEAL_STATES.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </label>
            <label className="tcow-field" htmlFor="tcow-tkt-summary">
              Brief summary (optional)
              <input
                id="tcow-tkt-summary"
                type="text"
                maxLength={180}
                value={ticketDraft.summary}
                onChange={(e) => setTicketDraft((d) => ({ ...d, summary: e.target.value }))}
                placeholder="No OTPs, passwords, or personal numbers"
              />
            </label>
          </div>
          {ticketFeedback.errors.length > 0 && (
            <ul className="tcow-alert-list" role="alert">
              {ticketFeedback.errors.map((err) => <li key={err}>{err}</li>)}
            </ul>
          )}
          {ticketFeedback.warnings.length > 0 && (
            <ul className="tcow-warn-list" role="status">
              {ticketFeedback.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          )}
          <div className="tcow-actions">
            <button type="submit" className="tcow-btn">Add complaint ticket</button>
          </div>
        </form>

        {caseData.tickets.length === 0 ? (
          <p className="tcow-muted">No complaint tickets logged yet.</p>
        ) : (
          caseData.tickets.map((t) => (
            <article key={t.id} className="tcow-card tcow-card--user">
              <div className="tcow-badges">
                <span className="tcow-pill tcow-pill--user">{messages.userNoteBadge}</span>
                <span className="tcow-pill">
                  Docket: {t.docketRef ? `••••${t.docketRef}` : 'Missing'}
                </span>
              </div>
              <p>
                <strong>Filed:</strong> {t.loggedAt.replace('T', ' ')} IST ·{' '}
                <strong>Response:</strong> {t.response} · <strong>Appeal:</strong> {t.appeal}
                {t.promisedDate ? ` · Target (non-statutory): ${t.promisedDate}` : ''}
              </p>
              {t.summary && <p>{t.summary}</p>}
              <button
                type="button"
                className="tcow-btn tcow-btn--secondary"
                onClick={() => onRemoveTicket(t.id)}
              >
                Remove ticket
              </button>
            </article>
          ))
        )}
      </section>
    </div>
  );
}

export function BillingDisputesPanel({
  disputes,
  onAddDispute,
  onRemoveDispute,
  messages,
}) {
  const [draft, setDraft] = useState({
    category: BILLING_DISPUTE_CATEGORIES[0].id,
    billCycle: '',
    billDate: '',
    billedAmountInr: '',
    disputedAmountInr: '',
    status: BILLING_DISPUTE_STATUSES[0],
    protestRef: '',
    hasItemizedBillOffline: false,
    hasPaymentReceiptOffline: false,
    note: '',
  });
  const [feedback, setFeedback] = useState({ errors: [], warnings: [] });

  const totalDisputed = disputes.reduce((sum, d) => sum + (Number(d.disputedAmountInr) || 0), 0);

  function submit(e) {
    e.preventDefault();
    const res = onAddDispute(draft);
    if (!res.valid) {
      setFeedback({ errors: res.errors, warnings: [] });
      return;
    }
    setFeedback({ errors: [], warnings: res.warnings || [] });
    setDraft({
      category: BILLING_DISPUTE_CATEGORIES[0].id,
      billCycle: '',
      billDate: '',
      billedAmountInr: '',
      disputedAmountInr: '',
      status: BILLING_DISPUTE_STATUSES[0],
      protestRef: '',
      hasItemizedBillOffline: false,
      hasPaymentReceiptOffline: false,
      note: '',
    });
  }

  return (
    <div id="tcow-panel-billing" role="tabpanel" aria-labelledby="tcow-tab-billing">
      <section className="tcow-panel" aria-labelledby="tcow-billing-heading">
        <h2 id="tcow-billing-heading">Billing dispute evidence organizer</h2>
        <p className="tcow-muted">
          Track disputed amounts and offline document readiness only. Do <strong>not</strong> enter
          bank account numbers, IFSC codes, card numbers, UPI IDs, or payment OTPs. Civic Help Setu
          cannot adjudicate charges or guarantee refunds.
        </p>
        <div className="tcow-stats">
          <div className="tcow-stat">
            <strong>{disputes.length}</strong>
            <span>Recorded disputes</span>
          </div>
          <div className="tcow-stat">
            <strong>INR {totalDisputed.toFixed(2)}</strong>
            <span>Total user-entered disputed</span>
          </div>
        </div>

        <form onSubmit={submit} noValidate>
          <div className="tcow-grid">
            <label className="tcow-field" htmlFor="tcow-bill-cat">
              Dispute category
              <select
                id="tcow-bill-cat"
                value={draft.category}
                onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
              >
                {BILLING_DISPUTE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </label>
            <label className="tcow-field" htmlFor="tcow-bill-cycle">
              Bill cycle label
              <input
                id="tcow-bill-cycle"
                type="text"
                maxLength={32}
                value={draft.billCycle}
                onChange={(e) => setDraft((d) => ({ ...d, billCycle: e.target.value }))}
                placeholder="e.g., Nov 2026"
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-bill-date">
              Bill date (optional)
              <input
                id="tcow-bill-date"
                type="date"
                value={draft.billDate}
                onChange={(e) => setDraft((d) => ({ ...d, billDate: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-bill-total">
              Total billed INR (optional)
              <input
                id="tcow-bill-total"
                type="text"
                inputMode="decimal"
                value={draft.billedAmountInr}
                onChange={(e) => setDraft((d) => ({ ...d, billedAmountInr: e.target.value }))}
                placeholder="e.g., 999.00"
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-bill-disputed">
              Disputed amount INR
              <input
                id="tcow-bill-disputed"
                type="text"
                inputMode="decimal"
                value={draft.disputedAmountInr}
                onChange={(e) => setDraft((d) => ({ ...d, disputedAmountInr: e.target.value }))}
                placeholder="e.g., 250.00"
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-bill-status">
              Dispute status (user-recorded)
              <select
                id="tcow-bill-status"
                value={draft.status}
                onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value }))}
              >
                {BILLING_DISPUTE_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="tcow-field" htmlFor="tcow-bill-ref">
              Written protest ref (last 4 chars)
              <input
                id="tcow-bill-ref"
                type="text"
                maxLength={20}
                value={draft.protestRef}
                onChange={(e) => setDraft((d) => ({ ...d, protestRef: e.target.value }))}
                placeholder="Optional"
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-bill-note">
              Summary note (no payment IDs)
              <input
                id="tcow-bill-note"
                type="text"
                maxLength={200}
                value={draft.note}
                onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
                placeholder="Explain discrepancy briefly"
              />
            </label>
          </div>
          <label className="tcow-check" htmlFor="tcow-bill-itemized">
            <input
              id="tcow-bill-itemized"
              type="checkbox"
              checked={draft.hasItemizedBillOffline}
              onChange={(e) => setDraft((d) => ({ ...d, hasItemizedBillOffline: e.target.checked }))}
            />
            Itemized bill saved privately offline (do not upload here)
          </label>
          <label className="tcow-check" htmlFor="tcow-bill-receipt">
            <input
              id="tcow-bill-receipt"
              type="checkbox"
              checked={draft.hasPaymentReceiptOffline}
              onChange={(e) => setDraft((d) => ({ ...d, hasPaymentReceiptOffline: e.target.checked }))}
            />
            Redacted payment receipt saved privately offline
          </label>
          {feedback.errors.length > 0 && (
            <ul className="tcow-alert-list" role="alert">
              {feedback.errors.map((err) => <li key={err}>{err}</li>)}
            </ul>
          )}
          {feedback.warnings.length > 0 && (
            <ul className="tcow-warn-list" role="status">
              {feedback.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          )}
          <div className="tcow-actions">
            <button type="submit" className="tcow-btn">Add billing dispute</button>
          </div>
        </form>

        {disputes.length === 0 ? (
          <p className="tcow-muted">No billing disputes recorded yet.</p>
        ) : (
          disputes.map((d) => {
            const catLabel =
              BILLING_DISPUTE_CATEGORIES.find((c) => c.id === d.category)?.label || d.category;
            return (
              <article key={d.id} className="tcow-card tcow-card--user">
                <div className="tcow-badges">
                  <span className="tcow-pill tcow-pill--user">{messages.userNoteBadge}</span>
                  <span className="tcow-pill">{d.billCycle}</span>
                  <span className="tcow-pill">Disputed: INR {Number(d.disputedAmountInr).toFixed(2)}</span>
                </div>
                <h3>{catLabel}</h3>
                <p>
                  <strong>Status:</strong> {d.status}
                  {d.protestRef ? ` · Protest ref: ••••${d.protestRef}` : ''}
                  {d.billDate ? ` · Bill date: ${d.billDate}` : ''}
                </p>
                <p className="tcow-muted">
                  Offline docs: itemized bill ({d.hasItemizedBillOffline ? 'ready' : 'pending'}),
                  receipt ({d.hasPaymentReceiptOffline ? 'ready' : 'pending'}).
                </p>
                {d.note && <p>{d.note}</p>}
                <button
                  type="button"
                  className="tcow-btn tcow-btn--secondary"
                  onClick={() => onRemoveDispute(d.id)}
                >
                  Remove dispute
                </button>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}

export function JourneyAndChronologyPanel({
  caseData,
  records,
  onToggleEvidence,
  onAddNote,
  messages,
}) {
  const [noteText, setNoteText] = useState('');
  const [noteError, setNoteError] = useState('');
  const progress = computeChecklistProgress(CITIZEN_JOURNEY_STEPS, caseData.checkedEvidence);
  const chronology = buildEvidenceChronology(caseData, records);

  function submitNote(e) {
    e.preventDefault();
    const res = onAddNote(noteText);
    if (!res.ok) {
      setNoteError(res.error);
      return;
    }
    setNoteError('');
    setNoteText('');
  }

  return (
    <div id="tcow-panel-journey" role="tabpanel" aria-labelledby="tcow-tab-journey">
      <section className="tcow-panel" aria-labelledby="tcow-checklist-heading">
        <h2 id="tcow-checklist-heading">Guided evidence checklist (required vs. optional)</h2>
        <p className="tcow-muted">
          Required evidence: {progress.requiredDone}/{progress.requiredTotal} ({progress.percent}%) ·
          Optional evidence: {progress.optionalDone}/{progress.optionalTotal}
        </p>
        <div
          className="tcow-progress-track"
          role="progressbar"
          aria-label="Required evidence completion"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="tcow-progress-fill" style={{ width: `${progress.percent}%` }} />
        </div>
        {CITIZEN_JOURNEY_STEPS.map((step) => (
          <article key={step.id} className="tcow-card">
            <h3>{step.title}</h3>
            <p>{step.plainLanguage}</p>
            <strong>Required</strong>
            {step.requiredEvidence.map((item) => (
              <label key={item.id} className="tcow-check" htmlFor={`tcow-ev-${item.id}`}>
                <input
                  id={`tcow-ev-${item.id}`}
                  type="checkbox"
                  checked={Boolean(caseData.checkedEvidence[item.id])}
                  onChange={() => onToggleEvidence(item.id)}
                />
                {item.label}
              </label>
            ))}
            <strong>Optional</strong>
            {step.optionalEvidence.map((item) => (
              <label key={item.id} className="tcow-check" htmlFor={`tcow-ev-${item.id}`}>
                <input
                  id={`tcow-ev-${item.id}`}
                  type="checkbox"
                  checked={Boolean(caseData.checkedEvidence[item.id])}
                  onChange={() => onToggleEvidence(item.id)}
                />
                {item.label}
              </label>
            ))}
          </article>
        ))}
      </section>

      <section className="tcow-panel" aria-labelledby="tcow-note-heading">
        <h2 id="tcow-note-heading">Personal follow-up note</h2>
        <p className="tcow-muted">
          Always labeled <strong>{messages.userNoteBadge}</strong> and auto-redacted for sensitive data.
        </p>
        <form onSubmit={submitNote} noValidate>
          <label className="tcow-field" htmlFor="tcow-note-text">
            Note text
            <textarea
              id="tcow-note-text"
              rows={3}
              maxLength={400}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="e.g., Spoke to complaint desk; requested written confirmation."
            />
          </label>
          {noteError && <p className="tcow-alert-list" role="alert">{noteError}</p>}
          <div className="tcow-actions">
            <button type="submit" className="tcow-btn">Add personal note</button>
          </div>
        </form>
      </section>

      <section className="tcow-panel" aria-labelledby="tcow-chrono-heading">
        <h2 id="tcow-chrono-heading">Combined chronology (provenance separated)</h2>
        {chronology.length === 0 ? (
          <p className="tcow-muted">No dated events yet.</p>
        ) : (
          chronology.map((ev) => (
            <article
              key={ev.id}
              className={ev.isOfficialStatus ? 'tcow-card tcow-card--official' : 'tcow-card tcow-card--user'}
            >
              <div className="tcow-badges">
                <span className="tcow-pill">{ev.dateLabel}</span>
                <span className={ev.isOfficialStatus ? 'tcow-pill tcow-pill--ok' : 'tcow-pill tcow-pill--user'}>
                  {ev.badge}
                </span>
              </div>
              <p><strong>{ev.title}</strong></p>
              <p className="tcow-muted">{ev.detail}</p>
            </article>
          ))
        )}
      </section>

      <section className="tcow-panel" aria-labelledby="tcow-glossary-heading">
        <h2 id="tcow-glossary-heading">Plain-language glossary</h2>
        <dl className="tcow-glossary">
          {OFFICIAL_GLOSSARY.map((entry) => (
            <div key={entry.term}>
              <dt>{entry.term}</dt>
              <dd>{entry.meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

export function ReviewAndChangeLogPanel({
  records,
  actorRole,
  onChangeRole,
  permissions,
  onAddSourceRecord,
  onPublishAmendment,
  onApplyReview,
  referenceDate,
}) {
  const [srcDraft, setSrcDraft] = useState({
    sourceRef: '',
    topicKey: '',
    title: '',
    issuingAuthority: '',
    jurisdictionLevel: 'municipal',
    jurisdictionName: '',
    sourceUrl: '',
    sourceVersion: 'v1',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: referenceDate,
    summary: '',
    allowIncomplete: false,
  });
  const [srcMsg, setSrcMsg] = useState({ ok: false, text: '', errors: [] });

  const [amendDraft, setAmendDraft] = useState({
    previousRecordId: records[0]?.id || '',
    sourceRef: '',
    title: '',
    issuingAuthority: '',
    jurisdictionLevel: 'national',
    jurisdictionName: '',
    sourceUrl: '',
    sourceVersion: 'v2-amended',
    publicationDate: referenceDate,
    effectiveDate: referenceDate,
    lastVerifiedAt: referenceDate,
    summary: '',
  });
  const [amendMsg, setAmendMsg] = useState('');

  const [reviewRecordId, setReviewRecordId] = useState(records[0]?.id || '');
  const [reviewStatus, setReviewStatus] = useState('verified');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');

  const auditEntries = records
    .flatMap((rec) =>
      (rec.changeHistory || []).map((c) => ({ ...c, recordTitle: rec.title, sourceRef: rec.sourceRef })),
    )
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));

  function submitNewSource(e) {
    e.preventDefault();
    const res = onAddSourceRecord({
      sourceRef: srcDraft.sourceRef,
      topicKey: srcDraft.topicKey,
      title: srcDraft.title,
      issuingAuthority: srcDraft.issuingAuthority,
      jurisdiction: { level: srcDraft.jurisdictionLevel, name: srcDraft.jurisdictionName },
      sourceUrl: srcDraft.sourceUrl,
      sourceVersion: srcDraft.sourceVersion,
      publicationDate: srcDraft.publicationDate,
      effectiveDate: srcDraft.effectiveDate,
      lastVerifiedAt: srcDraft.lastVerifiedAt,
      summary: srcDraft.summary,
      allowIncomplete: srcDraft.allowIncomplete,
    });
    if (!res.ok) {
      setSrcMsg({ ok: false, text: res.error || '', errors: res.errors || [] });
      return;
    }
    setSrcMsg({ ok: true, text: 'Source record added as unverified pending review.', errors: [] });
    setSrcDraft((d) => ({ ...d, sourceRef: '', title: '', sourceUrl: '', summary: '' }));
  }

  function submitAmendment(e) {
    e.preventDefault();
    const res = onPublishAmendment({
      previousRecordId: amendDraft.previousRecordId,
      amendment: {
        sourceRef: amendDraft.sourceRef,
        title: amendDraft.title,
        issuingAuthority: amendDraft.issuingAuthority,
        jurisdiction: { level: amendDraft.jurisdictionLevel, name: amendDraft.jurisdictionName },
        sourceUrl: amendDraft.sourceUrl,
        sourceVersion: amendDraft.sourceVersion,
        publicationDate: amendDraft.publicationDate,
        effectiveDate: amendDraft.effectiveDate,
        lastVerifiedAt: amendDraft.lastVerifiedAt,
        summary: amendDraft.summary,
      },
    });
    setAmendMsg(res.ok ? 'Amendment published; prior version archived as superseded.' : res.error);
  }

  function submitReview(e) {
    e.preventDefault();
    const res = onApplyReview({
      recordId: reviewRecordId,
      noteText: reviewNote,
      nextStatus: reviewStatus,
    });
    if (res.ok) {
      setReviewMsg('Review decision recorded in auditable change history.');
      setReviewNote('');
    } else {
      setReviewMsg(res.error);
    }
  }

  return (
    <div id="tcow-panel-review" role="tabpanel" aria-labelledby="tcow-tab-review">
      <section className="tcow-panel" aria-labelledby="tcow-role-heading">
        <h2 id="tcow-role-heading">Role permissions (local workflow guard)</h2>
        <p className="tcow-muted">
          This client-side switch demonstrates role separation — it is <strong>not</strong> server-side
          authentication.
        </p>
        <label className="tcow-field" htmlFor="tcow-role-select">
          Active workflow role
          <select
            id="tcow-role-select"
            value={actorRole}
            onChange={(e) => onChangeRole(e.target.value)}
          >
            {ACTOR_ROLES.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
        </label>
        <p className="tcow-muted">{permissions.description}</p>
      </section>

      <section className="tcow-panel" aria-labelledby="tcow-add-src-heading">
        <h2 id="tcow-add-src-heading">Validate &amp; add a public source record</h2>
        <form onSubmit={submitNewSource} noValidate>
          <div className="tcow-grid">
            <label className="tcow-field" htmlFor="tcow-src-ref">
              Source reference ID
              <input
                id="tcow-src-ref"
                type="text"
                value={srcDraft.sourceRef}
                onChange={(e) => setSrcDraft((d) => ({ ...d, sourceRef: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-src-title">
              Title
              <input
                id="tcow-src-title"
                type="text"
                value={srcDraft.title}
                onChange={(e) => setSrcDraft((d) => ({ ...d, title: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-src-auth">
              Issuing authority
              <input
                id="tcow-src-auth"
                type="text"
                value={srcDraft.issuingAuthority}
                onChange={(e) => setSrcDraft((d) => ({ ...d, issuingAuthority: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-src-level">
              Jurisdiction level
              <select
                id="tcow-src-level"
                value={srcDraft.jurisdictionLevel}
                onChange={(e) => setSrcDraft((d) => ({ ...d, jurisdictionLevel: e.target.value }))}
              >
                {JURISDICTION_LEVELS.map((j) => (
                  <option key={j.id} value={j.id}>{j.label}</option>
                ))}
              </select>
            </label>
            <label className="tcow-field" htmlFor="tcow-src-jur">
              Jurisdiction name
              <input
                id="tcow-src-jur"
                type="text"
                value={srcDraft.jurisdictionName}
                onChange={(e) => setSrcDraft((d) => ({ ...d, jurisdictionName: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-src-url">
              Official HTTPS URL
              <input
                id="tcow-src-url"
                type="url"
                value={srcDraft.sourceUrl}
                onChange={(e) => setSrcDraft((d) => ({ ...d, sourceUrl: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-src-pub">
              Publication date
              <input
                id="tcow-src-pub"
                type="date"
                value={srcDraft.publicationDate}
                onChange={(e) => setSrcDraft((d) => ({ ...d, publicationDate: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-src-ver">
              Last verified date
              <input
                id="tcow-src-ver"
                type="date"
                value={srcDraft.lastVerifiedAt}
                onChange={(e) => setSrcDraft((d) => ({ ...d, lastVerifiedAt: e.target.value }))}
              />
            </label>
          </div>
          <label className="tcow-field" htmlFor="tcow-src-sum">
            Summary
            <textarea
              id="tcow-src-sum"
              rows={2}
              value={srcDraft.summary}
              onChange={(e) => setSrcDraft((d) => ({ ...d, summary: e.target.value }))}
            />
          </label>
          <label className="tcow-check" htmlFor="tcow-src-inc">
            <input
              id="tcow-src-inc"
              type="checkbox"
              checked={srcDraft.allowIncomplete}
              onChange={(e) => setSrcDraft((d) => ({ ...d, allowIncomplete: e.target.checked }))}
            />
            Allow missing URL and flag record as incomplete for review
          </label>
          {srcMsg.text && (
            <p className={srcMsg.ok ? 'tcow-notice' : 'tcow-alert-list'} role={srcMsg.ok ? 'status' : 'alert'}>
              {srcMsg.text}
            </p>
          )}
          {srcMsg.errors?.length > 0 && (
            <ul className="tcow-alert-list" role="alert">
              {srcMsg.errors.map((err, i) => <li key={`${err.field}-${i}`}>{err.message}</li>)}
            </ul>
          )}
          <div className="tcow-actions">
            <button type="submit" className="tcow-btn">Validate &amp; add source</button>
          </div>
        </form>
      </section>

      <section className="tcow-panel" aria-labelledby="tcow-review-action-heading">
        <h2 id="tcow-review-action-heading">Reviewer notes &amp; verification status</h2>
        {!permissions.canReviewRecords && (
          <p className="tcow-muted">
            Switch to <strong>Reviewer (Local Workflow Guard)</strong> above to record review notes or
            change source status.
          </p>
        )}
        <form onSubmit={submitReview} noValidate>
          <div className="tcow-grid">
            <label className="tcow-field" htmlFor="tcow-rev-record">
              Target source record
              <select
                id="tcow-rev-record"
                value={reviewRecordId}
                onChange={(e) => setReviewRecordId(e.target.value)}
              >
                {records.map((r) => (
                  <option key={r.id} value={r.id}>{r.sourceRef || r.id} — {r.title.slice(0, 60)}</option>
                ))}
              </select>
            </label>
            <label className="tcow-field" htmlFor="tcow-rev-status">
              New verification status
              <select
                id="tcow-rev-status"
                value={reviewStatus}
                onChange={(e) => setReviewStatus(e.target.value)}
              >
                {VERIFICATION_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="tcow-field" htmlFor="tcow-rev-note">
            Reviewer note (auto-redacted)
            <textarea
              id="tcow-rev-note"
              rows={2}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
            />
          </label>
          {reviewMsg && <p className="tcow-notice" role="status">{reviewMsg}</p>}
          <div className="tcow-actions">
            <button type="submit" className="tcow-btn" disabled={!permissions.canReviewRecords}>
              Save reviewer action
            </button>
          </div>
        </form>
      </section>

      <section className="tcow-panel" aria-labelledby="tcow-amend-heading">
        <h2 id="tcow-amend-heading">Publish amendment version (archives prior record)</h2>
        <form onSubmit={submitAmendment} noValidate>
          <div className="tcow-grid">
            <label className="tcow-field" htmlFor="tcow-amend-prev">
              Record to supersede
              <select
                id="tcow-amend-prev"
                value={amendDraft.previousRecordId}
                onChange={(e) => setAmendDraft((d) => ({ ...d, previousRecordId: e.target.value }))}
              >
                {records.map((r) => (
                  <option key={r.id} value={r.id}>{r.sourceRef || r.id} ({r.sourceVersion})</option>
                ))}
              </select>
            </label>
            <label className="tcow-field" htmlFor="tcow-amend-ver">
              New version label
              <input
                id="tcow-amend-ver"
                type="text"
                value={amendDraft.sourceVersion}
                onChange={(e) => setAmendDraft((d) => ({ ...d, sourceVersion: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-amend-title">
              Amended title
              <input
                id="tcow-amend-title"
                type="text"
                value={amendDraft.title}
                onChange={(e) => setAmendDraft((d) => ({ ...d, title: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-amend-auth">
              Issuing authority
              <input
                id="tcow-amend-auth"
                type="text"
                value={amendDraft.issuingAuthority}
                onChange={(e) => setAmendDraft((d) => ({ ...d, issuingAuthority: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-amend-level">
              Jurisdiction level
              <select
                id="tcow-amend-level"
                value={amendDraft.jurisdictionLevel}
                onChange={(e) => setAmendDraft((d) => ({ ...d, jurisdictionLevel: e.target.value }))}
              >
                {JURISDICTION_LEVELS.map((j) => (
                  <option key={j.id} value={j.id}>{j.label}</option>
                ))}
              </select>
            </label>
            <label className="tcow-field" htmlFor="tcow-amend-jur">
              Jurisdiction name
              <input
                id="tcow-amend-jur"
                type="text"
                value={amendDraft.jurisdictionName}
                onChange={(e) => setAmendDraft((d) => ({ ...d, jurisdictionName: e.target.value }))}
              />
            </label>
            <label className="tcow-field" htmlFor="tcow-amend-url">
              Official HTTPS URL
              <input
                id="tcow-amend-url"
                type="url"
                value={amendDraft.sourceUrl}
                onChange={(e) => setAmendDraft((d) => ({ ...d, sourceUrl: e.target.value }))}
              />
            </label>
          </div>
          {amendMsg && <p className="tcow-notice" role="status">{amendMsg}</p>}
          <div className="tcow-actions">
            <button type="submit" className="tcow-btn" disabled={!permissions.canPublishAmendment}>
              Publish amendment version
            </button>
          </div>
        </form>
      </section>

      <section className="tcow-panel" aria-labelledby="tcow-audit-heading">
        <h2 id="tcow-audit-heading">Auditable change history (redacted)</h2>
        {auditEntries.length === 0 ? (
          <p className="tcow-muted">No review or amendment changes logged in this session yet.</p>
        ) : (
          <ul>
            {auditEntries.map((ev) => (
              <li key={ev.id}>
                <strong>{ev.at}</strong> · [{ev.actorRole}] · {ev.action} ·{' '}
                {ev.sourceRef || ev.recordTitle}: {ev.summary}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function SummaryAndExportPanel({
  summaryText,
  onPrint,
  onDownloadText,
  onDownloadCsv,
  onDownloadJson,
}) {
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);

  return (
    <div id="tcow-panel-summary" role="tabpanel" aria-labelledby="tcow-tab-summary">
      <section className="tcow-panel" aria-labelledby="tcow-summary-heading">
        <h2 id="tcow-summary-heading">Redacted printable summary &amp; exports</h2>
        <p className="tcow-muted">
          Review the preview below before printing or downloading. All personal data, OTPs, passwords,
          bank/UPI/card values, Aadhaar, PAN, phones, and emails are redacted automatically. CSV cells
          neutralize formula-injection prefixes.
        </p>
        <label className="tcow-check" htmlFor="tcow-privacy-confirm">
          <input
            id="tcow-privacy-confirm"
            type="checkbox"
            checked={privacyConfirmed}
            onChange={(e) => setPrivacyConfirmed(e.target.checked)}
          />
          I reviewed this redacted summary and understand it is NOT an official filing.
        </label>
        <div className="tcow-actions">
          <button
            type="button"
            className="tcow-btn"
            disabled={!privacyConfirmed}
            onClick={onPrint}
          >
            Print summary
          </button>
          <button
            type="button"
            className="tcow-btn tcow-btn--secondary"
            disabled={!privacyConfirmed}
            onClick={onDownloadText}
          >
            Download .txt
          </button>
          <button
            type="button"
            className="tcow-btn tcow-btn--secondary"
            disabled={!privacyConfirmed}
            onClick={onDownloadCsv}
          >
            Download sources .csv
          </button>
          <button
            type="button"
            className="tcow-btn tcow-btn--secondary"
            disabled={!privacyConfirmed}
            onClick={onDownloadJson}
          >
            Download .json
          </button>
        </div>
        <pre className="tcow-summary-pre" aria-label="Redacted printable summary preview">
          {summaryText}
        </pre>
      </section>
    </div>
  );
}
