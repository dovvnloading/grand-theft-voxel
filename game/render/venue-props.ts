import * as THREE from 'three';
import type { VenueDefinition, VenueProp } from '../venue-types';
import { dressRestaurantCounter, dressRestaurantTable } from './restaurant-details';

type Finish = 'matte' | 'metal' | 'light';
type Block = [number, number, number, number, number, number, number, number, number];
export type RoomBox = (x:number,y:number,z:number,w:number,h:number,d:number,color:number,turn?:number,finish?:Finish,lean?:number)=>void;
type Sign = { text:string; sub?:string; x:number;y:number;z:number;w:number;h:number; turn?:number; flat?:boolean; color?:number; dark?:boolean };
const ink=0x243034, steel=0xadb6b1, paper=0xe5d9bc, brass=0xb99b65, rubber=0x24272b;
const hex=(n:number)=>`#${n.toString(16).padStart(6,'0')}`;
export const tint=(n:number,amount:number)=>new THREE.Color(n).multiplyScalar(amount).getHex();
/** The strongroom doorway inside a vault fixture, shared with the swinging door the room renders. */
export const vaultOpening=(p:{w:number})=>({dx:-p.w*.27,ow:Math.min(2.1,p.w*.36),sill:.12});

/** One room produces three instanced surface batches and one label atlas. */
export class VenueBatch {
  private blocks:Record<Finish,Block[]>={matte:[],metal:[],light:[]};
  private signs:Sign[]=[];
  box:RoomBox=(x,y,z,w,h,d,color,turn=0,finish='matte',lean=0)=>{
    if(w>0&&h>0&&d>0)this.blocks[finish].push([x,y,z,w,h,d,color,turn,lean]);
  };
  sign(s:Sign){this.signs.push(s);}
  finish(root:THREE.Group):void{
    const pose=new THREE.Object3D(),color=new THREE.Color();
    for(const finish of ['matte','metal','light'] as const){
      const pieces=this.blocks[finish]; if(!pieces.length)continue;
      const material=finish==='light'?new THREE.MeshBasicMaterial():new THREE.MeshStandardMaterial({roughness:finish==='metal'?.36:.84,metalness:finish==='metal'?.5:.025});
      const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),material,pieces.length);mesh.name=`venue-${finish}-joinery`;
      pieces.forEach(([x,y,z,w,h,d,c,turn,lean],i)=>{
        pose.position.set(x,y,z);pose.rotation.set(lean,turn,0,'YXZ');pose.scale.set(w,h,d);pose.updateMatrix();
        mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,color.setHex(c));
      });
      mesh.castShadow=finish!=='light';mesh.receiveShadow=finish!=='light';mesh.computeBoundingSphere();root.add(mesh);
    }
    for(let start=0;start<this.signs.length;start+=64)this.finishSigns(root,this.signs.slice(start,start+64));
    this.blocks={matte:[],metal:[],light:[]};this.signs=[];
  }
  private finishSigns(root:THREE.Group,signs:Sign[]):void{
    const columns=4,rows=Math.ceil(signs.length/columns),cw=512,ch=128;
    const canvas=document.createElement('canvas');canvas.width=columns*cw;canvas.height=rows*ch;
    const ctx=canvas.getContext('2d')!,positions:number[]=[],uvs:number[]=[],indices:number[]=[];
    signs.forEach((s,i)=>{
      const ox=i%columns*cw,oy=Math.floor(i/columns)*ch;
      ctx.fillStyle=s.dark?'#ece2c9':hex(s.color??ink);ctx.fillRect(ox,oy,cw,ch);
      ctx.strokeStyle=s.dark?'#94886d':'#bcaa83';ctx.lineWidth=3;ctx.strokeRect(ox+8,oy+8,cw-16,ch-16);
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=s.dark?'#303c3c':'#f0e5cc';
      // Correct each sign's aspect before mapping its fixed-size atlas cell.
      const textScale=4*s.h/s.w;
      const line=(words:string,y:number,font:string)=>{ctx.save();ctx.translate(ox+cw/2,oy+y);ctx.scale(textScale,1);ctx.font=font;ctx.fillText(words,0,0,(cw-35)/textScale);ctx.restore();};
      line(s.text,s.sub?46:67,`600 ${s.sub?51:68}px ${/PALACE|HOTEL|CROWN|MERCER|HOUR/.test(s.text)?'Georgia':'sans-serif'}`);
      if(s.sub)line(s.sub,95,'24px sans-serif');
      const turn=s.turn??0,cs=Math.cos(turn),sn=Math.sin(turn);
      for(const [x,y] of [[-s.w/2,-s.h/2],[s.w/2,-s.h/2],[s.w/2,s.h/2],[-s.w/2,s.h/2]]){
        const dz=s.flat?-y:0,dy=s.flat?0:y;positions.push(s.x+x*cs+dz*sn,s.y+dy,s.z-x*sn+dz*cs);
      }
      const left=(ox+1)/canvas.width,right=(ox+cw-1)/canvas.width,top=1-(oy+1)/canvas.height,bottom=1-(oy+ch-1)/canvas.height;
      uvs.push(left,bottom,right,bottom,right,top,left,top);const index=i*4;indices.push(index,index+1,index+2,index,index+2,index+3);
    });
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();
    const material=new THREE.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:0x8b8170,emissiveIntensity:.16,roughness:.8,side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(geometry,material);mesh.name='venue-sign-atlas';root.add(mesh);
  }
}

