import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import HostelMessContractExplorer from './HostelMessContractExplorer.jsx';

describe('HostelMessContractExplorer SSR', () => {
  it('renders cleanly to static markup without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HostelMessContractExplorer />
      </MemoryRouter>,
    );
    expect(html).toContain('Student Hostel Mess Contract');
    expect(html).toContain('Student identities are never published');
    expect(html).toContain('Official Record');
  });
});
