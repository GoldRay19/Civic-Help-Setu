export default [
  {
    path: 'office-queue-token-board',
    title: 'Local Government Office Queue and Token Information Board',
    summary: 'Search office and service-counter details, distinguish fresh authority queue feeds from static guidance, verify visitor hours and accessibility sources, and prepare an offline printable visit checklist.',
    load: () => import('../../features/nsoc26-1109-office-queue-board/PublicOfficeQueueBoard.jsx'),
  },
];