/** Fixture details stay within the plan's collision footprint. Fronts face local +Z. */
export function dressVenueProp(kit:VenueBatch,p:VenueProp,v:VenueDefinition,index:number):void{
  // Long wall stock authored as a narrow X footprint faces the customer aisle.
  if((['shelf','rack','filing','partition'].includes(p.kind)||(p.kind==='display'&&['theater','laundrette','civic'].includes(v.style)))&&p.d>p.w*2&&!p.rotation){
    dressVenueProp(kit,{...p,w:p.d,d:p.w,rotation:p.x<0?Math.PI/2:-Math.PI/2},v,index);return;
  }
  // A monitor authored inside a desk is desktop equipment, not a floor-standing sign.
  const support=p.kind==='screen'&&p.solid===false?v.props.find(q=>q.kind==='desk'&&Math.abs(p.x-q.x)<q.w/2&&Math.abs(p.z-q.z)<q.d/2):undefined;
  const turn=p.rotation??0,cs=Math.cos(turn),sn=Math.sin(turn),w=p.w,d=p.d,h=support?Math.min(p.h,.88):p.h,c=p.color??v.palette.accent,trim=v.palette.trim;
  // Raised platforms support the booth/table placed on them, as well as their performers.
  const platform=p.kind==='stage'||p.kind==='rug'||p.solid===false?undefined:v.props.find(q=>q.kind==='stage'&&Math.abs(p.x-q.x)<q.w/2&&Math.abs(p.z-q.z)<q.d/2);
  const base=(p.kind==='rug'?.05:.065)+(support?.h??platform?.h??0);
  const b:RoomBox=(x,y,z,bw,bh,bd,color,yaw=0,finish='matte',lean=0)=>kit.box(p.x+x*cs+z*sn,y+base,p.z-x*sn+z*cs,bw,bh,bd,color,turn+yaw,finish,lean);
  const label=(text:string,x:number,y:number,z:number,lw:number,lh:number,sub?:string,flat=false,bg=ink)=>kit.sign({text,sub,x:p.x+x*cs+z*sn,y:y+base,z:p.z-x*sn+z*cs,w:lw,h:lh,turn,flat,color:bg});
  const legs=(height:number,spread=.39,color=trim)=>{for(const sx of [-1,1])for(const sz of [-1,1])b(sx*w*spread,height/2,sz*d*spread,.105,height,.105,color);};
  const bottle=(x:number,y:number,z:number,size=.3,color=c)=>{b(x,y+size*.43,z,size*.38,size*.86,size*.38,color,0,'metal');b(x,y+size*.98,z,size*.18,size*.3,size*.18,color,0,'metal');b(x,y+size*.39,z+size*.2,size*.32,size*.22,.012,paper);};
  const cup=(x:number,y:number,z:number,color=paper)=>{b(x,y+.105,z,.18,.21,.18,color);b(x,y+.214,z,.125,.012,.125,0x433b31);b(x+.115,y+.11,z,.055,.115,.09,color);};
  const papers=(x:number,y:number,z:number,pw=.42,pd=.34)=>{for(let i=0;i<3;i++)b(x+i*.007,y+i*.017,z,pw,.015,pd,i===2?paper:0xbfb9a3,.025*i);b(x-pw*.1,y+.055,z-pd*.15,pw*.54,.006,.025,0x64716c);b(x-pw*.05,y+.055,z+pd*.05,pw*.65,.006,.018,0x858c7e);};
  const chrome=(x:number,y:number,z:number,bw:number,bh:number,bd:number)=>b(x,y,z,bw,bh,bd,steel,0,'metal');
  const night=['club','disco','cocktail','pub'].includes(v.style);
  switch(p.kind){
    case 'counter':case 'reception':{
      b(0,h*.44,0,w*.97,h*.85,d*.92,c);b(0,h*.94,0,w,.12,d,night?0x3a3231:paper,0,'metal');
      b(0,h*.16,d*.465,w*.97,.10,.06,trim);b(0,h*.78,d*.465,w*.98,.075,.05,trim);
      const panels=Math.max(2,Math.floor(w/1.3));for(let i=0;i<panels;i++){const x=(i+.5)*w/panels-w/2;b(x,h*.47,d*.472,w/panels-.13,h*.46,.035,tint(c,.79));b(x,h*.73,d*.5,.28,.05,.04,brass,0,'metal');}
      if(p.kind==='counter'&&dressRestaurantCounter(kit,p,v))break;
      if(night){
        chrome(0,.19,d*.57,w*.94,.055,.055);for(const x of [-w*.36,w*.36])chrome(x,.19,d*.5,.05,.05,.17);
        for(let i=0;i<Math.min(7,Math.floor(w));i++)bottle(-w*.38+i*.64,h,-d*.24,.34,[0x587d66,0x9c7540,0x775d5f][i%3]);
        chrome(w*.25,h+.21,-d*.13,.06,.43,.07);chrome(w*.25,h+.4,0,.06,.06,.32);
        for(const x of [-.16,.16]){chrome(w*.25+x,h+.4,.14,.32,.05,.06);b(w*.25+x,h+.44,.15,.055,.16,.06,trim);}
        cup(-w*.27,h,d*.23);cup(-w*.08,h,d*.2);
      }else{
        b(w*.27,h+.13,-d*.06,.62,.23,.5,trim);b(w*.27,h+.33,-d*.13,.48,.24,.08,ink);b(w*.27,h+.33,-d*.08,.38,.16,.015,0x94bba7,0,'light');
        for(let i=0;i<5;i++)b(w*.09+i*.073,h+.26,d*.1,.05,.025,.05,paper);papers(-w*.21,h+.01,.04,.65,.40);
        if(p.kind==='reception'){b(-w*.36,h+.10,d*.18,.15,.16,.14,brass,0,'metal');chrome(-w*.36,h+.18,d*.18,.23,.055,.21);}else cup(-w*.34,h+.015,d*.2);
      }break;
    }
    case 'shelf':case 'rack':case 'filing':case 'tool-rack':{
      const shelves=p.kind==='filing'?Math.max(3,Math.floor(h/.42)):Math.max(2,Math.floor(h/.65));
      const mirroredBack=p.kind==='shelf'&&v.props.some(q=>q.kind==='mirror'&&Math.abs(p.x-q.x)<(w+q.w)/2&&Math.abs(p.z-q.z)<d*.75&&Math.abs(turn-(q.rotation??0))<.1);
      if(!mirroredBack)b(0,h*.5,-d*.45,w,h,d*.10,trim);
      for(const x of [-w*.48,w*.48])b(x,h*.5,0,.09,h,d,trim,0,p.kind==='tool-rack'?'metal':'matte');
      if(p.kind==='filing'){
        const columns=Math.max(1,Math.floor(w/.8));for(let row=0;row<shelves;row++)for(let col=0;col<columns;col++){
          const px=(col+.5)*w/columns-w/2,py=(row+.5)*h/shelves;b(px,py,0,w/columns-.045,h/shelves-.035,d*.97,c,0,'metal');b(px,py+.035,d*.495,.23,.09,.025,paper);chrome(px,py-.08,d*.53,.19,.035,.04);
        }
      }else if(p.kind==='tool-rack'){
        for(let ix=0;ix<Math.floor(w/.17);ix++)for(let iy=0;iy<Math.floor(h/.18);iy++)b(-w*.44+ix*.17,.17+iy*.18,-d*.38,.025,.025,.016,0x47473c);
        for(let i=0;i<Math.floor(w/.48);i++){const x=-w*.39+i*.46,py=h*(.42+(i%2)*.22);chrome(x,py,-d*.28,.06,.48,.07);chrome(x,py+.24,-d*.28,.20,.08,.07);b(x,py-.19,-d*.28,.1,.18,.1,i%2?0xb77b42:0x6d8079);}
        b(0,.13,0,w,.13,d,c);b(w*.29,.36,d*.1,w*.29,.32,d*.61,0x8d4135);chrome(w*.29,.52,d*.1,w*.18,.04,.04);
      }else if(v.style==='hotel'&&p.label?.includes('KEYS')){
        const cols=Math.max(4,Math.floor(w/.5));
        for(let row=0;row<4;row++)for(let col=0;col<cols;col++){
          const x=-w*.46+(col+.5)*w*.92/cols,y=.25+row*(h-.35)/4;
          b(x,y,0,w*.92/cols-.055,(h-.35)/4-.08,d*.91,0x514336);b(x,y,d*.47,w*.92/cols-.11,(h-.35)/4-.14,.02,0x302f2b);
          b(x-.07,y-.04,d*.50,.025,.15,.04,brass,0,'metal');b(x+.04,y+.09,d*.50,.1,.1,.02,paper);
        }
      }else if(p.kind==='rack'&&v.style==='ferry'){
        for(const y of [.12,h*.48,h*.94])b(0,y,0,w,.085,d,steel,0,'metal');
        const count=Math.max(2,Math.floor(w/.75));
        for(let row=0;row<2;row++)for(let i=0;i<count;i++){
          const x=-w*.43+(i+.5)*w*.86/count,y=(row?h*.48:.12)+.047,hh=h*.29,pw=w*.80/count;
          b(x,y+hh/2,0,pw,hh,d*.77,[0x8f7558,0x667e77,0x8b7a79][(i+row)%3]);
          for(const side of [-1,1])b(x+side*pw*.27,y+hh/2,d*.40,.03,hh,.018,brass,0,'metal');chrome(x,y+hh+.025,0,pw*.35,.04,.07);
        }
      }else if(p.kind==='rack'&&v.style==='club'){
        // Coat check has hanging garments, ticket tabs and an upper hat shelf.
        chrome(0,h*.81,0,w*.91,.055,.055);b(0,h*.97,0,w,.09,d,trim);
        const count=Math.max(3,Math.floor(w/.55));
        for(let i=0;i<count;i++){
          const x=-w*.40+i*w*.80/(count-1),shade=[0x655849,0x61716c,0x727185,0x9b8165][i%4];
          chrome(x,h*.78,.01,.04,h*.11,.04);b(x,h*.69,.02,.38,.12,.14,shade);
          b(x,h*.47,.03,.33,h*.42,.16,shade);b(x-.20,h*.54,.03,.10,h*.30,.13,tint(shade,.86));b(x+.20,h*.54,.03,.10,h*.30,.13,tint(shade,.86));
          b(x+.07,h*.70,.12,.08,.11,.015,paper);
        }
      }else if(p.kind==='rack'&&v.style==='pub'){
        // The pool corner stores cues on two fixed rails, not a second bottle wall.
        for(const y of [.18,h*.78])b(0,y,0,w,.10,d*.65,0x805e41);
        const count=Math.max(3,Math.floor(w/.4));
        for(let i=0;i<count;i++){const x=-w*.4+i*w*.8/(count-1);b(x,h*.49,d*.10,.035,h*.91,.035,0xbea075);b(x,h*.18,d*.10,.055,h*.25,.055,0x655344);b(x,h*.94,d*.10,.035,.055,.035,0x9da99b);}
      }else for(let row=0;row<=shelves;row++){
        const py=.1+row*(h-.16)/shelves;b(0,py,0,w,.09,d,trim);if(row===shelves)continue;
        const pitch=v.style==='freight'?.66:v.style==='garage'?.50:.27,count=Math.max(3,Math.floor(w/pitch));
        for(let i=0;i<count;i++){const px=-w*.44+i*w*.88/(count-1),shade=[0x9b7551,0x607e71,0xb2aa87,0x856a78,0x966052][(i+row*3)%5];
          if(night)bottle(px,py+.05,d*.1,.34+(i%3)*.05,shade);
          else if(v.style==='freight'){
            const ph=Math.min((h-.16)/shelves-.16,.28+(i%3)*.045),pw=w*.88/count*.91;
            b(px,py+.05+ph/2,0,pw,ph,d*.74,[0xa68e65,0xb6a17c,0x8d805e][(i+row)%3]);
            b(px,py+.053+ph,0,.025,.008,d*.75,paper);b(px,py+.06+ph*.52,d*.38,pw*.58,ph*.4,.012,paper);
          }else if(v.style==='garage'){
            const ph=Math.min(.30,(h-.16)/shelves-.16),pw=w*.88/count*.91;
            b(px,py+.05+ph/2,0,pw,ph,d*.78,row%2?0x71877f:0x8e947e);b(px,py+.06+ph*.7,d*.40,pw*.55,.075,.015,paper);
            if((i+row)%3===0)b(px,py+.06+ph,0,pw*.55,.07,d*.45,steel,0,'metal');
          }else if(v.style==='clinic'){
            if((i+row)%3===0){for(let fold=0;fold<3;fold++)b(px,py+.075+fold*.065,0,.20,.06,d*.63,fold===2?0xc6d6c4:paper);}
            else{b(px,py+.18,0,.18,.26,d*.53,0xd9dfce);b(px,py+.325,0,.13,.035,d*.43,0x72988a);b(px,py+.19,d*.28,.12,.075,.012,0x8ba89a);}
          }else if(v.style==='laundrette'){
            b(px,py+.19,0,.19,.27,d*.59,[0xc7b778,0x799f95,0x9b8d9d][(i+row)%3]);b(px,py+.34,0,.09,.05,d*.26,trim);b(px,py+.20,d*.31,.13,.10,.012,paper);
          }else if(v.style==='grocer'){b(px,py+.19,d*.06,.21,.27,d*.57,shade);b(px,py+.18,d*.36,.14,.08,.014,paper);}
          else if(v.style==='diner'||v.style==='bakery'){
            if((i+row)%3===0){for(let plate=0;plate<4;plate++)b(px,py+.065+plate*.038,0,.23,.03,d*.59,paper);}
            else{b(px,py+.16,0,.19,.22,d*.48,shade);b(px,py+.29,0,.21,.04,d*.52,trim);b(px,py+.16,d*.25,.13,.09,.016,paper);}
          }
          else{const bh=Math.min((h-.16)/shelves-.13,.37+(i%4)*.06);b(px,py+.05+bh/2,d*.02,.14+(i%3)*.027,bh,d*.62,shade);b(px,py+bh*.64,d*.34,.1,.025,.015,paper);}
        }
      }break;
    }
    case 'table':case 'desk':case 'workbench':{
      legs(h*.85);b(0,h*.91,0,w,.14,d,p.kind==='workbench'?(v.style==='grocer'?0xa9b7ae:0x8c775a):c,0,p.kind==='workbench'&&v.style==='grocer'?'metal':'matte');b(0,h*.72,-d*.34,w*.88,.14,.11,trim);
      if(p.kind==='table'&&dressRestaurantTable(kit,p,v))break;
      if(p.kind==='desk'&&v.style==='archive'&&p.label?.includes('MAP')){
        b(0,h*.46,0,w*.94,h*.83,d*.88,trim);
        for(let row=0;row<4;row++){
          b(0,h*(.18+row*.19),d*.45,w*.90,.025,.025,tint(c,.72));
          for(const x of [-w*.27,w*.27])chrome(x,h*(.24+row*.19),d*.48,.27,.035,.04);
        }
        b(0,h+.01,0,w*.83,.018,d*.75,paper);
        for(let i=0;i<7;i++){const x=-w*.33+i*w*.11;b(x,h+.024,Math.sin(i*.8)*d*.17,w*.10,.006,d*.29,0x83a499);b(x,h+.032,-d*.25,w*.06,.006,.02,ink);}
      }else if(p.kind==='desk'){
        b(-w*.31,h*.42,-d*.02,w*.30,h*.76,d*.82,tint(c,.8));for(let i=0;i<3;i++){b(-w*.31,h*(.22+i*.22),d*.41,w*.27,.02,.025,trim);chrome(-w*.31,h*(.30+i*.22),d*.44,.15,.035,.035);}
        b(w*.18,h+.11,-d*.16,.67,.13,.49,0x494d46);b(w*.18,h+.35,-d*.25,.58,.43,.32,0x616a60);b(w*.18,h+.36,-d*.073,.46,.30,.025,0x233d3b);b(w*.18,h+.36,-d*.053,.35,.10,.012,0x88ab80,0,'light');
        for(let i=0;i<6;i++)b(w*.01+i*.06,h+.19,.12,.045,.025,.035,paper);papers(-w*.28,h+.005,d*.17,.52,.44);cup(w*.36,h,d*.23);
        if(v.style==='radio'){
          b(-w*.19,h+.12,0,w*.49,.18,d*.75,ink);
          for(let col=0;col<9;col++)for(let row=0;row<4;row++){
            const x=-w*.4+col*w*.052,z=-d*.25+row*d*.14;
            b(x,h+.22,z,.035,.035,.035,row===0?0xc6b16b:steel,0,row===0?'light':'metal');
            if(row===3){b(x,h+.22,z+.12,.018,.02,.22,0x657b79);b(x,h+.24,z+.10+(col%3)*.04,.065,.035,.04,paper);}
          }
          chrome(w*.34,h+.29,-d*.32,.045,.58,.045);chrome(w*.21,h+.59,-d*.32,w*.29,.045,.045);b(w*.08,h+.59,-d*.32,.20,.10,.10,ink);
        }
      }else if(p.kind==='workbench'&&v.style==='grocer'){
        // A washable packing bench carries a scale, paper roll and clean wrapping stock.
        b(w*.24,h+.09,0,.82,.17,d*.64,trim);chrome(w*.24,h+.20,0,.91,.07,d*.71);
        chrome(w*.24,h+.39,-d*.25,.06,.40,.06);b(w*.24,h+.59,-d*.25,.48,.31,.10,ink);b(w*.24,h+.60,-d*.188,.36,.18,.018,0xa9c5a6,0,'light');
        b(-w*.24,h+.13,-d*.12,w*.31,.22,.37,paper);b(-w*.24,h+.015,d*.18,w*.31,.018,d*.40,paper);chrome(-w*.24,h+.05,d*.36,w*.34,.035,.055);
        papers(0,h+.01,d*.15,.58,.32);
      }else if(p.kind==='workbench'&&(v.style==='diner'||v.style==='bakery')){
        // Food preparation has a board, ingredient trays and a coffee urn, not a metalworker's vise.
        b(-w*.22,h+.015,0,w*.36,.035,d*.67,0xb99a69);b(-w*.22,h+.055,0,.28,.05,.24,paper);
        for(let i=0;i<3;i++){chrome(-.10+i*.33,h+.06,-d*.29,.28,.09,.25);b(-.10+i*.33,h+.11,-d*.29,.22,.022,.19,[0x9eae72,0xc69c62,0xa16f51][i]);}
        chrome(w*.30,h+.25,d*.05,.43,.50,.41);chrome(w*.30,h+.52,d*.05,.49,.04,.45);b(w*.30,h+.27,d*.31,.08,.08,.12,trim);cup(w*.29,h,d*.35);
      }else if(p.kind==='workbench'){
        chrome(w*.29,h+.18,d*.25,.5,.28,.40);chrome(w*.29,h+.36,d*.25,.12,.15,.42);chrome(w*.29,h+.18,d*.42,.75,.04,.05);
        b(-w*.31,h+.1,-d*.20,.64,.21,.43,0x5c736b);b(-w*.31,h+.22,-d*.2,.41,.045,.06,steel,0,'metal');for(let i=0;i<5;i++)b(-.32+i*.17,h+.02,d*.09,.07,.045,.33,i%2?steel:brass,.18,'metal');
        if(w>3){b(-w*.2,.22,0,w*.34,.33,d*.7,0x444a44);b(-w*.2,.4,0,w*.36,.07,d*.73,steel,0,'metal');}
      }else if(v.style==='laundrette'){
        // Keep a usable folding surface between small, purposeful piles of laundry.
        for(const side of [-1,1])for(let fold=0;fold<3;fold++){
          const shade=side<0?0xbec8b2:0x879f95;
          b(side*w*.28,h+.045+fold*.075,0,w*.23,.07,d*.56,tint(shade,1-fold*.035));
          b(side*w*.28,h+.084+fold*.075,d*.21,w*.21,.009,.025,tint(shade,.81));
        }
        b(0,h+.006,0,.022,.012,d*.88,0xd9cca3);
      }else if(v.style==='clinic'){
        papers(-w*.23,h+.005,0,w*.29,d*.48);b(w*.23,h+.065,0,w*.26,.12,d*.48,0x829c91);b(w*.23,h+.13,0,w*.24,.012,d*.46,paper);
      }else if(p.label?.includes('CHART')){
        b(0,h+.01,0,w*.83,.018,d*.78,paper);
        for(let i=0;i<7;i++)b(-w*.29+i*w*.09,h+.024,Math.sin(i*.8)*d*.12,w*.12,.006,d*.32,0x759d9c);
        for(let i=0;i<6;i++){b(-w*.31+i*w*.12,h+.03,-d*.19,w*.075,.008,.035,0x536963);b(-w*.31+i*w*.12,h+.03,-d*.23,.035,.008,d*.13,0x536963);}
        b(w*.32,h+.035,d*.23,.03,.01,.26,ink);b(w*.32,h+.035,d*.23,.26,.01,.03,ink);cup(-w*.36,h,d*.32);
      }else if(['archive','civic','union','office','freight'].includes(v.style)){papers(-w*.2,h+.005,0,w*.24,d*.35);papers(w*.25,h+.01,-d*.12,.44,.37);cup(w*.3,h,d*.24);}
      else{b(0,h+.002,0,w*.25,.018,d*.88,paper);cup(-w*.25,h+.012,.05);cup(w*.27,h+.012,-.03,0x9e7e64);b(w*.24,h+.006,-d*.20,.38,.026,.32,paper);b(w*.24,h+.029,-d*.20,.22,.029,.18,0xb78b49);if(night){b(-w*.02,h+.12,-d*.22,.15,.22,.15,brass,0,'metal');b(-w*.02,h+.26,-d*.22,.085,.14,.085,0xffd793,0,'light');}}break;
    }
    case 'booth':{
      b(0,h*.23,-d*.27,w*.96,h*.39,d*.43,trim);b(0,h*.43,-d*.24,w*.96,h*.14,d*.43,c);
      b(0,h*.72,-d*.45,w,h*.56,d*.13,tint(c,.78));
      for(let i=0;i<Math.max(2,Math.floor(w/.75));i++){const count=Math.max(2,Math.floor(w/.75)),x=-w*.46+(i+.5)*w*.92/count;b(x,h*.74,-d*.365,w*.92/count-.025,h*.39,.09,c);}
      b(0,h*.73,d*.24,w*.73,.12,d*.35,v.style==='diner'?paper:0x8c6a4d,0,v.style==='diner'?'metal':'matte');
      for(const x of [-w*.26,w*.26])b(x,h*.35,d*.24,.12,h*.70,.12,trim);
      cup(-w*.23,h*.80,d*.26);cup(w*.23,h*.80,d*.22);papers(w*.03,h*.80,d*.23,.42,.25);break;
    }
    case 'sofa':{
      b(0,.10,0,w*.91,.18,d*.85,trim);b(0,h*.34,0,w*.96,h*.28,d*.93,c);b(0,h*.71,-d*.39,w,h*.59,d*.23,tint(c,.75));
      const count=Math.max(2,Math.floor(w/.8));for(let i=0;i<count;i++){const x=-w*.46+(i+.5)*w*.92/count;b(x,h*.5,d*.08,w*.92/count-.025,h*.13,d*.69,tint(c,1.12));b(x,h*.75,-d*.25,w*.92/count-.03,h*.34,.1,c);}
      for(const x of [-w*.46,w*.46])b(x,h*.45,0,w*.08,h*.39,d*.94,tint(c,.8));for(const sx of [-1,1])for(const sz of [-1,1])b(sx*w*.39,.1,sz*d*.34,.09,.2,.09,brass,0,'metal');break;
    }
    case 'chair':case 'bench':{
      if(v.style==='theater'&&p.kind==='chair'){
        // Upholstered house seats have a substantial back, armrests and anchored steel feet.
        const seatTop=.535;
        for(const x of [-w*.32,w*.32]){b(x,.20,0,.095,.40,.11,0x39383a,0,'metal');b(x,.065,0,.18,.075,d*.70,0x39383a,0,'metal');}
        b(0,seatTop-.125,0,w*.86,.14,d*.84,trim);b(0,seatTop-.075,d*.03,w*.79,.15,d*.76,tint(c,1.08));
        b(0,(seatTop+h)/2,-d*.38,w*.89,h-seatTop,.20,tint(c,.70));b(0,(seatTop+h)/2,-d*.27,w*.73,h-seatTop-.16,.08,c);
        for(const x of [-w*.44,w*.44]){b(x,seatTop-.02,0,.085,.44,.09,trim);b(x,seatTop+.24,d*.04,.14,.085,d*.75,trim);b(x,seatTop+.27,d*.11,.105,.045,d*.54,tint(c,.86));}
        b(0,h*.86,-d*.485,.17,.10,.018,brass,0,'metal');break;
      }
      legs(h*.46,.35,p.kind==='bench'?steel:trim);b(0,h*.48,0,w,.11,d*.91,c);for(const x of [-w*.42,w*.42])b(x,h*.69,-d*.38,.075,h*.57,.085,trim);b(0,h*.86,-d*.38,w,h*.29,.09,c);
      if(p.kind==='bench'){for(let i=0;i<Math.max(3,Math.floor(w/.42));i++)b(-w*.44+i*w*.88/Math.max(2,Math.floor(w/.42)-1),h*.49,.025,.035,.12,d*.89,trim);}else for(const x of [-w*.17,w*.17])b(x,h*.69,-d*.38,.055,h*.22,.06,trim);break;
    }
    default: dressSpecial();
  }
  function dressSpecial():void{
    // The specialised appliances and cultural fixtures below share the same local transform.
    switch(p.kind){
      case 'fridge':{
        b(0,h*.5,0,w,h,d,c,0,'metal');const doors=Math.max(1,Math.round(w/.85));
        for(let i=0;i<doors;i++){
          const x=-w/2+(i+.5)*w/doors;b(x,h*.54,d*.505,w/doors-.065,h*.79,.035,0x4a6464,0,'metal');
          for(let row=0;row<3;row++){b(x,h*(.24+row*.24),d*.53,w/doors-.12,.036,.03,steel,0,'metal');for(let n=0;n<3;n++)b(x+(n-1)*w/doors*.22,h*(.33+row*.24),d*.535,w/doors*.13,h*.12,.025,[0xa8b898,0xd7bd82,0x8c9f8e][(n+row)%3]);}
          chrome(x+w/doors*.33,h*.50,d*.56,.035,h*.27,.045);b(x-w/doors*.22,h*.63,d*.56,.025,h*.53,.015,0x9caaa2);
        }for(let i=0;i<6;i++)b(0,.08+i*.027,d*.51,w*.85,.012,.025,trim);break;
      }
      case 'stove':{
        b(0,h*.45,0,w,h*.85,d,steel,0,'metal');b(0,h*.91,0,w,.1,d,0x454c49);
        for(const x of [-w*.25,w*.25])for(const z of [-d*.23,d*.23]){b(x,h*.98,z,w*.29,.035,d*.32,ink);chrome(x,h+.013,z,w*.23,.023,.035);chrome(x,h+.013,z,.035,.023,d*.25);}
        b(0,h*.44,d*.51,w*.8,h*.46,.035,ink);chrome(0,h*.72,d*.55,w*.68,.05,.06);for(let i=0;i<5;i++)chrome(-w*.32+i*w*.16,h*.82,d*.53,.07,.07,.055);
        b(-w*.25,h+.16,-d*.23,.38,.27,.37,steel,0,'metal');chrome(-w*.25,h+.3,-d*.23,.44,.035,.42);break;
      }
      case 'arcade':{
        b(0,h*.42,0,w*.92,h*.80,d*.88,trim);b(0,h*.83,-d*.13,w,h*.33,d*.65,c);
        for(const x of [-w*.47,w*.47]){b(x,h*.52,0,.08,h*.96,d,c);b(x,h*.28,d*.44,.075,h*.39,.035,tint(c,1.38));}
        b(0,h*.69,d*.24,w*.78,h*.31,.065,rubber);b(0,h*.69,d*.283,w*.63,h*.23,.025,0x254e59,0,'light');
        for(let i=0;i<5;i++)for(let row=0;row<3;row++)b(-w*.24+i*w*.12,h*(.64+row*.055),d*.302,.045,.035,.016,[0xe5b771,0xd3de94,0x78bdb4][row],0,'light');
        b(0,h*.49,d*.38,w*.86,.12,d*.34,ink);b(-w*.22,h*.56,d*.42,.045,.15,.045,steel,0,'metal');b(-w*.22,h*.65,d*.42,.1,.09,.1,0xcc684c);
        for(let i=0;i<3;i++)b(w*.08+i*.11,h*.56,d*.43,.075,.045,.075,[0xc4b16a,0x6a9b8b,0xbd6859][i]);
        b(0,h*.27,d*.46,.23,.18,.025,rubber);b(0,h*.30,d*.48,.12,.025,.015,brass,0,'metal');label(p.label??'STAR RUNNER',0,h*.92,d*.21,w*.85,h*.105);break;
      }
      case 'pinball':{
        legs(h*.37,.35,steel);b(0,h*.47,.03,w*.95,h*.22,d*.91,c);b(0,h*.65,-d*.42,w,h*.7,d*.16,trim);label(p.label??'HIGH TIDE',0,h*.85,-d*.323,w*.85,h*.21);
        b(0,h*.6,d*.055,w*.87,.035,d*.72,0x213b49);for(let i=0;i<5;i++)b(Math.sin(i*2.1)*w*.26,h*.64,-d*.22+i*d*.10,.15,.06,.15,[0xc87556,0xd5bd72,0x62a096][i%3],0,'light');
        for(const x of [-w*.22,w*.22])b(x,h*.64,d*.30,w*.28,.035,.07,paper,x<0?.4:-.4);chrome(0,h*.61,d*.44,w,.08,.09);for(const x of [-w*.47,w*.47])chrome(x,h*.61,d*.03,.055,.055,d*.84);break;
      }
      case 'record-bin':{
        legs(h*.62);b(0,h*.74,0,w,h*.23,d,c);b(0,h*.91,-d*.43,w,.27,.09,trim);const bins=Math.max(2,Math.floor(w/.65));
        for(let col=0;col<bins;col++){const x=-w/2+(col+.5)*w/bins;b(x,h*.9,0,w/bins-.045,.055,d*.87,trim);for(let n=0;n<6;n++){const z=-d*.31+n*d*.11;b(x,h+.055,z,w/bins-.1,.30,.038,[0x875a4b,0x6d7e87,0xd3bd8e,0x75836b][(col+n)%4]);b(x,h+.07,z+.023,.10,.10,.012,paper);}}break;
      }
      case 'turntable':case 'dj-booth':{
        b(0,h*.40,0,w*.96,h*.77,d*.9,c);b(0,h*.82,0,w,.13,d,trim);if(p.kind==='dj-booth')for(let i=0;i<Math.floor(w/.2);i++)b(-w*.45+i*.2,h*.44,d*.46,.055,h*.62,.035,tint(c,1.4));
        for(const x of p.kind==='dj-booth'?[-w*.29,w*.29]:[0]){
          b(x,h*.92,0,w*.27,.11,d*.73,steel,0,'metal');for(let n=0;n<12;n++){const a=n*Math.PI/6;b(x+Math.cos(a)*w*.075,h+.001,Math.sin(a)*d*.18,w*.065,.025,d*.13,rubber,a);}b(x,h+.012,0,.11,.02,.11,paper);chrome(x+w*.075,h+.05,-d*.1,.025,.04,d*.37);
        }
        if(p.kind==='dj-booth'){b(0,h*.93,0,w*.17,.13,d*.73,ink);for(let row=0;row<4;row++)for(let col=0;col<3;col++)b((col-1)*w*.045,h+.015,-d*.25+row*d*.15,.04,.025,.04,row===0?0xb0c78a:steel,0,row===0?'light':'metal');}break;
      }
      case 'washer':{
        const levels=h>1.8?2:1,unitHeight=h/levels;
        for(let level=0;level<levels;level++){
          const y=level*unitHeight,r=Math.min(w*.30,unitHeight*.26);
          b(0,y+unitHeight*.48,0,w*.97,unitHeight*.94,d*.95,c,0,'metal');b(0,y+unitHeight*.96,0,w,.07,d,steel,0,'metal');
          b(0,y+unitHeight*.82,d*.485,w*.95,unitHeight*.18,.035,paper);b(w*.27,y+unitHeight*.82,d*.52,.15,.15,.05,ink);
          b(-w*.24,y+unitHeight*.82,d*.51,.24,.065,.025,0x536f66);b(-w*.24,y+unitHeight*.82,d*.53,.16,.025,.01,0xb6c497,0,'light');
          b(0,y+unitHeight*.43,d*.49,r*1.78,r*1.78,.055,0x3d5558,0,'metal');
          for(let n=0;n<16;n++){const a=n*Math.PI/8;b(Math.cos(a)*r,y+unitHeight*.43+Math.sin(a)*r,d*.53,.085,.085,.07,steel,0,'metal');}
          b(-r*.2,y+unitHeight*.38,d*.54,r*.8,r*.55,.015,0x8b9d8a);b(r*.28,y+unitHeight*.51,d*.54,r*.5,r*.45,.015,0x5c7474);chrome(r*.92,y+unitHeight*.44,d*.58,.055,.13,.06);
          label(`${p.label??String(index+1)}${level?' / DRY':''}`,0,y+unitHeight*.82,d*.54,w*.27,.13);
        }
        break;
      }
      case 'barber-chair':case 'examination':{
        b(0,.12,0,w*.66,.16,d*.65,steel,0,'metal');chrome(0,h*.28,0,.18,h*.42,.18);b(0,h*.48,0,w*.82,.19,d*.86,c);b(0,h*.76,-d*.38,w*.83,h*.48,.16,c);
        for(const x of [-w*.43,w*.43]){chrome(x,h*.50,0,.065,.3,d*.65);b(x,h*.63,0,.12,.09,d*.67,trim);}b(0,h*.99,-d*.38,w*.48,.15,.20,c);
        if(p.kind==='examination'){b(0,h*.51,d*.20,w*.79,.025,d*.43,paper);b(0,h*.73,-d*.19,w*.57,.14,d*.24,paper);}else chrome(0,h*.30,d*.48,w*.58,.07,d*.24);break;
      }
      case 'mirror':{b(0,h*.53,0,w,h*.94,d,trim);b(0,h*.53,d*.51,w*.85,h*.84,.025,0x8dada9,0,'metal');b(-w*.22,h*.58,d*.535,w*.035,h*.61,.012,0xc4d3c6);b(w*.14,h*.39,d*.536,w*.025,h*.31,.014,0xbacac2);break;}
      case 'stage':{
        b(0,h*.5,0,w,h,d,c);const boards=Math.max(5,Math.floor(w/.33));for(let i=0;i<boards;i++)b(-w/2+(i+.5)*w/boards,h+.005,0,w/boards-.017,.035,d*.98,tint(c,.87+(i%4)*.08));
        b(0,h*.55,d*.51,w,h*.69,.08,trim);b(0,h+.04,d*.5,w,.06,.08,brass,0,'metal');for(let i=0;i<Math.max(3,Math.floor(w/1.4));i++)b(-w*.40+i*1.4,h+.07,d*.43,.16,.04,.12,0xffd99d,0,'light');break;
      }
      case 'speaker':{
        b(0,h*.5,0,w,h,d,0x303336);b(0,h*.5,d*.51,w*.9,h*.90,.025,0x1f272b);
        for(const y of [h*.29,h*.68]){const r=Math.min(w*.33,h*.18);for(let i=0;i<12;i++){const a=i*Math.PI/6;b(Math.cos(a)*r,y+Math.sin(a)*r,d*.53,.085,.085,.025,0x535c5e);}b(0,y,d*.55,r*.77,r*.77,.035,0x373d3e);}
        for(let i=0;i<Math.floor(w/.09);i++)b(-w*.43+i*.09,h*.5,d*.58,.009,h*.87,.01,0x40494a);b(w*.3,h*.94,d*.53,.075,.035,.02,0x96b684,0,'light');break;
      }
      case 'planter':{
        b(0,h*.19,0,w*.67,h*.36,d*.67,c);b(0,h*.38,0,w*.8,.09,d*.8,tint(c,1.2));b(0,h*.42,0,w*.66,.025,d*.66,0x3c3b2e);b(0,h*.63,0,.07,h*.42,.07,0x716149);
        for(let i=0;i<8;i++){const a=i*2.4,r=.23+(i%3)*.07;b(Math.cos(a)*w*r,h*(.57+(i%4)*.09),Math.sin(a)*d*r,w*.43,.10,d*.21,[0x5c7760,0x6c8769,0x7b946d][i%3],a);}break;
      }
      case 'luggage':{
        if(v.style==='freight'||v.style==='grocer'){
          // Packing areas use palletized stock; travel cases belong in passenger spaces.
          for(const x of [-w*.36,0,w*.36])b(x,.07,0,w*.09,.14,d*.89,0x766246);
          for(let plank=0;plank<5;plank++)b(0,.17,-d*.38+plank*d*.19,w,.055,d*.12,0xa18a61);
          const cols=Math.max(2,Math.floor(w/.85)),rows=Math.max(1,Math.floor(d/.85)),cw=w*.86/cols,cd=d*.84/rows;
          for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
            const x=-w*.43+(col+.5)*cw,z=-d*.42+(row+.5)*cd,ch=Math.max(.25,h-.24-((col+row)%3)*.14);
            b(x,.21+ch/2,z,cw-.055,ch,cd-.055,[0xb5a07b,0xa79069,0xc0aa80][(row+col)%3]);
            b(x,.215+ch,z,.045,.012,cd-.055,paper);b(x,.21+ch*.6,z+cd/2-.022,cw*.36,.16,.012,paper);
            if(v.style==='grocer')for(let slat=0;slat<3;slat++)b(x,.32+slat*ch*.25,z+cd/2-.01,cw-.03,.03,.015,0x786b4e);
          }break;
        }
        const count=Math.max(2,Math.floor(w/.65));for(let i=0;i<count;i++){const x=-w*.4+(i+.5)*w*.8/count,hh=h*(.65+(i%2)*.3),ww=w*.72/count;
          b(x,hh/2,0,ww,hh,d*.75,[c,0x7d5d44,0x64766c][i%3]);for(const side of [-1,1])b(x+side*ww*.29,hh/2,d*.39,.045,hh*.95,.035,brass,0,'metal');chrome(x,hh+.05,0,ww*.35,.06,.09);b(x,hh*.68,d*.405,ww*.2,.11,.025,paper);}break;
      }
      case 'ticket-gate':{for(const x of [-w*.37,w*.37]){b(x,h*.42,0,w*.22,h*.8,d*.8,c,0,'metal');b(x,h*.85,0,w*.24,.12,d*.84,steel,0,'metal');b(x,h*.92,d*.12,.15,.035,.14,0x97b692,0,'light');}chrome(0,h*.58,0,w*.58,.075,.075);chrome(0,h*.58,.12,.065,.065,d*.6);break;}
      case 'display':{
        b(0,h*.30,0,w*.93,h*.55,d*.93,c);b(0,h*.61,0,w,.10,d,steel,0,'metal');
        if(v.style==='grocer'){
          const produce=p.label?.includes('PRODUCE'),packed=p.label?.includes('PACKED');
          b(0,h*.70,0,w*.91,.10,d*.82,produce?0x7f684c:0xcbd8d1);const count=Math.max(3,Math.floor(w/.44)),rows=Math.max(2,Math.floor(d/.60));
          for(let row=0;row<rows;row++)for(let i=0;i<count;i++){
            const x=-w*.40+i*w*.80/(count-1),z=-d*.32+row*d*.64/(rows-1);
            if(produce){b(x,h*.80,z,.22,.15,.21,[0x8f9e63,0xaf5e42,0xbfa05e][row%3]);b(x-.03,h*.90,z,.035,.055,.035,0x536747);}
            else if(packed){b(x,h*.80,z,.30,.17,.35,0xc1b18c);b(x,h*.89,z,.045,.015,.35,paper);}
            else{b(x,h*.79,z,.32,.10,.16,0x97b1ab,.17);b(x+.18,h*.79,z,.09,.085,.22,0x6f8988,.17);b(x-.13,h*.85,z+.025,.025,.015,.025,ink);}
          }for(const x of [-w*.46,w*.46])chrome(x,h*.79,0,.05,.27,d*.92);
        }
        else if(v.style==='office'){
          b(0,h*.73,0,w*.87,.12,d*.8,0xb0bba2);b(0,h*.799,d*.26,w*.85,.012,d*.20,0x749794);
          for(const z of [-d*.19,d*.12])b(0,h*.802,z,w*.85,.012,.10,0x8e9386);for(const x of [-w*.23,w*.14])b(x,h*.804,-d*.04,.09,.014,d*.56,0x8e9386);
          for(let i=0;i<10;i++){const x=-w*.34+(i%5)*w*.17,z=(i>4?.015:-.27)*d,hh=.19+(i%4)*.21;b(x,h*.82+hh/2,z,w*.095,hh,d*.16,paper);b(x,h*.82+hh,z,w*.10,.025,d*.17,0x778e85);}
          for(let i=0;i<9;i++){const x=-w*.36+i*w*.09;b(x,h*.84,d*.13,.04,.10,.04,0x82765b);b(x,h*.90,d*.13,.11,.10,.11,0x78885d);}
        }else if(v.style==='garage'){
          b(0,h*.82,0,w*.55,.39,d*.43,0x657570,0,'metal');b(0,h*.64,0,w*.38,.20,d*.34,0x444e49);
          for(const side of [-1,1]){b(side*w*.18,h*1.02,0,w*.18,.24,d*.49,0x9aa6a0,0,'metal');for(let i=0;i<4;i++){const z=-d*.18+i*d*.12;b(side*w*.19,h*1.17,z,.19,.13,.20,0x6c7c76,0,'metal');b(side*w*.30,h*.86,z,.22,.08,.09,0x45534d);}}
          b(0,h*1.08,0,w*.17,.32,d*.28,0x88948a,0,'metal');b(0,h*1.26,0,w*.24,.09,d*.32,0x434f49);
          for(let i=0;i<3;i++){const x=(i-1)*w*.14;b(x,h*.85,d*.26,.26,.26,.08,0x343f3b);b(x,h*.85,d*.31,.10,.10,.02,brass,0,'metal');}chrome(0,h*.70,d*.29,w*.43,.045,.045);
        }else if(v.style==='laundrette'){
          for(let i=0;i<3;i++){
            const x=(i-1)*w*.29;b(x,h*.61+.15,0,w*.25,.20,d*.75,trim);b(x,h*.61+.25,0,w*.20,.06,d*.60,[0x9fae9a,0x799e91,0xc0ab86][i]);
            b(x,h*.61+.30,d*.09,w*.17,.05,d*.31,[0xc1baa0,0x8c7e8b,0x6e8c8b][i]);
          }
        }else if(v.style==='theater'){
          for(let i=0;i<4;i++){
            const x=-w*.34+i*w*.23,y=h*.61+.05;b(x,y+.11,0,w*.20,.22,d*.66,paper);b(x,y+.227,0,w*.17,.015,d*.58,i%2?0x81575b:0x54736f);b(x,y+.239,0,w*.11,.008,.035,brass);
          }
        }else if(v.style==='civic'){
          for(let row=0;row<3;row++){b(0,h*(.69+row*.12),0,w*.84,.045,d*.8,trim);for(let i=0;i<4;i++)papers((i-1.5)*w*.17,h*(.71+row*.12),0,w*.14,d*.48);}
        }
        else for(let i=0;i<5;i++)b(-w*.34+i*w*.17,h*.79,Math.sin(i)*d*.17,w*.11,h*.23,d*.35,[0x9e7857,0x648078,0xbba87a][i%3]);break;
      }
      case 'partition':{
        b(0,h*.5,0,w,h,d,c);b(0,h+.025,0,w+.06,.075,d+.06,trim);const posts=Math.max(2,Math.floor(w/1.6));for(let i=0;i<=posts;i++)b(-w/2+i*w/posts,h*.5,d*.52,.055,h,.035,trim);
        if(v.style==='radio'){for(let i=0;i<Math.floor(w/.23);i++)b(-w*.46+i*.23,h*.53,d*.53,.065,h*.62,.025,tint(c,.82));b(0,.16,d*.54,w*.92,.055,.035,trim);}else if(v.style==='clinic')for(let i=0;i<Math.floor(w/.16);i++)b(-w*.47+i*.16,h*.51,d*.52,.04,h*.84,.035,tint(c,1.08));break;
      }
      case 'rug':{
        if(v.style==='garage'){
          for(const x of [-w*.47,w*.47])b(x,.006,0,.07,.01,d,c);
          for(const z of [-d*.47,d*.47])for(let i=0;i<Math.floor(w/.32);i++)b(-w*.42+i*.32,.008,z,.12,.01,.28,c,.55);
          break;
        }
        // A rug has millimetres of depth, leaving feet and furniture grounded on it.
        b(0,.005,0,w,.010,d,c);b(0,.013,0,w*.93,.004,d*.92,tint(c,.69));b(0,.017,0,w*.84,.004,d*.81,c);
        for(let i=0;i<Math.floor(w/.18);i++)for(const end of [-1,1])b(-w*.47+i*.18,.006,end*d*.50,.037,.006,.08,paper);
        if(night)for(let i=0;i<3;i++)b(0,.021,0,w*(.6-i*.13),.004,.05,tint(c,1.45));break;
      }
      case 'pool-table':{
        legs(h*.77,.35);b(0,h*.77,0,w,h*.28,d,0x604935);b(0,h*.94,0,w*.86,.04,d*.82,0x3f7763);for(const x of [-w*.47,w*.47])b(x,h*.98,0,w*.07,.12,d,trim);for(const z of [-d*.46,d*.46])b(0,h*.98,z,w,.12,d*.08,trim);
        for(const x of [-w*.41,0,w*.41])for(const z of [-d*.38,d*.38])b(x,h*.97,z,.13,.035,.13,ink);for(let i=0;i<7;i++)b(Math.sin(i*2.3)*w*.27,h+.01,Math.cos(i)*d*.24,.075,.075,.075,[paper,0xc2a346,0x944b3c,0x556c8b][i%4]);b(w*.15,h+.035,0,.028,.025,d*.84,0xc4a475,.38);break;
      }
      case 'lamp':{b(0,.07,0,w*.67,.12,d*.67,trim,0,'metal');chrome(0,h*.45,0,.055,h*.84,.055);b(0,h*.85,0,w*.77,h*.21,d*.77,c);b(0,h*.97,0,w*.55,.045,d*.55,paper);b(0,h*.74,0,w*.63,.035,d*.63,0xffdba0,0,'light');break;}
      case 'screen':case 'noticeboard':{
        if(v.style==='theater'&&p.kind==='noticeboard'){
          b(0,h*.48,0,w,h*.82,d,0x544344);b(0,h*.48,d*.53,w*.94,h*.75,.025,0x71666a);
          // A painted harbor skyline gives the rehearsal stage a scenic backdrop.
          for(let i=0;i<17;i++){const x=-w*.44+i*w*.055,hh=h*(.20+(i*7%5)*.045);b(x,h*.13+hh/2,d*.72,w*.043,hh,.025,i%3===0?0x3e4c52:0x4d5658);if(i%3===0)b(x,h*.13+hh+.05,d*.72,w*.027,.1,.025,0x3e4c52);}
          b(0,h*.13,d*.9,w*.94,.08,.025,brass,0,'metal');
          for(const x of [-w*.48,w*.48])b(x,h*.48,d*.65,.07,h*.82,.04,brass,0,'metal');
          break;
        }
        const screen=p.kind==='screen';b(0,h*.55,0,w,h*.86,d,trim);b(0,h*.55,d*.51,w*.9,h*.76,.025,screen?0x335056:0x817456,0,screen?'light':'matte');
        if(support){chrome(0,h*.08,0,.08,h*.16,.10);chrome(0,.025,0,w*.45,.05,d*.58);}
        if(screen)for(let row=0;row<5;row++){b(-w*.15,h*(.34+row*.09),d*.535,w*.53,.024,.014,[0xb4c6a1,0xc7c696,0x9ebcaa][row%3],0,'light');b(w*.31,h*(.34+row*.09),d*.535,w*.10,.025,.014,paper,0,'light');}
        else for(let i=0;i<6;i++){const x=-w*.29+(i%3)*w*.28,y=h*(.35+Math.floor(i/3)*.33);b(x,y,d*.54,w*.23,h*.24,.014,i%2?paper:0xbac5aa);b(x,y+h*.09,d*.56,.025,.025,.018,0xa34d3b);for(let line=0;line<3;line++)b(x,y+h*.04-line*h*.05,d*.56,w*.16,.012,.008,0x68746b);}break;
      }
      case 'vault':{
        // A strongroom front. The room renders the round door separately so it can swing open;
        // this is the casing, the strongroom behind the doorway, the dual-control pad and the cash cage.
        const plate=0x5b6064,frame=0x8e969b,bars=0x9aa2a6,cash=0x7f8f6c,strap=0xd8d0bd,dark=0x23272a;
        const {dx,ow,sill}=vaultOpening(p),left=dx-ow/2,right=dx+ow/2,top=sill+ow,front=d/2;
        b((left-w/2)/2,h/2,0,left+w/2,h,d,plate);b(dx,(top+h)/2,0,ow,h-top,d,plate);b(dx,sill/2,0,ow,sill,d,tint(plate,.8));
        b(right+.25,h/2,0,.5,h,d,plate);b(0,h+.04,0,w+.08,.08,d+.08,tint(plate,.8));
        // A stepped seat rounds the square opening to the door's circle.
        for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]])for(const [sw,sh] of [[.55,.13],[.3,.32],[.12,.56]])
          b(dx+sx*(ow/2-sw/2),sill+ow/2+sy*(ow/2-sh/2),front-.06,sw,sh,.12,frame,0,'metal');
        b(left-.1,top/2,front+.04,.2,top,.12,frame,0,'metal');b(right+.1,top/2,front+.04,.2,top,.12,frame,0,'metal');b(dx,top+.1,front+.04,ow+.4,.2,.12,frame,0,'metal');
        // Strongroom: deposit boxes on the back wall, strapped bricks on steel shelving either side.
        b(dx,sill+.01,0,ow,.02,d,dark);b(dx,top/2,-front+.06,ow,top,.12,tint(plate,.55));
        for(let row=0;row<4;row++)for(let col=0;col<6;col++)b(dx-ow*.42+col*ow*.168,sill+.4+row*.42,-front+.14,ow*.15,.34,.04,(row+col)%3?0x7c8388:0x90979b,0,'metal');
        for(const side of [-1,1]){const sx=dx+side*(ow/2-.2);
          for(let row=0;row<3;row++){const y=sill+.3+row*.6;b(sx,y,-.1,.36,.04,d*.72,tint(plate,.9),0,'metal');
            for(let i=0;i<4;i++){const z=-d*.32+i*d*.17;b(sx,y+.08,z,.28,.12,.22,cash);b(sx,y+.08,z,.29,.125,.05,strap);}}}
        // Dual control: two key slots above the code pad.
        const kx=right+.25;b(kx,1.36,front+.03,.3,.44,.05,ink);
        for(let row=0;row<4;row++)for(let col=0;col<3;col++)b(kx-.08+col*.08,1.22+row*.065,front+.06,.05,.04,.012,frame,0,'light');
        for(const sx of [-.07,.07])b(kx+sx,1.66,front+.04,.06,.06,.02,steel,0,'metal');b(kx,1.55,front+.06,.05,.05,.012,0xb5483b,0,'light');
        // The cash cage is recessed into the strongroom wall.
        const cx0=right+.5,cw=w/2-cx0,cx=cx0+cw/2,recess=Math.min(.9,d*.4),rz=front-recess/2;
        b(cx,h/2,-recess/2,cw,h,d-recess,plate);b(cx,h-.15,rz,cw,.3,recess,plate);b(cx,.06,rz,cw,.12,recess,tint(plate,.72));
        for(let row=0;row<3;row++){const y=.42+row*.62;b(cx,y,rz,cw,.04,recess*.9,tint(plate,.9),0,'metal');
          for(let i=0;i<Math.floor((cw-.2)/.34);i++){const x=cx0+.27+i*.34;b(x,y+.08,rz-.05,.28,.12,.24,cash);b(x,y+.08,rz-.05,.06,.125,.25,strap);}}
        for(let i=0;i<=Math.floor(cw/.16);i++)b(cx0+.04+i*.16,h*.46,front+.02,.04,h*.86,.04,bars,0,'metal');
        for(const y of [.1,h*.46,h*.86])b(cx,y,front+.02,cw,.05,.05,bars,0,'metal');
        b(w/2-.04,h/2,front+.04,.08,h,.08,frame,0,'metal');break;
      }
      case 'cash-cart':{
        // An empty Crown delivery cart: steel frame, rubber casters and a tagged handle.
        for(const sx of [-1,1])for(const sz of [-1,1]){chrome(sx*w*.42,h*.48,sz*d*.44,.05,h*.86,.05);b(sx*w*.38,.06,sz*d*.4,.09,.12,.14,rubber);}
        for(const y of [h*.18,h*.55,h*.86])b(0,y,0,w*.9,.04,d*.92,steel,0,'metal');
        chrome(0,h*1.02,-d*.5,w*.86,.05,.05);for(const sx of [-1,1])chrome(sx*w*.42,h*.96,-d*.5,.05,.14,.05);
        b(w*.47,h*.72,-d*.3,.015,.18,.13,paper);b(w*.475,h*.75,-d*.3,.008,.03,.1,0xb5483b);break;
      }
      default:b(0,h/2,0,w,h,d,c);
    }
  }
  if(p.label&&!['arcade','pinball','washer','rug','stage','speaker','planter','lamp'].includes(p.kind)&&!(v.style==='theater'&&p.kind==='noticeboard')){
    const wall=['shelf','filing','tool-rack','mirror','screen','noticeboard','partition'].includes(p.kind);const y=wall?Math.max(.4,h*.91):Math.max(.35,h*.58);
    label(p.label,0,y,d/2+.045,Math.min(w*.80,2.6),Math.min(.30,w*.15));
  }
}

/** Release atlas maps as well as the batched meshes when leaving a venue. */
export function disposeVenueGeometry(root:THREE.Object3D):void{
  const maps=new Set<THREE.Texture>(),materials=new Set<THREE.Material>(),geometries=new Set<THREE.BufferGeometry>();
  root.traverse(object=>{
    if(!(object instanceof THREE.Mesh))return;
    // Instance buffers belong to the mesh, not its shared BoxGeometry.
    if(object instanceof THREE.InstancedMesh)object.dispose();
    geometries.add(object.geometry);
    for(const material of Array.isArray(object.material)?object.material:[object.material]){
      materials.add(material);
      if(material instanceof THREE.MeshStandardMaterial||material instanceof THREE.MeshBasicMaterial){if(material.map)maps.add(material.map);}
    }
  });
  maps.forEach(map=>map.dispose());materials.forEach(material=>material.dispose());geometries.forEach(geometry=>geometry.dispose());root.removeFromParent();
}
