import { useState, useRef, useEffect } from 'react';
import { areas, citation, status } from './catalog';
import {
  sites,
  impacts,
  validWard,
  keyFor,
  localTime,
  events,
  categories,
  evidence,
  defaultNote,
  cleanNote,
  entry,
  validate,
  recover,
  followUp,
  summary,
} from './history';
import { privateImage, save } from '../vectorControl/files';

function Choice({ label, options, value, change }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}
export default function Timeline({ rows, reviews, area, place }) {
  const [site, select] = useState(sites[0]);
  const [logs, setLogs] = useState({});
  const [message, say] = useState('');
  const [ward, setWard] = useState('');
  const [filter, search] = useState('');
  const [minute, tick] = useState(Date.now);
  const pending = useRef(0);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const key = keyFor({ area, ward, site });
  const mapped = Object.values(logs)
    .filter(
      (d) =>
        d.entries.length &&
        (!area || area === d.area) &&
        [
          d.ward,
          d.site,
          areas[d.area],
          ...d.entries.flatMap((e) => [e.category, e.impact, e.kind]),
          followUp(d.entries).state,
        ]
          .join(' ')
          .toLowerCase()
          .includes(filter.trim().toLowerCase()),
    )
    .sort((a, b) => keyFor(a).localeCompare(keyFor(b), 'en', { numeric: true }));

  const wardLogs = mapped.filter((d) => d.area === area && d.ward === ward);
  const [generation, renew] = useState(0);
  function clear() {
    renew((n) => n + 1);
    pending.current++;
    setWard('');
    search('');
    setLogs({});
    say('All in-memory sites cleared. Delete any saved files separately.');
  }
  async function restore(file) {
    const token = ++pending.current;
    try {
      if (
        !file ||
        file.size > 64000 ||
        file.type !== 'application/json' ||
        !file.name.toLowerCase().endsWith('.json')
      )
        throw Error();
      const record = recover(JSON.parse(await file.text()));
      if (token !== pending.current) return;
      const id = keyFor(record);
      if (logs[id]) {
        say('Site already in this session. Clear it before restoring a different copy.');
        return;
      }
      setLogs((old) => ({ ...old, [id]: record }));
      renew((n) => n + 1);
      place(record.area);
      setWard(record.ward);
      select(record.site);
      say('Site restored. Check the references and review before saving again.');
    } catch {
      say('Cannot restore this file. Use a valid site JSON draft up to 64 KB.');
    }
  }
  return (
    <section className="lamp-log" aria-label="Private ward map">
      <h2>Private ward map</h2>
      <p>
        Enter a public ward code. This private compass grid is a sketch, not a geographic map. Use
        one light or stretch per cell. Reuse its cell for follow-up. No names, phone numbers,
        addresses or case numbers. Entries stay in this page until cleared, reloaded or you change
        accounts. Saved files are readable by anyone with access to your device.
      </p>
      {areas[area] ? (
        <div className="lamp-controls">
          <label>
            Ward code (up to 8 letters, numbers or hyphens)
            <input
              maxLength={8}
              value={ward}
              onChange={(e) => {
                setWard(e.target.value.toUpperCase());
                say('');
              }}
            />
          </label>
          {ward && !validWard(ward) && (
            <p role="alert">
              Use a ward code only. Start with a letter or digit and avoid long numbers.
            </p>
          )}
          {validWard(ward) && (
            <p role="status">
              Ward {ward} · {wardLogs.length} matching cells ·{' '}
              {wardLogs.filter((d) => followUp(d.entries).state === 'Repeat outage').length} repeat
              outages ·{' '}
              {wardLogs.filter((d) => d.entries.some((e) => e.impact !== 'Not recorded')).length}{' '}
              with access concerns
            </p>
          )}
          {validWard(ward) && (
            <div className="lamp-grid" role="group" aria-label="Ward cells, north at top">
              {sites.map((cell) => {
                const log = logs[keyFor({ area, ward, site: cell })];
                const result = followUp(log?.entries || []);
                return (
                  <button key={cell} aria-pressed={site === cell} onClick={() => select(cell)}>
                    {cell}
                    <br />
                    {log?.entries.length ? result.state : 'Empty'}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <p>Choose a supported municipality above or restore a saved site to start.</p>
      )}
      {Object.keys(logs).length > 0 && (
        <nav aria-label="Recorded sites">
          <label>
            Find by ward, cell, category, access concern or status
            <input type="search" value={filter} onChange={(e) => search(e.target.value)} />
          </label>
          <button onClick={() => search('')}>Clear site search</button>
          <p role="status">
            {mapped.length} recorded cells in selected municipality · ward and cell order
          </p>
          {mapped.map((d) => (
            <button
              key={keyFor(d)}
              aria-pressed={key === keyFor(d)}
              onClick={() => {
                place(d.area);
                setWard(d.ward);
                select(d.site);
                say('');
              }}
            >
              {areas[d.area].split(' · ')[0]} · Ward {d.ward} · {d.site} ·{' '}
              {followUp(d.entries).state}
            </button>
          ))}
        </nav>
      )}
      {areas[area] && validWard(ward) && (
        <Site
          key={key + ':' + generation}
          now={minute}
          draft={logs[key] || { area, ward, site, entries: [], note: defaultNote }}
          update={(updated) => {
            pending.current++;
            setLogs((prev) => ({ ...prev, [key]: updated }));
            say('');
          }}
          rows={rows.filter((row) => row.area === area)}
          reviews={reviews}
        />
      )}
      <div className="lamp-controls">
        <label>
          Restore one saved site
          <input
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              restore(e.target.files[0]);
              e.target.value = '';
            }}
          />
        </label>
        <button
          disabled={!areas[area]}
          onClick={() => {
            renew((n) => n + 1);
            pending.current++;
            setLogs((old) => {
              const copy = { ...old };
              delete copy[key];
              return copy;
            });
            say('Selected site cleared.');
          }}
        >
          Clear selected site
        </button>
        <button onClick={clear}>Clear all sites</button>
        <p role="status">{message}</p>
      </div>
    </section>
  );
}
function Site({ draft, update, rows, reviews, now }) {
  const [form, change] = useState(entry);
  const [editing, edit] = useState(-1);
  const [notice, say] = useState('');
  const [review, confirm] = useState(false);
  const [image, preview] = useState('');
  const dateInput = useRef(null);
  const previewId = useRef(0);
  const { entries, note } = draft;
  const references = rows.map((row) => citation(row, status(row, reviews[row.id]?.state)));
  const source = rows.find((r) => r.id === 'mh-source');
  const target = !!source && status(source, reviews[source.id]?.state) === 'Source checked';
  const result = followUp(entries, target, now);
  const { days, advice, clock, state } = result;
  const text = summary(draft, references, result);
  const safe = cleanNote(note);
  const ok = review === text && safe && entries.length > 0 && editing === -1;
  const route = rows.find(
    (r) =>
      r.topic === (entries.some((e) => e.kind === 'Complaint lodged') ? 'Follow-up' : 'Report'),
  );
  function reset() {
    edit(-1);
    change(entry());
    confirm(false);
  }
  function commit() {
    try {
      const updated = validate([...entries.filter((_, i) => i !== editing), form]);
      update({ ...draft, entries: updated });
      say(editing === -1 ? 'Event recorded privately.' : 'Event corrected.');
      reset();
    } catch (error) {
      say(error.message);
    }
  }
  function field(name, value) {
    change({ ...form, [name]: value });
    say('');
    confirm(false);
  }
  return (
    <div className="lamp-plan" data-reviewed={ok}>
      <h3>
        {areas[draft.area]} · Ward {draft.ward} · {draft.site}
      </h3>
      <p role="status">
        {state} · {days} outage observation {days === 1 ? 'day' : 'days'} · {advice} {clock}
      </p>
      {route && reviews[route.id]?.state !== 'retired' && (
        <p>
          <a href={route.url} target="_blank" rel="noopener noreferrer">
            {route.title} (external municipal site)
          </a>{' '}
          · {status(route, reviews[route.id]?.state)}
        </p>
      )}
      <div className="lamp-controls">
        <fieldset>
          <legend>{editing < 0 ? 'Record an event' : 'Correct an event'}</legend>
          <div className="lamp-filters">
            <label>
              Event time (IST)
              <input
                ref={dateInput}
                type="datetime-local"
                max={localTime()}
                value={form.date}
                onChange={(e) => field('date', e.target.value)}
              />
            </label>
            <Choice
              label="Issue category"
              options={categories}
              value={form.category}
              change={(v) => field('category', v)}
            />
            <Choice
              label="Event"
              options={events}
              value={form.kind}
              change={(v) => field('kind', v)}
            />
            <Choice
              label="Access concern"
              options={impacts}
              value={form.impact}
              change={(v) => field('impact', v)}
            />
            <Choice
              label="Evidence held privately"
              options={evidence}
              value={form.proof}
              change={(v) => field('proof', v)}
            />
          </div>
          <p>
            For a complaint, use the receipt time. For an official repair record, use the repair
            time shown on the record and the same issue category. If the time is missing, choose
            Repair reported. This tool cannot authenticate documents.
          </p>
          <button onClick={commit}>{editing < 0 ? 'Add event' : 'Save correction'}</button>
          {editing >= 0 && <button onClick={reset}>Cancel correction</button>}
          <p role="status">{notice}</p>
        </fieldset>
        <h3>Timeline · your observations only</h3>
        {!entries.length ? (
          <p>No events yet. Record a separate date each time the issue returns.</p>
        ) : (
          <ol>
            {entries.map((item, i) => (
              <li key={[item.date, item.kind, item.category].join('-')}>
                <strong>
                  {item.date} · {item.kind}
                </strong>
                <br />
                {item.category} · {item.impact} · {item.proof}
                <br />
                <button
                  aria-label={'Edit event ' + (i + 1)}
                  onClick={() => {
                    edit(i);
                    change(item);
                    confirm(false);
                    say('');
                    dateInput.current.focus();
                  }}
                >
                  Edit
                </button>
                <button
                  aria-label={'Remove event ' + (i + 1)}
                  onClick={() => {
                    update({ ...draft, entries: entries.filter((_, j) => j !== i) });
                    reset();
                    say('Event removed.');
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ol>
        )}
        <details>
          <summary>Check a redacted image locally</summary>
          <p>
            Use a PNG under 2 MB, at most 3000 pixels per side. Redrawing removes file metadata but
            visible faces, signs and text remain. Use only a cropped, redacted image. It stays in
            memory until removed or you leave this site entry. No image is uploaded or exported.
          </p>
          <label>
            Preview PNG
            <input
              type="file"
              accept="image/png"
              onChange={async (e) => {
                const file = e.target.files[0];
                e.target.value = '';
                const id = ++previewId.current;
                preview('');
                try {
                  const png = await privateImage(file);
                  if (previewId.current !== id) return;
                  preview(png);
                  say('Local preview ready.');
                } catch {
                  say('Unsupported or damaged PNG.');
                }
              }}
            />
          </label>
          {image && (
            <div>
              <img src={image} alt="Private redacted preview" />
              <button onClick={() => preview('')}>Remove preview</button>
            </div>
          )}
        </details>
        <label>
          Edit follow-up request
          <textarea
            rows={3}
            maxLength={800}
            value={note}
            onChange={(e) => {
              update({ ...draft, note: e.target.value });
              confirm(false);
            }}
          />
        </label>
        {!safe && <p role="alert">Remove personal details or credentials before saving.</p>}
      </div>
      {entries.length > 0 && safe && (
        <>
          <pre
            onCopy={(e) => {
              if (!ok) e.preventDefault();
            }}
          >
            {text}
          </pre>
          <label>
            <input
              type="checkbox"
              checked={ok}
              disabled={editing !== -1}
              onChange={(e) => confirm(e.target.checked ? text : false)}
            />
            I reviewed this site summary and can safely save it.
          </label>
          <button
            disabled={!ok}
            onClick={() => save(text, 'streetlight-summary.txt', 'text/plain')}
          >
            Download summary
          </button>
          <button
            disabled={!ok}
            onClick={() =>
              save(
                JSON.stringify({ ...draft, version: 1, references }),
                'streetlight-draft.json',
                'application/json',
              )
            }
          >
            Save site draft
          </button>
        </>
      )}
    </div>
  );
}
