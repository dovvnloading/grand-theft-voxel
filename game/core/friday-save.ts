import { FRIDAY, freshFriday, type FridayState } from '../friday-list';
import type { Vec2 } from './types';

export function readFriday(raw:unknown, paid:boolean, rescued:boolean):FridayState|undefined {
  const bad=():never=>{throw new Error('Friday List checkpoint disagrees with the freight ticket.');};
  if(raw===undefined)return paid?bad():undefined;
  if(!raw||typeof raw!=='object')return bad();
  const f=raw as FridayState;
  const range=(n:number,min:number,max:number)=>Number.isFinite(n)&&n>=min&&n<=max;
  const yard=(p:Vec2 & {heading:number})=>p&&range(p.x,340,381)&&range(p.z,-362,-335)&&Number.isFinite(p.heading);
  if(!['offer','travel','load','settle','done','practice'].includes(f.stage)||typeof f.chapterEntry!=='boolean'||
    ![null,'worker','roz'].includes(f.payee)||!range(f.forks,0,1.42)||!yard(f.lift)||!range(f.lift.health,0,100)||
    !yard(f.buyer)||!yard(f.load)||!range(f.load.height,0,1.42)||!range(f.load.condition,0,100)||typeof f.load.attached!=='boolean')return bad();
  if(f.stage==='settle'&&(f.load.height!==FRIDAY.sill||f.load.attached))return bad();
  if((f.stage==='load'||f.stage==='practice')&&f.lift.health<=0)return bad();
  const settled=f.stage==='done'||f.stage==='practice';
  if(typeof f.leftBay!=='boolean'||typeof f.iouPaid!=='boolean'||(f.leftBay&&!settled)||(f.iouPaid&&(!f.leftBay||f.payee!=='roz')))return bad();
  if(!rescued||settled!==paid||settled!==(f.payee!==null)||settled!==(f.soldCondition!==null)||
    (f.soldCondition!==null&&!range(f.soldCondition,0,100))||
    (f.load.attached&&f.stage!=='load'&&f.stage!=='practice'))return bad();
  return {...freshFriday(f.chapterEntry),stage:f.stage,payee:f.payee,soldCondition:f.soldCondition,
    leftBay:f.leftBay,iouPaid:f.iouPaid,forks:f.forks,load:{...f.load},lift:{...f.lift},buyer:{...f.buyer}};
}
