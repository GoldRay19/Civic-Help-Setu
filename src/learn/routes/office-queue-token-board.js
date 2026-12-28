export default [{
  path: 'office-queue-token-board',
  title: 'Local Government Office Queue and Token Information Board',
  summary: 'Review counter guidance, distinguish verified information from live queue feeds, and prepare a printable office visit checklist.',
  load: () => import('../../features/nsoc26-1109-office-queue-board/PublicOfficeQueueBoard.jsx'),
}];
