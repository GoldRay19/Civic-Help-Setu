/**
 * @file NavigatorPanels.jsx
 * @description Modular accessible tab panels for the Urban Slum Rehabilitation
 * Survey, Objection and Allotment Record Navigator (#6439).
 */

import { Link } from 'react-router-dom';
import {
  CATALOG_REFERENCE_DATE,
  ESCALATION_LADDER,
  GLOSSARY_TERMS,
  NAVIGATOR_STAGES,
  RELATED_CIVIC_TOOLS,
  RULE_TIERS,
  SERVICE_TRACKS,
  USER_RECORD_TYPE_LABELS,
} from './catalog.js';
import {
  buildCsvExport,
  buildNoticeVersionChains,
  buildTextSummary,
  computeChecklistProgress,
  computeObjectionWindow,
  evaluateFreshness,
  summarizeUserTimelineByProject,
} from './engine.js';
import {
  SENSITIVE_CATEGORY_LABELS,
  isOfficialGovUrl,
  maskReferenceCode,
} from './privacy.js';

const SCOPE_LABELS = {
  ward_specific: 'Ward-Specific Link',
  zone_office: 'Zone Office Link',
  city_portal: 'City Authority Portal',
  state_portal: 'State Portal (Verify Ward Notice Locally)',
  national_portal: 'National Baseline Portal',
};

const WINDOW_STATE_META = {
  not_started: { label: 'Notice Date Ahead', tone: 'muted' },
  open: { label: 'Window Open (Estimate)', tone: 'verified' },
  closing_soon: { label: 'Closing Soon — Act Promptly', tone: 'warn' },
  due_today: { label: 'Estimated Final Day Today', tone: 'warn' },
  passed: { label: 'Window Likely Closed (Verify Corrigenda)', tone: 'error' },
  invalid: { label: 'Fix Input Errors', tone: 'error' },
};

function FreshnessPill({ freshness }) {
  const toneClass = `usrn-pill usrn-pill--${freshness.tone || 'muted'}`;
  return <span className={toneClass}>{freshness.label}</span>;
}

function RuleTierPill({ ruleTier }) {
  if (ruleTier === 'verified_rule') {
    return <span className="usrn-pill usrn-pill--official">Verified Official Rule</span>;
  }
  if (ruleTier === 'local_update') {
    return <span className="usrn-pill usrn-pill--local">Local / Ward Update</span>;
  }
  return <span className="usrn-pill usrn-pill--user">User-Entered — Not Official</span>;
}

function SafeGovLink({ url, label }) {
  const check = isOfficialGovUrl(url);
  if (!check.valid) {
    return <span className="usrn-meta">{label} (link withheld: {check.reason})</span>;
  }
  return (
    <a href={check.url} target="_blank" rel="noopener noreferrer">
      {label} ({check.hostname})
    </a>
  );
}

