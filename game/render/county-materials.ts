import * as THREE from 'three';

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
export function countyBuildingMaterial(grain:THREE.Texture){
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
  return material;
}
