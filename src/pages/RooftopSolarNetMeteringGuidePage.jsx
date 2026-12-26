import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

const TASKS = [
  'Identify the local distribution licensee and applicable state electricity regulator.',
  'Check current rooftop-solar and net-metering rules, capacity limits and consumer category in official sources.',
  'Confirm the approved application route and technical standards before purchasing or installing equipment.',
  'Keep installer credentials, application acknowledgement and inspection correspondence for your records.',
  'Do not energise or modify the installation until required approvals and safety inspections are complete.',
];

const STYLES = `
  .solar-page {
    max-width: 1050px;
    margin: auto;
    padding: clamp(16px, 3vw, 32px);
    color: var(--text-primary, #172033);
  }
  .solar-page * {
    box-sizing: border-box;
  }
  .solar-hero {
    padding: 28px;
    border: 1px solid #c9dce9;
    border-radius: 16px;
    background: #edf5fa;
    color: #17354a;
  }
  .solar-hero h1 {
    font-size: clamp(1.6rem, 4vw, 2.3rem);
    margin: 10px 0;
  }
  .solar-alert {
    padding: 14px;
    margin: 18px 0;
    background: #fff8e8;
    border-left: 4px solid #b7791f;
    border-radius: 8px;
    line-height: 1.5;
  }
  .solar-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }
  .solar-card {
    margin: 16px 0;
    padding: 20px;
    border: 1px solid var(--border-main, #dce3e9);
    border-radius: 13px;
    background: var(--surface-card, #fff);
  }
  .solar-card h2 {
    font-size: 1.1rem;
  }
  .solar-fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .solar-field {
    display: grid;
    gap: 6px;
  }
  .solar-field label {
    font-weight: 650;
    font-size: 0.9rem;
  }
  .solar-field input,
  .solar-field select,
  .solar-field textarea {
    width: 100%;
    min-height: 44px;
    padding: 10px;
    border: 1px solid #aebbc8;
    border-radius: 8px;
    background: var(--surface-card, #fff);
    color: inherit;
    font: inherit;
  }
  .solar-field textarea {
    min-height: 90px;
  }
  .solar-full {
    grid-column: 1 / -1;
  }
  .solar-card ul {
    list-style: none;
    padding: 0;
    display: grid;
    gap: 12px;
  }
  .solar-card li label {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    line-height: 1.5;
  }
  .solar-card li input {
    min-width: 17px;
    min-height: 17px;
  }
  .solar-note {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    padding: 14px;
    background: #f4f7f9;
    border: 1px solid #dbe2e8;
    border-radius: 8px;
  }
  .solar-button {
    min-height: 44px;
    padding: 10px 16px;
    border: 0;
    border-radius: 8px;
    background: #145b83;
    color: white;
    font-weight: 700;
    cursor: pointer;
  }
  .solar-pill {
    display: inline-block;
    padding: 4px 9px;
    background: #eef2f5;
    border-radius: 99px;
    font-size: 0.8rem;
  }
  .solar-muted {
    font-size: 0.88rem;
    color: var(--text-secondary, #5c6875);
    line-height: 1.5;
  }
  .solar-page :focus-visible {
    outline: 3px solid #e2a43b;
    outline-offset: 2px;
  }
  @media (max-width: 700px) {
    .solar-grid,
    .solar-fields {
      grid-template-columns: 1fr;
    }
    .solar-full {
      grid-column: auto;
    }
    .solar-card {
      padding: 16px;
    }
  }
`;

