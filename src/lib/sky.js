// The sky behind the top of each screen follows the time of day in New York.
import { sunTimes } from './theme.js';

const MIN = 60000;

// 'morning' | 'day' | 'dusk' | 'night'
export function skyPhase(now = Date.now()) {
  const { sunrise, sunset } = sunTimes(now);
  if (now < sunrise - 30 * MIN || now > sunset + 40 * MIN) return 'night';
  if (now < sunrise + 150 * MIN) return 'morning';
  if (now < sunset - 75 * MIN) return 'day';
  return 'dusk';
}

const hourFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/New_York' });

// 'morning' | 'afternoon' | 'evening' | 'night', by the clock in New York.
export function greetingPart(now = Date.now()) {
  const h = Number(hourFmt.format(now));
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 22) return 'evening';
  return 'night';
}
