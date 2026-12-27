/**
 * Illustrative reference dataset for the Public Dam Safety Inspection Notice &
 * Downstream Preparedness Hub (#6210).
 *
 * IMPORTANT:
 * - Dam names, notice IDs, dates, and inspection schedules are illustrative
 *   sample records designed to exercise verification, duplicate-name,
 *   multi-state basin, conflict, staleness, withdrawn-notice, and public-release
 *   safeguards.
 * - All official URLs point to real HTTPS government domains already referenced
 *   in this repository. No fabricated personal phone numbers or private emails
 *   are included.
 * - Each record strictly separates `sourceRecord` (authoritative fields) from
 *   `editorialExplanation` (plain-language context).
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-27';

export const DEFAULT_STALE_THRESHOLDS = Object.freeze({
  routine_maintenance: 30,
  emergency_warning: 3,
});

export const PUBLIC_EMERGENCY_CONTACTS = Object.freeze([
  {
    id: 'erss-112',
    label: {
      en: 'National Emergency Helpline (ERSS)',
      hi: 'राष्ट्रीय आपातकालीन हेल्पलाइन (ERSS)',
    },
    number: '112',
    url: 'https://112.gov.in/',
    domainLabel: '112.gov.in',
    note: {
      en: '24x7 pan-India emergency response for immediate flood or rescue danger.',
      hi: 'तत्काल बाढ़ या बचाव आपात स्थिति के लिए 24x7 अखिल भारतीय सेवा।',
    },
  },
  {
    id: 'sdma-1070',
    label: {
      en: 'State Disaster Control Room (reference format)',
      hi: 'राज्य आपदा नियंत्रण कक्ष (संदर्भ प्रारूप)',
    },
    number: '1070',
    url: 'https://ndma.gov.in/',
    domainLabel: 'ndma.gov.in',
    note: {
      en: 'Common toll-free state disaster emergency helpline across Indian states.',
      hi: 'भारत के राज्यों में सामान्य टोल-फ्री राज्य आपदा हेल्पलाइन।',
    },
  },
  {
    id: 'ddma-1077',
    label: {
      en: 'District Disaster Control Room (reference format)',
      hi: 'जिला आपदा नियंत्रण कक्ष (संदर्भ प्रारूप)',
    },
    number: '1077',
    url: 'https://sachet.ndma.gov.in/',
    domainLabel: 'sachet.ndma.gov.in',
    note: {
      en: 'District Emergency Operations Centre helpline (confirm availability in your district).',
      hi: 'जिला आपातकालीन संचालन केंद्र हेल्पलाइन (अपने जिले में उपलब्धता की पुष्टि करें)।',
    },
  },
]);

export const OFFICIAL_ALERT_PORTALS = Object.freeze([
  {
    id: 'ndma-sachet',
    name: 'NDMA SACHET — Official Common Alerting Portal',
    url: 'https://sachet.ndma.gov.in/',
    verified: true,
  },
  {
    id: 'cwc-portal',
    name: 'Central Water Commission (CWC) — Flood & Reservoir Information',
    url: 'https://cwc.gov.in/',
    verified: true,
  },
  {
    id: 'dowr-national',
    name: 'Dept. of Water Resources, RD & GR — National Dam Safety Framework',
    url: 'https://jalshakti-dowr.gov.in/',
    verified: true,
  },
]);

export const NON_EMERGENCY_GRIEVANCE_CHANNELS = Object.freeze([
  {
    id: 'cpgrams',
    jurisdiction: 'National (All States & UTs)',
    name: 'CPGRAMS — Centralised Public Grievance Redress Portal',
    url: 'https://pgportal.gov.in/',
    channelType: 'Online grievance portal (non-emergency)',
    verified: true,
  },
  {
    id: 'mh-wrd-enquiry',
    jurisdiction: 'Maharashtra — District Water Resources Offices',
    name: 'Water Resources Department, Maharashtra',
    url: 'https://wrd.maharashtra.gov.in/',
    channelType: 'Department portal & district division directory',
    verified: true,
  },
  {
    id: 'ka-wrd-enquiry',
    jurisdiction: 'Karnataka — District Water Resources Offices',
    name: 'Water Resources Department, Karnataka',
    url: 'https://waterresources.karnataka.gov.in/',
    channelType: 'Department portal & public notices',
    verified: true,
  },
  {
    id: 'up-irr-enquiry',
    jurisdiction: 'Uttar Pradesh — Irrigation & Water Resources',
    name: 'Irrigation & Water Resources Department, Uttar Pradesh',
    url: 'https://irrigation.up.gov.in/',
    channelType: 'Department portal & public enquiry',
    verified: true,
  },
  {
    id: 'pb-irr-enquiry',
    jurisdiction: 'Punjab — Water Resources / Irrigation',
    name: 'Department of Water Resources, Punjab',
    url: 'https://irrigation.punjab.gov.in/',
    channelType: 'Department portal & public notices',
    verified: true,
  },
]);

export const PREPAREDNESS_GUIDANCE = Object.freeze([
  {
    id: 'official-channels',
    title: {
      en: 'Follow official district alerts — never unverified forwards',
      hi: 'केवल आधिकारिक जिला अलर्ट मानें — अपुष्ट संदेशों पर भरोसा न करें',
    },
    body: {
      en: 'Evacuation orders, river-bank restrictions, and shelter locations are issued only by your District Magistrate / District Disaster Management Authority (DDMA), State Disaster Management Authority (SDMA), or NDMA SACHET alerts.',
      hi: 'निकासी आदेश, नदी-तट प्रतिबंध और आश्रय स्थलों की जानकारी केवल जिला मजिस्ट्रेट / DDMA, SDMA या NDMA SACHET अलर्ट द्वारा जारी की जाती है।',
    },
  },
  {
    id: 'verify-dam-id',
    title: {
      en: 'Match the Dam ID, river basin, and district before acting',
      hi: 'कार्रवाई से पहले बांध आईडी, नदी बेसिन और जिला जांचें',
    },
    body: {
      en: 'Several dams across India share similar names. Always check the unique Dam ID, district, state, and issuing authority on any notice before sharing or acting on it.',
      hi: 'कई बांधों के नाम समान हो सकते हैं। किसी भी सूचना को साझा करने या उस पर कार्रवाई से पहले अद्वितीय बांध आईडी, जिला, राज्य और प्राधिकरण जांचें।',
    },
  },
  {
    id: 'routine-vs-emergency',
    title: {
      en: 'Know the difference between routine maintenance and an emergency warning',
      hi: 'नियमित रखरखाव और आपातकालीन चेतावनी में अंतर समझें',
    },
    body: {
      en: 'A scheduled pre-monsoon or post-monsoon inspection notice is routine administrative maintenance. An emergency warning indicates a potential downstream safety risk requiring immediate confirmation via 112, 1077, or NDMA SACHET.',
      hi: 'निर्धारित मानसून-पूर्व या पश्चात निरीक्षण नियमित कार्य है। आपातकालीन चेतावनी निचले क्षेत्रों में संभावित जोखिम दर्शाती है जिसकी पुष्टि तुरंत 112, 1077 या NDMA SACHET से करें।',
    },
  },
  {
    id: 'offline-readiness',
    title: {
      en: 'Keep printed emergency numbers and verify bulletin freshness',
      hi: 'आपातकालीन नंबर प्रिंट रखें और बुलेटिन की तिथि जांचें',
    },
    body: {
      en: 'If connectivity drops during heavy rain, a printed emergency information card keeps 112, 1070, 1077, and the official portal domains handy. Always check when the printed notice was last verified.',
      hi: 'भारी बारिश में नेटवर्क बाधित होने पर प्रिंटेड कार्ड में 112, 1070, 1077 और आधिकारिक पोर्टल सुरक्षित रहते हैं। प्रिंट पर अंतिम सत्यापन तिथि अवश्य देखें।',
    },
  },
]);

export const DAM_SAFETY_GLOSSARY = Object.freeze([
  {
    id: 'frl',
    term: {
      en: 'Full Reservoir Level (FRL)',
      hi: 'पूर्ण जलाशय स्तर (FRL)',
    },
    definition: {
      en: 'The normal maximum water level at which a reservoir is designed to store water for regular operations without spilling.',
      hi: 'वह सामान्य अधिकतम जल स्तर जिस पर जलाशय नियमित संचालन हेतु पानी संचित करने के लिए डिज़ाइन किया गया है।',
    },
  },
  {
    id: 'mwl',
    term: {
      en: 'Maximum Water Level (MWL)',
      hi: 'अधिकतम जल स्तर (MWL)',
    },
    definition: {
      en: 'The highest water level expected during a major flood inflow while spillway gates are operating under design rules.',
      hi: 'भारी बाढ़ प्रवाह के दौरान डिज़ाइन नियमों के तहत स्पिलवे संचालन के समय अपेक्षित उच्चतम जल स्तर।',
    },
  },
  {
    id: 'spillway-discharge',
    term: {
      en: 'Spillway Discharge',
      hi: 'स्पिलवे जल निकासी',
    },
    definition: {
      en: 'Controlled or uncontrolled release of excess water over or through a dam spillway to keep reservoir levels safe.',
      hi: 'जलाशय स्तर को सुरक्षित रखने के लिए स्पिलवे से अतिरिक्त पानी को छोड़ा जाना।',
    },
  },
  {
    id: 'routine-inspection',
    term: {
      en: 'Routine Pre- / Post-Monsoon Inspection',
      hi: 'नियमित मानसून-पूर्व / पश्चात निरीक्षण',
    },
    definition: {
      en: 'Scheduled visual and administrative safety review conducted before and after the monsoon season. By itself, it is NOT an emergency warning.',
      hi: 'मानसून से पहले और बाद में किया जाने वाला निर्धारित सुरक्षा निरीक्षण। यह स्वयं कोई आपातकालीन चेतावनी नहीं है।',
    },
  },
  {
    id: 'eap',
    term: {
      en: 'Emergency Action Plan (EAP)',
      hi: 'आपातकालीन कार्य योजना (EAP)',
    },
    definition: {
      en: 'A formal coordination plan maintained by the responsible authority and district administration describing alert steps during abnormal dam conditions. Operational security details remain restricted.',
      hi: 'असामान्य स्थिति में चेतावनी एवं समन्वय हेतु प्राधिकरण और जिला प्रशासन द्वारा बनाई गई औपचारिक योजना। सुरक्षा-संवेदनशील विवरण प्रतिबंधित रहते हैं।',
    },
  },
  {
    id: 'downstream-zone',
    term: {
      en: 'Downstream Inundation Zone',
      hi: 'निचला जलमग्न क्षेत्र',
    },
    definition: {
      en: 'Low-lying river-adjacent areas downstream of a dam that could experience rising water during heavy releases or floods. Official maps and instructions are issued by district authorities.',
      hi: 'बांध के नीचे नदी के समीप स्थित निचले क्षेत्र जहां अधिक जल निकासी या बाढ़ से जलस्तर बढ़ सकता है। आधिकारिक निर्देश जिला प्रशासन जारी करता है।',
    },
  },
  {
    id: 'stale-advisory',
    term: {
      en: 'Stale Advisory',
      hi: 'पुरानी (असत्यापित) सूचना',
    },
    definition: {
      en: 'A public notice whose last-verified date is older than the review threshold (30 days for routine maintenance, 3 days for emergency warnings). Confirm with the issuing authority before relying on it.',
      hi: 'ऐसी सूचना जिसकी अंतिम सत्यापन तिथि समीक्षा सीमा (नियमित के लिए 30 दिन, आपातकालीन के लिए 3 दिन) से पुरानी है। उपयोग से पहले प्राधिकरण से पुष्टि करें।',
    },
  },
  {
    id: 'superseded-withdrawn',
    term: {
      en: 'Superseded vs. Withdrawn Notice',
      hi: 'अधिक्रमित बनाम वापस ली गई सूचना',
    },
    definition: {
      en: 'A superseded notice has been replaced by a newer notice. A withdrawn notice has been formally cancelled by the issuing authority and should not be acted upon.',
      hi: 'अधिक्रमित सूचना को नई सूचना ने बदल दिया है। वापस ली गई सूचना को प्राधिकरण ने रद्द कर दिया है और उस पर कार्रवाई नहीं करनी चाहिए।',
    },
  },
  {
    id: 'responsible-authority',
    term: {
      en: 'Responsible Authority / Dam Safety Organisation',
      hi: 'ज़िम्मेदार प्राधिकरण / बांध सुरक्षा संगठन',
    },
    definition: {
      en: 'The government water resources department, corporation, or statutory dam safety body legally accountable for maintaining and inspecting the dam and publishing approved public notices.',
      hi: 'वह सरकारी जल संसाधन विभाग या वैधानिक निकाय जो बांध के रखरखाव, निरीक्षण और स्वीकृत सार्वजनिक सूचनाएं जारी करने के लिए उत्तरदायी है।',
    },
  },
]);

export const SAMPLE_DAM_SAFETY_NOTICES = [
  {
    id: 'DS-MH-2026-101',
    sourceRecord: {
      damId: 'DAM-MH-KRI-101',
      damName: 'Surya Reservoir Dam',
      damNameLocalized: { hi: 'सूर्या जलाशय बांध (महाराष्ट्र)' },
      authority: 'Water Resources Department, Maharashtra',
      riverBasin: 'Krishna Basin',
      district: 'Satara',
      state: 'Maharashtra',
      jurisdiction: 'State Water Resources — Maharashtra',
      approvalStatus: 'approved_for_public_release',
      publicReleaseApproved: true,
      noticeCategory: 'routine_maintenance',
      status: 'active',
      inspectionDate: '2026-12-10',
      noticeDate: '2026-12-12',
      effectiveDate: '2026-12-15',
      publicationDate: '2026-12-12',
      lastVerifiedDate: '2026-12-22',
      nextScheduledReviewDate: '2027-01-15',
      sourceName: 'Water Resources Department, Maharashtra (Illustrative)',
      sourceUrl: 'https://wrd.maharashtra.gov.in/',
      sourceStatus: 'available',
      officialBulletin: {
        name: 'Central Water Commission (CWC) Basin Bulletin',
        url: 'https://cwc.gov.in/',
        status: 'available',
        issuedAt: '2026-12-22',
      },
      approvedSummary:
        'Routine post-monsoon inspection notice published for public information. No abnormal release advisory or evacuation instruction is in effect for downstream wards under this sample record.',
      supersedesNoticeId: null,
      supersededByNoticeId: null,
      withdrawalReason: null,
      revisionHistory: [
        {
          revision: 1,
          date: '2026-12-12',
          changeType: 'initial',
          summary: 'Initial post-monsoon routine inspection notice approved for public release.',
          previousSourceUrl: null,
          newSourceUrl: 'https://wrd.maharashtra.gov.in/',
        },
        {
          revision: 2,
          date: '2026-12-22',
          changeType: 'verified',
          summary: 'Last verified against department portal index; no status change.',
          previousSourceUrl: 'https://wrd.maharashtra.gov.in/',
          newSourceUrl: 'https://wrd.maharashtra.gov.in/',
        },
      ],
    },
    editorialExplanation: {
      en: 'This is a routine inspection advisory, NOT an emergency warning. Because another illustrative dam in Karnataka shares the name "Surya Reservoir Dam", verify Dam ID DAM-MH-KRI-101 and Satara district before sharing.',
      hi: 'यह एक नियमित निरीक्षण सूचना है, आपातकालीन चेतावनी नहीं। कर्नाटक के एक अन्य उदाहरण बांध का नाम भी समान है, इसलिए हमेशा DAM-MH-KRI-101 और सातारा जिला जांचें।',
    },
  },
  {
    id: 'DS-KA-2026-204',
    sourceRecord: {
      damId: 'DAM-KA-KRI-204',
      damName: 'Surya Reservoir Dam',
      damNameLocalized: { hi: 'सूर्या जलाशय बांध (कर्नाटक)' },
      authority: 'Water Resources Department, Karnataka',
      riverBasin: 'Krishna Basin',
      district: 'Belagavi',
      state: 'Karnataka',
      jurisdiction: 'State Water Resources — Karnataka',
      approvalStatus: 'approved_for_public_release',
      publicReleaseApproved: true,
      noticeCategory: 'routine_maintenance',
      status: 'scheduled',
      inspectionDate: '2027-01-08',
      noticeDate: '2026-12-14',
      effectiveDate: '2027-01-08',
      publicationDate: '2026-12-14',
      lastVerifiedDate: '2026-12-20',
      nextScheduledReviewDate: '2027-01-12',
      sourceName: 'Water Resources Department, Karnataka (Illustrative)',
      sourceUrl: 'https://waterresources.karnataka.gov.in/',
      sourceStatus: 'available',
      officialBulletin: {
        name: 'Central Water Commission (CWC) Basin Bulletin',
        url: 'https://cwc.gov.in/',
        status: 'available',
        issuedAt: '2026-12-20',
      },
      approvedSummary:
        'Scheduled annual gate-maintenance inspection window announced. Public access near service apron restricted temporarily during inspection hours; normal downstream river flow expected.',
      supersedesNoticeId: null,
      supersededByNoticeId: null,
      withdrawalReason: null,
      revisionHistory: [
        {
          revision: 1,
          date: '2026-12-14',
          changeType: 'initial',
          summary: 'Scheduled inspection window published for Belagavi district.',
          previousSourceUrl: null,
          newSourceUrl: 'https://waterresources.karnataka.gov.in/',
        },
      ],
    },
    editorialExplanation: {
      en: 'Distinct dam sharing the exact name "Surya Reservoir Dam" inside the multi-state Krishna Basin. Always differentiate it from DAM-MH-KRI-101 (Maharashtra) using Dam ID DAM-KA-KRI-204.',
      hi: 'यह बहु-राज्य कृष्णा बेसिन में समान नाम "सूर्या जलाशय बांध" वाला अलग बांध है। इसे DAM-KA-KRI-204 आईडी से पहचानें।',
    },
  },
  {
    id: 'DS-MH-2026-108-R1',
    sourceRecord: {
      damId: 'DAM-MH-KRI-108',
      damName: 'Pravara Feeder Barrage',
      damNameLocalized: { hi: 'प्रवरा फीडर बैराज' },
      authority: 'Water Resources Department, Maharashtra',
      riverBasin: 'Krishna Basin',
      district: 'Sangli',
      state: 'Maharashtra',
      jurisdiction: 'State Water Resources — Maharashtra',
      approvalStatus: 'approved_for_public_release',
      publicReleaseApproved: true,
      noticeCategory: 'routine_maintenance',
      status: 'superseded',
      inspectionDate: '2026-11-28',
      noticeDate: '2026-11-29',
      effectiveDate: '2026-12-01',
      publicationDate: '2026-11-29',
      lastVerifiedDate: '2026-12-02',
      nextScheduledReviewDate: null,
      sourceName: 'Water Resources Department, Maharashtra (Archived URL)',
      sourceUrl: 'https://jalshakti-dowr.gov.in/',
      sourceStatus: 'available',
      officialBulletin: {
        name: 'Central Water Commission (CWC) Basin Bulletin',
        url: 'https://cwc.gov.in/',
        status: 'available',
        issuedAt: '2026-12-01',
      },
      approvedSummary:
        'Original inspection notice with preliminary review dates. Replaced by corrected notice DS-MH-2026-108-R2 after updated publication source link was issued.',
      supersedesNoticeId: null,
      supersededByNoticeId: 'DS-MH-2026-108-R2',
      withdrawalReason: null,
      revisionHistory: [
        {
          revision: 1,
          date: '2026-11-29',
          changeType: 'initial',
          summary: 'Preliminary inspection schedule issued.',
          previousSourceUrl: null,
          newSourceUrl: 'https://jalshakti-dowr.gov.in/',
        },
        {
          revision: 2,
          date: '2026-12-16',
          changeType: 'superseded',
          summary: 'Superseded by corrected notice DS-MH-2026-108-R2 with updated source link.',
          previousSourceUrl: 'https://jalshakti-dowr.gov.in/',
          newSourceUrl: 'https://wrd.maharashtra.gov.in/',
        },
      ],
    },
    editorialExplanation: {
      en: 'Archived for transparency only. Use the newer corrected notice DS-MH-2026-108-R2 instead of this superseded record.',
      hi: 'केवल पारदर्शिता के लिए संग्रहित। इस पुरानी सूचना के बजाय संशोधित सूचना DS-MH-2026-108-R2 देखें।',
    },
  },
  {
    id: 'DS-MH-2026-108-R2',
    sourceRecord: {
      damId: 'DAM-MH-KRI-108',
      damName: 'Pravara Feeder Barrage',
      damNameLocalized: { hi: 'प्रवरा फीडर बैराज' },
      authority: 'Water Resources Department, Maharashtra',
      riverBasin: 'Krishna Basin',
      district: 'Sangli',
      state: 'Maharashtra',
      jurisdiction: 'State Water Resources — Maharashtra',
      approvalStatus: 'approved_for_public_release',
      publicReleaseApproved: true,
      noticeCategory: 'routine_maintenance',
      status: 'corrected',
      inspectionDate: '2026-12-14',
      noticeDate: '2026-12-16',
      effectiveDate: '2026-12-18',
      publicationDate: '2026-12-16',
      lastVerifiedDate: '2026-12-23',
      nextScheduledReviewDate: '2027-01-20',
      sourceName: 'Water Resources Department, Maharashtra (Updated Source)',
      sourceUrl: 'https://wrd.maharashtra.gov.in/',
      sourceStatus: 'available',
      officialBulletin: {
        name: 'Central Water Commission (CWC) Basin Bulletin',
        url: 'https://cwc.gov.in/',
        status: 'available',
        issuedAt: '2026-12-23',
      },
      approvedSummary:
        'Corrected notice replacing DS-MH-2026-108-R1. Clarifies final inspection date and updates the official publication source URL to the state water resources portal.',
      supersedesNoticeId: 'DS-MH-2026-108-R1',
      supersededByNoticeId: null,
      withdrawalReason: null,
      revisionHistory: [
        {
          revision: 1,
          date: '2026-12-16',
          changeType: 'corrected',
          summary: 'Corrected inspection date and updated official publication source URL.',
          previousSourceUrl: 'https://jalshakti-dowr.gov.in/',
          newSourceUrl: 'https://wrd.maharashtra.gov.in/',
        },
        {
          revision: 2,
          date: '2026-12-23',
          changeType: 'source_updated',
          summary: 'Re-verified against CWC basin bulletin reference.',
          previousSourceUrl: 'https://wrd.maharashtra.gov.in/',
          newSourceUrl: 'https://wrd.maharashtra.gov.in/',
        },
      ],
    },
    editorialExplanation: {
      en: 'Demonstrates a corrected notice with full supersession chain and documented source URL change from the archived notice.',
      hi: 'यह संशोधित सूचना पिछली सूचना के प्रतिस्थापन और स्रोत URL परिवर्तन का पूरा इतिहास दिखाती है।',
    },
  },
  {
    id: 'DS-UP-2026-201',
    sourceRecord: {
      damId: 'DAM-UP-GAN-302',
      damName: 'Devbhoomi Canal Regulator',
      damNameLocalized: { hi: 'देवभूमि नहर रेगुलेटर' },
      authority: 'Irrigation & Water Resources Department, Uttar Pradesh',
      riverBasin: 'Ganga Basin',
      district: 'Saharanpur',
      state: 'Uttar Pradesh',
      jurisdiction: 'State Irrigation — Uttar Pradesh',
      approvalStatus: 'approved_for_public_release',
      publicReleaseApproved: true,
      noticeCategory: 'routine_maintenance',
      status: 'active',
      inspectionDate: '2026-12-19',
      noticeDate: '2026-12-20',
      effectiveDate: '2026-12-21',
      publicationDate: '2026-12-20',
      lastVerifiedDate: '2026-12-24',
      nextScheduledReviewDate: '2027-01-10',
      sourceName: 'Irrigation & Water Resources Department, UP (Illustrative)',
      sourceUrl: 'https://irrigation.up.gov.in/',
      sourceStatus: 'available',
      officialBulletin: {
        name: 'NDMA SACHET Alert Portal',
        url: 'https://sachet.ndma.gov.in/',
        status: 'available',
        issuedAt: '2026-12-24',
      },
      approvedSummary:
        'Routine canal regulator inspection notice indicating standard winter maintenance with no planned flood discharge.',
      supersedesNoticeId: null,
      supersededByNoticeId: null,
      withdrawalReason: null,
      revisionHistory: [
        {
          revision: 1,
          date: '2026-12-20',
          changeType: 'initial',
          summary: 'Routine winter inspection notice published.',
          previousSourceUrl: null,
          newSourceUrl: 'https://irrigation.up.gov.in/',
        },
      ],
    },
    editorialExplanation: {
      en: 'Flagged as conflicting with active emergency warning DS-UP-2026-202 on the same Dam ID (DAM-UP-GAN-302). Always follow direct confirmation from DDMA/112 when notices conflict.',
      hi: 'इसी बांध आईडी (DAM-UP-GAN-302) पर सक्रिय आपातकालीन चेतावनी DS-UP-2026-202 के साथ टकराव चिह्नित है। टकराव की स्थिति में सीधे DDMA/112 से पुष्टि करें।',
    },
  },
  {
    id: 'DS-UP-2026-202',
    sourceRecord: {
      damId: 'DAM-UP-GAN-302',
      damName: 'Devbhoomi Canal Regulator',
      damNameLocalized: { hi: 'देवभूमि नहर रेगुलेटर' },
      authority: 'Irrigation & Water Resources Department, Uttar Pradesh',
      riverBasin: 'Ganga Basin',
      district: 'Saharanpur',
      state: 'Uttar Pradesh',
      jurisdiction: 'State Irrigation — Uttar Pradesh',
      approvalStatus: 'approved_for_public_release',
      publicReleaseApproved: true,
      noticeCategory: 'emergency_warning',
      status: 'active',
      inspectionDate: '2026-12-25',
      noticeDate: '2026-12-25',
      effectiveDate: '2026-12-25',
      publicationDate: '2026-12-25',
      lastVerifiedDate: '2026-12-26',
      nextScheduledReviewDate: '2026-12-28',
      sourceName: 'NDMA SACHET / State Disaster Advisory (Illustrative)',
      sourceUrl: 'https://sachet.ndma.gov.in/',
      sourceStatus: 'available',
      officialBulletin: {
        name: 'Central Water Commission (CWC) Flood Information',
        url: 'https://cwc.gov.in/',
        status: 'available',
        issuedAt: '2026-12-26',
      },
      approvedSummary:
        'ILLUSTRATIVE EMERGENCY WARNING: High unseasonal inflow reported downstream of the regulator. Residents near riverbanks should verify live official instructions from the District Disaster Management Authority (1077) or call 112.',
      supersedesNoticeId: null,
      supersededByNoticeId: null,
      withdrawalReason: null,
      revisionHistory: [
        {
          revision: 1,
          date: '2026-12-25',
          changeType: 'initial',
          summary: 'Illustrative emergency advisory published pending field review.',
          previousSourceUrl: null,
          newSourceUrl: 'https://sachet.ndma.gov.in/',
        },
        {
          revision: 2,
          date: '2026-12-26',
          changeType: 'verified',
          summary: 'Re-verified timestamp for demonstration; still conflicts with DS-UP-2026-201.',
          previousSourceUrl: 'https://sachet.ndma.gov.in/',
          newSourceUrl: 'https://sachet.ndma.gov.in/',
        },
      ],
    },
    editorialExplanation: {
      en: 'Demonstrates strict separation of emergency warnings from routine maintenance, plus automatic conflict detection when an active routine notice exists for the same Dam ID.',
      hi: 'यह दर्शाता है कि आपातकालीन चेतावनी को नियमित रखरखाव से अलग कैसे रखा जाता है और टकराव होने पर कैसे चेतावनी दिखाई जाती है।',
    },
  },
  {
    id: 'DS-UP-2026-203',
    sourceRecord: {
      damId: 'DAM-UP-GAN-302',
      damName: 'Devbhoomi Canal Regulator',
      damNameLocalized: { hi: 'देवभूमि नहर रेगुलेटर' },
      authority: 'Irrigation & Water Resources Department, Uttar Pradesh',
      riverBasin: 'Ganga Basin',
      district: 'Saharanpur',
      state: 'Uttar Pradesh',
      jurisdiction: 'State Irrigation — Uttar Pradesh',
      approvalStatus: 'approved_for_public_release',
      publicReleaseApproved: true,
      noticeCategory: 'routine_maintenance',
      status: 'withdrawn',
      inspectionDate: '2026-12-01',
      noticeDate: '2026-12-02',
      effectiveDate: '2026-12-05',
      publicationDate: '2026-12-02',
      lastVerifiedDate: '2026-12-10',
      nextScheduledReviewDate: null,
      sourceName: 'Irrigation & Water Resources Department, UP (Withdrawn Notice)',
      sourceUrl: 'https://irrigation.up.gov.in/',
      sourceStatus: 'available',
      officialBulletin: {
        name: 'Central Water Commission (CWC) Basin Bulletin',
        url: 'https://cwc.gov.in/',
        status: 'available',
        issuedAt: '2026-12-10',
      },
      approvedSummary:
        'Withdrawn sample maintenance closure notice. Issued due to a scheduling error and formally cancelled by the authority before taking effect.',
      supersedesNoticeId: null,
      supersededByNoticeId: null,
      withdrawalReason:
        'Withdrawn by issuing division due to clerical date mismatch; residents must not rely on this cancelled schedule.',
      revisionHistory: [
        {
          revision: 1,
          date: '2026-12-02',
          changeType: 'initial',
          summary: 'Maintenance notice published.',
          previousSourceUrl: null,
          newSourceUrl: 'https://irrigation.up.gov.in/',
        },
        {
          revision: 2,
          date: '2026-12-04',
          changeType: 'withdrawn',
          summary: 'Formally withdrawn due to clerical date mismatch.',
          previousSourceUrl: 'https://irrigation.up.gov.in/',
          newSourceUrl: 'https://irrigation.up.gov.in/',
        },
      ],
    },
    editorialExplanation: {
      en: 'Kept visible in the history archive solely so residents who saw an earlier forwarded copy can confirm it was officially withdrawn.',
      hi: 'यह केवल इसलिए इतिहास में रखा गया है ताकि पहले भेजे गए संदेश की पुष्टि की जा सके कि यह सूचना वापस ले ली गई थी।',
    },
  },
  {
    id: 'DS-PB-2026-405',
    sourceRecord: {
      damId: 'DAM-PB-SAT-405',
      damName: 'Shivalik Storage Dam',
      damNameLocalized: { hi: 'शिवालिक स्टोरेज बांध' },
      authority: 'Department of Water Resources, Punjab',
      riverBasin: 'Satluj Basin',
      district: 'Rupnagar',
      state: 'Punjab',
      jurisdiction: 'State Water Resources — Punjab',
      approvalStatus: 'approved_for_public_release',
      publicReleaseApproved: true,
      noticeCategory: 'routine_maintenance',
      status: 'active',
      inspectionDate: '2026-10-12',
      noticeDate: '2026-10-14',
      effectiveDate: '2026-10-20',
      publicationDate: '2026-10-14',
      lastVerifiedDate: '2026-10-18',
      nextScheduledReviewDate: '2026-11-18',
      sourceName: 'Department of Water Resources, Punjab (Illustrative)',
      sourceUrl: 'https://irrigation.punjab.gov.in/',
      sourceStatus: 'unavailable',
      officialBulletin: {
        name: 'State Reservoir Bulletin Feed',
        url: null,
        status: 'unavailable',
        issuedAt: null,
      },
      approvedSummary:
        'Older post-monsoon inspection notice. Official state bulletin endpoint is currently unavailable; re-verify directly with the parent water resources department.',
      supersedesNoticeId: null,
      supersededByNoticeId: null,
      withdrawalReason: null,
      revisionHistory: [
        {
          revision: 1,
          date: '2026-10-14',
          changeType: 'initial',
          summary: 'Post-monsoon inspection notice published.',
          previousSourceUrl: null,
          newSourceUrl: 'https://irrigation.punjab.gov.in/',
        },
        {
          revision: 2,
          date: '2026-12-15',
          changeType: 'source_updated',
          summary: 'Automated link check flagged the bulletin endpoint as unavailable.',
          previousSourceUrl: 'https://irrigation.punjab.gov.in/',
          newSourceUrl: 'https://irrigation.punjab.gov.in/',
        },
      ],
    },
    editorialExplanation: {
      en: 'Demonstrates stale-data warning (>30 days since last verification) paired with an unavailable official bulletin source and clear recovery instructions.',
      hi: 'यह 30 दिन से पुरानी सूचना की चेतावनी और अनुपलब्ध बुलेटिन स्रोत की पुनर्प्राप्ति सलाह को दर्शाता है।',
    },
  },
  {
    id: 'DS-UP-2026-309',
    sourceRecord: {
      damId: 'DAM-UP-GAN-309',
      damName: 'Vindhya Flood Cushion Weir',
      damNameLocalized: { hi: 'विंध्य बाढ़ कुशन वियर' },
      authority: 'Irrigation & Water Resources Department, Uttar Pradesh',
      riverBasin: 'Ganga Basin',
      district: 'Mirzapur',
      state: 'Uttar Pradesh',
      jurisdiction: 'State Irrigation — Uttar Pradesh',
      approvalStatus: 'approved_for_public_release',
      publicReleaseApproved: true,
      noticeCategory: 'emergency_warning',
      status: 'active',
      inspectionDate: '2026-12-26',
      noticeDate: '2026-12-26',
      effectiveDate: '2026-12-26',
      publicationDate: '2026-12-26',
      lastVerifiedDate: '2026-12-26',
      nextScheduledReviewDate: '2026-12-27',
      sourceName: 'Central Water Commission / NDMA SACHET (Illustrative)',
      sourceUrl: 'https://sachet.ndma.gov.in/',
      sourceStatus: 'available',
      officialBulletin: {
        name: 'Central Water Commission (CWC) Flood Forecasting Portal',
        url: 'https://cwc.gov.in/',
        status: 'available',
        issuedAt: '2026-12-26',
      },
      approvedSummary:
        'ILLUSTRATIVE EMERGENCY WARNING: Downstream alert issued for riverbank settlements due to elevated upstream inflow. Confirm current status with official DDMA updates or dial 112.',
      supersedesNoticeId: null,
      supersededByNoticeId: null,
      withdrawalReason: null,
      revisionHistory: [
        {
          revision: 1,
          date: '2026-12-26',
          changeType: 'initial',
          summary: 'Emergency warning logged for demonstration.',
          previousSourceUrl: null,
          newSourceUrl: 'https://sachet.ndma.gov.in/',
        },
      ],
    },
    editorialExplanation: {
      en: 'Example of a fresh, non-conflicting emergency warning displayed in the dedicated Emergency Warnings section separate from routine maintenance.',
      hi: 'यह एक स्पष्ट आपातकालीन चेतावनी का उदाहरण है जो नियमित रखरखाव से अलग अनुभाग में दिखाई जाती है।',
    },
  },
  {
    id: 'DS-INT-2026-999',
    sourceRecord: {
      damId: 'DAM-INTERNAL-999',
      damName: 'Unapproved Internal Draft Dam',
      authority: 'Internal Review Draft',
      riverBasin: 'Krishna Basin',
      district: 'Pune',
      state: 'Maharashtra',
      jurisdiction: 'Internal Draft — Do Not Publish',
      approvalStatus: 'internal_only',
      publicReleaseApproved: false,
      noticeCategory: 'routine_maintenance',
      status: 'active',
      inspectionDate: '2026-12-20',
      noticeDate: '2026-12-20',
      effectiveDate: '2026-12-21',
      publicationDate: '2026-12-20',
      lastVerifiedDate: '2026-12-20',
      sourceName: 'Internal Draft',
      sourceUrl: 'https://jalshakti-dowr.gov.in/',
      sourceStatus: 'available',
      officialBulletin: null,
      approvedSummary:
        'Internal inspection note not approved for public release. SCADA password test1234 and seepage coordinate near gallery 4.',
      supersedesNoticeId: null,
      supersededByNoticeId: null,
      withdrawalReason: null,
      revisionHistory: [],
    },
    editorialExplanation: {
      en: 'Must never appear in the public directory because approvalStatus is internal_only and publicReleaseApproved is false.',
      hi: 'यह रिकॉर्ड सार्वजनिक निर्देशिका में कभी दिखाई नहीं देना चाहिए।',
    },
  },
];
