/* The item library: the SRD 5.1 equipment and magic items shipped with the app (weapons, armor, shields, spellcasting foci, tools,
   potions, adventuring gear, rings, wands, staffs, wondrous items, mounts) and, for a DM, every item in the inventories of all the
   campaigns on their account. Search, filter by kind and rarity, preview, and add a copy. It works like the monster library.
   A DM adds to any column of the Inventory tab; a player adds to their own character's equipment, before they join a campaign. */
import { esc, call, getAccount, uid } from "./common.js";
import { WEAPONS, weaponById, gearSummary, armorById } from "./gear.js";
import { RARITIES, rarityName, priceText, DESC_MAX, COINS } from "./npcgear.js";

let data = null;
export const loadItems = () => (data ||= fetch("/srd-items.json")
  .then((r) => { if (!r.ok) throw new Error("The item list couldn't be loaded."); return r.json(); })
  .then((d) => ({ credit: String(d.credit || ""), items: Array.isArray(d.items) ? d.items : [] }))
  .catch((e) => { data = null; throw e; }));

export const CATS = [["", "Everything"], ["weapon", "Weapons"], ["armor", "Armor"], ["shield", "Shields"], ["focus", "Spellcasting foci"],
  ["tool", "Tools and instruments"], ["potion", "Potions"], ["gear", "Adventuring gear"], ["magic", "Rings, wands, staffs and wondrous items"], ["mount", "Mounts and vehicles"]];
/* Types, for the type filter: kinds of weapon (by the standard weapon an item is made from), of armor, and of things worn. */
export const TYPE_GROUPS = [
  ["Weapons", [["dagger", "Daggers"], ["sword", "Swords"], ["axe", "Axes"], ["blunt", "Hammers, maces and clubs"], ["polearm", "Spears, staffs and polearms"], ["bow", "Bows"], ["crossbow", "Crossbows"], ["other", "Other weapons (whips, slings, darts…)"]]],
  ["Armor", [["light", "Light armor"], ["medium", "Medium armor"], ["heavy", "Heavy armor"], ["shield", "Shields"]]],
  ["Worn and carried", [["boots", "Boots"], ["cloak", "Cloaks and mantles"], ["hands", "Gloves, gauntlets and bracers"], ["belt", "Belts"], ["head", "Helms, hats and circlets"], ["neck", "Amulets, necklaces and brooches"], ["ring", "Rings"], ["instrument", "Musical instruments"]]],
];
export const WTYPES = [["", "Any type"], ...TYPE_GROUPS.flatMap(([, l]) => l)];
const WTYPE_OF = { dagger: "dagger", shortsword: "sword", longsword: "sword", greatsword: "sword", rapier: "sword", scimitar: "sword", handaxe: "axe", battleaxe: "axe", greataxe: "axe",
  club: "blunt", greatclub: "blunt", lighthammer: "blunt", mace: "blunt", maul: "blunt", morningstar: "blunt", warhammer: "blunt", flail: "blunt", warpick: "blunt",
  quarterstaff: "polearm", spear: "polearm", javelin: "polearm", glaive: "polearm", halberd: "polearm", lance: "polearm", pike: "polearm", trident: "polearm",
  shortbow: "bow", longbow: "bow", lightcrossbow: "crossbow", heavycrossbow: "crossbow", handcrossbow: "crossbow" };
const WORN = [["boots", /\bboots?\b/i], ["cloak", /\b(cloak|cape)\b|mantle\b/i], ["hands", /\b(gloves?|gauntlets?|bracers?)\b/i], ["belt", /\bbelt\b/i],
  ["head", /\b(helm|hat|circlet|headband|crown|diadem)\b/i], ["neck", /\b(amulet|necklace|periapt|medallion|brooch|pendant|scarab)\b/i], ["ring", /^ring\b|\bring of\b/i],
  ["instrument", /\b(lute|lyre|harp|drum|flute|horn of|bagpipes|dulcimer|shawm|viol|pipes of|pan flute)\b|^horn$/i]];
