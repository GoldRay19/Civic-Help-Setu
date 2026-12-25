import { useMemo, useState } from 'react';

const CHECKLIST = [
  'Confirm the fellowship name, cohort and current project period.',
  'Read the award letter and current programme handbook for certificate rules.',
  'Confirm whether a progress, participation or completion certificate is requested.',
  'Ask the supervisor what progress evidence or verification is required.',
  'Confirm which institution or programme office is authorised to issue the certificate.',
  'Submit the request through the official channel and retain its acknowledgement.',
  'Follow up with the issuing office using the reference number.',
];

const SOURCES = [
  { title: 'University Grants Commission', url: 'https://www.ugc.gov.in/', jurisdiction: 'India · Higher education; individual fellowship terms control certificate issuance.' },
  { title: 'Department of Science and Technology', url: 'https://dst.gov.in/', jurisdiction: 'India · Science programmes; check the specific fellowship and implementing agency.' },
  { title: 'Council of Scientific and Industrial Research', url: 'https://www.csir.res.in/', jurisdiction: 'India · CSIR fellowship information; host-institution procedures may also apply.' },
];

const SOURCE_STATES = {
  loading: 'The official programme page is loading. Wait for the notice to finish before relying on it.',
  empty: 'No matching certificate instruction was found. Ask the programme coordinator whether a separate official circular or handbook applies.',
  error: 'The source could not be reached. Retry later or contact the programme office using details published by the institution.',
  unavailable: 'Live source verification is not connected in this guide. Confirm current rules with the programme authority.',
};

export default function ResearchFellowshipCertificateGuide() {
  const [checked, setChecked] = useState([]);
  const [sourceState, setSourceState] = useState('unavailable');
  const [notes, setNotes] = useState('');
  const progress = useMemo(() => Math.round((checked.length / CHECKLIST.length) * 100), [checked.length]);

  function toggle(item) {
    setChecked((current) => current.includes(item) ? current.filter((entry) => entry !== item) : [...current, item]);
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 text-slate-900" aria-labelledby="fellowship-guide-title">
      <header className="space-y-3 border-b pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">Student research · Fellowship documents</p>
        <h1 id="fellowship-guide-title" className="text-3xl font-bold">Research Fellowship Progress Certificate Request Guide</h1>
        <p className="leading-7 text-slate-700">Prepare a programme-specific request for a progress or participation certificate, and identify who verifies the work and who is authorised to issue the document.</p>
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"><strong>Programme variation: </strong>Certificate formats, eligibility, review milestones and issuing authority depend on the fellowship programme and host institution. A supervisor's acknowledgement does not guarantee that a certificate will be issued.</p>
      </header>

      <section className="rounded-xl border p-5">
        <h2 className="text-xl font-semibold">Who verifies and who issues?</h2>
        <p className="mt-2 leading-7">The fellowship supervisor or guide may verify project progress. The host institution's research office may check institutional records or forward the request. The programme's nodal office or funding agency may be the authorised issuer. Confirm these roles in the award letter and current programme handbook rather than assuming they are interchangeable.</p>
        <p className="mt-3 text-sm text-slate-600">Civic Help Setu provides preparation guidance only. The authorised institution or programme office makes the decision and issues any official certificate.</p>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Step-by-step request process</h2>
        <ol className="space-y-3">
          <li className="rounded-lg border p-4"><strong>1. Identify the fellowship.</strong><p className="mt-1 leading-7">Record the programme name, cohort, award or application reference, host institution and project period in your own files.</p></li>
          <li className="rounded-lg border p-4"><strong>2. Check the programme rules.</strong><p className="mt-1 leading-7">Read the current handbook, award letter and official circular. Confirm whether a progress, participation or completion certificate is available and at which milestone.</p></li>
          <li className="rounded-lg border p-4"><strong>3. Ask the supervisor to verify progress.</strong><p className="mt-1 leading-7">Check whether a progress report, review record or signed forwarding note is required. Use only the format specified by the programme.</p></li>
          <li className="rounded-lg border p-4"><strong>4. Confirm the issuing authority.</strong><p className="mt-1 leading-7">Ask the institution research office or programme coordinator which office accepts the request and which office actually issues the certificate.</p></li>
          <li className="rounded-lg border p-4"><strong>5. Submit and retain proof.</strong><p className="mt-1 leading-7">Submit the minimum required information through the verified official channel. Keep the dated acknowledgement and any published reference number.</p></li>
          <li className="rounded-lg border p-4"><strong>6. Follow up through the official route.</strong><p className="mt-1 leading-7">Ask about the request status using its reference. If a certificate is not provided, ask whether the programme rules allow an alternative progress confirmation.</p></li>
        </ol>
      </section>

      <section className="space-y-3 rounded-xl border p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">Request preparation checklist</h2><span aria-live="polite">{checked.length} of {CHECKLIST.length} complete · {progress}%</span></div>
        <progress className="w-full accent-indigo-700" value={checked.length} max={CHECKLIST.length} aria-label="Checklist completion" />
        <ul className="space-y-2">{CHECKLIST.map((item) => <li key={item}><label className="flex items-start gap-3 rounded-md p-2"><input type="checkbox" checked={checked.includes(item)} onChange={() => toggle(item)} className="mt-1" /><span>{item}</span></label></li>)}</ul>
      </section>

      <section className="space-y-3 rounded-xl border p-5">
        <h2 className="text-xl font-semibold">Official source availability</h2>
        <label className="block text-sm font-medium" htmlFor="fellowship-source-state">Select what happened when you opened the official programme source</label>
        <select id="fellowship-source-state" className="w-full rounded-md border p-2" value={sourceState} onChange={(event) => setSourceState(event.target.value)}>
          <option value="loading">Still loading</option><option value="empty">No matching instruction found</option><option value="error">Page unavailable or returned an error</option><option value="unavailable">Live verification not connected</option>
        </select>
        <p role={sourceState === 'error' ? 'alert' : 'status'} aria-live="polite" className="rounded-md bg-slate-50 p-3 text-sm">{SOURCE_STATES[sourceState]}</p>
        <p className="text-xs text-slate-500">This is a user-selected status note, not an automatic live check. Source freshness has not been verified by this page.</p>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Official source entry points</h2>
        <ul className="grid gap-3 md:grid-cols-2">{SOURCES.map((source) => <li key={source.url} className="rounded-lg border p-4"><a className="font-semibold text-indigo-800 underline" href={source.url} target="_blank" rel="noreferrer">{source.title}</a><p className="mt-2 text-sm">{source.jurisdiction}</p><p className="mt-2 text-xs text-slate-500">Last verified: not yet verified. Check the current programme notice and handbook.</p></li>)}</ul>
      </section>

      <section className="space-y-3 rounded-xl border p-5">
        <h2 className="text-xl font-semibold">Private follow-up notes</h2>
        <p className="text-sm">Notes remain in this page state and are not submitted or saved. Do not enter passwords, OTPs, bank credentials or unnecessary personal information.</p>
        <label className="block text-sm font-medium" htmlFor="fellowship-notes">Optional notes</label>
        <textarea id="fellowship-notes" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} rows={3} className="w-full rounded-md border p-3" />
        <p className="text-xs text-slate-500">{notes.length}/500 characters.</p>
        <button type="button" onClick={() => window.print()} className="rounded-md border px-4 py-2">Print this guide</button>
      </section>
    </main>
  );
}
