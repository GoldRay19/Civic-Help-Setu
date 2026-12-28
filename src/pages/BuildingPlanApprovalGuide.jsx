import { useState } from 'react';
import guide from '../data/nsoc26-guides/4748';

export default function BuildingPlanApprovalGuide() {
  const [done, setDone] = useState({});
  const [jurisdiction, setJurisdiction] = useState('');
  const [office, setOffice] = useState('');
  const [source, setSource] = useState('');
  const [notes, setNotes] = useState('');

  const count = guide.checklist.filter((x) => done[x.id]).length;

  const download = () => {
    const t = [
      guide.title,
      'Issue #4748',
      'Jurisdiction: ' + jurisdiction,
      'Office: ' + office,
      'Official source: ' + source,
      '',
      ...guide.checklist.map(
        (x) => (done[x.id] ? '[x] ' : '[ ] ') + x.label + ' — ' + x.detail
      ),
      'Notes: ' + notes,
    ].join('\n');

    const u = URL.createObjectURL(new Blob([t], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = u;
    a.download = 'nsoc26-building-plan-approval.txt';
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
      <small>NSOC26 · Issue #4748 · Level 2</small>
      <h1>Municipal Building Plan Approval Status Guide</h1>
      <a href="/learn/building-certificate-verification">Check a sanctioned plan, completion certificate or occupancy record</a>
      <p>{guide.summary}</p>
      <p>{guide.jurisdictionNote}</p>

      <section>
        <h2>
          Document &amp; follow-up checklist ({count}/{guide.checklist.length})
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
        <h2>Application route</h2>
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
        <h2>Common delays and exceptions</h2>
        {guide.scenarios.map((x) => (
          <article key={x.title}>
            <h3>{x.title}</h3>
            <p>{x.response}</p>
          </article>
        ))}
      </section>

      <section>
        <h2>Confirm local requirements</h2>
        <p>
          Procedures, fees, document requirements and statutory timelines depend
          on the State/UT and competent local authority. Verify the latest
          official instructions; this guide does not submit an application or
          provide live status.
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
            State / district{' '}
            <input
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
            />
          </label>
        </p>
        <p>
          <label>
            Competent office{' '}
            <input
              value={office}
              onChange={(e) => setOffice(e.target.value)}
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
          Download preparation checklist
        </button>
        <p>
          <small>
            Do not store Aadhaar numbers, OTPs, passwords or sensitive document
            scans here.
          </small>
        </p>
      </section>
    </main>
  );
}
