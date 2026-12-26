export const FEATURE = {
  id: 'district-lok-adalat-date-venue-finder',
  title: "Public District Legal Services Authority Lok Adalat Date and Venue Finder",
  summary: "A source-first citizen workspace for public district legal services authority lok adalat date and venue finder.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'district-lok-adalat-date-venue-finder-1', label: "Identify the District Legal Services Authority responsible for the location.", group: "Authority and scope", required: true },
    { id: 'district-lok-adalat-date-venue-finder-2', label: "Locate the official Lok Adalat notice or calendar.", group: "Authority and scope", required: true },
    { id: 'district-lok-adalat-date-venue-finder-3', label: "Record the event date and venue exactly as published.", group: "Authority and scope", required: true },
    { id: 'district-lok-adalat-date-venue-finder-4', label: "Check the notice publication date and whether a revised notice exists.", group: "Authority and scope", required: true },
    { id: 'district-lok-adalat-date-venue-finder-5', label: "Identify the case categories or subject scope stated by the authority.", group: "Service steps", required: true },
    { id: 'district-lok-adalat-date-venue-finder-6', label: "Record any official registration or pre-litigation enquiry instructions.", group: "Service steps", required: true },
    { id: 'district-lok-adalat-date-venue-finder-7', label: "Find the official contact channel for venue and schedule clarification.", group: "Service steps", required: false },
    { id: 'district-lok-adalat-date-venue-finder-8', label: "Check whether the notice names a taluk or district-specific venue.", group: "Service steps", required: false },
    { id: 'district-lok-adalat-date-venue-finder-9', label: "Separate general Lok Adalat information from a confirmed local event notice.", group: "Contacts and source review", required: false },
    { id: 'district-lok-adalat-date-venue-finder-10', label: "Do not predict case outcomes or promise settlement eligibility.", group: "Contacts and source review", required: false },
    { id: 'district-lok-adalat-date-venue-finder-11', label: "Record source URL, publication date and last-verified date.", group: "Contacts and source review", required: false },
    { id: 'district-lok-adalat-date-venue-finder-12', label: "Prepare a neutral checklist for confirming event details with the authority.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = { authority: '', jurisdiction: '', reference: '', url: '', publishedAt: '', verifiedAt: '', section: '', state: 'unverified' };
