import PermitNotices from '../../features/permitNotices/PermitNotices';
import { useContext, useState } from 'react';
import { LanguageContext } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import {
  GROUNDWATER_RECORDS,
  REVIEW_REASONS,
  SERVICE_CATEGORIES,
  lookupJurisdiction,
} from './catalog.js';
import {
  BLANK_DRAFT,
  CATEGORY_CHECKLISTS,
  CONFIDENCE_STATES,
  PROCESS_STAGES,
  buildSummary,
  freshness,
  offlineFile,
  restoreDraft,
  validateDraft,
} from './draft.js';
import ReviewQueue from './ReviewQueue.jsx';
import './groundwater.css';

const ENDPOINT = '/api/groundwater-reviews';

const LANG_OPTIONS = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'ta', label: 'தமிழ்' },
];

const COPY = {
  kicker: {
    en: 'Groundwater & Borewell Compliance · Issue #3839',
    hi: 'भूजल और बोरवेल अनुपालन · अंक #3839',
    bn: 'ভূগর্ভস্থ জল ও বোরওয়েল নিয়মাবলী · #3839',
    ta: 'நிலத்தடி நீர் & ஆழ்துளைக் கிணறு இணக்கம் · #3839',
  },
  title: {
    en: 'Groundwater Extraction Permission & Borewell Compliance Explainer',
    hi: 'भूजल निकासी अनुमति और बोरवेल अनुपालन मार्गदर्शक',
    bn: 'ভূগর্ভস্থ জল উত্তোলন অনুমতি ও বোরওয়েল নির্দেশিকা',
    ta: 'நிலத்தடி நீர் எடுப்பு அனுமதி மற்றும் ஆழ்துளைக் கிணறு வழிகாட்டி',
  },
  subtitle: {
    en: 'Compare state and central groundwater authorities, zone notices, permission and renewal pathways, and track your private preparation notes offline.',
    hi: 'राज्य और केंद्रीय भूजल प्राधिकरण, प्रतिबंधित क्षेत्र सूचनाएँ, अनुमति और नवीनीकरण प्रक्रियाएँ देखें तथा अपने निजी नोट्स ऑफ़लाइन सहेजें।',
    bn: 'রাজ্য ও কেন্দ্রীয় ভূগর্ভস্থ জল কর্তৃপক্ষ, নিষেধাজ্ঞা বিজ্ঞপ্তি এবং অনুমতির ধাপ তুলনা করুন এবং আপনার ব্যক্তিগত নোট অফলাইনে রাখুন।',
    ta: 'மாநில மற்றும் மத்திய நிலத்தடி நீர் ஆணையங்கள், கட்டுப்பாட்டு அறிவிப்புகள் மற்றும் அனுமதி நிலைகளை ஒப்பிட்டு தனிப்பட்ட குறிப்புகளை ஆஃப்லைனில் சேமிக்கவும்.',
  },
  nonInference: {
    en: 'Non-determination safeguard: This workspace never infers a violation, borewell legality, domestic exemption, NOC eligibility, or environmental compensation from incomplete, offline, or unverified records.',
    hi: 'गैर-निष्कर्ष सुरक्षा: यह उपकरण अधूरे, ऑफ़लाइन या अपुष्ट विवरण से किसी उल्लंघन, बोरवेल वैधता, छूट, NOC पात्रता या मुआवज़े का अनुमान नहीं लगाता।',
    bn: 'সতর্কতা: অসম্পূর্ণ, অফলাইন বা অযাচাইকৃত তথ্য থেকে কোনো লঙ্ঘন, বৈধতা, ছাড় বা জরিমানা অনুমান করা হয় না।',
    ta: 'முக்கிய அறிவிப்பு: முழுமையற்ற அல்லது ஆஃப்லைன் தகவலில் இருந்து விதிமீறல், சட்டப்பூர்வ நிலை, விலக்கு அல்லது இழப்பீடு தீர்மானிக்கப்படாது.',
  },
};

