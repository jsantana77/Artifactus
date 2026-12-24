/* Lycanthropy: a curse the DM puts on a player character. It lives on the character sheet (char.lyc), so every place that
   works numbers out from a sheet (the sheet itself, the DM's overview, the server's attacks) sees it. Only the DM can add,
   change or lift it, and only the DM changes the character's form; the player always sees it on their sheet.

   char.lyc: {
     on, name ("Werewolf lycanthropy"), kind ("werewolf" ... or "custom"), src (the creature it came from), alignment,
     form: the id of the form the character is in now ("h" is always their own humanoid form),
     forms:   [{ id, name, size (squares; 0 keeps the token's size), speed ("40 ft"; "" keeps theirs), ac (bonus), speak, gear, img }],
     abil:    { str: 15 }   the score becomes this if it isn't already higher
     defense: "Immune: bludgeoning, piercing, and slashing from nonmagical attacks that aren't silvered"  (the stat block wording)
     traits:  [{ id, name, text, forms: [form ids] (empty: every form) }]
     attacks: [{ id, name, forms, dice ("1d8"), type, abil ("str" | "dex" | "best"), extra: "4d6 necrotic", curse (a bite that
                passes the curse on), save: { ability, from, text } (a save the target makes on a hit) }]
     notes, t (when it was given) }
   The five lycanthropes of the 5e rules are ready-made below (the numbers from the System Reference Document 5.1, in our own words);
   a curse can also be built from any creature in the DM's library and then changed as the DM likes. */

export const ABILS = ["str", "dex", "con", "int", "wis", "cha"];
const ABIL_WORD = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
export const SIZES = [[0, "Their own size"], [0.5, "Tiny"], [1, "Small or Medium"], [2, "Large"], [3, "Huge"]];
export const SILVER = "Immune: bludgeoning, piercing, and slashing from nonmagical attacks that aren't silvered";
const modOf = (n) => Math.floor(((Number.isFinite(Number(n)) ? Number(n) : 10) - 10) / 2);
const profOf = (level) => 2 + Math.floor((Math.min(20, Math.max(1, Number(level) || 1)) - 1) / 4);
const rid = () => Math.random().toString(36).slice(2, 9);
const str = (v, n) => String(v ?? "").slice(0, n);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const sg = (n) => (n >= 0 ? "+" : "−") + Math.abs(n);

