// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Workspace from './Workspace';
import { SOURCES } from './model';

beforeEach(() => { vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ sources: SOURCES }) }))); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); localStorage.clear(); });
describe('exam concern workspace', () => {
  it('supports accessible checklist, routing, filtering and reviewed export', async () => {
    render(<Workspace />);
    await screen.findByText('CBSE regional offices directory');
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    const checkbox = screen.getByRole('checkbox', { name: /Stop viewing/ });
    checkbox.focus(); expect(document.activeElement).toBe(checkbox);
    fireEvent.click(checkbox);
    fireEvent.change(screen.getByLabelText('Examination authority'), { target: { value: 'cbse' } });
    fireEvent.change(screen.getByLabelText('Jurisdiction'), { target: { value: 'national' } });
    expect(screen.getByText(/CBSE regional office listed/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search sources'), { target: { value: 'no matching record' } });
    expect(screen.getByText('No matching sources.')).toBeTruthy();
    fireEvent.click(screen.getByText('Reset filters'));
    fireEvent.click(screen.getByText('Generate dated summary and checklist'));
    expect(screen.getByText('Export reviewed summary').disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/I reviewed this summary/));
    expect(screen.getByText('Export reviewed summary').disabled).toBe(false);
    fireEvent.change(screen.getByLabelText('Editable private summary'), { target: { value: 'Changed' } });
    expect(screen.getByText('Export reviewed summary').disabled).toBe(true);
  });
  it('recovers only explicitly saved structured data during an outage', async () => {
    fetch.mockRejectedValueOnce(new Error('offline'));
    render(<Workspace />);
    await screen.findByText(/Source service unavailable/);
    fireEvent.click(screen.getByRole('checkbox', { name: /Stop viewing/ }));
    fireEvent.click(screen.getByText('Save structured device draft'));
    expect(JSON.parse(localStorage.getItem('chs:exam-leak:structured:v1')).summary).toBe('');
    fireEvent.click(screen.getByText('Restore device draft'));
    expect(screen.getByText('Device draft restored.')).toBeTruthy();
    fireEvent.click(screen.getByText('Remove device draft'));
    expect(localStorage.length).toBe(0);
  });
});
