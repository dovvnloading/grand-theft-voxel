import * as THREE from 'three';
import { cloudNoiseSampler, sampleWeatherMap } from './weather-map';
import { dropWaves, roadSnow, roadWater, weatherNoise } from './weather-surfaces';

/** One per-instance finish lets a whole neighborhood share the same draw calls. */
export const Finish = { paint: 0, asphalt: 1, paving: 2, roof: 3, brick: 4, limestone: 5, steel: 6, glass: 7, foliage: 8, lawn: 9, flower: 10, sidewalk: 11, copper: 12, skylight: 13, setts: 14, slate: 15, tile: 16, zinc: 17, weatherboard: 18, civicStone: 19, sash: 20, deco: 21, terrace: 22, roadPaint: 23, tarPatch: 24, grime: 25, blossom: 26, needles: 27, snowbank: 28 } as const;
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
    uLeafDark: { value: new THREE.Color(0x994827) }, uLeafLight: { value: new THREE.Color(0xd69b45) },
    uFlower: { value: new THREE.Color(0xd79150) }, uWeatherTime: { value: 0 }, uWind: { value: .46 },
    uHarborSky: { value: new THREE.Color(0x657f95) },
    uDistrictLight: { value: null as THREE.Texture | null }, uDistrictBounds: bounds,
    uWeatherMap: { value: null as THREE.Texture | null }, uWeatherBounds: bounds,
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
}`;

/** World-scale courses and glazing retain their size on narrow garages and forty-metre offices alike. */
export function finishMaterial(material: THREE.MeshStandardMaterial, uniforms: CityUniforms): void {
  const bevelFrame = 'varying vec3 vBoxLocal, vBoxHalf; varying vec2 vBoxAxis;';
  // A finish selects a shader branch. Interpolation can move even a constant
  // integer slightly off its value and switch materials within one triangle.
  const faceVaryings = 'varying vec3 vCityWorld, vCityFace; varying vec2 vFacade; varying vec4 vWall; flat varying float vGable, vFinish;';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      attribute float cityFinish, cityPlan, cityRooms; attribute vec4 cityProfile;
      uniform float uBare,uWind,uWeatherTime,uSnowCover; uniform vec4 uSeason;
      ${bevelFrame}
      ${faceVaryings}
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
      uniform float uWet, uRain, uLitter, uWeatherTime, uSnowCover;
      uniform vec3 uLeafDark, uLeafLight, uFlower, uHarborSky; uniform vec4 uSeason;
      ${bevelFrame}
      ${hashAndNoise}
      ${cloudNoiseSampler}
      ${sampleWeatherMap}
      ${roadWater}
      ${roadSnow}
      ${dropWaves}
    `).replace('#include <color_fragment>', `#include <color_fragment>
      vec2 ground = vCityWorld.xz;
      float top = step(.65,vCityFace.y), wetFilm = 0., glassPane=0., relief=0.;
      vec3 cityEmission = vec3(0.);
      float standing=0., settledSnow=0.;
      vec4 site=weatherSite(ground);
      // Small roof details are finer than the 2.5 m exposure grid. Give eaves a soft edge.
      float openSky=smoothstep(-2.5,.15,vCityWorld.y-roofHeight(site));
      if (vFinish == 1. && top > .5) {
        float aggregate = cityNoise(ground*.78);
        standing=standingWater(ground,uWet,site.a)*openSky;
        wetFilm = uWet*(.23+.24*aggregate)+standing*.52;
        float grit=cityNoise(ground*3.9);
        relief=(.056*aggregate+.031*grit)*(1.-.88*wetFilm);
        diffuseColor.rgb*=.91+.16*grit;
        diffuseColor.rgb *= (.79+.34*aggregate)*(1.-.46*wetFilm);
        float riffle=cityNoise(ground*vec2(.62,2.6)+vec2(0.,uWeatherTime*.32));
        diffuseColor.rgb=mix(diffuseColor.rgb,uHarborSky*(.19+.085*riffle),standing*.68);
      } else if ((vFinish == 2. || vFinish == 11.) && top > .5) {
        // Human-scale paving, laid in staggered courses. Broad low-contrast
        // repairs sit beneath the joints rather than turning a yard into a grid.
        vec2 slab = ground / (vFinish == 11. ? vec2(.92,1.36) : vec2(1.64,1.12));
        slab.x += .5*mod(floor(slab.y),2.);
        float seam = max(cityJoint(slab.x,.009),cityJoint(slab.y,.012));
        float pavingWear = cityNoise(ground*.19);
        diffuseColor.rgb *= (.91+.12*cityHash(floor(slab)))*(1.-.14*seam)*(.94+.10*pavingWear);
        // Settled slabs chip first at their corners. A repaired course has a
        // different aggregate and a hairline that branches out of the joint.
        vec2 cell=floor(slab), local=fract(slab);
        float age=cityHash(cell+18.41), repaired=smoothstep(.60,.80,pavingWear);
        float aggregate=cityNoise(ground*4.);
        diffuseColor.rgb*=1.+repaired*(.09+.14*cityHash(cell)-.16*aggregate);
        float chipped=1.-smoothstep(.035,.14,length((local-vec2(1.,0.))*vec2(1.4,1.)));
        diffuseColor.rgb*=1.-.33*chipped*smoothstep(.69,.92,age);
        float line=local.x-(.18+.51*local.y+.09*sin(local.y*9.+age*5.));
        float aa=clamp(fwidth(line),.008,.07);
        float crack=(1.-smoothstep(.005,.007+aa,abs(line)))*(1.-smoothstep(.56,.84,local.y));
        diffuseColor.rgb*=1.-.47*crack*smoothstep(.83,.95,age);
        float stoneGrain=cityNoise(ground*2.24);
        relief=.016*stoneGrain-.024*seam;
        diffuseColor.rgb*=.93+.15*stoneGrain;
        wetFilm = .42*uWet;
      } else if (vFinish == 14. && top > .5) {
        vec2 pitch=vec2(.94,.53), course=ground/pitch;
        course.x+=.5*mod(floor(course.y),2.);
        vec2 q=abs((fract(course)-.5)*pitch)-vec2(.40,.195);
        float edge=length(max(q,vec2(0.)))+min(max(q.x,q.y),0.)-.045;
        float aa=clamp(fwidth(edge)*.65,.012,.075);
        float stone=1.-smoothstep(-aa,aa,edge), wear=cityHash(floor(course));
        diffuseColor.rgb*=mix(.65,.87+.25*wear,stone);
        relief=.052*(1.-smoothstep(-.10,.025,edge));
        wetFilm=uWet*(.50+.33*(1.-stone)+.14*wear);
      } else if (vFinish==22. && top>.5) {
        vec2 course=vBoxLocal.xz/vec2(1.52,1.15);
        course.x+=.5*mod(floor(course.y),2.);
        float joint=max(cityJoint(course.x,.014),cityJoint(course.y,.019)), grain=cityNoise(ground*3.1);
        diffuseColor.rgb*=(.86+.17*cityHash(floor(course))+.075*grain)*(1.-.27*joint);
        relief=.016*grain-.024*joint; wetFilm=uWet*(.40+.19*joint);
      } else if (vFinish == 23. && top>.5) {
        float chip=cityNoise(ground*4.6)*.50+cityNoise(ground*.76)*.50;
        vec2 street=abs(mod(ground+40.,80.)-40.);
        float across=min(street.x,street.y);
        float tyres=1.-smoothstep(.36,1.08,min(abs(across-2.),abs(across-4.)));
        float wear=.16+.11*cityNoise(ground*.095)+.14*tyres;
        if(chip<wear) discard;
        diffuseColor.rgb*=.61+.39*smoothstep(wear,.70,chip);
        wetFilm=.39*uWet;
      } else if(vFinish==25. && top>.5){
        vec2 uv=vBoxLocal.xz/max(vBoxHalf.xz,vec2(.01));
        float stain=1.-dot(uv,uv)+.63*(cityNoise(ground*1.8)-.5);
        if(stain<.15) discard;
        diffuseColor.rgb*=.86+.22*cityNoise(ground*2.1);
        wetFilm=.78*uWet; relief=-.014*stain;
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
      } else if ((vFinish == 3. || vFinish==24.) && top > .5) {
        // Overlapping felt rolls, staggered end laps and old bitumen repairs.
        vec2 roll=vBoxLocal.xz/vec2(1.18,6.8);
        roll.y+=.37*floor(roll.x);
        float seam=max(cityJoint(roll.x,.025),cityJoint(roll.y,.008));
        float lap=cityHash(floor(roll)+floor(vWall.w));
        diffuseColor.rgb*=.91+.16*lap;
        if(vFinish==24.) diffuseColor.rgb*=.75+.21*cityNoise(ground*2.1);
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
        diffuseColor.rgb+=vec3(.057,.081,.096)*waves;
        relief+=waves*.045;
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
        if((vFinish==1. || vFinish==23. || vFinish==25.) && edge<7.3 && vCityWorld.y<.30) {
          float pack=streetPowder(ground,1.,grain);
          vec2 course=streets.x<streets.y ? ground : ground.yx;
          // Brine leaves a dark sheen along the tyre paths. The slush between them
          // breaks into narrow churned ridges, with salt and grains at the boundary.
          float churn=cityNoise(course*vec2(3.25,.77)+vec2(.9*grain,0.));
          float crust=smoothstep(.36,.52,pack+(crystals-.5)*.28+(churn-.5)*.33);
          settledSnow=uSnowCover*(.035+.24*pack+crust*(.43+.24*churn));
          wetFilm=max(wetFilm,uSnowCover*(1.-crust)*(.29+.28*churn));
          relief+=uSnowCover*.034*churn;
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
          float deposit=.40+.40*drift+.13*grain+.14*shelter+lip-swept;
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
        vec3 powder=mix(vec3(.44,.53,.60),vec3(.85,.89,.90),.11+.46*drift+.24*grain+.17*crystals);
        diffuseColor.rgb=mix(diffuseColor.rgb,powder,settledSnow*.96);
        relief=mix(relief,.044*drift+.023*grain,settledSnow);
      }
    `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      if(vFinish==3.) roughnessFactor=.59;
      if(vFinish==15. || vFinish==16.) roughnessFactor=.71;
      if(vFinish==17.) roughnessFactor=.44;
      if(vFinish==12.) roughnessFactor=.37;
      if(vFinish==13.) roughnessFactor=.16;
      roughnessFactor=mix(roughnessFactor,.21,glassPane);
      roughnessFactor = mix(roughnessFactor,.18,wetFilm);
      roughnessFactor=mix(roughnessFactor,.93,settledSnow);
    `).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      if(vFinish==12.) metalnessFactor=.59;
      if(vFinish==6. || vFinish==3. || vFinish==17.) metalnessFactor=.28;
      if(vFinish==13.) metalnessFactor=.26;
      metalnessFactor*=1.-settledSnow;
    `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      // Light rolls over a narrow, world-sized chamfer. The silhouette and voxel topology stay square.
      float bevel = min(.25,min(vBoxHalf.x,min(vBoxHalf.y,vBoxHalf.z))*.72);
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
      totalEmissiveRadiance = totalEmissiveRadiance*vColor.rgb + cityEmission;
    `);
  };
  material.customProgramCacheKey = () => 'vesper-city-finishes-v8';
}
