import { useState, useRef } from 'react';
import { areas, citation, status, today } from './catalog';
import {
  blank,
  links,
  conditions,
  owners,
  stages,
  checks,
  evidence,
  validate,
  advice,
  summary,
} from './plan';
import { save, privateImage } from '../challanReview/files';

const points = { a: [24, 30], b: [132, 30], c: [240, 30], d: [348, 30], e: [186, 126] };
function RouteSketch({ draft }) {
  const description = links.map(([key, label]) => label + ' · ' + draft[key]).join(', ');
  return (
    <figure className="walking-sketch">
      <svg viewBox="0 0 372 152" role="img" aria-label={'Route sketch. ' + description}>
        {links.map(([key]) => {
          const [x1, y1] = points[key[0]];
          const [x2, y2] = points[key[1]];
          const unknown = draft[key] === 'Unchecked';
          const clear = draft[key] === 'Passage observed';
          const color = unknown ? '#475569' : clear ? '#066760' : '#a12516';
          return (
            <g key={key}>
              <line
                x1={x1}
                x2={x2}
                y1={y1}
                y2={y2}
                stroke={color}
                strokeWidth="5"
                strokeDasharray={unknown ? '7 5' : undefined}
              />
              <g transform={`translate(${(x1 + x2) / 2} ${(y1 + y2) / 2})`}>
                <circle r="13" fill="white" stroke={color} strokeWidth="2" />
                <text textAnchor="middle" y="6" fontSize="19" fontWeight="bold" fill={color}>
                  {unknown ? '?' : clear ? '✓' : '×'}
                </text>
              </g>
            </g>
          );
        })}
        {Object.entries(points).map(([id, [x, y]]) => (
          <g key={id}>
            <circle cx={x} cy={y} r="17" fill="#16374b" />
            <text x={x} y={y + 6} fill="white" textAnchor="middle" fontSize="17">
              {id.toUpperCase()}
            </text>
          </g>
        ))}
      </svg>
      <figcaption>Sketch only · ? unchecked · ✓ passage observed · × barrier</figcaption>
    </figure>
  );
}
function Preview() {
  const [src, show] = useState('');
  const request = useRef(0);
  async function preview(e) {
    const file = e.target.files[0];
    e.target.value = '';
    const id = ++request.current;
    show('');
    if (!file) return;
    try {
      const result = await privateImage(file);
      if (id === request.current) show(result);
    } catch {
      if (id === request.current) show('error');
    }
  }
  return (
    <details>
      <summary>Preview a redacted PNG locally</summary>
      <p>
        Use a redacted PNG up to 2 MB and 3000 pixels per side. The preview is redrawn without
        original metadata. Faces, signs and visible text remain. No upload or attachment. Clearing
        this form or leaving removes the preview.
      </p>
      <label>
        Redacted image
        <input type="file" accept="image/png" onChange={preview} />
      </label>
      {src === 'error' ? (
        <p role="alert">Unsupported or damaged PNG.</p>
      ) : (
        src && <img src={src} alt="Private evidence preview" />
      )}
      {src && <button onClick={() => show('')}>Remove preview</button>}
    </details>
  );
}

