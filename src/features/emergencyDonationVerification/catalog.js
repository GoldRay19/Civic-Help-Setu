/**
 * Catalog for Emergency Donation and Relief Fund Legitimacy Verification Navigator (#8047).
 *
 * Strict provenance separation:
 *  - `dataKind: 'official_reference'` — authoritative government / statutory portal URLs
 *    already documented in this repository. Never cache raw bank account numbers or UPI
 *    IDs here to prevent stale or altered payment instructions; always send residents to
 *    read payment details directly on the official portal.
 *  - `dataKind: 'illustrative_demo'` — clearly labelled non-transferable sample records
 *    demonstrating stale, conflicting, incomplete, unavailable, superseded, and changed-
 *    detail scenarios.
 *
 * Zero invented contacts, phone numbers, emails, office hours, or response timelines.
 */

export const PORTAL_REFERENCE_DATE = '2026-12-30';
export const NOTICE_STALE_DAYS = 30;
export const POLICY_STALE_DAYS = 180;

export const OFFICIAL_SOURCES = [
  {
    id: 'src-pmnrf',
    title: "Prime Minister's National Relief Fund (PMNRF)",
    issuingAuthority: "Prime Minister's Office, Government of India",
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National (India)',
    state: 'All India',
    department: 'Financial Relief Contributions',
    sourceUrl: 'https://pmnrf.gov.in',
    officialDomain: 'pmnrf.gov.in',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    summary:
      'Official national portal for monetary relief contributions. Always read published contribution instructions directly on pmnrf.gov.in rather than relying on forwarded messages.',
  },
  {
    id: 'src-ndma',
    title: 'National Disaster Management Authority (NDMA)',
    issuingAuthority: 'NDMA, Government of India',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National (India)',
    state: 'All India',
    department: 'Disaster Management',
    sourceUrl: 'https://ndma.gov.in',
    officialDomain: 'ndma.gov.in',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    summary:
      'Apex statutory authority under the Disaster Management Act, 2005 for national disaster advisories and official announcements.',
  },
  {
    id: 'src-mha-ndm',
    title: 'MHA Disaster Management Division (NDM India)',
    issuingAuthority: 'Ministry of Home Affairs, Government of India',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National (India)',
    state: 'All India',
    department: 'Home Affairs / Disaster Management',
    sourceUrl: 'https://ndmindia.mha.gov.in',
    officialDomain: 'ndmindia.mha.gov.in',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    summary:
      'Central ministry division publishing official disaster coordination updates and statutory frameworks.',
  },
  {
    id: 'src-ndrf',
    title: 'National Disaster Response Force (NDRF)',
    issuingAuthority: 'NDRF, Government of India',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National (India)',
    state: 'All India',
    department: 'Emergency Response',
    sourceUrl: 'https://ndrf.gov.in',
    officialDomain: 'ndrf.gov.in',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    summary:
      'Response force portal. Official advisories note that response units do not run public cash collection drives through social media forwards.',
  },
  {
    id: 'src-cybercrime',
    title: 'National Cyber Crime Reporting Portal',
    issuingAuthority: 'Ministry of Home Affairs, Government of India',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National (India)',
    state: 'All India',
    department: 'Cybercrime & Fraud Reporting',
    sourceUrl: 'https://cybercrime.gov.in',
    officialDomain: 'cybercrime.gov.in',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    summary:
      'Official reporting channel for suspected impersonation, fake relief appeals, phishing links, or altered payment requests.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS Public Grievance Portal',
    issuingAuthority: 'DARPG, Government of India',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National (India)',
    state: 'All India',
    department: 'Public Grievances',
    sourceUrl: 'https://pgportal.gov.in',
    officialDomain: 'pgportal.gov.in',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    summary:
      'Central grievance portal for concerns regarding government department notices, missing acknowledgements, or suspected misuse of official names.',
  },
  {
    id: 'src-ircs',
    title: 'Indian Red Cross Society (IRCS)',
    issuingAuthority: 'Indian Red Cross Society',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National (Statutory Partner)',
    state: 'All India',
    department: 'Statutory Humanitarian Partner',
    sourceUrl: 'https://www.indianredcross.org',
    officialDomain: 'indianredcross.org',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    summary:
      'Statutory humanitarian organisation. Verify any donation appeal directly on indianredcross.org before contributing.',
  },
  {
    id: 'src-ksdma',
    title: 'Kerala State Disaster Management Authority (KSDMA)',
    issuingAuthority: 'Government of Kerala',
    jurisdictionLevel: 'state',
    jurisdictionLabel: 'State (Kerala)',
    state: 'Kerala',
    department: 'Revenue & Disaster Management',
    sourceUrl: 'https://sdma.kerala.gov.in',
    officialDomain: 'sdma.kerala.gov.in',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    summary:
      'Official Kerala SDMA portal to confirm state disaster advisories and links to authorised state relief notifications.',
  },
  {
    id: 'src-osdma',
    title: 'Odisha State Disaster Management Authority (OSDMA)',
    issuingAuthority: 'Government of Odisha',
    jurisdictionLevel: 'state',
    jurisdictionLabel: 'State (Odisha)',
    state: 'Odisha',
    department: 'Special Relief Commissioner & Disaster Management',
    sourceUrl: 'https://www.osdma.org',
    officialDomain: 'osdma.org',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    summary:
      'Official Odisha SDMA portal for state disaster advisories and authorised relief notifications.',
  },
  {
    id: 'src-asdma',
    title: 'Assam State Disaster Management Authority (ASDMA)',
    issuingAuthority: 'Government of Assam',
    jurisdictionLevel: 'state',
    jurisdictionLabel: 'State (Assam)',
    state: 'Assam',
    department: 'Revenue & Disaster Management',
    sourceUrl: 'https://asdma.gov.in',
    officialDomain: 'asdma.gov.in',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    summary:
      'Official Assam SDMA portal for state emergency advisories and authorised relief notifications.',
  },
  {
    id: 'src-archived-circular',
    title: 'Archived National Relief Notice Reference (Stale Example)',
    issuingAuthority: 'NDMA, Government of India (archived check)',
    jurisdictionLevel: 'national',
    jurisdictionLabel: 'National (India)',
    state: 'All India',
    department: 'Disaster Management',
    sourceUrl: 'https://ndma.gov.in',
    officialDomain: 'ndma.gov.in',
    notificationDate: '2026-04-10',
    lastVerifiedAt: '2026-04-10',
    verificationStatus: 'stale',
    dataKind: 'official_reference',
    summary:
      'Example of an older documented check (>180 days old) retained so residents see why stale references require fresh verification.',
  },
];

