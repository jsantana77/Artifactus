/* Fighting styles: which classes get one and when, the choice kept on the character (char.styles = { Fighter: "defense",
   Champion: "archery", Paladin: "", Ranger: "", Swords: "dueling", BloodHunter: "gwf" }), and the ones the app applies by itself (Archery, Defense,
   Dueling, Great Weapon Fighting, Thrown Weapon Fighting, Superior Technique). Styles from feats count too: the 2024 Fighting
   Style feats and Fighting Initiate. Short summaries in plain words, not the books' text.
   Nothing here touches a page, and it needs no other rules module that could need it back, so any of them can use it. */
import { classList } from "./multiclass.js";
import { subclassNamed } from "./subclasses.js";

/* auto: what the app does with it by itself (shown on the sheet). tasha: from Tasha's Cauldron (2014 rules). only: the classes
   whose own feature offers it (the 2024 rules let paladins and rangers take any Fighting Style feat, marked "2024"). */
export const STYLE_INFO = {
  archery: { name: "Archery", text: "+2 to attack rolls with ranged weapons.", auto: "+2 to hit with ranged weapons" },
  blind: { name: "Blind Fighting", text: "Blindsight 10 ft: you see anything within 10 ft that isn't behind total cover, invisible or not, unless it hides from you.", tasha: true },
  defense: { name: "Defense", text: "+1 AC while you wear armor.", auto: "+1 AC in armor" },
  dueling: { name: "Dueling", text: "+2 damage with a melee weapon held in one hand when you hold no other weapon.", auto: "+2 damage with one-handed melee weapons (switch it off on a weapon when you hold a second one)" },
  gwf: { name: "Great Weapon Fighting", text: "With a two-handed (or versatile, held in both hands) melee weapon, damage dice that roll 1 or 2 are rolled again and you keep the new roll (2014 rules), or count as 3 (2024 rules).", auto: "1s and 2s on two-handed melee weapons' damage dice" },
  interception: { name: "Interception", text: "Reaction, holding a shield or a simple or martial weapon: when a creature you can see hits someone within 5 ft of you, cut the damage by 1d10 + your proficiency bonus.", tasha: true },
  protection: { name: "Protection", text: "Reaction, holding a shield: when a creature you can see attacks someone else within 5 ft of you, the attack has disadvantage." },
  technique: { name: "Superior Technique", text: "Learn one Battle Master maneuver and gain a superiority die (d6) to fuel it; it comes back on a short rest.", auto: "a superiority die (d6) you can add to a hit", tasha: true },
  thrown: { name: "Thrown Weapon Fighting", text: "Draw a thrown weapon as part of the attack, and +2 damage when you throw it.", auto: "+2 damage as an add-on when you throw a weapon", tasha: true },
  twf: { name: "Two-Weapon Fighting", text: "When you attack with a second light weapon (the bonus action attack), add your ability modifier to its damage." },
  unarmed: { name: "Unarmed Fighting", text: "Unarmed strikes deal 1d6 + Strength (1d8 with no weapon or shield in hand), and a creature you're grappling takes 1d4 bludgeoning at the start of each of your turns.", tasha: true },
  blessed: { name: "Blessed Warrior", text: "Learn two cleric cantrips (Charisma is your spellcasting ability for them): add them to your spells.", tasha: true },
  druidic: { name: "Druidic Warrior", text: "Learn two druid cantrips (Wisdom is your spellcasting ability for them): add them to your spells.", tasha: true },
};
export const STYLE_IDS = Object.keys(STYLE_INFO);

