import { call, getAccount, clearAccount, esc } from "./common.js";
import { SheetStore, mountBook, mountNotes } from "./sheet.js";
import { mountChar, charOf } from "./charsheet.js";
import { Library } from "./library.js";
import { openItemLibrary } from "./itemlib.js";
import { addOwnItem, payCoins, priceText, coinsText, ITEMS_MAX } from "./npcgear.js";

const $ = (s) => document.querySelector(s);
const acct = getAccount();
const id = new URLSearchParams(location.search).get("id") || "";
if (!acct) { location.replace("/"); throw new Error("Not signed in"); }
if (!id) { location.replace("home.html"); throw new Error("No character"); }

let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 3500);
}

/* The character lives in the player's own library, so it follows them from campaign to campaign. */
const store = new SheetStore(null, id, { acct: acct.token }, `account/char/${id}`);
const library = new Library("");   // no campaign here: only the spell list shipped with the app, if there is one
library.load();

/* There's no map token here, so hit points are kept on the sheet itself (a table's token takes them up when it has none). */
const sheetHp = {
  get() { const cb = charOf(store.view).combat; return { hp: cb.hp ?? null, maxHp: cb.maxHp ?? null, pending: false }; },
  async set(hp, maxHp) { store.mutate((d) => { const cb = charOf(d).combat; cb.hp = hp; if (maxHp != null) cb.maxHp = maxHp; }); return " Saved."; },
};
/* Equipment: the item library is here until the character is in a campaign; then the DM's Inventory tab holds what they carry. */
let playing = { campaign: "", pending: "", s0: false };
/* The portrait lives beside the character in the player's library, so it goes with them into every campaign. */
const portraitApi = {
  async load() { const r = await fetch(`/api/account/portrait/${encodeURIComponent(id)}`, { headers: { "x-acct": acct.token }, cache: "no-store" }); return r.ok ? r.blob() : null; },
  save: (blob) => call(`account/portrait/${encodeURIComponent(id)}`, { method: "PUT", body: blob, acct: acct.token }),
  remove: () => call(`account/portrait/${encodeURIComponent(id)}`, { method: "DELETE", acct: acct.token }),
};
const charApi = mountChar($("#paneSheet"), store, { hp: sheetHp, equipment: { status: () => playing, openLibrary }, portrait: portraitApi, name: () => name,
  stage: () => (playing.campaign ? (playing.s0 ? "s0" : "live") : ""), pickItem: (onPick) => openItemLibrary({ doc: document, who: "char", pick: true, onAdd(item) { onPick(item); return `${item.name} attached.`; } }) });
async function openLibrary() {
  await loadName();   // (the DM may have let them in since this page opened)
  if (playing.campaign && !playing.s0) { toast(`This character is in ${playing.campaign} now: your DM keeps your inventory there.`); return; }
  openItemLibrary({ doc: document, who: "char",
    onAdd(item, { pay }) {
      const c = charOf(store.view), cost = (Number(item.price) || 0) * item.qty;
      if ((c.items || []).length >= ITEMS_MAX) throw new Error(`That's the most items a character can carry here (${ITEMS_MAX}).`);
      if (item.gear && (c.gear || []).length >= 30) throw new Error("Your sheet already has 30 weapons, shields and foci. Remove one under Weapons and attacks first.");
      if (pay && cost && !payCoins(c.coins, cost, item.coin)) throw new Error(`Not enough coins: that's ${priceText(cost, item.coin)}, and you have ${coinsText(c.coins)}.`);
      store.mutate((d) => {
        const ch = charOf(d);
        if ((ch.items || []).some((x) => x.id === item.id)) return;
        if (pay && cost) { const left = payCoins(ch.coins, cost, item.coin); if (!left) return; Object.assign(ch.coins, left); }
        addOwnItem(ch, item);
      });
      return `${item.name}${item.qty > 1 ? ` ×${item.qty}` : ""} added to your equipment.${pay && cost ? ` You paid ${priceText(cost, item.coin)}.` : ""}`;
    } });
}
mountBook($("#paneSpells"), store, { canEdit: true, library });
mountNotes($("#paneNotes"), store, { canEdit: true, name: () => name });

store.subscribe(() => {
  if (store.status === "auth") { clearAccount(); location.replace("/"); }
});
store.load();
/* Arriving from "Step by step, with help" on the home page: open the guide once the sheet has loaded. */
if (new URLSearchParams(location.search).get("guide") === "1") {
  history.replaceState(null, "", `character.html?id=${encodeURIComponent(id)}`);   // (a reload shouldn't open it again)
  const off = store.subscribe(() => { if (store.loaded) { off(); queueMicrotask(() => charApi.openGuide()); } });
}
window.addEventListener("beforeunload", (e) => { if (store.ops.length || store.saving) { e.preventDefault(); e.returnValue = ""; } });

/* ----- tabs ----- */
function setTab(t) {
  document.querySelectorAll(".hometabs [data-tab]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.tab === t));
  $("#paneSheet").hidden = t !== "sheet";
  $("#paneSpells").hidden = t !== "spells";
  $("#paneNotes").hidden = t !== "notes";
}
document.querySelector(".hometabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab]");
  if (b) setTab(b.dataset.tab);
});

/* ----- name ----- */
let name = "";
async function loadName() {
  try {
    const r = await call("account/me", { acct: acct.token });
    const c = (r.characters || []).find((x) => x.id === id);
    if (!c) { location.replace("home.html"); return; }
    name = c.name;
    $("#charName").textContent = name;
    document.title = `${name} · DM Table`;
    const mine = (r.playing || []).filter((p) => p.charId === id);
    const act = mine.find((p) => p.status === "active");
    const next = { campaign: act?.campaign || "", pending: mine.find((p) => p.status === "pending")?.campaign || "", s0: act?.stage === "s0" };
    if (JSON.stringify(next) !== JSON.stringify(playing)) { playing = next; charApi.redraw(); }
  } catch (err) {
    if (err.status === 401) { clearAccount(); location.replace("/"); }
  }
}
loadName();

const dlg = $("#dlg");
$("#renameBtn").onclick = () => {
  dlg.innerHTML = `
    <form>
      <h2>Rename character</h2>
      <div class="field"><label for="r_name">Name</label><input id="r_name" name="name" type="text" maxlength="60" value="${esc(name)}" required autofocus></div>
      <div class="dlg-actions"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary">Save</button></div>
    </form>`;
  dlg.querySelector("[data-close]").onclick = () => dlg.close();
  dlg.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await call(`account/characters/${id}`, { method: "PUT", body: { name: new FormData(e.target).get("name") }, acct: acct.token });
      dlg.close();
      await loadName();
    } catch (err) { toast(err.message); }
  };
  dlg.showModal();
};
window.__started = true;
