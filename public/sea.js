/* Ships and the sea: ship sheets, the fight at sea in distance bands, and voyages in legs (DM Table's own rules, scaled for a
   mid-level party; Ghosts of Saltmarsh has the books' fuller ones). Shared by the server and the pages: nothing here touches the page.

   The table's state keeps it all in `sea`:
     ships:    [{ id, name, side "party" | "foe", hidden, ac, hp, maxHp, threshold, helm (the crew's own helm bonus), crew, morale 0-10,
                  weapons [{ id, name, bonus, dmg, type, reach "close" | "long", reload (true: it needs reloading after it fires),
                  loaded, broken, fired (the round it last fired or was reloaded) }], ram ("6d10" or ""), mishaps [{ id, kind, left?, fixes? }],
                  band (a foe: how far it is from the party's ship), gauge (holds the wind), trim (sails trimmed), roll (this round's helm
                  check: { total, by, detail }), half (a mishap was rolled for dropping below half), note }]
     fight:    { on, round, party (the party's ship), pick: { foeId: { winner "party" | "foe" | "tie", party, foe } } }
     stations: { pid: { ship, st "helm" | "sails" | "repair" | "deck" | "look" | "nav" | "crew" | "quarter" | "w:<weapon id>", prof, used } }
     voyage:   { on, name, legs, done, supplies, leg: { n, weather, dc, nav, event, shown, rough }, history, events: [text] }
     log:      [{ t, text }] (what happened, newest last; players see it too) */

import { rollDice } from "./actionrules.js";
import { effAbilities, effSkills } from "./races.js";

export const BANDS = [
  { id: "far", label: "Far", note: "Out of reach of ship weapons: only long-range spells." },
  { id: "long", label: "Long", note: "Mangonels and cannons reach; longbows at disadvantage." },
  { id: "close", label: "Close", note: "Every ship weapon, bow and spell reaches." },
  { id: "board", label: "Boarding", note: "Side by side: grappling hooks, jumping across, melee." },
];
export const BAND_IDS = BANDS.map((b) => b.id);
export const bandLabel = (id) => BANDS.find((b) => b.id === id)?.label || "Far";
/* Which bands a weapon reaches: a long-range weapon fires at Long and Close; a close one at Close and Boarding. */
export const reaches = (w, band) => (w.reach === "long" ? band === "long" || band === "close" : band === "close" || band === "board");

export const WEAPON_KINDS = {
  ballista: { name: "Ballista", bonus: 6, dmg: "3d10", type: "piercing", reach: "close", reload: false },
  mangonel: { name: "Mangonel", bonus: 5, dmg: "5d10", type: "bludgeoning", reach: "long", reload: true },
  cannon: { name: "Cannon", bonus: 6, dmg: "8d10", type: "bludgeoning", reach: "long", reload: true },
};
const W = (kind, side = "") => ({ ...WEAPON_KINDS[kind], name: WEAPON_KINDS[kind].name + (side ? ` (${side})` : "") });
export const SHIP_PRESETS = {
  rowboat: { name: "Rowboat", ac: 11, hp: 50, threshold: 0, helm: 2, crew: 2, weapons: [], ram: "" },
  keelboat: { name: "Keelboat", ac: 15, hp: 100, threshold: 5, helm: 3, crew: 3, weapons: [W("ballista")], ram: "" },
  sailing: { name: "Sailing ship", ac: 15, hp: 300, threshold: 10, helm: 4, crew: 20, weapons: [W("ballista", "port"), W("ballista", "port"), W("ballista", "starboard"), W("ballista", "starboard"), W("mangonel")], ram: "" },
  warship: { name: "Warship", ac: 16, hp: 500, threshold: 15, helm: 5, crew: 60, ram: "6d10",
    weapons: [W("ballista", "port"), W("ballista", "port"), W("ballista", "port"), W("ballista", "starboard"), W("ballista", "starboard"), W("ballista", "starboard"), W("mangonel", "fore"), W("mangonel", "aft")] },
  ghost: { name: "Ghost ship", ac: 14, hp: 250, threshold: 10, helm: 5, crew: 30, weapons: [W("ballista", "port"), W("ballista", "starboard")], ram: "" },
};

export const MISHAPS = [
  { kind: "fire", name: "Fire on deck", text: "1d10 to the hull at the start of each round (the threshold doesn't stop it) until someone spends an action putting it out." },
  { kind: "rudder", name: "Rudder jammed", dc: 15, text: "The ship can't change bands (it can still take the wind) until a DC 15 repair." },
  { kind: "mast", name: "Mast cracked", dc: 18, text: "Disadvantage on helm checks until a DC 18 repair." },
  { kind: "breach", name: "Breach", dc: 15, text: "Taking on water: the ship sinks in 10 rounds unless two DC 15 repairs succeed." },
  { kind: "weapon", name: "Weapon destroyed", text: "One of the ship's weapons is wrecked." },
  { kind: "crew", name: "Crew casualties", text: "A quarter of the crew is lost, and morale drops by 2." },
];
export const mishapInfo = (kind) => MISHAPS.find((m) => m.kind === kind) || MISHAPS[0];

export const WEATHER = [
  { id: "calm", name: "Calm", dc: 12, text: "No wind: no progress this leg unless the crew rows or magic fills the sails." },
  { id: "fair", name: "Fair", dc: 12, text: "Good sailing." },
  { id: "rough", name: "Rough", dc: 15, text: "Heavy seas: the DCs for this leg go up." },
  { id: "storm", name: "Storm", dc: 18, text: "The hull takes 2d10, and anyone on deck makes a DC 12 Constitution save or gains a level of exhaustion." },
];
export const weatherFor = (d6) => WEATHER[d6 <= 2 ? 0 : d6 <= 4 ? 1 : d6 === 5 ? 2 : 3];

