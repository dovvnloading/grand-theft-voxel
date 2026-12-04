import earlyTimes from './early-leads-times.json';
import actTimes from './act-v-times.json';
import stormTimes from './act-vi-times.json';
import finaleTimes from './finale-times.json';
import highTimes from './high-water-times.json';
import { PEOPLE_TIMES } from './people-cues';
import dockDialogue from './retaliation-dialogue.json';

type DockCue = keyof typeof dockDialogue;
const dockTimes = {} as Record<DockCue, readonly [number, number]>;
for (const key of Object.keys(dockDialogue) as DockCue[]) {
  const cue = dockDialogue[key];
  dockTimes[key] = [0, cue.end - cue.start];
}
export function dockExcerpt(scene: string) {
  return Object.hasOwn(dockDialogue, scene) ? dockDialogue[scene as keyof typeof dockDialogue] : undefined;
}

export const shelterCurbEnd=stormTimes.av6_shelter[2];
export function shelterExcerpt(scene:string){
  if(scene==='av6_shelter_curb')return {start:0,end:shelterCurbEnd};
  if(scene==='av6_shelter_desk')return {start:shelterCurbEnd,end:stormTimes.av6_shelter[3]};
}
/** Speaker boundaries in seconds, including the end of each mastered scene. */
export const SCENE_TIMES = {
  ...PEOPLE_TIMES,
  ...earlyTimes,
  home_call: [0, 1.55, 8.86, 13.12, 19.41, 23.02, 25.881],
  palace_player: [0,5.72,11.389],
  palace_bouncer: [0,5.60,11.389],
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
  m02_started: [0, 5.83, 7.29, 11.91, 16.57, 19.95, 21.629],
  m02_collected: [0, 3.94, 5.88, 8.15, 12.826],
  m02_pressure: [0, 6.6, 10.89, 14.34, 22.23, 24.111],
  m02_choice_cargo: [0, 2.92, 7.01, 9.874],
  m02_choice_partner: [0, 4.2, 7.33, 11.886],
  m02_partner_rescued: [0, 2.36, 6.25, 8.829],
  m02_completed_help: [0, 4.96, 9.27, 14.14, 16.274],
  m02_completed_cargo: [0, 4.62, 5.45, 9.63, 14.36, 16.431],
  m03_started: [0, 5.185, 7.225, 13.755, 14.945, 21.035, 27.9, 31.315, 35.631],
  m03_worker_recruited: [0, 1.675, 2.825, 7.585, 11.964],
  m03_alarm: [0, 3.75, 4.833],
  m03_quiet_exit: [0, 2.775, 4.911],
  m03_worker_boarded: [0, 1.93, 3.788],
  m03_worker_safe: [0, 4.22, 6.745, 9.718],
  m03_completed: [0, 6.745, 8.76, 12.785, 14.17, 15.875, 20.675, 22.589],
  m03_worker_downed: [0, 2.61, 5.068],
  m04_started: [0, 5.545, 7.155, 11.076],
  m04_line: [0, 2.94, 4.362],
  m04_siren: [0, 2.8, 7.15, 10.14, 15.809],
  m04_relay: [0, 3.485, 5.155, 7.236],
  m04_completed: [0, 5.695, 7.875, 10.762],
  m05_paged: [0, 3.631],
  m05_offer: [0, 4.79, 5.935, 15.02, 16.045, 19.255, 21.96, 23.72, 25.49, 26.749],
  m05_seize: [0, 3.37, 5.134],
  m05_dispatch: [0, 5.5, 8.986],
  m05_clear: [0, 2.04, 3.788],
  m05_denny: [0, 2.68, 4.26, 6.24, 10.35, 15.72, 17.26, 20.819],
  ...dockTimes,
  ...highTimes,
  ...actTimes,
  ...stormTimes,
  ...finaleTimes,
  av6_shelter_curb:[0,stormTimes.av6_shelter[1],shelterCurbEnd],
  av6_shelter_desk:[0,stormTimes.av6_shelter[3]-shelterCurbEnd],
} as const;
export type OpeningScene = keyof typeof SCENE_TIMES;

export function isCampaignScene(key: string): key is Extract<OpeningScene, `m${number}_${string}`> {
  return /^m\d\d_/.test(key) && Object.hasOwn(SCENE_TIMES, key);
}

export function dialogueFile(scene: OpeningScene): string {
  if (Object.hasOwn(earlyTimes,scene))return 'audio/early-leads/'+scene+'.ogg';
  if (Object.hasOwn(finaleTimes,scene))return 'audio/finale/'+scene+'.ogg';
  if (shelterExcerpt(scene))return 'audio/act-vi/av6_shelter.ogg';
  if (Object.hasOwn(stormTimes,scene)) return 'audio/act-vi/'+scene+'.ogg';
  if (Object.hasOwn(actTimes,scene)) return 'audio/act-v/'+scene+'.ogg';
  if (Object.hasOwn(highTimes,scene)) return 'audio/high-water/'+scene+'.ogg';
  if (dockExcerpt(scene)) return 'audio/retaliation-rate/dialogue/crown-night-shift.ogg';
  const mission = Object.hasOwn(PEOPLE_TIMES,scene) ? 'people-like-us' : scene === 'home_call' ? 'safehouse' : scene.startsWith('palace_') ? 'blackglass' : scene.startsWith('m05_') ? 'courtesy-call'
    : scene.startsWith('m04_') ? 'siren-test'
    : scene.startsWith('m03_') ? 'everybody-eats'
    : scene.startsWith('m02_') ? 'harbor-rate'
    : scene.startsWith('m01_') ? 'outstanding-balance' : 'prologue';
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
