export default [{
  path: 'public-water-tanker-dispatch-board',
  title: 'Public Drinking-Water Tanker Dispatch Board',
  summary: 'Review ward-level planned dispatch windows, distinguish official dispatch evidence from resident reports, and report missed trips without household contact details.',
  load: () => import('../../features/nsoc26-3201-water-tanker-board/PublicWaterTankerBoard.jsx'),
}];
