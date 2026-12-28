import { useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { jurisdictions, kinds, reasons, search, citation } from './catalog';
import { records } from './reviews';

const defaults = { area: '', query: '', kind: '', sort: 'name' };
const areas = [...new Set(records.map(r => jurisdictions[r.office].area))];

function Review({ r, review, change, reload, t, lang }) {
  const auth = useOptionalAuth();
  const admin = auth?.user?.isClerk && auth.user.role === 'admin' ? auth : null;
  const [reason, setReason] = useState('broken');
  const [confirmed, setConfirmed] = useState(false);
  const [message, setMessage] = useState('');
  const busy = message === 'busy';
  async function act(action) {
    setMessage('busy');
    try {
      await change(r, review.revision, action, action === 'approve' ? 'checked' : reason, admin);
      setConfirmed(false);
      setMessage('sent');
    } catch { setMessage('invalidReview'); }
  }

  return <details>
    <summary>{t('report')}</summary>
    <p>{t('reportHelp')}</p>
    <label>{t('reason')}
      <select value={reason} onChange={e => { setReason(e.target.value); setMessage(''); }} disabled={busy}>
        {reasons.map(k => <option key={k} value={k}>{t(k)}</option>)}
      </select>
    </label>
    <button disabled={busy} onClick={() => act('report')}>{t('send')}</button>
    {admin && <>
      {review.state === 'withheld' && <p><strong>{t('preview')}</strong> · {r[lang]}</p>}
      <label><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> {t('verify')}</label>
      <button disabled={busy || !confirmed} onClick={() => act('approve')}>{t('approve')}</button>
      <button disabled={busy} onClick={() => act('withhold')}>{t('hold')}</button>
    </>}
    <div role="status">{message && t(message)}</div>
    {message === 'invalidReview' && <button onClick={reload}>{t('retry')}</button>}
  </details>;
}

export function Directory({ reviews, status, reload, change, lang, day, t }) {
  const [filters, setFilters] = useState(defaults);
  const results = search(records, filters);
  const field = key => ({
    value: filters[key],
    onChange: e => setFilters({ ...filters, [key]: e.target.value }),
  });
  return <section aria-labelledby="la-sources">
    <h2 id="la-sources">{t('directory')}</h2>
    <p>{t('matching')} {t('dateHelp')}</p>
    <div className="la-grid">
      <label>{t('query')}<input type="search" maxLength={80} {...field('query')} /></label>
      <label>{t('area')}<select {...field('area')}>
        <option value="">{t('all')}</option>
        {areas.map(a => <option key={a}>{a}</option>)}
      </select></label>
      <label>{t('kind')}<select {...field('kind')}>
        <option value="">{t('all')}</option>
        {kinds.map(k => <option value={k} key={k}>{t(k)}</option>)}
      </select></label>
      <label>{t('sort')}<select {...field('sort')}>
        <option value="name">{t('name')}</option><option value="date">{t('date')}</option>
      </select></label>
    </div>
    <button onClick={() => setFilters(defaults)}>{t('reset')}</button>
    <button disabled={['loading', 'offline'].includes(status)} onClick={reload}>{t('retry')}</button>
    <p role="status">{status && t(status)} {results.length ? t('matches') + ' · ' + results.length : t('zero')}</p>
    <div className="la-cards">{results.map(r => {
      const review = reviews[r.id];
      const info = citation(r, review, day, t);
      return <article key={r.id}>
        <h3 lang="en"><a href={r.url} target="_blank" rel="noopener noreferrer">{r.title} ↗</a></h3>
        <p>{info.metadata}</p>
        {info.status && <strong>{info.status}</strong>}
        {review?.state !== 'withheld' && <p>{r[lang]}</p>}
        {review && (!status || status === 'partial') &&
          <Review r={r} review={review} change={change} reload={reload} t={t} lang={lang} />}
      </article>;
    })}</div>
  </section>;
}
