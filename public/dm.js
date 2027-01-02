import { setupDmLayout } from "./dmlayout.js";
import { openItemLibrary } from "./itemlib.js";
import { readItemFile, downloadItems } from "./itemio.js";
import { tacticsFor, tacticsHTML, dangerOf, diceAvg } from "./tactics.js";
import { pcFromSheet, parseBonus, parseDamageText } from "./actionrules.js";
import { isCollapsed, setCollapsed } from "./dmlayout.js";
import { splitPop, openTab } from "./popmenu.js";
import { overCap, withGear, plainStats, hasGearAttacks, isEquipped, creatureWeaponAttack, RARITIES, COINS, COIN_CP, DESC_MAX, priceOf, priceText, payCoins, coinsText, coinsCp, itemMetaHTML, powersHTML, cleanPowers, cleanHist, POWER_PER } from "./npcgear.js";
import { homebrewItems, hbState, decide } from "./homebrew.js";
import { classList, setClasses, canAddClass, prereqText, mcSlots, hitDiceText } from "./multiclass.js";
import { CLASS_LIST } from "./subclasses.js";
import { areaFrom } from "./aoe.js";
import { placeArea } from "./aoeui.js";
import { oaTriggers, engagedIds, reachFromAttacks, sideOf } from "./engage.js";
import { weaponOf, gearAttack, PROPS, DTYPES, cleanGear } from "./gear.js";
import { featTotals } from "./feats.js";
import { subclassEffects } from "./subeffects.js";
import { gearSummary, syncGearFromItems } from "./gear.js";
import { openGearBuilder } from "./gearui.js";
import { effAbilities, raceView } from "./races.js";
import { call, uid, esc, clamp, TYPES, OBJECT_ICONS, OBJECT_SHAPES, OBJECT_TINTS, OBJECT_PRESETS, STRUCT_SHAPES, MapView, pingColor, PING_TTL, defaultPersp, FT_PER_SQUARE, turnKey, MIN_SQUARE, autoLineWidth, OBJECT_MIN, OBJECT_MAX, PERSON_MIN, PERSON_MAX } from "./common.js";
import { mountRoller, rand, rig as diceRig } from "./dice.js";
import { SheetStore, mountBook, mountNotes, blankSheet } from "./sheet.js";
import { Library, parseSpells } from "./library.js";
import { openPopout } from "./popout.js";
import { mountChar, charOf, mod, profBonus } from "./charsheet.js";
import { classInfo, slotsFor, slotText, hpPerLevel, hitDiceFor, LEVEL_MAX } from "./levelup.js";
import { mountCampaign } from "./campaign-ui.js";
import { mountCreatures } from "./creatures.js";
import { mountCombatPanel, pcCardHTML, pcStats, partyGlanceHTML, bindOpenState } from "./combat.js";
import { refreshRollBars } from "./creaturerolls.js";
import { openActionDialog, resultHTML, surgeHTML, ord as ordinal } from "./actions.js";
import { merge3, applyInPlace, clone, deepEq } from "./merge.js";
import { openPanoOverlay } from "./panoview.js";
import { mountLocations } from "./locations.js";
import { mountDmNotes } from "./dmnotes.js";
import { logHTML, totalsHTML, LOG_MAX } from "./combatlog.js";
import { lycOf } from "./lycan.js";
import { openCurseEditor } from "./lycanui.js";
import { tablesOf } from "./surge.js";
import { openSurgeTables } from "./surgeui.js";

const popDocs = new Set();   // the pages of any pop-out windows (the map, the combat window) that are open
// Looks in this page first, then in the pop-out windows, so every control keeps working wherever it is.
const $ = (s, r) => {
  if (r) return r.querySelector(s);
  const here = document.querySelector(s);
  if (here) return here;
  for (const d of popDocs) { const f = d.querySelector(s); if (f) return f; }
  return null;
};
const saved = JSON.parse(localStorage.getItem("dmTable") || "null");
if (!saved) { location.replace("/"); throw new Error("No table"); }
const { room, pin } = saved;
const viaAccount = saved.via === "account";   // signed in with a DM account (otherwise: table code and PIN)

let state = null;
let tab = "map";
let selId = null;
let selGroup = new Set();   // several tokens selected together (box or Shift+click): they move and turn together
let localMap = null;
let newType = "pc";
const localImgs = new Map();
let mode = "none", paintTool = "reveal";   // map tool: none | fog | align | shape
let shareDm = localStorage.getItem("shareDm:" + room) === "1";
/* Tap-to-roll on NPC and enemy cards: a roll appears under the creature's own name in the roll feed when the DM shares their rolls. */
const rollHooks = {
  post(r) { if (shareDm) call(`roll/${room}`, { method: "POST", body: { dm: true, ...r }, pin }).catch(() => {}); },
  use: (info) => dmUseAction(info),
  getShare: () => shareDm,
  setShare(on) {
    shareDm = !!on;
    localStorage.setItem("shareDm:" + room, shareDm ? "1" : "0");
    const box = document.getElementById("shareDm");
    if (box) box.checked = shareDm;
  },
};

/* ---------- map ---------- */
const dragFrom = new Map();   // where a dragged token started (for opportunity attacks)
const mv = new MapView($("#stage"), {
  interactive: true,
  emptyText: "Upload a map to get started.",
  onMove(id, x, y) {
    const e = ent(id);
    if (!e) return;
    if (!dragFrom.has(id)) dragFrom.set(id, [e.x, e.y]);
    e.x = x; e.y = y;
    bump(); scheduleSave(300);
  },
  onMoveEnd(id, x, y) {
    const e = ent(id);
    if (!e) return;
    const from = dragFrom.get(id) || [e.x, e.y];
    dragFrom.delete(id);
    e.x = x; e.y = y;
    bump(); scheduleSave(300);
    checkOA(id, [from, [x, y]]);
  },
  onSelect(id) { select(id); },
  onMoveGroup(moves) {   // dragged one token of a selected group: they all moved by the same amount
    for (const m of moves) { const e = ent(m.id); if (e) { e.x = m.x; e.y = m.y; } }
    dragFrom.clear();
    bump(); scheduleSave(300);
    for (const m of moves) checkOA(m.id, [[m.x0, m.y0], [m.x, m.y]]);
  },
  onToggleSelect(id) {   // Shift+click: add a token to the selection, or take it out
    if (!selGroup.size && selId) selGroup.add(selId);
    if (selGroup.has(id)) { selGroup.delete(id); if (selId === id) selId = [...selGroup][0] || null; }
    else { selGroup.add(id); selId = id; }
    if (selGroup.size < 2) selGroup.clear();
    renderMap(); renderTokens(); groupNote();
  },
  onBoxSelect(ids, add) {   // dragged a box on the map (Shift+drag, or with Select area on)
    const set = add ? new Set([...(selGroup.size ? selGroup : selId ? [selId] : []), ...ids]) : new Set(ids);
    selGroup = set.size > 1 ? set : new Set();
    selId = set.size ? (set.has(selId) ? selId : [...set][0]) : null;
    renderMap(); renderTokens(); groupNote();
  },
  onRotate(id, deg) {   // dragged the round handle above the selected token
    const e = ent(id);
    if (!e) return;
    e.rot = deg;
    changed();
  },
  onResize(id, p) {   // dragged a handle on the selected token
    const e = ent(id);
    if (!e) return;
    if (e.type === "object") { e.w = p.w; e.h = p.h; } else e.size = p.w;
    e.x = p.x; e.y = p.y;
    changed();
  },
  onEdit(id) { editToken(id); },
  onFogStroke() { scheduleFogUpload(); },
  onGridMove() { gridChanged(); },
  onShapeChange() { gridChanged(); updateShapeButtons(); },
  onDraftChange() { updateShapeButtons(); },
  imgUrl(e) {
    if (!e.img) return null;
    const key = e.imgAs || e.id;   // (a cursed character in another form shows that form's picture)
    const l = localImgs.get(key);
    return l && l.rev === e.img ? l.url : `/api/img/${room}/${key}?v=${e.img}`;
  },
});

const ent = (id) => state.ents.find((e) => e.id === id);

/* ---------- saving ---------- */
let timer = null, saving = false, dirty = false;
let locs = null;   // saved locations (see locations.js); told about every change so the active one stays up to date
const bump = () => { state.rev = (state.rev || 0) + 1; dirty = true; locs?.touch(); };

function setSync(text, bad = false) {
  const s = $("#sync");
  s.textContent = text;
  s.classList.toggle("bad", bad);
}

function scheduleSave(delay = 250) {
  dirty = true;
  if (timer) return;
  setSync("Saving…");
  timer = setTimeout(() => { timer = null; flush(); }, delay);
}

/* ---------- two DM screens at once ----------
   Every save says which version of the table it was built on (state.ver). If the other screen saved first, the server turns this one
   away with its current copy, and we merge our changes into it (see merge.js) and save again. We also ask the server every couple of
   seconds whether the other screen changed anything. `synced` is the last copy we know the server has. */
let synced = null;
const unsaved = () => dirty || saving || timer;

/* Fill in anything an older or newer copy of the table lacks, so the rest of the page can count on it. It is applied to every copy we
   compare (ours, the server's, and the one we last synced), so a missing value and its default never look like a difference. */
function normalizeState(s = state) {
  s.ver ??= 0;   // (a table saved before two-screen editing has no version yet)
  s.ents ||= []; s.inv ||= {}; s.init ||= { list: [], turnId: null, round: 1, on: false };
  s.grid ||= { on: false, size: 60, snap: false };
  s.fog ||= { on: false, rev: 0 };
  s.grid.opacity ??= 0.3;
  s.grid.ox ||= 0; s.grid.oy ||= 0;
  s.grid.areas ||= [];
  s.feedOn ??= false;
  s.campRev ??= 0;
  s.freeExplore ??= false;
  s.autoJoin ??= false;
  s.autoApprove ??= false;
  s.moveResults ||= {};
  s.locId ??= "";
  s.locName ??= "";
  s.objectives ||= [];
  s.inv.stash ||= []; s.inv.dm ||= [];
  return s;
}

/* Bring the other screen's copy into ours, keeping our own unsaved changes. Returns true if something on screen should be redrawn. */
function absorb(raw) {
  const theirs = normalizeState(clone(raw));
  const mine = clone(state);
  const merged = merge3(synced || theirs, mine, theirs);
  merged.ver = theirs.ver;
  merged.rev = Math.max(Number(mine.rev) || 0, Number(theirs.rev) || 0);
  const stillOurs = !deepEq({ ...merged, rev: 0 }, { ...theirs, rev: 0 });   // do we hold changes the server doesn't have?
  const visible = applyInPlace(state, merged);
  normalizeState();
  synced = clone(theirs);
  if (stillOurs) dirty = true;
  return visible;
}

/* Redraw everything the way changed() does, without counting it as one of our own changes. */
function renderRemote() {
  renderMap();
  renderSide();
  announceNoticed();
  if (tab === "inv") renderInv();
  if (partyShown()) { renderParty(); renderGlance(); }
  if (tab === "obj") renderObjectives();
  if (tab === "loc") locs?.render();
}

let pointerDown = false;
for (const [ev, v] of [["pointerdown", true], ["pointerup", false], ["pointercancel", false]]) window.addEventListener(ev, () => { pointerDown = v; }, true);
window.addEventListener("blur", () => { pointerDown = false; });

let pollBusy = false;
async function pollState() {
  if (!state || !synced || pollBusy || saving || document.hidden) return;
  if (pointerDown || fogPending) return;   // never move things under a finger, or over fog that is still being painted
  pollBusy = true;
  try {
    const r = await call(`dmstate/${room}?ver=${state.ver || 0}`, { pin });
    if (r.same || !r.state || saving || pointerDown || fogPending) return;
    if (absorb(r.state)) renderRemote();
    if (dirty) scheduleSave();
  } catch { /* offline: the next poll tries again */ }
  finally { pollBusy = false; }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) { pollState(); pollVersions(); } });

/* The saved locations, campaign and NPC library: a quick look at their versions, and a refresh of any the other screen changed. */
async function pollVersions() {
  if (document.hidden || !state) return;
  try {
    const v = await call(`versions/${room}`, { pin });
    for (const [key, mod] of [["locs", locs], ["camp", campaign], ["bestiary", creatures]]) {
      const mine = mod?.rev?.();
      if (v[key] != null && mine != null && v[key] !== mine) mod.refresh();
    }
  } catch { /* try again next time */ }
}

async function flush() {
  if (saving || !dirty) return;
  saving = true; dirty = false;
  let failed = false;
  try {
    const sent = clone(state);   // exactly what we send, so we know what the server will hold
    const r = await call(`state/${room}`, { method: "PUT", body: sent, pin });
    sent.ver = r.ver; sent.rev = r.rev;
    synced = sent;
    state.ver = r.ver;
    if (r.rev > (state.rev || 0)) state.rev = r.rev;
    if (!dirty) setSync("Saved");
    if (importing) { importing = false; queueMicrotask(syncAllGear); }   // (a character's own items are saved in their column: take them off the sheet)
  } catch (err) {
    if (err.status === 409 && err.data?.state) {
      if (absorb(err.data.state)) renderRemote();   // the other screen got there first: merge, then send again
      dirty = true;
    } else {
      failed = true; dirty = true;
      setSync(err.status === 401 ? "Wrong PIN" : "Offline, retrying…", true);
    }
  } finally {
    saving = false;
    if (dirty && !timer) scheduleSave(failed ? 2500 : 60);
  }
}

const unloadGuard = (e) => { if (dirty || saving || dmNotes?.pending()) { e.preventDefault(); e.returnValue = ""; } };
window.addEventListener("beforeunload", unloadGuard);

function changed() {
  bump();
  if (sheets.size) queueMicrotask(syncAllGear);   // (items with stats follow onto the sheets, whichever tab is showing)
  renderMap();
  renderSide();
  if (tab === "inv") renderInv();
  if (partyShown()) { renderParty(); renderGlance(); }
  if (tab === "obj") renderObjectives();
  scheduleSave();
}

let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; for (const d of popDocs) { const p = d.getElementById("popToast"); if (p) p.hidden = true; } }, 3500);
  for (const d of popDocs) {   // you may be looking at another screen
    let p = d.getElementById("popToast");
    if (!p) { p = d.createElement("div"); p.id = "popToast"; p.className = "toast"; d.body.appendChild(p); }
    p.textContent = msg; p.hidden = false;
  }
}

/* ---------- dialogs ---------- */
const dlg = $("#dlg");
function openDlg(html, onSubmit, onMount) {
  if (popCtl || combatCtl || modCtl.dice || modCtl.tokens || partyCtl) window.focus();   // dialogs open on the main screen, so bring that window forward
  dlg.innerHTML = html;
  const f = dlg.querySelector("form");
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(f));
    onSubmit(data, e.submitter?.value);
  });
  dlg.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => dlg.close()));
  onMount?.(dlg);
  dlg.showModal();
}

/* ---------- map panel ---------- */
const locPath = () => (state.locId ? "/" + state.locId : "");   // each saved location has its own map and fog files
function mapSrc() {
  if (!state.mapRev) return null;
  return localMap?.rev === state.mapRev ? localMap.url : `/api/map/${room}${locPath()}?v=${state.mapRev}`;
}

function renderMap() {
  mv.setMap(`${state.locId}:${state.mapRev}`, mapSrc(), undefined, state.mapKind);
  mv.update({
    ents: state.ents,
    grid: state.grid,
    turnId: state.init.on ? state.init.turnId : null,
    selId,
    group: selGroup,
  });
  markEngaged($("#stage"), state);
  mv.setFog(state.fog.on, `${state.locId}:${state.fog.rev}`, state.fog.rev ? `/api/fog/${room}${locPath()}?v=${state.fog.rev}` : null);
  $("#upload").textContent = state.locId ? "Replace map" : "Upload map";
  locs?.refreshQuick();
  $("#fogOn").checked = !!state.fog.on;
  $("#fogCtl").hidden = !state.fog.on;
  syncPaint();
  $("#gridOn").checked = !!state.grid.on;
  $("#gridBar").hidden = !state.grid.on;
  $("#gridOpacity").value = Math.round((state.grid.opacity ?? 0.3) * 100);
  $("#gridDark").checked = !!state.grid.dark;
  const persp = state.grid.mode === "perspective";
  $("#gridType").value = persp ? "perspective" : "flat";
  $("#perspCtl").hidden = !persp;
  $("#flatCtl").hidden = persp;
  $("#sizeWrap").hidden = persp;
  if (persp) { $("#gridCols").value = state.grid.cols ?? 10; $("#gridRows").value = state.grid.rows ?? 18; }
  $("#snapOn").checked = !!state.grid.snap;
  $("#mapOn").checked = !!state.mapOn;
  renderPanoBar();
  $("#autoApply").checked = !!state.autoApply;
  $("#freeExplore").checked = !!state.freeExplore;
  $("#joinCard").hidden = !!state.joinsClosed;   // (closed to new players: requests wait in Settings)
  syncSizeControls();
}

/* The square-size slider, its number box, "squares across" and the line width all describe the same grid. */
function r2(n) { return Math.round(n * 100) / 100; }
function setIfIdle(el, v) { if (el && el.ownerDocument.activeElement !== el) el.value = v; }   // never overwrite what's being typed
function syncSizeControls() {
  const g = state.grid;
  $("#gridSize").max = Math.max(40, Math.round(Math.max(state.mapW, state.mapH) / 6));
  setIfIdle($("#gridSize"), g.size);
  setIfIdle($("#gridSizeNum"), r2(g.size));
  setIfIdle($("#gridAcross"), state.mapW ? r2(state.mapW / g.size) : "");
  setIfIdle($("#gridLine"), r2(g.lineW > 0 ? g.lineW : autoLineWidth(g.size)));
  $("#gridLineAuto").hidden = !(g.lineW > 0);
}

$("#upload").onclick = () => $("#file").click();
$("#file").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (f) await locs?.uploadMap(f);
});
$("#fit").onclick = () => mv.fit();
$("#mapOn").onchange = (e) => { state.mapOn = e.target.checked; changed(); };
$("#freeExplore").onchange = (e) => { setFreeExplore(e.target.checked); };
function setFreeExplore(on) {
  state.freeExplore = !!on;
  changed();
  if ($("#freeExplore").checked !== !!on) $("#freeExplore").checked = !!on;
  toast(on ? "Free explore is on: out of combat, players move their own characters." : "Free explore is off: players ask to move, and you approve each move.");
  updateMoves(pendingMoves);   // (anything waiting goes through now, if it can)
}
$("#gridOn").onchange = (e) => { state.grid.on = e.target.checked; changed(); };
$("#snapOn").onchange = (e) => { state.grid.snap = e.target.checked; bump(); scheduleSave(); renderMap(); };
function gridChanged() {
  bump(); scheduleSave(300);
  mv.update({ grid: state.grid, ents: state.ents, turnId: state.init.on ? state.init.turnId : null, selId, group: selGroup });
}
function setSquare(v) {
  if (!(v > 0)) { syncSizeControls(); return; }   // not a number: put the real size back in the box
  state.grid.size = Math.min(2000, Math.max(MIN_SQUARE, v));
  gridChanged();
  syncSizeControls();
}
$("#gridSize").addEventListener("input", (e) => setSquare(Number(e.target.value)));
$("#gridSizeNum").addEventListener("change", (e) => setSquare(Number(e.target.value)));
// "How many squares fit across the map?" is how map makers describe a map, so let the DM just type that.
$("#gridAcross").addEventListener("change", (e) => { const n = Number(e.target.value); if (n > 0 && state.mapW) setSquare(state.mapW / n); });
$("#gridLine").addEventListener("input", (e) => { state.grid.lineW = Number(e.target.value); gridChanged(); syncSizeControls(); });
$("#gridLineAuto").onclick = () => { delete state.grid.lineW; gridChanged(); syncSizeControls(); };
$("#gridOpacity").addEventListener("input", (e) => { state.grid.opacity = Number(e.target.value) / 100; gridChanged(); });
$("#gridDark").onchange = (e) => { state.grid.dark = e.target.checked; gridChanged(); };
$("#resetGridPos").onclick = () => { state.grid.ox = 0; state.grid.oy = 0; gridChanged(); };
$("#gridBar").addEventListener("click", (e) => {
  const b = e.target.closest("[data-nudge]");
  if (!b) return;
  const [dx, dy] = b.dataset.nudge.split(",").map(Number);
  const g = state.grid.size, step = clamp(g / 25, 0.25, 2);   // small squares need smaller nudges
  state.grid.ox = ((((state.grid.ox || 0) + dx * step) % g) + g) % g;
  state.grid.oy = ((((state.grid.oy || 0) + dy * step) % g) + g) % g;
  gridChanged();
});
$("#alignBtn").onclick = () => setMode("align");

/* Perspective grid: drag four corners onto the floor of the map; squares shrink toward the far side. */
function startPersp() {
  const d = defaultPersp();
  state.grid.mode = "perspective";
  state.grid.quad ||= d.quad;
  state.grid.cols ||= d.cols;
  state.grid.rows ||= d.rows;
}
$("#gridType").onchange = (e) => {
  if (e.target.value === "perspective") { startPersp(); mode = "persp"; }
  else { state.grid.mode = "flat"; if (mode === "persp") mode = "none"; }
  changed();
};
$("#perspBtn").onclick = () => setMode("persp");
$("#gridCols").addEventListener("input", (e) => { const n = parseInt(e.target.value); if (n >= 1) { state.grid.cols = Math.min(120, n); gridChanged(); } });
$("#gridRows").addEventListener("input", (e) => { const n = parseInt(e.target.value); if (n >= 1) { state.grid.rows = Math.min(120, n); gridChanged(); } });
$("#perspReset").onclick = () => { const d = defaultPersp(); Object.assign(state.grid, { quad: d.quad, cols: d.cols, rows: d.rows }); mode = "persp"; changed(); };
$("#shapeBtn").onclick = () => setMode("shape");
$("#closeShape").onclick = () => { if (!mv.closeShape()) toast("Place at least 3 corners first."); };
$("#undoPoint").onclick = () => mv.undoPoint();
$("#clearShapes").onclick = () => {
  if (!(state.grid.areas || []).length && !mv.draft.length) return;
  if (confirm("Remove all grid shapes? The grid will cover the whole map again.")) mv.clearShapes();
};

/* ---------- map tools: only one at a time (fog, move grid, shape grid) ---------- */
const HINTS = {
  fog: "Drag on the map to paint. Turn off Paint fog to move tokens or pan.",
  align: "Drag the map to slide the grid under it, or use the arrows to fine-tune.",
  persp: "Drag the four blue corners onto the floor of the map. Squares shrink toward the far side. Set how many squares fit across and deep so they look square.",
  shape: "Click to place corners, then Close shape. Drag a corner to adjust it, double-click to delete it. The grid only shows inside shapes.",
};
function setMode(m) { mode = mode === m ? "none" : m; syncPaint(); }
function updateShapeButtons() {
  $("#closeShape").disabled = mv.draft.length < 3;
  $("#undoPoint").disabled = !mv.draft.length;
  $("#clearShapes").disabled = !mv.draft.length && !(state.grid.areas || []).length;
}
function syncPaint() {
  if (!state.fog.on && mode === "fog") mode = "none";
  if (!state.grid.on && (mode === "align" || mode === "shape" || mode === "persp")) mode = "none";
  if (mode === "persp" && state.grid.mode !== "perspective") mode = "none";
  if (mode === "align" && state.grid.mode === "perspective") mode = "none";
  mv.paintMode = mode === "fog" ? paintTool : null;
  mv.moveGrid = mode === "align";
  mv.shapeMode = mode === "shape";
  mv.perspMode = mode === "persp";
  mv.brush = Number($("#brush").value) / 100;
  mv.renderShapes();
  mv.root.classList.toggle("paint", mode === "fog");
  mv.root.classList.toggle("aim", mode === "align" || mode === "shape" || mode === "persp");
  $("#perspBtn").setAttribute("aria-pressed", mode === "persp");
  $("#paintBtn").setAttribute("aria-pressed", mode === "fog");
  $("#alignBtn").setAttribute("aria-pressed", mode === "align");
  $("#shapeBtn").setAttribute("aria-pressed", mode === "shape");
  $("#shapeCtl").hidden = mode !== "shape";
  const hint = $("#gridHint");
  hint.hidden = mode !== "align" && mode !== "shape" && mode !== "persp";
  hint.textContent = HINTS[mode] || "";
  $("#paintHint").hidden = mode !== "fog";
  $("#fogReveal").setAttribute("aria-pressed", paintTool === "reveal");
  $("#fogHide").setAttribute("aria-pressed", paintTool === "hide");
  updateShapeButtons();
}

/* ---------- fog of war ---------- */
let fogTimer = null, fogPending = false;
function scheduleFogUpload() {
  setSync("Saving fog…");
  fogPending = true;
  clearTimeout(fogTimer);
  fogTimer = setTimeout(uploadFog, 450);
}
/* Finish saving fog right now (used before switching to another location). */
async function flushFog() {
  if (!fogPending) return;
  clearTimeout(fogTimer);
  await uploadFog();
}
async function uploadFog() {
  fogPending = false;
  try {
    const blob = await mv.exportFog();
    await call(`fog/${room}${locPath()}`, { method: "PUT", body: blob, pin });
    const rev = Date.now();
    mv.markFogKey(`${state.locId}:${rev}`);
    state.fog.rev = rev;
    changed();
  } catch (err) {
    setSync("Fog not saved", true);
    toast("Could not save the fog: " + err.message);
  }
}

$("#fogOn").onchange = (e) => { state.fog.on = e.target.checked; changed(); };
$("#paintBtn").onclick = () => setMode("fog");
$("#fogReveal").onclick = () => { paintTool = "reveal"; syncPaint(); };
$("#fogHide").onclick = () => { paintTool = "hide"; syncPaint(); };
$("#brush").addEventListener("input", syncPaint);
$("#revealAll").onclick = () => { mv.fogFill(true); scheduleFogUpload(); };
$("#hideAll").onclick = () => {
  if (!confirm("Hide the whole map again?")) return;
  mv.fogFill(false);
  scheduleFogUpload();
};
$("#revealPcs").onclick = () => {
  if (!state.mapW) return;
  const pcs = state.ents.filter((e) => e.type === "pc");
  if (!pcs.length) { toast("Add a player token first."); return; }
  pcs.forEach((e) => mv.paint(e.x, e.y, e.x, e.y, (mv.cellSizeAt(e.x, e.y) * 3) / state.mapW, true));
  scheduleFogUpload();
};

/* ---------- tabs ---------- */
const TABS = { map: ["tabMap", "paneMap"], loc: ["tabLoc", "paneLoc"], inv: ["tabInv", "paneInv"], party: ["tabParty", "paneParty"], obj: ["tabObj", "paneObj"], crea: ["tabCrea", "paneCrea"], camp: ["tabCamp", "paneCamp"], notes: ["tabNotes", "paneNotes"] };
/* The DM's Notes tab (an idea bank): loaded the first time it's opened. */
let dmNotes = null, campaignTitle = "";
function ensureDmNotes() {
  dmNotes ||= mountDmNotes($("#dmNotesRoot"), { room, pin, toast, campaignName: () => campaignTitle });
  if (!campaignTitle) call(`campdoc/${room}`, { pin }).then((r) => { campaignTitle = String(r?.doc?.campaign?.name || "").trim(); }).catch(() => {});   // (for the PDF's title)
  return dmNotes;
}
function setTab(t) {
  tab = t;
  for (const [k, [btn, pane]] of Object.entries(TABS)) {
    $("#" + btn).setAttribute("aria-selected", k === t);
    if (k === "map" && popCtl) continue;   // (the map is in its own window, where it always shows)
    if (k === "party" && partyCtl) continue;   // (so is the party, when it's on another screen)
    $("#" + pane).hidden = k !== t;
  }
  if (popCtl) paneMap.hidden = false;
  if (partyCtl) paneParty.hidden = false;
  $("#partyHolder").hidden = !(partyCtl && t === "party");
  relayout();   // with the map on another screen, this tab is the table: the panel's cards across the whole width
  if (t === "inv") renderInv();
  if (t === "party" && !partyCtl) { renderParty(); renderGlance(); pullSheets(); }
  if (t === "obj") renderObjectives();
  if (t === "camp") ensureCampaign();
  if (t === "notes") ensureDmNotes();
  if (t === "crea") ensureCreatures();
  if (t === "loc") { locs?.render(); refreshLocLinks(); }
}

/* ---------- what is tied to each saved location ---------- */
let locLinks = new Map();   // location id -> [{ kind: "beat" | "place" | "objective", text, sub, id }]
async function refreshLocLinks() {
  const map = new Map();
  const add = (loc, item) => { if (loc) { if (!map.has(loc)) map.set(loc, []); map.get(loc).push(item); } };
  for (const o of state?.objectives || []) add(o.loc, { kind: "objective", id: o.id, text: o.title || "Untitled objective", sub: o.hidden ? "hidden from players" : "" });
  try {
    await campaign?.flushNow?.();   // (so a beat that was just edited is counted)
    const r = await call(`campdoc/${room}`, { pin });
    for (const s of r.doc.sessions || []) {
      const label = `Session ${s.number}${s.title ? " · " + s.title : ""}`;
      for (const b of s.plan?.beats || []) add(b.locId, { kind: "beat", id: s.id, text: String(b.text || "").slice(0, 80) || "(empty beat)", sub: label });
      for (const p of s.plan?.places || []) add(p.locId, { kind: "place", id: s.id, text: p.name || "(unnamed place)", sub: label });
    }
  } catch { /* the objectives still show */ }
  locLinks = map;
  if (tab === "loc") locs?.render();
}
function jumpToLink(x) {
  if (x.kind === "objective") {
    setTab("obj");
    const card = $(`#objList .obj[data-id="${x.id}"]`);
    card?.scrollIntoView?.({ block: "center" });
    card?.classList.add("flash");
    setTimeout(() => card?.classList.remove("flash"), 1600);
  } else setTab("camp");   // beats and places live in a session's plan
}

