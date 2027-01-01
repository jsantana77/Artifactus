/* The DM's Sea screen (sea.html): the party's and enemy ships, the fight at sea in distance bands, and voyages in legs.
   Everything goes through POST /api/sea (sea.js seaAction), so players acting from their Ship panel and the DM never overwrite
   each other; the page keeps up by asking for the table every two seconds. */
import { call, esc } from "./common.js";
import { BANDS, BAND_IDS, bandLabel, reaches, SHIP_PRESETS, WEAPON_KINDS, MISHAPS, mishapInfo, WEATHER, STATIONS, stationName, condition, cleanSea, DEFAULT_EVENTS } from "./sea.js";

const $ = (s) => document.querySelector(s);
const saved = (() => { try { return JSON.parse(localStorage.getItem("dmTable") || "null"); } catch { return null; } })();
if (!saved?.room) {
  $("#seaBody").innerHTML = '<p class="empty">Open your table on this device first (as the DM), then come back to this page.</p>';
  window.__started = true;
  throw new Error("No table");
}
const { room, pin } = saved;
$("#seaRoom").textContent = `· ${room}`;
if (window.opener) {   // opened from the DM page's "Ships & sea": going back just closes this tab
  const back = document.querySelector(".seahead a.btn");
  back.addEventListener("click", (e) => { e.preventDefault(); window.close(); });
}

let state = null, ver = -1, sea = cleanSea(null), tab = localStorage.getItem("seaTab") || "ships", editing = "", busy = false, lastKey = "";
const ents = () => state?.ents || [];
const nameOf = (pid) => ents().find((e) => e.id === pid)?.name || "Someone";
const ship = (id) => sea.ships.find((s) => s.id === id);
const partyShips = () => sea.ships.filter((s) => s.side === "party");
const foes = () => sea.ships.filter((s) => s.side === "foe" && !s.hidden);
const sign = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

function toast(text, ms = 4000) {
  const t = $("#seaToast");
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, ms);
}
async function act(body, quiet = false) {
  if (busy) return null;
  busy = true;
  try {
    const r = await call(`sea/${room}`, { method: "POST", body, pin });
    sea = cleanSea(r.sea);
    if (r.msg && !quiet) toast(r.msg);
    render(true);
    pull();
    return r;
  } catch (e) {
    toast(e.status === 401 ? "This device isn't signed in as the DM of this table." : e.message || "That didn't work.", 6000);
    return null;
  } finally { busy = false; }
}
async function pull() {
  try {
    const r = await call(`dmstate/${room}?ver=${ver}`, { pin });
    if (r.same) return;
    state = r.state; ver = Number(state.ver) || 0; sea = cleanSea(state.sea);
    render();
  } catch (e) {
    if (e.status === 401) $("#seaBody").innerHTML = '<p class="empty">This device isn\'t signed in as the DM of this table. Open the table as the DM, then come back.</p>';
  }
}

/* ---------- pieces ---------- */
const hullBar = (s) => {
  const f = s.maxHp ? Math.max(0, s.hp / s.maxHp) : 0;
  return `<div class="hull" title="${s.hp} of ${s.maxHp}"><span style="width:${(f * 100).toFixed(1)}%" class="${f <= 0.25 ? "low" : f <= 0.5 ? "mid" : ""}"></span></div>`;
};
const mishapList = (s, fix = true) => (s.mishaps.length ? `<ul class="mishaps">${s.mishaps.map((m) => {
  const info = mishapInfo(m.kind);
  return `<li><b>${esc(info.name)}</b>${m.kind === "breach" ? ` · sinks in ${m.left} round${m.left === 1 ? "" : "s"}${m.fixes ? " (half patched)" : ""}` : ""} <small>${esc(info.text)}</small>
    ${fix ? `<button type="button" class="btn small ghost" data-act="clearMishap" data-ship="${s.id}" data-mishap="${m.id}">Clear</button>` : ""}</li>`;
}).join("")}</ul>` : "");
const crewOf = (s) => Object.entries(sea.stations).filter(([, v]) => v.ship === s.id);
const stationsLine = (s) => {
  const list = crewOf(s);
  return list.length ? `<p class="hint crewline">${list.map(([pid, v]) => `<span class="crewtag">${esc(nameOf(pid))}: ${esc(stationName(v.st, s))}${v.st === "helm" && v.prof ? " (proficient)" : ""} <button type="button" class="linkish" data-act="unstation" data-pid="${esc(pid)}" aria-label="Take ${esc(nameOf(pid))} off their station">×</button></span>`).join(" ")}</p>`
    : s.side === "party" ? '<p class="hint">No one has taken a station yet: players choose them from the Ship button on their screen.</p>' : "";
};

