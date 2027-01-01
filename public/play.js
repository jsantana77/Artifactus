import { itemMetaHTML, priceOf, priceText, coinsText, coinsCp, COIN_CP, noteHTML, overCap, addOwnItem, ITEMS_MAX, payCoins, powersHTML } from "./npcgear.js";
import { logHTML, totalsHTML } from "./combatlog.js";
import { openItemLibrary } from "./itemlib.js";
import { openActionDialog } from "./actions.js";
import { openPanoOverlay } from "./panoview.js";
import { pcFromSheet, parseBonus } from "./actionrules.js";
import { call, esc, TYPES, MapView, uid, pingColor, PING_TTL, getAccount } from "./common.js";
import { openPopout } from "./popout.js";
import { splitPop, openTab } from "./popmenu.js";
import { mountRoller, rand } from "./dice.js";
import { SheetStore, mountBook, mountNotes } from "./sheet.js";
import { mountChar, charOf } from "./charsheet.js";
import { gearSummary, syncGearFromItems, gearAttack, weaponOf, acOf } from "./gear.js";
import { effAbilities } from "./races.js";
import { whoText, totalLevel } from "./multiclass.js";
import { passiveOf } from "./subeffects.js";
import { engagedIds } from "./engage.js";
import { placeArea } from "./aoeui.js";
import { ridersFor } from "./riders.js";
import { Library } from "./library.js";
import { CAMPAIGN_FIELDS, SESSION_FIELDS, prettyDate } from "./campaign.js";
import { seaShows, shipHTML, seaRequest } from "./seaplay.js";

const popDocs = new Set();   // the pages of any pop-out windows (the map, the sheet) that are open
// Looks in this page first, then in the pop-out windows, so every control keeps working wherever it is.
const $ = (s) => {
  const here = document.querySelector(s);
  if (here) return here;
  for (const d of popDocs) { const f = d.querySelector(s); if (f) return f; }
  return null;
};
const qsa = (s) => [document, ...popDocs].flatMap((d) => [...d.querySelectorAll(s)]);
// True only when nothing is on screen: this page is hidden and so is every pop-out window.
const pageHidden = () => document.hidden && [...popDocs].every((d) => d.hidden);
const params = new URLSearchParams(location.search);
const room = (params.get("room") || "").toUpperCase();
if (!room) { location.replace("/"); throw new Error("No table"); }
/* A tab of its own (from the ▾ beside "Map on 2nd screen" or "Sheet on 2nd screen"): ?view=map is just the map, ?view=sheet just the
   sheet and panels. Each is a whole player page, so it loads and saves by itself and stays live. */
const PVIEW = ["map", "sheet"].includes(params.get("view")) ? params.get("view") : "";
if (PVIEW) document.body.dataset.pview = PVIEW;
$("#pcode").textContent = room;

const EMPTY_MAP = "Waiting for the DM to show the map…";
const TITLES = { ship: "Ship", party: "Party", init: "Initiative", goals: "Goals", camp: "Campaign", inv: "Items", shop: "Shop", char: "Character sheet", spells: "Spells", notes: "Notes", dice: "Dice" };
const PANES = { ship: "sheetBody", party: "sheetBody", init: "sheetBody", goals: "sheetBody", camp: "campBody", inv: "sheetBody", shop: "sheetBody", char: "charBody", spells: "spellBody", notes: "noteBody", dice: "diceBody" };

let st = null, rev = "", ft = 0, pt = 0, feed = null, sheet = null, sheetKey = "", initMsg = "";
let mod = parseInt(localStorage.getItem("mod:" + room)) || 0;

/* ---------- who am I: logging in to a character ---------- */
const LKEY = "login:" + room;
const WKEY = "watch:" + room;
let session = JSON.parse(localStorage.getItem(LKEY) || "null");   // { pid, name, token }: the character being played now
let me = session?.pid || "";
const LSKEY = "logins:" + room;   // every character this browser plays in this campaign
let sessions = (() => { try { return JSON.parse(localStorage.getItem(LSKEY) || "[]"); } catch { return []; } })();
if (session && !sessions.some((s) => s.pid === session.pid)) sessions.push(session);
const keepSession = (s) => { const i = sessions.findIndex((x) => x.pid === s.pid); if (i >= 0) sessions[i] = { ...sessions[i], ...s }; else sessions.push(s); localStorage.setItem(LSKEY, JSON.stringify(sessions)); };
const dropSession = (pid) => { sessions = sessions.filter((x) => x.pid !== pid); localStorage.setItem(LSKEY, JSON.stringify(sessions)); };
let loginNote = "";
let inviteChar = params.get("c") || "";
const account = getAccount();   // signed in with an account? Then characters from its library log in without a PIN
const auth = () => (session?.viaAccount && account ? { acct: account.token } : { token: session?.token || undefined });

function saveSession(s) {
  if (s) keepSession(s);
  session = s;
  me = s?.pid || "";
  if (s) localStorage.setItem(LKEY, JSON.stringify(s)); else localStorage.removeItem(LKEY);
  sheetKey = "";
  storePid = "";
  pendingMove = null; moveSel = null; mapMode = null;
  mv.setTapMode(null);
  updateWho();
  if (st) { render(); renderSheet(true); }
}

function logout(note) {
  loginNote = note || "";
  if (session) dropSession(session.pid);
  const next = sessions[0];
  if (next) { saveSession(next); mapMsg(`${note ? note + " " : ""}You're playing ${next.name} now.`); return; }   // another of their characters carries on
  saveSession(null);
  sessionStorage.removeItem(WKEY);
  openLogin();
}

/* Several characters in one campaign: a list to switch between, add to, or log out of. */
function openSwitcher() {
  if (!sessions.length) { openLogin(); return; }
  syncAccountChars();
  loginDlg.innerHTML = `<h2>Your characters here</h2>
    <ul class="chars" id="whoList">${sessions.map((s) => { const here = st?.ents.some((e) => e.id === s.pid); return `
      <li class="whorow"><button class="btn charbtn ${s.pid === me ? "on" : ""}" type="button" data-play="${s.pid}" ${s.pid === me ? 'aria-current="true"' : ""}><span>${esc(s.name)}</span><small>${s.pid === me ? "playing now" : here ? "switch to" : "not on this map"}</small></button>
        <button class="btn small ghost" type="button" data-drop="${s.pid}" title="Log out of ${esc(s.name)} on this device">Log out</button></li>`; }).join("")}</ul>
    <p class="hint">In combat, when it's one of your characters' turns, you switch to them by themselves.</p>
    <div class="dlg-actions"><button class="btn" type="button" data-addchar>Add another character</button><button class="btn ghost" type="button" data-closewho>Close</button></div>`;
  if (!loginDlg.open) loginDlg.showModal();
}
function switchTo(pid) {
  const s = sessions.find((x) => x.pid === pid);
  if (s && pid !== me) saveSession(s);
}
/* An account that plays several characters here brings them all. */
let accountSynced = false;
async function syncAccountChars() {
  if (!account || accountSynced) return;
  accountSynced = true;
  try {
    const r = await call(`playerlogin/${room}`, { method: "POST", body: {}, acct: account.token });
    for (const ch of r.chars || [{ pid: r.pid, name: r.name }]) if (!sessions.some((x) => x.pid === ch.pid)) keepSession({ pid: ch.pid, name: ch.name, token: null, viaAccount: true });
    updateWho();
  } catch { accountSynced = false; }
}

function updateWho() {
  $("#whoBtn").textContent = session ? `${session.name}${sessions.length > 1 ? ` (${sessions.length})` : ""}` : "Log in";
  $("#whoBtn").title = sessions.length > 1 ? "Switch between your characters" : "";
}

const loginDlg = $("#loginDlg");
function openLogin(preselect) {
  if (!st) return;
  const pcs = st.ents.filter((e) => e.type === "pc");
  const pick = (preselect || inviteChar) && pcs.find((p) => p.id === (preselect || inviteChar));
  inviteChar = "";
  loginDlg.innerHTML = `
    <h2>Who are you playing?</h2>
    <p class="msg" id="loginMsg" role="alert">${esc(loginNote)}</p>
    ${account ? `<p class="hint" style="margin:0 0 .7rem">Signed in as <b>${esc(account.name)}</b>. To play one of your own characters, <a href="home.html">ask to join this campaign from your home page</a>.</p>` : ""}
    ${pcs.length ? `<ul class="chars" id="charList">${pcs.map((p) => `
      <li>${p.acct
        ? `<button class="btn charbtn" type="button" disabled><span>${esc(p.name)}</span><small>Played by ${esc(p.player || "a player")}</small></button>`
        : sessions.some((s) => s.pid === p.id) ? `<button class="btn charbtn" type="button" data-play="${p.id}"><span>${esc(p.name)}</span><small>yours: switch to</small></button>`
        : `<button class="btn charbtn" type="button" data-pid="${p.id}"><span>${esc(p.name)}</span><small>${p.locked ? "PIN" : "Open"}</small></button>`}</li>`).join("")}</ul>`
      : '<p class="empty">Your DM hasn\'t added any player characters yet.</p>'}
    <form id="pinForm" hidden>
      <div class="field"><label for="pinIn">PIN for <b id="pinName"></b></label>
        <input id="pinIn" type="password" inputmode="numeric" autocomplete="off" maxlength="12"></div>
      <div class="row">
        <button class="btn primary" type="submit">Log in</button>
        <button class="btn" type="button" id="pinBack">Back</button>
      </div>
    </form>
    <div class="dlg-actions"><button class="btn ghost" type="button" id="watchBtn">Just watching</button></div>`;
  loginNote = "";
  if (!loginDlg.open) loginDlg.showModal();
  if (pick) choose(pick.id);
}

