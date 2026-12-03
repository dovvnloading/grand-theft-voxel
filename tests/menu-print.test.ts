import test from 'node:test';
import assert from 'node:assert/strict';
import { guideDialog, settingsDialog } from '../game/ui-handbook';
import { pausePanel } from '../game/ui-pause';

test('each handbook index opens a unique labelled page and begins with one visible section', () => {
  for (const html of [guideDialog, settingsDialog]) {
    const buttons = [...html.matchAll(/data-menu-page aria-controls="([^"]+)" aria-pressed="(true|false)"/g)];
    const pages = [...html.matchAll(/class="book-page" id="([^"]+)" aria-label="[^"]+" (hidden)?/g)];
    assert.equal(buttons.length, 4);
    assert.deepEqual(buttons.map(button => button[1]), pages.map(page => page[1]));
    assert.equal(new Set(pages.map(page => page[1])).size, pages.length);
    assert.deepEqual(buttons.map(button => button[2]), ['true', 'false', 'false', 'false']);
    assert.deepEqual(pages.map(page => !!page[2]), [false, true, true, true]);
  }
});

test('the pause overview keeps its current objective, local map and gameplay commands together', () => {
  const overview = pausePanel.slice(pausePanel.indexOf('id="pause-overview"'), pausePanel.indexOf('id="campaign-screen"'));
  for (const id of ['pause-objective', 'pause-detail', 'pause-map', 'pause-district']) assert.ok(overview.includes('id="' + id + '"'));
  const actions = [...overview.matchAll(/data-action="([^"]+)"/g)].map(button => button[1]);
  assert.deepEqual(actions, ['resume', 'map', 'armory', 'radio-menu', 'guide', 'settings', 'performance', 'recover', 'quit']);
});
