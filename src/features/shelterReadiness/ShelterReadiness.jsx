import { useContext, useEffect, useState } from 'react';
import { LanguageContext } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import { attributes, transports, facilities, sources, capacityConfidence, checkFreshness, matchStatus, reportKinds, reportReasons, states, auditTargets, auditValues, auditConfidence, createCommunityAudit, summarizeCommunityAudits } from './model';
import { shelterText } from './messages';
import './shelterReadiness.css';

function CoordinateMap({ items, label, note }) {
  const points = items.filter(f => Number.isFinite(f.lat) && Number.isFinite(f.lon));
  const minLat = Math.min(...points.map(f => f.lat)) - 0.01;
  const maxLat = Math.max(...points.map(f => f.lat)) + 0.01;
  const minLon = Math.min(...points.map(f => f.lon)) - 0.01;
  const maxLon = Math.max(...points.map(f => f.lon)) + 0.01;
  return <figure className="shelter-map">
    <svg viewBox="0 0 400 180" role="img" aria-label={label}>
      <rect x="32" y="10" width="358" height="145" fill="none" stroke="currentColor" />
      {[1, 2, 3].map(n => <g key={n} stroke="currentColor" opacity=".25">
        <path d={`M ${32 + n * 89.5} 10 V 155 M 32 ${10 + n * 36.25} H 390`} />
      </g>)}
      {points.map(f => <circle key={f.id} cx={32 + (f.lon - minLon) / (maxLon - minLon) * 358}
        cy={155 - (f.lat - minLat) / (maxLat - minLat) * 145} r="4" fill="currentColor">
        <title>{f.name}</title>
      </circle>)}
      <text x="32" y="173" fontSize="10" fill="currentColor">{points.length ? minLon.toFixed(2) + '° E' : ''}</text>
      <text x="390" y="173" textAnchor="end" fontSize="10" fill="currentColor">{points.length ? maxLon.toFixed(2) + '° E' : ''}</text>
    </svg>
    <figcaption>{note}</figcaption>
  </figure>;
}

function LocalCheck({ required, onSave, t }) {
  const [features, setFeatures] = useState({});
  const [transport, setTransport] = useState({});
  const [capacity, setCapacity] = useState('unknown');
  const [time, setTime] = useState('');
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState(false);
  function submit(e) {
    e.preventDefault();
    const stamp = Date.parse(time);
    if (!checked || !Number.isFinite(stamp) || stamp > Date.now()) { setError(true); return; }
    onSave({ attributes: features, transport, authorityChecked: true, capacity: { state: capacity, observedAt: new Date(stamp).toISOString() } });
    setError(false);
  }
  return <details className="shelter-local">
    <summary>{t('confirm')}</summary>
    <form onSubmit={submit}>
      {attributes.map(key => <label key={key}>{t(key)}
        <select value={features[key] === undefined ? 'unknown' : features[key] ? 'yes' : 'no'}
          onChange={e => setFeatures(old => ({ ...old, [key]: e.target.value === 'unknown' ? undefined : e.target.value === 'yes' }))}>
          {['unknown', 'yes', 'no'].map(v => <option key={v} value={v}>{t(v)}</option>)}
        </select>
      </label>)}
      {transports.map(key => <label key={key}>{t(key)}
        <select value={transport[key] === undefined ? 'unknown' : transport[key] ? 'yes' : 'no'}
          onChange={e => setTransport(old => ({ ...old, [key]: e.target.value === 'unknown' ? undefined : e.target.value === 'yes' }))}>
          {['unknown', 'yes', 'no'].map(v => <option key={v} value={v}>{t(v)}</option>)}
        </select>
      </label>)}
      <label>{t('capacity')}<select value={capacity} onChange={e => setCapacity(e.target.value)}>
        {['unknown', 'available', 'full'].map(v => <option key={v} value={v}>{t(v)}</option>)}
      </select></label>
      <label>{t('time')}<input type="datetime-local" value={time} required onChange={e => setTime(e.target.value)} /></label>
      <label><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} /> {t('checkedAuthority')}</label>
      <button type="submit">{t('save')}</button>
      {error && <p role="alert">{t('invalid')}</p>}
      {required.length > 0 && <p>{required.map(t).join(' · ')}</p>}
    </form>
  </details>;
}

