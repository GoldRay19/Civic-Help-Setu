/**
 * @file emergency-public-records-replacement-navigator.js
 * @description Auto-discovered Learn route entry for Issue #8131:
 * Emergency public records preservation and disaster-damaged document replacement navigator.
 */

export default [
  {
    path: 'emergency-public-records-replacement-navigator',
    title: 'Emergency Public Records Preservation & Document Replacement Navigator',
    summary:
      'Cross-department guide for reporting lost or disaster-damaged land, education, identity, pension, and civil registration records; requesting certified copies; recovering digital records via official portals; accessing free legal aid for disputed records; avoiding scams; and protecting unredacted identity documents.',
    load: () =>
      import(
        '../../features/emergencyPublicRecordsNavigator/EmergencyPublicRecordsNavigator.jsx'
      ),
  },
];
