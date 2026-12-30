import React, { useMemo, useState } from 'react';
import './workspace.css';
import {
  buildRecord,
  getProgress,
  matchesQuery,
  evaluateSourceHealth,
  buildSourceMap,
  enrichHomeRecord,
  filterHomeRecords,
  computeDataHealthSummary,
} from './engine.js';

const cfg = {
  title: 'State Old Age Home Registration, Inspection Findings and Resident Grievance Directory',
  summary:
    'Create a verified directory of registered elder-care homes and public facilities with available inspection information, service details and official complaint channels. Add dated source references, accessibility details and safeguards for sensitive resident information.',
  tasks: [
    {
      id: 'home',
      label: 'Identify the home and managing department',
      detail:
        'Confirm the facility name, district, ownership and responsible social welfare or senior-citizen department.',
    },
    {
      id: 'category',
      label: 'Select facility category',
      detail:
        'Choose government-run, grant-supported (AVYAY/IPSrC/e-Anudaan), private paid, or unverified-claim category.',
    },
    {
      id: 'jurisdiction',
      label: 'Filter by jurisdiction',
      detail:
        'Select state/UT and district scope to narrow the directory to relevant regions.',
    },
    {
      id: 'inspection',
      label: 'Locate public inspection and compliance information',
      detail:
        'Ask which inspection reports or facility standards are publicly available and their publication dates.',
    },
    {
      id: 'grievance',
      label: 'Review grievance and safeguarding arrangements',
      detail:
        'Confirm the official complaint contact, visitor policy and emergency escalation process without requesting resident identities.',
    },
    {
      id: 'accessibility',
      label: 'Check accessibility details',
      detail:
        'Review ramp availability, accessible washrooms, lift access, and corridor width per RPwD Act 2016 norms.',
    },
    {
      id: 'visit',
      label: 'Confirm a safe enquiry or visit process',
      detail:
        'Check visiting hours, appointment rules, accessibility and what information a prospective resident or family may bring.',
    }
  ],
  prompts: [
    'What is the current registration status of this old-age home?',
    'Are inspection reports and service standards publicly available?',
    'What is the official grievance and safeguarding route?',
    'What accessibility features are available at the facility?'
  ],
  verify: [
    'State/UT social welfare or senior-citizen department',
    'District social welfare office and official old-age-home directory',
    'Facility's published admission, fee and visitor rules',
    'Public inspection / monitoring reports and grievance channel'
  ]
};

