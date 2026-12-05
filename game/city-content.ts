/** Vesper Bay's public geography. East Quay remains part of Breakwater;
 * story contacts and interiors can gate progression without closing the roads. */
export type CityDistrictId = 'breakwater' | 'low-ward' | 'switchyard' | 'municipal-core' | 'crown-hill' | 'blackglass';
export const LOW_WARD_CLINIC_CURB = { x: -360, z: -246 } as const;
export interface CityBounds { minX: number; maxX: number; minZ: number; maxZ: number }
export interface CityDistrict {
  id: CityDistrictId; name: string; description: string; bounds: CityBounds; color: number;
}
export const CITY_BOUNDS: CityBounds = { minX: -452, maxX: 612, minZ: -772, maxZ: 112 };

export const CITY_DISTRICTS: readonly CityDistrict[] = [
  { id: 'breakwater', name: 'Breakwater', description: 'Working docks, freight courts, salt-stained workshops and the East Quay.', color: 0xc69a60, bounds: { minX: -452, maxX: 612, minZ: -160, maxZ: 112 } },
  { id: 'low-ward', name: 'Low Ward', description: 'Flood-marked tenements, market stalls, a neighborhood clinic and remembered names.', color: 0xb47c65, bounds: { minX: -452, maxX: 160, minZ: -400, maxZ: -160 } },
  { id: 'switchyard', name: 'Switchyard', description: 'Rail sidings, scrap stacks, independent mechanics and open service yards.', color: 0xd5a461, bounds: { minX: 160, maxX: 612, minZ: -400, maxZ: -160 } },
  { id: 'municipal-core', name: 'Municipal Core', description: 'Civic stone, bus bays, public records and offices that outlived their promises.', color: 0x91b8ac, bounds: { minX: -452, maxX: 160, minZ: -560, maxZ: -400 } },
  { id: 'crown-hill', name: 'Crown Hill', description: 'Pale terraces, formal gardens and the quiet money above the flood line.', color: 0xd8ca96, bounds: { minX: -452, maxX: 160, minZ: -772, maxZ: -560 } },
  { id: 'blackglass', name: 'Blackglass', description: 'Theater marquees, late-night courts, neon hotels and rain-dark back streets.', color: 0xc28ba9, bounds: { minX: 160, maxX: 612, minZ: -772, maxZ: -400 } },
];

/** Half-open district edges give intersections one stable district identity. */
export function districtAt(x: number, z: number): CityDistrict | undefined {
  return CITY_DISTRICTS.find(district => x >= district.bounds.minX && z >= district.bounds.minZ
    && (x < district.bounds.maxX || x === CITY_BOUNDS.maxX && district.bounds.maxX === CITY_BOUNDS.maxX)
    && (z < district.bounds.maxZ || z === CITY_BOUNDS.maxZ && district.bounds.maxZ === CITY_BOUNDS.maxZ));
}

export type CitySiteKind = 'existing' | 'terminal' | 'shipyard' | 'clinic' | 'memorial' | 'market' | 'housing'
  | 'garage' | 'freight' | 'scrapyard' | 'civic' | 'archive' | 'radio' | 'headquarters' | 'park' | 'title-office' | 'union-hall' | 'private-studio' | 'theater' | 'arcade' | 'night-market';
export interface CityLandmark {
  id: string; name: string; position: { x: number; z: number }; districtId: CityDistrictId;
  description: string; site: CitySiteKind; block: { x: number; z: number };
}

/** Positions are accessible forecourts, not roof centers. New forecourts have
 * a 12 m clear approach to the street to support jobs, services and exploration. */
