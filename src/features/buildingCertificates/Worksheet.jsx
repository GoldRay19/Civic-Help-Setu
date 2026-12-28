import { useRef, useState } from 'react';
import { stages } from './catalog';
import { Original } from './Directory';
import { applicable, citation, directory } from './model';
import {
  actions, assess, checks, eventLine, evidence, findings, initialCase, origins, outcomes, readList, revise, summary,
} from './case';

function Choice({ label, keys, t, value, onChange }) {
  return <label>{t(label)}
    <select value={value} onChange={e => onChange(e.target.value)}>
      {keys.map(key => <option key={key} value={key}>{t(key)}</option>)}
    </select>
  </label>;
}

function Log({ draft, update, day, t }) {
  const [entry, setEntry] = useState({ day: '', origin: 'privateNote', outcome: 'located' });
  const [error, setError] = useState(false);
  const first = useRef(null);
  const field = key => ({
    value: entry[key], onChange: value => { setEntry({ ...entry, [key]: value }); setError(false); },
  });
  const select = (row = { day: '', origin: 'privateNote', outcome: 'located' }) => {
    setEntry(row);
    setError(false);
    first.current.focus();
  };
  function submit(e) {
    e.preventDefault();
    const events = revise(draft.events, { stage: draft.stage, ...entry }, day);
    if (!events) return setError(true);
    update({ events });
    select();
  }
  return <section aria-labelledby="bc-log">
    <h2 id="bc-log">{t('timeline')}</h2>
    <p>{t('own')}</p>
    <form onSubmit={submit} autoComplete="off">
      <div className="bc-grid">
        <label>{t('date')}<input required type="date" max={day} ref={first} value={entry.day}
          onChange={e => field('day').onChange(e.target.value)} /></label>
        <Choice label="type" keys={stages} t={t} {...field('stage')} value={entry.stage || draft.stage} />
        <Choice label="origin" keys={origins} t={t} {...field('origin')} />
        <Choice label="result" keys={outcomes} t={t} {...field('outcome')} />
      </div>
      <button type="submit">{t(entry.id ? 'save' : 'add')}</button>
      {entry.id && <button type="button" onClick={() => select()}>{t('cancel')}</button>}
      {error && <p role="alert">{t('logError')}</p>}
    </form>
    <p role="status">{draft.events.length ? t('logged') + ' · ' + draft.events.length : t('emptyLog')}</p>
    <ol>{draft.events.map((row, index) => <li key={row.id}>
      {eventLine(row, t)}
      <div>
        <button aria-label={t('edit') + ' ' + (index + 1)} onClick={() => select(row)}>{t('edit')}</button>
        <button aria-label={t('remove') + ' ' + (index + 1)} onClick={() => {
          update({ events: draft.events.filter(e => e.id !== row.id) });
          select();
        }}>{t('remove')}</button>
      </div>
    </li>)}</ol>
  </section>;
}

function Inventory({ ready, update, t }) {
  const [message, setMessage] = useState('');
  async function read(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setMessage('saving');
    try {
      const keys = await readList(file);
      update({ ready: [...new Set([...ready, ...keys])] });
      setMessage('imported');
    } catch { setMessage('badFile'); }
  }
  return <section aria-labelledby="bc-inventory">
    <h2 id="bc-inventory">{t('inventory')}</h2>
    <p>{t('available')}</p>
    <div className="bc-grid">
      {evidence.map(key => <label key={key}>
        <input type="checkbox" checked={ready.includes(key)} disabled={message === 'saving'}
          onChange={e => update({ ready: e.target.checked ? [...ready, key] : ready.filter(k => k !== key) })} /> {t(key)}
      </label>)}
    </div>
    <details>
      <summary>{t('import')}</summary>
      <p id="bc-format">{t('format')}</p>
      <ul>{evidence.map(key => <li key={key}><code>{key}</code> — {t(key)}</li>)}</ul>
      <input type="file" accept=".txt,text/plain" aria-label={t('import')} aria-describedby="bc-format"
        onChange={read} disabled={message === 'saving'} />
      <p role="status">{message && t(message)}</p>
    </details>
  </section>;
}

function download(text) {
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  anchor.download = 'building-record-checklist.txt';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
}

export default function Worksheet({ city, reviews, day, t, clear, status }) {
  const [draft, setDraft] = useState(initialCase);
  const [consent, setConsent] = useState('');
  const { records } = directory;
  const result = assess(draft, records, reviews, city, day);
  const channels = applicable(records, city).filter(r => r.kind === 'municipal' && r.types.includes('records'));
  const answers = draft.checks[draft.stage] || {};
  const text = [status && t(status), summary(draft, city, records, reviews, day, t)].filter(Boolean).join('\n');
  const allowed = consent === text;
  function update(patch) {
    setConsent('');
    setDraft(old => ({ ...old, ...patch }));
  }
  return <>
    <section aria-labelledby="bc-check">
      <h2 id="bc-check">{t('worksheet')}</h2>
      <p>{t('privacy')}</p>
      <button onClick={clear}>{t('clear')}</button>
      <Choice label="select" keys={stages} t={t} value={draft.stage} onChange={stage => update({ stage, action: '' })} />
      <h3>{t('route')}</h3>
      <div role="status">
        {result.missing && <p>{t('gap')}</p>}
        {result.routes.map(row => <p key={row.id}>
          <Original row={row} /> · {citation(row, reviews[row.id], day, t).meta}
        </p>)}
        {result.uncertain && <strong>{t('confirmOffice')}</strong>}
      </div>
      <h3>{t('compare')}</h3>
      <p>{t('own')}</p>
      <div className="bc-grid">{checks.map(key =>
        <Choice key={key} label={key} keys={findings} t={t} value={answers[key] || 'unknownField'}
          onChange={value => update({
            checks: { ...draft.checks, [draft.stage]: { ...answers, [key]: value } },
          })} />)}
      </div>
      <p role="status">{t('unknownField')} · {result.gaps.length} / {checks.length} {result.issue && t('scopeWarning')}</p>
    </section>
    <Inventory ready={draft.ready} {...{ update, t }} />
    <Log {...{ draft, update, day, t }} />
    <section>
      <label>{t('next')}
        <select value={draft.action} onChange={e => update({ action: e.target.value })}>
          <option value="">{t('suggest')} · {t(result.suggestion)}</option>
          {actions.map(key => <option key={key} value={key}>{t(key)}</option>)}
        </select>
      </label>
      {channels.map(row => {
        const info = citation(row, reviews[row.id], day, t);
        return <p key={row.id}>{t('records')} · <Original row={row} /><br />{info.meta}<br />{info.status}</p>;
      })}
    </section>
    <section className="bc-export">
      <h2>{t('review')}</h2>
      <pre className={allowed ? 'bc-reviewed' : ''}>{text}</pre>
      <label><input type="checkbox" checked={allowed} onChange={e => setConsent(e.target.checked ? text : '')} /> {t('consent')}</label>
      <button disabled={!allowed} onClick={() => window.print()}>{t('print')}</button>
      <button disabled={!allowed} onClick={() => download(text)}>{t('download')}</button>
    </section>
  </>;
}
