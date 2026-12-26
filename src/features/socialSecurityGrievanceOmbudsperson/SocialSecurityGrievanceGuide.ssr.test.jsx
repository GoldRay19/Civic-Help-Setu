import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import routes from '../../learn/routes/social-security-grievance-ombudsperson.js';
import SocialSecurityGrievanceGuide from './SocialSecurityGrievanceGuide.jsx';
import { getDefaultCatalogSnapshot, mergeAmendedOrders } from './engine.js';

describe('SocialSecurityGrievanceGuide SSR & route registry (#6237)', () => {
  it('registers a valid auto-discovered Learn route without a leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('social-security-grievance-ombudsperson');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders cleanly via SSR with a single h1, disclaimers, stale/unavailable notices, and official sources', () => {
    const html = renderToStaticMarkup(
      <SocialSecurityGrievanceGuide initialCatalog={getDefaultCatalogSnapshot()} now="2026-12-26" />
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Social Security Scheme Grievance Ombudsperson Jurisdiction');
    expect(html).toContain('does not predict grievance outcomes');
    expect(html).toContain('Stale-data notice');
    expect(html).toContain('Unavailable-source notice');
    expect(html).toContain('EPFO Grievance Redressal — EPFiGMS');
    expect(html).toContain('https://epfigms.gov.in/');
    expect(html).toContain('https://pensionsahayak.pfrda.org.in/');
    expect(html).toContain('https://cms.rbi.org.in/');
    expect(html).toContain('Overlap / Editorial Review');
    expect(html).toContain('source unavailable via verified HTTPS');
  });

  it('renders amended and superseded orders, transitions, and blank-safe printable summaries', () => {
    const base = getDefaultCatalogSnapshot();
    const amendedOrders = mergeAmendedOrders(base.orders, [
      {
        orderId: 'ord-rbi-ios-2026-amend',
        version: 2,
        status: 'amended',
        supersedesOrderId: 'ord-rbi-ios-2021',
        orderType: 'regulatory-scheme',
        caseReference: 'RB-IOS-AMEND-SSR-2026',
        title: 'SSR Amended RB-IOS Escalation Note',
        authorityId: 'auth-rbi-ios',
        authorityName: 'Reserve Bank of India (RBI)',
        jurisdiction: 'All India',
        publicationDate: '2026-10-01',
        effectiveDate: '2026-10-15',
        lastVerifiedDate: '2026-12-26',
        summary: 'Private ref 9876543210 must be redacted.',
        beneficiaryName: 'Should Never Appear',
        sourceId: 'src-rbi-cms',
      },
    ]);

    const html = renderToStaticMarkup(
      <SocialSecurityGrievanceGuide
        initialTab="orders"
        initialCatalog={{ ...base, orders: amendedOrders }}
        now="2026-12-26"
      />
    );

    expect(html).toContain('RB-IOS-AMEND-SSR-2026');
    expect(html).toContain('amended (v2)');
    expect(html).toContain('superseded (v1)');
    expect(html).toContain('[REDACTED-PHONE]');
    expect(html).not.toContain('9876543210');
    expect(html).not.toContain('Should Never Appear');
    expect(html).toContain('EPF Appellate Tribunal Merged into CGIT-cum-Labour Courts');
    expect(html).toContain('NSDL CRA Renamed to Protean CRA');
  });
});
