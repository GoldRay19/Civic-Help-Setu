import { useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { LanguageContext } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import { guidance, searchRecords, records, lookup, reasons, topics } from './catalog';
import { blank, freshness, results, restoreDraft, saveDraft, stages, summary, transition, validCase } from './case';
import ReviewQueue from './ReviewQueue';
import './records.css';

const labels = {
  permission: ['Permission', 'अनुमति'], plantation: ['Plantation', 'वृक्षारोपण'], inspection: ['Inspection', 'निरीक्षण'],
  unknown: ['Not checked', 'जाँच बाकी'], found: ['Record seen by me', 'मैंने रिकॉर्ड देखा'],
  failed: ['Lookup failed', 'रिकॉर्ड नहीं मिला'], conflict: ['Sources disagree', 'स्रोतों में अंतर'],
  prepare: ['Preparing', 'तैयारी'], checking: ['Checking documents', 'दस्तावेज़ जाँच'],
  contacted: ['I contacted the office', 'मैंने कार्यालय से संपर्क किया'], followup: ['Following up', 'अनुवर्ती कार्रवाई'],
  closed: ['Closed by me', 'मैंने बंद किया'], location: ['Location unclear', 'अस्पष्ट स्थान'],
  correction: ['Correction requested', 'सुधार अनुरोध']
};
const prompts = {
  permission: [
    ['Match the order number and tree list to the site.', 'स्थान, आदेश संख्या और पेड़ सूची मिलाएँ।'],
    ['Separate trees approved for removal from those marked for relocation.', 'कटाई और स्थानांतरण की संख्या अलग देखें।'],
    ['Check the validity dates and later orders.', 'वैधता और बाद के आदेश जाँचें।']
  ],
  plantation: [
    ['Identify the planting site and responsible agency.', 'रोपण स्थल और संस्था पहचानें।'],
    ['Compare the target with dated planting records.', 'लक्ष्य और दिनांकित रोपण रिकॉर्ड मिलाएँ।'],
    ['Check the maintenance and replacement commitments.', 'रखरखाव और दोबारा रोपण की शर्तें देखें।']
  ],
  inspection: [
    ['Match the inspection date, authority and planting batch.', 'निरीक्षण तारीख, संस्था और बैच मिलाएँ।'],
    ['Separate planted, inspected and surviving counts.', 'लगाए, जाँचे और जीवित पौधे अलग गिनें।'],
    ['Check later inspection and replacement reports.', 'बाद की निरीक्षण और पुनः रोपण रिपोर्ट देखें।']
  ]
};

function Case({ record, t }) {
  const [data, setData] = useState(blank);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const [reason, setReason] = useState(record.conflict ? 'conflict' : 'location');
  const tasks = prompts[data.topic].map(pair => t(...pair));
  const valid = validCase(data);
  const options = keys => keys.map(key => <option key={key} value={key}>{t(...labels[key])}</option>);
  const age = freshness(record);

  const guide = guidance[record.state];
  const [include, setInclude] = useState(false);
  const output = valid ? summary(record, { ...data, observation: include ? data.observation : '' }, tasks) : '';

  function replace(next) {
    setData(next);
    setInclude(false);
    setConsent(false);
    setMessage('');
  }

  function change(patch) {
    replace(transition(data, patch));
  }

  function exportFile(privateFile) {
    if (!valid) return;
    try {
      const content = privateFile ? saveDraft(record, data) : output;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([content], { type: privateFile ? 'application/json' : 'text/plain;charset=utf-8' }));
      link.download = privateFile ? 'tree-private.json' : 'tree-summary.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch { setMessage(t('Download failed.', 'डाउनलोड विफल।')); }
  }

  async function restore(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      if (!/\.json$/i.test(file.name) || file.size > 16384) throw Error();
      const saved = restoreDraft(record, await file.text());
      replace(saved.data);
      setMessage(saved.changed ? t('Record changed. Recheck the evidence.', 'रिकॉर्ड बदला। प्रमाण फिर जाँचें।') :
        t('Draft restored.', 'मसौदा खुला।'));
    } catch { setMessage(t('Invalid file or different project.', 'गलत फ़ाइल या परियोजना।')); }
    finally { setBusy(false); }
  }

  async function send() {
    if (busy || !consent) return;
    setBusy(true);
    try {
      const response = await fetch('/api/tree-record-reviews', {
        method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project: record.id, revision: record.revision, topic: data.topic, reason, consent })
      });
      if (response.status === 409) setMessage(t('Already recorded for review.', 'पहले से दर्ज है।'));
      else if (response.status === 204) setMessage(t('Queued for human review only.', 'केवल मानवीय समीक्षा के लिए दर्ज।'));
      else throw Error();
    } catch { setMessage(t('Request unconfirmed. No automatic retry.', 'पुष्टि नहीं हुई। स्वतः पुनः प्रयास नहीं होगा।')); }
    finally { setBusy(false); setConsent(false); }
  }

  return (
    <article>
      <h3>{record.name}</h3>
      <p>{record.district} · {record.state} · {record.authority}</p>
      <p>{t('Historical record', 'पुराना रिकॉर्ड')} · {record.period} · {t('Source checked', 'स्रोत जाँच')} {record.checked} · {age}</p>
      {age !== 'recent' && <p role="alert">{t('Recheck this source before relying on it.', 'स्रोत दोबारा जाँचें।')}</p>}
      <p>{t('Permission validity', 'अनुमति अवधि')} · {record.start || t('Start unknown', 'आरंभ अज्ञात')} — {record.end || t('End unknown', 'अंत अज्ञात')}</p>
      <a href={record.url} target="_blank" rel="noreferrer">{record.source}</a>
      <p lang="en">{record.url}</p>
      <p>{t('Publication and effective dates unverified. The record period is for reference only.', 'प्रकाशन और लागू होने की तारीखों की पुष्टि नहीं हुई है। अवधि केवल संदर्भ के लिए है।')}</p>
      <div className="tree-facts" lang="en">
        <section><h4>Removal figure · {record.trees ?? 'Unknown'}</h4>{record.permission}</section>
        <section><h4>Planting target · {record.plants ?? 'Unknown'}</h4>{record.planting}</section>
        <section><h4>Inspection · unconfirmed</h4>{record.inspection}</section>
      </div>
      {record.conflict && <p role="note" lang="en"><strong>Source discrepancy. </strong>{record.conflict}</p>}
      <p><a href={record.index} target="_blank" rel="noreferrer">{t('Authority records and inspection lookup', 'प्राधिकरण रिकॉर्ड और निरीक्षण')}</a>
        {' · '}<a href="/tree-plantation-survival" target="_blank" rel="noreferrer">{t('Plantation survival registry', 'पौधों का रिकॉर्ड')}</a></p>
      <h4>{t('Follow-up guide', 'आगे के कदम')} · {guide.version}</h4>
      <ol lang="en">{guide.steps.map(step => <li key={step}>{step}</li>)}</ol>
      <p>{t('For submissions and decisions, contact the listed Tree Officer through the authority directory.', 'आवेदन और निर्णय के लिए विभाग की निर्देशिका से संबंधित वृक्ष अधिकारी से संपर्क करें।')}</p>
      <fieldset disabled={busy}>
        <legend>{t('Citizen observation · unverified', 'नागरिक अवलोकन · अपुष्ट')}</legend>
        <label>{t('Review category', 'श्रेणी')}<select value={data.topic} onChange={e => change({ topic: e.target.value, done: [], result: 'unknown', stage: 'prepare' })}>{options(topics)}</select></label>
        <p>{t('Changing category starts a new checklist. Previous status changes stay in history.', 'श्रेणी बदलने पर नई सूची शुरू होती है। पुराने बदलाव इतिहास में रहेंगे।')}</p>
        {tasks.map((task, i) => <label key={i}><input type="checkbox" checked={data.done.includes(i)}
          onChange={e => change({ done: e.target.checked ? [...data.done, i] : data.done.filter(n => n !== i) })} /> {task}</label>)}
        <label>{t('My lookup result', 'मेरा खोज परिणाम')}<select value={data.result} onChange={e => change({ result: e.target.value })}>{options(results)}</select></label>
        {data.result === 'failed' && <p>{t('Source unavailable to you. Check the authority directory or report the broken link under Human review.', 'स्रोत उपलब्ध नहीं है। विभाग की निर्देशिका देखें या समीक्षा के लिए खराब लिंक की सूचना दें।')}</p>}
        {['failed', 'conflict'].includes(data.result) && <p role="status">{t('Unresolved. Ask the tree officer for the latest signed order and site inspection.', 'अस्पष्ट। वृक्ष अधिकारी से नवीनतम आदेश और निरीक्षण माँगें।')}</p>}
        <label>{t('Manual case stage', 'मामले का चरण')}<select value={data.stage} onChange={e => change({ stage: e.target.value })}>{options(stages)}</select></label>
        <label>{t('Observation date', 'अवलोकन की तारीख')}<input type="date" value={data.date} onChange={e => change({ date: e.target.value })} /></label>
        <p>{t('Describe what you saw without allegations, names, IDs, credentials or biometric details.', 'केवल देखी बात लिखें। आरोप, नाम, पहचान, पासवर्ड या बायोमेट्रिक न दें।')}</p>
        <label>{t('Observation for summary', 'सार के लिए अवलोकन')}<textarea autoComplete="off" maxLength={800} value={data.observation} onChange={e => change({ observation: e.target.value })} /></label>
        <label>{t('Private notes', 'निजी टिप्पणी')}<textarea autoComplete="off" maxLength={800} value={data.notes} onChange={e => change({ notes: e.target.value })} /></label>
        {!valid && <p role="alert">{t('Check date and remove sensitive details.', 'तारीख जाँचें और निजी जानकारी हटाएँ।')}</p>}
        <label>{t('My follow-up reminder (personal date only)', 'मेरी अगली जाँच की तारीख (निजी)')}
          <input type="date" value={data.reminder} onChange={e => change({ reminder: e.target.value })} />
        </label>
        <h4>{t('My status history · latest 50 changes (IST)', 'मेरी स्थिति · हाल के 50 बदलाव (भारतीय समय)')}</h4>
        <ol>{data.history.map((h, i) => <li key={i}>{h.date} · {t(...labels[h.topic])} · {t(...labels[h.stage])} · {t(...labels[h.result])}</li>)}</ol>
        <p>{t('Print and download include status history and reminder. Only the unencrypted draft contains private notes. Delete downloads separately.',
          'प्रिंट और सार में स्थिति और अगली तारीख शामिल हैं। निजी टिप्पणी केवल असुरक्षित मसौदे में है। डाउनलोड अलग हटाएँ।')}</p>
        <label><input type="checkbox" checked={include} onChange={e => setInclude(e.target.checked)} />
          {t('Include my unverified observation and date in the summary', 'सार में मेरा अपुष्ट अवलोकन और तारीख शामिल करें')}</label>
        <details><summary>{t('Preview checklist', 'सूची देखें')}</summary><pre>{output}</pre></details>
        <button disabled={!valid} onClick={() => window.print()}>{t('Print checklist', 'सूची प्रिंट करें')}</button>
        {valid && createPortal(<div className="tree-print"><pre>{output}</pre></div>, document.body)}
        <button disabled={!valid} onClick={() => exportFile(false)}>{t('Download summary', 'सार डाउनलोड करें')}</button>
        <button disabled={!valid} onClick={() => exportFile(true)}>{t('Save offline draft', 'मसौदा सहेजें')}</button>
        <button onClick={() => replace(blank)}>{t('Clear case', 'मामला हटाएँ')}</button>
        <label>{t('Replace with local JSON draft', 'स्थानीय मसौदा खोलें')}<input type="file" accept=".json" onChange={restore} /></label>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>{t('Human review', 'मानवीय समीक्षा')}</legend>
        <label>{t('Review reason', 'कारण')}<select value={reason} onChange={e => { setReason(e.target.value); setConsent(false); }}>{options(reasons)}</select></label>
        <label><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> {t('Share only the project, revision, category and reason with moderators. No official complaint is filed.',
          'समीक्षक को केवल परियोजना, संस्करण, श्रेणी और कारण भेजें। यह सरकारी शिकायत नहीं है।')}</label>
        <button disabled={!consent} onClick={send}>{t('Send for review', 'समीक्षा हेतु भेजें')}</button>
        <p role="status">{busy ? t('Processing…', 'प्रक्रिया जारी है…') : message}</p>
      </fieldset>
    </article>
  );
}

