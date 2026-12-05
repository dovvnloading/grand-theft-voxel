import { blizzardStrength, stormGust, stormSeverity, surfaceLevel, windAt, type ClimateFrame } from '../climate';
import { ARCHIVE_OVERPASS } from '../archive-overpass';
import { inLoadingBay, YARD } from '../m11-yard';

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));
const smooth = (low: number, high: number, value: number): number => {
  const t = clamp01((value - low) / (high - low));
  return t * t * (3 - 2 * t);
};

/** Sample once per fixed tick, then share with every physical road vehicle. */
export interface RoadClimate {
  wet: number; snow: number; severity: number; blizzard: number; wind: number;
}

export interface RoadConditions {
  /** Multipliers of the vehicle's own mechanical limits, not replacement stats. */
  grip: number; braking: number; drive: number; steering: number;
  /** Additional resistance and a lateral gust force, in metres/second squared. */
  resistance: number; wind: number;
  hydroplane: number; ice: number; snow: number;
}

const dry: Readonly<RoadConditions> = {
  grip: 1, braking: 1, drive: 1, steering: 1, resistance: 0, wind: 0, hydroplane: 0, ice: 0, snow: 0,
};

/** Shared road/HUD exposure: these roofs are scenery above drivable ground. */
export function roadExposureAt(x: number, z: number, yardActive = false): number {
  if (yardActive && inLoadingBay({ x, z })) {
    return clamp01(Math.max(Math.abs(z - YARD.threshold.z) - 3.5, 211.7 - x, x - 230.5) / 1.5);
  }
  const deck = ARCHIVE_OVERPASS;
  return clamp01(Math.max(Math.abs(x - deck.x) - deck.length / 2 + 1.5,
    Math.abs(z - deck.z) - deck.width / 2 + 1.5) / 1.5);
}

/** Matching broad compaction/water-film pattern in the city surface shader. */
export function roadWeatherPatch(x: number, z: number): number {
  return .5 + .27 * Math.sin(x * .071 + Math.sin(z * .043) * 1.8)
    + .23 * Math.sin(z * .113 - x * .029);
}

export function roadClimateAt(frame: ClimateFrame, seconds: number): RoadClimate {
  const severity = stormSeverity(frame);
  return {
    wet: surfaceLevel(frame, seconds, 'wet'), snow: surfaceLevel(frame, seconds, 'snow'),
    severity, blizzard: blizzardStrength(frame),
    wind: severity * windAt(frame, seconds) * (.32 + .68 * stormGust(frame, seconds)),
  };
}

/** Spatial patches are continuous and fixed to the road; stopping, pausing and
 * reloading never reroll grip. Water loses its lifting force at sensible speeds.
 * Shelter is a soft 0..1 exposure so tires do not snap to dry grip at a roof edge. */
export function sampleRoadConditions(climate: RoadClimate | undefined, x: number, z: number, speed: number,
  offroad = false, exposure = 1): Readonly<RoadConditions> {
  if (!climate || exposure <= 0 || climate.wet === 0 && climate.snow === 0 && climate.wind === 0) return dry;
  const wet = climate.wet * exposure, snow = climate.snow * exposure;
  const severity = climate.severity * exposure, blizzard = climate.blizzard * exposure;
  const velocity = Math.abs(speed);
  // Broad shallow pools and compacted ice ribbons give players time to react;
  // metre-sized random grip changes would feel like invisible collision faults.
  const patch = roadWeatherPatch(x, z);
  const ice = snow * (.25 + .75 * blizzard) * smooth(.22, .82, patch) * (offroad ? .30 : 1);
  const hydroplane = wet * wet * wet * (1 - snow) * smooth(13, 34, velocity)
    * (.22 + .78 * severity) * smooth(.30, .84, patch) * (offroad ? .28 : 1);
  const grip = Math.max(.12, (1 - wet * (.13 + .12 * severity))
    * (1 - snow * (.57 + .21 * blizzard)) * (1 - .43 * hydroplane) * (1 - .38 * ice));
  const braking = Math.max(.15, (1 - .20 * wet) * (1 - snow * (.55 + .18 * blizzard))
    * (1 - .35 * ice) * (1 - .48 * hydroplane));
  const drive = Math.max(.29, (1 - .11 * wet) * (1 - snow * (.42 + .13 * blizzard))
    * (1 - .30 * ice) * (1 - .35 * hydroplane));
  return {
    grip, braking, drive,
    steering: 1 - (.18 * snow + .20 * blizzard + .50 * hydroplane) * smooth(3, 22, velocity),
    resistance: snow * (.15 + .035 * velocity) * (offroad ? 1.65 : 1) + wet * severity * .006 * velocity,
    // Parked cars cannot creep. Gusts build only once the tire contact is moving.
    wind: climate.wind * exposure * smooth(.8, 6, velocity) * (1.05 + .85 * snow),
    hydroplane, ice, snow,
  };
}

/** Lightweight public probe used by the driving HUD and manual rehearsals. */
export function roadConditionsAt(frame: ClimateFrame, seconds: number, x: number, z: number, speed: number,
  offroad = false, exposure = roadExposureAt(x, z)): Readonly<RoadConditions> {
  return sampleRoadConditions(roadClimateAt(frame, seconds), x, z, speed, offroad, exposure);
}
