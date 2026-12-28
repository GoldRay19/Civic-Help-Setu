import { useRef, useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { useSourceReviews } from '../../hooks/useSourceReviews';
import { istDay } from '../../services/issue2356ScholarshipAlertService';
import { areas, directory, evaluate, forMove, validPair } from './model';
import { newItem, restore } from './plan';
import Directory from './Directory';
import MovePlan from './MovePlan';
import './planner.css';

const messages = {
  loading: 'Checking source reviews…',
  offline: 'Offline. Continue privately. Reconnect to recheck current guidance.',
  partial: 'Some records or reviews are missing or conflicting. Check directly with the relevant office.',
  failed: 'Source review unavailable. Check external sources or retry when connected.',
};
const blank = { from: '', to: '', items: [] };

function Journey({ admin, data }) {
  const [move, setMove] = useState(blank);
  const [day] = useState(() => istDay(new Date()));
  const [load, setLoad] = useState('');
  const [clearing, setClearing] = useState(false);
  const heading = useRef(null);
  const { from, to, items } = move;
  const setItems = updated => setMove(old => ({ ...old, items: updated }));
  const locked = items.length > 0;
  const ready = validPair(from, to);
  const rows = forMove(directory.records, from, to).map(r =>
    evaluate(r, data.status && data.status !== 'partial' ? null : data.reviews[r.id], day));

  function location(key, label) {
    return <label>{label}
      <select value={move[key]} disabled={locked || load === 'Reading…'} onChange={e => {
        setMove({ ...move, [key]: e.target.value });
        setLoad('');
      }}>
        <option value="">Choose state or UT</option>
        {areas.map(area => <option key={area}>{area}</option>)}
      </select>
    </label>;
  }
  async function read(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setLoad('Reading…');
    try {
      const plan = await restore(file, directory.records, day);
      setMove(plan);
      setLoad('Private plan restored. Review current sources again.');
    } catch (error) {
      setLoad(error.message === 'Outdated rule' ?
        'A source changed or is missing. Keep your original file and rebuild using current guidance.' :
        'Invalid plan. Use a saved JSON file up to 64 KB or start a new plan.');
    }
  }

  return <div className="wc-planner">
    <div className="wc-intro">
      <h1 ref={heading} tabIndex={-1}>Welfare services after an interstate move</h1>
      <p>Compare published routes before moving. This guide cannot transfer benefits, decide eligibility or submit an application. Only the responsible office can confirm your case.</p>
      <p>Your move and follow-up dates stay in page memory until you clear, reload, leave or switch accounts. Files you save remain on your device. Never attach IDs, credentials or proof documents.</p>
      <h2>1. Choose your move</h2>
      <div className="wc-grid">{location('from', 'Moving from')}{location('to', 'Moving to')}</div>
      {from && from === to && <p role="alert">Choose two different states or union territories.</p>}
      {!locked && <details>
        <summary>Reopen a saved plan</summary>
        <p id="wc-file-help">Only a planner JSON file up to 64 KB. Read locally. File names and metadata are discarded. Official details are reloaded from this directory.</p>
        <input type="file" accept=".json,application/json" aria-label="Saved move plan" aria-describedby="wc-file-help"
          disabled={load === 'Reading…'} onChange={read} />
      </details>}
      <div role="status">{load}</div>
      {locked && <>
        <p>Clear this plan to change states. Save a copy first if you want to keep it.</p>
        <button onClick={() => setClearing(true)}>Clear private plan</button>
        {clearing && <div role="alert">
          <button onClick={() => {
            setMove(blank); setLoad(''); setClearing(false); heading.current.focus();
          }}>Erase this plan</button>
          <button onClick={() => setClearing(false)}>Cancel</button>
        </div>}
      </>}
      <p role="status">{messages[data.status]}</p>
      <button disabled={['loading', 'offline'].includes(data.status)} onClick={data.reload}>Refresh source reviews</button>
      {ready && <nav aria-label="Move planner"><a href="#wc-results">Find services</a><a href="#wc-plan">My plan ({items.length})</a></nav>}
    </div>
    {ready && load !== 'Reading…' && <>
      <section>
        <h2>{from} → {to}</h2>
        {!rows.some(r => r.side === 'origin') && <p>No departure guidance listed for {from}.</p>}
        {!rows.some(r => r.side === 'destination') && <p>No arrival guidance listed for {to}.</p>}
        <p>Coverage is selective. An absent entry leaves availability unknown. An application route alone says nothing about whether you must reapply. Summaries are explanatory. External links open official sites in new tabs.</p>
      </section>
      <Directory key={from + to} {...{ rows, admin, data, items }} add={row => {
        if (!items.some(item => item.id === row.id)) setItems([...items, newItem(row)]);
      }} />
      <MovePlan {...{ from, to, rows, items, setItems, day }} />
    </>}
  </div>;
}

export default function Planner() {
  const auth = useOptionalAuth();
  const admin = auth?.user?.isClerk && auth.user.role === 'admin' ? auth : null;
  const data = useSourceReviews('/api/welfare-continuity', directory);
  return <Journey key={auth?.user?.id || 'guest'} {...{ admin, data }} />;
}
