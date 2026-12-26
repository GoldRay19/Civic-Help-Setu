export const FEATURE = {
  id: 'district-skill-competition-notice-finder',
  title: "Public District Skill Competition Registration Notice Finder",
  summary: "A source-first citizen workspace for district skill competition notices, registration windows and official participation instructions.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'district-skill-competition-notice-finder-1', label: "Identify the organising department or institution named in the notice.", group: "Authority and scope", required: true },
    { id: 'district-skill-competition-notice-finder-2', label: "Locate the official competition announcement and registration portal.", group: "Authority and scope", required: true },
    { id: 'district-skill-competition-notice-finder-3', label: "Record the competition name, category and target participant group.", group: "Authority and scope", required: true },
    { id: 'district-skill-competition-notice-finder-4', label: "Capture registration opening and closing dates exactly as published.", group: "Authority and scope", required: true },
    { id: 'district-skill-competition-notice-finder-5', label: "Check whether a later notice changes the venue, dates or eligibility.", group: "Schedule and requirements", required: true },
    { id: 'district-skill-competition-notice-finder-6', label: "Record the stated documents and distinguish required from optional items.", group: "Schedule and requirements", required: true },
    { id: 'district-skill-competition-notice-finder-7', label: "Identify any official fee notice; do not infer an amount if absent.", group: "Schedule and requirements", required: false },
    { id: 'district-skill-competition-notice-finder-8', label: "Find the published selection, schedule or result announcement channel.", group: "Schedule and requirements", required: false },
    { id: 'district-skill-competition-notice-finder-9', label: "Record the district and state jurisdiction covered by the event.", group: "Contacts and source review", required: false },
    { id: 'district-skill-competition-notice-finder-10', label: "Check the official contact channel for registration corrections.", group: "Contacts and source review", required: false },
    { id: 'district-skill-competition-notice-finder-11', label: "Separate confirmed notices from forwarded or social-media-only messages.", group: "Contacts and source review", required: false },
    { id: 'district-skill-competition-notice-finder-12', label: "Prepare a source-linked registration checklist for applicants.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = {
  authority: '', jurisdiction: '', reference: '', url: '',
  publishedAt: '', verifiedAt: '', section: '', state: 'unverified',
};