const LABELS = {
  domestic_exempt_check: {
    en: 'Domestic / Household Exemption Check',
    hi: 'घरेलू / पारिवारिक छूट जाँच',
    bn: 'ঘরোয়া ছাড় যাচাই',
    ta: 'வீட்டுப் பயன்பாட்டு விலக்கு சரிபார்ப்பு',
  },
  new_borewell_noc: {
    en: 'New Borewell / Extraction NOC',
    hi: 'नया बोरवेल / निकासी NOC',
    bn: 'নতুন বোরওয়েল / উত্তোলন NOC',
    ta: 'புதிய ஆழ்துளைக் கிணறு / நீரெடுப்பு NOC',
  },
  renewal_expansion: {
    en: 'NOC Renewal or Expansion',
    hi: 'NOC नवीनीकरण या विस्तार',
    bn: 'NOC নবায়ন বা সম্প্রসারণ',
    ta: 'NOC புதுப்பித்தல் அல்லது விரிவாக்கம்',
  },
  drilling_rig_registration: {
    en: 'Drilling Rig & Agency Verification',
    hi: 'ड्रिलिंग रिग एवं एजेंसी सत्यापन',
    bn: 'ড্রিলিং রিগ ও সংস্থা যাচাই',
    ta: 'துளையிடும் இயந்திரம் & முகவர் சரிபார்ப்பு',
  },
  telemetry_compliance: {
    en: 'Flow Meter / Piezometer / RWH Compliance',
    hi: 'फ्लो मीटर / पीजोमीटर / वर्षा जल संचयन अनुपालन',
    bn: 'ফ্লো-মিটার / পিজোমিটার / বৃষ্টির জল সংরক্ষণ',
    ta: 'ஓட்ட மீட்டர் / பீசோமீட்டர் / மழைநீர் இணக்கம்',
  },
  prepare: {
    en: '1. Preparing documents',
    hi: '1. दस्तावेज़ तैयारी',
    bn: '১. নথি প্রস্তুতি',
    ta: '1. ஆவணத் தயாரிப்பு',
  },
  verify_sources: {
    en: '2. Checking zone & official notices',
    hi: '2. क्षेत्र और आधिकारिक सूचना जाँच',
    bn: '২. এলাকা ও বিজ্ঞপ্তি যাচাই',
    ta: '2. மண்டலம் & அறிவிப்பு சரிபார்ப்பு',
  },
  application_submitted: {
    en: '3. Application submitted on official portal',
    hi: '3. आधिकारिक पोर्टल पर आवेदन जमा',
    bn: '৩. সরকারি পোর্টালে আবেদন জমা',
    ta: '3. அதிகாரப்பூர்வ தளத்தில் விண்ணப்பம்',
  },
  query_inspection: {
    en: '4. Authority query / inspection',
    hi: '4. प्राधिकरण प्रश्न / निरीक्षण',
    bn: '৪. দপ্তরের প্রশ্ন / পরিদর্শন',
    ta: '4. ஆணைய விசாரணை / ஆய்வு',
  },
  compliance_monitoring: {
    en: '5. Post-NOC metering & RWH compliance',
    hi: '5. NOC के बाद मीटर व वर्षा जल अनुपालन',
    bn: '৫. NOC পরবর্তী মিটার ও সংরক্ষণ',
    ta: '5. அனுமதிக்குப் பின் மீட்டர் & மழைநீர் இணக்கம்',
  },
  closed: {
    en: '6. Closed by me',
    hi: '6. मेरे द्वारा बंद',
    bn: '৬. আমার দ্বারা সমাপ্ত',
    ta: '6. என்னால் முடிக்கப்பட்டது',
  },
  unknown: {
    en: 'Not yet checked against official portal',
    hi: 'आधिकारिक पोर्टल से जाँच बाकी',
    bn: 'পোর্টালে এখনো যাচাই হয়নি',
    ta: 'அதிகாரப்பூர்வ தளத்தில் இன்னும் பார்க்கவில்லை',
  },
  compared_by_me: {
    en: 'Compared by me against dated notice',
    hi: 'मैंने दिनांकित सूचना से मिलान किया',
    bn: 'আমি বিজ্ঞপ্তির সাথে মিলিয়ে দেখেছি',
    ta: 'தேதியிட்ட அறிவிப்புடன் ஒப்பிட்டுப் பார்த்தேன்',
  },
  ambiguous_zone: {
    en: 'Zone / block boundary uncertain',
    hi: 'क्षेत्र / ब्लॉक सीमा अनिश्चित',
    bn: 'এলাকা বা ব্লকের সীমানা অনিশ্চিত',
    ta: 'மண்டல எல்லை தெளிவாக இல்லை',
  },
  lookup_failed: {
    en: 'Portal lookup failed or unavailable',
    hi: 'पोर्टल खोज विफल या अनुपलब्ध',
    bn: 'পোর্টাল অনুসন্ধান ব্যর্থ বা অনুপলব্ধ',
    ta: 'இணையதள தேடல் தோல்வி அல்லது கிடைக்கவில்லை',
  },
  conflicting_sources: {
    en: 'Official notices appear conflicting',
    hi: 'आधिकारिक सूचनाएँ परस्पर विरोधी हैं',
    bn: 'সরকারি বিজ্ঞপ্তিতে অসঙ্গতি রয়েছে',
    ta: 'அதிகாரப்பூர்வ அறிவிப்புகள் முரண்படுகின்றன',
  },
  location: {
    en: 'Location or assessment unit ambiguity',
    hi: 'स्थान या आकलन इकाई अस्पष्ट',
    bn: 'স্থান বা ইউনিট অস্পষ্ট',
    ta: 'இடம் அல்லது மண்டலத் தெளிவின்மை',
  },
  correction: {
    en: 'Authority, portal, or rule correction needed',
    hi: 'प्राधिकरण, पोर्टल या नियम सुधार आवश्यक',
    bn: 'কর্তৃপক্ষ বা পোর্টাল সংশোধন প্রয়োজন',
    ta: 'ஆணையம் அல்லது விதி திருத்தம் தேவை',
  },
  conflict: {
    en: 'Conflicting official circulars or dates',
    hi: 'परस्पर विरोधी आधिकारिक परिपत्र या तिथियाँ',
    bn: 'পরস্পরবিরোধী সরকারি বিজ্ঞপ্তি',
    ta: 'முரண்படும் அரசாணைகள் அல்லது தேதிகள்',
  },
};

