import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import StaleDataNotice from '../../components/common/StaleDataNotice.jsx';
import {
  CITIZEN_JOURNEYS,
  DATA_GOVERNANCE_META,
  ESCALATION_LADDER,
  FOLLOW_UP_CHECKLIST_ITEMS,
  PARTICIPATING_DEPARTMENTS,
  PLAIN_LANGUAGE_GLOSSARY,
} from './catalog.js';
import {
  FOLLOW_UP_PURPOSES,
  RECORD_STATUSES,
  SERVICE_CAPABILITIES,
  WORKFLOW_STEPS,
} from './schema.js';
import { safeOfficialUrl } from './privacy.js';

function SafeExternalSourceLink({ url, label }) {
  const safe = safeOfficialUrl(url);
  if (!safe) {
    return <span>Unavailable or non-official link blocked</span>;
  }
  return (
    <a className="dcn-link" href={safe} target="_blank" rel="noopener noreferrer">
      {label || safe}
    </a>
  );
}

export function OverviewPanel({
  copy,
  language,
  summary,
  matchedRecords,
  boundary,
  sourcesById,
  onNavigateTab,
  dataVersion,
}) {
  const total = Math.max(1, summary.totalRecords);

  return (
    <div className="dcn-stack" role="tabpanel" id="panel-overview" aria-labelledby="tab-overview">
      <StaleDataNotice records={matchedRecords} dataVersion={dataVersion} />

      {boundary.hasMultipleAuthoritiesInView && (
        <section className="dcn-banner dcn-banner--warning" role="status">
          <h2>Multiple ICDS / Municipal Authorities Currently Shown</h2>
          <p>
            You are viewing an overview across {boundary.authorityIds.length} separate authorities.
            Rural ICDS blocks and urban municipal projects operate under separate rules. Select a
            specific District and Municipality/Block above to isolate a single authority boundary.
          </p>
        </section>
      )}

      <section className="dcn-grid" aria-label="Coverage and data quality summary">
        <article className="dcn-card">
          <h3>Indexed Disclosures in Scope</h3>
          <p className="dcn-stat-value">{summary.totalRecords}</p>
          <p>
            {summary.completeCount} complete · {summary.incompleteCount} incomplete (missing fields
            shown honestly as unavailable)
          </p>
        </article>
        <article className="dcn-card">
          <h3>Sanctioned Centres (Published Sum)</h3>
          <p className="dcn-stat-value">
            {summary.reportedMetrics.sanctionedTotal ?? copy.unavailableLabel}
          </p>
          <p>
            {summary.reportedMetrics.sanctionedMissingCount} record(s) do not publish this count
            and are excluded rather than estimated as zero.
          </p>
        </article>
        <article className="dcn-card">
          <h3>Posted Growth-Monitoring Schedules</h3>
          <p className="dcn-stat-value">
            {summary.reportedMetrics.postedScheduleTotal ?? copy.unavailableLabel}
          </p>
          <p>
            {summary.reportedMetrics.postedScheduleMissingCount} record(s) missing schedule counts
            in public sources.
          </p>
        </article>
        <article className="dcn-card">
          <h3>Linked Referral Units (PHC/NRC)</h3>
          <p className="dcn-stat-value">
            {summary.reportedMetrics.referralLinkedTotal ?? copy.unavailableLabel}
          </p>
          <p>
            {summary.reportedMetrics.referralMissingCount} record(s) missing referral unit counts
            in public sources.
          </p>
        </article>
      </section>

      <section className="dcn-card" aria-labelledby="visual-summary-heading">
        <h2 id="visual-summary-heading">Accessible Status & Freshness Breakdown</h2>
        <p>
          Visual bar chart paired with an accessible data table so screen-reader and low-bandwidth
          users get identical information.
        </p>
        <div
          className="dcn-bar-list"
          role="img"
          aria-label={`Status breakdown for ${summary.totalRecords} records in scope`}
        >
          {RECORD_STATUSES.map((statusKey) => {
            const count = summary.statusCounts[statusKey] || 0;
            const pct = Math.round((count / total) * 100);
            return (
              <div className="dcn-bar-row" key={statusKey}>
                <span>{copy.statusLabels[statusKey]}</span>
                <div className="dcn-bar-track" aria-hidden="true">
                  <div
                    className={`dcn-bar-fill dcn-bar-fill--${statusKey}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <strong>
                  {count} ({pct}%)
                </strong>
              </div>
            );
          })}
        </div>

        <div className="dcn-table-wrap">
          <table className="dcn-table">
            <caption className="dcn-sr-only">
              Centre coverage status counts for the active jurisdiction
            </caption>
            <thead>
              <tr>
                <th scope="col">Data Status</th>
                <th scope="col">Records</th>
                <th scope="col">Share</th>
              </tr>
            </thead>
            <tbody>
              {RECORD_STATUSES.map((statusKey) => {
                const count = summary.statusCounts[statusKey] || 0;
                const pct = Math.round((count / total) * 100);
                return (
                  <tr key={statusKey}>
                    <td>{copy.statusLabels[statusKey]}</td>
                    <td>{count}</td>
                    <td>{pct}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dcn-card" aria-labelledby="journeys-heading">
        <h2 id="journeys-heading">Primary Citizen Journeys</h2>
        <div className="dcn-grid">
          {CITIZEN_JOURNEYS.map((j) => (
            <article className="dcn-card" key={j.id}>
              <h3>{j.title}</h3>
              <p>{j.plainSummary}</p>
              <button type="button" className="dcn-btn" onClick={() => onNavigateTab(j.tab)}>
                Open {copy.tabs[j.tab]}
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="dcn-card" aria-labelledby="departments-heading">
        <h2 id="departments-heading">Participating Departments & Scope Boundaries</h2>
        <div className="dcn-table-wrap">
          <table className="dcn-table">
            <thead>
              <tr>
                <th scope="col">Level</th>
                <th scope="col">Department / Authority</th>
                <th scope="col">Role</th>
                <th scope="col">Boundary in This Tool</th>
                <th scope="col">Official Source</th>
              </tr>
            </thead>
            <tbody>
              {PARTICIPATING_DEPARTMENTS.map((dept) => {
                const src = sourcesById.get(dept.sourceId);
                return (
                  <tr key={dept.id}>
                    <td>{dept.level}</td>
                    <td>{dept.name}</td>
                    <td>{dept.mandate}</td>
                    <td>{dept.boundary}</td>
                    <td>
                      {src ? (
                        <SafeExternalSourceLink url={src.sourceUrl} label={src.documentCode} />
                      ) : (
                        copy.unavailableLabel
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dcn-grid">
        <article className="dcn-card" aria-labelledby="escalation-heading">
          <h2 id="escalation-heading">Escalation Guidance Ladder</h2>
          <ol className="dcn-stack" style={{ paddingLeft: '1.25rem', margin: 0 }}>
            {ESCALATION_LADDER.map((item) => (
              <li key={item.step}>
                <strong>{item.level}</strong> — {item.when} {item.action}
              </li>
            ))}
          </ol>
        </article>

        <article className="dcn-card" aria-labelledby="glossary-heading">
          <h2 id="glossary-heading">Plain-Language Glossary</h2>
          <dl className="dcn-stack" style={{ gap: '0.5rem', margin: 0 }}>
            {PLAIN_LANGUAGE_GLOSSARY.map((entry) => (
              <div key={entry.term}>
                <dt>
                  <strong>{entry.term}</strong>
                </dt>
                <dd style={{ margin: '0.15rem 0 0', fontSize: '0.88rem' }}>
                  {language === 'hi' ? entry.hi : entry.en}
                </dd>
              </div>
            ))}
          </dl>
        </article>
      </section>

      <section className="dcn-card" aria-labelledby="governance-heading">
        <h2 id="governance-heading">Data Ownership, Update Cadence & Verification</h2>
        <dl className="dcn-meta-list">
          <div>
            <dt>Maintainer</dt>
            <dd>{DATA_GOVERNANCE_META.ownerRole}</dd>
          </div>
          <div>
            <dt>Update Cadence</dt>
            <dd>{DATA_GOVERNANCE_META.updateCadence}</dd>
          </div>
          <div>
            <dt>Verification Policy</dt>
            <dd>{DATA_GOVERNANCE_META.verificationPolicy}</dd>
          </div>
          <div>
            <dt>Local Retention Policy</dt>
            <dd>{DATA_GOVERNANCE_META.retentionPolicy}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

export function DirectoryPanel({
  copy,
  filters,
  onFilterChange,
  onClearFilters,
  pageResult,
  officesById,
  jurisdictionsById,
  sourcesById,
  onStartFollowUpForCentre,
  compactMode,
}) {
  return (
    <div className="dcn-stack" role="tabpanel" id="panel-directory" aria-labelledby="tab-directory">
      <section className="dcn-filter-bar" aria-label="Search and filter centre disclosures">
        <div className="dcn-field">
          <label htmlFor="dcn-search">Search centres, codes, wards, or pathways</label>
          <input
            id="dcn-search"
            className="dcn-input"
            type="search"
            value={filters.query}
            onChange={(e) => onFilterChange('query', e.target.value)}
            placeholder="e.g. Vadgaon, MH-PN, VHSND"
          />
        </div>
        <div className="dcn-field">
          <label htmlFor="dcn-capability">Service capability</label>
          <select
            id="dcn-capability"
            className="dcn-select"
            value={filters.capability}
            onChange={(e) => onFilterChange('capability', e.target.value)}
          >
            <option value="all">All capabilities</option>
            {SERVICE_CAPABILITIES.map((cap) => (
              <option key={cap} value={cap}>
                {copy.capabilityLabels[cap]}
              </option>
            ))}
          </select>
        </div>
        <div className="dcn-field">
          <label htmlFor="dcn-status">Data status</label>
          <select
            id="dcn-status"
            className="dcn-select"
            value={filters.status}
            onChange={(e) => onFilterChange('status', e.target.value)}
          >
            <option value="all">All statuses</option>
            {RECORD_STATUSES.map((st) => (
              <option key={st} value={st}>
                {copy.statusLabels[st]}
              </option>
            ))}
          </select>
        </div>
        <div className="dcn-field">
          <label htmlFor="dcn-completeness">Completeness</label>
          <select
            id="dcn-completeness"
            className="dcn-select"
            value={filters.completeness}
            onChange={(e) => onFilterChange('completeness', e.target.value)}
          >
            <option value="all">All records</option>
            <option value="complete">Complete disclosures only</option>
            <option value="incomplete">Incomplete / missing fields</option>
          </select>
        </div>
        <div className="dcn-field">
          <label htmlFor="dcn-sort">Sort by</label>
          <select
            id="dcn-sort"
            className="dcn-select"
            value={filters.sortBy}
            onChange={(e) => onFilterChange('sortBy', e.target.value)}
          >
            <option value="status_priority">Risk / Warning First</option>
            <option value="name_asc">Name (A–Z)</option>
            <option value="verified_desc">Last Verified (Newest First)</option>
            <option value="verified_asc">Last Verified (Oldest First)</option>
            <option value="completeness_desc">Most Complete First</option>
          </select>
        </div>
        <div className="dcn-field">
          <label htmlFor="dcn-pagesize">Items per page</label>
          <select
            id="dcn-pagesize"
            className="dcn-select"
            value={String(filters.pageSize)}
            onChange={(e) => onFilterChange('pageSize', Number(e.target.value))}
          >
            <option value="3">3</option>
            <option value="5">5</option>
            <option value="10">10</option>
          </select>
        </div>
      </section>

      {pageResult.totalItems === 0 ? (
        <EmptyState
          title="No matching centre disclosures found"
          message="No records matched your search text, facets, and active jurisdiction boundary."
          provenanceNote="Missing or unlisted centres are never fabricated or pulled from a different municipal/rural authority."
          actionLabel="Clear search & facets"
          onAction={onClearFilters}
        />
      ) : (
        <>
          <p role="status" aria-live="polite">
            Showing {pageResult.startIndex + 1}–{pageResult.endIndex} of {pageResult.totalItems}{' '}
            disclosure(s). Missing dates sort last.
          </p>

          <div className="dcn-stack">
            {pageResult.items.map((rec) => {
              const jur = jurisdictionsById.get(rec.jurisdictionId);
              const off = officesById.get(rec.officeId);
              return (
                <article className="dcn-card" key={rec.id}>
                  <div className="dcn-badges">
                    <span className={`dcn-badge dcn-badge--${rec.effectiveStatus}`}>
                      {copy.statusLabels[rec.effectiveStatus]}
                    </span>
                    <span className={`dcn-badge dcn-badge--${rec.dataKind}`}>
                      {copy.dataKindLabels[rec.dataKind]}
                    </span>
                    {rec.isIncomplete && (
                      <span className="dcn-badge dcn-badge--partial">Incomplete disclosure</span>
                    )}
                  </div>
                  <h3>
                    {rec.name} ({rec.code})
                  </h3>
                  <p>
                    <strong>Authority:</strong> {jur?.authorityName || rec.authorityId} ·{' '}
                    <strong>Area:</strong> {rec.areaLabel}
                  </p>

                  <dl className="dcn-meta-list">
                    <div>
                      <dt>Growth-Monitoring Schedule</dt>
                      <dd>{rec.growthMonitoringSchedule || copy.unavailableLabel}</dd>
                    </div>
                    <div>
                      <dt>Referral Facility (PHC / NRC)</dt>
                      <dd>{rec.referralFacility || copy.unavailableLabel}</dd>
                    </div>
                    <div>
                      <dt>Responsible Office</dt>
                      <dd>{off?.roleTitle || copy.unavailableLabel}</dd>
                    </div>
                    <div>
                      <dt>Office Hours / Desk Phone</dt>
                      <dd>
                        {off?.officeHours || copy.unavailableLabel} · Phone:{' '}
                        {off?.contactPhone || copy.unavailableLabel}
                      </dd>
                    </div>
                    <div>
                      <dt>Published / Last Verified</dt>
                      <dd>
                        {rec.publicationDate} / {rec.lastVerifiedAt || copy.unavailableLabel}
                        {rec.freshness?.ageDays !== null && rec.freshness?.ageDays !== undefined
                          ? ` (${rec.freshness.ageDays} days ago)`
                          : ''}
                      </dd>
                    </div>
                    <div>
                      <dt>Cluster Coverage Metrics</dt>
                      <dd>
                        Sanctioned:{' '}
                        {rec.coverageMetrics?.sanctionedCentresInCluster ?? copy.unavailableLabel}{' '}
                        · Posted schedule:{' '}
                        {rec.coverageMetrics?.centresWithPostedSchedule ?? copy.unavailableLabel}{' '}
                        · Referral units:{' '}
                        {rec.coverageMetrics?.linkedReferralUnits ?? copy.unavailableLabel}
                      </dd>
                    </div>
                  </dl>

                  {rec.isIncomplete && rec.missingFieldLabels.length > 0 && (
                    <div className="dcn-banner dcn-banner--warning">
                      <strong>Missing public fields (not estimated):</strong>{' '}
                      {rec.missingFieldLabels.join(', ')}. Confirm directly with the responsible
                      office.
                    </div>
                  )}

                  {rec.conflictDetails && (
                    <div className="dcn-banner dcn-banner--emergency">
                      <strong>Conflicting Source Warning:</strong> {rec.conflictDetails.summary}
                      <div className="dcn-conflict-grid">
                        <div>
                          <strong>{rec.conflictDetails.sourceALabel}</strong>
                          <p>{rec.conflictDetails.sourceAValue}</p>
                        </div>
                        <div>
                          <strong>{rec.conflictDetails.sourceBLabel}</strong>
                          <p>{rec.conflictDetails.sourceBValue}</p>
                        </div>
                      </div>
                      <p>
                        <strong>Recommended action:</strong> {rec.conflictDetails.recommendedAction}
                      </p>
                    </div>
                  )}

                  {!compactMode && <p>{rec.notes}</p>}

                  <div className="dcn-badges">
                    {(rec.capabilities || []).map((cap) => (
                      <span className="dcn-badge dcn-badge--unverified" key={cap}>
                        {copy.capabilityLabels[cap]}
                      </span>
                    ))}
                  </div>

                  <p style={{ fontSize: '0.84rem' }}>
                    <strong>Sources:</strong>{' '}
                    {(rec.sourceIds || []).map((sid, idx) => {
                      const src = sourcesById.get(sid);
                      return (
                        <span key={sid}>
                          {idx > 0 ? ' · ' : ''}
                          {src ? (
                            <SafeExternalSourceLink
                              url={src.sourceUrl}
                              label={`${src.documentCode} (${src.status})`}
                            />
                          ) : (
                            sid
                          )}
                        </span>
                      );
                    })}
                  </p>

                  <div className="dcn-row-actions">
                    <button
                      type="button"
                      className="dcn-btn dcn-btn--primary"
                      onClick={() => onStartFollowUpForCentre(rec)}
                    >
                      Prepare follow-up brief for this centre
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <nav className="dcn-pagination" aria-label="Centre index pagination">
            <button
              type="button"
              className="dcn-btn"
              disabled={pageResult.currentPage <= 1}
              onClick={() => onFilterChange('page', pageResult.currentPage - 1)}
            >
              Previous page
            </button>
            <span>
              Page {pageResult.currentPage} of {pageResult.totalPages}
            </span>
            <button
              type="button"
              className="dcn-btn"
              disabled={pageResult.currentPage >= pageResult.totalPages}
              onClick={() => onFilterChange('page', pageResult.currentPage + 1)}
            >
              Next page
            </button>
          </nav>
        </>
      )}
    </div>
  );
}

export function WorkflowPanel({
  copy,
  draft,
  validation,
  redactionAlerts = [],
  hierarchy,
  boundaryCentres,
  selectedCentre,
  selectedJurisdiction,
  selectedOffice,
  storageConsent,
  storageMode,
  brief,
  onUpdateDraft,
  onToggleConsent,
  onFinalizeBrief,
  onPrint,
  onDownloadBriefJson,
  onResetDraft,
}) {
  const step = draft.step;
  const completedPct = Math.round(((step - 1) / (WORKFLOW_STEPS.length - 1)) * 100);
  const availableDistricts = hierarchy.districts.filter(
    (d) => d.stateCode === draft.stateCode,
  );
  const availableBodies = hierarchy.localBodies.filter(
    (b) => b.districtId === draft.districtId,
  );

  const toggleChecklist = (id) => {
    const exists = draft.checkedChecklistIds.includes(id);
    const next = exists
      ? draft.checkedChecklistIds.filter((c) => c !== id)
      : [...draft.checkedChecklistIds, id];
    onUpdateDraft({ checkedChecklistIds: next });
  };

  const activeSensitiveIssues =
    validation.sensitiveIssues.length > 0 ? validation.sensitiveIssues : redactionAlerts;

  return (
    <div className="dcn-stack" role="tabpanel" id="panel-workflow" aria-labelledby="tab-workflow">
      <section className="dcn-card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <div>
            <h2>5-Step Referral Follow-Up Preparation Wizard</h2>
            <p>
              Progress: Step {step} of {WORKFLOW_STEPS.length} ({completedPct}% along workflow) ·
              Storage mode:{' '}
              <strong>
                {storageMode === 'local_consent'
                  ? 'Local browser draft (consent active)'
                  : storageMode === 'memory_fallback'
                    ? 'Memory fallback (storage unavailable)'
                    : 'Session-only (nothing saved to browser storage)'}
              </strong>
            </p>
          </div>
          <label className="dcn-checkbox-row">
            <input
              type="checkbox"
              checked={storageConsent}
              onChange={onToggleConsent}
            />
            <span>Save non-identifying draft on this device (optional)</span>
          </label>
        </div>

        <nav aria-label="Follow-up wizard steps">
          <ol className="dcn-stepper">
            {WORKFLOW_STEPS.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className={`dcn-step-btn${step === s.id ? ' dcn-step-btn--active' : step > s.id ? ' dcn-step-btn--done' : ''}`}
                  aria-current={step === s.id ? 'step' : undefined}
                  onClick={() => onUpdateDraft({ step: s.id })}
                >
                  {s.id}. {s.label}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        {step === 1 && (
          <div className="dcn-stack">
            <div className="dcn-grid">
              <div className="dcn-field">
                <label htmlFor="wf-state">State</label>
                <select
                  id="wf-state"
                  className="dcn-select"
                  value={draft.stateCode}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    const firstDist = hierarchy.districts.find((d) => d.stateCode === nextState);
                    const firstBody = hierarchy.localBodies.find(
                      (b) => b.districtId === firstDist?.id,
                    );
                    onUpdateDraft({
                      stateCode: nextState,
                      districtId: firstDist?.id || '',
                      localBodyId: firstBody?.localBodyId || '',
                      centreId: '',
                    });
                  }}
                >
                  {hierarchy.states.map((st) => (
                    <option key={st.code} value={st.code}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dcn-field">
                <label htmlFor="wf-district">District</label>
                <select
                  id="wf-district"
                  className="dcn-select"
                  value={draft.districtId}
                  onChange={(e) => {
                    const nextDist = e.target.value;
                    const firstBody = hierarchy.localBodies.find(
                      (b) => b.districtId === nextDist,
                    );
                    onUpdateDraft({
                      districtId: nextDist,
                      localBodyId: firstBody?.localBodyId || '',
                      centreId: '',
                    });
                  }}
                >
                  {availableDistricts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dcn-field">
                <label htmlFor="wf-body">Municipality / Rural Block (Authority Boundary)</label>
                <select
                  id="wf-body"
                  className="dcn-select"
                  value={draft.localBodyId}
                  onChange={(e) => onUpdateDraft({ localBodyId: e.target.value, centreId: '' })}
                >
                  {availableBodies.map((b) => (
                    <option key={b.localBodyId} value={b.localBodyId}>
                      {b.localBodyName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dcn-field">
                <label htmlFor="wf-purpose">Purpose of follow-up</label>
                <select
                  id="wf-purpose"
                  className="dcn-select"
                  value={draft.purpose}
                  onChange={(e) => onUpdateDraft({ purpose: e.target.value })}
                >
                  {FOLLOW_UP_PURPOSES.map((p) => (
                    <option key={p} value={p}>
                      {copy.purposeLabels[p]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="dcn-checkbox-row">
              <input
                type="checkbox"
                checked={draft.urgentRedFlag}
                onChange={(e) => onUpdateDraft({ urgentRedFlag: e.target.checked })}
              />
              <span>
                Urgent warning signs are present (severe illness, lethargy, breathing difficulty, or
                refusal to feed)
              </span>
            </label>

            {draft.urgentRedFlag && (
              <div className="dcn-banner dcn-banner--emergency" role="alert">
                <strong>Seek immediate medical care now:</strong> Call <strong>108</strong>{' '}
                (ambulance) or <strong>112</strong>, or go directly to the nearest PHC/CHC/NRC. Do
                not wait for a routine Anganwadi monitoring session.
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="dcn-stack">
            <p>
              Only centres belonging to{' '}
              <strong>{selectedJurisdiction?.authorityName || 'the selected authority'}</strong> are
              listed here.
            </p>
            <div className="dcn-field">
              <label htmlFor="wf-centre">Choose centre disclosure</label>
              <select
                id="wf-centre"
                className="dcn-select"
                value={draft.centreUnlisted ? '' : draft.centreId}
                disabled={draft.centreUnlisted}
                onChange={(e) => onUpdateDraft({ centreId: e.target.value, centreUnlisted: false })}
              >
                <option value="">-- Select a centre --</option>
                {boundaryCentres.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} [{copy.statusLabels[c.effectiveStatus]}]
                  </option>
                ))}
              </select>
            </div>
            <label className="dcn-checkbox-row">
              <input
                type="checkbox"
                checked={draft.centreUnlisted}
                onChange={(e) =>
                  onUpdateDraft({ centreUnlisted: e.target.checked, centreId: '' })
                }
              />
              <span>My centre is unlisted or unavailable in the public disclosure index</span>
            </label>
            {selectedCentre && (
              <div className="dcn-banner dcn-banner--boundary">
                <strong>Selected centre status: {copy.statusLabels[selectedCentre.effectiveStatus]}</strong>
                <p>
                  Schedule: {selectedCentre.growthMonitoringSchedule || copy.unavailableLabel} ·
                  Referral unit: {selectedCentre.referralFacility || copy.unavailableLabel}
                </p>
                <p>
                  Responsible office: {selectedOffice?.roleTitle || copy.unavailableLabel}
                </p>
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="dcn-stack">
            <h3>Preparation Checklist</h3>
            <ul className="dcn-checklist">
              {FOLLOW_UP_CHECKLIST_ITEMS.map((item) => (
                <li key={item.id}>
                  <label className="dcn-checkbox-row">
                    <input
                      type="checkbox"
                      checked={draft.checkedChecklistIds.includes(item.id)}
                      onChange={() => toggleChecklist(item.id)}
                    />
                    <span>{item.label}</span>
                  </label>
                </li>
              ))}
            </ul>

            <div className="dcn-field">
              <label htmlFor="wf-notes">
                Optional non-identifying centre or process notes (DO NOT enter child names, DOB,
                Aadhaar, phone, Poshan ID, weight/MUAC, or home address)
              </label>
              <textarea
                id="wf-notes"
                className="dcn-textarea"
                value={draft.notes}
                onChange={(e) => onUpdateDraft({ notes: e.target.value })}
                aria-invalid={activeSensitiveIssues.length > 0}
                aria-describedby="wf-notes-help"
                placeholder="Example: Centre notice board did not list this month's VHSND date."
              />
              <span id="wf-notes-help" style={{ fontSize: '0.82rem' }}>
                Privacy scanner runs locally and never echoes blocked sensitive text back.
              </span>
              {activeSensitiveIssues.length > 0 && (
                <div className="dcn-banner dcn-banner--emergency" role="alert">
                  <strong>Privacy shield blocked sensitive content:</strong>{' '}
                  {activeSensitiveIssues.map((i) => i.label).join('; ')}. Sensitive details are
                  automatically redacted and never stored.
                </div>
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="dcn-stack">
            <h3>Validate & Review Before Generating Brief</h3>
            <dl className="dcn-meta-list">
              <div>
                <dt>Authority Boundary</dt>
                <dd>{selectedJurisdiction?.authorityName || copy.unavailableLabel}</dd>
              </div>
              <div>
                <dt>Purpose</dt>
                <dd>{copy.purposeLabels[draft.purpose]}</dd>
              </div>
              <div>
                <dt>Centre</dt>
                <dd>
                  {draft.centreUnlisted
                    ? 'Centre unlisted / awaiting verification'
                    : selectedCentre?.name || 'Not selected yet'}
                </dd>
              </div>
              <div>
                <dt>Checklist Completed</dt>
                <dd>
                  {draft.checkedChecklistIds.length} / {FOLLOW_UP_CHECKLIST_ITEMS.length}
                </dd>
              </div>
            </dl>

            <label className="dcn-checkbox-row">
              <input
                type="checkbox"
                checked={draft.boundaryAcknowledged}
                onChange={(e) => onUpdateDraft({ boundaryAcknowledged: e.target.checked })}
              />
              <span>
                I understand this brief is a local preparation guide only and is NOT an official
                government application, diagnosis, or live status record.
              </span>
            </label>

            {validation.errors.length > 0 && (
              <div className="dcn-banner dcn-banner--emergency" role="alert">
                <strong>Please resolve before generating brief:</strong>
                <ul className="dcn-error-list">
                  {validation.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
            {validation.warnings.length > 0 && (
              <div className="dcn-banner dcn-banner--warning" role="status">
                <strong>Advisory notices:</strong>
                <ul className="dcn-error-list" style={{ color: 'inherit' }}>
                  {validation.warnings.map((warn) => (
                    <li key={warn}>{warn}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {step === 5 && (
          <div className="dcn-stack">
            <div className="dcn-banner dcn-banner--boundary">
              <h3>Printable Citizen Referral Follow-Up Brief</h3>
              <p>{brief.notice}</p>
            </div>
            <dl className="dcn-meta-list">
              <div>
                <dt>Generated Timestamp</dt>
                <dd>{brief.generatedAt}</dd>
              </div>
              <div>
                <dt>Authority</dt>
                <dd>{brief.jurisdiction.authorityName}</dd>
              </div>
              <div>
                <dt>Centre</dt>
                <dd>
                  {brief.centre.name} ({brief.centre.code})
                </dd>
              </div>
              <div>
                <dt>Status / Last Verified</dt>
                <dd>
                  {brief.centre.status} · {brief.centre.lastVerifiedAt}
                </dd>
              </div>
              <div>
                <dt>Schedule</dt>
                <dd>{brief.centre.growthMonitoringSchedule}</dd>
              </div>
              <div>
                <dt>Referral Facility</dt>
                <dd>{brief.centre.referralFacility}</dd>
              </div>
            </dl>
            <p>
              <strong>Sanitized Notes:</strong> {brief.notesRedacted || 'None added.'}
            </p>
            <p>
              <strong>Checklist completed ({brief.checklistCompleted.length}):</strong>{' '}
              {brief.checklistCompleted.join(' | ') || 'None'}
            </p>
            <p>
              <strong>Sources cited:</strong>{' '}
              {brief.sources.map((s) => `${s.documentCode} (${s.status})`).join(', ') ||
                'Official national guidance only'}
            </p>
            <div className="dcn-row-actions">
              <button type="button" className="dcn-btn dcn-btn--primary" onClick={onPrint}>
                {copy.printButton}
              </button>
              <button type="button" className="dcn-btn" onClick={onDownloadBriefJson}>
                Download Brief JSON
              </button>
            </div>
          </div>
        )}

        <div className="dcn-row-actions">
          <button
            type="button"
            className="dcn-btn"
            disabled={step <= 1}
            onClick={() => onUpdateDraft({ step: step - 1 })}
          >
            Previous step
          </button>
          {step < 4 && (
            <button
              type="button"
              className="dcn-btn dcn-btn--primary"
              onClick={() => onUpdateDraft({ step: step + 1 })}
            >
              Next step
            </button>
          )}
          {step === 4 && (
            <button
              type="button"
              className="dcn-btn dcn-btn--primary"
              disabled={!validation.valid}
              onClick={onFinalizeBrief}
            >
              Generate Citizen Brief
            </button>
          )}
          <button type="button" className="dcn-btn dcn-btn--danger" onClick={onResetDraft}>
            Reset draft
          </button>
        </div>
      </section>
    </div>
  );
}
