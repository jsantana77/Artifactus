import { cleanHb, hbActive } from "./homebrew.js";
import { classEffects } from "./classfeatures.js";
/* Feats: the 2024 Player's Handbook (origin, general, fighting style, epic boons), the 2014 Player's Handbook, Tasha's, Xanathar's
   racial feats and Fizban's dragon gifts. Short summaries in plain words, not the books' text. Nothing here touches a page, and it
   imports nothing, so the server uses it too.

   A character stores which feats it has and the choices made: char.feats = [{ id, fid, picks: { asi: [...], skills: [...], ... } }].
   What they change is worked out from those wherever it's needed. The effects after the second "|" are:
     asi:str,dex  +1 to one of these (asi:any = any; one listed = that one)    asi2  +1 to two, or +2 to one (Ability Score Improvement)
     epic  +1 to any, up to 30          save  proficiency in saves of the ability chosen for asi
     init:N  +N initiative              initprof  proficiency bonus to initiative        speed:N  +N ft speed
     passive:N  +N passive Perception    hp:N  +N hit points a level                      hpfix:N  +N hit points once
     skills:N[:list]  N skill proficiencies     skillup:N:list  proficiency, or expertise if already proficient
     expert:N  expertise in N skills    allskills  proficiency in every skill            style  choose a fighting style
     archery  +2 to ranged weapon attack rolls                                            repeat  can be taken more than once */

const ABK = ["str", "dex", "con", "int", "wis", "cha"];
const ABN = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
const SKN = { acrobatics: "Acrobatics", animal: "Animal Handling", arcana: "Arcana", athletics: "Athletics", deception: "Deception", history: "History", insight: "Insight",
  intimidation: "Intimidation", investigation: "Investigation", medicine: "Medicine", nature: "Nature", perception: "Perception", performance: "Performance",
  persuasion: "Persuasion", religion: "Religion", sleight: "Sleight of Hand", stealth: "Stealth", survival: "Survival" };
const SK = Object.keys(SKN);
export const STYLES = [["archery", "Archery"], ["blind", "Blind Fighting"], ["defense", "Defense"], ["dueling", "Dueling"], ["gwf", "Great Weapon Fighting"], ["interception", "Interception"],
  ["protection", "Protection"], ["technique", "Superior Technique"], ["thrown", "Thrown Weapon Fighting"], ["twf", "Two-Weapon Fighting"], ["unarmed", "Unarmed Fighting"]];