function shipCard(s) {
  if (editing === s.id) return shipForm(s);
  const w = s.weapons.map((x) => `<li class="${x.broken ? "broken" : ""}"><b>${esc(x.name)}</b> ${sign(x.bonus)}, ${esc(x.dmg)} ${esc(x.type)} · ${x.reach === "long" ? "Long and Close" : "Close and Boarding"}${x.reload ? " · reloads" : ""}${x.broken ? " · destroyed" : !x.loaded ? " · needs reloading" : ""}</li>`).join("");
  return `<article class="shipcard is-${s.side}" data-ship="${s.id}">
    <header><h3>${esc(s.name)}</h3><span class="tag is-${s.side}">${s.side === "party" ? "Party" : "Enemy"}</span>${s.hidden ? '<span class="tag">Hidden</span>' : ""}
      <span class="grow"></span><button type="button" class="btn small ghost" data-act="edit">Edit</button></header>
    <div class="shipstats"><span>AC <b>${s.ac}</b></span><span>Hull <b>${s.hp}</b>/${s.maxHp}</span><span>Threshold <b>${s.threshold || "—"}</b></span><span>Helm <b>${sign(s.helm)}</b></span>
      <span>Crew <b>${s.crew}</b></span><span>Morale <b>${s.morale}</b>/10</span>${s.ram ? `<span>Ram <b>${esc(s.ram)}</b></span>` : ""}<span class="cond">${condition(s)}</span></div>
    ${hullBar(s)}
    ${w ? `<ul class="weapons">${w}</ul>` : '<p class="hint">No weapons.</p>'}
    ${mishapList(s)}
    ${s.note ? `<p class="hint">${esc(s.note)}</p>` : ""}
    ${stationsLine(s)}
    <div class="row shipdo">
      <input type="number" min="1" max="5000" data-amount aria-label="Amount" placeholder="Amount">
      <button type="button" class="btn small" data-act="damage">Damage</button>
      <label class="check small"><input type="checkbox" data-through> Ignore threshold</label>
      <button type="button" class="btn small ghost" data-act="heal">Repair hull</button>
      <select data-kind aria-label="Mishap"><option value="">Random mishap</option>${MISHAPS.map((m) => `<option value="${m.kind}">${esc(m.name)}</option>`).join("")}</select>
      <button type="button" class="btn small ghost" data-act="mishap">Add mishap</button>
    </div>
  </article>`;
}

