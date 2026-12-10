import { tokens } from '../theme/theme';

// Verdict icons. Each has its own shape, so the meaning survives glare and color blindness
type IconProps = { size?: number };

export function CheckIcon({ size = 34 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#FFFFFF" />
      <path d="M7 12.5l3.2 3.2L17.5 8.5" fill="none" stroke={tokens.ok} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function WarningIcon({ size = 34, color = tokens.onHazard, markColor = tokens.hazard }: IconProps & { color?: string; markColor?: string }) {
    return (
      // Colors go in style, not in fill/stroke attributes: the colors can be CSS variables, and some browsers
      // (older Safari) ignore var(...) in SVG attributes
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2L23 21H1z" style={{ fill: color }} />
        <path d="M12 9v5" style={{ stroke: markColor }} strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="12" cy="17.4" r="1.4" style={{ fill: markColor }} />
      </svg>
  );
}

export function StopIcon({ size = 34 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7.2 1h9.6L23 7.2v9.6L16.8 23H7.2L1 16.8V7.2z" fill="#FFFFFF" />
      <path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke={tokens.stop} strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

// A ticket: visitor pass. Same green as Authorized, so the shape is what tells them apart
export function TicketIcon({ size = 34 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2 5h20v4.5a2.5 2.5 0 0 0 0 5V19H2v-4.5a2.5 2.5 0 0 0 0-5z" fill="#FFFFFF" />
      <path d="M9 7.5v9" stroke={tokens.ok} strokeWidth="2" strokeDasharray="2 2" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Shown in dark mode: tap it to go light
export function SunIcon({ size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="4.5" fill="currentColor" />
      <path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// Shown in light mode: tap it to go dark
export function MoonIcon({ size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" fill="currentColor" />
    </svg>
  );
}