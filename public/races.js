import { hbActive } from "./homebrew.js";
import { classEffects } from "./classfeatures.js";
import { featTotals } from "./feats.js";
import { lycFloors } from "./lycan.js";
/* Races (2014 rules and later books) and species (2024 rules): what each one gives a character, and the functions that work out
   the effect. Nothing here touches a page, so the server uses it too.

   A character stores only WHICH race (char.race.id) and any choices made (char.race.picks); the bonuses are worked out from those
   wherever they are needed, so every screen and the server agree. The scores a player types stay their base scores.
   The traits are short summaries in plain words, not the books' text. */

export const ABK = ["str", "dex", "con", "int", "wis", "cha"];
export const ABIL_NAMES = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
export const SKILL_NAMES = {
  acrobatics: "Acrobatics", animal: "Animal Handling", arcana: "Arcana", athletics: "Athletics", deception: "Deception", history: "History", insight: "Insight",
  intimidation: "Intimidation", investigation: "Investigation", medicine: "Medicine", nature: "Nature", perception: "Perception", performance: "Performance",
  persuasion: "Persuasion", religion: "Religion", sleight: "Sleight of Hand", stealth: "Stealth", survival: "Survival",
};
const SK = Object.keys(SKILL_NAMES);

export const RACE_GROUPS = [
  { id: "2024", label: "Species (2024 rules)" },
  { id: "2014", label: "Races (2014 rules: Player's Handbook, Volo's and others)" },
  { id: "more", label: "More races and species (Monsters of the Multiverse and other books: either rules)" },
  { id: "home", label: "Homebrew races (made for DM Table: either rules)" },
];

/* ---------- the data ---------- */
export const RACES = [];
const add = (id, group, name, src, o) => RACES.push({ id, group, name, src, asi: {}, size: "Medium", speed: 30, dv: 0, langs: "", skills: [], res: [], traits: [], hp: 0, choices: [], note: "", ...o });
const T = (name, text) => [name, text];
const NOTE24 = "In the 2024 rules ability score bonuses come from your background, not your species: put them in your base scores.";
const abil2 = (count, each, not = []) => ({ key: "asi", kind: "abil", label: `+${each} ability bonus`, count, each, not });
const skillPick = (key, label, count, from = null) => ({ key, kind: "skill", label, count, from });

/* dragon ancestries: [id, colour, damage type, 2014 breath shape, 2014 save] */
const DRAGONS = [["black", "Black", "acid", "5×30 ft line", "Dex"], ["blue", "Blue", "lightning", "5×30 ft line", "Dex"], ["brass", "Brass", "fire", "5×30 ft line", "Dex"],
  ["bronze", "Bronze", "lightning", "5×30 ft line", "Dex"], ["copper", "Copper", "acid", "5×30 ft line", "Dex"], ["gold", "Gold", "fire", "15 ft cone", "Dex"],
  ["green", "Green", "poison", "15 ft cone", "Con"], ["red", "Red", "fire", "15 ft cone", "Dex"], ["silver", "Silver", "cold", "15 ft cone", "Con"], ["white", "White", "cold", "15 ft cone", "Con"]];

/* ===== 2024 species ===== */
const S = "PHB 2024";
add("s24-aasimar", "2024", "Aasimar", S, { note: NOTE24, dv: 60, res: ["necrotic", "radiant"], traits: [
  T("Celestial Resistance", "Resistance to necrotic and radiant damage."), T("Healing Hands", "Touch to heal a number of d4s equal to your proficiency bonus, once per long rest."),
  T("Light Bearer", "You know the Light cantrip."), T("Celestial Revelation (level 3)", "Once per long rest, for a minute: Heavenly Wings (fly), Inner Radiance (light and radiant burst) or Necrotic Shroud (frighten), plus extra damage equal to your proficiency bonus.")] });
add("s24-dragonborn", "2024", "Dragonborn", S, { note: NOTE24, dv: 60, traits: [
  T("Breath Weapon", "Instead of an attack: a 15 ft cone, Dexterity save against 8 + Con + proficiency, 1d10 of your ancestry's damage (more at levels 5, 11 and 17). Uses equal to your proficiency bonus per long rest."),
  T("Draconic Flight (level 5)", "Once per long rest, bonus action: spectral wings give you a flying speed equal to your speed for 10 minutes.")],
  choices: [{ key: "ancestry", kind: "opt", label: "Draconic ancestry", options: DRAGONS.map(([id, nm, dmg]) => ({ id, label: `${nm} (${dmg})`, res: dmg })) }] });
add("s24-dwarf", "2024", "Dwarf", S, { note: NOTE24, dv: 120, res: ["poison"], traits: [
  T("Dwarven Resilience", "Resistance to poison damage and advantage on saves against being poisoned."), T("Dwarven Toughness", "+1 hit point per level."),
  T("Stonecunning", "Bonus action: tremorsense 60 ft for 10 minutes while on or touching stone, proficiency bonus times per long rest.")], hp: 1 });
const elf24 = (id, nm, extra, dv = 60, speed = 30) => add(id, "2024", `Elf (${nm})`, S, { note: NOTE24, dv, speed, traits: [
  T("Fey Ancestry", "Advantage on saves against being charmed."), T("Keen Senses", "Proficiency in Insight, Perception or Survival (your pick below)."),
  T("Trance", "You finish a long rest in 4 hours and don't sleep."), ...extra], choices: [skillPick("skills", "Keen Senses skill", 1, ["insight", "perception", "survival"])] });
elf24("s24-elf-drow", "Drow", [T("Elven Lineage: Drow", "Darkvision 120 ft. Dancing Lights cantrip; Faerie Fire at level 3; Darkness at level 5. Spellcasting ability Int, Wis or Cha.")], 120);
elf24("s24-elf-high", "High Elf", [T("Elven Lineage: High Elf", "Prestidigitation cantrip (swappable for a wizard cantrip on a long rest); Detect Magic at level 3; Misty Step at level 5. Spellcasting ability Int, Wis or Cha.")]);
elf24("s24-elf-wood", "Wood Elf", [T("Elven Lineage: Wood Elf", "Speed 35 ft. Druidcraft cantrip; Longstrider at level 3; Pass without Trace at level 5. Spellcasting ability Int, Wis or Cha.")], 60, 35);
const gnome24 = (id, nm, tr) => add(id, "2024", `Gnome (${nm})`, S, { note: NOTE24, dv: 60, size: "Small", traits: [T("Gnomish Cunning", "Advantage on Intelligence, Wisdom and Charisma saves."), ...tr] });
gnome24("s24-gnome-forest", "Forest Gnome", [T("Gnomish Lineage: Forest", "Minor Illusion cantrip; Speak with Animals, proficiency bonus times per long rest.")]);
gnome24("s24-gnome-rock", "Rock Gnome", [T("Gnomish Lineage: Rock", "Mending and Prestidigitation cantrips; Tinker lets you make a tiny clockwork device (clockwork toy, fire starter or music box).")]);
add("s24-goliath", "2024", "Goliath", S, { note: NOTE24, speed: 35, traits: [
  T("Large Form (level 5)", "Once per long rest, bonus action: become Large for 10 minutes, with advantage on Strength checks and +10 ft speed."),
  T("Powerful Build", "Advantage on checks to end a grapple; you count as one size larger for carrying.")],
  choices: [{ key: "giant", kind: "opt", label: "Giant ancestry (proficiency bonus times per long rest)", options: [
    { id: "cloud", label: "Cloud's Jaunt", trait: T("Cloud's Jaunt", "Bonus action: teleport up to 30 ft.") }, { id: "fire", label: "Fire's Burn", trait: T("Fire's Burn", "When you hit, add 1d10 fire damage.") },
    { id: "frost", label: "Frost's Chill", trait: T("Frost's Chill", "When you hit, add 1d6 cold damage and slow the target by 10 ft.") }, { id: "hill", label: "Hill's Tumble", trait: T("Hill's Tumble", "When you hit a Large or smaller creature, knock it prone.") },
    { id: "stone", label: "Stone's Endurance", trait: T("Stone's Endurance", "Reaction: reduce damage taken by 1d12 + Con.") }, { id: "storm", label: "Storm's Thunder", trait: T("Storm's Thunder", "Reaction when hit: 1d8 thunder damage to the attacker.") }] }] });
add("s24-halfling", "2024", "Halfling", S, { note: NOTE24, size: "Small", traits: [
  T("Brave", "Advantage on saves against being frightened."), T("Halfling Nimbleness", "You can move through the space of any larger creature."),
  T("Luck", "When you roll a natural 1 on a d20 test, reroll it and use the new roll."), T("Naturally Stealthy", "You can hide when obscured only by a creature at least one size larger.")] });
add("s24-human", "2024", "Human", S, { note: NOTE24, traits: [
  T("Resourceful", "Gain Heroic Inspiration after each long rest."), T("Skillful", "Proficiency in one skill (your pick below)."), T("Versatile", "You get an Origin feat of your choice.")],
  choices: [skillPick("skills", "Skillful: a skill", 1)] });
add("s24-orc", "2024", "Orc", S, { note: NOTE24, dv: 120, traits: [
  T("Adrenaline Rush", "Dash as a bonus action and gain temporary hit points equal to your proficiency bonus; proficiency bonus times per short or long rest."),
  T("Relentless Endurance", "Once per long rest, when reduced to 0 hit points you drop to 1 instead.")] });
const tief24 = (id, nm, res, tr) => add(id, "2024", `Tiefling (${nm})`, S, { note: NOTE24, dv: 60, res: [res], traits: [T("Otherworldly Presence", "You know the Thaumaturgy cantrip."), ...tr] });
tief24("s24-tiefling-abyssal", "Abyssal", "poison", [T("Fiendish Legacy: Abyssal", "Resistance to poison. Poison Spray cantrip; Ray of Sickness at level 3; Hold Person at level 5.")]);
tief24("s24-tiefling-chthonic", "Chthonic", "necrotic", [T("Fiendish Legacy: Chthonic", "Resistance to necrotic. Chill Touch cantrip; False Life at level 3; Ray of Enfeeblement at level 5.")]);
tief24("s24-tiefling-infernal", "Infernal", "fire", [T("Fiendish Legacy: Infernal", "Resistance to fire. Fire Bolt cantrip; Hellish Rebuke at level 3; Darkness at level 5.")]);

/* ===== 2014 races and later books ===== */
const P = "PHB 2014";
add("r14-dwarf-hill", "2014", "Hill Dwarf", P, { asi: { con: 2, wis: 1 }, speed: 25, dv: 60, langs: "Common, Dwarvish", res: ["poison"], hp: 1, traits: [
  T("Dwarven Resilience", "Advantage on saves against poison."), T("Dwarven Combat Training", "Proficient with battleaxe, handaxe, light hammer and warhammer."), T("Tool Proficiency", "One of smith's, brewer's or mason's tools."),
  T("Stonecunning", "Double proficiency on History checks about the origin of stonework."), T("Dwarven Toughness", "+1 hit point per level.")] });
