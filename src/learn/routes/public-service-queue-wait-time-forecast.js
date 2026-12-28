export default [
  {
    path: 'public-service-queue-wait-time-forecast',
    title: 'Public-service queue wait-time forecasting and live calibration',
    summary: 'An explainable, aggregate-only wait-time estimation dashboard for civic service counters. Review source freshness, confidence, uncertainty, service capacity and manual corrections without collecting applicant or token-level data. Forecasts are advisory and never change appointment priority or accessibility accommodations.',
    load: () => import('../../features/nsoc26-2770-queue-forecast/QueueWaitForecastDashboard.jsx'),
  },
];