/* The types an item can be: its own weapon's or armor's, or every one it can be made from ("Weapon, +1": any of them). */
function wtypesOf(e, all) {
  if (e.cat === "shield" || e.gear?.kind === "shield") return ["shield"];
  if (e.gear?.kind === "focus" && e.gear.base === "instrument") return ["instrument"];
  if (e.grp === "Musical Instrument") return ["instrument"];
  if (e.cat === "armor") {
    const ch = e.pick ? pickChoices(e, all) : null;
    const bases = ch ? ch.map((c) => all.find((x) => x.id === c.id)) : [e.armor?.base ? e : all.find((x) => x.id === e.armorBase)];
    return [...new Set(bases.map((x) => x?.armor?.type).filter(Boolean))];
  }
  if (e.cat === "weapon" || e.gear?.kind === "weapon") {
    const ch = e.pick ? pickChoices(e, all) : null;
    if (ch) return [...new Set(ch.map((c) => WTYPE_OF[c.id] || "other"))];
    if (e.gear?.base) return [WTYPE_OF[e.gear.base] || "other"];
    if (/\bsword|blade\b/i.test(e.name)) return ["sword"];
    if (/\bbow\b/i.test(e.name)) return ["bow"];
    return ["other"];
  }
  return WORN.filter(([, re]) => re.test(e.name)).map(([k]) => k);
}
const RARS = [["", "Any rarity"], ["none", "Not magic"], ["magic", "Any magic item"], ...RARITIES.filter(([k]) => k)];

/* ---------- making an inventory item from a library entry ---------- */
/* "Weapon (any sword)", "Armor (medium or heavy)": what the item can be made from */
const SWORDS = ["longsword", "shortsword", "greatsword", "rapier", "scimitar"], AXES = ["handaxe", "battleaxe", "greataxe"];
const WPICK = { any: WEAPONS.map((w) => w.id), sword: SWORDS, slashsword: ["longsword", "greatsword", "scimitar"], axe: AXES, axesword: [...AXES, ...SWORDS] };
const ATYPES = ["light", "medium", "heavy"];
const baseArmors = (all) => all.filter((x) => x.cat === "armor" && x.armor?.base).sort((a, b) => ATYPES.indexOf(a.armor.type) - ATYPES.indexOf(b.armor.type) || a.armor.base - b.armor.base);
export function pickChoices(e, all) {
  if (!e?.pick) return null;
  if (e.cat === "weapon") return (WPICK[e.pick] || WPICK.any).map((id) => ({ id, name: weaponById(id)?.name || id }));
  return baseArmors(all).filter((a) => e.pick === "any" || (a.armor.type !== "light" && !(e.pick === "mhnohide" && a.id === "hide-armor"))).map((a) => ({ id: a.id, name: a.name }));
}
const PREFER = ["longsword", "battleaxe", "chain-mail", "breastplate"];
export const defaultPick = (choices) => (choices?.length ? PREFER.find((p) => choices.some((c) => c.id === p)) || choices[0].id : "");

/* "AC 17 (with its +1) · heavy armor · Strength 13 · disadvantage on Stealth" */
function armorLine(a, magic, mithral) {
  const x = a.armor, dex = x.dex === "full" ? " + Dex modifier" : x.dex === "max2" ? " + Dex modifier (max 2)" : "";
  return [`AC ${x.base + magic}${dex}${magic ? ` (with its +${magic})` : ""}`, `${x.type} armor`, !mithral && x.str ? `Strength ${x.str}` : "", !mithral && x.stealth ? "disadvantage on Stealth" : ""].filter(Boolean).join(" · ");
}
const clampQty = (n) => Math.max(1, Math.min(999, Math.round(Number(n)) || 1));

