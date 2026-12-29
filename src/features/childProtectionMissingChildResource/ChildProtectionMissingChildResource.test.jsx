// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ChildProtectionMissingChildResource from './ChildProtectionMissingChildResource.jsx';
import { clearAllWorkspaceData } from './storage.js';

function renderResource() {
  return render(
    <MemoryRouter>
      <ChildProtectionMissingChildResource />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  clearAllWorkspaceData();
});

describe('ChildProtectionMissingChildResource UI', () => {
  it('renders emergency-first helplines, single h1, Section 74 warning, and non-affiliation notice', () => {
    renderResource();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Call 112 \(Police \/ ERSS\)/i)).toBeTruthy();
    expect(screen.getByText(/Call 1098 \(Childline\)/i)).toBeTruthy();
    expect(screen.getAllByText(/Section 74, JJ Act 2015/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Independent informational platform/i)).toBeTruthy();
  });

  it('updates routing steps when situation and jurisdiction change', () => {
    renderResource();
    fireEvent.change(screen.getByLabelText(/Situation category/i), {
      target: { value: 'railway_station_or_train' },
    });
    fireEvent.change(screen.getByLabelText(/State \/ UT/i), {
      target: { value: 'delhi_nct' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Show Official Next Steps/i }));
    expect(screen.getByText(/Call 139 \(RailMadad\)/i)).toBeTruthy();
    expect(screen.getAllByText(/\[CONFLICTING\]/i).length).toBeGreaterThanOrEqual(1);
  });

  it('supports keyboard arrow navigation across tabs, directory empty state, checklist progress, and admin validation', () => {
    renderResource();
    const firstTab = screen.getByRole('tab', { name: /Route & Next Steps/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Rules & Sources/i }).getAttribute('aria-selected')).toBe('true');

    // Checklist tab
    fireEvent.click(screen.getByRole('tab', { name: /Checklist & Export/i }));
    const firstCheckbox = screen.getAllByRole('checkbox')[0];
    fireEvent.click(firstCheckbox);
    expect(screen.getByText(/1 \/ \d+/i)).toBeTruthy();

    // Official Directory tab empty state
    fireEvent.click(screen.getByRole('tab', { name: /Official Directory/i }));
    fireEvent.change(screen.getByLabelText(/Search authority, state, or helpline/i), {
      target: { value: 'no-such-record-zzz' },
    });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(screen.getAllByText(/Mission Vatsalya Unified Portal/i).length).toBeGreaterThanOrEqual(1);

    // Admin Maintenance tab validation (error + valid)
    fireEvent.click(screen.getByRole('tab', { name: /Admin Maintenance/i }));
    const textarea = screen.getByLabelText(/Source record JSON/i);
    fireEvent.change(textarea, { target: { value: '{ "childName": "forbidden" }' } });
    fireEvent.click(screen.getByRole('button', { name: /Validate & Sanitize Draft/i }));
    expect(screen.getByText(/Draft rejected/i)).toBeTruthy();
    expect(screen.getByText(/prohibited/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Load Sample Draft/i }));
    fireEvent.click(screen.getByRole('button', { name: /Validate & Sanitize Draft/i }));
    expect(screen.getByText(/Valid PR-ready record/i)).toBeTruthy();
  });

  it('toggles bilingual Hindi copy and discreet mode cleanly', () => {
    renderResource();
    fireEvent.click(screen.getByRole('button', { name: 'हिंदी' }));
    expect(screen.getByText(/बाल संरक्षण एवं लापता बच्चा रिपोर्टिंग संसाधन/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /गोपनीय मोड: बंद/i }));
    expect(screen.getByRole('heading', { level: 1, name: /सार्वजनिक हेल्पलाइन एवं निर्देशिका संदर्भ/i })).toBeTruthy();
  });
});
