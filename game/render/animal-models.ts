/** Articulated animal recipes; every piece enters a shared instance batch. */
export type AnimalPiece = (x:number,y:number,z:number,w:number,h:number,d:number,color:number,rx?:number,ry?:number,rz?:number,point?:boolean)=>void;
export interface AnimalPose {
  species:string; seed:number; time:number; stride:number; movement:number; run:number;
  alert:number; attack:number; injured:number; dead:number; airborne:boolean; swimming:boolean;
  detail:boolean; blood:boolean; sick?:boolean; strideLength?:number; reducedMotion?:boolean;
}
interface Shape { body:[number,number,number]; height:number; head:[number,number,number]; neck:number; leg:number; ear:number; coat:number; dark:number; light:number; tail:number; }
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x));
const coat=(seed:number,colors:number[])=>colors[Math.abs(seed|0)%colors.length];

/** Root faces north (-Z). Dimensions are metres, independent of camera zoom. */
export function poseAnimal(p:AnimalPose,part:AnimalPiece):void {
  if(p.species==='bat'){bat(p,part);return;}
  if(['pigeon','crow','raven','gull','seagull','sparrow','starling','duck','goose','swan','heron','oystercatcher','owl','hawk','chicken','rooster','pheasant','turkey'].includes(p.species)){bird(p,part);return;}
  if(['fish','trout','carp','perch'].includes(p.species)){fish(p,part);return;}
  if(['frog','toad','turtle','snake'].includes(p.species)){smallWildlife(p,part);return;}
  mammal(p,part);
}