export default function ShelterReadiness() {
  const appLanguage = useContext(LanguageContext)?.language || 'en';
  const auth = useOptionalAuth();
  const [language, setLanguage] = useState(appLanguage);
  const t = shelterText(language);
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [required, setRequired] = useState([]);
  const [unknown, setUnknown] = useState(true);
  const [showMap, setShowMap] = useState(true);
  const [checks, setChecks] = useState({});
  const [communityAudits, setCommunityAudits] = useState([]);
  const [auditDraft, setAuditDraft] = useState({ facilityId: facilities[0]?.id || '', target: 'approachRoute', attribute: 'stepFree', value: 'unknown', confidence: 'directObservation', observedAt: '' });
  const [auditMessage, setAuditMessage] = useState('');
  const [online, setOnline] = useState(() => navigator.onLine);
  const [reports, setReports] = useState([]);
  const [queue, setQueue] = useState(null);
  const [facility, setFacility] = useState(facilities[0].id);
  const [kind, setKind] = useState('unverified');
  const [reason, setReason] = useState(reportReasons[0]);
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update); window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  useEffect(() => {
    if (!online) return;
    const controller = new AbortController();
    fetch('/api/shelter-readiness', { signal: controller.signal, cache: 'no-store' })
      .then(r => { if (!r.ok) throw Error(); return r.json(); })
      .then(data => setReports(data.reports || []))
      .catch(() => { if (!controller.signal.aborted) setMessage('error'); });
    return () => controller.abort();
  }, [online]);
  const visible = facilities.filter(f => (!state || f.state === state) && (!district || f.district === district) && required.every(key => {
    const value = (checkFreshness(checks[f.id], now) === 'recent' ? checks[f.id]?.attributes?.[key] : undefined) ?? f.attributes[key];
    return value === true || (unknown && value == null);
  }));
  async function request(method, body, view = '') {
    setBusy(true); setMessage('');
    try {
      const token = view === 'queue' || method === 'PATCH' ? await auth?.getSessionToken?.() : null;
      const response = await fetch('/api/shelter-readiness' + (view ? '?view=' + view : ''), {
        method, cache: 'no-store', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (view === 'queue') setQueue(data.reports);
      else if (method === 'POST') { setConsent(false); setMessage('sent'); }
      else if (method === 'PATCH') { setQueue(old => old.filter(r => r.id !== body.id)); setMessage('sent'); }
    } catch { setMessage('error'); }
    finally { setBusy(false); }
  }
  function recordCommunityAudit(event) {
    event.preventDefault();
    const result = createCommunityAudit(auditDraft);
    if (!result.valid) { setAuditMessage(result.error); return; }
    setCommunityAudits(old => [...old, result.record]);
    setAuditMessage('auditSaved');
  }
  return <main className="shelter-readiness" lang={language}>
    <h1>{t('title')}</h1>
    <p>{t('intro')}</p>
    <p className="shelter-warning"><strong>{t('warning')}</strong></p>
    <p><a href="https://sachet.ndma.gov.in/">{t('authority')}</a> ·
      {' '}<a href="https://www.osdma.org/contact-us/">{t('contact')}</a></p>
    <div className="shelter-controls">
      <label>{t('language')}<select value={language} onChange={e => setLanguage(e.target.value)}>
        <option value="en">English</option><option value="hi">हिन्दी</option><option value="bn">বাংলা</option><option value="ta">தமிழ்</option>
      </select></label>
      <label>{t('state')}<select value={state} onChange={e => { setState(e.target.value); setDistrict(''); }}>
        <option value="">{t('allStates')}</option>{states.map(s => <option key={s}>{s}</option>)}
      </select></label>
      <label>{t('region')}<select value={district} onChange={e => setDistrict(e.target.value)}>
        <option value="">{t('all')}</option><option value="Balasore">Balasore</option><option value="other">{t('otherDistrict')}</option>
      </select></label>
      <fieldset><legend>{t('required')}</legend>
        {attributes.map(key => <label key={key}><input type="checkbox" checked={required.includes(key)}
          onChange={e => setRequired(old => e.target.checked ? [...old, key] : old.filter(k => k !== key))} /> {t(key)}</label>)}
        <label><input type="checkbox" checked={unknown} onChange={e => setUnknown(e.target.checked)} /> {t('showUnknown')}</label>
      </fieldset>
    </div>
    {!online && <p role="status">{t('offline')}</p>}
    <label className="shelter-actions"><input type="checkbox" checked={showMap} onChange={e => setShowMap(e.target.checked)} /> {t('showMap')}</label>
    {showMap && visible.length > 0 && <CoordinateMap items={visible} label={t('map')} note={t('mapNote')} />}
    <section className="shelter-list"><h2>{t('list')}</h2>
      {visible.length === 0 && <p role="status">{t('empty')}</p>}
      {visible.map(f => {
        const check = checks[f.id];
        const result = matchStatus(f, required, check, now);
        const source = sources[f.source];
        return <article key={f.id}>
          <h3>{f.name} · {f.district}, {f.state}</h3>
          <p>{t('official')} · <a href={source.url}>{source.title}</a></p>
          <p>{source.authority} · {t('sourcePeriod')}: {source.period} · {t('checked')}: {source.checked}</p>
          <p><strong>{t('historical')}</strong></p>
        <dl>{attributes.map(key => {
          const shelterAudit = summarizeCommunityAudits(communityAudits, f.id, 'shelter', key);
          const routeAudit = summarizeCommunityAudits(communityAudits, f.id, 'approachRoute', key);
          const auditText = summary => {
            const metadata = summary.lastAuditedAt ? ` · ${t('confidence')}: ${t(summary.confidence)} · ${t('lastAudited')}: ${new Date(summary.lastAuditedAt).toLocaleString(language)}` : '';
            if (summary.status === 'conflicting') return t('conflicting') + metadata;
            if (summary.status === 'communityObservation') return `${t('communityObservation')}: ${t(summary.value)}${metadata}`;
            return t('unverified') + metadata;
          };
          return <div key={key}><dt>{t(key)}</dt><dd>
            <p>{t('official')}: {f.attributes[key] == null ? t('notPublished') : t(f.attributes[key] ? 'yes' : 'no')}</p>
            <p>{t('shelter')}: {auditText(shelterAudit)}</p>
            <p>{t('approachRoute')}: {auditText(routeAudit)}</p>
          </dd></div>;
        })}</dl>
          <p>{t('capacity')}: {t('unknown')}</p>
          <p>{t('transport')}</p>
          <dl>{transports.map(key => <div key={key}><dt>{t(key)}</dt><dd>{t('unknown')}</dd></div>)}</dl>
          {check && <p role="status">{result.readyForFollowUp ? t('ready') :
            t(checkFreshness(check, now) === 'stale' ? 'stale' : 'needsCheck')} ·
            {' '}{t('time')}: {new Date(check.capacity.observedAt).toLocaleString(language)}</p>}
          {check && <p>{t(checkFreshness(check, now))}</p>}
          {check && <p>{t('confirm')}: {attributes.map(k => t(k) + ' ' + t(check.attributes[k] == null ? 'unknown' : check.attributes[k] ? 'yes' : 'no')).join(' · ')}
            {' · '}{transports.map(k => t(k) + ' ' + t(check.transport[k] == null ? 'unknown' : check.transport[k] ? 'yes' : 'no')).join(' · ')}
            {' · '}{t('capacity')}: {t(capacityConfidence(check.capacity) === 'stale' ? 'unknown' : check.capacity.state)}</p>}
          <LocalCheck required={required} t={t} onSave={value => setChecks(old => ({ ...old, [f.id]: value }))} />
        </article>;
      })}
    </section>
    <section className="shelter-audit" aria-labelledby="route-audit-heading">
      <h2 id="route-audit-heading">{t('auditHeading')}</h2>
      <p>{t('auditPrivacy')}</p>
      <p>{t('auditSourceNote')}</p>
      <p>{t('routeSourceNote')} <a href={sources.balasore.evacuationReference} target="_blank" rel="noreferrer">{sources.balasore.title} · {sources.balasore.evacuationSection}</a></p>
      <form onSubmit={recordCommunityAudit}>
        <label>{t('list')}<select value={auditDraft.facilityId} onChange={e => setAuditDraft(old => ({ ...old, facilityId: e.target.value }))}>
          {facilities.map(item => <option key={item.id} value={item.id}>{item.name} · {item.district}, {item.state}</option>)}
        </select></label>
        <label>{t('auditTarget')}<select value={auditDraft.target} onChange={e => setAuditDraft(old => ({ ...old, target: e.target.value }))}>
          {auditTargets.map(value => <option key={value} value={value}>{t(value)}</option>)}
        </select></label>
        <label>{t('attribute')}<select value={auditDraft.attribute} onChange={e => setAuditDraft(old => ({ ...old, attribute: e.target.value }))}>
          {[...attributes, ...transports].map(value => <option key={value} value={value}>{t(value)}</option>)}
        </select></label>
        <label>{t('observedValue')}<select value={auditDraft.value} onChange={e => setAuditDraft(old => ({ ...old, value: e.target.value }))}>
          {auditValues.map(value => <option key={value} value={value}>{t(value)}</option>)}
        </select></label>
        <label>{t('confidence')}<select value={auditDraft.confidence} onChange={e => setAuditDraft(old => ({ ...old, confidence: e.target.value }))}>
          {auditConfidence.map(value => <option key={value} value={value}>{t(value)}</option>)}
        </select></label>
        <label>{t('time')}<input type="datetime-local" required value={auditDraft.observedAt} onChange={e => setAuditDraft(old => ({ ...old, observedAt: e.target.value }))} /></label>
        <button type="submit">{t('recordAudit')}</button>
      </form>
      <p role="status" aria-live="polite">{auditMessage && t(auditMessage)}</p>
      {communityAudits.length ? <ul className="shelter-audit-list">{communityAudits.map((record, index) => {
        const summary = summarizeCommunityAudits(communityAudits, record.facilityId, record.target, record.attribute);
        const item = facilities.find(f => f.id === record.facilityId);
        return <li key={`${record.facilityId}-${record.target}-${record.attribute}-${record.observedAt}-${index}`}>
          <strong>{item?.name}</strong> · {t(record.target)} · {t(record.attribute)}: {t(record.value)} · {t(record.confidence)} · {t('lastAudited')}: {new Date(record.observedAt).toLocaleString(language)} · {summary.status === 'conflicting' ? t('conflicting') : t('communityObservation')}
        </li>;
      })}</ul> : <p>{t('noAudit')}</p>}
      <p>{t('reportCorrectionNote')}</p>
    </section>
    <button type="button" className="shelter-actions" onClick={() => window.print()}>{t('print')}</button>
    <section className="shelter-actions"><h2>{t('observations')}</h2>
      <p>{t('unverified')} · {t('historical')}</p>
      {reports.length ? <ul>{reports.map(r => <li key={r.id}>
        {facilities.find(f => f.id === r.facilityId)?.name} · {t(r.kind)} · {t(r.reason)} · {r.reviewedAt?.slice(0, 10)}
      </li>)}</ul> : <p>{t('none')}</p>}
    </section>
    <section className="shelter-actions"><h2>{t('report')}</h2>
      <form onSubmit={e => { e.preventDefault(); if (consent) request('POST', { facilityId: facility, kind, reason, consent }); }}>
        <label>{t('list')}<select value={facility} onChange={e => setFacility(e.target.value)}>
          {facilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
        <label>{t('kind')}<select value={kind} onChange={e => setKind(e.target.value)}>
          {reportKinds.map(k => <option key={k} value={k}>{t(k)}</option>)}</select></label>
        <label>{t('report')}<select value={reason} onChange={e => setReason(e.target.value)}>
          {reportReasons.map(k => <option key={k} value={k}>{t(k)}</option>)}</select></label>
        <label><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> {t('consent')}</label>
        <button disabled={!consent || busy || !online}>{t('send')}</button>
      </form>
      {reason === 'unsafeFacility' && <p><a href="https://sachet.ndma.gov.in/">{t('authority')}</a> · {t('warning')}</p>}
    </section>
    {auth?.user?.role === 'admin' && <section className="shelter-actions"><h2>{t('review')}</h2>
      <button disabled={busy || !online} onClick={() => request('GET', null, 'queue')}>{t('load')}</button>
      {queue && (queue.length ? queue.map(r => <article key={r.id}>
        {facilities.find(f => f.id === r.facilityId)?.name} · {t(r.kind)} · {t(r.reason)}
        {' · '}{r.status === 'escalated' ? t('escalated') : t('review')}
        {r.status === 'escalated' && <p><a href="https://www.osdma.org/contact-us/">{t('contact')}</a></p>}
        {['approved', 'rejected', 'escalated'].map(decision => <button key={decision} disabled={busy}
          onClick={() => request('PATCH', { id: r.id, decision })}>{t(decision)}</button>)}
      </article>) : <p>{t('queueEmpty')}</p>)}
    </section>}
    <p role="status">{message && t(message)}</p>
  </main>;
}
