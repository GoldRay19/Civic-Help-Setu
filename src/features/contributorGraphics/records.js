import {
  REPO_NAME,
  REPO_OWNER,
  GITHUB_API_URL,
} from '../../services/githubContributorsService';
import {
  BADGE_DEFINITIONS,
  evaluateBadgeCriteria,
} from '../../services/contributorBadgeService';
import { isBotAccount } from '../../services/contributorRankingService';

const project = REPO_OWNER + '/' + REPO_NAME;
const repo = 'https://api.github.com/repos/' + project;
export const publicRepo = 'github.com/' + project;
export const lifetime = 10 * 60 * 1000;
export const sizes = {
  banner: [1600, 400],
  square: [1080, 1080],
  card: [1200, 630],
};
export const disclaimer =
  'Volunteer community recognition only · No employment, government affiliation or accreditation';
export function fresh(record, now = Date.now()) {
  return (
    !!record &&
    Number.isFinite(record.checked) &&
    now >= record.checked &&
    now - record.checked < lifetime
  );
}
export function displayName(value) {
  const name = value.normalize('NFC').trim().replace(/\s+/gu, ' ');
  if (
    !name ||
    [...name].length > 80 ||
    /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name) ||
    /\b(employee|employed|official|government|accredited|certified|staff|hired|govt|ceo)\b/i.test(
      name,
    )
  )
    return '';
  return name;
}
export function profile(login, privacy) {
  return privacy === 'link'
    ? 'github.com/' + login
    : privacy === 'handle'
      ? '@' + login
      : '';
}
export function achievements({ pull, rank, commits }) {
  const result = [];
  const evidence = publicRepo + '/pull/' + pull;
  const list = publicRepo + '/graphs/contributors';
  if (pull) {
    result.push({
      type: 'Milestone',
      title: 'Merged pull request #' + pull,
      link: evidence,
    });
    if (
      evaluateBadgeCriteria('FIRST_MERGED_PR', { mergedPRCount: 1 }).qualified
    )
      result.push({
        type: 'Community badge',
        title: BADGE_DEFINITIONS.FIRST_MERGED_PR.name,
        link: evidence,
      });
  }
  if (rank) {
    result.push({
      type: 'Contributor rank',
      title: '#' + rank + ' by GitHub contributions',
      link: list,
    });
    result.push({
      type: 'Milestone',
      title: commits + ' GitHub contribution' + (commits === 1 ? '' : 's'),
      link: list,
    });
  }
  if (result.length)
    result.push({
      type: 'Community appreciation',
      title: 'Certificate of appreciation',
      link: pull ? evidence : list,
    });
  return result;
}
export async function lookup(input, request = fetch) {
  const login = input.trim().toLowerCase();
  if (
    !/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/.test(login) ||
    isBotAccount(login)
  )
    throw Error('Enter a valid public GitHub username.');
  const get = async (url) => {
    const response = await request(url, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw Error();
    return response.json();
  };
  const query = encodeURIComponent(
    'repo:' + project + ' is:public is:pr is:merged author:' + login,
  );
  const [prs, people] = await Promise.allSettled([
    get(
      'https://api.github.com/search/issues?q=' +
        query +
        '&sort=created&order=desc&per_page=1',
    ),
    get(GITHUB_API_URL.replace('per_page=30', 'per_page=100')),
  ]);
  const record = { login, checked: Date.now() };
  const item = prs.value?.items?.[0];
  if (
    item?.repository_url === repo &&
    item.user?.login?.toLowerCase() === login &&
    item.user.type === 'User' &&
    Number.isSafeInteger(item.number) &&
    item.number > 0 &&
    typeof item.pull_request?.merged_at === 'string' &&
    Date.parse(item.pull_request.merged_at) <= record.checked
  )
    record.pull = item.number;
  const rows = people.value;
  if (
    Array.isArray(rows) &&
    new Set(rows.map((r) => r?.login?.toLowerCase())).size === rows.length &&
    rows.every(
      (r, i) =>
        typeof r?.login === 'string' &&
        Number.isSafeInteger(r.contributions) &&
        r.contributions > 0 &&
        (!i || r.contributions <= rows[i - 1].contributions),
    )
  ) {
    const match = rows.find(
      (r) => r.type === 'User' && r.login.toLowerCase() === login,
    );
    if (match) {
      record.commits = match.contributions;
      record.rank =
        1 + rows.filter((r) => r.contributions > match.contributions).length;
    }
  }
  if (!record.pull && !record.rank)
    throw Error(
      prs.status === 'rejected' || people.status === 'rejected'
        ? 'GitHub lookup incomplete. Retry later.'
        : 'No supported public contribution found. Check the handle or retry later.',
    );
  return record;
}
