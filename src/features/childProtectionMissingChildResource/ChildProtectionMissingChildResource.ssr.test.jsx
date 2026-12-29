import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ChildProtectionMissingChildResource from './ChildProtectionMissingChildResource.jsx';

describe('ChildProtectionMissingChildResource SSR', () => {
  it('renders cleanly on the server without window/storage assumptions', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ChildProtectionMissingChildResource />
      </MemoryRouter>
    );
    expect(html).toContain('Child Protection');
    expect(html).toContain('112');
    expect(html).toContain('1098');
    expect(html).toContain('Section 74');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