function mammal(p:AnimalPose,part:AnimalPiece):void {
  const s=p.species,seed=p.seed>>>0;
  const canine=['dog','wolf','fox','coyote'].includes(s),cat=s==='cat';
  const rabbit=s==='rabbit'||s==='hare',rodent=['rat','mouse','squirrel','beaver'].includes(s);
  const deer=s==='deer',stock=['cow','cattle','bull','sheep','goat','ram','horse','donkey'].includes(s);
  const raccoon=s==='raccoon',skunk=s==='skunk',opossum=s==='opossum';
  const pig=['pig','boar','wild_boar'].includes(s),heavy=s==='bear';
  const wool=s==='sheep'||s==='ram',horned=s==='goat'||s==='ram'||s==='bull';
  let a:Shape={body:[.45,.42,.84],height:.49,head:[.31,.29,.34],neck:.20,leg:.34,ear:.17,coat:0x86705c,dark:0x493b31,light:0xd4c5a9,tail:.6};
  if(canine)a={body:[.48,.55,1.12],height:.79,head:[.36,.38,.44],neck:.31,leg:.61,ear:.24,coat:0x8b8475,dark:0x4d4e47,light:0xd5cfb7,tail:.65};
  if(s==='dog'){
    a.coat=coat(seed,[0x8c5635,0xc4aa75,0x4c4640,0xd2c8af,0x6b6158,0xad8151]);a.dark=coat(seed,[0x3b302b,0x5d4936,0x282a2a]);a.light=0xe0d3b6;
    if(seed%4===0){a.body=[.34,.36,.70];a.height=.52;a.head=[.31,.29,.32];a.leg=.34;a.ear=.18;a.tail=.44;}
    else if(seed%4===1){a.body=[.59,.57,.95];a.head=[.47,.40,.42];a.ear=.16;a.tail=.30;}
  }
  if(s==='wolf'){a.body=[.54,.63,1.29];a.height=.95;a.leg=.74;a.head=[.40,.41,.51];a.coat=coat(seed,[0x8b8679,0x686b68,0xb0a995]);a.dark=0x444a47;a.light=0xcfc9b3;a.tail=.74;}
  if(s==='coyote'){a.body=[.40,.49,1.05];a.height=.77;a.leg=.61;a.head=[.30,.34,.45];a.coat=0xa38c69;a.dark=0x625a48;a.ear=.29;}
  if(s==='fox'){a.body=[.34,.36,.81];a.height=.59;a.leg=.43;a.head=[.27,.28,.37];a.coat=0xb76834;a.dark=0x3c302d;a.light=0xe3d4b7;a.tail=.88;a.ear=.25;}
  if(cat)a={body:[.28,.29,.59],height:.42,head:[.27,.25,.27],neck:.13,leg:.29,ear:.17,coat:coat(seed,[0xb98750,0x5e6463,0x333b3c,0xc8c1ad,0x8e7b67,0x53504d]),dark:0x343432,light:0xdbd1ba,tail:.68};
  if(raccoon)a={body:[.47,.37,.72],height:.40,head:[.34,.27,.32],neck:.12,leg:.24,ear:.13,coat:0x7c7c70,dark:0x333936,light:0xc9c8ae,tail:.68};
  if(skunk){a.body=[.40,.35,.66];a.height=.35;a.leg=.20;a.coat=0x303c3a;a.dark=0x202a29;a.light=0xe0ddc4;a.ear=.10;a.tail=.77;}
  if(opossum){a.body=[.39,.33,.68];a.height=.34;a.leg=.22;a.head=[.25,.23,.34];a.coat=0x8c8b82;a.dark=0x696a62;a.light=0xd7cebd;a.ear=.12;a.tail=.70;}
  if(rodent){
    const mouse=s==='mouse',squirrel=s==='squirrel',beaver=s==='beaver';
    a={body:mouse?[.105,.12,.21]:beaver?[.39,.37,.67]:squirrel?[.19,.23,.36]:[.17,.16,.32],height:mouse?.12:beaver?.30:squirrel?.24:.17,
      head:mouse?[.10,.095,.115]:beaver?[.30,.26,.30]:[.15,.14,.18],neck:.04,leg:mouse?.06:beaver?.14:.10,ear:mouse?.085:.09,
      coat:coat(seed,[0x79644e,0x655f54,0x9d8664]),dark:0x4a4439,light:0xc5b79b,tail:mouse?.25:beaver?.46:squirrel?.48:.43};
    if(squirrel)a.coat=0x967044;
  }
  if(rabbit)a={body:[.32,.34,.46],height:.31,head:[.25,.25,.27],neck:.06,leg:.15,ear:s==='hare'?.45:.34,coat:coat(seed,[0xa38f70,0x847663,0xb8aa8d]),dark:0x6b5b49,light:0xe1d4ba,tail:.12};
  if(deer)a={body:[.57,.64,1.42],height:1.13,head:[.30,.32,.54],neck:.60,leg:.94,ear:.32,coat:coat(seed,[0xa77d50,0x94704b,0xb28a59]),dark:0x66523e,light:0xdecdb0,tail:.25};
  if(stock)a={body:[.92,.90,1.88],height:1.08,head:[.55,.54,.69],neck:.45,leg:.72,ear:.20,coat:coat(seed,[0x966447,0x5d4b40,0xb4a180]),dark:0x453c32,light:0xe1d3b5,tail:.63};
  if(wool){a.body=[.65,.66,1.10];a.height=.75;a.head=[.30,.37,.38];a.neck=.18;a.leg=.47;a.coat=coat(seed,[0xd1c5a6,0xbfb298,0xe0d4b4]);a.dark=0x5b5141;a.tail=.15;}
  if(s==='goat'){a.body=[.46,.51,1.01];a.height=.81;a.head=[.26,.35,.37];a.neck=.29;a.leg=.61;a.coat=coat(seed,[0xbdb5a0,0x77746b,0x97765c]);a.ear=.22;a.tail=.20;}
  if(s==='horse'||s==='donkey'){a.body=[.78,.94,1.93];a.height=1.57;a.leg=1.18;a.head=[.36,.56,.65];a.neck=.80;a.coat=coat(seed,[0x8b593b,0x53443b,0xc1b49c]);a.tail=.86;a.ear=s==='donkey'?.40:.25;}
  if(pig)a={body:[.67,.60,1.17],height:.59,head:[.44,.42,.53],neck:.15,leg:.32,ear:.20,coat:s==='pig'?0xb58e7c:0x62574a,dark:s==='pig'?0x987164:0x393d35,light:s==='pig'?0xd0ab94:0x9e8b6c,tail:.20};
  if(heavy)a={body:[1.0,.98,1.69],height:1.15,head:[.64,.60,.68],neck:.30,leg:.64,ear:.22,coat:0x635341,dark:0x3d382e,light:0xa08b67,tail:.12};
  drawMammal(p,part,a,{canine,cat,rabbit,rodent,deer,stock,raccoon,skunk,opossum,pig,heavy,wool,horned});
}