/* ---------- the map on a second screen ---------- */
let popCtl = null, popBusy = false, mapPopDoc = null;
const paneMap = document.getElementById("paneMap");

async function popOutMap() {
  if (popCtl) { popCtl.focus(); return; }
  if (popBusy) return;
  popBusy = true;
  try {
    const ctl = await openPopout({ el: paneMap, name: `dmtable-map-${room}`, title: `Map · ${room}`, onClose: onPopClosed });
    if (!ctl) { toast("The map window didn't open. Allow pop-ups for this site, then try again."); return; }
    popCtl = ctl;
    mapPopDoc = ctl.doc;
    popDocs.add(mapPopDoc);
    mapPopDoc.addEventListener("keydown", onMapKey);   // (M, R, Delete and Esc work on the map's own screen too)
    mv.watchSize(ctl.win);
    mapPop.busy("Show map window");
    setTab(tab);
    mv.fit();
    toast("The map is open in its own window. Drag it to your other screen. This tab is now the table.");
  } finally { popBusy = false; }
}

function onPopClosed() {
  popCtl = null;
  popDocs.delete(mapPopDoc);
  mapPopDoc = null;
  mv.watchSize(window);
  mapPop.busy("");
  setTab(tab);
  mv.fit();
}

/* Any of the DM's screens as a tab in this browser: each tab is a DM page of its own, so they all stay live. */
const TAB_PAGES = {
  map: ["?view=map", "The map"], combat: ["?view=combat", "Combat screen"], dice: ["?view=dice", "Dice & roll feed"], tokens: ["?view=tokens", "Tokens"],
  party: ["?view=party", "Party sheets"], inv: ["?view=full&tab=inv", "Inventory"], crea: ["?view=full&tab=crea", "NPCs & Enemies"],
  camp: ["?view=full&tab=camp", "Campaign"], table: ["?view=table", "Table (no map)"], full: ["?view=full", "Everything"],
};
function tabOpen(k) {
  if (!openTab(`dm.html${TAB_PAGES[k][0]}`, `dmtable-tab-${k}-${room}`)) toast("The tab didn't open. Allow pop-ups for this site, then try again.");   // (not the windows' names: a window and a tab can both be open)
}
const moreTabs = (skip) => [
  { k: "combat", hint: "Initiative and everyone's stat blocks" }, { k: "dice", hint: "The dice and the roll feed together" }, { k: "tokens", hint: "Every token, with hit points and AC" },
  { k: "party", hint: "Every player's character sheet" }, { k: "inv", hint: "" }, { k: "crea", hint: "" }, { k: "camp", hint: "" },
  { k: "table", hint: "Everything but the map, spread out" }, { k: "full", hint: "The whole DM screen" }, { k: "map", hint: "Just the map and its tools" },
].filter((x) => x.k !== skip).map((x) => ({ label: TAB_PAGES[x.k][1], hint: x.hint, run: () => tabOpen(x.k) }));
const mapPop = splitPop($("#popMap"), { what: "the map", labels: { window: "Map on 2nd screen", tab: "Map in a new tab" },
  titles: { window: "Open the map in its own window, for a second screen", tab: "Open the map as a tab in this browser" }, onWindow: popOutMap, onTab: () => tabOpen("map"), more: moreTabs("map") });


/* ---------- initiative and stat blocks on a second screen ---------- */
let combatCtl = null, combatBusy = false, combatDoc = null, combatPanel = null, combatSeq = 0, combatTimer = null, combatLastTurn = null;
let combatMode = localStorage.getItem("combatMode") === "all" ? "all" : "turn", pinnedId = "", pcSheets = new Map();
const initCard = document.getElementById("initCard");
const initHolder = document.createElement("section");
initHolder.className = "card outstrip";
initHolder.id = "initPlaceholder";
initHolder.hidden = true;
/* While the tracker is on another screen, a one-line strip: whose turn it is, and Next turn, so the rest of the panel moves up. */
initHolder.innerHTML = `<div class="card-head"><h2>Initiative</h2><span data-where>With the stat blocks, in their own window</span></div>
  <p class="outline" data-turn></p>
  <div class="btnrow"><button class="btn small primary" type="button" data-act="next">Next turn</button><button class="btn small" type="button" data-act="show">Show that window</button><button class="btn small" type="button" data-act="back">Bring it back here</button></div>`;
initCard.after(initHolder);

async function openCombat() {
  if (combatCtl) { combatCtl.focus(); return; }
  if (combatBusy) return;
  combatBusy = true;
  try {
    const wrap = document.createElement("div");
    wrap.className = "combatwin";
    const statsEl = document.createElement("section");
    statsEl.className = "combatstats";
    initCard.before(wrap);
    wrap.append(initCard, statsEl);   // the tracker and the stat blocks travel together
    const ctl = await openPopout({ el: wrap, name: `dmtable-combat-${room}`, title: `Combat · ${room}`, width: 1400, height: 850, onClose: () => onCombatClosed(wrap, statsEl) });
    if (!ctl) {
      wrap.replaceWith(initCard);
      statsEl.remove();
      toast("The combat window didn't open. Allow pop-ups for this site, then try again.");
      return;
    }
    popDocs.add(ctl.doc);
    $("#popInit").hidden = true;   // (it's in the window now)
    startCombatPanel(statsEl, ctl);
    relayout();
    toast("Combat is open in its own window. Drag it to your other screen.");
  } finally { combatBusy = false; }
}

/* The tracker's stat blocks, live: in a window of their own, or (on the combat screen) the whole page. */
function startCombatPanel(statsEl, ctl) {
  combatCtl = ctl;
  combatDoc = ctl.doc;
  combatPanel = mountCombatPanel(statsEl, {
    onMode(m) { combatMode = m === "all" ? "all" : "turn"; localStorage.setItem("combatMode", combatMode); renderCombat(); },
    onUnpin() { pinnedId = ""; renderCombat(); },
    onHp(id, delta) { applyHp(id, delta); },
    onHpDialog(id) { hpDialog(id); },
    onLink(id, cid) { const e = ent(id); if (e) { e.cid = cid; changed(); } },
    onItems(id) { openInvFor(id); },
    extraFor: (e) => tacPanelHTML(e),
    onTacToggle(open) { setCollapsed("tac:panel", !open); scheduleTactics(); },
    rolls: rollHooks,
  });
  loadPcSheets();
  combatTimer = setInterval(loadPcSheets, 5000);
  renderInit();
  renderCombat();
}

/* This whole screen is the combat tracker and the stat blocks (a tablet beside the laptop, say). */
function enterCombatView() {
  const host = $("#viewHost");
  const wrap = document.createElement("div");
  wrap.className = "combatwin";
  const statsEl = document.createElement("section");
  statsEl.className = "combatstats";
  wrap.append(initCard, statsEl);
  host.append(wrap);
  host.hidden = false;
  $("#popInit").hidden = true;
  startCombatPanel(statsEl, { doc: document, focus() {}, close() {} });
}

/* ---------- a screen the players can see ----------
   "Players see this screen" (each screen remembers its own): enemies' and NPCs' hit points don't show on it (the initiative list, the
   token list, the combat cards and stat blocks), and neither does the Tactics card. Pop-out windows have their own switch. */
{
  const key = `facing:${room}`, box = $("#facing");
  const set = (on) => { document.body.classList.toggle("hide-foe-hp", on); try { localStorage.setItem(key, on ? "1" : ""); } catch { /* private mode */ } };
  box.checked = (() => { try { return localStorage.getItem(key) === "1"; } catch { return false; } })();
  set(box.checked);
  box.addEventListener("change", () => { set(box.checked); toast(box.checked ? "This screen hides enemies' and NPCs' hit points, and Tactics." : "This screen shows everything again."); });
}

/* ---------- what this screen shows ---------- */
const VIEWS = ["full", "table", "combat", "map", "dice", "tokens", "party"];
const VIEW = (() => { const v = new URLSearchParams(location.search).get("view") || localStorage.getItem("dmView") || "full"; return VIEWS.includes(v) ? v : "full"; })();
document.body.dataset.view = VIEW;
$("#viewSel").value = VIEW;
$("#viewSel").onchange = (e) => {
  localStorage.setItem("dmView", e.target.value);   // (remembered on this device only)
  const u = new URL(location.href);
  u.searchParams.delete("view");
  location.href = u.toString();
};

function onCombatClosed(wrap, statsEl) {
  clearInterval(combatTimer);
  popDocs.delete(combatDoc);
  combatCtl = null; combatDoc = null; combatPanel = null; pinnedId = ""; combatLastTurn = null;
  wrap.replaceWith(initCard);
  statsEl.remove();
  $("#popInit").hidden = false;
  renderInit();
  relayout();
}

/* The players' character sheets, for their cards. */
async function loadPcSheets() {
  if (!combatCtl) return;
  try {
    const r = await call(`sheets/${room}`, { pin });
    pcSheets = new Map(Object.entries(r.sheets || {}));
    renderCombat();
  } catch { /* try again on the next tick */ }
}

async function renderCombat() {
  if (!combatCtl || !combatPanel) return;
  const mine = ++combatSeq;
  const creatureLib = await ensureCreatures().list();
  if (mine !== combatSeq || !combatCtl || !combatPanel) return;
  const turn = state.init.on ? state.init.turnId : null;
  if (turn !== combatLastTurn) { pinnedId = ""; combatLastTurn = turn; }   // the turn moved on: go back to following it
  creaturesCache = creatureLib;
  combatPanel.render({ ents: state.ents, init: state.init, inv: state.inv, creatures: new Map(creatureLib.map((c) => [c.id, c])), library: creatureLib, sheets: pcSheets, spellLib: (n) => library.find(n), mode: combatMode, pinnedId });
  markPinned();
}

function markPinned() {
  const list = $("#initList");
  list?.querySelectorAll(".irow").forEach((r) => r.classList.toggle("pinned", !!combatCtl && r.dataset.id === pinnedId));
}

/* Click a name in the initiative list to see their card (click again to let it follow the turn). */
function pinCombatant(id) {
  if (!combatCtl) return;
  pinnedId = pinnedId === id ? "" : id;
  renderCombat().then(() => {
    if (combatMode === "all" && pinnedId) combatDoc.querySelector(`.cs-card[data-id="${pinnedId}"]`)?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  });
}

function applyHp(id, delta) {
  const e = ent(id);
  if (!e) return;
  const base = e.hp ?? e.maxHp ?? 0;
  e.hp = delta < 0 ? Math.max(0, base + delta) : e.maxHp != null ? Math.min(e.maxHp, base + delta) : base + delta;
  logHp(e, delta);
  changed();
}

/* ---------- the combat log (combatlog.js): turns and hit points changed by hand, from here; attacks, spells and attack rolls
   are added by the server as they happen. When a fight starts, the last one is filed away (Past fights). ---------- */
function logPush(entry) {
  const I = state.init;
  if (!I?.on) return;
  state.clog = [...(Array.isArray(state.clog) ? state.clog : []), { id: uid(), cid: I.cid || "", t: Date.now(), r: I.round || 1, turn: I.turnId || "", ...entry }].slice(-LOG_MAX);
}
function logHp(e, delta) { if (delta && e.type !== "object") logPush({ k: "hp", id: e.id, n: e.name, d: Math.round(delta) }); }
const logTurn = () => { const e = ent(state.init.turnId); if (e) logPush({ k: "turn", who: e.name }); };
function fileLastFight() {   // (a new fight is starting: the log so far goes into Past fights)
  const old = Array.isArray(state.clog) ? state.clog : [];
  if (!old.length) return;
  call(`clogs/${room}`, { method: "POST", body: { cid: old[old.length - 1].cid || old[0].cid || uid(), entries: old }, pin })
    .then(() => { pastFights = null; }).catch(() => toast("The last fight's log couldn't be filed in Past fights."));
}
let pastFights = null, logShown = "", logKey = "";
async function loadPastFights() {
  try { pastFights = (await call(`clogs/${room}`, { pin })).list || []; } catch { pastFights = pastFights || []; }
  const sel = $("#logPick");
  if (!sel) return;
  const when = (f) => new Date(f.t0).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  sel.innerHTML = `<option value="">This fight</option>${pastFights.map((f, i) => `<option value="${i}">${esc(when(f))} · ${f.rounds} round${f.rounds === 1 ? "" : "s"}</option>`).join("")}`;
  sel.value = logShown;
}
function renderLog(force = false) {
  const box = $("#logBody");
  if (!box || !state) return;
  const past = logShown !== "" && pastFights?.[Number(logShown)];
  const list = past ? past.entries : state.clog || [];
  const key = `${logShown}|${list.length}|${list[list.length - 1]?.id || ""}`;
  if (!force && key === logKey) return;
  logKey = key;
  const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  box.innerHTML = logHTML(list, { empty: past ? "Nothing was logged in that fight." : state.init.on ? "Nothing has happened in this fight yet." : "When a fight starts, every turn, attack and spell shows up here, for you and the players." });
  $("#logTotals").innerHTML = totalsHTML(list);
  $("#logCount").textContent = past ? "(a past fight)" : list.filter((e) => e.k === "act" || e.k === "roll" || e.k === "hp" || e.k === "note").length ? `${list.filter((e) => e.k === "act" || e.k === "roll" || e.k === "hp" || e.k === "note").length} events` : "";
  if (atEnd || force) box.scrollTop = box.scrollHeight;
}
{
  const sel = document.getElementById("logPick");   // (listeners on the element itself: it travels with the initiative card to a window)
  sel.addEventListener("change", () => { logShown = sel.value; renderLog(true); });
  for (const ev of ["focus", "pointerdown"]) sel.addEventListener(ev, () => { if (!pastFights) loadPastFights(); });
}

splitPop($("#popInit"), { what: "the initiative tracker", labels: { window: "2nd screen", tab: "New tab" },
  titles: { window: "Open the initiative tracker and everyone's stat blocks in their own window, for a second screen", tab: "Open the initiative tracker and everyone's stat blocks as a tab in this browser" },
  onWindow: openCombat, onTab: () => tabOpen("combat"), more: moreTabs("combat") });
initHolder.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (b?.dataset.act === "next") step(1);
  else if (b?.dataset.act === "show") combatCtl?.focus();
  else if (b?.dataset.act === "back") bringBack("init");
});

/* ---------- the party's character sheets on a second screen ----------
   The whole Party tab moves into a window of its own (so each sheet has the screen's full height), or opens as a tab
   (dm.html?view=party). While it's away, the Party tab here says where it went. */
let partyCtl = null, partyBusy = false;
const paneParty = document.getElementById("paneParty");
const partyShown = () => tab === "party" || !!partyCtl;
async function popParty() {
  if (partyCtl) { partyCtl.focus(); return; }
  if (partyBusy || (VIEW !== "full" && VIEW !== "table")) return;
  partyBusy = true;
  try {
    paneParty.hidden = false;
    const ctl = await openPopout({ el: paneParty, name: `dmtable-party-${room}`, title: `Party · ${room}`, width: 1500, height: 950, onClose: onPartyClosed });
    if (!ctl) { setTab(tab); toast("The party window didn't open. Allow pop-ups for this site, then try again."); return; }
    partyCtl = ctl;
    popDocs.add(ctl.doc);
    paneParty.classList.add("popped");
    $("#popParty").hidden = true;
    setTab(tab);
    renderParty(); renderGlance(); pullSheets();
    toast("The party's sheets are open in their own window. Drag it to your other screen.");
  } finally { partyBusy = false; }
}
function onPartyClosed() {
  if (partyCtl) popDocs.delete(partyCtl.doc);
  partyCtl = null;
  paneParty.classList.remove("popped");
  $("#popParty").hidden = VIEW === "party";
  setTab(tab);
}
splitPop($("#popParty"), { what: "the party's sheets", labels: { window: "2nd screen", tab: "New tab" },
  titles: { window: "Open the party's character sheets in their own window, for a second screen", tab: "Open the party's character sheets as a tab in this browser" },
  onWindow: popParty, onTab: () => tabOpen("party"), more: moreTabs("party") });
$("#partyShow").addEventListener("click", () => partyCtl?.focus());
$("#partyBack").addEventListener("click", () => partyCtl?.close());

/* ---------- the dice and the roll feed, and the token list, on a second screen ----------
   Like the combat window: the cards themselves move into the window, so they keep working exactly as before, and a one-line
   strip in the panel says where they went. The dice and the roll feed travel together. */
const MODS = {
  dice: { cards: ["diceCard", "feedCard"], cls: "dicewin", title: "Dice & roll feed", ph: "dicePh", w: 1100, h: 820 },
  tokens: { cards: ["tokCard"], cls: "tokwin", title: "Tokens", ph: "tokPh", w: 1240, h: 800 },
};
const modCtl = { dice: null, tokens: null }, modBusy = { dice: false, tokens: false };
/* Where each card lives in the panel (column boxes: see dm.html). */
const COLS = { c1: ["initCard", "initPlaceholder", "tacCard"], c2: ["actCard", "diceCard", "dicePh"], c3: ["joinCard", "moveCard", "feedCard"], cb: ["tokCard", "tokPh"] };
const cardEl = {};
for (const ids of Object.values(COLS)) for (const id of ids) cardEl[id] = document.getElementById(id);
const onAnotherScreen = (el) => el.ownerDocument !== document || !!el.closest("#viewHost, .combatwin, .dicewin, .tokwin");
/* Every card back in its own column box, in order (a card that's on another screen stays there). */
function homeCards() {
  for (const [col, ids] of Object.entries(COLS)) {
    const box = document.querySelector(`.side .scol[data-col="${col}"]`);
    const want = ids.map((id) => cardEl[id]).filter((el) => el && !onAnotherScreen(el)), have = [...box.children];
    if (want.length === have.length && want.every((el, i) => have[i] === el)) continue;
    for (const el of want) box.append(el);
  }
}

async function popModule(k) {
  const m = MODS[k];
  if (modCtl[k]) { modCtl[k].focus(); return; }
  if (modBusy[k] || (VIEW !== "full" && VIEW !== "table")) return;
  modBusy[k] = true;
  try {
    const wrap = document.createElement("div");
    wrap.className = m.cls;
    cardEl[m.cards[0]].before(wrap);
    for (const id of m.cards) { cardEl[id].hidden = false; wrap.append(cardEl[id]); }
    const ctl = await openPopout({ el: wrap, name: `dmtable-${k}-${room}`, title: `${m.title} · ${room}`, width: m.w, height: m.h, onClose: () => onModClosed(k, wrap) });
    if (!ctl) {
      wrap.className = "";
      homeCards();
      wrap.remove();
      toast(`The ${m.title.toLowerCase()} window didn't open. Allow pop-ups for this site, then try again.`);
      return;
    }
    modCtl[k] = ctl;
    popDocs.add(ctl.doc);
    relayout();
    if (k === "tokens") { renderTokens(); ctl.win.addEventListener("resize", () => renderTokens()); ctl.doc.addEventListener("keydown", onMapKey); }   // (it has room for hit points and armor class there; Delete works there too)
    toast(`${m.title}: open in their own window. Drag it to your other screen.`);
  } finally { modBusy[k] = false; }
}
function onModClosed(k, wrap) {
  if (modCtl[k]) popDocs.delete(modCtl[k].doc);
  modCtl[k] = null;
  wrap.className = "";   // (so its cards count as here again)
  homeCards();
  wrap.remove();
  relayout();
  if (k === "tokens") renderTokens();
}
for (const [btn, k] of [["#popDice", "dice"], ["#popFeed", "dice"], ["#popTok", "tokens"]]) {
  const what = k === "dice" ? "the dice and roll feed" : "the token list";
  splitPop($(btn), { what, labels: { window: "2nd screen", tab: "New tab" },
    titles: { window: `Open ${what} in their own window, for a second screen`, tab: `Open ${what} as a tab in this browser` },
    onWindow: () => popModule(k), onTab: () => tabOpen(k), more: moreTabs(k) });
  cardEl[MODS[k].ph].addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (b?.dataset.act === "show") modCtl[k]?.focus();
    else if (b?.dataset.act === "back") bringBack(k);
  });
}
/* This whole screen is one of them (?view=dice or ?view=tokens): a tab of its own, or another device. */
function enterModView(k) {
  const m = MODS[k], host = $("#viewHost"), wrap = document.createElement("div");
  wrap.className = m.cls;
  for (const id of m.cards) { cardEl[id].hidden = false; wrap.append(cardEl[id]); }
  host.append(wrap);
  host.hidden = false;
  for (const b of ["#popDice", "#popFeed", "#popTok"]) $(b).hidden = true;
  if (k === "tokens") renderTokens();
}

/* ---------- which of the DM's screens are open in this browser ----------
   Each DM page for this table tells the others in this browser what it shows (the map, the combat screen, the dice...), so the
   first tab can give the room to whatever is still here. A page that goes away says so; one that stops answering is dropped. */
const PEER = uid(), peers = new Map();   // the other pages: id -> { view, at }
let bc = null, lastWho = 0, released = false;
try { bc = new BroadcastChannel(`dmtable-${room}`); } catch { /* an older browser: each page just shows everything */ }
const say = (m) => { try { bc?.postMessage({ ...m, from: PEER }); } catch { /* closed */ } };
const elsewhere = (v) => [...peers.values()].some((p) => p.view === v);
if (bc) bc.onmessage = (ev) => {
  const m = ev.data || {};
  if (!m.from || m.from === PEER) return;
  if (m.kind === "who" || m.kind === "here") {
    if (m.kind === "who" && !released) say({ kind: "here", view: VIEW });
    const was = peers.get(m.from)?.view;
    peers.set(m.from, { view: m.view, at: Date.now() });
    if (was !== m.view) relayout();
  } else if (m.kind === "bye") { if (peers.delete(m.from)) relayout(); }
  else if (m.kind === "close" && m.view === VIEW && !released) releaseTab();
};
function whoIsThere() {
  let gone = false;
  if (lastWho) for (const [id, p] of peers) if (p.at < lastWho) { peers.delete(id); gone = true; }   // (didn't answer last time)
  if (gone) relayout();
  lastWho = Date.now();
  if (!released) say({ kind: "who", view: VIEW });
}
whoIsThere();
setInterval(whoIsThere, 5000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) whoIsThere(); });
window.addEventListener("pagehide", () => say({ kind: "bye" }));
/* The main screen asked for this one back: close this tab (or, if the browser won't let a page close itself, say so). */
function releaseTab() {
  released = true;
  say({ kind: "bye" });
  try { window.close(); } catch { /* not allowed */ }
  setTimeout(() => {
    if (window.closed) return;
    const d = document.createElement("div");
    d.className = "released";
    d.innerHTML = `<div class="poppednote"><h2>Back on your main screen</h2><p>You can close this tab.</p><button class="btn" type="button">Show it here again</button></div>`;
    d.querySelector("button").onclick = () => location.reload();
    document.body.append(d);
  }, 500);
}
function bringBack(k) {
  const ctl = k === "map" ? popCtl : k === "init" ? combatCtl : modCtl[k];
  if (ctl) { ctl.close(); return; }
  const v = k === "init" ? "combat" : k;
  say({ kind: "close", view: v });
  for (const [id, p] of peers) if (p.view === v) peers.delete(id);
  relayout();
}

/* ---------- the first tab gives the room to whatever is still here ----------
   With the map on another screen (a window, another tab, or this is the "Table" screen), the Map tab becomes "Table": the side
   panel's cards spread across the whole width. Whatever else is on another screen leaves a one-line strip saying so. */
let wasCmd = false;
const whereIs = (k) => {
  if (k === "map") return popCtl ? "window" : elsewhere("map") ? "tab" : VIEW === "table" ? "none" : "";
  if (k === "init") return combatCtl ? "window" : elsewhere("combat") ? "tab" : "";
  return modCtl[k] ? "window" : elsewhere(k) ? "tab" : "";
};
function relayout() {
  if (VIEW !== "full" && VIEW !== "table") return;   // (a screen that shows one thing doesn't rearrange)
  homeCards();
  const app = document.querySelector(".app"), wm = whereIs("map"), cmd = !!wm && tab === "map";
  app.classList.toggle("cmd", cmd);
  app.classList.toggle("side-min", !cmd && isCollapsed("side:min"));
  $("#tabMap").textContent = wm ? "Table" : "Map";
  $("#cmdBar").hidden = !cmd;
  if (cmd) {
    $("#cmdWhere").textContent = wm === "window" ? "The map is in its own window." : wm === "tab" ? "The map is open in another tab." : "This screen shows the table without the map.";
    $("#cmdHint").textContent = wm === "none" ? "Use it beside a screen showing the map, or show the map here too." : "Move tokens there, or from the Tokens list below. This tab gives the table tools the whole width.";
    $("#cmdShow").hidden = wm !== "window";
    $("#cmdBack").textContent = wm === "none" ? "Show the map here" : "Bring the map back";
  }
  if (wasCmd && !cmd) requestAnimationFrame(() => mv.fit());
  wasCmd = cmd;
  const wi = whereIs("init");
  initHolder.hidden = !wi;
  if (initCard.ownerDocument === document && !initCard.closest(".combatwin")) initCard.hidden = wi === "tab";
  initHolder.querySelector("[data-where]").textContent = wi === "tab" ? "Open in another tab" : "With the stat blocks, in their own window";
  initHolder.querySelector('[data-act="show"]').hidden = wi !== "window";
  for (const k of ["dice", "tokens"]) {
    const m = MODS[k], w = whereIs(k), ph = cardEl[m.ph];
    ph.hidden = !w;
    ph.querySelector("[data-where]").textContent = w === "tab" ? "Open in another tab" : "In their own window";
    ph.querySelector('[data-act="show"]').hidden = w !== "window";
    for (const id of m.cards) if (!onAnotherScreen(cardEl[id])) cardEl[id].hidden = w === "tab";
  }
  syncSide();
}
/* A column box with nothing showing in it takes no room; the rail only offers cards that are here. */
function syncSide() {
  for (const box of document.querySelectorAll(".side .scol")) {
    const empty = ![...box.children].some((c) => !c.hidden);
    if (box.hidden !== empty) box.hidden = empty;
  }
  for (const b of document.querySelectorAll(".siderail [data-rail]")) {
    const c = cardEl[b.dataset.rail], gone = !c || c.hidden || onAnotherScreen(c);
    if (b.hidden !== gone) b.hidden = gone;
  }
}
new MutationObserver(syncSide).observe(document.querySelector(".side"), { subtree: true, attributes: true, attributeFilter: ["hidden"] });
$("#cmdShow").onclick = () => popCtl?.focus();
$("#cmdBack").onclick = () => {
  if (whereIs("map") === "none") {   // the Table screen: show everything here instead
    localStorage.setItem("dmView", "full");
    const u = new URL(location.href);
    u.searchParams.delete("view");
    location.href = u.toString();
    return;
  }
  bringBack("map");
};

/* Campaign details and session log: loaded the first time the tab is opened. */
let campaign = null;

/* ---------- NPCs and enemies (the library of stat blocks) ---------- */
let creatures = null;
function ensureCreatures() {
  if (creatures) return creatures;
  creatures = mountCreatures($("#creaRoot"), { room, pin, toast, addToMap: addPlannedTokens, showTab: () => setTab("crea"), spellLib: library, rolls: rollHooks, openItems: (tid) => openInvFor(tid) });
  creatures.load();
  return creatures;
}
async function showStats(cid, who = "", tid = "") {
  const ok = await ensureCreatures().card(cid, who, tid, tid ? state.inv?.[tid] || null : null);
  if (!ok) toast("That creature isn't in the NPCs & Enemies library any more.");
}
function ensureCampaign() {
  if (campaign) return;
  campaign = mountCampaign($("#campRoot"), {
    room, pin, toast,
    // Players refresh their Campaign panel when the revision in the table state changes.
    onShared(rev) { state.campRev = rev; bump(); scheduleSave(); },
    // Session plans: put creatures on the map, and jump to the saved maps a plan mentions.
    addToMap: addPlannedTokens,
    saveToLibrary: (spec) => ensureCreatures().add(spec),
    getLibrary: () => ensureCreatures().list(),
    getLocations: () => locs?.list() || [],
    goToLocation(id) { locs?.openSwitch(id); },
  });
  campaign.load();
}
for (const [k, [btn]] of Object.entries(TABS)) $("#" + btn).onclick = () => setTab(k);

/* ---------- tokens ---------- */
$("#typeSeg").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-type]");
  if (!b) return;
  newType = b.dataset.type;
  $("#typeSeg").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
  $("#objKind").hidden = newType !== "object";
  $("#tokName").placeholder = newType === "object" ? "Name (or leave blank to use the object's name)" : "Name";
});
$("#objKind").innerHTML = OBJECT_PRESETS.map(([group, items], gi) =>
  `<optgroup label="${esc(group)}">${items.map(([label, icon, , w, h], ii) => `<option value="${gi}:${ii}">${icon ? icon + "  " : ""}${esc(label)} (${w}×${h})</option>`).join("")}</optgroup>`).join("");
const presetFor = (value) => { const [g, i] = String(value).split(":").map(Number); return OBJECT_PRESETS[g]?.[1][i] || OBJECT_PRESETS[4][1][1]; };

$("#addForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const preset = newType === "object" ? presetFor($("#objKind").value) : null;
  const name = $("#tokName").value.trim() || (preset ? preset[0] : "");
  const count = clamp(parseInt($("#tokCount2").value) || 1, 1, 20);
  if (!name) { toast("Give the token a name."); return; }
  addTokens(name, newType, count, preset);
  $("#tokName").value = "";
  $("#tokCount2").value = 1;
});

