/**
 * Urban Flood Relief Claim and Household Damage Documentation Workflow
 * Issue #3814 | Level 3 Feature
 *
 * Static data, official-source references, jurisdiction models, emergency and
 * recovery routes, damage-inventory categories, role checklists, multilingual
 * copy and synthetic fixtures.
 *
 * Honesty rules for this file:
 *  - Official links point to government landing pages only. No eligibility rule,
 *    amount, deadline or legal outcome is asserted here. Those stay explicitly
 *    unknown unless a current authoritative source states them.
 *  - Publication / effective / verification dates are retained for every source.
 *  - Synthetic fixtures are clearly named `fixture-*` and are only for tests and
 *    error-state demonstrations; they are never mixed into the shipped
 *    `OFFICIAL_RELIEF_LINKS` directory.
 *  - No credentials or unnecessary personal data are modelled anywhere.
 */

export const SCHEMA_VERSION = 1;

export const MODULE_METADATA = Object.freeze({
  issueNumber: 3814,
  title: 'Urban Flood Relief Claim and Household Damage Documentation Workflow',
  domain: 'urban-flood-relief-claim',
  officialSources: Object.freeze([
    'https://ndma.gov.in/',
    'https://www.mha.gov.in/en/divisionofmha/disaster-management-division',
    'https://www.india.gov.in/topics/disaster-management',
  ]),
  lastVerified: '2026-12-19',
  status: 'active',
  collectsSensitivePII: false,
  storesUploadedPhotos: false,
});

export const ROUTE_TYPES = Object.freeze({
  EMERGENCY: 'emergency',
  RECOVERY: 'recovery',
});

export const SERVICE_CATEGORIES = Object.freeze([
  'Emergency Response',
  'Temporary Shelter',
  'Medical and Safety',
  'Recovery Claim',
  'Household Damage Assessment',
  'Inspection Follow-up',
  'Relief Information',
  'Community Observation',
]);

export const SOURCE_STATUS = Object.freeze({
  CURRENT: 'current',
  AGING: 'aging',
  STALE: 'stale',
  EXPIRED: 'expired',
  UPCOMING: 'upcoming',
  UNKNOWN: 'unknown',
  UNAVAILABLE: 'unavailable',
  CONFLICTING: 'conflicting',
  INVALID: 'invalid',
});

export const SOURCE_STATUS_LABELS = Object.freeze({
  current: 'Verified and current',
  aging: 'Verified, re-check soon',
  stale: 'Stale — re-check before relying on it',
  expired: 'Effective period has ended',
  upcoming: 'Effective date is in the future',
  unknown: 'Unknown — no current authoritative source',
  unavailable: 'Unavailable — official source is missing or unreachable',
  conflicting: 'Conflicting official information — ask the authority',
  invalid: 'Invalid or incomplete source record',
});

export const ORIGIN = Object.freeze({
  OFFICIAL: 'official',
  COMMUNITY: 'community',
  USER: 'user_entered',
});

export const ORIGIN_LABELS = Object.freeze({
  official: 'Official record',
  community: 'Community-submitted observation',
  user_entered: 'Private user-entered milestone',
});

export const ROLES = Object.freeze({
  RESIDENT: 'resident',
  COMMUNITY_VOLUNTEER: 'community_volunteer',
  MUNICIPAL_OFFICER: 'municipal_officer',
  REVIEWER: 'reviewer',
});

export const REVIEWER_ROLES = Object.freeze(['reviewer', 'moderator']);

export const REVIEW_QUEUE_STATUS = Object.freeze({
  OPEN: 'open',
  IN_REVIEW: 'in_review',
  RESOLVED: 'resolved',
  REJECTED: 'rejected',
});

export const REVIEW_REASONS = Object.freeze({
  CORRECTION: 'correction',
  CONFLICT: 'conflict',
  OUTDATED: 'outdated',
  DUPLICATE: 'duplicate',
  INCOMPLETE: 'incomplete',
});

export const OBSERVATION_STATUS = Object.freeze({
  PRIVATE: 'private',
  PENDING_MODERATION: 'pending_moderation',
  PUBLISHED: 'published',
  REJECTED: 'rejected',
});

export const VISIBILITY = Object.freeze({
  PRIVATE: 'private',
  SHARED: 'shared_pending_moderation',
  PUBLIC: 'public_moderated',
});

export const DAMAGE_CATEGORIES = Object.freeze([
  {
    id: 'structure',
    label: 'Building structure',
    serviceCategory: 'Household Damage Assessment',
    description: 'Walls, floors, roof, doors, windows and boundary walls.',
  },
  {
    id: 'contents',
    label: 'Household contents',
    serviceCategory: 'Household Damage Assessment',
    description: 'Furniture, bedding, clothing, kitchen items and appliances.',
  },
  {
    id: 'utilities',
    label: 'Water, power and sanitation',
    serviceCategory: 'Household Damage Assessment',
    description: 'Electrical fittings, water lines, toilets, drains and meters.',
  },
  {
    id: 'documents',
    label: 'Papers and records',
    serviceCategory: 'Household Damage Assessment',
    description: 'Damaged certificates or records. List what was damaged; never copy identity numbers or credentials here.',
  },
  {
    id: 'livelihood',
    label: 'Home-based livelihood items',
    serviceCategory: 'Household Damage Assessment',
    description: 'Tools, stock or equipment kept at home for work.',
  },
  {
    id: 'other',
    label: 'Other household damage',
    serviceCategory: 'Household Damage Assessment',
    description: 'Anything that does not fit the other categories.',
  },
]);

export const DAMAGE_SEVERITIES = Object.freeze([
  { id: 'unknown', label: 'Not known yet' },
  { id: 'minor', label: 'Minor' },
  { id: 'moderate', label: 'Moderate' },
  { id: 'severe', label: 'Severe' },
  { id: 'destroyed', label: 'Destroyed' },
]);

export const PHOTO_MEDIA_TYPES = Object.freeze(['jpeg', 'png', 'webp', 'heic', 'pdf']);

export const INSPECTION_TIMELINE_KINDS = Object.freeze([
  {
    id: 'case_opened',
    label: 'Case opened privately',
    description: 'A private starting point you created in this workflow.',
  },
  {
    id: 'damage_recorded',
    label: 'Damage recorded',
    description: 'A private inventory entry you added.',
  },
  {
    id: 'inspection_requested',
    label: 'Inspection requested (self-reported)',
    description: 'You asked an office for an inspection. This is not an official acknowledgement.',
  },
  {
    id: 'inspection_scheduled',
    label: 'Inspection scheduled (self-reported)',
    description: 'A date you were told by phone or in person. Keep the written record separately.',
  },
  {
    id: 'inspection_completed',
    label: 'Inspection completed (self-reported)',
    description: 'Your private note that a visit happened. Only an official record proves the outcome.',
  },
  {
    id: 'official_update',
    label: 'Official record received',
    description: 'An official document or notice with authority, source and dates.',
  },
  {
    id: 'correction_requested',
    label: 'Correction or review requested',
    description: 'A correction, conflict or outdated entry sent to the human review queue.',
  },
  {
    id: 'note',
    label: 'Private note',
    description: 'A private reminder or detail that stays on your device.',
  },
  {
    id: 'application_received',
    label: 'Application receipt received',
    description: 'A receipt or reference number received from an official office after submitting a damage inventory or claim application.',
  },
  {
    id: 'missing_document_requested',
    label: 'Missing document requested',
    description: 'A request for additional documents needed for the flood damage claim process.',
  },
]);

export const INSPECTION_TIMELINE_GUIDE = Object.freeze({
  notice:
    'A timeline entry you add is your own note. It does not prove that an inspection was scheduled, completed or approved, and it never creates a deadline or eligibility decision.',
  officialRecordRule:
    'An official record must name the authority, official source URL and publication / effective / verification dates. Stale or conflicting official records are shown with a warning.',
  privateRule:
    'Private milestones are visible only to you. They leave this device only if you export your chronology yourself.',
});

/* ------------------------------------------------------------------------- */
/* Multilingual copy                                                          */
/* ------------------------------------------------------------------------- */

export const SUPPORTED_LOCALES = Object.freeze(['en', 'hi', 'bn', 'ta']);

export const LOCALE_META = Object.freeze({
  en: { id: 'en', label: 'English', dir: 'ltr' },
  hi: { id: 'hi', label: 'हिन्दी', dir: 'ltr' },
  bn: { id: 'bn', label: 'বাংলা', dir: 'ltr' },
  ta: { id: 'ta', label: 'தமிழ்', dir: 'ltr' },
});

