import type { Equipment } from './arsenal';
import type { WeaponId } from './weapon-catalog';
import { arsenalWeaponMechanism, weaponMechanism, type WeaponMechanism } from './render/weapon-presentation';

/** These landmarks match the mechanical reload poses; only simulation transfers ammunition. */
const MAGAZINE_PHASES = [.20, .56, .84] as const;
const SHELL_PHASES = [.22, .43, .64, .84] as const;
const HINGED_PHASES = [.20, .56, .84] as const;
const HEAVY_PHASES = [.20, .54, .78] as const;

export function reloadMilestones(mechanism: WeaponMechanism): readonly number[] {
  return mechanism === 'pump' ? SHELL_PHASES
    : mechanism === 'break' || mechanism === 'revolver' ? HINGED_PHASES
      : ['launcher', 'rotary', 'cell', 'disc', 'field'].includes(mechanism) ? HEAVY_PHASES : MAGAZINE_PHASES;
}

const STAGES: Record<WeaponMechanism, readonly [string, string, string]> = {
  none: ['PREPARING', 'REPLACING', 'READYING'],
  slide: ['MAGAZINE OUT', 'MAGAZINE IN', 'CHAMBERING'],
  bolt: ['MAGAZINE OUT', 'MAGAZINE IN', 'CHAMBERING'],
  pump: ['LOADING SHELLS', 'LOADING SHELLS', 'RACKING'],
  break: ['OPENING BREECH', 'LOADING SHELLS', 'CLOSING BREECH'],
  revolver: ['OPENING CYLINDER', 'LOADING CYLINDER', 'CLOSING CYLINDER'],
  rotary: ['OPENING FEED', 'SEATING AMMUNITION', 'CLOSING FEED'],
  launcher: ['OPENING BREECH', 'SEATING ROCKET', 'ARMING'],
  cell: ['RELEASING CELL', 'SEATING CELL', 'ENERGIZING'],
  disc: ['OPENING FEED', 'LOADING DISC', 'LATCHING'],
  charge: ['OPENING CASE', 'TAKING CHARGE', 'READYING'],
  field: ['VENTING CHAMBER', 'SEATING CORE', 'STABILIZING'],
};

export function reloadStage(mechanism: WeaponMechanism, progress: number): string {
  const stage = progress < .34 ? 0 : progress < .73 ? 1 : 2;
  return STAGES[mechanism][stage];
}

export function catalogReloadStage(weapon: WeaponId, progress: number): string {
  return reloadStage(weaponMechanism(weapon), progress);
}

export function arsenalReloadStage(weapon: Equipment, progress: number): string {
  return reloadStage(arsenalWeaponMechanism(weapon), progress);
}
