import * as THREE from 'three';
import { CLOTHING_STORES } from '../clothing-stores';
import type { Vec2 } from '../core/types';
import { WEAPON_STORES } from '../weapon-stores';
import type { CityUniforms } from './city-surfaces';
import { sampleDistrictIrradiance } from './district-irradiance';
import type { TreeSite } from './seasonal-trees';
import { sampleWeatherMap } from './weather-map';

const RAIN_LIMIT = 22000, SNOW_LIMIT = 18000, RIBBON_LIMIT = 4800, DRIFT_LIMIT = 120;

// Shop collision describes walls and furniture, not the continuous roof. These
// shelters also cover the county branches outside the city's baked weather grid.
const retailRoofs = [
  ...WEAPON_STORES.map(store => ({ ...store.footprint, position: store.position, height: 5.165 })),
  ...CLOTHING_STORES.map(store => ({ ...store.footprint, position: store.position, height: 5.275 })),
];

const fieldVertex = `
  uniform vec2 anchor, span;
  uniform float clock, wind, pixelScale, amount, uStorm, uBlizzard, gust, darkness, lightning;
  uniform vec4 retailRoofBounds[${retailRoofs.length}];
  uniform vec2 retailRoofState[${retailRoofs.length}];
  ${sampleWeatherMap}
  ${sampleDistrictIrradiance}
  varying vec3 scatter;
  vec3 field(vec3 seed,float speed,float lean,float flutter) {
    float y=mod(seed.y-clock*speed,64.), fall=64.-y;
    float phase=clock*.88+seed.x*.61;
    vec2 travel=vec2(1.,.29)*(fall*lean+sin(phase*.61)*flutter)
        +vec2(cos(phase),sin(phase))*flutter;
    vec2 xz=mod(seed.xz*(span/225.)+travel-anchor+span*.5,span)-span*.5+anchor;
    return vec3(xz.x,y,xz.y);
  }
  float exposure(vec3 p) {
    vec2 weatherUv=(p.xz-uWeatherBounds.xy)/uWeatherBounds.zw;
    float roof=all(greaterThanEqual(weatherUv,vec2(0.)))&&all(lessThanEqual(weatherUv,vec2(1.)))
      ?roofHeight(weatherSite(p.xz)):0.;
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
    if(all(lessThan(abs(floorPoint-vec2(-280.,42.)),vec2(10.7,9.9)))||
       all(lessThan(abs(floorPoint-vec2(360.,-579.)),vec2(7.7,9.9))))return 0.;
    return smoothstep(-.55,.65,p.y-roof)*smoothstep(0.,.65,p.y);
  }
  void lightDrop(vec3 p,vec3 sky) {
    vec3 lamps=districtIrradiance(p,vec3(0.)).rgb;
    scatter=sky*mix(1.,.48,darkness)+min(lamps,vec3(2.))*1.35
      +lightning*vec3(.44,.56,.75);
  }`;

/** Static, world-anchored seeds. Only uniforms and draw ranges change during play. */
export class Precipitation {
  readonly root = new THREE.Group();
  private readonly field = { anchor: { value: new THREE.Vector2() }, clock: { value: 0 }, wind: { value: .5 },
    span: { value: new THREE.Vector2(350, 290) }, pixelScale: { value: 7 }, amount: { value: .6 },
    gust: { value: 0 }, darkness: { value: 0 }, lightning: { value: 0 },
    retailRoofBounds: { value: retailRoofs.map(roof => new THREE.Vector4(roof.x, roof.z, roof.width / 2, roof.depth / 2)) },
    retailRoofState: { value: retailRoofs.map(roof => new THREE.Vector2(roof.height, 0)) } };
  private readonly rain: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly snow: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly leaves: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly rainRibbons: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly snowStreaks: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly drift: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly curtains: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

