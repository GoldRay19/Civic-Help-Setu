export default [
  {
    path: 'animal-shelter-rescue-directory',
    title: 'Animal shelter capacity and municipal rescue referrals',
    summary: 'Find Delhi animal rescue contacts, veterinary hospitals, recognised shelters and public complaint channels. Check published capacity and reporting guidance.',
    load: () => import('../../features/animalShelters/Directory.jsx'),
  },
];
