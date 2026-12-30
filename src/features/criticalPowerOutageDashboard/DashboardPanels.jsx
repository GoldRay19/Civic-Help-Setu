/**
 * Tab panels for the Critical Public-Service Power Outage Reporting &
 * Restoration Communication Dashboard (#8349).
 *
 * All dynamic values render strictly as React plain text (never raw HTML).
 */

import { useState } from 'react';
import {
  ALLOWED_STATUS_TRANSITIONS,
  ASSISTIVE_EQUIPMENT_GUIDANCE,
  EMERGENCY_SUPPORT_LINKS,
  INCIDENT_CATEGORIES,
  OFFICIAL_SOURCES,
  SERVICE_AREAS,
  STATUS_LABELS,
  UTILITIES,
  VERIFICATION_LABELS,
} from './catalog.js';
import {
  buildOfflinePlainTextSummary,
  evaluateEscalationStatus,
  resolveUtilityRouting,
} from './engine.js';
import {
  checkOutagePermission,
  readProtectedReportDetails,
} from './permissions.js';
import { safeOfficialUrl } from './privacy.js';

function verificationBadgeClass(state) {
  if (state === 'verified_official') return 'cpod-badge cpod-badge--verified';
  if (state === 'utility_advisory') return 'cpod-badge cpod-badge--advisory';
  if (state === 'corroborated') return 'cpod-badge cpod-badge--warning';
  return 'cpod-badge cpod-badge--danger';
}

function areaLabel(areaId) {
  return SERVICE_AREAS.find((a) => a.id === areaId)?.label || areaId;
}

function categoryLabel(categories, catId) {
  return categories.find((c) => c.id === catId)?.shortLabel || catId;
}

function utilityName(utilityId) {
  return UTILITIES.find((u) => u.id === utilityId)?.shortName || utilityId || 'Unassigned utility';
}

