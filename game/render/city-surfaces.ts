import * as THREE from 'three';

/** One per-instance finish lets a whole neighborhood share the same draw calls. */
export const Finish = { paint: 0, asphalt: 1, paving: 2, roof: 3, brick: 4, limestone: 5, steel: 6, glass: 7, foliage: 8, lawn: 9, flower: 10, sidewalk: 11, copper: 12, skylight: 13, setts: 14, slate: 15, tile: 16, zinc: 17, weatherboard: 18, civicStone: 19, sash: 20, deco: 21, terrace: 22 } as const;
export type FinishId = typeof Finish[keyof typeof Finish];

/** Width and depth of the top face, then its offset as fractions of the full footprint. */
export type RoofProfile = readonly [number, number, number, number, ('front' | 'back')?];
export const shapeCityVertex = `
  if(cityPlan!=0.) transformed.x=mix(position.x,position.x*cityProfile.x+cityProfile.z*.5,position.z*cityPlan+.5);
  else transformed.xz=mix(position.xz,position.xz*cityProfile.xy+cityProfile.zw*.5,position.y+.5);
  if(cityFinish==8.) transformed*=1.-.86*uBare;`;

export function cityUniforms() {
  return {
    uWet: { value: .9 }, uRain: { value: .62 }, uLitter: { value: .75 }, uSnowCover: { value: 0 }, uBare: { value: 0 },
    uLeafDark: { value: new THREE.Color(0x994827) }, uLeafLight: { value: new THREE.Color(0xd69b45) },
    uFlower: { value: new THREE.Color(0xd79150) }, uWeatherTime: { value: 0 }, uWind: { value: .46 },
    uHarborSky: { value: new THREE.Color(0x657f95) },
    uDistrictLight: { value: null as THREE.Texture | null }, uDistrictBounds: { value: new THREE.Vector4() },
    uShadowScale: { value: new THREE.Vector2(1/240, 260) }, uSunSpread: { value: .14 },
    uKeyDirection: { value: new THREE.Vector3(-.94, .96, .52).normalize() },
  };
}
export type CityUniforms = ReturnType<typeof cityUniforms>;

const hashAndNoise = `
float cityHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float cityNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(cityHash(i),cityHash(i+vec2(1,0)),f.x),mix(cityHash(i+vec2(0,1)),cityHash(i+1.),f.x),f.y);
}
float cityJoint(float p, float width) {
  return 1. - smoothstep(width, width + max(.001,fwidth(p)), abs(fract(p+.5)-.5));
}`;

