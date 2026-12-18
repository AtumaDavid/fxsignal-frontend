import { useNow } from '../lib/format';

/**
 * The signature 24-hour session dial: midnight UTC at the top, 15° per hour,
 * one ring segment per signal window (Asia 00–07, London 07–12, New York
 * 12–17, quiet 17–24) with 3° gaps. The live session is electric blue; a white marker
 * shows the time now.
 */
export const DIAL_SESSIONS = [
  { name: 'Asia', start: 0, end: 7, color: '#3a4150' },
  { name: 'London', start: 7, end: 12, color: '#5a6272' },
  { name: 'New York', start: 12, end: 17, color: '#7d8594' },
  { name: 'Quiet', start: 17, end: 24, color: '#1f232b' },
] as const;

export function utcHour(now: number) {
  const d = new Date(now);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}

export function liveSession(now: number, marketOpen = true) {
  if (!marketOpen) return null;
  const h = utcHour(now);
  return DIAL_SESSIONS.find((s) => s.name !== 'Quiet' && h >= s.start && h < s.end) ?? null;
}

export function SessionDial({
  size = 340,
  label,
  marketOpen = true,
  ring = '#0f1115',
}: {
  size?: number;
  /** Small line under the time (defaults to "UTC"). */
  label?: string;
  marketOpen?: boolean;
  /** Colour of the gaps between segments: the background the dial sits on. */
  ring?: string;
}) {
  const now = useNow(30_000);
  const h = utcHour(now);
  const live = liveSession(now, marketOpen);
  const gap = 3;
  const stops = DIAL_SESSIONS.flatMap((s) => {
    const a = s.start * 15;
    const b = s.end * 15;
    const color = live?.name === s.name ? '#2f5bff' : s.color;
    return [`${color} ${a}deg ${b - gap}deg`, `${ring} ${b - gap}deg ${b}deg`];
  });
  const thickness = Math.round(size * 0.15);
  const r = size / 2 - thickness / 2;
  const angle = (h * 15 * Math.PI) / 180;
  const x = size / 2 + r * Math.sin(angle);
  const y = size / 2 - r * Math.cos(angle);
  const hhmm = new Date(now).toISOString().slice(11, 16);
  return (
    <div
      className="dial"
      role="img"
      aria-label={`Session dial: ${hhmm} UTC${live ? `, ${live.name} session live` : ''}`}
      style={{ width: size, height: size }}
    >
      <div className="absolute inset-0 rounded-full" style={{ background: `conic-gradient(${stops.join(', ')})` }} />
      <div className="dial-face" style={{ inset: thickness }}>
        <span className="dial-time" style={{ fontSize: Math.round(size * 0.15) }}>
          {hhmm}
        </span>
        <span className="dial-label">
          {label ?? (live ? `UTC, ${live.name} live` : 'UTC')}
        </span>
      </div>
      <span className="dial-now" style={{ left: x, top: y }} />
    </div>
  );
}