function addTokens(name, type, count, preset, extra = null) {
  const made = [];
  const c = mv.centerPoint() || { x: 0.5, y: 0.5 };
  const w = state.mapW || 1, h = state.mapH || 1, g = mv.cellSizeAt(c.x, c.y);
  const [, icon, shape, pw, ph, tint] = preset || [];
  for (let i = 0; i < count; i++) {
    // a row of copies, spaced by the object's own size so big ones don't pile up
    const stepX = g * 1.1 * (type === "object" ? Math.max(pw, 1) : 1), stepY = g * 1.1 * (type === "object" ? Math.max(ph, 1) : 1);
    const ox = count > 1 ? (i % 4) - 1.5 : 0;
    const e = {
      id: uid(),
      name: count > 1 ? `${name} ${i + 1}` : name,
      type,
      x: clamp(c.x + (ox * stepX) / w, 0, 1),
      y: clamp(c.y + (Math.floor(i / 4) * stepY) / h, 0, 1),
      size: 1, hp: null, maxHp: null, hidden: false, down: false,
    };
    if (type === "object") Object.assign(e, { icon, shape, w: pw, h: ph, rot: 0, tint, labelIn: STRUCT_SHAPES.has(shape) });
    if (extra) Object.assign(e, extra);
    state.ents.push(e);
    made.push(e);
    if (type === "pc") state.inv[e.id] = [];
  }
  if (!state.mapRev) toast("Tokens will show up once you upload a map.");
  changed();
  return made;
}

/* From a session plan: put NPCs or stat-block creatures on the map, with their hit points and initiative bonus. */
function addPlannedTokens({ name, type = "enemy", count = 1, hp = null, maxHp = null, initMod = 0, hidden = false, toInit = false, cid = "" }) {
  if (!["npc", "enemy"].includes(type)) return 0;
  const extra = { hidden: !!hidden };
  if (cid) extra.cid = cid;   // which library entry this came from, so its stat block is one tap away
  if (hp) { extra.hp = hp; extra.maxHp = maxHp || hp; }
  if (initMod) extra.initMod = initMod;
  const made = addTokens(name, type, Math.max(1, Math.min(20, count)), null, extra);
  if (toInit) { made.forEach((e) => addToInit(e.id)); changed(); }
  return made.length;
}

/* A short note while several tokens are selected. */
function groupNote() {
  if (selGroup.size > 1) toast(`${selGroup.size} tokens selected: drag any of them to move them all. R turns them, Delete deletes them, Esc clears.`);
}
function select(id) {
  selId = id;
  selGroup = new Set();
  renderMap();
  renderTokens();
  $(`#tokList [data-id="${id}"]`)?.scrollIntoView({ block: "nearest" });
}

function editToken(id) {
  const e = ent(id);
  if (!e) return;
  const sizes = [[0.5, "Tiny (half square)"], [1, "Medium (1 square)"], [2, "Large (2 squares)"], [3, "Huge (3 squares)"], [4, "Gargantuan (4 squares)"]];
  openDlg(`
    <form>
      <h2>Edit token</h2>
      ${e.cid || e.type === "npc" || e.type === "enemy" ? `<p style="margin:0 0 .6rem;display:flex;gap:.4rem;flex-wrap:wrap">${e.cid ? '<button type="button" class="btn small" data-stats>View its stat block</button>' : ""}${e.type === "npc" || e.type === "enemy" ? `<button type="button" class="btn small" data-items title="What it carries: weapons and gear it uses, loot, or a merchant's wares">Items${(state.inv[e.id] || []).length ? ` (${state.inv[e.id].length})` : ""}…</button>` : ""}</p>` : ""}
      ${e.type === "pc" ? '<p style="margin:0 0 .6rem"><button type="button" class="btn small" data-pcsheet>View their stats, abilities and spells</button></p>' : ""}
      ${e.type !== "object" ? '<p style="margin:0 0 .6rem"><button type="button" class="btn small" data-surgego title="Roll on a wild magic table for them: the app carries out what it can">Wild magic surge…</button></p>' : ""}
      <div class="field"><label for="f_name">Name</label><input id="f_name" name="name" type="text" value="${esc(e.name)}" maxlength="40" required></div>
      <div class="field"><label for="f_type">Type</label><select id="f_type" name="type">
        ${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${e.type === k ? "selected" : ""}>${v.label}</option>`).join("")}</select></div>
      <div class="field" data-grp="people"><label for="f_size">Size (in squares)</label>
        <input id="f_size" name="size" type="number" min="${PERSON_MIN}" max="${PERSON_MAX}" step="any" list="sizeList" value="${e.size || 1}">
        <datalist id="sizeList">${sizes.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</datalist>
        <small class="hint">Any size you like. 1 is Medium, 2 Large, 3 Huge. You can also drag the corner handle on the map.</small></div>
      <div class="field" data-grp="people"><label for="f_face">Facing (degrees)</label>
        <input id="f_face" name="face" type="number" min="0" max="359" step="15" value="${e.type !== "object" && e.rot != null ? Math.round(e.rot) % 360 : ""}" placeholder="Not set">
        <small class="hint">0 faces the top of the map, 90 the right. Leave it empty for no facing marker. On the map, select the token and drag the round handle above it, or press R (Shift+R turns the other way).</small></div>
      <div data-grp="object">
        <div class="row">
          <div class="field"><label for="f_shape">Shape</label><select id="f_shape" name="shape">
            ${OBJECT_SHAPES.map(([k, l]) => `<option value="${k}" ${(e.shape || "box") === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
          <div class="field"><label for="f_tint">Colour</label><select id="f_tint" name="tint">
            ${OBJECT_TINTS.map(([k, l]) => `<option value="${k}" ${(e.tint || "") === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        </div>
        <div class="field"><label for="f_icon">Picture (optional)</label><select id="f_icon" name="icon">
          <option value="" ${(e.icon ?? "📦") === "" ? "selected" : ""}>None</option>
          ${OBJECT_ICONS.map(([icon, label]) => `<option value="${icon}" ${(e.icon ?? "📦") === icon ? "selected" : ""}>${icon}  ${esc(label)}</option>`).join("")}</select></div>
        <div class="row">
          <div class="field"><label for="f_w">Width (squares)</label><input id="f_w" name="w" type="number" min="${OBJECT_MIN}" max="${OBJECT_MAX}" step="any" value="${e.w || 1}"></div>
          <div class="field"><label for="f_h">Height (squares)</label><input id="f_h" name="h" type="number" min="${OBJECT_MIN}" max="${OBJECT_MAX}" step="any" value="${e.h || 1}"></div>
        </div>
        <div class="row" style="align-items:center;gap:.4rem .8rem;margin-bottom:.6rem">
          <button type="button" class="btn small" data-setsize="1">One square</button>
          <button type="button" class="btn small" data-scale="0.5">Half the size</button>
          <button type="button" class="btn small" data-scale="2">Double</button>
          <label class="check"><input type="checkbox" id="f_keep"> Keep proportions</label>
        </div>
        <p class="hint" style="margin:-.2rem 0 .6rem">Any size works, such as 0.35 or 6. You can also select the token on the map and drag its handles (they land on grid squares; hold Alt to size freely).</p>
        <div class="row" style="align-items:flex-end">
          <div class="field"><label for="f_rot">Turn (degrees)</label><input id="f_rot" name="rot" type="number" min="0" max="359" step="15" value="${Math.round(e.rot || 0) % 360}"></div>
          <button type="button" class="btn small" data-turn style="margin-bottom:.75rem">Turn 90°</button>
        </div>
        <label class="check field"><input type="checkbox" name="labelIn" ${(e.labelIn ?? STRUCT_SHAPES.has(e.shape)) ? "checked" : ""}> Show the name inside</label>
        <label class="check field"><input type="checkbox" name="noLabel" ${e.noLabel ? "checked" : ""}> Hide the name on the map</label>
      </div>
      <div class="row">
        <div class="field"><label for="f_hp">HP</label><input id="f_hp" name="hp" type="number" value="${e.hp ?? ""}"></div>
        <div class="field"><label for="f_mhp">Max HP</label><input id="f_mhp" name="maxHp" type="number" value="${e.maxHp ?? ""}"></div>
      </div>
      <div class="field"><label for="f_ac">Armor class (optional)</label><input id="f_ac" name="ac" type="number" min="0" max="40" value="${e.ac ?? ""}" placeholder="From its stat block or sheet"><small class="hint">Used when someone attacks it. Leave blank to use the stat block or the character sheet.</small></div>
      <div class="field" data-grp="people"><label for="f_speed">Speed (feet)</label><input id="f_speed" name="speed" type="number" min="0" max="300" step="5" value="${e.speed ?? ""}" placeholder="From their sheet, or 30"></div>
      ${e.moved ? `<label class="check field" data-grp="people"><input type="checkbox" name="resetMove"> Give back the ${e.moved} feet moved this turn</label>` : ""}
      <div class="field"><label for="f_img">Token image</label><input id="f_img" name="image" type="file" accept="image/*"></div>
      ${e.img ? '<label class="check field"><input type="checkbox" name="rmimg"> Remove current image</label>' : ""}
      <label class="check field"><input type="checkbox" name="hidden" ${e.hidden ? "checked" : ""}> Hidden from players</label>
      <div class="field hunt" data-grp="hunt" ${e.hidden ? "" : "hidden"}>
        <label for="f_pdc">Perception DC to notice it (optional)</label>
        <div class="row" style="align-items:flex-end">
          <input id="f_pdc" name="pdc" type="number" min="1" max="40" value="${e.pdc ?? ""}" placeholder="No check">
          <div class="field" style="margin:0"><label for="f_prange">Within (squares)</label><input id="f_prange" name="prange" type="number" min="0" max="100" value="${e.prange ?? ""}" placeholder="6"></div>
        </div>
        <label class="check"><input type="checkbox" name="pauto" ${e.pauto ? "checked" : ""}> Reveal it automatically when found</label>
        <small class="hint">When a player's Perception roll meets the DC and they are within range, you're told (or it appears, if automatic). 0 squares means from anywhere on the map.</small>
      </div>
      <label class="check field"><input type="checkbox" name="down" ${e.down ? "checked" : ""}> Down / dead / destroyed</label>
      <div class="dlg-actions">
        <button type="button" class="btn danger push" data-delete>Delete token</button>
        <button type="button" class="btn" data-close>Cancel</button>
        <button type="submit" class="btn primary">Save</button>
      </div>
    </form>`,
    (d) => {
      const wasPc = e.type === "pc";
      e.name = d.name.trim() || e.name;
      e.type = d.type;
      e.size = clamp(Number(d.size) || e.size || 1, PERSON_MIN, PERSON_MAX);
      if (e.type === "object") {
        e.icon = d.icon ?? "";
        e.shape = d.shape || "box";
        e.tint = d.tint || "";
        e.labelIn = d.labelIn === "on";
        e.w = clamp(Number(d.w) || 1, OBJECT_MIN, OBJECT_MAX);
        e.h = clamp(Number(d.h) || 1, OBJECT_MIN, OBJECT_MAX);
        e.rot = (((Math.round(Number(d.rot)) || 0) % 360) + 360) % 360;
        e.noLabel = d.noLabel === "on";
      } else if (d.face === "" || d.face === undefined) delete e.rot;
      else e.rot = (((Math.round(Number(d.face)) || 0) % 360) + 360) % 360;
      e.hp = d.hp === "" ? null : Number(d.hp);
      e.maxHp = d.maxHp === "" ? null : Number(d.maxHp);
      if (d.speed === "" || d.speed === undefined) delete e.speed; else e.speed = clamp(Number(d.speed) || 0, 0, 300);
      if (d.resetMove === "on") { e.moved = 0; e.dashed = false; }
      e.hidden = d.hidden === "on";
      e.down = d.down === "on";
      if (d.ac === "" || d.ac === undefined) delete e.ac; else e.ac = clamp(Number(d.ac) || 0, 0, 40);
      if (d.pdc === "" || d.pdc === undefined) { delete e.pdc; delete e.prange; delete e.pauto; delete e.noticed; }
      else { e.pdc = clamp(Number(d.pdc) || 1, 1, 40); e.prange = d.prange === "" || d.prange === undefined ? 6 : clamp(Number(d.prange) || 0, 0, 100); e.pauto = d.pauto === "on"; }
      if (e.type === "pc" && !state.inv[e.id]) state.inv[e.id] = [];
      if (e.type === "pc" && state.shops) state.shops = state.shops.filter((x) => x !== e.id);
      if (wasPc && e.type !== "pc") returnItemsToStash(e.id, "stash");
      const file = d.image instanceof File && d.image.size > 0 ? d.image : null;
      if (d.rmimg === "on" && !file) removeTokenImage(e);
      dlg.close();
      changed();
      if (file) uploadTokenImage(e, file);
    },
    (root) => {
      root.querySelector("[data-stats]")?.addEventListener("click", () => { dlg.close(); showStats(e.cid, e.name, e.id); });
      root.querySelector("[data-items]")?.addEventListener("click", () => { dlg.close(); openInvFor(e.id); });
      root.querySelector("[data-pcsheet]")?.addEventListener("click", () => { dlg.close(); showPcCard(e.id); });
      root.querySelector("[data-surgego]")?.addEventListener("click", () => { dlg.close(); surgeDialog(e); });
      // Show the size box for people, or the picture / size / turn boxes for objects.
      const sync = () => {
        const obj = root.querySelector("#f_type").value === "object";
        root.querySelector('[data-grp="object"]').hidden = !obj;
        root.querySelector('[name="hidden"]').addEventListener("change", (ev) => { root.querySelector('[data-grp="hunt"]').hidden = !ev.target.checked; });
        root.querySelector('[data-grp="people"]').hidden = obj;
      };
      root.querySelector("#f_type").addEventListener("change", sync);
      sync();
      // Half / Double, and "keep proportions" while typing a width or a height
      const fw = root.querySelector("#f_w"), fh = root.querySelector("#f_h"), keep = root.querySelector("#f_keep");
      const round2 = (v) => String(Math.round(clamp(v, OBJECT_MIN, OBJECT_MAX) * 100) / 100);
      root.querySelector("[data-setsize]").addEventListener("click", () => { fw.value = fh.value = "1"; });   // a potion, a key, a scroll: one square
      root.querySelectorAll("[data-scale]").forEach((b) => b.addEventListener("click", () => {
        const f = Number(b.dataset.scale);
        fw.value = round2((Number(fw.value) || 1) * f);
        fh.value = round2((Number(fh.value) || 1) * f);
      }));
      let ratio = 1;
      keep.addEventListener("change", () => { ratio = (Number(fh.value) || 1) / (Number(fw.value) || 1); });
      fw.addEventListener("input", () => { if (keep.checked && Number(fw.value) > 0) fh.value = round2(Number(fw.value) * ratio); });
      fh.addEventListener("input", () => { if (keep.checked && Number(fh.value) > 0) fw.value = round2(Number(fh.value) / ratio); });
      root.querySelector("[data-turn]").addEventListener("click", () => {
        const r = root.querySelector("#f_rot");
        r.value = (((Math.round(Number(r.value)) || 0) + 90) % 360);
      });
      root.querySelector("[data-delete]").addEventListener("click", () => {
        if (!confirm(`Delete ${e.name}?`)) return;
        deleteToken(e.id);
        dlg.close();
      });
    });
}

async function squareImage(file, size = 192) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(bmp.width, bmp.height);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#20283a";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
  return new Promise((r) => c.toBlob(r, "image/jpeg", 0.88));
}

async function uploadTokenImage(e, file) {
  setSync("Uploading image…");
  try {
    const blob = await squareImage(file);
    await call(`img/${room}/${e.id}`, { method: "PUT", body: blob, pin });
    const rev = Date.now();
    localImgs.set(e.id, { rev, url: URL.createObjectURL(blob) });
    if (e.lyc0) { e.lyc0.img = rev; if (e.imgAs) { toast(`Saved as ${e.name}'s own picture: it shows when they're back in their own form.`); changed(); return; } }   // (in another form: their own picture for later)
    e.img = rev;
    changed();
  } catch (err) {
    setSync("Saved");
    toast("Could not upload the image: " + (err.message || "unknown error"));
  }
}

function removeTokenImage(e) {
  if (e.lyc0) { e.lyc0.img = null; if (e.imgAs) return; }
  e.img = null;
  localImgs.delete(e.id);
  call(`img/${room}/${e.id}`, { method: "DELETE", pin }).catch(() => {});
}

function returnItemsToStash(id, dest = "") {
  const items = state.inv[id] || [], e = ent(id), to = dest || (e && e.type !== "pc" ? "dm" : "stash");   // a player's things go to the party; an NPC's or enemy's to you
  if (items.length) state.inv[to] = (state.inv[to] || []).concat(items.map(({ use, ...it }) => it));
  if (items.length && to === "dm") toast(`${e.name}'s items went to DM only.`);
  delete state.inv[id];
  if (state.shops) state.shops = state.shops.filter((x) => x !== id);
}

function deleteToken(id, quiet = false) {
  const gone = ent(id);
  if (gone?.img) removeTokenImage(gone);
  if (gone?.locked) call(`logins/${room}/${id}`, { method: "DELETE", pin }).catch(() => {});
  if (gone?.acct) call(`join/${room}/${id}`, { method: "DELETE", pin }).catch(() => {});
  returnItemsToStash(id);
  state.ents = state.ents.filter((e) => e.id !== id);
  removeFromInit(id, false);
  if (selId === id) selId = null;
  selGroup.delete(id);
  if (!quiet) changed();
}
/* The Delete (or Backspace) key: the selected token, or every token in a selected group. Player characters stay (their login and
   place in the campaign go with their token, so that's done from their Edit on purpose). Asks first, on the screen you're on. */
function deleteSelected(win = window) {
  const list = (selGroup.size > 1 ? [...selGroup] : selId ? [selId] : []).map(ent).filter(Boolean);
  if (!list.length) return false;
  const pcs = list.filter((e) => e.type === "pc"), del = list.filter((e) => e.type !== "pc");
  if (!del.length) { toast(`Player characters aren't deleted with the Delete key: use Edit › Delete on ${pcs.map((e) => e.name).join(", ")}.`); return true; }
  const names = del.map((e) => e.name), what = names.length <= 4 ? names.join(", ") : `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`;
  if (!win.confirm(`Delete ${what}?${pcs.length ? `\n\n${pcs.map((e) => e.name).join(", ")} stay${pcs.length === 1 ? "s" : ""}: player characters are deleted from their Edit.` : ""}`)) return true;
  for (const e of del) deleteToken(e.id, true);
  selGroup = new Set();
  selId = pcs[0]?.id || null;
  changed();
  toast(`Deleted ${del.length === 1 ? del[0].name : `${del.length} tokens`}.`);
  return true;
}

function hpDialog(id) {
  const e = ent(id);
  if (!e) return;
  openDlg(`
    <form>
      <h2>${esc(e.name)}: HP ${e.hp ?? "?"}${e.maxHp != null ? " / " + e.maxHp : ""}</h2>
      <div class="field"><label for="h_amt">Amount</label><input id="h_amt" name="amt" type="number" min="0" inputmode="numeric" autofocus></div>
      <div class="dlg-actions" style="justify-content:flex-start;margin-top:0">
        <button type="submit" value="dmg" class="btn danger">Damage</button>
        <button type="submit" value="heal" class="btn">Heal</button>
      </div>
      <h3 style="margin-top:1.2rem">Set directly</h3>
      <div class="row" style="margin-top:.5rem">
        <div class="field"><label for="h_hp">HP</label><input id="h_hp" name="hp" type="number" value="${e.hp ?? ""}"></div>
        <div class="field"><label for="h_mhp">Max HP</label><input id="h_mhp" name="maxHp" type="number" value="${e.maxHp ?? ""}"></div>
      </div>
      <div class="dlg-actions">
        <button type="button" class="btn" data-close>Cancel</button>
        <button type="submit" value="set" class="btn primary">Set HP</button>
      </div>
    </form>`,
    (d, act) => {
      const amt = Math.abs(Number(d.amt) || 0);
      if (act === "set") {
        e.hp = d.hp === "" ? null : Number(d.hp);
        e.maxHp = d.maxHp === "" ? null : Number(d.maxHp);
      } else if (amt) {
        const base = e.hp ?? e.maxHp ?? 0;
        e.hp = act === "dmg" ? Math.max(0, base - amt) : e.maxHp != null ? Math.min(e.maxHp, base + amt) : base + amt;
        logHp(e, act === "dmg" ? -amt : amt);
      }
      dlg.close();
      changed();
    });
}

/* ---------- initiative ---------- */
const hpText = (e) => (e.hp != null ? `${e.hp}${e.maxHp != null ? "/" + e.maxHp : ""}` : "HP");

function renderInit() {
  const I = state.init;
  const byId = new Map(state.ents.map((e) => [e.id, e]));
  $("#roundLbl").textContent = I.on ? `Round ${I.round}` : "Not started";
  $("#startBtn").textContent = I.on ? "End combat" : "Start combat";
  const rows = I.list.map((it) => {
    const e = byId.get(it.id);
    if (!e) return "";
    return `<li class="irow ${I.on && I.turnId === it.id ? "turn" : ""} ${e.down ? "down" : ""} ${combatCtl && pinnedId === e.id ? "pinned" : ""}" data-id="${e.id}">
      <span class="dot" style="--c:${TYPES[e.type].color}"></span>
      <button class="iname" data-act="edit" title="Edit token">${esc(e.name)}${e.hidden ? " (hidden)" : ""}</button>
      <button class="ihp ${e.type !== "pc" ? "foehp" : ""}" data-act="hp" title="Damage or heal">${hpText(e)}</button>
      <input class="iinit" type="number" inputmode="numeric" data-act="init" value="${it.init ?? ""}" aria-label="Initiative for ${esc(e.name)}">
      <button class="x" data-act="uninit" aria-label="Remove ${esc(e.name)} from initiative">×</button>
    </li>`;
  }).join("");
  $("#initList").innerHTML = rows || '<li class="empty">Use “Init” on a token below, or “Add everyone”.</li>';
  const cur = I.on ? byId.get(I.turnId) : null, strip = initHolder.querySelector("[data-turn]");
  strip.innerHTML = I.on ? `Round ${I.round}${cur ? ` · ${esc(cur.name)}'s turn` : ""} <small>${esc(I.list.map((it) => byId.get(it.id)?.name).filter(Boolean).join(" · "))}</small>` : "Combat hasn't started.";
  initHolder.querySelector('[data-act="next"]').hidden = !I.on;
  renderLog();
}

$("#initList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  const row = e.target.closest(".irow");
  if (!b && row && combatCtl) { pinCombatant(row.dataset.id); return; }   // a click on the row itself shows that card
  if (!b || !row) return;
  const id = row.dataset.id;
  if (b.dataset.act === "edit") editToken(id);
  else if (b.dataset.act === "hp") hpDialog(id);
  else if (b.dataset.act === "uninit") { removeFromInit(id, true); }
});
$("#initList").addEventListener("change", (e) => {
  if (e.target.dataset.act !== "init") return;
  const id = e.target.closest(".irow").dataset.id;
  const it = state.init.list.find((x) => x.id === id);
  if (!it) return;
  it.init = e.target.value === "" ? null : Number(e.target.value);
  bump(); scheduleSave();
});

function addToInit(id) {
  if (!state.init.list.some((i) => i.id === id)) state.init.list.push({ id, init: null });
}
function removeFromInit(id, render) {
  const I = state.init;
  const idx = I.list.findIndex((i) => i.id === id);
  if (idx < 0) return;
  if (I.turnId === id) {
    const nxt = I.list[idx + 1] || I.list[0];
    I.turnId = nxt && nxt.id !== id ? nxt.id : null;
  }
  I.list.splice(idx, 1);
  if (!I.list.length) I.on = false;
  if (render) changed();
}
const sortInit = () => state.init.list.sort((a, b) => (b.init ?? -Infinity) - (a.init ?? -Infinity));

$("#sortBtn").onclick = () => { sortInit(); changed(); };
$("#rollBtn").onclick = () => {
  let n = 0;
  for (const it of state.init.list) {
    const e = ent(it.id);
    if (e && e.type !== "pc" && it.init == null) { it.init = 1 + Math.floor(Math.random() * 20) + (e.initMod || 0); n++; }
  }
  if (!n) toast("Nobody to roll for. Players enter their own numbers.");
  sortInit();
  changed();
};
$("#addAllBtn").onclick = () => { state.ents.filter((e) => e.type !== "object").forEach((e) => addToInit(e.id)); changed(); };
$("#startBtn").onclick = () => {
  const I = state.init;
  if (I.on) { logPush({ k: "end" }); I.on = false; I.turnId = null; }
  else {
    if (!I.list.length) { toast("Add some tokens to initiative first."); return; }
    sortInit();
    fileLastFight();
    state.clog = [];
    I.on = true; I.round = 1; I.turnId = I.list[0].id; I.cid = uid(); state.reacted = {}; state.oa = [];
    logPush({ k: "start" });
    logTurn();
    logShown = "";
  }
  changed();
};
function step(dir) {
  const I = state.init;
  if (!I.on || !I.list.length) return;
  let idx = I.list.findIndex((i) => i.id === I.turnId);
  if (idx < 0) idx = dir > 0 ? -1 : 0;
  for (let tries = 0; tries < I.list.length; tries++) {
    idx += dir;
    if (idx >= I.list.length) { idx = 0; I.round++; }
    if (idx < 0) { idx = I.list.length - 1; I.round = Math.max(1, I.round - 1); }
    const e = ent(I.list[idx].id);
    if (e && !e.down) break;
  }
  I.turnId = I.list[idx].id;
  if (state.reacted) delete state.reacted[I.turnId];   // (a creature's reaction comes back at the start of its turn)
  if (dir > 0) logTurn();
  changed();
}
$("#nextBtn").onclick = () => step(1);
$("#prevBtn").onclick = () => step(-1);

/* ---------- token list ----------
   With room (the first tab with the map elsewhere, or a screen of its own) each row also shows its type, hit points and armor
   class, as a table: see #tokCard's container rule in styles.css. */
const TYPE_WORD = { pc: "Player", npc: "NPC", enemy: "Enemy", object: "Object" };
const acNum = (v) => { const n = parseInt(String(v ?? ""), 10); return Number.isFinite(n) ? n : null; };
function tokAc(e) {
  if (e.ac != null && e.ac !== "") return acNum(e.ac);
  if (e.cid) { const c = (creaturesCache || []).find((x) => x.id === e.cid); return c ? acNum(c.ac) : null; }
  if (e.type === "pc") { try { return pcInfo(e)?.ac ?? null; } catch { return null; } }
  return null;
}
const tokWide = () => (cardEl.tokCard?.getBoundingClientRect().width || 0) >= 640;
let tokLibAsked = false;
function renderTokens() {
  $("#tokCount").textContent = `${state.ents.length} on the map`;
  const wide = tokWide();
  if (wide && !creaturesCache && !tokLibAsked && state.ents.some((e) => e.cid)) {   // (armor class from the stat blocks)
    tokLibAsked = true;
    ensureCreatures().list().then((l) => { creaturesCache = l; renderTokens(); }).catch(() => {});
  }
  $("#tokList").innerHTML = state.ents.map((e) => {
    const inInit = state.init.list.some((i) => i.id === e.id), ac = wide ? tokAc(e) : null;
    return `<li class="trow ${selId === e.id || selGroup.has(e.id) ? "sel" : ""} ${e.down ? "down" : ""}" data-id="${e.id}">
      ${e.type === "object" && (e.icon ?? "📦") ? `<span class="oicon" aria-hidden="true">${esc(e.icon ?? "📦")}</span>`
        : `<span class="dot" style="--c:${(e.type === "object" && e.tint) || TYPES[e.type].color}"></span>`}
      <button class="tname" data-act="focus">${esc(e.name)}</button>
      <span class="tx ttype" style="color:${TYPES[e.type].color}">${TYPE_WORD[e.type] || ""}</span>
      ${e.type === "object" && e.hp == null ? '<span class="tx thp"></span>' : `<button class="tx thp ihp ${e.type !== "pc" ? "foehp" : ""}" data-act="hp" title="Damage or heal ${esc(e.name)}">${hpText(e)}</button>`}
      <span class="tx tac" title="Armor class">${ac ?? "—"}</span>
      <span class="tbtns">
      ${e.hidden && e.pdc != null && e.pdc !== "" ? `<small class="dcnote" title="Perception DC to notice it">DC ${esc(e.pdc)}</small>` : ""}
      ${e.hidden && e.noticed ? `<small class="noticed-tag" title="Spotted with a Perception check">Noticed by ${esc(e.noticed.by)} (${esc(e.noticed.roll)})</small><button class="btn small primary" data-act="reveal">Reveal</button>` : ""}
      <button class="btn small ghost" data-act="vis" aria-pressed="${!!e.hidden}">${e.hidden ? "Hidden" : "Visible"}</button>
      <button class="btn small ghost" data-act="rot" aria-label="Turn ${esc(e.name)} ${e.type === "object" ? 90 : 45} degrees" title="Turn ${e.type === "object" ? 90 : 45}°">↻</button>
      <button class="btn small ghost" data-act="init" aria-pressed="${inInit}">Init</button>
      ${e.cid ? '<button class="btn small ghost" data-act="stats" title="Show its stat block">Stats</button>' : ""}
      ${e.type === "pc" ? '<button class="btn small ghost" data-act="sheet" title="Show this character\'s stats, abilities and spells">Sheet</button>' : ""}
      ${e.type === "pc" && e.lycForms ? `<button class="btn small ${e.lform ? "primary" : "ghost"}" data-act="lform" title="Change their form (lycanthropy)">${esc(e.lform || "Own form")}</button>` : ""}
      <button class="btn small ghost" data-act="edit">Edit</button>
      </span>
    </li>`;
  }).join("") || '<li class="empty">No tokens yet. Add your players first.</li>';
}
/* The list changes shape with its width (the first tab, a window): draw it again when it crosses the line. */
{
  let wasWide = null;
  new ResizeObserver(() => { const w = tokWide(); if (state && w !== wasWide) { wasWide = w; renderTokens(); } }).observe(cardEl.tokCard || document.getElementById("tokCard"));
}
/* Turning a token: objects a quarter turn, creatures 45° (their facing). */
function turnToken(e, dir, quiet) {
  const step = e.type === "object" ? 90 : 45;
  e.rot = ((((Math.round(Number(e.rot)) || 0) + dir * step) % 360) + 360) % 360;
  if (!quiet) changed();
}
/* Map keys (here, and in the map's or the tokens' own window): M measures, R turns, Delete deletes, Esc clears. */
function onMapKey(ev) {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const doc = ev.target?.ownerDocument || document;
  if (ev.target.closest?.("input, textarea, select, [contenteditable]") || document.querySelector("dialog[open]") || doc.querySelector("dialog[open]")) return;
  if ((ev.key === "Delete" || ev.key === "Backspace") && (doc !== document || tab === "map")) {   // (only where the map or the tokens are in view)
    if (deleteSelected(doc.defaultView || window)) ev.preventDefault();
    return;
  }
  if (ev.key === "Escape" && mv.measuring) { setMeasure(false); return; }
  if (ev.key === "Escape" && (selGroup.size || mv.boxMode)) { selGroup = new Set(); if (mv.boxMode) setBoxMode(false); renderMap(); renderTokens(); return; }
  if (ev.key === "m" || ev.key === "M") { ev.preventDefault(); setMeasure(!mv.measuring); return; }
  if (ev.key !== "r" && ev.key !== "R") return;
  const list = selGroup.size > 1 ? [...selGroup].map(ent).filter(Boolean) : [selId ? ent(selId) : null].filter(Boolean);
  if (!list.length) return;
  ev.preventDefault();
  for (const e of list) turnToken(e, ev.shiftKey ? -1 : 1, true);
  changed();
}
document.addEventListener("keydown", onMapKey);
/* Select area: on a tablet, where there's no Shift key, a drag on the map draws a selection box. */
function setBoxMode(on) {
  mv.boxMode = on;
  $("#boxSel").setAttribute("aria-pressed", String(on));
  $("#stage").classList.toggle("boxing", on);
}
$("#boxSel").addEventListener("click", () => { if (mv.measuring) setMeasure(false); setBoxMode(!mv.boxMode); if (mv.boxMode) toast("Drag on the map to select tokens. Tap the button again (or Esc) to stop."); });
/* Measure: a ruler on the map (common.js), on this screen only. */
function setMeasure(on) {
  if (on && mv.boxMode) setBoxMode(false);
  mv.setMeasure(on);
  $("#measureBtn").setAttribute("aria-pressed", String(!!on));
}
$("#measureBtn").addEventListener("click", () => setMeasure(!mv.measuring));
$("#tokList").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-act]");
  const row = ev.target.closest(".trow");
  if (!b || !row) return;
  const id = row.dataset.id;
  const e = ent(id);
  if (!e) return;
  switch (b.dataset.act) {
    case "focus": select(id); mv.focus(id); break;
    case "vis": e.hidden = !e.hidden; changed(); break;
    case "rot": turnToken(e, 1); break;
    case "init":
      if (state.init.list.some((i) => i.id === id)) removeFromInit(id, true);
      else { addToInit(id); changed(); }
      break;
    case "stats": showStats(e.cid, e.name, e.id); break;
    case "reveal": e.hidden = false; delete e.noticed; changed(); break;
    case "sheet": showPcCard(id); break;
    case "lform": formDialog(e); break;
    case "edit": editToken(id); break;
    case "hp": hpDialog(id); break;
  }
});

