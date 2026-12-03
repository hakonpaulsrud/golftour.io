import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { currentHcp, orderOfMerit } from '../js/engine.js';
import { stockholmTime, eventPhase, currentEventId, countdown, dateRange } from '../js/time.js';
import { renderTavlingar, renderLeaderboard } from '../js/views.js';
import { renderRegler } from '../js/rules.js';

const load = (path) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url)));

function makeData(results) {
  const players = load('players.json');
  const events = load('events.json');
  const all = Object.fromEntries(events.map((e) => [e.id, results[e.id] ?? { status: 'upcoming', results: [], played: [] }]));
  return {
    players,
    events,
    results: all,
    playersById: Object.fromEntries(players.map((p) => [p.id, p])),
    hcp: currentHcp(players, events, all),
    oom: orderOfMerit(players, events, all),
  };
}

// --- time -------------------------------------------------------------------------

test('deadline is 23:59 Stockholm time, in winter (CET) and summer (CEST)', () => {
  assert.equal(stockholmTime('2026-11-10', '23:59:59').toISOString(), '2026-11-10T22:59:59.000Z');
  assert.equal(stockholmTime('2027-03-29', '23:59:59').toISOString(), '2027-03-29T21:59:59.000Z');
});

test('event phase follows the calendar until the results file says closed', () => {
  const e = { start: '2026-11-01', end: '2026-11-10' };
  assert.equal(eventPhase(e, {}, new Date('2026-10-31T22:59:00Z')), 'upcoming');
  assert.equal(eventPhase(e, {}, new Date('2026-10-31T23:00:00Z')), 'ongoing'); // 00:00 Stockholm
  assert.equal(eventPhase(e, {}, new Date('2026-11-10T22:59:00Z')), 'ongoing');
  assert.equal(eventPhase(e, {}, new Date('2026-11-10T23:00:00Z')), 'awaiting');
  assert.equal(eventPhase(e, { status: 'closed' }, new Date('2026-11-05T12:00:00Z')), 'closed');
});

test('default tab is the ongoing event, else the latest started, else the first', () => {
  const events = load('events.json');
  assert.equal(currentEventId(events, new Date('2026-10-22T12:00:00Z')), '01');
  assert.equal(currentEventId(events, new Date('2026-11-15T12:00:00Z')), '02');
  assert.equal(currentEventId(events, new Date('2026-12-25T12:00:00Z')), '05'); // Christmas break
  assert.equal(currentEventId(events, new Date('2027-03-15T12:00:00Z')), '12');
  assert.equal(currentEventId(events, new Date('2027-03-22T12:00:00Z')), 'final');
});

test('countdown and Swedish date ranges', () => {
  const deadline = new Date('2026-11-10T22:59:59Z');
  assert.equal(countdown(deadline, new Date('2026-11-07T18:00:00Z')), '3 d 4 h');
  assert.equal(countdown(deadline, new Date('2026-11-10T20:00:00Z')), '2 h 59 min');
  assert.equal(dateRange('2026-11-01', '2026-11-10'), '1–10 nov 2026');
  assert.equal(dateRange('2027-02-21', '2027-03-02'), '21 feb–2 mars 2027');
  assert.equal(dateRange('2027-03-27', '2027-03-27'), '27 mars 2027');
});

// --- views -------------------------------------------------------------------------

test('secrecy: an ongoing event never renders scores, even if the file has them', () => {
  const data = makeData({ '01': { status: 'open', played: ['hakon'], results: [{ pos: 1, player: 'hakon', gross: 77, shcp: 23, net: 54, points: 100 }] } });
  const html = renderTavlingar(data, '01', new Date('2026-11-05T12:00:00Z'));
  assert.match(html, /Har spelat/);
  assert.match(html, /1 av 9/);
  assert.doesNotMatch(html, />77</);
  assert.doesNotMatch(html, /Brutto|Netto|Poäng/);
});

test('a closed event renders the posted results exactly, with new HCP when sent', () => {
  const data = makeData({
    '01': {
      status: 'closed',
      results: [
        { pos: 1, player: 'hakon', gross: 89, shcp: 25, net: 64, points: 100 },
        { pos: 2, player: 'erik', gross: 95, shcp: 30, net: 65, points: 80 },
      ],
      hcp: { hakon: 19.7 },
    },
  });
  const html = renderTavlingar(data, '01', new Date('2026-11-12T12:00:00Z'));
  assert.match(html, /<td class="num">89<\/td><td class="num">25<\/td><td class="num net under-par">64<\/td><td class="num pts">100<\/td><td class="num opt">19,7<\/td>/);
  assert.match(html, /Nytt HCP/);
  assert.match(html, /Ej spelat/); // the 8 others
  assert.equal(data.hcp.hakon, 19.7);
});

test('a result posted without gross and SHCP shows dashes, not "undefined"', () => {
  const data = makeData({ '01': { status: 'closed', results: [{ pos: 1, player: 'hakon', net: 61, points: 100 }] } });
  const html = renderTavlingar(data, '01', new Date('2026-11-12T12:00:00Z'));
  assert.match(html, /<td class="num">–<\/td><td class="num">–<\/td><td class="num net under-par">61<\/td><td class="num pts">100<\/td>/);
  assert.doesNotMatch(html, /undefined|null/);
});

test('event page shows tee, CR, slope and each player\'s Tour HCP', () => {
  const html = renderTavlingar(makeData({}), '01', new Date('2026-10-31T12:00:00Z'));
  assert.match(html, /Tee Yellow/);
  assert.match(html, /CR 70,6/);
  assert.match(html, /Slope 130/);
  assert.match(html, /Håkon Paulsrud<\/span>.*?<td class="num">20,5<\/td><\/tr>/);
  assert.doesNotMatch(html, /SHCP/);
  assert.doesNotMatch(html, /Preliminärt/);
  const later = renderTavlingar(makeData({}), '03', new Date('2026-10-31T12:00:00Z'));
  assert.match(later, /Preliminärt/);
});

test('leaderboard marks the top 6, draws the cut line after 6th and shows HCP with one decimal', () => {
  const html = renderLeaderboard(makeData({}), new Date('2026-10-31T12:00:00Z'));
  assert.equal((html.match(/<tr class="[^"]*\bcut\b/g) ?? []).length, 1);
  assert.equal((html.match(/class="[^"]*\bqualified\b/g) ?? []).length, 6);
  assert.match(html, /20,5/); // Håkon's starting HCP, Swedish format
});

test('final tab and rules render', () => {
  const data = makeData({});
  assert.match(renderTavlingar(data, 'final', new Date('2026-11-01T12:00:00Z')), /Preliminärt/);
  const rules = renderRegler(data);
  assert.match(rules, /Lofoten Links/);
  assert.match(rules, /Winter Tour Champion/);
});
