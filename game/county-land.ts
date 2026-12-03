import type { Vec2 } from './core/types';

export type Point = readonly [number, number];
export type LandUse = 'stubble' | 'plough' | 'hay' | 'pasture' | 'oilseed' | 'wood';
export const landNoise = (x:number,z:number) => {
  const n=Math.sin(x*12.9898+z*78.233)*43758.5453;
  return n-Math.floor(n);
};
export const LAND_EXTENT={west:724,east:1828,north:-844,south:199};
export function tidalEdge(z:number){
  const mouth=Math.min(1,Math.max(0,(Math.abs(z+320)-12)/38));
  return LAND_EXTENT.west+mouth*(8.6+4.5*Math.sin(z*.039)+2.9*Math.cos(z*.081)+1.6*Math.sin(z*.166));
}
export const COUNTY_HAMLETS=[
  {name:'Wren Orchard',x:912,z:-618}, {name:'Alder Fen',x:1208,z:-666},
  {name:'Pinebreak Wood',x:1571,z:-670}, {name:'Bracken Mere',x:881,z:-43},
  {name:'Lower Hay Meadows',x:1180,z:28}, {name:'East Allotments',x:1583,z:-120},
  {name:'Kiln Bank',x:812,z:-697}, {name:'East Head Fold',x:1678,z:64},
  {name:'Rook Beck Dairy',x:1357,z:-81}, {name:'Salt Landing',x:744,z:-584},
  {name:'Ridge Exchange',x:1374,z:-725},
] as const;
const waterLines:readonly (readonly Point[])[]=[
  [[721,-641],[795,-655],[873,-684],[956,-666],[1060,-710],[1146,-702],[1217,-678],[1305,-663],[1381,-626],[1408,-575],[1441,-553],[1450,-524],[1450,-503],[1452,-490]],
  [[1692,-799],[1666,-728],[1704,-646],[1665,-569],[1692,-508],[1674,-434],[1708,-374],[1702,-280],[1748,-211],[1767,-127]],
  [[725,-84],[788,-74],[834,-59],[883,-53],[940,-26],[1024,-45],[1064,-12],[1140,28],[1231,47],[1314,72],[1402,109]],
];
// Smooth through the surveyed bends. The map, reed margin and actual water use the same banks.
export const DRAINS:Point[][]=waterLines.map(line=>{
  const points:Point[]=[];
  for(let i=1;i<line.length;i++){
    const a=line[Math.max(0,i-2)],b=line[i-1],c=line[i],d=line[Math.min(line.length-1,i+1)];
    const n=Math.max(2,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/9));
    for(let j=0;j<n;j++){
      const t=j/n;
      const coordinate=(k:0|1)=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t);
      points.push([coordinate(0),coordinate(1)]);
    }
  }
  points.push(line[line.length-1]);return points;
});
export const POOLS=[
  {x:902,z:-55,rx:31,rz:16,angle:-.31}, {x:1226,z:-680,rx:29,rz:12,angle:.32},
  {x:1193,z:-687,rx:15,rz:8,angle:-.25}, {x:1402,z:-615,rx:13,rz:8,angle:.4},
];
const bankRipple=(a:number)=>1+.11*Math.sin(a*3+.31)+.068*Math.cos(a*5-.4)+.04*Math.sin(a*7);
export function poolBank(q:typeof POOLS[number],a:number,r=1):Point{
  const variation=bankRipple(a);
  const dx=Math.cos(a)*q.rx*r*variation,dz=Math.sin(a)*q.rz*r*variation;
  return [q.x+dx*Math.cos(q.angle)-dz*Math.sin(q.angle),q.z+dx*Math.sin(q.angle)+dz*Math.cos(q.angle)];
}
export function streamDistance(x:number,z:number) {
  let nearest=Infinity;
  for(const line of DRAINS)for(let i=1;i<line.length;i++){
    const [ax,az]=line[i-1],[bx,bz]=line[i],dx=bx-ax,dz=bz-az;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    nearest=Math.min(nearest,(ax+dx*t-x)**2+(az+dz*t-z)**2);
  }
  return Math.sqrt(nearest);
}
export interface FieldParcel { id:number; sides:Point[]; x:number; z:number; use:LandUse; angle:number; seed:number }
const corner=(col:number,row:number):Point=>[
  704+col*102+(landNoise(col,row)-.5)*58+Math.sin(row*.71)*17,
  -835+row*88+(landNoise(col+70,row-21)-.5)*45+Math.sin(col*.64)*14,
];
export const FIELD_PARCELS:FieldParcel[]=[];
for(let row=0;row<12;row++)for(let col=0;col<12;col++){
  const sides=[corner(col,row),corner(col+1,row),corner(col+1,row+1),corner(col,row+1)];
  const x=sides.reduce((n,p)=>n+p[0]/4,0),z=sides.reduce((n,p)=>n+p[1]/4,0);
  const seed=landNoise(row+7,col+21);
  let use:LandUse=(['stubble','pasture','hay','plough','oilseed','hay','pasture'] as const)[Math.floor(seed*7)];
  if(x>1460 && z<-585 || x<869 && z<-585 && seed>.29)use='wood';
  if(streamDistance(x,z)<30)use='pasture';
  const along=Math.atan2(sides[1][1]-sides[0][1],sides[1][0]-sides[0][0]);
  FIELD_PARCELS.push({id:row*12+col,sides,x,z,use,angle:along+(seed>.56?.5*Math.PI:0)+(seed-.5)*.19,seed});
}
export const deepWater = (p:Vec2) => POOLS.some(q=>{
  const dx=p.x-q.x,dz=p.z-q.z,c=Math.cos(q.angle),s=Math.sin(q.angle);
  if(Math.abs(dx)>q.rx*1.3 || Math.abs(dz)>q.rz*1.8)return false;
  const u=(dx*c+dz*s)/q.rx,v=(dz*c-dx*s)/q.rz;
  return Math.hypot(u,v)<.90*bankRipple(Math.atan2(v,u));
});