export const MESSAGES = Object.freeze({
  en: {
    'app.title': 'Urban flood relief claim and household damage documentation',
    'app.disclaimer':
      'This tool helps you organise your own records. It is not an official application, does not decide eligibility, amounts, deadlines or legal outcomes, and nothing you enter is sent anywhere.',
    'app.privateNotice': 'Your reports stay private on this device until you explicitly share them and a moderator approves them.',
    'app.unknownNotice': 'No current authoritative source is available for this item. Unknown stays unknown until an official source states it.',
    'nav.jurisdiction': 'Jurisdiction',
    'nav.language': 'Language',
    'nav.lowBandwidth': 'Low-bandwidth mode',
    'nav.emergency': 'Emergency route',
    'nav.recovery': 'Recovery claim route',
    'nav.officialLinks': 'Official relief links',
    'nav.damageInventory': 'Household damage inventory',
    'nav.timeline': 'Inspection timeline',
    'nav.community': 'Community observations',
    'nav.reviewQueue': 'Human review queue',
    'nav.checklists': 'Role checklists',
    'nav.glossary': 'Glossary',
    'action.addDamage': 'Add damage item',
    'action.addMilestone': 'Add private milestone',
    'action.exportChronology': 'Download chronology',
    'action.reportIssue': 'Send to review queue',
    'action.share': 'Share for moderation',
    'action.submit': 'Save',
    'action.reset': 'Clear',
    'field.category': 'Category',
    'field.itemLabel': 'Item or area',
    'field.severity': 'Severity',
    'field.observedOn': 'Date observed',
    'field.description': 'Plain description',
    'field.photoCaption': 'Photo caption (no location or people)',
    'field.photoDate': 'Photo date (time is removed)',
    'status.current': 'Verified and current',
    'status.aging': 'Verified, re-check soon',
    'status.stale': 'Stale — re-check before relying on it',
    'status.expired': 'Effective period has ended',
    'status.upcoming': 'Effective date is in the future',
    'status.unknown': 'Unknown — no current authoritative source',
    'status.unavailable': 'Unavailable — official source is missing or unreachable',
    'status.conflicting': 'Conflicting official information — ask the authority',
    'status.invalid': 'Invalid or incomplete source record',
    'origin.official': 'Official record',
    'origin.community': 'Community-submitted observation',
    'origin.user': 'Private user-entered milestone',
    'privacy.photoNote':
      'Only safe photo details are kept: caption, date (time removed) and file type. Location, device, serial numbers, faces and raw image data are never stored.',
    'privacy.noPiiNote':
      'Do not enter Aadhaar, PAN, phone, email, bank account, OTP, password, identity numbers or exact house numbers.',
    'empty.timeline': 'No timeline entries yet.',
    'empty.inventory': 'No damage items recorded yet.',
    'empty.links': 'No official links are available for this jurisdiction.',
    'empty.reviewQueue': 'The review queue is empty.',
    'steps.emergency.1': 'Move to a safe place or higher floor and follow instructions from local authorities and emergency responders.',
    'steps.emergency.2': 'If there is immediate danger to life, call 112 or the local emergency helpline shown on this page.',
    'steps.emergency.3': 'Do not walk or drive through moving floodwater; stay away from electrical equipment and fallen wires.',
    'steps.emergency.4': 'Keep identity and property papers in a waterproof bag only if it is safe to do so. Do not risk your safety for documents.',
    'steps.emergency.5': 'Note the date and time of the flood incident and any official reference number you receive.',
    'steps.recovery.1': 'Record damage room by room using plain descriptions and photos with location and device metadata removed.',
    'steps.recovery.2': 'Ask your municipal or district office which recovery channel applies and what documents they ask for. This page does not decide eligibility.',
    'steps.recovery.3': 'Submit the damage inventory through the official channel and keep the acknowledgement or reference number.',
    'steps.recovery.4': 'Record inspection dates as private milestones; wait for an official record to confirm scheduling or outcomes.',
    'steps.recovery.5': 'Check official links and review stale or conflicting information before relying on any amount, deadline or legal step.',
    'role.resident': 'Resident / household',
    'role.community_volunteer': 'Community volunteer',
    'role.municipal_officer': 'Municipal or district officer',
    'role.reviewer': 'Reviewer / moderator',
    'error.generic': 'Something could not be saved. Check the highlighted fields.',
    'error.incomplete': 'Some required details are missing or invalid.',
    'error.duplicate': 'A matching report already exists. Duplicate reports are not stored twice.',
    'error.sensitive': 'Sensitive identifiers are not allowed in this workflow.',
    'error.unknownJurisdiction': 'This jurisdiction is not in the verified list. Guidance stays unknown.',
    'error.notFound': 'The requested record could not be found.',
    'error.permission': 'This action needs a reviewer or moderator role.',
    'error.moderationRequired': 'An observation must be explicitly shared and approved by a moderator before it becomes public.',
    'error.rawImage': 'Raw image data is not stored. Enter only safe photo metadata.',
    'error.invalidDate': 'Enter a real calendar date in YYYY-MM-DD form.',
    'error.futureDate': 'The date cannot be in the future.',
  },
  hi: {
    'app.title': 'शहरी बाढ़ राहत दावा और घरेलू नुकसान दस्तावेज़ीकरण',
    'app.disclaimer':
      'यह टूल आपके अपने रिकॉर्ड व्यवस्थित करने में मदद करता है। यह सरकारी आवेदन नहीं है, पात्रता, राशि, समय-सीमा या कानूनी परिणाम तय नहीं करता, और आपकी कोई जानकारी कहीं नहीं भेजी जाती।',
    'app.privateNotice': 'जब तक आप स्वयं साझा न करें और कोई मॉडरेटर स्वीकृति न दे, आपकी रिपोर्टें इस डिवाइस पर निजी रहती हैं।',
    'app.unknownNotice': 'इस विषय के लिए कोई वर्तमान आधिकारिक स्रोत उपलब्ध नहीं है। जब तक आधिकारिक स्रोत न बताए, जानकारी अज्ञात ही रहती है।',
    'nav.jurisdiction': 'क्षेत्राधिकार',
    'nav.language': 'भाषा',
    'nav.lowBandwidth': 'कम बैंडविड्थ मोड',
    'nav.emergency': 'आपातकालीन मार्ग',
    'nav.recovery': 'पुनर्वास दावा मार्ग',
    'nav.officialLinks': 'आधिकारिक राहत लिंक',
    'nav.damageInventory': 'घरेलू नुकसान सूची',
    'nav.timeline': 'निरीक्षण समयरेखा',
    'nav.community': 'सामुदायिक अवलोकन',
    'nav.reviewQueue': 'मानव समीक्षा सूची',
    'nav.checklists': 'भूमिका जाँच सूची',
    'nav.glossary': 'शब्दावली',
    'action.addDamage': 'नुकसान प्रविष्टि जोड़ें',
    'action.addMilestone': 'निजी पड़ाव जोड़ें',
    'action.exportChronology': 'समयरेखा डाउनलोड करें',
    'action.reportIssue': 'समीक्षा सूची में भेजें',
    'action.share': 'मॉडरेशन के लिए साझा करें',
    'action.submit': 'सहेजें',
    'action.reset': 'साफ़ करें',
    'field.category': 'श्रेणी',
    'field.itemLabel': 'वस्तु या क्षेत्र',
    'field.severity': 'गंभीरता',
    'field.observedOn': 'देखे जाने की तारीख',
    'field.description': 'सरल विवरण',
    'field.photoCaption': 'फोटो विवरण (स्थान या व्यक्ति नहीं)',
    'field.photoDate': 'फोटो तारीख (समय हटा दिया जाएगा)',
    'status.current': 'सत्यापित और वर्तमान',
    'status.aging': 'सत्यापित, जल्द फिर जाँचें',
    'status.stale': 'पुराना — भरोसा करने से पहले फिर जाँचें',
    'status.expired': 'प्रभावी अवधि समाप्त हो गई है',
    'status.upcoming': 'प्रभावी तारीख भविष्य में है',
    'status.unknown': 'अज्ञात — कोई वर्तमान आधिकारिक स्रोत नहीं',
    'status.unavailable': 'अनुपलब्ध — आधिकारिक स्रोत नहीं मिला या उपलब्ध नहीं है',
    'status.conflicting': 'आधिकारिक जानकारी में विरोधाभास — प्राधिकारी से पूछें',
    'status.invalid': 'अमान्य या अधूरा स्रोत रिकॉर्ड',
    'origin.official': 'आधिकारिक रिकॉर्ड',
    'origin.community': 'सामुदायिक अवलोकन',
    'origin.user': 'निजी उपयोगकर्ता पड़ाव',
    'privacy.photoNote':
      'केवल सुरक्षित फोटो विवरण रखे जाते हैं: विवरण, तारीख (समय हटाया गया) और फ़ाइल प्रकार। स्थान, डिवाइस, सीरियल नंबर, चेहरे और मूल छवि डेटा कभी संग्रहीत नहीं होते।',
    'privacy.noPiiNote':
      'आधार, पैन, फोन, ईमेल, बैंक खाता, ओटीपी, पासवर्ड, पहचान संख्या या सटीक मकान नंबर न लिखें।',
    'empty.timeline': 'अभी कोई समयरेखा प्रविष्टि नहीं है।',
    'empty.inventory': 'अभी कोई नुकसान प्रविष्टि दर्ज नहीं है।',
    'empty.links': 'इस क्षेत्राधिकार के लिए कोई आधिकारिक लिंक उपलब्ध नहीं है।',
    'empty.reviewQueue': 'समीक्षा सूची खाली है।',
    'steps.emergency.1': 'सुरक्षित स्थान या ऊपरी मंज़िल पर जाएँ और स्थानीय अधिकारियों तथा आपातकालीन कर्मियों के निर्देश मानें।',
    'steps.emergency.2': 'जीवन पर तत्काल खतरा हो तो 112 या इस पृष्ठ पर दिए स्थानीय आपातकालीन नंबर पर कॉल करें।',
    'steps.emergency.3': 'बहते बाढ़ के पानी में पैदल या वाहन से न जाएँ; बिजली के उपकरण और गिरे तारों से दूर रहें।',
    'steps.emergency.4': 'पहचान और संपत्ति के कागज़ केवल तभी वॉटरप्रूफ बैग में रखें जब सुरक्षित हो। कागज़ों के लिए जोखिम न लें।',
    'steps.emergency.5': 'बाढ़ की घटना की तारीख और समय तथा मिला हुआ आधिकारिक संदर्भ नंबर नोट करें।',
    'steps.recovery.1': 'कमरे के अनुसार नुकसान लिखें; सरल विवरण और स्थान तथा डिवाइस मेटाडेटा हटाई गई फोटो का उपयोग करें।',
    'steps.recovery.2': 'नगरपालिका या जिला कार्यालय से पूछें कि कौन-सा मार्ग लागू है और कौन से दस्तावेज़ चाहिए। यह पृष्ठ पात्रता तय नहीं करता।',
    'steps.recovery.3': 'आधिकारिक माध्यम से नुकसान सूची जमा करें और पावती या संदर्भ नंबर संभालकर रखें।',
    'steps.recovery.4': 'निरीक्षण तारीखों को निजी पड़ाव के रूप में लिखें; कार्यक्रम या परिणाम की पुष्टि आधिकारिक रिकॉर्ड से ही मानें।',
    'steps.recovery.5': 'किसी राशि, समय-सीमा या कानूनी कदम पर भरोसा करने से पहले आधिकारिक लिंक जाँचें और पुरानी या विरोधाभासी जानकारी की समीक्षा करें।',
    'role.resident': 'निवासी / परिवार',
    'role.community_volunteer': 'सामुदायिक स्वयंसेवक',
    'role.municipal_officer': 'नगरपालिका या जिला अधिकारी',
    'role.reviewer': 'समीक्षक / मॉडरेटर',
    'error.generic': 'कुछ सहेजा नहीं जा सका। चिह्नित फ़ील्ड जाँचें।',
    'error.incomplete': 'कुछ आवश्यक विवरण गायब या अमान्य हैं।',
    'error.duplicate': 'मिलती-जुलती रिपोर्ट पहले से है। दोहरी रिपोर्ट दो बार नहीं रखी जाती।',
    'error.sensitive': 'इस वर्कफ़्लो में संवेदनशील पहचान जानकारी की अनुमति नहीं है।',
    'error.unknownJurisdiction': 'यह क्षेत्राधिकार सत्यापित सूची में नहीं है। मार्गदर्शन अज्ञात रहेगा।',
    'error.notFound': 'मांगा गया रिकॉर्ड नहीं मिला।',
    'error.permission': 'इस कार्रवाई के लिए समीक्षक या मॉडरेटर भूमिका चाहिए।',
    'error.moderationRequired': 'सार्वजनिक होने से पहले अवलोकन को स्पष्ट रूप से साझा करना और मॉडरेटर की स्वीकृति लेनी होगी।',
    'error.rawImage': 'मूल छवि डेटा संग्रहीत नहीं होता। केवल सुरक्षित फोटो विवरण भरें।',
    'error.invalidDate': 'YYYY-MM-DD रूप में वास्तविक तारीख दर्ज करें।',
    'error.futureDate': 'तारीख भविष्य की नहीं हो सकती।',
  },
  bn: {
    'app.title': 'শহুরে বন্যা ত্রাণ দাবি ও পরিবারের ক্ষতি নথিভুক্তি',
    'app.disclaimer':
      'এই সরঞ্জামটি আপনার নিজের নথি গুছিয়ে রাখতে সাহায্য করে। এটি সরকারি আবেদন নয়, যোগ্যতা, অর্থ, সময়সীমা বা আইনি ফলাফল নির্ধারণ করে না এবং আপনি যা লেখেন তা কোথাও পাঠানো হয় না।',
    'app.privateNotice': 'আপনি স্পষ্টভাবে ভাগ না করা পর্যন্ত এবং একজন মডারেটর অনুমোদন না দেওয়া পর্যন্ত আপনার রিপোর্ট এই ডিভাইসে ব্যক্তিগত থাকে।',
    'app.unknownNotice': 'এই বিষয়ের জন্য কোনো বর্তমান সরকারি সূত্র নেই। সরকারি সূত্র না বলা পর্যন্ত তথ্য অজানা থাকে।',
    'nav.jurisdiction': 'এখতিয়ার',
    'nav.language': 'ভাষা',
    'nav.lowBandwidth': 'কম ব্যান্ডউইথ মোড',
    'nav.emergency': 'জরুরি পথ',
    'nav.recovery': 'পুনরুদ্ধার দাবির পথ',
    'nav.officialLinks': 'সরকারি ত্রাণ লিঙ্ক',
    'nav.damageInventory': 'পরিবারের ক্ষতির তালিকা',
    'nav.timeline': 'পরিদর্শনের সময়রেখা',
    'nav.community': 'সম্প্রদায়ের পর্যবেক্ষণ',
    'nav.reviewQueue': 'মানব পর্যালোচনা তালিকা',
    'nav.checklists': 'ভূমিকা অনুযায়ী তালিকা',
    'nav.glossary': 'পরিভাষা',
    'action.addDamage': 'ক্ষতির তথ্য যোগ করুন',
    'action.addMilestone': 'ব্যক্তিগত ধাপ যোগ করুন',
    'action.exportChronology': 'সময়রেখা ডাউনলোড করুন',
    'action.reportIssue': 'পর্যালোচনা তালিকায় পাঠান',
    'action.share': 'মডারেশনের জন্য ভাগ করুন',
    'action.submit': 'সংরক্ষণ',
    'action.reset': 'মুছুন',
    'field.category': 'শ্রেণি',
    'field.itemLabel': 'জিনিস বা অংশ',
    'field.severity': 'তীব্রতা',
    'field.observedOn': 'দেখার তারিখ',
    'field.description': 'সহজ বর্ণনা',
    'field.photoCaption': 'ছবির বিবরণ (স্থান বা মানুষ নয়)',
    'field.photoDate': 'ছবির তারিখ (সময় বাদ যাবে)',
    'status.current': 'যাচাইকৃত ও বর্তমান',
    'status.aging': 'যাচাইকৃত, শীঘ্রই আবার দেখুন',
    'status.stale': 'পুরোনো — নির্ভর করার আগে আবার দেখুন',
    'status.expired': 'কার্যকর সময় শেষ হয়েছে',
    'status.upcoming': 'কার্যকর তারিখ ভবিষ্যতে',
    'status.unknown': 'অজানা — বর্তমান সরকারি সূত্র নেই',
    'status.unavailable': 'অনুপলব্ধ — সরকারি সূত্র নেই বা পাওয়া যায়নি',
    'status.conflicting': 'সরকারি তথ্যে বিরোধ — কর্তৃপক্ষকে জিজ্ঞাসা করুন',
    'status.invalid': 'অবৈধ বা অসম্পূর্ণ সূত্র নথি',
    'origin.official': 'সরকারি নথি',
    'origin.community': 'সম্প্রদায়ের পর্যবেক্ষণ',
    'origin.user': 'ব্যক্তিগত ব্যবহারকারীর ধাপ',
    'privacy.photoNote':
      'শুধু নিরাপদ ছবির তথ্য রাখা হয়: বিবরণ, তারিখ (সময় বাদ) ও ফাইল ধরন। স্থান, ডিভাইস, সিরিয়াল নম্বর, মুখ ও মূল ছবির ডেটা কখনও রাখা হয় না।',
    'privacy.noPiiNote':
      'আধার, প্যান, ফোন, ইমেল, ব্যাংক অ্যাকাউন্ট, ওটিপি, পাসওয়ার্ড, পরিচয় নম্বর বা সঠিক বাড়ির নম্বর লিখবেন না।',
    'empty.timeline': 'এখনও কোনো সময়রেখার তথ্য নেই।',
    'empty.inventory': 'এখনও কোনো ক্ষতির তথ্য নেই।',
    'empty.links': 'এই এখতিয়ারের জন্য কোনো সরকারি লিঙ্ক নেই।',
    'empty.reviewQueue': 'পর্যালোচনা তালিকা খালি।',
    'steps.emergency.1': 'নিরাপদ স্থান বা উপরের তলায় যান এবং স্থানীয় কর্তৃপক্ষ ও উদ্ধারকর্মীদের নির্দেশ মানুন।',
    'steps.emergency.2': 'জীবনের তাৎক্ষণিক বিপদ থাকলে 112 বা এই পাতায় দেওয়া স্থানীয় জরুরি নম্বরে কল করুন।',
    'steps.emergency.3': 'চলমান বন্যার পানিতে হেঁটে বা গাড়ি চালিয়ে যাবেন না; বৈদ্যুতিক সরঞ্জাম ও পড়ে থাকা তার থেকে দূরে থাকুন।',
    'steps.emergency.4': 'নিরাপদ হলে তবেই পরিচয় ও সম্পত্তির কাগজ ওয়াটারপ্রুফ ব্যাগে রাখুন। কাগজের জন্য ঝুঁকি নেবেন না।',
    'steps.emergency.5': 'বন্যার তারিখ ও সময় এবং পাওয়া সরকারি রেফারেন্স নম্বর লিখে রাখুন।',
    'steps.recovery.1': 'ঘর ঘরে ক্ষতি লিখুন; সহজ বর্ণনা ও স্থান-ডিভাইস তথ্য বাদ দেওয়া ছবি ব্যবহার করুন।',
    'steps.recovery.2': 'পৌরসভা বা জেলা অফিসকে জিজ্ঞাসা করুন কোন পথ প্রযোজ্য এবং কী কাগজ লাগবে। এই পাতা যোগ্যতা ঠিক করে না।',
    'steps.recovery.3': 'সরকারি মাধ্যমে ক্ষতির তালিকা জমা দিন এবং স্বীকৃতি বা রেফারেন্স নম্বর রাখুন।',
    'steps.recovery.4': 'পরিদর্শনের তারিখ ব্যক্তিগত ধাপ হিসেবে লিখুন; সময়সূচি বা ফলাফল সরকারি নথি দিয়েই নিশ্চিত করুন।',
    'steps.recovery.5': 'কোনো অর্থ, সময়সীমা বা আইনি পদক্ষেপের উপর নির্ভর করার আগে সরকারি লিঙ্ক দেখুন এবং পুরোনো বা বিরোধপূর্ণ তথ্য পর্যালোচনা করুন।',
    'role.resident': 'বাসিন্দা / পরিবার',
    'role.community_volunteer': 'সম্প্রদায় স্বেচ্ছাসেবক',
    'role.municipal_officer': 'পৌরসভা বা জেলা কর্মকর্তা',
    'role.reviewer': 'পর্যালোচক / মডারেটর',
    'error.generic': 'কিছু সংরক্ষণ করা যায়নি। চিহ্নিত ঘরগুলো দেখুন।',
    'error.incomplete': 'কিছু প্রয়োজনীয় তথ্য নেই বা ভুল।',
    'error.duplicate': 'একই ধরনের রিপোর্ট আগে থেকেই আছে। একই রিপোর্ট দুবার রাখা হয় না।',
    'error.sensitive': 'এই ওয়ার্কফ্লোতে সংবেদনশীল পরিচয় তথ্য দেওয়া যাবে না।',
    'error.unknownJurisdiction': 'এই এখতিয়ার যাচাইকৃত তালিকায় নেই। নির্দেশনা অজানা থাকবে।',
    'error.notFound': 'অনুরোধ করা নথি পাওয়া যায়নি।',
    'error.permission': 'এই কাজের জন্য পর্যালোচক বা মডারেটর ভূমিকা দরকার।',
    'error.moderationRequired': 'প্রকাশ্যে যাওয়ার আগে পর্যবেক্ষণ স্পষ্টভাবে ভাগ করতে হবে এবং মডারেটরের অনুমোদন লাগবে।',
    'error.rawImage': 'মূল ছবির ডেটা রাখা হয় না। শুধু নিরাপদ ছবির তথ্য দিন।',
    'error.invalidDate': 'YYYY-MM-DD আকারে সত্যিকারের তারিখ দিন।',
    'error.futureDate': 'তারিখ ভবিষ্যতের হতে পারে না।',
  },
  ta: {
    'app.title': 'நகர வெள்ள நிவாரண உரிமைகோரல் மற்றும் வீட்டு சேத ஆவணப்படுத்தல்',
    'app.disclaimer':
      'இந்தக் கருவி உங்கள் சொந்த ஆவணங்களை ஒழுங்குபடுத்த உதவுகிறது. இது அரசு விண்ணப்பம் அல்ல; தகுதி, தொகை, காலக்கெடு அல்லது சட்ட முடிவுகளைத் தீர்மானிக்காது; நீங்கள் உள்ளிடுவது எங்கும் அனுப்பப்படாது.',
    'app.privateNotice': 'நீங்கள் வெளிப்படையாகப் பகிர்ந்து ஒரு மதிப்பீட்டாளர் அனுமதிக்கும் வரை உங்கள் அறிக்கைகள் இந்தச் சாதனத்தில் தனிப்பட்டதாகவே இருக்கும்.',
    'app.unknownNotice': 'இந்த விவரத்திற்கு தற்போதைய அதிகாரப்பூர்வ ஆதாரம் இல்லை. அதிகாரப்பூர்வ ஆதாரம் கூறும் வரை தகவல் தெரியாததாகவே இருக்கும்.',
    'nav.jurisdiction': 'அதிகார வரம்பு',
    'nav.language': 'மொழி',
    'nav.lowBandwidth': 'குறைந்த அலைவரிசை பயன்முறை',
    'nav.emergency': 'அவசர பாதை',
    'nav.recovery': 'மீட்பு உரிமைகோரல் பாதை',
    'nav.officialLinks': 'அதிகாரப்பூர்வ நிவாரண இணைப்புகள்',
    'nav.damageInventory': 'வீட்டு சேதப் பட்டியல்',
    'nav.timeline': 'ஆய்வு காலவரிசை',
    'nav.community': 'சமூக கவனிப்புகள்',
    'nav.reviewQueue': 'மனித மதிப்பாய்வு வரிசை',
    'nav.checklists': 'பங்கு சரிபார்ப்புப் பட்டியல்கள்',
    'nav.glossary': 'சொற்களஞ்சியம்',
    'action.addDamage': 'சேதப் பதிவு சேர்',
    'action.addMilestone': 'தனிப்பட்ட படி சேர்',
    'action.exportChronology': 'காலவரிசையைப் பதிவிறக்கு',
    'action.reportIssue': 'மதிப்பாய்வு வரிசைக்கு அனுப்பு',
    'action.share': 'மதிப்பாய்வுக்குப் பகிர்',
    'action.submit': 'சேமி',
    'action.reset': 'அழி',
    'field.category': 'வகை',
    'field.itemLabel': 'பொருள் அல்லது பகுதி',
    'field.severity': 'தீவிரம்',
    'field.observedOn': 'கண்டறிந்த தேதி',
    'field.description': 'எளிய விளக்கம்',
    'field.photoCaption': 'புகைப்பட விளக்கம் (இடம் அல்லது நபர் வேண்டாம்)',
    'field.photoDate': 'புகைப்பட தேதி (நேரம் நீக்கப்படும்)',
    'status.current': 'சரிபார்க்கப்பட்டது மற்றும் நடப்பில் உள்ளது',
    'status.aging': 'சரிபார்க்கப்பட்டது, விரைவில் மீண்டும் பார்',
    'status.stale': 'பழையது — நம்புவதற்கு முன் மீண்டும் பார்',
    'status.expired': 'செல்லுபடியாகும் காலம் முடிந்தது',
    'status.upcoming': 'செல்லுபடியாகும் தேதி எதிர்காலத்தில் உள்ளது',
    'status.unknown': 'தெரியவில்லை — தற்போதைய அதிகாரப்பூர்வ ஆதாரம் இல்லை',
    'status.unavailable': 'கிடைக்கவில்லை — அதிகாரப்பூர்வ ஆதாரம் இல்லை அல்லது அணுக முடியவில்லை',
    'status.conflicting': 'அதிகாரப்பூர்வ தகவலில் முரண்பாடு — அதிகாரியிடம் கேள்',
    'status.invalid': 'தவறான அல்லது முழுமையற்ற ஆதாரப் பதிவு',
    'origin.official': 'அதிகாரப்பூர்வ பதிவு',
    'origin.community': 'சமூகப் பகிர்வு கவனிப்பு',
    'origin.user': 'தனிப்பட்ட பயனர் படி',
    'privacy.photoNote':
      'பாதுகாப்பான புகைப்பட விவரங்கள் மட்டுமே சேமிக்கப்படும்: விளக்கம், தேதி (நேரம் நீக்கப்பட்டது) மற்றும் கோப்பு வகை. இடம், சாதனம், தொடர் எண், முகங்கள் மற்றும் மூலப் படத் தரவு ஒருபோதும் சேமிக்கப்படாது.',
    'privacy.noPiiNote':
      'ஆதார், பான், தொலைபேசி, மின்னஞ்சல், வங்கிக் கணக்கு, OTP, கடவுச்சொல், அடையாள எண் அல்லது சரியான வீட்டு எண்ணை உள்ளிட வேண்டாம்.',
    'empty.timeline': 'இன்னும் காலவரிசைப் பதிவுகள் இல்லை.',
    'empty.inventory': 'இன்னும் சேதப் பதிவுகள் இல்லை.',
    'empty.links': 'இந்த அதிகார வரம்பிற்கு அதிகாரப்பூர்வ இணைப்புகள் இல்லை.',
    'empty.reviewQueue': 'மதிப்பாய்வு வரிசை காலியாக உள்ளது.',
    'steps.emergency.1': 'பாதுகாப்பான இடம் அல்லது மேல் தளத்திற்குச் சென்று உள்ளூர் அதிகாரிகள் மற்றும் மீட்புப் பணியாளர்களின் அறிவுரைகளைப் பின்பற்றுங்கள்.',
    'steps.emergency.2': 'உயிருக்கு உடனடி ஆபத்து இருந்தால் 112 அல்லது இந்தப் பக்கத்தில் உள்ள உள்ளூர் அவசர எண்ணை அழையுங்கள்.',
    'steps.emergency.3': 'நகரும் வெள்ள நீரில் நடக்கவோ வாகனம் ஓட்டவோ வேண்டாம்; மின் சாதனங்கள் மற்றும் விழுந்த கம்பிகளிலிருந்து விலகி இருங்கள்.',
    'steps.emergency.4': 'பாதுகாப்பாக இருந்தால் மட்டுமே அடையாள மற்றும் சொத்து ஆவணங்களை நீர்ப்புகா பையில் வையுங்கள். ஆவணங்களுக்காக ஆபத்தை ஏற்க வேண்டாம்.',
    'steps.emergency.5': 'வெள்ள நிகழ்வின் தேதி, நேரம் மற்றும் கிடைத்த அதிகாரப்பூர்வ குறிப்பு எண்ணைப் பதிவு செய்யுங்கள்.',
    'steps.recovery.1': 'அறை வாரியாக சேதத்தைப் பதிவு செய்யுங்கள்; எளிய விளக்கம் மற்றும் இடம்-சாதன விவரங்கள் நீக்கப்பட்ட புகைப்படங்களைப் பயன்படுத்துங்கள்.',
    'steps.recovery.2': 'எந்த மீட்பு பாதை பொருந்தும், என்ன ஆவணங்கள் வேண்டும் என நகராட்சி அல்லது மாவட்ட அலுவலகத்தில் கேளுங்கள். இந்தப் பக்கம் தகுதியைத் தீர்மானிக்காது.',
    'steps.recovery.3': 'அதிகாரப்பூர்வ வழியில் சேதப் பட்டியலைச் சமர்ப்பித்து ஒப்புகை அல்லது குறிப்பு எண்ணை வைத்திருங்கள்.',
    'steps.recovery.4': 'ஆய்வு தேதிகளை தனிப்பட்ட படிகளாகப் பதிவு செய்யுங்கள்; திட்டமிடல் அல்லது முடிவை அதிகாரப்பூர்வ பதிவு மூலம் மட்டுமே உறுதிப்படுத்துங்கள்.',
    'steps.recovery.5': 'எந்தத் தொகை, காலக்கெடு அல்லது சட்ட நடவடிக்கையையும் நம்புவதற்கு முன் அதிகாரப்பூர்வ இணைப்புகளைச் சரிபார்த்து பழைய அல்லது முரண்பாடான தகவலை மதிப்பாய்வு செய்யுங்கள்.',
    'role.resident': 'குடியிருப்பாளர் / குடும்பம்',
    'role.community_volunteer': 'சமூகத் தொண்டர்',
    'role.municipal_officer': 'நகராட்சி அல்லது மாவட்ட அதிகாரி',
    'role.reviewer': 'மதிப்பாய்வாளர் / மதிப்பீட்டாளர்',
    'error.generic': 'ஏதோ சேமிக்க முடியவில்லை. குறிக்கப்பட்ட புலங்களைச் சரிபார்க்கவும்.',
    'error.incomplete': 'சில அவசியமான விவரங்கள் இல்லை அல்லது தவறானவை.',
    'error.duplicate': 'இதே போன்ற அறிக்கை ஏற்கனவே உள்ளது. ஒரே அறிக்கை இருமுறை சேமிக்கப்படாது.',
    'error.sensitive': 'இந்தப் பணியில் முக்கிய அடையாளத் தகவல்களை உள்ளிடக்கூடாது.',
    'error.unknownJurisdiction': 'இந்த அதிகார வரம்பு சரிபார்க்கப்பட்ட பட்டியலில் இல்லை. வழிகாட்டல் தெரியாததாகவே இருக்கும்.',
    'error.notFound': 'கேட்ட பதிவு கிடைக்கவில்லை.',
    'error.permission': 'இந்தச் செயலுக்கு மதிப்பாய்வாளர் அல்லது மதிப்பீட்டாளர் பங்கு தேவை.',
    'error.moderationRequired': 'பொதுவில் வெளியிடும் முன் கவனிப்பை வெளிப்படையாகப் பகிர்ந்து மதிப்பீட்டாளர் அனுமதி பெற வேண்டும்.',
    'error.rawImage': 'மூலப் படத் தரவு சேமிக்கப்படாது. பாதுகாப்பான புகைப்பட விவரங்களை மட்டும் உள்ளிடவும்.',
    'error.invalidDate': 'YYYY-MM-DD வடிவில் உண்மையான தேதியை உள்ளிடவும்.',
    'error.futureDate': 'தேதி எதிர்காலத்தில் இருக்கக்கூடாது.',
  },
});

