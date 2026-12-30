export function isSessionNoticeRecent(publishedAt, maximumAgeDays = 30, now = new Date()) {
  const published = new Date(publishedAt);
  if (Number.isNaN(published.getTime())) return false;
  const age = now.getTime() - published.getTime();
  return age >= 0 && age <= maximumAgeDays * 24 * 60 * 60 * 1000;
}
export function getSessionSourceWarning(isOfficial) {
  return isOfficial ? 'Confirm changes directly with the facility before travel.' : 'Treat this source as unverified and locate the official facility notice.';
}
