import { useMemo, useState } from 'react';
import { AlertTriangle, Download, Droplets, Info, MapPin, Search, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  DEMO_WATER_POINTS,
  WATER_AMENITIES,
  WATER_REPORT_ISSUES,
  WATER_FOLLOW_UP_STATES,
  buildWaterReportExport,
  createWaterAuditEvent,
  createWaterCorrectionRequest,
  createWaterReport,
  filterWaterPoints,
  formatOperationalStatus,
  moderateWaterReport,
  moderateWaterCorrection,
  readWaterAudit,
  readWaterCorrections,
  readWaterReports,
  saveWaterAudit,
  saveWaterCorrections,
  saveWaterReports,
  sortWaterPointsByDistance,
  updateWaterFollowUp,
  waterQualitySummary,
} from './waterPointDirectoryService';
import './PublicWaterPointDirectory.css';

function StatusPill({ status, children }) {
  return <span className={'water-point-status water-point-status-' + status}>{children || status}</span>;
}

function WaterPointCard({ point, onReport, onCorrection }) {
  const quality = waterQualitySummary(point);
  return (
    <article className="water-point-card">
      <header>
        <div>
          <small>{point.sourceType === 'demo' ? 'Fictional demonstration record' : 'Directory record'}</small>
          <h3>{point.name}</h3>
          <p><MapPin size={14} aria-hidden="true"/> {point.locality} · {point.district || 'District unknown'}</p>
        </div>
        <StatusPill status={point.operationalStatus === 'working' ? 'good' : point.operationalStatus === 'not-working' ? 'warning' : 'unknown'}>
          {formatOperationalStatus(point)}
        </StatusPill>
      </header>

      <div className="water-point-quality">
        <AlertTriangle size={17} aria-hidden="true"/>
        <div>
          <strong>{quality.label}</strong>
          <p>{quality.detail}</p>
        </div>
      </div>

      {point.distanceKm != null && <p className="water-point-distance">Approximately {point.distanceKm.toFixed(1)} km from selected location</p>}
      <p className="water-point-report-count">{point.reportCount || 0} approved maintenance report(s)</p>
      <dl>
        <div><dt>Facility type</dt><dd>{point.facilityType}</dd></div>
        <div><dt>Maintenance contact</dt><dd>{point.maintenanceContact || 'Not published'}</dd></div>
        <div><dt>Operational check</dt><dd>{point.operationalCheckedAt || 'Not verified'}</dd></div>
        <div><dt>Laboratory test date</dt><dd>{point.testDate || 'No linked test'}</dd></div>
        <div><dt>Testing authority</dt><dd>{point.testingAuthority || 'Not published'}</dd></div>
        <div><dt>Quality report</dt><dd>{point.testSource ? <a href={point.testSource} target="_blank" rel="noreferrer">Open source report</a> : 'Not linked'}</dd></div>
        {WATER_AMENITIES.map((key) => (
          <div key={key}>
            <dt>{key.replaceAll('-', ' ')}</dt>
            <dd>{point.accessibility?.[key] === 'yes' ? 'Reported present' : point.accessibility?.[key] === 'no' ? 'Reported absent' : 'Not confirmed'}</dd>
          </div>
        ))}
      </dl>

      {point.latitude != null && point.longitude != null && (
        <p className="water-point-map-link">
          <a href={'https://www.google.com/maps?q=' + point.latitude + ',' + point.longitude} target="_blank" rel="noreferrer">
            Open verified coordinates in map
          </a>
        </p>
      )}
      {point.note && <p className="water-point-note">{point.note}</p>}
      <div className="water-point-card-actions">
        <button type="button" onClick={() => onReport(point.id)}>Report a maintenance issue</button>
        <button type="button" className="water-point-secondary" onClick={() => onCorrection(point.id)}>Suggest a directory correction</button>
      </div>
    </article>
  );
}