let chosen = "";
function choose(pid) {
  const p = st.ents.find((e) => e.id === pid);
  if (!p) return;
  chosen = pid;
  if (!p.locked) { submitLogin(""); return; }
  $("#charList").hidden = true;
  $("#pinForm").hidden = false;
  $("#pinName").textContent = p.name;
  $("#loginMsg").textContent = "";
  $("#pinIn").value = "";
  $("#pinIn").focus();
}

async function submitLogin(pin) {
  try {
    const r = await call(`playerlogin/${room}`, { method: "POST", body: { pid: chosen, pin } });
    loginDlg.close();
    sessionStorage.removeItem(WKEY);
    saveSession({ pid: r.pid, name: r.name, token: r.token });
  } catch (err) {
    if ($("#pinForm").hidden) {            // an "open" character turned out to need a PIN
      $("#charList").hidden = true;
      $("#pinForm").hidden = false;
      $("#pinName").textContent = st.ents.find((e) => e.id === chosen)?.name || "";
      $("#pinIn").focus();
    }
    $("#loginMsg").textContent = err.message;
  }
}

loginDlg.addEventListener("click", (e) => {
  const pl = e.target.closest("[data-play]"), dr = e.target.closest("[data-drop]");
  if (pl) { loginDlg.close(); switchTo(pl.dataset.play); return; }
  if (dr) { const pid = dr.dataset.drop; dropSession(pid); if (pid === me) { const next = sessions[0]; saveSession(next || null); if (!next) { openLogin(); return; } } updateWho(); openSwitcher(); return; }
  if (e.target.closest("[data-addchar]")) { openLogin(); return; }
  if (e.target.closest("[data-closewho]")) { loginDlg.close(); return; }
  const c = e.target.closest("[data-pid]");
  if (c) choose(c.dataset.pid);
  else if (e.target.id === "pinBack") { $("#pinForm").hidden = true; $("#charList").hidden = false; $("#loginMsg").textContent = ""; }
  else if (e.target.id === "watchBtn") { sessionStorage.setItem(WKEY, "1"); loginDlg.close(); }
});
loginDlg.addEventListener("submit", (e) => { e.preventDefault(); submitLogin($("#pinIn").value); });
loginDlg.addEventListener("cancel", () => sessionStorage.setItem(WKEY, "1"));
$("#whoBtn").onclick = () => { if (session) openSwitcher(); else openLogin(); };

/* Ask for a login once the character list arrives, unless they chose to just watch. */
let accountTry = null;
async function maybeAskLogin() {
  if (session || sessionStorage.getItem(WKEY) === "1" || loginDlg.open) return;
  // Signed in with an account that plays here: go straight in as that character.
  if (account && !accountTry) {
    accountTry = (async () => {
      try {
        const r = await call(`playerlogin/${room}`, { method: "POST", body: {}, acct: account.token });
        for (const ch of r.chars || []) keepSession({ pid: ch.pid, name: ch.name, token: null, viaAccount: true });
        accountSynced = true;
        saveSession({ pid: r.pid, name: r.name, token: null, viaAccount: true });
        return true;
      } catch { setTimeout(() => { accountTry = null; }, 10000); return false; }   // try again in a bit: the DM may approve while you wait
    })();
  }
  if (accountTry && (await accountTry)) return;
  if (session || loginDlg.open) return;
  if (st.ents.some((e) => e.type === "pc")) openLogin();
}

/* ---------- map ---------- */
const mv = new MapView($("#map"), {
  interactive: false,
  emptyText: EMPTY_MAP,
  onTap: (x, y, mode) => onMapTap(x, y, mode),
  onRoute: (info) => onRoute(info),
  imgUrl: (e) => (e.img ? `/api/img/${room}/${e.imgAs || e.id}?v=${e.img}` : null),   // (a cursed character in another form: that form's picture)
});

// Every roll goes to the DM; the DM decides whether the other players see the feed.
function postRoll(r) {
  call(`roll/${room}`, { method: "POST", body: { pid: me || undefined, ...r }, ...auth() }).catch(() => {});
}
mountRoller($("#roller"), { onRoll: postRoll });

function setDockHeight() {
  document.documentElement.style.setProperty("--dockh", $("#dock").offsetHeight + "px");
}
setDockHeight();
window.addEventListener("resize", setDockHeight);

/* ---------- pings and move requests ---------- */
let pings = [];              // { id, x, y, label, color, expires }
let mapMode = null;          // "ping" | "move" | null: what the next tap on the map does
let moveSel = null;          // a spot picked but not yet sent
let pendingMove = null;      // a request the DM hasn't answered yet: { t, x, y, path?, sent }
let allowance = null;        // how far this character can move right now, from the server: { normal, dash }
let routeLast = null;        // the route being traced, as the map last reported it
let dashing = false, lastHint = "";
let lastPing = 0, mapMsgTimer = null;

function mapMsg(text, ms = 4500) {
  $("#mapMsg").textContent = text;
  clearTimeout(mapMsgTimer);
  if (text && ms) mapMsgTimer = setTimeout(() => { $("#mapMsg").textContent = ""; }, ms);
}

/* May this player move right now? In combat, on their turn. Out of combat, any time: with Free explore on the move goes straight
   through; with it off, the DM approves it. */
/* ---------- the combat log: in the Initiative panel, and a line over the map as things happen ---------- */
let logPick = "", pastFights = null, seenLog = null, tickTimer = null, pastFor = null, pastLoading = false;
async function loadPastFights() {
  try { pastFights = (await call(`clogs/${room}`)).list || []; } catch { pastFights = pastFights || []; }
  if (sheet === "init") renderSheet(true);
}
function tickLog() {   // (after each poll: anything new in the log shows briefly over the map)
  const list = st?.clog || [], last = list.at(-1)?.id || "";
  if (seenLog === null) { seenLog = last; return; }   // (not what was already there when the page opened)
  if (last === seenLog) return;
  const i = list.findIndex((e) => e.id === seenLog), fresh = list.slice(i + 1).filter((e) => e.k === "act" || e.k === "hp" || e.k === "roll" || e.k === "note");
  seenLog = last;
  if (!fresh.length) return;
  if (sheet !== "init") $('[data-sheet="init"]')?.classList.add("hasnew");
  const t = $("#logTicker");
  t.innerHTML = logHTML(fresh.slice(-3));
  t.hidden = false;
  clearTimeout(tickTimer);
  tickTimer = setTimeout(() => { t.hidden = true; }, 7000);
}
$("#logTicker").addEventListener("click", () => { $("#logTicker").hidden = true; });
$("#sheetBody").addEventListener("change", (e) => { if (e.target.matches("[data-logpick]")) { logPick = e.target.value; renderSheet(true); } });

function moveState() {
  if (!me) return { ok: false, why: "Log in to move your character." };
  if (!(st.mapOn && st.mapRev)) return { ok: false, why: "" };
  const I = st.init;
  if (I.on) return I.turnId === me ? { ok: true } : { ok: false, why: "You can move on your turn." };
  return { ok: true };
}
const freeMove = () => !!st?.freeExplore && !st?.init?.on;   // (no one needs to approve it)
const sentText = () => (freeMove() ? "Moving…" : "Sent. Waiting for your DM to approve.");

function refreshOverlays() {
  const now = Date.now();
  pings = pings.filter((p) => p.expires > now);
  const mine = st?.ents.find((e) => e.id === me);
  const color = pingColor(me || "x");
  const moves = [];
  if (pendingMove) moves.push({ x: pendingMove.x, y: pendingMove.y, fromX: mine?.x, fromY: mine?.y, color, label: freeMove() ? "Moving…" : "Waiting for your DM…", path: pendingMove.path || null });
  else if (moveSel) moves.push({ x: moveSel.x, y: moveSel.y, fromX: mine?.x, fromY: mine?.y, color, label: "Move here?" });
  mv.setOverlays({ pings: pings.map(({ expires, ...p }) => p), moves });
}
setInterval(refreshOverlays, 1000);

function addPing(p, life) {
  pings = pings.filter((x) => x.id !== p.id);
  pings.push({ ...p, expires: Date.now() + life });
  refreshOverlays();
}

function setMapMode(mode) {
  mapMode = mapMode === mode ? null : mode;
  if (mapMode !== "move") { moveSel = null; stopRoute(); }
  mv.setTapMode(mapMode === "ping" ? "ping" : null);   // a move is traced along the grid, not tapped
  if (mapMode !== "measure" && mv.measuring) mv.setMeasure(false);
  if (mapMode === "measure") { mv.setMeasure(true); mapMsg(""); }
  updateMapUI();
}

/* ----- tracing a move along the grid ----- */
const WHY = { edge: "That's past the edge of the grid.", off: "That's off the map.", shape: "You can't go there. It's outside the open area.", fog: "That square is hidden by fog.", enemy: "An enemy is in the way.", max: "That's all the movement you have." };
const sameCell = (e, cell) => { const q = mv.cellOf(e.x, e.y); return !!q && q.c === cell.c && q.r === cell.r; };
// A square you can walk into: on the map, in the open area, not under fog, and without an enemy standing in it.
const canEnter = (c, r) => mv.cellProblem(c, r) || (st.ents.some((e) => e.type === "enemy" && !e.down && sameCell(e, { c, r })) ? "enemy" : null);

function stopRoute() {
  mv.clearRoute();
  routeLast = null; allowance = null; dashing = false; lastHint = "";
}

