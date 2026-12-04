import * as THREE from 'three';
import type { GameState, Vec2 } from '../core/types';
import { FRIDAY, fridayPhone } from '../friday-list';
import type { NightView, NightPropView } from '../core/night-work';
import { mercerAftermath, storyView } from '../core/people-like-us';
import { stormView } from '../core/act-vi';
import { actView } from '../core/act-v';
import { regionalView } from '../core/regional-campaign';
import { highView } from '../core/high-water';
import { freightStreetProps, rateView } from '../core/retaliation-rate';
import { nightView } from '../core/night-work';
import { nightAvailable } from '../core/night-director';
import { NIGHT_JOBS, type NightPropKind } from '../night-work';
import { createCharacterMesh, disposeModel, type StreetWardrobe } from './models';

const uniforms: Record<string, StreetWardrobe> = {
  'last-boat': 'slicker', 'red-tag': 'clinic', 'house-rule': 'fighter', 'carbon-copy': 'coat', 'dead-air': 'headphones',
  'night-audit': 'coat', 'short-count': 'apron', 'last-shift': 'overalls', 'white-glove': 'coat', 'cold-type': 'apron',
};
const complexion = [0xc59a7d, 0x9f6e52, 0xc28b6a, 0x895d48, 0xd6a984];
export function nightAppearance(job: string, name: string, local: boolean) {
  const seed = Array.from(name).reduce((value, char) => ((value * 31 + char.charCodeAt(0)) >>> 0), 0);
  const wardrobe = local || job === 'house-rule' ? uniforms[job] : job === 'last-shift' || job === 'cold-type' ? 'overalls' : 'coat';
  return { wardrobe, skin: complexion[seed % complexion.length] };
}
const costumes:Record<string,[number,StreetWardrobe,number]> = {
  Sel:[0x79506c,'coat',0xa67756], Nia:[0xa25e83,'coat',0x8a694e], Kit:[0xb49354,'overalls',0xb98b68],
  Reva:[0x6b8170,'overalls',0xa3795a], Ada:[0x78938a,'coat',0xbaa084], Vera:[0x787299,'coat',0xbd9476],
  Lou:[0xc49a55,'overalls',0xb88b6f], Door:[0x493c4f,'coat',0xae805e],
  Inez:[0x684f69,'coat',0xa77958], Artie:[0x77624e,'overalls',0xb68e70],
  Roz:[0x617c89,'coat',0x966e55], Luis:[0x718e88,'clinic',0xac8063],
  Saul:[0x404750,'coat',0xad8368], Victor:[0x48596a,'coat',0xd3ac8b], Evelyn:[0x694f56,'coat',0xb18b76], June:[0x8d8374,'coat',0xc49a78], Static:[0x536977,'headphones',0x9e785d],
  Mara:[0xbda16b,'coat',0xc59a7d], Kian:[0x70887e,'overalls',0xc59a7d],
};
export const storyCostume=(name:string)=>costumes[name.split(' ')[0]];

type Block = [x: number, y: number, z: number, width: number, height: number, depth: number, color: number, angle?: number];
const iron = 0x354044, steel = 0x909999, rubber = 0x26292b, paper = 0xd2c7ae;
const brass = 0xb68a4a, walnut = 0x806149, red = 0xaf4a43, ink = 0x34454a;

