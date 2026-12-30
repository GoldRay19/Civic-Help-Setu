import { useState } from 'react';
import './BusDepotLostPropertyGuide.css';

const GUIDE = {
  title: "Public Bus Depot Lost Property Claim and Follow-up Guide",
  kicker: "PUBLIC TRANSPORT • LOST PROPERTY",
  authority: "The city or state bus operator managing the depot or route.",
  summary: "Identify the correct bus operator, make a privacy-safe claim, retain an acknowledgement and follow up through the operator's published process.",
  jurisdictionNote: "Bus depots, city transport undertakings and contracted operators use different procedures. Only the responsible operator decides how ownership is verified and an item is released.",
  steps: ["Identify the operator and depot from the ticket, route board, vehicle branding or official website.","Record the route, direction, boarding/alighting stop, travel date and approximate time window; do not publish exact seat locations or contact details.","Contact the operator's published lost-property desk or depot enquiry counter and ask which claim channel applies.","Ask what proof of ownership is accepted before visiting. Keep original identity documents and valuable-item details private.","Submit through the verified channel and retain the acknowledgement, reference number and submission date.","Follow up using the reference number. If unresolved, use the operator's grievance channel or the supervising transport department's published escalation route."],
  checklist: ["Operator and route identified","Date, approximate time and stop details recorded","Correct depot or lost-property desk confirmed","Proof-of-ownership requirements checked","Claim acknowledgement retained","Follow-up and escalation channel recorded"],
  sources: [["Ministry of Road Transport and Highways","https://morth.nic.in/","National transport policy; not a bus-depot claim portal."],["National Portal of India","https://www.india.gov.in/official-website-states-and-union-territories","Directory for official state and union-territory websites."]]
};

const SOURCE_STATES = {
  loading: 'The official portal is being checked. Wait for the issuing authority to finish loading before relying on a notice.',
  empty: 'No current notice or matching record is visible. Ask the responsible office whether the information is published elsewhere.',
  error: 'The official portal could not be reached or returned an error. Retry later or use a contact channel published by the authority.',
  unavailable: 'Live source status is not connected to Civic Help Setu. Open the official portal and confirm the current local notice directly.'
};

