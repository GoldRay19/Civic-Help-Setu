// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import OfficialNoticeTranslationVerification from './OfficialNoticeTranslationVerification.jsx';
import { STORAGE_KEY, clearWorkflowState } from './storage.js';

function renderWorkflow(props = {}) {
  return render(
    <MemoryRouter>
      <OfficialNoticeTranslationVerification {...props} />
    </MemoryRouter>,
  );
}

describe('OfficialNoticeTranslationVerification UI, a11y, validation & offline (#7337)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearWorkflowState();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    clearWorkflowState();
  });

  it('renders single h1, disclaimers, original-notice precedence, static snapshot banner, and no file inputs', () => {
    const { container } = renderWorkflow();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Independent Informational Tool/i)).toBeTruthy();
    expect(screen.getByText(/Static Reference Snapshot \(No Live Integration\)/i)).toBeTruthy();
    expect(screen.getAllByText(/Original-Notice Precedence Rule/i).length).toBeGreaterThanOrEqual(1);
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(0);
  });

  it('supports keyboard tab navigation with matching aria-controls panel IDs', async () => {
    const user = userEvent.setup();
    renderWorkflow();

    const firstTab = screen.getByRole('tab', { name: /1\. Route & Precedence/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    const secondTab = screen.getByRole('tab', { name: /2\. Plain-Language Clauses/i });
    expect(document.activeElement).toBe(secondTab);
    expect(secondTab.getAttribute('aria-selected')).toBe('true');
    const panelId = secondTab.getAttribute('aria-controls');
    expect(document.getElementById(panelId)).toBeTruthy();

    await user.keyboard('{End}');
    const lastTab = screen.getByRole('tab', { name: /7\. Glossary/i });
    expect(document.activeElement).toBe(lastTab);
    expect(screen.getByText(/Original-Notice Precedence \(मूल नोटिस प्राथमिकता\)/i)).toBeTruthy();
  });

  it('updates jurisdiction routing and surfaces conflicting/missing source warnings', async () => {
    const user = userEvent.setup();
    renderWorkflow();

    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'UP');
    expect(screen.getByText(/Conflicting bilingual notice details are flagged/i)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'OTHER');
    expect(screen.getByText(/Do not invent a URL/i)).toBeTruthy();
  });

  it('switches UI to Hindi cleanly', async () => {
    const user = userEvent.setup();
    renderWorkflow();

    await user.selectOptions(screen.getByLabelText(/Display language/i), 'hi');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('आधिकारिक नोटिस अनुवाद');
  });

  it('validates invalid inputs, gates consent, redacts PII, saves locally, and clears data', async () => {
    const user = userEvent.setup();
    renderWorkflow({ initialTab: 'review' });

    await user.click(screen.getByRole('button', { name: /Validate & Save Local Draft/i }));
    expect(screen.getByRole('status').textContent).toMatch(/Validation failed/i);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    await user.type(screen.getByLabelText(/Masked notice reference/i), 'GAZ-2026-XX12');
    await user.type(
      screen.getByLabelText(/Plain-language English summary/i),
      'Submit objection within 30 days. Contact 9876543210.',
    );
    await user.type(
      screen.getByLabelText(/Plain-language Hindi summary/i),
      '30 दिनों के भीतर लिखित आपत्ति दर्ज करें।',
    );

    // Without consent
    await user.click(screen.getByRole('button', { name: /Validate & Save Local Draft/i }));
    expect(screen.getByRole('status').textContent).toMatch(/Check the local storage consent box/i);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    // With consent
    await user.click(screen.getByLabelText(/I consent to storing redacted editorial drafts/i));
    await user.click(screen.getByRole('button', { name: /Validate & Save Local Draft/i }));

    const savedRaw = window.localStorage.getItem(STORAGE_KEY);
    expect(savedRaw).not.toBeNull();
    expect(savedRaw).not.toContain('9876543210');
    expect(savedRaw).toContain('[REDACTED-PHONE]');

    await user.click(screen.getByRole('button', { name: /Clear Local Data & Withdraw Consent/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('handles loading, empty, error recovery, and offline states', async () => {
    const user = userEvent.setup();
    renderWorkflow();

    const previewSelect = screen.getByLabelText(/View state preview/i);
    await user.selectOptions(previewSelect, 'loading');
    expect(screen.getByText(/Loading notice verification workflow/i)).toBeTruthy();

    await user.selectOptions(previewSelect, 'empty');
    expect(screen.getByText(/No matching notices or sources/i)).toBeTruthy();

    await user.selectOptions(previewSelect, 'error');
    expect(screen.getByText(/Unable to render this workflow view/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Restore workflow/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();

    window.dispatchEvent(new Event('offline'));
    expect(await screen.findByText(/\[OFFLINE\]/i)).toBeTruthy();
  });
});
