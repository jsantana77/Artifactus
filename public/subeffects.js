/* The subclass features that change numbers the app already works out (marked * in subfeatures.js). Nothing here touches a page,
   so the server uses it too. Everything else a subclass gives is listed on the sheet for the player to apply. */
import { classNamed, subclassNamed } from "./subclasses.js";
import { classList } from "./multiclass.js";
import { effAbilities, effSkills } from "./races.js";
import { featTotals } from "./feats.js";
import { classEffects } from "./classfeatures.js";

const ABIL = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };

export function subclassEffects(c) {
  const subs = classList(c).filter((e) => e.known && e.sub && subclassNamed(e.cls, e.sub));   // (each at its own class's level)
  const first = subs[0];
  const fx = { cls: first?.cls || "", sub: first?.sub || "", level: first?.level || 1, subs, critMin: 20, halfProf: false, initAbil: "", initProf: false, hpPerLevel: 0, unarmored: false, chaWeapons: false, intMagicWeapons: false, thirdCaster: false };
  if (!subs.length) return fx;
  const is = (C, S, L = 1) => subs.some((e) => e.cls === C && e.sub === S && e.level >= L);
  if (is("Fighter", "Champion", 3)) fx.critMin = 19;                 // Improved Critical
  if (is("Fighter", "Champion", 15)) fx.critMin = 18;                // Superior Critical
  if (is("Fighter", "Champion", 7)) fx.halfProf = true;              // Remarkable Athlete
  if (is("Rogue", "Swashbuckler", 3)) fx.initAbil = "cha";           // Rakish Audacity
  if (is("Ranger", "Gloom Stalker", 3)) fx.initAbil = "wis";         // Dread Ambusher
  if (is("Wizard", "War Magic", 2) || is("Wizard", "Chronurgy", 2)) fx.initAbil = "int";   // Tactical Wit, Temporal Awareness
  if (is("Paladin", "Oath of the Watchers", 7)) fx.initProf = true;  // Aura of the Sentinel
  if (is("Sorcerer", "Draconic")) { fx.hpPerLevel = 1; fx.unarmored = true; }   // Draconic Resilience
  if (is("Warlock", "Hexblade")) fx.chaWeapons = true;               // Hex Warrior
  if (is("Artificer", "Battle Smith", 3)) fx.intMagicWeapons = true; // Battle Ready
  if (is("Fighter", "Eldritch Knight", 3) || is("Rogue", "Arcane Trickster", 3)) fx.thirdCaster = true;
  return fx;
}

/* What is being applied, in words, for the sheet. */
export function subclassEffectText(fx) {
  const out = [];
  if (fx.critMin < 20) out.push(`Critical hits with weapons on ${fx.critMin}–20`);
  if (fx.halfProf) out.push("Half proficiency on Strength, Dexterity and Constitution checks you aren't proficient in, and on initiative");
  if (fx.initAbil) out.push(`${ABIL[fx.initAbil]} added to initiative`);
  if (fx.initProf) out.push("Proficiency bonus added to initiative");
  if (fx.hpPerLevel) out.push(`+${fx.hpPerLevel} hit point a level when leveling up`);
  if (fx.unarmored) out.push("Armor class 13 + Dexterity without armor (shown under Armor class)");
  if (fx.chaWeapons) out.push("Charisma for one-handed weapon attacks when it's better");
  if (fx.intMagicWeapons) out.push("Intelligence for magic weapon attacks when it's better");
  if (fx.thirdCaster) out.push("Third-caster spell slots when leveling up");
  return out;
}

/* Initiative and passive Perception with everything counted: scores with race and feats, subclass features, and feats. */
const m = (s) => Math.floor(((Number(s) || 10) - 10) / 2);
const profOf = (c) => 2 + Math.floor((Math.max(1, Math.min(20, Number(c?.info?.level) || 1)) - 1) / 4);
export function initiativeOf(c) {
  const ab = effAbilities(c), sx = subclassEffects(c), ft = featTotals(c), P = profOf(c);
  const jack = classEffects(c).jack && !sx.halfProf ? Math.floor(P / 2) : 0;   // Jack of All Trades (Remarkable Athlete's half, rounded up, is better)
  return m(ab.dex) + (Number(c?.combat?.initMisc) || 0) + (sx.initAbil ? m(ab[sx.initAbil]) : 0) + (sx.initProf ? P : 0) + (sx.halfProf ? Math.ceil(P / 2) : 0) + jack + ft.init + (ft.initProf ? P : 0);
}
export function passiveOf(c) {
  const ab = effAbilities(c);
  return 10 + m(ab.wis) + profOf(c) * (effSkills(c).perception || 0) + featTotals(c).passive;
}
