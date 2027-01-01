import { cleanHb, hbActive } from "./homebrew.js";
import { classEffects } from "./classfeatures.js";
import { featTotals } from "./feats.js";
import { subclassEffects } from "./subeffects.js";
/* Weapons, shields and spellcasting foci: the standard weapon table, cleaning what is saved, and working out what a piece of gear
   does for a character (attack bonus and damage from their real scores, AC from a shield, spell bonuses from a magic focus).
   Nothing here touches a page: the server uses the same file, so the numbers it rolls are the numbers the sheet shows.

   A piece of gear (on a character sheet in char.gear, or on a DM's inventory item as item.gear):
   { id, from, kind: "weapon" | "shield" | "focus", base, name, magic 0-3, note,
     weapon: dice, dtype, type "melee"|"ranged", props[], range, vers, mastery (homebrew only; standard weapons use the table),
             extra [{ dice, type }], abil ("" = automatic), prof, atkMisc, dmgMisc,
     shield and focus: equipped, focusDc (a magic focus's bonus also raises the spell save DC) }
   `from` is the inventory item it came from, when the DM gave it. */
import { effAbilities, ABK, raceView } from "./races.js";
import { styleIds, gwfMode } from "./styles.js";
import { lycAc } from "./lycan.js";

export const DTYPES = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"];
export const PROPS = { ammunition: "Ammunition", finesse: "Finesse", heavy: "Heavy", light: "Light", loading: "Loading", reach: "Reach", thrown: "Thrown", twohanded: "Two-handed", versatile: "Versatile" };
/* 2024 weapon mastery: a character needs the Weapon Mastery feature to use one. Short summaries in plain words. */
export const MASTERY = {
  cleave: ["Cleave", "Hit with a melee attack: make one more attack against a second creature within 5 ft of the first (once per turn; no ability modifier to that damage unless it's negative)."],
  graze: ["Graze", "Miss: deal damage equal to your ability modifier, of the weapon's type."],
  nick: ["Nick", "The extra attack from fighting with a light weapon in each hand is part of the Attack action, not a bonus action (once per turn)."],
  push: ["Push", "Hit: push a Large or smaller creature up to 10 ft straight away from you."],
  sap: ["Sap", "Hit: the target has disadvantage on its next attack roll before your next turn."],
  slow: ["Slow", "Hit and deal damage: the target's speed drops by 10 ft until your next turn (doesn't stack)."],
  topple: ["Topple", "Hit: the target makes a Constitution save (DC 8 + your ability modifier + proficiency) or falls prone."],
  vex: ["Vex", "Hit and deal damage: advantage on your next attack roll against that creature before the end of your next turn."],
};

