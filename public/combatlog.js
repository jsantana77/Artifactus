/* The combat log: everything that happened in a fight, round by round and turn by turn, for the DM and the players alike.
   Entries live in the table state (state.clog) while the fight is on, stamped with the fight's id (state.init.cid); when a new
   fight starts the last one is filed away (clogs/CODE) so its history can still be read.
     { id, cid, t, r: round, turn: whose turn (token id), k: kind, ... }
     k "start" | "end"                      the fight starting and ending
     k "turn"   who                          a new turn (and, with r, a new round)
     k "act"    a, aid, n, ty, by, sh, tg     an attack, spell or ability used through the app: a = who, n = what, ty = attack | save
                                            | heal | auto, sh = the dice can be shown to players, tg = [{ id, n, o: [outcomes],
                                            v: [attack rolls], s: save total, d: damage dealt, h: healed, dt: damage types }]
     k "roll"   who, label, total, nat       an attack or damage roll made from a sheet or the dice
     k "hp"     id, n, d                     the DM taking off or giving back hit points by hand (d < 0 is damage)
     k "note"   id, who, text                something else that happened to someone: a change of form (lycanthropy), a wild magic surge
   Players' copy (logForPlayers): anything hidden on the map is "someone unseen", and dice the DM kept to themselves aren't shown.
   No one's remaining hit points are ever in it: only damage dealt and healing done. */

export const LOG_MAX = 250;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const rid = () => Math.random().toString(36).slice(2, 10);

/* An entry from a resolved action (actionrules.js resolveAction's result). */
export function entryFromAct(res, { cid = "", r = 0, turn = "", by = "player", shown = true } = {}) {
  const tg = (res.targets || []).map((t) => {
    const shots = (res.shots || []).filter((s) => s.target === t.id);
    const types = [...new Set(shots.flatMap((s) => (s.damage?.parts || []).map((p) => p.type).filter(Boolean)))];
    const o = res.type === "save" || res.type === "heal" ? [t.outcome || (res.type === "heal" ? "healed" : "")] : shots.map((s) => s.outcome);
    const out = { id: t.id, n: String(t.name || "").slice(0, 40), o: o.filter(Boolean).slice(0, 6) };
    const rolls = shots.map((s) => (res.type === "save" ? null : s.roll?.total)).filter((v) => Number.isFinite(v));
    if (rolls.length) out.v = rolls.slice(0, 6);
    if (t.save && Number.isFinite(t.save.total)) { out.s = t.save.total; out.sv = !!(t.save.success ?? t.outcome === "saved"); }
    if (t.dealt > 0) out.d = t.dealt;
    if (t.healed > 0) out.h = t.healed;
    if (types.length) out.dt = types.join(", ").slice(0, 60);
    return out;
  });
  return { id: rid(), cid, t: Date.now(), r, turn, k: "act", a: String(res.actor?.name || "").slice(0, 40), aid: res.actor?.id || "", n: String(res.name || "").slice(0, 60),
    ty: res.type || "", by, sh: !!shown, ...(res.slot ? { slot: res.slot } : {}), tg };
}
/* A roll from the dice or a sheet counts if it's an attack or damage roll ("Longsword attack", "Bite damage", "+5 to hit"). */
export const isFightRoll = (label) => /\b(attack|damage|to hit)\b/i.test(String(label || "")) && !/hit dice|hit points|perception|stealth|initiative|\bsave\b|\bcheck\b/i.test(String(label || ""));

/* What players may see: the names of hidden tokens, and the dice of a DM roll that wasn't shared, stay with the DM. */
export function logForPlayers(entries, ents) {
  const hidden = new Set((ents || []).filter((e) => e.hidden).map((e) => e.id));
  const unseen = "Someone unseen";
  return (Array.isArray(entries) ? entries : []).map((e) => {
    if (e.k === "act") {
      const o = { ...e, tg: (e.tg || []).map((t) => { const x = { ...t, n: hidden.has(t.id) ? "someone unseen" : t.n }; if (!e.sh && e.by !== "player") delete x.v; return x; }) };
      if (hidden.has(e.aid)) o.a = unseen;
      return o;
    }
    if (e.k === "hp" && hidden.has(e.id)) return { ...e, n: unseen };
    if (e.k === "note" && hidden.has(e.id)) return { ...e, who: unseen };
    if (e.k === "turn" && hidden.has(e.turn)) return { ...e, who: unseen };
    return e;
  });
}

