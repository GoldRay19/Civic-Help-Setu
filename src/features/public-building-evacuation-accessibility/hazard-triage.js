export const PUBLIC_AREA_HAZARDS = Object.freeze([
  {
    id: 'blocked-exit',
    title: 'Blocked public exit',
    observe: 'A visitor-facing exit or door appears obstructed.',
    safeAction: 'Move away from the obstruction and notify facility staff through the published safety channel.',
    reportTo: 'Facility manager or public safety officer; competent fire authority if unresolved.',
    never: 'Do not move stored equipment, force a door or enter a restricted area.',
  },
  {
    id: 'inaccessible-route',
    title: 'Inaccessible public route',
    observe: 'A step, locked entrance, broken lift or other barrier prevents access along the stated public route.',
    safeAction: 'Ask facility staff for the current accessible alternative and record the public information gap.',
    reportTo: 'Facility accessibility contact or administration; competent local accessibility authority.',
    never: 'Do not disclose a person’s diagnosis or identify someone needing assistance.',
  },
  {
    id: 'missing-signage',
    title: 'Missing or unreadable public signage',
    observe: 'Visitor-facing safety information is absent, damaged or difficult to read.',
    safeAction: 'Record the public location and date and ask the facility manager to confirm the current instructions.',
    reportTo: 'Facility administration or public information office.',
    never: 'Do not infer the full internal evacuation route from incomplete signs.',
  },
  {
    id: 'locked-public-door',
    title: 'Public door appears unavailable',
    observe: 'A door identified for public use is locked or cannot be used during normal public access.',
    safeAction: 'Use the available public route and notify staff; if immediate danger exists follow local emergency instructions.',
    reportTo: 'Facility manager or on-site safety contact.',
    never: 'Do not attempt to bypass locks or access-control systems.',
  },
  {
    id: 'lift-outage',
    title: 'Public lift unavailable',
    observe: 'Published accessible visitor access depends on a lift that is out of service.',
    safeAction: 'Ask staff for the official accessible alternative and how service status is communicated.',
    reportTo: 'Facility accessibility contact, maintenance help desk or building manager.',
    never: 'Do not enter lift machinery spaces or request control-system details.',
  },
  {
    id: 'corridor-obstruction',
    title: 'Obstruction in public corridor',
    observe: 'Stored material, temporary equipment or furniture narrows a visitor corridor.',
    safeAction: 'Keep clear of the obstruction and report the public location and observed impact.',
    reportTo: 'Facility manager or public-area maintenance contact.',
    never: 'Do not move heavy items or photograph identifiable visitors.',
  },
  {
    id: 'assembly-information',
    title: 'Public assembly information unclear',
    observe: 'Visitor-facing guidance does not explain where general public information can be found.',
    safeAction: 'Ask the facility for its publicly shareable visitor instructions and accessible format.',
    reportTo: 'Facility administration or public information office.',
    never: 'Do not request sensitive assembly logistics or security arrangements.',
  },
  {
    id: 'audible-visual-alert',
    title: 'Public alert information not accessible',
    observe: 'A visitor cannot identify how public alerts are communicated in different formats.',
    safeAction: 'Ask for a public summary of communication methods and an accessible information alternative.',
    reportTo: 'Facility accessibility contact or safety office.',
    never: 'Do not request alarm-system configuration, panel locations or technical controls.',
  },
  {
    id: 'temporary-work',
    title: 'Temporary work affects public access',
    observe: 'Maintenance or construction temporarily changes a visitor route.',
    safeAction: 'Use the signed public diversion and ask the facility to confirm an accessible alternative.',
    reportTo: 'Facility manager, works contractor through official facility contact, or building authority.',
    never: 'Do not enter work zones or interfere with barriers.',
  },
  {
    id: 'unclear-responsibility',
    title: 'Responsibility for a public area is unclear',
    observe: 'The building has multiple tenants or service operators and the reporting contact is not clear.',
    safeAction: 'Ask the building owner or manager to identify the office responsible for common public areas.',
    reportTo: 'Building owner/manager or public estate department.',
    never: 'Do not assume a tenant controls common areas or publish private staff contact details.',
  },
]);

export function getPublicAreaHazard(id) {
  return PUBLIC_AREA_HAZARDS.find((item) => item.id === id) || null;
}

export function searchPublicAreaHazards(query) {
  const term = String(query || '').trim().toLowerCase();
  if (!term) return PUBLIC_AREA_HAZARDS;
  return PUBLIC_AREA_HAZARDS.filter((item) => [item.title, item.observe, item.safeAction, item.reportTo].join(' ').toLowerCase().includes(term));
}

export function buildHazardReportChecklist(hazard) {
  if (!hazard) return [];
  return [
    'Record the public facility and general area.',
    'Record the date and time of the observation.',
    'Describe only what was directly observed.',
    'Identify whether an immediate danger is present.',
    'Use the published facility or authority contact.',
    'Keep acknowledgement references privately.',
    'Remove visitor, staff and medical details.',
    hazard.never,
  ];
}
