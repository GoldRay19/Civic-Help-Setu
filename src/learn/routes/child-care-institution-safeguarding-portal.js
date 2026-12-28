export default [
  {
    path: 'child-care-institution-safeguarding-portal',
    title: 'Child Care Institution Recognition, Inspection & Safeguarding Disclosure Portal',
    summary:
      'Public directory guide for authorized Child Care Institutions (CCIs) under the JJ Act, 2015 — separating registration (Form 28), quarterly inspection summaries (Form 46), and corrective-action disclosures, flagging stale, unavailable, and conflicting sources, providing an emergency-first safe reporting route (112 / 1098), and strictly protecting child identities under Section 74.',
    load: () =>
      import('../../features/childCareInstitutionPortal/ChildCareInstitutionPortal.jsx'),
  },
];
