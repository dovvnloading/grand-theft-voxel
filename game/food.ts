/** Authored food values are game balance, not a nutritional simulation. */
export interface FoodItem {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly price: number;
  readonly heal: number;
  readonly calories: number;
  readonly fullness: number;
  readonly category: 'light' | 'meal' | 'treat' | 'drink';
}

export interface Restaurant {
  /** Restaurant identity follows the venue, including its real doorway and story access. */
  readonly id: string;
  readonly venueId: string;
  readonly name: string;
  readonly tagline: string;
  readonly specialty: string;
  readonly accent: string;
  readonly menu: readonly FoodItem[];
}

const dish = (id: string, name: string, description: string, price: number, heal: number,
  calories: number, fullness: number, category: FoodItem['category']): FoodItem =>
  Object.freeze({ id, name, description, price, heal, calories, fullness, category });

const kitchen = (venueId: string, name: string, tagline: string, specialty: string,
  accent: string, menu: FoodItem[]): Restaurant =>
  Object.freeze({ id: venueId, venueId, name, tagline, specialty, accent, menu: Object.freeze(menu) });

/** Every counter has an affordable lighter choice, a house meal and something indulgent.
 * Existing suppers, lunches, pastries and coffee retain their familiar prices and healing. */
export const RESTAURANTS: readonly Restaurant[] = Object.freeze([
  kitchen('mercer-diner', 'Mercer Diner', 'Coffee on. Kitchen open.', 'Harbor suppers & house pie', '#bc7960', [
    dish('chowder-cup', 'Harbor chowder', 'A small cup of fish, potato and leek broth. Bread on the side.', 6, 18, 230, 18, 'light'),
    dish('night-shift-supper', 'Night-shift supper', 'Roast chicken, buttered mash and market greens. Mae keeps a plate warm.', 9, 28, 680, 32, 'meal'),
    dish('double-shift-breakfast', 'Double-shift breakfast', 'Eggs, sausage, fried potatoes and thick toast. Served whenever your shift ends.', 16, 48, 1100, 48, 'meal'),
    dish('house-pie', 'Mae’s apple pie', 'A deep slice under a folded pastry lid, with a spoon of cream.', 5, 15, 420, 16, 'treat'),
    dish('house-coffee', 'Bottom-of-the-pot coffee', 'A fresh enamel cup. Strong enough to remember the harbor by.', 3, 8, 45, 6, 'drink'),
  ]),
  kitchen('quay-fish-market', 'Quay Fish Market', 'From the water to the counter.', 'Day-boat fish & market produce', '#87a79a', [
    dish('county-fruit', 'County fruit pot', 'Bellwether apple, pear and a squeeze of lemon, cut at the counter.', 4, 12, 130, 12, 'light'),
    dish('market-lunch', 'Fish-market lunch', 'Warm fish in a soft roll, slaw and a wedge of lemon. Wrapped for the weather.', 8, 25, 510, 28, 'meal'),
    dish('grilled-catch', 'Grilled catch & greens', 'The day’s landing with steamed greens, new potatoes and herbs.', 14, 42, 440, 35, 'light'),
    dish('quay-fry', 'The Quay fry', 'Crisp battered fish, a full tray of chips and house tartare.', 18, 54, 1120, 46, 'meal'),
    dish('lemon-tea', 'Hot lemon tea', 'A paper cup of black tea, lemon and a little honey.', 3, 8, 35, 6, 'drink'),
  ]),
  kitchen('canal-kitchen', 'Canal Kitchen', 'A good meal belongs to everybody.', 'Market vegetables & oven suppers', '#aa9563', [
    dish('lentil-cup', 'Canal lentil soup', 'Red lentils, carrots and the last good tomatoes from the market.', 5, 16, 210, 18, 'light'),
    dish('market-rice', 'Market rice bowl', 'Roasted vegetables, beans and lemon rice. Finished with fresh parsley.', 9, 30, 430, 30, 'meal'),
    dish('loaded-potato', 'The oven potato', 'A large baked potato with cheese, beans, onions and a generous spoon of butter.', 13, 42, 800, 40, 'meal'),
    dish('apple-crumble', 'Warm apple crumble', 'County apples under an oat crust, with custard from the yellow jug.', 5, 15, 440, 16, 'treat'),
    dish('mint-tea', 'Garden mint tea', 'Mint from the window boxes, steeped in a thick green cup.', 3, 8, 20, 6, 'drink'),
  ]),
  kitchen('lantern-noodle-bar', 'Lantern Noodle Bar', 'Follow the steam. Stay for supper.', 'Broth bowls & late-night favorites', '#c18d74', [
    dish('tofu-broth', 'Ginger tofu broth', 'Clear ginger broth, greens and soft tofu. A small bowl with a little heat.', 6, 18, 240, 22, 'light'),
    dish('house-noodles', 'Lantern chicken noodles', 'Hand-cut noodles, chicken and greens in the stock that has been simmering all day.', 10, 32, 590, 32, 'meal'),
    dish('crispy-night-box', 'After-hours crispy box', 'Crispy chicken, fried rice, spring rolls and the red-lid sauce.', 16, 50, 1120, 46, 'meal'),
    dish('sesame-bun', 'Sweet sesame bun', 'A warm golden bun with sesame and a soft sweet filling.', 4, 12, 330, 14, 'treat'),
    dish('jasmine-tea', 'Jasmine tea', 'A small porcelain cup, filled from the pot beside the pass.', 3, 8, 10, 6, 'drink'),
  ]),
  kitchen('grand-palace', 'The Palace Interval', 'A little something before the second act.', 'Foyer snacks & warm cups', '#bb8e92', [
    dish('tomato-cup', 'Tomato soup cup', 'Roasted tomato soup with basil. The ushers’ favorite between shows.', 5, 16, 160, 16, 'light'),
    dish('interval-pastry', 'Interval pastry', 'Warm cheese pastry in a paper sleeve, folded at the old brass counter.', 6, 18, 460, 16, 'treat'),
    dish('stage-door-roll', 'Stage-door chicken roll', 'Roast chicken, crisp lettuce and mustard in a fresh bread roll.', 12, 36, 560, 30, 'meal'),
    dish('encore-box', 'The encore box', 'A pastry, caramel slice and buttered popcorn. Enough for the long show.', 14, 40, 950, 34, 'treat'),
    dish('cocoa', 'House cocoa', 'Hot cocoa with milk, served in the theater’s burgundy cup.', 4, 10, 240, 10, 'drink'),
  ]),
  kitchen('freight-exchange', 'The Dispatch Canteen', 'Good food between arrivals.', 'Working lunches & thermos coffee', '#b49d6a', [
    dish('bean-broth', 'White bean broth', 'Beans, carrots and cabbage in a peppery stock. A short break in a bowl.', 5, 16, 230, 18, 'light'),
    dish('crew-lunch', 'Crew lunch', 'Chicken stew, rice and pickled vegetables on a steel tray.', 9, 28, 620, 32, 'meal'),
    dish('overtime-plate', 'The overtime plate', 'Sausages, beans, fried eggs and chips. Made for the shift that keeps going.', 15, 46, 1050, 46, 'meal'),
    dish('oat-square', 'Baker’s oat square', 'Oats, brown sugar and dried fruit, wrapped in a piece of greaseproof paper.', 4, 12, 290, 14, 'treat'),
    dish('dispatch-coffee', 'Dispatch coffee', 'The thermos says LAST PERSON REFILLS IT. Today, somebody did.', 2, 6, 35, 6, 'drink'),
  ]),
  kitchen('union-taproom', 'Union Taproom Kitchen', 'One narrow room. A proper supper.', 'Slow-cooked plates & storm recipes', '#baa173', [
    dish('barley-broth', 'Barley & mushroom broth', 'Barley, mushrooms and root vegetables in Sol’s old enamel pot.', 6, 18, 240, 22, 'light'),
    dish('union-board', 'The union board', 'Bread, sharp cheese, apple, pickles and a pot of chutney.', 10, 32, 600, 30, 'meal'),
    dish('dockworkers-pie', 'Dockworker’s pie', 'Slow-cooked beef under a butter crust, with mash and onion gravy.', 17, 52, 1140, 46, 'meal'),
    dish('bread-pudding', 'Bread & butter pudding', 'Warm bread pudding with raisins, served with the last of the custard.', 5, 15, 440, 18, 'treat'),
    dish('storm-ginger', 'Storm ginger beer', 'Hot ginger, citrus and spice. Sol’s storm recipe, without alcohol.', 4, 10, 180, 10, 'drink'),
  ]),
]);

export function restaurantByVenue(venueId?: string | null): Restaurant | undefined {
  return RESTAURANTS.find(restaurant => restaurant.venueId === venueId);
}

export function foodById(venueId: string, foodId: string): FoodItem | undefined {
  return restaurantByVenue(venueId)?.menu.find(item => item.id === foodId);
}
