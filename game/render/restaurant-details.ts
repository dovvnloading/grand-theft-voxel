import { restaurantByVenue } from '../food';
import type { VenueDefinition, VenueProp } from '../venue-types';
import type { RoomBox, VenueBatch } from './venue-props';

const ceramic = 0xe3d6ba, ink = 0x30423b, steel = 0xa7b2a7, timber = 0x94734d;

/** A countertop is dressed in its own coordinates, including the taproom's rotated bar. */
function localBox(kit: VenueBatch, prop: VenueProp): RoomBox {
  const turn = prop.rotation ?? 0, c = Math.cos(turn), s = Math.sin(turn);
  return (x, y, z, w, h, d, color, yaw = 0, finish = 'matte', lean = 0) =>
    kit.box(prop.x + x * c + z * s, y + .065, prop.z - x * s + z * c,
      w, h, d, color, turn + yaw, finish, lean);
}

function bowl(b: RoomBox, x: number, y: number, z: number, noodles: boolean, shade = 0xa37e48): void {
  b(x, y + .035, z, .48, .07, .48, ceramic);
  b(x, y + .12, z, .60, .15, .60, ceramic);
  b(x, y + .20, z, .62, .035, .62, shade);
  for (const side of [-1, 1]) {
    b(x + side * .31, y + .21, z, .045, .055, .65, ceramic);
    b(x, y + .21, z + side * .31, .58, .055, .045, ceramic);
  }
  if (noodles) for (let index = 0; index < 5; index++) {
    b(x - .17 + index * .085, y + .232, z, .035, .025, .35, 0xd8bc7d, index % 2 ? -.12 : .12);
  }
  for (let index = 0; index < 4; index++) b(x - .17 + index * .11, y + .24,
    z + (index % 2 ? .12 : -.13), .10, .045, .075, index % 2 ? 0x8ea36c : 0xc49d63, index * .3);
  if (noodles) for (const side of [-1, 1]) b(x + .35 + side * .035, y + .26, z, .025, .028, .81, timber, -.18);
}

function plate(b: RoomBox, x: number, y: number, z: number, variant: 'fish' | 'pie' | 'greens' | 'supper'): void {
  b(x, y + .025, z, .88, .05, .62, ceramic);
  b(x, y + .052, z, .78, .018, .52, 0xc5bc9d);
  if (variant === 'pie') {
    b(x - .11, y + .12, z, .41, .14, .34, 0xa5763d, .15);
    b(x - .11, y + .20, z, .44, .035, .36, 0xc09a5d, .15);
    for (let n = 0; n < 3; n++) b(x - .25 + n * .12, y + .226, z, .035, .018, .30, 0xe0ba76, .15);
    b(x + .23, y + .11, z + .03, .20, .12, .21, ceramic);
  } else {
    b(x - .16, y + .11, z, .40, .10, .33, variant === 'fish' ? 0xd0b985 : 0xb08b51, .12);
    for (let index = 0; index < 4; index++) {
      b(x + .12 + (index % 2) * .14, y + .10, z - .13 + Math.floor(index / 2) * .22,
        .15, .08, .14, variant === 'supper' ? 0xd9c58c : [0x6f8956, 0x8ea46b][index % 2], index * .3);
    }
    if (variant === 'fish') b(x - .30, y + .17, z + .18, .14, .08, .12, 0xdfc16a, .5);
  }
}

function cup(b: RoomBox, x: number, y: number, z: number, color: number): void {
  b(x, y + .025, z, .32, .035, .30, ceramic);
  b(x, y + .15, z, .20, .23, .20, color);
  b(x, y + .27, z, .145, .015, .145, 0x514432);
  b(x + .14, y + .15, z, .07, .12, .09, color);
}

function servingCounter(v: VenueDefinition): VenueProp | undefined {
  const order = v.interactions.find(item => item.kind === 'food' || item.kind === 'coffee' && item.heal !== 0);
  if (!order) return;
  return v.props.filter(prop => prop.kind === 'counter')
    .sort((a, b) => Math.hypot(a.x - order.x, a.z - order.z) - Math.hypot(b.x - order.x, b.z - order.z))[0];
}

