import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CASE_STATUS_OPTIONS,
  CORRECTION_TYPES,
  DEFECT_SCENARIOS,
  DLP_WINDOW_OPTIONS,
  FRESHNESS_STATUSES,
  LOCAL_BODY_TYPES,
  REPORTER_ROLES,
  ROAD_CATEGORIES,
} from './schema.js';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  detectRedactionChanges,
  maskReferenceId,
  sanitizeTrackerEntry,
} from './privacy.js';
import {
  buildCorrectionDraft,
  buildSafeExportJson,
  buildSafeExportText,
  filterSources,
} from './engine.js';

export function FreshnessBadge({ freshness }) {
  const status = freshness?.status || FRESHNESS_STATUSES.VERIFIED;
  const className = `prwqd-badge prwqd-badge-${status}`;
  return (
    <span className={className} title={freshness?.reason || ''}>
      {freshness?.label || 'Verified Snapshot'}
    </span>
  );
}

export function SourceMetadataCard({ source, isOffline = false }) {
  const freshness = source.freshness;
  return (
    <article className="prwqd-source-card" aria-label={source.title}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, fontSize: '1rem' }}>{source.title}</h3>
        <FreshnessBadge freshness={freshness} />
      </div>

      <ul className="prwqd-source-meta">
        <li><strong>Authority:</strong> {source.authority}</li>
        <li><strong>Geography:</strong> {source.geography}</li>
        <li><strong>Last verified:</strong> {freshness.verifiedDate}</li>
        <li><strong>Rule version:</strong> {source.ruleVersion}</li>
        {freshness.ageDays !== null && freshness.ageDays >= 0 && (
          <li><strong>Age:</strong> {freshness.ageDays} days</li>
        )}
      </ul>

      <p className="prwqd-muted" style={{ marginBottom: '0.45rem' }}>{freshness.reason}</p>

      {source.caveat && (
        <p style={{ fontSize: '0.88rem', marginBottom: '0.45rem' }}>
          <strong>Important note:</strong> {source.caveat}
        </p>
      )}

      {source.fallbackChannel && (
        <p style={{ fontSize: '0.86rem', marginBottom: '0.55rem' }}>
          <strong>Offline / in-person fallback:</strong> {source.fallbackChannel}
        </p>
      )}

      {source.safeUrl ? (
        <p style={{ margin: 0, fontSize: '0.88rem' }}>
          <strong>Official portal:</strong>{' '}
          <a
            href={source.safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="prwqd-source-link"
          >
            {source.safeUrl}
          </a>
          {isOffline && ' (connectivity needed to open)'}
        </p>
      ) : (
        <p className="prwqd-field-error" style={{ margin: 0 }}>
          Link unavailable or blocked by official host allowlist. Use the offline fallback above.
        </p>
      )}
    </article>
  );
}

