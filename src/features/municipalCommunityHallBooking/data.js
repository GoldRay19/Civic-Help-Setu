export const FEATURE = {
  id: 'municipal-community-hall-booking-guide',
  title: "Municipal Community Hall Booking Fee and Required Documents Guide",
  summary: "A source-first citizen workspace for municipal community hall booking fee and required documents guide.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'municipal-community-hall-booking-guide-1', label: "Identify the municipal authority or facility manager responsible for the hall.", group: "Authority and scope", required: true },
    { id: 'municipal-community-hall-booking-guide-2', label: "Locate the official booking policy and current application instructions.", group: "Authority and scope", required: true },
    { id: 'municipal-community-hall-booking-guide-3', label: "Record the halls or facility types covered by the published policy.", group: "Authority and scope", required: true },
    { id: 'municipal-community-hall-booking-guide-4', label: "Check the published eligibility or priority rules, if any.", group: "Authority and scope", required: true },
    { id: 'municipal-community-hall-booking-guide-5', label: "List documents explicitly required for a booking request.", group: "Service details", required: true },
    { id: 'municipal-community-hall-booking-guide-6', label: "Separate mandatory documents from optional supporting material.", group: "Service details", required: true },
    { id: 'municipal-community-hall-booking-guide-7', label: "Record booking fees only from an official dated fee schedule.", group: "Service details", required: false },
    { id: 'municipal-community-hall-booking-guide-8', label: "Check the official payment method and receipt process.", group: "Service details", required: false },
    { id: 'municipal-community-hall-booking-guide-9', label: "Identify published cancellation, rescheduling or refund conditions.", group: "Contacts and source review", required: false },
    { id: 'municipal-community-hall-booking-guide-10', label: "Record the official availability enquiry and booking contact channel.", group: "Contacts and source review", required: false },
    { id: 'municipal-community-hall-booking-guide-11', label: "Check whether the notice is ward-specific or applies across the municipality.", group: "Contacts and source review", required: false },
    { id: 'municipal-community-hall-booking-guide-12', label: "Avoid storing identity documents, payment details or private event information.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = { authority: '', jurisdiction: '', reference: '', url: '', publishedAt: '', verifiedAt: '', section: '', state: 'unverified' };
