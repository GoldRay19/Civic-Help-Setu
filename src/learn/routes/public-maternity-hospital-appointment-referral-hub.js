export default [
  {
    path: 'public-maternity-hospital-appointment-referral-hub',
    title: 'Public Maternity Hospital Appointment and Referral Information Hub',
    summary:
      'Verified directory-style workflow for finding authoritative public maternity appointment portals, understanding tiered referral pathways (PHC/CHC-FRU/District Hospital), viewing source verification dates and emergency disclaimers, accessing helpline contacts, and following safe fallback steps when facility details are unavailable.',
    load: () =>
      import(
        '../../features/publicMaternityHospitalHub/PublicMaternityHospitalHub.jsx'
      ),
  },
];
