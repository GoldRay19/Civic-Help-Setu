// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import PublicAuthorityRecordsCatalogue from './PublicAuthorityRecordsCatalogue.jsx';
import { clearCatalogueState, STORAGE_KEY } from './storage.js';

function renderPage(props = {}) {
  return render(
    <MemoryRouter>
      <PublicAuthorityRecordsCatalogue {...props} />
    </MemoryRouter>,
  );
}

describe('PublicAuthorityRecordsCatalogue interactive workflow (#7508)', () => {
  beforeEach(() => {
    clearCatalogueState();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders scope boundary, filters catalogue, and shows empty state when unmatched', () => {
    renderPage();
    expect(
      screen.getByRole('heading', {
        name: 'Public Authority Records Request and Disclosure Catalogue',
      }),
    ).toBeTruthy();
    expect(screen.getByText(/Boundary: Informational Guidance vs\. Official Action/i)).toBeTruthy();

    const search = screen.getByLabelText('Search catalogue');
    fireEvent.change(search, { target: { value: 'zzzz-no-such-record-999' } });
    expect(screen.getByText('No matching catalogue entries')).toBeTruthy();
  });

  it('supports keyboard tab navigation and inspecting authority chain + ambiguity hold', () => {
    renderPage();
    const firstTab = screen.getByRole('tab', { name: /1\. Disclosure Catalogue/i });
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: 'Authority Relationship Chain' })).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Informational Guidance vs. Official Decision' }),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Describe the conflict or uncertainty/i), {
      target: { value: 'Illustrative conflicting circular reference found.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Place on Ambiguity Hold' }));
    expect(screen.getByRole('status').textContent).toMatch(/ambiguity review hold/i);
  });

  it('enforces consent-gated localStorage opt-in and purge on withdrawal', () => {
    renderPage();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Save locally \(opt-in\)/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: /Withdraw consent & purge saved data/i }),
    );
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('blocks credential prompts during draft creation and supports language toggle', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: /5\. Add Draft \/ Report/i }));
    fireEvent.change(screen.getByLabelText('Entry title'), { target: { value: 'Credential test' } });
    fireEvent.change(screen.getByLabelText('Plain-language summary'), {
      target: { value: 'Please enter your password to view records.' },
    });
    fireEvent.change(screen.getByLabelText('Holding public authority'), {
      target: { value: 'Test Public Authority' },
    });
    fireEvent.change(screen.getByLabelText('Official HTTPS URL (.gov.in / .nic.in)'), {
      target: { value: 'https://cic.gov.in/' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Draft Catalogue Entry' }));
    expect(screen.getByRole('alert').textContent).toMatch(/never prompt citizens/i);

    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'hi' } });
    expect(
      screen.getByRole('heading', { name: /लोक प्राधिकरण अभिलेख अनुरोध/i }),
    ).toBeTruthy();
  });

  it('renders offline notice, loading state, and error/retry recovery cleanly', () => {
    const { unmount } = renderPage({ initialOffline: true });
    expect(screen.getByText(/\[OFFLINE\]/)).toBeTruthy();
    unmount();

    const loading = renderPage({ initialStatus: 'loading' });
    expect(screen.getByText('Loading records catalogue')).toBeTruthy();
    loading.unmount();

    renderPage({ initialStatus: 'error', initialError: 'Simulated local error' });
    expect(screen.getByText('Unable to display catalogue')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByText(/Total Catalogue Entries/i)).toBeTruthy();
  });
});
