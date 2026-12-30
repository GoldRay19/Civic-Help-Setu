// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import StudentScholarshipStatusGuide from './StudentScholarshipStatusGuide.jsx';

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: (key) => map.delete(key),
  };
}

describe('StudentScholarshipStatusGuide', () => {
  it('completes the primary student journey with official links, dates, and disclaimers', () => {
    const store = createMemoryStorage();
    render(<StudentScholarshipStatusGuide storageOverride={store} asOfDate="2026-12-30" />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /student scholarship application status & missing-document guide/i,
      })
    ).toBeTruthy();
    expect(screen.getByText(/cannot guarantee approval/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'https://scholarships.gov.in/' })).toBeTruthy();
    expect(screen.getAllByText(/last verified:/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/state \/ jurisdiction source configuration/i), {
      target: { value: 'MH' },
    });
    expect(screen.getByRole('link', { name: 'https://mahadbt.maharashtra.gov.in/' })).toBeTruthy();
    expect(screen.getAllByText(/state of maharashtra/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /defective \/ sent back \/ suspect data/i }));
    expect(screen.getByText(/spot[a-z\s,]+returned or flagged/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /missing documents/i }));
    fireEvent.change(
      screen.getByLabelText(/status for valid family income certificate/i),
      { target: { value: 'missing' } }
    );
    expect(screen.getByText(/Missing: Valid Family Income Certificate/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /correction & grievance/i }));
    fireEvent.change(screen.getByLabelText(/recipient office/i), {
      target: { value: 'College Scholarship Desk' },
    });
    fireEvent.click(screen.getByRole('button', { name: /prepare clarification draft/i }));
    const draftRegion = screen.getByLabelText(/generated clarification draft/i);
    expect(within(draftRegion).getByText(/Subject: Request for clarification/i)).toBeTruthy();
    expect(within(draftRegion).getByText(/Missing: Valid Family Income Certificate/i)).toBeTruthy();
  });

  it('supports keyboard navigation across tabs with proper ARIA selection state', () => {
    render(<StudentScholarshipStatusGuide storageOverride={createMemoryStorage()} />);

    const stagesTab = screen.getByRole('tab', { name: /application stages/i });
    const docsTab = screen.getByRole('tab', { name: /missing documents/i });
    const deadlinesTab = screen.getByRole('tab', { name: /deadlines & sources/i });
    const correctionTab = screen.getByRole('tab', { name: /correction & grievance/i });

    stagesTab.focus();
    fireEvent.keyDown(stagesTab, { key: 'ArrowRight' });
    expect(docsTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(docsTab);

    fireEvent.keyDown(docsTab, { key: 'End' });
    expect(correctionTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(correctionTab);

    fireEvent.keyDown(correctionTab, { key: 'ArrowRight' });
    expect(stagesTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(stagesTab, { key: 'ArrowLeft' });
    expect(correctionTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(correctionTab, { key: 'Home' });
    expect(stagesTab.getAttribute('aria-selected')).toBe('true');
    expect(deadlinesTab.getAttribute('aria-selected')).toBe('false');
  });

  it('validates incomplete and malformed application details', () => {
    render(<StudentScholarshipStatusGuide storageOverride={createMemoryStorage()} asOfDate="2026-12-30" />);

    fireEvent.change(screen.getByLabelText(/submission date/i), {
      target: { value: '2026-02-30' },
    });
    fireEvent.change(screen.getByLabelText(/masked label \(optional/i), {
      target: { value: '1234 5678 9012' },
    });
    fireEvent.click(screen.getByRole('button', { name: /check application details/i }));

    const stagesPanel = screen.getByRole('tabpanel');
    expect(within(stagesPanel).getByText(/select your current application stage/i)).toBeTruthy();
    expect(within(stagesPanel).getByText(/valid submission date/i)).toBeTruthy();
    expect(within(stagesPanel).getByText(/do not enter real identifiers/i)).toBeTruthy();
  });

  it('warns on sensitive notes and redacts them in clarification drafts', () => {
    render(<StudentScholarshipStatusGuide storageOverride={createMemoryStorage()} asOfDate="2026-12-30" />);

    fireEvent.change(screen.getByLabelText(/private reminders/i), {
      target: { value: 'Do not keep Aadhaar 1234 5678 9012 or OTP 999888' },
    });
    expect(screen.getByText(/sensitive data warning/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /correction & grievance/i }));
    fireEvent.change(screen.getByLabelText(/exact status wording/i), {
      target: { value: 'My PAN ABCDE1234F and email me@example.org failed' },
    });
    fireEvent.click(screen.getByRole('button', { name: /prepare clarification draft/i }));

    expect(screen.getByText(/sensitive-looking patterns were redacted/i)).toBeTruthy();
    const draftRegion = screen.getByLabelText(/generated clarification draft/i);
    expect(within(draftRegion).queryByText(/ABCDE1234F/)).toBeNull();
    expect(within(draftRegion).queryByText(/me@example\.org/)).toBeNull();
    expect(within(draftRegion).getByText(/\[REDACTED-ID\]/)).toBeTruthy();
    expect(within(draftRegion).getByText(/\[REDACTED-EMAIL\]/)).toBeTruthy();
  });

  it('handles stale, unverified, unavailable, and fallback jurisdictions transparently', () => {
    render(<StudentScholarshipStatusGuide storageOverride={createMemoryStorage()} asOfDate="2026-12-30" />);

    fireEvent.change(screen.getByLabelText(/state \/ jurisdiction source configuration/i), {
      target: { value: 'UP' },
    });
    expect(screen.getByText(/older than 180 days/i)).toBeTruthy();
    expect(screen.getAllByText(/2026-04-10/).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/state \/ jurisdiction source configuration/i), {
      target: { value: 'TG' },
    });
    expect(screen.getByText(/does not have a current verified review date/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/state \/ jurisdiction source configuration/i), {
      target: { value: 'OTHER' },
    });
    expect(screen.getByText(/no state-specific source configuration is bundled yet/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /deadlines & sources/i }));
    expect(screen.getByText(/live application status lookup feed \(not available\)/i)).toBeTruthy();
  });

  it('renders offline, source error recovery, and blocked storage warnings gracefully', () => {
    const brokenStorage = {
      getItem: () => {
        throw new Error('Blocked');
      },
      setItem: () => {
        throw new Error('Blocked');
      },
      removeItem: () => {
        throw new Error('Blocked');
      },
    };
    render(
      <StudentScholarshipStatusGuide
        storageOverride={brokenStorage}
        initialOffline
        initialError="Simulated external notice outage"
      />
    );

    expect(screen.getByText(/offline mode:/i)).toBeTruthy();
    expect(screen.getByText(/saved session draft could not be read/i)).toBeTruthy();
    expect(screen.getByText(/simulated external notice outage/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /continue with static guide/i }));
    expect(screen.queryByText(/simulated external notice outage/i)).toBeNull();
  });

  it('validates custom official notice links and handles empty document filter states', () => {
    render(<StudentScholarshipStatusGuide storageOverride={createMemoryStorage()} asOfDate="2026-12-30" />);

    fireEvent.click(screen.getByRole('tab', { name: /missing documents/i }));
    fireEvent.change(screen.getByLabelText(/search documents/i), {
      target: { value: 'zzzz-no-such-document' },
    });
    expect(screen.getByText(/no documents match/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
    expect(screen.getByText(/bonafide \/ enrollment certificate/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /deadlines & sources/i }));
    fireEvent.change(screen.getByLabelText(/check a cutoff date/i), {
      target: { value: '2026-12-01' },
    });
    expect(screen.getByText(/has passed/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /add official notice link/i }));
    fireEvent.change(screen.getByLabelText(/source title/i), { target: { value: 'Cycle notice' } });
    fireEvent.change(screen.getByLabelText(/issuing authority/i), { target: { value: 'Dept' } });
    fireEvent.change(screen.getByLabelText(/jurisdiction label/i), { target: { value: 'Central' } });
    fireEvent.change(screen.getByLabelText(/official https url/i), {
      target: { value: 'http://scholarships.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/last-verified date/i), { target: { value: '2026-12-28' } });
    fireEvent.click(screen.getByRole('button', { name: /save official notice link/i }));
    expect(screen.getByText(/only https urls are accepted/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/official https url/i), {
      target: { value: 'https://scholarships.gov.in/notice-demo' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save official notice link/i }));
    expect(screen.getByRole('link', { name: 'https://scholarships.gov.in/notice-demo' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /clear session draft/i }));
    expect(screen.queryByRole('link', { name: 'https://scholarships.gov.in/notice-demo' })).toBeNull();
    expect(screen.getByText(/cleared local session draft/i)).toBeTruthy();
  });
});
