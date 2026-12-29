import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import LandRecordsMutationRevenueAppealWorkflow from './LandRecordsMutationRevenueAppealWorkflow.jsx';

describe('LandRecordsMutationRevenueAppealWorkflow SSR', () => {
  it('renders cleanly to static markup without browser APIs', () => {
    const html = renderToStaticMarkup(<LandRecordsMutationRevenueAppealWorkflow />);
    expect(html).toContain('Land Records Mutation and Revenue Appeal Workflow');
    expect(html).toContain('not a government portal');
    expect(html).toContain('Mutation is NOT legal title adjudication');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
