import { useState } from 'react';
import StandardPageHeader from '../common/StandardPageHeader';
import { areas, later, routes, steps, validPlan as validAreaPlan } from './plan';
import { cities, groups, tasks, validPlan as validCityPlan } from './tasks';
import './planner.css';

const cityLabels = {
  transport: ['Transport', 'परिवहन'],
  facility: ['Facility access', 'स्थल तक पहुँच'],
  registration: ['Death registration', 'मृत्यु पंजीकरण'],
  insurance: ['Life insurance', 'जीवन बीमा'],
  pension: ['Pension', 'पेंशन'],
};
const areaLabels = {
  release: ['Release paperwork', 'सुपुर्दगी के कागज़'],
  transport: ['Optional transport', 'वैकल्पिक परिवहन'],
  facility: ['Optional facility', 'वैकल्पिक स्थल'],
  register: ['Registration', 'पंजीकरण'],
  certificate: ['Certificate', 'प्रमाणपत्र'],
  notify: ['Other notifications', 'अन्य सूचनाएँ'],
};
const toggle = (list, key) => list.includes(key) ? list.filter(id => id !== key) : [...list, key];
const isAreaPlan = plan => validAreaPlan(plan);
const isCityPlan = plan => validCityPlan(plan);
const validSharedPlan = plan => isAreaPlan(plan) || isCityPlan(plan);

function Guidance({ item, lang }) {
  if (!item) return null;
  return <p>{item.text[lang]} <a href={item.url} target="_blank" rel="noreferrer">
    {lang ? 'आधिकारिक स्रोत' : 'Official source'}
  </a> · {lang ? 'जाँच' : 'Checked'} 2026-12-24</p>;
}

function AreaGuidance({ entry, lang }) {
  if (!entry) return null;
  const [[label, url], en, hi] = entry;
  return <p>{lang ? hi : en} <a href={url} target="_blank" rel="noreferrer">{label}</a>
    {' '}· {lang ? 'जाँचा गया' : 'Checked'} 2026-12-24</p>;
}

function CityChecklist({ plan, lang, change }) {
  const local = tasks(plan.city);
  return <article>
    <h2>{local.name[lang]} · {change ? (lang ? 'मेरी सूची' : 'My checklist') : (lang ? 'साझा प्रति' : 'Shared snapshot')}</h2>
    <p role="status">{plan.done.length} / {plan.selected.length} {lang ? 'पूरे' : 'completed'}</p>
    {groups.map(group => {
      const rows = group.keys.filter(id => plan.selected.includes(id));
      return rows.length > 0 && <section key={group.keys[0]}>
        <h3>{group.title[lang]}</h3>
        {rows.map(id => <div className="bp-step" key={id}>
          <label><input type="checkbox" disabled={!change} checked={plan.done.includes(id)}
            onChange={() => change({ ...plan, done: toggle(plan.done, id) })} /> {cityLabels[id][lang]}</label>
          <Guidance item={local[id]} lang={lang} />
          {id === 'registration' && local.evidence && <Guidance item={local.evidence} lang={lang} />}
        </div>)}
      </section>;
    })}
    <h3>{lang ? 'मानवीय सहायता और शिकायतें' : 'Human support and complaints'}</h3>
    <Guidance item={local.support} lang={lang} />
  </article>;
}

function AreaChecklist({ plan, lang, change }) {
  const local = routes[plan.area];
  const rows = plan.tasks;
  return <article>
    <h2>{areas[plan.area][lang]}</h2>
    <p>{lang ? 'ये तैयारी के सुझाव हैं। केवल लागू काम चुनें।' : 'These are planning prompts. Use only what applies.'}</p>
    {local ? <AreaGuidance entry={local.help} lang={lang} /> :
      <p role="status">{lang ? 'स्थानीय नियम अज्ञात हैं। सही कार्यालय और प्रक्रिया की पुष्टि करें।' : 'Local rules unverified. Confirm the correct office and process with the local authority.'}</p>}
    {[false, true].map(after => {
      const group = Object.keys(steps).filter(id => rows.includes(id) && later.includes(id) === after);
      if (!group.length) return null;
      return <section key={String(after)}>
        <h3>{after ? (lang ? 'बाद में' : 'Later administration') : (lang ? 'पहले ध्यान दें' : 'First arrangements')}</h3>
        {group.map(id => <div className="bp-step" key={id}>
          <label><input type="checkbox" checked={plan.done.includes(id)} disabled={!change}
            onChange={() => change({ ...plan, done: toggle(plan.done, id) })} /> {steps[id][lang]}</label>
          <AreaGuidance entry={local?.[id]} lang={lang} />
          {id === 'register' && <AreaGuidance entry={local?.home} lang={lang} />}
        </div>)}
      </section>;
    })}
  </article>;
}

