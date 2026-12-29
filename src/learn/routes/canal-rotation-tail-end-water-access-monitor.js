export default [
  {
    path: 'canal-rotation-tail-end-water-access-monitor',
    title: 'State Irrigation Canal Rotation Schedule & Tail-End Water Access Monitor',
    summary:
      'Transparent, multi-state information hub for published canal rotation schedules, outlet-level notices with revision history, maintenance closures, privacy-safe tail-end complaint preparation, and tiered irrigation authority escalation routes.',
    load: () =>
      import(
        '../../features/canalRotationTailEndMonitor/CanalRotationTailEndMonitor.jsx'
      ),
  },
];
