/* What each subclass gives, level by level: short summaries in plain words (not the books' text), for the official subclasses in the
   subclass list. Unearthed Arcana and third-party subclasses aren't here: their features can go in the sheet's Features box.
   Levels follow the 2014 rules, except the 2024-only subclasses (Wild Heart, World Tree, College of Dance, Circle of the Sea).
   Format: "# Class", then "## Subclass" (several names separated by " | " share one list), then "level Name: summary".
   A * before the name marks a feature the app applies by itself (subeffects.js). */
const RAW = `
# Artificer
## Alchemist
3 Alchemist Spells: Extra spells always prepared as you level, starting with Healing Word and Ray of Sickness.
3 Experimental Elixir: After a long rest, make a random magic elixir (healing, swiftness, resilience, boldness, flight or transformation); spend spell slots for more.
5 Alchemical Savant: Add your Intelligence modifier to one roll of a spell cast through alchemist's supplies that heals or deals acid, fire, necrotic or poison damage.
9 Restorative Reagents: Your elixirs also grant temporary hit points, and you can cast Lesser Restoration without a slot a few times per long rest.
15 Chemical Mastery: Resistance to acid and poison, immunity to being poisoned, and Greater Restoration and Heal once each per long rest without a slot.
## Armorer
3 Arcane Armor: Turn your armor into a magic suit that is also your spellcasting focus and can't be removed against your will.
3 Armor Model: Choose Guardian (thunder gauntlets and a defensive field) or Infiltrator (lightning launcher, more speed, better stealth); change it after a rest.
5 Extra Attack: Attack twice when you take the Attack action.
9 Armor Modifications: Your armor counts as separate items for infusions, and you can infuse two more.
15 Perfected Armor: The Guardian pulls enemies in and strikes them; the Infiltrator's lightning marks targets for extra damage.
## Artillerist
3 Eldritch Cannon: Create a small magic cannon (flamethrower, force ballista or protector) and command it as a bonus action.
5 Arcane Firearm: Make a wand, staff or rod into a firearm; artificer spells cast through it add 1d8 to one damage roll.
9 Explosive Cannon: Your cannon deals 1d8 more damage, and you can detonate it.
15 Fortified Position: Keep two cannons at once; you and allies near a cannon have half cover.
## Battle Smith
3 *Battle Ready: Proficiency with martial weapons, and you can use Intelligence for attack and damage rolls with magic weapons.
3 Steel Defender: A mechanical companion that fights beside you and can deflect attacks.
5 Extra Attack: Attack twice when you take the Attack action.
9 Arcane Jolt: When you or your defender hit, deal 2d6 extra force damage or heal a creature 2d6, a few times per long rest.
15 Improved Defender: Arcane Jolt rises to 4d6, and your defender gets +2 AC and punishes attackers.

# Barbarian
## Berserker
3 Frenzy: While raging, make one extra melee weapon attack as a bonus action each turn; you gain a level of exhaustion when the rage ends.
6 Mindless Rage: You can't be charmed or frightened while raging.
10 Intimidating Presence: Use your action to frighten a creature (Wisdom save), and keep it frightened on later turns.
14 Retaliation: When a creature within 5 ft damages you, attack it with your reaction.
## Totem Warrior
3 Spirit Seeker: Cast Beast Sense and Speak with Animals as rituals.
3 Totem Spirit: Bear (resist all damage but psychic while raging), Eagle (Dash as a bonus action; opportunity attacks against you have disadvantage) or Wolf (allies have advantage against enemies next to you).
6 Aspect of the Beast: Bear (carry twice as much), Eagle (see far in detail) or Wolf (track at a fast pace and move stealthily).
10 Spirit Walker: Cast Commune with Nature as a ritual.
14 Totemic Attunement: Bear (enemies near you struggle to attack others), Eagle (fly while raging) or Wolf (knock creatures prone with a bonus action).
## Wild Heart
3 Animal Speaker: Cast Beast Sense and Speak with Animals as rituals.
3 Rage of the Wilds: When you rage choose Bear (resist most damage), Eagle (Dash and Disengage as a bonus action) or Wolf (allies have advantage against enemies near you).
6 Aspect of the Wilds: Owl (darkvision), Panther (climbing speed) or Salmon (swimming speed); change it on a long rest.
10 Nature Speaker: Cast Commune with Nature as a ritual.
14 Power of the Wilds: When you rage choose Falcon (fly), Lion (enemies near you have disadvantage attacking others) or Ram (knock creatures prone).
## World Tree
3 Vitality of the Tree: Gain temporary hit points when you rage, and give an ally temporary hit points at the start of your turns while raging.
6 Branches of the Tree: While raging, use your reaction to teleport a creature you can see to a space near you (Strength save).
10 Battering Roots: +10 ft reach with heavy and versatile melee weapons, and a hit can also push or topple.
14 Travel Along the Tree: While raging, teleport up to 60 ft as a bonus action, once per rage taking allies along.
## Ancestral Guardian
3 Ancestral Protectors: The first creature you hit while raging has disadvantage attacking anyone else, and others resist its damage.
6 Spirit Shield: Use your reaction to reduce damage to an ally within 30 ft by 2d6 (more at higher levels).
10 Consult the Spirits: Cast Augury or Clairvoyance without a slot once per short rest.
14 Vengeful Ancestors: Damage stopped by Spirit Shield is dealt back to the attacker as force damage.
## Storm Herald
3 Storm Aura: While raging, an aura of desert (fire damage), sea (lightning) or tundra (temporary hit points) works each turn.
6 Storm Soul: Resistance and a small benefit tied to your aura's environment.
10 Shielding Storm: Allies in your aura gain your Storm Soul resistance.
14 Raging Storm: Your aura gains a reaction: desert burns, sea knocks prone, tundra slows.
## Zealot
3 Divine Fury: While raging, the first creature you hit each turn takes an extra 1d6 + half your level radiant or necrotic damage.
3 Warrior of the Gods: Spells that return you to life need no material components.
6 Fanatical Focus: Once per rage, reroll a failed saving throw.
10 Zealous Presence: Once per long rest, give up to ten allies advantage on attacks and saves until your next turn.
14 Rage Beyond Death: While raging, dropping to 0 hit points doesn't kill you until the rage ends.
## Battlerager
3 Battlerager Armor: Use spiked armor: a bonus-action spike attack while raging, and damage to creatures you grapple.
6 Reckless Abandon: Gain temporary hit points when you attack recklessly while raging.
10 Battlerager Charge: Dash as a bonus action while raging.
14 Spiked Retribution: Creatures that hit you in melee take 3 piercing damage while you rage in spiked armor.
## Path of the Beast
3 Form of the Beast: When you rage grow a bite (heals you), claws (an extra attack) or a tail (reach and a defensive reaction).
6 Bestial Soul: Your natural weapons are magical, and after each rest choose swimming, climbing or a jumping boost.
10 Infectious Fury: When you hit with natural weapons, force a creature to attack another or take 2d12 psychic damage.
14 Call the Hunt: When you rage, allies gain extra damage and you gain temporary hit points.
## Path of Wild Magic
3 Magic Awareness: Sense spells and magic items near you, a few times per long rest.
3 Wild Surge: When you rage, roll for a random magical effect.
6 Bolstering Magic: Boost an ally's attacks and checks, or restore one of their low spell slots.
10 Unstable Backlash: When hurt or failing a save while raging, reroll your wild surge.
14 Controlled Surge: Roll your wild surge twice and choose.
## Path of the Giant
3 Giant Power: Learn Giant and one of Druidcraft or Thaumaturgy.
3 Giant's Havoc: While raging grow Large with extra reach, and add your rage damage to thrown weapons.
6 Elemental Cleaver: Infuse a weapon with elemental damage; it can be thrown and flies back.
10 Mighty Impel: As a bonus action while raging, hurl a Medium or smaller creature 30 ft.
14 Demiurgic Colossus: Grow even larger while raging, with more reach and elemental damage.

# Bard
## College of Lore
3 Bonus Proficiencies: Three skills of your choice.
3 Cutting Words: Use your reaction and a Bardic Inspiration die to lower a creature's attack, check or damage roll.
6 Additional Magical Secrets: Learn two spells from any class.
14 Peerless Skill: Add a Bardic Inspiration die to your own ability check.
## College of Valor
3 Bonus Proficiencies: Medium armor, shields and martial weapons.
3 Combat Inspiration: Your Bardic Inspiration can also add to damage or to AC against one attack.
6 Extra Attack: Attack twice when you take the Attack action.
14 Battle Magic: After casting a bard spell, make a weapon attack as a bonus action.
## College of Swords
3 Bonus Proficiencies: Medium armor and scimitars; use a weapon as a spellcasting focus.
3 Fighting Style: Dueling or Two-Weapon Fighting.
3 Blade Flourish: Move faster when you attack, and spend Bardic Inspiration on defensive, slashing or mobile flourishes.
6 Extra Attack: Attack twice when you take the Attack action.
14 Master's Flourish: Use a d6 for a flourish instead of spending Bardic Inspiration.
## College of Glamour
3 Mantle of Inspiration: Spend Bardic Inspiration to give allies temporary hit points and a free move.
3 Enthralling Performance: After performing for a minute, charm some of your audience for an hour.
6 Mantle of Majesty: Cast Command as a bonus action each turn for a minute, once per long rest.
14 Unbreakable Majesty: Creatures must make a save to attack you, or pick another target.
## College of Dance
3 Dazzling Footwork: Without armor or a shield, your AC is 10 + Dex + Cha, and your unarmed strikes use Dexterity and your Bardic Inspiration die.
6 Inspiring Movement: When an enemy ends its turn near you, you and an ally can move without provoking.
6 Tandem Footwork: When you roll initiative, spend Bardic Inspiration to raise your initiative and allies'.
14 Leading Evasion: You have Evasion, and creatures near you share it.
## College of Whispers
3 Psychic Blades: When you hit, spend Bardic Inspiration for extra psychic damage (2d6, rising with level).
3 Words of Terror: Talk to a creature for a minute to leave it frightened.
6 Mantle of Whispers: Capture the shadow of someone who dies near you and wear their appearance.
14 Shadow Lore: Convince a creature you know its darkest secret, charming it for 8 hours.
## College of Creation
3 Mote of Potential: Bardic Inspiration also gives a mote with an extra effect on checks, attacks or saves.
3 Performance of Creation: Create a nonmagical item once per long rest, or again with a spell slot.
6 Animating Performance: Bring a Large or smaller object to life as a dancing companion.
14 Creative Crescendo: Create several items at once, of any size.
## College of Eloquence
3 Silver Tongue: A d20 roll of 9 or lower counts as 10 on Persuasion and Deception checks.
3 Unsettling Words: Spend Bardic Inspiration to lower a creature's next saving throw.
6 Unfailing Inspiration: Bardic Inspiration isn't used up when the roll still fails.
6 Universal Speech: Make creatures understand you for an hour.
14 Infectious Inspiration: When an inspired creature succeeds, inspire another one for free.
## College of Spirits
3 Guiding Whispers: Learn Guidance, with a 60 ft range.
3 Spiritual Focus: Use a candle, crystal ball, skull or similar as a focus, adding to damage and healing later.
3 Tales from Beyond: Spend Bardic Inspiration to draw a random spirit tale with a magical effect.
6 Spirit Session: Hold a ritual to borrow a divination or necromancy spell.
14 Mystical Connection: Draw two tales and choose.

# Cleric
## Life
1 Bonus Proficiency: Heavy armor.
1 Disciple of Life: Healing spells of 1st level or higher restore an extra 2 + the spell's level.
2 Channel Divinity: Preserve Life: Share out five times your cleric level in healing among creatures near you.
6 Blessed Healer: When a spell of yours heals someone else, you regain 2 + the spell's level.
8 Divine Strike: Once per turn, weapon hits deal an extra 1d8 radiant (2d8 at 14th level).
17 Supreme Healing: Healing dice from your spells always roll their maximum.
## Light
1 Bonus Cantrip: Light.
1 Warding Flare: Use your reaction to give an attack against you disadvantage, a few times per long rest.
2 Channel Divinity: Radiance of the Dawn: Banish magical darkness and burn enemies near you with radiant light.
6 Improved Flare: Warding Flare can protect allies too.
8 Potent Spellcasting: Add your Wisdom modifier to cleric cantrip damage.
17 Corona of Light: Blaze with sunlight; enemies have disadvantage on saves against fire and radiant spells.
## Trickery
1 Blessing of the Trickster: Give a creature advantage on Stealth checks for an hour.
2 Channel Divinity: Invoke Duplicity: Make an illusory double you can cast spells through and use for advantage.
6 Channel Divinity: Cloak of Shadows: Turn invisible until the end of your next turn.
8 Divine Strike: Once per turn, weapon hits deal an extra 1d8 poison (2d8 at 14th level).
17 Improved Duplicity: Make up to four doubles.
## War
1 Bonus Proficiencies: Martial weapons and heavy armor.
1 War Priest: After the Attack action, make a weapon attack as a bonus action, a few times per long rest.
2 Channel Divinity: Guided Strike: Add +10 to one of your attack rolls.
6 Channel Divinity: War God's Blessing: Add +10 to an ally's attack roll.
8 Divine Strike: Once per turn, weapon hits deal an extra 1d8 of the weapon's damage type (2d8 at 14th level).
17 Avatar of Battle: Resistance to nonmagical bludgeoning, piercing and slashing damage.
## Knowledge
1 Blessings of Knowledge: Two languages, and expertise in two of Arcana, History, Nature and Religion.
2 Channel Divinity: Knowledge of the Ages: Be proficient with any skill or tool for 10 minutes.
6 Channel Divinity: Read Thoughts: Read a creature's surface thoughts and plant a Suggestion.
8 Potent Spellcasting: Add your Wisdom modifier to cleric cantrip damage.
17 Visions of the Past: Meditate to see the past of an object or place.
## Nature
1 Acolyte of Nature: A druid cantrip, and Animal Handling, Nature or Survival.
1 Bonus Proficiency: Heavy armor.
2 Channel Divinity: Charm Animals and Plants: Charm beasts and plant creatures near you.
6 Dampen Elements: Use your reaction to give a creature resistance to acid, cold, fire, lightning or thunder damage.
8 Divine Strike: Once per turn, weapon hits deal an extra 1d8 cold, fire or lightning (2d8 at 14th level).
17 Master of Nature: Command charmed beasts and plants as a bonus action.
## Tempest
1 Bonus Proficiencies: Martial weapons and heavy armor.
1 Wrath of the Storm: When hit in melee, use your reaction for 2d8 lightning or thunder damage to the attacker.
2 Channel Divinity: Destructive Wrath: Deal maximum lightning or thunder damage instead of rolling.
6 Thunderbolt Strike: Your lightning damage can push creatures 10 ft.
8 Divine Strike: Once per turn, weapon hits deal an extra 1d8 thunder (2d8 at 14th level).
17 Stormborn: Fly at your walking speed outdoors.
## Arcana
1 Arcane Initiate: Proficiency in Arcana and two wizard cantrips.
2 Channel Divinity: Arcane Abjuration: Turn, and later banish, celestials, elementals, fey and fiends.
6 Spell Breaker: When you heal an ally with a spell, also end one spell on them.
8 Potent Spellcasting: Add your Wisdom modifier to cleric cantrip damage.
17 Arcane Mastery: Add four high-level wizard spells to your domain spells.
## Forge
1 Bonus Proficiencies: Heavy armor and smith's tools.
1 Blessing of the Forge: Make a weapon or armor +1 until your next long rest.
2 Channel Divinity: Artisan's Blessing: Craft a metal item in an hour.
6 Soul of the Forge: Resistance to fire, and +1 AC in heavy armor.
8 Divine Strike: Once per turn, weapon hits deal an extra 1d8 fire (2d8 at 14th level).
17 Saint of Forge and Fire: Immunity to fire, and resistance to nonmagical weapon damage in heavy armor.
## Grave
1 Circle of Mortality: Healing a creature at 0 hit points uses maximum dice; Spare the Dying as a bonus action at range.
1 Eyes of the Grave: Sense undead near you, a few times per long rest.
2 Channel Divinity: Path to the Grave: Curse a creature so the next hit against it deals double damage.
6 Sentinel at Death's Door: Use your reaction to turn a critical hit into a normal hit.
8 Potent Spellcasting: Add your Wisdom modifier to cleric cantrip damage.
17 Keeper of Souls: When an enemy dies near you, heal a creature.
## Order
1 Bonus Proficiencies: Heavy armor, and Intimidation or Persuasion.
1 Voice of Authority: When you cast a spell on an ally, they can attack with their reaction.
2 Channel Divinity: Order's Demand: Charm creatures near you and make them drop what they hold.
6 Embodiment of the Law: Cast enchantment spells as a bonus action.
8 Divine Strike: Once per turn, weapon hits deal an extra 1d8 psychic (2d8 at 14th level).
17 Order's Wrath: Your Divine Strike curses a creature to take extra psychic damage from an ally.
## Peace
1 Implement of Peace: Insight, Performance or Persuasion.
1 Emboldening Bond: Bond creatures so each can add a d4 to one attack, check or save each turn.
2 Channel Divinity: Balm of Peace: Move without provoking and heal creatures you pass.
6 Protective Bond: A bonded creature can teleport to take damage for another.
8 Potent Spellcasting: Add your Wisdom modifier to cleric cantrip damage.
17 Expansive Bond: Bonds reach farther, and the protector gains resistance.
## Twilight
1 Bonus Proficiencies: Martial weapons and heavy armor.
1 Eyes of Night: Darkvision 300 ft, which you can share.
1 Vigilant Blessing: Give a creature advantage on its next initiative roll.
2 Channel Divinity: Twilight Sanctuary: A sphere of dim light gives temporary hit points or ends charm and fear each turn.
6 Steps of Night: Fly in dim light or darkness as a bonus action.
8 Divine Strike: Once per turn, weapon hits deal an extra 1d8 radiant (2d8 at 14th level).
17 Twilight Shroud: Your sanctuary also gives half cover.
## Death
1 Bonus Proficiency: Martial weapons.
1 Reaper: Necromancy cantrips can target two creatures.
2 Channel Divinity: Touch of Death: Add 5 + twice your level in necrotic damage to a melee hit.
6 Inescapable Destruction: Your necrotic damage ignores resistance.
8 Divine Strike: Once per turn, weapon hits deal an extra 1d8 necrotic (2d8 at 14th level).
17 Improved Reaper: Necromancy spells of 1st to 5th level can target two creatures.

# Druid
## Circle of the Land
2 Bonus Cantrip: One more druid cantrip.
2 Natural Recovery: Recover some spell slots on a short rest, once per long rest.
3 Circle Spells: Extra spells always prepared, chosen by your land.
6 Land's Stride: Ignore nonmagical difficult terrain and harmful plants.
10 Nature's Ward: Immune to poison and disease; elementals and fey can't charm or frighten you.
14 Nature's Sanctuary: Beasts and plants must make a save to attack you.
## Circle of the Moon
2 Combat Wild Shape: Wild Shape as a bonus action, and spend spell slots to heal while transformed.
2 Circle Forms: Turn into stronger beasts (challenge rating 1, higher as you level).
6 Primal Strike: Your beast-form attacks count as magical.
10 Elemental Wild Shape: Spend two uses of Wild Shape to become an elemental.
14 Thousand Forms: Cast Alter Self at will.
## Circle of the Stars
2 Star Map: Learn Guidance, and cast Guiding Bolt without a slot a few times per long rest.
2 Starry Form: Spend Wild Shape to become a constellation: Archer (radiant bolts), Chalice (extra healing) or Dragon (steady concentration and checks).
6 Cosmic Omen: After a long rest, help or hinder creatures' rolls with a d6.
10 Twinkling Constellations: Your forms grow stronger, the Dragon gives flight, and you can switch forms.
14 Full of Stars: Resistance to bludgeoning, piercing and slashing damage in your starry form.
## Circle of Spores
2 Circle Spells: Extra decay-themed spells, and the Chill Touch cantrip.
2 Halo of Spores: Use your reaction to deal necrotic damage to a creature near you.
2 Symbiotic Entity: Spend Wild Shape for temporary hit points and stronger spores and melee hits.
6 Fungal Infestation: Raise a dead beast or humanoid as a zombie.
10 Spreading Spores: Throw your spores to a spot to harm creatures there.
14 Fungal Body: Immune to being blinded, deafened, frightened or poisoned, and critical hits count as normal hits.
## Circle of Dreams
2 Balm of the Summer Court: Heal and give temporary hit points as a bonus action from a pool of d6s.
6 Hearth of Moonlight and Shadow: Ward a resting place, helping Stealth and Perception.
10 Hidden Paths: Teleport yourself or an ally as a bonus action.
14 Walker in Dreams: After a short rest, cast Dream, Scrying or Teleportation Circle once per long rest.
## Circle of Wildfire
2 Circle Spells: Extra fire- and renewal-themed spells always prepared.
2 Summon Wildfire Spirit: Spend Wild Shape to summon a fiery spirit that can teleport you and allies.
6 Enhanced Bond: Add a d8 to fire damage or healing while your spirit is summoned, and cast through it.
10 Cauterizing Flames: When a creature dies near your spirit, its flame can heal or burn.
14 Blazing Revival: When you drop to 0 hit points, give up your spirit to rise with half your hit points.
## Circle of the Shepherd
2 Speech of the Woods: Learn Sylvan and talk with beasts.
2 Spirit Totem: Summon a bear (temporary hit points), hawk (advantage) or unicorn (better healing) spirit.
6 Mighty Summoner: Beasts and fey you summon are tougher and hit with magic.
10 Guardian Spirit: Summoned creatures in your totem's aura heal at the end of their turns.
14 Faithful Summons: When you're knocked out, four beasts appear to protect you.
## Circle of the Sea
3 Circle of the Sea Spells: Extra sea- and storm-themed spells always prepared.
3 Wrath of the Sea: Spend Wild Shape for an aura of ocean spray that deals cold damage and pushes creatures.
6 Aquatic Affinity: Your aura grows and you gain a swimming speed.
10 Stormborn: While your aura is active, fly and resist cold, lightning and thunder damage.
14 Oceanic Gift: Give your aura to an ally, or share it.

# Fighter
## Champion
3 *Improved Critical: Your weapon attacks score a critical hit on a roll of 19 or 20.
7 *Remarkable Athlete: Add half your proficiency bonus (rounded up) to Strength, Dexterity and Constitution checks you aren't proficient in, initiative included.
10 Additional Fighting Style: Choose a second fighting style.
15 *Superior Critical: Your weapon attacks score a critical hit on a roll of 18 to 20.
18 Survivor: While below half your hit points, regain 5 + Con modifier hit points each turn.
## Battle Master
3 Combat Superiority: Superiority dice (d8) fuel maneuvers like Trip, Riposte and Precision Attack; they return on a rest.
3 Student of War: Proficiency with one kind of artisan's tools.
7 Know Your Enemy: Study a creature for a minute to learn how it compares to you.
10 Improved Combat Superiority: Superiority dice become d10s.
15 Relentless: Regain a superiority die when you roll initiative with none.
18 Ultimate Combat Superiority: Superiority dice become d12s.
## Eldritch Knight
3 *Spellcasting: Learn wizard spells (mostly abjuration and evocation) with Intelligence, using third-caster spell slots.
3 Weapon Bond: Bond with up to two weapons: you can't be disarmed of them and can call them to your hand.
7 War Magic: After casting a cantrip, make a weapon attack as a bonus action.
10 Eldritch Strike: A creature you hit has disadvantage on its next save against your spell.
15 Arcane Charge: Teleport up to 30 ft when you use Action Surge.
18 Improved War Magic: After casting any spell, make a weapon attack as a bonus action.
## Purple Dragon Knight | Banneret
3 Rallying Cry: When you use Second Wind, up to three allies also regain hit points.
7 Royal Envoy: Proficiency in Persuasion, doubled if you already have it.
10 Inspiring Surge: When you use Action Surge, an ally can attack with their reaction.
15 Bulwark: When you use Indomitable, an ally can reroll a failed save too.
## Cavalier
3 Bonus Proficiency: One of Animal Handling, History, Insight, Performance or Persuasion, or a language.
3 Born to the Saddle: Advantage against falling off a mount; mounting and dismounting are quick.
3 Unwavering Mark: Mark a creature you hit: it has disadvantage attacking others, and you can punish it if it does.
7 Warding Maneuver: Use your reaction to add a d8 to an ally's AC and soften the hit.
10 Hold the Line: Creatures moving within your reach provoke, and a hit stops them.
15 Ferocious Charger: A hit after moving 10 ft can knock the target prone.
18 Vigilant Defender: Make an opportunity attack on every creature's turn.
## Samurai
3 Bonus Proficiency: One of History, Insight, Performance or Persuasion, or a language.
3 Fighting Spirit: Bonus action: advantage on your attacks this turn and temporary hit points, three times per long rest.
7 Elegant Courtier: Add your Wisdom to Persuasion checks, and proficiency in Wisdom saves.
10 Tireless Spirit: Regain a use of Fighting Spirit when you roll initiative with none.
15 Rapid Strike: Trade advantage on an attack for an extra attack.
18 Strength Before Death: When reduced to 0 hit points, take one more turn first.
## Arcane Archer
3 Arcane Archer Lore: Arcana or Nature, and Prestidigitation or Druidcraft.
3 Arcane Shot: Twice per short rest, give an arrow a magical effect (banishing, seeking, grasping and others).
7 Magic Arrow: Your arrows count as magical.
7 Curving Shot: Bonus action: send a missed magic arrow at another target.
15 Ever-Ready Shot: Regain an Arcane Shot when you roll initiative with none.
## Echo Knight
3 Manifest Echo: Create an echo of yourself to attack from and swap places with.
3 Unleash Incarnation: Make an extra attack through your echo, a few times per long rest.
7 Echo Avatar: See and hear through your echo from far away.
10 Shadow Martyr: Swap your echo in to take an attack meant for an ally.
15 Reclaim Potential: Gain temporary hit points when your echo is destroyed.
18 Legion of One: Keep two echoes at once.
## Psi Warrior
3 Psionic Power: Psionic dice to reduce damage, add force damage, or move objects with your mind.
7 Telekinetic Adept: Leap through the air, and push or topple creatures you hit.
10 Guarded Mind: Resistance to psychic damage; end charm or fear with a psionic die.
15 Bulwark of Force: Shield allies with half cover.
18 Telekinetic Master: Cast Telekinesis and attack while holding it.
## Rune Knight
3 Bonus Proficiencies: Smith's tools and the Giant language.
3 Rune Carver: Carve giant runes (fire, cloud, frost, stone and more) into gear for special powers.
3 Giant's Might: Bonus action: grow Large, with advantage on Strength checks and extra 1d6 damage.
7 Runic Shield: Use your reaction to make an attacker reroll against an ally.
10 Great Stature: Grow taller, and Giant's Might damage rises to 1d8.
15 Master of Runes: Use each rune twice between rests.
18 Runic Juggernaut: Giant's Might damage rises to 1d10, and you can become Huge.

# Monk
## Way of the Open Hand
3 Open Hand Technique: When Flurry of Blows hits, knock the target prone, push it 15 ft, or stop its reactions.
6 Wholeness of Body: Heal yourself three times your monk level, once per long rest.
11 Tranquility: After a long rest you are protected as if by Sanctuary.
17 Quivering Palm: Set deadly vibrations in a creature you hit, and later trigger them for massive necrotic damage.
## Way of Shadow
3 Shadow Arts: Spend ki to cast Darkness, Darkvision, Pass without Trace or Silence; learn Minor Illusion.
6 Shadow Step: Teleport between shadows within 60 ft, with advantage on your next melee attack.
11 Cloak of Shadows: Turn invisible in dim light or darkness.
17 Opportunist: When a creature near you is hit by someone else, attack it with your reaction.
## Way of the Four Elements
3 Disciple of the Elements: Learn elemental disciplines that spend ki to create spell-like effects.
6 Elemental Disciplines: Learn another discipline at 6th, 11th and 17th level, and spend more ki on them.
## Way of the Drunken Master
3 Bonus Proficiencies: Performance and brewer's supplies.
3 Drunken Technique: Flurry of Blows also lets you disengage and move 10 ft faster.
6 Tipsy Sway: Redirect a missed attack at another creature, and stand up cheaply.
11 Drunkard's Luck: Spend ki to cancel disadvantage on a roll.
17 Intoxicated Frenzy: Flurry of Blows can make up to five attacks against different creatures.
## Way of the Kensei
3 Path of the Kensei: Choose kensei weapons; gain an AC bonus after unarmed strikes and extra damage with ranged kensei weapons.
6 One with the Blade: Kensei weapons count as magical, and ki adds damage.
11 Sharpen the Blade: Spend ki to give a kensei weapon up to +3 to attack and damage.
17 Unerring Accuracy: Reroll a missed monk weapon attack once per turn.
## Way of the Long Death
3 Touch of Death: Gain temporary hit points when a creature near you dies.
6 Hour of Reaping: Frighten the creatures around you.
11 Mastery of Death: Spend ki to drop to 1 hit point instead of 0.
17 Touch of the Long Death: Spend ki for a touch of necrotic damage.
## Way of the Sun Soul
3 Radiant Sun Bolt: A ranged radiant attack usable with the Attack action and Flurry of Blows.
6 Searing Arc Strike: Spend ki to cast Burning Hands.
11 Searing Sunburst: Throw a burst of radiant light, stronger with ki.
17 Sun Shield: Shine with bright light and burn creatures that hit you.
## Way of the Astral Self
3 Arms of the Astral Self: Spectral arms strike with Wisdom and longer reach.
6 Visage of the Astral Self: A spectral face for darkvision and advantage on Insight and Intimidation.
11 Body of the Astral Self: Deflect elemental damage and add force damage to strikes.
17 Awakened Astral Self: Your full astral self: +2 AC and an extra attack.
## Way of Mercy
3 Implements of Mercy: Insight, Medicine and the herbalism kit, and a mask.
3 Hand of Healing: Spend ki to heal with a touch, even as part of Flurry of Blows.
3 Hand of Harm: Spend ki to add necrotic damage to an unarmed strike.
6 Physician's Touch: Healing also ends a disease or condition, and harm also poisons.
11 Flurry of Healing and Harm: Use healing and harm freely with Flurry of Blows.
17 Hand of Ultimate Mercy: Bring back a creature that died in the last day.
## Way of the Ascended Dragon
3 Draconic Disciple: Change your unarmed strikes' damage type, and reroll a failed Intimidation or Persuasion check.
3 Breath of the Dragon: Exhale a cone or line of elemental damage.
6 Wings Unfurled: Spectral wings let you fly when you use Step of the Wind.
11 Aspect of the Wyrm: An aura that frightens enemies or gives allies resistance.
17 Ascendant Aspect: Blindsight, a stronger breath, and an explosive retort.

# Paladin
## Oath of Devotion
3 Oath Spells: Extra spells always prepared, starting with Protection from Evil and Good and Sanctuary.
3 Channel Divinity: Sacred Weapon (add Charisma to attack rolls for a minute) or Turn the Unholy.
7 Aura of Devotion: You and allies near you can't be charmed.
15 Purity of Spirit: You are always protected as if by Protection from Evil and Good.
20 Holy Nimbus: Radiate sunlight that burns enemies, with advantage on saves against fiends and undead.
## Oath of the Ancients
3 Oath Spells: Extra spells always prepared, starting with Ensnaring Strike and Speak with Animals.
3 Channel Divinity: Nature's Wrath (vines restrain a creature) or Turn the Faithless.
7 Aura of Warding: You and allies near you resist damage from spells.
15 Undying Sentinel: Drop to 1 hit point instead of 0 once per long rest; you age slowly.
20 Elder Champion: Heal each turn, cast faster, and enemies near you struggle against your spells.
## Oath of Vengeance
3 Oath Spells: Extra spells always prepared, starting with Bane and Hunter's Mark.
3 Channel Divinity: Abjure Enemy (frighten a creature) or Vow of Enmity (advantage against one creature).
7 Relentless Avenger: Move after hitting with an opportunity attack.
15 Soul of Vengeance: Attack your vowed enemy with your reaction when it attacks.
20 Avenging Angel: Fly, and frighten enemies around you.
## Oath of Conquest
3 Oath Spells: Extra spells always prepared, starting with Armor of Agathys and Command.
3 Channel Divinity: Conquering Presence (frighten creatures) or Guided Strike (+10 to an attack).
7 Aura of Conquest: Frightened enemies near you can't move and take psychic damage.
15 Scornful Rebuke: Creatures that hit you take psychic damage.
20 Invincible Conqueror: Resistance to all damage, an extra attack, and critical hits on 19 or 20 for a minute.
## Oath of Redemption
3 Oath Spells: Extra spells always prepared, starting with Sanctuary and Sleep.
3 Channel Divinity: Emissary of Peace (+5 to Persuasion) or Rebuke the Violent.
7 Aura of the Guardian: Take damage meant for an ally near you.
15 Protective Spirit: Regain hit points at the end of your turns while below half.
20 Emissary of Redemption: Resistance to all damage, and attackers take some of their damage back.
## Oath of the Crown
3 Oath Spells: Extra spells always prepared, starting with Command and Compelled Duel.
3 Channel Divinity: Champion Challenge (keep enemies near you) or Turn the Tide (heal wounded allies).
7 Divine Allegiance: Take damage meant for an ally near you.
15 Unyielding Spirit: Advantage on saves against being paralyzed or stunned.
20 Exalted Champion: Resistance to nonmagical weapon damage, and advantage on saves for you and allies.
## Oath of the Watchers
3 Oath Spells: Extra spells always prepared, starting with Alarm and Detect Magic.
3 Channel Divinity: Watcher's Will (advantage on mental saves) or Abjure the Extraplanar.
7 *Aura of the Sentinel: You and allies near you add your proficiency bonus to initiative.
15 Vigilant Rebuke: Deal force damage to a creature that forces a save on you or an ally.
20 Mortal Bulwark: Truesight and advantage against extraplanar creatures for a minute.
## Oath of Glory
3 Oath Spells: Extra spells always prepared, starting with Guiding Bolt and Heroism.
3 Channel Divinity: Peerless Athlete (advantage on Athletics and Acrobatics) or Inspiring Smite (temporary hit points for allies).
7 Aura of Alacrity: Your walking speed rises by 10 ft, and allies near you get a boost too later.
15 Glorious Defense: Use your reaction to raise an ally's AC and strike back.
20 Living Legend: Turn misses into hits and failed saves into rerolls for a minute.
## Oathbreaker
3 Oath Spells: Extra spells always prepared, starting with Hellish Rebuke and Inflict Wounds.
3 Channel Divinity: Control Undead or Dreadful Aspect.
7 Aura of Hate: You and undead and fiends near you add your Charisma to melee damage.
15 Supernatural Resistance: Resistance to nonmagical bludgeoning, piercing and slashing damage.
20 Dread Lord: An aura of darkness that frightens and damages enemies.

# Ranger
## Hunter
3 Hunter's Prey: Colossus Slayer, Giant Killer or Horde Breaker.
7 Defensive Tactics: Escape the Horde, Multiattack Defense or Steel Will.
11 Multiattack: Volley or Whirlwind Attack.
15 Superior Hunter's Defense: Evasion, Stand Against the Tide or Uncanny Dodge.
## Beast Master
3 Ranger's Companion: A beast companion that fights at your side.
7 Exceptional Training: Command your companion to Dash, Disengage or Help as a bonus action; its attacks are magical.
11 Bestial Fury: Your companion attacks twice.
15 Share Spells: Spells you cast on yourself can also affect your companion.
## Gloom Stalker
3 *Dread Ambusher: Add your Wisdom to initiative; on your first turn, move faster and make an extra attack that deals 1d8 more.
3 Umbral Sight: Darkvision, and creatures relying on darkvision can't see you in darkness.
7 Iron Mind: Proficiency in Wisdom saves (or another save if you have it).
11 Stalker's Flurry: When you miss, make another attack once per turn.
15 Shadowy Dodge: Use your reaction to give an attack against you disadvantage.
## Horizon Walker
3 Detect Portal: Sense planar portals within a mile.
3 Planar Warrior: Bonus action: your next hit on a creature deals force damage and 1d8 more.
7 Ethereal Step: Step into the Ethereal Plane for a turn.
11 Distant Strike: Teleport before each attack, with an extra attack when you hit two creatures.
15 Spectral Defense: Use your reaction to resist an attack's damage.
## Monster Slayer
3 Hunter's Sense: Learn a creature's immunities, resistances and vulnerabilities.
3 Slayer's Prey: Mark a creature to deal an extra 1d6 damage to it once per turn.
7 Supernatural Defense: Add 1d6 to saves and escapes against your prey.
11 Magic-User's Nemesis: Use your reaction to stop a creature casting a spell or teleporting.
15 Slayer's Counter: When your prey forces a save, attack it; a hit means you succeed.
## Fey Wanderer
3 Dreadful Strikes: Once per turn add 1d4 psychic damage (1d6 at 11th level).
3 Otherworldly Glamour: Add your Wisdom to Charisma checks, and gain a social skill.
7 Beguiling Twist: Advantage against charm and fear, and turn those effects on others.
11 Fey Reinforcements: Cast Summon Fey without material components.
15 Misty Wanderer: Cast Misty Step without a slot and take an ally along.
## Swarmkeeper
3 Gathered Swarm: Once per turn after a hit: extra 1d6 piercing, push the target, or move yourself.
7 Writhing Tide: Fly for a while on your swarm.
11 Mighty Swarm: Your swarm hits harder, knocks prone, and gives you half cover.
15 Swarming Dispersal: Use your reaction to resist damage and teleport away.
## Drakewarden
3 Draconic Gift: Thaumaturgy and the Draconic language.
3 Drake Companion: A small drake companion of an elemental type.
7 Bond of Fang and Scale: Your drake grows, can carry you, flies, and adds elemental damage.
11 Drake's Breath: Breathe a cone of elemental damage.
15 Perfected Bond: Your drake is Large, bites harder, and can shield you from damage.

# Rogue
## Thief
3 Fast Hands: Use an object, pick a lock or use Sleight of Hand as a bonus action.
3 Second-Story Work: Climb at full speed and jump farther.
9 Supreme Sneak: Advantage on Stealth when you move at half speed.
13 Use Magic Device: Ignore class, race and level requirements on magic items.
17 Thief's Reflexes: Take two turns in the first round of combat.
## Assassin
3 Bonus Proficiencies: Disguise kit and poisoner's kit.
3 Assassinate: Advantage against creatures that haven't acted yet, and critical hits against surprised ones.
9 Infiltration Expertise: Build a convincing false identity.
13 Impostor: Mimic a person's speech, writing and manner.
17 Death Strike: Double damage against a surprised creature that fails a Constitution save.
## Arcane Trickster
3 *Spellcasting: Learn wizard spells (mostly enchantment and illusion) with Intelligence, using third-caster spell slots.
3 Mage Hand Legerdemain: An invisible Mage Hand that can pick pockets and locks.
9 Magical Ambush: Spells you cast while hidden give disadvantage on the save.
13 Versatile Trickster: Use your Mage Hand to gain advantage on attacks.
17 Spell Thief: Steal a spell cast at you.
## Swashbuckler
3 Fancy Footwork: A creature you attack can't make opportunity attacks against you that turn.
3 *Rakish Audacity: Add your Charisma to initiative, and Sneak Attack a lone enemy in a duel.
9 Panache: Charm a creature, or taunt an enemy into fighting you.
13 Elegant Maneuver: Bonus action: advantage on an Acrobatics or Athletics check.
17 Master Duelist: Reroll a miss with advantage, once per rest.
## Inquisitive
3 Ear for Deceit: Insight checks to spot lies can't roll below 8.
3 Eye for Detail: Search or study clues as a bonus action.
3 Insightful Fighting: Bonus action Insight check to Sneak Attack without advantage.
9 Steady Eye: Advantage on Perception and Investigation when you move slowly.
13 Unerring Eye: Sense illusions and shapechangers near you.
17 Eye for Weakness: Extra 3d6 Sneak Attack damage against your studied target.
## Mastermind
3 Master of Intrigue: Disguise and forgery kits, a gaming set, two languages, and mimicked accents.
3 Master of Tactics: Help as a bonus action, from 30 ft away.
9 Insightful Manipulator: Learn how a creature's mind compares to yours.
13 Misdirection: Redirect an attack to a creature giving you cover.
17 Soul of Deceit: Your thoughts can't be read, and magic can't make you tell the truth.
## Scout
3 Skirmisher: Use your reaction to move when an enemy ends its turn near you.
3 Survivalist: Proficiency and expertise in Nature and Survival.
9 Superior Mobility: Your speed rises by 10 ft.
13 Ambush Master: Advantage on initiative, and allies get advantage against the first creature you hit.
17 Sudden Strike: Make an extra attack, with a second Sneak Attack against another target.
## Phantom
3 Whispers of the Dead: Gain a skill or tool proficiency after each rest.
3 Wails from the Grave: Your Sneak Attack also hurts a second creature with necrotic damage.
9 Tokens of the Departed: Keep soul trinkets for advantage and answers.
13 Ghost Walk: Turn spectral to fly and pass through objects.
17 Death's Friend: Wails from the Grave hits both creatures, and you always have a soul trinket.
## Soulknife
3 Psionic Power: Psionic dice to boost skill checks and speak telepathically.
3 Psychic Blades: Manifest psychic blades as weapons, thrown or held.
9 Soul Blades: Psionic dice to guide your blades and teleport.
13 Psychic Veil: Turn invisible for an hour.
17 Rend Mind: Stun a creature with Sneak Attack damage.

# Sorcerer
## Draconic
1 Dragon Ancestor: Choose a dragon type; double proficiency on Charisma checks with dragons.
1 *Draconic Resilience: +1 hit point per sorcerer level, and without armor your AC is 13 + Dexterity.
6 Elemental Affinity: Add your Charisma to damage of your dragon's type, and spend a point to resist it.
14 Dragon Wings: Sprout wings and fly.
18 Draconic Presence: Spend sorcery points for an aura that charms or frightens.
## Wild Magic
1 Wild Magic Surge: Casting spells can unleash random magical effects.
1 Tides of Chaos: Gain advantage on one roll, which may trigger a surge.
6 Bend Luck: Spend sorcery points to add or subtract a d4 from another creature's roll.
14 Controlled Chaos: Roll twice on the surge table and choose.
18 Spell Bombardment: Reroll a maximum damage die and add it.
## Storm Sorcery
1 Wind Speaker: Speak Primordial and its dialects.
1 Tempestuous Magic: After casting a spell, fly 10 ft without provoking.
6 Heart of the Storm: Resistance to lightning and thunder; your spells crackle damage around you.
6 Storm Guide: Calm or steer rain and wind near you.
14 Storm's Fury: Use your reaction to shock and push creatures that hit you in melee.
18 Wind Soul: Immunity to lightning and thunder, and a flying speed you can share.
## Shadow Magic
1 Eyes of the Dark: Darkvision 120 ft, and cast Darkness with sorcery points and see through it.
1 Strength of the Grave: Make a Charisma save to drop to 1 hit point instead of 0.
6 Hound of Ill Omen: Summon a shadowy hound to hunt a creature.
14 Shadow Walk: Teleport between shadows within 120 ft.
18 Umbral Form: Become shadow: resist most damage and pass through objects.
## Divine Soul
1 Divine Magic: Learn cleric spells as well, plus a spell from your affinity.
1 Favored by the Gods: Add 2d4 to a failed save or missed attack, once per rest.
6 Empowered Healing: Spend a sorcery point to reroll healing dice.
14 Otherworldly Wings: Spectral wings give you a flying speed.
18 Unearthly Recovery: Regain half your hit points when below half, once per long rest.
## Aberrant Mind
1 Psionic Spells: Extra spells always known, starting with Arms of Hadar and Mind Sliver.
1 Telepathic Speech: Talk mind to mind with a creature.
6 Psionic Sorcery: Cast psionic spells with sorcery points, silently.
6 Psychic Defenses: Resistance to psychic damage, and advantage against charm and fear.
14 Revelation in Flesh: Spend points to fly, swim, see the invisible, or squeeze through gaps.
18 Warping Implosion: Teleport and pull creatures in for force damage.
## Clockwork Soul
1 Clockwork Magic: Extra order-themed spells always known.
1 Restore Balance: Use your reaction to cancel advantage or disadvantage on a roll.
6 Bastion of Law: Spend points to give a creature a ward that soaks up damage.
14 Trance of Order: Attack rolls, checks and saves below 10 count as 10.
18 Clockwork Cavalcade: Summon spirits that heal, repair and end spells.

# Warlock
## Fiend
1 Dark One's Blessing: Gain temporary hit points when you drop a hostile creature to 0.
6 Dark One's Own Luck: Add a d10 to a check or save, once per rest.
10 Fiendish Resilience: Choose a damage type to resist after each rest.
14 Hurl Through Hell: Send a creature you hit through the lower planes for heavy psychic damage.
## Archfey
1 Fey Presence: Charm or frighten creatures near you.
6 Misty Escape: When damaged, turn invisible and teleport.
10 Beguiling Defenses: Immune to charm, and turn charm back on its caster.
14 Dark Delirium: Trap a creature in an illusory realm.
## Great Old One
1 Awakened Mind: Speak telepathically within 30 ft.
6 Entropic Ward: Give an attack against you disadvantage, and gain advantage if it misses.
10 Thought Shield: Resistance to psychic damage, and your thoughts can't be read.
14 Create Thrall: Charm an incapacitated humanoid indefinitely.
## Celestial
1 Bonus Cantrips: Light and Sacred Flame.
1 Healing Light: A pool of d6s for bonus-action healing.
6 Radiant Soul: Resistance to radiant; add your Charisma to radiant and fire spell damage.
10 Celestial Resilience: You and allies gain temporary hit points after rests.
14 Searing Vengeance: Rise from a death save with half your hit points and blind nearby enemies.
## Hexblade
1 *Hex Warrior: Medium armor, shields and martial weapons, and Charisma for attacks with your hex or pact weapon.
1 Hexblade's Curse: Curse a creature: extra damage, critical hits on 19 or 20 against it, and healing when it dies.
6 Accursed Specter: Raise a slain humanoid as a specter.
10 Armor of Hexes: When your cursed target hits you, it may miss instead.
14 Master of Hexes: Move your curse when the target dies.
## Undying Patron
1 Among the Dead: Learn Spare the Dying; undead hesitate to attack you.
6 Defy Death: Regain hit points when you succeed on a death save or stabilize someone.
10 Undying Nature: You barely need to breathe, eat or drink, and you age slowly.
14 Indestructible Life: Heal yourself as a bonus action.
## Undead Patron
1 Form of Dread: Transform for temporary hit points, frightening hits and immunity to fear.
6 Grave Touched: Turn damage necrotic, and add a die in your dread form.
10 Necrotic Husk: Resistance to necrotic, and once per long rest burst out instead of dropping.
14 Spirit Projection: Project your spirit for an hour.
## The Fathomless
1 Tentacle of the Deeps: A spectral tentacle that deals cold damage and slows.
1 Gift of the Sea: Swimming speed, and you breathe underwater.
6 Oceanic Soul: Resistance to cold, and talk to creatures underwater.
6 Guardian Coil: Use your reaction to have the tentacle soften damage to a creature.
10 Grasping Tentacles: Cast Evard's Black Tentacles and gain temporary hit points.
14 Fathomless Plunge: Teleport yourself and allies through water.
## Noble Genie
1 Genie's Vessel: A vessel you can rest inside, and extra damage once per turn.
6 Elemental Gift: Resistance tied to your genie, and fly as a bonus action.
10 Sanctuary Vessel: Bring allies into your vessel for a short rest.
14 Limited Wish: Cast any spell of 6th level or lower once per long rest.

# Wizard
## Abjurer
2 Abjuration Savant: Copy abjuration spells in half the time and gold.
2 Arcane Ward: A magical ward that absorbs damage, recharged by casting abjuration spells.
6 Projected Ward: Use your ward to protect an ally.
10 Improved Abjuration: Add proficiency to checks made for abjuration spells such as Counterspell.
14 Spell Resistance: Advantage on saves against spells, and resistance to spell damage.
## Bladesinger
2 Training in War and Song: Light armor, a one-handed melee weapon, and Performance.
2 Bladesong: Bonus action: add Intelligence to AC, move faster, and steady your concentration.
6 Extra Attack: Attack twice; one can be a cantrip.
10 Song of Defense: Spend a spell slot to reduce damage.
14 Song of Victory: Add Intelligence to melee weapon damage while in your Bladesong.
## Chronurgy
2 Chronal Shift: Use your reaction to make a creature reroll an attack, check or save.
2 *Temporal Awareness: Add your Intelligence to initiative.
6 Momentary Stasis: Freeze a creature in time.
10 Arcane Abeyance: Store a spell in a bead for later.
14 Convergent Future: Decide whether a roll succeeds, at the cost of exhaustion.
## Conjurer
2 Conjuration Savant: Copy conjuration spells in half the time and gold.
2 Minor Conjuration: Create a small nonmagical object.
6 Benign Transposition: Teleport, or swap places with a creature.
10 Focused Conjuration: Damage can't break your concentration on conjurations.
14 Durable Summons: Creatures you summon get 30 temporary hit points.
## Diviner
2 Divination Savant: Copy divination spells in half the time and gold.
2 Portent: After a long rest roll two d20s, and use them to replace any rolls.
6 Expert Divination: Casting divination spells regains a lower spell slot.
10 The Third Eye: Darkvision, see invisible, read any language, or ethereal sight.
14 Greater Portent: Roll three portent dice.
## Enchanter
2 Enchantment Savant: Copy enchantment spells in half the time and gold.
2 Hypnotic Gaze: Charm a creature near you with your gaze.
6 Instinctive Charm: Use your reaction to turn an attack onto another creature.
10 Split Enchantment: Single-target enchantments can target a second creature.
14 Alter Memories: Make a charmed creature forget it was charmed.
## Evoker
2 Evocation Savant: Copy evocation spells in half the time and gold.
2 Sculpt Spells: Shield allies from your evocation spells.
6 Potent Cantrip: Creatures that save against your cantrips still take half damage.
10 Empowered Evocation: Add your Intelligence to one damage roll of your evocation spells.
14 Overchannel: Deal maximum damage with a spell of 5th level or lower, at a cost.
## Graviturgy
2 Adjust Density: Make a creature lighter or heavier, changing its speed and strength.
6 Gravity Well: Move creatures 5 ft when your spells affect them.
10 Violent Attraction: Use your reaction to add damage to an attack or a fall.
14 Event Horizon: An aura that drags at enemies and slows them.
## Illusionist
2 Illusion Savant: Copy illusion spells in half the time and gold.
2 Improved Minor Illusion: Minor Illusion makes a sound and an image together.
6 Malleable Illusions: Change your illusions as an action.
10 Illusory Self: Use your reaction to make an attack hit an illusory double.
14 Illusory Reality: Make part of an illusion real for a minute.
## Necromancer
2 Necromancy Savant: Copy necromancy spells in half the time and gold.
2 Grim Harvest: Heal when your spells kill a creature.
6 Undead Thralls: Animate more, and stronger, undead.
10 Inured to Undeath: Resistance to necrotic damage, and your maximum hit points can't be lowered.
14 Command Undead: Take control of an undead creature.
## Order of Scribes
2 Wizardly Quill: A magic quill that copies spells quickly.
2 Awakened Spellbook: Change a spell's damage type, and cast rituals quickly.
6 Manifest Mind: A spectral mind you can see and cast through.
10 Master Scrivener: Make a spell scroll from your spellbook after a long rest.
14 One with the Word: Use your spellbook to avoid damage, at the cost of spells.
## Transmuter
2 Transmutation Savant: Copy transmutation spells in half the time and gold.
2 Minor Alchemy: Change the material of an object for a while.
6 Transmuter's Stone: A stone that grants darkvision, speed, a save or a resistance.
10 Shapechanger: Cast Polymorph on yourself without a slot.
14 Master Transmuter: Use your stone for a great transformation or healing.
## War Magic
2 Arcane Deflection: Use your reaction for +2 AC or +4 to a save.
2 *Tactical Wit: Add your Intelligence to initiative.
6 Power Surge: Store power to add force damage to spells.
10 Durable Magic: +2 to AC and saves while concentrating on a spell.
14 Deflecting Shroud: Arcane Deflection also deals force damage around you.

# Blood Hunter
## Order of the Ghostslayer
3 Rite of the Dawn: A radiant rite: your weapon sheds bright light 20 ft, you resist necrotic damage, and hits on undead add another hemocraft die.
3 Curse Specialist: One more use of Blood Maledict, and your curses work on creatures without blood.
7 Ethereal Step: At the start of your turn, step into the Ethereal for rounds equal to your Intelligence modifier: move through creatures and objects, and see and affect the Ethereal. Once per short rest (twice at 15th).
11 Brand of Sundering: Rite hits on your branded creature add another hemocraft die, and it can't move through creatures or objects.
15 Blood Curse of the Exorcist: A curse that frees an ally within 30 ft from being charmed, frightened or possessed (amplified: the culprit takes 3d6 psychic and may be stunned).
18 Rite Revival: Dropping to 0 hit points with an active rite ends the rite and leaves you at 1 instead.
## Order of the Lycan
3 Heightened Senses: Advantage on Perception checks that use hearing or smell.
3 Hybrid Transformation: Bonus action: your hybrid form for up to an hour, once per short rest: +1 melee damage (+2 at 11th, +3 at 18th) and advantage on Strength checks and saves; resist nonmagical, non-silvered bludgeoning, piercing and slashing; +1 AC without heavy armor; claws (1d6 slashing, 1d8 at 11th) that take your rite and Dexterity, with a bonus-action strike. Below half hit points, a DC 8 Wisdom save each turn or bloodlust makes you attack the nearest creature.
7 Stalker's Prowess: +10 ft speed, longer jumps, and +1 to hit with your claws (+2 at 11th, +3 at 18th), which count as magical with a rite.
11 Advanced Transformation: Transform twice per short rest, and regain 1 + Constitution hit points each turn while below half.
15 Brand of the Voracious: Advantage on the bloodlust save, and advantage on attacks against your branded creature while transformed.
18 Hybrid Transformation Mastery: Transform at will, for as long as you like, and learn the Blood Curse of the Howl.
## Order of the Mutant
3 Formulas: Learn four mutagen formulas (five at 7th, six at 11th, seven at 15th, eight at 18th).
3 Mutagencraft: Brew a mutagen when you finish a rest (two at 7th, three at 15th); drink one as a bonus action: its effect and side effect last until your next rest.
7 Strange Metabolism: Immune to poison damage and being poisoned, and once per long rest ignore a mutagen's side effect for a minute.
11 Brand of Axiom: Your brand ends illusions hiding the creature, and a shapechanged creature must make a Wisdom save or revert and be stunned.
15 Blood Curse of Corrosion: A curse that poisons a creature (Constitution save each turn); amplified, 4d6 necrotic and again on each failed save.
18 Exalted Mutation: Bonus action: swap one mutagen in you for another you know, Intelligence modifier times per long rest.
## Order of the Profane Soul
3 Otherworldly Patron: Choose a patron (Archfey, Fiend, Great Old One, Undying, Celestial or Hexblade): it shapes your order's features.
3 Pact Magic: Warlock spells with Intelligence from a few slots that come back on a short rest (1st level at 3rd, 2nd at 7th, 3rd at 13th, 4th at 19th).
3 Rite Focus: With a rite active, your weapon is your spellcasting focus, with a benefit from your patron.
7 Mystic Frenzy: After casting a cantrip with your action, make a weapon attack as a bonus action.
7 Revealed Arcana: Cast your patron's spell (Blur, Scorching Ray, Detect Thoughts, Blindness/Deafness, Lesser Restoration or Branding Smite) with a pact slot, once per long rest.
11 Brand of the Sapping Scar: Your branded creature has disadvantage on saves against your warlock spells.
15 Unsealed Arcana: Cast your patron's spell (Slow, Fireball, Haste, Bestow Curse, Revivify or Blink) without a slot, once per long rest.
18 Blood Curse of the Souleater: When a creature dies within 30 ft, your reaction gives your weapon attacks advantage until your next turn (amplified: regain a spell slot).

# Force Wielder
## Assassin Tradition
3 Juyo Form: Sneak Attack with melee weapons (dice from half your level, like a rogue's).
6 Force Teleport: In dim light or darkness, teleport 60 ft to another shadowy space as a bonus action, with advantage on your next melee attack.
11 Force Shroud: Action: invisible for up to 10 minutes, until you're hurt, attack, cast or use a force ability.
17 Juyo Mastery: Reaction: attack a creature within 5 ft when someone else hits it.
## Consular Tradition
3 Shii-Cho Form: Saves against your force abilities have disadvantage, and Force Push moves creatures 15 ft.
6 Saber Throw: Throw your weapon to make two melee attacks at creatures within 30 ft; it comes back.
11 Force Lightning: 3 Force Points: Lightning Bolt with no material components (+1 point per level higher).
17 Force Crush: Once per long rest, spend 1 to 10 Force Points: a creature within 30 ft takes 2d10 force per point (Constitution save for half).
## Guardian Tradition
3 Soresu Form: Light armor proficiency, keeping Unarmored Defense in it, and Deflect Missiles no longer takes your reaction.
6 Force Interception: Reaction: leap beside an ally within 15 ft who's hit and cut the damage by 1d10 + your level.
11 Soresu Mastery: Dropping to 0 hit points, spend 1 Force Point to stay at 1.
17 Force Barrier: Reaction and 4 Force Points: a barrier on you or someone within 60 ft absorbing ten times your Wisdom modifier in damage (concentration).
## Marauder Tradition
3 Ataru Form: Add your ability modifier to off-hand attack damage, and 1 Force Point makes two off-hand attacks.
6 Force Enhanced Strikes: Once a turn, 1 Force Point adds your force die to a hit.
11 Ataru Adept: Attack three times when you take the Attack action.
17 Ataru Mastery: Once a turn, reroll a missed attack with a Force Wielder weapon.
## Sentinel Tradition
3 Shien Form: +2 damage with a one-handed Force Wielder weapon and nothing else in hand, and add Wisdom to initiative.
6 Force Choke: Force Stun also deals your force die + Wisdom damage.
11 Precognition: Reaction when hit in melee: double Wisdom in your Unarmored Defense against it.
17 Shien Mastery: Blindsight 10 ft, Force Push as a 15 ft cone that knocks prone, and double Wisdom on Perception checks.

# Lingering Soul
## Calling of the Poltergeist
1 Poltergeist Aspect: Your Aspect is Strength, Dexterity or Intelligence; proficiency in Strength saves.
1 Implements of Anger: Proficiency with three melee weapons (two more at 6th, 11th and 15th).
1 Haunt: Mage Hand; action: hurl an object up to 10 lb 30 ft (Aspect attack, 1d4 + Aspect, or the weapon's damage), or tear one from a creature's grip (Strength save). Two objects or two throws from 6th.
6 Spectral Warrior: Bonus action: nearby armor and gear assemble around you and work as if worn.
11 Phantasmic Force: Hurl a Large or smaller creature 30 ft (Strength save): 1d8 per 10 ft and prone if it hits something, and maybe a second creature. Aspect modifier times per short rest.
15 Torrent of Rage: For a minute, enemies that come or start within 30 ft take 1d6 slashing, 1d6 piercing and 1d6 bludgeoning. Once per long rest.
## Calling of the Spirit Guardian
1 Spirit Guardian Aspect: Your Aspect is Wisdom or Charisma; proficiency in Charisma saves.
1 Invoke Smite: Action: a weapon within 30 ft deals +1d8 radiant (necrotic if you're evil) on its next hit (more dice at 6th, 11th and 15th).
1 Sympathetic Mending: Action: heal a creature within 30 ft 1d8 + Aspect (more dice and uses as you level: twice per long rest, up to five).
6 Divine Barrier: Reaction: add your Aspect to your host's AC or save against an attack, ending the possession.
11 Consecrated Emanation: For a minute, a 15 ft aura halves enemies' speed and deals 3d6 radiant or necrotic (Wisdom save for half). Once per short rest.
15 Savior Spirit: Allies within 30 ft regain 1 hit point on a death save of 18 or higher.
15 Guardian Transformation: For 10 minutes, your host gets your ghostly resistances, immunities, movement through objects and a fly speed. Once per long rest.
## Calling of the Wraith
1 Wraith Aspect: Your Aspect is Dexterity, Intelligence or Charisma; proficiency in Intelligence saves.
1 Scything Claw: Action: an Aspect melee attack for 1d8 + Aspect necrotic, healing you half of it (2d8 at 6th, 3d8 at 11th, 4d8 at 15th).
6 Shadow of the Grave: Darkvision 60 ft and resistance to cold and necrotic, but disadvantage in direct sunlight; your glow goes out.
11 Aura of Midnight: Put out flames within 30 ft, Hide as a bonus action in dim light, and gain temporary hit points when a creature dies near you in the dark.
15 Create Specter: Raise a violently killed humanoid as a specter under your command (up to your Aspect modifier of them).

# Polar Werebear
## Ice Bear
1 Ice Bear: +1 Constitution and proficiency in Athletics. Under the full moon, +1 AC and 1d6 temporary hit points.
## Sea Bear
1 Sea Bear: +1 Dexterity and proficiency in Survival. Under the full moon, speed 50 ft as a hybrid (60 ft as a bear) and +2 initiative.
`;

/* { Class: { Subclass: [[level, name, summary, auto], ...] } } */
export const SUB_FEATURES = (() => {
  const out = {};
  let cls = "", subs = [];
  for (const raw of RAW.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("## ")) { subs = line.slice(3).split(" | ").map((s) => s.trim()); for (const s of subs) (out[cls] ||= {})[s] = []; continue; }
    if (line.startsWith("# ")) { cls = line.slice(2).trim(); subs = []; continue; }
    const m = line.match(/^(\d+) (\*?)([^:]+?): (.+)$/);
    if (m) for (const s of subs) out[cls][s].push([Number(m[1]), m[3].trim(), m[4].trim(), m[2] === "*"]);
  }
  return out;
})();

/* The features of a class's subclass, or null if we don't have them. */
export const subclassFeatures = (cls, sub) => SUB_FEATURES[cls]?.[sub] || null;
