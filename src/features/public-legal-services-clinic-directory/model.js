export const FEATURE={
  "title": "[NSOC26][level3][feature] Public legal services clinic schedule and appointment directory",
  "summary": "Help residents discover official legal services authorities, legal aid clinics, outreach camps and appointment channels with clear schedule freshness information.",
  "jurisdiction": "Legal services authorities operate at national, State, district and local levels. Clinic schedules, eligibility, languages and appointment methods must be confirmed from the issuing authority; this directory does not provide legal advice or guarantee a consultation.",
  "categories": [
    "Legal services authority directory",
    "Legal aid clinic schedule",
    "Outreach camp notice",
    "Appointment or enquiry channel",
    "Accessibility or language information",
    "Cancelled or changed schedule"
  ],
  "stages": [
    {
      "title": "Identify the legal services authority",
      "detail": "Start with the National, State or District Legal Services Authority responsible for the locality."
    },
    {
      "title": "Find the official clinic listing",
      "detail": "Use an authority-published directory, notice or outreach calendar rather than an unverified third-party listing."
    },
    {
      "title": "Check schedule freshness",
      "detail": "Record the publication date, event date, cancellation notice and last confirmation date."
    },
    {
      "title": "Confirm service scope and access",
      "detail": "Ask whether the clinic handles the relevant broad service category and whether language or accessibility support is available."
    },
    {
      "title": "Use the official appointment channel",
      "detail": "Follow the authority's published walk-in, telephone or online appointment instructions."
    }
  ],
  "checklist": [
    {
      "id": "authority",
      "label": "National, State or District Legal Services Authority identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "clinic",
      "label": "Clinic or outreach listing sourced from official notice",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "date",
      "label": "Schedule and last-checked dates recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "status",
      "label": "Cancellation or rescheduling notice checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "scope",
      "label": "Service category and eligibility confirmed with authority",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "access",
      "label": "Language and accessibility details checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "appointment",
      "label": "Official appointment or enquiry channel verified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Legal services authority name and district",
    "Official clinic or camp notice URL",
    "Event date, publication date and last-checked date",
    "Public service category and language details",
    "Official appointment or enquiry instructions"
  ],
  "scenarios": [
    {
      "title": "A clinic schedule is old",
      "detail": "Mark it for re-check and contact the issuing authority before travelling."
    },
    {
      "title": "An outreach camp is cancelled",
      "detail": "Record the cancellation notice and check whether a replacement date has been published."
    },
    {
      "title": "A person is unsure about eligibility",
      "detail": "Refer them to the authority's current legal aid eligibility guidance; do not decide eligibility from this directory."
    }
  ],
  "privacy": [
    "Do not enter case facts, names of opposing parties, case numbers or privileged legal documents.",
    "Do not publish personal contact details of legal aid applicants or clinic staff.",
    "This directory is informational and does not create an advocate-client relationship or provide legal advice."
  ],
  "sources": [
    "National Legal Services Authority: https://nalsa.gov.in/ — official legal aid information and links to State authorities.",
    "State Legal Services Authority and District Legal Services Authority official portals.",
    "Official district administration notices for legal aid camps and outreach schedules."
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
