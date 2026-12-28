const levels = {
  national: 'Central · India',
  central: 'Central · India',
  state: 'State or union territory',
  district: 'District',
  local: 'Local body'
};

const named = value => typeof value === 'string' && value.trim();
const names = values => Array.isArray(values) ? values.filter(named) : [];

export function coverage(j = {}) {
  const level = j?.level;
  const states = names(j?.states);
  const districts = names(j?.districts);
  const body = named(j?.localBody);
  const label = Object.hasOwn(levels, level) && levels[level];
  const central = level === 'national' || level === 'central';
  const complete = Boolean(label && (central || states.length) &&
    (level !== 'district' || districts.length) && (level !== 'local' || body));
  return {
    complete,
    text: [label || 'Level unknown', states.join(', '), districts.join(', '), body]
      .filter(Boolean).join(' · ')
  };
}

// Reviewed exceptions for Tamil Nadu civil registration references in the catalogue.
function officialLink(value) {
  try {
    const url = new URL(value);
    const approved = /\.(gov|nic)\.in$/.test(url.hostname) ||
      ['townpanchayat.in', 'www.crstn.org'].includes(url.hostname);
    return approved && url.protocol === 'https:' && !url.username && !url.password &&
      !url.port ? url.href : null;
  } catch {
    return null;
  }
}

export function evidence(source, conflict, now = Date.now()) {
  const url = officialLink(source?.url);
  const date = source?.lastVerified;
  const time = Date.parse(date);
  const valid = typeof date === 'string' && Number.isFinite(time) && time <= now &&
    new Date(time).toISOString().slice(0, 10) === date;
  const days = Math.floor((now - time) / 86400000);
  const freshness = !valid ? 'Unknown' : days <= 30 ? 'Recent' : days <= 90 ? 'Review due' : 'Outdated';
  let confidence = 'Higher';
  if (conflict) confidence = 'Disputed';
  else if (!url || source?.available === false) confidence = 'Unavailable';
  else if (!valid || source?.verified !== true || !named(source.name)) confidence = 'Unverified';
  else if (days > 30) confidence = 'Limited';
  return { url: source?.available === false ? null : url, date: valid ? date : 'Unknown', freshness, confidence };
}
