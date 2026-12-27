import { useState } from 'react';
import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions';
import {
  law,
  offices,
  scenarios,
  events,
  eventLabels,
  evidence,
  outline,
  caution,
} from '../../services/rtiFirstAppealIndex';

const initial = {
  jurisdiction: '',
  office: '',
  authority: '',
  kind: 'pending',
  grounds: '',
  held: [],
  ack: '',
  sender: '',
};

export default function FirstAppealIndex({ download }) {
  const [d, set] = useState(initial);
  const [review, setReview] = useState('');
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const { route, timing, text, missing } = outline(d, today);
  function edit(key, value) {
    setReview('');
    const next = { ...d, [key]: value };
    if (!['held', 'grounds', 'ack', 'ruleVerified', 'eventVerified'].includes(key)) {
      next.ruleVerified = false;
      next.eventVerified = false;
    }
    if (['kind', 'decision', 'transferred', 'jurisdiction', 'office'].includes(key)) {
      next.held = [];
    }
    if (key === 'kind')
      Object.assign(next, {
        decision: false,
        reply: '',
        order: '',
        ack: '',
        transferred: false,
        sender: '',
        transfer: '',
        accepted: '',
      });
    if (key === 'decision') next.reply = '';
    if (key === 'transferred')
      Object.assign(next, { sender: '', transfer: '', accepted: '', office: '', authority: '' });
    if (key === 'office') next.authority = '';
    set(next);
  }
  function check(key, label) {
    return (
      <label className="rdp-check">
        <input type="checkbox" checked={!!d[key]} onChange={(e) => edit(key, e.target.checked)} />
        {label}
      </label>
    );
  }
  function field(key, label) {
    return (
      <label>
        {label}
        <input value={d[key]} maxLength={90} onChange={(e) => edit(key, e.target.value)} />
      </label>
    );
  }
  return (
    <section aria-label="First appeal record index">
      <h3>First appeal record index</h3>
      <p>
        Use one file per authority and transferred part. Enter office names and non-sensitive facts
        only. No document upload. This separate worksheet stays in memory and is excluded from saved
        planner sessions.
      </p>
      <div className="rdp-fields">
        <label>
          Appeal scenario
          <select value={d.kind} onChange={(e) => edit('kind', e.target.value)}>
            {Object.entries(scenarios).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Jurisdiction of deciding office
          <select value={d.jurisdiction} onChange={(e) => edit('jurisdiction', e.target.value)}>
            <option value="">Choose jurisdiction</option>
            {['Central', ...INDIAN_STATES_AND_UTS].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
      </div>
      {d.kind === 'consultation' && check('decision', 'I received the decision after consultation')}
      {check('transferred', 'This part of the request was transferred')}
      <div className="rdp-fields">
        {d.transferred && field('sender', 'Transferring public authority')}
        <label>
          {d.transferred ? 'Receiving public authority' : 'Deciding public authority'}
          <select value={d.office} onChange={(e) => edit('office', e.target.value)}>
            <option value="">Choose an office</option>
            {Object.entries(offices).map(([id, o]) => (
              <option key={id} value={id}>
                {o.name}
              </option>
            ))}
            <option value="other">Other public authority</option>
          </select>
        </label>
        {d.office === 'other' && field('authority', 'Public authority name')}
      </div>
      {check('conflict', 'The reply, transfer or directory lists conflicting authorities')}
      <p>
        {route.reason || route.instruction}
      </p>
      {route.url && (
        <p>
          <a href={route.url} target="_blank" rel="noreferrer">Official FAA directory</a>
          {' · '}{route.sourceAuthority} · {route.jurisdiction}
          {route.sourceLastUpdated ? ' · source last updated ' + route.sourceLastUpdated : ''}
          {route.lastVerifiedAt ? ' · last verified (UTC) ' + route.lastVerifiedAt : ''}
          {route.sourceNote ? ' · ' + route.sourceNote : ''}
        </p>
      )}
      <div className="rdp-fields">
        {events(d).map((key) => (
          <label key={key}>
            {eventLabels[key]}
            <input
              type="date"
              max={today}
              value={d[key] || ''}
              onChange={(e) => edit(key, e.target.value)}
            />
          </label>
        ))}
        {d.kind !== 'third' && (
          <label>
            Optional acknowledgement suffix (last four characters only)
            <input
              maxLength={4}
              value={d.ack}
              onChange={(e) => edit('ack', e.target.value.replace(/[^a-z0-9]/gi, '').slice(-4))}
            />
          </label>
        )}
      </div>
      <label>
        Grounds for dissatisfaction (omit personal details)
        <textarea
          rows={3}
          maxLength={500}
          value={d.grounds}
          onChange={(e) => edit('grounds', e.target.value)}
        />
      </label>
      <p>
        <a href={law.url} target="_blank" rel="noreferrer">{law.title}</a> · {law.version}
        {' · '}{law.issuingAuthority} · {law.jurisdiction}
        {' · enacted '}{law.enactmentDate} · effective {law.effectiveDate}
        {' · last verified (UTC) '}{law.lastVerifiedAt}
      </p>
      <p>
        {caution} The ordinary applicant clock runs from expiry of the applicable response period or
        receipt of the decision. For a third party challenging disclosure, check the order date
        instead.
      </p>
      {check(
        'special',
        'Special timing or uncertainty applies (fee pause, assistant PIO, life or liberty, disputed transfer or other exception)',
      )}
      {check(
        'ruleVerified',
        'I verified the applicable rule and responsible office against current official sources.',
      )}
      {check(
        'eventVerified',
        'I verified the triggering event, dates and any transfer receipt against my records.',
      )}
      <p className="rdp-result" role="status" style={{ whiteSpace: 'pre-line' }}>
        {timing}
      </p>
      <h4>Document index</h4>
      <p>Mark records you hold. Keep originals separately.</p>
      {evidence(d).map((name, i) => (
        <label key={name} className="rdp-check">
          <input
            type="checkbox"
            checked={d.held.includes(name)}
            onChange={(e) =>
              edit('held', e.target.checked ? [...d.held, name] : d.held.filter((x) => x !== name))
            }
          />
          A{i + 1} · {name}
        </label>
      ))}
      <p role="status">Missing evidence · {missing.join(', ') || 'None marked missing'}</p>
      <label>
        Neutral appeal facts and index
        <textarea readOnly rows={12} value={text} />
      </label>
      <label className="rdp-check">
        <input
          type="checkbox"
          checked={review === text}
          onChange={(e) => setReview(e.target.checked ? text : '')}
        />
        I checked the facts and removed sensitive details.
      </label>
      <div className="rdp-actions">
        <button
          type="button"
          disabled={review !== text}
          onClick={() => download(text, 'first-appeal-index.txt')}
        >
          Download appeal index as plain text
        </button>
        <button
          type="button"
          onClick={() => {
            set(initial);
            setReview('');
          }}
        >
          Clear appeal index
        </button>
      </div>
      {review === text && (
        <section className="rdp-print">
          <h3>First appeal record index</h3>
          <pre>{text}</pre>
        </section>
      )}
    </section>
  );
}