interface Morph {canine:boolean;cat:boolean;rabbit:boolean;rodent:boolean;deer:boolean;stock:boolean;raccoon:boolean;skunk:boolean;opossum:boolean;pig:boolean;heavy:boolean;wool:boolean;horned:boolean}

function bat(p:AnimalPose,part:AnimalPiece):void {
  part(0,.15,0,.11,.14,.18,0x56463e);part(0,.21,-.09,.11,.10,.10,0x443b36);
  for(const side of [-1,1]){
    part(side*.035,.28,-.09,.045,.10,.045,0x695348,0,0,side*.2,true);
    const flap=p.airborne&&!p.dead?Math.sin(p.time*13+p.seed)*.62:.1;
    part(side*.20,.17+Math.sin(flap)*.13,.03,.35,.016,.23,0x453d3b,0,-side*.24,side*flap);
    for(let k=0;k<3;k++)part(side*(.15+k*.09),.17+Math.sin(flap)*(.09+k*.05),.08+k*.025,.025,.02,.19-k*.03,0x6a554a,0,-side*.45,side*flap);
  }
}

function fish(p:AnimalPose,part:AnimalPiece):void {
  const color=p.species==='carp'?0x8d8754:0x648a81,wiggle=Math.sin(p.stride||p.time*6+p.seed)*.18*(1-p.dead);
  part(0,.10,0,.15,.20,.55,color);part(0,.12,-.26,.13,.15,.15,0x4b7369);
  part(wiggle*.4,.12,.34,.24,.025,.18,0x6c8171,0,wiggle,.10);part(0,.26,.06,.03,.16,.22,0x526d61,-.2,0,0,true);
  for(const side of [-1,1]){part(side*.12,.09,-.06,.16,.025,.15,0x819586,0,side*.3);part(side*.07,.15,-.28,.02,.027,.025,0x212e28);}
}

function smallWildlife(p:AnimalPose,part:AnimalPiece):void {
  const s=p.species,t=p.stride,alive=1-p.dead;
  if(s==='snake'){
    for(let i=0;i<8;i++)part(Math.sin(t-i*.7)*.10*alive,.055,i*.10-.30,.08,.08,.14,i%2?0x777955:0x4f5b43,0,Math.sin(t-i*.7)*.34*alive);
    part(Math.sin(t)*.10,.07,-.39,.12,.08,.16,0x655f43);return;
  }
  if(s==='turtle'){
    part(0,.18,0,.39,.22,.48,0x68705a);part(0,.29,0,.27,.10,.35,0x7e8262);part(0,.14,-.31,.12,.11,.17,0x879070);
    for(const side of [-1,1])for(const front of [-1,1])part(side*.20,.07,front*.15,.12,.10,.12,0x6d7d60,0,Math.sin(t+front*side)*.2*alive);return;
  }
  const c=s==='toad'?0x837353:0x799768;
  part(0,.13,0,.23,.15,.28,c);part(0,.17,-.12,.24,.12,.16,c);
  for(const side of [-1,1]){part(side*.09,.24,-.14,.07,.07,.06,0xb1b077);part(side*.09,.25,-.17,.035,.035,.025,0x273e2d);part(side*.16,.08,.11,.16,.10,.21,c,0,side*.60);part(side*.14,.035,-.07,.06,.04,.17,c);}
}

