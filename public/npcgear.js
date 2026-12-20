/* What NPCs and enemies carry, and buying and selling.
   Every token can have an inventory (the table state's inv[token id]), the same as the players. On an NPC or an enemy, an item
   marked as equipped (item.use) counts on its stat block: a weapon becomes one of its attacks (worked out from the creature's own
   ability scores and challenge rating), a shield adds to its armor class, a magic focus to its spell attacks (and save DCs if it
   says so). Everything it carries is listed as equipment, and is loot when it falls. In an NPC's shop, the items that aren't
   equipped are for sale.
   Nothing here touches a page: the server uses the same file, so the numbers it rolls are the numbers the cards show.

   An item: { id, name, qty, note (its description), gear? (gear.js), rarity?, attune?, price?, coin?, use? } */
import { weaponOf, gearSummary, cleanGear } from "./gear.js";

export const RARITIES = [["", "No rarity"], ["common", "Common"], ["uncommon", "Uncommon"], ["rare", "Rare"], ["veryrare", "Very rare"], ["legendary", "Legendary"], ["artifact", "Artifact"]];
export const rarityName = (r) => (r ? RARITIES.find(([k]) => k === r)?.[1] || "" : "");
/* The campaign's limit on how rare the items a character brings can be (rules.itemCap: "" = no limit). Rarer ones wait for the DM. */
export const RARITY_ORDER = ["common", "uncommon", "rare", "veryrare", "legendary", "artifact"];
export const overCap = (it, cap) => !!cap && RARITY_ORDER.includes(cap) && RARITY_ORDER.indexOf(it?.rarity) > RARITY_ORDER.indexOf(cap);
export const COINS = ["cp", "sp", "ep", "gp", "pp"];
export const COIN_CP = { cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000 };
export const DESC_MAX = 6000;   // (room for the item library's longer descriptions)
export const ITEMS_MAX = 60;    // a character's own equipment, before a campaign

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const modOf = (s) => Math.floor(((Number(s) || 10) - 10) / 2);
/* The proficiency bonus for a challenge rating ("1/4" counts as a quarter). No rating: +2. */
export function profByCr(cr) {
  const t = String(cr ?? "").trim(), m = /^(\d+)\s*\/\s*(\d+)$/.exec(t);
  const v = m ? (Number(m[2]) ? Number(m[1]) / Number(m[2]) : NaN) : t ? Number(t) : NaN;
  if (!Number.isFinite(v)) return 2;
  return v >= 29 ? 9 : v >= 25 ? 8 : v >= 21 ? 7 : v >= 17 ? 6 : v >= 13 ? 5 : v >= 9 ? 4 : v >= 5 ? 3 : 2;
}
const withBonus = (dice, b) => (b ? `${dice}${b > 0 ? "+" : "-"}${Math.abs(b)}` : dice);

/* ---------- what an NPC or enemy fights with ---------- */
/* Equipped: it's wielding or wearing it (only items on an NPC's or enemy's inventory use this). */
export const isEquipped = (it) => !!it && it.use === true;
const usable = (items) => (Array.isArray(items) ? items : []).filter((it) => it && typeof it === "object" && isEquipped(it) && it.gear);

/* A weapon in a creature's hands, as a stat block attack: its own Strength or Dexterity (the better for a finesse weapon, Dexterity
   for a ranged one), proficiency from its challenge rating, then the weapon's magic bonus, extra damage and other bonuses. */
