/* Step-by-step character creation: the "assisted" way to make a character. It walks a new player through the choices in order
   (rules, class, race or species, background, ability scores, skills, feats), explains each one in plain words, and suggests what
   fits their class and race. Nothing touches the sheet until the last step, which fills it in all at once: class, race and its
   choices, base ability scores (with the 2024 background bonuses folded in, as the 2024 rules say), saving throws, skills, feats
   and their choices, spellcasting ability, hit dice, hit points and first-level spell slots. Rolled scores are also written into a
   note, so the DM can see what was rolled.

   The draft is kept in the browser while it's being made, so closing the window and coming back picks up where it left off.
   The descriptions are short summaries in our own words, not the books' text. */
import { RACES, ABK, ABIL_NAMES as AN, SKILL_NAMES as SN, raceById, applyRace, setPick, asiText, speedText, flexAsi } from "./races.js";
import { FEATS, featById, addFeat, setFeatPick } from "./feats.js";
import { setClasses, classList, hitDiceText } from "./multiclass.js";
import { classInfo, slotsFor } from "./levelup.js";
import { esc, uid } from "./common.js";
import { rand } from "./dice.js";

const SKILLS = Object.keys(SN);
const SKILL_AB = { acrobatics: "dex", animal: "wis", arcana: "int", athletics: "str", deception: "cha", history: "int", insight: "wis", intimidation: "cha", investigation: "int",
  medicine: "wis", nature: "int", perception: "wis", performance: "cha", persuasion: "cha", religion: "int", sleight: "dex", stealth: "dex", survival: "wis" };
const SHORT = { str: "Str", dex: "Dex", con: "Con", int: "Int", wis: "Wis", cha: "Cha" };
const mod = (s) => Math.floor(((Number(s) || 10) - 10) / 2);
const sg = (n) => (n >= 0 ? "+" : "−") + Math.abs(n);
const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const ARRAY = [15, 14, 13, 12, 10, 8];
const POINT_COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const POINTS = 27;

/* ---------- what the six abilities are for ---------- */
export const ABILITY_GUIDE = {
  str: ["Raw physical power: lifting, pushing, climbing and swimming.", "Attacks and damage with heavy weapons (axes, maces, greatswords), Athletics, and Strength saves against being shoved or grabbed."],
  dex: ["Agility, reflexes and balance.", "Bows and finesse weapons (daggers, rapiers), your Armor Class in light or no armor, initiative (who acts first), Stealth, Acrobatics, and Dexterity saves to dodge fireballs and traps."],
  con: ["Health and stamina.", "Your hit points at every level, keeping a spell going when you're hurt (concentration), and Constitution saves against poison and exhaustion. Everyone wants some."],
  int: ["Reasoning, memory and learning.", "A wizard's or artificer's spells, Arcana, History, Investigation, Nature and Religion, and Intelligence saves against attacks on the mind."],
  wis: ["Awareness, intuition and willpower.", "A cleric's, druid's or ranger's spells, Perception (noticing things), Insight (reading people), Survival and Medicine, and Wisdom saves against charms and fear."],
  cha: ["Force of personality and presence.", "A bard's, sorcerer's, warlock's or paladin's magic, Persuasion, Deception, Intimidation and Performance, and Charisma saves against being banished or possessed."],
};

/* ---------- the classes, for someone choosing ---------- */
const S2 = (n, from, from24 = null) => ({ n, from, from24 });
export const CLASS_GUIDE = {
  Barbarian: { role: "A front-line warrior fueled by rage.", play: "Charge in, hit hard, and shrug off damage while you rage.", like: "simple, direct fights and being the one who takes the hits",
    level: "Easy to learn", prio: ["str", "con", "dex", "wis", "cha", "int"], saves: ["str", "con"], cast: "",
    why: { str: "your attacks and damage", con: "hit points, and your Armor Class when you wear no armor", dex: "Armor Class and acting first" },
    skills: S2(2, ["animal", "athletics", "intimidation", "nature", "perception", "survival"]) },
  Bard: { role: "A performer whose magic inspires friends and baffles foes.", play: "Cast spells, help your allies with Bardic Inspiration, and talk your way through trouble.", like: "talking, helping the whole party and having an answer for everything",
    level: "Some choices", prio: ["cha", "dex", "con", "wis", "int", "str"], saves: ["dex", "cha"], cast: "cha",
    why: { cha: "your spells and Bardic Inspiration", dex: "Armor Class, a rapier or bow, and acting first", con: "hit points and holding concentration" },
    skills: S2(3, null) },
  Cleric: { role: "A divine spellcaster: healer, protector and a solid fighter.", play: "Heal, shield and bless your friends, and smite the wicked when you must.", like: "keeping the party alive, and a sturdy character with strong magic",
    level: "Some choices", prio: ["wis", "con", "dex", "str", "cha", "int"], saves: ["wis", "cha"], cast: "wis",
    styles: [{ id: "light", label: "Lighter armor, casting from a step back", prio: ["wis", "con", "dex", "str", "cha", "int"] },
      { id: "heavy", label: "Heavy armor at the front line (needs a domain or order that gives heavy armor)", prio: ["wis", "con", "str", "dex", "cha", "int"] }],
    why: { wis: "your spells and their power", con: "hit points and holding concentration", dex: "Armor Class in light or medium armor", str: "fighting in heavy armor" },
    skills: S2(2, ["history", "insight", "medicine", "persuasion", "religion"]) },
  Druid: { role: "Nature's spellcaster, who can take the shape of beasts.", play: "Bend weather, plants and animals to your will, or turn into a wolf or a bear.", like: "nature, shapeshifting and lots of flexible spells",
    level: "Lots of choices", prio: ["wis", "con", "dex", "int", "cha", "str"], saves: ["int", "wis"], cast: "wis",
    why: { wis: "your spells and their power", con: "hit points and holding concentration", dex: "Armor Class and acting first" },
    skills: S2(2, ["arcana", "animal", "insight", "medicine", "nature", "perception", "religion", "survival"]) },
  Fighter: { role: "A master of weapons and armor, reliable in any fight.", play: "Attack more often than anyone, and recover your strength mid-battle.", like: "being good at fighting from the very first session, with room to grow",
    level: "Easy to learn", prio: ["str", "con", "dex", "wis", "cha", "int"], saves: ["str", "con"], cast: "",
    styles: [{ id: "str", label: "Heavy armor and big weapons (Strength)", prio: ["str", "con", "dex", "wis", "cha", "int"] },
      { id: "dex", label: "Bows or light, finesse weapons (Dexterity)", prio: ["dex", "con", "wis", "str", "int", "cha"] }],
    why: { str: "attacks and damage with heavy weapons", dex: "attacks and damage with bows and finesse weapons, and Armor Class", con: "hit points to stay in the fight" },
    skills: S2(2, ["acrobatics", "animal", "athletics", "history", "insight", "intimidation", "perception", "survival"], ["acrobatics", "animal", "athletics", "history", "insight", "intimidation", "persuasion", "perception", "survival"]) },
  Monk: { role: "A fast, unarmored martial artist.", play: "Strike with fists and feet several times a turn, move quickly, and catch arrows.", like: "speed, acrobatics and a mobile fighting style",
    level: "Some choices", prio: ["dex", "wis", "con", "str", "int", "cha"], saves: ["str", "dex"], cast: "",
    why: { dex: "your strikes and your Armor Class", wis: "your Armor Class and your monk powers", con: "hit points" },
    skills: S2(2, ["acrobatics", "athletics", "history", "insight", "religion", "stealth"]) },
  Paladin: { role: "A holy warrior bound by an oath.", play: "Fight in heavy armor, heal with a touch, and pour divine power into your blows.", like: "a strong, protective hero with big hits",
    level: "Some choices", prio: ["str", "cha", "con", "wis", "dex", "int"], saves: ["wis", "cha"], cast: "cha",
    why: { str: "attacks and damage", cha: "your spells and the aura that protects your friends (later)", con: "hit points" },
    skills: S2(2, ["athletics", "insight", "intimidation", "medicine", "persuasion", "religion"]) },
  Ranger: { role: "A hunter and tracker with a little nature magic.", play: "Shoot from range, track your quarry, and survive anywhere.", like: "bows, wilderness and being the party's scout",
    level: "Some choices", prio: ["dex", "wis", "con", "str", "int", "cha"], saves: ["str", "dex"], cast: "wis",
    why: { dex: "your bow attacks, damage and Armor Class", wis: "your spells, Perception and Survival", con: "hit points" },
    skills: S2(3, ["animal", "athletics", "insight", "investigation", "nature", "perception", "stealth", "survival"]) },
  Rogue: { role: "A sneaky expert who lands one big hit.", play: "Hide, find traps, pick locks, and deal Sneak Attack damage when you have the edge.", like: "being clever, stealthy and good at lots of skills",
    level: "Easy to learn", prio: ["dex", "con", "wis", "cha", "int", "str"], saves: ["dex", "int"], cast: "",
    why: { dex: "your attacks, Armor Class and most of your skills", con: "hit points", wis: "Perception and Insight" },
    skills: S2(4, ["acrobatics", "athletics", "deception", "insight", "intimidation", "investigation", "perception", "performance", "persuasion", "sleight", "stealth"],
      ["acrobatics", "athletics", "deception", "insight", "intimidation", "investigation", "perception", "persuasion", "sleight", "stealth"]) },
  Sorcerer: { role: "Born with magic in the blood.", play: "Know fewer spells than a wizard, but twist them with Metamagic: twin, quicken or empower them.", like: "a few spells you know inside out, and flashy power",
    level: "Some choices", prio: ["cha", "con", "dex", "wis", "int", "str"], saves: ["con", "cha"], cast: "cha",
    why: { cha: "your spells and their power", con: "hit points and holding concentration", dex: "Armor Class and acting first" },
    skills: S2(2, ["arcana", "deception", "insight", "intimidation", "persuasion", "religion"]) },
  Warlock: { role: "A spellcaster with a pact with a powerful patron.", play: "Blast foes with Eldritch Blast, and get your few, strong spell slots back on every short rest.", like: "a dark bargain, a signature attack and a mysterious patron",
    level: "Some choices", prio: ["cha", "con", "dex", "wis", "int", "str"], saves: ["wis", "cha"], cast: "cha",
    why: { cha: "your spells and Eldritch Blast", con: "hit points and holding concentration", dex: "Armor Class and acting first" },
    skills: S2(2, ["arcana", "deception", "history", "intimidation", "investigation", "nature", "religion"]) },
  Wizard: { role: "A scholar of magic with the biggest spell list in the game.", play: "Learn spells from a spellbook and prepare the right ones for each day.", like: "planning, problem solving and having a spell for every situation",
    level: "Lots of choices", prio: ["int", "con", "dex", "wis", "cha", "str"], saves: ["int", "wis"], cast: "int",
    why: { int: "your spells and their power", con: "hit points (wizards have the fewest) and holding concentration", dex: "Armor Class and acting first" },
    skills: S2(2, ["arcana", "history", "insight", "investigation", "medicine", "religion"], ["arcana", "history", "insight", "investigation", "medicine", "nature", "religion"]) },
  Artificer: { role: "A magical inventor.", play: "Infuse items with magic, cast spells through your tools, and build helpers.", like: "gadgets, crafting and supporting the party with magic items",
    level: "Lots of choices", prio: ["int", "con", "dex", "wis", "str", "cha"], saves: ["con", "int"], cast: "int",
    why: { int: "your spells and infusions", con: "hit points and holding concentration", dex: "Armor Class in medium armor" },
    skills: S2(2, ["arcana", "history", "investigation", "medicine", "nature", "perception", "sleight"]) },
  Psion: { role: "A mind-powered caster (an Unearthed Arcana playtest class).", play: "Move things and read minds with psionic power.", like: "trying something new (check with your DM first)",
    level: "Lots of choices", prio: ["int", "con", "dex", "wis", "cha", "str"], saves: ["int", "wis"], cast: "int",
    why: { int: "your psionic powers", con: "hit points and holding concentration", dex: "Armor Class and acting first" },
    skills: S2(2, ["arcana", "history", "insight", "investigation", "medicine", "perception", "persuasion"]) },
  // Homebrew and third-party classes (check with your DM before picking one)
  "Blood Hunter": { role: "A monster hunter who trades their own blood for power (Matthew Mercer's homebrew class).", play: "Light a Crimson Rite on your weapon, then curse and brand the monsters you hunt.", like: "gothic monster hunting, risky power and fighting the things that go bump in the night",
    level: "Some choices", prio: ["str", "con", "int", "dex", "wis", "cha"], saves: ["dex", "int"], cast: "",
    styles: [{ id: "str", label: "Heavy weapons (Strength)", prio: ["str", "con", "int", "dex", "wis", "cha"] },
      { id: "dex", label: "Bows or finesse weapons (Dexterity)", prio: ["dex", "con", "int", "wis", "str", "cha"] }],
    why: { str: "attacks and damage with heavy weapons", dex: "attacks with bows and finesse weapons, and Armor Class", con: "hit points: your rites and curses cost blood", int: "your blood curses and brands (and spells in the Order of the Profane Soul)" },
    skills: S2(3, ["acrobatics", "arcana", "athletics", "history", "insight", "investigation", "religion", "survival"]) },
  "Force Wielder": { role: "A warrior-mystic who moves things with their mind and fights with a blade of energy (a homebrew class).", play: "Fight unarmored with speed and force powers, spending Force Points to push, stun and deflect.", like: "a fast, acrobatic melee fighter with a mystical side",
    level: "Some choices", prio: ["dex", "wis", "con", "str", "int", "cha"], saves: ["wis", "dex"], cast: "",
    why: { dex: "your attacks, damage and Armor Class", wis: "your Armor Class and the DC of your force powers", con: "hit points to stay in melee" },
    skills: S2(2, ["acrobatics", "history", "insight", "investigation", "perception", "persuasion", "religion"]) },
  "Lingering Soul": { role: "A ghost who stays behind after death to finish what they started (Matthew Mercer's homebrew class). Usually taken when a character dies: they come back as a lingering soul a level below where they were. Ask your DM first.", play: "Drift through walls, possess enemies and allies, and fight with your calling's ghostly powers.", like: "playing on after your character dies, and strange, spooky tactics",
    level: "Lots of choices", prio: ["cha", "dex", "con", "wis", "int", "str"], saves: ["con"], cast: "",
    styles: [{ id: "str", label: "Poltergeist: hurl objects and weapons", prio: ["str", "dex", "con", "int", "wis", "cha"] },
      { id: "dex", label: "Wraith: claws that drain life", prio: ["dex", "con", "cha", "int", "wis", "str"] },
      { id: "cha", label: "Spirit Guardian: protect and heal the living", prio: ["cha", "con", "dex", "wis", "int", "str"] }],
    why: { cha: "your possessions and a Spirit Guardian's or Wraith's Aspect", dex: "Armor Class, and a Poltergeist's or Wraith's Aspect", con: "hit points (you have few)", str: "a Poltergeist's Aspect" },
    skills: S2(3, ["history", "insight", "intimidation", "investigation", "perception", "religion", "sleight", "stealth"]) },
  "Polar Werebear": { role: "A cursed bear-person who changes under the full moon (a homebrew class, levels 1 to 12).", play: "Shrug off hits with tough hide, roar enemies into fleeing, and maul them in bear form.", like: "being big, tough and scary, and a curse to wrestle with",
    level: "Easy to learn", prio: ["str", "con", "dex", "wis", "cha", "int"], saves: ["str", "con"], cast: "",
    why: { str: "attacks and damage", con: "hit points and uses of Ferocious Roar", dex: "Armor Class and acting first" },
    skills: S2(2, ["acrobatics", "athletics", "intimidation", "nature", "survival"]) },
};
const CLASSES = Object.keys(CLASS_GUIDE);
const dieOf = (cls) => classInfo(cls)?.die || 8;

