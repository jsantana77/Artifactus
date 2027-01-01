/* Class features: what each class gets at each level (the 2014 Player's Handbook, and the Artificer), the resources they spend
   (Rage, Ki, Channel Divinity...), and the effects the app applies by itself. Short summaries in plain words, not the books' text.
   Nothing here touches a page and it needs no other rules module, so the server and the other rules files can all use it.

   A character keeps what it has spent, and whether it is raging: char.cls = { used: { rage: 1, ki: 3 }, raging: false }. */
import { classNamed, subclassNamed } from "./subclasses.js";
import { classList } from "./multiclass.js";
import { styleIds } from "./styles.js";

const RAW = `
# Artificer
1 Magical Tinkering: Give a tiny object a light, a recorded message, a smell or sound, or a picture.
1 Spellcasting: Artificer spells with Intelligence, cast through your tools.
2 Infuse Item: Turn ordinary items into magic ones with your infusions.
3 Artificer Specialist: Your specialty (subclass).
3 The Right Tool for the Job: Make a set of artisan's tools in an hour.
6 Tool Expertise: Double proficiency with tools you're proficient in.
7 Flash of Genius: Use your reaction to add your Intelligence modifier to a check or save near you.
10 Magic Item Adept: Attune to four items, and craft common and uncommon items faster.
11 Spell-Storing Item: Store a spell in an item for others to use.
14 Magic Item Savant: Attune to five items, and ignore requirements.
18 Magic Item Master: Attune to six items.
20 Soul of Artifice: +1 to saves per attuned item, and cheat death by giving up an infusion.

# Barbarian
1 *Rage: Bonus action: rage for a minute. Extra damage with Strength melee attacks, resistance to bludgeoning, piercing and slashing, advantage on Strength checks and saves.
1 *Unarmored Defense: Without armor your AC is 10 + Dexterity + Constitution (a shield still adds).
2 Reckless Attack: Attack with advantage on Strength melee attacks this turn, but attacks against you have advantage too.
2 Danger Sense: Advantage on Dexterity saves against effects you can see.
3 Primal Path: Your path (subclass).
4 Ability Score Improvement: Raise ability scores, or take a feat (also at 8, 12, 16 and 19).
5 Extra Attack: Attack twice when you take the Attack action.
5 *Fast Movement: +10 ft speed without heavy armor.
7 Feral Instinct: Advantage on initiative, and you can act when surprised if you rage.
9 Brutal Critical: One extra weapon damage die on a critical hit (two at 13th, three at 17th).
11 Relentless Rage: When raging, drop to 1 hit point instead of 0 on a Constitution save (DC rises each time).
15 Persistent Rage: Your rage only ends early if you fall unconscious or choose to.
18 Indomitable Might: A Strength check below your Strength score uses the score instead.
20 *Primal Champion: Strength and Constitution rise by 4, to a maximum of 24.

# Bard
1 Spellcasting: Bard spells with Charisma.
1 Bardic Inspiration: Bonus action: give a creature a die to add to one attack, check or save (Charisma-modifier times per long rest).
2 *Jack of All Trades: Add half your proficiency bonus to checks you aren't proficient in, initiative included.
2 Song of Rest: Allies who spend hit dice on a short rest regain extra hit points.
3 Bard College: Your college (subclass).
3 Expertise: Double proficiency in two skills (two more at 10th).
4 Ability Score Improvement: Raise ability scores, or take a feat (also at 8, 12, 16 and 19).
5 Font of Inspiration: Bardic Inspiration comes back on a short rest too; the die grows as you level.
6 Countercharm: Allies near you have advantage against being frightened or charmed.
10 Magical Secrets: Learn two spells from any class (more at 14th and 18th).
20 Superior Inspiration: Regain one Bardic Inspiration when you roll initiative with none.

# Cleric
1 Spellcasting: Cleric spells with Wisdom, prepared each day.
1 Divine Domain: Your domain (subclass), with its spells always prepared.
2 Channel Divinity: Turn Undead and your domain's power (once per rest; twice at 6th, three times at 18th).
4 Ability Score Improvement: Raise ability scores, or take a feat (also at 8, 12, 16 and 19).
5 Destroy Undead: Weak undead that fail against Turn Undead are destroyed.
10 Divine Intervention: Call on your god for help; the chance grows with your level.

# Druid
1 Druidic: The secret language of druids.
1 Spellcasting: Druid spells with Wisdom, prepared each day.
2 Wild Shape: Turn into a beast you've seen, twice per short rest.
2 Druid Circle: Your circle (subclass).
4 Ability Score Improvement: Raise ability scores, or take a feat (also at 8, 12, 16 and 19).
18 Timeless Body: You age very slowly.
18 Beast Spells: Cast many spells while in beast form.
20 Archdruid: Wild Shape as often as you like.

# Fighter
1 Fighting Style: A fighting style (Archery, Defense, Dueling and others).
1 Second Wind: Bonus action: regain 1d10 + your fighter level hit points, once per short rest.
2 Action Surge: Take one more action on your turn, once per short rest (twice at 17th).
3 Martial Archetype: Your archetype (subclass).
4 Ability Score Improvement: Raise ability scores, or take a feat (also at 6, 8, 12, 14, 16 and 19).
5 Extra Attack: Attack twice when you take the Attack action (three times at 11th, four at 20th).
9 Indomitable: Reroll a failed saving throw, once per long rest (twice at 13th, three times at 17th).

# Monk
1 *Unarmored Defense: Without armor or a shield your AC is 10 + Dexterity + Wisdom.
1 Martial Arts: Use Dexterity for unarmed strikes and monk weapons, a martial arts die for damage, and an unarmed strike as a bonus action.
2 Ki: Ki points equal to your monk level, back on a short rest: Flurry of Blows, Patient Defense, Step of the Wind.
2 *Unarmored Movement: Faster without armor or a shield (+10 ft, more as you level).
3 Monastic Tradition: Your tradition (subclass).
3 Deflect Missiles: Use your reaction to reduce damage from a ranged weapon, and maybe throw it back.
4 Ability Score Improvement: Raise ability scores, or take a feat (also at 8, 12, 16 and 19).
4 Slow Fall: Use your reaction to reduce falling damage.
5 Extra Attack: Attack twice when you take the Attack action.
5 Stunning Strike: Spend 1 ki when you hit to stun the target (Constitution save).
6 Ki-Empowered Strikes: Your unarmed strikes count as magical.
7 Evasion: Dexterity saves for half damage deal none, and failures deal half.
7 Stillness of Mind: End being charmed or frightened as an action.
10 Purity of Body: Immune to disease and poison.
13 Tongue of the Sun and Moon: Understand and be understood in any language.
14 *Diamond Soul: Proficiency in all saving throws; spend 1 ki to reroll a failed save.
15 Timeless Body: You age slowly and need no food or water.
18 Empty Body: Spend ki to turn invisible and resistant, or cast Astral Projection.
20 Perfect Self: Regain 4 ki when you roll initiative with none.

# Paladin
1 Divine Sense: Sense celestials, fiends and undead nearby (1 + Charisma modifier times per long rest).
1 Lay on Hands: A pool of healing (five times your level) to spend by touch, refilled each long rest.
2 Fighting Style: A fighting style (Defense, Dueling and others).
2 Spellcasting: Paladin spells with Charisma.
2 Divine Smite: When you hit with a melee weapon, spend a spell slot for 2d8 radiant damage, +1d8 per slot level above 1st (up to 5d8; +1d8 against undead and fiends).
3 Divine Health: Immune to disease.
3 Sacred Oath: Your oath (subclass).
4 Ability Score Improvement: Raise ability scores, or take a feat (also at 8, 12, 16 and 19).
5 Extra Attack: Attack twice when you take the Attack action.
6 *Aura of Protection: You and allies within 10 ft add your Charisma modifier (at least +1) to saving throws.
10 Aura of Courage: You and allies near you can't be frightened.
11 *Improved Divine Smite: Your melee weapon hits deal an extra 1d8 radiant damage.
14 Cleansing Touch: End a spell on a creature by touch (Charisma-modifier times per long rest).
18 Aura Improvements: Your auras reach 30 ft.

# Ranger
1 Favored Enemy: Advantage tracking and recalling lore about your chosen kinds of creature.
1 Natural Explorer: Travel and track easily in your favored terrain.
2 Fighting Style: A fighting style (Archery, Defense, Dueling or Two-Weapon Fighting).
2 Spellcasting: Ranger spells with Wisdom.
3 Ranger Archetype: Your archetype (subclass).
3 Primeval Awareness: Spend a spell slot to sense certain creatures for a while.
4 Ability Score Improvement: Raise ability scores, or take a feat (also at 8, 12, 16 and 19).
5 Extra Attack: Attack twice when you take the Attack action.
8 Land's Stride: Ignore nonmagical difficult terrain and harmful plants.
10 Hide in Plain Sight: Camouflage yourself to hide while still.
14 Vanish: Hide as a bonus action, and you can't be tracked by mundane means.
18 Feral Senses: Sense creatures you can't see nearby.
20 Foe Slayer: Add your Wisdom modifier to an attack or damage roll against a favored enemy, once per turn.

# Rogue
1 Expertise: Double proficiency in two skills (two more at 6th).
1 Sneak Attack: Once per turn, extra damage with a finesse or ranged weapon when you have advantage or an ally is next to the target.
1 Thieves' Cant: The secret language of thieves.
2 Cunning Action: Dash, Disengage or Hide as a bonus action.
3 Roguish Archetype: Your archetype (subclass).
4 Ability Score Improvement: Raise ability scores, or take a feat (also at 8, 10, 12, 16 and 19).
5 Uncanny Dodge: Use your reaction to halve the damage of an attack you can see.
7 Evasion: Dexterity saves for half damage deal none, and failures deal half.
11 Reliable Talent: A d20 roll of 9 or lower counts as 10 on checks you're proficient in.
14 Blindsense: Sense hidden or invisible creatures within 10 ft.
15 *Slippery Mind: Proficiency in Wisdom saving throws.
18 Elusive: No attack roll has advantage against you while you aren't incapacitated.
20 Stroke of Luck: Turn a miss into a hit or a failed check into a 20, once per short rest.

# Sorcerer
1 Spellcasting: Sorcerer spells with Charisma.
1 Sorcerous Origin: Your origin (subclass).
2 Font of Magic: Sorcery points equal to your level, traded for spell slots and back.
3 Metamagic: Twist your spells with Metamagic options (more at 10th and 17th).
4 Ability Score Improvement: Raise ability scores, or take a feat (also at 8, 12, 16 and 19).
20 Sorcerous Restoration: Regain 4 sorcery points on a short rest.

# Warlock
1 Otherworldly Patron: Your patron (subclass).
1 Pact Magic: A few spell slots, always cast at their highest level, back on a short rest.
2 Eldritch Invocations: Invocations that add powers (more as you level).
3 Pact Boon: Pact of the Chain, the Blade or the Tome.
4 Ability Score Improvement: Raise ability scores, or take a feat (also at 8, 12, 16 and 19).
11 Mystic Arcanum: One 6th-level spell once per long rest (7th at 13th, 8th at 15th, 9th at 17th).
20 Eldritch Master: Regain your Pact Magic slots by pleading with your patron, once per long rest.

# Wizard
1 Spellcasting: Wizard spells with Intelligence, from your spellbook.
1 Arcane Recovery: Once a day on a short rest, regain spell slots totaling up to half your wizard level.
2 Arcane Tradition: Your tradition (subclass).
4 Ability Score Improvement: Raise ability scores, or take a feat (also at 8, 12, 16 and 19).
18 Spell Mastery: Cast a 1st- and a 2nd-level spell at will.
20 Signature Spells: Two 3rd-level spells always prepared, each cast once per rest without a slot.
`;

