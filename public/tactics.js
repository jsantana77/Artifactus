/* Combat suggestions for the DM. On an enemy's or NPC's turn: who it could go after and why, with the numbers (the chance to hit
   each target's armor class, the average damage, the chance to drop them), who an area attack or spell would catch, reach and
   opportunity attacks, reminders from its traits, legendary actions, when it might break and run, and how the fight is going.
   Worked out from the map, the stat blocks and the players' sheets, with the same rules the rest of the app uses (this table's
   critical hits roll the damage and double it). Suggestions only: the DM decides. Nothing here touches a page. */
import { parseDiceExpr, classifySpell, scaleSpell, modOf, parseSaveList, parseDefenses } from "./actionrules.js";
import { areaFrom, tokensIn, isAimed, areaLabel } from "./aoe.js";
import { gapSquares } from "./engage.js";
import { profByCr } from "./npcgear.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pct = (p) => `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
const round1 = (n) => Math.round(n * 10) / 10;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const numWord = (w) => NUM[String(w).toLowerCase()] ?? (Number(w) || 0);
const COUNT_WORD = ["", "", "two", "three", "four", "five", "six"];
const listText = (a) => (a.length <= 1 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
const ABIL_WORD = { strength: "str", dexterity: "dex", constitution: "con", intelligence: "int", wisdom: "wis", charisma: "cha" };
const ABIL_NAME = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };

/* ---------- probabilities ---------- */
/* The chance an attack roll hits (a 1 always misses, a 20 always hits and is a critical hit). mode: "adv" | "dis" | "" */
export function hitChance(bonus, ac, mode = "") {
  let n = 0;
  for (let r = 2; r <= 19; r++) if (r + bonus >= ac) n++;
  const h = (n + 1) / 20, c = 1 / 20;
  if (mode === "adv") return { hit: 1 - (1 - h) ** 2, crit: 1 - (1 - c) ** 2 };
  if (mode === "dis") return { hit: h * h, crit: c * c };
  return { hit: h, crit: c };
}
/* The chance a saving throw succeeds (no automatic successes or failures on a save). */
export const saveChance = (bonus, dc) => Math.max(0, Math.min(1, (21 - (dc - bonus)) / 20));

/* A damage distribution: { lo, p[] }, the value lo + i with probability p[i]. */
const MAXLEN = 4000;
const point = (v) => ({ lo: v, p: [1] });
function conv(a, b) {
  if (!a || !b) return null;
  if (a.p.length + b.p.length > MAXLEN) return null;
  const p = new Array(a.p.length + b.p.length - 1).fill(0);
  for (let i = 0; i < a.p.length; i++) { const x = a.p[i]; if (x) for (let j = 0; j < b.p.length; j++) p[i + j] += x * b.p[j]; }
  return { lo: a.lo + b.lo, p };
}
function mapDist(d, f) {
  if (!d) return null;
  const vals = new Map();
  d.p.forEach((x, i) => { if (x) { const v = f(d.lo + i); vals.set(v, (vals.get(v) || 0) + x); } });
  const lo = Math.min(...vals.keys()), hi = Math.max(...vals.keys());
  if (hi - lo + 1 > MAXLEN) return null;
  const p = new Array(hi - lo + 1).fill(0);
  for (const [v, x] of vals) p[v - lo] += x;
  return { lo, p };
}
function mix(parts) {   // [[weight, dist], ...]
  const live = parts.filter(([w, d]) => w > 1e-9 && d);
  if (!live.length) return point(0);
  const lo = Math.min(...live.map(([, d]) => d.lo)), hi = Math.max(...live.map(([, d]) => d.lo + d.p.length - 1));
  const p = new Array(hi - lo + 1).fill(0);
  for (const [w, d] of live) d.p.forEach((x, i) => { p[d.lo + i - lo] += w * x; });
  return { lo, p };
}
const mean = (d) => (d ? d.p.reduce((s, x, i) => s + x * (d.lo + i), 0) : 0);
const atLeast = (d, v) => (d ? d.p.reduce((s, x, i) => s + (d.lo + i >= v ? x : 0), 0) : 0);
const distCache = new Map();
/* "2d6+3": its distribution (never below 0). */
export function diceDist(expr) {
  const key = String(expr || "").replace(/\s+/g, "").replace(/−/g, "-");
  if (distCache.has(key)) return distCache.get(key);
  const pe = parseDiceExpr(key);
  let d = null;
  if (pe) {
    d = point(pe.flat);
    for (const die of pe.dice) {
      const one = { lo: die.sign > 0 ? 1 : -die.sides, p: new Array(die.sides).fill(1 / die.sides) };
      for (let k = 0; k < die.n && d; k++) d = conv(d, one);
    }
    d = mapDist(d, (v) => Math.max(0, v));
  }
  distCache.set(key, d);
  return d;
}
export const diceAvg = (expr) => mean(diceDist(expr));

/* The damage of one hit against this target: each part halved if they resist its type, gone if they're immune. */
function hitDist(damage, tgt, extra = []) {
  let d = point(0);
  for (const part of [...damage, ...extra]) {
    let pd = diceDist(part.dice);
    if (!pd) continue;
    const t = String(part.type || "").toLowerCase();
    if (t && (tgt.immune || []).includes(t)) continue;
    if (t && (tgt.resist || []).includes(t)) pd = mapDist(pd, (v) => Math.floor(v / 2));
    d = conv(d, pd);
    if (!d) return null;
  }
  return d;
}
const hitAvg = (damage, tgt, extra = []) => [...damage, ...extra].reduce((s, part) => {
  const t = String(part.type || "").toLowerCase();
  if (t && (tgt.immune || []).includes(t)) return s;
  return s + diceAvg(part.dice) / (t && (tgt.resist || []).includes(t) ? 2 : 1);
}, 0);

