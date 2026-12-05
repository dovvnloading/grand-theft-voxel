export const SEASONS = ['autumn', 'winter', 'spring', 'summer'] as const;
export type Season = typeof SEASONS[number];
export const WEATHER = ['clear', 'overcast', 'fog', 'rain', 'storm', 'snow', 'superstorm', 'blizzard'] as const;
export type Weather = typeof WEATHER[number];
export type SeasonSetting = Season | 'auto';
export type WeatherSetting = Weather | 'auto';

export const FRONT_SECONDS = 90;
export const FRONT_BLEND_SECONDS = 12;
const forecasts: Record<Season, readonly Weather[]> = {
  autumn: ['rain', 'clear', 'fog', 'storm'],
  winter: ['snow', 'clear', 'overcast', 'blizzard'],
  spring: ['fog', 'rain', 'clear', 'overcast'],
  summer: ['clear', 'overcast', 'superstorm', 'clear'],
};

export const seasonNames: Record<Season, string> = { autumn: 'Autumn', winter: 'Winter', spring: 'Spring', summer: 'Summer' };
export const weatherNames: Record<Weather, string> = { clear: 'Clear', overcast: 'Overcast', fog: 'Harbor fog', rain: 'Rain', storm: 'Thunderstorm', snow: 'Snow', superstorm: 'Superstorm', blizzard: 'Blizzard' };
export const seasonMonths: Record<Season, string> = { autumn: 'OCTOBER', winter: 'JANUARY', spring: 'APRIL', summer: 'JULY' };

export const conditions = {
  clear: { wet: 0, rain: 0, snow: 0, haze: .04, cloud: .02, wind: .12, road: 'DRY ASPHALT' },
  overcast: { wet: .12, rain: 0, snow: 0, haze: .24, cloud: .78, wind: .38, road: 'DRY ASPHALT' },
  fog: { wet: .46, rain: 0, snow: 0, haze: 1, cloud: .52, wind: .08, road: 'DAMP ASPHALT' },
  rain: { wet: .90, rain: .62, snow: 0, haze: .33, cloud: .58, wind: .46, road: 'WET ASPHALT' },
  storm: { wet: 1, rain: 1, snow: 0, haze: .50, cloud: 1, wind: 1, road: 'STANDING WATER' },
  snow: { wet: .26, rain: 0, snow: 1, haze: .53, cloud: .68, wind: .31, road: 'FRESH SNOW' },
  superstorm: { wet: 1, rain: 1, snow: 0, haze: .88, cloud: 1, wind: 1, road: 'FLOODED ASPHALT' },
  blizzard: { wet: .18, rain: 0, snow: 1, haze: 1, cloud: 1, wind: 1, road: 'PACKED SNOW / ICE' },
} as const;

export interface ClimateFrame {
  season: Season; weather: Weather; previousSeason: Season; previousWeather: Weather; blend: number;
}

/** Fronts follow saved simulation time. Opening a menu or reloading a checkpoint cannot roll a new forecast. */
export function climateAt(time: number, freeRoam: boolean, season: SeasonSetting = 'auto', weather: WeatherSetting = 'auto'): ClimateFrame {
  const elapsed = Number.isFinite(time) ? Math.max(0, time) : 0;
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

/** The same front strength drives light, spray, wind and tire contact. */
export function stormSeverity(frame: ClimateFrame): number {
  const strength = (weather: Weather) => weather === 'superstorm' || weather === 'blizzard' ? 1 : weather === 'storm' ? .42 : 0;
  return strength(frame.previousWeather) * (1 - frame.blend) + strength(frame.weather) * frame.blend;
}

export function blizzardStrength(frame: ClimateFrame): number {
  return Number(frame.previousWeather === 'blizzard') * (1 - frame.blend) + Number(frame.weather === 'blizzard') * frame.blend;
}

/** Slow coherent squalls, not per-frame randomness. They resume with the saved shift. */
export function stormGust(frame: ClimateFrame, seconds: number): number {
  const wave = .5 + .32 * Math.sin(seconds * .27 - 1.3) + .18 * Math.sin(seconds * .73 + .6);
  const squall = Math.max(0, Math.min(1, (wave - .2) / .8));
  return stormSeverity(frame) * (.28 + .72 * squall * squall * (3 - 2 * squall));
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
  return wind * (.72 + .42 * gust) + stormGust(frame, seconds) * .22;
}

/** One cloud discharge and a delayed roll. A cell varies its timing and brightness on each pass. */
export function stormPulse(frame: ClimateFrame, seconds: number, delay = 0): number {
  const electric = (weather: Weather) => Number(weather === 'storm' || weather === 'superstorm');
  const strength = electric(frame.previousWeather) * (1 - frame.blend) + electric(frame.weather) * frame.blend;
  const severe = Number(frame.previousWeather === 'superstorm') * (1 - frame.blend) + Number(frame.weather === 'superstorm') * frame.blend;
  const t = seconds - delay;
  if (t < 0 || strength <= 0) return 0;
  const cell = Math.floor(t / 23);
  const strike = 13.4 + Math.sin(cell * 15.73) * 6.4;
  const age = t % 23 - strike;
  const envelope = age < 0 ? Math.max(0, 1 + age / .18) : Math.max(0, 1 - age / .88) ** 2;
  // A return stroke belongs to the same discharge and therefore the same bolt
  // position and delayed thunder. Ordinary thunderstorms retain their timing.
  const returnStroke = severe * Math.max(0, 1 - Math.abs(age - .32) / .17) * .78;
  return strength * Math.max(envelope, returnStroke) * (.82 + .18 * Math.cos(cell * 7.31));
}