const RAW = `
# o24 | Origin feats (2024 rules)
Alert | Add your proficiency bonus to initiative, and swap initiative with a willing ally. | initprof
Crafter | Proficiency with three artisan's tools, a discount on nonmagical items, and faster crafting. |
Healer | Use a healer's kit so a creature can spend a hit die and regain extra hit points; reroll 1s on healing dice. |
Lucky | Luck points equal to your proficiency bonus each long rest: spend one for advantage, or to give an attack against you disadvantage. |
Magic Initiate | Two cantrips and a 1st-level spell from the cleric, druid or wizard list; cast that spell once per long rest without a slot. | repeat
Musician | Proficiency with three instruments; after a rest, give Heroic Inspiration to allies who hear you play. |
Savage Attacker | Once per turn, roll a weapon's damage dice twice and use either result. |
Skilled | Proficiency in any three skills or tools. | skills:3 repeat
Tavern Brawler | Unarmed strikes deal 1d4 + Strength, reroll 1s on their damage, push a creature once per turn, and use improvised weapons well. |
Tough | Your hit point maximum rises by twice your level, and by 2 more every level. | hp:2

# g24 | General feats, level 4 and up (2024 rules)
Ability Score Improvement | +2 to one ability score, or +1 to two (to a maximum of 20). | asi2 repeat
Actor | +1 Charisma; advantage on Deception and Performance when passing as someone else, and mimic voices. | asi:cha
Athlete | +1 Strength or Dexterity; a climbing speed, stand up quickly, and running jumps after only 5 ft. | asi:str,dex
Charger | +1 Strength or Dexterity; Dash gives +10 ft, and a hit after moving 10 ft straight adds 1d8 damage or a push. | asi:str,dex
Chef | +1 Constitution or Wisdom; cook's utensils, meals that heal on short rests, and treats that give temporary hit points. | asi:con,wis
Crossbow Expert | +1 Dexterity; ignore loading, no disadvantage firing in melee, and add your modifier to a second crossbow's damage. | asi:dex
Crusher | +1 Strength or Constitution; push a creature 5 ft with a bludgeoning hit, and your critical hits give allies advantage. | asi:str,con
Defensive Duelist | +1 Dexterity; use your reaction to add your proficiency bonus to AC while holding a finesse weapon. | asi:dex
Dual Wielder | +1 Strength or Dexterity; fight with two weapons even when they aren't light, and draw two weapons at once. | asi:str,dex
Durable | +1 Constitution; advantage on death saves, and spend a hit die as a bonus action. | asi:con
Elemental Adept | +1 Intelligence, Wisdom or Charisma; your spells ignore resistance to one damage type and treat 1s as 2s. | asi:int,wis,cha repeat
Fey Touched | +1 Intelligence, Wisdom or Charisma; Misty Step and a 1st-level divination or enchantment spell, each once per long rest without a slot. | asi:int,wis,cha
Grappler | +1 Strength or Dexterity; damage and grapple with one unarmed strike, advantage against creatures you grapple, and move them easily. | asi:str,dex
Great Weapon Master | +1 Strength; add your proficiency bonus to damage when you hit with a heavy weapon, and attack again after a critical hit or a kill. | asi:str
Heavily Armored | +1 Strength or Constitution; training with heavy armor. | asi:str,con
Heavy Armor Master | +1 Strength or Constitution; in heavy armor, reduce bludgeoning, piercing and slashing damage by your proficiency bonus. | asi:str,con
Inspiring Leader | +1 Wisdom or Charisma; after a rest, give up to six allies temporary hit points. | asi:wis,cha
Keen Mind | +1 Intelligence; proficiency, or expertise, in Arcana, History, Investigation, Nature or Religion, and Study as a bonus action. | asi:int skillup:1:arcana,history,investigation,nature,religion
Lightly Armored | +1 Strength or Dexterity; training with light armor and shields. | asi:str,dex
Mage Slayer | +1 Strength or Dexterity; your hits make concentration harder, and once per rest turn a failed mental save into a success. | asi:str,dex
Martial Weapon Training | +1 Strength or Dexterity; proficiency with martial weapons. | asi:str,dex
Medium Armor Master | +1 Strength or Dexterity; add up to +3 Dexterity to AC in medium armor. | asi:str,dex
Moderately Armored | +1 Strength or Dexterity; training with medium armor. | asi:str,dex
Mounted Combatant | +1 Strength, Dexterity or Wisdom; advantage against unmounted creatures near your mount, and protect your mount. | asi:str,dex,wis
Observant | +1 Intelligence or Wisdom; proficiency, or expertise, in Insight, Investigation or Perception, and Search as a bonus action. | asi:int,wis skillup:1:insight,investigation,perception
Piercer | +1 Strength or Dexterity; reroll a piercing damage die once per turn, and an extra die on a critical hit. | asi:str,dex
Poisoner | +1 Dexterity or Intelligence; your poison ignores resistance, and brew potent poison with a poisoner's kit. | asi:dex,int
Polearm Master | +1 Strength or Dexterity; a bonus-action strike with the butt of a polearm, and attack creatures entering your reach. | asi:str,dex
Resilient | +1 to an ability score, and proficiency in saving throws with it. | asi:any save
Ritual Caster | +1 Intelligence, Wisdom or Charisma; learn ritual spells and cast them quickly. | asi:int,wis,cha
Sentinel | +1 Strength or Dexterity; opportunity attacks against creatures that disengage or attack others, and a hit stops their movement. | asi:str,dex
Shadow Touched | +1 Intelligence, Wisdom or Charisma; Invisibility and a 1st-level illusion or necromancy spell, each once per long rest without a slot. | asi:int,wis,cha
Sharpshooter | +1 Dexterity; ignore half and three-quarters cover, and no disadvantage at long range or in melee with ranged weapons. | asi:dex
Shield Master | +1 Strength; bash with your shield to push or knock prone, and shield yourself from area damage. | asi:str
Skill Expert | +1 to an ability score, proficiency in one skill, and expertise in one skill. | asi:any skills:1 expert:1
Skulker | +1 Dexterity; blindsight 10 ft, hide more easily, and missing doesn't give away your position. | asi:dex
Slasher | +1 Strength or Dexterity; slow a creature you hit with slashing damage, and your critical hits hamper its attacks. | asi:str,dex
Speedy | +1 Dexterity or Constitution; your speed rises by 10 ft, Dash ignores difficult terrain, and opportunity attacks against you have disadvantage. | asi:dex,con speed:10
Spell Sniper | +1 Intelligence, Wisdom or Charisma; spell attacks ignore cover, work in melee, and reach 60 ft farther. | asi:int,wis,cha
Telekinetic | +1 Intelligence, Wisdom or Charisma; an invisible Mage Hand with longer range, and a bonus-action telekinetic shove. | asi:int,wis,cha
Telepathic | +1 Intelligence, Wisdom or Charisma; speak telepathically, and cast Detect Thoughts once per long rest without a slot. | asi:int,wis,cha
War Caster | +1 Intelligence, Wisdom or Charisma; advantage on concentration saves, cast with hands full, and cast a spell as an opportunity attack. | asi:int,wis,cha
Weapon Master | +1 Strength or Dexterity; use the mastery property of one kind of weapon, changing it after a long rest. | asi:str,dex

# f24 | Fighting style feats (2024 rules; need the Fighting Style feature)
Archery | +2 to attack rolls with ranged weapons. | archery
Blind Fighting | Blindsight 10 ft. |
Defense | +1 AC while you wear armor. |
Dueling | +2 damage with a melee weapon held in one hand and no other weapon. |
Great Weapon Fighting | Damage dice of two-handed and versatile melee weapons that roll 1 or 2 count as 3. |
Interception | Use your reaction to reduce damage to a nearby ally by 1d10 + your proficiency bonus. |
Protection | Use your reaction and shield to give an attack against a nearby ally disadvantage. |
Thrown Weapon Fighting | +2 damage with thrown weapons, and draw them as part of the attack. |
Two-Weapon Fighting | Add your ability modifier to the damage of the extra attack with a light weapon. |
Unarmed Fighting | Unarmed strikes deal 1d6 + Strength (1d8 with both hands free), and creatures you grapple take damage. |

# e24 | Epic boons, level 19 (2024 rules)
Boon of Combat Prowess | +1 to an ability score (up to 30); once per turn, turn a miss into a hit. | epic
Boon of Dimensional Travel | +1 to an ability score (up to 30); teleport 30 ft after you attack or cast a spell. | epic
Boon of Energy Resistance | +1 to an ability score (up to 30); resistance to two damage types, and send that damage at someone else. | epic
Boon of Fate | +1 to an ability score (up to 30); add or subtract 2d4 from a roll near you, once per rest. | epic
Boon of Fortitude | +1 to an ability score (up to 30); your hit point maximum rises by 40, and healing restores extra hit points. | epic hpfix:40
Boon of Irresistible Offense | +1 to an ability score (up to 30); your weapon damage ignores resistance, and natural 20s deal extra damage. | epic
Boon of Recovery | +1 to an ability score (up to 30); once per long rest drop to half your hit points instead of 0, and a pool of healing dice. | epic
Boon of Skill | +1 to an ability score (up to 30); proficiency in every skill, and expertise in one. | epic allskills expert:1
Boon of Speed | +1 to an ability score (up to 30); your speed rises by 30 ft, and Disengage as a bonus action. | epic speed:30
Boon of Spell Recall | +1 to an ability score (up to 30); cast a spell of 1st to 4th level without a slot once per long rest. | epic
Boon of the Night Spirit | +1 to an ability score (up to 30); turn invisible in dim light or darkness, and resist most damage there. | epic
Boon of Truesight | +1 to an ability score (up to 30); truesight 60 ft. | epic

# p14 | Player's Handbook (2014 rules)
Ability Score Improvement | +2 to one ability score, or +1 to two (to a maximum of 20); taken instead of a feat. | asi2 repeat
Actor | +1 Charisma; advantage on Deception and Performance when passing as someone else, and mimic voices. | asi:cha
Alert | +5 to initiative; you can't be surprised while conscious, and hidden attackers don't gain advantage on you. | init:5
Athlete | +1 Strength or Dexterity; stand up and climb easily, and running jumps after only 5 ft. | asi:str,dex
Charger | After a Dash, make a bonus-action attack with +5 damage, or shove a creature 10 ft. |
Crossbow Expert | Ignore loading, no disadvantage firing in melee, and a bonus-action hand crossbow attack. |
Defensive Duelist | Use your reaction to add your proficiency bonus to AC against a melee attack while holding a finesse weapon. |
Dual Wielder | +1 AC while holding a melee weapon in each hand, fight with two non-light weapons, and draw two at once. |
Dungeon Delver | Advantage on finding secret doors and on saves against traps, and resistance to trap damage. |
Durable | +1 Constitution; when you spend hit dice, regain at least twice your Constitution modifier. | asi:con
Elemental Adept | Your spells ignore resistance to one damage type and treat 1s as 2s on it. | repeat
Grappler | Advantage on attacks against creatures you grapple, and pin them to restrain them. |
Great Weapon Master | Attack again after a critical hit or a kill, and take −5 to hit for +10 damage with heavy weapons. |
Healer | A healer's kit stabilizes a creature and heals 1d6 + 4 + its number of hit dice, once per rest each. |
Heavily Armored | +1 Strength; proficiency with heavy armor. | asi:str
Heavy Armor Master | +1 Strength; in heavy armor, reduce nonmagical bludgeoning, piercing and slashing damage by 3. | asi:str
Inspiring Leader | A 10-minute speech gives up to six creatures temporary hit points equal to your level + Charisma modifier. |
Keen Mind | +1 Intelligence; always know north and the time, and recall anything from the past month. | asi:int
Lightly Armored | +1 Strength or Dexterity; proficiency with light armor. | asi:str,dex
Linguist | +1 Intelligence; three languages, and write ciphers. | asi:int
Lucky | Three luck points per long rest to roll an extra d20 for your own rolls or attacks against you. |
Mage Slayer | Use your reaction to attack a caster near you, make concentration harder, and gain advantage on saves against nearby casters. |
Magic Initiate | Two cantrips and a 1st-level spell from one class list; cast that spell once per long rest. |
Martial Adept | Two Battle Master maneuvers and one superiority die (d6). |
Medium Armor Master | No Stealth disadvantage in medium armor, and add up to +3 Dexterity to AC. |
Mobile | Your speed rises by 10 ft, Dash ignores difficult terrain, and creatures you attack can't make opportunity attacks against you. | speed:10
Moderately Armored | +1 Strength or Dexterity; proficiency with medium armor and shields. | asi:str,dex
Mounted Combatant | Advantage against unmounted smaller creatures, and protect your mount. |
Observant | +1 Intelligence or Wisdom; read lips, and +5 to passive Perception and Investigation. | asi:int,wis passive:5
Polearm Master | A bonus-action strike with the butt of a polearm, and attack creatures entering your reach. |
Resilient | +1 to an ability score, and proficiency in saving throws with it. | asi:any save
Ritual Caster | A ritual book with two 1st-level rituals from one class; add more as you find them. |
Savage Attacker | Once per turn, reroll a melee weapon's damage dice and use either result. |
Sentinel | Opportunity attacks stop movement and ignore Disengage, and strike creatures that attack others near you. |
Sharpshooter | No disadvantage at long range, ignore half and three-quarters cover, and take −5 to hit for +10 damage with ranged weapons. |
Shield Master | Shove with your shield as a bonus action, and add its AC to some Dexterity saves. |
Skilled | Proficiency in any three skills or tools. | skills:3
Skulker | Hide when lightly obscured, stay hidden after a miss, and see normally in dim light. |
Spell Sniper | Attack spells reach twice as far and ignore cover, and learn an attack cantrip. |
Tavern Brawler | +1 Strength or Constitution; proficiency with improvised weapons, unarmed strikes deal 1d4, and grapple after a hit. | asi:str,con
Tough | Your hit point maximum rises by twice your level, and by 2 more every level. | hp:2
War Caster | Advantage on concentration saves, cast with hands full, and cast a spell as an opportunity attack. |
Weapon Master | +1 Strength or Dexterity; proficiency with four weapons. | asi:str,dex

# t20 | Tasha's Cauldron of Everything
Artificer Initiate | An artificer cantrip and a 1st-level spell (once per long rest without a slot), and one artisan's tool. |
Chef | +1 Constitution or Wisdom; cook's utensils, meals that heal on short rests, and treats that give temporary hit points. | asi:con,wis
Crusher | +1 Strength or Constitution; push a creature with a bludgeoning hit, and your critical hits give allies advantage. | asi:str,con
Eldritch Adept | Learn one Eldritch Invocation. |
Fey Touched | +1 Intelligence, Wisdom or Charisma; Misty Step and a 1st-level divination or enchantment spell, each once per long rest without a slot. | asi:int,wis,cha
Fighting Initiate | Learn one fighting style. | style
Gunner | +1 Dexterity; proficiency with firearms, ignore loading, and no disadvantage firing in melee. | asi:dex
Metamagic Adept | Two Metamagic options and 2 sorcery points to use them. |
Piercer | +1 Strength or Dexterity; reroll a piercing damage die once per turn, and an extra die on a critical hit. | asi:str,dex
Poisoner | Your poison ignores resistance, apply poison as a bonus action, and brew potent poison. |
Shadow Touched | +1 Intelligence, Wisdom or Charisma; Invisibility and a 1st-level illusion or necromancy spell, each once per long rest without a slot. | asi:int,wis,cha
Skill Expert | +1 to an ability score, proficiency in one skill, and expertise in one skill. | asi:any skills:1 expert:1
Slasher | +1 Strength or Dexterity; slow a creature you hit with slashing damage, and your critical hits hamper its attacks. | asi:str,dex
Telekinetic | +1 Intelligence, Wisdom or Charisma; an invisible Mage Hand, and a bonus-action telekinetic shove. | asi:int,wis,cha
Telepathic | +1 Intelligence, Wisdom or Charisma; speak telepathically, and cast Detect Thoughts once per long rest without a slot. | asi:int,wis,cha

# x17 | Xanathar's Guide (racial feats)
Bountiful Luck | Halfling only. Use your reaction to let an ally near you reroll a natural 1. |
Dragon Fear | Dragonborn only. +1 Strength, Constitution or Charisma; use your breath weapon to frighten instead. | asi:str,con,cha
Dragon Hide | Dragonborn only. +1 Strength, Constitution or Charisma; AC 13 + Dexterity without armor, and claws (1d4). | asi:str,con,cha
Drow High Magic | Drow only. Detect Magic at will, and Levitate and Dispel Magic once each per long rest. |
Dwarven Fortitude | Dwarf only. +1 Constitution; when you Dodge, spend a hit die to heal. | asi:con
Elven Accuracy | Elf or half-elf only. +1 Dexterity, Intelligence, Wisdom or Charisma; with advantage on those attacks, roll a third die. | asi:dex,int,wis,cha
Fade Away | Gnome only. +1 Dexterity or Intelligence; turn invisible with your reaction after taking damage. | asi:dex,int
Fey Teleportation | High elf only. +1 Intelligence or Charisma; learn Sylvan, and cast Misty Step once per short rest without a slot. | asi:int,cha
Flames of Phlegethos | Tiefling only. +1 Intelligence or Charisma; reroll 1s on fire damage, and wreathe yourself in flame. | asi:int,cha
Infernal Constitution | Tiefling only. +1 Constitution; resistance to cold and poison, and advantage against being poisoned. | asi:con
Orcish Fury | Half-orc only. +1 Strength or Constitution; an extra weapon damage die once per rest, and attack when Relentless Endurance saves you. | asi:str,con
Prodigy | Half-elf, half-orc or human only. One skill, one tool and one language, and expertise in one skill. | skills:1 expert:1
Second Chance | Halfling only. +1 Dexterity, Constitution or Charisma; make an attacker reroll a hit, once per rest. | asi:dex,con,cha
Squat Nimbleness | Dwarf or Small race only. +1 Strength or Dexterity; +5 ft speed, Acrobatics or Athletics, and advantage escaping grapples. | asi:str,dex speed:5 skills:1:acrobatics,athletics
Wood Elf Magic | Wood elf only. A druid cantrip, and Longstrider and Pass without Trace once each per long rest. |

# z21 | Fizban's Treasury of Dragons
Gift of the Chromatic Dragon | Imbue a weapon with elemental damage for a minute, and use your reaction to resist elemental damage. |
Gift of the Gem Dragon | +1 Intelligence, Wisdom or Charisma; when damaged, push the attacker back with telekinetic force. | asi:int,wis,cha
Gift of the Metallic Dragon | Cast Cure Wounds once per long rest without a slot, and spectral wings to protect you or an ally. |
`;

