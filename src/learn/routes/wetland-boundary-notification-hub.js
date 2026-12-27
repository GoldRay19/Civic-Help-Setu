export default [
  {
    path: 'wetland-boundary-notification-hub',
    title: 'Public Wetland Boundary Notification & Community Comment Reference Hub',
    summary:
      'Index wetland notifications by state, district, authority and stage; keep draft, final, amended and withdrawn versions separate; flag missing, unreadable or inconsistent maps; compare boundary descriptions; track consultation updates; and prepare print-safe community meeting summaries.',
    load: () =>
      import(
        '../../features/wetlandBoundaryNotificationHub/WetlandBoundaryNotificationHub.jsx'
      ),
  },
];
