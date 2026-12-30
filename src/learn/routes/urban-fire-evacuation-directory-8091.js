/**
 * @file urban-fire-evacuation-directory-8091.js
 * @description Auto-discovered Learn route entry for Issue #8091.
 */

export default [
  {
    path: 'urban-fire-evacuation-directory-8091',
    title: 'Urban Fire Incident Evacuation & Authority Directory',
    summary:
      'Verified public guide for official fire incident advisories, emergency helplines (112/101/108/1070/1077), evacuation instructions, official public hospital directories, relief support, multilingual summaries, and printable offline contact cards. Strictly separates emergency guidance from general preparedness and excludes unverified incidents or operational responder data.',
    load: () =>
      import(
        '../../features/urbanFireEvacuationDirectory8091/UrbanFireEvacuationDirectory8091.jsx'
      ),
  },
];
