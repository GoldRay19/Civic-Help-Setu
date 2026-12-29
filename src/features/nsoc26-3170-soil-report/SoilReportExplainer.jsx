import { useMemo, useState } from 'react';
import { AlertCircle, Beaker, CalendarClock, FileText, Info, ShieldCheck } from 'lucide-react';
import {
  concentrationEquivalent,
  createSoilReport,
  correctReportValue,
  getFieldDefinition,
  getLabEvidenceState,
  getSafeReportDisclaimer,
  inspectReportValue,
  readSoilWorkspace,
  RETEST_STEPS,
  SOIL_REPORT_FIELDS,
  writeSoilWorkspace,
} from './soilReportExplainerService';
import './SoilReportExplainer.css';

function Field({ label, children }) {
  return <label className="sre-field"><span>{label}</span>{children}</label>;
}

function NewReportForm({ onSave, onCancel }) {
  const [reportReference, setReportReference] = useState('');
  const [laboratory, setLaboratory] = useState('');
  const [reportDate, setReportDate] = useState(new Date().toISOString().slice(0, 10));
  const [accreditationUrl, setAccreditationUrl] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [values, setValues] = useState(() => SOIL_REPORT_FIELDS.map((field) => ({ fieldId: field.id, value: '', unit: '' })));
  const [error, setError] = useState('');
  const update = (fieldId, key, value) => setValues((current) => current.map((item) => item.fieldId === fieldId ? { ...item, [key]: value } : item));
  const submit = (event) => {
    event.preventDefault();
    const result = createSoilReport({
      reportReference,
      source: { laboratory, reportDate, accreditationUrl, checkedAt },
      values,
    });
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    onSave(result.report);
  };
  return (
    <form className="sre-form" onSubmit={submit}>
      <div className="sre-heading"><div><small>Manual report transcription</small><h3>Add soil laboratory report</h3></div><button type="button" className="sre-secondary" onClick={onCancel}>Close</button></div>
      <p className="sre-warning">Enter values exactly as printed. Do not upload the original report or enter a farmer name, phone number, Aadhaar or precise farm address.</p>
      <div className="sre-form-grid">
        <Field label="Report reference"><input value={reportReference} onChange={(event) => setReportReference(event.target.value)} required maxLength={100}/></Field>
        <Field label="Laboratory name"><input value={laboratory} onChange={(event) => setLaboratory(event.target.value)} required maxLength={120}/></Field>
        <Field label="Report date"><input type="date" value={reportDate} onChange={(event) => setReportDate(event.target.value)}/></Field>
        <Field label="Public accreditation / authorization URL"><input type="url" value={accreditationUrl} onChange={(event) => setAccreditationUrl(event.target.value)} placeholder="https://"/></Field>
        <Field label="Source last checked"><input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)}/></Field>
      </div>
      <h4>Report values — preserve original units</h4>
      <div className="sre-values-grid">
        {values.map((item) => {
          const definition = getFieldDefinition(item.fieldId);
          return <div className="sre-value-row" key={item.fieldId}>
            <strong>{definition.label}</strong>
            <input aria-label={definition.label + ' value'} value={item.value} onChange={(event) => update(item.fieldId, 'value', event.target.value)} placeholder="Value / blank if absent"/>
            <input aria-label={definition.label + ' unit'} value={item.unit} onChange={(event) => update(item.fieldId, 'unit', event.target.value)} placeholder="Printed unit"/>
          </div>;
        })}
      </div>
      {error && <p className="sre-error" role="alert">{error}</p>}
      <button type="submit">Save report transcription</button>
    </form>
  );
}