export const DEFAULT_EVENTS = [
  "Dead calm: row, use magic, or lose the leg.",
  "Fog bank: something follows just out of sight.",
  "Sirens: Wisdom save DC 15 for whoever has the helm, or the ship steers for the rocks (4d10 to the hull).",
  "Drowned souls cling to the hull, begging to be ferried across.",
  "A ghost ship crewed by the drowned comes alongside: parley or fight.",
  "A patrol ship flying the holy force's banner: run or fight.",
  "Something huge moves beneath the ship: it takes crew unless driven off.",
  "Whirlpool: helm check DC 16, or lose the leg and take 3d10 to the hull.",
  "A wreck with loot, a survivor, or a trap.",
  "An omen from the god of death (a raven, the ferryman): advantage on the next navigation roll.",
];

export const STATIONS = [
  { id: "helm", name: "Helm", one: true, text: "Steers: makes the helm check each round (Dexterity or Wisdom, plus proficiency with water vehicles) and chooses how to move when the ship wins." },
  { id: "sails", name: "Sails", text: "Trims the sails: Athletics DC 12 for +2 on the ship's next helm check." },
  { id: "repair", name: "Repairs", text: "Puts out fires and fixes mishaps (Athletics)." },
  { id: "deck", name: "On deck", text: "Fights with their own weapons and spells: tell the DM what you hit." },
  { id: "look", name: "Lookout", text: "Watches the water (Perception when the DM asks)." },
  { id: "nav", name: "Navigator", one: true, text: "On a voyage: makes each leg's navigation roll (Survival)." },
  { id: "crew", name: "Crew boss", text: "Keeps the crew in line (Persuasion or Intimidation when the DM asks)." },
  { id: "quarter", name: "Quartermaster", text: "Keeps the supplies from spoiling (Wisdom when the DM asks)." },
];
export const stationName = (st, ship) => {
  if (String(st).startsWith("w:")) return ship?.weapons?.find((w) => w.id === st.slice(2))?.name || "A weapon";
  return STATIONS.find((s) => s.id === st)?.name || "";
};

/* ---------- making and cleaning ---------- */
const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const str = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const id7 = () => Math.random().toString(36).slice(2, 9);
const DICE = /^\d{1,2}d\d{1,3}([+-]\d{1,3})?$/i;
export const okDice = (s) => DICE.test(String(s || "").replace(/\s+/g, ""));

export function cleanWeapon(w) {
  return { id: str(w?.id, 12) || id7(), name: str(w?.name, 40) || "Weapon", bonus: int(w?.bonus, -5, 20, 5), dmg: okDice(w?.dmg) ? String(w.dmg).replace(/\s+/g, "") : "3d10",
    type: str(w?.type, 20) || "bludgeoning", reach: w?.reach === "long" ? "long" : "close", reload: !!w?.reload, loaded: w?.loaded !== false, broken: !!w?.broken, fired: int(w?.fired, 0, 9999, 0) };
}
export function cleanShip(s) {
  const maxHp = int(s?.maxHp ?? s?.hp, 1, 5000, 100);
  return {
    id: str(s?.id, 12) || id7(), name: str(s?.name, 40) || "Ship", side: s?.side === "foe" ? "foe" : "party", hidden: !!s?.hidden,
    ac: int(s?.ac, 0, 30, 15), hp: int(s?.hp, 0, maxHp, maxHp), maxHp, threshold: int(s?.threshold, 0, 100, 0), helm: int(s?.helm, -5, 20, 3),
    crew: int(s?.crew, 0, 1000, 0), morale: int(s?.morale, 0, 10, 7), weapons: (Array.isArray(s?.weapons) ? s.weapons : []).slice(0, 16).map(cleanWeapon),
    ram: okDice(s?.ram) ? String(s.ram).replace(/\s+/g, "") : "",
    mishaps: (Array.isArray(s?.mishaps) ? s.mishaps : []).slice(0, 12).filter((m) => MISHAPS.some((x) => x.kind === m?.kind))
      .map((m) => ({ id: str(m.id, 12) || id7(), kind: m.kind, ...(m.kind === "breach" ? { left: int(m.left, 0, 20, 10), fixes: int(m.fixes, 0, 2, 0) } : {}) })),
    band: BAND_IDS.includes(s?.band) ? s.band : "long", gauge: !!s?.gauge, trim: !!s?.trim, half: !!s?.half,
    roll: s?.roll && Number.isFinite(Number(s.roll.total)) ? { total: int(s.roll.total, -20, 60, 0), by: str(s.roll.by, 30), detail: str(s.roll.detail, 80) } : null,
    note: str(s?.note, 400),
  };
}
export function newShip(preset, side = "party", name = "") {
  const p = SHIP_PRESETS[preset] || SHIP_PRESETS.sailing;
  return cleanShip({ ...p, id: id7(), side, name: name || p.name, hp: p.hp, maxHp: p.hp, morale: 7, weapons: p.weapons.map((w) => ({ ...w, id: id7() })) });
}
export function blankSea() {
  return { ships: [], fight: { on: false, round: 0, party: "", pick: {} }, stations: {}, voyage: { on: false, name: "", legs: 4, done: 0, supplies: 10, leg: null, history: [], events: [...DEFAULT_EVENTS] }, log: [] };
}
/* A sea object from whatever was saved (or nothing). */
export function cleanSea(x) {
  const b = blankSea();
  if (!x || typeof x !== "object") return b;
  const ships = (Array.isArray(x.ships) ? x.ships : []).slice(0, 12).map(cleanShip);
  const ids = new Set(ships.map((s) => s.id));
  const f = x.fight || {};
  const pick = {};
  for (const [k, v] of Object.entries(f.pick || {})) if (ids.has(k) && ["party", "foe", "tie"].includes(v?.winner)) pick[k] = { winner: v.winner, party: int(v.party, -20, 60, 0), foe: int(v.foe, -20, 60, 0), done: str(v.done, 10) };
  const stations = {};
  for (const [pid, v] of Object.entries(x.stations || {}).slice(0, 12)) {
    if (!ids.has(v?.ship)) continue;
    const st = String(v.st || "");
    if (!STATIONS.some((s) => s.id === st) && !/^w:[a-z0-9]{1,12}$/i.test(st)) continue;
    stations[str(pid, 20)] = { ship: v.ship, st, prof: !!v.prof, used: int(v.used, 0, 9999, 0) };
  }
  const v = x.voyage || {};
  const leg = v.leg && typeof v.leg === "object" ? {
    n: int(v.leg.n, 1, 99, 1), weather: WEATHER.some((w) => w.id === v.leg.weather) ? v.leg.weather : "fair", dc: int(v.leg.dc, 1, 40, 12),
    nav: v.leg.nav ? { by: str(v.leg.nav.by, 30), total: int(v.leg.nav.total, -20, 60, 0), detail: str(v.leg.nav.detail, 80), result: ["ok", "cost", "lost"].includes(v.leg.nav.result) ? v.leg.nav.result : "ok" } : null,
    event: v.leg.event ? { n: int(v.leg.event.n, 1, 100, 1), text: str(v.leg.event.text, 300) } : null, shown: !!v.leg.shown, rough: v.leg.rough ? str(v.leg.rough, 120) : "",
  } : null;
  return {
    ships,
    fight: { on: !!f.on && ids.has(f.party), round: int(f.round, 0, 9999, 0), party: ids.has(f.party) ? f.party : "", pick },
    stations,
    voyage: { on: !!v.on, name: str(v.name, 60), legs: int(v.legs, 1, 30, 4), done: int(v.done, 0, 30, 0), supplies: int(v.supplies, 0, 999, 10), leg,
      history: (Array.isArray(v.history) ? v.history : []).slice(-30).map((h) => ({ n: int(h.n, 1, 99, 1), weather: str(h.weather, 10), result: str(h.result, 10), event: str(h.event, 300), shown: !!h.shown, moved: !!h.moved })),
      events: (Array.isArray(v.events) ? v.events : DEFAULT_EVENTS).map((e) => str(e, 300)).filter(Boolean).slice(0, 40) },
    log: (Array.isArray(x.log) ? x.log : []).slice(-60).map((l) => ({ t: Number(l.t) || 0, text: str(l.text, 600), pub: str(l.pub ?? l.text, 600) })),
  };
}

