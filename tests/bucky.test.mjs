import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AnimationMixer, Box3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { cast } from '../lib/example-agents.mjs';
import { choices, describeLook, friends, original, palettes, surprise, rigNames, presetIndex } from '../lib/bucky-look.ts';
import { meetingOutcome } from '../lib/isometric-story.ts';

const asset = readFileSync(new URL('../public/models/bucky.glb', import.meta.url));
const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(asset).buffer, '');

test('the shared Blender export has independent eye controls on one skeleton', () => {
  const body = scene.getObjectByName('BuckyBody');
  assert.equal(body.skeleton.bones.length, 13);
  for (const name of ['EyeA', 'EyeB']) {
    const eye = scene.getObjectByName(name);
    assert.equal(eye.skeleton.getBoneByName('Head'), body.skeleton.getBoneByName('Head'));
    assert.ok(eye.skeleton.getBoneByName('Blink' + name.slice(-1)));
    const keys = ['Happy', 'Sad', 'Sleepy'].map(key => eye.morphTargetDictionary[key]);
    assert.equal(new Set(keys).size, 3);
    for (const index of keys) {
      const coords = eye.geometry.morphAttributes.position[index].array;
      assert.ok(coords.every(Number.isFinite) && coords.some(x => Math.abs(x) > .001));
    }
  }
});

test('all nine animation clips produce a bounded, visible actor when scrubbed', () => {
  const mixer = new AnimationMixer(scene);
  for (const name of ['Idle', 'Unfold', 'Wave', 'Walk', 'Sit', 'Reach', 'Read', 'Write', 'Toss']) {
    const clip = animations.find(a => a.name === name);
    assert.ok(clip?.duration > 0, name);
    const action = mixer.clipAction(clip).play();
    for (const t of [0, .85, .4]) {
      mixer.setTime(t * clip.duration);
      scene.updateMatrixWorld(true);
      const box = new Box3().setFromObject(scene, true);
      assert.ok(!box.isEmpty() && [...box.min, ...box.max].every(x => Math.abs(x) < 10), name);
    }
    action.stop();
  }
  mixer.uncacheRoot(scene);
});

test('random looks always change hair and clothes while preserving the base model', () => {
  let look = original;
  for (let i = 0; i < 30; i++) {
    const next = surprise(look);
    for (const key of ['hair', 'outfit']) {
      assert.ok(choices[key].includes(next[key]));
      assert.notEqual(next[key], 'none');
      assert.notEqual(next[key], look[key]);
      assert.ok(Object.values(palettes[key + 'Color']).includes(next[key + 'Color']));
    }
    for (const key of ['color', 'body', 'head', 'style']) assert.equal(next[key], look[key]);
    assert.ok(choices.eyes.includes(next.eyes));
    look = next;
  }
});

test('unknown scenarios and invalid progress cannot produce demo receipts', () => {
  for (const route of [undefined, null, 'pending', 'unverified']) {
    assert.equal(meetingOutcome(route, 1).state, 'unknown');
    assert.deepEqual(meetingOutcome(route, 1).receipts, []);
  }
  for (const value of [NaN, Infinity, -1]) assert.deepEqual(meetingOutcome('clear', value).receipts, []);
});

test("local descriptions and named friends use renderable wardrobe pieces", () => {
  const red = describeLook("Red hoodie and curls", original);
  assert.equal(red.outfit,"hoodie");
  assert.equal(red.hair,"curls");
  assert.equal(red.outfitColor,"#d9394a");
  assert.equal(describeLook("Kit in a red varsity jacket",original).outfit,"varsity");
  for(const { name,look } of friends){
    assert.deepEqual(describeLook(name,original),look);
    for(const [k,allowed] of Object.entries(choices)) assert.ok(allowed.includes(look[k]));
  }
  assert.equal(describeLook("no match at all",original),null);
  assert.equal(original.outfit,"none");
});

test("example names stay attached to the same looks, rigs and portraits", () => {
  const team = [cast.bucky, ...friends];
  assert.deepEqual(team.map(a => a.name), ["Bucky", "Athena", "Wukong", "Freyja", "Odin"]);
  assert.deepEqual(team.map(a => a.id), rigNames);
  for (const [index, {id, name}] of team.entries()) {
    for (const input of [id, name.toUpperCase()]) {
      const look = describeLook(input, friends[0].look);
      assert.ok(look);
      assert.equal(presetIndex(look), index);
    }
    const asset = path => readFileSync(new URL("../public/" + path, import.meta.url));
    assert.equal(asset("hubs/" + id + ".webp").toString("ascii", 8, 12), "WEBP");
    assert.equal(asset("rigs/" + id + ".glb").toString("ascii", 0, 4), "glTF");
  }
});
