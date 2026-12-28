import { useMemo, useState } from 'react';
import { AlertTriangle, Bell, Clock3, Download, FileCheck2, ShieldCheck, Scale } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  SLA_POLICY_VERSION,
  SLA_SERVICE_TYPES,
  buildSlaRiskExport,
  compareSlaRiskBaseline,
  evaluateSlaRecord,
  safeSlaCsv,
  validateAggregateGrievance,
} from './slaRiskService';
import { validateSlaPolicy } from './slaPolicyEngine';
import { SLA_MODEL_VERSION, evaluateSlaModelMetrics, verifySignedModelManifest } from './slaPredictionModel';
import {
  calculateRetentionExpiry,
  canTransitionReview,
  createSlaAuditEvent,
  validateCorrectionAppeal,
  validateRetentionRequest,
  validateReviewDecision,
} from './slaReviewWorkflow';
import {
  createFallbackRunbook,
  enqueueSlaNotification,
  isNotificationReady,
  scheduleNotificationRetry,
} from './slaNotificationOutbox';
import './GrievanceSlaRiskSimulator.css';

const formatDate = (value) => value ? new Date(value).toLocaleString() : 'Not verified';
const percent = (value) => value == null ? '—' : value + '%';
const parseNumberList = (value) => value.split(',').map((item) => item.trim()).filter(Boolean).map(Number);

const DEFAULT_POLICY = {
  policyId: 'sample-policy-01',
  authority: 'Enter the responsible public authority',
  jurisdiction: 'Enter State / district / service jurisdiction',
  serviceType: 'grievance',
  url: 'https://',
  publishedAt: new Date(Date.now() - 31 * 86400000).toISOString().slice(0, 10),
  effectiveFrom: new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10),
  effectiveTo: '',
  checkedAt: new Date().toISOString().slice(0, 10),
  slaBusinessDays: '30',
  calendar: 'business-days',
  version: '1',
  verified: false,
};

const DEFAULT_RECORD = {
  recordId: 'aggregate-case-01',
  assetId: 'ward-office-01',
  serviceType: 'grievance',
  receivedAt: new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 16),
  observedAt: new Date().toISOString().slice(0, 16),
  remainingOfficialHours: '480',
  queueAgeHours: '240',
  pendingItems: '140',
  staffedUnits: '5',
  dailyCapacity: '35',
  historicalBreachRate: '0.18',
  workloadTrend: '0.2',
  sourceId: 'operator-aggregate-feed',
  sourceQuality: 'partial',
  ward: 'Ward 12',
  district: 'Sample district',
};

function Status({ value, children }) {
  return <span className={'sla-status sla-status-' + value}>{children || value}</span>;
}

function Stat({ label, value, note }) {
  return <article className="sla-stat"><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</article>;
}