export const FEAT_GROUPS = [];
export const FEATS = [];
(() => {
  let g = null;
  for (const raw of RAW.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("# ")) { const [id, label] = line.slice(2).split(" | "); g = { id: id.trim(), label: label.trim() }; FEAT_GROUPS.push(g); continue; }
    const [name, text, fxs = ""] = line.replace(/\s*\|$/, "").split(" | ").map((s) => s.trim());   // (a line ending "|" has no effects)
    const f = { id: `${g.id}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`, group: g.id, groupLabel: g.label, name, text,
      fixed: {}, choices: [], init: 0, initProf: false, speed: 0, passive: 0, hp: 0, hpfix: 0, save: false, allSkills: false, archery: false, epic: false, repeat: false };
    for (const tok of fxs.split(/\s+/).filter(Boolean)) {
      const [k, a, b] = tok.split(":");
      if (k === "asi") { const from = a === "any" ? ABK : a.split(","); if (from.length === 1) f.fixed[from[0]] = 1; else f.choices.push({ key: "asi", kind: "abil", label: "+1 to", count: 1, each: 1, from }); if (from.length === 1) f.fixedAbil = from[0]; }
      else if (k === "asi2") f.choices.push({ key: "asi", kind: "abil", label: "+1 to (choose the same one twice for +2)", count: 2, each: 1, from: ABK, dup: true });
      else if (k === "epic") { f.epic = true; f.choices.push({ key: "asi", kind: "abil", label: "+1 to (up to 30)", count: 1, each: 1, from: ABK }); }
      else if (k === "init") f.init = Number(a);
      else if (k === "initprof") f.initProf = true;
      else if (k === "speed") f.speed = Number(a);
      else if (k === "passive") f.passive = Number(a);
      else if (k === "hp") f.hp = Number(a);
      else if (k === "hpfix") f.hpfix = Number(a);
      else if (k === "save") f.save = true;
      else if (k === "allskills") f.allSkills = true;
      else if (k === "archery") f.archery = true;
      else if (k === "repeat") f.repeat = true;
      else if (k === "skills") f.choices.push({ key: "skills", kind: "skill", label: "Proficiency in", count: Number(a), from: b ? b.split(",") : null });
      else if (k === "skillup") f.choices.push({ key: "skillup", kind: "skill", label: "Proficiency (or expertise) in", count: Number(a), from: b ? b.split(",") : null });
      else if (k === "expert") f.choices.push({ key: "expert", kind: "skill", label: "Expertise in", count: Number(a), from: null });
      else if (k === "style") f.choices.push({ key: "style", kind: "opt", label: "Fighting style", options: STYLES.map(([id, label]) => ({ id, label })) });
    }
    FEATS.push(f);
  }
})();
const BY_ID = Object.fromEntries(FEATS.map((f) => [f.id, f]));
export const featById = (id) => BY_ID[id] || null;

