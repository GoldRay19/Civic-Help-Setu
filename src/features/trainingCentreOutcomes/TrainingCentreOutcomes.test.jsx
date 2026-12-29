// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import TrainingCentreOutcomes from './TrainingCentreOutcomes.jsx';

afterEach(cleanup);
describe('outcome explorer', () => {
  it('filters and resets the timeline with accessible labels', () => {
    render(<TrainingCentreOutcomes />);
    fireEvent.change(screen.getByLabelText('Search provider, course or record'), { target: { value: 'Nand' } });
    expect(screen.getByRole('status', { name: 'Disclosure results' }).textContent).toContain('2 disclosures');
    fireEvent.change(screen.getByLabelText('Search provider, course or record'), { target: { value: 'no match' } });
    expect(screen.getByText(/No matching disclosures/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByRole('status', { name: 'Disclosure results' }).textContent).toContain('3 disclosures');
  });
  it('keeps incomplete claims separate and gates evidence downloads', () => {
    render(<TrainingCentreOutcomes />);
    const boxes = screen.getAllByRole('checkbox', { name: /Select/ });
    fireEvent.click(boxes[0]);
    fireEvent.click(boxes[1]);
    expect(screen.getByText(/Direct comparison is unavailable/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Prepare evidence bundle' }));
    const download = screen.getByRole('button', { name: 'Download reviewed bundle' });
    expect(download.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('I reviewed this bundle for private information.'));
    expect(download.disabled).toBe(false);
    fireEvent.change(screen.getByLabelText('Editable evidence bundle'), { target: { value: 'Edited' } });
    expect(download.disabled).toBe(true);
  });
});
