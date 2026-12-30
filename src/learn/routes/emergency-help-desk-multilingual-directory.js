export default [
  {
    path: 'emergency-help-desk-multilingual-directory',
    title: 'Emergency Help Desk Multilingual Interpretation Access Directory',
    summary:
      'Language-first directory of government emergency control rooms and public help desks showing verified vs unconfirmed interpretation support, text alternatives for voice channels, conflicting contact alerts, official source freshness dates, and a privacy-safe local correction workflow.',
    load: () =>
      import(
        '../../features/emergencyInterpretationDirectory/EmergencyInterpretationDirectory.jsx'
      ),
  },
];