export function PublicDashboardPanel({
  view,
  categories,
  filters,
  onFiltersChange,
}) {
  const [showOfflineSummary, setShowOfflineSummary] = useState(false);

  return (
    <div>
      <section className="cpod-section" aria-labelledby="cpod-public-updates-heading">
        <h2 id="cpod-public-updates-heading">Verified outage notices &amp; utility updates</h2>
        <p>
          Every public update displays its <strong>source</strong>, <strong>timestamp</strong>,{' '}
          <strong>confidence level</strong>, and <strong>verification state</strong>. Unverified
          reports are separated and cannot publish restoration ETAs.
        </p>

        <div className="cpod-filters">
          <div className="cpod-field">
            <label htmlFor="cpod-filter-area">Service area</label>
            <select
              id="cpod-filter-area"
              className="cpod-select"
              value={filters.areaId}
              onChange={(e) => onFiltersChange({ ...filters, areaId: e.target.value })}
            >
              <option value="ALL">All areas</option>
              {SERVICE_AREAS.map((area) => (
                <option key={area.id} value={area.id}>{area.label}</option>
              ))}
            </select>
          </div>

          <div className="cpod-field">
            <label htmlFor="cpod-filter-verification">Verification state</label>
            <select
              id="cpod-filter-verification"
              className="cpod-select"
              value={filters.verificationState}
              onChange={(e) => onFiltersChange({ ...filters, verificationState: e.target.value })}
            >
              <option value="ALL">All states</option>
              {Object.entries(VERIFICATION_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          <div className="cpod-field">
            <label htmlFor="cpod-filter-search">Search feeder, area, or source</label>
            <input
              id="cpod-filter-search"
              type="search"
              className="cpod-input"
              placeholder="e.g. N12-B, pumping, DISCOM"
              value={filters.search}
              onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
            />
          </div>
        </div>

        <div className="cpod-actions">
          <button
            type="button"
            className="cpod-btn"
            onClick={() => setShowOfflineSummary((prev) => !prev)}
            aria-expanded={showOfflineSummary}
          >
            {showOfflineSummary ? 'Hide offline text summary' : 'View low-bandwidth text summary'}
          </button>
        </div>

        {showOfflineSummary && (
          <pre className="cpod-pre" aria-label="Offline plain-text outage summary">
            {buildOfflinePlainTextSummary(view)}
          </pre>
        )}

        {view.updates.length === 0 ? (
          <p className="cpod-callout cpod-callout--info">
            No outage updates match the current filters.
          </p>
        ) : (
          <div className="cpod-grid">
            {view.updates.map((upd) => {
              const safeUrl = safeOfficialUrl(upd.sourceUrl);
              return (
                <article key={upd.id} className="cpod-card">
                  <div className="cpod-meta-row">
                    <span className={verificationBadgeClass(upd.verificationState)}>
                      {VERIFICATION_LABELS[upd.verificationState] || upd.verificationState}
                    </span>
                    <span className="cpod-badge cpod-badge--advisory">
                      Confidence: {upd.confidence}
                    </span>
                    {upd.feederId && <span>Feeder: {upd.feederId}</span>}
                  </div>
                  <h3>{upd.title}</h3>
                  <p style={{ margin: 0 }}>{upd.summary}</p>
                  <div className="cpod-meta-row">
                    <span><strong>Area:</strong> {areaLabel(upd.areaId)}</span>
                    <span><strong>Source:</strong> {upd.sourceLabel}</span>
                    <span><strong>Timestamp:</strong> {upd.timestamp}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.85rem' }}>
                    <strong>Restoration status:</strong> {upd.restorationNote}
                  </p>
                  {safeUrl && (
                    <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                      Official portal reference
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="cpod-section" aria-labelledby="cpod-grouped-areas-heading">
        <h2 id="cpod-grouped-areas-heading">Affected service areas (grouped reports)</h2>
        <p>
          Reports are clustered by service area and public feeder ID (when publicly available) so
          utility desks can link duplicate observations to a common incident.
        </p>
        <div className="cpod-grid">
          {view.groupedAreas.map((group) => (
            <article key={group.groupKey} className="cpod-card">
              <div className="cpod-meta-row">
                <span className={group.hasCriticalImpact ? 'cpod-badge cpod-badge--danger' : 'cpod-badge cpod-badge--warning'}>
                  Severity weight: {group.maxSeverityWeight}/5
                </span>
                <span>{group.reportCount} report(s)</span>
                {group.unlinkedCount > 0 && (
                  <span className="cpod-badge cpod-badge--warning">{group.unlinkedCount} unlinked</span>
                )}
              </div>
              <h3>{group.areaLabel}</h3>
              <p style={{ margin: 0, fontSize: '0.88rem' }}>
                <strong>Feeder:</strong>{' '}
                {group.feederId || 'Public feeder mapping unavailable — grouped by area'}
              </p>
              <p style={{ margin: 0, fontSize: '0.86rem' }}>
                <strong>Impacted services:</strong>{' '}
                {group.serviceImpactIds.map((id) => categoryLabel(categories, id)).join(', ')}
              </p>
              <p style={{ margin: 0, fontSize: '0.82rem' }}>
                <strong>Linked incidents:</strong>{' '}
                {group.linkedIncidentIds.length > 0 ? group.linkedIncidentIds.join(', ') : 'None yet'}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ReportOutagePanel({ categories, onSubmitReport }) {
  const [draft, setDraft] = useState({
    areaId: SERVICE_AREAS[0].id,
    feederId: SERVICE_AREAS[0].feeders[0]?.id || '',
    incidentCategoryId: INCIDENT_CATEGORIES[0].id,
    serviceImpactIds: ['health_centre'],
    durationMinutes: '60',
    landmarkSummary: '',
    evidenceFileName: '',
    evidenceMimeType: 'image/jpeg',
    evidenceSizeBytes: '250000',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    safetyConfirmed: false,
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [warnings, setWarnings] = useState([]);
  const [successMsg, setSuccessMsg] = useState('');

  const selectedArea = SERVICE_AREAS.find((a) => a.id === draft.areaId);
  const routingPreview = resolveUtilityRouting({
    areaId: draft.areaId,
    incidentCategoryId: draft.incidentCategoryId,
    serviceImpactIds: draft.serviceImpactIds,
    categories,
  });

  function toggleImpact(catId) {
    setDraft((prev) => {
      const exists = prev.serviceImpactIds.includes(catId);
      const next = exists
        ? prev.serviceImpactIds.filter((id) => id !== catId)
        : [...prev.serviceImpactIds, catId];
      return { ...prev, serviceImpactIds: next };
    });
  }

  function handleAreaChange(nextAreaId) {
    const area = SERVICE_AREAS.find((a) => a.id === nextAreaId);
    setDraft((prev) => ({
      ...prev,
      areaId: nextAreaId,
      feederId: area?.feederPubliclyAvailable ? area.feeders[0]?.id || '' : '',
    }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    setSuccessMsg('');
    const result = onSubmitReport({
      ...draft,
      durationMinutes: Number(draft.durationMinutes),
      evidenceSizeBytes: Number(draft.evidenceSizeBytes || 0),
    });
    if (!result.ok) {
      setFieldErrors(result.fieldErrors || {});
      setWarnings(result.warnings || []);
      return;
    }
    setFieldErrors({});
    setWarnings(result.warnings || []);
    setSuccessMsg(
      `Outage report ${result.report.id} recorded locally as unverified until reviewed by ${routingPreview.utility?.name || 'the utility desk'}. Private contact details and evidence metadata are hidden from public views.`,
    );
    setDraft((prev) => ({
      ...prev,
      landmarkSummary: '',
      evidenceFileName: '',
      contactName: '',
      contactPhone: '',
      contactEmail: '',
      safetyConfirmed: false,
    }));
  }

  return (
    <section className="cpod-section" aria-labelledby="cpod-report-heading">
      <h2 id="cpod-report-heading">Location-aware outage report</h2>
      <p>
        Reports start as <strong>unverified</strong> in this browser preview. Personal contact
        details and uploaded evidence metadata are access-controlled and never shown on the public
        dashboard.
      </p>

      <div className="cpod-callout cpod-callout--info">
        <strong>Routing preview:</strong>{' '}
        {routingPreview.utility?.name || 'Use national helpline 1912'}
        {routingPreview.departments.length > 0 && (
          <> · Coordinating departments: {routingPreview.departments.map((d) => d.name).join(', ')}</>
        )}
      </div>

      {successMsg && (
        <div role="status" className="cpod-callout cpod-callout--success">{successMsg}</div>
      )}
      {warnings.length > 0 && (
        <div role="alert" className="cpod-callout cpod-callout--warning">
          {warnings.join(' ')}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="cpod-filters">
          <div className="cpod-field">
            <label htmlFor="cpod-rpt-area">Affected service area</label>
            <select
              id="cpod-rpt-area"
              className="cpod-select"
              value={draft.areaId}
              aria-invalid={Boolean(fieldErrors.areaId)}
              aria-describedby={fieldErrors.areaId ? 'cpod-rpt-area-err' : undefined}
              onChange={(e) => handleAreaChange(e.target.value)}
            >
              {SERVICE_AREAS.map((area) => (
                <option key={area.id} value={area.id}>{area.label}</option>
              ))}
            </select>
            {fieldErrors.areaId && <span id="cpod-rpt-area-err" className="cpod-field-error">{fieldErrors.areaId}</span>}
          </div>

          <div className="cpod-field">
            <label htmlFor="cpod-rpt-feeder">Public feeder (where available)</label>
            {selectedArea?.feederPubliclyAvailable ? (
              <select
                id="cpod-rpt-feeder"
                className="cpod-select"
                value={draft.feederId}
                onChange={(e) => setDraft((prev) => ({ ...prev, feederId: e.target.value }))}
              >
                <option value="">Not sure / unspecified</option>
                {selectedArea.feeders.map((f) => (
                  <option key={f.id} value={f.id}>{f.label}</option>
                ))}
              </select>
            ) : (
              <p className="cpod-callout cpod-callout--warning" style={{ margin: 0, fontSize: '0.84rem' }}>
                {selectedArea?.feederUnavailableNote || 'Public feeder mapping is not available for this ward.'}
              </p>
            )}
          </div>

          <div className="cpod-field">
            <label htmlFor="cpod-rpt-category">Incident category</label>
            <select
              id="cpod-rpt-category"
              className="cpod-select"
              value={draft.incidentCategoryId}
              aria-invalid={Boolean(fieldErrors.incidentCategoryId)}
              onChange={(e) => setDraft((prev) => ({ ...prev, incidentCategoryId: e.target.value }))}
            >
              {INCIDENT_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.label}</option>
              ))}
            </select>
          </div>

          <div className="cpod-field">
            <label htmlFor="cpod-rpt-duration">Outage duration (minutes)</label>
            <input
              id="cpod-rpt-duration"
              type="number"
              min="1"
              max="43200"
              className="cpod-input"
              value={draft.durationMinutes}
              aria-invalid={Boolean(fieldErrors.durationMinutes)}
              aria-describedby={fieldErrors.durationMinutes ? 'cpod-rpt-dur-err' : undefined}
              onChange={(e) => setDraft((prev) => ({ ...prev, durationMinutes: e.target.value }))}
            />
            {fieldErrors.durationMinutes && <span id="cpod-rpt-dur-err" className="cpod-field-error">{fieldErrors.durationMinutes}</span>}
          </div>
        </div>

        <fieldset style={{ border: '1px solid var(--cpod-border)', borderRadius: 8, padding: '0.75rem', marginBottom: '0.9rem' }}>
          <legend style={{ fontWeight: 600, fontSize: '0.9rem' }}>Affected service-impact categories</legend>
          <div className="cpod-checkbox-group">
            {categories.map((cat) => (
              <label key={cat.id} className="cpod-checkbox-label">
                <input
                  type="checkbox"
                  checked={draft.serviceImpactIds.includes(cat.id)}
                  onChange={() => toggleImpact(cat.id)}
                />
                <span>{cat.shortLabel} (w{cat.severityWeight})</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="cpod-field" style={{ marginBottom: '0.9rem' }}>
          <label htmlFor="cpod-rpt-landmark">Public landmark / outage description (no house numbers, phone, or DIY wiring instructions)</label>
          <textarea
            id="cpod-rpt-landmark"
            rows={3}
            className="cpod-textarea"
            value={draft.landmarkSummary}
            aria-invalid={Boolean(fieldErrors.landmarkSummary)}
            aria-describedby={fieldErrors.landmarkSummary ? 'cpod-rpt-landmark-err' : undefined}
            placeholder="Example: Main market junction near bus shelter without supply since morning."
            onChange={(e) => setDraft((prev) => ({ ...prev, landmarkSummary: e.target.value }))}
          />
          {fieldErrors.landmarkSummary && (
            <span id="cpod-rpt-landmark-err" className="cpod-field-error">{fieldErrors.landmarkSummary}</span>
          )}
        </div>

        <fieldset style={{ border: '1px solid var(--cpod-border)', borderRadius: 8, padding: '0.75rem', marginBottom: '0.9rem' }}>
          <legend style={{ fontWeight: 600, fontSize: '0.9rem' }}>
            Restricted supporting evidence &amp; private contact (access-controlled)
          </legend>
          <div className="cpod-filters" style={{ marginBottom: 0 }}>
            <div className="cpod-field">
              <label htmlFor="cpod-rpt-ev-name">Evidence filename (JPEG, PNG, WebP, PDF)</label>
              <input
                id="cpod-rpt-ev-name"
                type="text"
                className="cpod-input"
                placeholder="e.g. feeder-notice.jpg"
                value={draft.evidenceFileName}
                aria-invalid={Boolean(fieldErrors.evidenceFileName)}
                aria-describedby={fieldErrors.evidenceFileName ? 'cpod-rpt-ev-err' : undefined}
                onChange={(e) => setDraft((prev) => ({ ...prev, evidenceFileName: e.target.value }))}
              />
              {fieldErrors.evidenceFileName && (
                <span id="cpod-rpt-ev-err" className="cpod-field-error">{fieldErrors.evidenceFileName}</span>
              )}
            </div>
            <div className="cpod-field">
              <label htmlFor="cpod-rpt-ev-mime">Evidence type</label>
              <select
                id="cpod-rpt-ev-mime"
                className="cpod-select"
                value={draft.evidenceMimeType}
                onChange={(e) => setDraft((prev) => ({ ...prev, evidenceMimeType: e.target.value }))}
              >
                <option value="image/jpeg">JPEG image</option>
                <option value="image/png">PNG image</option>
                <option value="image/webp">WebP image</option>
                <option value="application/pdf">PDF document</option>
              </select>
            </div>
            <div className="cpod-field">
              <label htmlFor="cpod-rpt-name">Contact name (private)</label>
              <input
                id="cpod-rpt-name"
                type="text"
                className="cpod-input"
                value={draft.contactName}
                onChange={(e) => setDraft((prev) => ({ ...prev, contactName: e.target.value }))}
              />
            </div>
            <div className="cpod-field">
              <label htmlFor="cpod-rpt-phone">Contact phone (private)</label>
              <input
                id="cpod-rpt-phone"
                type="tel"
                className="cpod-input"
                value={draft.contactPhone}
                onChange={(e) => setDraft((prev) => ({ ...prev, contactPhone: e.target.value }))}
              />
            </div>
            <div className="cpod-field">
              <label htmlFor="cpod-rpt-email">Contact email (private)</label>
              <input
                id="cpod-rpt-email"
                type="email"
                className="cpod-input"
                value={draft.contactEmail}
                aria-invalid={Boolean(fieldErrors.contactEmail)}
                aria-describedby={fieldErrors.contactEmail ? 'cpod-rpt-email-err' : undefined}
                onChange={(e) => setDraft((prev) => ({ ...prev, contactEmail: e.target.value }))}
              />
              {fieldErrors.contactEmail && (
                <span id="cpod-rpt-email-err" className="cpod-field-error">{fieldErrors.contactEmail}</span>
              )}
            </div>
          </div>
        </fieldset>

        <div className="cpod-field" style={{ marginBottom: '0.9rem' }}>
          <label className="cpod-checkbox-label">
            <input
              type="checkbox"
              checked={draft.safetyConfirmed}
              aria-invalid={Boolean(fieldErrors.safetyConfirmed)}
              onChange={(e) => setDraft((prev) => ({ ...prev, safetyConfirmed: e.target.checked }))}
            />
            <span>
              I confirm this report avoids unsafe DIY electrical instructions and keeps personal
              details out of the public landmark summary.
            </span>
          </label>
          {fieldErrors.safetyConfirmed && (
            <span className="cpod-field-error">{fieldErrors.safetyConfirmed}</span>
          )}
        </div>

        <button type="submit" className="cpod-btn cpod-btn--primary">
          Submit outage report (local preview)
        </button>
      </form>
    </section>
  );
}

export function EssentialServicesPanel({ facilities, categories }) {
  const [catFilter, setCatFilter] = useState('ALL');
  const filtered = facilities.filter((f) => catFilter === 'ALL' || f.categoryId === catFilter);

  return (
    <section className="cpod-section" aria-labelledby="cpod-essential-heading">
      <h2 id="cpod-essential-heading">Essential-service impact register</h2>
      <div className="cpod-callout cpod-callout--info">
        <strong>Operational-security safeguard:</strong> Sensitive operational details (exact backup
        fuel reserves, generator serials, security codes, staff phones, patient/resident counts,
        and exact coordinates) are automatically stripped and never published.
      </div>

      <div className="cpod-field" style={{ maxWidth: 320, marginBottom: '1rem' }}>
        <label htmlFor="cpod-essential-cat">Filter by service category</label>
        <select
          id="cpod-essential-cat"
          className="cpod-select"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
        >
          <option value="ALL">All essential service categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
      </div>

      <div className="cpod-grid">
        {filtered.map((fac) => (
          <article key={fac.id} className="cpod-card">
            <div className="cpod-meta-row">
              <span className={fac.status === 'normal' ? 'cpod-badge cpod-badge--verified' : 'cpod-badge cpod-badge--danger'}>
                {fac.statusLabel}
              </span>
              <span className={verificationBadgeClass(fac.verificationState)}>
                {VERIFICATION_LABELS[fac.verificationState] || fac.verificationState}
              </span>
            </div>
            <h3>{fac.name}</h3>
            <p style={{ margin: 0, fontSize: '0.88rem' }}>{fac.serviceImpactSummary}</p>
            <div className="cpod-meta-row">
              <span><strong>Category:</strong> {categoryLabel(categories, fac.categoryId)}</span>
              <span><strong>Area:</strong> {areaLabel(fac.areaId)}</span>
              <span><strong>Backup band:</strong> {fac.backupBand || 'unknown'}</span>
            </div>
            <div className="cpod-meta-row">
              <span><strong>Source:</strong> {fac.sourceLabel}</span>
              <span><strong>Confidence:</strong> {fac.confidence}</span>
              <span><strong>Updated:</strong> {fac.updatedAt}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

const PREVIEW_ACTORS = Object.freeze([
  { id: 'citizen_maya', label: 'Citizen (Maya — owns rpt_demo_1)', role: 'citizen', jurisdictions: [] },
  { id: 'citizen_other', label: 'Other Citizen (no access to others)', role: 'citizen', jurisdictions: [] },
  {
    id: 'admin_north',
    label: 'Scoped Admin (North DISCOM · DL-NORTH)',
    role: 'admin',
    jurisdictions: ['DL-NORTH'],
    utilityIds: ['util_discom_north'],
  },
  {
    id: 'admin_global',
    label: 'District Admin (All jurisdictions)',
    role: 'admin',
    jurisdictions: ['*'],
    utilityIds: ['*'],
  },
  { id: 'anon', label: 'Unauthenticated viewer', role: null, jurisdictions: [] },
]);

export function OperationsRoutingPanel({
  incidents,
  reports,
  rules,
  categories,
  accessAuditLog,
  onLinkReports,
  onAcknowledge,
  onAdvanceEscalation,
  onTransitionStatus,
  onSaveRules,
  onRecordAudit,
}) {
  const [actorKey, setActorKey] = useState('admin_global');
  const [selectedReportIds, setSelectedReportIds] = useState([]);
  const [targetIncidentId, setTargetIncidentId] = useState(incidents[0]?.id || '');
  const [newIncidentTitle, setNewIncidentTitle] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [ruleDraft, setRuleDraft] = useState(() => ({
    criticalAck: String(rules.critical.ackTimeoutMinutes),
    criticalT1: String(rules.critical.escalationTier1Minutes),
    criticalT2: String(rules.critical.escalationTier2Minutes),
  }));
  const [inspectedReportId, setInspectedReportId] = useState(null);

  const selectedPreset = PREVIEW_ACTORS.find((a) => a.id === actorKey);
  const activeActor =
    selectedPreset && selectedPreset.id !== 'anon' ? selectedPreset : null;

  function toggleReportSelect(reportId) {
    setSelectedReportIds((prev) =>
      prev.includes(reportId) ? prev.filter((id) => id !== reportId) : [...prev, reportId],
    );
  }

  function handleLinkAction() {
    try {
      const msg = onLinkReports({
        reportIds: selectedReportIds,
        targetIncidentId: newIncidentTitle.trim() ? null : targetIncidentId,
        newIncidentDraft: newIncidentTitle.trim() ? { title: newIncidentTitle.trim() } : null,
        actor: activeActor,
      });
      setSelectedReportIds([]);
      setNewIncidentTitle('');
      setFeedback({ type: 'success', text: msg });
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  }

  function handleAckAction(incidentId) {
    try {
      onAcknowledge(incidentId, activeActor);
      setFeedback({ type: 'success', text: `Acknowledged ${incidentId} and appended status history.` });
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  }

  function handleTransitionAction(incidentId, nextStatus) {
    try {
      onTransitionStatus(incidentId, nextStatus, activeActor);
      setFeedback({ type: 'success', text: `Updated ${incidentId} to "${STATUS_LABELS[nextStatus] || nextStatus}".` });
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  }

  function handleRuleSubmit(e) {
    e.preventDefault();
    try {
      onSaveRules(
        {
          ...rules,
          critical: {
            ...rules.critical,
            ackTimeoutMinutes: Number(ruleDraft.criticalAck),
            escalationTier1Minutes: Number(ruleDraft.criticalT1),
            escalationTier2Minutes: Number(ruleDraft.criticalT2),
          },
        },
        activeActor,
      );
      setFeedback({ type: 'success', text: 'Updated configurable critical escalation rule thresholds.' });
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  }

  let protectedView = null;
  let protectedError = '';
  if (inspectedReportId) {
    const targetReport = reports.find((r) => r.id === inspectedReportId);
    const area = SERVICE_AREAS.find((a) => a.id === targetReport?.areaId);
    if (targetReport) {
      try {
        protectedView = readProtectedReportDetails(targetReport, activeActor, {
          jurisdictionCode: area?.jurisdictionCode || '',
          utilityId: area?.primaryUtilityId || '',
        });
      } catch (err) {
        protectedError = `Access denied (${err.reason || err.code}): personal contact details and evidence are restricted.`;
      }
    }
  }

  return (
    <div>
      <section className="cpod-section" aria-labelledby="cpod-rbac-heading">
        <h2 id="cpod-rbac-heading">Operations preview &amp; access-control simulation</h2>
        <p className="cpod-callout cpod-callout--warning">
          Local RBAC preview only: switching roles demonstrates how the data layer enforces
          permissions for contact details, evidence, incident linking, and escalation rules.
          Production deployments must enforce these checks server-side.
        </p>

        <div className="cpod-field" style={{ maxWidth: 420 }}>
          <label htmlFor="cpod-actor-select">Simulated viewer role</label>
          <select
            id="cpod-actor-select"
            className="cpod-select"
            value={actorKey}
            onChange={(e) => {
              setActorKey(e.target.value);
              setInspectedReportId(null);
            }}
          >
            {PREVIEW_ACTORS.map((preset) => (
              <option key={preset.id} value={preset.id}>{preset.label}</option>
            ))}
          </select>
        </div>

        {feedback.text && (
          <div role="alert" className={`cpod-callout cpod-callout--${feedback.type === 'danger' ? 'danger' : 'success'}`}>
            {feedback.text}
          </div>
        )}
      </section>

      <section className="cpod-section" aria-labelledby="cpod-incidents-heading">
        <h2 id="cpod-incidents-heading">Incidents, acknowledgement timers &amp; status history</h2>
        <div className="cpod-grid">
          {incidents.map((inc) => {
            const esc = evaluateEscalationStatus(inc, { rules, categories });
            const routing = resolveUtilityRouting({
              areaId: inc.areaId,
              incidentCategoryId: inc.incidentCategoryId,
              serviceImpactIds: inc.serviceImpactIds,
              categories,
            });
            const nextStatuses = ALLOWED_STATUS_TRANSITIONS[inc.status] || [];
            return (
              <article key={inc.id} className="cpod-card">
                <div className="cpod-meta-row">
                  <span className="cpod-badge cpod-badge--advisory">
                    {STATUS_LABELS[inc.status] || inc.status}
                  </span>
                  <span className={esc.ackOverdue || esc.shouldEscalate ? 'cpod-badge cpod-badge--danger' : 'cpod-badge cpod-badge--verified'}>
                    {esc.ackOverdue ? 'Ack overdue' : `Tier: ${esc.currentTier}`}
                  </span>
                  <span>{inc.linkedReportIds.length} report(s)</span>
                </div>
                <h3>{inc.title}</h3>
                <p style={{ margin: 0, fontSize: '0.85rem' }}>
                  <strong>Utility:</strong> {utilityName(inc.utilityId)} ·{' '}
                  <strong>Departments:</strong>{' '}
                  {routing.departments.map((d) => d.name).join(', ') || 'Utility only'}
                </p>
                <p style={{ margin: 0, fontSize: '0.84rem' }}>
                  <strong>Elapsed:</strong> {esc.elapsedMinutes} min ·{' '}
                  <strong>Ack target:</strong> {esc.effectiveAckMinutes} min ·{' '}
                  <strong>Rule tier:</strong> {esc.ruleTierId}
                </p>
                <div className="cpod-actions">
                  {!inc.acknowledgedAt && (
                    <button
                      type="button"
                      className="cpod-btn cpod-btn--primary"
                      onClick={() => handleAckAction(inc.id)}
                    >
                      Acknowledge
                    </button>
                  )}
                  {esc.shouldEscalate && (
                    <button
                      type="button"
                      className="cpod-btn cpod-btn--danger"
                      onClick={() => onAdvanceEscalation(inc.id)}
                    >
                      Advance escalation ({esc.requiredTier})
                    </button>
                  )}
                  {nextStatuses.slice(0, 2).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className="cpod-btn"
                      onClick={() => handleTransitionAction(inc.id, st)}
                    >
                      Mark {STATUS_LABELS[st] || st}
                    </button>
                  ))}
                </div>
                <div>
                  <strong style={{ fontSize: '0.84rem' }}>Status history ({inc.statusHistory.length})</strong>
                  <ol className="cpod-timeline">
                    {inc.statusHistory.map((h) => (
                      <li key={h.id}>
                        <strong>{STATUS_LABELS[h.toStatus] || h.toStatus}</strong> · {h.timestamp} ·{' '}
                        {h.actorLabel} ({VERIFICATION_LABELS[h.verificationState] || h.verificationState})
                        {h.note ? ` — ${h.note}` : ''}
                      </li>
                    ))}
                  </ol>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="cpod-section" aria-labelledby="cpod-linking-heading">
        <h2 id="cpod-linking-heading">Group &amp; link reports to a common incident</h2>
        <div className="cpod-table-wrap">
          <table className="cpod-table">
            <thead>
              <tr>
                <th>Select</th>
                <th>Report</th>
                <th>Area / Feeder</th>
                <th>Linked incident</th>
                <th>Restricted data</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((rep) => (
                <tr key={rep.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select report ${rep.id}`}
                      checked={selectedReportIds.includes(rep.id)}
                      onChange={() => toggleReportSelect(rep.id)}
                    />
                  </td>
                  <td>{rep.id}</td>
                  <td>{areaLabel(rep.areaId)} ({rep.feederId || 'no feeder'})</td>
                  <td>{rep.linkedIncidentId || 'Unlinked'}</td>
                  <td>
                    <button
                      type="button"
                      className="cpod-btn"
                      onClick={() => {
                        setInspectedReportId(rep.id);
                        const area = SERVICE_AREAS.find((a) => a.id === rep.areaId);
                        if (checkOutagePermission('powerOutage.viewContact', activeActor, {
                          ownerUserId: rep.reporterUserId,
                          jurisdictionCode: area?.jurisdictionCode || '',
                          utilityId: area?.primaryUtilityId || '',
                        }) === 'ok') {
                          const res = readProtectedReportDetails(rep, activeActor, {
                            jurisdictionCode: area?.jurisdictionCode || '',
                            utilityId: area?.primaryUtilityId || '',
                          });
                          onRecordAudit(res.auditEntry);
                        }
                      }}
                    >
                      Inspect protected details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="cpod-filters" style={{ marginTop: '0.85rem' }}>
          <div className="cpod-field">
            <label htmlFor="cpod-link-target">Link to existing incident</label>
            <select
              id="cpod-link-target"
              className="cpod-select"
              value={targetIncidentId}
              onChange={(e) => setTargetIncidentId(e.target.value)}
            >
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.id}>{inc.id} — {inc.title}</option>
              ))}
            </select>
          </div>
          <div className="cpod-field">
            <label htmlFor="cpod-link-new">Or create new common incident title</label>
            <input
              id="cpod-link-new"
              type="text"
              className="cpod-input"
              placeholder="Leave blank to link to selected incident"
              value={newIncidentTitle}
              onChange={(e) => setNewIncidentTitle(e.target.value)}
            />
          </div>
        </div>
        <button
          type="button"
          className="cpod-btn cpod-btn--primary"
          disabled={selectedReportIds.length === 0}
          onClick={handleLinkAction}
        >
          Link selected report(s)
        </button>

        {protectedError && (
          <div role="alert" className="cpod-callout cpod-callout--danger">{protectedError}</div>
        )}
        {protectedView && (
          <div role="status" className="cpod-callout cpod-callout--success">
            <strong>Authorized view ({protectedView.accessLevel}) for {protectedView.reportId}:</strong>{' '}
            Contact: {protectedView.contact ? JSON.stringify(protectedView.contact) : 'None'} ·
            Evidence items: {protectedView.evidence.length}
            {protectedView.evidence.length > 0 && ` (${protectedView.evidence.map((e) => e.fileName).join(', ')})`}
          </div>
        )}
      </section>

      <section className="cpod-section" aria-labelledby="cpod-rules-heading">
        <h2 id="cpod-rules-heading">Configurable escalation rules (critical tier)</h2>
        <form onSubmit={handleRuleSubmit} className="cpod-filters">
          <div className="cpod-field">
            <label htmlFor="cpod-rule-ack">Ack timeout (min)</label>
            <input
              id="cpod-rule-ack"
              type="number"
              min="5"
              className="cpod-input"
              value={ruleDraft.criticalAck}
              onChange={(e) => setRuleDraft((p) => ({ ...p, criticalAck: e.target.value }))}
            />
          </div>
          <div className="cpod-field">
            <label htmlFor="cpod-rule-t1">Tier 1 escalation (min)</label>
            <input
              id="cpod-rule-t1"
              type="number"
              min="5"
              className="cpod-input"
              value={ruleDraft.criticalT1}
              onChange={(e) => setRuleDraft((p) => ({ ...p, criticalT1: e.target.value }))}
            />
          </div>
          <div className="cpod-field">
            <label htmlFor="cpod-rule-t2">Tier 2 escalation (min)</label>
            <input
              id="cpod-rule-t2"
              type="number"
              min="5"
              className="cpod-input"
              value={ruleDraft.criticalT2}
              onChange={(e) => setRuleDraft((p) => ({ ...p, criticalT2: e.target.value }))}
            />
          </div>
          <div className="cpod-field" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="cpod-btn cpod-btn--primary">Save escalation rules</button>
          </div>
        </form>
        <p style={{ fontSize: '0.84rem', color: 'var(--cpod-muted)' }}>
          Protected data access audit entries recorded this session: {accessAuditLog.length}
        </p>
      </section>
    </div>
  );
}

export function AssistiveSupportPanel() {
  return (
    <div>
      <section className="cpod-section" aria-labelledby="cpod-assistive-heading">
        <h2 id="cpod-assistive-heading">
          Accessible guidance for households dependent on electrically powered assistive equipment
        </h2>
        <div className="cpod-grid">
          {ASSISTIVE_EQUIPMENT_GUIDANCE.map((guide) => (
            <article key={guide.id} className="cpod-card">
              <h3>{guide.title}</h3>
              <ul style={{ margin: 0, paddingLeft: '1.1rem', lineHeight: 1.5, fontSize: '0.9rem' }}>
                {guide.steps.map((step, idx) => (
                  <li key={`${guide.id}-${idx}`}>{step}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="cpod-section" aria-labelledby="cpod-emergency-heading">
        <h2 id="cpod-emergency-heading">Official emergency support &amp; verified portals</h2>
        <div className="cpod-grid">
          {EMERGENCY_SUPPORT_LINKS.map((item) => (
            <article key={item.id} className="cpod-card">
              <h3>{item.label}</h3>
              <p style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                <a href={item.telHref}>{item.number}</a>
              </p>
              <p style={{ margin: 0, fontSize: '0.88rem' }}>{item.note}</p>
            </article>
          ))}
        </div>
        <ul style={{ marginTop: '1rem', lineHeight: 1.7 }}>
          {OFFICIAL_SOURCES.map((source) => {
            const safeUrl = safeOfficialUrl(source.url);
            if (!safeUrl) return null;
            return (
              <li key={source.id}>
                <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                  {source.title}
                </a>{' '}
                — {source.jurisdiction} (verified {source.lastVerified})
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
