import React, { useMemo, useState } from "react";
import { NOTICE_STATUSES, NOTICE_SCENARIO_PLAYBOOK, AUTHORITY_LAYERS, filterNotices, findOverlappingRoutes, buildObjectionChecklist, createCorrectionDraft, validateNoticeRecord } from "./model.js";
import "./workspace.css";

const emptyRecord = { title: "", noticeIdentifier: "", issuingAuthority: "", officialUrl: "", publishedOn: "", reviewedOn: "", geography: "", routeDescription: "", objectionDeadline: "", noticeStatus: "unclear", district: "", impactSummary: "", responseChannel: "", privacyReviewed: false, stopIds: [] };

export default function StateTransportPermitNoticeTracker() {
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState(emptyRecord);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [district, setDistrict] = useState("");
  const [selectedScenario, setSelectedScenario] = useState(NOTICE_SCENARIO_PLAYBOOK[0].id);
  const [message, setMessage] = useState("");
  const visible = useMemo(() => filterNotices(records, { query, status, district }), [records, query, status, district]);
  const overlaps = useMemo(() => findOverlappingRoutes(records), [records]);
  const validation = validateNoticeRecord(form);
  const scenario = NOTICE_SCENARIO_PLAYBOOK.find(item => item.id === selectedScenario) || NOTICE_SCENARIO_PLAYBOOK[0];
  const checklist = buildObjectionChecklist(form);

  function update(key, value) { setForm(current => ({ ...current, [key]: value })); }
  function addRecord(event) {
    event.preventDefault();
    const result = validateNoticeRecord(form);
    if (!result.valid) { setMessage("Complete the required source and notice fields before saving."); return; }
    setRecords(current => [...current, { ...form, id: form.noticeIdentifier }]);
    setForm(emptyRecord);
    setMessage("Notice saved in this browser session. No data was submitted to an authority.");
  }
  function removeRecord(id) { setRecords(current => current.filter(item => item.id !== id)); }
  function exportDraft() {
    const draft = createCorrectionDraft(form);
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) navigator.clipboard.writeText(draft).then(() => setMessage("Correction draft copied."), () => setMessage(draft));
    else setMessage(draft);
  }

  return <main className="transport-notice">
    <header className="transport-notice__hero">
      <p className="transport-notice__eyebrow">Public transport · notices and permits</p>
      <h1>State transport permit and route change notice tracker</h1>
      <p>Organise official notices, check publication status, identify affected routes and prepare a response through the channel stated by the issuing authority.</p>
      <p className="transport-notice__disclaimer">Information tool only. It does not issue permits, verify live government records or submit objections.</p>
    </header>
    <section aria-labelledby="notice-register-title">
      <h2 id="notice-register-title">Notice register</h2>
      <div className="transport-notice__filters">
        <label>Search notices<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Route, notice ID or authority" /></label>
        <label>Status<select value={status} onChange={event => setStatus(event.target.value)}><option value="">All statuses</option>{NOTICE_STATUSES.map(value => <option key={value}>{value}</option>)}</select></label>
        <label>District filter<input value={district} onChange={event => setDistrict(event.target.value)} placeholder="Enter district name" /></label>
      </div>
      {visible.length === 0 ? <p className="transport-notice__empty">No saved notices match these filters. Add a notice from an official source below.</p> : <ul className="transport-notice__records">{visible.map(item => <li key={item.id}><div><strong>{item.title}</strong><span>{item.noticeIdentifier} · {item.noticeStatus}</span><p>{item.routeDescription}</p><a href={item.officialUrl} target="_blank" rel="noreferrer">Open official source</a></div><button type="button" onClick={() => removeRecord(item.id)}>Remove</button></li>)}</ul>}
      {overlaps.length > 0 && <aside className="transport-notice__alert"><strong>Possible route overlap</strong><p>{overlaps.length} saved notice pair(s) share one or more stop identifiers. Review manually; overlap is not proof of conflict.</p></aside>}
    </section>
    <section aria-labelledby="add-notice-title">
      <h2 id="add-notice-title">Add an official notice</h2>
      <form onSubmit={addRecord} className="transport-notice__form">
        {[
          ["title","Notice title"],["noticeIdentifier","Notice identifier"],["issuingAuthority","Issuing authority"],["officialUrl","Official HTTPS source URL"],["publishedOn","Publication date"],["reviewedOn","Date reviewed"],["district","District"],["geography","Affected geography"],["routeDescription","Route and stop description"],["objectionDeadline","Objection deadline, if stated"],["impactSummary","Public impact"],["responseChannel","Official response channel"]
        ].map(([key,label]) => <label key={key}>{label}<input required={!["objectionDeadline"].includes(key)} type={key.toLowerCase().includes("date") || key === "publishedOn" || key === "reviewedOn" || key === "objectionDeadline" ? "date" : key === "officialUrl" ? "url" : "text"} value={form[key]} onChange={event => update(key,event.target.value)} /></label>)}
        <label>Notice status<select value={form.noticeStatus} onChange={event => update("noticeStatus",event.target.value)}>{NOTICE_STATUSES.map(value => <option key={value}>{value}</option>)}</select></label>
        <label className="transport-notice__check"><input type="checkbox" checked={form.privacyReviewed} onChange={event => update("privacyReviewed",event.target.checked)} /> I checked that no personal or sensitive information is included.</label>
        <button type="submit">Save notice locally</button>
      </form>
      {!validation.valid && <p role="status">Required fields remaining: {validation.errors.join(", ")}</p>}
      <p className="transport-notice__hint">Saved entries remain in component memory only and are cleared when this page is refreshed.</p>
    </section>
    <section aria-labelledby="scenario-title">
      <h2 id="scenario-title">Route and permit scenario guide</h2>
      <label>Choose a scenario<select value={selectedScenario} onChange={event => setSelectedScenario(event.target.value)}>{NOTICE_SCENARIO_PLAYBOOK.map(item => <option key={item.id} value={item.id}>{item.topic} · {item.geography}</option>)}</select></label>
      <article className="transport-notice__scenario"><h3>{scenario.topic}</h3><p>{scenario.reviewPrompt}</p><p>{scenario.authorityCheck}</p><p>{scenario.publicationCheck}</p><p>{scenario.statusRule}</p><ul>{scenario.evidenceChecklist.map(item => <li key={item}>{item}</li>)}</ul><p>{scenario.privacyRule}</p><p>{scenario.caution}</p></article>
    </section>
    <section aria-labelledby="authority-title">
      <h2 id="authority-title">Authority responsibilities to verify</h2>
      <div className="transport-notice__authority">{AUTHORITY_LAYERS.map(item => <article key={item.id}><h3>{item.label}</h3><p>{item.scope}</p><p>{item.verify}</p></article>)}</div>
    </section>
    <section aria-labelledby="response-title">
      <h2 id="response-title">Prepare an objection or correction</h2>
      <ul>{checklist.checks.map(item => <li key={item.id}>{item.complete ? "✓" : "○"} {item.label}</li>)}</ul>
      <button type="button" onClick={exportDraft}>Create correction draft</button>
      {message && <p role="status" className="transport-notice__message">{message}</p>}
    </section>
  </main>;
}