/** Replace generic office clutter at the actual food pass with supported, edible-looking stock. */
export function dressRestaurantCounter(kit: VenueBatch, prop: VenueProp, v: VenueDefinition): boolean {
  const restaurant = restaurantByVenue(v.id);
  if (!restaurant || prop !== servingCounter(v)) return false;
  const b = localBox(kit, prop), w = prop.w, d = prop.d, top = prop.h * .94 + .06;
  const turn = prop.rotation ?? 0, c = Math.cos(turn), s = Math.sin(turn);
  const sign = (text: string, sub: string, x: number, y: number, z: number, width: number, height: number, flat = false) =>
    kit.sign({ text, sub, x: prop.x + x * c + z * s, y: y + .065,
      z: prop.z - x * s + z * c, w: width, h: height, turn, flat, color: v.palette.trim });

  // A compact mechanical till, with keys, receipt and a customer-facing price window.
  b(w * .35, top + .12, -d * .05, .56, .24, .43, 0x5b675d, 0, 'metal');
  b(w * .35, top + .30, -d * .14, .48, .15, .12, ink);
  b(w * .35, top + .30, -d * .072, .35, .085, .018, 0xa7b28d, 0, 'light');
  for (let index = 0; index < 4; index++) b(w * .35 - .15 + index * .10, top + .25, d * .11, .06, .035, .06, ceramic);
  b(w * .35 + .12, top + .25, -d * .21, .15, .025, .22, ceramic);

  // Menu board and its two feet remain entirely on the reserved counter surface.
  const mx = -w * .32, mw = Math.min(1.7, w * .27), menuItem = restaurant.menu.find(item => item.category === 'light')!;
  for (const side of [-1, 1]) b(mx + side * mw * .31, top + .045, -.05, .11, .09, .38, timber);
  b(mx, top + .38, -.04, mw, .66, .065, timber);
  sign('KITCHEN OPEN', `${menuItem.name.toUpperCase()}  $${menuItem.price}`, mx, top + .38, .001, mw - .07, .56);

  // A steel pass tray connects the food to the kitchen rather than floating it in the aisle.
  b(0, top + .025, 0, Math.min(2.5, w * .46), .045, d * .72, steel, 0, 'metal');
  if (v.id === 'lantern-noodle-bar') {
    bowl(b, -.48, top + .05, 0, true, 0x99754c); bowl(b, .45, top + .05, 0, true, 0x8d824c);
    b(-w * .44, top + .18, -.08, .21, .35, .21, 0x7d5039);
    b(-w * .44, top + .38, -.08, .12, .06, .12, 0xb95f46);
  } else if (v.id === 'mercer-diner' || v.id === 'grand-palace') {
    plate(b, -.43, top + .05, 0, 'pie'); cup(b, .48, top + .05, 0, v.palette.accent);
  } else if (v.id === 'quay-fish-market') {
    plate(b, -.24, top + .05, 0, 'fish'); cup(b, .64, top + .05, 0, 0x6c8b7e);
  } else {
    bowl(b, -.50, top + .05, 0, false, v.id === 'canal-kitchen' ? 0xad7952 : 0x8a7d51);
    plate(b, .47, top + .05, 0, v.id === 'union-taproom' ? 'pie' : v.id === 'canal-kitchen' ? 'greens' : 'supper');
  }
  if (v.style === 'pub') {
    b(0, .19, d * .57, w * .94, .055, .055, steel, 0, 'metal');
    for (const x of [-w * .36, w * .36]) b(x, .19, d * .50, .05, .05, .17, steel, 0, 'metal');
  }
  return true;
}

export function dressRestaurantTable(kit: VenueBatch, prop: VenueProp, v: VenueDefinition): boolean {
  if (prop.kind !== 'table' || !restaurantByVenue(v.id) || v.id === 'freight-exchange' && prop.label !== 'CREW TABLE') return false;
  const b = localBox(kit, prop), top = prop.h * .91 + .07, spacing = Math.min(1.25, prop.w * .28);
  b(0, top + .012, 0, prop.w * .86, .025, prop.d * .56, 0xc5b58d);
  for (const side of prop.w < 2.2 ? [0] : [-1, 1]) {
    if (v.id === 'lantern-noodle-bar') bowl(b, side * spacing, top + .025, .12, true);
    else plate(b, side * spacing, top + .025, .12, v.id === 'grand-palace' ? 'pie' : 'supper');
    cup(b, side * spacing, top + .025, -prop.d / 2 + .17, v.palette.trim);
  }
  if (prop.w >= 2.2) {
    b(0, top + .07, prop.d * .26, .27, .13, .21, ceramic);
    for (const side of [-1, 1]) b(side * .09, top + .17, prop.d * .26,
      .075, .075, .075, side < 0 ? ceramic : 0x6a5844);
  }
  return true;
}

/** Kitchen-specific lighting and extraction are static batches, with no extra point lights. */
export function dressRestaurantRoom(kit: VenueBatch, v: VenueDefinition): void {
  if (!restaurantByVenue(v.id)) return;
  const b = kit.box;
  for (const stove of v.props.filter(prop => prop.kind === 'stove')) {
    const height = 2.55, width = Math.min(stove.w + .28, v.width - 1);
    b(stove.x, height, stove.z, width, .24, stove.d + .20, 0x77857c, 0, 'metal');
    b(stove.x, height - .14, stove.z + stove.d * .35, width * .85, .035, .13, 0xe0c891, 0, 'light');
    b(stove.x, 3.0, stove.z - stove.d * .26, width * .37, .66, .42, 0x78847c, 0, 'metal');
    for (let index = 0; index < 7; index++) b(stove.x - width * .36 + index * width * .12,
      height - .04, stove.z + stove.d * .51, width * .055, .12, .025, 0x465850);
  }
  if (v.id === 'lantern-noodle-bar') {
    b(0, 3.45, .4, v.width - .4, .12, .18, v.palette.trim);
    for (const x of [-5.4, 0, 5.4]) {
      b(x, 3.21, .4, .025, .43, .025, 0x49423a);
      b(x, 2.75, .4, .70, .62, .65, 0xbd7957);
      b(x, 2.75, .738, .60, .48, .015, 0xd8ab75, 0, 'light');
      for (const side of [-1, 1]) {
        b(x, 2.75 + side * .32, .4, .73, .065, .69, 0x6f4e3d);
        b(x + side * .25, 2.75, .745, .035, .60, .025, 0x7e4f3c);
      }
      b(x, 2.33, .4, .055, .17, .055, 0xb96049);
    }
  } else if (v.id === 'canal-kitchen') {
    // Herb pots occupy the otherwise empty top shelf, clear of the preparation trays.
    const shelf = v.props.find(prop => prop.kind === 'shelf')!;
    for (let index = 0; index < 3; index++) {
      const x = shelf.x + 1.1 + index * .46, z = shelf.z, y = shelf.h + .065;
      b(x, y + .11, z, .26, .22, .26, 0x9e7151);
      for (let leaf = 0; leaf < 3; leaf++) b(x - .1 + leaf * .1, y + .29 + leaf * .035, z, .20, .065, .14, 0x73905e, leaf * .7);
    }
  }
}
