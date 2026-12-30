export const FIRE_SERVICE_ROUTES = Object.freeze([
  { id:'emergency', title:'Immediate fire or life-safety emergency', office:'Locally designated emergency service', channel:'Current official emergency contact instructions', urgency:'immediate', note:'This information directory is not dispatch. Do not wait for a website or public-record response.' },
  { id:'station-record', title:'Station name, address or duplicate correction', office:'State/UT fire services department or district fire authority', channel:'Official station directory correction or public contact', urgency:'routine', note:'Include the public record title, source URL and date checked; avoid personal staff details.' },
  { id:'coverage', title:'Question about jurisdiction or service area', office:'Competent State/UT or local fire authority', channel:'Published public enquiry contact', urgency:'routine', note:'Ask the authority to confirm responsibility; do not infer coverage from distance.' },
  { id:'inspection', title:'Inspection or fire-safety advisory enquiry', office:'Authority legally responsible for the building or premises', channel:'Published inspection request process or official form', urgency:'routine', note:'This directory cannot inspect, certify or determine compliance.' },
  { id:'education', title:'Community awareness or training enquiry', office:'Fire prevention, public education or community outreach unit', channel:'Published programme contact or registration process', urgency:'routine', note:'Dates, availability and eligibility must come from the current authority notice.' },
  { id:'accessibility', title:'Accessible public information request', office:'Fire authority public information office or accessibility contact', channel:'Official public enquiry channel', urgency:'routine', note:'Ask for an accessible format without disclosing diagnosis or personal health information.' },
  { id:'contact', title:'Public telephone or email correction', office:'Department directory administrator or public information office', channel:'Official correction channel', urgency:'routine', note:'Do not publish private employee numbers or unverified third-party contact details.' },
  { id:'source', title:'Official source or notice unavailable', office:'Issuing fire service department', channel:'Public information request or records access process', urgency:'routine', note:'A temporarily unavailable page is not evidence that a station or service has closed.' },
]);

export function getFireServiceRoute(id) {
  return FIRE_SERVICE_ROUTES.find((route) => route.id === id) || null;
}

export function routeFireServiceConcern({ category, immediateDanger = false }) {
  if (immediateDanger || category === 'emergency') return getFireServiceRoute('emergency');
  if (category === 'inspection') return getFireServiceRoute('inspection');
  if (category === 'education') return getFireServiceRoute('education');
  if (category === 'accessibility') return getFireServiceRoute('accessibility');
  if (category === 'coverage') return getFireServiceRoute('coverage');
  if (category === 'contact') return getFireServiceRoute('contact');
  if (category === 'source') return getFireServiceRoute('source');
  return getFireServiceRoute('station-record');
}

export function buildAuthorityEnquiry(route, context = {}) {
  if (!route) return '';
  const clean = (value) => String(value || '').replace(/[<>]/g, '').trim().slice(0, 400);
  return [
    'Subject: Public fire service information enquiry',
    '',
    `Authority / jurisdiction: ${clean(context.jurisdiction) || '[State/UT or local authority]'}`,
    `Station or service: ${clean(context.station) || '[Station / service name]'}`,
    `Public record reference: ${clean(context.reference) || '[Record reference if available]'}`,
    '',
    `Enquiry type: ${route.title}`,
    `Suggested office: ${route.office}`,
    `Published channel to check: ${route.channel}`,
    '',
    clean(context.question) || 'Please confirm the current public information and the appropriate official process.',
    '',
    route.note,
    '',
    'Please provide a public source or acknowledgement reference if available. This enquiry does not request operationally sensitive information.',
    '',
    'Regards,',
    '[Sender to complete]',
  ].join('\n');
}

export function validatePublicStationContact(contact) {
  const errors = [];
  if (!String(contact?.authority || '').trim()) errors.push('Authority name is required.');
  if (!String(contact?.sourceUrl || '').startsWith('https://')) errors.push('Contact source must use HTTPS.');
  if (!String(contact?.publishedOn || '').trim()) errors.push('Publication or review date is required.');
  if (contact?.personalMobile) errors.push('Do not publish a staff member’s personal mobile number.');
  if (contact?.unverified === true) errors.push('Confirm the contact from an official source before publication.');
  return errors;
}