export function creatureWeaponAttack(cr, it) {
  const g = it.gear, w = weaponOf(g), ab = cr?.abilities || {}, P = profByCr(cr?.cr);
  const finesse = w.props.includes("finesse"), thrown = w.props.includes("thrown");
  const abil = g.abil || (w.type === "ranged" && !thrown ? "dex" : finesse ? (modOf(ab.dex) > modOf(ab.str) ? "dex" : "str") : w.type === "ranged" ? "dex" : "str");
  const m = modOf(ab[abil]), magic = Number(g.magic) || 0;
  const bonus = m + (g.prof !== false ? P : 0) + magic + (Number(g.atkMisc) || 0);
  const db = m + magic + (Number(g.dmgMisc) || 0);
  const damage = [{ dice: withBonus(w.dice, db), type: w.dtype }, ...(g.extra || []).map((e) => ({ dice: e.dice, type: e.type }))];
  const reachFt = w.props.includes("reach") ? 10 : 5;
  const kind = w.type === "ranged" ? "ranged" : thrown ? "either" : "melee";
  const reach = w.type === "ranged" ? `range ${w.range || "80/320"} ft.` : thrown ? `reach ${reachFt} ft. or range ${w.range || "20/60"} ft.` : `reach ${reachFt} ft.`;
  const notes = w.props.includes("versatile") && w.vers ? `Or ${withBonus(w.vers, db)} ${w.dtype} damage with two hands.` : "";
  return { id: `inv${String(it.id || "").replace(/[^A-Za-z0-9]/g, "")}`.slice(0, 24), name: String(it.name || g.name || "Weapon").slice(0, 60), kind, bonus, reach, damage, save: null, notes, fromItem: it.id, abil };
}
/* The best equipped shield: { bonus, name } or null. (A shield's own "equipped" switch counts too.) */
export function bestShield(items) {
  let best = null;
  for (const it of usable(items)) {
    if (it.gear.kind !== "shield" || it.gear.equipped === false) continue;
    const v = 2 + (Number(it.gear.magic) || 0);
    if (!best || v > best.bonus) best = { bonus: v, name: it.name || it.gear.name || "Shield" };
  }
  return best;
}
export const shieldBonus = (items) => bestShield(items)?.bonus || 0;
function bestFocus(items) {
  let best = null;
  for (const it of usable(items)) {
    const g = it.gear;
    if (g.kind !== "focus" || g.equipped === false || !(Number(g.magic) > 0)) continue;
    if (!best || g.magic > best.magic) best = { magic: Number(g.magic), dc: !!g.focusDc, name: it.name || g.name };
  }
  return best;
}
/* Stats for a token with no stat block linked: ability scores of 10 and proficiency +2, so its weapons still have numbers. */
export function plainStats(e) {
  return { id: "", type: e?.type === "npc" ? "npc" : "enemy", name: e?.name || "", kind: "", ac: e?.ac != null && e.ac !== "" ? String(e.ac) : "", hp: Number(e?.maxHp) || 0, hpNote: "", speed: "",
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, saves: "", skills: "", resist: "", senses: "", languages: "", cr: "",
    traits: "", actions: "", extra: "", notes: "", attacks: [], features: [], spellcasting: null, plain: true };
}
/* Does this inventory give a token anything to fight with? */
export const hasGearAttacks = (items) => usable(items).some((it) => it.gear.kind === "weapon");

/* The creature as its token has it: equipped weapons first among its attacks, an equipped shield on its armor class (gearAc), a
   magic focus on its spell attack and save DC, and everything it carries (gearItems). The library's stat block is left alone. */
export function withGear(cr, items) {
  if (!cr) return cr;
  const list = (Array.isArray(items) ? items : []).filter((it) => it && typeof it === "object");
  if (!list.length) return cr;
  const c = { ...cr, gearItems: list };
  const weapons = usable(list).filter((it) => it.gear.kind === "weapon").map((it) => creatureWeaponAttack(c, it));
  c.attacks = [...weapons, ...(Array.isArray(cr.attacks) ? cr.attacks : [])];
  const sh = bestShield(list);
  if (sh) { c.gearAc = sh.bonus; c.gearAcFrom = sh.name; }
  const fo = bestFocus(list), sc = cr.spellcasting;
  if (fo && sc) {
    c.spellcasting = { ...sc, atk: sc.atk != null ? Number(sc.atk) + fo.magic : sc.atk, dc: fo.dc && sc.dc != null ? Number(sc.dc) + fo.magic : sc.dc };
    c.gearFocus = { ...fo };
  }
  return c;
}
/* "15", "15 (natural armor)" -> 15, or null */
export const acNumber = (ac) => { const m = /^\s*(\d{1,2})\b/.exec(String(ac ?? "")); return m ? Number(m[1]) : null; };