function shipForm(s) {
  const f = (k, label, v, extra = "") => `<label class="field"><span>${label}</span><input type="text" name="${k}" value="${esc(v)}" ${extra}></label>`;
  return `<article class="shipcard editing is-${s.side}" data-ship="${s.id}"><form data-shipform>
    <div class="formgrid">
      ${f("name", "Name", s.name, 'maxlength="40" required')}
      <label class="field"><span>Side</span><select name="side"><option value="party" ${s.side === "party" ? "selected" : ""}>Party</option><option value="foe" ${s.side === "foe" ? "selected" : ""}>Enemy</option></select></label>
      ${f("ac", "Armor class", s.ac, 'type="number" min="0" max="30"')}
      ${f("maxHp", "Hull (most)", s.maxHp, 'type="number" min="1" max="5000"')}
      ${f("hp", "Hull now", s.hp, 'type="number" min="0" max="5000"')}
      ${f("threshold", "Damage threshold", s.threshold, 'type="number" min="0" max="100"')}
      ${f("helm", "Crew's helm bonus", s.helm, 'type="number" min="-5" max="20"')}
      ${f("crew", "Crew", s.crew, 'type="number" min="0" max="1000"')}
      ${f("morale", "Morale (0–10)", s.morale, 'type="number" min="0" max="10"')}
      ${f("ram", "Ram damage (blank: none)", s.ram, 'placeholder="6d10" maxlength="9"')}
    </div>
    <label class="check"><input type="checkbox" name="hidden" ${s.hidden ? "checked" : ""}> Hidden from the players (and out of the fight)</label>
    <label class="field"><span>Notes (only you see these)</span><textarea name="note" rows="2" maxlength="400">${esc(s.note)}</textarea></label>
    <h4>Weapons</h4>
    <div class="wedit">${s.weapons.map((w) => `<div class="wrow" data-w="${w.id}">
      <input type="text" name="wname" value="${esc(w.name)}" maxlength="40" aria-label="Weapon name">
      <input name="wbonus" type="number" min="-5" max="20" value="${w.bonus}" aria-label="To hit">
      <input type="text" name="wdmg" value="${esc(w.dmg)}" maxlength="9" aria-label="Damage dice">
      <input type="text" name="wtype" value="${esc(w.type)}" maxlength="20" aria-label="Damage type">
      <select name="wreach" aria-label="Reach"><option value="close" ${w.reach === "close" ? "selected" : ""}>Close, Boarding</option><option value="long" ${w.reach === "long" ? "selected" : ""}>Long, Close</option></select>
      <label class="check small"><input type="checkbox" name="wreload" ${w.reload ? "checked" : ""}> Reloads</label>
      <label class="check small"><input type="checkbox" name="wbroken" ${w.broken ? "checked" : ""}> Destroyed</label>
      <button type="button" class="btn small ghost" data-act="wdel" aria-label="Remove ${esc(w.name)}">Remove</button></div>`).join("")}</div>
    <div class="row"><select data-wkind aria-label="Weapon to add">${Object.entries(WEAPON_KINDS).map(([k, w]) => `<option value="${k}">${w.name} (${sign(w.bonus)}, ${w.dmg})</option>`).join("")}</select>
      <button type="button" class="btn small" data-act="wadd">Add weapon</button></div>
    <div class="row shipformbtns"><button class="btn primary" type="submit">Save</button><button type="button" class="btn ghost" data-act="cancel">Cancel</button>
      <span class="grow"></span><button type="button" class="btn ghost danger" data-act="remove">Remove ship</button></div>
  </form></article>`;
}

function shipsTab() {
  return `<section class="seaadd"><h2>Add a ship</h2><div class="row">
      <select data-preset aria-label="Kind of ship">${Object.entries(SHIP_PRESETS).map(([k, p]) => `<option value="${k}" ${k === "sailing" ? "selected" : ""}>${p.name} (AC ${p.ac}, hull ${p.hp}${p.threshold ? `, threshold ${p.threshold}` : ""})</option>`).join("")}</select>
      <select data-side aria-label="Whose"><option value="party">The party's</option><option value="foe">An enemy</option></select>
      <input type="text" data-newname maxlength="40" placeholder="Name (optional)" aria-label="Ship name">
      <label class="check small"><input type="checkbox" data-newhidden> Hidden</label>
      <button type="button" class="btn primary" data-act="add">Add</button></div>
      <p class="hint">Numbers are DM Table's own, for a party around level 9: edit any of them. A hit below a ship's damage threshold does nothing; dropping below half its hull, or one hit of twice the threshold, rolls a mishap.</p></section>
    ${sea.ships.length ? sea.ships.map(shipCard).join("") : '<p class="empty">No ships yet.</p>'}`;
}

