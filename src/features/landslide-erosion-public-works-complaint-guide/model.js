export const FEATURE={
  "title": "[NSOC26][level3][feature] Landslide and erosion public works complaint jurisdiction guide",
  "summary": "Help residents prepare complaints about landslides, slope erosion, retaining-wall damage and blocked public access, and identify the public authority responsible for the affected asset.",
  "jurisdiction": "Responsibility may rest with a municipal body, rural works department, road-owning agency, irrigation department or disaster management authority. Confirm asset ownership and boundaries from official sources.",
  "categories": [
    "Landslide or slope movement concern",
    "Erosion or retaining-wall damage",
    "Blocked public access",
    "Road or drainage asset defect",
    "Multi-agency jurisdiction query",
    "Complaint acknowledgement or review"
  ],
  "stages": [
    {
      "title": "Describe the public asset",
      "detail": "Identify the road, retaining wall, drain or public slope by its general locality and apparent owner, if publicly known."
    },
    {
      "title": "Check asset ownership",
      "detail": "Review municipal, rural works, road authority or irrigation asset records before choosing a complaint route."
    },
    {
      "title": "Separate immediate danger from routine defects",
      "detail": "Use locally published emergency instructions for immediate danger; use routine public works channels for non-urgent maintenance reports."
    },
    {
      "title": "Prepare a safe observation record",
      "detail": "Record date, general location and visible condition from a safe public place. Do not approach unstable slopes."
    },
    {
      "title": "Route and track the complaint",
      "detail": "Submit through the competent authority's official channel and request referral if asset ownership is unclear."
    }
  ],
  "checklist": [
    {
      "id": "asset",
      "label": "Affected public asset and general locality identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "owner",
      "label": "Asset-owning authority checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "jurisdiction",
      "label": "Municipal, rural, road or disaster authority considered",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "safety",
      "label": "Observation gathered from a safe public place",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "evidence",
      "label": "Date and factual description recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "routing",
      "label": "Multi-agency responsibility or referral clarified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "acknowledgement",
      "label": "Official complaint reference retained privately",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "General locality and public asset description",
    "Observation date and time",
    "Non-technical description of visible damage",
    "Public asset register or road authority source URL",
    "Complaint acknowledgement or referral reference"
  ],
  "scenarios": [
    {
      "title": "A retaining wall borders a public road",
      "detail": "Check the road-owning agency and local works department's asset responsibilities before routing the report."
    },
    {
      "title": "The slope appears unstable now",
      "detail": "Do not approach or inspect it. Follow local emergency instructions and contact the published emergency or disaster response channel."
    },
    {
      "title": "Two agencies claim different responsibilities",
      "detail": "Ask the receiving authority to confirm the asset owner or formally refer the complaint to the competent department."
    }
  ],
  "privacy": [
    "Do not enter unstable, restricted or privately owned areas to collect evidence.",
    "Do not publish exact coordinates of vulnerable infrastructure if doing so could increase risk.",
    "This guide does not assess slope stability or replace emergency engineering inspection."
  ],
  "sources": [
    "District Disaster Management Authority and State Disaster Management Authority official portals.",
    "Municipal engineering, rural works and road-owning agency official asset / complaint portals.",
    "National Disaster Management Authority: https://ndma.gov.in/ — public preparedness information."
  ]
};
export const RECORD_STATUSES=Object.freeze(['Unverified','Reviewed recently','Aging source','Outdated source','Date needs checking']);
export function parseIsoDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return null;const date=new Date(value+'T00:00:00.000Z');return Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==value?null:date;}
export function isSafeSourceUrl(value){try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password;}catch{return false;}}
export function validateRecord(record){const errors=[];if(!String(record?.title||'').trim())errors.push('A public record title is required.');if(!String(record?.jurisdiction||'').trim())errors.push('A State/UT, district or local authority is required.');if(!isSafeSourceUrl(record?.sourceUrl||''))errors.push('Enter an HTTPS source URL without embedded credentials.');if(record?.publicationDate&&!parseIsoDate(record.publicationDate))errors.push('Publication date must be a valid calendar date.');if(record?.lastChecked&&!parseIsoDate(record.lastChecked))errors.push('Last-checked date must be a valid calendar date.');if(record?.publicationDate&&record?.lastChecked&&parseIsoDate(record.publicationDate)&&parseIsoDate(record.lastChecked)&&parseIsoDate(record.lastChecked)<parseIsoDate(record.publicationDate))errors.push('Last-checked date cannot be earlier than the publication date.');return errors;}
export function classifyRecord(record,today=new Date()){if(!record?.sourceUrl||!isSafeSourceUrl(record.sourceUrl)||!record?.lastChecked)return 'Unverified';const checked=parseIsoDate(record.lastChecked),current=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()));if(!checked||checked>current)return 'Date needs checking';const age=Math.floor((current.getTime()-checked.getTime())/86400000);if(age>365)return 'Outdated source';if(age>180)return 'Aging source';return 'Reviewed recently';}
export function filterRecords(records,filters={}){const query=String(filters.query||'').trim().toLowerCase();return records.filter(record=>{const text=[record.title,record.jurisdiction,record.category,record.notes].join(' ').toLowerCase();return(!query||text.includes(query))&&(!filters.category||record.category===filters.category)&&(!filters.status||classifyRecord(record,filters.today)===filters.status);});}
export function summarizeRecords(records,today=new Date()){return records.reduce((result,record)=>{result.total++;const state=classifyRecord(record,today);result[state]=(result[state]||0)+1;return result;},{total:0,'Unverified':0,'Reviewed recently':0,'Aging source':0,'Outdated source':0,'Date needs checking':0});}
export function buildPreparationNote({jurisdiction,concern,notes,records=[]}){const safe=value=>String(value||'').trim().replace(/[<>]/g,'').slice(0,600);return[FEATURE.title,'','Jurisdiction: '+(safe(jurisdiction)||'To be confirmed'),'Concern / request: '+(safe(concern)||'Not specified'),'','Public source records:',...(records.length?records.map(item=>'- '+safe(item.title)+' | '+safe(item.sourceUrl)+' | '+classifyRecord(item)):['- None added in this session']),'','Observations: '+(safe(notes)||'None'),'','Please confirm the applicable process, responsible office and current public information. This is a citizen-prepared enquiry, not an official finding or submission.'].join('\n');}