/** Alternating intersections follow the same shoreline even where an inlet doubles back. */
export function poolStrips(q:typeof POOLS[number]){
  const ring=Array.from({length:72},(_,i)=>poolBank(q,i*Math.PI/36,.90));
  const low=Math.min(...ring.map(p=>p[1])),high=Math.max(...ring.map(p=>p[1]));
  const strips:{left:number;right:number;z:number;depth:number}[]=[];
  const rows=Math.ceil((high-low)/1.55),depth=(high-low)/rows;
  for(let j=0;j<rows;j++){
    const z=low+(j+.5)*depth,crossings:number[]=[];
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      if((a[1]>z)!==(b[1]>z))crossings.push(a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]));
    }
    crossings.sort((a,b)=>a-b);
    for(let i=1;i<crossings.length;i+=2)strips.push({left:crossings[i-1],right:crossings[i],z,depth});
  }
  return strips;
}

export interface CountyPlant extends Vec2 {kind:'oak'|'pine'|'apple'|'willow'|'hedge';size:number}
export function countyPlantings(){
  const result:CountyPlant[]=[];
  const plant=(kind:CountyPlant['kind'],x:number,z:number,size:number)=>result.push({kind,x,z,size});
  for(const field of FIELD_PARCELS){
    const {id,seed,sides}=field;
    if(field.use==='wood'){
      const count=15+Math.floor(22*seed);
      for(let n=0;n<count;n++){
        const u=landNoise(id,n+91),v=landNoise(n,id+176);
        const x=(1-u)*(1-v)*sides[0][0]+u*(1-v)*sides[1][0]+u*v*sides[2][0]+(1-u)*v*sides[3][0];
        const z=(1-u)*(1-v)*sides[0][1]+u*(1-v)*sides[1][1]+u*v*sides[2][1]+(1-u)*v*sides[3][1];
        plant(x>1380?'pine':'oak',x,z,.67+landNoise(id+54,n)*.79);
      }
    }
    if(seed<.25)continue;
    const [a,b]=seed>.59?[sides[1],sides[2]]:[sides[0],sides[1]];
    const count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4.9);
    for(let n=1;n<count;n++){
      const t=n/count,m=landNoise(id,n);
      if(t>.38 && t<.53 || m<.08)continue;
      plant(m>.89?'oak':'hedge',a[0]+(b[0]-a[0])*t+m-.5,a[1]+(b[1]-a[1])*t,.66+m*.49);
    }
  }
  // A missing tree at the end of the old orchard leaves enough room to turn a picking cart.
  for(let row=0;row<8;row++)for(let n=0;n<9;n++){
    if(row===3 && n<2 || landNoise(row+2,n)<.055)continue;
    plant('apple',848+row*7.5+n*.77,-646+n*6.4-row*.64,.78+landNoise(row,n+5)*.28);
  }
  for(let i=0;i<41;i++){
    const x=1181+landNoise(i,81)*86,z=-710+landNoise(i,49)*66;
    if(streamDistance(x,z)>6 && streamDistance(x,z)<18)plant('willow',x,z,.8+landNoise(i,32)*.52);
  }
  for(const line of DRAINS)for(let i=2;i<line.length;i+=3){
    const [x,z]=line[i],m=landNoise(x,z),side=m>.44?1:-1;
    if(m>.19)plant(m>.66?'willow':'hedge',x+side*(6+m*4),z+Math.sin(i)*4,.55+m*.55);
  }
  for(const [x,z,kind] of [[805,-694,'oak'],[819,-704,'oak'],[821,-700,'hedge'],[1660,73,'oak'],[1692,52,'oak'],[1696,56,'hedge'],[1352,-746,'oak'],[1367,-741,'hedge']] as const)plant(kind,x,z,1.15);
  return result;
}
