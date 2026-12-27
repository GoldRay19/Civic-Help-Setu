// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ContributorGraphics from './ContributorGraphics';
import {
  displayName,
  fresh,
  lifetime,
  lookup,
  achievements,
  profile,
  sizes,
} from './records';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const person = { login: 'sample', type: 'User', contributions: 12 };
const item = {
  repository_url: 'https://api.github.com/repos/GoldRay19/Civic-Help-Setu',
  number: 37,
  user: person,
  pull_request: { merged_at: '2024-01-03T00:00:00Z' },
};
const fixture = (pr, rows) => async (url) => ({
  ok: true,
  json: async () => (url.includes('search') ? { items: [pr] } : rows),
});
it('derives only supported choices from public evidence without a profile image', async () => {
  const result = await lookup(
    'Sample',
    fixture(item, [{ ...person, login: 'other' }, person]),
  );
  expect(result.rank).toBe(1);
  expect(achievements(result).map((x) => x.title)).toEqual([
    'Merged pull request #37',
    'First Voyage',
    '#1 by GitHub contributions',
    '12 GitHub contributions',
    'Certificate of appreciation',
  ]);
  expect(result.avatar_url).toBeUndefined();
});
it('rejects foreign records, malformed names, unsorted counts and missing merges', async () => {
  await expect(
    lookup(
      'sample',
      fixture({ ...item, repository_url: 'elsewhere' }, [
        person,
        { ...person, login: 'other', contributions: 15 },
      ]),
    ),
  ).rejects.toThrow();
  await expect(
    lookup('sample', fixture({ ...item, pull_request: {} }, [])),
  ).rejects.toThrow();
  await expect(
    lookup('sample repo:other', fixture(item, [])),
  ).rejects.toThrow();
  expect(
    achievements(await lookup('sample', fixture(item, []))).some(
      (x) => x.type === 'Contributor rank',
    ),
  ).toBe(false);
});
it('bounds stale and future data and rejects misleading titles', () => {
  expect(fresh({ checked: 1 }, lifetime)).toBe(true);
  expect(fresh({ checked: 1 }, lifetime + 1)).toBe(false);
  expect(fresh({ checked: 2 }, 1)).toBe(false);
  expect(displayName('Official Employee')).toBe('');
  expect(displayName('W'.repeat(81))).toBe('');
  expect(profile('sample', 'link')).toBe('github.com/sample');
});
it('withholds expired previews', async () => {
  render(
    <ContributorGraphics verify={async () => ({ checked: 0, pull: 1 })} />,
  );
  fireEvent.change(screen.getByLabelText('Public GitHub username'), {
    target: { value: 'sample' },
  });
  fireEvent.click(screen.getByText('Check public activity'));
  await screen.findByText(/expired/);
  expect(screen.queryByText('Download PNG')).toBeNull();
});
it('renders long names and special characters as text and honors visibility', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    measureText: (text) => ({ width: text.length * 32 }),
  });
  render(
    <ContributorGraphics
      verify={async () => ({ checked: Date.now(), login: 'sample', pull: 37 })}
    />,
  );
  fireEvent.change(screen.getByLabelText('Public GitHub username'), {
    target: { value: 'sample' },
  });
  fireEvent.click(screen.getByText('Check public activity'));
  const name = 'Zöe & <test> ' + 'W'.repeat(67);
  fireEvent.change(await screen.findByLabelText('Display name'), {
    target: { value: name },
  });
  for (const [format, [width, height]] of Object.entries(sizes)) {
    fireEvent.change(screen.getByLabelText('Layout'), {
      target: { value: format },
    });
    const preview = screen.getByRole('img');
    expect(preview.getAttribute('width')).toBe(String(width));
    expect(preview.getAttribute('height')).toBe(String(height));
    expect(preview.getAttribute('aria-label')).toContain(name);
    expect(preview.querySelector('test')).toBeNull();
    expect(preview.textContent).not.toContain('@sample');
  }
  fireEvent.change(screen.getByLabelText('Public profile'), {
    target: { value: 'handle' },
  });
  expect(screen.getByLabelText('Accessible text description').value).toContain(
    '@sample',
  );
});
