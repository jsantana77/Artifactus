/* Wild magic: a d20 after a Wild Magic sorcerer's spell, and on a surge a roll on a table whose effect the app carries out
   (rolls the dice, heals or hurts whoever is in range with their own saving throws, gives temporary hit points, gives back or
   takes away a spell slot or sorcery points), or describes it when it's something to play out.

   The rules, by each sorcerer's edition (the campaign can pick one for everyone):
     2014: right after a sorcerer spell of 1st level or higher, the DM can have them roll a d20; a 1 surges. (The campaign can say
           "always roll".) With Tides of Chaos used, the DM can have them surge straight away, which gives Tides back.
     2024: once a turn, right after a sorcerer spell cast with a spell slot, they can roll a d20; a 20 surges. With Tides of Chaos
           used, the next such spell surges by itself and gives Tides back.
   The DM can also make anyone surge, from any table (a wild magic zone, a cursed relic...).

   The Player's Handbook's own surge table is the book's text, so it isn't here. The starter table below is our own, written for
   this app; every table is the DM's to change, add to, or replace with the book's entries (state.wild.tables).
     table: { id, name, die (100, 20, 12, 10, 8, 6, 4), rows: [{ lo, hi, text, fx: [effect] }] }
     effect: { k: "damage" | "save" | "heal" | "temp" | "slot" | "loseslot" | "sorc" | "note",
               who: "self" | "near" (everyone within r ft, them too) | "others" (everyone else within r ft) | "nearest" (the nearest
                    other creature within r ft), r (feet), dice ("2d8", "1d10+{lvl}"), type (damage type),
               save (an ability: the targets save), half (half damage on a save), fail (what a failed save does, for "save"),
               drain (they regain half the damage dealt) }
   In a row's text, {dc} is their spell save DC, {lvl} their level, and dice in braces ({1d4}) are rolled. */
import { classList } from "./multiclass.js";

export const DIES = [100, 20, 12, 10, 8, 6, 4];
export const FX_KINDS = { damage: "Damage", save: "A saving throw (no damage)", heal: "Healing", temp: "Temporary hit points", slot: "Regain a spell slot", loseslot: "Lose a spell slot", sorc: "Regain sorcery points", note: "Nothing to roll (described)" };
export const WHO = { self: "Them", near: "Everyone within range, them too", others: "Everyone else within range", nearest: "The nearest other creature in range" };
const ABILS = ["str", "dex", "con", "int", "wis", "cha"];
const DTYPES = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"];
const str = (v, n) => String(v ?? "").slice(0, n);
const rid = () => Math.random().toString(36).slice(2, 9);