/** World-scale courses and glazing retain their size on narrow garages and forty-metre offices alike. */
export function finishMaterial(material: THREE.MeshStandardMaterial, uniforms: CityUniforms): void {
  const bevelFrame = 'varying vec3 vBoxLocal, vBoxHalf; varying vec2 vBoxAxis;';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      attribute float cityFinish, cityPlan; attribute vec4 cityProfile;
      uniform float uBare;
      ${bevelFrame}
      varying vec3 vCityWorld; varying vec2 vFacade; varying vec3 vCityFace; varying float vFinish;
    `).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      // Transform the four side planes of the roof frustum before Three applies the instance normal matrix.
      if(cityPlan!=0.) objectNormal.z+=abs(normal.x)*(.5*(1.-cityProfile.x)-normal.x*cityProfile.z*.5)*cityPlan;
      else objectNormal.y+=dot(abs(normal.xz),.5*(1.-cityProfile.xy)-normal.xz*cityProfile.zw*.5);
    `).replace('#include <begin_vertex>', `#include <begin_vertex>
      ${shapeCityVertex}
      vec3 extent = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vFinish=cityFinish; vCityFace=normalize(objectNormal/extent);
      vBoxHalf = extent*.5; vBoxLocal=transformed*extent; vBoxAxis=instanceMatrix[0].xz/extent.x;
      vFacade = vec2(abs(normal.x) > .5 ? position.z * extent.z : position.x * extent.x, (position.y + .5) * extent.y);
      vCityWorld = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vCityWorld; varying vec2 vFacade; varying vec3 vCityFace; varying float vFinish;
      uniform float uWet, uRain, uLitter, uWeatherTime, uSnowCover;
      uniform vec3 uLeafDark, uLeafLight, uFlower;
      ${bevelFrame}
      ${hashAndNoise}
    `).replace('#include <color_fragment>', `#include <color_fragment>
      vec2 ground = vCityWorld.xz;
      float top = step(.65,vCityFace.y), wetFilm = 0., glassPane=0., relief=0.;
      vec3 cityEmission = vec3(0.);
      if (vFinish == 1. && top > .5) {
        float aggregate = cityNoise(ground*.78);
        float pool = smoothstep(.33,.78,cityNoise(ground*vec2(.14,.36))*.68 + aggregate*.32);
        wetFilm = uWet*(.36+.64*pool);
        float grit=cityNoise(ground*3.9);
        relief=(.056*aggregate+.031*grit)*(1.-.88*wetFilm);
        diffuseColor.rgb*=.91+.16*grit;
        diffuseColor.rgb *= (.79+.34*aggregate)*(1.-.46*wetFilm);
        diffuseColor.rgb += vec3(.013,.026,.039)*wetFilm*wetFilm;
        if (uRain>.05 && wetFilm>.51) {
          vec2 cell=ground*.95;
          float seed=cityHash(floor(cell));
          float age=fract(uWeatherTime*(.68+seed*.48)+seed*9.);
          float radius=length((fract(cell)-.5)*vec2(1.,1.28));
          float ring=1.-smoothstep(.012,.055,abs(radius-age*.43));
          diffuseColor.rgb+=vec3(.045,.072,.086)*ring*(1.-age)*pool*uRain*smoothstep(.54,.83,seed);
        }
        // Ploughed carriageways keep their wheel lanes and paint readable.
        float lane = min(abs(mod(ground.x+40.,80.)-40.),abs(mod(ground.y+40.,80.)-40.));
        float slush = smoothstep(4.6,6.9,lane) + .16*smoothstep(1.5,2.9,abs(lane-3.4));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.46,.56,.63),clamp(slush*uSnowCover*(.46+.54*aggregate),0.,.87));
      } else if ((vFinish == 2. || vFinish == 11.) && top > .5) {
        // Human-scale paving, laid in staggered courses. Broad low-contrast
        // repairs sit beneath the joints rather than turning a yard into a grid.
        vec2 slab = ground / (vFinish == 11. ? vec2(.92,1.36) : vec2(1.64,1.12));
        slab.x += .5*mod(floor(slab.y),2.);
        float seam = max(cityJoint(slab.x,.009),cityJoint(slab.y,.012));
        float pavingWear = cityNoise(ground*.19);
        diffuseColor.rgb *= (.91+.12*cityHash(floor(slab)))*(1.-.14*seam)*(.94+.10*pavingWear);
        float stoneGrain=cityNoise(ground*2.24);
        relief=.016*stoneGrain-.024*seam;
        diffuseColor.rgb*=.93+.15*stoneGrain;
        wetFilm = .42*uWet;
        if(vFinish==11. && uLitter>.01) {
          vec2 drift=ground*1.15, cell=floor(drift);
          float seed=cityHash(cell+17.8);
          vec2 bit=fract(drift)-vec2(.24+.5*seed,.27+.43*cityHash(cell.yx));
          bit.y+=bit.x*(seed-.5)*1.2;
          float leaf=1.-smoothstep(.08,.20,length(bit*vec2(.95,2.4)));
          diffuseColor.rgb=mix(diffuseColor.rgb,uFlower,leaf*uLitter*smoothstep(.55,.86,seed)*.88);
        }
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
          diffuseColor.rgb*=.89+.14*cityNoise(p*.31)+.16*seam;
          relief=.025*seam; wetFilm=.70*uWet;
        } else {
          float roll=vFinish==16.?.5+.5*cos(course.x*6.283):0.;
          diffuseColor.rgb*=(.78+.28*wear+.10*roll)*(1.-.25*lap-.12*joint);
          relief=.045*roll-.027*lap-.019*joint;
          wetFilm=uWet*(vFinish==16.?.47:.36);
        }
      } else if(vFinish>=18. && vFinish<=21. && top<.5) {
        bool timber=vFinish==18., civic=vFinish==19., sash=vFinish==20.;
        vec2 bay=vec2(vFacade.x/(timber?3.3:civic?3.05:sash?3.05:3.8),(vFacade.y-.5)/(civic?3.85:3.12));
        vec2 pane=abs(fract(bay)-.5), dims=vec2(timber?.29:civic?.32:sash?.265:.44,civic?.37:.34);
        vec2 border=smoothstep(dims,dims+max(fwidth(bay),vec2(.002)),pane);
        float opening=(1.-max(border.x,border.y))*step(.95,vFacade.y);
        float trim=timber?cityJoint(vFacade.y/.31,.046):civic?cityJoint(vFacade.y/.96,.023):sash?cityJoint(vFacade.y/.59,.021):cityJoint(bay.x,.031);
        float sill=smoothstep(.29,.32,pane.y)*(1.-smoothstep(.38,.405,pane.y))*(1.-smoothstep(dims.x+.023,dims.x+.06,pane.x));
        diffuseColor.rgb*=1.-.22*trim+.21*sill;
        float room=cityHash(floor(bay)+floor(vCityWorld.xz*.016)*9.);
        vec3 lamp=vFinish==21.?mix(vec3(.96,.52,.24),vec3(.53,.72,.91),smoothstep(.65,.93,room)):mix(vec3(.98,.62,.32),vec3(.58,.76,.77),smoothstep(.64,.94,room));
        float bars=civic?max(cityJoint(bay.x+.5,.027),cityJoint(bay.y+.29,.022)):sash?max(cityJoint(bay.y+.5,.025),cityJoint(bay.x+.5,.019)):vFinish==21.?cityJoint(bay.x*3.,.025):cityJoint(bay.x+.5,.028);
        float shade=1.-.57*step(.67,room)*smoothstep(.53,.60,fract(bay.y));
        float occupied=smoothstep(.37,.67,room)*(1.-.86*bars)*shade;
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.025,.048,.062),lamp*.34,occupied),opening);
        cityEmission=lamp*occupied*opening*.52; glassPane=opening; relief=-.10*opening-.021*trim+.027*sill;
      } else if (vFinish == 3. && top > .5) {
        float seam = cityJoint(ground.x*.52,.022);
        float coating=cityNoise(ground*.44);
        diffuseColor.rgb *= .78+.24*coating+.14*seam+.095*cityNoise(ground*2.2);
        relief=.027*coating+.045*seam;
        wetFilm = .57*uWet;
      } else if (vFinish >= 4. && vFinish <= 7. && top < .5) {
        bool brick = vFinish == 4., metal = vFinish == 6., glass = vFinish == 7.;
        vec2 course = vFacade / (brick ? vec2(1.18,.45) : vec2(3.1,1.45));
        course.x += .5*mod(floor(course.y),2.);
        float mortar = max(cityJoint(course.x,.016),cityJoint(course.y,.028));
        diffuseColor.rgb *= metal ? .88+.12*cos(vFacade.x*9.2) : (.91+.15*cityHash(floor(course)))*(1.-.25*mortar);
        vec2 bay = vec2(vFacade.x/(glass ? 3.35 : metal ? 5.4 : 4.05), (vFacade.y-1.25)/3.25);
        vec2 pane = fract(bay) - .5;
        vec2 bounds = glass ? vec2(.455,.40) : metal ? vec2(.36,.22) : vec2(.30,.29);
        vec2 edge = smoothstep(bounds,bounds+max(fwidth(bay)*.8,vec2(.002)),abs(pane));
        float windowMask = (1.-max(edge.x,edge.y))*step(1.45,vFacade.y);
        relief=-.034*mortar-.13*windowMask;
        float room = cityHash(floor(bay) + floor(vCityWorld.xz*.013)*17.);
        vec3 light = mix(vec3(.97,.49,.18),vec3(.56,.86,.91),smoothstep(.63,.96,room));
        float blinds = 1.-.43*step(.57,room)*step(.09,pane.y);
        float mullion = 1.-.63*cityJoint(bay.x+.5,.018);
        float occupied = smoothstep(.44,.52,room)*blinds*mullion;
        glassPane=windowMask;
        diffuseColor.rgb = mix(diffuseColor.rgb,mix(vec3(.028,.062,.081),light*.48,occupied),windowMask);
        cityEmission = light * (.43+.32*room) * occupied * windowMask;
        diffuseColor.rgb *= .77+.23*smoothstep(0.,3.1,vFacade.y);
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
      } else if (vFinish == 8. || vFinish == 10.) {
        float cluster = cityHash(floor(vCityWorld.xz*.52));
        vec3 leaf = mix(uLeafDark,uLeafLight,clamp(.22+cluster*.5+vCityFace.y*.22,0.,1.));
        diffuseColor.rgb = (vFinish == 10. ? uFlower : leaf) * (.78+.22*vColor.g);
      } else if (vFinish == 9. && top > .5) {
        diffuseColor.rgb = mix(diffuseColor.rgb,uLeafDark,.22)*(.88+.18*cityNoise(ground*1.1));
      }
      float skyFace=smoothstep(.12,.78,vCityFace.y);
      if (uSnowCover > .001 && skyFace > .01 && vFinish != 1.) {
        float exposed = clamp((vCityWorld.y+.05)*.56,.20,1.);
        if (vFinish == 9. || vFinish == 11.) exposed = .86;
        float drift = cityNoise(ground*.38)*.38 + .62;
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.66,.77,.82),uSnowCover*exposed*drift*skyFace);
      }
    `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      if(vFinish==3.) roughnessFactor=.59;
      if(vFinish==15. || vFinish==16.) roughnessFactor=.71;
      if(vFinish==17.) roughnessFactor=.44;
      if(vFinish==12.) roughnessFactor=.37;
      if(vFinish==13.) roughnessFactor=.16;
      roughnessFactor=mix(roughnessFactor,.21,glassPane);
      roughnessFactor = mix(roughnessFactor,.18,wetFilm);
      roughnessFactor=mix(roughnessFactor,.86,uSnowCover*top*.87);
    `).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      if(vFinish==12.) metalnessFactor=.59;
      if(vFinish==6. || vFinish==3. || vFinish==17.) metalnessFactor=.28;
      if(vFinish==13.) metalnessFactor=.26;
      metalnessFactor*=1.-uSnowCover*top;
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
          float seam=fract(ground.x*.52+.5)-.5;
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
  material.customProgramCacheKey = () => 'vesper-city-finishes-v4';
}