export const CITY_LANDMARKS: readonly CityLandmark[] = [
  { id: 'rook-venn', name: 'Rook & Venn', position: { x: -43, z: 44 }, districtId: 'breakwater', site: 'existing', block: { x: -40, z: 40 }, description: 'A recovery yard that still answers the telephone.' },
  { id: 'mercer-diner', name: 'Mercer Diner', position: { x: 43, z: 45 }, districtId: 'breakwater', site: 'existing', block: { x: 40, z: 40 }, description: 'Bad coffee, warm light and a place to hear the harbor talk.' },
  { id: 'ferry-terminal', name: 'South Ferry Terminal', position: { x: -360, z: 65 }, districtId: 'breakwater', site: 'terminal', block: { x: -360, z: 40 }, description: 'The last ferry still leaves on time. Mostly.' },
  { id: 'ship-repair', name: 'Brine Ship Repair', position: { x: 440, z: 65 }, districtId: 'breakwater', site: 'shipyard', block: { x: 440, z: 40 }, description: 'Welding sheds and salt-eaten machinery beside the east slips.' },
  { id: 'breakwater-union-hall', name: 'Longshoremen’s Hall', position: {x:-280,z:53}, districtId:'breakwater', site:'union-hall', block:{x:-280,z:40}, description:'An empty hiring hall. The turn board still lists the last shift.' },
  { id: 'blackglass-private-booth', name: 'Palace Street Recording Rooms', position:{x:360,z:-567}, districtId:'blackglass',site:'private-studio',block:{x:360,z:-600},description:'An independent tape room behind a padded door. Ada rents the evening shift.' },
  { id: 'low-ward-clinic', name: 'Low Ward Clinic', position: { x: -360, z: -255 }, districtId: 'low-ward', site: 'clinic', block: { x: -360, z: -280 }, description: 'A neighborhood clinic with a waiting room longer than its budget.' },
  { id: 'long-night-memorial', name: 'Long Night Memorial', position: { x: -200, z: -255 }, districtId: 'low-ward', site: 'memorial', block: { x: -200, z: -280 }, description: 'Flood heights and names cut into concrete. No donor plaques.' },
  { id: 'canal-market', name: 'Canal Street Market', position: { x: -40, z: -175 }, districtId: 'low-ward', site: 'market', block: { x: -40, z: -200 }, description: 'Tarpaulin roofs, produce crates and cash-only bargains.' },
  { id: 'sutter-court', name: 'Sutter Court', position: { x: 40, z: -335 }, districtId: 'low-ward', site: 'housing', block: { x: 40, z: -360 }, description: 'Tenement stairs face a shared court of laundry and basketball hoops.' },
  { id: 'union-garage', name: 'Union Garage', position: { x: 200, z: -255 }, districtId: 'switchyard', site: 'garage', block: { x: 200, z: -280 }, description: 'Rebuilt engines, hand-painted shutters and independent mechanics.' },
  { id: 'freight-exchange', name: 'Vesper Freight Exchange', position: { x: 360, z: -335 }, districtId: 'switchyard', site: 'freight', block: { x: 360, z: -360 }, description: 'Loading platforms where a city changes hands by the pallet.' },
  { id: 'scrapworks', name: 'Quinn Scrapworks', position: { x: 520, z: -175 }, districtId: 'switchyard', site: 'scrapyard', block: { x: 520, z: -200 }, description: 'Stacked steel, salvaged engines and a weighbridge that has seen better years.' },
  { id: 'civic-hall', name: 'Vesper Civic Hall', position: { x: -200, z: -495 }, districtId: 'municipal-core', site: 'civic', block: { x: -200, z: -520 }, description: 'Public steps under the private promises of the recovery authority.' },
  { id: 'dispatch-archive', name: 'Municipal Dispatch Archive', position: { x: -360, z: -415 }, districtId: 'municipal-core', site: 'archive', block: { x: -360, z: -440 }, description: 'Concrete, sealed windows and the paper memory of the city.' },
  { id: 'vesper-radio', name: 'Vesper Community Radio', position: { x: 40, z: -495 }, districtId: 'municipal-core', site: 'radio', block: { x: 40, z: -520 }, description: 'A red mast above a room that is still taking calls.' },
  { id: 'crown-headquarters', name: 'Crown Development', position: { x: -200, z: -655 }, districtId: 'crown-hill', site: 'headquarters', block: { x: -200, z: -680 }, description: 'White stone, gold trim and a lobby insulated from the waterfront.' },
  { id: 'highwater-gardens', name: 'Highwater Gardens', position: { x: -360, z: -575 }, districtId: 'crown-hill', site: 'park', block: { x: -360, z: -600 }, description: 'Clipped trees and a fountain dedicated to a more convenient version of history.' },
  { id: 'title-office', name: 'Crown Title Office', position: { x: 40, z: -655 }, districtId: 'crown-hill', site: 'title-office', block: { x: 40, z: -680 }, description: 'A clean address for the paperwork that changes dirty neighborhoods.' },
  { id: 'blackglass-palace', name: 'The Grand Palace', position: { x: 280, z: -575 }, districtId: 'blackglass', site: 'theater', block: { x: 280, z: -600 }, description: 'A theater marquee that has outlived three owners and most of its bulbs.' },
  { id: 'blue-hour-arcade', name: 'Blue Hour Arcade', position: { x: 440, z: -495 }, districtId: 'blackglass', site: 'arcade', block: { x: 440, z: -520 }, description: 'Records, pinball and a side door that closes late.' },
  { id: 'lantern-court', name: 'Lantern Court', position: { x: 520, z: -655 }, districtId: 'blackglass', site: 'night-market', block: { x: 520, z: -680 }, description: 'Food stalls and violet awnings behind the clubs.' },
];

/** Street furniture modeled directly on the original mission blocks. */
export const HARBOR_STREET_FURNITURE = [[18, 10], [-59, 10], [18, -10], [-93, -12]] as const;
export const HARBOR_STREET_TREES = [[11, 47], [13, 63], [-91, 56], [-91, 22], [91, 60], [90, -65], [-62, -11]] as const;

export function ferryBoardingWindow(terminal: { x: number; z: number; width: number; depth: number }) {
  return { x: terminal.x - terminal.width * .29, z: terminal.z + terminal.depth / 2 + .8 };
}

/** Block-local position at the open end of the Blue Hour record court. */
export const BLUE_HOUR_BUSKER = { x: 10, z: 19 } as const;
