import * as THREE from 'three';
import { climateLevel, stormPulse, type ClimateFrame, type Season } from '../climate';
import type { CityUniforms } from './city-surfaces';

const color = (hex: number) => new THREE.Color(hex);
const palettes = {
  autumn: { key: color(0xffbd89), sky: color(0xa3bad7), fog: color(0x727d91), leaf: color(0x974325), tip: color(0xe7ab48), flower: color(0xce8b40) },
  winter: { key: color(0xc1dcff), sky: color(0x9abde4), fog: color(0x99b0c5), leaf: color(0x655449), tip: color(0x9a8a72), flower: color(0xa69b88) },
  spring: { key: color(0xffcebb), sky: color(0xb4cdda), fog: color(0x9b9fad), leaf: color(0x749369), tip: color(0xf0b7c5), flower: color(0xf0a9bc) },
  summer: { key: color(0xffce86), sky: color(0x93b8de), fog: color(0x758cb2), leaf: color(0x386842), tip: color(0x91b764), flower: color(0xe7c66d) },
} satisfies Record<Season, Record<string, THREE.Color>>;
const cloudColor = color(0xabbed0), fogBank = color(0xa5bac1);
const keyDirection = {
  autumn: new THREE.Vector3(-.98,.87,.58), winter: new THREE.Vector3(-1.03,.66,.43),
  spring: new THREE.Vector3(-.91,1.02,.54), summer: new THREE.Vector3(-.82,1.16,.58),
};
const lerp = THREE.MathUtils.lerp;

// Seeds occupy world space. Wrapping only moves a drop at the edge of the local volume,
// so precipitation passes the car while driving instead of following the camera like a filter.
const fieldVertex = `
  uniform vec2 anchor, span; uniform float clock, wind;
  vec3 field(vec3 seed,float speed,float drift,float sway) {
    float t=clock+seed.y*.37;
    vec2 travel=vec2(t*drift+sin(t*.64+seed.x)*sway,t*drift*.23+sin(t*.48+seed.z)*sway);
    vec2 xz=mod(seed.xz*(span/225.)+travel-anchor+span*.5,span)-span*.5+anchor;
    return vec3(xz.x,mod(seed.y-clock*speed,49.),xz.y);
  }`;

/** Three bounded GPU particle fields. Their immutable vertex buffers are never rewritten in play. */
export class Atmosphere {
  private readonly fog = new THREE.Fog(0x738198, 145, 410);
  private readonly skyLight = new THREE.HemisphereLight(0xb8cbe1, 0x555058, 1.48);
  private readonly rim = new THREE.DirectionalLight(0x92bdd7, .75);
  private readonly hazeColor = new THREE.Color();
  private readonly group = new THREE.Group();
  private readonly field = { anchor: { value: new THREE.Vector2() }, clock: { value: 0 }, wind: { value: .5 }, span: { value: new THREE.Vector2(350, 290) }, pixelScale: { value: 7 } };
  private readonly rain: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly flakes: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly drift: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly moteColor = color(0xd7a35b);
  private readonly rainMax = 5300;
  private readonly flakeMax = 4200;

