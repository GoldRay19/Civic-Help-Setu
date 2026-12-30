export const FEATURE={
  "title": "[NSOC26][level3][feature] Public ferry service safety and accessibility information directory",
  "summary": "Organise verified public ferry route information, official service notices, accessibility facilities, fare references and safety complaint channels.",
  "jurisdiction": "Ferry operators and route authorities may be State, port, inland waterways or local agencies. Do not show live sailing status, service availability or safety certification without an official current source.",
  "categories": [
    "Public ferry route record",
    "Official service or suspension notice",
    "Accessibility facility information",
    "Published fare reference",
    "Safety complaint or defect",
    "Operator or jurisdiction clarification"
  ],
  "stages": [
    {
      "title": "Identify the route authority",
      "detail": "Check the official ferry operator, port authority or State inland waterways department responsible for the route."
    },
    {
      "title": "Record public route details",
      "detail": "Use published terminals, route name, service area and seasonal operating notes from the authority."
    },
    {
      "title": "Check accessibility disclosures",
      "detail": "Record only facilities explicitly confirmed by the operator, including boarding assistance and accessible passenger information."
    },
    {
      "title": "Verify notices and fare references",
      "detail": "Capture source dates and distinguish published fares from live ticket availability or sailing status."
    },
    {
      "title": "Use the correct complaint channel",
      "detail": "Route passenger safety, accessibility and facility complaints to the operator or authority named in official guidance."
    }
  ],
  "checklist": [
    {
      "id": "operator",
      "label": "Official operator and route authority identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "route",
      "label": "Terminal and route information sourced",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "season",
      "label": "Seasonal or suspension notices checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "accessibility",
      "label": "Facilities confirmed from a dated official source",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "fare",
      "label": "Fare reference and effective date recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "status",
      "label": "No unsupported live sailing status displayed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "complaint",
      "label": "Official safety or accessibility complaint route confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Official route and terminal page URL",
    "Operator or port authority name",
    "Publication date of service or suspension notice",
    "Accessibility facility disclosure and source date",
    "Complaint acknowledgement or operator response"
  ],
  "scenarios": [
    {
      "title": "A route is seasonal",
      "detail": "Record the authority's seasonal notice and do not imply that a sailing is operating today."
    },
    {
      "title": "Accessibility details are missing",
      "detail": "Ask the operator for boarding and assistance arrangements; do not assume a facility exists."
    },
    {
      "title": "A passenger reports a safety defect",
      "detail": "Use the operator's official safety channel and distinguish urgent onboard concerns from routine facility feedback."
    }
  ],
  "privacy": [
    "Do not collect passenger identity details, ticket numbers or payment credentials in public records.",
    "Do not infer live sailing status, weather safety or emergency response availability.",
    "Use current official operator notices for service changes and safety information."
  ],
  "sources": [
    "Official State/UT ferry operator and inland waterways department portals.",
    "Relevant port authority and terminal operator public notices.",
    "Inland Waterways Authority of India: https://iwai.nic.in/ — public waterways and institutional information."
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