/* The standard weapons (the 2024 table; masteries are 2024 rules). [id, name, category, melee/ranged, dice, damage type, properties, range, versatile dice, mastery] */
const W = [
  ["club", "Club", "simple", "melee", "1d4", "bludgeoning", ["light"], "", "", "slow"],
  ["dagger", "Dagger", "simple", "melee", "1d4", "piercing", ["finesse", "light", "thrown"], "20/60", "", "nick"],
  ["greatclub", "Greatclub", "simple", "melee", "1d8", "bludgeoning", ["twohanded"], "", "", "push"],
  ["handaxe", "Handaxe", "simple", "melee", "1d6", "slashing", ["light", "thrown"], "20/60", "", "vex"],
  ["javelin", "Javelin", "simple", "melee", "1d6", "piercing", ["thrown"], "30/120", "", "slow"],
  ["lighthammer", "Light Hammer", "simple", "melee", "1d4", "bludgeoning", ["light", "thrown"], "20/60", "", "nick"],
  ["mace", "Mace", "simple", "melee", "1d6", "bludgeoning", [], "", "", "sap"],
  ["quarterstaff", "Quarterstaff", "simple", "melee", "1d6", "bludgeoning", ["versatile"], "", "1d8", "topple"],
  ["sickle", "Sickle", "simple", "melee", "1d4", "slashing", ["light"], "", "", "nick"],
  ["spear", "Spear", "simple", "melee", "1d6", "piercing", ["thrown", "versatile"], "20/60", "1d8", "sap"],
  ["dart", "Dart", "simple", "ranged", "1d4", "piercing", ["finesse", "thrown"], "20/60", "", "vex"],
  ["lightcrossbow", "Light Crossbow", "simple", "ranged", "1d8", "piercing", ["ammunition", "loading", "twohanded"], "80/320", "", "slow"],
  ["shortbow", "Shortbow", "simple", "ranged", "1d6", "piercing", ["ammunition", "twohanded"], "80/320", "", "vex"],
  ["sling", "Sling", "simple", "ranged", "1d4", "bludgeoning", ["ammunition"], "30/120", "", "slow"],
  ["battleaxe", "Battleaxe", "martial", "melee", "1d8", "slashing", ["versatile"], "", "1d10", "topple"],
  ["flail", "Flail", "martial", "melee", "1d8", "bludgeoning", [], "", "", "sap"],
  ["glaive", "Glaive", "martial", "melee", "1d10", "slashing", ["heavy", "reach", "twohanded"], "", "", "graze"],
  ["greataxe", "Greataxe", "martial", "melee", "1d12", "slashing", ["heavy", "twohanded"], "", "", "cleave"],
  ["greatsword", "Greatsword", "martial", "melee", "2d6", "slashing", ["heavy", "twohanded"], "", "", "graze"],
  ["halberd", "Halberd", "martial", "melee", "1d10", "slashing", ["heavy", "reach", "twohanded"], "", "", "cleave"],
  ["lance", "Lance", "martial", "melee", "1d10", "piercing", ["heavy", "reach", "twohanded"], "", "", "topple"],
  ["longsword", "Longsword", "martial", "melee", "1d8", "slashing", ["versatile"], "", "1d10", "sap"],
  ["maul", "Maul", "martial", "melee", "2d6", "bludgeoning", ["heavy", "twohanded"], "", "", "topple"],
  ["morningstar", "Morningstar", "martial", "melee", "1d8", "piercing", [], "", "", "sap"],
  ["pike", "Pike", "martial", "melee", "1d10", "piercing", ["heavy", "reach", "twohanded"], "", "", "push"],
  ["rapier", "Rapier", "martial", "melee", "1d8", "piercing", ["finesse"], "", "", "vex"],
  ["scimitar", "Scimitar", "martial", "melee", "1d6", "slashing", ["finesse", "light"], "", "", "nick"],
  ["shortsword", "Shortsword", "martial", "melee", "1d6", "piercing", ["finesse", "light"], "", "", "vex"],
  ["trident", "Trident", "martial", "melee", "1d8", "piercing", ["thrown", "versatile"], "20/60", "1d10", "topple"],
  ["warpick", "War Pick", "martial", "melee", "1d8", "piercing", ["versatile"], "", "1d10", "sap"],
  ["warhammer", "Warhammer", "martial", "melee", "1d8", "bludgeoning", ["versatile"], "", "1d10", "push"],
  ["whip", "Whip", "martial", "melee", "1d4", "slashing", ["finesse", "reach"], "", "", "slow"],
  ["blowgun", "Blowgun", "martial", "ranged", "1d1", "piercing", ["ammunition", "loading"], "25/100", "", "vex"],
  ["handcrossbow", "Hand Crossbow", "martial", "ranged", "1d6", "piercing", ["ammunition", "light", "loading"], "30/120", "", "vex"],
  ["heavycrossbow", "Heavy Crossbow", "martial", "ranged", "1d10", "piercing", ["ammunition", "heavy", "loading", "twohanded"], "100/400", "", "push"],
  ["longbow", "Longbow", "martial", "ranged", "1d8", "piercing", ["ammunition", "heavy", "twohanded"], "150/600", "", "slow"],
  ["musket", "Musket", "martial", "ranged", "1d12", "piercing", ["ammunition", "loading", "twohanded"], "40/120", "", "slow"],
  ["pistol", "Pistol", "martial", "ranged", "1d10", "piercing", ["ammunition", "loading"], "30/90", "", "vex"],
];
export const WEAPONS = W.map(([id, name, cat, type, dice, dtype, props, range, vers, mastery]) => ({ id, name, cat, type, dice, dtype, props, range, vers, mastery }));
const WEAP = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));
export const weaponById = (id) => WEAP[id] || null;
export const WEAPON_GROUPS = [["simple", "melee", "Simple melee"], ["simple", "ranged", "Simple ranged"], ["martial", "melee", "Martial melee"], ["martial", "ranged", "Martial ranged"]];

