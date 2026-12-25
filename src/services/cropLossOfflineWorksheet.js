import { cropLossText } from '../data/cropLossTranslations.js';
import { EVIDENCE, ROUTES, SOURCES, STAGES, newCropCase } from './agriculturalCropLossTracker.js';

// Runs in a downloaded, self-contained worksheet. It has no network dependencies.
function offlineWorksheetApp(data) {
  const root = document.getElementById('worksheet');
  let language = 'en';
  let record = structuredClone(data.empty);
  let includeNotes = false;
  const routeName = (t, r) => t[r === 'state' ? 'stateRoute' : r];
  const element = (tag, text, parent) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (parent) parent.appendChild(el);
    return el;
  };
  const download = (text, name, type) => {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = element('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
  };
  const validDay = (s) => {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = new Date(s + 'T00:00:00Z');
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s;
  };
  const validRecord = (r) => {
    if (!r || r.version !== 1 || !['', 'maharashtra', 'jharkhand', 'other'].includes(r.state)
      || !['', 'kharif', 'rabi', 'zaid', 'other'].includes(r.season) || !['hectare', 'acre'].includes(r.unit)) return false;
    const strings = ['year', 'crop', 'area', 'eventDate', 'notes'];
    if (strings.some((k) => typeof r[k] !== 'string' || r[k].length > 1000)) return false;
    if ((r.year && (!/^\d{4}$/.test(r.year) || +r.year < 1900 || +r.year > 2200))
      || (r.area && (!/^\d+(\.\d+)?$/.test(r.area) || !Number.isFinite(+r.area) || +r.area <= 0))
      || (r.eventDate && !validDay(r.eventDate)) || r.crop.length > 80
      || !(r.letter === null || (typeof r.letter === 'string' && r.letter.length <= 3000))) return false;
    const allowed = (list, values) => Array.isArray(list) && new Set(list).size === list.length && list.every((v) => values.includes(v));
    if (!allowed(r.routes, data.routes) || !allowed(r.evidence, data.evidence) || !r.notices
      || typeof r.notices !== 'object' || Array.isArray(r.notices)) return false;
    if (Object.entries(r.notices).some(([k, n]) => !data.routes.includes(k) || !n || typeof n.reference !== 'string'
      || n.reference.length > 100 || typeof n.date !== 'string' || (n.date && !validDay(n.date)))) return false;
    const context = (n) => n && data.routes.includes(n.route) && ['', 'maharashtra', 'jharkhand', 'other'].includes(n.state)
      && ['', 'kharif', 'rabi', 'zaid', 'other'].includes(n.season) && typeof n.year === 'string'
      && Object.values(data.sources).some((s) => s.id === n.sourceId);
    if (!Array.isArray(r.noticeHistory) || r.noticeHistory.length > 100 || r.noticeHistory.some((n) =>
      !context(n) || !validDay(n.date) || typeof n.reference !== 'string' || !n.reference || n.reference.length > 100)) return false;
    return Array.isArray(r.events) && r.events.length <= 100 && r.events.every((e) =>
      context(e) && data.stages.includes(e.stage) && validDay(e.date));
  };
  const source = (route) => route === 'state' ? (data.sources[record.state] || data.sources.stateHelp) : data.sources[route];
  function render() {
    root.replaceChildren();
    const t = data.text[language];
    document.documentElement.lang = language;
    element('h1', t.title, root);
    const lang = element('select', '', element('label', t.language + ' ', root));
    for (const [id, label] of Object.entries({ en: 'English', hi: 'हिन्दी', bn: 'বাংলা', ta: 'தமிழ்' })) {
      const o = element('option', label, lang); o.value = id;
    }
    lang.value = language; lang.onchange = () => { language = lang.value; render(); };
    element('p', t.draftWarning, root); element('p', t.privacy, root); element('p', t.fileWarning, root);
    const field = (key, type = 'text', choices = null) => {
      const label = element('label', t[key] + ' ', root);
      const input = element(choices ? 'select' : type === 'textarea' ? 'textarea' : 'input', '', label);
      if (choices) {
        for (const v of choices) { const o = element('option', t[v || 'unknown'], input); o.value = v; }
      } else if (type !== 'textarea') input.type = type;
      input.value = record[key] ?? (key === 'letter' ? t.letterBody : '');
      input.oninput = () => { record[key] = input.value; };
      if (key === 'state') input.onchange = () => { record[key] = input.value; render(); };
    };
    field('state', 'text', ['', 'maharashtra', 'jharkhand', 'other']);
    field('season', 'text', ['', 'kharif', 'rabi', 'zaid', 'other']);
    field('year'); field('crop'); field('area'); field('unit', 'text', ['hectare', 'acre']); field('eventDate', 'date');
    const checks = (key, options, label) => {
      const group = element('fieldset', '', root); element('legend', t[label], group);
      for (const v of options) {
        const l = element('label', '', group); const input = element('input', '', l); input.type = 'checkbox';
        input.checked = record[key].includes(v); element('span', ' ' + (key === 'routes' ? routeName(t, v) : t[v]), l);
        input.onchange = () => {
          record[key] = input.checked ? [...record[key], v] : record[key].filter((x) => x !== v);
          if (key === 'routes') render();
        };
      }
    };
    const recordVersion = (r) => {
      const n = record.notices[r];
      if (!n?.reference?.trim() || !validDay(n.date) || record.noticeHistory.length >= 100) return false;
      const entry = { route: r, reference: n.reference.trim(), date: n.date, state: record.state,
        season: record.season, year: record.year, sourceId: source(r).id };
      if (!record.noticeHistory.some((v) => Object.keys(entry).every((k) => v[k] === entry[k]))) record.noticeHistory.push(entry);
      return true;
    };
    checks('routes', data.routes, 'routes');
    for (const r of record.routes) {
      const g = element('fieldset', '', root); element('legend', routeName(t, r), g);
      for (const [key, label, type] of [['reference', 'noticeRef', 'text'], ['date', 'noticeDate', 'date']]) {
        const input = element('input', '', element('label', t[label], g)); input.type = type;
        input.value = record.notices[r]?.[key] || '';
        input.oninput = () => { record.notices[r] = { reference: '', date: '', ...record.notices[r], [key]: input.value }; };
      }
      const saveVersion = element('button', t.recordVersion, g); saveVersion.type = 'button';
      saveVersion.onclick = () => { if (recordVersion(r)) render(); else status.textContent = t.invalidEvent; };
    }
    if (record.noticeHistory.length) {
      element('h2', t.versionHistory, root);
      const history = element('ol', '', root);
      for (const n of record.noticeHistory) element('li', routeName(t, n.route) + ' · ' + n.reference + ' · ' + n.date + ' · ' + (n.year || t.unknown), history);
    }
    checks('evidence', data.evidence, 'evidence');
    field('notes', 'textarea');
    element('h2', t.timeline, root);
    const route = element('select', '', element('label', t.route + ' ', root));
    for (const r of record.routes) { const o = element('option', routeName(t, r), route); o.value = r; }
    const stage = element('select', '', element('label', t.stage + ' ', root));
    for (const s of data.stages) { const o = element('option', t[s], stage); o.value = s; }
    const date = element('input', '', element('label', t.date + ' ', root)); date.type = 'date';
    const status = element('p', '', root); status.setAttribute('role', 'status');
    const button = (label, action) => { const b = element('button', label, root); b.type = 'button'; b.onclick = action; };
    button(t.add, () => {
      if (!route.value || !validDay(date.value) || record.events.length >= 100) { status.textContent = t.invalidEvent; return; }
      recordVersion(route.value);
      record.events.push({ route: route.value, stage: stage.value, date: date.value, sourceId: source(route.value).id,
        state: record.state, season: record.season, year: record.year,
        noticeReference: record.notices[route.value]?.reference || '', noticeDate: record.notices[route.value]?.date || '' });
      render();
    });
    const list = element('ol', '', root);
    record.events.forEach((e, index) => {
      const li = element('li', e.date + ' · ' + routeName(t, e.route) + ' · ' + t[e.stage], list);
      const b = element('button', t.remove, li); b.onclick = () => { record.events.splice(index, 1); render(); };
    });
    field('letter', 'textarea');
    element('h2', t.sources, root);
    for (const r of record.routes) {
      const s = source(r); const p = element('p', routeName(t, r) + ' · ', root);
      const a = element('a', s.label, p); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      element('span', ' · ' + s.authority + ' · ' + s.edition + ' · ' + t.checked + ' ' + s.checkedOn, p);
      const age = (Date.now() - Date.parse(s.checkedOn)) / 86400000;
      if (!Number.isFinite(age) || age < 0 || age > 90) element('strong', ' · ' + t.stale, p);
      element('span', ' · ' + t[r + 'Help'] + (s.historical ? ' · ' + t.historicalSource : ''), p);
    }
    const noteLabel = element('label', '', root);
    const noteCheck = element('input', '', noteLabel); noteCheck.type = 'checkbox'; noteCheck.checked = includeNotes;
    element('span', ' ' + t.includeNotes, noteLabel); noteCheck.onchange = () => { includeNotes = noteCheck.checked; };
    const summary = () => {
      const lines = [t.title, t.draftWarning, t.state + ': ' + t[record.state || 'unknown'],
        t.season + ': ' + t[record.season || 'unknown'] + ' ' + record.year, t.crop + ': ' + record.crop,
        t.area + ': ' + record.area + ' ' + t[record.unit], t.eventDate + ': ' + record.eventDate,
        t.routes + ': ' + record.routes.map((r) => routeName(t, r) + ' · ' + t.noticeRef + ': ' + (record.notices[r]?.reference || t.unknown) + ' · ' + t.noticeDate + ': ' + (record.notices[r]?.date || t.unknown)).join(', '),
        t.evidence + ': ' + record.evidence.map((e) => t[e]).join(', '), ...(includeNotes ? [t.notes + ': ' + record.notes] : []),
        t.timeline, ...record.events.slice().sort((a, b) => a.date.localeCompare(b.date)).map((e) =>
          e.date + ' · ' + routeName(t, e.route) + ' · ' + t[e.stage] + ' · ' + e.sourceId + ' · ' + (e.noticeReference || t.unknown) + ' · ' + (e.noticeDate || t.unknown) + ' · ' + (e.year || t.unknown)),
        t.versionHistory, ...record.noticeHistory.map((n) => routeName(t, n.route) + ' · ' + n.reference + ' · ' + n.date + ' · ' + (n.year || t.unknown)),
        t.letter, record.letter ?? t.letterBody];
      if (!record.state || record.state === 'other' || !record.season || !record.year) lines.push(t.confirmContext);
      if (!record.eventDate || !record.crop.trim() || !record.area) lines.push(t.missingLoss);
      if (record.noticeHistory.some((n) => n.state !== record.state || n.season !== record.season || n.year !== record.year)
        || record.events.some((e) => e.state !== record.state || e.season !== record.season || e.year !== record.year)) lines.push(t.changedContext);
      if (record.routes.length > 1) lines.push(t.overlap);
      if (record.routes.some((r) => !record.events.some((e) => e.route === r && e.stage === 'notification'))) lines.push(t.missingNotification);
      const current = new Set();
      for (const r of record.routes) {
        const s = source(r); current.add(s.id);
        lines.push(s.label + ' · ' + s.url + ' · ' + t.checked + ' ' + s.checkedOn);
        if (s.historical) lines.push(t.historicalSource);
      }
      for (const id of new Set([...record.events, ...record.noticeHistory].map((n) => n.sourceId))) {
        const s = Object.values(data.sources).find((v) => v.id === id);
        if (s && !current.has(id)) lines.push(s.label + ' · ' + s.url + ' · ' + t.checked + ' ' + s.checkedOn);
      }
      lines.push(t.reviewBeforeShare); return lines.join('\n');
    };
    const check = () => { if (validRecord(record)) return true; status.textContent = t.invalid; return false; };
    button(t.report, () => { if (!check()) return; const p = element('pre', summary(), root); p.className = 'report'; });
    button(t.print, () => {
      if (!check()) return;
      const p = element('pre', summary(), root); p.className = 'report';
      document.body.classList.add('printing'); window.print();
    });
    button(t.export, () => { if (check()) download(summary(), 'crop-loss-summary.txt', 'text/plain;charset=utf-8'); });
    button(t.save, () => { if (check()) download(JSON.stringify(record), 'crop-loss-draft.json', 'application/json'); });
    const load = element('input', '', element('label', t.resume + ' ', root)); load.type = 'file'; load.accept = '.json,application/json';
    load.onchange = async () => {
      try {
        const file = load.files[0]; if (!file || file.size > 100000) throw new Error();
        const r = JSON.parse(await file.text());
        if (!validRecord(r)) throw new Error();
        record = r; render();
      } catch { status.textContent = t.invalid; }
    };
    button(t.erase, () => { record = structuredClone(data.empty); includeNotes = false; render(); });
  }
  window.addEventListener('afterprint', () => document.body.classList.remove('printing'));
  render();
}

export function buildOfflineCropWorksheet() {
  const data = JSON.stringify({ text: cropLossText, routes: ROUTES, stages: STAGES, evidence: EVIDENCE, sources: SOURCES, empty: newCropCase() })
    .replace(/</g, '\\u003c');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Crop loss worksheet</title><style>body{font:1rem/1.5 system-ui;max-width:50rem;margin:auto;padding:1rem}label{display:block;margin:.5rem 0}input,select,textarea,button{font:inherit;max-width:100%}textarea{display:block;width:100%}button{margin:.3rem}pre{white-space:pre-wrap;overflow-wrap:anywhere}:focus-visible{outline:3px solid currentColor}@media print{body.printing #worksheet > :not(.report){display:none}}</style></head>
<body><main id="worksheet"></main><script type="application/json" id="data">${data}</script><script>(${offlineWorksheetApp.toString()})(JSON.parse(document.getElementById('data').textContent));</script></body></html>`;
}