/* ---------- reading a stat block ---------- */
const reachOfText = (s) => { const m = /reach\s+(\d+)\s*f/i.exec(String(s || "")); return m ? Number(m[1]) : null; };
const rangeOfText = (s) => { const m = /range\s+(\d+)(?:\s*\/\s*(\d+))?\s*f/i.exec(String(s || "")); return m ? [Number(m[1]), Number(m[2] || m[1])] : null; };
const DMG_RE = /(\d+)\s*\(\s*(\d*d\d+(?:\s*[+\-−]\s*\d+)?)\s*\)\s*([a-z]+)\s+damage/gi;
/* The damage in a sentence like "Hit: 5 (1d8 + 1) slashing damage plus 7 (2d6) fire damage" (an "or …" alternative is left out). */
function damageFromText(text) {
  const out = [];
  let last = -1;
  for (const m of String(text || "").matchAll(DMG_RE)) {
    const between = last < 0 ? "" : text.slice(last, m.index);
    if (last >= 0 && !/\bplus\b|\band\b/i.test(between)) break;
    if (last >= 0 && /\bor\b/i.test(between)) break;
    out.push({ dice: m[2].replace(/\s+/g, "").replace(/−/g, "-"), type: m[3].toLowerCase() });
    last = m.index + m[0].length;
    if (out.length >= 4) break;
  }
  return out;
}
/* "Melee Weapon Attack: +3 to hit, reach 5 ft., one target. Hit: 5 (1d8 + 1) slashing damage" written out in a description. */
export function attackFromText(name, text) {
  const t = String(text || "");
  const m = /(melee or ranged|melee|ranged)\s+(?:weapon|spell)\s+attack:\s*([+\-−]\s*\d+)\s+to hit/i.exec(t);
  if (!m) return null;
  const hitAt = t.search(/\bhit:/i);
  const damage = damageFromText(hitAt >= 0 ? t.slice(hitAt) : t);
  if (!damage.length) return null;
  const k = m[1].toLowerCase();
  return { name: String(name || "Attack").trim(), kind: k === "melee or ranged" ? "either" : k, bonus: Number(m[2].replace(/[\s−]/g, (c) => (c === "−" ? "-" : ""))),
    reach: reachOfText(t) || (k === "ranged" ? null : 5), range: rangeOfText(t), damage, notes: "" };
}
/* An ability with a saving throw and damage ("Each creature within 10 ft. … DC 22 Dexterity saving throw or take 15 (2d6 + 8) …"). */
function saveFromText(name, text) {
  const t = String(text || "");
  const sv = /DC\s*(\d+)\s+(strength|dexterity|constitution|intelligence|wisdom|charisma)\s+saving throw/i.exec(t);
  if (!sv) return null;
  const damage = [...t.matchAll(DMG_RE)].slice(0, 2).map((m) => ({ dice: m[2].replace(/\s+/g, "").replace(/−/g, "-"), type: m[3].toLowerCase() }));
  if (!damage.length) return null;
  const within = /each creature within\s+(\d+)\s*(?:ft\.?|feet)\s+of\s+(?:the|it|him|her)\b/i.exec(t);
  return { name: String(name || "Ability").trim(), kind: "save", save: { ability: ABIL_WORD[sv[2].toLowerCase()], dc: Number(sv[1]), half: /half as much|half damage/i.test(t) },
    damage, area: areaFrom(t) || (within ? { shape: "sphere", size: Number(within[1]), self: true } : null), notes: t };
}
const parseSpeed = (s) => {
  const t = String(s || "").toLowerCase(), walk = /^\s*(\d+)\s*f/.exec(t), fly = /fly\s+(\d+)/.exec(t);
  return { walk: walk ? Number(walk[1]) : 30, fly: fly ? Number(fly[1]) : 0 };
};
const rangeFt = (s) => { const t = String(s || ""); if (/^touch/i.test(t)) return 5; if (/^self/i.test(t)) return 0; const m = /(\d+)\s*(?:feet|ft)/i.exec(t); return m ? Number(m[1]) : 60; };

/* Everything a creature could use on its turn: its attacks, abilities with saves, and damaging spells. */
export function optionsOf(cr, { spellOf = null } = {}) {
  const out = [], seen = new Set();
  const add = (o) => { const k = o.name.toLowerCase(); if (seen.has(k) || !o.damage?.length) return; seen.add(k); out.push(o); };
  for (const a of cr?.attacks || []) {
    if (a.kind === "other") continue;
    const damage = (a.damage || []).filter((d) => parseDiceExpr(d.dice));
    if (a.kind === "save") {
      if (!a.save) continue;
      add({ name: a.name || "Ability", kind: "save", save: { ability: a.save.ability, dc: a.save.dc, half: /half/i.test(a.save.onSave || "") || /half as much/i.test(a.notes || "") },
        damage, area: areaFrom(a.notes) || saveFromText(a.name, a.notes)?.area || null, recharge: /breath|recharge/i.test(`${a.name} ${a.notes}`), range: null, notes: a.notes || "" });
      continue;
    }
    if (a.bonus == null) continue;
    const rr = String(a.reach || "");
    add({ name: a.name || "Attack", kind: a.kind === "spell" ? (rangeOfText(rr) ? "ranged" : "melee") : a.kind, bonus: Number(a.bonus), reach: reachOfText(rr) || (a.kind === "ranged" ? null : 5),
      range: rangeOfText(rr) || (a.kind === "ranged" ? [80, 320] : null), damage, notes: a.notes || "", fromItem: a.fromItem || "" });
  }
  for (const f of cr?.features || []) {   // attacks written out in an action's description, and actions with saves
    if (f.type !== "action" && f.type !== "bonus") continue;
    if (/^multiattack/i.test(f.name)) continue;
    const a = attackFromText(f.name, f.text);
    if (a) { add(a); continue; }
    const s = saveFromText(f.name, f.text);
    if (s) add({ ...s, recharge: /recharge|breath/i.test(`${f.name} ${f.uses}`) });
  }
  for (const para of String(cr?.actions || "").split(/\n+/)) {   // a stat block written as text: "Scimitar. Melee Weapon Attack: …"
    const m = /^\s*([^.:]{2,40})[.:]\s*(.*)$/.exec(para);
    if (!m) continue;
    const a = attackFromText(m[1], m[2]);
    if (a) add(a);
    else { const s = saveFromText(m[1], m[2]); if (s) add({ ...s, recharge: /recharge|breath/i.test(m[1]) }); }
  }
  const sc = cr?.spellcasting;
  if (sc && spellOf) {
    const atk = sc.atk != null ? Number(sc.atk) : modOf(cr.abilities?.[sc.ability]) + profByCr(cr.cr);
    const dc = sc.dc != null ? Number(sc.dc) : 8 + modOf(cr.abilities?.[sc.ability]) + profByCr(cr.cr);
    const top = Math.max(0, ...Object.keys(sc.slots || {}).filter((k) => Number(sc.slots[k]) > 0).map(Number));
    for (const sp of sc.spells || []) {
      const e = spellOf(sp.name), lv = Number(sp.level) || 0;
      if (!e || (lv > 0 && !sc.innate && lv > top)) continue;
      const pr = classifySpell(e);
      if (!pr.damage.length) continue;
      const s = scaleSpell(pr, { level: lv, slot: lv, casterLevel: sc.level || 1 });
      const base = { name: sp.name, spell: lv, uses: sp.uses || "", damage: s.damage.filter((d) => parseDiceExpr(d.dice)), range: [rangeFt(e.range) || 5, rangeFt(e.range) || 5], area: areaFrom(e.desc) };
      if (pr.kind === "attack") add({ ...base, kind: pr.melee ? "melee" : "ranged", bonus: atk, reach: pr.melee ? 5 : null, range: pr.melee ? null : base.range, shots: s.shots || 1, area: null });
      else if (pr.kind === "save") add({ ...base, kind: "save", save: { ability: pr.ability, dc, half: pr.half } });
      else if (pr.kind === "auto") add({ ...base, kind: "auto", shots: s.shots || 1, area: null });
    }
  }
  return out;
}

