# # golftour.io

Leaderboard site for the tour, hosted on GitHub Pages. Static HTML/CSS/JS, no build step.

## Updating results after an event

The tour manager does all calculations (playing HCP, net, placings, points and new Tour HCP) and sends official results. The site shows them exactly as sent and does not recalculate anything. The only thing it works out itself is the Order of Merit, by adding up the posted points.

1. Open `data/results/NN.json` for the event (e.g. `02.json` for Scottish Open).
2. During the event, optionally add player ids to `played` as they finish. **Never add results while the event is open** – the repo is public.
3. When the official results arrive, copy them in, set `"status": "closed"` and push.

```json
{
  "status": "closed",
  "played": ["andreas-s", "hakon"],
  "results": [
    { "pos": 1, "player": "andreas-s", "gross": 95, "shcp": 35, "net": 60, "points": 100 },
    { "pos": 2, "player": "hakon",     "gross": 91, "shcp": 24, "net": 67, "points": 80 }
  ],
  "hcp": { "andreas-s": 25.4, "hakon": 17.4 }
}
```

- `results` – one row per player as posted. Players with the same `pos` are shown as tied (T2). `gross` and `shcp` are optional: leave them out if the tour manager only sends net, and they show as "–".
- `points` – as posted, including any shared points or multiplier. Players not listed show as "Ej spelat" with no points unless the tour manager lists them.
- `hcp` – new Tour HCP after the event, if sent. The latest posted value is shown on the leaderboard and on later events; players without one keep their previous value.
- The Grand Final (`final.json`) uses the same `results` list, with `total` (net minus head start) in place of `points`.

To correct a result, edit the file and push again.

## Admin: players and courses

- **Players and starting handicap** – `data/players.json`. `startHcp` is shown until the tour manager posts a new Tour HCP.
- **Courses** – `data/events.json`. `tee`, `par`, `cr` and `slope` are shown on the event page and the calendar only.

## Development

```sh
npm test                 # runs the tests (node --test, no dependencies)
python3 -m http.server   # preview locally at http://localhost:8000
```
