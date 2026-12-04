import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';

/** Estimate the visible hemisphere at half resolution from the existing orthographic depth buffer. */
export class HorizonOcclusionPass extends Pass {
  readonly target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private readonly uniforms = {
    depthMap: { value: null as THREE.DepthTexture | null }, viewSize: { value: new THREE.Vector2() },
    sourceSize: { value: new THREE.Vector2(1, 1) }, depthSpan: { value: 600 },
  };
  private readonly material = new THREE.ShaderMaterial({
    uniforms: this.uniforms, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `
      varying vec2 vUv; uniform sampler2D depthMap;
      uniform vec2 viewSize,sourceSize; uniform float depthSpan;
      // The depth target has no mipmaps; edge branches must not require implicit derivatives.
      float zAt(vec2 uv){return textureLod(depthMap,uv,0.).x*depthSpan;}
      float horizon(vec2 center, vec2 delta, float z, float base){
        vec2 sampleUv=(floor((center+delta/viewSize)*sourceSize)+.5)/sourceSize;
        if(min(sampleUv.x,sampleUv.y)<0. || max(sampleUv.x,sampleUv.y)>1.) return base;
        float lateral=length((sampleUv-center)*viewSize);
        float rise=z-zAt(sampleUv)-.032-.023*lateral;
        float distance2=lateral*lateral+rise*rise;
        float cosine=rise*inversesqrt(max(.0001,distance2));
        return mix(base,cosine,1.-smoothstep(8.,72.,distance2));
      }
      float arc(float h,float n,float c,float s){return (c+2.*h*s-cos(2.*h-n))*.25;}
      void main(){
        vec2 uv=(floor(vUv*sourceSize)+.5)/sourceSize, px=1./sourceSize, meters=viewSize*px;
        float z=zAt(uv);
        float l=zAt(uv-vec2(px.x,0.))-z, r=z-zAt(uv+vec2(px.x,0.));
        float b=zAt(uv-vec2(0.,px.y))-z, t=z-zAt(uv+vec2(0.,px.y));
        vec3 normal=normalize(vec3(-(abs(l)<abs(r)?l:r)/meters.x,-(abs(b)<abs(t)?b:t)/meters.y,1.));
        float sum=0.;
        const float radii[5]=float[5](.36,.86,1.85,3.7,6.8);
        // Fixed quadrature avoids crawling grain along voxel silhouettes and needs no frame history.
        for(int i=0;i<4;i++){
          float angle=.19+float(i)*.78539816;
          vec2 dir=vec2(cos(angle),sin(angle));
          vec2 projected=normalize(vec2(dot(normal.xy,dir),max(.0001,normal.z)));
          float n=atan(projected.x,projected.y);
          vec2 base=vec2(-projected.x,projected.x), cosines=base;
          for(int j=0;j<5;j++){
            vec2 delta=dir*max(radii[j],meters.y*1.16);
            cosines=max(cosines,vec2(horizon(uv,delta,z,base.x),horizon(uv,-delta,z,base.y)));
          }
          vec2 angles=acos(clamp(cosines,vec2(-1.),vec2(1.)));
          float right=min(angles.x,n+1.5707963), left=max(-angles.y,n-1.5707963);
          float openArc=projected.y+n*projected.x;
          sum+=clamp((arc(left,n,projected.y,projected.x)+arc(right,n,projected.y,projected.x))/max(.001,openArc),0.,1.);
        }
        gl_FragColor=vec4(sum*.25,z,normal.xy);
      }`,
  });
  private readonly quad = new FullScreenQuad(this.material);

  constructor(private camera: THREE.OrthographicCamera) {
    super(); this.needsSwap = false; this.target.texture.name = 'Horizon visibility, depth and normal';
  }
  override setSize(width: number, height: number): void {
    this.uniforms.sourceSize.value.set(width, height);
    this.target.setSize(Math.max(1, Math.ceil(width / 2)), Math.max(1, Math.ceil(height / 2)));
  }
  override render(renderer: THREE.WebGLRenderer, _output: THREE.WebGLRenderTarget, scene: THREE.WebGLRenderTarget): void {
    const previous = renderer.getRenderTarget();
    this.uniforms.depthMap.value = scene.depthTexture;
    this.uniforms.viewSize.value.set(this.camera.right - this.camera.left, this.camera.top - this.camera.bottom);
    this.uniforms.depthSpan.value = this.camera.far - this.camera.near;
    renderer.setRenderTarget(this.target); this.quad.render(renderer); renderer.setRenderTarget(previous);
  }
  override dispose(): void { this.target.dispose(); this.quad.dispose(); this.material.dispose(); }
}
