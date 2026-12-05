import * as THREE from 'three';
import { CLOTHING_STORES } from '../clothing-stores';
import type { Vec2 } from '../core/types';
import { WEAPON_STORES } from '../weapon-stores';
import type { CityUniforms } from './city-surfaces';
import { sampleDistrictIrradiance } from './district-irradiance';
import type { TreeSite } from './seasonal-trees';
import { sampleWeatherMap } from './weather-map';

// Shop collision describes walls and furniture, not the continuous roof. These
// shelters also cover the county branches outside the city's baked weather grid.
const retailRoofs = [
  ...WEAPON_STORES.map(store => ({ ...store.footprint, position: store.position, height: 5.165 })),
  ...CLOTHING_STORES.map(store => ({ ...store.footprint, position: store.position, height: 5.275 })),
];

const fieldVertex = `
  uniform vec2 anchor, span;
  uniform float clock, wind, pixelScale, amount;
  uniform vec4 retailRoofBounds[${retailRoofs.length}];
  uniform vec2 retailRoofState[${retailRoofs.length}];
  ${sampleWeatherMap}
  ${sampleDistrictIrradiance}
  varying vec3 scatter;
  vec3 field(vec3 seed,float speed,float lean,float flutter) {
    float y=mod(seed.y-clock*speed,49.), fall=49.-y;
    float phase=clock*.88+seed.x*.61;
    vec2 travel=vec2(1.,.29)*(fall*lean+sin(phase*.61)*flutter)
        +vec2(cos(phase),sin(phase))*flutter;
    vec2 xz=mod(seed.xz*(span/225.)+travel-anchor+span*.5,span)-span*.5+anchor;
    return vec3(xz.x,y,xz.y);
  }
  float exposure(vec3 p) {
    float roof=roofHeight(weatherSite(p.xz));
    // A cutaway is a camera convention, not an opening in the roof. Suppress
    // overhead drops which would project onto its exposed floor as indoor rain.
    vec3 towardCamera=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
    vec2 floorPoint=p.xz-towardCamera.xz*max(0.,p.y-.15)/max(.01,towardCamera.y);
    for(int i=0;i<${retailRoofs.length};i++) {
      vec4 bounds=retailRoofBounds[i];
      if(abs(p.x-bounds.x)<=bounds.z && abs(p.z-bounds.y)<=bounds.w)
        roof=max(roof,retailRoofState[i].x+.55);
      if(retailRoofState[i].y>.5 && abs(floorPoint.x-bounds.x)<bounds.z-.25
          && abs(floorPoint.y-bounds.y)<bounds.w-.25) return 0.;
    }
    // These annexes use cutaway roofs so the player can see inside. Suppress weather projected through them.
    vec2 ground=p.xz+vec2(0.,-.38)*p.y;
    if(all(lessThan(abs(ground-vec2(-280.,42.)),vec2(10.7,9.9)))||
       all(lessThan(abs(ground-vec2(360.,-579.)),vec2(7.7,9.9))))return 0.;
    return smoothstep(-.55,.65,p.y-roof)*smoothstep(0.,.65,p.y);
  }
  void lightDrop(vec3 p,vec3 sky) {
    vec3 lamps=districtIrradiance(p,vec3(0.)).rgb;
    scatter=sky+min(lamps,vec3(2.))*1.45;
  }`;

