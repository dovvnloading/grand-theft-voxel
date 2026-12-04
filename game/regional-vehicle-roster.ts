import type { VehicleDefinition } from './vehicle-types';

/** Authored late-1990s local fleets. Region weights are deliberately separate from
 * the original city's ambient pool: discovering a new district adds its cars
 * without changing the opening fleet or consuming its seeded selection rolls. */
export const REGIONAL_VEHICLE_ROSTER: VehicleDefinition[] = [
  {
    id: 'ironwood-millrunner', name: 'Ironwood Millrunner', kind: 'van', category: 'commercial',
    spec: { name: 'Ironwood Millrunner', color: 0x85694c, width: 2.45, length: 7.2,
      acceleration: 7.4, topSpeed: 23, reverseSpeed: 5.5, grip: 8.2, turnRate: 1.22, brakeForce: 22, mass: 4.2 },
    visual: { body: 'flatbed', height: 2.7, accent: 0xc4a263, livery: 'utility', variant: 2,
      roof: 'beacon', axles: 3, lightbar: 'amber' },
    seats: 2, damageResistance: 1.65,
    availability: { trafficWeight: 0, parkedWeight: 0, districts: {}, missions: [],
      events: ['regional-traffic'], regional: { switchyard: { traffic: 1.5, parked: .8 } } },
  },
  {
    id: 'meridian-avenue', name: 'Meridian Avenue', kind: 'sedan', category: 'estate',
    spec: { name: 'Meridian Avenue', color: 0x526b78, width: 2.05, length: 4.95,
      acceleration: 15.1, topSpeed: 37, reverseSpeed: 8.5, grip: 9.6, turnRate: 1.98, brakeForce: 28, mass: 1.63 },
    visual: { body: 'wagon', height: 1.84, accent: 0xc1c8c7, livery: 'none', variant: 1,
      roof: 'rack', axles: 2, lightbar: 'none' },
    seats: 5, damageResistance: 1.12,
    availability: { trafficWeight: 0, parkedWeight: 0, districts: {}, missions: [],
      events: ['regional-traffic'], regional: { 'municipal-core': { traffic: 1.2, parked: 1.1 } } },
  },
  {
    id: 'sterling-regency', name: 'Sterling Regency', kind: 'sedan', category: 'sedan',
    spec: { name: 'Sterling Regency', color: 0x253747, width: 2.18, length: 5.3,
      acceleration: 16.2, topSpeed: 41, reverseSpeed: 8.5, grip: 8.9, turnRate: 1.85, brakeForce: 28, mass: 1.95 },
    visual: { body: 'sedan', height: 1.8, accent: 0xc7b994, livery: 'none', variant: 5,
      roof: 'plain', axles: 2, lightbar: 'none' },
    seats: 4, damageResistance: 1.2,
    availability: { trafficWeight: 0, parkedWeight: 0, districts: {}, missions: [],
      events: ['regional-traffic'], regional: { 'crown-hill': { traffic: .85, parked: .95 } } },
  },
  {
    id: 'kestrel-gts', name: 'Kestrel GTS', kind: 'coupe', category: 'sports',
    spec: { name: 'Kestrel GTS', color: 0x526e5d, width: 2.02, length: 4.6,
      acceleration: 22.4, topSpeed: 49, reverseSpeed: 10, grip: 9.5, turnRate: 2.17, brakeForce: 32, mass: 1.22 },
    visual: { body: 'coupe', height: 1.38, accent: 0xc8c6b8, livery: 'none', variant: 4,
      roof: 'plain', axles: 2, lightbar: 'none' },
    seats: 2, damageResistance: .98,
    availability: { trafficWeight: 0, parkedWeight: 0, districts: {}, missions: [],
      events: ['regional-traffic'], regional: { 'crown-hill': { traffic: .3, parked: .22 } } },
  },
  {
    id: 'radian-turbo', name: 'Radian Turbo', kind: 'coupe', category: 'sports',
    spec: { name: 'Radian Turbo', color: 0x69517f, width: 1.98, length: 4.4,
      acceleration: 23.2, topSpeed: 47, reverseSpeed: 9.5, grip: 8.5, turnRate: 2.29, brakeForce: 30, mass: 1.12 },
    visual: { body: 'coupe', height: 1.42, accent: 0xbca66c, livery: 'none', variant: 2,
      roof: 'plain', axles: 2, lightbar: 'none' },
    seats: 2, damageResistance: .94,
    availability: { trafficWeight: 0, parkedWeight: 0, districts: {}, missions: [],
      events: ['regional-traffic'], regional: { blackglass: { traffic: .7, parked: .45 } } },
  },
  {
    id: 'mariner-club', name: 'Mariner Club', kind: 'coupe', category: 'sports',
    spec: { name: 'Mariner Club', color: 0xc39b57, width: 1.96, length: 4.25,
      acceleration: 20.8, topSpeed: 44, reverseSpeed: 9, grip: 10.1, turnRate: 2.4, brakeForce: 30, mass: 1.04 },
    visual: { body: 'convertible', height: 1.46, accent: 0x8e4636, livery: 'none', variant: 2,
      roof: 'plain', axles: 2, lightbar: 'none' },
    seats: 2, damageResistance: .9,
    availability: { trafficWeight: 0, parkedWeight: 0, districts: {}, missions: [],
      events: ['regional-traffic'], regional: { blackglass: { traffic: .45, parked: .55 } } },
  },
  {
    id: 'bramble-farmstead', name: 'Bramble Farmstead', kind: 'van', category: 'pickup',
    spec: { name: 'Bramble Farmstead', color: 0x7d8054, width: 2.25, length: 5.6,
      acceleration: 11.9, topSpeed: 29, reverseSpeed: 7, grip: 9.3, turnRate: 1.76, brakeForce: 25, mass: 2.25 },
    visual: { body: 'pickup', height: 2.08, accent: 0xc2b18d, livery: 'none', variant: 2,
      roof: 'plain', axles: 2, lightbar: 'none' },
    seats: 2, damageResistance: 1.4,
    availability: { trafficWeight: 0, parkedWeight: 0, districts: {}, missions: [],
      events: ['regional-traffic'], regional: {
        'bellwether-farms': { traffic: 1.7, parked: 1.3 }, 'bellwether-roads': { traffic: 1.2, parked: .5 },
      } },
  },
];
