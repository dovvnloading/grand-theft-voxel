import * as THREE from 'three';
import { sampleDistrictIrradiance } from './district-irradiance';

/** Depth and color both come from the opaque city render. Postprocessing never renders a second city. */
export const streetLighting = {
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null }, detailed: { value: true },
    pixel: { value: new THREE.Vector2() }, clipToWorld: { value: new THREE.Matrix4() },
    tVisibility: { value: null }, viewSize: { value: new THREE.Vector2() }, occlusionStrength: { value: .85 },
    uDistrictLight: { value: null }, uDistrictBounds: { value: new THREE.Vector4() },
    toEye: { value: new THREE.Vector3() }, airDensity: { value: 0 },
    reflectedStep: { value: new THREE.Vector3() }, depthSpan: { value: 600 },
    wet: { value: 0 }, time: { value: 0 }, grain: { value: .004 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse,tDepth,tVisibility;
    uniform mat4 clipToWorld; uniform vec3 reflectedStep; uniform vec2 pixel,viewSize; uniform float occlusionStrength;
    uniform float depthSpan,wet,time,grain; uniform bool detailed;
    uniform vec3 toEye; uniform float airDensity;
    ${sampleDistrictIrradiance}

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
      float lo=.25; vec3 stepRay=reflectedStep;
      vec2 ripple=vec2(filmGrain(ground*vec2(1.2,3.5)),filmGrain(ground*.73+27.5))-.5;
      stepRay.xy+=ripple*pixel*(.18+.42*finish);
      for(int i=0;i<11;i++){
        float hi=lo+1.+float(i)*.43; vec3 ray=start+stepRay*hi;
        if(any(lessThan(ray.xy,vec2(.002))) || any(greaterThan(ray.xy,vec2(.998)))) break;
        if(ray.z>texture2D(tDepth,ray.xy).x+.075/depthSpan){
          for(int j=0;j<3;j++){
            float mid=(lo+hi)*.5; vec3 probe=start+mid*stepRay;
            if(probe.z>texture2D(tDepth,probe.xy).x) hi=mid; else lo=mid;
          }
          vec2 uv=(start+hi*stepRay).xy;
          vec2 blur=pixel*(1.1+hi*.26)*(1.+finish)*vec2(.93,1.45);
          vec3 light=texture2D(tDiffuse,uv).rgb*.28;
          light+=(texture2D(tDiffuse,uv+blur*vec2(.91,.34)).rgb+texture2D(tDiffuse,uv-blur*vec2(.91,.34)).rgb)*.17;
          light+=(texture2D(tDiffuse,uv+blur*vec2(-.36,1.12)).rgb+texture2D(tDiffuse,uv-blur*vec2(-.36,1.12)).rgb)*.19;
          vec2 edge=smoothstep(vec2(0.),vec2(.045),min(uv,1.-uv));
          return min(light,vec3(2.8))*edge.x*edge.y*(1.-smoothstep(7.,34.,hi));
        }
        lo=hi;
      }
      return vec3(0.);
    }
    void main(){
      vec4 col=texture2D(tDiffuse,vUv); vec2 p=vUv-.5;
      if(detailed){
        float depth=texture2D(tDepth,vUv).x;
        vec2 slope=vec2(dFdx(depth),dFdy(depth))*depthSpan;
        float ao=visibility(depth*depthSpan,slope), luma=dot(col.rgb,vec3(.2126,.7152,.0722));
        float shade=(1.-pow(ao,1.45))*occlusionStrength*(1.-.80*smoothstep(.35,1.6,luma));
        col.rgb*=1.-shade*vec3(1.,.95,.84);
        vec4 world=clipToWorld*vec4(vUv*2.-1.,depth*2.-1.,1.);
        if(airDensity>.003 && world.y<18. && depth<.999){
          // Integrate lamp-lit mist along the visible ray. An opaque roof terminates the ray above street level.
          vec3 mist=districtIrradiance(world.xyz+toEye*2.,vec3(0.)).rgb*.39
            +districtIrradiance(world.xyz+toEye*6.,vec3(0.)).rgb*.39
            +districtIrradiance(world.xyz+toEye*11.8,vec3(0.)).rgb*.22;
          col.rgb+=mist*airDensity;
        }
        if(wet>.02 && world.y>-.09 && world.y<.22 && abs(reflectedStep.y)>.0008){
          vec2 road=abs(mod(world.xz+40.,80.)-40.);
          float roadFilm=1.-smoothstep(6.7,9.6,min(road.x,road.y));
          float finish=filmGrain(world.xz*vec2(.28,.56))*.72+filmGrain(world.xz*2.)*.28;
          col.rgb+=reflection(vec3(vUv,depth),world.xz,finish)*wet*wet*(.085+.23*roadFilm)*(.38+.62*finish);
        }
      }
      float n=fract(sin(dot(vUv+fract(time),vec2(12.9898,78.233)))*43758.5453)-.5;
      col.rgb*=1.-.24*dot(p*1.15,p*1.15);
      col.rgb+=n*grain*min(1.,dot(col.rgb,vec3(.22,.70,.08))*5.);
      gl_FragColor=col;
    }`,
};
