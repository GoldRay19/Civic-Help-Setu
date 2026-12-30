import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RoadCrashVictimAssistanceHub from './RoadCrashVictimAssistanceHub.jsx';

describe('RoadCrashVictimAssistanceHub SSR', () => {
  it('renders cleanly on the server without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RoadCrashVictimAssistanceHub />
      </MemoryRouter>,
    );
    expect(html).toContain('Road Crash Victim Assistance');
    expect(html).toContain('tel:112');
    expect(html).toContain('Phase 1 — Immediate Emergency Contact Only');
    expect(html).not.toContain('type="file"');
  });
});