/* ---------- cleaning (the server keeps only this) ---------- */
const idOk = (v) => String(v ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 16);
const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);
function cleanPicks(f, p) {
  const out = {};
  for (const ch of f.choices) {
    const v = p?.[ch.key];
    if (ch.kind === "opt") { if (ch.options.some((o) => o.id === v)) out[ch.key] = v; continue; }
    const ok = ch.kind === "abil" ? (x) => ch.from.includes(x) : (x) => SK.includes(x) && (!ch.from || ch.from.includes(x));
    out[ch.key] = asList(v).slice(0, ch.count).map((x) => (ok(x) ? x : ""));
  }
  return out;
}
export function cleanFeats(list) {
  return (Array.isArray(list) ? list : []).slice(0, 24).map((i) => {
    if (i?.fid === "custom") {   // a homebrew feat
      const k = asList(i.picks?.asi)[0], h = cleanHb(i.hb);
      return { id: idOk(i.id) || Math.random().toString(36).slice(2, 10), fid: "custom", name: String(i.name || "").trim().slice(0, 60) || "Homebrew feat", text: String(i.text || "").slice(0, 400), picks: { asi: ABN[k] ? [k] : [] }, ...(h ? { hb: h } : {}) };
    }
    const f = BY_ID[i?.fid];
    return f ? { id: idOk(i.id) || Math.random().toString(36).slice(2, 10), fid: f.id, picks: cleanPicks(f, i.picks) } : null;
  }).filter(Boolean);
}