export function AuthorityRouterPanel({
  stateCode,
  roadCategoryId,
  localBodyTypeId,
  defectScenarioId,
  dlpWindowId,
  reporterRoleId,
  onChangeField,
  plan,
  isOffline,
}) {
  return (
    <section aria-labelledby="prwqd-router-heading">
      <div className="prwqd-card">
        <h2 id="prwqd-router-heading">Guided Jurisdiction &amp; Defect Decision Points</h2>
        <p className="prwqd-muted">
          Choose the closest description of the road stretch. No personal details, exact addresses,
          or photos are required or collected here.
        </p>

        <div className="prwqd-grid prwqd-grid-2">
          <div className="prwqd-field">
            <label htmlFor="prwqd-state">State / Union Territory</label>
            <select
              id="prwqd-state"
              value={stateCode}
              onChange={(e) => onChangeField('stateCode', e.target.value)}
            >
              {STATE_PROFILES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div className="prwqd-field">
            <label htmlFor="prwqd-road-category">Road Category / Funding Type</label>
            <select
              id="prwqd-road-category"
              value={roadCategoryId}
              onChange={(e) => onChangeField('roadCategoryId', e.target.value)}
            >
              {ROAD_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="prwqd-field">
            <label htmlFor="prwqd-local-body">Local Area / Administrative Body</label>
            <select
              id="prwqd-local-body"
              value={localBodyTypeId}
              onChange={(e) => onChangeField('localBodyTypeId', e.target.value)}
            >
              {LOCAL_BODY_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="prwqd-field">
            <label htmlFor="prwqd-defect">Observed Road Defect / Situation</label>
            <select
              id="prwqd-defect"
              value={defectScenarioId}
              onChange={(e) => onChangeField('defectScenarioId', e.target.value)}
            >
              {DEFECT_SCENARIOS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="prwqd-field">
            <label htmlFor="prwqd-dlp-window">Defect Liability Period (DLP) Status</label>
            <select
              id="prwqd-dlp-window"
              value={dlpWindowId}
              onChange={(e) => onChangeField('dlpWindowId', e.target.value)}
            >
              {DLP_WINDOW_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="prwqd-field">
            <label htmlFor="prwqd-role">Your Role / Privacy Sensitivity</label>
            <select
              id="prwqd-role"
              value={reporterRoleId}
              onChange={(e) => onChangeField('reporterRoleId', e.target.value)}
            >
              {REPORTER_ROLES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {plan.alerts.map((alert) => (
        <div
          key={alert.id}
          className={`prwqd-banner prwqd-banner-${alert.severity === 'danger' ? 'danger' : alert.severity === 'warning' ? 'warning' : 'info'}`}
          role={alert.severity === 'danger' ? 'alert' : 'note'}
        >
          <strong>{alert.title}</strong>
          <p>{alert.body}</p>
        </div>
      ))}

      <div className="prwqd-card">
        <h2>4-Tier Authority Map (Central → State → District → Local Body)</h2>
        <p>
          <strong>Primary starting desk (navigation hint):</strong>{' '}
          {plan.meta.primaryAuthority}
        </p>
        <div className="prwqd-grid prwqd-grid-2">
          {plan.tiers.map((tier) => (
            <div
              key={tier.tier}
              className={`prwqd-tier-card${tier.isPrimary ? ' is-primary' : ''}`}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <strong>{tier.label}</strong>
                {tier.isPrimary && (
                  <span className="prwqd-badge prwqd-badge-primary">Primary Start</span>
                )}
              </div>
              <p style={{ marginBottom: '0.35rem', fontSize: '0.93rem' }}>
                <strong>Authority:</strong> {tier.authority}
              </p>
              <p className="prwqd-muted" style={{ margin: 0 }}>{tier.roleSummary}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="prwqd-card">
        <h2>Matched Official Sources at Point of Use ({plan.sources.length})</h2>
        <p className="prwqd-muted">
          Always confirm live rules, DLP clauses, and portal availability directly on official
          government websites. Rule snapshot: <strong>{plan.meta.ruleVersion}</strong> (reference date:{' '}
          {plan.meta.referenceDate}).
        </p>
        <div className="prwqd-grid">
          {plan.sources.map((src) => (
            <SourceMetadataCard key={src.id} source={src} isOffline={isOffline} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function DocsAndStagesPanel({
  plan,
  checkedDocs,
  onToggleDoc,
  onClearCheckedDocs,
}) {
  const checkedSet = new Set(checkedDocs);
  const completedCount = plan.documents.filter((doc) => checkedSet.has(doc.id)).length;

  return (
    <section aria-labelledby="prwqd-docs-heading">
      <div className="prwqd-card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.6rem', alignItems: 'center' }}>
          <h2 id="prwqd-docs-heading" style={{ margin: 0 }}>
            Minimal Evidence &amp; Document Preparation ({completedCount}/{plan.documents.length})
          </h2>
          <button
            type="button"
            className="prwqd-btn prwqd-btn-sm prwqd-no-print"
            onClick={onClearCheckedDocs}
          >
            Reset Checklist
          </button>
        </div>
        <p className="prwqd-muted" style={{ marginTop: '0.4rem' }}>
          Checklist ticks stay strictly inside this browser. Do not upload Aadhaar, home addresses,
          private vehicle plates, or unredacted personal photographs to public summaries.
        </p>

        <ul className="prwqd-check-list">
          {plan.documents.map((doc) => {
            const isChecked = checkedSet.has(doc.id);
            return (
              <li key={doc.id} className="prwqd-check-item">
                <input
                  id={`prwqd-doc-${doc.id}`}
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleDoc(doc.id)}
                />
                <div>
                  <label htmlFor={`prwqd-doc-${doc.id}`} style={{ fontWeight: 600, cursor: 'pointer' }}>
                    {doc.label}
                  </label>
                  <p className="prwqd-muted" style={{ margin: '0.25rem 0 0.2rem' }}>
                    {doc.why}
                  </p>
                  <p style={{ margin: 0, fontSize: '0.82rem' }}>
                    <strong>Privacy tip:</strong> {doc.privacyTip}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="prwqd-card">
        <h2>6-Stage Road Quality Inspection &amp; DLP Follow-Up Process</h2>
        <p className="prwqd-muted">
          General public-works sequence across India. Exact deadlines and inspection steps differ by
          contract type and state manual.
        </p>
        <ol className="prwqd-stage-list">
          {plan.stages.map((stage) => (
            <li
              key={stage.step}
              className={`prwqd-stage-item${stage.recommended ? ' is-recommended' : ''}`}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center', marginBottom: '0.25rem' }}>
                <strong>
                  Stage {stage.step}: {stage.title}
                </strong>
                {stage.recommended && (
                  <span className="prwqd-badge prwqd-badge-primary">Suggested Next Step</span>
                )}
              </div>
              <p style={{ marginBottom: '0.3rem', fontSize: '0.92rem' }}>{stage.summary}</p>
              <p className="prwqd-muted" style={{ margin: 0, fontSize: '0.84rem' }}>
                <strong>Who acts:</strong> {stage.whoActs} &nbsp;|&nbsp;{' '}
                <strong>Typical record:</strong> {stage.typicalRecord}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function OfficialSourcesPanel({ referenceDate, isOffline }) {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [freshness, setFreshness] = useState('all');
  const [stateFilter, setStateFilter] = useState('ALL');

  const results = filterSources({
    query,
    tier,
    freshness,
    stateCode: stateFilter,
    referenceDate,
  });

  const resetFilters = () => {
    setQuery('');
    setTier('all');
    setFreshness('all');
    setStateFilter('ALL');
  };

  return (
    <section aria-labelledby="prwqd-sources-heading">
      <div className="prwqd-card">
        <h2 id="prwqd-sources-heading">Official Source Directory &amp; Freshness Transparency</h2>
        <p className="prwqd-muted">
          Showing <strong>{results.length}</strong> of {OFFICIAL_SOURCES.length} cataloged official
          references. Includes verified, aging (&gt;90d), stale (&gt;180d), conflicting, incomplete,
          and unavailable states transparently.
        </p>

        <div className="prwqd-grid prwqd-grid-2">
          <div className="prwqd-field">
            <label htmlFor="prwqd-src-search">Search sources, authorities, or geography</label>
            <input
              id="prwqd-src-search"
              type="search"
              value={query}
              placeholder="e.g., NHAI, PMGSY, DLP, RTI, Maharashtra"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="prwqd-field">
            <label htmlFor="prwqd-src-tier">Governance Tier</label>
            <select
              id="prwqd-src-tier"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
            >
              <option value="all">All tiers</option>
              <option value="central">Central</option>
              <option value="state">State / UT</option>
              <option value="local_body">Local Body / ULB</option>
            </select>
          </div>

          <div className="prwqd-field">
            <label htmlFor="prwqd-src-freshness">Freshness / Data Quality Status</label>
            <select
              id="prwqd-src-freshness"
              value={freshness}
              onChange={(e) => setFreshness(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="verified">Verified Snapshot</option>
              <option value="aging">Aging (&gt;90 days)</option>
              <option value="stale">Stale (&gt;180 days)</option>
              <option value="conflicting">Conflicting Guidance</option>
              <option value="incomplete">Incomplete Metadata</option>
              <option value="unavailable">Unavailable (Offline Fallback)</option>
            </select>
          </div>

          <div className="prwqd-field">
            <label htmlFor="prwqd-src-state">State / UT Filter</label>
            <select
              id="prwqd-src-state"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
            >
              <option value="ALL">All States &amp; Central Sources</option>
              {STATE_PROFILES.filter((item) => item.code !== 'OTHER').map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          title="No matching official sources"
          message="No cataloged sources match your current search or freshness filters."
          actionLabel="Clear Filters"
          onAction={resetFilters}
          provenanceNote="Resetting filters displays verified, aging, stale, conflicting, incomplete, and unavailable snapshots together."
        />
      ) : (
        <div className="prwqd-grid">
          {results.map((src) => (
            <SourceMetadataCard key={src.id} source={src} isOffline={isOffline} />
          ))}
        </div>
      )}
    </section>
  );
}

export function EscalationAndTermsPanel({ plan, isOffline }) {
  return (
    <section aria-labelledby="prwqd-escalation-heading">
      <div className="prwqd-card">
        <h2 id="prwqd-escalation-heading">Safe, Non-Confrontational Escalation Options</h2>
        <p className="prwqd-muted">
          Follow factual documentation channels in order. Civic Help Setu does not adjudicate blame
          or transmit escalations on your behalf.
        </p>

        <div className="prwqd-grid">
          {plan.escalations.map((item) => (
            <article key={item.id} className="prwqd-tier-card">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                <strong>{item.level}: {item.title}</strong>
                {item.source && <FreshnessBadge freshness={item.source.freshness} />}
              </div>
              <p style={{ marginBottom: '0.3rem', fontSize: '0.92rem' }}>
                <strong>When to use:</strong> {item.whenToUse}
              </p>
              <p style={{ marginBottom: '0.3rem', fontSize: '0.9rem' }}>
                <strong>Official channel:</strong> {item.channel}
              </p>
              <p className="prwqd-muted" style={{ marginBottom: item.source?.safeUrl ? '0.35rem' : 0 }}>
                <strong>Privacy safeguard:</strong> {item.privacyNote}
              </p>
              {item.source?.safeUrl && (
                <a
                  href={item.source.safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="prwqd-source-link"
                  style={{ fontSize: '0.86rem' }}
                >
                  {item.source.safeUrl}{isOffline ? ' (offline)' : ''}
                </a>
              )}
            </article>
          ))}
        </div>
      </div>

      <div className="prwqd-card">
        <h2>Status, Contract &amp; Technical Terms Glossary</h2>
        <div className="prwqd-grid prwqd-grid-2">
          {plan.glossary.map((item) => (
            <div key={item.term} className="prwqd-tier-card">
              <h3 style={{ fontSize: '0.98rem', marginBottom: '0.3rem' }}>{item.term}</h3>
              <p style={{ marginBottom: '0.35rem', fontSize: '0.9rem' }}>{item.meaning}</p>
              <p className="prwqd-muted" style={{ margin: 0, fontSize: '0.82rem' }}>
                <strong>Caution:</strong> {item.caution}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function TrackerAndFeedbackPanel({
  plan,
  entries,
  checkedDocs,
  correctionDrafts,
  sampleEntries,
  referenceDate,
  onAddEntry,
  onDeleteEntry,
  onLoadSamples,
  onAddCorrectionDraft,
  onDeleteCorrectionDraft,
}) {
  const [stretchLabel, setStretchLabel] = useState('');
  const [rawRefId, setRawRefId] = useState('');
  const [status, setStatus] = useState('draft_prepared');
  const [dlpEndDate, setDlpEndDate] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [piiWarning, setPiiWarning] = useState('');

  const [corrSourceId, setCorrSourceId] = useState(OFFICIAL_SOURCES[0].id);
  const [corrType, setCorrType] = useState('outdated_rule');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrError, setCorrError] = useState('');
  const [corrNotice, setCorrNotice] = useState('');

  const [exportStatus, setExportStatus] = useState('');

  const handleSaveEntry = (e) => {
    e.preventDefault();
    setFormError('');
    setPiiWarning('');

    if (stretchLabel.trim().length < 5) {
      setFormError('Enter a short public landmark description (at least 5 characters).');
      return;
    }

    const hadRedactions =
      detectRedactionChanges(stretchLabel) || detectRedactionChanges(note);

    const sanitized = sanitizeTrackerEntry({
      id: `entry-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      stretchLabel,
      stateCode: plan.meta.stateCode,
      roadCategoryId: plan.meta.roadCategoryId,
      localBodyTypeId: plan.meta.localBodyTypeId,
      defectScenarioId: plan.meta.defectScenarioId,
      dlpWindowId: plan.meta.dlpWindowId,
      status,
      maskedRefId: rawRefId ? maskReferenceId(rawRefId) : '',
      dlpEndDate,
      followUpDate,
      savedDate: referenceDate,
      note,
    });

    if (!sanitized) {
      setFormError('Unable to save entry. Avoid personal data and provide a valid landmark label.');
      return;
    }

    onAddEntry(sanitized);
    if (hadRedactions) {
      setPiiWarning('Potential personal/sensitive details were automatically redacted before saving locally.');
    }
    setStretchLabel('');
    setRawRefId('');
    setDlpEndDate('');
    setFollowUpDate('');
    setNote('');
  };

  const handleSaveCorrection = (e) => {
    e.preventDefault();
    setCorrError('');
    setCorrNotice('');

    if (corrSummary.trim().length < 10) {
      setCorrError('Describe the outdated link, conflict, or metadata gap in at least 10 characters.');
      return;
    }

    const draft = buildCorrectionDraft({
      sourceId: corrSourceId,
      correctionType: corrType,
      summary: corrSummary,
      suggestedUrl: corrUrl,
      referenceDate,
    });

    if (!draft) {
      setCorrError('Could not create draft. Check your summary and remove sensitive personal identifiers.');
      return;
    }

    onAddCorrectionDraft(draft);
    if (draft.suggestedUrlRejected) {
      setCorrNotice(
        'Local draft saved. Your suggested URL was removed because it is not an allowlisted HTTPS official government domain.',
      );
    } else {
      setCorrNotice(
        'Local-only correction draft saved (transmitted: false, officiallyConfirmed: false).',
      );
    }
    setCorrSummary('');
    setCorrUrl('');
  };

  const handleCopyText = async () => {
    const text = buildSafeExportText(plan, entries, checkedDocs);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setExportStatus('Redacted text summary copied locally (not transmitted).');
      } else {
        setExportStatus('Clipboard unavailable in this browser; use Download JSON instead.');
      }
    } catch {
      setExportStatus('Unable to access clipboard; use Download JSON instead.');
    }
  };

  const handleDownloadJson = () => {
    try {
      const payload = buildSafeExportJson(plan, entries, checkedDocs);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `road-quality-dlp-plan-${plan.meta.referenceDate}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportStatus('Local JSON export downloaded (transmitted: false, officiallyConfirmed: false).');
    } catch {
      setExportStatus('Download could not be triggered in this environment.');
    }
  };

  return (
    <section aria-labelledby="prwqd-tracker-heading">
      <div className="prwqd-card">
        <h2 id="prwqd-tracker-heading">Privacy-Minimized Local Follow-Up Log</h2>
        <p className="prwqd-muted">
          Notes are saved ONLY in this browser (or session memory). Optional work-order / grievance
          codes are automatically masked to the last 4 characters. Do NOT enter names, phone
          numbers, emails, Aadhaar/PAN, exact house numbers, vehicle plates, or GPS coordinates.
        </p>

        <form onSubmit={handleSaveEntry} noValidate>
          <div className="prwqd-grid prwqd-grid-2">
            <div className="prwqd-field">
              <label htmlFor="prwqd-entry-stretch">Public Landmark Stretch Label *</label>
              <input
                id="prwqd-entry-stretch"
                type="text"
                value={stretchLabel}
                placeholder="e.g., Approach road between Bus Stand and PHC"
                onChange={(e) => setStretchLabel(e.target.value)}
                aria-invalid={Boolean(formError)}
                aria-describedby={formError ? 'prwqd-entry-error' : undefined}
              />
            </div>

            <div className="prwqd-field">
              <label htmlFor="prwqd-entry-ref">Optional Grievance / Work-Order ID (auto-masked)</label>
              <input
                id="prwqd-entry-ref"
                type="text"
                value={rawRefId}
                placeholder="Stored as last 4 characters only"
                onChange={(e) => setRawRefId(e.target.value)}
              />
            </div>

            <div className="prwqd-field">
              <label htmlFor="prwqd-entry-status">Current Stage</label>
              <select
                id="prwqd-entry-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {CASE_STATUS_OPTIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="prwqd-field">
              <label htmlFor="prwqd-entry-dlp-end">Reported DLP End Date (if verified)</label>
              <input
                id="prwqd-entry-dlp-end"
                type="date"
                value={dlpEndDate}
                onChange={(e) => setDlpEndDate(e.target.value)}
              />
            </div>

            <div className="prwqd-field">
              <label htmlFor="prwqd-entry-followup">Personal Follow-Up Reminder Date</label>
              <input
                id="prwqd-entry-followup"
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
              />
            </div>

            <div className="prwqd-field">
              <label htmlFor="prwqd-entry-note">Factual Observation Note (auto-redacted)</label>
              <textarea
                id="prwqd-entry-note"
                value={note}
                placeholder="Describe visible defect, rain impact, or reply gap (no personal IDs)"
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>

          {formError && (
            <p id="prwqd-entry-error" className="prwqd-field-error" role="alert">
              {formError}
            </p>
          )}
          {piiWarning && (
            <div className="prwqd-banner prwqd-banner-warning" role="status" style={{ marginTop: '0.6rem' }}>
              <strong>Automatic redaction applied</strong>
              <p>{piiWarning}</p>
            </div>
          )}

          <div className="prwqd-actions-row prwqd-no-print">
            <button type="submit" className="prwqd-btn prwqd-btn-primary">
              Save Local Note
            </button>
            <button type="button" className="prwqd-btn" onClick={handleCopyText}>
              Copy Redacted Summary
            </button>
            <button type="button" className="prwqd-btn" onClick={handleDownloadJson}>
              Download Local JSON
            </button>
          </div>
          {exportStatus && (
            <p className="prwqd-muted" role="status" style={{ marginTop: '0.45rem', marginBottom: 0 }}>
              {exportStatus}
            </p>
          )}
        </form>
      </div>

      <div className="prwqd-card">
        <h3>Saved Local Notes ({entries.length})</h3>
        {entries.length === 0 ? (
          <EmptyState
            title="No local follow-up notes yet"
            message="Use the form above to keep masked, device-only notes for road stretches you are monitoring."
            actionLabel={sampleEntries.length > 0 ? 'Load Synthetic Demo Entries' : ''}
            onAction={onLoadSamples}
            provenanceNote="Demo entries are purely synthetic examples with masked IDs and zero personal data."
          />
        ) : (
          <div className="prwqd-entry-list">
            {entries.map((entry) => {
              const statusLabel =
                CASE_STATUS_OPTIONS.find((item) => item.id === entry.status)?.label || entry.status;
              return (
                <article key={entry.id} className="prwqd-entry-card">
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{entry.stretchLabel}</strong>
                    <button
                      type="button"
                      className="prwqd-btn prwqd-btn-sm prwqd-no-print"
                      onClick={() => onDeleteEntry(entry.id)}
                    >
                      Remove
                    </button>
                  </div>
                  <p className="prwqd-muted" style={{ margin: '0.3rem 0' }}>
                    <strong>State:</strong> {entry.stateCode} &nbsp;|&nbsp;{' '}
                    <strong>Ref:</strong> {entry.maskedRefId || 'Not recorded'} &nbsp;|&nbsp;{' '}
                    <strong>Status:</strong> {statusLabel}
                  </p>
                  <p className="prwqd-muted" style={{ margin: '0 0 0.3rem' }}>
                    <strong>DLP End:</strong> {entry.dlpEndDate || 'Unknown'} &nbsp;|&nbsp;{' '}
                    <strong>Follow-Up:</strong> {entry.followUpDate || 'Not set'} &nbsp;|&nbsp;{' '}
                    <strong>Saved:</strong> {entry.savedDate || referenceDate}
                  </p>
                  {entry.note && <p style={{ margin: 0, fontSize: '0.9rem' }}>{entry.note}</p>}
                </article>
              );
            })}
          </div>
        )}
      </div>

      <div className="prwqd-card">
        <h3>Draft a Source Correction Report (Local Only)</h3>
        <p className="prwqd-muted">
          Spot a broken official link, outdated DLP rule, or conflicting agency mapping? Draft a
          redacted note locally to copy into a repository issue. Drafts are never auto-sent
          (<code>transmitted: false</code>, <code>officiallyConfirmed: false</code>).
        </p>

        <form onSubmit={handleSaveCorrection} noValidate>
          <div className="prwqd-grid prwqd-grid-2">
            <div className="prwqd-field">
              <label htmlFor="prwqd-corr-source">Affected Source Record</label>
              <select
                id="prwqd-corr-source"
                value={corrSourceId}
                onChange={(e) => setCorrSourceId(e.target.value)}
              >
                {OFFICIAL_SOURCES.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.title}
                  </option>
                ))}
                <option value="general-catalog">General / Missing Authority</option>
              </select>
            </div>

            <div className="prwqd-field">
              <label htmlFor="prwqd-corr-type">Issue Type</label>
              <select
                id="prwqd-corr-type"
                value={corrType}
                onChange={(e) => setCorrType(e.target.value)}
              >
                {CORRECTION_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="prwqd-field">
              <label htmlFor="prwqd-corr-url">Optional Replacement Official HTTPS URL</label>
              <input
                id="prwqd-corr-url"
                type="url"
                value={corrUrl}
                placeholder="https://example.gov.in/"
                onChange={(e) => setCorrUrl(e.target.value)}
              />
              <span className="prwqd-field-hint">
                Non-allowlisted or non-HTTPS links are stripped automatically.
              </span>
            </div>

            <div className="prwqd-field">
              <label htmlFor="prwqd-corr-summary">Factual Correction Summary *</label>
              <textarea
                id="prwqd-corr-summary"
                value={corrSummary}
                placeholder="Describe what moved, expired, or conflicts (auto-redacted)"
                onChange={(e) => setCorrSummary(e.target.value)}
                aria-invalid={Boolean(corrError)}
              />
            </div>
          </div>

          {corrError && (
            <p className="prwqd-field-error" role="alert">
              {corrError}
            </p>
          )}
          {corrNotice && (
            <div className="prwqd-banner prwqd-banner-ok" role="status" style={{ marginTop: '0.6rem' }}>
              <p>{corrNotice}</p>
            </div>
          )}

          <div className="prwqd-actions-row prwqd-no-print">
            <button type="submit" className="prwqd-btn prwqd-btn-primary">
              Save Local Correction Draft
            </button>
          </div>
        </form>

        {correctionDrafts.length > 0 && (
          <div className="prwqd-entry-list" style={{ marginTop: '0.9rem' }}>
            {correctionDrafts.map((draft) => (
              <article key={draft.id} className="prwqd-entry-card">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{draft.sourceId} — {draft.correctionType}</strong>
                  <button
                    type="button"
                    className="prwqd-btn prwqd-btn-sm prwqd-no-print"
                    onClick={() => onDeleteCorrectionDraft(draft.id)}
                  >
                    Remove Draft
                  </button>
                </div>
                <p style={{ margin: '0.3rem 0', fontSize: '0.9rem' }}>{draft.summary}</p>
                <p className="prwqd-muted" style={{ margin: 0, fontSize: '0.82rem' }}>
                  Suggested URL: {draft.suggestedUrl || 'None / rejected non-official URL'} &nbsp;|&nbsp;{' '}
                  Local draft only (transmitted: false, officiallyConfirmed: false)
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
