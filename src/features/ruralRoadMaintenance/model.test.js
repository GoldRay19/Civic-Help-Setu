import { describe,expect,it } from 'vitest';
import { assessSource,citation,createDocument,documents,orderTimeline,validCatalogDocument,validCatalogDocuments,validRoadRecord,visibleCatalog } from './model';

const today='2026-12-28';
const blank={id:'maharashtra-pune-road-7',segmentId:'Pune/7',name:'Road 7',state:'Maharashtra',district:'Pune',
  block:'Block A',ownerClaim:'Rural works division',ownerSourceTitle:'Road inventory extract',
  ownerSourceUrl:'https://roads.maharashtra.gov.in/road-list',createdOn:today,version:1,documents:[],observations:[],
  provenance:'user-transcribed-public-record',publication:'private-draft'};
const documentInput={kind:'contract',title:'Contract notice',url:'https://roads.maharashtra.gov.in/contracts/7',
  authorityId:'State road division as printed',authorityName:'State road division',jurisdiction:'Pune',
  published:'2026-10-01',effectiveFrom:'2026-10-01',effectiveTo:'2027-02-01',eventDate:'2026-10-01',checksum:''};

describe('catalog provenance and freshness',()=>{
  it('validates all documented official source metadata and exposes citations',()=>{
    expect(documents.every(validCatalogDocument)).toBe(true);
    expect(validCatalogDocuments(documents)).toBe(true);
    expect(citation(documents[0])).toContain(documents[0].url);
    expect(citation(documents[0])).toContain('Last checked 2026-12-28');
  });
  it.each([['2026-12-28','current'],['2027-03-28','current'],['2027-03-29','stale'],['invalid','unknown']])('classifies source review at %s', (date,status)=>{
      expect(assessSource(documents[0],date).status).toBe(status);
    });
  it('identifies an invalid future verification date',()=>{
    expect(assessSource({...documents[0],checked:'2027-01-01'},today).status).toBe('future');
  });
  it('rejects invalid authority hosts, checksums, dates, and broken version links',()=>{
    expect(validCatalogDocument({...documents[0],url:'https://pmgsy.nic.in.evil.example/notice'})).toBe(false);
    expect(validCatalogDocument({...documents[0],published:'2027-01-01'})).toBe(false);
    expect(validCatalogDocument({...documents[0],checksum:'sha256:123'})).toBe(false);
    expect(validCatalogDocument({...documents[0],previous:'prior'})).toBe(false);
    expect(validCatalogDocument({...documents[0],topics:['<script>']})).toBe(false);
  });
  it('requires a versioned source record to link to the prior record in the same series',()=>{
    const prior=documents[0];
    const next={...prior,id:'nrida-pbmc-sop-v2',version:2,previous:prior.id,checked:'2027-01-01',
      retrievedAt:'2027-01-01T00:00:00.000Z'};
    expect(validCatalogDocuments([...documents,next])).toBe(true);
    expect(validCatalogDocuments([...documents,{...next,previous:documents[1].id}])).toBe(false);
    expect(validCatalogDocuments([...documents,next,next])).toBe(false);
  });
  it('filters with stable ordering and deterministic combined terms',()=>{
    expect(visibleCatalog(documents,{query:'maintenance',kind:'maintenance-policy'},today).map(x=>x.id))
      .toEqual(['nrida-pbmc-sop']);
    expect(visibleCatalog(documents,{query:'missing',kind:'',status:''},today)).toEqual([]);
    expect(visibleCatalog([...documents].reverse(),{query:'',kind:'',status:''},today).map(x=>x.id))
      .toEqual(visibleCatalog(documents,{query:'',kind:'',status:''},today).map(x=>x.id));
  });
});

describe('private road records and timeline',()=>{
  it('requires road ID, owner attribution and an HTTPS source while labelling the entry unverified',()=>{
    expect(validRoadRecord(blank,{today})).toBe(true);
    expect(validRoadRecord({...blank,segmentId:''},{today})).toBe(false);
    expect(validRoadRecord({...blank,ownerSourceUrl:'http://roads.maharashtra.gov.in/road-list'},{today})).toBe(false);
    expect(validRoadRecord({...blank,documents:{}},{today})).toBe(false);
    expect(validRoadRecord({...blank,observations:[{id:'x',kind:'surface',observedOn:today,status:'reported',
      provenance:'official-inspection',publication:'official'}]},{today})).toBe(false);
  });
  it('validates dates and lineage and retains superseded document versions',()=>{
    const first=createDocument(documentInput,'contract-7',today);
    expect(first.version).toBe(1);
    const second=createDocument({...documentInput,title:'Amended contract',published:'2026-11-01',
      eventDate:'2026-11-01'},'contract-7',today,2);
    expect(second).toMatchObject({version:2,previous:1});
    const record={...blank,documents:[first,second]};
    expect(validRoadRecord(record,{today})).toBe(true);
    expect(orderTimeline(record).map(x=>x.title)).toEqual(['Contract notice','Amended contract']);
    expect(createDocument({...documentInput,url:'javascript:alert(1)'},'bad',today)).toBe(null);
    expect(createDocument({...documentInput,title:null},'bad-title',today)).toBe(null);
    expect(createDocument({...documentInput,eventDate:'2027-01-01'},'future-event',today)).toBe(null);
    expect(validRoadRecord({...record,documents:[first,{...second,previous:null}]},{today})).toBe(false);
  });
  it('keeps community observations separate from sourced documents and official findings',()=>{
    const observation={id:'observation-1',kind:'seasonal-access',observedOn:today,status:'reported',
      provenance:'community-observation',publication:'private-unverified'};
    const timeline=orderTimeline({...blank,observations:[observation]});
    expect(timeline[0].status).toContain('private/unverified');
    expect(timeline[0].href).toBe(null);
  });
});
