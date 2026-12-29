const CHANNELS = [
  { id: 'online', label: 'Online portal', match: /online|portal|website|digital/i },
  { id: 'office', label: 'Office visit', match: /offline|office|in person|counter|registrar/i },
  { id: 'assisted', label: 'Assisted service', match: /assisted|common service centre|csc|facilitation|meeseva/i },
];
const validUrl = (value) => { try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol); } catch { return false; } };
export function getApplicationChannelDirectory(services = []) {
  const groups = Object.fromEntries([...CHANNELS.map((channel) => [channel.id, { ...channel, services: [] }]), ['unknown', { id: 'unknown', label: 'Channel not recorded', services: [] }]]);
  for (const service of Array.isArray(services) ? services : []) {
    if (!service || typeof service.id !== 'string') continue;
    const raw = String(service.type || service.applicationChannel || '').trim();
    const matches = CHANNELS.filter((channel) => channel.match.test(raw));
    const target = matches.length ? matches.map(channel => groups[channel.id]) : [groups.unknown];
    for (const channel of target) {
      const sources = Array.isArray(service.officialSources) ? service.officialSources : [];
      const officialLinks = sources.filter((source) => validUrl(source?.url)).map((source) => ({ label: source.name || 'Official source', url: source.url }));
      if (validUrl(service.applicationUrl || service.officialPortal)) officialLinks.unshift({ label: 'Application portal', url: service.applicationUrl || service.officialPortal });
      channel.services.push({ id: service.id, name: service.name || service.id, category: service.category || 'Uncategorised',
        recordedChannel: raw || null, officialLinks });
    }
  }
  return Object.values(groups).map(({ id, label, services }) => ({ id, label, services, count: services.length }));
}
export function searchApplicationChannels(groups, query = '') {
  const term = String(query).trim().toLowerCase();
  if (!term) return groups;
  return groups.map((group) => ({ ...group, services: group.services.filter((service) =>
    [service.name, service.category, service.id].some((value) => String(value).toLowerCase().includes(term))) }))
    .map((group) => ({ ...group, count: group.services.length })).filter((group) => group.services.length);
}
export function getChannelDirectorySummary(groups = []) {
  const assigned = groups.flatMap((group) => group.services.map((service) => service.id));
  return { totalServices: new Set(assigned).size,
    channelAssignments: assigned.length,
    missingChannel: groups.find((group) => group.id === 'unknown')?.count || 0,
    channelCount: groups.filter((group) => group.id !== 'unknown' && group.count).length };
}