/* ---------- reading a character ---------- */
const mod = (n) => Math.floor(((Number(n) || 10) - 10) / 2);
export const profOf = (c) => 2 + Math.floor((Math.min(20, Math.max(1, Number(c?.info?.level) || 1)) - 1) / 4);
/* A skill bonus from a character: the ability, plus proficiency (doubled for expertise). */
export function skillBonus(c, skill, abil) {
  const ab = effAbilities(c || {}), lv = Number(effSkills(c || {})[skill]) || 0;
  return mod(ab[abil]) + (lv >= 2 ? 2 : lv >= 1 ? 1 : 0) * profOf(c);
}
export const abilMod = (c, k) => mod(effAbilities(c || {})[k]);

/* ---------- the numbers of a fight ---------- */
const d20 = (rng, how) => {
  const a = rng(20), b = how ? rng(20) : a;
  const nat = how === "adv" ? Math.max(a, b) : how === "dis" ? Math.min(a, b) : a;
  return { nat, dice: how ? `d20 [${a}, ${b}] take ${how === "adv" ? "higher" : "lower"}` : `d20 [${a}]` };
};
const plus = (n) => (n ? (n > 0 ? ` + ${n}` : ` − ${Math.abs(n)}`) : "");
/* A d20 check: { total, nat, detail } */
export function check(rng, bonus, how = "") {
  const r = d20(rng, how);
  return { total: r.nat + bonus, nat: r.nat, detail: r.dice + plus(bonus) };
}
/* A helm check for a ship: the helmsman's bonus (or the crew's), +2 holding the wind, +2 with the sails trimmed, disadvantage with a cracked mast. */
export function helmCheck(rng, ship, bonus) {
  const extra = (ship.gauge ? 2 : 0) + (ship.trim ? 2 : 0);
  const how = ship.mishaps.some((m) => m.kind === "mast") ? "dis" : "";
  const r = check(rng, bonus + extra, how);
  return { ...r, detail: r.detail + (ship.gauge ? " (the wind)" : "") + (ship.trim ? " (trimmed sails)" : "") + (how ? " (cracked mast)" : "") };
}
/* How the ship looks from outside. */
export function condition(ship) {
  const f = ship.maxHp ? ship.hp / ship.maxHp : 1;
  return ship.hp <= 0 ? "Sinking" : f > 0.75 ? "Intact" : f > 0.5 ? "Damaged" : f > 0.25 ? "Badly damaged" : "Barely afloat";
}
/* Damage to a hull. Hits below the damage threshold do nothing (unless `through`, for fire and storms). Returns what happened, and
   rolls a mishap when the hull first drops below half, or when one hit deals twice the threshold. Changes the ship. */
