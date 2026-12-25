import { useState, useRef } from 'react';
import { areas, citation, status, today } from './catalog';
import { blank, fields, dates, evidence, validate, advice, summary, labels } from './plan';
import { save, privateImage } from '../challanReview/files';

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
    return <p>Select a supported state to prepare your checklist.</p>;
  const d = drafts[area] || { ...blank, area };
  const local = rows
    .filter((r) => r.area === area)
    .map((row) => ({ ...row, review: status(row, reviews[row.id]?.state) }));
  const refs = local.map((row) => citation(row, row.review));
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
      say('Cannot restore. Use a valid checklist for the selected state.');
    }
  }
  return (
    <section className="meal-plan" data-reviewed={ok}>
      <h2>Prepare a private checklist · {areas[area]}</h2>
      <nav aria-label="School and state resources">
        {local
          .filter((row) => ['School', 'Report'].includes(row.topic) && row.review !== 'Retired')
          .map((row) => (
            <p key={row.id}>
              <a target="_blank" rel="noopener noreferrer" href={row.url}>
                {row.topic === 'School'
                  ? 'Read the national guidance'
                  : 'Open the state grievance channel'}{' '}
                · {row.authority} (external)
              </a>{' '}
              · {row.review}
            </p>
          ))}
      </nav>
      <p>
        Keep one private draft per state until you leave. Save a separate file for each day. Do not
        select images of children or identifiable people. Choose only what you observed or can
        check.
      </p>
      <p className="meal-help">
        Choose Unknown if you did not observe the meal session. Only select No meal observed if you
        were present for the service period. Compare one corresponding menu item at a time.
      </p>
      {Object.entries({
        'Meal availability': ['observed', 'school', 'issue', 'day', 'date'],
        'Posted menu and meal': ['menuSource', 'menuDate', 'expected', 'served', 'change'],
        'Hygiene observations': ['washing', 'storage', 'utensils'],
        'Follow-up and editable request': ['contact', 'raised', 'response', 'reply', 'request'],
      }).map(([title, keys]) => (
        <fieldset key={title}>
          <legend>{title}</legend>
          <div className="meal-filters">
            {keys.map((k) => (
              <label key={k}>
                {labels[k]}
                {fields[k] ? (
                  <select value={d[k]} onChange={(e) => edit({ [k]: e.target.value })}>
                    {fields[k].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="date"
                    value={d[k]}
                    max={dates[k] ? today() : undefined}
                    onChange={(e) => edit({ [k]: e.target.value })}
                  />
                )}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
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
      <p role="status">
        {error || advice(d).join(' ')} {message}
      </p>
      <h2>Review your report before saving</h2>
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
      <button disabled={!ok} onClick={() => save(text, 'meal-summary.txt', 'text/plain')}>
        Download summary
      </button>
      <button
        disabled={!ok}
        onClick={() =>
          save(
            JSON.stringify({ ...d, references: refs }),
            'meal-checklist.json',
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
