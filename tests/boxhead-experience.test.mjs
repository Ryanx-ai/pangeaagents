import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buckyFace, gazeOffset, clamp01, smoothRange, introFrame, creatorFrame, creatorStops, introStop,
  defaultAgentName, defaultTask, safeAgentName, typedTask,
} from '../lib/boxhead-experience.ts';

test('intro scroll reverses exactly and holds an accessible final headline', () => {
  const positions = [0, .04, .1, .12, .16, .28, .42, .62, .74, .84, introStop, 1];
  const forward = positions.map(introFrame);
  assert.deepEqual([...positions].reverse().map(introFrame), [...forward].reverse());
  assert.equal(introFrame(0).vectorOpacity, 1);
  assert.equal(introFrame(0).sceneOpacity, 0);
  assert.equal(introFrame(.16).vectorOpacity, 0);
  assert.equal(introFrame(.42).stage, 'crew');
  assert.equal(introFrame(.62).stage, 'headline');
  for (const p of [.84, introStop, 1]) {
    assert.equal(introFrame(p).headlineOpacity, 1);
    assert.equal(introFrame(p).ctaOpacity, 1);
    assert.equal(introFrame(p).outlineOpacity, 0);
  }
});

test('all visual weights are finite and bounded without a blank vector-to-3D frame', () => {
  for (const p of [-5, NaN, Infinity, ...Array.from({ length: 1001 }, (_, i) => i / 1000), 8]) {
    const intro = introFrame(p), creator = creatorFrame(p);
    for (const value of [...Object.values(intro), ...Object.values(creator)].filter(v => typeof v === 'number')) {
      // Creator stage is a discrete index, not an opacity.
      assert.ok(Number.isFinite(value));
    }
    for (const key of ['vectorOpacity', 'sceneOpacity', 'outlineOpacity', 'headlineOpacity', 'ctaOpacity', 'sceneProgress']) {
      assert.ok(intro[key] >= 0 && intro[key] <= 1, `${key} at ${p}`);
    }
    assert.ok(Math.abs(intro.vectorOpacity + intro.sceneOpacity - 1) < 1e-10);
    for (const key of ['customiseVisibility', 'assignVisibility', 'deployVisibility', 'nameVisibility', 'deployCursorVisibility', 'deployCursorTravel', 'deployPress', 'ready', 'local']) {
      assert.ok(creator[key] >= 0 && creator[key] <= 1, `${key} at ${p}`);
    }
    assert.ok(Math.abs(creator.customiseVisibility + creator.assignVisibility + creator.deployVisibility - 1) < 1e-10);
  }
  assert.equal(clamp01(-1), 0);
  assert.equal(clamp01(2), 1);
  assert.equal(smoothRange(.4, .4, .4), 1);
  assert.equal(smoothRange(.4, .4, .3), 0);
});

test('creator controls land on distinct panels and readiness only follows Assign', () => {
  assert.deepEqual(creatorStops.map(p => creatorFrame(p).stage), [0, 1, 2]);
  const positions = [0, .29, .34, .39, .52, .65, .7, .75, .8, .88, 1];
  assert.deepEqual([...positions].reverse().map(creatorFrame), positions.map(creatorFrame).reverse());
  assert.equal(creatorFrame(creatorStops[0]).customiseVisibility, 1);
  assert.equal(creatorFrame(creatorStops[1]).assignVisibility, 1);
  assert.equal(creatorFrame(creatorStops[2]).deployVisibility, 1);
  assert.equal(creatorFrame(creatorStops[2]).ready, 1);
  assert.equal(creatorFrame(.7).ready, 0);
  assert.equal(creatorFrame(.75).ready, 0);
  // Panel crossfades have no discontinuity at their semantic stage boundaries.
  for (const boundary of [.34, .7]) {
    const before = creatorFrame(boundary - 1e-6), after = creatorFrame(boundary + 1e-6);
    for (const key of ['customiseVisibility', 'assignVisibility', 'deployVisibility', 'ready']) {
      assert.ok(Math.abs(after[key] - before[key]) < .0001);
    }
  }
});

