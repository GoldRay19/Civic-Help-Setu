import { useMemo, useState } from 'react';
import { Activity, AlertTriangle, BarChart3, Clock3, Download, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  QUEUE_MODEL_VERSION,
  QUEUE_RULE_VERSION,
  QUEUE_SERVICE_CATEGORIES,
  buildQueueCsv,
  createAuditEntry,
  detectConflictingOverrides,
  evaluateBaseline,
  evaluateForecastError,
  evaluateQueueForecast,
  generateDemonstrationEvents,
  normalizeCivicAsset,
  safeAggregateExport,
  summarizeDataQuality,
  validateAggregateEvent,
  validateManualOverride,
  validateRuleConfiguration,
} from './queueForecastService';
import './QueueWaitForecastDashboard.css';

const DEMO_ASSET = {
  id: 'demo-ward-counter',
  name: 'Demonstration civic service counter',
  ward: 'Sample ward',
  district: 'Sample district',
  authority: 'Demonstration data only',
  latitude: null,
  longitude: null,
  serviceCategories: QUEUE_SERVICE_CATEGORIES.map((item) => item.value),
  timezone: 'Asia/Kolkata',
};

const formatTime = (value) => value ? new Date(value).toLocaleString() : 'Not supplied';
const formatMinutes = (value) => value == null ? '—' : value < 1 ? 'Under 1 min' : Math.round(value) + ' min';

function Metric({ label, value, hint, icon: Icon }) {
  return (
    <article className="qwf-metric">
      <div className="qwf-metric-icon"><Icon size={18} aria-hidden="true"/></div>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </article>
  );
}

function StatusPill({ status, children }) {
  return <span className={'qwf-status qwf-status-' + status}>{children || status}</span>;
}

