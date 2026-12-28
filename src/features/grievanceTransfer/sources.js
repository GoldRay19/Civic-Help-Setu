function source(title, url) {
  return { title, url, checked: '2026-12-28', status: 'verified' };
}
export default [
  {
    id: 'central',
    name: 'India · CPGRAMS · Central ministries and departments',
    route:
      'Use Lodge Public Grievance or View Status. Match the ministry and its grievance officer with the subject of the complaint. The 2024 guidelines call for routing a misdirected grievance to the appropriate authority.',
    review:
      'Give honest feedback after disposal. A Poor rating enables the appeal option. The central FAQ states a 30-day appeal period. Check the applicable dates on the portal promptly.',
    details:
      'For further details on a closed case, the FAQ directs you to file a fresh grievance referring to the closed one. Check appeal options separately if challenging disposal.',
    sources: [
      source(
        'CPGRAMS · registration, feedback and status',
        'https://pgportal.gov.in/',
      ),
      source(
        'Central grievance FAQ · appeals and closure',
        'https://www.pgportal.gov.in/Home/Faq',
      ),
      source(
        'DARPG · 2024 handling guidelines, page 4',
        'https://pgportal.gov.in/Home/Preview/Q29tcHJlaGVuc2l2ZUd1aWRlbGluZXNGb3JIYW5kbGluZ1RoZVB1YmxpY0dyaWV2YW5jZXMucGRm#page=4',
      ),
    ],
  },
  {
    id: 'tn',
    name: 'Tamil Nadu · CM Helpline',
    route:
      'Check the assigned department in My Dashboard. For district help contact the District Collector’s office or call 1100 to register or check routing.',
    review:
      'For a valid unresolved concern, check the one-time appeal in My Dashboard or call 1100 with the grievance ID to request reopening. The helpline reviews the reason.',
    details:
      'Explain what the closure reply left unanswered. The FAQ also describes filing a new grievance citing the earlier ID.',
    sources: [
      source(
        'Tamil Nadu CM Helpline · portal',
        'https://cmhelpline.tnega.org/portal/en/home',
      ),
      source(
        'CM Helpline FAQ · registration, tracking and question 21',
        'https://cmhelpline.tnega.org/portal/en/kb/articles/tamil-nadu-cm-helpline-faqs',
      ),
    ],
  },
  {
    id: 'up',
    name: 'Uttar Pradesh · Jansunwai',
    route:
      'Use Register Grievance or Track Grievance. Check the recorded department and district. Use Send Reminder for a pending complaint where available.',
    review:
      'Use Give Feedback on a disposed complaint. The feedback page describes a three-month window and higher-level reconsideration for one or two stars. Rate honestly. Officers decide whether to reactivate the complaint.',
    details:
      'Identify the missing explanation in feedback. Use the portal contact page for access problems.',
    sources: [
      source(
        'Jansunwai · registration and tracking',
        'https://jansunwai.up.nic.in/?language=en_US',
      ),
      source(
        'Jansunwai · feedback criteria (Hindi)',
        'https://www.jansunwai.up.nic.in/onlineFeedbackEntry',
      ),
      source('Portal contacts', 'https://jansunwai.up.nic.in/Contactus'),
    ],
  },
];
