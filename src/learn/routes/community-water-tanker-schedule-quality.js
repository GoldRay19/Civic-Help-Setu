export default [
  {
    path: 'community-water-tanker-schedule-quality',
    title: 'Community Water Supply Tanker Schedule & Quality Complaint System',
    summary:
      'Find officially published tanker schedules grouped by ward or village, log missed deliveries with duplicate checks and local reference tracking, and route water-quality complaints to the responsible authority without implying live vehicle tracking.',
    load: () =>
      import(
        '../../features/communityWaterTankerWorkflow/CommunityWaterTankerWorkflow.jsx'
      ),
  },
];
