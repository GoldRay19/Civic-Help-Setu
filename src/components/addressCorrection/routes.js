export const jurisdictions = { delhi: 'Delhi • MCD area', thane: 'Thane Municipal Corporation', other: 'Other or uncertain' };
export const records = { tax: 'Property tax', water: 'Water account', ward: 'Ward / locality directory' };
export const fields = { house: 'House number', street: 'Street', locality: 'Locality', postal: 'Postal address', ward: 'Ward code' };
export const routes = {
  delhi: {
    tax: {
      authority: 'MCD • Assessment and Collection Department',
      url: 'https://mcdonline.nic.in/ptrmcd/web/citizen/property/doDownloadPtrUsermanual#page=28',
      checked: '2026-12-24',
      guidance: 'Use the contact section of the property tax manual to ask about correcting the assessment address.',
    },
    water: {
      authority: 'Delhi Jal Board • account grievances',
      url: 'https://delhijalboard.delhi.gov.in/sites/default/files/Jalboard/generic_multiple_files/complaint_registration_form.pdf#page=1',
      checked: '2026-12-24',
      guidance: 'For Delhi Jal Board accounts only. The complaint form separates corrections to a bill address and a house address.',
      evidence: ['Locate the K number or application reference on your own paperwork.',
        'Identify the bill or house address and prepare the PIN code, locality, sub-locality and house number.',
        'Prepare supporting documents. Confirm which proofs are accepted with the board.'],
    },
    ward: {
      authority: 'Municipal Corporation of Delhi • online services',
      url: 'https://mcdonline.nic.in/', checked: '2026-12-24',
      guidance: 'Ask MCD to confirm the ward, zone and colony before requesting a correction. An electoral ward may differ from a service area.',
    },
  },
  thane: {
    tax: {
      authority: 'Thane Municipal Corporation • Property Tax Collection Department',
      url: 'https://citizenekyc.thanecity.gov.in/', checked: '2026-12-24',
      guidance: 'The municipal portal lists address spelling corrections. Confirm other changes with the department before proceeding.',
    },
    water: {
      authority: 'Thane Municipal Corporation • water tax',
      url: 'https://watertax.thanecity.gov.in/?wicket%3AbookmarkablePage=%3Acom.pcmc.commonnew.Login',
      checked: '2026-12-24',
      guidance: 'Use the water tax portal to identify the ward committee office and ask which office handles your connection.',
    },
  },
};

export function compare(rows) {
  return Object.entries(fields).map(([key, title]) => {
    const values = Object.values(rows).map(row => (row[key] || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()).filter(Boolean);
    return { key, title, status: new Set(values).size > 1 ? 'Different' : values.length < 2 ? 'Insufficient data' : 'Same where entered' };
  });
}

export function freshness(value, today) {
  const age = Date.parse(today) - Date.parse(value);
  if (!Number.isFinite(age) || age < 0) return 'Unknown';
  return age >= 90 * 86400000 ? 'Review overdue' : 'Recently checked';
}

export function addEvent(history, item, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) || item.date > today ||
      !Number.isFinite(Date.parse(item.date)) || new Date(item.date).toISOString().slice(0,10) !== item.date ||
      !item.office.trim() || !item.response.trim()) throw Error('Use a valid past or current date, office and response.');
  return [...history, item].sort((a,b) => a.date.localeCompare(b.date));
}
