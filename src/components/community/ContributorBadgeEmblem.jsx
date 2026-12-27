import { useId } from 'react';
import {
  Flag,
  BookOpen,
  Accessibility,
  Compass,
  Bug,
  Sparkles,
  ShieldCheck,
  Lock,
  MessageSquareCheck,
  CalendarCheck2,
  Sprout,
  Hammer,
  Layers,
  Award,
  Crown,
  Eye
} from 'lucide-react';
import './ContributorBadgeEmblem.css';

const ICON_COMPONENTS = {
  Flag,
  BookOpen,
  Accessibility,
  Compass,
  Bug,
  Sparkles,
  ShieldCheck,
  Lock,
  MessageSquareCheck,
  CalendarCheck2,
  Sprout,
  Hammer,
  Layers,
  Award,
  Crown,
  Eye
};

const SIZE_MAP = {
  xs: { px: 22, icon: 11, stroke: 2.5 },
  sm: { px: 32, icon: 15, stroke: 2.3 },
  md: { px: 48, icon: 22, stroke: 2.15 },
  lg: { px: 64, icon: 28, stroke: 2.05 },
  xl: { px: 88, icon: 38, stroke: 1.95 }
};

const DEFAULT_PALETTE = {
  enamelStart: '#f59e0b',
  enamelEnd: '#d97706',
  accent: '#fef3c7',
  stroke: '#92400e',
  textLight: '#92400e',
  textDark: '#fcd34d'
};

