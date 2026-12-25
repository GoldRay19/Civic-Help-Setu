import React,{useMemo,useState,useEffect}from'react'; import'./workspace.css'; import{loadEntries,getEntriesByCredentialType,getEntriesByStatus,getGovernmentVerifiedEntries,isEntryExpired,checkForDuplicateProvider}from'./engine.js'; const cfg={
  "title": "Community Disaster Volunteer Credential and Training Verification Directory",
  "summary": "Find verified disaster preparedness training and volunteer programmes. Catalogue official training programmes, eligibility and registration routes. Distinguish government credentials from informal participation certificates.",
  "credentialTypes": {
    "government": "Government-recognised",
    "informal": "Informal participation certificate",
    "expired": "Expired certificate"
  },
  "resourceTypes": {
    "firstAid": "First Aid",
    "evacuation": "Evacuation Procedures",
    "communication": "Community Communication",
    "shelter": "Shelter Management",
    "water": "Water Management",
    "transport": "Accessible Transport"
  },
  "tasks": [
    {
      "id": "browse",
      "label": "Browse training programmes",
      "detail": "Search and filter training programmes by type, status, and issuing authority."
    },
    {
      "id": "filter",
      "label": "Filter by credential type and status",
      "detail": "Distinguish government credentials from informal participation certificates using the credential type filter."
    },
    {
      "id": "details",
      "label": "View programme details",
      "detail": "See training modules, eligibility, registration routes, renewal requirements and issuing body for any programme."
    },
    {
      "id": "verify",
      "label": "Check verification status",
      "detail": "View the last verification date and verification history for any directory entry."
    },
    {
      "id": "check-expired",
      "label": "Test expired courses",
      "detail": "Identify and flag expired training certificates and modules."
    },
    {
      "id": "duplicate",
      "label": "Test duplicate provider submissions",
      "detail": "Check for duplicate provider submissions in the directory."
    },
    {
      "id": "accessibility",
      "label": "Ensure accessibility and mobile support",
      "detail": "Verify that learning materials are accessible and the directory works on mobile devices."
    }
  ],
  "prompts": [
    "What type of training are you looking for (first aid, evacuation, communication)?",
    "Do you need government-recognised credentials or informal certificates?",
    "Are you searching for verified or unverified programmes?",
    "Which issuing authority should the training have?",
    "Is the course still valid (not expired)?"
  ],
  "verify": [
    "Official training centre / course coordinator",
    "District Disaster Management Authority portal",
    "Red Cross / Red Crescent Society records",
    "Local Panchayat volunteer records"
  ]
}; export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[credentialType,Sc]=useState(''),[status,Ss]=useState(''),[resource,St]=useState(''),[searchDate,Sdt]=useState(''),[msg,Sm]=useState(''); const entries=useMemo(()=>loadEntries(),[]); const filtered=useMemo(()=>{let result=entries; if(q) result=result.filter(e=>e.title.toLowerCase().includes(q.toLowerCase()) || e.issuingAuthority.toLowerCase().includes(q.toLowerCase())); if(credentialType) result=result.filter(e=>e.credentialType===credentialType); if(status) result=result.filter(e=>e.status===status); if(resource) result=result.filter(e=>e.modules.some(m=>m.title.toLowerCase().includes(resource.toLowerCase()))); return result;},[q,credentialType,status,resource]); const p=useMemo(()=>({completed:done.length,total:cfg.tasks.length,percent:cfg.tasks.length?Math.round(done.length/cfg.tasks.length*100):0}),[done]); const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]); function exportCsv(){const header='ID,Title,Credential Type,Status,Issuing Authority,Last Verified\n'; const rows=filtered.map(e=>{const vh=e.verificationHistory.at(-1); const lastVerified=vh?.date||'Never'; return`${e.id},${e.title},${e.credentialType},${e.status},${e.issuingAuthority},${lastVerified}`;}); return[header,...rows].join('\n');} const csvBlob=new Blob([exportCsv()],{type:'text/csv;charset=utf-8'}); const download=()=>{URLrevoke=URL.createObjectURL; URLre=csvBlob; const a=document.createElement('a'); a.href=URLrevoke(csvBlob); a.download='disaster-volunteer-credential-directory.csv'; a.click(); URL.revokeObjectURL(a.href); Sm('CSV exported.');}; const govVerified=useMemo(()=>getGovernmentVerifiedEntries(entries),[entries]); const expiredEntries=useMemo(()=>entries.filter(e=>isEntryExpired(e)),[entries]); const dupResult=useMemo(()=>checkForDuplicateProvider(entries,''),[entries]); const progress=p; return <main className="cg-page"> <header className="cg-hero"> <span className="cg-kicker">Disaster Preparedness · Volunteer Credentials</span> <h1>{cfg.title}</h1> <p>{cfg.summary}</p> <div className="cg-alert" role="note"> <b>Verification:</b> Never label an unverified certificate as government-recognised. Directory entries show issuing authority and last verification date. </div> </header> <div className="cg-progress"> <div> <span>Preparation progress</span> <b>{progress.completed}/{progress.total} · {progress.percent}%</b> </div> <div className="cg-track"> <i style={{width:progress.percent+'%'}}/> </div> </div> </header> <div className="cg-grid"> <section className="cg-main"> <article className="cg-card"> <span className="cg-kicker">01 · Browse programmes</span> <h2>Training Programme Directory</h2> <div className="cg-search-bar"> <input className="cg-search-input" aria-label="Search training programmes" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search by title or issuing authority…"/> <select className="cg-select" onChange={e=>Sc(e.target.value)}> <option value="">All credential types</option> <option value="government">Government-recognised</option> <option value="informal">Informal participation certificate</option> <option value="expired">Expired certificate</option> </select> <select className="cg-select" onChange={e=>Ss(e.target.value)}> <option value="">All statuses</option> <option value="verified">Verified</option> <option value="unverified">Unverified</option> <option value="expired">Expired</option> </select> <select className="cg-select" onChange={e=>St(e.target.value)}> <option value="">All resource types</option> <option value="firstAid">First Aid</option> <option value="evacuation">Evacuation Procedures</option> <option value="communication">Community Communication</option> <option value="shelter">Shelter Management</option> <option value="water">Water Management</option> <option value="transport">Accessible Transport</option> </select> </div> {filtered.length===0?<p className="cg-muted">No matching programmes found.</p>:(filtered.map((e)=> <article className="cg-programme-card" key={e.id}> <h3>{e.title}</h3> <div className="cg-programme-meta"> <span className={e.credentialType=== 'government' ? 'cg-badge gov' : e.credentialType=== 'informal' ? 'cg-badge informal' : 'cg-badge expired'}>{cfg.credentialTypes[e.credentialType]}</span> <span className={e.status=== 'verified' ? 'cg-badge verified' : e.status=== 'expired' ? 'cg-badge expired' : 'cg-badge unverified'}>${cfg.status[e.status]}</span> <small>Issuing: {e.issuingAuthority}</small> </div> <p className="cg-programme-desc">{e.modules.at(0)?.title||'No modules listed'} • {e.modules.length} module{s>1?:e.modules.length}</p> <button className="cg-btn-mini" onClick={()=>{Sm(`View: ${e.title}`);}}>View Details</button> </article>))} <article className="cg-card"> <span className="cg-kicker">02 · Filter & Search</span> <h2>Search Criteria</h2> <details> <summary>Filter options</summary> <p>Use the search bar and dropdowns above to filter programmes.</p> <ul>{cfg.prompts.map(x=> <li key={x}>{x}</li>)}</ul> </details> </article> <article className="cg-card"> <span className="cg-kicker">03 · Verify & Check</span> <h2>Verification & Expiry Check</h2> <details> <summary>Verification status</summary> <p>Shows issuing authority and last verification date for each entry.</p> <div className="cg-fields"> <div className="cg-field"> <label>Government-verified programmes</label> <p>{govVerified.length} found</p> </div> <div className="cg-field"> <label>Expired courses</label> <p>{expiredEntries.length} found</p> </div> <div className="cg-field"> <label>Duplicate providers</label> <p>{dupResult.count} providers found ({dupResult.hasDuplicates?'with duplicates':'no duplicates'})</p> </div> </div> </details> </article> <article className="cg-card"> <span className="cg-kicker">04 · Accessibility</span> <h2>Accessibility & Mobile Support</h2> <details> <summary>Support information</summary> <p>This directory is designed to be accessible and work on mobile devices.</p> <ul> <li>Semantic HTML structure with proper headings and labels</li> <li>Responsive design that adapts to screen size</li> <li>Keyboard-navigable filters and search</li> <li>High-contrast mode compatible</li> <li>Screen reader friendly labels and descriptions</li> </ul> </details> </article> </section> <aside className="cg-side"> <article className="cg-card"> <h2>Official sources</h2> <ul>{cfg.verify.map(x=> <li key={x}>{x}</li>)}</ul> </article> <article className="cg-card"> <h2>Download directory</h2> <p>Export the current search results as CSV for offline use or record-keeping.</p> <button className="cg-button" onClick={download}>Download as CSV</button> </article> <article className="cg-card"> <h2>Community readiness checklist</h2> <ul> <li><b>First Aid:</b> Basic wound care, CPR, burn treatment training</li> <li><b>Evacuation:</b> Route identification, group management, transport coordination</li> <li><b>Communication:</b> Radio communication, mobile alert systems, message relay</li> <li><b>Shelter:</b> Management and resource allocation</li> <li><b>Water:</b> Water management and distribution</li> </ul> </article> </aside> </div> </main> }