export const TRANSLATION_KEYS = Object.freeze(Object.keys(MESSAGES.en));

/* ------------------------------------------------------------------------- */
/* Plain-language steps, glossary and role checklists                         */
/* ------------------------------------------------------------------------- */

export const PLAIN_LANGUAGE_STEPS = Object.freeze({
  emergency: Object.freeze([
    'steps.emergency.1',
    'steps.emergency.2',
    'steps.emergency.3',
    'steps.emergency.4',
    'steps.emergency.5',
  ]),
  recovery: Object.freeze([
    'steps.recovery.1',
    'steps.recovery.2',
    'steps.recovery.3',
    'steps.recovery.4',
    'steps.recovery.5',
  ]),
});

export const GLOSSARY = Object.freeze([
  {
    id: 'emergency_route',
    term: 'Emergency route',
    meaning:
      'A route for immediate safety needs during a flood, such as emergency helplines, evacuation or medical help. It is separate from a recovery claim.',
  },
  {
    id: 'recovery_route',
    term: 'Recovery claim route',
    meaning:
      'The steps for reporting household damage and asking about relief after floodwater recedes. It does not promise any amount or eligibility.',
  },
  {
    id: 'household_damage_inventory',
    term: 'Household damage inventory',
    meaning: 'A room-by-room list of damage you record privately for your own use and for an inspection.',
  },
  {
    id: 'inspection_timeline',
    term: 'Inspection timeline',
    meaning: 'A dated list of official records and your own private milestones about a damage inspection.',
  },
  {
    id: 'official_record',
    term: 'Official record',
    meaning:
      'Information from a named government authority with a source URL and publication, effective and verification dates.',
  },
  {
    id: 'community_observation',
    term: 'Community observation',
    meaning:
      'A report submitted by a resident or volunteer. It is not an official record and stays private until explicitly shared and moderated.',
  },
  {
    id: 'effective_period',
    term: 'Effective period',
    meaning: 'The dates when a rule, notice or link is stated to apply.',
  },
  {
    id: 'verified_at',
    term: 'Verification date',
    meaning: 'The date someone last checked the source against the official page.',
  },
  {
    id: 'photo_metadata',
    term: 'Photo metadata',
    meaning:
      'Hidden details stored inside a photo such as GPS location, device model, serial number and exact capture time. This workflow removes them.',
  },
  {
    id: 'human_review_queue',
    term: 'Human review queue',
    meaning: 'A list of corrections, conflicts and outdated entries for a person to check before anything changes.',
  },
  {
    id: 'authoritative_source',
    term: 'Authoritative source',
    meaning:
      'A current official source that expressly states a fact. Without one, eligibility, deadlines, amounts and legal outcomes stay unknown.',
  },
]);

