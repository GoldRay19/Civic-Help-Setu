export default [
  {
    path: 'road-crash-victim-assistance-hub',
    title: 'Road Crash Victim Assistance & Emergency Response Hub',
    summary:
      'Plain-language civic guide for witnesses and affected families separating immediate official emergency contact (112/108/1033) from post-incident public hospital info, police reporting procedures, victim assistance services, privacy-safe evidence handling, and date-stamped state-specific official links.',
    load: () =>
      import(
        '../../features/roadCrashVictimAssistanceHub/RoadCrashVictimAssistanceHub.jsx'
      ),
  },
];
