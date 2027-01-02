/* Damage a character can add to a weapon hit, by class and subclass: Sneak Attack, Divine Smite and the like. Each is chosen on or
   off for an attack, and only a hit gets it. Nothing here touches a page: the server uses it to check what an attack may add. */
import { classNamed, subclassNamed } from "./subclasses.js";
import { classList } from "./multiclass.js";
import { styleIds } from "./styles.js";
import { classResources, inspirationDie } from "./classfeatures.js";
const hemocraftDie = (lv) => (lv >= 17 ? "d10" : lv >= 11 ? "d8" : lv >= 5 ? "d6" : "d4");   // (the Blood Hunter table)

export const smiteDice = (slot) => `${Math.min(5, 1 + slot)}d8`;   // 2d8 for a 1st-level slot, +1d8 a level, up to 5d8

/* w is the weapon (weaponOf from gear.js), or null for an attack typed on the sheet (then everything is offered).
   Each: { id, label, dice, type, slot (Divine Smite), spend (the class resource a hit uses up), left (how many of it are left),
   group (only one of a group per attack: the Blade Flourishes, a Crimson Rite), effect (what else it does: the flourishes' notes),
   vs (more dice against some kinds of creature: the Rite of the Dawn against undead) }. */
export function ridersFor(c, w) {
  const total = Math.max(1, Math.min(20, Number(c?.info?.level) || 1)), prof = 2 + Math.floor((total - 1) / 4);
  const melee = !w || w.type === "melee", finesseOrRanged = !w || w.type === "ranged" || (w.props || []).includes("finesse");
  const wt = w?.dtype || "slashing", out = [];
  const add = (id, label, dice, type, more = {}) => { if (!out.some((r) => r.id === id)) out.push({ id, label, dice, type, ...more }); };
  for (const { cls, sub: rawSub, level: lv, known } of classList(c)) {
    if (!known) continue;
    const sub = subclassNamed(cls, rawSub) || "";
    if (cls === "Rogue" && finesseOrRanged) add("sneak", `Sneak Attack (${Math.ceil(lv / 2)}d6)`, `${Math.ceil(lv / 2)}d6`, wt);
    if (cls === "Paladin" && lv >= 2 && melee) add("smite", "Divine Smite", "", "radiant", { slot: true });
    const strike = { Life: "radiant", War: wt, Tempest: "thunder", Nature: "fire", Trickery: "poison", Forge: "fire", Order: "psychic", Twilight: "radiant", Death: "necrotic" }[sub];
    if (cls === "Cleric" && lv >= 8 && strike) add("dstrike", `Divine Strike (${lv >= 14 ? 2 : 1}d8 ${strike})`, `${lv >= 14 ? 2 : 1}d8`, strike);
    if (cls === "Barbarian" && sub === "Zealot" && lv >= 3 && melee) add("fury", `Divine Fury (1d6 + ${Math.floor(lv / 2)} radiant)`, `1d6+${Math.floor(lv / 2)}`, "radiant");
    if (cls === "Warlock" && sub === "Hexblade") add("hexcurse", `Hexblade's Curse (+${prof} against the cursed target)`, `1d1+${prof - 1}`, wt);
    if (cls === "Ranger" && sub === "Gloom Stalker" && lv >= 3) add("ambush", "Dread Ambusher (1d8, first turn)", "1d8", wt);
    if (cls === "Ranger" && sub === "Horizon Walker" && lv >= 3) add("planar", `Planar Warrior (${lv >= 11 ? 2 : 1}d8 force)`, `${lv >= 11 ? 2 : 1}d8`, "force");
    if (cls === "Ranger" && sub === "Monster Slayer" && lv >= 3) add("prey", "Slayer's Prey (1d6)", "1d6", wt);
    if (cls === "Ranger" && sub === "Fey Wanderer" && lv >= 3) add("dreadful", `Dreadful Strikes (${lv >= 11 ? "1d6" : "1d4"} psychic)`, lv >= 11 ? "1d6" : "1d4", "psychic");
    if (cls === "Ranger" && sub === "Swarmkeeper" && lv >= 3) add("swarm", "Gathered Swarm (1d6 piercing)", "1d6", "piercing");
    if (cls === "Fighter" && sub === "Battle Master" && lv >= 3) { const d = lv >= 18 ? "d12" : lv >= 10 ? "d10" : "d8"; add("sup", `Superiority die (1${d}), spends a die`, `1${d}`, wt, { spend: "sup" }); }
    // College of Swords: a Blade Flourish on a hit, once a turn, for a Bardic Inspiration die (or a d6 for free, with Master's Flourish)
    if (cls === "Bard" && /swords/i.test(sub) && lv >= 3) {
      const die = `1${inspirationDie(lv)}`;
      for (const [k, name, effect] of FLOURISHES) {
        add(`fl-${k}`, `${name} (${die}, spends Bardic Inspiration)`, die, wt, { spend: "bardic", group: "flourish", effect: k });
        if (lv >= 14) add(`fl-${k}6`, `${name} (1d6, Master's Flourish: no Inspiration spent)`, "1d6", wt, { group: "flourish", effect: k });
      }
    }
    // Blood Hunter: the Crimson Rite on the weapon (one at a time: the player picks the one they've lit), Brand of Sundering
    if (cls === "Blood Hunter" && lv >= 2) {
      const die = `1${hemocraftDie(lv)}`, rites = [["Flame", "fire"], ["Frozen", "cold"], ["Storm", "lightning"]];
      if (lv >= 14) rites.push(["Dead", "necrotic"], ["Oracle", "psychic"], ["Roar", "thunder"]);
      if (/ghostslayer/i.test(sub) && lv >= 3) rites.push(["Dawn", "radiant"]);
      for (const [n, t] of rites) add(`rite-${t}`, `Rite of the ${n} (${die} ${t})`, die, t, { group: "rite", ...(n === "Dawn" ? { vs: { kinds: ["undead"], dice: die, label: "Rite of the Dawn against undead" } } : {}) });
      if (/ghostslayer/i.test(sub) && lv >= 11) add("sunder", `Brand of Sundering (${die}, against your branded creature)`, die, wt);
    }
    // Force Wielder: the Marauder's Force Enhanced Strikes (a Force Point for the force die), the Assassin's Sneak Attack (melee)
    if (cls === "Force Wielder" && /marauder/i.test(sub) && lv >= 6) { const fd = lv >= 17 ? "d10" : lv >= 11 ? "d8" : lv >= 5 ? "d6" : "d4"; add("fenh", `Force Enhanced Strikes (1${fd}, spends a Force Point)`, `1${fd}`, wt, { spend: "force" }); }
    if (cls === "Force Wielder" && /assassin/i.test(sub) && lv >= 3 && melee) { const n = Math.max(1, Math.ceil(Math.floor(lv / 2) / 2)); add("sneak", `Sneak Attack (${n}d6, Juyo Form)`, `${n}d6`, wt); }
  }
  // Fighting styles: Thrown Weapon Fighting's +2 when the weapon is thrown; Superior Technique's superiority die (a d6)
  const styles = styleIds(c);
  if (styles.has("thrown") && (!w || (w.props || []).includes("thrown"))) add("thrownfs", "Thrown (+2 damage, Thrown Weapon Fighting)", "1d1+1", wt);
  if (styles.has("technique")) add("sup", "Superiority die (1d6, Superior Technique), spends a die", "1d6", wt, { spend: "sup" });
  // How many of what they spend are left
  const res = classResources(c);
  for (const r of out) if (r.spend) { const x = res.find((q) => q.key === r.spend); r.left = x ? x.max - x.used : 0; }
  return out;
}