function renderBadgeShape(shape, fillUrl, strokeColor, innerStroke, isLocked) {
  const dash = isLocked ? '3 2.5' : undefined;
  const sw = isLocked ? 2 : 2.2;

  switch (shape) {
    case 'bookmark':
      return (
        <g>
          <path
            d="M15 8h34a4 4 0 0 1 4 4v42a2 2 0 0 1-3.1 1.65L32 43.8 14.1 55.65A2 2 0 0 1 11 54V12a4 4 0 0 1 4-4Z"
            fill={fillUrl}
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <path
            d="M17.5 13h29v33.5L32 37l-14.5 9.5Z"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.4"
            strokeDasharray={dash}
            strokeOpacity="0.65"
          />
        </g>
      );

    case 'rosette':
      return (
        <g>
          <path
            d="M32 4l6.8 5.2L47.3 8l2.7 8.2 8.2 2.7-1.2 8.5L62.2 32l-5.2 6.8 1.2 8.5-8.2 2.7-2.7 8.2-8.5-1.2L32 62.2l-6.8-5.2-8.5 1.2L14 50l-8.2-2.7 1.2-8.5L1.8 32 7 25.2 5.8 16.7 14 14l2.7-8.2 8.5 1.2L32 4Z"
            fill={fillUrl}
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <circle
            cx="32"
            cy="32"
            r="20.5"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.5"
            strokeDasharray={dash}
            strokeOpacity="0.7"
          />
        </g>
      );

    case 'octagon':
      return (
        <g>
          <polygon
            points="21,6 43,6 58,21 58,43 43,58 21,58 6,43 6,21"
            fill={fillUrl}
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <polygon
            points="23,11 41,11 53,23 53,41 41,53 23,53 11,41 11,23"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.4"
            strokeDasharray={dash}
            strokeOpacity="0.65"
          />
        </g>
      );

    case 'hexagon':
      return (
        <g>
          <polygon
            points="32,4 56,18 56,46 32,60 8,46 8,18"
            fill={fillUrl}
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <polygon
            points="32,10 51,21 51,43 32,54 13,43 13,21"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.4"
            strokeDasharray={dash}
            strokeOpacity="0.65"
          />
        </g>
      );

    case 'diamond':
      return (
        <g>
          <path
            d="M32 4L58 32 32 60 6 32Z"
            fill={fillUrl}
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <path
            d="M32 11L51 32 32 53 13 32Z"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.4"
            strokeDasharray={dash}
            strokeOpacity="0.65"
          />
        </g>
      );

    case 'shield':
      return (
        <g>
          <path
            d="M32 5l22 7.5v18.8c0 13.7-9.3 23.6-22 27.7-12.7-4.1-22-14-22-27.7V12.5L32 5Z"
            fill={fillUrl}
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <path
            d="M32 10.5l17 5.8v14.8c0 10.8-7 18.7-17 22.3-10-3.6-17-11.5-17-22.3V16.3l17-5.8Z"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.4"
            strokeDasharray={dash}
            strokeOpacity="0.65"
          />
        </g>
      );

    case 'shield-crest':
      return (
        <g>
          <path
            d="M32 4l8 5 14 2v20.5C54 45.2 44.5 55.2 32 60 19.5 55.2 10 45.2 10 31.5V11l14-2 8-5Z"
            fill={fillUrl}
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <path
            d="M32 10l5.8 3.6 11.2 1.7v15.8c0 10.5-7 18.3-17 22.4-10-4.1-17-11.9-17-22.4V15.3l11.2-1.7L32 10Z"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.4"
            strokeDasharray={dash}
            strokeOpacity="0.68"
          />
        </g>
      );

    case 'ribbon-seal':
      return (
        <g>
          <path
            d="M21 40l-5 19 8.5-4.5L32 59l-4-19"
            fill={strokeColor}
            fillOpacity={isLocked ? 0.35 : 0.9}
          />
          <path
            d="M43 40l5 19-8.5-4.5L32 59l4-19"
            fill={strokeColor}
            fillOpacity={isLocked ? 0.35 : 0.9}
          />
          <circle
            cx="32"
            cy="27"
            r="21"
            fill={fillUrl}
            stroke={strokeColor}
            strokeWidth={sw}
          />
          <circle
            cx="32"
            cy="27"
            r="16"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.4"
            strokeDasharray={dash}
            strokeOpacity="0.7"
          />
        </g>
      );

    case 'laurel-medallion':
      return (
        <g>
          <circle
            cx="32"
            cy="32"
            r="23"
            fill={fillUrl}
            stroke={strokeColor}
            strokeWidth={sw}
          />
          <circle
            cx="32"
            cy="32"
            r="18"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.4"
            strokeDasharray={dash}
            strokeOpacity="0.7"
          />
          <path
            d="M11 45c-5-8-5-20 1-28M53 45c5-8 5-20-1-28"
            fill="none"
            stroke={innerStroke}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeOpacity={isLocked ? 0.3 : 0.9}
          />
        </g>
      );

    case 'crest-ribbon':
      return (
        <g>
          <path
            d="M10 10h44v29L32 56 10 39V10Z"
            fill={fillUrl}
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <path
            d="M15 15h34v21.5L32 49.5 15 36.5V15Z"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.4"
            strokeDasharray={dash}
            strokeOpacity="0.65"
          />
          <path d="M16 41l16 12 16-12" fill="none" stroke={innerStroke} strokeWidth="2" strokeOpacity="0.55" />
        </g>
      );

    case 'crest-banner':
      return (
        <g>
          <path
            d="M8 10h48v30l-24 16L8 40V10Z"
            fill={fillUrl}
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <path d="M8 18h48" stroke={innerStroke} strokeWidth="2" strokeOpacity="0.45" />
          <path
            d="M14 23h36v14.5L32 49.5 14 37.5V23Z"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.4"
            strokeDasharray={dash}
            strokeOpacity="0.65"
          />
        </g>
      );

    case 'crest-shield':
      return (
        <g>
          <path
            d="M12 11l20-6 20 6v21c0 13-9 22.5-20 27-11-4.5-20-14-20-27V11Z"
            fill={fillUrl}
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <path
            d="M17 15l15-4.5L47 15v16.5c0 9.8-6.4 17.2-15 21.1-8.6-3.9-15-11.3-15-21.1V15Z"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.6"
            strokeDasharray={dash}
            strokeOpacity="0.72"
          />
          <circle cx="32" cy="5.5" r="2.6" fill={innerStroke} fillOpacity={isLocked ? 0.35 : 0.9} />
        </g>
      );

    case 'crest-crown':
      return (
        <g>
          <path
            d="M11 16l8-6 13 6 13-6 8 6v17c0 13-9 22.5-21 26.5C20 55.5 11 46 11 33V16Z"
            fill={fillUrl}
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <path
            d="M16 20l5-3.5 11 4.5 11-4.5 5 3.5v12.5c0 9.5-6.6 17-16 20.4-9.4-3.4-16-10.9-16-20.4V20Z"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.6"
            strokeDasharray={dash}
            strokeOpacity="0.78"
          />
          <circle cx="32" cy="8" r="3" fill={innerStroke} fillOpacity={isLocked ? 0.35 : 0.95} />
        </g>
      );

    case 'medallion':
    default:
      return (
        <g>
          <circle
            cx="32"
            cy="32"
            r="26"
            fill={fillUrl}
            stroke={strokeColor}
            strokeWidth={sw}
          />
          <circle
            cx="32"
            cy="32"
            r="20.5"
            fill="none"
            stroke={innerStroke}
            strokeWidth="1.5"
            strokeDasharray={dash}
            strokeOpacity="0.7"
          />
        </g>
      );
  }
}

