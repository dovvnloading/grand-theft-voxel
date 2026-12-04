import type { Vec2 } from './core/types';
import type { RareDefinition, RareId } from './rare-types';

/** Authored city incidents. The director, never this catalog, owns randomness. */
export const MARA_RARE_EVENTS: readonly RareDefinition[] = [
  { id: 'M01', owner: 'mara', region: 'city', title: 'After Hours', location: 'Sutter Court · barber frontage',
    at: { x: 40, z: -333 }, radius: 60, episodes: 1, accent: 0xe7bb70, contact: 'Sol · barber',
    cue: 'A barber is finishing a haircut with a torch between his teeth.',
    invitation: 'Your headlights work? I need two minutes. He needs his other side cut.',
    directions: 'Park facing the chair, leave the work lamps on, and let Sol finish.' },
  { id: 'M02', owner: 'mara', region: 'city', title: "Nobody's Backing Up", location: 'Union Garage · service court',
    at: { x: 200, z: -248 }, radius: 62, episodes: 1, accent: 0xd7ae69, contact: 'Mal and Enzo',
    cue: 'Two vans face each other. Both drivers insist they arrived first.',
    invitation: "You're the recovery woman. Tell him to move. Or take both sets of keys.",
    directions: 'Put the blue and rust vans into their marked bays. The little car can move too.' },
  { id: 'M03', owner: 'mara', region: 'city', title: 'Small Part', location: 'Grand Palace · filming court',
    at: { x: 279, z: -577 }, radius: 64, episodes: 3, accent: 0xc79ac3, contact: 'Bea · director',
    cue: 'A cardboard storefront collapses. Somebody shouts, “That was our last wall.”',
    invitation: 'Our driver quit. Can you reverse into the picture without killing the picture?',
    directions: 'Use the prop car. Reverse into frame, wait for the actor, then make the exit.' },
  { id: 'M04', owner: 'mara', region: 'city', title: 'Still Listening', location: 'Quinn Scrapworks · used-car frontage',
    at: { x: 520, z: -176 }, radius: 56, episodes: 1, accent: 0x91a8a2, contact: 'Dale · used cars',
    cue: 'One careful owner, says the card. Mara recognizes the damage underneath the paint.',
    invitation: 'Good car. Cosmetic wear. Have a look before somebody else does.',
    directions: 'Inspect the car you actually left behind. Decide whether to buy it as it stands.' },
  { id: 'M05', owner: 'mara', region: 'city', title: 'Three Feet of Road', location: 'Brine Ship Repair · loading apron',
    at: { x: 440, z: 68 }, radius: 66, episodes: 1, accent: 0xd49b77, contact: 'Jo · loading crew',
    cue: 'A load is braced above an injured worker. An ambulance cannot reach the apron.',
    invitation: "The load is stable. He needs the road clear. That van's keys are here.",
    directions: 'Move the blocking van aside, then keep the marked ambulance approach clear.' },
  { id: 'M06', owner: 'mara', region: 'city', title: 'The Sleeping Car', location: 'Civic Hall · quiet curb',
    at: { x: -200, z: -491 }, radius: 48, episodes: 1, accent: 0x9cb4b0, contact: 'Mo · street cleaner',
    cue: 'The same radio advert comes through a fogged window. The car has not moved.',
    invitation: 'I thought he was sleeping. You work with cars. Would you look?',
    directions: 'Look inside, find one name, and use the nearby telephone. There is no rescue clock.' },
  { id: 'M07', owner: 'mara', region: 'city', title: 'The Other End', location: 'Community Radio · payphone',
    at: { x: 44, z: -488 }, radius: 50, episodes: 3, accent: 0xc9b77e, contact: 'A wrong number',
    cue: 'A payphone rings. The caller begins complaining about a repair.',
    invitation: 'Hello? The car you gave me still rattles. Hello?',
    directions: 'Answer if you have a moment. Each call ends before the next appointment.' },
  { id: 'M08', owner: 'mara', region: 'city', title: 'Hold My Place', location: 'Lantern Court · night window',
    at: { x: 520, z: -650 }, radius: 48, episodes: 1, accent: 0xdaaf75, contact: 'Viv · waiting customer',
    cue: 'One supper left. A customer asks Mara to keep their place for a minute.',
    invitation: 'Just a minute. Keep this place, would you? I have been here all evening.',
    directions: 'Stay with the moving queue, or knowingly take a different deal.' },
  { id: 'M09', owner: 'mara', region: 'city', title: 'Honest Appraisal', location: 'Crown Title Office · appraisal court',
    at: { x: 40, z: -650 }, radius: 57, episodes: 1, accent: 0xd2c088, contact: 'Nolan · prospective buyer',
    cue: 'A buyer and seller argue over a supposedly rare car. They want an expert.',
    invitation: 'You recover these things. Tell me whether it is what he says it is.',
    directions: 'Inspect body, engine marking and rear stamping before giving your opinion.' },
  { id: 'M10', owner: 'mara', region: 'city', title: 'Release Fee', location: 'Municipal Core · transit service court',
    at: { x: 115, z: -413 }, radius: 54, episodes: 2, accent: 0xb7b69c, contact: 'A relief attendant',
    cue: 'An attendant hands Mara some keys. “Customer already paid. Just bring it out.”',
    invitation: 'You know recovery work. Pull this one clear while I deal with the window?',
    directions: 'Bring the paid-up customer their car. Any extra release fee would be a lie.' },
  { id: 'M11', owner: 'mara', region: 'city', title: 'Borrowed Time', location: 'South Ferry · old estate',
    at: { x: -360, z: 69 }, radius: 58, episodes: 3, accent: 0x92b58d, contact: 'Arthur · retiring owner',
    cue: 'An old estate is offered with its keys. “Somebody should use it.”',
    invitation: 'This one is mine, paid for. You can have it. Your own car stays yours.',
    directions: 'Inspect the offered estate. Accepting it and lending it later are separate decisions.' },
  { id: 'M12', owner: 'mara', region: 'city', title: 'A City That Fits in a Boot', location: 'Freight Exchange · model-maker',
    at: { x: 364, z: -329 }, radius: 55, episodes: 1, accent: 0xc7a77f, contact: 'Oren · model-maker',
    cue: 'A miniature city fills a ruined car boot. Something practical is missing.',
    invitation: 'You know the service entrances. Tell me what I left out of this block.',
    directions: 'Choose a frontage, observe how it works, then assemble its miniature here.' },
  { id: 'M13', owner: 'mara', region: 'city', title: 'Curbside Cuisine', location: 'Breakwater · fish-market frontage',
    at: { x: 105, z: 68 }, radius: 48, episodes: 1, accent: 0xcda674, contact: 'Paz · curbside cook',
    cue: 'Smoke rises from a car bonnet. There is a menu, an apron and a sizzling sound.',
    invitation: 'Engine is out. Grill is in. Dinner is six dollars. Mind the queue.',
    directions: 'Help with the queue barrier, buy supper, or make good if you spoil the grill.' },
];

export const maraRareDefinition = (id: string): RareDefinition | undefined => MARA_RARE_EVENTS.find(event => event.id === id);

/** The director can use the view's offer target to discover the next physical visit. */
export function maraRareAnchor(id: RareId, episode = 0, near?: Vec2, completed = false): Vec2 {
  if (id === 'M07' && episode >= 2) {
    const harbor = { x: -349, z: 70 }, garden = { x: -350, z: -574 };
    return near && Math.hypot(near.x - garden.x, near.z - garden.z) < Math.hypot(near.x - harbor.x, near.z - harbor.z) ? garden : harbor;
  }
  const visit = completed ? Math.max(0, episode - 1) : episode;
  if (id === 'M11' && visit === 1) return { x: -200, z: -250 };
  if (id === 'M11' && visit >= 2) return { x: 210, z: -248 };
  if (id === 'M12' && episode > 0) return { x: -40, z: -180 };
  return { ...(maraRareDefinition(id)?.at ?? { x: 0, z: 0 }) };
}
