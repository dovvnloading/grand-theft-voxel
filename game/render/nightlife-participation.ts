import type * as THREE from 'three';
import { nightlifeParticipation } from '../core/nightlife-activities';
import type { GameState } from '../core/types';

/** Uses the protagonist's own rig and clothes; street danger always keeps pose priority. */
export function poseNightlifeParticipation(body: THREE.Group, state: GameState, reducedMotion: boolean): void {
  const visit = nightlifeParticipation(state);
  if (!visit) return;
  const rig = body.userData.characterRig as {
    root: THREE.Bone; leftArm: THREE.Bone; rightArm: THREE.Bone;
    leftLeg: THREE.Bone; rightLeg: THREE.Bone;
  } | undefined;
  if (!rig) return;
  const t = reducedMotion ? .8 : (state.time - visit.startedAt) * 2.3 + .8;
  if (visit.kind === 'dance') {
    const sway = Math.sin(t), step = Math.sin(t * .5);
    rig.root.position.y = .035 * Math.abs(sway); rig.root.rotation.set(.025, .06 * step, .055 * sway);
    rig.leftArm.rotation.set(.45 + .42 * Math.sin(t * .5), -.05, -.32 - .18 * sway);
    rig.rightArm.rotation.set(.8 + .50 * Math.sin(t * .5 + .8), .08, .36 + .13 * sway);
    rig.leftLeg.rotation.set(.16 * step, 0, -.025); rig.rightLeg.rotation.set(-.16 * step, 0, .025);
  } else {
    rig.root.rotation.z = reducedMotion ? 0 : Math.sin(t * .24) * .014;
    rig.leftArm.rotation.set(.18, 0, -.08); rig.rightArm.rotation.set(.42, 0, .10);
  }
}