/* Damage dealt and healing done by each combatant in a fight. */
export function fightTotals(entries) {
  const by = new Map();
  for (const e of entries || []) {
    if (e.k !== "act") continue;
    const x = by.get(e.a) || { d: 0, h: 0 };
    for (const t of e.tg || []) { x.d += t.d || 0; x.h += t.h || 0; }
    by.set(e.a, x);
  }
  return [...by.entries()].filter(([, x]) => x.d || x.h).sort((a, b) => b[1].d - a[1].d);
}

const OUT = { hit: "hit", crit: "critical hit", miss: "missed", auto: "hit", saved: "saved", failed: "failed the save", half: "saved (half)", healed: "healed" };
function actLine(e) {
  const tl = (e.tg || []).map((t) => {
    const outs = (t.o || []).map((o, i) => `<span class="lo lo-${esc(o)}">${OUT[o] || esc(o)}${t.v?.[i] != null ? ` (${t.v[i]})` : ""}</span>`).join(", ");
    const save = t.s != null ? ` <span class="lo ${t.sv ? "lo-saved" : "lo-failed"}">save ${t.s}</span>` : "";
    const dmg = t.d ? ` <b class="ldmg">${t.d} damage</b>${t.dt ? ` <small>${esc(t.dt)}</small>` : ""}` : (t.o || []).some((o) => o === "hit" || o === "crit" || o === "failed" || o === "auto") && !t.h ? " <small>no damage</small>" : "";
    const heal = t.h ? ` <b class="lheal">+${t.h} healed</b>` : "";
    return `<span class="ltg"><b>${esc(t.n)}</b>: ${outs}${save}${dmg}${heal}</span>`;
  }).join("");
  return `<li class="lent lact"><span class="lwho">${esc(e.a)}</span> <span class="lwhat">${esc(e.n)}${e.slot ? ` <small>(level ${e.slot})</small>` : ""}</span>${tl ? `<span class="ltgs">${tl}</span>` : ' <small class="hint">on no one</small>'}</li>`;
}
function lineHTML(e) {
  if (e.k === "act") return actLine(e);
  if (e.k === "roll") return `<li class="lent lroll"><span class="lwho">${esc(e.who)}</span> <span class="lwhat">${esc(e.label)}</span> <b>${esc(e.total)}</b>${e.nat === 20 ? ' <small class="lo lo-crit">natural 20</small>' : e.nat === 1 ? ' <small class="lo lo-miss">natural 1</small>' : ""}</li>`;
  if (e.k === "note") return `<li class="lent lnote"><span class="lwho">${esc(e.who)}</span> <span class="lwhat">${esc(e.text)}</span></li>`;
  if (e.k === "hp") return `<li class="lent lhp"><span class="lwho">${esc(e.n)}</span> ${e.d < 0 ? `<b class="ldmg">takes ${-e.d} damage</b>` : `<b class="lheal">regains ${e.d} hit points</b>`}</li>`;
  return "";
}
/* The log as HTML: rounds and turns as headings, then what happened; newest at the bottom. */
export function logHTML(entries, { empty = "Nothing has happened in this fight yet." } = {}) {
  const list = [...(entries || [])].sort((a, b) => a.t - b.t);
  if (!list.length) return `<p class="empty">${empty}</p>`;
  let html = "", round = null, open = false;
  const close = () => { if (open) { html += "</ol>"; open = false; } };
  const ol = () => { if (!open) { html += '<ol class="loglist">'; open = true; } };
  for (const e of list) {
    if (e.k === "start") { close(); html += '<h4 class="lround lstart">Combat started</h4>'; round = null; continue; }
    if (e.k === "end") { close(); html += `<h4 class="lround lend">Combat ended${e.r ? ` in round ${e.r}` : ""}</h4>`; continue; }
    if (e.k === "turn") {
      close();
      if (e.r !== round) { html += `<h4 class="lround">Round ${e.r}</h4>`; round = e.r; }
      html += `<h5 class="lturn">${esc(e.who || "?")}'s turn</h5>`;
      continue;
    }
    const line = lineHTML(e);
    if (line) { ol(); html += line; }
  }
  close();
  return html;
}
export function totalsHTML(entries) {
  const t = fightTotals(entries);
  return t.length ? `<p class="ltotals"><b>Damage dealt:</b> ${t.filter(([, x]) => x.d).map(([n, x]) => `${esc(n)} ${x.d}`).join(" · ") || "none"}${t.some(([, x]) => x.h) ? ` <span class="hint">· Healing: ${t.filter(([, x]) => x.h).map(([n, x]) => `${esc(n)} ${x.h}`).join(" · ")}</span>` : ""}</p>` : "";
}
