// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LanguageContext } from '../../context/LanguageContext';
import Plan from './Plan';

const row = {
  id: 'dl-wages',
  title: 'District labour office information',
  topic: 'Wages',
  tip: 'Ask the official office which process applies.',
  area: 'DL',
  authority: 'Delhi Labour Department',
  url: 'https://labour.delhi.gov.in/labour/whom-contact-district-offices',
  checked: '2026-12-24',
  published: null,
};
const close = vi.fn();
const reviewData = {
  'dl-wages': { state: 'approved', revision: 0, reason: null },
  'dl-minimum-wage-index-april': { state: 'approved', revision: 0, reason: null },
};

function renderPlan(language = 'en', auth = null) {
  vi.stubGlobal('fetch', vi.fn(async (_, options = {}) => ({
    ok: true,
    status: 200,
    headers: { get: () => 'application/json' },
    json: async () => (options.method ? { ok: true } : reviewData),
  })));
  return render(
    <LanguageContext.Provider value={{ language }}>
      <Plan row={row} state="DL" close={close} auth={auth} />
    </LanguageContext.Provider>,
  );
}

afterEach(() => {
  cleanup();
  close.mockClear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('domestic-worker private plan', () => {
  it('offers accessible local-only work notes, a jurisdiction selector, and source uncertainty', () => {
    renderPlan();
    expect(screen.getByRole('region', { name: /Private wage and work record/i })).toBeTruthy();
    expect(screen.getByLabelText('State or location of work').value).toBe('DL');
    expect(screen.getByLabelText('Work district (optional)')).toBeTruthy();
    expect(screen.getByText(/not confirmed by these source records/i)).toBeTruthy();
    expect(screen.getByText(/No wage amount, fee, benefit, or statutory deadline/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Current Minimum Wage Rate/i }).getAttribute('href'))
      .toBe('https://labour.delhi.gov.in/labour/current-minimum-wage-rate');
    expect(screen.getByText(/not sent to a server/i)).toBeTruthy();
  });

  it('records work evidence and user-entered timeline entries, then invalidates download review on edits', () => {
    renderPlan();
    fireEvent.change(screen.getByLabelText('Work district (optional)'), { target: { value: 'North' } });
    fireEvent.click(screen.getByLabelText('Dates or days worked'));
    fireEvent.change(screen.getByLabelText('Office or organisation (optional)'), { target: { value: 'District labour office' } });
    fireEvent.change(screen.getByLabelText('Short note (optional)'), { target: { value: 'User-entered acknowledgement date' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add timeline event' }));
    expect(within(screen.getByRole('list', { name: 'Your private case timeline' }))
      .getByRole('listitem').textContent).toContain('User-entered acknowledgement date');
    expect(screen.getByText(/North district \(user-entered\)/)).toBeTruthy();

    const download = screen.getByRole('button', { name: 'Download printable checklist' });
    expect(download.matches(':disabled')).toBe(true);
    fireEvent.click(screen.getByLabelText(/I reviewed the text and source dates/));
    expect(download.matches(':disabled')).toBe(false);
    fireEvent.change(screen.getByLabelText('Work district (optional)'), { target: { value: 'South' } });
    expect(download.matches(':disabled')).toBe(true);
  });

  it('restores a version-1 private draft and keeps the original source out of network actions', async () => {
    renderPlan();
    const input = screen.getByLabelText('Restore a private JSON draft');
    const file = new File([JSON.stringify({
      version: 1,
      source: row.id,
      date: '2026-12-01',
      evidence: ['Dates or days worked'],
      note: 'private user note',
    })], 'saved.json', { type: 'application/json' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByDisplayValue('private user note')).toBeTruthy();
    expect(screen.getByText(/Draft restored\. Check the current sources again\./i)).toBeTruthy();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('labels interface language and keeps official source titles in their published wording', () => {
    renderPlan('hi');
    expect(screen.getByRole('heading', { name: /निजी वेतन और काम का रिकॉर्ड/i })).toBeTruthy();
    const sourceSection = screen.getByRole('region', { name: 'आधिकारिक वेतन और बोर्ड स्रोत' });
    expect(within(sourceSection).getByRole('link', { name: /Current Minimum Wage Rate/i })).toBeTruthy();
  });

  it('clears through the user-controlled close action and does not auto-submit', () => {
    renderPlan();
    fireEvent.click(screen.getByRole('button', { name: 'Clear and close plan' }));
    expect(close).toHaveBeenCalledOnce();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('sends only a fixed source correction category, not private case notes', async () => {
    renderPlan();
    const summary = await screen.findByText(/Report a source correction · Current Minimum Wage Rate/);
    fireEvent.click(summary);
    fireEvent.click(await screen.findByRole('button', { name: 'Request source correction' }));
    expect(await screen.findByText('Correction request recorded. No wage complaint filed.')).toBeTruthy();
    const post = globalThis.fetch.mock.calls.find(([, options]) => options.method === 'POST');
    expect(JSON.parse(post[1].body)).toEqual({
      id: 'dl-minimum-wage-index-april',
      revision: 0,
      action: 'report',
      reason: 'Broken link',
    });
  });

  it('requires an authenticated admin session to record a source review decision', async () => {
    const getSessionToken = vi.fn(async () => 'session-token');
    renderPlan('en', { user: { role: 'admin' }, getSessionToken });
    const summary = await screen.findByText(/Report a source correction · Current Minimum Wage Rate.*or review/);
    fireEvent.click(summary);
    fireEvent.change(await screen.findByLabelText('Review decision'), { target: { value: 'approve' } });
    fireEvent.change(screen.getByLabelText('Reviewer note for audit history'), { target: { value: 'Source verified' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record review decision' }));
    expect(await screen.findByText('Review decision recorded in the audit history.')).toBeTruthy();
    expect(getSessionToken).toHaveBeenCalledOnce();
    const post = globalThis.fetch.mock.calls.find(([, options]) => options.method === 'POST');
    expect(post[1].headers.Authorization).toBe('Bearer session-token');
    expect(JSON.parse(post[1].body)).toEqual({
      id: 'dl-minimum-wage-index-april',
      revision: 0,
      action: 'approve',
      reason: 'Source verified',
    });
  });

  it('shows a recoverable source-review error when the review service is offline', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw Error('offline'); }));
    render(
      <LanguageContext.Provider value={{ language: 'en' }}>
        <Plan row={row} close={close} />
      </LanguageContext.Provider>,
    );
    fireEvent.click(screen.getByText(/Report a source correction · Current Minimum Wage Rate/));
    expect((await screen.findAllByText('Review service unavailable. Check the official source directly.')).length)
      .toBeGreaterThan(0);
    expect(globalThis.fetch).toHaveBeenCalledOnce();
  });
});
