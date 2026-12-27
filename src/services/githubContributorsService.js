/**
 * Live GitHub Contributors Service
 * Fetches real contributor records from GitHub's public API with caching,
 * rate limit detection, and graceful fallbacks.
 */

export const REPO_OWNER = 'GoldRay19';
export const REPO_NAME = 'Civic-Help-Setu';
export const GITHUB_API_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contributors?per_page=30`;

const CACHE_KEY = 'civic_help_setu_contributors_cache';
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes cache

/**
 * @typedef {Object} ContributorRecord
 * @property {string} login
 * @property {number} id
 * @property {string} avatar_url
 * @property {string} html_url
 * @property {number} contributions
 */

/**
 * Fetches repository contributors using the public endpoint.
 *
 * @param {Object} [options]
 * @param {typeof fetch} [options.fetchImpl] Custom fetch for testing
 * @param {Storage} [options.storage] Custom storage for caching
 * @param {boolean} [options.forceRefresh] Ignore existing cache
 * @returns {Promise<{
 *   status: 'success' | 'empty' | 'rate_limited' | 'error',
 *   contributors: ContributorRecord[],
 *   rateLimitRemaining?: number,
 *   errorMessage?: string,
 *   isCached?: boolean
 * }>}
 */
export async function fetchLiveContributors(options = {}) {
  const fetchFn = options.fetchImpl || (typeof window !== 'undefined' ? window.fetch : null);
  let storage = options.storage || null;
  if (!storage && typeof window !== 'undefined') {
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }
  }
  const forceRefresh = Boolean(options.forceRefresh);
  const timeoutMs = Number.isFinite(options.timeoutMs) ? Math.max(1000, options.timeoutMs) : 8000;

  if (!fetchFn) {
    return {
      status: 'error',
      contributors: [],
      errorMessage: 'Fetch client is unavailable'
    };
  }

  // Check cache first
  if (!forceRefresh && storage) {
    try {
      const cachedRaw = storage.getItem(CACHE_KEY);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (parsed.timestamp && Date.now() - parsed.timestamp < CACHE_TTL_MS) {
          return {
            status: parsed.contributors?.length > 0 ? 'success' : 'empty',
            contributors: parsed.contributors || [],
            isCached: true
          };
        }
      }
    } catch {
      // Ignore cache parse failures
    }
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = setTimeout(() => controller?.abort(), timeoutMs);

  try {
    const response = await fetchFn(GITHUB_API_URL, {
      headers: {
        Accept: 'application/vnd.github.v3+json'
      },
      ...(controller ? { signal: controller.signal } : {}),
    });

    const rateRemainingHeader = response.headers?.get?.('x-ratelimit-remaining');
    const rateLimitRemaining = rateRemainingHeader !== undefined && rateRemainingHeader !== null
      ? parseInt(rateRemainingHeader, 10)
      : undefined;

    if (response.status === 403 && rateLimitRemaining === 0) {
      return {
        status: 'rate_limited',
        contributors: [],
        rateLimitRemaining: 0,
        errorMessage: 'GitHub API rate limit exceeded for unauthenticated requests.'
      };
    }

    if (!response.ok) {
      return {
        status: 'error',
        contributors: [],
        errorMessage: `GitHub API error: HTTP ${response.status}`
      };
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      return {
        status: 'error',
        contributors: [],
        errorMessage: 'Unexpected response format from GitHub API'
      };
    }

    // Filter valid user contributors (exclude bots or invalid structures)
    const validContributors = data
      .filter((item) => item && typeof item.login === 'string' && typeof item.html_url === 'string')
      .map((item) => ({
        id: item.id,
        login: item.login,
        avatar_url: item.avatar_url,
        html_url: item.html_url,
        contributions: typeof item.contributions === 'number' ? item.contributions : 0
      }));

    if (validContributors.length === 0) {
      return {
        status: 'empty',
        contributors: []
      };
    }

    // Cache valid records
    if (storage) {
      try {
        storage.setItem(
          CACHE_KEY,
          JSON.stringify({
            timestamp: Date.now(),
            contributors: validContributors
          })
        );
      } catch {
        // Storage full or restricted; non-fatal
      }
    }

    return {
      status: 'success',
      contributors: validContributors,
      rateLimitRemaining
    };
  } catch (err) {
    return {
      status: 'error',
      contributors: [],
      errorMessage: controller?.signal.aborted
        ? 'GitHub contributor data timed out. The rest of this page remains available; try refreshing later.'
        : 'GitHub contributor data is temporarily unavailable. The rest of this page remains available.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

const GITHUB_API_ORIGIN = 'https://api.github.com';
const BOT_LOGIN_PATTERNS = [
  /\[bot\]$/i,
  /^dependabot/i,
  /^renovate/i,
  /^github-actions/i,
  /^allcontributors/i
];

function isBotLogin(login = '') {
  if (typeof login !== 'string' || !login.trim()) return true;
  return BOT_LOGIN_PATTERNS.some((pattern) => pattern.test(login.trim()));
}

/**
 * Extracts the `rel="next"` URL from a GitHub REST API Link header.
 * Only permits URLs on https://api.github.com.
 *
 * @param {string|null|undefined} linkHeader
 * @returns {string|null}
 */
export function parseNextLinkUrl(linkHeader) {
  if (!linkHeader || typeof linkHeader !== 'string') return null;
  const parts = linkHeader.split(',');
  for (const part of parts) {
    const match = part.match(/<([^>]+)>\s*;\s*rel="next"/i);
    if (!match) continue;
    try {
      const parsed = new URL(match[1].trim());
      if (parsed.origin === GITHUB_API_ORIGIN && parsed.protocol === 'https:') {
        return parsed.toString();
      }
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Paginates through GitHub's contributors endpoint so no contributor is skipped
 * due to default 30-per-page pagination. Detects rate limits and reports
 * incomplete results explicitly instead of silently dropping records.
 *
 * @param {Object} [options]
 * @param {typeof fetch} [options.fetchImpl]
 * @param {string} [options.owner]
 * @param {string} [options.repo]
 * @param {string} [options.token] Optional bearer token for higher API limits
 * @param {number} [options.perPage=100] GitHub max is 100
 * @param {number} [options.maxPages=50] Safety upper bound against infinite loops
 * @param {boolean} [options.excludeBots=false]
 * @returns {Promise<{
 *   status: 'success' | 'empty' | 'rate_limited' | 'error',
 *   contributors: ContributorRecord[],
 *   pagesFetched: number,
 *   incomplete: boolean,
 *   nextPage: number | null,
 *   rateLimitRemaining?: number,
 *   errorMessage?: string
 * }>}
 */
export async function fetchAllContributorsPaginated(options = {}) {
  const fetchFn = options.fetchImpl || (typeof window !== 'undefined' ? window.fetch : null);
  const owner = options.owner || REPO_OWNER;
  const repo = options.repo || REPO_NAME;
  const perPage = Math.max(1, Math.min(100, Number(options.perPage) || 100));
  const maxPages = Math.max(1, Math.min(100, Number(options.maxPages) || 50));
  const excludeBots = Boolean(options.excludeBots);

  if (!fetchFn) {
    return {
      status: 'error',
      contributors: [],
      pagesFetched: 0,
      incomplete: true,
      nextPage: 1,
      errorMessage: 'Fetch client is unavailable'
    };
  }

  const headers = {
    Accept: 'application/vnd.github.v3+json',
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
  };

  const seen = new Set();
  const contributors = [];
  let page = 1;
  let nextUrl = `${GITHUB_API_ORIGIN}/repos/${owner}/${repo}/contributors?per_page=${perPage}&page=1`;
  let pagesFetched = 0;
  let lastRateRemaining;

  while (nextUrl && pagesFetched < maxPages) {
    let response;
    try {
      response = await fetchFn(nextUrl, { headers });
    } catch (err) {
      return {
        status: 'error',
        contributors,
        pagesFetched,
        incomplete: true,
        nextPage: page,
        rateLimitRemaining: lastRateRemaining,
        errorMessage: err?.message || 'Network connection failed while querying GitHub'
      };
    }

    const rateHeader = response.headers?.get?.('x-ratelimit-remaining');
    if (rateHeader !== undefined && rateHeader !== null) {
      const parsed = parseInt(rateHeader, 10);
      if (Number.isFinite(parsed)) lastRateRemaining = parsed;
    }

    if (response.status === 429 || (response.status === 403 && lastRateRemaining === 0)) {
      return {
        status: 'rate_limited',
        contributors,
        pagesFetched,
        incomplete: true,
        nextPage: page,
        rateLimitRemaining: 0,
        errorMessage: `GitHub API rate limit reached on page ${page}; collected ${contributors.length} unique contributors before stopping.`
      };
    }

    if (!response.ok) {
      return {
        status: 'error',
        contributors,
        pagesFetched,
        incomplete: true,
        nextPage: page,
        rateLimitRemaining: lastRateRemaining,
        errorMessage: `GitHub API error on page ${page}: HTTP ${response.status}`
      };
    }

    let data;
    try {
      data = await response.json();
    } catch {
      return {
        status: 'error',
        contributors,
        pagesFetched,
        incomplete: true,
        nextPage: page,
        rateLimitRemaining: lastRateRemaining,
        errorMessage: `Malformed JSON response on page ${page}`
      };
    }

    if (!Array.isArray(data)) {
      return {
        status: 'error',
        contributors,
        pagesFetched,
        incomplete: true,
        nextPage: page,
        rateLimitRemaining: lastRateRemaining,
        errorMessage: 'Unexpected response format from GitHub API'
      };
    }

    pagesFetched += 1;

    for (const item of data) {
      if (!item || typeof item.login !== 'string' || typeof item.html_url !== 'string') continue;
      if (excludeBots && isBotLogin(item.login)) continue;
      const dedupeKey = item.id !== undefined && item.id !== null
        ? `id:${item.id}`
        : `login:${item.login.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      contributors.push({
        id: item.id,
        login: item.login,
        avatar_url: item.avatar_url,
        html_url: item.html_url,
        contributions: typeof item.contributions === 'number' ? item.contributions : 0
      });
    }

    const linkHeader = response.headers?.get?.('link');
    const explicitNext = parseNextLinkUrl(linkHeader);
    if (explicitNext) {
      nextUrl = explicitNext;
      page += 1;
    } else if (!linkHeader && data.length === perPage) {
      // Fallback pagination when Link header is omitted by proxy/test doubles
      page += 1;
      nextUrl = `${GITHUB_API_ORIGIN}/repos/${owner}/${repo}/contributors?per_page=${perPage}&page=${page}`;
    } else {
      nextUrl = null;
    }
  }

  const hitMaxPages = Boolean(nextUrl) && pagesFetched >= maxPages;
  return {
    status: contributors.length > 0 ? 'success' : 'empty',
    contributors,
    pagesFetched,
    incomplete: hitMaxPages,
    nextPage: hitMaxPages ? page : null,
    rateLimitRemaining: lastRateRemaining
  };
}

