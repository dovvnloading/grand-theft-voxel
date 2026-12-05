import type { Vec2 } from './core/types';

/** The forecourts are shared by planting, the ground painter and the motor pool. */
export interface CountyLot extends Vec2 {
  width: number;
  depth: number;
  surface: 'gravel' | 'asphalt' | 'clay';
}
const lot = (x:number,z:number,width:number,depth:number,surface:CountyLot['surface']='gravel'):CountyLot =>
  ({x,z,width,depth,surface});
export const WORK_YARDS = [
  lot(920,-324,42,31,'asphalt'), lot(1358,-80,64,51), lot(1551,-409,114,39,'asphalt'),
  lot(744,-583,22,25,'clay'), lot(1374,-725,36,25), lot(1663,-502,31,28),
  lot(1425,-508,44,25), lot(1576,-663,41,23), lot(1661,61,16,20,'clay'),
  lot(873,-67,15,9,'clay'), lot(1193,20,24,11,'clay'), lot(916,-614,36,18),
  lot(1544,-359,20,7,'asphalt'), lot(1641,-302,53,11), lot(1211,-123,48,17),
  lot(1516,-314,28,7), lot(1580,-137,33,12), lot(1200,-658,15,13,'clay'),
  lot(804,-685,21,12,'clay'),lot(1051,-390,14,12,'clay'),
];
export function workingLotAt(p:Vec2) {
  return WORK_YARDS.find(yard=>{
    const u=Math.abs(p.x-yard.x)*2/yard.width,v=Math.abs(p.z-yard.z)*2/yard.depth;
    if(u>1 || v>1)return false;
    return yard.surface==='clay'?u*u+v*v<1:u**4+v**4<1;
  });
}
export const COUNTY_WORK = {
  repair: {x:1545,z:-359.5}, garageDesk:{x:1536,z:-359.7},
  produceDesk:{x:922,z:-615}, dispatch:{x:1545,z:-341},
  millStop:{x:1053,z:-497}, coachBay:{x:1546,z:-317},
  clinic:{x:1549,z:-410.2}, phone:{x:1548.3,z:-344.5},
  milkDock:{x:1349,z:-78}, coldStore:{x:1587,z:-404},
  marketDock:{x:-40,z:-168},
};

export interface CountyParkingSpace extends Vec2 {
  id:string; model:string; heading:number; paint?:number;
}
const space = (id:string,model:string,x:number,z:number,bearing:number,paint?:number):CountyParkingSpace =>
  ({id:'bw-'+id,model,x,z,heading:bearing*Math.PI/180,paint});
export const COUNTY_PARKING = [
  space('heron-woodie','alder-country',767,-306,175,0x8d643e),
  space('heron-family','union-family',789,-335,-4,0x789395),
  space('heron-hatch','aster-hatch',816,-297,169,0x9a493e),
  space('heron-ute','mesa-pickup',842,-325,88,0xabb5a5),
  space('mill-estate','alder-country',1030,-498,12,0x556b76),
  space('mill-bike','trailfox',1059,-496,73),space('mill-shift','vesper-fleetline',1081,-499,95,0x8f835a),
  space('filling-customer','crown-regent',922,-319,84,0x6c847b),
  space('filling-van','union-panel',932,-326,-9,0xd2bf91),
  space('filling-wrecker','rook-recovery',907,-323,178),
  space('market-trader','union-panel',1512,-312,81,0x8c5845),
  space('square-saloon','crown-regent',1557,-316,88,0x718595),
  space('lunch-hatch','finch-120',1526,-317,-86,0xbe9154),
  space('post-bike','parcel-scooter',1506,-361,90),
  space('grange-car','alder-country',1563,-361,88,0x8f5760),
  space('garage-ute','bramble-ute',1556,-361,78,0xa69c73),
  space('fire-appliance','vesper-pumper',1522,-405,91),
  space('cold-store','union-refrigerated',1594,-405,84),
  space('district-nurse','aster-hatch',1547,-407,176,0xc6c5ab),
  space('boarding-house','union-window',1499,-406,177,0x879487),
  space('coop-lift','quay-forklift',1623,-302,66),
  space('feed-lorry','ironwood-stakeside',1652,-301,-89),
  space('mill-office','workhorse',1602,-337,-87,0x557b79),
  space('elms-tractor','fieldhand-rowcrop',1220,-130.8,218),
  space('elms-mechanic','union-half-ton',1195,-127,16,0x9e583e),
  space('stock-pickup','bramble-farmstead',1249,-110,-13,0xb9a681),
  space('baler-tractor','fieldhand-rowcrop',1052,-390,88,0xa35f40),
  space('drove-gate','bramble-ute',1074,-155,64,0xbcb8a0),
  space('dairy-chiller','union-refrigerated',1342,-82.5,90,0xd8d8bf),
  space('dairy-loader','municipal-tractor',1374,-70,-10),
  space('dairy-family','ridgeback-crew',1340,-65,-88,0x73523f),
  space('orchard-box','union-box',916,-614,87,0xa9afa0),
  space('orchard-tractor','fieldhand-orchard',929,-615,19),
  space('drain-panel','waterworks-panel',1433,-524,90),
  space('drain-bed','harbor-flatbed',1404,-509,-4,0xbc9544),
  space('fen-survey','trailhound',1199,-659,18,0xb4aa82),
  space('saw-logs','ironwood-stakeside',1583,-658,-87,0x7d593d),
  space('saw-loader','ironwood-loader',1569,-665,17),
  space('mere-fishing','roam-camper',875,-69.5,166),
  space('hay-tractor','fieldhand-tractor',1188,21,-60,0x708957),
  space('garden-van','union-panel',1573,-137,83,0x77939a),
  space('garden-moped','wren-50',1586,-127,16),
  space('fold-truck','grit-scout',1662.5,52,169),
  space('kiln-surveyor','bramble-4x4',804,-682,-19),
  space('flats-shellfish','bramble-ute',747,-579,91,0xae895d),
  space('ridge-lineman','grid-service',1376,-721,-90),
  space('east-drain','waterworks-panel',1668,-498,12),
  space('winter-service','bramble-ute',1370,-1682,92,0x99806d),
  space('mill-wrecker','rook-recovery',496,-1768,85),
  space('clay-stores','union-panel',1350,-1206,90),
  space('netmarket-lorry','union-refrigerated',1797,374,88),
  space('cedar-night-cab','crown-regent',1161,-2836,95),
  space('storm-watch','grid-service',1440,-525,-86),
];
export type CountyBedLoad='sawlogs'|'feed'|'tools'|'fruit'|'milk';
const bedLoads:Readonly<Record<string,CountyBedLoad>>={
  'bw-saw-logs':'sawlogs','bw-feed-lorry':'feed','bw-feed-haul':'feed',
  'bw-elms-mechanic':'tools','bw-stock-pickup':'feed','bw-drain-bed':'tools',
  'bw-drove-gate':'tools','bw-flats-shellfish':'tools',
};
export const countyBedLoad=(id:string)=>bedLoads[id];