add("r14-dwarf-mountain", "2014", "Mountain Dwarf", P, { asi: { str: 2, con: 2 }, speed: 25, dv: 60, langs: "Common, Dwarvish", res: ["poison"], traits: [
  T("Dwarven Resilience", "Advantage on saves against poison."), T("Dwarven Combat Training", "Proficient with battleaxe, handaxe, light hammer and warhammer."), T("Tool Proficiency", "One of smith's, brewer's or mason's tools."),
  T("Stonecunning", "Double proficiency on History checks about the origin of stonework."), T("Dwarven Armor Training", "Proficient with light and medium armor.")] });
const elfCommon = [T("Fey Ancestry", "Advantage on saves against being charmed; magic can't put you to sleep."), T("Trance", "You finish a long rest in 4 hours instead of sleeping.")];
add("r14-elf-high", "2014", "High Elf", P, { asi: { dex: 2, int: 1 }, dv: 60, langs: "Common, Elvish, plus one more", skills: ["perception"], traits: [
  T("Keen Senses", "Proficiency in Perception."), ...elfCommon, T("Elf Weapon Training", "Proficient with longsword, shortsword, shortbow and longbow."), T("Cantrip", "One wizard cantrip of your choice (Intelligence).")] });
add("r14-elf-wood", "2014", "Wood Elf", P, { asi: { dex: 2, wis: 1 }, speed: 35, dv: 60, langs: "Common, Elvish", skills: ["perception"], traits: [
  T("Keen Senses", "Proficiency in Perception."), ...elfCommon, T("Elf Weapon Training", "Proficient with longsword, shortsword, shortbow and longbow."), T("Mask of the Wild", "You can hide when only lightly obscured by natural phenomena.")] });
add("r14-elf-drow", "2014", "Dark Elf (Drow)", P, { asi: { dex: 2, cha: 1 }, dv: 120, langs: "Common, Elvish", skills: ["perception"], traits: [
  T("Keen Senses", "Proficiency in Perception."), ...elfCommon, T("Sunlight Sensitivity", "Disadvantage on attacks and Perception checks relying on sight while you or the target are in direct sunlight."),
  T("Drow Magic", "Dancing Lights cantrip; Faerie Fire at level 3; Darkness at level 5 (Charisma)."), T("Drow Weapon Training", "Proficient with rapier, shortsword and hand crossbow.")] });
const halfCommon = [T("Lucky", "When you roll a natural 1 on an attack, check or save, reroll it."), T("Brave", "Advantage on saves against being frightened."), T("Halfling Nimbleness", "You can move through the space of a larger creature.")];
add("r14-halfling-lightfoot", "2014", "Lightfoot Halfling", P, { asi: { dex: 2, cha: 1 }, size: "Small", speed: 25, langs: "Common, Halfling", traits: [...halfCommon, T("Naturally Stealthy", "You can hide behind a creature at least one size larger than you.")] });
add("r14-halfling-stout", "2014", "Stout Halfling", P, { asi: { dex: 2, con: 1 }, size: "Small", speed: 25, langs: "Common, Halfling", res: ["poison"], traits: [...halfCommon, T("Stout Resilience", "Advantage on saves against poison and resistance to poison damage.")] });
add("r14-human", "2014", "Human", P, { asi: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 }, langs: "Common, plus one more", traits: [T("Versatile", "Every ability score goes up by 1.")] });
add("r14-human-variant", "2014", "Variant Human", P, { langs: "Common, plus one more", traits: [T("Ability scores", "Two different ability scores of your choice go up by 1."), T("Skills", "Proficiency in one skill of your choice."), T("Feat", "You gain one feat of your choice.")],
  choices: [abil2(2, 1), skillPick("skills", "A skill", 1)] });
add("r14-dragonborn", "2014", "Dragonborn", P, { asi: { str: 2, cha: 1 }, langs: "Common, Draconic", traits: [
  T("Breath Weapon", "Use an action to exhale your ancestry's damage in its shape, save DC 8 + Con + proficiency, 2d6 (3d6 at 6, 4d6 at 11, 5d6 at 16); once per short or long rest."),
  T("Damage Resistance", "Resistance to the damage type of your ancestry.")],
  choices: [{ key: "ancestry", kind: "opt", label: "Draconic ancestry", options: DRAGONS.map(([id, nm, dmg, shape, save]) => ({ id, label: `${nm} (${dmg})`, res: dmg, trait: T(`Breath: ${nm}`, `${dmg} damage, ${shape}, ${save} save.`) })) }] });
const gnome14 = (id, nm, asi, tr) => add(id, "2014", nm, P, { asi, size: "Small", speed: 25, dv: 60, langs: "Common, Gnomish", traits: [T("Gnome Cunning", "Advantage on Intelligence, Wisdom and Charisma saves against magic."), ...tr] });
gnome14("r14-gnome-forest", "Forest Gnome", { int: 2, dex: 1 }, [T("Natural Illusionist", "Minor Illusion cantrip (Intelligence)."), T("Speak with Small Beasts", "Simple ideas can be exchanged with Small or smaller beasts.")]);
gnome14("r14-gnome-rock", "Rock Gnome", { int: 2, con: 1 }, [T("Artificer's Lore", "Double proficiency on History checks about magic items, alchemical objects or technology."), T("Tinker", "Spend time to build a tiny clockwork device.")]);
add("r14-half-elf", "2014", "Half-Elf", P, { asi: { cha: 2 }, dv: 60, langs: "Common, Elvish, plus one more", traits: [T("Ability scores", "Two other ability scores of your choice go up by 1."), T("Fey Ancestry", "Advantage on saves against being charmed; magic can't put you to sleep."), T("Skill Versatility", "Proficiency in two skills of your choice.")],
  choices: [abil2(2, 1, ["cha"]), skillPick("skills", "Two skills", 2)] });
add("r14-half-orc", "2014", "Half-Orc", P, { asi: { str: 2, con: 1 }, dv: 60, langs: "Common, Orc", skills: ["intimidation"], traits: [
  T("Menacing", "Proficiency in Intimidation."), T("Relentless Endurance", "Once per long rest, when reduced to 0 hit points you drop to 1 instead."), T("Savage Attacks", "On a melee critical hit, roll one extra damage die of the weapon.")] });
add("r14-tiefling", "2014", "Tiefling", P, { asi: { cha: 2, int: 1 }, dv: 60, langs: "Common, Infernal", res: ["fire"], traits: [
  T("Hellish Resistance", "Resistance to fire damage."), T("Infernal Legacy", "Thaumaturgy cantrip; Hellish Rebuke (as a 2nd-level spell) at level 3; Darkness at level 5; once each per long rest (Charisma).")] });
const V = "Volo's Guide";
const aas14 = (id, nm, asi, tr) => add(id, "2014", `${nm} Aasimar`, V, { asi, dv: 60, langs: "Common, Celestial", res: ["necrotic", "radiant"], traits: [
  T("Celestial Resistance", "Resistance to necrotic and radiant damage."), T("Healing Hands", "Touch to heal hit points equal to your level, once per long rest."), T("Light Bearer", "Light cantrip (Charisma)."), ...tr] });
aas14("r14-aasimar-protector", "Protector", { cha: 2, wis: 1 }, [T("Radiant Soul (level 3)", "Once per long rest, for a minute: fly 30 ft and add radiant damage equal to your level once per turn.")]);
aas14("r14-aasimar-scourge", "Scourge", { cha: 2, con: 1 }, [T("Radiant Consumption (level 3)", "Once per long rest, for a minute: radiant light hurts you and nearby creatures each turn; add radiant damage equal to half your level.")]);
aas14("r14-aasimar-fallen", "Fallen", { cha: 2, str: 1 }, [T("Necrotic Shroud (level 3)", "Once per long rest, for a minute: frighten nearby creatures and add necrotic damage equal to your level once per turn.")]);
add("r14-bugbear", "2014", "Bugbear", V, { asi: { str: 2, dex: 1 }, dv: 60, langs: "Common, Goblin", skills: ["stealth"], traits: [
  T("Long-Limbed", "+5 ft reach on your turn with melee attacks."), T("Powerful Build", "Counts as one size larger for carrying and lifting."), T("Sneaky", "Proficiency in Stealth."), T("Surprise Attack", "Hit a surprised creature in the first round for an extra 2d6 damage.")] });
add("r14-firbolg", "2014", "Firbolg", V, { asi: { wis: 2, str: 1 }, langs: "Common, Elvish, Giant", traits: [
  T("Firbolg Magic", "Detect Magic and Disguise Self once each per short or long rest (Wisdom)."), T("Hidden Step", "Bonus action: turn invisible until your next turn or until you attack, once per short or long rest."),
  T("Powerful Build", "Counts as one size larger for carrying."), T("Speech of Beast and Leaf", "You can talk to beasts and plants in a limited way.")] });
add("r14-goblin", "2014", "Goblin", V, { asi: { dex: 2, con: 1 }, size: "Small", speed: 30, dv: 60, langs: "Common, Goblin", traits: [
  T("Fury of the Small", "Once per short or long rest, add your level in damage to a larger creature you hit."), T("Nimble Escape", "Disengage or Hide as a bonus action.")] });
add("r14-goliath", "2014", "Goliath", V, { asi: { str: 2, con: 1 }, langs: "Common, Giant", skills: ["athletics"], res: ["cold"], traits: [
  T("Natural Athlete", "Proficiency in Athletics."), T("Stone's Endurance", "Reaction: reduce damage taken by 1d12 + Con, once per short or long rest."), T("Powerful Build", "Counts as one size larger for carrying."), T("Mountain Born", "Cold resistance; used to high altitude.")] });
add("r14-hobgoblin", "2014", "Hobgoblin", V, { asi: { con: 2, int: 1 }, dv: 60, langs: "Common, Goblin", traits: [
  T("Martial Training", "Proficient with two martial weapons and light armor."), T("Saving Face", "Once per short or long rest, add the number of allies you can see (max +5) to a missed roll.")] });
add("r14-kenku", "2014", "Kenku", V, { asi: { dex: 2, wis: 1 }, langs: "Common and Auran (understand only; speak by mimicry)", traits: [
  T("Expert Forgery", "Advantage on checks to produce forgeries or duplicates."), T("Kenku Training", "Proficiency in two skills from Acrobatics, Deception, Stealth, Sleight of Hand."), T("Mimicry", "You can copy sounds and voices you have heard.")],
  choices: [skillPick("skills", "Two skills", 2, ["acrobatics", "deception", "stealth", "sleight"])] });
