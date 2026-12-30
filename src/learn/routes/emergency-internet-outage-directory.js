/**
 * @file emergency-internet-outage-directory.js
 * @description Auto-discovered Learn route entry for Issue #8132.
 */

export default [
  {
    path: 'emergency-internet-outage-directory',
    title: 'Emergency Internet & Telecom Outage Support Directory',
    summary:
      'Low-bandwidth, district-scoped public guide for officially reported internet or telecom outages, verified alternative government communication channels, authority-published public Wi-Fi references, timestamps, conflict and staleness warnings, and printable offline contact cards. Not a government service or live outage feed.',
    load: () =>
      import(
        '../../features/emergencyInternetOutageDirectory/EmergencyInternetOutageDirectory.jsx'
      ),
  },
];
