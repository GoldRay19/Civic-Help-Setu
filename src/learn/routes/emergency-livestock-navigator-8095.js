/**
 * @file emergency-livestock-navigator-8095.js
 * @description Auto-discovered Learn route entry for Issue #8095.
 */

export default [
  {
    path: 'emergency-livestock-navigator-8095',
    title: 'Emergency Livestock Evacuation, Veterinary Referral & Fodder Support Navigator',
    summary:
      'District-level civic navigator for verified veterinary hospitals, animal husbandry control rooms, public fodder support, hazard relief instructions, and official livestock loss claim pathways. Keeps official relief notices strictly separated from broadcaster and unverified public reports, supports low-bandwidth offline text access and privacy-conscious memory-only reporting, and never gives veterinary diagnoses or unsafe animal-handling instructions.',
    load: () =>
      import(
        '../../features/emergencyLivestockNavigator8095/EmergencyLivestockNavigator8095.jsx'
      ),
  },
];
