import { useEffect, useState } from 'react';
import { PawPrint } from 'lucide-react';
import StandardPageHeader from '../common/StandardPageHeader';
import {
  checklist, findServices, needsReview, notices, observations, places,
  types, vaccineSource, welfareSource,
} from './directory.js';
import './guide.css';

function Citation({ source }) {
  return (
    <p className="vet-source">
      <a href={source.url} target="_blank" rel="noopener noreferrer">{source.authority} ↗</a>
      {' · '}Checked <time dateTime={source.checked}>{source.checked}</time>
      {source.accessUnconfirmed && <strong> · Link unavailable during last direct check. Confirm service details before travel.</strong>}
      {needsReview(source) && <strong> · Review overdue. Check the original before relying on this information.</strong>}
    </p>
  );
}

function Location({ value, onChange, reporting = false }) {
  return (
    <label>{reporting ? 'Observation area' : 'Service area'}
      <select required={reporting} value={value} onChange={event => onChange(event.target.value)}>
        <option value="">{reporting ? 'Choose an area' : 'All covered areas'}</option>
        {Object.entries(places).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
  );
}

function Report({ area, offline }) {
  const [place, setPlace] = useState(area);
  const [kind, setKind] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setPlace(area);
  }, [area]);

  async function submit(event) {
    event.preventDefault();
    if (offline || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/veterinary-reports', {
        method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ place, kind }),
      });
      if (response.status === 429) {
        setMessage('Too many reports. Wait before retrying.');
        return;
      }
      if (response.status !== 201 || (await response.json()).status !== 'pending') throw new Error();
      setMessage('Queued for private moderator review. No authority or veterinarian was contacted.');
      setKind('');
    } catch {
      setMessage('Receipt could not be confirmed. Contact the local veterinary service directly for help.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h2>Community observations</h2>
      <p>Send an unverified observation to Civic Help Setu moderators. Only the selected area, issue and time are recorded. Reports stay private and cannot create a disease alert or request a rescue.</p>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <legend>Review these two details before sending</legend>
          <Location reporting value={place} onChange={setPlace} />
          <label>Observation
            <select required value={kind} onChange={e => setKind(e.target.value)}>
              <option value="">Choose a concern</option>
              {Object.entries(observations).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <button className="btn btn-primary" disabled={offline || busy}>{busy ? 'Sending…' : 'Send for private review'}</button>
        </fieldset>
        <p role="status">{message}</p>
      </form>
    </section>
  );
}

export default function VeterinaryGuide() {
  const [area, setArea] = useState('');
  const [type, setType] = useState('');
  const [noticeType, setNoticeType] = useState('');
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const matches = findServices(area, type);
  const localNotices = notices.filter(item => (!area || item.places.includes(area)) && (!noticeType || item.kind === noticeType));
  return (
    <div className="container section vet-guide">
      <StandardPageHeader eyebrow="Animal welfare" eyebrowIcon={<PawPrint aria-hidden="true" />}
        title="Public veterinary services"
        subtitle="Find a government provider, check vaccination paperwork and review dated animal-health notices." />
      {offline && <p role="status">Offline. The saved directory is available. Links and reporting require a connection.</p>}
      <aside aria-label="Urgent help">
        <h2>Animal in immediate danger?</h2>
        <p>Contact the nearest emergency veterinary hospital now. For suspected cruelty in progress, contact local police. Do not wait for community review.</p>
        <Citation source={welfareSource} />
      </aside>
      <section>
        <h2>Find a provider</h2>
        <p>Services cover selected areas of Delhi and Kerala. Surguja has notice coverage only. Confirm opening hours, animal type and referral arrangements directly.</p>
        <div className="vet-fields">
          <Location value={area} onChange={setArea} />
          <label>Service type
            <select value={type} onChange={e => setType(e.target.value)}>
              <option value="">All services</option>
              {types.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <button type="button" className="btn btn-secondary" onClick={() => { setArea(''); setType(''); setNoticeType(''); }}>Reset filters</button>
        </div>
        <p role="status">{matches.length ? matches.length + ' listings' : 'No matching listing. Check the local animal husbandry office or broaden the filters.'}</p>
        <div className="vet-grid">
          {matches.map(item => (
            <article key={`${item.place}-${item.name}`}>
              <strong>{places[item.place] || 'Kerala · statewide'} · {item.type}</strong>
              <h3>{item.name}</h3>
              <p>{item.scope}</p>
              <p><b>Hours</b> · {item.hours}</p>
              <p><b>Referral</b> · {item.referral}</p>
              <Citation source={item.source} />
            </article>
          ))}
        </div>
      </section>
      <section>
        <h2>Animal-health notices</h2>
        <p>The service area filters these dated references. Check current orders with the local animal husbandry department. Missing notices do not establish that an area is clear.</p>
        <label>Notice source
          <select value={noticeType} onChange={event => setNoticeType(event.target.value)}>
            <option value="">All dated references</option>
            <option value="district">District orders</option>
            <option value="broadcast">Public broadcaster reports</option>
            <option value="archive">Government archives</option>
          </select>
        </label>
        <p role="status">{localNotices.length ? 'Matching references · ' + localNotices.length : 'No matching reference. Change the service area or notice source.'}</p>
        <div className="vet-grid">
          {localNotices.map(item => (
            <article key={`${item.date}-${item.title}`}>
              <strong>{item.status} · <time dateTime={item.date}>{item.date}</time></strong>
              <h3>{item.title}</h3>
              <p>{item.summary}</p>
              <Citation source={item.source} />
            </article>
          ))}
        </div>
      </section>
      <section>
        <h2>Vaccination record checklist</h2>
        <p>Use your own paperwork. Chandigarh’s non-poultry certificate is an example. Requirements vary by authority and purpose. This checklist clears when you leave the page.</p>
        <form>
          {checklist.map(step => <label key={step}><input type="checkbox" autoComplete="off" /> {step}</label>)}
          <button type="reset" className="btn btn-secondary">Clear checklist</button>
        </form>
        <Citation source={vaccineSource} />
      </section>
      <Report area={area} offline={offline} />
    </div>
  );
}