export function JourneyPanel({ activeStageId, onSelectStage, onJumpToTab }) {
  const activeStage =
    NAVIGATOR_STAGES.find((stage) => stage.id === activeStageId) || NAVIGATOR_STAGES[0];

  return (
    <section aria-labelledby="usrn-journey-heading">
      <h2 id="usrn-journey-heading" className="usrn-section-heading">
        Step-by-Step Rehabilitation Process
      </h2>
      <p className="usrn-meta">
        Select a stage to review plain-language guidance, official authority roles, resident verification checks, and common pitfalls to avoid.
      </p>

      <div className="usrn-stage-strip" role="group" aria-label="Rehabilitation workflow stages">
        {NAVIGATOR_STAGES.map((stage) => (
          <button
            key={stage.id}
            type="button"
            className="usrn-stage-btn"
            aria-pressed={activeStage.id === stage.id}
            onClick={() => onSelectStage(stage.id)}
          >
            {stage.shortLabel}
          </button>
        ))}
      </div>

      <article className="usrn-card" aria-live="polite">
        <div className="usrn-pill-row">
          <span className="usrn-pill usrn-pill--official">
            Stage {activeStage.order} of {NAVIGATOR_STAGES.length}
          </span>
          <span className="usrn-pill usrn-pill--muted">
            Authority role: {activeStage.authorityRole}
          </span>
        </div>
        <h3>{activeStage.title}</h3>
        <p>{activeStage.plainSummary}</p>

        <div className="usrn-grid">
          <div>
            <h4>What happens officially</h4>
            <ul className="usrn-list">
              {activeStage.officialProcess.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </div>
          <div>
            <h4>What residents should verify</h4>
            <ul className="usrn-list">
              {activeStage.residentChecks.map((check) => (
                <li key={check}>{check}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="usrn-callout usrn-callout--warn">
          <strong>Common pitfalls to avoid</strong>
          <ul className="usrn-list">
            {activeStage.avoidMistakes.map((mistake) => (
              <li key={mistake}>{mistake}</li>
            ))}
          </ul>
        </div>

        <div className="usrn-btn-row">
          <button
            type="button"
            className="usrn-btn usrn-btn--primary"
            onClick={() => onJumpToTab('checklist')}
          >
            View Document Checklist
          </button>
          <button type="button" className="usrn-btn" onClick={() => onJumpToTab('authorities')}>
            Find Authority &amp; Ward Links
          </button>
          <button type="button" className="usrn-btn" onClick={() => onJumpToTab('notices')}>
            Compare Verified Rules vs Local Updates
          </button>
        </div>
      </article>

      <h3 className="usrn-section-heading">Related Civic Help Setu Tools</h3>
      <div className="usrn-grid">
        {RELATED_CIVIC_TOOLS.map((tool) => (
          <div key={tool.to} className="usrn-card">
            <Link to={tool.to}>{tool.label}</Link>
            <p className="usrn-meta">{tool.note}</p>
          </div>
        ))}
      </div>

      <h3 className="usrn-section-heading">Plain-Language Glossary</h3>
      <div className="usrn-grid">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="usrn-card">
            <strong>{item.term}</strong>
            <p className="usrn-meta">{item.meaning}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function AuthoritiesPanel({
  allJurisdictions,
  filteredJurisdictions,
  filteredWards,
  filters,
  onUpdateFilter,
  onResetFilters,
}) {
  const states = [...new Set(allJurisdictions.map((j) => j.state))];
  const districts = [
    ...new Set(
      allJurisdictions
        .filter((j) => filters.state === 'all' || j.state === filters.state)
        .map((j) => j.district),
    ),
  ];
  const departments = [
    ...new Set(
      allJurisdictions
        .filter((j) => filters.state === 'all' || j.state === filters.state)
        .map((j) => j.department),
    ),
  ];

  return (
    <section aria-labelledby="usrn-authorities-heading">
      <h2 id="usrn-authorities-heading" className="usrn-section-heading">
        Official Authorities &amp; Ward-Wise Links
      </h2>
      <p className="usrn-meta">
        Rules, cut-off dates, and grievance portals vary by state, district, department, and ward. Every clickable URL below is restricted to HTTPS <code>.gov.in</code> or <code>.nic.in</code> portals.
      </p>

      <div className="usrn-filter-grid" role="search" aria-label="Filter authorities and wards">
        <div className="usrn-field">
          <label htmlFor="usrn-filter-state">State / UT</label>
          <select
            id="usrn-filter-state"
            value={filters.state}
            onChange={(e) => {
              onUpdateFilter('state', e.target.value);
              onUpdateFilter('district', 'all');
              onUpdateFilter('department', 'all');
              onUpdateFilter('ward', 'all');
            }}
          >
            <option value="all">All states &amp; national</option>
            {states.map((state) => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </select>
        </div>

        <div className="usrn-field">
          <label htmlFor="usrn-filter-district">District / City Scope</label>
          <select
            id="usrn-filter-district"
            value={filters.district}
            onChange={(e) => onUpdateFilter('district', e.target.value)}
          >
            <option value="all">All districts</option>
            {districts.map((district) => (
              <option key={district} value={district}>
                {district}
              </option>
            ))}
          </select>
        </div>

        <div className="usrn-field">
          <label htmlFor="usrn-filter-dept">Department</label>
          <select
            id="usrn-filter-dept"
            value={filters.department}
            onChange={(e) => onUpdateFilter('department', e.target.value)}
          >
            <option value="all">All departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>

        <div className="usrn-field">
          <label htmlFor="usrn-filter-track">Service Variation</label>
          <select
            id="usrn-filter-track"
            value={filters.serviceTrack}
            onChange={(e) => onUpdateFilter('serviceTrack', e.target.value)}
          >
            <option value="all">All service tracks</option>
            {SERVICE_TRACKS.map((track) => (
              <option key={track.id} value={track.id}>
                {track.label}
              </option>
            ))}
          </select>
        </div>

        <div className="usrn-field">
          <label htmlFor="usrn-filter-freshness">Source Status</label>
          <select
            id="usrn-filter-freshness"
            value={filters.freshness}
            onChange={(e) => onUpdateFilter('freshness', e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="current">Verified &amp; Current</option>
            <option value="stale">Stale</option>
            <option value="unavailable">Unavailable</option>
            <option value="conflicting">Conflicting</option>
            <option value="unverified">Unverified</option>
          </select>
        </div>

        <div className="usrn-field">
          <label htmlFor="usrn-filter-query">Keyword search</label>
          <input
            id="usrn-filter-query"
            type="search"
            value={filters.query}
            placeholder="e.g., SRA, DDA, ward, land rights"
            onChange={(e) => onUpdateFilter('query', e.target.value)}
          />
        </div>
      </div>

      <div className="usrn-btn-row">
        <button type="button" className="usrn-btn" onClick={onResetFilters}>
          Reset Filters
        </button>
        <span className="usrn-meta">
          Showing {filteredJurisdictions.length} authority record(s) and {filteredWards.length} ward/zone link(s).
        </span>
      </div>

      {filteredJurisdictions.length === 0 ? (
        <div className="usrn-empty" role="status">
          <strong>No official authorities matched these filters.</strong>
          <p className="usrn-meta">
            Try clearing the keyword or switching State / Source Status back to &ldquo;All&rdquo;.
          </p>
          <button type="button" className="usrn-btn usrn-btn--primary" onClick={onResetFilters}>
            Clear all filters
          </button>
        </div>
      ) : (
        <div className="usrn-grid">
          {filteredJurisdictions.map((authority) => {
            const freshness = evaluateFreshness(authority, CATALOG_REFERENCE_DATE);
            return (
              <article key={authority.id} className="usrn-card">
                <div className="usrn-pill-row">
                  <span className="usrn-pill usrn-pill--official">Verified Authority Directory</span>
                  <FreshnessPill freshness={freshness} />
                </div>
                <h3>{authority.authorityName}</h3>
                <p className="usrn-meta">
                  <strong>Jurisdiction:</strong> {authority.jurisdictionLabel} ({authority.district})
                </p>
                <p className="usrn-meta">
                  <strong>Department:</strong> {authority.department}
                </p>
                <p className="usrn-meta">
                  <strong>Last Verified:</strong> {authority.lastVerifiedAt || 'Not yet verified'}
                </p>
                <p className="usrn-meta">
                  <strong>Helpline / Contact:</strong> {authority.helpline}
                </p>
                <p>{authority.scopeNote}</p>
                {freshness.status !== 'current' && (
                  <div
                    className={`usrn-callout ${
                      freshness.tone === 'error' ? 'usrn-callout--error' : 'usrn-callout--warn'
                    }`}
                  >
                    <strong>Freshness alert:</strong> {freshness.reason}
                  </div>
                )}
                <h4>Official Sources</h4>
                <ul className="usrn-link-list">
                  {authority.sources.map((src) => {
                    const srcFresh = evaluateFreshness(src, CATALOG_REFERENCE_DATE);
                    return (
                      <li key={`${authority.id}-${src.url}`}>
                        <SafeGovLink url={src.url} label={src.label} />
                        <div className="usrn-meta">
                          {src.jurisdiction} · Verified: {src.lastVerifiedAt || 'Unverified'} ({srcFresh.status})
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </article>
            );
          })}
        </div>
      )}

      <h3 className="usrn-section-heading">Ward-Wise &amp; Zone Official Links</h3>
      <p className="usrn-meta">
        Scope badges clearly indicate whether a link reaches a ward-specific circular or a state/city portal where you must still verify the local ward notice.
      </p>

      {filteredWards.length === 0 ? (
        <div className="usrn-empty" role="status">
          No ward/zone links matched your current filter combination.
        </div>
      ) : (
        <div className="usrn-table-wrap">
          <table className="usrn-table">
            <thead>
              <tr>
                <th scope="col">State / District</th>
                <th scope="col">Ward / Zone</th>
                <th scope="col">Office Role</th>
                <th scope="col">Link Scope &amp; Status</th>
                <th scope="col">Official Links</th>
                <th scope="col">Last Verified</th>
              </tr>
            </thead>
            <tbody>
              {filteredWards.map((ward) => {
                const freshness = evaluateFreshness(ward, CATALOG_REFERENCE_DATE);
                return (
                  <tr key={ward.id}>
                    <td>
                      <strong>{ward.state}</strong>
                      <div className="usrn-meta">{ward.district}</div>
                    </td>
                    <td>
                      <strong>{ward.wardLabel}</strong>
                      <div className="usrn-meta">{ward.note}</div>
                    </td>
                    <td>{ward.officeRole}</td>
                    <td>
                      <div className="usrn-pill-row">
                        <span className="usrn-pill usrn-pill--muted">
                          {SCOPE_LABELS[ward.verificationScope] || ward.verificationScope}
                        </span>
                        <FreshnessPill freshness={freshness} />
                      </div>
                    </td>
                    <td>
                      <div>
                        <SafeGovLink url={ward.portalUrl} label="Primary Portal" />
                      </div>
                      {ward.statusUrl ? (
                        <div>
                          <SafeGovLink url={ward.statusUrl} label="Status / Appeals" />
                        </div>
                      ) : (
                        <div className="usrn-meta">No separate status URL verified</div>
                      )}
                    </td>
                    <td>{ward.lastVerifiedAt || 'Not yet verified'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function NoticesPanel({
  filteredNotices,
  filters,
  onUpdateFilter,
  onResetFilters,
}) {
  const chains = buildNoticeVersionChains(filteredNotices, CATALOG_REFERENCE_DATE);

  return (
    <section aria-labelledby="usrn-notices-heading">
      <h2 id="usrn-notices-heading" className="usrn-section-heading">
        Versioned Notices: Verified Rules vs Local Updates
      </h2>
      <p className="usrn-meta">
        Superseded circulars are kept in history instead of deleted so you can trace deadline extensions and rule revisions. Verified statutory rules expire after <strong>180 days</strong>; local ward updates are flagged stale after <strong>90 days</strong>.
      </p>

      <div className="usrn-chip-row" role="group" aria-label="Filter by rule tier">
        {[
          { id: 'all', label: 'All Tiers' },
          { id: 'verified_rule', label: RULE_TIERS.verified_rule.shortLabel },
          { id: 'local_update', label: RULE_TIERS.local_update.shortLabel },
        ].map((tier) => (
          <button
            key={tier.id}
            type="button"
            className="usrn-chip"
            aria-pressed={filters.ruleTier === tier.id}
            onClick={() => onUpdateFilter('ruleTier', tier.id)}
          >
            {tier.label}
          </button>
        ))}

        <label className="usrn-toggle-label">
          <input
            type="checkbox"
            checked={filters.includeSuperseded}
            onChange={(e) => onUpdateFilter('includeSuperseded', e.target.checked)}
          />
          Show superseded versions
        </label>
      </div>

      <div className="usrn-filter-grid">
        <div className="usrn-field">
          <label htmlFor="usrn-notice-stage">Stage</label>
          <select
            id="usrn-notice-stage"
            value={filters.stageId || 'all'}
            onChange={(e) => onUpdateFilter('stageId', e.target.value)}
          >
            <option value="all">All stages</option>
            {NAVIGATOR_STAGES.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.shortLabel}
              </option>
            ))}
          </select>
        </div>

        <div className="usrn-field">
          <label htmlFor="usrn-notice-freshness">Freshness State</label>
          <select
            id="usrn-notice-freshness"
            value={filters.freshness}
            onChange={(e) => onUpdateFilter('freshness', e.target.value)}
          >
            <option value="all">All states</option>
            <option value="current">Verified &amp; Current</option>
            <option value="stale">Stale</option>
            <option value="unavailable">Unavailable</option>
            <option value="conflicting">Conflicting</option>
            <option value="unverified">Unverified</option>
            <option value="superseded">Superseded</option>
          </select>
        </div>

        <div className="usrn-field">
          <label htmlFor="usrn-notice-query">Search notices</label>
          <input
            id="usrn-notice-query"
            type="search"
            value={filters.query}
            placeholder="Search corrigendum, draft, conflict..."
            onChange={(e) => onUpdateFilter('query', e.target.value)}
          />
        </div>
      </div>

      {chains.length === 0 ? (
        <div className="usrn-empty" role="status">
          <strong>No notice records match your filters.</strong>
          <p className="usrn-meta">
            Enable &ldquo;Show superseded versions&rdquo; or reset filters to inspect older revisions and baseline rules.
          </p>
          <button type="button" className="usrn-btn usrn-btn--primary" onClick={onResetFilters}>
            Reset notice filters
          </button>
        </div>
      ) : (
        <div className="usrn-grid">
          {chains.map((chain) => (
            <article key={chain.seriesId} className="usrn-card">
              <div className="usrn-pill-row">
                <RuleTierPill ruleTier={chain.ruleTier} />
                <FreshnessPill freshness={chain.latest.freshness} />
                {chain.hasConflict && (
                  <span className="usrn-pill usrn-pill--error">Conflict Detected</span>
                )}
              </div>
              <h3>{chain.title}</h3>
              <p className="usrn-meta">
                {chain.state} · {chain.wardLabel}
              </p>

              <ol className="usrn-version-timeline">
                {chain.versions.map((ver) => (
                  <li key={ver.id} className="usrn-version-item">
                    <div className="usrn-pill-row">
                      <strong>{ver.versionLabel}</strong>
                      <FreshnessPill freshness={ver.freshness} />
                    </div>
                    <p className="usrn-meta">
                      Published: {ver.publishedAt} · Effective: {ver.effectiveAt || 'Confirm notice'} · Last Verified:{' '}
                      {ver.lastVerifiedAt || 'Unverified'}
                    </p>
                    {ver.objectionDeadline && (
                      <p className="usrn-meta">
                        <strong>Illustrative deadline date:</strong> {ver.objectionDeadline} (window:{' '}
                        {ver.objectionWindowDays ?? 'N/A'} days — confirm on live signed notice)
                      </p>
                    )}
                    <p>{ver.summary}</p>
                    <p className="usrn-meta">
                      <strong>Version note:</strong> {ver.amendmentNote}
                    </p>
                    {ver.changesFromPrev.length > 0 && (
                      <ul className="usrn-list">
                        {ver.changesFromPrev.map((diff) => (
                          <li key={diff} className="usrn-meta">
                            {diff}
                          </li>
                        ))}
                      </ul>
                    )}
                    <SafeGovLink url={ver.sourceUrl} label="Official Source Portal" />
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function ChecklistPanel({
  items,
  checkedDocIds,
  stageFilter,
  trackFilter,
  onChangeStageFilter,
  onChangeTrackFilter,
  onToggleDoc,
  onClearChecked,
}) {
  const progress = computeChecklistProgress(items, checkedDocIds, stageFilter, trackFilter);
  const checkedSet = new Set(checkedDocIds);

  return (
    <section aria-labelledby="usrn-checklist-heading">
      <h2 id="usrn-checklist-heading" className="usrn-section-heading">
        Document Readiness Checklist
      </h2>
      <p className="usrn-meta">
        Ticks are saved locally in your browser (or session-only mode). This checklist prepares documents offline — it does not upload or verify documents with any government office.
      </p>

      <div className="usrn-filter-grid">
        <div className="usrn-field">
          <label htmlFor="usrn-cl-stage">Filter by stage</label>
          <select
            id="usrn-cl-stage"
            value={stageFilter}
            onChange={(e) => onChangeStageFilter(e.target.value)}
          >
            <option value="all">All 5 stages</option>
            {NAVIGATOR_STAGES.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.shortLabel}
              </option>
            ))}
          </select>
        </div>

        <div className="usrn-field">
          <label htmlFor="usrn-cl-track">Filter by service track</label>
          <select
            id="usrn-cl-track"
            value={trackFilter}
            onChange={(e) => onChangeTrackFilter(e.target.value)}
          >
            <option value="all">All service tracks</option>
            {SERVICE_TRACKS.map((track) => (
              <option key={track.id} value={track.id}>
                {track.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="usrn-progress-wrap">
        <div className="usrn-meta">
          <strong>
            Progress: {progress.checked} of {progress.total} items ({progress.percent}%)
          </strong>{' '}
          · Commonly required: {progress.requiredChecked}/{progress.requiredTotal}
        </div>
        <div
          className="usrn-progress-bar"
          role="progressbar"
          aria-label="Document checklist progress"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="usrn-progress-fill" style={{ width: `${progress.percent}%` }} />
        </div>
      </div>

      <div className="usrn-btn-row">
        <button type="button" className="usrn-btn" onClick={onClearChecked}>
          Uncheck All Items
        </button>
      </div>

      {progress.items.length === 0 ? (
        <div className="usrn-empty" role="status">
          No checklist items matched that stage and service track combination.
        </div>
      ) : (
        <ul className="usrn-checklist">
          {progress.items.map((item) => {
            const isChecked = checkedSet.has(item.id);
            const isReq = item.requirementLevel === 'commonly_required';
            return (
              <li key={item.id}>
                <label htmlFor={`chk-${item.id}`}>
                  <input
                    id={`chk-${item.id}`}
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleDoc(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <div className="usrn-pill-row">
                      <span
                        className={`usrn-pill ${
                          isReq ? 'usrn-pill--official' : 'usrn-pill--muted'
                        }`}
                      >
                        {isReq ? 'Commonly Required' : 'Conditional / Optional'}
                      </span>
                      <span className="usrn-pill usrn-pill--muted">Stage: {item.stageId}</span>
                    </div>
                    <div className="usrn-meta">{item.plainExplanation}</div>
                    <div className="usrn-meta">
                      <strong>Source / office:</strong> {item.sourceAuthorityNote}
                    </div>
                    <div className="usrn-meta">
                      <strong>Privacy tip:</strong> {item.privacyTip}
                    </div>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function ObjectionsPanel({
  objectionCalc,
  onUpdateCalc,
  userEntries,
  formState,
  formErrors,
  piiWarningCategories,
  onUpdateForm,
  onSubmitEntry,
  onDeleteEntry,
  onLoadSamples,
  allJurisdictions,
}) {
  const windowResult =
    objectionCalc.noticeDate
      ? computeObjectionWindow(objectionCalc)
      : null;

  const groupedTimeline = summarizeUserTimelineByProject(userEntries);
  const states = [...new Set(allJurisdictions.map((j) => j.state))];

  return (
    <section aria-labelledby="usrn-objections-heading">
      <h2 id="usrn-objections-heading" className="usrn-section-heading">
        Objection Window Estimator, Escalation Ladder &amp; Private Log
      </h2>

      <article className="usrn-card">
        <h3>Informational Objection-Window Calculator</h3>
        <p className="usrn-meta">
          Enter dates directly from your signed draft-list notice or corrigendum. Results are informational estimates only — never official legal deadlines.
        </p>

        <div className="usrn-form-grid">
          <div className="usrn-field">
            <label htmlFor="usrn-calc-notice-date">Official notice date (YYYY-MM-DD)</label>
            <input
              id="usrn-calc-notice-date"
              type="date"
              value={objectionCalc.noticeDate}
              aria-invalid={Boolean(windowResult && !windowResult.valid && windowResult.fieldErrors.noticeDate)}
              onChange={(e) => onUpdateCalc('noticeDate', e.target.value)}
            />
            {windowResult?.fieldErrors?.noticeDate && (
              <p className="usrn-field-error" role="alert">
                {windowResult.fieldErrors.noticeDate}
              </p>
            )}
          </div>

          <div className="usrn-field">
            <label htmlFor="usrn-calc-window-days">Window duration (days)</label>
            <input
              id="usrn-calc-window-days"
              type="number"
              min="1"
              max="365"
              value={objectionCalc.windowDays}
              aria-invalid={Boolean(windowResult && !windowResult.valid && windowResult.fieldErrors.windowDays)}
              onChange={(e) => onUpdateCalc('windowDays', e.target.value)}
            />
            {windowResult?.fieldErrors?.windowDays && (
              <p className="usrn-field-error" role="alert">
                {windowResult.fieldErrors.windowDays}
              </p>
            )}
          </div>

          <div className="usrn-field">
            <label htmlFor="usrn-calc-buffer">Extension / holiday buffer (days, optional)</label>
            <input
              id="usrn-calc-buffer"
              type="number"
              min="0"
              max="60"
              value={objectionCalc.holidayBufferDays}
              aria-invalid={Boolean(
                windowResult && !windowResult.valid && windowResult.fieldErrors.holidayBufferDays,
              )}
              onChange={(e) => onUpdateCalc('holidayBufferDays', e.target.value)}
            />
            {windowResult?.fieldErrors?.holidayBufferDays && (
              <p className="usrn-field-error" role="alert">
                {windowResult.fieldErrors.holidayBufferDays}
              </p>
            )}
          </div>

          <div className="usrn-field">
            <label htmlFor="usrn-calc-explicit">Explicit closing date override (optional)</label>
            <input
              id="usrn-calc-explicit"
              type="date"
              value={objectionCalc.explicitDeadline}
              aria-invalid={Boolean(
                windowResult && !windowResult.valid && windowResult.fieldErrors.explicitDeadline,
              )}
              onChange={(e) => onUpdateCalc('explicitDeadline', e.target.value)}
            />
            {windowResult?.fieldErrors?.explicitDeadline && (
              <p className="usrn-field-error" role="alert">
                {windowResult.fieldErrors.explicitDeadline}
              </p>
            )}
          </div>

          <div className="usrn-field">
            <label htmlFor="usrn-calc-asof">Check status as of</label>
            <input
              id="usrn-calc-asof"
              type="date"
              value={objectionCalc.asOfDate}
              aria-invalid={Boolean(windowResult && !windowResult.valid && windowResult.fieldErrors.asOfDate)}
              onChange={(e) => onUpdateCalc('asOfDate', e.target.value)}
            />
            {windowResult?.fieldErrors?.asOfDate && (
              <p className="usrn-field-error" role="alert">
                {windowResult.fieldErrors.asOfDate}
              </p>
            )}
          </div>
        </div>

        {!windowResult ? (
          <p className="usrn-meta">Enter an official notice publication date above to calculate an estimate.</p>
        ) : windowResult.valid ? (
          <div
            className={`usrn-callout ${
              WINDOW_STATE_META[windowResult.windowState].tone === 'error'
                ? 'usrn-callout--error'
                : WINDOW_STATE_META[windowResult.windowState].tone === 'warn'
                  ? 'usrn-callout--warn'
                  : 'usrn-callout--success'
            }`}
            role="status"
          >
            <div className="usrn-pill-row">
              <span
                className={`usrn-pill usrn-pill--${
                  WINDOW_STATE_META[windowResult.windowState].tone
                }`}
              >
                {WINDOW_STATE_META[windowResult.windowState].label}
              </span>
              <span className="usrn-pill usrn-pill--muted">
                Estimated closing date: {windowResult.computedDeadline}
              </span>
              <span className="usrn-pill usrn-pill--muted">
                {windowResult.daysRemaining >= 0
                  ? `${windowResult.daysRemaining} day(s) remaining`
                  : `${Math.abs(windowResult.daysRemaining)} day(s) past`}
              </span>
            </div>
            <p className="usrn-meta">{windowResult.advisory}</p>
          </div>
        ) : (
          <div className="usrn-callout usrn-callout--error" role="alert">
            Please fix the highlighted calculator inputs above to compute an estimate.
          </div>
        )}
      </article>

      <h3 className="usrn-section-heading">Grievance &amp; Appeal Escalation Ladder (L1–L5)</h3>
      <div className="usrn-grid">
        {ESCALATION_LADDER.map((step) => (
          <article key={step.level} className="usrn-card">
            <span className="usrn-pill usrn-pill--official">{step.level}</span>
            <h4>{step.title}</h4>
            <p className="usrn-meta">
              <strong>When to use:</strong> {step.whenToUse}
            </p>
            <p className="usrn-meta">
              <strong>Channel:</strong> {step.channel}
            </p>
            <p className="usrn-meta">
              <strong>Timeline note:</strong> {step.timeCheck}
            </p>
          </article>
        ))}
      </div>

      <h3 className="usrn-section-heading">Private Reference Log (User-Entered — Not Official Status)</h3>
      <article className="usrn-card">
        <p className="usrn-meta">
          Keep anonymized references for your survey slip, draft list check, objection receipt, or allotment letter. Sensitive values are automatically redacted before storing.
        </p>

        <div className="usrn-btn-row">
          <button type="button" className="usrn-btn" onClick={onLoadSamples}>
            Load Synthetic Sample Records
          </button>
        </div>

        <form onSubmit={onSubmitEntry} noValidate>
          <div className="usrn-form-grid">
            <div className="usrn-field">
              <label htmlFor="usrn-entry-label">Non-personal description *</label>
              <input
                id="usrn-entry-label"
                type="text"
                value={formState.label}
                placeholder="e.g., Draft v2 omission check"
                aria-invalid={Boolean(formErrors.label)}
                onChange={(e) => onUpdateForm('label', e.target.value)}
              />
              {formErrors.label && (
                <p className="usrn-field-error" role="alert">
                  {formErrors.label}
                </p>
              )}
            </div>

            <div className="usrn-field">
              <label htmlFor="usrn-entry-type">Record type *</label>
              <select
                id="usrn-entry-type"
                value={formState.recordType}
                onChange={(e) => onUpdateForm('recordType', e.target.value)}
              >
                {Object.entries(USER_RECORD_TYPE_LABELS).map(([key, text]) => (
                  <option key={key} value={key}>
                    {text}
                  </option>
                ))}
              </select>
            </div>

            <div className="usrn-field">
              <label htmlFor="usrn-entry-stage">Stage *</label>
              <select
                id="usrn-entry-stage"
                value={formState.stageId}
                onChange={(e) => onUpdateForm('stageId', e.target.value)}
              >
                {NAVIGATOR_STAGES.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="usrn-field">
              <label htmlFor="usrn-entry-project">Project / cluster alias</label>
              <input
                id="usrn-entry-project"
                type="text"
                value={formState.projectKey}
                placeholder="e.g., CLUSTER-WEST-A"
                onChange={(e) => onUpdateForm('projectKey', e.target.value)}
              />
            </div>

            <div className="usrn-field">
              <label htmlFor="usrn-entry-ref">Reference / hutment code (masked on save)</label>
              <input
                id="usrn-entry-ref"
                type="text"
                value={formState.referenceCode}
                placeholder="e.g., SRA-W12-042"
                onChange={(e) => onUpdateForm('referenceCode', e.target.value)}
              />
              {formErrors.referenceCode && (
                <p className="usrn-field-error" role="alert">
                  {formErrors.referenceCode}
                </p>
              )}
            </div>

            <div className="usrn-field">
              <label htmlFor="usrn-entry-state">State / UT</label>
              <select
                id="usrn-entry-state"
                value={formState.state}
                onChange={(e) => onUpdateForm('state', e.target.value)}
              >
                <option value="">Select state (optional)</option>
                {states.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
            </div>

            <div className="usrn-field">
              <label htmlFor="usrn-entry-date">Record / notice date</label>
              <input
                id="usrn-entry-date"
                type="date"
                value={formState.eventDate}
                aria-invalid={Boolean(formErrors.eventDate)}
                onChange={(e) => onUpdateForm('eventDate', e.target.value)}
              />
              {formErrors.eventDate && (
                <p className="usrn-field-error" role="alert">
                  {formErrors.eventDate}
                </p>
              )}
            </div>

            <div className="usrn-field">
              <label htmlFor="usrn-entry-deadline">Associated deadline (optional)</label>
              <input
                id="usrn-entry-deadline"
                type="date"
                value={formState.deadlineDate}
                aria-invalid={Boolean(formErrors.deadlineDate)}
                onChange={(e) => onUpdateForm('deadlineDate', e.target.value)}
              />
              {formErrors.deadlineDate && (
                <p className="usrn-field-error" role="alert">
                  {formErrors.deadlineDate}
                </p>
              )}
            </div>

            <div className="usrn-field usrn-field--full">
              <label htmlFor="usrn-entry-url">Official notice URL (.gov.in / .nic.in only, optional)</label>
              <input
                id="usrn-entry-url"
                type="url"
                value={formState.noticeUrl}
                placeholder="https://sra.gov.in/"
                aria-invalid={Boolean(formErrors.noticeUrl)}
                onChange={(e) => onUpdateForm('noticeUrl', e.target.value)}
              />
              {formErrors.noticeUrl && (
                <p className="usrn-field-error" role="alert">
                  {formErrors.noticeUrl}
                </p>
              )}
            </div>

            <div className="usrn-field usrn-field--full">
              <label htmlFor="usrn-entry-note">Private reminder note (no PII)</label>
              <textarea
                id="usrn-entry-note"
                rows="3"
                value={formState.eligibilityNote}
                placeholder="Write a non-personal reminder..."
                aria-invalid={Boolean(formErrors.eligibilityNote)}
                onChange={(e) => onUpdateForm('eligibilityNote', e.target.value)}
              />
              {formErrors.eligibilityNote && (
                <p className="usrn-field-error" role="alert">
                  {formErrors.eligibilityNote}
                </p>
              )}
            </div>
          </div>

          {piiWarningCategories.length > 0 && (
            <div className="usrn-callout usrn-callout--warn" role="alert">
              <strong>Privacy redaction active:</strong> Detected possible{' '}
              {piiWarningCategories
                .map((cat) => SENSITIVE_CATEGORY_LABELS[cat] || cat)
                .join(', ')}
              . Sensitive values will be automatically redacted before saving.
            </div>
          )}

          <div className="usrn-btn-row">
            <button type="submit" className="usrn-btn usrn-btn--primary">
              Save Private Reference (Local Only)
            </button>
          </div>
        </form>
      </article>

      {groupedTimeline.length === 0 ? (
        <div className="usrn-empty" role="status">
          <strong>No private references logged yet.</strong>
          <p className="usrn-meta">
            Add your own anonymized reminder above or load the synthetic sample records to see draft-to-objection chronology grouping.
          </p>
        </div>
      ) : (
        <div className="usrn-grid">
          {groupedTimeline.map((group) => (
            <article key={group.projectKey} className="usrn-card">
              <div className="usrn-pill-row">
                <RuleTierPill ruleTier="user_entered" />
                {group.hasDraftAndObjection && (
                  <span className="usrn-pill usrn-pill--verified">Draft + Objection Linked</span>
                )}
                {group.hasAllotment && (
                  <span className="usrn-pill usrn-pill--official">Has Allotment / Final Note</span>
                )}
              </div>
              <h3>Cluster Alias: {group.projectKey}</h3>
              {group.undatedCount > 0 && (
                <p className="usrn-meta">
                  Note: {group.undatedCount} entry(ies) lack a date, so order may be incomplete.
                </p>
              )}
              <ol className="usrn-version-timeline">
                {group.entries.map((entry) => (
                  <li key={entry.id} className="usrn-version-item">
                    <div className="usrn-pill-row">
                      <strong>{entry.label}</strong>
                      {entry.isSyntheticSample && (
                        <span className="usrn-pill usrn-pill--muted">Synthetic Sample</span>
                      )}
                    </div>
                    <p className="usrn-meta">
                      {USER_RECORD_TYPE_LABELS[entry.recordType] || entry.recordType} · Masked Ref:{' '}
                      <code>{maskReferenceCode(entry.referenceCode) || 'None'}</code> · Date:{' '}
                      {entry.eventDate || 'Undated'}
                    </p>
                    {entry.deadlineDate && (
                      <p className="usrn-meta">Recorded reminder deadline: {entry.deadlineDate}</p>
                    )}
                    {entry.eligibilityNote && <p>{entry.eligibilityNote}</p>}
                    {entry.noticeUrl && (
                      <div>
                        <SafeGovLink url={entry.noticeUrl} label="Saved Official Link" />
                      </div>
                    )}
                    <div className="usrn-btn-row">
                      <button
                        type="button"
                        className="usrn-btn usrn-btn--danger"
                        onClick={() => onDeleteEntry(entry.id)}
                      >
                        Remove entry
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function ExportPanel({ exportPayload, onDownload, onPrint }) {
  const textPreview = buildTextSummary(exportPayload);
  const csvPreview = buildCsvExport(exportPayload);
  const jsonPreview = JSON.stringify(exportPayload, null, 2);

  return (
    <section aria-labelledby="usrn-export-heading">
      <h2 id="usrn-export-heading" className="usrn-section-heading">
        Segregated Export &amp; Printable Summary
      </h2>
      <p className="usrn-meta">
        Every export keeps <strong>verified official rules</strong>, <strong>local / ward updates</strong>, and <strong>user-entered private notes</strong> strictly separated, masks references, redacts sensitive data, and carries the non-authority disclaimer. CSV exports neutralize spreadsheet formulas.
      </p>

      <div className="usrn-btn-row usrn-no-print">
        <button
          type="button"
          className="usrn-btn usrn-btn--primary"
          onClick={() => onDownload('slum-rehab-navigator-summary.txt', textPreview, 'text/plain;charset=utf-8')}
        >
          Download Text (.txt)
        </button>
        <button
          type="button"
          className="usrn-btn"
          onClick={() =>
            onDownload('slum-rehab-navigator-summary.json', jsonPreview, 'application/json;charset=utf-8')
          }
        >
          Download JSON (.json)
        </button>
        <button
          type="button"
          className="usrn-btn"
          onClick={() => onDownload('slum-rehab-navigator-summary.csv', csvPreview, 'text/csv;charset=utf-8')}
        >
          Download CSV (.csv)
        </button>
        <button type="button" className="usrn-btn" onClick={onPrint}>
          Print Summary
        </button>
      </div>

      <div className="usrn-summary-strip">
        <div className="usrn-stat">
          <span className="usrn-stat-value">
            {exportPayload.verified_official_reference.rules.length}
          </span>
          <span className="usrn-stat-label">Verified Official Rules</span>
        </div>
        <div className="usrn-stat">
          <span className="usrn-stat-value">{exportPayload.local_updates.length}</span>
          <span className="usrn-stat-label">Local / Ward Updates</span>
        </div>
        <div className="usrn-stat">
          <span className="usrn-stat-value">
            {exportPayload.user_entered_notes.records.length}
          </span>
          <span className="usrn-stat-label">User-Entered Notes</span>
        </div>
        <div className="usrn-stat">
          <span className="usrn-stat-value">
            {exportPayload.user_entered_notes.checklist.completedCount}/
            {exportPayload.user_entered_notes.checklist.totalCount}
          </span>
          <span className="usrn-stat-label">Checklist Completed</span>
        </div>
      </div>

      <h3 className="usrn-section-heading">Plain-Text Preview</h3>
      <pre className="usrn-pre">{textPreview}</pre>
    </section>
  );
}
