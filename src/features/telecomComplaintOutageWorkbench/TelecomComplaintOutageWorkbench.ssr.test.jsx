import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import TelecomComplaintOutageWorkbench from './TelecomComplaintOutageWorkbench.jsx';

describe('TelecomComplaintOutageWorkbench SSR safety', () => {
  it('renders cleanly on the server with single h1 and non-authority disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <TelecomComplaintOutageWorkbench />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('not a government authority');
    expect(html).toContain('Active Source Conflict');
  });
});