function ReportCard({ report, onCorrect }) {
  const lab = getLabEvidenceState(report.source);
  return (
    <article className="sre-report-card">
      <header><div><small>Private report transcription · version {report.version}</small><h3>{report.reportReference}</h3><p>{report.source.laboratory} · {report.source.reportDate}</p></div><span className={`sre-evidence sre-evidence--${lab.status}`}>{lab.label}</span></header>
      <p className="sre-muted">{lab.detail}</p>
      {report.source.accreditationUrl && <a href={report.source.accreditationUrl} target="_blank" rel="noreferrer">Open entered accreditation / authorization source</a>}
      <div className="sre-result-list">
        {report.values.map((item) => {
          const definition = getFieldDefinition(item.fieldId);
          const inspection = inspectReportValue(item);
          return <div className="sre-result" key={item.fieldId}>
            <div><strong>{definition.label}</strong><span>{item.value === null ? 'Not reported' : item.value} {item.unit}</span></div>
            <p>{inspection.label}: {inspection.detail}</p>
            <button type="button" className="sre-secondary" onClick={() => onCorrect(report.id, item.fieldId)}>Correct transcription</button>
          </div>;
        })}
      </div>
      {report.correctionHistory.length > 0 && <details className="sre-history"><summary>{report.correctionHistory.length} manual correction(s) recorded</summary>{report.correctionHistory.map((entry, index) => <p key={entry.recordedAt + index}>{entry.fieldId}: {entry.previousValue} {entry.previousUnit} → {entry.nextValue} {entry.nextUnit}. {entry.reason}</p>)}</details>}
    </article>
  );
}