/* ---------- backgrounds ---------- */
/* 2024: each gives +2/+1 or +1/+1/+1 among three abilities, two skills, and an origin feat. 2014: two skills (and tools and
   languages, not tracked here). "custom" lets the player choose (with their DM's blessing). */
export const BACKGROUNDS = {
  "2024": [
    ["Acolyte", ["int", "wis", "cha"], ["insight", "religion"], "magic-initiate", "Magic Initiate (cleric spells)"],
    ["Artisan", ["str", "dex", "int"], ["investigation", "persuasion"], "crafter", "Crafter"],
    ["Charlatan", ["dex", "con", "cha"], ["deception", "sleight"], "skilled", "Skilled"],
    ["Criminal", ["dex", "con", "int"], ["sleight", "stealth"], "alert", "Alert"],
    ["Entertainer", ["str", "dex", "cha"], ["acrobatics", "performance"], "musician", "Musician"],
    ["Farmer", ["str", "con", "wis"], ["animal", "nature"], "tough", "Tough"],
    ["Guard", ["str", "int", "wis"], ["athletics", "perception"], "alert", "Alert"],
    ["Guide", ["dex", "con", "wis"], ["stealth", "survival"], "magic-initiate", "Magic Initiate (druid spells)"],
    ["Hermit", ["con", "wis", "cha"], ["medicine", "religion"], "healer", "Healer"],
    ["Merchant", ["con", "int", "cha"], ["animal", "persuasion"], "lucky", "Lucky"],
    ["Noble", ["str", "int", "cha"], ["history", "persuasion"], "skilled", "Skilled"],
    ["Sage", ["con", "int", "wis"], ["arcana", "history"], "magic-initiate", "Magic Initiate (wizard spells)"],
    ["Sailor", ["str", "dex", "wis"], ["acrobatics", "perception"], "tavern-brawler", "Tavern Brawler"],
    ["Scribe", ["dex", "int", "wis"], ["investigation", "perception"], "skilled", "Skilled"],
    ["Soldier", ["str", "dex", "con"], ["athletics", "intimidation"], "savage-attacker", "Savage Attacker"],
    ["Wayfarer", ["dex", "wis", "cha"], ["insight", "stealth"], "lucky", "Lucky"],
  ].map(([name, abil, skills, feat, featLabel]) => ({ name, abil, skills, feat: `o24-${feat}`, featLabel })),
  "2014": [
    ["Acolyte", ["insight", "religion"]], ["Charlatan", ["deception", "sleight"]], ["Criminal", ["deception", "stealth"]], ["Entertainer", ["acrobatics", "performance"]],
    ["Folk Hero", ["animal", "survival"]], ["Guild Artisan", ["insight", "persuasion"]], ["Hermit", ["medicine", "religion"]], ["Noble", ["history", "persuasion"]],
    ["Outlander", ["athletics", "survival"]], ["Sage", ["arcana", "history"]], ["Sailor", ["athletics", "perception"]], ["Soldier", ["athletics", "intimidation"]],
    ["Urchin", ["sleight", "stealth"]],
  ].map(([name, skills]) => ({ name, skills })),
};

/* ---------- feats worth a look ---------- */
const WHY_FEAT = {
  alert: "Act early in every fight, and you can't be caught off guard.", lucky: "Turn a few bad rolls into good ones every day. Good for anyone.",
  tough: "A lot more hit points, for the one in front.", "savage-attacker": "Better damage rolls with weapons.", healer: "Patch up the party without spending spells.",
  "magic-initiate": "A few extra spells, even if your class has none.", musician: "Hand out Heroic Inspiration after every rest: a natural for a bard.",
  crafter: "Tools, discounts and faster crafting: fits an inventor.", skilled: "Three more skills or tools, for a jack of all trades.",
  "tavern-brawler": "Hard-hitting fists and shoves: good for a monk or brawler.", "great-weapon-master": "Big damage with heavy weapons.",
  sharpshooter: "Long-range shots that ignore cover and hit hard.", "crossbow-expert": "Shoot a crossbow up close, and fire extra bolts.",
  "polearm-master": "Extra attacks with spears, glaives and staffs, and hit foes as they come close.", sentinel: "Stop enemies in their tracks next to you.",
  "war-caster": "Keep your spells going when you're hit, and cast with a weapon and shield in hand.", resilient: "Good at a kind of saving throw: Constitution keeps your spells going.",
  "fey-touched": "Misty Step and another spell, plus +1 to your casting ability.", telekinetic: "+1 to your casting ability and a free shove each turn.",
  "elemental-adept": "Your favorite damage type ignores resistance.", "inspiring-leader": "Temporary hit points for the whole party after a speech.",
  mobile: "Run past enemies without them getting a free swing.", speedy: "Faster, and harder to pin down.", "skill-expert": "+1 to a score, a skill, and expertise.",
  "heavy-armor-master": "Shrug off part of every weapon hit in heavy armor.", "eldritch-adept": "One more Eldritch Invocation.", "metamagic-adept": "More ways to bend your spells.",
  "spell-sniper": "Attack spells reach twice as far and ignore cover.", "shield-master": "Shove with your shield, and dodge blasts better.",
  "elven-accuracy": "When you have advantage, roll three dice: superb for elves who fight with Dexterity or cast spells.", "bountiful-luck": "Share your halfling luck with friends nearby.",
  "second-chance": "Make an enemy reroll a hit against you.", "dwarven-fortitude": "Heal while you dodge.", "dragon-hide": "Tough scales and claws.", "dragon-fear": "Use your breath to terrify instead.",
  "flames-of-phlegethos": "Hotter fire spells, and wreathe yourself in flame.", "infernal-constitution": "Resist cold and poison.", "orcish-fury": "Extra damage, and strike back when you won't fall.",
  "fade-away": "Turn invisible when you're hurt.", "fey-teleportation": "Misty Step once per short rest.", "drow-high-magic": "Levitate, Dispel Magic and Detect Magic.",
  "wood-elf-magic": "Druid magic: Longstrider and Pass without Trace.", "squat-nimbleness": "Faster, and slippery in a grapple.", prodigy: "A skill, a tool, a language, and expertise.",
  "durable": "Get more out of resting and death saves.", observant: "See more: +5 to passive Perception.", "fighting-initiate": "Pick up a fighting style.",
};
const ORIGIN24 = { Barbarian: ["tough", "savage-attacker", "alert"], Bard: ["musician", "lucky", "alert"], Cleric: ["healer", "lucky", "alert"], Druid: ["healer", "magic-initiate", "alert"],
  Fighter: ["savage-attacker", "tough", "alert"], Monk: ["tavern-brawler", "alert", "lucky"], Paladin: ["tough", "savage-attacker", "alert"], Ranger: ["alert", "lucky", "magic-initiate"],
  Rogue: ["alert", "skilled", "lucky"], Sorcerer: ["alert", "lucky", "magic-initiate"], Warlock: ["alert", "lucky", "magic-initiate"], Wizard: ["alert", "lucky", "magic-initiate"],
  Artificer: ["crafter", "alert", "lucky"], Psion: ["alert", "lucky", "magic-initiate"],
  "Blood Hunter": ["tough", "savage-attacker", "alert"], "Force Wielder": ["alert", "lucky", "tough"], "Lingering Soul": ["alert", "lucky", "skilled"], "Polar Werebear": ["tough", "savage-attacker", "alert"] };