/* Armor: [id, name, base AC, Dexterity ("full", "max2" or "none"), weight class, Strength needed, disadvantage on Stealth] */
const A = [
  ["padded-armor", "Padded Armor", 11, "full", "light", 0, true], ["leather-armor", "Leather Armor", 11, "full", "light", 0, false], ["studded-leather-armor", "Studded Leather Armor", 12, "full", "light", 0, false],
  ["hide-armor", "Hide Armor", 12, "max2", "medium", 0, false], ["chain-shirt", "Chain Shirt", 13, "max2", "medium", 0, false], ["scale-mail", "Scale Mail", 14, "max2", "medium", 0, true],
  ["breastplate", "Breastplate", 14, "max2", "medium", 0, false], ["half-plate-armor", "Half Plate Armor", 15, "max2", "medium", 0, true],
  ["ring-mail", "Ring Mail", 14, "none", "heavy", 0, true], ["chain-mail", "Chain Mail", 16, "none", "heavy", 13, true], ["splint-armor", "Splint Armor", 17, "none", "heavy", 15, true], ["plate-armor", "Plate Armor", 18, "none", "heavy", 15, true],
];
export const ARMORS = A.map(([id, name, ac, dex, type, str, stealth]) => ({ id, name, ac, dex, type, str, stealth }));
const ARM = Object.fromEntries(ARMORS.map((a) => [a.id, a]));
export const armorById = (id) => ARM[id] || null;

export const FOCI = [
  { id: "arcane", name: "Arcane focus", hint: "crystal, orb, rod, staff or wand" },
  { id: "druidic", name: "Druidic focus", hint: "sprig of mistletoe, wooden staff or yew wand" },
  { id: "holy", name: "Holy symbol", hint: "amulet, emblem or reliquary" },
  { id: "instrument", name: "Musical instrument", hint: "for bards" },
  { id: "other", name: "Other focus", hint: "" },
];

/* ---------- cleaning (the server keeps only this) ---------- */
const DICE = /^\d{1,2}d\d{1,3}$/i;
const str = (v, n) => String(v ?? "").slice(0, n);
const int = (v, lo, hi, d = 0) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const idOk = (v) => String(v ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 24);   // (letters and digits only, like the server's ids)
function cleanGear0(g) {
  const kind = ["weapon", "shield", "focus", "armor"].includes(g?.kind) ? g.kind : "weapon";
  const out = { id: idOk(g?.id) || Math.random().toString(36).slice(2, 10), from: idOk(g?.from), kind, base: "", name: str(g?.name, 60).trim(), magic: int(g?.magic, 0, 3), note: str(g?.note, 200) };
  if (kind === "weapon") {
    out.base = WEAP[g?.base] ? g.base : "";
    out.dice = DICE.test(String(g?.dice || "").trim()) ? String(g.dice).trim().toLowerCase() : "";
    out.dtype = DTYPES.includes(g?.dtype) ? g.dtype : "";
    out.type = g?.type === "ranged" ? "ranged" : "melee";
    out.props = (Array.isArray(g?.props) ? g.props : []).filter((p) => p in PROPS).slice(0, 9);
    out.range = str(g?.range, 20).replace(/[^\d/ ]/g, "").trim();
    out.vers = DICE.test(String(g?.vers || "").trim()) ? String(g.vers).trim().toLowerCase() : "";
    out.mastery = g?.mastery in MASTERY ? g.mastery : "";
    out.extra = (Array.isArray(g?.extra) ? g.extra : []).filter((e) => DICE.test(String(e?.dice || "").trim()) && DTYPES.includes(e?.type)).slice(0, 3).map((e) => ({ dice: String(e.dice).trim().toLowerCase(), type: e.type }));
    out.abil = ABK.includes(g?.abil) ? g.abil : "";
    out.prof = g?.prof !== false;
    out.atkMisc = int(g?.atkMisc, -10, 10);
    out.dmgMisc = int(g?.dmgMisc, -10, 10);
    if (g?.power === false) out.power = false;   // the player turned Sharpshooter's or Great Weapon Master's −5/+10 off for this weapon
    if (g?.duel === false) out.duel = false;     // ...or Dueling's +2 (they hold a second weapon with it)
  } else {
    out.equipped = g?.equipped !== false;
    if (kind === "focus") { out.base = FOCI.some((f) => f.id === g?.base) ? g.base : "other"; out.focusDc = !!g?.focusDc; }
    if (kind === "armor") {
      out.base = ARM[g?.base] ? g.base : "chain-mail";
      if (g?.light) out.light = true;   // (mithral: no Strength needed, no disadvantage on Stealth)
    }
  }
  if (!out.name) out.name = defaultName(out);
  return out;
}
export function cleanGear(g) {
  const o = cleanGear0(g), h = o && cleanHb(g?.hb);
  if (h) o.hb = h;   // (the DM's decision on homebrew)
  return o;
}
export const cleanGearList = (list) => (Array.isArray(list) ? list : []).slice(0, 30).map(cleanGear);

