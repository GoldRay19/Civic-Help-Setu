export default [
  {
    path: 'emergency-compensation-appeal-organiser',
    title: 'Emergency compensation appeal and delayed relief grievance organiser',
    summary:
      'Prepare a privacy-safe case packet when disaster-relief or compensation applications are delayed, rejected, or recorded incorrectly. Explains the relevant authority, published appeal steps, deadline variations, evidence checklist, and masked reference tracking without legal rulings or payout promises.',
    load: () =>
      import(
        '../../features/emergencyCompensationAppeal/EmergencyCompensationAppealOrganiser.jsx'
      ),
  },
];
