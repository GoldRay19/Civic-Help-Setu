export const FEATURE = {
  "title": "[NSOC26][level3][feature] Public dam safety notice and downstream community information hub",
  "summary": "Organise officially issued dam safety notices, public reservoir advisories, downstream authority contacts and preparedness information with clear expiry and supersession handling.",
  "jurisdiction": "Use only officially issued public notices. Do not publish operationally sensitive dam details, infer release schedules or present unconfirmed reports as live reservoir or emergency status.",
  "categories": [
    "Official dam safety notice",
    "Public reservoir advisory",
    "Downstream community guidance",
    "Authority contact notice",
    "Notice correction",
    "Superseded or expired notice"
  ],
  "stages": [
    {
      "title": "Locate the issuing authority",
      "detail": "Identify the dam owner or operating authority and the district disaster management authority named in official public notices."
    },
    {
      "title": "Record notice provenance",
      "detail": "Capture the issuing office, notice identifier, publication time, public URL and stated validity period."
    },
    {
      "title": "Check expiry and supersession",
      "detail": "Compare later official notices and mark older information as superseded when the authority says so."
    },
    {
      "title": "Prepare downstream information",
      "detail": "Summarise only public preparedness instructions and the authority's published contact channel."
    },
    {
      "title": "Share corrections responsibly",
      "detail": "Use the issuing authority's official correction or public information channel; do not circulate unverified alerts."
    }
  ],
  "checklist": [
    {
      "id": "issuer",
      "label": "Issuing dam or disaster authority identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "notice",
      "label": "Official public notice URL and reference recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "validity",
      "label": "Publication, expiry and validity period checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "supersession",
      "label": "Later official notice checked for replacement",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "sensitivity",
      "label": "Operationally sensitive details excluded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "community",
      "label": "Public preparedness information kept distinct from live status",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "contact",
      "label": "Official downstream authority contact confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Official notice title and issuing authority",
    "Public notice URL and reference identifier",
    "Publication and expiry / validity details",
    "Public preparedness instruction source",
    "Correction or supersession acknowledgement"
  ],
  "scenarios": [
    {
      "title": "A notice has passed its expiry date",
      "detail": "Mark it expired for reference and check the issuing authority's latest public notice."
    },
    {
      "title": "Two official notices appear inconsistent",
      "detail": "Record both sources and publication dates, then seek clarification from the issuing authority."
    },
    {
      "title": "A message claims an immediate release",
      "detail": "Do not repeat it as confirmed. Follow the locally published official alert and emergency instructions."
    }
  ],
  "privacy": [
    "Do not publish control-room information, operating procedures, security layouts or non-public infrastructure details.",
    "Do not infer or predict dam releases, water levels, gate operations or response times.",
    "For an immediate public safety alert, follow the current official authority instructions; this hub is not an emergency alert system."
  ],
  "sources": [
    "Dam owner / operating authority official public notices and safety information.",
    "District Disaster Management Authority and State Disaster Management Authority official alerts.",
    "Central Water Commission: https://cwc.gov.in/ — public water-resources and institutional information."
  ]
};
export const RECORD_STATUSES = Object.freeze(['Unverified','Reviewed recently','Aging source','Outdated source','Date needs checking']);
export function parseIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return null;
  const date = new Date(value + 'T00:00:00.000Z');
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0,10) !== value ? null : date;
}
export function isSafeSourceUrl(value) {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; } catch { return false; }
}
export function validateRecord(record) {
  const errors=[];
  if (!String(record?.title || '').trim()) errors.push('A public record title is required.');
  if (!String(record?.jurisdiction || '').trim()) errors.push('A State/UT, district or local authority is required.');
  if (!isSafeSourceUrl(record?.sourceUrl || '')) errors.push('Enter an HTTPS source URL without embedded credentials.');
  if (record?.publicationDate && !parseIsoDate(record.publicationDate)) errors.push('Publication date must be a valid calendar date.');
  if (record?.lastChecked && !parseIsoDate(record.lastChecked)) errors.push('Last-checked date must be a valid calendar date.');
  if (record?.publicationDate && record?.lastChecked && parseIsoDate(record.publicationDate) && parseIsoDate(record.lastChecked) && parseIsoDate(record.lastChecked) < parseIsoDate(record.publicationDate)) errors.push('Last-checked date cannot be earlier than the publication date.');
  return errors;
}
export function classifyRecord(record,today=new Date()) {
  if (!record?.sourceUrl || !isSafeSourceUrl(record.sourceUrl) || !record?.lastChecked) return 'Unverified';
  const checked=parseIsoDate(record.lastChecked), current=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()));
  if (!checked || checked>current) return 'Date needs checking';
  const age=Math.floor((current.getTime()-checked.getTime())/86400000);
  if (age>365) return 'Outdated source';
  if (age>180) return 'Aging source';
  return 'Reviewed recently';
}
export function filterRecords(records,filters={}) {
  const query=String(filters.query||'').trim().toLowerCase();
  return records.filter(record=>{const text=[record.title,record.jurisdiction,record.category,record.notes].join(' ').toLowerCase();return (!query||text.includes(query))&&(!filters.category||record.category===filters.category)&&(!filters.status||classifyRecord(record,filters.today)===filters.status);});
}
export function summarizeRecords(records,today=new Date()) {
  return records.reduce((result,record)=>{result.total+=1;const state=classifyRecord(record,today);result[state]=(result[state]||0)+1;return result;},{total:0,'Unverified':0,'Reviewed recently':0,'Aging source':0,'Outdated source':0,'Date needs checking':0});
}
export function buildPreparationNote({jurisdiction,concern,notes,records=[]}) {
  const safe=value=>String(value||'').trim().replace(/[<>]/g,'').slice(0,600);
  return [FEATURE.title,'','Jurisdiction: '+(safe(jurisdiction)||'To be confirmed'),'Concern / request: '+(safe(concern)||'Not specified'),'','Public source records:',...(records.length?records.map(item=>'- '+safe(item.title)+' | '+safe(item.sourceUrl)+' | '+classifyRecord(item)):['- None added in this session']),'','Observations: '+(safe(notes)||'None'),'','Please confirm the applicable process, responsible office and current public information. This is a citizen-prepared enquiry, not an official finding or submission.'].join('\n');
}
