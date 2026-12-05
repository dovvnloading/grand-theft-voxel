/** Simulation seconds; ordinary municipal work is more common than urgent sirens. */
export const CIVIC_TUNING = Object.freeze({
  firstGrace: 24, firstAmbulance: 105,
  serviceCooldown: [55, 100] as const, ambulanceCooldown: [150, 240] as const,
  retry: 12, repairSeconds: 24, restartClearance: 2.4,
  pickupSeconds: 1.2, loadSeconds: 1.35, compactSeconds: 1.8,
  siteMemory: 540, lifetime: 300, arrivalTimeout: 100, maximumScenes: 2,
});
export const CIVIC_MODELS = Object.freeze({
  sanitation: 'municipal-refuse', 'signal-repair': 'grid-service',
  'traffic-stop': 'vesper-patrol', ambulance: 'vesper-ambulance',
});
