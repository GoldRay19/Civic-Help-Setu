export default [
  {
    path: 'hoarding-notices',
    title: 'Municipal hoarding permissions and inspection notices',
    summary:
      'Find Mumbai ward lists, structural review guidance and reporting channels for damaged advertising boards.',
    load: () => import('../../features/hoardings/Explorer.jsx'),
  },
];
