export const FEATURE={
  "title": "[NSOC26][level3][feature] Railway station passenger facility defect reporting navigator",
  "summary": "Help passengers prepare reports about station lifts, escalators, toilets, drinking water, signage and other public facilities through the appropriate official railway channel.",
  "jurisdiction": "Railway facility ownership and complaint routing may differ between station management, divisional railway authorities and specialised departments. Confirm the station and current official complaint channel; urgent safety concerns should not be treated as routine maintenance feedback.",
  "categories": [
    "Lift or escalator defect",
    "Toilet or drinking water issue",
    "Signage or wayfinding defect",
    "Platform or passenger amenity issue",
    "Accessibility barrier",
    "Complaint duplicate or status query"
  ],
  "stages": [
    {
      "title": "Identify the station",
      "detail": "Record the station's official name and code where publicly displayed; avoid entering passenger identity or ticket details."
    },
    {
      "title": "Classify the facility",
      "detail": "Separate lifts, escalators, toilets, drinking water, signage, platform amenities and accessibility concerns."
    },
    {
      "title": "Choose the correct urgency",
      "detail": "Use official emergency or station staff channels for immediate hazards; use routine maintenance feedback for non-urgent defects."
    },
    {
      "title": "Prepare a factual report",
      "detail": "Record the facility location, observation date and visible defect without obstructing railway operations."
    },
    {
      "title": "Track the official response",
      "detail": "Retain the complaint acknowledgement privately and use the railway's published follow-up process."
    }
  ],
  "checklist": [
    {
      "id": "station",
      "label": "Official station name or public station code identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "facility",
      "label": "Facility category and public location recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "urgency",
      "label": "Immediate safety concern separated from routine maintenance",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "evidence",
      "label": "Observation date and factual description prepared",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "privacy",
      "label": "No passenger name, PNR or ticket details included",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "channel",
      "label": "Current official railway complaint channel confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "duplicate",
      "label": "Existing complaint reference checked before creating another",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Station name and public station code, if available",
    "Facility type and public area description",
    "Date and time of observation",
    "Non-identifying photograph where permitted",
    "Complaint acknowledgement reference"
  ],
  "scenarios": [
    {
      "title": "A lift or escalator is unsafe",
      "detail": "Notify station staff or the published safety channel immediately; do not attempt repairs or block passenger movement."
    },
    {
      "title": "The complaint portal has changed",
      "detail": "Use the official railway website or station help desk to confirm the current channel before submitting personal details."
    },
    {
      "title": "A similar complaint already exists",
      "detail": "Check the public reference if available and add a factual follow-up rather than creating duplicate reports."
    }
  ],
  "privacy": [
    "Do not enter PNR, ticket number, passenger name, phone number or identity information.",
    "Avoid photographs showing identifiable passengers or security-sensitive station operations.",
    "Use current official railway instructions for urgent hazards; this navigator does not provide emergency response."
  ],
  "sources": [
    "Indian Railways official website: https://indianrailways.gov.in/ — official railway information and links.",
    "Railway station and division official public notices.",
    "Rail Madad: https://railmadad.indianrailways.gov.in/ — official passenger grievance channel; confirm current availability and scope."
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
