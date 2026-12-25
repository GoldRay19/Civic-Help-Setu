import { useState } from 'react';
import { INDIAN_STATES_AND_UTS } from '../../data/migrantWelfarePortabilityData';
import { audit, needsReview, record, services, stages } from './graph';
import './family.css';

function EventForm({ add, lang, offices }) {
  const [error, setError] = useState(false);
  function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const now = new Date();
    const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0,10);
    const accepted = add(form.get('date'), Number(form.get('stage')), Number(form.get('side')), form.get('suffix'), today, form.get('instruction'));
    setError(!accepted);
    if (accepted) e.currentTarget.reset();
  }
  return <form onSubmit={submit} autoComplete="off">
    <label>{lang ? 'कार्यालय' : 'Office'}<select name="side">{offices.map((office,i) => <option key={i} value={i}>{office}</option>)}</select></label>
    <label>{lang ? 'घटना' : 'Event'}<select name="stage">{stages.map((stage,i) => <option key={i} value={i}>{stage[lang]}</option>)}</select></label>
    <label>{lang ? 'तारीख' : 'Date'}<input name="date" type="date" required /></label>
    <label>{lang ? 'आवेदन संदर्भ के केवल अंतिम चार अक्षर या अंक (वैकल्पिक)' : 'Application reference suffix only (optional, up to four letters or digits)'}
      <input name="suffix" maxLength={4} pattern="[a-zA-Z0-9]{0,4}" /></label>
    <button className="mwp-secondary-btn">{lang ? 'घटना जोड़ें' : 'Add event'}</button>
    {error && <p role="alert">{lang ? 'तारीख, संदर्भ या दोहराव जाँचें।' : 'Check for a future date, invalid suffix or duplicate event.'}</p>}
  </form>;
}

