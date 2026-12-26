import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions';
import { privateImage, save } from '../challanReview/files';
import {
  appeals,
  build,
  evidenceRow,
  indiaNow,
  kinds,
  newCase,
  responses,
  services,
  sources,
  sourceState,
  ticketRow,
  version,
  windowRow,
} from './plan';
import './planner.css';

function ImageInput({ row, edit }) {
  const [message, say] = useState('');
  const serial = useRef(0);
  async function pick(e) {
    const input = e.target,
      file = input.files[0];
    input.value = '';
    const id = ++serial.current;
    if (!file) return;
    edit({ include: false });
    say('Checking image…');
    try {
      const image = await privateImage(file);
      if (input.isConnected && serial.current === id) {
        edit({ image, include: false });
        say('Local preview ready.');
      }
    } catch {
      if (id === serial.current)
        say(
          row.image
            ? 'Cannot read image. Previous preview retained and excluded from print.'
            : 'Cannot read image. Choose a readable redacted PNG or keep a note only.',
        );
    }
  }
  return (
    <>
      <label>
        Optional redacted PNG
        <input type="file" accept="image/png" onChange={pick} />
      </label>
      <p role="status">{message}</p>
      {row.image && (
        <>
          <img src={row.image} alt="Private evidence preview" />
          <label>
            <input
              type="checkbox"
              checked={row.include}
              onChange={(e) => edit({ include: e.target.checked })}
            />{' '}
            Include this image in printed bundle
          </label>
          <button
            onClick={() => {
              serial.current++;
              edit({ image: '', include: false });
              say('Image removed.');
            }}
          >
            Remove image
          </button>
        </>
      )}
    </>
  );
}

function Select({ label, value, options, change }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {options.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </label>
  );
}

