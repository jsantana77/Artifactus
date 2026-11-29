/* Engagement on the map: who is within whose reach, and opportunity attacks when a creature leaves an enemy's reach.
   Grid squares are 5 ft; distances are measured edge to edge, diagonals counting as one square (the usual 5e grid rule).
   Players and enemies are on opposite sides; NPCs and objects take no part. Nothing here touches a page. */
export const sideOf = (e) => (e?.type === "pc" ? "party" : e?.type === "enemy" ? "foe" : "");
export const hostile = (a, b) => { const x = sideOf(a), y = sideOf(b); return !!x && !!y && x !== y; };
const sq = (pt, g) => [pt[0] * g.mapW / g.size, pt[1] * g.mapH / g.size];

/* Squares between the edges of two creatures (0 when they touch). `pb` places b somewhere else (a point on a path). */
export function gapSquares(a, b, g, pb = null) {
  const [ax, ay] = sq([a.x, a.y], g), [bx, by] = sq(pb || [b.x, b.y], g);
  const half = ((Number(a.size) || 1) + (Number(b.size) || 1)) / 2;
  return Math.max(0, Math.abs(ax - bx) - half, Math.abs(ay - by) - half);
}
/* Within reach: 5 ft reaches touching creatures, 10 ft one square further, and so on (a little slack for tokens off the grid). */
export const inReach = (att, tgt, reachFt, g, pt = null) => gapSquares(att, tgt, g, pt) < (Number(reachFt) || 5) / 5 - 0.5;

/* Who gets an opportunity attack when `mover` goes along `path` ([[x, y], ...], start first): anyone hostile whose reach it leaves. */
export function oaTriggers({ mover, path, ents, g, reachOf, canReact = () => true }) {
  if (!g?.size || !Array.isArray(path) || path.length < 2) return [];
  const out = [];
  for (const h of ents) {
    if (h.id === mover.id || !hostile(h, mover) || !canReact(h)) continue;
    const r = reachOf(h);
    let was = inReach(h, mover, r, g, path[0]);
    for (let i = 1; i < path.length; i++) {
      const now = inReach(h, mover, r, g, path[i]);
      if (was && !now) { out.push(h.id); break; }
      was = now;
    }
  }
  return out;
}

/* Creatures in melee with an enemy: within its reach, or with it within theirs. */
export function engagedIds(ents, g, reachOf) {
  const out = new Set();
  if (!g?.size) return out;
  const fighters = ents.filter((e) => sideOf(e) && !e.hidden && !(e.hp != null && e.hp <= 0 && e.type !== "pc"));
  for (let i = 0; i < fighters.length; i++) for (let j = i + 1; j < fighters.length; j++) {
    const a = fighters[i], b = fighters[j];
    if (!hostile(a, b)) continue;
    if (inReach(a, b, reachOf(a), g) || inReach(b, a, reachOf(b), g)) { out.add(a.id); out.add(b.id); }
  }
  return out;
}

/* A creature's reach from its stat block's melee attacks ("reach 10 ft."), or 5 ft. */
export function reachFromAttacks(attacks) {
  let r = 5;
  for (const a of attacks || []) {
    if (a.kind === "ranged" || a.kind === "save" || a.kind === "spell") continue;
    const m = /reach\s+(\d+)/i.exec(String(a.reach || ""));
    if (m) r = Math.max(r, Number(m[1]));
  }
  return r;
}
