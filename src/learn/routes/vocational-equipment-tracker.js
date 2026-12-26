export default [
  {
    path: 'vocational-equipment-tracker',
    title: 'Public Government Vocational Training Equipment Procurement & Commissioning Tracker',
    summary:
      'Cross-source register linking ITI/vocational procurement awards, delivery records, installation certificates, commissioning logs, AMC schedules, and course-lab availability notices — keeping procurement distinct from operational availability, with zero learner personal data.',
    load: () => import('../../features/vocationalEquipmentTracker/VocationalEquipmentTracker.jsx'),
  },
];
