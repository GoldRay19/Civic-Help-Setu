// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ConsultationWorkspace from './ConsultationWorkspace';
afterEach(cleanup);

it('links every explanation to its source and requires review before saving', () => {
  render(<ConsultationWorkspace />);
  expect(screen.getByText(/Historical notice/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Source section'), { target: { value: '1' } });
  expect(screen.getByText(/The notice lists draft rules/)).toBeTruthy();
  expect(screen.getByText(/Source · Page 1/).href).toContain('#page=1');
  fireEvent.change(screen.getByLabelText('Contributor alias'), { target: { value: 'Reader' } });
  fireEvent.change(screen.getByLabelText(/Comment on/), { target: { value: 'Please clarify the proposed process.' } });
  const save = screen.getByText('Save attributed revision');
  expect(save.disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/I checked the source section/));
  fireEvent.click(screen.getByLabelText(/I used clear language/));
  fireEvent.click(screen.getByLabelText(/I removed unnecessary/));
  fireEvent.click(screen.getByLabelText(/I checked the source, accessibility/));
  fireEvent.click(save);
  expect(screen.getByText(/Revision 1 · Reader/)).toBeTruthy();
});
