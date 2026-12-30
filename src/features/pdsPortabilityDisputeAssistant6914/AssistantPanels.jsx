/**
 * @file AssistantPanels.jsx
 * @description Modular, accessible panels for the PDS Portability and Ration
 * Entitlement Dispute Assistant (#6914). Every panel surfaces source authority,
 * HTTPS URL, last-verified date, geography, rule version, and freshness badge
 * directly at point of use.
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ESCALATION_LADDER,
  OFFICIAL_SOURCES,
  PDS_GLOSSARY,
  PROCESS_STAGES,
  getSourceById,
} from './catalog.js';
import {
  buildComplaintDraft,
  buildSafeCsvExport,
  buildSafeJsonExport,
  buildSanitizedCorrectionDraft,
  evaluateEntitlementBaseline,
  evaluateSourceFreshness,
  filterSources,
} from './engine.js';
import { detectSensitiveData, redactPdsText } from './privacy.js';
import {
  CARD_CATEGORIES,
  CORRECTION_ISSUE_TYPES,
  FOLLOW_UP_STAGES,
  validateFollowUpEntry,
} from './schema.js';

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

/**
 * Reusable point-of-use source metadata card displaying all required #6914 fields.
 */
export function SourceMetadataCard({ source }) {
  if (!source) return null;
  const modClass = `pds6914-source-card pds6914-source-card--${source.effectiveStatus}`;
  const badgeClass = `pds6914-badge pds6914-badge--${source.effectiveStatus}`;

  return (
    <article className={modClass} data-source-id={source.id}>
      <span className={badgeClass}>{source.statusLabel}</span>
      <h4>{source.title}</h4>
      <dl className="pds6914-meta-list">
        <div>
          <dt><strong>Authority:</strong></dt>
          <dd>{source.issuingAuthority}</dd>
        </div>
        <div>
          <dt><strong>Official source URL:</strong></dt>
          <dd>
            {source.safeSourceUrl ? (
              <a
                href={source.safeSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {source.safeSourceUrl}
              </a>
            ) : (
              <span>Not indexed / unavailable online — verify via State Food portal.</span>
            )}
          </dd>
        </div>
        <div>
          <dt><strong>Last verified:</strong></dt>
          <dd>
            {source.lastVerifiedDate
              ? `${source.lastVerifiedDate}${source.ageDays !== null ? ` (${source.ageDays}d ago; review window ${source.freshnessWindowDays}d)` : ''}`
              : 'Unverified / date not recorded'}
          </dd>
        </div>
        <div>
          <dt><strong>Geography:</strong></dt>
          <dd>{source.applicableGeography}</dd>
        </div>
        <div>
          <dt><strong>Rule version:</strong></dt>
          <dd>{source.ruleVersion}</dd>
        </div>
      </dl>
      {source.caveat && (
        <p className="pds6914-warning-text">
          <strong>Caveat:</strong> {source.caveat}
        </p>
      )}
      {source.supersededById && (
        <p>
          <strong>Replacement reference:</strong> {source.supersededById}
        </p>
      )}
      {source.notes && <p>{source.notes}</p>}
    </article>
  );
}

export function JurisdictionRoutingPanel({ plan }) {
  return (
    <section className="pds6914-panel" aria-labelledby="pds6914-routing-heading">
      <h2 id="pds6914-routing-heading">1. Four-Tier Jurisdiction Routing &amp; Authority Map</h2>
      <p>
        Selected scenario: <strong>{plan.scenario.title}</strong>. {plan.scenario.summary}
      </p>
      <p>
        <strong>Decision tip:</strong> {plan.scenario.decisionTip}
      </p>

      {plan.warnings.length > 0 && (
        <ul className="pds6914-error-list" role="alert">
          {plan.warnings.map((msg) => (
            <li key={msg}>{msg}</li>
          ))}
        </ul>
      )}

      <div className="pds6914-card-grid">
        {plan.tierSources.map((tierItem) => (
          <div className="pds6914-card" key={tierItem.tier}>
            <h3>{tierItem.tier}</h3>
            <p><strong>Authority:</strong> {tierItem.authority}</p>
            <p>{tierItem.responsibility}</p>
            <SourceMetadataCard source={tierItem.source} />
            {tierItem.secondarySource && (
              <SourceMetadataCard source={tierItem.secondarySource} />
            )}
          </div>
        ))}
      </div>

      <h3>Relevant Sources for This Scenario</h3>
      {plan.scenarioSources.map((src) => (
        <SourceMetadataCard key={src.id} source={src} />
      ))}
    </section>
  );
}

export function DocumentsAndEntitlementPanel({
  plan,
  checkedDocIds,
  onToggleDoc,
}) {
  const [cardCategory, setCardCategory] = useState('phh');
  const [seededMembers, setSeededMembers] = useState('3');
  const [receivedKg, setReceivedKg] = useState('');
  const [includesStateTopUp, setIncludesStateTopUp] = useState(false);

  const checkResult = evaluateEntitlementBaseline({
    cardCategory,
    seededMembers,
    receivedKg,
    includesStateTopUp,
  });

  return (
    <section className="pds6914-panel" aria-labelledby="pds6914-docs-heading">
      <h2 id="pds6914-docs-heading">2. Document Preparation &amp; NFSA Baseline Safeguard Check</h2>
      <p>
        Use this checklist to prepare offline records before visiting an official office or filing
        on a government HTTPS portal. Never upload original IDs here.
      </p>

      <ul className="pds6914-checklist">
        {plan.scenario.documents.map((docText, index) => {
          const docId = `${plan.scenario.id}-doc-${index}`;
          return (
            <li key={docId} className="pds6914-checkbox-row">
              <input
                id={docId}
                type="checkbox"
                checked={checkedDocIds.includes(docId)}
                onChange={() => onToggleDoc(docId)}
              />
              <label htmlFor={docId}>{docText}</label>
            </li>
          );
        })}
      </ul>

      <hr />
      <h3>Central NFSA Baseline Check (Safeguarded)</h3>
      <p>
        Checks only central NFSA 2013 Schedule I grain baselines (AAY: 35 kg/household; PHH: 5
        kg/seeded member). Non-NFSA cards and state top-ups are never guessed.
      </p>

      <div className="pds6914-controls-grid">
        <div className="pds6914-field">
          <label htmlFor="pds6914-card-category">Ration card category</label>
          <select
            id="pds6914-card-category"
            className="pds6914-select"
            value={cardCategory}
            onChange={(e) => setCardCategory(e.target.value)}
          >
            {CARD_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'aay' && 'AAY (Antyodaya Anna Yojana)'}
                {cat === 'phh' && 'PHH (Priority Household)'}
                {cat === 'state_non_nfsa' && 'State / Non-NFSA card'}
                {cat === 'unknown_card' && 'Unsure / Unknown category'}
              </option>
            ))}
          </select>
        </div>

        {cardCategory === 'phh' && (
          <div className="pds6914-field">
            <label htmlFor="pds6914-seeded-members">Seeded eligible members</label>
            <input
              id="pds6914-seeded-members"
              type="number"
              min="1"
              max="25"
              className="pds6914-input"
              value={seededMembers}
              onChange={(e) => setSeededMembers(e.target.value)}
            />
          </div>
        )}

        <div className="pds6914-field">
          <label htmlFor="pds6914-received-kg">Grain actually received (kg, optional)</label>
          <input
            id="pds6914-received-kg"
            type="number"
            min="0"
            max="500"
            step="0.5"
            className="pds6914-input"
            value={receivedKg}
            onChange={(e) => setReceivedKg(e.target.value)}
          />
        </div>

        <div className="pds6914-checkbox-row">
          <input
            id="pds6914-topup-check"
            type="checkbox"
            checked={includesStateTopUp}
            onChange={(e) => setIncludesStateTopUp(e.target.checked)}
          />
          <label htmlFor="pds6914-topup-check">
            My state also offers pulses, oil, sugar, festival kits, or DBT cash top-ups
          </label>
        </div>
      </div>

      {!checkResult.ok && (
        <ul className="pds6914-error-list" role="alert">
          {checkResult.errors.map((err) => (
            <li key={err}>{err}</li>
          ))}
        </ul>
      )}

      {checkResult.ok && (
        <div className="pds6914-card" role="status" aria-live="polite">
          {checkResult.expectedCentralKg === null ? (
            <p>
              <strong>Result:</strong> Baseline not calculated for this card category (no guessed
              quota).
            </p>
          ) : (
            <p>
              <strong>Central NFSA baseline:</strong> {checkResult.expectedCentralKg} kg/month
              {checkResult.shortfallKg !== null && (
                <span>
                  {' '}
                  — Possible shortfall vs entered amount: <strong>{checkResult.shortfallKg} kg</strong>
                </span>
              )}
            </p>
          )}
          {checkResult.warnings.map((warn) => (
            <p key={warn} className="pds6914-warning-text">{warn}</p>
          ))}
          <p><small>{checkResult.caveat}</small></p>
        </div>
      )}

      {plan.scenarioSources[0] && (
        <SourceMetadataCard source={plan.scenarioSources[0]} />
      )}
    </section>
  );
}

