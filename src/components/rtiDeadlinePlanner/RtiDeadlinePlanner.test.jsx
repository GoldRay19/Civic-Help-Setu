// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import RtiDeadlinePlanner from './RtiDeadlinePlanner';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function chooseCentralRoads() {
  fireEvent.change(screen.getByLabelText('Authority level'), { target: { value: 'central' } });
  fireEvent.change(screen.getByLabelText('Record subject'), { target: { value: 'roads' } });
}
function verifyEstimateInputs() {
  const rule = screen.getByLabelText(/I checked the applicable RTI rule/);
  const trigger = screen.getByLabelText(/I checked the receipt, transfer and reply dates/);
  if (!rule.checked) fireEvent.click(rule);
  if (!trigger.checked) fireEvent.click(trigger);
}
function mainResult(container) {
  const results = container.querySelectorAll('.rdp-result');
  return results.item(results.length - 1);
}

describe('RTI deadline planner', () => {
  it('routes a local request, generates a focused draft and calculates a partial reply', () => {
    const { container } = render(<RtiDeadlinePlanner />);
    fireEvent.change(screen.getByLabelText('Authority level'), { target: { value: 'local' } });
    fireEvent.change(screen.getByLabelText('State or Union Territory'), { target: { value: 'Delhi' } });
    fireEvent.change(screen.getByLabelText('Record subject'), { target: { value: 'roads' } });
    expect(screen.getByText(/Possible municipal or district works office/, { selector: 'strong' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Public record or project reference'), { target: { value: 'Ward 4 road' } });
    fireEvent.change(screen.getByLabelText('Relevant period'), { target: { value: 'April 2025' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate record question' }));
    expect(screen.getByLabelText('Editable draft').value).toContain('Ward 4 road');
    fireEvent.change(screen.getByLabelText('Date the request was received'), { target: { value: '2026-01-01' } });
    fireEvent.change(screen.getByLabelText('Response status'), { target: { value: 'partial' } });
    fireEvent.change(screen.getByLabelText('Reply received date'), { target: { value: '2026-02-02' } });
    fireEvent.click(screen.getByRole('button', { name: 'Calculate planning estimates' }));
    expect(mainResult(container).textContent).toMatch(/No date ranges calculated/);
    verifyEstimateInputs();
    fireEvent.click(screen.getByRole('button', { name: 'Calculate planning estimates' }));
    expect(mainResult(container).textContent).toContain('2026-03-04');
    expect(screen.getByRole('button', { name: 'Download text' }).disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('I reviewed the summary and privacy choices.'));
    expect(screen.getByRole('button', { name: 'Print / save as PDF' }).disabled).toBe(false);
  });

  it('clears dependent dates and withholds estimates for an unconfirmed transfer', () => {
    const { container } = render(<RtiDeadlinePlanner />);
    chooseCentralRoads();
    fireEvent.change(screen.getByLabelText('Date the request was received'), { target: { value: '2026-01-01' } });
    fireEvent.change(screen.getByLabelText('Transfer date'), { target: { value: '2026-01-04' } });
    verifyEstimateInputs();
    fireEvent.click(screen.getByRole('button', { name: 'Calculate planning estimates' }));
    expect(mainResult(container).textContent).toContain('Confirm with authority');
    fireEvent.change(screen.getByLabelText('Receiving authority receipt date'), { target: { value: '2026-01-08' } });
    expect(screen.getByLabelText(/I checked the receipt, transfer and reply dates/).checked).toBe(false);
    fireEvent.change(screen.getByLabelText('Transfer date'), { target: { value: '' } });
    verifyEstimateInputs();
    fireEvent.click(screen.getByRole('button', { name: 'Calculate planning estimates' }));
    expect(mainResult(container).textContent).toContain('2026-01-31');
  });

  it('shows invalid date ordering and keeps proof optional', () => {
    render(<RtiDeadlinePlanner />);
    chooseCentralRoads();
    fireEvent.change(screen.getByLabelText('Date the request was received'), { target: { value: '2026-01-10' } });
    fireEvent.change(screen.getByLabelText('Fee notice dispatch date'), { target: { value: '2026-01-09' } });
    fireEvent.click(screen.getByRole('button', { name: 'Calculate planning estimates' }));
    expect(screen.getByRole('alert').textContent).toContain('Check the order');
    fireEvent.change(screen.getByLabelText(/Optional masked payment proof suffix/), { target: { value: 'A!' } });
    fireEvent.click(screen.getByLabelText('I reviewed the summary and privacy choices.'));
    expect(screen.getByRole('button', { name: 'Download text' }).disabled).toBe(true);
  });

  it('requires consent to save structured fields and supports resume and deletion', () => {
    sessionStorage.clear();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<RtiDeadlinePlanner />);
    expect(screen.getByRole('button', { name: 'Save session' }).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Date the request was received'), { target: { value: '2026-01-01' } });
    fireEvent.change(screen.getByLabelText(/Optional masked payment proof suffix/), { target: { value: 'AB12' } });
    fireEvent.click(screen.getByLabelText('I consent to saving these fields for this tab.'));
    fireEvent.click(screen.getByRole('button', { name: 'Save session' }));
    fireEvent.change(screen.getByLabelText('Date the request was received'), { target: { value: '2026-02-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Resume saved session' }));
    expect(screen.getByLabelText('Date the request was received').value).toBe('2026-01-01');
    fireEvent.click(screen.getByRole('button', { name: 'Delete saved session' }));
    expect(sessionStorage.length).toBe(0);
  });
});