/* ---------- the starter table (ours) ---------- */
const D = (dice, type, who, r, save = "", half = true, extra = {}) => ({ k: "damage", dice, type, who, r, save, half, ...extra });
const SV = (save, who, r, fail) => ({ k: "save", who, r, save, fail });
const HL = (dice, who = "self", r = 0) => ({ k: "heal", dice, who, r });
const N = () => ({ k: "note" });
const ROWS = [
  ["A pulse of raw force bursts out of you. Every other creature within 10 feet makes a Dexterity save (DC {dc}) or takes 2d8 force damage, half as much on a success.", [D("2d8", "force", "others", 10, "dex")]],
  ["Warm light floods your veins: you regain 2d8 hit points.", [HL("2d8")]],
  ["Every candle, torch and lantern within 60 feet gutters out, and for a heartbeat the shadows lean toward you.", [N()]],
  ["You blink out and reappear up to 30 feet away, in a space you can see. Move your token there.", [N()]],
  ["Frost races out from your feet. You and each creature within 15 feet make a Constitution save (DC {dc}) or take 2d6 cold damage, half as much on a success.", [D("2d6", "cold", "near", 15, "con")]],
  ["A shimmering ward wraps around you: you gain 2d6 + 2 temporary hit points.", [{ k: "temp", dice: "2d6+2", who: "self", r: 0 }]],
  ["For the next {1d6} minutes your voice comes out as a whisper from somewhere just behind you.", [N()]],
  ["The spell's leftover power flows back into you: you regain your lowest expended spell slot.", [{ k: "slot", who: "self", r: 0 }]],
  ["Lightning arcs from your fingertips to the nearest creature within 30 feet: it makes a Dexterity save (DC {dc}) or takes 3d6 lightning damage, half as much on a success.", [D("3d6", "lightning", "nearest", 30, "dex")]],
  ["Moths made of ash pour from your sleeves and scatter, leaving soot on everything within 10 feet.", [N()]],
  ["Your eyes glow a sickly green for the next hour, shedding dim light 10 feet in front of you.", [N()]],
  ["A wave of vitality rolls out: you and every creature within 20 feet regain 1d8 hit points.", [HL("1d8", "near", 20)]],
  ["The floor cracks beneath you. Each other creature within 10 feet makes a Strength save (DC {dc}) or falls prone.", [SV("str", "others", 10, "falls prone")]],
  ["Grave-cold mist coils around you: until the end of your next turn, attacks against you have disadvantage.", [N()]],
  ["Necrotic hunger lashes out at the nearest creature within 30 feet: it takes 2d10 necrotic damage, and you regain hit points equal to half of it.", [D("2d10", "necrotic", "nearest", 30, "", false, { drain: true })]],
  ["For the next minute you float an inch above the ground and leave no footprints.", [N()]],
  ["Thunder booms out of you, heard 300 feet away. You and each creature within 10 feet make a Constitution save (DC {dc}) or take 2d6 thunder damage, half as much on a success.", [D("2d6", "thunder", "near", 10, "con")]],
  ["Your spell echoes: every creature within 30 feet hears it whispered back to them in your voice.", [N()]],
  ["Sorcerous power rushes back into you: you regain 1d4 sorcery points.", [{ k: "sorc", dice: "1d4", who: "self", r: 0 }]],
  ["Your hair turns bone-white, and stays that way until you finish a long rest.", [N()]],
  ["A flash of searing light: each other creature within 15 feet makes a Constitution save (DC {dc}) or takes 2d8 radiant damage and is blinded until the end of its next turn.", [D("2d8", "radiant", "others", 15, "con", false)]],
  ["You slip sideways through the world and trade places with the nearest creature within 30 feet. Move both tokens.", [N()]],
  ["Your skin hardens like old bark: +2 to your armor class until the end of your next turn.", [N()]],
  ["Spores puff out of you. Each other creature within 5 feet makes a Constitution save (DC {dc}) or takes 1d10 poison damage.", [D("1d10", "poison", "others", 5, "con", false)]],
  ["Flames lick across your body without burning you. Until the end of your next turn, anything that hits you with a melee attack takes 1d6 fire damage.", [N()]],
  ["The magic bites back: you take 2d6 psychic damage.", [D("2d6", "psychic", "self", 0)]],
  ["Cold light knits your wounds: you regain 4d4 hit points.", [HL("4d4")]],
  ["For {1d4} rounds you understand every spoken language, and everyone who hears you understands you.", [N()]],
  ["A gale howls out of you. Each other creature within 15 feet makes a Strength save (DC {dc}) or is pushed 10 feet straight away from you.", [SV("str", "others", 15, "pushed 10 feet away")]],
  ["Your reflection stops keeping up with you: for {1d4} hours, mirrors show you a few seconds late.", [N()]],
  ["Acid sweats from your palms. The nearest creature within 5 feet makes a Dexterity save (DC {dc}) or takes 3d4 acid damage, half as much on a success.", [D("3d4", "acid", "nearest", 5, "dex")]],
  ["Spectral chains rattle around you for the next minute. Everyone within 10 feet can hear them.", [N()]],
  ["Your blood sings with the spell: you gain 1d10 + your level in temporary hit points.", [{ k: "temp", dice: "1d10+{lvl}", who: "self", r: 0 }]],
  ["Gravity slips. You and every creature within 20 feet rise 5 feet into the air, and drift down again at the end of your next turn.", [N()]],
  ["A ring of cold blue fire flares around you: you and each creature within 10 feet take 1d8 cold damage.", [D("1d8", "cold", "near", 10)]],
  ["You can't stop humming the same three notes for the next minute. Your Stealth checks have disadvantage.", [N()]],
  ["The surge mends you: you regain 3d8 hit points.", [HL("3d8")]],
  ["A wailing spirit tears out of you and flies off screaming. Each other creature within 30 feet makes a Wisdom save (DC {dc}) or is frightened of you until the end of its next turn.", [SV("wis", "others", 30, "frightened of you until the end of its next turn")]],
  ["All sound within 20 feet of you stops for {1d4} rounds: no one there can talk, or cast spells with spoken words.", [N()]],
  ["Your shadow lashes out at the nearest creature within 10 feet: it makes a Dexterity save (DC {dc}) or takes 2d6 necrotic damage, half as much on a success.", [D("2d6", "necrotic", "nearest", 10, "dex")]],
  ["You turn as clear as glass: you're invisible until the start of your next turn.", [N()]],
  ["Arcane sparks scatter: you and every creature within 20 feet take 1d4 force damage.", [D("1d4", "force", "near", 20)]],
  ["Time stretches around you: you can take one extra action on your next turn, but then you can't take reactions until the end of the turn after.", [N()]],
  ["The spell burns a little too hot: you lose your lowest unspent spell slot.", [{ k: "loseslot", who: "self", r: 0 }]],
  ["A soft, healing rain falls within 30 feet of you: every creature there regains 2d4 hit points.", [HL("2d4", "near", 30)]],
  ["For {1d4} rounds a pair of ghostly hands follows you, and once each round fetches or carries something small for you.", [N()]],
  ["Searing light pours out of you: you take 1d10 radiant damage, and each other creature within 10 feet makes a Dexterity save (DC {dc}) or takes 1d10 radiant damage, half as much on a success.", [D("1d10", "radiant", "self", 0), D("1d10", "radiant", "others", 10, "dex")]],
  ["Your next spell within the next minute needs no spell slot.", [N()]],
  ["Lightning crawls over your skin. Each other creature within 5 feet makes a Dexterity save (DC {dc}) or takes 2d8 lightning damage, half as much on a success, and you regain 1d8 hit points.", [D("2d8", "lightning", "others", 5, "dex"), HL("1d8")]],
  ["Wild power floods you: you regain all your expended sorcery points.", [{ k: "sorc", dice: "all", who: "self", r: 0 }]],
];
export const STARTER = { id: "starter", name: "Wild magic (starter table)", die: 100, rows: ROWS.map(([text, fx], i) => ({ lo: i * 2 + 1, hi: i * 2 + 2, text, fx })) };