/* Feats to aim for later (level 4 and up, or a 2014 Variant Human's first feat), by class and fighting style. g = 2024 list, p = 2014 lists. */
const LATER = {
  Barbarian: { g: ["great-weapon-master", "polearm-master", "sentinel"], p: ["great-weapon-master", "sentinel", "polearm-master", "tough"] },
  Bard: { g: ["war-caster", "fey-touched", "inspiring-leader"], p: ["war-caster", "fey-touched", "inspiring-leader", "lucky"] },
  Cleric: { g: ["war-caster", "resilient", "fey-touched"], p: ["war-caster", "resilient", "lucky", "fey-touched"] },
  Druid: { g: ["war-caster", "resilient", "telekinetic"], p: ["war-caster", "resilient", "telekinetic", "lucky"] },
  Fighter: { g: ["great-weapon-master", "polearm-master", "sentinel"], p: ["great-weapon-master", "polearm-master", "sentinel", "tough"],
    dex: { g: ["sharpshooter", "crossbow-expert", "piercer"], p: ["sharpshooter", "crossbow-expert", "alert", "lucky"] } },
  Monk: { g: ["speedy", "sentinel", "skill-expert"], p: ["mobile", "alert", "lucky", "sentinel"] },
  Paladin: { g: ["great-weapon-master", "polearm-master", "sentinel"], p: ["great-weapon-master", "polearm-master", "sentinel", "war-caster"] },
  Ranger: { g: ["sharpshooter", "crossbow-expert", "skill-expert"], p: ["sharpshooter", "crossbow-expert", "alert", "lucky"] },
  Rogue: { g: ["skill-expert", "sharpshooter", "speedy"], p: ["alert", "skill-expert", "lucky", "mobile"] },
  Sorcerer: { g: ["war-caster", "elemental-adept", "fey-touched"], p: ["war-caster", "elemental-adept", "metamagic-adept", "lucky"] },
  Warlock: { g: ["war-caster", "fey-touched", "spell-sniper"], p: ["war-caster", "eldritch-adept", "fey-touched", "lucky"] },
  Wizard: { g: ["war-caster", "resilient", "fey-touched"], p: ["war-caster", "resilient", "lucky", "telekinetic"] },
  Artificer: { g: ["war-caster", "resilient", "fey-touched"], p: ["war-caster", "resilient", "lucky", "fey-touched"] },
  Psion: { g: ["war-caster", "resilient", "telekinetic"], p: ["war-caster", "resilient", "lucky", "telekinetic"] },
  "Blood Hunter": { g: ["great-weapon-master", "sentinel", "durable"], p: ["great-weapon-master", "sentinel", "tough", "lucky"],
    dex: { g: ["sharpshooter", "crossbow-expert", "piercer"], p: ["sharpshooter", "crossbow-expert", "alert", "lucky"] } },
  "Force Wielder": { g: ["speedy", "sentinel", "resilient"], p: ["mobile", "sentinel", "lucky", "resilient"] },
  "Lingering Soul": { g: ["resilient", "telekinetic", "skulker"], p: ["resilient", "telekinetic", "lucky", "tough"] },
  "Polar Werebear": { g: ["great-weapon-master", "sentinel", "durable"], p: ["great-weapon-master", "sentinel", "tough", "lucky"] },
};
/* Racial feats (2014, Xanathar's) a race may take, and when they're worth suggesting. */
const RACE_FEATS = [
  [/halfling/i, ["bountiful-luck", "second-chance"]], [/(^|\s)elf|half-elf|drow/i, ["elven-accuracy"]], [/high elf/i, ["fey-teleportation"]], [/wood elf/i, ["wood-elf-magic"]],
  [/drow/i, ["drow-high-magic"]], [/dwarf/i, ["dwarven-fortitude"]], [/dragonborn/i, ["dragon-hide", "dragon-fear"]], [/tiefling/i, ["flames-of-phlegethos", "infernal-constitution"]],
  [/half-orc/i, ["orcish-fury"]], [/gnome/i, ["fade-away"]], [/human|half-elf|half-orc/i, ["prodigy"]],
];
const p14id = (k) => (featById(`p14-${k}`) ? `p14-${k}` : featById(`t20-${k}`) ? `t20-${k}` : featById(`x17-${k}`) ? `x17-${k}` : featById(`z21-${k}`) ? `z21-${k}` : "");
const g24id = (k) => (featById(`g24-${k}`) ? `g24-${k}` : "");
const slugOf = (fid) => String(fid || "").slice(4);
/* Can this race take this (2014) feat? Racial feats start "Halfling only." and the like. */
function raceMayTake(f, race) {
  const m = /^(.+?) only\./.exec(f?.text || "");
  if (!m) return true;
  if (!race) return false;
  const name = race.name.toLowerCase();
  return m[1].toLowerCase().split(/,| or /).map((s) => s.trim()).filter(Boolean).some((t) => (t === "small race" ? race.size === "Small" : name.includes(t)));
}

/* ---------- working things out from a draft ---------- */
export function blankDraft() {
  return { v: 1, step: 0, rules: "", cls: "", style: "", race: "", racePicks: {}, bg: "", bgCustom: { abil: [], skills: [] },
    method: "", assign: { str: -1, dex: -1, con: -1, int: -1, wis: -1, cha: -1 }, point: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 },
    rolls: [], sets: 0, history: [], bonusMode: "21", bonus: [], skillsCls: [], skillsBg: [], feats: [], align: "", bgName: "", why: [] };
}
const guide = (w) => CLASS_GUIDE[w.cls] || null;
export const prioOf = (w) => { const g = guide(w); if (!g) return [...ABK]; return (g.styles?.find((s) => s.id === w.style) || null)?.prio || g.prio; };
const raceOf = (w) => raceById(w.race);
/* The races for these rules: the rules' own, then the newer books' (which work with either; the 2024 species replace a few). */
const racesFor = (w) => RACES.filter((r) => r.group === (w.rules === "2014" ? "2014" : "2024") || r.group === "home" || (r.group === "more" && !(w.rules === "2024" && r.not24)));
const isFlex = (r) => r?.choices.some((ch) => ch.kind === "flex");
const bgList = (w) => BACKGROUNDS[w.rules === "2014" ? "2014" : "2024"];
const bgOf = (w) => (w.bg === "custom" ? null : bgList(w).find((b) => b.name === w.bg) || null);
/* The race's ability bonuses (2014), with its choices. */
export function raceAsi(w) {
  const e = raceOf(w), out = {};
  if (!e) return out;
  for (const [k, n] of Object.entries(e.asi || {})) out[k] = (out[k] || 0) + n;
  for (const ch of e.choices) {
    if (ch.kind === "abil") for (const k of [...new Set(asList(w.racePicks[ch.key]))].slice(0, ch.count)) if (ABK.includes(k) && !ch.not.includes(k)) out[k] = (out[k] || 0) + ch.each;
    if (ch.kind === "flex" && w.rules === "2014") for (const [k, n] of Object.entries(flexAsi(w.racePicks[ch.key]))) out[k] = (out[k] || 0) + n;
  }
  return out;
}
/* The background's ability bonuses (2024): +2 and +1, or +1, +1 and +1. */
export function bgAsi(w) {
  const out = {};
  if (w.rules !== "2024") return out;
  const b = w.bonus.filter(Boolean);
  if (w.bonusMode === "21") { if (b[0]) out[b[0]] = 2; if (b[1] && b[1] !== b[0]) out[b[1]] = (out[b[1]] || 0) + 1; }
  else for (const k of [...new Set(b)].slice(0, 3)) out[k] = 1;
  return out;
}
const bgChoices = (w) => { if (w.bg === "custom") { const a = [...new Set(w.bgCustom.abil.filter(Boolean))]; return a.length === 3 ? a : ABK; } return bgOf(w)?.abil || ABK; };
/* The values being placed (standard array or rolls), and the base score of each ability. */
const pool = (w) => (w.method === "array" ? ARRAY : w.method === "roll" ? w.rolls.map((r) => r.v) : []);
export function baseScores(w) {
  const out = {};
  if (w.method === "point") { for (const k of ABK) out[k] = w.point[k]; return out; }
  const vals = pool(w);
  for (const k of ABK) out[k] = w.assign[k] >= 0 && w.assign[k] < vals.length ? vals[w.assign[k]] : null;
  return out;
}
const featAsi = (w) => {
  const out = {};
  for (const f of w.feats) {
    const e = featById(f.fid);
    if (!e) continue;
    for (const [k, n] of Object.entries(e.fixed || {})) out[k] = (out[k] || 0) + n;
    for (const ch of e.choices) if (ch.kind === "abil") { const got = asList(f.picks?.[ch.key]).slice(0, ch.count).filter((x) => ch.from.includes(x)); for (const k of ch.dup ? got : [...new Set(got)]) out[k] = (out[k] || 0) + ch.each; }
  }
  return out;
};
export function totals(w, withFeats = false) {
  const base = baseScores(w), r = raceAsi(w), b = bgAsi(w), f = withFeats ? featAsi(w) : {}, out = {};
  for (const k of ABK) {
    if (base[k] == null) { out[k] = null; continue; }
    let n = Math.min(30, base[k] + (r[k] || 0));
    if (b[k]) n = Math.max(n, Math.min(20, n + b[k]));
    if (f[k]) n = Math.max(n, Math.min(20, n + f[k]));
    out[k] = n;
  }
  return out;
}
/* The best way to place six values for this class: every arrangement is tried, scoring the modifiers by how much the class
   needs each ability (and counting the race's and background's bonuses). */
export function suggestAssign(vals, prio, bonus = {}) {
  const weight = {}; prio.forEach((k, i) => { weight[k] = [100, 55, 30, 12, 6, 3][i]; });
  const idx = vals.map((_, i) => i);
  let best = null, bestScore = -Infinity;
  const perm = (arr, l) => {
    if (l === arr.length) {
      let s = 0;
      ABK.forEach((k, j) => { const v = vals[arr[j]] + (bonus[k] || 0); s += weight[k] * mod(Math.min(20, v)) + weight[k] * 0.01 * v; });
      if (s > bestScore) { bestScore = s; best = arr.slice(); }
      return;
    }
    for (let i = l; i < arr.length; i++) { [arr[l], arr[i]] = [arr[i], arr[l]]; perm(arr, l + 1); [arr[l], arr[i]] = [arr[i], arr[l]]; }
  };
  perm(idx, 0);
  const out = {}; ABK.forEach((k, j) => { out[k] = best[j]; });
  return out;
}
/* +2 to the most important ability the background allows, +1 to the next (never over 20). */
export function suggestBonus(w) {
  const allowed = bgChoices(w), p = prioOf(w).filter((k) => allowed.includes(k)), base = totals({ ...w, bonus: [] });
  const room = (k, n) => base[k] == null || base[k] + n <= 20;
  if (w.bonusMode === "111") return p.filter((k) => room(k, 1)).slice(0, 3);
  const two = p.find((k) => room(k, 2)) || p[0], one = p.find((k) => k !== two && room(k, 1)) || p.find((k) => k !== two);
  return [two, one];
}
const levelOneFeats = (w) => {
  if (w.rules === "2024") return 1 + (w.race === "s24-human" ? 1 : 0);
  return ["r14-human-variant", "r14-custom"].includes(w.race) ? 1 : 0;
};
/* The feats a player picks themselves at level 1 (a 2024 background's feat comes with it, unless the background is custom). */
const freeFeatCount = (w) => (w.rules === "2024" ? levelOneFeats(w) - (w.bg && w.bg !== "custom" ? 1 : 0) : levelOneFeats(w));
const featPool = (w) => {
  if (w.rules === "2024") return FEATS.filter((f) => f.group === "o24");
  const r = raceOf(w);
  return FEATS.filter((f) => ["p14", "t20", "x17", "z21"].includes(f.group) && !/ability-score-improvement$/.test(f.id) && raceMayTake(f, r));
};
const featSuggestions = (w) => {
  const g = guide(w); if (!g) return [];
  if (w.rules === "2024") return (ORIGIN24[w.cls] || []).map((k) => `o24-${k}`).filter(featById);
  const L = (w.style && LATER[w.cls]?.[w.style]) || LATER[w.cls] || { p: [] };
  const raceOnes = RACE_FEATS.filter(([re]) => re.test(raceOf(w)?.name || "")).flatMap(([, ks]) => ks).map(p14id);
  return [...new Set([...L.p.map(p14id), ...raceOnes.slice(0, 2), p14id("lucky"), p14id("alert")])].filter((id) => id && raceMayTake(featById(id), raceOf(w)));
};
const laterSuggestions = (w) => {
  const L = (w.style && LATER[w.cls]?.[w.style]) || LATER[w.cls];
  if (!L) return [];
  if (w.rules === "2024") return L.g.map(g24id).filter(Boolean);
  const raceOnes = RACE_FEATS.filter(([re]) => re.test(raceOf(w)?.name || "")).flatMap(([, ks]) => ks).map(p14id);
  return [...new Set([...L.p.map(p14id), ...raceOnes])].filter((id) => id && raceMayTake(featById(id), raceOf(w)));
};
const grantedSkillSet = (w) => {
  const out = new Set(), e = raceOf(w);
  if (e) { for (const s of e.skills || []) out.add(s); for (const ch of e.choices) if (ch.kind === "skill") for (const s of asList(w.racePicks[ch.key])) if (s) out.add(s); }
  const b = bgOf(w);
  if (b) for (const s of b.skills) out.add(s);
  return out;
};
const classSkills = (w) => { const s = guide(w)?.skills; if (!s) return { n: 0, from: [] }; return { n: s.n, from: (w.rules === "2024" && s.from24) || s.from || SKILLS }; };
/* Skills the race gives, fixed or chosen. */
const raceSkillSet = (w) => { const out = new Set(), e = raceOf(w); if (e) { for (const s of e.skills || []) out.add(s); for (const ch of e.choices) if (ch.kind === "skill") for (const s of asList(w.racePicks[ch.key])) if (s) out.add(s); } return out; };
/* A background skill the race already gave: the rules let them take another skill instead. */
const bgOverlap = (w) => { const b = bgOf(w); if (!b) return []; const r = raceSkillSet(w); return b.skills.filter((s) => r.has(s)); };
const bgSkillNeed = (w) => (w.bg === "custom" ? 2 : bgOverlap(w).length);
/* Skills that use the abilities this character is best at come first. */
const skillRank = (w, list) => { const t = totals(w); return [...list].sort((a, b) => (mod(t[SKILL_AB[b]] ?? 10) - mod(t[SKILL_AB[a]] ?? 10)) || prioOf(w).indexOf(SKILL_AB[a]) - prioOf(w).indexOf(SKILL_AB[b])); };