test('creator reveals the name before the cursor approaches, presses, and reversibly deploys', () => {
  const positions = [.20, .23, .265, .30, .52, .56, .57, .61, .66, .67, .68, .69, .70, .71, .75, 1];
  const forward = positions.map(creatorFrame);
  assert.deepEqual([...positions].reverse().map(creatorFrame), [...forward].reverse());
  assert.equal(creatorFrame(.20).nameVisibility, 0);
  assert.ok(creatorFrame(.265).nameVisibility > 0 && creatorFrame(.265).nameVisibility < 1);
  assert.ok(positions.filter(p => p >= .30).every(p => creatorFrame(p).nameVisibility === 1));
  assert.equal(creatorFrame(.52).deployCursorVisibility, 0);
  assert.equal(creatorFrame(.56).deployCursorTravel, 0);
  assert.equal(creatorFrame(.57).deployCursorVisibility, 1);
  assert.ok(creatorFrame(.61).deployCursorTravel > 0 && creatorFrame(.61).deployCursorTravel < 1);
  assert.equal(creatorFrame(.66).deployCursorTravel, 1);
  assert.equal(creatorFrame(.66).deployPress, 0);
  assert.ok(creatorFrame(.67).deployPress > 0 && creatorFrame(.67).deployPress < 1);
  assert.equal(creatorFrame(.68).deployPress, 1);
  assert.equal(creatorFrame(.68).deployed, false);
  assert.equal(creatorFrame(.69).deployed, true);
  assert.equal(creatorFrame(.69).assignVisibility, 1);
  assert.equal(creatorFrame(.69).deployVisibility, 0);
  assert.ok(creatorFrame(.69).deployPress > 0 && creatorFrame(.69).deployPress < 1);
  assert.equal(creatorFrame(.71).deployPress, 0);
  assert.equal(creatorFrame(.75).deployCursorVisibility, 0);
  assert.equal(creatorFrame(1).deployed, true);
  // Returning before the click removes the visual completion without a latched side effect.
  assert.equal(creatorFrame(.68).deployed, false);
});

test('name normalisation bounds the display name and keeps ordinary Unicode intact', () => {
  assert.equal(defaultAgentName, 'Bucky');
  assert.equal(safeAgentName('   '), 'Bucky');
  assert.equal(safeAgentName('  Captain\n  Bucky\t '), 'Captain Bucky');
  assert.equal(safeAgentName('A'.repeat(40)), 'A'.repeat(24));
  assert.equal(safeAgentName('🤖'.repeat(30)), '🤖'.repeat(24));
  assert.equal(safeAgentName(' Jenn  李 '), 'Jenn 李');
});

test('scroll typing preserves the user task while revealing and reversing a copy', () => {
  const task = 'Review my notes 🤖\nThen ask me before sending.';
  const copy = task;
  assert.equal(typedTask(task, 0), '');
  assert.equal(typedTask(task, 1), task);
  assert.equal(typedTask(task, 3), task);
  assert.equal(typedTask(task, -1), '');
  const frames = [0, .25, .5, .75, 1].map(p => typedTask(task, p));
  assert.deepEqual([1, .75, .5, .25, 0].map(p => typedTask(task, p)), frames.reverse());
  assert.equal(task, copy);
  assert.equal(typedTask('', .5), '');
  assert.equal(typedTask(defaultTask, 1), defaultTask);
  assert.equal(typedTask('🤖A', .5), '🤖');
});

test('the head holds on its own before the body fades, including in reverse', () => {
  for (const p of [.16, .2, .23, .255]) {
    assert.equal(introFrame(p).sceneOpacity, 1);
    assert.equal(introFrame(p).bodyOpacity, 0);
    assert.equal(introFrame(p).outlineOpacity, 0);
  }
  const fade = Array.from({length:101},(_,i)=>introFrame(.255+i*.0021).bodyOpacity);
  assert.deepEqual(fade, [...fade].sort((a,b)=>a-b));
  assert.ok(Math.abs(fade[50]-.5)<1e-6);
  assert.equal(introFrame(.465).bodyOpacity,1);
  assert.equal(introFrame(1).bodyOpacity,1);
});

test('vector gaze and sculpted eyes move in matching directions within the cheek', () => {
  assert.ok(gazeOffset(1,1).x>0 && gazeOffset(1,1).y<0);
  assert.ok(gazeOffset(-1,-1).x<0 && gazeOffset(-1,-1).y>0);
  assert.equal(gazeOffset(1,0).x,buckyFace.travelX);
  assert.equal(buckyFace.height/1000,1-buckyFace.chin);
  assert.equal(buckyFace.centre,(1+buckyFace.chin)/2);
  for (const x of [-1,0,1]) for(const y of [-1,0,1]) {
    const delta=gazeOffset(x,y);
    assert.ok(Math.hypot(delta.x/buckyFace.travelX,delta.y/buckyFace.travelY)<=1);
  }
});