export function hullDamage(rng, ship, amount, { through = false } = {}) {
  const n = Math.max(0, Math.round(Number(amount) || 0));
  if (!through && ship.threshold && n < ship.threshold) return { dealt: 0, ignored: true, text: `${n} damage doesn't get through ${ship.name}'s hull⟦th:${ship.id}:${ship.threshold}⟧.` };
  const was = ship.hp;
  ship.hp = Math.max(0, ship.hp - n);
  const lines = [`${ship.name} takes ${n} damage⟦hp:${ship.id}:${ship.hp}/${ship.maxHp}⟧.`];
  let mishap = null;
  const halfNow = ship.hp < ship.maxHp / 2 && was >= ship.maxHp / 2;
  if (ship.hp > 0 && ((halfNow && !ship.half) || (ship.threshold && n >= ship.threshold * 2))) {
    if (halfNow) ship.half = true;
    mishap = addMishap(rng, ship);
    lines.push(mishap.text);
  }
  if (ship.hp <= 0 && was > 0) lines.push(`${ship.name} is sinking!`);
  return { dealt: n, ignored: false, mishap, text: lines.join(" ") };
}
/* Roll a mishap (d6) and put it on the ship. */
export function addMishap(rng, ship, kind) {
  const m = kind ? mishapInfo(kind) : MISHAPS[rng(6) - 1];
  const rec = { id: id7(), kind: m.kind, ...(m.kind === "breach" ? { left: 10, fixes: 0 } : {}) };
  let text = `Mishap on ${ship.name}: ${m.name}. ${m.text}`;
  if (m.kind === "weapon") {
    const ok = ship.weapons.filter((w) => !w.broken);
    if (ok.length) { const w = ok[rng(ok.length) - 1]; w.broken = true; text = `Mishap on ${ship.name}: ${w.name} is destroyed.`; }
    else text = `Mishap on ${ship.name}: a weapon would be destroyed, but none are left.`;
    return { ...rec, text };
  }
  if (m.kind === "crew") {
    ship.crew = Math.max(0, ship.crew - Math.ceil(ship.crew / 4));
    ship.morale = Math.max(0, ship.morale - 2);
    return { ...rec, text: `${text} (crew ${ship.crew}, morale ${ship.morale})` };
  }
  if (ship.mishaps.some((x) => x.kind === m.kind) && m.kind !== "breach") return { ...rec, text: `${text} (It already had one.)` };
  ship.mishaps.push(rec);
  return { ...rec, text };
}
/* The start of a new round: fires burn, breaches fill, crews reload what no player is manning. Returns lines for the log. */
export function roundStart(rng, ship, manned = new Set()) {
  const lines = [];
  for (const m of [...ship.mishaps]) {
    if (m.kind === "fire" && ship.hp > 0) {
      const n = rng(10);
      lines.push(`Fire on ${ship.name}: ${hullDamage(rng, ship, n, { through: true }).text}`);
    }
    if (m.kind === "breach" && ship.hp > 0) {
      m.left = Math.max(0, (m.left ?? 10) - 1);
      if (m.left <= 0) { ship.hp = 0; lines.push(`${ship.name} has taken on too much water: it's going down!`); }
      else if (m.left <= 3) lines.push(`${ship.name} is taking on water: ${m.left} round${m.left === 1 ? "" : "s"} until it sinks.`);
    }
  }
  for (const w of ship.weapons) if (!w.loaded && !w.broken && !manned.has(w.id)) w.loaded = true;   // (the crew reloads the ones no player is at)
  ship.roll = null;
  return lines;
}
/* Fire a ship weapon at another ship. bonus: the gunner's (the weapon's, or a player's proficiency + Dexterity if that's better). */
export function fireWeapon(rng, ship, w, target, band, bonus, round) {
  if (w.broken) return { error: `${w.name} is destroyed.` };
  if (!w.loaded) return { error: `${w.name} needs reloading first.` };
  if (w.fired === round) return { error: `${w.name} has already fired this round.` };
  if (!reaches(w, band)) return { error: `${w.name} can't reach a ship at ${bandLabel(band)} range (it fires at ${w.reach === "long" ? "Long and Close" : "Close and Boarding"}).` };
  const r = check(rng, bonus, ship.gauge ? "adv" : "");
  const crit = r.nat === 20, hit = crit || (r.nat !== 1 && r.total >= target.ac);
  w.fired = round;
  if (w.reload) w.loaded = false;
  let text = `${ship.name}'s ${w.name} fires at ${target.name}: ${r.detail} = ${r.total}${ship.gauge ? " (with the wind)" : ""}. `;
  if (!hit) return { hit: false, roll: r, text: text + (r.nat === 1 ? "A wild miss." : "Miss.") };
  const d = rollDice(w.dmg, rng, { crit });
  const res = hullDamage(rng, target, d.total);
  return { hit: true, crit, roll: r, dmg: d, res, text: text + `${crit ? "Critical hit" : "Hit"}: ${d.detail} = ${d.total} ${w.type}. ${res.text}` };
}
/* The winner of the helm contest chooses: close a band, open a band, take the wind, or ram (at Close, with a ram). */
export function moveChoice(rng, winner, loser, foe, choice) {
  const i = BAND_IDS.indexOf(foe.band);
  const stuck = winner.mishaps.some((m) => m.kind === "rudder");
  if ((choice === "close" || choice === "open" || choice === "ram") && stuck) return { error: `${winner.name}'s rudder is jammed: it can only take the wind.` };
  if (choice === "close") { if (i >= 3) return { error: "They're already alongside." }; foe.band = BAND_IDS[i + 1]; return { text: `${winner.name} closes in: now at ${bandLabel(foe.band)} range.` }; }
  if (choice === "open") { if (i <= 0) return { error: "They're already as far apart as it gets." }; foe.band = BAND_IDS[i - 1]; return { text: `${winner.name} pulls away: now at ${bandLabel(foe.band)} range.` }; }
  if (choice === "wind") { winner.gauge = true; loser.gauge = false; return { text: `${winner.name} takes the wind: advantage on its weapons until its next helm check, and +2 on that check.` }; }
  if (choice === "ram") {
    if (!winner.ram) return { error: `${winner.name} has no ram.` };
    if (foe.band !== "close") return { error: "Ramming needs the ships at Close range." };
    foe.band = "board";
    const d = rollDice(winner.ram, rng);
    const a = hullDamage(rng, loser, d.total), b = hullDamage(rng, winner, Math.floor(d.total / 2));
    return { text: `${winner.name} rams ${loser.name}! ${d.detail} = ${d.total}. ${a.text} The ramming ship takes half: ${b.text} They're locked alongside.` };
  }
  return { error: "Choose close, open, take the wind, or ram." };
}
/* Repairs: fire is put out with an action; the rest need an Athletics check against the mishap's DC (a breach needs two). */
export function repair(rng, ship, m, bonus) {
  const info = mishapInfo(m.kind);
  if (m.kind === "fire") { ship.mishaps = ship.mishaps.filter((x) => x !== m); return { ok: true, text: `The fire on ${ship.name} is out.` }; }
  const r = check(rng, bonus);
  if (r.total < (info.dc || 15)) return { ok: false, roll: r, text: `Repairing ${info.name.toLowerCase()} on ${ship.name}: ${r.detail} = ${r.total} against DC ${info.dc}. Not yet.` };
  if (m.kind === "breach" && (m.fixes || 0) < 1) { m.fixes = 1; return { ok: true, roll: r, text: `The breach on ${ship.name} is half patched (${r.total}): one more repair stops it.` }; }
  ship.mishaps = ship.mishaps.filter((x) => x !== m);
  return { ok: true, roll: r, text: `${info.name} on ${ship.name} fixed (${r.detail} = ${r.total}).` };
}
/* Navigation for a voyage leg: success makes progress; failing by less than 5 makes progress at a cost; by 5 or more, the ship is off course. */
export function navResult(total, dc) { return total >= dc ? "ok" : dc - total < 5 ? "cost" : "lost"; }
export const NAV_TEXT = { ok: "On course: the ship makes progress.", cost: "Progress, at a cost: an extra day of supplies.", lost: "Off course: the leg is lost." };

