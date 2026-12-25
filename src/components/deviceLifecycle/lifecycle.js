export const devices = {
  mobility: 'Mobility aids',
  hearing: 'Hearing aids',
  vision: 'Vision aids',
  communication: 'Communication aids',
  daily: 'Daily-living aids',
};

export const paths = {
  warranty: 'Manufacturer warranty',
  repair: 'Repair support',
  replacement: 'Replacement enquiry',
  assistance: 'Public assistance',
};

export const states = ['Delhi', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim',
  'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry', 'Outside India or unsure'];
export const formats = ['Plain-text communication', 'Large print', 'Screen-reader-friendly information', 'Written follow-up', 'Interpreter or communication support'];
export const outcomes = ['Enquiry planned', 'Appointment requested', 'Device inspected', 'Repair completed', 'Further review needed'];

export const sources = {
  adip: { title: 'DEPwD · ADIP scheme', url: 'https://depwd.gov.in/en/adip/',
    period: 'Published continuation period ended 31 March 2026', checked: '2026-12-24' },
  guidelines: { title: 'ADIP guidelines', url: 'https://adip.depwd.gov.in/files/ADIP_English.pdf',
    period: 'Applicable from 1 April 2024 in this edition', checked: '2026-12-24' },
  ddrc: { title: 'DEPwD · District Disability Rehabilitation Centres', url: 'https://depwd.gov.in/en/district-disability-rehabilitation-centres-ddrcs/',
    period: 'Page updated 10 November 2026', checked: '2026-12-24' },
  alimco: { title: 'ALIMCO · Service and support guide', url: 'https://alimco.in/WriteReadData/CMS/Awareness.pdf#page=3',
    period: 'Publication date not stated here', checked: '2026-12-24' },
  centres: { title: 'ALIMCO centres', url: 'https://alimco.in/ALIMCOCenters',
    period: 'Check centre details before travelling', checked: '2026-12-24' },
};

export function guidance({ device, path, state, supplier }) {
  if (!Object.hasOwn(devices, device) || !Object.hasOwn(paths, path) || !states.includes(state) ||
      !['ALIMCO', 'Other supplier', 'Unknown'].includes(supplier)) return { state: 'incomplete' };
  if (state === 'Outside India or unsure') return { state: 'confirm', sources: [] };
  if (path === 'warranty') return { state: 'ready', sources: [],
    text: 'Check the manufacturer’s written warranty and seller’s service terms. Ask about coverage, exclusions and the authorised service channel.' };
  if (path === 'repair') return { state: 'ready', sources: supplier === 'ALIMCO' ? ['alimco', 'centres', 'ddrc'] : ['ddrc'],
    text: supplier === 'ALIMCO' ? 'ALIMCO publishes service contact guidance. Confirm whether its centre can assist with this device.' :
      'Ask the supplier about authorised servicing. A district rehabilitation centre may help with referral; confirm local services.' };
  if (path === 'replacement') return { state: 'confirm', sources: ['adip', 'ddrc'],
    text: 'Ask the supplier about replacement options. Public assistance requires separate assessment under current rules.' };
  return { state: 'confirm', sources: ['adip', 'guidelines', 'ddrc'],
    text: 'Confirm current ADIP arrangements and the relevant implementing agency. The linked edition covers an earlier funding period.' };
}

export function sourceAge(checked, today = new Date().toISOString().slice(0, 10)) {
  const days = (Date.parse(today) - Date.parse(checked)) / 86400000;
  return days >= 0 && days <= 90 ? 'Checked' : 'Recheck required';
}

export function validEntry(date, outcome, today) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date && date <= today && outcomes.includes(outcome);
}

export function dossier(context, entries, preference, caregiver) {
  return { schemaVersion: 1, device: devices[context.device], pathway: paths[context.path],
    region: context.state, supplier: context.supplier, communication: preference,
    caregiverAssisted: caregiver, history: entries.map(({ date, outcome }) => ({ date, outcome })),
    sources: guidance(context).sources?.map(id => ({ title: sources[id].title, url: sources[id].url, checked: sources[id].checked })) || [] };
}

export const reportReasons = ['Outdated information', 'Broken link', 'Unclear applicability'];

export function sourceReport(source, reason) {
  if (!Object.hasOwn(sources, source) || !reportReasons.includes(reason)) return null;
  return { source, reason };
}

export function preparation(path) {
  const extra = {
    warranty: 'Keep the written warranty and purchase date available',
    repair: 'Bring the service reference or previous repair receipt if available',
    replacement: 'Ask which assessment and replacement documents apply',
    assistance: 'Ask the implementing agency which current scheme documents apply',
  };
  return [extra[path], 'Ask which documents are needed and how to share them securely'];
}
