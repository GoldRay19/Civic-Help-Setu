const documents = 'https://www.mcgm.gov.in/irj/go/km/docs/documents/';
const releases =
  'https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Public%20Relation%20Officer/Press%20Release/';
import { city } from './model';
function source(title, url, published = null) {
  return {
    title,
    url,
    published,
    effective: null,
    checked: '2026-12-26T14:05:45Z',
  };
}
const sources = {
  d: source(
    'D ward authorised list',
    releases + 'D%20WARD%20AUTHORIZED%20HOARDING%20LIST.pdf',
    '2025-01-13',
  ),
  west: source(
    'H/West ward list',
    releases + 'Hoarding%20BSQ%20Kiosks%20%26%20Boards%20List.pdf',
    '2024-10-12',
  ),
  index: source(
    'Municipal publication register',
    'https://portal.mcgm.gov.in/irj/portal/anonymous/qlpressrelease?guest_user=english',
  ),
  rules: source(
    'Outdoor advertisement policy 2025 · sections 4.6 and 4.20',
    documents +
      'HomePage%20Data/Policy%20Guidelines%20For%20Display%20of%20Outdoor%20Advertisement%202025_27_11_2025.pdf',
  ),
  tender: source(
    'Historical public awareness hoarding tender · 8800638511',
    documents + 'Tenders/ETH/ETH_8800638511_101120.pdf',
  ),
  civic: source(
    'BMC central complaint registration',
    'https://dm.mcgm.gov.in/central-complaint-registration-system',
  ),
  emergency: source(
    'Ministry of Home Affairs · India emergency response',
    'https://www.mha.gov.in/scheme/dial-112-emergency-response-support-system-erss',
  ),
};
function permit(id, ward, source, row, location, size, agencies = ['BMC']) {
  return {
    id,
    body: city,
    wards: [ward],
    location,
    agencies,
    reference: 'SL/OD/148/Advt.',
    notices: [
      {
        version: 1,
        kind: 'Listing',
        source,
        row,
        size,
        start: null,
        end: null,
        date: null,
        note:
          ward === 'D'
            ? 'Date conflict — the September heading cites October orders. The publication register lists January 2025. Confirm with the ward.'
            : 'Historical listing only. Confirm any later changes with the ward.',
      },
    ],
  };
}
export default {
  sources,
  records: [
    permit('790754702', 'D', 'd', 1, 'Peddar Road, Mumbai', '40 × 20'),
    permit('790754751', 'D', 'd', 3, 'N. S. Patkar Road, Mumbai', '40 × 20'),
    permit(
      '761103521',
      'H/West',
      'west',
      1,
      'S. V. Road, Bandra West, Mumbai',
      '20 × 20',
    ),
    permit(
      '790765609',
      'H/West',
      'west',
      3,
      'Mahim Interchange, Bandra West, Mumbai',
      '40 × 20',
      ['BMC', 'MSRDC land reference'],
    ),
  ],
};
