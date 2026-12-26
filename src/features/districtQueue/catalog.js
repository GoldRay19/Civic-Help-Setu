// Dates shown in district page footers are updates, not policy commencement dates.
export const directory = {
  title: 'Sewa Kendras · Department of Good Governance and Information Technology, Punjab',
  url: 'https://dit.punjab.gov.in/projects/sewa-kendras/',
  updated: '2026-09-24',
  jurisdiction: 'Punjab, India',
  checked: '2026-12-25',
  published: null,
  effective: null,
  version: 1,
};
export default [
  {
    id: 'pb-ldh',
    district: 'Ludhiana',
    title: 'Sewa Kendra Appointment',
    url: 'https://ludhiana.nic.in/service/sewa-kendra-appointment/',
    updated: '2026-07-17',
    office: 'District Administration, Ludhiana',
    description:
      'The district says to take an appointment before visiting and directs applicants to the state Sewa Kendra page.',
    tip: 'Check the centre and service against the booking before travelling.',
    access: 'Prior appointment listed',
  },
  {
    id: 'pb-sas',
    district: 'S.A.S. Nagar',
    title: 'Sewa Kendras',
    url: 'https://sasnagar.nic.in/sewa-kendras/',
    updated: '2021-05-21',
    office: 'District Administration, S.A.S. Nagar',
    description: 'The district links to e-Sewa slot booking, a centre list and a service list.',
    tip: 'The directory page is old. Reconfirm the current location and booking route with the district.',
    access: 'Online slot booking',
  },
  {
    id: 'pb-sbs',
    district: 'Shaheed Bhagat Singh Nagar',
    title: 'Sewa Kendra Appointment',
    url: 'https://nawanshahr.nic.in/service/sewa-kendra-appointment/',
    updated: '2026-07-20',
    office: 'IT Branch, Deputy Commissioner’s Office, SBS Nagar',
    description:
      'The district lists a booking QR code, Sewa Kendra in-charge and district IT branch.',
    tip: 'Use the district page to verify the current contact if you cannot use a QR code.',
    access: 'District booking instructions',
  },
].map((row) => ({
  ...row,
  jurisdiction: row.district + ', Punjab, India',
  published: null,
  effective: null,
  checked: '2026-12-25',
  version: 1,
}));
