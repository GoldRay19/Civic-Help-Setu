export default [
  {
    path: 'emergency-food-water-verification-directory',
    title: 'Emergency Food & Drinking-Water Distribution Verification Directory',
    summary:
      'Public directory framework for officially announced emergency food distribution, community kitchens, and drinking-water support showing verified providers, service windows, changed timings, accessibility, eligibility, confirmation timestamps, a review queue separating unverified reports from confirmed availability, and downloadable low-bandwidth lists.',
    load: () =>
      import(
        '../../features/emergencyFoodWaterVerification/EmergencyFoodWaterVerificationDirectory.jsx'
      ),
  },
];
