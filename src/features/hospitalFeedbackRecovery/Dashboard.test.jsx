// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Dashboard from './Dashboard.jsx';
import { SAMPLE_DATA } from './sampleData.js';
import { validateFeedback } from './trends.js';
import { findConflicts, isStale } from './recovery.js';
import routes from '../../learn/routes/hospital-feedback-recovery.js';

const NOW = '2026-12-26T10:00:00Z';
const open = async (props = {}) => {
  render(<MemoryRouter><Dashboard now={NOW} {...props} /></MemoryRouter>);
  await screen.findByRole('heading', { name: /give feedback or complain/i });
};
const card = (id) => screen.getByRole('article', { name: new RegExp(id) });
const press = (id, name) => fireEvent.click(within(card(id)).getByRole('button', { name }));
const note = (id, text) => fireEvent.change(within(card(id)).getByLabelText(/note for/i), { target: { value: text } });
const addAction = (text) => {
  fireEvent.change(screen.getByLabelText(/what will be done/i), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: /record action/i }));
};

afterEach(cleanup);

describe('sample data', () => {
  it('is invented, valid and includes a stale and a conflicting record', () => {
    expect(SAMPLE_DATA.facilities.every((f) => f.state === 'Sample State' && /invented/.test(f.name))).toBe(true);
    SAMPLE_DATA.feedback.forEach((r) => expect(validateFeedback(r, SAMPLE_DATA.facilities)).toEqual([]));
    expect(SAMPLE_DATA.actions.some((a) => isStale(a, NOW))).toBe(true);
    expect(findConflicts(SAMPLE_DATA.actions).size).toBe(2);
  });
});

describe('Dashboard', () => {
  it('is listed for the Learn page', () => {
    expect(routes[0].path).toBe('hospital-feedback-recovery');
    expect(routes[0].title && routes[0].summary).toBeTruthy();
  });

  it('shows loading first, then plain guidance with official links and dates', async () => {
    render(<MemoryRouter><Dashboard now={NOW} /></MemoryRouter>);
    expect(screen.getByText(/loading sample records/i)).toBeTruthy();
    await screen.findByRole('table', { name: /average rating/i });
    expect(screen.getAllByRole('link', { name: /charter of patients/i })[0].getAttribute('href'))
      .toMatch(/^https:\/\/clinicalestablishments\.mohfw\.gov\.in\//);
    expect(screen.getByText(/not a government service/i)).toBeTruthy();
    expect(screen.getByText(/did not respond when last checked/i)).toBeTruthy();
    expect(screen.getByText(/national time limit .* not found/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /grievance and escalation guide/i }).getAttribute('href'))
      .toBe('/hospital-grievance-escalation');
  });

  it('filters by district and hides small groups', async () => {
    await open();
    const table = () => screen.getByRole('table', { name: /average rating/i });
    fireEvent.change(screen.getByLabelText(/district/i), { target: { value: 'Sample South' } });
    expect(within(table()).getAllByText(/hidden/i).length).toBeGreaterThan(0);
    expect(table().textContent).not.toMatch(/\b[1-4] responses/);
    expect(screen.queryByRole('article', { name: /R-001/ })).toBeNull();
    expect(card('R-003')).toBeTruthy();
  });

  it('flags stale and conflicting records', async () => {
    await open();
    expect(within(card('R-003')).getByText(/not updated for more than 30 days/i)).toBeTruthy();
    expect(within(card('R-004')).getByText(/conflicts with another record/i)).toBeTruthy();
  });

  it('takes a new action from reported to verified with a second person', async () => {
    await open();
    addAction('Put up a queue token display');
    expect(within(card('R-006')).getByText('Reported')).toBeTruthy();
    press('R-006', /acknowledge/i);
    note('R-006', 'Order placed for the display');
    press('R-006', /plan action/i);
    note('R-006', 'Display installed at the counter');
    press('R-006', /mark done/i);
    expect(within(card('R-006')).queryByRole('button', { name: /verify/i })).toBeNull();

    fireEvent.click(screen.getByRole('radio', { name: /reviewer/i }));
    expect(screen.queryByRole('button', { name: /record action/i })).toBeNull();
    note('R-006', 'Seen working on a visit');
    press('R-006', /verify/i);
    expect(within(card('R-006')).getByText('Verified by reviewer')).toBeTruthy();
    expect(within(card('R-006')).getByText(/seen working on a visit/i)).toBeTruthy();
  });

  it('explains invalid input and duplicates', async () => {
    await open();
    addAction('  ');
    expect(screen.getByRole('alert').textContent).toMatch(/short description/i);
    addAction('Call the patient on 9876543210');
    expect(screen.getByRole('alert').textContent).toMatch(/phone numbers/i);
    addAction('Put up a queue token display');
    addAction('Put up a queue token display');
    expect(screen.getByRole('alert').textContent).toMatch(/already recorded/i);
    press('R-002', /mark done/i);
    expect(within(card('R-002')).getByRole('alert').textContent).toMatch(/note/i);
  });

  it('keeps the guidance when records are unavailable or empty', async () => {
    await open({ loadData: () => Promise.resolve(null) });
    expect(await screen.findByText(/records are unavailable/i)).toBeTruthy();
    cleanup();
    await open({ loadData: () => Promise.resolve({ ...SAMPLE_DATA, feedback: [], actions: [] }) });
    expect(await screen.findByText(/no feedback records/i)).toBeTruthy();
    expect(screen.getByText(/no actions recorded/i)).toBeTruthy();
  });

  it('offers a retry after an error', async () => {
    let calls = 0;
    const loadData = () => (++calls === 1 ? Promise.reject(new Error('x')) : Promise.resolve(SAMPLE_DATA));
    await open({ loadData });
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not be loaded/i);
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('table', { name: /average rating/i })).toBeTruthy();
  });

  it('treats half-missing data as unavailable instead of crashing', async () => {
    for (const data of [{}, { ...SAMPLE_DATA, feedback: undefined }, { ...SAMPLE_DATA, facilities: [] }]) {
      await open({ loadData: () => Promise.resolve(data) });
      expect(await screen.findByText(/records are unavailable/i)).toBeTruthy();
      cleanup();
    }
  });

  it('resolves the sample conflict from the page', async () => {
    await open();
    fireEvent.click(screen.getByRole('radio', { name: /reviewer/i }));
    note('R-005', 'Same repair as R-004');
    press('R-005', /close as duplicate/i);
    expect(within(card('R-005')).getByText('Closed as duplicate')).toBeTruthy();
    expect(within(card('R-004')).queryByText(/conflicts with another record/i)).toBeNull();
    expect(screen.getByText(/0 in conflict/)).toBeTruthy();
  });
});