/* ---------- is each step done? (null when it is, or what's missing) ---------- */
const STEPS = [
  { id: "start", label: "Start" }, { id: "class", label: "Class" }, { id: "race", label: "Race" }, { id: "bg", label: "Background" },
  { id: "abil", label: "Abilities" }, { id: "scores", label: "Scores" }, { id: "skills", label: "Skills" }, { id: "feats", label: "Feats" }, { id: "done", label: "Finish" },
];
export function stepProblem(w, id) {
  const g = guide(w), e = raceOf(w);
  switch (id) {
    case "start": return w.rules ? null : "Choose the rules your table uses.";
    case "class": return !g ? "Choose a class." : g.styles && !w.style ? `Choose how your ${w.cls.toLowerCase()} will fight.` : null;
    case "race": {
      if (!e) return `Choose a ${w.rules === "2024" ? "species" : "race"}.`;
      for (const ch of e.choices) {
        const v = w.racePicks[ch.key];
        if (ch.kind === "flex") {
          if (w.rules !== "2014") continue;   // (2024: the background gives them)
          const a = asList(v), want = a[0] === "21" ? 2 : a[0] === "111" ? 3 : 0, got = new Set(a.slice(1, 1 + want).filter(Boolean));
          if (!want || got.size < want) return "Choose your ability bonuses.";
          continue;
        }
        if (ch.kind === "opt" && !v && !ch.none) return `Choose: ${ch.label}.`;
        if (ch.kind === "abil" && new Set(asList(v).filter(Boolean)).size < ch.count) return `Choose: ${ch.label}.`;
        if (ch.kind === "skill" && !/skip/i.test(ch.label) && new Set(asList(v).filter(Boolean)).size < ch.count) return `Choose: ${ch.label}.`;
      }
      return null;
    }
    case "bg": return !w.bg ? "Choose a background." : w.bg === "custom" && w.rules === "2024" && new Set(w.bgCustom.abil.filter(Boolean)).size < 3 ? "Choose the three abilities your background can raise." : null;
    case "abil": return w.method ? null : "Choose how you'll get your scores.";
    case "scores": {
      if (w.method === "point") { const spent = ABK.reduce((s, k) => s + POINT_COST[w.point[k]], 0); if (spent > POINTS) return `That's ${spent} points: the most is ${POINTS}.`; }
      else if (w.method === "roll" && w.rolls.length < 6) return `Roll all six scores first (${w.rolls.length} of 6 so far).`;
      else if (ABK.some((k) => w.assign[k] < 0)) return "Place a score in every ability.";
      if (w.rules === "2024") { const b = w.bonus.filter(Boolean); if (w.bonusMode === "21" ? b.length < 2 || b[0] === b[1] : new Set(b).size < 3) return "Choose your background's ability bonuses."; }
      return null;
    }
    case "skills": {
      const cs = classSkills(w), need = bgSkillNeed(w);
      if (w.skillsCls.length !== cs.n) return `Choose ${cs.n} class skill${cs.n === 1 ? "" : "s"} (${w.skillsCls.length} so far).`;
      if (need && w.skillsBg.length !== need) return `Choose ${need} background skills (${w.skillsBg.length} so far).`;
      return null;
    }
    case "feats": {
      const n = freeFeatCount(w);
      if (w.feats.filter((f) => !f.fixed).length !== n) return n ? `Choose ${n} feat${n === 1 ? "" : "s"}.` : null;
      for (const f of w.feats) {
        const e2 = featById(f.fid);
        for (const ch of e2?.choices || []) {
          const v = f.picks?.[ch.key];
          if (ch.kind === "opt" ? !v : asList(v).filter(Boolean).length < ch.count) return `Finish ${e2.name}: ${ch.label.toLowerCase()}.`;
        }
      }
      return null;
    }
    default: return null;
  }
}

/* ---------- filling in the sheet ---------- */
/* Everything goes onto the sheet at once. `doc` is the sheet document, `c` its .char (from charOf). */
export function applyDraft(doc, c, w, { hpPlan = null } = {}) {
  const g = guide(w), e = raceOf(w);
  setClasses(c, [{ cls: w.cls, sub: "", level: 1 }]);
  applyRace(c, w.race);
  for (const ch of e?.choices || []) {
    const v = w.racePicks[ch.key];
    if (ch.kind === "flex" && w.rules !== "2014") continue;
    if (ch.kind === "opt") { if (v) setPick(c, ch.key, 0, v); }
    else asList(v).forEach((x, i) => setPick(c, ch.key, i, x || ""));
  }
  const base = baseScores(w), bg = bgAsi(w);
  for (const k of ABK) c.abilities[k] = Math.max(1, Math.min(20, (base[k] ?? 10) + (bg[k] || 0)));   // (2024: the background's bonus goes into the base score)
  for (const k of ABK) c.saves[k] = !!g?.saves.includes(k);
  c.skills = {};
  for (const s of [...w.skillsCls, ...w.skillsBg, ...(bgOf(w)?.skills || [])]) if (SKILLS.includes(s)) c.skills[s] = 1;
  c.feats = [];
  for (const f of w.feats) {
    const fe = featById(f.fid);
    if (!fe) continue;
    const before = c.feats.length;
    addFeat(c, f.fid);
    const inst = c.feats.length > before ? c.feats[c.feats.length - 1] : null;
    if (!inst) continue;
    for (const ch of fe.choices) {
      const v = f.picks?.[ch.key];
      if (ch.kind === "opt") { if (v) setFeatPick(c, inst.id, ch.key, 0, v); }
      else asList(v).slice(0, ch.count).forEach((x, i) => setFeatPick(c, inst.id, ch.key, i, x || ""));
    }
  }
  c.cast = g?.cast || "";
  c.info.background = String(w.bgName || (w.bg !== "custom" ? w.bg : "") || "").slice(0, 40);
  c.info.alignment = String(w.align || "").slice(0, 40);
  c.combat.hitDice = hitDiceText(classList(c)) || c.combat.hitDice;
  const plan = hpPlan ? hpPlan(c) : null;
  if (plan) { c.combat.maxHp = plan.avg; c.combat.hp = plan.avg; }
  const slots = firstSlots(w);
  if (slots && !Object.keys(doc.slots || {}).length) { doc.slots = {}; for (const [l, n] of Object.entries(slots)) doc.slots[l] = { max: n, used: 0 }; }
  if (w.method === "roll" && w.rolls.length) {
    doc.notes = Array.isArray(doc.notes) ? doc.notes : [];
    const lines = w.rolls.map((r, i) => `${i + 1}. ${r.v}  (${r.dice.slice(0, 3).join(" + ")}, dropped ${r.dice[3]})`);
    const earlier = w.history.length ? `\n\nEarlier sets, not used: ${w.history.map((h, i) => `set ${i + 1}: ${h.join(", ")}`).join("; ")}.` : "";
    doc.notes.unshift({ id: uid(), title: "My ability score rolls", body: `Rolled 4d6 and dropped the lowest die, six times:\n${lines.join("\n")}\nTotal ${w.rolls.reduce((s, r) => s + r.v, 0)}.${earlier}`.slice(0, 6000), kind: "" });
  }
}
/* First-level spell slots: the class's, and in the 2024 rules paladins and rangers cast from level 1. */
function firstSlots(w) {
  if (w.rules === "2024" && (w.cls === "Paladin" || w.cls === "Ranger")) return { 1: 2 };
  if (w.cls === "Psion") return null;
  return slotsFor(classInfo(w.cls), 1);
}

/* ---------- the window ---------- */
/* opts: doc, store (the sheet's SheetStore), charOf, hpPlan, key (for keeping the draft), name() (the character's name),
   onDone(message). Returns nothing; the window closes itself. */
