const TONES = {
  official: { label: 'Official reference', symbol: '◆', className: 'spd-badge--official' },
  user_configured: { label: 'User-configured rule (unverified)', symbol: '◈', className: 'spd-badge--configured' },
  user_log: { label: 'User-reported log (unverified)', symbol: '●', className: 'spd-badge--user' },
  personal_note: { label: 'Personal note (unverified)', symbol: '✎', className: 'spd-badge--user' },
  community_observation: {
    label: 'Community observation (unverified · not an official finding)',
    symbol: '◎',
    className: 'spd-badge--community',
  },
  verified: { label: 'Metadata verified', symbol: '✓', className: 'spd-badge--verified' },
  stale: { label: 'Stale source · re-check', symbol: '▲', className: 'spd-badge--stale' },
  unavailable: { label: 'Unavailable or disputed', symbol: '!', className: 'spd-badge--danger' },
};

export default function ProvenanceBadge({ tone = 'official', text }) {
  const spec = TONES[tone] || TONES.official;
  return (
    <span className={`spd-badge ${spec.className}`}>
      <span aria-hidden="true">{spec.symbol}</span>
      <span>{text || spec.label}</span>
    </span>
  );
}
