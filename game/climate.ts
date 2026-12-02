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

/** A broad distant flash followed by one low roll. Both cues use the same paused shift clock. */
export function stormPulse(frame: ClimateFrame, seconds: number, delay = 0): number {
  const strength = Number(frame.previousWeather === 'storm') * (1 - frame.blend) + Number(frame.weather === 'storm') * frame.blend;
  return strength * Math.max(0, 1 - Math.abs(seconds % 19.7 - 13.4 - delay) / .48);
}