/* { Class: [[level, name, summary, auto], ...] } */
export const CLASS_FEATURES = (() => {
  const out = {};
  let cls = "";
  for (const raw of RAW.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("# ")) { cls = line.slice(2).trim(); out[cls] = []; continue; }
    const m = line.match(/^(\d+) (\*?)([^:]+?): (.+)$/);
    if (m) out[cls].push([Number(m[1]), m[3].trim(), m[4].trim(), m[2] === "*"]);
  }
  return out;
})();

const lvOf = (c) => Math.max(1, Math.min(20, Number(c?.info?.level) || 1));
export const classOf = (c) => classNamed(c?.info?.class);
const modOf = (s) => Math.floor(((Number(s) || 10) - 10) / 2);
const step = (lv, table) => { let v = 0; for (const [at, n] of table) if (lv >= at) v = n; return v; };
export const rageDamage = (lv) => (lv >= 16 ? 4 : lv >= 9 ? 3 : 2);
export const sneakDice = (lv) => `${Math.ceil(lv / 2)}d6`;
export const martialDie = (lv) => (lv >= 17 ? "d10" : lv >= 11 ? "d8" : lv >= 5 ? "d6" : "d4");
export const inspirationDie = (lv) => (lv >= 15 ? "d12" : lv >= 10 ? "d10" : lv >= 5 ? "d8" : "d6");

