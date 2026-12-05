import type { VenueDefinition, VenueProp, VenueResident } from '../venue-types';
import { venueCanStand } from '../core/venues';

export type EveningGesture = 'conversation' | 'supper' | 'audience' | 'cabinet' | 'reading' | 'folding' | 'records' | 'travel';
export interface EveningGuest extends VenueResident {
  evening?: { threshold: number; gesture: EveningGesture };
  routine?: EveningGesture;
}

const coats = [0x886d95, 0xb96b70, 0x697fa1, 0xc5c1bc, 0x8d595f, 0x545b75, 0xae887d, 0x777d95];
const rooms = new Set(['mercer-diner', 'saint-electric', 'blue-hour', 'palace-dancehall', 'union-taproom',
  'canal-kitchen', 'lantern-noodle-bar', 'grand-palace', 'blue-hour-arcade', 'freight-exchange',
  'harbor-hotel', 'south-ferry', 'sutter-washhouse', 'vesper-radio']);

/** Named regulars keep their identity and seat; their props describe why they are here. */
export function nightlifeResidentRoutine(venue: VenueDefinition, resident: VenueResident): EveningGesture | undefined {
  if (venue.id === 'harbor-hotel') return resident.name === 'Crossword regular' ? 'reading'
    : resident.name === 'Ferry passenger' ? 'travel' : undefined;
  if (venue.id === 'south-ferry' && resident.role === 'patron') return resident.name.includes('newspaper') ? 'reading' : 'travel';
  if (venue.id === 'sutter-washhouse') return resident.name === 'Folding neighbor' ? 'folding'
    : resident.pose === 'seated' ? 'reading' : undefined;
  if (venue.id === 'vesper-radio') return resident.name === 'Volunteer librarian' ? 'records'
    : resident.name === 'Waiting guest' ? 'reading' : undefined;
}

/** Fill the room's real spare seats and dance floor, leaving service points and aisles usable.
 * Generated once on entry; occupants are independent of the venue's named staff and regulars. */
export function eveningGuests(venue: VenueDefinition): EveningGuest[] {
  if (!rooms.has(venue.id)) return [];
  const guests: EveningGuest[] = [], occupied = [...venue.residents];
  const roomLimit = venue.style === 'theater' ? 22 : ['club', 'disco'].includes(venue.style) ? 16 : 10;
  const inside = (prop: VenueProp, x: number, z: number, radius: number) => {
    const turn = prop.rotation ?? 0, dx = x - prop.x, dz = z - prop.z;
    return Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)) < prop.w / 2 + radius
      && Math.abs(dx * Math.sin(turn) + dz * Math.cos(turn)) < prop.d / 2 + radius;
  };
  const clear = (x: number, z: number, seat?: VenueProp) =>
    Math.abs(x) < venue.width / 2 - .48 && Math.abs(z) < venue.depth / 2 - .48
    && Math.hypot(x - venue.entry.x, z - venue.entry.z) > 2.3
    && !occupied.some(person => Math.hypot(person.x - x, person.z - z) < 1.12)
    && !venue.interactions.some(action => Math.hypot(action.x - x, action.z - z) < 1.25)
    && (seat ? !venue.props.some(prop => prop !== seat && prop.solid !== false && inside(prop, x, z, .32))
      : venueCanStand(venue, { x, z }, .48));
  const add = (x: number, z: number, heading: number, role: VenueResident['role'], seat?: VenueProp,
    gesture: NonNullable<EveningGuest['evening']>['gesture'] = 'conversation') => {
    if (guests.length >= roomLimit || !clear(x, z, seat)) return;
    const index = guests.length;
    const guest: EveningGuest = {
      name: `Evening guest ${index + 1}`, role, x, z, heading, color: coats[index % coats.length],
      pose: seat ? 'seated' : 'standing', nightOnly: true,
      evening: { threshold: .1 + ((index * 7 + 3) % 17) / 17 * .72, gesture },
    };
    guests.push(guest); occupied.push(guest);
  };

  // A staggered floor makes separate groups, without putting a body on Mara's dance/listen spot.
  if (venue.style === 'club' || venue.style === 'disco') {
    const floor = venue.props.find(prop => prop.kind === 'rug');
    if (floor) for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      const x = floor.x - floor.w * .34 + col * floor.w * .22 + (row % 2) * .22;
      const z = floor.z - floor.d * .31 + row * floor.d * .21;
      add(x, z, Math.sin(row * 3 + col * 1.7) * 2.5, 'dancer');
    }
  }

  // Seats retain their actual rotation and bench spacing; nobody floats in a fabricated chair.
  const seating = venue.props.filter(prop => ['chair', 'bench', 'sofa', 'booth'].includes(prop.kind));
  // Alternate across the auditorium so the first arrivals are not one packed block of seats.
  if (venue.style === 'theater') seating.sort((a, b) =>
    Math.sin(a.x * 7.3 + a.z * 4.1) - Math.sin(b.x * 7.3 + b.z * 4.1));
  for (const seat of seating) {
    // The small bench behind the theater's backline belongs to its performers.
    if (venue.props.some(prop => prop.kind === 'stage' && inside(prop, seat.x, seat.z, 0))) continue;
    const turn = seat.rotation ?? 0, heading = Math.PI - turn;
    const count = seat.kind === 'chair' ? 1 : Math.min(3, Math.max(1, Math.floor((seat.w - .5) / 1.45)));
    for (let index = 0; index < count; index++) {
      const along = (index - (count - 1) / 2) * 1.4;
      const back = seat.kind === 'booth' ? -seat.d * .24 : 0;
      const x = seat.x + along * Math.cos(turn) + back * Math.sin(turn);
      const z = seat.z - along * Math.sin(turn) + back * Math.cos(turn);
      add(x, z, heading, 'patron', seat, venue.style === 'theater' && z < 3 || venue.style === 'radio' && seat.kind === 'chair' ? 'audience'
        : venue.style === 'ferry' ? index % 2 ? 'reading' : 'travel'
          : venue.style === 'laundrette' ? 'reading'
            : ['diner', 'bakery', 'pub', 'freight', 'hotel'].includes(venue.style) ? 'supper' : 'conversation');
    }
  }

  if (venue.style === 'laundrette') {
    for (const table of venue.props.filter(prop => prop.kind === 'table')) {
      const turn = table.rotation ?? 0, front = table.d / 2 + .72;
      add(table.x + Math.sin(turn) * front, table.z + Math.cos(turn) * front, -turn, 'patron', undefined, 'folding');
    }
  }
  if (venue.style === 'arcade' || venue.style === 'radio') {
    for (const cabinet of venue.props.filter(prop => prop.kind === 'arcade')) {
      const turn = cabinet.rotation ?? 0, front = cabinet.d / 2 + .72;
      add(cabinet.x + Math.sin(turn) * front, cabinet.z + Math.cos(turn) * front, -turn, 'patron', undefined, 'cabinet');
    }
    for (const rack of venue.props.filter(prop => prop.kind === 'record-bin')) {
      const turn = rack.rotation ?? 0, along = rack.w * .28, front = rack.d / 2 + .8;
      add(rack.x + along * Math.cos(turn) + front * Math.sin(turn),
        rack.z - along * Math.sin(turn) + front * Math.cos(turn), -turn, 'patron', undefined, 'records');
    }
  }
  return guests;
}
