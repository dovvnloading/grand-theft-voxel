// Written by scripts/master-incident-voices.py from the mastered files. Do not edit by hand.
import { INCIDENT_TAKES } from './world-incident-content';

/** Length in seconds of each mastered doc 53 bark in public/audio/incidents. */
export const INCIDENT_TAKE_SECONDS: Readonly<Record<string, number>> = {
  'driver-phone': 2.672,
  'driver-bumper': 3.022,
  'driver-insurance': 2.47,
  'driver-walk-away': 1.728,
  'driver-witness': 2.04,
  'other-nowhere': 1.84,
  'other-stopped': 2.096,
  'other-calmed-road': 4.784,
  'other-calmed-move': 4.136,
  'passenger-neck': 4.64,
  'passenger-fine': 4.256,
  'passenger-coming': 1.384,
  'passenger-thanks': 2.382,
  'stranded-come-on': 3.965,
  'stranded-engines': 2.736,
  'stranded-forty': 4.177,
  'stranded-died': 4.042,
  'stranded-please': 3.677,
  'stranded-lift': 3.4,
  'stranded-thanks': 3.24,
  'stranded-witness': 3.296,
  'shopkeeper-everything': 2.216,
  'shopkeeper-everyone-out': 3.976,
  'shopkeeper-call': 2.168,
  'shopkeeper-register': 5.341,
  'shopkeeper-get-back': 3.232,
  'shopkeeper-thanks': 2.032,
  'shopkeeper-witness': 1.365,
};

/** The recorded take of a bark, when the person saying it is the one it was recorded by. */
export function incidentTake(text: string, role?: string): { key: string; file: string; seconds: number } | undefined {
  const take = INCIDENT_TAKES.find(take => take.text === text && take.role === role);
  const seconds = take && INCIDENT_TAKE_SECONDS[take.key];
  return take && seconds ? { key: take.key, file: 'audio/incidents/' + take.key + '.ogg', seconds } : undefined;
}
