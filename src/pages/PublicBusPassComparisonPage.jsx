import { useMemo, useState } from 'react';
import Comparison from '../features/busPassRules/Comparison';

const tasks = [
  "Identify the city transport undertaking or state transport authority for the route and residence area.",
  "Check official pass categories and eligibility conditions for the current policy period.",
  "Compare renewal requirements separately from first-time application requirements.",
  "Confirm accepted proof, concession rules, fees and validity directly from the official authority.",
  "Submit documents only through the official portal or authorised pass counter and retain acknowledgement."
];

function Checklist() {
  const [done, setDone] = useState([]);

  return (
    <section className="bp-card">
      <h2>Application checklist ({done.length}/5)</h2>
      <ul>
        {tasks.map((task, index) => (
          <li key={task}>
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
              {' '}{task}
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function PublicBusPassComparisonPage() {
  const [city, setCity] = useState('');
  const [authority, setAuthority] = useState('');
  const [category, setCategory] = useState('');
  const [stage, setStage] = useState('');
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [source, setSource] = useState('');
  const [url, setUrl] = useState('');
  const [pub, setPub] = useState('');
  const [checked, setChecked] = useState('');
  const [copied, setCopied] = useState(false);

  const draft = useMemo(
    () =>
      [
        'PUBLIC BUS PASS PREPARATION',
        'City / state: ' + city,
        'Transport authority: ' + authority,
        'Pass category: ' + category,
        'Application stage: ' + stage,
        'Relevant date: ' + date,
        'Notes: ' + notes,
        'Check current eligibility and renewal rules with the official authority.'
      ].join('\n'),
    [city, authority, category, stage, date, notes]
  );

  const [openedAt] = useState(() => Date.now());
  const age = openedAt - Date.parse(checked);
  const stale = !Number.isFinite(age) || age < 0 || age >= 90 * 86400000;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="bp-page">
      <style>
        {`.bp-page{max-width:1050px;margin:auto;padding:clamp(16px,3vw,32px);color:var(--text-primary,#172033)}.bp-page *{box-sizing:border-box}.bp-hero{padding:28px;border:1px solid #c9dce9;border-radius:16px;background:#edf5fa;color:#17354a}.bp-hero h1{font-size:clamp(1.6rem,4vw,2.3rem);margin:10px 0}.bp-alert{padding:14px;margin:18px 0;background:#fff8e8;border-left:4px solid #b7791f;border-radius:8px;line-height:1.5}.bp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.bp-card{margin:16px 0;padding:20px;border:1px solid var(--border-main,#dce3e9);border-radius:13px;background:var(--surface-card,#fff)}.bp-card h2{font-size:1.1rem}.bp-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.bp-field{display:grid;gap:6px}.bp-field label{font-weight:650;font-size:.9rem}.bp-field input,.bp-field select,.bp-field textarea{width:100%;min-height:44px;padding:10px;border:1px solid #aebbc8;border-radius:8px;background:var(--surface-card,#fff);color:inherit;font:inherit}.bp-field textarea{min-height:90px}.bp-full{grid-column:1/-1}.bp-card ul{list-style:none;padding:0;display:grid;gap:12px}.bp-card li label{display:flex;gap:10px;align-items:flex-start;line-height:1.5}.bp-card li input{min-width:17px;min-height:17px}.bp-note{white-space:pre-wrap;overflow-wrap:anywhere;padding:14px;background:#f4f7f9;border:1px solid #dbe2e8;border-radius:8px}.bp-button{min-height:44px;padding:10px 16px;border:0;border-radius:8px;background:#145b83;color:white;font-weight:700}.bp-pill{display:inline-block;padding:4px 9px;background:#eef2f5;border-radius:99px;font-size:.8rem}.bp-muted{font-size:.88rem;color:var(--text-secondary,#5c6875);line-height:1.5}.bp-page :focus-visible{outline:3px solid #e2a43b;outline-offset:2px}@media(max-width:700px){.bp-grid,.bp-fields{grid-template-columns:1fr}.bp-full{grid-column:auto}.bp-card{padding:16px}}`}
      </style>

      <header className="bp-hero">
        <small>Public transport guide</small>
        <h1>Public Bus Pass Eligibility &amp; Renewal Comparison</h1>
        <p>
          Compare public bus pass categories and renewal requirements using the
          relevant city's official transport authority sources.
        </p>
      </header>

      <div className="bp-alert">
        <strong>Important:</strong> Eligibility, concessions, validity, fees and
        accepted documents vary by city and scheme. This page does not determine
        entitlement or store identity documents.
      </div>

      <Comparison />

      <details className="pass-manual">
        <summary>Other operators · manual preparation worksheet</summary>
      <div className="bp-grid">
        <section className="bp-card">
          <h2>City and transport authority</h2>
          <div className="bp-fields">
            <div className="bp-field">
              <label htmlFor="bp-city">City / state</label>
              <input
                id="bp-city"
                value={city}
                onChange={(event) => setCity(event.target.value)}
              />
            </div>
            <div className="bp-field">
              <label htmlFor="bp-authority">Transport authority</label>
              <input
                id="bp-authority"
                value={authority}
                onChange={(event) => setAuthority(event.target.value)}
              />
            </div>
            <div className="bp-field bp-full">
              <label htmlFor="bp-category">Pass category</label>
              <select
                id="bp-category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option value="">Select category</option>
                <option>General / regular</option>
                <option>Student</option>
                <option>Senior citizen</option>
                <option>Person with disability</option>
                <option>Worker / other concession</option>
              </select>
            </div>
          </div>
        </section>

        <section className="bp-card">
          <h2>Application stage</h2>
          <div className="bp-field">
            <label htmlFor="bp-stage">Stage</label>
            <select
              id="bp-stage"
              value={stage}
              onChange={(event) => setStage(event.target.value)}
            >
              <option value="">Select stage</option>
              <option>First-time application</option>
              <option>Renewal</option>
              <option>Replacement / lost pass</option>
              <option>Eligibility clarification</option>
            </select>
          </div>
          <div className="bp-field">
            <label htmlFor="bp-date">Relevant date / expiry</label>
            <input
              id="bp-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="bp-field">
            <label htmlFor="bp-notes">Non-sensitive notes</label>
            <textarea
              id="bp-notes"
              maxLength={900}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Do not enter identity numbers or document images."
            />
          </div>
        </section>
      </div>

      <Checklist />

      <section className="bp-card">
        <h2>Official policy source</h2>
        <p className="bp-muted">
          Record the transport authority's official pass policy or portal. This
          guide does not fetch or authenticate live eligibility rules.
        </p>
        <div className="bp-fields">
          <div className="bp-field">
            <label htmlFor="bp-source">Publisher</label>
            <input
              id="bp-source"
              value={source}
              onChange={(event) => setSource(event.target.value)}
            />
          </div>
          <div className="bp-field">
            <label htmlFor="bp-url">Official URL</label>
            <input
              id="bp-url"
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
          </div>
          <div className="bp-field">
            <label htmlFor="bp-pub">Publication date</label>
            <input
              id="bp-pub"
              type="date"
              value={pub}
              onChange={(event) => setPub(event.target.value)}
            />
          </div>
          <div className="bp-field">
            <label htmlFor="bp-checked">Last checked</label>
            <input
              id="bp-checked"
              type="date"
              value={checked}
              onChange={(event) => setChecked(event.target.value)}
            />
          </div>
        </div>
        <p>
          <span className="bp-pill">
            {!source || !url
              ? 'Source incomplete'
              : stale
                ? 'Potentially stale — re-check'
                : 'Date entered; not verified'}
          </span>
        </p>
        <p className="bp-muted">
          Do not assume one city's scheme applies to another. Verify current
          criteria and renewal windows with the authority.
        </p>
      </section>

      <section className="bp-card">
        <h2>Copy preparation note</h2>
        <div className="bp-note" aria-live="polite">
          {draft}
        </div>
        <p>
          <button className="bp-button" type="button" onClick={copy}>
            {copied ? 'Copied' : 'Copy note'}
          </button>
        </p>
        <p className="bp-muted">No pass application is submitted by this page.</p>
      </section>
      </details>
    </main>
  );
}
