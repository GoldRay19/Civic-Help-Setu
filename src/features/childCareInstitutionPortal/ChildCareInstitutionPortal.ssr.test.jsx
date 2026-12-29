import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ChildCareInstitutionPortal from './ChildCareInstitutionPortal.jsx';
import {
  AuthorityGuidancePanel,
  OfficialSourcesPanel,
  SafeReportingPanel,
} from './SafeReportingAndGuidance.jsx';

describe('ChildCareInstitutionPortal SSR safety (#6462)', () => {
  it('renders cleanly without browser window or localStorage globals', () => {
    const html = renderToStaticMarkup(<ChildCareInstitutionPortal referenceDate="2026-12-28" />);
    expect(html).toContain('Child Care Institution Recognition, Inspection');
    expect(html).toContain('Childline 1098');
    expect(html).toContain('Section 74');
    expect(html).toContain('Illustrative sample');
    expect(html).toContain('Stale source (&gt;180 days)');
    expect(html).toContain('Source unavailable');
    expect(html).toContain('Conflicting official disclosures flagged');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });

  it('renders empty and dataError states cleanly', () => {
    const emptyHtml = renderToStaticMarkup(
      <ChildCareInstitutionPortal institutions={[]} referenceDate="2026-12-28" />
    );
    expect(emptyHtml).toContain('No records match the current filters');

    const errorHtml = renderToStaticMarkup(
      <ChildCareInstitutionPortal
        institutions={[]}
        dataError="Simulated upstream outage."
        referenceDate="2026-12-28"
      />
    );
    expect(errorHtml).toContain('Simulated upstream outage.');
  });

  it('renders all sub-panels cleanly in SSR', () => {
    const authorityHtml = renderToStaticMarkup(<AuthorityGuidancePanel referenceDate="2026-12-28" />);
    expect(authorityHtml).toContain('Form 27');
    expect(authorityHtml).toContain('Form 46');
    expect(authorityHtml).toContain('DWCDO');

    const reportingHtml = renderToStaticMarkup(
      <SafeReportingPanel
        references={[]}
        onAddReference={() => {}}
        onDeleteReference={() => {}}
        onClearAllReferences={() => {}}
        recoveredFromCorruption={false}
        referenceDate="2026-12-28"
      />
    );
    expect(reportingHtml).toContain('Childline 1098');
    expect(reportingHtml).toContain('On-Device Masked Reference Log');

    const sourcesHtml = renderToStaticMarkup(<OfficialSourcesPanel referenceDate="2026-12-28" />);
    expect(sourcesHtml).toContain('Mission Vatsalya');
    expect(sourcesHtml).toContain('NCPCR eBaalNidan');
  });
});
