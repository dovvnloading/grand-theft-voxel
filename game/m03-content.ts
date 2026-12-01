/** M03's physical encounter, original dialogue and persistent reward contract. */
import type { DialogueLine } from './content';

export const M03_MISSION = {
  id: 'M03', title: 'Everybody Eats', contact: 'INEZ CALDER',
  summary: 'Bring a dock worker through Crown’s service yard and back to Mercer. How you get him out is yours to decide.',
  reward: 400, trust: 4, protectedRepair: 25,
} as const;

export const M03_ENCOUNTER = {
  contact: { x: 34, z: 44 },
  worker: { x: 218, z: 29 },
  entry: { x: 170, z: 30 },
  quietExit: { x: 214.5, z: 70 },
  extraction: { x: 160, z: 60 },
  delivery: { x: 43, z: 45 },
  guardRetreat: { x: 160, z: 30 },
  bounds: { minX: 171, maxX: 232, minZ: 11, maxZ: 69 },
  guardSightRange: 20,
  guardHalfAngle: .9,
  guardPatrols: [
    [{ x: 177, z: 31 }, { x: 181, z: 39 }, { x: 181, z: 57 }, { x: 177, z: 57 }],
    [{ x: 203, z: 27 }, { x: 201, z: 38 }, { x: 205, z: 48 }, { x: 205, z: 54 }, { x: 201, z: 54 }, { x: 201, z: 38 }],
  ],
  footNodes: [
    { x: 160, z: 30 }, { x: 173, z: 30 }, { x: 176, z: 31 }, { x: 176, z: 39 },
    { x: 182, z: 39 }, { x: 201, z: 38 }, { x: 203, z: 39 }, { x: 217, z: 39 },
    { x: 218, z: 29 }, { x: 217, z: 46 }, { x: 205, z: 48 }, { x: 205, z: 54 },
    { x: 207, z: 64 }, { x: 214.5, z: 65 }, { x: 214.5, z: 72 }, { x: 214.5, z: 80 },
    { x: 230.5, z: 65 }, { x: 230.5, z: 45 }, { x: 218, z: 45 },
    { x: 160, z: 80 }, { x: 160, z: 60 },
  ],
  labels: { contact: 'INEZ · MERCER DINER', worker: 'KIAN · WORKER SHELTER', entry: 'CROWN SERVICE YARD', quietExit: 'SOUTH SERVICE EXIT', extraction: 'EAST QUAY PICKUP', delivery: 'MERCER · SAFE ARRIVAL' },
} as const;

export const M03_DIALOGUE: Readonly<Record<string, readonly DialogueLine[]>> = {
  m03_started: [
    { speaker: 'INEZ', text: 'Mara Venn. Sit down. Mercer knows what people need before they do.' },
    { speaker: 'MARA', text: 'Coffee and a job, then.' },
    { speaker: 'INEZ', text: 'Kian’s at the Crown service yard, east of the old quay. Finished his shift. Their guards won’t let him leave.' },
    { speaker: 'MARA', text: 'What did he take?' },
    { speaker: 'INEZ', text: 'His own name off tomorrow’s rota. I want him here. Four hundred when you both get back.' },
    { speaker: 'MERCER', text: 'South service gate’s still open. Behind the stacked containers, along the east fence, then through the shelter’s south door.' },
    { speaker: 'MERCER', text: 'Or you can try explaining yourself to the men at the front.' },
    { speaker: 'INEZ', text: 'Bring the person. I don’t need a story about what you did to the guards.' },
  ],
  m03_worker_recruited: [
    { speaker: 'KIAN', text: 'Inez sent you?' },
    { speaker: 'MARA', text: 'You ready to go?' },
    { speaker: 'KIAN', text: 'Been ready for three hours. Just don’t leave me on the wrong side of that gate.' },
    { speaker: 'MARA', text: 'Stay close. If I tell you to wait, wait until I call you.' },
  ],
  m03_alarm: [
    { speaker: 'CROWN GUARD', text: 'You. Stop. This is company property.' },
    { speaker: 'MARA', text: 'He isn’t.' },
  ],
  m03_quiet_exit: [
    { speaker: 'KIAN', text: 'Thought I’d forgotten what the street felt like.' },
    { speaker: 'MARA', text: 'Still wet. Keep moving.' },
  ],
  m03_worker_boarded: [
    { speaker: 'KIAN', text: 'I’m in. Go.' },
    { speaker: 'MARA', text: 'Mercer’s keeping the coffee on.' },
  ],
  m03_worker_safe: [
    { speaker: 'MERCER', text: 'Kian. Your usual booth’s dry. I saved you something.' },
    { speaker: 'KIAN', text: 'They said I wouldn’t work in this harbor again.' },
    { speaker: 'INEZ', text: 'They say a lot of things in somebody else’s name.' },
  ],
  m03_completed: [
    { speaker: 'INEZ', text: 'Four hundred. And there’ll be someone at your yard from now on. Rook & Venn repairs, twenty-five a time.' },
    { speaker: 'MARA', text: 'You like buying people dinner.' },
    { speaker: 'INEZ', text: 'The city used to pay people on Friday. Now I do.' },
    { speaker: 'MARA', text: 'What’s the interest?' },
    { speaker: 'INEZ', text: 'Being there when I call.' },
    { speaker: 'DENNY / PAGER', text: 'Breakwater guy just showed up. Says we’re family. For once the lights might stay on.' },
    { speaker: 'MARA', text: 'Yeah. For once.' },
  ],
  m03_worker_downed: [
    { speaker: 'KIAN', text: 'Mara— I can’t keep up.' },
    { speaker: 'MARA', text: 'Stay with me. We’re trying that again.' },
  ],
};