/**
 * Fetches verified merged pull requests with pagination, returning only safe
 * public metadata (no emails or private user activity).
 *
 * @param {Object} [options]
 * @returns {Promise<{
 *   status: 'success' | 'empty' | 'rate_limited' | 'error',
 *   pullRequests: Array<{ number: number, title: string, login: string, mergedAt: string, labels: string[], htmlUrl: string }>,
 *   pagesFetched: number,
 *   incomplete: boolean,
 *   nextPage: number | null,
 *   errorMessage?: string
 * }>}
 */
export async function fetchAllMergedPullRequests(options = {}) {
  const fetchFn = options.fetchImpl || (typeof window !== 'undefined' ? window.fetch : null);
  const owner = options.owner || REPO_OWNER;
  const repo = options.repo || REPO_NAME;
  const perPage = Math.max(1, Math.min(100, Number(options.perPage) || 100));
  const maxPages = Math.max(1, Math.min(100, Number(options.maxPages) || 50));

  if (!fetchFn) {
    return {
      status: 'error',
      pullRequests: [],
      pagesFetched: 0,
      incomplete: true,
      nextPage: 1,
      errorMessage: 'Fetch client is unavailable'
    };
  }

  const headers = {
    Accept: 'application/vnd.github.v3+json',
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
  };

  const seenNumbers = new Set();
  const pullRequests = [];
  let page = 1;
  let nextUrl = `${GITHUB_API_ORIGIN}/repos/${owner}/${repo}/pulls?state=closed&per_page=${perPage}&page=1`;
  let pagesFetched = 0;

  while (nextUrl && pagesFetched < maxPages) {
    let response;
    try {
      response = await fetchFn(nextUrl, { headers });
    } catch (err) {
      return {
        status: 'error',
        pullRequests,
        pagesFetched,
        incomplete: true,
        nextPage: page,
        errorMessage: err?.message || 'Network connection failed while querying merged PRs'
      };
    }

    const rateHeader = response.headers?.get?.('x-ratelimit-remaining');
    const rateRemaining = rateHeader !== undefined && rateHeader !== null ? parseInt(rateHeader, 10) : undefined;

    if (response.status === 429 || (response.status === 403 && rateRemaining === 0)) {
      return {
        status: 'rate_limited',
        pullRequests,
        pagesFetched,
        incomplete: true,
        nextPage: page,
        errorMessage: `GitHub API rate limit reached on page ${page} while fetching merged pull requests.`
      };
    }

    if (!response.ok) {
      return {
        status: 'error',
        pullRequests,
        pagesFetched,
        incomplete: true,
        nextPage: page,
        errorMessage: `GitHub API error on page ${page}: HTTP ${response.status}`
      };
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
      return {
        status: 'error',
        pullRequests,
        pagesFetched,
        incomplete: true,
        nextPage: page,
        errorMessage: 'Unexpected pull request response format from GitHub API'
      };
    }

    pagesFetched += 1;

    for (const pr of data) {
      if (!pr || !pr.merged_at || typeof pr.number !== 'number') continue;
      const login = pr.user?.login;
      if (typeof login !== 'string' || !login.trim()) continue;
      if (seenNumbers.has(pr.number)) continue;
      seenNumbers.add(pr.number);
      pullRequests.push({
        number: pr.number,
        title: typeof pr.title === 'string' ? pr.title : '',
        login,
        mergedAt: pr.merged_at,
        labels: Array.isArray(pr.labels)
          ? pr.labels.map((label) => (typeof label === 'string' ? label : label?.name)).filter(Boolean)
          : [],
        htmlUrl: typeof pr.html_url === 'string' ? pr.html_url : ''
      });
    }

    const linkHeader = response.headers?.get?.('link');
    const explicitNext = parseNextLinkUrl(linkHeader);
    if (explicitNext) {
      nextUrl = explicitNext;
      page += 1;
    } else if (!linkHeader && data.length === perPage) {
      page += 1;
      nextUrl = `${GITHUB_API_ORIGIN}/repos/${owner}/${repo}/pulls?state=closed&per_page=${perPage}&page=${page}`;
    } else {
      nextUrl = null;
    }
  }

  const hitMaxPages = Boolean(nextUrl) && pagesFetched >= maxPages;
  return {
    status: pullRequests.length > 0 ? 'success' : 'empty',
    pullRequests,
    pagesFetched,
    incomplete: hitMaxPages,
    nextPage: hitMaxPages ? page : null
  };
}
