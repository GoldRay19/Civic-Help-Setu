import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import GuidePage from './StudentCoachingCentreTransferGuide';

describe('Student Government Coaching Centre Batch Transfer and Centre Change Guide', () => {
  it('renders the issue-specific workflow and jurisdiction controls', () => {
    const html = renderToStaticMarkup(<GuidePage />);
    expect(html).toContain("Student Government Coaching Centre Batch Transfer and Centre Change Guide");
    expect(html).toContain('State / Union Territory');
    expect(html).toContain('Step-by-step checklist');
  });
  it('explains the feature-specific rules without inventing programme terms', () => {
    const html = renderToStaticMarkup(<GuidePage />);
    expect(html).toContain("No transfer right, seat, deadline, approval or processing time is presumed. Add official programme notices to the source register only after checking them yourself.");
    expect(html).toContain('Official source register');
    expect(html).toContain('not independently verified');
  });
  it('provides accessible progress and source safeguards', () => {
    const html = renderToStaticMarkup(<GuidePage />);
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-live');
    expect(html).toContain('https://');
  });
});
