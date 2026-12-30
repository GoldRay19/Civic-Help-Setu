import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import LandRecordMutationNavigator6913 from './LandRecordMutationNavigator6913.jsx';

describe('LandRecordMutationNavigator6913 SSR (#6913)', () => {
  it('renders cleanly without browser window or localStorage', () => {
    const html = renderToStaticMarkup(<LandRecordMutationNavigator6913 />);
    expect(html).toContain('Land Record Mutation, Inheritance and Appeal Workflow Navigator');
    expect(html).toContain('Not a government service or legal determination');
    expect(html).toContain('role="tablist"');
  });
});