add("r14-kobold", "2014", "Kobold", V, { asi: { dex: 2, str: -2 }, size: "Small", dv: 60, langs: "Common, Draconic", traits: [
  T("Grovel, Cower and Beg", "Action: distract nearby foes, giving your allies advantage against them until your next turn; once per short or long rest."), T("Pack Tactics", "Advantage on attacks against a creature next to one of your allies."), T("Sunlight Sensitivity", "Disadvantage on attacks and sight Perception in direct sunlight.")] });
add("r14-lizardfolk", "2014", "Lizardfolk", V, { asi: { con: 2, wis: 1 }, speed: { walk: 30, swim: 30 }, langs: "Common, Draconic", traits: [
  T("Bite", "Natural weapon: 1d6 piercing."), T("Cunning Artisan", "Craft simple gear from a corpse."), T("Hold Breath", "15 minutes."), T("Hunter's Lore", "Proficiency in two skills from Animal Handling, Nature, Perception, Stealth, Survival."),
  T("Natural Armor", "Without armor your AC is 13 + Dex."), T("Hungry Jaws", "Bonus action bite for temporary hit points, once per short or long rest.")],
  choices: [skillPick("skills", "Two skills", 2, ["animal", "nature", "perception", "stealth", "survival"])] });
add("r14-orc", "2014", "Orc", V, { asi: { str: 2, con: 1, int: -2 }, dv: 60, langs: "Common, Orc", skills: ["intimidation"], traits: [
  T("Aggressive", "Bonus action: move up to your speed toward an enemy you can see."), T("Menacing", "Proficiency in Intimidation."), T("Powerful Build", "Counts as one size larger for carrying.")] });
add("r14-tabaxi", "2014", "Tabaxi", V, { asi: { dex: 2, cha: 1 }, speed: { walk: 30, climb: 20 }, dv: 60, langs: "Common, plus one more", skills: ["perception", "stealth"], traits: [
  T("Feline Agility", "Double your speed for a turn; recharges when you don't move for a turn."), T("Cat's Claws", "Natural weapons (1d4 slashing) and a climbing speed."), T("Cat's Talent", "Proficiency in Perception and Stealth.")] });
add("r14-triton", "2014", "Triton", V, { asi: { str: 1, con: 1, cha: 1 }, speed: { walk: 30, swim: 30 }, langs: "Common, Primordial", res: ["cold"], traits: [
  T("Amphibious", "You can breathe air and water."), T("Control Air and Water", "Fog Cloud; Gust of Wind at level 3; Wall of Water at level 5 (Charisma, once each per long rest)."), T("Emissary of the Sea", "Talk to water-breathing beasts."), T("Guardian of the Depths", "Resistance to cold; ignore deep-water pressure.")] });
add("r14-yuanti", "2014", "Yuan-ti Pureblood", V, { asi: { cha: 2, int: 1 }, dv: 60, langs: "Common, Abyssal, Draconic", traits: [
  T("Innate Spellcasting", "Poison Spray; Animal Friendship (snakes) at will; Suggestion once per long rest (Charisma)."), T("Magic Resistance", "Advantage on saves against spells."), T("Poison Immunity", "Immune to poison damage and the poisoned condition.")] });
const gen = (id, nm, asi, o) => add(id, "2014", `${nm} Genasi`, "EEPC", { asi: { con: 2, ...asi }, langs: "Common, Primordial", ...o });
gen("r14-genasi-air", "Air", { dex: 1 }, { traits: [T("Unending Breath", "Hold your breath indefinitely while conscious."), T("Mingle with the Wind", "Levitate once per long rest (Constitution).")] });
gen("r14-genasi-earth", "Earth", { str: 1 }, { traits: [T("Earth Walk", "Ignore difficult terrain made of earth or stone."), T("Merge with Stone", "Pass without Trace once per long rest (Constitution).")] });
gen("r14-genasi-fire", "Fire", { int: 1 }, { dv: 60, res: ["fire"], traits: [T("Fire Resistance", "Resistance to fire damage."), T("Reach to the Blaze", "Produce Flame; Burning Hands at level 3 once per long rest (Constitution).")] });
gen("r14-genasi-water", "Water", { wis: 1 }, { speed: { walk: 30, swim: 30 }, res: ["acid"], traits: [T("Acid Resistance", "Resistance to acid damage."), T("Amphibious", "You can breathe air and water."), T("Call to the Wave", "Shape Water; Create or Destroy Water at level 3 once per long rest (Constitution).")] });
add("r14-tortle", "2014", "Tortle", "Tomb of Annihilation", { asi: { str: 2, wis: 1 }, langs: "Common, Aquan", skills: ["survival"], traits: [
  T("Claws", "Natural weapons: 1d4 slashing."), T("Hold Breath", "1 hour."), T("Natural Armor", "Your AC is 17 and Dexterity doesn't add to it."), T("Shell Defense", "Withdraw into your shell: AC +4 and advantage on Str and Con saves, but you are prone and can't act freely."), T("Survival Instinct", "Proficiency in Survival.")] });
add("r14-custom", "2014", "Custom Lineage", "Tasha's", { langs: "Common, plus one more", traits: [T("Ability score", "One ability score of your choice goes up by 2."), T("Feat", "You gain one feat of your choice."), T("Variable trait", "Either darkvision 60 ft, or proficiency in one skill (pick a skill below to take the skill)."), T("Size", "Small or Medium, your choice.")],
  choices: [abil2(1, 2), skillPick("skills", "A skill (skip it if you took darkvision)", 1)] });

/* ===== More races and species: Monsters of the Multiverse and other books ===== */
/* Written the newer way: the ability bonuses are the player's choice (+2 and +1, or +1, +1 and +1). With the 2014 rules they choose
   them; with the 2024 rules they leave them empty, because a 2024 background gives the bonuses. So every one of these works with
   either set of rules. Where the original book gave fixed bonuses, `book` says what they were (players following the book exactly,
   or Tasha's rule for moving them, can pick those). Size "Medium or Small" is the player's choice. */
const FLEX = { key: "asi", kind: "flex", label: "Ability bonuses", count: 4 };
const NOTEFLEX = "2014 rules: choose +2 and +1, or +1, +1 and +1. 2024 rules: leave the ability bonuses empty, because your background gives them.";
const more = (id, name, src, o) => add(id, "more", name, src, { langs: "Common, plus one more", note: NOTEFLEX, ...o, choices: [FLEX, ...(o.choices || [])] });
const M = "Monsters of the Multiverse";
const keen = (label = "Keen Senses skill") => skillPick("skills", label, 1, ["insight", "perception", "survival"]);
const SPELLS_ABIL = "Spellcasting ability Int, Wis or Cha (your choice).";
const legacy = skillPick("skills", "Ancestral Legacy: two skills (or keep your old race's)", 2);

more("m-aarakocra", "Aarakocra", M, { speed: { walk: 30, fly: 30 }, traits: [
  T("Flight", "Flying speed 30 ft, but not while wearing medium or heavy armor."), T("Talons", "Your unarmed strikes can deal 1d6 + Str slashing damage."),
  T("Wind Caller", `Gust of Wind once per long rest from level 3 (or with a spell slot). ${SPELLS_ABIL}`)] });
more("m-aasimar", "Aasimar", M, { size: "Medium or Small", dv: 60, res: ["necrotic", "radiant"], not24: true, traits: [
  T("Celestial Resistance", "Resistance to necrotic and radiant damage."), T("Healing Hands", "Once per long rest, touch to heal a number of d4s equal to your proficiency bonus."),
  T("Light Bearer", "You know the Light cantrip (Charisma)."), T("Celestial Revelation (level 3)", "Once per long rest, for a minute: Heavenly Wings, Inner Radiance or Necrotic Shroud, with extra damage equal to your proficiency bonus once a turn.")] });
more("m-bugbear", "Bugbear", M, { dv: 60, skills: ["stealth"], traits: [
  T("Fey Ancestry", "Advantage on saves against being charmed."), T("Long-Limbed", "Your melee attacks reach 5 ft farther on your turn."),
  T("Powerful Build", "Advantage on checks to end a grapple; count as one size larger for carrying."), T("Sneaky", "Proficiency in Stealth; you can squeeze through spaces made for Small creatures."),
  T("Surprise Attack", "Hit a creature that hasn't had a turn yet in the fight: +2d6 damage, once per combat.")] });
more("m-centaur", "Centaur", M, { speed: 40, traits: [
  T("Charge", "Move 30 ft straight toward a target and hit it with a melee weapon: you can kick with your hooves as a bonus action."), T("Equine Build", "Count as one size larger for carrying; climbing costs 4 extra feet per foot."),
  T("Hooves", "Unarmed strikes can deal 1d6 + Str bludgeoning damage."), T("Natural Affinity", "Proficiency in Animal Handling, Medicine, Nature or Survival.")],
  choices: [skillPick("skills", "Natural Affinity skill", 1, ["animal", "medicine", "nature", "survival"])] });
more("m-changeling", "Changeling", M, { size: "Medium or Small", traits: [
  T("Changeling Instincts", "Proficiency in two of Deception, Insight, Intimidation, Performance and Persuasion."), T("Shapechanger", "Action: change your appearance and voice to any humanoid of your size and shape you've imagined.")],
  choices: [skillPick("skills", "Changeling Instincts: two skills", 2, ["deception", "insight", "intimidation", "performance", "persuasion"])] });
more("m-deep-gnome", "Deep Gnome", M, { size: "Small", dv: 120, traits: [
  T("Gift of the Svirfneblin", `Disguise Self from level 3 and Nondetection from level 5, once each per long rest (or with a slot). ${SPELLS_ABIL}`),
  T("Gnomish Magic Resistance", "Advantage on Intelligence, Wisdom and Charisma saves against spells."), T("Svirfneblin Camouflage", "Advantage on a Stealth check, proficiency bonus times per long rest.")] });
more("m-duergar", "Duergar", M, { dv: 120, res: ["poison"], traits: [
  T("Duergar Magic", `From level 3, Enlarge/Reduce on yourself (enlarge only); from level 5, Invisibility on yourself. Once each per long rest. ${SPELLS_ABIL}`),
  T("Dwarven Resilience", "Resistance to poison damage and advantage on saves against being poisoned."), T("Psionic Fortitude", "Advantage on saves against being charmed or stunned.")] });