function Worksheet({ record, update, caseId }) {
  const [approved, approve] = useState('');
  const now = indiaNow();
  const today = now.slice(0, 10);
  const result = build(record, now);
  const ready = !!result.text && approved === result.text;
  function edit(patch) {
    approve('');
    update(patch);
  }
  function field(obj, change, key, label, type = 'text', limit = 100) {
    return (
      <label>
        {label}
        <input
          type={type}
          value={obj[key]}
          maxLength={limit}
          max={type === 'datetime-local' ? now : undefined}
          onChange={(e) =>
            change({
              [key]:
                key === 'ref'
                  ? e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(-4)
                  : e.target.value,
            })
          }
        />
      </label>
    );
  }
  function rows(group, title, create, render) {
    const list = record[group];
    return (
      <>
        {list.map((row, index) => {
          const name = title + ' ' + (index + 1);
          const change = (patch) =>
            edit((old) => ({
              [group]: old[group].map((item) =>
                item.id === row.id
                  ? {
                      ...item,
                      ...patch,
                      ...(group === 'tickets' && !Object.hasOwn(patch, 'elapsed')
                        ? { elapsed: false }
                        : {}),
                    }
                  : item,
              ),
            }));
          return (
            <fieldset key={row.id}>
              <legend>{name}</legend>
              {render(row, change, (...args) => field(row, change, ...args))}
              {(group !== 'windows' || list.length > 1) && (
                <button
                  onClick={() => edit({ [group]: list.filter((item) => item.id !== row.id) })}
                >
                  Remove {name}
                </button>
              )}
            </fieldset>
          );
        })}
        <button
          onClick={() =>
            edit({ [group]: [...list, { ...create(), id: (list.at(-1)?.id || 0) + 1 }] })
          }
        >
          Add {title.toLowerCase()}
        </button>
      </>
    );
  }
  return (
    <>
      <h2>1. Service and location</h2>
      <p>
        Use a provider alias and town or district only. Start a separate record when changing
        providers. Do not enter phone numbers, addresses, account passwords, full references or
        other subscribers’ data.
      </p>
      <div className="outage-grid">
        {field(record, edit, 'provider', 'Provider name or alias', 'text', 40)}
        <Select
          label="Service"
          value={record.service}
          options={services}
          change={(service) => edit({ service })}
        />
        <label>
          State or union territory
          <select value={record.area} onChange={(e) => edit({ area: e.target.value })}>
            <option value="">Choose area</option>
            {INDIAN_STATES_AND_UTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {field(record, edit, 'locality', 'Town or district', 'text', 50)}
      </div>
      <h2>2. Availability observations</h2>
      <p>
        Enter times in India Standard Time. Use separate intervals for intermittent failures. Leave
        the end blank if service has not returned. Observations do not prove provider fault.
      </p>
      {rows('windows', 'Outage', windowRow, (w, change, input) => (
        <div className="outage-grid">
          {input('start', 'Start (IST)', 'datetime-local')}
          {input('end', 'End (IST)', 'datetime-local')}
          {input('impact', 'Impact notes', 'text', 180)}
        </div>
      ))}
      <p role="status">{result.minutes} unique minutes in completed intervals</p>
      <h2>3. Complaint history</h2>
      <p>
        Keep each ticket separate. A promised date is a follow-up reminder. Check the applicable
        resolution period independently.
      </p>
      {rows('tickets', 'Ticket', ticketRow, (t, change, input) => (
        <>
          <div className="outage-grid">
            {input('ref', 'Docket suffix (up to four characters)', 'text', 4)}
            {input('date', 'Complaint logged (IST)', 'datetime-local')}
            {input('ack', 'Acknowledged (IST)', 'datetime-local')}
            {input('promised', 'Promised resolution', 'date')}
            <Select
              label="Provider response"
              value={t.response}
              options={responses}
              change={(response) => change({ response, reply: '', replyNote: '' })}
            />
            {t.response !== responses[0] &&
              input('reply', 'Response received (IST)', 'datetime-local')}
            {t.response !== responses[0] &&
              input('replyNote', 'Provider response summary', 'text', 180)}
            <Select
              label="Appeal status"
              value={t.appeal}
              options={appeals}
              change={(appeal) =>
                change({ appeal, appealed: appeal === appeals[0] ? '' : t.appealed })
              }
            />
            {t.appeal !== appeals[0] && input('appealed', 'Appeal filed (IST)', 'datetime-local')}
          </div>
          <label>
            <input
              type="checkbox"
              checked={t.elapsed}
              onChange={(e) => change({ elapsed: e.target.checked })}
            />{' '}
            I verified that the applicable resolution period expired without satisfactory
            resolution.
          </label>
        </>
      ))}
      <h2>4. Private evidence</h2>
      <p>
        Keep the originals separately. Redact visible personal information before selection. PNG
        previews up to 2 MB and 3000 pixels per side are redrawn locally without original metadata.
        Visible details remain. No uploads. Only selected previews are printed.
      </p>
      {rows('files', 'Evidence', evidenceRow, (f, change, input) => (
        <>
          <div className="outage-grid">
            <Select
              label="Evidence type"
              value={f.kind}
              options={kinds}
              change={(kind) => change({ kind, speed: '', upload: '', latency: '', include: false })}
            />
            {input('date', 'Recorded (IST)', 'datetime-local')}
            {f.kind === kinds[0] && input('speed', 'Download speed (Mbps)', 'text', 10)}
            {f.kind === kinds[0] && input('upload', 'Upload speed (Mbps, optional)', 'text', 10)}
            {f.kind === kinds[0] && input('latency', 'Latency (ms, optional)', 'text', 10)}
            {input('note', 'Test conditions or notice summary', 'text', 180)}
          </div>
          <ImageInput row={f} edit={change} />
        </>
      ))}
      <h2>5. Follow-up checklist</h2>
      <ul>
        {result.tasks.map((task) => (
          <li key={task}>{task}</li>
        ))}
      </ul>
      <p>{version}</p>
      <aside className="outage-source-conflict" aria-labelledby="appeal-window-title">
        <h3 id="appeal-window-title">Appeal-window source conflict</h3>
        <p>
          TRAI’s Fourth Amendment to the 2012 complaint rules changed the Regulation 9(3) appeal
          period from 30 days to 15 days after the applicable Regulation 8 resolution limit. The
          TRAI FAQ page, last updated 24 December 2026, still displays 30 days. The amendment’s
          general commencement date is 2 December 2026, with some other provisions starting later.
          Confirm that the current rule applies to your provider and service, then check the
          provider’s current appeal instructions. This planner does not calculate a filing deadline.
        </p>
        <a
          href={sources.find((s) => s.id === 'trai-tccrr-fourth-amendment-2026').url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open the official TRAI Fourth Amendment
        </a>
        {' · '}
        <a
          href={sources.find((s) => s.id === 'trai-complaint-faq').url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open the TRAI FAQ showing the older period
        </a>
      </aside>
      <ol>
        <li>
          Contact the provider complaint centre. Request a docket, registration time and expected
          resolution. Use the TRAI grievance page to locate contacts for the correct provider and
          service area.
        </li>
        <li>
          For an unsatisfactory response or no timely resolution, check the provider’s appellate
          authority. Apply the current regulation only after checking its effective date and scope;
          the public FAQ and 2026 amendment currently conflict on the appeal period. TRAI does not
          decide individual complaints.
        </li>
        <li>
          After exhausting both provider stages, check whether a Department of Telecommunications
          public grievance through CPGRAMS applies. The Department of Telecommunications describes
          its Public Grievance Wing as a facilitator after provider-level channels are exhausted.
          Keep both stages of correspondence. No outcome is guaranteed.
        </li>
      </ol>
      <p>
        Source checks are dated snapshots. Mark any inaccessible link to flag it in your own bundle.
        Recheck stale or unavailable routes directly with the agency.
      </p>
      {sources.map((s) => {
        const broken = record.broken.includes(s.url);
        return (
          <article key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              {s.title} (external)
            </a>
            <p>
              Issuing authority: {s.issuingAuthority} · {s.jurisdiction} · {s.recordType}
              <br />
              Version: {s.version}
              <br />
              Publication date: {s.publicationDate || 'not shown'} · Effective date:{' '}
              {s.effectiveDate || 'not separately stated'} · Last verified: {s.checked}
              <br />
              {sourceState(s, today, broken)}
              <br />
              {s.context}
            </p>
            <label>
              <input
                type="checkbox"
                checked={broken}
                onChange={() =>
                  edit({
                    broken: broken
                      ? record.broken.filter((url) => url !== s.url)
                      : [...record.broken, s.url],
                  })
                }
              />{' '}
              Link unavailable · {s.title}
            </label>
          </article>
        );
      })}
      <h2>6. Review and export</h2>
      <label>
        <input
          type="checkbox"
          checked={record.includeNotes}
          onChange={(e) => edit({ includeNotes: e.target.checked })}
        />{' '}
        Include provider, locality and free-text notes. Review for identifying details first.
      </label>
      <div role="alert">
        {result.errors.map((e) => (
          <p key={e}>{e}</p>
        ))}
      </div>
      <label>
        Chronology and checklist
        <textarea
          rows={12}
          readOnly
          value={result.text || 'Complete the required times and resolve warnings above.'}
        />
      </label>
      <p>
        Printing includes {record.files.filter((f) => f.image && f.include).length} selected images.
        The text download excludes images. Keep exported copies private.
      </p>
      <label>
        <input
          type="checkbox"
          disabled={!result.text}
          checked={ready}
          onChange={(e) => approve(e.target.checked ? result.text : '')}
        />{' '}
        I reviewed this record and selected images for privacy.
      </label>
      <button
        disabled={!ready}
        onClick={() => save(result.text, 'outage-' + caseId + '.txt', 'text/plain;charset=utf-8')}
      >
        Download text
      </button>
      <button disabled={!ready} onClick={() => window.print()}>
        Print bundle or save PDF
      </button>
      {ready &&
        createPortal(
          <div className="outage-print">
            <h1>Outage record {caseId}</h1>
            <pre>{result.text}</pre>
            {record.files.map(
              (f, i) =>
                f.include &&
                f.image && (
                  <figure key={f.id}>
                    <figcaption>
                      E{i + 1} · {f.kind}
                    </figcaption>
                    <img alt={'Evidence ' + (i + 1)} src={f.image} />
                  </figure>
                ),
            )}
          </div>,
          document.body,
        )}
    </>
  );
}

export default function Planner() {
  const [cases, setCases] = useState(() => [{ ...newCase(), id: 1 }]);
  const [id, select] = useState(1);
  const serial = useRef(1);
  const record = cases.find((c) => c.id === id);
  function update(patch) {
    setCases((old) =>
      old.map((c) =>
        c.id === id ? { ...c, ...(typeof patch === 'function' ? patch(c) : patch) } : c,
      ),
    );
  }
  function add(clear = false) {
    const next = { ...newCase(), id: ++serial.current };
    setCases(clear ? [next] : [...cases, next]);
    select(next.id);
  }
  return (
    <section className="outage-planner">
      <div className="container">
        <Link to="/learn">← Learn</Link>
        <h1>Telecom outage planner</h1>
        <p>
          India · Build a private record for each provider and service. Nothing is submitted. All
          entries and previews are cleared when you leave or clear this page.
        </p>
        <label>
          Active provider record
          <select value={id} onChange={(e) => select(Number(e.target.value))}>
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                Record {c.id} · {c.provider || 'Unnamed'} · {c.service}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => add()}>Start another provider record</button>
        <button
          onClick={() => {
            if (window.confirm('Clear every provider record and preview?')) add(true);
          }}
        >
          Clear all records
        </button>
        <Worksheet key={id} record={record} update={update} caseId={id} />
      </div>
    </section>
  );
}
