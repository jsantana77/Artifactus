/* The players' Ship panel (play.js shows it from the Ship button): their ship, the fight at sea, the station they've taken and
   what they can do there, and the voyage. Everything they do goes to POST /api/sea (sea.js), which rolls it. */
import { esc } from "./common.js";
import { BANDS, reaches, STATIONS, stationName, mishapInfo, WEATHER, NAV_TEXT } from "./sea.js";

/* Should the Ship button show? When the DM has a ship for the party, or a fight or a voyage is going. */
export const seaShows = (sea) => !!sea && (sea.ships?.some((s) => s.side === "party") || sea.fight?.on || sea.voyage?.on);

const sign = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);
const CHOICES = [["close", "Close in"], ["open", "Pull away"], ["wind", "Take the wind"], ["ram", "Ram"]];

/* The panel. ui: { msg, target, names: pid → name }; login: HTML for "log in first". */
export function shipHTML(sea, me, ui, login) {
  if (!sea) return '<p class="empty">No ships yet.</p>';
  const F = sea.fight, V = sea.voyage, ships = sea.ships || [];
  const party = ships.filter((s) => s.side === "party"), foes = ships.filter((s) => s.side === "foe");
  const mine = me ? sea.stations?.[me] : null, myShip = mine ? ships.find((s) => s.id === mine.ship) : null;
  const fightShip = ships.find((s) => s.id === F.party);
  const name = (pid) => (pid === me ? "You" : ui.names[pid] || "Someone");
  const who = (ship, st) => Object.entries(sea.stations || {}).filter(([, v]) => v.ship === ship.id && v.st === st).map(([pid]) => pid);
  const hull = (s) => `<div class="hull"><span style="width:${(100 * Math.max(0, s.hp) / (s.maxHp || 1)).toFixed(1)}%" class="${s.hp / s.maxHp <= 0.25 ? "low" : s.hp / s.maxHp <= 0.5 ? "mid" : ""}"></span></div>`;
  const tags = (s) => `${s.gauge ? ' <span class="tag">Has the wind</span>' : ""}${s.trim ? ' <span class="tag">Sails trimmed</span>' : ""}`;
  const mishaps = (s, fix) => (s.mishaps?.length ? `<ul class="mishaps">${s.mishaps.map((m) => {
    const info = mishapInfo(m.kind);
    return `<li><b>${esc(info.name)}</b>${m.kind === "breach" && m.left != null ? ` · sinks in ${m.left} round${m.left === 1 ? "" : "s"}` : ""}${fix ? ` <button type="button" class="btn small" data-sea="repair" data-mishap="${m.id}">${m.kind === "fire" ? "Put it out" : `Repair (DC ${info.dc})`}</button>` : ""}<small>${esc(info.text)}</small></li>`;
  }).join("")}</ul>` : "");
  let out = `<div class="sea">`;
  if (ui.msg) out += `<p class="msg" role="status">${esc(ui.msg)}</p>`;

  /* the fight */
  if (F.on && fightShip) {
    out += `<h3>Fight at sea · round ${F.round}</h3>`;
    for (const f of foes) {
      const pk = F.pick?.[f.id];
      let contest = "";
      if (pk) {
        if (pk.winner === "tie") contest = `Helm: ${pk.party} to ${pk.foe}, a tie. Nobody moves.`;
        else if (pk.done) contest = `Helm: ${pk.party} to ${pk.foe}. ${pk.winner === "party" ? "Your ship" : esc(f.name)} chose to ${esc((CHOICES.find((c) => c[0] === pk.done)?.[1] || pk.done).toLowerCase())}.`;
        else if (pk.winner === "foe") contest = `Helm: ${pk.party} to ${pk.foe}. ${esc(f.name)} wins: the DM chooses how it moves.`;
        else {
          const canPick = mine?.st === "helm" && mine.ship === fightShip.id;
          contest = `Helm: ${pk.party} to ${pk.foe}. <b>Your ship wins.</b> ${canPick ? "Choose:" : "Whoever has the helm chooses how to move."}`;
          if (canPick) contest += `<div class="row">${CHOICES.filter(([k]) => k !== "ram" || (fightShip.ram && f.band === "close")).map(([k, l]) => `<button type="button" class="btn small" data-sea="choose" data-foe="${f.id}" data-move="${k}">${l}</button>`).join("")}</div>`;
        }
      } else contest = f.roll ? `Their helm check: ${f.roll.total}. Waiting for yours.` : "Waiting for the helm checks.";
      out += `<article class="foerow"><header><b>${esc(f.name)}</b> <span class="cond">${esc(f.condition || "")}</span>${tags(f)}${f.mishaps?.length ? ' <span class="tag warn">On fire</span>' : ""}</header>
        <ol class="bands" aria-label="${esc(f.name)} is at ${esc(BANDS.find((b) => b.id === f.band)?.label || "")} range">${BANDS.map((b) => `<li class="${b.id === f.band ? "here" : ""}">${b.label}</li>`).join("")}</ol>
        <p class="hint">${esc(BANDS.find((b) => b.id === f.band)?.note || "")}</p><p>${contest}</p></article>`;
    }
  }

  /* the party's ships */
  for (const s of party) {
    out += `<article class="shipcard is-party"><header><b>${esc(s.name)}</b> <span class="cond">hull ${s.hp}/${s.maxHp} · AC ${s.ac}${s.threshold ? ` · threshold ${s.threshold}` : ""}</span>${tags(s)}</header>
      ${hull(s)}${F.on && s.id === F.party ? `<p>Helm check: ${s.roll ? `<b>${s.roll.total}</b> by ${esc(s.roll.by)} <small>${esc(s.roll.detail)}</small>` : "not yet"}</p>` : ""}
      ${mishaps(s, mine?.st === "repair" && mine.ship === s.id)}</article>`;
  }

  /* your station */
  if (!me) out += login("take a station on the ship");
  else if (mine && myShip) {
    const st = mine.st, info = STATIONS.find((x) => x.id === st);
    let acts = "";
    if (st === "helm") {
      acts = `<label class="check small"><input type="checkbox" data-seaprof ${mine.prof ? "checked" : ""}> I'm proficient with water vehicles</label>`;
      if (F.on && myShip.id === F.party && !myShip.roll) acts += `<button type="button" class="btn primary" data-sea="helm">Make the helm check</button>`;
    } else if (st.startsWith("w:")) {
      const w = myShip.weapons.find((x) => x.id === st.slice(2));
      if (w) {
        const targets = foes.filter((f) => reaches(w, f.band));
        const why = w.broken ? "It's destroyed." : !w.loaded ? "It needs reloading." : F.on && w.fired === F.round ? "It has fired this round." : !F.on ? "No fight right now." : !targets.length ? `Nothing in reach: it fires at ${w.reach === "long" ? "Long and Close" : "Close and Boarding"} range.` : "";
        acts = `<p><b>${esc(w.name)}</b> ${sign(w.bonus)} to hit (or your proficiency + Dexterity, if better), ${esc(w.dmg)} ${esc(w.type)}${w.reload ? "; needs reloading after each shot" : ""}.</p>`
          + (why ? `<p class="hint">${why}</p>` : `<div class="row"><select data-seatarget aria-label="Target">${targets.map((f) => `<option value="${f.id}" ${ui.target === f.id ? "selected" : ""}>${esc(f.name)}</option>`).join("")}</select><button type="button" class="btn primary" data-sea="fire">Fire</button></div>`)
          + (!w.loaded && !w.broken && !(F.on && w.fired === F.round) ? `<button type="button" class="btn" data-sea="reload">Reload</button>` : "");
      }
    } else if (st === "sails") {
      acts = myShip.trim ? '<p class="hint">The sails are trimmed: +2 on the next helm check.</p>' : '<button type="button" class="btn primary" data-sea="trim">Trim the sails (Athletics, DC 12)</button>';
    } else if (st === "repair") {
      acts = myShip.mishaps?.length ? '<p class="hint">Choose what to fix above (one a round).</p>' : '<p class="hint">Nothing to fix right now.</p>';
    } else if (st === "nav") {
      acts = V.on && V.leg && !V.leg.nav ? '<button type="button" class="btn primary" data-sea="navigate">Navigate this leg (Survival)</button>' : `<p class="hint">${V.on ? "This leg's navigation is done." : "Navigation happens on a voyage."}</p>`;
    }
    out += `<div class="mystation"><p>You're at <b>${esc(stationName(st, myShip))}</b> on ${esc(myShip.name)}. <small>${esc(info?.text || "Fires the ship's weapon at enemy ships.")}</small></p>
      ${acts}<button type="button" class="btn small ghost" data-sea="leave">Leave this station</button></div>`;
  }

  /* stations to take */
  if (me) for (const s of party) {
    const rows = [...STATIONS.map((x) => ({ id: x.id, name: x.name, one: x.one, text: x.text })), ...s.weapons.map((w) => ({ id: `w:${w.id}`, name: w.name, one: true, text: `${sign(w.bonus)}, ${w.dmg}${w.broken ? " (destroyed)" : ""}` }))];
    out += `<h3>Stations on ${esc(s.name)}</h3><ul class="stlist">${rows.map((r) => {
      const here = who(s, r.id), mineHere = mine?.ship === s.id && mine.st === r.id, full = r.one && here.length && !mineHere;
      return `<li class="${mineHere ? "mine" : ""}"><span class="grow"><b>${esc(r.name)}</b> <small>${esc(here.map(name).join(", ") || r.text)}</small></span>
        ${mineHere ? "<small>You</small>" : full ? "<small>Taken</small>" : `<button type="button" class="btn small" data-sea="take" data-ship="${s.id}" data-st="${esc(r.id)}">Take</button>`}</li>`;
    }).join("")}</ul>`;
  }

  /* the voyage */
  if (V.on || V.history?.length) {
    const L = V.leg, w = L ? WEATHER.find((x) => x.id === L.weather) : null;
    out += `<h3>${V.on ? "Voyage" : "Last voyage"}: ${esc(V.name || "")}</h3>
      <div class="progress"><span style="width:${(100 * V.done / (V.legs || 1)).toFixed(1)}%"></span></div>
      <p>${V.done} of ${V.legs} legs · ${V.supplies} day${V.supplies === 1 ? "" : "s"} of supplies</p>
      ${L ? `<p><b>Leg ${L.n}: ${esc(w?.name || "")}.</b> ${esc(w?.text || "")} Navigation DC ${L.dc}.</p>
        <p>${L.nav ? `Navigation: ${L.nav.total} by ${esc(L.nav.by)}. ${esc(NAV_TEXT[L.nav.result])}` : "Navigation: not yet."}</p>
        ${L.event ? `<p class="mystation">${esc(L.event.text)}</p>` : ""}` : ""}`;
  }

  /* what happened */
  if (sea.log?.length) out += `<h3>At sea</h3><ol class="seaplog">${sea.log.slice(-15).map((l) => `<li>${esc(l.text)}</li>`).join("")}</ol>`;
  return out + "</div>";
}

/* What a button in the panel sends. */
export function seaRequest(btn, ui) {
  const a = btn.dataset.sea;
  if (a === "take") return { do: "station", ship: btn.dataset.ship, st: btn.dataset.st };
  if (a === "leave") return { do: "station", st: "" };
  if (a === "choose") return { do: "choose", foe: btn.dataset.foe, move: btn.dataset.move };
  if (a === "fire") return { do: "fire", target: ui.target || btn.parentElement.querySelector("[data-seatarget]")?.value };
  if (a === "repair") return { do: "repair", mishap: btn.dataset.mishap };
  return ["helm", "reload", "trim", "navigate"].includes(a) ? { do: a } : null;
}
