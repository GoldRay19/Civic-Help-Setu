import { useMemo, useState } from 'react';
import {
  RELIEF_FIELDS, RELIEF_CHECKLIST_GROUPS, RELIEF_SCENARIOS,
  buildReliefPreparationNote, validateReliefPreparation, validateChronology,
  getFormFreshness, isOfficialHttpsUrl,
} from './emergencyReliefPreparationEngine';
import './EmergencyReliefLanguageWorkspace.css';

function downloadNote(text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'emergency-relief-preparation-note.txt';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function EmergencyReliefLanguageWorkspace() {
  const [values, setValues] = useState({});
  const [completed, setCompleted] = useState([]);
  const [chronology, setChronology] = useState([{ date: '', event: '' }]);
  const [chronologyErrors, setChronologyErrors] = useState({});
  const [errors, setErrors] = useState({});
  const [warnings, setWarnings] = useState([]);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('');
  const [activeTab, setActiveTab] = useState('prepare');
  const validation = useMemo(() => validateReliefPreparation(values), [values]);
  const freshness = getFormFreshness(values.publicationDate);
  const completedCount = completed.length;
  const totalTasks = RELIEF_CHECKLIST_GROUPS.reduce((total, group) => total + group.items.length, 0);
  const progress = Math.round(completedCount / totalTasks * 100);

  function updateField(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setDraft('');
  }
  function toggleTask(id) {
    setCompleted((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }
  function updateChronology(index, key, value) {
    setChronology((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row));
    setChronologyErrors((current) => ({ ...current, [index]: '' }));
    setDraft('');
  }
  function prepare(event) {
    event.preventDefault();
    const result = buildReliefPreparationNote(values, completed, chronology.filter((row) => row.date || row.event));
    setErrors(result.errors);
    setChronologyErrors(result.chronologyErrors);
    setWarnings(result.warnings);
    if (!result.ok) {
      setDraft('');
      setStatus('Review the highlighted fields before preparing the note.');
      return;
    }
    setDraft(result.text);
    setStatus('Draft prepared in this page session. It has not been sent to an authority.');
    setActiveTab('review');
  }
  function addChronology() {
    setChronology((current) => current.length >= 8 ? current : [...current, { date: '', event: '' }]);
  }
  function removeChronology(index) {
    setChronology((current) => current.filter((_, rowIndex) => rowIndex !== index));
  }
  async function copyDraft() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft);
      setStatus('Draft copied locally. Review it before sharing.');
    } catch {
      setStatus('Clipboard access is unavailable. Use the download option instead.');
    }
  }

  return <main className="er-language-shell">
    <header className="erl-hero">
      <p className="erl-eyebrow">Emergency relief · language access</p>
      <h2>Relief grievance language assistance and form preparation</h2>
      <p>Prepare a clear, non-sensitive brief; verify the issuing department and form version; and check whether official language assistance is available.</p>
      <aside role="note"><strong>Privacy and status:</strong> Entries remain in this page session. This tool does not translate official forms, decide eligibility, submit grievances or confirm that an authority has received a request. Do not enter identity numbers, bank details, OTPs, passwords or medical records.</aside>
    </header>

    <nav className="erl-tabs" aria-label="Workspace sections">
      <button type="button" aria-pressed={activeTab === 'prepare'} onClick={() => setActiveTab('prepare')}>1. Prepare</button>
      <button type="button" aria-pressed={activeTab === 'checklist'} onClick={() => setActiveTab('checklist')}>2. Verify and prepare</button>
      <button type="button" aria-pressed={activeTab === 'review'} onClick={() => setActiveTab('review')}>3. Review note</button>
    </nav>

    {activeTab === 'prepare' && <section className="erl-panel">
      <div className="erl-panel-heading"><div><h3>Grievance context</h3><p>Use general, non-identifying information only.</p></div><span>Local session</span></div>
      <form onSubmit={prepare} noValidate>
        <div className="erl-fields">
          {RELIEF_FIELDS.map((field) => <label key={field.name}>
            <span>{field.label}{field.required ? ' *' : ''}</span>
            {field.name === 'reliefType' ? <select value={values[field.name] || ''} onChange={(event) => updateField(field.name, event.target.value)}><option value="">Choose a category</option>{['Emergency relief assistance', 'Temporary shelter support', 'Food or essential supply support', 'Damage or livelihood assistance', 'Other / not yet clear'].map((item) => <option key={item}>{item}</option>)}</select>
              : field.name === 'difficulty' ? <textarea rows="3" maxLength={field.maxLength} value={values[field.name] || ''} onChange={(event) => updateField(field.name, event.target.value)} placeholder="Describe the form question without personal identifiers." />
                : <input type={field.name === 'publicationDate' ? 'date' : 'text'} maxLength={field.maxLength} value={values[field.name] || ''} onChange={(event) => updateField(field.name, event.target.value)} placeholder={field.name === 'officialFormUrl' ? 'https://official-department.example/form' : ''} />}
            <small>{String(values[field.name] || '').length}/{field.maxLength} characters</small>
            {errors[field.name] && <small className="erl-error">{errors[field.name]}</small>}
          </label>)}
        </div>
        <div className="erl-source-status">
          <strong>Form source check:</strong> {values.officialFormUrl ? (isOfficialHttpsUrl(values.officialFormUrl) ? 'HTTPS URL format accepted; ownership still needs independent confirmation.' : 'The URL is not accepted. Use a valid HTTPS URL without embedded credentials.') : 'No official form URL recorded.'}
          <p className={'erl-freshness erl-freshness-' + freshness.state}>{freshness.label}</p>
          {values.officialFormUrl && isOfficialHttpsUrl(values.officialFormUrl) && <a href={values.officialFormUrl} target="_blank" rel="noreferrer">Open the entered source in a new tab</a>}
        </div>
        <button type="submit">Validate and prepare draft</button>
      </form>
      {warnings.map((warning) => <p className="erl-warning" key={warning}>{warning}</p>)}
      <p className="erl-status" role="status" aria-live="polite">{status || 'No information is sent or saved by this workspace.'}</p>
    </section>}

    {activeTab === 'checklist' && <section className="erl-panel">
      <div className="erl-panel-heading"><div><h3>Official form and language checklist</h3><p>Mark an item only after checking the responsible authority’s current instructions.</p></div><strong>{completedCount}/{totalTasks} · {progress}%</strong></div>
      <div className="erl-progress" role="progressbar" aria-label="Preparation progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress}><span style={{ width: progress + '%' }} /></div>
      {RELIEF_CHECKLIST_GROUPS.map((group) => <fieldset className="erl-check-group" key={group.id}><legend>{group.title}</legend>{group.items.map((item, index) => { const id = group.id + ':' + index; return <label key={id}><input type="checkbox" checked={completed.includes(id)} onChange={() => toggleTask(id)} /><span>{item}</span></label>; })}</fieldset>)}
      <div className="erl-scenarios"><h3>Common situations</h3>{RELIEF_SCENARIOS.map((scenario) => <article key={scenario.id}><h4>{scenario.title}</h4><p>{scenario.guidance}</p></article>)}</div>
    </section>}

    {activeTab === 'review' && <section className="erl-panel">
      <div className="erl-panel-heading"><div><h3>Review and download your note</h3><p>Chronology entries are optional and must remain non-sensitive.</p></div><span>{draft ? 'Draft ready' : 'Not prepared'}</span></div>
      <div className="erl-chronology">
        <h4>Issue chronology</h4>
        {chronology.map((row, index) => <div className="erl-chronology-row" key={index}>
          <label>Date<input type="date" value={row.date} onChange={(event) => updateChronology(index, 'date', event.target.value)} /></label>
          <label>Event / form difficulty<textarea rows="2" maxLength="240" value={row.event} onChange={(event) => updateChronology(index, 'event', event.target.value)} placeholder="Describe the event without names or identifiers." /></label>
          <button type="button" className="erl-quiet" onClick={() => removeChronology(index)} disabled={chronology.length === 1}>Remove row</button>
          {chronologyErrors[index] && <p className="erl-error">{chronologyErrors[index]}</p>}
        </div>)}
        <button type="button" className="erl-secondary" onClick={addChronology} disabled={chronology.length >= 8}>Add chronology row</button>
      </div>
      {draft ? <><pre className="erl-draft">{draft}</pre><div className="erl-actions"><button type="button" onClick={copyDraft}>Copy note</button><button type="button" className="erl-secondary" onClick={() => downloadNote(draft)}>Download note</button></div></> : <p className="erl-empty">Complete the required fields in the Prepare section and validate them to generate a draft.</p>}
      <p className="erl-status" role="status" aria-live="polite">{status}</p>
    </section>}

    <footer className="erl-footer"><strong>Official starting points (not a confirmation of local service availability)</strong><ul><li><a href="https://services.india.gov.in/" target="_blank" rel="noreferrer">National Government Services Portal</a> — discover department services.</li><li><a href="https://www.india.gov.in/" target="_blank" rel="noreferrer">National Portal of India</a> — locate official State/UT and ministry sites.</li><li><a href="https://pgportal.gov.in/" target="_blank" rel="noreferrer">CPGRAMS</a> — use only for grievances within Central Government scope.</li></ul></footer>
  </main>;
}
