import { useState } from 'react';
import { Link } from 'react-router-dom';
import guide from '../data/nsoc26-guides/4753';

export default function SepticWorkerSafetyGuide() {
  const [done, setDone] = useState({});
  const [area, setArea] = useState('');
  const [authority, setAuthority] = useState('');
  const [source, setSource] = useState('');
  const [notes, setNotes] = useState('');

  const count = guide.checklist.filter((x) => done[x.id]).length;

  const download = () => {
    const t = [
      guide.title,
      'Issue #4753',
      'Area: ' + area,
      'Authority: ' + authority,
      'Source: ' + source,
      '',
      ...guide.checklist.map(
        (x) => (done[x.id] ? '[x] ' : '[ ] ') + x.label + ' — ' + x.detail
      ),
      'Notes: ' + notes,
    ].join('\n');

    const u = URL.createObjectURL(new Blob([t], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = u;
    a.download = 'nsoc26-septic-worker-safety.txt';
    a.click();
    URL.revokeObjectURL(u);
  };

  return (
    <main
      style={{
        maxWidth: 1000,
        margin: 'auto',
        padding: 24,
        color: 'var(--text-primary)',
      }}
    >
      <small>NSOC26 · Issue #4753 · Level 2</small>
      <h1>Septic Tank Worker Safety &amp; Provider Verification</h1>
      <p>{guide.summary}</p>
      <p>{guide.jurisdictionNote}</p>
      <Link to="/learn/septic-desludging-tracker">
        Prepare for desludging and track disposal receipts
      </Link>

      <section>
        <h2>
          Preparation checklist · {count}/{guide.checklist.length}
        </h2>
        <progress value={count} max={guide.checklist.length} />

        {guide.checklist.map((x) => (
          <label
            key={x.id}
            style={{
              display: 'flex',
              gap: 10,
              padding: 12,
              borderBottom: '1px solid var(--border-main)',
            }}
          >
            <input
              type="checkbox"
              checked={!!done[x.id]}
              onChange={(e) =>
                setDone((v) => ({ ...v, [x.id]: e.target.checked }))
              }
            />
            <span>
              <b>{x.label}</b>
              <br />
              <small>{x.detail}</small>
            </span>
          </label>
        ))}
      </section>

      <section>
        <h2>Process and actions</h2>
        <ol>
          {guide.steps.map((x) => (
            <li key={x.title}>
              <h3>{x.title}</h3>
              <p>{x.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2>Exceptions and escalation</h2>
        {guide.scenarios.map((x) => (
          <article key={x.title}>
            <h3>{x.title}</h3>
            <p>{x.response}</p>
          </article>
        ))}
      </section>

      <section>
        <h2>Local authority verification</h2>
        <p>
          Check current local rules, eligibility, fees, safety standards and
          authorised providers with the competent department. This guide does
          not certify a provider or submit a complaint.
        </p>
        <a
          href="https://services.india.gov.in/"
          target="_blank"
          rel="noreferrer"
        >
          Government Services Portal
        </a>
        <p>
          <label>
            District / municipality{' '}
            <input value={area} onChange={(e) => setArea(e.target.value)} />
          </label>
        </p>
        <p>
          <label>
            Responsible authority{' '}
            <input
              value={authority}
              onChange={(e) => setAuthority(e.target.value)}
            />
          </label>
        </p>
        <p>
          <label>
            Official source URL{' '}
            <input
              type="url"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            />
          </label>
        </p>
        <p>
          <label>
            Private notes{' '}
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1500}
            />
          </label>
        </p>
        <button type="button" onClick={download}>
          Download preparation note
        </button>
        <p>
          <small>
            Never enter Aadhaar numbers, OTPs, passwords or bank credentials.
          </small>
        </p>
      </section>
    </main>
  );
}