/* Start tracing from the character's own square. Resolves to true (tracing), false (no grid here, so tap a spot instead)
   or null (couldn't start). */
async function startRoute() {
  const mine = st.ents.find((e) => e.id === me);
  const here = mine && mv.cellOf(mine.x, mine.y);
  if (!here) return false;
  try {
    allowance = await call(`moveinfo/${room}/${me}`, { ...auth() });
  } catch (err) {
    if (err.status === 401) { logout("Your login changed, so please sign in again."); return null; }
    mapMsg(err.message || "Couldn't check your movement. Try again.");
    return null;
  }
  const a = allowance.normal;
  mv.setRoute({ start: here, max: a.limited ? a.maxSteps : 150, canEnter, color: pingColor(me) });
  return true;
}

function onRoute(info) {
  routeLast = info;
  if (info && info.steps > 0 && /^Press /.test($("#mapMsg").textContent)) mapMsg("");   // they've got the idea
  if (info && info.hint !== lastHint) {
    lastHint = info.hint;
    if (info.hint) mapMsg(WHY[info.hint] || "", 2500);
  }
  updateMoveBar();
}

function updateMoveBar() {
  const tracing = !!mv.route;
  $("#moveBar").hidden = !(tracing || moveSel);
  for (const id of ["moveUndo", "moveClear", "moveDash"]) $("#" + id).hidden = !tracing;
  if (!tracing) { $("#moveInfo").textContent = "Move here?"; $("#moveInfo").classList.remove("warn"); $("#moveSend").disabled = false; return; }
  const a = allowance?.[dashing ? "dash" : "normal"];
  const feet = routeLast?.feet ?? 0;
  $("#moveInfo").textContent = a?.limited ? `${feet} of ${a.left} ft` : `${feet} ft`;
  $("#moveInfo").classList.toggle("warn", !!a?.limited && feet >= a.left && a.left > 0);
  $("#moveSend").disabled = !(routeLast && routeLast.steps >= 1);
  $("#moveUndo").disabled = $("#moveClear").disabled = !(routeLast && routeLast.steps >= 1);
  $("#moveDash").hidden = !(a?.limited && allowance.normal.speed > 0);
  $("#moveDis").hidden = !st?.init?.on;
  $("#moveDash").setAttribute("aria-pressed", dashing);
}

function onMapTap(x, y, mode) {
  if (!st) return;
  if (mode === "ping") {
    if (!mv.isRevealed(x, y)) { mapMsg("You can't see that area yet."); return; }
    if (Date.now() - lastPing < 1200) { mapMsg("Wait a moment before pinging again."); return; }
    lastPing = Date.now();
    const id = uid();
    addPing({ id, x, y, label: session?.name || "You", color: pingColor(me || "x") }, PING_TTL);
    call(`ping/${room}`, { method: "POST", body: { x, y, pid: me || undefined, id }, ...auth() }).catch(() => {});
    setMapMode(null);
  } else if (mode === "move") {
    const ms = moveState();
    if (!ms.ok) { mapMsg(ms.why); setMapMode(null); return; }
    if (!mv.isRevealed(x, y)) { mapMsg("That area is hidden by fog. Pick a spot you can see."); return; }
    if (!mv.inShape(x, y)) { mapMsg("You can't go there. Pick a spot inside the open area."); return; }
    moveSel = mv.snapPoint(x, y);
    updateMapUI();
  }
}

function updateMapUI() {
  const showMap = !!(st && st.mapOn && st.mapRev);
  $("#mapFloat").hidden = !showMap;
  if (!showMap) { mapMode = null; moveSel = null; stopRoute(); mv.setTapMode(null); if (mv.measuring) mv.setMeasure(false); return; }
  const ms = moveState();
  if (mapMode === "move" && !ms.ok) { mapMode = null; moveSel = null; stopRoute(); mv.setTapMode(null); }
  if (mv.route) {   // if the DM moved the token, the route no longer starts where it should
    const mine = st.ents.find((e) => e.id === me), here = mine && mv.cellOf(mine.x, mine.y), r0 = mv.route.cells[0];
    if (!here || here.c !== r0.c || here.r !== r0.r) { mapMode = null; stopRoute(); mv.setTapMode(null); mapMsg("Your token moved, so start your move again."); }
  }
  $("#pingBtn").setAttribute("aria-pressed", mapMode === "ping");
  $("#measureBtn").setAttribute("aria-pressed", mapMode === "measure");
  const mb = $("#moveBtn");
  mb.hidden = !me;
  mb.disabled = !ms.ok && !pendingMove;
  mb.setAttribute("aria-pressed", mapMode === "move");
  mb.textContent = pendingMove ? "Cancel move" : "Move";
  $("#moveReason").textContent = me && !ms.ok && !pendingMove ? ms.why : "";
  updateMoveBar();
  if (!$("#mapMsg").textContent) {
    if (mapMode === "ping") mapMsg("Tap the map to ping a spot.", 0);
    else if (mapMode === "move" && mv.route && !(routeLast && routeLast.steps)) mapMsg("Press your token and drag along the grid to trace your path. Tapping a square works too.", 0);
    else if (mapMode === "move" && !moveSel && !mv.route) mapMsg("Tap where you want to go.", 0);
  } else if ((!mapMode && /^(Tap |Press )/.test($("#mapMsg").textContent)) || (mv.route && routeLast?.steps && /^Press /.test($("#mapMsg").textContent))) mapMsg("");
  refreshOverlays();
}

$("#pingBtn").onclick = () => { mapMsg(""); setMapMode("ping"); };
$("#measureBtn").onclick = () => setMapMode("measure");   // (a ruler on your own screen: see common.js)
$("#moveBtn").onclick = async () => {
  if (pendingMove) {
    pendingMove = null;
    call(`move/${room}/${me}`, { method: "DELETE", ...auth() }).catch(() => {});
    mapMsg("Move cancelled.");
    updateMapUI();
    return;
  }
  mapMsg("");
  if (mapMode === "move") { setMapMode(null); return; }
  mapMode = "move";
  if (mv.measuring) mv.setMeasure(false);   // (one thing at a time on the map)
  mv.setTapMode(null);
  const traced = await startRoute();
  if (traced === null) { mapMode = null; updateMapUI(); return; }
  if (traced === false) mv.setTapMode("move");   // no grid to trace on: tap a spot, as before
  updateMapUI();
};
$("#moveUndo").onclick = () => mv.routeUndo();
$("#moveClear").onclick = () => mv.routeReset();
$("#moveDash").onclick = () => {
  if (!allowance) return;
  dashing = !dashing;
  const a = allowance[dashing ? "dash" : "normal"];
  mv.routeSetMax(a.limited ? a.maxSteps : 150);
  updateMoveBar();
};
$("#moveCancel").onclick = () => { moveSel = null; setMapMode(null); mapMsg(""); };
$("#moveSend").onclick = async () => {
  if (mv.route) {   // a traced route
    const info = mv.routeInfo();
    if (!info || info.steps < 1) return;
    const end = info.cells[info.cells.length - 1];
    const other = st.ents.find((e) => e.id !== me && e.type !== "object" && sameCell(e, end));
    if (other) { mapMsg(`${other.name} is standing there. Pick an empty square to stop on.`); return; }
    const path = info.points.map((p) => [p.x, p.y]);
    try {
      const r = await call(`move/${room}`, { method: "POST", body: { id: me, path, dash: dashing || undefined, disengage: disengaging || undefined }, ...auth() });
      disengaging = false; $("#moveDis").setAttribute("aria-pressed", "false");
      pendingMove = { t: r.t, x: path[path.length - 1][0], y: path[path.length - 1][1], path, sent: Date.now() };
      mapMode = null;
      stopRoute();
      mv.setTapMode(null);
      mapMsg(sentText(), 6000);
    } catch (err) {
      if (err.status === 401) { logout("Your login changed, so please sign in again."); return; }
      mapMsg(err.message);
    }
    updateMapUI();
    return;
  }
  if (!moveSel) return;
  const spot = moveSel;
  try {
    const r = await call(`move/${room}`, { method: "POST", body: { id: me, x: spot.x, y: spot.y, disengage: disengaging || undefined }, ...auth() });
    disengaging = false; $("#moveDis").setAttribute("aria-pressed", "false");
    pendingMove = { t: r.t, x: spot.x, y: spot.y, sent: Date.now() };
    moveSel = null;
    mapMode = null;
    mv.setTapMode(null);
    mapMsg(sentText(), 6000);
  } catch (err) {
    if (err.status === 401) { logout("Your login changed, so please sign in again."); return; }
    mapMsg(err.message);
  }
  updateMapUI();
};

/* The DM answers through the table state. */
function checkMoveAnswer() {
  const res = st.moveResults?.[me];
  if (pendingMove && res && res.req === pendingMove.t) {
    mapMsg(res.ok ? (freeMove() ? "Moved." : "Your DM approved the move.") : "Your DM denied the move.", 6000);
    pendingMove = null;
  }
  if (pendingMove && Date.now() - pendingMove.sent > 10 * 60 * 1000) pendingMove = null;
}