export const ROLE_CHECKLISTS = Object.freeze({
  resident: Object.freeze({
    id: 'resident',
    titleKey: 'role.resident',
    items: Object.freeze([
      {
        id: 'resident-safety-first',
        label: 'Follow emergency instructions first; do not delay safety to collect documents.',
      },
      {
        id: 'resident-record-damage',
        label: 'Record each damaged room or item with date, description and a photo whose location metadata is removed.',
      },
      {
        id: 'resident-keep-refs',
        label: 'Keep acknowledgement or reference numbers from any office you contact.',
      },
      {
        id: 'resident-check-sources',
        label: 'Check whether each official link is current, stale or conflicting before relying on it.',
      },
    ]),
  }),
  community_volunteer: Object.freeze({
    id: 'community_volunteer',
    titleKey: 'role.community_volunteer',
    items: Object.freeze([
      {
        id: 'volunteer-observe-only',
        label: 'Share only what you personally observed and mark it as a community observation, not an official record.',
      },
      {
        id: 'volunteer-no-pii',
        label: 'Do not enter names, phone numbers, identity numbers or exact house addresses.',
      },
      {
        id: 'volunteer-private-first',
        label: 'Use the private note option first; share only with explicit consent and after moderation.',
      },
      {
        id: 'volunteer-review-queue',
        label: 'Send corrections or outdated notices to the human review queue.',
      },
    ]),
  }),
  municipal_officer: Object.freeze({
    id: 'municipal_officer',
    titleKey: 'role.municipal_officer',
    items: Object.freeze([
      {
        id: 'officer-confirm-scope',
        label: 'Confirm the jurisdiction, authority, service category and effective period of each notice.',
      },
      {
        id: 'officer-separate-origin',
        label: 'Keep official records separate from community submissions and cite the official source URL.',
      },
      {
        id: 'officer-no-inference',
        label: 'Do not announce eligibility, amounts, deadlines or legal outcomes without a current authoritative source.',
      },
      {
        id: 'officer-official-dates',
        label: 'Record inspection dates only from official records, not from assumptions.',
      },
    ]),
  }),
  reviewer: Object.freeze({
    id: 'reviewer',
    titleKey: 'role.reviewer',
    items: Object.freeze([
      {
        id: 'reviewer-dedupe',
        label: 'Check duplicate reports before opening a new review item.',
      },
      {
        id: 'reviewer-reason',
        label: 'Record a reason and audit note for every correction, conflict or outdated entry.',
      },
      {
        id: 'reviewer-dates',
        label: 'Verify the official source publication, effective and verification dates.',
      },
      {
        id: 'reviewer-privacy',
        label: 'Keep private user reports hidden unless explicit sharing and moderation are recorded.',
      },
    ]),
  }),
});

/* ------------------------------------------------------------------------- */
/* Jurisdictions: authority, geography, service categories, effective period  */
/* ------------------------------------------------------------------------- */

const OPEN_PERIOD = Object.freeze({
  publishedAt: '2026-01-01T00:00:00.000Z',
  effectiveFrom: '2026-01-01T00:00:00.000Z',
  effectiveTo: null,
  verifiedAt: '2026-12-19T00:00:00.000Z',
});

