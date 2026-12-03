import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { orderOfMerit, finalResults } from '../js/engine.js';

const load = (path) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url)));

const players = load('players.json');
const events = load('events.json');
const results = Object.fromEntries(events.map((e) => [e.id, load(`results/${e.id}.json`)]));
const playerIds = new Set(players.map((p) => p.id));

test('9 players with unique ids and numeric starting HCP', () => {
  assert.equal(players.length, 9);
  assert.equal(playerIds.size, 9);
  for (const p of players) assert.equal(typeof p.startHcp, 'number', p.id);
});

test('calendar matches the rulebook: 12 events + final, multipliers 1.5/1.5/2', () => {
  assert.deepEqual(
    events.map((e) => e.id),
    ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', 'final'],
  );
  const multipliers = Object.fromEntries(events.map((e) => [e.id, e.multiplier]));
  assert.equal(multipliers['05'], 1.5);
  assert.equal(multipliers['08'], 1.5);
  assert.equal(multipliers['12'], 2);
  for (const e of events) {
    assert.equal(typeof e.tee, 'string', e.id);
    assert.ok([70, 71, 72, 73].includes(e.par), `${e.id}: par`);
    assert.ok(e.cr > 60 && e.cr < 80, `${e.id}: CR`);
    assert.ok(Number.isInteger(e.slope) && e.slope >= 55 && e.slope <= 155, `${e.id}: slope`);
    assert.ok(e.start <= e.end, e.id);
  }
});

test('results files are valid', () => {
  for (const [id, r] of Object.entries(results)) {
    assert.ok(['upcoming', 'open', 'closed'].includes(r.status), `${id}: status`);
    assert.ok(Array.isArray(r.results), `${id}: results must be a list`);
    for (const row of r.results) {
      assert.ok(playerIds.has(row.player), `${id}: unknown player "${row.player}" in results`);
      assert.ok(Number.isInteger(row.pos) && row.pos >= 1, `${id}: bad pos for ${row.player}`);
      // gross and shcp are optional: the tour manager doesn't always post them
      if ('gross' in row) assert.ok(Number.isInteger(row.gross) && row.gross > 40 && row.gross < 200, `${id}: bad gross for ${row.player}`);
      if ('shcp' in row) assert.ok(Number.isInteger(row.shcp), `${id}: bad shcp for ${row.player}`);
      assert.ok(Number.isInteger(row.net), `${id}: bad net for ${row.player}`);
    }
    assert.equal(new Set(r.results.map((x) => x.player)).size, r.results.length, `${id}: duplicate player`);
    for (const [pid, h] of Object.entries(r.hcp ?? {})) {
      assert.ok(playerIds.has(pid), `${id}: unknown player "${pid}" in hcp`);
      assert.equal(typeof h, 'number', `${id}: bad hcp for ${pid}`);
    }
    for (const pid of r.played ?? []) assert.ok(playerIds.has(pid), `${id}: unknown player "${pid}" in played`);
    for (const pid of r.declined ?? []) assert.ok(playerIds.has(pid), `${id}: unknown player "${pid}" in declined`);
  }
});

test('secrecy: open and upcoming events contain no scores', () => {
  for (const [id, r] of Object.entries(results)) {
    if (id === 'final') continue; // the final may be shown live (§7)
    if (r.status !== 'closed') {
      assert.deepEqual(r.results ?? [], [], `${id} is ${r.status} but has results`);
      assert.equal(r.hcp, undefined, `${id} is ${r.status} but has hcp`);
    }
  }
});

test('engine runs on the real data', () => {
  const oom = orderOfMerit(players, events, results);
  assert.equal(oom.rows.length, 9);
  assert.equal(finalResults(players, events, results).rows.length, 6);
});
