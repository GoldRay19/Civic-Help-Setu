/**
 * Bilingual plain-language interface copy (English & Hindi) for the
 * District Child Nutrition Centre Coverage, Growth Monitoring
 * and Referral Follow-Up Dashboard (#5797).
 *
 * Official record text that has not been formally translated stays in English
 * and displays an explicit honesty notice rather than unreviewed auto-translation.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Public Health & Child Nutrition Transparency',
    badge: 'Non-Government Guide',
    title: 'District Child Nutrition Centre Coverage, Growth Monitoring & Referral Follow-Up Dashboard',
    subtitle:
      'Explore posted Anganwadi nutrition coverage, growth-monitoring schedules, official notice history, and safe referral follow-up steps within your exact rural block or urban municipal authority.',
    disclaimerTitle: 'Important Boundary: Information & Navigation Aid Only',
    disclaimerBody:
      'Civic Help Setu does not operate Anganwadi Centres, diagnose child growth, verify individual government records, approve applications, submit official grievances, or connect live to Poshan Tracker or NRC beds. Sample district records shown here are clearly marked illustrative snapshots.',
    untranslatedNotice:
      'Some authority-specific record details and circular titles remain in English to preserve original official wording.',
    emergencyHeading: 'Urgent Child or Maternal Health Warning?',
    emergencyBody:
      'Do not wait for a routine Anganwadi session or dashboard update. For severe illness, breathing trouble, refusal to feed, or emergencies, contact official 24x7 help immediately:',
    unavailableLabel: 'Unavailable in public source',
    lowBandwidthOn: 'Compact / Low-Bandwidth View On',
    lowBandwidthOff: 'Compact / Low-Bandwidth View',
    printButton: 'Print Citizen Brief',
    exportJson: 'Download JSON',
    exportCsv: 'Download CSV',
    clearDataButton: 'Clear Local Data',
    offlineBanner:
      'You appear to be offline or on a restricted connection. Cached reference guidance and local drafts remain readable, but official external links require network access.',
    resumeTitle: 'Resume your interrupted follow-up draft?',
    resumeAction: 'Resume draft',
    discardAction: 'Discard saved draft',
    tabs: {
      overview: 'Overview & Boundaries',
      directory: 'Centre Index',
      workflow: 'Follow-Up Wizard',
      provenance: 'Notices & Compare',
      history: 'Event History',
      review: 'Admin Review Queue',
    },
    statusLabels: {
      verified: 'Verified (Fresh)',
      partial: 'Partial / Incomplete',
      stale: 'Stale (>180 days)',
      conflicting: 'Conflicting Sources',
      unverified: 'Awaiting Verification',
      unavailable: 'Unavailable',
    },
    capabilityLabels: {
      growth_monitoring: 'Growth Monitoring',
      vhsnd_convergence: 'VHSND Joint Day',
      nrc_referral_link: 'NRC Referral Link',
      sam_mam_screening_info: 'Screening Info',
      nutrition_counselling: 'Nutrition Counselling',
      take_home_ration_info: 'THR / Nutrition Info',
    },
    noticeStatusLabels: {
      active: 'Active',
      superseded: 'Superseded',
      withdrawn: 'Withdrawn',
    },
    dataKindLabels: {
      official_reference: 'Official National Reference',
      illustrative_demo: 'Illustrative Demo Snapshot',
    },
    roleLabels: {
      citizen: 'Citizen (Read-Only)',
      contributor: 'Contributor (Submit Public Info)',
      reviewer: 'Reviewer (Validate & Flag Duplicates)',
      admin: 'Admin (Approve to Local Overlay)',
    },
    reviewStatusLabels: {
      pending_review: 'Pending Review',
      needs_evidence: 'Needs Official Source',
      duplicate_flagged: 'Duplicate Flagged',
      approved_local: 'Approved (Local Session)',
      rejected: 'Rejected',
    },
    purposeLabels: {
      coverage_check: 'Check centre coverage & schedule',
      routine_growth_monitoring: 'Prepare for routine growth monitoring',
      missed_session_followup: 'Follow up on a missed session',
      referral_pathway_followup: 'Follow up on a PHC / NRC referral pathway',
    },
    submissionCategoryLabels: {
      schedule_update: 'Growth-monitoring / VHSND schedule update',
      office_contact_correction: 'Responsible office hours or link correction',
      referral_link_update: 'PHC / RBSK / NRC referral link update',
      notice_superseded_or_withdrawn: 'Superseded or withdrawn notice alert',
      missing_centre_listing: 'Missing public centre listing',
    },
  },
  hi: {
    eyebrow: 'जन स्वास्थ्य एवं बाल पोषण पारदर्शिता',
    badge: 'गैर-सरकारी मार्गदर्शिका',
    title: 'जिला बाल पोषण केंद्र कवरेज, वृद्धि निगरानी और रेफरल फॉलो-अप डैशबोर्ड',
    subtitle:
      'अपने सटीक ग्रामीण ब्लॉक या शहरी नगर निकाय क्षेत्र के भीतर आंगनवाड़ी केंद्र कवरेज, वृद्धि निगरानी समय-सारणी, आधिकारिक नोटिस इतिहास और सुरक्षित रेफरल फॉलो-अप चरण देखें।',
    disclaimerTitle: 'महत्वपूर्ण सीमा: केवल सूचना एवं मार्गदर्शन सहायता',
    disclaimerBody:
      'Civic Help Setu आंगनवाड़ी केंद्र संचालित नहीं करता, किसी बच्चे की चिकित्सकीय जांच या निदान नहीं करता, सरकारी रिकॉर्ड सत्यापित नहीं करता, आवेदन स्वीकृत नहीं करता और न ही Poshan Tracker या NRC बेड की लाइव स्थिति दिखाता है। नमूना जिला रिकॉर्ड स्पष्ट रूप से डेमो के रूप में चिह्नित हैं।',
    untranslatedNotice:
      'मूल आधिकारिक शब्दों की सटीकता बनाए रखने के लिए कुछ रिकॉर्ड विवरण और परिपत्र शीर्षक अंग्रेज़ी में दिखाए गए हैं।',
    emergencyHeading: 'तत्काल बाल या मातृ स्वास्थ्य आपातस्थिति?',
    emergencyBody:
      'नियमित आंगनवाड़ी सत्र या डैशबोर्ड अपडेट की प्रतीक्षा न करें। गंभीर बीमारी, सांस लेने में तकलीफ या आपातस्थिति में तुरंत 24x7 आधिकारिक हेल्पलाइन पर संपर्क करें:',
    unavailableLabel: 'सार्वजनिक स्रोत में उपलब्ध नहीं',
    lowBandwidthOn: 'कम-बैंडविड्थ संक्षिप्त दृश्य चालू',
    lowBandwidthOff: 'कम-बैंडविड्थ संक्षिप्त दृश्य',
    printButton: 'नागरिक सारांश प्रिंट करें',
    exportJson: 'JSON डाउनलोड करें',
    exportCsv: 'CSV डाउनलोड करें',
    clearDataButton: 'स्थानीय डेटा हटाएं',
    offlineBanner:
      'आप ऑफ़लाइन या कमजोर नेटवर्क पर प्रतीत होते हैं। पहले से लोड मार्गदर्शिका और स्थानीय ड्राफ्ट उपलब्ध हैं, पर बाहरी आधिकारिक लिंक के लिए इंटरनेट आवश्यक है।',
    resumeTitle: 'क्या आप अधूरा फॉलो-अप ड्राफ्ट फिर से खोलना चाहते हैं?',
    resumeAction: 'ड्राफ्ट जारी रखें',
    discardAction: 'ड्राफ्ट हटाएं',
    tabs: {
      overview: 'सारांश व सीमाएं',
      directory: 'केंद्र सूची',
      workflow: 'फॉलो-अप विज़ार्ड',
      provenance: 'नोटिस व तुलना',
      history: 'घटना इतिहास',
      review: 'समीक्षा कतार',
    },
    statusLabels: {
      verified: 'सत्यापित (ताज़ा)',
      partial: 'आंशिक / अधूरा',
      stale: 'पुराना (>180 दिन)',
      conflicting: 'परस्पर विरोधी स्रोत',
      unverified: 'सत्यापन प्रतीक्षित',
      unavailable: 'अनुपलब्ध',
    },
    capabilityLabels: {
      growth_monitoring: 'वृद्धि निगरानी',
      vhsnd_convergence: 'VHSND संयुक्त दिवस',
      nrc_referral_link: 'NRC रेफरल लिंक',
      sam_mam_screening_info: 'स्क्रीनिंग जानकारी',
      nutrition_counselling: 'पोषण परामर्श',
      take_home_ration_info: 'THR / पोषण जानकारी',
    },
    noticeStatusLabels: {
      active: 'सक्रिय',
      superseded: 'प्रतिस्थापित (पुराना)',
      withdrawn: 'वापस लिया गया',
    },
    dataKindLabels: {
      official_reference: 'आधिकारिक राष्ट्रीय संदर्भ',
      illustrative_demo: 'नमूना डेमो स्नैपशॉट',
    },
    roleLabels: {
      citizen: 'नागरिक (केवल पढ़ें)',
      contributor: 'योगदानकर्ता (सार्वजनिक सूचना भेजें)',
      reviewer: 'समीक्षक (जांच व डुप्लिकेट पहचान)',
      admin: 'प्रशासक (स्थानीय ओवरले स्वीकृति)',
    },
    reviewStatusLabels: {
      pending_review: 'समीक्षा लंबित',
      needs_evidence: 'आधिकारिक स्रोत आवश्यक',
      duplicate_flagged: 'संभावित डुप्लिकेट',
      approved_local: 'स्वीकृत (स्थानीय सत्र)',
      rejected: 'अस्वीकृत',
    },
    purposeLabels: {
      coverage_check: 'केंद्र कवरेज व समय-सारणी देखें',
      routine_growth_monitoring: 'नियमित वृद्धि निगरानी की तैयारी',
      missed_session_followup: 'छूटे हुए सत्र का फॉलो-अप',
      referral_pathway_followup: 'PHC / NRC रेफरल मार्ग का फॉलो-अप',
    },
    submissionCategoryLabels: {
      schedule_update: 'वृद्धि निगरानी / VHSND समय-सारणी अपडेट',
      office_contact_correction: 'ज़िम्मेदार कार्यालय समय या लिंक सुधार',
      referral_link_update: 'PHC / RBSK / NRC रेफरल लिंक अपडेट',
      notice_superseded_or_withdrawn: 'प्रतिस्थापित या वापस लिए गए नोटिस की सूचना',
      missing_centre_listing: 'छूटा हुआ सार्वजनिक केंद्र विवरण',
    },
  },
});

export function getCopy(language) {
  return UI_COPY[language] || UI_COPY.en;
}