/** Static, world-anchored seeds. Only uniforms and draw ranges change during play. */
export class Precipitation {
  readonly root = new THREE.Group();
  private readonly field = { anchor: { value: new THREE.Vector2() }, clock: { value: 0 }, wind: { value: .5 },
    span: { value: new THREE.Vector2(350, 290) }, pixelScale: { value: 7 }, amount: { value: .6 },
    retailRoofBounds: { value: retailRoofs.map(roof => new THREE.Vector4(roof.x, roof.z, roof.width / 2, roof.depth / 2)) },
    retailRoofState: { value: retailRoofs.map(roof => new THREE.Vector2(roof.height, 0)) } };
  private readonly rain: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly snow: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly leaves: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(city: CityUniforms, trees: readonly TreeSite[]) {
    let seed = 0x9e779;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const uniforms = { ...this.field, ...city };
    function geometry(count: number, lines = false): THREE.BufferGeometry {
      const stride = lines ? 2 : 1, pos = new Float32Array(count * stride * 3), tip = new Float32Array(count * stride);
      for (let i = 0; i < count; i++) {
        const x = random() * 225, y = random() * 49, z = random() * 225;
        for (let j = 0; j < stride; j++) { pos.set([x, y, z], (i * stride + j) * 3); tip[i * stride + j] = j; }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (lines) g.setAttribute('tip', new THREE.BufferAttribute(tip, 1));
      return g;
    }
    const rain = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms,
      vertexShader: fieldVertex + `
        attribute float tip; varying float alpha;
        void main() {
          float seed=fract(position.z*.731+position.y*.31);
          float lean=.075+wind*(.23+.21*seed);
          vec3 p=field(position,26.+seed*14.,lean,.18);
          float length=(.54+seed*1.02)*(.78+.68*wind);
          p+=tip*vec3(-lean,1.,-lean*.29)*length;
          alpha=exposure(p)*mix(.9,.10,tip)*(.31+.34*seed)*(.55+.45*amount);
          lightDrop(p,vec3(.33,.44,.55));
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `varying vec3 scatter; varying float alpha;
        void main(){gl_FragColor=vec4(scatter,alpha);}` });
    this.rain = new THREE.LineSegments(geometry(6800, true), rain);
    const snow = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms,
      vertexShader: fieldVertex + `
        varying float alpha, tilt;
        void main() {
          float seed=fract(position.x*.43+position.z*.13);
          vec3 p=field(position,1.15+2.0*seed,.12+wind*.51,.35+1.04*seed);
          tilt=sin(clock*(1.2+seed)+position.y);
          alpha=exposure(p)*(.40+.43*seed)*(.78+.22*tilt);
          lightDrop(p,vec3(.67,.78,.90));
          gl_PointSize=clamp(pixelScale*(.12+.26*seed),1.15,5.8);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `varying vec3 scatter; varying float alpha,tilt;
        void main(){vec2 q=gl_PointCoord-.5; q.x+=q.y*tilt*.41;
          float r=abs(q.x)*.76+abs(q.y)*1.12;
          gl_FragColor=vec4(scatter,alpha*(1.-smoothstep(.20,.50,r)));}` });
    this.snow = new THREE.Points(geometry(5500), snow);

    const sites = [], seeds = [];
    for (let i = 0; i < 26; i++) for (const tree of trees) {
      if (tree.species === 'spruce') continue;
      const yaw = random() * Math.PI * 2, reach = (.12 + .22 * random()) * tree.height;
      sites.push(tree.x + Math.cos(yaw) * reach, tree.height * (.70 + .35 * random()), tree.z + Math.sin(yaw) * reach);
      seeds.push(random(), tree.species === 'cherry' ? 1 : 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(sites, 3)); g.setAttribute('bud', new THREE.Float32BufferAttribute(seeds, 2));
    const leaves = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms,
      vertexShader: `attribute vec2 bud; uniform vec4 uSeason; uniform vec3 uLeafDark,uFlower;
        uniform float clock,wind,pixelScale,amount; varying vec3 tint; varying float flip,alpha;
        void main() {
          float t=clock*(.12+.085*bud.x)+bud.x*43., age=fract(t), phase=age*8.+bud.x*21.;
          float drift=age*(2.2+wind*8.);
          vec3 p=position+vec3(drift+sin(phase)*.86,-position.y*age,.36*drift+cos(phase*1.72)*.53);
          flip=sin(phase*2.3);
          alpha=(uSeason.x+uSeason.z*bud.y)*(1.-amount*.82)*smoothstep(0.,.11,age)*(1.-smoothstep(.82,1.,age));
          tint=mix(uLeafDark,uFlower,.30+.69*bud.x)*(.82+.16*flip);
          gl_PointSize=clamp(pixelScale*(.23+.17*bud.x),1.2,5.4);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `varying vec3 tint; varying float flip,alpha;
        void main(){vec2 q=gl_PointCoord-.5; q.x+=q.y*flip*.8;
          gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.24,.50,abs(q.x)*(.9+abs(flip))+abs(q.y))));}` });
    this.leaves = new THREE.Points(g, leaves);
    for (const object of [this.rain, this.snow, this.leaves]) {
      object.frustumCulled = false; object.renderOrder = 3; this.root.add(object);
    }
  }

  resize(aspect: number): void { this.field.span.value.set(Math.max(200, 192 * aspect + 10), 290); }

  update(focus: THREE.Vector3, clock: number, wind: number, scale: number, rain: number, snow: number, litter: number, low: boolean, still: boolean, retailViewer?: Vec2): void {
    this.field.anchor.value.set(focus.x, focus.z); this.field.clock.value = clock;
    this.field.wind.value = wind; this.field.pixelScale.value = scale; this.field.amount.value = rain;
    for (let i = 0; i < retailRoofs.length; i++) {
      const position = retailRoofs[i].position;
      this.field.retailRoofState.value[i].y = retailViewer
        && Math.hypot(position.x - retailViewer.x, position.z - retailViewer.z) < 34 ? 1 : 0;
    }
    const area = this.field.span.value.x * this.field.span.value.y / (225 * 225);
    const budget = low ? .39 : 1;
    this.rain.geometry.setDrawRange(0, 2 * Math.round(Math.min(6800, 3050 * area) * rain * budget));
    this.snow.geometry.setDrawRange(0, Math.round(Math.min(5500, 2350 * area) * snow * budget));
    this.leaves.geometry.setDrawRange(0, Math.round(this.leaves.geometry.attributes.position.count * budget));
    this.rain.visible = !still && rain > .005; this.snow.visible = !still && snow > .005;
    this.leaves.visible = !still && litter > .02 && this.leaves.geometry.drawRange.count > 0;
  }

  dispose(): void { for (const field of [this.rain, this.snow, this.leaves]) { field.geometry.dispose(); field.material.dispose(); } }
}
