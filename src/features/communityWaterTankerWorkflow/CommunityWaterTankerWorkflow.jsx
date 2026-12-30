import { useEffect, useMemo, useState } from 'react';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  CATALOG_REFERENCE_NOW,
  INITIAL_TANKER_SCHEDULES,
  ISSUE_CATEGORIES,
  WATER_SOURCES,
} from './catalog.js';
import {
  detectScheduleConflicts,
  evaluateScheduleFreshness,
  filterSchedules,
  getTrackingStatus,
  groupSchedulesByLocality,
  loadLocalComplaints,
  lookupComplaintByReference,
  routeWaterQualityComplaint,
  saveLocalComplaints,
  submitComplaintReport,
  transitionComplaintStatus,
} from './model.js';
import './workspace.css';

const TABS = [
  { id: 'schedules', label: '1. Published Schedules' },
  { id: 'missed', label: '2. Report Missed Delivery' },
  { id: 'quality', label: '3. Route Water-Quality Complaint' },
  { id: 'tracker', label: '4. Complaint Reference Tracker' },
];

function badgeClassForFreshness(status) {
  if (status === 'current') return 'cwt-badge cwt-badge--ok';
  if (status === 'cancelled' || status === 'suspended') return 'cwt-badge cwt-badge--danger';
  return 'cwt-badge cwt-badge--warn';
}

function formatTimestamp(ts) {
  return ts ? ts : 'Not published / unknown';
}

