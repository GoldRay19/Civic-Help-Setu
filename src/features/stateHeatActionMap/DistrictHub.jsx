import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useOptionalAuth } from '../../context/AuthContext';
import { safeHttpUrl } from '../../utils/safeContent';
import { NATIONAL_OFFICIAL_LINKS } from './catalog';
import { checked, directory, findRelief, hoursPattern, issues, nextStage, stages, stale } from './coordination';
import './workspace.css';
import './district.css';

const endpoint = '/api/heat-relief-observations?coordination=1';
const advisory = NATIONAL_OFFICIAL_LINKS.find(item => item.id === 'ncdc-heat');
const categories = {
  cooling_centre: ['Cooling centre', 'शीतल केंद्र'],
  drinking_water_point: ['Water point', 'पेयजल केंद्र'],
  health_heat_helpdesk: ['Health facility', 'स्वास्थ्य सुविधा'],
  shaded_rest_stop: ['Shade and rest', 'छायादार विश्राम स्थल'],
  public_relief_building: ['Public relief', 'सार्वजनिक राहत'],
};
const statusNames = { unknown: ['Unconfirmed', 'अपुष्ट'], ...issues };
const labels = (options, t) => Object.entries(options).map(([id, pair]) =>
  <option key={id} value={id}>{t(...pair)}</option>);

function EmergencyCard({ t, district }) {
  const advice = t(
    'Dizziness, cramps or weakness during heat need attention. Confusion, fainting or loss of consciousness can signal danger. Call 112 immediately for emergency help. Move to shade if safe and stay with the person.',
    'गर्मी में चक्कर, ऐंठन या कमजोरी पर ध्यान दें। भ्रम या बेहोशी खतरे के संकेत हो सकते हैं। आपात सहायता के लिए तुरंत 112 मिलाएँ। सुरक्षित हो तो छाया में जाएँ और व्यक्ति के साथ रहें।');
  const support = t(
    'Check on older neighbours and people who need accessible transport. Help outdoor workers find shade, water and rest breaks. Confirm step-free access before travelling.',
    'बुज़ुर्ग पड़ोसियों और सुलभ परिवहन चाहने वालों की ख़बर लें। बाहर काम करने वालों के लिए छाया, पानी और आराम की व्यवस्था करें। निकलने से पहले बिना सीढ़ी के प्रवेश की पुष्टि करें।');
  const title = t('Heat emergency card', 'गर्मी में आपात सहायता कार्ड');
  const contacts = directory.filter(site => site.id.endsWith('-eoc') && (!district || district === site.district));
  const text = [title, advice, support, advisory.url, checked,
    ...contacts.map(site => [site.district, site.name, site.sourceUrl, site.verifiedAt].join(' · '))].join('\n');
  return (
    <aside className="heat-banner heat-banner--emergency heat-print">
      <h2>{title} · <a href="tel:112">112</a></h2>
      <p>{advice}</p><p>{support}</p>
      <p><a href={advisory.url}>{advisory.label[t('en', 'hi')]}</a> · {t('Checked', 'जाँच')} {checked}</p>
      {contacts.map(site => <p key={site.id}><a href={site.sourceUrl}>{site.district} · {site.name}</a> · {site.verifiedAt}</p>)}
      <button onClick={() => window.print()}>{t('Print card', 'कार्ड छापें')}</button>{' '}
      <a download="heat-help.txt" href={'data:text/plain;charset=utf-8,' + encodeURIComponent(text)}>{t('Save offline card', 'ऑफ़लाइन कार्ड सहेजें')}</a>
    </aside>
  );
}

