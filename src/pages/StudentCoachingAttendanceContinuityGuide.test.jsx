import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import GuidePage from './StudentCoachingAttendanceContinuityGuide';

describe('Student Coaching Assistance Attendance and Benefit Continuity Guide', () => {
  it('renders the issue-specific workflow and jurisdiction controls', () => {
    const html = renderToStaticMarkup(<GuidePage />);
    expect(html).toContain("Student Coaching Assistance Attendance and Benefit Continuity Guide");
    expect(html).toContain('State / Union Territory');
    expect(html).toContain('Step-by-step checklist');
  });
  it('explains the feature-specific rules without inventing programme terms', () => {
    const html = renderToStaticMarkup(<GuidePage />);
    expect(html).toContain("There is no universal attendance percentage or guaranteed continuation period. Follow the exact current programme notice and share medical or identity documents only through an official channel when required.");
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