function renderSide() { renderInit(); renderTokens(); renderCombat(); scheduleTactics(); }

/* ---------- inventory ---------- */
/* The columns: the party stash, each player, the DM's own, then each NPC or enemy the DM has given an inventory. On an NPC or
   enemy, an equipped weapon is one of its attacks, an equipped shield adds to its AC and a magic focus to its spells; an NPC's
   inventory can be opened as a shop, where players see everything it hasn't equipped. */
const isNpcOwner = (id) => { const e = ent(id); return !!e && (e.type === "npc" || e.type === "enemy"); };
const shopOpen = (id) => (state.shops || []).includes(id);
const npcOwners = () => state.ents.filter((e) => (e.type === "npc" || e.type === "enemy") && Array.isArray(state.inv[e.id]));
const owners = () => [
  { id: "stash", name: "Party stash", kind: "stash", sub: "Shared with all players" },
  ...state.ents.filter((e) => e.type === "pc").map((e) => ({ id: e.id, name: e.name, kind: "pc", sub: "Visible to players" })),
  { id: "dm", name: "DM only", kind: "dm", sub: "Hidden from players" },
  ...npcOwners().map((e) => ({ id: e.id, name: e.name, kind: e.type, npc: true,
    sub: shopOpen(e.id) ? "Shop open: players see everything it hasn't equipped" : `${e.type === "npc" ? "NPC" : "Enemy"}${e.hidden ? " (hidden)" : ""} · players don't see this` })),
];
const shortNote = (t) => { const s = String(t || "").replace(/\s+/g, " ").trim(); return s.length > 90 ? s.slice(0, 88) + "…" : s; };

function itemCard(it, o) {
  const eq = isEquipped(it);
  return `
        <article class="item" data-id="${it.id}" data-owner="${o.id}">
          <span class="grip" aria-hidden="true">⋮⋮</span>
          <div class="imain"><b>${esc(it.name)}</b>${(() => { const m = itemMetaHTML(it); return m ? `<span class="imeta">${m}</span>` : ""; })()}${it.note ? `<small>${esc(shortNote(it.note))}</small>` : ""}
            ${(it.powers || []).length ? `<small class="ipwtag">✦ ${it.powers.map((x) => esc(x.name) + (x.hidden ? " (dormant)" : "")).join(", ")}</small>` : ""}
            ${it.held ? `<span class="iheld">Rarer than your starting limit: waiting for you. <button type="button" class="btn small primary" data-allow>Allow it</button></span>` : ""}
            ${o.npc ? `<span><button type="button" class="ieq" data-eq aria-pressed="${eq}" title="${eq ? "It's using this. Tap to put it away." : "Tap to have it use this (wield or wear it)."}">${eq ? "Equipped" : o.kind === "npc" && shopOpen(o.id) ? "For sale" : "Not equipped"}</button></span>` : ""}</div>
          <div class="qty"><button data-q="-1" aria-label="Decrease quantity">−</button><span>${it.qty}</span><button data-q="1" aria-label="Increase quantity">+</button></div>
        </article>`;
}

function renderInv() {
  for (const o of owners()) state.inv[o.id] ||= [];
  queueMicrotask(syncAllGear);
  const cols = owners().map((o) => {
    const items = state.inv[o.id];
    const open = o.npc && shopOpen(o.id);
    return `<section class="col ${o.kind}${o.npc ? " npcinv" : ""}${open ? " shop" : ""}" data-owner="${o.id}">
      <header><h3>${esc(o.name)}</h3><span class="sub" style="margin:0">${items.length} item${items.length === 1 ? "" : "s"}</span></header>
      <div class="sub">${esc(o.sub)}</div>
      ${o.npc ? `<div class="colbtns">${o.kind === "npc" ? `<button class="btn small ${open ? "primary" : ""}" data-shop="${o.id}" aria-pressed="${open}" type="button">${open ? "Close the shop" : "Open as a shop"}</button>` : ""}
        ${items.length ? "" : `<button class="btn small ghost" data-dropinv="${o.id}" type="button" title="Take this column away (it has nothing in it)">Remove</button>`}</div>` : ""}
      <div class="items">${items.map((it) => itemCard(it, o)).join("")}</div>
      <div class="coladd"><button class="btn small" data-add="${o.id}" type="button">Add item</button><button class="btn small ghost" data-lib="${o.id}" type="button" title="Add from the item library">Library…</button><button class="btn small ghost" data-upload="${o.id}" type="button" title="Add items from a file (.json), like the ones an item's Download makes">Upload…</button></div>
    </section>`;
  }).join("");
  const choices = state.ents.filter((e) => (e.type === "npc" || e.type === "enemy") && !Array.isArray(state.inv[e.id]));
  const picker = `<section class="col addinv">
      <header><h3>NPCs and enemies</h3></header>
      <div class="sub">Give one an inventory. What it has equipped counts on its stat block (weapons become its attacks, a shield adds to its AC); everything it carries is loot you can drag to the players. An NPC's can be opened as a shop.</div>
      ${choices.length ? `<select data-addinv aria-label="Give an NPC or enemy an inventory"><option value="">Choose one…</option>${choices.map((e) => `<option value="${e.id}">${esc(e.name)} (${e.type === "npc" ? "NPC" : "enemy"}${e.hidden ? ", hidden" : ""})</option>`).join("")}</select>`
        : `<p class="hint">${npcOwners().length ? "Every NPC and enemy on the map has one." : "Put NPCs or enemies on the map first."}</p>`}
    </section>`;
  $("#board").innerHTML = cols + picker;
}

/* Open the Inventory tab at this NPC's or enemy's column (giving it one if it has none). */
function openInvFor(id) {
  if (!isNpcOwner(id)) return;
  if (!Array.isArray(state.inv[id])) { state.inv[id] = []; changed(); }
  setTab("inv");
  const col = $(`#board .col[data-owner="${id}"]`);
  col?.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "smooth" });
  col?.classList.add("flash"); setTimeout(() => col?.classList.remove("flash"), 1600);
}

const board = $("#board");
let justDragged = false;

board.addEventListener("click", (e) => {
  if (justDragged) return;
  const add = e.target.closest("[data-add]");
  if (add) return itemDialog(add.dataset.add, null);
  const lib = e.target.closest("[data-lib]");
  if (lib) return openItems(lib.dataset.lib);
  const up = e.target.closest("[data-upload]");
  if (up) { uploadTo = up.dataset.upload; $("#itemUpFile").click(); return; }
  const sh = e.target.closest("[data-shop]");
  if (sh) {
    const id = sh.dataset.shop, open = !shopOpen(id);
    state.shops = (state.shops || []).filter((x) => x !== id && ent(x));
    if (open) state.shops.push(id);
    changed();
    toast(open ? `${ent(id)?.name}'s shop is open: players see what it hasn't equipped, with prices.` : `${ent(id)?.name}'s shop is closed.`);
    return;
  }
  const drop = e.target.closest("[data-dropinv]");
  if (drop) {
    const id = drop.dataset.dropinv;
    if ((state.inv[id] || []).length) return;
    delete state.inv[id];
    state.shops = (state.shops || []).filter((x) => x !== id);
    changed();
    return;
  }
  const item = e.target.closest(".item");
  if (!item) return;
  const owner = item.dataset.owner;
  const it = state.inv[owner].find((x) => x.id === item.dataset.id);
  if (!it) return;
  const q = e.target.closest("[data-q]");
  if (q) { it.qty = Math.max(1, it.qty + Number(q.dataset.q)); changed(); return; }
  if (e.target.closest("[data-eq]")) { it.use = !isEquipped(it); changed(); return; }
  if (e.target.closest("[data-allow]")) { delete it.held; changed(); toast(`${it.name} allowed: it works on their sheet now.`); refreshSettingsBadge().catch(() => {}); return; }
  itemDialog(owner, it);
});
board.addEventListener("change", (e) => {
  const sel = e.target.closest("[data-addinv]");
  if (!sel || !sel.value) return;
  openInvFor(sel.value);
});

/* Items from files (.json): each comes in as a new item, in the column whose Upload… was pressed. On an enemy it starts equipped,
   the same as a new item added by hand. */
let uploadTo = "stash";
$("#itemUpFile").addEventListener("change", async (e) => {
  const files = [...(e.target.files || [])];
  e.target.value = "";
  if (!files.length) return;
  const o = owners().find((x) => x.id === uploadTo);
  if (!o) { toast("That inventory isn't there any more. Choose another."); return; }
  const added = [], problems = [];
  for (const f of files) {
    try {
      if (f.size > 2 * 1024 * 1024) throw new Error("it's over 2 MB");
      const { items, skipped } = readItemFile(await f.text());
      added.push(...items);
      if (skipped) problems.push(`${f.name}: ${skipped} without a name skipped`);
    } catch (err) { problems.push(`${f.name}: ${err.message}`); }
  }
  if (added.length) {
    const enemy = ent(o.id)?.type === "enemy";
    for (const it of added) { if (o.npc) it.use = enemy; (state.inv[o.id] ||= []).push(it); }
    changed();
  }
  const where = o.kind === "stash" ? "the party stash" : o.kind === "dm" ? "your own items (DM only)" : `${o.name}'s inventory`;
  toast(added.length ? `${added.length === 1 ? added[0].name : `${added.length} items`} added to ${where}.${problems.length ? ` (${problems.join("; ")})` : ""}`
    : `Nothing added. ${problems.join("; ")}`);
});

/* The item library: copies go into whichever column is chosen (an enemy uses what it's given; an NPC keeps it, for its shop). */
const ownerLabel = (o) => (o.kind === "pc" ? `${o.name} (player)` : o.npc ? `${o.name} (${o.kind === "npc" ? "NPC" : "enemy"})` : o.name);
function openItems(target = "stash") {
  openItemLibrary({ doc: document, room, pin, who: "dm", target,
    targets: () => owners().map((o) => ({ id: o.id, name: ownerLabel(o), kind: o.kind })),
    onAdd(item, { target: to, use }) {
      const o = owners().find((x) => x.id === to);
      if (!o) throw new Error("That inventory isn't there any more. Choose another.");
      if (o.npc) item.use = !!use; else delete item.use;
      (state.inv[to] ||= []).push(item);
      changed();
      return `${item.name}${item.qty > 1 ? ` ×${item.qty}` : ""} added to ${o.kind === "stash" ? "the party stash" : o.kind === "dm" ? "the DM's own items" : `${o.name}'s inventory`}${o.npc && item.use ? " (equipped)" : ""}.`;
    } });
}
$("#itemLibBtn").addEventListener("click", () => openItems("stash"));

/* Items with stats that a player holds appear on their sheet: keep every loaded sheet in step with the inventory. A character's own
   equipment from before the campaign belongs in the inventory too: the server moves it when the DM lets them in, and this catches
   anything that turns up on a sheet later. It's copied into their column first, and taken off the sheet once the server holds it. */
let importing = false;
function syncAllGear() {
  for (const [pid, o] of sheets) {
    if (!o?.store?.loaded) continue;
    const own = charOf(o.store.view).items || [];
    if (own.length && ent(pid) && state.stage !== "s0") {   // (in Session 0 their picks stay on their sheet until Session 1)
      const inv = (state.inv[pid] ||= []), have = new Set(inv.map((x) => x.id));
      const fresh = own.filter((it) => !have.has(it.id));
      if (fresh.length) { inv.push(...fresh.map((it) => { const c = clone(it); delete c.use; if (overCap(c, state.rules?.itemCap)) c.held = true; return c; })); importing = true; changed(); toast(`${ent(pid).name} brought ${fresh.length === 1 ? fresh[0].name : `${fresh.length} items`}: in their inventory now.`); }
      const kept = new Set(((synced && synced.inv?.[pid]) || []).map((x) => x.id));
      if (own.some((it) => kept.has(it.id))) o.store.mutate((d) => { const c = charOf(d); c.items = (c.items || []).filter((it) => !kept.has(it.id)); }, { key: "items-in", delay: 150 });
    }
    const items = [...(state.inv?.[pid] || []).filter((x) => !x.held), ...own.filter((x) => !overCap(x, state.rules?.itemCap))], probe = JSON.parse(JSON.stringify(charOf(o.store.view)));   // (own: not moved yet; held: waiting for the DM)
    if (syncGearFromItems(probe, items)) o.store.mutate((d) => syncGearFromItems(charOf(d), items), { key: "gear-sync", delay: 300 });
  }
}

async function itemDialog(owner, it) {
  let pendingGear;   // undefined: unchanged; null: removed; otherwise the new stats
  const oe = ent(owner), npc = isNpcOwner(owner);
  if (npc && oe.cid) creaturesCache = await ensureCreatures().list().catch(() => creaturesCache);   // (its stat block, for the weapon preview)
  const p = priceOf(it) || { n: "", coin: "gp" };
  const buyers = state.ents.filter((e) => e.type === "pc");
  const coinSel = (name, cur, attr = "") => `<select ${name ? `name="${name}"` : ""} ${attr} aria-label="Coin">${COINS.map((c) => `<option ${c === cur ? "selected" : ""}>${c}</option>`).join("")}</select>`;
  openDlg(`
    <form class="itemform">
      <h2>${it ? "Edit item" : "Add item"}${npc ? ` <small>· ${esc(oe.name)}</small>` : ""}</h2>
      <div class="field"><label for="i_name">Name</label><input id="i_name" name="name" type="text" value="${esc(it?.name || "")}" maxlength="60" required autofocus></div>
      <div class="cgrid itemgrid">
        <div class="field"><label for="i_qty">Quantity</label><input id="i_qty" name="qty" type="number" min="1" value="${it?.qty || 1}"></div>
        <div class="field"><label for="i_rar">Rarity</label><select id="i_rar" name="rarity">${RARITIES.map(([k, l]) => `<option value="${k}" ${k === (it?.rarity || "") ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="field"><label for="i_price">${npc && oe.type === "npc" ? "Price (each)" : "Value (each)"}</label><div class="pricebox"><input id="i_price" name="price" type="number" min="0" step="1" value="${p.n}" placeholder="none" inputmode="numeric">${coinSel("coin", p.coin)}</div></div>
      </div>
      <label class="check"><input type="checkbox" name="attune" ${it?.attune ? "checked" : ""}> Requires attunement</label>
      <div class="field"><label for="i_note">Description</label><textarea id="i_note" name="note" rows="3" maxlength="${DESC_MAX}" placeholder="What it does, its charges, its story…">${esc(it?.note || "")}</textarea></div>
      <div class="field gfield"><span class="lbl">Weapon, shield or focus</span><p class="hint" data-gsum>${it?.gear ? esc(gearSummary(it.gear)) : npc ? "Not a weapon, shield or focus. Give it stats and, equipped, it counts on this one's stat block." : "Not a weapon, shield or focus. Give it stats and, in a player's hands, it appears on their sheet."}</p>
        <button type="button" class="btn small" data-gbuild>${it?.gear ? "Change its stats…" : "Make it a weapon, shield or focus…"}</button>
        <button type="button" class="btn small ghost" data-gclear ${it?.gear ? "" : "hidden"}>Remove the stats</button></div>
      <div class="field pwfield"><span class="lbl">Powers and story</span>
        <div data-pwbox>${it ? powersHTML(it, { dm: true }) || '<p class="hint">None yet. Evolve it to give it powers, magic or a new name, keeping it the same item (whoever holds it keeps it).</p>' : '<p class="hint">Add the item first; then you can evolve it.</p>'}</div>
        ${it ? '<button type="button" class="btn small primary" data-evolve>Evolve this item…</button> <button type="button" class="btn small" data-tohb title="Players in your campaigns can pick it in Session 0, and you can add it from the item library">Add to the homebrew library</button> <button type="button" class="btn small ghost" data-itemdl title="Save it as a file (.json), with its powers and story, to upload into another campaign or share">Download</button>' : ""}</div>
      ${npc ? `<label class="check"><input type="checkbox" name="use" ${(it ? isEquipped(it) : oe.type === "enemy") ? "checked" : ""}> Equipped: ${esc(oe.name)} is using it</label>
        <p class="hint eqhint">An equipped weapon is one of its attacks, a shield adds to its AC, a magic focus to its spells.${oe.type === "npc" ? " In a shop, equipped things aren't for sale." : ""}</p>` : ""}
      ${npc && oe.type === "npc" && it && buyers.length ? `<fieldset class="sellbox"><legend>Sell it to a player</legend>
        <div class="sellrow">
          <label class="cf"><span>Buyer</span><select data-sbuyer>${buyers.map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join("")}</select></label>
          <label class="cf"><span>How many</span><input type="number" data-sqty min="1" max="${it.qty}" value="1" inputmode="numeric"></label>
          <label class="cf sprice"><span>For (total)</span><span class="pricebox"><input type="number" data-sprice min="0" step="1" value="${p.n || 0}" inputmode="numeric">${coinSel("", p.coin, "data-scoin")}</span></label>
          <button type="button" class="btn small primary" data-sell>Sell</button>
        </div>
        <p class="hint">It moves to their inventory, and the coins come off their sheet (with change). A price of 0 gives it to them.</p>
        <p class="msg bad" data-smsg role="alert"></p></fieldset>` : ""}
      <div class="dlg-actions">
        ${it ? '<button type="button" class="btn danger push" data-delete>Delete</button>' : ""}
        <button type="button" class="btn" data-close>Cancel</button>
        <button type="submit" class="btn primary">${it ? "Save" : "Add"}</button>
      </div>
    </form>`,
    (d) => {
      const target = applyItemForm(owner, it, d, pendingGear);
      if (!target) return;
      dlg.close();
      changed();
    },
    (root) => {
      // stats for a weapon, shield or focus (kept with the item; they follow it onto a player's sheet, or onto this creature's stat block)
      root.querySelector("[data-gbuild]").addEventListener("click", () => openGearBuilder({
        doc: document, value: pendingGear !== undefined ? pendingGear : it?.gear || null, title: "Weapon, shield or focus",
        attackOf: npc ? (g) => creatureNumbers(owner, g) : null,
        onSave: (g) => {
          pendingGear = g;
          root.querySelector("[data-gsum]").textContent = gearSummary(g);
          root.querySelector("[data-gclear]").hidden = false;
          const nm = root.querySelector("#i_name"); if (!nm.value.trim()) nm.value = g.name;
        } }));
      root.querySelector("[data-gclear]").addEventListener("click", (e) => { pendingGear = null; root.querySelector("[data-gsum]").textContent = "Not a weapon, shield or focus."; e.currentTarget.hidden = true; });
      // its powers: mark a use, restore them, reveal a dormant one (or hide it again), remove one; saved straight away
      root.querySelector("[data-pwbox]")?.addEventListener("click", (e) => {
        const b = e.target.closest("[data-pwact]"), x = b && (it.powers || []).find((p) => p.id === b.closest("[data-pw]")?.dataset.pw);
        if (!x) return;
        const act = b.dataset.pwact;
        if (act === "use") x.used = Math.min(x.uses, (x.used || 0) + 1);
        else if (act === "restore") x.used = 0;
        else if (act === "reveal") { delete x.hidden; (it.hist ||= []).push({ id: uid(), t: Date.now(), title: `${x.name} awakens`, text: "Its dormant power makes itself known." }); toast(`${x.name} is revealed: the players can see it now.`); }
        else if (act === "hide") { x.hidden = true; toast(`${x.name} is dormant again: the players can't see it.`); }
        else if (act === "del") { if (!confirm(`Remove ${x.name}?`)) return; it.powers = it.powers.filter((p) => p !== x); }
        it.hist = cleanHist(it.hist);
        changed();
        root.querySelector("[data-pwbox]").innerHTML = powersHTML(it, { dm: true }) || '<p class="hint">None yet.</p>';
      });
      root.querySelector("[data-tohb]")?.addEventListener("click", async (e) => {
        const form = root.querySelector("form");
        if (!form.reportValidity()) return;
        applyItemForm(owner, it, Object.fromEntries(new FormData(form)), pendingGear);
        changed();
        e.currentTarget.disabled = true;
        const holder = ent(owner);
        try {
          const r = await addToHomebrewLib(it, holder?.type === "pc" ? holder.name : "");
          toast(r.already ? `${it.name} is already in the homebrew library.` : `${it.name} is in the homebrew library: players in your campaigns can pick it in Session 0.`);
        } catch (err) { toast(err.message); e.currentTarget.disabled = false; }
      });
      root.querySelector("[data-itemdl]")?.addEventListener("click", () => {
        const form = root.querySelector("form");
        if (!form.reportValidity()) return;
        applyItemForm(owner, it, Object.fromEntries(new FormData(form)), pendingGear);   // (what was just typed goes in the file too)
        changed();
        downloadItems(document, [it], it.name);
      });
      root.querySelector("[data-evolve]")?.addEventListener("click", () => {
        const form = root.querySelector("form");
        if (!form.reportValidity()) return;
        applyItemForm(owner, it, Object.fromEntries(new FormData(form)), pendingGear);   // (keep what was just typed)
        changed();
        evolveDialog(owner, it);
      });
      root.querySelector("[data-delete]")?.addEventListener("click", () => {
        state.inv[owner] = state.inv[owner].filter((x) => x.id !== it.id);
        dlg.close();
        changed();
      });
      // selling from here: the total follows the quantity until it's typed over
      const qtyIn = root.querySelector("[data-sqty]"), priceIn = root.querySelector("[data-sprice]");
      let typed = false;
      priceIn?.addEventListener("input", () => { typed = true; });
      qtyIn?.addEventListener("input", () => { if (!typed) priceIn.value = (Number(root.querySelector("#i_price").value) || 0) * Math.max(1, Number(qtyIn.value) || 1); });
      root.querySelector("#i_price")?.addEventListener("input", () => { if (priceIn && !typed) priceIn.value = (Number(root.querySelector("#i_price").value) || 0) * Math.max(1, Number(qtyIn?.value) || 1); });
      root.querySelector("[data-sell]")?.addEventListener("click", async (e) => {
        const form = root.querySelector("form"), btn = e.currentTarget, msg = root.querySelector("[data-smsg]");
        if (!form.reportValidity()) return;
        applyItemForm(owner, it, Object.fromEntries(new FormData(form)), pendingGear);   // (keep what was just typed)
        pendingGear = undefined;
        btn.disabled = true; msg.textContent = "";
        try {
          const pid = root.querySelector("[data-sbuyer]").value;
          const r = await sellItem({ from: owner, itemId: it.id, pid, qty: qtyIn.value, total: priceIn.value, coin: root.querySelector("[data-scoin]").value });
          dlg.close();
          toast(r);
        } catch (err) { msg.textContent = err.message || "That didn't work."; btn.disabled = false; }
      });
    });
}

/* Put what the item dialog says onto the item (or a new one in `owner`'s inventory). Returns the item, or null with no name. */
function applyItemForm(owner, it, d, pendingGear) {
  const name = String(d.name || "").trim();
  if (!name) return null;
  const target = it || { id: uid() };
  target.name = name;
  target.qty = Math.max(1, parseInt(d.qty) || 1);
  target.note = String(d.note || "").trim().slice(0, DESC_MAX);
  if (RARITIES.some(([k]) => k && k === d.rarity)) target.rarity = d.rarity; else delete target.rarity;
  if (d.attune) target.attune = true; else delete target.attune;
  const price = Math.max(0, Math.round(Number(d.price) || 0));
  if (price) { target.price = price; target.coin = COINS.includes(d.coin) ? d.coin : "gp"; } else { delete target.price; delete target.coin; }
  if (isNpcOwner(owner)) target.use = !!d.use; else delete target.use;
  if (pendingGear !== undefined) { if (pendingGear) target.gear = pendingGear; else delete target.gear; }
  if (!it) (state.inv[owner] ||= []).push(target);
  return target;
}

/* ---------- evolving an item ----------
   The same item, grown: a legendary smith imbues a sword, or its dormant magic stirs. It keeps its id, so whoever holds it keeps
   it and their sheet follows. Every change is written into its story. */
