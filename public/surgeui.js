/* The DM's wild magic tables (surge.js): each row's numbers, what it says, and what the app does when it comes up. The starter
   table is ours; add your own (the book's, a wild magic zone's, a cursed relic's) or change any row. Saved in state.wild.tables. */
import { STARTER, DIES, FX_KINDS, WHO, cleanTable, rangeProblems } from "./surge.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const rid = () => Math.random().toString(36).slice(2, 9);
const AB = { str: "Str", dex: "Dex", con: "Con", int: "Int", wis: "Wis", cha: "Cha" };
const DT = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"];

/* o: { doc, tables (the campaign's, or none yet), onSave(tables) } */
export function openSurgeTables(o) {
  const doc = o.doc || document;
  let dlg = doc.querySelector("dialog.surgedlg");
  if (!dlg) { dlg = doc.createElement("dialog"); dlg.className = "surgedlg actdlg"; doc.body.appendChild(dlg); }
  let tables = (o.tables && o.tables.length ? o.tables : [STARTER]).map((t) => JSON.parse(JSON.stringify(cleanTable(t))));
  let cur = 0, open = -1, msg = "";
  const T = () => tables[cur];

  const fxRow = (f, ri, fi) => `<div class="sfx" data-fi="${fi}">
      <select data-x="k" aria-label="What happens">${Object.entries(FX_KINDS).map(([k, l]) => `<option value="${k}" ${f.k === k ? "selected" : ""}>${l}</option>`).join("")}</select>
      ${["temp", "slot", "loseslot", "sorc", "note"].includes(f.k) ? "" : `<select data-x="who" aria-label="Who">${Object.entries(WHO).map(([k, l]) => `<option value="${k}" ${f.who === k ? "selected" : ""}>${l}</option>`).join("")}</select>
        ${f.who === "self" ? "" : `<label class="cf sfxn"><span>Range (ft)</span><input type="number" data-x="r" min="0" max="300" step="5" value="${f.r || 0}"></label>`}`}
      ${["damage", "heal", "temp", "sorc"].includes(f.k) ? `<label class="cf sfxd"><span>Dice</span><input type="text" data-x="dice" maxlength="20" value="${esc(f.dice || "")}" placeholder="${f.k === "sorc" ? "1d4 or all" : "2d6"}"></label>` : ""}
      ${f.k === "damage" ? `<select data-x="type" aria-label="Damage type">${DT.map((t) => `<option ${f.type === t ? "selected" : ""}>${t}</option>`).join("")}</select>` : ""}
      ${f.k === "damage" || f.k === "save" ? `<select data-x="save" aria-label="Saving throw">${f.k === "damage" ? '<option value="">No save</option>' : ""}${Object.entries(AB).map(([k, l]) => `<option value="${k}" ${f.save === k ? "selected" : ""}>${l} save</option>`).join("")}</select>` : ""}
      ${f.k === "damage" && f.save ? `<label class="check"><input type="checkbox" data-x="half" ${f.half ? "checked" : ""}> half on a save</label>` : ""}
      ${f.k === "damage" ? `<label class="check"><input type="checkbox" data-x="drain" ${f.drain ? "checked" : ""}> they regain half</label>` : ""}
      ${f.k === "save" ? `<input type="text" data-x="fail" maxlength="80" value="${esc(f.fail || "")}" placeholder="On a failure: falls prone" aria-label="What a failed save does">` : ""}
      <button type="button" class="x" data-delfx="${ri}:${fi}" aria-label="Remove this">×</button></div>`;
  function draw() {
    const t = T();
    const probs = rangeProblems(t);
    dlg.innerHTML = `<form class="actform surgeform" method="dialog">
      <h2>Wild magic tables</h2>
      <div class="lycrow"><select data-tab aria-label="Table">${tables.map((x, i) => `<option value="${i}" ${i === cur ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>
        <button type="button" class="btn small" data-newtab>New table</button><button type="button" class="btn small" data-duptab>Copy this one</button>
        ${tables.length > 1 ? '<button type="button" class="btn small ghost" data-deltab>Delete this one</button>' : ""}</div>
      <div class="cgrid"><label class="cf"><span>Name</span><input type="text" data-tk="name" maxlength="60" value="${esc(t.name)}"></label>
        <label class="cf"><span>Die</span><select data-tk="die">${DIES.map((d) => `<option value="${d}" ${t.die === d ? "selected" : ""}>d${d}</option>`).join("")}</select></label></div>
      <p class="hint">The first table is the one sorcerers' surges use. Others are for you to set off (a wild magic zone, a cursed relic), from a token's Edit. In a row's text, {dc} is their spell save DC, {lvl} their level, and dice in braces like {1d4} are rolled.</p>
      ${probs ? `<p class="lycwarn">${esc(probs)}</p>` : ""}
      <ol class="srows">${t.rows.map((r, ri) => `<li class="srow" data-ri="${ri}">
        <div class="srowhead"><input type="number" data-r="lo" min="1" max="${t.die}" value="${r.lo}" aria-label="From"><span>–</span><input type="number" data-r="hi" min="1" max="${t.die}" value="${r.hi}" aria-label="To">
          ${open === ri ? "" : `<button type="button" class="srowtext" data-open="${ri}">${esc(r.text)}${r.fx.some((f) => f.k !== "note") ? ` <small class="sauto">· the app does it</small>` : ""}</button>`}
          <button type="button" class="x" data-delrow="${ri}" aria-label="Remove row ${r.lo}">×</button></div>
        ${open === ri ? `<textarea data-r="text" rows="3" maxlength="500" aria-label="What happens">${esc(r.text)}</textarea>
          <div class="sfxs">${r.fx.map((f, fi) => fxRow(f, ri, fi)).join("") || '<p class="hint">Nothing for the app to do: it shows the text.</p>'}
          ${r.fx.length < 4 ? `<button type="button" class="btn small" data-addfx="${ri}">Add what the app does</button>` : ""}<button type="button" class="btn small ghost" data-open="-1">Done</button></div>` : ""}
      </li>`).join("")}</ol>
      ${t.rows.length < 100 ? '<button type="button" class="btn small" data-addrow>Add a row</button>' : ""}
      <p class="msg" data-msg role="status">${esc(msg)}</p>
      <div class="dlg-actions">${tables.some((x) => x.id === "starter") ? "" : '<button type="button" class="btn ghost" data-addstarter>Add the starter table back</button>'}<button type="button" class="btn" data-cancel>Cancel</button><button type="button" class="btn primary" data-save>Save tables</button></div>
    </form>`;
  }
  function collect() {
    const t = T();
    dlg.querySelectorAll("[data-tk]").forEach((el) => { t[el.dataset.tk] = el.dataset.tk === "die" ? Number(el.value) : el.value; });
    dlg.querySelectorAll("[data-ri]").forEach((li) => {
      const r = t.rows[Number(li.dataset.ri)];
      if (!r) return;
      li.querySelectorAll("[data-r]").forEach((el) => { r[el.dataset.r] = el.dataset.r === "text" ? el.value : Number(el.value); });
      li.querySelectorAll("[data-fi]").forEach((row) => {
        const f = r.fx[Number(row.dataset.fi)];
        if (!f) return;
        row.querySelectorAll("[data-x]").forEach((el) => { const k = el.dataset.x; f[k] = el.type === "checkbox" ? el.checked : k === "r" ? Number(el.value) || 0 : el.value; });
      });
    });
  }
  dlg.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    collect();
    msg = "";
    const d = b.dataset;
    if (d.open !== undefined) { open = Number(d.open); draw(); return; }
    if (d.newtab !== undefined) { tables.push({ id: rid(), name: "New table", die: 20, rows: [] }); cur = tables.length - 1; open = -1; draw(); return; }
    if (d.duptab !== undefined) { const c = JSON.parse(JSON.stringify(T())); c.id = rid(); c.name = `${c.name} (copy)`; tables.push(c); cur = tables.length - 1; open = -1; draw(); return; }
    if (d.deltab !== undefined) { if (!confirm(`Delete "${T().name}"?`)) return; tables.splice(cur, 1); cur = 0; open = -1; draw(); return; }
    if (d.addstarter !== undefined) { tables.push(JSON.parse(JSON.stringify(STARTER))); cur = tables.length - 1; draw(); return; }
    if (d.addrow !== undefined) { const t = T(), last = t.rows.reduce((m, r) => Math.max(m, r.hi), 0); t.rows.push({ lo: Math.min(t.die, last + 1), hi: Math.min(t.die, last + 1), text: "Something strange happens.", fx: [] }); open = t.rows.length - 1; draw(); return; }
    if (d.delrow !== undefined) { T().rows.splice(Number(d.delrow), 1); open = -1; draw(); return; }
    if (d.addfx !== undefined) { T().rows[Number(d.addfx)].fx.push({ k: "damage", who: "others", r: 10, dice: "2d6", type: "force", save: "dex", half: true }); draw(); return; }
    if (d.delfx) { const [ri, fi] = d.delfx.split(":").map(Number); T().rows[ri].fx.splice(fi, 1); draw(); return; }
    if (d.cancel !== undefined) { dlg.close(); return; }
    if (d.save !== undefined) {
      const out = tables.map(cleanTable);
      const bad = out.map((t) => (rangeProblems(t) ? t.name : "")).filter(Boolean);
      if (bad.length && !confirm(`${bad.join(", ")}: some numbers have no row, or more than one. Save anyway? (A number with no row does nothing.)`)) return;
      dlg.close();
      o.onSave(out);
    }
  };
  dlg.onchange = (e) => {
    if (e.target.matches("[data-tab]")) { collect(); cur = Number(e.target.value); open = -1; draw(); return; }
    if (e.target.matches('[data-x="k"], [data-x="who"], [data-x="save"], [data-tk="die"]')) { collect(); draw(); }
  };
  draw();
  if (!dlg.open) dlg.showModal();
}
