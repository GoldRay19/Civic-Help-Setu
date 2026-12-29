import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CORRECTION_ISSUE_TYPES,
  ESCALATION_TIERS,
  GLOSSARY_ITEMS,
  ISSUE_CATEGORIES,
  JURISDICTION_PROFILES,
  SCHOOL_MANAGEMENT_TYPES,
} from './catalog.js';
import { filterSources } from './engine.js';
import { safeOfficialUrl } from './privacy.js';
import { validateCommunityReport, validateCorrectionNote } from './schema.js';

const BADGE_LABELS = {
  verified: '[VERIFIED]',
  partial: '[PARTIAL]',
  conflict: '[CONFLICT]',
  outdated: '[OUTDATED]',
  incomplete: '[INCOMPLETE]',
  out_of_scope: '[OUT-OF-SCOPE]',
  unavailable: '[UNAVAILABLE]',
  due_soon: '[DUE SOON]',
  emergency: '[EMERGENCY]',
  unverified: '[UNVERIFIED]',
};

export function StatusBadge({ status = 'incomplete', label = '' }) {
  const normalized = BADGE_LABELS[status] ? status : 'incomplete';
  return (
    <span className={`psig-badge psig-badge--${normalized}`}>
      {label || BADGE_LABELS[normalized]}
    </span>
  );
}

export function RoutingWarningsPanel({ warnings = [], conflicts = [] }) {
  if (warnings.length === 0 && conflicts.length === 0) return null;
  return (
    <section aria-label="Routing warnings and agency conflicts">
      {warnings.map((warning) => (
        <div
          key={warning.code}
          className={`psig-banner ${warning.level === 'danger' ? 'psig-banner--emergency' : ''}`}
          role={warning.level === 'danger' ? 'alert' : 'note'}
        >
          <h3>
            <StatusBadge
              status={warning.level === 'danger' ? 'emergency' : warning.code === 'PRIVATE_SCHOOL_SCOPE' ? 'out_of_scope' : warning.code === 'UNLISTED_JURISDICTION' ? 'incomplete' : warning.code === 'LIVE_FEED_UNAVAILABLE' ? 'unavailable' : 'partial'}
              label={warning.statusBadge}
            />{' '}
            {warning.title}
          </h3>
          <p>{warning.message}</p>
        </div>
      ))}
      {conflicts.map((conflict) => (
        <div key={conflict.code} className="psig-banner psig-banner--conflict" role="note">
          <h3>
            <StatusBadge status="conflict" label={conflict.statusBadge} /> {conflict.title}
          </h3>
          <p>{conflict.summary}</p>
          <p style={{ marginTop: '0.45rem' }}>
            <strong>Tie-breaker step:</strong> {conflict.tieBreakerStep}
          </p>
        </div>
      ))}
    </section>
  );
}

