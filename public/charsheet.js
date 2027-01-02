import { hbActive, hbState, gearNeedsOk, raceNeedsOk, classNeedsOk, REQ_KINDS } from "./homebrew.js";
import { classList, levelIn, totalLevel, setClasses, canAddClass, prereqText, whoText, hitDiceText } from "./multiclass.js";
import { classInfo } from "./levelup.js";
import { CLASS_FEATURES, classEffects, classEffectText, classResources, spend, rest, rageDamage, sneakDice, martialDie } from "./classfeatures.js";
import { FEATS, FEAT_GROUPS, featById, featApplied, featTotals, effSaves, addFeat, removeFeat, setFeatPick } from "./feats.js";
import { initiativeOf, passiveOf } from "./subeffects.js";
import { subclassEffects, subclassEffectText } from "./subeffects.js";
import { subclassFeatures } from "./subfeatures.js";
import { gearAttack, gearEffects, gearSummary, MASTERY, weaponOf, acOf } from "./gear.js";
import { itemMetaHTML, addOwnItem, removeOwnItem, ITEMS_MAX } from "./npcgear.js";
import { ridersFor, smiteDice, oneOfEach, flourishNote, GROUP_LABEL } from "./riders.js";
import { STYLE_INFO, styleSlots, styleIds } from "./styles.js";
import { rollDice } from "./actionrules.js";
import { openGearBuilder } from "./gearui.js";
import { RACES, RACE_GROUPS, ABK, ABIL_NAMES, SKILL_NAMES, raceView, effAbilities, effSkills, raceSkills, grantedSkills, asiText, applyRace, setPick, raceRest } from "./races.js";
import { CLASS_LIST, SUBCLASSES, classNamed, subclassNamed } from "./subclasses.js";
import { esc, uid } from "./common.js";
import { rand, rollExpr, describe, riggedD20 } from "./dice.js";
import { shrinkPortrait, blobToDataUrl, openCharacterDoc } from "./chardoc.js";
import { lycOf, lycSheetHTML, lycAttacks, lycSpeed, lycLimits } from "./lycan.js";
import { openCreator } from "./creator.js";

/* Character sheet (5th edition layout). Everything is saved through the same SheetStore as the
   spells and notes. Modifiers, saves, skills and spell numbers are worked out from what's typed. */

export const ABIL = [["str", "Strength"], ["dex", "Dexterity"], ["con", "Constitution"], ["int", "Intelligence"], ["wis", "Wisdom"], ["cha", "Charisma"]];
export const SKILLS = [
  ["acrobatics", "Acrobatics", "dex"], ["animal", "Animal Handling", "wis"], ["arcana", "Arcana", "int"], ["athletics", "Athletics", "str"],
  ["deception", "Deception", "cha"], ["history", "History", "int"], ["insight", "Insight", "wis"], ["intimidation", "Intimidation", "cha"],
  ["investigation", "Investigation", "int"], ["medicine", "Medicine", "wis"], ["nature", "Nature", "int"], ["perception", "Perception", "wis"],
  ["performance", "Performance", "cha"], ["persuasion", "Persuasion", "cha"], ["religion", "Religion", "int"], ["sleight", "Sleight of Hand", "dex"],
  ["stealth", "Stealth", "dex"], ["survival", "Survival", "wis"],
];
const PROF_LABEL = ["not proficient", "proficient", "expertise"];
const PROF_MARK = ["○", "●", "◉"];

export const blankChar = () => ({
  info: { class: "", subclass: "", race: "", background: "", alignment: "", player: "", xp: "", level: 1, portrait: "" },
  look: { age: "", height: "", weight: "", eyes: "", hair: "", skin: "" },
  race: { id: "", picks: {}, custom: {} },
  gear: [],
  items: [],   // the character's own equipment, before a campaign (in a campaign, the DM's inventory holds it)
  feats: [],
  cls: { used: {}, raging: false },
  abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  saves: { str: false, dex: false, con: false, int: false, wis: false, cha: false },
  skills: {},
  combat: { ac: 10, acMode: "", speed: "30 ft", initMisc: 0, hitDice: "", deathS: 0, deathF: 0, inspiration: false, tempHp: 0, hp: null, maxHp: null },
  cast: "",
  attacks: [],
  text: { features: "", profs: "", traits: "", ideals: "", bonds: "", flaws: "", backstory: "", appearance: "", quote: "", allies: "" },
  coins: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
});

/* Make sure a sheet has every field (older sheets saved before this existed won't). */
export function charOf(d) {
  const b = blankChar();
  const c = d.char && typeof d.char === "object" ? d.char : (d.char = {});
  // Fill in anything missing, but never replace an object that already exists: callers hold references to them.
  for (const k of Object.keys(b)) {
    if (Array.isArray(b[k])) { if (!Array.isArray(c[k])) c[k] = []; }
    else if (typeof b[k] === "object") {
      if (!c[k] || typeof c[k] !== "object") c[k] = {};
      for (const kk of Object.keys(b[k])) if (c[k][kk] === undefined) c[k][kk] = b[k][kk];
    } else if (c[k] === undefined) c[k] = b[k];
  }
  return c;
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/* Maximum hit points from the character's classes: the first class's hit die in full at level 1, then each level's die (its
   average rounded up, or rolled), each level plus Constitution and any race, subclass or feat bonus a level (never below 1 a
   level). Null when a class isn't one the app knows. roll(rng) rolls the dice after level 1. */
export function hpPlan(c) {
  const list = classList(c);
  if (!list.length) return null;
  const infos = list.map((e) => ({ e, info: classInfo(e.cls, e.sub) }));
  if (infos.some((x) => !x.info)) return null;
  const ab = effAbilities(c), con = Math.floor(((Number(ab.con) || 10) - 10) / 2);
  const extra = (raceView(c)?.hp || 0) + (subclassEffects(c).hpPerLevel || 0) + (featTotals(c).hpPerLevel || 0);
  const levels = [], of = [];   // the hit die of every level, the first one first (and its class)
  infos.forEach((x, i) => { for (let k = 0; k < x.e.level; k++) { levels.push(x.info.die); of.push(x.info); } });
  if (!levels.length) return null;
  const per = (v) => Math.max(1, v + con + extra);
  const first = of[0].first || levels[0];   // (a polar werebear starts on 8)
  const flat = list.some((e) => e.cls === "Polar Werebear" && e.level >= 5) ? 2 : 0;   // (Steel Hide)
  const avg = flat + levels.reduce((s, d, i) => s + per(i === 0 ? first : of[i].avg || Math.floor(d / 2) + 1), 0);
  return {
    levels, con, extra, avg,
    roll(rng) {
      const rolls = levels.slice(1).map((d) => rng(d));
      const total = flat + per(first) + rolls.reduce((s, v) => s + per(v), 0);
      const dice = [`${first} (level 1)`, ...rolls.map((v, i) => `d${levels[i + 1]}:${v}`)];
      return { total, detail: `${dice.join(", ")}; ${con >= 0 ? "+" : "−"}${Math.abs(con)} Con${extra ? ` and +${extra}` : ""} a level${flat ? "; +2 Steel Hide" : ""}` };
    },
  };
}
export const mod = (score) => Math.floor(((Number(score) || 10) - 10) / 2);
export const profBonus = (level) => 2 + Math.floor((clamp(Number(level) || 1, 1, 20) - 1) / 4);
const sg = (n) => (n >= 0 ? "+" : "−") + Math.abs(n);

/* The number behind each modifier shown on the sheet (null when it doesn't apply, e.g. no spellcasting ability chosen). */
function calcNum(key, c) {
  const P = profBonus(c.info.level);
  const [type, k] = key.split(":");
  const ab = effAbilities(c), sk = effSkills(c);   // the base scores plus the race
  const fx = gearEffects(c);                         // an equipped magic focus
  const sx = subclassEffects(c);                     // subclass features that change numbers
  const cx = classEffects(c);                        // class features that change numbers
  switch (type) {
    case "prof": return P;
    case "mod": return mod(ab[k]);
    case "save": return mod(ab[k]) + (effSaves(c)[k] ? P : 0) + (cx.auraProt ? Math.max(1, mod(ab.cha)) : 0) + (cx.darkAug && ["str", "dex", "con"].includes(k) ? Math.max(1, mod(ab.int)) : 0);   // (Dark Augmentation)
    case "skill": {
      const s = SKILLS.find((x) => x[0] === k);
      return mod(ab[s[2]]) + P * (sk[k] || 0) + (!(sk[k] || 0) ? (sx.halfProf && ["str", "dex", "con"].includes(s[2]) ? Math.ceil(P / 2) : cx.jack ? Math.floor(P / 2) : 0) : 0);   // (Remarkable Athlete, Jack of All Trades)
    }
    case "init": return initiativeOf(c);
    case "passive": return passiveOf(c);
    case "dc": return c.cast ? 8 + P + mod(ab[c.cast]) + fx.spellDc : null;
    case "atk": return c.cast ? P + mod(ab[c.cast]) + fx.spellAtk : null;
    default: return null;
  }
}
function calc(key, c) {
  const n = calcNum(key, c);
  if (n == null) return "—";
  const type = key.split(":")[0];
  return type === "passive" || type === "dc" ? String(n) : sg(n);
}

/* One d20, or two for advantage / disadvantage, plus a modifier. */
function d20(modifier, how) {
  const r = riggedD20(modifier, how);   // (the DM's quiet dice, when they've set them)
  const a = r ? r.a : rand(20), b = r ? r.b : rand(20);
  const pick = how === "adv" ? Math.max(a, b) : how === "dis" ? Math.min(a, b) : a;
  const m = modifier ? (modifier > 0 ? ` + ${modifier}` : ` − ${Math.abs(modifier)}`) : "";
  const dice = how === "normal" ? `d20 [${a}]` : `d20 [${a}, ${b}] take ${how === "adv" ? "higher" : "lower"}`;
  return { total: pick + modifier, nat: pick, detail: dice + m };
}

function setPath(d, path, val) {
  const parts = path.split(".");
  let o = charOf(d);
  for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]];
  o[parts[parts.length - 1]] = val;
}

const TYPING = "input[type=text],input[type=number],textarea,select";
const typingIn = (root) => { const a = root.ownerDocument.activeElement; return root.contains(a) && a.matches(TYPING); };   // (the sheet may be in a window of its own)
const STATUS = { saved: "Saved", saving: "Saving…", error: "Offline, retrying…", auth: "Log in again" };

/* hp: optional { get() -> {hp, maxHp, pending}, set(hp, maxHp) -> Promise<string> }. Players use it to
   send HP changes to the DM. The DM edits HP from the initiative list, so passes nothing. */
/* equipment (the character's own page only): { status() -> { campaign: name it's playing in, pending: name it asked to join },
   openLibrary() } — the Equipment section, with the item library while the character isn't in a campaign (or its campaign is in
   Session 0: status() also says { s0: true }).
   stage(): the character's campaign: "s0" (Session 0: requests to the DM, re-rolling ability scores), "live", or "" (not in one).
   pickItem(onPick): opens the item library to attach an item to a Session 0 request. */
/* portrait (optional): { load() -> Blob or null, save(blob), remove() }: where the character's picture is kept (the account's
   own page, or the table). name(): the character's name, for the character document. */
/* curse (the DM's copy only): { add(), edit(), lift(), setForm(id) } — lycanthropy is the DM's to give, change and lift, and only
   the DM changes the character's form. Players see the curse, and use its natural attacks, from their sheet. */