/* ---------- the log ---------- */
/* Damage lines carry markers: ⟦hp:ship:hp/max⟧ and ⟦th:ship:threshold⟧. The DM sees the numbers; players see their own ship's hull,
   and only how a foe's ship looks. */
export function logLine(sea, raw) {
  const side = (id) => sea.ships.find((x) => x.id === id)?.side;
  const fmt = (dm) => String(raw).replace(/⟦(hp|th):([a-z0-9]+):([^⟧]*)⟧/gi, (_, k, id, v) => {
    if (k === "th") return dm ? ` (threshold ${v})` : "";
    const [hp, max] = v.split("/").map(Number);
    return dm || side(id) === "party" ? ` (hull ${hp}/${max})` : ` (${condition({ hp, maxHp: max }).toLowerCase()})`;
  });
  sea.log.push({ t: Date.now(), text: fmt(true), pub: fmt(false) });
  if (sea.log.length > 60) sea.log.splice(0, sea.log.length - 60);
}
const stripMarks = (t) => String(t).replace(/⟦[^⟧]*⟧/g, "");

/* What players get: their own ships in full; a foe's ship only as it looks from outside; no DCs of events, no event table, the
   events only once the DM shows them. */
export function seaForPlayers(x) {
  if (!x) return undefined;
  const sea = cleanSea(x);
  const ships = sea.ships.filter((s) => !s.hidden).map((s) => (s.side === "party" ? s : {
    id: s.id, name: s.name, side: "foe", band: s.band, condition: condition(s), gauge: s.gauge, roll: s.roll,
    mishaps: s.mishaps.filter((m) => m.kind === "fire").map((m) => ({ id: m.id, kind: m.kind })), weapons: [], note: "",
  }));
  const vis = new Set(ships.map((s) => s.id));
  const v = sea.voyage;
  return {
    ships, stations: sea.stations,
    fight: { ...sea.fight, pick: Object.fromEntries(Object.entries(sea.fight.pick).filter(([k]) => vis.has(k))) },
    voyage: { ...v, events: undefined, leg: v.leg ? { ...v.leg, event: v.leg.shown ? v.leg.event : null } : null, history: v.history.map((h) => ({ ...h, event: h.shown ? h.event : "" })) },
    log: sea.log.map((l) => ({ t: l.t, text: l.pub })),
  };
}

/* ---------- doing things ---------- */
/* One thing done at sea, by the DM (dm true) or a player (me: their token, c: their character). Changes `sea`.
   Returns { msg } or { error }; `feed` gets lines for the table's roll feed. */
