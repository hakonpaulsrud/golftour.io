// Regler – Swedish summary of the tour rulebook (Regelbok). The calendar is generated from events.json.
import { POINTS, FINAL_HEAD_START, playingHcp, performanceHcp, updateHcp } from './engine.js';
import { dateRange } from './time.js';
import { esc, fmtPoints, fmtCr } from './views.js';

const SETTINGS = [
  ['Spelform', 'Stroke Play'],
  ['Antal hål', '18'],
  ['Tee', 'Näst längsta tee (Grand Final: tredje längsta)'],
  ['Vind', 'Calm'],
  ['Greenhastighet', 'Medium'],
  ['Flaggplacering', 'Medium'],
  ['Greenfirmness', 'Normal'],
  ['Fairwayfirmness', 'Normal'],
  ['Lie Penalties', 'På'],
  ['Auto Putt', 'Fixed'],
  ['Sikthjälp', 'Tillåten'],
  ['Banöversikt och avstånd', 'Tillåtet'],
  ['Slagdata', 'Tillåtet'],
  ['Automatisk slagkorrigering', 'Inte tillåten'],
];

const dec1 = new Intl.NumberFormat('sv-SE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmt1 = (n) => dec1.format(n).replace('-', '−');

const table = (head, rows, cls = '') =>
  `<div class="table-wrap"><table class="rules-table ${cls}"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`)
    .join('')}</tbody></table></div>`;

const section = (id, title, body) => `<section class="rules-section" id="regel-${id}"><h3>${title}</h3>${body}</section>`;

// Average points when n players miss an event (they share the last n places)
const missedShare = (n) => POINTS.slice(-n).reduce((a, b) => a + b, 0) / n;

export function renderRegler(data) {
  const calendar = table(
    ['#', 'Tävling / bana', 'Datum', 'Tee / Par / CR / Slope'],
    data.events.map((e) => [
      e.id === 'final' ? 'F' : Number(e.id),
      `<strong>${esc(e.name)}</strong>${e.multiplier > 1 ? ` <span class="badge badge-gold">${fmtPoints(e.multiplier)}×</span>` : ''}<br><small>${esc(e.course)}</small>`,
      e.id === 'final' ? `${dateRange(e.start, e.end)}<br><small>en gemensam dag</small>` : dateRange(e.start, e.end),
      `${esc(e.tee)}<br><small>${e.par} / ${fmtCr(e.cr)} / ${e.slope}</small>`,
    ]),
    'calendar',
  );

  // Worked handicap example, computed with the engine so it always matches the site
  const exEvent = data.events.find((e) => e.id === '08') ?? data.events[0];
  const ex = { event: exEvent, hcp: 25, gross: 100 };
  ex.rawShcp = (ex.hcp * exEvent.slope) / 113 + exEvent.cr - exEvent.par;
  ex.shcp = playingHcp(ex.hcp, exEvent);
  ex.perf = performanceHcp(ex.gross, exEvent);
  ex.newHcp = updateHcp(ex.hcp, ex.perf);

  const finalEvent = data.events.find((e) => e.id === 'final');

  const toc = [
    ['format', 'Tävlingsformat'],
    ['kalender', 'Kalender'],
    ['installningar', 'Simulatorinställningar'],
    ['handicap', 'Tourhandicap'],
    ['poang', 'Order of Merit'],
    ['final', 'Grand Final'],
    ['rapportering', 'Resultatrapportering'],
    ['mulligans', 'Mulligans och tekniska fel'],
    ['deadlines', 'Deadlines'],
    ['fairplay', 'Avgifter och fair play'],
  ];

  return `
    <section class="page rules">
      <header class="page-header">
        <h2>Regler</h2>
        <p class="page-sub">Sammanfattning av det officiella tävlingsreglementet. Tävlingsledning: Erik Ejerfeldt.</p>
      </header>
      <nav class="rules-toc" aria-label="Innehåll">${toc.map(([id, t]) => `<a href="#regler/${id}">${t}</a>`).join('')}</nav>

      ${section(
        'format',
        '1. Tävlingsformat',
        `<ul>
          <li>12 deltävlingar och en avslutande Grand Final, spelade i TrackMan-simulator.</li>
          <li>Varje deltävling spelas över 18 hål som <strong>individuellt slagspel med handicap (netto)</strong>.</li>
          <li>Varje spelare får spela <strong>en officiell runda</strong> per deltävling.</li>
          <li>Varje deltävling har en spelperiod på tio dagar. Rundan kan spelas när och var som helst, så länge tävlingsinställningarna följs.</li>
          <li>Samtliga 12 deltävlingar räknas i Order of Merit. Inga resultat stryks.</li>
          <li>De sex bästa i Order of Merit kvalificerar sig till Grand Final.</li>
        </ul>`,
      )}

      ${section(
        'kalender',
        '2. Kalender',
        `${calendar}
        <p>Tävlingsuppehåll 21 december–1 januari och 13–19 mars. Samtliga deltävlingar stänger <strong>23:59 svensk tid</strong> på sista tävlingsdagen. Exakt datum för Grand Final meddelas senare.</p>`,
      )}

      ${section(
        'installningar',
        '3. Simulatorinställningar',
        `<p>Gäller hela säsongen, inklusive finalen. Varje spelare ansvarar för att rätt inställningar används före rundan.</p>
        ${table(['Inställning', 'Värde'], SETTINGS)}
        <p><strong>Auto Putt Fixed</strong> – samma för alla oavsett handicap: inom 3,05 m 1 putt, 3,05–19,81 m 2 puttar, över 19,81 m 3 puttar. TrackMans faktiska Fixed-funktion styr registreringen.</p>`,
      )}

      ${section(
        'handicap',
        '4. Tourhandicap',
        `<p>Touren använder ett eget handicapsystem, separat från Golf-ID och TrackMan-handicap. Alla börjar på sitt Golf-ID-handicap. Varje bana har en riktig Course Rating (CR) och Slope för den tee som spelas – se kalendern.</p>
        <h4>Spelhandicap och nettoresultat</h4>
        <p class="formula">Spelhandicap = Tourhandicap × Slope / 113 + CR − Par<br>Nettoresultat = Bruttoslag − spelhandicap</p>
        <p>Spelhandicap avrundas till närmaste heltal, exakt halvtal avrundas uppåt. Det räknas ut automatiskt på hemsidan för varje bana.
        <em>Exempel:</em> tourhandicap ${fmt1(ex.hcp)} på ${esc(ex.event.course)} (${ex.event.par} / ${fmtCr(ex.event.cr)} / ${ex.event.slope}) → ${fmt1(ex.hcp)} × ${ex.event.slope} / 113 + ${fmtCr(ex.event.cr)} − ${ex.event.par} = ${fmt1(ex.rawShcp)} → spelhandicap ${ex.shcp}. Brutto ${ex.gross} ger netto ${ex.gross - ex.shcp}.</p>
        <h4>Uppdatering efter varje deltävling</h4>
        <p class="formula">Prestationshandicap = (Bruttoslag − CR) × 113 / Slope<br>Nytt HCP = Gammalt HCP + 25 % × (prestations-HCP − gammalt HCP)</p>
        <p>Förändringen begränsas till högst <strong>−3,0</strong> och <strong>+1,0</strong> per deltävling.
        <em>Exempel:</em> samma runda ger prestationshandicap (${ex.gross} − ${fmtCr(ex.event.cr)}) × 113 / ${ex.event.slope} = ${fmt1(ex.perf)} → skillnad ${fmt1(ex.perf - ex.hcp)} → 25 % = ${fmt1(ex.newHcp - ex.hcp)} → nytt handicap ${fmt1(ex.newHcp)}.</p>
        <p>Nettoresultatet räknas alltid med handicapet <em>före</em> rundan, och handicapet uppdateras först efteråt. Missar du en deltävling behåller du ditt handicap. Tidigare resultat räknas aldrig om. Handicap lagras med full precision men visas med en decimal.</p>`,
      )}

      ${section(
        'poang',
        '5. Order of Merit',
        `${table(
          ['Placering', 'Poäng'],
          POINTS.map((p, i) => [i + 1, p]),
          'points',
        )}
        <ul>
          <li>Poängen baseras på ${POINTS.length} deltagarplatser – en per bekräftad spelare.</li>
          <li><strong>Multiplikatorer:</strong> Christmas Classic 1,5×, Winter Major 1,5×, Tour Championship 2×.</li>
          <li><strong>Delade placeringar:</strong> samma nettoresultat delar lika på poängen för placeringarna. Två delade tvåor får (${POINTS[1]} + ${POINTS[2]}) / 2 = ${fmtPoints((POINTS[1] + POINTS[2]) / 2)} poäng var. Multiplikatorn appliceras efter delningen.</li>
          <li><strong>Missad deltävling:</strong> du får poäng från de sista placeringarna, delade lika om flera missar (${[1, 2, 3, 4, 5].map((n) => `${n} → ${fmtPoints(missedShare(n))}`).join(', ')} poäng var). Den som spelar placeras alltid före den som inte spelar. Multiplikatorn gäller även dessa poäng.</li>
          <li><strong>Slutlig ranking:</strong> alla poäng summeras. Vid lika poäng avgör flest segrar, därefter flest andraplatser, tredjeplatser och så vidare.</li>
        </ul>`,
      )}

      ${section(
        'final',
        '6. Grand Final',
        `<p>De sex främsta i Order of Merit spelar final på <strong>${esc(finalEvent.course)}</strong> (${esc(finalEvent.tee)} tee – tredje längsta, par ${finalEvent.par}, CR ${fmtCr(finalEvent.cr)}, Slope ${finalEvent.slope}), 18 hål netto slagspel med samma inställningar och handicapmodell. Alla spelar samma dag. Kan en kvalificerad spelare inte delta går platsen till nästa i rankingen.</p>
        ${table(
          ['Placering i OoM', 'Finalbonus'],
          FINAL_HEAD_START.map((h, i) => [i + 1, h ? `−${h} slag` : '0 slag']),
        )}
        <p class="formula">Finalresultat = Bruttoslag − spelhandicap − finalbonus</p>
        <p>Lägst resultat blir <strong>Winter Tour Champion 2026/27</strong>. Vid lika resultat spelas särspel om möjligt, annars avgör tävlingsledningen. Finalen ger inga Order of Merit-poäng.</p>`,
      )}

      ${section(
        'rapportering',
        '7. Resultatrapportering',
        `<p>Rapportera dina bruttoslag till tävlingsledningen. Tävlingsledningen kan begära bild på TrackMan-scorekortet.</p>
        <p><strong>Hemliga resultat:</strong> resultat från en pågående deltävling publiceras inte förrän tävlingen har stängt och resultaten godkänts. Det som visas under tävlingen är vilka som har spelat. Under Grand Final visas resultaten live.</p>`,
      )}

      ${section(
        'mulligans',
        '8. Mulligans och tekniska fel',
        `<ul>
          <li>Mulligan får endast användas vid <strong>uppenbara tekniska fel</strong> – aldrig för vanliga dåliga slag.</li>
          <li>Felet ska uppmärksammas direkt, före nästa slag, och bevittnas och godkännas av en annan närvarande spelare.</li>
          <li>Spelar du ensam ska felet dokumenteras och godkännas av tävlingsledningen innan mulligan används.</li>
          <li>Händelsen ska rapporteras till tävlingsledningen, som kan godkänna omstart vid allvarliga tekniska problem.</li>
        </ul>`,
      )}

      ${section(
        'deadlines',
        '9. Deadlines och sena rundor',
        `<p>Varje deltävling stänger 23:59 svensk tid sista tävlingsdagen. Sena rundor tillåts endast vid särskilda skäl och efter godkännande från tävlingsledningen. Ingen har automatisk rätt till förlängd speltid.</p>`,
      )}

      ${section(
        'fairplay',
        '10–11. Avgifter och fair play',
        `<p>Deltagaravgift och prisfördelning meddelas separat. Avgiften ska vara betald före första officiella rundan.</p>
        <p>Spela ärligt. Manipulation av simulatorinställningar, resultat eller slagregistrering är förbjuden. Tävlingsledningen kontrollerar resultat, beslutar om diskvalifikationer och avgör regeltvister – och dess beslut är slutgiltigt.</p>`,
      )}

      <p class="rules-motto">12 deltävlingar. 6 finalister. 1 mästare.</p>
    </section>`;
}
