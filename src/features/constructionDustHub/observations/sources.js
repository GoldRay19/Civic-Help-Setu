import { evaluateAdvisoryFreshness, isValidIsoDate } from '../engine.js';
import { sanitizeOfficialUrl } from '../privacy.js';

export const areas = {
  DL: { name: 'Delhi NCT only', references: ['delhiRoute', 'toolkit', 'direction'] },
  MH: { name: 'Greater Mumbai · BMC limits only', references: ['mumbaiRoute', 'guidelines'] },
  OTHER: { name: 'Elsewhere or uncertain boundary', references: [] },
};

const bmc = 'Brihanmumbai Municipal Corporation';
const dpcc = 'Delhi Pollution Control Committee';
const reviewed = { lastChecked: '2026-12-26', maxAgeDays: 45 };

export const sources = {
  delhiRoute: {
    ...reviewed, area: 'DL', publisher: dpcc, title: 'Annual Report 2022–23 · section 5, Green War Room and Green Delhi App',
    url: 'https://dpcc.delhi.gov.in/sites/default/files/inline-files/bce65cc6-c178-473a-93df-2623ee65764c_0.pdf#page=34',
    recipient: 'Green Delhi App · Delhi air pollution complaint',
    explanation: 'DPCC describes Green Delhi as routing pollution complaints to the departments concerned. Its Green War Room monitors complaints. Check the current app and department before sharing.',
  },
  toolkit: {
    ...reviewed, area: 'DL', publisher: 'Clean Air Asia and DPCC',
    title: 'Advancing Better Air Quality with Clean Construction · toolkit §5.1',
    url: 'https://dustcontroldpcc.delhi.gov.in/Upload/GuidelinesPDF/43/FilePDF_43_935245.pdf#page=21',
    explanation: 'The toolkit discusses boundary screens, covering loose materials and vehicle loads, and washing wheels. Ask which controls apply to the work observed.',
  },
  direction: {
    ...reviewed, area: 'DL', publisher: 'Commission for Air Quality Management in NCR and Adjoining Areas',
    title: 'Direction No. 105 · paragraphs 17–19', published: '2026-12-22', effective: '2027-02-01',
    url: 'https://caqm.nic.in/FileUploadDomain/WebsiteDocument/Advisories%20and%20Direction/Directions/cd643599-ccb4-4d54-8a7a-c8dbaa7ccd68.pdf',
    explanation: 'This NCR direction addresses screening, covered transport and exit wheel washing. Specifications vary with the project. Confirm the current version.',
  },
  mumbaiRoute: {
    ...reviewed, area: 'MH', publisher: bmc, title: 'Environment Status Report 2025–26 · air pollution mitigation and Mumbai Air',
    url: 'https://www.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Environment/Docs/BMC%20ENGLISH%20ESR%202025-26.pdf#page=98',
    recipient: 'BMC · Assistant Commissioner of the relevant ward',
    explanation: 'BMC describes ward-level inspections under Assistant Commissioners and the Mumbai Air app for air complaints and status tracking. Confirm the ward. An air-monitor display is different from a project notice.',
  },
  guidelines: {
    ...reviewed, area: 'MH', publisher: bmc, title: '28 points Guidelines for Air Pollution Mitigation on construction sites · points 1–4, 25–26',
    url: 'https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Environment/Docs/28%20Points%20Guidelines%20for%20Air%20Pollution%20Mitigation1.pdf',
    explanation: 'BMC describes perimeter screening, covered storage and tyre washing at exits. Site and activity affect the details. Check current ward directions.',
  },
};

export function referral(area, observed, today, records = sources) {
  const list = Object.hasOwn(areas, area) ? areas[area].references : [];
  const references = list.map(id => {
    const source = records?.[id];
    const expected = sources[id];
    if (!source || source.available === false || source.area !== area ||
        ['url', 'title', 'publisher', 'recipient'].some(key => source[key] !== expected[key]) ||
        sanitizeOfficialUrl(source.url) !== expected.url || !isValidIsoDate(today) ||
        ['published', 'effective', 'revokedDate'].some(key => (source[key] != null || expected[key]) && !isValidIsoDate(source[key])) ||
        (source.published && (source.published > source.lastChecked || source.published > source.effective))) {
      return { id, title: expected.title, warning: 'Source unavailable or changed. Verify directly with the local authority.' };
    }
    const freshness = evaluateAdvisoryFreshness(source, today);
    const later = source.effective && (!isValidIsoDate(observed) || observed < source.effective);
    const warning = [freshness.warning, later && 'Not in effect on the observation date.'].filter(Boolean).join(' ');
    return { ...source, id, warning, usable: !freshness.isStale && !later };
  });
  const channel = references.find(row => row.recipient && row.usable);
  return { references, recipient: channel?.recipient || null };
}

export function citation(row) {
  return [row.title, row.publisher, row.url || 'Link unavailable',
    'Published ' + (row.published || 'date unconfirmed'), 'Effective ' + (row.effective || 'date unconfirmed'),
    'Last verified ' + (row.lastChecked || 'unknown'), row.warning].filter(Boolean).join(' · ');
}
