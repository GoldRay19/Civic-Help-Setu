import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { useSourceReviews } from '../../hooks/useSourceReviews';
import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions';
import { istDay } from '../../services/issue2356ScholarshipAlertService';
import {
  DATA_LAYERS,
  DOCUMENT_STATUS_CODES,
  LIFECYCLE_STAGES,
  NON_AUTHORITY_DISCLAIMER,
  SOURCE_HEALTH_LABELS,
  illustrativeDemoBundle,
  sourceCatalog,
  validateSourceCatalog,
} from './catalog';
import {
  EMPTY_FILTERS,
  MAX_IMPORT_BYTES,
  PROCUREMENT_SCHEMA_VERSION,
  assessSourceHealth,
  buildPublicCsvExport,
  buildPublicJsonExport,
  buildStageTimeline,
  computeFileSha256,
  filterContractLifecycles,
  ingestLifecycleBundle,
  linkContractLifecycles,
} from './model';
import {
  MODERATION_REASON_CODES,
  SUBMISSION_CATEGORIES,
  SUBMISSION_STAGES,
  publicSubmissionPayload,
  validPublicSubmission,
} from './submissionModel';
import './workspace.css';

const SOURCE_ENDPOINT = '/api/procurement-milestone-sources';
const SUBMISSION_ENDPOINT = '/api/procurement-milestone-submissions';
const BLANK_SUBMISSION = {
  state: '',
  district: '',
  contractReference: '',
  stage: 'payment',
  category: 'missing_payment_certificate',
  sourceUrl: 'unavailable',
  observedOn: '',
  consent: false,
};

const SOURCE_DIRECTORY = Object.freeze({
  records: sourceCatalog,
  partial: validateSourceCatalog().length > 0,
});

function stageLabel(stageId) {
  return LIFECYCLE_STAGES.find((stage) => stage.id === stageId)?.label || stageId;
}

function triggerDownload(content, filename, mimeType) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SourceCatalogueCard({ record, review, reviewState, submit, admin, today, lowBandwidth }) {
  const [message, setMessage] = useState('');
  const health = assessSourceHealth(record.source, today, review);
  const withheld = health.status === 'withheld';
  const checked = review?.checked || record.source.checked;

  async function report(reason) {
    setMessage('Submitting source flag for editorial review…');
    try {
      await submit(record, review?.revision || 0, 'submit', reason, admin);
      setMessage('Source flag recorded for editorial review. No official complaint was filed.');
    } catch {
      setMessage('Source flag was not recorded. Check your connection and try again.');
    }
  }

  async function decide(action) {
    setMessage('Saving editorial review decision…');
    try {
      await submit(record, review?.revision || 0, action, action === 'publish' ? 'verified' : 'changed', admin);
      setMessage('Editorial source decision saved in immutable review history.');
    } catch {
      setMessage('Editorial decision could not be saved. Refresh review status and try again.');
    }
  }

  return (
    <article className="pmpe-card">
      <p className="pmpe-badge">{DATA_LAYERS.official_catalogue}</p>
      <h3>{record.source.title}</h3>
      <p>
        <strong>Issuing authority:</strong> {record.source.authority} · <strong>Jurisdiction:</strong> {record.jurisdiction}
      </p>
      <p>
        <strong>Source health:</strong>{' '}
        <span className={`pmpe-badge ${health.status !== 'healthy' ? 'pmpe-badge-warn' : ''}`}>{health.label}</span>
      </p>
      <p className="pmpe-muted">
        Version v{record.version} · Published: {record.source.publicationDate || 'Not confirmed'} · Effective:{' '}
        {record.source.effectiveFrom || 'Not confirmed'} to {record.source.effectiveTo || 'Not confirmed'} · Retrieved:{' '}
        {record.source.retrievedAt} · Last verified: {checked || 'Unknown'} · Checksum: {record.source.checksum || 'Unavailable'}
      </p>
      {!lowBandwidth && <p>{record.source.note}</p>}
      {!withheld ? (
        <p>
          <a href={record.source.url} target="_blank" rel="noreferrer">
            Open official source ↗
          </a>
        </p>
      ) : (
        <p className="pmpe-issue">This source entry is currently withheld for editorial review.</p>
      )}
      {admin ? (
        <div className="pmpe-actions">
          <button type="button" onClick={() => decide('publish')} disabled={reviewState === 'loading'}>
            Confirm source record
          </button>
          <button type="button" className="pmpe-secondary" onClick={() => decide('withhold')} disabled={reviewState === 'loading'}>
            Withhold for correction
          </button>
        </div>
      ) : (
        <div className="pmpe-actions">
          <button type="button" onClick={() => report('broken')} disabled={reviewState === 'loading'}>
            Report broken link
          </button>
          <button type="button" className="pmpe-secondary" onClick={() => report('changed')} disabled={reviewState === 'loading'}>
            Report changed source
          </button>
          <button type="button" className="pmpe-secondary" onClick={() => report('conflict')} disabled={reviewState === 'loading'}>
            Report conflicting source
          </button>
        </div>
      )}
      <p role="status" aria-live="polite">
        {message}
      </p>
    </article>
  );
}

