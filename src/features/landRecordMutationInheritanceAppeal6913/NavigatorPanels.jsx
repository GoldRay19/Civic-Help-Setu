/**
 * @file NavigatorPanels.jsx
 * @description Tab panels for the Land Record Mutation, Inheritance and Appeal
 * Workflow Navigator (#6913). Every external link is strictly HTTPS-allowlisted
 * with rel="noopener noreferrer", and zero raw HTML injection is used.
 */

import { useMemo, useState } from 'react';
import {
  JURISDICTIONS,
  LAND_CONTEXT_PROFILES,
  MATTER_PROFILES,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import {
  exportChecklistText,
  exportPublicSourcesCsv,
  exportPublicSourcesJson,
  filterSources,
  formatCorrectionMarkdown,
  summarizeSourceFreshness,
} from './engine.js';
import { detectSensitiveData, sanitizeCorrectionDraft } from './privacy.js';
import {
  AUTHORITY_TIERS,
  CORRECTION_CATEGORIES,
  FRESHNESS_STATES,
} from './schema.js';

const TIER_LABELS = {
  central: 'Central / National',
  state: 'State / UT',
  district: 'District / Sub-Division',
  local_body: 'Local Body / Village',
};

const CATEGORY_LABELS = {
  outdated_information: 'Outdated information',
  incorrect_requirement: 'Incorrect requirement',
  broken_link: 'Broken link',
  missing_information: 'Missing information',
  conflicting_portal: 'Conflicting portal / migration',
  other: 'Other',
};

function badgeToneClass(tone) {
  if (tone === 'success') return 'lrm6913-badge lrm6913-badge--success';
  if (tone === 'warning') return 'lrm6913-badge lrm6913-badge--warning';
  if (tone === 'danger') return 'lrm6913-badge lrm6913-badge--danger';
  return 'lrm6913-badge';
}

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 250);
  return true;
}

async function copyText(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  return false;
}

