import { useMemo, useState } from 'react';
import { BarChart3, ClipboardList, Download, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import './MandiMarketRateWorkspace.css';

const SOURCES = [
  { label: 'AGMARKNET', url: 'https://agmarknet.gov.in/' },
  { label: 'e-NAM Agmarknet dashboard', url: 'https://enam.gov.in/dashboard/agmarknet' },
  { label: 'Open Government Data catalogue', url: 'https://data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi' }
];
const EMPTY = { state: '', district: '', market: '', commodity: '', variety: '', unit: '', minimum: '', modal: '', maximum: '', arrivals: '', observationDate: '', retrievedDate: '', source: SOURCES[0].url, sourceTitle: '' };
const safeNumber = (value) => value.trim() === '' ? null : Number(value);
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

function freshness(record) {
  if (!validDate(record.observationDate) || !validDate(record.retrievedDate)) return { label: 'Unverified', tone: 'neutral', detail: 'Both the market observation date and the portal retrieval date are required.' };
  const age = Math.floor((Date.now() - new Date(record.observationDate + 'T00:00:00').getTime()) / 86400000);
  if (age < 0) return { label: 'Date needs review', tone: 'warning', detail: 'The market observation date is in the future.' };
  if (age > 7) return { label: 'Possibly stale', tone: 'warning', detail: 'The observation is more than seven days old. Re-check the official portal before relying on it.' };
  return { label: 'Recently observed', tone: 'success', detail: 'Recent observation date recorded; this is not an endorsement or guarantee of the price.' };
}

function exportCsv(record) {
  const rows = [['Field', 'Recorded value'], ...Object.entries(record)];
  return rows.map((row) => row.map((cell) => {
    let value = String(cell ?? '');
    if (/^[=+@\\-]/.test(value)) value = "'" + value;
    return '"' + value.replace(/"/g, '""') + '"';
  }).join(',')).join('\r\n');
}

export default function MandiMarketRateWorkspace({ guide }) {
  const [record, setRecord] = useState(EMPTY);
  const [saved, setSaved] = useState([]);
  const [message, setMessage] = useState('');
  const [showCompare, setShowCompare] = useState(false);
  const [query, setQuery] = useState('');
  const [unitFilter, setUnitFilter] = useState('all');
  const freshnessState = useMemo(() => freshness(record), [record.observationDate, record.retrievedDate]);
  const priceValues = ['minimum', 'modal', 'maximum'].map((key) => safeNumber(record[key]));
  const priceError = priceValues.some((v) => v !== null && (!Number.isFinite(v) || v < 0)) ||
    (priceValues.every((v) => v !== null) && !(priceValues[0] <= priceValues[1] && priceValues[1] <= priceValues[2]));
  const visibleRecords = saved.filter((item) => {
    const haystack = [item.state, item.district, item.market, item.commodity, item.variety].join(' ').toLowerCase();
    return haystack.includes(query.trim().toLowerCase()) && (unitFilter === 'all' || item.unit === unitFilter);
  });
  const set = (key, value) => setRecord((current) => ({ ...current, [key]: value }));
  const canSave = ['state', 'district', 'market', 'commodity', 'unit', 'observationDate', 'retrievedDate', 'source'].every((key) => String(record[key]).trim()) && validDate(record.observationDate) && validDate(record.retrievedDate) && !priceError && priceValues.some((v) => v !== null) && /^https:\/\//i.test(record.source);

  function addRecord(event) {
    event.preventDefault();
    if (!canSave) {
      setMessage('Complete the required market details, enter valid dates and provide a valid non-negative price range before saving.');
      return;
    }
    setSaved((current) => [{ ...record, id: globalThis.crypto?.randomUUID?.() || String(Date.now()) }, ...current]);
    setMessage('Record added to this page session. It has not been sent to AGMARKNET or any authority.');
    setShowCompare(true);
  }
  function download() {
    const blob = new Blob([exportCsv(record)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'mandi-source-record.csv';
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage('CSV downloaded. Review it before sharing; the file is a user-created note, not an official extract.');
  }

  return <main className="mmw-page" aria-labelledby="mmw-title">
    <header className="mmw-hero">
      <span className="mmw-eyebrow"><BarChart3 size={16} aria-hidden="true" /> Market data transparency workspace</span>
      <h1 id="mmw-title">{guide.title}</h1>
      <p>{guide.summary}</p>
      <p className="mmw-notice"><ShieldCheck size={17} aria-hidden="true" /> {guide.focus}</p>
    </header>
    <section className="mmw-source-panel" aria-labelledby="mmw-source-title">
      <div><h2 id="mmw-source-title">Start with an official source</h2><p>These links open the source portal. This workspace does not scrape or invent live prices.</p></div>
      <div className="mmw-source-links">{SOURCES.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.label} <ExternalLink size={13} aria-hidden="true" /></a>)}</div>
    </section>
    <section className="mmw-section" aria-labelledby="mmw-record-title">
      <div className="mmw-section-heading"><div><span className="mmw-kicker">01 / Record provenance</span><h2 id="mmw-record-title">Build a comparable market record</h2></div><span className={`mmw-status mmw-status--${freshnessState.tone}`}>{freshnessState.label}</span></div>
      <p className="mmw-muted">Enter only values visible on the official source page. Required fields are marked with an asterisk.</p>
      <form onSubmit={addRecord}>
        <div className="mmw-grid">
          {[
            ['state','State / Union Territory',true],['district','District',true],['market','APMC / market',true],['commodity','Commodity',true],['variety','Variety (if listed)',false],['unit','Published unit',true]
          ].map(([key,label,required]) => <label key={key}>{label}{required ? ' *' : ''}<input value={record[key]} required={required} maxLength={100} onChange={(e) => set(key,e.target.value)} /></label>)}
          <label>Source portal *<select value={record.source} onChange={(e) => set('source',e.target.value)}>{SOURCES.map((s) => <option value={s.url} key={s.url}>{s.label}</option>)}</select></label>
          <label>Source page / dataset title<input value={record.sourceTitle} maxLength={160} onChange={(e) => set('sourceTitle',e.target.value)} /></label>
          <label>Market observation date *<input type="date" value={record.observationDate} required onChange={(e) => set('observationDate',e.target.value)} /></label>
          <label>Portal retrieval date *<input type="date" value={record.retrievedDate} required onChange={(e) => set('retrievedDate',e.target.value)} /></label>
        </div>
        <div className="mmw-price-block"><h3>Wholesale price fields</h3><p>Use the unit shown by the source. Do not convert or compare records with different units.</p><div className="mmw-grid mmw-grid--prices">
          {['minimum','modal','maximum'].map((key) => <label key={key}>{key[0].toUpperCase()+key.slice(1)} price<input type="number" min="0" step="any" inputMode="decimal" value={record[key]} onChange={(e) => set(key,e.target.value)} placeholder="As published" /></label>)}
          <label>Arrival quantity (if published)<input value={record.arrivals} maxLength={80} onChange={(e) => set('arrivals',e.target.value)} placeholder="Include source unit" /></label>
        </div>{priceError && <p className="mmw-error" role="alert">Check the price values: they must be non-negative and minimum ≤ modal ≤ maximum.</p>}</div>
        <div className="mmw-freshness" role="status"><strong>{freshnessState.label}</strong><span>{freshnessState.detail}</span></div>
        <div className="mmw-actions"><button type="submit" disabled={!canSave}><ClipboardList size={16} /> Add to comparison</button><button type="button" className="mmw-secondary" onClick={download}><Download size={16} /> Export CSV</button><button type="button" className="mmw-quiet" onClick={() => { setRecord(EMPTY); setMessage('Entry cleared.'); }}> <RefreshCw size={15} /> Reset form</button></div>
        <p className="mmw-feedback" role="status" aria-live="polite">{message || 'Records remain in memory for this browser session only. Do not enter personal or account information.'}</p>
      </form>
    </section>
    <section className="mmw-section" aria-labelledby="mmw-compare-title">
      <div className="mmw-section-heading"><div><span className="mmw-kicker">02 / Compare carefully</span><h2 id="mmw-compare-title">Your session records <span className="mmw-count">{saved.length}</span></h2></div><button className="mmw-quiet" type="button" onClick={() => setShowCompare((v) => !v)}>{showCompare ? 'Hide records' : 'Show records'}</button></div>
      {showCompare && <><div className="mmw-filters"><label>Search records<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Market, district or commodity" /></label><label>Unit<select value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)}><option value="all">All units</option>{[...new Set(saved.map((item) => item.unit))].filter(Boolean).map((unit) => <option key={unit}>{unit}</option>)}</select></label></div>
        {visibleRecords.length ? <div className="mmw-record-list">{visibleRecords.map((item) => { const status = freshness(item); return <article className="mmw-record" key={item.id}><div><h3>{item.commodity} · {item.market}</h3><p>{item.district}, {item.state} · {item.variety || 'Variety not listed'} · {item.unit}</p><small>Observed {item.observationDate}; retrieved {item.retrievedDate}</small></div><div className="mmw-record-prices"><span>Min <b>{item.minimum || '—'}</b></span><span>Modal <b>{item.modal || '—'}</b></span><span>Max <b>{item.maximum || '—'}</b></span><em>{status.label}</em></div><button type="button" className="mmw-remove" onClick={() => setSaved((items) => items.filter((entry) => entry.id !== item.id))} aria-label={`Remove ${item.commodity} at ${item.market}`}>Remove</button></article>; })}</div> : <p className="mmw-empty">No matching session records. Add a record above or adjust the filters.</p>}
        {saved.length > 0 && <button className="mmw-quiet" type="button" onClick={() => { setSaved([]); setMessage('All comparison records cleared from this session.'); }}>Clear all session records</button>}
      </>}
    </section>
    <section className="mmw-section mmw-interpretation"><span className="mmw-kicker">03 / Interpretation safeguards</span><h2>Before comparing two market prices</h2><ul><li>Match state, district, market, commodity, variety and published unit.</li><li>Compare market observation dates—not the dates on which pages were opened or downloaded.</li><li>Minimum, modal and maximum are wholesale market-reported fields, not retail prices or guaranteed farmer realization.</li><li>Missing, delayed, stale or conflicting data must remain visibly uncertain; never carry an older figure forward as current.</li></ul><p>{guide.jurisdictionNote}</p></section>
    <footer className="mmw-footer">This tool is a local record-keeping aid. It does not verify an official source, publish market prices, submit complaints or guarantee a transaction outcome.</footer>
  </main>;
}