export default function FamilyHandoff({ origin, destination, language, conflicts }) {
  const [override, switchTo] = useState(null);
  const lang = override ?? Number(language === 'hi');
  const t = (en, hi) => lang ? hi : en;
  const [plans, save] = useState({});
  const [member, choose] = useState('1');
  const [service, select] = useState('ration');
  const [dependant, mark] = useState(false);
  const route = services[service];
  const valid = origin !== destination && [origin,destination].every(state => INDIAN_STATES_AND_UTS.includes(state));
  const key = JSON.stringify([origin,destination,member,service]);
  const entries = Object.entries(plans).filter(([,p]) => p.origin === origin && p.destination === destination);
  const current = plans[key] || { origin, destination, member, service, events: [], checked: [] };
  const update = patch => save({ ...plans, [key]: { ...current, ...patch } });
  const offices = (item) => services[item.service].offices[lang].map((name,i) => [origin,destination][i] + ' · ' + name);
  const existing = entries.find(([,p]) => p.member === member)?.[1];
  function add(...args) {
    const events = record(current.events, ...args);
    if (!events) return false;
    update({ events });
    return true;
  }
  function print() {
    document.body.classList.add('family-print');
    try { window.print(); } finally { document.body.classList.remove('family-print'); }
  }
  return <details className="family-handoff">
    <summary>{t('Family service handoffs', 'परिवार सेवा हस्तांतरण')}</summary>
    <button type="button" className="mwp-secondary-btn" onClick={() => switchTo(1-lang)}>{t('हिन्दी','English')}</button>
    <div lang={lang ? 'hi' : 'en'}>
      <p>{t('Only navigate and prepare. No application is sent or benefit moved. Never enter names, ID numbers, passwords or OTPs. Family entries stay in memory until you leave. Printed copies include reference suffixes.', 'केवल तैयारी के लिए। आवेदन नहीं भेजा जाता और लाभ नहीं बदला जाता। नाम, पहचान संख्या, पासवर्ड या ओटीपी न दें। पृष्ठ छोड़ने पर प्रविष्टियाँ मिटेंगी। प्रिंट में संदर्भ का अंतिम भाग शामिल है।')}</p>
      {!valid ? <p role="status">{t('Select two different states above.','ऊपर दो अलग राज्य चुनें।')}</p> : <>
        <h3>{origin} → {destination}</h3>
        <div className="family-tools">
          <label>{t('Household member number','परिवार सदस्य क्रमांक')}<input type="number" min="1" max="99" value={member} onChange={e => choose(e.target.value)} /></label>
          <label><input type="checkbox" disabled={!!existing} checked={existing?.dependant ?? dependant} onChange={e => mark(e.target.checked)} /> {t('Dependant','आश्रित')}</label>
          <label>{t('Service to compare','सेवा चुनें')}<select value={service} onChange={e => select(e.target.value)}>
            {Object.entries(services).map(([id,item]) => <option key={id} value={id}>{item.name[lang]}</option>)}
          </select></label>
          <button type="button" className="mwp-secondary-btn" disabled={!/^[1-9]\d?$/.test(member) || !!plans[key]} onClick={() => update({ dependant: existing?.dependant ?? dependant })}>{t('Add to handoff','सूची में जोड़ें')}</button>
          {plans[key] && <EventForm key={key} add={add} lang={lang} offices={offices(current)} />}
        </div>
        <p>{t('Similar services do not establish legal portability. Confirm local office coverage and document reuse.','समान सेवा से हस्तांतरण सिद्ध नहीं होता। कार्यालय और दस्तावेज़ों की स्वीकृति की पुष्टि करें।')}</p>
        {Boolean(conflicts) && <p role="alert">{t('Conflicting rules in the comparison. Ask both offices for written clarification.','तुलना में विरोधी नियम हैं। दोनों कार्यालयों से लिखित स्पष्टीकरण लें।')}</p>}
        {!plans[key] && <p className="family-tools">{offices(current).join(' → ')} · {route.name[lang]}</p>}
        {entries.map(([id,item]) => {
          const rule = services[item.service];
          const history = audit.filter(row => row.id === item.service);
          const tasks = [t('Get the prior office’s pending status.','पुराने कार्यालय से लंबित स्थिति लें।'), rule.evidence[lang],
            item.dependant ? t('Ask what guardian authorisation is accepted.','अभिभावक की अनुमति का तरीका पूछें।') : t('Confirm the receiving office.','नए कार्यालय की पुष्टि करें।'),
            t('Keep the receiving office’s acknowledgement.','नए कार्यालय की पावती रखें।')];
          return <article key={id}>
            <h4>{item.dependant ? t('Dependant','आश्रित') : t('Member','सदस्य')} {item.member} · {rule.name[lang]}</h4>
            <p>{offices(item).join(' → ')}</p>
            <p>{rule.rule[lang]}</p>
            <a href={rule.url} target="_blank" rel="noreferrer">{rule.issuer} · {t('India','भारत')} · {rule.basis[lang]} {rule.effective}</a>
            {history.map(row => <p key={row.version}>v{row.version} · {row.change[lang]} · <a href={row.url}>{t('Reviewed','समीक्षा')} {row.reviewed}</a></p>)}
            {tasks.map((task,i) => <label key={i}><input type="checkbox" checked={item.checked.includes(i)} onChange={e => save({ ...plans, [id]: { ...item, checked: e.target.checked ? [...item.checked,i] : item.checked.filter(n => n !== i) } })} /> {task}</label>)}
            {needsReview(item.events) && <aside role="alert">{t('Human review needed. Take the dated instructions to both offices and request written clarification before relying on either.','मानव समीक्षा आवश्यक। दोनों कार्यालयों को तारीख सहित निर्देश दिखाकर लिखित स्पष्टीकरण लें।')}</aside>}
            <ol>{item.events.map((event,i) => <li key={i}>{event.date} · {offices(item)[event.side]} · {stages[event.stage][lang]} {event.instruction === 'reuse' && t('Reuse accepted','पुनः उपयोग')} {event.instruction === 'new' && t('Fresh evidence requested','नया प्रमाण')} {event.suffix && '••••' + event.suffix}</li>)}</ol>
            <button type="button" className="mwp-secondary-btn" onClick={() => { const next = { ...plans }; delete next[id]; save(next); }}>{t('Remove handoff','प्रविष्टि हटाएँ')}</button>
          </article>;
        })}
        <button className="mwp-secondary-btn" type="button" disabled={!entries.length} onClick={print}>{t('Print family summary','परिवार सारांश प्रिंट करें')}</button>
      </>}
    </div>
  </details>;
}
