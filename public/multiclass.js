/* Multiclassing: a character's classes, each with its subclass and level; the 13-in-an-ability minimums; and what several classes
   add up to (spell slots, hit dice). Nothing here touches a page: the server and the other rules files use it too.

   A character keeps char.classes = [{ cls, sub, level }]. info.class, info.subclass and info.level stay in step with it (the first
   class, and the total), so anything that reads one class still works. A sheet with no list is read from info as one class. */
import { classNamed, subclassNamed } from "./subclasses.js";
import { classInfo, slotsFor } from "./levelup.js";
import { cleanHb } from "./homebrew.js";

const clampLv = (n) => Math.max(1, Math.min(20, Math.round(Number(n) || 1)));

/* [{ cls, sub, level, known }]: known is false for a class typed in by hand. */
export function classList(c) {
  const raw = Array.isArray(c?.classes) && c.classes.length ? c.classes
    : String(c?.info?.class || "").trim() ? [{ cls: c.info.class, sub: c.info.subclass, level: c.info.level }] : [];
  return raw.map((e) => {
    const name = classNamed(e?.cls), cls = name || String(e?.cls || "").trim().slice(0, 40);
    const sub = String(e?.sub || "").trim().slice(0, 60);
    return { cls, sub: name ? subclassNamed(name, sub) || sub : sub, level: clampLv(e?.level), known: !!name, ...(e?.hb ? { hb: e.hb } : {}) };
  }).filter((e) => e.cls);
}
export const totalLevel = (c) => { const l = classList(c); return l.length ? Math.min(20, l.reduce((s, e) => s + e.level, 0)) : clampLv(c?.info?.level); };
export const levelIn = (c, name) => classList(c).filter((e) => e.cls === name).reduce((s, e) => s + e.level, 0);

/* Write a class list onto a character, keeping info in step. */
export function setClasses(ch, list) {
  ch.classes = list.filter((e) => e.cls).slice(0, 13).map((e) => ({ cls: e.cls, sub: e.sub || "", level: clampLv(e.level), ...(e.hb ? { hb: e.hb } : {}) }));
  ch.info ||= {};
  ch.info.class = ch.classes[0]?.cls || "";
  ch.info.subclass = ch.classes[0]?.sub || "";
  ch.info.level = ch.classes.length ? Math.min(20, ch.classes.reduce((s, e) => s + e.level, 0)) : clampLv(ch.info.level);
}

/* The minimums: every group needs one of its abilities at 13 or more. */
export const PREREQ = { Artificer: [["int"]], Barbarian: [["str"]], Bard: [["cha"]], Cleric: [["wis"]], Druid: [["wis"]], Fighter: [["str", "dex"]], Monk: [["dex"], ["wis"]],
  Paladin: [["str"], ["cha"]], Ranger: [["dex"], ["wis"]], Rogue: [["dex"]], Sorcerer: [["cha"]], Warlock: [["cha"]], Wizard: [["int"]],
  "Blood Hunter": [["str", "dex"], ["int"]], "Force Wielder": [["dex:15"], ["wis:15"]] };   // ("dex:15": a score other than 13)
const AB = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
const need = (x) => { const [k, n] = String(x).split(":"); return [k, Number(n) || 13]; };
export const prereqText = (cls) => (PREREQ[cls] || []).map((g) => g.map((x) => { const [k, n] = need(x); return `${AB[k]} ${n}`; }).join(" or ")).join(" and ");
export const meetsPrereq = (cls, ab) => (PREREQ[cls] || []).every((g) => g.some((x) => { const [k, n] = need(x); return (Number(ab?.[k]) || 0) >= n; }));

/* Can this character take up `cls`? rules: { multiclass, mcPrereq } (missing means allowed and enforced). `approved` lists classes
   the DM has allowed anyway. Returns { ok, problems: [...], askable } (askable: only the minimums stand in the way). */
export function canAddClass(c, ab, cls, rules = {}, approved = []) {
  const have = classList(c);
  if (!cls) return { ok: false, problems: ["Choose a class."], askable: false };
  if (have.some((e) => e.cls === cls)) return { ok: false, problems: [`They already have ${cls}: raise its level instead.`], askable: false };
  if (have.length && rules?.multiclass === false) return { ok: false, problems: ["Multiclassing is turned off in this campaign."], askable: false };
  if (!have.length || rules?.mcPrereq === false || approved.includes(cls)) return { ok: true, problems: [], askable: false };
  const problems = [];
  for (const e of have) if (e.known && !meetsPrereq(e.cls, ab)) problems.push(`To leave ${e.cls} they need ${prereqText(e.cls)}.`);
  if (classNamed(cls) && !meetsPrereq(cls, ab)) problems.push(`${cls} needs ${prereqText(cls)}.`);
  return { ok: !problems.length, problems, askable: !!problems.length };
}

/* Spell slots for the whole list: one spellcasting class uses its own table; several add up their caster levels (full, half rounded
   down or an artificer's rounded up, a third) on the full caster's table. Warlock pact slots are added on top. */
export function mcSlots(list) {
  const casters = list.map((e) => ({ e, info: e.known ? classInfo(e.cls, e.sub) : null })).filter((x) => x.info?.caster);
  const regular = casters.filter((x) => x.info.caster !== "pact"), pact = casters.find((x) => x.info.caster === "pact");
  let slots = null;
  if (regular.length === 1) slots = slotsFor(regular[0].info, regular[0].e.level);
  else if (regular.length > 1) {
    let cl = 0;
    for (const { e, info } of regular) cl += info.caster === "full" ? e.level : info.caster === "half" ? Math.floor(e.level / 2) : info.caster === "artificer" ? Math.ceil(e.level / 2) : info.caster === "third" ? Math.floor(e.level / 3) : 0;
    slots = cl > 0 ? slotsFor({ caster: "full" }, cl) : null;
  }
  if (pact) { const ps = slotsFor(pact.info, pact.e.level) || {}; slots = { ...(slots || {}) }; for (const [l, n] of Object.entries(ps)) slots[l] = (slots[l] || 0) + n; }
  return slots && Object.keys(slots).length ? slots : null;
}
/* "3d10 + 2d8" */
export function hitDiceText(list) {
  const byDie = new Map();
  for (const e of list) { const d = e.known ? classInfo(e.cls, e.sub)?.die : null; if (d) byDie.set(d, (byDie.get(d) || 0) + e.level); }
  return [...byDie.entries()].sort((a, b) => b[0] - a[0]).map(([d, n]) => `${n}d${d}`).join(" + ");
}
/* "Wizard (Evoker)", or "Fighter (Champion) 3 / Rogue 2" */
export function whoText(c) {
  const l = classList(c);
  if (l.length <= 1) return l[0] ? `${l[0].cls}${l[0].sub ? ` (${l[0].sub})` : ""}` : "";
  return l.map((e) => `${e.cls}${e.sub ? ` (${e.sub})` : ""} ${e.level}`).join(" / ");
}

/* What the server keeps. */
export const cleanClasses = (list) => (Array.isArray(list) ? list : []).slice(0, 13).map((e) => { const h = cleanHb(e?.hb); return { cls: String(e?.cls || "").trim().slice(0, 40), sub: String(e?.sub || "").trim().slice(0, 60), level: clampLv(e?.level), ...(h ? { hb: h } : {}) }; }).filter((e) => e.cls);
