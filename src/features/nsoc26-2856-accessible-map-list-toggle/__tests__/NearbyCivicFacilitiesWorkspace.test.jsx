// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';

// Test catalog exports
describe('Catalog exports (#2856)', () => {
  const { VIEW_MODES, FACILITY_STATUS } = require('../catalog.js');

  it('exports VIEW_MODES', () => {
    expect(VIEW_MODES).toBeDefined();
    expect(VIEW_MODES.MAP).toBe('map');
    expect(VIEW_MODES.LIST).toBe('list');
  });

  it('exports FACILITY_STATUS', () => {
    expect(FACILITY_STATUS).toBeDefined();
    expect(FACILITY_STATUS.DRAFT).toBe('draft');
    expect(FACILITY_STATUS.SUBMITTED).toBe('submitted');
    expect(FACILITY_STATUS.OFFICIAL).toBe('official');
  });
});

// Test workspace component can be imported
describe('Workspace component (#2856)', () => {
  it('can be imported', async () => {
    const { NearbyCivicFacilitiesWorkspace } = await import('../components/NearbyCivicFacilitiesWorkspace.jsx');
    expect(NearbyCivicFacilitiesWorkspace).toBeDefined();
  });

  it('renders h1 title', async () => {
    const { render } = await import('@testing-library/react');
    const { NearbyCivicFacilitiesWorkspace } = await import('../components/NearbyCivicFacilitiesWorkspace.jsx');

    const div = document.createElement('div');
    const result = render(<NearbyCivicFacilitiesWorkspace initialLoadState="ready" />);
    const h1 = div.querySelector('h1');
    expect(h1.textContent).toContain('Nearby Civic Facilities');
  });
});