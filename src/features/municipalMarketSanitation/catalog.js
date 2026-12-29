// Local guidance versions describe this workspace's source mapping.
export const jurisdictions = [
  { id: 'guwahati', name: 'Guwahati', authority: 'Guwahati Municipal Corporation Health Branch', version: 1,
    guidance: 'The Health Branch describes inspections of public and commercial establishments. Confirm applicability to the specific market.',
    escalationSourceId: 'gmc-grievance' },
  { id: 'chandigarh', name: 'Chandigarh', authority: 'Municipal Corporation Chandigarh', version: 1,
    guidance: 'The administration published a Sector 26 vegetable market inspection update. It describes that visit only.',
    escalationSourceId: null },
];


export const stages = [
  { id: 'scope', title: 'Choose jurisdiction', authority: 'Municipal authority', documents: 'Market and jurisdiction information', dependsOn: [] },
  { id: 'inspect', title: 'Review inspection sources', authority: 'Health or sanitary inspection office', documents: 'Inspection guidance and published reports', dependsOn: ['scope'] },
  { id: 'notice', title: 'Review notices and follow-up', authority: 'Issuing authority', documents: 'Published notices and responses, where available', dependsOn: ['inspect'] },
  { id: 'enquiry', title: 'Prepare enquiry', authority: 'Published grievance channel, where available', documents: 'Enquiry and source references', dependsOn: ['scope'] },
  { id: 'followup', title: 'Track response', authority: 'Authority contacted externally', documents: 'Response reference or follow-up note', dependsOn: ['enquiry'] },
];

export const checklistItems = [
  { id: 'scope', label: 'Confirm the market and responsible jurisdiction' },
  { id: 'source', label: 'Review the official source and its date' },
  { id: 'notice', label: 'Check for published notices or response updates' },
  { id: 'question', label: 'Prepare a factual question for the authority' },
  { id: 'response', label: 'Check for an official response after contacting the authority' },
];

export const guidanceHistory = jurisdictions.map((j) => ({
  jurisdiction: j.id, version: j.version, effectiveOn: null, guidance: j.guidance,
}));
