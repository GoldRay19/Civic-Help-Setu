import { useMemo,useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { useSourceReviews } from '../../hooks/useSourceReviews';
import { istDay } from '../../services/issue2356ScholarshipAlertService';
import { documents } from './catalog';
import { assessSource,visibleCatalog } from './model';
import SourceCard from './components/SourceCard';
import RoadRegister from './RoadRegister';
import PublicObservations from './PublicObservations';
import './workspace.css';

const directory=Object.freeze({records:Object.freeze(documents.map(d=>Object.freeze({...d,state:'India',jurisdiction:'India',version:d.version}))),partial:false});
const endpoint='/api/rural-road-source-reviews';

export default function Workspace() {
  const auth=useOptionalAuth();
  const admin=auth?.user?.isClerk&&auth.user.role==='admin'?auth:null;
  const data=useSourceReviews(endpoint,directory);
  const today=istDay(new Date());
  const [filter,setFilter]=useState({query:'',kind:'',status:''});
  const rows=useMemo(()=>visibleCatalog(documents.map(d=>{
    const review=data.reviews[d.id];
    const checked=review?.checked||d.checked;
    const history=documents.filter(item=>item.seriesId===d.seriesId&&item.version<=d.version)
      .sort((a,b)=>a.version-b.version);
    return {...d,review,held:review?.publication==='withheld',pending:review?.pending||[],
      checked,history,freshness:assessSource({...d,checked},today)};
  }),filter,today),[data.reviews,filter,today]);
  return <main className="rr-workspace">
    <header className="rr-hero">
      <small>Public source directory · versioned records</small>
      <h1>Rural road maintenance and seasonal access monitor</h1>
      <p>Connect sourced road identifiers with public works contracts, maintenance schedules, inspections and access notices. The tool does not certify road safety, completion, ownership or contract performance.</p>
      <p>Official publications, resident observations and values derived by the page carry distinct labels. No verified district road-segment dataset is bundled.</p>
      <p role="status">{data.status==='loading'?'Loading source review records…':data.status==='failed'?'Source review unavailable. Confirm links directly or retry.':data.status==='offline'?'Offline. Loaded references remain available; verify changes when connected.':data.status==='partial'?'Some reviews are missing or conflicting. Confirm source details directly.':'Source review status loaded.'}</p>
      <button disabled={['loading','offline'].includes(data.status)} onClick={data.reload}>Refresh editorial reviews</button>
    </header>
    <section aria-labelledby="rr-sources">
      <h2 id="rr-sources">Official rural-road references</h2>
      <p>National programme guidance does not prove a district contract or ownership claim. Search terms and filters apply together. A missing document remains unavailable.</p>
      <div className="rr-grid">
        <label>Search publications<input type="search" maxLength={90} value={filter.query} onChange={e=>setFilter({...filter,query:e.target.value})} /></label>
        <label>Document type<select value={filter.kind} onChange={e=>setFilter({...filter,kind:e.target.value})}><option value="">All types</option>{[...new Set(documents.map(d=>d.kind))].map(k=><option key={k}>{k}</option>)}</select></label>
        <label>Source status<select value={filter.status} onChange={e=>setFilter({...filter,status:e.target.value})}><option value="">All statuses</option>{['current','stale','unknown','future','unavailable'].map(s=><option key={s}>{s}</option>)}</select></label>
      </div>
      <button className="rr-secondary" onClick={()=>setFilter({query:'',kind:'',status:''})}>Reset filters</button>
      <p role="status">{rows.length?rows.length+' publications':'No matching publication. Reset filters or check the issuing authority.'}</p>
      <div className="rr-cards">{rows.map(doc=><SourceCard key={doc.id} doc={doc} data={data} admin={admin} />)}</div>
      <p>The official <a href="https://omms.nic.in/" target="_blank" rel="noopener noreferrer">OMMAS portal</a> may hold road programme records. Check public access for the specific record. The NRIDA annual report describes <a href={documents.find(d=>d.id==='nrida-annual-report-2024-25').url} target="_blank" rel="noopener noreferrer">Meri Sadak</a> for road feedback and complaints. Follow current official instructions there.</p>
    </section>
    <RoadRegister />
    <PublicObservations auth={auth} />
    <section><h2>What matching means</h2><p>Search matches the publication title, summary, record type and issuing agency. The result is not a match to a particular road. Road identifiers, owners and contract links in your private register are your transcriptions and need source confirmation.</p></section>
  </main>;
}
