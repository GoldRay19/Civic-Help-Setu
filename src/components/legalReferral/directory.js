export const needs = {
  unsure: 'Unsure • general information',
  family: 'Family or relationship',
  work: 'Work or wages',
  housing: 'Housing or property',
  liberty: 'Detention or criminal proceedings',
  other: 'Other civil issue',
};

export const services = {
  information: 'General information • find the right office',
  aid: 'Legal aid • ask about advice or representation',
  mediation: 'Mediation • explore a voluntary discussion with a neutral person',
  counselling: 'Counselling • ask for personal support',
};

export const national = {
  id: 'nalsa-15100', name: 'National Legal Services Authority', phone: '15100',
  url: 'https://nalsa.gov.in/faqs/', checked: '2026-12-24',
};

export const providers = [
  {
    id: 'delhi-1516', name: 'Delhi State Legal Services Authority', area: 'Delhi',
    types: ['information', 'aid'], phone: '1516', detail: 'Telephone advice and enquiries.',
    url: 'https://dslsa.org/legal-aid-wing/operation-of-help-line-no-1516/', checked: '2026-12-24',
  },
  {
    id: 'delhi-clinics', name: 'Delhi State Legal Services Authority • Legal Services Clinics', area: 'Delhi',
    types: ['aid', 'information'], detail: 'Check the clinic list and ask the authority which centre serves your area before travelling.',
    url: 'https://dslsa.org/legal-aid-wing/legal-service-clinics-section/', checked: '2026-12-24',
  },
  {
    id: 'east-delhi-counselling', name: 'East Delhi District Legal Services Authority', area: 'Delhi',
    types: ['counselling'], detail: 'East district only. Ask the front office about counselling for pre-litigation matrimonial disputes and other matters.',
    url: 'https://dslsa.org/ed/?page_id=44', checked: '2026-12-24',
  },
  {
    id: 'kerala-aid', name: 'Kerala State Legal Services Authority', area: 'Kerala',
    types: ['information', 'aid'], phone: '04842396717', detail: 'Ask the state office for your district contact.',
    url: 'https://kerala.nalsa.gov.in/contact-us/', checked: '2026-12-24',
  },
  {
    id: 'kerala-adr', name: 'Kerala • Alternative Disputes Resolution Centre', area: 'Kerala',
    types: ['mediation'], detail: 'The High Court centre coordinates the state network. Ask which centre can consider your matter.',
    url: 'https://kerala.nalsa.gov.in/mediation/', checked: '2026-12-24',
  },
];

export function findProviders(area, need, type) {
  if (!Object.hasOwn(needs, need) || !Object.hasOwn(services, type)) return [];
  if (need === 'liberty' && ['mediation', 'counselling'].includes(type)) return [];
  return providers.filter(item => item.area === area && item.types.includes(type));
}

export function stale(entry, now = Date.now()) {
  const age = now - Date.parse(entry.checked + 'T00:00:00Z');
  return !Number.isFinite(age) || age < 0 || age >= 90 * 86400000;
}

export const preparation = {
  unsure: 'Ask which office handles the issue before gathering documents.',
  family: 'If safe, note any existing orders and how the office can contact you safely.',
  housing: 'Locate any tenancy agreement, property notice or relevant receipt.',
  work: 'Locate any work agreement, pay record or written notice.',
  liberty: 'Flag urgent hearings to legal aid immediately. Have any court notice available if safe.',
  other: 'Locate relevant letters, notices or existing orders.',
};
