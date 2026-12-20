/* Stat blocks in and out of the NPCs & Enemies library, as files.
   A file holds { format: "dm-table-creatures", version: 1, creatures: [ ...creature ] }; a bare creature, or a list of them, works
   too. Reading is forgiving, so a file written by hand (or by someone else's tool) still comes in: "hp": "170 (20d8 + 80)",
   "abilities": { "STR": 18 }, "bonus": "+9", damage written as "2d8 + 4 piercing", a feature "type": "Bonus action"... Every
   creature comes in as a new library entry, and everything in it can be edited afterwards like any other. */
import { uid } from "./common.js";

export const FORMAT = "dm-table-creatures";
const ABIL = ["str", "dex", "con", "int", "wis", "cha"];
const ABIL_LONG = { strength: "str", dexterity: "dex", constitution: "con", intelligence: "int", wisdom: "wis", charisma: "cha" };
const ATTACK_KINDS = ["melee", "ranged", "either", "spell", "save", "other"];
const FEATURE_TYPES = ["trait", "action", "bonus", "reaction", "legendary"];
const s = (v, n) => (v == null ? "" : String(v)).slice(0, n);
const numOr = (v, d = null) => { const n = Number(String(v ?? "").replace(/[^\d.+-]/g, "")); return String(v ?? "").trim() !== "" && Number.isFinite(n) ? n : d; };
const abilKey = (v) => { const t = String(v || "").trim().toLowerCase(); return ABIL.includes(t) ? t : ABIL_LONG[t] || ABIL.find((k) => t.startsWith(k)) || ""; };
const list = (v) => (Array.isArray(v) ? v : []);

/* "2d8 + 4 piercing" → { dice: "2d8+4", type: "piercing" } */
function damageOf(d) {
  if (d && typeof d === "object") return { dice: s(d.dice ?? d.damage ?? "", 30).replace(/\s+/g, ""), type: s(d.type ?? "", 40).trim().toLowerCase() };
  const m = /^\s*(?:\d+\s*\()?\s*([\dd+\-\s]+?)\s*\)?\s*([a-z]+)?\s*$/i.exec(String(d ?? ""));
  return m ? { dice: m[1].replace(/\s+/g, ""), type: (m[2] || "").toLowerCase() } : { dice: s(d, 30), type: "" };
}
function attackOf(a) {
  const save = a.save && typeof a.save === "object" && abilKey(a.save.ability) ? { ability: abilKey(a.save.ability), dc: numOr(a.save.dc, 10), onSave: s(a.save.onSave ?? a.save.effect ?? "", 80) } : null;
  const dmg = (Array.isArray(a.damage) ? a.damage : a.damage != null ? [a.damage] : []).map(damageOf).filter((d) => d.dice || d.type).slice(0, 4);
  const kind = String(a.kind || "").toLowerCase();
  return { id: uid(), name: s(a.name, 60).trim(), kind: ATTACK_KINDS.includes(kind) ? kind : /ranged/.test(kind) ? "ranged" : /spell/.test(kind) ? "spell" : /save/.test(kind) ? "save" : "melee",
    bonus: numOr(a.bonus ?? a.toHit, null), reach: s(a.reach ?? a.range ?? "", 60), damage: dmg.length ? dmg : [{ dice: "", type: "" }], save, notes: s(a.notes ?? a.text ?? "", 600) };
}
function featureOf(f, typeHint = "") {
  const t0 = String(f.type || typeHint || "").toLowerCase().trim(), t = t0 === "actions" ? "action" : t0.replace(/\s+actions?$/, "");   // ("Bonus action" → bonus; "Action" stays)
  const type = FEATURE_TYPES.includes(t) ? t : t.startsWith("bonus") ? "bonus" : t.startsWith("react") ? "reaction" : t.startsWith("legend") ? "legendary" : t === "" ? "trait" : "action";
  return { id: uid(), name: s(f.name, 60).trim(), type, uses: s(f.uses ?? "", 40), cost: Math.max(1, Math.min(3, Math.round(numOr(f.cost, 1)))), text: s(f.text ?? f.desc ?? f.description ?? "", 1500) };
}

