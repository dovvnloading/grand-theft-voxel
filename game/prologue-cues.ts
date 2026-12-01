/** Speaker boundaries in seconds, including the end of each mastered scene. */
export const SCENE_TIMES = {
  delivery: [0, 3.51, 5.04, 11.154],
  ticket: [0, 3.971],
  collect: [0, 5.58, 7.82, 12.356],
  escape: [0, 3.4, 4.676],
  return: [0, 3.22, 6.191],
  debrief: [0, 3.709],
  complete: [0, 3.28, 4.53, 10.76, 14.48, 15.65, 18.442],
  target_wrecked: [0, 2.2, 4.362],
  vehicle_repaired: [0, 3.866],
  pursuit_searching: [0, 2.18, 3.631],
  m01_started: [0, 6.4, 7.64, 13.4, 15.32, 19.88, 21.238],
  m01_collected: [0, 3.94, 5.65, 11.389],
  m01_bonus_lost: [0, 1.23, 5.466],
  m01_stranger: [0, 4.54, 7.01, 8.58, 11.15, 14.32, 16.8, 18.834],
  m01_completed: [0, 7.04, 11.12, 13.244],
} as const;
export type OpeningScene = keyof typeof SCENE_TIMES;

export function isBalanceScene(key: string): key is Extract<OpeningScene, `m01_${string}`> {
  return key.startsWith('m01_') && Object.hasOwn(SCENE_TIMES, key);
}

export function dialogueFile(scene: OpeningScene): string {
  const mission = isBalanceScene(scene) ? 'outstanding-balance' : 'prologue';
  return `audio/${mission}/dialogue/${scene}.ogg`;
}

export const FOLEY = {
  bell: [0.000, 1.360],
  handset: [1.520, 0.687],
  ticket: [2.367, 0.887],
  doorIn: [3.414, 1.280],
  doorOut: [4.854, 1.280],
  ignition: [6.294, 1.680],
  glass: [8.134, 1.280],
  bag: [9.574, 0.807],
  clasp: [10.541, 1.080],
  leather: [11.781, 0.477],
} as const;
export type OpeningFoley = keyof typeof FOLEY;