/* The token's armor class line on a card: "18 (15 + 3 from Shield +1)". */
export function acText(c) {
  const base = acNumber(c?.ac);
  if (!c?.gearAc) return String(c?.ac ?? "");
  return base != null ? `${base + c.gearAc} (${String(c.ac).trim()} + ${c.gearAc} from ${c.gearAcFrom})` : `${String(c.ac ?? "").trim()} + ${c.gearAc} (${c.gearAcFrom})`;
}

/* ---------- cleaning (a character's own equipment is kept on their sheet: the server keeps only this) ---------- */
export function cleanItem(it) {
  if (!it || typeof it !== "object") return null;
  const name = String(it.name ?? "").trim().slice(0, 60);
  if (!name) return null;
  const out = { id: String(it.id ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 24) || Math.random().toString(36).slice(2, 10), name,
    qty: Math.max(1, Math.min(9999, Math.round(Number(it.qty)) || 1)) };
  const note = String(it.note ?? "").slice(0, DESC_MAX).trim();
  if (note) out.note = note;
  if (it.gear && typeof it.gear === "object") out.gear = cleanGear(it.gear);
  if (RARITIES.some(([k]) => k && k === it.rarity)) out.rarity = it.rarity;
  if (it.attune) out.attune = true;
  const p = Math.round(Number(it.price) || 0);
  if (p > 0) { out.price = Math.min(p, 9999999); out.coin = COINS.includes(it.coin) ? it.coin : "gp"; }
  const pw = cleanPowers(it.powers), hi = cleanHist(it.hist);
  if (pw.length) out.powers = pw;
  if (hi.length) out.hist = hi;
  return out;
}

/* ---------- items that grow: powers and a story ----------
   An item keeps its id when the DM evolves it (a smith awakens it, its dormant magic stirs), so a player's sheet follows it.
   powers: [{ id, name, text, uses (most per rest, 0 = no limit), per ("dawn" | "short" | "long" | ""), used, hidden }]
     a hidden power is dormant: the DM sees it, the players don't, until the DM reveals it.
   hist: [{ id, t, title, text, hidden }]: what happened to it, oldest first. */
