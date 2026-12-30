// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import FieldGuideWorkspace from '../FieldGuideWorkspace.jsx';

const guide = {
  id: '7886', title: 'Example public service guide', summary: 'Prepare an enquiry.',
  focus: 'Follow safety instructions.', jurisdictionNote: 'Authority varies by district.',
  checklist: [{ id: 'safe', label: 'Check safety', detail: 'Do not approach hazards.' }, { id: 'source', label: 'Verify source', detail: 'Use an official directory.' }],
  steps: [{ title: 'Identify authority', detail: 'Use the official directory.' }, { title: 'Submit report', detail: 'Retain acknowledgement.' }],
  scenarios: [{ title: 'Urgent danger', response: 'Contact emergency responders.' }],
  sourceHints: ['Official directory: https://example.gov.in/'],
  workflow: { heading: 'Prepare a report', description: 'Session-only draft.', fields: [{ name: 'district', label: 'District', required: true }, { name: 'date', label: 'Date observed', type: 'date', required: true }], nextSteps: ['Verify the office.', 'Retain the acknowledgement.'] }
};
describe('FieldGuideWorkspace', () => {
  it('tracks checklist progress and filters checklist entries', () => {
    render(<FieldGuideWorkspace guide={guide} />);
    fireEvent.click(screen.getByLabelText(/Check safety/));
    expect(screen.getByText('1/2 · 50%')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText(/Find a checklist item/), { target: { value: 'official' } });
    expect(screen.getByText('Verify source')).toBeTruthy();
    expect(screen.queryByText('Check safety')).toBeNull();
  });
  it('validates required fields and prepares a local note', () => {
    render(<FieldGuideWorkspace guide={guide} />);
    fireEvent.change(screen.getByLabelText(/District/), { target: { value: 'Example district' } });
    fireEvent.change(screen.getByLabelText(/Date observed/), { target: { value: '2026-12-29' } });
    fireEvent.click(screen.getByRole('button', { name: /Prepare note/ }));
    expect(screen.getByRole('heading', { name: /Review your preparation note/ })).toBeTruthy();
    expect(screen.getByText(/not been submitted to an authority/i)).toBeTruthy();
  });
  it('shows contextual scenario guidance', () => {
    render(<FieldGuideWorkspace guide={guide} />);
    fireEvent.click(screen.getByText('Urgent danger'));
    expect(screen.getByText('Contact emergency responders.')).toBeTruthy();
  });
});