function render() {
  const I = st.init;
  const showMap = st.mapOn && st.mapRev;
  const lp = st.locId ? "/" + st.locId : "";   // saved locations have their own map and fog files
  if (showMap) mv.setMap(`${st.locId || ""}:${st.mapRev}`, `/api/map/${room}${lp}?v=${st.mapRev}`, undefined, st.mapKind);
  else mv.setMap(null, null, EMPTY_MAP);
  const fog = st.fog || { on: false, rev: 0 };
  mv.setFog(showMap && fog.on, `${st.locId || ""}:${fog.rev}`, fog.rev ? `/api/fog/${room}${lp}?v=${fog.rev}` : null);
  mv.update({ ents: st.ents, grid: st.grid, turnId: I.on ? I.turnId : null });
  engagedNow = I.on ? engagedIds(st.ents.filter((e) => e.type !== "object"), { size: st.grid?.size, mapW: st.mapW, mapH: st.mapH }, (e) => Number(e.reach) || 5) : new Set();
  applyEngaged();

  if (me && !st.ents.some((e) => e.id === me && e.type === "pc")) { saveSession(null); return; }
  const turn = I.on ? st.ents.find((e) => e.id === I.turnId) : null;
  const banner = $("#banner");
  banner.classList.toggle("me", !!turn && turn.id === me);
  banner.textContent = !I.on ? st.locName || "" : turn ? (turn.id === me ? "Your turn" : `Round ${I.round} · ${turn.name}`) : `Round ${I.round}`;
  const over = $("#popBanner");
  if (over) { over.textContent = banner.textContent; over.classList.toggle("me", banner.classList.contains("me")); over.hidden = !banner.textContent; }
  renderFeed();
  seaDock();
  renderSheet(false);
  charUI?.refresh();
  checkMoveAnswer();
  updateMapUI();
}

function renderFeed() {
  const wrap = $("#feedWrap");
  if (!feed) { wrap.hidden = true; return; }
  wrap.hidden = false;
  $("#feedList").innerHTML = feed.length
    ? feed.map((r) => `<li class="${r.dm ? "dmroll" : ""}">
        <span><span class="who">${esc(r.who)}</span><span class="lab">${esc(r.label)}</span></span>
        <b class="tot ${r.nat === 20 ? "crit" : r.nat === 1 ? "fumble" : ""}">${r.total}</b>
        <span class="det">${esc(r.detail)}</span>
      </li>`).join("")
    : '<li class="empty" style="display:block">No rolls yet.</li>';
}

/* ---------- sheet panels ---------- */
const hp = (e) => (e.type === "pc" && e.hp != null ? `${e.hp}${e.maxHp != null ? "/" + e.maxHp : ""} HP` : "");
const loginPrompt = (what) => `<p class="empty">Log in to your character to ${what}.</p><button class="btn primary" data-act="login" type="button">Log in</button>`;

function itemList(items) {
  if (!items || !items.length) return '<p class="empty">Nothing here yet.</p>';
  return `<ul class="pitems">${items.map((it) => {
    const meta = itemMetaHTML(it);
    return `<li><span><b>${esc(it.name)}</b>${meta ? `<span class="imeta">${meta}</span>` : ""}${it.held ? '<small class="iheldtag">Waiting for your DM to allow it</small>' : ""}${noteHTML(it.note)}${powersHTML(it)}</span><span>×${it.qty}</span></li>`;
  }).join("")}</ul>`;
}

/* ---------- shops the DM has opened: what's for sale, and asking to buy it ---------- */
const BUYKEY = "buys:" + room;
const pendingBuys = new Map((() => { try { return JSON.parse(sessionStorage.getItem(BUYKEY) || "[]"); } catch { return []; } })());   // "shop:item" -> { key, qty, t, pid }
const savePending = () => { try { sessionStorage.setItem(BUYKEY, JSON.stringify([...pendingBuys])); } catch {} };
let saleSeen = null;   // the newest answer from the DM already shown
function shopHTML() {
  const shops = st.shopView || [];
  if (!shops.length) return '<p class="empty">No shop is open right now.</p>';
  const coins = me && store?.loaded ? charOf(store.view).coins : null;
  const head = !me ? loginPrompt("buy things") : coins ? `<p class="shopcoins">Your coins: <b>${esc(coinsText(coins))}</b></p>` : "";
  return head + shops.map((sh) => `<section class="shop" data-shop="${esc(sh.id)}"><h3 class="shophead">${esc(sh.name)}</h3>
    ${sh.items.length ? `<ul class="shopitems">${sh.items.map((it) => {
      const p = priceOf(it), pend = pendingBuys.get(`${sh.id}:${it.id}`);
      const short = !!(p && coins && coinsCp(coins) < p.n * COIN_CP[p.coin]);
      const meta = itemMetaHTML(it, { price: false });
      return `<li data-item="${esc(it.id)}">
        <div class="sitop"><b>${esc(it.name)}</b><span class="siprice">${p ? esc(priceText(p.n, p.coin)) + (Number(it.qty) > 1 ? " each" : "") : "Ask"}</span></div>
        ${meta || Number(it.qty) > 1 ? `<div class="simeta">${meta}${Number(it.qty) > 1 ? ` <small>${Number(it.qty)} available</small>` : ""}</div>` : ""}
        ${noteHTML(it.note, { cls: "sidesc", tag: "p", max: 280 })}
        ${!me ? "" : pend && pend.pid === me ? `<p class="sipend">You asked to buy ${pend.qty > 1 ? `${pend.qty} of ` : ""}this. Waiting for your DM… <button class="btn small ghost" type="button" data-bcancel>Cancel</button></p>`
          : `<div class="sibuy">${Number(it.qty) > 1 ? `<label class="cf"><span>How many</span><input type="number" min="1" max="${Number(it.qty)}" value="1" data-bqty inputmode="numeric"></label>` : ""}<button class="btn small primary" type="button" data-buy>Ask to buy</button>${short ? '<small class="sishort">That costs more than you have.</small>' : ""}</div>`}
      </li>`;
    }).join("")}</ul>` : '<p class="empty">Nothing for sale right now.</p>'}
  </section>`).join("");
}
let shopStoreBusy = false;
function loadShopStore() {
  if (shopStoreBusy) return;
  shopStoreBusy = true;
  bindStore();
  Promise.resolve(store?.load?.()).catch(() => {}).finally(() => { shopStoreBusy = false; if (sheet === "shop" && store?.loaded) renderSheet(true); });
}
/* After each update: show the Shop button while a shop is open, and the DM's answers to what this player asked for. */
function syncShop() {
  if (!st) return;
  const open = (st.shopView || []).length > 0;
  const btn = $("#shopBtn");
  if (btn) btn.hidden = !open;
  if (!open && sheet === "shop") { sheet = null; mapMsg("The shop has closed."); renderSheet(true); }
  const sales = Array.isArray(st.sales) ? st.sales : [];
  if (saleSeen === null) saleSeen = Number(sessionStorage.getItem("saleSeen:" + room)) || sales.reduce((m, s) => Math.max(m, s.t || 0), 0);   // (don't replay old news on a fresh page)
  let news = false, gotCoins = false;
  for (const s of sales) {
    if (s.key) for (const [k, p] of pendingBuys) if (p.key === s.key && (s.t || 0) >= (p.t || 0)) { pendingBuys.delete(k); news = true; }
    if (s.pid !== me || (s.t || 0) <= saleSeen) continue;
    saleSeen = s.t;
    mapMsg(s.text, 8000);
    news = true;
    if (s.ok) gotCoins = true;
  }
  for (const [k, p] of pendingBuys) if (Date.now() - (p.t || 0) > 20 * 60000) { pendingBuys.delete(k); news = true; }   // (an old request the DM never answered)
  try { sessionStorage.setItem("saleSeen:" + room, String(saleSeen || 0)); } catch {}
  if (news) savePending();
  if (gotCoins && store?.loaded) Promise.resolve(store.load()).catch(() => {}).finally(() => { if (sheet === "shop") renderSheet(true); });   // (the coins on their sheet changed)
  if (news && sheet === "shop") renderSheet(true);
  if (sheet === "shop" && me && !store?.loaded) loadShopStore();
}

/* Spells and notes live in a per-character sheet saved on the server. */
const library = new Library(room);
let store = null, storePid = "", charUI = null, pendingHp = null;

/* HP lives on the DM's token. A change is sent to the DM, who applies it; until the new value
   comes back we show what the player just entered. */
const hpOpts = {
  get() {
    const e = st?.ents.find((x) => x.id === me);
    let hp = e?.hp ?? null, maxHp = e?.maxHp ?? null;
    if (hp == null && maxHp == null && store?.loaded) { const cb = charOf(store.view).combat; hp = cb.hp ?? null; maxHp = cb.maxHp ?? null; }   // (the token has none yet: the sheet's own)
    if (pendingHp) {
      const done = e && e.hp === pendingHp.hp && (pendingHp.maxHp == null || e.maxHp === pendingHp.maxHp);
      if (done || Date.now() - pendingHp.t > 12000) pendingHp = null;
      else { hp = pendingHp.hp; if (pendingHp.maxHp != null) maxHp = pendingHp.maxHp; }
    }
    return { hp, maxHp, pending: !!pendingHp };
  },
  async set(hp, maxHp) {
    if (maxHp == null && store?.loaded && st?.ents.find((x) => x.id === me)?.maxHp == null) maxHp = charOf(store.view).combat.maxHp ?? null;   // (a token with no maximum yet takes the sheet's)
    pendingHp = { hp, maxHp, t: Date.now() };
    store?.mutate((d) => { const cb = charOf(d).combat; cb.hp = hp; if (maxHp != null) cb.maxHp = maxHp; }, { key: "c:hp", delay: 400 });   // (the sheet keeps the same numbers)
    try {
      await call(`hp/${room}`, { method: "POST", body: { id: me, hp, maxHp }, ...auth() });
      return "Sent to your DM.";
    } catch (err) {
      pendingHp = null;
      if (err.status === 401) { logout("Your login changed, so please sign in again."); return ""; }
      return err.message;
    }
  },
};

