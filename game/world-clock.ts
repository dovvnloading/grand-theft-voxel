/** The city clock follows saved simulation time; menus never advance the night. */
export const CITY_DAY_SECONDS = 48 * 60;
export const START_MINUTES = 23 * 60 + 18;
const smooth = (from: number, to: number, value: number): number => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export interface WorldClock {
  /** Fractional hour, useful for smoothly changing light. */
  hour: number;
  minute: number;
  /** October 16 is day zero. */
  day: number;
  night: boolean;
  darkness: number;
  label: string;
}

export function worldClock(seconds: number): WorldClock {
  const elapsed = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const total = START_MINUTES + elapsed * 1440 / CITY_DAY_SECONDS;
  const day = Math.floor(total / 1440), minutes = total - day * 1440;
  const hour = minutes / 60, minute = Math.floor(minutes % 60);
  const darkness = hour < 12 ? 1 - smooth(5.5, 7, hour) : smooth(19, 21, hour);
  return { hour, minute, day, night: hour >= 21 || hour < 5.5, darkness,
    label: `${String(Math.floor(hour)).padStart(2, '0')}:${String(minute).padStart(2, '0')}` };
}
