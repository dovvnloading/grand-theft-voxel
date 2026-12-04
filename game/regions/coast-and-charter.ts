import { at, district, fillBlocks, grid, lot, rect, road, type Lot, type Region } from './atlas';

const shoreX=[938,1052,1170,1300,1436,1570,1690,1784];
const shoreZ=[258,372,474,594,706,824,944];
export const saltmere:Region={
 id:'saltmere',name:'Saltmere Reach',bounds:rect(858,200,1900,1020),ground:0x827f65,shoulder:0xbaaf91,
 districts:[district('Netmarket','ice',1600,335,0x628d93),district('Mariner’s Rest','cottage',1080,460,0x7b8d75),
 district('Palace Strand','arcade',1700,690,0xb97e77),district('Gull Head','rescue',1280,884,0xd39a68)],
 roads:grid(shoreX,shoreZ,['School Road','Clinic Hill','Chapel Street','Beacon Lane','Salt Shed Road','Ice House Road','Shore Road','Strand Parade'],
 ['Cannery Street','Fish Market Row','School Cross','Lantern Road','Palace Parade','Point Road','Rescue Road'],[1052,1570,1784,372,824]),
 lots:[lot('salt-ice','ice',1822,348,44,28,12,'NETMARKET ICE · 14 FISH MARKET ROW'),
 lot('salt-school','hall',1030,451,23,19,7,'HEADLAND SCHOOL'),lot('salt-clinic','hospital',1078,491,27,15,7,'MARINER’S CLINIC',-1),
 lot('salt-arcade','arcade',1759,682,30,18,9,'PALACE STRAND'),lot('salt-rescue','rescue',1328,920,34,21,10,'GULL HEAD RESCUE'),
 lot('salt-coop','market',1646,347,26,23,6,'FISH CO-OP'),lot('salt-shed','depot',1462,398,34,23,9,'COUNTY SALT',-1)],
};
saltmere.roads.push(road('Cannery approach',13,[[1662,200],[1662,225],[1690,258]]));
saltmere.roads.push(road('Fish Quay approach',10,[[1662,225],[1716,220],[1762,238],[1784,258]]));
saltmere.roads.push(road('High Salt Road',12,[[1570,258],[1607,230],[1662,225]]));
saltmere.roads.push(road('Quay apron',12,[[1784,372],[1822,372],[1841,372]]));
fillBlocks(saltmere,shoreX,shoreZ);

const charterX=[740,868,1006,1140,1270,1410,1546,1690,1810];
const charterZ=[-2840,-2704,-2588,-2462,-2348,-2236,-2120,-2002];
export const charter:Region={
 id:'charter',name:'Charter City',bounds:rect(682,-2914,1875,-1952),ground:0x717269,shoulder:0xb8ad99,
 districts:[district('The Exchange','bank',1070,-2460,0x75958f),district('Founders Market','market',900,-2130,0xc19b67),
 district('Cedar Courts','court',1530,-2170,0x9b785d),district('Meridian Center','bank',1490,-2580,0x84a4a3),district('Exhibition Grounds','hall',1140,-2770,0xc4a286)],
 roads:grid(charterX,charterZ,['West Colonnade','Viaduct Street','Station Road','Exhibition Avenue','Cedar Boulevard','Meridian Avenue','Hotel Street','Pool Road','East Drive'],
 ['Exhibition Way','Guest Crescent','Meridian Street','Exchange Avenue','Pool Street','Cedar Street','Market Row','Freight Road'],[868,1140,1410,-2840,-2462,-2002]),
 lots:[lot('charter-venue','hall',1184,-2811,64,38,16,'CHARTER EXHIBITION HALL',-1),lot('charter-freight','depot',1202,-2734,38,23,8,'EXHIBITIONS · GOODS IN'),
 lot('charter-cross','bank',1044,-2489,54,31,26,'CHARTER EXCHANGE'),lot('charter-market','market',910,-2145,46,24,7,'FOUNDERS MARKET'),
 lot('charter-hotel','bank',1456,-2618,57,37,31,'MERIDIAN HOTEL'),lot('charter-pool','court',1577,-2261,37,26,7,'CEDAR POOL'),
 lot('charter-tram','depot',778,-2026,44,23,8,'STREET RAILWAY')],
};
charter.roads.push(road('Viaduct exit',15,[[868,-1952],[868,-2002]]));
fillBlocks(charter,charterX,charterZ);
export const MARKET_DOOR=at(-262,-1521), MARKET_LOADING=at(-280,-1489);
export const CLAY_DOOR=at(1328,-1122), ICE_DOOR=at(1822,365);
export const EXHIBITION_GUEST=at(1183,-2833),EXHIBITION_GOODS=at(1201,-2719);
export const EXCHANGE_PAVEMENT=at(1044,-2468),FOUNDERS_PAVEMENT=at(900,-2127);
export const ICE_CHUTE={outlet:at(1843,343),hold:at(1868,343),trestleX:1853};
export const strandShop=(l:Lot)=>l.form==='arcade'&&l.district==='Palace Strand';
export function strandBooths(l:Lot){
 const count=Math.max(2,Math.floor(l.width/6.7)),pitch=(l.width-1.7)/count;
 return Array.from({length:count},(_,i)=>({x:l.x-l.width/2+.85+(i+.5)*pitch,
   z:l.z+l.front*(l.depth/2+1.74),width:pitch-.46,depth:3.28}));
}