/* "Longsword +1", "Shield +2", "Arcane focus" */
export function defaultName(g) {
  const base = g.kind === "shield" ? "Shield" : g.kind === "armor" ? (ARM[g.base]?.name || "Armor") : g.kind === "focus" ? (FOCI.find((f) => f.id === g.base)?.name || "Focus") : (WEAP[g.base]?.name || "Weapon");
  return `${base}${g.magic ? ` +${g.magic}` : ""}`;
}

/* A weapon's stats: from the table for a standard weapon, or its own for homebrew. */
export function weaponOf(g) {
  const b = WEAP[g.base];
  if (b) return { ...b };
  return { id: "", name: g.name, cat: "", type: g.type || "melee", dice: g.dice || "1d4", dtype: g.dtype || "bludgeoning", props: g.props || [], range: g.range || "", vers: g.vers || "", mastery: g.mastery || "" };
}

/* ---------- what it does for a character ---------- */
const modOf = (s) => Math.floor(((Number(s) || 10) - 10) / 2);
const profOf = (level) => 2 + Math.floor((Math.min(20, Math.max(1, Number(level) || 1)) - 1) / 4);
const showDice = (d) => d.replace(/^1d1(?=$|[+-])/, "1");
const withBonus = (dice, b) => (b ? `${dice}${b > 0 ? "+" : "-"}${Math.abs(b)}` : dice);