function bird(p:AnimalPose,part:AnimalPiece):void {
  const s=p.species,goose=s==='goose'||s==='swan',duck=s==='duck',heron=s==='heron',owl=s==='owl';
  const gull=s==='gull',crow=s==='crow',poultry=s==='chicken',tiny=s==='sparrow'||s==='starling',water=goose||duck;
  const scale=s==='swan'?1.47:goose?1.18:duck?.79:heron?1.21:s==='oystercatcher'?.66:owl?.83:s==='hawk'?.94:gull?.89:crow?.66:poultry?.71:s==='bat'?.51:tiny?.35:.51;
  const primary=s==='swan'?0xddd9c1:goose?0xa18c69:duck?0x98794b:heron?0x9ba7a2:s==='oystercatcher'?0x333c39:owl?0x998363:s==='hawk'?0x79644c:gull?0xd2d5bf:crow?0x313b3d:poultry?coat(p.seed,[0xa88450,0xd6c4a1,0x715843]):tiny?0x87765b:0x8b8b85;
  const dark=s==='swan'?0xbfc3b1:goose?0x303a33:heron?0x697f80:gull?0x6c7f7c:crow?0x222e31:0x4a483d;
  const light=0xdcd5b8,bill=goose?0x444738:duck?0xb2a449:heron?0xc5a054:s==='oystercatcher'?0xd27743:0xb39a5d;
  const move=clamp(p.movement)*(1-p.dead),air=p.airborne&&!p.dead,swim=p.swimming&&!p.dead;
  const leg=heron?.63:s==='oystercatcher'?.33:water?.24:.19;
  const y=(swim?.13:leg+.14)+Math.abs(Math.sin(p.stride))*move*.022;
  const e:AnimalPiece=(x,y,z,w,h,d,c,rx=0,ry=0,rz=0,point=false)=>part(x*scale,y*scale,z*scale,w*scale,h*scale,d*scale,c,rx,ry,rz,point);
  e(0,y,0,water?.49:.37,water?.37:.32,water?.83:.61,primary);e(0,y+.12,.05,water?.42:.31,.21,water?.65:.55,dark);
  e(0,y-.10,-.12,water?.36:.29,.18,.42,light);
  const peck=!p.reducedMotion&&!air&&!swim&&p.alert<.15&&move<.1?Math.max(0,Math.sin(p.time*1.2+p.seed))*.13:0;
  const neck=goose?.61:heron?.71:duck?.15:.14,hz=water?-.41:-.31,hy=y+.19+neck-peck;
  e(0,y+.19+neck*.38-peck,hz+.09,goose?.15:heron?.12:.19,neck+.11,.17,s==='swan'?primary:goose?dark:heron?light:primary,-.20);
  e(0,hy,hz-.10,owl?.36:water?.26:.25,owl?.34:.23,.27,s==='swan'?primary:goose?dark:duck&&p.seed%2===0?0x456b59:primary,peck);
  if(goose&&s!=='swan')for(const side of [-1,1])e(side*.13,hy-.025,hz-.07,.021,.11,.14,light);
  if(duck&&p.seed%2===0)e(0,hy-.13,hz-.05,.22,.038,.20,light);
  if(owl)for(const side of [-1,1]){e(side*.09,hy+.02,hz-.24,.14,.20,.027,light);e(side*.09,hy+.04,hz-.26,.065,.065,.025,0x332f25);}
  const beakLength=heron?.48:s==='oystercatcher'?.32:water?.21:.14;
  e(0,hy-.03,hz-.24-beakLength*.36,duck?.14:.08,.07,beakLength,bill);
  if(p.detail&&!owl)for(const side of [-1,1])e(side*.127,hy+.04,hz-.12,.023,.043,.044,0x202b26);
  if(poultry){e(0,hy+.17,hz-.10,.06,.13,.21,0xad4b36);e(0,hy-.15,hz-.21,.08,.11,.08,0x9c4437);}
  if(!swim)for(const side of [-1,1]){
    const stride=Math.sin(p.stride+side*Math.PI*.5)*move,fy=air?y-.14:.035+Math.max(0,stride)*.05,fz=air?.23:stride*.13;
    e(side*.11,(y+fy)*.5,fz*.5,.045,Math.hypot(y-fy,fz),.045,0x8c7753,-Math.atan2(fz,y-fy));e(side*.11,fy,fz-.045,water?.12:.085,.028,.15,0xa38b55);
  }
  for(const side of [-1,1]){
    if(air||goose&&p.alert>.5){
      const beat=air?Math.sin(p.time*(heron?4.6:goose?6.5:tiny?18:8.7)+p.seed)*.62:.17;
      const span=heron?.80:goose?.74:s==='hawk'?.85:.64,rx=side*.15,ry=y+.15;
      e(rx+side*Math.cos(beat)*span*.40,ry+Math.sin(beat)*span*.40,.06,span*.84,.065,.38,dark,0,-side*.10,side*beat);
      e(rx+side*Math.cos(beat)*span*.93,ry+Math.sin(beat)*span*.93,.17,span*.46,.04,.42,gull?light:primary,0,-side*.26,side*beat);
      if(p.detail)for(let k=0;k<4;k++)e(rx+side*Math.cos(beat)*(span*.80+k*.08),ry+Math.sin(beat)*(span*.80+k*.08),.32+k*.026,.10,.028,.31-k*.025,crow?dark:gull?0x4b5651:primary,0,-side*.18,side*beat);
    }else{e(side*.20,y+.09,.06,.13,.18,water?.64:.51,dark,0,side*.06,side*.08);if(p.detail)for(let k=0;k<3;k++)e(side*.233,y+.17,.01+k*.11,.035,.045,.24,k%2?primary:dark,.10);}
  }
  e(0,y+.01,.39,.22,.07,.27,dark,.22);
  if(p.injured>.1&&p.blood)e(.205,y+.11,.04,.025,.11,.22,0x792d31);
}

