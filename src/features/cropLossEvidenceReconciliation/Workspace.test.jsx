// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Workspace from './Workspace';
import { catalog } from './catalog';
import { blankDraft } from './model';

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});
const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
function mockReviews() {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ reviews: catalog.records.map(r => ({
      id: r.id, version: r.version, revision: 0, publication: 'listed', checked: r.source.checked, pending: [],
    })) }),
  }));
}
it('guides a private comparison, saves only with consent and requires export confirmation', async () => {
  mockReviews();
  render(<Workspace />);
  expect(screen.getByText('Next step').disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/Keep this structured draft/));
  change(/State or territory \(required\)/, 'Odisha');
  change(/Process to check/, 'insurance');
  fireEvent.click(screen.getByText('Next step'));
  change(/Affected area/, 'different');
  expect(screen.getByText(/Ask the responsible office to explain/)).toBeTruthy();
  fireEvent.click(screen.getByText('Next step'));
  change('Loss notification', '2025-01-01');
  change('Assessment received', '2025-01-05');
  fireEvent.click(screen.getByText('Next step'));
  expect(screen.getByText(/Affected area — different/)).toBeTruthy();
  expect(screen.getByText('Download text').disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/I have reviewed the summary/));
  expect(screen.getByText('Download text').disabled).toBe(false);
  await waitFor(() => expect(sessionStorage.getItem('civic-crop-loss-evidence-v1')).toContain('2025-01-05'));
  fireEvent.click(screen.getByText('Clear draft'));
  expect(sessionStorage.getItem('civic-crop-loss-evidence-v1')).toBeNull();
  expect(screen.getByText('Next step').disabled).toBe(true);
});
it('restores a valid session draft and permits deletion', () => {
  mockReviews();
  sessionStorage.setItem('civic-crop-loss-evidence-v1', JSON.stringify({
    ...blankDraft(), state: 'Maharashtra', route: 'relief', step: 1,
  }));
  render(<Workspace />);
  fireEvent.click(screen.getByText('Restore session draft'));
  expect(screen.getByText(/Step 2 of 4/)).toBeTruthy();
  expect(screen.getByText('Session draft restored.')).toBeTruthy();
  fireEvent.click(screen.getByText('Clear draft'));
  expect(sessionStorage.getItem('civic-crop-loss-evidence-v1')).toBeNull();
});
it('rejects an invalid draft and offers recovery after review failure', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error('offline')));
  sessionStorage.setItem('civic-crop-loss-evidence-v1', JSON.stringify({ invalid: true }));
  render(<Workspace />);
  fireEvent.click(screen.getByText('Restore session draft'));
  expect(screen.getByText(/No valid session draft/)).toBeTruthy();
  expect(await screen.findByText(/Review service unavailable/)).toBeTruthy();
  change('Search references', 'nothing-matches');
  expect(screen.getByText(/No matching references/)).toBeTruthy();
  fireEvent.click(screen.getByText('Reset filters'));
  expect(screen.queryByText(/No matching references/)).toBeNull();
});
