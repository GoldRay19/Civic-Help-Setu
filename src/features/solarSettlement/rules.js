const checked = '2026-12-26';

export const sources = {
  scheme: {
    title: 'PIB • PM Surya Ghar application steps, 1 March 2024',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2010757',
    checked,
  },
  terms: {
    title: 'Ministry of Power • Electricity (Rights of Consumers) Amendment Rules, 2021',
    url: 'https://www.powermin.gov.in/static/uploads/2025/07/d505b16d27feb83af1fa5fe38e3f5fe1.pdf#page=3',
    checked,
  },
  derc: {
    title: 'DERC • Net Metering Regulations 2014, energy accounting',
    url: 'https://derc.gov.in/sites/default/files/Renewable-Energy-Net-Metering-Regulations2014.pdf#page=7',
    checked,
  },
  delhiAmendment: {
    title: 'DERC • First Amendment 2024, regulation 5(3)',
    url: 'https://www.derc.gov.in/sites/default/files/E%20gazette%20-%20DERC%20Net%20metering%20for%20renewable%20energy%201st%20amendment%20Regulations%202024_0.pdf#page=2',
    checked,
  },
  brpl: {
    title: 'BSES Rajdhani • Rooftop solar FAQ, questions 13–15',
    url: 'https://rts.bsesdelhi.com/assets/FAQs-ad5c019a.pdf#page=7',
    checked,
  },
  merc: {
    title: 'MERC • Rooftop Regulations, 21 December 2026, sections 1.3 and 11.4',
    url: 'https://merc.gov.in/wp-content/uploads/2026/12/Rooftop-Regulations-2026-Gazette.pdf#page=64',
    checked,
  },
  archive: {
    title: 'MERC • Renewable energy regulations and earlier amendments',
    url: 'https://new.merc.gov.in/regulation_type/current-regulations-renewable-energy/',
    checked,
  },
  msedcl: {
    title: 'MSEDCL • I-SMART rooftop application and responsibilities',
    url: 'https://portal.mahadiscom.in/ismart/',
    checked,
  },
};

export const validDay = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

export function sourceIssue(source, today) {
  if (!source?.title || !validDay(source.checked) || !URL.canParse(source.url)) return 'Missing source details';
  const url = new URL(source.url);
  if (url.protocol !== 'https:' || url.username || url.password || source.unavailable) return 'Unavailable link';
  if (!validDay(today) || source.checked > today) return 'Check verification date';
  if (source.expires && (!validDay(source.expires) || source.expires < today)) return 'Expired source';
  if (Date.parse(today) - Date.parse(source.checked) > 90 * 86400000) return 'Stale source';
  return '';
}

// These are preparation checkpoints. The licensee determines the actual sequence.
const common = {
  apply: ['Application', 'Household', 'Confirm the licensee on your bill', 'Application acknowledgement'],
  review: ['Feasibility', 'DISCOM', 'Application details', 'Written approval, exemption or clarification'],
  install: ['Installation', 'Installer', 'Confirm the approved design and permission to proceed', 'Installation certificate and equipment details'],
  inspect: ['Inspection', 'DISCOM and installer', 'Installation complete', 'Ask about grid protection, inspection results and any corrections'],
  meter: ['Meter installation or replacement', 'DISCOM', 'Confirm inspection and meter requirements', 'Change report, closing reading of old meter and initial import/export readings'],
  start: ['Commissioning', 'DISCOM and installer', 'Meter and safety checks confirmed', 'Commissioning record and start date'],
  bill: ['First statement', 'Household and DISCOM', 'Commissioning record and first bill', 'Keep the statement, meter totals and any written credit explanation'],
};

const sequence = ['apply', 'review', 'install', 'inspect', 'meter', 'start', 'bill'];
export const profiles = {
  brpl: {
    label: 'Delhi · BSES Rajdhani Power Limited (BRPL)',
    utility: 'brpl',
    version: 'DERC 2014 with 2024 amendment',
    rules: ['derc', 'delhiAmendment'],
    guidance: 'For the same supply type, the 2024 amendment exempts systems up to 10 kW from the technical feasibility study. Confirm the supply type and application route with BRPL. For net metering, compare imports, exports, net billed units and any credit carried within the settlement period.',
    sequence: ['apply', 'review', 'design', ...sequence.slice(2)],
    steps: {
      apply: ['Application', 'Household and selected installer', 'Confirm the BRPL connection', 'Latest paid bill, installer agreement and portal acknowledgement'],
      design: ['Registration and design', 'Household and installer', 'BRPL feasibility position confirmed', 'Registration form, single-line wiring diagram, inverter papers and connection agreement'],
      inspect: ['Inspection', 'BRPL and installer', 'Installation certificate ready', 'Joint inspection report and any correction requests'],
    },
  },
  msedcl: {
    label: 'Maharashtra · Maharashtra State Electricity Distribution Co. Ltd. (MSEDCL)',
    utility: 'msedcl',
    rules: ['merc', 'archive'],
    version: 'MERC transition • 21 December 2026',
    guidance: 'The 2026 rules distinguish previously approved applications from pending ones. Confirm changes in AC capacity or a switch of rules with MSEDCL.',
    sequence,
    steps: {
      apply: ['Application', 'Household', 'Check the MSEDCL application route and vendor list', 'Portal acknowledgement and selected vendor details'],
      inspect: ['Grid checks', 'MSEDCL and vendor', 'Installation ready for testing', 'Ask for the interconnection and safety test results'],
      start: ['Commissioning', 'MSEDCL and vendor', 'Meter and safety checks confirmed', 'Commissioning date and joint inspection report signed after commissioning'],
    },
  },
  other: {
    label: 'Other or uncertain DISCOM',
    rules: [],
    version: 'Local rules unavailable',
    guidance: 'Ask the licensee on your bill for the applicable regulator order and current procedure. The preparation list is generic.',
    sequence,
  },
};

export function journey(key, transition, today, catalog = sources) {
  const profile = Object.hasOwn(profiles, key) ? profiles[key] : profiles.other;
  const local = [...profile.rules, profile.utility];
  const review = local.some(id => sourceIssue(catalog[id], today));
  let { version, guidance } = profile;
  if (review && profile !== profiles.other) {
    version = 'Local sources need maintainer review';
    guidance = profiles.other.guidance;
  } else if (profile === profiles.msedcl && !review) {
    if (transition === 'new' && today >= '2026-12-21') {
      version = 'MERC 2026 • new or pending application';
      guidance += ' Review net billed units, banked surplus and its use by applicable time slot. A monthly difference alone cannot establish the credit.';
    } else if (transition === 'earlier') {
      version = 'Earlier approval • check the prior rules';
      guidance += ' Ask which previous regulation and amendments govern your agreement before comparing credits.';
    } else {
      guidance += ' Confirm your applicable version before using any settlement terms.';
    }
  }
  const steps = (review ? sequence : profile.sequence).map(id => {
    const [title, owner, prerequisite, evidence] = (!review && profile.steps?.[id]) || common[id];
    return { id, title, owner, prerequisite, evidence };
  });
  return { version, guidance, steps, review, local };
}
