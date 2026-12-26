import { useState } from 'react';
import { journey, profiles, sourceIssue, sources } from './rules';
import { initial, reconcile, statuses } from './worksheet';
import './planner.css';

function References({ ids, today, catalog = sources }) {
  return (
    <ul className="ssp-sources">
      {ids.map(id => {
        const source = catalog[id];
        const issue = sourceIssue(source, today);
        const name = source?.title || 'Local source missing';
        return (
          <li key={id || 'unknown'}>
            {(!issue || issue === 'Stale source' || issue === 'Expired source')
              ? <a href={source.url} target="_blank" rel="noopener noreferrer">{name} ↗</a>
              : name}
            {source?.checked && <> · Checked {source.checked}</>}
            {issue && <strong> · {issue} — maintainer review needed</strong>}
          </li>
        );
      })}
    </ul>
  );
}

function Field({ label, name, form, update, date = false, today, units = false }) {
  return (
    <div className="ssp-field">
      <label>{label}
        <input type={date ? 'date' : 'text'} inputMode={date ? undefined : 'decimal'}
          max={date ? today : undefined} maxLength={12} autoComplete="off"
          value={form[name]} onChange={e => {
            const value = e.target.value;
            if (date || /^[-0-9.]*$/.test(value)) update({ [name]: value });
          }} />
      </label>
      <span className="ssp-print">{form[name] || '—'} {units && form[name + 'Unit']}</span>
      {units && <label className="ssp-controls">Unit
        <select aria-label={label + ' unit'} value={form[name + 'Unit']}
          onChange={e => update({ [name + 'Unit']: e.target.value })}>
          {['Wh', 'kWh', 'MWh'].map(unit => <option key={unit}>{unit}</option>)}
        </select>
      </label>}
    </div>
  );
}

