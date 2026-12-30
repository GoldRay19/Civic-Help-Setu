export const FEATURE={
  "title": "[NSOC26][level3][feature] Public sports facility booking and maintenance complaint directory",
  "summary": "Help residents discover public playgrounds, stadiums, swimming pools and sports centres, check official booking and fee information, and prepare maintenance complaints.",
  "jurisdiction": "Facilities may be managed by municipal bodies, State sports departments, development authorities, schools or public trusts. Show booking status, fees and accessibility only when supported by a dated official source.",
  "categories": [
    "Facility directory record",
    "Booking or reservation process",
    "Published fee schedule",
    "Accessibility information",
    "Maintenance or safety complaint",
    "Facility status correction"
  ],
  "stages": [
    {
      "title": "Identify the facility owner",
      "detail": "Check the municipal, State sports department or public authority responsible for the facility."
    },
    {
      "title": "Locate official booking information",
      "detail": "Use the facility's official booking portal or published notice and record any stated booking window."
    },
    {
      "title": "Check fees and user categories",
      "detail": "Capture the published fee schedule and effective date; do not infer a fee from third-party listings."
    },
    {
      "title": "Review accessibility and maintenance details",
      "detail": "Record only facilities and service conditions confirmed by the operator or authority."
    },
    {
      "title": "Route a maintenance complaint",
      "detail": "Use the facility manager or local authority's published complaint channel and retain the acknowledgement."
    }
  ],
  "checklist": [
    {
      "id": "facility",
      "label": "Facility name, type and owner identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "booking",
      "label": "Official booking channel and rules checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "fees",
      "label": "Published fee schedule and effective date recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "accessibility",
      "label": "Accessibility details confirmed from a public source",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "status",
      "label": "No unsupported live availability shown",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "maintenance",
      "label": "Maintenance or safety issue described factually",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "complaint",
      "label": "Official facility or local authority route confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Public facility name and locality",
    "Official booking page or public notice URL",
    "Fee schedule title and effective date",
    "Accessibility information source and review date",
    "Maintenance complaint acknowledgement"
  ],
  "scenarios": [
    {
      "title": "A booking link is outdated",
      "detail": "Use the facility owner's official website to confirm the replacement channel before entering personal details."
    },
    {
      "title": "Fee information is missing",
      "detail": "Ask the facility operator for the current approved fee schedule and effective date."
    },
    {
      "title": "A facility appears closed",
      "detail": "Mark status as unconfirmed unless the authority publishes a closure or reopening notice."
    }
  ],
  "privacy": [
    "Do not collect children's names, school details or participant health information.",
    "Do not display live availability unless connected to an official current booking source.",
    "Do not publish staff personal contact details or private booking information."
  ],
  "sources": [
    "State/UT Sports Department and Directorate of Sports official portals.",
    "Municipal corporation, development authority or facility operator official booking pages.",
    "Sports Authority of India: https://sportsauthorityofindia.nic.in/ — public sports programme information."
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