/* A weapon as an attack, worked out from the character `c` (the sheet's .char): which ability, the attack bonus, the damage. */
export function gearAttack(c, g) {
  const w = weaponOf(g), ab = effAbilities(c), P = profOf(c?.info?.level);
  const finesse = w.props.includes("finesse");
  let abil = g.abil || (w.type === "ranged" && !w.props.includes("thrown") ? "dex" : finesse ? (modOf(ab.dex) > modOf(ab.str) ? "dex" : "str") : w.type === "ranged" ? "dex" : "str");
  if (!g.abil) {   // a Hexblade's one-handed weapons and a Battle Smith's magic weapons can use Charisma or Intelligence when it's better
    const sx = subclassEffects(c), can = [abil];
    if (sx.chaWeapons && !w.props.includes("twohanded")) can.push("cha");
    if (sx.intMagicWeapons && (Number(g.magic) || 0) > 0) can.push("int");
    abil = can.reduce((best, k) => (modOf(ab[k]) > modOf(ab[best]) ? k : best), abil);
  }
  const m = modOf(ab[abil]), magic = Number(g.magic) || 0;
  const ft = featTotals(c);
  // Sharpshooter (ranged) and Great Weapon Master (heavy melee), 2014 rules: −5 to hit, +10 damage, unless switched off on this weapon
  const powerFeat = g.prof === false ? "" : ft.sharpshooter && w.type === "ranged" ? "Sharpshooter" : ft.gwm14 && w.type === "melee" && w.props.includes("heavy") ? "Great Weapon Master" : "";   // (only with a weapon they're proficient with)
  const powerOn = !!powerFeat && g.power !== false;
  const styles = styleIds(c), archery = w.type === "ranged" && (ft.archery || styles.has("archery"));
  const bonus = m + (g.prof !== false ? P : 0) + magic + (Number(g.atkMisc) || 0) + (archery ? 2 : 0) + (powerOn ? -5 : 0);   // (the Archery fighting style)
  const cx = classEffects(c);
  // Fighting styles: Dueling (+2 with a one-handed melee weapon, unless switched off on this weapon because they hold a second one);
  // Great Weapon Fighting (two-handed melee weapons: 1s and 2s on the damage dice, worked out when the damage is rolled)
  const canDuel = styles.has("dueling") && w.type === "melee" && !w.props.includes("twohanded"), duel = canDuel && g.duel !== false;
  const gwf = w.type === "melee" && w.props.includes("twohanded") ? gwfMode(c) : "";
  const db0 = m + magic + (Number(g.dmgMisc) || 0) + (powerOn ? 10 : 0) + (ft.gwm24 && w.props.includes("heavy") ? P : 0) + (cx.raging && w.type === "melee" && abil === "str" ? cx.rageDmg : 0);   // (Rage)
  const db = db0 + (duel ? 2 : 0);
  const parts = [{ dice: withBonus(w.dice, db), type: w.dtype }, ...(g.extra || []).map((e) => ({ dice: e.dice, type: e.type })), ...(cx.smite && w.type === "melee" ? [{ dice: "1d8", type: "radiant" }] : [])];   // (Improved Divine Smite)
  const damage = parts.map((p) => `${p.dice} ${p.type}`).join(" + ");          // what is rolled (and what the server reads)
  const shown = parts.map((p) => `${showDice(p.dice)} ${p.type}`).join(" + ");  // what is shown
  const vers = w.props.includes("versatile") && w.vers ? `${withBonus(w.vers, db0)} ${w.dtype} with two hands` : "";   // (Dueling is one-handed)
  const styleNotes = [archery ? "Archery +2 to hit" : "", duel ? "Dueling +2 damage" : "", gwf ? `Great Weapon Fighting: damage dice of 1 or 2 ${gwf === "min3" ? "count as 3" : "are rolled again"}` : ""].filter(Boolean);
  return { id: g.id, name: g.name, abil, power: powerFeat ? { feat: powerFeat, on: powerOn } : null, bonus, bonusText: `${bonus >= 0 ? "+" : "−"}${Math.abs(bonus)}`, damage, shown, parts, vers, w, mastery: w.mastery,
    duel: canDuel ? { on: duel } : null, gwf, styleNotes };
}

/* What equipped shields and foci add: AC, and the spell attack and save DC bonuses. (Only the best of each counts.) */
export function gearEffects(c) {
  const out = { ac: 0, acFrom: "", spellAtk: 0, spellDc: 0, focusFrom: "" };
  for (const g of c?.gear || []) {
    if (!hbActive(g)) continue;   // homebrew waiting for the DM (or turned down) does nothing
    if (g.equipped === false) continue;
    if (g.kind === "shield") { const v = 2 + (Number(g.magic) || 0); if (v > out.ac) { out.ac = v; out.acFrom = g.name; } }
    if (g.kind === "focus" && g.magic > 0) {
      if (g.magic > out.spellAtk) { out.spellAtk = g.magic; out.focusFrom = g.name; }
      if (g.focusDc && g.magic > out.spellDc) out.spellDc = g.magic;
    }
  }
  return out;
}

