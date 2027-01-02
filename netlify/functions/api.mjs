// DM Table API: one function, stored in Netlify Blobs (no external database).
//   POST   /api/table             create a table                 { pin }
//   POST   /api/login/CODE        DM sign-in                     { pin }
//   GET    /api/state/CODE        players poll (hidden info stripped)
//   POST   /api/sea/CODE          ships and voyages: { do, pid?, ... } (sea.js seaAction; players with pid, the DM with x-pin)
//   PUT    /api/state/CODE        DM saves state                 header x-pin
//   PUT    /api/map/CODE          DM uploads map image           header x-pin
//   GET    /api/map/CODE          map image
//   PUT    /api/fog/CODE          DM uploads fog mask (PNG)      header x-pin
//   GET    /api/fog/CODE          fog mask
//   PUT    /api/img/CODE/ID       DM uploads a token image       header x-pin
//   GET    /api/img/CODE/ID       token image
//   DELETE /api/img/CODE/ID       remove a token image           header x-pin
//   POST   /api/initiative/CODE   a player sends their initiative { id, init }
//   GET    /api/subs/CODE         DM reads submitted initiatives header x-pin
//   POST   /api/roll/CODE         add a roll to the feed         { label, total, detail, nat, pid | dm }
//   GET    /api/feed/CODE         DM reads the whole feed        header x-pin
//   DELETE /api/feed/CODE         DM clears the feed             header x-pin
//   GET    /api/sheet/CODE/PID    a player's notes, spell slots and spells
//   PUT    /api/sheet/CODE/PID    save them (compare-and-set on rev) { rev, sheet }
//   GET    /api/sheets/CODE       DM reads every player's sheet  header x-pin
//   POST   /api/hp/CODE           a player sends an HP change to the DM  { id, hp, maxHp }
//   GET    /api/campdoc/CODE      DM reads the campaign details and session log  header x-pin
//   PUT    /api/campdoc/CODE      DM saves them                  { doc }
//   GET    /api/campaign/CODE     what the DM has chosen to share with players
//   POST   /api/ping/CODE         a player pings a spot on the map  { x, y, pid?, id? }
//   GET    /api/pings/CODE        recent pings (they fade after a few seconds)
//   GET/PUT /api/bestiary/CODE    the DM's library of NPCs and enemies (stat blocks)  { doc: { creatures: [...] } }   header x-pin
//   POST   /api/move/CODE         a player asks to move their character  { id, path: [[x, y]...], dash? }  (or just { id, x, y } with no grid)
//   GET    /api/moveinfo/CODE/PID how far this character can move right now  (the player)
//   DELETE /api/move/CODE/PID     cancel or clear a move request   (the player, or the DM with x-pin)
//   GET    /api/locs/CODE         DM reads the saved locations (maps, grid, fog, token spots)  header x-pin
//   PUT    /api/locs/CODE         DM saves them                  { doc }
//   PUT|GET|DELETE /api/map/CODE/LOC, /api/fog/CODE/LOC, /api/thumb/CODE/LOC   a location's own files
//   POST   /api/playerlogin/CODE  player logs into a character   { pid, pin } -> { token }
//   GET    /api/logins/CODE       DM: which characters have a PIN  header x-pin
//   PUT    /api/logins/CODE/PID   DM sets a character's PIN      { pin }
//   DELETE /api/logins/CODE/PID   DM removes it
//   GET    /api/library/CODE      the table's spell library
//   PUT    /api/library/CODE      DM replaces the spell library  { spells }
//   POST   /api/account/register  create a DM account       { name, password } -> { token }
//   POST   /api/account/login     sign in                    { name, password } -> { token }
//   GET    /api/account/me        the account's campaigns    header x-acct
//   POST   /api/account/campaigns        new campaign        { name } -> { code }
//   PUT    /api/account/campaigns/CODE   rename              { name }
//   DELETE /api/account/campaigns/CODE   leave/delete it
//   POST   /api/account/claim     add an older table to the account  { code, pin }
//   POST   /api/account/password  change the password       { old, next } -> { token }
//   GET    /api/account/characters        the account's character library
//   POST   /api/account/characters        new character      { name } -> { id }
//   PUT    /api/account/characters/ID     rename             { name }
//   DELETE /api/account/characters/ID     delete (not while it is in a campaign)
//   GET|PUT /api/account/char/ID          a character's sheet, notes, spells (compare-and-set on rev)
//   GET    /api/account/bestiary      every creature from every campaign on the account (the DM's monster library)
//   GET    /api/account/items         every item in every inventory of the account's campaigns (the DM's item library)
//   POST   /api/account/join              ask to join a campaign with a character  { code, charId }
//   DELETE /api/account/playing/CODE      leave a campaign, or cancel the request
//   POST   /api/join/CODE                 DM answers a request     { action: "approve"|"deny", reqId, pid }
//   DELETE /api/join/CODE/PID             DM unlinks a character from the table
//   POST   /api/buy/CODE          a player asks to buy from an open shop  { id, shop, item, qty } -> { key }
//   DELETE /api/buy/CODE/KEY      the DM answered it, or the player cancels it
//   GNG (Guild vs Ghosts) battles, a standalone war game. Anyone with the code can watch; the DM (owner account) and the
//   two seated players can save. Seats are claimed with a name and get a seat token (header x-seat).
//   POST   /api/gng                       DM account creates a battle  { name } -> { code }
//   GET    /api/gnglist                   the account's battles
//   GET    /api/gng/CODE?since=VER        the battle (or { same: true } when nothing changed)
//   PUT    /api/gng/CODE                  save it (compare-and-set on ver)   { ver, state }
//   PUT    /api/gng/CODE/name             DM renames it                      { name }
//   DELETE /api/gng/CODE                  DM deletes it
//   POST   /api/gng/CODE/seat             claim an army                      { side: 0|1, name } -> { token }
//   DELETE /api/gng/CODE/seat?side=N      leave a seat (the player) or free it (the DM)
//   POST   /api/gng/CODE/ai               the computer plays an army         { side, on }  (DM, or the other army's player)
//   GET|PUT /api/gngformats               the DM account's saved setup formats  { formats }
//   GET    /api/dmperks/CODE              what this DM account may do here  -> { rig }   (DM only)
// The DM's quiet dice ("rig" on /api/act: "works" = attacks hit and targets fail their saves, "fails" = the reverse) work only
// for DM accounts named in the DM_FUDGE_ACCOUNTS environment variable (names, comma-separated), on tables those accounts own
// (signed in with the account, or with the table's PIN).
// Players' results and the combat log look the same either way; only the DM's own record says so.
// A DM proves who they are with either the table PIN or "acct:<token>" in the x-pin header; the token only
// works for tables the account owns. Player requests for a locked character carry the header x-player.
import { raceById, effAbilities, raceSpells, racePerText, useRaceSpell } from "../../public/races.js";
import { cleanSea, seaForPlayers, seaAction } from "../../public/sea.js";
import { cleanLyc, lycAttacks, lycLimits } from "../../public/lycan.js";
import { cleanGearList, gearAttack, weaponOf } from "../../public/gear.js";
import { ridersFor, smiteDice, oneOfEach, flourishNote } from "../../public/riders.js";
import { cleanStyles } from "../../public/styles.js";
import { subclassEffects } from "../../public/subeffects.js";
import { cleanFeats, featTotals } from "../../public/feats.js";
import { classEffects, cleanCls } from "../../public/classfeatures.js";
import { cleanClasses } from "../../public/multiclass.js";
import { cleanHb, cleanRequests, protectHomebrew, hbActive } from "../../public/homebrew.js";
import { withGear, plainStats, hasGearAttacks, shieldBonus, COINS, cleanItemList, overCap, itemForPlayers } from "../../public/npcgear.js";
import { entryFromAct, isFightRoll, logForPlayers, LOG_MAX } from "../../public/combatlog.js";
import { getStore } from "@netlify/blobs";
import { parseDefenses, classifySpell, resolveAction, applyDefenses, summarize, pcFromSheet, parseBonus, parseDamageText, parseAc, parseSaveList, modOf } from "../../public/actionrules.js";
import { tablesOf, runSurge, isWildSorcerer, wildRule, sorcererSpell } from "../../public/surge.js";

const reply = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
const fail = (status, error) => reply({ error }, status);

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const makeCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => ALPHABET[b % ALPHABET.length]).join("");
const cleanId = (s) => String(s || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 24);

async function hash(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const blankState = () => ({
  rev: 1,
  mapRev: 0,
  mapW: 0,
  mapH: 0,
  mapOn: false,
  subT: 0,
  feedOn: false,
  campRev: 0,
  freeExplore: false,
  moveResults: {},
  locId: "",
  locName: "",
  objectives: [],
  grid: { on: false, size: 60, snap: false, opacity: 0.3, dark: false, ox: 0, oy: 0, areas: [] },
  fog: { on: false, rev: 0 },
  ents: [],
  inv: { stash: [], dm: [] },
  init: { list: [], turnId: null, round: 1, on: false },
});

// What players are allowed to see: no hidden tokens, no enemy/NPC HP, no DM-only items.
function publicView(s) {
  const visible = new Set();
  const ents = (s.ents || [])
    .filter((e) => !e.hidden)
    .map((e) => {
      visible.add(e.id);
      const { pdc, prange, pauto, noticed, ...rest } = e;   // the DM's Perception notes
      return e.type === "pc" ? rest : { ...rest, hp: null, maxHp: null, initMod: undefined, cid: undefined, ac: undefined };   // players don't see enemy HP, initiative bonuses, or which library entry a token came from
    });
  const forPlayers = (list) => (Array.isArray(list) ? list : []).map(itemForPlayers);   // (an item's dormant powers stay with the DM)
  const clog = logForPlayers(s.clog, s.ents);   // (hidden tokens unnamed; no one's remaining hit points are in it anyway)
  const inv = { stash: forPlayers(s.inv?.stash) };
  for (const e of ents) if (e.type === "pc") inv[e.id] = forPlayers(s.inv?.[e.id]);
  const init = s.init || {};
  // An NPC's shop the DM has opened: everything it isn't using itself is for sale. (Other NPC and enemy inventories stay hidden.)
  const shopView = (Array.isArray(s.shops) ? s.shops : []).map((id) => {
    const e = (s.ents || []).find((x) => x.id === id && x.type !== "pc");
    return e ? { id, name: e.name, items: (s.inv?.[id] || []).filter((it) => it && typeof it === "object" && it.use !== true).map(({ use, ...it }) => itemForPlayers(it)) } : null;
  }).filter(Boolean);
  return {
    ...s,
    ver: undefined,   // (the DM screens' sync counter)
    wild: undefined,   // (the DM's wild magic tables: a surge is a surprise)
    ents,
    inv,
    clog,
    shopView,
    objectives: (s.objectives || []).filter((o) => !o.hidden).map(({ loc, ...o }) => o),   // which saved map an objective is tied to is the DM's business
    sea: seaForPlayers(s.sea),   // ships and voyages: a foe's ship only as it looks, no event table
    init: {
      ...init,
      list: (init.list || []).filter((i) => visible.has(i.id)),
      turnId: visible.has(init.turnId) ? init.turnId : null,
    },
  };
}

const KB = 1024;
const MAX_MAP = 4.6 * KB * KB;
const MAX_FOG = 600 * KB;
const MAX_IMG = 400 * KB;
const MAX_THUMB = 150 * KB;
const MAX_PANO = 4.6 * KB * KB;   // a 360° photo (twice as wide as it is tall), shrunk by the page to fit one request
const MAX_PANOS = 60;             // per table
const MAX_VIDEO = 4 * KB * KB;   // a looping video map; the hosting platform limits a request to about 6 MB once encoded for transfer

/* Roll feed. Each roll is its own blob whose KEY carries the data, so one list call reads
   the whole feed and two rolls at the same moment can never overwrite each other. */
const FEED_MAX = 60;
const feedPrefix = (room) => `roll/${room}/`;
const feedKeys = async (store, room) =>
  (await store.list({ prefix: feedPrefix(room) })).blobs.map((b) => b.key).sort();
const keyTime = (key, room) => {
  const n = feedPrefix(room).length;
  return Number(key.slice(n, n + 13)) || 0;
};
function decodeRoll(key, room) {
  try {
    const o = JSON.parse(Buffer.from(key.slice(feedPrefix(room).length + 14), "base64url").toString("utf8"));
    return { ...o, t: keyTime(key, room) };
  } catch { return null; }
}
const readFeed = (keys, room, limit) =>
  keys.slice(-limit).reverse().map((k) => decodeRoll(k, room)).filter(Boolean);

/* Player logins: the DM gives a character a PIN. Only a salted hash is stored. The login token is
   derived from that hash, so changing the PIN signs the old devices out. */
const loginKey = (room, pid) => `login/${room}/${pid}`;
const pinHash = (room, pid, pin) => hash(`${room}|${pid}|${pin}`);
const tokenOf = (login) => hash(`tok|${login.pinHash}`);
const WINDOW = 10 * 60 * 1000;

/* Spell library */
const cleanLib = (list) =>
  (Array.isArray(list) ? list : []).slice(0, 1500).map((p) => ({
    name: str(p?.name, 80).trim(),
    level: int(p?.level, 0, 9),
    school: str(p?.school, 30),
    time: str(p?.time, 40),
    range: str(p?.range, 40),
    comp: str(p?.comp, 60),
    dur: str(p?.dur, 40),
    classes: str(p?.classes, 60),
    desc: str(p?.desc, 4000),
  })).filter((p) => p.name);

/* Player sheets: notes, spell slots and known spells. One blob per character, saved with a
   revision check so the DM and the player can both edit without overwriting each other. */
const ABIL = ["str", "dex", "con", "int", "wis", "cha"];
const SKILL_KEYS = ["acrobatics", "animal", "arcana", "athletics", "deception", "history", "insight", "intimidation", "investigation",
  "medicine", "nature", "perception", "performance", "persuasion", "religion", "sleight", "stealth", "survival"];
const num = (v, lo, hi, def) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
const rid = () => Math.random().toString(36).slice(2, 9);

/* The character sheet proper: identity, abilities, saves, skills, combat numbers, attacks, text. */
/* Which race a character has, and the choices made for it. Only races we know are kept; the bonuses are worked out from these, never stored. */
function cleanRace(r) {
  const known = typeof r?.id === "string" ? raceById(r.id) : null, id = known ? r.id : r?.id === "custom" ? "custom" : "";
  const picks = {};
  if (known) for (const ch of known.choices) {
    const v = r.picks?.[ch.key];
    if (ch.kind === "opt") { if (ch.options.some((o) => o.id === v)) picks[ch.key] = v; }
    else picks[ch.key] = (Array.isArray(v) ? v : []).slice(0, ch.count).map((x) => str(x, 20));
  }
  const custom = {};
  if (id === "custom") for (const k of ABIL) { const n = num(r?.custom?.[k], -10, 10, 0); if (n) custom[k] = n; }
  const hb = cleanHb(r?.hb);
  const used = {};   // racial spells cast since the last rest
  if (known?.spells && r?.used && typeof r.used === "object") for (const [k, v] of Object.entries(r.used).slice(0, 12)) { const n = num(v, 0, 20, 0); if (/^[a-z-]{1,30}$/.test(k) && n) used[k] = n; }
  return { id, picks, custom, used, ...(hb ? { hb } : {}) };
}

function cleanChar(c) {
  const mcl = cleanClasses(c?.classes);   // several classes: the first is the main one, the levels add up
  c = c && typeof c === "object" ? c : {};
  const info = c.info || {}, ab = c.abilities || {}, sv = c.saves || {}, sk = c.skills || {};
  const cb = c.combat || {}, tx = c.text || {}, co = c.coins || {};
  const abilities = {}, saves = {};
  for (const k of ABIL) { abilities[k] = num(ab[k], 1, 30, 10); saves[k] = !!sv[k]; }
  const skills = {};
  for (const k of SKILL_KEYS) { const v = num(sk[k], 0, 2, 0); if (v) skills[k] = v; }
  return {
    race: cleanRace(c.race),
    classes: mcl,
    requests: cleanRequests(c.requests),
    gear: cleanGearList(c.gear),
    items: cleanItemList(c.items),   // the character's own equipment, from before a campaign (it moves to the DM's inventory on joining one)
    feats: cleanFeats(c.feats),
    cls: cleanCls(c.cls),
    styles: cleanStyles(c.styles),   // fighting styles chosen for class features (styles.js)
    lyc: cleanLyc(c.lyc),   // lycanthropy, from the DM (players can't change it)
    info: {
      class: mcl.length ? mcl[0].cls : str(info.class, 40), subclass: mcl.length ? mcl[0].sub : str(info.subclass, 60), race: str(info.race, 40), background: str(info.background, 40),
      alignment: str(info.alignment, 40), player: str(info.player, 40), xp: str(info.xp, 20), level: mcl.length ? Math.min(20, mcl.reduce((t, e) => t + e.level, 0)) : num(info.level, 1, 20, 1),
      portrait: str(info.portrait, 20),   // (when the portrait last changed: the picture itself is its own file, pic/<where the sheet lives>)
    },
    look: Object.fromEntries(LOOKS.map((k) => [k, str(c.look?.[k], 40)])),
    abilities, saves, skills,
    combat: {
      ac: num(cb.ac, 0, 40, 10), acMode: ["auto", "typed"].includes(cb.acMode) ? cb.acMode : "", speed: cb.speed === undefined ? "30 ft" : str(cb.speed, 30), initMisc: num(cb.initMisc, -10, 20, 0),
      hitDice: str(cb.hitDice, 30), deathS: num(cb.deathS, 0, 3, 0), deathF: num(cb.deathF, 0, 3, 0),
      inspiration: !!cb.inspiration, tempHp: num(cb.tempHp, 0, 999, 0),
      hp: cb.hp == null || cb.hp === "" ? null : num(cb.hp, 0, 9999, 0), maxHp: cb.maxHp == null || cb.maxHp === "" ? null : num(cb.maxHp, 1, 9999, 1),
    },
    cast: ABIL.includes(c.cast) ? c.cast : "",
    attacks: (Array.isArray(c.attacks) ? c.attacks : []).slice(0, 12)
      .map((a) => ({ id: cleanId(a?.id) || rid(), name: str(a?.name, 40), bonus: str(a?.bonus, 10), damage: str(a?.damage, 40) })),
    text: {
      features: str(tx.features, 3000), profs: str(tx.profs, 1500), traits: str(tx.traits, 600), ideals: str(tx.ideals, 600),
      bonds: str(tx.bonds, 600), flaws: str(tx.flaws, 600), backstory: str(tx.backstory, 12000),
      appearance: str(tx.appearance, 1500), quote: str(tx.quote, 240), allies: str(tx.allies, 1500),
    },
    coins: { cp: num(co.cp, 0, 9999999, 0), sp: num(co.sp, 0, 9999999, 0), ep: num(co.ep, 0, 9999999, 0), gp: num(co.gp, 0, 9999999, 0), pp: num(co.pp, 0, 9999999, 0) },
  };
}

const blankSheet = () => ({ rev: 0, notes: [], slots: {}, spells: [], char: cleanChar({}) });
// Sheets saved before the character sheet existed get filled in with defaults when read.
const readSheet = (raw) => (raw ? { ...cleanSheet(raw), rev: raw.rev || 0 } : blankSheet());
const str = (v, n) => String(v ?? "").slice(0, n);
const int = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v)) || 0));
const LOOKS = ["age", "height", "weight", "eyes", "hair", "skin"];
const NOTE_KINDS = ["people", "places", "clues", "quests", "loot"];
function cleanSheet(s) {
  const id = (v) => cleanId(v) || Math.random().toString(36).slice(2, 9);
  const notes = (Array.isArray(s.notes) ? s.notes : []).slice(0, 60)
    .map((n) => ({ id: id(n?.id), title: str(n?.title, 80), body: str(n?.body, 6000), kind: NOTE_KINDS.includes(n?.kind) ? n.kind : "", ...(n?.pin ? { pin: true } : {}) }));
  const slots = {};
  for (let l = 1; l <= 9; l++) {
    const x = s.slots?.[l];
    const max = int(x?.max, 0, 20);
    if (max > 0) slots[l] = { max, used: int(x?.used, 0, max) };
  }
  const spells = (Array.isArray(s.spells) ? s.spells : []).slice(0, 200)
    .map((p) => ({ id: id(p?.id), name: str(p?.name, 60).trim(), level: int(p?.level, 0, 9), note: str(p?.note, 160), prepared: !!p?.prepared }))
    .filter((p) => p.name);
  return { notes, slots, spells, char: cleanChar(s.char) };
}

