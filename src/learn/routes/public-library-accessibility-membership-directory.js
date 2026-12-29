export default [
  {
    path: 'public-library-accessibility-membership-directory',
    title: 'Public Library Accessibility and Membership Service Directory',
    summary:
      'Data-backed directory and civic-service workflow for public library membership, accessible formats, digital resources, disability access, complaint channels, update ownership, citizen correction reporting, and local administrator maintenance.',
    load: () =>
      import(
        '../../features/publicLibraryAccessibilityDirectory/PublicLibraryAccessibilityDirectory.jsx'
      ),
  },
];