/* ---------- cleaning ---------- */
function cleanFx(f) {
  const k = Object.keys(FX_KINDS).includes(f?.k) ? f.k : "note";
  const out = { k, who: Object.keys(WHO).includes(f?.who) ? f.who : "self", r: Math.max(0, Math.min(300, Math.round(Number(f?.r)) || 0)) };
  if (["damage", "heal", "temp", "sorc"].includes(k)) out.dice = str(f?.dice, 20).trim().replace(/\s+/g, "") || (k === "sorc" ? "1d4" : "1d6");
  if (k === "damage") { out.type = DTYPES.includes(f?.type) ? f.type : "force"; out.half = f?.half !== false; if (f?.drain) out.drain = true; }
  if (k === "damage" || k === "save") out.save = ABILS.includes(f?.save) ? f.save : k === "save" ? "dex" : "";
  if (k === "save") out.fail = str(f?.fail, 80);
  if (["temp", "slot", "loseslot", "sorc"].includes(k)) { out.who = "self"; out.r = 0; }
  return out;
}
export function cleanTable(t) {
  const die = DIES.includes(Number(t?.die)) ? Number(t.die) : 100;
  const rows = (Array.isArray(t?.rows) ? t.rows : []).slice(0, 100).map((r) => {
    const lo = Math.max(1, Math.min(die, Math.round(Number(r?.lo)) || 1)), hi = Math.max(lo, Math.min(die, Math.round(Number(r?.hi)) || lo));
    return { lo, hi, text: str(r?.text, 500), fx: (Array.isArray(r?.fx) ? r.fx : []).slice(0, 4).map(cleanFx) };
  }).filter((r) => r.text.trim()).sort((a, b) => a.lo - b.lo);
  return { id: String(t?.id || rid()).replace(/[^a-z0-9]/gi, "").slice(0, 12) || rid(), name: str(t?.name, 60).trim() || "Wild magic", die, rows };
}
/* The tables a campaign has (the starter one until the DM makes their own). */
export function tablesOf(state) {
  const list = (Array.isArray(state?.wild?.tables) ? state.wild.tables : []).map(cleanTable).filter((t) => t.rows.length);
  return list.length ? list : [STARTER];
}
/* Gaps and overlaps in a table's numbers, as a sentence (or ""). */
export function rangeProblems(t) {
  const hit = new Array(t.die + 1).fill(0);
  for (const r of t.rows) for (let n = r.lo; n <= r.hi; n++) hit[n]++;
  const miss = [], twice = [];
  for (let n = 1; n <= t.die; n++) { if (!hit[n]) miss.push(n); if (hit[n] > 1) twice.push(n); }
  const span = (l) => { const out = []; for (let i = 0; i < l.length; i++) { let j = i; while (j + 1 < l.length && l[j + 1] === l[j] + 1) j++; out.push(i === j ? `${l[i]}` : `${l[i]}–${l[j]}`); i = j; } return out.join(", "); };
  return [miss.length ? `No row for ${span(miss)}.` : "", twice.length ? `More than one row for ${span(twice)}.` : ""].filter(Boolean).join(" ");
}

