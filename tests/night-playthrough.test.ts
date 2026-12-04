import assert from 'node:assert/strict';
import test from 'node:test';
import { nightPrompt, nightView } from '../game/core/night-work';
import { restoreSave, serializeSave } from '../game/core/save';
import { activeVehicle, createGame, EMPTY_INPUT, FIXED_STEP, interactionPrompt, objectiveFor, stepGame } from '../game/core/simulation';
import type { GameInput, GameState, Vec2 } from '../game/core/types';
import { NIGHT_JOBS, nightSite, type NightJob } from '../game/night-work';
import { WORLD } from '../game/world';

const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

// Read the same props, prompts and opponents the player sees. After the opening
// placement, every position, injury and stage change comes from fixed-step inputs.
function controls(s: GameState, job: NightJob, dodgeCounters: boolean): GameInput {
  const input = { ...EMPTY_INPUT, sprint: true };
  const objective = objectiveFor(s, WORLD);
  const stage = job.stages.find(beat => beat.title === objective.title);
  assert.ok(stage, objective.title);
  if (stage.action === 'carry' && s.night.active?.carrying) input.sprint = false;
  const visible = nightView(s)!;
  const hostile = s.peds.filter(ped => ped.role === 'incident-hostile' && ped.health > 0 && ped.mode !== 'safe')
    .sort((a,b) => distance(a,s.player) - distance(b,s.player))[0];
  const targetProps = visible.props.filter(prop => prop.status === 'target' || prop.status === 'choice');
  let goal: Vec2 | null = objective.target;
  let stopAt = 1.2;
  const prompt = nightPrompt(s);
  if (stage.action === 'intercept') {
    const runner = s.peds.find(ped => ped.role === 'incident-hostile' && stage.people?.some(slot => ped.id.endsWith(slot)));
    goal = runner ?? goal;
    stopAt = .9;
    input.interact = !!prompt && !s.interactHeld;
  } else if (hostile) {
    goal = hostile;
    stopAt = 1.4;
    input.attack = distance(s.player, hostile) < 2.25;
  } else {
    const correct = targetProps.find(prop => stage.correct === prop.id);
    if (correct) goal = correct;
    if (stage.action === 'escort') {
      const walker = s.peds.find(ped => stage.people?.some(slot => ped.id.endsWith(slot)));
      if (walker && distance(walker, s.player) > 4.2) goal = walker;
    }
    input.interact = !!prompt && !s.interactHeld &&
      (stage.action !== 'pulse' || /ready/i.test(prompt)) &&
      (!goal || distance(s.player, goal) < 2.1);
  }
  if (goal) {
    const dx = goal.x - s.player.x, dz = goal.z - s.player.z;
    const gap = Math.hypot(dx, dz) || 1;
    input.aimX = dx/gap; input.aimZ = dz/gap;
    if (gap > stopAt) { input.moveX = input.aimX; input.moveZ = input.aimZ; }
    // Contacts and ambient residents share the same physical space and melee
    // targeting. Step around either before swinging past them.
    const bystanders = [...s.peds.filter(actor => actor.role === 'incident-local'), ...s.crowd];
    for (const actor of bystanders) {
      if (actor === goal || actor.health <= 0) continue;
      const ax = actor.x - s.player.x, az = actor.z - s.player.z;
      const forward = ax * input.aimX + az * input.aimZ;
      const side = -ax * input.aimZ + az * input.aimX;
      const localDistance = Math.hypot(ax, az);
      const inSwing = input.attack && localDistance < gap && localDistance < 2.45 && forward > .25 * localDistance;
      const inPath = forward > 0 && forward < Math.min(2, gap) && Math.abs(side) < 1.08;
      if (!inSwing && !inPath) continue;
      const direction = side >= 0 ? -1 : 1;
      input.moveX = -input.aimZ * direction; input.moveZ = input.aimX * direction;
      input.attack = false;
      break;
    }
  }
  if (dodgeCounters && hostile?.mode === 'windup' && hostile.actionTimer < .16 &&
    distance(s.player, hostile) < 2.6 && s.foot.dodgeCooldown === 0) {
    input.attack = false; input.dodge = true;
    input.moveX = -input.aimZ!; input.moveZ = input.aimX!;
  }
  return input;
}

const bouts = NIGHT_JOBS.map(job => ({job, dodgeCounters: false}));
bouts.push({job: NIGHT_JOBS.find(job => job.id === 'house-rule')!, dodgeCounters: true});
for (const {job, dodgeCounters} of bouts) {
  test(`physical street playthrough · ${job.title}${dodgeCounters ? ' · dodge the counter' : ''}`, () => {
    const s = createGame(WORLD);
    activeVehicle(s)!.driver = null;
    Object.assign(s.player, nightSite(job), { vehicleId: null });
    s.night.offer = { id: job.id };
    assert.match(interactionPrompt(s, WORLD)!, /Step in/);
    const cash = s.player.cash;
    stepGame(s, { ...EMPTY_INPUT, interact: true }, FIXED_STEP, WORLD);
    assert.ok(s.night.active);
    let currentTitle = '';
    const played: string[] = [];
    for (let tick = 0; tick < 90 * 60 && s.night.active && !s.recoveryTimer; tick++) {
      currentTitle = objectiveFor(s, WORLD).title;
      if (currentTitle !== played.at(-1)) played.push(currentTitle);
      stepGame(s, controls(s, job, dodgeCounters), FIXED_STEP, WORLD);
    }
    const result = s.night.completed[job.id];
    assert.ok(result, `${job.title}: ${currentTitle}, Mara at ${s.player.x.toFixed(1)},${s.player.z.toFixed(1)} with ${s.player.health} HP. ` +
      JSON.stringify(s.peds.map(p => [p.id, p.health, p.x.toFixed(1), p.z.toFixed(1)])) + JSON.stringify(s.events.slice(-2)));
    assert.deepEqual(played, job.stages.map(beat => beat.title));
    assert.equal(s.player.cash, cash + result.payout);
    assert.deepEqual(s.rewardLedger.filter(key => key.startsWith('night_pay_')), [`night_pay_${job.id}`]);
    const restored = restoreSave(serializeSave(s), WORLD);
    assert.deepEqual(restored.night.completed, s.night.completed);
    assert.equal(restored.player.cash, s.player.cash);
    assert.equal(restored.night.active, null);
    if (job.bareKnuckle) {
      if (dodgeCounters) assert.equal(s.player.health, 100, 'reading the red windup lets Mara win cleanly');
      else assert.ok(s.player.health < 100, 'a held punch gives Big Dot a counter');
    }
  });
}
