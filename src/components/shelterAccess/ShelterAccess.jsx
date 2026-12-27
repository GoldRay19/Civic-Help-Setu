import Directory from '../../features/reliefCamps/Directory';
import { useEffect, useState } from 'react';
import { sites, needs, concerns, plan, contacts, state, matches } from './model';
import './access.css';

const labels = {
  unknown: ['Availability unknown','उपलब्धता अज्ञात'],
  stale: ['Stale check • availability unknown','पुरानी जाँच • उपलब्धता अज्ञात'],
  available: ['Recently confirmed places','हाल में पुष्टि किए गए स्थान'],
  full: ['No spaces at last check','पिछली जाँच में जगह नहीं'],
  yes: ['Yes','हाँ'], no: ['No','नहीं'], unsure: ['Unknown','अज्ञात'],
};

function Report({ site, lang }) {
  const [status, setStatus] = useState('');
  const t = (a,b) => lang ? b : a;
  async function report(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setStatus('sending');
    try {
      const response = await fetch('/api/shelter-access', {
        method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ site, origin: form.get('origin'), concern: form.get('concern') }),
      });
      if (response.status !== 201 || !(await response.json()).pending) throw Error();
      setStatus('pending');
    } catch { setStatus('failed'); }
  }
  return <details>
    <summary>{t('Flag a concern for private review','निजी समीक्षा के लिए सूचना दें')}</summary>
    <p>{t('Only site, reporter category and concern are sent. This does not dispatch help.','केवल केंद्र, श्रेणी और चिंता भेजी जाएगी। इससे मदद नहीं भेजी जाती।')}</p>
    <form onSubmit={report}>
      <label>{t('Source','स्रोत')}<select name="origin"><option value="community">{t('Community report','सामुदायिक रिपोर्ट')}</option><option value="volunteer">{t('Volunteer observation','स्वयंसेवक का अवलोकन')}</option></select></label>
      <label>{t('Concern','चिंता')}<select required name="concern"><option value="">{t('Choose','चुनें')}</option>
        {Object.entries(concerns).map(([id,label]) => <option key={id} value={id}>{label[lang]}</option>)}</select></label>
      <button disabled={status === 'sending' || status === 'pending'}>{t('Send for review','समीक्षा के लिए भेजें')}</button>
    </form>
    <p role="status">{status === 'pending' ? t('Pending private review','निजी समीक्षा लंबित') : status === 'failed' && t('Receipt unconfirmed. Check connection.','पुष्टि नहीं हुई। कनेक्शन जाँचें।')}</p>
  </details>;
}

export default function ShelterAccess() {
  const [camps, toggle] = useState(false);
  return <>
    <div className="container shelter-access">
      <button aria-pressed={camps} onClick={() => toggle(!camps)}>
        {camps ? 'Back to shelter access / वापस' : 'Relief camps and supplies / राहत शिविर'}
      </button>
    </div>
    {camps ? <Directory /> : <AccessChecks />}
  </>;
}

