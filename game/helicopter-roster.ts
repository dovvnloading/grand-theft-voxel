import type { VehicleDefinition } from './vehicle-types';

/** Aircraft never enter a street traffic, recovery-contract or emergency-car pool. */
function kestrel(police: boolean): VehicleDefinition {
  const name = police ? 'Kestrel · Vesper Air Support' : 'Kestrel Utility';
  const color = police ? 0x283c4c : 0xe7e0ca;
  return {
    id: police ? 'kestrel-police' : 'kestrel-civilian', name, kind: 'van',
    category: police ? 'police' : 'utility', seats: 4, damageResistance: police ? 1.65 : 1.35,
    spec: { name, color, width: 2.9, length: 10, acceleration: 12, topSpeed: police ? 43 : 47,
      reverseSpeed: 17, grip: 3, turnRate: 1.1, brakeForce: 10, mass: 2.3 },
    visual: { body: 'helicopter', height: 3.3, accent: police ? 0xd5e5e2 : 0xd78c40,
      livery: police ? 'police' : 'none', variant: police ? 1 : 0,
      roof: 'plain', axles: 2, lightbar: police ? 'red-blue' : 'none' },
    availability: { trafficWeight: 0, parkedWeight: 0, districts: {}, missions: [],
      events: [police ? 'air-support' : 'helipad'] },
  };
}

export const HELICOPTER_ROSTER: readonly VehicleDefinition[] = [kestrel(false), kestrel(true)];