/* The resources a character spends, with how many it has, from every class it has (each at its own level). Two classes giving the
   same thing (Channel Divinity from a cleric and a paladin) give the better one. `ab` is its ability scores (with race and feats). */
export function classResources(c, ab = c?.abilities || {}) {
  const used = c?.cls?.used || {}, r = [], seen = new Map();
  const add = (key, label, max, per, extra = {}) => {
    if (!(max > 0)) return;
    const o = { key, label, max, per, used: Math.min(max, Math.max(0, Number(used[key]) || 0)), ...extra };
    const prev = seen.get(key);
    if (prev) { if (max > prev.max) Object.assign(prev, o); return; }
    seen.set(key, o);
    r.push(o);
  };
  const cha = Math.max(1, modOf(ab.cha)), int = Math.max(1, modOf(ab.int));
  for (const { cls, sub, level: lv } of classList(c)) {
    if (cls === "Barbarian") add("rage", "Rage", lv >= 20 ? 99 : step(lv, [[1, 2], [3, 3], [6, 4], [12, 5], [17, 6]]), "long", { unlimited: lv >= 20 });
    if (cls === "Bard") add("bardic", `Bardic Inspiration (${inspirationDie(lv)})`, cha, lv >= 5 ? "short" : "long");
    if (cls === "Cleric") add("channel", "Channel Divinity", step(lv, [[2, 1], [6, 2], [18, 3]]), "short");
    if (cls === "Paladin") { add("channel", "Channel Divinity", lv >= 3 ? 1 : 0, "short"); add("sense", "Divine Sense", Math.max(1, 1 + modOf(ab.cha)), "long"); add("hands", "Lay on Hands", 5 * lv, "long", { pool: true }); add("cleanse", "Cleansing Touch", lv >= 14 ? cha : 0, "long"); }
    if (cls === "Druid") add("wild", "Wild Shape", lv >= 20 ? 99 : lv >= 2 ? 2 : 0, "short", { unlimited: lv >= 20 });
    if (cls === "Fighter") { add("wind", "Second Wind", 1, "short"); add("surge", "Action Surge", step(lv, [[2, 1], [17, 2]]), "short"); add("indom", "Indomitable", step(lv, [[9, 1], [13, 2], [17, 3]]), "long"); }
    if (cls === "Fighter" && sub === "Battle Master") add("sup", `Superiority dice (${lv >= 18 ? "d12" : lv >= 10 ? "d10" : "d8"})`, step(lv, [[3, 4], [7, 5], [15, 6]]), "short");
    if (cls === "Monk") add("ki", "Ki points", lv >= 2 ? lv : 0, "short", { pool: true });
    if (cls === "Sorcerer") add("sorc", "Sorcery points", lv >= 2 ? lv : 0, "long", { pool: true });
    if (cls === "Sorcerer" && /wild magic/i.test(sub || "")) add("tides", "Tides of Chaos", 1, "long");   // (a surge gives it back: surge.js)
    if (cls === "Wizard") add("recover", "Arcane Recovery", 1, "long");
    if (cls === "Artificer") add("genius", "Flash of Genius", lv >= 7 ? int : 0, "long");
    if (cls === "Rogue") add("luck", "Stroke of Luck", lv >= 20 ? 1 : 0, "short");
  }
  if (styleIds(c).has("technique")) {   // the Superior Technique fighting style: one superiority die (a d6), added to a Battle Master's
    const sup = r.find((x) => x.key === "sup");
    if (sup) { sup.max += 1; sup.label += " (+1 from Superior Technique)"; sup.used = Math.min(sup.max, Math.max(0, Number(used.sup) || 0)); }
    else add("sup", "Superiority die (d6, Superior Technique)", 1, "short");
  }
  return r;
}

