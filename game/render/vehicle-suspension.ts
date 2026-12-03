import * as THREE from 'three';
import type { VehicleState } from '../core/types';
import { poseVehicleSuspension } from './models';

interface Spring { value: number; velocity: number }
interface Suspension {
  pitch: Spring; roll: Spring; heave: Spring;
  vx: number; vz: number; health: number; heading: number; x: number; z: number;
}
const freshSpring = (): Spring => ({ value: 0, velocity: 0 });

/** Semi-implicit springs use short bounded steps, including a 30fps gameplay frame. */
function spring(axis: Spring, target: number, frequency: number, dt: number): void {
  const steps = Math.max(1, Math.ceil(dt * 120)), step = dt / steps;
  for (let i = 0; i < steps; i++) {
    axis.velocity += ((target - axis.value) * frequency * frequency - axis.velocity * frequency * 1.55) * step;
    axis.value += axis.velocity * step;
  }
}

/** Weight transfer follows the simulation's actual acceleration, not throttle button animation. */
export class VehicleSuspension {
  private cars = new WeakMap<THREE.Group, Suspension>();

  update(model: THREE.Group, car: VehicleState, dt: number, reducedMotion = false): void {
    let state = this.cars.get(model);
    if (!state || Math.hypot(car.x - state.x, car.z - state.z) > 12 || dt > .25) {
      state = { pitch: freshSpring(), roll: freshSpring(), heave: freshSpring(),
        vx: car.vx, vz: car.vz, health: car.health, heading: car.heading, x: car.x, z: car.z };
      this.cars.set(model, state);
    }
    const step = Math.min(.05, Math.max(0, dt));
    if (reducedMotion) {
      state.pitch = freshSpring(); state.roll = freshSpring(); state.heave = freshSpring();
    } else if (step > 0) {
      const ax = (car.vx - state.vx) / step, az = (car.vz - state.vz) / step;
      const forward = THREE.MathUtils.clamp(ax * Math.sin(car.heading) - az * Math.cos(car.heading), -24, 24);
      const lateral = THREE.MathUtils.clamp(ax * Math.cos(car.heading) + az * Math.sin(car.heading), -20, 20);
      const bike = model.userData.visualBody === 'motorcycle' || model.userData.visualBody === 'scooter';
      const heavy = model.userData.length > 6;
      const pitch = THREE.MathUtils.clamp(forward * (heavy ? .0022 : .0030), -.072, .060);
      const roll = THREE.MathUtils.clamp(lateral * (bike ? -.008 : heavy ? .0040 : .0055), -.105, .105);
      const injury = Math.max(0, state.health - car.health);
      if (injury > 2) state.heave.velocity += Math.min(.7, injury * .02);
      spring(state.pitch, pitch, heavy ? 9 : 12, step);
      spring(state.roll, roll, heavy ? 8 : 10, step);
      spring(state.heave, car.health <= 0 ? -.045 : -Math.min(.018, (Math.abs(forward) + Math.abs(lateral)) * .00045), 13, step);
      state.heave.value = THREE.MathUtils.clamp(state.heave.value, -.06, .07);
    }
    poseVehicleSuspension(model, state.pitch.value, state.roll.value, state.heave.value);
    state.vx = car.vx; state.vz = car.vz; state.health = car.health; state.heading = car.heading; state.x = car.x; state.z = car.z;
  }

  clear(): void { this.cars = new WeakMap(); }
}
