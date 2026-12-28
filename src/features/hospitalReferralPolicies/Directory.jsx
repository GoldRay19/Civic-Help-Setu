import { useEffect, useRef, useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { useSourceReviews } from '../../hooks/useSourceReviews';
import { istDay } from '../../services/issue2356ScholarshipAlertService';
import { directory, assess, findPolicies } from './model';
import { hospitals, topics } from './sources';
import Preparation from './Preparation';
import Policy from './Policy';
import './directory.css';

const defaults = { query: '', state: '', hospital: '', topic: '', reviewOnly: false };
const states = [...new Set(directory.records.map(r => r.state))].sort();
const messages = {
  offline: 'Offline. The directory is available here. Reconnect to refresh reviews or send a flag.',
  loading: 'Checking source reviews…',
  failed: 'Reviews unavailable. Confirm the published information directly or try again.',
  partial: 'Some reviews or sources are missing or in conflict. Confirm details directly.',
};

function Workspace({ data, admin }) {
  const [filters, setFilters] = useState(defaults);
  const [plan, setPlan] = useState('');
  const opener = useRef(null);
  const search = useRef(null);
  const day = istDay(new Date());
  const rows = directory.records.map(record => assess(record, data.reviews[record.id], day));
  const results = findPolicies(rows, filters);
  const queue = rows.filter(row => row.alerts.length).length;
  const choices = Object.entries(hospitals).filter(([, h]) => !filters.state || h.state === filters.state);

  useEffect(() => {
    if (plan) document.getElementById('prep-title')?.focus();
  }, [plan]);

  function prepare(id) {
    opener.current = document.activeElement;
    if (plan === id) document.getElementById('prep-title')?.focus();
    else setPlan(id);
  }

  function field(key) {
    return { value: filters[key], onChange: e => setFilters({
      ...filters, [key]: e.target.value, ...(key === 'state' && { hospital: '' }),
    }) };
  }

  return <div className="hrp">
    <header>
      <small>Public hospital guide</small>
      <h1>Referrals, waiting lists and transfers</h1>
      <p>Find the published procedure and prepare questions for a hospital. This guide cannot predict your wait, decide priority or arrange a transfer.</p>
      <p>Use public terms only. Keep names, reports and medical details private.</p>
      <p role="status">{messages[data.status] || 'Source reviews loaded.'}</p>
      <button disabled={['loading', 'offline'].includes(data.status)} onClick={data.reload}>Refresh reviews</button>
      {plan && <a href="#prep-title">Go to my questions</a>}
    </header>
    <section aria-labelledby="hrp-find">
      <h2 id="hrp-find">Find a policy</h2>
      <div className="hrp-filters">
        <label>Search public policies
          <input type="search" ref={search} autoComplete="off" maxLength={80} placeholder="Hospital, service or topic" {...field('query')} />
        </label>
        <label>Jurisdiction
          <select {...field('state')}>
            <option value="">All jurisdictions</option>
            {states.map(s => <option key={s} value={s}>{s === 'India' ? 'National standards' : s}</option>)}
          </select>
        </label>
        <label>Hospital
          <select {...field('hospital')} disabled={!choices.length}>
            <option value="">All in scope</option>
            {choices.map(([id, h]) => <option key={id} value={id}>{h.name}</option>)}
          </select>
        </label>
        <label>Topic
          <select {...field('topic')}>
            <option value="">All topics</option>
            {Object.entries(topics).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
          </select>
        </label>
      </div>
      <label><input type="checkbox" checked={filters.reviewOnly}
        onChange={e => setFilters({ ...filters, reviewOnly: e.target.checked })} /> Show editorial review queue only ({queue} across all listings)</label>
      <button className="hrp-secondary" onClick={() => { setFilters(defaults); search.current.focus(); }}>Reset filters</button>
      <p>Filters apply together to whole publications. Select national standards separately for transfer documents. Coverage is selective. Missing entries leave local procedures unknown.</p>
    </section>
    {plan && <Preparation key={plan} hospital={plan} rows={rows} onClose={() => {
      setPlan('');
      if (opener.current?.isConnected) opener.current.focus();
      else search.current.focus();
    }} />}
    <section aria-labelledby="hrp-results">
      <h2 id="hrp-results">Policy summaries</h2>
      <p>These explanations paraphrase the linked publications. Review flags reflect site checks and reports. Official links open in a new tab.</p>
      {directory.issues.map(({ id, reason }) => <p key={id} className="hrp-alert">{id} · {reason}. Held for editorial correction.</p>)}
      <p role="status">{results.length ? results.length + (results.length === 1 ? ' publication' : ' publications') :
        'No matching publications. Reset filters or ask the hospital directly.'}</p>
      <div className="hrp-cards">
        {results.map(row => <Policy key={row.id} {...{ row, admin, data, prepare }} />)}
      </div>
    </section>
  </div>;
}

export default function Directory() {
  const auth = useOptionalAuth();
  const admin = auth?.user?.isClerk && auth.user.role === 'admin' ? auth : null;
  const data = useSourceReviews('/api/hospital-referral-policies', directory);
  return <Workspace key={auth?.user?.id || 'guest'} data={data} admin={admin} />;
}