export default function Workspace() {
  const [q, Sq] = useState(''),
    [done, Sd] = useState([]),
    [home, Sh] = useState(''),
    [category, Sc] = useState('all'),
    [jurisdiction, Sj] = useState('all'),
    [district, Sd2] = useState(''),
    [date, Sdt] = useState(''),
    [status, Ss] = useState('Not confirmed'),
    [notes, Sn] = useState(''),
    [msg, Sm] = useState('');

  const p = getProgress(cfg.tasks, done);
  const items = useMemo(
    () => cfg.tasks.filter(x => matchesQuery(x, q)),
    [q]
  );

  const records = useMemo(() => {
    // Default demo records - in production these would come from a data loader
    return [
      {
        id: 'home-dl-delhi',
        name: 'Old Age Home, Delhi',
        jurisdiction: 'DL',
        district: 'Delhi',
        department: 'Department of Social Welfare, Govt. of NCT of Delhi',
        category: 'government_run',
        sourceId: 'mosje-main',
        inspectionSourceId: 'mosje-main',
        publicationDate: '2023-04-01',
        effectiveDate: '2023-04-01',
        lastVerifiedDate: '2026-12-26',
        wardenContactNote: 'DSWO Official Contact',
        notes: 'Verified government-run old-age home under MWPSC Act 2007',
      },
      {
        id: 'home-ka-bengaluru',
        name: 'Karnataka Senior Citizens Home',
        jurisdiction: 'KA',
        district: 'Bengaluru Urban',
        department: 'Dept. for Empowerment of Differently Abled and Senior Citizens',
        category: 'grant_supported',
        sourceId: 'mosje-eanudaan',
        inspectionSourceId: 'mosje-eanudaan',
        publicationDate: '2024-05-01',
        effectiveDate: '2024-05-01',
        lastVerifiedDate: '2026-08-12',
        wardenContactNote: 'District Officer',
        notes: 'Grant-supported home under MoSJE AVYAY/IPSrC',
      },
      {
        id: 'home-mh-mumbai',
        name: 'Mumbai Private Senior Home',
        jurisdiction: 'MH',
        district: 'Mumbai',
        department: 'Social Justice & Special Assistance Dept.',
        category: 'private_facility',
        sourceId: 'mohua-retirement-home-guidelines',
        inspectionSourceId: 'mosje-main',
        publicationDate: '2025-01-15',
        effectiveDate: '2025-01-15',
        lastVerifiedDate: '2026-12-20',
        wardenContactNote: 'Private Facility Contact',
        notes: 'Privately operated home; verify MWPSC registration and fire safety',
      },
    ];
  }, []);

  const enrichedRecords = useMemo(
    () => records.map((r) => enrichHomeRecord(r, buildSourceMap(), effectiveRefDate)),
    [records, effectiveRefDate]
  );

  const effectiveRefDate = date || DEFAULT_REFERENCE_DATE;

  const filteredRecords = useMemo(
    () =>
      filterHomeRecords(enrichedRecords, {
        query: q,
        jurisdiction,
        department: category === 'all' ? undefined : undefined,
        category,
        district,
        dataStatus: status,
        sortBy: 'name',
        sortDir: 'asc',
      }),
    [enrichedRecords, q, jurisdiction, category, district, status]
  );

  const healthSummary = useMemo(
    () => computeDataHealthSummary(SOURCES, enrichedRecords, effectiveRefDate),
    [SOURCES, enrichedRecords, effectiveRefDate]
  );

  const toggle = id => Sd(v => v.includes(id) ? v.filter(x => x !== id) : [...v, id]);

  function download() {
    const record = buildRecord({
      title: cfg.title,
      place: home,
      authority: district,
      date: effectiveRefDate,
      category: status,
      notes,
      completed: cfg.tasks.filter(x => done.includes(x.id)).map(x => x.label)
    });
    const u = URL.createObjectURL(new Blob([record], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = u;
    a.download = 'old-age-home-directory-enquiry.txt';
    a.click();
    URL.revokeObjectURL(u);
    Sm('Facility enquiry note downloaded. Confirm admission and visit details with the department.');
  }

  function handleSort(column) {
    // Handle sort logic similar to hostel directory
    const currentDir = sortBy === column ? (sortDir === 'asc' ? 'desc' : 'asc') : 'asc';
    setSortBy(column);
    setSortDir(currentDir);
  }

  return (
    <main className="cg-page">
      <header className="cg-hero">
        <span className="cg-kicker">Senior citizen services · Residential care</span>
        <h1>{cfg.title}</h1>
        <p>{cfg.summary}</p>
        <div className="cg-alert" role="note">
          <b>Resident dignity:</b> Do not enter residents' names, health details, room numbers or private family information. Confirm current admission and safeguarding arrangements through the official facility process.
        </div>
        <div className="cg-progress">
          <div><span>Preparation progress</span><b>{p.completed}/{p.total} · {p.percent}%</b></div>
          <div className="cg-track"><i style={{width:p.percent+'%'}}/></div>
        </div>
      </header>
      <div className="cg-grid">
        <section className="cg-main">
          <article className="cg-card">
            <span className="cg-kicker">01 · Verify the facility</span>
            <h2>Registration and inspection checklist</h2>
            <input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search checks…"/>
            {items.map(x=><label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}><input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/><span><b>{x.label}</b><small>{x.detail}</small></span></label>)}
            {!items.length&&<p className="cg-muted">No matching checks.</p>}
          </article>
          <article className="cg-card">
            <span className="cg-kicker">02 · Ask the facility</span>
            <h2>Questions before an enquiry or visit</h2>
            <ul>{cfg.prompts.map(x=><li key={x}>{x}</li>)}</ul>
          </article>
          <article className="cg-card">
            <span className="cg-kicker">03 · Keep a reference</span>
            <h2>Facility worksheet</h2>
            <div className="cg-fields">
              <label>Home / facility name<input value={home} onChange={e=>Sh(e.target.value)} maxLength={140}/></label>
              <label>Category<select value={category} onChange={e=>Sc(e.target.value)}><option value="all">All</option><option value="government_run">Government-Run</option><option value="grant_supported">Grant-Supported (AVYAY/IPSrC)</option><option value="private_facility">Private Paid</option><option value="unverified_claim">Unverified Claim</option></select></label>
              <label>District / managing department<input value={district} onChange={e=>Sd2(e.target.value)} maxLength={140}/></label>
              <label>Date information checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/></label>
              <label>Enquiry status<select value={status} onChange={e=>Ss(e.target.value)}><option>Not confirmed</option><option>Registration located</option><option>Inspection report located</option><option>Grievance process confirmed by office</option><option>Details unclear</option></select></label>
              <label className="cg-wide">Public facility information / questions<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record public admission rules, fee details, report date or questions. Do not include resident details."/></label>
            </div>
            <div className="cg-actions">
              <button type="button" onClick={download}>Download enquiry note</button>
              <button className="cg-secondary" type="button" onClick={()=>{Sh('');Sd2('');Sdt('');Ss('Not confirmed');Sn('');Sd([]);Sm('Worksheet cleared.')}}>Clear</button>
            </div>
            <p className="cg-status" aria-live="polite">{msg||'No vacancy, admission decision or inspection result is verified by this workspace.'}</p>
          </article>
        </section>
        <aside className="cg-side">
          <article className="cg-card">
            <h2>Official sources</h2>
            <ul>{cfg.verify.map(x=><li key={x}>{x}</li>)}</ul>
          </article>
          <article className="cg-card">
            <h2>Data health summary</h2>
            <div className="cg-stats">
              <div className="cg-stat"><span>{healthSummary.verifiedSources}</span><span>Verified sources</span></div>
              <div className="cg-stat"><span>{healthSummary.staleSources}</span><span>Stale sources (>90 days)</span></div>
              <div className="cg-stat"><span>{healthSummary.brokenSources}</span><span>Broken links</span></div>
              <div className="cg-stat"><span>{healthSummary.unavailableSources}</span><span>Unavailable sources</span></div>
            </div>
          </article>
          <article className="cg-card">
            <h2>Facility categories</h2>
            <ul>
              <li><strong>Government-Run:</strong> Funded and operated by State/UT Social Welfare Department</li>
              <li><strong>Grant-Supported:</strong> AVYAY/IPSrC or State Grant-in-Aid via e-Anudaan portal</li>
              <li><strong>Private Facility:</strong> Privately operated; verify MWPSC registration and fire safety</li>
              <li><strong>Unverified Claim:</strong> Requires official DSWO verification</li>
            </ul>
          </article>
        </aside>
      </div>
    </main>
  );
}