/* Multiattack: "three attacks: one with its bite and two with its claws" -> [{ opt, count }]. */
export function routineOf(cr, opts) {
  const f = (cr?.features || []).find((x) => /^multiattack/i.test(x.name)) || (/multiattack[.:]\s*([^\n]*)/i.exec(String(cr?.actions || "")) ? { text: /multiattack[.:]\s*([^\n]*)/i.exec(cr.actions)[1] } : null);
  if (!f) return null;
  const t = String(f.text || "").toLowerCase().split(/\.\s+or\b/)[0];   // ("… Or the captain makes two ranged attacks": the first way)
  const plan = [];
  for (const o of opts) {
    if (o.kind === "save" || o.spell != null || o.kind === "auto") continue;
    const nm = o.name.toLowerCase().replace(/\s*\(.*\)\s*/g, "").trim(), stem = nm.replace(/s$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (!stem) continue;
    const m = new RegExp(`\\b(one|two|three|four|five|six|\\d+)\\s+(?:attacks?\\s+)?with\\s+its\\s+${stem}s?\\b`).exec(t)
      || new RegExp(`\\b(one|two|three|four|five|six|\\d+)\\s+${stem}s?\\s+attacks?\\b`).exec(t)
      || new RegExp(`makes\\s+(one|two|three|four|five|six|\\d+)\\s+(?:melee\\s+|ranged\\s+|weapon\\s+)?attacks?\\s*(?:with\\s+its\\s+)${stem}s?\\b`).exec(t);
    if (m) plan.push({ opt: o, count: numWord(m[1]) });
  }
  if (plan.length) return { text: f.text, plan };
  const g = /makes\s+(one|two|three|four|five|six|\d+)\s+(melee\s+|ranged\s+|weapon\s+)?attacks/.exec(t);
  if (!g) return null;
  const n = numWord(g[1]), kind = (g[2] || "").trim();
  const pool = opts.filter((o) => o.spell == null && o.kind !== "save" && o.kind !== "auto" && (kind === "ranged" ? o.kind !== "melee" : kind === "melee" ? o.kind !== "ranged" : true));
  return pool.length ? { text: f.text, plan: [{ opt: null, count: n, kind: kind || "any", pool }] } : null;
}

/* Trait reminders, by name (short notes in plain words). */
const TRAITS = [
  [/pack tactics/i, "pack"], [/martial advantage/i, "martial"], [/nimble escape/i, "nimble"], [/^aggressive/i, "aggressive"], [/blood frenzy/i, "frenzy"],
  [/^reckless/i, "reckless"], [/^flyby/i, "flyby"], [/sunlight sensitivity/i, "sun"], [/legendary resistance/i, "legres"], [/^regeneration/i, "regen"],
  [/^rampage/i, "rampage"], [/charge|pounce/i, "charge"], [/sneak attack/i, "sneak"], [/^parry/i, "parry"], [/frightful presence/i, "fright"],
];
function traitsOf(cr) {
  const out = {};
  for (const f of cr?.features || []) for (const [re, key] of TRAITS) if (re.test(f.name)) out[key] ||= f;
  const txt = String(cr?.traits || "") + "\n" + String(cr?.actions || "");
  for (const [re, key] of TRAITS) if (!out[key]) { const m = new RegExp(`(^|\\n)\\s*(${re.source.replace(/^\^/, "")})[^\\n]*`, "i").exec(txt); if (m) out[key] = { name: m[2], text: m[0], uses: "" }; }
  return out;
}

/* ---------- the turn ---------- */
const alive = (e) => e && !e.down && !(e.hp != null && Number(e.hp) <= 0);
const sideOfT = (e) => (e?.type === "pc" ? "party" : e?.type === "enemy" ? "foe" : e?.type === "npc" ? "party" : "");   // (an NPC in the fight is on the players' side)
const TIERS = [
  { key: "beast", label: "an animal (goes for whoever is nearest)" },
  { key: "simple", label: "simple-minded (goes for the nearest, weakest-looking target)" },
  { key: "smart", label: "fights smart (focuses on targets it can hurt)" },
  { key: "cunning", label: "cunning (goes after spellcasters, healers and the wounded)" },
];
const tierOf = (int) => (int <= 3 ? 0 : int <= 7 ? 1 : int <= 11 ? 2 : 3);

/* o: { actor, ents, g ({ size, mapW, mapH }, or none), creatureOf(token) -> stat block (with its gear), pcOf(token) -> { ac, save,
        resist, cls, caster, healer, reach }, spellOf(name) -> spell library entry, reacted: { id: true }, init, light (numbers only) } */
export function tacticsFor(o) {
  const { actor, ents, g } = o;
  const grid = !!(g && g.size && g.mapW && g.mapH);
  const cr = o.creatureOf(actor);
  const fight = o.light ? null : fightOf(o);
  if (!cr) return { actor, none: "No stat block is linked to this token, so there's nothing to suggest. Link one on its card.", fight, rows: [] };
  const int = Number(cr.abilities?.int) || 10, tier = tierOf(int), kind = String(cr.kind || "");
  const mindless = /\b(undead|construct|ooze)\b/i.test(kind) && int <= 6;
  const side = sideOfT(actor);
  const foes = ents.filter((e) => e.id !== actor.id && alive(e) && sideOfT(e) && sideOfT(e) !== side);
  const allies = ents.filter((e) => e.id !== actor.id && alive(e) && sideOfT(e) === side);
  const tr = traitsOf(cr), opts = optionsOf(cr, o), routine = routineOf(cr, opts);
  const sp = parseSpeed(cr.speed), speed = Number(actor.speed) || Math.max(sp.walk, sp.fly), budget = speed + (tr.aggressive ? speed : 0);
  const sq = (e) => ({ x: (e.x * g.mapW) / g.size, y: (e.y * g.mapH) / g.size });
  const gap = (a, b) => (grid ? gapSquares(a, b, g) : 0);
  const distFt = (a, b) => Math.round(gap(a, b) + 1) * 5;
  const reachOfFoe = (e) => (e.type === "pc" ? o.pcOf(e)?.reach || 5 : Number(e.reach) || 5);
  const adjacent = (a, b) => grid && gap(a, b) < 0.5;
  const engagedBy = grid ? foes.filter((f) => !f.hidden && gap(actor, f) < reachOfFoe(f) / 5 - 0.5) : [];   // foes whose reach it's in now
  const nextToIt = grid ? foes.filter((f) => !f.hidden && gap(actor, f) < 0.5) : [];
  const hpOf = (e) => (e.hp != null ? Number(e.hp) : e.maxHp != null ? Number(e.maxHp) : null);
  const defCache = new Map();
  const defOf = (e) => {
    if (defCache.has(e.id)) return defCache.get(e.id);
    const tokAc = e.ac !== undefined && e.ac !== null && e.ac !== "" && Number.isFinite(Number(e.ac)) ? Number(e.ac) : null;
    let d;
    if (e.type === "pc") { const p = o.pcOf(e) || {}; d = { ac: tokAc ?? p.ac ?? null, save: p.save || {}, resist: p.resist || [], immune: [], info: p }; }
    else {
      const c = o.creatureOf(e), save = {};
      if (c) { for (const k of Object.keys(ABIL_NAME)) save[k] = modOf(c.abilities?.[k]); Object.assign(save, parseSaveList(c.saves)); }
      const df = c ? parseDefenses(c.resist) : { resist: [], immune: [] };
      d = { ac: tokAc ?? (c ? Number(/\d+/.exec(String(c.ac))?.[0]) || null : null), save, resist: df.resist || [], immune: df.immune || [], info: {} };
    }
    defCache.set(e.id, d);
    return d;
  };

  /* how one option does against one target: can it be used this turn, from where, with advantage, and the average damage */
  function useOn(opt, t, def, { extra = true } = {}) {
    const d = distFt(actor, t), noRoll = opt.kind === "save" || opt.kind === "auto";
    let move = 0, mode = "", used = "";
    const why = [];
    if (opt.kind === "melee" || opt.kind === "either") {
      const need = Math.max(0, d - (opt.reach || 5));
      if (need <= budget) { used = "melee"; move = need; }
    }
    if (!used && (opt.kind === "ranged" || opt.kind === "either" || noRoll)) {
      const [n, l] = opt.range || (noRoll ? [60, 60] : [80, 320]);
      if (d <= n) move = 0;
      else if (d - speed <= n) move = d - n;
      else if (!noRoll && d <= l) { why.push("long range"); }
      else if (!noRoll && d - speed <= l) { move = d - l; why.push("long range"); }
      else return null;
      if (!noRoll && nextToIt.length) why.push("an enemy is next to it");
      used = noRoll ? "effect" : "ranged";
    }
    if (!used) return null;
    const adv = [];
    if (!noRoll) {
      if (tr.pack && allies.some((a) => adjacent(a, t))) adv.push("Pack Tactics");
      if (tr.frenzy && t.maxHp != null && t.hp != null && Number(t.hp) < Number(t.maxHp)) adv.push("Blood Frenzy");
      if (tr.reckless && used === "melee") adv.push("Reckless");
    }
    mode = adv.length && why.length ? "" : adv.length ? "adv" : why.length ? "dis" : "";
    const bonusDice = [];
    if (extra && !noRoll && tr.martial && allies.some((a) => adjacent(a, t))) bonusDice.push(damageFromText(tr.martial.text)[0] || { dice: "2d6", type: "" });
    if (extra && !noRoll && tr.sneak && (mode === "adv" || (mode !== "dis" && allies.some((a) => adjacent(a, t))))) { const m = /extra\s+\d+\s*\((\d*d\d+)\)/i.exec(tr.sneak.text || ""); if (m) bonusDice.push({ dice: m[1], type: "" }); }
    const shots = opt.shots || 1;
    let avg, hit;
    if (opt.kind === "save") {
      const ps = saveChance(Number(def.save?.[opt.save.ability]) || 0, opt.save.dc);
      avg = hitAvg(opt.damage, def) * ((1 - ps) + (opt.save.half ? ps / 2 : 0));
      hit = { save: ps };
    } else if (opt.kind === "auto") {
      avg = hitAvg(opt.damage, def) * shots;
      hit = { auto: true };
    } else {
      hit = def.ac == null ? { hit: 0.6, crit: 0.05, guess: true } : hitChance(opt.bonus, def.ac, mode);
      const per = (hit.hit - hit.crit) + hit.crit * 2;   // (a critical hit doubles the damage rolled)
      avg = per * (shots * hitAvg(opt.damage, def) + (bonusDice.length ? hitAvg([], def, bonusDice) : 0));
    }
    return { opt: { ...opt, used }, move, mode, adv, why, avg, hit, bonusDice, def, t };
  }
  /* its damage as a distribution (for the chance to drop someone) */
  function distOf(u) {
    const { opt, def, hit } = u, shots = opt.shots || 1;
    const hd = hitDist(opt.damage, def);
    if (!hd) return null;
    if (opt.kind === "save") return mix([[1 - hit.save, hd], [hit.save, opt.save.half ? mapDist(hd, (v) => Math.floor(v / 2)) : point(0)]]);
    if (opt.kind === "auto") { let all = point(0); for (let i = 0; i < shots && all; i++) all = conv(all, hd); return all; }
    const shot = (dd) => (dd ? mix([[1 - hit.hit, point(0)], [hit.hit - hit.crit, dd], [hit.crit, mapDist(dd, (v) => v * 2)]]) : null);
    let all = shot(u.bonusDice.length ? hitDist(opt.damage, def, u.bonusDice) : hd);
    for (let i = 1; i < shots && all; i++) all = conv(all, shot(hd));
    return all;
  }

  /* the best it can do to one target this turn: its whole Multiattack (each attack that can reach), or one attack or spell */
  function bestAgainst(t) {
    const def = defOf(t);
    let best = opts.filter((x) => !(x.area && x.kind === "save")).map((x) => useOn(x, t, def)).filter(Boolean).sort((a, b) => b.avg - a.avg)[0] || null;
    if (routine) {
      const parts = [];
      for (const step of routine.plan) {
        const pool = step.opt ? [step.opt] : step.pool;
        for (let i = 0; i < step.count; i++) {
          const u = pool.map((x) => useOn(x, t, def, { extra: !parts.some((p) => p.bonusDice.length) })).filter(Boolean).sort((a, b) => b.avg - a.avg)[0];   // (once-a-turn extra damage: on the first attack)
          if (u) parts.push(u);
        }
      }
      if (parts.length > 1) {
        const names = new Map();
        for (const u of parts) names.set(u.opt.name, (names.get(u.opt.name) || 0) + 1);
        const r = { opt: { name: "Multiattack", kind: "routine", parts: [...names].map(([n, c]) => (c > 1 ? `${n} ×${c}` : n)) }, each: parts, def, t,
          move: Math.max(...parts.map((u) => u.move)), mode: parts.every((u) => u.mode === "adv") ? "adv" : parts.some((u) => u.mode === "dis") ? "dis" : "",
          adv: [...new Set(parts.flatMap((u) => u.adv))], why: [...new Set(parts.flatMap((u) => u.why))], avg: parts.reduce((s, u) => s + u.avg, 0), hit: parts[0].hit };
        if (!best || r.avg >= best.avg) best = r;
      }
    }
    return best || { none: true, def, t, avg: 0 };
  }
  const dropOf = (b, hp) => {
    if (o.light || b.none || hp == null || hp <= 0) return 0;
    let d = b.each ? point(0) : distOf(b);
    if (b.each) for (const u of b.each) { d = d ? conv(d, distOf(u)) : null; }
    return d ? atLeast(d, hp) : 0;
  };

  /* the foes whose reach it would leave on its way to `t` (opportunity attacks) */
  function leavesReach(t) {
    if (!engagedBy.length) return [];
    const a = sq(actor), b = sq(t), dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const stand = ((Number(actor.size) || 1) + (Number(t.size) || 1)) / 2;
    const dest = { ...actor, x: ((b.x - (dx / len) * stand) * g.size) / g.mapW, y: ((b.y - (dy / len) * stand) * g.size) / g.mapH };
    return engagedBy.filter((f) => f.id !== t.id && !o.reacted?.[f.id] && gapSquares(dest, f, g) >= reachOfFoe(f) / 5 - 0.5);
  }

  /* the targets, ranked the way this creature thinks */
  const W = [{ near: 2, frac: 0.4, drop: 0.3, role: 0, oa: 0 }, { near: 0.8, frac: 1, drop: 0.6, role: 0, oa: 0.3 }, { near: 0.15, frac: 1.2, drop: 1.2, role: 0.3, oa: 1 }, { near: 0.1, frac: 1, drop: 1.5, role: 1, oa: 1.2 }][tier];
  /* what an opportunity attack would cost it: each provoking foe's average hit against it, as a share of its hit points */
  const myHp = hpOf(actor) || Number(cr.hp) || 10, myAc = defOf(actor).ac ?? (Number(/\d+/.exec(String(cr.ac))?.[0]) || 12);
  const oaHurt = (f) => {
    const a = f.type === "pc" ? o.pcOf(f)?.atk : null;
    const hc = a ? hitChance(a.bonus, myAc) : null;
    return hc ? hc.hit * a.avg + hc.crit * a.avg : myHp * 0.25;
  };
  const visible = foes.filter((f) => !f.hidden);
  const rows = visible.map((t) => {
    const b = bestAgainst(t), hp = hpOf(t), info = b.def.info || {};
    const drop = dropOf(b, hp);
    const frac = b.none ? 0 : hp ? Math.min(1, b.avg / Math.max(1, hp)) : Math.min(1, b.avg / 20);
    const role = (info.healer ? 0.8 : 0) + (info.caster ? 0.6 : 0);
    const provoke = grid && !b.none && b.move > 0 && !tr.flyby ? leavesReach(t) : [];
    const risk = tr.nimble ? 0 : provoke.reduce((s2, f) => s2 + Math.min(1, oaHurt(f) / Math.max(1, myHp)), 0);   // (Nimble Escape: it Disengages for free)
    const score = b.none ? -9 - gap(actor, t) * 0.01 : W.near * (-(b.move || 0) / Math.max(5, speed)) + W.frac * frac + W.drop * drop + W.role * role - W.oa * risk - (tier === 0 ? gap(actor, t) * 0.05 : 0);
    return { t, b, hp, drop, frac, role, info, provoke, risk, score, dist: distFt(actor, t) };
  }).sort((a, b) => b.score - a.score);
  if (o.light) return { actor, rows };

  /* areas: where an area attack or spell catches the most of them (and, for a creature that thinks, none of its own side) */
  const areas = [];
  const legendary = (cr.features || []).filter((f) => f.type === "legendary");
  const areaOpts = [...opts.filter((x) => x.area), ...legendary.map((f) => ({ ...(saveFromText(f.name, f.text) || {}), name: f.name, legendary: true, cost: f.cost || 1 })).filter((x) => x.area && x.damage?.length)];
  function bestPlacement(a) {
    const friendly = [actor, ...allies], every = [...visible, ...friendly];
    const tryPl = (pl, aim) => {
      const ids = tokensIn(a.area, pl, every, g, actor);
      const hit = ids.filter((id) => visible.some((t) => t.id === id)), al = ids.filter((id) => friendly.some((f) => f.id === id));
      return { hit, allies: al.map((id) => ents.find((e) => e.id === id)?.name).filter(Boolean), score: hit.length - (tier >= 2 ? 1.5 : tier === 1 ? 0.3 : 0) * al.length, aim };
    };
    let best = null;
    const keep = (r) => { if (r.hit.length && (!best || r.score > best.score || (r.score === best.score && r.hit.length > best.hit.length))) best = r; };
    if (a.area.self) keep(tryPl({}, ""));
    else if (isAimed(a.area)) {
      for (let k = 0; k < 72; k++) {
        const r = tryPl({ angle: (k / 72) * Math.PI * 2 }, "");
        const lead = visible.filter((t) => r.hit.includes(t.id)).sort((x, y) => gap(actor, x) - gap(actor, y))[0];
        r.aim = lead ? `aimed at ${lead.name}` : "";
        keep(r);
      }
    } else {
      const me = sq(actor), reach = (a.range?.[0] || 150) / 5;
      for (const t of visible) {
        const c = sq(t);
        for (const [ox, oy] of [[0, 0], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5], [1, 0], [-1, 0], [0, 1], [0, -1], [1.5, 0.5], [-1.5, -0.5], [0.5, 1.5], [-0.5, -1.5]]) {
          const px = Math.round(c.x + ox), py = Math.round(c.y + oy);
          if (Math.hypot(px - me.x, py - me.y) > reach + 0.5) continue;
          keep(tryPl({ x: (px * g.size) / g.mapW, y: (py * g.size) / g.mapH }, `centered on ${t.name}`));
        }
      }
    }
    return best;
  }
  if (grid) for (const a of areaOpts) {
    const best = bestPlacement(a);
    if (!best) continue;
    let total = 0;
    const names = best.hit.map((id) => {
      const t = ents.find((e) => e.id === id), u = useOn({ ...a, kind: "save", area: null, range: [9999, 9999] }, t, defOf(t));
      total += u ? u.avg : 0;
      return t.name;
    });
    areas.push({ opt: a, names, n: best.hit.length, allies: best.allies, total, aim: best.aim });
  }

  /* the headline */
  const top = rows.find((r) => !r.b.none) || null;
  const bestArea = areas.filter((x) => !x.opt.legendary && x.n >= 2 && !(tier >= 2 && x.allies.length)).sort((x, y) => y.total - x.total)[0] || null;
  let plan;
  if (bestArea && (!top || bestArea.total > top.b.avg * 1.25)) {
    const a = bestArea.opt;
    plan = { kind: "area", ids: [], text: `${a.name} (${areaLabel(a.area)}${a.spell != null ? `, ${a.spell === 0 ? "a cantrip" : `a ${ordinal(a.spell)}-level spell`}` : ""})${bestArea.aim ? ` ${bestArea.aim}` : ""}: catches ${listText(bestArea.names)}, about ${Math.round(bestArea.total)} damage in all${a.save ? ` (DC ${a.save.dc} ${ABIL_NAME[a.save.ability] || ""} save${a.save.half ? ", half on a success" : ""})` : ""}.${a.recharge ? " If it has recharged." : ""}${bestArea.allies.length ? ` It would also catch ${listText(bestArea.allies)}.` : ""}` };
    plan.ids = areas.find((x) => x === bestArea) ? visible.filter((t) => bestArea.names.includes(t.name)).map((t) => t.id) : [];
  } else if (top) {
    const b = top.b, nm = b.opt.kind === "routine" ? `Multiattack (${listText(b.opt.parts)})` : b.opt.name;
    const lead = b.move > 0 ? `Move ${Math.round(b.move)} ft${b.move > speed ? " (Aggressive)" : ""}, then ` : "";
    const raw = b.each ? b.each.reduce((s2, u) => s2 + hitAvg(u.opt.damage, u.def, u.bonusDice) * (u.opt.shots || 1), 0) : hitAvg(b.opt.damage, b.def, b.bonusDice || []) * (b.opt.shots || 1);
    const nums = b.opt.kind === "save" ? `${pct(1 - (b.hit?.save ?? 0))} chance they fail the save, ${round1(raw)} damage if they do (${round1(b.avg)} on average)`
      : b.opt.kind === "auto" ? `it can't miss: ${round1(b.avg)} damage`
      : `${b.hit?.guess ? "their armor class isn't known" : `${pct(b.hit.hit)} to hit${b.each ? " each" : ""}${b.mode === "adv" ? ` with advantage (${listText(b.adv)})` : b.mode === "dis" ? ` with disadvantage (${listText(b.why)})` : ""}`}, ${round1(raw)} damage ${b.each ? "if every attack hits" : "a hit"} (${round1(b.avg)} on average)`;
    plan = { kind: "attack", targetId: top.t.id, text: `${lead}${nm} on ${top.t.name}: ${nums}${top.drop >= 0.05 ? `; ${pct(top.drop)} chance to drop ${top.t.name}` : ""}.` };
  } else if (visible.length) {
    const near = visible.slice().sort((x, y) => gap(actor, x) - gap(actor, y))[0];
    plan = { kind: "move", targetId: near.id, text: `Nobody is in reach this turn. Move up to ${speed} ft toward ${near.name} (${distFt(actor, near)} ft away), or Dash for ${speed * 2} ft.` };
  } else plan = { kind: "none", text: foes.length ? "It can't see any of its enemies: they're hidden from it." : "No enemies left in the fight." };

  /* notes: movement, traits, legendary actions, spells, targets */
  const notes = [];
  if (top && plan.kind === "attack" && top.provoke.length) {
    const known = top.provoke.every((f) => f.type === "pc" && o.pcOf(f)?.atk), cost = Math.round(top.provoke.reduce((s2, f) => s2 + oaHurt(f), 0));   // (a number only when their attacks are on their sheets)
    notes.push({ kind: "move", text: `Getting to ${top.t.name} takes it out of ${listText(top.provoke.map((f) => f.name))}'s reach: ${top.provoke.length > 1 ? "opportunity attacks" : "an opportunity attack"}${tr.nimble || !known ? "" : ` (about ${cost} damage on average; it has ${myHp} HP)`}. ${tr.nimble ? "Nimble Escape: it can Disengage as a bonus action first, and still attack." : "It could Disengage instead of attacking, or attack someone closer."}` });
  }
  if (top && plan.kind === "attack" && top.b.why?.includes("an enemy is next to it")) notes.push({ kind: "move", text: `Shooting with ${listText(nextToIt.map((f) => f.name))} next to it is at disadvantage. ${tr.nimble ? "Nimble Escape: Disengage as a bonus action, step back, then shoot." : "It could step back first (an opportunity attack), or fight in melee."}` });
  const advOn = (k) => rows.filter((r) => !r.b.none && (r.b.adv || []).includes(k)).map((r) => r.t.name);
  if (tr.pack) { const ok = advOn("Pack Tactics"); notes.push({ kind: "trait", text: ok.length ? `Pack Tactics: advantage against ${listText(ok)} (an ally is next to them).` : "Pack Tactics: advantage once an ally is next to its target. Move in beside another of its pack." }); }
  if (tr.martial) { const ok = rows.filter((r) => !r.b.none && allies.some((a) => adjacent(a, r.t))).map((r) => r.t.name); notes.push({ kind: "trait", text: ok.length ? `Martial Advantage: +2d6 once this turn against ${listText(ok)} (an ally is within 5 ft of them).` : "Martial Advantage: +2d6 once a turn against someone an ally is next to. Gang up." }); }
  if (tr.sneak) notes.push({ kind: "trait", text: "Sneak Attack: extra damage once a turn with advantage, or when an ally is next to the target." });
  if (tr.aggressive) notes.push({ kind: "trait", text: `Aggressive: a bonus-action move toward an enemy lets it reach someone up to ${speed * 2} ft away and still attack.` });
  if (tr.nimble && !notes.some((n) => /Nimble Escape/.test(n.text))) notes.push({ kind: "trait", text: "Nimble Escape: it can Disengage or Hide as a bonus action: hit and step away, or shoot and hide." });
  if (tr.frenzy) { const ok = advOn("Blood Frenzy"); if (ok.length) notes.push({ kind: "trait", text: `Blood Frenzy: advantage against anyone who's hurt: ${listText(ok)}.` }); }
  if (tr.reckless) notes.push({ kind: "trait", text: "Reckless: advantage on its melee attacks, but attacks against it have advantage until its next turn." });
  if (tr.flyby) notes.push({ kind: "trait", text: "Flyby: no opportunity attacks when it flies out of reach. Hit and fly off." });
  if (tr.charge) notes.push({ kind: "trait", text: `${tr.charge.name}: moving straight at a target first adds damage${/prone/i.test(tr.charge.text || "") ? " and can knock it prone" : ""}.` });
  if (tr.rampage) notes.push({ kind: "trait", text: "Rampage: after it drops someone with a melee attack, it can move half its speed and bite as a bonus action." });
  if (tr.fright) notes.push({ kind: "trait", text: "Frightful Presence: use it first; anyone who hasn't saved against it yet makes a Wisdom save or is frightened." });
  if (tr.sun) notes.push({ kind: "trait", text: "Sunlight Sensitivity: disadvantage on attacks and sight-based Perception in sunlight." });
  if (tr.parry) notes.push({ kind: "trait", text: `${tr.parry.name}: as a reaction it adds to its AC against one melee hit. Keep the reaction for it.` });
  if (tr.regen) { const m = /regains\s+(\d+)\s+hit points/i.exec(tr.regen.text || ""); notes.push({ kind: "trait", text: `Regeneration: ${m ? `it regains ${m[1]} hit points` : "it heals"} at the start of its turn${/acid|fire/i.test(tr.regen.text || "") ? " unless it took acid or fire damage" : ""}.` }); }
  if (tr.legres) notes.push({ kind: "trait", text: `${tr.legres.name}${tr.legres.uses ? ` (${tr.legres.uses})` : ""}: save it for a spell that would take it out of the fight.` });
  for (const a of areas.filter((x) => x.opt.legendary)) notes.push({ kind: "legend", text: `Legendary action, ${a.opt.name}${a.opt.cost > 1 ? ` (costs ${a.opt.cost})` : ""}: would catch ${listText(a.names)} right now, about ${Math.round(a.total)} damage in all. Legendary actions come at the end of other creatures' turns.` });
  if (legendary.length && !areas.some((x) => x.opt.legendary)) notes.push({ kind: "legend", text: `Legendary actions, at the end of other creatures' turns: ${listText(legendary.map((f) => `${f.name}${f.cost > 1 ? ` (costs ${f.cost})` : ""}`))}.` });
  for (const x of areas.filter((x) => !x.opt.legendary && x !== bestArea && x.n >= 2).slice(0, 2)) notes.push({ kind: "area", text: `${x.opt.name} (${areaLabel(x.opt.area)}) could catch ${listText(x.names)}, about ${Math.round(x.total)} damage in all${x.allies.length ? `, but also ${listText(x.allies)}` : ""}.` });
  if (cr.spellcasting && tier >= 2) {
    const names = (cr.spellcasting.spells || []).map((s) => s.name.toLowerCase());
    if (names.includes("misty step") || names.includes("dimension door")) notes.push({ kind: "spell", text: `${names.includes("misty step") ? "Misty Step" : "Dimension Door"} gets it out of reach if it's cornered.` });
    if (names.includes("shield")) notes.push({ kind: "spell", text: "Shield (a reaction): +5 AC against a hit. Keep a 1st-level slot for it." });
    if (names.includes("counterspell")) notes.push({ kind: "spell", text: "Counterspell (a reaction): keep a 3rd-level slot for a player's big spell." });
    notes.push({ kind: "spell", text: "The app doesn't track a creature's spell slots: check what it has already used." });
  }
  const casters = visible.filter((t) => t.type === "pc" && defOf(t).info?.caster).map((t) => t.name);
  if (tier === 3 && casters.length) notes.push({ kind: "target", text: `If ${listText(casters)} ${casters.length > 1 ? "are" : "is"} concentrating on a spell, damage forces a Constitution save to keep it: worth hitting.` });
  const downed = side === "foe" ? ents.filter((e) => e.type === "pc" && !alive(e)) : [];
  if (downed.length && tier >= 1) notes.push({ kind: "target", text: `${listText(downed.map((d) => d.name))} ${downed.length > 1 ? "are" : "is"} down. Most creatures turn to the next threat; a vicious or very smart one might make sure.` });

  /* morale */
  const hp = hpOf(actor), max = actor.maxHp != null ? Number(actor.maxHp) : Number(cr.hp) || null, frac = hp != null && max ? hp / max : 1;
  let morale = "";
  if (mindless) morale = "Mindless: it fights until it's destroyed.";
  else if (frac <= 0.25) morale = tier === 0 ? "Badly hurt: an animal this hurt usually runs." : tier === 3 ? "Badly hurt: it looks for a way out now (retreat, bargain, surrender, or an escape spell)." : "Badly hurt: it may flee or surrender unless it's cornered or fanatical.";
  else if (frac <= 0.5) morale = tier === 0 ? "Bloodied: an animal may break off now." : side === "foe" && fight.foes.n >= 2 && fight.foes.down * 2 >= fight.foes.n ? "Bloodied, and half its side is down: a good moment for it to flee." : tier === 3 ? "Bloodied: it starts protecting itself (keeps its distance, puts its allies between it and the players)." : "";
  return { actor, name: actor.name, int, tier: TIERS[tier], hp, max, plan, rows: rows.slice(0, 6), areas, notes, morale, fight, grid, speed };
}

