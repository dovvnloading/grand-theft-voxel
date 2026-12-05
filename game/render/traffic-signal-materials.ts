import * as THREE from 'three';

/** Linear radiance stays above one until the renderer's existing bloom/film pass.
 * Keep orange amber and a true green distinct even in the night color grade. */
export const SIGNAL_COLORS = [0xff3025, 0xff891f, 0x42ff39] as const;
// Red contributes much less linear luminance than green. Calibrate each optic
// so red/amber still cross the .99 bloom threshold after lens modulation,
// without making the green signal wash out its housing.
const SIGNAL_RADIANCE = [6.8, 4.5, 3.4] as const;
export const SIGNAL_LIT = SIGNAL_COLORS.map((color, aspect) => new THREE.Color(color).multiplyScalar(SIGNAL_RADIANCE[aspect]));
export const SIGNAL_DIM = [0x351715, 0x302114, 0x16321a].map(color => new THREE.Color(color));

export interface TrafficSignalEnvironment {
  darkness?: number;
  wetness?: number;
  snowCover?: number;
  quality?: 'high' | 'low';
}

const vertex = `varying vec2 p; varying vec3 radiance; varying vec2 street;
  void main(){
    p=uv*2.-1.; radiance=instanceColor;
    vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
    street=world.xz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;

/** Optical faces, halos and asphalt spill use three shared materials for the
 * entire city. No textures, point lights or per-head material clones. */
export class TrafficSignalMaterials {
  private readonly uniforms = {
    daylight: { value: 0 }, darkness: { value: 1 }, wetness: { value: 0 },
    snowCover: { value: 0 }, detail: { value: 1 },
  };

  readonly lens = new THREE.ShaderMaterial({
    uniforms: this.uniforms, toneMapped: false,
    vertexShader: vertex,
    fragmentShader: `varying vec2 p; varying vec3 radiance;
      uniform float daylight,detail;
      void main(){
        float r=length(p), powered=step(.2,max(radiance.r,max(radiance.g,radiance.b)));
        // Derivative fading prevents crawling/moire at normal gameplay zoom.
        float ribs=mix(1.,.92+.08*cos(r*92.),detail*(1.-smoothstep(.025,.075,fwidth(r))));
        vec2 cell=fract(p*10.5)-.5;
        float diode=1.-smoothstep(.20,.46,length(cell));
        float cells=mix(1.,.81+.19*diode,detail*(1.-smoothstep(.02,.065,max(fwidth(p.x),fwidth(p.y)))));
        float roundness=sqrt(max(0.,1.-r*r));
        vec3 color=radiance*(.68+.32*roundness)*ribs*cells*mix(1.,1.+daylight*.22,powered);
        // A small pale emitter core leaves the saturated circumference intact.
        color+=vec3(.42)*powered*pow(max(0.,1.-r*1.9),3.);
        float glint=pow(max(0.,1.-length((p-vec2(-.30,.42))*vec2(3.0,6.4))),3.);
        color+=vec3(.10,.12,.15)*glint;
        color*=1.-.25*smoothstep(.86,1.,r);
        gl_FragColor=vec4(color,1.);
      }`,
  });

  readonly halo = new THREE.ShaderMaterial({
    uniforms: this.uniforms, toneMapped: false, transparent: true,
    depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: vertex,
    fragmentShader: `varying vec2 p; varying vec3 radiance;
      uniform float darkness;
      void main(){
        float r=length(p);
        float alpha=exp(-r*r*6.5)*(1.-smoothstep(.64,.99,r))*(.045+.105*darkness);
        if(alpha<.001 || max(radiance.r,max(radiance.g,radiance.b))<.001) discard;
        gl_FragColor=vec4(radiance,alpha);
      }`,
  });

  readonly spill = new THREE.ShaderMaterial({
    uniforms: this.uniforms, toneMapped: false, transparent: true,
    depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    vertexShader: vertex,
    fragmentShader: `varying vec2 p; varying vec3 radiance; varying vec2 street;
      uniform float darkness,wetness,snowCover;
      float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        float r2=dot(p,p);
        // Wet-road reflections come from the existing scene-depth pass.
        float grain=mix(.91+.09*hash(floor(street*19.)),1.,
          smoothstep(.015,.06,max(length(dFdx(street)),length(dFdy(street)))));
        float alpha=pow(max(0.,1.-r2),2.8)*grain*(.012+.092*darkness+.018*wetness)
          *(1.-smoothstep(.04,.45,snowCover));
        if(alpha<.001) discard;
        gl_FragColor=vec4(radiance,alpha);
      }`,
  });

  update(environment: TrafficSignalEnvironment): void {
    const darkness = THREE.MathUtils.clamp(environment.darkness ?? 1, 0, 1);
    this.uniforms.darkness.value = darkness;
    this.uniforms.daylight.value = 1 - darkness;
    this.uniforms.wetness.value = THREE.MathUtils.clamp(environment.wetness ?? 0, 0, 1);
    this.uniforms.snowCover.value = THREE.MathUtils.clamp(environment.snowCover ?? 0, 0, 1);
    this.uniforms.detail.value = environment.quality === 'low' ? 0 : 1;
  }

  dispose(): void { this.lens.dispose(); this.halo.dispose(); this.spill.dispose(); }
}
