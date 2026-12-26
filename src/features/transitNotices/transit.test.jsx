// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import {
  render,
  cleanup,
  screen,
  fireEvent,
  within,
} from '@testing-library/react';
import Workflow from '../../components/NSOC26GuideWorkflow';
import guide from '../../data/nsoc26-guides/urban-slum-rehabilitation-allotment-transit-rent-reference';
import TransitNotices from './TransitNotices';
import archive from './archive';
import { day, parse, filter } from './model';

const now = Date.parse(archive.sources.worli.checked);
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it('finds published references, local names, authorities and multiple phases', () => {
  const { projects } = parse(archive, now);
  expect(filter(projects, 'MHADA 39/3223922')[0].phases).toHaveLength(2);
  expect(filter(projects, 'नायगाव')[0].id).toBe('naigaon');
  expect(filter(projects, 'outside')).toEqual([]);
});
it('distinguishes valid dates and review boundaries', () => {
  expect(day('2024-02-29')).toBe(true);
  expect(day('2023-02-29')).toBe(false);
  expect(() => parse(archive, now - 1)).toThrow();
  expect(parse(archive, now + 90 * 86400000).sources.board.stale).toBe(false);
  expect(parse(archive, now + 90 * 86400000 + 1).sources.board.stale).toBe(
    true,
  );
});
it('rejects missing cross-references, conflicting versions, invalid dates and other jurisdictions', () => {
  for (const change of [
    (d) => d.projects.push(d.projects[0]),
    (d) => (d.projects[0].jurisdiction = 'Other'),
    (d) => (d.projects[0].source = 'missing'),
    (d) => (d.projects[0].phases[0].events[0].date = '2025-02-30'),
    (d) => (d.sources.board.url = 'https://example.org/'),
  ]) {
    const d = structuredClone(archive);
    change(d);
    expect(() => parse(d, now)).toThrow();
  }
});
function open(load) {
  vi.setSystemTime(now);
  render(<TransitNotices load={load} />);
  fireEvent.click(screen.getByText(/Browse BDD/));
  return within(screen.getByRole('region'));
}
it('focuses language, searches in Marathi and prints a blank public checklist', async () => {
  const ui = open();
  const lang = await ui.findByLabelText(/Language/);
  expect(document.activeElement).toBe(lang);
  fireEvent.change(lang, { target: { value: '1' } });
  fireEvent.change(ui.getByRole('searchbox'), { target: { value: 'नायगाव' } });
  expect(ui.getByText(/शुद्धिपत्रक नोंदले/)).toBeTruthy();
  fireEvent.click(ui.getAllByRole('checkbox')[0]);
  vi.spyOn(window, 'print').mockImplementation(() => {
    const paper = document.querySelector('.transit-print');
    expect(paper.lang).toBe('mr');
    expect(paper.querySelector('input')).toBeNull();
    expect(paper.querySelector('a').href).toBe(archive.sources.naigaon.url);
  });
  fireEvent.click(ui.getByText(/सारांश छापा/));
  expect(window.print).toHaveBeenCalledOnce();
});
it('recovers from failed retrieval and empty results and retains old authority and dates', async () => {
  const d = structuredClone(archive);
  const updated = structuredClone(d.projects[0]);
  updated.version = 2;
  updated.authority = 'Fixture successor';
  updated.contact = 'successor';
  d.sources.successor = {
    ...d.sources.board,
    title: 'Successor contact',
    unavailable: true,
  };
  updated.phases[0].events[0].date = '2025-08-15';
  d.projects.push(updated);

  const ui = open(
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce({ ...archive, projects: [] })
      .mockResolvedValue(d),
  );
  fireEvent.click(await ui.findByText('Retry'));
  await ui.findByText(/No project records/);
  fireEvent.click(ui.getByText('Retry'));
  await ui.findByText(/Fixture successor/);
  fireEvent.click(ui.getByText(/Superseded version/));
  expect(ui.getByText(/2025-08-14/)).toBeTruthy();
  expect(ui.getByText(/2025-08-15/)).toBeTruthy();
  expect(ui.getByText(/Document unavailable.*Successor contact/)).toBeTruthy();
});
it('extends only the transit guide and preserves the action plan', () => {
  const { rerender } = render(<Workflow guide={guide} />);
  expect(screen.getByText(/Browse BDD/)).toBeTruthy();
  expect(screen.getByText(guide.workflow.heading)).toBeTruthy();
  rerender(<Workflow guide={{ ...guide, id: 'unrelated' }} />);
  expect(screen.queryByText(/Browse BDD/)).toBeNull();
  expect(screen.getByText(guide.workflow.heading)).toBeTruthy();
});
