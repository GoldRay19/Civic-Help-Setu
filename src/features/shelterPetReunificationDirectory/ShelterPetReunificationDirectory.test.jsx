// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ShelterPetReunificationDirectory from './ShelterPetReunificationDirectory.jsx';
import { STORAGE_KEY } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <ShelterPetReunificationDirectory {...props} />
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('ShelterPetReunificationDirectory UI & accessibility', () => {
  it('renders skip link, helplines, provider policy metadata, unconfirmed labels, and official links', () => {
    renderWorkspace();

    expect(screen.getByText('Skip to main directory content')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Public Shelter Pet Accommodation & Animal Reunification Directory',
    );
    expect(screen.getAllByText('[UNCONFIRMED]').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('[OUTDATED]').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('1962').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('1077').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Published pet policy/i).length).toBeGreaterThanOrEqual(5);
    expect(screen.getAllByText(/Capacity \/ update status/i).length).toBeGreaterThanOrEqual(5);
    expect(screen.getAllByText(/Official contact/i).length).toBeGreaterThanOrEqual(5);
  });

  it('switches language across English, Hindi, and Tamil with matching lang attribute', () => {
    renderWorkspace();
    const main = screen.getByRole('main');
    expect(main.getAttribute('lang')).toBe('en');

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(main.getAttribute('lang')).toBe('hi');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'सार्वजनिक आश्रय पालतू आवास',
    );

    fireEvent.click(screen.getByRole('button', { name: 'தமிழ்' }));
    expect(main.getAttribute('lang')).toBe('ta');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'பொது தங்குமிட செல்லப்பிராணி',
    );
  });

  it('supports keyboard navigation across tabs', () => {
    renderWorkspace();
    const firstTab = screen.getByRole('tab', { name: /1\. Provider Directory/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });

    const secondTab = screen.getByRole('tab', { name: /2\. Reunification & Boarding/i });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Safe Animal Reunification & Temporary Boarding Guide/i)).toBeTruthy();

    fireEvent.keyDown(secondTab, { key: 'End' });
    const lastTab = screen.getByRole('tab', { name: /6\. Privacy & Glossary/i });
    expect(lastTab.getAttribute('aria-selected')).toBe('true');
  });

  it('filters providers to isolate unconfirmed community reports and handles empty state', () => {
    renderWorkspace();

    const tierSelect = screen.getByLabelText(/Verification status/i);
    fireEvent.change(tierSelect, { target: { value: 'unconfirmed_community' } });
    expect(screen.getByText(/Community Report: Park-Side Covered Pet Corner/i)).toBeTruthy();

    const searchInput = screen.getByLabelText(/Search provider or policy/i);
    fireEvent.change(searchInput, { target: { value: 'zzzz-no-such-shelter' } });
    expect(screen.getByText('No matching providers found')).toBeTruthy();
  });

  it('never writes to localStorage until explicit opt-in and wipes data on disable', () => {
    renderWorkspace();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(null);

    fireEvent.click(screen.getByRole('tab', { name: /3\. Evacuation Checklist/i }));
    const checkbox = screen.getByLabelText(/Secure leash, harness/i);
    fireEvent.click(checkbox);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(null);

    fireEvent.click(screen.getByRole('button', { name: /Enable local browser saving/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('chk_carrier');

    fireEvent.click(screen.getByRole('button', { name: /Disable & wipe saved data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(null);
  });

  it('generates redacted [UNCONFIRMED] community report draft without leaking owner details or GPS', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /5\. Community Report Draft/i }));

    fireEvent.change(screen.getByLabelText(/Coarse city, district, or ward/i), {
      target: { value: 'South Ward near 12.9716, 77.5946' },
    });
    fireEvent.change(screen.getByLabelText(/Factual summary/i), {
      target: { value: 'Owner: Priya Nair phone 9876543210 reported temporary crates at Door 8.' },
    });
    fireEvent.click(screen.getByLabelText(/I confirm this unconfirmed report excludes/i));
    fireEvent.click(screen.getByRole('button', { name: /Build unsent \[UNCONFIRMED\] draft/i }));

    const preview = screen.getByText(/"verificationTier": "unconfirmed_community"/i);
    expect(preview.textContent).not.toContain('Priya Nair');
    expect(preview.textContent).not.toContain('9876543210');
    expect(preview.textContent).not.toContain('12.9716');
    expect(preview.textContent).not.toContain('Door 8');
  });

  it('renders loading and recoverable error states', () => {
    const { unmount } = renderWorkspace({ initialState: 'loading' });
    expect(screen.getByText('Loading pet accommodation directory')).toBeTruthy();
    unmount();

    renderWorkspace({ initialState: 'error' });
    expect(screen.getByText('Could not load directory')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByText(/matching entries/i)).toBeTruthy();
  });
});
