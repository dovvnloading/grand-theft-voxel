/** Room-local coordinates are shared by the cutaway art and the walkable world. */
type Furniture = {
  kind:'table'|'chair'|'stand'; x:number; z:number; width:number; depth:number; height:number;
  back?:number; color?:number;
};
const table=(x:number,z:number,width:number,depth:number,height:number):Furniture=>({kind:'table',x,z,width,depth,height});
const chair=(x:number,z:number,back:number,color:number):Furniture=>({kind:'chair',x,z,width:.78,depth:.81,height:1.36,back,color});

export const HALL_FURNITURE:Furniture[]=[
  table(0,-3,7.5,1.8,.93),
  ...[-2.7,-.9,.9,2.7].flatMap(x=>[-1,1].map(side=>chair(x,-3+side*1.72,side,0x694b3e))),
  ...[-8.7,-7.9,-7.1].flatMap(x=>[0,1,2].map(n=>chair(x,6.3-n*.23,-1,0x786956))),
  chair(4,0,-1,0x694b3e),
  table(6.6,-7.2,4.4,1.15,.83),
];
export const STUDIO_FURNITURE:Furniture[]=[
  table(-.25,-4.1,6.4,1.85,1.03), table(-5,-.85,2.2,1.14,.83), table(4,1.35,2.15,1.17,.93),
  chair(0,.95,1,0x805967), chair(-2,-2.4,1,0x5d6065),
  {kind:'stand',x:.2,z:.58,width:1.05,depth:.93,height:1.99},
];