/* What the classes do to numbers the app works out, each at its own level. Ability-based amounts (Aura of Protection, Unarmored
   Defense) are worked out where the scores are known; this only says which apply. */
export function classEffects(c) {
  const list = classList(c);
  const fx = { cls: list[0]?.cls || "", level: list.reduce((s, e) => s + e.level, 0) || lvOf(c), classes: list, raging: false, rageDmg: 0, resist: [], unarmored: "", speed: 0, speedFrom: [], jack: false, auraProt: false, saves: {}, allSaves: false, primal: false, smite: false };
  for (const { cls, level: lv } of list) {
    if (cls === "Barbarian") {
      if (!fx.unarmored) fx.unarmored = "con";
      if (c?.cls?.raging) { fx.raging = true; fx.rageDmg = rageDamage(lv); fx.resist = ["bludgeoning", "piercing", "slashing"]; }
      if (lv >= 5) { fx.speed += 10; fx.speedFrom.push("Fast Movement"); }
      if (lv >= 20) fx.primal = true;
    }
    if (cls === "Monk") {
      if (!fx.unarmored) fx.unarmored = "wis";
      const m = step(lv, [[2, 10], [6, 15], [10, 20], [14, 25], [18, 30]]);
      if (m) { fx.speed += m; fx.speedFrom.push("Unarmored Movement"); }
      if (lv >= 14) fx.allSaves = true;
    }
    if (cls === "Bard" && lv >= 2) fx.jack = true;
    if (cls === "Paladin") { if (lv >= 6) fx.auraProt = true; if (lv >= 11) fx.smite = true; }
    if (cls === "Rogue" && lv >= 15) fx.saves.wis = true;
  }
  return fx;
}

