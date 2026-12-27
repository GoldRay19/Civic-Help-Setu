export default [
  {
    path: 'municipal-stray-animal-sterilization-status',
    title: "Municipal Stray Animal Sterilization Request Status Information Guide",
    summary: "A source-first citizen workspace for municipal stray animal sterilization request status information guide.",
    load: () => import('../../features/strayAnimalSterilizationStatus/StrayAnimalSterilizationStatusWorkspace.jsx'),
  },
];