/* ---------- who surges, and how ---------- */
export const wildLevel = (c) => classList(c).find((e) => e.cls === "Sorcerer" && /wild magic/i.test(e.sub || ""))?.level || 0;
export const isWildSorcerer = (c) => wildLevel(c) > 0;
/* "2014" or "2024": the campaign's choice, or the character's own: a 2024 species, or a 2024 feat (every 2024 background gives one),
   means the 2024 rules. (A species from the newer books works with either, so it says nothing by itself.) */
export function wildRule(c, rules) {
  const pick = rules?.wild?.ed;
  if (pick === "2014" || pick === "2024") return pick;
  if (/^s24-/.test(String(c?.race?.id || ""))) return "2024";
  return (Array.isArray(c?.feats) ? c.feats : []).some((f) => /^(o24|g24)-/.test(String(f?.fid || ""))) ? "2024" : "2014";
}
/* A spell counts as a sorcerer spell if the library says sorcerers have it, or (not knowing) if they're a sorcerer at all. */
export function sorcererSpell(entry, c) {
  const cls = String(entry?.classes || "");
  if (cls.trim()) return /sorcerer/i.test(cls);
  return classList(c).some((e) => e.cls === "Sorcerer");
}

/* ---------- carrying a surge out ----------
   ctx: { rng(n), table, roll (a number already rolled, or null to roll one), caster: { id, name, x, y, size, pc, dc, level },
          ents: [{ id, name, type, x, y, size, hidden, down }], grid: { size, mapW, mapH },
          info(ent) -> target for resolveAction ({ id, name, ac, save, resist, immune }), resolve (actionrules' resolveAction) }
   Returns the result: { type: "surge", name, actor, roll, die, row: { lo, hi }, text, effects: [sub-results], targets (merged, with
   dealt and healed, for the Apply buttons), shots: [], notes, sheet: { temp, slot, loseslot, sorc } (for the server to write) }. */