/* ---------- the five lycanthropes ---------- */
const H = (name = "Humanoid") => ({ id: "h", name, size: 0, speed: "", ac: 0, speak: true, gear: true, img: 0 });
const KEEN = (what) => ({ id: "keen", name: `Keen ${what}`, text: `Advantage on Wisdom (Perception) checks that rely on ${what === "Smell" ? "smell" : "hearing or smell"}.`, forms: [] });
export const PRESETS = {
  werewolf: {
    name: "Werewolf lycanthropy", alignment: "chaotic evil", abil: { str: 15 },
    forms: [H(), { id: "y", name: "Hybrid", size: 0, speed: "", ac: 1, speak: true, gear: true, img: 0 }, { id: "b", name: "Wolf", size: 0, speed: "40 ft", ac: 1, speak: false, gear: false, img: 0 }],
    traits: [KEEN("Hearing and Smell")],
    attacks: [
      { id: "bite", name: "Bite", forms: ["y", "b"], dice: "1d8", type: "piercing", abil: "str", extra: "", curse: true, save: null },
      { id: "claws", name: "Claws", forms: ["y"], dice: "2d4", type: "slashing", abil: "str", extra: "", curse: false, save: null },
    ],
  },
  wererat: {
    name: "Wererat lycanthropy", alignment: "lawful evil", abil: { dex: 15 },
    forms: [H(), { id: "y", name: "Hybrid", size: 0, speed: "", ac: 0, speak: true, gear: true, img: 0 }, { id: "b", name: "Giant rat", size: 0, speed: "", ac: 0, speak: false, gear: false, img: 0 }],
    traits: [KEEN("Smell"), { id: "dark", name: "Darkvision", text: "In rat form: you see in dim light within 60 feet as if it were bright light, and in darkness as if it were dim light.", forms: ["b"] }],
    attacks: [{ id: "bite", name: "Bite", forms: ["y", "b"], dice: "1d4", type: "piercing", abil: "best", extra: "", curse: true, save: null }],
  },
  werebear: {
    name: "Werebear lycanthropy", alignment: "neutral good", abil: { str: 19 },
    forms: [H(), { id: "y", name: "Hybrid", size: 2, speed: "40 ft, climb 30 ft", ac: 1, speak: true, gear: true, img: 0 }, { id: "b", name: "Bear", size: 2, speed: "40 ft, climb 30 ft", ac: 1, speak: false, gear: false, img: 0 }],
    traits: [KEEN("Smell")],
    attacks: [
      { id: "bite", name: "Bite", forms: ["y", "b"], dice: "2d10", type: "piercing", abil: "str", extra: "", curse: true, save: null },
      { id: "claw", name: "Claw", forms: ["y", "b"], dice: "2d8", type: "slashing", abil: "str", extra: "", curse: false, save: null },
    ],
  },
  wereboar: {
    name: "Wereboar lycanthropy", alignment: "neutral evil", abil: { str: 17 },
    forms: [H(), { id: "y", name: "Hybrid", size: 0, speed: "", ac: 1, speak: true, gear: true, img: 0 }, { id: "b", name: "Boar", size: 0, speed: "40 ft", ac: 1, speak: false, gear: false, img: 0 }],
    traits: [
      { id: "charge", name: "Charge", text: "Move at least 15 feet straight toward a target and then hit it with your tusks on the same turn: it takes an extra 2d6 slashing damage, and a creature must make a DC {dc:str} Strength saving throw or be knocked prone.", forms: ["y", "b"] },
      { id: "relentless", name: "Relentless", text: "When 14 damage or less would drop you to 0 hit points, you drop to 1 hit point instead. Once you do, you can't again until you finish a short or long rest.", forms: [] },
    ],
    attacks: [{ id: "tusks", name: "Tusks", forms: ["y", "b"], dice: "2d6", type: "slashing", abil: "str", extra: "", curse: true, save: null }],
  },
  weretiger: {
    name: "Weretiger lycanthropy", alignment: "neutral", abil: { str: 17 },
    forms: [H(), { id: "y", name: "Hybrid", size: 0, speed: "", ac: 0, speak: true, gear: true, img: 0 }, { id: "b", name: "Tiger", size: 2, speed: "40 ft", ac: 0, speak: false, gear: false, img: 0 }],
    traits: [KEEN("Hearing and Smell"), { id: "dark", name: "Darkvision", text: "You see in dim light within 60 feet as if it were bright light, and in darkness as if it were dim light.", forms: [] },
      { id: "pounce", name: "Pounce", text: "Move at least 15 feet straight toward a creature and then hit it with a claw attack on the same turn: it must make a DC {dc:str} Strength saving throw or be knocked prone. If it's prone, you can make one bite attack against it as a bonus action.", forms: ["y", "b"] }],
    attacks: [
      { id: "bite", name: "Bite", forms: ["y", "b"], dice: "1d10", type: "piercing", abil: "best", extra: "", curse: true, save: null },
      { id: "claw", name: "Claw", forms: ["y", "b"], dice: "1d8", type: "slashing", abil: "best", extra: "", curse: false, save: null },
    ],
  },
};
export const PRESET_LIST = [["werewolf", "Werewolf"], ["wererat", "Wererat"], ["werebear", "Werebear"], ["wereboar", "Wereboar"], ["weretiger", "Weretiger"]];

