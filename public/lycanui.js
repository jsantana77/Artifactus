/* The DM's lycanthropy editor: start from one of the five 5e lycanthropes or from a creature in the library (the Loup Garou, say),
   then change anything: the forms (each with its own token picture and size), the scores it raises, its defenses, traits and
   natural attacks. Saved onto the character's sheet; the DM page changes their token when their form changes. */
import { PRESET_LIST, presetCurse, curseFromCreature, cleanLyc, SIZES, ABILS, SILVER } from "./lycan.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const rid = () => Math.random().toString(36).slice(2, 8);
const AB = { str: "Str", dex: "Dex", con: "Con", int: "Int", wis: "Wis", cha: "Cha" };

/* o: { doc, who (the character's name), value (their curse, or null for a new one), creatures(): Promise<[creature]>,
        picUrl(formId, rev) -> url | null, uploadPic(formId, file) -> Promise<rev>, removePic(formId), onSave(curse) } */
export function openCurseEditor(o) {
  const doc = o.doc || document;
  let dlg = doc.querySelector("dialog.lycdlg");
  if (!dlg) { dlg = doc.createElement("dialog"); dlg.className = "lycdlg actdlg"; doc.body.appendChild(dlg); }
  let d = o.value ? JSON.parse(JSON.stringify(o.value)) : presetCurse("werewolf");
  let list = null, msg = "";
  const isNew = !o.value;

  const formChecks = (ids, key, i) => d.forms.map((f) => `<label class="check"><input type="checkbox" data-${key}form="${i}" value="${esc(f.id)}" ${ids.includes(f.id) ? "checked" : ""}> ${esc(f.name)}</label>`).join("");
  function draw() {
    const opts = (list || []).map((c, i) => `<option value="${i}">${esc(c.name || "Unnamed")}${c.cr ? ` (CR ${esc(c.cr)})` : ""}</option>`).join("");
    dlg.innerHTML = `<form class="actform lycform" method="dialog">
      <h2>${isNew ? "Curse" : "Edit the curse on"} ${esc(o.who || "this character")}</h2>
      <fieldset class="setgroup"><legend>Start from</legend>
        <div class="lycrow">${PRESET_LIST.map(([k, l]) => `<button type="button" class="btn small ${d.kind === k ? "primary" : ""}" data-preset="${k}">${l}</button>`).join("")}</div>
        <div class="lycrow"><select data-crea aria-label="A creature from your library"><option value="">${list ? (list.length ? "A creature from your library…" : "Your library has no creatures yet") : "Loading your library…"}</option>${opts}</select>
          <button type="button" class="btn small" data-fromcrea>Build from it</button></div>
        <p class="hint">A creature's forms, speeds, senses, traits and natural attacks are read from its stat block. Check them below: change anything you like.</p>
      </fieldset>
      <div class="cgrid">
        <label class="cf"><span>Name</span><input type="text" data-k="name" maxlength="60" value="${esc(d.name)}"></label>
        <label class="cf"><span>Alignment if they embrace it</span><input type="text" data-k="alignment" maxlength="40" value="${esc(d.alignment)}"></label>
      </div>
      <fieldset class="setgroup"><legend>Scores it raises <small>(if theirs is lower; in every form)</small></legend>
        <div class="lycabil">${ABILS.map((k) => `<label class="cf"><span>${AB[k]}</span><input type="number" min="3" max="30" data-ab="${k}" value="${d.abil[k] ?? ""}" placeholder="—"></label>`).join("")}</div>
      </fieldset>
      <label class="cf"><span>Damage defenses <small>(stat block wording)</small></span><input type="text" data-k="defense" maxlength="300" value="${esc(d.defense)}" placeholder="${esc(SILVER)}"></label>
      <p class="hint">Nonmagical, non-silvered bludgeoning, piercing and slashing is ignored automatically when they're attacked through the app. Use "Resists:" and "Immune:" for other types, separated by ";".</p>
      <fieldset class="setgroup"><legend>Forms</legend>
        ${d.forms.map((f, i) => `<div class="lycformrow" data-fi="${i}">
          <div class="lycrow"><label class="cf"><span>${i === 0 ? "Their own form" : "Form"}</span><input type="text" data-f="name" maxlength="30" value="${esc(f.name)}"></label>
          ${i === 0 ? '<p class="hint">Their own token picture and size.</p>' : `<label class="cf"><span>Token size</span><select data-f="size">${SIZES.map(([v, l]) => `<option value="${v}" ${Number(f.size) === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
            <label class="cf"><span>Speed</span><input type="text" data-f="speed" maxlength="40" value="${esc(f.speed)}" placeholder="Their own"></label>
            <label class="cf lycnum"><span>AC bonus</span><input type="number" min="-5" max="10" data-f="ac" value="${Number(f.ac) || 0}"></label>`}</div>
          ${i === 0 ? "" : `<div class="lycrow"><label class="check"><input type="checkbox" data-f="speak" ${f.speak ? "checked" : ""}> Can speak</label>
            <label class="check"><input type="checkbox" data-f="gear" ${f.gear ? "checked" : ""}> Can use weapons and gear</label>
            <span class="lycpic">${f.img && o.picUrl(f.id, f.img) ? `<img src="${esc(o.picUrl(f.id, f.img))}" alt="">` : ""}<button type="button" class="btn small" data-pic="${i}">${f.img ? "Change picture" : "Token picture…"}</button>${f.img ? `<button type="button" class="btn small ghost" data-picdel="${i}">Remove</button>` : ""}</span>
            <button type="button" class="x" data-delform="${i}" aria-label="Remove the ${esc(f.name)} form">×</button></div>`}
        </div>`).join("")}
        ${d.forms.length < 4 ? '<button type="button" class="btn small" data-addform>Add a form</button>' : ""}
        <input type="file" accept="image/*" data-picfile hidden>
      </fieldset>
      <fieldset class="setgroup"><legend>Traits</legend>
        ${d.traits.map((t, i) => `<div class="lyctrait" data-ti="${i}"><div class="lycrow"><input type="text" data-t="name" maxlength="50" value="${esc(t.name)}" placeholder="Name" aria-label="Trait name">
          <span class="lycforms">${formChecks(t.forms, "t", i)}</span><button type="button" class="x" data-deltrait="${i}" aria-label="Remove ${esc(t.name || "this trait")}">×</button></div>
          <textarea data-t="text" rows="2" maxlength="600" aria-label="What it does">${esc(t.text)}</textarea></div>`).join("") || '<p class="hint">No traits.</p>'}
        ${d.traits.length < 12 ? '<button type="button" class="btn small" data-addtrait>Add a trait</button>' : ""}
        <p class="hint">No form ticked: every form. In a trait's text, {dc:str} becomes 8 + their proficiency bonus + their Strength modifier (likewise dex, con…).</p>
      </fieldset>
      <fieldset class="setgroup"><legend>Natural attacks <small>(proficient; their own modifier is added)</small></legend>
        ${d.attacks.map((a, i) => `<div class="lyctrait" data-ai="${i}"><div class="lycrow">
          <input type="text" data-a="name" maxlength="40" value="${esc(a.name)}" placeholder="Bite" aria-label="Attack name">
          <input type="text" data-a="dice" maxlength="8" value="${esc(a.dice)}" placeholder="1d8" aria-label="Damage dice" class="lycdice">
          <input type="text" data-a="type" maxlength="20" value="${esc(a.type)}" placeholder="piercing" aria-label="Damage type" class="lyctype">
          <select data-a="abil" aria-label="Ability"><option value="str" ${a.abil === "str" ? "selected" : ""}>Strength</option><option value="dex" ${a.abil === "dex" ? "selected" : ""}>Dexterity</option><option value="best" ${a.abil === "best" ? "selected" : ""}>Str or Dex, the better</option></select>
          <button type="button" class="x" data-delatk="${i}" aria-label="Remove ${esc(a.name || "this attack")}">×</button></div>
          <div class="lycrow"><input type="text" data-a="extra" maxlength="60" value="${esc(a.extra)}" placeholder="Extra damage, like 4d6 necrotic" aria-label="Extra damage"><span class="lycforms">${formChecks(a.forms, "a", i)}</span></div>
          <div class="lycrow"><label class="check"><input type="checkbox" data-a="curse" ${a.curse ? "checked" : ""}> Passes on the curse <small>(a humanoid it hits makes a Con save, DC 8 + prof + Con)</small></label></div>
          ${a.curse ? "" : `<div class="lycrow"><label class="cf"><span>On a hit, the target saves</span><select data-a="sab"><option value="">No save</option>${ABILS.map((k) => `<option value="${k}" ${a.save?.ability === k ? "selected" : ""}>${AB[k]}</option>`).join("")}</select></label>
            <label class="cf"><span>DC from their</span><select data-a="sfrom">${ABILS.map((k) => `<option value="${k}" ${(a.save?.from || "str") === k ? "selected" : ""}>${AB[k]}</option>`).join("")}</select></label>
            <input type="text" data-a="stext" maxlength="120" value="${esc(a.save?.text || "")}" placeholder="On a failure: knocked prone" aria-label="What happens on a failed save"></div>`}
        </div>`).join("") || '<p class="hint">No natural attacks.</p>'}
        ${d.attacks.length < 8 ? '<button type="button" class="btn small" data-addatk>Add a natural attack</button>' : ""}
      </fieldset>
      <label class="cf"><span>Notes <small>(the player sees these too)</small></span><textarea data-k="notes" rows="2" maxlength="1500">${esc(d.notes)}</textarea></label>
      <p class="msg" data-msg role="status">${esc(msg)}</p>
      <div class="dlg-actions"><button type="button" class="btn" data-cancel>Cancel</button><button type="button" class="btn primary" data-save>${isNew ? "Curse them" : "Save the curse"}</button></div>
    </form>`;
  }
  /* what's typed, into the draft (before anything redraws) */
  function collect() {
    dlg.querySelectorAll("[data-k]").forEach((el) => { d[el.dataset.k] = el.value; });
    d.abil = {};
    dlg.querySelectorAll("[data-ab]").forEach((el) => { if (el.value !== "") d.abil[el.dataset.ab] = Number(el.value); });
    dlg.querySelectorAll("[data-fi]").forEach((row) => {
      const f = d.forms[Number(row.dataset.fi)];
      if (!f) return;
      row.querySelectorAll("[data-f]").forEach((el) => {
        const k = el.dataset.f;
        f[k] = el.type === "checkbox" ? el.checked : k === "size" || k === "ac" ? Number(el.value) || 0 : el.value;
      });
    });
    dlg.querySelectorAll("[data-ti]").forEach((row) => {
      const t = d.traits[Number(row.dataset.ti)];
      if (!t) return;
      row.querySelectorAll("[data-t]").forEach((el) => { t[el.dataset.t] = el.value; });
      t.forms = [...row.querySelectorAll("[data-tform]:checked")].map((el) => el.value);
    });
    dlg.querySelectorAll("[data-ai]").forEach((row) => {
      const a = d.attacks[Number(row.dataset.ai)];
      if (!a) return;
      const v = (k) => row.querySelector(`[data-a="${k}"]`);
      for (const k of ["name", "dice", "type", "abil", "extra"]) if (v(k)) a[k] = v(k).value;
      a.curse = !!v("curse")?.checked;
      a.forms = [...row.querySelectorAll("[data-aform]:checked")].map((el) => el.value);
      if (v("sab")) a.save = v("sab").value ? { ability: v("sab").value, from: v("sfrom").value, text: v("stext").value } : null;
    });
  }
  const redraw = () => { draw(); };

  let picFor = -1;
  dlg.onclick = async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    collect();
    msg = "";
    if (b.dataset.preset) {
      if (!isNew && !confirm("Start again from this lycanthrope? Your changes to this curse go.")) return;
      const keep = d.form;
      d = presetCurse(b.dataset.preset);
      if (d.forms.some((f) => f.id === keep)) d.form = keep;
      redraw(); return;
    }
    if (b.dataset.fromcrea !== undefined) {
      const i = dlg.querySelector("[data-crea]").value;
      if (i === "" || !list?.[Number(i)]) { msg = "Choose a creature first."; redraw(); return; }
      if (!isNew && !confirm("Rebuild this curse from that creature? Your changes to it go.")) return;
      d = curseFromCreature(list[Number(i)]);
      msg = `Built from ${list[Number(i)].name}. Check the forms, traits and attacks.`;
      redraw(); return;
    }
    if (b.dataset.addform !== undefined) { d.forms.push({ id: `f${rid()}`.slice(0, 6), name: "Beast", size: 0, speed: "", ac: 0, speak: false, gear: false, img: 0 }); redraw(); return; }
    if (b.dataset.delform) { const f = d.forms[Number(b.dataset.delform)]; d.forms.splice(Number(b.dataset.delform), 1); for (const x of [...d.traits, ...d.attacks]) x.forms = x.forms.filter((id) => id !== f.id); if (d.form === f.id) d.form = "h"; redraw(); return; }
    if (b.dataset.addtrait !== undefined) { d.traits.push({ id: rid(), name: "", text: "", forms: [] }); redraw(); return; }
    if (b.dataset.deltrait) { d.traits.splice(Number(b.dataset.deltrait), 1); redraw(); return; }
    if (b.dataset.addatk !== undefined) { d.attacks.push({ id: rid(), name: "Bite", forms: d.forms.filter((f) => f.id !== "h").map((f) => f.id), dice: "1d6", type: "piercing", abil: "str", extra: "", curse: false, save: null }); redraw(); return; }
    if (b.dataset.delatk) { d.attacks.splice(Number(b.dataset.delatk), 1); redraw(); return; }
    if (b.dataset.pic) { picFor = Number(b.dataset.pic); dlg.querySelector("[data-picfile]").click(); return; }
    if (b.dataset.picdel) { const f = d.forms[Number(b.dataset.picdel)]; if (f) { o.removePic?.(f.id); f.img = 0; } redraw(); return; }
    if (b.dataset.cancel !== undefined) { dlg.close(); return; }
    if (b.dataset.save !== undefined) {
      const out = cleanLyc({ ...d, on: true, t: d.t || Date.now() });
      if (!out) return;
      dlg.close();
      o.onSave(out);
      return;
    }
    if (b.closest("[data-curse]") || e.target.matches('[data-a="curse"]')) redraw();
  };
  dlg.onchange = (e) => {
    if (e.target.matches("[data-picfile]")) {
      const file = e.target.files?.[0], f = d.forms[picFor];
      e.target.value = "";
      if (!file || !f) return;
      collect();
      msg = "Uploading the picture…";
      redraw();
      o.uploadPic(f.id, file).then((rev) => { f.img = rev; msg = "Picture saved. It shows on their token in this form."; redraw(); })
        .catch((err) => { msg = `Couldn't upload the picture: ${err.message || "unknown error"}`; redraw(); });
      return;
    }
    if (e.target.matches('[data-a="curse"]') || e.target.matches('[data-f="name"]')) { collect(); redraw(); }
  };
  draw();
  if (!dlg.open) dlg.showModal();
  Promise.resolve(o.creatures?.()).then((l) => { list = (l || []).filter((c) => c && c.name); if (dlg.open) { collect(); redraw(); } }).catch(() => { list = []; if (dlg.open) { collect(); redraw(); } });
}
