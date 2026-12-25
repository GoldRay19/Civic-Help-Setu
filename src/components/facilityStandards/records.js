const kmc = 'https://www.kmcgov.in/KMCPortal/';
const gcc = 'https://chennaicorporation.gov.in/';
const publication = (url, en, hi, until = null) => ({
  url, text: [en, hi], until, origin: 'authority', checked: '2026-12-24',
});

const cremation = publication(
  kmc + 'downloads/Health_RatesCharges_2026_2027.pdf#page=3',
  '2026–27 city rates by age (up to 12 / above 12). Electric ₹100 / ₹220. Wood ₹20 / ₹220. Confirm the method available here.',
  '2026–27 नगर दरें (12 वर्ष तक / उससे अधिक)। बिजली ₹100 / ₹220। लकड़ी ₹20 / ₹220। यहाँ उपलब्ध विधि पूछें।',
  '2027-03-31',
);
const burial = publication(
  kmc + 'downloads/Health_RatesCharges_2026_2027.pdf#page=2',
  '2026–27 Hindu and Muslim burial grounds. Burial only, up to age 12 ₹50, above 12 ₹100.',
  '2026–27 हिन्दू और मुस्लिम दफ़न स्थल। केवल दफ़न शुल्क, 12 वर्ष तक ₹50, उससे अधिक ₹100।',
  '2027-03-31',
);
const chennaiRate = publication(
  'https://www.chennaicorporation.gov.in/gcc/department/health/',
  'Free cremation and burial at Corporation-maintained grounds. Confirm current management and extras.',
  'नगर निगम द्वारा संचालित स्थलों पर दाह और दफ़न निःशुल्क हैं। वर्तमान प्रबंधन और अतिरिक्त शुल्क की पुष्टि करें।',
);

export const cities = {
  kolkata: {
    environment: 'https://www.wbpcb.gov.in/files/Fr-04-2023-04-10-10Annual%20Report%2021-22_Fin.pdf#page=54',
    name: ['Kolkata', 'कोलकाता'],
    authority: 'Kolkata Municipal Corporation',
    contact: publication(kmc + 'jsp/KmcContact.jsp', 'Municipal contacts • ask for grievance routing', 'नगर निगम संपर्क • शिकायत विभाग पूछें'),
    sites: [
      ['nimtola', 'Nimtola Burning Ghat', 'II', '22691955', cremation],
      ['kashimitra', 'Kashimitra Burning Ghat', 'I', '25542967', cremation],
      ['bhatchala', 'Bhatchala Hindu Burial Ground', 'IX', '9433081669', burial],
      ['bagmari', 'Bagmari Muslim Burial Ground', null, '23216867', burial],
    ].map(([id, name, borough, phone, fee]) => ({
      id, name, fee,
      listing: publication(kmc + 'jsp/KMCCrematorium.jsp',
        borough ? 'Borough ' + borough : 'Bagmari Road', borough ? 'बरो ' + borough : 'बागमारी रोड'),
      enquiry: publication(kmc + 'jsp/KMCCrematorium.jsp', phone, phone),
    })),
  },
  chennai: {
    environment: 'https://tnpcb.gov.in/',
    name: ['Chennai', 'चेन्नई'],
    authority: 'Greater Chennai Corporation',
    contact: publication(gcc + 'gcc/complaints/', 'Complaints • 1913', 'शिकायत • 1913'),
    sites: [
      ['mylapore', 'Mylapore Burial Ground', 9],
      ['kannamapet', 'Kannamapet Burial Ground', 10],
    ].map(([id, name, zone]) => ({
      id, name, fee: chennaiRate,
      listing: publication(gcc + 'council/resolution/Council%20Resolution%2030.12.2024.pdf#page=225',
        '2024 council list • Zone ' + zone, '2024 परिषद सूची • क्षेत्र ' + zone),
    })),
  },
};

export function needsReview(record, today = new Date().toISOString().slice(0, 10)) {
  const age = (Date.parse(today) - Date.parse(record.checked)) / 86400000;
  return !(age >= 0 && age <= 90) || Boolean(record.until && today > record.until);
}