function Review({ report, send, t, busy }) {
  const stage = nextStage[report.stage];
  if (!stage) return null;
  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    send({ site: report.site, issue: report.issue, revision: report.revision, stage,
      evidence: data.get('evidence'), nextUpdate: data.get('update') ? new Date(data.get('update')).toISOString() : null,
      acknowledged: data.has('ack') });
  }
  return (
    <form onSubmit={submit}>
      {stage === 'verified' && <label>{t('Official evidence URL (.gov.in or .nic.in)', 'सरकारी प्रमाण का लिंक')}
        <input type="url" name="evidence" required /></label>}
      {stage === 'referred' && <>
        <label>{t('Next public update (device time)', 'अगली सूचना (स्थानीय समय)')}<input type="datetime-local" name="update" required /></label>
        <label><input type="checkbox" name="ack" /> {t('Department acknowledged', 'विभाग ने पुष्टि की')}</label>
      </>}
      <button disabled={busy}>{t('Move to', 'अगला चरण')} · {t(...stages[stage])}</button>
      {stage === 'verified' && <button disabled={busy} type="button" onClick={() => send({
        site: report.site, issue: report.issue, revision: report.revision, stage: 'rejected',
      })}>{t('Reject', 'अस्वीकार')}</button>}
    </form>
  );
}