/** Keep the working parts on their real hinge, ram or switch pivot. */
function assemblies(kind: NightPropKind, enamel: number) {
  const base: Block[] = [], moving: Block[] = [];
  const pivot = new THREE.Vector3();
  switch (kind) {
    case 'palletjack':
      for(const x of [-1.22,0,1.22])base.push([x,.17,0,.19,.22,1.92,walnut]);
      for(const z of [-.8,-.4,0,.4,.8])base.push([0,.33,z,3.04,.12,.27,0xa7815f]);
      for(const x of [-.74,.74])for(const z of [-.47,.47])base.push([x,.81,z,1.38,.83,.85,0x9a744d],[x,1.24,z,1.42,.06,.89,0xaf9168],[x,.83,z+.435,.58,.27,.02,paper]);
      for(const x of [-.6,.6])base.push([x,.1,-.1,.16,.15,2.2,red],[x,.12,.61,.13,.18,.22,rubber]);
      base.push([0,.18,-1.05,1.45,.23,.28,red],[0,.64,-1.27,.1,.87,.12,steel],[0,1.1,-1.3,.66,.13,.13,rubber]);
      break;
    case 'provisionrack':
      for(const x of [-1.65,1.65])for(const z of [-1.95,1.95])base.push([x,.9,z,.11,1.8,.11,steel]);
      for(const y of [.17,1.06,1.78])base.push([0,y,0,3.6,.12,4.2,0x786e64]);
      for(const x of [-1,0,1])for(const z of [-1.45,-.48,.48,1.45])base.push([x,.52,z,.93,.6,.85,0x936e54]);
      break;
    case 'countersign':
      base.push([-.88,1.12,.12,.14,2.24,.15,walnut],[.88,1.12,.12,.14,2.24,.15,walnut],[0,2.16,.12,2.15,.16,.16,walnut]);
      moving.push([0,1.54,0,1.9,.77,.14,0x793e3d]);
      for(const x of [-.66,.66])moving.push([x,1.99,0,.04,.27,.04,steel]);
      break;
    case 'dispatchroom':
      base.push([0,.05,1.1,13,.1,7.6,0x727569],[0,1.22,-2.6,13,2.45,.30,0x989c85],[-6.35,.72,1.1,.28,1.44,7.6,0x868b7c],[6.35,.72,1.1,.28,1.44,7.6,0x868b7c]);
      for(const x of [-3.9,0,3.9])base.push([x,1.5,-2.37,2.9,1.15,.14,0x677a71],[x,1.5,-2.25,.06,1.15,.04,steel],[x,2.28,-2.28,2.4,.14,.12,paper]);
      break;
    case 'citymodel':
      base.push([0,.52,0,4.6,.95,3,walnut],[0,1.05,0,4.65,.14,3.05,0xc9bfa9],[0,1.15,-.5,4.4,.05,.35,0x769ba5]);
      for(const [x,z,h] of [[-1.6,.6,.28],[-.9,.6,.33],[-.21,.6,.3],[.7,.65,.9],[1.55,.6,1.12],[-1.2,-1,.45],[.8,-1,.55]])base.push([x,1.14+h/2,z,.51,h,.45,0xe4d9c0]);
      for(const x of [-1.7,-1,-.3,.4,1.1,1.8])base.push([x,1.29,0,.16,.27,.16,0x54735c]);
      break;
    case 'dinner':
      base.push([0,1.02,0,3.5,.14,1.8,0xf1e4ca]);
      for(const x of [-1.35,1.35])for(const z of [-.6,.6])base.push([x,.46,z,.15,.92,.15,walnut]);
      for(const x of [-1,0,1])base.push([x,1.13,.44,.50,.06,.4,paper],[x+.32,1.13,.42,.05,.04,.44,steel],[x+.26,1.27,-.22,.10,.32,.10,brass]);
      break;
    case 'carbon':
      base.push([0,.49,0,1.75,.98,1.12,walnut],[0,1.02,0,1.82,.09,1.18,0x705641],
        [-.13,1.09,0,.85,.04,.68,0x456585],[.02,1.13,.08,.82,.035,.65,paper],[.56,1.14,.16,.06,.055,.56,ink]);
      for(const z of [-.12,.0,.13])base.push([-.05,1.156,z,.53,.012,.018,0x68646b]);
      break;
    case 'broadcastcase':
      base.push([0,.35,0,1.3,.62,.88,0x454a48],[0,.69,0,1.34,.12,.92,0x737471],[0,.82,0,.43,.14,.12,rubber]);
      for(const x of [-.46,.46])base.push([x,.52,.45,.12,.29,.06,brass]);
      break;
    case 'shutter':
      for (const x of [-1.52, 1.52]) base.push([x, 1.4, 0, .19, 2.8, .32, iron], [x, .14, 0, .43, .25, .58, steel]);
      base.push([0, 2.79, 0, 3.35, .42, .62, enamel], [.98, 2.79, .32, .5, .11, .03, paper]);
      pivot.y = 2.56;
      for (let i = 0; i < 9; i++) moving.push([0, -.17 - i * .25, 0, 2.88, .24, i % 2 ? .20 : .24, i % 2 ? 0x788080 : 0x657074]);
      moving.push([0, -2.38, .02, 2.95, .15, .3, iron], [0, -2.13, .13, .59, .09, .08, rubber]);
      break;
    case 'cashbox':
      base.push([0, .16, 0, 1.52, .26, .99, walnut], [0, .41, 0, 1.24, .36, .79, enamel], [0, .42, .42, .42, .10, .06, brass]);
      pivot.set(0, .56, -.39);
      moving.push([0, .045, .41, 1.32, .12, .88, iron], [0, .15, .39, .37, .09, .10, brass]);
      for (const x of [-.29, .24]) base.push([x, .6, -.04, .42, .09, .52, 0xaeb198], [x, .655, -.04, .105, .025, .53, paper]);
      break;
    case 'stretcher':
      for (const x of [-.47, .47]) for (const z of [-.88, .88]) base.push([x, .17, z, .21, .29, .21, rubber], [x, .47, z, .1, .45, .1, steel]);
      for (const x of [-.54, .54]) base.push([x, .89, 0, .085, .09, 2.55, steel], [x, .72, 0, .075, .08, 1.95, iron]);
      base.push([0, .82, 0, 1.1, .15, 2.34, 0xc8a05b], [0, .99, 0, .99, .19, 1.97, 0x73918a], [0, 1.12, -.71, .77, .12, .43, paper]);
      moving.push([0, 1.15, .12, .81, .16, 1.1, enamel], [0, 1.24, -.36, .46, .23, .42, 0xb99579]);
      for (const z of [-.18, .48]) moving.push([0, 1.244, z, .85, .05, .12, ink]);
      break;
    case 'crate':
      for (const x of [-.67, 0, .67]) base.push([x, .13, 0, .26, .23, 1.58, walnut]);
      base.push([0, .64, 0, 1.73, .83, 1.36, 0x8a765c], [.25, .66, .696, .52, .32, .034, paper]);
      for (const x of [-.68, .68]) base.push([x, .67, 0, .105, .88, 1.43, iron]);
      pivot.set(0, 1.08, -.68);
      for (let i = 0; i < 4; i++) moving.push([-.67 + i * .445, .03, .68, .42, .14, 1.43, i % 2 ? 0x9d8769 : 0x937b59]);
      for (const x of [-.68, .68]) moving.push([x, .13, .68, .11, .06, 1.45, enamel]);
      break;
    case 'bell':
      base.push([0, .13, 0, 1.2, .2, .93, iron], [0, .74, 0, .2, 1.15, .2, enamel], [0, 1.33, 0, .92, .13, .79, walnut],
        [0, 1.50, -.06, .44, .28, .41, brass], [0, 1.39, -.06, .59, .11, .55, brass], [0, 1.69, -.06, .13, .12, .13, steel]);
      pivot.set(.27, 1.39, .23); moving.push([0, .25, 0, .075, .54, .075, iron], [0, .54, 0, .15, .14, .15, walnut]);
      break;
    case 'console':
      base.push([0, .12, 0, 1.48, .19, .92, iron], [0, .65, 0, 1.26, .95, .71, enamel],
        [0, 1.19, -.06, 1.38, .45, .64, iron], [-.22, 1.29, .28, .69, .25, .045, 0x80b6a5],
        [.42, 1.29, .27, .26, .23, .045, rubber], [0, .65, .369, .82, .45, .024, steel], [0, 1.005, .40, 1.4, .12, .4, steel]);
      for (let i = 0; i < 4; i++) base.push([-.38 + i * .18, 1.09, .41, .12, .05, .12, i === 3 ? red : paper]);
      pivot.set(.43, 1.06, .42); moving.push([0, .13, 0, .065, .28, .065, iron], [0, .29, 0, .14, .09, .14, red]);
      break;
    case 'tape':
      base.push([0, .18, 0, 1.4, .27, 1.06, walnut], [0, .67, -.05, 1.26, .82, .39, ink], [0, .68, .16, 1.14, .67, .05, steel],
        [0, .46, .22, .46, .16, .07, rubber], [-.35, .91, .24, .44, .45, .11, rubber], [-.35, .91, .302, .14, .15, .025, paper], [0, .35, .33, 1.06, .16, .48, iron]);
      for (let i = 0; i < 5; i++) base.push([-.39 + i * .19, .46, .35, .14, .052, .18, i === 0 ? red : paper]);
      pivot.set(.31, .91, .24);
      moving.push([0, 0, 0, .47, .47, .12, iron], [0, 0, .073, .09, .42, .025, paper], [0, 0, .075, .42, .09, .025, paper], [0, 0, .093, .13, .13, .02, brass]);
      break;
    case 'press':
      base.push([0, .19, 0, 2.0, .32, 1.29, iron], [0, .65, 0, 1.88, .66, 1.19, enamel], [0, 1.05, .07, 2.13, .16, 1.4, steel],
        [-.77, 1.69, -.32, .3, 1.25, .36, iron], [.77, 1.69, -.32, .3, 1.25, .36, iron], [0, 2.31, -.21, 1.96, .36, .68, enamel],
        [.69, 1.24, .49, .24, .24, .21, red], [-.29, 1.16, .29, .68, .08, .62, paper]);
      pivot.y = 1.7; moving.push([0, .24, 0, .33, .78, .33, steel], [0, -.13, .04, 1.26, .2, .78, iron]);
      break;
    case 'locker':
      base.push([0, .18, 0, 1.38, .23, .85, iron], [0, 1.15, -.12, 1.26, 1.79, .56, iron]);
      pivot.set(-.59, 1.18, .2);
      moving.push([.59, 0, 0, 1.15, 1.72, .1, enamel], [.94, .03, .09, .09, .26, .09, brass], [.31, .55, .06, .36, .17, .024, paper]);
      for (let i = 0; i < 3; i++) moving.push([.53, -.46 - i * .09, .07, .61, .041, .025, iron]);
      break;
    case 'gate':
      base.push([-1.60, .19, 0, .68, .31, .72, iron], [-1.60, .72, 0, .43, 1.12, .43, enamel],
        [-1.6, 1.32, 0, .57, .28, .53, iron], [1.67, .52, 0, .15, 1.01, .21, steel]);
      pivot.set(-1.57, 1.33, 0); moving.push([1.57, 0, 0, 3.44, .22, .23, paper]);
      for (let i = 0; i < 5; i++) moving.push([.20 + i * .61, 0, 0, .28, .23, .25, red, .2]);
      break;
    case 'phone':
      base.push([0, .13, 0, 1.06, .19, .77, iron], [0, .70, 0, .23, 1.13, .25, steel], [0, 1.66, -.06, .93, 1.16, .46, enamel],
        [0, 2.31, 0, 1.16, .15, .85, steel], [0, 1.72, .184, .7, .76, .06, iron], [.18, 1.86, .225, .33, .14, .022, paper]);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) base.push([.04 + i * .1, 1.68 - j * .1, .243, .061, .051, .036, steel]);
      pivot.set(-.24, 1.66, .28); moving.push([0, 0, 0, .12, .48, .12, rubber], [0, .24, 0, .20, .13, .19, rubber], [0, -.23, 0, .20, .13, .19, rubber]);
      break;
    case 'chair':
      // A single damp apron, folded once over the back of an empty diner chair.
      for(const x of [-.47,.47]) for(const z of [-.4,.4]) base.push([x,.52,z,.13,1.04,.13,walnut]);
      base.push([0,1.02,0,1.12,.17,1.04,0x70483e],[-.47,1.52,-.4,.14,1.23,.14,walnut],[.47,1.52,-.4,.14,1.23,.14,walnut],
        [0,1.91,-.4,1.09,.42,.14,walnut],[-.02,1.85,-.30,.72,.65,.14,0xe0d7c1],[-.02,1.65,-.21,.73,.085,.04,0x9caaa3],[-.32,1.39,-.23,.08,.4,.05,paper]);
      break;
    case 'coatrack':
      for(const x of [-1.18,1.18]) base.push([x,.12,0,.42,.19,.83,iron],[x,1.20,0,.105,2.31,.13,steel]);
      base.push([0,2.34,0,2.55,.105,.14,brass]);
      for(const [x,color] of [[-.65,0x344f53],[.02,0x754247],[.64,0x283442]]) base.push(
        [x,2.17,0,.07,.26,.07,brass],[x,1.93,0,.65,.20,.35,color],[x,1.25,0,.48,1.22,.29,color],[x-.26,1.55,.015,.14,.58,.25,color,.12],
        [x+.25,1.55,.015,.14,.58,.25,color,-.12],[x+.08,1.12,.18,.045,.63,.035,iron]);
      break;
    case 'griddle':
      base.push([0,.89,0,2.85,1.05,1.24,0x6d9292],[0,1.49,0,3.14,.15,1.48,steel],[-.35,1.61,0,1.49,.12,.91,iron],
        [.96,1.86,0,.36,.65,.34,rubber],[.96,2.23,0,.29,.08,.27,steel],[0,2.95,0,3.39,.19,1.67,0xad4c4e]);
      for(const x of [-1.27,1.27]) {base.push([x,2.2,-.52,.08,1.54,.09,steel],[x,.37,0,.42,.58,.53,rubber]);}
      for(let i=0;i<7;i++)base.push([-1.4+i*.46,2.79,.78,.44,.24,.12,i%2?paper:0xb66059]);
      break;
    case 'invoice': case 'cups': case 'keytray': case 'bellcard': case 'wheelcard': case 'anchorcard':
      for(const x of [-.74,.74]) for(const z of [-.4,.4]) base.push([x,.51,z,.10,.99,.10,iron]);
      base.push([0,1.03,0,1.87,.15,1.14,walnut]);
      if(kind==='cups') {
        for(const x of [-.39,.45]) base.push([x,1.13,0,.48,.05,.45,paper],[x,1.29,0,.29,.28,.29,0xe4dac1],[x,1.44,0,.21,.018,.21,x<0?0x674e3d:0x382921],[x+.18,1.29,0,.10,.11,.11,paper]);
      } else if(kind==='keytray') {
        base.push([0,1.14,0,.97,.06,.6,iron],[-.08,1.20,0,.45,.07,.12,brass],[-.33,1.20,0,.19,.07,.24,brass],[.15,1.20,.08,.09,.07,.19,brass],[.25,1.21,-.03,.3,.045,.06,0x5989bd]);
      } else if(kind==='invoice') {
        base.push([0,1.14,0,.78,.07,.83,paper],[0,1.183,-.23,.57,.018,.065,ink],[0,1.183,.02,.42,.02,.045,ink],[.19,1.184,.23,.2,.021,.16,red]);
      } else {
        base.push([0,1.78,-.12,1.31,1.32,.12,paper],[-.49,1.4,-.03,.13,.12,.04,red]);
        const mark=(x:number,y:number,w:number,h:number,angle=0)=>base.push([x,y,-.022,w,h,.11,ink,angle]);
        if(kind==='bellcard'){mark(0,1.91,.44,.45);mark(0,1.69,.69,.11);mark(0,1.59,.13,.12);mark(0,2.17,.11,.11);}
        else if(kind==='anchorcard'){mark(0,1.88,.11,.70);mark(0,2.1,.39,.10);mark(-.19,1.6,.43,.11,-.55);mark(.19,1.6,.43,.11,.55);}
        else for(let i=0;i<8;i++) {const a=i*Math.PI/4;mark(Math.cos(a)*.29,1.85+Math.sin(a)*.29,.13,.27,a);}
      }
      break;
    case 'lamp':
      for (const angle of [-.7, .7]) base.push([.38 * Math.sin(angle), .32, .22, .10, .74, .13, iron, angle]);
      base.push([0, .27, -.28, .13, .49, .67, iron], [0, 1.15, 0, .12, 1.63, .12, steel], [0, 2.0, 0, 1.21, .11, .18, enamel]);
      for (const x of [-.39, .39]) { base.push([x, 2.25, 0, .68, .52, .38, iron]); moving.push([x, 2.25, .20, .53, .38, .03, 0xffd28a]); }
      break;
  }
  return { base, moving, pivot };
}

