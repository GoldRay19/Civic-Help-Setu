import { useEffect, useState } from 'react';
import { PawPrint } from 'lucide-react';
import StandardPageHeader from '../common/StandardPageHeader';
import {
  checklist, findServices, needsReview, notices, observations, places,
  contactList, offlineText, programmeSource, reportingAdvice, reportingSource,
  serviceArea, serviceDetails, terms, types, vaccineSource, welfareSource,
} from './directory.js';
import { safeHttpUrl, safeTelHref } from '../../utils/safeContent';
import './guide.css';

function Citation({ source }) {
  const url = safeHttpUrl(source?.url);
  if (!url) return <p className="vet-source">Source unavailable. Confirm with the local office.</p>;
  return (
    <p className="vet-source">
      <a href={url} target="_blank" rel="noopener noreferrer">{source.authority} ↗</a>
      {' · '}Checked <time dateTime={source.checked}>{source.checked}</time>
      {source.accessUnconfirmed && <strong> · Link unavailable during last direct check. Confirm service details before travel.</strong>}
      {needsReview(source) && <strong> · Review overdue. Check the original before relying on this information.</strong>}
    </p>
  );
}

function Location({ value, onChange, reporting = false }) {
  return (
    <label>{reporting ? 'Observation area' : 'District or locality'}
      <select required={reporting} value={value} onChange={event => onChange(event.target.value)}>
        <option value="">{reporting ? 'Choose an area' : 'All covered areas'}</option>
        {Object.entries(places).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
  );
}

function Report({ place, setPlace, offline }) {
  const [kind, setKind] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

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

function Contacts({ area, records }) {
  // Urgent contacts stay visible even when the routine service filter has no matches.
  const contacts = contactList(area, records);
  if (!contacts.length) {
    return <p>No verified phone here. Contact the local government veterinary office directly.</p>;
  }
  return (
    <section aria-labelledby="vet-contacts">
      <h2 id="vet-contacts">Contacts for {places[area] || 'all covered areas'}</h2>
      <p>Choose the district where the animals are located. If two offices cover the area,
        ask the first office to confirm responsibility and pass on the report.</p>
      <div className="vet-grid">
        {contacts.map(item => (
          <article key={item.name}>
            <strong>{serviceArea(item)} · {item.purpose}</strong>
            <h3>{item.name}</h3>
            <a href={safeTelHref(item.phone)} aria-label={'Call ' + item.name + ' on ' + item.phone}>
              {item.phone}
            </a>
            <Citation source={item.source} />
          </article>
        ))}
      </div>
      <a className="vet-download" download={'veterinary-' + (area || 'all') + '.txt'}
        href={'data:text/plain;charset=utf-8,' + encodeURIComponent(offlineText(area, contacts))}>
        Save contacts for offline use (TXT)
      </a>
    </section>
  );
}

function Provider({ item }) {
  const details = serviceDetails(item);
  return (
    <article>
      <strong>{serviceArea(item)} · {item.type}</strong>
      <h3>{item.name}</h3>
      {details.warning ? <p><strong>{details.warning}</strong></p> : (
        <>
          <p>{item.scope}</p>
          <p><b>Published hours</b> · {details.hours}</p>
          <p><b>Referral</b> · {details.referral}</p>
        </>
      )}
      <Citation source={item.source} />
    </article>
  );
}

export default function VeterinaryGuide({ records }) {
  const [area, setArea] = useState('');
  const [observationArea, setObservationArea] = useState('');
  function changeArea(value) {
    setArea(value);
    setObservationArea(value);
  }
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
  const matches = findServices(area, type, records);
  const localNotices = notices.filter(item => (!area || item.places.includes(area)) && (!noticeType || item.kind === noticeType));
  return (
    <div className="container section vet-guide">
      <StandardPageHeader eyebrow="Animal welfare" eyebrowIcon={<PawPrint aria-hidden="true" />}
        title="Public veterinary services"
        subtitle="Find government veterinary care, report suspected livestock disease and check vaccination information." />
      {offline && <p role="status">Offline. You can still read and save phone numbers on this page. Calls need phone service. Web links and submissions need internet access.</p>}
      <Location value={area} onChange={changeArea} />
      <details>
        <summary>Veterinary terms · हिन्दी · മലയാളം</summary>
        <dl>
          {terms.map(([english, hindi, malayalam]) => (
            <div key={english}>
              <dt>{english}</dt>
              <dd><span lang="hi">{hindi}</span> · <span lang="ml">{malayalam}</span></dd>
            </div>
          ))}
        </dl>
      </details>
      <aside aria-label="Urgent help">
        <h2>Animal in immediate danger?</h2>
        <p>Contact the nearest emergency veterinary hospital now. For suspected cruelty in progress, contact local police. Do not wait for community review.</p>
        <Citation source={welfareSource} />
        <h2>Report suspected livestock disease</h2>
        <p>{reportingAdvice}</p>
        <p>Give the location, time and what you observed directly to the official.
          The private observation form below cannot notify a veterinarian or an authority.</p>
        <Citation source={reportingSource} />
      </aside>
      <Contacts area={area} records={records} />
      <section>
        <h2>Routine appointments and provider directory</h2>
        <p>Services cover selected areas of Delhi and Kerala. Surguja has notice coverage only.
          Published hours cannot confirm live availability. Call before travel to check the species
          treated, appointment requirements, fees and referrals.</p>
        <div className="vet-fields">
          <label>Service type
            <select value={type} onChange={e => setType(e.target.value)}>
              <option value="">All services</option>
              {types.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <button type="button" className="btn btn-secondary" onClick={() => { changeArea(''); setType(''); setNoticeType(''); }}>Reset filters</button>
        </div>
        <p role="status">{matches.length ? matches.length + ' listings' : 'No matching listing. Check the local animal husbandry office or broaden the filters.'}</p>
        <div className="vet-grid">
          {matches.map(item => <Provider key={item.name} item={item} />)}
        </div>
      </section>
      <section>
        <h2>Animal-health notices</h2>
        <p>The district or locality filters these dated references. Check current orders with the local animal husbandry department. Missing notices do not establish that an area is clear.</p>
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
        <h2>Public livestock vaccination</h2>
        <p>India’s National Animal Disease Control Programme covers foot-and-mouth disease and
          brucellosis. Ask the government veterinarian which vaccinations apply to your animals,
          when the next local session is scheduled and what records to bring.
          This directory cannot confirm a camp date or vaccine stock.</p>
        <Citation source={programmeSource} />
        <h3>Vaccination record checklist</h3>
        <p>Use your own paperwork. Chandigarh’s non-poultry certificate is an example. Requirements vary by authority and purpose. This checklist clears when you leave the page.</p>
        <form>
          {checklist.map(step => <label key={step}><input type="checkbox" autoComplete="off" /> {step}</label>)}
          <button type="reset" className="btn btn-secondary">Clear checklist</button>
        </form>
        <Citation source={vaccineSource} />
      </section>
      <Report place={observationArea} setPlace={setObservationArea} offline={offline} />
    </div>
  );
}