/* ---------- how the fight is going ---------- */
function fightOf(o) {
  const inFight = new Set((o.init?.list || []).map((x) => x.id));
  const pick = (f) => o.ents.filter((e) => f(e) && (inFight.size ? inFight.has(e.id) : true));
  const sum = (list) => {
    const known = list.filter((e) => e.maxHp != null && Number(e.maxHp) > 0);
    return { n: list.length, down: list.filter((e) => !alive(e)).length, hp: known.reduce((s, e) => s + Math.max(0, Number(e.hp ?? e.maxHp)), 0), max: known.reduce((s, e) => s + Number(e.maxHp), 0), known: known.length };
  };
  const party = sum(pick((e) => e.type === "pc")), foes = sum(pick((e) => e.type === "enemy"));
  const pp = party.max ? party.hp / party.max : null, fp = foes.max ? foes.hp / foes.max : null;
  let advice = "";
  if (pp != null && fp != null) {
    if (pp < 0.3 && fp > 0.5) advice = "This is going badly for the party. If you want them to survive it, the enemies could take prisoners, flee, or make a mistake.";
    else if (fp < 0.25 || (foes.n >= 3 && foes.down * 3 >= foes.n * 2)) advice = "The enemies are losing: some may flee, surrender or beg for terms.";
    else if (party.down >= 2) advice = `${party.down} players are down: watch the pacing.`;
  }
  return { party, foes, pp, fp, advice };
}
/* Who is in danger this round: for each player, the enemies that could reach them and their average damage. */
export function dangerOf(o, list) {
  const out = [];
  for (const t of o.ents.filter((e) => e.type === "pc" && alive(e) && e.hp != null)) {
    let exp = 0, n = 0;
    for (const r of list) { const row = r.rows?.find((x) => x.t.id === t.id); if (row && !row.b.none) { exp += row.b.avg; n++; } }
    if (n && exp >= Number(t.hp) * 0.75) out.push({ t, n, exp });
  }
  return out.sort((a, b) => b.exp / Number(b.t.hp) - a.exp / Number(a.t.hp));
}
const ordinal = (n) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;

