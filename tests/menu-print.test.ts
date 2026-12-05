import test from 'node:test';
import assert from 'node:assert/strict';
import { guideDialog, settingsDialog } from '../game/ui-handbook';
import { pausePanel } from '../game/ui-pause';

test('each handbook index opens a unique labelled page and begins with one visible section', () => {
  for (const { html, id, labels } of [
    { html: guideDialog, id: 'guide', labels: ['Behind the wheel', 'Helicopters', 'After hours', 'On foot', 'Wildlife', 'City work', 'Controller'] },
    { html: settingsDialog, id: 'settings', labels: ['Audio', 'Picture & access', 'City weather', 'Key bindings'] },
  ]) {
    const buttons = [...html.matchAll(/data-menu-page aria-controls="([^"]+)" aria-pressed="(true|false)"/g)];
    const pages = [...html.matchAll(/class="book-page" id="([^"]+)" aria-label="([^"]+)" (hidden)?/g)];
    assert.equal(buttons.length, labels.length);
    assert.deepEqual(pages.map(page => page[1]), labels.map((_, index) => `${id}-page-${index}`));
    assert.deepEqual(pages.map(page => page[2]), labels);
    assert.deepEqual(buttons.map(button => button[1]), pages.map(page => page[1]));
    assert.equal(new Set(pages.map(page => page[1])).size, pages.length);
    assert.deepEqual(buttons.map(button => button[2]), labels.map((_, index) => String(index === 0)));
    assert.deepEqual(pages.map(page => !!page[3]), labels.map((_, index) => index !== 0));
  }
});

test('the pause overview keeps its current objective, local map and gameplay commands together', () => {
  const overview = pausePanel.slice(pausePanel.indexOf('id="pause-overview"'), pausePanel.indexOf('id="campaign-screen"'));
  for (const id of ['pause-objective', 'pause-detail', 'pause-map', 'pause-district']) assert.ok(overview.includes('id="' + id + '"'));
  const actions = [...overview.matchAll(/data-action="([^"]+)"/g)].map(button => button[1]);
  assert.deepEqual(actions, ['resume', 'map', 'workshop', 'rail-directory', 'armory', 'store-locations', 'venues', 'restaurants', 'lottery', 'radio-menu', 'guide', 'settings', 'performance', 'recover', 'quit']);
});