function evolveDialog(owner, it) {
  const g = it.gear || null, w = g?.kind === "weapon";
  const props = w ? Object.entries(PROPS).filter(([k]) => !(g.props || []).includes(k)) : [];
  openDlg(`
    <form class="itemform evolveform">
      <h2>Evolve: ${esc(it.name)}</h2>
      <p class="hint">It stays the same item: whoever holds it keeps it, and its weapon stats on their sheet follow. Everything here is optional; what changes is written into its story.</p>
      <div class="field"><label for="ev_title">What happened?</label><input id="ev_title" name="title" type="text" maxlength="80" placeholder="Reforged by Hesk, the last ember-smith"></div>
      <div class="field"><label for="ev_story">The story</label><textarea id="ev_story" name="story" rows="2" maxlength="800" placeholder="How it happened, what it felt like…"></textarea></div>
      <fieldset class="setgroup"><legend>What changes</legend>
        <div class="cgrid itemgrid">
          <div class="field"><label for="ev_name">Name</label><input id="ev_name" name="name" type="text" maxlength="60" value="${esc(it.name)}"></div>
          <div class="field"><label for="ev_rar">Rarity</label><select id="ev_rar" name="rarity">${RARITIES.map(([k, l]) => `<option value="${k}" ${k === (it.rarity || "") ? "selected" : ""}>${l}</option>`).join("")}</select></div>
          ${g ? `<div class="field"><label for="ev_magic">Magic bonus</label><select id="ev_magic" name="magic">${[0, 1, 2, 3].map((n) => `<option value="${n}" ${n === (Number(g.magic) || 0) ? "selected" : ""}>${n ? `+${n}` : "none"}</option>`).join("")}</select></div>` : ""}
        </div>
        <label class="check"><input type="checkbox" name="attune" ${it.attune ? "checked" : ""}> Requires attunement</label>
        ${w ? `<div class="cgrid itemgrid">
          <div class="field"><label for="ev_xd">Extra damage</label><input id="ev_xd" name="xdice" type="text" maxlength="8" placeholder="1d6" ${(g.extra || []).length >= 3 ? "disabled" : ""}></div>
          <div class="field"><label for="ev_xt">Damage type</label><select id="ev_xt" name="xtype">${DTYPES.map((t) => `<option>${t}</option>`).join("")}</select></div>
          <div class="field"><label for="ev_prop">Gains a property</label><select id="ev_prop" name="prop"><option value="">none</option>${props.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></div>
        </div>${(g.extra || []).length ? `<p class="hint">Already deals ${esc(g.extra.map((x) => `${x.dice} ${x.type}`).join(" + "))} extra.</p>` : ""}` : ""}
        ${!g ? '<p class="hint">To give it weapon, shield or focus stats, use "Make it a weapon, shield or focus…" in the item\'s own window.</p>' : ""}
      </fieldset>
      <fieldset class="setgroup"><legend>A new power</legend>
        <div class="field"><label for="ev_pn">Name</label><input id="ev_pn" name="pname" type="text" maxlength="60" placeholder="Soul Drinker"></div>
        <div class="field"><label for="ev_pt">What it does</label><textarea id="ev_pt" name="ptext" rows="2" maxlength="800" placeholder="When you drop a creature to 0 hit points with it, regain 1d8 hit points."></textarea></div>
        <div class="cgrid itemgrid">
          <div class="field"><label for="ev_pu">Uses</label><input id="ev_pu" name="puses" type="number" min="0" max="20" value="0" inputmode="numeric"></div>
          <div class="field"><label for="ev_pp">Recharge</label><select id="ev_pp" name="pper">${POWER_PER.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></div>
        </div>
        <label class="check"><input type="checkbox" name="dormant"> Dormant: the players don't know about it yet (reveal it later)</label>
      </fieldset>
      <div class="field"><label for="ev_note">Add to its description</label><textarea id="ev_note" name="note" rows="2" maxlength="600" placeholder="Runes of green fire now crawl along the blade."></textarea></div>
      <label class="check"><input type="checkbox" name="secret"> Keep this change out of the story the players see</label>
      <div class="dlg-actions"><button type="button" class="btn" data-back>Back</button><button type="submit" class="btn primary">Evolve it</button></div>
    </form>`, (d) => {
    const what = [];
    const name = String(d.name || "").trim();
    if (name && name !== it.name) { what.push(`renamed from ${it.name}`); it.name = name.slice(0, 60); }
    if ((d.rarity || "") !== (it.rarity || "") && RARITIES.some(([k]) => k === (d.rarity || ""))) { if (d.rarity) { it.rarity = d.rarity; what.push(RARITIES.find(([k]) => k === d.rarity)[1].toLowerCase()); } else delete it.rarity; }
    if (!!d.attune !== !!it.attune) { if (d.attune) { it.attune = true; what.push("requires attunement"); } else delete it.attune; }
    if (g) {
      const ng = { ...g, extra: [...(g.extra || [])], props: [...(g.props || [])] };
      const m = Math.max(0, Math.min(3, Number(d.magic) || 0));
      if (d.magic !== undefined && m !== (Number(g.magic) || 0)) { ng.magic = m; what.push(m ? `+${m}` : "no magic bonus"); }
      const xd = String(d.xdice || "").trim().toLowerCase();
      if (w && xd) {
        if (!/^\d{1,2}d\d{1,3}$/.test(xd)) { toast("Extra damage looks like 1d6 or 2d8."); return; }
        ng.extra.push({ dice: xd, type: DTYPES.includes(d.xtype) ? d.xtype : "force" });
        what.push(`+${xd} ${d.xtype} damage`);
      }
      if (w && d.prop && PROPS[d.prop]) { ng.props.push(d.prop); what.push(PROPS[d.prop].toLowerCase()); }
      const gearChanged = ng.magic !== g.magic || ng.extra.length !== (g.extra || []).length || ng.props.length !== (g.props || []).length;
      if (gearChanged || it.gear.name !== it.name) it.gear = cleanGear({ ...(gearChanged ? ng : it.gear), name: it.name });   // (the sheet's weapon follows: same item, new numbers)
    }
    const add = String(d.note || "").trim();
    if (add) { it.note = `${it.note ? `${it.note}\n\n` : ""}${add}`.slice(0, DESC_MAX); what.push("its description grows"); }
    const pname = String(d.pname || "").trim(), dormant = !!pname && !!d.dormant;
    if (pname) {
      it.powers = cleanPowers([...(it.powers || []), { id: uid(), name: pname, text: d.ptext, uses: d.puses, per: d.pper, hidden: dormant }]);
      if (!dormant) what.push(`a new power: ${pname}`);
    }
    const title = String(d.title || "").trim(), story = String(d.story || "").trim();
    if (!what.length && !title && !story && !dormant) { toast("Nothing to change yet."); return; }
    const entries = [];
    if (what.length || title || story) entries.push({ id: uid(), t: Date.now(), title: title || "Evolved", text: story, what: what.join("; "), hidden: !!d.secret });
    if (dormant) entries.push({ id: uid(), t: Date.now(), title: `A dormant power: ${pname}`, text: "", hidden: true });   // (a secret the DM keeps until it's revealed)
    it.hist = cleanHist([...(it.hist || []), ...entries]);
    dlg.close();
    changed();
    toast(`${it.name} evolved${what.length ? `: ${what.join("; ")}` : ""}${dormant ? `${what.length ? "; " : ": "}${pname} sleeps in it (the players can't see it yet)` : ""}.`);
    itemDialog(owner, it);
  }, (root) => {
    root.querySelector("[data-back]").addEventListener("click", () => { dlg.close(); itemDialog(owner, it); });
  });
}

/* What a weapon does in this creature's hands, for the builder's preview: "+10 to hit · 1d8+7 slashing + 2d6 radiant". */
function creatureNumbers(tid, g) {
  const e = ent(tid), cr = (creaturesCache || []).find((c) => c.id === e?.cid) || plainStats(e);
  const a = creatureWeaponAttack(cr, { id: "x", name: g.name, gear: g, use: true });
  const shown = a.damage.map((d) => `${d.dice} ${d.type}`).join(" + ");
  return { bonusText: `${a.bonus >= 0 ? "+" : "−"}${Math.abs(a.bonus)}`, shown, vers: a.notes, who: e?.name || "", plain: !!cr.plain };
}
let creaturesCache = null;   // (the library, for previews: filled in whenever it's read)

/* ---------- selling: from an NPC's inventory to a player, paid out of their coins ---------- */
function noteSale(sale) {
  const now = Date.now();
  state.sales = [...(state.sales || []).filter((x) => now - x.t < 15 * 60000).slice(-19), { ...sale, t: now }];
}
/* Take `total` of `coin` off a player's sheet (with change). check: only make sure they can pay. */
async function chargeCoins(pid, total, coin, { check = false } = {}) {
  for (let tries = 0; tries < 3; tries++) {
    const sh = (await call(`sheet/${room}/${pid}`, { pin })).sheet;
    const after = payCoins(sh.char.coins, total, coin);
    if (!after) throw new Error(`${ent(pid)?.name || "They"} only ${coinsCp(sh.char.coins) ? `has ${coinsText(sh.char.coins)}` : "has no coins on their sheet"}. Lower the price, or use 0 to give it.`);
    if (check) return;
    sh.char.coins = after;
    try {
      await call(`sheet/${room}/${pid}`, { method: "PUT", body: { rev: sh.rev, sheet: sh }, pin });
      sheets.get(pid)?.store?.load?.()?.catch?.(() => {});   // (the Party tab's copy)
      return;
    } catch (err) { if (tries === 2 || err.status !== 409) throw err; }
  }
}
/* Sell `qty` of an item from an NPC's (or enemy's) inventory to a player for `total`. claimKey: a player's request, answered here.
   Resolves to a line for a toast. */
async function sellItem({ from, itemId, pid, qty, total, coin = "gp", claimKey = "" }) {
  const seller = ent(from), buyer = ent(pid);
  const find = () => (state.inv?.[from] || []).find((x) => x.id === itemId);
  if (!seller || !buyer || buyer.type !== "pc") throw new Error("That player isn't on the table any more.");
  if (!find()) throw new Error("That isn't in the inventory any more.");
  qty = Math.max(1, Math.round(Number(qty) || 1));
  if (qty > (Number(find().qty) || 1)) throw new Error(`There ${find().qty === 1 ? "is" : "are"} only ${find().qty} left.`);
  total = Math.max(0, Math.round(Number(total) || 0));
  coin = COINS.includes(coin) ? coin : "gp";
  if (total) await chargeCoins(pid, total, coin, { check: true });   // (they can pay: nothing has changed yet)
  if (claimKey) {
    const r = await call(`buy/${room}/${claimKey}`, { method: "DELETE", pin });
    if (r?.gone) throw new Error("That was already answered, maybe on your other screen.");
  }
  if (!find()) throw new Error("That isn't in the inventory any more.");
  if (total) await chargeCoins(pid, total, coin);
  const cur = find();   // (the table may have refreshed while the coins were saved)
  const moved = { ...JSON.parse(JSON.stringify(cur)), id: uid(), qty };
  delete moved.use;
  if (qty >= (Number(cur.qty) || 1)) state.inv[from] = state.inv[from].filter((x) => x !== cur); else cur.qty -= qty;
  const dst = (state.inv[pid] ||= []);
  const same = !moved.gear && dst.find((x) => !x.gear && x.name === moved.name && (x.note || "") === (moved.note || "") && (x.rarity || "") === (moved.rarity || ""));
  if (same) same.qty += qty; else dst.push(moved);
  const what = `${moved.name}${qty > 1 ? ` ×${qty}` : ""}`;
  noteSale({ key: claimKey, pid, ok: true, text: `${seller.name} sold you ${what}${total ? ` for ${priceText(total, coin)}` : ""}.` });
  changed();
  return `${seller.name} sold ${what} to ${buyer.name}${total ? ` for ${priceText(total, coin)}` : " (no charge)"}.`;
}

/* Pointer-based drag between columns: works with mouse, finger, and stylus. */
board.addEventListener("pointerdown", (e) => {
  const item = e.target.closest(".item");
  if (!item || e.target.closest("button")) return;
  if (e.pointerType === "mouse" ? e.button !== 0 : !e.target.closest(".grip")) return;
  armDrag(e, item);
});

function dropIndex(col, y, skipId) {
  const cards = [...col.querySelectorAll(".item")].filter((c) => c.dataset.id !== skipId);
  for (let i = 0; i < cards.length; i++) {
    const r = cards[i].getBoundingClientRect();
    if (y < r.top + r.height / 2) return i;
  }
  return cards.length;
}

function moveItem(from, id, to, idx) {
  const src = state.inv[from] || [];
  const i = src.findIndex((x) => x.id === id);
  if (i < 0) return;
  const [it] = src.splice(i, 1);
  if (from !== to) { if (isNpcOwner(to)) it.use = ent(to).type === "enemy"; else delete it.use; }   // (an enemy picks it up; a merchant puts it on the shelf)
  const dst = (state.inv[to] ||= []);
  dst.splice(Math.min(idx, dst.length), 0, it);
  changed();
}

function armDrag(e, itemEl) {
  const sx = e.clientX, sy = e.clientY;
  const from = itemEl.dataset.owner, id = itemEl.dataset.id;
  let ghost = null;
  const colAt = (x, y) => document.elementFromPoint(x, y)?.closest(".col");
  const mark = (col) => {
    board.querySelectorAll(".col.over").forEach((c) => { if (c !== col) c.classList.remove("over"); });
    col?.classList.add("over");
  };
  const onMove = (ev) => {
    if (!ghost) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
      ghost = itemEl.cloneNode(true);
      ghost.classList.add("ghost");
      ghost.style.width = itemEl.offsetWidth + "px";
      document.body.appendChild(ghost);
      itemEl.classList.add("dragging");
    }
    ghost.style.transform = `translate(${ev.clientX + 10}px,${ev.clientY + 10}px)`;
    mark(colAt(ev.clientX, ev.clientY));
  };
  const finish = (ev, cancelled) => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    if (!ghost) return;
    justDragged = true;
    setTimeout(() => (justDragged = false), 60);
    ghost.remove();
    itemEl.classList.remove("dragging");
    mark(null);
    if (cancelled) return;
    const col = colAt(ev.clientX, ev.clientY);
    if (!col) return;
    moveItem(from, id, col.dataset.owner, dropIndex(col, ev.clientY, id));
  };
  const onUp = (ev) => finish(ev, false);
  const onCancel = (ev) => finish(ev, true);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onCancel);
}

/* ---------- party: spell slots, spells, player notes ---------- */
const sheets = new Map();   // character id -> { store, el }

/* ---------- lycanthropy (lycan.js): the curse is on the character's sheet; only the DM gives it, changes it, lifts it, and changes
   the character's form. Their token follows the form: its picture (uploaded for each form, kept as img/CODE/<id><form>) and its
   size. The token remembers its own look (lyc0) while it's in another form, and shows which form it's in (lform). ---------- */
const curseStores = new Map();   // sheets loaded just to change a form, for characters not on the Party tab yet
async function sheetStoreFor(pid) {
  const o = sheets.get(pid);
  if (o?.store?.loaded) return o.store;
  let st = curseStores.get(pid);
  if (!st) { st = new SheetStore(room, pid, { pin }); curseStores.set(pid, st); }
  await st.load();
  return st;
}
function tokenForm(e, L, fid) {
  if (!e) return;
  const f = L ? L.forms.find((x) => x.id === fid) : null;
  if (!f || f.id === "h") {   // back to their own form (or the curse is gone)
    if (e.lyc0) { e.img = e.lyc0.img; e.size = e.lyc0.size; }
    delete e.lyc0; delete e.imgAs; delete e.lform;
  } else {
    if (!e.lyc0) e.lyc0 = { img: e.img ?? null, size: e.size || 1 };
    e.lform = f.name;
    if (f.img) { e.imgAs = `${e.id}${f.id}`; e.img = f.img; } else { delete e.imgAs; e.img = e.lyc0.img; }
    e.size = f.size || e.lyc0.size;
  }
  if (L) e.lycForms = L.forms.map((x) => [x.id, x.name]); else delete e.lycForms;
}
async function setCurseForm(pid, fid) {
  const store = await sheetStoreFor(pid), L = lycOf(charOf(store.view)), e = ent(pid);
  if (!L) return;
  const f = L.forms.find((x) => x.id === fid);
  if (!f || L.form === fid) return;
  store.mutate((d) => { const c = charOf(d); if (c.lyc) c.lyc.form = fid; });
  tokenForm(e, L, fid);
  if (e) logPush({ k: "note", id: e.id, who: e.name, text: f.id === "h" ? "changes back to their own form" : `changes into ${f.name.toLowerCase()} form` });
  changed();
  toast(`${e?.name || "They"}: ${f.id === "h" ? "back in their own form" : `${f.name} form`}.`);
}
function curseApi(pid, docOf) {
  const edit = async () => {
    const store = await sheetStoreFor(pid), cur = lycOf(charOf(store.view));
    openCurseEditor({
      doc: docOf(), who: ent(pid)?.name || "", value: cur,
      creatures: () => ensureCreatures().list(),
      picUrl: (fid, rev) => { const l = localImgs.get(`${pid}${fid}`); return l && l.rev === rev ? l.url : `/api/img/${room}/${pid}${fid}?v=${rev}`; },
      async uploadPic(fid, file) {
        const blob = await squareImage(file);
        await call(`img/${room}/${pid}${fid}`, { method: "PUT", body: blob, pin });
        const rev = Date.now();
        localImgs.set(`${pid}${fid}`, { rev, url: URL.createObjectURL(blob) });
        return rev;
      },
      removePic: (fid) => { localImgs.delete(`${pid}${fid}`); call(`img/${room}/${pid}${fid}`, { method: "DELETE", pin }).catch(() => {}); },
      onSave(L) {
        if (cur) L.form = L.forms.some((f) => f.id === cur.form) ? cur.form : "h";
        store.mutate((d) => { charOf(d).lyc = L; }, { key: "c:lyc", delay: 100 });
        const e = ent(pid);
        tokenForm(e, L, L.form);   // (the token takes the form's new picture and size)
        if (e && !cur) logPush({ k: "note", id: e.id, who: e.name, text: `is cursed with ${L.name.toLowerCase()}` });
        changed();
        toast(cur ? "Curse saved." : `${e?.name || "They"} now ${e ? "carries" : "carry"} ${L.name.toLowerCase()}. Change their form from their sheet or the Tokens list.`);
      },
    });
  };
  return {
    add: edit, edit,
    async lift() {
      const store = await sheetStoreFor(pid), L = lycOf(charOf(store.view)), e = ent(pid);
      if (!L || !confirm(`Lift ${L.name.toLowerCase()} from ${e?.name || "this character"}? They go back to their own form and lose everything it gave them.`)) return;
      store.mutate((d) => { charOf(d).lyc = null; }, { key: "c:lyc", delay: 100 });
      tokenForm(e, null, "h");
      if (e) logPush({ k: "note", id: e.id, who: e.name, text: `is freed of ${L.name.toLowerCase()}` });
      changed();
      toast("The curse is lifted.");
    },
    setForm: (fid) => setCurseForm(pid, fid),
  };
}
/* The Tokens list's Form button: the forms, to pick one. */
function formDialog(e) {
  const forms = e.lycForms || [];
  openDlg(`<form><h2>${esc(e.name)}'s form</h2>
    <div class="lycrow">${forms.map(([id, name]) => `<button type="button" class="btn ${(e.lform || "") === (id === "h" ? "" : name) ? "primary" : ""}" data-form="${esc(id)}">${esc(name)}</button>`).join("")}</div>
    <p class="hint">Their token's picture and size change with their form. Edit the curse from their sheet on the Party tab.</p>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Close</button></div></form>`, () => dlg.close(), (root) => {
    root.querySelectorAll("[data-form]").forEach((b) => b.addEventListener("click", () => { dlg.close(); setCurseForm(e.id, b.dataset.form); }));
  });
}

function renderParty() {
  const box = $("#party");
  const pcs = state.ents.filter((e) => e.type === "pc");
  for (const [pid, o] of sheets) {
    if (!pcs.some((p) => p.id === pid)) { o.el.remove(); sheets.delete(pid); }
  }
  for (const pc of pcs) {
    let o = sheets.get(pc.id);
    if (!o) {
      const pid0 = pc.id;
      const store = new SheetStore(room, pc.id, { pin });
      store.subscribe(() => { if (store.loaded) queueMicrotask(syncAllGear); });   // (items with stats follow onto the sheet once it has loaded)
      const el = document.createElement("section");
      el.className = "pcard";
      el.dataset.pid = pc.id;
      el.innerHTML = '<div class="pchead"><h2></h2><span class="lock"></span><button class="btn small" data-act="levelup" type="button" title="Raise the level of this character">Level up</button><button class="btn small" data-act="login" type="button">Player login</button></div><div class="pbody"><details class="notesbox" open><summary>Overview (read-only)</summary><div class="povr"></div></details><div class="book"></div><details class="notesbox"><summary>Character sheet (editable)</summary><div class="csheet"></div></details><details class="notesbox"><summary class="nsum">Player notes</summary><div class="nbody"></div></details></div>';   // (a column like the inventory's: the header stays, the body scrolls)
      box.appendChild(el);
      mountBook(el.querySelector(".book"), store, { canEdit: true, library });
      // hit points live on the token, so the sheet's HP box reads and writes the token directly
      const charApi = mountChar(el.querySelector(".csheet"), store, { rules: () => state.rules || {}, name: () => ent(pid0)?.name || "", curse: curseApi(pid0, () => el.ownerDocument),
        portrait: { async load() { const r = await fetch(`/api/portrait/${room}/${pid0}`, { cache: "no-store" }); return r.ok ? r.blob() : null; },
          save: (blob) => call(`portrait/${room}/${pid0}`, { method: "PUT", body: blob, pin }), remove: () => call(`portrait/${room}/${pid0}`, { method: "DELETE", pin }) },
        hp: {
        get() {   // the token's hit points; if it has none yet, the sheet's own
          const t = ent(pid0), cb = charOf(store.view).combat;
          return t?.hp == null && t?.maxHp == null ? { hp: cb.hp ?? null, maxHp: cb.maxHp ?? null, pending: false } : { hp: t?.hp ?? null, maxHp: t?.maxHp ?? null, pending: false };
        },
        async set(hp, maxHp) {
          const t = ent(pid0);
          if (!t) return "That character isn't on the map any more.";
          t.hp = hp;
          if (maxHp != null) t.maxHp = maxHp;
          changed();
          store.mutate((d) => { const cb = charOf(d).combat; cb.hp = hp; if (maxHp != null) cb.maxHp = maxHp; }, { key: "c:hp", delay: 400 });   // (the sheet keeps the same numbers)
          return "Saved.";
        },
      } });
      mountNotes(el.querySelector(".nbody"), store, { canEdit: false, name: () => ent(pid0)?.name || "" });
      const over = el.querySelector(".povr");
      bindOpenState(over, partyOpen);
      store.subscribe(() => {
        el.querySelector(".nsum").textContent = `Player notes (${store.view.notes.length})`;
        o.drawOverview();
        renderGlance();
      });
      o = { store, el, charApi, drawOverview() {   // the read-only card, with the numbers worked out
        const pc = ent(pid0);
        over.innerHTML = !store.loaded ? '<p class="empty">Loading…</p>' : pc ? pcCardHTML(pc, store.view, { spells: true, hpLine: true, lib: (n) => library.find(n), open: partyOpen, key: pc.id, openByDefault: ["spells"] }) : "";
      } };
      sheets.set(pc.id, o);
      store.load();
    }
    o.el.querySelector("h2").textContent = pc.name;
    o.drawOverview();   // (their HP on the token may have changed)
    o.charApi?.refresh();
    o.el.querySelector(".lock").textContent = pc.acct ? `Played by ${pc.player || "a player"}` : pc.locked ? "PIN set" : "Open to anyone";
    o.el.querySelector('[data-act="login"]').hidden = !!pc.acct;
  }
  let empty = box.querySelector(".empty");
  if (!pcs.length) {
    if (!empty) { empty = document.createElement("p"); empty.className = "empty"; box.appendChild(empty); }
    empty.textContent = "Add a Player token to track their spell slots, spells and notes.";
  } else empty?.remove();
}

const partyOpen = new Map();   // which spell lists and feature sections are open on the Party tab

/* The whole party in one table at the top of the Party tab. */
function renderGlance() {
  const box = $("#partyGlance");
  if (!box) return;
  const rows = state.ents.filter((e) => e.type === "pc").map((e) => {
    const o = sheets.get(e.id);
    return { e, st: o && o.store.loaded ? pcStats(o.store.view) : null };
  });
  box.innerHTML = partyGlanceHTML(rows);
  const reg = $("#glanceRegion");
  if (reg) reg.hidden = !rows.length;
}
$("#partyGlance").addEventListener("click", (e) => {
  const b = e.target.closest("[data-pid]");
  if (b) showPcCard(b.dataset.pid);
});

/* A player's stats, abilities and spells, from any tab. */
async function showPcCard(pid) {
  const e = ent(pid);
  if (!e) return;
  let sheet = sheets.get(pid)?.store.loaded ? sheets.get(pid).store.view : null;
  try { sheet = (await call(`sheets/${room}`, { pin })).sheets[pid] || sheet; } catch { /* use what we have */ }
  await library.load().catch(() => {});
  openDlg(`
    <form>
      <h2>${esc(e.name)}</h2>
      <p class="hint" style="margin:0 0 .5rem">HP ${e.hp ?? "?"}${e.maxHp != null ? " / " + e.maxHp : ""}. Tap a spell to see what it does.</p>
      ${pcCardHTML(e, sheet, { spells: true, lib: (n) => library.find(n), open: partyOpen, key: "dlg:" + pid, openByDefault: ["spells"] })}
      <div class="dlg-actions"><button type="button" class="btn" data-close>Close</button>
      <button type="button" class="btn" data-party>Open in the Party tab</button></div>
    </form>`, () => {}, (root) => {
      bindOpenState(root, partyOpen);
      root.querySelector("[data-party]").addEventListener("click", () => { dlg.close(); setTab("party"); $(`.pcard[data-pid="${pid}"]`)?.scrollIntoView?.({ block: "nearest", inline: "start" }); });
    });
}

async function pullSheets() {
  if (!state || !partyShown() || (document.hidden && !partyCtl) || !sheets.size) return;
  try {
    const r = await call(`sheets/${room}`, { pin });
    for (const [pid, o] of sheets) o.store.adopt(r.sheets[pid] || blankSheet());
  } catch { /* try again on the next tick */ }
}

/* ---------- player logins ---------- */
const randomPin = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));

$("#party").addEventListener("click", (e) => {
  const lv = e.target.closest('[data-act="levelup"]');
  if (lv) { levelUpDialog([lv.closest(".pcard").dataset.pid]); return; }
  const b = e.target.closest('[data-act="login"]');
  if (!b) return;
  const pc = ent(b.closest(".pcard").dataset.pid);
  if (pc) loginDialog(pc);
});
$("#levelParty").onclick = () => levelUpDialog(state.ents.filter((e) => e.type === "pc").map((e) => e.id));

/* ---------- leveling players ---------- */
/* Raise the level of one character or several. The level, hit dice and spell slots live on the sheet; maximum hit points live on the
   token. Everything is suggested from the class and can be changed here before it is applied. */
/* Which class gains the level: one they have, or (by the campaign's rules) a new one. Classes they can't take show why. */
function lvClassPick(r) {
  const rules = state.rules || {}, have = r.entries;
  if (!have.length) return "";
  const others = rules.multiclass === false ? [] : CLASS_LIST.filter((n) => !have.some((e) => e.cls === n));
  return `<label class="cf lvcls"><span>Class gaining the level</span><select data-lvcls>
    ${have.map((e, i) => `<option value="have:${i}">${esc(e.cls)}${e.sub ? ` (${esc(e.sub)})` : ""}: ${e.level} to ${e.level + 1}</option>`).join("")}
    ${others.length ? `<optgroup label="Multiclass into">${others.map((n) => { const chk = canAddClass({ classes: have }, r.ab, n, rules, r.asked); return `<option value="new:${n}" ${chk.ok ? "" : "disabled"}>${n}${chk.ok ? "" : ` (needs ${prereqText(n)})`}</option>`; }).join("")}</optgroup>` : ""}
  </select></label>${rules.multiclass === false ? '<p class="hint">Multiclassing is turned off in this campaign (Settings).</p>' : ""}`;
}
const pickedClass = (fs, r) => {
  const v = fs.querySelector("[data-lvcls]")?.value || "";
  if (v.startsWith("have:")) return r.entries[Number(v.slice(5))] || null;
  if (v.startsWith("new:")) return { cls: v.slice(4), sub: "", level: 0, known: true, isNew: true };
  return r.entries[0] || null;
};
/* The class list after `gained` levels go to `cls` (a new class joins at that many levels; a lower level comes off it). */
function levelledList(r, cls, gained) {
  const list = r.entries.map((e) => ({ ...e }));
  if (!list.length || !cls || !gained) return list;
  const e = list.find((x) => x.cls === cls);
  if (e) e.level = Math.max(1, Math.min(20, e.level + gained));
  else if (gained > 0) list.push({ cls, sub: "", level: gained, known: true });
  return list;
}