const myName = () => st?.ents?.find((e) => e.id === me)?.name || "";
function bindStore() {
  if (!me) {
    store = null; storePid = ""; charUI = null;
    $("#charBody").innerHTML = loginPrompt("fill in your character sheet");
    $("#spellBody").innerHTML = loginPrompt("track your spells");
    $("#noteBody").innerHTML = loginPrompt("keep notes");
    return;
  }
  if (storePid === me) return;
  storePid = me;
  store = new SheetStore(room, me, auth());
  store.subscribe(() => { if (store.status === "auth") logout("Your login changed, so please sign in again."); else { queueMicrotask(syncMyGear); queueMicrotask(syncOA); } });   // (gear the DM gave follows once the sheet is loaded)
  for (const [sel, mount, opts] of [
    ["#charBody", mountChar, { hp: hpOpts, onRoll: sheetRoll, onUse: (a) => useAction("attack", a), rules: () => st?.rules || {},
      stage: () => (st ? (st.stage === "s0" ? "s0" : "live") : ""), pickItem: pickRequestItem, name: myName,
      portrait: { async load() { const r = await fetch(`/api/portrait/${room}/${me}`, { cache: "no-store" }); return r.ok ? r.blob() : null; },
        save: (blob) => call(`portrait/${room}/${me}`, { method: "PUT", body: blob, ...auth() }), remove: () => call(`portrait/${room}/${me}`, { method: "DELETE", ...auth() }) },
      equipment: { status: () => ({ campaign: "this campaign", s0: st?.stage === "s0" }), openLibrary: openGearLibrary } }],
    ["#spellBody", mountBook, { canEdit: true, library, onCast: (sp) => useAction("spell", sp, sp.race ? { dc: sp.dc, atk: sp.atk, spellMod: sp.mod, free: sp.free, noSlots: !sp.free } : {}) }],   // (a racial spell: its own ability and uses)
    ["#noteBody", mountNotes, { canEdit: true, name: myName }],
  ]) {
    const host = $(sel);
    host.innerHTML = "";
    const inner = document.createElement("div");
    host.appendChild(inner);
    const api = mount(inner, store, opts);
    if (mount === mountChar) charUI = api;
  }
  store.load();
  library.load();
}
setInterval(() => {
  if (!pageHidden() && store && ["char", "spells", "notes"].includes(sheet)) store.load();
}, 5000);

function renderSheet(force) {
  if (!sheet && panelPinned()) sheet = me ? "char" : "init";   // with the map or the sheet on another screen, a panel is always showing
  const box = $("#sheet");
  qsa("[data-sheet]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.sheet === sheet));
  if (!sheet) { box.hidden = true; return; }
  box.hidden = false;
  $("#sheetTitle").textContent = TITLES[sheet];
  for (const id of ["sheetBody", "campBody", "charBody", "spellBody", "noteBody", "diceBody"]) $("#" + id).hidden = id !== PANES[sheet];
  box.classList.toggle("tall", ["char", "spells", "notes", "camp", "ship"].includes(sheet));
  if (!st) return;
  if (sheet === "dice") return;
  if (sheet === "camp") { loadCamp(); return; }
  if (sheet === "char" || sheet === "spells" || sheet === "notes") { bindStore(); return; }

  const pcs = st.ents.filter((e) => e.type === "pc");
  const key = sheet + JSON.stringify(
    sheet === "ship" ? [st.sea, me, seaUI.msg, pcs.map((e) => [e.id, e.name])]
    : sheet === "party" ? [partyAt, pcs.map((e) => [e.id, e.name, e.hp, e.maxHp, e.down]), me]
    : sheet === "init" ? [st.init, st.ents.map((e) => [e.id, e.name, e.hp, e.maxHp, e.down]), me, initMsg, (st.clog || []).length, (st.clog || []).at(-1)?.id, logPick, pastFights?.length]
    : sheet === "goals" ? st.objectives || []
    : sheet === "shop" ? [st.shopView || [], me, [...pendingBuys.entries()], me && store?.loaded ? charOf(store.view).coins : null]
    : [st.inv, pcs.map((p) => [p.id, p.name]), me]);
  if (!force && key === sheetKey) return;
  // Don't wipe what the player is typing.
  const active = $("#sheetBody").ownerDocument.activeElement;
  if (!force && $("#sheetBody").contains(active) && active.matches("input,select")) return;
  sheetKey = key;

  const body = $("#sheetBody");
  if (sheet === "ship") {
    body.innerHTML = shipHTML(st.sea, me, { ...seaUI, names: Object.fromEntries(pcs.map((e) => [e.id, e.name])) }, loginPrompt);
  } else if (sheet === "party") {
    if (Date.now() - partyAt > 10000) loadParty();
    body.innerHTML = partyHTML(pcs);
  } else if (sheet === "init") {
    const I = st.init;
    const byId = new Map(st.ents.map((e) => [e.id, e]));
    const rows = I.list.map((it) => {
      const e = byId.get(it.id);
      if (!e) return "";
      return `<li class="prow ${I.on && I.turnId === e.id ? "turn" : ""} ${e.down ? "down" : ""}">
        <span class="dot" style="--c:${TYPES[e.type].color}"></span>
        <span class="pn">${esc(e.name)}</span><span class="pv">${hp(e)}</span><b>${it.init ?? ""}</b></li>`;
    }).join("");
    const mine = I.list.find((i) => i.id === me);
    const send = me
      ? `<div class="initbox">
          <div class="row">
            <div class="field"><label for="modIn">Initiative modifier</label><input id="modIn" type="number" inputmode="numeric" value="${mod}"></div>
            <button class="btn primary" type="button" data-act="roll">Roll d20</button>
          </div>
          <div class="row">
            <div class="field"><label for="initIn">Or enter your roll</label><input id="initIn" type="number" inputmode="numeric"></div>
            <button class="btn" type="button" data-act="send">Send to DM</button>
          </div>
          <p class="msg" role="status">${esc(initMsg || (mine?.init != null ? `Your initiative: ${mine.init}` : ""))}</p>
        </div>`
      : `<div class="initbox">${loginPrompt("send your initiative")}</div>`;
    if (pastFor !== (st.init?.cid || "") && !pastLoading) { pastFor = st.init?.cid || ""; pastLoading = true; loadPastFights().finally(() => { pastLoading = false; }); }   // (a new fight filed the last one away)
    const past = logPick !== "" && pastFights?.[Number(logPick)], list = past ? past.entries : st.clog || [];
    const when = (f) => new Date(f.t0).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    body.innerHTML = send +
      (rows ? (I.on ? "" : '<p class="empty">Combat hasn\'t started yet.</p>') + `<ol>${rows}</ol>` : '<p class="empty">No combat right now.</p>') +
      `<section class="ilog plog" aria-label="Combat log"><div class="ilogbar"><h3>Combat log</h3>
        <select data-logpick aria-label="Which fight"><option value="">${I.on ? "This fight" : "Latest fight"}</option>${(pastFights || []).map((f, i) => `<option value="${i}" ${String(i) === logPick ? "selected" : ""}>${esc(when(f))} · ${f.rounds} round${f.rounds === 1 ? "" : "s"}</option>`).join("")}</select></div>
        <div class="logbody" data-logbody>${logHTML(list, { empty: past ? "Nothing was logged in that fight." : "When a fight starts, every turn, attack and spell shows up here." })}</div>${totalsHTML(list)}</section>`;
    const lb = body.querySelector("[data-logbody]");
    if (lb) lb.scrollTop = lb.scrollHeight;
    $('[data-sheet="init"]')?.classList.remove("hasnew");
    seenLog = (st.clog || []).at(-1)?.id || "";
  } else if (sheet === "goals") {
    const objs = st.objectives || [];
    const group = (status, label) => {
      const list = objs.filter((o) => o.status === status);
      if (!list.length) return "";
      return `<h3 class="goalhead">${label}</h3>${list.map((o) => `
        <article class="obj ${o.status}">
          <h4>${esc(o.title)}</h4>
          ${o.note ? `<p class="onote">${esc(o.note)}</p>` : ""}
          ${o.steps.length ? `<ul class="steps">${o.steps.map((s) => `<li class="${s.done ? "done" : ""}"><span aria-hidden="true">${s.done ? "✓" : "○"}</span> ${esc(s.text)}<span class="sr"> (${s.done ? "done" : "not done"})</span></li>`).join("")}</ul>` : ""}
        </article>`).join("")}`;
    };
    body.innerHTML = objs.length ? group("active", "Active") + group("done", "Completed") + group("failed", "Failed")
      : '<p class="empty">Your DM hasn\'t shared any goals yet.</p>';
  } else if (sheet === "shop") {
    if (me && !store?.loaded) loadShopStore();   // (their coins)
    body.innerHTML = shopHTML();
  } else {
    body.innerHTML = (me ? itemList(st.inv[me]) : loginPrompt("see your items")) +
      `<p class="plabel">Party stash</p>` + itemList(st.inv.stash);
  }
}

/* Campaign details the DM chose to share. Fetched when the panel opens, and again if the DM changes them. */
let camp = null, campLoaded = -1;
async function loadCamp(force) {
  if (!st) return;
  const want = st.campRev || 0;
  if (!force && camp && campLoaded === want) return;
  if (!camp) $("#campBody").innerHTML = '<p class="empty">Loading…</p>';
  try {
    camp = await call(`campaign/${room}`);
    campLoaded = want;
    renderCamp();
  } catch {
    if (!camp) $("#campBody").innerHTML = '<p class="empty">Could not load the campaign. Try again in a moment.</p>';
  }
}

function renderCamp() {
  const fields = camp.campaign.fields;
  const blocks = CAMPAIGN_FIELDS.filter((f) => fields[f.key])
    .map((f) => `<article class="cdoc"><h4>${esc(f.label)}</h4><p>${esc(fields[f.key])}</p></article>`).join("");
  const sessions = [...camp.sessions].sort((a, b) => b.number - a.number).map((s, i) => `
    <details class="csess" ${i === 0 ? "open" : ""}>
      <summary>Session ${s.number}${s.title ? ": " + esc(s.title) : ""}${s.date ? `<small>${esc(prettyDate(s.date))}</small>` : ""}</summary>
      ${SESSION_FIELDS.filter((f) => s.fields[f.key]).map((f) => `<article class="cdoc"><h4>${esc(f.label)}</h4><p>${esc(s.fields[f.key])}</p></article>`).join("")}
    </details>`).join("");
  $("#campBody").innerHTML = (blocks || sessions)
    ? `${camp.campaign.name ? `<h3 class="campname">${esc(camp.campaign.name)}</h3>` : ""}${blocks}${sessions ? `<h3 class="goalhead">Session log</h3>${sessions}` : ""}`
    : '<p class="empty">Your DM hasn\'t shared any campaign details yet.</p>';
}

async function sendInit(value, note) {
  let ok = true;
  try {
    await call(`initiative/${room}`, { method: "POST", body: { id: me, init: value }, ...auth() });
    initMsg = note;
  } catch (err) {
    if (err.status === 401) { logout("Your login changed, so please sign in again."); return false; }
    initMsg = err.message;
    ok = false;
  }
  renderSheet(true);
  return ok;
}

/* Rolls made by tapping the character sheet: everyone's DM sees them in the roll feed, and an
   initiative roll also goes straight into the DM's initiative list. */
async function sheetRoll(r) {
  postRoll(r);
  if (r.kind === "initiative") {
    const ok = await sendInit(r.total, `You rolled ${r.detail} = ${r.total}. Sent to the DM.`);
    return ok ? "Sent to your DM's initiative list." : "Couldn't send that to your DM's initiative list.";
  }
  return undefined;
}

$("#sheet").addEventListener("click", (e) => {
  if (e.target.closest('[data-act="login"]')) openLogin();
});
$("#sheetBody").addEventListener("input", (e) => {
  if (e.target.id === "modIn") {
    mod = parseInt(e.target.value) || 0;
    localStorage.setItem("mod:" + room, mod);
  }
});
$("#sheetBody").addEventListener("click", async (e) => {
  if (sheet !== "shop") return;
  const li = e.target.closest("[data-item]"), sh = e.target.closest("[data-shop]");
  if (!li || !sh || !me) return;
  const k = `${sh.dataset.shop}:${li.dataset.item}`;
  const buy = e.target.closest("[data-buy]");
  if (buy) {
    buy.disabled = true;
    const qty = Math.max(1, Math.round(Number(li.querySelector("[data-bqty]")?.value) || 1));
    try {
      const r = await call(`buy/${room}`, { method: "POST", body: { id: me, shop: sh.dataset.shop, item: li.dataset.item, qty }, ...auth() });
      pendingBuys.set(k, { key: r.key, qty, t: r.t, pid: me });
      savePending();
      mapMsg("Asked your DM. Their answer will show up here.");
    } catch (err) {
      if (err.status === 401) logout("Please log in again to buy things.");
      else mapMsg(err.message || "That didn't go through. Try again.", 6000);
    }
    renderSheet(true);
    return;
  }
  if (e.target.closest("[data-bcancel]")) {
    const p = pendingBuys.get(k);
    if (p) call(`buy/${room}/${p.key}`, { method: "DELETE", ...auth() }).catch(() => {});
    pendingBuys.delete(k);
    savePending();
    renderSheet(true);
  }
});
/* ---------- ships and the sea (seaplay.js): the Ship button shows once the DM has a ship for the party, or a voyage ---------- */
const seaUI = { msg: "", target: "" };
function seaDock() {
  let btn = $('[data-sheet="ship"]');
  const show = seaShows(st?.sea);
  if (!btn && show) {
    btn = document.createElement("button");
    Object.assign(btn, { className: "btn", type: "button", textContent: "Ship" });
    btn.dataset.sheet = "ship";
    $("#dock").insertBefore(btn, $('[data-sheet="party"]'));
    btn.addEventListener("click", () => { sheet = sheet === "ship" && !panelPinned() ? null : "ship"; seaUI.msg = ""; if (st) renderSheet(true); });
  }
  if (btn) btn.hidden = !show;
  if (!show && sheet === "ship") sheet = null;
}
async function seaSend(body) {
  try {
    const r = await call(`sea/${room}`, { method: "POST", body: { pid: me, ...body }, ...auth() });
    if (st) st.sea = r.sea;
    seaUI.msg = r.msg || "";
  } catch (err) {
    if (err.status === 401) { logout("Please log in again."); return; }
    seaUI.msg = err.message || "That didn't go through.";
  }
  renderSheet(true);
}
$("#sheetBody").addEventListener("click", (e) => {
  if (sheet !== "ship") return;
  const b = e.target.closest("[data-sea]");
  if (!b || !me) return;
  const req = seaRequest(b, seaUI);
  if (req) seaSend(req);
});
$("#sheetBody").addEventListener("change", (e) => {
  if (sheet !== "ship") return;
  if (e.target.matches("[data-seatarget]")) seaUI.target = e.target.value;
  if (e.target.matches("[data-seaprof]")) { const m = st?.sea?.stations?.[me]; if (m) seaSend({ do: "station", ship: m.ship, st: m.st, prof: e.target.checked }); }
});
$("#sheetBody").addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (!b || !me) return;
  if (b.dataset.act === "roll") {
    const d = rand(20);
    const total = d + mod;
    const m = mod ? (mod > 0 ? ` + ${mod}` : ` − ${Math.abs(mod)}`) : "";
    sendInit(total, `You rolled ${d}${m} = ${total}. Sent to the DM.`);
    postRoll({ label: "Initiative", total, detail: `d20 [${d}]${m}`, nat: d === 20 || d === 1 ? d : null });
  } else if (b.dataset.act === "send") {
    const v = parseInt($("#initIn").value);
    if (!Number.isFinite(v)) { initMsg = "Enter a number first."; renderSheet(true); return; }
    sendInit(v, `Sent ${v} to the DM.`);
  }
});

