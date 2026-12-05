import * as THREE from 'three';
import { WORLD } from '../world';
import { cloudNoiseSampler, sampleWeatherMap } from './weather-map';
import { dropWaves, roadSnow, roadWater, stormRunoff, weatherNoise } from './weather-surfaces';
import { gridPowerShader } from './power-lighting';

/** One per-instance finish lets a whole neighborhood share the same draw calls. */
export const Finish = { paint: 0, asphalt: 1, paving: 2, roof: 3, brick: 4, limestone: 5, steel: 6, glass: 7, foliage: 8, lawn: 9, flower: 10, sidewalk: 11, copper: 12, skylight: 13, setts: 14, slate: 15, tile: 16, zinc: 17, weatherboard: 18, civicStone: 19, sash: 20, deco: 21, terrace: 22, roadPaint: 23, tarPatch: 24, grime: 25, blossom: 26, needles: 27, snowbank: 28, curb: 29, castIron: 30, tactile: 31, boardwalk: 32 } as const;
export type FinishId = typeof Finish[keyof typeof Finish];

/** Full bays between the two 40 cm corner returns, using the facade shader's pitch. */
export function facadeBays(span: number, finish?: FinishId) {
  const nominal = finish === Finish.steel ? 4.8 : finish === Finish.civicStone || finish === Finish.limestone ? 3.35 : 3.1;
  const count = Math.max(1, Math.floor((span - .80) / nominal));
  return { count, pitch: (span - .80) / count };
}

/** Top size and offset in footprint fractions. A sector narrows to a point
 * at its back edge in plan, then shrinks towards that point with height. */
export type RoofProfile = readonly [number, number, number, number, ('front' | 'back' | 'sector' | 'rafter' | 'strut')?];
export const shapeCityVertex = `
  if(cityPlan==3.) transformed.y=position.y*cityProfile.y+position.z*cityProfile.w;
  else if(cityPlan==-3.) transformed.z=position.z*cityProfile.y+position.y*cityProfile.w;
  else if(cityPlan==2.) {
    transformed.x*=position.z+.5;
    transformed.xz=mix(transformed.xz,transformed.xz*cityProfile.xy+cityProfile.zw*.5,position.y+.5);
  } else if(cityPlan!=0.) transformed.x=mix(position.x,position.x*cityProfile.x+cityProfile.z*.5,position.z*cityPlan+.5);
  else transformed.xz=mix(position.xz,position.xz*cityProfile.xy+cityProfile.zw*.5,position.y+.5);
  if(cityFinish==28.) {
    float pack=smoothstep(.13,.94,uSnowCover);
    transformed.xz*=pack;
    transformed.y=-.5+(transformed.y+.5)*pack;
  }
  // The woody stalk remains while annual flower heads close down for winter.
  if(cityFinish==10.) transformed*=1.-.96*uBare;
  if(cityFinish==8. || cityFinish==26. || cityFinish==27.) {
    bool deciduous=cityFinish!=27.;
    if(deciduous) transformed*=1.-.993*uBare-.12*uSeason.x-.08*uSeason.z;
    vec2 center=instanceMatrix[3].xz;
    float gust=sin(dot(center,vec2(.14,.09))-uWeatherTime*1.6)+.35*sin(center.y*.57-uWeatherTime*3.3);
    vec2 breeze=vec2(1.,.29)*gust*uWind*(deciduous?.062:.026)*(position.y+.65);
    transformed.x+=dot(breeze,instanceMatrix[0].xz)/dot(instanceMatrix[0].xz,instanceMatrix[0].xz);
    transformed.z+=dot(breeze,instanceMatrix[2].xz)/dot(instanceMatrix[2].xz,instanceMatrix[2].xz);
  }`;

export function cityUniforms() {
  const bounds = { value: new THREE.Vector4(0, 0, 1, 1) };
  return {
    uWet: { value: .9 }, uRain: { value: .62 }, uLitter: { value: .75 }, uSnowCover: { value: 0 }, uBare: { value: 0 },
    uStorm: { value: 0 }, uBlizzard: { value: 0 },
    uLeafDark: { value: new THREE.Color(0x994827) }, uLeafLight: { value: new THREE.Color(0xd69b45) },
    uFlower: { value: new THREE.Color(0xd79150) }, uWeatherTime: { value: 0 }, uWind: { value: .46 },
    uHarborSky: { value: new THREE.Color(0x657f95) },
    uDistrictLight: { value: null as THREE.Texture | null }, uDistrictBounds: bounds,
    uGridPower: { value: new Float32Array(6).fill(1) },
    uGridDarkness: { value: 1 },
    uWeatherMap: { value: null as THREE.Texture | null }, uWeatherBounds: bounds,
    uStreetAtlas: { value: null as THREE.Texture | null }, uStreetAtlasReady: { value: 0 },
    uCloudNoise: { value: null as THREE.Texture | null }, uCloudOffset: { value: new THREE.Vector2() },
    uSeason: { value: new THREE.Vector4(1, 0, 0, 0) }, uCloudShadow: { value: 0 },
    uShadowScale: { value: new THREE.Vector2(1/240, 260) }, uSunSpread: { value: .14 },
    uKeyDirection: { value: new THREE.Vector3(-.94, .96, .52).normalize() },
  };
}
export type CityUniforms = ReturnType<typeof cityUniforms>;

const hashAndNoise = weatherNoise + `
float cityJoint(float p, float width) {
  return 1. - smoothstep(width, width + max(.001,fwidth(p)), abs(fract(p+.5)-.5));
}
// Sub-pixel aggregate converges to its mean instead of sparkling as the camera moves.
float streetGrain(vec2 p) {
  vec2 footprint=fwidth(p);
  float detail=1.-smoothstep(.32,.90,max(footprint.x,footprint.y));
  return mix(.5,cityNoise(p),detail);
}
// Integrate a narrow joint over the pixel footprint. Widening every distant
// seam without reducing its contrast turns a quiet pavement into a dark grid.
float streetJoint(float p,float width) {
  float footprint=max(.0001,fwidth(p)), d=fract(p+.5)-.5;
  float coverage=clamp((width-d)/footprint+.5,0.,1.)-clamp((-width-d)/footprint+.5,0.,1.);
  return mix(coverage,2.*width,smoothstep(.35,.70,footprint));
}
float streetHairline(float d,float width) {
  float footprint=max(.0001,fwidth(d));
  return clamp((width-d)/footprint+.5,0.,1.)-clamp((-width-d)/footprint+.5,0.,1.);
}`;

/** Four equal material swatches: asphalt/concrete above stone/repair asphalt.
 * Color is normalized by the swatch's own mip average, so the authored city
 * palette remains the albedo reference and texture contributes local mineral
 * variation. Explicit gradients survive the mirrored repeat and slab offsets. */