  constructor(city: CityUniforms, trees: readonly TreeSite[]) {
    let seed = 0x9e779;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const uniforms = { ...this.field, ...city };
    function geometry(count: number, lines = false): THREE.BufferGeometry {
      const stride = lines ? 2 : 1, pos = new Float32Array(count * stride * 3), tip = new Float32Array(count * stride);
      for (let i = 0; i < count; i++) {
        const x = random() * 225, y = random() * 64, z = random() * 225;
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
          float lean=.075+wind*(.23+.21*seed)+uStorm*(.22+.16*gust);
          vec3 p=field(position,30.+seed*19.,lean,.18);
          float length=(.54+seed*1.02)*(.78+.68*wind)+uStorm*(.85+seed*.75);
          p+=tip*vec3(-lean,1.,-lean*.29)*length;
          alpha=exposure(p)*mix(.95,.05,tip)*(.31+.34*seed)*(.55+.45*amount);
          lightDrop(p,vec3(.36,.47,.59));
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `varying vec3 scatter; varying float alpha;
        void main(){gl_FragColor=vec4(scatter,alpha);}` });
    this.rain = new THREE.LineSegments(geometry(RAIN_LIMIT, true), rain);
    const snow = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms,
      vertexShader: fieldVertex + `
        varying float alpha, tilt;
        void main() {
          float seed=fract(position.x*.43+position.z*.13);
          vec3 p=field(position,1.15+2.0*seed,.12+wind*.51+uBlizzard*(2.7+seed*2.2),.35+1.04*seed+uBlizzard*1.7);
          p.x+=uBlizzard*sin(clock*1.7+position.z*.31)*(1.2+gust*1.5);
          p.z+=uBlizzard*cos(clock*1.1+position.x*.21)*1.2;
          tilt=sin(clock*(1.2+seed)+position.y);
          alpha=exposure(p)*(.40+.43*seed)*(.78+.22*tilt);
          lightDrop(p,vec3(.67,.78,.90));
          gl_PointSize=clamp(pixelScale*(.12+.26*seed)*(1.+.32*uBlizzard*seed),1.15,7.2);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `varying vec3 scatter; varying float alpha,tilt;
        void main(){vec2 q=gl_PointCoord-.5; q.x+=q.y*tilt*.41;
          float r=max(abs(q.x)*.86+abs(q.y)*.5,abs(q.y));
          gl_FragColor=vec4(scatter,alpha*(1.-smoothstep(.20,.50,r)));}` });
    this.snow = new THREE.Points(geometry(SNOW_LIMIT), snow);

    // Close streaks keep a subpixel width floor across camera zoom and DPI.
    const quad = (count: number) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,1,0,.5,1,0],3));
      g.setIndex([0,1,2,2,1,3]);
      const seeds = new Float32Array(count * 3);
      for (let i=0;i<count;i++) seeds.set([random()*225,random()*64,random()*225],i*3);
      g.setAttribute('dropSeed', new THREE.InstancedBufferAttribute(seeds,3));
      g.instanceCount = 0;
      return g;
    };
    const ribbonMaterial = (frozen: boolean) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, uniforms,
      defines: frozen ? { FROZEN: 1 } : {},
      vertexShader: fieldVertex + `
        attribute vec3 dropSeed; varying vec2 streakUv; varying float alpha;
        void main(){
          float seed=fract(dropSeed.x*.43+dropSeed.z*.13);
          #ifdef FROZEN
            float lean=1.3+wind*2.+seed*2.8;
            vec3 p=field(dropSeed,3.2+seed*2.8,lean,.85+seed*2.);
            float trail=.30+seed*.46;
            float width=max(.035,.75/max(1.,pixelScale))*(.55+seed*.8);
            alpha=exposure(p)*(.16+.18*seed)*uBlizzard*(.62+.38*gust);
            lightDrop(p,vec3(.61,.75,.91));
          #else
            float lean=.24+wind*.44+uStorm*.43;
            vec3 p=field(dropSeed,35.+seed*15.,lean,.24);
            float trail=1.1+seed*1.8+uStorm*.8;
            float width=max(.028,.80/max(1.,pixelScale))*(.55+seed*.65);
            alpha=exposure(p)*(.17+.25*seed)*amount*(.25+.75*uStorm);
            lightDrop(p,vec3(.43,.56,.69));
          #endif
          vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
          p+=position.y*vec3(-lean,1.,-lean*.29)*trail+right*position.x*width;
          streakUv=vec2(position.x+.5,position.y);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `varying vec3 scatter; varying vec2 streakUv; varying float alpha;
        void main(){
          float edge=1.-smoothstep(.08,.5,abs(streakUv.x-.5));
          float tail=pow(1.-streakUv.y,.65)*smoothstep(0.,.08,streakUv.y);
          gl_FragColor=vec4(scatter,alpha*edge*tail);
        }`,
    });
    this.rainRibbons = new THREE.Mesh(quad(RIBBON_LIMIT), ribbonMaterial(false));
    this.snowStreaks = new THREE.Mesh(quad(RIBBON_LIMIT), ribbonMaterial(true));