function Worksheet({ today }) {
  const [form, setForm] = useState(initial);
  const update = patch => setForm({ ...form, ...patch });
  const field = { form, update, today };
  const gross = form.mode === 'gross';
  const { issues, notes } = reconcile(form, today);
  return (
    <>
      <section>
        <h2>3. Meter and first bill</h2>
        <p>Record only events you can confirm. Leave unknown dates blank. These are your notes, with no connection to a utility account.</p>
        <div className="ssp-grid">
          <Field {...field} date name="meter" label="Meter fitted or replaced" />
          <Field {...field} date name="commissioned" label="Commissioning date" />
          <Field {...field} date name="statement" label="First statement date" />
          <Field {...field} date name="creditDate" label="First credit seen on" />
        </div>
        <label>My follow-up status
          <select value={form.status} onChange={e => update({ status: e.target.value })}>
            {Object.entries(statuses).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
          </select>
        </label>
        <span className="ssp-print">{statuses[form.status]}</span>
      </section>
      <section>
        <h2>4. Compare energy for one billing period</h2>
        <p>Net metering offsets exported units against imported units. Gross metering accounts for all generation separately from household use. Confirm your signed arrangement before comparing.</p>
        <References ids={['terms']} today={today} />
        <label>Worksheet model
          <select value={form.mode} onChange={e => update({
            mode: e.target.value, exported: '', rate: '', billImport: '', billExport: '', credit: '',
          })}>
            <option value="net">Net metering</option>
            <option value="gross">Gross metering</option>
          </select>
        </label>
        <span className="ssp-print">{gross ? 'Gross' : 'Net'} metering</span>
        <p>Use energy totals for the same dates, without batteries, losses or other generators. Consumption means all home use, including solar used at home. One MWh equals 1,000 kWh. One kWh equals 1,000 Wh. Changing a unit reinterprets the number.</p>
        <div className="ssp-grid">
          <Field {...field} name="generation" label="Solar generation" units />
          <Field {...field} name="consumption" label="Home consumption" units />
          {!gross && <Field {...field} name="exported" label="Measured export (kWh)" />}
          {gross && <Field {...field} name="rate" label="Optional feed-in rate from your order (₹/kWh)" />}
        </div>
        <h3>Optional statement figures</h3>
        <p>Only enter matching lines. Leave a money-only credit blank. No previous balances, time slots, taxes or charges are included.</p>
        <div className="ssp-grid">
          <Field {...field} name="billImport" label="Statement import (kWh)" />
          <Field {...field} name="billExport" label="Statement export (kWh)" />
          <Field {...field} name="credit" label={gross ? 'Generation credited (kWh)' : 'New surplus carried forward (kWh)'} />
        </div>
        <div className="ssp-result" role="status" aria-live="polite" aria-atomic="true">
          <h3>Arithmetic check</h3>
          {issues.length > 0 && <ul className="ssp-warning">{issues.map(text => <li key={text}>{text}</li>)}</ul>}
          <ul>{notes.map(text => <li key={text}>{text}</li>)}</ul>
          <p>{gross
            ? 'All generation is counted as export and all home use as import. ' + (form.rate ? 'Only your entered rate is used.' : 'No tariff entered. No money value calculated.')
            : 'Import = home use − (generation − export). Simple surplus = export above import. No tariff or monetary credit assumed.'}</p>
          <p>Your DISCOM determines settlement. This exercise cannot establish savings, a billing error or an amount owed.</p>
        </div>
      </section>
    </>
  );
}

function LocalPlan({ profileId, today }) {
  const [transition, setTransition] = useState('');
  const [done, setDone] = useState([]);
  const { version, guidance, steps, local, review } = journey(profileId, transition, today);
  return (
    <>
      <section>
        <h2>1. Check the local rules</h2>
        {profileId === 'msedcl' && <label>Application position at the 2026 change
          <select value={transition} onChange={e => { setTransition(e.target.value); setDone([]); }}>
            <option value="">Unsure, upgraded or changed arrangement</option>
            <option value="earlier">Approved before notification, unchanged</option>
            <option value="new">New or pending at notification</option>
          </select>
          <span className="ssp-print">{transition || 'Confirm with MSEDCL'}</span>
        </label>}
        <div role="status">
          <h3>{version}</h3>
          <p>{guidance}</p>
        </div>
        <References today={today} ids={local.filter(Boolean)} />
        {review && <p className="ssp-warning">Local checklist unavailable. Use these general prompts only and verify the current process directly.</p>}
        <p className="ssp-controls">Missing, broken or outdated source? <a href="https://github.com/GoldRay19/Civic-Help-Setu/issues/3133" target="_blank" rel="noopener noreferrer">Flag it for maintainers</a> using only the public source and jurisdiction.</p>
      </section>
      <section>
        <h2>2. Application checklist</h2>
        <p>These are preparation steps. Confirm the order with your electricity distribution company (DISCOM). Check a step when you have reviewed it. Only the DISCOM can confirm grid connection.</p>
        <p role="status">{done.length} of {steps.length} steps reviewed</p>
        <ol className="ssp-steps">
          {steps.map(step => (
            <li key={step.id}>
              <label><input type="checkbox" aria-label={step.title} checked={done.includes(step.id)}
                onChange={e => setDone(e.target.checked ? [...done, step.id] : done.filter(id => id !== step.id))} />
                <span className="ssp-print">{done.includes(step.id) ? '[x]' : '[ ]'}</span>
                {step.title}
              </label>
              <dl>
                <dt>Who</dt><dd>{step.owner}</dd>
                <dt>Check first</dt><dd>{step.prerequisite}</dd>
                <dt>Keep or ask for</dt><dd>{step.evidence}</dd>
              </dl>
            </li>
          ))}
        </ol>
      </section>
      <Worksheet today={today} />
      <button type="button" className="ssp-controls" onClick={() => window.print()}>Print checklist and worksheet</button>
    </>
  );
}

export default function Planner() {
  const [profile, setProfile] = useState('');
  const [revision, setRevision] = useState(0);
  const [today] = useState(() => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10));
  return (
    <main className="solar-settlement">
      <header>
        <h1>Rooftop solar journey planner</h1>
        <p>Follow a household application through commissioning and the first solar bill. Nothing is submitted. Entries stay in memory until you change utility, reset or leave this page.</p>
        <label>State and DISCOM on your bill
          <select value={profile} onChange={e => setProfile(e.target.value)}>
            <option value="">Choose a service area</option>
            {Object.entries(profiles).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}
          </select>
          <span className="ssp-print">{profiles[profile]?.label}</span>
        </label>
        {profile && <button className="ssp-controls" type="button" onClick={() => setRevision(revision + 1)}>Reset checklist and readings</button>}
      </header>
      <section>
        <h2>Central scheme guidance</h2>
        <p>For PM Surya Ghar, check the national portal’s application path, the local feasibility decision, registered installer arrangements, meter application and commissioning certificate. Do not enter account numbers, passwords or OTPs here.</p>
        <References ids={['scheme']} today={today} />
      </section>
      {profile
        ? <LocalPlan key={profile + revision} profileId={profile} today={today} />
        : <p role="status">Choose your service area to see the steps. If it is missing, choose “Other” for a general worksheet.</p>}
    </main>
  );
}