export function ProcessAndFollowUpPanel({
  followUps,
  onAddFollowUp,
  onClearFollowUps,
  referenceDate,
}) {
  const [date, setDate] = useState(referenceDate);
  const [stage, setStage] = useState('fps_raised');
  const [summary, setSummary] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [exportStatus, setExportStatus] = useState('');

  const sensitiveWarnings = detectSensitiveData(summary);

  function handleSubmit(event) {
    event.preventDefault();
    const validation = validateFollowUpEntry({ date, stage, summary });
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }
    setFormErrors([]);
    onAddFollowUp({
      id: `fu-${Date.now()}`,
      date,
      stage,
      summary: redactPdsText(summary, { max: 300, multiline: false }),
    });
    setSummary('');
  }

  return (
    <section className="pds6914-panel" aria-labelledby="pds6914-process-heading">
      <h2 id="pds6914-process-heading">3. Process Stages &amp; Private Local Follow-Up Log</h2>

      <ol className="pds6914-timeline">
        {PROCESS_STAGES.map((item) => {
          const src = evaluateSourceFreshness(getSourceById(item.sourceId), referenceDate);
          return (
            <li key={item.step}>
              <strong>Stage {item.step}: {item.title}</strong> ({item.actor})
              <p>{item.meaning}</p>
              <SourceMetadataCard source={src} />
            </li>
          );
        })}
      </ol>

      <hr />
      <h3>Optional Local Follow-Up Log (Redacted Before Save)</h3>
      <form onSubmit={handleSubmit} noValidate>
        <div className="pds6914-controls-grid">
          <div className="pds6914-field">
            <label htmlFor="pds6914-fu-date">Date (YYYY-MM-DD)</label>
            <input
              id="pds6914-fu-date"
              type="text"
              className="pds6914-input"
              placeholder="2026-12-30"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="pds6914-field">
            <label htmlFor="pds6914-fu-stage">Stage</label>
            <select
              id="pds6914-fu-stage"
              className="pds6914-select"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              {FOLLOW_UP_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="pds6914-field">
          <label htmlFor="pds6914-fu-summary">Short non-sensitive note</label>
          <textarea
            id="pds6914-fu-summary"
            className="pds6914-textarea"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Example: Requested ePoS retry at destination shop; asked to log stockout."
          />
        </div>
        {sensitiveWarnings.length > 0 && (
          <p className="pds6914-warning-text" role="alert">
            Sensitive pattern detected ({sensitiveWarnings.join(', ')}). It will be redacted
            automatically before saving.
          </p>
        )}
        {formErrors.length > 0 && (
          <ul className="pds6914-error-list" role="alert">
            {formErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        )}
        <div className="pds6914-btn-row">
          <button type="submit" className="pds6914-btn">Add local note</button>
          <button
            type="button"
            className="pds6914-btn pds6914-btn--secondary"
            disabled={followUps.length === 0}
            onClick={() => {
              triggerDownload('pds-6914-followups.csv', buildSafeCsvExport(followUps), 'text/csv;charset=utf-8');
              setExportStatus('CSV download prepared with formula neutralization and redaction.');
            }}
          >
            Export redacted CSV
          </button>
          <button
            type="button"
            className="pds6914-btn pds6914-btn--secondary"
            disabled={followUps.length === 0}
            onClick={() => {
              triggerDownload('pds-6914-followups.json', buildSafeJsonExport(followUps), 'application/json;charset=utf-8');
              setExportStatus('JSON download prepared with redacted entries.');
            }}
          >
            Export redacted JSON
          </button>
          <button
            type="button"
            className="pds6914-btn pds6914-btn--secondary"
            disabled={followUps.length === 0}
            onClick={onClearFollowUps}
          >
            Clear log
          </button>
        </div>
      </form>

      {exportStatus && <p role="status" aria-live="polite">{exportStatus}</p>}

      {followUps.length === 0 ? (
        <EmptyState
          compact
          title="No follow-up notes yet"
          message="Add a non-sensitive note above to track your own preparation timeline locally."
        />
      ) : (
        <ul>
          {followUps.map((item) => (
            <li key={item.id}>
              <strong>{item.date}</strong> [{item.stage.replace(/_/g, ' ')}]: {item.summary}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function EscalationAndDraftPanel({
  plan,
  incidentDate,
  draftNote,
  onDraftNoteChange,
  referenceDate,
}) {
  const [reviewed, setReviewed] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState('');

  const sensitiveHits = detectSensitiveData(draftNote);
  const draftText = buildComplaintDraft({
    plan,
    incidentDate,
    draftNote,
  });

  async function handleCopy() {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(draftText);
        setCopyFeedback('Redacted draft copied locally. Civic Help Setu did NOT submit this draft.');
      } else {
        setCopyFeedback('Clipboard unavailable in this environment; copy manually from preview.');
      }
    } catch {
      setCopyFeedback('Copy blocked by browser permissions; select text manually from preview.');
    }
  }

  return (
    <section className="pds6914-panel" aria-labelledby="pds6914-escalate-heading">
      <h2 id="pds6914-escalate-heading">4. Safe Escalation Ladder &amp; Redacted Draft Builder</h2>
      <div className="pds6914-card-grid">
        {ESCALATION_LADDER.map((tier) => {
          const src = evaluateSourceFreshness(getSourceById(tier.sourceId), referenceDate);
          return (
            <div className="pds6914-card" key={tier.level}>
              <h3>{tier.level}</h3>
              <p><strong>Authority:</strong> {tier.authority}</p>
              <p><strong>When to use:</strong> {tier.whenToUse}</p>
              <p><strong>Safety note:</strong> {tier.safetyNote}</p>
              <SourceMetadataCard source={src} />
            </div>
          );
        })}
      </div>

      <hr />
      <h3>Private Complaint Preparation Draft (Review-Gated)</h3>
      <div className="pds6914-field">
        <label htmlFor="pds6914-draft-note">Describe the issue (no personal IDs)</label>
        <textarea
          id="pds6914-draft-note"
          className="pds6914-textarea"
          value={draftNote}
          onChange={(e) => {
            setReviewed(false);
            onDraftNoteChange(e.target.value);
          }}
          placeholder="Example: Destination shop refused inter-state ONORC portability citing card surrender."
        />
      </div>

      {sensitiveHits.length > 0 && (
        <p className="pds6914-warning-text" role="alert">
          Sensitive data spotted ({sensitiveHits.join(', ')}). It is automatically masked in the
          preview below.
        </p>
      )}

      <pre className="pds6914-preview" aria-label="Redacted complaint draft preview">
        {draftText}
      </pre>

      <div className="pds6914-checkbox-row">
        <input
          id="pds6914-review-confirm"
          type="checkbox"
          checked={reviewed}
          onChange={(e) => setReviewed(e.target.checked)}
        />
        <label htmlFor="pds6914-review-confirm">
          I reviewed this redacted preview and understand copying/printing does not submit a
          government complaint.
        </label>
      </div>

      <div className="pds6914-btn-row">
        <button
          type="button"
          className="pds6914-btn"
          disabled={!reviewed}
          onClick={handleCopy}
        >
          Copy redacted draft
        </button>
        <button
          type="button"
          className="pds6914-btn pds6914-btn--secondary"
          disabled={!reviewed}
          onClick={() => typeof window !== 'undefined' && window.print?.()}
        >
          Print preparation sheet
        </button>
      </div>
      {copyFeedback && <p role="status" aria-live="polite">{copyFeedback}</p>}
    </section>
  );
}

export function SourcesDirectoryPanel({ referenceDate }) {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [status, setStatus] = useState('all');

  const results = filterSources({ query, tier, status, referenceDate });

  return (
    <section className="pds6914-panel" aria-labelledby="pds6914-sources-heading">
      <h2 id="pds6914-sources-heading">5. Official Source Directory &amp; Freshness Audit</h2>
      <div className="pds6914-controls-grid">
        <div className="pds6914-field">
          <label htmlFor="pds6914-src-query">Search authority, state, or note</label>
          <input
            id="pds6914-src-query"
            type="search"
            className="pds6914-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. ONORC, Maharashtra, stale, helpline"
          />
        </div>
        <div className="pds6914-field">
          <label htmlFor="pds6914-src-tier">Jurisdiction tier</label>
          <select
            id="pds6914-src-tier"
            className="pds6914-select"
            value={tier}
            onChange={(e) => setTier(e.target.value)}
          >
            <option value="all">All tiers</option>
            <option value="central">Central</option>
            <option value="state">State / UT</option>
            <option value="district">District</option>
            <option value="local">Local body</option>
          </select>
        </div>
        <div className="pds6914-field">
          <label htmlFor="pds6914-src-status">Freshness / data status</label>
          <select
            id="pds6914-src-status"
            className="pds6914-select"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="stale">Stale</option>
            <option value="conflicting">Conflicting</option>
            <option value="incomplete">Incomplete</option>
            <option value="unavailable">Unavailable</option>
            <option value="superseded">Superseded</option>
            <option value="out_of_scope">Out of scope</option>
          </select>
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          compact
          title="No matching official sources"
          message="Try clearing your search or choosing All tiers / All statuses."
          actionLabel="Reset filters"
          onAction={() => {
            setQuery('');
            setTier('all');
            setStatus('all');
          }}
        />
      ) : (
        results.map((src) => <SourceMetadataCard key={src.id} source={src} />)
      )}
    </section>
  );
}

export function CorrectionReportPanel({ referenceDate }) {
  const [issueType, setIssueType] = useState('outdated_link');
  const [sourceId, setSourceId] = useState('src-state-up');
  const [geography, setGeography] = useState('Uttar Pradesh');
  const [observedDate, setObservedDate] = useState(referenceDate);
  const [officialUrl, setOfficialUrl] = useState('');
  const [description, setDescription] = useState('');
  const [result, setResult] = useState(null);

  function handleGenerate(event) {
    event.preventDefault();
    setResult(
      buildSanitizedCorrectionDraft({
        issueType,
        sourceId,
        geography,
        observedDate,
        officialUrl,
        description,
      })
    );
  }

  return (
    <section className="pds6914-panel" aria-labelledby="pds6914-correction-heading">
      <h2 id="pds6914-correction-heading">6. Report Data Gap or Correction (Local Preview Only)</h2>
      <p>
        Generates a redacted Markdown report you can manually review and share with maintainers.
        Nothing is sent or posted automatically.
      </p>

      <form onSubmit={handleGenerate} noValidate>
        <div className="pds6914-controls-grid">
          <div className="pds6914-field">
            <label htmlFor="pds6914-corr-type">Issue type</label>
            <select
              id="pds6914-corr-type"
              className="pds6914-select"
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
          <div className="pds6914-field">
            <label htmlFor="pds6914-corr-source">Affected catalog source</label>
            <select
              id="pds6914-corr-source"
              className="pds6914-select"
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
            >
              {OFFICIAL_SOURCES.map((src) => (
                <option key={src.id} value={src.id}>
                  {src.id} — {src.title}
                </option>
              ))}
            </select>
          </div>
          <div className="pds6914-field">
            <label htmlFor="pds6914-corr-geo">State / UT / district scope</label>
            <input
              id="pds6914-corr-geo"
              type="text"
              className="pds6914-input"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
            />
          </div>
          <div className="pds6914-field">
            <label htmlFor="pds6914-corr-date">Observed date (YYYY-MM-DD)</label>
            <input
              id="pds6914-corr-date"
              type="text"
              className="pds6914-input"
              value={observedDate}
              onChange={(e) => setObservedDate(e.target.value)}
            />
          </div>
        </div>
        <div className="pds6914-field">
          <label htmlFor="pds6914-corr-url">Official HTTPS URL (optional; non-HTTPS rejected)</label>
          <input
            id="pds6914-corr-url"
            type="url"
            className="pds6914-input"
            placeholder="https://fcs.up.gov.in/"
            value={officialUrl}
            onChange={(e) => setOfficialUrl(e.target.value)}
          />
        </div>
        <div className="pds6914-field">
          <label htmlFor="pds6914-corr-desc">Description (minimum 15 chars; personal data auto-redacted)</label>
          <textarea
            id="pds6914-corr-desc"
            className="pds6914-textarea"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Example: Portal moved grievance link to a new official HTTPS path."
          />
        </div>
        <div className="pds6914-btn-row">
          <button type="submit" className="pds6914-btn">
            Generate sanitized correction preview
          </button>
        </div>
      </form>

      {result && !result.ok && (
        <ul className="pds6914-error-list" role="alert">
          {result.errors.map((err) => (
            <li key={err}>{err}</li>
          ))}
        </ul>
      )}

      {result && result.ok && (
        <div>
          {result.urlRejected && (
            <p className="pds6914-warning-text" role="alert">
              Non-HTTPS or invalid URL was rejected and excluded from the preview.
            </p>
          )}
          <pre className="pds6914-preview" aria-label="Sanitized correction report preview">
            {result.markdown}
          </pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="pds6914-panel" aria-labelledby="pds6914-glossary-heading">
      <h2 id="pds6914-glossary-heading">7. Plain-Language PDS Glossary</h2>
      <div className="pds6914-card-grid">
        {PDS_GLOSSARY.map((item) => (
          <div className="pds6914-card" key={item.term}>
            <h3>{item.term}</h3>
            <p>{item.meaning}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
