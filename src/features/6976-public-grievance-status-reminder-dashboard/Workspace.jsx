import { useEffect, useState } from 'react';
import { EMPTY_CASE, STATUSES, buildDashboardExport, reminderState, validateCase } from './engine.js';
import './workspace.css';

const KEY = 'public-grievance-status-reminder-dashboard:v1';
function loadCases() {
  if (typeof window === 'undefined') return [];
  try { const value = JSON.parse(window.localStorage.getItem(KEY) || '[]'); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
function download(content) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = 'public-grievance-follow-up-dashboard.txt'; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function Workspace() {
  const [cases, setCases] = useState(loadCases);
  const [draft, setDraft] = useState(EMPTY_CASE);
  const [errors, setErrors] = useState([]);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    try { window.localStorage.setItem(KEY, JSON.stringify(cases)); }
    catch { setNotice('Browser storage is unavailable. Export your dashboard before leaving.'); }
  }, [cases]);
  function save(event) {
    event.preventDefault();
    const result = validateCase(draft); setErrors(result.errors); if (!result.valid) return;
    setCases((current) => [...current, { ...draft, id: crypto.randomUUID(), createdAt: new Date().toISOString() }]);
    setDraft(EMPTY_CASE); setErrors([]); setNotice('Grievance added to this device’s private dashboard.');
  }
  function patch(id, changes) { setCases((current) => current.map((item) => item.id === id ? { ...item, ...changes } : item)); }
  return (
    <main className="grievance-dashboard">
      <header className="grievance-dashboard__hero">
        <p> C ivic Help Setu · Private follow-up workspace</p>
        <h1>Public Grievance Status Lookup and Reminder Dashboard</h1>
        <p>Record where you filed a grievance, when you last checked its status and when you plan to follow up. Open the authority’s portal yourself to retrieve the current status.</p>
        <strong role="note">This dashboard does not connect to government systems, fetch live status, send notifications or submit reminders on your behalf.</strong>
      </header>
      <section className="grievance-dashboard__panel">
        <h2>Add a grievance record</h2>
        <form onSubmit={save} className="grievance-dashboard__form">
          <label>Short label<input maxLength={100} value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} placeholder="e.g. Streetlight complaint" required /></label>
          <label>Responsible authority<input maxLength={140} value={draft.authority} onChange={(e) => setDraft({ ...draft, authority: e.target.value })} placeholder="Department / grievance cell" required /></label>
          <label>Jurisdiction<input maxLength={160} value={draft.jurisdiction} onChange={(e) => setDraft({ ...draft, jurisdiction: e.target.value })} placeholder="State · district · local body" required /></label>
          <label>Official portal URL (optional)<input type="url" value={draft.portal} onChange={(e) => setDraft({ ...draft, portal: e.target.value })} placeholder="https://..." /></label>
          <label>Reference hint (do not enter full sensitive IDs)<input maxLength={80} value={draft.referenceHint} onChange={(e) => setDraft({ ...draft, referenceHint: e.target.value })} placeholder="Last 4 characters or your own label" /></label>
          <label>Filed on<input type="date" value={draft.filedOn} onChange={(e) => setDraft({ ...draft, filedOn: e.target.value })} /></label>
          <label>Last checked<input type="date" value={draft.lastChecked} onChange={(e) => setDraft({ ...draft, lastChecked: e.target.value })} /></label>
          <label>Current manually checked status<select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
          <label>Next follow-up reminder<input type="date" value={draft.nextReminder} onChange={(e) => setDraft({ ...draft, nextReminder: e.target.value })} /></label>
          <label className="grievance-dashboard__wide">Private notes<textarea rows={3} maxLength={1200} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="Record the response received or the next step you intend to take." /></label>
          {errors.length > 0 && <ul className="grievance-dashboard__errors" role="alert">{errors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit">Save private record</button>
        </form>
      </section>
      <section className="grievance-dashboard__panel">
        <div className="grievance-dashboard__head"><h2>Your follow-up list</h2><button type="button" disabled={!cases.length} onClick={() => download(buildDashboardExport(cases))}>Export records</button></div>
        {cases.length === 0 && <p>No grievance records saved yet. Add one above to start a private follow-up list.</p>}
        <ul className="grievance-dashboard__list">
          {cases.map((item) => <li key={item.id}>
            <div><h3>{item.label}</h3><p>{item.authority} · {item.jurisdiction}</p><strong>{reminderState(item)}</strong></div>
            <label>Status<select value={item.status} onChange={(e) => patch(item.id, { status: e.target.value })}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
            <label>Last checked<input type="date" value={item.lastChecked} onChange={(e) => patch(item.id, { lastChecked: e.target.value })} /></label>
            <label>Next reminder<input type="date" value={item.nextReminder} onChange={(e) => patch(item.id, { nextReminder: e.target.value })} /></label>
            {item.portal && <a href={item.portal} target="_blank" rel="noreferrer">Open recorded official portal</a>}
            <button type="button" className="grievance-dashboard__remove" onClick={() => setCases((current) => current.filter((entry) => entry.id !== item.id))}>Remove record</button>
          </li>)}
        </ul>
      </section>
      <p className="grievance-dashboard__notice" role="status" aria-live="polite">{notice}</p>
      <footer>Keep acknowledgements and original notices in a secure place outside this browser. Confirm escalation channels and response periods with the relevant authority; they vary by jurisdiction and grievance type.</footer>
    </main>
  );
}
