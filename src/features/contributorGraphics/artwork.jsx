import { Shield } from 'lucide-react';
import { sizes, disclaimer } from './records';

function letters(text) {
  return typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter().segment(text), (s) => s.segment)
    : Array.from(text);
}
function lines(name, limit) {
  const chars = letters(name);
  if (chars.length <= limit) return [name];
  const mid = Math.floor(chars.length / 2);
  let split = mid;
  for (let i = 0; i < mid / 3; i++) {
    if (chars[mid + i] === ' ') {
      split = mid + i;
      break;
    }
    if (chars[mid - i] === ' ') {
      split = mid - i;
      break;
    }
  }
  return [
    chars.slice(0, split).join('').trim(),
    chars.slice(split).join('').trim(),
  ];
}
function Label({ x, y, width, size, children, weight = 700, ...props }) {
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = weight + ' ' + size + 'px Arial, sans-serif';
  const measured = ctx.measureText(children).width;
  const scaled = Math.min(size, (size * width) / Math.max(1, measured));
  return (
    <text x={x} y={y} fontWeight={weight} fontSize={scaled} {...props}>
      {children}
    </text>
  );
}
export default function Artwork({
  svgRef,
  name,
  identity,
  format,
  dark,
  initials,
  item,
  date,
  description,
}) {
  const [w, h] = sizes[format],
    square = format === 'square',
    wide = format === 'banner';
  const ink = dark ? '#f7fffb' : '#102e3d',
    accent = dark ? '#76eed1' : '#00604e',
    paper = dark ? '#0b2334' : '#f6f8ee';
  const x = wide ? 70 : 64,
    space = square ? w - 128 : wide ? w * 0.66 : w * 0.58;
  const names = lines(name, square ? 22 : 28);
  const cx = wide ? 1350 : square ? 857 : 984,
    cy = wide ? 190 : square ? 176 : 285,
    r = wide ? 119 : square ? 108 : 134;
  const first = name.split(' '),
    monogram = (
      letters(first[0])[0] + (first.length > 1 ? letters(first.at(-1))[0] : '')
    ).toUpperCase();
  const baseline = wide ? 173 : square ? 486 : 278;
  const shift = names.length === 2 ? (wide ? 26 : square ? 48 : 40) : 0;
  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      width={w}
      height={h}
      viewBox={'0 0 ' + w + ' ' + h}
      role="img"
      aria-label={description}
      fontFamily="Arial, sans-serif"
      fill={ink}
    >
      <title>{description}</title>
      <rect width={w} height={h} fill={paper} />
      <rect width={12} height={h} fill={accent} />
      <g transform={'translate(' + cx + ' ' + cy + ')'}>
        {[1.5, 1.32, 1.14].map((k, i) => (
          <circle
            key={k}
            r={r * k}
            fill="none"
            stroke={accent}
            strokeWidth={2}
            opacity={0.24 + i * 0.15}
          />
        ))}
        <circle r={r} fill={accent} />
        {Array.from({ length: 16 }, (_, i) => (
          <path
            key={i}
            transform={'rotate(' + i * 22.5 + ')'}
            d={'M0 ' + -r * 0.93 + 'v12'}
            stroke={paper}
            strokeWidth="3"
          />
        ))}
        {initials ? (
          <Label
            x={0}
            y={24}
            textAnchor="middle"
            width={r * 1.36}
            size={75}
            fill={paper}
          >
            {monogram}
          </Label>
        ) : (
          <path
            fill={paper}
            d="M0 -72 Q5 -5 72 0 Q5 5 0 72 Q-5 5 -72 0 Q-5 -5 0 -72"
          />
        )}
      </g>
      <Shield
        x={x}
        y={wide ? 28 : 52}
        width={44}
        height={44}
        color={accent}
        fill={accent}
      />
      <Label x={x + 56} y={wide ? 62 : 87} width={460} size={34}>
        Civic Help Setu
      </Label>
      <Label
        x={x}
        y={wide ? 104 : square ? 336 : 171}
        size={wide ? 22 : 26}
        width={space}
        fill={accent}
      >
        {item.type.toUpperCase()}
      </Label>
      {names.map((line, i) => (
        <Label
          key={i}
          x={x}
          y={baseline - shift + 2 * shift * i}
          width={space}
          size={
            wide
              ? names.length === 2
                ? 40
                : 52
              : square
                ? names.length === 2
                  ? 78
                  : 94
                : names.length === 2
                  ? 56
                  : 70
          }
        >
          {line}
        </Label>
      ))}
      <Label
        x={x}
        y={wide ? 252 : square ? 636 : 396}
        width={space}
        size={wide ? 39 : square ? 60 : 45}
        fill={accent}
      >
        {item.title}
      </Label>
      <Label
        x={x}
        y={wide ? 292 : square ? 716 : 450}
        width={space}
        size={wide ? 24 : 31}
        weight={400}
      >
        {[identity, 'Public activity checked ' + date]
          .filter(Boolean)
          .join('   ·   ')}
      </Label>
      <path
        d={'M' + x + ' ' + (h - (wide ? 86 : 139)) + 'H' + (w - x)}
        stroke={accent}
        opacity=".45"
      />
      <Label
        x={x}
        y={h - (wide ? 50 : 84)}
        width={w - 2 * x}
        size={wide ? 22 : 29}
      >
        {item.link}
      </Label>
      <Label
        x={x}
        y={h - (wide ? 18 : 36)}
        width={w - 2 * x}
        size={wide ? 21 : 24}
        weight={400}
      >
        {disclaimer}
      </Label>
    </svg>
  );
}