/* The Blade Flourishes (College of Swords): the die adds to the hit's damage, and then... */
export const FLOURISHES = [
  ["def", "Defensive Flourish", "add the die's roll to your AC until the start of your next turn"],
  ["slash", "Slashing Flourish", "another creature of your choice within 5 ft of you takes damage equal to the die's roll"],
  ["mob", "Mobile Flourish", "push the target 5 ft plus the die's roll, and you can use your reaction to move up to your speed to a space within 5 ft of it"],
];
/* What a flourish did, in words, from the die's roll (the roll before a critical hit doubles it). */
export function flourishNote(effect, roll) {
  if (effect === "def") return `Defensive Flourish: +${roll} to your AC until the start of your next turn.`;
  if (effect === "slash") return `Slashing Flourish: another creature of your choice within 5 ft of you takes ${roll} damage (tell the DM who).`;
  if (effect === "mob") return `Mobile Flourish: push the target up to ${5 + roll} ft, and you can use your reaction to move up to your speed to a space within 5 ft of it.`;
  return "";
}
/* Keep one add-on of each group (the first one chosen): only one Blade Flourish per attack. */
export function oneOfEach(list) {
  const seen = new Set();
  return list.filter((r) => !r.group || (seen.has(r.group) ? false : (seen.add(r.group), true)));
}
/* What a group is called in the menus. */
export const GROUP_LABEL = { flourish: "Blade Flourish (once a turn)", rite: "Crimson Rite (the one lit on this weapon)" };
