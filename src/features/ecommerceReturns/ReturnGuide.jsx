import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  draft,
  empty,
  evidence,
  localDay,
  promises,
  reasons,
  replies,
  restore,
  storageKey,
  validate,
} from './complaint';
import './returns.css';

function PolicyGuide() {
  return (
    <>
      <h2>Which terms apply?</h2>
      <div className="returns-grid">
        <article>
          <h3>Platform policy</h3>
          <p>
            Open the order’s help page. Check when the window starts, how to request pickup,
            inspection steps, refund method and tracking. Save the version shown at purchase.
          </p>
        </article>
        <article>
          <h3>Seller terms</h3>
          <p>
            Check the invoice for the seller’s name. Compare the listing with the reply. Look for
            replacement-only terms, seal requirements and exclusions for personalised, perishable or
            hygiene items.
          </p>
        </article>
        <article>
          <h3>Statutory rights in India</h3>
          <p>
            Rules 6(3) and 7(4) restrict marketplace sellers and direct inventory retailers from
            refusing returns or refunds for defects, counterfeit goods, mismatches and certain late
            deliveries. The late-delivery rule has a force majeure exception for events beyond
            control.
          </p>
        </article>
      </div>
      <p>
        <strong>No refund is guaranteed.</strong> A change of mind may depend on category and seller
        terms. A “non-returnable” label alone does not settle a claim about faulty or misdescribed
        goods.
      </p>
      <a
        href="https://consumeraffairs.gov.in/public/upload/files/E%20commerce%20rules_1732703966.pdf"
        target="_blank"
        rel="noopener noreferrer"
      >
        Consumer Protection (E-Commerce) Rules, 2020 · India, 23 July 2020 (PDF)
      </a>
    </>
  );
}

function Notes() {
  const [data, setData] = useState(empty);
  const [status, setStatus] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const today = localDay();
  const error = validate(data, today);
  const text = draft(data, today);
  function edit(next) {
    setData(next);
    setStatus('');
    setCopyStatus('');
  }
  function change(event) {
    const { name, value } = event.target;
    edit({ ...data, [name]: value, ...(name === 'promise' ? { due: '', amount: '' } : {}) });
  }
  function select(name, label, options) {
    return (
      <label>
        {label}
        <select name={name} value={data[name]} onChange={change}>
          <option value="">Choose one</option>
          {Object.entries(options).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function store(action) {
    try {
      if (action === 'save') {
        localStorage.setItem(storageKey, JSON.stringify(data));
        setStatus('Saved on this device until cleared. Save again after edits.');
      } else if (action === 'load') {
        const raw = localStorage.getItem(storageKey);
        if (!raw) {
          setStatus('No saved notes on this device.');
          return;
        }
        edit(restore(raw));
        setStatus('Saved notes loaded.');
      } else {
        edit(empty);
        localStorage.removeItem(storageKey);
        setStatus('Form and saved notes cleared.');
      }
    } catch {
      setStatus(
        action === 'clear'
          ? 'Form cleared. Could not remove saved notes from this browser.'
          : 'Storage unavailable or saved notes invalid. You can still use this page.',
      );
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus('Draft copied.');
    } catch {
      setCopyStatus('Select the draft text and copy it manually.');
    }
  }
  return (
    <>
      <h2>Build your order timeline</h2>
      <p>
        Use dates and categories only. Never provide passwords, OTPs, PINs or bank details here. No
        login or uploads. Notes stay in this tab unless you save a copy in this browser. Avoid
        saving on shared devices.
      </p>
      <div className="returns-grid">
        <label>
          Order date
          <input type="date" name="ordered" value={data.ordered} max={today} onChange={change} />
        </label>
        <label>
          Delivery date (optional)
          <input
            type="date"
            name="delivered"
            value={data.delivered}
            max={today}
            onChange={change}
          />
        </label>
        {select('reason', 'Reason for return', reasons)}
        {select('reply', 'Seller response', replies)}
        {select('promise', 'Refund or replacement promise', promises)}
        {data.promise && data.promise !== 'unknown' && (
          <label>
            Promised by (optional)
            <input type="date" name="due" value={data.due} onChange={change} />
          </label>
        )}
        {['refund', 'partial'].includes(data.promise) && (
          <label>
            Promised amount in ₹ (optional)
            <input
              name="amount"
              inputMode="decimal"
              maxLength={12}
              value={data.amount}
              onChange={change}
            />
          </label>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <fieldset>
        <legend>Evidence checklist</legend>
        <p>Tick only records you have. Keep originals and share redacted copies privately.</p>
        {Object.entries(evidence).map(([key, label]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={data.checked.includes(key)}
              onChange={(e) =>
                edit({
                  ...data,
                  checked: e.target.checked
                    ? [...data.checked, key]
                    : data.checked.filter((k) => k !== key),
                })
              }
            />{' '}
            {label}
          </label>
        ))}
      </fieldset>
      <button disabled={!!error} onClick={() => store('save')}>
        Save on this device
      </button>
      <button onClick={() => store('load')}>Load saved notes</button>
      <button onClick={() => store('clear')}>Clear form and saved notes</button>
      <p role="status">{status}</p>
      <h2>Complaint draft</h2>
      {text ? (
        <>
          <p>
            Review the wording. Add the order reference only in the verified private complaint
            channel. Nothing is sent automatically.
          </p>
          <label>
            Draft for the seller or platform
            <textarea readOnly rows={12} value={text} />
          </label>
          <button onClick={copy}>Copy draft</button>
          <p role="status">{copyStatus}</p>
        </>
      ) : (
        <p>Enter the order date, reason, seller response and promise to prepare a draft.</p>
      )}
    </>
  );
}

export default function ReturnGuide() {
  return (
    <section className="section return-guide" aria-labelledby="return-title">
      <div className="container">
        <Link to="/learn">← Learn</Link>
        <h1 id="return-title">E-commerce returns, refunds and replacements</h1>
        <p>
          Check what was offered at checkout and prepare a complaint if a refund or replacement has
          not arrived.
        </p>
        <Link to="/learn/ecommerce-evidence-builder">
          Build a refund, replacement or chargeback evidence index
        </Link>
        <PolicyGuide />
        <Notes />
        <h2>Where to take the complaint</h2>
        <ol>
          <li>
            Use the order’s official help channel. Ask the seller for written confirmation and keep
            the ticket number. If unresolved, contact the platform’s listed grievance officer.
          </li>
          <li>
            Rule 4(5) requires the platform’s grievance officer to acknowledge complaints within 48
            hours and address them within one month of receipt. These are complaint-handling
            periods, not a refund deadline.
          </li>
          <li>
            For help resolving a grievance, call <a href="tel:1915">1915</a> or visit the{' '}
            <a
              href="https://consumerhelpline.gov.in/public/contact"
              target="_blank"
              rel="noopener noreferrer"
            >
              National Consumer Helpline
            </a>
            .
          </li>
          <li>
            To explore a formal consumer commission complaint, check filing instructions on{' '}
            <a href="https://e-jagriti.gov.in/" target="_blank" rel="noopener noreferrer">
              e-Jagriti
            </a>
            . Check current requirements before sharing any records.
          </li>
        </ol>
        <p>India · Sources checked 21 December 2026. General information only.</p>
      </div>
    </section>
  );
}