function QueueWaitForecastDashboard() {
  const { user } = useAuth();
  const [asset, setAsset] = useState(DEMO_ASSET);
  const [events, setEvents] = useState([]);
  const [category, setCategory] = useState('general-enquiry');
  const [now, setNow] = useState(Date.now());
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState([]);
  const [manual, setManual] = useState({
    intervalStart: new Date(Date.now() - 15 * 60000).toISOString().slice(0, 16),
    intervalEnd: new Date().toISOString().slice(0, 16),
    arrivals: '8',
    completions: '7',
    activeAtStart: '12',
    activeAtEnd: '13',
    staffedCounters: '3',
    averageServiceMinutes: '8',
    quality: 'estimated',
  });
  const [rules, setRules] = useState({ maxAgeMinutes: 180, serviceMinutes: '' });
  const [overrideDraft, setOverrideDraft] = useState({ waitMinutes: '', reason: '' });
  const [overrides, setOverrides] = useState([]);
  const [audit, setAudit] = useState([]);
  const [wardFilter, setWardFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [actualWaitSamples, setActualWaitSamples] = useState('');
  const [predictedWaitSamples, setPredictedWaitSamples] = useState('');

  const role = String(user?.role || '').toLowerCase();
  const supervisor = ['admin', 'super_admin', 'superadmin', 'queue-supervisor'].includes(role);
  const normalizedAsset = useMemo(() => normalizeCivicAsset(asset), [asset]);
  const assetMatchesFilters = (!wardFilter || asset.ward.toLowerCase().includes(wardFilter.toLowerCase())) && (!districtFilter || asset.district.toLowerCase().includes(districtFilter.toLowerCase()));
  const overrideConflicts = useMemo(() => detectConflictingOverrides(overrides), [overrides]);
  const hasOverrideConflict = overrideConflicts.some((item) => item.key === asset.id + ':' + category);
  const forecast = useMemo(() => hasOverrideConflict
    ? { status: 'unavailable', reason: 'Conflicting approved supervisor overrides exist for this facility and service. Resolve the conflict before showing a wait estimate.' }
    : !assetMatchesFilters
    ? { status: 'unavailable', reason: 'The selected facility does not match the active ward / district filters.' }
    : normalizedAsset.ok ? evaluateQueueForecast({
    asset: normalizedAsset.value,
    category,
    events,
    now,
    override: overrides.filter((item) => item.status === 'approved').slice(-1)[0] || null,
    rules,
  }) : { status: 'unavailable', reason: normalizedAsset.errors.join(' ') }, [hasOverrideConflict, assetMatchesFilters, normalizedAsset, category, events, now, overrides, rules]);
  const baseline = useMemo(() => evaluateBaseline(events, category), [events, category]);
  const evaluation = useMemo(() => evaluateForecastError(
    actualWaitSamples.split(',').map((value) => value.trim()).filter(Boolean),
    predictedWaitSamples.split(',').map((value) => value.trim()).filter(Boolean),
  ), [actualWaitSamples, predictedWaitSamples]);
  const quality = useMemo(() => summarizeDataQuality(events, now), [events, now]);
  const conflictCount = useMemo(() => {
    const approved = overrides.filter((item) => item.status === 'approved');
    return new Set(approved.map((item) => item.assetId + ':' + item.category)).size < approved.length;
  }, [overrides]);

  const loadDemo = () => {
    const next = generateDemonstrationEvents(asset.id, category, Date.now());
    setEvents(next);
    setNow(Date.now());
    setMessage('Loaded 16 synthetic aggregate intervals. These are illustrative, not live queue data.');
    setErrors([]);
    setOverrides([]);
  };

  const clearData = () => {
    setEvents([]);
    setOverrides([]);
    setAudit([]);
    setMessage('Session data cleared. No records were uploaded or saved.');
    setErrors([]);
  };

  const addAggregate = (event) => {
    event.preventDefault();
    const payload = {
      assetId: asset.id,
      category,
      intervalStart: manual.intervalStart,
      intervalEnd: manual.intervalEnd,
      arrivals: manual.arrivals,
      completions: manual.completions,
      activeAtStart: manual.activeAtStart,
      activeAtEnd: manual.activeAtEnd,
      staffedCounters: manual.staffedCounters,
      averageServiceMinutes: manual.averageServiceMinutes,
      sourceType: 'manual-aggregate',
      sourceId: 'manual-session-entry',
      quality: manual.quality,
    };
    const result = validateAggregateEvent(payload);
    if (!result.ok) {
      setErrors(result.errors);
      setMessage('');
      return;
    }
    setEvents((previous) => [...previous, result.value].slice(-500));
    setNow(Date.now());
    setErrors([]);
    setMessage('Aggregate interval added to this page session only.');
  };

  const applyRules = (event) => {
    event.preventDefault();
    const result = validateRuleConfiguration(rules);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setRules(result.value);
    setErrors([]);
    setMessage('Forecast rules updated for this session. Model version: ' + QUEUE_MODEL_VERSION + '.');
  };

  const proposeOverride = (event) => {
    event.preventDefault();
    const result = validateManualOverride({
      assetId: asset.id,
      category,
      waitMinutes: overrideDraft.waitMinutes,
      reason: overrideDraft.reason,
      actorRole: supervisor ? 'queue-supervisor' : 'citizen',
      status: 'pending',
      approvedAt: Date.now(),
    });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setOverrides((previous) => [...previous, result.value]);
    setAudit((previous) => [...previous, createAuditEntry({
      actorRole: role || 'citizen',
      action: 'override-proposed',
      targetId: result.value.id,
      reason: result.value.reason,
      nextValue: result.value.waitMinutes,
    })]);
    setErrors([]);
    setMessage('Override proposal recorded in this browser session. It is not active until a supervisor approves it.');
    setOverrideDraft({ waitMinutes: '', reason: '' });
  };

  const approveOverride = (id) => {
    if (!supervisor) return;
    setOverrides((previous) => previous.map((item) => item.id === id ? { ...item, status: 'approved', approvedAt: Date.now() } : item));
    setAudit((previous) => [...previous, createAuditEntry({
      actorRole: role,
      action: 'override-approved',
      targetId: id,
      reason: 'Supervisor reviewed the local proposal.',
    })]);
    setMessage('Override marked approved in this browser session. A production deployment must enforce this permission on the server.');
  };

  const exportReport = () => {
    const rows = safeAggregateExport([forecast], [asset]);
    const blob = new Blob([buildQueueCsv(rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'civic-queue-forecast-aggregate.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const updateManual = (key, value) => setManual((previous) => ({ ...previous, [key]: value }));

  return (
    <main className="qwf-page">
      <header className="qwf-hero">
        <div>
          <p className="qwf-eyebrow">NSOC26 · ISSUE #2770 · EXPLAINABLE ANALYTICS</p>
          <h1>Public-service queue wait-time forecast</h1>
          <p>Estimate indicative counter waits from aggregate arrivals, completions, service duration and staffed counters. No applicant or token-level data is needed.</p>
          <div className="qwf-hero-tags">
            <StatusPill status="advisory">Advisory only</StatusPill>
            <StatusPill status="neutral">Model {QUEUE_MODEL_VERSION}</StatusPill>
            <StatusPill status="neutral">Rules {QUEUE_RULE_VERSION}</StatusPill>
          </div>
        </div>
        <div className="qwf-hero-symbol"><Activity size={38} aria-hidden="true"/></div>
      </header>

      <section className="qwf-safety" aria-label="Forecast limitations">
        <AlertTriangle size={20} aria-hidden="true"/>
        <div>
          <strong>Forecasts never control the queue.</strong>
          <p>Appointment priority, statutory entitlements and accessibility accommodations remain authoritative. This estimate must not be used to deny service, change priority, or decide eligibility.</p>
        </div>
      </section>

      <section className="qwf-panel">
        <div className="qwf-section-heading">
          <div><span>01 · SERVICE CONTEXT</span><h2>Choose a facility and service</h2></div>
          <button type="button" className="qwf-button qwf-button-secondary" onClick={loadDemo}><RefreshCw size={15}/> Load demonstration data</button>
        </div>
        <div className="qwf-form-grid">
          <label>Facility / counter
            <input value={asset.name} onChange={(event) => setAsset({ ...asset, name: event.target.value })} maxLength={100}/>
          </label>
          <label>Non-identifying asset ID
            <input value={asset.id} onChange={(event) => setAsset({ ...asset, id: event.target.value })} maxLength={64}/>
          </label>
          <label>Ward
            <input value={asset.ward} onChange={(event) => setAsset({ ...asset, ward: event.target.value })} maxLength={80}/>
          </label>
          <label>District
            <input value={asset.district} onChange={(event) => setAsset({ ...asset, district: event.target.value })} maxLength={80}/>
          </label>
          <label>Service category
            <select value={category} onChange={(event) => { setCategory(event.target.value); setOverrides([]); }}>
              {QUEUE_SERVICE_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label>Responsible authority
            <input value={asset.authority} onChange={(event) => setAsset({ ...asset, authority: event.target.value })} maxLength={120}/>
          </label>
          <label>Latitude (optional)
            <input type="number" min="-90" max="90" step="any" value={asset.latitude ?? ''} onChange={(event) => setAsset({ ...asset, latitude: event.target.value === '' ? null : Number(event.target.value) })}/>
          </label>
          <label>Longitude (optional)
            <input type="number" min="-180" max="180" step="any" value={asset.longitude ?? ''} onChange={(event) => setAsset({ ...asset, longitude: event.target.value === '' ? null : Number(event.target.value) })}/>
          </label>
          <label>Ward filter
            <input value={wardFilter} onChange={(event) => setWardFilter(event.target.value)} placeholder="All wards"/>
          </label>
          <label>District filter
            <input value={districtFilter} onChange={(event) => setDistrictFilter(event.target.value)} placeholder="All districts"/>
          </label>
        </div>
        <p className="qwf-muted">Use a public facility code, not an applicant, appointment or token number. Facility details in this page are illustrative until connected to an approved municipal asset registry.</p>
      </section>

      <section className="qwf-panel">
        <div className="qwf-section-heading">
          <div><span>02 · FORECAST</span><h2>Current indicative wait</h2></div>
          <button type="button" className="qwf-button qwf-button-secondary" onClick={() => setNow(Date.now())}>Refresh age check</button>
        </div>
        {forecast.status === 'available' ? (
          <>
            <div className="qwf-forecast-main">
              <div className="qwf-wait-number"><strong>{forecast.estimatedWaitMinutes}</strong><span>minutes</span></div>
              <div className="qwf-forecast-copy">
                <StatusPill status={forecast.confidence.score >= 75 ? 'good' : forecast.confidence.score >= 40 ? 'partial' : 'warning'}>{forecast.confidence.label} · {forecast.confidence.score}/100</StatusPill>
                <p>Indicative range: <strong>{formatMinutes(forecast.uncertainty.lowerMinutes)} – {formatMinutes(forecast.uncertainty.upperMinutes)}</strong></p>
                <p>Latest aggregate interval: {formatTime(forecast.observations.latestIntervalEnd)}</p>
                <p>Data age: {Math.round(forecast.freshness.ageMinutes)} minutes · {forecast.freshness.label}</p>
              </div>
            </div>
            <div className="qwf-metrics">
              <Metric icon={Users} label="Active queue" value={forecast.observations.activeQueue} hint="Aggregate count only"/>
              <Metric icon={Activity} label="Arrivals / 15 min" value={forecast.observations.arrivalsPerInterval} hint="Recent observed rate"/>
              <Metric icon={BarChart3} label="Staffed counters" value={forecast.observations.staffedCounters} hint="Latest interval"/>
              <Metric icon={Clock3} label="Service time" value={formatMinutes(forecast.observations.serviceMinutes)} hint={forecast.observations.serviceRateMethod}/>
            </div>
            <div className="qwf-explain">
              <h3>Why this estimate?</h3>
              <p>Queue workload is estimated from the active aggregate queue plus expected arrivals during one service cycle. It is divided by reported staffed counters using the configured / rolling-median service duration.</p>
              <code>wait ≈ (active queue + arrival rate × service minutes) × service minutes ÷ staffed counters</code>
              <ul>
                <li>Model estimate before manual adjustment: {formatMinutes(forecast.modelEstimateMinutes)}.</li>
                <li>Baseline median workload estimate: {formatMinutes(baseline.medianWaitMinutes)} ({baseline.sampleCount} usable samples).</li>
                <li>Uncertainty band: {forecast.uncertainty.method}.</li>
                <li>Sample count: {forecast.sampleCount}; low sample counts reduce confidence.</li>
              </ul>
            </div>
          </>
        ) : (
          <div className="qwf-empty">
            <AlertTriangle size={22}/>
            <strong>{forecast.status === 'stale' ? 'Live estimate withheld' : 'No forecast available'}</strong>
            <p>{forecast.reason || 'Add recent aggregate intervals or load synthetic demonstration data.'}</p>
          </div>
        )}
        <div className="qwf-data-strip">
          <span>Data quality: <strong>{quality.status}</strong></span>
          <span>Intervals: <strong>{quality.eventCount}</strong></span>
          <span>Last updated: <strong>{formatTime(quality.lastUpdated)}</strong></span>
          <span>Verified observations: <strong>{quality.verifiedShare ?? 0}%</strong></span>
        </div>
      </section>

      <section className="qwf-panel">
        <div className="qwf-section-heading">
          <div><span>03 · AGGREGATE INPUT</span><h2>Add a 15-minute observation</h2></div>
        </div>
        <form className="qwf-form-grid" onSubmit={addAggregate}>
          <label>Interval start<input type="datetime-local" value={manual.intervalStart} onChange={(event) => updateManual('intervalStart', event.target.value)} required/></label>
          <label>Interval end<input type="datetime-local" value={manual.intervalEnd} onChange={(event) => updateManual('intervalEnd', event.target.value)} required/></label>
          <label>New arrivals<input type="number" min="0" max="10000" value={manual.arrivals} onChange={(event) => updateManual('arrivals', event.target.value)} required/></label>
          <label>Services completed<input type="number" min="0" max="10000" value={manual.completions} onChange={(event) => updateManual('completions', event.target.value)} required/></label>
          <label>Queue at interval start<input type="number" min="0" max="10000" value={manual.activeAtStart} onChange={(event) => updateManual('activeAtStart', event.target.value)} required/></label>
          <label>Queue at interval end<input type="number" min="0" max="10000" value={manual.activeAtEnd} onChange={(event) => updateManual('activeAtEnd', event.target.value)} required/></label>
          <label>Staffed counters<input type="number" min="0" max="500" value={manual.staffedCounters} onChange={(event) => updateManual('staffedCounters', event.target.value)} required/></label>
          <label>Average service duration (minutes)<input type="number" min="0.5" max="240" step="0.5" value={manual.averageServiceMinutes} onChange={(event) => updateManual('averageServiceMinutes', event.target.value)} required/></label>
          <label>Observation quality<select value={manual.quality} onChange={(event) => updateManual('quality', event.target.value)}><option value="verified">Verified by operator</option><option value="partial">Partially verified</option><option value="estimated">Estimated / demonstration</option></select></label>
          <div className="qwf-form-actions"><button className="qwf-button" type="submit">Add aggregate interval</button></div>
        </form>
        <p className="qwf-privacy-note"><ShieldCheck size={16}/> Do not enter token numbers, names, phone numbers, application IDs or individual waiting times. Only counts grouped by service and time interval are accepted.</p>
      </section>

      <section className="qwf-panel">
        <div className="qwf-section-heading">
          <div><span>04 · RULE CALIBRATION</span><h2>Configure freshness and service rules</h2></div>
        </div>
        <form className="qwf-form-grid qwf-rule-form" onSubmit={applyRules}>
          <label>Maximum source age (minutes)<input type="number" min="15" max="1440" value={rules.maxAgeMinutes} onChange={(event) => setRules({ ...rules, maxAgeMinutes: event.target.value })}/></label>
          <label>Override rolling service median (optional)<input type="number" min="0.5" max="240" step="0.5" value={rules.serviceMinutes} placeholder="Use observed median" onChange={(event) => setRules({ ...rules, serviceMinutes: event.target.value })}/></label>
          <div className="qwf-form-actions"><button className="qwf-button" type="submit">Apply session rules</button></div>
        </form>
        <p className="qwf-muted">Rule version {QUEUE_RULE_VERSION}. The freshness gate suppresses estimates when the newest observation exceeds the configured age. Changes apply only in this browser session.</p>
      </section>

      <section className="qwf-panel">
        <div className="qwf-section-heading">
          <div><span>05 · MODEL CALIBRATION</span><h2>Evaluate against independently observed waits</h2></div>
        </div>
        <div className="qwf-form-grid">
          <label>Actual wait samples in minutes (comma-separated)
            <input value={actualWaitSamples} onChange={(event) => setActualWaitSamples(event.target.value)} placeholder="e.g. 12, 18, 24, 31" maxLength={1000}/>
          </label>
          <label>Corresponding predicted samples in minutes
            <input value={predictedWaitSamples} onChange={(event) => setPredictedWaitSamples(event.target.value)} placeholder="e.g. 10, 20, 22, 28" maxLength={1000}/>
          </label>
        </div>
        <div className="qwf-metrics qwf-evaluation-metrics">
          <Metric icon={BarChart3} label="Evaluation pairs" value={evaluation.sampleCount} hint="Independent observations"/>
          <Metric icon={Activity} label="Mean absolute error" value={evaluation.mae == null ? '—' : evaluation.mae + ' min'} hint="Lower is better"/>
          <Metric icon={Clock3} label="Median absolute error" value={evaluation.medianAbsoluteError == null ? '—' : evaluation.medianAbsoluteError + ' min'} hint="Robust error summary"/>
          <Metric icon={ShieldCheck} label="Within 10 minutes" value={evaluation.withinTenMinutes == null ? '—' : evaluation.withinTenMinutes + '%'} hint="Observed pair share"/>
        </div>
        <p className="qwf-muted">Only enter independently measured, privacy-safe aggregate evaluation pairs. Do not enter token-level or applicant-specific wait histories. Empty / unmatched pairs are excluded; this prototype does not store evaluation data beyond the page session.</p>
      </section>

      <section className="qwf-panel">
        <div className="qwf-section-heading">
          <div><span>06 · MANUAL CORRECTION</span><h2>Propose a wait-time correction</h2></div>
        </div>
        <form className="qwf-form-grid" onSubmit={proposeOverride}>
          <label>Observed wait (minutes)<input type="number" min="0" max="720" value={overrideDraft.waitMinutes} onChange={(event) => setOverrideDraft({ ...overrideDraft, waitMinutes: event.target.value })} required/></label>
          <label>Reason for correction<input value={overrideDraft.reason} onChange={(event) => setOverrideDraft({ ...overrideDraft, reason: event.target.value })} minLength="12" maxLength="500" placeholder="e.g. temporary counter closure" required/></label>
          <div className="qwf-form-actions"><button className="qwf-button" type="submit">Submit for supervisor review</button></div>
        </form>
        {overrideConflicts.length > 0 && <div className="qwf-alert qwf-alert-error" role="alert"><strong>Override conflict:</strong> {overrideConflicts.map((item) => item.message).join(' ')}</div>}
        {overrides.length > 0 && <div className="qwf-table-wrap"><table><thead><tr><th>Proposed wait</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead><tbody>
          {overrides.map((item) => <tr key={item.id}><td>{item.waitMinutes} min</td><td>{item.reason}</td><td><StatusPill status={item.status === 'approved' ? 'good' : 'partial'}>{item.status}</StatusPill></td><td>{item.status === 'pending' && supervisor ? <button type="button" className="qwf-text-button" onClick={() => approveOverride(item.id)}>Approve</button> : '—'}</td></tr>)}
        </tbody></table></div>}
        {!supervisor && <p className="qwf-muted">Supervisor approval controls are available only to users whose account role is recognised as a supervisor / administrator. Production deployments must enforce approval on the server.</p>}
      </section>

      <section className="qwf-panel">
        <div className="qwf-section-heading">
          <div><span>07 · AUDIT AND EXPORT</span><h2>Session audit and aggregate report</h2></div>
          <button type="button" className="qwf-button qwf-button-secondary" onClick={exportReport} disabled={forecast.status !== 'available'}><Download size={15}/> Export CSV</button>
        </div>
        <div className="qwf-data-strip">
          <span>Model: <strong>{QUEUE_MODEL_VERSION}</strong></span>
          <span>Rule: <strong>{QUEUE_RULE_VERSION}</strong></span>
          <span>Audit events: <strong>{audit.length}</strong></span>
          <span>Approved overrides: <strong>{overrides.filter((item) => item.status === 'approved').length}</strong></span>
        </div>
        {audit.length > 0 ? <ol className="qwf-audit-list">{audit.map((item) => <li key={item.id}><strong>{item.action}</strong><span>{item.actorRole}</span><small>{formatTime(item.at)} · {item.reason}</small></li>)}</ol> : <p className="qwf-muted">No changes have been recorded in this session.</p>}
        <div className="qwf-actions"><button type="button" className="qwf-button qwf-button-danger" onClick={clearData}>Clear session data</button></div>
      </section>

      {errors.length > 0 && <div className="qwf-alert qwf-alert-error" role="alert"><strong>Check these fields:</strong><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul></div>}
      {message && <p className="qwf-message" role="status">{message}</p>}

      <section className="qwf-panel qwf-footnotes">
        <h2>Data governance and integration notes</h2>
        <ul>
          <li><strong>Aggregate-only schema:</strong> interval counts, service category, staffed counters, average service duration and source timestamps. No person-level record is required.</li>
          <li><strong>Provenance:</strong> source type, source ID, observation timestamp, quality state and model / rule version travel with each forecast.</li>
          <li><strong>Uncertainty:</strong> the displayed range is an empirical deviation band when sufficient observations exist; otherwise a conservative placeholder band is used and confidence remains low.</li>
          <li><strong>Baseline:</strong> the dashboard shows a median queue-workload baseline beside the model estimate. Accuracy must be measured against independently observed wait samples before operational use.</li>
          <li><strong>Fallback:</strong> stale, unavailable or invalid source data suppresses the live estimate rather than presenting an old number as current.</li>
          <li><strong>Access control:</strong> the page recognises supervisor roles for the demonstration UI. Shared production approval, tamper-resistant audit logs and data access must be enforced by a backend service.</li>
          <li><strong>Integration:</strong> connect an approved municipal queue API that supplies aggregated interval observations and civic asset IDs. Never connect token-level or applicant-level datasets.</li>
          <li><strong>Fairness:</strong> forecast outputs cannot reorder the queue, modify statutory appointment order, or override disability / senior-citizen accommodations.</li>
        </ul>
      </section>
    </main>
  );
}

export default QueueWaitForecastDashboard;