/* Campaign details and session log. DM-only document; players only ever receive the parts the DM shared. */
const CAMP_SHARE = ["overview", "premise", "themes", "setting", "factions", "rules", "notes"];
const CAMP_ALL = [...CAMP_SHARE, "secrets"];                       // "secrets" can never be shared
const SESS_SHARE = ["recap", "accomplished", "learned", "earned", "npcs", "threads"];
const SESS_ALL = [...SESS_SHARE, "dmnotes"];                       // "dmnotes" can never be shared
/* The structured parts of a creature's stat block: attacks, special abilities and spellcasting. */
const ATTACK_KINDS = ["melee", "ranged", "either", "spell", "save", "other"];
const FEATURE_TYPES = ["trait", "action", "bonus", "reaction", "legendary"];
const numOrNull = (v, lo, hi) => { if (v === "" || v === null || v === undefined) return null; const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };
const sid = (x) => cleanId(x?.id) || Math.random().toString(36).slice(2, 9);
function cleanStructured(c) {
  const arr = (a, max, fn) => (Array.isArray(a) ? a : []).slice(0, max).map((x) => (x && typeof x === "object" ? fn(x) : null)).filter(Boolean);
  const attacks = arr(c.attacks, 30, (a) => {
    const sv = a.save && typeof a.save === "object" && ABIL.includes(a.save.ability) ? { ability: a.save.ability, dc: numOrNull(a.save.dc, 1, 40) ?? 10, onSave: str(a.save.onSave, 80) } : null;
    return { id: sid(a), name: str(a.name, 60), kind: ATTACK_KINDS.includes(a.kind) ? a.kind : "melee", bonus: numOrNull(a.bonus, -10, 40), reach: str(a.reach, 60),
      damage: arr(a.damage, 4, (d) => ({ dice: str(d.dice, 30), type: str(d.type, 40) })), save: sv, notes: str(a.notes, 600) };
  });
  const features = arr(c.features, 40, (f) => ({ id: sid(f), name: str(f.name, 60), type: FEATURE_TYPES.includes(f.type) ? f.type : "trait", uses: str(f.uses, 40), cost: numOrNull(f.cost, 1, 3) ?? 1, text: str(f.text, 1500) }));
  let spellcasting = null;
  if (c.spellcasting && typeof c.spellcasting === "object") {
    const sc = c.spellcasting, slots = {};
    for (let l = 1; l <= 9; l++) { const n = numOrNull(sc.slots?.[l], 0, 9); if (n) slots[l] = n; }
    spellcasting = { ability: ABIL.includes(sc.ability) ? sc.ability : "", dc: numOrNull(sc.dc, 1, 40), atk: numOrNull(sc.atk, -5, 30), level: numOrNull(sc.level, 1, 20), innate: !!sc.innate, slots,
      spells: arr(sc.spells, 60, (sp) => ({ id: sid(sp), name: str(sp.name, 60), level: numOrNull(sp.level, 0, 9) ?? 0, uses: str(sp.uses, 30), note: str(sp.note, 160) })) };
  }
  return { attacks, features, spellcasting };
}

/* The DM's library of NPCs and enemies: stat blocks kept for the whole campaign. Private to the DM. */
function cleanCreatures(d) {
  const list = Array.isArray(d?.creatures) ? d.creatures : [];
  const creatures = list.slice(0, 400).map((c) => {
    if (!c || typeof c !== "object") return null;
    const ab = c.abilities && typeof c.abilities === "object" ? c.abilities : {};
    const abilities = {};
    for (const k of ABIL) abilities[k] = num(ab[k], 1, 30, 10);
    return {
      id: cleanId(c.id) || Math.random().toString(36).slice(2, 9),
      type: c.type === "npc" ? "npc" : "enemy",
      name: str(c.name, 60), kind: str(c.kind, 100), tags: str(c.tags, 120), role: str(c.role, 120),
      ac: str(c.ac, 30), hp: num(c.hp, 0, 9999, 0), hpNote: str(c.hpNote, 40), speed: str(c.speed, 80), abilities,
      saves: str(c.saves, 120), skills: str(c.skills, 200), resist: str(c.resist, 250), senses: str(c.senses, 200), languages: str(c.languages, 200), cr: str(c.cr, 12),
      traits: str(c.traits, 4000), actions: str(c.actions, 4000), extra: str(c.extra, 4000),
      wants: str(c.wants, 1000), secret: str(c.secret, 1000), voice: str(c.voice, 500), notes: str(c.notes, 3000),
      count: num(c.count, 1, 20, 1), updated: num(c.updated, 0, 9e15, 0),
      ...cleanStructured(c),
    };
  }).filter(Boolean);
  const seen = new Set();   // every creature needs its own id
  for (const c of creatures) { while (seen.has(c.id)) c.id = Math.random().toString(36).slice(2, 9); seen.add(c.id); }
  return { creatures };
}
const readBestiary = (raw) => ({ rev: raw?.rev || 0, ...cleanCreatures(raw) });

/* A session plan: the DM's prep for a session. It is private: players never receive any of it. */
const BEAT_KINDS = ["scene", "combat", "social", "explore", "puzzle", "reveal"];
const DIALOGUE_KINDS = ["read", "say", "option", "other"];
function cleanPlan(p) {
  p = p && typeof p === "object" ? p : {};
  const list = (arr, max, fn) => (Array.isArray(arr) ? arr : []).slice(0, max).map((x) => (x && typeof x === "object" ? fn(x) : null)).filter(Boolean);
  const id = (x) => cleanId(x?.id) || Math.random().toString(36).slice(2, 9);
  return {
    goal: str(p.goal, 4000), strongStart: str(p.strongStart, 4000), notes: str(p.notes, 8000),
    beats: list(p.beats, 80, (b) => ({ id: id(b), locId: cleanId(b.locId), text: str(b.text, 1500), kind: BEAT_KINDS.includes(b.kind) ? b.kind : "scene", note: str(b.note, 3000), done: !!b.done })),
    secrets: list(p.secrets, 80, (b) => ({ id: id(b), text: str(b.text, 1500), done: !!b.done })),
    places: list(p.places, 40, (b) => ({ id: id(b), name: str(b.name, 80), notes: str(b.notes, 3000), locId: cleanId(b.locId) })),
    npcs: list(p.npcs, 60, (b) => ({ id: id(b), lib: cleanId(b.lib), name: str(b.name, 80), role: str(b.role, 120), wants: str(b.wants, 1000), secret: str(b.secret, 1000), voice: str(b.voice, 500), notes: str(b.notes, 3000) })),
    dialogue: list(p.dialogue, 80, (b) => ({ id: id(b), kind: DIALOGUE_KINDS.includes(b.kind) ? b.kind : "say", who: str(b.who, 80), text: str(b.text, 3000) })),
    enemies: list(p.enemies, 40, (b) => {
      const ab = b.abilities && typeof b.abilities === "object" ? b.abilities : {};
      const abilities = {};
      for (const k of ABIL) abilities[k] = num(ab[k], 1, 30, 10);
      return { id: id(b), lib: cleanId(b.lib), name: str(b.name, 60), kind: str(b.kind, 100), ac: str(b.ac, 30), hp: num(b.hp, 0, 9999, 0), hpNote: str(b.hpNote, 40), speed: str(b.speed, 80),
        abilities, saves: str(b.saves, 120), skills: str(b.skills, 200), resist: str(b.resist, 250), senses: str(b.senses, 200), languages: str(b.languages, 200),
        cr: str(b.cr, 12), traits: str(b.traits, 4000), actions: str(b.actions, 4000), extra: str(b.extra, 4000), count: num(b.count, 1, 20, 1) };
    }),
    rewards: list(p.rewards, 60, (b) => ({ id: id(b), text: str(b.text, 1000), done: !!b.done })),
  };
}

const campField = (f, shareable) => ({ text: str(f?.text, 20000), shared: shareable && !!f?.shared });
function cleanCamp(d) {
  d = d && typeof d === "object" ? d : {};
  const c = d.campaign || {};
  const campaign = { name: str(c.name, 80), fields: {} };
  for (const k of CAMP_ALL) campaign.fields[k] = campField(c.fields?.[k], CAMP_SHARE.includes(k));
  const sessions = (Array.isArray(d.sessions) ? d.sessions : []).slice(0, 300).map((x) => {
    const fields = {};
    for (const k of SESS_ALL) fields[k] = campField(x?.fields?.[k], SESS_SHARE.includes(k));
    return { id: cleanId(x?.id) || Math.random().toString(36).slice(2, 9), number: Math.min(9999, Math.max(0, Math.round(Number(x?.number)) || 0)), title: str(x?.title, 120), date: str(x?.date, 20), fields, plan: cleanPlan(x?.plan) };
  });
  return { campaign, sessions };
}
const readCamp = (raw) => (raw ? { ...cleanCamp(raw), rev: raw.rev || 0 } : { ...cleanCamp({}), rev: 0 });
function sharedCamp(d) {
  const fields = {};
  for (const k of CAMP_SHARE) { const f = d.campaign.fields[k]; if (f.shared && f.text.trim()) fields[k] = f.text; }
  const sessions = d.sessions.map((x) => {
    const sf = {};
    for (const k of SESS_SHARE) { const f = x.fields[k]; if (f.shared && f.text.trim()) sf[k] = f.text; }
    return Object.keys(sf).length ? { id: x.id, number: x.number, title: x.title, date: x.date, fields: sf } : null;
  }).filter(Boolean);
  return { rev: d.rev, campaign: { name: d.campaign.name, fields }, sessions };
}

/* DM accounts: a name and password (stored as a salted PBKDF2 hash). Each account owns campaigns (tables).
   The sign-in token is derived from the password hash, so changing the password signs old devices out. */
const bytesToHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const randomHex = (n) => bytesToHex(crypto.getRandomValues(new Uint8Array(n)));
async function pbkdf2(password, saltHex) {
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return bytesToHex(await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, key, 256));
}
const acctKey = (id) => `acct/${id}`;
const nameKey = (n) => `acctname/${n}`;
const cleanAcctName = (s) => String(s || "").trim().toLowerCase();
const ACCT_NAME = /^[a-z0-9][a-z0-9_.-]{2,23}$/;
const acctToken = async (a) => `${a.id}.${await hash(`tok|${a.pwHash}|${a.id}`)}`;
/* The DM accounts allowed the quiet dice: the DM_FUDGE_ACCOUNTS environment variable (names, separated by commas; capitals,
   spaces and quotes around a name don't matter). Read each time, from Netlify's environment or the process's. */