more("m-eladrin", "Eladrin", M, { dv: 60, traits: [
  T("Fey Ancestry", "Advantage on saves against being charmed."), T("Fey Step", "Bonus action: teleport 30 ft, proficiency bonus times per long rest. From level 3 your season adds an effect."),
  T("Keen Senses", "Proficiency in Insight, Perception or Survival."), T("Trance", "You finish a long rest in 4 hours and don't sleep.")],
  choices: [keen(), { key: "season", kind: "opt", label: "Season (Fey Step effect from level 3)", options: [
    { id: "autumn", label: "Autumn", trait: T("Autumn", "After Fey Step, up to two creatures nearby may be charmed by you for a minute (Wisdom save).") },
    { id: "winter", label: "Winter", trait: T("Winter", "Before Fey Step, one creature near you may be frightened until your next turn (Wisdom save).") },
    { id: "spring", label: "Spring", trait: T("Spring", "Fey Step can carry one willing creature you touch instead of you.") },
    { id: "summer", label: "Summer", trait: T("Summer", "After Fey Step, creatures next to you take fire damage equal to your proficiency bonus.") }] }] });
more("m-fairy", "Fairy", M, { size: "Small", speed: { walk: 30, fly: 30 }, traits: [
  T("Fairy Magic", `Druidcraft cantrip; Faerie Fire from level 3 and Enlarge/Reduce from level 5, once each per long rest. ${SPELLS_ABIL}`), T("Flight", "Flying speed 30 ft, but not while wearing medium or heavy armor.")] });
more("m-firbolg", "Firbolg", M, { traits: [
  T("Firbolg Magic", `Detect Magic and Disguise Self once each per long rest (or with a slot). ${SPELLS_ABIL}`), T("Hidden Step", "Bonus action: turn invisible until your next turn or until you attack, proficiency bonus times per long rest."),
  T("Powerful Build", "Advantage on checks to end a grapple; count as one size larger for carrying."), T("Speech of Beast and Leaf", "Beasts and plants understand your meaning, and you have advantage on Charisma checks to influence them.")] });
const genasi = (id, name, o, tr) => more(id, name, M, { size: "Medium or Small", dv: 60, ...o, traits: tr });
genasi("m-genasi-air", "Air Genasi", { speed: 35, res: ["lightning"] }, [T("Unending Breath", "You can hold your breath indefinitely."), T("Lightning Resistance", "Resistance to lightning damage."),
  T("Mingle with the Wind", `Shocking Grasp cantrip; Feather Fall from level 3 and Levitate from level 5, once each per long rest. ${SPELLS_ABIL}`)]);
genasi("m-genasi-earth", "Earth Genasi", {}, [T("Earth Walk", "Difficult terrain made of earth or stone costs you no extra movement."),
  T("Merge with Stone", `Blade Ward cantrip, castable as a bonus action proficiency bonus times per long rest; Pass without Trace from level 5, once per long rest. ${SPELLS_ABIL}`)]);
genasi("m-genasi-fire", "Fire Genasi", { res: ["fire"] }, [T("Fire Resistance", "Resistance to fire damage."),
  T("Reach to the Blaze", `Produce Flame cantrip; Burning Hands from level 3 and Flame Blade from level 5, once each per long rest. ${SPELLS_ABIL}`)]);
genasi("m-genasi-water", "Water Genasi", { speed: { walk: 30, swim: 30 }, res: ["acid"] }, [T("Acid Resistance", "Resistance to acid damage."), T("Amphibious", "You can breathe air and water."),
  T("Call to the Wave", `Acid Splash cantrip; Create or Destroy Water from level 3 and Water Walk from level 5, once each per long rest. ${SPELLS_ABIL}`)]);
more("m-githyanki", "Githyanki", M, { res: ["psychic"], traits: [
  T("Astral Knowledge", "After each long rest, gain proficiency in one skill and one weapon or tool of your choice until the next."),
  T("Githyanki Psionics", `Mage Hand cantrip (invisible hand); Jump from level 3 and Misty Step from level 5, once each per long rest. ${SPELLS_ABIL}`), T("Psychic Resilience", "Resistance to psychic damage.")] });
more("m-githzerai", "Githzerai", M, { res: ["psychic"], traits: [
  T("Githzerai Psionics", `Mage Hand cantrip (invisible hand); Shield from level 3 and Detect Thoughts from level 5, once each per long rest. ${SPELLS_ABIL}`),
  T("Mental Discipline", "Advantage on saves against being charmed or frightened."), T("Psychic Resilience", "Resistance to psychic damage.")] });
more("m-goblin", "Goblin", M, { size: "Small", dv: 60, traits: [
  T("Fey Ancestry", "Advantage on saves against being charmed."), T("Fury of the Small", "When you damage a larger creature, add your proficiency bonus to the damage, proficiency bonus times per long rest (once a turn)."),
  T("Nimble Escape", "Disengage or Hide as a bonus action.")] });
more("m-goliath", "Goliath", M, { res: ["cold"], skills: ["athletics"], not24: true, traits: [
  T("Little Giant", "Proficiency in Athletics; count as one size larger for carrying."), T("Mountain Born", "Resistance to cold damage; at home at high altitude."),
  T("Stone's Endurance", "Reaction when hit: reduce the damage by 1d12 + Con, proficiency bonus times per long rest.")] });
more("m-harengon", "Harengon", "Monsters of the Multiverse (Wild Beyond the Witchlight)", { size: "Medium or Small", skills: ["perception"], traits: [
  T("Hare-Trigger", "Add your proficiency bonus to initiative."), T("Leporine Senses", "Proficiency in Perception."),
  T("Lucky Footwork", "Reaction when you fail a Dexterity save: add 1d4 to it."), T("Rabbit Hop", "Bonus action: jump 5 ft times your proficiency bonus without provoking, proficiency bonus times per long rest.")] });
more("m-hobgoblin", "Hobgoblin", M, { dv: 60, traits: [
  T("Fey Ancestry", "Advantage on saves against being charmed."), T("Fey Gift", "Help as a bonus action, proficiency bonus times per long rest; from level 3 it also brings Hospitality, Passage or Spite."),
  T("Fortune from the Many", "When you miss an attack or fail a check or save, add +1 for each ally within 30 ft you can see (up to +3), proficiency bonus times per long rest.")] });
more("m-kenku", "Kenku", M, { size: "Medium or Small", traits: [
  T("Expert Duplication", "Advantage on checks to copy handwriting or craftwork."), T("Kenku Recall", "Proficiency in two skills of your choice; advantage on a check with a skill you're proficient in, proficiency bonus times per long rest."),
  T("Mimicry", "You can copy sounds and voices you've heard; an Insight check against your Deception (DC 8 + proficiency + Cha) sees through it.")],
  choices: [skillPick("skills", "Kenku Recall: two skills", 2)] });
more("m-kobold", "Kobold", M, { size: "Small", dv: 60, traits: [
  T("Draconic Cry", "Bonus action: until your next turn, you and your allies have advantage on attacks against enemies within 10 ft that can hear you; proficiency bonus times per long rest.")],
  choices: [{ key: "legacy", kind: "opt", label: "Kobold Legacy", options: [
    { id: "craftiness", label: "Craftiness (a skill)", trait: T("Craftiness", "Proficiency in Arcana, Investigation, Medicine, Sleight of Hand or Survival.") },
    { id: "defiance", label: "Defiance", trait: T("Defiance", "Advantage on saves against being frightened.") },
    { id: "sorcery", label: "Draconic Sorcery", trait: T("Draconic Sorcery", "One sorcerer cantrip of your choice (Int, Wis or Cha).") }] },
    skillPick("skills", "Craftiness skill (skip it for the other legacies)", 1, ["arcana", "investigation", "medicine", "sleight", "survival"])] });
more("m-lizardfolk", "Lizardfolk", M, { speed: { walk: 30, swim: 30 }, traits: [
  T("Bite", "Unarmed strikes can bite for 1d6 + Str piercing damage."), T("Hold Breath", "Up to 15 minutes."),
  T("Hungry Jaws", "Bonus action: bite, and gain temporary hit points equal to your proficiency bonus if it hits; proficiency bonus times per long rest."),
  T("Natural Armor", "Without armor your AC is 13 + Dex (a shield still adds)."), T("Nature's Intuition", "Proficiency in two of Animal Handling, Medicine, Nature, Perception, Stealth and Survival.")],
  choices: [skillPick("skills", "Nature's Intuition: two skills", 2, ["animal", "medicine", "nature", "perception", "stealth", "survival"])] });
more("m-minotaur", "Minotaur", M, { traits: [
  T("Horns", "Unarmed strikes can gore for 1d6 + Str piercing damage."), T("Goring Rush", "After you Dash and move 20 ft, you can gore as a bonus action."),
  T("Hammering Horns", "After you hit with a melee attack on your turn, bonus action: shove the target 10 ft (Strength save)."), T("Labyrinthine Recall", "You always know which way is north, and have advantage on Survival checks to find your way.")] });
more("m-orc", "Orc", M, { dv: 60, not24: true, traits: [
  T("Adrenaline Rush", "Dash as a bonus action and gain temporary hit points equal to your proficiency bonus; proficiency bonus times per long rest."),
  T("Powerful Build", "Advantage on checks to end a grapple; count as one size larger for carrying."), T("Relentless Endurance", "Once per long rest, when reduced to 0 hit points you drop to 1 instead.")] });
more("m-satyr", "Satyr", M, { speed: 35, skills: ["performance", "persuasion"], traits: [
  T("Ram", "Unarmed strikes can headbutt for 1d6 + Str bludgeoning damage."), T("Magic Resistance", "Advantage on saves against spells."),
  T("Mirthful Leaps", "Add 1d8 feet to your long and high jumps."), T("Reveler", "Proficiency in Performance and Persuasion, and with one musical instrument.")] });
more("m-sea-elf", "Sea Elf", M, { speed: { walk: 30, swim: 30 }, dv: 60, res: ["cold"], traits: [
  T("Child of the Sea", "You can breathe water, and have resistance to cold damage."), T("Fey Ancestry", "Advantage on saves against being charmed."),
  T("Friend of the Sea", "You can talk simply with beasts that have a swimming speed."), T("Keen Senses", "Proficiency in Insight, Perception or Survival."), T("Trance", "You finish a long rest in 4 hours and don't sleep.")],
  choices: [keen()] });
more("m-shadar-kai", "Shadar-kai", M, { dv: 60, res: ["necrotic"], traits: [
  T("Blessing of the Raven Queen", "Bonus action: teleport 30 ft, proficiency bonus times per long rest; from level 3 you resist all damage until your next turn after you do."),
  T("Fey Ancestry", "Advantage on saves against being charmed."), T("Keen Senses", "Proficiency in Insight, Perception or Survival."), T("Necrotic Resistance", "Resistance to necrotic damage."),
  T("Trance", "You finish a long rest in 4 hours and don't sleep.")], choices: [keen()] });
