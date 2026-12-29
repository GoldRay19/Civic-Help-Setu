import {
  evaluateSourceVerificationFreshness,
  isValidIsoDate,
  isValidOfficialGovUrl,
  OSC_SERVICE_CATEGORY_IDS as categories,
} from '../../services/issue3332OneStopCentreNavigatorService.js';
import { safeHttpUrl } from '../../utils/safeContent.js';

const ministry = 'Ministry of Women and Child Development';
const grievances = 'Department of Administrative Reforms and Public Grievances';

export const national = {
  emergency: {
    title: 'Emergency Response Support System',
    authority: 'Ministry of Home Affairs',
    url: 'https://www.mha.gov.in/emergency-response-support-system-erss/',
    verified: '2026-12-29',
  },
  services: {
    title: 'One Stop Centre services',
    authority: ministry,
    url: 'https://wcd.gov.in/public/women/one-stop-centre-header',
    verified: '2026-12-29',
  },
  finder: {
    title: 'Mission Shakti centre finder',
    authority: ministry,
    url: 'https://missionshakti.wcd.gov.in/',
    verified: '2026-12-29',
  },
  helpline: {
    title: 'Women Helpline coverage and referrals',
    authority: ministry,
    url: 'https://wcd.gov.in/women/help',
    verified: '2026-12-29',
  },
  appointment: {
    title: 'Optional centre appointment form',
    authority: ministry,
    url: 'https://missionshakti.wcd.gov.in/appointmentBooking',
    verified: '2026-12-29',
  },
  grievance: {
    title: 'Public service grievances (CPGRAMS)',
    authority: grievances,
    url: 'https://pgportal.gov.in/',
    verified: '2026-12-29',
  },
  status: {
    title: 'Check a CPGRAMS grievance',
    authority: grievances,
    url: 'https://pgportal.gov.in/Status',
    verified: '2026-12-29',
  },
};

export const services = [
  { id: 'unsure', label: 'Help choosing a service', ask: 'Ask a centre worker to explain the options in private before deciding what you want.' },
  { id: categories.MEDICAL_ASSISTANCE, label: 'Medical assistance', ask: 'Ask how the centre can connect you with a hospital and whether someone can accompany you.' },
  { id: categories.PSYCHO_SOCIAL_COUNSELLING, label: 'Counselling', ask: 'Ask to speak privately with a counsellor and discuss how a follow-up conversation could be arranged safely.' },
  { id: categories.LEGAL_AID_ORIENTATION, label: 'Legal support', ask: 'Ask about speaking to a legal aid worker or a referral to the District Legal Services Authority.' },
  { id: categories.TEMPORARY_SHELTER_SUPPORT, label: 'Temporary shelter', ask: 'Ask about space and access needs before travelling. If there is no space, ask for another safe accommodation referral.' },
  { id: categories.EMERGENCY_RESCUE_POLICE, label: 'Help contacting police', ask: 'Ask a centre worker to explain the police contact options and what information would be shared.' },
];

export const goals = [
  { id: 'start', label: 'Find support or request a referral' },
  { id: 'follow', label: 'Follow up on an earlier request' },
  { id: 'gap', label: 'A service is unavailable' },
];
export const references = [
  { id: 'centre', label: 'Centre or referral reference' },
  { id: 'grievance', label: 'CPGRAMS grievance registration' },
  { id: 'none', label: 'No reference or unsure' },
];

export const other = 'Other or prefer not to say';
export const initial = { goal: '', reference: '', service: '', state: '', district: '' };

export function validateChoices(choices, directory) {
  const errors = {};
  if (!goals.some(item => item.id === choices.goal)) errors.goal = 'Choose what you want to do.';
  if (choices.goal === 'follow' && !references.some(item => item.id === choices.reference)) {
    errors.reference = 'Choose a reference type or select no reference.';
  }
  if (!services.some(item => item.id === choices.service)) errors.service = 'Choose a service or select help choosing.';
  const state = directory.find(item => item.state === choices.state);
  if (!state && choices.state !== other) errors.state = 'Choose a state or select the private option.';
  if (choices.district && !state?.districts.some(item => item.name === choices.district)) {
    errors.district = 'Choose a district in this state or leave it blank.';
  }
  return errors;
}

// Fail closed for broken or withdrawn contacts. The freshness thresholds are
// shared with the existing One Stop Centre directory (#3332).
export function review(source, today) {
  if (!source || source.status === 'unavailable') return 'Unavailable';
  if (source.status === 'conflicting') return 'Conflicting';
  if (source.status || ![source.authority, source.title].every(s => typeof s === 'string' && s.trim()) ||
      !isValidOfficialGovUrl(source.url) || new URL(safeHttpUrl(source.url)).port ||
      !isValidIsoDate(today) || !isValidIsoDate(source.verified)) return 'Incomplete';
  const { status } = evaluateSourceVerificationFreshness(source.verified, today);
  return { FRESH: 'Checked', AGING: 'Review due', STALE: 'Outdated' }[status] || 'Incomplete';
}

export function checkDirectory(data) {
  if (!Array.isArray(data)) throw new Error('Invalid directory');
  const unique = names => names.every(name => typeof name === 'string' && name.trim() && name !== other)
    && new Set(names).size === names.length;
  if (!unique(data.map(row => row.state)) ||
      data.some(row => !Array.isArray(row.districts) || !unique(row.districts.map(d => d.name)))) {
    throw new Error('Invalid district mapping');
  }
  return data;
}
