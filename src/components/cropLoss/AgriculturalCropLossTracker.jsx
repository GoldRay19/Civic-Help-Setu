import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cropLossText } from '../../data/cropLossTranslations.js';
import {
  ROUTES, STAGES, EVIDENCE, addCropEvent, clearCropCase, cropReport, newCropCase,
  readCropCase, recordNoticeVersion, routeText, routeWarnings, saveCropCase, sourceFor, sourceReviewDue, validateCropCase,
} from '../../services/agriculturalCropLossTracker.js';
import { buildOfflineCropWorksheet } from '../../services/cropLossOfflineWorksheet.js';
import { localToday } from '../../services/recordWorkspaceService.js';
import './cropLoss.css';

function deviceStorage() {
  try { return window.localStorage; } catch { return null; }
}

export default function AgriculturalCropLossTracker({ today = localToday() }) {
  const [language, setLanguage] = useState('en');
  const [record, setRecord] = useState(newCropCase);
  const [event, setEvent] = useState({ route: '', stage: 'notification', date: '' });
  const [message, setMessage] = useState('');
  const [includeNotes, setIncludeNotes] = useState(false);
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine);
  const t = cropLossText[language];
  const errors = validateCropCase(record);
  const valid = Object.keys(errors).length === 0;
  const report = cropReport(record, t, today, includeNotes);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const change = (field, value) => { setRecord((r) => ({ ...r, [field]: value })); setMessage(''); };
  const toggle = (field, value) => change(field, record[field].includes(value) ? record[field].filter((v) => v !== value) : [...record[field], value]);
  const select = (field, values, optional = false) => (
    <label className="crop-field">{t[field]}
      <select value={record[field]} onChange={(e) => change(field, e.target.value)} aria-invalid={Boolean(errors[field])}>
        {optional && <option value="">{t.unknown}</option>}
        {values.map((v) => <option key={v} value={v}>{t[v]}</option>)}
      </select>
    </label>
  );
  const input = (field, type = 'text', maxLength = 80) => (
    <label className="crop-field">{t[field]}
      <input type={type} value={record[field]} maxLength={maxLength} onChange={(e) => change(field, e.target.value)}
        aria-invalid={Boolean(errors[field])} inputMode={field === 'area' || field === 'year' ? 'decimal' : undefined} />
    </label>
  );
  const add = () => {
    const next = addCropEvent(record, { ...event, route: event.route || (record.routes.length === 1 ? record.routes[0] : '') });
    if (!next) { setMessage(t.invalidEvent); return; }
    setRecord(next); setEvent({ route: '', stage: 'notification', date: '' }); setMessage('');
  };
  const erase = () => {
    const removed = clearCropCase(deviceStorage());
    setRecord(newCropCase()); setIncludeNotes(false); setEvent({ route: '', stage: 'notification', date: '' });
    setMessage(removed ? t.erased : t.failed);
  };
  const downloadWorksheet = () => {
    const url = URL.createObjectURL(new Blob([buildOfflineCropWorksheet()], { type: 'text/html;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'crop-loss-offline-worksheet.html'; a.click(); URL.revokeObjectURL(url);
  };
  const download = () => {
    if (!valid) { setMessage(t.invalid); return; }
    const url = URL.createObjectURL(new Blob([report], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'crop-loss-summary.txt'; a.click(); URL.revokeObjectURL(url);
  };
  return (
    <main className="section crop-tracker" lang={language}>
      <div className="container">
        <p className="crop-controls"><Link to="/learn/workspaces">{t.back}</Link></p>
        <h1>{t.title}</h1>
        <label className="crop-field crop-controls">{t.language}
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="en">English</option><option value="hi">हिन्दी</option><option value="bn">বাংলা</option><option value="ta">தமிழ்</option>
          </select>
        </label>
        <p>{t.intro}</p>
        <p><strong>{t.draftWarning}</strong></p>
        <p>{t.privacy}</p>
        <p>{t.fileWarning}</p>
        <p role="status">{offline ? t.offline : t.online}</p>
        <p className="crop-controls"><button type="button" className="btn btn-outline" onClick={downloadWorksheet}>{t.offlineWorksheet}</button> {t.offlineHelp}</p>
        <div className="crop-controls">
          <fieldset><legend>{t.report}</legend>
            <div className="crop-grid">
              {select('state', ['maharashtra', 'jharkhand', 'other'], true)}
              {select('season', ['kharif', 'rabi', 'zaid', 'other'], true)}
              {input('year', 'text', 4)}{input('crop')}{input('area')}{select('unit', ['hectare', 'acre'])}{input('eventDate', 'date')}
            </div>
          </fieldset>
          <fieldset><legend>{t.routes}</legend>
            {ROUTES.map((r) => <label key={r} className="crop-check">
              <input type="checkbox" checked={record.routes.includes(r)} onChange={() => toggle('routes', r)} /> {routeText(t, r)}
            </label>)}
          </fieldset>
          {record.routes.map((r) => <fieldset key={r}><legend>{routeText(t, r)} · {t.notice}</legend>
            <div className="crop-grid">
              <label className="crop-field">{t.noticeRef}<input maxLength={100} value={record.notices[r]?.reference || ''}
                onChange={(e) => change('notices', { ...record.notices, [r]: { date: record.notices[r]?.date || '', reference: e.target.value } })} /></label>
              <label className="crop-field">{t.noticeDate}<input type="date" value={record.notices[r]?.date || ''}
                onChange={(e) => change('notices', { ...record.notices, [r]: { reference: record.notices[r]?.reference || '', date: e.target.value } })} /></label>
            </div>
            <button type="button" className="btn btn-outline" onClick={() => {
              const next = recordNoticeVersion(record, r);
              if (next) { setRecord(next); setMessage(t.versionSaved); } else setMessage(t.invalidEvent);
            }}>{t.recordVersion}</button>
          </fieldset>)}
          {record.noticeHistory.length > 0 && <section><h2>{t.versionHistory}</h2><ol>
            {record.noticeHistory.map((n, i) => <li key={i}>{routeText(t, n.route)} · {n.reference} · {n.date} · {t[n.state || 'unknown']} · {t[n.season || 'unknown']} {n.year}</li>)}
          </ol></section>}
          <fieldset><legend>{t.evidence}</legend>
            {EVIDENCE.map((e) => <label key={e} className="crop-check">
              <input type="checkbox" checked={record.evidence.includes(e)} onChange={() => toggle('evidence', e)} /> {t[e]}
            </label>)}
            <label className="crop-field">{t.notes}
              <textarea maxLength={1000} value={record.notes} onChange={(e) => change('notes', e.target.value)} />
            </label>
          </fieldset>
          <fieldset><legend>{t.timeline}</legend>
            <div className="crop-grid">
              <label className="crop-field">{t.route}
                <select value={record.routes.includes(event.route) ? event.route : ''} onChange={(e) => setEvent({ ...event, route: e.target.value })}>
                  <option value="">{t.select}</option>
                  {record.routes.map((r) => <option key={r} value={r}>{routeText(t, r)}</option>)}
                </select>
              </label>
              <label className="crop-field">{t.stage}
                <select value={event.stage} onChange={(e) => setEvent({ ...event, stage: e.target.value })}>
                  {STAGES.map((s) => <option key={s} value={s}>{t[s]}</option>)}
                </select>
              </label>
              <label className="crop-field">{t.date}<input type="date" value={event.date} onChange={(e) => setEvent({ ...event, date: e.target.value })} /></label>
            </div>
            <button type="button" className="btn btn-outline" onClick={add}>{t.add}</button>
            {!record.events.length && <p>{t.empty}</p>}
            <ol>{record.events.map((e, i) => <li key={i}>
              <time dateTime={e.date}>{e.date}</time> · {routeText(t, e.route)} · {t[e.stage]}
              {' '}<button type="button" className="btn btn-outline" aria-label={t.deleteEvent + ' ' + e.date} onClick={() => change('events', record.events.filter((_, n) => n !== i))}>{t.remove}</button>
            </li>)}</ol>
          </fieldset>
          <section aria-labelledby="crop-checks"><h2 id="crop-checks">{t.checks}</h2>
            <ul>{routeWarnings(record).map((w) => <li key={w}>{t[w]}</li>)}</ul>
          </section>
          <section aria-labelledby="crop-sources"><h2 id="crop-sources">{t.sources}</h2>
            {record.routes.map((r) => {
              const s = sourceFor(r, record.state);
              return <p key={r}><strong>{routeText(t, r)}</strong> · <a href={s.url} rel="noopener noreferrer" target="_blank">{s.label}</a>
                {' '}· {s.authority} · {t.sourceVersion}: {s.edition} · {t.checked}: {s.checkedOn}
                {r === 'state' && !['maharashtra', 'jharkhand'].includes(record.state) && <span> · {t.sourceUnknown}</span>}
                {sourceReviewDue(s, today) && <strong> · {t.stale}</strong>}
                {s.historical && <strong> · {t.historicalSource}</strong>}
                <br />{t[r + 'Help']}
              </p>;
            })}
          </section>
          <section><h2>{t.letter}</h2><p>{t.addNote}</p>
            <label className="crop-field">{t.letter}
              <textarea maxLength={3000} value={record.letter ?? t.letterBody} onChange={(e) => change('letter', e.target.value)} />
            </label>
          </section>
          {!valid && <p role="alert">{t.invalid}</p>}
          <label className="crop-check"><input type="checkbox" checked={includeNotes} onChange={(e) => setIncludeNotes(e.target.checked)} /> {t.includeNotes}</label>
          <div className="crop-actions">
            <button type="button" className="btn btn-outline" onClick={() => setMessage(valid && saveCropCase(deviceStorage(), record) ? t.saved : valid ? t.failed : t.invalid)}>{t.save}</button>
            <button type="button" className="btn btn-outline" onClick={() => {
              const saved = readCropCase(deviceStorage());
              if (saved) { setRecord(saved); setEvent({ route: '', stage: 'notification', date: '' }); }
              setMessage(saved ? t.loaded : t.noneSaved);
            }}>{t.resume}</button>
            <button type="button" className="btn btn-outline" onClick={erase}>{t.erase}</button>
            <button type="button" className="btn btn-primary" onClick={download}>{t.export}</button>
            <button type="button" className="btn btn-outline" onClick={() => valid ? window.print() : setMessage(t.invalid)}>{t.print}</button>
          </div>
          <p role="status" aria-live="polite">{message}</p>
        </div>
        <section className="crop-print-report" aria-labelledby="crop-report"><h2 id="crop-report">{t.report}</h2>
          <pre>{report}</pre>
        </section>
      </div>
    </main>
  );
}