export const POWER_PER = [["", "no limit"], ["dawn", "per dawn"], ["short", "per short rest"], ["long", "per long rest"]];
const pid = (v) => String(v ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 24) || Math.random().toString(36).slice(2, 10);
export function cleanPowers(list) {
  return (Array.isArray(list) ? list : []).slice(0, 8).filter((x) => x && String(x.name || "").trim()).map((x) => {
    const uses = Math.max(0, Math.min(20, Math.round(Number(x.uses)) || 0));
    const o = { id: pid(x.id), name: String(x.name).trim().slice(0, 60), text: String(x.text ?? "").slice(0, 800), uses, per: POWER_PER.some(([k]) => k === x.per) ? x.per : "" };
    if (uses) o.used = Math.max(0, Math.min(uses, Math.round(Number(x.used)) || 0));
    if (x.hidden) o.hidden = true;
    return o;
  });
}
export function cleanHist(list) {
  return (Array.isArray(list) ? list : []).slice(-20).filter((x) => x && (String(x.title || "").trim() || String(x.text || "").trim())).map((x) => {
    const o = { id: pid(x.id), t: Math.max(0, Math.round(Number(x.t)) || 0), title: String(x.title ?? "").trim().slice(0, 80), text: String(x.text ?? "").slice(0, 800) };
    if (String(x.what || "").trim()) o.what = String(x.what).trim().slice(0, 300);   // (what changed, worked out when it evolved)
    if (x.hidden) o.hidden = true;
    return o;
  });
}
/* What the players may see of an item: dormant powers and hidden history stay with the DM. */
export function itemForPlayers(it) {
  if (!it || typeof it !== "object" || !(it.powers || it.hist)) return it;
  const o = { ...it };
  if (Array.isArray(o.powers)) { o.powers = o.powers.filter((x) => x && !x.hidden); if (!o.powers.length) delete o.powers; }
  if (Array.isArray(o.hist)) { o.hist = o.hist.filter((x) => x && !x.hidden); if (!o.hist.length) delete o.hist; }
  return o;
}
const perText = (p) => (p.uses ? `${Math.max(0, p.uses - (p.used || 0))}/${p.uses} left${p.per ? ` ${POWER_PER.find(([k]) => k === p.per)[1]}` : ""}` : "");
/* Its powers and story, under an item (dm: dormant ones too, marked, with the DM's buttons). */
export function powersHTML(it, { dm = false } = {}) {
  const pw = (it?.powers || []).filter((x) => dm || !x.hidden), hi = (it?.hist || []).filter((x) => dm || !x.hidden);
  if (!pw.length && !hi.length) return "";
  const pRows = pw.map((x) => `<li class="ipower ${x.hidden ? "dormant" : ""}" data-pw="${esc(x.id)}"><b>✦ ${esc(x.name)}</b>${x.uses ? ` <small class="iuses">${esc(perText(x))}</small>` : ""}${x.hidden ? ' <small class="dormtag">dormant: players don\'t know</small>' : ""}
      ${x.text ? `<span class="ptext">${esc(x.text)}</span>` : ""}
      ${dm ? `<span class="pwbtns">${x.uses ? `<button type="button" class="btn small ghost" data-pwact="use" title="Mark one use">Use</button><button type="button" class="btn small ghost" data-pwact="restore" title="Back to full">Restore</button>` : ""}
        <button type="button" class="btn small ${x.hidden ? "primary" : "ghost"}" data-pwact="${x.hidden ? "reveal" : "hide"}">${x.hidden ? "Reveal it" : "Make dormant"}</button>
        <button type="button" class="btn small ghost danger" data-pwact="del">Remove</button></span>` : ""}</li>`).join("");
  const hRows = hi.map((x) => `<li class="ihist ${x.hidden ? "dormant" : ""}"><b>${esc(x.title || "Changed")}</b>${x.t ? ` <small>${new Date(x.t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</small>` : ""}${x.hidden ? ' <small class="dormtag">hidden</small>' : ""}${x.text ? `<span class="ptext">${esc(x.text)}</span>` : ""}${x.what ? `<small class="pwhat">${esc(x.what)}</small>` : ""}</li>`).join("");
  return `<div class="ipowers">${pw.length ? `<ul class="pwlist">${pRows}</ul>` : ""}${hi.length ? `<details class="istory"><summary>Its story (${hi.length})</summary><ul>${hRows}</ul></details>` : ""}</div>`;
}
export const cleanItemList = (list) => (Array.isArray(list) ? list : []).slice(0, ITEMS_MAX).map(cleanItem).filter(Boolean);
/* A character's own equipment (c.items, before a campaign): add an item, and its weapon, shield or focus goes under Weapons and
   attacks too (the same way a DM's item does), or take one away with its gear. Edits `c` in place; returns true if it changed. */
export function addOwnItem(c, it) {
  c.items = Array.isArray(c.items) ? c.items : [];
  if (!it?.id || c.items.some((x) => x.id === it.id)) return false;
  c.items.push(it);
  if (it.gear) {
    c.gear = Array.isArray(c.gear) ? c.gear : [];
    if (!c.gear.some((g) => g.from === it.id)) c.gear.push(cleanGear({ ...it.gear, id: `inv${String(it.id).replace(/[^A-Za-z0-9]/g, "")}`.slice(0, 24), from: it.id, name: it.name }));
  }
  return true;
}
export function removeOwnItem(c, id) {
  const i = (c.items || []).findIndex((x) => x.id === id);
  if (i < 0) return false;
  c.items.splice(i, 1);
  for (let k = (c.gear || []).length - 1; k >= 0; k--) if (c.gear[k].from === id) c.gear.splice(k, 1);
  return true;
}

/* ---------- prices and coins ---------- */
const cleanCoin = (c) => (COINS.includes(c) ? c : "gp");
export const priceOf = (it) => { const n = Math.round(Number(it?.price) || 0); return n > 0 ? { n, coin: cleanCoin(it.coin) } : null; };
export const priceText = (n, coin = "gp") => (Number(n) > 0 ? `${Math.round(Number(n)).toLocaleString("en-US")} ${cleanCoin(coin)}` : "");
export const coinsCp = (c) => COINS.reduce((s, k) => s + Math.max(0, Math.floor(Number(c?.[k]) || 0)) * COIN_CP[k], 0);
/* "34 gp, 5 sp", or "no coins" */
export function coinsText(c) {
  const bits = [...COINS].reverse().filter((k) => Number(c?.[k]) > 0).map((k) => `${Math.floor(Number(c[k])).toLocaleString("en-US")} ${k}`);
  return bits.length ? bits.join(", ") : "no coins";
}
/* Pay `amount` of `coin` out of `coins` the way a shopkeeper would: the price's own coin first, then smaller coins, then breaking a
   bigger coin (change comes back in the price's coin and smaller). Returns the new counts, or null if they don't have enough. */
export function payCoins(coins, amount, coin = "gp") {
  const c = {};
  for (const k of COINS) c[k] = Math.max(0, Math.floor(Number(coins?.[k]) || 0));
  coin = cleanCoin(coin);
  let owe = Math.round(Number(amount) || 0) * COIN_CP[coin];
  if (owe <= 0) return c;
  if (coinsCp(c) < owe) return null;
  const ci = COINS.indexOf(coin);
  const take = (k) => { const n = Math.min(c[k], Math.floor(owe / COIN_CP[k])); c[k] -= n; owe -= n * COIN_CP[k]; };
  take(coin);
  for (let i = ci - 1; i >= 0 && owe > 0; i--) take(COINS[i]);
  while (owe > 0) {
    let k = COINS.find((x) => c[x] > 0 && COIN_CP[x] >= owe);            // the smallest coin that covers what's left
    if (!k) k = [...COINS].reverse().find((x) => c[x] > 0);             // or the biggest there is, and keep going
    if (!k) return null;
    c[k] -= 1;
    if (COIN_CP[k] >= owe) {
      let change = COIN_CP[k] - owe;
      owe = 0;
      for (let i = Math.min(ci, COINS.indexOf(k) - 1); i >= 0; i--) { const v = COIN_CP[COINS[i]], n = Math.floor(change / v); c[COINS[i]] += n; change -= n * v; }
    } else owe -= COIN_CP[k];
  }
  return c;
}

/* ---------- showing an item ---------- */
export const rarityTag = (it) => (it?.rarity && rarityName(it.rarity) ? `<span class="rar ${esc(it.rarity)}">${esc(rarityName(it.rarity))}</span>` : "");
/* The small print under an item's name: rarity, attunement, its stats, its price. */
export function itemMetaHTML(it, { price = true } = {}) {
  const p = price ? priceOf(it) : null;
  return [rarityTag(it), it?.attune ? "<small>requires attunement</small>" : "", it?.gear ? `<small class="igear">${esc(gearSummary(it.gear))}</small>` : "", p ? `<small class="iprice">${esc(priceText(p.n, p.coin))}</small>` : ""].filter(Boolean).join(" ");
}
/* An item's description: all of it when it's short; otherwise its start, with More to open the rest (library items can run long). */
export function noteHTML(note, { cls = "inote", tag = "small", max = 220 } = {}) {
  const t = String(note || "").trim();
  if (!t) return "";
  if (t.length <= max) return `<${tag} class="${cls}">${esc(t)}</${tag}>`;
  const cut = t.slice(0, max).replace(/\s+\S*$/, "");
  return `<details class="${cls} imore"><summary><span class="tease">${esc(cut)}…</span> <span class="imlink">More</span><span class="imless">Less</span></summary><span class="ifull">${esc(t)}</span></details>`;
}
/* What a creature carries, for its stat card. */
export function equipmentHTML(items) {
  const list = (items || []).filter((it) => it && String(it.name || "").trim());
  if (!list.length) return "";
  return `<ul class="sc-equip">${list.map((it) => `<li><b>${esc(it.name)}</b>${Number(it.qty) > 1 ? ` ×${Number(it.qty)}` : ""}${isEquipped(it) ? ' <small class="eqtag">equipped</small>' : ""} ${itemMetaHTML(it)}${noteHTML(it.note, { cls: "sc-more", tag: "span", max: 160 })}</li>`).join("")}</ul>`;
}
