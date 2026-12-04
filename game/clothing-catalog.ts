/** Authored complete looks. Fitting room and street share the same garment construction. */
export type ClothingSilhouette = 'original' | 'chore' | 'denim' | 'fisherman' | 'utility' | 'shearling' | 'waxed'
  | 'track' | 'varsity' | 'hoodie' | 'biker' | 'colorblock' | 'flight'
  | 'tailored' | 'trench' | 'turtleneck' | 'double-breasted' | 'evening' | 'overcoat'
  | 'pinafore' | 'wrap-skirt' | 'cardigan-dress' | 'overshirt' | 'coverall' | 'pea-coat'
  | 'cropped-track' | 'club-skirt' | 'slip-dress' | 'rugby' | 'coach' | 'bowling'
  | 'wrap-dress' | 'skirt-suit' | 'satin-dress' | 'knit-polo' | 'waistcoat' | 'car-coat';
/** A styling recommendation, never a restriction on who can wear a look. */
export type ClothingEdit = 'shared' | 'mara' | 'kian';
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
  readonly edit: ClothingEdit;
  readonly details: readonly string[];
  readonly colors: Readonly<{ top: number; trousers: number; shoes: number; trim: number }>;
}
export interface WardrobeState {
  /** Purchases are shared; each lead keeps their own outfit. */
  owned: string[];
  equipped: { mara: string; kian: string };
  revision: number;
}
const construction: Partial<Record<ClothingSilhouette, readonly string[]>> = {
  original: ['Signature workwear', 'Familiar pockets', 'Always in your wardrobe'],
  chore: ['Three patch pockets', 'Turned work cuffs', 'Lug-soled boots'],
  denim: ['Pointed chest flaps', 'Stitched shoulder yoke', 'Cuffed indigo jeans'],
  fisherman: ['Raised roll-neck', 'Ribbed front panel', 'Wool watch cap'],
  utility: ['Bellows vest pockets', 'Side cargo pockets', 'Canvas binding'],
  shearling: ['Broad fleece collar', 'Exposed fleece cuffs', 'Suede welt pockets'],
  waxed: ['Corduroy collar', 'Rear storm shield', 'Deep flap pockets'],
  track: ['Twin sleeve stripes', 'Zip-through stand collar', 'Striped track trousers'],
  varsity: ['Embroidered S', 'Contrast leather sleeves', 'Striped ribbed hem'],
  hoodie: ['Dropped two-piece hood', 'Tipped drawcords', 'Split kangaroo pocket'],
  biker: ['Diagonal metal zip', 'Snap-down lapels', 'Belted leather hem'],
  colorblock: ['Contrast chest panels', 'High half-zip collar', 'Two-tone running shoes'],
  flight: ['Zipped sleeve pocket', 'Padded knit collar', 'Ribbed satin hem'],
  tailored: ['Notched lapels', 'Narrow silk tie', 'Folded pocket square'],
  trench: ['Buckled waist belt', 'Double storm front', 'Shoulder epaulettes'],
  turtleneck: ['Fine roll-neck inset', 'Open soft lapels', 'Pale pressed trousers'],
  'double-breasted': ['Six-button front', 'Broad peak lapels', 'Brass pocket accent'],
  evening: ['Satin shawl collar', 'Black bow tie', 'Satin trouser stripes'],
  overcoat: ['Raised cashmere collar', 'Fringed silk scarf', 'Walking vent'],
};

