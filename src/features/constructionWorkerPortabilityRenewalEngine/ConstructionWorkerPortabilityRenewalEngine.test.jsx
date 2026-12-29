// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ConstructionWorkerPortabilityRenewalEngine from './ConstructionWorkerPortabilityRenewalEngine.jsx';
import { clearEngineState } from './storage.js';

function renderEngine(props = {}) {
  return render(
    <MemoryRouter>
      <ConstructionWorkerPortabilityRenewalEngine {...props} />
    </MemoryRouter>,
  );
}

describe('ConstructionWorkerPortabilityRenewalEngine UI (#7501)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearEngineState();
  });

  afterEach(() => {
    cleanup();
    clearEngineState();
  });

  it('renders single h1, informational-vs-official disclaimer, zero file/password inputs', () => {
    const { container } = renderEngine();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByText(/Informational Guidance Only — Not an Official Decision or Submission/i)).toBeTruthy();
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(0);
    expect(container.querySelectorAll('input[type="password"]')).toHaveLength(0);
  });

  it('supports keyboard tablist navigation across all 7 tabs', () => {
    renderEngine();
    const firstTab = screen.getByRole('tab', { name: /1\. Case & Corridor/i });
    firstTab.focus();

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /2\. Renewal & Portability/i }).getAttribute('aria-selected')).toBe('true');

    const secondTab = screen.getByRole('tab', { name: /2\. Renewal & Portability/i });
    fireEvent.keyDown(secondTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: /7\. Privacy & Export/i }).getAttribute('aria-selected')).toBe('true');

    const lastTab = screen.getByRole('tab', { name: /7\. Privacy & Export/i });
    fireEvent.keyDown(lastTab, { key: 'Home' });
    expect(screen.getByRole('tab', { name: /1\. Case & Corridor/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('displays validation errors, emergency alert, money-demand banner, and privacy detection', () => {
    renderEngine();

    fireEvent.change(screen.getByLabelText(/Worker Age/i), { target: { value: '12' } });
    expect(screen.getByText(/Worker age must be a whole number between 14 and 100/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Active worksite injury or urgent medical emergency/i));
    expect(screen.getByText(/Immediate Worksite Safety or Medical Emergency/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Informal intermediary fee or bribe was demanded/i));
    expect(screen.getByText(/Possible Unauthorized Fee \/ Bribe Demand Flagged/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Optional Non-Sensitive Preparation Notes/i), {
      target: { value: 'Phone 9876543210 Aadhaar 2345 6789 0123' },
    });
    expect(screen.getByText(/Privacy Redaction Active:/i)).toBeTruthy();
  });

  it('resolves a blocking ambiguity as reviewer and logs the action in version history', () => {
    renderEngine();
    fireEvent.click(screen.getByRole('button', { name: /Invented Case B/i }));

    fireEvent.click(screen.getByRole('tab', { name: /5\. Ambiguity Queue/i }));
    const rationales = screen.getAllByLabelText(/Reviewer Rationale/i);
    fireEvent.change(rationales[0], {
      target: { value: 'Escalated to district labour office to reconcile dual registration.' },
    });
    const recordButtons = screen.getAllByRole('button', { name: /Record reviewer note/i });
    fireEvent.click(recordButtons[0]);
    expect(screen.getAllByText(/Recorded reviewer note/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: /6\. Sources & History/i }));
    expect(screen.getAllByText(/ambiguity_updated/i).length).toBeGreaterThan(0);

    const links = screen.getAllByRole('link', { name: /Open official source/i });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute('href').startsWith('https://')).toBe(true);
      expect(link.getAttribute('rel')).toContain('noopener');
    }
  });

  it('gates jurisdiction configuration overrides by role', () => {
    renderEngine({ initialTab: 'governance' });

    fireEvent.change(screen.getByLabelText(/Official Circular \/ Override Rationale/i), {
      target: { value: 'Verified updated board circular dated 2026-12-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & apply config override/i }));
    expect(screen.getAllByText(/is not authorized to modify jurisdiction configuration/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/Active Role \(Simulation\)/i), {
      target: { value: 'source_steward' },
    });
    fireEvent.change(screen.getByLabelText(/Grace Period \(days\)/i), {
      target: { value: '120' },
    });
    fireEvent.change(screen.getByLabelText(/Official Circular \/ Override Rationale/i), {
      target: { value: 'Verified updated board circular dated 2026-12-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & apply config override/i }));
    expect(screen.getAllByText(/Applied validated override/i).length).toBeGreaterThan(0);
  });

  it('handles loading/empty/error retry, offline events, Hindi switch, and consent-gated save/clear', () => {
    renderEngine();

    fireEvent.click(screen.getByRole('button', { name: /^Loading$/i }));
    expect(screen.getByText(/Loading BOCW portability & renewal catalog/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Empty$/i }));
    expect(screen.getByText(/No matching source records found/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Error$/i }));
    expect(screen.getByText(/Could not render the portability & renewal workspace/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry workspace/i }));
    expect(screen.getByRole('heading', { name: /1\. Case Setup/i })).toBeTruthy();

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getAllByText(/Offline — working from bundled reference catalog/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByText(/निर्माण श्रमिक कल्याण लाभ पोर्टेबिलिटी और नवीनीकरण इंजन/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/भाषा/i), { target: { value: 'en' } });
    fireEvent.click(screen.getByRole('tab', { name: /7\. Privacy & Export/i }));

    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getAllByText(/Check the consent box first/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByLabelText(/I consent to save this redacted/i));
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getAllByText(/Saved redacted local draft/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Clear saved data/i }));
    expect(screen.getAllByText(/Cleared all saved browser state/i).length).toBeGreaterThan(0);
  });
});
