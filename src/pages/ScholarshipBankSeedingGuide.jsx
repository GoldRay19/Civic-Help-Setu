import { useState } from 'react';

const GUIDE = {
  title: "Public School Scholarship Disbursement Bank Seeding Status Enquiry Guide",
  kicker: "SCHOLARSHIPS • PAYMENT STATUS",
  authority: "The scheme's institution/department nodal officer and the official payment platform or bank channel named in scheme instructions.",
  summary: "Separate institution verification, department sanction and payment-system status; route any bank validation issue through a verified channel.",
  jurisdictionNote: "Never share bank account numbers, full identity numbers, card details, passwords or OTPs. Bank seeding and payment status are determined by authorised banks and government systems.",
  steps: ["Open the official scholarship application and note the scheme, academic year, application reference and displayed status privately.","Ask the institution nodal officer whether verification is complete and whether the application was forwarded; request the stage date and acknowledgement.","Check the department's sanction/status notice and distinguish institution verification, department approval, payment-file generation and payment processing.","If the status indicates bank validation or seeding, contact the bank through its verified branch/channel and ask which validation category is failing.","Check payment status through the official facility named in scheme instructions; record the displayed status and date, not sensitive account data.","Send a reference-only enquiry to the scheme helpdesk or department grievance channel and retain acknowledgements."],
  checklist: ["Scheme, academic year and application reference identified","Institution verification status and date checked","Department sanction status checked","Payment status distinguished from approval","Bank validation enquiry made through verified channel","Reference-only follow-up retained"],
  sources: [["National Scholarship Portal","https://scholarships.gov.in/","Official scholarship application and scheme-status entry point."],["Public Financial Management System","https://pfms.nic.in/","Government payment-system information and status facilities where applicable."]]
};

const SOURCE_STATES = {
  loading: 'The official portal is being checked. Wait for the issuing authority to finish loading before relying on a notice.',
  empty: 'No current notice or matching record is visible. Ask the responsible office whether the information is published elsewhere.',
  error: 'The official portal could not be reached or returned an error. Retry later or use a contact channel published by the authority.',
  unavailable: 'Live source status is not connected to Civic Help Setu. Open the official portal and confirm the current local notice directly.'
};

export default function ScholarshipBankSeedingGuide() {
  const [completed, setCompleted] = useState([]);
  const [sourceState, setSourceState] = useState('unavailable');
  const [privateNotes, setPrivateNotes] = useState('');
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
        <label htmlFor="private-notes" className="block text-sm font-medium">Optional private preparation notes (stay on this page only)</label>
        <textarea id="private-notes" value={privateNotes} onChange={(event) => setPrivateNotes(event.target.value)} rows={3} maxLength={500} placeholder="Example: date of enquiry, reference label, or question to ask the office." className="w-full rounded-md border border-slate-300 p-3" />
        <p className="text-xs text-slate-500">{privateNotes.length}/500 characters. Notes are not submitted or saved by this guide.</p>
        <button type="button" onClick={() => window.print()} className="rounded-md border border-slate-400 px-4 py-2 text-sm font-semibold hover:bg-slate-50">Print this guide</button>
      </section>

      <p className="border-t border-slate-200 pt-4 text-sm leading-6 text-slate-600">Privacy reminder: use only official channels for submissions. Share the minimum information required, verify the website address before entering data, and never disclose OTPs or passwords.</p>
    </main>
  );
}