  constructor(private scene: THREE.Scene, private sun: THREE.DirectionalLight, private city: CityUniforms) {
    scene.fog = this.fog; scene.background = this.fog.color;
    this.rim.position.set(60, 48, -95);
    scene.add(this.skyLight, this.rim, this.group);
    let seed = 0x9e779;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const geometry = (count: number, line: boolean) => {
      const stride = line ? 2 : 1, pos = new Float32Array(count * stride * 3), tip = new Float32Array(count * stride);
      for (let i = 0; i < count; i++) {
        const x = random() * 225, y = random() * 49, z = random() * 225;
        for (let j = 0; j < stride; j++) { pos.set([x, y, z], (i * stride + j) * 3); tip[i * stride + j] = j; }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (line) g.setAttribute('tip', new THREE.BufferAttribute(tip, 1));
      return g;
    };
    const rainMaterial = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...this.field, amount: { value: .6 } },
      vertexShader: fieldVertex + `attribute float tip; varying float alpha;
        void main(){vec3 p=field(position,34.,3.+wind*10.,0.); p+=tip*vec3(-.18-wind*.7,1.05+wind*1.42,-.15);
          alpha=mix(.88,.16,tip); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying float alpha; uniform float amount;
        void main(){gl_FragColor=vec4(.46,.64,.78,alpha*(.16+.16*amount));}`,
    });
    this.rain = new THREE.LineSegments(geometry(this.rainMax, true), rainMaterial);
    const points = (count: number, flakes: boolean) => {
      const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { ...this.field, tint: { value: flakes ? color(0xe6efff) : this.moteColor } },
        vertexShader: fieldVertex + `uniform float pixelScale; varying float lightness;
          void main(){float v=fract(position.z*.111);
            vec3 p=field(position,${flakes ? '1.9+v*.8' : '1.1+v*.65'},wind*${flakes ? '3.2' : '2.3'},${flakes ? '.85' : '1.35'});
            lightness=.54+v*.38; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
            gl_PointSize=clamp(pixelScale*(.13+v*.19),1.,${flakes ? '4.5' : '3.8'});}`,
        fragmentShader: `uniform vec3 tint; varying float lightness; void main(){
          vec2 q=abs(gl_PointCoord-.5); float edge=1.-smoothstep(.32,.50,max(q.x,q.y)+min(q.x,q.y)*.46);
          gl_FragColor=vec4(tint,edge*lightness);}`,
      });
      return new THREE.Points(geometry(count, false), material);
    };
    this.flakes = points(this.flakeMax, true); this.drift = points(760, false);
    for (const field of [this.rain, this.flakes, this.drift]) {
      field.frustumCulled = false; field.renderOrder = 3; this.group.add(field);
    }
  }

  resize(aspect: number): void {
    // Cover the widest driving zoom, including the horizontal projection of high flakes.
    // Extent depends only on the monitor so drops keep their world position while zooming.
    this.field.span.value.set(Math.max(200, 192 * aspect + 10), 290);
  }

  update(frame: ClimateFrame, time: number, focus: THREE.Vector3, viewHeight: number, pixelHeight: number, low: boolean, still: boolean, steady: boolean): void {
    this.rim.visible = !low;
    const a = palettes[frame.previousSeason], b = palettes[frame.season], blend = frame.blend;
    const wet = climateLevel(frame, 'wet'), rain = climateLevel(frame, 'rain'), snow = climateLevel(frame, 'snow');
    const haze = climateLevel(frame, 'haze'), cloud = climateLevel(frame, 'cloud'), wind = climateLevel(frame, 'wind');
    const winter = lerp(Number(frame.previousSeason === 'winter'), Number(frame.season === 'winter'), blend);
    const u = this.city;
    u.uLeafDark.value.copy(a.leaf).lerp(b.leaf, blend); u.uLeafLight.value.copy(a.tip).lerp(b.tip, blend);
    u.uFlower.value.copy(a.flower).lerp(b.flower, blend); u.uWet.value = wet;
    u.uBare.value = winter; u.uSnowCover.value = Math.max(winter * .78, snow * .96); u.uWind.value = wind;
    u.uRain.value = still ? 0 : rain;
    const litter = (s: Season) => s === 'autumn' ? 1 : s === 'spring' ? .52 : 0;
    u.uLitter.value = lerp(litter(frame.previousSeason), litter(frame.season), blend) * (1 - u.uSnowCover.value);
    u.uWeatherTime.value = still ? 0 : time;
    this.hazeColor.copy(a.fog).lerp(b.fog, blend).lerp(fogBank, haze * .57);
    this.fog.color.copy(this.hazeColor);
    // The overhead camera is already ~165 m from the street. Keep the foreground visible in sea fog.
    this.fog.near = 209 - haze * 106; this.fog.far = 492 - haze * 221;
    u.uHarborSky.value.copy(this.hazeColor);
    this.skyLight.color.copy(a.sky).lerp(b.sky, blend).lerp(cloudColor, cloud * .41);
    this.skyLight.intensity = .82 + cloud * .29;
    this.scene.environmentIntensity = .43 + cloud * .09;
    u.uKeyDirection.value.copy(keyDirection[frame.previousSeason]).lerp(keyDirection[frame.season],blend).normalize();
    u.uSunSpread.value = .065 + cloud * .115 + haze * .045;
    this.sun.color.copy(a.key).lerp(b.key, blend).lerp(cloudColor, cloud * .57);
    const lightning = steady || still ? 0 : stormPulse(frame, time) * .72;
    this.sun.intensity = 3.12 - cloud * 1.62 + lightning; this.rim.intensity = .46 + cloud * .16 + lightning * .5;
    this.field.anchor.value.set(focus.x, focus.z); this.field.clock.value = still ? 0 : time;
    this.field.wind.value = wind; this.field.pixelScale.value = pixelHeight / viewHeight;
    const budget = low ? .38 : 1;
    const coverage = this.field.span.value.x * this.field.span.value.y / (225 * 225);
    this.rain.material.uniforms.amount.value = rain;
    this.rain.geometry.setDrawRange(0, 2 * Math.round(Math.min(this.rainMax, 2400 * coverage) * rain * budget));
    this.flakes.geometry.setDrawRange(0, Math.round(Math.min(this.flakeMax, 1900 * coverage) * snow * budget));
    const motes = (s: Season) => s === 'autumn' ? .65 : s === 'spring' ? .44 : 0;
    const motesAmount = lerp(motes(frame.previousSeason), motes(frame.season), blend) * (1 - rain) * (1 - snow);
    this.moteColor.copy(a.flower).lerp(b.flower, blend);
    this.drift.geometry.setDrawRange(0, Math.round(Math.min(760, 360 * coverage) * motesAmount * budget));
    this.rain.visible = !still && rain > .005; this.flakes.visible = !still && snow > .005; this.drift.visible = !still && motesAmount > .01;
  }
  dispose(): void {
    for (const part of [this.rain, this.flakes, this.drift]) { part.geometry.dispose(); part.material.dispose(); }
    this.scene.remove(this.skyLight, this.rim, this.group);
  }
}