export default function BusDepotLostPropertyGuide() {
  const [completed, setCompleted] = useState([]);
  const [sourceState, setSourceState] = useState('unavailable');
  const [privateNotes, setPrivateNotes] = useState('');
  const [operator, setOperator] = useState('');
  const [depot, setDepot] = useState('');
  const [officialContactRoute, setOfficialContactRoute] = useState('');
  const [routeDetails, setRouteDetails] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [itemCategory, setItemCategory] = useState('');
  const [contactSourceUrl, setContactSourceUrl] = useState('');
  const safeContactSource = (() => { try { const parsed = new URL(contactSourceUrl); return parsed.protocol === 'https:' ? parsed.href : ''; } catch { return ''; } })();
  const progress = Math.round((completed.length / GUIDE.checklist.length) * 100);

  const toggleItem = (item) => {
    setCompleted((current) => current.includes(item)
      ? current.filter((entry) => entry !== item)
      : [...current, item]);
  };

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 text-slate-900" aria-labelledby="guide-title">
      <header className="space-y-3 border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">{GUIDE.kicker}</p>
        <h1 id="guide-title" className="text-3xl font-bold leading-tight">{GUIDE.title}</h1>
        <p className="max-w-3xl text-base leading-7 text-slate-700">{GUIDE.summary}</p>
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
          <strong>Jurisdiction note: </strong>{GUIDE.jurisdictionNote}
        </p>
      </header>

      <section aria-labelledby="authority-title" className="rounded-xl border border-slate-200 p-5">
        <h2 id="authority-title" className="text-xl font-semibold">Who makes the decision?</h2>
        <p className="mt-2 leading-7 text-slate-700">{GUIDE.authority}</p>
        <p className="mt-3 text-sm text-slate-600">Civic Help Setu provides preparation guidance only. Applications, inspections, approvals, records and final decisions remain with the responsible official authority.</p>
      </section>

      <section aria-labelledby="contact-summary-title" className="bus-lost-contact-panel rounded-xl border border-indigo-200 bg-indigo-50 p-5 text-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-wide text-indigo-800">Contact route at a glance</p><h2 id="contact-summary-title" className="mt-1 text-xl font-semibold">Confirm the operator before contacting a depot</h2></div>
          <span className="rounded-full border border-indigo-300 bg-white px-3 py-1 text-xs font-semibold">No live directory connected</span>
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-700">There is no single nationwide bus lost-property desk. Use the operator shown on your ticket or vehicle and confirm its own published depot contact route.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div><label className="block text-sm font-semibold" htmlFor="lost-operator">Bus operator (as printed on ticket / vehicle)</label><input id="lost-operator" value={operator} onChange={(event) => setOperator(event.target.value)} maxLength={120} className="mt-1 min-h-11 w-full rounded-md border border-slate-300 bg-white p-2" placeholder="Enter operator name" /></div>
          <div><label className="block text-sm font-semibold" htmlFor="lost-depot">Depot or enquiry office</label><input id="lost-depot" value={depot} onChange={(event) => setDepot(event.target.value)} maxLength={120} className="mt-1 min-h-11 w-full rounded-md border border-slate-300 bg-white p-2" placeholder="Enter depot if known" /></div>
          <div><label className="block text-sm font-semibold" htmlFor="lost-contact-route">Official contact route</label><input id="lost-contact-route" value={officialContactRoute} onChange={(event) => setOfficialContactRoute(event.target.value)} maxLength={180} className="mt-1 min-h-11 w-full rounded-md border border-slate-300 bg-white p-2" placeholder="Published phone / portal / counter name" /></div>
          <div><label className="block text-sm font-semibold" htmlFor="lost-source-url">Operator's official contact page</label><input id="lost-source-url" type="url" value={contactSourceUrl} onChange={(event) => setContactSourceUrl(event.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-slate-300 bg-white p-2" placeholder="https://..." /></div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          {safeContactSource ? <a className="font-semibold text-indigo-800 underline underline-offset-2" href={safeContactSource} target="_blank" rel="noreferrer">Open operator contact source</a> : <span className="text-amber-900">Official contact source not verified — enter an HTTPS page from the operator.</span>}
          <span className="text-slate-600">Contact details above are your notes, not a verified Civic Help Setu directory listing.</span>
        </div>
      </section>

      <section aria-labelledby="steps-title" className="space-y-3">
        <h2 id="steps-title" className="text-xl font-semibold">Step-by-step process</h2>
        <ol className="space-y-3">
          {GUIDE.steps.map((step, index) => (
            <li key={step} className="flex gap-3 rounded-lg border border-slate-200 p-4">
              <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-900">{index + 1}</span>
              <p className="leading-7 text-slate-700">{step}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="journey-details-title" className="space-y-3 rounded-xl border border-slate-200 p-5">
        <h2 id="journey-details-title" className="text-xl font-semibold">Journey details to prepare for the claim</h2>
        <p className="text-sm leading-6 text-slate-600">These fields help you prepare a concise enquiry. Do not enter a full ticket number, payment credential, home address or identifying details of other passengers.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="lost-route" className="block text-sm font-medium">Route / service description</label><input id="lost-route" value={routeDetails} onChange={(event) => setRouteDetails(event.target.value)} maxLength={140} className="mt-1 min-h-11 w-full rounded-md border border-slate-300 p-2" /></div>
          <div><label htmlFor="lost-date" className="block text-sm font-medium">Travel date</label><input id="lost-date" type="date" value={travelDate} onChange={(event) => setTravelDate(event.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-slate-300 p-2" /></div>
          <div><label htmlFor="lost-item" className="block text-sm font-medium">Lost item category (avoid unique details)</label><select id="lost-item" value={itemCategory} onChange={(event) => setItemCategory(event.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-slate-300 bg-white p-2"><option value="">Choose category</option><option>Bag or luggage</option><option>Clothing or personal accessory</option><option>Book or document folder</option><option>Electronic device</option><option>Other personal item</option></select></div>
        </div>
      </section>

      <section aria-labelledby="checklist-title" className="space-y-3 rounded-xl border border-slate-200 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="checklist-title" className="text-xl font-semibold">Preparation checklist</h2>
          <span className="text-sm font-medium tabular-nums" aria-live="polite">{completed.length} of {GUIDE.checklist.length} complete ({progress}%)</span>
        </div>
        <progress className="h-2 w-full accent-indigo-700" value={completed.length} max={GUIDE.checklist.length} aria-label="Checklist completion" />
        <ul className="space-y-2">
          {GUIDE.checklist.map((item) => (
            <li key={item}>
              <label className="flex cursor-pointer items-start gap-3 rounded-md p-2 hover:bg-slate-50">
                <input type="checkbox" checked={completed.includes(item)} onChange={() => toggleItem(item)} className="mt-1 h-4 w-4" />
                <span className={completed.includes(item) ? 'text-slate-500 line-through' : 'text-slate-800'}>{item}</span>
              </label>
            </li>
          ))}
        </ul>
        {completed.length === 0 && <p className="text-sm text-slate-600">No checklist items marked yet. Tick items as you prepare; this checklist does not submit anything.</p>}
      </section>

      <section aria-labelledby="source-status-title" className="space-y-3 rounded-xl border border-slate-200 p-5">
        <h2 id="source-status-title" className="text-xl font-semibold">Official source status</h2>
        <label htmlFor="source-state" className="block text-sm font-medium">What happened when you opened the official source?</label>
        <select id="source-state" value={sourceState} onChange={(event) => setSourceState(event.target.value)} className="w-full max-w-xl rounded-md border border-slate-300 bg-white p-2">
          <option value="loading">Still loading</option>
          <option value="empty">No notice or record found</option>
          <option value="error">Portal error or unavailable</option>
          <option value="unavailable">Live status not connected</option>
        </select>
        <p role={sourceState === 'error' ? 'alert' : 'status'} aria-live="polite" className="rounded-md bg-slate-50 p-3 text-sm leading-6 text-slate-700">{SOURCE_STATES[sourceState]}</p>
        <p className="text-xs leading-5 text-slate-500">The status above is a user-selected note, not a live check performed by this app. Confirm dates and current instructions on the authority's own website.</p>
      </section>

      <section aria-labelledby="sources-title" className="space-y-3">
        <h2 id="sources-title" className="text-xl font-semibold">Official sources and freshness</h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {GUIDE.sources.map(([name, url, scope]) => (
            <li key={url} className="rounded-lg border border-slate-200 p-4">
              <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-indigo-800 underline underline-offset-2">{name}</a>
              <p className="mt-2 text-sm leading-6 text-slate-700">{scope}</p>
              <p className="mt-2 text-xs text-slate-500">Jurisdiction: national entry point; local authority must be confirmed.</p>
              <p className="text-xs text-slate-500">Last verified locally: not yet verified. Guide reviewed: 24 December 2026.</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="followup-title" className="space-y-3 rounded-xl border border-slate-200 p-5">
        <h2 id="followup-title" className="text-xl font-semibold">Acknowledgement and follow-up record</h2>
        <p className="text-sm leading-6 text-slate-700">Keep the official acknowledgement/reference, submission date, office or department, and the next follow-up action in your own records. Do not enter passwords, OTPs, full identity numbers, bank credentials or unnecessary personal details here.</p>
        <div className="rounded-lg bg-slate-50 p-4 text-sm leading-6" aria-live="polite">
          <h3 className="font-semibold">Enquiry details summary</h3>
          <dl className="mt-2 grid gap-2 sm:grid-cols-2"><div><dt className="font-semibold">Operator</dt><dd>{operator || 'Not entered'}</dd></div><div><dt className="font-semibold">Depot</dt><dd>{depot || 'Not entered'}</dd></div><div><dt className="font-semibold">Contact route</dt><dd>{officialContactRoute || 'Not entered'}</dd></div><div><dt className="font-semibold">Route / service</dt><dd>{routeDetails || 'Not entered'}</dd></div><div><dt className="font-semibold">Travel date</dt><dd>{travelDate || 'Not entered'}</dd></div><div><dt className="font-semibold">Item category</dt><dd>{itemCategory || 'Not selected'}</dd></div></dl>
          <p className="mt-3 text-xs text-slate-600">This summary stays in the current page state and is not sent to an operator.</p>
        </div>
        <label htmlFor="private-notes" className="block text-sm font-medium">Optional private preparation notes (stay on this page only)</label>
        <textarea id="private-notes" value={privateNotes} onChange={(event) => setPrivateNotes(event.target.value)} rows={3} maxLength={500} placeholder="Example: date of enquiry, reference label, or question to ask the office." className="w-full rounded-md border border-slate-300 p-3" />
        <p className="text-xs text-slate-500">{privateNotes.length}/500 characters. Notes are not submitted or saved by this guide.</p>
        <button type="button" onClick={() => window.print()} className="rounded-md border border-slate-400 px-4 py-2 text-sm font-semibold hover:bg-slate-50">Print this guide</button>
      </section>

      <p className="border-t border-slate-200 pt-4 text-sm leading-6 text-slate-600">Privacy reminder: use only official channels for submissions. Share the minimum information required, verify the website address before entering data, and never disclose OTPs or passwords.</p>
    </main>
  );
}
