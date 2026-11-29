/* The monster library: the SRD 5.1 monsters shipped with the app, and every creature from all the campaigns on your DM account.
   Browse, search, preview a stat block, and add a copy to this campaign's NPCs & Enemies. */
import { esc, call, getAccount } from "./common.js";

const SRD_CREDIT = "Monster stat blocks from the System Reference Document 5.1 by Wizards of the Coast LLC, licensed under the Creative Commons Attribution 4.0 International License.";
let srd = null;
export const loadSrd = () => (srd ||= fetch("/srd-monsters.json").then((r) => { if (!r.ok) throw new Error("The monster list couldn't be loaded."); return r.json(); }).then((d) => d.monsters || []).catch((e) => { srd = null; throw e; }));
const crNum = (cr) => { const s = String(cr || "").trim(); if (s.includes("/")) { const [a, b] = s.split("/").map(Number); return b ? a / b : 0; } return Number(s) || 0; };
const BANDS = [["", "Any challenge"], ["0-1", "CR 0 to 1"], ["2-4", "CR 2 to 4"], ["5-10", "CR 5 to 10"], ["11-16", "CR 11 to 16"], ["17-30", "CR 17 and up"]];

/* o: { doc, room, card(creature) -> HTML, onAdd(creature), toast } */
export function openMonsterLibrary(o) {
  const doc = o.doc || document;
  const dlg = doc.createElement("dialog");
  dlg.className = "mondlg";
  doc.body.appendChild(dlg);
  let tab = "srd", q = "", band = "", list = [], open = "", note = "";
  const added = new Set();
  dlg.innerHTML = `<div class="monhead"><h2>Monster library</h2><button type="button" class="btn small" data-close>Close</button></div>
    <div class="seg" role="group" aria-label="Library"><button type="button" data-tab="srd" aria-pressed="true">Monster compendium (SRD 5.1)</button><button type="button" data-tab="mine" aria-pressed="false">From your campaigns</button></div>
    <div class="monfilters"><input type="search" data-mq placeholder="Search by name or kind" aria-label="Search monsters"><select data-mb aria-label="Challenge rating">${BANDS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></div>
    <p class="hint" data-mnote role="status"></p><ul class="monlist" data-ml></ul><p class="hint moncredit" data-mcredit></p>`;
  const $ = (s) => dlg.querySelector(s);
  async function load() {
    $("[data-mnote]").textContent = "Loading…";
    try {
      if (tab === "srd") { list = (await loadSrd()).map((c) => ({ c, from: "" })); note = ""; }
      else {
        const acct = getAccount();
        if (!acct?.token) { list = []; note = "Sign in to your DM account on the home page to see the creatures from all your campaigns here."; }
        else {
          const r = await call("account/bestiary", { acct: acct.token });
          list = (r.creatures || []).map((x) => ({ c: x.creature, from: x.campaign === o.room ? `${x.campaignName} (this campaign)` : x.campaignName }));
          note = list.length ? (r.truncated ? "Your campaigns hold a lot of creatures: only the first ones are shown." : "") : "No creatures in your campaigns yet.";
        }
      }
    } catch (err) { list = []; note = err.message || "That couldn't be loaded."; }
    draw();
  }
  function draw() {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const [lo, hi] = band ? band.split("-").map(Number) : [null, null];
    const hits = list.filter(({ c, from }) => {
      const hay = `${c.name} ${c.kind} ${c.tags} ${from}`.toLowerCase();
      if (words.some((w) => !hay.includes(w))) return false;
      if (band) { const n = crNum(c.cr); if (n < lo || n > hi + 0.99) return false; }
      return true;
    }).sort((a, b) => a.c.name.localeCompare(b.c.name));
    const shown = hits.slice(0, 150);
    $("[data-mnote]").textContent = note || `${hits.length} ${hits.length === 1 ? "creature" : "creatures"}${hits.length > shown.length ? `, showing the first ${shown.length}: search to narrow it down` : ""}.`;
    $("[data-ml]").innerHTML = shown.map(({ c, from }, i) => {
      const key = `${from}|${c.id}`;
      return `<li data-key="${esc(key)}"><div class="monrow"><button type="button" class="monname" data-prev aria-expanded="${open === key}">${esc(c.name)}</button>
        <small>${c.cr ? `CR ${esc(c.cr)} · ` : ""}${esc(c.kind || (c.type === "npc" ? "NPC" : "Creature"))}${from ? ` · ${esc(from)}` : ""}</small>
        <button type="button" class="btn small ${added.has(key) ? "" : "primary"}" data-add ${added.has(key) ? "disabled" : ""}>${added.has(key) ? "Added" : "Add to this campaign"}</button></div>
        ${open === key ? `<div class="monprev">${o.card(c)}</div>` : ""}</li>`;
    }).join("");
    $("[data-mcredit]").textContent = tab === "srd" ? SRD_CREDIT : "";
  }
  const find = (key) => list.find(({ c, from }) => `${from}|${c.id}` === key);
  dlg.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) { dlg.close(); return; }
    const t = e.target.closest("[data-tab]");
    if (t) { tab = t.dataset.tab; dlg.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-pressed", b === t)); open = ""; load(); return; }
    const li = e.target.closest("[data-key]");
    if (!li) return;
    const key = li.dataset.key, hit = find(key);
    if (!hit) return;
    if (e.target.closest("[data-prev]")) { open = open === key ? "" : key; draw(); return; }
    if (e.target.closest("[data-add]")) {
      o.onAdd(JSON.parse(JSON.stringify(hit.c)));
      added.add(key);
      o.toast?.(`${hit.c.name} added to this campaign's NPCs & Enemies.`);
      draw();
    }
  });
  $("[data-mq]").addEventListener("input", (e) => { q = e.target.value; draw(); });
  $("[data-mb]").addEventListener("change", (e) => { band = e.target.value; draw(); });
  dlg.addEventListener("close", () => dlg.remove());
  dlg.showModal();
  load();
  return dlg;
}