/**
 * Known authoritative hostnames checked by the offline lookalike-link analyser.
 */
export const AUTHORITATIVE_DOMAINS = Array.from(
  new Set(OFFICIAL_SOURCES.map((src) => src.officialDomain).filter(Boolean)),
);

export const KNOWN_URL_SHORTENERS = [
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'rb.gy',
  'is.gd',
  'cutt.ly',
  'shorturl.at',
  'ow.ly',
];

/**
 * Relief fund & recognised donation channel directory.
 * IMPORTANT:
 * - Official reference records do NOT copy bank account numbers or UPI handles into
 *   static code; they link directly to the authoritative portal so residents read live
 *   published payment details at the source.
 * - Illustrative demo records exercise stale, conflicting, incomplete, unavailable,
 *   superseded, and missing-source states. They never label an organisation legitimate.
 */
export const RELIEF_FUND_CHANNELS = [
  {
    id: 'chan-pmnrf',
    institution: "Prime Minister's National Relief Fund (PMNRF)",
    jurisdiction: 'National (India)',
    state: 'All India',
    channelType: 'Central Government Relief Fund',
    publishedPaymentDetails:
      'Read current published payment modes and beneficiary details directly on pmnrf.gov.in. Civic Help Setu does not cache account numbers or UPI IDs.',
    referenceLabel: 'CHECK-DIRECTLY-ON-PMNRF-GOV-IN',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    sourceId: 'src-pmnrf',
    sourceUrl: 'https://pmnrf.gov.in',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    uncertaintyNote:
      'Authoritative portal URL is documented in this repository, but live page content and payment instructions are not checked automatically by your browser.',
  },
  {
    id: 'chan-ircs',
    institution: 'Indian Red Cross Society (IRCS)',
    jurisdiction: 'National (Statutory Partner)',
    state: 'All India',
    channelType: 'Statutory Humanitarian Partner',
    publishedPaymentDetails:
      'Confirm authorised bank/online contribution options directly on indianredcross.org before contributing. Do not rely on third-party screenshots.',
    referenceLabel: 'CHECK-DIRECTLY-ON-INDIANREDCROSS-ORG',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    sourceId: 'src-ircs',
    sourceUrl: 'https://www.indianredcross.org',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    uncertaintyNote:
      'Statutory partner portal referenced; local chapter appeals should always be cross-checked against the main official site.',
  },
  {
    id: 'chan-ksdma',
    institution: 'Kerala State Disaster Management Authority (KSDMA) — Relief Guidance',
    jurisdiction: 'State (Kerala)',
    state: 'Kerala',
    channelType: 'State Disaster Authority Portal',
    publishedPaymentDetails:
      'No payment handle stored here. Open sdma.kerala.gov.in to find active state government notifications and authorised Chief Minister Distress Relief links.',
    referenceLabel: 'CHECK-DIRECTLY-ON-SDMA-KERALA-GOV-IN',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    sourceId: 'src-ksdma',
    sourceUrl: 'https://sdma.kerala.gov.in',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    uncertaintyNote:
      'State disaster notices can change rapidly during active emergencies. Re-check the latest notification date directly on the state portal.',
  },
  {
    id: 'chan-osdma',
    institution: 'Odisha State Disaster Management Authority (OSDMA) — Relief Guidance',
    jurisdiction: 'State (Odisha)',
    state: 'Odisha',
    channelType: 'State Disaster Authority Portal',
    publishedPaymentDetails:
      'No payment handle stored here. Check osdma.org for official Government of Odisha disaster advisories and current relief contribution notifications.',
    referenceLabel: 'CHECK-DIRECTLY-ON-OSDMA-ORG',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    sourceId: 'src-osdma',
    sourceUrl: 'https://www.osdma.org',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    uncertaintyNote:
      'Verify the specific emergency notification date and issuing department before sending any funds.',
  },
  {
    id: 'chan-asdma',
    institution: 'Assam State Disaster Management Authority (ASDMA) — Relief Guidance',
    jurisdiction: 'State (Assam)',
    state: 'Assam',
    channelType: 'State Disaster Authority Portal',
    publishedPaymentDetails:
      'No payment handle stored here. Visit asdma.gov.in to locate current state advisories and officially published contribution instructions.',
    referenceLabel: 'CHECK-DIRECTLY-ON-ASDMA-GOV-IN',
    notificationDate: '2026-12-27',
    lastVerifiedAt: '2026-12-27',
    sourceId: 'src-asdma',
    sourceUrl: 'https://asdma.gov.in',
    verificationStatus: 'source_referenced',
    dataKind: 'official_reference',
    uncertaintyNote:
      'Always confirm whether a district-level appeal is linked from the official state portal.',
  },
  {
    id: 'chan-demo-stale',
    institution: 'Sample District Flood Relief Appeal (Stale Snapshot)',
    jurisdiction: 'District (Illustrative Example)',
    state: 'Kerala',
    channelType: 'Illustrative Stale Notice',
    publishedPaymentDetails:
      'ILLUSTRATIVE PLACEHOLDER ONLY — Do not transfer funds. Represents an older relief notice whose last check exceeded the 30-day freshness window.',
    referenceLabel: 'SAMPLE-STALE-DO-NOT-PAY',
    notificationDate: '2026-04-10',
    lastVerifiedAt: '2026-04-10',
    sourceId: 'src-archived-circular',
    sourceUrl: 'https://ndma.gov.in',
    verificationStatus: 'stale',
    dataKind: 'illustrative_demo',
    uncertaintyNote:
      'Stale notice: over 30 days since last documented check. Treat as outdated until re-confirmed on an active official portal.',
  },
  {
    id: 'chan-demo-conflicting',
    institution: 'Sample Coastal Relief Drive (Conflicting Payment Notices)',
    jurisdiction: 'State (Illustrative Example)',
    state: 'Odisha',
    channelType: 'Illustrative Conflict Case',
    publishedPaymentDetails:
      'ILLUSTRATIVE PLACEHOLDER ONLY — Two forwarded posters cite different beneficiary labels and different notification dates for the same emergency.',
    referenceLabel: 'SAMPLE-CONFLICT-CHECK-SOURCE',
    notificationDate: '2026-12-20',
    lastVerifiedAt: '2026-12-20',
    sourceId: 'src-osdma',
    sourceUrl: 'https://www.osdma.org',
    verificationStatus: 'conflicting',
    dataKind: 'illustrative_demo',
    uncertaintyNote:
      'Conflicting published details detected. Do not send money until the issuing authority publishes a single reconciled notice on its official website.',
  },
  {
    id: 'chan-demo-incomplete',
    institution: 'Sample Local Relief Collection Group (Missing Official Source)',
    jurisdiction: 'Unconfirmed (Illustrative Example)',
    state: 'Assam',
    channelType: 'Illustrative Unverified Appeal',
    publishedPaymentDetails:
      'ILLUSTRATIVE PLACEHOLDER ONLY — Circulated without a notification date, issuing order number, or official .gov.in / statutory source URL.',
    referenceLabel: 'SAMPLE-NO-SOURCE-DO-NOT-PAY',
    notificationDate: '',
    lastVerifiedAt: '',
    sourceId: '',
    sourceUrl: '',
    verificationStatus: 'incomplete',
    dataKind: 'illustrative_demo',
    uncertaintyNote:
      'No authoritative evidence provided. Civic Help Setu never labels an organisation legitimate without a verifiable authoritative source.',
  },
  {
    id: 'chan-demo-unavailable',
    institution: 'Sample Emergency Appeal Mirror (Source Temporarily Unavailable)',
    jurisdiction: 'National (Illustrative Example)',
    state: 'All India',
    channelType: 'Illustrative Unavailable Feed',
    publishedPaymentDetails:
      'ILLUSTRATIVE PLACEHOLDER ONLY — Official source document could not be loaded during verification check.',
    referenceLabel: 'SAMPLE-UNAVAILABLE-HOLD',
    notificationDate: '2026-12-18',
    lastVerifiedAt: '2026-12-18',
    sourceId: 'src-ndma',
    sourceUrl: 'https://ndma.gov.in',
    verificationStatus: 'unavailable',
    dataKind: 'illustrative_demo',
    uncertaintyNote:
      'Source unavailable: wait and verify directly on the official portal once reachable. Do not use cached screenshots or forwarded links as substitutes.',
  },
  {
    id: 'chan-demo-superseded',
    institution: 'Sample Relief Fund Notice v1 (Superseded)',
    jurisdiction: 'National (Illustrative Example)',
    state: 'All India',
    channelType: 'Illustrative Superseded Notice',
    publishedPaymentDetails:
      'ILLUSTRATIVE PLACEHOLDER ONLY — Superseded notice kept for transparency so residents spot outdated forwarded PDFs.',
    referenceLabel: 'SAMPLE-OLD-V1-DO-NOT-PAY',
    notificationDate: '2026-06-01',
    lastVerifiedAt: '2026-06-01',
    sourceId: 'src-pmnrf',
    sourceUrl: 'https://pmnrf.gov.in',
    verificationStatus: 'superseded',
    supersededById: 'chan-pmnrf',
    dataKind: 'illustrative_demo',
    uncertaintyNote:
      'Superseded by the current authoritative portal reference. Never contribute using an older forwarded circular.',
  },
];

