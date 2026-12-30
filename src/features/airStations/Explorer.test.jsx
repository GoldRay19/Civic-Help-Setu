// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Explorer from './Explorer';
import data from './data';
import { coverage, csv, parse, filterStations, formatMeasurementTimestamp, readingFreshness } from './model';
const now = Date.parse(data.ingested);
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
it('counts zero, skips null and fills missing periods', () => {
  const series = {
    ...data.stations[0].series[0],
    readings: [
      { year: 2022, value: 0 },
      { year: 2024, value: null },
    ],
  };
  expect(coverage([2022, 2023, 2024], series)).toEqual({
    rows: [
      { year: 2022, value: 0 },
      { year: 2023, value: null },
      { year: 2024, value: null },
    ],
    count: 1,
    percent: 33.3,
  });
  expect(csv(data, data.stations[0], series)).toContain('"Missing"');
});
it('validates date boundaries, jurisdiction, duplicates and unit changes', () => {
  expect(parse(data, now)).toBe(data);
  expect(() => parse(data, now - 1)).toThrow();
  for (const mutate of [
    (d) => d.stations.push(d.stations[0]),
    (d) => (d.stations[0].jurisdiction = 'Other'),
    (d) => (d.sources.inventory.published = '2023-02-29'),
    (d) => (d.sources.inventory.url = 'https://example.org/'),
    (d) => (d.stations[0].series[0].readings[1].unit = 'mg/m³'),
    (d) => (d.stations[0].series[0].readings[1].year = 2022),
    (d) => (d.stations[0].series[0].readings[0].value = ''),
  ]) {
    const copy = structuredClone(data);
    mutate(copy);
    expect(() => parse(copy, now)).toThrow();
  }
});
it('formats equivalent timestamp offsets in the declared time zone and flags stale or future readings', () => {
  const utc = formatMeasurementTimestamp('2026-12-30T00:00:00Z', 'Asia/Kolkata');
  const offset = formatMeasurementTimestamp('2026-12-30T05:30:00+05:30', 'Asia/Kolkata');
  expect(utc).toBe(offset);
  expect(utc).toContain('5:30');
  expect(readingFreshness(null, now)).toBe('unknown');
  expect(readingFreshness('2026-12-30T00:00:00Z', Date.parse('2026-12-30T07:00:00Z'))).toBe('stale');
  expect(readingFreshness('2026-12-30T08:00:00Z', Date.parse('2026-12-30T07:00:00Z'))).toBe('future');
});
it('preserves a relocation-history fixture without changing station identity', () => {
  const moved = structuredClone(data);
  moved.stations[0].history = [{
    kind: 'Relocation',
    date: '2024-01-01',
    note: 'Fixture event used to verify that history entries are preserved.',
    source: 'inventory',
  }];
  const parsed = parse(moved, Date.parse(data.ingested));
  expect(parsed.stations[0].id).toBe(data.stations[0].id);
  expect(parsed.stations[0].history[0]).toMatchObject({ kind: 'Relocation', source: 'inventory' });
});
it('combines geography, authority and pollutant', () => {
  const query = {
    area: 'East Delhi',
    authority: data.stations[0].authority,
    pollutant: 'PM10',
  };
  expect(filterStations(data.stations, query)).toEqual([data.stations[1]]);
  expect(
    filterStations(data.stations, { ...query, authority: 'Other' }),
  ).toEqual([]);
});
function open(load) {
  vi.setSystemTime(now + 91 * 86400000);
  render(
    <MemoryRouter>
      <Explorer load={load} />
    </MemoryRouter>,
  );
}
it('selects a station and pollutant and offers sourced data and link reporting', async () => {
  open();
  fireEvent.change(await screen.findByLabelText('Area'), {
    target: { value: 'East Delhi' },
  });
  fireEvent.change(screen.getByLabelText('Pollutant'), {
    target: { value: 'PM2.5' },
  });
  expect(screen.getByText('446')).toBeTruthy();
  expect(
    decodeURIComponent(screen.getByText(/Download selected/).href),
  ).toContain(data.sources.assessment.url);
  expect(screen.getAllByText(/Not reported by source · display time zone Asia\/Kolkata/)).toHaveLength(2);
  expect(screen.getByText(/Pollutants and official health context/i)).toBeTruthy();
  expect(screen.getByText(/AQI requires its prescribed averaging periods/i)).toBeTruthy();
  expect(screen.getAllByText(/Stale source/)).toHaveLength(3);
  expect(screen.getAllByText(/Report broken/)[0].href).toContain('issues/new');
  fireEvent.click(screen.getByText('Reset filters'));
  expect(screen.getByText('226')).toBeTruthy();
});
it('retries retrieval and empty data and displays a sourced amendment', async () => {
  const revision = structuredClone(data);
  revision.version = 'revision-2';
  revision.sources.inventory.url = null;
  revision.stations[0].history = [
    {
      kind: 'Relocation',
      date: '2024-01-01',
      note: 'Test amendment',
      source: 'assessment',
    },
  ];
  open(
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce({ ...data, stations: [] })
      .mockResolvedValue(revision),
  );
  fireEvent.click(await screen.findByText('Retry'));
  await screen.findByText(/No stations/);
  fireEvent.click(screen.getByText('Retry'));
  await screen.findByText(/Relocation/);
  expect(screen.getByText('Test amendment')).toBeTruthy();
  expect(screen.getByText(/Source unavailable/)).toBeTruthy();
});
