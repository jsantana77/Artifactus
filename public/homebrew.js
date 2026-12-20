/* Homebrew the DM approves: a player's own weapons, shields and foci (homebrew, or magic), a race of their own with its bonuses, a
   homebrew feat, a class or subclass typed in by hand, and asking to multiclass without the ability scores.

   An item carries hb = { status: "pending" | "approved" | "vetoed" | "changes", note, sig, t }. An approval is stamped with a
   fingerprint (sig) of the item's stats, so changing it afterwards sends it back to the DM. An item with no stamp is active: it
   was made while approvals were off. Nothing here touches a page, and it needs nothing else, so every rules file can use it. */
import { classNamed, subclassNamed } from "./subclasses.js";
import { cleanItem } from "./npcgear.js";

export const HB_STATUSES = ["pending", "approved", "vetoed", "changes"];
export function cleanHb(h) {
  if (!h || typeof h !== "object" || !HB_STATUSES.includes(h.status)) return undefined;
  return { status: h.status, note: String(h.note || "").slice(0, 300), sig: String(h.sig || "").slice(0, 20), t: Math.round(Number(h.t) || 0) };
}
const SKIP = new Set(["hb", "equipped", "prof", "abil", "power", "id", "from"]);   // (a player's own switches don't need approving)
export function hbSig(x) {
  const s = JSON.stringify(x, (k, v) => (SKIP.has(k) ? undefined : v)) || "";
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}
/* In effect? Unstamped, or approved and unchanged since. */
export const hbActive = (x) => !x?.hb || (x.hb.status === "approved" && x.hb.sig === hbSig(x));
/* "approved", "pending", "vetoed" or "changes" */
export const hbState = (x) => (!x?.hb ? "approved" : x.hb.status === "approved" ? (x.hb.sig === hbSig(x) ? "approved" : "pending") : x.hb.status);

export const gearNeedsOk = (g) => !!g && !g.from && (g.kind === "weapon" ? (!g.base || (Number(g.magic) || 0) > 0 || (g.extra || []).length > 0 || !!g.atkMisc || !!g.dmgMisc) : (Number(g.magic) || 0) > 0);
export const raceNeedsOk = (r) => r?.id === "custom" && Object.values(r.custom || {}).some((n) => Number(n));
export const classNeedsOk = (e) => { const k = classNamed(e?.cls); return !k || (!!e.sub && !subclassNamed(k, e.sub)); };

/* Everything homebrew on a character: [{ kind, key, label, obj }] (obj is the item, carrying .hb). Multiclass requests are separate. */
export function homebrewItems(c) {
  const out = [];
  for (const g of c?.gear || []) if (gearNeedsOk(g)) out.push({ kind: "gear", key: `gear:${g.id}`, label: g.name || "A weapon", obj: g });
  if (raceNeedsOk(c?.race)) out.push({ kind: "race", key: "race", label: String(c.info?.race || "").trim() || "A race of their own", obj: c.race });
  for (const f of c?.feats || []) if (f.fid === "custom") out.push({ kind: "feat", key: `feat:${f.id}`, label: f.name || "A homebrew feat", obj: f });
  (c?.classes || []).forEach((e, i) => { if (classNeedsOk(e)) out.push({ kind: "class", key: `class:${i}`, label: `${e.cls}${e.sub ? ` (${e.sub})` : ""}`, obj: e }); });
  return out;
}

/* Requests a player makes: taking a class without the ability scores, and in Session 0, asking for an item (typed in, or picked from
   the item library), a homebrew option (a race, subclass, feat or spell not in the rules) or a tie to the campaign's world. */
export const REQ_KINDS = { item: "An item", homebrew: "A homebrew option", story: "A backstory tie" };
export const cleanRequests = (list) => (Array.isArray(list) ? list : []).slice(0, 30).map((q) => {
  const kind = q?.kind in REQ_KINDS ? q.kind : "multiclass";
  const out = { id: String(q?.id || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 16) || Math.random().toString(36).slice(2, 10), kind,
    status: HB_STATUSES.includes(q?.status) ? q.status : "pending", note: String(q?.note || "").slice(0, 300), t: Math.round(Number(q?.t) || 0) };
  if (kind === "multiclass") out.cls = String(q?.cls || "").slice(0, 40);
  else { out.text = String(q?.text || "").slice(0, 600); const it = q?.item && cleanItem(q.item); if (it) out.item = it; }
  return out;
}).filter((q) => (q.kind === "multiclass" ? q.cls : q.text || q.item));
const reqSig = (q) => JSON.stringify([q.kind, q.cls || "", q.text || "", q.item?.name || ""]);

/* A player saved their sheet: they can't make the DM's decisions. With approvals on, anything homebrew they made or changed waits for
   the DM; unchanged items keep the DM's decision; requests keep the DM's answer. With approvals off, homebrew needs no stamp. */
export function protectHomebrew(prev, next, rules) {
  const on = !!rules?.homebrew, now = Date.now();
  const before = new Map(homebrewItems(prev || {}).map((x) => [x.kind === "class" ? `class:${x.obj.cls}|${x.obj.sub}` : x.key, x.obj]));
  for (const x of homebrewItems(next || {})) {
    const item = x.obj;
    if (!on) { delete item.hb; continue; }
    const b = before.get(x.kind === "class" ? `class:${item.cls}|${item.sub}` : x.key);
    if (b && b.hb && hbSig(b) === hbSig(item)) item.hb = { ...b.hb };   // unchanged: the DM's decision stands
    else item.hb = { status: "pending", note: "", sig: "", t: now };
  }
  const old = new Map(((prev || {}).requests || []).map((q) => [q.id, q]));
  for (const q of (next || {}).requests || []) {
    const o = old.get(q.id);
    if (o && reqSig(o) === reqSig(q)) { q.status = o.status; q.note = o.note; } else { q.status = "pending"; q.note = ""; }
  }
}

/* The DM decides: approve, veto, or suggest changes (with a note). */
export function decide(item, action, note = "") {
  if (action === "approve") item.hb = { status: "approved", note: String(note || "").slice(0, 300), sig: hbSig(item), t: Date.now() };
  else item.hb = { status: action === "veto" ? "vetoed" : "changes", note: String(note || "").slice(0, 300), sig: "", t: Date.now() };
}
