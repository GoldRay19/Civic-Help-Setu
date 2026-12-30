/**
 * @file shelter-pet-accommodation-reunification-directory.js
 * @description Auto-discovered Learn route entry for Issue #8093.
 */

export default [
  {
    path: 'shelter-pet-accommodation-reunification-directory',
    title: 'Public Shelter Pet Accommodation & Animal Reunification Directory',
    summary:
      'Multilingual, privacy-minimized directory of published shelter pet-accommodation policies, animal welfare authorities, temporary boarding support, clearly labeled unconfirmed community reports, and safe animal reunification guidance. Not a government portal, live bed feed, or emergency dispatch service.',
    load: () =>
      import(
        '../../features/shelterPetReunificationDirectory/ShelterPetReunificationDirectory.jsx'
      ),
  },
];
