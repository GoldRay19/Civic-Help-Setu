export const FEATURE = {
  id: 'public-bus-pass-lost-card-replacement',
  title: "Public Bus Pass Lost Card Replacement Procedure Guide",
  summary: "A source-first citizen workspace for public bus pass lost card replacement procedure guide.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'public-bus-pass-lost-card-replacement-1', label: "Identify the transport authority or pass-issuing agency.", group: "Authority and scope", required: true },
    { id: 'public-bus-pass-lost-card-replacement-2', label: "Locate the current official lost-card replacement instructions.", group: "Authority and scope", required: true },
    { id: 'public-bus-pass-lost-card-replacement-3', label: "Check which pass types and passenger categories the instructions cover.", group: "Authority and scope", required: true },
    { id: 'public-bus-pass-lost-card-replacement-4', label: "Record the official channel for reporting a lost pass.", group: "Authority and scope", required: true },
    { id: 'public-bus-pass-lost-card-replacement-5', label: "Check whether the authority publishes a block or cancellation procedure.", group: "Service steps", required: true },
    { id: 'public-bus-pass-lost-card-replacement-6', label: "List documents explicitly required for replacement.", group: "Service steps", required: true },
    { id: 'public-bus-pass-lost-card-replacement-7', label: "Separate required documents from optional supporting information.", group: "Service steps", required: false },
    { id: 'public-bus-pass-lost-card-replacement-8', label: "Record the replacement fee only when shown in an official dated schedule.", group: "Service steps", required: false },
    { id: 'public-bus-pass-lost-card-replacement-9', label: "Identify the official payment and receipt process, if applicable.", group: "Contacts and source review", required: false },
    { id: 'public-bus-pass-lost-card-replacement-10', label: "Record the published collection or delivery instructions.", group: "Contacts and source review", required: false },
    { id: 'public-bus-pass-lost-card-replacement-11', label: "Find the official contact for disputed or delayed replacement requests.", group: "Contacts and source review", required: false },
    { id: 'public-bus-pass-lost-card-replacement-12', label: "Do not store pass numbers, identity documents or private travel history.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = {
  authority: '', jurisdiction: '', reference: '', url: '',
  publishedAt: '', verifiedAt: '', section: '', state: 'unverified',
};