function GrievanceSlaRiskSimulator() {
  const { user } = useAuth();
  const role = String(user?.role || '').toLowerCase();
  const reviewer = ['admin', 'sla-supervisor', 'review-officer'].includes(role);
  const retentionOfficer = ['admin', 'data-protection-officer'].includes(role);
  const [policyDraft, setPolicyDraft] = useState(DEFAULT_POLICY);
  const [policy, setPolicy] = useState(null);
  const [recordDraft, setRecordDraft] = useState(DEFAULT_RECORD);
  const [records, setRecords] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [audit, setAudit] = useState([]);
  const [appeals, setAppeals] = useState([]);
  const [errors, setErrors] = useState([]);
  const [notice, setNotice] = useState('');
  const [actualOutcomes, setActualOutcomes] = useState('');
  const [predictedProbabilities, setPredictedProbabilities] = useState('');
  const [manifestText, setManifestText] = useState('');
  const [signature, setSignature] = useState('');
  const [publicKey, setPublicKey] = useState('');
  const [verification, setVerification] = useState(null);
  const [filters, setFilters] = useState({ ward: '', district: '', serviceTypes: [], risk: 'all', status: 'all' });

  const latest = records[records.length - 1] || null;
  const currentAssessment = useMemo(() => {
    if (!latest || !policy) return null;
    return evaluateSlaRecord({ record: latest, policy, now: Date.now(), sampleCount: records.length });
  }, [latest, policy, records.length]);
  const actualValues = useMemo(() => parseNumberList(actualOutcomes), [actualOutcomes]);
  const predictedValues = useMemo(() => parseNumberList(predictedProbabilities), [predictedProbabilities]);
  const metrics = useMemo(() => compareSlaRiskBaseline(
    actualValues.map((actualBreach) => ({ actualBreach })),
    predictedValues.map((probability) => ({ probability })),
  ), [actualValues, predictedValues]);
  const modelMetrics = useMemo(() => evaluateSlaModelMetrics(actualValues, predictedValues), [actualValues, predictedValues]);
  const fallback = useMemo(() => createFallbackRunbook({
    policyUrl: policy?.url,
    responsibleOffice: policy?.authority,
  }), [policy]);

  const updatePolicy = (key, value) => setPolicyDraft((previous) => ({ ...previous, [key]: value }));
  const updateRecord = (key, value) => setRecordDraft((previous) => ({ ...previous, [key]: value }));

  const savePolicy = (event) => {
    event.preventDefault();
    const result = validateSlaPolicy({
      ...policyDraft,
      publishedAt: policyDraft.publishedAt,
      effectiveFrom: policyDraft.effectiveFrom,
      effectiveTo: policyDraft.effectiveTo || null,
      checkedAt: policyDraft.checkedAt,
      slaBusinessDays: policyDraft.slaBusinessDays,
    });
    if (!result.ok) {
      setErrors(result.errors);
      setNotice('');
      return;
    }
    setPolicy(result.value);
    setErrors([]);
    setNotice(result.value.verified
      ? 'Policy details saved with a user attestation. A production service must independently verify the official source before treating it as authoritative.'
      : 'Policy details saved as unverified. The official deadline will remain unknown until the source is confirmed.');
  };

  const addRecord = (event) => {
    event.preventDefault();
    if (!policy) {
      setErrors(['Add the applicable SLA policy before evaluating an aggregate record.']);
      return;
    }
    const result = validateAggregateGrievance({
      ...recordDraft,
      receivedAt: recordDraft.receivedAt,
      observedAt: recordDraft.observedAt,
      remainingOfficialHours: recordDraft.remainingOfficialHours,
      queueAgeHours: recordDraft.queueAgeHours,
      pendingItems: recordDraft.pendingItems,
      staffedUnits: recordDraft.staffedUnits,
      dailyCapacity: recordDraft.dailyCapacity,
      historicalBreachRate: Number(recordDraft.historicalBreachRate) / 100,
      workloadTrend: recordDraft.workloadTrend,
      policyId: policy.policyId,
      sourceTimestamp: recordDraft.observedAt,
    });
    if (!result.ok) {
      setErrors(result.errors);
      setNotice('');
      return;
    }
    const item = {
      ...result.value,
      recordId: recordDraft.recordId,
      ward: recordDraft.ward || '',
      district: recordDraft.district || '',
      sampleCount: records.length + 1,
      policyId: policy.policyId,
    };
    const assessment = evaluateSlaRecord({ record: item, policy, now: Date.now(), sampleCount: records.length + 1 });
    setRecords((previous) => [...previous, { ...item, assessment }].slice(-500));
    setReviews((previous) => [...previous, { recordId: item.recordId, status: 'pending', reason: 'Awaiting human review', createdAt: Date.now() }]);
    setAudit((previous) => [...previous, createSlaAuditEvent({
      actorRole: role || 'citizen',
      action: 'aggregate-record-added',
      targetId: item.recordId,
      reason: 'Aggregate operational observation added to the local session.',
    })]);
    setErrors([]);
    setNotice('Aggregate record evaluated in this browser session. No grievance text or applicant identity was collected.');
  };

  const reviewRecord = (recordId, status) => {
    if (!reviewer) return;
    const current = reviews.find((item) => item.recordId === recordId);
    if (!canTransitionReview(current?.status, status)) {
      setErrors(['This review status transition is not permitted.']);
      return;
    }
    const result = validateReviewDecision({
      recordId,
      status,
      actorRole: role === 'admin' ? 'admin' : role,
      reason: status === 'corrected' ? 'Human reviewer checked the aggregate source and policy context.' : 'Human reviewer opened a documented follow-up review.',
      at: Date.now(),
    });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setReviews((previous) => previous.map((item) => item.recordId === recordId ? { ...item, ...result.value } : item));
    setAudit((previous) => [...previous, createSlaAuditEvent({
      actorRole: role,
      action: 'review-' + status,
      targetId: recordId,
      reason: result.value.reason,
    })]);
    setNotice('Human review status updated in the current session. It does not change the published SLA deadline.');
  };

  const createAppeal = (recordId) => {
    const current = reviews.find((item) => item.recordId === recordId);
    if (!canTransitionReview(current?.status, 'appealed')) {
      setErrors(['This review status cannot be appealed from its current state.']);
      return;
    }
    const result = validateCorrectionAppeal({
      recordId,
      type: 'appeal',
      reason: 'Request independent review of the source data or policy interpretation.',
    });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setAppeals((previous) => [...previous, result.value]);
    setReviews((previous) => previous.map((item) => item.recordId === recordId ? { ...item, status: 'appealed' } : item));
    setAudit((previous) => [...previous, createSlaAuditEvent({
      actorRole: role || 'citizen',
      action: 'appeal-created',
      targetId: recordId,
      reason: result.value.reason,
    })]);
    setNotice('Appeal recorded locally for human follow-up. No automated penalty or escalation was triggered.');
  };

  const queueNotification = (recordId) => {
    const result = enqueueSlaNotification({
      recordId,
      action: 'human-review-reminder',
      scope: policy?.policyId || 'sla',
      message: 'A public-service SLA record is awaiting a human review.',
    }, notifications);
    if (!result.ok) {
      setErrors([result.error]);
      return;
    }
    if (result.duplicate) {
      setNotice('An idempotent notification with this key is already queued.');
      return;
    }
    setNotifications((previous) => [...previous, result.value]);
    setNotice('Notification added to the local outbox. This prototype does not send SMS, email or external messages.');
  };

  const retryNotification = (id) => {
    setNotifications((previous) => previous.map((item) => {
      if (item.id !== id) return item;
      if (!isNotificationReady(item, Date.now())) return item;
      const result = scheduleNotificationRetry(item, Date.now());
      return result.ok ? result.value : item;
    }));
    setNotice('Retry schedule updated. If the retry limit is reached, use the documented manual fallback.');
  };

  const exportReport = () => {
    const rows = buildSlaRiskExport(records.map((item) => {
      const assessment = evaluateSlaRecord({ record: item, policy, now: Date.now(), sampleCount: records.length });
      return {
        recordId: item.recordId,
        serviceType: item.serviceType,
        ward: item.ward,
        district: item.district,
        officialStatus: assessment.officialStatus,
        prediction: assessment.prediction,
        uncertainty: assessment.uncertainty,
        modelVersion: assessment.modelVersion,
        policyVersion: assessment.policyVersion,
      };
    }));
    const blob = new Blob([safeSlaCsv(rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'grievance-sla-risk-aggregate.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const verifyManifest = async () => {
    try {
      const manifest = JSON.parse(manifestText);
      const result = await verifySignedModelManifest({ manifest, signature, publicKey });
      setVerification(result);
    } catch {
      setVerification({ verified: false, status: 'invalid-json', explanation: 'Model manifest must be valid JSON.' });
    }
  };

  const deleteSessionRecord = (recordId) => {
    const result = validateRetentionRequest({ recordId, actorRole: retentionOfficer ? (role === 'admin' ? 'admin' : role) : 'citizen' });
    if (!result.ok) {
      setErrors([result.error]);
      return;
    }
    setRecords((previous) => previous.filter((item) => item.recordId !== recordId));
    setReviews((previous) => previous.filter((item) => item.recordId !== recordId));
    setAppeals((previous) => previous.filter((item) => item.recordId !== recordId));
    setNotifications((previous) => previous.filter((item) => item.recordId !== recordId));
    setAudit((previous) => [...previous, createSlaAuditEvent({
      actorRole: role,
      action: 'session-record-deleted',
      targetId: recordId,
      reason: 'Authorised retention request processed in the local session.',
    })]);
    setNotice('Session record deleted from this page state. Production deletion must also cover backups and downstream processors.');
  };

  const filteredReviews = reviews.filter((review) => {
    const record = records.find((item) => item.recordId === review.recordId);
    if (!record) return false;
    if (filters.ward && !record.ward.toLowerCase().includes(filters.ward.toLowerCase())) return false;
    if (filters.district && !record.district.toLowerCase().includes(filters.district.toLowerCase())) return false;
    if (filters.serviceTypes.length && !filters.serviceTypes.includes(record.serviceType)) return false;
    if (filters.risk !== 'all' && record.assessment?.prediction?.risk !== filters.risk) return false;
    return filters.status === 'all' || filters.status === review.status;
  });

  return (
    <main className="sla-page">
      <header className="sla-hero">
        <div>
          <p className="sla-eyebrow">NSOC26 · ISSUE #2767 · POLICY-GROUNDED DECISION SUPPORT</p>
          <h1>Public grievance SLA risk simulator</h1>
          <p>Separate the published service deadline from an advisory workload-risk estimate. Every review, correction and appeal stays under human control.</p>
          <div className="sla-tags"><Status value="advisory">Prediction is advisory</Status><Status value="neutral">Model {SLA_MODEL_VERSION}</Status><Status value="neutral">Policy schema {SLA_POLICY_VERSION}</Status></div>
        </div>
        <Scale size={40} aria-hidden="true"/>
      </header>

      <section className="sla-warning">
        <AlertTriangle size={20} aria-hidden="true"/>
        <div><strong>Never automate penalties, denial or statutory escalation from a risk score.</strong><p>The authoritative due date is calculated only from a verified published SLA policy. A predicted breach probability cannot modify that date or replace a human review / appeal.</p></div>
      </section>

      <section className="sla-panel">
        <div className="sla-heading"><div><span>01 · POLICY / DETERMINISTIC RULES</span><h2>Register the published service deadline</h2></div><FileCheck2 size={22}/></div>
        <form className="sla-grid" onSubmit={savePolicy}>
          <label>Policy identifier<input value={policyDraft.policyId} onChange={(event) => updatePolicy('policyId', event.target.value)} maxLength={64} required/></label>
          <label>Publishing authority<input value={policyDraft.authority} onChange={(event) => updatePolicy('authority', event.target.value)} maxLength={160} required/></label>
          <label>Jurisdiction<input value={policyDraft.jurisdiction} onChange={(event) => updatePolicy('jurisdiction', event.target.value)} maxLength={120} required/></label>
          <label>Service category<select value={policyDraft.serviceType} onChange={(event) => updatePolicy('serviceType', event.target.value)}>{SLA_SERVICE_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label className="sla-span-two">Official source URL<input type="url" value={policyDraft.url} onChange={(event) => updatePolicy('url', event.target.value)} placeholder="https://official.gov.in/service-sla" required/></label>
          <label>Published date<input type="date" value={policyDraft.publishedAt} onChange={(event) => updatePolicy('publishedAt', event.target.value)} required/></label>
          <label>Effective from<input type="date" value={policyDraft.effectiveFrom} onChange={(event) => updatePolicy('effectiveFrom', event.target.value)} required/></label>
          <label>Effective to (optional)<input type="date" value={policyDraft.effectiveTo} onChange={(event) => updatePolicy('effectiveTo', event.target.value)}/></label>
          <label>Last checked date<input type="date" value={policyDraft.checkedAt} onChange={(event) => updatePolicy('checkedAt', event.target.value)} required/></label>
          <label>Published SLA duration (days)<input type="number" min="0" max="3650" value={policyDraft.slaBusinessDays} onChange={(event) => updatePolicy('slaBusinessDays', event.target.value)} required/></label>
          <label>Deadline calendar<select value={policyDraft.calendar} onChange={(event) => updatePolicy('calendar', event.target.value)}><option value="business-days">Business days (weekends excluded)</option><option value="calendar-days">Calendar days</option></select></label>
          <label>Policy version<input value={policyDraft.version} onChange={(event) => updatePolicy('version', event.target.value)} maxLength={40}/></label>
          <label className="sla-check"><input type="checkbox" checked={policyDraft.verified} onChange={(event) => updatePolicy('verified', event.target.checked)}/> I have independently checked this source against the current official notice.</label>
          <div className="sla-actions"><button className="sla-button" type="submit">Save policy details</button></div>
        </form>
        {policy && <div className="sla-policy-state"><Status value={policy.verified ? 'partial' : 'warning'}>{policy.verified ? 'User-attested source' : 'Unverified source'}</Status><p>{policy.authority} · {policy.jurisdiction} · {policy.slaBusinessDays} {policy.calendar}</p><a href={policy.url} target="_blank" rel="noreferrer">Open the source notice</a><small>Browser attestation is not a digital signature or independent government verification.</small></div>}
      </section>

      <section className="sla-panel">
        <div className="sla-heading"><div><span>02 · AGGREGATE WORKLOAD INPUT</span><h2>Evaluate a privacy-minimised operational record</h2></div><ShieldCheck size={22}/></div>
        <form className="sla-grid" onSubmit={addRecord}>
          <label>Non-identifying record code<input value={recordDraft.recordId} onChange={(event) => updateRecord('recordId', event.target.value)} maxLength={80} required/></label>
          <label>Civic asset ID<input value={recordDraft.assetId} onChange={(event) => updateRecord('assetId', event.target.value)} maxLength={64} required/></label>
          <label>Service category<select value={recordDraft.serviceType} onChange={(event) => updateRecord('serviceType', event.target.value)}>{SLA_SERVICE_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label>Received timestamp<input type="datetime-local" value={recordDraft.receivedAt} onChange={(event) => updateRecord('receivedAt', event.target.value)} required/></label>
          <label>Observation timestamp<input type="datetime-local" value={recordDraft.observedAt} onChange={(event) => updateRecord('observedAt', event.target.value)} required/></label>
          <label>Remaining official SLA hours<input type="number" min="0" value={recordDraft.remainingOfficialHours} onChange={(event) => updateRecord('remainingOfficialHours', event.target.value)} required/></label>
          <label>Aggregate queue age (hours)<input type="number" min="0" value={recordDraft.queueAgeHours} onChange={(event) => updateRecord('queueAgeHours', event.target.value)} required/></label>
          <label>Pending items in service cohort<input type="number" min="0" value={recordDraft.pendingItems} onChange={(event) => updateRecord('pendingItems', event.target.value)} required/></label>
          <label>Staffed service units<input type="number" min="0" value={recordDraft.staffedUnits} onChange={(event) => updateRecord('staffedUnits', event.target.value)} required/></label>
          <label>Published daily capacity<input type="number" min="0" value={recordDraft.dailyCapacity} onChange={(event) => updateRecord('dailyCapacity', event.target.value)} required/></label>
          <label>Historical breach rate (%)<input type="number" min="0" max="100" step="0.1" value={recordDraft.historicalBreachRate} onChange={(event) => updateRecord('historicalBreachRate', event.target.value)} required/></label>
          <label>Workload trend (-1 to +1)<input type="number" min="-1" max="1" step="0.1" value={recordDraft.workloadTrend} onChange={(event) => updateRecord('workloadTrend', event.target.value)} required/></label>
          <label>Aggregate source ID<input value={recordDraft.sourceId} onChange={(event) => updateRecord('sourceId', event.target.value)} maxLength={64} required/></label>
          <label>Source quality<select value={recordDraft.sourceQuality} onChange={(event) => updateRecord('sourceQuality', event.target.value)}><option value="verified">Verified</option><option value="partial">Partially verified</option><option value="estimated">Estimated</option></select></label>
          <label>Ward (aggregate grouping)<input value={recordDraft.ward} onChange={(event) => updateRecord('ward', event.target.value)} maxLength={80}/></label>
          <label>District (aggregate grouping)<input value={recordDraft.district} onChange={(event) => updateRecord('district', event.target.value)} maxLength={80}/></label>
          <div className="sla-actions"><button className="sla-button" type="submit">Calculate SLA risk</button></div>
        </form>
        <p className="sla-privacy"><ShieldCheck size={16}/> No complainant name, phone, application ID, token number, identity number or grievance text is accepted. Enter only cohort-level workload features.</p>
      </section>

      {currentAssessment && <section className="sla-panel">
        <div className="sla-heading"><div><span>03 · EXPLAINABLE ASSESSMENT</span><h2>Official deadline and predicted risk are separate</h2></div><Clock3 size={22}/></div>
        {currentAssessment.status === 'available' ? <>
          <div className="sla-results">
            <article><small>Official policy deadline</small><strong>{formatDate(currentAssessment.officialDeadline.dueAt)}</strong><Status value={currentAssessment.officialStatus.status}>{currentAssessment.officialStatus.label}</Status></article>
            <article><small>Predicted breach probability</small><strong>{percent(currentAssessment.prediction.probabilityPercent)}</strong><Status value={currentAssessment.prediction.risk}>{currentAssessment.prediction.risk} risk</Status></article>
            <article><small>Heuristic uncertainty band</small><strong>{percent(currentAssessment.uncertainty.lowerPercent)} – {percent(currentAssessment.uncertainty.upperPercent)}</strong><small>{currentAssessment.uncertainty.caveat}</small></article>
          </div>
          <div className="sla-explain"><h3>Risk factors used</h3><ul>{currentAssessment.prediction.explanation.map((item) => <li key={item}>{item}</li>)}</ul><p>Model version {currentAssessment.modelVersion}; policy version {currentAssessment.policyVersion}. Risk score is advisory and does not alter the official deadline.</p></div>
        </> : <div className="sla-empty"><AlertTriangle size={20}/><strong>Risk estimate withheld</strong><p>{currentAssessment.reason}</p><p>Policy status: {currentAssessment.officialStatus?.label || 'Unknown'}. Confirm the current published notice and source feed.</p></div>}
      </section>}

      <section className="sla-panel">
        <div className="sla-heading"><div><span>04 · HUMAN REVIEW / APPEAL</span><h2>Review queue and correction pathway</h2></div></div>
        <div className="sla-filter-grid">
          <label>Ward filter<input value={filters.ward} onChange={(event) => setFilters({ ...filters, ward: event.target.value })}/></label>
          <label>District filter<input value={filters.district} onChange={(event) => setFilters({ ...filters, district: event.target.value })}/></label>
          <label>Review status<select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="all">All statuses</option><option value="pending">Pending</option><option value="in-review">In review</option><option value="corrected">Corrected</option><option value="appealed">Appealed</option><option value="closed">Closed</option></select></label>
          <label>Service category<select value={filters.serviceTypes[0] || 'all'} onChange={(event) => setFilters({ ...filters, serviceTypes: event.target.value === 'all' ? [] : [event.target.value] })}><option value="all">All service types</option>{SLA_SERVICE_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label>Predicted risk<select value={filters.risk} onChange={(event) => setFilters({ ...filters, risk: event.target.value })}><option value="all">All risk levels</option><option value="low">Low</option><option value="moderate">Moderate</option><option value="high">High</option></select></label>
        </div>
        {filteredReviews.length ? <div className="sla-table-wrap"><table><thead><tr><th>Record</th><th>Service</th><th>Review state</th><th>Human action</th></tr></thead><tbody>
          {filteredReviews.map((item) => {
            const record = records.find((entry) => entry.recordId === item.recordId);
            return <tr key={item.recordId}><td>{item.recordId}</td><td>{record?.serviceType}</td><td><Status value={item.status}>{item.status}</Status></td><td>
              {reviewer && ['pending', 'in-review', 'appealed'].includes(item.status) && <button type="button" className="sla-link-button" onClick={() => reviewRecord(item.recordId, item.status === 'in-review' ? 'corrected' : 'in-review')}>{item.status === 'in-review' ? 'Mark reviewed' : 'Start review'}</button>}
              {!['appealed', 'closed'].includes(item.status) && <button type="button" className="sla-link-button" onClick={() => createAppeal(item.recordId)}>Request appeal</button>}
              {retentionOfficer && <button type="button" className="sla-link-button" onClick={() => deleteSessionRecord(item.recordId)}>Delete session record</button>}
            </td></tr>;
          })}
        </tbody></table></div> : <p className="sla-muted">No review records match these filters.</p>}
        {!reviewer && <p className="sla-muted">Review decisions are visible only to recognised reviewer roles. A production backend must enforce this policy independently of the interface.</p>}
        {appeals.length > 0 && <p className="sla-muted">{appeals.length} appeal request(s) are waiting for human handling.</p>}
      </section>

      <section className="sla-panel">
        <div className="sla-heading"><div><span>05 · RELIABLE NOTIFICATIONS</span><h2>Idempotent outbox and manual fallback</h2></div><Bell size={22}/></div>
        {records.map((item) => <div className="sla-outbox-row" key={item.recordId}><span>{item.recordId}</span><button type="button" className="sla-link-button" onClick={() => queueNotification(item.recordId)}>Queue review reminder</button></div>)}
        {notifications.length > 0 ? <div className="sla-table-wrap"><table><thead><tr><th>Outbox item</th><th>State</th><th>Attempts</th><th>Next action</th></tr></thead><tbody>{notifications.map((item) => <tr key={item.id}><td>{item.recordId}</td><td>{item.state}</td><td>{item.attempts}</td><td><button type="button" className="sla-link-button" onClick={() => retryNotification(item.id)}>Schedule retry</button></td></tr>)}</tbody></table></div> : <p className="sla-muted">No notifications queued. The prototype does not send external messages.</p>}
        <div className="sla-runbook"><strong>Manual fallback</strong><ol>{fallback.steps.map((step) => <li key={step}>{step}</li>)}</ol></div>
      </section>

      <section className="sla-panel">
        <div className="sla-heading"><div><span>06 · MODEL EVALUATION</span><h2>Compare predictions with independent outcomes</h2></div></div>
        <div className="sla-grid">
          <label>Actual breach outcomes (0 or 1, comma-separated)<input value={actualOutcomes} onChange={(event) => setActualOutcomes(event.target.value)} placeholder="0, 1, 0, 0, 1"/></label>
          <label>Predicted probabilities (0–1, comma-separated)<input value={predictedProbabilities} onChange={(event) => setPredictedProbabilities(event.target.value)} placeholder="0.2, 0.7, 0.3, 0.1, 0.8"/></label>
        </div>
        <div className="sla-results sla-metrics"><Stat label="Evaluation pairs" value={modelMetrics.sampleCount}/><Stat label="Brier score" value={modelMetrics.brierScore ?? '—'} note="Lower is better"/><Stat label="Accuracy at 50%" value={percent(modelMetrics.accuracyAt50)}/><Stat label="Baseline Brier" value={metrics.baselineBrierScore ?? '—'}/></div>
        <p className="sla-muted">Use independently labelled historical outcomes. The heuristic model is not validated for operational decisions until measured by service type, jurisdiction, season and ward against a baseline.</p>
      </section>

      <section className="sla-panel">
        <div className="sla-heading"><div><span>07 · MODEL INTEGRITY</span><h2>Verify signed model metadata</h2></div><ShieldCheck size={22}/></div>
        <label className="sla-full-label">Model manifest JSON<textarea rows="4" value={manifestText} onChange={(event) => setManifestText(event.target.value)} placeholder='{"modelVersion":"grievance-sla-risk-v1","keyVersion":"key-2026-01"}'/></label>
        <div className="sla-grid">
          <label>Ed25519 signature (base64)<input value={signature} onChange={(event) => setSignature(event.target.value)}/></label>
          <label>Trusted raw public key (base64)<input value={publicKey} onChange={(event) => setPublicKey(event.target.value)}/></label>
        </div>
        <button type="button" className="sla-button" onClick={verifyManifest}>Verify manifest signature</button>
        {verification && <p className="sla-verification"><Status value={verification.verified ? 'good' : 'warning'}>{verification.status}</Status> {verification.explanation || 'Signature verification result recorded.'}</p>}
      </section>

      <section className="sla-panel">
        <div className="sla-heading"><div><span>08 · REPORT / RETENTION</span><h2>Export aggregate report and manage session retention</h2></div><Download size={22}/></div>
        <div className="sla-actions"><button type="button" className="sla-button" onClick={exportReport} disabled={!records.length}>Export aggregate CSV</button><button type="button" className="sla-button sla-secondary" onClick={() => { setRecords([]); setReviews([]); setAppeals([]); setNotifications([]); setAudit([]); setPolicy(null); setNotice('Local session data cleared. No records were submitted to a server.'); }}>Clear all session data</button></div>
        <p className="sla-muted">Configured prototype retention target: {SLA_POLICY_VERSION} · {SLA_RETENTION_DAYS} days. Session data is held in memory only and is cleared on reload. Production systems must implement and audit deletion across primary storage, backups and processors.</p>
        {records.map((item) => <small className="sla-retention-line" key={item.recordId}>{item.recordId}: expiry target {formatDate(calculateRetentionExpiry(item.observedAt))}</small>)}
      </section>

      <section className="sla-panel sla-footnotes">
        <h2>Threat model, data flow and operating boundaries</h2>
        <ul>
          <li><strong>Input trust:</strong> source timestamps, published policy URLs, capacity and historical rates can be stale, incomplete or manipulated. Validate source provenance and reconcile with the responsible authority.</li>
          <li><strong>Model abuse:</strong> a risk score can stigmatise a ward or be misused as an automated penalty. Keep the official due date and predicted probability in separate UI fields and prohibit automatic enforcement.</li>
          <li><strong>Privacy:</strong> use aggregate cohort counts only. Never import complainant text, identity documents, phone numbers, biometrics, token-level histories or personal contact destinations.</li>
          <li><strong>Role controls:</strong> reviewer and retention controls are prototype UI gates. Enforce authenticated least-privilege permissions, separation of duties and immutable audit on the server.</li>
          <li><strong>Integrity:</strong> model manifests can be checked with Ed25519 Web Crypto when a trusted public key is provisioned. Pin key versions and support key rotation / revocation in a backend registry.</li>
          <li><strong>Reliability:</strong> notifications use idempotency keys, bounded retries and manual fallback. The current outbox is in memory and does not send messages.</li>
          <li><strong>Appeal:</strong> users retain a human correction / appeal path. Risk scores cannot replace the statutory grievance officer or the published escalation route.</li>
        </ul>
      </section>

      {errors.length > 0 && <div className="sla-alert" role="alert"><strong>Review these inputs:</strong><ul>{errors.map((item) => <li key={item}>{item}</li>)}</ul></div>}
      {notice && <p className="sla-notice" role="status">{notice}</p>}
    </main>
  );
}

export default GrievanceSlaRiskSimulator;
