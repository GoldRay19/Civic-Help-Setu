// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RealEstateReraMonitor from './RealEstateReraMonitor.jsx';
import { clearMonitorState } from './storage.js';

afterEach(() => {
  cleanup();
  clearMonitorState();
});

function renderMonitor(props = {}) {
  return render(
    <MemoryRouter>
      <RealEstateReraMonitor {...props} />
    </MemoryRouter>
  );
}

describe('RealEstateReraMonitor UI', () => {
  it('renders independent disclaimer, state router, and switches to Haryana dual bench', () => {
    renderMonitor();
    expect(screen.getByText(/Independent Informational Platform:/i)).toBeTruthy();
    expect(screen.getByText(/NOT connected to any live State RERA registry/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('State / UT'), {
      target: { value: 'haryana' },
    });
    expect(screen.getByLabelText('Haryana bench jurisdiction')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Haryana bench jurisdiction'), {
      target: { value: 'gurugram' },
    });
    expect(
      screen.getByRole('heading', { name: /HRERA Gurugram Bench/i })
    ).toBeTruthy();
  });

  it('supports keyboard tab navigation (ArrowRight, End, Home)', () => {
    renderMonitor();
    const firstTab = screen.getByRole('tab', { name: /1\. Registration & Routing/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(
      screen.getByRole('heading', { name: /Missing Data vs\. Verified Non-Compliance/i })
    ).toBeTruthy();

    const disclosureTab = screen.getByRole('tab', { name: /2\. Missing vs Non-Compliance/i });
    fireEvent.keyDown(disclosureTab, { key: 'End' });
    expect(
      screen.getByRole('heading', { name: /Plain-Language RERA Glossary/i })
    ).toBeTruthy();

    const glossaryTab = screen.getByRole('tab', { name: /8\. Glossary/i });
    fireEvent.keyDown(glossaryTab, { key: 'Home' });
    expect(
      screen.getByRole('heading', { name: /State \/ UT RERA Registry & Exemption Finder/i })
    ).toBeTruthy();
  });

  it('distinguishes missing/outage data from non-compliance interactively', () => {
    renderMonitor({ initialTab: 'disclosure' });
    fireEvent.change(screen.getByLabelText(/2\. What did you observe/i), {
      target: { value: 'portal_down_or_unreachable' },
    });
    expect(
      screen.getByText(/Portal Unavailable \(NOT Non-Compliance\)/i)
    ).toBeTruthy();
  });

  it('validates, saves, redacts, and deletes follow-up entries with empty state', () => {
    renderMonitor({ initialTab: 'followup' });
    expect(screen.getByText(/No local follow-up entries yet/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save local follow-up/i }));
    expect(screen.getByRole('alert')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Short project label/i), {
      target: { value: 'Sector 45 check' },
    });
    fireEvent.change(screen.getByLabelText(/Notes \(auto-redacted/i), {
      target: { value: 'Saw brochure email secret@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local follow-up/i }));

    expect(screen.getByText('Sector 45 check')).toBeTruthy();
    expect(screen.queryByText(/secret@example\.com/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Delete entry/i }));
    expect(screen.getByText(/No local follow-up entries yet/i)).toBeTruthy();
  });

  it('shows stale, unavailable, and conflicting source badges and handles empty search', () => {
    renderMonitor({ initialTab: 'sources' });
    expect(screen.getAllByText(/Stale — Re-verify/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Unavailable \/ Legacy/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Conflicting Records/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText(/Search authority or state/i), {
      target: { value: 'zzzz-no-match' },
    });
    expect(screen.getByText(/No sources match your filter/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getAllByText(/MahaRERA/i).length).toBeGreaterThanOrEqual(1);
  });

  it('supports loading, error, retry, and bilingual toggle states', () => {
    renderMonitor({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading RERA reference rules/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Return to guide/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview error state/i }));
    expect(screen.getByText(/NO_LIVE_FEED/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Return to guide/i }));

    fireEvent.change(screen.getByLabelText('Language'), {
      target: { value: 'hi' },
    });
    expect(
      screen.getByText(/रियल एस्टेट परियोजना पंजीकरण एवं तिमाही प्रकटीकरण मॉनिटर/)
    ).toBeTruthy();
  });
});
