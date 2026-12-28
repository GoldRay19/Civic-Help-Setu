import { useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { stages } from './catalog';
import { applicable, citation, directory, matches, reasons } from './model';

const defaults = { query: '', type: '', kind: '', sort: 'alpha' };

function Review({ row, review, lang, t, submit, reload }) {
  const auth = useOptionalAuth();
  const admin = auth?.user?.isClerk && auth.user.role === 'admin' ? auth : null;
  const [reason, setReason] = useState('broken');
  const [checked, setChecked] = useState(false);
  const [message, setMessage] = useState('');
  const busy = message === 'saving';
  async function send(action) {
    setMessage('saving');
    try {
      await submit(row, review.revision, action, action === 'publish' ? 'verified' : reason, admin);
      setMessage(action === 'submit' ? 'sent' : 'decided');
      setChecked(false);
    } catch { setMessage('denied'); }
  }
  return <details>
    <summary>{t('report')}</summary>
    <p>{t('submitHelp')}</p>
    <label>{t('reason')}
      <select disabled={busy} value={reason} onChange={e => { setReason(e.target.value); setMessage(''); }}>
        {reasons.map(key => <option key={key} value={key}>{t(key)}</option>)}
      </select>
    </label>
    <button disabled={busy} onClick={() => send('submit')}>{t('send')}</button>
    {admin && <>
      {review.publication === 'withheld' && <p><strong>{t('preview')}</strong> · {row[lang]}</p>}
      <label><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} /> {t('verify')}</label>
      <button disabled={!checked || busy} onClick={() => send('publish')}>{t('approve')}</button>
      <button disabled={busy} onClick={() => send('withhold')}>{t('hold')}</button>
    </>}
    <p role="status">{message && t(message)}</p>
    {message === 'denied' && <button onClick={reload}>{t('retry')}</button>}
  </details>;
}

export function Original({ row }) {
  return <a lang="en" target="_blank" rel="noopener noreferrer" href={row.source.url}>{row.source.title} ↗</a>;
}

export default function Directory({ city, lang, day, t, reviews, status, reload, submit }) {
  const [filters, setFilters] = useState(defaults);
  const rows = matches(city ? applicable(directory.records, city) : directory.records, filters, reviews);
  const field = key => ({
    value: filters[key],
    onChange: e => setFilters({ ...filters, [key]: e.target.value }),
  });
  return <section aria-labelledby="bc-directory">
    <h2 id="bc-directory">{t('directory')}</h2>
    <p>{t('matching')} {t('translations')}</p>
    <div className="bc-grid">
      <label>{t('search')}<input type="search" maxLength={80} autoComplete="off" {...field('query')} /></label>
      <label>{t('type')}<select {...field('type')}>
        <option value="">{t('all')}</option>
        {stages.map(key => <option key={key} value={key}>{t(key)}</option>)}
      </select></label>
      <label>{t('kind')}<select {...field('kind')}>
        <option value="">{t('all')}</option>
        {['law', 'guidance', 'municipal'].map(key => <option key={key} value={key}>{t(key)}</option>)}
      </select></label>
      <label>{t('sort')}<select {...field('sort')}>
        <option value="alpha">{t('alpha')}</option><option value="checked">{t('checked')}</option>
      </select></label>
    </div>
    <button onClick={() => setFilters(defaults)}>{t('reset')}</button>
    <button disabled={['loading', 'offline'].includes(status)} onClick={reload}>{t('retry')}</button>
    <p role="status">{status && t(status)} {rows.length ? t('count') + ' · ' + rows.length : t('empty')}</p>
    <div className="bc-cards">{rows.map(row => {
      const review = reviews[row.id];
      const info = citation(row, review, day, t);
      return <article key={row.id}>
        <strong>{t(row.kind)}</strong>
        <h3><Original row={row} /></h3>
        <p>{info.meta}</p>
        <b>{info.status}</b>
        {review?.publication !== 'withheld' && <p>{row[lang]}</p>}
        {review && (!status || status === 'partial') &&
          <Review {...{ row, review, lang, t, submit, reload }} />}
      </article>;
    })}</div>
  </section>;
}
