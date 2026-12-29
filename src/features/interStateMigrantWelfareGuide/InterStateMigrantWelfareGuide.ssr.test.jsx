import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import InterStateMigrantWelfareGuide from './InterStateMigrantWelfareGuide.jsx';

describe('InterStateMigrantWelfareGuide SSR', () => {
  it('renders valid static markup on the server without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <InterStateMigrantWelfareGuide />
      </MemoryRouter>,
    );
    expect(html).toContain('Inter-State Migrant Worker Welfare and Registration Guide');
    expect(html).toContain('NOT affiliated with any government department');
  });
});