/**
 * Sample baseline records used in the interactive "Changed Payment Details Check"
 * so residents can test how mismatches are flagged without entering real credentials.
 */
export const COMPARISON_BASELINES = [
  {
    id: 'base-pmnrf',
    label: "Illustrative check against PMNRF official portal reference",
    institution: "Prime Minister's National Relief Fund (PMNRF)",
    referenceLabel: 'CHECK-DIRECTLY-ON-PMNRF-GOV-IN',
    notificationDate: '2026-12-27',
    sourceUrl: 'https://pmnrf.gov.in',
    dataKind: 'official_reference',
  },
  {
    id: 'base-sample-state',
    label: 'Illustrative sample baseline (non-payable demo)',
    institution: 'Sample State Relief Fund (Demo)',
    referenceLabel: 'SAMPLE-DEMO-RELIEF-01',
    notificationDate: '2026-12-27',
    sourceUrl: 'https://sdma.kerala.gov.in',
    dataKind: 'illustrative_demo',
  },
];

export const FORWARDED_RED_FLAGS = [
  {
    id: 'forwarded-chat',
    severity: 'high',
    title: 'Arrived only as a forwarded WhatsApp, SMS, Telegram, or social media message',
    guidance:
      'Forwarded messages are frequently edited to swap QR codes, bank details, or links while keeping official logos.',
  },
  {
    id: 'urgent-pressure',
    severity: 'high',
    title: 'Creates urgency ("donate within 1 hour", "last chance", "match expires tonight")',
    guidance:
      'Official government relief portals do not pressure residents with countdown timers in chat forwards.',
  },
  {
    id: 'personal-account',
    severity: 'high',
    title: 'Lists a personal name, personal mobile-linked handle, or unverified QR image',
    guidance:
      'Stop immediately. Verify whether an official .gov.in or statutory portal explicitly publishes that channel.',
  },
  {
    id: 'credential-request',
    severity: 'high',
    title: 'Asks for an OTP, UPI PIN, CVV, card PIN, netbanking password, or remote-access app',
    guidance:
      'Never share credentials or enter a UPI PIN to "receive a receipt" or "confirm tax exemption".',
  },
  {
    id: 'shortened-or-lookalike',
    severity: 'medium',
    title: 'Uses a shortened link, unfamiliar domain, misspelling, or extra hyphens',
    guidance:
      'Check the URL with the Lookalike Link Checker tab and type the official domain manually instead of clicking.',
  },
  {
    id: 'changed-details',
    severity: 'high',
    title: 'Payment details or notification date differ from an earlier official notice',
    guidance:
      'Treat changed details as unverified until confirmed directly on the issuing authority website.',
  },
  {
    id: 'no-source-or-date',
    severity: 'medium',
    title: 'Missing notification date, issuing authority name, or verifiable source URL',
    guidance:
      'Without authoritative evidence, do not assume the appeal is legitimate.',
  },
];

