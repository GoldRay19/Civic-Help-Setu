/**
 * @file WorkflowPanels.jsx
 * @description Modular accessible panels for Authority Routing, Duplicate
 * Clustering, Status History & Draft Export, Official Sources Freshness
 * Directory, Gap/Correction Reporting, and Plain-Language Glossary (#7289).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ISSUE_TYPE_META,
  REVIEW_STATUS_META,
  ROAD_CLASS_META,
  STATE_PROFILES,
} from './catalog.js';
import {
  appendStatusEvent,
  buildCorrectionIssueDraft,
  buildEvidenceSummaryDraft,
  classifyRoadSafetyIssue,
  exportReportsCsv,
  exportReportsJson,
  getAllowedStatusTransitions,
  getEnrichedSources,
  resolveCompetentAuthority,
} from './engine.js';
import { cleanDisplayUrl } from './privacy.js';
import { DEFAULT_REFERENCE_DATE, validateCorrectionInput } from './schema.js';
import { GLOSSARY_TERMS } from './translations.js';

const FRESHNESS_BADGE = {
  verified: { text: 'Verified snapshot', cls: 'rsbw-tag--success' },
  stale: { text: 'Stale (>180d)', cls: 'rsbw-tag--warning' },
  conflicting: { text: 'Conflicting', cls: 'rsbw-tag--danger' },
  expired: { text: 'Expired', cls: 'rsbw-tag--danger' },
  unavailable: { text: 'Unavailable', cls: 'rsbw-tag--neutral' },
  missing: { text: 'Date missing', cls: 'rsbw-tag--warning' },
};

export function SourceCard({ source }) {
  const f = source.freshness || { status: 'missing', label: 'Unverified', safeUrl: '', warning: '' };
  const badge = FRESHNESS_BADGE[f.status] || FRESHNESS_BADGE.missing;
  const safeUrl = cleanDisplayUrl(f.safeUrl || source.url);

  return (
    <article className="rsbw-source-card">
      <div className="rsbw-source-top">
        <div>
          <h3>{source.title}</h3>
          <p className="rsbw-muted">
            {source.authority} · <strong>Jurisdiction:</strong> {source.jurisdiction}
          </p>
        </div>
        <div className="rsbw-badges">
          <span className={`rsbw-tag ${badge.cls}`}>{badge.text}</span>
          {source.dataKind === 'illustrative_edge_case' && (
            <span className="rsbw-tag rsbw-tag--neutral">Illustrative edge case</span>
          )}
        </div>
      </div>

      <p>{source.summary}</p>
      <dl className="rsbw-dl-inline">
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Not recorded'}</dd>
        </div>
        <div>
          <dt>Fees</dt>
          <dd>{source.feeNote || 'Not verified'}</dd>
        </div>
        <div>
          <dt>Deadlines / SLA</dt>
          <dd>{source.deadlineNote || 'Not verified'}</dd>
        </div>
      </dl>

      {f.warning && (
        <p className="rsbw-inline-warning" role="note">
          {f.warning}
        </p>
      )}

      {safeUrl ? (
        <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="rsbw-link">
          Open official HTTPS portal ({safeUrl})
        </a>
      ) : (
        <p className="rsbw-muted">No verified HTTPS link available — confirm via your District Collectorate or state portal.</p>
      )}
    </article>
  );
}

export function AuthorityRoutingPanel({ route, classification }) {
  return (
    <div className="rsbw-stack">
      {route.immediateEmergencyBanner && (
        <div className="rsbw-alert rsbw-alert--danger" role="alert">
          {route.immediateEmergencyBanner}
        </div>
      )}

      <section className="rsbw-card" aria-labelledby="rsbw-routing-heading">
        <div className="rsbw-card-head">
          <div>
            <h2 id="rsbw-routing-heading">Transparent Authority Routing</h2>
            <p className="rsbw-muted">
              Based on <strong>{route.stateName}</strong> · <strong>{route.roadClassLabel}</strong> · Rule snapshot {route.ruleVersion}
            </p>
          </div>
          <span className="rsbw-tag rsbw-tag--info">{route.roadShortCode}</span>
        </div>

        <div className="rsbw-route-box">
          <h3>Primary Competent Authority</h3>
          <p className="rsbw-route-primary">{route.primaryAuthority}</p>
          <p className="rsbw-muted"><strong>Engineering domain:</strong> {route.issueDomain}</p>
          {route.secondaryAuthorities.length > 0 && (
            <div>
              <strong>Coordinating / Secondary Agencies:</strong>
              <ul>
                {route.secondaryAuthorities.map((agency) => (
                  <li key={agency}>{agency}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <dl className="rsbw-dl-grid">
          <div>
            <dt>Roadside ownership clues</dt>
            <dd>{route.ownershipMarkers}</dd>
          </div>
          <div>
            <dt>Ownership caveat</dt>
            <dd>{route.ownershipCaveat}</dd>
          </div>
          <div>
            <dt>Fees</dt>
            <dd>{route.feeNote}</dd>
          </div>
          <div>
            <dt>Response deadline / SLA</dt>
            <dd>{route.deadlineNote}</dd>
          </div>
        </dl>

        {route.jurisdictionWarning && (
          <div className="rsbw-alert rsbw-alert--warning" role="note">
            <strong>Jurisdiction caveat:</strong> {route.jurisdictionWarning}
          </div>
        )}
        <p className="rsbw-muted">{route.stateGrievanceNote}</p>
      </section>

      <section className="rsbw-card" aria-labelledby="rsbw-classification-heading">
        <div className="rsbw-card-head">
          <h2 id="rsbw-classification-heading">Issue Classification &amp; Blackspot Separation</h2>
          <span className={`rsbw-tag ${classification.priorityTier === 'immediate_life_safety' ? 'rsbw-tag--danger' : classification.priorityTier === 'elevated_recurring_pattern' ? 'rsbw-tag--warning' : 'rsbw-tag--neutral'}`}>
            {classification.priorityLabel}
          </span>
        </div>
        <p><strong>Category:</strong> {classification.issueLabel} ({classification.code})</p>
        <p><strong>Recommended evidence:</strong> {classification.recommendedEvidence}</p>
        <p><strong>Typical engineering countermeasures:</strong> {classification.typicalInterventions}</p>
        <div className="rsbw-alert rsbw-alert--info" role="note">
          <strong>Not an official blackspot declaration:</strong> {classification.blackspotDisclaimer}
        </div>
      </section>

      <section className="rsbw-card" aria-labelledby="rsbw-escalation-heading">
        <h2 id="rsbw-escalation-heading">Escalation Ladder</h2>
        <ol className="rsbw-ladder">
          {route.escalationLadder.map((item) => (
            <li key={item.step}>
              <h3>Step {item.step}: {item.level}</h3>
              <p><strong>When:</strong> {item.when}</p>
              <p><strong>Action:</strong> {item.action}</p>
              <p className="rsbw-muted">{item.caveat}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="rsbw-card" aria-labelledby="rsbw-route-sources-heading">
        <h2 id="rsbw-route-sources-heading">Linked Official Sources for This Route</h2>
        <div className="rsbw-source-list">
          {route.sources.map((src) => (
            <SourceCard key={src.id} source={src} />
          ))}
        </div>
      </section>
    </div>
  );
}

export function DuplicateClustersPanel({
  clusterSummary,
  radiusMeters,
  onRadiusChange,
  onResetSamples,
}) {
  return (
    <div className="rsbw-stack">
      <section className="rsbw-card">
        <div className="rsbw-card-head">
          <div>
            <h2>Duplicate Clustering Explorer</h2>
            <p className="rsbw-muted">
              Groups nearby mapped reports within the chosen radius without deleting or silently merging distinct defects or conflicting road owners.
            </p>
          </div>
          <div className="rsbw-field rsbw-radius-field">
            <label htmlFor="rsbw-cluster-radius">Cluster radius (meters)</label>
            <input
              id="rsbw-cluster-radius"
              type="range"
              min="50"
              max="500"
              step="25"
              value={radiusMeters}
              onChange={(e) => onRadiusChange(Number(e.target.value))}
            />
            <span className="rsbw-muted"><strong>{radiusMeters} m</strong></span>
          </div>
        </div>

        <div className="rsbw-kpi-row">
          <div className="rsbw-kpi">
            <span className="rsbw-kpi-val">{clusterSummary.totalReports}</span>
            <span className="rsbw-kpi-lbl">Total reports inspected</span>
          </div>
          <div className="rsbw-kpi">
            <span className="rsbw-kpi-val">{clusterSummary.duplicateClusterCount}</span>
            <span className="rsbw-kpi-lbl">Multi-report clusters</span>
          </div>
          <div className="rsbw-kpi">
            <span className="rsbw-kpi-val">{clusterSummary.unmapped.length}</span>
            <span className="rsbw-kpi-lbl">Unmapped (manual review)</span>
          </div>
        </div>

        {clusterSummary.totalReports === 0 ? (
          <EmptyState
            title="No reports to cluster yet"
            message="Add a local observation on the Map & Report tab or turn on illustrative sample reports to preview duplicate clustering."
            actionLabel="Enable illustrative samples"
            onAction={onResetSamples}
          />
        ) : (
          <div className="rsbw-stack">
            {clusterSummary.clusters.map((cluster) => (
              <article key={cluster.clusterId} className="rsbw-subcard">
                <div className="rsbw-source-top">
                  <h3>
                    {cluster.clusterId} · {cluster.count} report{cluster.count === 1 ? '' : 's'}
                  </h3>
                  <div className="rsbw-badges">
                    {cluster.isDuplicateCandidate ? (
                      <span className={`rsbw-tag ${cluster.needsManualReview ? 'rsbw-tag--warning' : 'rsbw-tag--info'}`}>
                        {cluster.needsManualReview ? 'Manual review required' : 'Likely duplicate zone'}
                      </span>
                    ) : (
                      <span className="rsbw-tag rsbw-tag--neutral">Isolated location</span>
                    )}
                    {cluster.hasRoadClassConflict && (
                      <span className="rsbw-tag rsbw-tag--danger">Owner conflict</span>
                    )}
                  </div>
                </div>
                <p className="rsbw-muted">
                  Center: {cluster.center.lat}, {cluster.center.lng} · Max spread: {cluster.maxDistanceMeters} m · Radius: {cluster.radiusMeters} m
                </p>
                <p>{cluster.guidance}</p>
                <ul className="rsbw-member-list">
                  {cluster.members.map((m) => (
                    <li key={m.id}>
                      <strong>{m.title || m.locationLabel}</strong>
                      {' — '}
                      <span>{ROAD_CLASS_META[m.roadClass]?.shortCode || m.roadClass}</span>
                      {' · '}
                      <span>{ISSUE_TYPE_META[m.issueType]?.code || m.issueType}</span>
                      {m.dataKind === 'illustrative_edge_case' && (
                        <span className="rsbw-tag rsbw-tag--neutral">Sample</span>
                      )}
                    </li>
                  ))}
                </ul>
              </article>
            ))}

            {clusterSummary.unmapped.length > 0 && (
              <div className="rsbw-alert rsbw-alert--warning" role="note">
                <h3>Reports Missing GPS Coordinates (Manual Duplicate Check Required)</h3>
                <p>These reports were not dropped or force-matched. Compare their landmarks and chainage manually:</p>
                <ul>
                  {clusterSummary.unmapped.map((m) => (
                    <li key={m.id}>
                      <strong>{m.title || m.locationLabel}</strong> — {m.locationLabel}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export function StatusHistoryPanel({
  reports,
  clusterSummary,
  referenceDate,
  onUpdateReport,
  onDeleteReport,
}) {
  const [selectedId, setSelectedId] = useState(reports[0]?.id || '');
  const [eventStatus, setEventStatus] = useState('');
  const [entryRole, setEntryRole] = useState('citizen_observation');
  const [eventDate, setEventDate] = useState(referenceDate || DEFAULT_REFERENCE_DATE);
  const [eventNote, setEventNote] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [copyMessage, setCopyMessage] = useState('');

  const activeReport = useMemo(
    () => reports.find((r) => r.id === selectedId) || reports[0] || null,
    [reports, selectedId]
  );

  const allowedNext = useMemo(
    () => (activeReport ? getAllowedStatusTransitions(activeReport.status) : []),
    [activeReport]
  );

  const activeRoute = useMemo(
    () =>
      activeReport
        ? resolveCompetentAuthority({
            stateId: activeReport.stateId,
            roadClass: activeReport.roadClass,
            issueType: activeReport.issueType,
            immediateHazard: activeReport.immediateHazard,
            referenceDate,
          })
        : null,
    [activeReport, referenceDate]
  );

  const activeCluster = useMemo(() => {
    if (!activeReport) return null;
    return (
      clusterSummary.clusters.find((c) => c.memberIds.includes(activeReport.id)) || null
    );
  }, [activeReport, clusterSummary]);

  const draftText = useMemo(
    () => (activeReport ? buildEvidenceSummaryDraft(activeReport, activeRoute, activeCluster) : ''),
    [activeReport, activeRoute, activeCluster]
  );

  if (!activeReport) {
    return (
      <section className="rsbw-card">
        <h2>Status History &amp; Engineering Review Log</h2>
        <EmptyState
          title="No reports recorded yet"
          message="Create a local observation in the Map & Report tab (or enable illustrative sample reports) to track status history and generate a privacy-safe filing draft."
        />
      </section>
    );
  }

  const effectiveNextStatus = allowedNext.includes(eventStatus)
    ? eventStatus
    : allowedNext[0] || '';
  const isSample = activeReport.dataKind === 'illustrative_edge_case';

  const handleAppend = (e) => {
    e.preventDefault();
    if (isSample) {
      setFeedback({
        type: 'error',
        message: 'Illustrative sample records are read-only. Create a local draft in Map & Report to log your own status updates.',
      });
      return;
    }
    const res = appendStatusEvent(activeReport, {
      status: effectiveNextStatus,
      entryRole,
      date: eventDate,
      note: eventNote,
      evidenceUrl: evidenceUrl.trim(),
    });
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error });
      return;
    }
    onUpdateReport(res.report);
    setEventNote('');
    setEvidenceUrl('');
    setFeedback({ type: 'success', message: 'Status event appended to local history.' });
  };

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draftText);
      setCopyMessage('Privacy-safe draft copied. Submit manually on the official authority portal.');
    } catch {
      setCopyMessage('Clipboard unavailable — select and copy the text box below.');
    }
  };

  const handleDownload = (content, filename, mime) => {
    try {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setCopyMessage('Download unavailable in this browser environment.');
    }
  };

  return (
    <div className="rsbw-stack">
      <section className="rsbw-card">
        <div className="rsbw-card-head">
          <div>
            <h2>Status History &amp; Engineering Review Log</h2>
            <p className="rsbw-muted">
              Separates citizen observations from official records logged. Export only redacted JSON/CSV summaries.
            </p>
          </div>
          <div className="rsbw-btn-row">
            <button
              type="button"
              className="rsbw-btn rsbw-btn--ghost"
              onClick={() =>
                handleDownload(
                  exportReportsJson(reports, referenceDate),
                  'road-safety-blackspot-observations.json',
                  'application/json'
                )
              }
            >
              Export Redacted JSON
            </button>
            <button
              type="button"
              className="rsbw-btn rsbw-btn--ghost"
              onClick={() =>
                handleDownload(
                  exportReportsCsv(reports),
                  'road-safety-blackspot-observations.csv',
                  'text/csv'
                )
              }
            >
              Export Safe CSV
            </button>
          </div>
        </div>

        <div className="rsbw-field">
          <label htmlFor="rsbw-select-report">Select report</label>
          <select
            id="rsbw-select-report"
            value={activeReport.id}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setFeedback(null);
            }}
          >
            {reports.map((r) => (
              <option key={r.id} value={r.id}>
                {r.dataKind === 'illustrative_edge_case' ? '[Sample] ' : '[Local] '}
                {r.title || r.locationLabel}
              </option>
            ))}
          </select>
        </div>

        <div className="rsbw-subcard">
          <div className="rsbw-source-top">
            <h3>{activeReport.title || activeReport.locationLabel}</h3>
            <div className="rsbw-badges">
              <span className="rsbw-tag rsbw-tag--info">
                {REVIEW_STATUS_META[activeReport.status]?.label || activeReport.status}
              </span>
              {isSample && <span className="rsbw-tag rsbw-tag--neutral">Read-only sample</span>}
            </div>
          </div>
          <p className="rsbw-muted">
            {activeReport.locationLabel} · {ROAD_CLASS_META[activeReport.roadClass]?.label} ·{' '}
            {classifyRoadSafetyIssue({ issueType: activeReport.issueType }).engineeringDomain}
          </p>
          {!isSample && (
            <button
              type="button"
              className="rsbw-btn rsbw-btn--danger-ghost"
              onClick={() => {
                onDeleteReport(activeReport.id);
                setFeedback({ type: 'success', message: 'Local draft removed.' });
              }}
            >
              Delete local draft
            </button>
          )}
        </div>

        <ol className="rsbw-timeline" aria-label="Status history timeline">
          {(activeReport.history || []).map((ev) => (
            <li key={ev.id} className="rsbw-timeline-item">
              <div className="rsbw-badges">
                <strong>{REVIEW_STATUS_META[ev.status]?.label || ev.status}</strong>
                <span className={`rsbw-tag ${ev.entryRole === 'official_record_logged' ? 'rsbw-tag--success' : 'rsbw-tag--neutral'}`}>
                  {ev.entryRole === 'official_record_logged' ? 'Official record logged' : 'Citizen observation'}
                </span>
                <span className="rsbw-muted">{ev.date}</span>
              </div>
              <p>{ev.note}</p>
              {ev.evidenceUrl && cleanDisplayUrl(ev.evidenceUrl) && (
                <a
                  href={cleanDisplayUrl(ev.evidenceUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rsbw-link"
                >
                  Official record link ({cleanDisplayUrl(ev.evidenceUrl)})
                </a>
              )}
            </li>
          ))}
        </ol>

        {!isSample && allowedNext.length > 0 && (
          <form onSubmit={handleAppend} className="rsbw-form rsbw-subcard" noValidate>
            <h3>Append Status Update</h3>
            <div className="rsbw-field-row">
              <div className="rsbw-field">
                <label htmlFor="rsbw-next-status">Next stage</label>
                <select
                  id="rsbw-next-status"
                  value={effectiveNextStatus}
                  onChange={(e) => setEventStatus(e.target.value)}
                >
                  {allowedNext.map((key) => (
                    <option key={key} value={key}>
                      {REVIEW_STATUS_META[key]?.label || key}
                    </option>
                  ))}
                </select>
              </div>
              <div className="rsbw-field">
                <label htmlFor="rsbw-entry-role">Source role</label>
                <select
                  id="rsbw-entry-role"
                  value={entryRole}
                  onChange={(e) => setEntryRole(e.target.value)}
                >
                  <option value="citizen_observation">Citizen observation</option>
                  <option value="official_record_logged">Official record logged</option>
                </select>
              </div>
              <div className="rsbw-field">
                <label htmlFor="rsbw-event-date">Date</label>
                <input
                  id="rsbw-event-date"
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
              </div>
            </div>
            <div className="rsbw-field">
              <label htmlFor="rsbw-event-note">Factual note *</label>
              <input
                id="rsbw-event-note"
                type="text"
                value={eventNote}
                onChange={(e) => setEventNote(e.target.value)}
                placeholder="e.g. Submitted summary at PWD division office; keep personal IDs private"
              />
            </div>
            <div className="rsbw-field">
              <label htmlFor="rsbw-event-url">Optional official HTTPS notice URL</label>
              <input
                id="rsbw-event-url"
                type="url"
                value={evidenceUrl}
                onChange={(e) => setEvidenceUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
            {feedback && (
              <div className={`rsbw-alert ${feedback.type === 'success' ? 'rsbw-alert--success' : 'rsbw-alert--danger'}`} role="status">
                {feedback.message}
              </div>
            )}
            <button type="submit" className="rsbw-btn rsbw-btn--primary">
              Add Status Entry
            </button>
          </form>
        )}

        <div className="rsbw-subcard">
          <div className="rsbw-card-head">
            <div>
              <h3>Privacy-Safe Manual Filing Draft</h3>
              <p className="rsbw-muted">Not submitted automatically. Review and paste into the official portal yourself.</p>
            </div>
            <button type="button" className="rsbw-btn rsbw-btn--primary" onClick={handleCopyDraft}>
              Copy Draft
            </button>
          </div>
          {copyMessage && <p className="rsbw-muted" role="status">{copyMessage}</p>}
          <textarea readOnly rows={14} value={draftText} className="rsbw-draft-box" aria-label="Privacy-safe manual filing draft" />
        </div>
      </section>
    </div>
  );
}

export function SourcesDirectoryPanel({ referenceDate }) {
  const [filter, setFilter] = useState('all');
  const allSources = useMemo(() => getEnrichedSources(referenceDate), [referenceDate]);

  const filtered = useMemo(() => {
    if (filter === 'all') return allSources;
    if (filter === 'caveats') return allSources.filter((s) => !s.freshness.isReliable);
    return allSources.filter((s) => s.freshness.status === filter);
  }, [allSources, filter]);

  return (
    <section className="rsbw-card">
      <div className="rsbw-card-head">
        <div>
          <h2>Official Sources &amp; Freshness Audit</h2>
          <p className="rsbw-muted">
            Every portal, statutory reference, fee note, and deadline note shows jurisdiction and last-verified date (checked against {referenceDate}).
          </p>
        </div>
        <div className="rsbw-field">
          <label htmlFor="rsbw-source-filter">Filter sources</label>
          <select id="rsbw-source-filter" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All sources ({allSources.length})</option>
            <option value="verified">Verified snapshot only</option>
            <option value="caveats">Stale, missing, conflicting, expired &amp; unavailable</option>
            <option value="stale">Stale (&gt;180 days)</option>
            <option value="conflicting">Conflicting</option>
            <option value="expired">Expired</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No sources match this filter"
          message="Switch back to All sources to view the full official reference list."
          actionLabel="Show all sources"
          onAction={() => setFilter('all')}
        />
      ) : (
        <div className="rsbw-source-list">
          {filtered.map((src) => (
            <SourceCard key={src.id} source={src} />
          ))}
        </div>
      )}
    </section>
  );
}

export function CorrectionDraftPanel({ defaultStateId }) {
  const [issueKind, setIssueKind] = useState('stale_link');
  const [stateId, setStateId] = useState(defaultStateId || 'OTHER');
  const [sourceId, setSourceId] = useState('');
  const [suggestedUrl, setSuggestedUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState({});
  const [draft, setDraft] = useState('');

  const handleBuild = (e) => {
    e.preventDefault();
    const res = validateCorrectionInput({ issueKind, summary, suggestedUrl });
    setErrors(res.errors);
    if (!res.valid) {
      setDraft('');
      return;
    }
    setDraft(buildCorrectionIssueDraft({ issueKind, stateId, sourceId, summary, suggestedUrl }));
  };

  return (
    <section className="rsbw-card">
      <h2>Report Missing, Stale, or Conflicting Official Data</h2>
      <p className="rsbw-muted">
        Generates a sanitized issue draft with personal data redacted. Do not include victim details, FIRs, or phone numbers.
      </p>
      <form onSubmit={handleBuild} noValidate className="rsbw-form">
        <div className="rsbw-field-row">
          <div className="rsbw-field">
            <label htmlFor="rsbw-corr-kind">Issue type</label>
            <select id="rsbw-corr-kind" value={issueKind} onChange={(e) => setIssueKind(e.target.value)}>
              <option value="stale_link">Stale or broken official link</option>
              <option value="missing_state_portal">Missing state/ULB portal</option>
              <option value="conflicting_jurisdiction">Conflicting agency ownership</option>
              <option value="expired_circular">Expired circular or notice</option>
              <option value="fee_or_sla_update">Verified fee or SLA update</option>
            </select>
          </div>
          <div className="rsbw-field">
            <label htmlFor="rsbw-corr-state">State / UT</label>
            <select id="rsbw-corr-state" value={stateId} onChange={(e) => setStateId(e.target.value)}>
              {STATE_PROFILES.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="rsbw-field-row">
          <div className="rsbw-field">
            <label htmlFor="rsbw-corr-source">Affected source ID (optional)</label>
            <input
              id="rsbw-corr-source"
              type="text"
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
              placeholder="e.g. src-up-pwd"
            />
          </div>
          <div className="rsbw-field">
            <label htmlFor="rsbw-corr-url">Suggested official HTTPS URL (optional)</label>
            <input
              id="rsbw-corr-url"
              type="url"
              value={suggestedUrl}
              onChange={(e) => setSuggestedUrl(e.target.value)}
              placeholder="https://..."
              aria-invalid={Boolean(errors.suggestedUrl)}
            />
            {errors.suggestedUrl && <span className="rsbw-error" role="alert">{errors.suggestedUrl}</span>}
          </div>
        </div>
        <div className="rsbw-field">
          <label htmlFor="rsbw-corr-summary">Summary of gap or update *</label>
          <textarea
            id="rsbw-corr-summary"
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe what moved, expired, or conflicts."
            aria-invalid={Boolean(errors.summary)}
          />
          {errors.summary && <span className="rsbw-error" role="alert">{errors.summary}</span>}
        </div>
        <button type="submit" className="rsbw-btn rsbw-btn--primary">
          Generate Sanitized Issue Draft
        </button>
      </form>
      {draft && (
        <div className="rsbw-subcard">
          <h3>Sanitized Draft Output</h3>
          <textarea readOnly rows={10} value={draft} className="rsbw-draft-box" aria-label="Sanitized correction issue draft" />
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="rsbw-card">
      <h2>Plain-Language Road Safety Glossary</h2>
      <p className="rsbw-muted">
        Clear definitions to help citizens, residents’ associations, and reviewers speak the same engineering language.
      </p>
      <dl className="rsbw-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="rsbw-glossary-item">
            <dt>{item.term}</dt>
            <dd>{item.plain}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
