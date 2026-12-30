export default [
  {
    path: 'public-health-facility-continuity-navigator',
    title: 'Public Health Facility Continuity, Referral Alternatives & Medicine-Service Navigator',
    summary:
      'Verified service-continuity navigator for residents when public health facilities temporarily reduce or suspend OPD, diagnostic, emergency desk, or medicine-counter services. Displays department hours, disruption notices, source timestamps, location-based alternatives, incomplete-info alerts, an authorised reviewer publishing workflow, privacy-safe referral and gap tracking, multilingual/low-bandwidth layouts, and a printable checklist. Does not provide diagnosis or treatment advice.',
    load: () =>
      import(
        '../../features/publicHealthFacilityContinuityNavigator/PublicHealthFacilityContinuityNavigator.jsx'
      ),
  },
];
