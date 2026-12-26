import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import TrackerWorkspace from './TrackerWorkspace.jsx';
import ComplianceChecklist from './ComplianceChecklist.jsx';
import { records } from './catalog.js';
import { createEmptyTrackerState } from './trackerModel.js';
import route from '../../learn/routes/food-safety-inspection-tracker.js';

describe('TrackerWorkspace SSR verification', () => {
  it('registers the auto-discovered learn route cleanly', () => {
    expect(route[0].path).toBe('food-safety-inspection-tracker');
    expect(typeof route[0].load).toBe('function');
  });

  it('renders official public records, source tier distinctions, and freshness status', () => {
    const html = renderToStaticMarkup(<TrackerWorkspace asOfDate="2026-12-25" />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Official Public Record');
    expect(html).toContain('Community Observation (Unverified)');
    expect(html).toContain('Private User Notes (Local Only)');
    expect(html).toContain('FoSCoS — Food Safety Compliance System');
    expect(html).toContain('https://foscos.fssai.gov.in/');
    expect(html).toContain('Not published / verify on source');
    expect(html).toContain('Loading live source-review verification status');
  });

  it('renders stale-source warnings when asOfDate exceeds freshness thresholds', () => {
    const html = renderToStaticMarkup(<TrackerWorkspace asOfDate="2027-04-01" />);
    expect(html).toContain('Stale-source warning');
  });

  it('renders ComplianceChecklist with privacy alert disabled exports when sensitive text exists', () => {
    const src = records.find((r) => r.id === 'in-food-safety-connect');
    const state = {
      ...createEmptyTrackerState(src.id, '2026-12-25T10:00:00.000Z'),
      privateNotes: 'OTP 482910',
    };
    const html = renderToStaticMarkup(
      <ComplianceChecklist
        state={state}
        onChange={() => {}}
        onReset={() => {}}
        records={records}
        selectedSource={src}
      />,
    );
    expect(html).toContain('Privacy protection alert:');
    expect(html).toContain('OTP or verification code');
    expect(html).toContain('Exports are paused until removed');
  });
});
