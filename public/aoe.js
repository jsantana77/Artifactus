/* Areas of effect: reading a spell's or ability's area from its description, and finding who is inside once it's placed.
   Placement: { x, y } for an area you put anywhere (a fireball), or { angle } (radians) for one aimed from the caster (a cone, a
   line, a cube "originating from you"); an area "centered on you" sits on the caster. Grid squares are 5 ft; a creature is inside
   when the centre of any square it takes up is. Nothing here touches a page. */

/* { shape: "sphere" | "cube" | "cone" | "line", size (ft: radius, side or length), width (lines), self, fromCaster } or null */
export function areaFrom(text) {
  const t = String(text || "");
  const found = [];
  const hit = (re, fn) => { const m = re.exec(t); if (m) found.push({ at: m.index, area: fn(m) }); };
  hit(/(\d+)-foot[- ]radius(?:\s+(sphere|cylinder|circle))?/i, (m) => ({ shape: "sphere", size: +m[1] }));
  hit(/radius\s+of\s+(\d+)\s+feet/i, (m) => ({ shape: "sphere", size: +m[1] }));
  hit(/around you to a distance of\s+(\d+)\s+feet/i, (m) => ({ shape: "sphere", size: +m[1], self: true }));   // (Spirit Guardians)
  hit(/(\d+)-foot(?:-long)?\s+cone/i, (m) => ({ shape: "cone", size: +m[1] }));
  hit(/(\d+)-foot\s+(?:cube|square)/i, (m) => ({ shape: "cube", size: +m[1] }));
  hit(/line\s+(\d+)\s+feet\s+long\s+and\s+(\d+)\s+feet\s+wide/i, (m) => ({ shape: "line", size: +m[1], width: +m[2] }));
  hit(/(\d+)-foot(?:-long)?\s+line(?:\s+that\s+is\s+(\d+)\s+feet\s+wide)?/i, (m) => ({ shape: "line", size: +m[1], width: +(m[2] || 5) }));
  if (!found.length) return null;
  found.sort((a, b) => a.at - b.at);
  const a = found[0].area;
  const near = t.slice(found[0].at, found[0].at + 140);
  if (a.shape === "sphere" && /centered on you|around you|emanat/i.test(near)) a.self = true;
  if (a.shape === "cube" && /originating from you|from you\b/i.test(near)) a.fromCaster = true;
  if (!(a.size > 0) || a.size > 1000) return null;
  return a;
}
export const areaLabel = (a) => `${a.size}-ft ${a.shape === "sphere" ? (a.self ? "radius around you" : "radius") : a.shape}`;
export const isAimed = (a) => a && (a.shape === "cone" || a.shape === "line" || a.fromCaster);

/* Is a point (in squares) inside the area placed at `pl`, cast by a creature at `o` (squares, with size)? */
export function inArea(a, pl, o, p) {
  const sq = a.size / 5;
  if (a.shape === "sphere") { const c = a.self ? o : pl; return Math.hypot(p.x - c.x, p.y - c.y) <= sq + 1e-6; }
  if (a.shape === "cube" && !a.fromCaster) return Math.abs(p.x - pl.x) <= sq / 2 + 1e-6 && Math.abs(p.y - pl.y) <= sq / 2 + 1e-6;
  const dx = Math.cos(pl.angle || 0), dy = Math.sin(pl.angle || 0), r0 = (o.size || 1) / 2;   // aimed: from the caster's edge
  const sx = o.x + dx * r0, sy = o.y + dy * r0, vx = p.x - sx, vy = p.y - sy;
  const along = vx * dx + vy * dy, across = Math.abs(-vx * dy + vy * dx);
  if (along < -1e-6 || along > sq + 1e-6) return false;
  if (a.shape === "cone") return across <= along / 2 + 1e-6;   // a cone is as wide as it is far
  if (a.shape === "line") return across <= (a.width || 5) / 10 + 1e-6;
  return across <= sq / 2 + 1e-6;                               // a cube pushed out from the caster
}

/* The ids of creatures inside. ents: tokens ({ id, type, x, y, size } with x, y from 0 to 1); g: { size, mapW, mapH }.
   The caster isn't caught by its own cone, line or emanation. */
export function tokensIn(a, pl, ents, g, caster) {
  const toSq = (x, y) => ({ x: (x * g.mapW) / g.size, y: (y * g.mapH) / g.size });
  const o = caster ? { ...toSq(caster.x, caster.y), size: Number(caster.size) || 1 } : { x: 0, y: 0, size: 1 };
  const at = pl.x != null ? toSq(pl.x, pl.y) : {};
  const place = { ...at, angle: pl.angle };
  const out = [];
  for (const e of ents) {
    if (e.type === "object") continue;
    if (caster && e.id === caster.id && (a.self || isAimed(a))) continue;
    const c = toSq(e.x, e.y), n = Math.max(1, Math.round(Number(e.size) || 1));
    let inside = false;
    for (let i = 0; i < n && !inside; i++) for (let k = 0; k < n && !inside; k++) inside = inArea(a, place, o, { x: c.x - n / 2 + 0.5 + i, y: c.y - n / 2 + 0.5 + k });
    if (inside) out.push(e.id);
  }
  return out;
}
