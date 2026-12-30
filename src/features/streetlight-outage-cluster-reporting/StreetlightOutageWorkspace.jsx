import React, { useMemo, useState } from 'react';
import './streetlight-outage-cluster-reporting.css';

const topics = [
  "Locate the public lighting asset",
  "Group nearby outage observations",
  "Verify the responsible maintenance authority",
  "Review acknowledgement and work-order evidence",
  "Check repair and closure updates"
];
const guidance = [
  "Record only approximate public locations; do not publish a resident's home address.",
  "Separate a resident observation from an authority-confirmed outage or work order.",
  "Use the responsible authority's published complaint channel.",
  "Mark a repair complete only when an official update or dated evidence supports it."
];
const fields = [
  "Street or public landmark reference",
  "Ward, zone or service area",
  "Date the outage was observed",
  "Public asset reference, if published",
  "Official complaint or work-order reference"
];
const initial = { search: '', stage: 'All', sourceUrl: '', checkedOn: '', reference: '', location: '', notes: '' };

export default function StreetlightOutageWorkspace() {
  const [form, setForm] = useState(initial);
  const [checked, setChecked] = useState([]);
  const [saved, setSaved] = useState(false);
  const visibleTopics = useMemo(() => topics.filter((topic) => topic.toLowerCase().includes(form.search.toLowerCase())), [form.search]);
  const update = (key) => (event) => { setForm((current) => ({ ...current, [key]: event.target.value })); setSaved(false); };
  const toggle = (topic) => setChecked((current) => current.includes(topic) ? current.filter((item) => item !== topic) : [...current, topic]);
  const sourceIsHttps = !form.sourceUrl || /^https:\/\//i.test(form.sourceUrl);
  const canPrepare = Boolean(form.reference.trim() && form.sourceUrl.trim() && form.checkedOn && sourceIsHttps);
  const draft = [
    'Public streetlight outage cluster reporting and repair accountability',
    'Public reference: ' + (form.reference || 'Not supplied'),
    'Approximate public location: ' + (form.location || 'Not supplied'),
    'Official source: ' + (form.sourceUrl || 'Not supplied'),
    'Source checked on: ' + (form.checkedOn || 'Not supplied'),
    'Checklist completed: ' + checked.length + ' of ' + topics.length,
    'Notes: ' + (form.notes || 'None supplied'),
    'Please confirm the responsible authority, current status and appropriate public follow-up route.'
  ].join('\\n');
  return (
    <main className="civic-workspace streetlight-outage-cluster-reporting">
      <header className="civic-workspace__hero">
        <p className="civic-workspace__eyebrow">CIVIC HELP SETU · LEARN WORKSPACE</p>
        <h1>Public streetlight outage cluster reporting and repair accountability</h1>
        <p>Prepare privacy-safe streetlight outage reports, review public work-order evidence and track authority-published repair updates.</p>
        <div className="civic-workspace__notice" role="note">Information and preparation tool only. It is not a government portal, does not verify live records and does not submit an application or complaint.</div>
      </header>
      <section className="civic-workspace__stats" aria-label="Preparation progress">
        <div><strong>{checked.length}/{topics.length}</strong><span>Checklist steps</span></div>
        <div><strong>{form.sourceUrl ? 'Added' : 'Pending'}</strong><span>Official source</span></div>
        <div><strong>{saved ? 'Ready' : 'Draft'}</strong><span>Enquiry summary</span></div>
      </section>
      <div className="civic-workspace__layout">
        <section className="civic-workspace__panel">
          <div className="civic-workspace__section-heading"><div><p className="civic-workspace__eyebrow">01 · WORKFLOW</p><h2>Preparation checklist</h2></div><span>{checked.length} completed</span></div>
          <label className="civic-workspace__label" htmlFor="topic-search-streetlight-outage-cluster-reporting">Filter checklist</label>
          <input id="topic-search-streetlight-outage-cluster-reporting" value={form.search} onChange={update('search')} placeholder="Search steps" />
          <ul className="civic-workspace__checklist">{visibleTopics.map((topic) => <li key={topic}><label><input type="checkbox" checked={checked.includes(topic)} onChange={() => toggle(topic)} /><span>{topic}</span></label></li>)}</ul>
          {visibleTopics.length === 0 && <p className="civic-workspace__muted">No checklist steps match that search.</p>}
        </section>
        <section className="civic-workspace__panel">
          <p className="civic-workspace__eyebrow">02 · EVIDENCE REGISTER</p><h2>Record public source details</h2>
          <p className="civic-workspace__muted">Use public references only. Do not enter identity credentials or private personal information.</p>
          <div className="civic-workspace__form-grid">
            <label>Public reference<input value={form.reference} onChange={update('reference')} placeholder="Official reference, if available" /></label>
            <label>Approximate public location<input value={form.location} onChange={update('location')} placeholder="Ward, zone or public landmark" /></label>
            <label className="civic-workspace__wide">Official source URL<input type="url" value={form.sourceUrl} onChange={update('sourceUrl')} placeholder="https://official.gov.in/..." aria-invalid={!sourceIsHttps} /></label>
            <label>Source checked on<input type="date" value={form.checkedOn} onChange={update('checkedOn')} /></label>
            <label className="civic-workspace__wide">Non-sensitive notes<textarea value={form.notes} onChange={update('notes')} rows="3" placeholder="Record a factual observation or the official notice title." /></label>
          </div>
          {!sourceIsHttps && <p className="civic-workspace__error" role="alert">Use an HTTPS official source URL.</p>}
          <p className="civic-workspace__hint">Suggested evidence fields: {fields.join(' · ')}.</p>
          <button type="button" className="civic-workspace__button" disabled={!canPrepare} onClick={() => setSaved(true)}>Prepare enquiry summary</button>
          {saved && <div className="civic-workspace__success" role="status">Your summary is prepared locally in this page. Copy it below and submit it only through the authority's verified channel.</div>}
          <label className="civic-workspace__label" htmlFor="draft-streetlight-outage-cluster-reporting">Enquiry draft</label>
          <textarea id="draft-streetlight-outage-cluster-reporting" rows="8" readOnly value={draft} />
          <button type="button" className="civic-workspace__button civic-workspace__button--secondary" onClick={() => { if (navigator.clipboard?.writeText) navigator.clipboard.writeText(draft); }}>Copy draft</button>
        </section>
      </div>
      <section className="civic-workspace__panel civic-workspace__guidance"><p className="civic-workspace__eyebrow">03 · SAFE USE</p><h2>Evidence and privacy safeguards</h2><ul>{guidance.map((item) => <li key={item}>{item}</li>)}</ul></section>
      <footer className="civic-workspace__footer">Verify every source, date, authority and service condition before acting. Unknown or unpublished information must remain marked as unknown.</footer>
    </main>
  );
}
