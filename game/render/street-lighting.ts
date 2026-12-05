import * as THREE from 'three';
import { sampleDistrictIrradiance } from './district-irradiance';
import { sampleWeatherMap } from './weather-map';
import { roadWater, weatherNoise } from './weather-surfaces';
import { LAND_EXTENT } from '../county-land';

/** Depth and color both come from the opaque city render. Postprocessing never renders a second city. */
export const streetLighting = {
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null }, detailed: { value: true },
    countyReflectance: {value:null},
    pixel: { value: new THREE.Vector2() }, clipToWorld: { value: new THREE.Matrix4() },
    tVisibility: { value: null }, viewSize: { value: new THREE.Vector2() }, occlusionStrength: { value: .85 },
    uDistrictLight: { value: null }, uDistrictBounds: { value: new THREE.Vector4() },
    toEye: { value: new THREE.Vector3() }, airDensity: { value: 0 },
    uCloudNoise: { value: null }, uCloudOffset: { value: new THREE.Vector2() }, uHarborSky: { value: new THREE.Color() },
    uWeatherMap: { value: null }, uWeatherBounds: { value: new THREE.Vector4() }, uRain: { value: 0 },
    uStorm: { value: 0 }, uBlizzard: { value: 0 }, weatherGust: { value: 0 }, stormFocus: { value: new THREE.Vector3() },
    reflectedStep: { value: new THREE.Vector3() }, depthSpan: { value: 600 },
    wet: { value: 0 }, time: { value: 0 }, grain: { value: .004 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse,tDepth,tVisibility,countyReflectance;
    uniform mat4 clipToWorld; uniform vec3 reflectedStep; uniform vec2 pixel,viewSize; uniform float occlusionStrength;
    uniform float depthSpan,wet,time,grain; uniform bool detailed;
    uniform vec3 toEye; uniform float airDensity;
    uniform sampler2D uCloudNoise; uniform vec2 uCloudOffset; uniform vec3 uHarborSky; uniform float uRain;
    uniform float uStorm,uBlizzard,weatherGust; uniform vec3 stormFocus;
    ${sampleDistrictIrradiance}
    ${sampleWeatherMap}
    ${weatherNoise}
    ${roadWater}

    float visibility(float z,vec2 slope){
      vec2 size=vec2(textureSize(tVisibility,0)), lattice=vUv*size-.5, f=fract(lattice);
      vec3 face=normalize(vec3(slope/(pixel*viewSize),1.));
      float sum=0.,weights=0.;
      for(int y=0;y<2;y++) for(int x=0;x<2;x++){
        vec2 side=vec2(float(x),float(y)), uv=(floor(lattice)+side+.5)/size;
        vec4 s=texture2D(tVisibility,uv);
        vec2 delta=uv-vUv, footprint=delta/pixel;
        float expected=z+clamp(dot(footprint,slope),-.8,.8);
        float depthWeight=1./(1.+pow(abs(s.g-expected)/.20,2.));
        vec3 sampledNormal=vec3(s.ba,sqrt(max(0.,1.-dot(s.ba,s.ba))));
        vec2 w=mix(1.-f,f,side);
        float weight=w.x*w.y*depthWeight*max(.04,dot(face,sampledNormal));
        sum+=s.r*weight;weights+=weight;
      }
      return (sum+.002)/(weights+.002);
    }
    float filmGrain(vec2 p){
      vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      vec4 k=fract(sin(dot(i,vec2(37.17,97.13))+vec4(0.,37.17,97.13,134.30))*17381.7);
      return mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y);
    }
    vec3 reflection(vec3 start,vec2 ground,float finish){
      // March in UV/depth space. An orthographic projection has a constant step per world metre.
      // Scene color/depth have no mipmaps; explicit LOD stays defined after ray-dependent exits.
      float lo=.25; vec3 stepRay=reflectedStep;
      vec2 ripple=vec2(filmGrain(ground*vec2(1.2,3.5)+time*.31),filmGrain(ground*.73+27.5-time*.67))-.5;
      stepRay.xy+=ripple*pixel*(.14+.46*finish+uRain*.75);
      for(int i=0;i<11;i++){
        float hi=lo+1.+float(i)*.43; vec3 ray=start+stepRay*hi;
        if(any(lessThan(ray.xy,vec2(.002))) || any(greaterThan(ray.xy,vec2(.998)))) break;
        if(ray.z>textureLod(tDepth,ray.xy,0.).x+.075/depthSpan){
          for(int j=0;j<3;j++){
            float mid=(lo+hi)*.5; vec3 probe=start+mid*stepRay;
            if(probe.z>textureLod(tDepth,probe.xy,0.).x) hi=mid; else lo=mid;
          }
          vec2 uv=(start+hi*stepRay).xy;
          vec2 blur=pixel*(1.1+hi*.26)*(1.+finish)*vec2(.93,1.45);
          vec3 light=textureLod(tDiffuse,uv,0.).rgb*.28;
          light+=(textureLod(tDiffuse,uv+blur*vec2(.91,.34),0.).rgb+textureLod(tDiffuse,uv-blur*vec2(.91,.34),0.).rgb)*.17;
          light+=(textureLod(tDiffuse,uv+blur*vec2(-.36,1.12),0.).rgb+textureLod(tDiffuse,uv-blur*vec2(-.36,1.12),0.).rgb)*.19;
          vec2 edge=smoothstep(vec2(0.),vec2(.045),min(uv,1.-uv));
          return min(light,vec3(2.8))*edge.x*edge.y*(1.-smoothstep(7.,34.,hi));
        }
        lo=hi;
      }
      return vec3(0.);
    }
    void main(){
      vec4 col=texture2D(tDiffuse,vUv); vec2 p=vUv-.5;
      float depth=texture2D(tDepth,vUv).x;
      vec3 world=(clipToWorld*vec4(vUv*2.-1.,depth*2.-1.,1.)).xyz;
      if(detailed){
        vec2 slope=vec2(dFdx(depth),dFdy(depth))*depthSpan;
        float ao=visibility(depth*depthSpan,slope), luma=dot(col.rgb,vec3(.2126,.7152,.0722));
        float shade=(1.-pow(ao,1.45))*occlusionStrength*(1.-.80*smoothstep(.35,1.6,luma));
        col.rgb*=1.-shade*vec3(1.,.95,.84);
        if(wet>.02 && world.y>-.09 && world.y<.22 && abs(reflectedStep.y)>.0008){
          float strength,pool;
          if(world.x>=${LAND_EXTENT.west.toFixed(1)}){
            vec2 countyUV=(world.xz-vec2(${LAND_EXTENT.west}.0,${LAND_EXTENT.north}.0))/vec2(${LAND_EXTENT.east-LAND_EXTENT.west}.0,${LAND_EXTENT.south-LAND_EXTENT.north}.0);
            pool=texture2D(countyReflectance,vec2(countyUV.x,1.-countyUV.y)).r;
            strength=pool*.65;
          }else{
            vec2 road=streetAxes(world.xz);
            float roadFilm=1.-smoothstep(6.7,9.6,min(road.x,road.y));
            vec4 site=weatherSite(world.xz);
            pool=standingWater(world.xz,wet,site.a)*smoothstep(-2.5,.15,world.y-roofHeight(site));
            strength=.055+.09*roadFilm+.62*pool;
          }
          if(strength>.01)col.rgb+=reflection(vec3(vUv,depth),world.xz,1.-pool)*wet*strength;
        }
      }
      if(airDensity>.015 && world.y<40. && depth<.999){
        // Integrate two advecting layers up to the opaque surface. High roofs emerge first;
        // along the quay the lowest bank reaches farther inland before breaking up.
        vec2 flow=uCloudOffset;
        vec2 nearBank=texture2D(uCloudNoise,world.xz*vec2(.0051,.0082)+flow*.70).rg;
        vec2 highBank=texture2D(uCloudNoise,(world.xz+toEye.xz*11.)*vec2(.0032,.0068)+flow*.37+vec2(.32,.71)).gb;
        float billow=smoothstep(.25,.78,nearBank.x*.65+highBank.x*.35);
        float shore=smoothstep(40.,132.,world.z);
        float ceiling=5.+billow*19.+shore*5.;
        float low=1.-smoothstep(-1.,ceiling,max(-1.,world.y));
        float column=low*(.05+billow*.55+.16*nearBank.y)+(.05+.12*highBank.y)*(1.-smoothstep(8.,36.,world.y));
        float fog=1.-exp(-column*airDensity*(.78+shore*.15));
        vec3 inscatter=uHarborSky*(.61+.27*highBank.x);
        vec3 lamps=districtIrradiance(world+toEye*3.4,vec3(0.)).rgb;
        if(detailed) lamps=lamps*.62+districtIrradiance(world+toEye*8.2,vec3(0.)).rgb*.38;
        col.rgb=mix(col.rgb,inscatter+min(lamps,vec3(1.65))*.41,fog);
      }
      if(uStorm>.01 && depth<.999){
        // World-space banks move through the streets. The clear near-field
        // preserves the car silhouette while distant turns disappear in gusts.
        vec2 drift=uCloudOffset*vec2(3.4,4.1);
        vec2 bank=texture2D(uCloudNoise,world.xz*vec2(.014,.026)+drift).gb;
        float billow=smoothstep(.23,.82,bank.x*.67+bank.y*.33);
        float distanceFade=smoothstep(12.,88.,length(world.xz-stormFocus.xz));
        float heightFade=1.-smoothstep(12.,58.,world.y);
        vec2 weatherUv=(world.xz-uWeatherBounds.xy)/uWeatherBounds.zw;
        float roof=all(greaterThanEqual(weatherUv,vec2(0.)))&&all(lessThanEqual(weatherUv,vec2(1.)))
          ? roofHeight(weatherSite(world.xz)) : 0.;
        float hasRoof=smoothstep(.75,1.5,roof);
        float shelteredFloor=1.-hasRoof*(1.-smoothstep(-.5,.5,world.y-roof))*(1.-smoothstep(.3,1.5,world.y));
        float veil=(uStorm*uRain*(.035+.14*billow)+uBlizzard*(.09+.27*billow))
          *(.38+.62*distanceFade)*(.60+.65*weatherGust)*heightFade*shelteredFloor;
        vec3 light=min(districtIrradiance(world+toEye*2.,vec3(0.)).rgb,vec3(1.4));
        vec3 scatter=mix(uHarborSky*.62,uHarborSky*1.12+vec3(.06,.075,.09),uBlizzard)+light*.28;
        col.rgb=mix(col.rgb,scatter,clamp(veil,0.,.46));
      }
      float n=fract(sin(dot(vUv+fract(time),vec2(12.9898,78.233)))*43758.5453)-.5;
      col.rgb*=1.-.24*dot(p*1.15,p*1.15);
      col.rgb+=n*grain*min(1.,dot(col.rgb,vec3(.22,.70,.08))*5.);
      gl_FragColor=col;
    }`,
};