more("m-shifter", "Shifter", M, { dv: 60, traits: [
  T("Bestial Instincts", "Proficiency in Acrobatics, Athletics, Intimidation or Survival."),
  T("Shifting", "Bonus action: shift for a minute, gaining temporary hit points of twice your proficiency bonus and your kind's benefit; proficiency bonus times per long rest.")],
  choices: [skillPick("skills", "Bestial Instincts skill", 1, ["acrobatics", "athletics", "intimidation", "survival"]), { key: "kind", kind: "opt", label: "Shifter kind", options: [
    { id: "beasthide", label: "Beasthide", trait: T("Beasthide", "While shifted: +1d6 temporary hit points and +1 AC.") },
    { id: "longtooth", label: "Longtooth", trait: T("Longtooth", "While shifted: a bonus-action fang attack, 1d6 + Str piercing.") },
    { id: "swiftstride", label: "Swiftstride", trait: T("Swiftstride", "While shifted: +10 ft speed, and move 10 ft as a reaction when a creature ends its turn near you.") },
    { id: "wildhunt", label: "Wildhunt", trait: T("Wildhunt", "While shifted: advantage on Wisdom checks, and no one near you can attack you with advantage.") }] }] });
more("m-tabaxi", "Tabaxi", M, { size: "Medium or Small", speed: { walk: 30, climb: 30 }, dv: 60, skills: ["perception", "stealth"], traits: [
  T("Cat's Claws", "Climbing speed equal to your walking speed; unarmed strikes can claw for 1d6 + Str slashing damage."), T("Cat's Talent", "Proficiency in Perception and Stealth."),
  T("Feline Agility", "Double your speed for a turn; you can do it again after a turn in which you don't move.")] });
more("m-tortle", "Tortle", M, { size: "Medium or Small", traits: [
  T("Claws", "Unarmed strikes can deal 1d6 + Str slashing damage."), T("Hold Breath", "Up to 1 hour."), T("Natural Armor", "Your shell makes your base AC 17 (Dexterity doesn't add); you can't wear armor, but a shield still adds."),
  T("Nature's Intuition", "Proficiency in Animal Handling, Medicine, Nature, Perception, Stealth or Survival."),
  T("Shell Defense", "Action: withdraw into your shell: +4 AC and advantage on Str and Con saves, but you're prone, your speed is 0, Dex saves have disadvantage and you can't take reactions. Bonus action to come out.")],
  choices: [skillPick("skills", "Nature's Intuition skill", 1, ["animal", "medicine", "nature", "perception", "stealth", "survival"])] });
more("m-triton", "Triton", M, { speed: { walk: 30, swim: 30 }, dv: 60, res: ["cold"], traits: [
  T("Amphibious", "You can breathe air and water."), T("Control Air and Water", `Fog Cloud; Gust of Wind from level 3 and Water Walk from level 5, once each per long rest. ${SPELLS_ABIL}`),
  T("Emissary of the Sea", "You can talk simply with beasts, elementals and monstrosities that breathe water."), T("Guardian of the Depths", "Resistance to cold damage.")] });
more("m-yuan-ti", "Yuan-ti", M, { size: "Medium or Small", dv: 60, res: ["poison"], traits: [
  T("Magic Resistance", "Advantage on saves against spells."), T("Poison Resilience", "Resistance to poison damage and advantage on saves against being poisoned."),
  T("Serpentine Spellcasting", `Poison Spray cantrip; Animal Friendship on snakes at will; Suggestion from level 3, once per long rest. ${SPELLS_ABIL}`)] });

/* other books */
more("m-owlin", "Owlin", "Strixhaven", { size: "Medium or Small", speed: { walk: 30, fly: 30 }, dv: 120, skills: ["stealth"], traits: [
  T("Flight", "Flying speed equal to your walking speed, but not while wearing medium or heavy armor."), T("Silent Feathers", "Proficiency in Stealth.")] });
more("m-dhampir", "Dhampir", "Van Richten's Guide to Ravenloft", { size: "Medium or Small", speed: { walk: 35, climb: 35 }, dv: 60, traits: [
  T("Ancestral Legacy", "Keep your old race's skills and climbing, flying or swimming speed, or take two skills of your choice."), T("Deathless Nature", "You don't need to breathe."),
  T("Spider Climb", "Climbing speed equal to your walking speed; from level 3 you can move on walls and ceilings with your hands free."),
  T("Vampiric Bite", "Bite for 1d4 + Con piercing (advantage while you're at half hit points or less); on a hit against a living creature you can heal or boost your next roll by the damage, proficiency bonus times per long rest.")],
  choices: [legacy] });
more("m-hexblood", "Hexblood", "Van Richten's Guide to Ravenloft", { size: "Medium or Small", dv: 60, traits: [
  T("Ancestral Legacy", "Keep your old race's skills and climbing, flying or swimming speed, or take two skills of your choice."), T("Fey", "Your creature type is Fey."),
  T("Eerie Token", "Bonus action: detach a lock of hair or a nail as a token; through it you can send a message or see and hear for a minute. Once per long rest."),
  T("Hex Magic", `Disguise Self and Hex once each per long rest (or with slots). ${SPELLS_ABIL}`)], choices: [legacy] });
more("m-reborn", "Reborn", "Van Richten's Guide to Ravenloft", { size: "Medium or Small", res: ["poison"], traits: [
  T("Ancestral Legacy", "Keep your old race's skills and climbing, flying or swimming speed, or take two skills of your choice."),
  T("Deathless Nature", "Advantage on death saves and saves against disease and poison; resistance to poison damage; you don't need to eat, drink or breathe, and rest in 4 hours without sleeping."),
  T("Knowledge from a Past Life", "When you make an ability check with a skill, add 1d6, proficiency bonus times per long rest.")], choices: [legacy] });
more("m-kender", "Kender", "Dragonlance", { size: "Small", traits: [
  T("Fearless", "Advantage on saves against being frightened; once per long rest, turn a failed one into a success."), T("Kender Aptitude", "Proficiency in Insight, Investigation, Sleight of Hand, Stealth or Survival."),
  T("Taunt", "Bonus action: a creature that can hear you within 60 ft makes a Wisdom save or has disadvantage on attacks against anyone but you until your next turn; proficiency bonus times per long rest.")],
  choices: [skillPick("skills", "Kender Aptitude skill", 1, ["insight", "investigation", "sleight", "stealth", "survival"])] });
const SJ = "Spelljammer";
more("m-astral-elf", "Astral Elf", SJ, { dv: 60, traits: [
  T("Astral Fire", "Dancing Lights, Light or Sacred Flame cantrip (Int, Wis or Cha)."), T("Fey Ancestry", "Advantage on saves against being charmed."),
  T("Starlight Step", "Bonus action: teleport 30 ft, proficiency bonus times per long rest."), T("Astral Trance", "You rest in 4 hours, and afterwards gain proficiency in one skill and one weapon or tool until your next long rest.")] });
more("m-autognome", "Autognome", SJ, { size: "Small", res: ["poison"], traits: [
  T("Construct", "Your creature type is Construct."), T("Armored Casing", "Without armor your base AC is 13 + Dex."), T("Built for Success", "Add 1d4 to an attack, check or save, proficiency bonus times per long rest."),
  T("Healing Machine", "Mending can heal you, and healing spells work on you."), T("Mechanical Nature", "Resistance to poison damage; advantage on saves against being paralyzed or poisoned; no need to eat, drink or breathe."),
  T("Sentry's Rest", "Your long rest is 6 hours of inactivity, aware of your surroundings."), T("Specialized Design", "Proficiency with two tools of your choice.")] });
more("m-giff", "Giff", SJ, { speed: { walk: 30, swim: 30 }, traits: [
  T("Astral Spark", "Once a turn when you hit with a simple or martial weapon, add force damage equal to your proficiency bonus; proficiency bonus times per long rest."),
  T("Firearms Mastery", "Proficient with firearms; you ignore their loading property and long range doesn't give you disadvantage."),
  T("Hippo Build", "Advantage on Strength checks and saves; count as one size larger for carrying.")] });
more("m-hadozee", "Hadozee", SJ, { size: "Medium or Small", speed: { walk: 30, climb: 30 }, traits: [
  T("Dexterous Feet", "Use an Object as a bonus action."), T("Glide", "When you fall at least 10 ft, you can glide: 5 ft sideways for every 1 ft down, and take no falling damage."),
  T("Hadozee Dodge", "Reaction when you take damage: reduce it by 1d6 + your proficiency bonus, proficiency bonus times per long rest.")] });
more("m-plasmoid", "Plasmoid", SJ, { size: "Medium or Small", dv: 60, res: ["acid", "poison"], traits: [
  T("Ooze", "Your creature type is Ooze."), T("Amorphous", "Squeeze through a 1-inch gap (without gear); advantage on checks to escape a grapple."), T("Hold Breath", "Up to 1 hour."),
  T("Natural Resilience", "Resistance to acid and poison damage; advantage on saves against being poisoned."), T("Shape Self", "Reshape your body, and extend a pseudopod to handle small objects.")] });
more("m-thri-kreen", "Thri-kreen", SJ, { size: "Medium or Small", dv: 60, traits: [
  T("Monstrosity", "Your creature type is Monstrosity."), T("Chameleon Carapace", "Without armor your base AC is 13 + Dex; action: change color for advantage on Stealth checks to hide."),
  T("Secondary Arms", "Two smaller arms can hold light weapons and manipulate objects."), T("Sleepless", "You don't sleep; you rest by staying inactive for 6 hours."), T("Thri-kreen Telepathy", "Telepathic speech with a creature within 120 ft that knows a language.")] });

/* setting races from older books, given the newer bonuses (the original fixed ones are noted) */
more("m-loxodon", "Loxodon", "Guildmasters' Guide to Ravnica", { book: "+2 Con, +1 Wis", traits: [
  T("Loxodon Serenity", "Advantage on saves against being charmed or frightened."), T("Natural Armor", "Without armor your AC is 12 + Con (a shield still adds)."),
  T("Powerful Build", "Count as one size larger for carrying."), T("Trunk", "Grasp, lift and carry with your trunk (not weapons or shields), and snorkel with it."),
  T("Keen Smell", "Advantage on Perception, Investigation and Survival checks that use smell.")] });
more("m-vedalken", "Vedalken", "Guildmasters' Guide to Ravnica", { book: "+2 Int, +1 Wis", traits: [
  T("Vedalken Dispassion", "Advantage on Intelligence, Wisdom and Charisma saves."), T("Tireless Precision", "Proficiency in one of Arcana, History, Investigation, Medicine, Performance or Sleight of Hand and one tool; add 1d4 when you check with either."),
  T("Partially Amphibious", "Breathe underwater for up to an hour, once per long rest.")],
  choices: [skillPick("skills", "Tireless Precision skill", 1, ["arcana", "history", "investigation", "medicine", "performance", "sleight"])] });
