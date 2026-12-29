import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import StateScholarshipLifecycleNavigator from './StateScholarshipLifecycleNavigator.jsx';

describe('StateScholarshipLifecycleNavigator SSR smoke test', () => {
  it('renders valid static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StateScholarshipLifecycleNavigator />
      </MemoryRouter>,
    );
    expect(html).toContain('State Scholarship Lifecycle');
    expect(html).toContain('not affiliated with NSP');
    expect(html).toContain('role="tablist"');
  });
});
