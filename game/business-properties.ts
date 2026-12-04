import type { BusinessDefinition } from './business-types';
import type { Vec2 } from './core/types';

/** Reserved business lots are separate from the established landmark indices. */
export type BusinessProperty = Omit<BusinessDefinition, 'missions' | 'repeatable'> & { block: Vec2 };

export const BUSINESS_PROPERTIES: readonly BusinessProperty[] = [
  {
    id: 'taxi', name: 'Cross Town Cabs', contact: 'Mina Cole',
    premise: 'Mina has regular customers, but the taxi yard is running out of cash. Buy the operation, keep its cabs on the road and win back dependable neighborhood work.',
    price: 2400, districtId: 'low-ward', block: { x: -200, z: -200 },
    desk: { x: -200, z: -175 }, bay: { x: -188, z: -181 }, heading: Math.PI,
    modelId: 'regent-cab', color: 0xe8bd45, incomePerPeriod: 90, incomeCap: 450,
  },
  {
    id: 'medical', name: 'Beacon Medical Dispatch', contact: 'Len Ortiz',
    premise: 'Len runs an independent ambulance company, separate from the hospital. Your investment saves its struggling dispatch yard and gives the crew a chance to renew their hospital transport agreement.',
    price: 3600, districtId: 'municipal-core', block: { x: -280, z: -440 },
    desk: { x: -280, z: -415 }, bay: { x: -268, z: -421 }, heading: Math.PI,
    modelId: 'vesper-ambulance', color: 0xe9e3d3, incomePerPeriod: 130, incomeCap: 650,
  },
  {
    id: 'recovery', name: 'Patchwork Roadside', contact: 'Jo Flint',
    premise: 'Jo has a garage and the skill to fix a stranded car, but needs capital and a driver. Buy the garage, work on customer vehicles and build dependable roadside cover for the city.',
    price: 3000, districtId: 'switchyard', block: { x: 440, z: -280 },
    desk: { x: 440, z: -255 }, bay: { x: 452, z: -261 }, heading: Math.PI,
    modelId: 'grid-service', color: 0xd79449, incomePerPeriod: 110, incomeCap: 550,
  },
  {
    id: 'courier', name: 'Harbor Parcel Co.', contact: 'Ada Finch',
    premise: 'Ada has a depot full of returned parcels and customers losing patience. Invest in the company, finish its delivery routes and earn back the commercial accounts that can keep it open.',
    price: 2000, districtId: 'breakwater', block: { x: 360, z: -120 },
    desk: { x: 360, z: -95 }, bay: { x: 372, z: -101 }, heading: Math.PI,
    modelId: 'parcel-express', color: 0x64b9a9, incomePerPeriod: 80, incomeCap: 400,
  },
];

/** Beacon contracts with this hospital; the player does not own the hospital. */
export const VESPER_HOSPITAL = {
  id: 'vesper-general', name: 'Vesper General Hospital',
  block: { x: -280, z: -520 }, position: { x: -280, z: -495 },
} as const;
