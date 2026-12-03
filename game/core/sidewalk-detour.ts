import type { Vec2 } from './types';

/** Search a small strip of pavement around a blocked leg. Invoked only after
 * both ordinary passes fail. All edges use the live scene's clearance test. */
export function sidewalkDetour(from: Vec2, end: Vec2, clear: (a: Vec2,b: Vec2)=>boolean, maxLength = 18): Vec2[] | undefined {
  const dx=end.x-from.x, dz=end.z-from.z, length=Math.hypot(dx,dz);
  if (length<1 || length>maxLength || !clear(end,end)) return;
  const alongX=dx/length, alongZ=dz/length;
  const spacing=1.1, ahead=Math.ceil(length/spacing);
  // At most five metres to either side and two steps back to escape a corner.
  const width=11, first=2*width+5, size=(ahead+3)*width;
  const parent=new Int16Array(size).fill(-1);
  const queue=[first]; parent[first]=first;
  const point=(key: number) => {
    const advance=Math.min(length,(Math.floor(key/width)-2)*spacing), side=(key%width-5)*spacing;
    return {x:from.x+alongX*advance-alongZ*side,z:from.z+alongZ*advance+alongX*side};
  };
  for (let cursor=0;cursor<queue.length;cursor++) {
    const key=queue[cursor], here=point(key);
    if (Math.hypot(here.x-end.x,here.z-end.z)<=2*spacing && clear(here,end)) {
      const path=[end];
      for(let k=key;k!==first;k=parent[k]) path.push(point(k));
      path.reverse();
      // Remove grid corners that no longer obstruct the owner's straight walk.
      const corners: Vec2[]=[];
      let start=from;
      for(let i=0;i<path.length;i++) {
        while(i+1<path.length && clear(start,path[i+1])) i++;
        corners.push(path[i]); start=path[i];
      }
      return corners;
    }
    for(const [forward,side] of moves) {
      const col=key%width+side, next=key+forward*width+side;
      if(col<0 || col>=width || next<0 || next>=size || parent[next]!==-1 || !clear(here,point(next))) continue;
      parent[next]=key; queue.push(next);
    }
  }
}
const moves=[[1,0],[1,1],[1,-1],[0,1],[0,-1],[-1,0],[-1,1],[-1,-1]];
