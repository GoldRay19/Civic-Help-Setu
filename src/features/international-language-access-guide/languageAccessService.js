export const LANGUAGE_ACCESS_REVIEWED_AT = '2026-12-28';

export const ACCESS_TYPES = Object.freeze([
  { id: 'government', label: 'City government and public services' },
  { id: 'health', label: 'Health department and public clinics' },
  { id: 'education', label: 'Public schools and education' },
  { id: 'justice', label: 'Courts and justice services' },
  { id: 'complaint', label: 'Language access complaint or feedback' },
]);

export const INTERPRETATION_MODES = Object.freeze([
  { id: 'phone', label: 'Telephone interpretation' },
  { id: 'in-person', label: 'In-person interpreter' },
  { id: 'video', label: 'Video / remote interpretation' },
  { id: 'sign-language', label: 'Sign-language interpretation' },
  { id: 'written-translation', label: 'Written document translation' },
  { id: 'not-sure', label: 'Not sure — ask the service provider' },
]);

export const SUPPORTED_LANGUAGE_EXAMPLES = Object.freeze([
  'Bengali', 'Hindi', 'Punjabi', 'Urdu', 'Tamil', 'Telugu', 'Gujarati',
  'Marathi', 'Malayalam', 'Kannada', 'Odia', 'Assamese', 'Other / dialect to specify',
]);