async function fetchSubmissions(view, token) {
  const response = await fetch(SUBMISSION_ENDPOINT + (view ? '?view=queue' : ''), {
    cache: 'no-store',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) throw new Error(String(response.status));
  const payload = await response.json();
  if (!Array.isArray(payload?.submissions)) throw new Error('invalid-payload');
  return payload.submissions;
}

function PublicSubmissionsSection({ auth, today }) {
  const admin = auth?.user?.isClerk && auth.user.role === 'admin' && auth.getSessionToken ? auth : null;
  const [form, setForm] = useState(BLANK_SUBMISSION);
  const [approvedRows, setApprovedRows] = useState([]);
  const [queueRows, setQueueRows] = useState([]);
  const [status, setStatus] = useState('loading');
  const [formMessage, setFormMessage] = useState('');
  const [queueMessage, setQueueMessage] = useState('');
  const [reasonCode, setReasonCode] = useState(MODERATION_REASON_CODES[0]);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const publicRows = await fetchSubmissions(false);
      setApprovedRows(publicRows);
      if (admin) {
        const token = await admin.getSessionToken();
        if (!token) throw new Error('auth');
        const pendingRows = await fetchSubmissions(true, token);
        setQueueRows(pendingRows);
        setQueueMessage(`${pendingRows.length} item(s) awaiting moderation in your jurisdiction.`);
      }
      setStatus('ready');
    } catch {
      setStatus('failed');
    }
  }, [admin]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const publicRows = await fetchSubmissions(false);
        if (!active) return;
        setApprovedRows(publicRows);
        if (admin) {
          const token = await admin.getSessionToken();
          if (!token) throw new Error('auth');
          const pendingRows = await fetchSubmissions(true, token);
          if (!active) return;
          setQueueRows(pendingRows);
          setQueueMessage(`${pendingRows.length} item(s) awaiting moderation in your jurisdiction.`);
        }
        if (active) setStatus('ready');
      } catch {
        if (active) setStatus('failed');
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [admin]);

  async function submitObservation(event) {
    event.preventDefault();
    if (!validPublicSubmission(form, today)) {
      setFormMessage('Check the state, district, public contract reference, HTTPS .gov.in/.nic.in URL (or "unavailable"), and date. Personal identifiers are blocked.');
      return;
    }
    setBusy(true);
    setFormMessage('Submitting record gap or discrepancy for editorial review…');
    try {
      const response = await fetch(SUBMISSION_ENDPOINT, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(publicSubmissionPayload(form)),
      });
      if (!response.ok) throw new Error(String(response.status));
      const result = await response.json();
      setForm(BLANK_SUBMISSION);
      setFormMessage(
        result.duplicate
          ? `Matching submission already queued (${result.status}). It stays separate from official records.`
          : `Queued for editorial review (${result.status}). It is not an official determination or payment block.`,
      );
      await refresh();
    } catch {
      setFormMessage('Submission was not confirmed. Check your connection and retry.');
    } finally {
      setBusy(false);
    }
  }

  async function moderate(item, decision) {
    setQueueMessage('Applying editorial moderation decision…');
    try {
      const token = await admin.getSessionToken();
      const response = await fetch(SUBMISSION_ENDPOINT, {
        method: 'PATCH',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: item.id, decision, reasonCode }),
      });
      if (!response.ok) throw new Error(String(response.status));
      setQueueMessage(`Submission marked ${decision}.`);
      await refresh();
    } catch {
      setQueueMessage('Moderation update failed or conflicted. Refresh the queue and verify jurisdiction.');
    }
  }

  return (
    <section aria-labelledby="pmpe-submissions-heading">
      <h2 id="pmpe-submissions-heading">Public discrepancy submissions and moderation</h2>
      <p>
        <span className="pmpe-badge pmpe-badge-warn">{DATA_LAYERS.public_submission}</span> Public submissions are stored separately from official records and derived indicators. Pending, rejected, or withheld submissions never appear in public results.
      </p>
      <form onSubmit={submitObservation}>
        <h3>Report missing disclosure or source conflict</h3>
        <div className="pmpe-grid">
          <label>
            Submission state / UT
            <select required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })}>
              <option value="">Choose state / UT</option>
              {INDIAN_STATES_AND_UTS.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </label>
          <label>
            Submission district
            <input required maxLength={100} value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
          </label>
          <label>
            Public contract or tender reference
            <input required maxLength={80} value={form.contractReference} onChange={(e) => setForm({ ...form, contractReference: e.target.value })} />
          </label>
          <label>
            Lifecycle stage
            <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}>
              {SUBMISSION_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stageLabel(stage)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Discrepancy category
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {SUBMISSION_CATEGORIES.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Official HTTPS source URL (or "unavailable")
            <input required maxLength={500} value={form.sourceUrl} onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })} />
          </label>
          <label>
            Date checked
            <input type="date" required max={today} value={form.observedOn} onChange={(e) => setForm({ ...form, observedOn: e.target.value })} />
          </label>
        </div>
        <label className="pmpe-check">
          <input type="checkbox" required checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
          I confirm this submission contains no personal data and understand approved entries appear as unverified public submissions only.
        </label>
        <div className="pmpe-actions">
          <button type="submit" disabled={busy}>
            Submit discrepancy for review
          </button>
          <button type="button" className="pmpe-secondary" onClick={() => setForm(BLANK_SUBMISSION)}>
            Clear submission form
          </button>
        </div>
        <p role="status" aria-live="polite">
          {formMessage}
        </p>
      </form>

      <div>
        <h3>Approved public submissions (unverified)</h3>
        <p role="status" aria-live="polite">
          {status === 'loading'
            ? 'Loading reviewed public submissions…'
            : status === 'failed'
              ? 'Moderation service unavailable. Retry later; local imports are unaffected.'
              : 'Showing approved public submissions only. None of these entries are official authority findings.'}
        </p>
        {approvedRows.length > 0 ? (
          <ul>
            {approvedRows.map((row) => (
              <li key={row.id}>
                <strong>{DATA_LAYERS.public_submission}</strong> · {row.state}, {row.district} · Ref <code>{row.contractReference}</code> ·{' '}
                {stageLabel(row.stage)} · {row.category} · checked {row.observedOn}
              </li>
            ))}
          </ul>
        ) : (
          status === 'ready' && <p>No approved public submissions are currently listed.</p>
        )}
      </div>

      {admin ? (
        <div className="pmpe-moderation-box">
          <h3>Editorial moderation queue (administrator)</h3>
          <label>
            Moderation reason code
            <select value={reasonCode} onChange={(e) => setReasonCode(e.target.value)}>
              {MODERATION_REASON_CODES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
          <p role="status" aria-live="polite">
            {queueMessage}
          </p>
          {queueRows.length > 0 ? (
            <ul>
              {queueRows.map((row) => (
                <li key={row.id}>
                  <strong>{row.status}</strong> · {row.state}, {row.district} · Ref <code>{row.contractReference}</code> · {stageLabel(row.stage)} ·{' '}
                  {row.category} · checked {row.observedOn}
                  <div className="pmpe-actions">
                    <button type="button" onClick={() => moderate(row, 'approved')}>
                      Approve public note
                    </button>
                    <button type="button" className="pmpe-secondary" onClick={() => moderate(row, 'escalated_conflict_review')}>
                      Escalate conflict
                    </button>
                    <button type="button" className="pmpe-secondary" onClick={() => moderate(row, 'withheld_sensitive')}>
                      Withhold sensitive
                    </button>
                    <button type="button" className="pmpe-secondary" onClick={() => moderate(row, 'rejected')}>
                      Reject
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p>No pending or escalated submissions in your jurisdiction.</p>
          )}
        </div>
      ) : (
        <p className="pmpe-muted">Editorial moderation controls require a server-verified administrator role within the matching jurisdiction.</p>
      )}
    </section>
  );
}

export default function Workspace() {
  const auth = useOptionalAuth();
  const admin = auth?.user?.isClerk && auth.user.role === 'admin' ? auth : null;
  const reviews = useSourceReviews(SOURCE_ENDPOINT, SOURCE_DIRECTORY);
  const today = istDay(new Date());

  const [lowBandwidth, setLowBandwidth] = useState(
    () => typeof navigator !== 'undefined' && navigator.connection?.saveData === true,
  );
  const [sourceQueueOnly, setSourceQueueOnly] = useState(false);
  const [bundleState, setBundleState] = useState({
    authorities: new Map(),
    locations: new Map(),
    effectivePeriods: new Map(),
    statuses: new Map(),
    documents: [],
    issues: [],
    deduplicatedCount: 0,
  });
  const [importNotice, setImportNotice] = useState(
    'No live government contract award or payment records are bundled. Import a public JSON bundle locally or load the synthetic demonstration bundle.',
  );
  const [checksumNotice, setChecksumNotice] = useState('');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [selectedRef, setSelectedRef] = useState('');

  const contracts = useMemo(() => linkContractLifecycles(bundleState, today), [bundleState, today]);
  const { contracts: filteredContracts, dateRangeError } = useMemo(
    () => filterContractLifecycles(contracts, filters),
    [contracts, filters],
  );
  const activeContract = useMemo(
    () => filteredContracts.find((item) => item.contractReference === selectedRef) || filteredContracts[0] || null,
    [filteredContracts, selectedRef],
  );

  const visibleSources = useMemo(() => {
    return sourceCatalog
      .map((record) => ({
        record,
        review: reviews.reviews[record.id],
        health: assessSourceHealth(record.source, today, reviews.reviews[record.id]),
      }))
      .filter((item) => !sourceQueueOnly || item.health.status !== 'healthy');
  }, [reviews.reviews, sourceQueueOnly, today]);

  const authorityChoices = useMemo(
    () => [...bundleState.authorities.values()].sort((a, b) => a.name.localeCompare(b.name, 'en')),
    [bundleState.authorities],
  );
  const stateChoices = useMemo(
    () => [...new Set([...bundleState.locations.values()].map((loc) => loc.state))].sort((a, b) => a.localeCompare(b, 'en')),
    [bundleState.locations],
  );
  const districtChoices = useMemo(
    () => [...new Set([...bundleState.locations.values()].map((loc) => loc.district))].sort((a, b) => a.localeCompare(b, 'en')),
    [bundleState.locations],
  );

  function loadBundlePayload(payload, label) {
    const ingested = ingestLifecycleBundle(payload, today);
    setBundleState(ingested);
    setSelectedRef('');
    setImportNotice(
      `${label}: ${ingested.documents.length} document version(s) linked locally` +
        (ingested.deduplicatedCount ? ` (${ingested.deduplicatedCount} exact duplicate collapsed)` : '') +
        (ingested.issues.length ? `; ${ingested.issues.length} item(s) held for review.` : '.'),
    );
  }

  async function handleJsonImport(file) {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES || !(file.type === 'application/json' || file.name.toLowerCase().endsWith('.json'))) {
      setImportNotice('Import rejected. Choose a JSON file up to 1 MB.');
      return;
    }
    try {
      const parsed = JSON.parse(await file.text());
      loadBundlePayload(parsed, 'User-imported JSON bundle (unverified, memory-only)');
    } catch {
      setImportNotice('Import not read. File does not contain valid JSON.');
    }
  }

  async function handleChecksumCheck(file) {
    if (!file) return;
    const sha = await computeFileSha256(file);
    setChecksumNotice(
      sha
        ? `Local SHA-256 for "${file.name}" (file never uploaded): ${sha}`
        : 'Browser Web Crypto SHA-256 is unavailable in this environment.',
    );
  }

  function downloadTemplate() {
    triggerDownload(
      JSON.stringify(
        {
          schemaVersion: PROCUREMENT_SCHEMA_VERSION,
          authorities: [],
          locations: [],
          effectivePeriods: [],
          statuses: [],
          documents: [],
        },
        null,
        2,
      ),
      'procurement-lifecycle-template-v1.json',
      'application/json',
    );
  }

  const timelineItems = useMemo(() => buildStageTimeline(activeContract), [activeContract]);
  const totalVisibleDocuments = filteredContracts.reduce((sum, c) => sum + c.matchingDocuments.length, 0);

  return (
    <main className={`pmpe ${lowBandwidth ? 'pmpe-low-bandwidth' : ''}`}>
      <header className="pmpe-hero">
        <p className="pmpe-eyebrow">Public procurement lifecycle explorer · schema v{PROCUREMENT_SCHEMA_VERSION}</p>
        <h1>Government procurement delivery milestones and payment certificates</h1>
        <p>
          Inspect how published contract awards link to delivery milestones, inspection records, payment certificates, and completion notices—while preserving document versions, timestamps, and missing-record gaps.
        </p>
        <div className="pmpe-notice" role="note">
          <strong>Boundaries:</strong> {NON_AUTHORITY_DISCLAIMER}
        </div>
        <div className="pmpe-actions">
          <label className="pmpe-check">
            <input type="checkbox" checked={lowBandwidth} onChange={(e) => setLowBandwidth(e.target.checked)} />
            Low-bandwidth mode (compact text-first layout)
          </label>
        </div>
        {lowBandwidth && (
          <p role="status" className="pmpe-muted">
            Low-bandwidth mode active: secondary explanations are collapsed while keeping full provenance links, verification dates, and missing-data warnings.
          </p>
        )}
      </header>

      <section aria-labelledby="pmpe-sources-heading">
        <div className="pmpe-section-head">
          <div>
            <h2 id="pmpe-sources-heading">Official source catalogue &amp; source-health checks</h2>
            {!lowBandwidth && (
              <p>
                Official procurement portals and manuals with retrieval timestamps, versions, and 90-day source-health checks. Source verification checks link availability and metadata currency, not contract compliance.
              </p>
            )}
          </div>
          <button type="button" className="pmpe-secondary" onClick={reviews.reload} disabled={reviews.status === 'loading'}>
            Refresh source health
          </button>
        </div>
        <p role="status" aria-live="polite">
          {reviews.status === 'offline'
            ? 'Offline. Official source citations stay available; live source-review status may be stale.'
            : reviews.status === 'failed'
              ? 'Source-review service unavailable. Official portal links remain visible.'
              : reviews.status === 'loading'
                ? 'Checking editorial source review records…'
                : reviews.status === 'partial'
                  ? 'Some editorial review records are missing or unconfirmed.'
                  : 'Editorial source review status loaded.'}
        </p>
        <label className="pmpe-check">
          <input type="checkbox" checked={sourceQueueOnly} onChange={(e) => setSourceQueueOnly(e.target.checked)} />
          Show sources needing review or overdue ({sourceCatalog.filter((r) => assessSourceHealth(r.source, today, reviews.reviews[r.id]).status !== 'healthy').length})
        </label>
        <div className="pmpe-cards">
          {visibleSources.map(({ record, review }) => (
            <SourceCatalogueCard
              key={record.id}
              record={record}
              review={review}
              reviewState={reviews.status}
              submit={reviews.submit}
              admin={admin}
              today={today}
              lowBandwidth={lowBandwidth}
            />
          ))}
        </div>
        {!visibleSources.length && <p>No official source entries match the review queue filter.</p>}
      </section>

      <section aria-labelledby="pmpe-explorer-heading">
        <h2 id="pmpe-explorer-heading">Linkage explorer: awards, milestones, inspections, payments &amp; completion</h2>
        <p>{importNotice}</p>
        <div className="pmpe-actions">
          <button type="button" onClick={() => loadBundlePayload(illustrativeDemoBundle, 'Illustrative synthetic demonstration')}>
            Load illustrative demonstration bundle
          </button>
          <button type="button" className="pmpe-secondary" onClick={downloadTemplate}>
            Download empty JSON template
          </button>
          <button
            type="button"
            className="pmpe-secondary"
            disabled={!filteredContracts.length}
            onClick={() =>
              triggerDownload(
                JSON.stringify(buildPublicJsonExport(filteredContracts, sourceCatalog, today), null, 2),
                'procurement-lifecycle-export.json',
                'application/json',
              )
            }
          >
            Export public JSON
          </button>
          <button
            type="button"
            className="pmpe-secondary"
            disabled={!filteredContracts.length}
            onClick={() => triggerDownload(buildPublicCsvExport(filteredContracts, today), 'procurement-lifecycle-export.csv', 'text/csv;charset=utf-8')}
          >
            Export public CSV
          </button>
          <button
            type="button"
            className="pmpe-secondary"
            disabled={!bundleState.documents.length && !bundleState.issues.length}
            onClick={() => {
              setBundleState({
                authorities: new Map(),
                locations: new Map(),
                effectivePeriods: new Map(),
                statuses: new Map(),
                documents: [],
                issues: [],
                deduplicatedCount: 0,
              });
              setSelectedRef('');
              setImportNotice('Loaded lifecycle records cleared from page memory.');
            }}
          >
            Clear loaded records
          </button>
        </div>

        <div className="pmpe-grid">
          <label className="pmpe-file">
            Import normalized lifecycle JSON (memory-only, max 1 MB)
            <input type="file" accept=".json,application/json" onChange={(e) => handleJsonImport(e.target.files?.[0])} />
          </label>
          <label className="pmpe-file">
            Compute local SHA-256 checksum for a downloaded document (never uploaded)
            <input type="file" onChange={(e) => handleChecksumCheck(e.target.files?.[0])} />
          </label>
        </div>
        {checksumNotice && (
          <p role="status" aria-live="polite">
            <code>{checksumNotice}</code>
          </p>
        )}

        <div className="pmpe-grid">
          <label>
            Search contract ref, title, authority, or checksum
            <input type="search" maxLength={120} value={filters.query} onChange={(e) => setFilters({ ...filters, query: e.target.value })} />
          </label>
          <label>
            Authority
            <select value={filters.authorityId} onChange={(e) => setFilters({ ...filters, authorityId: e.target.value })}>
              <option value="">All authorities</option>
              {authorityChoices.map((authItem) => (
                <option key={authItem.id} value={authItem.id}>
                  {authItem.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            State / UT
            <select value={filters.state} onChange={(e) => setFilters({ ...filters, state: e.target.value })}>
              <option value="">All states / UTs</option>
              {stateChoices.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label>
            District
            <select value={filters.district} onChange={(e) => setFilters({ ...filters, district: e.target.value })}>
              <option value="">All districts</option>
              {districtChoices.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label>
            Lifecycle stage
            <select value={filters.stage} onChange={(e) => setFilters({ ...filters, stage: e.target.value })}>
              <option value="">All stages</option>
              {LIFECYCLE_STAGES.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Document status
            <select value={filters.statusCode} onChange={(e) => setFilters({ ...filters, statusCode: e.target.value })}>
              <option value="">All statuses</option>
              {DOCUMENT_STATUS_CODES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
          <label>
            Linkage &amp; coverage
            <select value={filters.linkageType} onChange={(e) => setFilters({ ...filters, linkageType: e.target.value })}>
              <option value="">All linkages</option>
              <option value="explicit_reference">Explicit references</option>
              <option value="inferred_reference">Contains inferred join</option>
              <option value="gaps_only">Contracts with missing stage disclosures</option>
            </select>
          </label>
          <label>
            Source health
            <select value={filters.sourceHealth} onChange={(e) => setFilters({ ...filters, sourceHealth: e.target.value })}>
              <option value="">All source health states</option>
              {Object.entries(SOURCE_HEALTH_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Event date from
            <input type="date" value={filters.dateFrom} onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })} />
          </label>
          <label>
            Event date to
            <input type="date" value={filters.dateTo} onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })} />
          </label>
        </div>
        <div className="pmpe-actions">
          <button type="button" className="pmpe-secondary" onClick={() => setFilters(EMPTY_FILTERS)}>
            Reset filters
          </button>
        </div>
        {dateRangeError && (
          <p role="alert" className="pmpe-issue">
            {dateRangeError}
          </p>
        )}
        <p role="status" aria-live="polite">
          {filteredContracts.length} contract series · {totalVisibleDocuments} document version(s) match the active filters.
        </p>

        {bundleState.issues.length > 0 && (
          <div className="pmpe-issue" aria-labelledby="pmpe-issues-heading">
            <h3 id="pmpe-issues-heading">Conflicting or invalid records held for review</h3>
            <ul>
              {bundleState.issues.map((issue, index) => (
                <li key={`${issue.id}:${issue.code}:${index}`}>
                  <strong>
                    {issue.id} · {issue.code}:
                  </strong>{' '}
                  {issue.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        {filteredContracts.length > 0 ? (
          <>
            <div className="pmpe-table-wrap" role="region" aria-label="Procurement lifecycle records table" tabIndex={0}>
              <table>
                <caption>
                  Linked procurement lifecycle records. Inferred joins and missing stages require direct verification against the issuing authority.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Contract &amp; Origin</th>
                    <th scope="col">Stage &amp; Document</th>
                    <th scope="col">Authority &amp; Location</th>
                    <th scope="col">Effective Period</th>
                    <th scope="col">Status &amp; Linkage</th>
                    <th scope="col">Provenance &amp; Verification</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredContracts.flatMap((contract) =>
                    contract.matchingDocuments.map((doc) => (
                      <tr key={`${doc.id}@${doc.version}`}>
                        <th scope="row">
                          <div>{contract.contractReference}</div>
                          <span className="pmpe-badge pmpe-badge-warn">{DATA_LAYERS[doc.recordOrigin] || doc.recordOrigin}</span>
                          {contract.derivedIndicators.hasMissingStage && (
                            <div className="pmpe-muted">
                              {contract.derivedIndicators.recordedStageCount}/{contract.derivedIndicators.totalStageCount} stages recorded
                            </div>
                          )}
                        </th>
                        <td>
                          <div>
                            <strong>{stageLabel(doc.stage)}</strong> · v{doc.version}
                          </div>
                          <div>
                            {doc.title} ({doc.referenceNumber})
                          </div>
                          <div>
                            Date: {doc.eventDate} · Value: {doc.amountInr == null ? 'Not supplied' : `INR ${doc.amountInr.toLocaleString('en-IN')}`}
                          </div>
                        </td>
                        <td>
                          <div>{doc.authority?.name || doc.authorityId}</div>
                          <div>
                            {[doc.location?.state, doc.location?.district, doc.location?.blockOrUlb, doc.location?.siteLabel].filter(Boolean).join(' · ')}
                          </div>
                        </td>
                        <td>
                          {doc.effectivePeriod
                            ? `${doc.effectivePeriod.label} (${doc.effectivePeriod.validFrom || 'unknown'} to ${doc.effectivePeriod.validTo || 'unknown'})`
                            : 'Not supplied'}
                        </td>
                        <td>
                          <div>Status: {doc.status?.code || 'unknown'}</div>
                          <span className={`pmpe-badge ${doc.linkType === 'inferred_reference' ? 'pmpe-badge-inferred' : ''}`}>
                            {doc.linkType === 'inferred_reference' ? 'Inferred join · unverified' : doc.linkType}
                          </span>
                          <div className="pmpe-muted">{doc.joinReason}</div>
                        </td>
                        <td>
                          <div>
                            <a href={doc.source.url} target="_blank" rel="noreferrer">
                              {doc.source.title} ↗
                            </a>
                          </div>
                          <div>Last verified: {doc.source.lastVerifiedDate} ({doc.sourceHealth.status})</div>
                          <div>Retrieved: {doc.source.retrievedAt}</div>
                          <div>Checksum: {doc.source.checksum || 'Unavailable'}</div>
                        </td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>

            {activeContract && (
              <div className="pmpe-card">
                <div className="pmpe-section-head">
                  <div>
                    <p className="pmpe-badge">{DATA_LAYERS.derived_indicator}</p>
                    <h3>
                      Contract timeline &amp; derived coverage: {activeContract.contractReference} — {activeContract.contractTitle}
                    </h3>
                  </div>
                  {filteredContracts.length > 1 && (
                    <label>
                      Inspect contract
                      <select
                        value={activeContract.contractReference}
                        onChange={(e) => setSelectedRef(e.target.value)}
                      >
                        {filteredContracts.map((c) => (
                          <option key={c.contractReference} value={c.contractReference}>
                            {c.contractReference}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                <p className="pmpe-muted">
                  {activeContract.derivedIndicators.recordedStageCount} of {activeContract.derivedIndicators.totalStageCount} core stages present in this bundle.{' '}
                  {activeContract.derivedIndicators.disclaimer}
                </p>

                <div className="pmpe-stages">
                  {Object.values(activeContract.stageCoverage).map((coverage) => (
                    <div
                      key={coverage.stage}
                      className={`pmpe-stage-box ${!coverage.recorded ? 'pmpe-stage-missing' : ''}`}
                    >
                      <strong>{stageLabel(coverage.stage)}</strong>
                      <div>
                        {coverage.recorded
                          ? `${coverage.count} record(s) · ${coverage.latestStatus}`
                          : 'Not publicly recorded'}
                      </div>
                      {coverage.hasInferred && <span className="pmpe-badge pmpe-badge-inferred">Contains inferred join</span>}
                      {!coverage.recorded && <p className="pmpe-muted">{coverage.note}</p>}
                    </div>
                  ))}
                </div>

                {activeContract.warnings.length > 0 && (
                  <div className="pmpe-issue">
                    <strong>Derived date &amp; source checks:</strong> {activeContract.warnings.join(' · ')}
                  </div>
                )}

                <ol className="pmpe-timeline">
                  {timelineItems.map((item) => (
                    <li key={item.id}>
                      {item.kind === 'document' ? (
                        <>
                          <strong>{item.date}</strong> · {stageLabel(item.stage)} · {item.title} (v{item.version}, ref {item.referenceNumber}) ·{' '}
                          <span className={`pmpe-badge ${item.linkType === 'inferred_reference' ? 'pmpe-badge-inferred' : ''}`}>
                            {item.linkType === 'inferred_reference' ? 'Inferred join · unverified' : item.linkType}
                          </span>{' '}
                          · verified {item.lastVerifiedDate} ({item.sourceHealth?.status}) ·{' '}
                          <a href={item.sourceUrl} target="_blank" rel="noreferrer">
                            Source ↗
                          </a>
                          {item.warnings.length > 0 && <div className="pmpe-muted">Flags: {item.warnings.join('; ')}</div>}
                        </>
                      ) : (
                        <>
                          <strong>Missing disclosure</strong> · {item.title} — {item.joinReason}
                        </>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </>
        ) : (
          <div className="pmpe-notice">
            <strong>No contract records loaded or matching.</strong> An empty table indicates no matching records in this view — it is never evidence of contract non-performance or delayed payment.
          </div>
        )}
      </section>

      <PublicSubmissionsSection auth={auth} today={today} />

      <footer>
        <h2>Retention, correction &amp; update workflow</h2>
        <p>
          Imported JSON bundles stay only in this page&apos;s memory and are cleared on navigation or refresh. Public source flags and moderated discrepancy submissions are retained with immutable revision/audit logs; records are corrected by appending new document versions or editorial status revisions rather than overwriting history. Official portal links are reviewed on a 90-day cadence (see <code>docs/issue-5613-procurement-milestone-payment-explorer.md</code>).
        </p>
      </footer>
    </main>
  );
}
