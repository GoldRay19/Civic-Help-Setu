import { useState } from 'react';
import { Link } from 'react-router-dom';
import { localDay } from './complaint';
import {
  blankCase,
  contact,
  disputes,
  issues,
  packet,
  remedies,
  reviewCase,
  roles,
  shipment,
  sources,
  statuses,
} from './evidence';
import './returns.css';

function Channels() {
  return (
    <section>
      <h2>Who can help?</h2>
      <div className="returns-grid">
        <article>
          <h3>Seller</h3>Ask for the invoice, item description, agreed remedy and written response.
          Keep the terms shown at checkout.
        </article>
        <article>
          <h3>Marketplace</h3>Use order support, then the listed grievance officer. Under rule 4(5),
          acknowledgement is due within 48 hours and redress within one month of receipt. These
          periods cover complaint handling only.
        </article>
        <article>
          <h3>Logistics provider</h3>Request parcel scans, delivery proof or return pickup records.
          Check which parcel each record covers.
        </article>
        <article>
          <h3>Payment provider</h3>Ask the intermediary to trace the payment or refund. Check
          chargeback availability and time limits directly with your card issuer.
        </article>
      </div>
      <p>
        For pre-litigation help, contact the National Consumer Helpline on 1915. To explore a formal
        complaint, check e-Jagriti. Under the 2021 rules, the amount paid for goods or services
        guides the commission level. Up to ₹50 lakh is district, above ₹50 lakh through ₹2 crore is
        state, and above ₹2 crore is national. Verify current territorial jurisdiction and filing
        rules before submitting.
      </p>
      <ul>
        {sources.map((s) => (
          <li key={s.url}>
            <a href={s.url}>{s.title}</a> · {s.context}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function EvidenceBuilder() {
  const [d, set] = useState(blankCase);
  const [details, showDetails] = useState(false);
  const [suffix, showSuffix] = useState(false);
  const [reviewed, review] = useState('');
  const today = localDay();
  const result = reviewCase(d, today);
  const text = packet(d, details, suffix, today);
  function edit(patch) {
    const next = { ...d, ...patch };
    const available = reviewCase(next, today).documents;
    set({ ...next, held: next.held.filter((doc) => available.includes(doc)) });
    review('');
    if (!patch.held) {
      showDetails(false);
      showSuffix(false);
    }
  }
  function input(key, label, type = 'text') {
    return (
      <label>
        {label}
        <input
          type={type}
          max={type === 'date' ? today : undefined}
          inputMode={key === 'paid' || key === 'refund' ? 'decimal' : undefined}
          maxLength={key === 'suffix' ? 4 : 90}
          value={d[key]}
          onChange={(e) =>
            edit({
              [key]:
                key === 'suffix'
                  ? e.target.value.replace(/[^a-z0-9]/gi, '').slice(-4)
                  : e.target.value,
            })
          }
        />
      </label>
    );
  }
  function options(list) {
    return list.map((value) => <option key={value}>{value}</option>);
  }
  function rows(key, make, label) {
    const parcels = key === 'shipments';
    return (
      <>
        {d[key].map((row, i) => {
          function change(field, value) {
            edit({
              [key]: d[key].map((r, n) => (i === n ? { ...r, [field]: value } : r)),
              held: d.held.filter((x) => !x.startsWith(label + ' ' + (i + 1) + ' ·')),
            });
          }
          const number = label + ' ' + (i + 1);
          return (
            <fieldset key={i}>
              <legend>{number}</legend>
              <div className="returns-grid">
                {parcels ? (
                  <label>
                    Delivery status
                    <select value={row.status} onChange={(e) => change('status', e.target.value)}>
                      {options(statuses)}
                    </select>
                  </label>
                ) : (
                  <label>
                    Contacted party
                    <select value={row.role} onChange={(e) => change('role', e.target.value)}>
                      {Object.entries(roles).map(([id, name]) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  {parcels ? 'Status date' : 'Contact date'}
                  <input
                    type="date"
                    max={today}
                    value={row.date}
                    onChange={(e) => change('date', e.target.value)}
                  />
                </label>
                <label>
                  {parcels ? 'Item description' : 'Message or response summary'}
                  <textarea
                    rows={2}
                    maxLength={350}
                    value={parcels ? row.item : row.note}
                    onChange={(e) => change(parcels ? 'item' : 'note', e.target.value)}
                  />
                </label>
              </div>
              {(!parcels || d[key].length > 1) && (
                <button
                  onClick={() =>
                    edit({
                      [key]: d[key].filter((_, n) => n !== i),
                      held: d.held.filter((doc) => !doc.startsWith(label + ' ')),
                    })
                  }
                >
                  Remove {number}
                </button>
              )}
            </fieldset>
          );
        })}
        <button onClick={() => edit({ [key]: [...d[key], make()] })}>
          {parcels ? 'Add split shipment' : 'Add communication'}
        </button>
      </>
    );
  }
  function download() {
    if (!text || reviewed !== text) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    link.download = 'consumer-evidence.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <section className="return-guide" aria-labelledby="evidence-title">
      <div className="container">
        <Link to="/learn/ecommerce-return-rights">← Return and refund guide</Link>
        <h1 id="evidence-title">Order evidence builder</h1>
        <p>
          Prepare one order at a time. Nothing is submitted or saved by this tool. Leaving clears
          the worksheet. Use business names or aliases. Keep addresses, phone numbers, full
          transaction IDs and credentials out of notes. No refund or other outcome is guaranteed.
        </p>
        <h2>1. Order and requested remedy</h2>
        <div className="returns-grid">
          {input('ordered', 'Order date', 'date')}
          <label>
            Reported issue
            <select
              value={d.issue}
              onChange={(e) => edit({ issue: e.target.value, cancelled: '' })}
            >
              {options(issues)}
            </select>
          </label>
          {d.issue === 'Cancelled order' && input('cancelled', 'Cancellation date', 'date')}
          <label>
            Requested remedy
            <select value={d.remedy} onChange={(e) => edit({ remedy: e.target.value })}>
              {options(remedies)}
            </select>
          </label>
          {Object.entries(roles).map(([id, name]) => (
            <div key={id}>{input(id, name + ' name')}</div>
          ))}
        </div>
        <label>
          <input
            type="checkbox"
            checked={d.gift}
            onChange={(e) => edit({ gift: e.target.checked })}
          />{' '}
          Gift purchase
        </label>
        <h2>2. Shipments and communication history</h2>
        {rows('shipments', shipment, 'Parcel')}
        {rows('contacts', contact, 'Communication')}
        <h2>3. Payment reconciliation</h2>
        <p>
          Enter the total of confirmed seller refunds only. Exclude pending promises and bank
          dispute credits.
        </p>
        <div className="returns-grid">
          {input('paid', 'Order amount paid (INR)')}
          {input('refund', 'Confirmed seller refunds (INR)')}
          {input('credited', 'Latest refund credit date', 'date')}
          {input('suffix', 'Payment reference suffix (up to four characters)')}
          <label>
            Chargeback status
            <select
              value={d.dispute}
              onChange={(e) => edit({ dispute: e.target.value, disputeDate: '' })}
            >
              {options(disputes)}
            </select>
          </label>
          {d.dispute !== disputes[0] && input('disputeDate', 'Dispute status date', 'date')}
        </div>
        <div role="alert">
          {result.errors.map((error) => (
            <p key={error}>{error}</p>
          ))}
        </div>
        <ul>
          {result.tips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <h2>4. Evidence index</h2>
        <fieldset>
          <legend>Mark documents held privately</legend>
          {result.documents.map((doc, i) => (
            <label key={doc}>
              <input
                type="checkbox"
                checked={d.held.includes(doc)}
                onChange={(e) =>
                  edit({
                    held: e.target.checked ? [...d.held, doc] : d.held.filter((x) => x !== doc),
                  })
                }
              />{' '}
              E{i + 1} · {doc}
            </label>
          ))}
        </fieldset>
        <p role="status">
          Missing evidence · {result.missing.join(' • ') || 'None marked missing'}
        </p>
        <h2>5. Review and redact</h2>
        <p>
          By default all names, descriptions, messages and payment references are withheld. Edit
          those fields above to remove addresses, phone numbers and identifiers before including
          them. Redaction is manual when including notes.
        </p>
        <label>
          <input
            type="checkbox"
            checked={details}
            onChange={(e) => {
              showDetails(e.target.checked);
              review('');
            }}
          />{' '}
          Include edited business names, descriptions and messages
        </label>
        <label>
          <input
            type="checkbox"
            checked={suffix}
            onChange={(e) => {
              showSuffix(e.target.checked);
              review('');
            }}
          />{' '}
          Include masked payment suffix
        </label>
        <label>
          Draft facts and evidence index
          <textarea
            readOnly
            rows={14}
            value={text || 'Resolve the date and amount warnings above to prepare the draft.'}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={!!text && reviewed === text}
            disabled={!text}
            onChange={(e) => review(e.target.checked ? text : '')}
          />{' '}
          I checked the draft and removed private information.
        </label>
        <button disabled={!text || reviewed !== text} onClick={download}>
          Download text summary
        </button>
        <button
          onClick={() => {
            set(blankCase());
            review('');
            showDetails(false);
            showSuffix(false);
          }}
        >
          Clear worksheet
        </button>
        <Channels />
      </div>
    </section>
  );
}