export default function PublicWaterPointDirectory() {
  const { user } = useAuth();
  const role = String(user?.role || '').toLowerCase();
  const maintainer = ['admin', 'water-maintainer'].includes(role);

  const [reports, setReports] = useState(() => readWaterReports());
  const [corrections, setCorrections] = useState(() => readWaterCorrections());
  const [audit, setAudit] = useState(() => readWaterAudit());
  const [query, setQuery] = useState('');
  const [facilityType, setFacilityType] = useState('');
  const [district, setDistrict] = useState('');
  const [accessibility, setAccessibility] = useState('');
  const [origin, setOrigin] = useState(null);
  const [activeId, setActiveId] = useState('');
  const [correctionId, setCorrectionId] = useState('');
  const [issue, setIssue] = useState('broken-tap');
  const [observedAt, setObservedAt] = useState(new Date().toISOString().slice(0, 10));
  const [details, setDetails] = useState('');
  const [correctionField, setCorrectionField] = useState('locality');
  const [proposedValue, setProposedValue] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const points = useMemo(() => DEMO_WATER_POINTS.map((point) => ({
    ...point,
    reportCount: reports.filter((report) => report.pointId === point.id && report.moderationStatus === 'approved').length,
  })), [reports]);

  const filtered = useMemo(() => {
    const found = filterWaterPoints(points, { query, facilityType, district, accessibility });
    return origin ? sortWaterPointsByDistance(found, origin) : found;
  }, [points, query, facilityType, district, accessibility, origin]);

  const addAudit = (reportId, action, reason) => {
    const event = createWaterAuditEvent({ reportId, actorRole: role || 'citizen', action, reason });
    const next = [...audit, event];
    const saved = saveWaterAudit(next);
    if (saved.ok) setAudit(next);
    return saved;
  };

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setError('Location services are unavailable in this browser. Search by locality instead.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setOrigin({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        setNotice('Nearby sorting is active. Only approved directory coordinates can produce a distance.');
        setError('');
      },
      () => setError('Location was not shared. You can continue searching by locality.'),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  };

  const submitReport = (event) => {
    event.preventDefault();
    const result = createWaterReport({ pointId: activeId, issue, observedAt, details });
    if (!result.ok) {
      setError(Object.values(result.errors)[0]);
      setNotice('');
      return;
    }
    const next = [result.record, ...reports];
    const saved = saveWaterReports(next);
    if (!saved.ok) {
      setError(saved.message);
      return;
    }
    setReports(next);
    addAudit(result.record.id, 'report-created', 'Citizen maintenance report submitted for review.');
    setActiveId('');
    setDetails('');
    setError('');
    setNotice('Maintenance report saved as pending review. It does not change operational or laboratory water-quality status.');
  };

  const submitCorrection = (event) => {
    event.preventDefault();
    const result = createWaterCorrectionRequest({
      pointId: correctionId,
      field: correctionField,
      proposedValue,
      reason: correctionReason,
    });
    if (!result.ok) {
      setError(Object.values(result.errors)[0]);
      return;
    }
    const next = [result.record, ...corrections];
    const saved = saveWaterCorrections(next);
    if (!saved.ok) {
      setError(saved.message);
      return;
    }
    setCorrections(next);
    addAudit(result.record.id, 'correction-requested', 'Directory correction submitted for review.');
    setCorrectionId('');
    setProposedValue('');
    setCorrectionReason('');
    setError('');
    setNotice('Directory correction request saved as pending review. The published facility record has not been changed.');
  };

  const moderateReport = (reportId, decision) => {
    if (!maintainer) return;
    const report = reports.find((item) => item.id === reportId);
    const result = moderateWaterReport(report, {
      actorRole: role,
      decision,
      reason: decision === 'approved' ? 'Maintainer checked the report against the facility record.' : 'Maintainer could not verify the report.',
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const next = reports.map((item) => item.id === reportId ? result.record : item);
    const saved = saveWaterReports(next);
    if (!saved.ok) {
      setError(saved.message);
      return;
    }
    setReports(next);
    addAudit(reportId, 'report-' + decision, result.record.moderationReason);
    setNotice('Moderation decision saved. It does not certify water safety or change the laboratory test status.');
  };

  const moderateCorrection = (correctionId, decision) => {
    if (!maintainer) return;
    const correction = corrections.find((item) => item.id === correctionId);
    const result = moderateWaterCorrection(correction, {
      actorRole: role,
      decision,
      reason: decision === 'approved' ? 'Maintainer verified the suggested directory correction.' : 'Maintainer could not verify the proposed change.',
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const next = corrections.map((item) => item.id === correctionId ? result.record : item);
    const saved = saveWaterCorrections(next);
    if (!saved.ok) {
      setError(saved.message);
      return;
    }
    setCorrections(next);
    addAudit(correctionId, 'correction-' + decision, result.record.moderationReason);
    setNotice('Correction moderation saved. This local prototype does not alter an official directory record.');
  };

  const updateFollowUp = (reportId, status) => {
    if (!maintainer) return;
    const report = reports.find((item) => item.id === reportId);
    const result = updateWaterFollowUp(report, {
      actorRole: role,
      status,
      reason: 'Maintenance team updated the local follow-up record.',
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const next = reports.map((item) => item.id === reportId ? result.record : item);
    const saved = saveWaterReports(next);
    if (!saved.ok) {
      setError(saved.message);
      return;
    }
    setReports(next);
    addAudit(reportId, 'follow-up-' + status, result.record.followUpReason);
    setNotice('Maintenance follow-up updated locally. Contact the responsible authority for actual repair dispatch.');
  };

  const exportReports = () => {
    const payload = buildWaterReportExport(reports);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'water-point-maintenance-reports.json';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="water-point-page">
      <header className="water-point-hero">
        <small>NSOC26 · PUBLIC DRINKING WATER</small>
        <h1>Public Drinking-Water Point Accessibility and Functionality Directory</h1>
        <p>Find public water-point information and distinguish whether a facility is operating from whether a dated laboratory test supports a water-quality statement.</p>
        <div className="water-point-warning">
          <Info size={18} aria-hidden="true"/>
          <span>Water-quality safety is unknown unless a dated, attributable laboratory report is linked. Appearance, user votes and operational status do not establish potability. The sample points below are fictional.</span>
        </div>
      </header>

      <section className="water-point-panel" aria-labelledby="water-point-search">
        <div className="water-point-heading">
          <div><small>Text-first directory</small><h2 id="water-point-search">Public water points</h2></div>
          <span>{filtered.length} result(s)</span>
        </div>
        <div className="water-point-filters">
          <label>Search facility, locality or district
            <span><Search size={16} aria-hidden="true"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Enter facility or locality"/></span>
          </label>
          <label>Facility type
            <select value={facilityType} onChange={(event) => setFacilityType(event.target.value)}>
              <option value="">All types</option>
              <option>Public tap</option>
              <option>Public drinking-water kiosk</option>
            </select>
          </label>
          <label>District
            <input value={district} onChange={(event) => setDistrict(event.target.value)} placeholder="All districts"/>
          </label>
          <label>Accessibility feature
            <select value={accessibility} onChange={(event) => setAccessibility(event.target.value)}>
              <option value="">Any / unknown</option>
              {WATER_AMENITIES.map((item) => <option key={item} value={item}>{item.replaceAll('-', ' ')}</option>)}
            </select>
          </label>
        </div>
        <div className="water-point-actions">
          <button type="button" className="water-point-secondary" onClick={requestLocation}><MapPin size={15}/> Sort by my location</button>
          {origin && <button type="button" className="water-point-secondary" onClick={() => setOrigin(null)}>Clear location</button>}
        </div>
        {filtered.length ? (
          <div className="water-point-grid">
            {filtered.map((point) => (
              <WaterPointCard key={point.id} point={point} onReport={setActiveId} onCorrection={setCorrectionId}/>
            ))}
          </div>
        ) : <p role="status" className="water-point-empty">No matching water points. Clear filters or try another locality.</p>}
      </section>

      {activeId && (
        <section className="water-point-panel" aria-labelledby="water-report-title">
          <div className="water-point-heading">
            <div><small>Maintenance follow-up</small><h2 id="water-report-title">Report a water-point issue</h2></div>
            <button className="water-point-secondary" type="button" onClick={() => setActiveId('')}>Close</button>
          </div>
          <form className="water-point-form" onSubmit={submitReport}>
            <label>Issue category
              <select value={issue} onChange={(event) => setIssue(event.target.value)}>
                {WATER_REPORT_ISSUES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label>Date observed<input type="date" value={observedAt} onChange={(event) => setObservedAt(event.target.value)}/></label>
            <label>Details (optional, max 400 characters)<textarea rows={3} maxLength={400} value={details} onChange={(event) => setDetails(event.target.value)}/></label>
            <button type="submit">Save maintenance report</button>
          </form>
        </section>
      )}

      {correctionId && (
        <section className="water-point-panel" aria-labelledby="water-correction-title">
          <div className="water-point-heading">
            <div><small>Directory quality</small><h2 id="water-correction-title">Suggest a directory correction</h2></div>
            <button className="water-point-secondary" type="button" onClick={() => setCorrectionId('')}>Close</button>
          </div>
          <form className="water-point-form" onSubmit={submitCorrection}>
            <label>Field to correct
              <select value={correctionField} onChange={(event) => setCorrectionField(event.target.value)}>
                <option value="name">Facility name</option>
                <option value="locality">Locality</option>
                <option value="facilityType">Facility type</option>
                <option value="operationalStatus">Operational status</option>
                <option value="accessibility">Accessibility information</option>
                <option value="maintenanceContact">Maintenance contact</option>
                <option value="sourceUrl">Official source URL</option>
              </select>
            </label>
            <label>Proposed value<input value={proposedValue} onChange={(event) => setProposedValue(event.target.value)} maxLength={160} required/></label>
            <label>Reason<textarea rows={3} value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} maxLength={200} required/></label>
            <button type="submit">Submit correction for review</button>
          </form>
        </section>
      )}

      <section className="water-point-panel">
        <div className="water-point-heading">
          <div><small>Citizen reports</small><h2>Maintenance review and follow-up</h2></div>
          <button className="water-point-secondary" type="button" onClick={exportReports} disabled={!reports.length}><Download size={15}/> Export aggregate report</button>
        </div>
        {reports.length ? reports.map((report) => (
          <article className="water-point-report" key={report.id}>
            <div><strong>{report.issue.replaceAll('-', ' ')}</strong><small>{report.pointId} · {report.observedAt}</small></div>
            <StatusPill status={report.moderationStatus === 'approved' ? 'good' : report.moderationStatus === 'rejected' ? 'warning' : 'unknown'}>{report.moderationStatus}</StatusPill>
            <span>Follow-up: {report.followUpStatus}</span>
            {maintainer && report.moderationStatus === 'pending-review' && <div className="water-point-actions"><button type="button" onClick={() => moderateReport(report.id, 'approved')}>Approve report</button><button type="button" className="water-point-secondary" onClick={() => moderateReport(report.id, 'rejected')}>Reject report</button></div>}
            {maintainer && report.moderationStatus === 'approved' && <label>Maintenance status<select value={report.followUpStatus} onChange={(event) => updateFollowUp(report.id, event.target.value)}>{WATER_FOLLOW_UP_STATES.filter((item) => item !== 'not-submitted').map((item) => <option key={item}>{item}</option>)}</select></label>}
          </article>
        )) : <p className="water-point-empty">No maintenance reports have been submitted in this browser.</p>}
        {corrections.length > 0 && <div className="water-point-correction-list"><strong>Directory corrections pending review</strong>{corrections.map((item) => <article key={item.id}><p>{item.pointId}: {item.field} → {item.proposedValue} · {item.moderationStatus}</p>{maintainer && item.moderationStatus === 'pending-review' && <div className="water-point-actions"><button type="button" onClick={() => moderateCorrection(item.id, 'approved')}>Approve correction</button><button type="button" className="water-point-secondary" onClick={() => moderateCorrection(item.id, 'rejected')}>Reject correction</button></div>}</article>)}</div>}
        <p className="water-point-muted">Reports and correction requests are stored in this browser only. They do not update official facility records or dispatch a repair.</p>
        {maintainer && <p className="water-point-muted">Maintainer role detected. Approval and follow-up controls are prototype UI gates and must be enforced by a backend in production.</p>}
      </section>

      <footer className="water-point-footer">
        <ShieldCheck size={18} aria-hidden="true"/>
        <p>Reports are locally stored and marked pending review. Use the maintenance contact published by the responsible authority for urgent service needs; this tool does not dispatch repairs or certify water quality. {audit.length} local audit event(s) are recorded without reporter contact details.</p>
      </footer>
      {error && <p role="alert" className="water-point-error">{error}</p>}
      {notice && <p role="status" className="water-point-success">{notice}</p>}
    </main>
  );
}