/* ---------- what a character's feats add up to ---------- */
const empty = () => ({ asi: {}, asiEpic: {}, skills: {}, skillUp: {}, expert: {}, saves: {}, allSkills: false, init: 0, initProf: false, speed: 0, speedFrom: [], passive: 0, hpPerLevel: 0, archery: false, sharpshooter: false, gwm14: false, gwm24: false });
function applyOne(out, f, picks) {
  const add = (bag, k, n) => { bag[k] = (bag[k] || 0) + n; };
  for (const [k, n] of Object.entries(f.fixed)) add(f.epic ? out.asiEpic : out.asi, k, n);
  let saveAbil = f.fixedAbil || "";
  for (const ch of f.choices) {
    const v = picks?.[ch.key];
    if (ch.kind === "abil") {
      const got = asList(v).slice(0, ch.count).filter((x) => ch.from.includes(x));
      const use = ch.dup ? got : [...new Set(got)];
      for (const k of use) add(f.epic ? out.asiEpic : out.asi, k, ch.each);
      if (!saveAbil && use[0]) saveAbil = use[0];
    } else if (ch.kind === "skill") {
      for (const s of new Set(asList(v).slice(0, ch.count))) {
        if (!SK.includes(s) || (ch.from && !ch.from.includes(s))) continue;
        if (ch.key === "skills") out.skills[s] = 1; else if (ch.key === "skillup") out.skillUp[s] = 1; else out.expert[s] = 2;
      }
    } else if (ch.kind === "opt" && ch.key === "style" && v === "archery") out.archery = true;
    else if (ch.kind === "opt" && ch.key === "style" && v === "defense") out.defense = true;   // (+1 AC in armor)
  }
  if (f.save && saveAbil) out.saves[saveAbil] = true;
  out.init += f.init; if (f.initProf) out.initProf = true;
  if (f.speed) { out.speed += f.speed; out.speedFrom.push(f.name); }
  out.passive += f.passive; out.hpPerLevel += f.hp;
  if (f.archery) out.archery = true;
  if (/-defense$/.test(f.id || "")) out.defense = true;
  if (f.allSkills) out.allSkills = true;
  if (f.id === "p14-sharpshooter") out.sharpshooter = true;          // −5 to hit, +10 damage with ranged weapons (a switch on the weapon)
  if (f.id === "p14-great-weapon-master") out.gwm14 = true;          // the same with heavy melee weapons
  if (f.id === "g24-great-weapon-master") out.gwm24 = true;          // + proficiency bonus damage with heavy weapons
}
export function featTotals(c) {
  const out = empty();
  for (const i of Array.isArray(c?.feats) ? c.feats : []) {
    if (i?.fid === "custom") { const k = asList(i.picks?.asi)[0]; if (ABN[k] && hbActive(i)) out.asi[k] = (out.asi[k] || 0) + 1; continue; }   // a homebrew feat, once approved
    const f = BY_ID[i?.fid]; if (f) applyOne(out, f, i.picks);
  }
  return out;
}
/* Saving throw proficiencies, including Resilient's. */
export const effSaves = (c) => {
  const cx = classEffects(c), out = { ...(c?.saves || {}), ...featTotals(c).saves, ...cx.saves };
  if (cx.allSaves) for (const k of ABK) out[k] = true;   // Diamond Soul
  return out;
};

