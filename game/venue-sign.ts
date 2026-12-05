import { sign, type Sign } from './ui-art';
import { restaurantByVenue } from './food';
import { lotteryRetailer } from './lottery-retailers';
import { POOL_VENUE_ID } from './pool-types';
import type { VenueDefinition } from './venue-types';

export const venueSign = sign('door', 'venue-symbol');

/** The counter, directory and street maps identify a venue with the same stamp. */
export function venueEmblem(venue: VenueDefinition): Sign {
  if (venue.id === POOL_VENUE_ID) return 'eight-ball';
  if (restaurantByVenue(venue.id)) return 'dining';
  if (lotteryRetailer(venue.id)) return 'ticket';
  return ['club', 'disco', 'pub', 'cocktail'].includes(venue.style) ? 'vinyl' : 'door';
}
