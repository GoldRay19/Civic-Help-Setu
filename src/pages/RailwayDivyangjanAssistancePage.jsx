import React, { useMemo, useState } from 'react';
import './RailwayDivyangjanAssistancePage.css';

const steps = [
  "Identify the railway zone, station and train journey relevant to the assistance request.",
  "Check the official railway accessibility information and assistance process for that station.",
  "Confirm whether the requested assistance needs advance notice, a reservation or station staff coordination.",
  "Use the official railway booking or assistance channel and retain the request acknowledgement.",
  "For travel day changes, contact railway staff through the official station or passenger assistance channel."
];

function Checklist() {
  const [done, setDone] = useState([]);

  return (
    <section className="rd-card">
      <h2>Journey preparation checklist ({done.length}/5)</h2>
      <ul>
        {steps.map((step, index) => (
          <li key={step}>
            <label>
              <input
                type="checkbox"
                checked={done.includes(index)}
                onChange={() =>
                  setDone((current) =>
                    current.includes(index)
                      ? current.filter((item) => item !== index)
                      : [...current, index]
                  )
                }
              />
              {' '}{step}
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function RailwayDivyangjanAssistancePage() {
  const [station, setStation] = useState('');
  const [zone, setZone] = useState('');
  const [journey, setJourney] = useState('');
  const [assistance, setAssistance] = useState('');
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [authority, setAuthority] = useState('');
  const [url, setUrl] = useState('');
  const [pub, setPub] = useState('');
  const [checked, setChecked] = useState('');
  const [copied, setCopied] = useState(false);

  const draft = useMemo(
    () =>
      [
        'RAILWAY ACCESSIBILITY / ASSISTANCE REQUEST',
        'Station: ' + station,
        'Railway zone: ' + zone,
        'Journey date: ' + date,
        'Journey / train details: ' + journey,
        'Assistance needed: ' + assistance,
        'Notes: ' + notes,
        'Confirm availability and process with official railway channels.'
      ].join('\\n'),
    [station, zone, date, journey, assistance, notes]
  );

  const stale =
    !checked ||
    Number.isNaN(new Date(checked).getTime()) ||
    new Date(checked).getTime() > Date.now() ||
    Date.now() - new Date(checked).getTime() > 90 * 86400000;
  const officialSourceUrl = (() => {
    try {
      const candidate = new URL(url);
      return candidate.protocol === 'https:' ? candidate.href : '';
    } catch {
      return '';
    }
  })();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="rd-page">
      <style>
        {`.rd-page{max-width:1050px;margin:auto;padding:clamp(16px,3vw,32px);color:var(--text-primary,#172033)}.rd-page *{box-sizing:border-box}.rd-hero{padding:28px;border:1px solid #c9dce9;border-radius:16px;background:#edf5fa;color:#17354a}.rd-hero h1{font-size:clamp(1.6rem,4vw,2.3rem);margin:10px 0}.rd-alert{padding:14px;margin:18px 0;background:#fff8e8;border-left:4px solid #b7791f;border-radius:8px;line-height:1.5}.rd-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.rd-card{margin:16px 0;padding:20px;border:1px solid var(--border-main,#dce3e9);border-radius:13px;background:var(--surface-card,#fff)}.rd-card h2{font-size:1.1rem}.rd-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.rd-field{display:grid;gap:6px}.rd-field label{font-weight:650;font-size:.9rem}.rd-field input,.rd-field select,.rd-field textarea{width:100%;min-height:44px;padding:10px;border:1px solid #aebbc8;border-radius:8px;background:var(--surface-card,#fff);color:inherit;font:inherit}.rd-field textarea{min-height:90px}.rd-full{grid-column:1/-1}.rd-card ul{list-style:none;padding:0;display:grid;gap:12px}.rd-card li label{display:flex;gap:10px;align-items:flex-start;line-height:1.5}.rd-card li input{min-width:17px;min-height:17px}.rd-note{white-space:pre-wrap;overflow-wrap:anywhere;padding:14px;background:#f4f7f9;border:1px solid #dbe2e8;border-radius:8px}.rd-button{min-height:44px;padding:10px 16px;border:0;border-radius:8px;background:#145b83;color:white;font-weight:700}.rd-pill{display:inline-block;padding:4px 9px;background:#eef2f5;border-radius:99px;font-size:.8rem}.rd-muted{font-size:.88rem;color:var(--text-secondary,#5c6875);line-height:1.5}.rd-page :focus-visible{outline:3px solid #e2a43b;outline-offset:2px}@media(max-width:700px){.rd-grid,.rd-fields{grid-template-columns:1fr}.rd-full{grid-column:auto}.rd-card{padding:16px}}`}
      </style>

      <header className="rd-hero">
        <small>Railway passenger guide · Accessibility and assistance</small>
        <h1>Railway Divyangjan Assistance &amp; Station Accessibility Guide</h1>
        <p>
          Organise station accessibility and Divyangjan assistance enquiries
          using official railway sources and journey details.
        </p>
      </header>

      <div className="rd-alert">
        <strong>Important:</strong> Station facilities and assistance
        availability can change. Confirm arrangements with the railway before
        travel. Do not enter medical diagnoses or disability certificate
        numbers here.
      </div>

      <section className="rd-card rd-assistance-overview" aria-labelledby="rd-overview-title">
        <h2 id="rd-overview-title">Plan assistance in three steps</h2>
        <ol>
          <li><strong>Check the station:</strong> confirm the station's accessible facilities and the route between the entrance, booking area and platform.</li>
          <li><strong>Confirm the service:</strong> ask the railway which assistance options are available and whether advance coordination is required.</li>
          <li><strong>Keep the reference:</strong> retain the official booking or assistance acknowledgement and reconfirm arrangements before travel.</li>
        </ol>
        <p className="rd-muted">These are preparation prompts, not a promise that a facility or assistance service is available at a particular station.</p>
      </section>

      <div className="rd-grid">
        <section className="rd-card">
          <h2 id="rd-journey-title">1. Station and journey details</h2>
          <div className="rd-fields">
            <div className="rd-field">
              <label htmlFor="rd-station">Station</label>
              <input
                id="rd-station"
                value={station}
                onChange={(event) => setStation(event.target.value)}
              />
            </div>
            <div className="rd-field">
              <label htmlFor="rd-zone">Railway zone / division</label>
              <input
                id="rd-zone"
                value={zone}
                onChange={(event) => setZone(event.target.value)}
              />
            </div>
            <div className="rd-field">
              <label htmlFor="rd-date">Journey date</label>
              <input
                id="rd-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </div>
            <div className="rd-field">
              <label htmlFor="rd-journey">Train / route details</label>
              <input
                id="rd-journey"
                value={journey}
                onChange={(event) => setJourney(event.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="rd-card">
          <h2 id="rd-assistance-title">2. Assistance enquiry</h2>
          <div className="rd-field">
            <label htmlFor="rd-assistance">Assistance needed</label>
            <select
              id="rd-assistance"
              value={assistance}
              onChange={(event) => setAssistance(event.target.value)}
            >
              <option value="">Select need</option>
              <option>Station access / step-free route enquiry</option>
              <option>Wheelchair assistance enquiry</option>
              <option>Platform / coach boarding assistance</option>
              <option>Accessible toilet / facility enquiry</option>
              <option>Other passenger assistance</option>
            </select>
          </div>
          <div className="rd-field">
            <label htmlFor="rd-notes">Non-sensitive notes</label>
            <textarea
              id="rd-notes"
              maxLength={900}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Do not enter diagnosis, certificate numbers or personal identifiers."
            />
          </div>
        </section>
      </div>

      <Checklist />

      <section className="rd-card">
        <h2 id="rd-source-title">3. Official railway source and freshness</h2>
        <p className="rd-muted">
          Record the official railway or station source after checking its
          current applicability. Only HTTPS links are shown as openable sources.
          This guide does not fetch live lift, ramp or assistance status.
        </p>
        <div className="rd-fields">
          <div className="rd-field">
            <label htmlFor="rd-authority">Authority / publisher</label>
            <input
              id="rd-authority"
              value={authority}
              onChange={(event) => setAuthority(event.target.value)}
            />
          </div>
          <div className="rd-field">
            <label htmlFor="rd-url">Official URL</label>
            <input
              id="rd-url"
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
          </div>
          <div className="rd-field">
            <label htmlFor="rd-pub">Publication date</label>
            <input
              id="rd-pub"
              type="date"
              value={pub}
              onChange={(event) => setPub(event.target.value)}
            />
          </div>
          <div className="rd-field">
            <label htmlFor="rd-checked">Last checked</label>
            <input
              id="rd-checked"
              type="date"
              value={checked}
              onChange={(event) => setChecked(event.target.value)}
            />
          </div>
        </div>
        {officialSourceUrl && <p><a href={officialSourceUrl} target="_blank" rel="noreferrer" className="rd-source-link">Open recorded HTTPS source</a></p>}
        <p>
          <span className="rd-pill">
            {!authority || !url
              ? 'Source incomplete'
              : stale
                ? 'Potentially stale — re-check'
                : 'Date entered; not verified'}
          </span>
        </p>
      </section>

      <section className="rd-card">
        <h2>Copy a journey note</h2>
        <div className="rd-note" aria-live="polite">
          {draft}
        </div>
        <p>
          <button className="rd-button" type="button" onClick={copy}>
            {copied ? 'Copied' : 'Copy note'}
          </button>
        </p>
        <p className="rd-muted">
          No railway booking or assistance request is submitted. Use official
          railway channels for confirmed arrangements.
        </p>
      </section>
    </main>
  );
}