export default function Checklist({ rows, reviews, area }) {
  const pending = useRef(0);
  const [drafts, set] = useState({});
  const [review, confirm] = useState('');
  const [message, say] = useState('');
  const [reset, bump] = useState(0);
  if (!Object.hasOwn(areas, area))
    return <p>Select a supported municipality to prepare your checklist.</p>;
  const d = drafts[area] || { ...blank, area };
  const refs = rows
    .filter((r) => r.area === area)
    .map((r) => citation(r, status(r, reviews[r.id]?.state)));
  const error = validate(d);
  const text = summary(d, refs);
  const ok = !error && review === text;
  function edit(change) {
    pending.current++;
    set({ ...drafts, [area]: { ...d, ...change } });
    confirm('');
    say('');
  }
  async function restore(e) {
    const attempt = ++pending.current;
    const input = e.target;
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    try {
      if (
        !file.name.toLowerCase().endsWith('.json') ||
        file.size > 16384 ||
        !['application/json', ''].includes(file.type)
      )
        throw Error();
      const data = JSON.parse(await file.text());
      if (attempt !== pending.current || !input.isConnected) return;
      if (data) delete data.references;
      if (validate(data) || data.area !== area) throw Error();
      edit(data);
      bump((n) => n + 1);
      say('Checklist restored. Review the current sources again.');
    } catch {
      say('Cannot restore. Use a valid checklist for the selected city.');
    }
  }
  return (
    <section className="walking-plan" data-reviewed={ok}>
      <h2>Your walking route · {areas[area]}</h2>
      <p>
        Keep one draft per city in this page until you leave. Do not enter identifying numbers,
        names, addresses or payment credentials. Mark only evidence you have.
      </p>
      <h3>Sketch the route</h3>
      <p>
        Use A for the start and D for the destination. B and C are public junctions. Mark each link,
        then compare a separate path between A and D through E. Keep identifying locations out of
        the sketch.
      </p>
      <RouteSketch draft={d} />
      <ol className="walking-links">
        {links.map(([key, label]) => (
          <li key={key}>
            <label>
              {label}
              <select value={d[key]} onChange={(e) => edit({ [key]: e.target.value })}>
                {conditions.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ol>
      <fieldset>
        <legend>Alternative via E · observed along both links</legend>
        {checks.map((item) => (
          <label key={item}>
            <input
              type="checkbox"
              checked={d.checks.includes(item)}
              onChange={(e) =>
                edit({
                  checks: e.target.checked
                    ? [...d.checks, item]
                    : d.checks.filter((x) => x !== item),
                })
              }
            />
            {item}
          </label>
        ))}
      </fieldset>
      <div className="walking-filters">
        <label>
          Responsible body
          <select value={d.owner} onChange={(e) => edit({ owner: e.target.value })}>
            {owners.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Reported progress
          <select value={d.progress} onChange={(e) => edit({ progress: e.target.value })}>
            {stages.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        {Object.entries({
          observed: 'Observation date',
          reported: 'Complaint date',
          rechecked: 'Revisit date',
        }).map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              type="date"
              max={today()}
              value={d[k]}
              onChange={(e) => edit({ [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <fieldset>
        <legend>Evidence available</legend>
        {evidence.map((item) => (
          <label key={item}>
            <input
              type="checkbox"
              checked={d.items.includes(item)}
              onChange={(e) =>
                edit({
                  items: e.target.checked ? [...d.items, item] : d.items.filter((i) => i !== item),
                })
              }
            />
            {item}
          </label>
        ))}
      </fieldset>
      <Preview key={area + reset} />
      <label>
        Editable request · observations only
        <textarea
          rows={3}
          maxLength={600}
          value={d.note}
          onChange={(e) => edit({ note: e.target.value })}
        />
      </label>
      <p role="status">
        {error || advice(d).join(' ')} {message}
      </p>
      <h2>Review before saving</h2>
      {!error && (
        <pre
          onCopy={(e) => {
            if (!ok) e.preventDefault();
          }}
        >
          {text}
        </pre>
      )}
      <p>
        Downloads are readable by anyone with the file. Keep them private. Delete them when
        finished. Images are excluded.
      </p>
      <label>
        <input
          type="checkbox"
          disabled={!!error}
          checked={ok}
          onChange={(e) => confirm(e.target.checked ? text : '')}
        />
        I reviewed the details and references and removed identifying information.
      </label>
      <button disabled={!ok} onClick={() => save(text, 'walking-summary.txt', 'text/plain')}>
        Download summary
      </button>
      <button
        disabled={!ok}
        onClick={() =>
          save(
            JSON.stringify({ ...d, references: refs }),
            'walking-checklist.json',
            'application/json',
          )
        }
      >
        Save checklist
      </button>
      <label>
        Replace this draft from a saved JSON checklist
        <input type="file" key={area} accept=".json" onChange={restore} />
      </label>
      <button
        onClick={() => {
          pending.current++;
          set({});
          confirm('');
          bump((n) => n + 1);
          say('All private drafts cleared.');
        }}
      >
        Clear all drafts
      </button>
    </section>
  );
}