function parseDateLocal(dateStr) {
  if (!dateStr) return null;
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function Checklist() {
  const [done, setDone] = useState([]);

  const toggleTask = (index) => {
    setDone((prev) =>
      prev.includes(index) ? prev.filter((item) => item !== index) : [...prev, index]
    );
  };

  return (
    <section className="solar-card">
      <h2>
        Application and inspection checklist ({done.length}/{TASKS.length})
      </h2>
      <ul>
        {TASKS.map((task, index) => (
          <li key={task}>
            <label>
              <input
                type="checkbox"
                checked={done.includes(index)}
                onChange={() => toggleTask(index)}
              />{' '}
              {task}
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function RooftopSolarNetMeteringGuidePage() {
  const [state, setState] = useState('');
  const [utility, setUtility] = useState('');
  const [category, setCategory] = useState('');
  const [capacity, setCapacity] = useState('');
  const [stage, setStage] = useState('');
  const [notes, setNotes] = useState('');
  const [authority, setAuthority] = useState('');
  const [url, setUrl] = useState('');
  const [pub, setPub] = useState('');
  const [checked, setChecked] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const draft = useMemo(
    () =>
      [
        'ROOFTOP SOLAR / NET-METERING PREPARATION',
        `State / UT: ${state}`,
        `Distribution licensee: ${utility}`,
        `Consumer category: ${category}`,
        `Proposed capacity (kW): ${capacity}`,
        `Application stage: ${stage}`,
        `Notes: ${notes}`,
        `Regulator / utility: ${authority}`,
        `Official source URL: ${url}`,
        `Publication date: ${pub}`,
        `Last checked: ${checked}`,
        'Verify current state regulations and licensee technical requirements.',
      ].join('\n'),
    [state, utility, category, capacity, stage, notes, authority, url, pub, checked]
  );

  const [openedAt] = useState(() => Date.now());
  const stale = useMemo(() => {
    const parsed = parseDateLocal(checked);
    if (!parsed) return true;
    return openedAt - parsed.getTime() > 90 * 86400000;
  }, [checked, openedAt]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="solar-page">
      <style>{STYLES}</style>

      <header className="solar-hero">
        <small>Public utility guide · Issue #4775</small>
        <h1>Rooftop Solar Net-Metering Application Guide</h1>
        <p>
          Prepare the rooftop-solar application and inspection process, with source checks
          for state-specific regulations and utility requirements.
        </p>
        <Link to="/learn/rooftop-solar-planner">
          Plan your DISCOM application and check your first solar bill
        </Link>
      </header>

      <div className="solar-alert" role="note">
        <strong>Important:</strong> Net-metering eligibility, capacity, settlement and fees
        vary by state and licensee. This page does not calculate savings or grant approval.
      </div>

      <div className="solar-grid">
        <section className="solar-card">
          <h2>Jurisdiction and utility</h2>
          <div className="solar-fields">
            <div className="solar-field">
              <label htmlFor="solar-state">State / UT</label>
              <input
                id="solar-state"
                value={state}
                onChange={(e) => setState(e.target.value)}
              />
            </div>
            <div className="solar-field">
              <label htmlFor="solar-utility">Distribution licensee</label>
              <input
                id="solar-utility"
                value={utility}
                onChange={(e) => setUtility(e.target.value)}
              />
            </div>
            <div className="solar-field">
              <label htmlFor="solar-category">Consumer category</label>
              <select
                id="solar-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Select</option>
                <option>Domestic</option>
                <option>Commercial</option>
                <option>Industrial</option>
                <option>Institutional / other</option>
              </select>
            </div>
            <div className="solar-field">
              <label htmlFor="solar-capacity">Proposed capacity (kW)</label>
              <input
                id="solar-capacity"
                inputMode="decimal"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </div>
            <div className="solar-field solar-full">
              <label htmlFor="solar-stage">Application stage</label>
              <select
                id="solar-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
              >
                <option value="">Select stage</option>
                <option>Exploring eligibility</option>
                <option>Application preparation</option>
                <option>Application submitted</option>
                <option>Inspection pending</option>
                <option>Commissioning query</option>
              </select>
            </div>
          </div>
        </section>

        <section className="solar-card">
          <h2>Questions and notes</h2>
          <div className="solar-field">
            <label htmlFor="solar-notes">Non-sensitive notes</label>
            <textarea
              id="solar-notes"
              maxLength={900}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Do not enter account numbers or identity documents."
            />
          </div>
          <p className="solar-muted">
            Confirm current technical standards and application requirements with the
            official regulator and utility.
          </p>
        </section>
      </div>

      <Checklist />

      <section className="solar-card">
        <h2>Official source and freshness</h2>
        <div className="solar-fields">
          <div className="solar-field">
            <label htmlFor="solar-authority">Regulator / utility</label>
            <input
              id="solar-authority"
              value={authority}
              onChange={(e) => setAuthority(e.target.value)}
            />
          </div>
          <div className="solar-field">
            <label htmlFor="solar-url">Official source URL</label>
            <input
              id="solar-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
          <div className="solar-field">
            <label htmlFor="solar-pub">Publication date</label>
            <input
              id="solar-pub"
              type="date"
              value={pub}
              onChange={(e) => setPub(e.target.value)}
            />
          </div>
          <div className="solar-field">
            <label htmlFor="solar-checked">Last checked</label>
            <input
              id="solar-checked"
              type="date"
              value={checked}
              onChange={(e) => setChecked(e.target.value)}
            />
          </div>
        </div>
        <p>
          <span className="solar-pill">
            {!authority || !url
              ? 'Source incomplete'
              : stale
                ? 'Potentially stale — re-check'
                : 'Date entered; not verified'}
          </span>
        </p>
        <p className="solar-muted">
          No live application status, eligibility or tariff is asserted.
        </p>
      </section>

      <section className="solar-card">
        <h2>Copy preparation note</h2>
        <div className="solar-note" aria-live="polite">
          {draft}
        </div>
        <p>
          <button className="solar-button" type="button" onClick={copy}>
            {copied ? 'Copied' : 'Copy note'}
          </button>
        </p>
        <p className="solar-muted">
          This page does not submit an application or replace an authorised electrical
          inspection.
        </p>
      </section>
    </main>
  );
}
