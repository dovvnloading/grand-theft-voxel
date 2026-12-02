import test from 'node:test';
import assert from 'node:assert/strict';
import { climateAt, climateLevel, conditions, FRONT_BLEND_SECONDS, FRONT_SECONDS, SEASONS, stormPulse, surfaceLevel, WEATHER, windAt } from '../game/climate';
import { createCityExplorationState } from '../game/core/chapter';
import { restoreSave, serializeSave } from '../game/core/save';
import { WORLD } from '../game/world';

test('the city shift traverses the four seasons and all fronts while the story keeps its October setting', () => {
  const seasons = new Set(), weather = new Set();
  for (let i = 0; i < 16; i++) {
    const time = i * FRONT_SECONDS + FRONT_BLEND_SECONDS;
    const city = climateAt(time, true);
    seasons.add(city.season); weather.add(city.weather);
    assert.equal(climateAt(time, false).season, 'autumn');
  }
  assert.deepEqual(seasons, new Set(SEASONS));
  assert.deepEqual(weather, new Set(WEATHER));
  assert.equal(climateAt(0, true).weather, 'rain');
  assert.equal(climateAt(16 * FRONT_SECONDS, true).season, 'autumn');
});

test('a season boundary blends from the actual outgoing front and survives checkpoint reload', () => {
  const state = createCityExplorationState(WORLD);
  state.time = FRONT_SECONDS * 4 + FRONT_BLEND_SECONDS / 2;
  const frame = climateAt(state.time, true);
  assert.deepEqual(frame, { season: 'winter', weather: 'snow', previousSeason: 'autumn', previousWeather: 'storm', blend: .5 });
  for (const k of ['wet', 'snow', 'rain', 'haze', 'cloud', 'wind'] as const) {
    assert.ok(Math.abs(climateLevel(frame, k) - (conditions.storm[k] + conditions.snow[k]) / 2) < 1e-8);
    assert.ok(Math.abs(climateLevel(climateAt(FRONT_SECONDS * 4 - .001, true), k) - climateLevel(climateAt(FRONT_SECONDS * 4, true), k)) < 1e-7);
  }
  const restored = restoreSave(serializeSave(state), WORLD);
  assert.deepEqual(climateAt(restored.time, restored.city.freeRoam), frame);
});

test('season and weather holds work independently and resume the shift forecast when released', () => {
  const time = FRONT_SECONDS * 8 + FRONT_BLEND_SECONDS;
  assert.equal(climateAt(time, true).weather, 'fog');
  assert.equal(climateAt(time, true, 'winter').weather, 'snow');
  assert.equal(climateAt(time, true, 'auto', 'snow').season, 'spring');
  for (const s of SEASONS) for (const w of WEATHER) {
    const frame = climateAt(time, true, s, w);
    assert.equal(frame.previousSeason, s); assert.equal(frame.previousWeather, w);
    assert.equal(climateLevel(frame, 'wet'), conditions[w].wet);
  }
  const storm = climateAt(0, true, 'summer', 'storm'), clear = climateAt(0, true, 'summer', 'clear');
  assert.ok(stormPulse(storm, 13.4) > .99 && stormPulse(storm, 15.2, 1.8) > .99);
  assert.equal(stormPulse(clear, 13.4), 0); assert.equal(stormPulse(storm, 0), 0);
});

test('water recedes and snow melts after a front, continuously across the next saved boundary', () => {
  const wet = (t: number) => surfaceLevel(climateAt(t, true), t, 'wet');
  const snow = (t: number) => surfaceLevel(climateAt(t, true), t, 'snow');
  assert.equal(climateLevel(climateAt(105, true), 'rain'), 0);
  assert.ok(wet(105) > .4 && wet(124) < wet(105));
  assert.equal(wet(145), 0);
  const thaw = FRONT_SECONDS * 8;
  assert.equal(snow(thaw), 1);
  assert.ok(snow(thaw + 30) > .4 && snow(thaw + 30) < .9);
  for (let n = 1; n <= 16; n++) {
    const at = n * FRONT_SECONDS;
    assert.ok(Math.abs(wet(at - .0001) - wet(at)) < .0001);
    assert.ok(Math.abs(snow(at - .0001) - snow(at)) < .0001);
    const frame = climateAt(at, true);
    assert.equal(windAt(frame, at), windAt({ ...frame }, at));
  }
});
