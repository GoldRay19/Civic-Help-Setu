import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import IrrigationCanalScheduleVerificationHub from './IrrigationCanalScheduleVerificationHub.jsx';

describe('IrrigationCanalScheduleVerificationHub SSR', () => {
  it('renders cleanly to static markup without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <IrrigationCanalScheduleVerificationHub />
      </MemoryRouter>,
    );
    expect(html).toContain('Irrigation Canal Schedule &amp; Water-Release Notice Verification Hub');
    expect(html).toContain('Unofficial verification aid');
    expect(html).toContain('5-Stage Verification Workflow');
    expect(html).toContain('Community Reports (Unverified)');
  });
});