more("m-simic-hybrid", "Simic Hybrid", "Guildmasters' Guide to Ravnica", { book: "+2 Con, +1 any", dv: 60, traits: [
  T("Animal Enhancement", "Your body has been altered: choose one enhancement now, and another from the list at level 5 (Grappling Appendages, Carapace or Acid Spit, or one you didn't take).")],
  choices: [{ key: "enhance", kind: "opt", label: "Animal enhancement (level 1)", options: [
    { id: "manta", label: "Manta Glide", trait: T("Manta Glide", "Glide: 2 ft sideways for every 1 ft you fall, and no falling damage.") },
    { id: "climber", label: "Nimble Climber", trait: T("Nimble Climber", "Climbing speed equal to your walking speed.") },
    { id: "underwater", label: "Underwater Adaptation", trait: T("Underwater Adaptation", "Breathe water, and a swimming speed equal to your walking speed.") }] }] });
more("m-leonin", "Leonin", "Mythic Odysseys of Theros", { book: "+2 Con, +1 Str", speed: 35, dv: 60, traits: [
  T("Claws", "Unarmed strikes can deal 1d4 + Str slashing damage."), T("Hunter's Instincts", "Proficiency in Athletics, Intimidation, Perception or Survival."),
  T("Daunting Roar", "Bonus action: creatures of your choice within 10 ft that can hear you make a Wisdom save or are frightened until your next turn; once per short or long rest.")],
  choices: [skillPick("skills", "Hunter's Instincts skill", 1, ["athletics", "intimidation", "perception", "survival"])] });
more("m-kalashtar", "Kalashtar", "Eberron", { book: "+2 Wis, +1 Cha", res: ["psychic"], traits: [
  T("Dual Mind", "Advantage on Wisdom saves."), T("Mental Discipline", "Resistance to psychic damage."), T("Mind Link", "Speak telepathically to a creature you can see nearby."),
  T("Severed from Dreams", "Spells that reach you through dreams can't affect you.")] });
more("m-warforged", "Warforged", "Eberron", { book: "+2 Con, +1 any", res: ["poison"], traits: [
  T("Constructed Resilience", "Advantage on saves against being poisoned and resistance to poison damage; immune to disease; no need to eat, drink or breathe; magic can't put you to sleep."),
  T("Sentry's Rest", "Your long rest is 6 hours of inactivity, aware of your surroundings."), T("Integrated Protection", "+1 to AC, and armor you don a takes an hour and can't be removed against your will."),
  T("Specialized Design", "Proficiency in one skill and one tool of your choice.")], choices: [skillPick("skills", "Specialized Design skill", 1)] });
more("m-verdan", "Verdan", "Acquisitions Incorporated", { book: "+2 Cha, +1 Con", size: "Small", skills: ["persuasion"], traits: [
  T("Black Blood Healing", "When you roll a 1 or 2 on a Hit Die to heal, reroll it."), T("Limited Telepathy", "Speak telepathically with a creature within 30 ft that knows a language."),
  T("Persuasive", "Proficiency in Persuasion."), T("Telepathic Insight", "Advantage on Wisdom and Charisma saves.")] });
more("m-locathah", "Locathah", "Locathah Rising", { book: "+2 Str, +1 Dex", speed: { walk: 30, swim: 30 }, skills: ["athletics", "perception"], traits: [
  T("Natural Armor", "Without armor your AC is 12 + Dex (a shield still adds)."), T("Observant and Athletic", "Proficiency in Athletics and Perception."),
  T("Leviathan Will", "Advantage on saves against being charmed, frightened, paralyzed, poisoned, stunned or put to sleep."), T("Limited Amphibiousness", "You breathe air and water, but must be submerged at least once every 4 hours.")] });
more("m-grung", "Grung", "One Grung Above", { book: "+2 Dex, +1 Con", size: "Small", speed: { walk: 25, climb: 25 }, skills: ["perception"], traits: [
  T("Arboreal Alertness", "Proficiency in Perception."), T("Amphibious", "You can breathe air and water."), T("Poison Immunity", "Immune to poison damage and being poisoned."),
  T("Poisonous Skin", "A creature that grapples you or touches your skin may be poisoned; you can coat a piercing weapon with your poison."), T("Standing Leap", "Jump 25 ft long or 15 ft high, with or without a run."),
  T("Water Dependency", "Without immersing in water for an hour each day, you gain a level of exhaustion.")] });

/* ===== Homebrew: made for DM Table (not from a book) ===== */
/* Dogfolk: one race, a breed for each entry. Every breed has darkvision, Keen Nose, Bite and Pack Bond, plus its breed's own traits.
   The ability bonuses work like the newer books' (chosen: +2 and +1, or +1, +1 and +1; nothing with the 2024 rules, where the
   background gives them), and `sug` is the spread that suits the breed. */
const HB = "DM Table homebrew";
const DOGLANG = "Common, plus one more. You can also get simple ideas across to dogs, wolves, foxes and other canines with barks, whines and posture.";
const DOG = [
  T("Keen Nose", "Advantage on Wisdom (Perception) and Wisdom (Survival) checks that rely on smell."),
  T("Bite", "Unarmed strikes can bite for 1d6 + Str piercing damage."),
  T("Pack Bond", "Help as a bonus action, proficiency bonus times per long rest."),
];
const BREED = {
  nose: T("Nose for the Hidden", "You know where any creature within 10 ft of you is, even if it's invisible or you're blinded, unless it has hidden its scent."),
  guard: T("Guardian's Stance", "Reaction when a creature you can see attacks an ally within 5 ft of you: the attack has disadvantage. Proficiency bonus times per long rest."),
  sprint: T("Coursing Sprint", "Dash as a bonus action, proficiency bonus times per long rest."),
  herd: T("Herding Bark", "Bonus action: an ally within 30 ft who can hear you can use its reaction to move up to half its speed without provoking opportunity attacks. Proficiency bonus times per long rest."),
  dogged: T("Dogged", "Advantage on saves against being frightened."),
  coat: T("Winter Coat", "Resistance to cold damage; freezing weather doesn't trouble you."),
  hold: T("Bite and Hold", "When you hit a creature no larger than you with your Bite, you can grapple it too (escape DC 8 + your proficiency bonus + Str). While you hold it in your jaws, you can't bite anyone else."),
  howl: T("Pack Howl", "Bonus action: you and up to your proficiency bonus in allies within 30 ft who can hear you gain temporary hit points equal to your proficiency bonus. Once per short or long rest."),
};
const dog = (id, breed, o) => add(id, "home", `Dogfolk (${breed})`, HB, { dv: 60, langs: DOGLANG, note: NOTEFLEX, ...o, traits: [...DOG, ...o.traits], choices: [FLEX, ...(o.choices || [])] });
dog("h-dog-malamute", "Malamute", { sug: "+2 Str, +1 Con", res: ["cold"], skills: ["athletics"], traits: [
  T("Arctic Coat", "Resistance to cold damage; a thick double coat keeps you comfortable in freezing weather and deep snow."),
  T("Freight Hauler", "Proficiency in Athletics. You count as one size larger for carrying, pushing, dragging, lifting and pulling sleds and carts."),
  BREED.howl] });
dog("h-dog-malinois", "Belgian Malinois", { sug: "+2 Str, +1 Dex", skills: ["perception"], traits: [
  T("Detection Dog", "Proficiency in Perception. You can smell poisons, explosives and alchemical substances within 30 ft, even sealed in a bag or box (not through lead or thick stone)."),
  BREED.hold, T("Explosive Leap", "Your long and high jumps are doubled, and you don't need a running start.")] });
dog("h-dog-bloodhound", "Bloodhound", { sug: "+2 Wis, +1 Con", skills: ["survival"], traits: [
  T("Tracker", "Proficiency in Survival. You can follow a trail by smell alone, even one a week old, and you remember any scent you've smelled before."), BREED.nose] });
dog("h-dog-mastiff", "Mastiff", { sug: "+2 Str, +1 Con", hp: 1, traits: [
  T("Stout", "+1 hit point per level."), BREED.guard, T("Powerful Build", "You count as one size larger for carrying, pushing, dragging and lifting.")] });
dog("h-dog-greyhound", "Greyhound", { sug: "+2 Dex, +1 Wis", speed: 40, traits: [T("Fleet", "Your walking speed is 40 ft."), BREED.sprint] });
dog("h-dog-shepherd", "Shepherd", { sug: "+2 Wis, +1 Int", skills: ["animal", "insight"], traits: [
  T("Working Dog", "Proficiency in Animal Handling and Insight."), BREED.herd] });
dog("h-dog-terrier", "Terrier", { sug: "+2 Dex, +1 Con", size: "Small", speed: { walk: 30, burrow: 10 }, traits: [
  T("Digger", "Burrowing speed of 10 ft through loose earth, sand, snow or mud (not stone)."), BREED.dogged, T("Underfoot", "You can move through the space of any creature larger than you.")] });
dog("h-dog-husky", "Husky", { sug: "+2 Con, +1 Str", res: ["cold"], traits: [
  BREED.coat, T("Tireless", "You can travel 12 hours a day before a forced march tires you, and you count as one size larger for pulling sleds and carts.")] });
dog("h-dog-retriever", "Retriever", { sug: "+2 Cha, +1 Wis", speed: { walk: 30, swim: 30 }, skills: ["persuasion"], traits: [
  T("Water Dog", "Swimming speed of 30 ft; you can hold your breath for 10 minutes."), T("Good Dog", "Proficiency in Persuasion."),
  T("Fetch", "You can carry something of up to 10 lb in your mouth and still use both hands, and you have advantage on checks to find a thing you dropped or saw fall.")] });
dog("h-dog-mutt", "Mixed Breed", { sug: "+2 and +1 wherever you like", size: "Medium or Small", traits: [
  T("Best of Both", "Proficiency in one skill of your choice, and one trait from another breed (choose below).")],
  choices: [skillPick("skills", "Best of Both: a skill", 1), { key: "breed", kind: "opt", label: "Best of Both: a trait from another breed", options: [
    { id: "nose", label: "Nose for the Hidden (Bloodhound)", trait: BREED.nose }, { id: "guard", label: "Guardian's Stance (Mastiff)", trait: BREED.guard },
    { id: "sprint", label: "Coursing Sprint (Greyhound)", trait: BREED.sprint }, { id: "herd", label: "Herding Bark (Shepherd)", trait: BREED.herd },
    { id: "dogged", label: "Dogged (Terrier)", trait: BREED.dogged }, { id: "coat", label: "Winter Coat (Husky)", trait: BREED.coat, res: "cold" },
    { id: "howl", label: "Pack Howl (Malamute)", trait: BREED.howl }, { id: "hold", label: "Bite and Hold (Belgian Malinois)", trait: BREED.hold }] }] });