export default function CommunityWaterTankerWorkflow({
  initialSchedules = INITIAL_TANKER_SCHEDULES,
  referenceNow = CATALOG_REFERENCE_NOW,
  disablePersistence = false,
  initialTab = 'schedules',
}) {
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'schedules',
  );
  const [schedules] = useState(initialSchedules);
  const [filters, setFilters] = useState({
    localityType: 'all',
    state: 'All',
    status: 'all',
    search: '',
  });
  const [reports, setReports] = useState(() =>
    disablePersistence ? [] : loadLocalComplaints(),
  );

  useEffect(() => {
    if (!disablePersistence) {
      saveLocalComplaints(undefined, reports);
    }
  }, [reports, disablePersistence]);

  const states = useMemo(
    () => ['All', ...new Set(schedules.map((s) => s.state))].sort((a, b) => a.localeCompare(b, 'en')),
    [schedules],
  );
  const filteredSchedules = useMemo(
    () => filterSchedules(schedules, filters),
    [schedules, filters],
  );
  const groupedLocalities = useMemo(
    () => groupSchedulesByLocality(filteredSchedules),
    [filteredSchedules],
  );
  const scheduleConflicts = useMemo(
    () => detectScheduleConflicts(schedules),
    [schedules],
  );

  // Missed delivery form state
  const todayIso = String(referenceNow).slice(0, 10);
  const [missedScheduleId, setMissedScheduleId] = useState(schedules[0]?.id || '');
  const [missedDate, setMissedDate] = useState(todayIso);
  const [missedSummary, setMissedSummary] = useState('');
  const [missedFeedback, setMissedFeedback] = useState(null);

  // Water-quality complaint router state
  const [qualityLocalityType, setQualityLocalityType] = useState('ward');
  const [qualityLocalityCode, setQualityLocalityCode] = useState('Ward 78');
  const [qualityCategory, setQualityCategory] = useState('turbidity_colour');
  const [qualitySeverity, setQualitySeverity] = useState('standard');
  const [qualitySource, setQualitySource] = useState('municipal_tanker');
  const [qualityDate, setQualityDate] = useState(todayIso);
  const [qualitySummary, setQualitySummary] = useState('');
  const [qualityFeedback, setQualityFeedback] = useState(null);

  // Reference tracker state
  const [lookupInput, setLookupInput] = useState('');
  const [trackerMessage, setTrackerMessage] = useState('');
  const [statusNote, setStatusNote] = useState('');

  const routingResult = useMemo(
    () =>
      routeWaterQualityComplaint({
        localityType: qualityLocalityType,
        issueCategory: qualityCategory,
        severity: qualitySeverity,
        waterSource: qualitySource,
      }),
    [qualityLocalityType, qualityCategory, qualitySeverity, qualitySource],
  );

  const selectedMissedSchedule = useMemo(
    () => schedules.find((s) => s.id === missedScheduleId) || schedules[0] || null,
    [schedules, missedScheduleId],
  );

  const matchedReference = useMemo(
    () => (lookupInput.trim() ? lookupComplaintByReference(reports, lookupInput) : null),
    [reports, lookupInput],
  );

  function handleMissedSubmit(event) {
    event.preventDefault();
    if (!selectedMissedSchedule) return;
    const outcome = submitComplaintReport(
      reports,
      {
        kind: 'missed_delivery',
        localityType: selectedMissedSchedule.localityType,
        localityCode: selectedMissedSchedule.localityCode,
        localityName: selectedMissedSchedule.localityName,
        scheduleId: selectedMissedSchedule.id,
        scheduleWindow: selectedMissedSchedule.scheduleWindow,
        authorityName: selectedMissedSchedule.authorityName,
        authorityUrl: selectedMissedSchedule.sourceUrl,
        incidentDate: missedDate,
        summary: missedSummary,
      },
      { now: referenceNow },
    );
    setMissedFeedback(outcome);
    if (outcome.ok) {
      setReports(outcome.reports);
      setMissedSummary('');
      setLookupInput(outcome.record.referenceId);
    }
  }

  function handleQualitySubmit(event) {
    event.preventDefault();
    const outcome = submitComplaintReport(
      reports,
      {
        kind: 'water_quality',
        localityType: qualityLocalityType,
        localityCode: qualityLocalityCode,
        localityName: qualityLocalityCode,
        issueCategory: qualityCategory,
        severity: qualitySeverity,
        waterSource: qualitySource,
        incidentDate: qualityDate,
        summary: qualitySummary,
      },
      { now: referenceNow },
    );
    setQualityFeedback(outcome);
    if (outcome.ok) {
      setReports(outcome.reports);
      setQualitySummary('');
      setLookupInput(outcome.record.referenceId);
    }
  }

  function handleStatusUpdate(referenceId, nextStatus) {
    const res = transitionComplaintStatus(reports, referenceId, nextStatus, statusNote, referenceNow);
    setTrackerMessage(res.message);
    if (res.ok) {
      setReports(res.reports);
      setStatusNote('');
    }
  }

  function jumpToMissedReport(schedule) {
    setMissedScheduleId(schedule.id);
    setMissedFeedback(null);
    setActiveTab('missed');
  }

  return (
    <main className="cwt">
      <header className="cwt-hero">
        <p className="cwt-eyebrow">Community Water Supply Workflow</p>
        <h1>Water Supply Tanker Schedule &amp; Quality Complaint System</h1>
        <p className="cwt-muted">
          Find officially published tanker timetables grouped by ward or village, check source
          timestamps and revisions, log missed deliveries with duplicate checks, and route
          water-quality complaints to the right authority.
        </p>

        <div role="note" className="cwt-banner">
          <strong>Scheduled supply vs real-time vehicle tracking:</strong> This workspace displays{' '}
          <em>officially published schedules only</em>. It does <strong>not</strong> provide live
          GPS vehicle tracking, live dispatch confirmation, or estimated arrival times unless an
          official, verified HTTPS telemetry feed is connected. Seeded entries are illustrative
          source-linked sample schedules — verify active trips on the linked government portal.
        </div>

        <div role="tablist" aria-label="Tanker schedule and complaint sections" className="cwt-tabs">
          {TABS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`cwt-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`cwt-panel-${tab.id}`}
                className={selected ? '' : 'cwt-secondary'}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {activeTab === 'schedules' && (
        <section id="cwt-panel-schedules" role="tabpanel" aria-labelledby="cwt-tab-schedules">
          <h2>Published Tanker Schedules by Ward or Village</h2>
          <p className="cwt-muted">
            Every card displays its source publication and verification timestamps, revision
            history, and explicit tracking boundary.
          </p>

          {scheduleConflicts.length > 0 && (
            <div role="alert" className="cwt-banner cwt-banner--danger">
              <strong>Conflicting schedules detected:</strong>{' '}
              {scheduleConflicts.map((c) => `${c.locality} (${c.scheduleIds.join(', ')})`).join('; ')}
            </div>
          )}

          <div className="cwt-filters">
            <label>
              Group / Locality type
              <select
                value={filters.localityType}
                onChange={(e) => setFilters((prev) => ({ ...prev, localityType: e.target.value }))}
              >
                <option value="all">All wards &amp; villages</option>
                <option value="ward">Wards only (urban)</option>
                <option value="village">Villages / Gram Panchayats only</option>
              </select>
            </label>
            <label>
              State / UT
              <select
                value={filters.state}
                onChange={(e) => setFilters((prev) => ({ ...prev, state: e.target.value }))}
              >
                {states.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Schedule status
              <select
                value={filters.status}
                onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
              >
                <option value="all">All statuses</option>
                <option value="scheduled">Scheduled</option>
                <option value="rescheduled">Rescheduled</option>
                <option value="cancelled">Cancelled</option>
                <option value="suspended">Suspended</option>
              </select>
            </label>
            <label>
              Search ward, village, depot, or authority
              <input
                type="search"
                placeholder="e.g. Karol Bagh, Bellandur, Dholi"
                value={filters.search}
                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
              />
            </label>
          </div>

          {groupedLocalities.length === 0 ? (
            <p role="status">No published schedules match your filters.</p>
          ) : (
            groupedLocalities.map((group) => (
              <div key={group.key} className="cwt-group">
                <div className="cwt-group-header">
                  <h3>
                    {group.localityType === 'village' ? 'Village' : 'Ward'}: {group.localityCode} —{' '}
                    {group.localityName}
                  </h3>
                  <span className="cwt-badge">
                    {group.district}, {group.state} ({group.schedules.length})
                  </span>
                </div>

                <div className="cwt-grid">
                  {group.schedules.map((schedule) => {
                    const freshness = evaluateScheduleFreshness(schedule, referenceNow);
                    const tracking = getTrackingStatus(schedule, referenceNow);
                    const safeUrl = safeHttpUrl(schedule.sourceUrl);
                    return (
                      <article key={schedule.id} className="cwt-card">
                        <header>
                          <div>
                            <strong>{schedule.scheduleWindow}</strong>
                            <div className="cwt-muted">
                              {Array.isArray(schedule.days) ? schedule.days.join(', ') : 'Days not listed'} ·{' '}
                              {schedule.capacityLitres ? `${schedule.capacityLitres} L` : 'Capacity unknown'}
                            </div>
                          </div>
                          <span className="cwt-badge">v{schedule.version || 1}</span>
                        </header>

                        <div className="cwt-badges">
                          <span className={badgeClassForFreshness(freshness.status)}>
                            {freshness.label}
                          </span>
                          <span className="cwt-badge cwt-badge--scheduled">{tracking.label}</span>
                          {schedule.isIllustrativeSample && (
                            <span className="cwt-badge">Sample schedule</span>
                          )}
                        </div>

                        <p>
                          <strong>Authority:</strong> {schedule.authorityName}
                        </p>
                        <p>
                          <strong>Filling point:</strong> {schedule.fillingPoint}
                        </p>
                        <p>
                          <strong>Supply mode:</strong> {schedule.supplyMode} ·{' '}
                          <strong>Status:</strong> {schedule.status}
                        </p>
                        <p className="cwt-muted">
                          <strong>Published:</strong> {formatTimestamp(schedule.sourcePublishedAt)}
                          <br />
                          <strong>Last checked:</strong> {formatTimestamp(schedule.sourceCheckedAt)}
                        </p>
                        <p className="cwt-muted">{tracking.detail}</p>

                        {safeUrl && (
                          <p>
                            <a href={safeUrl} target="_blank" rel="noreferrer">
                              Verify on official portal: {schedule.sourceTitle}
                            </a>
                          </p>
                        )}

                        {Array.isArray(schedule.changeHistory) && schedule.changeHistory.length > 0 && (
                          <details>
                            <summary>Revision history ({schedule.changeHistory.length})</summary>
                            <ul className="cwt-history">
                              {schedule.changeHistory.map((entry) => (
                                <li key={`${schedule.id}-v${entry.version}`}>
                                  v{entry.version} ({entry.changedAt}): {entry.summary}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}

                        <div className="cwt-actions">
                          <button type="button" onClick={() => jumpToMissedReport(schedule)}>
                            Log missed delivery
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {activeTab === 'missed' && (
        <section id="cwt-panel-missed" role="tabpanel" aria-labelledby="cwt-tab-missed">
          <h2>Report a Missed Scheduled Tanker Delivery</h2>
          <p className="cwt-muted">
            Reports logged here stay local in your browser and generate a reference ID for follow-up.
            They are never submitted to a government portal automatically. Never enter passwords,
            OTPs, Aadhaar, PAN, phone numbers, or exact house numbers.
          </p>

          <form onSubmit={handleMissedSubmit} className="cwt-form-grid">
            <label className="cwt-wide">
              Published schedule slot
              <select
                value={missedScheduleId}
                onChange={(e) => setMissedScheduleId(e.target.value)}
              >
                {schedules.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.localityCode} — {s.localityName} ({s.scheduleWindow}, {s.days.join('/')})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Incident date
              <input
                type="date"
                value={missedDate}
                max={todayIso}
                onChange={(e) => setMissedDate(e.target.value)}
                required
              />
            </label>

            <label className="cwt-wide">
              Factual observation (min 10 chars, no personal contact details)
              <textarea
                placeholder="e.g. Scheduled morning tanker did not arrive at the common standpost during the published window."
                value={missedSummary}
                onChange={(e) => setMissedSummary(e.target.value)}
                required
              />
            </label>

            <div className="cwt-wide cwt-actions">
              <button type="submit">Log missed delivery locally</button>
            </div>
          </form>

          {missedFeedback && (
            <div
              role={missedFeedback.ok ? 'status' : 'alert'}
              className={
                missedFeedback.ok
                  ? 'cwt-banner'
                  : 'cwt-banner cwt-banner--danger'
              }
            >
              {missedFeedback.ok ? (
                <p>
                  <strong>{missedFeedback.message}</strong> Reference:{' '}
                  <span className="cwt-ref-code">{missedFeedback.record.referenceId}</span>
                </p>
              ) : missedFeedback.duplicate ? (
                <p>
                  <strong>Duplicate blocked:</strong> {missedFeedback.message}
                </p>
              ) : (
                <ul>
                  {missedFeedback.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}

      {activeTab === 'quality' && (
        <section id="cwt-panel-quality" role="tabpanel" aria-labelledby="cwt-tab-quality">
          <h2>Route a Water-Quality Complaint</h2>
          <p className="cwt-muted">
            Identify the correct official authority before filing a formal complaint. Routing is
            informational and does not replace official laboratory testing or medical advice.
          </p>

          <div className="cwt-form-grid">
            <label>
              Locality type
              <select
                value={qualityLocalityType}
                onChange={(e) => setQualityLocalityType(e.target.value)}
              >
                <option value="ward">Urban ward</option>
                <option value="village">Rural village / Gram Panchayat</option>
              </select>
            </label>
            <label>
              Ward or village code / name
              <input
                type="text"
                value={qualityLocalityCode}
                onChange={(e) => setQualityLocalityCode(e.target.value)}
              />
            </label>
            <label>
              Observed issue
              <select
                value={qualityCategory}
                onChange={(e) => setQualityCategory(e.target.value)}
              >
                {ISSUE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Severity
              <select
                value={qualitySeverity}
                onChange={(e) => setQualitySeverity(e.target.value)}
              >
                <option value="standard">Standard</option>
                <option value="urgent">Urgent (potential health/contamination risk)</option>
              </select>
            </label>
            <label>
              Water tanker source
              <select value={qualitySource} onChange={(e) => setQualitySource(e.target.value)}>
                {WATER_SOURCES.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <article className="cwt-card" aria-label="Recommended complaint routing">
            <header>
              <h3>Recommended Authority: {routingResult.primary.name}</h3>
              <span
                className={
                  routingResult.urgency === 'urgent'
                    ? 'cwt-badge cwt-badge--danger'
                    : 'cwt-badge cwt-badge--ok'
                }
              >
                {routingResult.urgency === 'urgent' ? 'Urgent routing' : 'Standard routing'}
              </span>
            </header>
            <p>{routingResult.rationale}</p>
            <p>
              <strong>Primary portal:</strong>{' '}
              <a
                href={safeHttpUrl(routingResult.primary.grievanceUrl)}
                target="_blank"
                rel="noreferrer"
              >
                {routingResult.primary.grievanceUrl}
              </a>
            </p>
            <p>
              <strong>Helpline:</strong> {routingResult.primary.helpline}
            </p>
            <p>
              <strong>Escalation authority:</strong> {routingResult.escalation.name} (
              <a
                href={safeHttpUrl(routingResult.escalation.grievanceUrl)}
                target="_blank"
                rel="noreferrer"
              >
                official portal
              </a>
              )
            </p>
            <p className="cwt-muted">
              <strong>Source checked:</strong> {routingResult.primary.sourceCheckedAt} ·{' '}
              {routingResult.bisReference}
            </p>
            <p className="cwt-muted">{routingResult.externalFilingNotice}</p>
          </article>

          <h3>Save a Local Water-Quality Reference</h3>
          <form onSubmit={handleQualitySubmit} className="cwt-form-grid">
            <label>
              Observation date
              <input
                type="date"
                value={qualityDate}
                max={todayIso}
                onChange={(e) => setQualityDate(e.target.value)}
                required
              />
            </label>
            <label className="cwt-wide">
              Factual note (no personal identifiers, addresses, or phone numbers)
              <textarea
                placeholder="e.g. Water supplied in the morning tanker appeared muddy with strong chlorine/earth odour."
                value={qualitySummary}
                onChange={(e) => setQualitySummary(e.target.value)}
                required
              />
            </label>
            <div className="cwt-wide cwt-actions">
              <button type="submit">Log water-quality reference locally</button>
            </div>
          </form>

          {qualityFeedback && (
            <div
              role={qualityFeedback.ok ? 'status' : 'alert'}
              className={
                qualityFeedback.ok ? 'cwt-banner' : 'cwt-banner cwt-banner--danger'
              }
            >
              {qualityFeedback.ok ? (
                <p>
                  <strong>{qualityFeedback.message}</strong> Reference:{' '}
                  <span className="cwt-ref-code">{qualityFeedback.record.referenceId}</span>
                </p>
              ) : qualityFeedback.duplicate ? (
                <p>
                  <strong>Duplicate blocked:</strong> {qualityFeedback.message}
                </p>
              ) : (
                <ul>
                  {qualityFeedback.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}

      {activeTab === 'tracker' && (
        <section id="cwt-panel-tracker" role="tabpanel" aria-labelledby="cwt-tab-tracker">
          <h2>Local Complaint Reference Tracker</h2>
          <p className="cwt-muted">
            Look up locally logged references and track follow-up notes. Entries live only in this
            browser unless you clear storage.
          </p>

          <div className="cwt-form-grid">
            <label>
              Search by reference ID
              <input
                type="search"
                placeholder="e.g. CWT-20261230-XXXXXX"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
              />
            </label>
            <label>
              Follow-up note (optional, applied when updating status)
              <input
                type="text"
                placeholder="e.g. Submitted externally on official portal"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
              />
            </label>
          </div>

          {trackerMessage && (
            <p role="status" className="cwt-banner">
              {trackerMessage}
            </p>
          )}

          {lookupInput.trim() && !matchedReference && (
            <p role="status">No local complaint found for reference {lookupInput.trim()}.</p>
          )}

          {reports.length === 0 ? (
            <p className="cwt-muted">No missed-delivery or water-quality references logged yet.</p>
          ) : (
            <div className="cwt-grid">
              {(matchedReference ? [matchedReference] : reports).map((report) => (
                <article key={report.referenceId} className="cwt-card">
                  <header>
                    <div>
                      <span className="cwt-ref-code">{report.referenceId}</span>
                      <div className="cwt-muted">
                        {report.kind === 'missed_delivery'
                          ? 'Missed delivery'
                          : 'Water quality'}{' '}
                        · {report.localityCode} ({report.localityName})
                      </div>
                    </div>
                    <span className="cwt-badge">{report.status}</span>
                  </header>
                  <p>{report.summary}</p>
                  <p className="cwt-muted">
                    <strong>Incident date:</strong> {report.incidentDate} ·{' '}
                    <strong>Logged:</strong> {report.createdAt}
                  </p>
                  <p className="cwt-muted">
                    <strong>Routed authority:</strong> {report.routedAuthorityName}
                  </p>
                  <div className="cwt-actions">
                    {report.status === 'logged_locally' && (
                      <button
                        type="button"
                        onClick={() => handleStatusUpdate(report.referenceId, 'submitted_externally')}
                      >
                        Mark filed externally
                      </button>
                    )}
                    {report.status !== 'resolved_locally' && (
                      <button
                        type="button"
                        className="cwt-secondary"
                        onClick={() => handleStatusUpdate(report.referenceId, 'resolved_locally')}
                      >
                        Mark resolved locally
                      </button>
                    )}
                    {report.status === 'resolved_locally' && (
                      <button
                        type="button"
                        className="cwt-secondary"
                        onClick={() => handleStatusUpdate(report.referenceId, 'reopened')}
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