export function presetCurse(kind) {
  const p = PRESETS[kind];
  if (!p) return null;
  return cleanLyc({ on: true, kind, ...JSON.parse(JSON.stringify(p)), defense: SILVER, form: "h", t: Date.now() });
}

/* ---------- building one from a creature in the library (the Loup Garou, say) ---------- */
const SIZE_WORDS = { tiny: 0.5, small: 1, medium: 1, large: 2, huge: 3, gargantuan: 4 };
const NATURAL = /\b(bite|claws?|tusks?|gore|horns?|hooves|hoof|talons?|tail|slam|sting|beak|tentacles?|fangs?|antlers?|ram)\b/i;
const titled = (s) => String(s || "").trim().replace(/^\w/, (ch) => ch.toUpperCase());

export function curseFromCreature(cr) {
  if (!cr) return null;
  const nm = String(cr.name || "Creature").replace(/,.*$/, "").trim();
  const preset = Object.keys(PRESETS).find((k) => nm.toLowerCase().startsWith(k));
  if (preset) return { ...presetCurse(preset), src: nm };
  const shape = (cr.features || []).find((f) => /shapechanger|change shape|polymorph/i.test(`${f.name} ${f.text}`) && /hybrid|form/i.test(f.text || ""));
  const st = shape?.text || "";
  // "polymorphs into a Large wolf-humanoid hybrid or into a Large dire wolf, or back into its true form"
  const hy = st.match(/into an? (?:(tiny|small|medium|large|huge|gargantuan) )?([\w' -]+?) hybrid/i);
  const be = st.match(/or into an? (?:(tiny|small|medium|large|huge|gargantuan) )?([\w' -]+?)(?:,|\.| or back)/i);
  const speedFor = (word) => {   // "30 ft., 40 ft. in hybrid form, 50 ft. in dire wolf form"
    const m = String(cr.speed || "").match(new RegExp(`(\\d+) ?ft\\.? in ${word.replace(/[^\w ]/g, ".")} form`, "i"));
    return m ? `${m[1]} ft` : "";
  };
  const beastName = be ? titled(be[2].replace(/\bform\b/i, "").trim()) : "Beast";
  const forms = [H(), { id: "y", name: "Hybrid", size: hy?.[1] ? SIZE_WORDS[hy[1].toLowerCase()] : 0, speed: speedFor("hybrid"), ac: 0, speak: true, gear: true, img: 0 }];
  if (be) forms.push({ id: "b", name: beastName, size: be[1] ? SIZE_WORDS[be[1].toLowerCase()] : 0, speed: speedFor(be[2].trim()), ac: 0, speak: false, gear: false, img: 0 });
  for (const f of forms) if (f.size === 1) f.size = 0;   // (Medium: the character's own token size)
  const formsIn = (label) => {   // "(Dire Wolf or Hybrid Form Only)" -> ["b", "y"]
    const m = String(label || "").match(/\(([^)]*?)\s*forms?\s*only\)/i);
    if (!m) return [];
    const words = m[1].toLowerCase();
    return forms.filter((f) => (f.id === "h" ? /humanoid|true/.test(words) : f.id === "y" ? /hybrid/.test(words) : words.includes(f.name.toLowerCase()) || /beast|animal/.test(words))).map((f) => f.id);
  };
  const plain = (name) => String(name || "").replace(/\s*\([^)]*\)\s*/g, " ").trim();
  const who = new RegExp(`\\b(the|a) ${nm.replace(/[^\w ]/g, ".")}\\b`, "gi");
  const traits = (cr.features || []).filter((f) => f.type === "trait" && f !== shape && !/legendary resistance|shapechanger|change shape/i.test(f.name))
    .slice(0, 12).map((f) => ({ id: rid(), name: plain(f.name), text: str(String(f.text || "").replace(who, "the character").replace(/(^|[.!?]\s+)the character/g, "$1The character"), 600), forms: formsIn(f.name) }));
  const sense = String(cr.senses || "").split(",").map((s) => s.trim()).filter((s) => s && !/passive/i.test(s)).join(", ");
  if (sense) traits.unshift({ id: "senses", name: "Senses", text: `${titled(sense).replace(/\.+$/, "")}.`, forms: [] });
  const attacks = (cr.attacks || []).filter((a) => {
    const fs = formsIn(a.name);
    if (fs.length) return fs.some((id) => id !== "h");
    return NATURAL.test(a.name);
  }).slice(0, 8).map((a) => {
    const parts = (a.damage || []).filter((d) => d && d.dice);
    const first = parts[0] || { dice: "1d6", type: "piercing" };
    const txt = `${a.notes || ""} ${a.save?.onSave || ""}`;
    const curse = /lycanthropy|cursed/i.test(txt);
    const save = !curse && a.save?.ability ? { ability: a.save.ability, from: a.save.ability === "con" ? "con" : "str", text: str(String(a.save.onSave || "").replace(/^on a failure,?\s*/i, ""), 120) } : null;
    let fs = formsIn(a.name);
    if (!fs.length) fs = forms.filter((f) => f.id !== "h").map((f) => f.id);
    return { id: rid(), name: plain(a.name), forms: fs, dice: String(first.dice).replace(/\s*[+-]\s*\d+\s*$/, "") || "1d6", type: first.type || "piercing", abil: "str",
      extra: parts.slice(1).map((p) => `${p.dice} ${p.type}`.trim()).join(" + "), curse, save };
  });
  const ab = Number(cr.abilities?.str) || 0;
  return cleanLyc({ on: true, kind: "custom", name: `${nm} lycanthropy`, src: nm, alignment: String(cr.kind || "").split(",")[1]?.trim() || "",
    abil: ab > 10 ? { str: ab } : {}, defense: String(cr.resist || ""), forms, traits, attacks, form: "h", t: Date.now() });
}

/* ---------- cleaning (the server keeps only this) ---------- */
const cleanForms = (list) => (Array.isArray(list) ? list : []).slice(0, 4);
export function cleanLyc(x) {
  if (!x || typeof x !== "object" || !x.on) return null;
  const forms = cleanForms(x.forms).map((f, i) => ({
    id: i === 0 ? "h" : String(f?.id || "").replace(/[^a-z0-9]/gi, "").slice(0, 6) || `f${i}`,
    name: str(f?.name, 30).trim() || (i === 0 ? "Humanoid" : `Form ${i}`),
    size: [0, 0.5, 1, 2, 3, 4].includes(Number(f?.size)) ? Number(f.size) : 0,
    speed: str(f?.speed, 40).trim(),
    ac: Math.max(-5, Math.min(10, Math.round(Number(f?.ac)) || 0)),
    speak: i === 0 ? true : f?.speak !== false,
    gear: i === 0 ? true : f?.gear !== false,
    img: Math.max(0, Math.round(Number(f?.img)) || 0),
  }));
  if (!forms.length) forms.push(H());
  const ids = new Set(forms.map((f) => f.id));
  const fl = (v) => (Array.isArray(v) ? v : []).map(String).filter((id) => ids.has(id)).slice(0, 4);
  const abil = {};
  for (const k of ABILS) { const n = Math.round(Number(x.abil?.[k])); if (Number.isFinite(n) && n >= 3 && n <= 30) abil[k] = n; }
  return {
    on: true, kind: str(x.kind, 20), name: str(x.name, 60).trim() || "Lycanthropy", src: str(x.src, 60), alignment: str(x.alignment, 40),
    form: ids.has(x.form) ? x.form : "h", forms, abil, defense: str(x.defense, 300),
    traits: (Array.isArray(x.traits) ? x.traits : []).slice(0, 12).map((t) => ({ id: String(t?.id || rid()).replace(/[^a-z0-9]/gi, "").slice(0, 10) || rid(), name: str(t?.name, 50).trim(), text: str(t?.text, 600), forms: fl(t?.forms) })).filter((t) => t.name || t.text),
    attacks: (Array.isArray(x.attacks) ? x.attacks : []).slice(0, 8).map((a) => ({
      id: String(a?.id || rid()).replace(/[^a-z0-9]/gi, "").slice(0, 10) || rid(), name: str(a?.name, 40).trim() || "Natural attack", forms: fl(a?.forms),
      dice: /^\d{0,2}d\d{1,3}$/i.test(String(a?.dice || "").trim()) ? String(a.dice).trim().toLowerCase() : "1d6",
      type: str(a?.type, 20).trim().toLowerCase() || "piercing", abil: ["str", "dex", "best"].includes(a?.abil) ? a.abil : "str",
      extra: str(a?.extra, 60).trim(), curse: !!a?.curse,
      save: a?.save && ABILS.includes(a.save.ability) ? { ability: a.save.ability, from: ABILS.includes(a.save.from) ? a.save.from : "str", text: str(a.save.text, 120) } : null,
    })),
    notes: str(x.notes, 1500), t: Math.max(0, Math.round(Number(x.t)) || 0),
  };
}

/* ---------- what it does to a character ---------- */
export const lycOf = (c) => (c?.lyc && c.lyc.on ? c.lyc : null);
export function formOf(c) {
  const L = lycOf(c);
  if (!L) return null;
  return L.forms.find((f) => f.id === L.form) || L.forms[0];
}
export const inForm = (L, ids) => !ids?.length || ids.includes(L.form);
const formNames = (L, ids) => (!ids?.length ? "" : ids.map((id) => L.forms.find((f) => f.id === id)?.name).filter(Boolean).join(" or "));
/* Ability scores: the curse's score when it's higher than the character's own (in every form). */
export function lycFloors(c) { return lycOf(c)?.abil || {}; }
/* Armor class: the bonus of the form they're in (a werewolf's +1 in wolf or hybrid form). */
export function lycAc(c) { const f = formOf(c); return f && f.ac ? { ac: f.ac, from: `${f.name} form` } : { ac: 0, from: "" }; }
/* Speed: the form's own, if it has one. */
export function lycSpeed(c) { const f = formOf(c); return f && f.speed ? f.speed : ""; }
/* Can they use weapons and talk in the form they're in? */
export function lycLimits(c) { const f = formOf(c); return { gear: !f || f.gear !== false, speak: !f || f.speak !== false, form: f?.name || "" }; }
/* Damage they shrug off: { resist, immune } (plain types, as the stat-block wording says) and nonmagical: the types they ignore
   unless the attack is magical or silvered. */
export function lycDefense(c) {
  const L = lycOf(c), out = { resist: [], immune: [], nonmagical: [], text: "" };
  if (!L) return out;
  out.text = L.defense;
  for (const seg of String(L.defense || "").split(";")) {
    const [label, rest = ""] = seg.split(":");
    const key = /resist/i.test(label) ? "resist" : /^\s*immun/i.test(label) && !/condition/i.test(label) ? "immune" : "";
    if (!key) continue;
    const cond = /nonmagical|silvered|adamantine/i.test(rest);
    for (const part of rest.split(/,|\band\b/)) {
      const w = part.trim().toLowerCase().replace(/ damage$/, "").split(/\s+/)[0];
      if (!["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"].includes(w)) continue;
      if (cond && ["bludgeoning", "piercing", "slashing"].includes(w)) { if (key === "immune") out.nonmagical.push(w); }
      else out[key].push(w);
    }
  }
  return out;
}
/* A trait's text with its numbers filled in: {dc:str} becomes 8 + proficiency + that ability's modifier. */
export function traitText(t, ab, level) {
  return String(t.text || "").replace(/\{dc:(str|dex|con|int|wis|cha)\}/g, (_, k) => String(8 + profOf(level) + modOf(ab?.[k])));
}
/* The natural attacks, worked out with the character's scores (ab: their scores with every bonus) and level:
   [{ id ("ly" + its id, for the sheet and the server), name, usable (in the form they're in), forms (the words), abil, bonus,
      bonusText, damage (what's rolled: "1d8+3 piercing + ..."), shown, parts, save: { ability, dc, onSave } | null }] */
export function lycAttacks(c, ab, level) {
  const L = lycOf(c);
  if (!L) return [];
  const P = profOf(level ?? c?.info?.level);
  return L.attacks.map((a) => {
    const k = a.abil === "best" ? (modOf(ab?.dex) > modOf(ab?.str) ? "dex" : "str") : a.abil;
    const m = modOf(ab?.[k]), bonus = m + P;
    const main = `${a.dice}${m ? (m > 0 ? `+${m}` : `${m}`) : ""}`;
    const parts = [{ dice: main, type: a.type }, ...String(a.extra || "").split("+").map((s) => s.trim()).map((s) => { const mm = s.match(/^(\d*d\d+(?:\s*[+-]\s*\d+)?)\s*([a-z]*)/i); return mm ? { dice: mm[1].replace(/\s+/g, ""), type: (mm[2] || a.type).toLowerCase() } : null; }).filter(Boolean)];
    const damage = parts.map((p) => `${p.dice} ${p.type}`).join(" + ");
    const shown = parts.map((p) => `${p.dice.replace(/\+/g, " + ").replace(/(\d)-(\d)/g, "$1 − $2")} ${p.type}`).join(" + ");
    const save = a.curse ? { ability: "con", dc: 8 + P + modOf(ab?.con), onSave: `Humanoids only: on a failure, cursed with ${L.name.replace(/\s*lycanthropy$/i, "").toLowerCase()} lycanthropy` }
      : a.save ? { ability: a.save.ability, dc: 8 + P + modOf(ab?.[a.save.from]), onSave: a.save.text ? `on a failure, ${a.save.text}` : "" } : null;
    return { id: `ly${a.id}`, name: a.name, usable: inForm(L, a.forms), forms: formNames(L, a.forms), abil: k, bonus, bonusText: sg(bonus), damage, shown, parts, save, curse: a.curse };
  });
}

/* ---------- on the sheet ---------- */
/* The curse's card: what it does, the form they're in, and the natural attacks with their buttons. ab: the character's scores
   (every bonus included). dm: the DM's copy, with the form buttons and Edit and Lift. onUse: attacks can be used on a target. */
export function lycSheetHTML(c, ab, { dm = false, onUse = false } = {}) {
  const L = lycOf(c);
  if (!L) return dm ? `<p class="hint">No curses. Lycanthropy changes a character's scores, armor class, speed and attacks, and lets you change their form (and their token).</p>
    <div class="atkbtns"><button type="button" class="btn small" data-act="lycadd">Curse with lycanthropy…</button></div>` : "";
  const f = formOf(c), lv = c?.info?.level, def = lycDefense(c);
  const floors = Object.entries(L.abil).map(([k, v]) => `${ABIL_WORD[k]} ${v}${(Number(c.abilities?.[k]) || 10) < v ? "" : ` (${dm ? "theirs" : "yours"} is already as high)`}`);
  const formBtns = L.forms.map((x) => dm ? `<button type="button" class="btn small ${x.id === L.form ? "primary" : ""}" data-act="lycform" data-f="${esc(x.id)}" aria-pressed="${x.id === L.form}">${esc(x.name)}</button>`
    : `<span class="lycchip ${x.id === L.form ? "on" : ""}">${esc(x.name)}</span>`).join("");
  const facts = [
    floors.length ? `<li><b>${floors.map(esc).join(", ")}</b> <small>(if ${dm ? "their" : "your"} own score is lower)</small></li>` : "",
    def.text ? `<li>${esc(def.text)}</li>` : "",
    ...L.forms.filter((x) => x.id !== "h").map((x) => {
      const bits = [x.size ? `${SIZES.find((s) => s[0] === x.size)?.[1] || ""} size` : "", x.speed ? `speed ${x.speed}` : "", x.ac ? `${sg(x.ac)} armor class` : "", x.speak ? "" : "can't speak", x.gear ? "" : "can't use weapons or gear"].filter(Boolean);
      return bits.length ? `<li><b>${esc(x.name)} form:</b> ${esc(bits.join(", "))}</li>` : "";
    }),
    L.alignment ? `<li>Embracing the curse turns ${dm ? "them" : "you"} ${esc(L.alignment)}.</li>` : "",
  ].filter(Boolean).join("");
  const traits = L.traits.map((t) => {
    const on = inForm(L, t.forms);
    return `<li class="${on ? "" : "lycoff"}"><b>${esc(t.name)}</b>${t.forms.length ? ` <small>(${esc(formNames(L, t.forms))} form)</small>` : ""}. ${esc(traitText(t, ab, lv))}</li>`;
  }).join("");
  const atks = lycAttacks(c, ab, lv).map((a) => `<div class="gearrow lycatk" data-lid="${esc(a.id)}">
      <div class="gname"><b>${esc(a.name)}</b><small>${a.forms ? `${esc(a.forms)} form only` : "every form"}${a.curse ? " · passes on the curse" : ""}</small></div>
      <div class="gnums"><b>${esc(a.bonusText)}</b> to hit · <b>${esc(a.shown)}</b>${a.save ? ` <small>· DC ${a.save.dc} ${ABIL_WORD[a.save.ability]} save${a.curse ? " (humanoids: the curse)" : a.save.onSave ? ` (${esc(a.save.onSave.replace(/^on a failure, /, ""))})` : ""}</small>` : ""}</div>
      <div class="atkbtns"><button class="rollbtn" type="button" data-act="latk"${a.usable ? "" : " disabled"}>Attack</button><button class="rollbtn" type="button" data-act="ldmg"${a.usable ? "" : " disabled"}>Damage</button>
        ${onUse ? `<button class="rollbtn use" type="button" data-act="luse" title="Choose who to attack, and the dice roll themselves"${a.usable ? "" : " disabled"}>On a target…</button>` : ""}</div></div>`).join("");
  return `<div class="lycbox">
    <p class="lycnow">${esc(L.name)}${L.src ? ` <small>(from ${esc(L.src)})</small>` : ""}: <b>${esc(f.name)}${f.id === "h" ? "" : " form"}</b></p>
    <div class="lycforms" role="group" aria-label="Form">${formBtns}</div>
    ${dm ? '<p class="hint">Only you change their form. Their token changes with it (its picture and size, if you set them).</p>' : '<p class="hint">Your DM decides when you change form.</p>'}
    ${f.id !== "h" && (!f.speak || !f.gear) ? `<p class="lycwarn">In ${esc(f.name.toLowerCase())} form: ${[f.speak ? "" : "you can't speak (no spells with spoken components)", f.gear ? "" : "your weapons, armor and gear don't change with you, so you can't use them"].filter(Boolean).join("; ")}.</p>` : ""}
    <ul class="lycfacts">${facts}</ul>
    ${traits ? `<h4 class="gh">Traits</h4><ul class="lyctraits">${traits}</ul>` : ""}
    ${atks ? `<h4 class="gh">Natural attacks <small>(you're proficient with them)</small></h4><div class="gearlist">${atks}</div>` : ""}
    ${L.notes ? `<p class="lycnote">${esc(L.notes)}</p>` : ""}
    ${dm ? '<div class="atkbtns"><button type="button" class="btn small" data-act="lycedit">Edit the curse…</button><button type="button" class="btn small ghost" data-act="lycoff">Lift the curse</button></div>' : ""}
  </div>`;
}
