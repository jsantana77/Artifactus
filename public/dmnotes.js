/* The DM's Notes tab: an idea bank for puzzles, plot points, challenges and the rest that aren't part of a session plan yet.
   For the DM only (players never receive it). Each note has a kind, a status (idea, ready, used), an optional session it's meant
   for, and can be pinned; search and the kind and status buttons narrow the list; "Save as PDF" makes a document of them.
   Saved per campaign (dmnotes/CODE), with compare-and-set on its revision: if another of the DM's screens changed it meanwhile,
   both sets of changes are kept, note by note. */
import { call, esc, uid } from "./common.js";
import { openNotesDoc } from "./chardoc.js";

export const DM_KINDS = [["puzzle", "Puzzles"], ["plot", "Plot points"], ["challenge", "Challenges"], ["encounter", "Encounters"], ["npc", "NPCs"], ["place", "Places"], ["loot", "Loot"], ["", "Other"]];
export const DM_STATUS = [["idea", "Idea"], ["ready", "Ready to use"], ["used", "Used"]];
const kindName = (k) => (DM_KINDS.find(([x]) => x === (k || "")) || ["", "Other"])[1];
const statusName = (k) => (DM_STATUS.find(([x]) => x === k) || DM_STATUS[0])[1];

export function mountDmNotes(root, { room, pin, toast = () => {}, campaignName = () => "" }) {
  let doc = { rev: 0, notes: [] }, loaded = false, q = "", kind = "all", status = "open", timer = null, saving = false, again = false;
  const dirty = new Set(), gone = new Set();   // notes changed or deleted here since the last save
  root.innerHTML = `
    <div class="dnwrap">
      <div class="notebar">
        <button class="btn primary" type="button" data-act="add">New note</button>
        <input type="search" data-q placeholder="Search your notes" aria-label="Search your notes">
        <select data-status aria-label="Which notes"><option value="open">Ideas and ready</option><option value="all">Everything</option>${DM_STATUS.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select>
        <button class="btn" type="button" data-act="pdf" title="A document of the notes shown, pinned first, then by kind">Save as PDF</button>
        <span class="sync" data-sync>Loading…</span>
      </div>
      <div class="seg notekinds" role="group" aria-label="Kind">${[["all", "All"], ...DM_KINDS].map(([k, l]) => `<button type="button" data-kind="${k}" aria-pressed="${k === "all"}">${l}</button>`).join("")}</div>
      <p class="hint" style="margin:.2rem 0 .7rem">Puzzles, plot points, challenges and anything else you think of between sessions. Only you see these.</p>
      <div class="dnlist" data-list></div>
    </div>`;
  const listEl = root.querySelector("[data-list]"), syncEl = root.querySelector("[data-sync]");
  const typing = () => { const a = root.ownerDocument.activeElement; return listEl.contains(a) && a.matches("input, textarea"); };
  const shown = () => {
    const needle = q.trim().toLowerCase();
    return doc.notes.filter((n) => (kind === "all" || (n.kind || "") === kind)
      && (status === "all" || (status === "open" ? n.status !== "used" : (n.status || "idea") === status))
      && (!needle || `${n.title} ${n.body} ${n.session || ""}`.toLowerCase().includes(needle)))
      .sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0));
  };
  function render(force) {
    if (!force && typing()) return;
    const list = shown();
    listEl.innerHTML = list.map((n) => `
      <article class="note dnote ${n.pin ? "pinned" : ""} st-${esc(n.status || "idea")}" data-id="${esc(n.id)}">
        <div class="nhead"><input type="text" class="ntitle" data-f="title" value="${esc(n.title)}" placeholder="Title" maxlength="100" aria-label="Note title">
          <button class="btn small ghost npin" type="button" data-act="pin" aria-pressed="${!!n.pin}" title="${n.pin ? "Unpin" : "Pin to the top"}" aria-label="${n.pin ? "Unpin" : "Pin"} ${esc(n.title || "this note")}">★</button></div>
        <div class="dnmeta">
          <select data-f="kind" aria-label="Kind">${DM_KINDS.map(([k, l]) => `<option value="${k}" ${(n.kind || "") === k ? "selected" : ""}>${l}</option>`).join("")}</select>
          <select data-f="status" aria-label="Status">${DM_STATUS.map(([k, l]) => `<option value="${k}" ${(n.status || "idea") === k ? "selected" : ""}>${l}</option>`).join("")}</select>
          <input type="text" data-f="session" value="${esc(n.session || "")}" placeholder="For a session? (e.g. Session 4)" maxlength="60" aria-label="Which session it's for">
        </div>
        <textarea class="nbody" data-f="body" rows="4" maxlength="8000" placeholder="The idea: how it works, the clue, the twist, what it needs…" aria-label="Note text">${esc(n.body)}</textarea>
        <button class="btn small ghost danger" type="button" data-act="del">Delete</button>
      </article>`).join("") || `<p class="empty">${!loaded ? "Loading…" : doc.notes.length ? "No notes match." : "No notes yet. Jot down the next puzzle, twist or challenge here before it slips away."}</p>`;
  }
  const setSync = (t, bad = false) => { syncEl.textContent = t; syncEl.classList.toggle("bad", bad); };

  async function load() {
    try {
      const r = await call(`dmnotes/${room}`, { pin });
      doc = { rev: r.rev || 0, notes: Array.isArray(r.notes) ? r.notes : [] };
      loaded = true;
      setSync("Saved");
      render();
    } catch (err) { setSync(err.message || "Couldn't load", true); }
  }
  /* Saving: send ours; if the server's copy moved on, take theirs and lay our changed notes over it, then try again. */
  async function save() {
    if (saving) { again = true; return; }
    saving = true;
    setSync("Saving…");
    try {
      for (let tries = 0; tries < 4; tries++) {
        try {
          const r = await call(`dmnotes/${room}`, { method: "PUT", body: { rev: doc.rev, notes: doc.notes }, pin });
          doc.rev = r.rev;
          dirty.clear(); gone.clear();
          setSync("Saved");
          break;
        } catch (err) {
          if (err.status !== 409 || !err.data?.current) throw err;
          const theirs = err.data.current, mine = new Map(doc.notes.map((n) => [n.id, n]));
          const merged = (theirs.notes || []).filter((n) => !gone.has(n.id)).map((n) => (dirty.has(n.id) && mine.has(n.id) ? mine.get(n.id) : n));
          for (const n of doc.notes) if (dirty.has(n.id) && !merged.some((x) => x.id === n.id)) merged.unshift(n);   // (new here)
          doc = { rev: theirs.rev || 0, notes: merged };
        }
      }
    } catch (err) { setSync("Offline, retrying…", true); clearTimeout(timer); timer = setTimeout(save, 4000); }
    finally {
      saving = false;
      render();
      if (again) { again = false; save(); }
    }
  }
  const later = (ms = 700) => { setSync("Saving…"); clearTimeout(timer); timer = setTimeout(save, ms); };
  const noteOf = (el) => doc.notes.find((n) => n.id === el.closest("[data-id]")?.dataset.id);

  root.addEventListener("input", (e) => {
    if (e.target.matches("[data-q]")) { q = e.target.value; render(true); return; }
    const f = e.target.dataset.f, n = f && noteOf(e.target);
    if (!n || e.target.tagName === "SELECT") return;
    n[f] = e.target.value;
    n.t = Date.now();
    dirty.add(n.id);
    later();
  });
  root.addEventListener("change", (e) => {
    if (e.target.matches("[data-status]")) { status = e.target.value; render(true); return; }
    const f = e.target.dataset.f, n = f && noteOf(e.target);
    if (!n || e.target.tagName !== "SELECT") return;
    n[f] = e.target.value;
    n.t = Date.now();
    dirty.add(n.id);
    later(150);
    if (f === "status" && e.target.value === "used" && status === "open") toast("Marked used. It's under “Used” or “Everything” now.");
    render(true);
  });
  root.addEventListener("click", (e) => {
    const kb = e.target.closest("[data-kind]");
    if (kb) { kind = kb.dataset.kind; root.querySelectorAll("[data-kind]").forEach((x) => x.setAttribute("aria-pressed", x === kb)); render(true); return; }
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    if (act === "add") {
      if (!loaded) return;
      const n = { id: uid(), title: "", body: "", kind: kind === "all" ? "" : kind, status: "idea", session: "", t: Date.now() };
      doc.notes.unshift(n);
      dirty.add(n.id);
      if (status !== "all" && status !== "open" && status !== "idea") { status = "open"; root.querySelector("[data-status]").value = "open"; }
      render(true);
      listEl.querySelector(`[data-id="${n.id}"] .ntitle`)?.focus();
      later();
      return;
    }
    if (act === "pdf") {
      const camp = campaignName() || "";
      const w = openNotesDoc({ notes: shown(), kinds: DM_KINDS, kicker: "DM notes", title: camp ? `${camp}: ideas and notes` : "Ideas and notes",
        meta: (n) => [kindName(n.kind), statusName(n.status || "idea"), n.session ? `for ${n.session}` : ""].filter(Boolean).join(" · ") });
      if (!w) toast("The document didn't open. Allow pop-ups for this site, then try again.");
      return;
    }
    const n = noteOf(b);
    if (!n) return;
    if (act === "pin") { if (n.pin) delete n.pin; else n.pin = true; dirty.add(n.id); later(150); render(true); }
    else if (act === "del") {
      if (!confirm(`Delete “${n.title || "this note"}”?`)) return;
      doc.notes = doc.notes.filter((x) => x !== n);
      gone.add(n.id); dirty.delete(n.id);
      later(150);
      render(true);
    }
  });
  load();
  return { reload: load, flush: () => { if (dirty.size || gone.size) { clearTimeout(timer); return save(); } return Promise.resolve(); }, pending: () => !!(dirty.size || gone.size || saving) };
}
