export default [
  {
    path: 'veterinary-hospital-livestock-disease-directory',
    title: 'Veterinary Hospital Access & Livestock Disease Reporting Directory',
    summary:
      'Verified directory of government veterinary facilities, mobile veterinary services (1962), livestock disease reporting channels, and public vaccination information with emergency vs routine separation, official-confirmation gating, district filters, multilingual terminology (EN/HI/MR), offline contacts, and closed-facility / overlapping-jurisdiction handling.',
    load: () =>
      import(
        '../../features/veterinaryLivestockDirectory/VeterinaryLivestockDirectory.jsx'
      ),
  },
];
