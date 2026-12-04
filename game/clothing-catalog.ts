/** Authored complete looks. Fitting room and street share the same garment construction. */
export type ClothingSilhouette = 'original' | 'chore' | 'denim' | 'fisherman' | 'utility' | 'shearling' | 'waxed'
  | 'track' | 'varsity' | 'hoodie' | 'biker' | 'colorblock' | 'flight'
  | 'tailored' | 'trench' | 'turtleneck' | 'double-breasted' | 'evening' | 'overcoat';
export interface ClothingOutfit {
  readonly id: string;
  readonly name: string;
  readonly storeId: string | null;
  readonly price: number;
  readonly description: string;
  readonly fabric: string;
  readonly cut: string;
  readonly colorway: string;
  readonly silhouette: ClothingSilhouette;
  readonly colors: Readonly<{ top: number; trousers: number; shoes: number; trim: number }>;
}
export interface WardrobeState {
  /** Purchases are shared; each lead keeps their own outfit. */
  owned: string[];
  equipped: { mara: string; kian: string };
  revision: number;
}
const look = (id: string, name: string, storeId: string | null, price: number, silhouette: ClothingSilhouette,
  description: string, fabric: string, cut: string, colorway: string,
  top: number, trousers: number, shoes: number, trim: number): ClothingOutfit => Object.freeze({
  id, name, storeId, price, silhouette, description, fabric, cut, colorway,
  colors: Object.freeze({ top, trousers, shoes, trim }),
});
export const CLOTHING_OUTFITS: readonly ClothingOutfit[] = Object.freeze([
  look('original', 'Your original clothes', null, 0, 'original',
    'The clothes you came to Vesper Bay in. Familiar fit, familiar pockets. Always yours to change back into.',
    'Your everyday kit', 'Original fit', 'Your signature colors', 0xbda16b, 0x273b40, 0x111a20, 0x61483c),
  look('shift-yardhand', 'Yardhand', 'second-shift', 45, 'chore',
    'A three-pocket chore coat over a cream undershirt. Straight work trousers and lug-soled boots; the cuffs are already turned for the job.',
    'Heavy cotton drill', 'Boxy coat · straight leg', 'Faded tobacco / coal', 0x9d774c, 0x393a36, 0x43352b, 0xd3c5a7),
  look('shift-double-denim', 'Double Shift', 'second-shift', 68, 'denim',
    'A cropped trucker jacket with pointed chest flaps and a stitched shoulder yoke. Worn indigo jeans break over tan work boots.',
    'Washed indigo denim', 'Trucker jacket · cuffed jean', 'Rail blue / saddle', 0x577c91, 0x3f586b, 0x795538, 0xb5b3a2),
  look('shift-tidewatch', 'Tidewatch', 'second-shift', 85, 'fisherman',
    'A broad roll-neck, ribbed shoulders and a wool watch cap. The harbor uniform for the hour before the first boat comes in.',
    'Rib-knit fisherman wool', 'Roll-neck · watch cap', 'Oatmeal / storm green', 0xb7ab8d, 0x354c48, 0x3b3830, 0x81785d),
  look('shift-rail-yard', 'Rail Yard', 'second-shift', 115, 'utility',
    'A sleeveless field vest with oversized bellows pockets over a rust work shirt. Reinforced cargo trousers keep the useful things within reach.',
    'Canvas over cotton twill', 'Utility vest · cargo leg', 'Olive / oxide', 0x6d7356, 0x4d5144, 0x40382f, 0xb17b55),
  look('shift-cold-front', 'Cold Front', 'second-shift', 145, 'shearling',
    'A thick shearling collar, exposed fleece cuffs and a short suede jacket. Dark denim and substantial boots finish a winter dockside staple.',
    'Suede with shearling lining', 'Short jacket · heavy cuff', 'Chestnut / raw denim', 0x885c43, 0x354858, 0x51392c, 0xd5c6a2),
  look('shift-breakwater', 'Breakwater', 'second-shift', 180, 'waxed',
    'A weathered field coat with a corduroy collar, storm flap and deep lower pockets. Built for a long walk home from the last shift.',
    'Waxed canvas / corduroy', 'Field coat · storm flap', 'Harbor green / earth', 0x526459, 0x5b5243, 0x352e28, 0x9a8059),
  look('static-fast-lane', 'Fast Lane', 'static', 160, 'track',
    'A zip-neck track top with contrasting shoulder stripes and matching side-striped trousers. Clean white trainers keep the whole line moving.',
    'Brushed nylon jersey', 'Track set · tapered leg', 'Petrol / chalk', 0x326a72, 0x263f46, 0xdad7c9, 0xe0d7ba),
  look('static-after-school', 'After School', 'static', 195, 'varsity',
    'A heavyweight letter jacket with cream sleeves, striped ribbing and a stitched chest letter. The class of nowhere in particular.',
    'Melton wool / leather sleeves', 'Varsity body · relaxed jean', 'Oxblood / cream', 0x773f49, 0x333b49, 0xddd5be, 0xd5c4a1),
  look('static-night-shift', 'Night Signal', 'static', 225, 'hoodie',
    'An oversized hood, long drawcords and a split kangaroo pocket over wide charcoal trousers. A bright chest bar catches the streetlight.',
    'Loopback heavyweight fleece', 'Dropped hood · wide leg', 'Washed violet / asphalt', 0x766581, 0x37353e, 0xc3bcb0, 0xc8b57c),
  look('static-last-call', 'Last Call', 'static', 285, 'biker',
    'An asymmetric leather jacket, broad folded lapels and a bright diagonal zip. Narrow black trousers and square-toed boots need no introduction.',
    'Grained black leather', 'Cross-zip · slim leg', 'Black cherry / nickel', 0x352e37, 0x252730, 0x26252b, 0xb4b4b0),
  look('static-airwaves', 'Airwaves', 'static', 340, 'colorblock',
    'A paneled half-zip windbreaker with a high collar and a broad cream chest band. Technical trousers and two-tone runners complete the broadcast.',
    'Color-block ripstop nylon', 'Half-zip shell · tapered cargo', 'Cobalt / coral / chalk', 0x42678d, 0x343f58, 0xd6d0bf, 0xd28b72),
  look('static-headliner', 'Headliner', 'static', 420, 'flight',
    'A cropped satin flight jacket with a sleeve pocket, padded collar and broad ribbed hem. Cream trousers and dark high-tops carry it past closing time.',
    'Satin nylon / quilted lining', 'Flight jacket · high-top', 'Bottle green / ivory', 0x3c6359, 0xc8c0a5, 0x303334, 0xc49768),
  look('vale-city-line', 'City Line', 'vale-row', 480, 'tailored',
    'A single-breasted suit with notched lapels, a white shirt and a narrow tie. An understated pocket square signs off a precise city silhouette.',
    'Worsted wool / cotton poplin', 'Two-button · pressed trouser', 'Slate / ivory', 0x505d68, 0x434e59, 0x282a2e, 0xddd7c4),
  look('vale-rain-check', 'Rain Check', 'vale-row', 620, 'trench',
    'A belted trench with shoulder epaulettes, a double storm front and turned cuffs. Dark trousers and polished shoes ground the long silhouette.',
    'Cotton gabardine', 'Belted trench · storm shield', 'Stone / midnight', 0xb2a68c, 0x343d4b, 0x3c302c, 0x746952),
  look('vale-gallery', 'Gallery Hours', 'vale-row', 720, 'turtleneck',
    'An open, softly structured blazer frames a dark roll-neck. Pale tailored trousers and clean loafers make an unhurried kind of entrance.',
    'Wool-cashmere / fine merino', 'Open blazer · roll-neck', 'Camel / ink / ecru', 0xa68d6c, 0xcec4ad, 0x4a3830, 0x3d3f49),
  look('vale-boardroom', 'Boardroom', 'vale-row', 860, 'double-breasted',
    'A six-button double-breasted jacket with peak lapels and a broad overlapping front. The shape has enough authority to speak for itself.',
    'Fine wool herringbone', 'Double-breasted · peak lapel', 'Deep navy / brass', 0x303f57, 0x2e394b, 0x26242a, 0xc7b485),
  look('vale-blue-hour', 'Blue Hour', 'vale-row', 1040, 'evening',
    'A dinner jacket with a satin shawl collar, black bow tie and a bright formal shirt. Satin trouser stripes meet polished evening shoes.',
    'Barathea wool / silk satin', 'Dinner jacket · bow tie', 'Aubergine / black satin', 0x51404f, 0x292832, 0x191d24, 0xe0d7c6),
  look('vale-highwater', 'Highwater', 'vale-row', 1200, 'overcoat',
    'A long overcoat with a broad raised collar, a draped scarf and a rear walking vent. An investment in the way you leave a room.',
    'Brushed cashmere / silk scarf', 'Long coat · draped scarf', 'Pearl / graphite / burgundy', 0xbab7ac, 0x444650, 0x29282c, 0x784955),
]);
export const clothingOutfit = (id?: string | null): ClothingOutfit | undefined => CLOTHING_OUTFITS.find(outfit => outfit.id === id);
export function freshWardrobe(): WardrobeState {
  return { owned: ['original'], equipped: { mara: 'original', kian: 'original' }, revision: 0 };
}
