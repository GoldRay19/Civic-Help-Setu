import { useRef, useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { istDay } from '../../services/issue2356ScholarshipAlertService';
import { translator } from './copy';
import { directory } from './model';
import { useReviews } from './reviews';
import Directory from './Directory';
import Worksheet from './Worksheet';
import './navigator.css';

const cities = [...new Set(directory.records.filter(r => r.kind === 'municipal').map(r => r.jurisdiction))].sort();

function Session({ lang, setLang, data, day }) {
  const [city, setCity] = useState('');
  const [pending, setPending] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [version, setVersion] = useState(0);
  const location = useRef(null);
  const t = translator(lang);

  function reset(next) {
    setCity(next);
    setPending(null);
    setDirty(false);
    setVersion(n => n + 1);
    location.current.focus();
  }

  return <div className="bc-navigator" lang={lang}>
    <div className="bc-intro">
      <button onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')} lang={lang === 'hi' ? 'en' : 'hi'}>
        {lang === 'hi' ? 'English' : 'हिन्दी'}
      </button>
      <h1>{t('heading')}</h1>
      <p>{t('limits')}</p>
      <label>{t('city')}
        <select ref={location} value={city} onChange={e => {
          const next = e.target.value;
          if (!dirty) reset(next);
          else setPending(next === city ? null : next);
        }}>
          <option value="">{t('other')}</option>
          {cities.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <p>{t('scope')}</p>
      {pending !== null && <div role="alert">
        <button onClick={() => reset(pending)}>{t('switchCity')} · {pending || t('other')}</button>
        <button onClick={() => { setPending(null); location.current.focus(); }}>{t('cancel')}</button>
      </div>}
      <nav aria-label={t('heading')}>
        <a href="#bc-directory">{t('directory')}</a>
        <a href="#bc-check">{t('worksheet')}</a>
        <a href="#bc-log">{t('timeline')}</a>
      </nav>
    </div>
    <Directory {...data} {...{ city, lang, t, day }} />
    <div className="bc-private" onChangeCapture={() => setDirty(true)}>
      <Worksheet key={version} reviews={data.reviews} status={data.status} clear={() => reset(city)} {...{ city, day, t }} />
    </div>
  </div>;
}

export default function Navigator() {
  const auth = useOptionalAuth();
  const [lang, setLang] = useState('en');
  const [day] = useState(() => istDay(new Date()));
  const data = useReviews();
  return <Session key={auth?.user?.id || 'guest'} {...{ lang, setLang, day, data }} />;
}
