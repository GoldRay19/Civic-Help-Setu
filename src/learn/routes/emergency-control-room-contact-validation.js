export default [
  {
    path: 'emergency-control-room-contact-validation',
    title: 'Emergency Control Room Contact Registry & Change Monitor',
    summary:
      'Source-linked registry framework for district and state emergency control-room channels (phone, SMS, web, and accessible alternatives) with changed-number tracking, duplicate-office detection, fast withdrawal plans, official emergency fallbacks, and a privacy-safe local reviewer workflow.',
    load: () =>
      import(
        '../../features/emergencyControlRoomContactRegistry/EmergencyControlRoomContactRegistry.jsx'
      ),
  },
];