/* A new inventory item from a library entry. o: { pick (the weapon or armor it's made from), qty, price, coin } */
export function itemFromEntry(e, o = {}, all = []) {
  const it = { id: uid(), name: e.name, qty: clampQty(o.qty) };
  const bundle = /(\d+) in a bundle/.exec(e.stats || "");
  if (bundle) it.name = `${e.name}s (${bundle[1]})`;   // "Arrows (20)": one item is the bundle the price buys
  const choices = pickChoices(e, all), pick = choices ? (choices.some((c) => c.id === o.pick) ? o.pick : defaultPick(choices)) : "";
  const base = pick ? choices.find((c) => c.id === pick) : null;
  if (base) {
    const plus = /^(?:Weapon|Armor), \+(\d)$/.exec(e.name);
    it.name = plus ? `+${plus[1]} ${base.name}` : `${e.name} (${base.name})`;
  }
  let note = String(e.note || "");
  const armorBase = e.cat === "armor" && (pick || e.armorBase) ? all.find((x) => x.id === (pick || e.armorBase)) : null;
  if (armorBase?.armor) note = `${armorBase.name}: ${armorLine(armorBase, Number(e.armor?.magic) || 0, e.id === "m-mithral-armor")}.\n\n${note}`;
  // what its stats line says that the description doesn't (its weight, a mount's speed)
  const low = note.toLowerCase();
  const more = String(e.stats || "").split(" · ").filter((p) => p && !/in a bundle$/.test(p) && !low.includes(p.toLowerCase().replace(/\.$/, "")));
  if (more.length) note = [note.trim(), more.map((p) => (/^\d[\d.,]*\s*lb\.$/.test(p) ? `Weight: ${p}` : p[0].toUpperCase() + p.slice(1))).join(" · ")].filter(Boolean).join("\n\n");
  if (note.trim()) it.note = note.trim().slice(0, DESC_MAX);
  const armorId = e.cat === "armor" ? pick || e.armorBase || (e.armor?.base ? e.id : "") : "";
  if (armorById(armorId)) it.gear = { kind: "armor", base: armorId, magic: Number(e.armor?.magic) || 0, name: it.name.slice(0, 60), ...(e.id === "m-mithral-armor" ? { light: true } : {}) };   // (its AC counts on the sheet)
  if (e.gear) {
    const g = JSON.parse(JSON.stringify(e.gear));
    if (pick && g.kind === "weapon") g.base = pick;
    g.name = it.name.slice(0, 60);
    it.gear = g;
  }
  if (e.rarity) it.rarity = e.rarity;
  if (e.attune) it.attune = true;
  const price = o.price !== undefined && o.price !== null && o.price !== "" ? Math.max(0, Math.round(Number(o.price) || 0)) : Number(e.price) || 0;
  if (price > 0) { it.price = price; it.coin = COINS.includes(o.coin) ? o.coin : COINS.includes(e.coin) ? e.coin : "gp"; }
  return it;
}
/* A copy of an item from one of the DM's campaigns. */
function copyItem(src, o = {}) {
  const it = JSON.parse(JSON.stringify(src));
  it.id = uid();
  it.qty = clampQty(o.qty);
  delete it.use;
  if (o.price !== undefined && o.price !== null && o.price !== "") {
    const p = Math.max(0, Math.round(Number(o.price) || 0));
    if (p) { it.price = p; it.coin = COINS.includes(o.coin) ? o.coin : "gp"; } else { delete it.price; delete it.coin; }
  }
  return it;
}