export function openCreator({ doc = document, store, charOf, hpPlan = null, key = "", name = () => "", onDone = null } = {}) {
  const KEY = `dmtable-creator:${key || store?.path || "char"}`;
  let w = blankDraft();
  try { const saved = JSON.parse(doc.defaultView.localStorage.getItem(KEY) || "null"); if (saved?.v === 1) w = { ...blankDraft(), ...saved }; } catch { /* a fresh start */ }
  const keep = () => { try { doc.defaultView.localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* not kept, then */ } };
  const forget = () => { try { doc.defaultView.localStorage.removeItem(KEY); } catch { /* fine */ } };
  let rerollArmed = false, showAllFeats = false;

  const dlg = doc.createElement("dialog");
  dlg.className = "creator";
  dlg.setAttribute("aria-labelledby", "crTitle");
  dlg.innerHTML = `<header class="crhead"><div class="crtop"><h2 id="crTitle">Make your character, step by step</h2><button type="button" class="btn small ghost" data-cr="close" title="Your choices are kept: come back to them any time">Close</button></div>
      <ol class="crsteps" data-steps></ol></header>
    <div class="crbody" data-body tabindex="-1"></div>
    <footer class="crfoot"><button type="button" class="btn" data-cr="back">Back</button><span class="crmsg" data-msg role="status"></span><button type="button" class="btn primary" data-cr="next">Next</button></footer>`;
  doc.body.appendChild(dlg);
  const $ = (s) => dlg.querySelector(s);
  const body = $("[data-body]");

  const card = (attrs, on, inner, extra = "") => `<button type="button" class="crcard ${on ? "on" : ""} ${extra}" ${attrs} aria-pressed="${on}">${inner}</button>`;
  const prioLabel = (k) => { const i = prioOf(w).indexOf(k); return i === 0 ? "Most important" : i === 1 ? "Very useful" : i === 2 ? "Useful" : "Less important"; };
  const prioClass = (k) => { const i = prioOf(w).indexOf(k); return i === 0 ? "p1" : i === 1 ? "p2" : i === 2 ? "p3" : "p4"; };
  const skillChip = (s, on, attr, note = "") => `<button type="button" class="crchip ${on ? "on" : ""}" ${attr}="${s}" aria-pressed="${on}">${SN[s]} <small>${SHORT[SKILL_AB[s]]}</small>${note}</button>`;
  const abilSelect = (attr, cur, from, extra = "") => `<select ${attr} ${extra}><option value="">Choose…</option>${from.map((k) => `<option value="${k}" ${cur === k ? "selected" : ""}>${AN[k]}</option>`).join("")}</select>`;
  const skillSelect = (attr, cur, from) => `<select ${attr}><option value="">Choose…</option>${(from || SKILLS).map((s) => `<option value="${s}" ${cur === s ? "selected" : ""}>${SN[s]}</option>`).join("")}</select>`;

  /* ----- each step's page ----- */
  const pages = {
    start() {
      const c = charOf(store.view), filled = !!(c.info.class || c.race?.id);
      return `<p class="crlead">We'll build ${esc(name() || "your character")} one choice at a time and explain each one as we go. Nothing goes onto your sheet until the last step, and you can change anything on the sheet afterwards.</p>
        ${filled ? '<p class="crwarn">This sheet already has a class or race. Finishing this guide replaces its class, race, ability scores, saving throws, skills and feats.</p>' : ""}
        <h3>Which rules does your table use?</h3>
        <div class="crcards two">
          ${card('data-rules="2024"', w.rules === "2024", `<b>2024 rules</b><span>The newer Player's Handbook. Your background gives your ability score bonuses and a starting feat; your species gives traits like darkvision.</span>`)}
          ${card('data-rules="2014"', w.rules === "2014", `<b>2014 rules</b><span>The original fifth edition Player's Handbook, with Volo's, Tasha's and other books. Your race gives your ability score bonuses.</span>`)}
        </div>
        <p class="hint">Not sure? Ask your DM. In many groups each player can choose.</p>
        <h3>What's ahead</h3>
        <ol class="crhow"><li><b>Class:</b> what you do in a fight and outside it.</li><li><b>${w.rules === "2024" ? "Species" : "Race"}:</b> who you are, and the traits that come with it.</li>
          <li><b>Background:</b> what you did before adventuring.</li><li><b>Abilities:</b> what the six scores mean, and how to get yours: a fixed set, points to spend, or dice.</li>
          <li><b>Scores:</b> where your best numbers go, with a suggestion for your class.</li><li><b>Skills</b> and <b>feats</b>, with the ones that suit you marked.</li><li><b>Finish:</b> everything goes onto your sheet.</li></ol>`;
    },
    class() {
      const g = guide(w);
      return `<p class="crlead">Your class is the biggest choice. It decides how you fight, what magic you have (if any), and what you're best at.</p>
        <div class="crcards">${CLASSES.map((cl) => { const x = CLASS_GUIDE[cl]; return card(`data-cls="${cl}"`, w.cls === cl, `<b>${cl}</b><span>${esc(x.role)}</span><small>${x.level} · main ability: ${x.prio.slice(0, 1).map((k) => AN[k]).join("")}${x.styles ? " (or another)" : ""}</small>`); }).join("")}</div>
        ${g ? `<section class="crdetail" aria-live="polite"><h3>${w.cls}</h3>
          <p>${esc(g.role)} ${esc(g.play)}</p>
          <p><b>Good if you like</b> ${esc(g.like)}.</p>
          <ul class="crfacts"><li><b>Hit die:</b> d${dieOf(w.cls)} (${dieOf(w.cls) >= 10 ? "tough" : dieOf(w.cls) >= 8 ? "average" : "fragile"})</li><li><b>Saving throws:</b> ${g.saves.map((k) => AN[k]).join(" and ")}</li>
            <li><b>Abilities that matter most:</b> ${prioOf(w).slice(0, 3).map((k) => AN[k]).join(", then ")}</li>${g.cast ? `<li><b>Spellcasting:</b> uses ${AN[g.cast]}</li>` : ""}<li><b>Skills:</b> choose ${g.skills.n}</li></ul>
          ${g.styles ? `<h4>How will you fight?</h4><div class="crcards two">${g.styles.map((s) => card(`data-style="${s.id}"`, w.style === s.id, `<b>${esc(s.label)}</b><small>Most important: ${s.prio.slice(0, 2).map((k) => AN[k]).join(", then ")}</small>`)).join("")}</div>` : ""}
        </section>` : ""}`;
    },
    race() {
      const e = raceOf(w), p = prioOf(w), word = w.rules === "2024" ? "species" : "race";
      const fit = (r) => {
        if (w.rules === "2024" || isFlex(r)) return "";
        if (r.choices.some((ch) => ch.kind === "abil")) return '<em class="fit ok">Flexible: fits any class</em>';
        const a = r.asi || {};
        if ((a[p[0]] || 0) >= 2 || ((a[p[0]] || 0) >= 1 && (a[p[1]] || 0) >= 1)) return `<em class="fit great">Great fit for a ${w.cls.toLowerCase()}</em>`;
        if ((a[p[0]] || 0) >= 1 || (a[p[1]] || 0) >= 2) return '<em class="fit ok">Good fit</em>';
        return "";
      };
      const rank = (r) => { const f = fit(r); return f.includes("great") ? 2 : f ? 1 : 0; };
      const cardOf = (r) => card(`data-race="${r.id}" data-name="${esc((r.name + " " + r.src).toLowerCase())}"`, w.race === r.id,
        `<b>${esc(r.name)}</b>${fit(r)}<small>${[isFlex(r) ? (w.rules === "2014" ? "Bonuses: your choice" : "") : asiText(r.asi || {}), r.size !== "Medium" ? r.size : "", speedText(r.speed), r.dv ? `darkvision ${r.dv} ft` : ""].filter(Boolean).map(esc).join(" · ")}</small><small class="src">${esc(r.src)}</small>`);
      const all = racesFor(w), own = all.filter((r) => r.group === "2014" || r.group === "2024"), later = all.filter((r) => r.group === "more"), home = all.filter((r) => r.group === "home");
      const flexUI = (ch) => {
        if (w.rules !== "2014") return `<p class="hint">Races from outside the 2024 book give ability bonuses too, but with the 2024 rules your background gives them instead, so there's nothing to choose here.</p>`;
        const cur = asList(w.racePicks[ch.key]), mode = cur[0] || "", n = mode === "21" ? 2 : mode === "111" ? 3 : 0;
        return `<div class="crrow"><span>Ability bonuses${e.book ? ` <small>(the original book gave ${esc(e.book)})</small>` : e.sug ? ` <small>(suggested for this breed: ${esc(e.sug)})</small>` : ""}</span><div class="crsel">
            <div class="seg mini" role="group" aria-label="How to split the bonuses"><button type="button" data-flexmode="21" aria-pressed="${mode === "21"}">+2 and +1</button><button type="button" data-flexmode="111" aria-pressed="${mode === "111"}">+1, +1 and +1</button></div>
            ${Array.from({ length: n }, (_, i) => `<label class="crmini"><span>${mode === "21" ? (i === 0 ? "+2 to" : "+1 to") : "+1 to"}</span>${abilSelect(`data-rp="${ch.key}" data-i="${i + 1}"`, cur[i + 1] || "", ABK)}</label>`).join("")}
            <button type="button" class="btn small ghost" data-cr="racesuggest" data-k="${ch.key}">Suggest for my ${esc(w.cls.toLowerCase())}</button></div></div>`;
      };
      return `<p class="crlead">${w.rules === "2024"
          ? "Your species gives you traits like darkvision, a breath weapon or extra luck. In the 2024 rules your ability bonuses come from your background instead, so any species works with any class: pick the one you'd enjoy playing."
          : `Your race raises two or three ability scores and gives you traits like darkvision. Races that raise the abilities a ${w.cls.toLowerCase()} needs are marked, but any race can work. Races from the newer books let you choose where their bonuses go.`}</p>
        <input type="search" data-racesearch placeholder="Search ${word === "species" ? "species" : "races"} (or a book)" aria-label="Search ${word}">
        <h4>${w.rules === "2024" ? "From the 2024 Player's Handbook" : "From the Player's Handbook, Volo's and others"}</h4>
        <div class="crcards">${[...own].sort((a, b) => rank(b) - rank(a)).map(cardOf).join("")}</div>
        <h4>From other books: Monsters of the Multiverse, Ravenloft, Spelljammer, Ravnica and more</h4>
        <div class="crcards">${later.map(cardOf).join("")}</div>
        ${home.length ? `<h4>Homebrew: made for DM Table</h4>
        <div class="crcards">${home.map(cardOf).join("")}</div>` : ""}
        ${e ? `<section class="crdetail"><h3>${esc(e.name)} <small>${esc(e.src)}</small></h3>
          <ul class="crtraits">${e.traits.map(([n, t]) => `<li><b>${esc(n)}.</b> ${esc(t)}</li>`).join("")}</ul>
          ${e.size === "Medium or Small" ? '<p class="hint">You can be Medium or Small: your choice, just for how you look.</p>' : ""}
          ${e.choices.length ? `<h4>Your choices</h4>${e.choices.map((ch) => {
            if (ch.kind === "flex") return flexUI(ch);
            const cur = w.racePicks[ch.key];
            if (ch.kind === "opt") return `<label class="crrow"><span>${esc(ch.label)}</span><select data-rp="${ch.key}" data-i="0"><option value="">${esc(ch.none || "Choose…")}</option>${ch.options.map((o) => `<option value="${o.id}" ${cur === o.id ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label>`;
            const from = ch.kind === "abil" ? ABK.filter((k) => !ch.not.includes(k)) : ch.from || SKILLS;
            return `<div class="crrow"><span>${esc(ch.label)}${ch.count > 1 ? ` (choose ${ch.count})` : ""}</span><div class="crsel">${Array.from({ length: ch.count }, (_, i) => ch.kind === "abil"
              ? abilSelect(`data-rp="${ch.key}" data-i="${i}"`, asList(cur)[i] || "", from) : skillSelect(`data-rp="${ch.key}" data-i="${i}"`, asList(cur)[i] || "", from)).join("")}
              ${ch.kind === "abil" ? `<button type="button" class="btn small ghost" data-cr="racesuggest" data-k="${ch.key}">Suggest for my ${esc(w.cls.toLowerCase())}</button>` : ""}</div></div>`;
          }).join("")}` : ""}
        </section>` : ""}`;
    },
    bg() {
      const p = prioOf(w);
      if (w.rules === "2024") {
        const sugg = ORIGIN24[w.cls] || [];
        const score = (b) => (b.abil.includes(p[0]) ? 4 : 0) + (b.abil.includes(p[1]) ? 2 : 0) + (b.abil.includes(p[2]) ? 1 : 0) + (sugg.includes(slugOf(b.feat)) ? 2 : 0);
        const list = [...BACKGROUNDS["2024"]].sort((a, b) => score(b) - score(a)), cb = w.bgCustom;
        return `<p class="crlead">Your background is what you did before adventuring. In the 2024 rules it also decides which three ability scores you can raise, gives you two skills, and a starting feat (an <i>origin feat</i>). The best fits for a ${w.cls.toLowerCase()} are first: they let you raise ${AN[p[0]]}${p[1] ? ` and ${AN[p[1]]}` : ""}, and their feat suits your class.</p>
          <div class="crcards">${list.map((b) => { const s = score(b); return card(`data-bg="${esc(b.name)}"`, w.bg === b.name,
            `<b>${esc(b.name)}</b>${s >= 7 ? `<em class="fit great">Great fit</em>` : s >= 5 ? '<em class="fit ok">Good fit</em>' : ""}<small>Raises ${b.abil.map((k) => SHORT[k]).join(", ")} · ${b.skills.map((k) => SN[k]).join(", ")}</small><small>Feat: ${esc(b.featLabel)}</small>`); }).join("")}
            ${card('data-bg="custom"', w.bg === "custom", "<b>My own background</b><span>Describe your own, and choose its three abilities, two skills and feat (ask your DM).</span>")}</div>
          ${w.bg === "custom" ? `<section class="crdetail"><h3>Your background</h3>
            <label class="crrow"><span>Its name</span><input type="text" data-bgname maxlength="40" value="${esc(w.bgName)}" placeholder="Gravedigger, ferryman's apprentice…"></label>
            <div class="crrow"><span>Three abilities it can raise</span><div class="crsel">${[0, 1, 2].map((i) => abilSelect(`data-bgabil="${i}"`, cb.abil[i] || "", ABK)).join("")}
              <button type="button" class="btn small ghost" data-cr="bgabilsuggest">Suggest</button></div></div>
            <p class="hint">You'll choose its two skills and its feat in the Skills and Feats steps.</p></section>` : bgOf(w) ? `<section class="crdetail"><h3>${esc(w.bg)}</h3>
            <p>Raises ${bgOf(w).abil.map((k) => AN[k]).join(", ")} (+2 to one and +1 to another, or +1 to all three: you'll choose in the Scores step). Skills: ${bgOf(w).skills.map((k) => SN[k]).join(" and ")}. Origin feat: <b>${esc(bgOf(w).featLabel)}</b>: ${esc(featById(bgOf(w).feat)?.text || "")}</p></section>` : ""}`;
      }
      const best = (b) => b.skills.reduce((s, k) => s + (p.indexOf(SKILL_AB[k]) < 3 ? 1 : 0), 0);
      const list = [...BACKGROUNDS["2014"]].sort((a, b) => best(b) - best(a));
      return `<p class="crlead">Your background is what you did before adventuring. In the 2014 rules it gives you two skills (plus some tools and languages); it doesn't change your ability scores. Backgrounds whose skills use your best abilities are first.</p>
        <div class="crcards">${list.map((b) => card(`data-bg="${esc(b.name)}"`, w.bg === b.name, `<b>${esc(b.name)}</b>${best(b) >= 2 ? '<em class="fit great">Great fit</em>' : best(b) === 1 ? '<em class="fit ok">Good fit</em>' : ""}<small>${b.skills.map((k) => SN[k]).join(", ")}</small>`)).join("")}
          ${card('data-bg="custom"', w.bg === "custom", "<b>My own background</b><span>Name it, and choose any two skills.</span>")}</div>
        ${w.bg === "custom" ? `<section class="crdetail"><label class="crrow"><span>Its name</span><input type="text" data-bgname maxlength="40" value="${esc(w.bgName)}" placeholder="Haunted one, gravedigger…"></label></section>` : ""}`;
    },
    abil() {
      return `<p class="crlead">Every character has six ability scores. Each score gives a <b>modifier</b>, the number you add to your d20 rolls: 10 or 11 is +0, and every 2 points above or below changes it by 1 (12 is +1, 14 is +2, 16 is +3, 8 is −1). Most starting scores are between 8 and 16.</p>
        <div class="crabils">${prioOf(w).map((k) => `<div class="crabil ${prioClass(k)}"><b>${AN[k]}</b><em>${prioLabel(k)} for a ${esc(w.cls.toLowerCase())}</em>
          <p>${esc(ABILITY_GUIDE[k][0])}</p><small>${esc(ABILITY_GUIDE[k][1])}</small>${guide(w)?.why[k] ? `<small class="crwhy">For you: ${esc(guide(w).why[k])}.</small>` : ""}</div>`).join("")}</div>
        <h3>How will you get your scores?</h3>
        <div class="crcards three">
          ${card('data-method="array"', w.method === "array", "<b>Standard array</b><span>Six set numbers: 15, 14, 13, 12, 10 and 8. You decide where each goes. Quick and fair: everyone starts equal.</span><small>Classic</small>")}
          ${card('data-method="point"', w.method === "point", `<b>Point buy</b><span>Every score starts at 8 and you have ${POINTS} points to raise them (up to 15). Shape exactly the character you want.</span><small>Classic</small>`)}
          ${card('data-method="roll"', w.method === "roll", "<b>Roll for them</b><span>Roll four six-sided dice and keep the best three, six times, then place the six totals where you like. Exciting: it can go very well or very badly.</span><small>Ask your DM first</small>")}
        </div>`;
    },
    scores() {
      const t = totals(w), r = raceAsi(w), b = bgAsi(w), base = baseScores(w), p = prioOf(w);
      let top = "";
      if (w.method === "roll") {
        const n = w.rolls.length;
        top = `<p class="crlead">Roll four six-sided dice and drop the lowest; add up the other three. Do it six times. Then place each total in an ability below.</p>
          <div class="crrolls">${w.rolls.map((x, i) => `<div class="crroll"><span class="crdice">${x.dice.map((d, j) => `<i class="${j === 3 ? "drop" : ""}">${d}</i>`).join("")}</span><b>${x.v}</b><small>Roll ${i + 1}</small></div>`).join("")}
            ${n < 6 ? `<button type="button" class="btn primary crrollbtn" data-cr="roll">Roll score ${n + 1} of 6</button>` : ""}</div>
          ${n === 6 ? `<p class="hint">Your six rolls add up to ${w.rolls.reduce((s, x) => s + x.v, 0)} (the standard array adds up to 72). ${w.rolls.reduce((s, x) => s + x.v, 0) >= 72 ? "Nice rolling." : "On the low side: your DM may let you roll again, or take the standard array instead."}
            <button type="button" class="btn small ghost" data-cr="reroll">${rerollArmed ? "Sure? Click again to roll a new set" : "Roll a whole new set"}</button></p>` : ""}`;
      } else if (w.method === "array") top = '<p class="crlead">Place each number of the standard array (15, 14, 13, 12, 10 and 8) in one ability. Your best number should go where your class needs it most.</p>';
      else top = `<p class="crlead">Every score starts at 8. Raising one costs points: 1 point a step up to 13, and 2 points a step for 14 and 15. You have ${POINTS} points.</p>`;
      const spent = ABK.reduce((s, k) => s + POINT_COST[w.point[k]], 0);
      const placing = w.method !== "point";
      const vals = pool(w), usedBy = {};
      for (const k of ABK) if (w.assign[k] >= 0) usedBy[w.assign[k]] = k;
      const ready = w.method !== "roll" || w.rolls.length === 6;
      const rows = ABK.map((k) => `<tr class="${prioClass(k)}"><th scope="row">${AN[k]}<small>${prioLabel(k)}</small></th>
        <td>${placing ? `<select data-assign="${k}" aria-label="Score for ${AN[k]}" ${ready ? "" : "disabled"}><option value="-1">—</option>${vals.map((v, i) => `<option value="${i}" ${w.assign[k] === i ? "selected" : ""}>${v}${usedBy[i] && usedBy[i] !== k ? ` (in ${SHORT[usedBy[i]]})` : ""}</option>`).join("")}</select>`
          : `<span class="crpb"><button type="button" class="btn small" data-pb="${k}" data-d="-1" ${w.point[k] <= 8 ? "disabled" : ""} aria-label="Lower ${AN[k]}">−</button><b>${w.point[k]}</b><button type="button" class="btn small" data-pb="${k}" data-d="1" ${w.point[k] >= 15 ? "disabled" : ""} aria-label="Raise ${AN[k]}">+</button><small>${POINT_COST[w.point[k]]} pts</small></span>`}</td>
        <td>${r[k] ? sg(r[k]) : ""}</td>${w.rules === "2024" ? `<td>${b[k] ? sg(b[k]) : ""}</td>` : ""}
        <td><b>${t[k] ?? "—"}</b></td><td>${t[k] == null ? "" : `<span class="crmod">${sg(mod(t[k]))}</span>`}</td></tr>`).join("");
      const allowed = bgChoices(w);
      const bonusUI = w.rules === "2024" ? `<section class="crdetail"><h3>Background bonuses</h3>
          <p>Your background${w.bg && w.bg !== "custom" ? ` (${esc(w.bg)})` : ""} raises ${allowed.map((k) => AN[k]).join(", ")}: +2 to one and +1 to another, or +1 to all three (never above 20).</p>
          <div class="seg mini" role="group" aria-label="How to split the bonuses"><button type="button" data-bonusmode="21" aria-pressed="${w.bonusMode === "21"}">+2 and +1</button><button type="button" data-bonusmode="111" aria-pressed="${w.bonusMode === "111"}">+1, +1 and +1</button></div>
          <div class="crsel">${(w.bonusMode === "21" ? ["+2 to", "+1 to"] : ["+1 to", "+1 to", "+1 to"]).map((lab, i) => `<label class="crmini"><span>${lab}</span>${abilSelect(`data-bonus="${i}"`, w.bonus[i] || "", allowed)}</label>`).join("")}
            <button type="button" class="btn small ghost" data-cr="bonussuggest">Suggest</button></div></section>` : "";
      const why = w.why.length ? `<div class="crwhybox" role="status"><b>Why this way:</b><ul>${w.why.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "";
      const tip = (() => {
        if (ABK.some((k) => t[k] == null)) return "";
        if (mod(t[p[0]]) < 2) return `<p class="crwarn">Your ${AN[p[0]]} modifier is ${sg(mod(t[p[0]]))}. A ${w.cls.toLowerCase()} usually wants +2 or +3 there: try moving your best score into it.</p>`;
        if (mod(t.con) < 0) return '<p class="crwarn">A negative Constitution modifier means fewer hit points every level. Most players keep it at +0 or better.</p>';
        return "";
      })();
      return `${top}
        ${w.method === "point" ? `<p class="crpoints"><b>${POINTS - spent}</b> of ${POINTS} points left</p>` : ""}
        <div class="crtablewrap"><table class="crtable"><thead><tr><th>Ability</th><th>${w.method === "point" ? "Score" : "Your number"}</th><th>${w.rules === "2024" ? "Species" : "Race"}</th>${w.rules === "2024" ? "<th>Background</th>" : ""}<th>Total</th><th>Modifier</th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="crsel"><button type="button" class="btn" data-cr="suggest" ${ready ? "" : "disabled"}>Suggest for my ${esc(w.cls.toLowerCase())}</button>${placing ? '<button type="button" class="btn ghost" data-cr="clear">Clear</button>' : '<button type="button" class="btn ghost" data-cr="pbreset">Back to all 8s</button>'}</div>
        ${why}${tip}${bonusUI}`;
    },
    skills() {
      const cs = classSkills(w), have = grantedSkillSet(w), need = bgSkillNeed(w);
      const clsList = skillRank(w, cs.from.filter((s) => !have.has(s) && !w.skillsBg.includes(s)));
      const best = new Set(clsList.slice(0, cs.n));
      return `<p class="crlead">Skills are things you're trained in: add your proficiency bonus (+2 at level 1) to those checks. Skills that use your best abilities are marked with a star.</p>
        ${have.size ? `<p><b>Already yours</b> (from your ${w.rules === "2024" ? "species" : "race"} and background): ${[...have].map((s) => SN[s]).join(", ")}.</p>` : ""}
        <h3>${w.cls} skills: choose ${cs.n} <small>(${w.skillsCls.length} chosen)</small></h3>
        <div class="crchips">${clsList.map((s) => skillChip(s, w.skillsCls.includes(s), "data-skc", best.has(s) ? ' <span class="star" title="Uses one of your best abilities">★</span>' : "")).join("")}</div>
        <button type="button" class="btn small ghost" data-cr="skillsuggest">Suggest</button>
        ${need ? `<h3>${w.bg === "custom" ? `Background skills: choose ${need}` : `Your background's ${bgOverlap(w).map((s) => SN[s]).join(" and ")} ${bgOverlap(w).length > 1 ? "are" : "is"} already yours from your ${w.rules === "2024" ? "species" : "race"}, so choose ${need === 1 ? "another skill" : `${need} other skills`} instead`} <small>(${w.skillsBg.length} chosen)</small></h3>
          <div class="crchips">${skillRank(w, SKILLS.filter((s) => !have.has(s) && !w.skillsCls.includes(s))).map((s) => skillChip(s, w.skillsBg.includes(s), "data-skb")).join("")}</div>` : ""}`;
    },
    feats() {
      const n = freeFeatCount(w), fixed = w.rules === "2024" && bgOf(w) ? featById(bgOf(w).feat) : null;
      const sugg = featSuggestions(w).filter((id) => featPool(w).some((f) => f.id === id));
      const chosen = w.feats.filter((f) => !f.fixed);
      const featCard = (f, why) => card(`data-feat="${f.id}"`, chosen.some((x) => x.fid === f.id), `<b>${esc(f.name)}</b><span>${esc(f.text)}</span>${why ? `<small class="crwhy">${esc(why)}</small>` : ""}`);
      const picker = n ? `<h3>Choose ${n === 1 ? "a feat" : `${n} feats`} <small>(${chosen.length} chosen)</small></h3>
        ${sugg.length ? `<h4>Suggested for a ${esc((raceOf(w)?.name || "").toLowerCase())} ${esc(w.cls.toLowerCase())}</h4><div class="crcards">${sugg.map((id) => featCard(featById(id), WHY_FEAT[slugOf(id)] || "")).join("")}</div>` : ""}
        <button type="button" class="btn small ghost" data-cr="allfeats" aria-expanded="${showAllFeats}">${showAllFeats ? "Hide the full list" : "Show every feat you can take"}</button>
        ${showAllFeats ? `<input type="search" data-featsearch placeholder="Search feats" aria-label="Search feats"><div class="crcards">${featPool(w).filter((f) => !sugg.includes(f.id)).map((f) => featCard(f, "")).join("")}</div>` : ""}` : "";
      const choicesFor = (f, i) => {
        const e = featById(f.fid);
        if (!e?.choices.length) return "";
        return `<div class="crfeatpick"><b>${esc(e.name)}</b>${e.choices.map((ch) => {
          const cur = f.picks?.[ch.key];
          if (ch.kind === "opt") return `<label class="crrow"><span>${esc(ch.label)}</span><select data-fp="${i}" data-k="${ch.key}" data-i="0"><option value="">Choose…</option>${ch.options.map((o) => `<option value="${o.id}" ${cur === o.id ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label>`;
          return `<div class="crrow"><span>${esc(ch.label)}</span><div class="crsel">${Array.from({ length: ch.count }, (_, j) => ch.kind === "abil"
            ? abilSelect(`data-fp="${i}" data-k="${ch.key}" data-i="${j}"`, asList(cur)[j] || "", ch.from) : skillSelect(`data-fp="${i}" data-k="${ch.key}" data-i="${j}"`, asList(cur)[j] || "", ch.from)).join("")}
            ${ch.kind === "abil" ? `<button type="button" class="btn small ghost" data-cr="featsuggest" data-fi="${i}" data-k="${ch.key}">Suggest</button>` : ""}</div></div>`;
        }).join("")}</div>`;
      };
      const later = laterSuggestions(w).map(featById).filter(Boolean);
      const intro = w.rules === "2024"
        ? `<p class="crlead">Feats are special talents. In the 2024 rules everyone starts with one <i>origin feat</i> from their background${w.race === "s24-human" ? ", and a human gets a second one of their choice (Versatile)" : ""}. At levels 4, 8, 12 and 16 you choose between raising your ability scores and a new feat.</p>`
        : `<p class="crlead">Feats are special talents. In the 2014 rules they're optional (ask your DM): at levels 4, 8, 12 and 16 you can take a feat instead of raising your ability scores. ${n ? `As a ${esc(raceOf(w)?.name || "")}, you also get one now.` : `A ${esc(raceOf(w)?.name || "character")} doesn't get one at level 1 (a Variant Human or Custom Lineage does), so there's nothing to choose yet.`}</p>`;
      return `${intro}
        ${fixed ? `<section class="crdetail"><h3>From your background: ${esc(fixed.name)}</h3><p>${esc(fixed.text)}</p>${WHY_FEAT[slugOf(fixed.id)] ? `<p class="crwhy">${esc(WHY_FEAT[slugOf(fixed.id)])}</p>` : ""}</section>` : ""}
        ${picker}
        ${w.feats.map((f, i) => choicesFor(f, i)).join("")}
        ${later.length ? `<section class="crdetail"><h3>Looking ahead: feats to aim for later</h3><p class="hint">When you reach level 4 these suit a ${esc(w.cls.toLowerCase())}${w.style ? ` who fights this way` : ""}. Nothing to choose now.</p>
          <ul class="crlater">${later.map((f) => `<li><b>${esc(f.name)}.</b> ${esc(WHY_FEAT[slugOf(f.id)] || f.text)}</li>`).join("")}</ul></section>` : ""}`;
    },
    done() {
      const t = totals(w, true), e = raceOf(w), g = guide(w), have = grantedSkillSet(w);
      const allSkills = [...new Set([...have, ...w.skillsCls, ...w.skillsBg])];
      const draftChar = { abilities: Object.fromEntries(ABK.map((k) => [k, t[k] ?? 10])) };
      const hp = (classInfo(w.cls)?.first || dieOf(w.cls)) + mod(draftChar.abilities.con) + (e?.hp || 0) + (w.feats.some((f) => /-tough$/.test(f.fid)) ? 2 : 0);
      const names = w.rules === "2024" ? BACKGROUNDS["2024"].map((b) => b.name) : BACKGROUNDS["2014"].map((b) => b.name);
      return `<p class="crlead">Here's your character. Give your background a name if you like, choose an alignment, and press <b>Make my character</b> to fill in your sheet.</p>
        <div class="crsummary">
          <div><h3>${esc(name() || "Your character")}</h3><p>Level 1 ${esc(e?.name || "")} ${esc(w.cls)}${w.bg ? `, ${esc(w.bg === "custom" ? w.bgName || "own background" : w.bg)}` : ""}</p>
            <ul class="crfacts"><li><b>Hit points:</b> about ${Math.max(1, hp)}</li><li><b>Hit die:</b> d${dieOf(w.cls)}</li><li><b>Saving throws:</b> ${g.saves.map((k) => AN[k]).join(", ")}</li>
              ${g.cast ? `<li><b>Spellcasting:</b> ${AN[g.cast]} (spell save DC ${8 + 2 + mod(t[g.cast])}, attack ${sg(2 + mod(t[g.cast]))})</li>` : ""}
              <li><b>Skills:</b> ${allSkills.map((s) => SN[s]).join(", ") || "none"}</li><li><b>Feats:</b> ${[...(w.rules === "2024" && bgOf(w) ? [featById(bgOf(w).feat)?.name] : []), ...w.feats.filter((f) => !f.fixed).map((f) => featById(f.fid)?.name)].filter(Boolean).join(", ") || "none yet"}</li></ul></div>
          <div class="crscoreboxes">${ABK.map((k) => `<div class="crscore ${prioClass(k)}"><small>${SHORT[k]}</small><b>${t[k] ?? "—"}</b><span>${t[k] == null ? "" : sg(mod(t[k]))}</span></div>`).join("")}</div>
        </div>
        <div class="crrow2">
          <label class="crrow"><span>Background name</span><input type="text" data-bgname maxlength="40" list="crbgnames" value="${esc(w.bgName || (w.bg !== "custom" ? w.bg : ""))}"><datalist id="crbgnames">${names.map((n) => `<option value="${esc(n)}">`).join("")}</datalist></label>
          <label class="crrow"><span>Alignment</span><select data-align><option value="">Leave blank</option>${["Lawful good", "Neutral good", "Chaotic good", "Lawful neutral", "Neutral", "Chaotic neutral", "Lawful evil", "Neutral evil", "Chaotic evil"].map((a) => `<option ${w.align === a ? "selected" : ""}>${a}</option>`).join("")}</select></label>
        </div>
        <h3>After this</h3>
        <ul class="crhow"><li>${g.cast || w.cls === "Paladin" || w.cls === "Ranger" ? "Choose your spells on the Spells tab (ask your DM which list to use)." : "Your class features are listed on your sheet."}</li>
          <li>Pick your starting equipment from the item library on your sheet.</li><li>Your subclass comes at level ${["Cleric", "Sorcerer", "Warlock"].includes(w.cls) && w.rules === "2014" ? 1 : ["Druid", "Wizard"].includes(w.cls) && w.rules === "2014" ? 2 : 3}: you'll find it on your sheet.</li>
          <li>Write a little about who they are under Personality and backstory.</li>${w.method === "roll" ? "<li>Your rolls are saved in a note, so your DM can see them.</li>" : ""}</ul>`;
    },
  };

  /* ----- drawing ----- */
  const available = (i) => STEPS.slice(0, i).every((s) => !stepProblem(w, s.id));
  function draw(focus = true) {
    const st = STEPS[w.step];
    $("[data-steps]").innerHTML = STEPS.map((s, i) => `<li class="${i === w.step ? "on" : i < w.step ? "past" : ""}"><button type="button" data-goto="${i}" ${available(i) ? "" : "disabled"} ${i === w.step ? 'aria-current="step"' : ""}>${i + 1}. ${s.id === "race" && w.rules === "2024" ? "Species" : s.label}</button></li>`).join("");
    body.innerHTML = pages[st.id]();
    const prob = stepProblem(w, st.id);
    $("[data-msg]").textContent = prob || "";
    const last = w.step === STEPS.length - 1;
    $("[data-cr=next]").textContent = last ? "Make my character" : `Next: ${STEPS[w.step + 1].id === "race" && w.rules === "2024" ? "Species" : STEPS[w.step + 1].label}`;
    $("[data-cr=next]").disabled = !!prob;
    $("[data-cr=back]").disabled = w.step === 0;
    keep();
    if (focus) body.scrollTop = 0;
  }
  const redraw = () => { const y = body.scrollTop; draw(false); body.scrollTop = y; };
  /* After choosing a class, race or background, bring its details into view (on a phone they're below the list). */
  const showDetail = () => { const el = body.querySelector(".crdetail"); if (el) el.scrollIntoView({ block: "nearest", behavior: "smooth" }); };

  /* ----- actions ----- */
  function setFeatsFor2024() {
    // a 2024 background's own feat sits first, fixed; changing the background swaps it
    w.feats = w.feats.filter((f) => !f.fixed);
    const b = bgOf(w);
    if (w.rules === "2024" && b) w.feats.unshift({ fid: b.feat, picks: {}, fixed: true });
    const n = freeFeatCount(w);
    let free = w.feats.filter((f) => !f.fixed);
    if (free.length > n) { const keepIds = new Set(free.slice(0, n)); w.feats = w.feats.filter((f) => f.fixed || keepIds.has(f)); }
  }
  function onClick(e) {
    const b = e.target.closest("button");
    if (!b || !dlg.contains(b)) return;
    const d = b.dataset;
    if (d.cr === "close") { dlg.close(); return; }
    if (d.cr === "back") { if (w.step > 0) { w.step--; draw(); } return; }
    if (d.cr === "next") {
      if (stepProblem(w, STEPS[w.step].id)) return;
      if (w.step < STEPS.length - 1) { w.step++; if (STEPS[w.step].id === "feats") setFeatsFor2024(); draw(); body.focus(); return; }
      finish(); return;
    }
    if (d.goto != null) { w.step = Number(d.goto); if (STEPS[w.step].id === "feats") setFeatsFor2024(); draw(); return; }
    if (d.rules) { if (w.rules !== d.rules) { const keepCls = w.cls, keepStyle = w.style; w = { ...blankDraft(), rules: d.rules, cls: keepCls, style: keepStyle, step: w.step }; } redraw(); return; }
    if (d.cls) { if (w.cls !== d.cls) { w.cls = d.cls; w.style = ""; w.skillsCls = []; w.why = []; w.feats = w.feats.filter((f) => f.fixed); } redraw(); showDetail(); return; }
    if (d.style) { w.style = d.style; w.why = []; redraw(); return; }
    if (d.race) { if (w.race !== d.race) { w.race = d.race; w.racePicks = {}; w.skillsBg = []; w.skillsCls = w.skillsCls.filter((s) => !grantedSkillSet(w).has(s)); w.feats = w.feats.filter((f) => f.fixed); } redraw(); showDetail(); return; }
    if (d.bg) { if (w.bg !== d.bg) { w.bg = d.bg; w.bonus = []; w.skillsBg = []; w.bgName = d.bg === "custom" ? "" : d.bg; w.skillsCls = w.skillsCls.filter((s) => !(bgOf(w)?.skills || []).includes(s)); setFeatsFor2024(); } redraw(); showDetail(); return; }
    if (d.method) { if (w.method !== d.method) { w.method = d.method; w.why = []; ABK.forEach((k) => { w.assign[k] = -1; }); } redraw(); return; }
    if (d.cr === "roll") {
      if (w.rolls.length >= 6) return;
      const dice = [rand(6), rand(6), rand(6), rand(6)].sort((x, y) => y - x);
      w.rolls.push({ v: dice[0] + dice[1] + dice[2], dice });
      if (!w.sets) w.sets = 1;
      redraw(); return;
    }
    if (d.cr === "reroll") {
      if (!rerollArmed) { rerollArmed = true; redraw(); return; }
      rerollArmed = false;
      w.history.push(w.rolls.map((r) => r.v));
      w.rolls = []; w.sets += 1; w.why = []; ABK.forEach((k) => { w.assign[k] = -1; });
      redraw(); return;
    }
    if (d.cr === "suggest") {
      const p = prioOf(w);
      let vals = w.method === "point" ? ARRAY : pool(w);
      if (w.rules === "2024" && w.bonus.filter(Boolean).length < (w.bonusMode === "21" ? 2 : 3)) { w.bonus = suggestBonus({ ...w, method: "array", assign: Object.fromEntries(ABK.map((k, i) => [k, i])) }); }
      const bonus = { ...raceAsi(w) }; for (const [k, n] of Object.entries(bgAsi(w))) bonus[k] = (bonus[k] || 0) + n;
      const a = suggestAssign(vals, p, bonus);
      if (w.method === "point") for (const k of ABK) w.point[k] = ARRAY[a[k]]; else w.assign = a;
      const sc = (k) => (w.method === "point" ? w.point[k] : vals[a[k]]);
      const tot = (k) => Math.min(20, sc(k) + (bonus[k] || 0)), g = guide(w), [p0, p1] = p;
      const lowest = ABK.reduce((lo, k) => (sc(k) < sc(lo) ? k : lo), "str");
      const evened = w.rules === "2014" && ABK.filter((k) => sc(k) % 2 === 1 && (bonus[k] || 0) % 2 === 1);
      w.why = [
        `${AN[p0]} ends up at ${tot(p0)} (${sg(mod(tot(p0)))}), your best: it's ${g.why[p0] || "what your class uses most"}.`,
        `${AN[p1]} ends up at ${tot(p1)} (${sg(mod(tot(p1)))}): ${g.why[p1] || "your class leans on it too"}.`,
        ...(p0 !== "con" && p1 !== "con" ? [`Constitution ends up at ${tot("con")} (${sg(mod(tot("con")))}): it gives hit points to every character.`] : []),
        `The lowest number (${sc(lowest)}) goes in ${AN[lowest]}, which a ${w.cls.toLowerCase()} needs least.`,
        ...(evened && evened.length ? [`Your ${evened.map((k) => sc(k)).join(" and ")} went into ${evened.map((k) => AN[k]).join(" and ")}, where your race's +1 makes ${evened.length > 1 ? "them" : "it"} even: only even numbers raise a modifier.`] : []),
      ];
      redraw(); return;
    }
    if (d.cr === "clear") { ABK.forEach((k) => { w.assign[k] = -1; }); w.why = []; redraw(); return; }
    if (d.cr === "pbreset") { ABK.forEach((k) => { w.point[k] = 8; }); w.why = []; redraw(); return; }
    if (d.pb) {
      const k = d.pb, n = w.point[k] + Number(d.d);
      if (n < 8 || n > 15) return;
      const spent = ABK.reduce((s, x) => s + POINT_COST[x === k ? n : w.point[x]], 0);
      if (spent > POINTS) { $("[data-msg]").textContent = `Not enough points left to raise ${AN[k]}.`; return; }
      w.point[k] = n; w.why = []; redraw(); return;
    }
    if (d.bonusmode) { w.bonusMode = d.bonusmode; w.bonus = []; redraw(); return; }
    if (d.cr === "bonussuggest") { w.bonus = suggestBonus(w); redraw(); return; }
    if (d.cr === "bgabilsuggest") { w.bgCustom.abil = prioOf(w).slice(0, 3); redraw(); return; }
    if (d.flexmode) { const cur = asList(w.racePicks.asi); w.racePicks.asi = [d.flexmode, ...(cur[0] === d.flexmode ? cur.slice(1) : [])]; redraw(); return; }
    if (d.cr === "racesuggest") {
      const e2 = raceOf(w), ch = e2?.choices.find((x) => x.key === d.k);
      if (!ch) return;
      if (ch.kind === "flex") {   // +2 where the class needs it most, +1 to the next (or the three it needs most)
        const p = prioOf(w), mode = asList(w.racePicks[ch.key])[0] === "111" ? "111" : "21";
        w.racePicks[ch.key] = [mode, ...p.slice(0, mode === "21" ? 2 : 3)];
        redraw(); return;
      }
      const fixed = e2.asi || {};
      w.racePicks[ch.key] = prioOf(w).filter((k) => !ch.not.includes(k) && !fixed[k]).slice(0, ch.count);
      redraw(); return;
    }
    if (d.skc) { const s = d.skc, n = classSkills(w).n; if (w.skillsCls.includes(s)) w.skillsCls = w.skillsCls.filter((x) => x !== s); else if (w.skillsCls.length < n) w.skillsCls.push(s); else $("[data-msg]").textContent = `That's ${n} already: tap one to unpick it first.`; redraw(); return; }
    if (d.skb) { const s = d.skb, n = bgSkillNeed(w); if (w.skillsBg.includes(s)) w.skillsBg = w.skillsBg.filter((x) => x !== s); else if (w.skillsBg.length < n) w.skillsBg.push(s); redraw(); return; }
    if (d.cr === "skillsuggest") {
      const cs = classSkills(w), have = grantedSkillSet(w);
      w.skillsCls = skillRank(w, cs.from.filter((s) => !have.has(s) && !w.skillsBg.includes(s))).slice(0, cs.n);
      redraw(); return;
    }
    if (d.feat) {
      const n = freeFeatCount(w), free = w.feats.filter((f) => !f.fixed), i = w.feats.findIndex((f) => !f.fixed && f.fid === d.feat);
      if (i < 0 && w.feats.some((f) => f.fixed && f.fid === d.feat) && !featById(d.feat)?.repeat) { $("[data-msg]").textContent = `You already have ${featById(d.feat).name} from your background.`; return; }
      if (i >= 0) w.feats.splice(i, 1);
      else if (free.length < n) w.feats.push({ fid: d.feat, picks: {} });
      else if (n === 1) { w.feats = w.feats.filter((f) => f.fixed); w.feats.push({ fid: d.feat, picks: {} }); }
      else $("[data-msg]").textContent = `That's ${n} feats already: tap one to unpick it first.`;
      redraw(); return;
    }
    if (d.cr === "allfeats") { showAllFeats = !showAllFeats; redraw(); return; }
    if (d.cr === "featsuggest") {
      const f = w.feats[Number(d.fi)], ch = featById(f?.fid)?.choices.find((x) => x.key === d.k);
      if (!ch) return;
      const t = totals(w), order = prioOf(w).filter((k) => ch.from.includes(k));
      const pick = order.find((k) => t[k] != null && t[k] % 2 === 1 && t[k] < 20) || order[0];   // an odd score becomes even: a better modifier
      f.picks = { ...(f.picks || {}), [ch.key]: Array.from({ length: ch.count }, () => pick) };
      redraw(); return;
    }
  }
  function onChange(e) {
    const el = e.target, d = el.dataset;
    if (d.rp) {
      const e2 = raceOf(w), ch = e2?.choices.find((x) => x.key === d.rp);
      if (!ch) return;
      if (ch.kind === "opt") w.racePicks[ch.key] = el.value;
      else { const cur = asList(w.racePicks[ch.key]).slice(0, ch.count); while (cur.length < ch.count) cur.push(""); cur[Number(d.i)] = el.value; w.racePicks[ch.key] = cur; }
      if (ch.kind === "skill") { w.skillsBg = []; w.skillsCls = w.skillsCls.filter((x) => !grantedSkillSet(w).has(x)); }
      redraw(); return;
    }
    if (d.assign) {
      const k = d.assign, v = Number(el.value), prev = w.assign[k];
      const other = ABK.find((x) => x !== k && w.assign[x] === v && v >= 0);
      if (other) w.assign[other] = prev;   // the number was somewhere else: they swap
      w.assign[k] = v; w.why = [];
      redraw(); return;
    }
    if (d.bonus != null && el.tagName === "SELECT") { const b = w.bonus.slice(); b[Number(d.bonus)] = el.value; w.bonus = b; redraw(); return; }
    if (d.bgabil != null) { const a = w.bgCustom.abil.slice(); a[Number(d.bgabil)] = el.value; w.bgCustom.abil = a; w.bonus = []; redraw(); return; }
    if (d.fp != null) {
      const f = w.feats[Number(d.fp)], ch = featById(f?.fid)?.choices.find((x) => x.key === d.k);
      if (!ch) return;
      f.picks ||= {};
      if (ch.kind === "opt") f.picks[ch.key] = el.value;
      else { const cur = asList(f.picks[ch.key]).slice(0, ch.count); while (cur.length < ch.count) cur.push(""); cur[Number(d.i)] = el.value; f.picks[ch.key] = cur; }
      redraw(); return;
    }
    if (d.align != null && el.tagName === "SELECT") { w.align = el.value; keep(); return; }
  }
  function onInput(e) {
    const el = e.target;
    if (el.matches("[data-bgname]")) { w.bgName = el.value.slice(0, 40); keep(); $("[data-msg]").textContent = stepProblem(w, STEPS[w.step].id) || ""; return; }
    if (el.matches("[data-racesearch]")) { const q = el.value.trim().toLowerCase(); dlg.querySelectorAll("[data-race]").forEach((c) => { c.hidden = !!q && !c.dataset.name.includes(q); }); return; }
    if (el.matches("[data-featsearch]")) { const q = el.value.trim().toLowerCase(); dlg.querySelectorAll("[data-feat]").forEach((c) => { c.hidden = !!q && !c.textContent.toLowerCase().includes(q); }); }
  }
  function finish() {
    for (const s of STEPS) { const p = stepProblem(w, s.id); if (p) { w.step = STEPS.indexOf(s); draw(); $("[data-msg]").textContent = p; return; } }
    store.mutate((d) => applyDraft(d, charOf(d), w, { hpPlan }));
    forget();
    dlg.close();
    onDone?.(`${name() || "Your character"} is ready: a level 1 ${raceOf(w)?.name || ""} ${w.cls}. Next, choose equipment${guide(w).cast ? " and spells" : ""}.`);
  }
  dlg.addEventListener("click", onClick);
  dlg.addEventListener("change", onChange);
  dlg.addEventListener("input", onInput);
  dlg.addEventListener("close", () => dlg.remove());
  draw();
  dlg.showModal();
  body.focus();
  return dlg;
}

