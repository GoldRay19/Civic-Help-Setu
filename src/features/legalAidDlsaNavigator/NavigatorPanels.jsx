/**
 * @file NavigatorPanels.jsx
 * @description Citizen-facing workflow panels for the Legal Aid Eligibility
 * and DLSA/SLSA Navigator (#7309).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITY_TIERS,
  ELIGIBILITY_RULES,
  ESCALATION_LADDER,
  GLOSSARY_TERMS,
  GUIDE_META,
  MATTER_TYPES,
  PROGRESS_STAGES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  createLocalProgressNote,
  evaluateSourceStatus,
  filterAuthorityDirectory,
  formatProgressExport,
  getFeeAndDeadlineDetails,
  getSourceById,
  resolveLegalAidRoute,
} from './engine.js';
import { CORRECTION_TYPE_OPTIONS } from './schema.js';
import { sanitizeOfficialUrl } from './privacy.js';

function StatusBadge({ evaluation }) {
  const status = evaluation?.status || 'unavailable';
  const badge = evaluation?.badge || '[UNAVAILABLE]';
  return <span className={`lan-badge lan-badge--${status}`}>{badge}</span>;
}

function SourceMeta({ source, evaluation }) {
  if (!source) {
    return (
      <div className="lan-meta-line">
        <span className="lan-badge lan-badge--unavailable">[UNAVAILABLE]</span>
        <span>Official source record missing.</span>
      </div>
    );
  }
  const safeHref = sanitizeOfficialUrl(source.sourceUrl);
  const evalObj = evaluation || evaluateSourceStatus(source);
  return (
    <div className="lan-meta-line">
      <StatusBadge evaluation={evalObj} />
      <span>
        <strong>Jurisdiction:</strong> {source.jurisdiction}
      </span>
      <span>
        <strong>Last verified:</strong> {source.lastVerifiedAt}
      </span>
      {safeHref ? (
        <a
          className="lan-source-link"
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
        >
          {source.title} (official)
        </a>
      ) : (
        <span>{source.title}</span>
      )}
    </div>
  );
}

export function EligibilityRoutePanel({ state, onUpdate }) {
  const route = useMemo(
    () =>
      resolveLegalAidRoute({
        stateId: state.stateId,
        matterType: state.matterType,
        eligibilityRuleId: state.eligibilityRuleId,
      }),
    [state.stateId, state.matterType, state.eligibilityRuleId]
  );

  const selectedRuleSource = getSourceById(route.rule.sourceId);

  return (
    <section className="lan-panel" aria-labelledby="lan-route-heading">
      <h2 id="lan-route-heading">Eligibility Category &amp; DLSA/SLSA Route Finder</h2>
      <p className="lan-muted">
        Select your state/UT, legal matter type, and closest Section 12 category to view the
        likely authority pathway. This tool provides informational navigation only — final
        eligibility is determined solely by the Legal Services Authority.
      </p>

      <div className="lan-grid">
        <div className="lan-field">
          <label htmlFor="lan-state-select">State / Union Territory</label>
          <select
            id="lan-state-select"
            className="lan-select"
            value={state.stateId}
            onChange={(e) => onUpdate({ stateId: e.target.value })}
          >
            {STATE_PROFILES.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lan-field">
          <label htmlFor="lan-matter-select">Type of legal matter / court forum</label>
          <select
            id="lan-matter-select"
            className="lan-select"
            value={state.matterType}
            onChange={(e) => onUpdate({ matterType: e.target.value })}
          >
            {MATTER_TYPES.map((mt) => (
              <option key={mt.id} value={mt.id}>
                {mt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lan-field">
          <label htmlFor="lan-rule-select">Potential Section 12 category</label>
          <select
            id="lan-rule-select"
            className="lan-select"
            value={state.eligibilityRuleId}
            onChange={(e) => onUpdate({ eligibilityRuleId: e.target.value })}
          >
            {ELIGIBILITY_RULES.map((rule) => (
              <option key={rule.id} value={rule.id}>
                {rule.section} — {rule.category}
              </option>
            ))}
          </select>
        </div>
      </div>

      {route.urgentCustodyAlert && (
        <div className="lan-banner lan-banner--emergency" role="alert">
          <strong>Urgent Custody / Remand Note:</strong> Do not wait on a web guide for a person
          in custody. Approach the Prison Legal Aid Clinic, DLSA Secretary, or LADCS desk at the
          nearest district court immediately (reference helpline: 15100; emergency: 112).
        </div>
      )}

      {route.sensitiveSafetyAlert && (
        <div className="lan-banner lan-banner--emergency" role="alert">
          <strong>Safety &amp; Confidentiality Notice:</strong> Do not type personal details or
          incident descriptions into this browser tool. Contact emergency services (112) or the
          DLSA/TLSC Front Office directly for confidential support.
        </div>
      )}

      <div className="lan-card lan-card--result" aria-live="polite">
        <div className="lan-card-head">
          <strong>Recommended Starting Authority ({route.targetTier.toUpperCase()} tier)</strong>
          <span className={`lan-badge lan-badge--${route.hasFreshnessWarning ? 'outdated' : 'verified'}`}>
            {route.hasFreshnessWarning ? 'CHECK PORTAL STATUS' : 'OFFICIAL SOURCES LINKED'}
          </span>
        </div>
        <p style={{ margin: '0.3rem 0', fontSize: '1.05rem', fontWeight: 700 }}>
          {route.primaryAuthority}
        </p>
        <p className="lan-muted" style={{ margin: '0.2rem 0' }}>
          <strong>Supervising / Next-tier Authority:</strong> {route.secondaryAuthority}
        </p>
        <p style={{ margin: '0.5rem 0' }}>{route.routingRationale}</p>
        <p className="lan-muted" style={{ margin: '0.4rem 0' }}>
          <strong>Coverage note ({route.stateProfile.label}):</strong> {route.coverageNote}
        </p>
      </div>

      <div className="lan-card">
        <div className="lan-card-head">
          <strong>{route.rule.section}: {route.rule.category}</strong>
          <span className="lan-badge lan-badge--incomplete">
            {route.rule.incomeCeilingApplies ? 'INCOME CHECK REQUIRED' : 'CATEGORY-BASED'}
          </span>
        </div>
        <p style={{ margin: '0.4rem 0' }}>{route.rule.plainLanguage}</p>
        <p className="lan-muted" style={{ margin: '0.3rem 0' }}>
          <strong>Likely supporting proof:</strong> {route.rule.likelyProof}
        </p>
        <p className="lan-muted" style={{ margin: '0.3rem 0' }}>
          <strong>Caveat:</strong> {route.rule.caveat}
        </p>
        {route.incomeWarning && (
          <div className="lan-banner lan-banner--warning">
            <strong>State / Court Income Ceiling Variation:</strong> {route.incomeWarning}
          </div>
        )}
        <SourceMeta source={selectedRuleSource} />
      </div>

      <h3>Linked Official State &amp; National Sources</h3>
      {route.linkedSources.map((src) => (
        <div key={src.id} className="lan-card">
          <strong>{src.title}</strong>
          <p className="lan-muted" style={{ margin: '0.3rem 0' }}>
            {src.notes}
          </p>
          <SourceMeta source={src} evaluation={src.evaluation} />
        </div>
      ))}
    </section>
  );
}

export function DirectoryPanel({ state }) {
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState(state.stateId || 'all');
  const [tierFilter, setTierFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');

  const results = useMemo(
    () =>
      filterAuthorityDirectory({
        query,
        stateId: stateFilter,
        tier: tierFilter,
        freshness: freshnessFilter,
      }),
    [query, stateFilter, tierFilter, freshnessFilter]
  );

  const resetFilters = () => {
    setQuery('');
    setStateFilter('all');
    setTierFilter('all');
    setFreshnessFilter('all');
  };

  return (
    <section className="lan-panel" aria-labelledby="lan-directory-heading">
      <h2 id="lan-directory-heading">Official DLSA / SLSA / TLSC Directory</h2>
      <p className="lan-muted">
        Every entry links to a vetted HTTPS <code>.gov.in</code> / <code>.nic.in</code> portal
        and displays jurisdiction, freshness status, and last-verified date. Entries older than{' '}
        {GUIDE_META.staleThresholdDays} days automatically display <code>[OUTDATED]</code>.
      </p>

      <div className="lan-grid">
        <div className="lan-field">
          <label htmlFor="lan-dir-search">Search authority, service, or jurisdiction</label>
          <input
            id="lan-dir-search"
            type="search"
            className="lan-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Maharashtra, LADCS, SCLSC, clinic"
          />
        </div>

        <div className="lan-field">
          <label htmlFor="lan-dir-state">Filter by state / UT</label>
          <select
            id="lan-dir-state"
            className="lan-select"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
          >
            <option value="all">All states &amp; national</option>
            {STATE_PROFILES.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lan-field">
          <label htmlFor="lan-dir-tier">Filter by tier</label>
          <select
            id="lan-dir-tier"
            className="lan-select"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
          >
            <option value="all">All tiers</option>
            {AUTHORITY_TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lan-field">
          <label htmlFor="lan-dir-freshness">Filter by freshness status</label>
          <select
            id="lan-dir-freshness"
            className="lan-select"
            value={freshnessFilter}
            onChange={(e) => setFreshnessFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="outdated">Outdated (&gt;180 days)</option>
            <option value="incomplete">Incomplete</option>
            <option value="conflicting">Conflicting</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          title="No matching authorities found"
          message="No indexed directory records matched your current search or filters. This does not mean legal aid is unavailable in your district — check the official NALSA directory directly."
          actionLabel="Reset filters"
          onAction={resetFilters}
          provenanceNote="Official directory fallback: https://nalsa.gov.in/directory/"
        />
      ) : (
        <div aria-live="polite">
          <p className="lan-muted">
            Showing <strong>{results.length}</strong> directory record{results.length === 1 ? '' : 's'}.
          </p>
          {results.map((entry) => (
            <article key={entry.id} className="lan-card">
              <div className="lan-card-head">
                <strong>{entry.name}</strong>
                <StatusBadge evaluation={entry.evaluation} />
              </div>
              <p className="lan-muted" style={{ margin: '0.25rem 0' }}>
                <strong>Coverage:</strong> {entry.districtCoverage}
              </p>
              <p style={{ margin: '0.3rem 0' }}>{entry.contactNote}</p>
              <p className="lan-muted" style={{ margin: '0.25rem 0' }}>
                <strong>Services:</strong> {entry.services.join(', ')}
              </p>
              <SourceMeta source={entry.source} evaluation={entry.evaluation} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function DocumentsAndFeesPanel({ state, onToggleDoc }) {
  const checklist = useMemo(
    () =>
      buildDocumentChecklist({
        eligibilityRuleId: state.eligibilityRuleId,
        matterType: state.matterType,
      }),
    [state.eligibilityRuleId, state.matterType]
  );
  const feeRules = useMemo(() => getFeeAndDeadlineDetails(), []);
  const checkedSet = useMemo(() => new Set(state.checkedDocIds || []), [state.checkedDocIds]);
  const completedCount = checklist.filter((d) => checkedSet.has(d.id)).length;
  const percent = checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;

  return (
    <section className="lan-panel" aria-labelledby="lan-docs-heading">
      <h2 id="lan-docs-heading">Document Checklist, Fees &amp; Deadlines</h2>
      <p className="lan-muted">
        Tailored to your selected category and matter type. <strong>No file uploads</strong> are
        accepted here — tick items only as a personal readiness checklist.
      </p>

      <div aria-live="polite">
        <strong>
          Readiness: {completedCount} of {checklist.length} prepared ({percent}%)
        </strong>
        <div
          className="lan-progress-track"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Document checklist readiness"
        >
          <div className="lan-progress-fill" style={{ width: `${percent}%` }} />
        </div>
      </div>

      {checklist.map((item) => (
        <div key={item.id} className="lan-checklist-item">
          <input
            id={`lan-doc-${item.id}`}
            type="checkbox"
            checked={checkedSet.has(item.id)}
            onChange={() => onToggleDoc(item.id)}
          />
          <div>
            <label htmlFor={`lan-doc-${item.id}`} style={{ fontWeight: 600, cursor: 'pointer' }}>
              {item.label}
            </label>
            <p className="lan-muted" style={{ margin: '0.2rem 0 0' }}>
              Privacy tip: {item.privacyTip}
            </p>
            <SourceMeta source={item.source} evaluation={item.evaluation} />
          </div>
        </div>
      ))}

      <h3>Fees, Thresholds &amp; Deadline Transparency</h3>
      {feeRules.map((rule) => (
        <article key={rule.id} className="lan-card">
          <div className="lan-card-head">
            <strong>{rule.title}</strong>
            <span className={`lan-badge lan-badge--${rule.status}`}>
              [{rule.status.toUpperCase()}]
            </span>
          </div>
          <p style={{ margin: '0.25rem 0', fontWeight: 600 }}>{rule.valueDisplay}</p>
          <p className="lan-muted" style={{ margin: '0.25rem 0' }}>
            <strong>Applies to:</strong> {rule.jurisdiction}
          </p>
          <p style={{ margin: '0.3rem 0' }}>{rule.plainLanguage}</p>
          <SourceMeta source={rule.source} evaluation={rule.evaluation} />
        </article>
      ))}
    </section>
  );
}

export function ProgressTrackerPanel({ state, onAddNote, onDeleteNote, onClearNotes }) {
  const [label, setLabel] = useState('');
  const [stageId, setStageId] = useState('preparing_docs');
  const [noteText, setNoteText] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [errors, setErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');
  const [exportPreview, setExportPreview] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setStatusMessage('');
    const result = createLocalProgressNote({ label, stageId, noteText, nextFollowUpDate });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    onAddNote(result.note);
    setLabel('');
    setNoteText('');
    setNextFollowUpDate('');
    if (result.note.redactedFlags.length > 0) {
      setStatusMessage(
        `Saved locally with automatic redaction (${result.note.redactedFlags.join(', ')} masked). Nothing was sent to any server.`
      );
    } else {
      setStatusMessage(
        state.storageConsent
          ? 'Saved locally in your browser. Not connected to live LSAMS status.'
          : 'Added to this browser session only (enable storage consent above to persist across reloads).'
      );
    }
  };

  return (
    <section className="lan-panel" aria-labelledby="lan-progress-heading">
      <h2 id="lan-progress-heading">Local Application Progress Tracker (Non-Live)</h2>
      <div className="lan-banner lan-banner--warning">
        <strong>Not a Live Status Tracker:</strong> Civic Help Setu has no connection to LSAMS,
        SLSA, or DLSA databases. Use this panel only for your own private follow-up log, and keep
        real Aadhaar, phone, case, CNR, or FIR numbers out of your notes (sensitive patterns are
        automatically masked before saving).
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="lan-grid">
          <div className="lan-field">
            <label htmlFor="lan-note-label">Short label (no personal names)</label>
            <input
              id="lan-note-label"
              className="lan-input"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g., Family maintenance application"
            />
          </div>
          <div className="lan-field">
            <label htmlFor="lan-note-stage">Current stage</label>
            <select
              id="lan-note-stage"
              className="lan-select"
              value={stageId}
              onChange={(e) => setStageId(e.target.value)}
            >
              {PROGRESS_STAGES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>
          <div className="lan-field">
            <label htmlFor="lan-note-date">Optional reminder date (YYYY-MM-DD)</label>
            <input
              id="lan-note-date"
              type="text"
              className="lan-input"
              value={nextFollowUpDate}
              onChange={(e) => setNextFollowUpDate(e.target.value)}
              placeholder="e.g., 2027-01-15"
            />
          </div>
        </div>

        <div className="lan-field">
          <label htmlFor="lan-note-text">Notes (automatically redacted before saving)</label>
          <textarea
            id="lan-note-text"
            className="lan-textarea"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="e.g., Submitted offline copy at Front Office; asked to check back after clerk verification."
          />
        </div>

        {errors.length > 0 && (
          <div className="lan-banner lan-banner--error" role="alert">
            <strong>Please fix the following:</strong>
            <ul style={{ margin: '0.35rem 0 0' }}>
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {statusMessage && (
          <div className="lan-banner lan-banner--success" role="status" aria-live="polite">
            {statusMessage}
          </div>
        )}

        <div className="lan-actions">
          <button type="submit" className="lan-btn">
            Save Local Progress Note
          </button>
          <button
            type="button"
            className="lan-btn lan-btn--secondary"
            onClick={() => setExportPreview(formatProgressExport(state.progressNotes, 'txt'))}
          >
            Preview Redacted TXT Export
          </button>
          <button
            type="button"
            className="lan-btn lan-btn--secondary"
            onClick={() => setExportPreview(formatProgressExport(state.progressNotes, 'json'))}
          >
            Preview Redacted JSON Export
          </button>
          {state.progressNotes.length > 0 && (
            <button type="button" className="lan-btn lan-btn--danger" onClick={onClearNotes}>
              Clear All Notes
            </button>
          )}
        </div>
      </form>

      {exportPreview && (
        <div style={{ marginTop: '0.9rem' }}>
          <h3>Redacted Local Export Preview</h3>
          <pre className="lan-code-box">{exportPreview}</pre>
        </div>
      )}

      <h3>Saved Notes ({state.progressNotes.length})</h3>
      {state.progressNotes.length === 0 ? (
        <EmptyState
          title="No local progress notes yet"
          message="Add your first milestone note above to track your application steps privately on this device."
        />
      ) : (
        state.progressNotes.map((entry) => {
          const stageObj = PROGRESS_STAGES.find((s) => s.id === entry.stageId) || PROGRESS_STAGES[0];
          return (
            <article key={entry.id} className="lan-card">
              <div className="lan-card-head">
                <strong>{entry.label}</strong>
                <button
                  type="button"
                  className="lan-btn lan-btn--danger"
                  onClick={() => onDeleteNote(entry.id)}
                >
                  Remove
                </button>
              </div>
              <p className="lan-muted" style={{ margin: '0.2rem 0' }}>
                <strong>Stage:</strong> {stageObj.label}
                {entry.nextFollowUpDate ? ` | Reminder: ${entry.nextFollowUpDate}` : ''}
              </p>
              <p style={{ margin: '0.35rem 0' }}>{entry.noteText}</p>
              {entry.redactedFlags?.length > 0 && (
                <p className="lan-muted" style={{ margin: '0.2rem 0' }}>
                  Privacy shield masked: {entry.redactedFlags.join(', ')}.
                </p>
              )}
            </article>
          );
        })
      )}
    </section>
  );
}

export function FollowUpAndGlossaryPanel() {
  return (
    <section className="lan-panel" aria-labelledby="lan-followup-heading">
      <h2 id="lan-followup-heading">Follow-Up Steps, Escalation Ladder &amp; Glossary</h2>
      <p className="lan-muted">
        Always verify the active contact link on official portals before sending correspondence.
        No turnaround SLA days are promised here because timelines vary across authorities.
      </p>

      <h3>Escalation Ladder</h3>
      <ol className="lan-step-list">
        {ESCALATION_LADDER.map((item) => {
          const src = getSourceById(item.sourceId);
          return (
            <li key={item.step}>
              <strong>{item.authority}</strong> — <em>{item.whenToUse}</em>
              <br />
              <span>{item.action}</span>
              <SourceMeta source={src} />
            </li>
          );
        })}
      </ol>

      <h3>Plain-Language Legal Aid Glossary</h3>
      <div className="lan-grid">
        {GLOSSARY_TERMS.map((item) => {
          const src = getSourceById(item.sourceId);
          return (
            <article key={item.term} className="lan-card">
              <strong>{item.term}</strong>
              <p style={{ margin: '0.3rem 0' }}>{item.plain}</p>
              <SourceMeta source={src} />
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function ReportIssuePanel() {
  const [issueType, setIssueType] = useState('outdated_url');
  const [geography, setGeography] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState([]);
  const [draftJson, setDraftJson] = useState('');

  const handleBuild = (e) => {
    e.preventDefault();
    const res = buildCorrectionReportDraft({ issueType, geography, officialUrl, summary });
    if (!res.ok) {
      setErrors(res.errors);
      setDraftJson('');
      return;
    }
    setErrors([]);
    setDraftJson(res.json);
  };

  return (
    <section className="lan-panel" aria-labelledby="lan-report-heading">
      <h2 id="lan-report-heading">Report Outdated, Missing, or Conflicting Information</h2>
      <p className="lan-muted">
        Builds a <strong>local, unsent JSON draft</strong> you can paste into a GitHub issue or
        pull request. Nothing leaves your browser. Personal data is blocked automatically without
        echoing your input.
      </p>

      <form onSubmit={handleBuild} noValidate>
        <div className="lan-grid">
          <div className="lan-field">
            <label htmlFor="lan-rep-type">Issue type</label>
            <select
              id="lan-rep-type"
              className="lan-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_TYPE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="lan-field">
            <label htmlFor="lan-rep-geo">Affected state / UT / district</label>
            <input
              id="lan-rep-geo"
              className="lan-input"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
              placeholder="e.g., Tamil Nadu — Chennai"
            />
          </div>
        </div>

        <div className="lan-field">
          <label htmlFor="lan-rep-url">Optional official HTTPS .gov.in / .nic.in URL</label>
          <input
            id="lan-rep-url"
            className="lan-input"
            value={officialUrl}
            onChange={(e) => setOfficialUrl(e.target.value)}
            placeholder="https://nalsa.gov.in/directory/"
          />
        </div>

        <div className="lan-field">
          <label htmlFor="lan-rep-summary">Correction summary (minimum 15 characters, no PII)</label>
          <textarea
            id="lan-rep-summary"
            className="lan-textarea"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe which portal link, notification, or district listing needs review."
          />
        </div>

        {errors.length > 0 && (
          <div className="lan-banner lan-banner--error" role="alert">
            <ul style={{ margin: 0 }}>
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <button type="submit" className="lan-btn">
          Build Local Correction Draft
        </button>
      </form>

      {draftJson && (
        <div style={{ marginTop: '0.9rem' }}>
          <div className="lan-banner lan-banner--success" role="status">
            Draft generated locally (not transmitted). Copy it into a GitHub issue for maintainer
            verification against official portals.
          </div>
          <pre className="lan-code-box">{draftJson}</pre>
        </div>
      )}
    </section>
  );
}