function quietNames() {
  let raw = "";
  try { raw = globalThis.Netlify?.env?.get?.("DM_FUDGE_ACCOUNTS") || ""; } catch { /* not on Netlify */ }
  raw = raw || process.env.DM_FUDGE_ACCOUNTS || "";
  return String(raw).split(/[,;\n]/).map((x) => x.trim().replace(/^["'@\s]+|["'\s]+$/g, "").toLowerCase()).filter(Boolean);
}
const quietFor = (a) => !!a && quietNames().includes(cleanAcctName(a.name));
async function acctFromToken(store, token) {
  const [id, sig] = String(token || "").split(".");
  if (!id || !sig) return null;
  const a = await store.get(acctKey(cleanId(id)), { type: "json" });
  return a && (await acctToken(a)) === `${id}.${sig}` ? a : null;
}
async function purgeRoom(store, room) {
  const kinds = ["state", "map", "fog", "thumb", "img", "pano", "panothumb", "sub", "pcu", "mvreq", "pings", "roll", "sheet", "login", "lib", "camp", "bestiary", "locs", "own", "joinreq", "buyreq", "dmnotes", "clogs", "meta"];
  for (const k of [...kinds, "pic/sheet"]) {   // (pic/sheet/ROOM/...: portraits of characters kept with the table)
    const { blobs } = await store.list({ prefix: `${k}/${room}` });
    await Promise.all(blobs.map((b) => store.delete(b.key)));
  }
}

/* Pings: short-lived markers anyone at the table can drop on the map. */
const PING_TTL = 8000, MAX_PINGS = 12;

/* Moving on a grid: every square is 5 feet. In combat a character can move up to their speed each turn
   (twice that if they dash), and what they've already moved this turn is counted. Out of combat there's no limit. */
const FT = 5, MAX_PATH = 160;
const parseSpeed = (t) => { const m = /\d+/.exec(String(t ?? "")); return m ? Math.min(300, Number(m[0])) : null; };
function moveAllowance(speed, e, init, dash) {
  if (!init?.on) return { limited: false, speed, maxSteps: MAX_PATH - 1 };
  const same = e.movedKey === `${init.round}:${init.turnId}`;
  const used = same ? Number(e.moved) || 0 : 0;
  const total = speed * (dash || (same && e.dashed) ? 2 : 1);
  const left = Math.max(0, total - used);
  return { limited: true, speed, used, total, left, maxSteps: Math.floor(left / FT), dashed: !!(dash || (same && e.dashed)) };
}
const livePings = async (store, room) => {
  const b = await store.get(`pings/${room}`, { type: "json" });
  const now = Date.now();
  return (b?.list || []).filter((p) => now - p.t < PING_TTL);
};

/* ---------- using attacks and spells on targets ---------- */
/* A fair die: whole numbers from 1 to n, with no bias from the remainder. */
const serverRng = (n) => {
  const a = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n;
  let x;
  do { crypto.getRandomValues(a); x = a[0]; } while (x >= lim);
  return 1 + (x % n);
};

/* The built-in spell list (a static file on the site), read once. A table's own spells come first. */
let builtinSpells = null;
async function spellEntry(store, room, req, name) {
  const want = String(name || "").trim().toLowerCase();
  if (!want) return null;
  const own = await store.get(`lib/${room}`, { type: "json" });
  const mine = (own?.spells || []).find((s) => String(s.name).toLowerCase() === want);
  if (mine) return mine;
  if (!builtinSpells) {
    try { builtinSpells = await (await fetch(new URL("/spells.json", req.url))).json(); } catch { builtinSpells = null; }
  }
  return (builtinSpells || []).find((s) => String(s.name).toLowerCase() === want) || null;
}

/* Short-lived events for the table: the number that floats over a token when something is rolled. Players and the DM both poll. */
const FX_TTL = 25000, FX_KEEP = 30;
const readFx = async (store, room) => (await store.get(`fx/${room}`, { type: "json" })) || { seq: 0, list: [] };
async function pushFx(store, room, items) {
  if (!items.length) return;
  const cur = await readFx(store, room), now = Date.now();
  let seq = cur.seq || 0;
  const list = (cur.list || []).filter((x) => now - x.t < FX_TTL);
  for (const it of items) list.push({ seq: ++seq, t: now, token: cleanId(it.token), text: str(it.text, 12), kind: ["hit", "miss", "save", "fail", "heal", "neutral", "found"].includes(it.kind) ? it.kind : "neutral", vis: it.vis === "dm" ? "dm" : "all" });
  await store.setJSON(`fx/${room}`, { seq, list: list.slice(-FX_KEEP) });
}
const fxSince = (fx, since, dm) => (fx.list || []).filter((x) => x.seq > since && Date.now() - x.t < FX_TTL && (dm || x.vis === "all"));

/* Change the live table from the server (the DM screens merge it in like any other change). */
async function mutateState(store, room, fn) {
  const s = await store.get(`state/${room}`, { type: "json" });
  if (!s) return null;
  const result = await fn(s);
  if (result === false) return null;   // nothing to change
  const out = result ?? s;
  out.ver = (Number(s.ver) || 0) + 1;
  out.rev = (Number(s.rev) || 0) + 1;
  await store.setJSON(`state/${room}`, out, { metadata: { ver: out.ver } });
  return out;
}

/* Adding to the combat log (state.clog) during a fight. Two of these can land at once (two players attacking together), and the
   table state has no atomic append, so each one checks its entry made it and tries again if another write crossed it. */
async function appendLog(store, room, make) {
  for (let tries = 0; tries < 3; tries++) {
    let entry = null;
    const out = await mutateState(store, room, (st) => {
      if (!st.init?.on) return false;   // (only during a fight)
      entry = make({ cid: st.init.cid || "", r: st.init.round || 1, turn: st.init.turnId || "" });
      if (!entry) return false;
      st.clog = [...(Array.isArray(st.clog) ? st.clog : []), entry].slice(-LOG_MAX);
    });
    if (!out || !entry) return;
    const now = await store.get(`state/${room}`, { type: "json" });
    if ((now?.clog || []).some((x) => x.id === entry.id) || Number(now?.ver) > Number(out.ver) + 3) return;
  }
}

/* Hit points after damage or healing, the way the DM page does it. */
function applyToEnt(e, dealt, healed) {
  if (!e) return;
  const base = e.hp ?? e.maxHp ?? 0;
  if (dealt > 0) e.hp = Math.max(0, base - dealt);
  else if (healed > 0) e.hp = e.maxHp != null ? Math.min(e.maxHp, base + healed) : base + healed;
}

/* A Perception roll: anything hidden within reach whose Perception DC the roll meets is noticed. The DM is told (the token is marked);
   a token set to "reveal when found" appears for everyone. Returns the tokens found. */
async function noticeHidden(store, room, me, total) {
  const found = [];
  await mutateState(store, room, (st) => {
    const g = st.grid?.on && Number(st.grid.size) > 0 ? Number(st.grid.size) : 0;
    const squares = (e) => (g ? Math.hypot((e.x - me.x) * (Number(st.mapW) || 1), (e.y - me.y) * (Number(st.mapH) || 1)) / g : 0);
    let changed = false;
    for (const e of st.ents || []) {
      if (!e.hidden || e.pdc === undefined || e.pdc === null || e.pdc === "" || !Number.isFinite(Number(e.pdc))) continue;
      const range = Number.isFinite(Number(e.prange)) && e.prange !== "" && e.prange !== null ? Number(e.prange) : 6;   // squares; 0 means anywhere
      if (total < Number(e.pdc) || (range > 0 && g && squares(e) > range)) continue;
      found.push(e.id);
      if (e.pauto) { e.hidden = false; delete e.noticed; }
      else if (!e.noticed || total > Number(e.noticed.roll)) e.noticed = { by: me.name, roll: total, t: Date.now() };
      else continue;
      changed = true;
    }
    return changed ? st : false;
  });
  if (found.length) {
    const st = await store.get(`state/${room}`, { type: "json" });
    await pushFx(store, room, found.map((id) => ({ token: id, text: "!", kind: "found", vis: (st?.ents || []).find((x) => x.id === id)?.hidden ? "dm" : "all" })));
  }
  return found;
}

/* Apply what a result did to the table: damage and healing on the tokens it hit. Skips targets already applied. */
async function applyRecord(store, room, rec, only) {
  const todo = (rec.res.targets || []).filter((t) => (t.dealt > 0 || t.healed > 0) && !rec.applied[t.id] && (!only || only.includes(t.id)));
  if (!todo.length) return [];
  await mutateState(store, room, (st) => { for (const t of todo) applyToEnt((st.ents || []).find((e) => e.id === t.id), t.dealt, t.healed); });
  for (const t of todo) rec.applied[t.id] = true;
  return todo.map((t) => t.id);
}

/* One line in the roll feed, from the server (a wild magic check, a surge). */
async function addFeed(store, room, line) {
  const rec = { who: str(line.who, 30), label: str(line.label, 44), total: Math.round(Number(line.total) || 0), detail: str(line.detail, 120), nat: line.nat === 20 || line.nat === 1 ? line.nat : null, dm: !!line.dm, r: Math.random().toString(36).slice(2, 6) };
  await store.set(`${feedPrefix(room)}${String(Date.now()).padStart(13, "0")}-${Buffer.from(JSON.stringify(rec)).toString("base64url")}`, "1");
  const keys = await feedKeys(store, room);
  if (keys.length > FEED_MAX) await Promise.all(keys.slice(0, keys.length - FEED_MAX).map((k) => store.delete(k)));
}
/* A surge's result for players: hidden creatures caught in it are "someone unseen". */
function surgeForPlayers(res, ents) {
  const hidden = new Set((ents || []).filter((e) => e.hidden).map((e) => e.id));
  const r = JSON.parse(JSON.stringify(res));
  const fix = (x) => { for (const t of x.targets || []) { delete t.ac; if (hidden.has(t.id)) t.name = "someone unseen"; } };
  fix(r); (r.effects || []).forEach(fix);
  return r;
}

/* What players are allowed to read of a result: no armor classes of the things they hit. */
function playerView(res) {
  const r = JSON.parse(JSON.stringify(res));
  delete r.rigged;   // (the DM's decided outcome is the DM's to know)
  for (const t of r.targets || []) delete t.ac;
  return r;
}

/* Saved locations: each remembers its map, grid, fog and where the tokens stood. DM-only document. */
const flt = (v, lo, hi, def) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
function cleanGrid(g) {
  g = g && typeof g === "object" ? g : {};
  const areas = (Array.isArray(g.areas) ? g.areas : []).slice(0, 12)
    .map((poly) => (Array.isArray(poly) ? poly : []).slice(0, 80)
      .map((p) => [flt(p?.[0], 0, 1, 0), flt(p?.[1], 0, 1, 0)]))
    .filter((poly) => poly.length >= 3);
  // Perspective grid: four corners (a little outside the picture is fine) plus how many squares across and deep.
  const quad = Array.isArray(g.quad) && g.quad.length === 4 && g.quad.every((p) => Array.isArray(p))
    ? g.quad.map((p) => [flt(p[0], -0.5, 1.5, 0.5), flt(p[1], -0.5, 1.5, 0.5)]) : null;
  const out = { on: !!g.on, size: flt(g.size, 3, 2000, 60), snap: !!g.snap, opacity: flt(g.opacity, 0.03, 1, 0.3), dark: !!g.dark,
    ox: flt(g.ox, -5000, 5000, 0), oy: flt(g.oy, -5000, 5000, 0), areas,
    mode: g.mode === "perspective" && quad ? "perspective" : "flat" };
  if (quad) { out.quad = quad; out.cols = num(g.cols, 1, 120, 10); out.rows = num(g.rows, 1, 120, 14); }
  if (Number(g.lineW) > 0) out.lineW = flt(g.lineW, 0.2, 12, 2);   // a grid line width the DM chose (otherwise it's automatic)
  return out;
}
function cleanLocs(d) {
  const locations = (Array.isArray(d?.locations) ? d.locations : []).slice(0, 80).map((l) => {
    const tokens = {};
    for (const [k, v] of Object.entries(l?.tokens && typeof l.tokens === "object" ? l.tokens : {}).slice(0, 300)) {
      const id = cleanId(k);
      if (id) tokens[id] = { x: flt(v?.x, 0, 1, 0.5), y: flt(v?.y, 0, 1, 0.5), hidden: !!v?.hidden };
    }
    return {
      id: cleanId(l?.id) || Math.random().toString(36).slice(2, 9),
      name: str(l?.name, 80).trim() || "Untitled",
      notes: str(l?.notes, 1500),
      mapRev: num(l?.mapRev, 0, 9e15, 0), mapW: num(l?.mapW, 0, 20000, 0), mapH: num(l?.mapH, 0, 20000, 0),
      mapKind: l?.mapKind === "video" ? "video" : "",
      thumbRev: num(l?.thumbRev, 0, 9e15, 0),
      grid: cleanGrid(l?.grid),
      fog: { on: !!l?.fog?.on, rev: num(l?.fog?.rev, 0, 9e15, 0) },
      tokens,
      panos: (Array.isArray(l?.panos) ? l.panos : []).slice(0, 12).map((p) => ({
        id: cleanId(p?.id) || Math.random().toString(36).slice(2, 9), name: str(p?.name, 60).trim() || "View",
        w: num(p?.w, 0, 20000, 0), h: num(p?.h, 0, 20000, 0), rev: num(p?.rev, 0, 9e15, 0),
      })),
    };
  });
  return { locations };
}

/* Serves a stored file. Videos need "range" support (asking for part of the file): iPhones won't play a video without it. */
/* The DM's homebrew item library (per DM account): items players made that the DM approved, and anything the DM adds to it.
   Players in that DM's campaigns can pick from it in Session 0. hblib/<account> = { rev, items: [{ ...item, by, from, t }] } */
const HB_MAX = 300;
const hbKey = (s) => `${s.name.toLowerCase()}|${JSON.stringify(s.gear ? { ...s.gear, id: "", from: "" } : null)}|${s.note || ""}`;
async function hbLibOf(store, acctId) {
  const d = await store.get(`hblib/${acctId}`, { type: "json" });
  return { rev: d?.rev || 0, items: Array.isArray(d?.items) ? d.items : [] };
}
async function hbAdd(store, acctId, raw, by, from) {
  const it = cleanItemList([raw])[0];
  if (!it) return { error: "That item needs a name." };
  delete it.held; delete it.use;
  const lib = await hbLibOf(store, acctId), key = hbKey(it);
  if (lib.items.some((x) => hbKey(x) === key)) return { ok: true, already: true };
  if (lib.items.length >= HB_MAX) return { error: `The homebrew library holds ${HB_MAX} items. Remove some first.` };
  lib.items.push({ ...it, by: String(by || "").slice(0, 80), from: String(from || "").slice(0, 80), t: Date.now() });
  await store.setJSON(`hblib/${acctId}`, { rev: lib.rev + 1, items: lib.items });
  return { ok: true, id: it.id };
}
const MAX_PORTRAIT = 400 * 1024;
async function portraitFile(req, store, key) {
  if (req.method === "GET") {
    const r = await store.getWithMetadata(key, { type: "arrayBuffer" });
    if (!r) return fail(404, "No portrait.");
    return fileResponse(req, r, "image/jpeg");
  }
  if (req.method === "PUT") {
    const type = req.headers.get("content-type") || "";
    if (!/^image\/(jpeg|png|webp)/.test(type)) return fail(400, "A portrait must be a JPEG, PNG or WebP picture.");
    const buf = await req.arrayBuffer();
    if (buf.byteLength > MAX_PORTRAIT) return fail(413, "That picture is too large.");
    await store.set(key, buf, { metadata: { type } });
    return reply({ ok: true });
  }
  if (req.method === "DELETE") { await store.delete(key); return reply({ ok: true }); }
  return fail(405, "Not allowed.");
}
function fileResponse(req, r, fallbackType) {
  const data = r.data, total = data.byteLength;
  const base = { "content-type": r.metadata?.type || fallbackType, "accept-ranges": "bytes", "cache-control": "private, max-age=31536000, immutable" };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
  if (!m || (m[1] === "" && m[2] === "")) return new Response(data, { headers: { ...base, "content-length": String(total) } });
  const start = m[1] === "" ? Math.max(0, total - Number(m[2])) : Number(m[1]);
  const end = m[1] === "" || m[2] === "" ? total - 1 : Math.min(Number(m[2]), total - 1);
  if (!(start <= end) || start >= total) return new Response(null, { status: 416, headers: { "content-range": `bytes */${total}` } });
  return new Response(data.slice(start, end + 1), {
    status: 206,
    headers: { ...base, "content-range": `bytes ${start}-${end}/${total}`, "content-length": String(end - start + 1) },
  });
}


/* ----- GNG (Guild vs Ghosts) battles ----- */
const GNG_MAX = 400000;
const gngKey = (c) => `gng/${c}`;
const seatView = (seats) => [0, 1].map((i) => (seats?.[i] ? { name: seats[i].name, ai: !!seats[i].ai } : null));
async function gngRoute(req, url, store, route, code, sub) {
  const body = req.method === "POST" || req.method === "PUT" ? await req.json().catch(() => ({})) : {};
  const acc = req.headers.get("x-acct") ? await acctFromToken(store, req.headers.get("x-acct")) : null;
  if (route === "gnglist") {
    if (!acc) return fail(401, "Please sign in again.");
    const out = [];
    for (const g of acc.gng || []) {
      const d = await store.get(gngKey(g.code), { type: "json" });
      if (d) out.push({ code: g.code, name: d.name, created: d.created, updated: d.updated || d.created, phase: d.state?.phase || "setup", round: d.state?.turn?.round || 0, tier: d.state?.tier || 1, seats: seatView(d.seats) });
    }
    return reply(out.sort((a, b) => b.updated - a.updated));
  }
  if (route === "gngformats") {
    if (!acc) return fail(401, "Please sign in again.");
    const k = `gngfmt/${acc.id}`;
    if (req.method === "GET") return reply((await store.get(k, { type: "json" })) || { 1: {}, 2: {}, 3: {} });
    if (req.method === "PUT") {
      const f = body.formats && typeof body.formats === "object" ? body.formats : {};
      if (JSON.stringify(f).length > 300000) return fail(413, "Too many formats to save.");
      await store.setJSON(k, f);
      return reply({ ok: true });
    }
    return fail(405, "Not allowed.");
  }
  // route === "gng"
  if (!code) {
    if (req.method !== "POST") return fail(404, "Not found.");
    if (!acc) return fail(401, "Sign in to start a battle.");
    let c = "";
    for (let i = 0; i < 8; i++) { const t = makeCode(); if (!(await store.get(gngKey(t)))) { c = t; break; } }
    if (!c) return fail(500, "Could not make a battle code. Try again.");
    const now = Date.now();
    await store.setJSON(gngKey(c), { owner: acc.id, name: str(body.name, 80).trim() || "Guild vs Ghosts", ver: 0, state: null, seats: [null, null], created: now, updated: now });
    acc.gng = [...(acc.gng || []).filter((g) => g.code !== c), { code: c, created: now }].slice(-100);
    await store.setJSON(acctKey(acc.id), acc);
    return reply({ code: c });
  }
  const d = await store.get(gngKey(code), { type: "json" });
  if (!d) return fail(404, "No battle with that code.");
  d.seats ||= [null, null];
  const isOwner = !!acc && acc.id === d.owner;
  const tok = req.headers.get("x-seat") || "";
  const th = tok ? await hash(tok) : "";
  const mySeat = th ? [0, 1].find((i) => d.seats[i] && !d.seats[i].ai && d.seats[i].h === th) ?? -1 : -1;
  const you = isOwner ? "dm" : mySeat >= 0 ? `p${mySeat}` : "";
  const save = async () => { d.updated = Date.now(); await store.setJSON(gngKey(code), d); };
  const view = () => ({ ver: d.ver, state: d.state, name: d.name, seats: seatView(d.seats), you, mySeat });

  if (!sub && req.method === "GET") {
    const since = url.searchParams.get("since");
    if (since !== null && Number(since) === d.ver) return reply({ same: true, ver: d.ver, you, mySeat, seats: seatView(d.seats) });
    return reply(view());
  }
  if (!sub && req.method === "PUT") {
    if (!you) return fail(403, "Only the DM and the two players can change this battle.");
    if (Number(body.ver) !== d.ver) return reply({ error: "The battle changed on another device.", ...view() }, 409);
    if (!body.state || typeof body.state !== "object" || Array.isArray(body.state)) return fail(400, "Missing battle.");
    if (JSON.stringify(body.state).length > GNG_MAX) return fail(413, "This battle is too big to save.");
    d.state = body.state; d.ver += 1;
    await save();
    return reply({ ver: d.ver });
  }
  if (!sub && req.method === "DELETE") {
    if (!isOwner) return fail(403, "Only the DM can delete this battle.");
    await store.delete(gngKey(code));
    acc.gng = (acc.gng || []).filter((g) => g.code !== code);
    await store.setJSON(acctKey(acc.id), acc);
    return reply({ ok: true });
  }
  if (sub === "name" && req.method === "PUT") {
    if (!isOwner) return fail(403, "Only the DM can rename this battle.");
    d.name = str(body.name, 80).trim() || d.name;
    await save();
    return reply({ ok: true, name: d.name });
  }
  if (sub === "seat") {
    if (req.method === "POST") {
      const side = body.side === 0 || body.side === 1 ? body.side : -1;
      if (side < 0) return fail(400, "Choose Guild or Ghosts.");
      const cur = d.seats[side];
      if (cur?.ai) return fail(409, "The computer is playing that army.");
      if (cur && mySeat !== side) return fail(409, "Someone is already playing that army.");
      if (mySeat >= 0 && mySeat !== side) return fail(409, "You're already playing the other army.");
      const t = randomHex(16);
      d.seats[side] = { name: str(body.name, 24).trim() || (side ? "Ghosts player" : "Guild player"), h: await hash(t) };
      await save();
      return reply({ token: t, side, seats: seatView(d.seats) });
    }
    if (req.method === "DELETE") {
      const side = Number(url.searchParams.get("side"));
      if (side !== 0 && side !== 1) return fail(400, "Which army?");
      if (!isOwner && mySeat !== side) return fail(403, "Only the DM or that army's player can do that.");
      d.seats[side] = null;
      await save();
      return reply({ ok: true, seats: seatView(d.seats) });
    }
  }
  if (sub === "ai" && req.method === "POST") {
    const side = body.side === 0 || body.side === 1 ? body.side : -1;
    if (side < 0) return fail(400, "Which army?");
    if (!isOwner && mySeat !== 1 - side) return fail(403, "Only the DM or the other army's player can do that.");
    if (body.on && d.seats[side] && !d.seats[side].ai) return fail(409, "A player already has that army.");
    d.seats[side] = body.on ? { ai: true, name: "Computer" } : null;
    await save();
    return reply({ ok: true, seats: seatView(d.seats) });
  }
  return fail(404, "Not found.");
}

export default async (req) => {
  const store = getStore({ name: "dm-tables", consistency: "strong" });
  const url = new URL(req.url);
  const [route, rawRoom, rawId] = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean);
  const room = (rawRoom || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

  try {
    if (route === "gng" || route === "gnglist" || route === "gngformats") return await gngRoute(req, url, store, route, room, rawId);

    if (route === "table" && req.method === "POST") {
      const { pin } = await req.json().catch(() => ({}));
      if (typeof pin !== "string" || pin.length < 4 || pin.length > 32) {
        return fail(400, "Choose a DM PIN with at least 4 characters.");
      }
      let code = "";
      for (let i = 0; i < 6; i++) {
        const c = makeCode();
        if (!(await store.get(`meta/${c}`))) { code = c; break; }
      }
      if (!code) return fail(500, "Could not make a table code. Try again.");
      const state = blankState();
      await store.setJSON(`meta/${code}`, { pinHash: await hash(pin), created: Date.now() });
      await store.setJSON(`state/${code}`, state);
      return reply({ room: code, state });
    }

    if (route === "account") {
      const sub = rawRoom;
      const body = sub !== "portrait" && (req.method === "POST" || req.method === "PUT") ? await req.json().catch(() => ({})) : {};   // (a portrait is a picture, not JSON)
      const WINDOW_MS = 10 * 60 * 1000;

      if (sub === "register" && req.method === "POST") {
        const lname = cleanAcctName(body.name);
        if (!ACCT_NAME.test(lname)) return fail(400, "Choose a name of 3 to 24 letters, numbers, dots, dashes or underscores.");
        if (typeof body.password !== "string" || body.password.length < 8 || body.password.length > 100) return fail(400, "Use a password of at least 8 characters.");
        if (await store.get(nameKey(lname))) return fail(409, "That name is taken. Try another.");
        const id = randomHex(8), salt = randomHex(16);
        const a = { id, name: lname, salt, pwHash: await pbkdf2(body.password, salt), campaigns: [], fails: { n: 0, t: 0 }, created: Date.now() };
        await store.setJSON(acctKey(id), a);
        await store.setJSON(nameKey(lname), { id });
        return reply({ token: await acctToken(a), name: a.name });
      }

      if (sub === "login" && req.method === "POST") {
        const lname = cleanAcctName(body.name);
        const idx = await store.get(nameKey(lname), { type: "json" });
        const a = idx ? await store.get(acctKey(cleanId(idx.id)), { type: "json" }) : null;
        if (!a) { await pbkdf2("x", "00".repeat(16)); return fail(401, "Wrong name or password."); }
        const now = Date.now(), f = a.fails || { n: 0, t: 0 }, recent = now - f.t < WINDOW_MS;
        if (recent && f.n >= 8) return fail(429, "Too many wrong tries. Wait a few minutes and try again.");
        if ((await pbkdf2(String(body.password ?? ""), a.salt)) !== a.pwHash) {
          a.fails = { n: (recent ? f.n : 0) + 1, t: now };
          await store.setJSON(acctKey(a.id), a);
          return fail(401, "Wrong name or password.");
        }
        if (f.n) { a.fails = { n: 0, t: 0 }; await store.setJSON(acctKey(a.id), a); }
        return reply({ token: await acctToken(a), name: a.name });
      }

      // Everything below needs a signed-in account.
      const a = await acctFromToken(store, req.headers.get("x-acct"));
      if (!a) return fail(401, "Please sign in again.");
      const campaigns = () => [...a.campaigns].sort((x, y) => y.added - x.added);
      a.characters ||= [];
      a.playing ||= [];
      const charKey = (id) => `char/${a.id}/${id}`;
      // The campaigns a character is playing in right now (that still exist).
      const activeIn = async (charId) => (await Promise.all(a.playing.filter((p) => p.charId === charId && p.status === "active")
        .map(async (p) => ((await store.get(`meta/${p.code}`, { type: "json" })) ? p.code : "")))).filter(Boolean);
      const stageOf = async (code) => ((await store.get(`state/${code}`, { type: "json" }))?.stage === "s0" ? "s0" : "live");
      // Campaigns past Session 0 that a character is in (there, the DM's inventory holds what it carries).
      const liveIn = async (charId) => (await Promise.all((await activeIn(charId)).map(async (code) => ((await stageOf(code)) === "live" ? code : "")))).filter(Boolean);
      const summaryOf = (doc) => { const i = readSheet(doc).char.info; return i.class ? `${i.class} ${i.level}` : `Level ${i.level}`; };

      // Every creature from every campaign on this account, for the DM's monster library.
      if (sub === "bestiary" && req.method === "GET") {
        const out = [];
        let bytes = 0, truncated = false;
        for (const c of campaigns()) {
          const [bdoc, camp] = await Promise.all([store.get(`bestiary/${c.code}`, { type: "json" }), store.get(`camp/${c.code}`, { type: "json" })]);
          const cname = camp?.campaign?.name?.trim() || c.name || `Campaign ${c.code}`;
          for (const cr of cleanCreatures(bdoc || {}).creatures) {
            const size = JSON.stringify(cr).length;
            if (bytes + size > 4500000) { truncated = true; break; }
            bytes += size;
            out.push({ campaign: c.code, campaignName: cname, creature: cr });
          }
          if (truncated) break;
        }
        return reply({ creatures: out, truncated });
      }

      // Every item in every inventory of every campaign on this account, for the DM's item library (one of each name and kind).
      if (sub === "items" && req.method === "GET") {
        const out = [], seen = new Set();
        let bytes = 0, truncated = false;
        for (const c of campaigns()) {
          const [st, camp] = await Promise.all([store.get(`state/${c.code}`, { type: "json" }), store.get(`camp/${c.code}`, { type: "json" })]);
          if (!st) continue;
          const cname = camp?.campaign?.name?.trim() || c.name || `Campaign ${c.code}`;
          const names = Object.fromEntries((st.ents || []).map((e) => [e.id, e.name]));
          for (const [owner, list] of Object.entries(st.inv || {})) {
            for (const it of cleanItemList(list)) {
              const key = `${it.name.toLowerCase()}|${JSON.stringify(it.gear ? { ...it.gear, id: "", from: "" } : null)}|${it.note || ""}`;
              if (seen.has(key)) continue;
              const size = JSON.stringify(it).length;
              if (bytes + size > 3000000) { truncated = true; break; }
              seen.add(key); bytes += size;
              out.push({ campaign: c.code, campaignName: cname, owner: owner === "stash" ? "Party stash" : owner === "dm" ? "DM only" : names[owner] || "", item: it });
            }
            if (truncated) break;
          }
          if (truncated) break;
        }
        return reply({ items: out, truncated });
      }

      if (sub === "me" && req.method === "GET") {
        const characters = await Promise.all(a.characters.map(async (c) => ({ id: c.id, name: c.name, summary: summaryOf(await store.get(charKey(c.id), { type: "json" })) })));
        const playing = await Promise.all(a.playing.map(async (p) => {
          const tmeta = await store.get(`meta/${p.code}`, { type: "json" });
          const camp = tmeta ? await store.get(`camp/${p.code}`, { type: "json" }) : null;
          return { code: p.code, charId: p.charId, charName: a.characters.find((c) => c.id === p.charId)?.name || "A character",
            campaign: camp?.campaign?.name?.trim() || `Campaign ${p.code}`, status: tmeta ? p.status : "gone", t: p.t,
            stage: tmeta && p.status === "active" ? await stageOf(p.code) : "" };
        }));
        return reply({ name: a.name, campaigns: campaigns(), characters, playing, ...(quietFor(a) ? { quiet: true } : {}) });
      }

      // ----- the player's character library -----
      if (sub === "characters" && req.method === "POST") {
        if (a.characters.length >= 30) return fail(400, "That's the most characters an account can hold.");
        const name = str(body.name, 60).trim() || "New character";
        const id = Math.random().toString(36).slice(2, 9);
        await store.setJSON(charKey(id), { ...blankSheet(), name });
        a.characters.push({ id, name, created: Date.now() });
        await store.setJSON(acctKey(a.id), a);
        return reply({ id, name });
      }
      if (sub === "characters" && (req.method === "PUT" || req.method === "DELETE")) {
        const id = cleanId(rawId);
        const c = a.characters.find((x) => x.id === id);
        if (!c) return fail(404, "You don't have a character with that id.");
        if (req.method === "PUT") {
          const name = str(body.name, 60).trim();
          if (!name) return fail(400, "Give the character a name.");
          c.name = name;
          const raw = await store.get(charKey(id), { type: "json" });
          if (raw) await store.setJSON(charKey(id), { ...raw, name });
          await store.setJSON(acctKey(a.id), a);
          return reply({ ok: true });
        }
        if (a.playing.some((p) => p.charId === id && p.status !== "denied")) return fail(409, "Leave your campaigns with this character first.");
        a.characters = a.characters.filter((x) => x.id !== id);
        a.playing = a.playing.filter((p) => p.charId !== id);
        await store.delete(charKey(id));
        await store.delete(`pic/${charKey(id)}`).catch(() => {});
        await store.setJSON(acctKey(a.id), a);
        return reply({ ok: true });
      }
      // A character's portrait (for its character document), kept beside its sheet so it follows it into campaigns.
      if (sub === "portrait") {
        const id = cleanId(rawId);
        if (!a.characters.some((x) => x.id === id)) return fail(404, "You don't have a character with that id.");
        return portraitFile(req, store, `pic/${charKey(id)}`);
      }
      if (sub === "char" && (req.method === "GET" || req.method === "PUT")) {
        const id = cleanId(rawId);
        if (!a.characters.some((x) => x.id === id)) return fail(404, "You don't have a character with that id.");
        const raw = await store.get(charKey(id), { type: "json" });
        const cur = readSheet(raw);
        if (req.method === "GET") return reply({ sheet: cur });
        const text = JSON.stringify(body);
        if (text.length > 400000) return fail(413, "That sheet is too large.");
        if (Number(body.rev || 0) !== (cur.rev || 0)) return reply({ error: "Changed elsewhere.", current: cur }, 409);
        const out = { ...cleanSheet(body.sheet || {}), rev: (cur.rev || 0) + 1 };
        protectHomebrew(cur.char, out.char, { homebrew: true });   // (in their library: a DM's decisions stand, and changes wait for one)
        out.char.lyc = cur.char.lyc;   // (a curse is the DM's: only a DM's save changes it)
        if (JSON.stringify(out.char.items) !== JSON.stringify(cur.char.items) && (await liveIn(id)).length) out.char.items = cur.char.items;   // (in a campaign past Session 0, the DM keeps their inventory)
        await store.setJSON(charKey(id), { ...out, name: raw?.name || a.characters.find((x) => x.id === id).name });
        return reply({ sheet: out });
      }

      // ----- joining a campaign is its own step: the DM decides -----
      if (sub === "join" && req.method === "POST") {
        const code = String(body.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        const c = a.characters.find((x) => x.id === cleanId(body.charId));
        if (!c) return fail(404, "Pick one of your characters.");
        const tmeta = code && (await store.get(`meta/${code}`, { type: "json" }));
        if (!tmeta) return fail(404, "No campaign with that code.");
        const existing = a.playing.find((p) => p.code === code && p.charId === c.id);   // (another of your characters can join the same campaign)
        if (existing && existing.status !== "denied") return fail(409, existing.status === "pending" ? "You've already asked to join that campaign with this character. Wait for the DM." : "That character is already in that campaign.");
        a.playing = a.playing.filter((p) => !(p.code === code && p.charId === c.id));
        const reqId = `${a.id}.${c.id}`;
        const cdoc = await store.get(charKey(c.id), { type: "json" });
        const own = readSheet(cdoc).char.items;   // (their own equipment: it moves to the DM's inventory if they're let in)
        const brings = own.length ? str(`${own.length} item${own.length === 1 ? "" : "s"}: ${own.map((it) => `${it.name}${it.qty > 1 ? ` ×${it.qty}` : ""}`).join(", ")}`, 240) : "";
        await store.setJSON(`joinreq/${code}/${reqId}`, { reqId, acct: a.id, acctName: a.name, charId: c.id, charName: c.name, summary: summaryOf(cdoc), brings, t: Date.now() });
        a.playing.push({ code, charId: c.id, status: "pending", t: Date.now() });
        await store.setJSON(acctKey(a.id), a);
        const closed = !!(await store.get(`state/${code}`, { type: "json" }))?.joinsClosed;   // (closed to new players: it waits in the DM's settings)
        return reply({ ok: true, ...(closed ? { closed: true } : {}) });
      }
      // Session 0: play a different one of your characters in a campaign, in the same seat, without a new join request.
      if (sub === "swap" && req.method === "POST") {
        const code = String(body.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        const from = a.playing.find((p) => p.code === code && p.charId === cleanId(body.from) && p.status === "active" && p.pid);
        if (!from) return fail(404, "You're not playing that character in that campaign.");
        const to = a.characters.find((c) => c.id === cleanId(body.to));
        if (!to) return fail(404, "Pick one of your characters.");
        if (to.id === from.charId) return fail(400, "That's the character you're already playing.");
        if (a.playing.some((p) => p.code === code && p.charId === to.id && p.status !== "denied")) return fail(409, "That character is already in this campaign.");
        if ((await stageOf(code)) !== "s0") return fail(409, "Session 1 has started: ask your DM to swap characters.");
        const pid = cleanId(from.pid);
        const [oldDoc, newDoc] = await Promise.all([store.get(charKey(from.charId), { type: "json" }), store.get(charKey(to.id), { type: "json" })]);
        // (the new sheet's rev goes past the old one's, so every open screen notices the swap)
        const nd = newDoc || { ...cleanSheet({}), name: to.name };
        await store.setJSON(charKey(to.id), { ...nd, rev: Math.max(Number(nd.rev) || 0, Number(oldDoc?.rev) || 0) + 1 });
        await store.setJSON(`own/${code}/${pid}`, { acct: a.id, charId: to.id });
        // the token takes the new character's name (an open DM screen merges this in, like a change from another screen)
        const tst = await store.get(`state/${code}`, { type: "json" }), tok = tst?.ents?.find((e) => e.id === pid && e.type === "pc");
        if (tok) { tok.name = str(to.name, 40) || tok.name; tst.ver = (Number(tst.ver) || 0) + 1; tst.rev = (Number(tst.rev) || 0) + 1; await store.setJSON(`state/${code}`, tst, { metadata: { ver: tst.ver } }); }
        from.charId = to.id; from.t = Date.now();
        await store.setJSON(acctKey(a.id), a);
        return reply({ ok: true, name: to.name });
      }
      if (sub === "playing" && req.method === "DELETE") {
        const code = String(rawId || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        const charQ = cleanId(new URL(req.url).searchParams.get("char") || "");   // leave with one character (or, without it, with all of them)
        const leaving = a.playing.filter((x) => x.code === code && (!charQ || x.charId === charQ));
        if (!leaving.length) return fail(404, "You're not in that campaign.");
        for (const p of leaving) {
          if (p.status === "pending") await store.delete(`joinreq/${code}/${a.id}.${p.charId}`);
          if (p.status === "active" && p.pid) await store.setJSON(`own/${code}/${cleanId(p.pid)}`, { orphan: true });
        }
        a.playing = a.playing.filter((x) => !leaving.includes(x));
        await store.setJSON(acctKey(a.id), a);
        return reply({ ok: true });
      }

      if (sub === "campaigns" && req.method === "POST") {
        const name = str(body.name, 80).trim() || "New campaign";
        if (a.campaigns.length >= 50) return fail(400, "That's the most campaigns an account can hold.");
        let code = "";
        for (let i = 0; i < 6; i++) { const c = makeCode(); if (!(await store.get(`meta/${c}`))) { code = c; break; } }
        if (!code) return fail(500, "Could not make a table code. Try again.");
        // The table keeps a random PIN of its own that nobody needs to know: the account is the way in.
        await store.setJSON(`meta/${code}`, { pinHash: await hash(randomHex(16)), created: Date.now(), owners: [a.id] });
        await store.setJSON(`state/${code}`, { ...blankState(), stage: "s0" });   // (a new campaign starts in Session 0)
        await store.setJSON(`camp/${code}`, { ...cleanCamp({ campaign: { name } }), rev: 1 });
        a.campaigns.push({ code, name, added: Date.now() });
        await store.setJSON(acctKey(a.id), a);
        return reply({ code, name });
      }

      if (sub === "campaigns" && (req.method === "PUT" || req.method === "DELETE")) {
        const code = (rawId || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        const entry = a.campaigns.find((c) => c.code === code);
        const tmeta = await store.get(`meta/${code}`, { type: "json" });
        if (!entry || !tmeta || !(tmeta.owners || []).includes(a.id)) return fail(404, "You don't have a campaign with that code.");
        if (req.method === "PUT") {
          const name = str(body.name, 80).trim();
          if (!name) return fail(400, "Give the campaign a name.");
          entry.name = name;
          await store.setJSON(acctKey(a.id), a);
          const raw = await store.get(`camp/${code}`, { type: "json" });
          if (raw) { raw.campaign = { ...(raw.campaign || {}), name }; await store.setJSON(`camp/${code}`, raw); }
          return reply({ ok: true });
        }
        // Delete: take this account off the table. When nobody owns it any more, its data is erased for good.
        a.campaigns = a.campaigns.filter((c) => c.code !== code);
        await store.setJSON(acctKey(a.id), a);
        tmeta.owners = tmeta.owners.filter((id) => id !== a.id);
        if (tmeta.owners.length) { await store.setJSON(`meta/${code}`, tmeta); return reply({ ok: true, erased: false }); }
        await purgeRoom(store, code);
        return reply({ ok: true, erased: true });
      }

      if (sub === "claim" && req.method === "POST") {
        const code = String(body.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        const tmeta = await store.get(`meta/${code}`, { type: "json" });
        if (!tmeta || (await hash(String(body.pin ?? ""))) !== tmeta.pinHash) return fail(401, "That table code and PIN don't match.");
        tmeta.owners = [...new Set([...(tmeta.owners || []), a.id])];
        await store.setJSON(`meta/${code}`, tmeta);
        if (!a.campaigns.some((c) => c.code === code)) {
          const camp = await store.get(`camp/${code}`, { type: "json" });
          a.campaigns.push({ code, name: camp?.campaign?.name?.trim() || `Table ${code}`, added: Date.now() });
          await store.setJSON(acctKey(a.id), a);
        }
        return reply({ ok: true, code });
      }

      if (sub === "password" && req.method === "POST") {
        if ((await pbkdf2(String(body.old ?? ""), a.salt)) !== a.pwHash) return fail(401, "Your current password isn't right.");
        if (typeof body.next !== "string" || body.next.length < 8 || body.next.length > 100) return fail(400, "Use a new password of at least 8 characters.");
        a.salt = randomHex(16);
        a.pwHash = await pbkdf2(body.next, a.salt);
        await store.setJSON(acctKey(a.id), a);
        return reply({ token: await acctToken(a) });
      }
      return fail(404, "Not found.");
    }

    if (!room) return fail(400, "Missing table code.");
    const meta = await store.get(`meta/${room}`, { type: "json" });
    if (!meta) return fail(404, "No table with that code.");
    // The DM is whoever has the table PIN, or a signed-in DM account that owns this table.
    const isDm = async (cred) => {
      if (!cred) return false;
      if (cred.startsWith("acct:")) {
        const a = await acctFromToken(store, cred.slice(5));
        return !!a && (meta.owners || []).includes(a.id);
      }
      return (await hash(cred)) === meta.pinHash;
    };
    const dmOnly = async () => ((await isDm(req.headers.get("x-pin"))) ? null : fail(401, "Wrong PIN."));
    /* The quiet dice: only for a DM account named in DM_FUDGE_ACCOUNTS (case doesn't matter), signed in to its own table. */
    /* Signed in with that account, or with the table's PIN on a table that belongs to that account. */
    const mayRig = async () => {
      if (!quietNames().length) return false;
      const cred = req.headers.get("x-pin") || "";
      if (cred.startsWith("acct:")) {
        const a = await acctFromToken(store, cred.slice(5));
        return !!a && (meta.owners || []).includes(a.id) && quietFor(a);
      }
      if (!(await isDm(cred))) return false;
      for (const id of meta.owners || []) if (quietFor(await store.get(acctKey(cleanId(id)), { type: "json" }))) return true;
      return false;
    };
    // Is this request allowed to act as the character? Open characters (no PIN set) always are.
    // A character that came from a player's account belongs to that account (and the DM). Others use their PIN, if any.
    const ownerOf = (pid) => store.get(`own/${room}/${cleanId(pid)}`, { type: "json" });
    const mayActAs = async (pid) => {
      if (await isDm(req.headers.get("x-pin"))) return true;
      const own = await ownerOf(pid);
      if (own?.orphan) return false;   // its player left: only the DM can act for it now
      if (own) { const acc = await acctFromToken(store, req.headers.get("x-acct")); return !!acc && acc.id === own.acct; }
      const login = await store.get(loginKey(room, pid), { type: "json" });
      if (!login) return true;
      const tok = req.headers.get("x-player");
      return !!tok && tok === (await tokenOf(login));
    };
    // Where a character's sheet lives: in its owner's library if it came from an account, else with the table.
    const sheetKeyFor = async (pid) => {
      const own = await ownerOf(pid);
      return own && !own.orphan ? `char/${own.acct}/${own.charId}` : `sheet/${room}/${pid}`;
    };
    const needLogin = () => fail(401, "Log in as this character first.");
    /* What an attack or effect needs to know about a target: armor class, saving throws, resistances and immunities. */
    const infoFor = async (e, state, bestiary) => {
      const creatureOf = (x) => (x.cid ? bestiary.creatures.find((c) => c.id === x.cid) : null);
      let ac = e.ac !== undefined && e.ac !== null && e.ac !== "" && Number.isFinite(Number(e.ac)) ? Number(e.ac) : null;
      const save = {}, defense = { resist: [], immune: [] };
      if (e.type === "pc") {
        const p = pcFromSheet(readSheet(await store.get(await sheetKeyFor(e.id), { type: "json" })));
        if (ac == null) ac = p.ac;
        Object.assign(save, p.save);
        defense.resist = p.resist || [];   // (a raging barbarian)
        defense.immune = p.immune || [];   // (and lycanthropy: nonmagical weapons that aren't silvered do nothing)
        defense.nonmagical = p.nonmagical || [];
      } else {
        const cr = creatureOf(e);
        if (cr) {
          if (ac == null) ac = parseAc(cr.ac);
          for (const k of ABIL) save[k] = modOf(cr.abilities?.[k]);
          Object.assign(save, parseSaveList(cr.saves));
          Object.assign(defense, parseDefenses(cr.resist));   // (the stat block's resistances and immunities)
        }
        if (ac != null) ac += shieldBonus(state.inv?.[e.id]);   // a shield it has equipped
      }
      return { id: e.id, name: e.name, ac, save, ...defense, kind: e.type === "pc" ? "" : creatureOf(e)?.kind || "" };
    };
    /* A wild magic surge (surge.js): the d20 if it's a check (a 1, or a 20 by the 2024 rules, surges), then a roll on the table,
       its effect carried out on whoever it reaches, the caster's sheet changed (temporary hit points, slots, sorcery points, Tides
       of Chaos back), and it goes on the record (for Apply), the combat log, the roll feed and over the tokens. */
    const doSurge = async ({ actorEnt, mode, rule = "2014", tableId = "", by = "player", tides = false }) => {
      const state = await store.get(`state/${room}`, { type: "json" });
      const bestiary = readBestiary(await store.get(`bestiary/${room}`, { type: "json" }));
      const who = str(actorEnt.name, 30);
      let check = null;
      if (mode === "check") {
        const n = serverRng(20), on = rule === "2024" ? 20 : 1;
        check = { d20: n, on, rule, surged: n === on };
        await addFeed(store, room, { who, label: `Wild magic check (${on} surges)`, total: n, detail: `d20 [${n}]${check.surged ? ": a surge!" : ": no surge"}`, nat: n });
        await pushFx(store, room, [{ token: actorEnt.id, text: check.surged ? "Surge!" : String(n), kind: check.surged ? "fail" : "neutral", vis: "all" }]);
        if (!check.surged) return { check };
      }
      let sheetBox = null, pc = null;
      if (actorEnt.type === "pc") {
        const key = await sheetKeyFor(actorEnt.id), raw = await store.get(key, { type: "json" }), sheet = readSheet(raw);
        sheetBox = { key, raw, sheet }; pc = pcFromSheet(sheet);
      }
      const cr = actorEnt.cid ? bestiary.creatures.find((c) => c.id === actorEnt.cid) : null;
      const dc = pc ? (pc.spellDC ?? 8 + pc.prof + modOf(effAbilities(sheetBox.sheet.char).cha)) : (cr?.spellcasting?.dc ?? 10 + modOf(cr?.abilities?.cha));
      const tables = tablesOf(state), table = tables.find((t) => t.id === cleanId(tableId)) || tables[0];
      const res = await runSurge({ rng: serverRng, table, caster: { id: actorEnt.id, name: actorEnt.name, dc, level: pc ? pc.level : cr?.spellcasting?.level || 1 },
        ents: state.ents || [], grid: { size: state.grid?.size, mapW: state.mapW, mapH: state.mapH }, info: (e) => infoFor(e, state, bestiary), resolve: { resolveAction, applyDefenses } });
      if (check) res.check = check;
      if (sheetBox) {   // what it does to the caster's own sheet
        const sh = sheetBox.sheet, c = sh.char, lv = () => Object.keys(sh.slots || {}).map(Number).sort((a, b) => a - b);
        let touched = false;
        if (res.sheet.temp) { c.combat.tempHp = Math.max(Number(c.combat.tempHp) || 0, res.sheet.temp); touched = true; }
        for (let i = 0; i < (res.sheet.slot || 0); i++) { const l = lv().find((x) => sh.slots[x].used > 0); if (l) { sh.slots[l].used -= 1; touched = true; res.notes.push(`${actorEnt.name} regains a level ${l} spell slot.`); } else res.notes.push(`${actorEnt.name} has no spent spell slots to get back.`); }
        for (let i = 0; i < (res.sheet.loseslot || 0); i++) { const l = lv().find((x) => sh.slots[x].used < sh.slots[x].max); if (l) { sh.slots[l].used += 1; touched = true; res.notes.push(`${actorEnt.name} loses a level ${l} spell slot.`); } else res.notes.push(`${actorEnt.name} has no spell slots left to lose.`); }
        if (res.sheet.sorc) { c.cls ||= { used: {}, raging: false }; c.cls.used ||= {}; c.cls.used.sorc = res.sheet.sorc === "all" ? 0 : Math.max(0, (Number(c.cls.used.sorc) || 0) - res.sheet.sorc); if (res.sheet.sorc === "all") res.notes.push(`${actorEnt.name} regains all their sorcery points.`); touched = true; }
        if (tides && c.cls?.used?.tides) { delete c.cls.used.tides; touched = true; res.notes.push("Tides of Chaos is back."); }
        if (touched) { const out = { ...cleanSheet(sh), rev: (sh.rev || 0) + 1 }; await store.setJSON(sheetBox.key, sheetBox.raw?.name ? { ...out, name: sheetBox.raw.name } : out); }
      } else if (res.sheet.slot || res.sheet.loseslot || res.sheet.sorc) res.notes.push("(Spell slots and sorcery points: a creature's are yours to track.)");
      delete res.sheet;
      const rec = { id: Math.random().toString(36).slice(2, 9), t: Date.now(), by, res, applied: {} };
      if (state.autoApply) await applyRecord(store, room, rec);
      const acts = (await store.get(`acts/${room}`, { type: "json" })) || { list: [] };
      await store.setJSON(`acts/${room}`, { list: [rec, ...(acts.list || [])].slice(0, 40) });
      await appendLog(store, room, (at) => ({ id: `n${rec.id}`, ...at, t: Date.now(), k: "note", who, text: str(`Wild Magic Surge (${res.roll}): ${res.text}`, 300) }));
      if (res.targets.length) await appendLog(store, room, (at) => ({ ...entryFromAct(res, { ...at, by, shown: true }), id: `a${rec.id}` }));
      await addFeed(store, room, { who, label: `Wild Magic Surge: ${res.roll} on d${table.die}`, total: res.roll, detail: res.text });
      const fx = [{ token: actorEnt.id, text: "Surge!", kind: "fail", vis: "all" }];
      for (const t of res.targets) { if (t.dealt > 0) fx.push({ token: t.id, text: `−${t.dealt}`, kind: "fail", vis: "all" }); if (t.healed > 0) fx.push({ token: t.id, text: `+${t.healed}`, kind: "heal", vis: "all" }); }
      await pushFx(store, room, fx);
      return { check, res, id: rec.id, applied: rec.applied };
    };

    // The party, for the players' Party tab: each player character on the map with what a party would know about each other
    // (race, class and level, armor class, speed, ability scores, proficiencies, gear and feats). Backstory, personality,
    // coins, requests, notes and spells stay private.
    if (route === "party" && req.method === "GET") {
      const state = await store.get(`state/${room}`, { type: "json" });
      if (!state) return fail(404, "No table with that code.");
      const pcs = (state.ents || []).filter((e) => e.type === "pc" && !e.hidden).slice(0, 12);
      const out = await Promise.all(pcs.map(async (e) => {
        const ch = readSheet(await store.get(await sheetKeyFor(e.id), { type: "json" })).char || {};
        const { items, coins, requests, text, attacks, cls, cast, ...rest } = ch;
        return { id: e.id, char: { ...rest, combat: { ac: ch.combat?.ac, acMode: ch.combat?.acMode, speed: ch.combat?.speed, maxHp: ch.combat?.maxHp, hitDice: ch.combat?.hitDice } } };
      }));
      return reply({ pcs: out });
    }

    if (route === "login" && req.method === "POST") {
      const { pin } = await req.json().catch(() => ({}));
      if (!(await isDm(pin))) return fail(401, "Wrong PIN.");
      const state = await store.get(`state/${room}`, { type: "json" });
      return reply({ state: state || blankState() });
    }

    if (route === "state" && req.method === "GET") {
      const state = await store.get(`state/${room}`, { type: "json" });
      if (!state) return fail(404, "No table with that code.");
      const rev = url.searchParams.get("rev");
      const ft = Number(url.searchParams.get("ft") || 0);
      const keys = state.feedOn ? await feedKeys(store, room) : null;
      const latest = keys && keys.length ? keyTime(keys[keys.length - 1], room) : 0;
      const pt = Number(url.searchParams.get("pt") || 0);
      const pings = state.mapOn ? await livePings(store, room) : [];
      const latestPing = pings.length ? pings[pings.length - 1].t : 0;
      const fxAll = await readFx(store, room);
      const fxNew = fxSince(fxAll, Number(url.searchParams.get("fx") || 0), false);
      if (rev && Number(rev) === state.rev && (!keys || ft === latest) && pt === latestPing && !fxNew.length) return reply({ unchanged: true });
      return reply({ state: publicView(state), feed: keys ? readFeed(keys, room, 30) : null, pings, fx: fxNew, fxSeq: fxAll.seq, now: Date.now() });
    }

    if (route === "state" && req.method === "PUT") {
      const denied = await dmOnly();
      if (denied) return denied;
      const text = await req.text();
      if (text.length > 400000) return fail(413, "Table data is too large.");
      let s;
      try { s = JSON.parse(text); } catch { return fail(400, "Bad data."); }
      if (!s || !Array.isArray(s.ents)) return fail(400, "Bad data.");
      // Two DM screens can be open at once. Each save says which version it was built on; if the table has moved on since,
      // the save is turned away along with the current copy, and the screen merges its changes into that.
      const prev = await store.get(`state/${room}`, { type: "json" });
      const prevVer = Number(prev?.ver) || 0;
      if (s.ver !== undefined && Number(s.ver) !== prevVer) return reply({ error: "The table changed on another screen.", state: prev }, 409);
      s.ver = prevVer + 1;
      s.rev = Math.max(Number(s.rev) || 0, (Number(prev?.rev) || 0) + 1);   // players notice a new rev
      await store.setJSON(`state/${room}`, s, { metadata: { ver: s.ver } });
      return reply({ ok: true, ver: s.ver, rev: s.rev });
    }
    // A DM screen asks "has anything changed since version N?" and gets the whole table only if it has.
    if (route === "dmstate" && req.method === "GET") {
      const denied = await dmOnly();
      if (denied) return denied;
      const s = await store.get(`state/${room}`, { type: "json" });
      if (!s) return fail(404, "No table with that code.");
      const v = url.searchParams.get("ver");
      if (v !== null && Number(v) === (Number(s.ver) || 0)) return reply({ same: true, ver: Number(s.ver) || 0 });
      return reply({ state: s });
    }
    // The versions of the other saved documents, so a screen knows when to fetch one again (a cheap look, not a full read).
    if (route === "versions" && req.method === "GET") {
      const denied = await dmOnly();
      if (denied) return denied;
      const meta = async (key) => (await store.getMetadata(key).catch(() => null))?.metadata || {};
      const [st, lo, ca, be] = await Promise.all([meta(`state/${room}`), meta(`locs/${room}`), meta(`camp/${room}`), meta(`bestiary/${room}`)]);
      return reply({ state: st.ver ?? null, locs: lo.rev ?? null, camp: ca.rev ?? null, bestiary: be.rev ?? null });
    }

    // Binary assets: maps and fog masks (one set per saved location; no id means the original single map),
    // location thumbnails, and token images.
    const sid = cleanId(rawId);
    const assets = {
      map: { key: sid ? `map/${room}/${sid}` : `map/${room}`, max: MAX_MAP, type: /^(image\/|video\/(mp4|webm)\b)/, fallback: "image/jpeg" },
      fog: { key: sid ? `fog/${room}/${sid}` : `fog/${room}`, max: MAX_FOG, type: /^image\/png/, fallback: "image/png" },
      thumb: { key: `thumb/${room}/${sid}`, max: MAX_THUMB, type: /^image\//, fallback: "image/jpeg" },
      img: { key: `img/${room}/${sid}`, max: MAX_IMG, type: /^image\//, fallback: "image/jpeg" },
      pano: { key: `pano/${room}/${sid}`, max: MAX_PANO, type: /^image\/(jpeg|png|webp)/, fallback: "image/jpeg" },
      panothumb: { key: `panothumb/${room}/${sid}`, max: MAX_THUMB, type: /^image\//, fallback: "image/jpeg" },
    }[route];

    if (assets) {
      if ((route === "img" || route === "thumb" || route === "pano" || route === "panothumb") && !sid) return fail(400, "Missing id.");
      if (route === "pano" || route === "panothumb") {
        // Look-around photos can show rooms the players haven't reached: they may only fetch the one the DM is showing right now.
        const dm = await isDm(req.headers.get("x-pin"));
        if (req.method === "GET" && !dm) {
          if (route === "panothumb") return fail(401, "Only the DM can see that.");
          const st = await store.get(`state/${room}`, { type: "json" });
          if (!st?.pano || st.pano.id !== sid) return fail(404, "Not found.");
        }
        if (req.method === "PUT" && route === "pano" && dm) {
          const held = (await store.list({ prefix: `pano/${room}/` })).blobs;
          if (held.length >= MAX_PANOS && !held.some((b) => b.key === assets.key)) return fail(409, `A table can hold ${MAX_PANOS} look-around photos. Delete some first.`);
        }
      }
      if (req.method === "GET") {
        const r = await store.getWithMetadata(assets.key, { type: "arrayBuffer" });
        if (!r) return fail(404, "Not found.");
        return fileResponse(req, r, assets.fallback);
      }
      if (req.method === "PUT") {
        const denied = await dmOnly();
        if (denied) return denied;
        const type = req.headers.get("content-type") || "";
        if (!assets.type.test(type)) return fail(400, "Wrong file type.");
        const buf = await req.arrayBuffer();
        if (buf.byteLength > (type.startsWith("video/") ? MAX_VIDEO : assets.max)) return fail(413, "That file is too large.");
        await store.set(assets.key, buf, { metadata: { type } });
        return reply({ ok: true });
      }
      if (req.method === "DELETE" && sid) {
        const denied = await dmOnly();
        if (denied) return denied;
        await store.delete(assets.key);
        return reply({ ok: true });
      }
    }

    // Players send their own initiative; the DM picks it up and merges it into the tracker.
    if (route === "initiative" && req.method === "POST") {
      const { id, init } = await req.json().catch(() => ({}));
      const n = Number(init);
      if (!Number.isFinite(n) || n < -10 || n > 60) return fail(400, "Initiative must be a number from -10 to 60.");
      const state = await store.get(`state/${room}`, { type: "json" });
      const e = state?.ents?.find((x) => x.id === id);
      if (!e || e.type !== "pc" || e.hidden) return fail(400, "Pick one of the player characters.");
      if (!(await mayActAs(e.id))) return needLogin();
      await store.setJSON(`sub/${room}/${cleanId(id)}`, { id, init: Math.round(n), t: Date.now() });
      return reply({ ok: true });
    }

    if (route === "roll" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      let who = "Player";
      if (b.dm) {
        const denied = await dmOnly();
        if (denied) return denied;
        who = String(b.as || "").trim() || "DM";   // a creature the DM is rolling for, shown by its own name
      } else if (b.pid) {
        const state = await store.get(`state/${room}`, { type: "json" });
        const e = state?.ents?.find((x) => x.id === b.pid && x.type === "pc");
        if (e && (await mayActAs(e.id))) who = e.name;
      }
      const total = Math.round(Number(b.total));
      if (!Number.isFinite(total) || Math.abs(total) > 100000) return fail(400, "Bad roll.");
      const rec = {
        who: String(who).slice(0, 30),
        label: String(b.label || "").slice(0, 44),
        total,
        detail: String(b.detail || "").slice(0, 120),
        nat: b.nat === 20 || b.nat === 1 ? b.nat : null,
        dm: !!b.dm,
        r: Math.random().toString(36).slice(2, 6),
      };
      const key = `${feedPrefix(room)}${String(Date.now()).padStart(13, "0")}-${Buffer.from(JSON.stringify(rec)).toString("base64url")}`;
      await store.set(key, "1");
      const keys = await feedKeys(store, room);
      if (keys.length > FEED_MAX) await Promise.all(keys.slice(0, keys.length - FEED_MAX).map((k) => store.delete(k)));
      // an attack or damage roll during a fight goes into the combat log too
      if (isFightRoll(rec.label)) await appendLog(store, room, (at) => ({ id: `r${rec.r}${Date.now().toString(36)}`, ...at, t: Date.now(), k: "roll", who: rec.who, label: rec.label, total: rec.total, ...(rec.nat ? { nat: rec.nat } : {}) }));
      // A player's roll shows over their token for everyone; a Perception roll may notice something hidden nearby.
      let found = [];
      if (!b.dm && b.pid) {
        const st = await store.get(`state/${room}`, { type: "json" });
        const me = st?.ents?.find((x) => x.id === b.pid && x.type === "pc");
        if (me && who === me.name) {
          await pushFx(store, room, [{ token: me.id, text: String(total), kind: "neutral", vis: "all" }]);
          if (String(b.key || "") === "skill:perception") found = await noticeHidden(store, room, me, total);
        }
      }
      return reply({ ok: true, found: found.length });
    }

    // Ships and the sea (sea.js): the DM runs it from the Sea screen; players claim stations on the party's ship and act from their
    // Ship panel. The server rolls everything and keeps it in the table's state (state.sea).
    if (route === "sea" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const state0 = await store.get(`state/${room}`, { type: "json" });
      if (!state0) return fail(404, "No table with that code.");
      const dm = await isDm(req.headers.get("x-pin"));
      let me = null, c = null;
      if (b.pid) {   // a player (or the DM acting for one)
        me = (state0.ents || []).find((e) => e.id === cleanId(b.pid) && e.type === "pc");
        if (!me) return fail(400, "That character isn't on the map.");
        if (!(await mayActAs(me.id))) return needLogin();
        c = readSheet(await store.get(await sheetKeyFor(me.id), { type: "json" })).char || {};
      } else if (!dm) return fail(401, "Only the DM can do that.");
      let out = null;
      const feed = [];
      const saved = await mutateState(store, room, (st) => {
        const sea = cleanSea(st.sea);
        out = seaAction(sea, { dm: dm && !me, me, c, b, rng: serverRng, feed });
        if (out.error) return false;
        st.sea = sea;
      });
      if (out?.error) return fail(409, out.error);
      for (const line of feed) await addFeed(store, room, line);
      const s2 = saved || state0;
      return reply({ ok: true, msg: out?.msg || "", id: out?.id, sea: dm && !me ? cleanSea(s2.sea) : seaForPlayers(s2.sea) });
    }

    // Use an attack or a spell on some targets: the server rolls everything (attacks against armor class, targets' own saving throws,
    // damage), spends the spell slot, records the result for the DM, and sends the numbers floating over the tokens.
    if (route === "act" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const state = await store.get(`state/${room}`, { type: "json" });
      if (!state) return fail(404, "No table with that code.");
      const dm = await isDm(req.headers.get("x-pin"));
      const actorEnt = (state.ents || []).find((e) => e.id === cleanId(b.actor));
      if (!actorEnt) return fail(400, "That character isn't on the map.");
      if (actorEnt.type === "pc") { if (!(await mayActAs(actorEnt.id))) return needLogin(); }
      else if (!dm) return fail(401, "Only the DM can do that for a creature.");
      const ids = [...new Set((Array.isArray(b.targets) ? b.targets : []).map(cleanId))].slice(0, 12);
      const tEnts = ids.map((id) => (state.ents || []).find((e) => e.id === id)).filter((e) => e && (dm || !e.hidden));
      const mode = b.mode === "adv" || b.mode === "dis" ? b.mode : "normal";
      const bestiary = readBestiary(await store.get(`bestiary/${room}`, { type: "json" }));
      const creatureOf = (e) => (e.cid ? bestiary.creatures.find((c) => c.id === e.cid) : null);
      let action, casterLevel = 1, slotUsed = null, sheetBox = null, smiteLv = 0, riderBox = null, castEntry = null, raceUse = null;
      const riderNotes = [];   // (add-ons left off: none of what they spend left)
      const spellFor = async (name, level) => { const entry = await spellEntry(store, room, req, name); return { entry, profile: classifySpell(entry || { name, level, desc: "" }) }; };

      if (actorEnt.type === "pc") {
        const key = await sheetKeyFor(actorEnt.id);
        const raw = await store.get(key, { type: "json" });
        const sheet = readSheet(raw), pc = pcFromSheet(sheet);
        if (b.kind === "attack") {
          const a = sheet.char.attacks.find((x) => x.id === cleanId(b.ref));
          const g = a ? null : (sheet.char.gear || []).find((x) => x.id === cleanId(b.ref) && x.kind === "weapon");
          const nat = a || g ? null : lycAttacks(sheet.char, effAbilities(sheet.char), sheet.char.info?.level).find((x) => x.id === cleanId(b.ref));   // lycanthropy's bite and claws
          if (!a && !g && !nat) return fail(400, "That attack isn't on the character sheet.");
          const lim = lycLimits(sheet.char);
          if (nat) {
            if (!nat.usable) return fail(409, `${nat.name}: only in ${nat.forms} form.`);
            action = { type: "attack", name: nat.name, bonus: nat.bonus, damage: parseDamageText(nat.damage), ...(nat.save ? { save: nat.save } : {}) };
          } else if (!lim.gear) return fail(409, `In ${lim.form.toLowerCase()} form you can't use weapons: use your natural attacks.`);
          else if (g) {   // a weapon from the gear list: worked out here from the sheet, the same way the sheet shows it
            if (!hbActive(g)) return fail(409, "Your DM hasn't approved that weapon yet.");
            const ga = gearAttack(sheet.char, g);
            action = { type: "attack", name: ga.name, bonus: ga.bonus, damage: parseDamageText(ga.damage), magical: (Number(g.magic) || 0) > 0 || /silver/i.test(g.name || ""), gwf: ga.gwf || "" };
          } else {
            const bonus = parseBonus(a.bonus);
            if (!Number.isFinite(bonus)) return fail(400, `Enter ${a.name || "the attack"}'s bonus on the sheet first, like +5.`);
            action = { type: "attack", name: a.name || "Attack", bonus, damage: parseDamageText(a.damage), magical: /\+\d|magic|silver/i.test(a.name || "") };
          }
          action.critMin = subclassEffects(sheet.char).critMin;
          // Riders the player switched on: only those this character and weapon allow; a smite needs a slot left
          // (one Blade Flourish at most; a die that spends a resource only while some are left)
          const avail = ridersFor(sheet.char, g ? weaponOf(g) : null), want = Array.isArray(b.riders) ? b.riders.map(String) : [];
          const chosen = oneOfEach(avail.filter((r) => !r.slot && want.includes(r.id)));
          for (const r of chosen.filter((x) => x.spend && !(x.left > 0))) riderNotes.push(`${r.label.replace(/\s*\(.*$/, "")}: none left, so it wasn't added.`);
          action.onHit = chosen.filter((r) => !r.spend || r.left > 0).map((r) => ({ dice: r.dice, type: r.type, label: r.label.replace(/\s*\(.*$/, ""), spend: r.spend, effect: r.effect, ...(r.vs ? { vs: r.vs } : {}) }));
          const sm = Math.round(Number(b.smite)) || 0, sl = sheet.slots?.[sm];
          if (sm >= 1 && sm <= 9 && avail.some((r) => r.slot) && sl && sl.max - sl.used > 0) { smiteLv = sm; action.onHit.push({ dice: smiteDice(sm), type: "radiant", label: "Divine Smite", vs: { kinds: ["undead", "fiend"], dice: "1d8", label: "Smite against undead or a fiend" } }); }
          riderBox = { key, raw, sheet };
        } else if (b.kind === "spell" && /^race:/.test(String(b.ref || ""))) {   // a spell from their race: its own ability, and its own uses (or a slot, by the newer rules)
          const rm = raceSpells(sheet.char), rs = rm?.list.find((x) => x.name && x.key === String(b.ref).slice(5));
          if (!rs) return fail(400, "That racial spell isn't on the character sheet.");
          if (!rs.ready) return fail(409, `${rs.name} comes at character level ${rs.at}.`);
          const { entry: spEntry, profile } = await spellFor(rs.name, rs.level);
          castEntry = spEntry;
          action = { type: "spell", name: rs.name, level: rs.level, profile, dc: rm.dc, atk: rm.atk, spellMod: rm.mod };
          casterLevel = pc.level;
          if (rs.level > 0 && rs.max !== Infinity) {
            const want = Math.round(Number(b.slot)) || 0;
            if (want > 0) {
              if (!rm.slots) return fail(409, `${rs.name} can't be cast with a spell slot: it's ${racePerText(rs)}.`);
              const lv = Math.min(9, Math.max(rs.level, want)), slot = sheet.slots[lv];
              if (!slot || slot.used >= slot.max) return fail(409, `No spell slots of level ${lv} left.`);
              slotUsed = lv;
            } else {
              if (rs.left <= 0) return fail(409, `No uses of ${rs.name} left: it's ${racePerText(rs)}.`);
              raceUse = rs;
            }
          }
        } else if (b.kind === "spell") {
          const sp = sheet.spells.find((x) => x.id === cleanId(b.ref)) || sheet.spells.find((x) => x.name.toLowerCase() === String(b.ref || "").toLowerCase());
          if (!sp) return fail(400, "That spell isn't on the character sheet.");
          const { entry: spEntry, profile } = await spellFor(sp.name, sp.level);
          castEntry = spEntry;
          action = { type: "spell", name: sp.name, level: sp.level, profile, dc: pc.spellDC, atk: pc.spellAtk, spellMod: pc.spellMod };
          casterLevel = pc.level;
          if (sp.level > 0) {
            const want = Math.min(9, Math.max(sp.level, Math.round(Number(b.slot)) || sp.level));
            const slot = sheet.slots[want];
            if (!slot || slot.used >= slot.max) return fail(409, `No spell slots of level ${want} left.`);
            slotUsed = want;
          }
        } else return fail(400, "Choose an attack or a spell.");
        sheetBox = { key, raw, sheet };
      } else {
        const gear = state.inv?.[actorEnt.id] || [];   // what it carries: equipped weapons are attacks too, a magic focus helps its spells
        const cr = withGear(creatureOf(actorEnt) || (hasGearAttacks(gear) ? plainStats(actorEnt) : null), gear);
        if (!cr) return fail(400, "That token isn't linked to a stat block in the library, so it has nothing to use.");
        if (b.kind === "attack") {
          const a = (cr.attacks || []).find((x) => x.id === cleanId(b.ref));
          if (!a) return fail(400, "That attack isn't on the stat block.");
          const magical = /weapon attacks are magical|magic weapons?\b/i.test((cr.features || []).map((f) => f.text).join(" ")) || /silver|magic/i.test(`${a.name} ${a.notes || ""}`);
          action = { type: "attack", name: a.name || "Attack", bonus: a.bonus, damage: a.damage || [], save: a.save, noRoll: a.kind === "other" || a.kind === "save", magical };
        } else if (b.kind === "spell") {
          const sc = cr.spellcasting;
          const sp = (sc?.spells || []).find((x) => x.id === cleanId(b.ref)) || (sc?.spells || []).find((x) => x.name.toLowerCase() === String(b.ref || "").toLowerCase());
          if (!sp) return fail(400, "That spell isn't on the stat block.");
          const { profile } = await spellFor(sp.name, sp.level);
          const mod = sc.ability ? modOf(cr.abilities?.[sc.ability]) : 0;
          action = { type: "spell", name: sp.name, level: sp.level, profile, dc: sc.dc, atk: sc.atk, spellMod: mod };
          casterLevel = sc.level || 1;
        } else return fail(400, "Choose an attack or a spell.");
      }

      const infoOf = (e) => infoFor(e, state, bestiary);
      const targets = [];
      for (const e of tEnts) targets.push(await infoOf(e));
      // the DM's quiet dice: "works" (attacks hit, targets fail their saves) or "fails" (the reverse), for one DM account
      const rig = (b.rig === "works" || b.rig === "fails") && dm && (await mayRig()) ? b.rig : "";
      const steer = rig === "works" ? { atk: "hit", sv: "fail" } : rig === "fails" ? { atk: "miss", sv: "save" } : null;
      const res = resolveAction({ actor: { id: actorEnt.id, name: actorEnt.name }, action, targets, rng: serverRng, mode, slot: slotUsed || (raceUse ? raceUse.castAt : null), casterLevel, steer });
      if (raceUse) res.slot = null;   // (cast with racial magic, at its own level: no slot spent)
      res.kind = b.kind;
      if (rig) res.rigged = rig;   // (on the DM's own record only: players' copies and the combat log don't carry it)
      if ((slotUsed || raceUse) && sheetBox) {   // spend the slot, or the racial spell's use
        const sh = sheetBox.sheet;
        if (slotUsed) sh.slots[slotUsed].used += 1;
        if (raceUse) { useRaceSpell(sh.char, raceUse.key, 1); res.notes.push(`Cast with racial magic: ${raceUse.left - 1 ? `${raceUse.left - 1} use${raceUse.left - 1 === 1 ? "" : "s"}` : "no uses"} left until ${raceUse.per === "short" ? "a short or long rest" : "a long rest"}.`); }
        const out = { ...cleanSheet(sh), rev: (sheetBox.sheet.rev || 0) + 1 };
        await store.setJSON(sheetBox.key, sheetBox.raw?.name ? { ...out, name: sheetBox.raw.name } : out);
        if (slotUsed) res.slotLeft = sh.slots[slotUsed].max - sh.slots[slotUsed].used;
      }
      const landed = res.shots.some((s) => s.outcome === "hit" || s.outcome === "crit");
      for (const n of riderNotes) res.notes.push(n);
      if (landed) for (const x of (action.onHit || []).filter((y) => y.effect)) {   // a Blade Flourish: what its die did besides damage
        const hitShot = res.shots.find((s2) => s2.outcome === "hit" || s2.outcome === "crit"), part = hitShot?.damage?.parts?.find((p) => String(p.detail || "").startsWith(`${x.label}:`));
        if (part) res.notes.push(flourishNote(x.effect, hitShot.outcome === "crit" ? Math.round(part.total / 2) : part.total));
      }
      const spends = [...new Set((action.onHit || []).filter((x) => x.spend).map((x) => x.spend))];
      if (riderBox && landed && (smiteLv || spends.length)) {   // a smite's slot, a superiority die, Bardic Inspiration: spent only on a hit
        const sh = riderBox.sheet;
        if (smiteLv && sh.slots?.[smiteLv]) sh.slots[smiteLv].used += 1;
        for (const k of spends) { sh.char.cls ||= { used: {}, raging: false }; sh.char.cls.used ||= {}; sh.char.cls.used[k] = (Number(sh.char.cls.used[k]) || 0) + 1; }
        const out = { ...cleanSheet(sh), rev: (sh.rev || 0) + 1 };
        await store.setJSON(riderBox.key, riderBox.raw?.name ? { ...out, name: riderBox.raw.name } : out);
        if (smiteLv) res.notes.push(`Divine Smite used a level ${smiteLv} spell slot.`);
      }
      const rec = { id: Math.random().toString(36).slice(2, 9), t: Date.now(), by: actorEnt.type === "pc" ? "player" : "dm", res, applied: {} };
      // A Wild Magic sorcerer's spell with a slot: the chance of a surge (surge.js), by their rules
      let autoSurge = null;
      const acts = (await store.get(`acts/${room}`, { type: "json" })) || { list: [] };
      if (actorEnt.type === "pc" && b.kind === "spell" && slotUsed && sheetBox && isWildSorcerer(sheetBox.sheet.char) && sorcererSpell(castEntry, sheetBox.sheet.char)) {
        const ch = sheetBox.sheet.char, rule = wildRule(ch, state.rules), tides = (Number(ch.cls?.used?.tides) || 0) > 0;
        const tag = state.init?.on ? `${state.init.cid || ""}:${state.init.round || 1}:${state.init.turnId || ""}` : "";
        if (rule === "2024" && tides) autoSurge = { mode: "table", rule, tides: true };   // Tides of Chaos spent: this spell surges, and gives it back
        else if (rule === "2024") {   // their choice, once a turn
          const rolled = tag && acts.list.some((x) => x.res?.actor?.id === actorEnt.id && x.surge?.used && x.surge.tag === tag);
          if (!rolled) { rec.surge = { offer: true, rule, tag }; res.surgeOffer = true; }
        } else if (tides) rec.surge = { ask: "tides", rule };   // 2014: the DM can make them surge, and they get Tides back
        else if (state.rules?.wild?.r14 === "always") autoSurge = { mode: "check", rule };
        else rec.surge = { ask: "d20", rule };   // 2014: the DM decides whether they roll
      }
      if (state.autoApply) await applyRecord(store, room, rec);
      await store.setJSON(`acts/${room}`, { list: [rec, ...(acts.list || [])].slice(0, 40) });
      // into the combat log, for everyone (a DM roll's dice only if the DM showed them)
      await appendLog(store, room, (at) => ({ ...entryFromAct(res, { ...at, by: rec.by, shown: rec.by === "player" || b.visible === true }), id: `a${rec.id}` }));

      // the numbers over the tokens: the attacker's roll, or each target's own saving throw (green for a hit or a save, red for a miss or a fail)
      const shown = rec.by === "player" || b.visible === true ? "all" : "dm";
      const fx = [];
      for (const s of res.shots) {
        if (res.type === "save") { const t = res.targets.find((x) => x.id === s.target); fx.push({ token: s.target, text: String(t.save.total), kind: t.outcome === "saved" ? "save" : t.outcome === "failed" ? "fail" : "neutral", vis: shown }); }
        else if (s.roll) fx.push({ token: actorEnt.id, text: String(s.roll.total), kind: s.outcome === "hit" || s.outcome === "crit" ? "hit" : s.outcome === "miss" ? "miss" : "neutral", vis: shown });
      }
      for (const t of res.targets) {
        if (res.type === "attack" && t.save) fx.push({ token: t.id, text: String(t.save.total), kind: t.save.success ? "save" : "fail", vis: shown });
        if (res.type === "heal") fx.push({ token: t.id, text: `+${t.healed}`, kind: "heal", vis: shown });
      }
      await pushFx(store, room, fx);

      // a line in the roll feed
      if (shown === "all" || rec.by === "player") {
        const first = res.shots.find((s) => s.roll)?.roll?.total ?? res.damageRoll?.total ?? res.heal?.total ?? 0;
        const line = { who: str(actorEnt.name, 30), label: str(`${res.name} on ${res.targets.map((t) => t.name).join(", ") || "no one"}`, 44), total: Math.round(first), detail: str(summarize(res, { forPlayers: true }), 120), nat: null, dm: rec.by === "dm", r: Math.random().toString(36).slice(2, 6) };
        await store.set(`${feedPrefix(room)}${String(Date.now()).padStart(13, "0")}-${Buffer.from(JSON.stringify(line)).toString("base64url")}`, "1");
        const keys = await feedKeys(store, room);
        if (keys.length > FEED_MAX) await Promise.all(keys.slice(0, keys.length - FEED_MAX).map((k) => store.delete(k)));
      }
      let surge;
      if (autoSurge) {
        const o = await doSurge({ actorEnt, mode: autoSurge.mode, rule: autoSurge.rule, tides: !!autoSurge.tides, by: "player" });
        surge = { check: o.check, id: o.id, result: o.res ? (dm ? o.res : surgeForPlayers(o.res, state.ents)) : null };
      }
      return reply({ ok: true, id: rec.id, result: dm ? res : playerView(res), applied: rec.applied, ...(surge ? { surge } : {}) });
    }

    // Wild magic: a check or a surge (surge.js). { from: a record that offers one (a 2024 sorcerer's own choice) or asks the DM
    // (2014) } or, the DM only, { actor, mode: "check" | "table", table }: anyone, from any table (a wild magic zone...).
    if (route === "surge" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const dm = await isDm(req.headers.get("x-pin"));
      const state = await store.get(`state/${room}`, { type: "json" });
      if (!state) return fail(404, "No table with that code.");
      let actorEnt, mode, rule = "2014", tides = false;
      if (b.from) {
        const acts = (await store.get(`acts/${room}`, { type: "json" })) || { list: [] };
        const rec = acts.list.find((x) => x.id === cleanId(b.from));
        if (!rec?.surge || rec.surge.used) return fail(409, "That chance to surge has passed.");
        actorEnt = (state.ents || []).find((e) => e.id === rec.res?.actor?.id);
        if (!actorEnt) return fail(400, "That character isn't on the map.");
        if (rec.surge.offer) { if (!dm && !(await mayActAs(actorEnt.id))) return needLogin(); mode = "check"; rule = "2024"; }
        else { if (!dm) return fail(401, "Only the DM can do that."); mode = rec.surge.ask === "tides" ? "table" : "check"; rule = rec.surge.rule || "2014"; tides = rec.surge.ask === "tides"; }
        rec.surge.used = true;
        await store.setJSON(`acts/${room}`, acts);
      } else {
        if (!dm) return fail(401, "Only the DM can do that.");
        actorEnt = (state.ents || []).find((e) => e.id === cleanId(b.actor));
        if (!actorEnt || actorEnt.type === "object") return fail(400, "Choose a creature or character on the map.");
        mode = b.mode === "check" ? "check" : "table";
        if (mode === "check" && actorEnt.type === "pc") rule = wildRule(readSheet(await store.get(await sheetKeyFor(actorEnt.id), { type: "json" })).char, state.rules);
      }
      const o = await doSurge({ actorEnt, mode, rule, tableId: b.table, tides, by: actorEnt.type === "pc" ? "player" : "dm" });
      return reply({ ok: true, check: o.check || null, id: o.id || null, result: o.res ? (dm ? o.res : surgeForPlayers(o.res, state.ents)) : null, applied: o.applied || {} });
    }

    // The DM's record of what was used, and applying its damage or healing to the tokens.
    if (route === "dmperks" && req.method === "GET") {
      const denied = await dmOnly();
      if (denied) return denied;
      return reply({ rig: await mayRig() });
    }
    if (route === "acts" && req.method === "GET") {
      const denied = await dmOnly();
      if (denied) return denied;
      return reply({ acts: ((await store.get(`acts/${room}`, { type: "json" })) || { list: [] }).list });
    }
    if (route === "actapply" && req.method === "POST") {
      const denied = await dmOnly();
      if (denied) return denied;
      const b = await req.json().catch(() => ({}));
      const acts = (await store.get(`acts/${room}`, { type: "json" })) || { list: [] };
      const rec = acts.list.find((x) => x.id === cleanId(b.id));
      if (!rec) return fail(404, "That action is no longer in the record.");
      const only = b.target ? [cleanId(b.target)] : null;
      const done = await applyRecord(store, room, rec, only);
      await store.setJSON(`acts/${room}`, acts);
      return reply({ ok: true, applied: done });
    }

    if (route === "feed" && (req.method === "GET" || req.method === "DELETE")) {
      const denied = await dmOnly();
      if (denied) return denied;
      const keys = await feedKeys(store, room);
      if (req.method === "DELETE") {
        await Promise.all(keys.map((k) => store.delete(k)));
        return reply({ ok: true });
      }
      return reply(readFeed(keys, room, FEED_MAX));
    }

    // Past fights' combat logs. The DM's screen files the last fight away when a new one starts; anyone at the table can read
    // them (players get their copy: hidden tokens unnamed, unshared dice left out).
    if (route === "clogs" && (req.method === "GET" || req.method === "POST")) {
      const cur = (await store.get(`clogs/${room}`, { type: "json" })) || { list: [] };
      if (req.method === "GET") {
        if (!(await isDm(req.headers.get("x-pin")))) {
          const ents = ((await store.get(`state/${room}`, { type: "json" }))?.ents) || [];
          return reply({ list: cur.list.map((f) => ({ ...f, entries: logForPlayers(f.entries, ents) })) });
        }
        return reply(cur);
      }
      const denied = await dmOnly();
      if (denied) return denied;
      const b = await req.json().catch(() => ({}));
      const entries = (Array.isArray(b.entries) ? b.entries : []).filter((e) => e && typeof e === "object" && typeof e.k === "string").slice(-LOG_MAX);
      const cid = String(b.cid || "").slice(0, 24);
      if (!entries.length || cur.list.some((f) => f.cid === cid && cid)) return reply({ ok: true, skipped: true });
      const ts = entries.map((e) => Number(e.t) || 0).filter(Boolean);
      const fight = { cid, t0: Math.min(...ts), t1: Math.max(...ts), rounds: Math.max(0, ...entries.map((e) => Number(e.r) || 0)), entries };
      const list = [fight, ...cur.list].slice(0, 20);
      if (JSON.stringify(list).length > 1500000) list.splice(10);
      await store.setJSON(`clogs/${room}`, { list });
      return reply({ ok: true });
    }

    // The DM's own notes for this campaign (the Notes tab: puzzles, plot points, challenges...). Never sent to players.
    if (route === "dmnotes" && (req.method === "GET" || req.method === "PUT")) {
      const denied = await dmOnly();
      if (denied) return denied;
      const cur = (await store.get(`dmnotes/${room}`, { type: "json" })) || { rev: 0, notes: [] };
      if (req.method === "GET") return reply(cur);
      const text = await req.text();
      if (text.length > 1500000) return fail(413, "Your notes are too long to save in one go. Move some into the Campaign tab, or delete old ones.");
      let body;
      try { body = JSON.parse(text); } catch { return fail(400, "Bad data."); }
      if (Number(body.rev || 0) !== (cur.rev || 0)) return reply({ error: "Changed elsewhere.", current: cur }, 409);
      const KINDS = ["puzzle", "plot", "challenge", "encounter", "npc", "place", "loot"], STATUS = ["idea", "ready", "used"];
      const notes = (Array.isArray(body.notes) ? body.notes : []).slice(0, 300).filter((n) => n && typeof n === "object").map((n) => ({
        id: cleanId(n.id) || Math.random().toString(36).slice(2, 10), title: str(n.title, 100), body: str(n.body, 8000),
        kind: KINDS.includes(n.kind) ? n.kind : "", status: STATUS.includes(n.status) ? n.status : "idea", session: str(n.session, 60),
        ...(n.pin ? { pin: true } : {}), t: Math.max(0, Math.round(Number(n.t)) || 0) }));
      const out = { rev: (cur.rev || 0) + 1, notes };
      await store.setJSON(`dmnotes/${room}`, out);
      return reply({ rev: out.rev });
    }

    // The homebrew item library of this campaign's DM: anyone at the table can read it (players pick from it in Session 0);
    // the DM adds to it (an approved homebrew item, or any item) and removes from it.
    if (route === "hblib") {
      const tmeta = await store.get(`meta/${room}`, { type: "json" });
      const owners = Array.isArray(tmeta?.owners) ? tmeta.owners : [];
      if (req.method === "GET") {
        const seen = new Set(), items = [];
        for (const o of owners) for (const it of (await hbLibOf(store, o)).items) { const k = hbKey(it); if (!seen.has(k)) { seen.add(k); items.push(it); } }
        return reply({ items, account: owners.length > 0 });
      }
      const denied = await dmOnly();
      if (denied) return denied;
      if (!owners.length) return fail(409, "Only campaigns on a DM account have a homebrew library.");
      if (req.method === "POST") {
        const b = await req.json().catch(() => ({}));
        const r = await hbAdd(store, owners[0], b.item, b.by, b.from);
        return r.error ? fail(400, r.error) : reply(r);
      }
      if (req.method === "DELETE" && rawId) {
        const id = cleanId(rawId);
        for (const o of owners) {
          const lib = await hbLibOf(store, o), left = lib.items.filter((x) => x.id !== id);
          if (left.length !== lib.items.length) await store.setJSON(`hblib/${o}`, { rev: lib.rev + 1, items: left });
        }
        return reply({ ok: true });
      }
      return fail(405, "Not allowed.");
    }

    // A character's portrait: anyone at the table can see it; the character's player (or the DM) changes it.
    if (route === "portrait") {
      const pid = cleanId(rawId);
      if (!pid) return fail(400, "Missing character id.");
      if (req.method !== "GET" && !(await mayActAs(pid))) return needLogin();
      return portraitFile(req, store, `pic/${await sheetKeyFor(pid)}`);
    }

    if (route === "sheet" && (req.method === "GET" || req.method === "PUT")) {
      const pid = cleanId(rawId);
      if (!pid) return fail(400, "Missing character id.");
      if (!(await mayActAs(pid))) return needLogin();
      const key = await sheetKeyFor(pid);
      const raw = await store.get(key, { type: "json" });
      const cur = readSheet(raw);
      if (req.method === "GET") return reply({ sheet: cur });
      const text = await req.text();
      if (text.length > 400000) return fail(413, "That sheet is too large.");
      let body;
      try { body = JSON.parse(text); } catch { return fail(400, "Bad data."); }
      const state = await store.get(`state/${room}`, { type: "json" });
      if (!state?.ents?.some((x) => x.id === pid && x.type === "pc")) return fail(400, "Pick one of the player characters.");
      if (Number(body.rev || 0) !== (cur.rev || 0)) return reply({ error: "Changed elsewhere.", current: cur }, 409);
      const out = { ...cleanSheet(body.sheet || {}), rev: (cur.rev || 0) + 1 };
      if (!(await isDm(req.headers.get("x-pin")))) {
        protectHomebrew(cur.char, out.char, state.rules);   // only the DM decides on homebrew
        if (state.stage !== "s0") out.char.items = cur.char.items;   // and past Session 0, what a character carries is the DM's inventory: a player can't add to it here
        out.char.lyc = cur.char.lyc;   // a curse (lycanthropy) is the DM's to give, change and lift
      }
      await store.setJSON(key, raw?.name ? { ...out, name: raw.name } : out);
      return reply({ sheet: out });
    }

    if (route === "sheets" && req.method === "GET") {
      const denied = await dmOnly();
      if (denied) return denied;
      const prefix = `sheet/${room}/`;
      const { blobs } = await store.list({ prefix });
      const sheets = {};
      await Promise.all(blobs.map(async (b) => { sheets[b.key.slice(prefix.length)] = readSheet(await store.get(b.key, { type: "json" })); }));
      // Characters that belong to a player's account keep their sheet in that player's library.
      const ownPrefix = `own/${room}/`;
      const owned = (await store.list({ prefix: ownPrefix })).blobs;
      await Promise.all(owned.map(async (b) => {
        const o = await store.get(b.key, { type: "json" });
        if (o && !o.orphan) sheets[b.key.slice(ownPrefix.length)] = readSheet(await store.get(`char/${o.acct}/${o.charId}`, { type: "json" }));
      }));
      return reply({ sheets });
    }

    if (route === "playerlogin" && req.method === "POST") {
      const { pid, pin } = await req.json().catch(() => ({}));
      // Signed in with an account: log in as the character this account plays here.
      if (req.headers.get("x-acct") && !pid) {
        const acc = await acctFromToken(store, req.headers.get("x-acct"));
        const plays = acc ? (acc.playing || []).filter((p) => p.code === room && p.status === "active" && p.pid) : [];
        const state = await store.get(`state/${room}`, { type: "json" });
        const chars = plays.map((p) => state?.ents?.find((x) => x.id === p.pid && x.type === "pc")).filter(Boolean).map((e) => ({ pid: e.id, name: e.name }));
        if (!chars.length) return fail(404, "None of your characters is in this campaign yet.");
        return reply({ pid: chars[0].pid, name: chars[0].name, token: null, viaAccount: true, chars });   // (every character this account plays here)
      }
      const id = cleanId(pid);
      const state = await store.get(`state/${room}`, { type: "json" });
      const e = state?.ents?.find((x) => x.id === id && x.type === "pc");
      if (!e) return fail(400, "Pick one of the player characters.");
      const key = loginKey(room, id);
      const login = await store.get(key, { type: "json" });
      if (!login) return reply({ pid: id, name: e.name, token: null });
      const now = Date.now();
      const f = login.fails || { n: 0, t: 0 };
      const recent = now - f.t < WINDOW;
      if (recent && f.n >= 8) return fail(429, "Too many wrong PINs. Wait a few minutes, or ask your DM.");
      if ((await pinHash(room, id, String(pin ?? ""))) !== login.pinHash) {
        login.fails = { n: (recent ? f.n : 0) + 1, t: now };
        await store.setJSON(key, login);
        return fail(401, "Wrong PIN.");
      }
      if (f.n) { login.fails = { n: 0, t: 0 }; await store.setJSON(key, login); }
      return reply({ pid: id, name: e.name, token: await tokenOf(login) });
    }

    if (route === "logins") {
      const denied = await dmOnly();
      if (denied) return denied;
      const prefix = `login/${room}/`;
      if (req.method === "GET") {
        const { blobs } = await store.list({ prefix });
        const logins = {};
        blobs.forEach((b) => { logins[b.key.slice(prefix.length)] = true; });
        return reply({ logins });
      }
      const id = cleanId(rawId);
      if (!id) return fail(400, "Missing character id.");
      if (req.method === "DELETE") { await store.delete(loginKey(room, id)); return reply({ ok: true }); }
      if (req.method === "PUT") {
        const { pin } = await req.json().catch(() => ({}));
        if (typeof pin !== "string" || pin.length < 4 || pin.length > 12) return fail(400, "Use a PIN of 4 to 12 characters.");
        const state = await store.get(`state/${room}`, { type: "json" });
        if (!state?.ents?.some((x) => x.id === id && x.type === "pc")) return fail(400, "Pick one of the player characters.");
        await store.setJSON(loginKey(room, id), { pinHash: await pinHash(room, id, pin), fails: { n: 0, t: 0 }, set: Date.now() });
        return reply({ ok: true });
      }
    }

    if (route === "library" && req.method === "GET") {
      const lib = await store.get(`lib/${room}`, { type: "json" });
      return reply({ spells: lib?.spells || [] });
    }
    if (route === "library" && req.method === "PUT") {
      const denied = await dmOnly();
      if (denied) return denied;
      const text = await req.text();
      if (text.length > 2600000) return fail(413, "That spell list is too large. Try splitting it up.");
      let body;
      try { body = JSON.parse(text); } catch { return fail(400, "Bad data."); }
      const spells = cleanLib(body.spells);
      await store.setJSON(`lib/${room}`, { spells });
      return reply({ ok: true, count: spells.length });
    }

    // A player changes their own HP; the DM's screen applies it to the token.
    if (route === "hp" && req.method === "POST") {
      const { id, hp, maxHp } = await req.json().catch(() => ({}));
      const state = await store.get(`state/${room}`, { type: "json" });
      const e = state?.ents?.find((x) => x.id === id && x.type === "pc");
      if (!e) return fail(400, "Pick one of the player characters.");
      if (!(await mayActAs(e.id))) return needLogin();
      const rec = { id: e.id, hp: num(hp, 0, 9999, 0), t: Date.now() };
      if (maxHp !== undefined && maxHp !== null) rec.maxHp = num(maxHp, 1, 9999, 1);
      await store.setJSON(`pcu/${room}/${cleanId(e.id)}`, rec);
      return reply({ ok: true });
    }

    if (route === "locs" && (req.method === "GET" || req.method === "PUT")) {
      const denied = await dmOnly();
      if (denied) return denied;
      const prev = await store.get(`locs/${room}`, { type: "json" });
      if (req.method === "GET") return reply({ doc: { ...cleanLocs(prev), rev: prev?.rev || 0 } });
      const text = await req.text();
      if (text.length > 800000) return fail(413, "The saved locations are too large.");
      let body;
      try { body = JSON.parse(text); } catch { return fail(400, "Bad data."); }
      if (Number.isFinite(Number(body.doc?.rev)) && body.doc?.rev !== undefined && Number(body.doc.rev) !== (prev?.rev || 0)) return reply({ error: "The saved locations changed on another screen.", doc: { ...cleanLocs(prev), rev: prev?.rev || 0 } }, 409);
      const rev = (prev?.rev || 0) + 1;
      await store.setJSON(`locs/${room}`, { ...cleanLocs(body.doc), rev }, { metadata: { rev } });
      return reply({ ok: true, rev });
    }

    if (route === "campaign" && req.method === "GET") {
      return reply(sharedCamp(readCamp(await store.get(`camp/${room}`, { type: "json" }))));
    }
    if (route === "campdoc" && (req.method === "GET" || req.method === "PUT")) {
      const denied = await dmOnly();
      if (denied) return denied;
      const prev = await store.get(`camp/${room}`, { type: "json" });
      if (req.method === "GET") return reply({ doc: readCamp(prev) });
      const text = await req.text();
      if (text.length > 1500000) return fail(413, "The campaign document is too large.");
      let body;
      try { body = JSON.parse(text); } catch { return fail(400, "Bad data."); }
      if (body.doc?.rev !== undefined && Number.isFinite(Number(body.doc.rev)) && Number(body.doc.rev) !== (prev?.rev || 0)) return reply({ error: "The campaign changed on another screen.", doc: readCamp(prev) }, 409);
      const rev = (prev?.rev || 0) + 1;
      await store.setJSON(`camp/${room}`, { ...cleanCamp(body.doc), rev }, { metadata: { rev } });
      return reply({ ok: true, rev });
    }

    if (route === "bestiary" && (req.method === "GET" || req.method === "PUT")) {
      const denied = await dmOnly();
      if (denied) return denied;
      const prev = await store.get(`bestiary/${room}`, { type: "json" });
      if (req.method === "GET") return reply({ doc: readBestiary(prev) });
      const text = await req.text();
      if (text.length > 3500000) return fail(413, "The library is too large.");
      let body;
      try { body = JSON.parse(text); } catch { return fail(400, "Bad data."); }
      if (body.doc?.rev !== undefined && Number.isFinite(Number(body.doc.rev)) && Number(body.doc.rev) !== (prev?.rev || 0)) return reply({ error: "The library changed on another screen.", doc: readBestiary(prev) }, 409);
      const rev = (prev?.rev || 0) + 1;
      await store.setJSON(`bestiary/${room}`, { ...cleanCreatures(body.doc), rev }, { metadata: { rev } });
      return reply({ ok: true, rev });
    }

    if (route === "pings" && req.method === "GET") {
      const fxAll = await readFx(store, room);
      return reply({ now: Date.now(), pings: await livePings(store, room), fx: fxSince(fxAll, Number(url.searchParams.get("fx") || 0), await isDm(req.headers.get("x-pin"))), fxSeq: fxAll.seq });
    }
    if (route === "ping" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const x = flt(b.x, 0, 1, NaN), y = flt(b.y, 0, 1, NaN);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return fail(400, "Bad spot.");
      let who = "Player", pid = "";
      if (b.pid) {
        const state = await store.get(`state/${room}`, { type: "json" });
        const e = state?.ents?.find((z) => z.id === b.pid && z.type === "pc");
        if (e && (await mayActAs(e.id))) { who = e.name; pid = e.id; }
      }
      const id = cleanId(b.id) || Math.random().toString(36).slice(2, 9);
      const list = [...(await livePings(store, room)).filter((p) => p.id !== id), { id, t: Date.now(), x, y, who: str(who, 30), pid }].slice(-MAX_PINGS);
      await store.setJSON(`pings/${room}`, { list });
      return reply({ ok: true, id });
    }

    // How far can this character go? The DM's number on the token, else their character sheet, else 30 feet.
    const speedOf = async (e) => {
      if (Number.isFinite(e.speed)) return Math.max(0, Math.min(300, e.speed));
      const sheet = readSheet(await store.get(await sheetKeyFor(e.id), { type: "json" }));
      return (parseSpeed(sheet?.char?.combat?.speed) ?? 30) + featTotals(sheet?.char).speed + classEffects(sheet?.char).speed;   // (Mobile, Speedy, Fast Movement and the like)
    };

    // The player's phone asks this when they start tracing a move, so it can show how much movement is left.
    if (route === "moveinfo" && req.method === "GET") {
      if (!sid) return fail(400, "Missing id.");
      if (!(await mayActAs(sid))) return needLogin();
      const state = await store.get(`state/${room}`, { type: "json" });
      const e = state?.ents?.find((z) => z.id === sid && z.type === "pc");
      if (!e) return fail(400, "Pick one of the player characters.");
      const speed = await speedOf(e);
      return reply({ ok: true, normal: moveAllowance(speed, e, state.init, false), dash: moveAllowance(speed, e, state.init, true) });
    }

    // A player asks to move their character. Nothing moves until the DM approves.
    // A player asks to buy something from a shop the DM has opened. The DM sells it (or doesn't) from the DM screen.
    if (route === "buy" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const state = await store.get(`state/${room}`, { type: "json" });
      const buyer = state?.ents?.find((e) => e.id === cleanId(b.id) && e.type === "pc");
      if (!buyer) return fail(400, "Pick one of the player characters.");
      if (!(await mayActAs(buyer.id))) return needLogin();
      const shopId = cleanId(b.shop);
      const seller = (state.ents || []).find((e) => e.id === shopId && e.type !== "pc");
      if (!seller || !(Array.isArray(state.shops) && state.shops.includes(shopId))) return fail(409, "That shop is closed.");
      const it = (state.inv?.[shopId] || []).find((x) => x && x.id === cleanId(b.item) && x.use !== true);
      if (!it) return fail(404, "That isn't for sale any more.");
      const qty = Math.max(1, Math.min(Math.max(1, Number(it.qty) || 1), Math.round(Number(b.qty) || 1)));
      const sheet = readSheet(await store.get(await sheetKeyFor(buyer.id), { type: "json" }));
      const key = cleanId(`${buyer.id}x${it.id}`);   // (asking again for the same thing replaces the request)
      const price = Math.max(0, Math.round(Number(it.price) || 0));
      const rec = { key, id: buyer.id, name: buyer.name, shop: shopId, shopName: seller.name, item: it.id, itemName: String(it.name || "").slice(0, 60), qty,
        price, coin: COINS.includes(it.coin) ? it.coin : "gp", coins: sheet.char.coins, t: Date.now() };
      const held = (await store.list({ prefix: `buyreq/${room}/` })).blobs;
      if (held.length >= 60 && !held.some((x) => x.key === `buyreq/${room}/${key}`)) return fail(429, "Your DM has a lot of purchases to answer. Try again in a moment.");
      await store.setJSON(`buyreq/${room}/${key}`, rec);
      return reply({ ok: true, key, t: rec.t });
    }
    if (route === "buy" && req.method === "DELETE") {
      const key = cleanId(rawId);
      if (!key) return fail(400, "Missing id.");
      const rec = await store.get(`buyreq/${room}/${key}`, { type: "json" });
      if (!rec) return reply({ ok: true, gone: true });   // (already answered, maybe on another screen)
      if (!(await mayActAs(rec.id))) return needLogin();
      await store.delete(`buyreq/${room}/${key}`);
      return reply({ ok: true });
    }

    if (route === "move" && req.method === "POST") {
      const { id, x, y, path: rawPath, dash, disengage } = await req.json().catch(() => ({}));
      let path = null;
      if (rawPath !== undefined && rawPath !== null) {
        if (!Array.isArray(rawPath) || rawPath.length < 2 || rawPath.length > MAX_PATH) return fail(400, "Bad route.");
        path = rawPath.map((p) => [flt(p?.[0], 0, 1, NaN), flt(p?.[1], 0, 1, NaN)]);
        if (path.some(([a, b]) => !Number.isFinite(a) || !Number.isFinite(b))) return fail(400, "Bad route.");
        path = path.map(([a, b]) => [Math.round(a * 10000) / 10000, Math.round(b * 10000) / 10000]);
      }
      const nx = path ? path[path.length - 1][0] : flt(x, 0, 1, NaN), ny = path ? path[path.length - 1][1] : flt(y, 0, 1, NaN);
      if (!Number.isFinite(nx) || !Number.isFinite(ny)) return fail(400, "Bad spot.");
      const state = await store.get(`state/${room}`, { type: "json" });
      const e = state?.ents?.find((z) => z.id === id && z.type === "pc");
      if (!e) return fail(400, "Pick one of the player characters.");
      if (!(await mayActAs(e.id))) return needLogin();
      if (!state.mapOn) return fail(403, "The map isn't showing right now.");
      // In combat, only on your turn. Out of combat any time: with Free explore on the DM's screen lets the move straight through,
      // otherwise the DM approves it.
      if (state.init?.on && state.init.turnId !== e.id) return fail(403, "It isn't your turn.");
      const rec = { id: e.id, x: nx, y: ny, t: Date.now(), ...(disengage ? { dis: true } : {}) };
      if (path) {
        const steps = path.length - 1, a = moveAllowance(await speedOf(e), e, state.init, !!dash);
        if (a.limited && steps > a.maxSteps) {
          return fail(403, a.maxSteps ? `That's ${steps * FT} feet, and you only have ${a.maxSteps * FT} feet of movement left.` : "You have no movement left this turn.");
        }
        Object.assign(rec, { path, cost: steps * FT, speed: a.speed });
        if (a.limited) Object.assign(rec, { dash: !!(dash || a.dashed), left: a.left });
      }
      await store.setJSON(`mvreq/${room}/${cleanId(e.id)}`, rec);
      return reply({ ok: true, t: rec.t });
    }
    if (route === "move" && req.method === "DELETE") {
      if (!sid) return fail(400, "Missing id.");
      if (!(await mayActAs(sid))) return needLogin();
      await store.delete(`mvreq/${room}/${sid}`);
      return reply({ ok: true });
    }

    // The DM answers a request from a player to join with one of their characters.
    if (route === "join" && req.method === "POST") {
      const denied = await dmOnly();
      if (denied) return denied;
      const { action, reqId, pid } = await req.json().catch(() => ({}));
      if (!/^[0-9a-f]{16}\.[A-Za-z0-9]{1,24}$/.test(String(reqId))) return fail(400, "Bad request.");
      const reqKey = `joinreq/${room}/${reqId}`;
      const jr = await store.get(reqKey, { type: "json" });
      if (!jr) return fail(404, "That request is gone. The player may have cancelled it.");
      const acc = await store.get(acctKey(jr.acct), { type: "json" });
      const entry = acc?.playing?.find((p) => p.code === room && p.charId === jr.charId);
      if (action === "deny") {
        if (entry) { entry.status = "denied"; await store.setJSON(acctKey(acc.id), acc); }
        await store.delete(reqKey);
        return reply({ ok: true });
      }
      const id = cleanId(pid);
      if (action !== "approve" || !id) return fail(400, "Bad request.");
      const char = acc?.characters?.find((c) => c.id === jr.charId);
      if (!acc || !char || !entry) { await store.delete(reqKey); return fail(410, "That character no longer exists."); }
      if (await ownerOf(id)) return fail(409, "That character slot is already taken.");
      await store.setJSON(`own/${room}/${id}`, { acct: acc.id, charId: char.id });
      entry.status = "active";
      entry.pid = id;
      await store.setJSON(acctKey(acc.id), acc);
      await store.delete(reqKey);
      // What they bring (their own equipment, from the item library): from now on it's in the DM's inventory, in their column
      const ckey = `char/${acc.id}/${char.id}`, craw = await store.get(ckey, { type: "json" });
      const jst = await store.get(`state/${room}`, { type: "json" }), cap = jst?.rules?.itemCap || "";
      const items = jst?.stage === "s0" ? [] : cleanItemList(craw?.char?.items).map((it) => (overCap(it, cap) ? { ...it, held: true } : it));   // (rarer than the campaign allows: waits for the DM; in Session 0 it all stays on their sheet until Session 1)
      if (items.length) await store.setJSON(ckey, { ...craw, char: { ...craw.char, items: [] }, rev: (craw.rev || 0) + 1 });
      return reply({ ok: true, name: char.name, player: acc.name, summary: jr.summary || "", items });
    }
    if (route === "join" && req.method === "DELETE") {
      const denied = await dmOnly();
      if (denied) return denied;
      const id = cleanId(rawId);
      const own = id && (await ownerOf(id));
      if (!own) return reply({ ok: true });
      await store.setJSON(`own/${room}/${id}`, { orphan: true });
      const acc = own.acct && (await store.get(acctKey(own.acct), { type: "json" }));
      if (acc) { acc.playing = (acc.playing || []).filter((p) => !(p.code === room && p.pid === id)); await store.setJSON(acctKey(acc.id), acc); }
      return reply({ ok: true });
    }

    if (route === "subs" && req.method === "GET") {
      const denied = await dmOnly();
      if (denied) return denied;
      const read = async (prefix, kind) => {
        const { blobs } = await store.list({ prefix });
        const items = await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })));
        return items.filter(Boolean).map((x) => ({ ...x, kind }));
      };
      const [inits, hps, moves, joins, buys] = await Promise.all([read(`sub/${room}/`, "init"), read(`pcu/${room}/`, "hp"), read(`mvreq/${room}/`, "move"), read(`joinreq/${room}/`, "join"), read(`buyreq/${room}/`, "buy")]);
      return reply([...inits, ...hps, ...moves, ...joins, ...buys]);
    }

    return fail(404, "Not found.");
  } catch (err) {
    console.error(err);
    return fail(500, "Something went wrong on the server.");
  }
};

export const config = { path: "/api/*" };
