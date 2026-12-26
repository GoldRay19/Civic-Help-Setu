export default [
  {
    path: 'lightning-notices',
    title: 'Lightning safety and school notice verification',
    summary:
      'Find official warnings and check forwarded closure or reopening messages.',
    load: () => import('../../features/lightningNotices/Explorer.jsx'),
  },
];
