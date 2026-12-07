import test from 'node:test';
import assert from 'node:assert/strict';
import { agencyFrame, stagePositions, meetingOutcome, meetingSteps, meetingRule } from '../lib/isometric-story.ts';

test('scroll and step navigation describe the same reversible story', () => {
  assert.deepEqual(stagePositions.map(p => agencyFrame(p).stage), [0, 1, 2]);
  const values = [0, .15, .3, .5, .66, .9, 1];
  assert.deepEqual([...values].reverse().map(agencyFrame), values.map(agencyFrame).reverse());
  assert.equal(agencyFrame(NaN).progress, 0);
  assert.equal(agencyFrame(2).progress, 1);
  assert.equal(agencyFrame(.29).typed, meetingRule);
});
test('meeting success depends on calendar receipt before reply and briefing', () => {
  assert.deepEqual(meetingSteps.slice(3).map(n => n.id), ['event', 'reply', 'brief']);
  assert.deepEqual(meetingOutcome('clear').receipts, ['Calendar event created', 'Email reply confirmed', 'Telegram brief ready']);
  for (const route of ['conflict', 'disconnected']) {
    const outcome = meetingOutcome(route);
    assert.notEqual(outcome.state, 'completed');
    assert.deepEqual(outcome.receipts, []);
  }
  assert.equal(meetingOutcome('clear', .5).state, 'working');
  assert.deepEqual(meetingOutcome('clear', .5).receipts, []);
});