export function AuthorityTiersPanel({ mapping }) {
  return (
    <section className="psig-panel" aria-labelledby="psig-authority-heading">
      <div className="psig-section-head">
        <h2 id="psig-authority-heading">Mapped Official Authority Chain</h2>
        <StatusBadge status={mapping.overallProvenance} />
      </div>
      <p className="psig-help">
        Resolved for <strong>{mapping.jurisdiction.label}</strong> ·{' '}
        <strong>{mapping.schoolType.label}</strong> ·{' '}
        <strong>{mapping.issue.shortLabel}</strong> ({mapping.issue.rteNormRef}).
        Unverified community reports never influence this routing.
      </p>
      <div className="psig-grid" style={{ marginTop: '0.85rem' }}>
        {mapping.authorityTiers.map((tier) => {
          const safePortal = safeOfficialUrl(tier.portalUrl);
          return (
            <article key={tier.tierId} className="psig-card">
              <div className="psig-section-head" style={{ marginBottom: '0.2rem' }}>
                <h3>{tier.tierLabel}</h3>
                <StatusBadge status={tier.provenanceState} />
              </div>
              <p>
                <strong>Responsible role:</strong> {tier.authorityRole}
              </p>
              <p>{tier.responsibility}</p>
              <p className="psig-help">
                <strong>Timeline / SLA:</strong> {tier.slaNote}
              </p>
              <div className="psig-meta-list">
                <span>Review state: {tier.reviewState}</span>
                <span>Rule config: {mapping.configVersion}</span>
              </div>
              {safePortal ? (
                <p>
                  <a href={safePortal} target="_blank" rel="noopener noreferrer">
                    Open official portal: {tier.portalLabel || safePortal}
                  </a>
                </p>
              ) : (
                <p className="psig-help">
                  Portal URL not supplied here — confirm directly with the school/local office.
                </p>
              )}
              {tier.sources.length > 0 && (
                <div className="psig-meta-list">
                  <span>Sources:</span>
                  {tier.sources.map((src) => (
                    <span key={src.id}>
                      {src.id} <StatusBadge status={src.effectiveStatus} />
                    </span>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function MissingDataPanel({ items = [] }) {
  if (items.length === 0) return null;
  return (
    <section className="psig-panel" aria-labelledby="psig-missing-heading">
      <div className="psig-section-head">
        <h2 id="psig-missing-heading">Missing or Unconfirmed Information</h2>
        <StatusBadge status="incomplete" />
      </div>
      <p className="psig-help">
        These items are NOT confirmed or not yet provided. They are listed honestly instead of assuming facts or inventing deadlines.
      </p>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

export function EvidenceChecklistPanel({ checklist = [], readiness, onToggleItem }) {
  return (
    <section className="psig-panel" aria-labelledby="psig-checklist-heading">
      <div className="psig-section-head">
        <h2 id="psig-checklist-heading">Child-Safe Evidence Readiness Checklist</h2>
        <span className="psig-badge">
          {readiness.completedRequired}/{readiness.totalRequired} required ({readiness.percent}%)
        </span>
      </div>
      <p className="psig-help">
        Zero photos, videos, GPS coordinates, student names, roll/PEN/APAAR numbers, or parent phone numbers are requested or stored.
      </p>
      <ul className="psig-checklist" style={{ marginTop: '0.75rem' }}>
        {checklist.map((item) => (
          <li key={item.key}>
            <div className="psig-field psig-field--inline">
              <input
                id={`chk-${item.key}`}
                type="checkbox"
                checked={item.completed}
                onChange={() => onToggleItem(item.key)}
              />
              <label htmlFor={`chk-${item.key}`} style={{ fontWeight: 500 }}>
                <strong>{item.required ? '[Required]' : '[Optional]'}</strong> {item.label}
                <span className="psig-help" style={{ display: 'block', marginTop: '0.2rem' }}>
                  Privacy note: {item.privacyNote}
                </span>
              </label>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ActionPacketPanel({ packet, buttons, onDownloadTxt, onDownloadJson, onCopy }) {
  const [previewMode, setPreviewMode] = useState('txt');

  return (
    <section className="psig-panel" aria-labelledby="psig-packet-heading">
      <div className="psig-section-head">
        <h2 id="psig-packet-heading">Redacted Action Packet (For Official Portals)</h2>
        <span className="psig-badge">
          {packet.redactionCount} sensitive item(s) redacted
        </span>
      </div>
      <p className="psig-help">
        Civic Help Setu does not submit this packet. Carry the redacted summary to the official portal listed above. Unverified community reports are excluded from this export.
      </p>
      <div className="psig-btn-row psig-no-print">
        <button
          type="button"
          className={`psig-btn ${previewMode === 'txt' ? 'psig-btn--primary' : ''}`}
          onClick={() => setPreviewMode('txt')}
        >
          Preview Plain Text
        </button>
        <button
          type="button"
          className={`psig-btn ${previewMode === 'json' ? 'psig-btn--primary' : ''}`}
          onClick={() => setPreviewMode('json')}
        >
          Preview JSON
        </button>
        <button type="button" className="psig-btn" onClick={onDownloadTxt}>
          {buttons.exportTxt}
        </button>
        <button type="button" className="psig-btn" onClick={onDownloadJson}>
          {buttons.exportJson}
        </button>
        <button type="button" className="psig-btn" onClick={onCopy}>
          {buttons.copySummary}
        </button>
      </div>
      <pre className="psig-pre" aria-label="Redacted packet preview">
        {previewMode === 'json' ? packet.json : packet.text}
      </pre>
    </section>
  );
}

export function SourcesExplorerPanel({ evaluatedSources = [], counts, asOfDate }) {
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () =>
      filterSources(evaluatedSources, {
        jurisdiction: jurisdictionFilter,
        tier: tierFilter,
        status: statusFilter,
        query,
      }),
    [evaluatedSources, jurisdictionFilter, tierFilter, statusFilter, query],
  );

  const resetFilters = () => {
    setJurisdictionFilter('all');
    setTierFilter('all');
    setStatusFilter('all');
    setQuery('');
  };

  return (
    <section className="psig-panel" aria-labelledby="psig-sources-heading">
      <div className="psig-section-head">
        <h2 id="psig-sources-heading">Official Sources, Provenance & Freshness Audit</h2>
        <span className="psig-badge">As of {asOfDate}</span>
      </div>
      <p className="psig-help">
        Every linked authority source must pass HTTPS <code>.gov.in</code> / <code>.nic.in</code> validation. Sources past their freshness window automatically promote to <code>[OUTDATED]</code>.
      </p>

      <div className="psig-kpi-row" aria-label="Source health summary" style={{ marginTop: '0.75rem' }}>
        <div className="psig-kpi"><strong>{counts.total}</strong>Total Sources</div>
        <div className="psig-kpi"><strong>{counts.verified}</strong>Verified</div>
        <div className="psig-kpi"><strong>{counts.partial}</strong>Partial</div>
        <div className="psig-kpi"><strong>{counts.conflict}</strong>Conflict</div>
        <div className="psig-kpi"><strong>{counts.outdated}</strong>Outdated</div>
        <div className="psig-kpi"><strong>{counts.unavailable + counts.incomplete + counts.out_of_scope}</strong>Limited / Unavail.</div>
      </div>

      <div className="psig-filters" style={{ marginBottom: '1rem' }}>
        <div className="psig-field">
          <label htmlFor="src-jurisdiction">Filter by State / UT</label>
          <select id="src-jurisdiction" value={jurisdictionFilter} onChange={(e) => setJurisdictionFilter(e.target.value)}>
            <option value="all">All Jurisdictions</option>
            {JURISDICTION_PROFILES.map((j) => (
              <option key={j.id} value={j.id}>{j.label}</option>
            ))}
          </select>
        </div>
        <div className="psig-field">
          <label htmlFor="src-tier">Filter by Oversight Tier</label>
          <select id="src-tier" value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
            <option value="all">All Tiers</option>
            {ESCALATION_TIERS.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </div>
        <div className="psig-field">
          <label htmlFor="src-status">Filter by Effective Status</label>
          <select id="src-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="verified">Verified</option>
            <option value="partial">Partial</option>
            <option value="conflict">Conflict</option>
            <option value="outdated">Outdated</option>
            <option value="incomplete">Incomplete</option>
            <option value="out_of_scope">Out of Scope</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
        <div className="psig-field psig-field--full">
          <label htmlFor="src-search">Search official sources</label>
          <input
            id="src-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. CPGRAMS, Delhi, RTE, UDISE, Samagra"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No official sources match these filters"
          message="Adjust or reset your filters to inspect the verified official catalog."
          actionLabel="Reset Source Filters"
          onAction={resetFilters}
          provenanceNote="Official records are never substituted with unverified community reports."
        />
      ) : (
        <div className="psig-grid">
          {filtered.map((src) => (
            <article key={src.id} className="psig-card">
              <div className="psig-section-head" style={{ marginBottom: '0.2rem' }}>
                <h3>{src.title}</h3>
                <StatusBadge status={src.effectiveStatus} />
              </div>
              <p className="psig-help"><strong>{src.id}</strong> · {src.publisher}</p>
              <p>{src.summary}</p>
              <p className="psig-help">{src.statusReason}</p>
              <div className="psig-meta-list">
                <span>Rule v{src.ruleVersion}</span>
                <span>Verified: {src.lastVerifiedAt}</span>
                <span>Published: {src.publicationDate || 'Not confirmed'}</span>
                <span>Review: {src.reviewState}</span>
                {src.freshnessState === 'due_soon' && <StatusBadge status="due_soon" />}
              </div>
              <p className="psig-help">{src.notes}</p>
              {src.safeUrl && (
                <p>
                  <a href={src.safeUrl} target="_blank" rel="noopener noreferrer">
                    Visit official source
                  </a>
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function CommunityReportsPanel({
  illustrativeExamples = [],
  userReports = [],
  asOfDate,
  copy,
  onAddReport,
  onClearUserReports,
}) {
  const [form, setForm] = useState({
    jurisdictionId: 'delhi',
    schoolTypeId: 'state_govt_urban',
    issueCategoryId: 'drinking_water_wash',
    observedOn: asOfDate,
    zoneLabel: '',
    summary: '',
    acknowledgedUnverified: false,
  });
  const [errors, setErrors] = useState({});

  const handleSubmit = (event) => {
    event.preventDefault();
    const validation = validateCommunityReport(form, asOfDate);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    onAddReport(form);
    setForm((prev) => ({
      ...prev,
      zoneLabel: '',
      summary: '',
      acknowledgedUnverified: false,
    }));
  };

  const allCommunityItems = [...userReports, ...illustrativeExamples];

  return (
    <section aria-labelledby="psig-community-heading">
      <div className="psig-banner psig-banner--unverified" role="note">
        <h2 id="psig-community-heading">
          <StatusBadge status="unverified" /> {copy.communityBannerTitle}
        </h2>
        <p>{copy.communityBannerBody}</p>
      </div>

      <div className="psig-panel">
        <h3>Add a Separate Unverified Local Observation</h3>
        <form onSubmit={handleSubmit} noValidate>
          <div className="psig-controls-grid" style={{ marginTop: '0.75rem' }}>
            <div className="psig-field">
              <label htmlFor="comm-jurisdiction">State / UT</label>
              <select
                id="comm-jurisdiction"
                value={form.jurisdictionId}
                onChange={(e) => setForm({ ...form, jurisdictionId: e.target.value })}
              >
                {JURISDICTION_PROFILES.map((j) => (
                  <option key={j.id} value={j.id}>{j.label}</option>
                ))}
              </select>
            </div>
            <div className="psig-field">
              <label htmlFor="comm-school-type">School Management Type</label>
              <select
                id="comm-school-type"
                value={form.schoolTypeId}
                onChange={(e) => setForm({ ...form, schoolTypeId: e.target.value })}
              >
                {SCHOOL_MANAGEMENT_TYPES.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>
            <div className="psig-field">
              <label htmlFor="comm-issue">Infrastructure Category</label>
              <select
                id="comm-issue"
                value={form.issueCategoryId}
                onChange={(e) => setForm({ ...form, issueCategoryId: e.target.value })}
              >
                {ISSUE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            <div className="psig-field">
              <label htmlFor="comm-date">Date Observed (YYYY-MM-DD)</label>
              <input
                id="comm-date"
                type="date"
                value={form.observedOn}
                onChange={(e) => setForm({ ...form, observedOn: e.target.value })}
                aria-invalid={Boolean(errors.observedOn)}
                aria-describedby={errors.observedOn ? 'comm-date-err' : undefined}
              />
              {errors.observedOn && <p id="comm-date-err" className="psig-error">{errors.observedOn}</p>}
            </div>
            <div className="psig-field">
              <label htmlFor="comm-zone">General Campus Area (non-identifying)</label>
              <input
                id="comm-zone"
                type="text"
                value={form.zoneLabel}
                onChange={(e) => setForm({ ...form, zoneLabel: e.target.value })}
                placeholder="e.g. North wing water point"
                aria-invalid={Boolean(errors.zoneLabel)}
                aria-describedby={errors.zoneLabel ? 'comm-zone-err' : undefined}
              />
              {errors.zoneLabel && <p id="comm-zone-err" className="psig-error">{errors.zoneLabel}</p>}
            </div>
            <div className="psig-field psig-field--full">
              <label htmlFor="comm-summary">Factual Observation Summary (auto-redacted)</label>
              <textarea
                id="comm-summary"
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                placeholder="Describe the physical defect only. Do not enter student, parent, or teacher names."
                aria-invalid={Boolean(errors.summary)}
                aria-describedby={errors.summary ? 'comm-summary-err' : undefined}
              />
              {errors.summary && <p id="comm-summary-err" className="psig-error">{errors.summary}</p>}
            </div>
            <div className="psig-field psig-field--full psig-field--inline">
              <input
                id="comm-ack"
                type="checkbox"
                checked={form.acknowledgedUnverified}
                onChange={(e) => setForm({ ...form, acknowledgedUnverified: e.target.checked })}
                aria-invalid={Boolean(errors.acknowledgedUnverified)}
              />
              <label htmlFor="comm-ack" style={{ fontWeight: 500 }}>
                I understand this entry is an <strong>unverified community report</strong> stored locally only — it is NOT an official record and does not alter official authority mapping.
              </label>
            </div>
            {errors.acknowledgedUnverified && (
              <p className="psig-error psig-field--full">{errors.acknowledgedUnverified}</p>
            )}
          </div>
          <div className="psig-btn-row">
            <button type="submit" className="psig-btn psig-btn--primary">
              {copy.buttons.addCommunity}
            </button>
            {userReports.length > 0 && (
              <button type="button" className="psig-btn psig-btn--danger" onClick={onClearUserReports}>
                {copy.buttons.clearCommunity}
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="psig-panel">
        <div className="psig-section-head">
          <h3>Community Observations Log ({allCommunityItems.length})</h3>
          <StatusBadge status="unverified" />
        </div>
        {allCommunityItems.length === 0 ? (
          <EmptyState title="No community observations recorded" message="Unverified observations remain separated from official sources." />
        ) : (
          <div className="psig-grid">
            {allCommunityItems.map((item) => (
              <article key={item.id} className="psig-card psig-card--community">
                <div className="psig-section-head" style={{ marginBottom: '0.2rem' }}>
                  <h4>{item.zoneLabel}</h4>
                  <StatusBadge
                    status="unverified"
                    label={item.isDemoExample ? '[SAMPLE · UNVERIFIED]' : '[UNVERIFIED REPORT]'}
                  />
                </div>
                <p>{item.summary}</p>
                <div className="psig-meta-list">
                  <span>{item.id}</span>
                  <span>Observed: {item.observedOn}</span>
                  <span>Official record: No</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function PrivacyGlossaryNotesPanel({
  correctionNotes = [],
  copy,
  onSaveCorrectionNote,
  onPurgeLocal,
  consentToPersist,
}) {
  const [issueType, setIssueType] = useState('outdated_rule');
  const [detail, setDetail] = useState('');
  const [suggestedOfficialUrl, setSuggestedOfficialUrl] = useState('');
  const [errors, setErrors] = useState({});

  const handleNoteSubmit = (event) => {
    event.preventDefault();
    const validation = validateCorrectionNote({ issueType, detail, suggestedOfficialUrl });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    onSaveCorrectionNote({ issueType, detail, suggestedOfficialUrl });
    setDetail('');
    setSuggestedOfficialUrl('');
  };

  return (
    <section aria-label="Privacy, glossary and source review notes">
      <div className="psig-panel">
        <h2>Privacy & Data Minimization Safeguards</h2>
        <ul>
          <li>Zero fields request student names, roll/admission/PEN/APAAR numbers, parent phones, Aadhaar, PAN, GPS coordinates, or photos.</li>
          <li>Free-text fields are automatically redacted before export or optional local storage.</li>
          <li>Existing docket/work-order reference codes are masked to the last 4 characters.</li>
          <li>Storage is <strong>off by default</strong>. Enabling opt-in persistence stores redacted data only inside your browser.</li>
        </ul>
        <div className="psig-btn-row">
          <button
            type="button"
            className="psig-btn psig-btn--danger"
            onClick={onPurgeLocal}
          >
            {copy.buttons.purgeLocal} ({consentToPersist ? 'Storage Active' : 'Already Off'})
          </button>
        </div>
      </div>

      <div className="psig-panel">
        <h2>Plain-Language Glossary</h2>
        <dl>
          {GLOSSARY_ITEMS.map((item) => (
            <div key={item.term} style={{ marginBottom: '0.85rem' }}>
              <dt style={{ fontWeight: 700 }}>{item.term}</dt>
              <dd style={{ margin: '0.2rem 0 0', lineHeight: 1.5 }}>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="psig-panel">
        <h2>Source Review / Correction Note (Unsent Local Draft)</h2>
        <p className="psig-help">
          Spotted a changed portal URL or split-agency update? Draft a note locally here to share in an issue/PR. Nothing is transmitted automatically.
        </p>
        <form onSubmit={handleNoteSubmit} noValidate>
          <div className="psig-controls-grid" style={{ marginTop: '0.75rem' }}>
            <div className="psig-field">
              <label htmlFor="corr-type">Issue Type</label>
              <select id="corr-type" value={issueType} onChange={(e) => setIssueType(e.target.value)}>
                {CORRECTION_ISSUE_TYPES.map((type) => (
                  <option key={type.id} value={type.id}>{type.label}</option>
                ))}
              </select>
            </div>
            <div className="psig-field">
              <label htmlFor="corr-url">Suggested Official HTTPS URL (.gov.in / .nic.in, optional)</label>
              <input
                id="corr-url"
                type="url"
                value={suggestedOfficialUrl}
                onChange={(e) => setSuggestedOfficialUrl(e.target.value)}
                placeholder="https://example.gov.in/"
                aria-invalid={Boolean(errors.suggestedOfficialUrl)}
              />
              {errors.suggestedOfficialUrl && <p className="psig-error">{errors.suggestedOfficialUrl}</p>}
            </div>
            <div className="psig-field psig-field--full">
              <label htmlFor="corr-detail">What needs re-verification?</label>
              <textarea
                id="corr-detail"
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                placeholder="Describe which source or jurisdiction rule should be reviewed."
                aria-invalid={Boolean(errors.detail)}
              />
              {errors.detail && <p className="psig-error">{errors.detail}</p>}
            </div>
          </div>
          <div className="psig-btn-row">
            <button type="submit" className="psig-btn psig-btn--primary">
              {copy.buttons.saveCorrection}
            </button>
          </div>
        </form>
        {correctionNotes.length > 0 && (
          <ul style={{ marginTop: '1rem' }}>
            {correctionNotes.map((note) => (
              <li key={note.id}>
                <strong>[{note.sentStatus.toUpperCase()}] {note.issueType}:</strong> {note.detail}
                {note.suggestedOfficialUrl ? ` (${note.suggestedOfficialUrl})` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
