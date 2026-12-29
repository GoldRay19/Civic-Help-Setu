import { parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { checkSourceFreshness } from '../../services/issue3384LandAcquisitionAwardExplainerService.js';

export const jurisdictions = {
  india: { area: 'India', authority: 'Parliament of India · India Code', host: 'upload.indiacode.nic.in' },
  aid: { area: 'India', authority: 'National Legal Services Authority', host: 'nalsa.gov.in' },
  nashik: { area: 'Nashik, Maharashtra', authority: 'Nashik District Administration', host: 'nashik.gov.in' },
  pune: { area: 'Pune, Maharashtra', authority: 'Pune District Administration', host: 'pune.gov.in' },
};
const act = 'https://upload.indiacode.nic.in/showfile?actid=AC_CEN_18_43_00003_201330_1517807327433&filename=a2013-30.pdf&type=actfile';
const statute = { office: 'india', kind: 'law', published: '2013-09-27', effective: '2014-01-01' };

// Dates on index pages are deliberately separate from dates that trigger legal steps.
export const catalog = [
  {
    ...statute, id: 'act-objection', title: 'RFCTLARR Act 2013 · §15 · Hearing of objections',
    url: act + '#page=17', checked: '2026-12-28', version: 1,
    en: 'Where section 15 applies, objections go in writing to the Collector, who hears objections and reports to the appropriate government for its decision. Check the actual notice and time limit immediately.',
    hi: 'धारा 15 लागू होने पर लिखित आपत्ति कलेक्टर को दें। कलेक्टर सुनवाई कर संबंधित सरकार को रिपोर्ट देते हैं। निर्णय सरकार लेती है। मूल सूचना और समय सीमा तुरंत जाँचें।',
  },
  {
    ...statute, id: 'act-award', title: 'RFCTLARR Act 2013 · §23 · Enquiry and land acquisition award by Collector',
    url: act + '#page=20', checked: '2026-12-28', version: 1,
    en: 'Under section 23 the Collector conducts the enquiry and makes the award. Compare the parcel, compensation lines and total against the same version of the award.',
    hi: 'धारा 23 में कलेक्टर जाँच करके अवार्ड देते हैं। एक ही संस्करण में भूखंड, मुआवजे की मदों और कुल राशि का मिलान करें।',
  },
  {
    ...statute, id: 'act-reference', title: 'RFCTLARR Act 2013 · §64 · Reference to Authority',
    url: act + '#page=35', checked: '2026-12-28', version: 1,
    en: 'Section 64 provides a written request to the Collector for reference to the Authority in specified disputes where an interested person has not accepted the award. Ask a qualified lawyer promptly about applicability, acceptance and time limits.',
    hi: 'धारा 64 में कुछ विवादों में अवार्ड स्वीकार न करने वाला हितबद्ध व्यक्ति प्राधिकरण को मामला भेजने के लिए कलेक्टर को लिख सकता है। लागू कानून, स्वीकृति और समय सीमा पर तुरंत वकील से सलाह लें।',
  },
  {
    id: 'nashik-laq-29-2026', office: 'nashik', kind: 'notice', title: 'Mauje Nashik · LAQ 29/2026 · Section 11 preliminary notification',
    url: 'https://nashik.gov.in/en/notice/publication-of-the-preliminary-notification-issued-under-section-11-of-the-land-acquisition-proposal/',
    listed: '2026-07-21', ended: '2026-08-22', checked: '2026-12-28', version: 1,
    en: 'Archived district listing. Match the case number and confirm the current receiving office, hearing and filing method in the signed notice.',
    hi: 'पुरानी जिला सूची। प्रकरण संख्या मिलाएँ। हस्ताक्षरित सूचना में संबंधित कार्यालय, सुनवाई और जमा करने की विधि की पुष्टि करें।',
  },
  {
    id: 'nashik-adgaon-ring-road', office: 'nashik', kind: 'award', title: 'Adgaon · Nashik Ring Road · Final award',
    listed: '2026-12-11', checked: '2026-12-28', version: 1,
    url: 'https://nashik.gov.in/en/document-category/land-acquisition-awards/',
    en: 'Find the Adgaon entry in the district index. Check the parcel schedule and issuing officer on the award itself.',
    hi: 'जिला सूची में अडगांव की प्रविष्टि खोजें। अवार्ड में भूखंड सूची और जारी करने वाले अधिकारी की जाँच करें।',
  },
  {
    id: 'pune-la18-chovisawadi', office: 'pune', kind: 'award', title: 'Chovisawadi, Haveli · L.A.18 · Road final award',
    listed: '2026-12-10', checked: '2026-12-28', version: 1,
    url: 'https://pune.gov.in/en/document-category/land-acquisition-awards/',
    en: 'Find the Chovisawadi road entry in the district index. Verify the version and award office before using any figures.',
    hi: 'जिला सूची में चोवीसावाडी सड़क की प्रविष्टि खोजें। राशि लेने से पहले संस्करण और अवार्ड कार्यालय जाँचें।',
  },
  {
    id: 'nalsa-aid', office: 'aid', kind: 'guidance', title: 'Legal Aid · NALSA',
    url: 'https://nalsa.gov.in/legal-aid/', checked: '2026-12-28', version: 1,
    en: 'Ask the District Legal Services Authority about assistance and eligibility. Seek qualified advice before signing, accepting payment or challenging an award.',
    hi: 'सहायता और पात्रता के लिए जिला विधिक सेवा प्राधिकरण से पूछें। हस्ताक्षर, भुगतान स्वीकार करने या अवार्ड को चुनौती देने से पहले कानूनी सलाह लें।',
  },
];

export const kinds = ['law', 'notice', 'award', 'guidance'];
export const reasons = ['broken', 'changed', 'conflict', 'appeal'];

export function validSource(r) {
  if (!r || !Object.hasOwn(jurisdictions, r.office) || !kinds.includes(r.kind) ||
      typeof r.id !== 'string' || !/^[a-z][a-z0-9-]{2,64}$/.test(r.id) ||
      !Number.isSafeInteger(r.version) || r.version < 1 ||
      ![r.title, r.en, r.hi].every(s => typeof s === 'string' && s.trim()) ||
      !parseDay(r.checked) || [r.effective, r.listed, r.published, r.ended].some(d => d !== undefined && !parseDay(d)) ||
      r.listed > r.checked || r.published > r.checked || r.effective < r.published ||
      (r.ended && (!r.listed || r.ended < r.listed))) return false;
  try {
    const url = new URL(r.url);
    return url.origin === 'https://' + jurisdictions[r.office].host && !url.username && !url.password &&
      (r.office === 'india' ? r.kind === 'law' && r.url === act + url.hash && /^#page=[1-9]\d*$/.test(url.hash) :
        !url.search && (r.office === 'aid' ? r.kind === 'guidance' : ['award', 'notice'].includes(r.kind)));
  } catch { return false; }
}

export function usable(records) {
  return records.filter(r => validSource(r) && records.filter(s => s?.id === r.id).length === 1);
}

export function validReview(r, review) {
  return review?.id === r.id && review.version === r.version &&
    Number.isSafeInteger(review.revision) && review.revision >= 0 &&
    ['listed', 'approved', 'withheld'].includes(review.state) &&
    parseDay(review.checked) && review.checked >= r.checked &&
    Array.isArray(review.pending) && review.pending.every(reason => reasons.includes(reason)) &&
    new Set(review.pending).size === review.pending.length;
}

export function warnings(r, review, day) {
  if (!validSource(r)) return ['invalid'];
  const known = validReview(r, review);
  const checked = known ? review.checked : r.checked;
  const flags = [];
  if (!known) flags.push('unknown');
  if (checked > day || r.effective > day) flags.push('dates');
  if (r.ended < day) flags.push('archive');
  if (!checkSourceFreshness(checked, new Date(day)).fresh) flags.push('stale');
  if (known) {
    if (review.state === 'withheld') flags.push('withheld');
    if (review.pending.length) flags.push('unverified', ...review.pending);
  }
  return flags;
}

export function search(records, { area, kind, query, sort }) {
  const term = query.trim().toLowerCase();
  const date = r => r.published || r.listed || r.effective || '';
  return records.filter(r => {
    const place = jurisdictions[r.office];
    return (!area || place.area === area) && (!kind || r.kind === kind) &&
      [place.area, place.authority, r.title, r.en, r.hi, r.kind].join(' ').toLowerCase().includes(term);
  }).sort((a, b) => (sort === 'date' && date(b).localeCompare(date(a))) ||
    a.title.localeCompare(b.title, 'en') || a.id.localeCompare(b.id));
}

export function citation(r, review, day, t) {
  const { area, authority } = jurisdictions[r.office];
  const flags = warnings(r, review, day);
  const metadata = [
    t(r.kind), area, authority, 'v' + r.version,
    t('published') + ' ' + (r.published || t('unknownValue')),
    r.effective && t('effective') + ' ' + r.effective,
    r.listed && t('listed') + ' ' + r.listed + (r.ended ? ' – ' + r.ended : ''),
    t('checked') + ' ' + (review?.checked || r.checked),
  ].filter(Boolean).join(' · ');
  const status = flags.length ? flags.map(t).join(' · ') : t(review.state === 'approved' ? 'approved' : 'listedOnly');
  return { metadata, status, text: [r.title, metadata, status, r.url].filter(Boolean).join('\n') };
}
