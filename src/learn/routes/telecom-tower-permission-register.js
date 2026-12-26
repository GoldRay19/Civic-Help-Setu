export default [
  {
    path: 'telecom-tower-permission-register',
    title: 'Public Telecom Tower Permission Notice & Community Information Register',
    summary:
      'Index public telecom tower permission notices by jurisdiction (national, state, district, municipal, agency), verify official DoT links, track amendments and stale/conflicting flags, separate personal notes from official status, and prepare a redacted printable summary.',
    load: () => import('../../features/telecomTowerPermissionRegister/TelecomTowerPermissionRegister.jsx'),
  },
];
