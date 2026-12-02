/** The positions are shared by the DOM masks and the street atlas renderer. */
const signNames = [
  'map', 'pause', 'radio', 'sound',
  'right', 'close', 'settings', 'controller',
  'pin', 'pager', 'journal', 'save',
  'key', 'beacon', 'harbor', 'left',
  'home', 'bus', 'car', 'walk',
  'repair', 'clinic', 'case', 'ammo',
  'star', 'alert', 'heading', 'diamond',
  'cash', 'lock', 'companion', 'reset',
  'melee', 'handgun', 'smg', 'rifle',
  'shotgun', 'precision', 'heavy', 'throwable',
  'utility', 'aim', 'aim-armed', 'hit',
  'phone', 'tape', 'gauge', 'time',
] as const;

export type Sign = typeof signNames[number];
export const interfaceArt = (name: string) => (import.meta.env?.BASE_URL ?? './') + 'interface/' + name;

const cells = new Map<Sign, number>(signNames.map((name, i) => [name, i]));
export const signCell = (name: Sign) => cells.get(name)!;

export function sign(name: Sign, extraClass = ''): string {
  const cell = signCell(name);
  return `<i aria-hidden="true" class="ui-sign ${extraClass}" style="--sign-x:${cell % 4 * 100 / 3}%;--sign-y:${Math.floor(cell / 4) * 100 / 11}%"></i>`;
}