export const INDEPENDENT_VERIFICATION_STEPS = [
  {
    step: 1,
    title: 'Stop before acting on any forward',
    detail:
      'Do not click payment links, scan forwarded QR images, or share OTP/UPI PIN details from chat messages, emails, or posters.',
  },
  {
    step: 2,
    title: 'Open the official portal manually',
    detail:
      'Type the known official address (for example pmnrf.gov.in, ndma.gov.in, or your state SDMA portal) directly in your browser address bar or use a trusted bookmark.',
  },
  {
    step: 3,
    title: 'Verify the notification date and issuing authority',
    detail:
      'Confirm that the fund appeal carries a current notification date, names the exact government department or statutory body, and matches the official site notice.',
  },
  {
    step: 4,
    title: 'Compare published payment details character by character',
    detail:
      'Check beneficiary name, payment channel instructions, and URL domain spelling directly against the official page. If anything changed, pause and do not transfer money.',
  },
  {
    step: 5,
    title: 'Keep evidence and report suspected impersonation',
    detail:
      'If a link, QR poster, or appeal appears fake, do not engage further. Save non-sensitive screenshots locally and submit through official reporting channels listed below.',
  },
];

export const IMPERSONATION_REPORTING_CHANNELS = [
  {
    id: 'rep-cybercrime',
    title: 'National Cyber Crime Reporting Portal',
    jurisdiction: 'National (India)',
    whenToUse:
      'Suspected fake relief donation websites, phishing links, impersonated government UPI/QR appeals, or financial cyber fraud.',
    sourceUrl: 'https://cybercrime.gov.in',
    lastVerifiedAt: '2026-12-27',
    note: 'Civic Help Setu does not submit reports on your behalf. Open cybercrime.gov.in directly and never attach passwords, OTPs, or full card numbers.',
  },
  {
    id: 'rep-cpgrams',
    title: 'CPGRAMS Public Grievance Portal',
    jurisdiction: 'National (India)',
    whenToUse:
      'Concerns about missing or unclear official notices, public confusion over government relief drives, or suspected misuse of a department name.',
    sourceUrl: 'https://pgportal.gov.in',
    lastVerifiedAt: '2026-12-27',
    note: 'Submit directly through pgportal.gov.in. Response timelines depend on the concerned department; none are estimated here.',
  },
  {
    id: 'rep-authority',
    title: 'Issuing Authority Official Portal (Direct Confirmation)',
    jurisdiction: 'National / State (varies by authority)',
    whenToUse:
      'Confirming whether an emergency appeal or updated notification is genuine before donating or reporting a lookalike message.',
    sourceUrl: 'https://ndma.gov.in',
    lastVerifiedAt: '2026-12-27',
    note: 'Check NDMA (ndma.gov.in), MHA NDM India (ndmindia.mha.gov.in), or the relevant State Disaster Management Authority site directly.',
  },
];

export const PLAIN_LANGUAGE_GLOSSARY = [
  {
    term: 'Authoritative Source',
    definition:
      'An official government portal (typically ending in .gov.in or .nic.in) or a recognised statutory body website that publishes the notice directly.',
  },
  {
    term: 'Lookalike Link (Spoofed Domain)',
    definition:
      'A web address designed to resemble a real official site using tiny spelling swaps, extra hyphens, subdomains, shortened URLs, or lookalike non-Latin characters.',
  },
  {
    term: 'Stale Data',
    definition:
      'A notice whose last documented check is older than the recommended freshness window (30 days for active relief notices, 180 days for archived policy checks).',
  },
  {
    term: 'Superseded Notice',
    definition:
      'An older circular or appeal that has been replaced by a newer notice. Always rely on the latest official notice on the issuing portal.',
  },
  {
    term: 'Payment Credentials',
    definition:
      'Sensitive authentication details such as OTP, UPI PIN, CVV, ATM PIN, card number, or netbanking password. Never enter them on any verification guide.',
  },
];
