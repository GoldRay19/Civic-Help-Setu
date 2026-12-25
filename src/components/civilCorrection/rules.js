export const places = {
  chennai: 'Greater Chennai Corporation',
  tamil: 'Tamil Nadu • another local body',
  ndmc: 'New Delhi Municipal Council area',
  other: 'Other or unknown',
};
export const relations = {
  self: 'My own birth record', parent: 'Parent or guardian', heir: 'Legal heir',
  representative: 'Representative', other: 'Other or unsure',
};

// Shared category keys support both the jurisdiction preparation flow and the
// source-backed Delhi decision guide.
export const categories = {
  spelling: 'Spelling or typographical error',
  parent: 'Parent details',
  date: 'Date or place',
  other: 'Other correction',
};

const state = {
  state: 'Tamil Nadu', effective: '2000-01-01', checked: '2026-12-24',
  source: 'Tamil Nadu Registration of Births and Deaths Rules, 2000 · rules 1 and 11',
  url: 'https://gccapp.chennaicorporation.gov.in/birth_death_tn/rules/TNRBD%20Rules.pdf',
};
export const rules = [
  { ...state, topic: 'clerical', value: 'registrar-inquiry',
    text: 'For a clerical or formal error, the registrar holding the register enquires into the entry under rule 11(1).' },
  { ...state, topic: 'substantive', value: 'two-informed-persons',
    text: 'If the error is substantive, rule 11(4) provides for a declaration by two credible people familiar with the facts. Confirm the classification first.' },
];

export function conflicts(rows, date = new Date().toISOString().slice(0, 10)) {
  const active = rows.filter(r => r.effective <= date && (!r.until || date <= r.until));
  return active.filter(a => active.some(b => a.state === b.state && a.topic === b.topic && a.value !== b.value));
}

const prompts = {
  spelling: 'Compare the exact spelling on the extract with an earlier record. Ask which supporting record is acceptable.',
  parent: 'Identify the parent field in question. Ask which documents linking the parent to the event are accepted.',
  date: 'Compare the disputed date or place with the original event report. Ask whether an institutional letter is needed.',
  other: 'List the field privately. Ask whether this is a correction or a separate process.',
};

export function prepare(input, rows = rules) {
  const { event, registration, relation, category, type } = input;
  if (![event, registration, input.residence].every(id => Object.hasOwn(places, id)) ||
    !Object.hasOwn(relations, relation) || !Object.hasOwn(categories, category) || !['birth', 'death'].includes(type)) return null;
  const local = ['chennai', 'tamil'].includes(registration);
  const relevant = local ? rows.filter(row => row.state === state.state) : [];
  const date = new Date().toISOString().slice(0, 10);
  const active = relevant.filter(row => row.effective <= date && (!row.until || date <= row.until));
  const conflict = conflicts(active).length > 0;
  const candidate = registration === 'other' ? 'Ask the event-area registration office to locate the original register.' :
    'Start by asking the registrar for ' + places[registration] + ' because you identified it as the registration area.';
  const reasons = [];
  if (event !== registration) reasons.push('Event and registration areas differ.');
  if (registration === 'tamil') reasons.push('The exact local body is unknown.');
  if (!active.length) reasons.push('No verified local correction rule in this collection.');
  if (conflict) reasons.push('Conflicting guidance is flagged for editorial review.');
  if (type === 'death' && relation === 'self') reasons.push('Select your relationship to the deceased.');
  if (['representative', 'other'].includes(relation)) reasons.push('Confirm your authority to apply.');
  return {
    candidate, reasons, rules: reasons.length ? [] : active,
    prompts: [
      'Find the issuing office and register reference on your existing ' + type + ' extract.',
      prompts[category],
      relation === 'self' ? 'Ask how to show that the record is yours.' :
        'Ask what proof of relationship or authorisation is accepted for your role (' + relations[relation] + ').',
      'Confirm the current form, evidence and office before travelling or sharing documents.',
    ],
  };
}

export const sources = {
  act: { authority: 'India Code · Parliament', url: 'https://upload.indiacode.nic.in/showfile?actid=AC_CEN_5_40_00006_196918_1517807324141&filename=a1969-18.pdf&type=actfile#page=11',
    effective: '1969 Act · section 15 as published in India Code', checked: '2026-12-24', scope: 'India' },
  delhi: { authority: 'Delhi Chief Registrar · Citizen Charter', url: 'https://des.delhi.gov.in/sites/default/files/DES/generic_multiple_files/link_5.pdf#page=3',
    effective: 'Charter publication date not stated · cites Delhi Rule 11', checked: '2026-12-24', scope: 'Delhi' },
  hospital: { authority: 'Lok Nayak Hospital, Delhi', url: 'https://lnjp.delhi.gov.in/lnjp/corrections',
    effective: 'Page updated 07/08/2026 · effective date not stated', checked: '2026-12-24', scope: 'Lok Nayak Hospital' },
};

export const regions = ['Delhi', 'Other Indian state or UT', 'Outside India', 'Unknown'];
export const relationships = ['Self', 'Parent or guardian', 'Original informant', 'Other or unsure'];

// Claims are scoped to the source. Institutional procedures do not replace
// the registrar's decision about the civil register.
export const evidence = {
  spelling: 'Ask the registrar which existing record can support the spelling shown. Delhi’s charter describes clerical errors separately.',
  parent: 'Identify the original entry and the supporting facts about the parent. Ask the registrar whether the issue is a substantive error.',
  date: 'Identify the original entry and the evidence of the event date or place. Ask the registrar what declarations or review apply.',
  other: 'Describe the type of error without sending personal records here. Ask the registrar which evidence applies.',
};

export function route({ event, registration, residence, relationship, category, hospital, conflict, recordType }) {
  if (![event, registration, residence].every(v => regions.includes(v)) ||
      !relationships.includes(relationship) || !Object.hasOwn(categories, category)) return { state: 'incomplete' };
  if (conflict) return { state: 'review' };
  if (recordType === 'death') return { state: 'confirm', source: 'act' };
  if (registration !== 'Delhi' || event !== 'Delhi') return { state: 'confirm', source: 'act' };
  if (relationship === 'Other or unsure') return { state: 'confirm', source: 'act' };
  return { state: 'scoped', source: 'delhi', hospital: Boolean(hospital),
    reason: 'The event and original registration are both in Delhi. Start with the registrar holding the entry. Current residence alone does not identify that registrar.' };
}

export function conflictingClaims(a, b) {
  return Boolean(a && b && a.jurisdiction === b.jurisdiction && a.category === b.category &&
    a.scope === b.scope && a.claim !== 'unclear' && b.claim !== 'unclear' && a.claim !== b.claim);
}

export function reviewPacket(category, sourceIds, readings = ['unclear', 'unclear'], jurisdiction = 'Unknown', recordType = 'birth') {
  if (!Object.hasOwn(categories, category) || !regions.includes(jurisdiction) ||
      !['birth', 'death'].includes(recordType) || !Array.isArray(readings) || readings.length !== 2 ||
      !readings.every(v => ['unclear', 'required', 'not required'].includes(v)) || sourceIds.length !== 2 ||
      sourceIds[0] === sourceIds[1] || !sourceIds.every(id => Object.hasOwn(sources, id))) return null;
  return { schemaVersion: 1, category, sourceIds, readings, jurisdiction, recordType, status: 'Needs editorial review',
    checked: '2026-12-24', sources: sourceIds.map(id => sources[id]) };
}
