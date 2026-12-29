/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Workspace from './SkillOutcomeWorkspace.jsx';
import route from '../../learn/routes/skill-outcome-placement-verification.js';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('skill outcome workspace', () => {
  it('integrates the route and handles offline references, filtering and reset', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<Workspace />);
    expect(route[0].path).toBe('skill-outcome-placement-verification');
    await screen.findByText(/Service unavailable/);
    fireEvent.change(screen.getByLabelText('Keywords'), { target: { value: 'no match' } });
    expect(screen.getByText(/No references match/)).toBeTruthy();
    fireEvent.click(screen.getByText('Reset filters'));
    fireEvent.click(screen.getAllByText('Compare this reference')[0]);
    expect(screen.getByText('Compare a claim')).toBeTruthy();
    fireEvent.click(screen.getByText('Generate dated summary'));
    const review = screen.getByLabelText('Review before export');
    expect(screen.getByText('Export reviewed summary').disabled).toBe(true);
    fireEvent.click(review);
    expect(screen.getByText('Export reviewed summary').disabled).toBe(false);
  });
});