async function levelUpDialog(pids) {
  const rows = [];
  for (const pid of pids) {
    const e = ent(pid), o = sheets.get(pid);
    if (!e || e.type !== "pc" || !o) continue;
    if (!o.store.loaded) await o.store.load().catch(() => {});
    const c = charOf(JSON.parse(JSON.stringify(o.store.view)));
    rows.push({ pid, e, store: o.store, entries: classList(c), ab: effAbilities(c), asked: (c.requests || []).filter((q) => q.kind === "multiclass" && q.status === "approved").map((q) => q.cls), level: clamp(Number(c.info.level) || 1, 1, LEVEL_MAX), cls: [String(c.info.class || "").trim(), String(c.info.subclass || "").trim() ? `(${String(c.info.subclass).trim()})` : ""].filter(Boolean).join(" "), info: classInfo(c.info.class, c.info.subclass), con: mod(effAbilities(c).con) + (raceView(c)?.hp || 0) + subclassEffects(c).hpPerLevel + featTotals(c).hpPerLevel, rhp: (raceView(c)?.hp || 0) + subclassEffects(c).hpPerLevel + featTotals(c).hpPerLevel, hd: c.combat.hitDice });
  }
  if (!rows.length) { toast("There are no player characters to level up."); return; }
  const sgn = (n) => (n >= 0 ? "+" : "−") + Math.abs(n);
  const one = rows.length === 1;
  const byPid = new Map(rows.map((r) => [r.pid, r]));
  for (const r of rows) r.info0 = r.info;
  const rowHTML = (r) => `
    <fieldset class="lvrow" data-pid="${r.pid}">
      <legend>${one ? "" : '<label class="check"><input type="checkbox" data-use checked> '}<b>${esc(r.e.name)}</b>${one ? "" : "</label>"}
        <small>${esc(r.cls ? `Level ${r.level} ${r.cls}` : `Level ${r.level}`)}</small></legend>
      ${lvClassPick(r)}
      <div class="plgrid">
        <label class="cf"><span>New level</span><input type="number" inputmode="numeric" data-lv min="1" max="${LEVEL_MAX}" value="${Math.min(LEVEL_MAX, r.level + 1)}"></label>
        <label class="cf"><span>Max HP gained</span><input type="number" inputmode="numeric" data-hp value="0"></label>
      </div>
      <p class="hint" data-hphint></p>
      <label class="check"><input type="checkbox" data-heal checked> Heal them by the same amount</label>
      <label class="check" data-slotsrow hidden><input type="checkbox" data-slots checked> <span data-slotstext></span></label>
      <label class="check" data-hdrow hidden><input type="checkbox" data-hd checked> <span data-hdtext></span></label>
      <p class="hint" data-prof></p>
    </fieldset>`;

  function refreshRow(fs, force) {
    const r = byPid.get(fs.dataset.pid);
    const lv = clamp(parseInt(fs.querySelector("[data-lv]").value) || r.level, 1, LEVEL_MAX);
    const pick = pickedClass(fs, r);
    r.info = pick ? classInfo(pick.cls, pick.sub) : r.info0;   // (the class gaining the level decides the hit die)
    r.after = levelledList(r, pick?.cls, lv - r.level);
    const gained = Math.max(0, lv - r.level), per = hpPerLevel(r.info, r.con);
    const hpBox = fs.querySelector("[data-hp]");
    if (force || !fs.dataset.touched) hpBox.value = per && gained ? per * gained : 0;
    fs.querySelector("[data-hphint]").innerHTML = r.info
      ? `${esc(r.info.name)} (d${r.info.die}): ${r.info.avg || Math.floor(r.info.die / 2) + 1} on average ${sgn(r.con - r.rhp)} for Constitution${r.rhp ? ` and ${sgn(r.rhp)} from their race, subclass or feats` : ""} is ${per} a level${gained > 1 ? `, for ${gained} levels` : ""}.
         ${r.info.multi ? "This looks like more than one class, so check it yourself. " : ""}<button type="button" class="btn small ghost" data-rollhp ${gained ? "" : "disabled"}>Roll the hit die instead</button>`
      : "I don't recognise this class, so type the hit points they gained.";
    const slots = gained || lv !== r.level ? (r.after.length ? mcSlots(r.after) : slotsFor(r.info, lv)) : null;
    fs.querySelector("[data-slotsrow]").hidden = !slots;
    if (slots) fs.querySelector("[data-slotstext]").textContent = `Spell slots become ${slotText(slots)}`;
    const hd = lv !== r.level ? (r.after.length ? hitDiceText(r.after) : hitDiceFor(r.info, lv, r.hd)) || null : null;
    fs.querySelector("[data-hdrow]").hidden = !hd;
    if (hd) fs.querySelector("[data-hdtext]").textContent = `Hit dice become ${hd}`;
    fs.querySelector("[data-prof]").textContent = profBonus(lv) !== profBonus(r.level) ? `Proficiency bonus goes from ${sgn(profBonus(r.level))} to ${sgn(profBonus(lv))}.` : `Proficiency bonus stays ${sgn(profBonus(lv))}.`;
  }

  openDlg(`
    <form class="lvform">
      <h2>${one ? `Level up ${esc(rows[0].e.name)}` : "Level up the party"}</h2>
      <p class="hint" style="margin:0 0 .6rem">Everything below is a suggestion: change a number, or untick a line, before you apply it. You can also type any level, to correct one.</p>
      <div class="lvlist">${rows.map(rowHTML).join("")}</div>
      <div class="dlg-actions"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary">Apply</button></div>
    </form>`, () => {
    const results = [];
    for (const fs of dlg.querySelectorAll(".lvrow")) {
      if (!one && !fs.querySelector("[data-use]").checked) continue;
      const r = byPid.get(fs.dataset.pid);
      const lv = clamp(parseInt(fs.querySelector("[data-lv]").value) || r.level, 1, LEVEL_MAX);
      const gain = parseInt(fs.querySelector("[data-hp]").value) || 0;
      refreshRow(fs);   // (so r.after matches the class picked)
      const slots = !fs.querySelector("[data-slotsrow]").hidden && fs.querySelector("[data-slots]").checked ? (r.after.length ? mcSlots(r.after) : slotsFor(r.info, lv)) : null;
      const hd = !fs.querySelector("[data-hdrow]").hidden && fs.querySelector("[data-hd]").checked ? (r.after.length ? hitDiceText(r.after) : hitDiceFor(r.info, lv, r.hd)) || null : null;
      if (lv === r.level && !gain && !slots && !hd) continue;
      r.store.mutate((d) => {   // the sheet: level, hit dice and spell slots
        const ch = charOf(d);
        if (r.after.length) setClasses(ch, r.after);   // the class that gained the level (or the new one)
        ch.info.level = lv;
        if (hd) ch.combat.hitDice = hd;
        if (slots) {
          for (let l = 1; l <= 9; l++) {
            if (slots[l]) d.slots[l] = { max: slots[l], used: Math.min(d.slots[l]?.used || 0, slots[l]) };
            else delete d.slots[l];
          }
        }
      });
      let hpNote = "";
      const t = ent(r.pid);
      if (t && gain) {   // the token: maximum hit points, and how many they have now
        if (t.maxHp == null) hpNote = " (no max HP is set on their token, so the hit points weren't changed)";
        else {
          t.maxHp = Math.max(1, t.maxHp + gain);
          if (fs.querySelector("[data-heal]").checked && t.hp != null) t.hp = clamp(t.hp + gain, 0, t.maxHp);
          else if (t.hp != null) t.hp = Math.min(t.hp, t.maxHp);
          hpNote = ` and ${gain > 0 ? "+" : ""}${gain} max HP`;
        }
      }
      results.push(`${r.e.name} is level ${lv}${hpNote}`);
    }
    dlg.close();
    if (!results.length) { toast("Nothing changed."); return; }
    changed();
    toast(results.length === 1 ? `${results[0]}.` : `Leveled up ${results.length} characters.`);
  }, (root) => {
    root.querySelectorAll(".lvrow").forEach((fs) => refreshRow(fs, true));
    root.addEventListener("input", (e) => {
      const fs = e.target.closest(".lvrow");
      if (!fs) return;
      if (e.target.matches("[data-lv]")) refreshRow(fs, false);
      else if (e.target.matches("[data-lvcls]")) refreshRow(fs, !fs.dataset.touched);   // a different class: its hit die
      else if (e.target.matches("[data-hp]")) fs.dataset.touched = "1";   // they typed it, so level changes leave it alone
    });
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-rollhp]");
      if (!b) return;
      const fs = b.closest(".lvrow"), r = byPid.get(fs.dataset.pid);
      const lv = clamp(parseInt(fs.querySelector("[data-lv]").value) || r.level, 1, LEVEL_MAX), n = Math.max(0, lv - r.level);
      let total = 0;
      const bits = [];
      for (let i = 0; i < n; i++) { const die = rand(r.info.die), got = Math.max(1, die + r.con); total += got; bits.push(`${die}${sgn(r.con)}`); }
      fs.querySelector("[data-hp]").value = total;
      fs.dataset.touched = "1";
      fs.querySelector("[data-hphint]").innerHTML = `Rolled d${r.info.die}${n > 1 ? " " + n + " times" : ""}: ${esc(bits.join(", "))} = ${total} hit points. <button type="button" class="btn small ghost" data-rollhp>Roll again</button>`;
    });
  });
}

function loginDialog(pc) {
  openDlg(`
    <form>
      <h2>${esc(pc.name)}: player login</h2>
      <p class="hint" style="margin:0 0 .8rem">${pc.locked
        ? "A PIN is set. Saving a new one signs out anyone who is logged in as this character."
        : "No PIN is set, so anyone with the table code can play this character."}</p>
      <div class="field"><label for="l_pin">PIN (4 to 12 characters)</label>
        <div class="row"><input id="l_pin" name="pin" type="text" value="${randomPin()}" maxlength="12" autocomplete="off">
        <button type="button" class="btn small" data-gen>New random PIN</button></div></div>
      <div class="dlg-actions">
        ${pc.locked ? '<button type="button" class="btn danger push" data-remove>Remove PIN</button>' : ""}
        <button type="button" class="btn" data-close>Cancel</button>
        <button type="submit" class="btn primary">Save PIN</button>
      </div>
    </form>`,
    async (d) => {
      const newPin = String(d.pin || "").trim();
      try {
        await call(`logins/${room}/${pc.id}`, { method: "PUT", body: { pin: newPin }, pin });
      } catch (err) { toast(err.message); return; }
      pc.locked = true;
      changed();
      const link = `${location.origin}/play.html?room=${room}&c=${pc.id}`;
      const note = `Join our game: ${link}\nCharacter: ${pc.name}\nPIN: ${newPin}`;
      dlg.innerHTML = `
        <form method="dialog">
          <h2>${esc(pc.name)} is ready</h2>
          <p class="hint" style="margin:0 0 .6rem">Share this with the player. The PIN can't be shown again later, but you can set a new one any time.</p>
          <div class="field"><label>Invite link</label><input type="text" readonly value="${esc(link)}" onfocus="this.select()"></div>
          <div class="field"><label>PIN</label><input type="text" readonly value="${esc(newPin)}" onfocus="this.select()"></div>
          <div class="dlg-actions">
            <button type="button" class="btn" data-copy>Copy invite and PIN</button>
            <button type="submit" class="btn primary">Done</button>
          </div>
        </form>`;
      dlg.querySelector("[data-copy]").onclick = async () => {
        try { await navigator.clipboard.writeText(note); toast("Invite copied."); } catch { prompt("Copy this message:", note); }
      };
    },
    (root) => {
      root.querySelector("[data-gen]").onclick = () => { root.querySelector("#l_pin").value = randomPin(); };
      root.querySelector("[data-remove]")?.addEventListener("click", async () => {
        if (!confirm(`Remove the PIN for ${pc.name}? Anyone with the table code could play them.`)) return;
        try { await call(`logins/${room}/${pc.id}`, { method: "DELETE", pin }); } catch (err) { toast(err.message); return; }
        pc.locked = false;
        dlg.close();
        changed();
      });
    });
}

/* ---------- spell library ---------- */
const library = new Library(room);
const libInfo = () => {
  $("#libInfo").textContent = library.loaded ? `${library.list.length} spell${library.list.length === 1 ? "" : "s"} in the library` : "";
};
library.subscribe(libInfo);

$("#libBtn").onclick = () => {
  let source = "";
  openDlg(`
    <form>
      <h2>Spell library</h2>
      <p class="hint" style="margin:0 0 .6rem">${library.list.length} spells now. Players search this list and add spells to their own sheets.</p>
      <p class="hint" style="margin:0 0 .8rem">Import a CSV, TSV or JSON file, or paste a list. Columns it understands: name, level, school, casting time, range, components, duration, classes, description. With no header row, one spell per line works too, like "Fireball, 3".</p>
      <div class="field"><label for="lib_file">File</label><input id="lib_file" type="file" accept=".csv,.tsv,.txt,.json"></div>
      <div class="field"><label for="lib_text">Or paste here</label><textarea id="lib_text" rows="5"></textarea></div>
      <p class="msg" id="lib_found" role="status"></p>
      <label class="check field"><input type="checkbox" name="replace"> Replace the spells I imported before</label>
      <div class="dlg-actions">
        <button type="button" class="btn danger push" data-clear>Clear imported spells</button>
        <button type="button" class="btn" data-close>Cancel</button>
        <button type="submit" class="btn primary">Import</button>
      </div>
    </form>`,
    async (d) => {
      let found;
      try { found = parseSpells(source); } catch { toast("Could not read that. Check the file format."); return; }
      if (!found.length) { toast("No spells found to import."); return; }
      const merged = new Map();
      if (d.replace !== "on") library.list.forEach((p) => merged.set(p.name.toLowerCase(), p));
      found.forEach((p) => merged.set(p.name.toLowerCase(), p));
      try {
        const n = await library.save([...merged.values()], pin);
        dlg.close();
        toast(`Library saved: ${n} spells.`);
      } catch (err) { toast("Could not save the library: " + err.message); }
    },
    (root) => {
      const found = root.querySelector("#lib_found");
      const check = () => {
        try {
          const list = parseSpells(source);
          found.textContent = list.length ? `Found ${list.length} spells, starting with ${list.slice(0, 3).map((p) => `${p.name} (${p.level === 0 ? "cantrip" : "level " + p.level})`).join(", ")}.` : "";
        } catch { found.textContent = "That doesn't look like a spell list I can read."; }
      };
      root.querySelector("#lib_file").addEventListener("change", async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        source = await f.text();
        root.querySelector("#lib_text").value = source.length < 150000 ? source : "";
        check();
      });
      root.querySelector("#lib_text").addEventListener("input", (e) => { source = e.target.value; check(); });
      root.querySelector("[data-clear]").addEventListener("click", async () => {
        if (!confirm("Remove every spell you imported for this table?")) return;
        try { await library.save([], pin); dlg.close(); toast("Imported spells cleared."); } catch (err) { toast(err.message); }
      });
    });
};

/* ---------- objectives ---------- */
const STATUS_LABEL = { active: "Active", done: "Completed", failed: "Failed" };

/* The saved map an objective is tied to, with a way to go there. */
function objPlace(o) {
  if (!o.loc) return "";
  const l = (locs?.list() || []).find((x) => x.id === o.loc);
  return l
    ? `<p class="oloc"><span class="lkk">Place</span> <b>${esc(l.name)}</b> <button class="btn small" type="button" data-act="goloc">Go there</button></p>`
    : '<p class="oloc"><span class="lkk">Place</span> <small>(that map is no longer saved)</small></p>';
}

function renderObjectives() {
  const list = state.objectives;
  $("#objList").innerHTML = list.length ? list.map((o, i) => `
    <article class="obj ${o.status} ${o.hidden ? "hid" : ""}" data-id="${o.id}">
      <header>
        <h3>${esc(o.title)}</h3>
        <span class="pill">${o.hidden ? "Hidden · " : ""}${STATUS_LABEL[o.status]}</span>
      </header>
      ${o.note ? `<p class="onote">${esc(o.note)}</p>` : ""}
      ${objPlace(o)}
      ${o.steps.length ? `<ul class="steps">${o.steps.map((st) => `
        <li><label class="check"><input type="checkbox" data-act="step" data-s="${st.id}" ${st.done ? "checked" : ""}> <span class="${st.done ? "done" : ""}">${esc(st.text)}</span></label></li>`).join("")}</ul>` : ""}
      <div class="oact">
        <select data-act="status" aria-label="Status of ${esc(o.title)}">
          ${Object.entries(STATUS_LABEL).map(([k, v]) => `<option value="${k}" ${o.status === k ? "selected" : ""}>${v}</option>`).join("")}
        </select>
        <button class="btn small" data-act="vis">${o.hidden ? "Show to players" : "Hide from players"}</button>
        <button class="btn small" data-act="edit">Edit</button>
        <button class="btn small ghost" data-act="up" ${i === 0 ? "disabled" : ""} aria-label="Move up">↑</button>
        <button class="btn small ghost" data-act="down" ${i === list.length - 1 ? "disabled" : ""} aria-label="Move down">↓</button>
      </div>
    </article>`).join("") : '<p class="empty">No objectives yet. Add the party\'s goals, quests or secrets.</p>';
}

function objDialog(obj) {
  const isNew = !obj;
  const o = obj || { id: uid(), title: "", note: "", status: "active", hidden: true, steps: [], loc: "" };
  const places = locs?.list() || [];
  openDlg(`
    <form>
      <h2>${isNew ? "Add objective" : "Edit objective"}</h2>
      <div class="field"><label for="o_title">Title</label><input id="o_title" name="title" type="text" maxlength="80" value="${esc(o.title)}" required autofocus></div>
      <div class="field"><label for="o_note">Description</label><textarea id="o_note" name="note" rows="3" maxlength="600">${esc(o.note)}</textarea></div>
      <div class="field"><label for="o_steps">Steps (one per line)</label><textarea id="o_steps" name="steps" rows="4" maxlength="800">${esc(o.steps.map((s) => s.text).join("\n"))}</textarea></div>
      <div class="field"><label for="o_loc">Place</label><select id="o_loc" name="loc">
        <option value="">Not tied to a place</option>
        ${places.map((l) => `<option value="${l.id}" ${o.loc === l.id ? "selected" : ""}>${esc(l.name)}</option>`).join("")}
        ${o.loc && !places.some((l) => l.id === o.loc) ? `<option value="${o.loc}" selected>(map no longer saved)</option>` : ""}</select>
        <span class="hint">A saved map this objective belongs to. Players don't see it.</span></div>
      <div class="field"><label for="o_status">Status</label><select id="o_status" name="status">
        ${Object.entries(STATUS_LABEL).map(([k, v]) => `<option value="${k}" ${o.status === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
      <label class="check field"><input type="checkbox" name="show" ${o.hidden ? "" : "checked"}> Show to players</label>
      <div class="dlg-actions">
        ${isNew ? "" : '<button type="button" class="btn danger push" data-delete>Delete</button>'}
        <button type="button" class="btn" data-close>Cancel</button>
        <button type="submit" class="btn primary">Save</button>
      </div>
    </form>`,
    (d) => {
      const title = d.title.trim();
      if (!title) return;
      const old = new Map(o.steps.map((s) => [s.text, s]));
      const steps = String(d.steps || "").split("\n").map((t) => t.trim()).filter(Boolean).slice(0, 20)
        .map((t) => old.get(t) || { id: uid(), text: t, done: false });
      Object.assign(o, { title, note: d.note.trim(), steps, status: d.status, hidden: d.show !== "on", loc: d.loc || "" });
      if (isNew) state.objectives.push(o);
      dlg.close();
      changed();
    },
    (root) => root.querySelector("[data-delete]")?.addEventListener("click", () => {
      if (!confirm(`Delete "${o.title}"?`)) return;
      state.objectives = state.objectives.filter((x) => x.id !== o.id);
      dlg.close();
      changed();
    }));
}

$("#addObj").onclick = () => objDialog(null);
$("#objList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  const card = e.target.closest(".obj");
  if (!b || !card || b.tagName === "SELECT" || b.tagName === "INPUT") return;
  const list = state.objectives;
  const i = list.findIndex((x) => x.id === card.dataset.id);
  if (i < 0) return;
  const o = list[i];
  if (b.dataset.act === "edit") objDialog(o);
  else if (b.dataset.act === "goloc") { if (o.loc) locs?.openSwitch(o.loc); }
  else if (b.dataset.act === "vis") { o.hidden = !o.hidden; changed(); }
  else if (b.dataset.act === "up" && i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; changed(); }
  else if (b.dataset.act === "down" && i < list.length - 1) { [list[i + 1], list[i]] = [list[i], list[i + 1]]; changed(); }
});
$("#objList").addEventListener("change", (e) => {
  const card = e.target.closest(".obj");
  const o = card && state.objectives.find((x) => x.id === card.dataset.id);
  if (!o) return;
  if (e.target.dataset.act === "status") { o.status = e.target.value; changed(); }
  else if (e.target.dataset.act === "step") {
    const st = o.steps.find((x) => x.id === e.target.dataset.s);
    if (st) { st.done = e.target.checked; changed(); }
  }
});

/* ---------- players asking to join with a character from their own account ---------- */
let pendingJoins = [];
const handledJoins = new Set();
let lastJoinKey = "";

/* Open to new players, requests show in the side panel's Join requests card. Closed, that card goes away and requests wait in
   Settings (with a count on its button). */
const joinRowsHTML = (empty) => (pendingJoins.length ? pendingJoins.map((j) => `
    <li class="mrow" data-req="${esc(j.reqId)}">
      <span class="mname"><b>${esc(j.charName)}</b> <small>${esc(j.summary)} · played by ${esc(j.acctName)}</small>${j.brings ? `<small class="brings">Brings ${esc(j.brings)}</small>` : ""}</span>
      <button class="btn small primary" type="button" data-act="approve">Accept</button>
      <button class="btn small" type="button" data-act="deny">Decline</button>
    </li>`).join("") : `<li class="empty">${empty}</li>`);
function renderJoins() {
  $("#joinList").innerHTML = joinRowsHTML("Players with accounts can ask to join with one of their characters. Their request shows up here.");
  const inSet = dlg.open && dlg.querySelector("[data-joinlist]");
  if (inSet) {
    inSet.innerHTML = joinRowsHTML("No one is waiting to join.");
    dlg.querySelector("[data-joincount]").textContent = pendingJoins.length ? `${pendingJoins.length} waiting` : "";
  }
  if (state?.joinsClosed) refreshSettingsBadge().catch(() => {});   // (closed: they wait in Settings, counted on its button)
}
$("#closeJoins").onclick = () => setJoinsClosed(true);
function setJoinsClosed(closed) {
  state.joinsClosed = !!closed;
  $("#joinCard").hidden = !!closed;
  changed();
  toast(closed ? "Closed to new players. Anyone who asks to join waits in Settings, where you can open the campaign again." : "Open to new players: join requests show in the side panel.");
  updateJoins(pendingJoins);
  refreshSettingsBadge().catch(() => {});
}

async function resolveJoin(j, ok) {
  handledJoins.add(j.reqId);
  pendingJoins = pendingJoins.filter((x) => x.reqId !== j.reqId);
  renderJoins();
  try {
    if (!ok) {
      await call(`join/${room}`, { method: "POST", body: { action: "deny", reqId: j.reqId }, pin });
      toast(`Declined ${j.charName}.`);
      return;
    }
    const pid = uid();
    const r = await call(`join/${room}`, { method: "POST", body: { action: "approve", reqId: j.reqId, pid }, pin });
    const c = mv.centerPoint() || { x: 0.5, y: 0.5 };
    state.ents.push({ id: pid, name: r.name, type: "pc", x: c.x, y: c.y, size: 1, hp: null, maxHp: null, hidden: false, down: false, acct: true, player: r.player });
    state.inv[pid] = (Array.isArray(r.items) ? r.items : []).map((it) => { const x = { ...it }; delete x.use; return x; });   // (their own equipment, from the item library)
    changed();
    const n = state.inv[pid].length, held = state.inv[pid].filter((x) => x.held).length;
    toast(`${r.player} joined as ${r.name}. Their token is in the middle of the map.${n ? ` What they brought (${n} item${n === 1 ? "" : "s"}) is in their inventory.` : ""}${held ? ` ${held} ${held === 1 ? "is" : "are"} rarer than your limit and wait${held === 1 ? "s" : ""} for you (Settings, or their Inventory column).` : ""}`);
    refreshSettingsBadge().catch(() => {});
  } catch (err) {
    handledJoins.delete(j.reqId);
    toast(err.message);
  }
}

function onJoinClick(e) {
  const b = e.target.closest("[data-act]");
  const row = e.target.closest("[data-req]");
  const j = b && row && pendingJoins.find((x) => x.reqId === row.dataset.req);
  if (j) resolveJoin(j, b.dataset.act === "approve");
}
$("#joinList").addEventListener("click", onJoinClick);

function updateJoins(list) {
  pendingJoins = list.filter((j) => !handledJoins.has(j.reqId));
  if (state.autoJoin && !state.joinsClosed) { for (const j of [...pendingJoins]) resolveJoin(j, true); return; }   // (only while open)
  const key = JSON.stringify(pendingJoins.map((j) => j.reqId));
  if (key !== lastJoinKey) { lastJoinKey = key; renderJoins(); }
}

/* ---------- pings and move requests from players ---------- */
let dmPings = [];        // pings on the map right now: { id, x, y, label, color, expires }
let pendingMoves = [];   // move requests waiting for a decision (from the server)
const handledMoves = new Set();

function refreshOverlays() {
  const now = Date.now();
  dmPings = dmPings.filter((p) => p.expires > now);
  mv.setOverlays({
    pings: dmPings.map(({ expires, ...p }) => p),
    moves: pendingMoves.map((m) => {
      const e = ent(m.id);
      const hasPath = Array.isArray(m.path) && m.path.length > 1;
      return { x: m.x, y: m.y, fromX: e?.x, fromY: e?.y, color: pingColor(m.id), label: `${e?.name || "?"}${hasPath ? ` · ${m.cost ?? (m.path.length - 1) * FT_PER_SQUARE} ft` : ""}`, path: hasPath ? m.path : null };
    }),
  });
}
setInterval(refreshOverlays, 1000);

let fxSeq = 0;
async function pollPings() {
  if (!state || document.hidden) return;
  try {
    const r = await call(`pings/${room}?fx=${fxSeq}`, { pin });
    for (const f of r.fx || []) if (r.now - f.t < 7000) mv.pop(f.token, f.text, f.kind);   // numbers floating over tokens
    fxSeq = r.fxSeq ?? fxSeq;
    const now = Date.now();
    dmPings = r.pings.map((p) => ({ id: p.id, x: p.x, y: p.y, label: p.who, color: pingColor(p.pid || p.who), expires: now + (PING_TTL - (r.now - p.t)) }));
    refreshOverlays();
  } catch { /* try again on the next tick */ }
}

/* The squares a token covers. People cover one square. An object covers its footprint, turned by its rotation
   (on a perspective grid it's treated as unturned). */
function tokenCells(t) {
  const uv = mv.cellUV(t.x, t.y);
  if (!uv) return [];
  const c0 = { c: Math.floor(uv[0]), r: Math.floor(uv[1]) };
  const hw = (t.w || 1) / 2, hh = (t.h || 1) / 2;
  if (t.type !== "object" || (hw <= 0.5 && hh <= 0.5)) return [c0];
  const th = mv.persp() ? 0 : ((t.rot || 0) * Math.PI) / 180, cs = Math.cos(th), sn = Math.sin(th);
  const reach = Math.ceil(Math.max(hw, hh) * 1.5) + 1, out = [];
  for (let dc = -reach; dc <= reach; dc++) {
    for (let dr = -reach; dr <= reach; dr++) {
      const du = c0.c + dc + 0.5 - uv[0], dv = c0.r + dr + 0.5 - uv[1];
      const u = du * cs + dv * sn, v = -du * sn + dv * cs;
      if (Math.abs(u) <= hw + 0.01 && Math.abs(v) <= hh + 0.01) out.push({ c: c0.c + dc, r: c0.r + dr });
    }
  }
  return out.length ? out : [c0];
}

const WHY = { edge: "past the edge of the grid", off: "off the map", shape: "outside the open area", fog: "under fog" };

/* Is this request clean? Returns { problems: [...], crosses: [...] }: problems are things that look wrong (fog, a skipped
   square, the token having moved), crosses are things the route goes through that you may want to rule on (hidden
   tokens such as traps, enemies, objects). Approving is always your call. */
function checkMove(m) {
  const out = { problems: [], crosses: [] };
  if (!Array.isArray(m.path) || m.path.length < 2) {   // a single spot (a map with no grid)
    if (!(mv.isRevealed(m.x, m.y) && mv.inShape(m.x, m.y))) out.problems.push("under fog or outside the area");
    return out;
  }
  const cells = m.path.map(([x, y]) => mv.cellOf(x, y));
  if (cells.some((c) => !c)) { out.problems.push("the grid has changed since this was drawn"); return out; }
  for (let i = 1; i < cells.length; i++) {
    const dc = Math.abs(cells[i].c - cells[i - 1].c), dr = Math.abs(cells[i].r - cells[i - 1].r);
    if (dc > 1 || dr > 1 || (dc === 0 && dr === 0)) { out.problems.push("the route skips squares"); break; }
  }
  const e = ent(m.id), here = e && mv.cellOf(e.x, e.y);
  if (here && (here.c !== cells[0].c || here.r !== cells[0].r)) out.problems.push("the token has moved since this was drawn");
  for (const c of cells.slice(1)) {
    const why = mv.cellProblem(c.c, c.r);
    if (why) { out.problems.push(WHY[why] || why); break; }
  }
  const on = new Set(cells.slice(1).map((c) => `${c.c},${c.r}`)), end = `${cells[cells.length - 1].c},${cells[cells.length - 1].r}`;
  for (const t of state.ents) {
    if (t.id === m.id) continue;
    const cov = tokenCells(t);
    if (!cov.length) continue;
    if (t.type !== "object" && cov.some((c) => `${c.c},${c.r}` === end)) out.problems.push(`ends on ${t.name}'s square`);   // nobody can stop on someone else
    if (t.type === "pc" && !t.hidden) continue;   // walking past a friend in plain view is fine
    const hits = cov.some((c) => on.has(`${c.c},${c.r}`));
    if (t.type === "object" ? hits : (t.hidden || t.type === "enemy") && hits) out.crosses.push(`${t.name}${t.hidden ? " (hidden)" : ""}`);
  }
  out.crosses = [...new Set(out.crosses)];
  out.problems = [...new Set(out.problems)];
  return out;
}

function renderMoves() {
  $("#moveList").innerHTML = pendingMoves.length ? pendingMoves.map((m) => {
    const e = ent(m.id);
    const hasPath = Array.isArray(m.path) && m.path.length > 1;
    const c = checkMove(m);
    return `<li class="mrow" data-id="${m.id}">
      <span class="dot" style="--c:${pingColor(m.id)}"></span>
      <span class="mname">${esc(e?.name || "A player")}${hasPath ? ` <small>${m.cost ?? (m.path.length - 1) * FT_PER_SQUARE} ft${m.dash ? " · dash" : ""}${m.speed != null ? ` of ${m.speed * (m.dash ? 2 : 1)}` : ""}</small>` : ""}
        ${c.problems.length ? `<span class="mwarn">Check: ${esc(c.problems.join("; "))}</span>` : ""}
        ${c.crosses.length ? `<span class="mnote">Goes through: ${esc(c.crosses.join(", "))}</span>` : ""}</span>
      <button class="btn small ghost" data-act="show">Show</button>
      <button class="btn small primary" data-act="approve">Approve</button>
      <button class="btn small" data-act="deny">Deny</button>
    </li>`;
  }).join("") : '<li class="empty">No requests right now.</li>';
  $("#moveCard").hidden = !pendingMoves.length;   // (the card shows only while a player is waiting)
}

async function resolveMove(req, ok, { quiet = false } = {}) {
  handledMoves.add(`${req.id}:${req.t}`);
  const e = ent(req.id);
  let feet = 0, oaPath = null;
  if (ok && e) {
    const hasPath = Array.isArray(req.path) && req.path.length > 1;
    const end = hasPath ? { x: req.path[req.path.length - 1][0], y: req.path[req.path.length - 1][1] } : mv.snapPoint(req.x, req.y);
    oaPath = hasPath ? req.path : [[e.x, e.y], [end.x, end.y]];
    e.x = end.x; e.y = end.y;
    if (hasPath) {
      feet = req.cost ?? (req.path.length - 1) * FT_PER_SQUARE;
      if (state.init?.on) {   // in combat, what they've moved this turn is counted
        const key = turnKey(state.init), same = e.movedKey === key;
        e.moved = (same ? e.moved || 0 : 0) + feet;
        e.dashed = (same && !!e.dashed) || !!req.dash;
        e.movedKey = key;
      }
    }
  }
  state.moveResults ||= {};
  state.moveResults[req.id] = { req: req.t, ok, t: Date.now() };
  pendingMoves = pendingMoves.filter((m) => m.id !== req.id);
  changed();
  renderMoves();
  if (ok && e && oaPath) checkOA(e.id, oaPath, { dis: !!req.dis });
  refreshOverlays();
  call(`move/${room}/${req.id}`, { method: "DELETE", pin }).catch(() => {});
  if (!quiet) toast(ok ? `${e?.name || "Player"} moved${feet ? ` ${feet} ft` : ""}.` : `Denied ${e?.name || "the"} move.`);
}

$("#moveList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  const row = e.target.closest(".mrow");
  if (!b || !row) return;
  const req = pendingMoves.find((m) => m.id === row.dataset.id);
  if (!req) return;
  if (b.dataset.act === "show") { mv.focusAt(req.x, req.y); if (popCtl) popCtl.focus(); else setTab("map"); }
  else resolveMove(req, b.dataset.act === "approve");
});

