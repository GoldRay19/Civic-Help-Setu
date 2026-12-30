import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import FloodedRoadClosureTool from './FloodedRoadClosureTool.jsx';

describe('FloodedRoadClosureTool SSR', () => {
  it('renders safely on the server with core safety messaging', () => {
    const html = renderToStaticMarkup(<FloodedRoadClosureTool />);
    expect(html).toContain('Flooded Road and Underpass Closure Verification Tool');
    expect(html).toContain('Never Enter Flooded Roads or Underpasses');
    expect(html).toContain('Unverified community report');
  });
});
