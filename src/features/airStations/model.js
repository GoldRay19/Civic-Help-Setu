import { safeHttpUrl } from '../../utils/safeContent';
const text = (v) => typeof v === 'string' && v.trim().length > 0;
const date = (v) =>
  text(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().replace('.000Z', 'Z') === v;
const unique = (items) =>
  Array.isArray(items) && new Set(items).size === items.length;
const validId = (id) => text(id) && /^[a-z0-9-]+$/.test(id);
export function parse(data, now = Date.now()) {
  const { version, ingested, years, sources, stations } = data;
  if (
    !validId(version) ||
    !date(ingested) ||
    Date.parse(ingested) > now ||
    !unique(years) ||
    !years.length ||
    years.some(
      (y, i) =>
        !Number.isInteger(y) ||
        y < 1900 ||
        y > Number(ingested.slice(0, 4)) ||
        (i && y <= years[i - 1]),
    )
  )
    throw Error('Invalid dataset');
  for (const id of [
    'inventory',
    'assessment',
    'tender',
    ...Object.keys(sources),
  ]) {
    const s = sources[id];
    if (
      !validId(id) ||
      ![s.title, s.authority].every(text) ||
      !date(s.checked) ||
      s.checked > ingested ||
      (s.published !== null &&
        (!text(s.published) ||
          (!/^\d{4}$/.test(s.published) && !date(s.published + 'T00:00:00Z')) ||
          s.published > s.checked)) ||
      (s.warning !== undefined && !text(s.warning)) ||
      (s.url !== null &&
        !/^https:\/\/(www\.)?(dpcc\.delhigovt\.nic\.in\/uploads\/news\/|cpcb\.nic\.in\/)/.test(
          safeHttpUrl(s.url),
        ))
    )
      throw Error(`Invalid source: ${id}`);
  }
  if (!unique(stations.map((s) => s.id))) throw Error('Duplicate station ID');
  for (const s of stations) {
    if (
      !validId(s.id) ||
      s.jurisdiction !== 'Delhi' ||
      s.authority !== sources.assessment.authority ||
      ![s.name, s.area, s.status, s.type].every(text) ||
      s.inventorySource !== 'inventory' ||
      !text(s.locationNote) ||
      !s.series.length ||
      !unique(s.series.map((r) => r.pollutant))
    )
      throw Error('Invalid station');
    for (const event of s.history) {
      if (
        ![
          'Relocation',
          'Instrument change',
          'Calibration',
          'Maintenance',
        ].includes(event.kind) ||
        !date(event.date + 'T00:00:00Z') ||
        !text(event.note) ||
        !Object.hasOwn(sources, event.source)
      )
        throw Error('Invalid event');
    }
    for (const r of s.series) {
      if (
        !['PM10', 'PM2.5'].includes(r.pollutant) ||
        r.unit !== 'µg/m³' ||
        r.period !== 'Diwali day' ||
        r.source !== 'assessment' ||
        !['Asia/Kolkata', 'UTC'].includes(r.timeZone) ||
        !unique(r.readings.map((v) => v.year)) ||
        r.readings.some(
          (v) =>
            !years.includes(v.year) ||
            (v.measuredAt !== null && !isExplicitTimestamp(v.measuredAt)) ||
            (v.unit !== undefined && v.unit !== r.unit) ||
            (v.value !== null && (!Number.isFinite(v.value) || v.value < 0)),
        )
      )
        throw Error('Conflicting unit or reading');
    }
  }
  return data;
}

function isExplicitTimestamp(value) {
  return (
    typeof value === 'string' &&
    /(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

export function formatMeasurementTimestamp(value, timeZone = 'Asia/Kolkata') {
  if (!isExplicitTimestamp(value)) return 'Measurement timestamp not reported by source';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone,
      timeZoneName: 'short',
    }).format(new Date(value));
  } catch {
    return 'Measurement timestamp or time zone unavailable';
  }
}

export function readingFreshness(value, now = Date.now(), staleAfterHours = 6) {
  if (!isExplicitTimestamp(value)) return 'unknown';
  const age = now - Date.parse(value);
  if (age < 0) return 'future';
  return age > staleAfterHours * 60 * 60 * 1000 ? 'stale' : 'current';
}

export function filterStations(stations, { authority, area, pollutant }) {
  return stations.filter(
    (s) =>
      (!authority || authority === s.authority) &&
      (!area || area === s.area) &&
      s.series.some((r) => r.pollutant === pollutant),
  );
}
export function coverage(years, series) {
  const rows = years.map((year) => ({
    year,
    value: series.readings.find((r) => r.year === year)?.value ?? null,
  }));
  const count = rows.filter((r) => r.value !== null).length;
  return {
    rows,
    count,
    percent: Math.round((count * 1000) / years.length) / 10,
  };
}
export function csv(data, station, series) {
  const source = data.sources[series.source];
  const quote = (v) =>
    '"' +
    String(v)
      .replace(/^([=+@-])/, "'$1")
      .replaceAll('"', '""') +
    '"';
  const lines = coverage(data.years, series).rows.map(({ year, value }) => {
    const reading = series.readings.find((item) => item.year === year);
    return [
      station.id,
      station.area,
      station.authority,
      series.pollutant,
      series.unit,
      series.period,
      year,
      value ?? 'Missing',
      reading?.measuredAt ?? 'Not reported by source',
      series.timeZone ?? 'Not stated',
      readingFreshness(reading?.measuredAt),
      data.version,
      data.ingested,
      source.checked,
      source.url ?? 'Unavailable',
      source.warning ?? '',
    ];
  });
  return [
    [
      'Station',
      'Area',
      'Authority',
      'Pollutant',
      'Unit',
      'Period',
      'Year',
      'Value',
      'Measured At',
      'Declared Time Zone',
      'Timestamp Freshness',
      'Version',
      'Ingested',
      'Checked',
      'Source',
      'Warning',
    ],
    ...lines,
  ]
    .map((line) => line.map(quote).join(','))
    .join('\r\n');
}
