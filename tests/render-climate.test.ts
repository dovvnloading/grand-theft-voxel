import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { climateAt } from '../game/climate';
import { Atmosphere } from '../game/render/atmosphere';
import { cityUniforms } from '../game/render/city-surfaces';
import { WeatherTracks } from '../game/render/weather-tracks';
import { bakeWeatherMap } from '../game/render/weather-map';

test('ultrawide weather covers the driving view, respects the particle budget and preserves static winter cues', () => {
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(), surfaces = cityUniforms();
  const atmosphere = new Atmosphere(scene, sun, surfaces);
  const particles: (THREE.Points | THREE.LineSegments)[] = [];
  scene.traverse(object => { if (object instanceof THREE.Points || object instanceof THREE.LineSegments) particles.push(object); });
  const rain = particles.find(object => object instanceof THREE.LineSegments)!;
  const material = rain.material as THREE.ShaderMaterial;
  const focus = new THREE.Vector3(160, 0, -480);
  const front = climateAt(0, true, 'summer', 'storm');
  atmosphere.resize(32 / 9);
  atmosphere.update(front, 13.4, focus, 182, 1440, false, false, false);
  assert.ok(material.uniforms.span.value.x > 182 * 32 / 9);
  const high = rain.geometry.drawRange.count, flash = sun.intensity;
  assert.ok(rain.visible && high <= rain.geometry.attributes.position.count);
  atmosphere.update(front, 13.4, focus, 182, 1440, true, false, true);
  assert.ok(rain.visible && rain.geometry.drawRange.count < high && sun.intensity < flash);
  atmosphere.update(climateAt(0, true, 'winter', 'snow'), 13.4, focus, 77, 1080, false, true, true);
  assert.ok(particles.every(field => !field.visible));
  assert.ok(surfaces.uBare.value === 1 && surfaces.uSnowCover.value > .7);
  assert.equal(surfaces.uWeatherTime.value, 0);
  atmosphere.dispose();
  assert.equal(scene.children.length, 0);
});

test('street weather samples roof height and deposits petals only around flowering trees', () => {
  const heights = new Float32Array(32 * 32);
  heights[4 * 32 + 8] = 14;
  const map = bakeWeatherMap(heights, 32, new THREE.Vector4(0,0,80,80), [
    { x: 20, z: 20, height: 6, species: 'cherry' }, { x: 55, z: 55, height: 7, species: 'maple' }]);
  const data = map.image.data;
  assert.equal(data[4 * (4 * 32 + 8)] / 3, 14);
  assert.ok(data[4 * (8 * 32 + 8) + 2] > 225);
  assert.ok(data[4 * (22 * 32 + 22) + 1] > 225);
  assert.equal(data[4 * (22 * 32 + 22) + 2], 0);
  map.dispose();
});

test('tyre tracks survive a short stop, skip teleports and clear on a checkpoint rewind', () => {
  const tracks = new WeatherTracks(cityUniforms());
  tracks.begin(10, .2, 1);
  tracks.contact('taxi', 0, 0, 0, .82);
  tracks.begin(10.1, .2, 1); tracks.contact('taxi', 0, -1, 0, .82);
  const ribbon = tracks.mesh.geometry as THREE.InstancedBufferGeometry;
  assert.equal(ribbon.instanceCount, 1);
  assert.equal(ribbon.attributes.endEdge.getY(0), -1);
  tracks.begin(10.3, .2, 1); tracks.contact('taxi', 40, -25, 0, .82);
  assert.equal(ribbon.instanceCount, 1);
  tracks.begin(11, .2, 1); assert.ok(tracks.mesh.visible);
  tracks.begin(1, .2, 1); assert.equal(ribbon.instanceCount, 0); assert.ok(!tracks.mesh.visible);
  tracks.dispose();
});
