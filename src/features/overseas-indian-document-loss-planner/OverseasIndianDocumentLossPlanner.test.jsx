import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import OverseasIndianDocumentLossPlanner from './OverseasIndianDocumentLossPlanner';

describe('OverseasIndianDocumentLossPlanner page', () => {
  it('renders country, document and loss situation selectors', () => {
    const html = renderToStaticMarkup(<OverseasIndianDocumentLossPlanner />);
    expect(html).toContain('Overseas Indian Document Loss and Replacement Action Planner');
    expect(html).toContain('Country where the document was lost');
    expect(html).toContain('Document type');
    expect(html).toContain('What happened?');
  });

  it('shows Indian Mission and official destination source references', () => {
    const html = renderToStaticMarkup(<OverseasIndianDocumentLossPlanner />);
    expect(html).toContain('Indian Missions and Posts abroad');
    expect(html).toContain('Indian Embassy');
    expect(html).toContain('Last verified');
  });

  it('includes the action plan, evidence checklist and inquiry builder', () => {
    const html = renderToStaticMarkup(<OverseasIndianDocumentLossPlanner />);
    expect(html).toContain('Generate action plan');
    expect(html).toContain('What the authority may ask you to prepare');
    expect(html).toContain('Prepare inquiry wording');
  });

  it('communicates privacy and unsupported / conflicting source states', () => {
    const html = renderToStaticMarkup(<OverseasIndianDocumentLossPlanner />);
    expect(html).toContain('passport numbers');
    expect(html).toContain('does not upload');
    expect(html).toContain('Offline, unsupported and stale-source guidance');
  });

  it('registers the feature through the auto-discovered Learn route', () => {
    const route = readFileSync(new URL('../../learn/routes/overseas-indian-document-loss-planner.js', import.meta.url), 'utf8');
    expect(route).toContain("path: 'overseas-indian-document-loss-planner'");
    expect(route).toContain("import('../../features/overseas-indian-document-loss-planner/OverseasIndianDocumentLossPlanner.jsx')");
  });
});
