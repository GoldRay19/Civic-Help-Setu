// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import UrbanFloodingDrainageHub from './UrbanFloodingDrainageHub.jsx';

afterEach(() => {
  cleanup();
});

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('UrbanFloodingDrainageHub UI & accessibility (#6915)', () => {
  it('renders single h1, skip link, non-government notice, and official source provenance at point of use', () => {
    render(<UrbanFloodingDrainageHub storage={createMemoryStorage()} storageScope="t1" />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Skip to main content/i).getAttribute('href')).toBe('#ufda-main-content');
    expect(screen.getByText(/information and navigation aid only/i)).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /portal\.mcgm\.gov\.in/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2026-12-01/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/BMC-SWD-2026\.12/).length).toBeGreaterThan(0);
  });

  it('supports keyboard tablist navigation (ArrowRight, ArrowLeft, Home, End)', () => {
    render(<UrbanFloodingDrainageHub storage={createMemoryStorage()} storageScope="t2" />);
    const routeTab = screen.getByRole('tab', { name: 'Guided Routing' });
    const docsTab = screen.getByRole('tab', { name: 'Documents & Draft' });
    const sourcesTab = screen.getByRole('tab', { name: 'Sources & Corrections' });

    routeTab.focus();
    fireEvent.keyDown(routeTab, { key: 'ArrowRight' });
    expect(docsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(docsTab, { key: 'End' });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(sourcesTab, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: 'Hotspot Accountability' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Hotspot Accountability' }), { key: 'Home' });
    expect(routeTab.getAttribute('aria-selected')).toBe('true');
  });

  it('shows immediate safety warning and switches authority caveats by jurisdiction', () => {
    render(<UrbanFloodingDrainageHub storage={createMemoryStorage()} storageScope="t3" />);
    fireEvent.click(screen.getByLabelText(/Immediate danger present/i));
    expect(screen.getByText(/Immediate safety warning/i)).toBeTruthy();
    expect(screen.getByText(/112/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ City \/ Local body/i), {
      target: { value: 'ka_bengaluru_bbmp' },
    });
    expect(screen.getAllByText(/Outdated/i).length).toBeGreaterThan(0);
  });

  it('handles validation errors, PII redaction, private-note exclusion, and privacy-gated exports', () => {
    render(<UrbanFloodingDrainageHub storage={createMemoryStorage()} storageScope="t4" />);
    fireEvent.click(screen.getByRole('tab', { name: 'Documents & Draft' }));

    fireEvent.click(screen.getByRole('button', { name: /Validate local draft/i }));
    expect(screen.getByText(/Enter a general ward or zone label/i)).toBeTruthy();

    const copyBtn = screen.getByRole('button', { name: /Copy packet/i });
    expect(copyBtn.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText(/Observation summary/i), {
      target: { value: 'Waterlogging near culvert; call 9876543210 for details.' },
    });
    fireEvent.change(screen.getByLabelText(/Private note/i), {
      target: { value: 'PRIVATE_ACK_XYZ_999' },
    });
    expect(screen.getByText(/Sensitive data auto-redacted/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED_PHONE\]/)).toBeTruthy();
    expect(screen.queryByText(/PRIVATE_ACK_XYZ_999/)).toBeTruthy(); // present in textarea value only
    const preview = screen.getByText(/NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY/);
    expect(preview.textContent).not.toContain('PRIVATE_ACK_XYZ_999');

    fireEvent.change(screen.getByLabelText(/Observation summary/i), {
      target: { value: 'Found SCADA override code on drain pump door.' },
    });
    expect(screen.getByText(/Export blocked/i)).toBeTruthy();
    expect(copyBtn.disabled).toBe(true);
  });

  it('handles empty filter state and reset in Hotspot Accountability panel', () => {
    render(<UrbanFloodingDrainageHub storage={createMemoryStorage()} storageScope="t5" />);
    fireEvent.click(screen.getByRole('tab', { name: 'Hotspot Accountability' }));
    fireEvent.change(screen.getByLabelText(/Search sample hotspots/i), {
      target: { value: 'no-match-query-12345' },
    });
    expect(screen.getByText(/No illustrative hotspots match your filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear all filters/i }));
    expect(screen.getByText(/SMP-001/)).toBeTruthy();
  });

  it('validates and queues sanitized local correction reports without modifying official catalog', () => {
    render(<UrbanFloodingDrainageHub storage={createMemoryStorage()} storageScope="t6" />);
    fireEvent.click(screen.getByRole('tab', { name: 'Sources & Corrections' }));

    fireEvent.change(screen.getByLabelText(/Suggested official replacement URL/i), {
      target: { value: 'https://evil.example.com/fake' },
    });
    fireEvent.change(screen.getByLabelText(/What needs correction/i), {
      target: { value: 'short' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Queue sanitized correction locally/i }));
    expect(screen.getByText(/must use HTTPS on a \.gov\.in or \.nic\.in domain/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Suggested official replacement URL/i), {
      target: { value: 'https://bbmp.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/What needs correction/i), {
      target: { value: 'Updated portal verification check; officer phone 9876543210.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Queue sanitized correction locally/i }));
    const queueList = screen.getByText(/Local correction queue \(1\)/i).parentElement;
    expect(within(queueList).getByText(/\[REDACTED_PHONE\]/)).toBeTruthy();
    expect(within(queueList).getByText(/Modifies official catalog: No/i)).toBeTruthy();
  });

  it('renders loading, offline, and error/retry states cleanly', () => {
    const { unmount } = render(
      <UrbanFloodingDrainageHub initialLoading storage={createMemoryStorage()} storageScope="t7" />,
    );
    expect(screen.getByText(/Loading urban flooding workflow/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Show workspace now/i }));
    expect(screen.getByText(/Decision points: identify the right authority/i)).toBeTruthy();
    unmount();

    const { unmount: unmountErr } = render(
      <UrbanFloodingDrainageHub initialError="Simulated read failure" storage={createMemoryStorage()} storageScope="t8" />,
    );
    expect(screen.getByText(/Unable to load workspace state/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry and restore workspace/i }));
    expect(screen.getByText(/Decision points: identify the right authority/i)).toBeTruthy();
    unmountErr();

    render(<UrbanFloodingDrainageHub storage={createMemoryStorage()} storageScope="t9" />);
    fireEvent.click(screen.getByRole('button', { name: /Preview offline mode/i }));
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();
  });
});