async function request(body) {
  const response = await fetch('/api/bereavement', {
    method: 'POST', credentials: 'omit', cache: 'no-store',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error('Request unavailable');
  return response.json();
}

export default function Planner() {
  const [lang, setLang] = useState(0);
  const [jurisdiction, setJurisdiction] = useState('');
  const [plan, setPlan] = useState({ city: '', selected: [], done: [] });
  const [notes, setNotes] = useState('');
  const [consent, setConsent] = useState(false);
  const [codes, setCodes] = useState(null);
  const [input, setInput] = useState('');
  const [shared, setShared] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const t = (en, hi) => lang ? hi : en;
  const cityPlan = isCityPlan(plan);
  const areaPlan = isAreaPlan(plan);
  const cityMode = Object.hasOwn(cities, jurisdiction);
  const areaMode = Object.hasOwn(areas, jurisdiction);
  const ready = cityPlan || areaPlan;

  function selectJurisdiction(value) {
    setJurisdiction(value);
    setNotes('');
    setConsent(false);
    setCodes(null);
    setStatus('');
    if (Object.hasOwn(cities, value)) setPlan({ city: value, selected: [], done: [] });
    else setPlan({ area: value, tasks: [], done: [] });
  }

  function change(next) {
    setPlan(next);
    setConsent(false);
  }

  async function exchange(action, code) {
    setBusy(true);
    setShared(null);
    setStatus('');
    try {
      const body = action === 'create' ? { action, plan, consent } : { action, code };
      const data = await request(body);
      if (action === 'create' && (data.read || data.access) && data.revoke) {
        setCodes({ read: data.read || data.access, revoke: data.revoke });
        setConsent(false);
      } else if (action === 'read' && validSharedPlan(data.plan)) {
        setShared(data.plan);
      } else if (action === 'revoke' && data.revoked) {
        if (codes?.revoke === code) setCodes(null);
        setStatus('revoked');
      } else throw new Error('Unexpected response');
      setInput('');
    } catch {
      setStatus('failed');
    } finally {
      setBusy(false);
    }
  }

  const jurisdictionOptions = [
    ...Object.entries(areas).map(([id, names]) => ({ id, name: names })),
    ...Object.entries(cities).map(([id, city]) => ({ id, name: city.name })),
  ];
  return <main className="container section bereavement bp" lang={lang ? 'hi' : 'en'}>
    <div className="paper-hide">
      <StandardPageHeader title={t('Funeral and bereavement planner', 'अंतिम संस्कार और शोक सहायता')}
        subtitle={t('We are sorry for your loss. Take one step at a time. Choose only what helps you. This guide does not file notices or make bookings.',
          'आपके दुख में हम आपके साथ हैं। एक समय में एक कदम उठाएँ। केवल उपयोगी काम चुनें। यह मार्गदर्शिका सूचना नहीं भेजती और बुकिंग नहीं करती।')} />
      <button className="btn btn-secondary" type="button" lang={lang ? 'en' : 'hi'} onClick={() => setLang(1 - lang)}>{t('हिन्दी', 'English')}</button>
      <fieldset disabled={busy || !!shared}>
        <legend>{t('Choose relevant tasks', 'लागू काम चुनें')}</legend>
        <label>{t('Municipality or area where the death occurred', 'जहाँ मृत्यु हुई वहाँ का नगर निगम या क्षेत्र')}
          <select aria-label={t('Municipality where the death occurred', 'जहाँ मृत्यु हुई वहाँ का नगर निगम')}
            value={jurisdiction} onChange={e => selectJurisdiction(e.target.value)}>
            <option value="">{t('Choose an area or municipality', 'क्षेत्र या नगर निगम चुनें')}</option>
            {jurisdictionOptions.map(option => <option key={option.id} value={option.id}>{option.name[lang]}</option>)}
          </select>
        </label>
        {areaMode && <>
          <p>{t('Use this location-specific checklist for local steps. Other area guidance remains unverified.', 'स्थानीय चरणों के लिए यह क्षेत्र-विशिष्ट सूची देखें। अन्य क्षेत्रों की जानकारी सत्यापित नहीं है।')}</p>
          <fieldset><legend>{t('Select tasks to include', 'काम चुनें')}</legend>
            {Object.keys(steps).map(id => <label key={id}>
              <input type="checkbox" checked={plan.tasks.includes(id)} onChange={() => change({
                ...plan, tasks: toggle(plan.tasks, id), done: plan.done.filter(value => value !== id),
              })} /> {areaLabels[id][lang]}
            </label>)}
          </fieldset>
        </>}
        {cityMode && <>
          {jurisdiction === 'other' ? <p role="status">{t('Local guidance unavailable. Ask the local registrar to confirm jurisdiction.', 'स्थानीय जानकारी उपलब्ध नहीं है। स्थानीय रजिस्ट्रार से क्षेत्र की पुष्टि करें।')}</p> : <>
            <p>{t('Changing the area clears completed marks. Selecting a task does not make it compulsory.', 'क्षेत्र बदलने से पूर्णता चिह्न हटेंगे। काम चुनने से वह अनिवार्य नहीं होता।')}</p>
            {Object.entries(cityLabels).map(([id, label]) => <label key={id}>
              <input type="checkbox" checked={plan.selected.includes(id)} onChange={() => change({
                ...plan, selected: toggle(plan.selected, id), done: plan.done.filter(key => key !== id),
              })} /> {label[lang]}
            </label>)}
          </>}
        </>}
      </fieldset>
    </div>
    {shared ? (isAreaPlan(shared) ? <AreaChecklist plan={shared} lang={lang} /> : <CityChecklist plan={shared} lang={lang} />) :
      areaMode ? <AreaChecklist plan={plan} lang={lang} change={busy ? undefined : change} /> :
      cityPlan ? <CityChecklist plan={plan} lang={lang} change={busy ? undefined : change} /> :
        null}
    {ready && <button type="button" className="btn btn-secondary paper-hide" onClick={() => window.print()}>{t('Print checklist', 'सूची छापें')}</button>}
    <section className="bp-private paper-hide">
      <h2>{t('Private reminders', 'निजी नोट')}</h2>
      <label>{t('Private reminders • Leave out names, identity numbers and medical details. Notes stay in this page, disappear when you leave, and are never printed or shared.',
        'निजी नोट • नाम, पहचान संख्या और चिकित्सा विवरण न लिखें। नोट इसी पृष्ठ पर रहते हैं, जाने पर मिट जाते हैं और कभी साझा या प्रिंट नहीं होते।')}
        <textarea autoComplete="off" spellCheck={false} maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} />
      </label>
      <button type="button" className="btn btn-secondary" onClick={() => setNotes('')}>{t('Clear notes', 'नोट मिटाएँ')}</button>
    </section>
    <section className="bp-private paper-hide">
      <h2>{t('Private sharing', 'निजी साझाकरण')}</h2>
      <p>{t('Sharing is optional. The view code lets someone see a fixed checklist copy for up to 24 hours. Notes are never included. Revocation blocks future access but cannot erase copies already viewed or printed.',
        'साझा करना वैकल्पिक है। देखने का कोड 24 घंटे तक सूची की स्थिर प्रति दिखाता है। नोट शामिल नहीं होते। पहुँच रद्द करने से पहले देखी या छपी प्रतियाँ नहीं मिटतीं।')}</p>
      {shared && <button type="button" className="btn btn-secondary" onClick={() => setShared(null)}>{t('Close shared copy', 'साझा प्रति बंद करें')}</button>}
      {ready && !shared && !codes && <>
        <label><input type="checkbox" disabled={busy} checked={consent} onChange={e => setConsent(e.target.checked)} />
          {areaPlan ? t('I agree to store and share the selected area, tasks and completion marks only.', 'मैं केवल क्षेत्र, चुने काम और पूर्णता चिह्न सहेजने और साझा करने से सहमत हूँ।') :
            t('I agree to store and share this municipality, task selection and completion marks.', 'मैं नगर निगम, चुने काम और पूर्णता चिह्न सहेजने और साझा करने से सहमत हूँ।')}</label>
        <button type="button" className="btn btn-secondary" disabled={busy || !consent} onClick={() => exchange('create')}>
          {areaPlan ? t('Create view code', 'देखने का कोड बनाएँ') : t('Create read-only copy', 'केवल पढ़ने की प्रति बनाएँ')}
        </button>
      </>}
      {codes && <div>
        <label>{t('View code • share privately', 'देखने का कोड • निजी रूप से दें')}<input readOnly value={codes.read} /></label>
        <label>{t('Revocation code • keep privately', 'पहुँच रोकने का कोड • निजी रखें')}<input readOnly value={codes.revoke} /></label>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => exchange('revoke', codes.revoke)}>{t('Revoke access', 'पहुँच रोकें')}</button>
      </div>}
      <label>{t('Open or revoke using a code', 'कोड से खोलें या पहुँच रोकें')}
        <input autoComplete="off" spellCheck={false} maxLength={97} value={input} onChange={e => setInput(e.target.value.trim())} />
      </label>
      <button type="button" className="btn btn-secondary" disabled={busy || !/^[a-f0-9]{32}$/.test(input)} onClick={() => exchange('read', input)}>{t('View copy', 'प्रति देखें')}</button>
      <button type="button" className="btn btn-secondary" disabled={busy || !/^[a-f0-9]{32}\.[a-f0-9]{32}$/.test(input) && !/^[a-f0-9]{48}\.[a-f0-9]{48}$/.test(input)} onClick={() => exchange('revoke', input)}>{t('Revoke by code', 'कोड से पहुँच रोकें')}</button>
      <button type="button" className="btn btn-secondary" disabled={busy || !/^[a-f0-9]{48}$/.test(input)} onClick={() => exchange('read', input)}>{t('Open shared checklist', 'साझा सूची खोलें')}</button>
      <p role="status">{busy ? t('Please wait…', 'प्रतीक्षा करें…') : status === 'failed' ? t('Could not confirm. Check the code and connection before retrying.', 'पुष्टि नहीं हुई। कोड और कनेक्शन जाँचें।') : status === 'revoked' ? t('Access revoked.', 'पहुँच रोक दी गई है।') : ''}</p>
    </section>
  </main>;
}
