export const sources = {
  institutes: { title: 'DEPwD • National institutes', url: 'https://depwd.gov.in/en/national-institutes/', checked: '2026-12-24' },
  repair: { title: 'ALIMCO • Service and repair centre proposal (PDF)', url: 'https://alimco.in/WriteReadData/UserFiles/file/EOI-AASRACenterNVJO.pdf#page=1', checked: '2026-12-24' },
  charter: { title: 'ALIMCO • Citizen charter (PDF)', url: 'https://alimco.in/WriteReadData/CMS/citizen%20charter01082022.pdf#page=5', checked: '2026-12-24' },
  consumer: { title: 'Department of Consumer Affairs • National Consumer Helpline', url: 'https://consumerhelpline.gov.in/public/contact', checked: '2026-12-24' },
  scheme: { title: 'DEPwD • ADIP purchase and fitting assistance', url: 'https://depwd.gov.in/en/adip-scheme/', checked: '2026-12-24' },
  earlier: { title: 'DEPwD • Earlier ADIP approval period', url: 'https://depwd.gov.in/en/adip/', checked: '2026-12-24', periodEnd: '2026-03-31' },
  delhi: { title: 'Delhi • District Social Welfare offices', url: 'https://socialwelfare.delhi.gov.in/social/contact-us', checked: '2026-12-24' },
  kerala: { title: 'Kerala Social Justice Department', url: 'https://sjd.kerala.gov.in/sjd/', checked: '2026-12-24' },
  legacy: { broken: true, title: 'Kerala Social Justice Department • Assistive devices', url: 'https://sjd.kerala.gov.in/scheme-info.php?scheme_id=MTI2', checked: '2026-12-24' },
};

export const devices = {
  mobility: ['Mobility • wheelchair or tricycle', 'Ask the issuing centre about wheelchair or tricycle servicing. Check the ALIMCO charter for its products.', 'charter'],
  hearing: ['Hearing • hearing aid', 'Ask the Ali Yavar Jung National Institute in Mumbai about hearing support referrals.', 'institutes'],
  vision: ['Vision • screen reader or magnifier', 'Ask the National Institute for the Empowerment of Persons with Visual Disabilities in Dehradun for a referral.', 'institutes'],
  communication: ['Communication • speech aid or communication board', 'Ask the Ali Yavar Jung National Institute of Speech and Hearing Disabilities about communication support.', 'institutes'],
  daily: ['Daily living • adapted household tools', 'Ask a national rehabilitation institute which office can advise on the specific daily task and device.', 'institutes'],
};
export const areas = {
  india: ['India • other or unsure', 'Local service coverage unverified. Ask for a district referral before travelling.', 'institutes'],
  kerala: ['Kerala', 'Ask the department about current device schemes and whether prior assistance affects your options.', 'kerala'],
  delhi: ['Delhi', 'Ask the district social welfare office which local programme or service centre to contact.', 'delhi'],
};

export const workflows = {
  warranty: {
    name: 'Manufacturer warranty',
    advice: 'Ask the seller or manufacturer to check the written warranty, exclusions and authorised service route before approving charges. For unresolved consumer issues, see the National Consumer Helpline.',
    sources: ['consumer'], checklist: ['Locate the receipt or issue slip', 'Check the warranty period and exclusions', 'Request a written coverage decision'],
  },
  repair: {
    name: 'Repair',
    advice: 'Ask the original provider for a service assessment and quote. ALIMCO describes repair arrangements for its products. Confirm the centre handles your model before travel.',
    sources: ['repair', 'charter', 'consumer'], checklist: ['Keep the issue slip and model reference privately', 'Describe the fault and when it began', 'Request an estimate and job sheet', 'Keep the return receipt and service report'],
  },
  replacement: {
    name: 'Replacement',
    advice: 'Ask the issuer whether repair is feasible. Check manufacturer exchange terms separately from any public repeat-assistance conditions. Neither route guarantees replacement.',
    sources: ['consumer', 'scheme', 'earlier'], checklist: ['Locate the original issue date', 'Ask for a repair assessment', 'Request written replacement criteria'],
  },
  assistance: {
    name: 'Public assistance',
    advice: 'ADIP concerns purchase and fitting support. Ask an implementing agency about current intake and evidence. Do not assume a repair bill is covered.',
    sources: ['scheme', 'earlier'], checklist: ['Confirm the current programme period', 'Ask which devices are included', 'Confirm the local implementing agency and required evidence'],
  },
};

export function reviewDue(source, now = Date.now()) {
  const age = now - Date.parse(source.checked + 'T00:00:00Z');
  return source.broken === true || !Number.isFinite(age) || age < 0 || age >= 90 * 86400000 ||
    Boolean(source.periodEnd && now >= Date.parse(source.periodEnd) + 86400000);
}

export const stages = ['Enquiry made', 'Assessment received', 'Estimate received', 'Handed in', 'Returned', 'Follow-up requested', 'Closed'];
export function addEntry(history, date, stage, path, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0,10) !== date || !stages.includes(stage) || !Object.hasOwn(workflows, path)) {
    throw Error('Check the service stage and enter a valid date up to today.');
  }
  if (history.some(row => row.date === date && row.path === path && row.stage === stage)) throw Error('Already recorded.');
  return [...history, { date, stage, path }].sort((a,b) => a.date.localeCompare(b.date));
}

export function dossier(device, history) {
  return ['Personal service log • unverified', devices[device][0],
    ...history.map(row => [row.date, workflows[row.path].name, row.stage].join(' | ')),
  ].join('\n');
}