const streetAtlasSampler = `
uniform sampler2D uStreetAtlas;
uniform float uStreetAtlasReady;
vec3 streetTextureGrad(vec2 p,vec2 cell,vec2 dx,vec2 dy) {
  if(uStreetAtlasReady<.5) return vec3(1.);
  float footprint=max(length(dx),length(dy));
  vec2 repeat=mod(p,2.), mirrored=1.-abs(repeat-1.);
  vec2 direction=1.-2.*step(vec2(1.),repeat);
  float inset=clamp(footprint*1.25,.006,.16), span=(1.-2.*inset)*.5;
  vec2 origin=vec2(cell.x,1.-cell.y)*.5;
  vec2 uv=origin+vec2(inset*.5)+mirrored*span;
  vec3 mineral=textureGrad(uStreetAtlas,uv,dx*direction*span,dy*direction*span).rgb;
  ivec2 size=textureSize(uStreetAtlas,0);
  float meanLevel=max(0.,floor(log2(float(min(size.x,size.y))))-1.);
  vec3 average=textureLod(uStreetAtlas,origin+vec2(.25),meanLevel).rgb;
  vec3 variation=clamp(mineral/max(average,vec3(.018)),vec3(.38),vec3(2.1));
  return mix(variation,vec3(1.),smoothstep(.17,.36,footprint));
}
vec3 streetTexture(vec2 p,vec2 cell) {
  return streetTextureGrad(p,cell,dFdx(p),dFdy(p));
}`;

/** Compile the actual finite road axes, not an infinite decorative street grid.
 * The current regular network needs just a clamp and round per axis. An irregular
 * future axis keeps its real coordinates rather than inventing intervening roads. */
function roadAxisShader(name: string, roads: readonly number[]): string {
  const values = [...roads].sort((a, b) => a - b), literal = (value: number) => value.toFixed(4);
  if (!values.length) return `float ${name}(float p){return 100000.;}`;
  const first = values[0], pitch = values.length > 1 ? values[1] - first : 0;
  if (pitch > 0 && values.every((value, i) => Math.abs(value - first - i * pitch) < .0001)) {
    return `float ${name}(float p){return p-(${literal(first)}+clamp(floor((p-(${literal(first)}))/${literal(pitch)}+.5),0.,${literal(values.length - 1)})*${literal(pitch)});}`;
  }
  return `float ${name}(float p){float offset=p-(${literal(first)});${values.slice(1).map(value =>
    `if(abs(p-(${literal(value)}))<abs(offset))offset=p-(${literal(value)});`).join('')}return offset;}`;
}

