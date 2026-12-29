// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import Workspace from './Workspace.jsx';
import { officialSources } from './catalog.js';

function reviewResponse() {
  return {
    ok: true,
    json: async () => ({ reviews: officialSources.map(record => ({
      id: record.id, version: record.version, revision: 0, publication: 'listed', checked: record.source.checked, pending: [],
    })) }),
  };
}

describe('transit interchange workspace', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reviewResponse())));
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it('starts with an honest empty state and official source references', async () => {
    render(<Workspace />);
    expect(screen.getByRole('heading', { name: 'Interchange accessibility journey planner' })).toBeTruthy();
    expect(screen.getByText('No station records loaded')).toBeTruthy();
    expect(screen.getByText(/unknown lift status is never treated as operational/i)).toBeTruthy();
    expect(await screen.findByText('Source review status loaded.')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Harmonised Guidelines and Standards for Universal Accessibility/i })).toBeTruthy();
  });

  it('keeps the source catalogue visible and marks review-service failure recoverable', async () => {
    globalThis.fetch.mockResolvedValue({ ok: false, status: 503 });
    render(<Workspace />);
    expect(await screen.findByText(/Source review service unavailable/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry source review' })).toBeTruthy();
    expect(screen.getByText(/no operator-specific dataset has been reviewed/i)).toBeTruthy();
  });
});
