/* The builder for a weapon, shield or spellcasting focus: a standard weapon from the table or a homebrew one, magic bonuses, extra
   damage, 2024 weapon mastery. The DM uses it for inventory items, players for their own sheets. It returns cleaned gear (gear.js). */
import { esc } from "./common.js";
import { WEAPONS, WEAPON_GROUPS, FOCI, PROPS, MASTERY, DTYPES, ARMORS, cleanGear, defaultName, gearSummary, gearAttack } from "./gear.js";
import { ABK, ABIL_NAMES } from "./races.js";

/* o: { doc, value (gear to edit, or null for new), char (the character, to show their numbers), attackOf(gear) (or an NPC's or enemy's
   numbers instead: { bonusText, shown, vers, who, plain }), title, onSave(gear), onDelete() } */
export function openGearBuilder(o) {
  const doc = o.doc || document;
  let g = cleanGear(o.value || { kind: "weapon", base: "longsword" });
  let named = !!o.value && g.name !== defaultName(g);   // a name someone typed is kept; otherwise it follows the choices
  const dlg = doc.createElement("dialog");
  dlg.className = "geardlg";
  doc.body.appendChild(dlg);
  const opts = (list, cur) => list.map(([v, label]) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(label)}</option>`).join("");
  const magicSel = () => `<label class="cf"><span>Magic bonus</span><select data-g="magic">${opts([[0, "None"], [1, "+1"], [2, "+2"], [3, "+3"]].map(([v, l]) => [String(v), l]), String(g.magic))}</select></label>`;
  const text = (label, key, val, extra = "") => `<label class="cf"><span>${label}</span><input type="text" data-g="${key}" value="${esc(val ?? "")}" ${extra}></label>`;
  const num = (label, key, val) => `<label class="cf"><span>${label}</span><input type="number" data-g="${key}" value="${Number(val) || 0}" min="-10" max="10" inputmode="numeric"></label>`;
  const check = (label, key, on) => `<label class="check"><input type="checkbox" data-g="${key}" ${on ? "checked" : ""}> ${label}</label>`;

  function preview() {
    if (g.kind !== "weapon") return esc(gearSummary(g));
    const lines = [esc(gearSummary(g))];
    if (o.char) { const a = gearAttack(o.char, g); lines.push(`<b>${esc(a.bonusText)} to hit · ${esc(a.shown)}</b>${a.vers ? ` <small>(${esc(a.vers)})</small>` : ""}`); }
    else if (o.attackOf) { const a = o.attackOf(g); lines.push(`<b>${esc(a.who ? `${a.who}: ` : "")}${esc(a.bonusText)} to hit · ${esc(a.shown)}</b>${a.vers ? ` <small>(${esc(a.vers)})</small>` : ""}${a.plain ? "<br><small>No stat block is linked, so this uses scores of 10 and proficiency +2.</small>" : ""}`); }
    const m = (g.base ? WEAPONS.find((w) => w.id === g.base)?.mastery : g.mastery);
    if (m) lines.push(`<small><b>${MASTERY[m][0]}:</b> ${esc(MASTERY[m][1])} (needs the Weapon Mastery feature)</small>`);
    return lines.join("<br>");
  }

  function draw() {
    const kinds = [["weapon", "Weapon"], ["armor", "Armor"], ["shield", "Shield"], ["focus", "Spellcasting focus"]];
    let body = "";
    if (g.kind === "weapon") {
      if (!g.base) { g.dice ||= "1d6"; g.dtype ||= "slashing"; }   // (a new homebrew weapon starts from what its boxes show)
      const groups = WEAPON_GROUPS.map(([cat, type, label]) => `<optgroup label="${label}">${WEAPONS.filter((w) => w.cat === cat && w.type === type).map((w) => `<option value="${w.id}" ${w.id === g.base ? "selected" : ""}>${w.name}</option>`).join("")}</optgroup>`).join("");
      const home = !g.base;
      body = `<div class="cgrid">
        <label class="cf"><span>Weapon</span><select data-g="base">${groups}<option value="" ${home ? "selected" : ""}>Homebrew (your own stats)</option></select></label>
        ${text("Name", "name", g.name, 'maxlength="60"')}${magicSel()}</div>
        ${home ? `<fieldset class="gbox"><legend>Homebrew stats</legend><div class="cgrid">
          <label class="cf"><span>Kind</span><select data-g="type">${opts([["melee", "Melee"], ["ranged", "Ranged"]], g.type)}</select></label>
          ${text("Damage dice", "dice", g.dice || "1d6", 'maxlength="8" placeholder="1d8"')}
          <label class="cf"><span>Damage type</span><select data-g="dtype">${opts(DTYPES.map((t) => [t, t[0].toUpperCase() + t.slice(1)]), g.dtype || "slashing")}</select></label>
          ${text("Two-handed dice (versatile)", "vers", g.vers, 'maxlength="8" placeholder="1d10"')}
          ${text("Range (ft)", "range", g.range, 'maxlength="12" placeholder="80/320"')}
          <label class="cf"><span>Mastery (2024)</span><select data-g="mastery"><option value="">None</option>${opts(Object.entries(MASTERY).map(([k, [n]]) => [k, n]), g.mastery)}</select></label></div>
          <div class="gprops">${Object.entries(PROPS).map(([k, n]) => `<label class="check"><input type="checkbox" data-prop="${k}" ${g.props.includes(k) ? "checked" : ""}> ${n}</label>`).join("")}</div></fieldset>` : ""}
        <fieldset class="gbox"><legend>Extra damage (a flame tongue's fire, for example)</legend>
          ${g.extra.map((e, i) => `<div class="gextra"><input type="text" data-x="${i}" data-xk="dice" value="${esc(e.dice)}" maxlength="8" aria-label="Extra damage dice" placeholder="1d6">
            <select data-x="${i}" data-xk="type" aria-label="Extra damage type">${opts(DTYPES.map((t) => [t, t]), e.type)}</select><button type="button" class="btn small ghost" data-xdel="${i}" aria-label="Remove this extra damage">×</button></div>`).join("")}
          ${g.extra.length < 3 ? '<button type="button" class="btn small" data-xadd>Add extra damage</button>' : ""}</fieldset>
        <details class="gmore"><summary>Ability, proficiency and other bonuses</summary><div class="cgrid">
          <label class="cf"><span>Attack ability</span><select data-g="abil"><option value="">Automatic</option>${opts(ABK.map((k) => [k, ABIL_NAMES[k]]), g.abil)}</select></label>
          ${num("Extra to hit", "atkMisc", g.atkMisc)}${num("Extra damage", "dmgMisc", g.dmgMisc)}</div>
          ${check("Proficient with it", "prof", g.prof)}
          <p class="hint">Automatic uses Strength for melee weapons, Dexterity for ranged ones, and the better of the two for finesse weapons.</p></details>`;
    } else if (g.kind === "armor") {
      body = `<div class="cgrid"><label class="cf"><span>Armor</span><select data-g="base">${["light", "medium", "heavy"].map((t) => `<optgroup label="${t[0].toUpperCase() + t.slice(1)} armor">${ARMORS.filter((a) => a.type === t).map((a) => `<option value="${a.id}" ${a.id === g.base ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</optgroup>`).join("")}</select></label>
        ${text("Name", "name", g.name, 'maxlength="60"')}${magicSel()}</div>
        ${check("Equipped (wearing it: its armor class counts)", "equipped", g.equipped)}${check("Mithral or the like: no Strength needed, no disadvantage on Stealth", "light", !!g.light)}
        <p class="hint">Your armor class works itself out from the armor you wear, your Dexterity (up to the armor's limit), its magic and a shield.</p>`;
    } else if (g.kind === "shield") {
      body = `<div class="cgrid">${text("Name", "name", g.name, 'maxlength="60"')}${magicSel()}</div>${check("Equipped (adds to armor class)", "equipped", g.equipped)}`;
    } else {
      body = `<div class="cgrid"><label class="cf"><span>Kind of focus</span><select data-g="base">${opts(FOCI.map((f) => [f.id, f.hint ? `${f.name} (${f.hint})` : f.name]), g.base)}</select></label>
        ${text("Name", "name", g.name, 'maxlength="60"')}${magicSel()}</div>
        ${check("Its bonus also raises spell save DCs", "focusDc", g.focusDc)}${check("Equipped (holding it)", "equipped", g.equipped)}
        <p class="hint">A magic focus adds its bonus to spell attack rolls (a wand of the war mage), and some to save DCs too (an amulet of the devout, a rod of the pact keeper).</p>`;
    }
    dlg.innerHTML = `<form method="dialog" class="gform">
      <h2>${esc(o.title || (o.value ? "Edit" : "Add a weapon, armor, shield or focus"))}</h2>
      <div class="seg" role="group" aria-label="What it is">${kinds.map(([k, l]) => `<button type="button" data-kind="${k}" aria-pressed="${g.kind === k}">${l}</button>`).join("")}</div>
      ${body}
      ${text("Note", "note", g.note, 'maxlength="200" placeholder="Attunement, charges, where it came from…"')}
      <p class="gprev" data-prev role="status">${preview()}</p>
      <p class="msg bad" data-gerr role="alert"></p>
      <div class="dlg-actions">${o.onDelete ? '<button type="button" class="btn danger push" data-gdel>Delete</button>' : ""}
        <button type="button" class="btn" data-gcancel>Cancel</button><button type="submit" class="btn primary" data-gsave>Save</button></div></form>`;
  }

  const refreshName = () => { if (!named) { g.name = defaultName(g); const el = dlg.querySelector('[data-g="name"]'); if (el) el.value = g.name; } };
  const setPrev = () => { const p = dlg.querySelector("[data-prev]"); if (p) p.innerHTML = preview(); };
  dlg.addEventListener("click", (e) => {
    const k = e.target.closest("[data-kind]");
    if (k) { g = cleanGear({ ...g, kind: k.dataset.kind, base: k.dataset.kind === "weapon" ? "longsword" : k.dataset.kind === "focus" ? "arcane" : k.dataset.kind === "armor" ? "chain-mail" : "" }); named = false; refreshName(); draw(); return; }
    if (e.target.closest("[data-xadd]")) { g.extra.push({ dice: "1d6", type: "fire" }); draw(); return; }
    const xd = e.target.closest("[data-xdel]");
    if (xd) { g.extra.splice(Number(xd.dataset.xdel), 1); draw(); setPrev(); return; }
    if (e.target.closest("[data-gcancel]")) { dlg.close(); return; }
    if (e.target.closest("[data-gdel]")) { dlg.close(); o.onDelete?.(); }
  });
  const onField = (e) => {
    const el = e.target;
    if (el.dataset.prop) { g.props = Object.keys(PROPS).filter((p) => dlg.querySelector(`[data-prop="${p}"]`)?.checked); setPrev(); return; }
    if (el.dataset.x !== undefined) { const ex = g.extra[Number(el.dataset.x)]; if (ex) ex[el.dataset.xk] = el.value.trim(); setPrev(); return; }
    const key = el.dataset.g;
    if (!key) return;
    if (el.type === "checkbox") g[key] = el.checked;
    else if (key === "magic") g.magic = Number(el.value) || 0;
    else if (key === "atkMisc" || key === "dmgMisc") g[key] = Math.max(-10, Math.min(10, Math.round(Number(el.value) || 0)));
    else g[key] = el.value;
    if (key === "name") named = el.value.trim() !== "" && el.value.trim() !== defaultName(g);
    if (key === "base" || key === "magic") { refreshName(); if (key === "base") { draw(); return; } }
    if (e.type === "change" && (key === "type" || key === "dtype" || key === "mastery")) setPrev();
    setPrev();
  };
  dlg.addEventListener("input", onField);
  dlg.addEventListener("change", onField);
  dlg.addEventListener("submit", (e) => {
    e.preventDefault();
    const err = (t) => { dlg.querySelector("[data-gerr]").textContent = t; };
    if (g.kind === "weapon" && !g.base && !/^\d{1,2}d\d{1,3}$/i.test(String(g.dice || "1d6").trim())) return err("Damage dice look like 1d8 or 2d6.");
    if (g.kind === "weapon" && !g.base && g.vers && !/^\d{1,2}d\d{1,3}$/i.test(g.vers.trim())) return err("Two-handed dice look like 1d10, or leave it empty.");
    if ((g.extra || []).some((x) => !/^\d{1,2}d\d{1,3}$/i.test(String(x.dice).trim()))) return err("Extra damage dice look like 1d6.");   // (only weapons have extra damage)
    if (g.kind === "weapon" && !g.base && !g.dice) g.dice = "1d6";
    if (g.kind === "weapon" && !g.base && !g.dtype) g.dtype = "slashing";
    const out = cleanGear(g);
    dlg.close();
    o.onSave?.(out);
  });
  dlg.addEventListener("close", () => dlg.remove());
  draw();
  dlg.showModal();
  return dlg;
}
