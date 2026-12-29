// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StateBusPassEligibilityRulesEngine from './StateBusPassEligibilityRulesEngine.jsx';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderEngine(props = {}) {
  return render(
    <MemoryRouter>
      <StateBusPassEligibilityRulesEngine {...props} />
    </MemoryRouter>,
  );
}

describe('StateBusPassEligibilityRulesEngine UI workflow', () => {
  it('renders single h1, non-government safeguard notice, and switches between states transparently', () => {
    renderEngine();
    expect(screen.getAllByRole('heading', { level: 1 }).length).toBe(1);
    expect(screen.getByText(/NOT affiliated with any State Road Transport Corporation/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview loading/i }));
    expect(screen.getByText(/Loading bus pass rules catalog/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview empty/i }));
    expect(screen.getByText(/No operator rule profile loaded/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview error/i }));
    expect(screen.getByRole('alert').textContent).toContain('Unable to load rule snapshot');

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/Step 1: Select Operator/i)).toBeTruthy();
  });

  it('handles jurisdiction changes, GSRTC conflict, UPSRTC stale warning, and Railway/Metro guard', () => {
    renderEngine();
    const opSelect = screen.getByLabelText(/State \/ Bus Operator/i);

    fireEvent.change(opSelect, { target: { value: 'gujarat_gsrtc' } });
    expect(screen.getByText(/GSRTC renewal conflict/i)).toBeTruthy();

    fireEvent.change(opSelect, { target: { value: 'uttar_pradesh_upsrtc' } });
    expect(screen.getByText(/Source is stale, expired, or unavailable/i)).toBeTruthy();

    const classSelect = screen.getByLabelText(/Bus Service Class/i);
    fireEvent.change(classSelect, { target: { value: 'railway_or_metro' } });
    expect(screen.getByText(/State bus passes do NOT apply to trains or metro/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation (ArrowRight, Home, End) across sections', () => {
    renderEngine();
    const firstTab = screen.getByRole('tab', { name: /1\. Rules & Verdict/i });
    firstTab.focus();

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const docsTab = screen.getByRole('tab', { name: /2\. Document Variants/i });
    expect(docsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(docsTab, { key: 'End' });
    const glossaryTab = screen.getByRole('tab', { name: /7\. Glossary/i });
    expect(glossaryTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Plain-Language Bus Pass Glossary/i)).toBeTruthy();

    fireEvent.keyDown(glossaryTab, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('validates senior age / disability percent and saves redacted correction draft locally', () => {
    renderEngine();
    fireEvent.change(screen.getByLabelText(/^Pass Category$/i), {
      target: { value: 'disability' },
    });
    fireEvent.change(screen.getByLabelText(/Disability %/i), { target: { value: '150' } });
    expect(screen.getByRole('alert').textContent).toContain('between 0 and 100');

    fireEvent.change(screen.getByLabelText(/Disability %/i), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('tab', { name: /4\. Rejection & Correction/i }));
    fireEvent.change(screen.getByLabelText(/Short summary/i), {
      target: { value: 'Pass rejected; contact 9876543210 or Aadhaar 1234 5678 9012' },
    });
    expect(screen.getByRole('alert').textContent).toContain('Sensitive pattern detected');

    fireEvent.click(screen.getByRole('button', { name: /Save redacted draft locally/i }));
    expect(screen.getByText(/Saved redacted local draft/i)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.queryByText(/1234 5678 9012/)).toBeNull();
  });

  it('generates sanitized data-gap report drafts and toggles Hindi UI copy', () => {
    renderEngine();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'राज्य बस पास पात्रता',
    );

    fireEvent.change(screen.getByLabelText(/^भाषा$/i), { target: { value: 'en' } });
    fireEvent.click(screen.getByRole('tab', { name: /6\. Report Data Gap/i }));
    fireEvent.change(screen.getByLabelText(/Describe the data gap/i), {
      target: { value: 'Please update the official portal renewal circular notice.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate sanitized report draft/i }));
    expect(screen.getByText(/Generated Issue Draft/i)).toBeTruthy();
  });
});
