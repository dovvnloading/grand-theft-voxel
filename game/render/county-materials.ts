import * as THREE from 'three';
import type { CityUniforms } from './city-surfaces';
import { dropWaves, stormRunoff, weatherNoise } from './weather-surfaces';
import { sampleWeatherMap } from './weather-map';

type CountyWeatherSurface = 'building' | 'ground' | 'asphalt' | 'gravel' | 'track' | 'plain';

/** Preserve the county's authored maps and material detail, then add the same
 * saved-clock weather as the city. No additional meshes or frame updates. */
export function applyCountyWeather(material: THREE.MeshStandardMaterial, climate: CityUniforms | undefined,
  surface: CountyWeatherSurface): void {
  if (!climate) return;
  const previous = material.onBeforeCompile, cacheKey = material.customProgramCacheKey();
  const road = surface === 'asphalt' || surface === 'gravel' || surface === 'track';
  const gravel = surface === 'gravel' || surface === 'track';
  material.customProgramCacheKey = () => cacheKey + '/county-weather-v2/' + surface;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, climate);
    shader.vertexShader = 'varying vec3 countyWeatherWorld; varying float countyWeatherUp;\n' + shader.vertexShader
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
        countyWeatherUp=inverseTransformDirection(transformedNormal,viewMatrix).y;
      `)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 countyWeatherPosition=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          countyWeatherPosition=instanceMatrix*countyWeatherPosition;
        #endif
        countyWeatherWorld=(modelMatrix*countyWeatherPosition).xyz;
      `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 countyWeatherWorld; varying float countyWeatherUp;
      uniform float uWet,uRain,uSnowCover,uBlizzard,uStorm,uWind,uWeatherTime;
      uniform vec3 uHarborSky;
      ${sampleWeatherMap}
      ${weatherNoise}
      ${stormRunoff}
      ${dropWaves}
    `).replace('#include <roughnessmap_fragment>', `
      float countySnow=0.,countyIce=0.,countyWet=0.,countyPool=0.,countyRelief=0.;
      if(uWet>.001 || uSnowCover>.001) {
        vec2 ground=countyWeatherWorld.xz;
        float up=smoothstep(.14,.82,countyWeatherUp);
        float roof=roofHeight(weatherSite(ground));
        float exposed=roof>.25?smoothstep(-.55,.25,countyWeatherWorld.y-roof):1.;
        float grain=cityNoise(ground*.71),drift=cityNoise(ground*vec2(.053,.13)+grain);
        // Authored water remains water. The ground shader supplies its surveyed
        // pool/drain mask; a rural water finish marks the modeled troughs.
        float land=${surface === 'ground' ? '1.-water' : surface === 'building' ? '1.-step(7.5,countyFinish)' : '1.'};
        float basin=smoothstep(.30,.84,stormRoadPatch(ground));
        countyWet=uWet*land*exposed*(.18+.51*up)*(.66+.34*grain);
        countySnow=uSnowCover*land*up*exposed*(.48+.30*drift+.18*grain+.18*uBlizzard);
        ${road ? `
          // Lane UVs are surveyed across each continuous road ribbon, so ruts
          // bend with County 8 and the farm tracks instead of a city grid.
          float across=vMapUv.x,edge=abs(across-.5)*2.;
          float wander=.014*sin(vMapUv.y*6.283)+.008*sin(vMapUv.y*18.849+.85);
          across+=wander;
          float tyre=${surface === 'track'
            ? 'min(abs(across-.32),abs(across-.68))'
            : 'min(min(abs(across-.13),abs(across-.38)),min(abs(across-.62),abs(across-.87)))'};
          float rut=1.-smoothstep(.025,.083,tyre);
          float pack=.26+.48*smoothstep(.55,.96,edge)+.17*grain+.22*uBlizzard-rut*(.26-.10*uBlizzard);
          countySnow=uSnowCover*up*exposed*clamp(pack,.035,.96);
          countyIce=uSnowCover*(.25+.75*uBlizzard)*smoothstep(.22,.82,stormRoadPatch(ground))
            *exposed*${gravel ? '.30' : '1.'};
          countySnow*=1.-countyIce*(.45+.18*uBlizzard);
          countyWet=uWet*exposed*${gravel ? '(.22+.16*grain)' : '(.45+.40*basin)'};
          countyPool=${gravel ? '0.' : 'uWet*up*exposed*smoothstep(.48,.88,basin)'};
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.27,.32),countyIce*.28);
        ` : ''}
        countySnow=clamp(countySnow,0.,.98);
        diffuseColor.rgb*=1.-countyWet*${gravel || surface === 'ground' ? '.25' : '.34'};
        if(up>.1 && uRain>.01 && land>.01) {
          float rain=uRain*up*exposed*land;
          float impact=rainContact(ground,uWeatherTime,uRain)*rain;
          vec2 runoff=surfaceRunoff(ground,uWeatherTime,uWind);
          countyRelief=impact*.024+runoff.x*uStorm*rain;
          diffuseColor.rgb+=vec3(.042,.063,.079)*impact;
          diffuseColor.rgb=mix(diffuseColor.rgb,uHarborSky*.23,basin*countyWet*uStorm*.12);
        }
        vec3 powder=mix(vec3(.37,.47,.56),vec3(.78,.84,.88),.22+.48*drift+.30*grain);
        diffuseColor.rgb=mix(diffuseColor.rgb,powder,countySnow);
      }
      #include <roughnessmap_fragment>
    `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${surface === 'building' ? `
        if(countyFinish>.5 && countyFinish<1.5)roughnessFactor=.39;
        if(countyFinish>4.5 && countyFinish<5.5)roughnessFactor=.16;
        if(countyFinish>7.5)roughnessFactor=.12;
      ` : ''}
      roughnessFactor=mix(roughnessFactor,${gravel || surface === 'ground' ? '.48' : '.21'},clamp(countyWet,0.,1.));
      roughnessFactor=mix(roughnessFactor,.10+.055*uRain,countyPool);
      ${surface === 'ground' ? 'roughnessFactor=mix(roughnessFactor,.12+.055*uRain,water);' : ''}
      roughnessFactor=mix(roughnessFactor,.94,countySnow);
      roughnessFactor=mix(roughnessFactor,.25,countyIce*(1.-countySnow));
    `).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      ${surface === 'building' ? `
        if(countyFinish>.5 && countyFinish<1.5)metalnessFactor=.58*(1.-countySnow);
        if(countyFinish>4.5 && countyFinish<5.5)metalnessFactor=.12;
      ` : ''}
    `).replace('#include <clearcoat_normal_fragment_begin>', `
      normal=normalize(mix(normal,nonPerturbedNormal,countySnow*.78));
      // Derivatives run in a uniform branch, including neighboring dry pixels,
      // so a ripple cannot introduce an undefined slope at its shoreline.
      if(uRain>.01) {
        vec3 screenX=dFdx(-vViewPosition),screenY=dFdy(-vViewPosition);
        vec3 across=cross(screenY,normal),along=cross(normal,screenX);
        float area=dot(screenX,across);
        vec3 gradient=dFdx(countyRelief)*across+dFdy(countyRelief)*along;
        if(abs(area)>.000001)normal=normalize(normal-clamp(gradient/area,vec3(-.32),vec3(.32))*(1.-countySnow));
      }
      #include <clearcoat_normal_fragment_begin>
    `);
  };
}

/** One lateral cross-section repeats along the lane, including through bends. */
export function countyRoadGrain(gravel:boolean,singleTrack:boolean){
  const c=document.createElement('canvas');c.width=192;c.height=384;
  const ctx=c.getContext('2d')!,img=ctx.createImageData(c.width,c.height);
  let seed=2159;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const ruts=singleTrack?[.32,.68]:[.13,.38,.62,.87];
  for(let y=0;y<c.height;y++){
    const phase=y*Math.PI*2/c.height,wander=.014*Math.sin(phase)+.008*Math.sin(phase*3+.85);
    for(let x=0;x<c.width;x++){
      const u=x/c.width,edge=Math.abs(u-.5)*2;
      let nearest=1;
      for(const centre of ruts)nearest=Math.min(nearest,Math.abs(centre+wander-u));
      const rut=1-Math.min(1,nearest/(gravel?.071:.08));
      const grain=random()-.5,grit=gravel && grain>.39?16:0;
      const impression=.74+.17*Math.sin(phase*2+u*5)+.09*Math.cos(phase*5);
      const tone=gravel?219-rut*21*impression+grain*42+grit:224-rut*13+grain*24-edge**13*12;
      const moss=gravel && singleTrack?Math.max(0,1-Math.abs(u-.51-wander)*10)*Math.max(0,Math.cos(phase*2+.4)+grain)*13:0;
      const i=(y*c.width+x)*4;
      img.data[i]=tone-moss;img.data[i+1]=tone+moss*.12;img.data[i+2]=tone-moss;
      // Loose stone mixes with the baked soil over a broken, variable-width shoulder.
      const verge=gravel?(1-edge+.075*Math.sin(phase*3+u*8)+grain*.07)*5.5:1;
      img.data[i+3]=255*Math.max(0,Math.min(1,verge));
    }
  }
  ctx.putImageData(img,0,0);
  if(!gravel){
    // Short tar repairs stop at the crack. Most of the carriageway is sound.
    for(let i=0;i<4;i++){
      let x=10+random()*172,y=19+random()*253;ctx.beginPath();ctx.moveTo(x,y);
      for(let j=0;j<7;j++){x+=(random()-.47)*9;y+=1+random()*7;ctx.lineTo(x,y);}
      ctx.strokeStyle='rgba(67,70,63,.34)';ctx.lineWidth=.85;ctx.stroke();
    }
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;
}

/** Finish codes are stored per box so a field's bordering sheds still share a draw. */
export const RuralFinish={plain:0,tin:1,shingle:2,board:3,brick:4,glass:5,bark:6,leaf:7,water:8} as const;
export function countryGrain(){
  const width=128,bytes=new Uint8Array(width*width*4);let seed=1989;
  for(let p=0;p<bytes.length;p+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const k=164+(seed>>>26);bytes[p]=bytes[p+1]=bytes[p+2]=k;bytes[p+3]=255;
  }
  const texture=new THREE.DataTexture(bytes,width,width);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}
export function countyBuildingMaterial(grain:THREE.Texture,climate?:CityUniforms){
  const material=new THREE.MeshStandardMaterial({roughness:.85});
  material.onBeforeCompile=shader=>{
    shader.uniforms.uCountyGrain={value:grain};
    shader.vertexShader='attribute float ruralFinish; varying vec3 countyLocal, countyFace; flat varying float countyFinish;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        countyLocal=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        countyFace=abs(normal);countyFinish=ruralFinish;`);
    shader.fragmentShader=`uniform sampler2D uCountyGrain; varying vec3 countyLocal, countyFace; flat varying float countyFinish;
      float ruralSeam(float x,float thickness){return 1.-smoothstep(thickness,thickness+max(.002,fwidth(x)),abs(fract(x+.5)-.5));}
      `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      if(countyFinish>.5){
        vec2 p=countyFace.y>.55?countyLocal.xz:(countyFace.x>.55?countyLocal.zy:countyLocal.xy);
        float grit=texture2D(uCountyGrain,p/4.4).r;
        float value=.85+.22*grit;
        if(countyFinish<1.5){
          value+=.07*cos(p.x*10.)-.18*ruralSeam(p.x/.88,.03)-.11*ruralSeam(p.y/3.7,.013);
        }else if(countyFinish<2.5){
          vec2 course=p/vec2(.64,.38);course.x+=mod(floor(course.y),2.)*.5;
          value-=.25*ruralSeam(course.y,.065)+.12*ruralSeam(course.x,.045);
          value+=.17*(texture2D(uCountyGrain,(floor(course)+.5)/128.).r-.72);
        }else if(countyFinish<3.5){
          value-=.18*ruralSeam(p.y/.33,.048);value+=.045*sin(p.x*2.8+p.y*.73);
        }else if(countyFinish<4.5){
          vec2 course=p/vec2(.63,.26);course.x+=mod(floor(course.y),2.)*.5;
          value+=.23*max(ruralSeam(course.x,.045),ruralSeam(course.y,.057));
        }else if(countyFinish<5.5){value+=.10*sin(p.x*.85+p.y*1.6);}
        else if(countyFinish<6.5){value-=.19*ruralSeam(p.x/.25+p.y*.07,.10);}
        else if(countyFinish<7.5){value+=.38*(texture2D(uCountyGrain,p/.8).r-.77)+.055*sin(p.x*6.2+p.y*3.);}
        diffuseColor.rgb*=value;
      }`);
  };
  applyCountyWeather(material,climate,'building');
  return material;
}