dog("h-dog-underworld", "Underworld Hound", { sug: "+2 Wis, +1 Con", dv: 120, res: ["necrotic"], traits: [
  T("Kin of Cerberus", "Your line descends from the three-headed hound that guards the gates of the dead. Darkvision 120 ft."),
  T("Death's Hound", "Resistance to necrotic damage."),
  T("Warden of the Threshold", `Spare the Dying cantrip; Detect Evil and Good from level 3 and Speak with Dead from level 5, once each per long rest (or with a spell slot). ${SPELLS_ABIL}`)] });

const BY_ID = Object.fromEntries(RACES.map((r) => [r.id, r]));
export const raceById = (id) => BY_ID[id] || null;

/* ---------- natural armor and racial spells, worked out on the sheet ----------
   nat: a base armor class the race gives (natural armor counts like armor: the better of it and what you wear is used, and a
   shield still adds). shell: a tortle's shell, AC 17 with no Dexterity, and worn armor gives no benefit. acBonus: always added.
   spells: [{ n name, lv spell level, at character level, per "will" | "long" | "short" | "pb" (proficiency bonus times per long
   rest), cast (cast as this level), note, pick (the name is this choice's option), if [choice, option] }]
   sab: the spellcasting ability for them, or "pick" (Int, Wis or Cha, the player's choice). slots: the newer rules, where the
   leveled ones can also be cast with spell slots. */
const NAT = (base, add, name = "Natural Armor") => ({ nat: { base, add, name } });
const SHELL = { nat: { base: 17, add: "", name: "Shell", shell: true } };
for (const [id, o] of Object.entries({
  "r14-lizardfolk": NAT(13, "dex"), "m-lizardfolk": NAT(13, "dex"), "r14-tortle": SHELL, "m-tortle": SHELL, "m-loxodon": NAT(12, "con"),
  "m-locathah": NAT(12, "dex"), "m-autognome": NAT(13, "dex", "Armored Casing"), "m-thri-kreen": NAT(13, "dex", "Chameleon Carapace"),
  "m-warforged": { acBonus: 1, acFrom: "Integrated Protection" },
})) Object.assign(BY_ID[id], o);

const RS = (n, lv = 0, at = 1, per = lv ? "long" : "will", o = {}) => ({ n, lv, at, per, ...o });
const cantrips = (names) => names.map((n) => ({ id: n.toLowerCase().replace(/[^a-z]+/g, "-"), label: n }));
const WIZ0 = cantrips(["Acid Splash", "Blade Ward", "Booming Blade", "Chill Touch", "Control Flames", "Create Bonfire", "Dancing Lights", "Fire Bolt", "Friends", "Frostbite",
  "Green-Flame Blade", "Gust", "Infestation", "Light", "Lightning Lure", "Mage Hand", "Mending", "Message", "Mind Sliver", "Minor Illusion", "Mold Earth", "Poison Spray",
  "Prestidigitation", "Ray of Frost", "Shape Water", "Shocking Grasp", "Sword Burst", "Thunderclap", "Toll the Dead", "True Strike"]);
const SORC0 = WIZ0.filter((o) => o.id !== "toll-the-dead");
const SAB = { key: "sab", kind: "opt", label: "Spellcasting ability for your racial spells", none: "Automatic: your class's, or your best of Int, Wis and Cha",
  options: [{ id: "int", label: "Intelligence" }, { id: "wis", label: "Wisdom" }, { id: "cha", label: "Charisma" }] };
const MAGIC = {
  // 2024 species: Int, Wis or Cha (chosen), and spell slots work too
  "s24-aasimar": { sab: "cha", spells: [RS("Light")] },
  "s24-elf-drow": { sab: "pick", slots: true, spells: [RS("Dancing Lights"), RS("Faerie Fire", 1, 3), RS("Darkness", 2, 5)] },
  "s24-elf-high": { sab: "pick", slots: true, spells: [RS("Prestidigitation"), RS("Detect Magic", 1, 3), RS("Misty Step", 2, 5)] },
  "s24-elf-wood": { sab: "pick", slots: true, spells: [RS("Druidcraft"), RS("Longstrider", 1, 3), RS("Pass without Trace", 2, 5)] },
  "s24-gnome-forest": { sab: "pick", slots: true, spells: [RS("Minor Illusion"), RS("Speak with Animals", 1, 1, "pb")] },
  "s24-gnome-rock": { sab: "pick", spells: [RS("Mending"), RS("Prestidigitation")] },
  "s24-tiefling-abyssal": { sab: "pick", slots: true, spells: [RS("Thaumaturgy"), RS("Poison Spray"), RS("Ray of Sickness", 1, 3), RS("Hold Person", 2, 5)] },
  "s24-tiefling-chthonic": { sab: "pick", slots: true, spells: [RS("Thaumaturgy"), RS("Chill Touch"), RS("False Life", 1, 3), RS("Ray of Enfeeblement", 2, 5)] },
  "s24-tiefling-infernal": { sab: "pick", slots: true, spells: [RS("Thaumaturgy"), RS("Fire Bolt"), RS("Hellish Rebuke", 1, 3), RS("Darkness", 2, 5)] },
  // 2014 races: a fixed ability, once per rest, no spell slots
  "r14-elf-high": { sab: "int", spells: [RS("", 0, 1, "will", { pick: "cantrip" })],
    choices: [{ key: "cantrip", kind: "opt", label: "Cantrip (from the wizard list)", options: WIZ0 }] },
  "r14-elf-drow": { sab: "cha", spells: [RS("Dancing Lights"), RS("Faerie Fire", 1, 3), RS("Darkness", 2, 5)] },
  "r14-gnome-forest": { sab: "int", spells: [RS("Minor Illusion")] },
  "r14-tiefling": { sab: "cha", spells: [RS("Thaumaturgy"), RS("Hellish Rebuke", 1, 3, "long", { cast: 2 }), RS("Darkness", 2, 5)] },
  "r14-aasimar-protector": { sab: "cha", spells: [RS("Light")] }, "r14-aasimar-scourge": { sab: "cha", spells: [RS("Light")] }, "r14-aasimar-fallen": { sab: "cha", spells: [RS("Light")] },
  "r14-firbolg": { sab: "wis", spells: [RS("Detect Magic", 1, 1, "short"), RS("Disguise Self", 1, 1, "short", { note: "you can seem up to 3 ft shorter or taller" })] },
  "r14-triton": { sab: "cha", spells: [RS("Fog Cloud", 1), RS("Gust of Wind", 2, 3), RS("Wall of Water", 3, 5)] },
  "r14-yuanti": { sab: "cha", spells: [RS("Poison Spray"), RS("Animal Friendship", 1, 1, "will", { note: "snakes only" }), RS("Suggestion", 2, 3)] },
  "r14-genasi-air": { sab: "con", spells: [RS("Levitate", 2)] },
  "r14-genasi-earth": { sab: "con", spells: [RS("Pass without Trace", 2)] },
  "r14-genasi-fire": { sab: "con", spells: [RS("Produce Flame"), RS("Burning Hands", 1, 3)] },
  "r14-genasi-water": { sab: "con", spells: [RS("Shape Water"), RS("Create or Destroy Water", 1, 3, "long", { cast: 2 })] },
  // Monsters of the Multiverse and later books: Int, Wis or Cha (chosen), and spell slots work too
  "m-aarakocra": { sab: "pick", slots: true, spells: [RS("Gust of Wind", 2, 3)] },
  "m-aasimar": { sab: "cha", spells: [RS("Light")] },
  "m-deep-gnome": { sab: "pick", slots: true, spells: [RS("Disguise Self", 1, 3), RS("Nondetection", 3, 5)] },
  "m-duergar": { sab: "pick", slots: true, spells: [RS("Enlarge/Reduce", 2, 3, "long", { note: "enlarge, on yourself only" }), RS("Invisibility", 2, 5, "long", { note: "on yourself only" })] },
  "m-fairy": { sab: "pick", slots: true, spells: [RS("Druidcraft"), RS("Faerie Fire", 1, 3), RS("Enlarge/Reduce", 2, 5)] },
  "m-firbolg": { sab: "pick", slots: true, spells: [RS("Detect Magic", 1), RS("Disguise Self", 1, 1, "long", { note: "you can seem up to 3 ft shorter or taller" })] },
  "m-genasi-air": { sab: "pick", slots: true, spells: [RS("Shocking Grasp"), RS("Feather Fall", 1, 3), RS("Levitate", 2, 5)] },
  "m-genasi-earth": { sab: "pick", slots: true, spells: [RS("Blade Ward", 0, 1, "will", { note: "as a bonus action, proficiency bonus times per long rest" }), RS("Pass without Trace", 2, 5)] },
  "m-genasi-fire": { sab: "pick", slots: true, spells: [RS("Produce Flame"), RS("Burning Hands", 1, 3), RS("Flame Blade", 2, 5)] },
  "m-genasi-water": { sab: "pick", slots: true, spells: [RS("Acid Splash"), RS("Create or Destroy Water", 1, 3), RS("Water Walk", 3, 5)] },
  "m-githyanki": { sab: "pick", slots: true, spells: [RS("Mage Hand", 0, 1, "will", { note: "the hand is invisible" }), RS("Jump", 1, 3), RS("Misty Step", 2, 5)] },
  "m-githzerai": { sab: "pick", slots: true, spells: [RS("Mage Hand", 0, 1, "will", { note: "the hand is invisible" }), RS("Shield", 1, 3), RS("Detect Thoughts", 2, 5)] },
  "m-kobold": { sab: "pick", spells: [RS("", 0, 1, "will", { pick: "cantrip", if: ["legacy", "sorcery"] })],
    choices: [{ key: "cantrip", kind: "opt", label: "Draconic Sorcery cantrip (from the sorcerer list)", none: "None (only with Draconic Sorcery)", options: SORC0 }] },
  "m-triton": { sab: "pick", slots: true, spells: [RS("Fog Cloud", 1), RS("Gust of Wind", 2, 3), RS("Water Walk", 3, 5)] },
  "m-yuan-ti": { sab: "pick", slots: true, spells: [RS("Poison Spray"), RS("Animal Friendship", 1, 1, "will", { note: "snakes only" }), RS("Suggestion", 2, 3)] },
  "m-hexblood": { sab: "pick", slots: true, spells: [RS("Disguise Self", 1), RS("Hex", 1)] },
  // homebrew
  "h-dog-underworld": { sab: "pick", slots: true, spells: [RS("Spare the Dying"), RS("Detect Evil and Good", 1, 3), RS("Speak with Dead", 3, 5)] },
  "m-astral-elf": { sab: "pick", spells: [RS("", 0, 1, "will", { pick: "cantrip" })],
    choices: [{ key: "cantrip", kind: "opt", label: "Astral Fire cantrip", options: cantrips(["Dancing Lights", "Light", "Sacred Flame"]) }] },
};
for (const [id, { choices = [], ...o }] of Object.entries(MAGIC)) {
  const e = BY_ID[id];
  Object.assign(e, o);
  e.choices = [...e.choices, ...choices, ...(o.sab === "pick" ? [SAB] : [])];
}

