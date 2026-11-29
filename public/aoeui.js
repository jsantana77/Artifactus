/* Placing an area of effect on the map: drag (or tap) to move a circle or cube, or to aim a cone or line from the caster. Tokens
   inside light up, and "Use these targets" hands them back. */
import { tokensIn, areaLabel, isAimed } from "./aoe.js";

export function placeArea({ mv, root, area, actor, ents, grid, doc = document, onDone }) {
  const host = root.parentElement || root;
  const cover = doc.createElement("div"), bar = doc.createElement("div");
  cover.className = "aoecover";
  bar.className = "aoebar";
  bar.setAttribute("role", "status");
  const aimed = isAimed(area);
  bar.innerHTML = `<b>${areaLabel(area)}</b><span data-n></span><span class="aoehint">${area.self ? "It's centered on you." : aimed ? "Drag on the map to aim it." : "Drag or tap on the map to place it."}</span>
    <button type="button" class="btn small primary" data-ok>Use these targets</button><button type="button" class="btn small" data-cancel>Cancel</button>`;
  host.appendChild(cover);
  host.appendChild(bar);
  const g = grid;
  const pl = { x: actor.x + ((area.size / 5) * g.size) / g.mapW, y: actor.y, angle: 0 };
  let ids = [], over = false;
  const names = (list) => list.map((id) => ents.find((e) => e.id === id)?.name).filter(Boolean);
  function update() {
    ids = tokensIn(area, pl, ents, g, actor);
    mv.setArea({ ...area, x: pl.x, y: pl.y, angle: pl.angle, origin: { x: actor.x, y: actor.y, size: Number(actor.size) || 1 } });
    root.querySelectorAll(".tok[data-id]").forEach((el) => el.classList.toggle("aoe-hit", ids.includes(el.dataset.id)));
    const n = names(ids);
    bar.querySelector("[data-n]").textContent = n.length ? `${n.length} inside: ${n.join(", ")}` : "Nobody inside yet";
  }
  const at = (e) => {
    const p = mv.toNorm(e.clientX, e.clientY, false, true);
    if (!p) return;
    if (aimed) pl.angle = Math.atan2((p.y - actor.y) * g.mapH, (p.x - actor.x) * g.mapW);
    else if (!area.self) {   // on the grid: a sphere's centre and an even-sized cube sit on a corner, an odd-sized cube on a square's centre
      const odd = area.shape === "cube" && Math.round(area.size / 5) % 2 === 1;
      const snap = (v, full) => { const q = (v * full) / g.size; return ((odd ? Math.floor(q) + 0.5 : Math.round(q)) * g.size) / full; };
      pl.x = g.size ? snap(p.x, g.mapW) : p.x; pl.y = g.size ? snap(p.y, g.mapH) : p.y;
    }
    update();
  };
  cover.addEventListener("pointerdown", (e) => { e.preventDefault(); cover.setPointerCapture?.(e.pointerId); at(e); });
  cover.addEventListener("pointermove", (e) => { if (e.buttons) at(e); });
  const finish = (result) => {
    if (over) return;
    over = true;
    cover.remove(); bar.remove();
    root.querySelectorAll(".tok.aoe-hit").forEach((el) => el.classList.remove("aoe-hit"));
    setTimeout(() => mv.setArea(null), result ? 2500 : 0);   // (it stays a moment, so everyone sees where it went)
    onDone(result);
  };
  bar.querySelector("[data-ok]").onclick = () => finish(ids);
  bar.querySelector("[data-cancel]").onclick = () => finish(null);
  update();
  return { finish };
}