const look = (id: string, name: string, storeId: string | null, price: number, silhouette: ClothingSilhouette,
  description: string, fabric: string, cut: string, colorway: string,
  top: number, trousers: number, shoes: number, trim: number, edit: ClothingEdit = 'shared',
  details: readonly string[] = construction[silhouette] ?? []): ClothingOutfit => Object.freeze({
  id, name, storeId, price, silhouette, description, fabric, cut, colorway, edit, details: Object.freeze([...details]),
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
  // Mara's edit: workday layers, after-hours separates and considered eveningwear.
  look('shift-canal-day', 'Canal Day', 'second-shift', 95, 'pinafore',
    'A rust corduroy pinafore over an oatmeal knit. Brass bib fasteners, a deep front pocket and a paneled skirt make room for an ordinary day with an unexpected ending.',
    'Wide-wale corduroy / cotton knit', 'Square bib · A-line skirt', 'Brick / oatmeal / coal', 0x94604e, 0x303136, 0x4f3830, 0xd3c3a6, 'mara',
    ['Brass bib fasteners', 'Paneled corduroy skirt', 'Lace-up work boots']),
  look('shift-pocket-change', 'Pocket Change', 'second-shift', 125, 'wrap-skirt',
    'A rolled-sleeve chambray shirt above a buckled olive wrap skirt. Generous utility pockets and dark tights bring a practical edge to the softer line.',
    'Chambray / brushed cotton twill', 'Tucked shirt · utility wrap', 'River blue / lichen', 0x6b8794, 0x6d745a, 0x4b3930, 0xc3b79c, 'mara',
    ['Rolled chambray sleeves', 'Offset buckle closure', 'Overlapping skirt panels']),
  look('shift-sunday-repair', 'Sunday Repair', 'second-shift', 155, 'cardigan-dress',
    'A moss cardigan over a small-button claret dress. Ribbed edges, deep knit pockets and a gently pleated hem; for a day that was supposed to be yours.',
    'Brushed wool / cotton crepe', 'Open cardigan · pleated dress', 'Moss / dried claret', 0x657362, 0x80575b, 0x44342e, 0xc4b797, 'mara',
    ['Patch-pocket cardigan', 'Button-front dress inset', 'Soft pleated hem']),
  // Kian's edit: useful layers with the construction left visible.
  look('shift-union-check', 'Union Check', 'second-shift', 75, 'overshirt',
    'A wine-and-tan checked overshirt, worn open at the throat over a washed tee. Reinforced elbows and cuffed jeans carry the look from the yard to the last bus.',
    'Brushed cotton flannel / denim', 'Work overshirt · cuffed jean', 'Wine check / faded indigo', 0x6d4148, 0x455c6c, 0x6c4b35, 0xb0936b, 'kian',
    ['Woven check panels', 'Reinforced elbows', 'Turned denim cuffs']),
  look('shift-shop-floor', 'Shop Floor', 'second-shift', 135, 'coverall',
    'A petrol-blue mechanic coverall with a half-open front, stitched name tape and a narrow tool loop. Turned sleeves and heavy boots look better with a little honest wear.',
    'Cotton drill / canvas reinforcements', 'One-piece coverall · rolled sleeve', 'Petrol / chalk / oxide', 0x446c70, 0x446c70, 0x3f302a, 0xc9bea2, 'kian',
    ['Stitched chest name tape', 'Waist seam and tool loop', 'Reinforced knee panels']),
  look('shift-dock-no8', 'Dock No. 8', 'second-shift', 205, 'pea-coat',
    'A compact navy pea coat over a rust scarf. A broad collar, double anchor-button front and stout black boots hold their own against the harbor wind.',
    'Heavy melton wool / rib-knit scarf', 'Short double front · straight leg', 'Midnight navy / rust', 0x354653, 0x53554f, 0x2e3031, 0xb37654, 'kian',
    ['Broad storm collar', 'Six anchor buttons', 'Tucked rib-knit scarf']),
  look('static-shortwave', 'Shortwave', 'static', 205, 'cropped-track',
    'A short cobalt track jacket meets high-waisted wide trousers. Coral shoulder panels, a chalk zip and clean running shoes give the silhouette a fast, graphic line.',
    'Brushed tricot / nylon panels', 'Cropped zip top · wide track leg', 'Cobalt / coral / chalk', 0x4c6394, 0x303a55, 0xd9d2c3, 0xc78278, 'mara',
    ['Cropped contrast zip top', 'High-waisted wide leg', 'Twin side stripes']),
  look('static-velvet-rope', 'Velvet Rope', 'static', 265, 'club-skirt',
    'A plum cropped leather jacket above a checked charcoal skirt. Offset fastenings, dark tights and substantial buckle boots belong to the queue outside, and the floor inside.',
    'Soft leather / checked wool', 'Cropped biker · pleated skirt', 'Plum / smoke / nickel', 0x69465e, 0x43454d, 0x292b32, 0xc2afb2, 'mara',
    ['Short cross-zip jacket', 'Woven check skirt panels', 'Buckle ankle boots']),
  look('static-encore', 'Encore', 'static', 365, 'slip-dress',
    'A deep teal slip dress layered over a small cream tee. Narrow straps, a soft square neckline and a little metal at the waist catch the light without asking for it.',
    'Satin-backed crepe / cotton jersey', 'Layered slip · straight skirt', 'Teal / cream / gunmetal', 0x3b6a6b, 0x2f3037, 0x33323a, 0xd8ccae, 'mara',
    ['Narrow satin shoulder straps', 'Cream tee underlayer', 'Side-button skirt vent']),
  look('static-touchline', 'Touchline', 'static', 185, 'rugby',
    'A broad-striped rugby shirt with a sturdy cream collar and dark loose trousers. The old team is gone; the shirt still has a few good nights in it.',
    'Heavy cotton jersey', 'Rugby collar · relaxed leg', 'Forest / cream / burgundy', 0x405f55, 0x303b3c, 0xd7d0c1, 0xd6c9ac, 'kian',
    ['Broad woven chest stripe', 'Contrast rugby collar', 'Number-eight chest patch']),
  look('static-away-game', 'Away Game', 'static', 245, 'coach',
    'A brick nylon coach jacket with snap fastenings, a pointed collar and a drawcord hem. Black cargos and high-top trainers keep the proportions easy.',
    'Coated nylon / cotton twill', 'Coach jacket · cargo trouser', 'Brick / black / chalk', 0x9b5a4e, 0x32333a, 0xc9c4b6, 0xd7c8aa, 'kian',
    ['Snap-fastened nylon front', 'Drawcord hem ends', 'Lettered back panel']),
  look('static-night-service', 'Night Service', 'static', 315, 'bowling',
    'A black bowling shirt with twin warm-ivory front panels and a relaxed open collar. Straight trousers and two-tone shoes dress the man who knows which door is still open.',
    'Rayon twill / contrast piping', 'Camp collar · short sleeve', 'Ink / warm ivory', 0x383941, 0x4b4a4a, 0x292a2f, 0xd0bc98, 'kian',
    ['Twin contrast shirt panels', 'Open camp collar', 'Two-tone bowling shoes']),
  look('vale-last-light', 'Last Light', 'vale-row', 575, 'wrap-dress',
    'A plum crepe wrap dress with a soft diagonal neckline and a narrow tie at the waist. The skirt opens into a careful walking overlap above dark hosiery and low evening shoes.',
    'Wool crepe / silk binding', 'Wrap bodice · tied waist', 'Plum / champagne', 0x754b63, 0x302b33, 0x46313b, 0xd0b995, 'mara',
    ['Diagonal wrap neckline', 'Knotted silk waist tie', 'Overlapping walking hem']),
  look('vale-press-pass', 'Press Pass', 'vale-row', 825, 'skirt-suit',
    'An ivory fitted jacket with a small silk scarf and a graphite skirt. Quiet brass buttons, precise pocket welts and polished low heels make every detail feel deliberate.',
    'Fine wool crepe / silk scarf', 'Fitted jacket · straight skirt', 'Ivory / graphite / pale gold', 0xc9c0ad, 0x494953, 0x34313a, 0xb39a6f, 'mara',
    ['Shaped two-button jacket', 'Folded silk neck scarf', 'Vented pencil skirt']),
  look('vale-midnight-departure', 'Midnight Departure', 'vale-row', 1150, 'satin-dress',
    'A dark jade evening dress under a champagne stole. A clean sleeveless neckline, jeweled waist clasp and long paneled skirt carry their color quietly into the room.',
    'Silk satin / silk-wool stole', 'Sleeveless dress · long skirt', 'Dark jade / champagne', 0x3d625d, 0x2c3234, 0x2d3435, 0xcbb98f, 'mara',
    ['Folded champagne stole', 'Jeweled waist clasp', 'Long paneled satin skirt']),
  look('vale-off-record', 'Off Record', 'vale-row', 545, 'knit-polo',
    'A fine taupe knit polo, tucked into navy pleated trousers. A three-button throat, ribbed sleeve ends and polished loafers keep an informal appointment looking intentional.',
    'Fine merino / worsted wool', 'Knit polo · pleated trouser', 'Warm taupe / navy', 0xa7967c, 0x303e4d, 0x4b3830, 0xd3c1a0, 'kian',
    ['Three-button knit collar', 'Twin trouser pleats', 'Penny loafer saddles']),
  look('vale-private-view', 'Private View', 'vale-row', 930, 'waistcoat',
    'A five-button charcoal waistcoat over a clean ivory shirt. A narrow oxblood tie, watch chain and pressed trousers make the smallest gestures part of the tailoring.',
    'Worsted flannel / cotton poplin', 'Waistcoat · shirtsleeves', 'Charcoal / ivory / oxblood', 0x53535b, 0x44434c, 0x2d2b31, 0xd5c8b1, 'kian',
    ['Five-button waistcoat', 'Oxblood tie and watch chain', 'Rolled shirt cuffs']),
  look('vale-long-weekend', 'Long Weekend', 'vale-row', 1100, 'car-coat',
    'A tobacco car coat with a generous dark collar, concealed placket and a fine checked scarf. Grey trousers and leather gloves suggest the driver has no reason to hurry.',
    'Cashmere twill / checked silk', 'Car coat · concealed front', 'Tobacco / graphite / stone', 0x997957, 0x55545a, 0x4a342a, 0xc5b69b, 'kian',
    ['Concealed button placket', 'Checked silk scarf', 'Leather glove cuffs']),
]);
export const clothingOutfit = (id?: string | null): ClothingOutfit | undefined => CLOTHING_OUTFITS.find(outfit => outfit.id === id);
export function freshWardrobe(): WardrobeState {
  return { owned: ['original'], equipped: { mara: 'original', kian: 'original' }, revision: 0 };
}
