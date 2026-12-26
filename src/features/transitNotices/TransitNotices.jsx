import { useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { filter, parse, stages } from './model';
import './transit.css';

const loadNotices = async () => (await import('./archive')).default;
const tasks = [
  [
    'Keep the original notice, all pages and each correction.',
    'मूळ सूचना, सर्व पाने व शुद्धिपत्रके जतन करा.',
  ],
  [
    'Compare project, phase, authority and dates with the newest notice.',
    'नवीन सूचनेतील प्रकल्प, टप्पा, प्राधिकरण व तारखा तपासा.',
  ],
  [
    'Retain rent receipts, allotment and possession letters separately.',
    'भाडे पावत्या, वाटपपत्र व ताबापत्र वेगवेगळे ठेवा.',
  ],
  [
    'Keep a dated acknowledgement for every objection or request.',
    'प्रत्येक हरकत किंवा अर्जाची दिनांकित पोच ठेवा.',
  ],
];
function Cite({ s, m }) {
  return (
    <div className="transit-ref">
      {s.url ? (
        <a href={s.url} target="_blank" rel="noreferrer">
          {s.title} ↗
        </a>
      ) : (
        <strong>
          {m ? 'दस्तऐवज उपलब्ध नाही' : 'Document unavailable'} · {s.title}
        </strong>
      )}
      <p>
        {m ? 'सूचना' : 'Document'} {s.date || '—'} · {m ? 'प्रकाशन' : 'Published'}{' '}
        {s.publication || '—'} · {m ? 'लागू' : 'Effective'} {s.effective || '—'}{' '}
        · {m ? 'तपासणी' : 'Checked'} {s.checked}
      </p>
      {s.stale && (
        <strong>
          {m ? 'जुनी नोंद. पुन्हा तपासा.' : 'Stale source. Verify any changes.'}
        </strong>
      )}
    </div>
  );
}
function Revision({ p, refs, m }) {
  return (
    <>
      <h3>
        {p.name[m]} · {p.reference} · v{p.version}
      </h3>
      <p>
        {p.jurisdiction} · {p.authority}
      </p>
      <Cite s={refs[p.source]} m={m} />
      <p>{p.category[m]}</p>
      {p.phases.map((f) => (
        <article key={f.id}>
          <h4>{f.label[m]}</h4>
          {f.events.map((e, i) => (
            <p key={i}>
              <strong>
                {stages[e.stage][m]} · {e.date || '—'}
              </strong>{' '}
              {e.summary[m]}
            </p>
          ))}
        </article>
      ))}
      <p>
        <strong>{m ? 'पडताळणी आवश्यक' : 'Check missing material'}</strong> ·{' '}
        {p.gap[m]}
      </p>
    </>
  );
}
function Meeting({ p, refs, m }) {
  const [ticks, setTicks] = useState(tasks.map(() => false));
  const summary = (
    <>
      <Revision p={p} refs={refs} m={m} />
      <h3>{m ? 'बीडीडी प्रकल्पाची पार्श्वभूमी' : 'BDD programme background'}</h3>
      <p>
        <b>{stages.relocation[m]}</b> ·{' '}
        {m
          ? 'म्हाडाच्या वरळी सूचनेत तात्पुरत्या घराचा पर्याय नमूद आहे. जागा, पाणी, स्वच्छता आणि प्रवेशसुविधा कार्यालयात तपासा.'
          : 'The Worli release describes temporary housing as an option. Ask the office about availability, water, sanitation and accessibility.'}
      </p>
      <p>
        <b>{stages.rent[m]}</b> ·{' '}
        {m
          ? 'भाडे भरपाईचा पर्याय नमूद आहे. आपल्या टप्प्यासाठी रक्कम आणि कालावधीची लेखी पुष्टी घ्या.'
          : 'The release also describes rental compensation. Confirm the amount and duration for your phase in writing.'}
      </p>
      <Cite s={refs.worli} m={m} />
      <h3>{m ? 'हरकत आणि तक्रार' : 'Objections and grievances'}</h3>
      <p>
        {m
          ? 'हरकतीसाठी नवीन सूचनेतील कार्यालय व अंतिम तारीख तपासा. येथे स्वतंत्र मुदत निश्चित नाही. संबंधित प्राधिकरणाकडे लेखी मार्गदर्शन मागा.'
          : 'For an objection, check the office and deadline on the latest notice. No project-specific window is verified here. Ask the listed project authority for written directions.'}
      </p>
      <Cite s={refs[p.contact]} m={m} />
      <p>
        {m
          ? 'वैयक्तिक तक्रारीसाठी म्हाडाच्या नागरिक विभागात लोकशाही दिनाचा अर्ज तपासा. अपील स्वतंत्र आहे. १८ वा लोकशाही दिन ८ जूनऐवजी ९ जून २०२६ रोजी नियोजित होता. ही जुनी तारीख आहे.'
          : 'For personal grievances check Citizens → Lokshahi Din on MHADA for the prescribed form. Appeals are separate. Historical schedule correction — the 18th session moved from 8 to 9 June 2026. Confirm the next session directly.'}
      </p>
      <Cite s={refs.meeting} m={m} />
      <h3>{m ? 'शब्दार्थ' : 'Terms in plain language'}</h3>
      <p>
        {m
          ? 'संक्रमण निवास म्हणजे तात्पुरते घर. वाटप म्हणजे घर निश्चित करणे. ताबा म्हणजे प्रत्यक्ष हस्तांतरण. शुद्धिपत्रक म्हणजे आधीच्या सूचनेतील दुरुस्ती.'
          : 'Transit accommodation means temporary housing. Allotment assigns a home. Possession is handover. A corrigendum corrects an earlier notice.'}
      </p>
    </>
  );
  function print() {
    document.body.classList.add('printing-transit');
    try {
      window.print();
    } finally {
      document.body.classList.remove('printing-transit');
    }
  }
  return (
    <>
      {summary}
      {p.history.map((old) => (
        <details key={old.version}>
          <summary>
            {m ? 'जुनी आवृत्ती' : 'Superseded version'} {old.version}
          </summary>
          <Revision p={old} refs={refs} m={m} />
        </details>
      ))}
      <h3>{m ? 'बैठकीची तयारी' : 'Meeting checklist'}</h3>
      {tasks.map((task, i) => (
        <label key={i}>
          <input
            type="checkbox"
            checked={ticks[i]}
            onChange={() => setTicks(ticks.map((v, j) => (i === j ? !v : v)))}
          />{' '}
          {task[m]}
        </label>
      ))}
      <button type="button" className="btn" onClick={print}>
        {m ? 'बैठकीचा सारांश छापा' : 'Print meeting summary'}
      </button>
      {createPortal(
        <div lang={m ? 'mr' : 'en'} className="transit-print">
          <h2>
            {m
              ? 'अनधिकृत बैठक सारांश · — म्हणजे माहिती अपुष्ट'
              : 'Independent meeting summary · — means unconfirmed'}
          </h2>
          {summary}
          <h3>{m ? 'बैठकीची तयारी' : 'Meeting checklist'}</h3>
          {tasks.map((task) => (
            <p key={task[0]}>□ {task[m]}</p>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
function Directory({ data }) {
  const [m, setM] = useState(0);
  const [q, setQ] = useState('');
  const [id, setId] = useState('');
  const first = useRef(null);
  useEffect(() => {
    first.current.focus();
  }, []);
  const rows = filter(data.projects, q);
  const p = rows.find((r) => r.id === id) || rows[0];
  return (
    <div lang={m ? 'mr' : 'en'}>
      <label>
        Language / भाषा
        <select
          ref={first}
          value={m}
          onChange={(e) => setM(Number(e.target.value))}
        >
          <option value="0">English</option>
          <option value="1">मराठी</option>
        </select>
      </label>
      <p>
        {m
          ? 'अनधिकृत सारांश. — म्हणजे माहिती अपुष्ट. दुवे नवीन टॅबमध्ये उघडतात. वैयक्तिक माहिती देऊ नका.'
          : 'Independent summary. A dash means unconfirmed. Links open official sites in new tabs. Use public search terms only. No personal details.'}
      </p>
      <label>
        {m ? 'प्रकल्प, प्राधिकरण किंवा संदर्भ' : 'Project, authority or reference'}
        <input
          type="search"
          autoComplete="off"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>
      <label>
        {m ? 'प्रकल्प निवडा' : 'Select project'}
        <select
          value={p?.id || ''}
          disabled={!p}
          onChange={(e) => setId(e.target.value)}
        >
          {rows.map((r) => (
            <option value={r.id} key={r.id}>
              {r.name[m]}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="btn"
        onClick={() => {
          setQ('');
          setId('');
        }}
      >
        {m ? 'निवड साफ करा' : 'Reset search'}
      </button>
      <p role="status">
        {p ? p.name[m] : m ? 'प्रकल्प सापडला नाही' : 'No matching projects.'}
      </p>
      {p && <Meeting key={p.id + p.version} p={p} refs={data.sources} m={m} />}
    </div>
  );
}
export default function TransitNotices({ load = loadNotices }) {
  const [state, setState] = useState({ phase: 'idle' });
  async function open() {
    setState({ phase: 'loading' });
    try {
      const data = parse(await load());
      setState({ phase: data.projects.length ? 'ready' : 'empty', data });
    } catch {
      setState({ phase: 'error' });
    }
  }
  return (
    <section className="ng-panel transit-index" aria-labelledby="transit-title">
      <h2 id="transit-title">Transit accommodation and resettlement notices</h2>
      <div role="status">
        {
          {
            loading: 'Loading public records…',
            empty: 'No project records available.',
            error: 'Unable to load sources or resolve conflicting notices.',
          }[state.phase]
        }
      </div>
      {state.phase === 'ready' ? (
        <Directory data={state.data} />
      ) : (
        <button
          type="button"
          className="btn"
          disabled={state.phase === 'loading'}
          onClick={open}
        >
          {state.phase === 'idle' ? 'Browse BDD notices / सूचना पहा' : 'Retry'}
        </button>
      )}
    </section>
  );
}
