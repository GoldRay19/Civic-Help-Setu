// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import IndustrialAreaHazardCoordination from './IndustrialAreaHazardCoordination.jsx';
import routeDef from '../../learn/routes/industrial-area-hazard-coordination.js';

afterEach(() => {
  cleanup();
});

describe('IndustrialAreaHazardCoordination UI & SSR', () => {
  it('registers the auto-discovered learn route and renders SSR markup cleanly', () => {
    expect(routeDef.some((r) => r.path === 'industrial-area-hazard-coordination' && typeof r.load === 'function')).toBe(true);

    const html = renderToStaticMarkup(<IndustrialAreaHazardCoordination />);
    expect(html).toContain('<h1');
    expect(html).toContain('112');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });

  it('supports multilingual switching (en, hi, mr) and keyboard tab navigation', () => {
    render(<IndustrialAreaHazardCoordination />);
    const langSelect = screen.getByLabelText(/Language/i);
    fireEvent.change(langSelect, { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('औद्योगिक क्षेत्र');

    fireEvent.change(langSelect, { target: { value: 'mr' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('संदर्भ व्यासपीठ');

    fireEvent.change(langSelect, { target: { value: 'en' } });
    const firstTab = screen.getByRole('tab', { name: /Report Hazard/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Public Feed/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('completes submit -> moderate -> refer flow while omitting private contact & sensitive evidence from public view', () => {
    render(<IndustrialAreaHazardCoordination />);

    // Submit report with private callback & sensitive evidence
    fireEvent.change(screen.getByLabelText(/Public area \/ landmark/i), {
      target: { value: 'Sector D Public Footpath' },
    });
    fireEvent.change(screen.getByLabelText(/Public observation summary/i), {
      target: { value: 'Thick dark smoke near public school gate, contact 9876543210 for follow-up.' },
    });
    fireEvent.change(screen.getByLabelText(/Optional evidence note/i), {
      target: { value: 'Private hospital slip XYZ-99' },
    });
    fireEvent.change(screen.getByLabelText(/Evidence sensitivity/i), {
      target: { value: 'private_only' },
    });
    fireEvent.click(screen.getByLabelText(/Submit anonymously/i));
    fireEvent.change(screen.getByLabelText(/Optional private callback/i), {
      target: { value: 'resident.private@example.org' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit hazard report/i }));
    expect(screen.getByRole('status').textContent).toContain('RPT-8351-106');

    // Public resident is blocked by RBAC in Coordination Queue
    fireEvent.click(screen.getByRole('tab', { name: /Coordination Queue/i }));
    expect(screen.getByText(/Access Control/i)).toBeTruthy();

    // Switch role to Coordinator, approve & refer RPT-8351-106
    fireEvent.change(screen.getByLabelText(/Workspace Role/i), {
      target: { value: 'coordinator' },
    });
    const refInput = screen.getByLabelText(/Source \/ Referral \/ Escalation Reference/i, {
      selector: '#ref-RPT-8351-106',
    });
    fireEvent.change(refInput, { target: { value: 'MPCB-REF-2026-999' } });
    fireEvent.click(screen.getAllByRole('button', { name: /Approve Public/i })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: /Refer to Authority/i })[0]);

    // Verify public feed displays report + source ref, omits contact & sensitive evidence
    fireEvent.click(screen.getByRole('tab', { name: /Public Feed/i }));
    const article = screen.getByRole('article', { name: /Public report RPT-8351-106/i });
    expect(article.textContent).toContain('Sector D Public Footpath');
    expect(article.textContent).toContain('MPCB-REF-2026-999');
    expect(article.textContent).toContain('1 sensitive evidence item(s) omitted');
    expect(article.textContent).not.toContain('resident.private@example.org');
    expect(article.textContent).not.toContain('9876543210');
    expect(article.textContent).not.toContain('Private hospital slip XYZ-99');
  });

  it('publishes attributed official advisory and renders privacy-preserving suppressed dashboard', () => {
    render(<IndustrialAreaHazardCoordination initialRole="authority" initialTab="advisories" />);

    fireEvent.change(screen.getByLabelText(/^Title$/i), {
      target: { value: 'Night Inspection Advisory for Sector D' },
    });
    fireEvent.change(screen.getByLabelText(/Source authority/i), {
      target: { value: 'State Pollution Control Board' },
    });
    fireEvent.change(screen.getByLabelText(/Source reference/i, { selector: '#adv-ref' }), {
      target: { value: 'SPCB-ADV-2026-77' },
    });
    fireEvent.change(screen.getByLabelText(/Summary/i), {
      target: { value: 'Public air quality check scheduled near Sector D crossing.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Publish Advisory/i }));
    expect(screen.getByText(/Night Inspection Advisory for Sector D/i)).toBeTruthy();
    expect(screen.getByText(/SPCB-ADV-2026-77/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Trends & Privacy/i }));
    expect(screen.getByText(/Privacy-Preserving Aggregate Summary/i)).toBeTruthy();
    expect(screen.getAllByText('<3').length).toBeGreaterThan(0);
  });
});