document.querySelectorAll("[data-sheet]").forEach((b) =>
  b.addEventListener("click", () => {
    sheet = sheet === b.dataset.sheet && !panelPinned() ? null : b.dataset.sheet;   // can't close the last panel when it fills a window
    initMsg = "";
    if (st) renderSheet(true);
  }));
$("#sheetClose").onclick = () => { if (panelPinned()) return; sheet = null; if (st) renderSheet(true); };
/* ---------- the map on a second screen ---------- */
let popCtl = null, popBusy = false, mapPopDoc = null;
let sheetCtl = null, sheetBusy = false, sheetPopDoc = null, sheetBefore = null;
const panelPinned = () => !!(popCtl || sheetCtl) || PVIEW === "sheet";   // a window (or tab) that is all panels can't have its panel closed
const mapWrap = document.getElementById("mapWrap");
const pview = document.querySelector(".pview");
if (window.matchMedia?.("(min-width: 900px)").matches) { $("#popBtn").hidden = false; $("#popSheetBtn").hidden = false; }   // pointless on a phone

async function popOutMap() {
  if (popCtl) { popCtl.focus(); return; }
  if (popBusy) return;
  popBusy = true;
  try {
    const ctl = await openPopout({ el: mapWrap, name: `dmtable-play-${room}`, title: `Map · ${room}`, onClose: onPopClosed });
    if (!ctl) { mapMsg("The map window didn't open. Allow pop-ups for this site, then try again.", 7000); return; }
    popCtl = ctl;
    mapPopDoc = ctl.doc;
    popDocs.add(mapPopDoc);
    const over = document.createElement("div");   // whose turn it is, over the map
    over.id = "popBanner"; over.className = "popbanner"; over.hidden = true;
    mapWrap.appendChild(over);
    pview.classList.add("split");
    mapPopBtn.busy("Show map window");
    mv.watchSize(ctl.win);
    if (st) { render(); renderSheet(true); } else renderSheet(true);
    mv.fit();
  } finally { popBusy = false; }
}

function onPopClosed() {
  popCtl = null;
  popDocs.delete(mapPopDoc);
  mapPopDoc = null;
  document.getElementById("popBanner")?.remove();
  pview.classList.remove("split");
  mapPopBtn.busy("");
  mv.watchSize(window);
  mv.fit();
  if (st) renderSheet(true);
}


/* ---------- the sheet on a second screen ---------- */
// The whole panel area (initiative, goals, campaign, items, sheet, spells, notes, dice) and its buttons move together.
const sheetHolder = document.createElement("div");
sheetHolder.className = "sheetholder";
sheetHolder.hidden = true;
sheetHolder.innerHTML = `<span>Your sheet is open in its own window.</span>
  <button class="btn small" type="button" data-act="fit">Fit map</button>
  <button class="btn small primary" type="button" data-act="show">Show it</button>
  <button class="btn small" type="button" data-act="back">Bring it back here</button>`;
pview.appendChild(sheetHolder);