/* ---------- the fight ---------- */
function bandTrack(f) {
  return `<ol class="bands" aria-label="${esc(f.name)}: ${bandLabel(f.band)} range">${BANDS.map((b) => `<li class="${b.id === f.band ? "here" : ""}" title="${esc(b.note)}">${b.label}</li>`).join("")}</ol>`;
}
const CHOICES = [["close", "Close in"], ["open", "Pull away"], ["wind", "Take the wind"], ["ram", "Ram"]];
function fightTab() {
  const F = sea.fight, p = ship(F.party);
  if (!F.on || !p) {
    const ps = partyShips();
    return `<section class="seafight"><h2>Start a fight at sea</h2>
      ${ps.length && foes().length ? `<div class="row"><label class="field"><span>The party's ship</span><select data-partyship>${ps.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select></label>
        <label class="field"><span>They start at</span><select data-startband>${BANDS.map((b) => `<option value="${b.id}" ${b.id === "long" ? "selected" : ""}>${b.label}</option>`).join("")}</select></label>
        <button type="button" class="btn primary" data-act="fightStart">Start the fight</button></div>
        <p class="hint">Every enemy ship that isn't hidden joins. Hide a ship (Edit) to keep it out until it arrives.</p>`
        : '<p class="empty">Add the party\'s ship and at least one enemy ship on the Ships tab first.</p>'}
      <h3>How it runs</h3>
      <ol class="howto"><li>Each round, the party's helm (a player at the helm, or the crew) and each enemy make a helm check.</li>
      <li>For each enemy, the higher check wins and chooses: close in, pull away, take the wind (advantage on its weapons until its next helm check, and +2 on that check) or ram (at Close, with a ram).</li>
      <li>Then everyone acts at their station: fire, reload, trim the sails, repair. A weapon fires once a round; mangonels and cannons need reloading.</li>
      <li>Next round: fires burn, breaches fill, the crews reload what no player is manning.</li></ol></section>`;
  }
  const helmer = Object.entries(sea.stations).find(([, v]) => v.ship === p.id && v.st === "helm");
  const foeRows = foes().map((f) => {
    const pk = F.pick[f.id];
    let contest = "";
    if (pk) {
      if (pk.winner === "tie") contest = `<p>Helm: ${pk.party} to ${pk.foe}. A tie: nobody moves.</p>`;
      else if (pk.done) contest = `<p>Helm: ${pk.party} to ${pk.foe}. ${pk.winner === "party" ? esc(p.name) : esc(f.name)} chose: ${esc(CHOICES.find((c) => c[0] === pk.done)?.[1] || pk.done)}.</p>`;
      else {
        const who = pk.winner === "party" ? p : f;
        contest = `<p>Helm: ${esc(p.name)} ${pk.party}, ${esc(f.name)} ${pk.foe}. <b>${esc(who.name)} wins</b>${pk.winner === "party" && helmer ? ` (${esc(nameOf(helmer[0]))} chooses, or you can for them)` : ""}:</p>
          <div class="row">${CHOICES.filter(([k]) => k !== "ram" || (who.ram && f.band === "close")).map(([k, l]) => `<button type="button" class="btn small" data-act="choose" data-foe="${f.id}" data-move="${k}">${l}</button>`).join("")}</div>`;
      }
    } else contest = `<p class="hint">Waiting for helm checks: ${[!p.roll ? esc(p.name) : "", !f.roll ? esc(f.name) : ""].filter(Boolean).join(" and ")}.</p>`;
    const guns = f.weapons.map((w) => {
      const can = !w.broken && w.loaded && w.fired !== F.round && reaches(w, f.band);
      const why = w.broken ? "destroyed" : !w.loaded ? "needs reloading" : w.fired === F.round ? "fired this round" : !reaches(w, f.band) ? "out of reach" : "";
      return `<li><b>${esc(w.name)}</b> ${sign(w.bonus)}, ${esc(w.dmg)} ${why ? `<small>(${why})</small>` : ""}
        ${can ? `<button type="button" class="btn small" data-act="dmfire" data-ship="${f.id}" data-weapon="${w.id}">Fire at ${esc(p.name)}</button>` : ""}
        ${!w.loaded && !w.broken ? `<button type="button" class="btn small ghost" data-act="dmreload" data-ship="${f.id}" data-weapon="${w.id}">Reload</button>` : ""}</li>`;
    }).join("");
    return `<article class="foerow" data-foe="${f.id}">
      <header><h3>${esc(f.name)}</h3><span class="cond">${condition(f)} · hull ${f.hp}/${f.maxHp}</span>${f.gauge ? '<span class="tag">Has the wind</span>' : ""}${f.trim ? '<span class="tag">Sails trimmed</span>' : ""}</header>
      ${bandTrack(f)}
      <p class="hint">${esc(BANDS.find((b) => b.id === f.band).note)}</p>
      <p>Helm check: ${f.roll ? `<b>${f.roll.total}</b> <small>${esc(f.roll.detail)}</small>` : "not yet"}</p>
      ${contest}
      ${mishapList(f)}
      ${guns ? `<ul class="guns">${guns}</ul>` : ""}
    </article>`;
  }).join("");
  const manned = new Set(Object.values(sea.stations).filter((v) => v.ship === p.id && v.st.startsWith("w:")).map((v) => v.st.slice(2)));
  const crewGuns = p.weapons.filter((w) => !manned.has(w.id)).map((w) => {
    const targets = foes().filter((f) => reaches(w, f.band));
    const why = w.broken ? "destroyed" : !w.loaded ? "needs reloading" : w.fired === F.round ? "fired this round" : !targets.length ? "nothing in reach" : "";
    return `<li><b>${esc(w.name)}</b> ${sign(w.bonus)}, ${esc(w.dmg)} ${why ? `<small>(${why})</small>` : ""}
      ${targets.length && !why ? `<select data-target aria-label="Target">${targets.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join("")}</select>
        <button type="button" class="btn small" data-act="dmfire" data-ship="${p.id}" data-weapon="${w.id}">Fire</button>` : ""}
      ${!w.loaded && !w.broken ? `<button type="button" class="btn small ghost" data-act="dmreload" data-ship="${p.id}" data-weapon="${w.id}">Reload</button>` : ""}</li>`;
  }).join("");
  return `<section class="seafight on">
    <div class="row fighthead"><h2>Round ${F.round}</h2><span class="grow"></span>
      <button type="button" class="btn primary" data-act="nextRound">Next round</button><button type="button" class="btn ghost" data-act="fightEnd">End the fight</button></div>
    <article class="shipcard is-party"><header><h3>${esc(p.name)}</h3><span class="cond">${condition(p)} · hull ${p.hp}/${p.maxHp}</span>${p.gauge ? '<span class="tag">Has the wind</span>' : ""}${p.trim ? '<span class="tag">Sails trimmed</span>' : ""}</header>
      ${hullBar(p)}
      <p>Helm check: ${p.roll ? `<b>${p.roll.total}</b> by ${esc(p.roll.by)} <small>${esc(p.roll.detail)}</small>` : helmer ? `waiting for ${esc(nameOf(helmer[0]))} at the helm` : "no one at the helm"}
        ${p.roll ? "" : `<button type="button" class="btn small" data-act="crewhelm" data-ship="${p.id}">Roll for the crew (${sign(p.helm)})</button>`}</p>
      ${mishapList(p)}
      ${stationsLine(p)}
      ${crewGuns ? `<h4>Weapons the crew works (no player at them)</h4><ul class="guns">${crewGuns}</ul>` : ""}
    </article>
    <div class="row"><h3 class="grow">The enemy</h3>${foes().some((f) => !f.roll) ? '<button type="button" class="btn" data-act="foehelm">Roll the enemy helm checks</button>' : ""}</div>
    ${foeRows}
  </section>`;
}

/* ---------- voyages ---------- */
function voyageTab() {
  const V = sea.voyage;
  const table = `<details class="evtable" ${V.on ? "" : "open"}><summary>Your event table (${V.events.length})</summary>
    <p class="hint">One event per line; a leg rolls one at random. Players only see an event when you show it.</p>
    <textarea data-events rows="10">${esc(V.events.join("\n"))}</textarea>
    <div class="row"><button type="button" class="btn small" data-act="saveEvents">Save the table</button><button type="button" class="btn small ghost" data-act="resetEvents">Back to the starter table</button></div></details>`;
  if (!V.on) {
    const last = V.history.length ? `<h3>Last voyage: ${esc(V.name)}</h3><ol class="legs">${V.history.map(legLine).join("")}</ol>` : "";
    return `<section class="seavoy"><h2>Start a voyage</h2>
      <div class="row"><label class="field grow"><span>Where to</span><input type="text" data-vname maxlength="60" placeholder="Across the Styx"></label>
        <label class="field"><span>Legs</span><input data-vlegs type="number" min="1" max="30" value="4"></label>
        <label class="field"><span>Days of supplies</span><input data-vsup type="number" min="0" max="999" value="10"></label>
        <button type="button" class="btn primary" data-act="voyageStart">Set sail</button></div>
      <p class="hint">A leg is a day at sea: the weather is rolled (calm, fair, rough or storm), the navigator rolls Survival against its DC, and you roll an event. Success makes progress; failing by less than 5 costs an extra day of supplies; by 5 or more, the ship is off course and the leg is lost.</p>
      ${last}${table}</section>`;
  }
  const L = V.leg, w = L ? WEATHER.find((x) => x.id === L.weather) : null;
  const nav = Object.entries(sea.stations).find(([, v]) => v.st === "nav");
  return `<section class="seavoy on">
    <div class="row"><h2 class="grow">${esc(V.name)}</h2><button type="button" class="btn ghost" data-act="voyageEnd">End the voyage</button></div>
    <div class="progress" aria-label="${V.done} of ${V.legs} legs"><span style="width:${(100 * V.done / V.legs).toFixed(1)}%"></span></div>
    <p>${V.done} of ${V.legs} legs made · <b>${V.supplies}</b> day${V.supplies === 1 ? "" : "s"} of supplies${V.supplies <= 2 ? ' <span class="tag warn">Running low</span>' : ""}
      <button type="button" class="btn small ghost" data-act="sup" data-d="-1">−1 day</button><button type="button" class="btn small ghost" data-act="sup" data-d="1">+1 day</button></p>
    ${L ? `<article class="legcard">
      <h3>Leg ${L.n}: ${esc(w.name)}</h3><p>${esc(w.text)} Navigation DC <b>${L.dc}</b>.</p>
      <p>Navigation: ${L.nav ? `<b>${L.nav.total}</b> by ${esc(L.nav.by)} <small>${esc(L.nav.detail)}</small>: ${L.nav.result === "ok" ? "on course" : L.nav.result === "cost" ? "progress, at a cost (an extra day of supplies)" : "off course: the leg is lost"}`
        : `${nav ? `waiting for ${esc(nameOf(nav[0]))}, the navigator.` : "no one is navigating."} <input type="number" data-navbonus value="3" min="-5" max="20" aria-label="The crew's navigation bonus" class="tiny"> <button type="button" class="btn small" data-act="crewnav">Roll for the crew</button>`}</p>
      <p>Event: ${L.event ? `<b>${L.event.n}.</b> ${esc(L.event.text)} <label class="check small"><input type="checkbox" data-act="showEvent" ${L.shown ? "checked" : ""}> Show the players</label> <button type="button" class="btn small ghost" data-act="event">Roll again</button>`
        : '<button type="button" class="btn small" data-act="event">Roll an event</button>'}</p>
      <div class="row">${L.weather === "calm" ? '<label class="check small"><input type="checkbox" data-rowed> They rowed or used magic (counts as progress)</label>' : ""}
        <button type="button" class="btn primary" data-act="nextLeg">${V.done + 1 >= V.legs && L.nav && L.nav.result !== "lost" ? "Finish the leg (they arrive if it counts)" : "Next leg"}</button></div>
    </article>` : ""}
    ${V.history.length ? `<h3>So far</h3><ol class="legs">${V.history.map(legLine).join("")}</ol>` : ""}
    ${table}</section>`;
}
const legLine = (h) => `<li><b>Leg ${h.n}</b> · ${esc(WEATHER.find((x) => x.id === h.weather)?.name || h.weather)} · ${h.moved ? "progress" : "no progress"}${h.event ? ` · <small>${esc(h.event)}${h.shown ? "" : " (not shown)"}</small>` : ""}</li>`;

/* ---------- drawing ---------- */
function render(force) {
  const key = JSON.stringify([sea, tab, editing, ents().map((e) => [e.id, e.name])]);
  const box = $("#seaBody");
  if (!force && key === lastKey) return;
  if (!force && box.contains(document.activeElement) && document.activeElement.matches("input,textarea,select")) return;   // (don't wipe what the DM is typing)
  lastKey = key;
  document.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tab === tab)));
  box.innerHTML = tab === "fight" ? fightTab() : tab === "voyage" ? voyageTab() : shipsTab();
  const log = $("#seaLog");
  log.innerHTML = sea.log.length ? sea.log.map((l) => `<li>${esc(l.text)}</li>`).join("") : '<li class="empty">Nothing yet.</li>';
  log.scrollTop = log.scrollHeight;
}

document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { tab = b.dataset.tab; localStorage.setItem("seaTab", tab); render(true); }));
$(".sealog").addEventListener("click", (e) => { if (e.target.closest('[data-act="clearLog"]') && confirm("Clear the sea log for everyone?")) act({ do: "clearLog" }); });

function readForm(form, s) {
  const d = new FormData(form), g = (k) => d.get(k);
  const weapons = [...form.querySelectorAll(".wrow")].map((r) => ({
    id: r.dataset.w.startsWith("new") ? undefined : r.dataset.w, name: r.querySelector('[name="wname"]').value, bonus: r.querySelector('[name="wbonus"]').value,
    dmg: r.querySelector('[name="wdmg"]').value, type: r.querySelector('[name="wtype"]').value, reach: r.querySelector('[name="wreach"]').value,
    reload: r.querySelector('[name="wreload"]').checked, broken: r.querySelector('[name="wbroken"]').checked,
    ...(r.dataset.w.startsWith("new") ? { loaded: true } : {}),
  }));
  return { name: g("name"), side: g("side"), ac: g("ac"), maxHp: g("maxHp"), hp: g("hp"), threshold: g("threshold"), helm: g("helm"), crew: g("crew"), morale: g("morale"),
    ram: g("ram"), hidden: d.get("hidden") === "on", note: g("note"), weapons };
}

$("#seaBody").addEventListener("submit", (e) => {
  const form = e.target.closest("[data-shipform]");
  if (!form) return;
  e.preventDefault();
  const id = form.closest("[data-ship]").dataset.ship;
  editing = "";
  act({ do: "editShip", id, fields: readForm(form, ship(id)) });
});
$("#seaBody").addEventListener("change", (e) => {
  if (e.target.matches('[data-act="showEvent"]')) act({ do: "showEvent", show: e.target.checked });
});
$("#seaBody").addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (!b || b.matches("input")) return;
  const a = b.dataset.act, card = b.closest("[data-ship]"), sid = b.dataset.ship || card?.dataset.ship;
  const amount = () => Number(card?.querySelector("[data-amount]")?.value) || 0;
  switch (a) {
    case "add": act({ do: "addShip", preset: $("[data-preset]").value, side: $("[data-side]").value, name: $("[data-newname]").value, hidden: $("[data-newhidden]").checked }); break;
    case "edit": editing = sid; render(true); break;
    case "cancel": editing = ""; render(true); break;
    case "remove": if (confirm(`Remove ${ship(sid)?.name}?`)) { editing = ""; act({ do: "removeShip", id: sid }); } break;
    case "wdel": b.closest(".wrow").remove(); break;
    case "wadd": {
      const k = b.parentElement.querySelector("[data-wkind]").value, w = WEAPON_KINDS[k];
      const div = document.createElement("div");
      div.innerHTML = `<div class="wrow" data-w="new${Date.now()}"><input type="text" name="wname" value="${esc(w.name)}" maxlength="40" aria-label="Weapon name"><input name="wbonus" type="number" min="-5" max="20" value="${w.bonus}" aria-label="To hit">
        <input type="text" name="wdmg" value="${w.dmg}" maxlength="9" aria-label="Damage dice"><input type="text" name="wtype" value="${w.type}" maxlength="20" aria-label="Damage type">
        <select name="wreach" aria-label="Reach"><option value="close" ${w.reach === "close" ? "selected" : ""}>Close, Boarding</option><option value="long" ${w.reach === "long" ? "selected" : ""}>Long, Close</option></select>
        <label class="check small"><input type="checkbox" name="wreload" ${w.reload ? "checked" : ""}> Reloads</label><label class="check small"><input type="checkbox" name="wbroken"> Destroyed</label>
        <button type="button" class="btn small ghost" data-act="wdel">Remove</button></div>`;
      b.closest("form").querySelector(".wedit").append(div.firstElementChild);
      break;
    }
    case "damage": case "heal": if (!amount()) { toast("Type an amount first."); break; } act({ do: a, ship: sid, amount: amount(), through: !!card.querySelector("[data-through]")?.checked }); break;
    case "mishap": act({ do: "mishap", ship: sid, kind: card.querySelector("[data-kind]").value }); break;
    case "clearMishap": act({ do: "clearMishap", ship: b.dataset.ship, mishap: b.dataset.mishap }); break;
    case "unstation": act({ do: "unstation", pid: b.dataset.pid }); break;
    case "fightStart": act({ do: "fightStart", party: $("[data-partyship]").value, band: $("[data-startband]").value }); break;
    case "nextRound": act({ do: "nextRound" }); break;
    case "fightEnd": if (confirm("End the fight at sea?")) act({ do: "fightEnd" }); break;
    case "crewhelm": act({ do: "helm", ship: sid }); break;
    case "foehelm": act({ do: "helm", ship: "foes" }); break;
    case "choose": act({ do: "choose", foe: b.dataset.foe, move: b.dataset.move }); break;
    case "dmfire": act({ do: "fire", ship: b.dataset.ship, weapon: b.dataset.weapon, target: b.parentElement.querySelector("[data-target]")?.value }); break;
    case "dmreload": act({ do: "reload", ship: b.dataset.ship, weapon: b.dataset.weapon }); break;
    case "voyageStart": act({ do: "voyageStart", name: $("[data-vname]").value, legs: $("[data-vlegs]").value, supplies: $("[data-vsup]").value }); break;
    case "voyageEnd": if (confirm("End the voyage?")) act({ do: "voyageEnd" }); break;
    case "sup": act({ do: "voyageEdit", supplies: sea.voyage.supplies + Number(b.dataset.d) }, true); break;
    case "crewnav": act({ do: "navigate", bonus: Number($("[data-navbonus]")?.value) || 0 }); break;
    case "event": act({ do: "event" }); break;
    case "nextLeg": act({ do: "nextLeg", rowed: !!$("[data-rowed]")?.checked }); break;
    case "saveEvents": act({ do: "events", list: $("[data-events]").value.split("\n") }); break;
    case "resetEvents": if (confirm("Put back the starter event table?")) act({ do: "events", list: DEFAULT_EVENTS }); break;
  }
});

await pull();
render(true);
window.__started = true;
setInterval(() => { if (!document.hidden) pull(); }, 2000);