/* ---------- the card ---------- */
/* res: from tacticsFor; danger: from dangerOf; label: "Next up" when it isn't this creature's turn yet. */
export function tacticsHTML(res, { danger = [], label = "" } = {}) {
  if (!res) return "";
  const f = res.fight;
  const fightLine = [f.party.known ? `Party ${f.party.hp}/${f.party.max} HP (${pct(f.pp)})${f.party.down ? `, ${f.party.down} down` : ""}` : "",
    f.foes.known ? `Foes ${f.foes.hp}/${f.foes.max} HP (${pct(f.fp)})${f.foes.down ? `, ${f.foes.down} of ${f.foes.n} down` : ""}` : ""].filter(Boolean).join(" · ");
  const fightHTML = `<div class="tac-fight">${fightLine ? `<p>${esc(fightLine)}</p>` : ""}${danger.length ? `<p class="tac-risk">At risk this round: ${esc(listText(danger.slice(0, 2).map((d) => `${d.t.name} (${d.t.hp} HP, ${d.n} ${d.n === 1 ? "enemy" : "enemies"} can reach them)`)))}</p>` : ""}${f.advice ? `<p class="tac-advice">${esc(f.advice)}</p>` : ""}</div>`;
  if (res.none) return `<div class="tac"><p class="tac-who">${label ? `<span class="tac-next">${esc(label)}</span> ` : ""}<b>${esc(res.actor.name)}</b></p><p class="hint">${esc(res.none)}</p>${fightHTML}</div>`;
  const rows = res.rows.map((r, i) => {
    const b = r.b, info = r.info || {};
    const who = [info.cls || "", r.hp != null ? `${r.hp}${r.t.maxHp != null ? `/${r.t.maxHp}` : ""} HP` : "", b.def.ac != null ? `AC ${b.def.ac}` : "AC ?"].filter(Boolean).join(" · ");
    const tags = [r.dist <= 5 ? "next to it" : `${r.dist} ft`, ...(info.healer ? ["healer"] : []), ...(info.caster && !info.healer ? ["caster"] : []), ...(r.provoke.length ? [`provokes ${r.provoke.map((p) => p.name).join(", ")}`] : [])];
    return `<tr class="${i === 0 && res.plan.targetId === r.t.id ? "best" : ""}${b.none ? " out" : ""}"><td><b>${esc(r.t.name)}</b><small>${esc(who)}</small></td><td>${esc(tags.join(" · "))}</td>
      <td>${b.none ? "out of reach" : b.opt.kind === "save" ? `${pct(1 - (b.hit?.save ?? 0))} fail` : b.opt.kind === "auto" ? "auto" : b.hit?.guess ? "?" : `${pct(b.hit.hit)}${b.mode === "adv" ? " adv" : b.mode === "dis" ? " dis" : ""}`}</td>
      <td>${b.none ? "" : round1(b.avg)}</td><td>${b.none || r.drop < 0.005 ? "" : pct(r.drop)}</td></tr>`;
  }).join("");
  const noteHTML = res.notes.map((n) => `<li class="tn-${n.kind}">${esc(n.text)}</li>`).join("");
  return `<div class="tac">
    <p class="tac-who">${label ? `<span class="tac-next">${esc(label)}</span> ` : ""}<b>${esc(res.name)}</b> <small>Int ${res.int}, ${esc(res.tier.label)}${res.hp != null ? ` · ${res.hp}${res.max ? `/${res.max}` : ""} HP` : ""}</small></p>
    <p class="tac-plan">${esc(res.plan.text)}</p>
    ${rows ? `<table class="tac-tgt"><thead><tr><th>Target</th><th>Where</th><th>Hit</th><th title="Average damage this turn, misses included">Avg</th><th title="Chance to drop them to 0 HP this turn">Drop</th></tr></thead><tbody>${rows}</tbody></table>` : ""}
    ${!res.grid ? '<p class="hint">This map has no grid, so distances and reach aren\'t known.</p>' : ""}
    ${noteHTML ? `<ul class="tac-notes">${noteHTML}</ul>` : ""}
    ${res.morale ? `<p class="tac-morale">${esc(res.morale)}</p>` : ""}
    ${fightHTML}
  </div>`;
}
