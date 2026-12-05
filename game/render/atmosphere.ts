import * as THREE from 'three';
import { blizzardStrength, climateLevel, seasonWeight, stormGust, stormPulse, stormSeverity, surfaceLevel, windAt, type ClimateFrame, type Season, type Weather } from '../climate';
import type { Vec2 } from '../core/types';
import type { CityUniforms } from './city-surfaces';
import { Precipitation } from './precipitation';
import type { TreeSite } from './seasonal-trees';
import { makeCloudNoise } from './weather-map';
import { worldClock } from '../world-clock';
import { StormLightning } from './storm-lightning';

const color = (hex: number) => new THREE.Color(hex);
const seasons = {
  autumn: { key: color(0xffbb80), sky: color(0x9caecb), fog: color(0x99887f), leaf: color(0x93401f), tip: color(0xf3b445), flower: color(0xda8531), sun: new THREE.Vector3(-1.08,.73,.57) },
  winter: { key: color(0xffe2c6), sky: color(0x9cbce4), fog: color(0xa6bac8), leaf: color(0x655449), tip: color(0x9a8a72), flower: color(0xa69b88), sun: new THREE.Vector3(-1.22,.56,.61) },
  spring: { key: color(0xffe4c8), sky: color(0xb0cad8), fog: color(0xa2acab), leaf: color(0x547c42), tip: color(0xb2ce74), flower: color(0xffbfc8), sun: new THREE.Vector3(-.84,1.02,.73) },
  summer: { key: color(0xffda99), sky: color(0x91badb), fog: color(0xb6a88f), leaf: color(0x265639), tip: color(0x83aa47), flower: color(0xe9c769), sun: new THREE.Vector3(-.63,1.47,.35) },
} satisfies Record<Season, object>;

const morningKey=color(0xffcd9b), morningSky=color(0xc8d4de), morningSun=new THREE.Vector3(1.14,.72,.42).normalize();

const fronts = {
  clear:    { sky: color(0xb9d8fa), key: color(0xffe2b3), air: color(0x9cb5c5), sun: 3.55, fill: .84, tint: .04, banks: .01, shadow: .10 },
  overcast: { sky: color(0xc7d0de), key: color(0xd6d7d0), air: color(0xabafb3), sun: 1.58, fill: 1.37, tint: .72, banks: .035, shadow: .63 },
  fog:      { sky: color(0xb8c8c5), key: color(0xffe7c6), air: color(0xb5c6be), sun: 1.66, fill: 1.12, tint: .72, banks: .78, shadow: .08 },
  rain:     { sky: color(0x99b2c5), key: color(0xb6c8d0), air: color(0x8ca4b2), sun: 1.62, fill: 1.12, tint: .66, banks: .11, shadow: .34 },
  storm:    { sky: color(0x899ea9), key: color(0x9cbac5), air: color(0x758d94), sun: 1.05, fill: .98, tint: .87, banks: .29, shadow: .74 },
  snow:     { sky: color(0xd1dcec), key: color(0xe1e4ec), air: color(0xc0cfda), sun: 1.93, fill: 1.28, tint: .79, banks: .17, shadow: .26 },
  superstorm: { sky: color(0x668393), key: color(0xa7c6d5), air: color(0x637d8a), sun: .67, fill: .83, tint: .96, banks: .36, shadow: .94 },
  blizzard: { sky: color(0xb9cedf), key: color(0xe2edf5), air: color(0xb8cddc), sun: 1.18, fill: 1.22, tint: .96, banks: .34, shadow: .76 },
} satisfies Record<Weather, object>;

const lerp = THREE.MathUtils.lerp;
const nightSky = color(0x344d72), nightAir = color(0x1c2d45), moonlight = color(0xa6c8ed);

export class Atmosphere {
  private readonly fog = new THREE.Fog(0x738198, 145, 410);
  private readonly sky = new THREE.HemisphereLight(0xb8cbe1, 0x625955, 1);
  private readonly rim = new THREE.DirectionalLight(0x9dbdd4, .62);
  private readonly mixColor = new THREE.Color();
  private readonly cloud = makeCloudNoise();
  private readonly particles: Precipitation;
  private readonly lightning: StormLightning;
  mist = 0;

  constructor(private scene: THREE.Scene, private sun: THREE.DirectionalLight, private city: CityUniforms, trees: readonly TreeSite[] = []) {
    scene.fog = this.fog; scene.background = this.fog.color;
    this.rim.position.set(60, 48, -95);
    city.uCloudNoise.value = this.cloud;
    this.particles = new Precipitation(city, trees);
    this.lightning = new StormLightning(city);
    scene.add(this.sky, this.rim, this.particles.root, this.lightning.root);
  }

  resize(aspect: number): void { this.particles.resize(aspect); }

