import { useCallback, useEffect, useState } from 'react';
import {
  mswRouteReconciliationService,
  RECURRENCE_THRESHOLD,
  SOURCE_REVIEW_STATES,
  CORRECTIVE_ACTION_STATES,
  hasForbiddenReconciliationPII,
} from '../services/mswRouteReconciliationService';

const WARD_OPTIONS = [
  { value: 'all', label: 'All Monitored Wards' },
  { value: 'BLR-W151', label: 'Koramangala Ward 151 (BLR-W151)' },
  { value: 'DEL-S12', label: 'Saket Ward S-12 (DEL-S12)' },
  { value: 'MUM-GN05', label: 'Dadar East Ward G/N-05 (MUM-GN05)' },
];

const STREAM_OPTIONS = ['wet', 'dry', 'sanitary_reject', 'mixed'];

const UNCERTAINTY_BADGE = {
  none: { label: 'Schedule verified', cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  stale: { label: 'Schedule stale — re-verification needed', cls: 'border-amber-300 bg-amber-50 text-amber-900' },
  pending: { label: 'Schedule pending review', cls: 'border-blue-200 bg-blue-50 text-blue-800' },
  missing: { label: 'No verified schedule', cls: 'border-red-200 bg-red-50 text-red-800' },
};

const ACTION_STATE_LABELS = {
  [CORRECTIVE_ACTION_STATES.RAISED]: 'Raised',
  [CORRECTIVE_ACTION_STATES.ASSIGNED]: 'Assigned',
  [CORRECTIVE_ACTION_STATES.IN_PROGRESS]: 'In Progress',
  [CORRECTIVE_ACTION_STATES.COMPLETED]: 'Completed',
  [CORRECTIVE_ACTION_STATES.ESCALATED]: 'Escalated',
  [CORRECTIVE_ACTION_STATES.CLOSED_NO_ACTION]: 'Closed — No Action',
};

const SOURCE_STATE_LABELS = {
  [SOURCE_REVIEW_STATES.PENDING_REVIEW]: 'Pending Review',
  [SOURCE_REVIEW_STATES.APPROVED]: 'Approved',
  [SOURCE_REVIEW_STATES.CORRECTION_REQUIRED]: 'Correction Required',
  [SOURCE_REVIEW_STATES.REJECTED]: 'Rejected',
  [SOURCE_REVIEW_STATES.RETIRED]: 'Retired',
};

function UncertaintyBadge({ uncertainty }) {
  const { label, cls } = UNCERTAINTY_BADGE[uncertainty] || UNCERTAINTY_BADGE.missing;
  return (
    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {label}
    </span>
  );
}

function StaleBanner({ staleSources }) {
  if (!staleSources || staleSources.length === 0) return null;
  return (
    <div role="alert" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <strong>Stale schedule sources:</strong> {staleSources.length} approved schedule source{staleSources.length > 1 ? 's are' : ' is'} overdue for re-verification.
      Reliability data may not reflect current municipal practice. Contact the relevant ULB to confirm schedules.
    </div>
  );
}

export default function MswRouteReconciliationWorkspace() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Filters
  const [wardFilter, setWardFilter] = useState('all');
  const [streamFilter, setStreamFilter] = useState('all');
  const [showNonRecurring, setShowNonRecurring] = useState(false);
  const [actionStatusFilter, setActionStatusFilter] = useState('all');
  const [sourceStateFilter, setSourceStateFilter] = useState('all');

  // Report observation form
  const [obsWardId, setObsWardId] = useState('BLR-W151');
  const [obsRouteCode, setObsRouteCode] = useState('KRM-R04');
  const [obsStreet, setObsStreet] = useState('');
  const [obsDate, setObsDate] = useState('2026-12-01');
  const [obsStream, setObsStream] = useState('wet');
  const [obsNotes, setObsNotes] = useState('');
  const [obsError, setObsError] = useState('');
  const [obsSuccess, setObsSuccess] = useState('');
  const [obsSubmitting, setObsSubmitting] = useState(false);

  // Export
  const [exportText, setExportText] = useState('');
  const [exportIncludeNonRecurring, setExportIncludeNonRecurring] = useState(false);
  const [exportWard, setExportWard] = useState('all');

  const loadLocal = useCallback(
    (wId) => mswRouteReconciliationService.listDashboardData({ wardId: wId }),
    []
  );

  const fetchData = useCallback(
    async (wId = wardFilter) => {
      setLoading(true);
      setError('');

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOffline(true);
        setData(loadLocal(wId));
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(
          `/api/msw-route-reconciliation?wardId=${encodeURIComponent(wId)}`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        setData(json);
        setIsOffline(false);
        setError('');
      } catch {
        const local = loadLocal(wId);
        setData(local);
        setError(
          'Live reconciliation API unavailable — showing cached ward data.'
        );
      } finally {
        setLoading(false);
      }
    },
    [wardFilter, loadLocal]
  );

  useEffect(() => {
    let active = true;

    async function init() {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (active) {
          setIsOffline(true);
          setData(loadLocal(wardFilter));
          setLoading(false);
        }
        return;
      }
      try {
        const res = await fetch(
          `/api/msw-route-reconciliation?wardId=${encodeURIComponent(wardFilter)}`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (active) {
          setData(json);
          setIsOffline(false);
          setError('');
        }
      } catch {
        if (active) {
          setData(loadLocal(wardFilter));
          setError('Live reconciliation API unavailable — showing cached ward data.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [wardFilter, loadLocal]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => {
      setIsOffline(false);
      fetchData();
    };
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [fetchData]);

  const handleResetFilters = () => {
    setWardFilter('all');
    setStreamFilter('all');
    setShowNonRecurring(false);
    setActionStatusFilter('all');
    setSourceStateFilter('all');
  };

  const handleObsSubmit = async (e) => {
    e.preventDefault();
    setObsError('');
    setObsSuccess('');

    if (!obsStreet.trim()) {
      setObsError('Street or lane name is required.');
      return;
    }
    if (hasForbiddenReconciliationPII(obsNotes + obsStreet)) {
      setObsError(
        'Rejected: do not enter Aadhaar, PAN, phone numbers, emails, OTPs, or biometrics.'
      );
      return;
    }

    setObsSubmitting(true);
    const payload = {
      wardId: obsWardId,
      routeCode: obsRouteCode.trim(),
      streetLabel: obsStreet.trim(),
      missedDate: obsDate,
      wasteStream: obsStream,
      notes: obsNotes.trim(),
    };

    try {
      const res = await fetch('/api/msw-route-reconciliation/observation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || `HTTP ${res.status}`);
      }
      const result = await res.json();
      setObsSuccess(
        result.duplicate
          ? 'Duplicate: counted alongside an existing observation for the same street, route, and date.'
          : 'Observation recorded. It will appear in reconciliation analysis once the rolling window includes enough occurrences.'
      );
      setObsNotes('');
      setObsStreet('');
      await fetchData();
    } catch {
      try {
        const local = mswRouteReconciliationService.recordObservation(payload);
        setObsSuccess(
          local.duplicate
            ? 'Saved locally (offline): counted alongside existing observation.'
            : 'Saved locally (offline): observation recorded.'
        );
        setObsNotes('');
        setObsStreet('');
        setData(loadLocal(wardFilter));
      } catch (localErr) {
        setObsError(localErr.message);
      }
    } finally {
      setObsSubmitting(false);
    }
  };

  const handleGenerateExport = async () => {
    try {
      const res = await fetch(
        `/api/msw-route-reconciliation/export?wardId=${encodeURIComponent(exportWard)}&includeNonRecurring=${exportIncludeNonRecurring}`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      setExportText(text);
    } catch {
      // Fallback: generate locally
      const checklist = mswRouteReconciliationService.exportReconciliationChecklist({
        wardId: exportWard,
        includeNonRecurring: exportIncludeNonRecurring,
      });
      setExportText(checklist);
    }
  };

  // Derived display data
  const reconciliation = data?.reconciliation;
  const recurringStreets = (reconciliation?.recurringStreets || []).filter(
    (s) =>
      (wardFilter === 'all' || s.wardId === wardFilter) &&
      (streamFilter === 'all' || s.wasteStream === streamFilter)
  );
  const nonRecurringStreets = (reconciliation?.nonRecurringStreets || []).filter(
    (s) =>
      (wardFilter === 'all' || s.wardId === wardFilter) &&
      (streamFilter === 'all' || s.wasteStream === streamFilter)
  );
  const correctiveActions = (data?.correctiveActions || []).filter(
    (a) =>
      (wardFilter === 'all' || a.wardId === wardFilter) &&
      (actionStatusFilter === 'all' || a.status === actionStatusFilter)
  );
  const sources = (data?.sources || []).filter(
    (s) =>
      (wardFilter === 'all' || s.wardId === wardFilter) &&
      (sourceStateFilter === 'all' || s.reviewState === sourceStateFilter)
  );
  const staleSources = data?.staleSources || [];

  return (
    <main
      className="mx-auto max-w-6xl px-4 py-8"
      aria-label="Municipal Solid Waste Route Reconciliation and Missed-Pickup System"
    >
      {/* Header */}
      <header className="mb-6 border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
          Municipal Solid Waste — Route &amp; Schedule Reconciliation
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          MSW Collection Route and Missed-Pickup Reconciliation
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Compare published collection schedules with resident observations, identify recurring missed
          streets, and track ward-level corrective action. Resident observations are grouped by
          ward, route, street, date, and waste stream — not by individual address. No personal
          information is collected.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Authoritative source: Solid Waste Management Rules 2016 (MoEFCC). Schedules are verified
          against municipal portals; unverified sources are labelled. Unofficial translations, where
          present, are labelled separately from authoritative text.
        </p>
      </header>

      {/* Offline / error banners */}
      {isOffline && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          Offline mode — displaying cached ward data. Reconnect to sync.
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchData()}
            className="rounded border border-amber-400 bg-white px-3 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            Retry live sync
          </button>
        </div>
      )}

      {/* Stale source banner */}
      <StaleBanner staleSources={staleSources} />

      {/* Filters */}
      <section
        aria-label="Filters"
        className="mb-6 rounded-xl border border-slate-200 bg-white p-4"
      >
        <h2 className="mb-3 text-sm font-bold text-slate-800">
          Filters
          <button
            type="button"
            onClick={handleResetFilters}
            className="ml-3 text-xs font-normal text-indigo-700 underline hover:text-indigo-900"
          >
            Reset all
          </button>
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="ward-filter" className="block text-xs font-semibold text-slate-700">
              Ward
            </label>
            <select
              id="ward-filter"
              value={wardFilter}
              onChange={(e) => setWardFilter(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              {WARD_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="stream-filter" className="block text-xs font-semibold text-slate-700">
              Waste Stream
            </label>
            <select
              id="stream-filter"
              value={streamFilter}
              onChange={(e) => setStreamFilter(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="all">All Streams</option>
              {STREAM_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="action-status-filter" className="block text-xs font-semibold text-slate-700">
              Corrective Action Status
            </label>
            <select
              id="action-status-filter"
              value={actionStatusFilter}
              onChange={(e) => setActionStatusFilter(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              {Object.entries(ACTION_STATE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="source-state-filter" className="block text-xs font-semibold text-slate-700">
              Schedule Source State
            </label>
            <select
              id="source-state-filter"
              value={sourceStateFilter}
              onChange={(e) => setSourceStateFilter(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="all">All States</option>
              {Object.entries(SOURCE_STATE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <input
            id="show-non-recurring"
            type="checkbox"
            checked={showNonRecurring}
            onChange={(e) => setShowNonRecurring(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300"
          />
          <label htmlFor="show-non-recurring" className="text-xs text-slate-700">
            Show non-recurring observations (below {RECURRENCE_THRESHOLD}-occurrence threshold)
          </label>
        </div>
      </section>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Loading route reconciliation data and missed-pickup analysis...
        </div>
      ) : (
        <>
          {/* Ward summary cards */}
          {reconciliation?.wardSummaries && reconciliation.wardSummaries.length > 0 && (
            <section aria-label="Ward reconciliation summary" className="mb-8">
              <h2 className="mb-3 text-lg font-bold text-slate-900">
                Ward Schedule vs. Observation Reconciliation
              </h2>
              <p className="mb-3 text-xs text-slate-600">
                Each card compares the verified published schedule (if any) with resident
                observations within the {reconciliation.windowDays}-day rolling window. &ldquo;Recurring&rdquo; means
                the same street was missed {RECURRENCE_THRESHOLD} or more times in that window.
                Source uncertainty and stale status are shown where applicable.
              </p>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {reconciliation.wardSummaries
                  .filter((ws) => wardFilter === 'all' || ws.wardId === wardFilter)
                  .map((ws) => (
                    <article
                      key={ws.wardId}
                      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <h3 className="text-base font-bold text-slate-900">{ws.wardName}</h3>
                      <p className="text-xs text-slate-500">{ws.wardId}</p>
                      <div className="mt-2">
                        <UncertaintyBadge uncertainty={ws.scheduleUncertainty} />
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded bg-slate-50 p-2">
                          <span className="block text-slate-500">Recurring Streets</span>
                          <span
                            className={`text-base font-bold ${
                              ws.recurringStreetCount > 0
                                ? 'text-red-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {ws.recurringStreetCount}
                          </span>
                        </div>
                        <div className="rounded bg-slate-50 p-2">
                          <span className="block text-slate-500">Open Actions</span>
                          <span className="text-base font-bold text-slate-900">
                            {ws.openCorrectiveActions}
                          </span>
                        </div>
                        <div className="rounded bg-slate-50 p-2">
                          <span className="block text-slate-500">Observations</span>
                          <span className="text-base font-bold text-slate-900">
                            {ws.totalObservations}
                          </span>
                        </div>
                        <div className="rounded bg-slate-50 p-2">
                          <span className="block text-slate-500">Schedule Present</span>
                          <span className="text-base font-bold text-slate-900">
                            {ws.schedulePresent ? 'Yes' : 'No'}
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
              </div>
            </section>
          )}

          {/* Recurring streets */}
          <section aria-label="Recurring missed streets" className="mb-8">
            <h2 className="mb-1 text-lg font-bold text-slate-900">
              Recurring Missed Streets
            </h2>
            <p className="mb-3 text-xs text-slate-600">
              Streets that appear missed {RECURRENCE_THRESHOLD} or more times in the{' '}
              {reconciliation?.windowDays ?? 90}-day window. These are the primary candidates for
              ward-level corrective action. Matching is by ward + route + street label — no
              individual addresses are stored or displayed.
            </p>
            {recurringStreets.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
                No recurring missed streets identified for the selected filters.
              </div>
            ) : (
              <div className="space-y-3">
                {recurringStreets.map((rs) => (
                  <article
                    key={`${rs.wardId}-${rs.routeCode}-${rs.streetLabel}`}
                    className="rounded-xl border border-red-100 bg-red-50 p-4 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          {rs.wardName} — {rs.streetLabel}
                        </h3>
                        <p className="text-xs text-slate-600">
                          Route {rs.routeCode} &bull; Jurisdiction: {rs.jurisdiction}
                        </p>
                      </div>
                      <span className="rounded-full border border-red-300 bg-white px-2.5 py-0.5 text-xs font-semibold text-red-800">
                        Recurring — {rs.occurrenceCount} miss{rs.occurrenceCount > 1 ? 'es' : ''}
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                      <span className="text-slate-600">
                        Total observations in window:{' '}
                        <strong>{rs.totalObservations}</strong>
                      </span>
                      <span className="text-slate-600">
                        Last missed: <strong>{rs.lastMissedDate}</strong>
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      Resident observations are verified by pattern frequency, not by individual
                      report. Raise a corrective action via the authority response pathway to log
                      follow-up.
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Non-recurring (optional) */}
          {showNonRecurring && (
            <section aria-label="Non-recurring observations" className="mb-8">
              <h2 className="mb-1 text-lg font-bold text-slate-900">
                Non-Recurring Observations
              </h2>
              <p className="mb-3 text-xs text-slate-600">
                Single or low-frequency misses below the {RECURRENCE_THRESHOLD}-occurrence
                threshold. These are unverified resident reports; no conclusions should be drawn
                from them without further corroboration.
              </p>
              {nonRecurringStreets.length === 0 ? (
                <p className="text-sm text-slate-600">No non-recurring observations for the selected filters.</p>
              ) : (
                <div className="space-y-2">
                  {nonRecurringStreets.map((ns) => (
                    <div
                      key={`${ns.wardId}-${ns.routeCode}-${ns.streetLabel}`}
                      className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm"
                    >
                      <strong>{ns.wardName}</strong> — Route {ns.routeCode} — {ns.streetLabel}
                      <span className="ml-2 text-xs text-slate-500">
                        ({ns.occurrenceCount} occurrence{ns.occurrenceCount > 1 ? 's' : ''}, last:{' '}
                        {ns.lastMissedDate})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Corrective actions */}
          <section aria-label="Ward corrective actions" className="mb-8">
            <h2 className="mb-1 text-lg font-bold text-slate-900">
              Ward-Level Corrective Actions
            </h2>
            <p className="mb-3 text-xs text-slate-600">
              Actions raised by sanitation authorities in response to recurring missed-street
              patterns. Status transitions are logged to the audit trail. Only authorised roles
              (sanitation officer, ward supervisor, contractor lead, operator, admin, reviewer)
              can raise or update actions.
            </p>
            {correctiveActions.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
                No corrective actions for the selected filters.
              </div>
            ) : (
              <div className="space-y-4">
                {correctiveActions.map((ca) => (
                  <article
                    key={ca.actionId}
                    className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">{ca.title}</h3>
                        <p className="text-xs text-slate-600">
                          {ca.wardName} &bull; Route {ca.routeCode} &bull; {ca.streetLabel}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          ca.status === CORRECTIVE_ACTION_STATES.COMPLETED
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : ca.status === CORRECTIVE_ACTION_STATES.ESCALATED
                            ? 'border-red-200 bg-red-50 text-red-800'
                            : 'border-indigo-200 bg-indigo-50 text-indigo-800'
                        }`}
                      >
                        {ACTION_STATE_LABELS[ca.status] || ca.status}
                      </span>
                    </div>
                    {ca.description && (
                      <p className="mt-2 text-xs text-slate-700">{ca.description}</p>
                    )}
                    {ca.statusHistory.length > 0 && (
                      <details className="mt-3">
                        <summary className="cursor-pointer text-xs font-semibold text-slate-700 hover:text-slate-900">
                          Status history ({ca.statusHistory.length} entries)
                        </summary>
                        <ul className="mt-1 space-y-1 text-xs text-slate-600">
                          {ca.statusHistory.map((h) => (
                            <li key={h.entryId}>
                              [{ACTION_STATE_LABELS[h.status] || h.status}] {h.note} &mdash; {h.actorRole} &mdash; {h.timestamp}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {ca.nextReviewDate && (
                      <p className="mt-2 text-xs text-slate-500">
                        Next review: {ca.nextReviewDate}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Schedule sources and review queue */}
          <section aria-label="Schedule source review queue" className="mb-8">
            <h2 className="mb-1 text-lg font-bold text-slate-900">
              Schedule Source Review Queue
            </h2>
            <p className="mb-3 text-xs text-slate-600">
              Published schedule sources with their review state. Approved sources have been
              verified against official municipal portals. Sources in &ldquo;Pending Review&rdquo; have been
              submitted but are awaiting moderator approval. Stale approved sources are highlighted.
              Source citations include authority, URL, issued date, and last-verified date.
            </p>
            {sources.length === 0 ? (
              <p className="text-sm text-slate-600">No sources for the selected filters.</p>
            ) : (
              <div className="space-y-3">
                {sources.map((s) => {
                  const isStale =
                    s.reviewState === SOURCE_REVIEW_STATES.APPROVED &&
                    staleSources.some((ss) => ss.sourceId === s.sourceId);
                  return (
                    <article
                      key={s.sourceId}
                      className={`rounded-xl border p-4 ${
                        isStale
                          ? 'border-amber-200 bg-amber-50'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">{s.title}</h3>
                          <p className="text-xs text-slate-600">
                            {s.wardName} &bull; Route {s.routeCode} &bull; {s.authority}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              s.reviewState === SOURCE_REVIEW_STATES.APPROVED
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : s.reviewState === SOURCE_REVIEW_STATES.PENDING_REVIEW
                                ? 'border-blue-200 bg-blue-50 text-blue-800'
                                : s.reviewState === SOURCE_REVIEW_STATES.REJECTED
                                ? 'border-red-200 bg-red-50 text-red-800'
                                : s.reviewState === SOURCE_REVIEW_STATES.RETIRED
                                ? 'border-slate-300 bg-slate-100 text-slate-600'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                            }`}
                          >
                            {SOURCE_STATE_LABELS[s.reviewState] || s.reviewState}
                          </span>
                          {isStale && (
                            <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                              Stale — re-verify
                            </span>
                          )}
                          {s.isBinding && (
                            <span className="rounded-full border border-slate-300 bg-slate-50 px-2.5 py-0.5 text-xs text-slate-600">
                              Binding
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 text-xs text-slate-600">
                        <span>Source: {s.sourceName}</span>
                        {s.sourceUrl && (
                          <>
                            {' '}
                            &bull;{' '}
                            <a
                              href={s.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-indigo-700 underline"
                            >
                              Official schedule link
                            </a>
                          </>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Issued: {s.issuedDate || 'Unknown'} &bull; Last verified:{' '}
                        {s.lastVerifiedAt || 'Not yet verified'} &bull; Review interval:{' '}
                        {s.reviewIntervalKey}
                      </div>
                      {s.reviewNote && (
                        <p className="mt-1 text-xs text-slate-500">
                          <em>Review note:</em> {s.reviewNote}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Responsible authorities */}
          {data?.authorities && data.authorities.length > 0 && (
            <section aria-label="Responsible authorities" className="mb-8">
              <h2 className="mb-1 text-lg font-bold text-slate-900">
                Responsible Authorities
              </h2>
              <p className="mb-3 text-xs text-slate-600">
                Authority hierarchy for municipal solid waste management under the Solid Waste
                Management Rules 2016. Binding requirements are marked. Source citations include
                authority name, URL, issued date, and last-checked date. These are the regulatory
                framework authorities, not operational contact numbers — verify current contacts
                with your local municipal office.
              </p>
              <div className="space-y-3">
                {data.authorities.map((auth) => (
                  <div
                    key={auth.name}
                    className="rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{auth.name}</h3>
                        <p className="text-xs text-slate-500 capitalize">
                          Level: {auth.level} &bull; Jurisdiction: {auth.jurisdiction}
                        </p>
                      </div>
                      {auth.isBinding && (
                        <span className="rounded-full border border-slate-300 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          Binding
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-700">{auth.role}</p>
                    {auth.sourceUrl && (
                      <div className="mt-1 text-xs text-slate-500">
                        Source:{' '}
                        <a
                          href={auth.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-indigo-700 underline"
                        >
                          {auth.sourceName}
                        </a>{' '}
                        (issued: {auth.issuedDate || 'N/A'}, last checked: {auth.lastChecked})
                      </div>
                    )}
                    {auth.note && (
                      <p className="mt-1 text-xs text-slate-500 italic">{auth.note}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Report observation form */}
      <section
        aria-label="Report a missed collection observation"
        className="mb-8 rounded-xl border border-slate-200 bg-white p-5"
      >
        <h2 className="text-lg font-bold text-slate-900">
          Report a Missed Collection Observation
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Report at the street or lane level only. Never enter Aadhaar, PAN, phone numbers,
          emails, OTPs, house numbers, or other personal identifiers. Duplicate reports on the
          same ward, route, street, date, and stream are automatically merged — submit once per
          observation. Reports are unverified community observations, not verified service records.
        </p>

        <form onSubmit={handleObsSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="obs-ward" className="block text-xs font-semibold text-slate-700">
              Ward
            </label>
            <select
              id="obs-ward"
              value={obsWardId}
              onChange={(e) => setObsWardId(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              {WARD_OPTIONS.filter((o) => o.value !== 'all').map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="obs-route" className="block text-xs font-semibold text-slate-700">
              Route Code
            </label>
            <input
              id="obs-route"
              type="text"
              required
              value={obsRouteCode}
              onChange={(e) => setObsRouteCode(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              placeholder="e.g. KRM-R04"
            />
          </div>

          <div>
            <label htmlFor="obs-street" className="block text-xs font-semibold text-slate-700">
              Street or Lane Name <span aria-hidden="true">*</span>
            </label>
            <input
              id="obs-street"
              type="text"
              required
              maxLength={100}
              value={obsStreet}
              onChange={(e) => setObsStreet(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              placeholder="e.g. 4th Cross Lane (no house numbers)"
            />
          </div>

          <div>
            <label htmlFor="obs-date" className="block text-xs font-semibold text-slate-700">
              Date of Missed Collection
            </label>
            <input
              id="obs-date"
              type="date"
              required
              value={obsDate}
              onChange={(e) => setObsDate(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="obs-stream" className="block text-xs font-semibold text-slate-700">
              Waste Stream
            </label>
            <select
              id="obs-stream"
              value={obsStream}
              onChange={(e) => setObsStream(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              {STREAM_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="obs-notes" className="block text-xs font-semibold text-slate-700">
              Street-level observation (no PII — no house numbers, names, or phone numbers)
            </label>
            <input
              id="obs-notes"
              type="text"
              maxLength={200}
              value={obsNotes}
              onChange={(e) => setObsNotes(e.target.value)}
              placeholder="e.g. Morning tipper skipped this lane entirely."
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            {obsError && (
              <p role="alert" className="mb-2 text-xs font-semibold text-red-700">
                {obsError}
              </p>
            )}
            {obsSuccess && (
              <p role="status" className="mb-2 text-xs font-semibold text-emerald-700">
                {obsSuccess}
              </p>
            )}
            <button
              type="submit"
              disabled={obsSubmitting}
              className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
            >
              {obsSubmitting ? 'Submitting...' : 'Submit Observation'}
            </button>
          </div>
        </form>
      </section>

      {/* Export checklist */}
      <section
        aria-label="Export reconciliation checklist"
        className="rounded-xl border border-slate-200 bg-white p-5"
      >
        <h2 className="text-lg font-bold text-slate-900">
          Export Reconciliation Checklist
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Download a plain-text evidence checklist with source citations, verification dates, and
          recurring-street findings. No registration required. The generated text is based on the
          current data in this system — review it before copying or sharing. This is not an
          official government document.
        </p>

        <div className="mt-4 flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="export-ward" className="block text-xs font-semibold text-slate-700">
              Ward
            </label>
            <select
              id="export-ward"
              value={exportWard}
              onChange={(e) => setExportWard(e.target.value)}
              className="mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              {WARD_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <input
              id="export-non-recurring"
              type="checkbox"
              checked={exportIncludeNonRecurring}
              onChange={(e) => setExportIncludeNonRecurring(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <label htmlFor="export-non-recurring" className="text-xs text-slate-700">
              Include non-recurring observations
            </label>
          </div>
          <button
            type="button"
            onClick={handleGenerateExport}
            className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-800 hover:bg-indigo-100"
          >
            Generate checklist
          </button>
        </div>

        {exportText && (
          <div className="mt-4">
            <p className="mb-1 text-xs font-semibold text-slate-700">
              Review before sharing — this is a system-generated summary, not an official document.
            </p>
            <textarea
              readOnly
              rows={14}
              value={exportText}
              className="w-full rounded-md border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-800"
              aria-label="Generated reconciliation checklist text"
            />
          </div>
        )}
      </section>
    </main>
  );
}