export async function runSurge(ctx) {
  const { rng, table } = ctx;
  const roll = ctx.roll ?? rng(table.die);
  const row = table.rows.find((r) => roll >= r.lo && roll <= r.hi) || null;
  const me = ctx.caster;
  const out = { type: "surge", name: "Wild Magic Surge", actor: { id: me.id, name: me.name }, roll, die: table.die, table: table.name, row: row ? { lo: row.lo, hi: row.hi } : null, text: "", effects: [], targets: [], shots: [], notes: [], sheet: {} };
  if (!row) { out.text = `Nothing on "${table.name}" for ${roll}.`; return out; }
  const rollIn = (expr) => { const p = String(expr).replace(/\{lvl\}/g, String(me.level || 1)); return rollExpr(p, rng); };
  out.text = row.text.replace(/\{dc\}/g, String(me.dc ?? "?")).replace(/\{lvl\}/g, String(me.level || 1))
    .replace(/\{(\d*d\d+(?:[+-]\d+)?)\}/gi, (_, e) => { const r = rollIn(e); return r ? `${r.total}` : e; });
  // feet between two tokens, the 5e way (diagonals count as 5 feet), edge to edge for big creatures
  const g = Number(ctx.grid?.size) > 0 ? Number(ctx.grid.size) : 60, W = Number(ctx.grid?.mapW) || 1, Hh = Number(ctx.grid?.mapH) || 1;
  const feet = (a, b) => {
    const sq = Math.max(Math.abs((a.x - b.x) * W), Math.abs((a.y - b.y) * Hh)) / g;
    return Math.max(0, Math.round((sq - ((Number(a.size) || 1) - 1) / 2 - ((Number(b.size) || 1) - 1) / 2) * 5));
  };
  const others = (ctx.ents || []).filter((e) => e.id !== me.id && e.type !== "object" && !e.down && Number.isFinite(e.x));
  const meEnt = (ctx.ents || []).find((e) => e.id === me.id);
  const pick = (f) => {
    if (f.who === "self") return meEnt ? [meEnt] : [];
    if (!meEnt) return [];
    const near = others.filter((e) => feet(meEnt, e) <= f.r);
    if (f.who === "nearest") return near.sort((a, b) => feet(meEnt, a) - feet(meEnt, b)).slice(0, 1);
    return f.who === "near" ? [meEnt, ...near] : near;
  };
  const merged = new Map();
  const add = (t) => { const m = merged.get(t.id) || { id: t.id, name: t.name, ac: null, outcome: "none", dealt: 0, healed: 0, save: null, hits: 0, shots: 0 }; m.dealt += t.dealt || 0; m.healed += t.healed || 0; if (t.save) m.save = t.save; if (t.outcome && t.outcome !== "none") m.outcome = t.outcome; merged.set(t.id, m); };
  for (const f of row.fx) {
    if (f.k === "note") continue;
    if (f.k === "damage" || f.k === "save") {
      const who = pick(f);
      if (!who.length) { out.effects.push({ type: "none", name: f.k === "save" ? "Saving throw" : `${f.type} damage`, targets: [], shots: [], notes: [f.who === "nearest" ? `No one within ${f.r} feet.` : "No one in range."] }); continue; }
      const targets = await Promise.all(who.map((e) => ctx.info(e)));
      const action = { type: "attack", name: f.k === "save" ? `Saving throw (${f.fail || "the effect"})` : `${f.dice} ${f.type}`, bonus: null, noRoll: true, magical: true,
        damage: f.k === "save" ? [] : [{ dice: f.dice.replace(/\{lvl\}/g, String(me.level || 1)), type: f.type }],
        ...(f.save ? { save: { ability: f.save, dc: Number.isFinite(Number(me.dc)) ? Number(me.dc) : null, onSave: f.half ? "half damage" : "" } } : {}) };
      if (!f.save) {   // no save: it simply hits everyone it reaches
        const dmg = rollIn(action.damage[0].dice);
        const sub = { type: "auto", name: action.name, actor: out.actor, targets: [], shots: [], notes: [] };
        for (const t of targets) { const tr = { id: t.id, name: t.name, ac: null, outcome: "auto", dealt: 0, healed: 0, save: null, hits: 1, shots: 1 }; sub.targets.push(tr); sub.shots.push({ target: t.id, roll: null, outcome: "auto", damage: { total: dmg.total, detail: dmg.detail, parts: [{ type: f.type, total: dmg.total, detail: dmg.detail }] } }); tr.dealt = dmg.total; }
        // resistances and immunities, the same way as any attack
        const res = ctx.resolve.applyDefenses(sub, { targets, action });
        out.effects.push(res); res.targets.forEach(add);
        if (f.drain) { const total = res.targets.reduce((s, t) => s + (t.dealt || 0), 0), back = Math.floor(total / 2); if (meEnt && back > 0) { const h = { type: "heal", name: "Drained life", actor: out.actor, targets: [{ id: meEnt.id, name: meEnt.name, outcome: "heal", healed: back, dealt: 0 }], heal: { total: back, detail: `half of ${total}` }, shots: [], notes: [] }; out.effects.push(h); h.targets.forEach(add); } }
        continue;
      }
      const res = ctx.resolve.resolveAction({ actor: out.actor, action, targets, rng, mode: "normal" });
      if (f.k === "save" && f.fail) res.notes.push(`On a failed save: ${f.fail}.`);
      out.effects.push(res); res.targets.forEach(add);
      if (f.drain) { const total = res.targets.reduce((s, t) => s + (t.dealt || 0), 0), back = Math.floor(total / 2); if (meEnt && back > 0) { const h = { type: "heal", name: "Drained life", actor: out.actor, targets: [{ id: meEnt.id, name: meEnt.name, outcome: "heal", healed: back, dealt: 0 }], heal: { total: back, detail: `half of ${total}` }, shots: [], notes: [] }; out.effects.push(h); h.targets.forEach(add); } }
      continue;
    }
    if (f.k === "heal") {
      const who = pick(f), r = rollIn(f.dice);
      if (!r) continue;
      const h = { type: "heal", name: `Healing (${f.dice})`, actor: out.actor, targets: who.map((e) => ({ id: e.id, name: e.name, outcome: "heal", healed: r.total, dealt: 0 })), heal: { total: r.total, detail: r.detail }, shots: [], notes: who.length ? [] : ["No one in range."] };
      out.effects.push(h); h.targets.forEach(add);
      continue;
    }
    if (f.k === "temp") { const r = rollIn(f.dice); if (r) { out.sheet.temp = Math.max(out.sheet.temp || 0, r.total); out.notes.push(`${me.name} gains ${r.total} temporary hit points (${r.detail}).`); } continue; }
    if (f.k === "slot") { out.sheet.slot = (out.sheet.slot || 0) + 1; continue; }
    if (f.k === "loseslot") { out.sheet.loseslot = (out.sheet.loseslot || 0) + 1; continue; }
    if (f.k === "sorc") {
      if (f.dice === "all") out.sheet.sorc = "all";
      else { const r = rollIn(f.dice); if (r) { out.sheet.sorc = (out.sheet.sorc === "all" ? "all" : (out.sheet.sorc || 0) + r.total); out.notes.push(`${me.name} regains ${r.total} sorcery points (${r.detail}).`); } }
      continue;
    }
  }
  out.targets = [...merged.values()];
  return out;
}
/* Dice from a formula like "2d6+2" with the given die roller; null if it isn't one. */
export function rollExpr(expr, rng) {
  const s = String(expr || "").replace(/\s+/g, "").replace(/−/g, "-");
  const terms = s.match(/[+-]?[^+-]+/g);
  if (!terms || terms.join("") !== s) return null;
  let total = 0;
  const bits = [];
  for (const t of terms) {
    const m = /^([+-]?)(\d*)d(\d+)$/i.exec(t);
    if (m) {
      const n = Math.min(40, Number(m[2] || 1)), sides = Number(m[3]), sign = m[1] === "-" ? -1 : 1;
      if (sides < 2 || sides > 1000) return null;
      const rolls = Array.from({ length: n }, () => rng(sides));
      total += sign * rolls.reduce((a, b) => a + b, 0);
      bits.push(`${sign < 0 ? "- " : bits.length ? "+ " : ""}${n}d${sides} [${rolls.join(", ")}]`);
    } else if (/^[+-]?\d+$/.test(t)) { const v = Number(t); total += v; bits.push(`${v < 0 ? "-" : "+"} ${Math.abs(v)}`); }
    else return null;
  }
  return { total, detail: bits.join(" ") };
}
