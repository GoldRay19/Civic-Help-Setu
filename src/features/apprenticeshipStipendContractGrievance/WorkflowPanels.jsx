/**
 * @file WorkflowPanels.jsx
 * @description Seven accessible, responsive guided panels for:
 * Issue #6941 — Apprenticeship Stipend Non-Payment and Contract Grievance Workflow.
 */

import { useMemo, useState } from 'react';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import {
  JURISDICTION_TIERS,
  STATES,
  PATHWAYS,
  ISSUE_CATEGORIES,
  STIPEND_BANDS,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import {
  CORRECTION_ISSUE_TYPES,
  toSafeOfficialUrl,
} from './schema.js';
import {
  getEvaluatedSources,
  buildCorrectionReportDraft,
} from './engine.js';

function SourceCitationInline({ source }) {
  if (!source) return null;
  const safeUrl = toSafeOfficialUrl(source.sourceUrl);
  const status = source.evaluation?.effectiveStatus || source.freshnessState || 'unavailable';
  const badge = source.evaluation?.badgeLabel || `[${status.toUpperCase()}]`;
  return (
    <div className="asgw-meta-line" data-testid={`source-inline-${source.id}`}>
      <span className={`asgw-badge asgw-badge--${status}`}>{badge}</span>{' '}
      <strong>{source.authority}</strong> · Geography: {source.geography} · Verified:{' '}
      {source.lastVerifiedAt} · Rule: {source.ruleVersion}
      {safeUrl && (
        <>
          {' '}·{' '}
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="asgw-inline-link"
          >
            {safeUrl}
          </a>
        </>
      )}
    </div>
  );
}

export function TriagePanel({ formState, onChange, plan, notes, onNotesChange }) {
  return (
    <section
      id="panel-triage"
      role="tabpanel"
      aria-labelledby="tab-triage"
      className="asgw-panel"
    >
      <h2>Decision Points &amp; Pathway Screening</h2>
      <p className="asgw-panel-lead">
        Select your geography, pathway, and issue. This updates the four-tier authority matrix,
        document checklist, stipend reference note, and safe escalation ladder immediately in your
        browser. Do not enter personal IDs, bank details, or contract numbers.
      </p>

      <div className="asgw-form-grid">
        <div className="asgw-field">
          <label htmlFor="asgw-state">State / Union Territory</label>
          <select
            id="asgw-state"
            value={formState.stateId}
            onChange={(e) => onChange('stateId', e.target.value)}
          >
            {STATES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.coverageStatus})
              </option>
            ))}
          </select>
        </div>

        <div className="asgw-field">
          <label htmlFor="asgw-area">Local Area Type</label>
          <select
            id="asgw-area"
            value={formState.areaType}
            onChange={(e) => onChange('areaType', e.target.value)}
          >
            <option value="urban">Urban (Municipal / City)</option>
            <option value="rural">Rural (Block / Panchayat / Taluk)</option>
          </select>
        </div>

        <div className="asgw-field">
          <label htmlFor="asgw-tier">Preferred Governance Tier Focus</label>
          <select
            id="asgw-tier"
            value={formState.tierId}
            onChange={(e) => onChange('tierId', e.target.value)}
          >
            {JURISDICTION_TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="asgw-field">
          <label htmlFor="asgw-pathway">Engagement / Statutory Pathway</label>
          <select
            id="asgw-pathway"
            value={formState.pathwayId}
            onChange={(e) => onChange('pathwayId', e.target.value)}
          >
            {PATHWAYS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="asgw-field">
          <label htmlFor="asgw-issue">Primary Issue / Grievance Category</label>
          <select
            id="asgw-issue"
            value={formState.issueCategoryId}
            onChange={(e) => onChange('issueCategoryId', e.target.value)}
          >
            {ISSUE_CATEGORIES.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
        </div>

        <div className="asgw-field">
          <label htmlFor="asgw-status">Current Progress Status</label>
          <select
            id="asgw-status"
            value={formState.currentStatusId}
            onChange={(e) => onChange('currentStatusId', e.target.value)}
          >
            {STATUS_EXPLANATIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="asgw-field">
          <label htmlFor="asgw-band">Qualification Band (Rule 11 Reference)</label>
          <select
            id="asgw-band"
            value={formState.stipendBandId}
            onChange={(e) => onChange('stipendBandId', e.target.value)}
          >
            {STIPEND_BANDS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label} (₹{b.revisedFloorInr.toLocaleString('en-IN')})
              </option>
            ))}
          </select>
        </div>

        <div className="asgw-field">
          <label htmlFor="asgw-reported-stipend">
            Monthly Stipend Received (₹, optional local comparison)
          </label>
          <input
            id="asgw-reported-stipend"
            type="number"
            min="0"
            max="200000"
            step="100"
            placeholder="e.g. 7000"
            value={formState.reportedStipendInr}
            onChange={(e) => onChange('reportedStipendInr', e.target.value)}
          />
        </div>

        <div className="asgw-field">
          <label htmlFor="asgw-months-delayed">Months Unpaid or Delayed (optional)</label>
          <input
            id="asgw-months-delayed"
            type="number"
            min="0"
            max="60"
            step="1"
            placeholder="e.g. 2"
            value={formState.monthsDelayed}
            onChange={(e) => onChange('monthsDelayed', e.target.value)}
          />
        </div>
      </div>

      <fieldset style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '0.85rem', marginBottom: '1rem' }}>
        <legend style={{ fontWeight: 700, padding: '0 0.35rem' }}>
          Safety, Retaliation &amp; Readiness Flags
        </legend>
        <div className="asgw-check-grid">
          <label className="asgw-check-item">
            <input
              type="checkbox"
              checked={formState.isImmediateSafetyRisk}
              onChange={(e) => onChange('isImmediateSafetyRisk', e.target.checked)}
            />
            <span>Immediate physical danger, coercion, or unsafe workplace conditions</span>
          </label>
          <label className="asgw-check-item">
            <input
              type="checkbox"
              checked={formState.isUnder18}
              onChange={(e) => onChange('isUnder18', e.target.checked)}
            />
            <span>Apprentice / trainee is under 18 years old (safeguarding rules apply)</span>
          </label>
          <label className="asgw-check-item">
            <input
              type="checkbox"
              checked={formState.isRetaliationRisk}
              onChange={(e) => onChange('isRetaliationRisk', e.target.checked)}
            />
            <span>Fear of retaliation or unfair termination if raising issue locally</span>
          </label>
          <label className="asgw-check-item">
            <input
              type="checkbox"
              checked={formState.prefersAnonymousRoute}
              onChange={(e) => onChange('prefersAnonymousRoute', e.target.checked)}
            />
            <span>Prefer external / discreet escalation without direct HR confrontation</span>
          </label>
          <label className="asgw-check-item">
            <input
              type="checkbox"
              checked={formState.askedForFeeOrOtp}
              onChange={(e) => onChange('askedForFeeOrOtp', e.target.checked)}
            />
            <span>Asked to pay registration/release fee, share OTP, or surrender originals</span>
          </label>
          <label className="asgw-check-item">
            <input
              type="checkbox"
              checked={formState.hasWrittenRequestTrail}
              onChange={(e) => onChange('hasWrittenRequestTrail', e.target.checked)}
            />
            <span>Already sent a dated written request to HR / Coordinator / TPA</span>
          </label>
        </div>
      </fieldset>

      <div className="asgw-card asgw-card--highlight" style={{ marginBottom: '1rem' }}>
        <h3>Pathway Screening Summary (Non-Binding)</h3>
        <p>
          <strong>{plan.selectedPathway.label}:</strong> {plan.selectedPathway.summary}
        </p>
        <p className="asgw-meta-line">
          Governing framework: {plan.selectedPathway.governingRule} · Competent authority:{' '}
          {plan.selectedPathway.competentAuthority}
        </p>
        <p>
          <strong>Stipend reference note:</strong> {plan.stipendBenchmark.summary}
        </p>
        <p className="asgw-meta-line">{plan.stipendBenchmark.conflictNotice}</p>
      </div>

      <div className="asgw-field">
        <label htmlFor="asgw-notes">
          Private Local Notes (Optional — auto-redacted before local save or export; never sent)
        </label>
        <textarea
          id="asgw-notes"
          placeholder="Example: Two completed months unpaid; keep dates without entering Aadhaar, phone, bank, or contract IDs."
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
        />
      </div>

      <div className="asgw-footer-sources">
        <SourceCitationInline source={plan.relevantSources[0]} />
      </div>
    </section>
  );
}

