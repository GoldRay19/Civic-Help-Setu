import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RoadAccidentEmergencyCompensationNavigator from './RoadAccidentEmergencyCompensationNavigator.jsx';

describe('RoadAccidentEmergencyCompensationNavigator SSR', () => {
  it('renders statically without window/localStorage with single h1, helplines, and disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RoadAccidentEmergencyCompensationNavigator />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Road Accident Victim Emergency Support');
    expect(html).toContain('NOT a government portal');
    expect(html).toContain('tel:112');
    expect(html).toContain('PM-RAHAT');
  });
});
