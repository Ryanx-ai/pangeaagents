import test from 'node:test';
import assert from 'node:assert/strict';
import { storyFrame, storyScrollTarget, workflowNodes } from '../lib/skyfall-timeline.ts';

test('scroll reverses through the same task without advancing from elapsed time', () => {
  const forwards = [0, .2, .34, .5, .67, 1].map(storyFrame);
  assert.deepEqual(forwards.map(f => f.stage), [0, 0, 1, 1, 2, 2]);
  const backwards = [1, .67, .5, .34, .2, 0].map(storyFrame);
  assert.deepEqual(backwards, [...forwards].reverse());
  for (const f of forwards) assert.ok(f.local >= 0 && f.local <= 1);
  assert.equal(storyFrame(-4).stage, 0);
  assert.equal(storyFrame(4).stage, 2);
  assert.equal(storyFrame(NaN).stage, 0);
});

test('keyboard step buttons select all three scenes at different viewport sizes', () => {
  for (const viewport of [600, 844, 900]) {
    const top = 1600, height = viewport * 3.1;
    for (let i = 0; i < 3; i++) {
      const y = storyScrollTarget(top, height, viewport, i);
      assert.equal(storyFrame((y - top) / (height - viewport)).stage, i);
    }
  }
  assert.equal(storyScrollTarget(100, 400, 800, 2), 100);
});

test('public workflow preserves explicit review and uses generic roles', () => {
  assert.equal(workflowNodes.at(-1).id, 'review');
  assert.match(workflowNodes.at(-1).detail, /before anything is sent or published/);
  assert.deepEqual(workflowNodes.filter(n => n.kind === 'Agent').map(n => n.title), ['Research', 'Design', 'Writing']);
  assert.equal(new Set(workflowNodes.map(n => n.id)).size, workflowNodes.length);
});