export function SourceMetadataCard({ source, isOnline = true, onReportSource }) {
  return (
    <article className="lrm6913-card" data-source-id={source.sourceId}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center', marginBottom: '0.35rem' }}>
        <span className="lrm6913-badge">{TIER_LABELS[source.authorityTier] || source.authorityTier}</span>
        <span className={badgeToneClass(source.freshness?.tone)}>
          {source.freshness?.label || source.verificationStatus}
        </span>
      </div>
      <h3 style={{ fontSize: '1rem', marginBottom: '0.25rem' }}>{source.title}</h3>
      <p className="lrm6913-muted" style={{ margin: '0 0 0.35rem' }}>
        <strong>Authority:</strong> {source.issuingAuthority}
        <br />
        <strong>Geography:</strong> {source.applicableGeography}
        <br />
        <strong>Last verified:</strong> {source.lastVerifiedDate || 'Not verified / unavailable'} ·{' '}
        <strong>Rule/notice version:</strong> {source.ruleOrNoticeVersion}
      </p>
      {source.conflictOrGapNote && (
        <div className="lrm6913-banner lrm6913-banner--warn" role="note" style={{ margin: '0.5rem 0' }}>
          {source.conflictOrGapNote}
        </div>
      )}
      <p className="lrm6913-muted" style={{ margin: '0 0 0.5rem' }}>
        {source.scopeBoundary}
      </p>
      <div className="lrm6913-btn-row" style={{ marginTop: '0.4rem' }}>
        {source.safeUrl ? (
          <a
            href={source.safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="lrm6913-btn"
          >
            {isOnline ? 'Open official portal' : 'Official link (needs connection)'}
          </a>
        ) : (
          <span className="lrm6913-muted">No single national URL available — verify locally.</span>
        )}
        {onReportSource && (
          <button
            type="button"
            className="lrm6913-btn"
            onClick={() => onReportSource(source.sourceId)}
          >
            Report issue
          </button>
        )}
      </div>
    </article>
  );
}

export function NavigatorPanel({
  input,
  guidance,
  isOnline,
  onChange,
  onReset,
  onReportSource,
}) {
  const districtSensitive = useMemo(
    () => detectSensitiveData(input.districtLabel || ''),
    [input.districtLabel],
  );
  const { dateValidation } = guidance;

  return (
    <div>
      <h2>1. Guided decision points</h2>
      <p className="lrm6913-muted">
        Select your jurisdiction and situation to see the likely authority, process stages, status meaning,
        safe escalation options, and official sources at the point of use.
      </p>

      <div className="lrm6913-grid-2">
        <div className="lrm6913-field">
          <label htmlFor="lrm6913-state">State / Union Territory</label>
          <select
            id="lrm6913-state"
            className="lrm6913-select"
            value={input.stateCode}
            onChange={(e) => onChange('stateCode', e.target.value)}
          >
            {JURISDICTIONS.map((j) => (
              <option key={j.code} value={j.code}>
                {j.name}
              </option>
            ))}
          </select>
        </div>

        <div className="lrm6913-field">
          <label htmlFor="lrm6913-district">District / Taluka label (optional, non-personal)</label>
          <input
            id="lrm6913-district"
            type="text"
            className="lrm6913-input"
            maxLength={80}
            placeholder="e.g., Pune / Haveli"
            value={input.districtLabel}
            onChange={(e) => onChange('districtLabel', e.target.value)}
            aria-invalid={districtSensitive.length > 0}
            aria-describedby={districtSensitive.length > 0 ? 'lrm6913-district-warn' : undefined}
          />
          {districtSensitive.length > 0 && (
            <p id="lrm6913-district-warn" className="lrm6913-error" role="alert">
              Sensitive data detected ({districtSensitive.map((w) => w.label).join(', ')}). It will be redacted.
            </p>
          )}
        </div>

        <div className="lrm6913-field">
          <label htmlFor="lrm6913-context">Land / property category</label>
          <select
            id="lrm6913-context"
            className="lrm6913-select"
            value={input.landContext}
            onChange={(e) => onChange('landContext', e.target.value)}
          >
            {Object.entries(LAND_CONTEXT_PROFILES).map(([key, profile]) => (
              <option key={key} value={key}>
                {profile.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lrm6913-field">
          <label htmlFor="lrm6913-matter">Matter type</label>
          <select
            id="lrm6913-matter"
            className="lrm6913-select"
            value={input.matterType}
            onChange={(e) => onChange('matterType', e.target.value)}
          >
            {Object.entries(MATTER_PROFILES).map(([key, profile]) => (
              <option key={key} value={key}>
                {profile.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lrm6913-field">
          <label htmlFor="lrm6913-status">Current case status</label>
          <select
            id="lrm6913-status"
            className="lrm6913-select"
            value={input.caseStatus}
            onChange={(e) => onChange('caseStatus', e.target.value)}
          >
            {Object.entries(STATUS_EXPLANATIONS).map(([key, s]) => (
              <option key={key} value={key}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lrm6913-grid-2">
          <div className="lrm6913-field">
            <label htmlFor="lrm6913-app-date">Application date (optional, YYYY-MM-DD)</label>
            <input
              id="lrm6913-app-date"
              type="text"
              inputMode="numeric"
              className="lrm6913-input"
              placeholder="YYYY-MM-DD"
              value={input.applicationDate}
              onChange={(e) => onChange('applicationDate', e.target.value)}
              aria-invalid={Boolean(dateValidation.errors.applicationDate)}
              aria-describedby={dateValidation.errors.applicationDate ? 'lrm6913-app-date-err' : undefined}
            />
            {dateValidation.errors.applicationDate && (
              <p id="lrm6913-app-date-err" className="lrm6913-error" role="alert">
                {dateValidation.errors.applicationDate}
              </p>
            )}
          </div>

          <div className="lrm6913-field">
            <label htmlFor="lrm6913-order-date">Order date (optional, YYYY-MM-DD)</label>
            <input
              id="lrm6913-order-date"
              type="text"
              inputMode="numeric"
              className="lrm6913-input"
              placeholder="YYYY-MM-DD"
              value={input.orderDate}
              onChange={(e) => onChange('orderDate', e.target.value)}
              aria-invalid={Boolean(dateValidation.errors.orderDate)}
              aria-describedby={dateValidation.errors.orderDate ? 'lrm6913-order-date-err' : undefined}
            />
            {dateValidation.errors.orderDate && (
              <p id="lrm6913-order-date-err" className="lrm6913-error" role="alert">
                {dateValidation.errors.orderDate}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="lrm6913-checks">
        <label className="lrm6913-check-item">
          <input
            type="checkbox"
            checked={Boolean(input.hasObjectionOrDispute)}
            onChange={(e) => onChange('hasObjectionOrDispute', e.target.checked)}
          />
          <span>Objection or co-heir dispute exists</span>
        </label>
        <label className="lrm6913-check-item">
          <input
            type="checkbox"
            checked={Boolean(input.hasWillOrMinorHeir)}
            onChange={(e) => onChange('hasWillOrMinorHeir', e.target.checked)}
          />
          <span>Will or minor heir involved</span>
        </label>
        <label className="lrm6913-check-item">
          <input
            type="checkbox"
            checked={Boolean(input.isEncumberedOrMortgaged)}
            onChange={(e) => onChange('isEncumberedOrMortgaged', e.target.checked)}
          />
          <span>Mortgage, loan lien, or charge on record</span>
        </label>
        <label className="lrm6913-check-item">
          <input
            type="checkbox"
            checked={Boolean(input.hasCertifiedCopy)}
            onChange={(e) => onChange('hasCertifiedCopy', e.target.checked)}
          />
          <span>I have a certified copy of latest RoR / order</span>
        </label>
      </div>

      <div className="lrm6913-btn-row">
        <button type="button" className="lrm6913-btn" onClick={onReset}>
          Reset selections
        </button>
      </div>

      {dateValidation.warnings.map((warn, idx) => (
        <div key={idx} className="lrm6913-banner lrm6913-banner--danger" role="alert">
          {warn}
        </div>
      ))}

      {guidance.disclosures.length > 0 && (
        <section className="lrm6913-banner lrm6913-banner--warn" aria-label="Transparency and gap disclosures">
          <strong>Data gaps, conflicts, and cautions:</strong>
          <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem' }}>
            {guidance.disclosures.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="lrm6913-card lrm6913-card--highlight" aria-label="Recommended workflow summary">
        <h3>Recommended navigation track — {guidance.jurisdiction.name}</h3>
        <p style={{ margin: '0 0 0.45rem', fontWeight: 600 }}>{guidance.primaryTrack}</p>
        <p className="lrm6913-muted" style={{ margin: '0 0 0.35rem' }}>
          <strong>Record terms:</strong> {guidance.jurisdiction.recordTerm} ·{' '}
          <strong>Mutation term:</strong> {guidance.jurisdiction.mutationTerm}
          <br />
          <strong>Local office:</strong> {guidance.jurisdiction.localOffice}
          <br />
          <strong>Status explanation ({guidance.status.label}):</strong> {guidance.status.meaning}
          <br />
          <strong>Next safe step:</strong> {guidance.status.nextStep}
        </p>
        <p className="lrm6913-muted" style={{ margin: '0.4rem 0 0' }}>
          <strong>Category note:</strong> {guidance.landContext.tierNote} {guidance.landContext.extraCheck}
        </p>
      </section>

      <section className="lrm6913-card" aria-label="Process stages">
        <h3>2. Process stages</h3>
        <ol className="lrm6913-stages">
          {guidance.stages.map((st) => (
            <li
              key={st.id}
              className={st.active ? 'lrm6913-stage lrm6913-stage--active' : 'lrm6913-stage'}
              aria-current={st.active ? 'step' : undefined}
            >
              <strong>
                Step {st.step}: {st.title}
                {st.active ? ' (Current)' : ''}
              </strong>
              <div className="lrm6913-muted">{st.detail}</div>
            </li>
          ))}
        </ol>
      </section>

      <section className="lrm6913-card" aria-label="Safe escalation options">
        <h3>3. Safe escalation options</h3>
        <div className="lrm6913-table-wrap">
          <table className="lrm6913-table">
            <thead>
              <tr>
                <th>Escalation tier</th>
                <th>Authority</th>
                <th>When to use</th>
                <th>Important caution</th>
              </tr>
            </thead>
            <tbody>
              {guidance.escalationLadder.map((row) => (
                <tr key={row.level}>
                  <td><strong>{row.level}</strong></td>
                  <td>{row.authority}</td>
                  <td>{row.whenToUse}</td>
                  <td>{row.caution}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="Point-of-use official sources" style={{ marginTop: '1rem' }}>
        <h3>4. Official sources at point of use</h3>
        <p className="lrm6913-muted">
          Showing State/UT, District gap, Local-Body gap, and Central framework records relevant to{' '}
          {guidance.jurisdiction.name}.
        </p>
        {guidance.pointOfUseSources.map((src) => (
          <SourceMetadataCard
            key={src.sourceId}
            source={src}
            isOnline={isOnline}
            onReportSource={onReportSource}
          />
        ))}
      </section>
    </div>
  );
}

export function DocumentsPanel({
  guidance,
  checkedDocIds,
  onToggleDoc,
  onClearChecks,
}) {
  const [feedback, setFeedback] = useState('');
  const completedCount = guidance.checklist.filter((item) => checkedDocIds.includes(item.id)).length;

  async function handleCopy() {
    const text = exportChecklistText(guidance, checkedDocIds);
    try {
      const ok = await copyText(text);
      setFeedback(ok ? 'Checklist copied to clipboard (no personal data included).' : 'Clipboard unavailable in this browser.');
    } catch {
      setFeedback('Could not access clipboard. Use Download checklist text instead.');
    }
  }

  function handleDownload() {
    const text = exportChecklistText(guidance, checkedDocIds);
    const ok = triggerDownload(`land-mutation-checklist-${guidance.jurisdiction.code.toLowerCase()}.txt`, text, 'text/plain;charset=utf-8');
    setFeedback(ok ? 'Checklist text file downloaded.' : 'Download unavailable in this environment.');
  }

  return (
    <div>
      <h2>Document preparation checklist</h2>
      <p className="lrm6913-muted">
        Tailored for <strong>{guidance.jurisdiction.name}</strong> · {guidance.matter.label} ·{' '}
        {guidance.landContext.label}. Progress: <strong>{completedCount}/{guidance.checklist.length}</strong> ready.
        Do not upload or store document numbers here — tick items only as a local reminder.
      </p>

      <div className="lrm6913-btn-row">
        <button type="button" className="lrm6913-btn lrm6913-btn--primary" onClick={handleCopy}>
          Copy checklist
        </button>
        <button type="button" className="lrm6913-btn" onClick={handleDownload}>
          Download checklist (.txt)
        </button>
        <button type="button" className="lrm6913-btn" onClick={onClearChecks}>
          Clear ticks
        </button>
      </div>
      {feedback && <p className="lrm6913-muted" role="status">{feedback}</p>}

      <ul style={{ listStyle: 'none', padding: 0, marginTop: '0.9rem', display: 'grid', gap: '0.6rem' }}>
        {guidance.checklist.map((item) => {
          const checked = checkedDocIds.includes(item.id);
          return (
            <li key={item.id} className="lrm6913-card" style={{ marginTop: 0 }}>
              <label style={{ display: 'flex', gap: '0.65rem', alignItems: 'flex-start', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleDoc(item.id)}
                />
                <span>
                  <strong>{item.label}</strong>
                  <br />
                  <span className="lrm6913-muted">{item.note}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="lrm6913-banner lrm6913-banner--info" style={{ marginTop: '1rem' }}>
        <strong>Official verification reminder:</strong> Always confirm exact stamp-duty, certified-copy,
        and fee requirements on your State/ULB portal before paying anyone.
      </div>
    </div>
  );
}

export function AuthoritiesPanel({ guidance, isOnline, onReportSource }) {
  const [tierFilter, setTierFilter] = useState('all');

  const rows = [
    {
      tier: 'central',
      role: 'Policy, Statutes, Civil Courts & Legal Aid',
      office: 'DoLR / DILRMP / India Code / eCourts / NALSA',
      responsibility: 'Modernisation policy, central Acts, civil title suits, free legal aid. Does not grant mutation.',
      sources: guidance.centralSources.slice(0, 3),
    },
    {
      tier: 'state',
      role: `${guidance.jurisdiction.name} Revenue Department`,
      office: guidance.jurisdiction.mutationTerm,
      responsibility: `Maintains statutory RoR (${guidance.jurisdiction.recordTerm}) and State RCCMS/appeal portals.`,
      sources: guidance.stateSources,
    },
    {
      tier: 'district',
      role: 'District & Sub-Division Appellate Authorities',
      office: guidance.jurisdiction.appellateChain,
      responsibility: 'Hears contested mutation appeals/revisions. Live cause lists and fee challans are not fabricated here.',
      sources: guidance.districtSources,
    },
    {
      tier: 'local_body',
      role: 'Village / Field / Municipal / Panchayat Desks',
      office: guidance.jurisdiction.localOffice,
      responsibility: 'Field verification, uncontested entry processing, and separate urban property-tax/Khata name updates.',
      sources: guidance.localBodySources,
    },
  ];

  const visible = tierFilter === 'all' ? rows : rows.filter((r) => r.tier === tierFilter);

  return (
    <div>
      <h2>Central, state, district, and local-body differences</h2>
      <p className="lrm6913-muted">
        Land administration in India is split across four tiers. Use this view to avoid filing a statutory
        revenue appeal at the wrong office or confusing municipal tax mutation with revenue title records.
      </p>

      <div className="lrm6913-field" style={{ maxWidth: '280px', marginBottom: '0.75rem' }}>
        <label htmlFor="lrm6913-auth-tier">Filter authority tier</label>
        <select
          id="lrm6913-auth-tier"
          className="lrm6913-select"
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value)}
        >
          <option value="all">All tiers</option>
          {AUTHORITY_TIERS.map((tier) => (
            <option key={tier} value={tier}>
              {TIER_LABELS[tier]}
            </option>
          ))}
        </select>
      </div>

      {visible.length === 0 ? (
        <div className="lrm6913-banner lrm6913-banner--info" role="status">
          No authority tiers match this filter.
        </div>
      ) : (
        visible.map((row) => (
          <section key={row.tier} className="lrm6913-card">
            <span className="lrm6913-badge">{TIER_LABELS[row.tier]}</span>
            <h3 style={{ marginTop: '0.4rem' }}>{row.role}</h3>
            <p className="lrm6913-muted" style={{ margin: '0 0 0.35rem' }}>
              <strong>Office / track:</strong> {row.office}
              <br />
              <strong>Responsibility:</strong> {row.responsibility}
            </p>
            {row.sources.length === 0 ? (
              <p className="lrm6913-muted">
                No State-specific record profiled for {guidance.jurisdiction.name}. Check IGOD and DILRMP under Central tier.
              </p>
            ) : (
              row.sources.map((src) => (
                <SourceMetadataCard
                  key={src.sourceId}
                  source={src}
                  isOnline={isOnline}
                  onReportSource={onReportSource}
                />
              ))
            )}
          </section>
        ))
      )}
    </div>
  );
}

export function SourcesPanel({ sources, isOnline, onReportSource }) {
  const [tier, setTier] = useState('all');
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [exportMsg, setExportMsg] = useState('');

  const summary = useMemo(() => summarizeSourceFreshness(sources), [sources]);
  const filtered = useMemo(
    () => filterSources(sources, { tier, status, query }),
    [sources, tier, status, query],
  );

  function handleExportCsv() {
    const csv = exportPublicSourcesCsv(filtered);
    const ok = triggerDownload('lrm6913-public-sources.csv', csv, 'text/csv;charset=utf-8');
    setExportMsg(ok ? `Exported ${filtered.length} public source row(s) as formula-safe CSV.` : 'Download unavailable.');
  }

  function handleExportJson() {
    const json = exportPublicSourcesJson(filtered);
    const ok = triggerDownload('lrm6913-public-sources.json', json, 'application/json;charset=utf-8');
    setExportMsg(ok ? `Exported ${filtered.length} public source row(s) as JSON.` : 'Download unavailable.');
  }

  return (
    <div>
      <h2>Sources, freshness, and transparent gaps</h2>
      <p className="lrm6913-muted">
        Every public record displays authority, allowlisted HTTPS official URL, last-verified date,
        geography, and rule/notice version. Conflicting, outdated, partial, unavailable, and out-of-scope
        entries remain visible rather than hidden.
      </p>

      <div className="lrm6913-stats" aria-label="Source freshness summary">
        <div className="lrm6913-stat"><strong>{summary.total}</strong><span>Total</span></div>
        <div className="lrm6913-stat"><strong>{summary.verified}</strong><span>Verified</span></div>
        <div className="lrm6913-stat"><strong>{summary.outdated + summary.aging}</strong><span>Aging/Outdated</span></div>
        <div className="lrm6913-stat"><strong>{summary.conflicting}</strong><span>Conflicting</span></div>
        <div className="lrm6913-stat"><strong>{summary.partial}</strong><span>Partial</span></div>
        <div className="lrm6913-stat"><strong>{summary.unavailable}</strong><span>Unavailable</span></div>
        <div className="lrm6913-stat"><strong>{summary.out_of_scope}</strong><span>Out of scope</span></div>
      </div>

      <div className="lrm6913-grid-3">
        <div className="lrm6913-field">
          <label htmlFor="lrm6913-src-tier">Authority tier</label>
          <select id="lrm6913-src-tier" className="lrm6913-select" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="all">All tiers</option>
            {AUTHORITY_TIERS.map((t) => (
              <option key={t} value={t}>{TIER_LABELS[t]}</option>
            ))}
          </select>
        </div>
        <div className="lrm6913-field">
          <label htmlFor="lrm6913-src-status">Freshness / status</label>
          <select id="lrm6913-src-status" className="lrm6913-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            {FRESHNESS_STATES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </div>
        <div className="lrm6913-field">
          <label htmlFor="lrm6913-src-query">Search sources</label>
          <input
            id="lrm6913-src-query"
            type="search"
            className="lrm6913-input"
            placeholder="e.g., Maharashtra, Bhu Bharati, eCourts"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="lrm6913-btn-row">
        <button type="button" className="lrm6913-btn" onClick={handleExportCsv}>
          Export public CSV
        </button>
        <button type="button" className="lrm6913-btn" onClick={handleExportJson}>
          Export public JSON
        </button>
        {(tier !== 'all' || status !== 'all' || query) && (
          <button
            type="button"
            className="lrm6913-btn"
            onClick={() => {
              setTier('all');
              setStatus('all');
              setQuery('');
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      {exportMsg && <p className="lrm6913-muted" role="status">{exportMsg}</p>}

      {filtered.length === 0 ? (
        <div className="lrm6913-banner lrm6913-banner--info" role="status">
          No source records match your current filters. Clear filters to view all {sources.length} records.
        </div>
      ) : (
        filtered.map((src) => (
          <SourceMetadataCard
            key={src.sourceId}
            source={src}
            isOnline={isOnline}
            onReportSource={onReportSource}
          />
        ))
      )}
    </div>
  );
}

export function CorrectionReportPanel({
  sources,
  draft,
  savedDrafts,
  onChangeDraft,
  onSaveDraft,
}) {
  const [errors, setErrors] = useState({});
  const [warnings, setWarnings] = useState([]);
  const [previewMarkdown, setPreviewMarkdown] = useState('');
  const [copyStatus, setCopyStatus] = useState('');

  const allowedIds = useMemo(() => new Set(sources.map((s) => s.sourceId)), [sources]);
  const liveSensitive = useMemo(() => detectSensitiveData(draft.description || ''), [draft.description]);

  function handleSubmit(e) {
    e.preventDefault();
    const result = sanitizeCorrectionDraft(draft, allowedIds);
    setErrors(result.errors);
    setWarnings(result.warnings);
    if (!result.isValid) {
      setPreviewMarkdown('');
      return;
    }
    const sourceObj = sources.find((s) => s.sourceId === result.draft.sourceId);
    const md = formatCorrectionMarkdown(result.draft, sourceObj?.title);
    setPreviewMarkdown(md);
    onSaveDraft(result.draft);
    setCopyStatus('Sanitized draft prepared locally (not submitted to any server).');
  }

  async function handleCopyMd() {
    if (!previewMarkdown) return;
    try {
      const ok = await copyText(previewMarkdown);
      setCopyStatus(ok ? 'Markdown draft copied. Paste into the GitHub Incorrect Information template.' : 'Clipboard unavailable.');
    } catch {
      setCopyStatus('Could not copy automatically. Select and copy the text box below.');
    }
  }

  return (
    <div>
      <h2>Report outdated, broken, or conflicting information</h2>
      <p className="lrm6913-muted">
        Drafts stay strictly inside your browser (never auto-submitted). Do not include personal names,
        Aadhaar, phone numbers, email addresses, OTPs, PAN, or private deed scans.
      </p>

      <form onSubmit={handleSubmit} noValidate className="lrm6913-card">
        <div className="lrm6913-grid-2">
          <div className="lrm6913-field">
            <label htmlFor="lrm6913-corr-source">Affected source (optional)</label>
            <select
              id="lrm6913-corr-source"
              className="lrm6913-select"
              value={draft.sourceId}
              onChange={(e) => onChangeDraft('sourceId', e.target.value)}
            >
              <option value="">General / not listed</option>
              {sources.map((s) => (
                <option key={s.sourceId} value={s.sourceId}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
          <div className="lrm6913-field">
            <label htmlFor="lrm6913-corr-category">Issue category</label>
            <select
              id="lrm6913-corr-category"
              className="lrm6913-select"
              value={draft.category}
              onChange={(e) => onChangeDraft('category', e.target.value)}
            >
              {CORRECTION_CATEGORIES.map((c) => (
                <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="lrm6913-field" style={{ marginTop: '0.8rem' }}>
          <label htmlFor="lrm6913-corr-desc">Non-personal description of the issue</label>
          <textarea
            id="lrm6913-corr-desc"
            rows={4}
            maxLength={1000}
            className="lrm6913-textarea"
            placeholder="Describe which portal link, authority step, or rule notice changed…"
            value={draft.description}
            onChange={(e) => onChangeDraft('description', e.target.value)}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? 'lrm6913-corr-desc-err' : undefined}
          />
          {errors.description && (
            <p id="lrm6913-corr-desc-err" className="lrm6913-error" role="alert">
              {errors.description}
            </p>
          )}
          {liveSensitive.length > 0 && (
            <p className="lrm6913-error" role="alert">
              Sensitive data detected ({liveSensitive.map((w) => w.label).join(', ')}). It will be redacted in the draft.
            </p>
          )}
        </div>

        <div className="lrm6913-field" style={{ marginTop: '0.8rem' }}>
          <label htmlFor="lrm6913-corr-url">Official HTTPS .gov.in / .nic.in reference URL (optional)</label>
          <input
            id="lrm6913-corr-url"
            type="url"
            className="lrm6913-input"
            placeholder="https://mahabhumi.gov.in/"
            value={draft.suggestedOfficialUrl}
            onChange={(e) => onChangeDraft('suggestedOfficialUrl', e.target.value)}
            aria-invalid={Boolean(errors.suggestedOfficialUrl)}
            aria-describedby={errors.suggestedOfficialUrl ? 'lrm6913-corr-url-err' : undefined}
          />
          {errors.suggestedOfficialUrl && (
            <p id="lrm6913-corr-url-err" className="lrm6913-error" role="alert">
              {errors.suggestedOfficialUrl}
            </p>
          )}
        </div>

        <div className="lrm6913-btn-row">
          <button type="submit" className="lrm6913-btn lrm6913-btn--primary">
            Generate sanitized Markdown draft
          </button>
        </div>
      </form>

      {warnings.length > 0 && (
        <div className="lrm6913-banner lrm6913-banner--warn" role="alert">
          Redacted sensitive items before drafting: {warnings.join(', ')}.
        </div>
      )}
      {copyStatus && <p className="lrm6913-muted" role="status">{copyStatus}</p>}

      {previewMarkdown && (
        <section className="lrm6913-card" aria-label="Sanitized Markdown preview">
          <h3>Sanitized draft (local only · not submitted)</h3>
          <pre className="lrm6913-pre">{previewMarkdown}</pre>
          <button type="button" className="lrm6913-btn" onClick={handleCopyMd}>
            Copy Markdown draft
          </button>
        </section>
      )}

      {savedDrafts.length > 0 && (
        <section className="lrm6913-card" aria-label="Local correction draft history">
          <h3>Local draft history ({savedDrafts.length})</h3>
          <ul style={{ paddingLeft: '1.1rem', margin: 0 }}>
            {savedDrafts.map((d) => (
              <li key={d.id} className="lrm6913-muted">
                [{CATEGORY_LABELS[d.category] || d.category}] {d.description.slice(0, 120)} (local only, not verified)
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function PrivacyAndNotesPanel({
  consent,
  storageNotice,
  notes,
  onToggleConsent,
  onAddNote,
  onDeleteNote,
  onClearAll,
}) {
  const [title, setTitle] = useState('');
  const [caseRef, setCaseRef] = useState('');
  const [body, setBody] = useState('');
  const [noteStatus, setNoteStatus] = useState('');

  const liveWarnings = useMemo(() => detectSensitiveData(`${title} ${body}`), [title, body]);

  function handleSaveNote(e) {
    e.preventDefault();
    if (!body.trim() && !title.trim()) {
      setNoteStatus('Enter a short non-personal reminder note before saving.');
      return;
    }
    const warnings = onAddNote({ title, caseRef, body });
    setTitle('');
    setCaseRef('');
    setBody('');
    setNoteStatus(
      warnings.length > 0
        ? `Saved locally with automatic redaction (${warnings.join(', ')}). Never sent to any server.`
        : 'Saved locally (private, not officially confirmed, never sent to any server).',
    );
  }

  return (
    <div>
      <h2>Privacy, minimization, and local notes</h2>
      <div className="lrm6913-banner lrm6913-banner--info">
        <strong>Zero backend transmission:</strong> All routing, redaction, and notes run strictly inside
        your browser. Persistence under <code>chs_lrm6913_v1</code> is <strong>off by default</strong> until
        you opt in below.
      </div>

      <section className="lrm6913-card">
        <label style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>
            <strong>Allow redacted local browser storage</strong>
            <br />
            <span className="lrm6913-muted">
              Unchecked (default): session stays strictly in page memory and clears on reload.
            </span>
          </span>
        </label>
        <div className="lrm6913-btn-row">
          <button type="button" className="lrm6913-btn lrm6913-btn--danger" onClick={onClearAll}>
            Clear all local data
          </button>
        </div>
        {storageNotice && <p className="lrm6913-muted" role="status">{storageNotice}</p>}
      </section>

      <form onSubmit={handleSaveNote} className="lrm6913-card">
        <h3>Add a private preparation reminder</h3>
        <div className="lrm6913-grid-2">
          <div className="lrm6913-field">
            <label htmlFor="lrm6913-note-title">Title (optional)</label>
            <input
              id="lrm6913-note-title"
              type="text"
              maxLength={100}
              className="lrm6913-input"
              placeholder="e.g., Visit Talathi desk"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="lrm6913-field">
            <label htmlFor="lrm6913-note-ref">Receipt/case ref (masked to last 4 chars)</label>
            <input
              id="lrm6913-note-ref"
              type="text"
              maxLength={64}
              className="lrm6913-input"
              placeholder="e.g., MUT-2026-987654"
              value={caseRef}
              onChange={(e) => setCaseRef(e.target.value)}
            />
          </div>
        </div>
        <div className="lrm6913-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="lrm6913-note-body">Reminder note (do not enter Aadhaar/OTP/PAN/phone)</label>
          <textarea
            id="lrm6913-note-body"
            rows={3}
            maxLength={500}
            className="lrm6913-textarea"
            placeholder="Short survey ID like 142/3 and YYYY-MM-DD dates are preserved; personal IDs are redacted."
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          {liveWarnings.length > 0 && (
            <p className="lrm6913-error" role="alert">
              Sensitive data detected ({liveWarnings.map((w) => w.label).join(', ')}). It will be redacted on save.
            </p>
          )}
        </div>
        <div className="lrm6913-btn-row">
          <button type="submit" className="lrm6913-btn lrm6913-btn--primary">
            Save local note
          </button>
        </div>
        {noteStatus && <p className="lrm6913-muted" role="status">{noteStatus}</p>}
      </form>

      <section className="lrm6913-card" aria-label="Saved local notes">
        <h3>Saved local notes ({notes.length})</h3>
        {notes.length === 0 ? (
          <p className="lrm6913-muted">No local reminders saved yet.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.6rem' }}>
            {notes.map((n) => (
              <li key={n.id} className="lrm6913-stage">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <strong>{n.title}</strong>
                  <span className="lrm6913-badge">Local only · Not confirmed</span>
                </div>
                {n.maskedRef && <div className="lrm6913-muted">Ref: {n.maskedRef}</div>}
                {n.body && <p style={{ margin: '0.35rem 0' }}>{n.body}</p>}
                <button type="button" className="lrm6913-btn" onClick={() => onDeleteNote(n.id)}>
                  Delete note
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
