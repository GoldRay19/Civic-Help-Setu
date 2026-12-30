export const FEATURE={
  "title": "[NSOC26][level3][feature] Public school transport safety compliance information navigator",
  "summary": "Help parents locate official school transport safety requirements, responsible inspection authorities and complaint channels, and prepare a privacy-safe vehicle or route concern report.",
  "jurisdiction": "School transport requirements vary by State/UT, school type, vehicle category and local transport authority. Confirm current rules and inspection responsibilities from official sources; do not collect children's unnecessary personal data.",
  "categories": [
    "School transport rule or circular",
    "Vehicle safety concern",
    "Route or pickup safety issue",
    "Inspection authority enquiry",
    "School transport grievance",
    "Compliance or document clarification"
  ],
  "stages": [
    {
      "title": "Identify the school and transport arrangement",
      "detail": "Record school type and whether transport is school-operated, contracted or publicly provided."
    },
    {
      "title": "Check State/UT transport requirements",
      "detail": "Use the current official transport department circular and school education guidance for the relevant vehicle category."
    },
    {
      "title": "Identify the inspection authority",
      "detail": "Confirm whether the matter belongs to the regional transport office, traffic police, school authority or another designated body."
    },
    {
      "title": "Prepare a child-safe report",
      "detail": "Describe the vehicle or route concern without entering children's names, images, schedules or home addresses."
    },
    {
      "title": "Use official reporting channels",
      "detail": "Route immediate safety concerns to the published emergency or transport authority channel and routine issues to the school or regulator."
    }
  ],
  "checklist": [
    {
      "id": "school",
      "label": "School type and transport operator category identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "rule",
      "label": "Current State/UT school transport guidance checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "vehicle",
      "label": "Public vehicle identifier recorded only if necessary",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "authority",
      "label": "RTO, traffic, education or school authority confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "privacy",
      "label": "No child identity, route-to-home or daily schedule entered",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "urgency",
      "label": "Immediate safety risk distinguished from routine query",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "complaint",
      "label": "Official complaint and follow-up route confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "School type and broad locality",
    "Vehicle category and public registration detail only where necessary",
    "Date and factual description of the safety concern",
    "Official transport circular or rule URL",
    "Complaint acknowledgement or inspection reference"
  ],
  "scenarios": [
    {
      "title": "A vehicle appears unsafe during pickup",
      "detail": "Avoid approaching or confronting the driver. Notify the school and use the locally published transport or emergency authority channel."
    },
    {
      "title": "The applicable rule is unclear",
      "detail": "Check the State/UT transport department's current school vehicle circular and confirm with the regional transport office."
    },
    {
      "title": "A report includes a child's location",
      "detail": "Remove the child's name, home address, daily schedule and identifiable photograph before sharing the concern."
    }
  ],
  "privacy": [
    "Do not enter children's names, photographs, school IDs, home addresses or routine travel schedules.",
    "Do not publish driver personal contact details or unverified allegations.",
    "This navigator does not certify a vehicle or replace an official inspection."
  ],
  "sources": [
    "State/UT Transport Department and Regional Transport Office official portals.",
    "State/UT School Education Department school transport circulars.",
    "Ministry of Road Transport and Highways: https://morth.nic.in/ — official road transport policy and safety information."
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
