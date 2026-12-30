/* Items in and out of the Inventory tab, as files.
   A file holds { format: "dm-table-items", version: 1, items: [ ...item ] }; a bare item, or a list of them, works too. Reading is
   forgiving, so a file written by hand still comes in: "description" for the item's description, "rarity": "Very rare",
   "attunement": true, "price": "50 gp", a power's "recharge": "long rest" and "dormant": true (the players don't see it until the
   DM reveals it), and "dmNote" for something only the DM sees (it goes into the item's story, hidden from the players).
   Every item comes in as a new one, with its own id and its powers' uses full, and can be edited like any other. */
import { uid } from "./common.js";
import { cleanItem, RARITIES, COINS } from "./npcgear.js";

export const ITEM_FORMAT = "dm-table-items";
export const ITEMS_PER_FILE = 100;

const rarityOf = (v) => { const t = String(v ?? "").toLowerCase().replace(/[^a-z]/g, ""); return RARITIES.some(([k]) => k && k === t) ? t : ""; };
const perOf = (v) => { const t = String(v ?? "").toLowerCase(); return /dawn|day/.test(t) ? "dawn" : /short/.test(t) ? "short" : /long/.test(t) ? "long" : ""; };
/* "price": 50 with "coin": "sp", or "price": "50 gp" */
function priceOf(raw) {
  const m = /^\s*([\d,]+(?:\.\d+)?)\s*([a-z]{2})?\s*$/i.exec(String(raw.price ?? raw.value ?? ""));
  if (!m) return { price: 0 };
  const coin = String(m[2] || raw.coin || "gp").toLowerCase();
  return { price: Math.round(Number(m[1].replace(/,/g, ""))), coin: COINS.includes(coin) ? coin : "gp" };
}

/* One item from whatever was in the file. Returns null if it has no name. */
export function itemFrom(raw) {
  if (!raw || typeof raw !== "object" || !String(raw.name ?? "").trim()) return null;
  const powers = (Array.isArray(raw.powers) ? raw.powers : []).filter((p) => p && typeof p === "object")
    .map((p) => ({ name: p.name, text: p.text ?? p.description ?? p.desc ?? "", uses: p.uses, per: perOf(p.per ?? p.recharge), hidden: !!(p.hidden ?? p.dormant), id: uid() }));
  const story = Array.isArray(raw.hist) ? raw.hist : Array.isArray(raw.story) ? raw.story : [];
  const hist = story.filter((h) => h && typeof h === "object").map((h) => ({ ...h, id: uid(), t: Number(h.t) || Date.now() }));
  const dmNote = String(raw.dmNote ?? raw.dmNotes ?? "").trim();
  if (dmNote) hist.push({ id: uid(), t: Date.now(), title: "For the DM", text: dmNote, hidden: true });
  let gear = null;
  if (raw.gear && typeof raw.gear === "object") { const { id, from, hb, ...g } = raw.gear; gear = { ...g, name: g.name || raw.name }; }   // (the copy gets its own link to a sheet, and no homebrew decision)
  const it = cleanItem({ name: raw.name, qty: raw.qty ?? raw.quantity, note: raw.note ?? raw.description ?? raw.desc ?? raw.text ?? "", gear,
    rarity: rarityOf(raw.rarity), attune: !!(raw.attune ?? raw.attunement ?? raw.requiresAttunement), ...priceOf(raw), powers, hist, id: uid() });
  return it;
}

/* The items in a file's text: { items, skipped }. Throws if it isn't an item file at all. */
export function readItemFile(text) {
  let data;
  try { data = JSON.parse(String(text || "").replace(/^\uFEFF/, "")); } catch { throw new Error("That file isn't an item file (it should be a .json file, like the ones Download makes)."); }
  if (data && typeof data === "object" && !Array.isArray(data) && Array.isArray(data.creatures)) throw new Error("That's a stat block file: upload it in the NPCs & Enemies tab.");
  const raws = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : data && typeof data === "object" ? [data] : [];
  const items = [];
  let skipped = 0;
  for (const r of raws.slice(0, ITEMS_PER_FILE)) { const it = itemFrom(r); if (it) items.push(it); else skipped++; }
  skipped += Math.max(0, raws.length - ITEMS_PER_FILE);
  if (!items.length) throw new Error("No items in that file (each needs at least a name).");
  return { items, skipped };
}

/* A file for one item or several: to keep, share, or bring into another campaign. (Dormant powers and the DM's story entries go too:
   it's the DM's file.) */
export function itemFileText(items) {
  const strip = (it) => { const { id, use, held, ...rest } = it; if (rest.gear) { const { id: gid, from, hb, ...g } = rest.gear; rest.gear = g; } return rest; };
  return JSON.stringify({ format: ITEM_FORMAT, version: 1, items: items.map(strip) }, null, 2);
}
export function downloadItems(doc, items, name) {
  const blob = new Blob([itemFileText(items)], { type: "application/json" });
  const a = doc.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${String(name || "items").replace(/[^\w\- ]+/g, "").trim() || "items"}.json`;
  doc.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