/* One creature from whatever was in the file. Returns null if it has no name. */
export function creatureFrom(raw) {
  if (!raw || typeof raw !== "object") return null;
  const name = s(raw.name, 60).trim();
  if (!name) return null;
  const ab0 = raw.abilities && typeof raw.abilities === "object" ? raw.abilities : raw;
  const ab = Object.fromEntries(Object.entries(ab0).map(([k, v]) => [k.toLowerCase(), v]));   // (STR, Str, Strength…)
  const abilities = {};
  for (const k of ABIL) {
    const v = ab[k] ?? ab[Object.keys(ABIL_LONG).find((x) => ABIL_LONG[x] === k)];
    abilities[k] = Math.max(1, Math.min(30, Math.round(numOr(v, 10))));
  }
  let hp = raw.hp ?? raw.hitPoints ?? raw.hit_points, hpNote = s(raw.hpNote ?? raw.hitDice ?? raw.hit_dice ?? "", 40);
  if (typeof hp === "string") { const m = /^\s*(\d+)\s*(?:\(([^)]*)\))?/.exec(hp); if (m) { if (!hpNote && m[2]) hpNote = m[2].trim(); hp = Number(m[1]); } }
  const immune = s(raw.conditionImmunities ?? raw.condition_immunities ?? "", 200).trim();
  const resist = [s(raw.resist ?? "", 250).trim(), immune && !/condition/i.test(String(raw.resist || "")) ? `Condition immunities: ${immune}` : ""].filter(Boolean).join("; ");
  const feats = [...list(raw.features).map((f) => featureOf(f)),
    ...list(raw.traitList).map((f) => featureOf(f, "trait")), ...list(raw.actionList).map((f) => featureOf(f, "action")),
    ...list(raw.bonusActions).map((f) => featureOf(f, "bonus")), ...list(raw.reactions).map((f) => featureOf(f, "reaction")), ...list(raw.legendaryActions).map((f) => featureOf(f, "legendary"))]
    .filter((f) => f.name).slice(0, 40);
  const sc = raw.spellcasting && typeof raw.spellcasting === "object" ? raw.spellcasting : null;
  return {
    id: uid(), type: String(raw.type || "").toLowerCase() === "npc" ? "npc" : "enemy", name,
    kind: s(raw.kind ?? raw.meta ?? [raw.size, raw.creatureType, raw.alignment].filter(Boolean).join(" "), 100), tags: s(raw.tags ?? "", 120), role: s(raw.role ?? "", 120),
    ac: s(raw.ac ?? raw.armorClass ?? raw.armor_class ?? "", 30), hp: Math.max(0, Math.min(9999, Math.round(numOr(hp, 0)))), hpNote, speed: s(raw.speed ?? "30 ft.", 80), abilities,
    saves: s(raw.saves ?? raw.savingThrows ?? "", 120), skills: s(raw.skills ?? "", 200), resist, senses: s(raw.senses ?? "", 200), languages: s(raw.languages ?? "", 200),
    cr: s(raw.cr ?? raw.challenge ?? "", 12).replace(/\s*\(.*$/, "").trim(),
    traits: s(raw.traits ?? "", 4000), actions: s(raw.actions ?? "", 4000), extra: s(raw.extra ?? "", 4000),
    wants: s(raw.wants ?? "", 1000), secret: s(raw.secret ?? "", 1000), voice: s(raw.voice ?? "", 500), notes: s(raw.notes ?? "", 3000),
    count: 1, updated: Date.now(),
    attacks: list(raw.attacks).filter((a) => a && typeof a === "object" && String(a.name || "").trim()).slice(0, 30).map(attackOf),
    features: feats,
    spellcasting: sc ? { ability: abilKey(sc.ability) || "int", dc: numOr(sc.dc, null), atk: numOr(sc.atk, null), level: numOr(sc.level, null), innate: !!sc.innate,
      slots: Object.fromEntries(Object.entries(sc.slots || {}).map(([l, n]) => [l, Math.max(0, Math.min(9, Math.round(numOr(n, 0))))]).filter(([l, n]) => Number(l) >= 1 && Number(l) <= 9 && n)),
      spells: list(sc.spells).filter((x) => x && String(x.name || "").trim()).slice(0, 60).map((x) => ({ id: uid(), name: s(x.name, 60).trim(), level: Math.max(0, Math.min(9, Math.round(numOr(x.level, 0)))), uses: s(x.uses ?? "", 30), note: s(x.note ?? "", 160) })) } : null,
  };
}

/* The creatures in a file's text: { creatures, skipped }. Throws if it isn't a stat block file at all. */
export function readCreatureFile(text) {
  let data;
  try { data = JSON.parse(String(text || "").replace(/^\uFEFF/, "")); } catch { throw new Error("That file isn't a stat block file (it should be a .json file, like the ones Download makes)."); }
  const raws = Array.isArray(data) ? data : Array.isArray(data?.creatures) ? data.creatures : data && typeof data === "object" ? [data] : [];
  const creatures = [];
  let skipped = 0;
  for (const r of raws.slice(0, 100)) { const c = creatureFrom(r); if (c) creatures.push(c); else skipped++; }
  if (!creatures.length) throw new Error("No stat blocks in that file (each needs at least a name).");
  return { creatures, skipped };
}

/* A file for one creature or several, to keep, share, or bring into another campaign. */
export function creatureFileText(creatures) {
  const strip = (c) => { const { id, updated, count, gearItems, ...rest } = c; return rest; };
  return JSON.stringify({ format: FORMAT, version: 1, creatures: creatures.map(strip) }, null, 2);
}
export function downloadCreatures(doc, creatures, name) {
  const blob = new Blob([creatureFileText(creatures)], { type: "application/json" });
  const a = doc.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${String(name || "stat blocks").replace(/[^\w\- ]+/g, "").trim() || "stat blocks"}.json`;
  doc.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