export const JURISDICTIONS = Object.freeze([
  {
    id: 'IN',
    name: 'India (national guidance)',
    aliases: ['India', 'Central', 'National'],
    level: 'national',
    geography: {
      country: 'India',
      states: 'All States and Union Territories',
      cities: [],
    },
    authority: {
      name: 'National Disaster Management Authority (NDMA) and Ministry of Home Affairs',
      type: 'government',
      level: 'national',
    },
    serviceCategories: Object.freeze(SERVICE_CATEGORIES),
    effectivePeriod: OPEN_PERIOD,
    officialLinkIds: Object.freeze([
      'link-ndma',
      'link-mha-dm',
      'link-ndrf',
      'link-imd',
      'link-india-disaster',
      'link-pgportal',
    ]),
    recoveryRouteIds: Object.freeze(['rec-mha-sdrf-guidance', 'rec-ndma-guidelines', 'rec-pgportal-grievance']),
    emergencyRouteIds: Object.freeze(['em-112-immediate-danger', 'em-1070-control-room', 'em-ndma-flood-dos', 'em-imd-weather']),
  },
  {
    id: 'DL',
    name: 'Delhi',
    aliases: ['New Delhi', 'NCT of Delhi', 'Delhi NCR'],
    level: 'state_ut_city',
    geography: {
      country: 'India',
      state: 'Delhi',
      district: 'Delhi',
      cities: ['New Delhi', 'Delhi'],
    },
    authority: {
      name: 'Delhi Disaster Management Authority (DDMA)',
      type: 'government',
      level: 'state_ut',
    },
    serviceCategories: Object.freeze(SERVICE_CATEGORIES),
    effectivePeriod: OPEN_PERIOD,
    officialLinkIds: Object.freeze(['link-delhi-ddma', 'link-delhi-revenue', 'link-ndma', 'link-mha-dm', 'link-112']),
    recoveryRouteIds: Object.freeze(['rec-delhi-ddma-damage', 'rec-mha-sdrf-guidance']),
    emergencyRouteIds: Object.freeze(['em-112-immediate-danger', 'em-delhi-ddma', 'em-1070-control-room']),
  },
  {
    id: 'MH-MUM',
    name: 'Mumbai',
    aliases: ['Brihanmumbai', 'Mumbai City', 'BMC'],
    level: 'urban_local',
    geography: {
      country: 'India',
      state: 'Maharashtra',
      district: 'Mumbai City',
      cities: ['Mumbai'],
    },
    authority: {
      name: 'Brihanmumbai Municipal Corporation (BMC) Disaster Management Cell',
      type: 'government',
      level: 'urban_local',
    },
    serviceCategories: Object.freeze(SERVICE_CATEGORIES),
    effectivePeriod: OPEN_PERIOD,
    officialLinkIds: Object.freeze(['link-mumbai-bmc', 'link-ndma', 'link-mha-dm', 'link-112']),
    recoveryRouteIds: Object.freeze(['rec-mumbai-bmc-ward', 'rec-mha-sdrf-guidance']),
    emergencyRouteIds: Object.freeze(['em-112-immediate-danger', 'em-mumbai-bmc', 'em-1070-control-room']),
  },
  {
    id: 'TN-CHN',
    name: 'Chennai',
    aliases: ['Madras', 'Greater Chennai', 'GCC'],
    level: 'urban_local',
    geography: {
      country: 'India',
      state: 'Tamil Nadu',
      district: 'Chennai',
      cities: ['Chennai'],
    },
    authority: {
      name: 'Greater Chennai Corporation (GCC) and Chennai District Administration',
      type: 'government',
      level: 'urban_local',
    },
    serviceCategories: Object.freeze(SERVICE_CATEGORIES),
    effectivePeriod: OPEN_PERIOD,
    officialLinkIds: Object.freeze(['link-chennai-gcc', 'link-tn-revenue', 'link-ndma', 'link-mha-dm', 'link-112']),
    recoveryRouteIds: Object.freeze(['rec-chennai-gcc-damage', 'rec-mha-sdrf-guidance']),
    emergencyRouteIds: Object.freeze(['em-112-immediate-danger', 'em-chennai-gcc', 'em-1070-control-room']),
  },
  {
    id: 'KA-BLR',
    name: 'Bengaluru',
    aliases: ['Bangalore', 'Bruhat Bengaluru', 'BBMP'],
    level: 'urban_local',
    geography: {
      country: 'India',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      cities: ['Bengaluru', 'Bangalore'],
    },
    authority: {
      name: 'Bruhat Bengaluru Mahanagara Palike (BBMP) and Bengaluru Urban District Administration',
      type: 'government',
      level: 'urban_local',
    },
    serviceCategories: Object.freeze(SERVICE_CATEGORIES),
    effectivePeriod: OPEN_PERIOD,
    officialLinkIds: Object.freeze(['link-bengaluru-bbmp', 'link-ndma', 'link-mha-dm', 'link-112']),
    recoveryRouteIds: Object.freeze(['rec-bengaluru-bbmp-ward', 'rec-mha-sdrf-guidance']),
    emergencyRouteIds: Object.freeze(['em-112-immediate-danger', 'em-bengaluru-bbmp', 'em-1070-control-room']),
  },
  {
    id: 'UP-LKO',
    name: 'Lucknow',
    aliases: ['Lucknow Nagar Nigam', 'LMC'],
    level: 'urban_local',
    geography: {
      country: 'India',
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      cities: ['Lucknow'],
    },
    authority: {
      name: 'Lucknow Municipal Corporation and Relief Commissioner, Uttar Pradesh',
      type: 'government',
      level: 'urban_local',
    },
    serviceCategories: Object.freeze(SERVICE_CATEGORIES),
    effectivePeriod: OPEN_PERIOD,
    officialLinkIds: Object.freeze(['link-up-relief', 'link-ndma', 'link-mha-dm', 'link-112']),
    recoveryRouteIds: Object.freeze(['rec-up-relief-damage', 'rec-mha-sdrf-guidance']),
    emergencyRouteIds: Object.freeze(['em-112-immediate-danger', 'em-up-relief', 'em-1070-control-room']),
  },
  {
    id: 'PY',
    name: 'Puducherry',
    aliases: ['Pondicherry'],
    level: 'union_territory',
    geography: {
      country: 'India',
      state: 'Puducherry',
      district: 'Puducherry',
      cities: ['Puducherry', 'Pondicherry'],
    },
    authority: {
      name: 'Government of Puducherry Revenue and Disaster Management Department',
      type: 'government',
      level: 'union_territory',
    },
    serviceCategories: Object.freeze(SERVICE_CATEGORIES),
    effectivePeriod: OPEN_PERIOD,
    officialLinkIds: Object.freeze(['link-puducherry-gov', 'link-puducherry-sdrf-norms-2022-26', 'link-ndma', 'link-mha-dm']),
    recoveryRouteIds: Object.freeze(['rec-puducherry-revenue', 'rec-puducherry-sdrf-norms']),
    emergencyRouteIds: Object.freeze(['em-112-immediate-danger', 'em-1070-control-room']),
  },
]);

/* ------------------------------------------------------------------------- */
/* Emergency and recovery routes (explicitly separate)                        */
/* ------------------------------------------------------------------------- */

function routeSource(id, title, url, publisher, publicationDate, effectiveFrom, verifiedAt, effectiveTo = null) {
  return Object.freeze({
    id,
    title,
    url,
    publisher,
    publicationDate,
    effectiveFrom,
    effectiveTo,
    verifiedAt,
  });
}

const ROUTE_PERIOD = Object.freeze({
  publishedAt: '2026-01-01T00:00:00.000Z',
  effectiveFrom: '2026-01-01T00:00:00.000Z',
  effectiveTo: null,
  verifiedAt: '2026-12-19T00:00:00.000Z',
});

