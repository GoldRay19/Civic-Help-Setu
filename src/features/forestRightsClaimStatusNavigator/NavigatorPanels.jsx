/**
 * @file NavigatorPanels.jsx
 * @description Tab panel views for Forest Rights Claim Status and Gram Sabha
 * Documentation Navigator (#6954). Keeps official provenance, freshness metadata,
 * and privacy guardrails visible right at the point of use.
 */

import {
  AUTHORITATIVE_SOURCES,
  CLAIMANT_CATEGORY_PROFILES,
  CLAIM_STATUS_GUIDES,
  CLAIM_TYPE_PROFILES,
  EDITORIAL_EXPLANATIONS,
  ILLUSTRATIVE_DEMO_SCENARIOS,
  JURISDICTIONS,
  LOCAL_BODY_PROFILES,
} from './catalog.js';
import {
  calculateChecklistProgress,
  estimateAppealWindow,
  resolveSourcesByIds,
} from './engine.js';
import {
  CORRECTION_CATEGORIES,
  DEFAULT_REFERENCE_DATE,
  isAllowedOfficialUrl,
} from './schema.js';

const TIER_LABELS = {
  central: 'Central (MoTA / GoI)',
  state: 'State Nodal Dept. / SLMC',
  district: 'District (SDLC / DLC)',
  local_body: 'Local Body (Gram Sabha / FRC)',
};

export function QualityBadge({ status }) {
  const safe = status || 'incomplete';
  return (
    <span className={`frcsn-badge frcsn-badge-${safe}`}>
      {String(safe).replace(/_/g, ' ')}
    </span>
  );
}