/* ---------- showing ---------- */
/* A description as HTML: paragraphs, and "| a | b |" rows as a table. */
export function descHTML(text) {
  return String(text || "").split(/\n{2,}/).map((para) => {
    const lines = para.split("\n");
    if (lines.length > 1 && lines.every((l) => l.trim().startsWith("|"))) {
      const rows = lines.map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
      return `<table class="iptable"><thead><tr>${rows[0].map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    }
    return `<p>${esc(para).replace(/\n/g, "<br>")}</p>`;
  }).join("");
}
const rarityBits = (x) => [x.rarity ? `<span class="rar ${esc(x.rarity)}">${esc(rarityName(x.rarity))}</span>` : "", x.attune ? "requires attunement" : ""].filter(Boolean).join(" · ");
/* The few words on a library row: "Martial melee weapon · 1d8 slashing · 15 gp" */
function brief(x, made) {
  const g = made?.gear;
  const what = g?.kind === "weapon" ? (g.base || g.dice ? gearSummary(g).split(" · ")[0] : "") : g ? gearSummary(g) : x.armor?.base ? `AC ${x.armor.base}${x.armor.dex === "full" ? " + Dex" : x.armor.dex === "max2" ? " + Dex (max 2)" : ""}` : "";
  return [x.grp ? esc(x.grp) : "", rarityBits(x), what ? esc(what) : "", x.price ? esc(priceText(x.price, x.coin)) : ""].filter(Boolean).join(" · ");
}

/* ---------- the dialog ----------
   o: { doc, room, who: "dm" | "char", pin (the DM's, to take items out of the homebrew library),
        room: a campaign's code: its DM's homebrew library is a tab (players pick from it in Session 0),
        targets: () => [{ id, name, kind }]   (the DM's inventory columns; kind "npc" / "enemy" can have things equipped),
        target: the column to start on,
        onAdd(item, { target, use, pay }) -> what to say (or throws an Error to show),
        pick: true to choose one item for something else (a Session 0 request): no paying, the button says Pick, and it closes } */
export function openItemLibrary(o) {
  const doc = o.doc || document, dm = o.who === "dm";
  const dlg = doc.createElement("dialog");
  dlg.className = "mondlg itemdlg";
  doc.body.appendChild(dlg);
  let tab = "srd", q = "", cat = "", rar = "", wtype = "", list = [], all = [], open = "", note = "", credit = "", target = o.target || "";
  const targets = () => (dm ? o.targets?.() || [] : []);
  if (dm && !targets().some((t) => t.id === target)) target = targets()[0]?.id || "";
  const kindOf = (id) => targets().find((t) => t.id === id)?.kind || "";
  const npcTarget = () => ["npc", "enemy"].includes(kindOf(target));

  dlg.innerHTML = `<div class="monhead"><h2>Item library</h2><button type="button" class="btn small" data-close>Close</button></div>
    ${dm || o.room ? `<div class="seg" role="group" aria-label="Library"><button type="button" data-tab="srd" aria-pressed="true">Item compendium (SRD 5.1)</button>${dm ? '<button type="button" data-tab="mine" aria-pressed="false">From your campaigns</button>' : ""}${o.room ? `<button type="button" data-tab="hb" aria-pressed="false">${dm ? "Homebrew library" : "Your DM's homebrew"}</button>` : ""}</div>` : ""}
    <div class="monfilters">
      <input type="search" data-iq placeholder="Search by name or kind" aria-label="Search items">
      <select data-icat aria-label="Kind of item">${CATS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select>
      <select data-irar aria-label="Rarity">${RARS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select>
      <select data-iwt aria-label="Type"><option value="">Any type</option>${TYPE_GROUPS.map(([g, l]) => `<optgroup label="${g}">${l.map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</optgroup>`).join("")}</select>
    </div>
    ${dm ? `<label class="cf itarget"><span>Add to</span><select data-target aria-label="Add to which inventory">${targets().map((t) => `<option value="${esc(t.id)}" ${t.id === target ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>`
      : o.pick ? `<p class="hint">Pick the item you want to ask your DM for.</p>` : `<p class="hint">Adds to this character's equipment. Weapons, shields and foci go under Weapons and attacks too.</p>`}
    <p class="hint" data-inote role="status"></p><p class="msg ok" data-idone role="status"></p>
    <ul class="monlist" data-il></ul><p class="hint moncredit" data-icredit></p>`;
  const $ = (s) => dlg.querySelector(s);

  async function load() {
    $("[data-inote]").textContent = "Loading…";
    open = "";
    try {
      const d = await loadItems();
      all = d.items;
      if (tab === "srd") { list = all.map((e) => ({ e, from: "" })); credit = d.credit; note = ""; }
      else if (tab === "hb") {   // items players made that the DM approved, and anything the DM put there
        credit = "";
        const r = await call(`hblib/${o.room}`);
        list = (r.items || []).map((x) => ({ e: x, from: [x.by ? `made by ${x.by}` : "", x.from].filter(Boolean).join(", "), own: true, hb: true }));
        note = list.length ? "" : !r.account ? "Only campaigns on a DM account have a homebrew library."
          : dm ? "Nothing here yet. Approving a player's homebrew weapon, shield or focus adds it, and so does “Add to the homebrew library” on any item." : "Your DM hasn't added any homebrew items yet.";
      } else {
        credit = "";
        const acct = getAccount();
        if (!acct?.token) { list = []; note = "Sign in to your DM account on the home page to see the items from all your campaigns here."; }
        else {
          const r = await call("account/items", { acct: acct.token });
          list = (r.items || []).map((x) => ({ e: x.item, from: `${x.campaignName}${x.campaign === o.room ? " (this campaign)" : ""}${x.owner ? `, ${x.owner}` : ""}`, own: true }));
          note = list.length ? (r.truncated ? "Your campaigns hold a lot of items: only the first ones are shown." : "") : "No items in your campaigns yet.";
        }
      }
    } catch (err) { list = []; note = err.message || "That couldn't be loaded."; }
    $("[data-icat]").hidden = tab !== "srd";   // (items from campaigns and homebrew don't say what kind they are)
    draw();
  }
  const keyOf = (i) => `k${i}`;
  const hitAt = (key) => list[Number(String(key).slice(1))];
  function draw() {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = [];
    list.forEach((h, i) => {
      const e = h.e;
      if (tab === "srd" && cat && e.cat !== cat) return;
      if (wtype && !wtypesOf(e, all).includes(wtype)) return;
      if (rar === "none" ? e.rarity : rar === "magic" ? !e.rarity : rar && e.rarity !== rar) return;
      const made = e.pick && !h.own ? (pickChoices(e, all) || []).map((c) => c.name).join(" ") : "";   // ("bow" finds "Weapon, +1": it can be a longbow)
      const hay = `${e.name} ${e.grp || ""} ${rarityName(e.rarity)} ${e.stats || ""} ${h.from} ${h.own && e.gear ? gearSummary(e.gear) : ""} ${e.gear?.base || ""} ${made}`.toLowerCase();
      if (words.some((w) => !hay.includes(w))) return;
      hits.push(i);
    });
    if (tab !== "srd") hits.sort((a, b) => list[a].e.name.localeCompare(list[b].e.name));
    const shown = hits.slice(0, 200);
    $("[data-inote]").textContent = note || `${hits.length} ${hits.length === 1 ? "item" : "items"}${hits.length > shown.length ? `, showing the first ${shown.length}: search to narrow it down` : ""}.`;
    $("[data-il]").innerHTML = shown.map((i) => {
      const { e, from, own } = list[i], key = keyOf(i), needsPick = !own && !!e.pick;
      return `<li data-key="${key}"><div class="monrow"><button type="button" class="monname" data-prev aria-expanded="${open === key}">${esc(e.name)}</button>
        <small>${own ? [rarityBits(e), e.gear ? esc(gearSummary(e.gear)) : "", e.price ? esc(priceText(e.price, e.coin)) : "", esc(from)].filter(Boolean).join(" · ") : brief(e, e.gear ? itemFromEntry(e, {}, all) : null)}</small>
        ${dm && list[i].hb ? '<button type="button" class="btn small ghost danger" data-hbdel title="Take it out of the homebrew library">Remove</button>' : ""}
        <button type="button" class="btn small ${needsPick ? "" : "primary"}" data-add>${needsPick ? "Choose…" : o.pick ? "Pick" : "Add"}</button></div>
        ${open === key ? previewHTML(list[i]) : ""}</li>`;
    }).join("");
    $("[data-icredit]").textContent = credit;
  }
  function previewHTML(h) {
    const { e, own } = h, choices = own ? null : pickChoices(e, all), made = own ? e : itemFromEntry(e, {}, all);
    const price = Number(e.price) || 0, coin = e.coin || "gp";
    const kind = choices ? (e.cat === "weapon" ? "Which weapon" : "Which armor") : "";
    return `<div class="monprev itemprev" data-ip>
      <p class="ipmeta">${[e.grp ? esc(e.grp) : "", rarityBits(e)].filter(Boolean).join(" · ")}</p>
      <p class="ipstats" data-ipstats>${made.gear ? esc(gearSummary(made.gear)) : ""}</p>
      <div class="ipdesc" data-ipdesc>${descHTML(made.note)}</div>
      <div class="ipform">
        ${choices ? `<label class="cf"><span>${kind}</span><select data-pick>${choices.map((x) => `<option value="${esc(x.id)}" ${x.id === defaultPick(choices) ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>` : ""}
        <label class="cf iqty"><span>How many</span><input type="number" data-qty min="1" max="999" value="1" inputmode="numeric"></label>
        ${dm ? `<label class="cf"><span>Price or value (each)</span><span class="pricebox"><input type="number" data-price min="0" step="1" value="${price || ""}" placeholder="none" inputmode="numeric"><select data-coin aria-label="Coin">${COINS.map((k) => `<option ${k === coin ? "selected" : ""}>${k}</option>`).join("")}</select></span></label>
          <label class="check" data-usebox ${npcTarget() ? "" : "hidden"}><input type="checkbox" data-use ${kindOf(target) === "enemy" ? "checked" : ""}> Equipped (wielding or wearing it)</label>` : ""}
        ${!dm && !o.pick && price ? `<label class="check"><input type="checkbox" data-pay> Pay ${esc(priceText(price, coin))} each from my coins</label>` : ""}
        <button type="button" class="btn small primary" data-addfull>${o.pick ? "Pick" : "Add"}</button>
      </div>
      <p class="msg bad" data-ierr role="alert"></p>
    </div>`;
  }

  let doneTimer;
  async function add(li, full) {
    const h = hitAt(li.dataset.key);
    if (!h) return;
    const ip = full ? li.querySelector("[data-ip]") : null, val = (s) => ip?.querySelector(s);
    const opts = { qty: val("[data-qty]")?.value || 1, pick: val("[data-pick]")?.value, price: val("[data-price]") ? val("[data-price]").value : undefined, coin: val("[data-coin]")?.value };
    const item = h.own ? copyItem(h.e, opts) : itemFromEntry(h.e, opts, all);
    const use = val("[data-use]") ? !!val("[data-use]").checked : kindOf(target) === "enemy";   // (a quick add: an enemy uses what it's given, an NPC keeps it)
    const err = li.querySelector("[data-ierr]");
    if (err) err.textContent = "";
    try {
      const said = await o.onAdd(item, { target, use, pay: !!val("[data-pay]")?.checked });
      if (o.pick) { dlg.close(); return; }
      const btn = full ? val("[data-addfull]") : li.querySelector("[data-add]");
      if (btn) { const was = btn.textContent; btn.textContent = "Added ✓"; setTimeout(() => { if (btn.isConnected) btn.textContent = was; }, 1400); }
      $("[data-idone]").textContent = said || `${item.name} added.`;
      clearTimeout(doneTimer); doneTimer = setTimeout(() => { $("[data-idone]").textContent = ""; }, 5000);
    } catch (e) {
      if (err) err.textContent = e.message || "That couldn't be added.";
      else { $("[data-idone]").textContent = ""; $("[data-inote]").textContent = e.message || "That couldn't be added."; }
    }
  }

  dlg.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) { dlg.close(); return; }
    const t = e.target.closest("[data-tab]");
    if (t) { tab = t.dataset.tab; dlg.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-pressed", b === t)); load(); return; }
    const li = e.target.closest("[data-key]");
    if (!li) return;
    const key = li.dataset.key, h = hitAt(key);
    if (!h) return;
    if (e.target.closest("[data-prev]")) { open = open === key ? "" : key; draw(); return; }
    if (e.target.closest("[data-hbdel]")) {
      if (!confirm(`Take ${h.e.name} out of the homebrew library? Copies already given out stay.`)) return;
      call(`hblib/${o.room}/${h.e.id}`, { method: "DELETE", pin: o.pin }).then(load).catch((err) => { $("[data-inote]").textContent = err.message; });
      return;
    }
    if (e.target.closest("[data-addfull]")) { add(li, true); return; }
    if (e.target.closest("[data-add]")) {
      if (!h.own && h.e.pick) { open = key; draw(); dlg.querySelector(`[data-key="${key}"] [data-pick]`)?.focus(); return; }   // (choose the weapon or armor first)
      add(li, false);
    }
  });
  dlg.addEventListener("change", (e) => {
    if (e.target.matches("[data-pick]")) {   // the preview follows the weapon or armor chosen
      const li = e.target.closest("[data-key]"), h = li && hitAt(li.dataset.key);
      if (!h) return;
      const made = itemFromEntry(h.e, { pick: e.target.value }, all);
      li.querySelector("[data-ipstats]").textContent = made.gear ? gearSummary(made.gear) : "";
      li.querySelector("[data-ipdesc]").innerHTML = descHTML(made.note);
    }
    if (e.target.matches("[data-target]")) {
      target = e.target.value;
      const box = dlg.querySelector("[data-usebox]");
      if (box) { box.hidden = !npcTarget(); box.querySelector("input").checked = kindOf(target) === "enemy"; }
    }
  });
  $("[data-iq]").addEventListener("input", (e) => { q = e.target.value; draw(); });
  $("[data-icat]").addEventListener("change", (e) => { cat = e.target.value; open = ""; draw(); });
  $("[data-irar]").addEventListener("change", (e) => { rar = e.target.value; open = ""; draw(); });
  $("[data-iwt]").addEventListener("change", (e) => { wtype = e.target.value; open = ""; draw(); });
  dlg.addEventListener("close", () => dlg.remove());
  dlg.showModal();
  load();
  return dlg;
}
