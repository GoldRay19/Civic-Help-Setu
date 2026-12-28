import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, ExternalLink, FileCheck2, FlaskConical, ShieldCheck, Sprout } from 'lucide-react';
import {
  convertSoilUnit,
  getAgronomicSafetyNotice,
  getLabVerificationStatus,
  getMissingUnitWarning,
  getRetestAndCorrectionNotice,
  getReportRetestNotice,
  getSoilParameter,
  getSoilPrivacyNotice,
  parseOcrSoilRows,
  PARAMETER_UNITS,
  REPORT_QUALITY_CHECKLIST,
  RETEST_AND_CORRECTION_STEPS,
  SOIL_OFFICIAL_SOURCES,
  SOIL_PARAMETERS,
  validateReportVersion,
  validateSoilReport,
  validateSoilValue,
} from './soilReportExplainerService';
import './SoilReportExplainer.css';

function Panel({ eyebrow, title, children }) {
  return <section className="sre-panel"><div className="sre-panel-heading"><div><small>{eyebrow}</small><h2>{title}</h2></div></div>{children}</section>;
}

function Field({ label, children }) {
  return <label className="sre-field"><span>{label}</span>{children}</label>;
}

export default function SoilReportExplainer() {
  const [reportForm, setReportForm] = useState({ labName: '', reportDate: new Date().toISOString().slice(0, 10), reportVersion: 'Original', labSourceUrl: '', labAuthorizationRef: '' });
  const [report, setReport] = useState(null);
  const [reportErrors, setReportErrors] = useState([]);
  const [valueForm, setValueForm] = useState({ parameterId: 'N', value: '', unit: 'kg/ha', method: '', recommendation: '' });
  const [valueErrors, setValueErrors] = useState([]);
  const [values, setValues] = useState([]);
  const [versionForm, setVersionForm] = useState({ version: '', date: new Date().toISOString().slice(0, 10), reason: '' });
  const [versions, setVersions] = useState([]);
  const [versionErrors, setVersionErrors] = useState([]);
  const [ocrText, setOcrText] = useState('');
  const [ocrResult, setOcrResult] = useState(null);
  const [conversion, setConversion] = useState({ value: '', fromUnit: 'mg/kg', toUnit: 'ppm' });
  const [conversionResult, setConversionResult] = useState(null);
  const [notice, setNotice] = useState('');

  const parameter = getSoilParameter(valueForm.parameterId);
  const availableUnits = useMemo(() => {
    if (valueForm.parameterId === 'pH') return ['pH'];
    if (valueForm.parameterId === 'EC') return ['dS/m', 'mS/cm'];
    return [...new Set(Object.values(PARAMETER_UNITS).flat())].filter((unit) => unit !== 'pH');
  }, [valueForm.parameterId]);

  const updateReport = (key, value) => setReportForm((current) => ({ ...current, [key]: value }));
  const updateValue = (key, value) => setValueForm((current) => ({ ...current, [key]: value }));

  const saveReport = (event) => {
    event.preventDefault();
    const result = validateSoilReport(reportForm);
    if (!result.ok) {
      setReportErrors(result.errors);
      return;
    }
    setReport(result.report);
    setValues([]);
    setVersions([]);
    setReportErrors([]);
    setNotice('Report metadata saved locally. Values must be checked against the original laboratory report.');
  };

  const addValue = (event) => {
    event.preventDefault();
    const result = validateSoilValue(valueForm);
    if (!result.ok) {
      setValueErrors(result.errors);
      return;
    }
    setValues((current) => [...current.filter((item) => item.parameterId !== result.value.parameterId), result.value]);
    setValueErrors([]);
    setNotice('Laboratory value saved without generating an agronomic interpretation.');
    setValueForm((current) => ({ ...current, value: '', method: '', recommendation: '' }));
  };

  const addVersion = (event) => {
    event.preventDefault();
    const result = validateReportVersion(versionForm);
    if (!result.ok) {
      setVersionErrors(result.errors);
      return;
    }
    setVersions((current) => [...current, result.versionRecord]);
    setVersionErrors([]);
    setVersionForm({ version: '', date: new Date().toISOString().slice(0, 10), reason: '' });
  };

  const parseOcr = () => setOcrResult(parseOcrSoilRows(ocrText));

  const useOcrRow = (row) => {
    setValueForm({
      parameterId: row.parameterId,
      value: row.value,
      unit: row.unit,
      method: '',
      recommendation: row.recommendation,
    });
    setOcrResult((current) => ({ ...current, rows: current.rows.filter((item) => item !== row) }));
    setNotice('OCR row copied into the manual correction form. Verify every character and unit against the original report before saving.');
  };

  const runConversion = (event) => {
    event.preventDefault();
    setConversionResult(convertSoilUnit(conversion.value, conversion.fromUnit, conversion.toUnit));
  };

  const labStatus = report ? getLabVerificationStatus(report) : null;

  return (
    <main className="sre-page">
      <header className="sre-hero">
        <div className="sre-kicker"><Sprout size={16}/> NSOC26 · Soil health and laboratory reports</div>
        <h1>Government Soil-Testing Laboratory Report and Fertilizer-Recommendation Record Explainer</h1>
        <p>Understand Soil Health Card parameters, preserve the laboratory’s exact values and recommendations, flag missing units, track report versions and find the official route for a correction or retest.</p>
        <div className="sre-critical"><AlertTriangle size={19}/><p>This tool does not prescribe fertilizer doses, diagnose nutrient deficiency or replace a soil-testing laboratory / agriculture officer. It does not upload a soil report or farm record.</p></div>
      </header>

      <Panel eyebrow="Official documentation" title="Read the Soil Health Card sources first">
        <div className="sre-source-grid">{SOIL_OFFICIAL_SOURCES.map((source) => <article className="sre-source-card" key={source.id}>
          <strong>{source.title}</strong><p>{source.summary}</p><small>Link checked {source.checkedAt}</small><a href={source.url} target="_blank" rel="noreferrer">Open official source <ExternalLink size={13}/></a>
        </article>)}</div>
        <div className="sre-info"><FlaskConical size={18}/><p>The Soil Health Card scheme covers 12 parameters: N, P, K, S, Zn, Fe, Cu, Mn, B, pH, EC and OC. The unit and method printed on the laboratory report remain authoritative; this guide does not fill missing units by guesswork.</p></div>
      </Panel>

      <Panel eyebrow="Step 1 · Laboratory and report details" title="Record report provenance">
        <form className="sre-form" onSubmit={saveReport}>
          <div className="sre-form-grid">
            <Field label="Laboratory name (as printed)"><input required maxLength={160} value={reportForm.labName} onChange={(event) => updateReport('labName', event.target.value)}/></Field>
            <Field label="Report date"><input required type="date" value={reportForm.reportDate} onChange={(event) => updateReport('reportDate', event.target.value)}/></Field>
            <Field label="Report version / label"><input required maxLength={80} value={reportForm.reportVersion} onChange={(event) => updateReport('reportVersion', event.target.value)}/></Field>
            <Field label="Public lab authorization / registry source"><input type="url" placeholder="https://..." value={reportForm.labSourceUrl} onChange={(event) => updateReport('labSourceUrl', event.target.value)}/></Field>
            <Field label="Public authorization reference (optional)"><input maxLength={100} value={reportForm.labAuthorizationRef} onChange={(event) => updateReport('labAuthorizationRef', event.target.value)}/></Field>
          </div>
          {reportErrors.length > 0 && <ul className="sre-errors" role="alert">{reportErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="sre-button">Save report metadata</button>
        </form>
        {report && <article className="sre-report-card">
          <div><strong>{report.labName}</strong><span>{report.reportDate} · {report.reportVersion}</span></div>
          <span className={'sre-status sre-status--' + labStatus.status}>{labStatus.label}</span>
          {report.labAuthorizationRef && <small>Public authorization reference: {report.labAuthorizationRef}</small>}
          {report.labSourceUrl && <a href={report.labSourceUrl} target="_blank" rel="noreferrer">Check lab source <ExternalLink size={13}/></a>}
        </article>}
      </Panel>

      <Panel eyebrow="Step 2 · Explain the report fields" title="Enter the values exactly as printed">
        <p className="sre-muted">No automatic interpretation is generated. A missing value or unit is highlighted. Do not compare nutrient values unless the laboratory method and unit are compatible.</p>
        <div className="sre-parameter-grid">{SOIL_PARAMETERS.map((item) => <article key={item.id}><strong>{item.id} · {item.label}</strong><span>{item.group.replace(/-/g, ' ')}</span><p>{item.meaning}</p></article>)}</div>
        <form className="sre-form" onSubmit={addValue}>
          <div className="sre-form-grid">
            <Field label="Parameter"><select value={valueForm.parameterId} onChange={(event) => {
              const id = event.target.value;
              setValueForm((current) => ({ ...current, parameterId: id, unit: id === 'pH' ? 'pH' : id === 'EC' ? 'dS/m' : 'kg/ha' }));
            }}>{SOIL_PARAMETERS.map((item) => <option key={item.id} value={item.id}>{item.id} — {item.label}</option>)}</select></Field>
            <Field label="Reported value (leave blank if missing)"><input value={valueForm.value} onChange={(event) => updateValue('value', event.target.value)} placeholder="As printed on the report"/></Field>
            <Field label="Reported unit"><select value={valueForm.unit} onChange={(event) => updateValue('unit', event.target.value)}><option value="">Missing / not printed</option>{availableUnits.map((unit) => <option key={unit} value={unit}>{unit}</option>)}</select></Field>
            <Field label="Test method (optional)"><input maxLength={100} value={valueForm.method} onChange={(event) => updateValue('method', event.target.value)}/></Field>
          </div>
          <Field label="Laboratory recommendation (copy verbatim; optional)"><textarea rows={3} maxLength={300} value={valueForm.recommendation} onChange={(event) => updateValue('recommendation', event.target.value)} placeholder="Copy the exact recommendation from the report. Do not add your own dosage."/></Field>
          {valueErrors.length > 0 && <ul className="sre-errors" role="alert">{valueErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="sre-button">Save report value</button>
        </form>
        <div className="sre-value-list">{values.length === 0 ? <p className="sre-empty">No report values entered yet.</p> : values.map((item) => {
          const quality = item.quality || getMissingUnitWarning(item.value, item.unit);
          return <article key={item.id}>
            <div><strong>{item.parameter}</strong><span>{item.value === null ? 'Value missing' : item.value} {item.unit || ''}</span></div>
            <span className={'sre-status sre-status--' + quality.status}>{quality.label}</span>
            {item.method && <small>Method: {item.method}</small>}
            {item.recommendation && <p>Laboratory recommendation (verbatim): {item.recommendation}</p>}
            <button type="button" className="sre-remove" onClick={() => setValues((current) => current.filter((value) => value.id !== item.id))}>Remove</button>
          </article>;
        })}</div>
      </Panel>

      <Panel eyebrow="Step 3 · Unit conversion" title="Convert only compatible units">
        <p className="sre-muted">Conversions are mathematical only and do not adjust extraction method, nutrient basis, soil type or agronomic interpretation. pH is not convertible.</p>
        <form className="sre-converter" onSubmit={runConversion}>
          <Field label="Value"><input type="number" step="any" value={conversion.value} onChange={(event) => setConversion((current) => ({ ...current, value: event.target.value }))}/></Field>
          <Field label="From unit"><select value={conversion.fromUnit} onChange={(event) => setConversion((current) => ({ ...current, fromUnit: event.target.value }))}>{['mg/kg', 'ppm', 'g/kg', 'kg/ha', 't/ha', 'dS/m', 'mS/cm', '%'].map((unit) => <option key={unit}>{unit}</option>)}</select></Field>
          <ArrowLeftRight size={18} aria-hidden="true"/>
          <Field label="To unit"><select value={conversion.toUnit} onChange={(event) => setConversion((current) => ({ ...current, toUnit: event.target.value }))}>{['mg/kg', 'ppm', 'g/kg', 'kg/ha', 't/ha', 'dS/m', 'mS/cm', '%'].map((unit) => <option key={unit}>{unit}</option>)}</select></Field>
          <button type="submit" className="sre-button">Convert units</button>
        </form>
        {conversionResult && <div className={conversionResult.ok ? 'sre-conversion-result' : 'sre-errors'}>{conversionResult.ok ? <><strong>{conversionResult.value} {conversionResult.unit}</strong><p>{conversionResult.note}</p></> : conversionResult.error}</div>}
      </Panel>

      <Panel eyebrow="Step 4 · OCR and report versions" title="Correct extracted text against the original">
        <p className="sre-muted">Paste OCR output or copied table rows in the format: parameter, value, unit, recommendation. The parser does not read images or PDFs; every parsed row is flagged for manual verification.</p>
        <Field label="Pasted OCR / copied text"><textarea rows={5} value={ocrText} onChange={(event) => setOcrText(event.target.value)} placeholder={'N, 180, kg/ha, Copy recommendation here\nP, 12, mg/kg, ...'}/></Field>
        <button type="button" className="sre-button" onClick={parseOcr}>Parse rows for manual correction</button>
        {ocrResult && <div className="sre-ocr-results">
          {ocrResult.warnings.map((warning) => <p className="sre-warning-text" key={warning}>{warning}</p>)}
          {ocrResult.rows.map((row, index) => <article key={index}><strong>{row.parameterId}: {row.value} {row.unit}</strong><small>{row.reviewNote}</small><button type="button" className="sre-button sre-button--quiet" onClick={() => useOcrRow(row)}>Review / edit this row</button></article>)}
        </div>}
        <form className="sre-form" onSubmit={addVersion}>
          <h3>Report version history</h3>
          <div className="sre-form-grid">
            <Field label="Version label"><input required value={versionForm.version} onChange={(event) => setVersionForm((current) => ({ ...current, version: event.target.value }))}/></Field>
            <Field label="Version date"><input required type="date" value={versionForm.date} onChange={(event) => setVersionForm((current) => ({ ...current, date: event.target.value }))}/></Field>
          </div>
          <Field label="Reason for new version"><input required maxLength={240} value={versionForm.reason} onChange={(event) => setVersionForm((current) => ({ ...current, reason: event.target.value }))}/></Field>
          {versionErrors.length > 0 && <ul className="sre-errors" role="alert">{versionErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="sre-button">Add report version</button>
        </form>
        {versions.map((version, index) => <article className="sre-version" key={index}><strong>{version.version} · {version.date}</strong><span>{version.reason}</span></article>)}
      </Panel>

      <Panel eyebrow="Step 5 · Retest and correction" title="Use the issuing laboratory and agriculture department">
        <p className="sre-muted">{getReportRetestNotice()}</p>
        <ol className="sre-retest-list">{RETEST_AND_CORRECTION_STEPS.map((step) => <li key={step}>{step}</li>)}</ol>
        <div className="sre-info"><FlaskConical size={18}/><p>{getRetestAndCorrectionNotice()}</p></div>
        <h3>Quality checks before relying on a report</h3>
        <ul className="sre-quality-list">{REPORT_QUALITY_CHECKLIST.map((item) => <li key={item}>{item}</li>)}</ul>
      </Panel>

      <footer className="sre-footer"><ShieldCheck size={18}/><p>{getAgronomicSafetyNotice()} {getSoilPrivacyNotice()}</p></footer>
      {notice && <p className="sre-success" role="status">{notice}</p>}
    </main>
  );
}
