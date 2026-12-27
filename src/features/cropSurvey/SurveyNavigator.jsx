import { useEffect, useState } from 'react';
import {
  addContact,
  milestones,
  missingSurvey,
  parse,
  summary,
  warning,
  windowText,
} from './model';
import './survey.css';
const loadRules = () => import('./rules');
function Source({ record }) {
  return (
    <p>
      {record.status === 'unavailable' ? (
        record.title
      ) : (
        <a href={record.url}>{record.title}</a>
      )}{' '}
      · {record.authority} · {record.jurisdiction} · v{record.version} ·
      Published {record.published} · Effective {record.effective} · Checked{' '}
      {record.verified} {record.status}
    </p>
  );
}
function Tracker({ record: r, national: n, category }) {
  const post = category === 'Post-harvest loss';
  const [loss, setLoss] = useState('');
  const [entries, setEntries] = useState([]);
  const [checked, setChecked] = useState([]);
  const [message, say] = useState('');
  const [review, setReview] = useState(false);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const checks = [
    ...r.evidence,
    post
      ? 'Harvest date and drying condition documented'
      : 'Affected standing crop and location recorded',
    'Loss report receipt retained',
  ];
  const missing = checks.filter((c) => !checked.includes(c));
  const alert = missingSurvey(entries)
    ? 'Survey acknowledgement reference missing. Ask the insurer to confirm receipt and assessor assignment. Quote the loss report when contacting KRPH.'
    : '';
  const text = summary(r, n, category, entries, missing, alert);
  function add(e) {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      setEntries(addContact(entries, Object.fromEntries(new FormData(form))));
      form.reset();
      say('Contact added to this session.');
      setReview(false);
    } catch (error) {
      say(error.message);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      say('Reviewed summary copied.');
    } catch {
      say('Copy unavailable. Select the summary text or print it.');
    }
  }
  const year = Number(loss.slice(0, 4));
  const inSeasonYear = r.years.includes(year);
  return (
    <>
      <h3>2. Report the loss immediately</h3>
      <p>
        {post
          ? 'Check that field drying in cut and spread or small bundles is covered. The state notice describes up to 14 days after harvest for specified events such as hail or unseasonal rain. This is separate from reporting time.'
          : 'For isolated damage to a notified standing crop, check the localised risk list, including hail and landslide. Confirm whether the specific event is covered.'}
      </p>
      <p>
        PMFBY sections 21.5 and 21.6 indicate reporting within {r.hours} hours
        of the event through the Crop Insurance App or{' '}
        <a href="tel:14447">Krishi Rakshak helpline (KRPH) 14447</a>. Check the
        exact trigger for continuing events. Confirm the local harvest period
        and any amendments.
      </p>
      <label>
        Single loss event (optional, India time)
        <input
          type="datetime-local"
          value={loss}
          onChange={(e) => {
            setLoss(e.target.value);
            tick(Date.now());
          }}
        />
      </label>
      <p role="status">
        {loss &&
          (inSeasonYear
            ? windowText(loss, r.hours, now)
            : 'Year outside this notice. Check the season before using a reporting window.')}
      </p>
      <fieldset>
        <legend>Preparation checks · keep evidence private</legend>
        {checks.map((item) => (
          <label key={item}>
            <input
              type="checkbox"
              checked={checked.includes(item)}
              onChange={(e) => {
                setReview(false);
                setChecked(
                  e.target.checked
                    ? [...checked, item]
                    : checked.filter((c) => c !== item),
                );
              }}
            />{' '}
            {item}
          </label>
        ))}
      </fieldset>
      <p role="status">
        {missing.length} outstanding checks. Do not delay reporting to gather
        documents.
      </p>
      <h3>3. Follow the survey, assessment and settlement</h3>
      <p>
        The guidelines list assessor appointment within 48 hours of insurer
        receipt. This is not a survey completion deadline. Ask about the joint
        survey, outstanding evidence and assessment outcome. Check settlement
        against the insurer’s decision and your own payment record.
      </p>
      <p>
        For a missing response, contact the insurer first and use KRPH 14447 for
        a grievance or query (§39.4.14). Keep the ticket privately.
      </p>
      <form onSubmit={add}>
        <div className="civic-grid">
          <label>
            Contact or milestone
            <select name="stage">
              {milestones.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Contact time (India)
            <input type="datetime-local" name="time" required />
          </label>
          <label>
            Acknowledgement suffix (optional, last 4 only)
            <input
              name="ref"
              maxLength={4}
              pattern="[a-zA-Z0-9]{1,4}"
              autoComplete="off"
            />
          </label>
        </div>
        <button className="civic-button">Add contact</button>
      </form>
      <h3>Personal timeline · unverified</h3>
      {!entries.length && <p>No contacts recorded.</p>}
      <ol>
        {entries.map((e, i) => (
          <li key={i}>
            {e.time.replace('T', ' ')} IST · {e.stage}{' '}
            {e.ref ? '…' + e.ref : '· no reference'}{' '}
            <button
              type="button"
              onClick={() => {
                setEntries(entries.filter((x) => x !== e));
                setReview(false);
                say('Contact removed.');
              }}
            >
              Remove entry {i + 1}
            </button>
          </li>
        ))}
      </ol>
      <p role="status">{alert}</p>
      <h3>4. Review a private summary</h3>
      <p>
        Only the text below is copied or printed. Check dates before sharing.
        Reference suffixes, contact times and workspace notes are excluded.
      </p>
      <pre className="survey-summary">{text}</pre>
      <label>
        <input
          type="checkbox"
          checked={review}
          onChange={(e) => setReview(e.target.checked)}
        />{' '}
        I reviewed this summary
      </label>
      <button className="civic-button" disabled={!review} onClick={copy}>
        Copy summary
      </button>
      <button
        className="civic-button"
        disabled={!review}
        onClick={() => window.print()}
      >
        Print summary
      </button>
      <p role="status">{message}</p>
    </>
  );
}
function Workflow({ data }) {
  const [scope, set] = useState({});
  const { national, records } = data;
  const r = records.find((x) => x.id === scope.id);
  const problem = r && warning(r, national);
  function select(key, value) {
    set({ ...scope, [key]: value });
  }
  return (
    <>
      <h3>1. Check notification and enrolment</h3>
      <p>
        Selected historical PMFBY notices only. Confirm your village or
        insurance unit, crop and enrolment receipt directly. District alone does
        not establish coverage. Changing a selection clears this tab’s checks
        and contacts.
      </p>
      <label>
        Scheme, state and season
        <select
          value={scope.id || ''}
          onChange={(e) => set({ id: e.target.value })}
        >
          <option value="">Choose a notice</option>
          {records.map((x) => (
            <option key={x.id} value={x.id}>
              {x.scheme} · {x.jurisdiction} · {x.season}
            </option>
          ))}
        </select>
      </label>
      {!records.length && (
        <p role="status">No notices indexed. Check the official portal.</p>
      )}
      {r && (
        <>
          <Source record={national} />
          {r.history.map((v) => (
            <div key={v.version}>
              {v.version !== r.version && <strong>Superseded</strong>}
              <Source record={v} />
            </div>
          ))}
          {problem ? (
            <p role="alert">
              {problem} Check the official portal before acting.
            </p>
          ) : (
            <>
              <div className="civic-grid">
                {[
                  ['crop', 'Notified crop', r.crops],
                  ['district', 'District', Object.keys(r.districts)],
                  [
                    'category',
                    'Loss category',
                    ['Localised calamity', 'Post-harvest loss'],
                  ],
                ].map(([key, label, options]) => (
                  <label key={key}>
                    {label}
                    <select
                      value={scope[key] || ''}
                      onChange={(e) => select(key, e.target.value)}
                    >
                      <option value="">Select</option>
                      {options.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              {scope.district && (
                <p>
                  Insurer in this notice · {r.districts[scope.district]}. Verify
                  against your policy.
                </p>
              )}
              {scope.crop && scope.district && scope.category && (
                <Tracker
                  key={JSON.stringify(scope)}
                  record={r}
                  national={national}
                  category={scope.category}
                />
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
export default function SurveyNavigator({ load = loadRules, reset }) {
  const [data, set] = useState(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(load)
      .then(parse)
      .then((value) => {
        if (active) set(value);
      })
      .catch(() => {
        if (active) set(false);
      });
    return () => {
      active = false;
    };
  }, [load, attempt]);
  return (
    <section className="civic-panel crop-survey">
      <h2>Survey delay navigator</h2>
      <p>
        Independent session checklist. No uploads, official status checks or
        payout estimates. For another season or missing source, use the{' '}
        <a href="https://pmfby.gov.in/">official PMFBY portal</a>. Ask the
        insurer to correct a filed crop or season and keep the acknowledgement.
        Editing here changes only your preparation.
      </p>
      {data === null ? (
        <p role="status">Loading notices…</p>
      ) : data === false ? (
        <div role="alert">
          Notice index unavailable.{' '}
          <button
            onClick={() => {
              set(null);
              retry(attempt + 1);
            }}
          >
            Retry
          </button>
        </div>
      ) : (
        <Workflow data={data} />
      )}
      {reset && <button onClick={reset}>Clear survey navigator</button>}
    </section>
  );
}