async function popOutSheet() {
  if (sheetCtl) { sheetCtl.focus(); return; }
  if (sheetBusy) return;
  sheetBusy = true;
  try {
    const box = $("#sheet"), dock = $("#dock");
    const wrap = document.createElement("div");
    wrap.className = "sheetwin";
    box.before(wrap);
    wrap.append(box, dock);
    const ctl = await openPopout({ el: wrap, name: `dmtable-sheet-${room}`, title: `Sheet · ${room}`, width: 860, height: 940, onClose: () => onSheetClosed(wrap, box, dock) });
    if (!ctl) {
      wrap.replaceWith(box, dock);
      mapMsg("The sheet window didn't open. Allow pop-ups for this site, then try again.", 7000);
      return;
    }
    sheetCtl = ctl;
    sheetPopDoc = ctl.doc;
    popDocs.add(sheetPopDoc);
    sheetBefore = sheet;
    sheetHolder.hidden = false;
    pview.classList.add("sheetaway");
    sheetPopBtn.busy("Show sheet window");
    renderSheet(true);   // a panel is always showing over there
    mv.fit();
  } finally { sheetBusy = false; }
}

function onSheetClosed(wrap, box, dock) {
  popDocs.delete(sheetPopDoc);
  sheetPopDoc = null;
  sheetCtl = null;
  wrap.replaceWith(box, dock);
  sheetHolder.hidden = true;
  pview.classList.remove("sheetaway");
  sheetPopBtn.busy("");
  if (!popCtl) sheet = sheetBefore;   // back to how it was: the map on its own, unless a panel was open
  setDockHeight();
  if (st) renderSheet(true);
  mv.fit();
}
/* …or as tabs in this browser */
const ptab = (v) => { if (!openTab(`play.html?room=${encodeURIComponent(room)}${v ? `&view=${v}` : ""}`, `dmtable-ptab-${v || "full"}-${room}`)) mapMsg("The tab didn't open. Allow pop-ups for this site, then try again.", 7000); };
const mapPopBtn = splitPop($("#popBtn"), { what: "the map", labels: { window: "Map on 2nd screen", tab: "Map in a new tab" },
  titles: { window: "Open the map in its own window so you can put it on a second screen", tab: "Open the map as a tab in this browser" }, onWindow: popOutMap, onTab: () => ptab("map"),
  more: [{ label: "Your sheet and panels", hint: "Initiative, goals, items, sheet, spells, notes and dice", run: () => ptab("sheet") }, { label: "Everything", hint: "The whole page", run: () => ptab("") }] });
const sheetPopBtn = splitPop($("#popSheetBtn"), { what: "your sheet", labels: { window: "Sheet on 2nd screen", tab: "Sheet in a new tab" },
  titles: { window: "Open your sheet, spells, notes and dice in their own window so you can put them on a second screen", tab: "Open your sheet, spells, notes and dice as a tab in this browser" }, onWindow: popOutSheet, onTab: () => ptab("sheet"),
  more: [{ label: "The map", run: () => ptab("map") }, { label: "Everything", hint: "The whole page", run: () => ptab("") }] });
if (PVIEW === "sheet") pview.classList.add("split");   // (just the panels: the map is in another tab)
sheetHolder.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (b?.dataset.act === "show") sheetCtl?.focus();
  else if (b?.dataset.act === "back") sheetCtl?.close();
  else if (b?.dataset.act === "fit") mv.fit();
});

$("#fitBtn").onclick = () => mv.fit();
updateWho();

/* ---------- polling ---------- */
let timer;
const schedule = () => { clearTimeout(timer); timer = setTimeout(poll, 2000); };

/* ---------- weapons, shields and foci the DM gives this character appear on their sheet ---------- */
/* Session 0: picking gear from the item library (it stays on the sheet until the DM starts Session 1), and attaching an item to a request. */
function openGearLibrary() {
  if (st?.stage !== "s0") { mapMsg("Session 1 has started: your DM keeps your inventory now."); return; }
  openItemLibrary({ doc: document, room, who: "char",
    onAdd(item, { pay }) {
      if (!store) throw new Error("Log in as your character first.");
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
      const late = overCap(item, st?.rules?.itemCap) ? " It's rarer than this campaign allows, so it waits for your DM when Session 1 starts." : "";
      return `${item.name}${item.qty > 1 ? ` ×${item.qty}` : ""} added to your equipment.${pay && cost ? ` You paid ${priceText(cost, item.coin)}.` : ""}${late}`;
    } });
}
function pickRequestItem(onPick) {
  openItemLibrary({ doc: document, room, who: "char", pick: true, onAdd(item) { onPick(item); return `${item.name} attached.`; } });
}

/* ---------- the Party tab: everyone's character at a glance (what a party would know about each other) ---------- */
let partyData = null, partyAt = 0, partyBusy = false;
async function loadParty() {
  if (partyBusy) return;
  partyBusy = true;
  try { partyData = (await call(`party/${room}`)).pcs || []; partyAt = Date.now(); renderSheet(true); }
  catch { partyAt = Date.now() - 5000; }   // (try again in a few seconds)
  partyBusy = false;
}
const sgn = (n) => (n >= 0 ? `+${n}` : `${n}`);
function partyHTML(pcs) {
  if (!pcs.length) return '<p class="empty">No player characters on the map yet.</p>';
  if (!partyData) return '<p class="empty">Loading the party…</p>';
  const cards = pcs.map((e) => {
    const c = charOf({ char: JSON.parse(JSON.stringify(partyData.find((x) => x.id === e.id)?.char || {})) });
    let ac = c.combat.ac, ab = c.abilities, pp = "";
    try { ac = acOf(c).ac; } catch {}
    try { ab = effAbilities(c); } catch {}
    try { pp = passiveOf(c); } catch {}
    const lvl = (() => { try { return totalLevel(c); } catch { return c.info.level; } })();
    const cls = (() => { try { return whoText(c); } catch { return ""; } })() || c.info.class;
    const line = [c.info.race, cls ? `${cls} ${lvl}` : `Level ${lvl}`, c.info.background].filter(Boolean).join(" · ");
    const hpTxt = e.maxHp != null || e.hp != null ? `${e.hp ?? "?"} / ${e.maxHp ?? "?"}` : c.combat.maxHp != null ? `${c.combat.maxHp}` : "–";
    const gear = (c.gear || []).filter((g) => g.equipped !== false).map((g) => g.name).filter(Boolean);
    const feats = (c.feats || []).map((f) => f.name).filter(Boolean);
    const saves = Object.entries(c.saves || {}).filter(([, v]) => v).map(([k]) => k.toUpperCase());
    return `<article class="pmate ${e.id === me ? "me" : ""} ${e.down ? "down" : ""}">
      ${c.info.portrait ? `<img class="pmpic" src="/api/portrait/${room}/${e.id}?v=${encodeURIComponent(c.info.portrait)}" alt="Portrait of ${esc(e.name)}" loading="lazy">` : ""}
      <h4>${esc(e.name)}${e.id === me ? " <small>(you)</small>" : ""}${e.down ? ' <small class="downtag">down</small>' : ""}</h4>
      ${e.player || c.info.player ? `<p class="hint">Played by ${esc(e.player || c.info.player)}</p>` : ""}
      ${line ? `<p class="pline">${esc(line)}</p>` : ""}
      <div class="pstats"><span><small>AC</small><b>${esc(ac ?? "–")}</b></span><span><small>HP</small><b>${esc(hpTxt)}</b></span><span><small>Speed</small><b>${esc(c.combat.speed || "–")}</b></span>${pp !== "" ? `<span title="Passive Perception"><small>Perception</small><b>${pp}</b></span>` : ""}</div>
      <div class="pabil">${["str", "dex", "con", "int", "wis", "cha"].map((k) => { const v = Number(ab?.[k]) || 10; return `<span><small>${k.toUpperCase()}</small><b>${v}</b><small>${sgn(Math.floor((v - 10) / 2))}</small></span>`; }).join("")}</div>
      ${saves.length ? `<p class="hint">Saving throws: ${esc(saves.join(", "))}</p>` : ""}
      ${gear.length ? `<p class="hint">Gear: ${esc(gear.join(", "))}</p>` : ""}
      ${feats.length ? `<p class="hint">Feats: ${esc(feats.join(", "))}</p>` : ""}
    </article>`;
  }).join("");
  return `<p class="hint">Everyone's character at a glance. Backstories, coins, notes and spells stay private.</p><div class="partygrid">${cards}</div>`;
}
setInterval(() => { if (sheet === "party" && !pageHidden() && Date.now() - partyAt > 15000) loadParty(); }, 5000);

function syncMyGear() {
  if (!store || !store.loaded || !st?.inv) return;
  const items = [...(st.inv[me] || []).filter((x) => !x.held), ...(charOf(store.view).items || []).filter((x) => !overCap(x, st.rules?.itemCap))], probe = JSON.parse(JSON.stringify(charOf(store.view)));   // (their own equipment, until the DM's page moves it into the inventory)
  if (syncGearFromItems(probe, items)) store.mutate((d) => syncGearFromItems(charOf(d), items), { key: "gear-sync", delay: 300 });
}

/* ---------- in combat, play whichever of your characters is up ---------- */
let lastTurnSeen;
function followTurn() {
  const turn = st?.init?.on ? st.init.turnId : null;
  if (turn === lastTurnSeen) return;
  lastTurnSeen = turn;
  if (!turn || turn === me) return;
  const s = sessions.find((x) => x.pid === turn);
  if (s) { saveSession(s); mapMsg(`It's ${s.name}'s turn: you're playing ${s.name} now.`); }
}

