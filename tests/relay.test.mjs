import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cast } from "../lib/example-agents.mjs";
import { agencyFrame, meetingOutcome, relay, relayTime, sceneFraction, stagePositions } from "../lib/isometric-story.ts";

test("each agent has a distinct HQ, a web video and a poster", () => {
  assert.deepEqual(relay.map(({ id, name }) => ({ id, name })), [cast.bucky, cast.pip, cast.kit]);
  assert.equal(new Set(relay.map(r => r.scene)).size, 3);
  for (const { scene } of relay) {
    const asset = ext => readFileSync(new URL("../public/relay/" + scene + ext, import.meta.url));
    assert.equal(asset(".jpg").readUInt16BE(0), 0xffd8);
    const movie = asset(".mp4");
    assert.ok(movie.length < 6 * 1024 * 1024);
    assert.ok(movie.indexOf("moov") > 0 && movie.indexOf("moov") < movie.indexOf("mdat"));
  }
});

test("both ends of each paper plane use the same example names", () => {
  for (const [sender, receiver] of [[relay[0], relay[1]], [relay[1], relay[2]]]) {
    assert.ok(sender.description.includes(sender.name));
    assert.ok(sender.description.includes(receiver.name));
    assert.equal(sender.actions.at(-1), "Over to " + receiver.name);
    assert.ok(receiver.actions[0].includes(sender.name));
  }
});

test("each navigation button lands before the handoff, including Work", () => {
  for (const i of relay.keys()) {
    const {stage,local} = agencyFrame(stagePositions[i]);
    assert.equal(stage,i);
    assert.ok(local < .075);
    if (i === 2) assert.deepEqual(meetingOutcome("clear",local).receipts,[]);
  }
});

test("scrubbing never skips to another scene including at the ends", () => {
  for (const stage of relay.keys()) for (const value of [-1, NaN, 0, .15, .82, .95, 1, 2]) {
    const frame = agencyFrame(relayTime(stage, value));
    assert.equal(stage,frame.stage);
    if (value >= 0 && value <= 1) assert.ok(Math.abs(frame.local - value) < .003);
  }
});

test("blocked routes show no launch or receipts even at the end", () => {
  for (const route of ["conflict","disconnected"]) {
    assert.ok(sceneFraction(1, true) < .3);
    assert.deepEqual(meetingOutcome(route,1).receipts,[]);
  }
  assert.equal(sceneFraction(.89,false),.89);
});