/* Armor class, worked out: the best of the armor they have equipped (its AC, Dexterity up to its limit, its magic) or, without
   armor, 10 + Dexterity, Unarmored Defense, Draconic Resilience or the race's natural armor; then an equipped shield, the Defense
   fighting style and a race's own bonus. Natural armor counts like armor (the better of the two is used, as the books say), and a
   tortle's shell is 17 whatever they wear. It's used when the sheet's AC is set to work itself out: on its own as soon as armor is
   equipped or the race has natural armor, unless the player chose to type their AC (combat.acMode "typed"), or always if they chose
   "auto". Returns { ac, auto, computed, parts, notes, canAuto, armor, lyc, nat }. */
const sgn = (n) => `${n >= 0 ? "+" : "−"}${Math.abs(n)}`;
export function acOf(c) {
  const ab = effAbilities(c), dex = modOf(ab.dex), fx = gearEffects(c), cx = classEffects(c), sx = subclassEffects(c), ft = featTotals(c);
  const rv = raceView(c), rn = rv?.e?.nat || null, rBonus = Number(rv?.e?.acBonus) || 0;
  let worn = (c?.gear || []).filter((g) => g.kind === "armor" && g.equipped !== false && hbActive(g) && ARM[g.base]);
  const shield = fx.ac > 0;
  const parts = [], notes = [];
  if (rn?.shell && worn.length) { notes.push(`${rv.name}: armor gives you no benefit, so your shell's 17 is used (a shield still adds).`); worn = []; }
  let best = null;
  for (const g of worn) {
    const a = ARM[g.base], d = a.dex === "full" ? dex : a.dex === "max2" ? Math.min(2, dex) : 0, m = Number(g.magic) || 0;
    const v = a.ac + d + m;
    if (!best || v > best.v) best = { v, g, a, d, m };
  }
  const natOpt = rn ? (() => { const m = rn.add ? modOf(ab[rn.add]) : 0; return { v: rn.base + m, p: [`${rn.base} ${rn.name}`, ...(rn.add ? [`${sgn(m)} ${rn.add === "con" ? "Con" : "Dex"}`] : [])] }; })() : null;
  const defense = ft.defense || styleIds(c).has("defense");   // (the Defense fighting style: +1 in armor)
  const armored = best ? best.v + (defense ? 1 : 0) : -Infinity;
  let base;
  if (best && !(natOpt && natOpt.v > armored)) {
    base = armored;
    parts.push(`${best.a.ac} ${best.a.name}`);
    if (best.d) parts.push(`${sgn(best.d)} Dex${best.a.dex === "max2" && dex > 2 ? " (max 2)" : ""}`);
    if (best.m) parts.push(`+${best.m} magic`);
    if (defense) parts.push("+1 Defense");
    if (!best.g.light && best.a.str && (Number(ab.str) || 10) < best.a.str) notes.push(`${best.g.name} needs Strength ${best.a.str}: your speed drops by 10 ft.`);
    if (!best.g.light && best.a.stealth) notes.push(`${best.g.name}: disadvantage on Stealth checks.`);
  } else {
    const opts = best ? [] : [{ v: 10 + dex, p: ["10 base", `${sgn(dex)} Dex`] }];
    if (!best && cx.unarmored && !(cx.unarmored === "wis" && shield)) { const m2 = modOf(ab[cx.unarmored]); opts.push({ v: 10 + dex + m2, p: ["10 Unarmored Defense", `${sgn(dex)} Dex`, `${sgn(m2)} ${cx.unarmored === "wis" ? "Wis" : "Con"}`] }); }
    if (!best && sx.unarmored) opts.push({ v: 13 + dex, p: ["13 Draconic Resilience", `${sgn(dex)} Dex`] });
    if (natOpt) opts.push(natOpt);
    const o = opts.sort((x, y) => y.v - x.v)[0];
    base = o.v;
    parts.push(...o.p);
    if (best) notes.push(`Your ${rn.name.toLowerCase()} (${natOpt.v}) beats your ${best.g.name} (${armored}), so it's used.`);
  }
  if (rBonus) { base += rBonus; parts.push(`+${rBonus} ${rv.e.acFrom || "race"}`); }
  const ly = lycAc(c);   // lycanthropy: a form's natural armor (+1 in wolf or hybrid form, say)
  const computed = base + fx.ac + ly.ac;
  if (fx.ac) parts.push(`+${fx.ac} ${fx.acFrom}`);
  if (ly.ac) parts.push(`${sgn(ly.ac)} ${ly.from}`);
  const mode = c?.combat?.acMode || "";
  const auto = mode === "auto" || (mode !== "typed" && (!!best || !!rn || !!rBonus));
  const typed = (Number(c?.combat?.ac) || 0) + fx.ac + ly.ac;
  return { ac: auto ? computed : typed, auto, computed, typed, parts, notes, canAuto: true, armor: best ? best.g.name : "", lyc: ly,
    nat: natOpt ? { v: natOpt.v + rBonus, name: rn.name } : rBonus ? { v: 0, bonus: rBonus, name: rv.e.acFrom } : null };
}