export default function ContributorBadgeEmblem({
  badge,
  status = 'earned',
  size = 'md',
  decorative = false,
  className = ''
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `cbe-grad-${uid}`;
  const sheenId = `cbe-sheen-${uid}`;

  const metrics = SIZE_MAP[size] || SIZE_MAP.md;
  const palette = badge?.palette || DEFAULT_PALETTE;
  const shape = badge?.shape || 'medallion';
  const Icon = ICON_COMPONENTS[badge?.icon] || Award;
  const isLocked = status === 'locked';
  const isRevoked = status === 'revoked';
  const iconCenterY = shape === 'ribbon-seal' ? 27 : 32;

  const fillStart = isLocked
    ? 'var(--badge-locked-start, #64748b)'
    : isRevoked
      ? 'var(--badge-revoked-start, #94a3b8)'
      : palette.enamelStart;
  const fillEnd = isLocked
    ? 'var(--badge-locked-end, #475569)'
    : isRevoked
      ? 'var(--badge-revoked-end, #64748b)'
      : palette.enamelEnd;
  const strokeColor = isLocked || isRevoked
    ? 'var(--badge-locked-stroke, #334155)'
    : palette.stroke;
  const innerStroke = isLocked || isRevoked ? '#e2e8f0' : palette.accent;
  const glyphColor = isLocked || isRevoked ? '#f1f5f9' : '#ffffff';

  const typeLabel = badge?.badgeType === 'rank' ? 'Rank badge' : 'Milestone badge';
  const statusLabel = isLocked ? 'locked' : isRevoked ? 'revoked' : 'earned';
  const ariaLabel = `${badge?.name || 'Contributor badge'} — ${typeLabel}, ${statusLabel}`;

  return (
    <span
      className={`cbe-emblem cbe-size-${size} cbe-status-${status} ${className}`.trim()}
      data-badge-id={badge?.id}
      data-badge-asset={badge?.assetId}
      data-badge-shape={shape}
      data-badge-status={status}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : ariaLabel}
      aria-hidden={decorative ? 'true' : undefined}
      style={{ width: metrics.px, height: metrics.px }}
    >
      <svg
        className="cbe-svg"
        viewBox="0 0 64 64"
        width={metrics.px}
        height={metrics.px}
        focusable="false"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={fillStart} />
            <stop offset="100%" stopColor={fillEnd} />
          </linearGradient>
          <linearGradient id={sheenId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
            <stop offset="55%" stopColor="#ffffff" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.14" />
          </linearGradient>
        </defs>

        {renderBadgeShape(shape, `url(#${gradId})`, strokeColor, innerStroke, isLocked)}

        {!isLocked && !isRevoked && (
          <ellipse
            className="cbe-sheen"
            cx="32"
            cy={iconCenterY - 12}
            rx="16"
            ry="8"
            fill={`url(#${sheenId})`}
            aria-hidden="true"
          />
        )}
      </svg>

      <span
        className="cbe-glyph"
        style={{
          color: glyphColor,
          top: shape === 'ribbon-seal' ? '42%' : '50%'
        }}
        aria-hidden="true"
      >
        <Icon size={metrics.icon} strokeWidth={metrics.stroke} />
      </span>

      {isLocked && size !== 'xs' && (
        <span className="cbe-lock-pip" aria-hidden="true">
          <Lock size={size === 'sm' ? 8 : 11} strokeWidth={2.5} />
        </span>
      )}
    </span>
  );
}
