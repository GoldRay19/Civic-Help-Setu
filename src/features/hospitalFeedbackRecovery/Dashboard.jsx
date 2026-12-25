import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StandardPageHeader from '../../components/common/StandardPageHeader';
import Checklist from '../../components/Checklist';
import TrendTable from './TrendTable.jsx';
import RecoveryBoard from './RecoveryBoard.jsx';
import { loadSampleData } from './sampleData.js';
import {
  CHECKLIST_ITEMS, CHECKLIST_REQUIREMENTS, GUIDE_STEPS, NOT_PUBLISHED, SOURCES, sourceFlags,
} from './sources.js';
import './dashboard.css';

const external = { target: '_blank', rel: 'noopener noreferrer' };

const isUsable = (data) => Boolean(data?.state && data.facilities?.length)
  && Array.isArray(data.feedback) && Array.isArray(data.actions);

function Guide({ today }) {
  return (
    <>
      <section aria-labelledby="hfr-steps">
        <h2 id="hfr-steps">How to give feedback or complain</h2>
        <p><strong>Applies to:</strong> India, national level. State and district rules are not mixed in.</p>
        <ol className="hfr-steps">
          {GUIDE_STEPS.map((step) => (
            <li key={step.id} className="hfr-card">
              <h3>{step.title}</h3>
              <p>{step.text}</p>
              <p className="hfr-muted">
                Source:{' '}
                {step.sourceIds.map((id, index) => (
                  <span key={id}>
                    {index > 0 && '; '}
                    <a href={SOURCES[id].url} {...external}>{SOURCES[id].title}</a>
                  </span>
                ))}
              </p>
            </li>
          ))}
        </ol>
        <p>
          For where to take a complaint next, see the{' '}
          <Link to="/hospital-grievance-escalation">Public Hospital Grievance and Escalation Guide</Link>. For copies of
          records, see the <Link to="/patient-medical-record-request">Patient Medical Record Copy Request Guide</Link>.
        </p>
      </section>

      <section aria-labelledby="hfr-checklist">
        <h2 id="hfr-checklist">Before you complain</h2>
        <Checklist items={CHECKLIST_ITEMS} requirements={CHECKLIST_REQUIREMENTS} label="Complaint preparation" />
      </section>

      <section aria-labelledby="hfr-unknown">
        <h2 id="hfr-unknown">Unavailable information</h2>
        <ul>{NOT_PUBLISHED.map((text) => <li key={text}>{text}</li>)}</ul>
      </section>

      <section aria-labelledby="hfr-sources">
        <h2 id="hfr-sources">Sources and dates</h2>
        <ul className="hfr-steps">
          {Object.entries(SOURCES).map(([id, source]) => (
            <li key={id} className="hfr-card">
              <a href={source.url} {...external}>{source.title}</a>
              <p className="hfr-muted">
                {source.publisher}. Date on source: {source.published || 'unavailable'}. Last checked: {source.checked}.
              </p>
              {sourceFlags(source, today).map((flag) => <p key={flag} className="hfr-warning">{flag}</p>)}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function Workspace({ data, now }) {
  const [district, setDistrict] = useState('');
  const [actions, setActions] = useState(data.actions);
  const districts = [...new Set(data.facilities.map((f) => f.district))];

  return (
    <>
      <section aria-labelledby="hfr-trend">
        <h2 id="hfr-trend">Feedback trend (invented records)</h2>
        <label className="hfr-field">
          District in {data.state}
          <select value={district} onChange={(e) => setDistrict(e.target.value)}>
            <option value="">All districts in {data.state}</option>
            {districts.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <TrendTable data={data} district={district} />
      </section>

      <section aria-labelledby="hfr-recovery">
        <h2 id="hfr-recovery">Service recovery (practice)</h2>
        <p>Follow a problem from report to a reviewer&apos;s check. Changes stay on this page and are lost on reload.</p>
        <RecoveryBoard data={data} district={district} actions={actions} onChange={setActions} now={now} />
      </section>
    </>
  );
}

export default function Dashboard({ loadData = loadSampleData, now }) {
  const [records, setRecords] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const today = now ? new Date(now) : new Date();

  useEffect(() => {
    let current = true;
    loadData().then(
      (data) => current && setRecords(isUsable(data) ? { status: 'ready', data } : { status: 'unavailable' }),
      () => current && setRecords({ status: 'error' }),
    );
    return () => { current = false; };
  }, [loadData, attempt]);

  const retry = () => {
    setRecords({ status: 'loading' });
    setAttempt((n) => n + 1);
  };

  return (
    <div className="section hfr">
      <div className="container hfr-container">
        <StandardPageHeader
          eyebrow="Government hospitals"
          title="Patient feedback and service recovery"
          subtitle="How to tell a public hospital what went wrong, and how a fix can be followed until someone checks it."
        />
        <p className="hfr-card" role="note">
          This is not a government service. It does not send feedback or complaints anywhere, and it cannot promise any
          outcome. The hospitals and records below are invented. Do not enter anyone&apos;s name, number or health details.
        </p>
        <Guide today={today} />
        {records.status === 'loading' && <p role="status">Loading sample records…</p>}
        {records.status === 'unavailable' && <p role="status">Records are unavailable.</p>}
        {records.status === 'error' && (
          <div role="alert">
            <p>Records could not be loaded.</p>
            <button type="button" onClick={retry}>Try again</button>
          </div>
        )}
        {records.status === 'ready' && <Workspace data={records.data} now={now} />}
      </div>
    </div>
  );
}