export default function DistrictHub() {
  const auth = useOptionalAuth();
  const [hindi, setHindi] = useState(false);
  const t = (en, hi) => hindi ? hi : en;
  const [compact, setCompact] = useState(false);
  const [filters, setFilters] = useState({});
  const [reports, setReports] = useState([]);
  const [phase, setPhase] = useState('loading');
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch(endpoint, { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.reports) || data.reports.some(report =>
          !Object.hasOwn(stages, report.stage) || !Object.hasOwn(issues, report.issue) ||
          !directory.some(item => item.id === report.site))) throw Error();
        if (active) {
          setReports(data.reports);
          setNow(Date.now);
          setPhase('ready');
        }
      } catch {
        if (active) {
          setReports([]);
          setPhase('error');
        }
      }
    }
    load();
    return () => { active = false; };
  }, [refresh]);

  async function send(body) {
    setBusy(true);
    setMessage('');
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (body.stage !== 'submitted') headers.Authorization = 'Bearer ' + await auth.getSessionToken();
      const response = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(body) });
      const { report } = await response.json();
      if (!response.ok || !report) throw Error();
      setReports(previous => [report, ...previous.filter(r => r.site !== report.site || r.issue !== report.issue)]);
      setNow(Date.now);
      setMessage(t('Saved', 'सहेजा गया') + ' · ' + t(...stages[report.stage]));
    } catch {
      setMessage(t('Could not confirm this change. Refresh to check for an existing case or a permission issue.',
        'बदलाव की पुष्टि नहीं हुई। पहले से दर्ज मामले या अनुमति की जाँच करें।'));
    } finally { setBusy(false); }
  }

  const places = directory.filter(site => !filters.district || site.district === filters.district);
  const sites = findRelief(filters, reports, now);
  const cases = reports.filter(report => places.some(site => site.id === report.site &&
    (!filters.ward || site.wardOrVillage === filters.ward)))
    .sort((a, b) => Number(Boolean(nextStage[b.stage])) - Number(Boolean(nextStage[a.stage])) ||
      b.updatedAt.localeCompare(a.updatedAt));
  const options = key => [...new Set((key === 'district' ? directory : places).map(site => site[key]).filter(Boolean))]
    .map(name => <option key={name}>{name}</option>);
  function filter(key, label, children) {
    return <label>{label}<select value={filters[key] || ''} onChange={event => setFilters({
      ...filters, [key]: event.target.value, ...(key === 'district' && { ward: '' }),
    })}><option value="">{t('All', 'सभी')}</option>{children}</select></label>;
  }
  return (
    <div lang={t('en', 'hi')} className={'heat-hub-root heat-hub-container district-heat' + (compact ? ' compact' : '')}>
      <div className="heat-top-bar">
        <Link to="/learn">{t('All learning tools', 'सभी उपकरण')}</Link>
        <button onClick={() => setHindi(!hindi)}>{t('हिन्दी', 'English')}</button>
        <label><input type="checkbox" checked={compact} onChange={e => setCompact(e.target.checked)} /> {t('Low bandwidth', 'कम डेटा')}</label>
      </div>
      <h1>{t('District heatwave support', 'ज़िला गर्मी राहत')}</h1>
      <EmergencyCard t={t} district={filters.district} />
      <section className="heat-filters-card">
        <h2>{t('Find local services', 'स्थानीय सेवाएँ')}</h2>
        <p>{t('Uttar Pradesh · Dated records only. Old listings may have closed. Check with the authority before travelling.',
          'उत्तर प्रदेश · पुरानी सेवाएँ बंद हो सकती हैं। जाने से पहले विभाग से पुष्टि करें।')}</p>
        <div className="heat-filters-grid">
          {filter('district', t('District', 'ज़िला'), options('district'))}
          {filter('ward', t('Ward or village', 'वार्ड या गाँव'), options('wardOrVillage'))}
          {filter('type', t('Service', 'सेवा'), labels(categories, t))}
          {filter('access', t('Listed access', 'दर्ज सुविधाएँ'), labels({
            wheelchairAccessible: ['Wheelchair access', 'व्हीलचेयर प्रवेश'], seatingAvailable: ['Seating', 'बैठने की जगह'],
            restroomAvailable: ['Toilet', 'शौचालय'],
          }, t))}
          {filter('hours', t('Listed hours', 'दर्ज समय'), labels({
            day: ['24 hours', '24 घंटे'], scheduled: ['Set hours', 'निर्धारित समय'], unknown: statusNames.unknown,
          }, t))}
          {filter('status', t('Current status', 'वर्तमान स्थिति'), labels(statusNames, t))}
        </div>
        <button onClick={() => setFilters({})}>{t('Reset filters', 'फ़िल्टर हटाएँ')}</button>
        <button disabled={busy || phase === 'loading'} onClick={() => { setPhase('loading'); setRefresh(refresh + 1); }}>
          {t('Refresh reports', 'रिपोर्ट फिर देखें')}</button>
        <p role="status">{phase === 'loading' ? t('Loading reports…', 'रिपोर्ट लोड हो रही हैं…') :
          phase === 'error' ? t('Review service unavailable. Check official sources. Retry with Refresh reports.', 'समीक्षा सेवा अनुपलब्ध। सरकारी स्रोत देखें।') :
            t('Reports are public. No personal details are collected. This does not contact emergency services.', 'रिपोर्ट सार्वजनिक है। निजी विवरण नहीं लिए जाते। यह आपात सेवा नहीं है।')}</p>
      </section>
      <p role="status">{message}</p>
      <a href="#heat-cases">{t('Review unresolved gaps and updates', 'लंबित समस्याएँ और सूचना देखें')}</a>
      {!sites.length && <p>{t('No matching services. Try broader filters.', 'कोई सेवा नहीं मिली। फ़िल्टर बदलें।')}</p>}
      <div className="heat-cards-grid">
        {sites.map(site => <article key={site.id} className="heat-record-card">
          <strong>{site.district} · {site.wardOrVillage || t('District-wide', 'पूरा ज़िला')}</strong>
          <h3>{site.name}</h3>
          <p>{t(...categories[site.facilityType])} · {t('Current status', 'वर्तमान स्थिति')} — {t(...statusNames[site.status])}</p>
          {site.updates.map(r => <p key={r.issue}><a href={safeHttpUrl(r.evidence)}>{t('Confirmed update', 'पुष्ट सूचना')} · {t(...issues[r.issue])} {r.hours}</a> · {r.confirmedAt}</p>)}
          <strong>{site.outdated ? t('Stale listing', 'पुरानी जानकारी') : t('Directory entry only', 'केवल सूची')}
            {!site.listed && t(' · Unverified site. Do not rely on these details for travel.', ' · अपुष्ट स्थान। जाने से पहले पुष्टि करें।')}</strong>
          <p>{t('Recorded hours', 'दर्ज समय')} · {site.hours || '—'} · {t('Wheelchair access', 'व्हीलचेयर प्रवेश')} ·
            {site.accessibility?.wheelchairAccessible ? t('Listed', 'दर्ज') : t('Confirm first', 'पहले पूछें')}</p>
          {!compact && <p>{site.address} {site.nominalCapacity && t('Historical capacity', 'पुरानी दर्ज क्षमता') + ' · ' + site.nominalCapacity}</p>}
          <p><a href={safeHttpUrl(site.sourceUrl)}>{site.responsibleAuthority}</a> · {site.listed ? t('Last checked', 'अंतिम जाँच') : t('Prior check, unverified', 'पूर्व जाँच, अपुष्ट')} {site.verifiedAt}</p>
          <details><summary>{t('Report a service gap', 'समस्या दर्ज करें')}</summary>
            <form onSubmit={event => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              if (data.get('issue') === 'hours' && !hoursPattern.test(data.get('hours'))) {
                setMessage(t('Enter changed hours in HH:MM-HH:MM format.', 'बदला समय HH:MM-HH:MM में लिखें।'));
                event.currentTarget.elements.hours.focus();
                return;
              }
              send({ site: site.id, issue: data.get('issue'), hours: data.get('hours'), stage: 'submitted' });
            }}>
              <label>{t('Community report · unverified', 'सामुदायिक रिपोर्ट · अपुष्ट')}
                <select required name="issue"><option value="">{t('Choose issue', 'समस्या चुनें')}</option>{labels(issues, t)}</select>
              </label>
              <label>{t('For changed hours only · IST (09:00-17:00)', 'केवल बदला समय · IST (09:00-17:00)')}
                <input name="hours" pattern={hoursPattern.source} placeholder="09:00-17:00" /></label>
              <button disabled={busy || phase !== 'ready'}>{t('Submit for review', 'समीक्षा हेतु भेजें')}</button>
            </form>
          </details>
        </article>)}
      </div>
      <section aria-labelledby="heat-cases">
        <h2 id="heat-cases">{t('Service gaps and escalation by area', 'क्षेत्र की समस्याएँ और कार्रवाई')}</h2>
        {phase === 'ready' && !cases.length && <p>{t('No reports for this area.', 'इस क्षेत्र की कोई रिपोर्ट नहीं है।')}</p>}
        {cases.map(r => <article key={r.site + r.issue + r.revision} className="heat-record-card">
          <h3>{directory.find(s => s.id === r.site).name} · {t(...issues[r.issue])} {r.hours}</h3>
          <p>{t('Community report', 'सामुदायिक रिपोर्ट')} · {r.submittedAt} · <strong>{t(...stages[r.stage])}</strong> · {r.updatedAt}</p>
          {r.evidence ? <p><a href={safeHttpUrl(r.evidence)}>{t('Review source', 'समीक्षा स्रोत')}</a> · {r.confirmedAt}</p> :
            <strong>{t('Unverified', 'अपुष्ट')}</strong>}
          {stale(r.confirmedAt || r.submittedAt, now) && <strong> · {t('Stale', 'पुरानी जानकारी')}</strong>}
          <p>{r.department} · {r.acknowledged ? t('Acknowledged', 'प्राप्ति पुष्ट') : t('Acknowledgement unconfirmed', 'प्राप्ति अपुष्ट')}</p>
          {nextStage[r.stage] && <p>{t('Next public update', 'अगली सार्वजनिक सूचना')} · {r.nextUpdate || t('Not announced', 'घोषित नहीं')}
            {Date.parse(r.nextUpdate) < now && <strong> · {t('Update overdue', 'सूचना लंबित')}</strong>}</p>}
          {auth?.user?.role === 'admin' && !auth.isDemoMode && <Review report={r} send={send} busy={busy} t={t} />}
        </article>)}
      </section>
    </div>
  );
}
