export const SERVICE_DIRECTORY_QUALITY_CHECKS = Object.freeze([
  { id:'authority-name', label:'Authority name matches the official source', why:'A correct authority label helps residents identify who maintains the record.' },
  { id:'station-name', label:'Station name is copied accurately', why:'Small spelling differences can create duplicate or misleading listings.' },
  { id:'public-address', label:'Public address or locality is supported by a source', why:'A public directory should not guess a station location.' },
  { id:'source-date', label:'Publication or review date is recorded', why:'A date helps users understand how current the source may be.' },
  { id:'source-link', label:'Source link opens the issuing authority page', why:'A third-party listing is not a substitute for the official source.' },
  { id:'service-label', label:'Service type is clearly distinguished', why:'Education, inspection, station location and emergency contact are different services.' },
  { id:'contact-purpose', label:'Contact channel purpose is explained', why:'Residents should know whether a channel is for public enquiries or emergencies.' },
  { id:'jurisdiction', label:'Jurisdiction is explicitly published', why:'Distance alone does not determine dispatch responsibility.' },
  { id:'unknowns', label:'Unpublished fields remain unknown', why:'Unknown response times and live availability must not be inferred.' },
  { id:'privacy', label:'No personal or operational details are included', why:'Staff rosters, personal numbers and internal controls are not public directory fields.' },
  { id:'duplicate', label:'Possible duplicates are flagged for confirmation', why:'Only the authority can confirm whether two records refer to the same station.' },
  { id:'accessibility', label:'Public information format is accessible', why:'A directory should be usable with assistive technology and clear language.' },
]);

export function scoreDirectoryQuality(answers = {}) {
  const completed = SERVICE_DIRECTORY_QUALITY_CHECKS.filter((item) => answers[item.id] === true).length;
  const total = SERVICE_DIRECTORY_QUALITY_CHECKS.length;
  return { completed, total, percentage: Math.round(completed / total * 100), outstanding: SERVICE_DIRECTORY_QUALITY_CHECKS.filter((item) => answers[item.id] !== true) };
}

export function buildDirectoryReviewSummary(answers = {}) {
  const score = scoreDirectoryQuality(answers);
  return [
    `Directory quality checklist: ${score.completed} of ${score.total} checks completed.`,
    '',
    'Outstanding checks:',
    ...(score.outstanding.length ? score.outstanding.map((item) => `- ${item.label}: ${item.why}`) : ['- None recorded']),
    '',
    'This checklist assesses record completeness only. It does not verify the station, service coverage, response time or operational readiness.',
  ].join('\n');
}

export function createDirectoryRecord(input) {
  return {
    stationName: String(input?.stationName || '').trim().slice(0, 160),
    authority: String(input?.authority || '').trim().slice(0, 160),
    publicAddress: String(input?.publicAddress || '').trim().slice(0, 300),
    district: String(input?.district || '').trim().slice(0, 120),
    serviceType: String(input?.serviceType || '').trim().slice(0, 80),
    sourceUrl: String(input?.sourceUrl || '').trim().slice(0, 500),
    sourceDate: String(input?.sourceDate || ''),
    lastChecked: String(input?.lastChecked || ''),
    responseTime: null,
    liveAvailability: null,
    staffing: null,
    verifiedByAuthority: false,
  };
}

export function directoryRecordWarnings(record) {
  const warnings = [];
  if (!record?.sourceUrl || !String(record.sourceUrl).startsWith('https://')) warnings.push('Official HTTPS source is missing.');
  if (!record?.sourceDate) warnings.push('Source publication date is not recorded.');
  if (!record?.lastChecked) warnings.push('Last-checked date is not recorded.');
  if (!record?.district) warnings.push('District or local jurisdiction is not recorded.');
  if (record?.verifiedByAuthority !== true) warnings.push('Authority confirmation has not been recorded.');
  if (record?.responseTime !== null && record?.responseTime !== undefined) warnings.push('Response time must not be inferred or stored without an explicit official publication.');
  if (record?.liveAvailability !== null && record?.liveAvailability !== undefined) warnings.push('Live availability must not be inferred from a directory record.');
  return warnings;
}

export function buildDirectoryCorrectionRequest(record, issue) {
  const safe = (value) => String(value || '').replace(/[<>]/g, '').trim().slice(0, 400);
  return [
    'Subject: Request to verify a public fire service directory entry',
    '',
    `Station / service: ${safe(record?.stationName) || '[Name as listed]'}`,
    `Authority: ${safe(record?.authority) || '[Authority]'}`,
    `Public listing: ${safe(record?.sourceUrl) || '[Official source URL]'}`,
    `Issue to verify: ${safe(issue) || '[Describe the public information discrepancy]'}`,
    '',
    'Please confirm the current public station name, address, jurisdiction and service information, or provide the current official directory link.',
    '',
    'I am requesting a correction or clarification to public information only. I am not requesting staff rosters, internal operational details or estimated response times.',
    '',
    'Regards,',
    '[Sender to complete]',
  ].join('\n');
}