/* What is being applied, in words, for the sheet. */
export function classEffectText(fx, ab = {}) {
  const out = [];
  if (fx.raging) out.push(`Raging: +${fx.rageDmg} damage on Strength melee weapon attacks, and half damage from bludgeoning, piercing and slashing`);
  if (fx.unarmored) out.push(`Armor class ${10 + modOf(ab.dex) + modOf(ab[fx.unarmored])} without armor (shown under Armor class)`);
  if (fx.speed) out.push(`+${fx.speed} ft speed (${fx.speedFrom.join(", ")})`);
  if (fx.jack) out.push("Half proficiency on checks you aren't proficient in, and on initiative");
  if (fx.auraProt) out.push(`+${Math.max(1, modOf(ab.cha))} to all your saving throws (Aura of Protection)`);
  if (fx.smite) out.push("+1d8 radiant on melee weapon hits (Improved Divine Smite)");
  if (fx.allSaves) out.push("Proficiency in all saving throws");
  if (fx.saves.wis) out.push("Proficiency in Wisdom saving throws");
  if (fx.primal) out.push("+4 Strength and Constitution (to a maximum of 24)");
  return out;
}

/* ---------- what the server keeps ---------- */
const KEYS = ["rage", "bardic", "channel", "sense", "hands", "cleanse", "wild", "wind", "surge", "indom", "sup", "ki", "sorc", "recover", "genius", "luck", "tides"];
export function cleanCls(x) {
  const used = {};
  for (const k of KEYS) { const n = Math.round(Number(x?.used?.[k])); if (Number.isFinite(n) && n > 0) used[k] = Math.min(999, n); }
  return { used, raging: !!x?.raging };
}

/* ---------- changing it (these change the character they're given) ---------- */
export function spend(c, key, n = 1) { c.cls ||= { used: {}, raging: false }; c.cls.used ||= {}; c.cls.used[key] = Math.max(0, (Number(c.cls.used[key]) || 0) + n); }
export function rest(c, kind) {
  c.cls ||= { used: {}, raging: false }; c.cls.used ||= {};
  for (const r of classResources(c)) if (kind === "long" || r.per === "short") delete c.cls.used[r.key];
  if (kind === "long") c.cls.raging = false;
}