/* ---------- moving away without provoking, and taking an opportunity attack ---------- */
let disengaging = false;
let engagedNow = new Set();   // tokens in melee with an enemy (they glow); re-applied as the map adds token elements
const applyEngaged = () => $("#map").querySelectorAll(".tok[data-id]").forEach((el) => el.classList.toggle("engaged", engagedNow.has(el.dataset.id)));
new MutationObserver(applyEngaged).observe($("#map"), { childList: true, subtree: true });
$("#moveDis").onclick = () => { disengaging = !disengaging; $("#moveDis").setAttribute("aria-pressed", String(disengaging)); mapMsg(disengaging ? "Disengaging: enemies won't get opportunity attacks as you move away (it uses your action)." : ""); };
const oaSeen = new Set(JSON.parse(sessionStorage.getItem("oaSeen") || "[]"));
let oaChoices = [];
function syncOA() {
  const box = $("#oaBox");
  const p = (st?.oa || []).find((x) => x.by === me && Date.now() - x.t < 180000 && !oaSeen.has(x.id));
  if (!p) { box.hidden = true; box.innerHTML = ""; return; }
  if (box.dataset.id === p.id && !box.hidden && (box.dataset.full === "1" || !store?.loaded)) return;   // (fill in the weapons once the sheet has loaded)
  const c = store?.loaded ? charOf(store.view) : null, target = st.ents.find((e) => e.id === p.at);
  box.dataset.full = c ? "1" : "";
  oaChoices = c ? [...(c.gear || []).filter((g) => g.kind === "weapon" && weaponOf(g).type !== "ranged").map((g) => { const a = gearAttack(c, g); return { id: g.id, name: a.name, bonus: a.bonusText, damage: a.damage }; }),
    ...(c.attacks || []).filter((a) => String(a.name || "").trim()).map((a) => ({ id: a.id, name: a.name, bonus: a.bonus, damage: a.damage }))] : [];
  box.dataset.id = p.id;
  box.dataset.at = p.at;
  box.innerHTML = `<b>Opportunity attack!</b> <span>${esc(target?.name || p.name)} is leaving your reach. Use your reaction?</span>
    <span class="oabtns">${oaChoices.map((w, i) => `<button type="button" class="btn small primary" data-oai="${i}">${esc(w.name)}</button>`).join("")}<button type="button" class="btn small" data-oano>Let them go</button></span>`;
  box.hidden = false;
}
$("#oaBox").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const box = $("#oaBox");
  oaSeen.add(box.dataset.id);
  sessionStorage.setItem("oaSeen", JSON.stringify([...oaSeen].slice(-50)));
  if (b.dataset.oai !== undefined) { const w = oaChoices[Number(b.dataset.oai)]; if (w) useAction("attack", w, { preselect: [box.dataset.at] }); }
  box.hidden = true;
  syncOA();
});

/* ---------- side by side: the map and a panel next to each other on one screen ---------- */
const splitRoot = document.querySelector(".pview");
const setSplit = (on) => { splitRoot.classList.toggle("sbs", on); $("#splitBtn").setAttribute("aria-pressed", String(on)); try { localStorage.setItem("splitView", on ? "1" : ""); } catch {} };
$("#splitBtn").onclick = () => { const on = !splitRoot.classList.contains("sbs"); setSplit(on); if (on && $("#sheet").hidden) document.querySelector('[data-sheet="char"]')?.click(); };
if (!PVIEW) setSplit((() => { try { return localStorage.getItem("splitView") === "1"; } catch { return false; } })());   // (a map-only or sheet-only tab has no side by side)

/* ---------- the DM's look-around photo ---------- */
/* When the DM shows a 360° photo it opens full screen for everyone. Players can look all around in it (unless the DM has locked the
   view), go back to the map, and come back with the Look around button. If the DM points everyone somewhere new, it glides there. */
let panoOv = null, panoSeen = "";
function openPano(p) {
  panoOv?.close();
  const ov = openPanoOverlay({
    doc: document, title: p.name, dm: false, shared: p,
    load: async () => { const r = await fetch(`/api/pano/${room}/${p.id}?v=${p.rev}`); if (!r.ok) throw new Error("Your DM isn't showing that any more."); return r.blob(); },
  });
  ov.key = `${p.id}:${p.rev}`;
  panoOv = ov;
}
function syncPano() {
  const p = st.pano, btn = $("#panoBtn");
  if (btn) btn.hidden = !p;
  if (!p) { panoOv?.close(); panoOv = null; panoSeen = ""; return; }
  if (panoOv && !panoOv.isClosed() && panoOv.key === `${p.id}:${p.rev}`) { panoOv.applyShared(p); return; }
  const stamp = `${p.id}:${p.rev}:${p.t}`;
  if (panoSeen === stamp) return;   // they went back to the map for this view: leave them be
  panoSeen = stamp;
  openPano(p);
}
$("#panoBtn").onclick = () => { if (st?.pano) openPano(st.pano); };

/* ---------- using an attack or a spell on a target ---------- */
/* The dice are rolled by the server: attacks against the target's armor class, the target's own saving throw against your spell save DC,
   damage, and the spell slot. Numbers float over the tokens as soon as it's done. */
function useAction(kind, item, extra = {}) {
  if (!me || !st) { mapMsg("Sign in as your character first."); return; }
  const sheet = store?.view;
  const pc = sheet ? pcFromSheet(sheet) : null;
  const tokens = st.ents.filter((e) => e.type !== "object").map((e) => ({ id: e.id, name: e.name, type: e.type, hp: e.type === "pc" ? e.hp : null, maxHp: e.type === "pc" ? e.maxHp : null, x: e.x, y: e.y }));
  openActionDialog({
    doc: sheetPopDoc || document,
    actor: { id: me, name: session?.name || "You" },
    kind, ref: item.id, label: item.name || (kind === "attack" ? "Attack" : "Spell"),
    spell: kind === "spell" ? { name: item.name, level: item.level, entry: library?.find(item.name) || null } : null,
    attack: kind === "attack" ? { bonus: parseBonus(item.bonus), damageText: item.damage } : null,
    slots: sheet?.slots || {}, casterLevel: pc?.level, dc: pc?.spellDC, atk: pc?.spellAtk, spellMod: pc?.spellMod,
    tokens, grid: { on: st.grid?.on, size: st.grid?.size, mapW: st.mapW, mapH: st.mapH }, dm: false,
    send: (body) => call(`act/${room}`, { method: "POST", body: { actor: me, ...body }, ...auth() }),
    surge: (body) => call(`surge/${room}`, { method: "POST", body, ...auth() }),   // (wild magic: a 2024 sorcerer's own roll)
    onResult: () => { store?.load?.(); poll(); },
    riders: (() => {
      if (kind !== "attack" || !store?.loaded) return null;
      const ch = charOf(store.view), g = (ch.gear || []).find((x) => x.id === item.id);
      return { available: ridersFor(ch, g ? weaponOf(g) : null), on: item.riders || [], smite: item.smite || 0 };
    })(),
    place: PVIEW === "sheet" ? undefined : (area, done) => {   // (a tab with no map can't place an area: the map tab can)
      const meTok = st.ents.find((e) => e.id === me);
      if (!meTok) { done(null); return; }
      const panel = $("#sheet"), covering = !splitRoot.classList.contains("sbs") && !panel.hidden;   // the open panel steps aside so the map shows
      if (covering) panel.style.visibility = "hidden";
      placeArea({ mv, root: $("#map"), area, actor: meTok, ents: st.ents, grid: { size: st.grid?.size, mapW: st.mapW, mapH: st.mapH }, onDone: (ids) => { panel.style.visibility = ""; done(ids); } });
    },
    ...extra,
  });
}

/* Numbers floating over tokens: a roll, a saving throw, a healing. Anything older than a few seconds is skipped (we just opened the page). */
let fxSeq = 0;
function showFx(list, now) {
  for (const f of list || []) if (now - f.t < 7000) mv.pop(f.token, f.text, f.kind);
}

async function poll() {
  if (pageHidden()) { schedule(); return; }
  try {
    const r = await call(`state/${room}?rev=${rev}&ft=${ft}&pt=${pt}&fx=${fxSeq}`);
    $("#conn").classList.remove("off");
    if (!r.unchanged) {
      const first = !st, stageWas = st?.stage;
      st = r.state; rev = st.rev;
      tickLog();
      if (stageWas !== st.stage) charUI?.redraw?.();
      if (!first && stageWas !== st.stage) { mapMsg(st.stage === "s0" ? "Your DM moved the campaign back to Session 0." : "Session 1 has started!"); }
      feed = r.feed || null;
      ft = feed && feed.length ? feed[0].t : 0;
      const live = r.pings || [];
      pt = live.length ? live[live.length - 1].t : 0;
      for (const p of live) {
        addPing({ id: p.id, x: p.x, y: p.y, label: p.pid && p.pid === me ? (session?.name || p.who) : p.who, color: pingColor(p.pid || p.who) }, PING_TTL - (r.now - p.t));
      }
      render();
      followTurn();
      syncShop();
      syncPano();
      syncMyGear();
      syncOA();
      showFx(r.fx, r.now);
      fxSeq = r.fxSeq ?? fxSeq;
      if (first || !session) maybeAskLogin();
    }
  } catch (err) {
    if (err.status === 404) {
      document.body.innerHTML = '<p style="padding:2rem;font-size:1.1rem">This table no longer exists. Check the code with your DM.</p>';
      return;
    }
    $("#conn").classList.add("off");
  }
  schedule();
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) { clearTimeout(timer); poll(); } });
poll();
window.__started = true;
