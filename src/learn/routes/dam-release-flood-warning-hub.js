export default [
  {
    path: 'dam-release-flood-warning-hub',
    title: 'Dam Release & Downstream Flood Warning Public Information Hub',
    summary:
      'Public information hub for officially published dam-release notices, downstream flood advisories, district control-room contact formats, and multilingual plain-language evacuation guidance with notice expiry, revision history, conflict warnings, and offline access. Not a forecasting or warning authority.',
    load: () =>
      import('../../features/damReleaseFloodWarningHub/DamReleaseFloodWarningHub.jsx'),
  },
];