/** World-scale courses and glazing retain their size on narrow garages and forty-metre offices alike. */
export function finishMaterial(material: THREE.MeshStandardMaterial, uniforms: CityUniforms): void {
  const { roads, bounds } = WORLD, halfRoad = roads.width / 2;
  const streetCoordinates = `
    ${roadAxisShader('streetOffsetX', roads.vertical)}
    ${roadAxisShader('streetOffsetZ', roads.horizontal)}
    vec2 streetOffset(vec2 p){return vec2(streetOffsetX(p.x),streetOffsetZ(p.y));}
  `;
  const carriagewayMask = `
    float carriagewayMask(vec2 p,vec2 offset,float elevation){
      vec2 inside=step(vec2(${bounds.minX.toFixed(4)},${bounds.minZ.toFixed(4)}),p)
        *step(p,vec2(${bounds.maxX.toFixed(4)},${bounds.maxZ.toFixed(4)}));
      return inside.x*inside.y*(1.-smoothstep(${(halfRoad - .12).toFixed(4)},${halfRoad.toFixed(4)},min(abs(offset.x),abs(offset.y))))
        *step(.025,elevation)*(1.-step(.105,elevation));
    }
  `;
  const bevelFrame = 'varying vec3 vBoxLocal, vBoxHalf; varying vec2 vBoxAxis;';
  // A finish selects a shader branch. Interpolation can move even a constant
  // integer slightly off its value and switch materials within one triangle.
  const faceVaryings = 'varying vec3 vCityWorld, vCityFace; varying vec2 vFacade; varying vec4 vWall; flat varying float vGable, vFinish, vStreetTurn;';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      attribute float cityFinish, cityPlan, cityRooms; attribute vec4 cityProfile;
      uniform float uBare,uWind,uWeatherTime,uSnowCover; uniform vec4 uSeason;
      ${bevelFrame}
      ${faceVaryings}
      ${streetCoordinates}
    `).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      // Transform the four side planes of the roof frustum before Three applies the instance normal matrix.
      if(cityPlan==3.) objectNormal.z-=normal.y*cityProfile.w;
      else if(cityPlan==-3.) objectNormal.y-=normal.z*cityProfile.w;
      else if(cityPlan==2.) {
        objectNormal.z-=abs(normal.x)*.5;
        objectNormal.y+=max(0.,normal.z)*(1.-cityProfile.y);
      } else if(cityPlan!=0.) objectNormal.z+=abs(normal.x)*(.5*(1.-cityProfile.x)-normal.x*cityProfile.z*.5)*cityPlan;
      else objectNormal.y+=dot(abs(normal.xz),.5*(1.-cityProfile.xy)-normal.xz*cityProfile.zw*.5);
    `).replace('#include <begin_vertex>', `#include <begin_vertex>
      ${shapeCityVertex}
      vec3 extent = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      // A vertical gable end is an infilled wall. Only the pitched planes are roof covering.
      vGable=float(cityPlan==0. && abs(normal.y)<.01 && abs(objectNormal.y)<.001 && (cityProfile.x<.99 || cityProfile.y<.99));
      vFinish=cityFinish; vCityFace=normalize(objectNormal/extent);
      vBoxHalf = extent*.5; vBoxLocal=transformed*extent; vBoxAxis=instanceMatrix[0].xz/extent.x;
      // Keep one paving direction through each corner/ramp. Selecting the nearest
      // axis per fragment would introduce a diagonal seam inside junction landings.
      vStreetTurn=0.;
      if(cityFinish==11.) {
        vec2 offset=abs(streetOffset(instanceMatrix[3].xz));
        vStreetTurn=float(offset.y<offset.x);
      }
      bool sideWall = abs(normal.x) > .5;
      float faceWidth=sideWall ? extent.z : extent.x;
      // Measure each vertical edge of a clipped plan along its actual chord.
      // The diagonal wall of a flatiron and the narrow face at its tip have
      // different room counts. A roof frustum never receives occupied bays.
      if(abs(cityPlan)==1.) {
        float shift=(position.x*(cityProfile.x-1.)+cityProfile.z*.5)*extent.x;
        faceWidth=sideWall ? length(vec2(extent.z,shift))
          : extent.x*mix(1.,cityProfile.x,position.z*cityPlan+.5);
      }
      vFacade=vec2((sideWall ? position.z : position.x)*faceWidth,vBoxLocal.y+extent.y*.5);
      vWall=vec4(faceWidth,instanceMatrix[3].y-extent.y*.5,cityRooms,dot(instanceMatrix[3].xz,vec2(.37,.61)));
      // The ground floor of the public face has separately modeled doors and display bays.
      if(normal.z>.99 && vWall.y<.25) vWall.z*=2.;
      vCityWorld = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      ${faceVaryings}
      ${gridPowerShader}
      uniform float uWet, uRain, uLitter, uWeatherTime, uSnowCover, uStorm, uBlizzard, uWind;
      uniform vec3 uLeafDark, uLeafLight, uFlower, uHarborSky; uniform vec4 uSeason;
      ${bevelFrame}
      ${hashAndNoise}
      ${streetAtlasSampler}
      ${streetCoordinates}
      ${carriagewayMask}
      ${cloudNoiseSampler}
      ${sampleWeatherMap}
      ${roadWater}
      ${roadSnow}
      ${dropWaves}
      ${stormRunoff}
    `).replace('#include <color_fragment>', `#include <color_fragment>
      vec2 ground = vCityWorld.xz;
      float top = step(.65,vCityFace.y), wetFilm = 0., glassPane=0., relief=0.;
      vec3 cityEmission = vec3(0.);
      float standing=0., settledSnow=0., packedIce=0., surfaceRoughness=-1.;
      vec4 site=weatherSite(ground);
      // Small roof details are finer than the 2.5 m exposure grid. Give eaves a soft edge.
      float openSky=smoothstep(-2.5,.15,vCityWorld.y-roofHeight(site));
      if (vFinish == 1. && top > .5) {
        // Broad age, compacted grains and fine mineral flecks have different
        // scales. Only real, low carriageways acquire directional traffic wear.
        vec2 road=streetOffset(ground), roadDistance=abs(road);
        vec2 course=roadDistance.x<roadDistance.y ? vec2(road.x,ground.y) : vec2(road.y,ground.x);
        float roadMask=carriagewayMask(ground,road,vCityWorld.y);
        float junctionClear=smoothstep(${(halfRoad + 1).toFixed(4)},${(halfRoad + 8).toFixed(4)},max(roadDistance.x,roadDistance.y));
        float age=cityNoise(ground*.049), aggregate=streetGrain(ground*1.38+17.3);
        float mineral=streetGrain(ground*11.7+43.1);
        vec3 mineralTexture=streetTexture(ground/4.2,vec2(0.,0.));
        float mineralHeight=dot(mineralTexture,vec3(.2126,.7152,.0722))-1.;
        float travel=cityNoise(vec2(course.y*.073,dot(ground-road,vec2(.031,.047))));
        float axle=abs(abs(course.x)-${(halfRoad * .4786).toFixed(4)});
        float tyres=(1.-smoothstep(.16,.57,abs(axle-.90)))*roadMask*junctionClear*(.56+.44*travel);
        // Right-turn traffic follows the inside corner rather than stamping
        // four straight bands through the crossing. Each real junction quadrant
        // has its own restrained age; open carriageway stays comparatively quiet.
        float junctionDistance=max(roadDistance.x,roadDistance.y);
        float junction=1.-smoothstep(${(halfRoad + .1).toFixed(4)},${(halfRoad + 2.8).toFixed(4)},junctionDistance);
        float turningRadius=length(vec2(${(halfRoad + .25).toFixed(4)})-roadDistance);
        float turnPair=1.-smoothstep(.24,.70,abs(abs(turningRadius-${(halfRoad * .557).toFixed(4)})-.88));
        float turnAge=.30+.70*cityHash((ground-road)*.021+sign(road)*vec2(3.1,5.7));
        float turning=turnPair*junction*roadMask*turnAge;
        float braking=tyres*smoothstep(${(halfRoad + 3).toFixed(4)},${(halfRoad + 6).toFixed(4)},junctionDistance)
          *(1.-smoothstep(${(halfRoad + 12).toFixed(4)},${(halfRoad + 21).toFixed(4)},junctionDistance));
        float edge=smoothstep(${(halfRoad - 2.1).toFixed(4)},${(halfRoad - .35).toFixed(4)},abs(course.x))
          *roadMask*junctionClear*(.62+.38*cityNoise(ground*.43));
        standing=standingWater(ground,uWet,site.a)*openSky;
        wetFilm=uWet*(.26+.20*aggregate)+standing*.52;
        relief=(mix(.011,.004,uStreetAtlasReady)*aggregate+.0035*mineral+.012*mineralHeight)
          *(1.-.88*wetFilm)*(1.-.35*tyres);
        diffuseColor.rgb*=.90+.16*age+.085*(aggregate-.5)+.052*(mineral-.5);
        diffuseColor.rgb*=mix(vec3(1.),mineralTexture,.84);
        // Adjacent paving-machine runs age differently; their long, quiet
        // value change reads before the small aggregate at the driving camera.
        float lift=cityNoise(vec2(course.y*.013,dot(ground-road,vec2(.031,.047))+sign(course.x)*11.7));
        diffuseColor.rgb*=1.+(lift-.5)*.16*roadMask*junctionClear;
        diffuseColor.rgb*=1.-.075*tyres-.032*turning-.025*braking;
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.17,1.12,1.035),edge*.52);
        diffuseColor.rgb*=1.-.46*wetFilm;
        surfaceRoughness=.91-.15*tyres-.060*turning-.035*braking+.035*edge+.045*(aggregate-.5)-.065*mineralHeight;
        float riffle=cityNoise(ground*vec2(.62,2.6)+vec2(0.,uWeatherTime*.32));
        diffuseColor.rgb=mix(diffuseColor.rgb,uHarborSky*(.19+.085*riffle),standing*.68);
      } else if ((vFinish == 2. || vFinish == 11.) && top > .5) {
        // Sidewalk courses follow their street in metres, even across a split
        // chunk or a shortened ramp. Courtyard paving keeps its staggered bonds.
        vec2 paving=ground, pitch=vec2(1.64,1.12), keyOffset=vec2(0.);
        float footfall=0., edgeDeposit=0.;
        if(vFinish==11.) {
          vec2 road=streetOffset(ground);
          float across=vStreetTurn>.5 ? road.y : road.x;
          float street=vStreetTurn>.5 ? ground.y-road.y : ground.x-road.x;
          paving=vec2(abs(across)-${(halfRoad + .5).toFixed(4)},vStreetTurn>.5 ? ground.x : ground.y);
          pitch=vec2(1.,1.46);
          keyOffset=vec2(street*.137,sign(across)*17.31);
          // A walked middle and quieter margins span complete slabs. Keep that
          // history off corner landings, where the walking direction changes.
          float alongJunction=abs(vStreetTurn>.5 ? road.x : road.y);
          float straight=smoothstep(${(halfRoad + 1).toFixed(4)},${(halfRoad + 5).toFixed(4)},alongJunction)
            *step(0.,paving.x)*step(paving.x,3.);
          float use=.62+.38*cityNoise(vec2(paving.y*.065,keyOffset.x));
          footfall=(1.-smoothstep(.50,1.35,abs(paving.x-1.55)))*straight*use;
          edgeDeposit=(1.-smoothstep(.12,.55,min(paving.x,3.-paving.x)))*straight*(.44+.56*use);
        }
        vec2 slab=paving/pitch;
        if(vFinish==2.) slab.x+=.5*mod(floor(slab.y),2.);
        vec2 cell=floor(slab), local=fract(slab), cellKey=cell+keyOffset;
        float seam=max(streetJoint(slab.x,.010),streetJoint(slab.y,.010));
        float age=cityHash(cellKey+18.41), tone=cityHash(cellKey+3.7);
        float wear=cityNoise(ground*.17), aggregate=streetGrain(ground*3.8+9.2);
        float pores=streetGrain(ground*13.3+72.4);
        // Quarter-turns and offsets belong to slabs, while derivatives stay in
        // continuous world metres rather than exploding at each slab boundary.
        float turn=floor(cityHash(cellKey+81.7)*4.)*1.570796327;
        mat2 textureTurn=mat2(cos(turn),-sin(turn),sin(turn),cos(turn));
        vec2 concreteUV=paving/2.1;
        vec3 concreteTexture=streetTextureGrad(textureTurn*concreteUV+vec2(tone,age)*13.7,
          vec2(1.,0.),textureTurn*dFdx(concreteUV),textureTurn*dFdy(concreteUV));
        float concreteHeight=dot(concreteTexture,vec3(.2126,.7152,.0722))-1.;
        vec2 slabEdge=min(local,1.-local)*pitch;
        float inset=min(slabEdge.x,slabEdge.y);
        float arris=(1.-smoothstep(.012,.055+fwidth(inset),inset))*(1.-seam);
        float repaired=smoothstep(.68,.85,wear)*smoothstep(.21,.52,age);
        vec2 corner=step(vec2(.5),vec2(cityHash(cellKey+37.1),cityHash(cellKey+63.8)));
        float chipped=(1.-smoothstep(.025,.13,length((local-corner)*pitch)))*smoothstep(.83,.94,age);
        float line=(local.x-(.18+.51*local.y+.055*sin(local.y*8.+age*5.)))*pitch.x;
        float crack=streetHairline(line,.006)*(1.-smoothstep(.61,.87,local.y))*smoothstep(.89,.96,age)*(1.-repaired);
        float settlement=(local.x*(1.-local.x)+local.y*(1.-local.y))*(age-.5);
        diffuseColor.rgb*=(.89+.17*tone)*(.96+.08*wear)*(1.-.40*seam-.24*chipped-.38*crack+.055*arris);
        diffuseColor.rgb*=1.+repaired*(.105+.05*tone)-.065*(aggregate-.5)+.035*(pores-.5);
        diffuseColor.rgb*=mix(vec3(1.),concreteTexture,.67-.20*repaired);
        diffuseColor.rgb*=vec3(1.)+.024*footfall+vec3(.035,.021,-.008)*edgeDeposit;
        wetFilm=uWet*(.35+.19*seam+.09*(1.-wear)+.07*edgeDeposit-.04*footfall);
        diffuseColor.rgb*=1.-.18*wetFilm;
        relief=(.003*aggregate+.0015*pores+.006*concreteHeight)*(1.-.28*footfall)
          -.018*seam-.003*arris-.008*chipped-.009*crack+.006*settlement;
        surfaceRoughness=.87+.055*seam-.055*repaired+.035*(1.-aggregate)-.065*footfall+.03*edgeDeposit-.035*concreteHeight;
      } else if(vFinish==31. && top>.5) {
        // Cast warning tiles have an ordered dome field. Their local lattice
        // follows the physical tile, and averages into a quiet mineral surface
        // when individual heads are smaller than a pixel.
        vec2 tile=vBoxLocal.xz, inset=max(vec2(0.),vBoxHalf.xz-abs(tile));
        float rim=min(inset.x,inset.y);
        float border=1.-smoothstep(.012,.036+fwidth(rim),rim);
        vec2 dotCell=(fract(tile/.15+.5)-.5)*.15;
        float radius=length(dotCell);
        float pixel=max(length(dFdx(tile)),length(dFdy(tile)));
        float resolved=1.-smoothstep(.075,.16,pixel);
        float dome=1.-smoothstep(.021,.038+min(.025,pixel*.5),radius);
        float crown=1.-smoothstep(.014,.028+min(.020,pixel*.4),radius);
        dome=mix(.155,dome,resolved)*smoothstep(.025,.06,rim);
        crown=mix(.062,crown,resolved)*smoothstep(.025,.06,rim);
        float grain=streetGrain(ground*9.4+37.6);
        diffuseColor.rgb*=.96+.07*(grain-.5)+.035*crown-.045*dome*(1.-crown)-.065*border;
        diffuseColor.rgb*=mix(vec3(1.),streetTexture(ground/1.8,vec2(1.,0.)),.28);
        wetFilm=uWet*(.38+.09*(1.-dome));
        diffuseColor.rgb*=1.-.20*wetFilm;
        relief=.0045*dome*resolved+.0018*grain-.002*border;
        surfaceRoughness=.87-.10*crown+.04*border;
      } else if(vFinish==29.) {
        // Joint ends, a rubbed arris and a darker lower face belong to the real
        // concrete piece. Utility collars can share this finish at their own height.
        vec2 inset=max(vec2(0.),vBoxHalf.xz-abs(vBoxLocal.xz));
        float edge=min(inset.x,inset.y), endInset=vBoxHalf.x>vBoxHalf.z ? inset.x : inset.y;
        float joint=1.-smoothstep(.008,.048+fwidth(endInset),endInset);
        float arris=(1.-smoothstep(.013,.065+fwidth(edge),edge))*top;
        vec2 stone=top>.5 ? ground : vec2(vFacade.x+vWall.w,vCityWorld.y);
        float aggregate=streetGrain(stone*4.1+13.8), pores=streetGrain(stone*15.7+62.3);
        vec3 stoneTexture=streetTexture(stone/2.4,vec2(0.,1.));
        float stoneHeight=dot(stoneTexture,vec3(.2126,.7152,.0722))-1.;
        float lower=(1.-smoothstep(.05,.62,(vBoxLocal.y+vBoxHalf.y)/max(.01,2.*vBoxHalf.y)))*(1.-top);
        float runoff=lower*(.075+.08*cityNoise(stone*vec2(.84,3.2)));
        diffuseColor.rgb*=.94+.085*(aggregate-.5)+.045*(pores-.5)+.07*arris-.12*joint-runoff;
        diffuseColor.rgb*=mix(vec3(1.),stoneTexture,.63);
        wetFilm=uWet*(.30+.19*lower+.12*joint);
        diffuseColor.rgb*=1.-.19*wetFilm;
        relief=.003*aggregate+.0013*pores+.006*stoneHeight-.005*joint;
        surfaceRoughness=.88-.065*arris+.04*joint-.045*stoneHeight;
      } else if(vFinish==30.) {
        // Cast texture stays finer and quieter than the modeled grate ribs.
        // A rubbed rim reflects differently from the oxidized recessed iron.
        vec2 casting=top>.5 ? ground : vec2(vFacade.x+vWall.w,vCityWorld.y);
        float grain=streetGrain(casting*12.6+22.8), oxide=cityNoise(casting*.93+4.6);
        vec2 inset=max(vec2(0.),vBoxHalf.xz-abs(vBoxLocal.xz));
        float edge=(1.-smoothstep(.008,.038+fwidth(min(inset.x,inset.y)),min(inset.x,inset.y)))*top;
        diffuseColor.rgb*=.92+.065*(grain-.5)+.10*edge;
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.16,.96,.81),smoothstep(.60,.85,oxide)*.25);
        wetFilm=uWet*(.46+.10*(1.-edge));
        diffuseColor.rgb*=1.-.17*wetFilm;
        relief=.0018*grain;
        surfaceRoughness=.77-.14*edge+.035*(1.-grain);
      } else if (vFinish == 14. && top > .5) {
        vec2 pitch=vec2(.94,.53), course=ground/pitch;
        course.x+=.5*mod(floor(course.y),2.);
        vec2 q=abs((fract(course)-.5)*pitch)-vec2(.40,.195);
        float edge=length(max(q,vec2(0.)))+min(max(q.x,q.y),0.)-.045;
        float aa=clamp(fwidth(edge)*.65,.012,.075);
        float stone=1.-smoothstep(-aa,aa,edge), wear=cityHash(floor(course));
        vec2 stoneUV=ground/1.6;
        vec3 stoneTexture=streetTextureGrad(stoneUV+vec2(wear,cityHash(floor(course)+11.))*9.7,
          vec2(0.,1.),dFdx(stoneUV),dFdy(stoneUV));
        float stoneHeight=dot(stoneTexture,vec3(.2126,.7152,.0722))-1.;
        diffuseColor.rgb*=mix(.65,.87+.25*wear,stone);
        diffuseColor.rgb*=mix(vec3(1.),stoneTexture,.61*stone);
        relief=.052*(1.-smoothstep(-.10,.025,edge))+.007*stoneHeight*stone;
        wetFilm=uWet*(.50+.33*(1.-stone)+.14*wear);
        surfaceRoughness=.86+.07*(1.-stone)-.035*wear-.035*stoneHeight*stone;
      } else if (vFinish==22. && top>.5) {
        vec2 course=vBoxLocal.xz/vec2(1.52,1.15);
        course.x+=.5*mod(floor(course.y),2.);
        float joint=max(streetJoint(course.x,.014),streetJoint(course.y,.019)), grain=streetGrain(ground*3.1);
        diffuseColor.rgb*=(.86+.17*cityHash(floor(course))+.075*grain)*(1.-.27*joint);
        diffuseColor.rgb*=mix(vec3(1.),streetTexture(ground/2.3,vec2(0.,1.)),.45);
        relief=.016*grain-.024*joint; wetFilm=uWet*(.40+.19*joint);
        surfaceRoughness=.86+.06*joint;
      } else if (vFinish == 23. && top>.5) {
        float chip=streetGrain(ground*4.6)*.50+cityNoise(ground*.76)*.50;
        vec2 road=streetOffset(ground), street=abs(road);
        float across=min(street.x,street.y);
        float tyres=(1.-smoothstep(.36,1.08,min(abs(across-2.45),abs(across-4.25))))
          *carriagewayMask(ground,road,vCityWorld.y);
        float wear=.16+.11*cityNoise(ground*.095)+.14*tyres;
        if(chip<wear) discard;
        diffuseColor.rgb*=.61+.39*smoothstep(wear,.70,chip);
        wetFilm=.39*uWet;
        relief=.0015*chip;
        surfaceRoughness=.68+.10*(1.-chip);
      } else if(vFinish==24. && top>.5) {
        // A compacted repair has a pressed center and a thin sealed perimeter,
        // not the felt-roll laps used on roofs. Narrow sealant strips naturally
        // keep the darker finish across their width.
        vec2 inset=max(vec2(0.),vBoxHalf.xz-abs(vBoxLocal.xz));
        float edge=min(inset.x,inset.y);
        float seal=1.-smoothstep(.022,.095+fwidth(edge),edge);
        vec2 pressed=vec2(dot(ground,vBoxAxis),dot(ground,vec2(-vBoxAxis.y,vBoxAxis.x)));
        float aggregate=streetGrain(ground*7.2+28.4), roller=streetGrain(pressed*vec2(2.1,.42)+16.3);
        vec3 repairTexture=streetTexture(pressed/3.3,vec2(1.,1.));
        float repairHeight=dot(repairTexture,vec3(.2126,.7152,.0722))-1.;
        vec2 road=streetOffset(ground);
        float onRoad=carriagewayMask(ground,road,vCityWorld.y);
        standing=standingWater(ground,uWet,site.a)*openSky*onRoad;
        wetFilm=uWet*(.50+.11*seal)+standing*.35;
        diffuseColor.rgb*=(.92+.09*(aggregate-.5)+.065*(roller-.5)-.16*seal)*(1.-.32*wetFilm);
        diffuseColor.rgb*=mix(vec3(1.),repairTexture,.78*(1.-.65*seal));
        relief=(.0045*aggregate+.002*roller+.008*repairHeight-.0015*seal)*(1.-.80*wetFilm);
        surfaceRoughness=.82-.15*seal+.035*(aggregate-.5)-.05*repairHeight;
        diffuseColor.rgb=mix(diffuseColor.rgb,uHarborSky*.23,standing*.55);
      } else if(vFinish==25. && top>.5){
        vec2 uv=vBoxLocal.xz/max(vBoxHalf.xz,vec2(.01));
        float stain=1.-dot(uv,uv)+.63*(cityNoise(ground*1.8)-.5);
        if(stain<.15) discard;
        diffuseColor.rgb*=.86+.22*cityNoise(ground*2.1);
        wetFilm=.78*uWet; relief=-.014*stain;
        surfaceRoughness=.80;
      } else if(vGable>.5 && (vFinish==13. || (vFinish>=15. && vFinish<=17.))) {
        float boards=cityJoint(vFacade.y/.26,.031);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.18,.15),.53)*(.89-.19*boards+.10*cityNoise(vFacade*.85));
        relief=-.018*boards;
      } else if (vFinish>=15. && vFinish<=17.) {
        vec2 p=vBoxLocal.xz;
        // Lay courses across the fall of a pitched plane. Curved zinc caps carry seams over the ridge.
        if(abs(vCityFace.x)>abs(vCityFace.z)) p=p.yx;
        p.y+=vBoxLocal.y*.38*sign(abs(vCityFace.x)>abs(vCityFace.z)?vCityFace.x:vCityFace.z);
        vec2 course=p/(vFinish==16.?vec2(.63,.53):vec2(.84,.49));
        course.x+=.5*mod(floor(course.y),2.);
        float lap=cityJoint(course.y,.029), joint=cityJoint(course.x,.025);
        float wear=cityHash(floor(course));
        if(vFinish==17.){
          float seam=cityJoint(p.x*.97,.032);
          float sheet=cityHash(vec2(floor(p.x*.97),floor(vWall.w)));
          float runoff=smoothstep(.54,.84,cityNoise(vec2(p.x*2.,p.y*.18)+vWall.w));
          diffuseColor.rgb*=(.83+.18*sheet+.11*cityNoise(p*.31)+.15*seam)*(1.-.18*runoff);
          relief=.025*seam; wetFilm=.70*uWet;
        } else {
          float roll=vFinish==16.?.5+.5*cos(course.x*6.283):0.;
          diffuseColor.rgb*=(.78+.28*wear+.10*roll)*(1.-.25*lap-.12*joint);
          relief=.045*roll-.027*lap-.019*joint;
          wetFilm=uWet*(vFinish==16.?.47:.36);
        }
      } else if (vFinish == 32. && top > .5) {
        // Continuous world coordinates keep the grain and staggered joints
        // aligned as the promenade streams in separate spatial tiles.
        vec2 timber=ground;
        float row=floor(timber.y/.34), stagger=mod(row,3.)*1.21;
        vec2 board=vec2((timber.x+stagger)/3.63,timber.y/.34);
        vec2 cell=floor(board), local=fract(board);
        float tone=cityHash(cell+17.3), edge=streetJoint(board.y,.018);
        float end=streetJoint(board.x,.0035);
        float fiber=cityNoise(vec2(timber.x*.34,timber.y*22.));
        float grain=cityNoise(vec2(timber.x*.95+fiber*.18,timber.y*53.));
        vec2 knot=vec2((local.x-.25-tone*.45)*3.63,(local.y-.5)*.34);
        float knotMask=(1.-smoothstep(.025,.13,length(knot*vec2(.34,1.))))*step(.70,tone);
        float bleached=cityNoise(timber*.075);
        vec2 bolt=vec2(min(local.x,1.-local.x)*3.63-.12,abs(local.y-.5)*.34-.105);
        float nail=1.-smoothstep(.014,.026+max(fwidth(timber.x),fwidth(timber.y))*.60,length(bolt));
        float wear=smoothstep(.20,.85,cityNoise(timber*vec2(.13,.09)));
        diffuseColor.rgb*=(.86+.23*tone+.085*(fiber-.5)+.055*(grain-.5))*(1.-.34*edge-.25*end-.22*knotMask-.42*nail);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.10,1.08,1.02),bleached*.27);
        wetFilm=uWet*(.37+.18*edge+.12*(1.-wear));
        diffuseColor.rgb*=1.-wetFilm*.23;
        relief=.003*fiber+.0015*grain-.012*edge-.010*end-.004*nail;
        surfaceRoughness=.87-.12*wear-.13*wetFilm;
      } else if (vFinish == 3. && top > .5) {
        // Overlapping felt rolls, staggered end laps and old bitumen repairs.
        vec2 roll=vBoxLocal.xz/vec2(1.18,6.8);
        roll.y+=.37*floor(roll.x);
        float seam=max(cityJoint(roll.x,.025),cityJoint(roll.y,.008));
        float lap=cityHash(floor(roll)+floor(vWall.w));
        diffuseColor.rgb*=.91+.16*lap;
        float coating=cityNoise(ground*.44);
        diffuseColor.rgb *= .78+.24*coating+.14*seam+.095*cityNoise(ground*2.2);
        relief=.027*coating+.045*seam;
        wetFilm = .57*uWet;
      } else if (((vFinish>=4. && vFinish<=7.) || (vFinish>=18. && vFinish<=21.)) && top<.5) {
        bool brick=vFinish==4., steel=vFinish==6., curtainWall=vFinish==7., timber=vFinish==18.;
        bool civic=vFinish==19. || vFinish==5., sash=vFinish==20., deco=vFinish==21.;
        float elevation = vFacade.y + vWall.y;
        vec2 course=vec2(vFacade.x,elevation)/(brick?vec2(.58,.235):vec2(2.35,.86));
        course.x+=.5*mod(floor(course.y),2.);
        float joint=timber?cityJoint(elevation/.25,.037):sash?cityJoint(elevation/.54,.023):
          max(cityJoint(course.x,.018),cityJoint(course.y,.024));
        float grain=cityNoise(vec2(vFacade.x*.64+vWall.w,elevation*.35));
        diffuseColor.rgb*=steel?.90+.08*cos(vFacade.x*9.2):(.90+.10*grain+.08*cityHash(floor(course)))*(1.-.22*joint);
        relief=steel?.015*cos(vFacade.x*9.2):-.022*joint;
        // Whole bays fit between corner piers. Every wing uses the same floor datum.
        // Leave small structural pieces, partial floors and the entrance level solid.
        float floorH=civic?3.85:steel?4.15:3.2, row=floor(elevation/floorH);
        float sill=row*floorH+(steel?1.75:.85), head=sill+(steel?1.35:civic?2.10:1.62);
        float count=max(1.,floor((vWall.x-.80)/(steel?4.8:civic?3.35:3.1)));
        float pitch=(vWall.x-.80)/count, along=(vFacade.x+vWall.x*.5-.40)/max(.1,pitch);
        float halfPane=min(pitch*.34,steel?1.58:curtainWall?1.5:civic?1.08:sash?.71:.86);
        bool complete=vWall.z>.5 && vWall.x>2.8 && sill>=vWall.y+.22 && head<=vWall.y+2.*vBoxHalf.y-.28
          && along>=0. && along<count && (row>0. || vWall.z<1.5);
        if(complete){
          vec2 p=vec2((fract(along)-.5)*pitch,elevation-(head+sill)*.5);
          vec2 edge=abs(p)-vec2(halfPane,(head-sill)*.5), aa=max(fwidth(p)*.60,vec2(.016));
          float frame=1.-max(smoothstep(-aa,aa,edge).x,smoothstep(-aa,aa,edge).y);
          vec2 inner=smoothstep(-aa,aa,edge+vec2(.10,.105));
          float pane=1.-max(inner.x,inner.y);
          float room=cityHash(vec2(floor(along)+vWall.w,row+vWall.w*.61));
          float mullion=1.-smoothstep(.025,.07+aa.x,abs(p.x));
          float rail=1.-smoothstep(.025,.06+aa.y,abs(p.y-(sash?.06:.37)));
          float glass=pane*(1.-.88*max(mullion,rail));
          float blind=step(.65,room)*smoothstep(.18,.25+aa.y,p.y);
          vec3 light=mix(vec3(.78,.49,.23),vec3(.54,.70,.72),smoothstep(.77,.99,room));
          float lit=smoothstep(.53,.86,room)*(1.-blind*.72);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.095,.104,.096),frame*.87);
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.035,.064,.077),light*.33,lit)+blind*.07,glass);
          cityEmission=glass*lit*light*.33; glassPane=glass; relief-=frame*.064;
        }
        float damp=(1.-smoothstep(.18,1.75+.64*grain,elevation))*(.12+.18*grain);
        float run=cityNoise(vec2(vFacade.x*1.4+vWall.w,elevation*.10));
        diffuseColor.rgb*=1.-damp-.11*smoothstep(.58,.90,run);
        wetFilm=uWet*(.10+.34*smoothstep(.56,.84,run))*(1.-glassPane);
        diffuseColor.rgb*=1.-wetFilm*.28;
      } else if(vFinish==12. || vFinish==13.) {
        float patina=cityNoise(ground*.48)+.4*cityNoise(ground*1.4);
        diffuseColor.rgb *= vFinish==12. ? .72+.39*patina : .87+.11*patina;
        wetFilm = uWet*(vFinish==12. ? .55 : .84);
        relief=.032*patina;
        if(vFinish==13. && top>.5){
          vec2 panel=(vBoxLocal.xz+vBoxHalf.xz)/vec2(4.1,2.5);
          float gasket=max(cityJoint(panel.x,.014),cityJoint(panel.y,.014));
          diffuseColor.rgb*=.89+.14*cityHash(floor(panel))-.33*gasket;
          relief-=.025*gasket;
        }
      } else if (vFinish == 8. || vFinish == 10. || vFinish==26. || vFinish==27.) {
        float cluster=cityNoise(ground*1.35+vCityWorld.y*.65);
        float sunward=.14*vCityFace.y+.08*vCityFace.z;
        float hue=clamp((vColor.r-.20)*1.25+.32*cluster+sunward,0.,1.);
        vec3 leaf=mix(uLeafDark,uLeafLight,hue)*(.79+.32*cluster);
        if(vFinish==26.) {
          vec3 petals=mix(vec3(.59,.22,.28),vec3(1.,.82,.77),smoothstep(.23,.79,cluster)+.04*vCityFace.y);
          leaf=mix(leaf,petals,uSeason.z*smoothstep(.18,.58,cluster+sunward));
        }
        if(vFinish==27.) leaf=mix(vec3(.027,.069,.054),vec3(.105,.21,.16),cluster+sunward);
        diffuseColor.rgb=vFinish==10. ? uFlower*(.75+.30*cluster) : leaf;
      } else if (vFinish == 9. && top > .5) {
        vec3 grass=uSeason.x*vec3(.25,.21,.087)+uSeason.y*vec3(.19,.16,.12)
          +uSeason.z*vec3(.15,.30,.088)+uSeason.w*vec3(.10,.21,.065);
        diffuseColor.rgb=mix(diffuseColor.rgb,grass,.65)*(.74+.38*cityNoise(ground*.61));
      }
      if(top>.5 && vCityWorld.y<.42 && uLitter>.005) {
        vec2 street=streetAxes(ground);
        float kerb=smoothstep(5.2,6.75,min(street.x,street.y))*(1.-smoothstep(7.3,8.7,min(street.x,street.y)));
        float source=site.g*uSeason.x+site.b*uSeason.z;
        float drift=source*(.63+.37*cityNoise(ground*.57))+kerb*(.20+.42*site.a)*uSeason.x;
        if(drift>.08) {
          vec2 tile=ground*2.2, cell=floor(tile);
          float seed=cityHash(cell), turn=seed*6.283;
          vec2 bit=fract(tile)-(.32+.36*vec2(seed,cityHash(cell+11.)));
          bit=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*bit;
          float leaf=1.-smoothstep(.13,.24+min(.09,fwidth(bit.x)),abs(bit.x)*.81+abs(bit.y)*1.92);
          vec3 litter=mix(uLeafDark,uFlower,.22+.75*seed);
          diffuseColor.rgb=mix(diffuseColor.rgb,litter,leaf*smoothstep(.97-drift,.99-drift*.77,seed)*uLitter*.91);
        }
      }
      if(uRain>.015 && top>.5 && openSky>.01 && wetFilm>.15) {
        float waves=rainContact(ground,uWeatherTime,uRain)*uRain*openSky*(.16+.84*max(standing,wetFilm*.47));
        diffuseColor.rgb+=vec3(.057,.081,.096)*waves*(1.+.65*uStorm);
        relief+=waves*(.045+.020*uStorm);
        if(uStorm>.005) {
          // Flooded depressions retain their CPU-probed boundaries. The film
          // between them catches light across the same broad hazard patches
          // that reduce tire contact at speed.
          vec2 runoff=surfaceRunoff(ground,uWeatherTime,uWind);
          float sheet=uStorm*uRain*openSky*(.26+.74*max(standing,wetFilm));
          float basin=smoothstep(.30,.84,stormRoadPatch(ground));
          wetFilm=clamp(wetFilm+sheet*(.10+.30*basin),0.,1.);
          diffuseColor.rgb=mix(diffuseColor.rgb,uHarborSky*.22,basin*sheet*.14);
          relief+=runoff.x*sheet;
          vec2 street=streetAxes(ground);
          float gutter=smoothstep(4.9,6.6,min(street.x,street.y))
            *(1.-smoothstep(7.,7.8,min(street.x,street.y)));
          float catchment=gutter*site.a*(1.-smoothstep(.14,.38,vCityWorld.y));
          diffuseColor.rgb+=vec3(.095,.137,.158)*runoff.y*sheet*(.19+.81*catchment);
        }
      }
      float skyFace=smoothstep(.12,.78,vCityFace.y);
      if(vFinish==28.) {
        float grit=cityNoise(ground*2.3)+.35*cityNoise(ground*.64);
        float salt=smoothstep(-.36,.32,vBoxLocal.y/max(.02,vBoxHalf.y)+.56*(grit-.6));
        diffuseColor.rgb=mix(vec3(.20,.23,.23),vec3(.67,.74,.76),.20+.80*salt)*(.86+.19*grit);
        settledSnow=.92;
      } else if (uSnowCover>.001 && skyFace>.01) {
        // Crosswinds bend around blocks. Sample in a warped wind frame so powder
        // forms pockets and hooked tongues across the paving.
        vec2 downwind=mat2(.94,-.34,.34,.94)*ground;
        vec2 bend=texture2D(uCloudNoise,ground*.014+vec2(.17,.43)).rg-.5;
        float drift=cityNoise(downwind*vec2(.12,.21)+2.8*bend+vCityWorld.y*.07);
        float grain=cityNoise(ground*1.4);
        float crystals=cityNoise(ground*5.2);
        vec2 streets=streetAxes(ground);
        float edge=min(streets.x,streets.y);
        if((vFinish==1. || vFinish==23. || vFinish==24. || vFinish==25.)
          && carriagewayMask(ground,streetOffset(ground),vCityWorld.y)>.01) {
          float pack=streetPowder(ground,1.,grain);
          vec2 course=streets.x<streets.y ? ground : ground.yx;
          // Brine leaves a dark sheen along the tyre paths. The slush between them
          // breaks into narrow churned ridges, with salt and grains at the boundary.
          float churn=cityNoise(course*vec2(3.25,.77)+vec2(.9*grain,0.));
          float crust=smoothstep(.36-.14*uBlizzard,.52-.10*uBlizzard,
            pack+(crystals-.5)*.28+(churn-.5)*.33+drift*.12*uBlizzard);
          settledSnow=uSnowCover*(.035+.24*pack+crust*(.43+.24*churn));
          // A blizzard packs the road as well as the verge. Irregular strips of
          // exposed blue ice remain between the pale banks and churned ridges.
          settledSnow=mix(settledSnow,max(settledSnow,uSnowCover*(.36+.32*pack+.16*drift)),uBlizzard);
          packedIce=uSnowCover*(.25+.75*uBlizzard)
            *smoothstep(.22,.82,stormRoadPatch(ground))*openSky;
          settledSnow*=1.-packedIce*(.45+.18*uBlizzard);
          wetFilm=max(wetFilm,uSnowCover*(1.-crust)*(.29+.28*churn));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.27,.32),packedIce*.32);
          relief+=uSnowCover*(.034+.025*uBlizzard)*churn;
        } else {
          float swept=0.;
          if(vCityWorld.y<.35 && vFinish!=9.) {
            swept=.46+.15*(1.-smoothstep(.55,1.65,abs(edge-8.85)));
            if(vFinish==14. || vFinish==22.) swept+=.085;
          }
          vec2 inset=max(vec2(0.),vBoxHalf.xz-abs(vBoxLocal.xz));
          float lip=(1.-smoothstep(.15,1.55,min(inset.x,inset.y)))*.14*smoothstep(.32,1.3,vCityWorld.y);
          float upwindHeight=roofHeight(weatherSite(ground-vec2(4.2,1.5)));
          float shelter=smoothstep(.7,4.5,upwindHeight-vCityWorld.y);
          float deposit=.40+.40*drift+.13*grain+.14*shelter+lip-swept*(1.-.58*uBlizzard);
          deposit+=uBlizzard*(.08+.16*shelter+.10*drift);
          deposit+=.095*cityNoise(ground*vec2(2.3,4.1));
          if(vFinish==13. || vFinish==7.) deposit-=.22;
          if(vCityWorld.y>1.) {
            // Exposed ridges scour first. The lee slope and the foot of the parapet hold powder.
            deposit-=.27*max(0.,dot(vCityFace.xz,vec2(-.94,-.34)))+.10*(1.-drift);
          }
          float crust=smoothstep(.63-.32*uSnowCover,.74-.32*uSnowCover,deposit+(crystals-.5)*.21);
          settledSnow=(.12+.85*crust)*min(1.,uSnowCover*1.45);
        }
        settledSnow*=skyFace*openSky;
        // Wind-carved ridges have metre-scale shadows; tiny crystals converge
        // toward an average at distance instead of flickering over the street.
        float dune=sin(dot(downwind,vec2(.78,2.9))+drift*6.1);
        float duneAA=1.-smoothstep(1.2,3.5,fwidth(dot(downwind,vec2(.78,2.9))));
        float carving=dune*duneAA*uBlizzard*(.35+.65*drift);
        vec3 powder=mix(vec3(.44,.53,.60),vec3(.85,.89,.90),.11+.46*drift+.24*grain+.17*crystals);
        powder*=1.+carving*.065;
        diffuseColor.rgb=mix(diffuseColor.rgb,powder,settledSnow*.96);
        relief=mix(relief,.044*drift+.023*grain+carving*.021,settledSnow);
      }
    `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      if(surfaceRoughness>=0.) roughnessFactor=clamp(surfaceRoughness,.20,.98);
      if(vFinish==3.) roughnessFactor=.59;
      if(vFinish==15. || vFinish==16.) roughnessFactor=.71;
      if(vFinish==17.) roughnessFactor=.44;
      if(vFinish==12.) roughnessFactor=.37;
      if(vFinish==13.) roughnessFactor=.16;
      roughnessFactor=mix(roughnessFactor,.21,glassPane);
      // A wet film leaves the aggregate readable; a filled depression has a smooth
      // water surface that can resolve a passing lightbar instead of a grey wash.
      roughnessFactor=mix(roughnessFactor,.20,clamp(wetFilm*(1.08+.22*wetFilm),0.,1.));
      roughnessFactor=mix(roughnessFactor,.085+.055*uRain,smoothstep(.12,.88,standing));
      roughnessFactor=mix(roughnessFactor,.93,settledSnow);
      roughnessFactor=mix(roughnessFactor,.25,packedIce*(1.-settledSnow));
    `).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      if(vFinish==1. || vFinish==2. || vFinish==11. || vFinish==14. || vFinish==22.
        || vFinish==23. || vFinish==24. || vFinish==25. || vFinish==29. || vFinish==31. || vFinish==32.) metalnessFactor=0.;
      if(vFinish==12.) metalnessFactor=.59;
      if(vFinish==6. || vFinish==3. || vFinish==17.) metalnessFactor=.28;
      if(vFinish==13.) metalnessFactor=.26;
      if(vFinish==30.) metalnessFactor=.58;
      metalnessFactor*=1.-settledSnow;
    `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      // Light rolls over a narrow, world-sized chamfer. The silhouette and voxel topology stay square.
      float bevel = min(.25,min(vBoxHalf.x,min(vBoxHalf.y,vBoxHalf.z))*.72);
      if(vFinish==29.) bevel=min(bevel,.032);
      if(vFinish==30.) bevel=min(bevel,.018);
      bool flatFace=max(abs(vCityFace.x),max(abs(vCityFace.y),abs(vCityFace.z)))>.9999;
      if(flatFace && bevel>.016 && vFinish!=1. && vFinish!=2. && vFinish!=11.) {
        vec3 inset=max(vBoxHalf-abs(vBoxLocal),vec3(0.));
        vec3 aa=min(fwidth(vBoxLocal)*.55,vec3(.13));
        vec3 bend=(1.-abs(vCityFace))*sign(vBoxLocal)*(1.-smoothstep(vec3(0.),vec3(bevel)+aa,inset));
        float strength=vFinish==8. ? .56 : .84;
        vec3 n=vCityFace+bend*strength;
        if(vFinish==3. && top>.5) {
          float seam=fract(vBoxLocal.x/1.18+.5)-.5;
          n.x+=sign(seam)*(1.-smoothstep(.008,.065,abs(seam)))*.24;
        }
        if(vFinish==13. && top>.5) {
          n.z+=clamp(vBoxLocal.z/max(.1,vBoxHalf.z),-1.,1.)*.24;
        }
        vec3 worldN=vec3(vBoxAxis.x*n.x-vBoxAxis.y*n.z,n.y,vBoxAxis.y*n.x+vBoxAxis.x*n.z);
        normal=normalize(mat3(viewMatrix)*worldN);
      }
      // A height in metres gives mortar, aggregate and recessed glass the same scale at either zoom.
      vec3 screenX=dFdx(-vViewPosition), screenY=dFdy(-vViewPosition);
      vec3 across=cross(screenY,normal), along=cross(normal,screenX);
      float area=dot(screenX,across);
      vec3 gradient=dFdx(relief)*across+dFdy(relief)*along;
      if(abs(area)>.000001) normal=normalize(normal-clamp(gradient/area,vec3(-.64),vec3(.64))*(1.-uSnowCover*top*.8));
    `).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance = (totalEmissiveRadiance*vColor.rgb + cityEmission)*cityGridPower(vCityWorld.xz);
    `);
  };
  material.customProgramCacheKey = () => 'vesper-city-finishes-v14-lifeline';
}
