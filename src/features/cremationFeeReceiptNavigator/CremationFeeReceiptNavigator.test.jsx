// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import CremationFeeReceiptNavigator from './CremationFeeReceiptNavigator.jsx';
import routeDefs from '../../learn/routes/public-cremation-fee-receipt-grievance-navigator.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderPage() {
  return render(
    <MemoryRouter>
      <CremationFeeReceiptNavigator referenceDate="2026-12-30" />
    </MemoryRouter>,
  );
}

describe('CremationFeeReceiptNavigator UI (#7896)', () => {
  it('renders cleanly during SSR with single h1, skip link, and official links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CremationFeeReceiptNavigator referenceDate="2026-12-30" />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Skip to main content');
    expect(html).toContain('https://mcdonline.nic.in/portal/cremationDetails');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('No unverified fee rates');
  });

  it('supports filtering jurisdictions, empty state recovery, and selecting an unlisted city', () => {
    renderPage();

    const search = screen.getByLabelText(/Search city, state, or authority/i);
    fireEvent.change(search, { target: { value: 'zzzz-unknown-place' } });
    expect(
      screen.getByText(/No indexed jurisdictions matched your search or filter/i),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(screen.getByText(/Showing 9 of 9 jurisdiction record/i)).toBeTruthy();

    fireEvent.change(search, { target: { value: 'Chennai' } });
    expect(document.querySelector('.cfrn-badge--conflict')?.textContent).toBe('Conflict');
    expect(screen.getByText(/Conflicting official notices reported/i)).toBeTruthy();
  });

  it('registers a valid learn route definition with unique slug and lazy loader', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('public-cremation-fee-receipt-grievance-navigator');
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(routeDefs[0].title).toContain('Cremation');
    expect(typeof routeDefs[0].load).toBe('function');
  });

  it('shows validation errors on invalid submission and rejects non-government URLs', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText(/Official notice \/ circular URL/i), {
      target: { value: 'https://unofficial-site.example.com/fee-sheet' },
    });
    fireEvent.change(screen.getByLabelText(/Factual summary/i), {
      target: { value: 'Short' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate complaint note/i }));

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Enter a valid service date in YYYY-MM-DD format.');
    expect(alert.textContent).toContain('Only official HTTPS .gov.in or .nic.in links');
    expect(alert.textContent).toContain('at least 15 characters');
  });

  it('completes the primary grievance flow with PII redaction, clipboard fallback, and clear', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: vi.fn().mockRejectedValue(new Error('denied')),
      },
    });

    renderPage();

    fireEvent.change(screen.getByLabelText(/^Jurisdiction \*/i), {
      target: { value: 'up_lmc' },
    });
    fireEvent.change(screen.getByLabelText(/Service date/i), {
      target: { value: '2026-12-20' },
    });
    fireEvent.change(screen.getByLabelText(/Amount paid or requested/i), {
      target: { value: '1500' },
    });
    fireEvent.change(screen.getByLabelText(/Factual summary/i), {
      target: {
        value:
          'Only a plain slip was given without a published rate citation. Phone 9876543210 was noted.',
      },
    });

    expect(screen.getByText(/Possible personal or sensitive data detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Generate complaint note/i }));

    const heading = screen.getByRole('heading', {
      name: /Generated complaint preparation note/i,
    });
    expect(heading).toBeTruthy();
    const draftRegion = heading.parentElement.querySelector('pre');
    expect(draftRegion.textContent).toContain('Lucknow Municipal Corporation');
    expect(draftRegion.textContent).toContain('https://lmc.up.nic.in/services');
    expect(draftRegion.textContent).toContain('2026-05-01');
    expect(draftRegion.textContent).toContain('[REDACTED-PHONE]');
    expect(draftRegion.textContent).not.toContain('9876543210');
    expect(screen.getByText(/Source freshness warning/i)).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Copy draft/i }));
    });
    expect(
      screen.getByText(/Clipboard access was blocked by the browser/i),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear draft/i }));
    expect(
      screen.queryByRole('heading', { name: /Generated complaint preparation note/i }),
    ).toBeNull();
  });

  it('requires local body name when using Other / Unlisted jurisdiction', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText(/^Jurisdiction \*/i), {
      target: { value: 'other_unlisted' },
    });
    fireEvent.change(screen.getByLabelText(/Service date/i), {
      target: { value: '2026-12-21' },
    });
    fireEvent.change(screen.getByLabelText(/Factual summary/i), {
      target: {
        value: 'Asked for an itemized receipt and rate board citation at the municipal office.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate complaint note/i }));

    expect(screen.getByRole('alert').textContent).toContain(
      'Enter the municipality, panchayat, or local body name',
    );
  });
});
