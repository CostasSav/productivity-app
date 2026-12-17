import { useEffect, useState } from 'react';

/**
 * Today's backdrop: a still sky that follows the time of day, from the
 * morning sleep log to the evening gratitude ritual. In the evening and at
 * night it shows tonight's moon in its real phase, the same moon phases the
 * app uses for sleep quality.
 *
 * Nothing runs on its own: the gradients are plain CSS, recomputed only when
 * the page mounts or the app comes back to the foreground. As the page
 * scrolls, the sky moves toward the next time of day with a CSS scroll-driven
 * animation (opacity and transform only, run by the browser, no JS per frame).
 * Off for reduced motion; browsers without support keep a still sky.
 */

type Phase = 'morning' | 'day' | 'evening' | 'night';

function phaseFor(hour: number): Phase {
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 17) return 'day';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

// Two soft glows per phase: one from the top edge, one from the bottom.
// [top glow, its x position, bottom glow, its x position]
const LIGHT: Record<Phase, [string, number, string, number]> = {
  morning: ['rgba(251,191,36,0.22)', 15, 'rgba(45,212,191,0.12)', 90],
  day:     ['rgba(45,212,191,0.20)', 50, 'rgba(56,189,248,0.10)', 85],
  evening: ['rgba(251,113,133,0.20)', 85, 'rgba(251,191,36,0.14)', 10],
  night:   ['rgba(30,58,138,0.16)', 80, 'rgba(13,148,136,0.10)', 10],
};
const DARK: Record<Phase, [string, number, string, number]> = {
  morning: ['rgba(245,158,11,0.16)', 15, 'rgba(20,184,166,0.08)', 90],
  day:     ['rgba(20,184,166,0.16)', 50, 'rgba(14,165,233,0.08)', 85],
  evening: ['rgba(244,63,94,0.14)', 85, 'rgba(245,158,11,0.08)', 10],
  night:   ['rgba(59,130,246,0.14)', 80, 'rgba(20,184,166,0.07)', 10],
};

function skyGradient([top, topX, bottom, bottomX]: [string, number, string, number]) {
  return [
    `radial-gradient(ellipse 85% 60% at ${topX}% -12%, ${top}, transparent 70%)`,
    `radial-gradient(ellipse 70% 50% at ${bottomX}% 112%, ${bottom}, transparent 70%)`,
  ].join(', ');
}

// Fine paper grain: one small SVG tile, rasterised once and repeated.
const GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/** Fraction of the lunar cycle: 0 = new moon, 0.5 = full moon. */
export function moonPhase(date: Date): number {
  const SYNODIC_DAYS = 29.530588853;
  const KNOWN_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14); // 6 Jan 2000, 18:14 UTC
  const days = (date.getTime() - KNOWN_NEW_MOON) / 86400000;
  const age = ((days % SYNODIC_DAYS) + SYNODIC_DAYS) % SYNODIC_DAYS;
  return age / SYNODIC_DAYS;
}

/** SVG path of the lit part of a moon of radius r centred on (r, r). */
export function moonLitPath(phase: number, r: number): string {
  const cx = r, top = 0, bottom = 2 * r;
  const rx = Math.abs(Math.cos(2 * Math.PI * phase)) * r;
  const waxing = phase < 0.5;
  // Outer limb: right half while waxing, left half while waning.
  const limbSweep = waxing ? 1 : 0;
  // Terminator: bulges toward the lit side for a crescent, away from it for a gibbous moon.
  const crescent = phase < 0.25 || phase > 0.75;
  const termSweep = waxing ? (crescent ? 0 : 1) : (crescent ? 1 : 0);
  return `M${cx} ${top} A${r} ${r} 0 0 ${limbSweep} ${cx} ${bottom} A${rx} ${r} 0 0 ${termSweep} ${cx} ${top}Z`;
}

const NEXT: Record<Phase, Phase> = { morning: 'day', day: 'evening', evening: 'night', night: 'morning' };
const hasMoon = (p: Phase) => p === 'evening' || p === 'night';

function TonightsMoon({ phase, scrollClass, onDesktop }: { phase: number; scrollClass: string; onDesktop: boolean }) {
  const r = 28;
  return (
    <svg
      width={r * 2}
      height={r * 2}
      viewBox={`0 0 ${r * 2} ${r * 2}`}
      // Phones: level with the fixed menu button (top-4, 44px), in the strip above the page.
      className={`absolute top-4 right-4 w-11 h-11 md:top-10 md:right-10 md:w-14 md:h-14 ${onDesktop ? '' : 'md:hidden'} ${scrollClass}`}
    >
      {/* Resting opacity lives on the group, so the scroll animation owns the svg's */}
      <g className="opacity-70 dark:opacity-60">
        {/* The unlit disc, barely there, so a thin crescent still reads as a moon */}
        <circle cx={r} cy={r} r={r - 0.5} fill="none" stroke="currentColor" strokeOpacity={0.25} className="text-slate-400 dark:text-slate-500" />
        <path d={moonLitPath(phase, r)} className="fill-slate-400/70 dark:fill-amber-50" />
      </g>
    </svg>
  );
}

/** moonOnDesktop: wide screens only have room for the moon beside a centred page;
 *  full-width pages put their main button in that corner. Phones always show it. */
export function DaySky({ moonOnDesktop = true }: { moonOnDesktop?: boolean }) {
  const [now, setNow] = useState(() => new Date());

  // Refresh when the app returns to the foreground (e.g. the PWA reopened in
  // the evening). No timers: an open, untouched page keeps its sky.
  useEffect(() => {
    const refresh = () => { if (!document.hidden) setNow(new Date()); };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  const phase = phaseFor(now.getHours());
  const next = NEXT[phase];

  // Scrolling down moves the sky toward the next time of day (see .sky-* in
  // index.css). The moon rises if it stays up, fades in at dusk, fades out at dawn.
  const moonClass = hasMoon(phase) && hasMoon(next) ? 'sky-moon-rise'
    : hasMoon(phase) ? 'sky-moon-set'
    : hasMoon(next) ? 'sky-moon-in'
    : null;

  return (
    // contain: strict keeps the sky's paint and layout from touching the page above it.
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden [contain:strict]">
      {/* The sky now, drifting up and fading as the page scrolls... */}
      <div className="sky-now absolute inset-x-0 top-0 -bottom-[12%]">
        <div className="absolute inset-0 dark:hidden" style={{ backgroundImage: skyGradient(LIGHT[phase]) }} />
        <div className="absolute inset-0 hidden dark:block" style={{ backgroundImage: skyGradient(DARK[phase]) }} />
      </div>
      {/* ...while the next part of the day rises in. Hidden when nothing scrolls. */}
      {/* Starts 8% lower and rises (index.css), so it reaches 10% above the
          viewport: its top edge must never be on screen or it shows as a hard line. */}
      <div className="sky-next absolute inset-x-0 -top-[10%] bottom-0">
        <div className="absolute inset-0 dark:hidden" style={{ backgroundImage: skyGradient(LIGHT[next]) }} />
        <div className="absolute inset-0 hidden dark:block" style={{ backgroundImage: skyGradient(DARK[next]) }} />
      </div>
      <div className="absolute inset-0 opacity-[0.035] dark:opacity-[0.05]" style={{ backgroundImage: GRAIN }} />
      {moonClass && <TonightsMoon phase={moonPhase(now)} scrollClass={moonClass} onDesktop={moonOnDesktop} />}
    </div>
  );
}