export function seaAction(sea, { dm, me, c, b, rng, feed = [] }) {
  const does = String(b?.do || "");
  const F = sea.fight, round = F.round, V = sea.voyage;
  const shipOf = (id) => sea.ships.find((x) => x.id === id) || null;
  const party = shipOf(F.party);
  const foes = () => sea.ships.filter((x) => x.side === "foe" && !x.hidden);
  const post = (raw) => logLine(sea, raw);
  const mine = me ? sea.stations[me.id] : null;
  const who = me ? me.name : "The DM";
  const need = (ok, msg) => (ok ? null : { error: msg });
  const feedOf = (label, r) => feed.push({ who: me ? me.name : "DM", label, total: r.total, detail: r.detail, nat: r.nat === 20 || r.nat === 1 ? r.nat : null, dm: !me });

  /* Contests: once the party's ship and a foe have both rolled, the higher wins (a tie changes nothing). */
  const settle = () => {
    if (!party?.roll) return;
    for (const f of foes()) {
      if (!f.roll || F.pick[f.id]) continue;
      const a = party.roll.total, z = f.roll.total;
      F.pick[f.id] = { winner: a > z ? "party" : z > a ? "foe" : "tie", party: a, foe: z, done: a === z ? "tie" : "" };
      post(a === z ? `Helm: ${party.name} ${a}, ${f.name} ${z}. A tie: neither gains on the other.`
        : `Helm: ${party.name} ${a}, ${f.name} ${z}. ${a > z ? party.name : f.name} wins and chooses how to move.`);
    }
  };

  if (does === "station") {
    if (!me) return { error: "Choose your character first." };
    if (!b.st) { delete sea.stations[me.id]; return { msg: "You've left your station." }; }
    const ship = shipOf(b.ship), st = String(b.st);
    const e = need(ship && ship.side === "party" && !ship.hidden, "That isn't one of the party's ships.")
      || need(STATIONS.some((x) => x.id === st) || (st.startsWith("w:") && ship.weapons.some((w) => w.id === st.slice(2))), "There's no such station.");
    if (e) return e;
    const exclusive = st.startsWith("w:") || STATIONS.find((x) => x.id === st)?.one;
    const taken = Object.entries(sea.stations).find(([pid, v]) => pid !== me.id && v.ship === ship.id && v.st === st);
    if (exclusive && taken) return { error: `Someone is already at ${stationName(st, ship)}.` };
    const prev = sea.stations[me.id];
    sea.stations[me.id] = { ship: ship.id, st, prof: b.prof === undefined ? !!prev?.prof : !!b.prof, used: prev ? prev.used : 0 };   // (one action a round, whichever station)
    return { msg: `You're at ${stationName(st, ship)} on ${ship.name}.` };
  }

  if (does === "helm") {
    const e = need(F.on, "There's no fight at sea going on.");
    if (e) return e;
    const list = dm && b.ship === "foes" ? foes().filter((f) => !f.roll) : [dm ? shipOf(b.ship) : party].filter(Boolean);
    if (!dm && !(mine && mine.st === "helm" && mine.ship === F.party)) return { error: "Take the helm of the party's ship first." };
    if (me && mine.used === round) return { error: "You've already acted this round." };
    if (!list.length) return { error: dm && b.ship === "foes" ? "Every foe has made its helm check." : "Choose a ship." };
    for (const ship of list) {
      if (ship.roll) return { error: `${ship.name} has already made its helm check this round.` };
      const bonus = me ? Math.max(abilMod(c, "dex"), abilMod(c, "wis")) + (mine?.prof ? profOf(c) : 0) : ship.helm;
      const r = helmCheck(rng, ship, bonus);
      ship.roll = { total: r.total, by: me ? me.name : "the crew", detail: r.detail };
      if (me) mine.used = round;
      ship.gauge = false; ship.trim = false;
      post(`${ship.name}'s helm (${ship.roll.by}): ${r.detail} = ${r.total}.`);
      feedOf(`Helm check (${ship.name})`, r);
    }
    settle();
    return { msg: list.length === 1 ? `Helm check: ${list[0].roll.total}.` : "Helm checks made." };
  }

  if (does === "choose") {
    const foe = shipOf(b.foe), p = foe && F.pick[foe.id];
    const e = need(F.on && foe && p, "There's nothing to choose right now.") || need(!p.done, "That's already been decided this round.")
      || need(p.winner !== "tie", "A tie: nobody moves.");
    if (e) return e;
    if (p.winner === "foe" && !dm) return { error: "The other ship won: your DM chooses." };
    if (p.winner === "party" && !dm && !(mine && mine.st === "helm" && mine.ship === F.party)) return { error: "Only whoever has the helm chooses." };
    const [win, lose] = p.winner === "party" ? [party, foe] : [foe, party];
    const r = moveChoice(rng, win, lose, foe, String(b.move));
    if (r.error) return r;
    p.done = String(b.move);
    post(r.text);
    return { msg: stripMarks(r.text) };
  }

  if (does === "fire") {
    const e = need(F.on, "There's no fight at sea going on.");
    if (e) return e;
    let ship, w, target, bonus;
    if (me) {
      const st = mine?.st || "";
      ship = shipOf(mine?.ship);
      w = ship && st.startsWith("w:") ? ship.weapons.find((x) => x.id === st.slice(2)) : null;
      if (!w || ship.id !== F.party) return { error: "Man one of the party ship's weapons first." };
      if (mine.used === round) return { error: "You've already acted this round." };
      target = shipOf(b.target);
      if (!target || target.side !== "foe" || target.hidden) return { error: "Choose an enemy ship to fire at." };
      bonus = Math.max(w.bonus, profOf(c) + abilMod(c, "dex"));
    } else {
      ship = shipOf(b.ship);
      w = ship?.weapons.find((x) => x.id === b.weapon);
      if (!w) return { error: "Choose a weapon." };
      target = ship.side === "foe" ? party : shipOf(b.target);
      if (!target || target === ship || (ship.side === "party" && target.side !== "foe")) return { error: "Choose a ship to fire at." };
      bonus = w.bonus;
    }
    const band = ship.side === "foe" ? ship.band : target.band;
    const r = fireWeapon(rng, ship, w, target, band, bonus, round);
    if (r.error) return r;
    if (me) mine.used = round;
    post(r.text);
    feedOf(`${w.name} attack`, r.roll);
    return { msg: stripMarks(r.text) };
  }

  if (does === "reload") {
    const ship = me ? shipOf(mine?.ship) : shipOf(b.ship);
    const w = ship?.weapons.find((x) => x.id === (me ? String(mine?.st || "").slice(2) : b.weapon));
    if (!w || (me && !String(mine?.st).startsWith("w:"))) return { error: "Man a weapon first." };
    if (w.broken) return { error: `${w.name} is destroyed.` };
    if (w.loaded) return { error: `${w.name} is already loaded.` };
    if (w.fired === round && F.on) return { error: `${w.name} fired this round: reload it next round.` };
    if (me && mine.used === round && F.on) return { error: "You've already acted this round." };
    w.loaded = true; w.fired = round;
    if (me) mine.used = round;
    post(`${who} reloads ${ship.name}'s ${w.name}.`);
    return { msg: `${w.name} is loaded.` };
  }

  if (does === "trim") {
    const ship = me ? shipOf(mine?.ship) : shipOf(b.ship);
    if (!ship || (me && mine.st !== "sails")) return { error: "Go to the sails first." };
    if (me && mine.used === round && F.on) return { error: "You've already acted this round." };
    if (ship.trim) return { error: "The sails are already trimmed." };
    const r = check(rng, me ? skillBonus(c, "athletics", "str") : Number(b.bonus) || 3);
    if (me) mine.used = round;
    feedOf("Trim the sails (Athletics)", r);
    if (r.total >= 12) { ship.trim = true; post(`${who} trims ${ship.name}'s sails (${r.total}): +2 on its next helm check.`); return { msg: `Trimmed (${r.total}): +2 on the next helm check.` }; }
    post(`${who} tries to trim ${ship.name}'s sails (${r.total}), but the wind won't cooperate.`);
    return { msg: `${r.total}: not this time (DC 12).` };
  }

  if (does === "repair") {
    const ship = me ? shipOf(mine?.ship) : shipOf(b.ship);
    if (!ship || (me && mine.st !== "repair")) return { error: "Go to repairs first." };
    if (me && mine.used === round && F.on) return { error: "You've already acted this round." };
    const m = ship.mishaps.find((x) => x.id === b.mishap);
    if (!m) return { error: "Choose what to fix." };
    const r = repair(rng, ship, m, me ? skillBonus(c, "athletics", "str") : Number(b.bonus) || 3);
    if (me) mine.used = round;
    if (r.roll) feedOf("Repairs (Athletics)", r.roll);
    post(`${who}: ${r.text}`);
    return { msg: r.text };
  }

  if (does === "navigate") {
    const leg = V.leg;
    const e = need(V.on && leg, "There's no voyage leg to navigate.") || need(!leg?.nav, "This leg's navigation roll has been made.");
    if (e) return e;
    if (me && mine?.st !== "nav") return { error: "Take the navigator's job first." };
    const r = check(rng, me ? skillBonus(c, "survival", "wis") : Number(b.bonus) || 3);
    const result = navResult(r.total, leg.dc);
    leg.nav = { by: me ? me.name : "the ship's navigator", total: r.total, detail: r.detail, result };
    if (result === "cost") V.supplies = Math.max(0, V.supplies - 1);
    post(`Navigation, leg ${leg.n} (${leg.nav.by}): ${r.detail} = ${r.total}. ${NAV_TEXT[result]}`);
    feedOf("Navigation (Survival)", r);
    return { msg: `${r.total}: ${NAV_TEXT[result]}` };
  }

  /* ----- the DM's own ----- */
  if (!dm) return { error: "Only the DM can do that." };

  if (does === "addShip") {
    if (sea.ships.length >= 12) return { error: "That's a lot of ships: remove one first." };
    const ship = newShip(b.preset, b.side === "foe" ? "foe" : "party", str(b.name, 40));
    if (b.hidden) ship.hidden = true;
    sea.ships.push(ship);
    return { msg: `${ship.name} added.`, id: ship.id };
  }
  if (does === "editShip") {
    const ship = shipOf(b.id);
    if (!ship) return { error: "No such ship." };
    const f = b.fields || {};
    const next = cleanShip({ ...ship, ...f, id: ship.id,
      weapons: Array.isArray(f.weapons) ? f.weapons.map((w) => { const old = ship.weapons.find((x) => x.id === w.id) || {}; return { ...old, ...w }; }) : ship.weapons,
      mishaps: ship.mishaps, roll: ship.roll });
    if (next.hp > next.maxHp) next.hp = next.maxHp;
    Object.assign(ship, next);
    if (ship.side !== "party") for (const [pid, v] of Object.entries(sea.stations)) if (v.ship === ship.id) delete sea.stations[pid];
    return { msg: `${ship.name} saved.` };
  }
  if (does === "removeShip") {
    const ship = shipOf(b.id);
    if (!ship) return { error: "No such ship." };
    sea.ships = sea.ships.filter((x) => x !== ship);
    for (const [pid, v] of Object.entries(sea.stations)) if (v.ship === ship.id) delete sea.stations[pid];
    delete F.pick[ship.id];
    if (F.party === ship.id) { F.on = false; F.party = ""; }
    return { msg: `${ship.name} removed.` };
  }
  if (does === "fightStart") {
    const p = shipOf(b.party) || sea.ships.find((x) => x.side === "party" && !x.hidden);
    if (!p || p.side !== "party") return { error: "Add the party's ship first." };
    if (!foes().length) return { error: "Add an enemy ship (and make sure it isn't hidden)." };
    Object.assign(F, { on: true, round: 1, party: p.id, pick: {} });
    const band = BAND_IDS.includes(b.band) ? b.band : "long";
    for (const x of sea.ships) { x.roll = null; x.gauge = false; x.trim = false; if (x.side === "foe") x.band = band; for (const w of x.weapons) w.fired = 0; }
    post(`A fight at sea: ${p.name} against ${foes().map((x) => x.name).join(", ")}, at ${bandLabel(band)} range. Round 1: helm checks.`);
    return { msg: "The fight is on." };
  }
  if (does === "nextRound") {
    if (!F.on) return { error: "There's no fight at sea going on." };
    F.round += 1; F.pick = {};
    const manned = new Set(Object.values(sea.stations).filter((v) => v.st.startsWith("w:")).map((v) => v.st.slice(2)));
    post(`Round ${F.round}: helm checks.`);
    for (const x of [party, ...foes()].filter(Boolean)) for (const l of roundStart(rng, x, manned)) post(l);
    return { msg: `Round ${F.round}.` };
  }
  if (does === "fightEnd") {
    F.on = false; F.pick = {};
    for (const x of sea.ships) { x.roll = null; x.gauge = false; x.trim = false; }
    post("The fight at sea is over.");
    return { msg: "Fight over." };
  }
  if (does === "damage" || does === "heal") {
    const ship = shipOf(b.ship), n = Math.max(0, Math.min(5000, Math.round(Number(b.amount) || 0)));
    if (!ship || !n) return { error: "Choose a ship and an amount." };
    if (does === "heal") { ship.hp = Math.min(ship.maxHp, ship.hp + n); if (ship.hp >= ship.maxHp / 2) ship.half = false; post(`${ship.name}'s hull is repaired by ${n}⟦hp:${ship.id}:${ship.hp}/${ship.maxHp}⟧.`); return { msg: "Repaired." }; }
    const r = hullDamage(rng, ship, n, { through: !!b.through });
    post(r.text);
    return { msg: stripMarks(r.text) };
  }
  if (does === "mishap") {
    const ship = shipOf(b.ship);
    if (!ship) return { error: "Choose a ship." };
    const r = addMishap(rng, ship, MISHAPS.some((m) => m.kind === b.kind) ? b.kind : undefined);
    post(r.text);
    return { msg: r.text };
  }
  if (does === "clearMishap") {
    const ship = shipOf(b.ship);
    if (!ship) return { error: "Choose a ship." };
    ship.mishaps = ship.mishaps.filter((m) => m.id !== b.mishap);
    return { msg: "Cleared." };
  }
  if (does === "unstation") { delete sea.stations[str(b.pid, 20)]; return { msg: "Done." }; }
  if (does === "voyageStart") {
    Object.assign(V, { on: true, name: str(b.name, 60) || "A voyage", legs: int(b.legs, 1, 30, 4), done: 0, supplies: int(b.supplies, 0, 999, 10), leg: null, history: [] });
    post(`A voyage begins: ${V.name}, ${V.legs} legs, ${V.supplies} days of supplies.`);
    return seaAction(sea, { dm, b: { do: "nextLeg" }, rng, feed });
  }
  if (does === "nextLeg") {
    if (!V.on) return { error: "Start a voyage first." };
    if (V.leg) {
      const L = V.leg, moved = !!L.nav && L.nav.result !== "lost" && (L.weather !== "calm" || !!b.rowed);
      V.history.push({ n: L.n, weather: L.weather, result: L.nav ? L.nav.result : "none", event: L.event ? L.event.text : "", shown: L.shown, moved });
      V.supplies = Math.max(0, V.supplies - 1);
      if (moved) V.done += 1;
      post(`Leg ${L.n} ends: ${moved ? "progress" : "no progress"} (${V.done} of ${V.legs}). Supplies: ${V.supplies} days.`);
      if (V.done >= V.legs) { V.leg = null; V.on = false; post(`${V.name}: the ship arrives.`); return { msg: "Arrived!" }; }
    }
    const d6 = rng(6), w = weatherFor(d6);
    V.leg = { n: (V.history.at(-1)?.n || 0) + 1, weather: w.id, dc: w.dc, nav: null, event: null, shown: false, rough: "" };
    post(`Leg ${V.leg.n}: ${w.name} (navigation DC ${w.dc}). ${w.text}`);
    if (w.id === "storm") {
      const ship = party || sea.ships.find((x) => x.side === "party" && !x.hidden);
      if (ship) { const d = rollDice("2d10", rng); post(`The storm batters ${ship.name}: ${hullDamage(rng, ship, d.total, { through: true }).text}`); }
    }
    return { msg: `Leg ${V.leg.n}: ${w.name}.` };
  }
  if (does === "event") {
    if (!V.leg) return { error: "There's no voyage leg right now." };
    if (!V.events.length) return { error: "The event table is empty." };
    const n = rng(V.events.length);
    V.leg.event = { n, text: V.events[n - 1] }; V.leg.shown = false;
    return { msg: `Event ${n}: ${V.events[n - 1]}` };
  }
  if (does === "showEvent") {
    if (!V.leg?.event) return { error: "Roll an event first." };
    V.leg.shown = !!b.show;
    if (V.leg.shown) post(`Leg ${V.leg.n}: ${V.leg.event.text}`);
    return { msg: V.leg.shown ? "Shown to the players." : "Hidden from the players." };
  }
  if (does === "events") {
    const list = (Array.isArray(b.list) ? b.list : []).map((e) => str(e, 300)).filter(Boolean).slice(0, 40);
    V.events = list.length ? list : [...DEFAULT_EVENTS];
    return { msg: `Event table saved (${V.events.length}).` };
  }
  if (does === "voyageEdit") {
    if (b.name !== undefined) V.name = str(b.name, 60) || V.name;
    if (b.legs !== undefined) V.legs = int(b.legs, 1, 30, V.legs);
    if (b.supplies !== undefined) V.supplies = int(b.supplies, 0, 999, V.supplies);
    return { msg: "Saved." };
  }
  if (does === "voyageEnd") { V.on = false; V.leg = null; post(`${V.name || "The voyage"} ends.`); return { msg: "Voyage ended." }; }
  if (does === "clearLog") { sea.log = []; return { msg: "Log cleared." }; }
  return { error: "Unknown action." };
}