/* The first question, when a new character is being made: step by step, or straight to a blank sheet. Resolves "guided",
   "blank", or null (cancelled). */
export function askHowToCreate(doc = document) {
  return new Promise((resolve) => {
    const dlg = doc.createElement("dialog");
    dlg.className = "crask";
    dlg.innerHTML = `<h2>How would you like to make your character?</h2>
      <div class="crcards two">
        <button type="button" class="crcard" data-how="guided"><b>Step by step, with help</b><span>We'll walk you through class, race, background, ability scores (rolled or not), skills and feats, explain each one, and suggest what suits your character. Best if you're new, or want a hand.</span></button>
        <button type="button" class="crcard" data-how="blank"><b>On my own</b><span>Go straight to a blank character sheet and fill it in yourself. You can still start the step-by-step guide from the sheet.</span></button>
      </div>
      <div class="dlg-actions"><button type="button" class="btn" data-how="">Cancel</button></div>`;
    doc.body.appendChild(dlg);
    let answer = null;
    dlg.addEventListener("click", (e) => { const b = e.target.closest("[data-how]"); if (!b) return; answer = b.dataset.how || null; dlg.close(); });
    dlg.addEventListener("close", () => { dlg.remove(); resolve(answer); });
    dlg.showModal();
    dlg.querySelector('[data-how="guided"]').focus();
  });
}