/* One line for an inventory list or a card. */
export function gearSummary(g) {
  if (g.kind === "shield") return `+${2 + (g.magic || 0)} AC`;
  if (g.kind === "armor") {
    const a = ARM[g.base];
    if (!a) return "Armor";
    return [`AC ${a.ac + (g.magic || 0)}${a.dex === "full" ? " + Dex" : a.dex === "max2" ? " + Dex (max 2)" : ""}`, `${a.type} armor`,
      !g.light && a.str ? `Strength ${a.str}` : "", !g.light && a.stealth ? "disadvantage on Stealth" : ""].filter(Boolean).join(" · ");
  }
  if (g.kind === "focus") return g.magic ? `+${g.magic} spell attacks${g.focusDc ? " and save DCs" : ""}` : "Spellcasting focus";
  const w = weaponOf(g);
  const dmg = [`${showDice(w.dice)}${g.magic ? `+${g.magic}` : ""} ${w.dtype}`, ...(g.extra || []).map((e) => `${e.dice} ${e.type}`)].join(" + ");
  const props = w.props.map((p) => (p === "versatile" && w.vers ? `versatile (${w.vers})` : p === "thrown" || p === "ammunition" ? `${PROPS[p].toLowerCase()}${w.range ? ` ${w.range} ft` : ""}` : PROPS[p].toLowerCase()));
  return [dmg, props.join(", "), w.mastery ? `mastery: ${MASTERY[w.mastery][0]}` : ""].filter(Boolean).join(" · ");
}

/* ---------- the DM gives, the sheet follows ---------- */
/* Make a character's gear match the items the DM has given them: add new ones, update changed ones, remove ones taken away.
   The player's own choices (equipped, proficient, ability) are kept. Returns true if anything changed. */
export function syncGearFromItems(c, items) {
  c.gear = Array.isArray(c.gear) ? c.gear : [];
  const given = (items || []).filter((it) => it && it.gear && it.id);
  let changed = false;
  for (const it of given) {
    const want = cleanGear({ ...it.gear, id: `inv${idOk(it.id)}`.slice(0, 24), from: it.id, name: it.name || it.gear.name });   // (the item's name: "Dawnbreaker", not "Longsword +3")
    const have = c.gear.find((g) => g.from === it.id);
    if (!have) { c.gear.push(want); changed = true; continue; }
    const keep = { equipped: have.equipped, prof: have.prof, abil: have.abil, power: have.power, duel: have.duel };
    const next = { ...want, id: have.id };
    if (want.kind === "weapon") { next.prof = keep.prof; next.abil = keep.abil; if (keep.power === false) next.power = false; if (keep.duel === false) next.duel = false; } else next.equipped = keep.equipped;
    if (JSON.stringify(next) !== JSON.stringify(have)) { Object.keys(have).forEach((k) => delete have[k]); Object.assign(have, next); changed = true; }
  }
  const ids = new Set(given.map((it) => it.id));
  for (let i = c.gear.length - 1; i >= 0; i--) if (c.gear[i].from && !ids.has(c.gear[i].from)) { c.gear.splice(i, 1); changed = true; }   // (edited in place: the sheet holds on to this list)
  return changed;
}
