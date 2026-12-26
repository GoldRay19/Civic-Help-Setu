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
        !/^https:\/\/(www\.)?dpcc\.delhigovt\.nic\.in\/uploads\/news\//.test(
          safeHttpUrl(s.url),
        ))
    )
      throw Error('Invalid source');
  }
  if (!unique(stations.map((s) => s.id))) throw Error('Duplicate station ID');
  for (const s of stations) {
    if (
      !validId(s.id) ||
      s.jurisdiction !== 'Delhi' ||
      s.authority !== sources.assessment.authority ||
      ![s.name, s.area, s.status, s.type].every(text) ||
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
        !unique(r.readings.map((v) => v.year)) ||
        r.readings.some(
          (v) =>
            !years.includes(v.year) ||
            (v.unit !== undefined && v.unit !== r.unit) ||
            (v.value !== null && (!Number.isFinite(v.value) || v.value < 0)),
        )
      )
        throw Error('Conflicting unit or reading');
    }
  }
  return data;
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
  const lines = coverage(data.years, series).rows.map(({ year, value }) => [
    station.id,
    station.area,
    station.authority,
    series.pollutant,
    series.unit,
    series.period,
    year,
    value ?? 'Missing',
    data.version,
    data.ingested,
    source.checked,
    source.url ?? 'Unavailable',
    source.warning ?? '',
  ]);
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
