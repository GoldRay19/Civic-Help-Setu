// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { getUnresolvedConflictsForService } from '../../services/sourceConflictService';
import ServiceEvidenceGuide from './ServiceEvidenceGuide';
import { coverage, evidence } from './serviceEvidence';

vi.mock('../../services/sourceConflictService', () => ({
  getUnresolvedConflictsForService: vi.fn(() => [])
}));

const source = { name: 'UIDAI', url: 'https://uidai.gov.in', verified: true, lastVerified: '2026-01-01' };
const service = {
  id: 'example', department: 'Example office', jurisdiction: { level: 'national' },
  officialSources: [source], documents: ['Supporting record'], ruleVersion: 'v2'
};
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Service evidence', () => {
  it('respects coverage boundaries', () => {
    expect(coverage(service.jurisdiction).complete).toBe(true);
    const region = { states: ['Karnataka'], districts: ['Bengaluru Urban'] };
    expect(coverage({ ...region, level: 'state' }).complete).toBe(true);
    expect(coverage({ ...region, level: 'district' }).text).toContain('Bengaluru Urban');
    expect(coverage({ ...region, level: 'local' }).complete).toBe(false);
    expect(coverage({ ...region, level: 'local', localBody: 'Example council' }).complete).toBe(true);
    expect(coverage({ level: 'district', states: region.states }).complete).toBe(false);
  });

  it('checks dates, confidence boundaries and unsafe URLs', () => {
    const start = Date.parse(source.lastVerified);
    const at = days => evidence(source, false, start + days * 86400000);
    expect(at(-1).date).toBe('Unknown');
    expect(at(30).confidence).toBe('Higher');
    expect(at(31).freshness).toBe('Review due');
    expect(at(90).freshness).toBe('Review due');
    expect(at(91).freshness).toBe('Outdated');
    expect(evidence({ ...source, lastVerified: '2026-02-30' }, false).date).toBe('Unknown');
    for (const url of ['javascript:alert(1)', 'https://uidai.gov.in.example.com', 'http://uidai.gov.in']) {
      expect(evidence({ ...source, url }, false).url).toBeNull();
    }
    expect(evidence({ ...source, available: false }, false).url).toBeNull();
  });

  it('shows loading, empty and failed checks', () => {
    expect(renderToStaticMarkup(<ServiceEvidenceGuide service={service} />)).toContain('Checking source conflicts');
    getUnresolvedConflictsForService.mockImplementationOnce(() => { throw new Error(); });
    render(<ServiceEvidenceGuide service={{ ...service, officialSources: [] }} />);
    expect(screen.getByText(/Conflict check failed/)).toBeTruthy();
    expect(screen.getByText(/No sources available/)).toBeTruthy();
  });

  it('warns about conflicts and disables offline navigation', () => {
    getUnresolvedConflictsForService.mockReturnValueOnce([{}]);
    const online = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    render(<ServiceEvidenceGuide service={service} />);
    expect(screen.getByText(/Disputed/)).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
    online.mockReturnValue(true);
    fireEvent(window, new Event('online'));
    expect(screen.getByRole('link').href).toBe(source.url + '/');
  });

  it('supports keyboard decisions without submissions or persistent selections', async () => {
    const user = userEvent.setup();
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    const requests = vi.spyOn(globalThis, 'fetch');
    const { container } = render(<ServiceEvidenceGuide service={service} />);
    const area = screen.getByLabelText(/service location/);
    expect(screen.getByText(/Choose a location match/)).toBeTruthy();
    await user.selectOptions(area, 'no');
    expect(screen.queryByText('Supporting record')).toBeNull();
    await user.selectOptions(area, 'yes');
    expect(screen.getByText('Supporting record')).toBeTruthy();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText(/process/));
    await user.selectOptions(document.activeElement, 'pending');
    expect(screen.getByText(/receipt confirms/)).toBeTruthy();
    expect(container.querySelector('input, textarea, form')).toBeNull();
    expect(writes).not.toHaveBeenCalled();
    expect(requests).not.toHaveBeenCalled();
  });
});
