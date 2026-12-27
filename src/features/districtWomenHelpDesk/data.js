export const FEATURE = {
  id: 'district-women-help-desk-referral-directory',
  title: "Public District Women Help Desk Service Hours and Referral Directory",
  summary: "A source-first citizen workspace for public district women help desk service hours and referral directory.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'district-women-help-desk-referral-directory-1', label: "Identify the district authority responsible for the help desk.", group: "Authority and scope", required: true },
    { id: 'district-women-help-desk-referral-directory-2', label: "Locate the official directory or service information page.", group: "Authority and scope", required: true },
    { id: 'district-women-help-desk-referral-directory-3', label: "Record service hours and operating days exactly as published.", group: "Authority and scope", required: true },
    { id: 'district-women-help-desk-referral-directory-4', label: "Check whether the help desk scope includes walk-in and remote support.", group: "Authority and scope", required: true },
    { id: 'district-women-help-desk-referral-directory-5', label: "Record language or accessibility support only when confirmed by the authority.", group: "Service details", required: true },
    { id: 'district-women-help-desk-referral-directory-6', label: "Identify official referral services and their published scope.", group: "Service details", required: true },
    { id: 'district-women-help-desk-referral-directory-7', label: "Separate emergency response contacts from routine help desk information.", group: "Service details", required: false },
    { id: 'district-women-help-desk-referral-directory-8', label: "Check the jurisdiction covered by each listed office or referral service.", group: "Service details", required: false },
    { id: 'district-women-help-desk-referral-directory-9', label: "Record the official contact channel for corrections or service updates.", group: "Contacts and source review", required: false },
    { id: 'district-women-help-desk-referral-directory-10', label: "Do not publish survivor identities, case details or sensitive personal information.", group: "Contacts and source review", required: false },
    { id: 'district-women-help-desk-referral-directory-11', label: "Check publication and last-verification dates for each directory entry.", group: "Contacts and source review", required: false },
    { id: 'district-women-help-desk-referral-directory-12', label: "Provide a safe source-linked referral checklist without promising outcomes.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = { authority: '', jurisdiction: '', reference: '', url: '', publishedAt: '', verifiedAt: '', section: '', state: 'unverified' };