export default function SoilReportExplainer() {
  const [workspace, setWorkspace] = useState(() => readSoilWorkspace());
  const [panel, setPanel] = useState('');
  const [activeReport, setActiveReport] = useState('');
  const [activeField, setActiveField] = useState('');
  const [nextValue, setNextValue] = useState('');
  const [nextUnit, setNextUnit] = useState('');
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [conversionValue, setConversionValue] = useState('1');
  const [conversionFrom, setConversionFrom] = useState('mg/kg');
  const [conversionTo, setConversionTo] = useState('ppm');
  const conversion = useMemo(() => concentrationEquivalent(Number(conversionValue), conversionFrom, conversionTo), [conversionValue, conversionFrom, conversionTo]);

  const persist = (next, message) => {
    setWorkspace(next);
    const result = writeSoilWorkspace(next);
    setError(result.ok ? '' : result.message);
    setNotice(message);
  };

  const saveReport = (report) => {
    persist({ ...workspace, reports: [report, ...workspace.reports] }, 'Report transcription saved locally. It is not an official laboratory record.');
    setPanel('');
  };

  const startCorrection = (reportId, fieldId) => {
    const report = workspace.reports.find((item) => item.id === reportId);
    const value = report?.values.find((item) => item.fieldId === fieldId);
    setActiveReport(reportId);
    setActiveField(fieldId);
    setNextValue(value?.value ?? '');
    setNextUnit(value?.unit ?? '');
    setReason('');
    setPanel('correction');
  };

  const saveCorrection = (event) => {
    event.preventDefault();
    const report = workspace.reports.find((item) => item.id === activeReport);
    const result = correctReportValue(report, activeField, nextValue, nextUnit, reason);
    if (!result.ok) { setError(result.error); return; }
    persist({ ...workspace, reports: workspace.reports.map((item) => item.id === activeReport ? result.report : item) }, 'Manual transcription correction saved as a new report version. The original value is retained in history.');
    setPanel('');
  };

  return (
    <main className="sre-page">
      <header className="sre-hero"><small>NSOC26 · Soil health report literacy</small><h1>Government Soil-Testing Laboratory Report and Fertilizer-Recommendation Explainer</h1><p>Understand report labels and units while preserving the laboratory’s original values and source details.</p><div className="sre-warning"><AlertCircle size={18} aria-hidden="true"/><span>This tool does not diagnose soil, calculate fertilizer dosage or make crop-specific recommendations. No laboratory registry is connected; accreditation must be checked with the issuing authority.</span></div></header>

      <section className="sre-panel" aria-labelledby="sre-fields-title">
        <div className="sre-heading"><div><small>Plain-language reference</small><h2 id="sre-fields-title">Common soil report fields</h2></div><Beaker size={22} aria-hidden="true"/></div>
        <div className="sre-field-reference">{SOIL_REPORT_FIELDS.map((field) => <article key={field.id}><h3>{field.label}</h3><p>{field.explanation}</p><small>Common unit labels: {field.unitHints.join(', ')}</small></article>)}</div>
        <div className="sre-converter"><strong>Simple concentration notation check</strong><p>mg/kg and ppm can be numerically equivalent for mass fraction notation. This helper does not convert soil-test methods or kg/ha values.</p><div><input aria-label="Concentration value" value={conversionValue} onChange={(event) => setConversionValue(event.target.value)}/><select value={conversionFrom} onChange={(event) => setConversionFrom(event.target.value)}><option>mg/kg</option><option>ppm</option></select><span>to</span><select value={conversionTo} onChange={(event) => setConversionTo(event.target.value)}><option>ppm</option><option>mg/kg</option></select><strong>{conversion.ok ? conversion.value + ' ' + conversion.unit : conversion.error}</strong></div><small>{conversion.ok && conversion.note}</small></div>
      </section>

      <section className="sre-panel" aria-labelledby="sre-reports-title">
        <div className="sre-heading"><div><small>Private transcription workspace</small><h2 id="sre-reports-title">My soil report records</h2></div><button type="button" onClick={() => setPanel('new')}><FileText size={15} aria-hidden="true"/> Add report</button></div>
        {workspace.reports.length ? <div className="sre-report-grid">{workspace.reports.map((report) => <ReportCard key={report.id} report={report} onCorrect={startCorrection}/>)}</div> : <p className="sre-empty">No report transcriptions saved. Add values manually from a report, preserving every printed unit.</p>}
      </section>

      {panel === 'new' && <section className="sre-panel"><NewReportForm onSave={saveReport} onCancel={() => setPanel('')}/></section>}

      {panel === 'correction' && <section className="sre-panel"><form className="sre-form" onSubmit={saveCorrection}><div className="sre-heading"><div><small>Manual transcription correction</small><h2>{getFieldDefinition(activeField)?.label}</h2></div><button type="button" className="sre-secondary" onClick={() => setPanel('')}>Close</button></div><p className="sre-warning">Compare with the original laboratory report. This creates a new local version; it does not amend the laboratory's official record.</p><div className="sre-form-grid"><Field label="Corrected value"><input value={nextValue} onChange={(event) => setNextValue(event.target.value)}/></Field><Field label="Printed unit"><input value={nextUnit} onChange={(event) => setNextUnit(event.target.value)}/></Field></div><Field label="Reason for transcription correction"><textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={240} required rows={2}/></Field><button type="submit">Save corrected transcription version</button></form></section>}

      <section className="sre-panel" aria-labelledby="sre-retest-title"><div className="sre-heading"><div><small>Correction and retest route</small><h2 id="sre-retest-title">If a value or unit looks wrong</h2></div><CalendarClock size={22} aria-hidden="true"/></div><ol className="sre-steps">{RETEST_STEPS.map((step) => <li key={step}>{step}</li>)}</ol><p className="sre-muted">Ask the laboratory or agriculture department named on the report for the correct form, fee, sample collection process and escalation authority. These vary by jurisdiction and are not pre-filled here.</p></section>

      {error && <p className="sre-error" role="alert">{error}</p>}
      {notice && <p className="sre-success" role="status">{notice}</p>}
      {workspace.error && <p className="sre-error" role="alert">{workspace.error}</p>}
      <footer className="sre-footer"><ShieldCheck size={18} aria-hidden="true"/><p>{getSafeReportDisclaimer()} Report values and correction history are stored only in this browser.</p></footer>
    </main>
  );
}
