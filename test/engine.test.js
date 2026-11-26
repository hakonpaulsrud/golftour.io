import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentHcp, eventStandings, orderOfMerit, finalResults, hcpPending } from '../js/engine.js';

const players = Array.from({ length: 10 }, (_, i) => ({ id: `p${i + 1}`, name: `Spelare ${i + 1}`, startHcp: 20 + i }));
const events = [
  ...Array.from({ length: 12 }, (_, i) => ({ id: String(i + 1).padStart(2, '0'), multiplier: 1 })),
  { id: 'final', multiplier: 0 },
];
const row = (pos, player, points, extra = {}) => ({ pos, player, gross: 80 + pos, shcp: 10, net: 70 + pos, points, ...extra });
const closed = (results, hcp) => ({ status: 'closed', results, ...(hcp ? { hcp } : {}) });

test('event standings show posted rows as-is, sorted by position, then players not listed', () => {
  const result = closed([row(2, 'p2', 72.5), row(1, 'p1', 100), row(2, 'p3', 72.5)], { p1: 18.3 });
  const rows = eventStandings(result, players);
  assert.deepEqual(rows.slice(0, 3).map((r) => [r.playerId, r.position, r.tied, r.points]), [
    ['p1', 1, false, 100],
    ['p2', 2, true, 72.5],
    ['p3', 2, true, 72.5],
  ]);
  assert.equal(rows[0].hcp, 18.3);
  assert.equal(rows[0].shcp, 10); // never recalculated
  assert.equal(rows.length, 10);
  assert.deepEqual(rows.slice(3).map((r) => [r.played, r.points]), Array(7).fill([false, null]));
});

test('Tour HCP is the latest posted value, else the start HCP', () => {
  const results = {
    '01': closed([row(1, 'p1', 100)], { p1: 19.1, p2: 21.5 }),
    '02': closed([row(1, 'p1', 100)], { p1: 18.4 }),
    '03': { status: 'upcoming', results: [] },
  };
  const hcp = currentHcp(players, events, results);
  assert.equal(hcp.p1, 18.4);
  assert.equal(hcp.p2, 21.5);
  assert.equal(hcp.p3, 22);
});

test('an event that is not closed contributes nothing', () => {
  const results = { '01': { status: 'open', results: [row(1, 'p1', 100)], hcp: { p1: 1 } } };
  assert.equal(currentHcp(players, events, results).p1, 20);
  assert.equal(orderOfMerit(players, events, results).rows.find((r) => r.playerId === 'p1').points, 0);
});

test('Order of Merit sums posted points; ties broken by most wins, then 2nds …', () => {
  const results = {
    '01': closed([row(1, 'p1', 100), row(2, 'p2', 80), row(3, 'p3', 65)]),
    '02': closed([row(1, 'p2', 100), row(2, 'p1', 80), row(4, 'p3', 115)]), // posted points are trusted
  };
  const { rows, eventsClosed } = orderOfMerit(players, events, results);
  assert.equal(eventsClosed, 2);
  assert.deepEqual(rows.slice(0, 3).map((r) => [r.playerId, r.points, r.position, r.tied]), [
    ['p1', 180, 1, true],
    ['p2', 180, 1, true],
    ['p3', 180, 3, false], // same points, no wins
  ]);
  assert.equal(rows[0].eventsPlayed, 2);
});

test('hcpPending while an earlier event is unpublished', () => {
  const results = { '01': closed([]), '02': { status: 'upcoming' } };
  assert.equal(hcpPending(events, results, '02'), false);
  assert.equal(hcpPending(events, results, '03'), true);
});

test('final: top 6 of OoM with head start, skipping declined; posted final results shown', () => {
  const results = {
    '01': closed(players.map((p, i) => row(i + 1, p.id, 100 - i * 10))),
    final: { status: 'open', declined: ['p2'], results: [{ pos: 1, player: 'p7', gross: 80, shcp: 20, net: 60, total: 60 }] },
  };
  const { rows, provisional } = finalResults(players, events, results);
  assert.equal(provisional, true);
  assert.deepEqual(rows.map((r) => r.playerId), ['p7', 'p1', 'p3', 'p4', 'p5', 'p6']);
  assert.deepEqual(rows.map((r) => r.headStart), [0, 3, 2, 2, 1, 1]);
  assert.equal(rows[0].total, 60);
  assert.equal(rows[1].position, null);
});