    const sheetMaterial = (ground: boolean) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, uniforms,
      defines: ground ? { GROUND_DRIFT: 1 } : {},
      vertexShader: fieldVertex + `
        attribute vec3 dropSeed; varying vec2 sheetUv, floorPoint; varying vec3 sheetWorld;
        varying float alpha, phase;
        void main(){
          float seed=fract(dropSeed.y*.173+dropSeed.x*.331);
          phase=seed*37.;
          // Fixed advection avoids retiming the field as a weather front blends.
          vec2 travel=vec2(1.,.29)*clock*(3.2+seed*2.7);
          vec2 xz=mod(dropSeed.xz*(span/225.)+travel-anchor+span*.5,span)-span*.5+anchor;
          vec2 along=normalize(vec2(1.,.29)), across=vec2(-along.y,along.x);
          vec2 uv=vec2(position.x,position.y-.5);
          #ifdef GROUND_DRIFT
            vec3 p=vec3(xz.x,.42+seed*.9,xz.y);
            p.xz+=along*uv.x*(22.+seed*26.)+across*uv.y*(3.2+seed*5.8);
            p.y+=(1.-abs(uv.y)*2.)*.25*sin(phase+clock*.7);
            alpha=(amount*uStorm*.15+uBlizzard*.44)*(.45+.55*gust);
          #else
            vec3 p=vec3(xz.x,6.+seed*21.,xz.y);
            p.xz+=along*uv.x*(28.+seed*34.);
            p.y+=uv.y*(13.+seed*14.);
            p.xz-=along*uv.y*(5.+wind*9.);
            alpha=(amount*uStorm*.09+uBlizzard*.18)*(.55+.45*gust);
          #endif
          alpha*=.58+.42*sin(clock*.31+phase);
          lightDrop(p,mix(vec3(.26,.36,.44),vec3(.65,.76,.86),uBlizzard));
          sheetUv=vec2(position.x+.5,position.y); sheetWorld=p;
          vec3 towardCamera=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
          floorPoint=p.xz-towardCamera.xz*max(0.,p.y-.15)/max(.01,towardCamera.y);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        uniform sampler2D uCloudNoise; uniform float clock;
        uniform vec4 retailRoofBounds[${retailRoofs.length}];
        uniform vec2 retailRoofState[${retailRoofs.length}];
        ${sampleWeatherMap}
        varying vec3 scatter, sheetWorld; varying vec2 sheetUv, floorPoint; varying float alpha, phase;
        void main(){
          vec2 edge=smoothstep(vec2(0.),vec2(.17,.30),sheetUv)*(1.-smoothstep(vec2(.72,.70),vec2(1.),sheetUv));
          vec2 weatherUv=(sheetWorld.xz-uWeatherBounds.xy)/uWeatherBounds.zw;
          float roof=all(greaterThanEqual(weatherUv,vec2(0.)))&&all(lessThanEqual(weatherUv,vec2(1.)))
            ?roofHeight(weatherSite(sheetWorld.xz)):0.;
          float cutaway=1.;
          for(int i=0;i<${retailRoofs.length};i++){
            vec4 bounds=retailRoofBounds[i];
            if(all(lessThan(abs(sheetWorld.xz-bounds.xy),bounds.zw)))roof=max(roof,retailRoofState[i].x+.55);
            if(retailRoofState[i].y>.5&&all(lessThan(abs(floorPoint-bounds.xy),bounds.zw-.25)))cutaway=0.;
          }
          float shelter=smoothstep(.05,1.25,sheetWorld.y-roof)*cutaway;
          if(all(lessThan(abs(floorPoint-vec2(-280.,42.)),vec2(10.7,9.9)))||
             all(lessThan(abs(floorPoint-vec2(360.,-579.)),vec2(7.7,9.9))))shelter=0.;
          vec2 flow=sheetWorld.xz*vec2(.047,.11)-vec2(clock*.16,clock*.041)+phase;
          vec2 vapor=texture2D(uCloudNoise,flow).rg;
          float fine=texture2D(uCloudNoise,flow*2.7-vec2(clock*.08,0.)).b;
          float density=smoothstep(.22,.70,vapor.x*.64+vapor.y*.23+fine*.13);
          gl_FragColor=vec4(scatter,alpha*edge.x*edge.y*density*shelter);
        }`,
    });
    this.drift = new THREE.Mesh(quad(DRIFT_LIMIT), sheetMaterial(true));
    this.curtains = new THREE.Mesh(quad(48), sheetMaterial(false));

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
    for (const object of [this.rain, this.snow, this.leaves, this.rainRibbons, this.snowStreaks, this.drift, this.curtains]) {
      object.frustumCulled = false; object.renderOrder = 3; this.root.add(object);
    }
    this.drift.renderOrder=2; this.curtains.renderOrder=2;
  }

  resize(aspect: number): void { this.field.span.value.set(Math.max(200, 192 * aspect + 10), 290); }

  update(focus: THREE.Vector3, clock: number, wind: number, scale: number, rain: number, snow: number, litter: number, low: boolean, still: boolean, retailViewer?: Vec2, severity = 0, blizzard = 0, gust = 0, darkness = 0, lightning = 0): void {
    this.field.anchor.value.set(focus.x, focus.z); this.field.clock.value = clock;
    this.field.wind.value = wind; this.field.pixelScale.value = scale; this.field.amount.value = rain;
    this.field.gust.value = gust; this.field.darkness.value = darkness; this.field.lightning.value = lightning;
    for (let i = 0; i < retailRoofs.length; i++) {
      const position = retailRoofs[i].position;
      this.field.retailRoofState.value[i].y = retailViewer
        && Math.hypot(position.x - retailViewer.x, position.z - retailViewer.z) < 34 ? 1 : 0;
    }
    const area = this.field.span.value.x * this.field.span.value.y / (225 * 225);
    const budget = low ? .36 : 1;
    this.rain.geometry.setDrawRange(0, 2 * Math.round(Math.min(RAIN_LIMIT, 3050 * area * (1 + severity * 2.2)) * rain * budget));
    this.snow.geometry.setDrawRange(0, Math.round(Math.min(SNOW_LIMIT, 2350 * area * (1 + blizzard * 2.8)) * snow * budget));
    this.leaves.geometry.setDrawRange(0, Math.round(this.leaves.geometry.attributes.position.count * budget));
    this.rain.visible = !still && rain > .005; this.snow.visible = !still && snow > .005;
    this.leaves.visible = !still && litter > .02 && this.leaves.geometry.drawRange.count > 0;
    this.rainRibbons.geometry.instanceCount=Math.round(Math.min(RIBBON_LIMIT,1700*area)*rain*severity*(low?.22:1));
    this.snowStreaks.geometry.instanceCount=Math.round(Math.min(RIBBON_LIMIT,2000*area)*snow*blizzard*(low?.25:1));
    this.drift.geometry.instanceCount=low?36:DRIFT_LIMIT;
    this.curtains.geometry.instanceCount=low?12:48;
    this.rainRibbons.visible=!still&&this.rainRibbons.geometry.instanceCount>0;
    this.snowStreaks.visible=!still&&this.snowStreaks.geometry.instanceCount>0;
    this.drift.visible=this.curtains.visible=!still&&severity>.01&&(rain>.01||blizzard>.01);
  }

  dispose(): void { for (const field of [this.rain, this.snow, this.leaves, this.rainRibbons, this.snowStreaks, this.drift, this.curtains]) { field.geometry.dispose(); field.material.dispose(); } }
}
