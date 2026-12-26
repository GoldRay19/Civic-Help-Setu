export const FEATURE = {
  id: 'government-rural-library-mobile-van-routes',
  title: "Government Rural Library Mobile Van Route Directory",
  summary: "A source-first citizen workspace for government rural library mobile van routes, service stops and schedule notices.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'government-rural-library-mobile-van-routes-1', label: "Identify the library authority or district network responsible for the mobile service.", group: "Authority and scope", required: true },
    { id: 'government-rural-library-mobile-van-routes-2', label: "Locate the official mobile-library route or service calendar.", group: "Authority and scope", required: true },
    { id: 'government-rural-library-mobile-van-routes-3', label: "Record each published village, stop or service point exactly as stated.", group: "Authority and scope", required: true },
    { id: 'government-rural-library-mobile-van-routes-4', label: "Capture the scheduled visit date and time window only when published.", group: "Authority and scope", required: true },
    { id: 'government-rural-library-mobile-van-routes-5', label: "Check the effective period and whether the route has been revised.", group: "Schedule and requirements", required: true },
    { id: 'government-rural-library-mobile-van-routes-6', label: "Identify any official holiday, cancellation or disruption notice channel.", group: "Schedule and requirements", required: true },
    { id: 'government-rural-library-mobile-van-routes-7', label: "Record the published service scope, such as lending or membership support.", group: "Schedule and requirements", required: false },
    { id: 'government-rural-library-mobile-van-routes-8', label: "Check whether a stop is seasonal or subject to local confirmation.", group: "Schedule and requirements", required: false },
    { id: 'government-rural-library-mobile-van-routes-9', label: "Identify the official library contact for route clarification.", group: "Contacts and source review", required: false },
    { id: 'government-rural-library-mobile-van-routes-10', label: "Separate published routes from suggested or community-reported stops.", group: "Contacts and source review", required: false },
    { id: 'government-rural-library-mobile-van-routes-11', label: "Record source URL, publication date and last-verified date.", group: "Contacts and source review", required: false },
    { id: 'government-rural-library-mobile-van-routes-12', label: "Prepare a route enquiry checklist without promising a visit.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = {
  authority: '', jurisdiction: '', reference: '', url: '',
  publishedAt: '', verifiedAt: '', section: '', state: 'unverified',
};
