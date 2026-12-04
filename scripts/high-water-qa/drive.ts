/** Local QA driver. Reads the development snapshot and sends the same keys used by a player. */
import { BEATS, SITES, sedanId } from '../../game/high-water';
import { WORLD } from '../../game/world';
import { findStreetRoute } from '../../game/navigation';
import { clearFootSegment, findFootRoute } from '../../game/core/foot-navigation';
import { vehicleExitPositions } from '../../game/core/vehicle-footprint';
import { highObjective, highPrompt } from '../../game/core/high-water';
import { interactionPrompt } from '../../game/core/simulation';
import type { GameState, Vec2 } from '../../game/core/types';

declare global {
  interface Window {
    highWaterReview?: ReturnType<typeof startReview>;
  }
}
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
export function startReview() {
  if (!import.meta.env.DEV || !['127.0.0.1', 'localhost'].includes(location.hostname))
    throw Error('Local QA only.');
  window.highWaterReview?.stop();
  const pressed = new Set<string>(),
    visited: string[] = [];
  let route: Vec2[] = [],
    stage = '',
    purpose = '',
    tick = 0,
    blocked = 0,
    last = { x: 0, z: 0 },
    retry = 0,
    reason = '';
  const press = (code: string, down: boolean) =>
    document.body.dispatchEvent(
      new KeyboardEvent(down ? 'keydown' : 'keyup', {
        code,
        key: code === 'KeyE' ? 'e' : code,
        bubbles: true,
      })
    );
  const set = (codes: string[]) => {
    for (const k of pressed)
      if (!codes.includes(k)) {
        press(k, false);
        pressed.delete(k);
      }
    for (const k of codes)
      if (!pressed.has(k)) {
        press(k, true);
        pressed.add(k);
      }
  };
  const use = () => {
    set([]);
    press('KeyE', true);
    press('KeyE', false);
  };
  const api = (
    window as unknown as { __LOW_WATER__: { snapshot(): GameState; diagnostics(): { screen: string } } }
  ).__LOW_WATER__;
  let report = { stage: '', purpose: '', speed: 0, position: '', target: '', prompt: '' };
  function update() {
    if (api.diagnostics().screen !== 'game') {
      set([]);
      return;
    }
    const s = api.snapshot(),
      b = s.highWater?.beat ?? 'ride';
    if (b === 'done') {
      stop('Campaign completed');
      return;
    }
    const obj = highObjective(s);
    if (!obj) {
      stop('Objective unavailable');
      return;
    }
    const p = s.player,
      car = s.vehicles.find((v) => v.id === p.vehicleId),
      ride = s.vehicles.find((v) => v.id === s.highWater?.ride);
    if (stage !== b) {
      stage = b;
      visited.push(b);
      route = [];
      blocked = retry = 0;
    }
    let target: Vec2 = { ...(obj.target ?? SITES.garage) },
      kind = car ? 'drive' : 'walk';
    const mode = BEATS[b].mode;
    const prompt = interactionPrompt(s, WORLD) ?? '';
    if (tick++ % 4 === 0)
      report = {
        stage: b,
        purpose: kind,
        speed: Math.round(car?.speed ?? 0),
        position: p.x.toFixed(0) + ',' + p.z.toFixed(0),
        target: target.x.toFixed(0) + ',' + target.z.toFixed(0),
        prompt,
      };
    if (highPrompt(s)) {
      use();
      return;
    }
    if (car && ride && car.id !== ride.id && !['foot', 'recover'].includes(mode)) {
      if (Math.abs(car.speed) > 1.8) set(['Space']);
      else use();
      route = [];
      return;
    }
    let door: Vec2 | undefined;
    if (b === 'depart' && car?.id === ride?.id && car) {
      target = { x: -160, z: -640 };
    } else if ((b === 'clear' || obj.label === 'POLICE SEARCH') && car) {
      target = p.x < 120 ? { x: 480, z: -160 } : { x: -320, z: -160 };
    }
    if ((mode === 'foot' || mode === 'recover') && car) {
      if (distance(car, target) < 13) {
        if (car.speed > 1.9) set(['Space']);
        else use();
        return;
      }
    } else if (!car && !(mode === 'foot' || mode === 'recover')) {
      const desired =
        ride ??
        s.vehicles
          .filter(
            (v) =>
              v.health > 0 && v.id !== sedanId && v.role !== 'police' && (!v.driver || v.driver === 'traffic')
          )
          .sort((a, c) => distance(a, p) - distance(c, p))[0];
      if (!desired) {
        stop('No transport nearby');
        return;
      }
      const doors = vehicleExitPositions(desired).filter(point => clearFootSegment(point, point, WORLD));
      door = doors.sort((a, other) => distance(p, a) - distance(p, other))[0];
      target = door ?? desired;
      kind = 'walk';
      if (prompt === 'Enter ' + desired.name && distance(p, desired) < 6) {
        use();
        return;
      }
    }
    if (!car) kind = 'walk';
    if (kind !== purpose) {
      purpose = kind;
      route = [];
    }
    if (tick % 12 === 0) {
      blocked = distance(p, last) < 0.8 ? blocked + 1 : 0;
      last = { x: p.x, z: p.z };
      if (blocked > 8) {
        stop('Driver could not make forward progress');
        return;
      }
    }
    if (!car) {
      const dest = target;
      if (route.length === 0 || tick % 15 === 0) {
        const a = door ?? { x: dest.x, z: dest.z + 2.3 };
        route = clearFootSegment(p, a, WORLD) ? [a] : findFootRoute(p, a, WORLD).slice(1);
      }
      while (route.length > 1 && distance(p, route[0]) < 1.3) route.shift();
      const t = route[0] ?? dest,
        dx = t.x - p.x,
        dz = t.z - p.z;
      const keys = ['ShiftLeft'];
      if (Math.abs(dx) > 0.4) keys.push(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
      if (Math.abs(dz) > 0.4) keys.push(dz > 0 ? 'ArrowDown' : 'ArrowUp');
      set(keys);
      return;
    }
    if (route.length === 0 || (b === 'pursuit' && tick % 12 === 0)) {
      route = distance(car, target) > 24 ? findStreetRoute(car, target, WORLD).slice(1) : [target];
      if (!route.length) route = [target];
    }
    while (route.length > 1 && distance(car, route[0]) < 5.5) route.shift();
    const t = route[0],
      dx = t.x - car.x,
      dz = t.z - car.z;
    const error = Math.atan2(
      Math.sin(Math.atan2(dx, -dz) - car.heading),
      Math.cos(Math.atan2(dx, -dz) - car.heading)
    );
    if (blocked >= 2 && retry === 0) {
      retry = 11;
      blocked = 0;
      route = [];
    }
    if (retry > 0) {
      retry--;
      set(['ArrowDown', error > 0 ? 'ArrowLeft' : 'ArrowRight']);
      return;
    }
    const keys: string[] = [];
    const stopNear = ['park', 'pickup', 'foot', 'recover'].includes(mode) && distance(car, target) < 10.5;
    const limit = stopNear ? 0 : Math.abs(error) > 0.6 ? 4.4 : distance(car, t) < 11 ? 7 : 13.5;
    if (car.speed < limit) keys.push('ArrowUp');
    else if (car.speed > limit + 1) keys.push('Space');
    if (Math.abs(error) > 0.1) keys.push(error > 0 ? 'ArrowRight' : 'ArrowLeft');
    set(keys);
  }
  function stop(why = 'Stopped') {
    reason = why;
    clearInterval(timer);
    set([]);
  }
  const timer = setInterval(update, 140);
  const run = { stop, status: () => ({ visited, reason, ...report }) };
  window.highWaterReview = run;
  return run;
}