function advanceProp(kind: NightPropKind, part: THREE.Group, spent: number, seconds: number, reduced: boolean, restHeight: number) {
  switch (kind) {
    case 'shutter': part.scale.y = 1 - .90 * spent; break;
    case 'cashbox': case 'crate': part.rotation.x = -1.40 * spent; break;
    case 'locker': part.rotation.y = -1.4 * spent; break;
    case 'gate': part.rotation.z = 1.37 * spent; break;
    case 'tape': part.rotation.z = reduced ? 0 : -seconds * 2.4 * (1 - spent); break;
    case 'bell': part.rotation.z = -.95 * spent; break;
    case 'console': part.rotation.x = .5 - spent; break;
    case 'press': part.position.y = restHeight - (restHeight > 1.4 ? .45 : .05) * spent; break;
    case 'lamp': case 'stretcher': part.visible = spent < .6; break;
    case 'phone': part.rotation.z = .4 * spent; break;
  }
}

export function createNightProps(scene: THREE.Scene, story = false) {
  const unit = new THREE.BoxGeometry(), painted = new THREE.MeshStandardMaterial({ roughness: .72, metalness: .20 });
  const colors = new THREE.Color(), transform = new THREE.Object3D();
  const root = new THREE.Group(); root.name = story ? 'people-like-us' : 'night-work'; scene.add(root);
  function blocks(pieces: Block[], owner: THREE.Group) {
    if (!pieces.length) return;
    const mesh = new THREE.InstancedMesh(unit, painted, pieces.length);
    pieces.forEach(([x, y, z, w, h, d, color, angle = 0], i) => {
      transform.position.set(x, y, z); transform.scale.set(w, h, d); transform.rotation.set(0, 0, angle); transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix); mesh.setColorAt(i, colors.setHex(color));
    });
    mesh.castShadow = mesh.receiveShadow = true; owner.add(mesh);
  }
  function build(kind: NightPropKind, accent: number, id: string, label: string, job: string) {
    const group = new THREE.Group(), moving = new THREE.Group(), model = assemblies(kind, accent);
    if(kind==='citymodel'){
      if(id==='hw-block'){
        model.base=model.base.filter(piece=>piece[1]<1.14);
        for(const x of [-1.55,-.52,.52,1.55])for(const z of [-.79,.62]){
          model.base.push([x,1.41,z,.70,.56,.54,0x995c47],[x,1.72,z,.77,.09,.62,0x545955]);
          for(const pane of [-.18,.18])model.base.push([x+pane,1.49,z+.28,.1,.13,.025,paper]);
        }
      }
      model.base.push([0,1.15,.08,4.48,.025,.18,0x696c66],[-1.08,1.15,0,.18,.025,2.85,0x696c66]);
    }
    if (job === 'dead-air' && id === 'mic') {
      model.base = [[0, .15, 0, .94, .16, .69, iron], [0, .97, 0, .087, 1.55, .087, steel], [.21, 1.76, 0, .59, .078, .085, steel, .23],
      [.52, 1.84, 0, .34, .22, .23, iron, .2], [.69, 1.88, 0, .12, .23, .25, steel, .2], [0, .25, .41, .08, .22, .10, rubber],
      [.31, .074, .57, .67, .05, .065, rubber], [.58, .075, .35, .065, .05, .46, rubber], [.86, .075, .15, .56, .05, .067, rubber]];
      model.pivot.set(0, 0, 0); model.moving = [[.45, 1.96, .08, .08, .04, .04, red]];
    }
    if (job === 'last-shift' && id === 'clock') {
      model.base = [[0, .16, 0, .94, .23, .75, iron], [0, .76, 0, .24, 1.09, .26, steel], [0, 1.52, 0, .85, .69, .53, ink],
      [0, 1.62, .275, .58, .32, .03, paper], [0, 1.40, .28, .42, .04, .025, rubber], [.58, 1.35, -.02, .24, .4, .32, walnut]];
      for (let i = 0; i < 3; i++) model.base.push([.58, 1.49 + i * .048, -.10 + i * .067, .18, .16, .04, paper]);
      model.pivot.set(0, 1.62, .31); model.moving = [[.072, .045, 0, .19, .031, .02, iron, .5]];
    }
    if (job === 'carbon-copy' && id === 'deposit') {
      model.base = [[0, .18, 0, 1.37, .23, .96, steel], [0, 1.04, 0, 1.17, 1.55, .78, ink], [0, 1.85, .01, 1.35, .19, .89, steel],
      [0, 1.5, .4, .75, .17, .04, rubber], [0, 1.34, .43, .89, .13, .19, steel], [0, .84, .41, .91, .57, .06, iron], [.32, .86, .49, .07, .17, .09, brass]];
      model.moving = []; model.pivot.set(0, 0, 0);
    }
    if (kind === 'press' && (job === 'carbon-copy' || job === 'short-count')) {
      // Portable claim desks carry an ink pad, carbon pad and hand stamp.
      model.base = [[0,.89,0,1.79,.16,1.04,walnut],[0,.65,-.42,1.56,.34,.085,iron],
        [-.36,1.01,.02,.71,.08,.77,paper],[-.36,1.065,-.20,.49,.018,.074,ink],
        [-.43,1.065,-.04,.36,.018,.036,ink],[.47,1.025,-.12,.44,.10,.31,iron],[.47,1.08,-.12,.34,.025,.23,0x4e3654]];
      for(const x of [-.70,.70]) for(const z of [-.37,.37]) model.base.push([x,.44,z,.105,.83,.105,steel]);
      if (id==='forty') model.base.push([-.35,1.06,.25,.69,.031,.16,0xba6b70]);
      model.pivot.set(.24,1.03,.22);
      model.moving = [[0,.035,0,.39,.071,.23,iron],[0,.16,0,.13,.20,.13,brass],[0,.29,0,.23,.10,.18,walnut]];
    }
    if (job === 'house-rule' && id === 'bell') {
      // Scuffed chalk on the pavement leaves a clear, walkable fighting square.
      for (const z of [-1.8,4.2]) {
        model.base.push([6,.083,z,13,.019,.083,0xb1aaa0]);
        for (const x of [-.49,12.5]) model.base.push([x,.083,z>0?3.48:-1.09,.086,.019,1.45,0xcfc4aa]);
      }
      for (const x of [1.8,10.1]) model.base.push([x,.085,-1.53,.9,.02,.14,x<4?red:0x5e849d]);
      for (const x of [-.91, -.42]) for (const z of [-.15, .36]) model.base.push([x, .33, z, .08, .63, .08, steel]);
      model.base.push([-.66, .68, .09, .78, .11, .68, 0x655146], [-.72, .76, .17, .53, .08, .34, paper], [-.91, .63, .15, .10, .22, .35, paper]);
    }
    if (job === 'red-tag' && kind === 'crate') {
      const ink = id === 'blue' ? 0x528bd0 : 0xc73f36;
      model.moving.push([.3, .17, .84, .28, .035, .59, ink], [.3, .173, .57, .10, .046, .12, paper]);
    }
    if (job === 'red-tag' && kind === 'stretcher') {
      model.moving = [[0, 1.17, .04, .8, .2, .68, 0xb0c0b7], [0, 1.28, .03, .20, .025, .67, red]];
    }
    if (job === 'white-glove' && id === 'case') {
      model.base.push([0, .89, .17, .93, .64, .10, 0x532d43]);
      for (let i = 0; i < 8; i++) model.base.push([-.27 + i * .079, .71 + .08 * Math.abs(i - 3.5), .248, .082, .083, .068, 0xe8dfbc]);
    }
    if (job === 'short-count' && kind === 'cashbox') {
      for (const piece of model.base) piece[1] += .70;
      model.pivot.y += .70;
      model.base.push([0,.71,0,2.2,.13,1.19,walnut],[0,.26,-.51,1.91,.075,.09,steel]);
      for(const x of [-.89,.89]) for(const z of [-.43,.43]) model.base.push([x,.34,z,.11,.68,.11,iron]);
      model.base.push([-.88,.82,.06,.32,.05,.44,paper]);
      model.moving.push([-.24, .121, .46, .37, .03, .48, paper], [-.24, .142, .43, .22, .014, .03, ink]);
      for (let i = 0; i < 4; i++) model.base.push([.27 + (i % 2) * .16, 1.34, -.21 + Math.floor(i / 2) * .14, .13, .055, .13, brass]);
    }
    if (job==='red-tag' && id==='cart') {
      for(const x of [-1.93,-.86]) for(const z of [-.52,.52]) model.base.push([x,.41,z,.1,.82,.1,steel]);
      model.base.push([-1.39,.87,0,1.39,.12,1.37,steel],[-1.6,1.0,.03,.68,.16,.68,paper],
        [-1.05,1.12,-.19,.23,.42,.23,0xa5b8a2],[-1.05,1.37,-.19,.18,.10,.18,paper],
        [-1.59,1.11,.04,.40,.04,.11,red],[-1.59,1.12,.04,.11,.04,.40,red]);
    }
    if (job === 'cold-type' && id === 'rack') {
      model.moving = [];
      for (let i = 0; i < 4; i++) model.base.push([-.29 + (i % 2) * .6, 1.16 + Math.floor(i / 2) * .09, .02, .57, .10, .77, paper]);
      model.base.push([.31, 1.315, -.15, .43, .018, .11, ink], [-.29, 1.315, .10, .34, .018, .25, ink]);
    }
    if (job === 'cold-type' && id === 'platen') {
      model.base.push([0, 1.18, .36, .75, .035, .81, paper], [-.15, 1.205, .21, .27, .018, .15, ink]);
      moving.name = 'platen';
    }
    group.name = kind; moving.position.copy(model.pivot); group.add(moving);
    if(kind==='provisionrack'&&id==='market-rack-0'){
      for(const x of [.08,3.42])model.base.push([x,.015,8.72,.075,.026,7.05,paper]);
      model.base.push([1.75,.017,12.22,3.42,.03,.075,paper]);
    }
    if(kind==='countersign'){
      const canvas=document.createElement('canvas');canvas.width=384;canvas.height=144;
      const pen=canvas.getContext('2d')!;pen.fillStyle='#773d39';pen.fillRect(0,0,384,144);
      pen.strokeStyle='#ded3b9';pen.lineWidth=4;pen.strokeRect(7,7,370,130);
      pen.fillStyle='#f7efdb';pen.textAlign='center';pen.font='bold 54px Georgia';pen.fillText('MERCER’S',192,63);
      pen.font='bold 40px Arial';pen.fillText('NIGHT COUNTER',192,118);
      const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
      const face=new THREE.Mesh(new THREE.PlaneGeometry(1.85,.72),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
      face.name='counter lettering';face.position.set(0,1.54,.078);moving.add(face);
      if(id==='counterSign'){moving.position.y=-.93;moving.rotation.z=-.12;}
    }
    if(kind==='citymodel'){
      for(const x of [-2.27,2.27])for(const z of [-1.48,1.48])model.base.push([x,1.71,z,.045,1.13,.045,steel]);
      for(const z of [-1.48,1.48])model.base.push([0,2.28,z,4.58,.04,.045,steel]);
      const glass=new THREE.Mesh(unit,new THREE.MeshStandardMaterial({color:0xbad4ce,transparent:true,opacity:.13,depthWrite:false,roughness:.16}));
      glass.name='exhibition glass';glass.position.set(0,1.71,0);glass.scale.set(4.55,1.14,2.96);group.add(glass);
    }
    blocks(model.base, group); blocks(model.moving, moving);
    const costume = nightAppearance(job, label, true);
    const lead = story ? storyCostume(label) : undefined;
    const patient = job === 'm11' && kind === 'stretcher';
    const variant = job === 'm11' && label === 'Mara' ? 'mara' : job === 'm11' && label === 'Kian' ? 'worker' : 'civilian';
    const person = patient ? createCharacterMesh(0x667b7b, 'worker') : kind === 'contact'
      ? createCharacterMesh(lead?.[0] ?? accent, variant, variant === 'civilian' ? lead?.[1] ?? costume.wardrobe : undefined, lead?.[2] ?? costume.skin) : undefined;
    if (person) {
      if (patient) {
        person.rotation.x = -Math.PI / 2;
        person.position.set(0, 1.33, .92);
      }
      group.add(person);
    }
    const circles: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[] = [];
    if(kind==='citymodel'){
      if(id==='hw-block'){
        model.base=model.base.filter(piece=>piece[1]<1.14);
        for(const x of [-1.55,-.52,.52,1.55])for(const z of [-.79,.62]){
          model.base.push([x,1.41,z,.70,.56,.54,0x995c47],[x,1.72,z,.77,.09,.62,0x545955]);
          for(const pane of [-.18,.18])model.base.push([x+pane,1.49,z+.28,.1,.13,.025,paper]);
        }
      }
      model.base.push([0,1.15,.08,4.48,.025,.18,0x696c66],[-1.08,1.15,0,.18,.025,2.85,0x696c66]);
    }
    if (job === 'dead-air' && id === 'mic') {
      for (const [radius, color] of [[4.4, 0xe98665], [8, 0x98ccb9]]) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(radius - .08, radius, 60), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .54, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2; ring.position.y = .10; group.add(ring); circles.push(ring);
      }
    }
    root.add(group);
    return { group, moving, person, kind, circles, restHeight:model.pivot.y, amount: 0 };
  }
  const live = new Map<string, ReturnType<typeof build>>();
  let sceneId: string | undefined, aftermath = 0;
  function remove(key: string) {
    const prop = live.get(key)!; if (prop.person) disposeModel(prop.person);
    prop.group.traverse(child => { if (child instanceof THREE.InstancedMesh) child.dispose(); else if(child instanceof THREE.Mesh && child.name==='exhibition glass')child.material.dispose(); });
    const lettering=prop.group.getObjectByName('counter lettering');
    if(lettering instanceof THREE.Mesh){lettering.material.map.dispose();lettering.material.dispose();lettering.geometry.dispose();}
    for (const ring of prop.circles) { ring.geometry.dispose(); ring.material.dispose(); }
    prop.group.removeFromParent(); live.delete(key);
  }
  function clear() {
    for (const key of live.keys()) remove(key);
    if (painted.transparent) painted.needsUpdate = true;
    painted.opacity = 1; painted.transparent = false; painted.depthWrite = true;
    sceneId = undefined; aftermath = 0;
  }
  return {
    clear,
    update(state: GameState, focus: Vec2, title: boolean, reduced: boolean, dt: number) {
      const chapter = story && !title ? storyView(state) : null;
      const dock = story && !title ? rateView(state) : null;
      const high=story && !title ? highView(state):null;
      const regional = story && !title ? stormView(state)??actView(state)??regionalView(state) : null;
      let encounter = regional ?? high ?? (dock && chapter ? {...dock, props:[...dock.props,...chapter.props]} :
        dock ?? chapter ?? (!title && !story && (state.night.active || nightAvailable(state)) ? nightView(state) : null));
      if(story && state.regional?.beat==='done' && encounter){
        const surroundings=freightStreetProps(dock,high).map(prop=>prop.label==='Reva'&&prop.id.startsWith('m11-clinic-')
          ? {...prop,label:'Night nurse'} : prop);
        encounter={...encounter,props:[...surroundings,...(regional?.props??[])]};
      }
      if(story&&!title&&encounter&&(regional||high)&&state.story.mercer==='moved'){
        const market=mercerAftermath(state).filter(item=>!encounter!.props.some(prop=>prop.id===item.id));
        if(market.length)encounter={...encounter,props:[...encounter.props,...market]};
      }
      if(story&&!title&&state.campaign.m03Complete&&!state.city.freeRoam){
        const f=state.friday,props:NightPropView[]=[];
        const prop=(id:string,kind:NightPropKind,label:string,point:Vec2,target=false)=>props.push({id:'friday-'+id,kind,label,...point,status:target?'target':'idle'});
        if(!f||f.stage==='offer')prop('phone','phone','Mercer’s receiver',fridayPhone(state));
        if(f&&f.stage!=='offer'&&(!state.regional||f.stage!=='done')){
          if(f.stage==='travel'){
            const lift=state.vehicles.find(v=>v.id===FRIDAY.lift.id)??f.lift;
            props.push({id:'friday-roz-seated',kind:'contact',label:'Roz Harker',x:lift.x-Math.sin(lift.heading)*.55,z:lift.z+Math.cos(lift.heading)*.55,status:'target',seated:true,seatHeight:1});
          }else prop('roz','contact','Roz Harker',FRIDAY.roz);
          prop('hand','contact',f.payee==='worker'||f.iouPaid?'Early-shift docker':'Fourth worker',FRIDAY.worker,f.stage==='settle');
          prop('wages','invoice',f.payee==='roz'&&!f.iouPaid?'Signed IOU':'Fourth pay envelope',FRIDAY.desk,f.stage==='settle');
          if(f.payee)prop('key','keytray','Dispatch key and practice slip',FRIDAY.practiceCard);
        }
        if(props.length){
          const base:NightView=encounter??{id:'friday-list',title:'Friday List',phase:'Freight shift',accent:0x986d70,progress:0,props:[]};
          encounter={...base,props:[...base.props,...props]};
        }
      }
      if (!encounter) {
        if (!title && sceneId && state.night.completed[sceneId] && live.size && aftermath < 1.85) {
          aftermath += dt;
          for (const prop of live.values()) {
            for (const ring of prop.circles) ring.visible = false;
          }
          const opacity = 1 - THREE.MathUtils.smoothstep(aftermath,.65,1.85);
          if (opacity < 1) {
            if (!painted.transparent) painted.needsUpdate = true;
            painted.transparent = true; painted.depthWrite = false; painted.opacity = opacity;
          }
        } else if (sceneId) clear();
        return;
      }
      if (sceneId !== encounter.id || aftermath > 0) clear();
      sceneId = encounter.id;
      const visible = new Set<string>();
      const run = state.night.active;
      const stage = run && NIGHT_JOBS.find(job => job.id === run.id)?.stages[run.stage];
      for (const item of encounter.props) {
        const distance = Math.hypot(item.x - focus.x, item.z - focus.z);
        if (distance > 85) continue;
        const key = encounter.id + '/' + item.id; visible.add(key);
        let prop = live.get(key);
        if (!prop) { prop = build(item.kind, encounter.accent, item.id, item.label, encounter.id); live.set(key, prop); }
        const caseInHand = stage?.cargo === item.id && run?.carrying;
        prop.group.position.set(item.x, caseInHand ? .69 : .13, item.z);
        if (stage?.cargo === item.id) {
          prop.group.scale.setScalar(.60);
          prop.group.rotation.y = caseInHand ? -state.player.heading : 0;
        }
        if(prop.person&&item.kind==='contact'){
          if(item.seated){
            prop.person.rotation.y=Math.PI;prop.person.position.y=item.seatHeight??-.34;
            for(const limb of ['left-leg','right-leg','left-arm','right-arm']){
              const joint=prop.person.getObjectByName(limb);if(joint)joint.rotation.x=limb.endsWith('leg')?1.1:.45;
            }
          }else prop.person.rotation.y=Math.atan2(item.x-focus.x,item.z-focus.z);
        }
        let spent = item.progress ?? (item.status === 'spent' ? 1 : 0);
        for (const ring of prop.circles) ring.visible = stage?.action === 'broadcast';
        if (run && item.status === 'target') {
          if (item.kind === 'gate' && stage?.action === 'gate') spent = run.work;
          if (item.kind === 'shutter' && stage?.strokes) spent = run.work / stage.strokes;
          if (item.kind === 'press' && stage?.action === 'pulse' && run.strokeAt >= 0) {
            spent = Math.max(0, 1 - (run.stageTime - run.strokeAt) * 2.1);
          }
        }
        prop.amount = reduced ? spent : THREE.MathUtils.damp(prop.amount, spent, 9, dt);
        advanceProp(prop.kind, prop.moving, prop.amount, state.time, reduced,prop.restHeight);
      }
      for (const key of live.keys()) if (!visible.has(key)) remove(key);
    },
    dispose() {
      for (const key of live.keys()) remove(key);
      unit.dispose(); painted.dispose(); root.removeFromParent();
    },
  };
}