export default function TreeRecords() {
  const auth = useOptionalAuth();
  const [hi, setHi] = useState(useContext(LanguageContext)?.language === 'hi');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [id, setId] = useState('');
  const t = (en, hindi) => hi ? hindi : en;
  const local = records.filter(r => r.state === state);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const list = searchRecords(query, state, district, filter);
  const selected = records.find(r => r.id === id);
  const { record, error } = lookup(selected?.state, selected?.district, id);
  return (
    <section className="civic-card tree-records" lang={hi ? 'hi' : 'en'} aria-labelledby="tree-record-title">
      <h2 id="tree-record-title">{t('Tree permissions and compensatory planting', 'वृक्ष अनुमति और प्रतिपूरक रोपण')}</h2>
      <button onClick={() => setHi(!hi)}>{hi ? 'English' : 'हिन्दी'}</button>
      <p>{t('Planting commitments do not establish tree survival. Missing records cannot determine a violation, eligibility or compensation.',
        'रोपण लक्ष्य से पौधों का जीवित रहना प्रमाणित नहीं होता। अधूरे रिकॉर्ड से उल्लंघन, पात्रता या मुआवज़े का निर्णय नहीं होता।')}</p>
      <p>{t('Save before switching projects or leaving. Drafts stay in memory only.', 'परियोजना बदलने या जाने से पहले सहेजें। मसौदा केवल मेमोरी में है।')}</p>
      <label>{t('Search projects, authorities or order references', 'परियोजना, प्राधिकरण या आदेश खोजें')}
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      <label>{t('Evidence gaps', 'अधूरी जानकारी')}
        <select value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">{t('All records', 'सभी अभिलेख')}</option>
          <option value="conflict">{t('Conflicting sources', 'विरोधी स्रोत')}</option>
          <option value="unknown">{t('Unknown planting target', 'अज्ञात रोपण लक्ष्य')}</option>
        </select>
      </label>
      <label>{t('Record state', 'राज्य')}<select value={state} onChange={e => { setState(e.target.value); setDistrict(''); }}>
        <option value="">—</option>{[...new Set(records.map(r => r.state))].map(s => <option key={s}>{s}</option>)}
      </select></label>
      <label>{t('Record district', 'ज़िला')}<select disabled={!state} value={district} onChange={e => { setDistrict(e.target.value); }}>
        <option value="">—</option>{[...new Set(local.map(r => r.district))].map(d => <option key={d}>{d}</option>)}
      </select></label>
      <button onClick={() => { setQuery(''); setFilter(''); setState(''); setDistrict(''); }}>{t('Reset filters', 'फ़िल्टर हटाएँ')}</button>
      <p role="status">{list.length ? t('Matching records', 'मिलते अभिलेख') + ' · ' + list.length : t('No matching records. Try resetting filters.', 'कोई अभिलेख नहीं मिला। फ़िल्टर हटाएँ।')}</p>
      {list.length > 0 && <>
        <p>{t('Choose the exact project. Optional external map searches show approximate localities only.', 'सटीक परियोजना चुनें। बाहरी नक्शे केवल अनुमानित इलाका दिखाते हैं।')}</p>
        <ul>{list.map(r => <li key={r.id}>
          <button aria-pressed={r.id === id} onClick={() => setId(r.id)}>{r.name}</button>
          <a href={'https://www.openstreetmap.org/search?query=' + encodeURIComponent(r.name.split(' · ')[0] + ', ' + r.district)}
            target="_blank" rel="noreferrer">{t('Map', 'नक्शा')} · {r.name}</a>
        </li>)}</ul>
      </>}
      {id && error && <p role="status">{error === 'missing' ? t('Record unavailable. Check the authority directory.', 'रिकॉर्ड उपलब्ध नहीं है।') :
        t('District alone cannot identify an order.', 'केवल ज़िले से आदेश की पहचान नहीं होती।')}</p>}
      {record && <Case key={record.id + (auth?.user?.id || 'guest')} record={record} t={t} />}
      {auth?.user?.isClerk && auth.user.role === 'admin' && <ReviewQueue key={auth.user.id} auth={auth} />}
    </section>
  );
}