function drawMammal(p:AnimalPose,part:AnimalPiece,a:Shape,m:Morph):void {
  const {canine,cat,rabbit,rodent,deer,stock,raccoon,skunk,opossum,pig,heavy,wool,horned}=m,s=p.species,seed=p.seed>>>0;
  const [w,h,l]=a.body,move=clamp(p.movement)*(1-p.dead),run=clamp(p.run);
  const idle=p.reducedMotion?0:Math.sin(p.time*1.7+seed%37),turn=p.reducedMotion?0:Math.sin(p.time*.71+seed%19)*(.05+.08*(1-p.alert));
  const bound=rabbit?Math.max(0,Math.sin(p.stride))*move*.09:Math.abs(Math.sin(p.stride))*move*.022;
  const back=a.height+bound+(p.reducedMotion?0:Math.sin(p.time*2.2+seed%11)*.008*(1-p.dead))-(cat?.06:canine?.04:0)*p.alert;
  part(0,back,0,w,h,l,a.coat);
  part(0,back+h*.29,-l*.15,w*.91,h*.53,l*.75,a.coat,canine?-.045:0);
  part(0,back-h*.31,-l*.05,w*.72,h*.22,l*.69,a.light);
  part(0,back+h*.07,l*.34,w*1.04,h*.81,l*.36,a.coat);
  if(canine||cat||raccoon||pig||heavy)part(0,back+h*.40,-l*.12,w*.69,h*.19,l*.62,a.dark);
  if(wool&&p.detail)for(const side of [-1,1])for(let k=0;k<3;k++)part(side*w*.35,back+h*.25,-l*.30+k*l*.30,w*.39,h*.47,l*.34,a.coat,0,k*.1,side*.12);
  if(s==='cow'||s==='cattle'||s==='bull')for(const side of [-1,1]){part(side*w*.505,back+h*.09,-l*.24,.018,h*.55,l*.29,a.light);part(side*w*.50,back+h*.24,l*.26,.023,h*.36,l*.24,a.dark);}
  if(skunk)for(const side of [-1,1])part(side*w*.20,back+h*.52,0,w*.18,.035,l*.92,a.light);
  if(cat&&seed%3===0&&p.detail)for(let k=0;k<4;k++)part(0,back+h*.52,-l*.23+k*l*.16,w*.83,.018,l*.055,a.dark,0,.08);
  if(deer)part(0,back+h*.10,l*.506,w*.65,h*.56,.035,a.light);
  if(s==='horse'||s==='donkey')part(0,back+h*.54,-l*.23,.12,.09,l*.55,a.dark);

  // Swing raises each foot; stance keeps it on the support plane.
  for(const front of [-1,1])for(const side of [-1,1]){
    const phase=p.stride+(rabbit?(front>0?0:Math.PI*.55):(front*side<0?Math.PI:0));
    const cycle=((phase/(Math.PI*2))%1+1)%1,stance=.62;
    const contact=cycle<stance?cycle/stance:1-(1-Math.cos((cycle-stance)/(1-stance)*Math.PI))*.5;
    const span=(p.strideLength??a.leg*.85)*stance*move;
    const lift=cycle<stance?0:Math.sin((cycle-stance)/(1-stance)*Math.PI)*move*(.06+run*.11);
    const hurt=front>0&&side>0?p.injured:0,hy=back-h*.18,hz=front*l*.33,x=side*w*.35;
    const hoof=deer||stock,pw=w*(hoof?.16:rodent?.24:.27),fz=hz+(contact-.5)*span;
    const fy=(p.swimming?Math.max(.04,hy-a.leg*.30):.045)+lift+hurt*.045,ky=(hy+fy)*.51,kz=(hz+fz)*.5+(front<0?-.06:.07)*a.leg;
    const upper=Math.hypot(hy-ky,hz-kz),lower=Math.hypot(ky-fy,kz-fz);
    const color=hoof?a.coat:(raccoon||s==='fox'||cat&&seed%4===2)?a.dark:a.coat;
    part(x,(hy+ky)*.5,(hz+kz)*.5,pw*.88,upper,pw*.9,color,-Math.atan2(kz-hz,hy-ky));
    part(x,(ky+fy)*.5,(kz+fz)*.5,pw*.66,lower,pw*.71,hoof?a.dark:color,-Math.atan2(fz-kz,ky-fy));
    part(x,fy,fz-.035,pw,.075,pw*1.50,hoof?0x433e35:raccoon?0x343b36:color);
    if(rabbit&&front>0)part(x,back-h*.12,hz,w*.41,h*.79,l*.44,a.coat,-.12);
  }
  const graze=!p.reducedMotion&&(deer||stock)&&p.alert<.2&&move<.15?Math.max(0,Math.sin(p.time*.43+seed%15))*.40:0;
  const headY=back+h*.14+a.neck*.40-graze,headZ=-l*.50-a.neck*.42-p.attack*.05;
  part(0,back+h*.20-graze*.35,-l*.43,a.head[0]*.82,a.neck+.12,a.head[2]*.75,a.coat,-.29-graze*.8);
  const hx=turn*a.head[2],hy=headY+a.neck*.35,hz=headZ-a.head[2]*.25;
  part(hx,hy,hz,...a.head,a.coat,graze*.40,turn);
  const snout=(canine||deer||stock||pig||rodent||opossum)?a.head[2]*.55:a.head[2]*.26;
  part(hx,hy-a.head[1]*.18,hz-a.head[2]*.50,a.head[0]*.59,a.head[1]*.48,snout,opossum?a.light:canine?a.light:a.coat,graze*.40,turn);
  part(hx,hy-a.head[1]*.10,hz-a.head[2]*.48-snout*.49,a.head[0]*.42,a.head[1]*.22,.055,pig?a.dark:0x2a302c,0,turn);
  if(p.attack>.1&&canine){
    part(hx,hy-a.head[1]*.40-p.attack*.055,hz-a.head[2]*.51,a.head[0]*.56,.07,snout*.90,a.dark,-p.attack*.3);
    if(p.detail)for(const side of [-1,1])part(hx+side*a.head[0]*.21,hy-a.head[1]*.34,hz-a.head[2]*.62,.045,.075,.05,0xe8dfc7);
  }
  if(raccoon){part(hx,hy+a.head[1]*.03,hz-a.head[2]*.505,a.head[0]*.94,a.head[1]*.36,.02,a.dark);part(hx,hy+a.head[1]*.10,hz-a.head[2]*.52,.07,a.head[1]*.55,.025,a.light);}
  if(p.sick&&p.detail)part(hx,hy-a.head[1]*.32,hz-a.head[2]*.62,.11,.05,.08,0xd4d0b9);
  for(const side of [-1,1]){
    const ex=hx+side*a.head[0]*.32,ez=hz+a.head[2]*.15,floppy=s==='dog'&&seed%3!==0||s==='cow'||s==='cattle';
    if(floppy)part(ex+side*a.ear*.23,hy+a.head[1]*.30,ez,a.ear*.61,a.ear*1.38,a.ear*.51,a.dark,0,0,side*.50);
    else if(rodent||heavy||opossum)part(ex,hy+a.head[1]*.52,ez,a.ear,a.ear,a.ear*.38,opossum?0xb29483:a.coat,0,0,side*.22);
    else part(ex,hy+a.head[1]*.47+a.ear*.30,ez,a.ear*(rabbit?.38:.61),a.ear,a.ear*.40,a.coat,rabbit?.08+idle*.04:0,0,side*(deer?.65:.18),!rabbit);
    if(p.detail){
      part(hx+side*a.head[0]*.51,hy+a.head[1]*.08,hz-a.head[2]*.22,.026,.053,.064,0x202b27);
      if(rabbit||cat||canine)part(ex,hy+a.head[1]*.50+a.ear*.23,ez-a.ear*.21,a.ear*(rabbit?.19:.29),a.ear*.53,.016,0xa58e7a,0,0,side*.17,!rabbit);
    }
  }
  if(s==='dog'&&seed%3===0)part(0,back+h*.21,-l*.43,w*.80,.085,.16,coat(seed,[0x9b4536,0x476d73,0xb09656]));
  if(s==='goat')part(0,hy-a.head[1]*.60,hz-a.head[2]*.17,.13,.27,.15,a.dark,.23);
  if((deer&&seed%3!==0)||horned)for(const side of [-1,1]){
    const x=hx+side*a.head[0]*.27,y=hy+a.head[1]*.45,z=hz+a.head[2]*.19;
    if(s==='ram')for(let k=0;k<5;k++){const angle=-.7+k*.60;part(x+side*(.13+Math.sin(angle)*.15),y+Math.cos(angle)*.17,z+Math.sin(angle)*.14,.11,.15,.13,0xb5a17a,angle,0,side*.3);}
    else{
      part(x+side*.07,y+.20,z+.04,.07,deer?.48:.30,.085,0xb4a080,-.20,0,-side*.40);
      if(deer&&p.detail)for(let k=0;k<3;k++)part(x+side*(.11+k*.07),y+.19+k*.10,z-.05-k*.045,.055,.20,.055,0xcbb797,-.24,0,-side*.65);
    }
  }
  if(pig&&s!=='pig')for(const side of [-1,1])part(hx+side*a.head[0]*.36,hy-a.head[1]*.09,hz-a.head[2]*.57,.05,.18,.06,0xd5c8a9,-.5,0,-side*.25,true);
  const tailLift=cat?.27:skunk?.42:s==='squirrel'?.40:canine?.10:0;
  if(s==='beaver')part(0,.13,l*.50+.24,.29,.075,.47,0x544a3c,.12);
  else if(rabbit)part(0,back+h*.13,l*.55,.18,.16,.17,a.light);
  else if(a.tail>.24){
    const n=raccoon?6:cat||rodent||opossum?5:4;
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,wiggle=p.reducedMotion?0:Math.sin(p.time*(p.alert?3:1.7)+seed%21-t*1.9)*(cat?.12:canine?.09:.04)*(1-p.dead);
      const thick=raccoon?.23:skunk?.29:s==='fox'?.26:s==='wolf'?.24:s==='squirrel'?.22:cat?.07:rodent||opossum?.035:stock?.055:.13;
      const color=raccoon?(i%2?a.dark:a.light):s==='fox'&&i>n-2?a.light:skunk?(i%2?a.light:a.coat):opossum||s==='mouse'||s==='rat'?0xa38c7b:a.coat;
      part(wiggle,back+h*.10+Math.sin(t*2.0)*tailLift-t*(stock?.55:.09),l*.47+t*a.tail,thick*(1-t*.50),thick*(1-t*.35),a.tail/n*1.19,color,tailLift*.35,wiggle*.5);
    }
  }
  if(p.injured>.1&&p.blood)part(w*.505,back,-l*.15,.025,h*.28,l*.23,0x6e2830);
}
