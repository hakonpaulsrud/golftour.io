// Results model for the Winter Simulator Tour 2026/27.
// The tour manager calculates everything (playing HCP, net, placings, points, new Tour HCP)
// and sends official results. The site only displays them: the one thing done here is
// adding up posted points for the Order of Merit.
// Pure functions only (no DOM) so they run in both the browser and Node.

// §5.1 – points table (shown on the rules page)
export const POINTS = [100, 80, 65, 50, 40, 30, 20, 15, 10, 5];

// §6.2 – head start by finalist position
export const FINAL_HEAD_START = [3, 2, 2, 1, 1, 0];

const FINAL_ID = 'final';

const isClosed = (results, eventId) => results[eventId]?.status === 'closed';

export const regularEvents = (events) => events.filter((e) => e.id !== FINAL_ID);

// True while an earlier event is unpublished, so the Tour HCP going into this event may still change.
export function hcpPending(events, results, eventId) {
  const regular = regularEvents(events);
  const index = regular.findIndex((e) => e.id === eventId);
  return regular.slice(0, index === -1 ? regular.length : index).some((e) => !isClosed(results, e.id));
}

// Latest posted Tour HCP per player: start HCP, overridden by each closed event's "hcp" in calendar order.
export function currentHcp(players, events, results) {
  const hcp = Object.fromEntries(players.map((p) => [p.id, p.startHcp]));
  for (const event of regularEvents(events)) {
    if (!isClosed(results, event.id)) continue;
    for (const [pid, value] of Object.entries(results[event.id].hcp ?? {})) {
      if (pid in hcp) hcp[pid] = value;
    }
  }
  return hcp;
}

// Posted rows for one closed event, sorted by position, followed by players not in the result.
// Row: { playerId, played, position, tied, gross, shcp, net, points, hcp }
export function eventStandings(result, players) {
  const posted = result?.results ?? [];
  const listed = new Set(posted.map((r) => r.player));
  const rows = [...posted]
    .sort((a, b) => a.pos - b.pos)
    .map((r) => ({
      playerId: r.player,
      played: true,
      position: r.pos,
      tied: posted.some((o) => o !== r && o.pos === r.pos),
      gross: r.gross ?? null,
      shcp: r.shcp ?? null,
      net: r.net,
      points: r.points ?? 0,
      hcp: result.hcp?.[r.player] ?? null,
    }));
  const missed = players
    .filter((p) => !listed.has(p.id))
    .map((p) => ({
      playerId: p.id,
      played: false,
      position: null,
      tied: false,
      gross: null,
      shcp: null,
      net: null,
      points: null,
      hcp: result?.hcp?.[p.id] ?? null,
    }));
  return [...rows, ...missed];
}

// §5.5 – total of posted points; ties broken by most wins, then most 2nds, 3rds, …
// Rows sorted by rank: { playerId, points, eventsPlayed, placings, hcp, position, tied }
export function orderOfMerit(players, events, results) {
  const hcp = currentHcp(players, events, results);
  const rows = Object.fromEntries(
    players.map((p) => [p.id, { playerId: p.id, points: 0, eventsPlayed: 0, placings: new Array(POINTS.length).fill(0) }]),
  );

  const closedEvents = regularEvents(events).filter((e) => isClosed(results, e.id));
  for (const event of closedEvents) {
    for (const r of results[event.id].results ?? []) {
      const row = rows[r.player];
      if (!row) continue;
      row.points += r.points ?? 0;
      row.eventsPlayed++;
      if (r.pos >= 1 && r.pos <= POINTS.length) row.placings[r.pos - 1]++;
    }
  }

  const compare = (a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    for (let i = 0; i < POINTS.length; i++) {
      if (b.placings[i] !== a.placings[i]) return b.placings[i] - a.placings[i];
    }
    return 0;
  };

  const sorted = Object.values(rows)
    .map((r) => ({ ...r, points: Math.round(r.points * 1e9) / 1e9, hcp: hcp[r.playerId] }))
    .sort(compare);

  sorted.forEach((row, i) => {
    const prev = sorted[i - 1];
    const next = sorted[i + 1];
    row.position = prev && compare(prev, row) === 0 ? prev.position : i + 1;
    row.tied = Boolean((prev && compare(prev, row) === 0) || (next && compare(next, row) === 0));
  });

  return { rows: sorted, eventsClosed: closedEvents.length };
}

// §6 – the six finalists (top of the OoM, skipping anyone in final.declined) and their posted final results.
// Row: { playerId, oomPosition, headStart, hcp, gross, shcp, net, total, position, tied }
export function finalResults(players, events, results) {
  const final = results[FINAL_ID] ?? {};
  const declined = new Set(final.declined ?? []);
  const posted = Object.fromEntries((final.results ?? []).map((r) => [r.player, r]));
  const oom = orderOfMerit(players, events, results);

  const finalists = oom.rows
    .filter((r) => !declined.has(r.playerId))
    .slice(0, FINAL_HEAD_START.length)
    .map((r, i) => {
      const p = posted[r.playerId];
      return {
        playerId: r.playerId,
        oomPosition: r.position,
        headStart: FINAL_HEAD_START[i],
        hcp: r.hcp,
        gross: p?.gross ?? null,
        shcp: p?.shcp ?? null,
        net: p?.net ?? null,
        total: p?.total ?? null,
        position: p?.pos ?? null,
      };
    });

  const ranked = finalists.filter((f) => f.position !== null).sort((a, b) => a.position - b.position);
  for (const row of ranked) row.tied = ranked.some((o) => o !== row && o.position === row.position);
  const waiting = finalists.filter((f) => f.position === null).map((f) => ({ ...f, tied: false }));

  return { rows: [...ranked, ...waiting], provisional: oom.eventsClosed < regularEvents(events).length };
}