function AccessChecks() {
  const [lang, setLang] = useState(0);
  const [filters, setFilters] = useState([]);
  const [map, setMap] = useState(false);
  const [checks, update] = useState({});
  const [status, change] = useState('loading');
  const [now, tick] = useState(Date.now);
  const [refresh, reload] = useState(0);
  const t = (a,b) => lang ? b : a;
  useEffect(() => {
    const controller = new AbortController();
    const timer = setInterval(() => tick(Date.now()), 10000);
    const invalidate = () => { controller.abort(); update({}); change('error'); };
    window.addEventListener('offline', invalidate);
    const poll = setTimeout(() => reload(value => value + 1), 60000);
    fetch('/api/shelter-access', { cache: 'no-store', credentials: 'omit', signal: controller.signal })
      .then(async res => {
        if (!res.ok) throw Error();
        const data = await res.json();
        if (!data.checks) throw Error();
        if (!controller.signal.aborted) { update(data.checks); change('ready'); tick(Date.now()); }
      }).catch(() => {
        if (!controller.signal.aborted) { update({}); change('error'); }
      });
    return () => { controller.abort(); clearInterval(timer); clearTimeout(poll); window.removeEventListener('offline', invalidate); };
  }, [refresh]);

  const ids = Object.keys(sites).filter(id => !filters.length || matches(checks[id], filters, now));
  return <div className="container section shelter-access" lang={lang ? 'hi' : 'en'}>
    <button onClick={() => setLang(1 - lang)}>{t('हिन्दी','English')}</button>
    <h1>{t('Emergency shelter access • Balasore, Odisha','आपातकालीन आश्रय • बालासोर, ओडिशा')}</h1>
    <aside><strong>{t('Before travelling, confirm opening, vacancies, your needs and a safe transport route with emergency authorities.','जाने से पहले अधिकारियों से केंद्र खुलने, जगह, सुविधाओं और सुरक्षित मार्ग की पुष्टि करें।')}</strong>
      {' '}<a href={contacts} target="_blank" rel="noreferrer">{t('OSDMA emergency contacts','OSDMA आपातकालीन संपर्क')}</a></aside>
    <p>{t('Selected sites from the 2025–26 district plan. Listings do not establish opening. Staff checks with district authorities expire after 30 minutes. Community reports stay private.','2025–26 जिला योजना के चयनित स्थल। सूची में होना खुले होने की पुष्टि नहीं है। अधिकारियों से जाँच 30 मिनट बाद पुरानी मानी जाती है। रिपोर्ट निजी रहती हैं।')}</p>
    <fieldset><legend>{t('Only show recent vacancies meeting every selection','सभी चुनी सुविधाओं वाले हाल में पुष्ट खाली स्थान')}</legend>
      {Object.entries(needs).map(([id, label]) => <label key={id}><input type="checkbox" checked={filters.includes(id)}
        onChange={e => setFilters(e.target.checked ? [...filters,id] : filters.filter(key => key !== id))} /> {label[lang]}</label>)}
      <button onClick={() => setFilters([])}>{t('Clear filters','फ़िल्टर हटाएँ')}</button>
    </fieldset>
    <button onClick={() => { change('loading'); update({}); reload(refresh + 1); }}>{t('Refresh checks','जाँच अपडेट करें')}</button>
    <button aria-pressed={map} onClick={() => setMap(!map)}>{t('Site map','स्थल मानचित्र')}</button>
    <button onClick={() => window.print()}>{t('Print list','सूची प्रिंट करें')}</button>
    <p role="status">{status === 'loading' ? t('Checking…','जाँच जारी…') : status === 'error' ? t('Checks unavailable. Only the static directory is available.','जाँच उपलब्ध नहीं। केवल निर्देशिका उपलब्ध है।') : ''}
      {' '}{ids.length ? t('Sites shown','दिखाए स्थल') + ' · ' + ids.length : t('No verified match. Clear filters and ask the authority.','कोई पुष्ट मिलान नहीं। फ़िल्टर हटाकर अधिकारी से पूछें।')}</p>
    {map && ids.length > 0 && <figure>
      <svg viewBox="0 0 300 220" role="img" aria-label={t('Public facilities numbered as in list, north up','सूची क्रम के अनुसार केंद्र, उत्तर ऊपर')}>
        {ids.map((id,i) => <g key={id} transform={'translate(' + ((sites[id].lon-86.73)*1600) + ',' + ((21.45-sites[id].lat)*1040) + ')'}>
          <circle r="14" fill="currentColor"/><text textAnchor="middle" y="5" fill="var(--bg-surface)">{i+1}</text></g>)}
      </svg><figcaption>{t('Relative positions • north up • not for navigation','सापेक्ष स्थान • उत्तर ऊपर • मार्गदर्शन हेतु नहीं')}</figcaption>
    </figure>}
    {ids.map((id,i) => {
      const item = sites[id];
      const check = checks[id];
      const confidence = state(check, now);
      const current = ['available','full'].includes(confidence);
      return <article key={id}>
        <h2>{i+1}. {item.name}</h2>
        <a href={plan + item.page} target="_blank" rel="noreferrer">{t('District plan • PDF page','जिला योजना • PDF पृष्ठ')} {item.page}</a>
        <p><strong>{labels[confidence][lang]} {current && ' · ' + check.spaces}</strong></p>
        {confidence !== 'unknown' && <p>{t('Staff check with district authority','जिला अधिकारी से जाँच')} · {new Date(check.checked).toISOString()}</p>}
        <dl>{Object.entries(needs).map(([key,label]) => <div key={key}><dt>{label[lang]}</dt><dd>{labels[current && check.features[key] !== 'unknown' ? check.features[key] : 'unsure'][lang]}</dd></div>)}</dl>
        <Report site={id} lang={lang} />
      </article>;
    })}
  </div>;
}