function labelFor(key, lang) {
  return LABELS[key]?.[lang] || LABELS[key]?.en || key;
}

function CaseTracker({ record, lang, offline }) {
  const [draft, setDraft] = useState(BLANK_DRAFT);
  const [reason, setReason] = useState('location');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const t = (en, hi, bn = en, ta = en) => ({ en, hi, bn, ta })[lang] || en;
  const freshState = freshness(record);
  const checklistItems = CATEGORY_CHECKLISTS[draft.category]?.[lang] || CATEGORY_CHECKLISTS[draft.category]?.en || [];
  const validationError = validateDraft(draft);
  const categorySupported = record.supportedCategories.includes(draft.category);

  function updateDraft(patch) {
    setDraft((prev) => ({ ...prev, ...patch }));
    setConsent(false);
    setStatusMessage('');
  }

  function downloadFile(isPrivateJson) {
    try {
      const text = isPrivateJson
        ? offlineFile(record, draft)
        : buildSummary(record, draft, checklistItems);
      const link = document.createElement('a');
      link.download = isPrivateJson ? 'groundwater-private-draft.json' : 'groundwater-compliance-summary.txt';
      link.href = URL.createObjectURL(
        new Blob([text], { type: isPrivateJson ? 'application/json' : 'text/plain;charset=utf-8' }),
      );
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      setStatusMessage(
        isPrivateJson
          ? t('Private offline draft downloaded.', 'निजी ऑफ़लाइन मसौदा डाउनलोड हुआ।')
          : t('Plain-text summary downloaded without private notes or coordinates.', 'निजी नोट्स और निर्देशांक के बिना सार डाउनलोड हुआ।'),
      );
    } catch {
      setStatusMessage(t('Fix validation errors before downloading.', 'डाउनलोड से पहले त्रुटियाँ सुधारें।'));
    }
  }

  async function handleRestore(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 16384 || !/\.json$/i.test(file.name)) throw new Error('Unsupported file');
      const result = restoreDraft(await file.text(), record);
      setDraft(result.draft);
      setReason('location');
      setConsent(false);
      setStatusMessage(
        result.changed
          ? t(
              'Official source changed since draft was saved. Checklist, confidence, and stage reset for re-verification.',
              'मसौदा सहेजने के बाद आधिकारिक स्रोत बदल गया है। पुनः जाँच के लिए सूची और स्थिति रीसेट की गई है।',
            )
          : t('Private offline draft restored.', 'निजी ऑफ़लाइन मसौदा बहाल हुआ।'),
      );
    } catch {
      setStatusMessage(t('Invalid draft file or different groundwater unit.', 'अमान्य फ़ाइल या अलग भूजल इकाई।'));
    } finally {
      setBusy(false);
    }
  }

  async function submitReview() {
    if (!consent || offline || busy) return;
    setBusy(true);
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recordId: record.id,
          revision: record.revision,
          category: draft.category,
          reason,
          consent: true,
        }),
      });
      if (res.status === 204) {
        setStatusMessage(t('Queued for human review only. Official records are not altered.', 'केवल मानवीय समीक्षा के लिए भेजा गया। आधिकारिक रिकॉर्ड नहीं बदले हैं।'));
      } else if (res.status === 409) {
        setStatusMessage(t('A review request for this source revision and reason is already recorded.', 'इस स्रोत संस्करण और कारण के लिए समीक्षा पहले से दर्ज है।'));
      } else {
        throw new Error('Request failed');
      }
    } catch {
      setStatusMessage(
        t(
          'Review request unconfirmed. No automatic retry — save your offline draft before retrying.',
          'समीक्षा अनुरोध की पुष्टि नहीं हुई। स्वतः पुनः प्रयास नहीं होगा — अपना मसौदा सहेजें।',
        ),
      );
    } finally {
      setConsent(false);
      setBusy(false);
    }
  }

  const validationTexts = {
    point: t(
      'Enter both latitude (±90) and longitude (±180) up to 6 decimals, or leave both blank.',
      'अक्षांश (±90) और देशांतर (±180) दोनों 6 दशमलव तक दें, या दोनों खाली छोड़ें।',
    ),
    date: t(
      'Enter a valid non-future calendar date (YYYY-MM-DD).',
      'सही गैर-भविष्य की तारीख (YYYY-MM-DD) लिखें।',
    ),
    sensitive: t(
      'Remove credentials, OTPs, Aadhaar/PAN, phone numbers, emails, biometrics, or long ID numbers.',
      'पासवर्ड, OTP, आधार/पैन, फोन, ईमेल, बायोमेट्रिक या लंबी पहचान संख्या हटाएँ।',
    ),
    invalid: t('Check selected category, stage, or checklist values.', 'चुनी गई श्रेणी या चरण जाँचें।'),
  };

  return (
    <>
      <section className="gw-panel gw-panel-official" data-origin="official_record" aria-labelledby="gw-official-heading">
        <div className="gw-badges">
          <span className="gw-badge gw-badge-official">
            {t('Official Verified Reference', 'आधिकारिक सत्यापित संदर्भ')}
          </span>
          <span className={`gw-badge ${freshState === 'fresh' ? 'gw-badge-official' : 'gw-badge-stale'}`}>
            {t('Source freshness:', 'स्रोत ताज़गी:')} {freshState}
          </span>
          {record.restrictedArea && (
            <span className="gw-badge gw-badge-warn">
              {t('Restricted / Notified Zone Notice', 'प्रतिबंधित / अधिसूचित क्षेत्र सूचना')}
            </span>
          )}
        </div>

        <h2 id="gw-official-heading">
          {record.name} · {record.district}, {record.state}
        </h2>
        <p>
          <strong>{t('Responsible authority:', 'जिम्मेदार प्राधिकरण:')}</strong> {record.authority}
        </p>
        <p>
          <strong>{t('Assessment zone classification:', 'क्षेत्र वर्गीकरण:')}</strong> {record.zoneStatus} ·{' '}
          <strong>{t('Source date:', 'स्रोत तिथि:')}</strong> {record.sourceDate || 'unknown'} ·{' '}
          <strong>{t('Last verified:', 'अंतिम सत्यापन:')}</strong> {record.lastVerified || 'unknown'} ·{' '}
          <strong>{t('Revision:', 'संस्करण:')}</strong> {record.revision}
        </p>
        <p>
          <strong>{t('Validity period:', 'वैधता अवधि:')}</strong>{' '}
          {record.validFrom || t('unknown', 'अज्ञात')} / {record.validTo || t('unknown', 'अज्ञात')} ·{' '}
          <strong>{t('Renewal check window:', 'नवीनीकरण अवधि:')}</strong>{' '}
          {record.renewalWindowDays ? `${record.renewalWindowDays} days before expiry` : t('unknown', 'अज्ञात')}
        </p>

        {freshState !== 'fresh' && (
          <div className="gw-alert gw-alert-danger" role="alert">
            {t(
              'Source information is aging, stale, expired, or has unknown dates. Confirm current rules directly on the official authority portal before acting.',
              'स्रोत जानकारी पुरानी, समाप्त या अज्ञात तिथि की है। किसी भी कार्रवाई से पहले आधिकारिक पोर्टल पर पुष्टि करें।',
            )}
          </div>
        )}

        {record.restrictedNotice && (
          <div className="gw-alert" role="note">
            <strong>{t('Area notice:', 'क्षेत्र सूचना:')}</strong> {record.restrictedNotice}
          </div>
        )}

        {record.hasConflict && (
          <div className="gw-alert gw-alert-danger" role="alert">
            <strong>{t('Conflicting or amended official sources:', 'विरोधी या संशोधित आधिकारिक स्रोत:')}</strong>{' '}
            {record.conflictNote}
          </div>
        )}

        <ul>
          <li>
            <a href={record.portalUrl} target="_blank" rel="noreferrer">
              {t('Official permission & application portal', 'आधिकारिक अनुमति एवं आवेदन पोर्टल')}
            </a>
          </li>
          <li>
            <a href={record.noticeUrl} target="_blank" rel="noreferrer">
              {t('Official notice / guidelines document', 'आधिकारिक सूचना / दिशानिर्देश')} ({record.sourceTitle})
            </a>
          </li>
          <li>
            <a href={record.registryUrl} target="_blank" rel="noreferrer">
              {t('CGWB / official assessment registry', 'CGWB / आधिकारिक आकलन रजिस्ट्री')}
            </a>
          </li>
        </ul>
      </section>

      <section className="gw-panel gw-panel-citizen" data-origin="citizen_observation" aria-labelledby="gw-citizen-heading">
        <div className="gw-badges">
          <span className="gw-badge gw-badge-citizen">
            {t('Citizen Observation & Private Tracker (Unverified)', 'नागरिक अवलोकन एवं निजी ट्रैकर (अपुष्ट)')}
          </span>
        </div>
        <h2 id="gw-citizen-heading">
          {t('Pathway checklist, private case notes & status tracker', 'प्रक्रिया चेकलिस्ट, निजी नोट्स और स्थिति ट्रैकर')}
        </h2>
        <p className="gw-muted">
          {t(
            'Notes remain in page memory only and clear when you switch jurisdiction, switch account, or leave. Save a private offline JSON file before leaving if needed.',
            'नोट्स केवल पेज मेमोरी में रहते हैं और क्षेत्र या खाता बदलने पर हट जाते हैं। आवश्यकता होने पर निजी JSON मसौदा सहेजें।',
          )}
        </p>

        <fieldset disabled={busy}>
          <legend>{t('1. Service category & plain-language checklist', '1. सेवा श्रेणी और प्रक्रिया चेकलिस्ट')}</legend>
          <label>
            {t('Groundwater service category', 'भूजल सेवा श्रेणी')}
            <select
              value={draft.category}
              onChange={(e) => updateDraft({ category: e.target.value, done: [], stage: 'prepare' })}
            >
              {SERVICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {labelFor(cat, lang)}
                </option>
              ))}
            </select>
          </label>

          {!categorySupported && (
            <p role="alert" className="gw-alert">
              {t(
                'This service category is not confirmed in the curated summary for this unit. Confirm directly on the official authority portal before applying.',
                'यह सेवा श्रेणी इस इकाई के संकलित विवरण में पुष्ट नहीं है। आवेदन से पहले आधिकारिक पोर्टल पर जाँचें।',
              )}
            </p>
          )}

          <ul className="gw-checklist">
            {checklistItems.map((item, idx) => (
              <li key={item}>
                <label>
                  <input
                    type="checkbox"
                    checked={draft.done.includes(idx)}
                    onChange={(e) =>
                      updateDraft({
                        done: e.target.checked
                          ? [...draft.done, idx]
                          : draft.done.filter((n) => n !== idx),
                      })
                    }
                  />
                  <span>{item}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        <fieldset disabled={busy}>
          <legend>{t('2. Manual status tracking & source confidence', '2. मैनुअल स्थिति ट्रैकिंग और स्रोत विश्वास स्तर')}</legend>
          <div className="gw-grid">
            <label>
              {t('Manual application stage', 'मैनुअल आवेदन चरण')}
              <select value={draft.stage} onChange={(e) => updateDraft({ stage: e.target.value })}>
                {PROCESS_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {labelFor(stage, lang)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {t('Source comparison / confidence label', 'स्रोत तुलना / विश्वास स्तर')}
              <select
                value={draft.confidence}
                onChange={(e) => updateDraft({ confidence: e.target.value })}
              >
                {CONFIDENCE_STATES.map((c) => (
                  <option key={c} value={c}>
                    {labelFor(c, lang)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {['ambiguous_zone', 'lookup_failed', 'conflicting_sources'].includes(draft.confidence) && (
            <p role="status" className="gw-alert">
              {t(
                'Unresolved status. Request human review below or verify directly with the authority. A failed or ambiguous lookup never establishes exemption or permission.',
                'अनिर्णीत स्थिति। नीचे मानवीय समीक्षा माँगें या प्राधिकरण से सीधे पुष्टि करें। विफल खोज से छूट या अनुमति सिद्ध नहीं होती।',
              )}
            </p>
          )}

          <div className="gw-grid">
            <label>
              {t('Private label (no credentials or personal IDs)', 'निजी लेबल (पासवर्ड या व्यक्तिगत ID न लिखें)')}
              <input
                type="text"
                maxLength={60}
                autoComplete="off"
                value={draft.caseTag}
                onChange={(e) => updateDraft({ caseTag: e.target.value })}
                placeholder="e.g. Plot-B RWH check"
              />
            </label>
            <label>
              {t('Tracking / observation date', 'ट्रैकिंग / अवलोकन तिथि')}
              <input
                type="date"
                value={draft.observationDate}
                onChange={(e) => updateDraft({ observationDate: e.target.value })}
              />
            </label>
          </div>

          <p className="gw-muted">
            {t(
              'Optional manual decimal coordinates (no device GPS request; avoid exact home addresses).',
              'वैकल्पिक दशमलव निर्देशांक (कोई GPS अनुरोध नहीं; सटीक घर का पता न लिखें)।',
            )}
          </p>
          <div className="gw-grid">
            <label>
              {t('Latitude', 'अक्षांश')}
              <input
                inputMode="decimal"
                autoComplete="off"
                maxLength={11}
                value={draft.lat}
                onChange={(e) => updateDraft({ lat: e.target.value })}
              />
            </label>
            <label>
              {t('Longitude', 'देशांतर')}
              <input
                inputMode="decimal"
                autoComplete="off"
                maxLength={11}
                value={draft.lon}
                onChange={(e) => updateDraft({ lon: e.target.value })}
              />
            </label>
          </div>

          <label>
            {t(
              'Private case notes (never enter Aadhaar, PAN, OTPs, passwords, biometrics, phone numbers, or emails)',
              'निजी केस नोट्स (आधार, पैन, OTP, पासवर्ड, बायोमेट्रिक, फोन या ईमेल न लिखें)',
            )}
            <textarea
              maxLength={800}
              autoComplete="off"
              value={draft.notes}
              onChange={(e) => updateDraft({ notes: e.target.value })}
            />
          </label>

          {validationError && (
            <p role="alert" className="gw-alert gw-alert-danger">
              {validationTexts[validationError] || validationTexts.invalid}
            </p>
          )}

          <div className="gw-actions">
            <button type="button" disabled={Boolean(validationError)} onClick={() => downloadFile(false)}>
              {t('Download summary (.txt)', 'सार डाउनलोड करें (.txt)')}
            </button>
            <button type="button" disabled={Boolean(validationError)} onClick={() => downloadFile(true)}>
              {t('Save offline draft (.json)', 'ऑफ़लाइन मसौदा सहेजें (.json)')}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(BLANK_DRAFT);
                setReason('location');
                setConsent(false);
                setStatusMessage(t('Private draft cleared from memory.', 'निजी मसौदा मेमोरी से हटाया गया।'));
              }}
            >
              {t('Clear case', 'केस हटाएँ')}
            </button>
          </div>

          <label>
            {t('Restore offline JSON draft', 'ऑफ़लाइन JSON मसौदा खोलें')}
            <input type="file" accept=".json" onChange={handleRestore} />
          </label>
        </fieldset>

        <fieldset disabled={busy}>
          <legend>{t('3. Request human review (non-identifying)', '3. मानवीय समीक्षा अनुरोध (बिना पहचान)')}</legend>
          <label>
            {t('Review reason', 'समीक्षा कारण')}
            <select
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setConsent(false);
              }}
            >
              {REVIEW_REASONS.map((r) => (
                <option key={r} value={r}>
                  {labelFor(r, lang)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            {t(
              'Share only groundwater unit ID, source revision, service category, and reason with human reviewers. Private notes, coordinates, and credentials are never sent, and no government application is filed.',
              'समीक्षकों को केवल इकाई ID, स्रोत संस्करण, सेवा श्रेणी और कारण भेजें। निजी नोट्स, निर्देशांक या पासवर्ड नहीं भेजे जाते।',
            )}
          </label>
          <button
            type="button"
            className="gw-btn-primary"
            disabled={!consent || offline || busy}
            onClick={submitReview}
          >
            {t('Request human review', 'मानवीय समीक्षा माँगें')}
          </button>
          {offline && (
            <p className="gw-muted">
              {t(
                'Offline mode active. Save your JSON draft locally and reconnect to submit a review request.',
                'ऑफ़लाइन मोड सक्रिय है। समीक्षा भेजने के लिए इंटरनेट से जुड़ें।',
              )}
            </p>
          )}
        </fieldset>

        <p role="status" aria-live="polite">
          {statusMessage}
        </p>
      </section>
    </>
  );
}

export default function GroundwaterCompliance({
  offline = false,
  records = GROUNDWATER_RECORDS,
  providedAuth = null,
}) {
  const ctxLang = useContext(LanguageContext)?.language;
  const ctxAuth = useOptionalAuth();
  const auth = providedAuth || ctxAuth;

  const [lang, setLang] = useState(
    ['en', 'hi', 'bn', 'ta'].includes(ctxLang) ? ctxLang : 'en',
  );
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [unitId, setUnitId] = useState('');
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'map'

  const t = (en, hi, bn = en, ta = en) => ({ en, hi, bn, ta })[lang] || en;

  const safeRecords = Array.isArray(records) ? records : [];
  const states = [...new Set(safeRecords.map((r) => r.state))];
  const districts = [...new Set(safeRecords.filter((r) => r.state === state).map((r) => r.district))];
  const districtUnits = safeRecords.filter((r) => r.state === state && r.district === district);
  const lookupResult = lookupJurisdiction(state, district, unitId, records);

  function selectUnit(entry) {
    setState(entry.state);
    setDistrict(entry.district);
    setUnitId(entry.id);
  }

  return (
    <div className="gw-workspace" lang={lang}>
      <header className="gw-hero">
        <span className="gw-kicker">{COPY.kicker[lang] || COPY.kicker.en}</span>
        <h1>{COPY.title[lang] || COPY.title.en}</h1>
        <p>{COPY.subtitle[lang] || COPY.subtitle.en}</p>
      </header>
      <PermitNotices offline={offline} />

      <div className="gw-toolbar">
        <div className="gw-lang-group" role="group" aria-label="Language selector">
          {LANG_OPTIONS.map((option) => (
            <button
              key={option.code}
              type="button"
              aria-pressed={lang === option.code}
              onClick={() => setLang(option.code)}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div role="group" aria-label="Jurisdiction view mode">
          <button
            type="button"
            aria-pressed={viewMode === 'list'}
            onClick={() => setViewMode('list')}
          >
            {t('Accessible directory list', 'सुलभ सूची दृश्य')}
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'map'}
            onClick={() => setViewMode('map')}
          >
            {t('Schematic zone map', 'योजनाबद्ध क्षेत्र मानचित्र')}
          </button>
        </div>
      </div>

      {offline && (
        <div className="gw-alert" role="status" aria-live="polite">
          {t(
            'Offline mode: cached guidance, checklists, and local JSON draft export/restore remain available. Live portal checks and human review submission require reconnection.',
            'ऑफ़लाइन मोड: मार्गदर्शन, चेकलिस्ट और स्थानीय JSON मसौदा उपलब्ध हैं। पोर्टल और समीक्षा के लिए इंटरनेट आवश्यक है।',
          )}
        </div>
      )}

      <div className="gw-alert" role="note">
        <strong>{t('Important:', 'महत्वपूर्ण:')}</strong> {COPY.nonInference[lang] || COPY.nonInference.en}
      </div>

      <section className="gw-panel" aria-labelledby="gw-jurisdiction-heading">
        <h2 id="gw-jurisdiction-heading">
          {t('Select State, District & Assessment Unit', 'राज्य, ज़िला और आकलन इकाई चुनें')}
        </h2>

        <div className="gw-grid">
          <label>
            {t('State / Union Territory', 'राज्य / केंद्र शासित प्रदेश')}
            <select
              value={state}
              onChange={(e) => {
                setState(e.target.value);
                setDistrict('');
                setUnitId('');
              }}
            >
              <option value="">—</option>
              {states.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value="__unlisted__">{t('Other / unlisted state', 'अन्य / असूचीबद्ध राज्य')}</option>
            </select>
          </label>

          <label>
            {t('District', 'ज़िला')}
            <select
              value={district}
              disabled={!state}
              onChange={(e) => {
                setDistrict(e.target.value);
                setUnitId('');
              }}
            >
              <option value="">—</option>
              {districts.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value="__unlisted__">{t('Other / unsure district', 'अन्य / अनिश्चित ज़िला')}</option>
            </select>
          </label>
        </div>

        {district && districtUnits.length > 0 && (
          <div>
            <p className="gw-muted">
              {t(
                'Select the exact groundwater assessment unit or extraction pathway:',
                'सटीक भूजल आकलन इकाई या निकासी मार्ग चुनें:',
              )}
            </p>
            <div className="gw-actions">
              {districtUnits.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  aria-pressed={unitId === entry.id}
                  onClick={() => setUnitId(entry.id)}
                >
                  {entry.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {district && lookupResult.error && (
          <p role="status" className="gw-alert">
            {lookupResult.error === 'ambiguous'
              ? t(
                  'Multiple assessment units or permission regimes apply in this district. Select an exact unit above — district alone is insufficient.',
                  'इस ज़िले में एक से अधिक भूजल इकाइयाँ हैं। ऊपर सटीक इकाई चुनें — केवल ज़िला पर्याप्त नहीं है।',
                )
              : t(
                  'Lookup returned no verified record for this area. Do not assume exemption or compliance; confirm directly with CGWA Bhu-Neer or your State Ground Water Authority.',
                  'इस क्षेत्र का सत्यापित रिकॉर्ड उपलब्ध नहीं है। छूट या अनुपालन न मानें; सीधे CGWA भू-नीर या राज्य भूजल प्राधिकरण से पुष्टि करें।',
                )}
          </p>
        )}

        {viewMode === 'map' ? (
          <div className="gw-map-shell">
            <p className="gw-muted">
              {t(
                'Schematic regional explorer only (no GPS access, not a surveyed aquifer boundary). The directory list view provides identical data.',
                'केवल योजनाबद्ध क्षेत्रीय दृश्य (कोई GPS नहीं, यह सर्वेक्षित सीमा नहीं है)। सूची दृश्य में यही जानकारी उपलब्ध है।',
              )}
            </p>
            <div
              className="gw-map-canvas"
              role="group"
              aria-label="Schematic map of groundwater assessment zones. Switch to directory list for tabular parity."
            >
              {safeRecords.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className="gw-map-pin"
                  style={{
                    left: `${entry.mapCoords?.x ?? 50}%`,
                    top: `${entry.mapCoords?.y ?? 50}%`,
                  }}
                  aria-pressed={unitId === entry.id}
                  aria-label={`${entry.state}, ${entry.district}, ${entry.name}, ${entry.zoneStatus}${entry.restrictedArea ? ', restricted notice' : ''}`}
                  onClick={() => selectUnit(entry)}
                >
                  {entry.district}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="gw-table-wrap">
            <table className="gw-table">
              <caption>
                {t(
                  'Accessible groundwater jurisdiction directory (equivalent to schematic map)',
                  'सुलभ भूजल क्षेत्र निर्देशिका (मानचित्र के समतुल्य)',
                )}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{t('State & District', 'राज्य व ज़िला')}</th>
                  <th scope="col">{t('Assessment Unit', 'आकलन इकाई')}</th>
                  <th scope="col">{t('Authority', 'प्राधिकरण')}</th>
                  <th scope="col">{t('Zone & Verified Date', 'ज़ोन व सत्यापन तिथि')}</th>
                  <th scope="col">{t('Action', 'चुनें')}</th>
                </tr>
              </thead>
              <tbody>
                {safeRecords.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      {entry.state} / {entry.district}
                    </td>
                    <td>{entry.name}</td>
                    <td>{entry.authority}</td>
                    <td>
                      {entry.zoneStatus} · {entry.lastVerified || 'unknown'}
                    </td>
                    <td>
                      <button
                        type="button"
                        aria-pressed={unitId === entry.id}
                        onClick={() => selectUnit(entry)}
                      >
                        {unitId === entry.id ? t('Selected', 'चयनित') : t('Select', 'चुनें')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {lookupResult.record && (
        <CaseTracker
          key={`${lookupResult.record.id}:${auth?.user?.id || 'guest'}`}
          record={lookupResult.record}
          lang={lang}
          offline={offline}
        />
      )}

      <ReviewQueue auth={auth} />
    </div>
  );
}
