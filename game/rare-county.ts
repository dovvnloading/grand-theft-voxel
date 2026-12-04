import type { Vec2 } from './core/types';

/** County encounters belong to Kian, including every later episode and favor. */
export type CountyRareId = 'K01'|'K02'|'K03'|'K04'|'K05'|'K06'|'K07'|'K08'|'K09'|'K10'|'K11'|'K12';
export interface CountyRareDefinition {
  id: CountyRareId;
  owner: 'kian';
  region: 'county';
  title: string;
  location: string;
  at: Vec2;
  radius: number;
  episodes: number;
  accent: number;
  contact: string;
  cue: string;
  invitation: string;
  directions: string;
}
const p = (x: number, z: number): Vec2 => ({x,z});
const scene = (id:CountyRareId,title:string,location:string,at:Vec2,accent:number,contact:string,cue:string,invitation:string,directions:string,episodes=1):CountyRareDefinition =>
  ({id,owner:'kian',region:'county',title,location,at,radius:68,episodes,accent,contact,cue,invitation,directions});

export const COUNTY_RARE_EVENTS: readonly CountyRareDefinition[] = [
  scene('K01','Harvest King','Three Elms Farm',p(1200,-126),0xc59b47,'Orin · harvest referee',
    'A crowned turnip, three very serious adults, and a flying apple. The referee offers you a bin lid.',
    'Join the harvest game', 'Three Elms: the open apron between the shed and barn.'),
  scene('K02','Quiet Work','Latchford co-op',p(1630,-315),0x849b7c,'Perrin · former dock hand',
    '“One lift. Cash.” Behind Perrin, the office lock lies broken beside a stripped ownership plate.',
    'Hear Perrin’s offer', 'The co-op receiving apron, north of County 8.'),
  scene('K03','Reverse Gear','Mill Row',p(1067,-501),0x94ad9c,'Mina · new driver',
    'The van reverses a yard, stops, then pulls forward again. Mina gets out to inspect an entirely healthy tire.',
    'Offer to guide the reverse', 'Mill Row: the loading space in front of the middle bungalows.'),
  scene('K04','Still Running','Pinebreak Wood',p(1563,-662),0x9d6d5c,'Gareth · saw hand',
    'The saw belt is still slapping. Outside the shed, Gareth holds a coat dark with blood. “He’s gone. Before you came.”',
    'Help secure the saw shed', 'Pinebreak: the saw-shed apron beyond Foresters Lane.'),
  scene('K05','Last Lot','Heron Acres',p(870,-331),0xb69b76,'Alma · seller',
    'The neighbors keep the bids low to be kind. Alma leans close: “I need the money. Not my tools back.”',
    'Inspect the final lot', 'Heron Acres: the eastern house beside the filling-station turn.'),
  scene('K06','Uninvited Guest','East Head Fold',p(1659,65),0x9eae86,'Shepherd',
    'A ram owns the pickup now. It chews a show ribbon while the shepherd considers retiring from competitions.',
    'Help bring the ram through the gate', 'East Head Fold: follow Fold Lane to the stone enclosure.'),
  scene('K07','Off the Clock','East Allotments',p(1575,-120),0x8b9a73,'Crown guard · off duty',
    '“Hold that gate?” The man carrying the barrel is the same guard who kept you inside the Crown yard.',
    'Address the man from the yard', 'East Allotments: the path between the potting shed and glasshouse.'),
  scene('K08','The Very Long Lunch','Lower Hay Meadows',p(1205,24),0xb89e68,'Hugh · delivery driver',
    'A pager keeps sounding beside a carefully laid-out lunch. Hugh pats the empty spot. “One meal sitting down.”',
    'Sit for a while', 'Lower Hay Meadows: the grassy lay-by just east of the hayloft.'),
  scene('K09','Wrong Uniform','Ridge Exchange',p(1368,-727),0x8c9ca8,'Dara · depot keeper',
    'An apprentice asks who authorized the load. His boss says to hurry. The actual depot keeper is locked outside.',
    'Ask what is happening', 'Ridge Exchange: the work enclosure on Ridge Lane.'),
  scene('K10','The Bell in the Reeds','Alder Fen',p(1200,-659),0xa8b8a5,'Sera · instrument maker',
    'One bell sounds from the reeds. When you answer, another rings somewhere farther along the dry bank.',
    'Answer the work bell', 'Alder Fen: the dry approach and timber landing at the end of Fen track.',3),
  scene('K11','A Proper Witness','North Drain',p(1412,-521),0xa79983,'Two men · an apology',
    'They ask for a witness to an “apology.” Both carry real pistols. One says plainly that the signal means they shoot.',
    'Speak to the two men', 'North Drain: the turnout west of the public scale.'),
  scene('K12','Orbit Zero','Kiln Bank',p(798,-685),0x98b1ba,'Jo · expedition lead',
    'Two homemade astronauts cross the field at an impressive crawl. A third reads: “Simulation. Nobody call an ambulance.”',
    'Meet the earthbound crew', 'Kiln Bank: the clearing on the inside of Kiln Lane.',3),
];

export const countyRareDefinition = (id:string) => COUNTY_RARE_EVENTS.find(event=>event.id===id);

/** Physical scene points are separate from discovery metadata and never double as completion counters. */
export const COUNTY_RARE_LAYOUT = {
  K01: {crown:p(1201,-126),red:p(1198,-133),blue:p(1208,-120),referee:p(1197,-124)},
  K02: {lift:p(1647,-316),load:p(1640,-313),van:p(1657,-314),blocked:p(1651,-314),keeper:p(1629,-317),pay:p(1630,-313)},
  K03: {van:p(1050,-501),bay:p(1080,-501),guide:p(1063,-498),straight:p(1066,-501)},
  K04: {motor:p(1573,-668),body:p(1577,-670),cordon:p(1567,-665),radio:p(1561,-661),witness:p(1563,-662)},
  K05: {vehicle:p(881,-328),seller:p(870,-331),local:p(867,-329),outside:p(875,-331),a:p(884,-318),b:p(893,-314)},
  K06: {ram:p(1660,59),feed:p(1656,50),gate:p(1665,65),pen:p(1680,69),shepherd:p(1659,65)},
  K07: {guard:p(1575,-120),barrel:p(1572,-123),gate:p(1579,-122)},
  K08: {driver:p(1205,24),seat:p(1207,24),pager:p(1205,25)},
  K09: {keeper:p(1368,-727),thief:p(1389,-726),apprentice:p(1385,-728),van:p(1392,-725),load:p(1385,-729),exit:p(1399,-720)},
  K10: {maker:p(1200,-659),bells:[p(1194,-654),p(1202,-660),p(1211,-670)],audience:p(1204,-658)},
  K11: {left:p(1407,-520),right:p(1418,-520),witness:p(1412,-521),refuse:p(1412,-525)},
  K12: {crew:p(798,-685),console:p(800,-687),sled:p(805,-685),ridge:p(1366,-723),mere:p(881,-43),relay:p(1208,-661)},
} as const;