export function AuthorityPanel({ plan }) {
  return (
    <section
      id="panel-authority"
      role="tabpanel"
      aria-labelledby="tab-authority"
      className="asgw-panel"
    >
      <h2>Four-Tier Authority Matrix ({plan.selectedState.name} · {plan.normalizedState.areaType})</h2>
      <p className="asgw-panel-lead">
        Jurisdiction responsibilities differ across Central, State/UT, District, and Local/Establishment
        tiers. Unregistered trainees and misclassified workers are routed away from Apprenticeship
        Adviser desks toward Labour Commissioner / SAMADHAN and free legal aid.
      </p>

      <div className="asgw-cards">
        {plan.authorityMatrix.map((row) => {
          const isFocus = row.tierId === plan.normalizedState.tierId;
          const badgeStatus = row.coverageStatus || 'incomplete';
          const source = plan.relevantSources.find((s) => s.id === row.sourceId);
          return (
            <article
              key={row.tierId}
              className={`asgw-card${isFocus ? ' asgw-card--highlight' : ''}`}
            >
              <span className={`asgw-badge asgw-badge--${badgeStatus}`}>
                [{badgeStatus.toUpperCase()}] {row.tierLabel}
              </span>
              <h3>{row.authorityName}</h3>
              <p>{row.roleSummary}</p>
              {row.primaryUrl && (
                <a
                  href={row.primaryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="asgw-inline-link"
                >
                  Open official portal ({row.primaryUrl})
                </a>
              )}
              {row.secondaryUrl && row.secondaryUrl !== row.primaryUrl && (
                <a
                  href={row.secondaryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="asgw-inline-link"
                >
                  {row.secondaryLabel}
                </a>
              )}
              {source && (
                <p className="asgw-meta-line">
                  Last verified: {source.lastVerifiedAt} · Rule: {source.ruleVersion} · Geography:{' '}
                  {source.geography}
                </p>
              )}
            </article>
          );
        })}
      </div>

      <div className="asgw-footer-sources">
        {plan.meta.nonDeliveryNotice}
      </div>
    </section>
  );
}

export function DocumentsPanel({ plan, checkedDocIds, onToggleDoc }) {
  const doneCount = plan.tailoredDocuments.filter((d) => checkedDocIds.includes(d.id)).length;
  return (
    <section
      id="panel-documents"
      role="tabpanel"
      aria-labelledby="tab-documents"
      className="asgw-panel"
    >
      <h2>
        Privacy-Safe Document Preparation Checklist ({doneCount}/{plan.tailoredDocuments.length} ready)
      </h2>
      <p className="asgw-panel-lead">
        Zero file uploads are accepted here. Prepare these items offline and share them only on
        verified official government portals when filing a formal grievance. Never hand over original
        educational certificates or OTPs.
      </p>

      <ul className="asgw-list">
        {plan.tailoredDocuments.map((doc) => {
          const checked = checkedDocIds.includes(doc.id);
          return (
            <li key={doc.id}>
              <label className="asgw-check-item" style={{ alignItems: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleDoc(doc.id)}
                />
                <span>
                  <strong>{doc.label}</strong>
                  <span className="asgw-meta-line" style={{ display: 'block' }}>
                    Stage: {doc.stage} · Applies to: {doc.requiredFor}
                  </span>
                  <span style={{ display: 'block', fontSize: '0.88rem', marginTop: '0.2rem' }}>
                    Data minimization: {doc.minimizationNote}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="asgw-footer-sources">
        <SourceCitationInline source={plan.relevantSources.find((s) => s.id === 'src_india_code')} />
      </div>
    </section>
  );
}

export function ProcessStatusPanel({ plan, completedStageIds, onToggleStage }) {
  return (
    <section
      id="panel-process"
      role="tabpanel"
      aria-labelledby="tab-process"
      className="asgw-panel"
    >
      <h2>Process Stages, Status Explanations &amp; Stipend Reference</h2>
      <p className="asgw-panel-lead">
        <strong>Current status:</strong> {plan.selectedStatus.label} —{' '}
        {plan.selectedStatus.nextStep}
      </p>
      <p className="asgw-meta-line" style={{ marginBottom: '1rem' }}>
        Timeline note: {plan.selectedStatus.waitExpectation}
      </p>

      <ol className="asgw-list" style={{ marginBottom: '1.25rem' }}>
        {plan.processStages.map((stage) => {
          const done = completedStageIds.includes(stage.id);
          return (
            <li
              key={stage.id}
              className={`asgw-stage${stage.isSkippedForSafety ? ' asgw-stage--skipped' : ''}`}
            >
              <label className="asgw-consent-toggle" style={{ marginBottom: '0.2rem' }}>
                <input
                  type="checkbox"
                  checked={done}
                  onChange={() => onToggleStage(stage.id)}
                />
                <span>
                  Stage {stage.order}: {stage.title}
                  {stage.isSkippedForSafety ? ' — [SKIPPED FOR SAFETY / RETALIATION RISK]' : ''}
                </span>
              </label>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem' }}>{stage.summary}</p>
            </li>
          );
        })}
      </ol>

      <h3>Rule 11 / G.S.R. 610(E) Reference Bands (Non-Binding)</h3>
      <p className="asgw-meta-line">{plan.stipendBenchmark.conflictNotice}</p>
      <div className="asgw-table-wrap">
        <table className="asgw-table">
          <thead>
            <tr>
              <th scope="col">Qualification Band</th>
              <th scope="col">Pre-Revision Floor (₹/mo)</th>
              <th scope="col">G.S.R. 610(E) Floor (₹/mo)</th>
              <th scope="col">Typical Pathway</th>
            </tr>
          </thead>
          <tbody>
            {STIPEND_BANDS.map((band) => (
              <tr key={band.id}>
                <td>{band.label}</td>
                <td>₹{band.previousFloorInr.toLocaleString('en-IN')}</td>
                <td>₹{band.revisedFloorInr.toLocaleString('en-IN')}</td>
                <td>{band.typicalPathway}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="asgw-footer-sources">
        <SourceCitationInline source={plan.relevantSources.find((s) => s.id === 'src_gsr_610e')} />
      </div>
    </section>
  );
}

export function EscalationPanel({ plan }) {
  return (
    <section
      id="panel-escalation"
      role="tabpanel"
      aria-labelledby="tab-escalation"
      className="asgw-panel"
    >
      <h2>Safe Escalation Ladder &amp; Red-Flag Protection</h2>
      <p className="asgw-panel-lead">
        {plan.bypassLocalDesk
          ? 'Local-desk bypass is ACTIVE due to retaliation risk, anonymity preference, or safety concern. Steps below prioritize external statutory authorities, legal aid, and safety helplines.'
          : 'Escalate calmly in writing, keeping copies offline. If you later face retaliation, threats, or fee demands, enable the safety flags in Decision Points to bypass the local desk.'}
      </p>

      <ol className="asgw-list">
        {plan.safeEscalationSteps.map((step, idx) => (
          <li key={step.id} className="asgw-stage">
            <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.02rem' }}>
              {idx + 1}. {step.title}
            </h3>
            <p style={{ margin: '0 0 0.35rem', fontSize: '0.9rem' }}>
              <strong>When to use:</strong> {step.whenToUse}
            </p>
            <p style={{ margin: '0 0 0.4rem', fontSize: '0.92rem' }}>{step.action}</p>
            {step.source && <SourceCitationInline source={step.source} />}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SourcesPanel({ copy }) {
  const [tierFilter, setTierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const allSources = useMemo(() => getEvaluatedSources(), []);

  const filtered = useMemo(
    () =>
      allSources.filter((src) => {
        if (tierFilter !== 'all' && src.tier !== tierFilter) return false;
        if (statusFilter !== 'all' && src.evaluation.effectiveStatus !== statusFilter) return false;
        return true;
      }),
    [allSources, tierFilter, statusFilter]
  );

  return (
    <section
      id="panel-sources"
      role="tabpanel"
      aria-labelledby="tab-sources"
      className="asgw-panel"
    >
      <h2>Official Sources, Freshness &amp; Rule Versions</h2>
      <p className="asgw-panel-lead">
        Verified official records older than 180 days are automatically marked{' '}
        <strong>[OUTDATED]</strong>. Conflicting, incomplete, unavailable, and illustrative demo
        entries are labeled transparently.
      </p>

      <div className="asgw-form-grid">
        <div className="asgw-field">
          <label htmlFor="asgw-src-tier">Filter by Tier</label>
          <select
            id="asgw-src-tier"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
          >
            <option value="all">All tiers</option>
            {JURISDICTION_TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="asgw-field">
          <label htmlFor="asgw-src-status">Filter by Data Status</label>
          <select
            id="asgw-src-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="conflicting">Conflicting</option>
            <option value="incomplete">Incomplete</option>
            <option value="outdated">Outdated (&gt;180 days)</option>
            <option value="illustrative_demo">Illustrative Demo</option>
          </select>
        </div>
      </div>

      <AsyncStateContainer
        status={filtered.length === 0 ? 'empty' : 'ready'}
        emptyProps={{
          title: copy.emptyTitle,
          message: copy.emptyMsg,
          actionLabel: 'Reset filters',
          onAction: () => {
            setTierFilter('all');
            setStatusFilter('all');
          },
        }}
      >
        <div className="asgw-cards">
          {filtered.map((src) => (
            <article key={src.id} className="asgw-card">
              <span className={`asgw-badge asgw-badge--${src.evaluation.effectiveStatus}`}>
                {src.evaluation.badgeLabel}
              </span>
              <h3>{src.title}</h3>
              <p>{src.notes}</p>
              <SourceCitationInline source={src} />
              {(src.publishedAt || src.effectiveDate) && (
                <p className="asgw-meta-line">
                  Published: {src.publishedAt || 'Not published in summary'} · Effective:{' '}
                  {src.effectiveDate || 'Not published in summary'}
                </p>
              )}
            </article>
          ))}
        </div>
      </AsyncStateContainer>
    </section>
  );
}

export function CorrectionPanel() {
  const [issueType, setIssueType] = useState('outdated_stipend_rule');
  const [scope, setScope] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    setResult(
      buildCorrectionReportDraft({
        issueType,
        scope,
        officialUrl,
        summary,
      })
    );
  };

  return (
    <section
      id="panel-correction"
      role="tabpanel"
      aria-labelledby="tab-correction"
      className="asgw-panel"
    >
      <h2>Report a Source or Rule Correction (Local Unsent Draft)</h2>
      <p className="asgw-panel-lead">
        Generates an <strong>unsent</strong> local JSON draft only. Personal data, phone numbers,
        emails, bank/UPI/IFSC details, credentials, and contract IDs are blocked automatically and
        never echoed back.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <div className="asgw-form-grid">
          <div className="asgw-field">
            <label htmlFor="asgw-corr-type">Issue Type</label>
            <select
              id="asgw-corr-type"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="asgw-field">
            <label htmlFor="asgw-corr-scope">Affected State/UT, Pathway or Authority</label>
            <input
              id="asgw-corr-scope"
              type="text"
              placeholder="e.g. Rajasthan / NAPS / RDSDE directory"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
            />
          </div>

          <div className="asgw-field">
            <label htmlFor="asgw-corr-url">Optional Official HTTPS URL</label>
            <input
              id="asgw-corr-url"
              type="url"
              placeholder="https://dgt.gov.in/"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
            />
          </div>
        </div>

        <div className="asgw-field" style={{ marginBottom: '0.9rem' }}>
          <label htmlFor="asgw-corr-summary">
            Factual Correction Summary (15–1200 chars, zero personal data)
          </label>
          <textarea
            id="asgw-corr-summary"
            placeholder="Describe the outdated rule, broken official link, or missing state desk without including personal identifiers."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
        </div>

        <button type="submit" className="asgw-btn asgw-btn--primary">
          Generate Local Unsent Draft
        </button>
      </form>

      {result && !result.ok && (
        <div
          role="alert"
          className="asgw-alert asgw-alert--outdated"
          style={{ marginTop: '1rem' }}
        >
          <strong>{result.blockedForPrivacy ? 'Privacy check blocked draft:' : 'Validation error:'}</strong>
          <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
            {result.errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.ok && (
        <div style={{ marginTop: '1rem' }}>
          <p className="asgw-meta-line" role="status">
            Draft ready locally (NOT sent). Submit via GitHub issue/PR referencing{' '}
            <code>src/features/apprenticeshipStipendContractGrievance/catalog.js</code>.
          </p>
          <pre className="asgw-pre">{JSON.stringify(result.draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}