export function mountChar(root, store, { hp = null, onRoll = null, onUse = null, rules = null, equipment = null, stage = null, pickItem = null, portrait = null, name = null, curse = null } = {}) {
  const stageNow = () => (typeof stage === "function" ? stage() : stage) || "";
  const rulesNow = () => (typeof rules === "function" ? rules() : rules) || null;   // the campaign's rules (multiclassing...), if this is in a campaign
  /* Where a piece of homebrew stands with the DM (nothing is shown when approvals are off and it was never sent). */
  const hbLine = (x, needs = true) => {
    if (!needs) return "";
    const on = !!rulesNow()?.homebrew;
    if (!x?.hb && !on) return "";
    const st = x?.hb ? hbState(x) : "pending", note = x?.hb?.note ? esc(x.hb.note) : "";
    if (st === "approved") return `<p class="hbst ok">Approved by your DM${note ? `: ${note}` : "."}</p>`;
    if (st === "vetoed") return `<p class="hbst no">Your DM said no${note ? `: ${note}` : "."} Change it and it goes back to them.</p>`;
    if (st === "changes") return `<p class="hbst chg">Your DM suggests changes${note ? `: ${note}` : "."} Change it and it goes back to them.</p>`;
    return '<p class="hbst wait">Homebrew: waiting for your DM to approve it. Until then it does nothing.</p>';
  };
  const open = new Set(["s0", "basics", "combat", "abilities", "lyc"]);
  const openItems = new Set();   // equipment whose description is showing
  let hpMsg = "", eqMsg = "", s0Msg = "";
  let s0Draft = { kind: "item", text: "", item: null };   // a Session 0 request being written
  let lastRoll = null, how = "normal", lastAtk = null;   // the roll bar: last result, advantage setting, last attack roll

  /* Class and subclass: choose from the lists, or "Other" and type your own. Whatever was already typed in the Class box is kept:
     a class that isn't in the list shows as "Other" with its text. */
  const classFields = (i) => {
    const cur = String(i.class || "").trim(), sub = String(i.subclass || "").trim();
    const known = classNamed(cur), knownSub = known ? subclassNamed(known, sub) : "";
    const otherClass = !!cur && !known, otherSub = !!sub && !knownSub;
    return `<label class="cf"><span>Class</span><select data-cls aria-label="Class">
        <option value="" ${cur ? "" : "selected"}>Choose…</option>${CLASS_LIST.map((c) => `<option value="${c}" ${c === known ? "selected" : ""}>${c}</option>`).join("")}
        <option value="__other" ${otherClass ? "selected" : ""}>Other (type your own)</option></select>
        <input type="text" data-p="info.class" value="${esc(cur)}" maxlength="40" placeholder="Your class" aria-label="Your class" ${otherClass ? "" : "hidden"}></label>
      ${subclassLabel(i)}`;
  };
  const subclassLabel = (i) => {
    const cur = String(i.class || "").trim(), sub = String(i.subclass || "").trim();
    const known = classNamed(cur), knownSub = known ? subclassNamed(known, sub) : "", otherSub = !!sub && !knownSub;
    return `<label class="cf"><span>Subclass</span>${known
        ? `<select data-sub aria-label="Subclass"><option value="">None yet</option>${SUBCLASSES[known].map(([n, src]) => `<option value="${esc(n)}" ${n === knownSub ? "selected" : ""}>${esc(n)}${src ? ` (${esc(src)})` : ""}</option>`).join("")}
          <option value="__other" ${otherSub ? "selected" : ""}>Other (type your own)</option></select>
          <input type="text" data-p="info.subclass" value="${esc(sub)}" maxlength="60" placeholder="Your subclass" aria-label="Your subclass" ${otherSub ? "" : "hidden"}>`
        : `<input type="text" data-p="info.subclass" value="${esc(sub)}" maxlength="60" placeholder="Subclass (optional)" aria-label="Subclass">`}</label>`;
  };
  /* Race: choose from the lists (2024 species, 2014 races and later books), or Other for one of your own. What was typed in the old
     Race box is kept (shown as "Typed in") and gets no bonuses until a race is chosen, so nobody's numbers change by surprise. */
  const raceField = (c) => {
    const id = c.race?.id || "", typed = String(c.info.race || "").trim(), rv2 = raceView(c);
    const opt = (r) => `<option value="${r.id}" ${r.id === id ? "selected" : ""}>${esc(r.name)}${r.group !== "2024" ? ` (${esc(r.src)})` : ""}</option>`;
    const choose = `<option value="" ${id ? "" : "selected"}>${typed && !id ? `Typed in: ${esc(typed)}` : "Choose…"}</option>`;
    const groups = RACE_GROUPS.map((g) => `<optgroup label="${g.label}">${RACES.filter((r) => r.group === g.id).map(opt).join("")}</optgroup>`).join("");
    const choices = rv2 && rv2.e ? raceChoices(c, rv2) : "";
    const custom = id === "custom"
      ? `<div class="rcustom"><small>Bonuses from your race:</small>${ABIL.map(([k]) => `<label class="cf mini"><span>${k.toUpperCase()}</span><input type="number" inputmode="numeric" data-p="race.custom.${k}" data-t="num" data-min="-10" data-max="10" value="${Number(c.race.custom?.[k]) || 0}"></label>`).join("")}</div>` : "";
    return `<label class="cf racefield"><span>Race</span><select data-race aria-label="Race">${choose}${groups}<option value="custom" ${id === "custom" ? "selected" : ""}>Other (type your own)</option></select>
        ${id === "custom" ? `<input type="text" data-p="info.race" value="${esc(c.info.race)}" maxlength="40" placeholder="Your race" aria-label="Your race">` : ""}</label>
      ${choices}${custom}${id === "custom" ? hbLine(c.race, raceNeedsOk(c.race)) : ""}`;
  };
  const raceChoices = (c, v) => {
    const picks = c.race.picks || {};
    return v.e.choices.map((ch) => {
      if (ch.kind === "opt") {
        const cur = picks[ch.key] || "";
        return `<label class="cf"><span>${esc(ch.label)}</span><select data-rc="${ch.key}:0"><option value="">${esc(ch.none || "Choose…")}</option>${ch.options.map((o) => `<option value="${o.id}" ${o.id === cur ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label>`;
      }
      const cur = [].concat(picks[ch.key] || []);
      if (ch.kind === "flex") {   // the newer books: +2 and +1, or +1, +1 and +1 (nothing with the 2024 rules)
        const mode = cur[0] || "", n = mode === "21" ? 2 : mode === "111" ? 3 : 0;
        const ab = (i) => `<select data-rc="${ch.key}:${i}" aria-label="${mode === "21" ? (i === 1 ? "+2 to" : "+1 to") : "+1 to"}"><option value="">Choose…</option>${ABK.map((k) => `<option value="${k}" ${cur[i] === k ? "selected" : ""}>${ABIL_NAMES[k]}</option>`).join("")}</select>`;
        return `<label class="cf"><span>${esc(ch.label)}</span><select data-rc="${ch.key}:0"><option value="" ${mode ? "" : "selected"}>None (2024 rules: from your background)</option><option value="21" ${mode === "21" ? "selected" : ""}>+2 and +1</option><option value="111" ${mode === "111" ? "selected" : ""}>+1, +1 and +1</option></select></label>
          ${n ? `<div class="cf flexpicks">${Array.from({ length: n }, (_, j) => `<label class="cf mini"><span>${mode === "21" ? (j === 0 ? "+2 to" : "+1 to") : "+1 to"}</span>${ab(j + 1)}</label>`).join("")}</div>` : ""}
          ${v.e.book ? `<small class="hint">The original book gave ${esc(v.e.book)}.</small>` : v.e.sug ? `<small class="hint">Suggested for this breed: ${esc(v.e.sug)}.</small>` : ""}`;
      }
      const list = ch.kind === "abil" ? ABK.filter((k) => !ch.not.includes(k)).map((k) => [k, ABIL_NAMES[k]]) : (ch.from || Object.keys(SKILL_NAMES)).map((k) => [k, SKILL_NAMES[k]]);
      return Array.from({ length: ch.count }, (_, i) => `<label class="cf"><span>${esc(ch.label)}${ch.count > 1 ? ` (${i + 1})` : ""}</span><select data-rc="${ch.key}:${i}"><option value="">Choose…</option>${list.map(([k, n]) => `<option value="${k}" ${cur[i] === k ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`).join("");
    }).join("");
  };
  /* Class features: what the class gives level by level, what it has left to spend, Rage, and rolls for the class's own dice. */
  const classBox = (c) => {
    const list = classList(c).filter((e) => CLASS_FEATURES[e.cls]);
    if (!list.length) return "";
    const cx = classEffects(c), ab = effAbilities(c), res = classResources(c, ab), applied = classEffectText(cx, ab);
    const lvOf = (n) => levelIn(c, n);
    const resRows = res.map((r) => (r.pool
      ? `<div class="resrow" data-res="${r.key}"><b>${esc(r.label)}</b> <span><b>${r.max - r.used}</b> of ${r.max} left</span>
          <input type="number" inputmode="numeric" min="1" max="${r.max}" value="${r.key === "hands" ? 5 : 1}" data-resamt aria-label="How many">
          <button type="button" class="btn small" data-act="rspend">Spend</button><button type="button" class="btn small ghost" data-act="rback">Give back</button>
          ${r.key === "hands" && hp ? '<button type="button" class="btn small" data-act="rheal" title="Spend that many to heal yourself">Heal yourself</button>' : ""}<small>back on a ${r.per} rest</small></div>`
      : `<div class="resrow" data-res="${r.key}"><b>${esc(r.label)}</b> <span>${r.unlimited ? "unlimited" : `<b>${r.max - r.used}</b> of ${r.max} left`}</span>
          <button type="button" class="btn small" data-act="ruse" ${!r.unlimited && r.used >= r.max ? "disabled" : ""}>Use one</button><button type="button" class="btn small ghost" data-act="rback" ${r.used ? "" : "disabled"}>Undo</button><small>back on a ${r.per} rest</small></div>`)).join("");
    const acts = [];
    if (lvOf("Barbarian")) acts.push(`<button type="button" class="btn ${cx.raging ? "primary" : ""}" data-act="rage" aria-pressed="${cx.raging}">${cx.raging ? "End rage" : "Rage!"}</button>`);
    if (lvOf("Fighter")) acts.push(`<button type="button" class="btn" data-act="wind">Second Wind: roll 1d10 + ${lvOf("Fighter")} and heal</button>`);
    if (lvOf("Rogue")) acts.push(`<button type="button" class="btn" data-act="sneak">Roll Sneak Attack (${sneakDice(lvOf("Rogue"))})</button>`);
    if (lvOf("Paladin") >= 2) acts.push(`<label class="cf smitelv"><span>Slot level</span><select data-smitelv>${[1, 2, 3, 4, 5].map((n) => `<option value="${n}">${n}</option>`).join("")}</select></label><button type="button" class="btn" data-act="smite">Roll Divine Smite</button>`);
    if (lvOf("Monk")) acts.push(`<span class="hint">Martial arts die: ${martialDie(lvOf("Monk"))}</span>`);
    const hpb = 2 + Math.floor((Math.max(1, totalLevel(c)) - 1) / 4), hm = (k) => Math.floor(((Number(ab[k]) || 10) - 10) / 2), hsg = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);
    const bh = lvOf("Blood Hunter"), fw = lvOf("Force Wielder"), ls = lvOf("Lingering Soul");
    if (bh) acts.push(`<span class="hint">Hemocraft die: ${bh >= 17 ? "d10" : bh >= 11 ? "d8" : bh >= 5 ? "d6" : "d4"} · hemocraft save DC ${8 + hpb + hm("int")}</span>`);
    if (fw) acts.push(`<span class="hint">Force die: ${fw >= 17 ? "d10" : fw >= 11 ? "d8" : fw >= 5 ? "d6" : "d4"} · force save DC ${8 + hpb + hm("wis")}</span>`);
    if (ls) {   // the Aspect: the best of the calling's abilities (the player chose one; the best is the likely one)
      const e = classList(c).find((x) => x.cls === "Lingering Soul"), sub = String(e?.sub || "");
      const opts = /poltergeist/i.test(sub) ? ["str", "dex", "int"] : /wraith/i.test(sub) ? ["dex", "int", "cha"] : /guardian/i.test(sub) ? ["wis", "cha"] : [];
      if (opts.length) { const k = opts.reduce((a, b) => (hm(b) > hm(a) ? b : a)); acts.push(`<span class="hint">Aspect: ${ABIL_NAMES[k]} (best of ${opts.map((x) => ABIL_NAMES[x]).join(", ")}) · save DC ${8 + hpb + hm(k)} · Aspect attack ${hsg(hpb + hm(k))}</span>`); }
      else acts.push('<span class="hint">Choose a Phantom Calling (subclass) to set your Aspect.</span>');
    }
    const lists = list.map((e) => `${list.length > 1 ? `<h4 class="gh">${esc(e.cls)} ${e.level}</h4>` : ""}<dl class="rtraits sfeat">${CLASS_FEATURES[e.cls].map(([l, n, t, auto]) => `<dt class="${l > e.level ? "later" : ""}">Level ${l} · ${esc(n)}${auto ? ' <small class="auto">applied automatically</small>' : ""}${l > e.level ? " <small>(not yet)</small>" : ""}</dt><dd class="${l > e.level ? "later" : ""}">${esc(t)}</dd>`).join("")}</dl>`).join("");
    // Fighting styles: a choice for each Fighting Style feature (Fighter, Champion, Paladin, Ranger, College of Swords)
    const slots = styleSlots(c), have = styleIds(c);
    const styleRows = slots.map((sl) => {
      const cur = c.styles?.[sl.key] || "", info = STYLE_INFO[cur];
      return `<div class="stylerow"><label class="cf"><span>Fighting style <small>(${esc(sl.label)})</small></span><select data-style="${sl.key}"><option value="">Choose a style…</option>
        ${sl.options.map((o) => `<option value="${o.id}" ${o.id === cur ? "selected" : ""}>${esc(o.name)}${o.note ? ` (${esc(o.note)})` : ""}</option>`).join("")}</select></label>
        ${info ? `<p class="hint">${esc(info.text)}${info.auto ? ` <b>Applied for you:</b> ${esc(info.auto)}.` : ""}</p>` : ""}</div>`;
    }).join("");
    const featStyles = [...have].filter((id) => !slots.some((sl) => c.styles?.[sl.key] === id));
    const styleBox = slots.length || featStyles.length ? `<div class="styles">${styleRows}${featStyles.length ? `<p class="hint">From your feats: ${featStyles.map((id) => `<b>${esc(STYLE_INFO[id].name)}</b> (${esc(STYLE_INFO[id].text)})`).join("; ")}</p>` : ""}
      ${slots.some((sl) => sl.key !== "Swords") ? '<p class="hint">With the 2024 rules a class\'s fighting style is a Fighting Style feat: choose it here, and there\'s no need to add it on the Feats list as well.</p>' : ""}</div>` : "";
    return section("clsfeat", list.length > 1 ? "Class features" : `${esc(list[0].cls)} features`, `${applied.length ? `<p class="rline"><b>Applied for you:</b> ${esc(applied.join("; "))}.</p>` : ""}
      ${styleBox}
      ${acts.length ? `<div class="clsacts">${acts.join("")}</div>` : ""}
      ${res.length ? `<div class="reslist">${resRows}</div><div class="atkbtns"><button type="button" class="btn small" data-act="srest">Short rest</button><button type="button" class="btn small" data-act="lrest" title="Everything comes back, and a rage ends">Long rest</button></div>` : ""}
      ${lists}<p class="hint">Short summaries, not the book's wording. Each class's features follow its own level.</p>`);
  };
  /* Feats: add them from the list; their choices appear under each one, and what they change is worked out from them. */
  const featsBox = (c) => {
    const list = c.feats || [], level = Math.max(1, Math.min(20, Number(c.info.level) || 1));
    const rows = list.map((inst) => {
      if (inst.fid === "custom") {   // a homebrew feat: the player writes it; its +1 counts once the DM approves (if they must)
        const k = [].concat(inst.picks?.asi || [])[0] || "", applied = featApplied(c, inst);
        return `<div class="featrow" data-fi="${inst.id}"><div class="gname"><b>${esc(inst.name || "Homebrew feat")}</b><small>homebrew</small></div>
          <div class="cgrid"><label class="cf"><span>Name</span><input type="text" data-fcustom="name" value="${esc(inst.name || "")}" maxlength="60"></label>
          <label class="cf"><span>+1 to an ability (optional)</span><select data-fc="${inst.id}:asi:0"><option value="">None</option>${ABK.map((a) => `<option value="${a}" ${k === a ? "selected" : ""}>${ABIL_NAMES[a]}</option>`).join("")}</select></label></div>
          <label class="cf"><span>What it does</span><textarea data-fcustom="text" rows="2" maxlength="400">${esc(inst.text || "")}</textarea></label>
          ${hbLine(inst, true)}${applied.length ? `<p class="rline"><b>Applied:</b> ${esc(applied.join("; "))}</p>` : ""}
          <div class="atkbtns"><button class="btn small ghost" type="button" data-act="fdel">Remove</button></div></div>`;
      }
      const f = featById(inst.fid);
      if (!f) return "";
      const picks = inst.picks || {}, applied = featApplied(c, inst);
      const choices = f.choices.map((ch) => {
        if (ch.kind === "opt") return `<label class="cf"><span>${esc(ch.label)}</span><select data-fc="${inst.id}:${ch.key}:0"><option value="">Choose…</option>${ch.options.map((o) => `<option value="${o.id}" ${picks[ch.key] === o.id ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label>`;
        const cur = [].concat(picks[ch.key] || []);
        const opts = ch.kind === "abil" ? ch.from.map((k) => [k, ABIL_NAMES[k]]) : (ch.from || Object.keys(SKILL_NAMES)).map((k) => [k, SKILL_NAMES[k]]);
        return Array.from({ length: ch.count }, (_, i) => `<label class="cf"><span>${esc(ch.label)}${ch.count > 1 ? ` (${i + 1})` : ""}</span><select data-fc="${inst.id}:${ch.key}:${i}"><option value="">Choose…</option>${opts.map(([k, n]) => `<option value="${k}" ${cur[i] === k ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`).join("");
      }).join("");
      const hpAdd = f.hpfix || f.hp * level;
      return `<div class="featrow" data-fi="${inst.id}"><div class="gname"><b>${esc(f.name)}</b><small>${esc(f.groupLabel)}</small></div><p class="hint">${esc(f.text)}</p>
        ${choices ? `<div class="cgrid">${choices}</div>` : ""}${applied.length ? `<p class="rline"><b>Applied:</b> ${esc(applied.join("; "))}</p>` : ""}
        <div class="atkbtns">${hpAdd ? `<button class="btn small" type="button" data-act="fhp" data-n="${hpAdd}" title="Do this once, when you take the feat">Add +${hpAdd} to maximum hit points</button>` : ""}<button class="btn small ghost" type="button" data-act="fdel">Remove</button></div></div>`;
    }).join("");
    const opts = FEAT_GROUPS.map((g) => `<optgroup label="${esc(g.label)}">${FEATS.filter((f) => f.group === g.id).map((f) => `<option value="${f.id}" ${!f.repeat && list.some((i) => i.fid === f.id) ? "disabled" : ""}>${esc(f.name)}</option>`).join("")}</optgroup>`).join("");
    return section("feats", `Feats${list.length ? ` (${list.length})` : ""}`, `<div class="featlist">${rows || '<p class="hint">No feats yet.</p>'}</div>
      <label class="cf featadd"><span>Add a feat</span><select data-featadd><option value="">Choose a feat…</option><option value="custom">Homebrew feat (your own)…</option>${opts}</select></label>
      <p class="hint">Short summaries, not the book's wording. What a feat changes in numbers is applied for you; the rest is yours to use.</p>`);
  };
  /* What the subclass gives, level by level: features not reached yet are shown dimmed, and the ones that change numbers are applied. */
  const subBox = (c) => {
    const sx = subclassEffects(c), subs = classList(c).filter((e) => e.sub);
    if (!subs.length) return "";
    const applied = subclassEffectText(sx);
    const body = subs.map((e) => {
      const list = e.known ? subclassFeatures(e.cls, subclassNamed(e.cls, e.sub)) : null;
      const head = subs.length > 1 ? `<h4 class="gh">${esc(e.sub)} (${esc(e.cls)} ${e.level})</h4>` : "";
      if (!list) return `${head}<p class="hint">The features of ${esc(e.sub)} aren't listed here (it's from Unearthed Arcana or another publisher, or your own). Add them under Features.</p>`;
      return `${head}<dl class="rtraits sfeat">${list.map(([lv, name, text, auto]) => `<dt class="${lv > e.level ? "later" : ""}">Level ${lv} · ${esc(name)}${auto ? ' <small class="auto">applied automatically</small>' : ""}${lv > e.level ? ' <small>(not yet)</small>' : ""}</dt><dd class="${lv > e.level ? "later" : ""}">${esc(text)}</dd>`).join("")}</dl>`;
    }).join("");
    return section("subfeat", subs.length > 1 ? "Subclass features" : `${esc(subs[0].sub)} features`, `${applied.length ? `<p class="rline"><b>Applied for you:</b> ${esc(applied.join("; "))}.</p>` : ""}${body}<p class="hint">Short summaries, not the book's wording.</p>`);
  };
  /* What the race gives: worked out from the race itself, so it is always right and can't go stale. */
  const raceBox = (c, v) => {
    if (v.custom) return `<p class="hint">A race of your own: its bonuses are the numbers you entered under Basics. Put its traits under Features.</p>`;
    const facts = [`Size ${v.size}`, `Speed ${v.speedText}`, v.dv ? `Darkvision ${v.dv} ft` : "", v.langs ? `Languages: ${v.langs}` : ""].filter(Boolean).join(" · ");
    const grants = [asiText(v.asi) ? `Ability bonuses: ${asiText(v.asi)}` : "", Object.keys(v.skills).length ? `Skills: ${Object.keys(v.skills).map((k) => SKILL_NAMES[k]).join(", ")}` : "",
      v.res.length ? `Resistances: ${v.res.join(", ")}` : "", v.hp ? `+${v.hp} hit point per level` : ""].filter(Boolean).join(" · ");
    return `<p class="rline"><b>${esc(v.name)}</b> <small>${esc(v.src)}</small></p><p class="rline">${esc(facts)}</p>${grants ? `<p class="rline">${esc(grants)}</p>` : ""}
      ${v.note ? `<p class="hint">${esc(v.note)}</p>` : ""}<dl class="rtraits">${v.traits.map(([n, t]) => `<dt>${esc(n)}</dt><dd>${esc(t)}</dd>`).join("")}</dl>`;
  };
  const text = (label, path, val, extra = "") =>
    `<label class="cf"><span>${label}</span><input type="text" data-p="${path}" value="${esc(val)}" ${extra}></label>`;
  const number = (label, path, val, min, max) =>
    `<label class="cf"><span>${label}</span><input type="number" inputmode="numeric" data-p="${path}" data-t="num" data-min="${min}" data-max="${max}" value="${val}"></label>`;
  const area = (label, path, val, rows, max) =>
    `<label class="cf wide"><span>${label}</span><textarea data-p="${path}" rows="${rows}" maxlength="${max}">${esc(val)}</textarea></label>`;
  const calcSpan = (k) => `<b data-calc="${k}"></b>`;
  /* A modifier you can tap to roll it. Its text is filled in (and kept current) by updateDerived. */
  const rollBtn = (k, label) => `<button type="button" class="rollbtn" data-roll="${k}" data-label="${esc(label)}" data-calc="${k}"></button>`;
  const section = (id, title, body) =>
    `<details class="csec" data-sec="${id}" ${open.has(id) ? "open" : ""}><summary>${title}</summary><div class="cbody">${body}</div></details>`;
  const pips = (key, n) => [0, 1, 2].map((i) =>
    `<button type="button" class="pip ${n > i ? "" : "used"}" data-act="ds" data-k="${key}" data-i="${i}"
      aria-label="${key === "deathS" ? "Death save success" : "Death save failure"} ${i + 1}, ${n > i ? "marked" : "empty"}" aria-pressed="${n > i}"></button>`).join("");

  /* Rolling ability scores (4d6, drop the lowest) or the standard array, then choosing which score goes where. */
  let abGen = null;   // { how, vals: [{ v, detail }], assign: ["str", ...] }
  const abilityGen = () => {
    if (!abGen && stageNow() === "live") return "";   // (once the campaign is past Session 0, scores change by leveling up)
    if (!abGen) return `<div class="abtools"><button type="button" class="btn small" data-act="abroll">Roll ability scores (4d6, drop the lowest)</button>
      <button type="button" class="btn small ghost" data-act="abarray">Standard array (15, 14, 13, 12, 10, 8)</button></div>`;
    return `<div class="abgen"><p class="hint">${abGen.how === "roll" ? "Rolled (your DM sees the roll)" : "The standard array"}. Choose where each one goes; these are your base scores, and your race's bonuses are added on top.</p>
      <div class="abgenrow">${abGen.vals.map((x, i) => `<label class="cf"><span><b>${x.v}</b>${x.detail ? ` <small>${esc(x.detail)}</small>` : ""}</span>
        <select data-abas="${i}" aria-label="Where ${x.v} goes">${ABIL.map(([k, n]) => `<option value="${k}" ${abGen.assign[i] === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>`).join("")}</div>
      <div class="atkbtns"><button type="button" class="btn small primary" data-act="abuse">Use these scores</button><button type="button" class="btn small ghost" data-act="abcancel">Cancel</button></div></div>`;
  };

  const hpHTML = () => {
    if (!hp) return "";
    const h = hp.get();
    return `<div class="hpbox" data-hp>
      <div class="hpnum"><b>${h.hp ?? "?"}</b><span>/ ${h.maxHp ?? "?"} HP</span>${h.pending ? "<small>sending to your DM…</small>" : ""}</div>
      <div class="row">
        <input type="number" inputmode="numeric" min="0" data-f="hpamt" placeholder="Amount" aria-label="HP amount">
        <button class="btn danger" type="button" data-act="dmg">Damage</button>
        <button class="btn" type="button" data-act="heal">Heal</button>
      </div>
      <details class="hpset"><summary>Set HP directly</summary>
        <div class="row"><input type="number" inputmode="numeric" data-f="hpset" placeholder="Current" aria-label="Current HP" value="${h.hp ?? ""}">
        <input type="number" inputmode="numeric" data-f="hpmax" placeholder="Max" aria-label="Maximum HP" value="${h.maxHp ?? ""}">
        <button class="btn" type="button" data-act="sethp">Set</button></div>
      </details>
      ${(() => {
        const plan = hpPlan(charOf(store.view));
        if (!plan) return "";
        return `<div class="hpcalc"><span>From your class${plan.levels.length > 1 ? "es" : ""} and Constitution: <b>${plan.avg}</b> on average</span>
          ${h.maxHp !== plan.avg ? `<button class="btn small" type="button" data-act="hpavg" title="Set your maximum hit points to the average">Use ${plan.avg}</button>` : ""}
          ${plan.levels.length > 1 ? '<button class="btn small" type="button" data-act="hproll" title="Roll a hit die for every level after the first (your DM sees the roll)">Roll the dice</button>' : ""}</div>`;
      })()}
      <p class="msg" role="status">${esc(hpMsg)}</p>
    </div>`;
  };

  function render(force) {
    if (!force && typingIn(root)) return;
    const c = charOf(store.view);
    const i = c.info, cb = c.combat;

    const rv = raceView(c);
    const basics = `<div class="cgrid">
      ${classesField(c)}
      ${raceField(c)}
      ${text("Background", "info.background", i.background, 'maxlength="40"')}
      ${text("Alignment", "info.alignment", i.alignment, 'maxlength="40"')}
      ${text("Experience", "info.xp", i.xp, 'maxlength="20"')}
      ${text("Player name", "info.player", i.player, 'maxlength="40"')}
    </div>`;

    const combat = `${hpHTML()}
      <div class="cgrid">
        ${(() => {
          const acr = acOf(c);
          if (acr.auto) return `<div class="cf acauto"><span>Armor class</span><div class="acrow"><b class="acnum" data-acnum>${acr.ac}</b>
            <button type="button" class="btn small ghost" data-act="acmode" data-m="typed" title="Type your armor class yourself instead">Type it</button></div>
            <small class="acb" data-acparts>${esc(acr.parts.join(" "))}${acr.notes.length ? `<br>${esc(acr.notes.join(" "))}` : ""}</small></div>`;
          return `<div class="acwrap">${number("Armor class", "combat.ac", cb.ac, 0, 40).replace("</label>", '<small class="acb" data-acb></small></label>')}
            <button type="button" class="btn small ghost acwork" data-act="acmode" data-m="auto" title="${esc(acr.parts.join(" "))}">Work it out: <b data-acwork>${acr.computed}</b></button></div>`;
        })()}
        ${text("Speed", "combat.speed", cb.speed, 'maxlength="30"').replace("</label>", '<small class="acb" data-spb></small></label>')}
        ${number("Initiative bonus", "combat.initMisc", cb.initMisc, -10, 20)}
        ${number("Temp HP", "combat.tempHp", cb.tempHp, 0, 999)}
        ${(() => {
          const hd = hitDiceText(classList(c));
          return text("Hit dice", "combat.hitDice", cb.hitDice, `maxlength="30" placeholder="${esc(hd || "e.g. 3d8")}"`).replace("</label>", hd && hd !== String(cb.hitDice || "").trim() ? `<small class="acb">From your class: ${esc(hd)} <button type="button" class="btn small ghost" data-act="hdfill">Use</button></small></label>` : "</label>");
        })()}
      </div>
      <div class="cstats">
        <div><span>Initiative</span>${rollBtn("init", "Initiative")}</div>
        <div><span>Proficiency</span>${calcSpan("prof")}</div>
        <div><span>Passive Perception</span>${calcSpan("passive")}</div>
      </div>
      <label class="check"><input type="checkbox" data-p="combat.inspiration" data-t="bool" ${cb.inspiration ? "checked" : ""}> Inspiration</label>
      <div class="deaths"><span>Death saves</span>
        <span class="dpips"><small>Successes</small>${pips("deathS", cb.deathS)}</span>
        <span class="dpips"><small>Failures</small>${pips("deathF", cb.deathF)}</span>
        <button class="btn small" type="button" data-act="deathroll">Roll a death save</button>
      </div>`;

    const abilities = `${abilityGen()}<div class="abils">${ABIL.map(([k, name]) => `
      <div class="abil">
        <label class="cf"><span>${name}</span>
          <input type="number" inputmode="numeric" data-p="abilities.${k}" data-t="num" data-min="1" data-max="30" value="${c.abilities[k]}"></label>
        ${rv || (c.feats || []).length ? `<div class="abrace" data-abrace="${k}"></div>` : ""}
        <div class="amod">${rollBtn("mod:" + k, name + " check")}</div>
        <div class="saverow"><label class="check"><input type="checkbox" data-p="saves.${k}" data-t="bool" ${c.saves[k] ? "checked" : ""}> Save</label>${rollBtn("save:" + k, name + " save")}</div>
      </div>`).join("")}</div>`;

    const skEff = effSkills(c), skRace = grantedSkills(c);
    const skills = `<div class="skills">${SKILLS.map(([k, name, ab]) => {
      const lv = skEff[k] || 0, fromRace = !!skRace[k] && (c.skills[k] || 0) < skRace[k];
      return `<div class="skill">
        <button type="button" class="pipbtn ${fromRace ? "fromrace" : ""}" data-act="skill" data-k="${k}" ${fromRace ? 'title="Proficient from your race or a feat"' : ""} aria-label="${name}: ${PROF_LABEL[lv]}${fromRace ? " (from your race)" : ""}. Tap to change">${PROF_MARK[lv]}</button>
        <span class="sk">${name} <small>${ab.toUpperCase()}</small></span>${rollBtn("skill:" + k, name)}
      </div>`;
    }).join("")}</div><p class="hint">Tap a bonus to roll it. Tap the circle to cycle: not proficient, proficient, expertise.</p>`;

    const attacks = `${c.attacks.map((a) => `
      <div class="atk" data-id="${a.id}">
        <input type="text" data-a="name" value="${esc(a.name)}" placeholder="Attack" maxlength="40" aria-label="Attack name">
        <input type="text" data-a="bonus" value="${esc(a.bonus)}" placeholder="+5" maxlength="10" aria-label="Attack bonus">
        <input type="text" data-a="damage" value="${esc(a.damage)}" placeholder="1d8+3 slashing" maxlength="40" aria-label="Damage">
        <div class="atkbtns">
          <button class="rollbtn" type="button" data-act="rollatk">Attack</button>
          <button class="rollbtn" type="button" data-act="rolldmg">Damage</button>
          ${onUse ? '<button class="rollbtn use" type="button" data-act="useatk" title="Choose who to attack, and the dice roll themselves">On a target…</button>' : ""}
          <button class="x" type="button" data-act="delatk" aria-label="Remove attack">×</button>
        </div>
      </div>`).join("")}
      ${c.attacks.length < 12 ? '<button class="btn small" type="button" data-act="addatk">Add attack</button>' : ""}`;
    /* weapons, shields and foci: their numbers are worked out from the character, so they stay right as scores and level change */
    const fxNow = gearEffects(c);
    const ownIds = new Set((c.items || []).map((it) => it.id));
    const gearRows = (c.gear || []).map((g) => {
      const head = `<div class="gname"><b>${esc(g.name)}</b>${g.from ? `<small class="gfrom">${ownIds.has(g.from) ? "from your equipment" : "from your DM"}</small>` : ""}<small>${esc(gearSummary(g))}</small>${g.note ? `<small>${esc(g.note)}</small>` : ""}</div>`;
      if (g.kind !== "weapon") return `<div class="gearrow" data-gid="${g.id}">${head}${hbLine(g, gearNeedsOk(g))}<div class="gnums"><label class="check"><input type="checkbox" data-gequip ${g.equipped !== false ? "checked" : ""}> Equipped</label></div>
        <div class="atkbtns">${g.from ? "" : '<button class="btn small ghost" type="button" data-act="gedit">Edit</button>'}</div></div>`;
      const a = gearAttack(c, g);
      const own = g.from ? `<label class="check"><input type="checkbox" data-gprof ${g.prof !== false ? "checked" : ""}> Proficient</label>
        <select data-gabil aria-label="Attack ability"><option value="">Ability: automatic (${a.abil.toUpperCase()})</option>${ABK.map((k) => `<option value="${k}" ${g.abil === k ? "selected" : ""}>${ABIL_NAMES[k]}</option>`).join("")}</select>` : "";
      const live = hbActive(g) && lycLimits(c).gear ? "" : " disabled";   // (homebrew waiting for the DM can't be used yet; nor a weapon in wolf form)
      return `<div class="gearrow" data-gid="${g.id}">${head}${hbLine(g, gearNeedsOk(g))}
        <div class="gnums"><b>${esc(a.bonusText)}</b> to hit · <b>${esc(a.shown)}</b>${a.vers ? ` <small>(${esc(a.vers)})</small>` : ""}${a.mastery ? ` <small title="${esc(MASTERY[a.mastery][1])}">· ${MASTERY[a.mastery][0]}</small>` : ""}${own ? `<div class="gown">${own}</div>` : ""}
          ${riderBox(c, g)}
          ${a.power ? `<div class="gown"><button type="button" class="btn small" data-act="gpower" aria-pressed="${a.power.on}" title="${esc(a.power.feat)}: take −5 to hit for +10 damage">${esc(a.power.feat)} −5/+10: ${a.power.on ? "on" : "off"}</button></div>` : ""}
          ${a.styleNotes?.length || a.duel ? `<div class="gown"><small>${esc(a.styleNotes.join(" · "))}</small>${a.duel ? ` <button type="button" class="btn small" data-act="gduel" aria-pressed="${a.duel.on}" title="Dueling needs this to be your only weapon in hand">Dueling +2: ${a.duel.on ? "on" : "off (holding a second weapon)"}</button>` : ""}</div>` : ""}</div>
        <div class="atkbtns"><button class="rollbtn" type="button" data-act="gatk"${live}>Attack</button><button class="rollbtn" type="button" data-act="gdmg"${live}>Damage</button>
          ${onUse ? `<button class="rollbtn use" type="button" data-act="guse" title="Choose who to attack, and the dice roll themselves"${live}>On a target…</button>` : ""}
          ${g.from ? "" : '<button class="btn small ghost" type="button" data-act="gedit">Edit</button>'}</div></div>`;
    }).join("");
    const limNow = lycLimits(c);
    const weaponsAll = `${limNow.gear ? "" : `<p class="lycwarn">In ${esc(limNow.form.toLowerCase())} form you can't use weapons. Your natural attacks are under Lycanthropy.</p>`}<div class="gearlist">${gearRows || '<p class="hint">No weapons, armor, shields or foci yet.</p>'}</div>
      ${(c.gear || []).length < 30 ? '<button class="btn small primary" type="button" data-act="gadd">Add a weapon, armor, shield or focus…</button>' : ""}
      <h4 class="gh">Other attacks <small>(typed by hand: unarmed strikes, spells, anything else)</small></h4>${attacks}`;

    const casting = `<div class="cgrid">
        <label class="cf"><span>Spellcasting ability</span>
          <select data-p="cast" data-t="text"><option value="">None</option>${ABIL.map(([k, n]) =>
            `<option value="${k}" ${c.cast === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      </div>
      <div class="cstats"><div><span>Spell save DC</span>${calcSpan("dc")}</div><div><span>Spell attack</span>${rollBtn("atk", "Spell attack")}</div></div>
      ${fxNow.spellAtk ? `<p class="hint">Includes +${fxNow.spellAtk} to spell attacks${fxNow.spellDc ? ` and +${fxNow.spellDc} to save DCs` : ""} from ${esc(fxNow.focusFrom)}.</p>` : ""}
      <p class="hint">Your slots and known spells are under Spells.</p>`;

    const feats = `${area("Features and traits", "text.features", c.text.features, 6, 3000)}
      ${area("Proficiencies and languages", "text.profs", c.text.profs, 4, 1500)}`;
    const story = `${portrait ? `<div class="pportrait">
        <div class="pframe" data-picframe>${c.info.portrait ? '<img data-picimg alt="Your character\'s portrait">' : '<span class="hint">No portrait yet</span>'}</div>
        <div class="pbtns"><button type="button" class="btn small" data-act="pic">${c.info.portrait ? "Change portrait" : "Add a portrait"}</button>
          ${c.info.portrait ? '<button type="button" class="btn small ghost" data-act="picdel">Remove</button>' : ""}
          <input type="file" accept="image/*" data-picfile hidden>
          <small class="hint">A drawing or photo of your character. Everyone at your table can see it.</small></div>
      </div>` : ""}
      ${text("In their own words", "text.quote", c.text.quote, 'maxlength="240" placeholder="A line they would say"')}
      <div class="cgrid looks">${[["age", "Age"], ["height", "Height"], ["weight", "Weight"], ["eyes", "Eyes"], ["hair", "Hair"], ["skin", "Skin"]].map(([k, l]) => text(l, `look.${k}`, c.look[k], 'maxlength="40"')).join("")}</div>
      ${area("Appearance", "text.appearance", c.text.appearance, 3, 1500)}
      ${area("Personality traits", "text.traits", c.text.traits, 2, 600)}
      ${area("Ideals", "text.ideals", c.text.ideals, 2, 600)}
      ${area("Bonds", "text.bonds", c.text.bonds, 2, 600)}
      ${area("Flaws", "text.flaws", c.text.flaws, 2, 600)}
      ${area("Backstory", "text.backstory", c.text.backstory, 8, 12000)}
      ${area("Allies and organizations", "text.allies", c.text.allies, 3, 1500)}
      <div class="atkbtns"><button type="button" class="btn primary" data-act="chardoc">Character document (PDF)</button></div>
      <p class="hint">A page with ${portrait ? "your portrait, " : ""}appearance, personality, backstory and a few key numbers, laid out for paper. Save it as a PDF from there.</p>`;
    const coins = `<div class="cgrid coins">${["cp", "sp", "ep", "gp", "pp"].map((k) =>
      number(k.toUpperCase(), "coins." + k, c.coins[k], 0, 9999999)).join("")}</div>`;
    /* the character's own equipment (only on their own page): from the item library, or typed in, until they join a campaign */
    const equip = (() => {
      if (!equipment) return "";
      const st = equipment.status?.() || {}, locked = !!st.campaign && !st.s0, items = c.items || [];
      const rows = items.map((it) => {
        const meta = itemMetaHTML(it), shown = openItems.has(it.id);
        return `<li class="eqrow" data-iid="${esc(it.id)}">
          <div class="eqmain"><button type="button" class="eqname" data-act="eqopen" aria-expanded="${shown}" ${it.note ? "" : "disabled"}>${esc(it.name)}</button>${meta ? `<span class="imeta">${meta}</span>` : ""}
            ${shown && it.note ? `<div class="eqnote">${esc(it.note)}</div>` : ""}</div>
          ${locked ? `<span class="eqqty">×${it.qty}</span>` : `<div class="qty"><button type="button" data-act="eqq" data-d="-1" aria-label="One fewer ${esc(it.name)}">−</button><span>${it.qty}</span><button type="button" data-act="eqq" data-d="1" aria-label="One more ${esc(it.name)}">+</button></div>
          <button class="x" type="button" data-act="eqdel" aria-label="Remove ${esc(it.name)}">×</button>`}</li>`;
      }).join("");
      const say = locked
        ? `<p class="hint eqcamp">You're playing this character in <b>${esc(st.campaign)}</b>, so your DM keeps your inventory there: you'll find your things on the table's page.${items.length ? " These are on their way into it." : ""}</p>`
        : `<p class="hint">${st.s0 ? "<b>Session 0:</b> pick your gear here. It moves into your DM's inventory when Session 1 starts; anything rarer than the campaign allows waits for your DM then. " : ""}What your character carries. Weapons, shields and foci also show under Weapons and attacks. A DM can set how rare the items you bring into their campaign can be; anything rarer waits for them.${st.pending ? ` You've asked to join <b>${esc(st.pending)}</b>: when the DM lets you in, all of this moves into your inventory there.` : " When you join a campaign, all of this moves into your inventory there."}</p>`;
      return section("equip", `Equipment${items.length ? ` (${items.length})` : ""}`, `${say}
        ${rows || !locked ? `<ul class="eqlist">${rows || '<li class="empty">Nothing yet.</li>'}</ul>` : ""}
        ${locked ? "" : `<div class="eqadd">${items.length < ITEMS_MAX ? `<button type="button" class="btn small primary" data-act="eqlib">Item library…</button>
          <input type="text" data-f="eqname" maxlength="60" placeholder="Or type an item" aria-label="Name of an item to add"><button type="button" class="btn small" data-act="eqown">Add</button>` : `<p class="hint">That's the most items a character can carry here (${ITEMS_MAX}).</p>`}</div>
          <p class="msg" data-eqmsg role="status">${esc(eqMsg)}</p>`}`);
    })();

    const s0box = (() => {
      const st = stageNow(), reqs = (c.requests || []).filter((q) => q.kind !== "multiclass");
      if (st !== "s0" && !(st && reqs.length)) return "";
      const stat = (q) => q.status === "approved" ? `<p class="hbst ok">Approved${q.note ? `: ${esc(q.note)}` : "."}${q.kind === "item" && q.item ? " It goes into your inventory." : ""}</p>`
        : q.status === "vetoed" ? `<p class="hbst no">Your DM said no${q.note ? `: ${esc(q.note)}` : "."}</p>`
        : q.status === "changes" ? `<p class="hbst chg">Your DM suggests changes${q.note ? `: ${esc(q.note)}` : "."} Withdraw it and send a new one.</p>`
        : '<p class="hbst wait">Waiting for your DM.</p>';
      const rows = reqs.map((q) => `<li class="s0req" data-rid="${esc(q.id)}"><div><b>${esc(REQ_KINDS[q.kind] || "A request")}</b>${q.item ? ` · ${esc(q.item.name)}${itemMetaHTML(q.item) ? ` <span class="imeta">${itemMetaHTML(q.item)}</span>` : ""}` : ""}
          ${q.text ? `<p class="s0text">${esc(q.text)}</p>` : ""}${stat(q)}</div>
          ${st === "s0" && q.status !== "approved" ? `<button type="button" class="btn small ghost" data-act="s0del" aria-label="Withdraw this request">Withdraw</button>` : ""}</li>`).join("");
      const tips = { item: "Any item, including ones rarer than the campaign allows. Pick it from the item library or describe it.", homebrew: "A race or species, subclass, feat or spell that isn't in the rules. Describe what it does.", story: "A connection to the campaign's world, its people, or another player's character." };
      const ph = { item: "Why your character has it, or describe the item", homebrew: "What it is and what it does", story: "Who or what, and how they're connected" };
      const form = st !== "s0" ? "<p class=\"hint\">Session 1 has started: you can't send new requests, but your DM can still answer these.</p>"
        : reqs.length >= 25 ? "<p class=\"hint\">That's as many requests as one character can have. Withdraw one to send another.</p>" : `
        <div class="s0form">
          <label class="cf"><span>Ask for</span><select data-s0="kind">${Object.entries(REQ_KINDS).map(([k, l]) => `<option value="${k}" ${s0Draft.kind === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
          <p class="hint">${tips[s0Draft.kind]}</p>
          ${s0Draft.kind === "item" ? `<div class="s0pick">${s0Draft.item ? `<span class="s0item"><b>${esc(s0Draft.item.name)}</b> ${itemMetaHTML(s0Draft.item)} <button type="button" class="x" data-act="s0unpick" aria-label="Remove the item">×</button></span>` : ""}
            ${pickItem ? `<button type="button" class="btn small" data-act="s0pick">${s0Draft.item ? "Pick another…" : "Pick from the item library…"}</button>` : ""}</div>` : ""}
          <textarea data-s0="text" rows="3" maxlength="600" placeholder="${ph[s0Draft.kind]}" aria-label="Your request">${esc(s0Draft.text)}</textarea>
          <div class="atkbtns"><button type="button" class="btn small primary" data-act="s0send">Send to your DM</button></div>
          <p class="msg" data-s0msg role="status">${esc(s0Msg)}</p></div>`;
      const intro = st === "s0" ? "<p class=\"hint\">Your DM is still setting this campaign up. Until Session 1 you can change anything on your sheet, re-roll your ability scores, pick gear from the item library under Equipment, swap to another of your characters from your home page, and ask your DM for things here.</p>" : "";
      const waiting = reqs.filter((q) => q.status === "pending").length;
      return section("s0", `Session 0${waiting ? ` (${waiting} waiting)` : ""}`, `${intro}${rows ? `<ul class="s0list">${rows}</ul>` : ""}${form}`);
    })();

    root.innerHTML = `
      <div class="bookhead"><h3>Character sheet</h3><span class="sync" data-status>${STATUS[store.status]}</span></div>
      ${!curse && !String(c.info.class || "").trim() && !c.race?.id ? `<div class="newguide"><p><b>New character?</b> Build it step by step: class, race, background, ability scores, skills and feats, with each choice explained.</p><button type="button" class="btn primary" data-act="guide">Step-by-step setup</button></div>` : ""}
      ${rollbarHTML()}
      ${s0box}
      ${section("basics", "Basics", basics)}
      ${lycOf(c) || curse ? section("lyc", lycOf(c) ? `Lycanthropy · ${esc((lycOf(c).forms.find((f) => f.id === lycOf(c).form) || lycOf(c).forms[0]).name)}${lycOf(c).form === "h" ? "" : " form"}` : "Curses", lycSheetHTML(c, effAbilities(c), { dm: !!curse, onUse: !!onUse })) : ""}
      ${rv ? section("race", "Racial traits", raceBox(c, rv)) : ""}
      ${classBox(c)}
      ${subBox(c)}
      ${featsBox(c)}
      ${section("combat", "Hit points and combat", combat)}
      ${section("abilities", "Abilities and saving throws", abilities)}
      ${section("skills", "Skills", skills)}
      ${section("attacks", "Weapons and attacks", weaponsAll)}
      ${section("casting", "Spellcasting", casting)}
      ${section("feats", "Features and proficiencies", feats)}
      ${section("story", "Personality and backstory", story)}
      ${equip}
      ${section("coins", "Coins", coins)}`;
    updateDerived();
    if (portrait && c.info.portrait) queueMicrotask(showPortrait);   // (the picture, in the newly drawn sheet)
  }

  function updateDerived() {
    const c = charOf(store.view);
    const rvNow = raceView(c), eff = effAbilities(c), gfx = gearEffects(c);
    const sxNow = subclassEffects(c), ftNow = featTotals(c), cxNow = classEffects(c);
    root.querySelectorAll("[data-spb]").forEach((el) => {
      const base = parseInt(String(c.combat.speed || "").match(/\d+/)?.[0] || "", 10);
      const add = ftNow.speed + cxNow.speed, from = [...cxNow.speedFrom, ...ftNow.speedFrom], ls = lycSpeed(c);
      el.innerHTML = ls ? `${esc(lycLimits(c).form)} form: <b>${esc(ls)}</b>` : add ? `+${add} ft ${esc(from.join(", "))}${Number.isFinite(base) ? ` <b>= ${base + add} ft</b>` : ""}` : "";
    });
    const acNow = acOf(c);
    root.querySelectorAll("[data-acnum]").forEach((el) => { el.textContent = acNow.ac; });
    root.querySelectorAll("[data-acwork]").forEach((el) => { el.textContent = acNow.computed; });
    root.querySelectorAll("[data-acparts]").forEach((el) => { el.innerHTML = `${esc(acNow.parts.join(" "))}${acNow.notes.length ? `<br>${esc(acNow.notes.join(" "))}` : ""}`; });
    root.querySelectorAll("[data-acb]").forEach((el) => {
      el.innerHTML = [gfx.ac || acNow.lyc?.ac ? `${gfx.ac ? `+${gfx.ac} ${esc(gfx.acFrom)} ` : ""}${acNow.lyc?.ac ? `+${acNow.lyc.ac} ${esc(acNow.lyc.from)} ` : ""}<b>= ${acNow.typed}</b>` : "",
        sxNow.unarmored ? `Without armor: <b>${13 + mod(eff.dex)}</b> (Draconic Resilience)` : "",
        cxNow.unarmored ? `Without armor: <b>${10 + mod(eff.dex) + mod(eff[cxNow.unarmored])}</b> (Unarmored Defense)` : "",
        acNow.nat?.v ? `${esc(acNow.nat.name)}: <b>${acNow.nat.v}</b>` : acNow.nat?.bonus ? `+${acNow.nat.bonus} ${esc(acNow.nat.name)} (add it to what you type)` : ""].filter(Boolean).join("<br>");
    });
    root.querySelectorAll("[data-abrace]").forEach((el) => {
      const k = el.dataset.abrace, base = Number(c.abilities[k]) || 10, rb = rvNow?.asi[k] || 0, fb = eff[k] - Math.max(1, Math.min(30, base + rb));
      const bits = [rb ? `${rb > 0 ? "+" : "−"}${Math.abs(rb)} race` : "", fb ? `${fb > 0 ? "+" : "−"}${Math.abs(fb)} feats` : ""].filter(Boolean);
      el.innerHTML = bits.length ? `<small>${bits.join(" ")}</small> <b>= ${eff[k]}</b>` : "";
    });
    root.querySelectorAll("[data-calc]").forEach((el) => {
      el.textContent = calc(el.dataset.calc, c);
      if (el.dataset.roll) el.setAttribute("aria-label", `Roll ${el.dataset.label}, ${el.textContent}`);
    });
  }

  /* ----- rolling ----- */
  function rollbarHTML() {
    const r = lastRoll;
    const body = !r ? '<small class="rhint">Tap a skill, saving throw or ability to roll it.</small>'
      : r.info ? `<small class="rnote">${esc(r.note)}</small>`
      : `<span class="rl">${esc(r.label)}</span><b class="big ${r.nat === 20 || r.crit ? "crit" : r.nat === 1 ? "fumble" : ""}">${r.total}</b><small>${esc(r.detail)}</small>${r.note ? `<small class="rnote">${esc(r.note)}</small>` : ""}`;
    return `<div class="rollbar" data-rollbar role="status" aria-live="polite">
      <div class="rollres">${body}</div>
      <div class="seg mini rollmode" role="group" aria-label="Roll with">${[["dis", "Disadv."], ["normal", "Normal"], ["adv", "Adv."]].map(([k, l]) =>
        `<button type="button" data-mode="${k}" aria-pressed="${how === k}">${l}</button>`).join("")}</div>
    </div>`;
  }
  function refreshRollbar() {
    const el = root.querySelector("[data-rollbar]");
    if (!el) return;
    const t = document.createElement("div");
    t.innerHTML = rollbarHTML();
    el.replaceWith(t.firstElementChild);
  }
  const tell = (text) => { lastRoll = { info: true, note: text }; refreshRollbar(); };

  /* Show a roll, buzz a phone a little, and let the page share it (the roll feed, the DM's initiative list...). */
  async function announce(info) {
    lastRoll = info;
    refreshRollbar();
    try { navigator.vibrate?.(15); } catch { /* not every device can */ }
    if (!onRoll) return;
    try {
      const note = await onRoll({ label: info.label, total: info.total, detail: info.detail, nat: info.nat === 20 || info.nat === 1 ? info.nat : null, kind: info.kind, key: info.key });
      if (typeof note === "string" && lastRoll === info) { lastRoll = { ...info, note }; refreshRollbar(); }
    } catch { /* sharing is best-effort: the roll itself already happened */ }
  }
  const tagFor = () => (how === "adv" ? " (adv)" : how === "dis" ? " (dis)" : "");

  function rollCheck(key, label) {
    const m = calcNum(key, charOf(store.view));
    if (m == null) { tell("Choose your spellcasting ability first (under Spellcasting)."); return; }
    const tag = tagFor();
    const r = d20(m, how);
    how = "normal";
    announce({ label: label + tag, total: r.total, detail: r.detail, nat: r.nat, kind: key === "init" ? "initiative" : "check", key });
  }

  /* ----- classes: one row per class (subclass and level), and adding another (multiclassing) by the campaign's rules ----- */
  const approvedClasses = (c) => (c.requests || []).filter((r) => r.kind === "multiclass" && r.status === "approved").map((r) => r.cls);
  const otherOpen = new Set();   // "Other (type your own)" chosen, box still empty: "cls:0", "sub:1"...
  function classEdit(el, evType) {
    const i = Number(el.dataset.i), f = el.dataset.mc;
    const msg = (t) => { const m = root.querySelector("[data-mcmsg]"); if (m) m.innerHTML = t || ""; };
    if (el.dataset.mcnew !== undefined) {   // multiclassing
      const cls = el.value;
      if (!cls) return;
      const c = charOf(store.view), chk = canAddClass(c, effAbilities(c), cls, rulesNow() || {}, approvedClasses(c));
      if (!chk.ok) {
        const asked = (c.requests || []).find((r) => r.kind === "multiclass" && r.cls === cls);
        msg(`${esc(chk.problems.join(" "))}${chk.askable && rulesNow() ? (asked ? ` <b>${asked.status === "vetoed" ? `Your DM said no${asked.note ? `: ${esc(asked.note)}` : "."}` : "You've asked your DM."}</b>` : ` <button type="button" class="btn small" data-act="mcask" data-cls="${esc(cls)}">Ask your DM</button>`) : ""}`);
        el.value = "";
        return;
      }
      store.mutate((d) => { const ch = charOf(d); setClasses(ch, [...classList(ch), { cls, sub: "", level: 1 }]); }, { key: "c:classes", delay: 150 });
      tell(`${cls} 1 added: their character level is now ${totalLevel(charOf(store.view))}.`);
      render(true);
      return;
    }
    if (f === "level" && evType !== "change") return;   // (wait until they've finished typing the number)
    store.mutate((d) => {
      const ch = charOf(d), list = classList(ch);
      if (!list.length) list.push({ cls: "", sub: "", level: Number(ch.info.level) || 1 });
      const e = list[i];
      if (!e) return;
      if (f === "cls") {
        if (el.value === "__other") { otherOpen.add(`cls:${i}`); e.cls = list.length > 1 ? "Homebrew class" : ""; } else { otherOpen.delete(`cls:${i}`); e.cls = el.value; }
        if (!classNamed(e.cls) || !subclassNamed(e.cls, e.sub)) e.sub = "";
      }
      if (f === "clstext") e.cls = el.value.trim().slice(0, 40);
      if (f === "sub") { if (el.value === "__other") { otherOpen.add(`sub:${i}`); e.sub = ""; } else { otherOpen.delete(`sub:${i}`); e.sub = el.value; } }
      if (f === "subtext") e.sub = el.value.trim().slice(0, 60);
      if (f === "level") e.level = Math.max(1, Math.min(20, Math.round(Number(el.value) || 1)));
      if (!list.some((x) => x.cls)) { if (f === "level") ch.info.level = e.level; return; }   // (no class chosen yet: just the level)
      setClasses(ch, list);
    }, { key: `c:classes:${i}:${f}`, delay: 250 });
    if (f === "sub" && el.value && el.value !== "__other") open.add("subfeat");   // show what the subclass gives
    if (f === "cls" && CLASS_FEATURES[el.value]) open.add("clsfeat");
    if (f === "cls" || f === "sub" || f === "level") render(true);
  }
  function classListAct(act, b) {
    if (act === "mcdel") {
      const i = Number(b.dataset.i);
      if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "Remove it?"; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = "Remove"; } }, 3000); return; }
      store.mutate((d) => { const ch = charOf(d), list = classList(ch); list.splice(i, 1); setClasses(ch, list); }, { key: "c:classes", delay: 150 });
      render(true);
      return;
    }
    const cls = b.dataset.cls;   // ask the DM to allow a class without the minimums
    store.mutate((d) => { const ch = charOf(d); ch.requests = (ch.requests || []).filter((r) => !(r.kind === "multiclass" && r.cls === cls)); ch.requests.push({ id: Math.random().toString(36).slice(2, 10), kind: "multiclass", cls, status: "pending", t: Date.now() }); }, { key: "c:requests", delay: 150 });
    const m = root.querySelector("[data-mcmsg]"); if (m) m.textContent = `Asked your DM about taking ${cls}.`;
  }
  const classesField = (c) => {
    const list = classList(c), rules = rulesNow(), ab = effAbilities(c), shown = list.length ? list : [{ cls: "", sub: "", level: Number(c.info.level) || 1, known: false }];
    const rows = shown.map((e, i) => {
      const known = otherOpen.has(`cls:${i}`) ? "" : classNamed(e.cls), subKnown = known ? subclassNamed(known, e.sub) : "";   // (Other chosen: a class of their own from now)
      const otherCls = (!!e.cls && !known) || otherOpen.has(`cls:${i}`), otherSub = (!!e.sub && !subKnown) || otherOpen.has(`sub:${i}`);
      const clsSel = `<select data-mc="cls" data-i="${i}" aria-label="Class"><option value="" ${e.cls || otherCls ? "" : "selected"}>Choose…</option>${CLASS_LIST.map((n) => `<option value="${n}" ${n === known ? "selected" : ""}>${n}</option>`).join("")}<option value="__other" ${otherCls ? "selected" : ""}>Other (type your own)</option></select>${otherCls ? `<input type="text" data-mc="clstext" data-i="${i}" value="${esc(classNamed(e.cls) ? "" : e.cls)}" maxlength="40" placeholder="Your class" aria-label="Your class">` : ""}`;
      const subSel = known
        ? `<select data-mc="sub" data-i="${i}" aria-label="Subclass"><option value="">None yet</option>${SUBCLASSES[known].map(([n, src]) => `<option value="${esc(n)}" ${n === subKnown ? "selected" : ""}>${esc(n)}${src ? ` (${esc(src)})` : ""}</option>`).join("")}<option value="__other" ${otherSub ? "selected" : ""}>Other (type your own)</option></select>${otherSub ? `<input type="text" data-mc="subtext" data-i="${i}" value="${esc(subKnown ? "" : e.sub)}" maxlength="60" placeholder="Your subclass" aria-label="Your subclass">` : ""}`
        : `<input type="text" data-mc="subtext" data-i="${i}" value="${esc(e.sub)}" maxlength="60" placeholder="Subclass (optional)" aria-label="Subclass">`;
      return `<div class="mcrow" data-i="${i}"><label class="cf"><span>Class</span>${clsSel}</label><label class="cf"><span>Subclass</span>${subSel}</label>
        <label class="cf mclv"><span>Level</span><input type="number" inputmode="numeric" min="1" max="20" data-mc="level" data-i="${i}" value="${e.level}"></label>
        ${list.length > 1 ? `<button type="button" class="btn small ghost" data-act="mcdel" data-i="${i}" title="Remove this class">Remove</button>` : ""}</div>${c.classes?.[i] && classNeedsOk(c.classes[i]) ? hbLine(c.classes[i], true) : ""}`;
    }).join("");
    const canMc = list.length && rules?.multiclass !== false;
    const options = canMc ? CLASS_LIST.filter((n) => !list.some((e) => e.cls === n)).map((n) => { const ok = canAddClass(c, ab, n, rules || {}, approvedClasses(c)).ok; return `<option value="${n}">${n}${ok ? "" : ` (needs ${prereqText(n)})`}</option>`; }).join("") : "";
    return `<div class="mcbox">${rows}<p class="mctotal">Character level <b>${totalLevel(c)}</b>${list.length > 1 ? ` · ${esc(whoText(c))}` : ""}</p>
      ${canMc ? `<label class="cf mcadd"><span>Multiclass</span><select data-mcnew aria-label="Add a class"><option value="">Add a class…</option>${options}</select></label>` : list.length && rules?.multiclass === false ? '<p class="hint">Multiclassing is turned off in this campaign.</p>' : ""}
      ${(c.requests || []).filter((q) => q.kind === "multiclass").map((q) => `<p class="hbst ${q.status === "approved" ? "ok" : q.status === "pending" ? "wait" : q.status === "vetoed" ? "no" : "chg"}">You asked your DM about taking ${esc(q.cls)}: ${q.status === "approved" ? "approved, you can add it" : q.status === "pending" ? "waiting for an answer" : q.status === "vetoed" ? "no" : "they suggest something else"}${q.note ? ` (${esc(q.note)})` : ""}.</p>`).join("")}
      <p class="msg" data-mcmsg role="status"></p></div>`;
  };

  /* ----- class features: spending resources, resting, raging, and the class's own rolls ----- */
  function classAct(act, b) {
    const c = charOf(store.view), cx = classEffects(c), lv = cx.level, key = b.closest("[data-res]")?.dataset.res;
    const lvIn = (n) => levelIn(c, n) || lv;   // (a class's own level)
    const res = classResources(c, effAbilities(c)), r = res.find((x) => x.key === key);
    const amt = Math.max(1, Math.round(Number(b.closest("[data-res]")?.querySelector("[data-resamt]")?.value) || 1));
    const mut = (fn) => store.mutate((d) => fn(charOf(d)), { key: "c:cls", delay: 150 });
    const roll = (expr, label, kind = "damage") => { let res2; try { res2 = rollExpr(expr); } catch (err) { tell(err.message); return null; } announce({ label, total: res2.total, detail: describe(res2), nat: null, kind }); return res2; };
    if (act === "ruse") { if (r && (r.unlimited || r.used < r.max)) mut((ch) => spend(ch, key, 1)); return; }
    if (act === "rback") { if (r && r.used > 0) mut((ch) => spend(ch, key, -(r.pool ? Math.min(amt, r.used) : 1))); return; }
    if (act === "rspend" || act === "rheal") {
      if (!r) return;
      if (amt > r.max - r.used) { tell(`Only ${r.max - r.used} left.`); return; }
      mut((ch) => spend(ch, key, amt));
      if (act === "rheal" && hp) { const h = hp.get(); if (h.maxHp != null) Promise.resolve(hp.set(Math.min(h.maxHp, (h.hp ?? 0) + amt), null)).then((m) => { hpMsg = `Lay on Hands: healed ${amt}.${m ? " " + m : ""}`; refresh(); }); }
      return;
    }
    if (act === "rage") {
      if (cx.raging) { mut((ch) => { ch.cls.raging = false; }); tell("Your rage ends."); return; }
      const rr = res.find((x) => x.key === "rage");
      if (!rr || (!rr.unlimited && rr.used >= rr.max)) { tell("No rages left until a long rest."); return; }
      mut((ch) => { spend(ch, "rage", 1); ch.cls.raging = true; });
      tell(`Raging! +${rageDamage(lvIn("Barbarian"))} damage on Strength melee weapon attacks, half damage from bludgeoning, piercing and slashing, and advantage on Strength checks and saves.`);
      return;
    }
    if (act === "srest" || act === "lrest") { mut((ch) => { rest(ch, act === "lrest" ? "long" : "short"); raceRest(ch, act === "lrest" ? "long" : "short"); }); tell(act === "lrest" ? "Long rest: everything is back." : "Short rest: short-rest uses are back."); return; }
    if (act === "wind") {
      const w = res.find((x) => x.key === "wind");
      if (!w || w.used >= w.max) { tell("Second Wind is used until a short rest."); return; }
      const got = roll(`1d10+${lvIn("Fighter")}`, "Second Wind", "heal");
      if (!got) return;
      mut((ch) => spend(ch, "wind", 1));
      if (hp) { const h = hp.get(); if (h.maxHp != null) Promise.resolve(hp.set(Math.min(h.maxHp, (h.hp ?? 0) + got.total), null)).then((m) => { hpMsg = `Second Wind: healed ${got.total}.${m ? " " + m : ""}`; refresh(); }); }
      return;
    }
    if (act === "sneak") { roll(sneakDice(lvIn("Rogue")), "Sneak Attack"); return; }
    if (act === "smite") {
      const s = Number(root.querySelector("[data-smitelv]")?.value) || 1;
      roll(`${Math.min(5, 1 + s)}d8`, `Divine Smite (level ${s} slot)`);
      tell("Remember to mark the spell slot under Spells. Against undead or a fiend, add 1d8.");
    }
  }

  /* ----- feats: removing one (two taps), and adding Tough's or Fortitude's hit points once ----- */
  function featAct(act, b) {
    const fi = b.closest("[data-fi]")?.dataset.fi;
    if (act === "fdel") {
      if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "Remove it?"; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = "Remove"; } }, 3000); return; }
      store.mutate((d) => removeFeat(charOf(d), fi), { key: "c:feats", delay: 150 });
      return;
    }
    if (!hp) { tell("Your hit points are kept on your token here: ask your DM to add them."); return; }
    const h = hp.get(), n = Number(b.dataset.n) || 0;
    if (h.maxHp == null) { tell("Set your maximum hit points first (under Hit points), then add this."); return; }
    b.disabled = true;
    Promise.resolve(hp.set((h.hp ?? h.maxHp) + n, h.maxHp + n)).then((m) => { hpMsg = `Added ${n} to your maximum hit points.${m ? " " + m : ""}`; refresh(); });
  }

  /* ----- damage a hit can carry (Sneak Attack, Divine Smite...): switched on or off per weapon; not saved ----- */
  const riderSel = new Map();   // weapon id -> { on: Set of rider ids, smite: slot level or 0 }
  const riderBox = (c, g) => {
    const list = ridersFor(c, weaponOf(g));
    if (!list.length) return "";
    const sel = riderSel.get(g.id) || { on: new Set(), smite: 0 };
    const slotsLeft = (l) => { const s = store.view.slots?.[l]; return s ? s.max - s.used : 0; };
    return `<div class="gown riders"><small>Add if it hits:</small>${list.map((r) => (r.slot
      ? `<select data-smite aria-label="Divine Smite"><option value="0">No smite</option>${[1, 2, 3, 4, 5].filter((l) => slotsLeft(l) > 0 || sel.smite === l).map((l) => `<option value="${l}" ${sel.smite === l ? "selected" : ""}>Smite, level ${l} slot (${smiteDice(l)})</option>`).join("")}</select>`
      : r.group   // (one of a group: the Blade Flourishes)
      ? (list.findIndex((x) => x.group === r.group) === list.indexOf(r) ? `<label class="cf"><span>${esc(GROUP_LABEL[r.group] || r.group)}</span><select data-rgroup="${esc(r.group)}"><option value="">None</option>${list.filter((x) => x.group === r.group).map((x) => `<option value="${esc(x.id)}" ${sel.on.has(x.id) ? "selected" : ""} ${x.spend && !(x.left > 0) ? "disabled" : ""}>${esc(x.label)}${x.spend ? ` · ${x.left > 0 ? `${x.left} left` : "none left"}` : ""}</option>`).join("")}</select></label>` : "")
      : `<label class="check"><input type="checkbox" data-rider="${r.id}" ${sel.on.has(r.id) ? "checked" : ""} ${r.spend && !(r.left > 0) ? "disabled" : ""}> ${esc(r.label)}${r.spend ? ` <small>(${r.left > 0 ? `${r.left} left` : "none left"})</small>` : ""}</label>`)).join("")}</div>`;
  };

  /* ----- weapons from the gear list ----- */
  const critMin = () => subclassEffects(charOf(store.view)).critMin;   // 20, or 19 or 18 for a Champion
  const gearAtkFor = (gid) => { const c = charOf(store.view), g = (c.gear || []).find((x) => x.id === gid && x.kind === "weapon"); return g ? gearAttack(c, g) : null; };
  /* lycanthropy's natural attacks: rolled like a weapon's (a critical hit doubles the total), or used on a target from the map */
  function lycAct(act, lid) {
    const c = charOf(store.view), a = lycAttacks(c, effAbilities(c), c.info.level).find((x) => x.id === lid);
    if (!a) return;
    if (!a.usable) { tell(`${a.name}: only in ${a.forms} form.`); return; }
    if (act === "luse") { onUse?.({ id: a.id, name: a.name, bonus: a.bonusText, damage: a.damage }); return; }
    if (act === "latk") {
      const r = d20(a.bonus, how);
      how = "normal";
      lastAtk = { id: lid, nat: r.nat };
      announce({ label: `${a.name}${tagFor()}`, total: r.total, detail: `${r.detail}${r.nat >= critMin() && r.nat < 20 ? ` · critical hit on ${r.nat}` : ""}${a.save ? ` · on a hit: DC ${a.save.dc} ${a.save.ability.toUpperCase()} save` : ""}`, nat: r.nat, crit: r.nat >= critMin(), kind: "attack" });
      return;
    }
    const crit = lastAtk && lastAtk.id === lid && lastAtk.nat >= critMin();
    let total = 0;
    const bits = [];
    try {
      for (const p of a.parts) { const res = rollExpr(p.dice); total += crit ? res.total * 2 : res.total; bits.push(`${crit ? `(${describe(res)}) × 2` : describe(res)} ${p.type}`); }
    } catch (err) { tell(err.message); return; }
    lastAtk = null;
    announce({ label: `${a.name} damage${crit ? " (critical)" : ""}`, total, detail: bits.join(" + "), nat: null, kind: "damage" });
  }

  function gearAct(act, gid) {
    const doc = root.ownerDocument;
    if (act === "gadd" || act === "gedit") {
      const c = charOf(store.view), cur = act === "gedit" ? (c.gear || []).find((x) => x.id === gid) : null;
      openGearBuilder({ doc, value: cur, char: c,
        onSave: (ng) => store.mutate((d) => { const ch = charOf(d); ch.gear ||= []; const i = ch.gear.findIndex((x) => x.id === ng.id); if (i >= 0) ch.gear[i] = ng; else ch.gear.push(ng); }),
        onDelete: cur ? () => store.mutate((d) => { const ch = charOf(d), i = (ch.gear || []).findIndex((x) => x.id === cur.id); if (i >= 0) ch.gear.splice(i, 1); }) : null });
      return;
    }
    const a = gearAtkFor(gid);
    if (!a) return;
    if (act === "guse") { const sel = riderSel.get(gid); onUse?.({ id: a.id, name: a.name, bonus: a.bonusText, damage: a.damage, riders: sel ? [...sel.on] : [], smite: sel?.smite || 0 }); return; }
    if (act === "gatk") {
      const r = d20(a.bonus, how);
      how = "normal";
      lastAtk = { id: gid, nat: r.nat };
      announce({ label: `${a.name}${tagFor()}`, total: r.total, detail: `${r.detail}${r.nat >= critMin() && r.nat < 20 ? ` · critical hit on ${r.nat}` : ""}`, nat: r.nat, crit: r.nat >= critMin(), kind: "attack" });
      return;
    }
    const crit = lastAtk && lastAtk.id === gid && lastAtk.nat >= critMin();   // a critical hit on the last attack doubles every die
    // what was switched on for this weapon: Sneak Attack, a smite (spending its slot), a superiority die...
    const c0 = charOf(store.view), g0 = (c0.gear || []).find((x) => x.id === gid), sel = riderSel.get(gid) || { on: new Set(), smite: 0 };
    const picked = oneOfEach(ridersFor(c0, weaponOf(g0)).filter((r) => !r.slot && sel.on.has(r.id)));
    for (const r of picked.filter((x) => x.spend && !(x.left > 0))) tell(`${r.label.replace(/\s*\(.*$/, "")}: none left.`);
    const extra = picked.filter((r) => !r.spend || r.left > 0).map((r) => ({ dice: r.dice, type: r.type, label: r.label.replace(/\s*\(.*$/, ""), spend: r.spend, effect: r.effect }));
    const sl = sel.smite ? store.view.slots?.[sel.smite] : null;
    if (sel.smite && ridersFor(c0, weaponOf(g0)).some((r) => r.slot)) {
      if (sl && sl.max - sl.used > 0) extra.push({ dice: smiteDice(sel.smite), type: "radiant", label: `Divine Smite (level ${sel.smite} slot)`, smite: sel.smite });
      else tell(`No level ${sel.smite} spell slots left for a smite.`);
    }
    let total = 0;
    const bits = [], notes = [];
    try {
      for (const p of [...a.parts.map((x) => ({ ...x, gwf: a.gwf })), ...extra]) {
        if (p.gwf) {   // Great Weapon Fighting: the weapon's own dice, with its 1s and 2s
          const res = rollDice(p.dice, rand);
          total += crit ? res.total * 2 : res.total;
          bits.push(`${crit ? `(${res.detail}) × 2` : res.detail} ${p.type}${/→/.test(res.detail) ? " (Great Weapon Fighting)" : ""}`);
          continue;
        }
        const res = rollExpr(p.dice);
        total += crit ? res.total * 2 : res.total;   // a critical hit: roll it, then double it
        bits.push(`${p.label ? p.label + ": " : ""}${crit ? `(${describe(res)}) × 2` : describe(res)} ${p.type}`);
        if (p.effect) notes.push(flourishNote(p.effect, res.total));   // a Blade Flourish: what its die did besides damage
      }
    } catch (err) { tell(err.message); return; }
    const smiting = extra.find((x) => x.smite), spends = [...new Set(extra.filter((x) => x.spend).map((x) => x.spend))];
    if (smiting || spends.length) store.mutate((d) => { if (smiting && d.slots?.[smiting.smite]) d.slots[smiting.smite].used += 1; for (const k of spends) spend(charOf(d), k, 1); }, { key: "c:riders", delay: 150 });
    lastAtk = null;
    announce({ label: `${a.name} damage${crit ? " (critical)" : ""}`, total, detail: bits.join(" + ") + (notes.length ? ` · ${notes.join(" ")}` : ""), nat: null, kind: "damage" });
  }

  function rollAttack(id) {
    const a = charOf(store.view).attacks.find((x) => x.id === id);
    if (!a) return;
    const bonus = parseInt(String(a.bonus).replace(/[^\d+-]/g, ""));
    if (!Number.isFinite(bonus)) { tell(`Enter ${a.name || "the attack"}'s bonus first, like +5.`); return; }
    const tag = tagFor();
    const r = d20(bonus, how);
    how = "normal";
    lastAtk = { id, nat: r.nat };
    announce({ label: `${a.name || "Attack"}${tag}`, total: r.total, detail: `${r.detail}${r.nat >= critMin() && r.nat < 20 ? ` · critical hit on ${r.nat}` : ""}`, nat: r.nat, crit: r.nat >= critMin(), kind: "attack" });
  }

  function rollDamage(id) {
    const a = charOf(store.view).attacks.find((x) => x.id === id);
    if (!a) return;
    const m = String(a.damage).match(/\d*d\d+(?:\s*[+-]\s*(?:\d*d\d+|\d+))*/i);
    if (!m) { tell(`Add damage like 1d8+3 to ${a.name || "this attack"} first.`); return; }
    const crit = lastAtk && lastAtk.id === id && lastAtk.nat >= critMin();   // a critical hit on the last attack: roll it, then double it
    let res;
    try { res = rollExpr(m[0].replace(/\s+/g, "")); } catch (err) { tell(err.message); return; }
    if (crit) res = { ...res, total: res.total * 2, critical: true };
    lastAtk = null;
    announce({ label: `${a.name || "Attack"} damage${crit ? " (critical)" : ""}`, total: res.total, detail: describe(res), nat: null, kind: "damage" });
  }

  function rollDeathSave() {
    const n = rand(20);
    const verdict = n === 20 ? "Natural 20: you regain 1 hit point." : n === 1 ? "Natural 1: that counts as two failures." : n >= 10 ? "Success." : "Failure.";
    announce({ label: "Death save", total: n, detail: `d20 [${n}]`, nat: n, kind: "check", note: verdict });
  }

  store.subscribe(() => {
    const s = root.querySelector("[data-status]");
    if (s) s.textContent = STATUS[store.status];
    if (typingIn(root)) updateDerived();
    else render();
  });

  root.addEventListener("toggle", (e) => {
    const sec = e.target.dataset?.sec;
    if (!sec) return;
    e.target.open ? open.add(sec) : open.delete(sec);
  }, true);

  const read = (el) => {
    if (el.dataset.t === "bool") return el.checked;
    if (el.dataset.t === "num") {
      const n = parseInt(el.value);
      return Number.isFinite(n) ? clamp(n, Number(el.dataset.min), Number(el.dataset.max)) : null;
    }
    return el.value;
  };

  const onEdit = (e) => {
    const el = e.target;
    if (el.dataset.s0 !== undefined) {   // the Session 0 request being written (kept here until it's sent)
      if (el.dataset.s0 === "kind") { s0Draft.kind = el.value; if (el.value !== "item") s0Draft.item = null; s0Msg = ""; render(true); }
      else s0Draft.text = el.value.slice(0, 600);
      return;
    }
    if (el.dataset.abas !== undefined) {
      if (e.type !== "change" || !abGen) return;
      const i = Number(el.dataset.abas), j = abGen.assign.indexOf(el.value);
      if (j >= 0 && j !== i) abGen.assign[j] = abGen.assign[i];
      abGen.assign[i] = el.value;
      render(true);
      return;
    }
    if (el.dataset.mc !== undefined || el.dataset.mcnew !== undefined) { classEdit(el, e.type); return; }   // the classes
    if (el.dataset.fcustom) {   // a homebrew feat's name or text
      const id = el.closest("[data-fi]")?.dataset.fi, f = el.dataset.fcustom;
      store.mutate((d) => { const inst = (charOf(d).feats || []).find((x) => x.id === id); if (inst) inst[f] = el.value.slice(0, f === "name" ? 60 : 400); }, { key: `c:fcustom:${id}:${f}`, delay: 500 });
      return;
    }
    if (el.dataset.featadd !== undefined) {   // adding a feat
      const v = el.value;
      if (v) { store.mutate((d) => addFeat(charOf(d), v), { key: "c:feats", delay: 150 }); open.add("feats"); }
      render(true);
      return;
    }
    if (el.dataset.fc !== undefined) {        // a choice a feat asks for
      const [fi, key, i] = el.dataset.fc.split(":");
      store.mutate((d) => setFeatPick(charOf(d), fi, key, Number(i), el.value), { key: "c:fc:" + el.dataset.fc, delay: 150 });
      render(true);
      return;
    }
    if (el.dataset.style !== undefined) {   // a fighting style for a class feature
      const key = el.dataset.style, v = el.value;
      store.mutate((d) => { const ch = charOf(d); ch.styles = { ...(ch.styles || {}) }; if (v) ch.styles[key] = v; else delete ch.styles[key]; }, { key: "c:style:" + key, delay: 150 });
      render(true);
      return;
    }
    if (el.dataset.rider !== undefined || el.dataset.smite !== undefined || el.dataset.rgroup !== undefined) {   // a rider switched on or off for this weapon (kept on this screen only)
      const gid = el.closest("[data-gid]")?.dataset.gid, s = riderSel.get(gid) || { on: new Set(), smite: 0 };
      if (el.dataset.rgroup !== undefined) {   // one of a group (a Blade Flourish)
        for (const r of ridersFor(charOf(store.view), weaponOf((charOf(store.view).gear || []).find((x) => x.id === gid)))) if (r.group === el.dataset.rgroup) s.on.delete(r.id);
        if (el.value) s.on.add(el.value);
      } else if (el.dataset.rider !== undefined) { if (el.checked) s.on.add(el.dataset.rider); else s.on.delete(el.dataset.rider); } else s.smite = Number(el.value) || 0;
      riderSel.set(gid, s);
      return;
    }
    if (el.dataset.gequip !== undefined || el.dataset.gprof !== undefined || el.dataset.gabil !== undefined) {   // a weapon's or shield's own switches
      const gid = el.closest("[data-gid]").dataset.gid, field = el.dataset.gequip !== undefined ? "equipped" : el.dataset.gprof !== undefined ? "prof" : "abil";
      const v = field === "abil" ? el.value : el.checked;
      store.mutate((d) => { const g = (charOf(d).gear || []).find((x) => x.id === gid); if (g) g[field] = v; }, { key: `g:${gid}:${field}`, delay: 150 });
      render(true);
      return;
    }
    if (el.dataset.race !== undefined) {   // choosing a race: its bonuses, speed and traits apply at once
      const v = el.value;
      store.mutate((d) => applyRace(charOf(d), v), { key: "c:race", delay: 150 });
      if (v && v !== "custom") open.add("race");   // show what the race gave them
      render(true);   // (the sheet doesn't redraw by itself while this box has focus)
      return;
    }
    if (el.dataset.rc !== undefined) {     // a choice the race asks for
      const [key, i] = el.dataset.rc.split(":");
      store.mutate((d) => setPick(charOf(d), key, Number(i), el.value), { key: "c:rc:" + el.dataset.rc, delay: 150 });
      render(true);
      return;
    }
    if (el.dataset.cls !== undefined || el.dataset.sub !== undefined) {   // the Class and Subclass choices
      const isClass = el.dataset.cls !== undefined, v = el.value;
      const box = el.closest("label").querySelector(isClass ? 'input[data-p="info.class"]' : 'input[data-p="info.subclass"]');
      if (v === "__other") {   // what they type is saved as they type it; the box starts empty if it was holding a listed choice
        const held = isClass ? classNamed(box.value) : subclassNamed(classNamed(store.view.char?.info?.class), box.value);
        if (held) box.value = "";
        if (isClass) {   // a class of their own has no list of subclasses: the Subclass choice becomes a plain box
          const lab = root.querySelectorAll(".cgrid > label.cf")[1];
          if (lab && lab.querySelector("select[data-sub]")) lab.innerHTML = `<span>Subclass</span><input type="text" data-p="info.subclass" value="${esc(charOf(store.view).info.subclass || "")}" maxlength="60" placeholder="Subclass (optional)" aria-label="Subclass">`;
        }
        box.hidden = false; box.focus(); return;
      }
      box.hidden = true;
      store.mutate((d) => { const ch = charOf(d); if (isClass) { ch.info.class = v; if (!subclassNamed(v, ch.info.subclass)) ch.info.subclass = ""; } else ch.info.subclass = v; }, { key: isClass ? "c:info.class" : "c:info.subclass", delay: 150 });
      if (!isClass) { if (v) open.add("subfeat"); render(true); return; }   // (show what the subclass gives)
      if (isClass) {   // the Subclass list follows the class right away
        const tmp = document.createElement("div");
        tmp.innerHTML = subclassLabel(charOf(store.view).info);
        const old = root.querySelectorAll(".cgrid > label.cf")[1];
        if (old && tmp.firstElementChild) old.replaceWith(tmp.firstElementChild);
      }
      return;
    }
    if (el.dataset.p) {
      const path = el.dataset.p;
      const val = read(el);
      if (val === null) return;   // blank number box while the player is still typing
      store.mutate((d) => setPath(d, path, val), { key: "c:" + path, delay: el.type === "checkbox" || el.tagName === "SELECT" ? 150 : 600 });
    } else if (el.dataset.a) {
      const id = el.closest("[data-id]").dataset.id, f = el.dataset.a, v = el.value;
      store.mutate((d) => { const a = charOf(d).attacks.find((x) => x.id === id); if (a) a[f] = v; }, { key: `a:${id}:${f}`, delay: 600 });
    }
  };
  root.addEventListener("input", (e) => { if (e.target.type !== "checkbox" && e.target.tagName !== "SELECT") onEdit(e); });
  root.addEventListener("change", (e) => { if (e.target.type === "checkbox" || e.target.tagName === "SELECT" || e.target.dataset?.mc === "level") onEdit(e); });

  root.addEventListener("click", (e) => {
    const rb = e.target.closest("[data-roll]");
    if (rb) { rollCheck(rb.dataset.roll, rb.dataset.label); return; }
    const mb = e.target.closest("[data-mode]");
    if (mb) { how = mb.dataset.mode; refreshRollbar(); return; }
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    if (act === "pic") { root.querySelector("[data-picfile]")?.click(); return; }
    if (act === "picdel") { removePortrait(); return; }
    if (act === "chardoc") { characterDoc(); return; }
    if (act === "fdel" || act === "fhp") { featAct(act, b); return; }
    if (act === "mcdel" || act === "mcask") { classListAct(act, b); return; }
    if (["ruse", "rback", "rspend", "rheal", "rage", "srest", "lrest", "wind", "sneak", "smite"].includes(act)) { classAct(act, b); return; }
    if (act === "gduel") {   // Dueling's +2, off while they hold a second weapon
      const gid = b.closest("[data-gid]")?.dataset.gid;
      store.mutate((d) => { const g = (charOf(d).gear || []).find((x) => x.id === gid); if (g) { if (g.duel === false) delete g.duel; else g.duel = false; } }, { key: `g:${gid}:duel`, delay: 150 });
      return;
    }
    if (act === "gpower") {   // Sharpshooter's or Great Weapon Master's −5/+10, on or off for this weapon
      const gid = b.closest("[data-gid]")?.dataset.gid;
      store.mutate((d) => { const g = (charOf(d).gear || []).find((x) => x.id === gid); if (g) { if (g.power === false) delete g.power; else g.power = false; } }, { key: `g:${gid}:power`, delay: 150 });
      return;
    }
    if (act === "gatk" || act === "gdmg" || act === "guse" || act === "gedit" || act === "gadd") { gearAct(act, b.closest("[data-gid]")?.dataset.gid); return; }
    if (act === "latk" || act === "ldmg" || act === "luse") { lycAct(act, b.closest("[data-lid]")?.dataset.lid); return; }
    if (act === "lycadd") { curse?.add(); return; }
    if (act === "lycedit") { curse?.edit(); return; }
    if (act === "lycoff") { curse?.lift(); return; }
    if (act === "lycform") { curse?.setForm(b.dataset.f); return; }
    if (act === "rollatk" || act === "rolldmg") { (act === "rollatk" ? rollAttack : rollDamage)(b.closest("[data-id]").dataset.id); return; }
    if (act === "useatk") { const a = charOf(store.view).attacks.find((x) => x.id === b.closest("[data-id]").dataset.id); if (a) onUse(a); return; }
    if (act === "deathroll") { rollDeathSave(); return; }
    if (act === "acmode") {   // armor class: worked out from armor, or typed
      const m = b.dataset.m, now = acOf(charOf(store.view));
      store.mutate((d) => { const cb = charOf(d).combat; if (m === "typed" && now.auto) cb.ac = Math.max(0, now.computed - gearEffects(charOf(d)).ac); cb.acMode = m; });
      return;
    }
    if (act === "hdfill") { const hd = hitDiceText(classList(charOf(store.view))); if (hd) store.mutate((d) => { charOf(d).combat.hitDice = hd; }); return; }
    if (act === "hpavg" || act === "hproll") {
      const plan = hpPlan(charOf(store.view));
      if (!plan || !hp) return;
      let max = plan.avg, note = `Average for your classes: ${plan.avg}.`;
      if (act === "hproll") {
        const r = plan.roll(rand);
        max = r.total; note = `Rolled ${r.total}.`;
        announce({ label: "Maximum hit points", total: r.total, detail: r.detail, nat: null, kind: "check" });
      }
      const h = hp.get(), cur = h.hp == null || h.maxHp == null || h.hp >= h.maxHp ? max : Math.min(h.hp, max);   // (at full health, they stay at full)
      (async () => { hpMsg = `${note} ${await hp.set(cur, max)}`; refresh(); })();
      return;
    }
    if (act === "guide") { openGuide(); return; }
    if (act === "abroll" || act === "abarray") {
      if (act === "abroll") {
        const vals = Array.from({ length: 6 }, () => { const d = [rand(6), rand(6), rand(6), rand(6)].sort((x, y) => y - x); return { v: d[0] + d[1] + d[2], detail: `${d.slice(0, 3).join("+")} (dropped ${d[3]})` }; });
        abGen = { how: "roll", vals, assign: ABIL.map(([k]) => k) };
        announce({ label: "Ability scores (4d6, drop the lowest)", total: vals.reduce((s2, x) => s2 + x.v, 0), detail: vals.map((x) => x.v).join(", "), nat: null, kind: "check" });
      } else abGen = { how: "array", vals: [15, 14, 13, 12, 10, 8].map((v) => ({ v, detail: "" })), assign: ABIL.map(([k]) => k) };
      open.add("abilities");
      render(true);
      return;
    }
    if (act === "abcancel") { abGen = null; render(true); return; }
    if (act === "abuse" && abGen) {
      const g = abGen;
      store.mutate((d) => { const ab = charOf(d).abilities; g.vals.forEach((x, i) => { ab[g.assign[i]] = x.v; }); });
      abGen = null;
      render(true);
      return;
    }
    if (act.startsWith("eq")) { equipAct(act, b); return; }
    if (act.startsWith("s0")) { s0Act(act, b); return; }
    if (act === "skill") {
      const k = b.dataset.k;
      store.mutate((d) => {
        const ch = charOf(d), s = ch.skills, r = grantedSkills(ch)[k] || 0;
        s[k] = r ? ((s[k] || 0) >= 2 ? 0 : 2) : ((s[k] || 0) + 1) % 3;   // a skill the race gives goes straight to expertise, then back
        if (!s[k]) delete s[k];
      });
    } else if (act === "ds") {
      const k = b.dataset.k, i = Number(b.dataset.i);
      store.mutate((d) => { const cb = charOf(d).combat; cb[k] = cb[k] > i ? i : i + 1; });
    } else if (act === "addatk") {
      store.mutate((d) => { charOf(d).attacks.push({ id: uid(), name: "", bonus: "", damage: "" }); });
    } else if (act === "delatk") {
      const id = b.closest("[data-id]").dataset.id;
      store.mutate((d) => { const c = charOf(d); c.attacks = c.attacks.filter((a) => a.id !== id); });
    } else if (hp && (act === "dmg" || act === "heal" || act === "sethp")) {
      hpAction(act);
    }
  });

  /* Session 0 requests */
  function s0Act(act, b) {
    if (act === "s0pick") {
      pickItem?.((item) => { s0Draft.item = item; s0Msg = `${item.name} attached.`; open.add("s0"); render(true); });
      return;
    }
    if (act === "s0unpick") { s0Draft.item = null; render(true); return; }
    if (act === "s0del") {
      const id = b.closest("[data-rid]")?.dataset.rid;
      store.mutate((d) => { const ch = charOf(d); ch.requests = (ch.requests || []).filter((q) => q.id !== id); });
      s0Msg = "Withdrawn.";
      render(true);
      return;
    }
    if (act === "s0send") {
      if (stageNow() !== "s0") return;
      const text = s0Draft.text.trim();
      if (!text && !s0Draft.item) { s0Msg = s0Draft.kind === "item" ? "Pick an item or describe it first." : "Write your request first."; render(true); root.querySelector('[data-s0="text"]')?.focus(); return; }
      const q = { id: uid().replace(/[^A-Za-z0-9]/g, "").slice(0, 16), kind: s0Draft.kind, text, status: "pending", note: "", t: Date.now() };
      if (s0Draft.kind === "item" && s0Draft.item) q.item = s0Draft.item;
      store.mutate((d) => { const ch = charOf(d); ch.requests = [...(ch.requests || []), q]; });
      s0Draft = { kind: s0Draft.kind, text: "", item: null };
      s0Msg = "Sent. Your DM sees it in their campaign settings.";
      open.add("s0");
      render(true);
    }
  }

  /* the Equipment section's buttons */
  function equipAct(act, b) {
    const id = b.closest("[data-iid]")?.dataset.iid;
    if (act === "eqlib") { equipment?.openLibrary?.(); return; }
    if (act === "eqopen") { if (openItems.has(id)) openItems.delete(id); else openItems.add(id); render(true); return; }
    if (act === "eqown") {
      const inp = root.querySelector('[data-f="eqname"]'), name = String(inp?.value || "").trim().slice(0, 60);
      if (!name) { inp?.focus(); return; }
      const it = { id: uid(), name, qty: 1 };
      eqMsg = `${name} added.`;
      store.mutate((d) => { addOwnItem(charOf(d), it); });
      open.add("equip");
      render(true);
      root.querySelector('[data-f="eqname"]')?.focus();
      return;
    }
    if (!id) return;
    eqMsg = "";
    if (act === "eqq") {
      const dlt = Number(b.dataset.d) || 0;
      store.mutate((d) => { const it = (charOf(d).items || []).find((x) => x.id === id); if (it) it.qty = Math.max(1, Math.min(9999, (Number(it.qty) || 1) + dlt)); }, { delay: 300 });   // (no key: each tap counts)
    } else if (act === "eqdel") {
      store.mutate((d) => { removeOwnItem(charOf(d), id); });
    }
  }
  root.addEventListener("keydown", (e) => {   // Enter in "Or type an item" adds it
    if (e.key === "Enter" && e.target.matches?.('[data-f="eqname"]')) { e.preventDefault(); equipAct("eqown", e.target); }
  });

  async function hpAction(act) {
    const h = hp.get();
    const amt = Math.abs(parseInt(root.querySelector('[data-f="hpamt"]')?.value)) || 0;
    let nextHp = h.hp, nextMax = null, text = "";
    if (act === "sethp") {
      const cur = parseInt(root.querySelector('[data-f="hpset"]').value);
      const mx = parseInt(root.querySelector('[data-f="hpmax"]').value);
      if (Number.isFinite(cur)) nextHp = Math.max(0, cur);
      if (Number.isFinite(mx)) nextMax = Math.max(1, mx);
    } else if (amt) {
      const base = h.hp ?? h.maxHp ?? 0;
      if (act === "dmg") {
        const temp = charOf(store.view).combat.tempHp;
        const soak = Math.min(temp, amt);
        if (soak) store.mutate((d) => { charOf(d).combat.tempHp = Math.max(0, charOf(d).combat.tempHp - soak); });
        nextHp = Math.max(0, base - (amt - soak));
        text = soak ? `${soak} absorbed by temp HP. ` : "";
      } else {
        nextHp = h.maxHp != null ? Math.min(h.maxHp, base + amt) : base + amt;
      }
    } else return;
    if (nextHp == null) nextHp = 0;
    hpMsg = text + (await hp.set(nextHp, nextMax));
    refresh();
  }

  function refresh() {
    const el = root.querySelector("[data-hp]");
    if (!el || !hp || (el.contains(el.ownerDocument.activeElement) && el.ownerDocument.activeElement.matches(TYPING))) return;
    const tmp = document.createElement("div");
    tmp.innerHTML = hpHTML();
    const fresh = tmp.firstElementChild;
    const wasOpen = el.querySelector(".hpset")?.open;
    el.replaceWith(fresh);
    if (wasOpen) fresh.querySelector(".hpset").open = true;
  }

  /* ----- the portrait and the character document ----- */
  let picUrl = "", picFor = "";
  async function showPortrait() {   // (after each draw: the picture, for the version the sheet says)
    const img = root.querySelector("[data-picimg]"), v = charOf(store.view).info.portrait;
    if (!img || !portrait || !v) return;
    if (picFor !== v) {
      picFor = v;
      try { const blob = await portrait.load(); if (picUrl) URL.revokeObjectURL(picUrl); picUrl = blob ? URL.createObjectURL(blob) : ""; } catch { picUrl = ""; }
    }
    const now = root.querySelector("[data-picimg]");
    if (now && picUrl && now.src !== picUrl) now.src = picUrl;
  }
  root.addEventListener("change", async (e) => {
    if (!e.target.matches?.("[data-picfile]") || !portrait) return;
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      tell("Uploading your portrait…");
      await portrait.save(await shrinkPortrait(f));
      store.mutate((d) => { charOf(d).info.portrait = String(Date.now()); });
      open.add("story");
      render(true);
      tell("Portrait saved.");
    } catch (err) { tell(err.message || "The portrait didn't upload."); }
  });
  async function removePortrait() {
    if (!portrait || !confirm("Remove this portrait?")) return;
    try {
      await portrait.remove();
      store.mutate((d) => { charOf(d).info.portrait = ""; });
      render(true);
      tell("Portrait removed.");
    } catch (err) { tell(err.message || "That didn't work."); }
  }
  function characterDoc() {
    const c = charOf(store.view), eff = effAbilities(c), lvl = totalLevel(c) || Number(c.info.level) || 1;
    const hpNow = hp?.get?.() || {};
    const w = openCharacterDoc(async () => {
      let pic = "";
      if (portrait && c.info.portrait) { try { const b = await portrait.load(); if (b) pic = await blobToDataUrl(b); } catch { /* no picture, then */ } }
      return {
        who: { name: (typeof name === "function" ? name() : name) || "", level: lvl, race: raceView(c)?.name || c.info.race, classes: whoText(c), background: c.info.background, alignment: c.info.alignment, player: c.info.player },
        c, portrait: pic,
        facts: { abilities: eff, ac: acOf(c).ac, maxHp: hpNow.maxHp ?? c.combat.maxHp ?? "", speed: c.combat.speed, prof: profBonus(lvl), passive: passiveOf(c),
          feats: (c.feats || []).map((f) => (f.fid === "custom" ? f.name : featById(f.fid)?.name)).filter(Boolean),
          gear: (c.gear || []).map((g) => g.name).filter(Boolean) },
      };
    });
    if (!w) tell("The document didn't open. Allow pop-ups for this site, then try again.");
  }
  store.subscribe(() => { queueMicrotask(showPortrait); });

  /* The step-by-step character creation (creator.js): it fills in this sheet when it's finished. */
  function openGuide() {
    openCreator({ doc: root.ownerDocument, store, charOf, hpPlan, name: () => (typeof name === "function" ? name() : name) || "",
      onDone: (msg) => { open.add("abilities"); open.add("skills"); open.add("feats"); render(true); tell(msg); } });
  }

  render(true);
  showPortrait();
  return { refresh, redraw: () => render(), openGuide };
}
