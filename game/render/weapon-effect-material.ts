import * as THREE from 'three';

/** Shapes share the host effect batch: 0 solid, 1 muzzle, 2 smoke, 3 pressure wave,
 * 4 combustion. The procedural masks need no downloaded textures or extra draws. */
export function withWeaponEffectShape<T extends THREE.Material>(material: T): T {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 instanceShape;
        varying vec4 weaponShape;
        varying vec3 weaponCoord;
        varying vec3 weaponFace;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        weaponShape = instanceShape;
        weaponCoord = position;
        weaponFace = normal;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        if (instanceShape.x > 1.5 && instanceShape.x < 2.5 || instanceShape.x > 3.5) {
          vec4 center = modelViewMatrix * instanceMatrix[3];
          center.xy += position.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
          gl_Position = projectionMatrix * center;
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 weaponShape;
        varying vec3 weaponCoord;
        varying vec3 weaponFace;
        float weaponHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float weaponNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(weaponHash(i), weaponHash(i + vec2(1., 0.)), f.x),
            mix(weaponHash(i + vec2(0., 1.)), weaponHash(i + vec2(1.)), f.x), f.y);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float shape = weaponShape.x, age = weaponShape.y, seed = weaponShape.z;
        if (shape > .5 && shape < 1.5) {
          float axial = clamp(weaponCoord.z + .5, 0., 1.);
          float across = abs(weaponFace.y) > .5 ? weaponCoord.x : weaponCoord.y;
          float ripple = weaponNoise(vec2(axial * 8. - age * 6., across * 7. + seed));
          float width = (.28 + .21 * sin(axial * 3.14159)) * (1. - axial * .78);
          width *= .72 + ripple * .5;
          float plume = 1. - smoothstep(width * .35, width, abs(across));
          plume *= 1. - smoothstep(.78, 1., axial);
          if (abs(weaponFace.z) > .5) plume *= 1. - smoothstep(.12, .5, length(weaponCoord.xy));
          float core = exp(-abs(across) * 24.) * (1. - axial);
          diffuseColor.rgb = mix(diffuseColor.rgb * (1.15 + ripple * .8), vec3(2.9, 2.2, 1.25), core * .72) * weaponShape.w;
          diffuseColor.a *= plume;
        } else if (shape > 1.5 && shape < 2.5) {
          if (weaponFace.z < .5) discard;
          vec2 p = weaponCoord.xy * 2.;
          float lumps = .65 * weaponNoise(p * 3.2 + seed + vec2(age * .7, -age * .8))
            + .35 * weaponNoise(p * 7.4 + seed * .3);
          float radius = length(p) + (.48 - lumps) * .48;
          diffuseColor.rgb *= .76 + lumps * .38 + p.y * .07;
          diffuseColor.a *= (1. - smoothstep(.28, 1., radius)) * (.64 + .36 * lumps);
        } else if (shape > 2.5 && shape < 3.5) {
          if (weaponFace.y < .5) discard;
          vec2 p = weaponCoord.xz * 2.;
          float radius = length(p);
          float edgeDistance = (radius - .79) * 17.;
          float wave = exp(-edgeDistance * edgeDistance);
          float grit = .6 + .4 * weaponNoise(p * 14. + seed);
          diffuseColor.a *= wave * grit * (1. - age);
        } else if (shape > 3.5) {
          if (weaponFace.z < .5) discard;
          vec2 p = weaponCoord.xy * 2.;
          vec2 q = p * 3.1 + vec2(seed, -age * 2.8);
          float n = weaponNoise(q), roll = .62 * n + .26 * weaponNoise(q * 2.2 + n) + .12 * weaponNoise(q * 5.1);
          float edge = length(p) + (.46 - roll) * .64;
          float heat = clamp(1.18 - age * .9 - edge * .54 + (roll - .5) * .8, 0., 1.);
          vec3 fire = mix(vec3(.18, .07, .025), vec3(1.65, .37, .055), smoothstep(.1, .59, heat));
          fire = mix(fire, vec3(3.1, 1.75, .62), smoothstep(.53, .97, heat));
          diffuseColor.rgb = fire * weaponShape.w;
          diffuseColor.a *= (1. - smoothstep(.57, 1., edge)) * (1. - smoothstep(.56, 1., age));
        }
        if (diffuseColor.a < .003) discard;`);
  };
  material.customProgramCacheKey = () => `${key}|weapon-shape-v1`;
  return material;
}
