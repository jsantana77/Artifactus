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
  { id: "2014", label: "Races (2014 rules and later books)" },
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

const BY_ID = Object.fromEntries(RACES.map((r) => [r.id, r]));
export const raceById = (id) => BY_ID[id] || null;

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

/* ---------- changing it (these change the character they are given) ---------- */
/* Choose a race. Sets the race, its speed, and clears old choices. Their base scores are never touched. */
export function applyRace(c, id) {
  c.race = { id: "", picks: {}, custom: {}, ...(c.race || {}) };
  c.race.picks = {};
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