/* What one feat is doing, in words, for the sheet. */
export function featApplied(c, inst) {
  if (inst?.fid === "custom") { const k = asList(inst.picks?.asi)[0]; return ABN[k] && hbActive(inst) ? [`+1 ${ABN[k]}`] : []; }
  const f = BY_ID[inst?.fid];
  if (!f) return [];
  const o = empty();
  applyOne(o, f, inst.picks);
  const out = [];
  for (const [k, n] of Object.entries({ ...o.asi })) out.push(`+${n} ${ABN[k]}`);
  for (const [k, n] of Object.entries(o.asiEpic)) out.push(`+${n} ${ABN[k]} (up to 30)`);
  for (const k of Object.keys(o.saves)) out.push(`${ABN[k]} saving throws`);
  const sk = Object.keys(o.skills).map((k) => SKN[k]); if (sk.length) out.push(`proficiency in ${sk.join(", ")}`);
  const up = Object.keys(o.skillUp).map((k) => SKN[k]); if (up.length) out.push(`${up.join(", ")} (expertise if already proficient)`);
  const ex = Object.keys(o.expert).map((k) => SKN[k]); if (ex.length) out.push(`expertise in ${ex.join(", ")}`);
  if (o.allSkills) out.push("proficiency in every skill");
  if (o.init) out.push(`+${o.init} initiative`);
  if (o.initProf) out.push("proficiency bonus added to initiative");
  if (o.speed) out.push(`+${o.speed} ft speed`);
  if (o.passive) out.push(`+${o.passive} passive Perception`);
  if (o.hpPerLevel) out.push(`+${o.hpPerLevel} hit points a level when leveling up`);
  if (o.archery) out.push("+2 to ranged weapon attack rolls");
  if (o.sharpshooter) out.push("−5 to hit and +10 damage on ranged weapons (a switch on each weapon, on to start with)");
  if (o.gwm14) out.push("−5 to hit and +10 damage on heavy melee weapons (a switch on each weapon, on to start with)");
  if (o.gwm24) out.push("proficiency bonus added to damage with heavy weapons");
  return out;
}

