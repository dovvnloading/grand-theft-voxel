import type { VehicleDefinition } from './vehicle-types';

/** Working machinery belongs to authored farm circuits, never to the city car lottery. */
export const FARM_VEHICLE_ROSTER: VehicleDefinition[] = [
  {
    id: 'fieldhand-rowcrop', name: 'Fieldhand Rowcrop', kind: 'van', category: 'utility',
    spec: { name: 'Fieldhand Rowcrop', color: 0x927148, width: 2.4, length: 4.7,
      acceleration: 5.8, topSpeed: 15, reverseSpeed: 3.8, grip: 10.8, turnRate: 1.55, brakeForce: 21, mass: 3.6 },
    visual: { body: 'tractor', height: 2.85, accent: 0xd4b55b, livery: 'utility', variant: 6,
      roof: 'beacon', axles: 2, lightbar: 'amber' },
    seats: 1, damageResistance: 1.85,
    availability: { trafficWeight: 0, parkedWeight: 0, districts: {},
      regional: { 'bellwether-farms': { traffic: 1.5, parked: 1.2 } },
      missions: ['farm'], events: ['regional-traffic'] },
  },
  {
    id: 'fieldhand-orchard', name: 'Fieldhand Orchard', kind: 'van', category: 'utility',
    spec: { name: 'Fieldhand Orchard', color: 0x597762, width: 2.05, length: 4.2,
      acceleration: 6.3, topSpeed: 17, reverseSpeed: 4.2, grip: 11.1, turnRate: 1.8, brakeForce: 22, mass: 2.9 },
    visual: { body: 'tractor', height: 2.5, accent: 0xe0c797, livery: 'utility', variant: 7,
      roof: 'beacon', axles: 2, lightbar: 'amber' },
    seats: 1, damageResistance: 1.65,
    availability: { trafficWeight: 0, parkedWeight: 0, districts: {},
      regional: { 'bellwether-farms': { traffic: 1.1, parked: 1 } },
      missions: ['farm'], events: ['regional-traffic'] },
  },
  {
    id: 'threshing-king', name: 'Threshing King', kind: 'van', category: 'utility',
    spec: { name: 'Threshing King', color: 0xc5a34d, width: 4.8, length: 7.8,
      acceleration: 3.6, topSpeed: 12, reverseSpeed: 3, grip: 10.6, turnRate: .88, brakeForce: 18, mass: 8.4 },
    visual: { body: 'combine', height: 3.9, accent: 0x6b4134, livery: 'utility', variant: 0,
      roof: 'beacon', axles: 2, lightbar: 'amber' },
    seats: 1, damageResistance: 2.65,
    availability: { trafficWeight: 0, parkedWeight: 0, districts: {},
      regional: { 'bellwether-farms': { traffic: .3, parked: .35 } },
      missions: ['farm'], events: ['regional-traffic'] },
  },
];
