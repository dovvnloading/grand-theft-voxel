/** Shared lens timing; projected light reads the posed lens so its flash cannot drift. */
export const BEACON_LENS_INTENSITY = 5;

export function vehicleBeaconPulse(time: number, side: number, reducedFlashes = false, amber = false): number {
  // Accessibility mode holds both colors steady, including their illumination of the street.
  if (reducedFlashes) return 1;
  // Retain the established warning cadence. Casting and reflections add the visual impact.
  return Math.sin(time * (amber ? 4.5 : 9) + (side > 0 ? Math.PI : 0)) > 0 ? 1 : .08;
}