  update(frame: ClimateFrame, time: number, focus: THREE.Vector3, viewHeight: number, pixelHeight: number, low: boolean, still: boolean, steady: boolean, retailViewer?: Vec2, morning = false, winterMorning = false): void {
    const a = seasons[frame.previousSeason], b = seasons[frame.season], t = frame.blend;
    const from = fronts[frame.previousWeather], to = fronts[frame.weather], tint = lerp(from.tint, to.tint, t);
    const darkness = winterMorning ? 0 : worldClock(time).darkness;
    const clock = still ? 0 : time, wind = windAt(frame, clock);
    const rain = climateLevel(frame, 'rain'), snow = climateLevel(frame, 'snow'), haze = climateLevel(frame, 'haze');
    const severity = stormSeverity(frame), blizzard = blizzardStrength(frame), gust = stormGust(frame, clock);
    const u = this.city;
    // Use the displayed lighting state, including the December morning override,
    // when old unlit signs approximate reflected daylight during an outage.
    u.uGridDarkness.value = darkness;
    u.uSeason.value.set(seasonWeight(frame, 'autumn'), seasonWeight(frame, 'winter'), seasonWeight(frame, 'spring'), seasonWeight(frame, 'summer'));
    u.uLeafDark.value.copy(a.leaf).lerp(b.leaf, t); u.uLeafLight.value.copy(a.tip).lerp(b.tip, t);
    u.uFlower.value.copy(a.flower).lerp(b.flower, t); u.uBare.value = u.uSeason.value.y;
    u.uWet.value = surfaceLevel(frame, time, 'wet'); u.uSnowCover.value = surfaceLevel(frame, time, 'snow');
    u.uLitter.value = (u.uSeason.value.x + u.uSeason.value.z * .83) * (1 - u.uSnowCover.value);
    u.uRain.value = still ? 0 : rain; u.uWind.value = wind; u.uWeatherTime.value = clock;
    u.uStorm.value = severity; u.uBlizzard.value = blizzard;
    u.uCloudOffset.value.set(-clock * .0036, -clock * .0011);
    u.uCloudShadow.value = lerp(from.shadow, to.shadow, t) * (1 - darkness * .7);
    u.uKeyDirection.value.copy(a.sun).lerp(b.sun, t).normalize();
    u.uSunSpread.value = .048 + climateLevel(frame, 'cloud') * .21 + haze * .04;

    this.fog.color.copy(a.fog).lerp(b.fog, t).lerp(this.mixColor.copy(from.air).lerp(to.air, t), tint);
    this.fog.color.lerp(nightAir, darkness * .86);
    this.fog.near = 202 - haze * 47 - severity * 12 - blizzard * (10 + gust * 8);
    this.fog.far = 456 - haze * 162 - severity * 40 - blizzard * (10 + gust * 18);
    u.uHarborSky.value.copy(this.fog.color);
    this.mist = lerp(from.banks, to.banks, t);
    this.sky.color.copy(a.sky).lerp(b.sky, t).lerp(this.mixColor.copy(from.sky).lerp(to.sky, t), tint);
    this.sky.color.lerp(nightSky, darkness * .72);
    this.sky.intensity = lerp(lerp(from.fill, to.fill, t), .62 - severity * rain * .12 + blizzard * .12, darkness);
    this.scene.environmentIntensity = lerp(.47 + rain * .12, .24 + rain * .05, darkness);
    this.sun.color.copy(a.key).lerp(b.key, t).lerp(this.mixColor.copy(from.key).lerp(to.key, t), tint);
    this.sun.color.lerp(moonlight, darkness);
    const flash = still || steady ? 0 : stormPulse(frame, time);
    this.sun.intensity = lerp(lerp(from.sun, to.sun, t), .68 - climateLevel(frame, 'cloud') * .22, darkness) + (1.05 + severity * 1.1) * flash;
    if(morning){
      u.uKeyDirection.value.copy(morningSun);
      this.sun.color.lerp(morningKey,.47-.22*rain);this.sun.intensity*=1.13;
      this.sky.color.lerp(morningSky,.24);this.sky.intensity*=1.10;
    }
    this.sky.intensity += flash * (.30 + severity * .22);
    this.rim.visible = !low; this.rim.intensity = lerp(.50, .32, darkness) + flash * (.56 + severity * .35);
    this.particles.update(focus, clock, wind, pixelHeight / viewHeight, rain, snow, u.uLitter.value, low, still, retailViewer, severity, blizzard, gust, darkness, flash);
    this.lightning.update(focus, time, viewHeight, flash, severity, low);
  }

  dispose(): void {
    this.particles.dispose(); this.lightning.dispose(); this.cloud.dispose();
    this.scene.remove(this.sky, this.rim, this.particles.root, this.lightning.root);
    this.scene.fog = null; this.scene.background = null;
  }
}