export function OfficialSourceLink({ url, label }) {
  if (!url || !isAllowedOfficialUrl(url)) {
    return (
      <span className="frcsn-muted">
        {label} (official HTTPS link unavailable)
      </span>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}

export function PointOfUseSources({ sourceIds = [], referenceDate = DEFAULT_REFERENCE_DATE }) {
  const resolved = resolveSourcesByIds(sourceIds, referenceDate);
  if (resolved.length === 0) return null;

  return (
    <div className="frcsn-source-inline" aria-label="Source provenance">
      {resolved.map((src) => (
        <div key={src.id} className="frcsn-source-row">
          <QualityBadge status={src.effectiveQuality} />
          <span className="frcsn-badge frcsn-badge-tier">
            {TIER_LABELS[src.authorityTier] || src.authorityTier}
          </span>
          <OfficialSourceLink url={src.sourceUrl} label={src.title} /> —{' '}
          <strong>Authority:</strong> {src.authority};{' '}
          <strong>Geography:</strong> {src.geography};{' '}
          <strong>Rule version:</strong> {src.ruleVersion};{' '}
          <strong>Last verified:</strong> {src.lastVerifiedDate || 'unavailable'}
        </div>
      ))}
    </div>
  );
}

export function GuidePanel({
  state,
  outcome,
  fieldErrors,
  onChange,
  onApplyDemo,
  referenceDate,
}) {
  const { bundle, claimType, localBody, claimant, stages, edgeCaseFlags } = outcome;

  return (
    <div>
      <section className="frcsn-card" aria-labelledby="frcsn-decision-heading">
        <h2 id="frcsn-decision-heading">1. Guided decision inputs</h2>
        <p className="frcsn-muted">
          Choose your state/UT, claim type, claimant category, and local-body structure. No personal identifiers are required.
        </p>

        <div className="frcsn-grid">
          <div className="frcsn-field">
            <label htmlFor="frcsn-jurisdiction">State / UT jurisdiction</label>
            <select
              id="frcsn-jurisdiction"
              value={state.jurisdiction}
              onChange={(e) => onChange('jurisdiction', e.target.value)}
              aria-invalid={Boolean(fieldErrors.jurisdiction)}
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name}
                </option>
              ))}
            </select>
            {fieldErrors.jurisdiction && (
              <span className="frcsn-field-error" role="alert">
                {fieldErrors.jurisdiction}
              </span>
            )}
          </div>

          <div className="frcsn-field">
            <label htmlFor="frcsn-claim-type">Claim pathway</label>
            <select
              id="frcsn-claim-type"
              value={state.claimType}
              onChange={(e) => onChange('claimType', e.target.value)}
              aria-invalid={Boolean(fieldErrors.claimType)}
            >
              {CLAIM_TYPE_PROFILES.map((c) => (
                <option key={c.id} value={c.id}>
                  {state.plainLanguage ? c.plainLabel : c.label}
                </option>
              ))}
            </select>
            {fieldErrors.claimType && (
              <span className="frcsn-field-error" role="alert">
                {fieldErrors.claimType}
              </span>
            )}
          </div>

          <div className="frcsn-field">
            <label htmlFor="frcsn-claimant">Claimant category</label>
            <select
              id="frcsn-claimant"
              value={state.claimantCategory}
              onChange={(e) => onChange('claimantCategory', e.target.value)}
              aria-invalid={Boolean(fieldErrors.claimantCategory)}
            >
              {CLAIMANT_CATEGORY_PROFILES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            {fieldErrors.claimantCategory && (
              <span className="frcsn-field-error" role="alert">
                {fieldErrors.claimantCategory}
              </span>
            )}
          </div>

          <div className="frcsn-field">
            <label htmlFor="frcsn-local-body">Local-body / area governance type</label>
            <select
              id="frcsn-local-body"
              value={state.localBodyType}
              onChange={(e) => onChange('localBodyType', e.target.value)}
              aria-invalid={Boolean(fieldErrors.localBodyType)}
            >
              {LOCAL_BODY_PROFILES.map((l) => (
                <option key={l.id} value={l.id}>
                  {state.plainLanguage ? l.plainLabel : l.label}
                </option>
              ))}
            </select>
            {fieldErrors.localBodyType && (
              <span className="frcsn-field-error" role="alert">
                {fieldErrors.localBodyType}
              </span>
            )}
          </div>
        </div>

        {edgeCaseFlags.map((flag) => (
          <div
            key={flag.id}
            className={`frcsn-banner ${flag.severity === 'warning' ? 'frcsn-banner-warning' : ''}`}
            role="note"
          >
            {flag.message}
          </div>
        ))}
      </section>

      <section className="frcsn-card" aria-labelledby="frcsn-tiers-heading">
        <h2 id="frcsn-tiers-heading">
          2. Authority routing: central, state, district &amp; local-body differences
        </h2>
        <p>
          <strong>Selected geography:</strong> {bundle.jurisdiction.name} —{' '}
          <strong>Rule version:</strong> {bundle.jurisdiction.stateRuleVersion}
        </p>
        <p className="frcsn-muted">{bundle.jurisdiction.stateDifferenceNote}</p>

        <div className="frcsn-grid">
          {(['central', 'state', 'district', 'local_body']).map((tier) => (
            <div key={tier} className="frcsn-card">
              <h3>
                <span className="frcsn-badge frcsn-badge-tier">{TIER_LABELS[tier]}</span>
              </h3>
              {bundle.byTier[tier].length === 0 ? (
                <p className="frcsn-muted">No separate entry indexed for this tier; check the national baseline.</p>
              ) : (
                bundle.byTier[tier].map((src) => (
                  <div key={src.id} style={{ marginBottom: '0.65rem' }}>
                    <div>
                      <QualityBadge status={src.effectiveQuality} />
                      <OfficialSourceLink url={src.sourceUrl} label={src.title} />
                    </div>
                    <div className="frcsn-muted" style={{ fontSize: '0.84rem' }}>
                      {src.authority} | {src.ruleVersion} | Verified: {src.lastVerifiedDate || 'unavailable'}
                    </div>
                    {src.warningNote && (
                      <div style={{ fontSize: '0.82rem', color: '#7c2d12' }}>
                        Note: {src.warningNote}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="frcsn-card" aria-labelledby="frcsn-pathway-heading">
        <h2 id="frcsn-pathway-heading">3. Selected pathway &amp; local governance nuance</h2>
        <p>
          <strong>{claimType.label}</strong> ({claimType.statutoryBasis}) — Receiving body:{' '}
          {claimType.receivingBody}
        </p>
        <p>{claimant.evidenceSummary}</p>
        <p>
          <strong>{localBody.label}:</strong> {localBody.quorumNote} {localBody.authorityNote}
        </p>
        <PointOfUseSources
          sourceIds={[...new Set([...claimType.sourceIds, ...localBody.sourceIds])]}
          referenceDate={referenceDate}
        />
      </section>

      <section className="frcsn-card" aria-labelledby="frcsn-stages-heading">
        <h2 id="frcsn-stages-heading">4. Process stages (and what each stage does NOT mean)</h2>
        <ol className="frcsn-stage-list">
          {stages.map((st) => (
            <li key={st.id} className="frcsn-stage-item">
              <div>
                <span className="frcsn-badge frcsn-badge-tier">
                  {TIER_LABELS[st.authorityTier]}
                </span>
                <strong>{state.plainLanguage ? st.plainTitle : st.title}</strong>
              </div>
              <p style={{ margin: '0.3rem 0' }}>
                <strong>Actor:</strong> {st.statutoryActor}. {st.whatItMeans}
              </p>
              <p style={{ margin: '0.2rem 0', fontSize: '0.9rem' }}>
                <strong>Does NOT mean:</strong> {st.whatItDoesNotMean}
              </p>
              <PointOfUseSources sourceIds={st.sourceIds} referenceDate={referenceDate} />
            </li>
          ))}
        </ol>
      </section>

      <section className="frcsn-card frcsn-no-print" aria-labelledby="frcsn-demo-heading">
        <h2 id="frcsn-demo-heading">Illustrative demo scenarios (synthetic data)</h2>
        <p className="frcsn-muted">
          These invented examples help test edge cases across jurisdictions. They are NOT real cases or live claims.
        </p>
        <div className="frcsn-grid">
          {ILLUSTRATIVE_DEMO_SCENARIOS.map((demo) => (
            <div key={demo.id} className="frcsn-card">
              <span className="frcsn-badge frcsn-badge-demo">Illustrative demo</span>
              <h3>{demo.title}</h3>
              <p style={{ fontSize: '0.9rem' }}>{demo.summary}</p>
              <button
                type="button"
                className="frcsn-btn"
                onClick={() => onApplyDemo(demo)}
              >
                Load synthetic scenario
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ChecklistPanel({
  state,
  outcome,
  onToggleDoc,
  onExportCsv,
  referenceDate,
}) {
  const progress = calculateChecklistProgress(outcome.checklist, state.checkedDocs);

  return (
    <section className="frcsn-card" aria-labelledby="frcsn-checklist-heading">
      <h2 id="frcsn-checklist-heading">Gram Sabha documentation preparation checklist</h2>
      <p className="frcsn-muted">
        Keep all original proofs, maps, and identity documents strictly offline. This tool accepts NO file uploads.
      </p>

      <div aria-live="polite">
        <strong>
          Progress: {progress.completed} of {progress.total} items prepared ({progress.percent}%)
        </strong>
        <div
          className="frcsn-progress-track"
          role="progressbar"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Documentation preparation progress"
        >
          <div className="frcsn-progress-fill" style={{ width: `${progress.percent}%` }} />
        </div>
      </div>

      <ul className="frcsn-checklist">
        {outcome.checklist.map((item) => {
          const checked = state.checkedDocs.includes(item.id);
          return (
            <li key={item.id} className="frcsn-checklist-item">
              <input
                type="checkbox"
                id={`chk-${item.id}`}
                checked={checked}
                onChange={() => onToggleDoc(item.id)}
              />
              <div>
                <label htmlFor={`chk-${item.id}`} style={{ fontWeight: 600 }}>
                  {item.label}
                </label>
                <div className="frcsn-muted" style={{ fontSize: '0.88rem' }}>
                  <span className="frcsn-badge frcsn-badge-tier">
                    {TIER_LABELS[item.tier] || item.tier}
                  </span>
                  {item.reason}
                </div>
                <PointOfUseSources sourceIds={item.sourceIds} referenceDate={referenceDate} />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="frcsn-no-print">
        <button type="button" className="frcsn-btn frcsn-btn-primary" onClick={onExportCsv}>
          Export safe checklist CSV
        </button>
      </div>
    </section>
  );
}

export function StatusAndEscalationPanel({
  state,
  outcome,
  onChange,
  referenceDate,
}) {
  const { statusGuide, escalationOptions } = outcome;
  const appealEstimate = estimateAppealWindow(state.hearingNoticeDate, referenceDate);

  return (
    <div>
      <section className="frcsn-card" aria-labelledby="frcsn-status-heading">
        <h2 id="frcsn-status-heading">Claim status explanation &amp; indicative appeal window</h2>
        <div className="frcsn-grid">
          <div className="frcsn-field">
            <label htmlFor="frcsn-claim-status">Current claim stage / status</label>
            <select
              id="frcsn-claim-status"
              value={state.claimStatus}
              onChange={(e) => onChange('claimStatus', e.target.value)}
            >
              {CLAIM_STATUS_GUIDES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="frcsn-field">
            <label htmlFor="frcsn-notice-date">
              Written order / resolution receipt date (optional)
            </label>
            <input
              id="frcsn-notice-date"
              type="date"
              value={state.hearingNoticeDate}
              onChange={(e) => onChange('hearingNoticeDate', e.target.value)}
            />
          </div>
        </div>

        <div className="frcsn-card" style={{ marginTop: '0.75rem' }}>
          <h3>{statusGuide.label}</h3>
          <p>{statusGuide.meaning}</p>
          <p>
            <strong>Appeal clock note:</strong> {statusGuide.appealClockNote}
          </p>
          <h4>Safe next steps</h4>
          <ul>
            {statusGuide.safeNextSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
          <PointOfUseSources sourceIds={statusGuide.sourceIds} referenceDate={referenceDate} />
        </div>

        <div
          className={`frcsn-banner ${appealEstimate.status === 'window_elapsed' ? 'frcsn-banner-warning' : ''}`}
          aria-live="polite"
        >
          <strong>Indicative 60-day statutory window check:</strong>{' '}
          {appealEstimate.available
            ? `Estimated date: ${appealEstimate.deadlineDate} (${appealEstimate.daysRemaining} day(s) relative to ${referenceDate}). `
            : ''}
          {appealEstimate.note}
        </div>
      </section>

      <section className="frcsn-card" aria-labelledby="frcsn-escalation-heading">
        <h2 id="frcsn-escalation-heading">Safe escalation options (recommended first)</h2>
        {escalationOptions.map((opt) => (
          <div key={opt.id} className="frcsn-card">
            <div>
              {opt.isRecommended && (
                <span className="frcsn-badge frcsn-badge-complete">Recommended for this stage</span>
              )}
              <span className="frcsn-badge frcsn-badge-tier">{TIER_LABELS[opt.tier]}</span>
              <strong>{opt.title}</strong>
            </div>
            <p style={{ margin: '0.35rem 0' }}>{opt.purpose}</p>
            <p className="frcsn-muted" style={{ margin: 0, fontSize: '0.88rem' }}>
              Caution: {opt.caution}
            </p>
            <PointOfUseSources sourceIds={opt.resolvedSourceIds} referenceDate={referenceDate} />
          </div>
        ))}
      </section>
    </div>
  );
}

export function SourcesLedgerPanel({ outcome }) {
  const { bundle } = outcome;

  return (
    <div>
      <section className="frcsn-card" aria-labelledby="frcsn-sources-heading">
        <h2 id="frcsn-sources-heading">
          Source provenance &amp; freshness ledger ({bundle.jurisdiction.name})
        </h2>
        <p>
          <strong>Summary:</strong> {bundle.healthCounts.total} record(s) —{' '}
          {bundle.healthCounts.complete} complete, {bundle.healthCounts.outdated} outdated,{' '}
          {bundle.healthCounts.superseded} superseded, {bundle.healthCounts.conflicting} conflicting,{' '}
          {bundle.healthCounts.incomplete} incomplete, {bundle.healthCounts.unavailable} unavailable.
        </p>

        <div className="frcsn-table-wrap">
          <table className="frcsn-table">
            <thead>
              <tr>
                <th>Source &amp; Official URL</th>
                <th>Authority &amp; Tier</th>
                <th>Geography &amp; Rule Version</th>
                <th>Last Verified</th>
                <th>Data Quality</th>
              </tr>
            </thead>
            <tbody>
              {bundle.sources.map((src) => (
                <tr key={src.id}>
                  <td>
                    <OfficialSourceLink url={src.sourceUrl} label={src.title} />
                    {src.warningNote && (
                      <div style={{ fontSize: '0.82rem', color: '#7c2d12', marginTop: '0.25rem' }}>
                        {src.warningNote}
                      </div>
                    )}
                    {src.supersededBy && (
                      <div style={{ fontSize: '0.8rem', marginTop: '0.2rem' }}>
                        Superseded by: <code>{src.supersededBy}</code>
                      </div>
                    )}
                  </td>
                  <td>
                    <div>{src.authority}</div>
                    <span className="frcsn-badge frcsn-badge-tier">
                      {TIER_LABELS[src.authorityTier] || src.authorityTier}
                    </span>
                  </td>
                  <td>
                    <div>{src.geography}</div>
                    <div className="frcsn-muted">{src.ruleVersion}</div>
                  </td>
                  <td>
                    {src.lastVerifiedDate || 'Unavailable'}
                    {src.ageDays !== null && (
                      <div className="frcsn-muted">({src.ageDays} days ago)</div>
                    )}
                  </td>
                  <td>
                    <QualityBadge status={src.effectiveQuality} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="frcsn-card" aria-labelledby="frcsn-editorial-heading">
        <h2 id="frcsn-editorial-heading">Editorial notes (separate from official source records)</h2>
        {EDITORIAL_EXPLANATIONS.map((note) => (
          <div key={note.id} style={{ marginBottom: '0.85rem' }}>
            <h3>{note.title}</h3>
            <p>{note.body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

export function DraftsAndCorrectionsPanel({
  state,
  onChange,
  noteFindings,
  followUpDraft,
  correctionForm,
  correctionErrors,
  correctionFindings,
  correctionDraft,
  onCorrectionChange,
  onGenerateCorrection,
  onDownloadDraft,
}) {
  return (
    <div>
      <section className="frcsn-card" aria-labelledby="frcsn-followup-heading">
        <h2 id="frcsn-followup-heading">Privacy-safe written follow-up draft (offline only)</h2>
        <p className="frcsn-muted">
          Enter only masked reference codes and non-sensitive notes. Sensitive items (Aadhaar, phone, email, GPS, compartment numbers, names) are automatically redacted.
        </p>

        <div className="frcsn-grid">
          <div className="frcsn-field">
            <label htmlFor="frcsn-ref-code">Claim / receipt reference (auto-masked)</label>
            <input
              id="frcsn-ref-code"
              type="text"
              placeholder="e.g. FRA-2026-00491"
              value={state.maskedRef}
              onChange={(e) => onChange('maskedRef', e.target.value)}
            />
          </div>
          <div className="frcsn-field">
            <label htmlFor="frcsn-sub-date">Submission date (optional)</label>
            <input
              id="frcsn-sub-date"
              type="date"
              value={state.submissionDate}
              onChange={(e) => onChange('submissionDate', e.target.value)}
            />
          </div>
        </div>

        <div className="frcsn-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="frcsn-safe-note">Procedural note (no names, IDs, GPS, or beat numbers)</label>
          <textarea
            id="frcsn-safe-note"
            rows={3}
            value={state.redactedNote}
            onChange={(e) => onChange('redactedNote', e.target.value)}
            placeholder="Example: Requested certified copy of Gram Sabha resolution after March meeting."
          />
        </div>

        {noteFindings.length > 0 && (
          <div className="frcsn-banner frcsn-banner-warning" role="alert" style={{ marginTop: '0.65rem' }}>
            <strong>Privacy protection triggered:</strong> Detected and redacted{' '}
            {noteFindings.map((f) => `${f.label} (${f.count})`).join(', ')} in exports and local storage.
          </div>
        )}

        <pre className="frcsn-draft-output" style={{ marginTop: '0.75rem' }}>
          {followUpDraft}
        </pre>

        <button
          type="button"
          className="frcsn-btn frcsn-btn-primary frcsn-no-print"
          onClick={() => onDownloadDraft('fra-safe-followup-draft.txt', followUpDraft)}
        >
          Download offline follow-up draft (.txt)
        </button>
      </section>

      <section className="frcsn-card" aria-labelledby="frcsn-correction-heading">
        <h2 id="frcsn-correction-heading">Report an outdated, broken, or conflicting source</h2>
        <p className="frcsn-muted">
          Generates a local redacted correction report draft you can share with maintainers. Nothing is uploaded automatically.
        </p>

        <form onSubmit={onGenerateCorrection} noValidate>
          <div className="frcsn-grid">
            <div className="frcsn-field">
              <label htmlFor="frcsn-corr-source">Source record</label>
              <select
                id="frcsn-corr-source"
                value={correctionForm.sourceId}
                onChange={(e) => onCorrectionChange('sourceId', e.target.value)}
                aria-invalid={Boolean(correctionErrors.sourceId)}
              >
                <option value="">-- Choose a source --</option>
                {AUTHORITATIVE_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
              {correctionErrors.sourceId && (
                <span className="frcsn-field-error" role="alert">
                  {correctionErrors.sourceId}
                </span>
              )}
            </div>

            <div className="frcsn-field">
              <label htmlFor="frcsn-corr-cat">Issue category</label>
              <select
                id="frcsn-corr-cat"
                value={correctionForm.category}
                onChange={(e) => onCorrectionChange('category', e.target.value)}
                aria-invalid={Boolean(correctionErrors.category)}
              >
                {CORRECTION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
              {correctionErrors.category && (
                <span className="frcsn-field-error" role="alert">
                  {correctionErrors.category}
                </span>
              )}
            </div>
          </div>

          <div className="frcsn-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="frcsn-corr-url">Official HTTPS reference URL (optional, .gov.in / .nic.in only)</label>
            <input
              id="frcsn-corr-url"
              type="url"
              placeholder="https://tribal.nic.in"
              value={correctionForm.officialRefUrl}
              onChange={(e) => onCorrectionChange('officialRefUrl', e.target.value)}
              aria-invalid={Boolean(correctionErrors.officialRefUrl)}
            />
            {correctionErrors.officialRefUrl && (
              <span className="frcsn-field-error" role="alert">
                {correctionErrors.officialRefUrl}
              </span>
            )}
          </div>

          <div className="frcsn-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="frcsn-corr-summary">Description of the issue (minimum 15 chars, no personal data)</label>
            <textarea
              id="frcsn-corr-summary"
              rows={3}
              value={correctionForm.summary}
              onChange={(e) => onCorrectionChange('summary', e.target.value)}
              aria-invalid={Boolean(correctionErrors.summary)}
            />
            {correctionErrors.summary && (
              <span className="frcsn-field-error" role="alert">
                {correctionErrors.summary}
              </span>
            )}
          </div>

          {correctionFindings.length > 0 && (
            <div className="frcsn-banner frcsn-banner-warning" role="alert" style={{ marginTop: '0.65rem' }}>
              Sensitive text detected ({correctionFindings.map((f) => f.label).join(', ')}); it will be redacted in the draft.
            </div>
          )}

          <div style={{ marginTop: '0.75rem' }}>
            <button type="submit" className="frcsn-btn frcsn-btn-primary">
              Build safe correction report draft
            </button>
          </div>
        </form>

        {correctionDraft && (
          <div style={{ marginTop: '0.85rem' }}>
            <pre className="frcsn-draft-output">{correctionDraft}</pre>
            <button
              type="button"
              className="frcsn-btn frcsn-no-print"
              onClick={() => onDownloadDraft('fra-source-correction-report.txt', correctionDraft)}
            >
              Download correction report (.txt)
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
