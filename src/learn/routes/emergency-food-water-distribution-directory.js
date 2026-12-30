export default [
  {
    path: 'emergency-food-water-distribution-directory',
    title: 'Emergency Food & Drinking-Water Distribution Directory',
    summary:
      'Public directory of officially announced emergency food distribution points, community kitchens, and drinking-water support during disasters, with freshness checks, timing-change history, low-bandwidth downloads, and a segregated unverified-report review queue.',
    load: () =>
      import(
        '../../features/emergencyFoodWaterDirectory/EmergencyFoodWaterDirectory.jsx'
      ),
  },
];