export const EMERGENCY_ROUTES = Object.freeze([
  {
    id: 'em-112-immediate-danger',
    routeType: ROUTE_TYPES.EMERGENCY,
    title: 'Immediate danger to life: call 112',
    summary: 'Single emergency number for police, fire and ambulance services in India.',
    serviceCategory: 'Emergency Response',
    jurisdictionIds: Object.freeze(['IN']),
    authority: {
      name: 'Emergency Response Support System (ERSS) / NDMA',
      type: 'government',
      level: 'national',
    },
    geography: { country: 'India', scope: 'All States and Union Territories' },
    effectivePeriod: ROUTE_PERIOD,
    source: routeSource(
      'src-ndma-112',
      'National Disaster Management Authority — emergency contacts and preparedness',
      'https://ndma.gov.in/',
      'National Disaster Management Authority, Government of India',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
    contact: { type: 'phone', value: '112' },
    plainLanguageStepKeys: PLAIN_LANGUAGE_STEPS.emergency,
    glossaryTerms: Object.freeze(['emergency_route', 'official_record']),
    isOfficial: true,
    origin: ORIGIN.OFFICIAL,
    statedFields: Object.freeze({}),
  },
  {
    id: 'em-1070-control-room',
    routeType: ROUTE_TYPES.EMERGENCY,
    title: 'NDMA disaster control room (1070)',
    summary: 'National disaster management control room listed for flood and extreme weather coordination.',
    serviceCategory: 'Emergency Response',
    jurisdictionIds: Object.freeze(['IN']),
    authority: {
      name: 'National Disaster Management Authority (NDMA)',
      type: 'government',
      level: 'national',
    },
    geography: { country: 'India', scope: 'All States and Union Territories' },
    effectivePeriod: ROUTE_PERIOD,
    source: routeSource(
      'src-ndma-control',
      'National Disaster Management Authority — control room and disaster information',
      'https://ndma.gov.in/',
      'National Disaster Management Authority, Government of India',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
    contact: { type: 'phone', value: '1070' },
    plainLanguageStepKeys: PLAIN_LANGUAGE_STEPS.emergency,
    glossaryTerms: Object.freeze(['emergency_route', 'official_record']),
    isOfficial: true,
    origin: ORIGIN.OFFICIAL,
    statedFields: Object.freeze({}),
  },
  {
    id: 'em-ndma-flood-dos',
    routeType: ROUTE_TYPES.EMERGENCY,
    title: 'NDMA floods: do’s and don’ts',
    summary: 'Official flood safety guidance: move to higher ground and avoid floodwater and electrical hazards.',
    serviceCategory: 'Medical and Safety',
    jurisdictionIds: Object.freeze(['IN']),
    authority: {
      name: 'National Disaster Management Authority (NDMA)',
      type: 'government',
      level: 'national',
    },
    geography: { country: 'India', scope: 'All States and Union Territories' },
    effectivePeriod: ROUTE_PERIOD,
    source: routeSource(
      'src-ndma-floods',
      'NDMA — Floods, do’s and don’ts',
      'https://ndma.gov.in/hi/node/143',
      'National Disaster Management Authority, Government of India',
      '2025-12-13',
      '2025-12-13',
      '2026-12-19'
    ),
    contact: null,
    plainLanguageStepKeys: PLAIN_LANGUAGE_STEPS.emergency,
    glossaryTerms: Object.freeze(['emergency_route']),
    isOfficial: true,
    origin: ORIGIN.OFFICIAL,
    statedFields: Object.freeze({}),
  },
  {
    id: 'em-imd-weather',
    routeType: ROUTE_TYPES.EMERGENCY,
    title: 'Check IMD weather warnings',
    summary: 'Follow India Meteorological Department warnings for heavy rain and flood risk in your area.',
    serviceCategory: 'Relief Information',
    jurisdictionIds: Object.freeze(['IN']),
    authority: {
      name: 'India Meteorological Department (IMD)',
      type: 'government',
      level: 'national',
    },
    geography: { country: 'India', scope: 'All States and Union Territories' },
    effectivePeriod: ROUTE_PERIOD,
    source: routeSource(
      'src-imd',
      'India Meteorological Department — weather warnings and forecasts',
      'https://mausam.imd.gov.in/',
      'India Meteorological Department, Ministry of Earth Sciences',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
    contact: null,
    plainLanguageStepKeys: PLAIN_LANGUAGE_STEPS.emergency,
    glossaryTerms: Object.freeze(['emergency_route', 'official_record']),
    isOfficial: true,
    origin: ORIGIN.OFFICIAL,
    statedFields: Object.freeze({}),
  },
  {
    id: 'em-delhi-ddma',
    routeType: ROUTE_TYPES.EMERGENCY,
    title: 'Delhi DDMA emergency coordination',
    summary: 'Delhi Disaster Management Authority updates and district emergency coordination.',
    serviceCategory: 'Emergency Response',
    jurisdictionIds: Object.freeze(['DL']),
    authority: {
      name: 'Delhi Disaster Management Authority (DDMA)',
      type: 'government',
      level: 'state_ut',
    },
    geography: { country: 'India', state: 'Delhi', district: 'Delhi', cities: ['New Delhi', 'Delhi'] },
    effectivePeriod: ROUTE_PERIOD,
    source: routeSource(
      'src-ddma',
      'Delhi Disaster Management Authority',
      'https://ddma.delhi.gov.in/',
      'Government of NCT of Delhi',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
    contact: null,
    plainLanguageStepKeys: PLAIN_LANGUAGE_STEPS.emergency,
    glossaryTerms: Object.freeze(['emergency_route', 'official_record']),
    isOfficial: true,
    origin: ORIGIN.OFFICIAL,
    statedFields: Object.freeze({}),
  },
  {
    id: 'em-mumbai-bmc',
    routeType: ROUTE_TYPES.EMERGENCY,
    title: 'Mumbai BMC disaster management updates',
    summary: 'Brihanmumbai Municipal Corporation disaster management cell updates and ward control room information.',
    serviceCategory: 'Emergency Response',
    jurisdictionIds: Object.freeze(['MH-MUM']),
    authority: {
      name: 'Brihanmumbai Municipal Corporation (BMC) Disaster Management Cell',
      type: 'government',
      level: 'urban_local',
    },
    geography: { country: 'India', state: 'Maharashtra', district: 'Mumbai City', cities: ['Mumbai'] },
    effectivePeriod: ROUTE_PERIOD,
    source: routeSource(
      'src-bmc',
      'Brihanmumbai Municipal Corporation',
      'https://www.mcgm.gov.in/',
      'Brihanmumbai Municipal Corporation',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
    contact: null,
    plainLanguageStepKeys: PLAIN_LANGUAGE_STEPS.emergency,
    glossaryTerms: Object.freeze(['emergency_route', 'official_record']),
    isOfficial: true,
    origin: ORIGIN.OFFICIAL,
    statedFields: Object.freeze({}),
  },
  {
    id: 'em-chennai-gcc',
    routeType: ROUTE_TYPES.EMERGENCY,
    title: 'Chennai Corporation emergency updates',
    summary: 'Greater Chennai Corporation flood response updates and ward-level helpline information.',
    serviceCategory: 'Emergency Response',
    jurisdictionIds: Object.freeze(['TN-CHN']),
    authority: {
      name: 'Greater Chennai Corporation (GCC)',
      type: 'government',
      level: 'urban_local',
    },
    geography: { country: 'India', state: 'Tamil Nadu', district: 'Chennai', cities: ['Chennai'] },
    effectivePeriod: ROUTE_PERIOD,
    source: routeSource(
      'src-gcc',
      'Greater Chennai Corporation',
      'https://chennaicorporation.gov.in/',
      'Greater Chennai Corporation',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
    contact: null,
    plainLanguageStepKeys: PLAIN_LANGUAGE_STEPS.emergency,
    glossaryTerms: Object.freeze(['emergency_route', 'official_record']),
    isOfficial: true,
    origin: ORIGIN.OFFICIAL,
    statedFields: Object.freeze({}),
  },
  {
    id: 'em-bengaluru-bbmp',
    routeType: ROUTE_TYPES.EMERGENCY,
    title: 'Bengaluru BBMP emergency updates',
    summary: 'Bruhat Bengaluru Mahanagara Palike flood response and ward control room information.',
    serviceCategory: 'Emergency Response',
    jurisdictionIds: Object.freeze(['KA-BLR']),
    authority: {
      name: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
      type: 'government',
      level: 'urban_local',
    },
    geography: { country: 'India', state: 'Karnataka', district: 'Bengaluru Urban', cities: ['Bengaluru', 'Bangalore'] },
    effectivePeriod: ROUTE_PERIOD,
    source: routeSource(
      'src-bbmp',
      'Bruhat Bengaluru Mahanagara Palike',
      'https://bbmp.gov.in/',
      'Bruhat Bengaluru Mahanagara Palike',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
    contact: null,
    plainLanguageStepKeys: PLAIN_LANGUAGE_STEPS.emergency,
    glossaryTerms: Object.freeze(['emergency_route', 'official_record']),
    isOfficial: true,
    origin: ORIGIN.OFFICIAL,
    statedFields: Object.freeze({}),
  },
  {
    id: 'em-up-relief',
    routeType: ROUTE_TYPES.EMERGENCY,
    title: 'Uttar Pradesh Relief Commissioner updates',
    summary: 'State relief commissioner flood information and district emergency contact directory.',
    serviceCategory: 'Emergency Response',
    jurisdictionIds: Object.freeze(['UP-LKO']),
    authority: {
      name: 'Relief Commissioner, Government of Uttar Pradesh',
      type: 'government',
      level: 'state',
    },
    geography: { country: 'India', state: 'Uttar Pradesh', district: 'Lucknow', cities: ['Lucknow'] },
    effectivePeriod: ROUTE_PERIOD,
    source: routeSource(
      'src-up-relief',
      'Relief Commissioner, Uttar Pradesh',
      'https://rahat.up.gov.in/',
      'Revenue Department, Government of Uttar Pradesh',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
    contact: null,
    plainLanguageStepKeys: PLAIN_LANGUAGE_STEPS.emergency,
    glossaryTerms: Object.freeze(['emergency_route', 'official_record']),
    isOfficial: true,
    origin: ORIGIN.OFFICIAL,
    statedFields: Object.freeze({}),
  },
]);

function recoveryRoute({
  id,
  title,
  summary,
  serviceCategory,
  jurisdictionIds,
  authority,
  geography,
  source,
  period = ROUTE_PERIOD,
  stepKeys = PLAIN_LANGUAGE_STEPS.recovery,
}) {
  return {
    id,
    routeType: ROUTE_TYPES.RECOVERY,
    title,
    summary,
    serviceCategory,
    jurisdictionIds: Object.freeze(jurisdictionIds),
    authority,
    geography,
    effectivePeriod: period,
    source,
    contact: null,
    plainLanguageStepKeys: stepKeys,
    glossaryTerms: Object.freeze(['recovery_route', 'official_record', 'household_damage_inventory']),
    isOfficial: true,
    origin: ORIGIN.OFFICIAL,
    // No amount, eligibility, deadline or legal outcome is asserted by these routes.
    statedFields: Object.freeze({}),
  };
}

export const RECOVERY_ROUTES = Object.freeze([
  recoveryRoute({
    id: 'rec-mha-sdrf-guidance',
    title: 'Ask the district administration about the current relief process',
    summary:
      'Central guidance lists the Ministry of Home Affairs disaster management division. Local eligibility, documents, amounts and deadlines must come from the current official order.',
    serviceCategory: 'Recovery Claim',
    jurisdictionIds: ['IN'],
    authority: {
      name: 'Ministry of Home Affairs — Disaster Management Division',
      type: 'government',
      level: 'national',
    },
    geography: { country: 'India', scope: 'All States and Union Territories' },
    source: routeSource(
      'src-mha-dm',
      'Ministry of Home Affairs — Disaster Management Division',
      'https://www.mha.gov.in/en/divisionofmha/disaster-management-division',
      'Ministry of Home Affairs, Government of India',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
  }),
  recoveryRoute({
    id: 'rec-ndma-guidelines',
    title: 'Read NDMA disaster management guidance and local plans',
    summary:
      'NDMA publishes national guidance and links to State and district plans. It is general information, not a decision on your claim.',
    serviceCategory: 'Relief Information',
    jurisdictionIds: ['IN'],
    authority: {
      name: 'National Disaster Management Authority (NDMA)',
      type: 'government',
      level: 'national',
    },
    geography: { country: 'India', scope: 'All States and Union Territories' },
    source: routeSource(
      'src-ndma',
      'National Disaster Management Authority',
      'https://ndma.gov.in/',
      'National Disaster Management Authority, Government of India',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
  }),
  recoveryRoute({
    id: 'rec-pgportal-grievance',
    title: 'Ask about delays through the official grievance portal',
    summary:
      'CPGRAMS is the Government of India grievance portal. Use it for service-delay complaints; it does not decide eligibility or amount.',
    serviceCategory: 'Inspection Follow-up',
    jurisdictionIds: ['IN'],
    authority: {
      name: 'Department of Administrative Reforms and Public Grievances (CPGRAMS)',
      type: 'government',
      level: 'national',
    },
    geography: { country: 'India', scope: 'All States and Union Territories' },
    source: routeSource(
      'src-pgportal',
      'CPGRAMS — Centralized Public Grievance Redress and Monitoring System',
      'https://pgportal.gov.in/',
      'Government of India',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
  }),
  recoveryRoute({
    id: 'rec-delhi-ddma-damage',
    title: 'Delhi: ask DDMA or the district office about household damage reporting',
    summary:
      'Use Delhi Disaster Management Authority and district office information to ask how household flood damage is recorded and inspected.',
    serviceCategory: 'Household Damage Assessment',
    jurisdictionIds: ['DL'],
    authority: {
      name: 'Delhi Disaster Management Authority (DDMA)',
      type: 'government',
      level: 'state_ut',
    },
    geography: { country: 'India', state: 'Delhi', district: 'Delhi', cities: ['New Delhi', 'Delhi'] },
    source: routeSource(
      'src-ddma',
      'Delhi Disaster Management Authority',
      'https://ddma.delhi.gov.in/',
      'Government of NCT of Delhi',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
  }),
  recoveryRoute({
    id: 'rec-mumbai-bmc-ward',
    title: 'Mumbai: ask your BMC ward office about damage inspection',
    summary:
      'Contact the Brihanmumbai Municipal Corporation ward office for recovery and inspection steps. No amount or deadline is stated here.',
    serviceCategory: 'Recovery Claim',
    jurisdictionIds: ['MH-MUM'],
    authority: {
      name: 'Brihanmumbai Municipal Corporation (BMC)',
      type: 'government',
      level: 'urban_local',
    },
    geography: { country: 'India', state: 'Maharashtra', district: 'Mumbai City', cities: ['Mumbai'] },
    source: routeSource(
      'src-bmc',
      'Brihanmumbai Municipal Corporation',
      'https://www.mcgm.gov.in/',
      'Brihanmumbai Municipal Corporation',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
  }),
  recoveryRoute({
    id: 'rec-chennai-gcc-damage',
    title: 'Chennai: ask GCC or the district administration about damage reporting',
    summary:
      'Greater Chennai Corporation and the Chennai district administration publish flood recovery contacts and damage reporting channels.',
    serviceCategory: 'Household Damage Assessment',
    jurisdictionIds: ['TN-CHN'],
    authority: {
      name: 'Greater Chennai Corporation (GCC)',
      type: 'government',
      level: 'urban_local',
    },
    geography: { country: 'India', state: 'Tamil Nadu', district: 'Chennai', cities: ['Chennai'] },
    source: routeSource(
      'src-gcc',
      'Greater Chennai Corporation',
      'https://chennaicorporation.gov.in/',
      'Greater Chennai Corporation',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
  }),
  recoveryRoute({
    id: 'rec-bengaluru-bbmp-ward',
    title: 'Bengaluru: ask BBMP or the district office about damage inspection',
    summary:
      'Bruhat Bengaluru Mahanagara Palike and Bengaluru Urban district administration handle local flood damage complaints.',
    serviceCategory: 'Household Damage Assessment',
    jurisdictionIds: ['KA-BLR'],
    authority: {
      name: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
      type: 'government',
      level: 'urban_local',
    },
    geography: { country: 'India', state: 'Karnataka', district: 'Bengaluru Urban', cities: ['Bengaluru', 'Bangalore'] },
    source: routeSource(
      'src-bbmp',
      'Bruhat Bengaluru Mahanagara Palike',
      'https://bbmp.gov.in/',
      'Bruhat Bengaluru Mahanagara Palike',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
  }),
  recoveryRoute({
    id: 'rec-up-relief-damage',
    title: 'Lucknow / Uttar Pradesh: ask the district administration about flood damage',
    summary:
      'The Relief Commissioner and district administration publish flood relief information. Ask them for the current process and documents.',
    serviceCategory: 'Recovery Claim',
    jurisdictionIds: ['UP-LKO'],
    authority: {
      name: 'Relief Commissioner, Government of Uttar Pradesh',
      type: 'government',
      level: 'state',
    },
    geography: { country: 'India', state: 'Uttar Pradesh', district: 'Lucknow', cities: ['Lucknow'] },
    source: routeSource(
      'src-up-relief',
      'Relief Commissioner, Uttar Pradesh',
      'https://rahat.up.gov.in/',
      'Revenue Department, Government of Uttar Pradesh',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
  }),
  recoveryRoute({
    id: 'rec-puducherry-revenue',
    title: 'Puducherry: ask the Revenue and Disaster Management Department',
    summary:
      'The Puducherry Revenue and Disaster Management Department publishes State/UT relief information. Ask for the current order before relying on anything.',
    serviceCategory: 'Recovery Claim',
    jurisdictionIds: ['PY'],
    authority: {
      name: 'Government of Puducherry Revenue and Disaster Management Department',
      type: 'government',
      level: 'union_territory',
    },
    geography: { country: 'India', state: 'Puducherry', district: 'Puducherry', cities: ['Puducherry', 'Pondicherry'] },
    source: routeSource(
      'src-py-gov',
      'Government of Puducherry',
      'https://www.py.gov.in/',
      'Government of Puducherry',
      '2026-01-01',
      '2026-01-01',
      '2026-12-19'
    ),
  }),
  recoveryRoute({
    id: 'rec-puducherry-sdrf-norms',
    title: 'Puducherry SDRF/NDRF norms 2022-23 to 2025-26 (out of date)',
    summary:
      'The reproduced norms state the period 2022-23 to 2025-26 and ended on 31 March 2026. A newer rule has not been verified, so house damage and current amounts stay unknown.',
    serviceCategory: 'Recovery Claim',
    jurisdictionIds: ['PY'],
    authority: {
      name: 'Government of Puducherry — Revenue and Disaster Management Department',
      type: 'government',
      level: 'union_territory',
    },
    geography: { country: 'India', state: 'Puducherry', district: 'Puducherry', cities: ['Puducherry', 'Pondicherry'] },
    period: Object.freeze({
      publishedAt: '2023-10-19T00:00:00.000Z',
      effectiveFrom: '2022-04-01T00:00:00.000Z',
      effectiveTo: '2026-03-31T23:59:59.000Z',
      verifiedAt: '2026-11-30T00:00:00.000Z',
    }),
    source: routeSource(
      'src-py-sdrf-norms',
      'Puducherry Gazette G.O. Ms. No. 19 of 19 October 2023 (SDRF/NDRF norms 2022-23 to 2025-26)',
      'https://styandptg.py.gov.in/2023/OCTOBER/EXTRAORDINARYPART-I/123-PART-I%20dated%2024-10-2023.pdf',
      'Government of Puducherry',
      '2023-10-19',
      '2022-04-01',
      '2026-11-30',
      '2026-03-31'
    ),
  }),
]);

/* ------------------------------------------------------------------------- */
/* Official relief links directory                                            */
/* ------------------------------------------------------------------------- */

function officialLink({
  id,
  title,
  url,
  publisher,
  jurisdictionId,
  serviceCategory,
  description,
  publicationDate = '2026-01-01',
  effectiveFrom = '2026-01-01',
  effectiveTo = null,
  verifiedAt = '2026-12-19',
  availability = 'available',
  authoritativeFields = {},
}) {
  return Object.freeze({
    id,
    title,
    url,
    publisher,
    jurisdictionId,
    authority: { name: publisher, type: 'government' },
    serviceCategory,
    description,
    publicationDate,
    effectiveFrom,
    effectiveTo,
    verifiedAt,
    availability,
    isOfficial: true,
    origin: ORIGIN.OFFICIAL,
    authoritativeFields: Object.freeze({ ...authoritativeFields }),
  });
}

export const OFFICIAL_RELIEF_LINKS = Object.freeze([
  officialLink({
    id: 'link-ndma',
    title: 'National Disaster Management Authority (NDMA)',
    url: 'https://ndma.gov.in/',
    publisher: 'National Disaster Management Authority, Government of India',
    jurisdictionId: 'IN',
    serviceCategory: 'Relief Information',
    description: 'National disaster preparedness, response guidance and links to State plans.',
  }),
  officialLink({
    id: 'link-mha-dm',
    title: 'Ministry of Home Affairs — Disaster Management Division',
    url: 'https://www.mha.gov.in/en/divisionofmha/disaster-management-division',
    publisher: 'Ministry of Home Affairs, Government of India',
    jurisdictionId: 'IN',
    serviceCategory: 'Relief Information',
    description: 'Central disaster management division information and published relief norms.',
  }),
  officialLink({
    id: 'link-ndrf',
    title: 'National Disaster Response Force (NDRF)',
    url: 'https://ndrf.gov.in/',
    publisher: 'National Disaster Response Force, Government of India',
    jurisdictionId: 'IN',
    serviceCategory: 'Emergency Response',
    description: 'National response force information and deployment updates.',
  }),
  officialLink({
    id: 'link-imd',
    title: 'India Meteorological Department (IMD)',
    url: 'https://mausam.imd.gov.in/',
    publisher: 'India Meteorological Department, Ministry of Earth Sciences',
    jurisdictionId: 'IN',
    serviceCategory: 'Relief Information',
    description: 'Weather warnings, rainfall forecasts and cyclone alerts.',
  }),
  officialLink({
    id: 'link-india-disaster',
    title: 'India.gov.in — Disaster Management',
    url: 'https://www.india.gov.in/topics/disaster-management',
    publisher: 'National Portal of India, Government of India',
    jurisdictionId: 'IN',
    serviceCategory: 'Relief Information',
    description: 'Directory of national disaster management services and official portals.',
  }),
  officialLink({
    id: 'link-pgportal',
    title: 'CPGRAMS — public grievance portal',
    url: 'https://pgportal.gov.in/',
    publisher: 'Department of Administrative Reforms and Public Grievances, Government of India',
    jurisdictionId: 'IN',
    serviceCategory: 'Inspection Follow-up',
    description: 'Official channel to complain about a delay or service issue; it does not decide relief eligibility.',
  }),
  officialLink({
    id: 'link-112',
    title: 'Emergency Response Support System (112)',
    url: 'https://ndma.gov.in/',
    publisher: 'National Disaster Management Authority, Government of India',
    jurisdictionId: 'IN',
    serviceCategory: 'Emergency Response',
    description: 'Emergency number 112 for police, fire and ambulance. Use it immediately if life is at risk.',
  }),
  officialLink({
    id: 'link-delhi-ddma',
    title: 'Delhi Disaster Management Authority (DDMA)',
    url: 'https://ddma.delhi.gov.in/',
    publisher: 'Government of NCT of Delhi',
    jurisdictionId: 'DL',
    serviceCategory: 'Recovery Claim',
    description: 'Delhi disaster management updates, district control room contacts and preparedness guidance.',
  }),
  officialLink({
    id: 'link-delhi-revenue',
    title: 'Delhi Revenue Department — district administration',
    url: 'https://revenue.delhi.gov.in/',
    publisher: 'Revenue Department, Government of NCT of Delhi',
    jurisdictionId: 'DL',
    serviceCategory: 'Household Damage Assessment',
    description: 'District administration department that handles land, revenue and damage-related records.',
  }),
  officialLink({
    id: 'link-mumbai-bmc',
    title: 'Brihanmumbai Municipal Corporation (BMC)',
    url: 'https://www.mcgm.gov.in/',
    publisher: 'Brihanmumbai Municipal Corporation',
    jurisdictionId: 'MH-MUM',
    serviceCategory: 'Recovery Claim',
    description: 'BMC ward offices, disaster management cell and citizen services.',
  }),
  officialLink({
    id: 'link-chennai-gcc',
    title: 'Greater Chennai Corporation (GCC)',
    url: 'https://chennaicorporation.gov.in/',
    publisher: 'Greater Chennai Corporation',
    jurisdictionId: 'TN-CHN',
    serviceCategory: 'Recovery Claim',
    description: 'Chennai corporation ward services, flood response and public notices.',
  }),
  officialLink({
    id: 'link-tn-revenue',
    title: 'Tamil Nadu Revenue and Disaster Management Department',
    url: 'https://www.tn.gov.in/revenue',
    publisher: 'Government of Tamil Nadu',
    jurisdictionId: 'TN-CHN',
    serviceCategory: 'Household Damage Assessment',
    description: 'State revenue and disaster management department information.',
  }),
  officialLink({
    id: 'link-bengaluru-bbmp',
    title: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    url: 'https://bbmp.gov.in/',
    publisher: 'Bruhat Bengaluru Mahanagara Palike',
    jurisdictionId: 'KA-BLR',
    serviceCategory: 'Recovery Claim',
    description: 'Bengaluru municipal ward services and public notices.',
  }),
  officialLink({
    id: 'link-up-relief',
    title: 'Relief Commissioner, Uttar Pradesh',
    url: 'https://rahat.up.gov.in/',
    publisher: 'Revenue Department, Government of Uttar Pradesh',
    jurisdictionId: 'UP-LKO',
    serviceCategory: 'Recovery Claim',
    description: 'Uttar Pradesh flood relief information and district administration contacts.',
  }),
  officialLink({
    id: 'link-puducherry-gov',
    title: 'Government of Puducherry',
    url: 'https://www.py.gov.in/',
    publisher: 'Government of Puducherry',
    jurisdictionId: 'PY',
    serviceCategory: 'Relief Information',
    description: 'Official Union Territory portal for department directories and notices.',
  }),
  officialLink({
    id: 'link-puducherry-sdrf-norms-2022-26',
    title: 'Puducherry Gazette — SDRF/NDRF norms 2022-23 to 2025-26 (period ended)',
    url: 'https://styandptg.py.gov.in/2023/OCTOBER/EXTRAORDINARYPART-I/123-PART-I%20dated%2024-10-2023.pdf',
    publisher: 'Government of Puducherry',
    jurisdictionId: 'PY',
    serviceCategory: 'Recovery Claim',
    description:
      'Reproduced SDRF/NDRF norms with stated period 2022-23 to 2025-26. The period ended 31 March 2026; a newer rule has not been verified.',
    publicationDate: '2023-10-19',
    effectiveFrom: '2022-04-01',
    effectiveTo: '2026-03-31',
    verifiedAt: '2026-11-30',
  }),
]);

/* ------------------------------------------------------------------------- */
/* Synthetic fixtures for tests and error-state demos                         */
/* ------------------------------------------------------------------------- */

export const FIXTURES = Object.freeze({
  staleSource: Object.freeze({
    id: 'fixture-stale-ward-notice',
    title: 'Fixture: old ward relief notice (synthetic, stale)',
    url: 'https://example.gov.in/fixture-old-ward-notice',
    publisher: 'Synthetic Fixture Authority',
    jurisdictionId: 'DL',
    authority: { name: 'Synthetic Fixture Authority', type: 'government' },
    serviceCategory: 'Recovery Claim',
    description: 'Synthetic fixture used to test stale-source warnings.',
    publicationDate: '2025-01-01',
    effectiveFrom: '2025-01-01',
    effectiveTo: '2025-12-31',
    verifiedAt: '2025-01-15',
    availability: 'available',
    isOfficial: true,
    origin: ORIGIN.OFFICIAL,
    isFixture: true,
    authoritativeFields: Object.freeze({
      amount: 'Synthetic fixture only: amount from an old notice that must not be shown as current.',
      deadline: '2025-12-31',
    }),
  }),
  conflictingSources: Object.freeze([
    Object.freeze({
      id: 'fixture-conflict-a',
      title: 'Fixture: ward counter notice A (synthetic)',
      url: 'https://example.gov.in/fixture-counter-a',
      publisher: 'Synthetic Fixture Authority',
      jurisdictionId: 'DL',
      authority: { name: 'Synthetic Fixture Authority', type: 'government' },
      serviceCategory: 'Inspection Follow-up',
      description: 'Synthetic fixture: claims inspection counter is open on Monday.',
      statement: 'Inspection counter open Monday only.',
      conflictGroup: 'fixture-inspection-counter-hours',
      publicationDate: '2026-11-01',
      effectiveFrom: '2026-11-01',
      effectiveTo: null,
      verifiedAt: '2026-12-01',
      availability: 'available',
      isOfficial: true,
      origin: ORIGIN.OFFICIAL,
      isFixture: true,
      authoritativeFields: Object.freeze({ deadline: '2026-12-20' }),
    }),
    Object.freeze({
      id: 'fixture-conflict-b',
      title: 'Fixture: ward counter notice B (synthetic)',
      url: 'https://example.gov.in/fixture-counter-b',
      publisher: 'Synthetic Fixture Authority',
      jurisdictionId: 'DL',
      authority: { name: 'Synthetic Fixture Authority', type: 'government' },
      serviceCategory: 'Inspection Follow-up',
      description: 'Synthetic fixture: claims inspection counter is open on Tuesday.',
      statement: 'Inspection counter open Tuesday only.',
      conflictGroup: 'fixture-inspection-counter-hours',
      publicationDate: '2026-11-05',
      effectiveFrom: '2026-11-05',
      effectiveTo: null,
      verifiedAt: '2026-12-02',
      availability: 'available',
      isOfficial: true,
      origin: ORIGIN.OFFICIAL,
      isFixture: true,
      authoritativeFields: Object.freeze({ deadline: '2026-12-25' }),
    }),
  ]),
  unavailableSource: Object.freeze({
    id: 'fixture-unavailable-ward-list',
    title: 'Fixture: ward relief counter list (synthetic, unavailable)',
    url: null,
    publisher: 'Synthetic Fixture Authority',
    jurisdictionId: 'DL',
    authority: { name: 'Synthetic Fixture Authority', type: 'government' },
    serviceCategory: 'Relief Information',
    description: 'Synthetic fixture used to test unavailable-source handling.',
    publicationDate: null,
    effectiveFrom: null,
    effectiveTo: null,
    verifiedAt: null,
    availability: 'unavailable',
    isOfficial: true,
    origin: ORIGIN.OFFICIAL,
    isFixture: true,
    authoritativeFields: Object.freeze({}),
  }),
  authoritativeCurrentSource: Object.freeze({
    id: 'fixture-current-guidance',
    title: 'Fixture: current official statement (synthetic)',
    url: 'https://example.gov.in/fixture-current-guidance',
    publisher: 'Synthetic Fixture Authority',
    jurisdictionId: 'DL',
    authority: { name: 'Synthetic Fixture Authority', type: 'government' },
    serviceCategory: 'Recovery Claim',
    description: 'Synthetic fixture with explicitly stated fields used to test pass-through.',
    publicationDate: '2026-12-01',
    effectiveFrom: '2026-12-01',
    effectiveTo: '2027-03-31',
    verifiedAt: '2026-12-15',
    availability: 'available',
    isOfficial: true,
    origin: ORIGIN.OFFICIAL,
    isFixture: true,
    authoritativeFields: Object.freeze({
      eligibility: 'Synthetic fixture: households named in the fixture order only.',
      deadline: '2027-01-15',
      amount: 'Synthetic fixture: exact amount printed in the fixture order.',
      legalOutcome: 'Synthetic fixture: stated appeal route in the fixture order.',
    }),
  }),
  incompleteSource: Object.freeze({
    id: 'fixture-incomplete-source',
    title: 'Fixture: incomplete source (synthetic)',
    url: 'not-a-url',
    publisher: '',
    jurisdictionId: 'DL',
    serviceCategory: 'Recovery Claim',
    publicationDate: null,
    effectiveFrom: null,
    verifiedAt: null,
    isFixture: true,
  }),
  damageItem: Object.freeze({
    categoryId: 'contents',
    itemLabel: 'Fixture sofa set',
    severity: 'moderate',
    observedOn: '2026-12-15',
    description: 'Synthetic fixture: floodwater reached the lower cushions.',
    photos: Object.freeze([
      Object.freeze({
        caption: 'Synthetic fixture living room photo',
        capturedOn: '2026-12-15',
        mediaType: 'jpeg',
      }),
    ]),
  }),
  damageItemWithMetadata: Object.freeze({
    categoryId: 'structure',
    itemLabel: 'Fixture kitchen wall',
    severity: 'severe',
    observedOn: '2026-12-15',
    description: 'Synthetic fixture: plaster damaged below window level.',
    photos: Object.freeze([
      Object.freeze({
        caption: 'Synthetic fixture kitchen wall photo',
        capturedOn: '2026-12-15T14:33:00+05:30',
        mediaType: 'jpeg',
        gps: Object.freeze({ latitude: 28.6139, longitude: 77.209 }),
        cameraModel: 'FixtureCam X',
        deviceSerial: 'FIXTURE-SERIAL-001',
        exif: Object.freeze({ DateTimeOriginal: '2026-12-15T14:33:00+05:30' }),
        fileName: 'fixture-owner-name.jpg',
      }),
    ]),
  }),
  incompleteDamageItem: Object.freeze({
    categoryId: '',
    itemLabel: '',
    severity: 'unknown',
    observedOn: 'not-a-date',
    description: '',
  }),
  photoWithRawData: Object.freeze({
    caption: 'Synthetic fixture raw photo',
    mediaType: 'jpeg',
    dataUrl: 'data:image/jpeg;base64,AAAA',
  }),
  milestone: Object.freeze({
    kind: 'inspection_requested',
    occurredOn: '2026-12-16',
    title: 'Called ward office to ask for an inspection',
    note: 'Synthetic fixture: private note that no written acknowledgement was received yet.',
  }),
  officialTimelineRecord: Object.freeze({
    kind: 'official_update',
    occurredOn: '2026-12-17',
    title: 'Synthetic fixture official acknowledgement',
    note: 'Synthetic fixture: acknowledgement number FIX-ACK-001.',
    authority: 'Synthetic Fixture Authority',
    referenceNumber: 'FIX-ACK-001',
    source: Object.freeze({
      title: 'Synthetic fixture official notice',
      url: 'https://example.gov.in/fixture-acknowledgement',
      publisher: 'Synthetic Fixture Authority',
      publicationDate: '2026-12-17',
      effectiveFrom: '2026-12-17',
      effectiveTo: '2027-03-31',
      verifiedAt: '2026-12-18',
    }),
  }),
  staleOfficialTimelineRecord: Object.freeze({
    kind: 'official_update',
    occurredOn: '2025-02-01',
    title: 'Synthetic fixture old inspection notice',
    note: 'Synthetic fixture: notice from an ended period.',
    authority: 'Synthetic Fixture Authority',
    referenceNumber: 'FIX-OLD-001',
    source: Object.freeze({
      title: 'Synthetic fixture old official notice',
      url: 'https://example.gov.in/fixture-old-notice',
      publisher: 'Synthetic Fixture Authority',
      publicationDate: '2025-01-01',
      effectiveFrom: '2025-01-01',
      effectiveTo: '2025-12-31',
      verifiedAt: '2025-02-01',
    }),
  }),
  communityObservation: Object.freeze({
    jurisdictionId: 'DL',
    targetType: 'official_link',
    targetId: 'link-delhi-ddma',
    text: 'Synthetic fixture: the ward notice board listed a different counter timing today.',
    observedOn: '2026-12-18',
    reporterToken: 'synthetic-reporter-1',
  }),
  reviewRequests: Object.freeze({
    correction: Object.freeze({
      targetType: 'official_link',
      targetId: 'link-delhi-ddma',
      reason: 'correction',
      jurisdictionId: 'DL',
      description: 'Synthetic fixture: the page title differs from the ward notice.',
      proposedChange: 'Use the exact title printed on the notice.',
      reporterToken: 'synthetic-reporter-1',
    }),
    conflict: Object.freeze({
      targetType: 'official_link',
      targetId: 'fixture-conflict-a',
      reason: 'conflict',
      jurisdictionId: 'DL',
      description: 'Synthetic fixture: two notices give different inspection counter days.',
      reporterToken: 'synthetic-reporter-2',
    }),
    outdated: Object.freeze({
      targetType: 'official_link',
      targetId: 'fixture-stale-ward-notice',
      reason: 'outdated',
      jurisdictionId: 'DL',
      description: 'Synthetic fixture: notice ended on 31 December 2025.',
      reporterToken: 'synthetic-reporter-3',
    }),
  }),
});

export const ERROR_STATES = Object.freeze([
  {
    code: 'incomplete_record',
    messageKey: 'error.incomplete',
    description: 'Required fields are missing or malformed; nothing is saved.',
  },
  {
    code: 'duplicate_report',
    messageKey: 'error.duplicate',
    description: 'An equivalent damage item, community observation or review request already exists.',
  },
  {
    code: 'sensitive_data',
    messageKey: 'error.sensitive',
    description: 'Sensitive identifiers such as Aadhaar, PAN, phone, email, bank account, OTP or password were detected.',
  },
  {
    code: 'raw_image_not_stored',
    messageKey: 'error.rawImage',
    description: 'Raw image bytes or data URLs are refused; only stripped photo metadata can be saved.',
  },
  {
    code: 'unknown_jurisdiction',
    messageKey: 'error.unknownJurisdiction',
    description: 'The jurisdiction is not in the verified list; routes and guidance stay explicitly unknown.',
  },
  {
    code: 'permission_denied',
    messageKey: 'error.permission',
    description: 'A reviewer or moderator role is required for queue actions.',
  },
  {
    code: 'moderation_required',
    messageKey: 'error.moderationRequired',
    description: 'A community observation cannot become public without explicit consent and moderation.',
  },
  {
    code: 'not_found',
    messageKey: 'error.notFound',
    description: 'The requested case, item, observation or review entry does not exist.',
  },
]);

export const ACCESSIBILITY_GUIDANCE = Object.freeze({
  landmarks: Object.freeze([
    { role: 'banner', label: 'Page title and disclaimer' },
    { role: 'navigation', label: 'Workflow sections and route switch' },
    { role: 'main', label: 'Active workflow section' },
    { role: 'contentinfo', label: 'Sources, glossary and disclaimers' },
  ]),
  keyboard: Object.freeze({
    skipLink: 'Skip to main workflow content',
    routeSwitch: 'Use Left/Right Arrow keys or Tab and Enter to switch between emergency and recovery routes.',
    forms: 'All inputs have visible labels; errors are linked with aria-describedby and aria-invalid.',
    download: 'Download chronology is a standard button; the export also works from the service.',
    focus: 'Focus returns to the section heading after changing jurisdiction or route.',
  }),
  screenReader: Object.freeze({
    liveStatus: 'Status changes are announced through a polite aria-live region.',
    errors: 'Errors are announced through role="alert".',
    labels: Object.freeze({
      jurisdiction: 'Choose jurisdiction. Changing it reloads routes and official links.',
      language: 'Choose language for navigation, statuses and plain-language steps.',
      lowBandwidth: 'Turn on low-bandwidth mode to hide long descriptions and glossary.',
      routeTabs: 'Emergency and recovery routes are separate. Use arrow keys to switch.',
      damageForm: 'Add a household damage item without personal identifiers or photo location data.',
      timeline: 'Inspection timeline showing official records and private milestones separately.',
      export: 'Download your private chronology as text, JSON or CSV.',
      reviewQueue: 'Human review queue for corrections, conflicts and outdated entries.',
    }),
  }),
  lowBandwidth: Object.freeze({
    description:
      'Low-bandwidth mode keeps only essential labels, statuses, dates, links and counts. It removes long descriptions, glossary text, photo captions and audit detail from the rendered payload.',
    essentialFields: Object.freeze(['id', 'title', 'status', 'sourceUrl', 'verifiedAt', 'effectiveFrom', 'effectiveTo']),
  }),
  reducedMotion: 'No animation is required to use the workflow.',
  contrast: 'Statuses use text labels as well as colour; information is never conveyed by colour alone.',
});
