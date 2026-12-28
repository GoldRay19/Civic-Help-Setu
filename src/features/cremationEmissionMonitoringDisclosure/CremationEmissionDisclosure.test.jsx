// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CremationEmissionDisclosure from './CremationEmissionDisclosure.jsx';
import { clearReferenceEntries } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <CremationEmissionDisclosure {...props} />
    </MemoryRouter>
  );
}

beforeEach(() => {
  clearReferenceEntries();
});

afterEach(() => {
  cleanup();
});

describe('CremationEmissionDisclosure workspace', () => {
  it('renders single h1, non-verdict disclaimer, sample labels, and accessible tablist', () => {
    const { container } = renderWorkspace();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(
      screen.getByText(/Not an official filing or compliance verdict/i)
    ).toBeTruthy();
    expect(
      screen.getAllByText(/Illustrative sample/i).length
    ).toBeGreaterThan(0);
    expect(screen.getByRole('tablist')).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(5);
    expect(screen.getByRole('main')).toBeTruthy();
  });

  it('filters disclosures, shows empty state, and resets cleanly', () => {
    renderWorkspace();
    const search = screen.getByLabelText(/Search facilities, records, or references/i);
    fireEvent.change(search, { target: { value: 'no-such-record-999' } });
    expect(screen.getByText(/No disclosures match your filters/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /Reset filters/i })[0]);
    expect(
      screen.getByText(/Sample Ward 14 Electric Crematorium/i)
    ).toBeTruthy();
  });

  it('surfaces stale and unavailable source warnings clearly', () => {
    renderWorkspace();
    expect(screen.getAllByText(/Stale \(/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Source unavailable/i).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Missing access does not prove non-compliance/i)
    ).toBeTruthy();
  });

  it('supports keyboard tab navigation and displays jurisdiction routing details', () => {
    renderWorkspace();
    const explorerTab = screen.getByRole('tab', { name: /Disclosure Explorer/i });
    explorerTab.focus();
    fireEvent.keyDown(explorerTab, { key: 'ArrowRight' });
    expect(
      screen.getByRole('heading', {
        name: /Dated Source Document & Revision Timeline/i,
      })
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Authorities & Sources/i }));
    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);
    fireEvent.change(stateSelect, { target: { value: 'DL' } });
    expect(screen.getByText(/Delhi Pollution Control Committee/i)).toBeTruthy();
    expect(screen.getByText(/CAQM/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'UP' } });
    expect(screen.getByText(/Uttar Pradesh Pollution Control Board/i)).toBeTruthy();
    expect(screen.getAllByText(/Stale \(/i).length).toBeGreaterThan(0);
  });

  it('validates masked references and redacts PII in local reference log', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /Reference Log/i }));

    fireEvent.change(screen.getByLabelText(/Masked reference code/i), {
      target: { value: 'INVALID123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local reference/i }));
    expect(screen.getByRole('alert')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Masked reference code/i), {
      target: { value: 'MPCB-****-501' },
    });
    fireEvent.change(screen.getByLabelText(/Neutral factual note/i), {
      target: { value: 'Checked notice; family: Priya Rao phone 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local reference/i }));

    expect(
      screen.getByText(/automatically redacted before saving/i)
    ).toBeTruthy();
    expect(screen.getByText('MPCB-****-501')).toBeTruthy();
    expect(screen.getByText(/User-entered · Not officially confirmed/i)).toBeTruthy();
    expect(screen.queryByText(/Priya Rao/)).toBeNull();
  });

  it('supports loading, error, and retry states', () => {
    const onRetry = vi.fn();
    const { rerender } = renderWorkspace({ loading: true });
    expect(screen.getByText(/Loading disclosure metadata/i)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <CremationEmissionDisclosure
          loading={false}
          error="Source registry unavailable"
          onRetry={onRetry}
        />
      </MemoryRouter>
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('toggles English and Hindi plain-language labels and glossary', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(
      screen.getByText(/सार्वजनिक श्मशान घाट पर्यावरणीय अनुपालन/i)
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /सरल भाषा मार्गदर्शिका/i }));
    expect(
      screen.getByText(/निगरानी और प्रकटीकरण शब्दों की सरल व्याख्या/i)
    ).toBeTruthy();
  });
});