/* Called with the latest list of requests from the server. */
/* Out of combat with Free explore on, players move their own characters: their moves go straight through. Otherwise (Free explore
   off, or in combat, where they can only move on their turn) you approve each one, unless "Approve moves automatically" is on in
   Settings. Either way, a move that ends on someone or goes through a trap or an enemy waits for you. */
function updateMoves(list) {
  pendingMoves = list.filter((m) => !handledMoves.has(`${m.id}:${m.t}`) && ent(m.id));
  const free = !!state.freeExplore && !state.init?.on;
  if (free || state.autoApprove) {
    for (const m of [...pendingMoves]) {
      const c = checkMove(m);
      if (!c.problems.length && !c.crosses.length) resolveMove(m, true, { quiet: free });   // anything odd, or going through a trap or an enemy, waits for you
    }
  }
  const key = JSON.stringify(pendingMoves.map((m) => [m.id, m.t]));
  if (key !== lastMoveKey) { lastMoveKey = key; renderMoves(); }   // don't rebuild the buttons while you're about to click one
  refreshOverlays();
}
let lastMoveKey = "";

/* ---------- initiative sent by players ---------- */
async function pullSubs() {
  if (!state || document.hidden) return;
  try {
    const subs = await call(`subs/${room}`, { pin });
    updateMoves(subs.filter((s) => s.kind === "move"));
    updateJoins(subs.filter((s) => s.kind === "join"));
    updateBuys(subs.filter((s) => s.kind === "buy"));
    const seen = state.subT || 0;
    let maxT = seen, applied = 0;
    for (const sub of [...subs].filter((s) => s.kind === "init" || s.kind === "hp").sort((a, b) => a.t - b.t)) {
      if (sub.t <= seen) continue;
      maxT = Math.max(maxT, sub.t);
      const e = ent(sub.id);
      if (!e || e.type !== "pc") continue;
      if (sub.kind === "hp") {
        e.hp = sub.hp;
        if (sub.maxHp != null) e.maxHp = sub.maxHp;
        toast(`${e.name}: HP ${e.hp}${e.maxHp != null ? "/" + e.maxHp : ""}`);
        continue;
      }
      addToInit(sub.id);
      state.init.list.find((i) => i.id === sub.id).init = sub.init;
      applied++;
      toast(`${e.name} sent initiative ${sub.init}`);
    }
    if (maxT > seen) {
      state.subT = maxT;
      if (applied) sortInit();
      changed();
    }
  } catch { /* try again on the next tick */ }
}

/* ---------- purchases: players asking to buy from an open shop ---------- */
const buyBar = Object.assign(document.createElement("div"), { className: "oabar buybar", hidden: true });
buyBar.setAttribute("role", "region"); buyBar.setAttribute("aria-label", "Purchase requests");
document.body.appendChild(buyBar);
let pendingBuys = [], buyKey = "";
const handledBuys = new Set();
function updateBuys(list) {
  pendingBuys = list.filter((b) => !handledBuys.has(`${b.key}:${b.t}`) && ent(b.id)).sort((a, b) => a.t - b.t);
  const key = JSON.stringify(pendingBuys.map((b) => [b.key, b.t, !!(state.inv?.[b.shop] || []).find((x) => x.id === b.item)]));
  if (key !== buyKey) { buyKey = key; renderBuys(); }   // (not while you're typing a price)
}
function renderBuys() {
  buyBar.hidden = !pendingBuys.length;
  buyBar.innerHTML = buyBar.hidden ? "" : `<h3>Purchases</h3>${pendingBuys.map((b) => {
    const it = (state.inv?.[b.shop] || []).find((x) => x.id === b.item);
    const total = (Number(b.price) || 0) * (Number(b.qty) || 1);
    const short = total > 0 && coinsCp(b.coins) < total * COIN_CP[b.coin];
    return `<div class="oarow buyrow" data-key="${esc(b.key)}">
      <span><b>${esc(b.name)}</b> wants <b>${esc(b.itemName)}</b>${b.qty > 1 ? ` ×${b.qty}` : ""} from <b>${esc(b.shopName)}</b>${total ? ` for ${esc(priceText(total, b.coin))}` : " (no price set)"}
        <small>${esc(b.name)} has ${esc(coinsText(b.coins))}${short ? ": not enough" : ""}.</small>${it ? "" : ' <small class="mwarn">It isn\'t in the shop any more.</small>'}</span>
      <label class="cf buyprice"><span>Price</span><span class="pricebox"><input type="number" min="0" step="1" data-bprice value="${total}" inputmode="numeric"><b>${esc(b.coin)}</b></span></label>
      <button type="button" class="btn small primary" data-bsell ${it ? "" : "disabled"}>Sell</button>
      <button type="button" class="btn small" data-bno>Decline</button>
      <p class="msg bad" data-bmsg role="alert"></p>
    </div>`;
  }).join("")}`;
}
buyBar.addEventListener("click", async (e) => {
  const row = e.target.closest(".buyrow");
  if (!row) return;
  const b = pendingBuys.find((x) => x.key === row.dataset.key);
  if (!b) return;
  const done = () => { handledBuys.add(`${b.key}:${b.t}`); pendingBuys = pendingBuys.filter((x) => x !== b); buyKey = ""; renderBuys(); };
  if (e.target.closest("[data-bno]")) {
    done();
    noteSale({ key: b.key, pid: b.id, ok: false, text: `${b.shopName} won't sell you ${b.itemName} right now.` });
    changed();
    call(`buy/${room}/${b.key}`, { method: "DELETE", pin }).catch(() => {});
    return;
  }
  const btn = e.target.closest("[data-bsell]");
  if (!btn) return;
  btn.disabled = true;
  row.querySelector("[data-bmsg]").textContent = "";
  try {
    const r = await sellItem({ from: b.shop, itemId: b.item, pid: b.id, qty: b.qty, total: row.querySelector("[data-bprice]").value, coin: b.coin, claimKey: b.key });
    done();
    toast(r);
  } catch (err) {
    row.querySelector("[data-bmsg]").textContent = err.message || "That didn't work.";
    btn.disabled = false;
    if (/already answered/.test(err.message || "")) setTimeout(done, 2500);
  }
});

/* ---------- roll feed ---------- */
let feedKey = "";
async function pullFeed() {
  if (!state || document.hidden) return;
  try {
    const feed = await call(`feed/${room}`, { pin });
    const key = JSON.stringify(feed.map((r) => r.t + r.r));
    if (key === feedKey) return;
    feedKey = key;
    renderFeed(feed);
  } catch { /* try again on the next tick */ }
}

function renderFeed(feed) {
  $("#feedCount").textContent = feed.length ? `${feed.length} roll${feed.length === 1 ? "" : "s"}` : "";
  $("#feedList").innerHTML = feed.length
    ? feed.map((r) => `<li class="${r.dm ? "dmroll" : ""}">
        <span><span class="who">${esc(r.who)}</span><span class="lab">${esc(r.label)}</span></span>
        <b class="tot ${r.nat === 20 ? "crit" : r.nat === 1 ? "fumble" : ""}">${r.total}</b>
        <span class="det">${esc(r.detail)} · ${new Date(r.t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>
      </li>`).join("")
    : '<li class="empty" style="display:block">Player rolls will show up here.</li>';
}

$("#feedOn").onchange = (e) => { state.feedOn = e.target.checked; changed(); };
/* ---------- look-around photos ---------- */
/* A 360° photo is shown to the players by saving which one (and where it is pointing) into the table, so it syncs like everything else. */
let dmPano = null;
const panoBlob = async (id, rev) => {
  const r = await fetch(`/api/pano/${room}/${id}?v=${rev}`, { headers: { "x-pin": pin } });
  if (!r.ok) throw new Error("That panorama couldn't be loaded.");
  return r.blob();
};
function openDmPano(pano, { preview = false } = {}) {
  dmPano?.close();
  const shared = !preview && state.pano?.id === pano.id ? state.pano : null;
  const ov = openPanoOverlay({
    doc: document, title: pano.name, dm: true, preview, shared, load: () => panoBlob(pano.id, pano.rev),
    onShow: (view) => showPanoToPlayers(pano, view),
    onPoint: (view, { live }) => { if (state.pano?.id !== pano.id) return; state.pano = { ...state.pano, yaw: view.yaw, pitch: view.pitch, fov: view.fov, t: Date.now() }; changed(); },
    onFollow: (on) => { if (state.pano) { state.pano = { ...state.pano, follow: on, t: Date.now() }; changed(); } },
    onHide: () => hidePano(),
    onClose: () => { if (dmPano === ov) dmPano = null; },
  });
  ov.preview = preview;
  dmPano = ov;
}
function showPanoToPlayers(pano, view = {}) {
  state.pano = { id: pano.id, name: pano.name, rev: pano.rev, yaw: view.yaw ?? 0, pitch: view.pitch ?? 0, fov: view.fov ?? 90, follow: false, t: Date.now() };
  changed();
  openDmPano(pano);
  toast(`Showing "${pano.name}" to the players.`);
}
function hidePano() {
  if (!state.pano) return;
  state.pano = null;
  changed();
  if (dmPano && !dmPano.preview) dmPano.close();
}
function renderPanoBar() {
  const p = state.pano;
  $("#panoBar").hidden = !p;
  if (p) $("#panoName").textContent = p.name;
  else if (dmPano && !dmPano.preview) dmPano.close();   // another screen hid it
}
$("#panoLook").onclick = () => {
  const p = state.pano;
  if (!p) return;
  const known = (locs?.list() || []).flatMap((l) => l.panos || []).find((x) => x.id === p.id);
  openDmPano(known || { id: p.id, name: p.name, rev: p.rev });
};
$("#panoHide").onclick = hidePano;

/* ---------- using a creature's attacks and spells ---------- */
/* A token's stat block with what it has equipped (weapons, a shield, a focus). A token with no stat block but a weapon gets plain stats. */
function gearedCreature(e, lib) {
  const items = state.inv?.[e.id] || [];
  const base = (lib || []).find((c) => c.id === e.cid) || (hasGearAttacks(items) ? plainStats(e) : null);
  return base ? withGear(base, items) : null;
}
/* From a stat block's "Use…": choose targets, and the server rolls it: attacks against armor class, the targets' own saves, damage. */
async function dmUseAction({ kind, ref, tid, pre = [] }) {
  const actor = ent(tid);
  if (!actor) return;
  const lib = await ensureCreatures().list();
  creaturesCache = lib;
  const cr = gearedCreature(actor, lib);
  if (!cr) { toast("That token isn't linked to a stat block."); return; }
  let attack = null, spell = null, label = "", extra = {};
  if (kind === "attack") {
    const a = (cr.attacks || []).find((x) => x.id === ref);
    if (!a) return;
    label = a.name || "Attack";
    attack = { bonus: a.kind === "save" || a.kind === "other" ? null : a.bonus, damageText: (a.damage || []).map((d) => `${d.dice} ${d.type}`.trim()).join(" + ") + (a.save?.ability ? ` · DC ${a.save.dc} save` : "") };
  } else {
    const sc = cr.spellcasting;
    const sp = (sc?.spells || []).find((x) => x.id === ref || x.name === ref);
    if (!sp) return;
    await library.load().catch(() => {});
    label = sp.name;
    spell = { name: sp.name, level: sp.level, entry: library.find(sp.name) || null };
    extra = { casterLevel: sc.level || 1, dc: sc.dc, atk: sc.atk, spellMod: sc.ability ? mod(cr.abilities[sc.ability]) : 0 };
  }
  openActionDialog({
    doc: combatDoc || document,
    actor: { id: tid, name: actor.name }, kind, ref, label, spell, attack, noSlots: true, slots: {}, ...extra, preselect: pre,
    area: kind === "attack" ? areaFrom(`${(cr.attacks || []).find((x) => x.id === ref)?.notes || ""}`) : undefined,
    place: $("#stage").offsetParent ? (area, done) => placeArea({ mv, root: $("#stage"), area, actor, ents: state.ents, grid: gridOf(), onDone: done }) : undefined,   // (only where the map is showing)
    tokens: state.ents.map((e) => ({ id: e.id, name: e.name + (e.hidden ? " (hidden)" : ""), type: e.type, hp: e.hp, maxHp: e.maxHp, x: e.x, y: e.y })),
    grid: { on: state.grid.on, size: state.grid.size, mapW: state.mapW, mapH: state.mapH }, dm: true,
    share: { get: () => shareDm, set: rollHooks.setShare },
    send: (body) => call(`act/${room}`, { method: "POST", body: { actor: tid, ...body }, pin }),
    apply: async (id) => { await call(`actapply/${room}`, { method: "POST", body: { id }, pin }); pullActs(); pollState(); },
    onResult: () => { pullActs(); pollState(); },
    rig: canRig && !(combatDoc || document).body.classList.contains("hide-foe-hp"),   // (the quiet dice: never on a screen the players can see)
  });
}

/* ---------- the DM's quiet dice: for DM accounts the server allows (DM_FUDGE_ACCOUNTS) and nobody else. In "Use…" on a stat
   block: decide whether an attack hits or a save fails. For the DM's own rolls (the dice tray, the creature cards): the next d20
   succeeds or fails against a number. Players see ordinary rolls either way. ---------- */
let canRig = false;
async function loadPerks() {
  try { canRig = !!(await call(`dmperks/${room}`, { pin })).rig; } catch { canRig = false; }
  if (canRig) mountRigRow();
}
function mountRigRow() {
  const host = $("#diceCard");
  if (!host || host.querySelector(".rigrow")) return;
  const row = document.createElement("div");
  row.className = "rigrow rigdice";
  row.title = "Decide your next d20 roll (this tray or a creature card). It shows as an ordinary roll.";
  row.innerHTML = `<span class="riglbl">Next d20</span><div class="seg mini" role="group" aria-label="Next d20 roll">
      <button type="button" data-drig="" aria-pressed="true">Dice decide</button><button type="button" data-drig="min" aria-pressed="false">Succeeds</button><button type="button" data-drig="under" aria-pressed="false">Fails</button></div>
    <label class="rigdc">vs <input type="number" min="1" max="40" value="15" data-drigdc aria-label="Against this number"></label>`;
  host.appendChild(row);
  const show = () => {
    const on = diceRig.min != null ? "min" : diceRig.under != null ? "under" : "";
    row.querySelectorAll("[data-drig]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.drig === on));
  };
  const set = () => {
    const on = row.querySelector('[data-drig][aria-pressed="true"]')?.dataset.drig || "", n = Number(row.querySelector("[data-drigdc]").value) || 15;
    diceRig.min = on === "min" ? n : null;
    diceRig.under = on === "under" ? n : null;
  };
  row.addEventListener("click", (e) => {
    const b = e.target.closest("[data-drig]");
    if (!b) return;
    row.querySelectorAll("[data-drig]").forEach((x) => x.setAttribute("aria-pressed", x === b));
    set();
  });
  row.querySelector("[data-drigdc]").addEventListener("input", set);
  diceRig.onUse = () => show();   // (one roll, then back to fair)
}

/* ---------- wild magic (surge.js): make anyone surge, from any table; answer a sorcerer's chance of a surge ---------- */
function surgeDialog(e) {
  const tables = tablesOf(state);
  openDlg(`<form><h2>Wild magic: ${esc(e.name)}</h2>
    ${tables.length > 1 ? `<div class="field"><label for="f_stab">Table</label><select id="f_stab">${tables.map((t) => `<option value="${esc(t.id)}">${esc(t.name)} (d${t.die})</option>`).join("")}</select></div>` : `<p class="hint">Table: ${esc(tables[0].name)} (d${tables[0].die}). Change it or add your own in Settings.</p>`}
    <p class="hint">The app rolls, then carries out what it can: damage and healing (with everyone's own saving throws, by where the tokens stand), temporary hit points, spell slots and sorcery points. Everyone sees it in the roll feed and the combat log.</p>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn" data-sg="check">d20 first (${e.type === "pc" ? "their rules" : "a 1 surges"})</button><button type="button" class="btn primary" data-sg="table">Surge now</button></div></form>`, () => dlg.close(), (root) => {
    root.querySelectorAll("[data-sg]").forEach((b) => b.addEventListener("click", async () => {
      b.disabled = true;
      try {
        const r = await call(`surge/${room}`, { method: "POST", body: { actor: e.id, mode: b.dataset.sg, table: root.querySelector("#f_stab")?.value || "" }, pin });
        showSurge(e.name, r);
      } catch (err) { b.disabled = false; toast(err.message || "That didn't work."); }
    }));
  });
}
function showSurge(who, r) {
  openDlg(`<form><h2>Wild magic: ${esc(who)}</h2>${surgeHTML(r.result, r.check, { dm: true })}
    <div class="dlg-actions">${r.result && r.id && r.result.targets?.some((t) => (t.dealt || t.healed) && !r.applied?.[t.id]) ? '<button type="button" class="btn" data-sapply>Apply to hit points</button>' : ""}<button type="button" class="btn primary" data-close>Done</button></div></form>`, () => dlg.close(), (root) => {
    const ap = root.querySelector("[data-sapply]");
    if (ap) ap.onclick = async () => { ap.disabled = true; try { await call(`actapply/${room}`, { method: "POST", body: { id: r.id }, pin }); ap.textContent = "Applied"; pullActs(); pollState(); } catch { ap.disabled = false; } };
  });
  pullActs(); pollState();
}

/* The record of what was used, with Apply buttons for the damage and healing. */
let actsList = [], actsKey = "";
async function pullActs() {
  if (!state || document.hidden) return;
  try {
    const r = await call(`acts/${room}`, { pin });
    const key = JSON.stringify(r.acts.map((a) => [a.id, Object.keys(a.applied || {}).length]));
    if (key === actsKey) return;
    actsKey = key;
    actsList = r.acts;
    renderActs();
  } catch { /* try again next time */ }
}
const agoText = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`; };
function renderActs() {
  const list = actsList.slice(0, 12);
  $("#actCount").textContent = list.length ? `last ${list.length}` : "";
  $("#actList").innerHTML = list.map((a) => {
    const r = a.res;
    const todo = r.targets.filter((t) => (t.dealt > 0 || t.healed > 0) && !a.applied?.[t.id]);
    return `<li class="actrow" data-id="${a.id}">
      <div class="acthead"><b>${esc(r.actor.name)}</b> · ${esc(r.name)}${r.slot ? ` <small>(${ordinal(r.slot)} level)</small>` : ""} <small>${agoText(a.t)}</small></div>
      ${resultHTML(r, { dm: true })}
      ${a.surge && !a.surge.used ? `<div class="actapply surgeask">${a.surge.ask === "tides" ? `<button class="btn small primary" data-surgefrom="${esc(a.id)}" title="They've used Tides of Chaos: you can have them surge now, and they get it back">Make them surge (Tides of Chaos)</button>`
        : a.surge.ask ? `<button class="btn small primary" data-surgefrom="${esc(a.id)}" title="Wild Magic Surge (2014): you decide whether they roll a d20 after a spell; a 1 surges">Have them roll for wild magic</button>`
        : `<small class="hint">Wild magic: they can roll for a surge.</small> <button class="btn small" data-surgefrom="${esc(a.id)}">Roll it for them</button>`}</div>` : ""}
      ${todo.length ? `<div class="actapply">${todo.map((t) => `<button class="btn small" data-apply="${esc(t.id)}">${t.dealt ? `−${t.dealt}` : `+${t.healed}`} ${esc(t.name)}</button>`).join("")}${todo.length > 1 ? '<button class="btn small primary" data-apply="*">Apply all</button>' : ""}</div>` : r.targets.some((t) => t.dealt || t.healed) ? '<small class="hint">Applied</small>' : ""}
    </li>`;
  }).join("") || '<li class="empty">Nothing used yet. Use an attack or spell from a stat block, or watch for your players\' Cast and Attack buttons.</li>';
}
$("#actList").addEventListener("click", async (e) => {
  const sf = e.target.closest("[data-surgefrom]");
  if (sf) {
    sf.disabled = true;
    const rec = actsList.find((x) => x.id === sf.dataset.surgefrom);
    try { const r = await call(`surge/${room}`, { method: "POST", body: { from: sf.dataset.surgefrom }, pin }); showSurge(rec?.res?.actor?.name || "", r); }
    catch (err) { sf.disabled = false; toast(err.message || "That didn't work."); }
    return;
  }
  const b = e.target.closest("[data-apply]");
  if (!b) return;
  const id = b.closest(".actrow").dataset.id;
  b.disabled = true;
  try { await call(`actapply/${room}`, { method: "POST", body: { id, target: b.dataset.apply === "*" ? undefined : b.dataset.apply }, pin }); } catch { toast("Couldn't apply that."); }
  await pullActs();
  pollState();
});
$("#autoApply").onchange = (e) => { state.autoApply = e.target.checked; changed(); };
/* ---------- engagement and opportunity attacks ---------- */
const oaBar = Object.assign(document.createElement("div"), { className: "oabar", hidden: true });
oaBar.setAttribute("role", "region"); oaBar.setAttribute("aria-label", "Opportunity attacks");
document.body.appendChild(oaBar);
let oaQueue = [];   // enemies' opportunity attacks, waiting for the DM
const OA_TTL = 180000;
const gridOf = () => ({ size: state.grid?.size, mapW: state.mapW, mapH: state.mapH });

/* ---------- tactics: suggestions for the DM on an enemy's or NPC's turn (tactics.js works them out) ----------
   In the side panel's Tactics card, and at the top of that creature's card in the combat window. On a player's turn it shows the
   next enemy or NPC in the initiative, so you can plan ahead. The suggested target gets a dashed ring on your map (not the players'). */
const HEALER_CLS = /\b(cleric|druid|bard|paladin)\b/i, CASTER_CLS = /\b(wizard|sorcerer|warlock|cleric|druid|bard|artificer)\b/i;
const HEAL_SPELLS = /^(cure wounds|healing word|mass healing word|mass cure wounds|heal|mass heal|prayer of healing|aura of vitality|healing spirit)$/i;
let tacSheets = new Map(), tacSheetsAt = 0, tacQueued = false, tacLast = null, tacLastActor = "", tacTargets = new Set(), tacLoading = false;
const sheetDocFor = (pid) => { const o = sheets.get(pid); return o?.store?.loaded ? o.store.view : pcSheets.get(pid) || tacSheets.get(pid) || null; };
async function pullTacSheets() {
  if (!state?.init?.on || Date.now() - tacSheetsAt < 5000) return;
  tacSheetsAt = Date.now();
  try { const r = await call(`sheets/${room}`, { pin }); tacSheets = new Map(Object.entries(r.sheets || {})); scheduleTactics(); } catch { /* next time */ }
}
/* What a player's sheet says, for the tactics: armor class, saves, resistances, class, spellcaster or healer, reach, best melee hit. */
function pcInfo(e) {
  const sh = sheetDocFor(e.id);
  if (!sh) return null;
  const p = pcFromSheet(sh), c = charOf(JSON.parse(JSON.stringify(sh)));
  const cls = classList(c).map((x) => `${x.cls} ${x.level}`).join(" / ") || String(c.info?.class || "");
  const atks = (c.gear || []).filter((g) => g.kind === "weapon" && weaponOf(g).type === "melee").map((g) => { const a = gearAttack(c, g); return { bonus: a.bonus, avg: a.parts.reduce((s, x) => s + diceAvg(x.dice), 0) }; });
  for (const a of c.attacks || []) { const b = parseBonus(a.bonus), d = parseDamageText(a.damage); if (b != null && d.length) atks.push({ bonus: b, avg: d.reduce((s, x) => s + diceAvg(x.dice), 0) }); }
  return { ac: p.ac, save: p.save, resist: p.resist || [], cls, caster: !!c.cast || CASTER_CLS.test(cls), healer: HEALER_CLS.test(cls) || (sh.spells || []).some((x) => HEAL_SPELLS.test(String(x.name).trim())),
    reach: (c.gear || []).some((g) => g.kind === "weapon" && weaponOf(g).props.includes("reach")) ? 10 : 5, atk: atks.sort((x, y) => y.avg * 1 - x.avg * 1)[0] || null };
}
const fighting = (e) => e && (e.type === "enemy" || e.type === "npc") && !e.down && !(e.hp != null && Number(e.hp) <= 0);
/* Whose suggestions: the creature whose turn it is, or (on a player's turn) the next enemy or NPC in the order. */
function tacActor() {
  const I = state?.init;
  if (!I?.on || !I.list.length) return null;
  const cur = ent(I.turnId);
  if (fighting(cur)) return { actor: cur, label: "" };
  const i = I.list.findIndex((x) => x.id === I.turnId);
  for (let k = 1; k < I.list.length; k++) { const e = ent(I.list[(Math.max(0, i) + k) % I.list.length].id); if (fighting(e)) return { actor: e, label: "Next up" }; }
  return null;
}
function computeTactics() {
  const pick = tacActor();
  if (!pick) return null;
  const lib = creaturesCache || [];
  const o = { ents: state.ents.filter((e) => e.type !== "object"), g: gridOf(), creatureOf: (e) => gearedCreature(e, lib), pcOf: pcInfo, spellOf: (n) => library.find(n), reacted: state.reacted || {}, init: state.init };
  const res = tacticsFor({ ...o, actor: pick.actor });
  const foes = state.init.list.map((x) => ent(x.id)).filter((e) => fighting(e) && e.type === "enemy");
  const danger = dangerOf(o, foes.map((a) => tacticsFor({ ...o, actor: a, light: true })));
  return { ...pick, res, danger, html: tacticsHTML(res, { danger, label: pick.label }) };
}
const tacPanelOpen = () => !isCollapsed("tac:panel");
/* The block at the top of that creature's card in the combat window. */
function tacPanelHTML(e) {
  if (!tacLast || tacLast.actor.id !== e.id) return "";
  return `<details class="cs-tac" data-tacpanel ${tacPanelOpen() ? "open" : ""}><summary>Tactics${tacLast.label ? ` <small>(${esc(tacLast.label.toLowerCase())})</small>` : ""} <small class="hint">for you only</small></summary>${tacLast.html}</details>`;
}
function scheduleTactics() {
  if (tacQueued) return;
  tacQueued = true;
  setTimeout(() => { tacQueued = false; renderTactics(); }, 150);
}
function renderTactics() {
  const card = $("#tacCard"), rail = document.querySelector('.siderail [data-rail="tacCard"]');
  if (!card || !state) return;
  const on = !!state.init?.on && !!tacActor();
  const folded = card.classList.contains("is-collapsed"), sideHidden = !!document.querySelector(".app.side-min");
  const wanted = on && (!folded || (combatPanel && tacPanelOpen()));
  if (on && !creaturesCache && !tacLoading) { tacLoading = true; ensureCreatures().list().then((l) => { creaturesCache = l; }).catch(() => {}).finally(() => { tacLoading = false; scheduleTactics(); }); }
  if (on) pullTacSheets();
  const t = wanted ? computeTactics() : null;
  card.hidden = !on;
  if (rail) rail.hidden = !on;
  const before = tacLast?.html || "";
  tacLast = t;
  if (t) {
    $("#tacBody").innerHTML = t.html;
    $("#tacHint").textContent = t.label ? `Next up: ${t.actor.name}` : `${t.actor.name}'s turn`;
    if (t.actor.id !== tacLastActor) { card.classList.add("flash"); setTimeout(() => card.classList.remove("flash"), 1600); }   // (a new turn: draw the eye)
    tacLastActor = t.actor.id;
  } else if (!on) { $("#tacBody").innerHTML = ""; tacLastActor = ""; }
  const show = t && ((!folded && !sideHidden) || (combatPanel && tacPanelOpen())) ? [t.res.plan?.targetId, ...(t.res.plan?.ids || [])].filter(Boolean) : [];
  tacTargets = new Set(show);
  applyTac($("#stage"));
  for (const d of popDocs) applyTac(d.body);
  if (combatPanel && (t?.html || "") !== before) renderCombat();
}
const applyTac = (root) => root?.querySelectorAll?.(".tok[data-id]").forEach((el) => el.classList.toggle("tac-target", tacTargets.has(el.dataset.id)));
new MutationObserver(() => applyTac($("#stage"))).observe($("#stage"), { childList: true, subtree: true });
new MutationObserver((list) => { if (list.some((m) => m.oldValue?.includes("is-collapsed") !== $("#tacCard").classList.contains("is-collapsed"))) scheduleTactics(); })
  .observe($("#tacCard"), { attributes: true, attributeFilter: ["class"], attributeOldValue: true });   // (folded or unfolded: the ring on the map follows)
