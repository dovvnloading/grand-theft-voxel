export const SEASONS = ['autumn', 'winter', 'spring', 'summer'] as const;
export type Season = typeof SEASONS[number];
export const WEATHER = ['clear', 'overcast', 'fog', 'rain', 'storm', 'snow'] as const;
export type Weather = typeof WEATHER[number];
export type SeasonSetting = Season | 'auto';
export type WeatherSetting = Weather | 'auto';

export const FRONT_SECONDS = 90;
export const FRONT_BLEND_SECONDS = 12;
const forecasts: Record<Season, readonly Weather[]> = {
  autumn: ['rain', 'clear', 'fog', 'storm'],
  winter: ['snow', 'clear', 'overcast', 'snow'],
  spring: ['fog', 'rain', 'clear', 'overcast'],
  summer: ['clear', 'overcast', 'storm', 'clear'],
};

export const seasonNames: Record<Season, string> = { autumn: 'Autumn', winter: 'Winter', spring: 'Spring', summer: 'Summer' };
export const weatherNames: Record<Weather, string> = { clear: 'Clear', overcast: 'Overcast', fog: 'Harbor fog', rain: 'Rain', storm: 'Thunderstorm', snow: 'Snow' };
export const seasonMonths: Record<Season, string> = { autumn: 'OCTOBER', winter: 'JANUARY', spring: 'APRIL', summer: 'JULY' };

export const conditions = {
  clear: { wet: 0, rain: 0, snow: 0, haze: .04, cloud: .02, wind: .12, road: 'DRY ASPHALT' },
  overcast: { wet: .12, rain: 0, snow: 0, haze: .24, cloud: .78, wind: .38, road: 'DRY ASPHALT' },
  fog: { wet: .46, rain: 0, snow: 0, haze: 1, cloud: .52, wind: .08, road: 'DAMP ASPHALT' },
  rain: { wet: .90, rain: .62, snow: 0, haze: .33, cloud: .58, wind: .46, road: 'WET ASPHALT' },
  storm: { wet: 1, rain: 1, snow: 0, haze: .50, cloud: 1, wind: 1, road: 'STANDING WATER' },
  snow: { wet: .26, rain: 0, snow: 1, haze: .53, cloud: .68, wind: .31, road: 'FRESH SNOW' },
} as const;

export interface ClimateFrame {
  season: Season; weather: Weather; previousSeason: Season; previousWeather: Weather; blend: number;
}

/** Fronts follow saved simulation time. Opening a menu or reloading a checkpoint cannot roll a new forecast. */
export function climateAt(time: number, freeRoam: boolean, season: SeasonSetting = 'auto', weather: WeatherSetting = 'auto'): ClimateFrame {
  const elapsed = Math.max(0, time);
  const front = Math.floor(elapsed / FRONT_SECONDS), prior = Math.max(0, front - 1);
  const seasonOf = (i: number): Season => season !== 'auto' ? season : freeRoam ? SEASONS[Math.floor(i / 4) % SEASONS.length] : 'autumn';
  const current = seasonOf(front), previous = seasonOf(prior);
  const t = Math.min(1, (elapsed - front * FRONT_SECONDS) / FRONT_BLEND_SECONDS);
  return {
    season: current, previousSeason: previous,
    weather: weather === 'auto' ? forecasts[current][front % 4] : weather,
    previousWeather: weather === 'auto' ? forecasts[previous][prior % 4] : weather,
    blend: front === 0 ? 1 : t * t * (3 - 2 * t)
  };
}

export function climateLevel(frame: ClimateFrame, key: 'wet' | 'rain' | 'snow' | 'haze' | 'cloud' | 'wind'): number {
  const from = conditions[frame.previousWeather][key], to = conditions[frame.weather][key];
  return from + (to - from) * frame.blend;
}

export function seasonWeight(frame: ClimateFrame, season: Season): number {
  return Number(frame.previousSeason === season) * (1 - frame.blend) + Number(frame.season === season) * frame.blend;
}

/** Pavement dries and snow melts on the saved shift clock, slower than precipitation stops. */
export function surfaceLevel(frame: ClimateFrame, seconds: number, key: 'wet' | 'snow'): number {
  const seasonal = (season: Season, weather: Weather) => key === 'snow'
    ? Math.max(season === 'winter' ? .46 : 0, conditions[weather].snow) : conditions[weather].wet;
  const from = seasonal(frame.previousSeason, frame.previousWeather), to = seasonal(frame.season, frame.weather);
  let t = frame.blend;
  if (to < from) {
    const age = Math.max(0, seconds) % FRONT_SECONDS;
    const drying = Math.min(1, age / (key === 'wet' ? 52 : 67));
    t = Math.min(t, drying * drying * (3 - 2 * drying));
  }
  return from + (to - from) * t;
}

/** Deterministic swells shared by the harbor, precipitation and exterior mix. */
export function windAt(frame: ClimateFrame, seconds: number): number {
  const wind = climateLevel(frame, 'wind');
  const gust = .5 + .31 * Math.sin(seconds * .41 - .7) + .19 * Math.sin(seconds * .93 + 1.3);
  return wind * (.72 + .42 * gust);
}

/** One cloud discharge and a delayed roll. A cell varies its timing and brightness on each pass. */
export function stormPulse(frame: ClimateFrame, seconds: number, delay = 0): number {
  const strength = Number(frame.previousWeather === 'storm') * (1 - frame.blend) + Number(frame.weather === 'storm') * frame.blend;
  const t = seconds - delay;
  if (t < 0 || strength <= 0) return 0;
  const cell = Math.floor(t / 23);
  const strike = 13.4 + Math.sin(cell * 15.73) * 6.4;
  const age = t % 23 - strike;
  const envelope = age < 0 ? Math.max(0, 1 + age / .18) : Math.max(0, 1 - age / .88) ** 2;
  return strength * envelope * (.82 + .18 * Math.cos(cell * 7.31));
}