export const LANGUAGE_ACCESS_SERVICES = Object.freeze([
  {
    id: 'nyc-city-agencies',
    city: 'New York City',
    country: 'United States',
    jurisdiction: 'New York City agencies and direct public services',
    provider: 'NYC Mayor’s Office of Immigrant Affairs — Language Access Hub',
    type: ['government', 'complaint'],
    modes: ['phone', 'in-person', 'video', 'written-translation'],
    sourceUrl: 'https://www.nyc.gov/site/immigrants/language-needs/language-access-hub.page',
    feedbackUrl: 'https://portal.311.nyc.gov/article/?kanumber=KA-02630',
    lastVerified: '2026-12-28',
    timeSensitive: true,
    timeSensitiveReason: 'Agency schedules, service contacts, language lists and interpreter availability can change; confirm with the provider before the appointment.',
    officialRequirements: [
      'The City describes free over-the-phone interpretation at City agencies and translated commonly distributed documents in ten designated citywide languages.',
      'The City says a person may ask for language assistance when visiting or calling an agency and may show an “I Speak” card.',
      'The City describes a complaint / feedback route through 311 if interpretation or translation was not provided or was inadequate.',
    ],
    generalGuidance: [
      'Ask for an interpreter before discussing sensitive or complex details. State the language and dialect, and ask the staff member to repeat important dates and next steps.',
      'For a scheduled appointment, ask whether the interpreter can join by telephone, video or in person and whether advance notice is needed.',
    ],
    checklist: [
      'Identify the exact City agency, office or service counter you need to contact.',
      'Choose the language and dialect you want to use.',
      'Tell the staff member: “I need a [language] interpreter, please.”',
      'Ask whether interpretation is available by phone, video or in person and whether it is free.',
      'Ask for translated copies of important forms or notices where available.',
      'If language help is not provided, use the official 311 language-access feedback route.',
    ],
    nextSteps: [
      { label: 'Open NYC Language Access Hub', url: 'https://www.nyc.gov/site/immigrants/language-needs/language-access-hub.page' },
      { label: 'Download / view “I Speak” card and guidance', url: 'https://www.nyc.gov/site/immigrants/language-needs/language-access-hub.page' },
      { label: 'Submit NYC language-access feedback through 311', url: 'https://portal.311.nyc.gov/article/?kanumber=KA-02630' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Agency language plans, designated language lists, contact details and interpretation channels can change.',
    caution: 'The NYC City agency route does not automatically apply to private businesses, federal agencies or services outside New York City.',
  },
  {
    id: 'nyc-public-schools',
    city: 'New York City',
    country: 'United States',
    jurisdiction: 'New York City Public Schools (NYCPS)',
    provider: 'NYC Public Schools — Office of Language Access',
    type: ['education', 'complaint'],
    modes: ['phone', 'in-person', 'video', 'written-translation', 'sign-language'],
    sourceUrl: 'https://www.schools.nyc.gov/school-life/school-environment/hello',
    feedbackUrl: 'https://www.schools.nyc.gov/school-life/school-environment/hello',
    lastVerified: '2026-12-28',
    timeSensitive: true,
    timeSensitiveReason: 'Agency schedules, service contacts, language lists and interpreter availability can change; confirm with the provider before the appointment.',
    officialRequirements: [
      'NYC Public Schools says families may request language assistance at a student’s school at any time.',
      'The school page describes a request route through the parent coordinator, principal or the Translation and Interpretation Services Request Form.',
      'The page describes free translation and interpretation for families and says school services may vary by school type.',
    ],
    generalGuidance: [
      'For a scheduled parent meeting, request the interpreter as early as possible and confirm the meeting format and language.',
      'Ask the school to translate essential enrollment, attendance, special-education or disciplinary documents through its official process.',
    ],
    checklist: [
      'Contact the school parent coordinator or principal using the official school contact route.',
      'Specify the preferred language and dialect, and whether interpretation or written translation is needed.',
      'For a meeting, request an interpreter in advance and confirm how the interpreter will join.',
      'For school documents, ask the school to use the official Translation and Interpretation Services Request Form.',
      'If assistance is not provided, use the Office of Language Access contact / feedback route or 311.',
    ],
    nextSteps: [
      { label: 'Read NYC Public Schools language assistance guidance', url: 'https://www.schools.nyc.gov/school-life/school-environment/hello' },
      { label: 'Contact NYC Public Schools', url: 'https://www.schools.nyc.gov/about-us/contact-us' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'School forms, language lists, contact details and meeting arrangements may change.',
    caution: 'This route is for NYC Public Schools. Private, charter, college and other education providers may have different policies.',
  },
  {
    id: 'nyc-health',
    city: 'New York City',
    country: 'United States',
    jurisdiction: 'NYC Health Department offices and clinics',
    provider: 'NYC Health Department — Language Services',
    type: ['health'],
    modes: ['phone', 'in-person', 'written-translation'],
    sourceUrl: 'https://www.nyc.gov/site/doh/about/about-doh/language-services.page',
    feedbackUrl: 'https://www.nyc.gov/site/immigrants/language-needs/language-access-hub.page',
    lastVerified: '2026-12-28',
    timeSensitive: true,
    timeSensitiveReason: 'Agency schedules, service contacts, language lists and interpreter availability can change; confirm with the provider before the appointment.',
    officialRequirements: [
      'The Health Department says language services are free at City offices and clinics and describes a right to services in a preferred language.',
      'The page says a visitor can show an “I Speak” card to staff to help arrange an interpreter.',
      'The Health Department provides a Language Access Coordinator contact for questions or concerns about interpretation and translation.',
    ],
    generalGuidance: [
      'For healthcare decisions, ask for a qualified interpreter rather than relying on a child, accompanying person or unverified translation app.',
      'Ask the clinician to pause between topics and confirm medication names, dosage instructions, follow-up dates and consent information through the interpreter.',
    ],
    checklist: [
      'Tell clinic staff the preferred language and dialect when booking or checking in.',
      'Ask for a qualified interpreter for clinical discussions, consent and discharge instructions.',
      'Ask how the interpreter will join and whether the service is free.',
      'Request translated written instructions where available.',
      'If language assistance is not provided, contact the Health Department Language Access Coordinator or the city feedback channel.',
    ],
    nextSteps: [
      { label: 'Read NYC Health language services', url: 'https://www.nyc.gov/site/doh/about/about-doh/language-services.page' },
      { label: 'Read NYC immigrant health language-access guidance', url: 'https://www.nyc.gov/site/doh/health/health-topics/immigrant-health.page' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Clinic service locations, coordinator details and translated materials can change.',
    caution: 'This listing covers NYC Health Department services. Hospitals, private clinics and other providers may use different procedures; ask the provider directly.',
  },
  {
    id: 'ny-courts',
    city: 'New York State',
    country: 'United States',
    jurisdiction: 'New York State Unified Court System',
    provider: 'New York Courts — Office of Language Access',
    type: ['justice'],
    modes: ['in-person', 'sign-language'],
    sourceUrl: 'https://www.nycourts.gov/language-access-court-interpreters',
    feedbackUrl: 'https://www.nycourts.gov/help/representing-yourself-court/language-help-interpreters',
    lastVerified: '2026-12-28',
    timeSensitive: true,
    timeSensitiveReason: 'Agency schedules, service contacts, language lists and interpreter availability can change; confirm with the provider before the appointment.',
    officialRequirements: [
      'The New York State Courts describe court interpretation for court users with limited English proficiency at no expense to the person.',
      'The court system asks users to notify the Chief Clerk’s Office as early as possible and identify the language or dialect required.',
      'The Office of Language Access provides a referral contact when the user does not know which court office to contact.',
    ],
    generalGuidance: [
      'Court dates and deadlines remain important even while an interpreter request is pending. Contact the court promptly and keep a private record of the request.',
      'For a hearing, explain whether you need spoken-language or sign-language interpretation and whether any accessibility accommodation is also required.',
    ],
    checklist: [
      'Identify the court, case event and hearing date from the official court notice.',
      'Contact the Chief Clerk’s Office as early as possible to request an interpreter.',
      'Specify the language or dialect; explain if sign-language interpretation is needed.',
      'Ask the court to confirm whether the request has been received and whether further details are needed.',
      'If you cannot identify the correct court contact, use the Office of Language Access referral route.',
    ],
    nextSteps: [
      { label: 'Read New York Courts language access overview', url: 'https://www.nycourts.gov/language-access-court-interpreters' },
      { label: 'Read how to request a court interpreter', url: 'https://www.nycourts.gov/help/representing-yourself-court/language-help-interpreters' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Court calendars, hearing dates and interpreter scheduling require early confirmation.',
    caution: 'This is New York State court guidance, not a universal rule for federal courts or courts in other states.',
  },
]);

export function getLanguageService(id) {
  return LANGUAGE_ACCESS_SERVICES.find((item) => item.id === id) || null;
}

export function filterLanguageServices({ city = 'all', type = 'all', query = '' } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  return LANGUAGE_ACCESS_SERVICES.filter((service) => {
    const cityMatches = city === 'all' || service.city === city;
    const typeMatches = type === 'all' || service.type.includes(type);
    const text = [service.provider, service.jurisdiction, service.city, service.country, service.caution].join(' ').toLowerCase();
    return cityMatches && typeMatches && (!needle || text.includes(needle));
  });
}

export function getLanguageSourceFreshness(service, today = LANGUAGE_ACCESS_REVIEWED_AT) {
  if (!service?.lastVerified) return { state: 'unverified', label: 'Verification date unavailable' };
  const age = Math.floor((Date.parse(today) - Date.parse(service.lastVerified)) / 86400000);
  if (!Number.isFinite(age) || age < 0) return { state: 'unknown', label: 'Verification date unclear' };
  if (age > 180) return { state: 'outdated', label: 'Re-check the official page' };
  if (age > 90) return { state: 'review-soon', label: 'Review recommended' };
  return { state: 'recent', label: 'Recently reviewed' };
}

export function validateLanguageFilters(filters) {
  const errors = [];
  const cities = [...new Set(LANGUAGE_ACCESS_SERVICES.map((item) => item.city))];
  if (filters.city !== 'all' && !cities.includes(filters.city)) errors.push('Choose a listed jurisdiction.');
  if (filters.type !== 'all' && !ACCESS_TYPES.some((item) => item.id === filters.type)) errors.push('Choose a supported public-service type.');
  return { ok: errors.length === 0, errors };
}

export function buildInterpreterRequest({ language, dialect = '', mode = 'not-sure', serviceName = 'the service' }) {
  const safeLanguage = String(language || '').trim();
  if (!safeLanguage) return { ok: false, errors: ['Choose the language you want to use.'] };
  if (!INTERPRETATION_MODES.some((item) => item.id === mode)) return { ok: false, errors: ['Choose an interpretation mode or ask the provider.'] };
  if (safeLanguage.length > 60 || String(dialect).length > 60 || String(serviceName).length > 100) {
    return { ok: false, errors: ['Keep the language, dialect and service description within the stated limits.'] };
  }
  return {
    ok: true,
    message: 'Hello. I would like to request language assistance for ' + serviceName + '. My preferred language is ' + safeLanguage + (dialect.trim() ? ' (' + dialect.trim() + ')' : '') + '. I would prefer ' + (INTERPRETATION_MODES.find((item) => item.id === mode)?.label || 'the mode available') + '. Please let me know how to arrange this service and whether you need any information from me. Thank you.',
  };
}

export function getLanguageEmptyState() {
  return { title: 'No matching language-access route found', message: 'Try another service type or use the official government directory for the destination jurisdiction.' };
}

export function getLanguageLoadingState() {
  return { title: 'Loading language-access routes', message: 'Preparing official government, health, education and court guidance.' };
}

export function getLanguageErrorState(message) {
  return { title: 'Language-access directory unavailable', message: message || 'Try again or open the official provider pages below.' };
}

export function getLanguagePrivacyNotice() {
  return 'This guide does not need your name, immigration status, passport number, case number, medical details or school records. Share personal details only through the verified provider’s official process when required.';
}

export function getLanguageScopeNotice() {
  return 'This first release covers selected New York City and New York State public services. Private providers, federal agencies and other jurisdictions may have different rules.';
}

export function getLanguageEvidenceChecklist() {
  return [
    'Identify the exact agency, school, clinic or court and the service you need.',
    'Choose the language and dialect in which you can understand complex information.',
    'Decide whether you need spoken interpretation, sign-language interpretation or written translation.',
    'Request assistance before the appointment or hearing whenever possible.',
    'Ask the provider to confirm the request and explain how the interpreter will join.',
    'Keep the confirmation and any complaint reference privately; do not share sensitive case or medical details in this guide.',
  ];
}