const pcReach = (pid) => { const o = sheets.get(pid); if (!o?.store?.loaded) return 5; return (charOf(o.store.view).gear || []).some((g) => g.kind === "weapon" && weaponOf(g).props.includes("reach")) ? 10 : 5; };
const reachOf = (e) => (e.type === "pc" ? pcReach(e.id) : Number(e.reach) || 5);
let engagedNow = new Set();
const applyEngaged = (root) => root.querySelectorAll(".tok[data-id]").forEach((el) => el.classList.toggle("engaged", engagedNow.has(el.dataset.id)));
new MutationObserver(() => applyEngaged($("#stage"))).observe($("#stage"), { childList: true, subtree: true });   // (the map adds token elements a moment after it is told about them)
function markEngaged(root, s) {
  engagedNow = s.init?.on ? engagedIds(s.ents.filter((e) => e.type !== "object"), gridOf(), reachOf) : new Set();
  applyEngaged(root);
}
/* In combat, when a creature leaves an enemy's reach: an enemy's chance goes to the DM, a player's to that player. */
async function checkOA(moverId, path, { dis = false } = {}) {
  if (!state.init?.on || dis || !state.grid?.size) return;
  const mover = ent(moverId);
  if (!mover || !sideOf(mover)) return;
  const lib = await ensureCreatures().list().catch(() => []);
  const byCid = new Map(lib.map((c) => [c.id, c]));
  let touched = false;
  for (const e of state.ents) {   // an enemy's reach comes from its melee attacks, equipped weapons included (kept on the token for the players' map)
    if (e.type !== "enemy") continue;
    const cr = gearedCreature(e, lib);
    if (!cr) continue;
    const r = reachFromAttacks(cr.attacks);
    if ((Number(e.reach) || 5) !== r) { e.reach = r; touched = true; }
  }
  const ids = oaTriggers({ mover, path, ents: state.ents, g: gridOf(), reachOf, canReact: (h) => !h.down && !(h.hp != null && h.hp <= 0) && !state.reacted?.[h.id] });
  const now = Date.now();
  for (const hid of ids) {
    const h = ent(hid);
    if (h.type === "pc") { state.oa = (state.oa || []).filter((p) => now - p.t < OA_TTL); state.oa.push({ id: uid(), by: hid, at: moverId, name: mover.name, t: now }); touched = true; }
    else oaQueue.push({ id: uid(), by: hid, at: moverId, t: now, attacks: (gearedCreature(h, lib)?.attacks || []).filter((a) => a.kind === "melee" || a.kind === "either").map((a) => ({ id: a.id, name: a.name || "Attack" })) });
  }
  if (touched) changed();
  renderOA();
  if (ids.length) toast(`${ids.map((i) => ent(i)?.name).filter(Boolean).join(" and ")} can make an opportunity attack on ${mover.name}.`);
}
function renderOA() {
  const now = Date.now();
  oaQueue = oaQueue.filter((p) => now - p.t < OA_TTL && ent(p.by) && ent(p.at));
  const waiting = (state.oa || []).filter((p) => now - p.t < OA_TTL && ent(p.by));
  oaBar.hidden = !oaQueue.length && !waiting.length;
  oaBar.innerHTML = oaBar.hidden ? "" : `<h3>Opportunity attacks</h3>${oaQueue.map((p) => `<div class="oarow" data-oa="${p.id}"><span><b>${esc(ent(p.by).name)}</b> can strike <b>${esc(ent(p.at).name)}</b>, who is leaving its reach.</span>
      ${p.attacks.map((a) => `<button type="button" class="btn small primary" data-oaatk="${esc(a.id)}">${esc(a.name)}</button>`).join("") || "<small>(no melee attacks on its stat block)</small>"}
      <button type="button" class="btn small" data-oaskip>Skip</button></div>`).join("")}
    ${waiting.map((p) => `<div class="oarow" data-oaw="${p.id}"><span>Waiting for <b>${esc(ent(p.by).name)}</b>: an opportunity attack on <b>${esc(ent(p.at)?.name || p.name)}</b>.</span>
      <button type="button" class="btn small" data-oawd title="Take it back (if they disengaged, say)">Withdraw</button></div>`).join("")}`;
}
oaBar.addEventListener("click", (e) => {
  const row = e.target.closest("[data-oa], [data-oaw]");
  if (!row) return;
  if (row.dataset.oaw && e.target.closest("[data-oawd]")) { state.oa = (state.oa || []).filter((p) => p.id !== row.dataset.oaw); changed(); renderOA(); return; }
  const p = oaQueue.find((x) => x.id === row.dataset.oa);
  if (!p) return;
  const atk = e.target.closest("[data-oaatk]");
  if (atk) { (state.reacted ||= {})[p.by] = true; changed(); dmUseAction({ kind: "attack", ref: atk.dataset.oaatk, tid: p.by, pre: [p.at] }); }
  if (atk || e.target.closest("[data-oaskip]")) { oaQueue = oaQueue.filter((x) => x !== p); renderOA(); }
});

/* A Perception roll noticed something hidden: tell the DM once. */
const seenNoticed = new Map();
function announceNoticed(silent = false) {
  const now = new Map();
  for (const e of state.ents) if (e.hidden && e.noticed) now.set(e.id, `${e.noticed.by}:${e.noticed.roll}`);
  for (const [id, k] of now) {
    if (seenNoticed.get(id) !== k && !silent) { const e = ent(id); toast(`${e.noticed.by} noticed ${e.name} (Perception ${e.noticed.roll}).`); }
  }
  seenNoticed.clear();
  for (const [id, k] of now) seenNoticed.set(id, k);
}

$("#shareDm").onchange = (e) => {
  shareDm = e.target.checked;
  refreshRollBars();
  localStorage.setItem("shareDm:" + room, shareDm ? "1" : "0");
};
$("#clearFeed").onclick = async () => {
  if (!confirm("Clear the roll feed for everyone?")) return;
  try { await call(`feed/${room}`, { method: "DELETE", pin }); feedKey = ""; pullFeed(); }
  catch (err) { toast("Could not clear the feed: " + err.message); }
};

/* ---------- header ---------- */
$("#code").textContent = room;
$("#copyLink").onclick = async () => {
  const link = `${location.origin}/play.html?room=${room}`;
  try { await navigator.clipboard.writeText(link); toast("Player link copied."); }
  catch { prompt("Copy this link for your players:", link); }
};
/* Leaving saves what's pending (waiting a moment at most) and then goes, without any browser pop-ups that
   might be blocked. */
async function leaveTable(where) {
  clearTimeout(timer); timer = null;
  try { await Promise.race([flush(), new Promise((r) => setTimeout(r, 2500))]); } catch { /* we're leaving anyway */ }
  window.removeEventListener("beforeunload", unloadGuard);
  localStorage.removeItem("dmTable");
  location.href = where;
}

$("#leave").textContent = viaAccount ? "All campaigns" : "Leave";
$("#leave").onclick = () => {
  if (viaAccount) { leaveTable("home.html"); return; }
  openDlg(`
    <form>
      <h2>Leave this table?</h2>
      <p style="margin:0 0 .6rem">You can come back later with the table code and your PIN.</p>
      <div class="dlg-actions">
        <button type="button" class="btn" data-close>Stay</button>
        <button type="submit" class="btn primary">Leave</button>
      </div>
    </form>`, () => { dlg.close(); leaveTable("/"); });
};

/* ---------- start ---------- */
(async function start() {
  try {
    const r = await call(`login/${room}`, { method: "POST", body: { pin } });
    state = r.state;
    normalizeState();
    synced = clone(state);   // what the server holds right now (with the same defaults filled in as our own copy)
    renderMap();
    renderSide();
    window.__started = true;   // the page's scripts all loaded and the table is on screen
    locs = mountLocations($("#locRoot"), {
      room, pin, toast, setSync,
      state: () => state,
      changed,
      quick: $("#locQuick"),
      flushFog,
      setLocalMap: (rev, url) => { localMap = { rev, url }; },
      links: (id) => locLinks.get(id) || [],
      jump: jumpToLink,
      panos: { show: (p) => showPanoToPlayers(p), look: (p) => openDmPano(p, { preview: state.pano?.id !== p.id }), deleted: (p) => { if (state.pano?.id === p.id) hidePano(); } },
    });
    await locs.load();
    renderMap();
    library.load();
    mountRoller($("#dice"), {
      onRoll(r) {
        if (shareDm) call(`roll/${room}`, { method: "POST", body: { dm: true, ...r }, pin }).catch(() => {});
      },
    });
    loadPerks();
    $("#feedOn").checked = state.feedOn;
    $("#shareDm").checked = shareDm;
    pullSubs();
    pullFeed();
    setInterval(() => { pullSubs(); pullFeed(); }, 3000);
    setInterval(pollPings, 1500);
    renderMoves();
    renderJoins();
    setInterval(pullSheets, 4000);
    setInterval(pollState, 2000);
    setInterval(pollVersions, 5000);
    announceNoticed(true);
    pullActs();
    setInterval(pullActs, 3000);
    if (VIEW === "combat") enterCombatView();
    if (VIEW === "dice" || VIEW === "tokens") enterModView(VIEW);
    if (VIEW === "party") { setTab("party"); $("#popParty").hidden = true; }   // (this whole screen is the party's)
    relayout();
    const startTab = new URLSearchParams(location.search).get("tab");
    if (VIEW === "full" && startTab && TABS[startTab]) setTab(startTab);
  } catch (err) {
    if (err.status === 401 || err.status === 404) {
      localStorage.removeItem("dmTable");
      location.replace(viaAccount ? "home.html" : "/");
    } else {
      document.body.innerHTML = `<p style="padding:2rem">Could not load the table: ${esc(err.message)}. Refresh to try again.</p>`;
    }
  }
})();


/* ---------- campaign settings: the table's rules, and homebrew waiting for a decision ---------- */
const RULES = [
  ["multiclass", "Players may multiclass", true],
  ["mcPrereq", "Multiclassing needs the ability scores (13 or more in the key abilities of the class they have and the one they take)", true],
  ["homebrew", "Homebrew needs my approval: weapons, shields and foci a player makes (homebrew or magic), races of their own, homebrew feats, and classes or subclasses they type in", false],
];
const ruleOn = (k, dflt) => (state.rules && k in state.rules ? !!state.rules[k] : dflt);
const HB_KIND = { gear: "Weapon or gear", race: "Race of their own", feat: "Homebrew feat", class: "Class or subclass typed in", request: "Asks to multiclass",
  s0item: "Session 0: asks for an item", s0homebrew: "Session 0: asks for a homebrew option", s0story: "Session 0: asks for a backstory tie" };
async function loadHomebrew() {
  const out = [];
  await Promise.all(state.ents.filter((e) => e.type === "pc").map(async (e) => {
    try {
      const ch = (await call(`sheet/${room}/${e.id}`, { pin })).sheet?.char || {};
      for (const x of homebrewItems(ch)) {
        const o = x.obj, det = x.kind === "gear" ? gearSummary(o) : x.kind === "race" ? Object.entries(o.custom || {}).filter(([, n]) => n).map(([k, n]) => `${n > 0 ? "+" : ""}${n} ${k.toUpperCase()}`).join(", ")
          : x.kind === "feat" ? `${o.text || "(no description)"}${[].concat(o.picks?.asi || [])[0] ? ` · +1 ${String([].concat(o.picks.asi)[0]).toUpperCase()}` : ""}` : "Typed in by the player: no features are applied for it.";
        out.push({ pid: e.id, who: e.name, kind: x.kind, key: x.key, label: x.label, st: o.hb ? hbState(o) : ruleOn("homebrew", false) ? "pending" : "approved", note: o.hb?.note || "", det, unstamped: !o.hb, gear: x.kind === "gear" ? o : null, player: e.player || ch.info?.player || "" });
      }
      for (const q of ch.requests || []) {
        if (q.kind === "multiclass") out.push({ pid: e.id, who: e.name, kind: "request", key: `req:${q.id}`, label: `Take ${q.cls}`, st: q.status, note: q.note || "", det: `Without ${prereqText(q.cls) || "the ability scores"}.` });
        else out.push({ pid: e.id, who: e.name, kind: `s0${q.kind}`, key: `req:${q.id}`, label: q.item ? q.item.name : q.kind === "story" ? "A backstory tie" : q.kind === "homebrew" ? "A homebrew option" : "An item",
          st: q.status, note: q.note || "", det: [q.item ? `${[q.item.rarity, q.item.attune ? "requires attunement" : ""].filter(Boolean).join(", ")}${q.item.note ? ` · ${q.item.note.slice(0, 200)}` : ""}` : "", q.text].filter(Boolean).join(" — ") || "(no details)", item: q.item || null });
      }
    } catch {}
  }));
  return out.sort((a, b) => (a.st === "pending" ? 0 : a.st === "changes" ? 1 : 2) - (b.st === "pending" ? 0 : b.st === "changes" ? 1 : 2));
}
/* Record the DM's decision on the player's sheet (approve, veto, or suggest changes with a note). */
/* The homebrew item library (on the DM's account): approved player homebrew goes in, so future players can pick it. */
async function addToHomebrewLib(item, by = "") {
  const camp = (await call(`campdoc/${room}`, { pin }).catch(() => null))?.doc?.campaign?.name || "";
  return call(`hblib/${room}`, { method: "POST", body: { item, by, from: camp.trim() || `Campaign ${room}` }, pin });
}
async function decideHomebrew(pid, key, action, note) {
  for (let tries = 0; tries < 3; tries++) {
    const sh = (await call(`sheet/${room}/${pid}`, { pin })).sheet, ch = sh.char;
    if (key.startsWith("req:")) {
      const q = (ch.requests || []).find((x) => x.id === key.slice(4));
      if (!q) return;
      q.status = action === "approve" ? "approved" : action === "veto" ? "vetoed" : "changes";
      q.note = String(note || "").slice(0, 300);
    } else {
      const x = homebrewItems(ch).find((i) => i.key === key);
      if (!x) return;
      decide(x.obj, action, note);
    }
    try { await call(`sheet/${room}/${pid}`, { method: "PUT", body: { rev: sh.rev, sheet: sh }, pin }); break; }
    catch (err) { if (tries === 2 || !/Changed elsewhere|409/.test(String(err?.message || err))) throw err; }
  }
  sheets.get(pid)?.store?.load?.().catch?.(() => {});   // (the Party tab's copy)
}
async function refreshSettingsBadge() {
  if (document.hidden || !state?.ents) return;
  const waiting = (await loadHomebrew()).filter((x) => x.st === "pending").length + heldItems().length + (state.joinsClosed ? pendingJoins.length : 0);
  $("#settingsBtn").textContent = `${state.stage === "s0" ? "Session 0 · " : ""}${waiting ? `Settings (${waiting})` : "Settings"}`;
  $("#settingsBtn").classList.toggle("primary", !!waiting);
}
setInterval(() => refreshSettingsBadge().catch(() => {}), 20000);
setTimeout(() => refreshSettingsBadge().catch(() => {}), 3000);
$("#settingsBtn").onclick = () => openSettings();
/* Items a character brought that are rarer than the campaign's limit: [{ owner, it }] */
const heldItems = () => Object.entries(state?.inv || {}).flatMap(([owner, list]) => (list || []).filter((it) => it?.held).map((it) => ({ owner, it })));
const CAP_CHOICES = [["", "No limit"], ["common", "Common"], ["uncommon", "Uncommon"], ["rare", "Rare"], ["veryrare", "Very rare"], ["legendary", "Legendary"]];
function openSettings() {
  const hbRow = (x) => `<div class="hbrow" data-pid="${x.pid}" data-key="${esc(x.key)}">
      <div class="hbhead"><b>${esc(x.who)}</b>: ${esc(x.label)} <small>${esc(HB_KIND[x.kind] || "")}</small>
        <span class="hbtag ${x.st}">${{ pending: "Waiting for you", approved: "Approved", vetoed: "Vetoed", changes: "Changes suggested" }[x.st] || x.st}</span></div>
      <p class="hint">${esc(x.det)}</p>
      <textarea data-hbnote rows="2" maxlength="300" placeholder="A note for the player: a reason, or the changes you'd like">${esc(x.note)}</textarea>
      <div class="atkbtns"><button type="button" class="btn small primary" data-hb="approve">Approve</button><button type="button" class="btn small" data-hb="changes">Suggest changes</button><button type="button" class="btn small ghost" data-hb="veto">Veto</button></div>
    </div>`;
  let lastList = [];
  const fill = async (root) => {
    root.querySelector("[data-joinlist]").innerHTML = joinRowsHTML("No one is waiting to join.");
    root.querySelector("[data-joincount]").textContent = pendingJoins.length ? `${pendingJoins.length} waiting` : "";
    const box = root.querySelector("[data-hblist]");
    const list = lastList = await loadHomebrew().catch(() => []);
    const waiting = list.filter((x) => x.st === "pending").length;
    root.querySelector("[data-hbcount]").textContent = waiting ? `${waiting} waiting` : "nothing waiting";
    box.innerHTML = list.length ? list.map(hbRow).join("") : '<p class="empty">No homebrew or requests from your players.</p>';
    const held = heldItems(), hb = root.querySelector("[data-heldlist]");
    hb.innerHTML = held.length ? held.map(({ owner, it }) => `<div class="hbrow" data-owner="${esc(owner)}" data-iid="${esc(it.id)}"><div class="hbhead"><b>${esc(ent(owner)?.name || "Party stash")}</b>: ${esc(it.name)} ${itemMetaHTML(it, { price: false })}<span class="hbtag pending">Waiting for you</span></div>
      <div class="atkbtns"><button type="button" class="btn small primary" data-held="allow">Allow it</button><button type="button" class="btn small danger" data-held="remove">Take it away</button></div></div>`).join("")
      : '<p class="empty">Nothing waiting.</p>';
  };
  openDlg(`
    <form class="setform">
      <h2>Campaign settings</h2>
      <fieldset class="setgroup"><legend>Campaign stage</legend>
        ${state.stage === "s0" ? `<p><b>Session 0.</b> Players can still change anything on their sheets, re-roll ability scores, pick gear from the item library (it stays on their sheets until Session 1), swap to another of their characters, and send you requests for items, homebrew options and backstory ties (below).</p>
          <div class="atkbtns"><button type="button" class="btn primary" data-stage="live">Start Session 1</button></div>
          <p class="hint">Starting Session 1 moves the gear players picked into your Inventory (anything rarer than the limit below waits for you), and closes the library, swapping, re-rolling and new requests. Requests already sent stay here for you to answer.</p>`
        : `<p><b>In play.</b> Players' inventories are yours, and Session 0 requests are closed.</p>
          <div class="atkbtns"><button type="button" class="btn small" data-stage="s0">Back to Session 0</button></div>
          <p class="hint">Back in Session 0, players can pick gear, swap characters, re-roll and send requests again. What's already in your Inventory stays there.</p>`}
      </fieldset>
      <fieldset class="setgroup"><legend>New players <small data-joincount></small></legend>
        <label class="check"><input type="radio" name="joins" value="open" ${state.joinsClosed ? "" : "checked"}> Open: players with accounts can ask to join, and their requests show in the side panel</label>
        <label class="check"><input type="radio" name="joins" value="closed" ${state.joinsClosed ? "checked" : ""}> Closed: the Join requests card goes away. Anyone who still asks waits here for you.</label>
        <label class="check"><input type="checkbox" data-autojoin ${state.autoJoin ? "checked" : ""} ${state.joinsClosed ? "disabled" : ""}> Accept join requests automatically (only while open)</label>
        <ul class="setjoins" data-joinlist></ul>
      </fieldset>
      <fieldset class="setgroup"><legend>Movement</legend>
        <label class="check"><input type="checkbox" data-free ${state.freeExplore ? "checked" : ""}> Free explore: out of combat, players move their own characters without asking you</label>
        <p class="hint">With Free explore off, players ask to move and you approve each move. In combat, players can move only on their turn, and you approve each move. A move that ends on someone, or goes through a trap or an enemy, always waits for you. Free explore is also on the top bar.</p>
        <label class="check"><input type="checkbox" data-autoapprove ${state.autoApprove ? "checked" : ""}> Approve moves automatically when nothing is in the way (in combat, and with Free explore off)</label>
      </fieldset>
      <fieldset class="setgroup"><legend>Rules</legend>
        ${RULES.map(([k, label, dflt]) => `<label class="check"><input type="checkbox" data-rule="${k}" ${ruleOn(k, dflt) ? "checked" : ""}> ${esc(label)}</label>`).join("")}
        <p class="hint">Players see these on their sheets. Multiclassing happens when you level a character up (choose the class gaining the level), or on their sheet with "Add a class".</p>
      </fieldset>
      <fieldset class="setgroup"><legend>Wild magic</legend>
        <label class="cf capsel"><span>Wild Magic sorcerers' surge rules</span><select data-wilded>
          <option value="" ${!state.rules?.wild?.ed ? "selected" : ""}>Each sorcerer's own (a 2024 species means 2024 rules)</option>
          <option value="2014" ${state.rules?.wild?.ed === "2014" ? "selected" : ""}>2014 for everyone: you decide when they roll; a 1 surges</option>
          <option value="2024" ${state.rules?.wild?.ed === "2024" ? "selected" : ""}>2024 for everyone: they roll if they like, once a turn; a 20 surges</option></select></label>
        <label class="check"><input type="checkbox" data-wild14 ${state.rules?.wild?.r14 === "always" ? "checked" : ""}> 2014 rules: always roll the d20 after a spell (instead of asking you each time)</label>
        <p class="hint">After a Wild Magic sorcerer casts a spell with a slot through the app, the check happens by those rules. Under 2014 rules you get a button on the action record; with Tides of Chaos spent you can make them surge outright (2024: their next spell surges by itself). Either way it gives Tides of Chaos back. Tables: ${esc(tablesOf(state).map((t) => t.name).join(", "))}.</p>
        <div class="atkbtns"><button type="button" class="btn small" data-wildtables>Edit the surge tables…</button></div>
      </fieldset>
      <fieldset class="setgroup"><legend>Items players bring</legend>
        <label class="cf capsel"><span>When a character joins, the rarest item they can bring without asking</span><select data-cap>${CAP_CHOICES.map(([k, l]) => `<option value="${k}" ${(state.rules?.itemCap || "") === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <p class="hint">Players can pick anything from the item library while they make a character. Anything rarer than this arrives in their Inventory column waiting for you, and does nothing on their sheet until you allow it.</p>
        <div data-heldlist></div>
      </fieldset>
      <fieldset class="setgroup"><legend>Homebrew and requests <small data-hbcount>…</small></legend>
        <div data-hblist><p class="hint">Loading…</p></div>
      </fieldset>
      <div class="dlg-actions"><button type="button" class="btn" data-close>Close</button></div>
    </form>`, () => dlg.close(), (root) => {
    fill(root);
    root.querySelector("[data-joinlist]").addEventListener("click", onJoinClick);
    root.querySelector("[data-wildtables]").addEventListener("click", () => {
      dlg.close();
      openSurgeTables({ doc: document, tables: state.wild?.tables || [], onSave(tables) { state.wild = { ...(state.wild || {}), tables }; changed(); toast(`Saved ${tables.length} wild magic table${tables.length === 1 ? "" : "s"}.`); } });
    });
    root.addEventListener("change", async (e) => {
      if (e.target.name === "joins") {
        setJoinsClosed(e.target.value === "closed");
        root.querySelector("[data-autojoin]").disabled = !!state.joinsClosed;
        fill(root);
        return;
      }
      if (e.target.matches("[data-autojoin]")) {
        state.autoJoin = e.target.checked;
        changed();
        toast(e.target.checked ? "Join requests are accepted automatically while the campaign is open." : "You accept each join request yourself.");
        updateJoins(pendingJoins);
        return;
      }
      if (e.target.matches("[data-free]")) { setFreeExplore(e.target.checked); return; }
      if (e.target.matches("[data-autoapprove]")) {
        state.autoApprove = e.target.checked;
        changed();
        toast(e.target.checked ? "Moves with nothing in the way are approved automatically." : "You approve each move yourself.");
        updateMoves(pendingMoves);
        return;
      }
      if (e.target.matches("[data-wilded]") || e.target.matches("[data-wild14]")) {
        state.rules = { ...(state.rules || {}), wild: { ed: root.querySelector("[data-wilded]").value, r14: root.querySelector("[data-wild14]").checked ? "always" : "ask" } };
        changed();
        toast("Wild magic rules saved.");
        return;
      }
      if (e.target.matches("[data-cap]")) {
        state.rules = { ...(state.rules || {}), itemCap: e.target.value };
        changed();
        toast(e.target.value ? `Characters joining can bring items up to ${CAP_CHOICES.find((c) => c[0] === e.target.value)[1].toLowerCase()} without asking.` : "No limit on the items characters bring.");
        return;
      }
      const k = e.target.dataset?.rule;
      if (!k) return;
      if (k === "homebrew" && !e.target.checked) {   // turning approvals off: whatever is waiting is allowed
        if (!confirm("Turn off homebrew approval? Anything still waiting (or turned down) is approved, so it works.")) { e.target.checked = true; return; }
        for (const x of (await loadHomebrew()).filter((i) => i.st !== "approved" && i.kind !== "request" && !i.kind.startsWith("s0"))) await decideHomebrew(x.pid, x.key, "approve", "").catch(() => {});
      }
      state.rules = { ...(state.rules || {}), multiclass: ruleOn("multiclass", true), mcPrereq: ruleOn("mcPrereq", true), homebrew: ruleOn("homebrew", false), [k]: e.target.checked };
      changed();
      toast(`${RULES.find((r) => r[0] === k)[1].split(":")[0].split("(")[0].trim()}: ${e.target.checked ? "on" : "off"}.`);
      fill(root); refreshSettingsBadge().catch(() => {});
    });
    root.addEventListener("click", async (e) => {
      const sg = e.target.closest("[data-stage]");
      if (sg) {
        const to = sg.dataset.stage;
        if (to === "live" && !confirm("Start Session 1? The gear your players picked moves into your Inventory, and they can no longer pick gear from the library, swap characters, re-roll ability scores or send new Session 0 requests.")) return;
        if (to === "s0") state.stage = "s0"; else delete state.stage;
        changed();
        if (to === "live") { renderParty(); syncAllGear(); }   // (every player's sheet loads, and the gear they picked comes over as it does)
        toast(to === "live" ? "Session 1 has started." : "Back in Session 0.");
        dlg.close(); openSettings(); refreshSettingsBadge().catch(() => {});
        return;
      }
      const hb = e.target.closest("[data-held]");
      if (hb) {
        const row = hb.closest(".hbrow"), list = state.inv[row.dataset.owner] || [], it = list.find((x) => x.id === row.dataset.iid);
        if (!it) return;
        if (hb.dataset.held === "allow") { delete it.held; toast(`${it.name} allowed.`); }
        else { state.inv[row.dataset.owner] = list.filter((x) => x !== it); toast(`${it.name} taken away.`); }
        changed(); fill(root); refreshSettingsBadge().catch(() => {});
        return;
      }
      const b = e.target.closest("[data-hb]");
      if (!b) return;
      const row = b.closest(".hbrow"), note = row.querySelector("[data-hbnote]").value.trim(), act = b.dataset.hb;
      if (act === "changes" && !note) { toast("Write the changes you'd like in the note first."); row.querySelector("[data-hbnote]").focus(); return; }
      b.disabled = true;
      try {
        const x = lastList.find((i) => i.pid === row.dataset.pid && i.key === row.dataset.key);
        await decideHomebrew(row.dataset.pid, row.dataset.key, act, note);
        if (act === "approve" && x?.item && x.st !== "approved" && ent(row.dataset.pid)) {   // an approved item request: into their Inventory column
          const it = clone(x.item); it.id = uid(); delete it.held; delete it.use;
          (state.inv[row.dataset.pid] ||= []).push(it); changed();
          toast(`Approved: ${it.name} is in ${ent(row.dataset.pid).name}'s inventory.`);
        } else if (act === "approve" && x?.gear && x.st !== "approved") {   // a weapon, shield or focus a player made: into the homebrew library too
          const g = clone(x.gear); delete g.hb; delete g.from; delete g.id;
          const r = await addToHomebrewLib({ name: g.name || "Homebrew item", gear: g, ...(g.note ? { note: g.note } : {}) }, `${x.player ? `${x.player} (${x.who})` : x.who}`).catch(() => null);
          toast(r && !r.already ? `Approved. ${g.name} is in your homebrew library now, for future players to pick.` : "Approved.");
        } else toast(act === "approve" ? "Approved." : act === "veto" ? "Vetoed." : "Sent your suggestions.");
      }
      catch (err) { toast(err.message || "That didn't save."); }
      fill(root); refreshSettingsBadge().catch(() => {});
    });
  });
}

/* ---------- sections that fold, a side panel that hides, a shorter top bar ---------- */
setupDmLayout();