const ALL_FIGHTER = ["archery", "blind", "defense", "dueling", "gwf", "interception", "protection", "technique", "thrown", "twf", "unarmed"];
const PALADIN = ["blessed", "blind", "defense", "dueling", "gwf", "interception", "protection"];
const RANGER = ["archery", "blind", "defense", "druidic", "dueling", "thrown", "twf"];
const ANY24 = ["archery", "blind", "defense", "dueling", "gwf", "interception", "protection", "thrown", "twf", "unarmed"];   // the 2024 Fighting Style feats
/* Which rules a character seems to use: 2024 with a 2024 species or any 2024 feat, otherwise 2014. */
export const rulesOf = (c) => (/^s24-/.test(String(c?.race?.id || "")) || (Array.isArray(c?.feats) ? c.feats : []).some((f) => /^(o24|g24|f24|e24)-/.test(String(f?.fid || ""))) ? "2024" : "2014");

/* The fighting style features a character has: [{ key, label, options: [{ id, name, note }] }]. */
export function styleSlots(c) {
  const out = [], r24 = rulesOf(c) === "2024";
  const opts = (ids, extra = []) => [...ids, ...extra.filter((x) => !ids.includes(x))].map((id) => ({ id, name: STYLE_INFO[id].name, note: ids.includes(id) ? (STYLE_INFO[id].tasha ? "Tasha's" : "") : "2024 rules" }));
  for (const { cls, sub: raw, level: lv } of classList(c)) {
    const sub = subclassNamed(cls, raw) || "";
    if (cls === "Fighter" && lv >= 1) out.push({ key: "Fighter", label: "Fighter, level 1", options: opts(ALL_FIGHTER) });
    if (cls === "Fighter" && sub === "Champion" && lv >= (r24 ? 7 : 10)) out.push({ key: "Champion", label: `Champion, level ${r24 ? 7 : 10}: Additional Fighting Style`, options: opts(ALL_FIGHTER) });
    if (cls === "Paladin" && lv >= 2) out.push({ key: "Paladin", label: "Paladin, level 2", options: opts(PALADIN, ANY24) });
    if (cls === "Ranger" && lv >= 2) out.push({ key: "Ranger", label: "Ranger, level 2", options: opts(RANGER, ANY24) });
    if (cls === "Bard" && /swords/i.test(sub) && lv >= 3) out.push({ key: "Swords", label: "College of Swords, level 3", options: opts(["dueling", "twf"]) });
    if (cls === "Blood Hunter" && lv >= 2) out.push({ key: "BloodHunter", label: "Blood Hunter, level 2", options: opts(["archery", "dueling", "gwf", "twf"]) });
  }
  return out;
}

/* Every fighting style a character has: from its class features (a style the feature doesn't offer is ignored) and its feats. */
export function styleIds(c) {
  const out = new Set(), picks = c?.styles || {};
  for (const s of styleSlots(c)) { const v = picks[s.key]; if (v && s.options.some((o) => o.id === v)) out.add(v); }
  for (const f of Array.isArray(c?.feats) ? c.feats : []) {
    const m = /^f24-(.+)$/.exec(String(f?.fid || ""));
    if (m) { const id = { "blind-fighting": "blind", "great-weapon-fighting": "gwf", "thrown-weapon-fighting": "thrown", "two-weapon-fighting": "twf", "unarmed-fighting": "unarmed" }[m[1]] || m[1]; if (STYLE_INFO[id]) out.add(id); }
    const p = f?.picks?.style;
    if (p && STYLE_INFO[p]) out.add(p);   // (Fighting Initiate)
  }
  return out;
}
/* How Great Weapon Fighting works for them: "min3" (2024: a 1 or 2 counts as 3), "reroll" (2014: roll it again), or "" without it. */
export function gwfMode(c) {
  if (!styleIds(c).has("gwf")) return "";
  const fromFeat = (Array.isArray(c?.feats) ? c.feats : []).some((f) => f?.fid === "f24-great-weapon-fighting");
  return fromFeat || rulesOf(c) === "2024" ? "min3" : "reroll";
}

/* What the server keeps. */
export function cleanStyles(x) {
  const out = {};
  for (const k of ["Fighter", "Champion", "Paladin", "Ranger", "Swords", "BloodHunter"]) if (STYLE_INFO[x?.[k]]) out[k] = x[k];
  return out;
}
