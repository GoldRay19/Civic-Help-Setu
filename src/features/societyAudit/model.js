export const jurisdictions = {
  Kerala: ['camis', 'district', 'registrar'],
  Delhi: ['societies', 'notices', 'audit', 'meeting', 'office'],
};
export const types = {
  housing: 'Housing society',
  credit: 'Thrift or credit society',
  other: 'Other or uncertain type',
};
export const examples = {
  housing:
    'Compare maintenance spending in the accounts with the meeting resolution. Keep a redacted dues receipt if relevant.',
  credit:
    'Compare the audited statement with the relevant member statement. Keep any disputed entry private. Confirm whether a separate banking authority is involved.',
  other:
    'Ask the Registrar to confirm the society class and department before using a specialised complaint route.',
};
export const statuses = [
  'Not checked',
  'Record located',
  'Not found in available records',
  'Details differ',
];
const hosts = {
  Kerala: ['camis.kerala.gov.in', 'cooperation.kerala.gov.in'],
  Delhi: ['rcs.delhi.gov.in'],
};
export function review(rows, state, now = Date.now()) {
  if (!Object.hasOwn(jurisdictions, state) || !Array.isArray(rows))
    throw Error();
  return jurisdictions[state].map((id) => {
    const matches = rows.filter((r) => r?.id === id);
    const record = matches[0];
    if (!record) return { id, problem: 'Source unavailable' };
    if (matches.length > 1)
      return { id, problem: 'Conflicting source entries' };
    try {
      const url = new URL(record.url);
      if (
        record.state !== state ||
        !hosts[state].includes(url.hostname) ||
        url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        url.port ||
        ![record.title, record.authority, record.summary].every(
          (x) => typeof x === 'string' && x.trim(),
        )
      )
        throw Error();
      const date = Date.parse(record.checked);
      if (
        new Date(date).toISOString().slice(0, 10) !== record.checked ||
        date > now
      )
        throw Error();
      const problem =
        record.status === 'unavailable'
          ? 'Source unavailable'
          : record.status !== 'reviewed'
            ? 'Unverified source'
            : now - date >= 90 * 86400000
              ? 'Stale source'
              : '';
      return { ...record, problem };
    } catch {
      return { id, problem: 'Invalid source or jurisdiction' };
    }
  });
}
export function guidance(answers) {
  if (answers.includes(statuses[3]))
    return 'Keep both versions. Ask which date, society and year each covers before drawing conclusions.';
  if (answers.includes(statuses[2]))
    return 'Request a copy or the publication reference for each missing record. Absence online does not establish a missed audit or meeting.';
  if (answers.includes(statuses[0]))
    return 'Check registration first, then the audit and meeting papers for the same financial year.';
  return 'Compare the signed dates and decisions. Finding records does not establish compliance.';
}
