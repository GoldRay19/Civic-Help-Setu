import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import CrzPublicHearingTracker from './CrzPublicHearingTracker.jsx';

describe('CrzPublicHearingTracker SSR safety', () => {
  it('renders cleanly without window or localStorage and exposes exactly one h1 heading', () => {
    const html = renderToStaticMarkup(<CrzPublicHearingTracker skipAsyncLoad />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Coastal Regulation Zone Public Hearing Document');
    expect(html).toContain('does <strong>not</strong> submit objections');
  });

  it('renders recovery guidance cleanly in error and unavailable-source modes', () => {
    const errorHtml = renderToStaticMarkup(
      <CrzPublicHearingTracker skipAsyncLoad initialLoadMode="error" />
    );
    expect(errorHtml).toContain('Unable to load notice catalog');
    expect(errorHtml).toContain('Recovery guidance');

    const unavailableHtml = renderToStaticMarkup(
      <CrzPublicHearingTracker skipAsyncLoad initialLoadMode="unavailable" />
    );
    expect(unavailableHtml).toContain('Official source temporarily unavailable');
  });
});