/* ---------- changing them (these change the character they're given) ---------- */
export function addFeat(c, fid) {
  if (fid === "custom") { c.feats = Array.isArray(c.feats) ? c.feats : []; if (c.feats.length < 24) c.feats.push({ id: Math.random().toString(36).slice(2, 10), fid: "custom", name: "Homebrew feat", text: "", picks: {} }); return; }
  const f = BY_ID[fid];
  if (!f) return;
  c.feats = Array.isArray(c.feats) ? c.feats : [];
  if (!f.repeat && c.feats.some((i) => i.fid === fid)) return;
  if (c.feats.length >= 24) return;
  c.feats.push({ id: Math.random().toString(36).slice(2, 10), fid, picks: {} });
}
export function removeFeat(c, id) {
  const i = (c.feats || []).findIndex((x) => x.id === id);
  if (i >= 0) c.feats.splice(i, 1);
}
export function setFeatPick(c, id, key, i, value) {
  const own = (c.feats || []).find((x) => x.id === id);
  if (own?.fid === "custom") { if (key === "asi") own.picks = { asi: ABN[value] ? [value] : [] }; return; }   // a homebrew feat's +1
  const inst = own, f = inst && BY_ID[inst.fid], ch = f?.choices.find((x) => x.key === key);
  if (!ch) return;
  inst.picks ||= {};
  if (ch.kind === "opt") { inst.picks[key] = value; return; }
  const cur = asList(inst.picks[key]).slice(0, ch.count);
  while (cur.length < ch.count) cur.push("");
  cur[i] = value;
  inst.picks[key] = cur;
}