/* ---------- working things out ---------- */
const intIn = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
const uniq = (a) => [...new Set(a)];
export const speedText = (s) => {
  if (typeof s === "number") return `${s} ft`;
  const bits = [`${s.walk ?? 30} ft`];
  for (const [k, n] of Object.entries(s)) if (k !== "walk") bits.push(`${k} ${n} ft`);
  return bits.join(", ");
};
const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);
/* The newer books' ability bonuses: picks are [mode, a, b, c]: mode "21" is +2 to a and +1 to b; "111" is +1 to each of a, b and c.
   Nothing chosen means no bonus (the 2024 rules: the background gives them). */
export function flexAsi(p) {
  const v = asList(p), out = {};
  const ab = v.slice(1).filter((k) => ABK.includes(k));
  if (v[0] === "21") { if (ab[0]) out[ab[0]] = 2; if (v[2] && ABK.includes(v[2]) && v[2] !== v[1]) out[v[2]] = 1; }
  else if (v[0] === "111") for (const k of uniq(ab).slice(0, 3)) out[k] = 1;
  return out;
}

/* What a character's race gives, or null. `c` is a character (the sheet's .char). */
export function raceView(c) {
  const r = c?.race;
  if (!r || !r.id) return null;
  if (r.id === "custom") {
    const asi = {};
    if (hbActive(r)) for (const k of ABK) { const n = intIn(r.custom?.[k], -10, 10); if (n) asi[k] = n; }   // (once the DM approves, if they must)
    return { id: "custom", custom: true, e: null, name: String(c.info?.race || "").trim() || "Custom race", src: "", asi, skills: {}, res: [], traits: [], hp: 0, note: "" };
  }
  const e = BY_ID[r.id];
  if (!e) return null;
  const picks = r.picks && typeof r.picks === "object" ? r.picks : {};
  const asi = { ...e.asi }, skills = {}, res = [...e.res], traits = [...e.traits];
  for (const s of e.skills) skills[s] = 1;
  for (const ch of e.choices) {
    const p = picks[ch.key];
    if (ch.kind === "abil") for (const k of uniq(asList(p)).slice(0, ch.count)) { if (ABK.includes(k) && !ch.not.includes(k)) asi[k] = (asi[k] || 0) + ch.each; }
    else if (ch.kind === "flex") for (const [k, n] of Object.entries(flexAsi(p))) asi[k] = (asi[k] || 0) + n;
    else if (ch.kind === "skill") for (const s of uniq(asList(p)).slice(0, ch.count)) { if (SK.includes(s) && (!ch.from || ch.from.includes(s))) skills[s] = 1; }
    else if (ch.kind === "opt") { const o = ch.options.find((x) => x.id === p); if (o) { if (o.res) res.push(o.res); if (o.trait) traits.push(o.trait); } }
  }
  return { id: e.id, custom: false, e, name: e.name, src: e.src, asi, skills, res: uniq(res), traits, hp: e.hp, size: e.size, speedText: speedText(e.speed), dv: e.dv, langs: e.langs, note: e.note };
}

/* The scores a character really has: the base scores they typed plus their race. */
export function effAbilities(c) {
  const base = c?.abilities || {}, v = raceView(c), ft = featTotals(c), cx = classEffects(c), ly = lycFloors(c), out = {};
  for (const k of ABK) {
    let n = Math.max(1, Math.min(30, (Number(base[k]) || 10) + (v?.asi[k] || 0)));
    if (ft.asi[k]) n = Math.max(n, Math.min(20, n + ft.asi[k]));   // feats and ability score improvements stop at 20
    if (ft.asiEpic[k]) n = Math.min(30, n + ft.asiEpic[k]);           // epic boons go up to 30
    if (cx.primal && (k === "str" || k === "con")) n = Math.max(n, Math.min(24, n + 4));   // Primal Champion
    if (ly[k]) n = Math.max(n, ly[k]);   // lycanthropy: the curse's score, if theirs is lower
    out[k] = n;
  }
  return out;
}
/* Skill proficiency levels (0, 1, 2) including what the race grants. */
export function effSkills(c) {
  const out = { ...(c?.skills || {}) }, v = raceView(c), ft = featTotals(c);
  if (v) for (const k of Object.keys(v.skills)) out[k] = Math.max(out[k] || 0, v.skills[k]);
  if (ft.allSkills) for (const k of SK) out[k] = Math.max(out[k] || 0, 1);
  for (const k of Object.keys(ft.skills)) out[k] = Math.max(out[k] || 0, 1);
  for (const k of Object.keys(ft.skillUp)) out[k] = (out[k] || 0) >= 1 ? 2 : 1;   // Keen Mind, Observant (2024)
  for (const k of Object.keys(ft.expert)) out[k] = 2;
  return out;
}
/* Skill proficiencies that come from the race or feats, not from the player's own marks. */
export const grantedSkills = (c) => effSkills({ ...c, skills: {} });
/* Skills the race grants (so the sheet can mark them). */
export const raceSkills = (c) => raceView(c)?.skills || {};

/* "+2 Dex, +1 Int" */
export const asiText = (asi) => ABK.filter((k) => asi[k]).map((k) => `${asi[k] > 0 ? "+" : "−"}${Math.abs(asi[k])} ${k[0].toUpperCase() + k.slice(1)}`).join(", ");
/* One line for the DM's cards. */
export function raceBrief(c) {
  const v = raceView(c);
  if (!v) return "";
  const bits = [asiText(v.asi)];
  if (v.dv) bits.push(`darkvision ${v.dv} ft`);
  if (v.res.length) bits.push(`resists ${v.res.join(", ")}`);
  return `${v.name}${bits.filter(Boolean).length ? `: ${bits.filter(Boolean).join("; ")}` : ""}`;
}

/* The spells a character's race gives: { race, abil, auto, mod, dc, atk, slots, list: [{ key, name, level, castAt, at, ready, per,
   max, used, left, note, missing }] } or null. `auto` means no ability was chosen: their class's casting ability is used if it is
   Int, Wis or Cha, otherwise the best of the three. A spell still to be chosen (a high elf's cantrip) has no name and `missing` says
   which choice to make. max is Infinity for cantrips and spells cast at will. */
const MENTAL = ["int", "wis", "cha"];
export const raceSpellKey = (name) => String(name).toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
export function raceSpells(c) {
  const v = raceView(c), e = v?.e;
  if (!e?.spells) return null;
  const picks = c.race.picks || {}, used = c.race.used || {}, ab = effAbilities(c);
  const lvl = Math.min(20, Math.max(1, Number(c.info?.level) || 1)), prof = 2 + Math.floor((lvl - 1) / 4);
  let abil = e.sab === "pick" ? (MENTAL.includes(picks.sab) ? picks.sab : "") : e.sab, auto = false;
  if (!abil) { auto = true; abil = MENTAL.includes(c.cast) ? c.cast : [...MENTAL].sort((a, b) => (Number(ab[b]) || 10) - (Number(ab[a]) || 10))[0]; }
  const mod = Math.floor(((Number(ab[abil]) || 10) - 10) / 2);
  const list = [];
  for (const s of e.spells) {
    if (s.if && picks[s.if[0]] !== s.if[1]) continue;
    let name = s.n;
    if (s.pick) {
      const ch = e.choices.find((x) => x.key === s.pick), o = ch?.options.find((x) => x.id === picks[s.pick]);
      if (!o) { list.push({ key: s.pick, name: "", level: s.lv, missing: ch?.label || "a spell" }); continue; }
      name = o.label;
    }
    const per = s.lv === 0 ? "will" : s.per, max = per === "will" ? Infinity : per === "pb" ? prof : 1, key = raceSpellKey(name);
    const u = Math.min(max, Math.max(0, Number(used[key]) || 0));
    list.push({ key, name, level: s.lv, castAt: s.cast || s.lv, at: s.at, ready: lvl >= s.at, per, max, used: u, left: max - u, note: s.note || "" });
  }
  return { race: v.name, abil, auto, mod, dc: 8 + prof + mod, atk: prof + mod, slots: !!e.slots, list };
}
/* "once per long rest", "3 times per long rest (your proficiency bonus)", "at will" ("" for a cantrip) */
export function racePerText(s) {
  if (s.per === "will") return s.level === 0 ? "" : "at will";
  if (s.per === "short") return "once per short or long rest";
  if (s.per === "pb") return `${s.max} times per long rest (your proficiency bonus)`;
  return "once per long rest";
}

/* ---------- changing it (these change the character they are given) ---------- */
/* Use one of a racial spell's uses (n = -1 gives one back). */
export function useRaceSpell(c, key, n = 1) {
  const s = raceSpells(c)?.list.find((x) => x.key === key && x.name);
  if (!s || s.max === Infinity) return false;
  c.race.used = { ...(c.race.used || {}) };
  const v = Math.min(s.max, Math.max(0, s.used + n));
  if (v) c.race.used[key] = v; else delete c.race.used[key];
  return true;
}
/* A rest brings racial spells back: a long rest all of them, a short rest the ones that come back on one. */
export function raceRest(c, kind) {
  if (!c?.race) return;
  if (kind === "long") { c.race.used = {}; return; }
  const short = new Set((raceSpells(c)?.list || []).filter((s) => s.per === "short").map((s) => s.key));
  c.race.used = Object.fromEntries(Object.entries(c.race.used || {}).filter(([k]) => !short.has(k)));
}
/* Choose a race. Sets the race, its speed, and clears old choices. Their base scores are never touched. */
export function applyRace(c, id) {
  c.race = { id: "", picks: {}, custom: {}, ...(c.race || {}) };
  c.race.picks = {};
  c.race.used = {};   // (racial spells cast since the last rest)
  if (id === "custom") { c.race.id = "custom"; return; }
  const e = BY_ID[id];
  if (!e) { c.race.id = ""; return; }
  c.race.id = id;
  c.info = c.info || {};
  c.info.race = e.name;
  c.combat = c.combat || {};
  c.combat.speed = speedText(e.speed);
}
/* Record a choice: key is the choice, i the slot (for choices of several things). */
export function setPick(c, key, i, value) {
  c.race = { id: "", picks: {}, custom: {}, ...(c.race || {}) };
  const e = BY_ID[c.race.id], ch = e?.choices.find((x) => x.key === key);
  if (!ch) return;
  if (ch.kind === "opt") { c.race.picks[key] = value; return; }
  const cur = asList(c.race.picks[key]).slice(0, ch.count);
  while (cur.length < ch.count) cur.push("");
  cur[i] = value;
  c.race.picks[key] = cur;
}
