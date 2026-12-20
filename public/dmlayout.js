/* The DM screen's layout: sections that fold away, a side panel that can be hidden, and a top bar with fewer buttons.
   A chevron on a section's header hides the rest of that section; what's folded is remembered on this device (each screen keeps
   its own, so a laptop and an iPad can differ). Sections are found by rules and picked up again whenever the page redraws them. */

const STORE = "dmCollapse";
let saved = {};
try { saved = JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch { saved = {}; }
const write = () => { try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch { /* private window: it just won't be remembered */ } };
export const isCollapsed = (key, dflt = false) => (Object.prototype.hasOwnProperty.call(saved, key) ? !!saved[key] : dflt);
export function setCollapsed(key, v) { saved[key] = !!v; write(); }

/* rules: [{ sel, key(el), head(el) (where the button goes: inside the section, or anywhere in root), label(el),
   kind: "body" (fold all but the header) | "col" (a column folds to a narrow strip) | "custom" (onApply does it), onApply(el, folded),
   text: { open, closed } (a worded button instead of a chevron) }] */
export function collapsible(root, rules) {
  if (!root) return { refresh() {}, setAll() {} };
  const doc = root.ownerDocument || document;
  const byKey = (k) => [root, ...root.querySelectorAll("[data-ckey]")].find((x) => x.dataset.ckey === k);
  const matches = (sel) => (sel === ":scope" ? [root] : [...root.querySelectorAll(sel)]);
  const apply = (el, r) => {
    const key = r.key(el), head = key && r.head(el);
    if (!key || !head) return;
    if (el.dataset.ckey !== key) el.dataset.ckey = key;
    const kind = r.kind === "col" ? "cfold-col" : r.kind === "custom" ? "cfold-custom" : "cfold";   // (not "cbody": the character sheet's sections use that)
    if (!el.classList.contains(kind)) el.classList.add(kind);
    if (head !== el && !head.classList.contains("chead") && el.contains(head)) head.classList.add("chead");
    let btn = [...head.querySelectorAll(":scope > [data-ctog]")].find((b) => b.dataset.ctog === key);
    if (!btn) {
      btn = doc.createElement("button");
      btn.type = "button";
      btn.className = r.text ? "btn small ghost ctog worded" : "ctog";
      btn.dataset.ctog = key;
      if (r.text) head.append(btn); else head.prepend(btn);
    }
    const folded = isCollapsed(key, !!r.dflt), label = r.label?.(el) || "this section";
    if (el.classList.contains("is-collapsed") !== folded) el.classList.toggle("is-collapsed", folded);
    const st = folded ? "closed" : "open";   // (compared by a flag: the browser rewrites "&" in innerHTML, which would redraw it forever)
    if (btn.dataset.st !== st) { btn.dataset.st = st; btn.innerHTML = r.text ? (folded ? r.text.closed : r.text.open) : '<span aria-hidden="true">▾</span>'; }
    const exp = String(!folded);
    if (btn.getAttribute("aria-expanded") !== exp) btn.setAttribute("aria-expanded", exp);
    const al = `${folded ? "Show" : "Hide"} ${label}`;
    if (btn.getAttribute("aria-label") !== al) { btn.setAttribute("aria-label", al); btn.title = al; }
    r.onApply?.(el, folded);
  };
  let running = false;
  const run = () => {
    if (running) return;
    running = true;
    try {
      for (const r of rules) for (const el of matches(r.sel)) apply(el, r);
      for (const b of root.querySelectorAll("[data-ctog]")) if (!byKey(b.dataset.ctog)) b.remove();   // (its section is gone)
    } finally { running = false; }
  };
  new MutationObserver(run).observe(root, { childList: true, subtree: true });
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ctog]");
    if (!b || !root.contains(b)) return;
    const el = byKey(b.dataset.ctog);
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();   // (not the section's own click: opening an item, say)
    setCollapsed(b.dataset.ctog, !el.classList.contains("is-collapsed"));
    run();
  }, true);
  run();
  return {
    refresh: run,
    /* fold or open every section matching `sel` */
    setAll(sel, folded) { for (const el of matches(sel)) if (el.dataset.ckey) setCollapsed(el.dataset.ckey, folded); run(); },
  };
}

/* ---------- the DM screen ---------- */
export function setupDmLayout() {
  const $ = (s) => document.querySelector(s);
  const app = $(".app"), side = $(".side");
  const txt = (el, s) => {
    const n = el?.querySelector(s);
    if (!n) return "";
    const c = n.cloneNode(true);
    c.querySelectorAll("[data-ctog], .cbadge, small").forEach((x) => x.remove());   // (not the fold button, a count, or small print)
    return c.textContent.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
  };

  /* The side panel: each card folds; the whole panel can be hidden down to a slim rail. */
  const SIDE_CARDS = ".scol > .card[id]:not(.outstrip)";   // (the cards sit in column boxes: see the side panel in dm.html)
  const sideFold = collapsible(side, [{ sel: SIDE_CARDS, key: (el) => `side:${el.id}`, head: (el) => el.querySelector(":scope > .card-head"), label: (el) => txt(el, "h2") }]);
  const setMin = (min, { focus = false } = {}) => {
    setCollapsed("side:min", min);
    app.classList.toggle("side-min", min);
    $("#sideMin")?.setAttribute("aria-expanded", String(!min));
    if (focus) (min ? $("#sideShow") : $("#sideMin"))?.focus();
  };
  setMin(isCollapsed("side:min"));
  $("#sideMin")?.addEventListener("click", () => setMin(true, { focus: true }));
  $("#sideShow")?.addEventListener("click", () => setMin(false, { focus: true }));
  $("#sideFold")?.addEventListener("click", () => sideFold.setAll(SIDE_CARDS, true));
  $("#sideOpen")?.addEventListener("click", () => sideFold.setAll(SIDE_CARDS, false));
  /* a rail button opens the panel at its card (unfolding it) */
  $(".siderail")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-rail]");
    if (!b) return;
    setCollapsed(`side:${b.dataset.rail}`, false);
    setMin(false);
    sideFold.refresh();
    const card = document.getElementById(b.dataset.rail);
    card?.scrollIntoView({ block: "start", behavior: "smooth" });
    card?.classList.add("flash");
    setTimeout(() => card?.classList.remove("flash"), 1500);
  });
  /* Waiting requests stay visible: a count on the card's header when it's folded, and on the rail when the panel is hidden. */
  const badges = () => {
    let total = 0;
    for (const [card, list] of [["joinCard", "#joinList"], ["moveCard", "#moveList"]]) {
      const n = document.querySelectorAll(`${list} > li:not(.empty)`).length;
      total += n;
      const head = document.getElementById(card)?.querySelector(".card-head");
      let hb = head?.querySelector(".cbadge");
      if (head && !hb) { hb = document.createElement("b"); hb.className = "cbadge"; head.querySelector("h2")?.append(hb); }
      if (hb) { hb.hidden = !n; hb.textContent = n ? String(n) : ""; hb.title = n ? `${n} waiting` : ""; }
      const rb = document.querySelector(`.siderail [data-rail="${card}"] .rb`);
      if (rb) { rb.hidden = !n; rb.textContent = n ? String(n) : ""; }
    }
    const show = $("#sideShow .rb");
    if (show) { show.hidden = !total; show.textContent = total ? String(total) : ""; }
  };
  for (const l of ["#joinList", "#moveList"]) { const el = $(l); if (el) new MutationObserver(badges).observe(el, { childList: true }); }
  badges();

  /* The top bar: the buttons used once a session (player link, second screens, which screen this is, leave) fold away. */
  const top = $(".top"), more = $("#topMore");
  const setTop = (folded) => {
    setCollapsed("top:more", folded);
    top?.classList.toggle("compact", folded);
    if (more) { more.textContent = folded ? "More ▾" : "Less ▴"; more.setAttribute("aria-expanded", String(!folded)); more.title = folded ? "Show the player link, second-screen and other buttons" : "Hide the player link, second-screen and other buttons"; }
  };
  setTop(isCollapsed("top:more"));
  more?.addEventListener("click", () => setTop(!top.classList.contains("compact")));

  /* The Party tab: the at-a-glance table and the character sheets each fold, and so does every player's card. */
  const party = $("#paneParty");
  const partyFold = collapsible(party, [
    { sel: ".pregion[id]", key: (el) => `party:${el.id}`, head: (el) => el.querySelector(":scope > .rhead"), label: (el) => txt(el, ":scope > .rhead h2"),
      onApply: (el, folded) => { if (el.id === "glanceRegion") party.classList.toggle("glance-min", folded); if (el.id === "cardsRegion") party.classList.toggle("cards-min", folded); } },
    { sel: "#party > .pcard[data-pid]", key: (el) => `pcard:${el.dataset.pid}`, head: (el) => el.querySelector(":scope > .pchead"), label: (el) => `${txt(el, ":scope > .pchead h2") || "this character"}'s column`, kind: "col" },
  ]);
  $("#cardsFold")?.addEventListener("click", () => partyFold.setAll("#party > .pcard[data-pid]", true));
  $("#cardsOpen")?.addEventListener("click", () => partyFold.setAll("#party > .pcard[data-pid]", false));

  /* The map's grid and fog tools fold to one row. */
  collapsible($("#paneMap"), [{ sel: ":scope", key: () => "map:tools", head: (el) => el.querySelector(":scope > .maptools"), label: () => "the grid and fog tools", kind: "custom",
    text: { open: "Fewer tools ▴", closed: "Grid & fog tools ▾" }, onApply: (el, folded) => el.classList.toggle("tools-min", folded) }]);

  /* Inventory columns fold to a narrow strip. */
  collapsible($("#board"), [{ sel: ":scope > .col[data-owner]", key: (el) => `inv:${el.dataset.owner}`, head: (el) => el.querySelector(":scope > header"), label: (el) => txt(el, ":scope > header h3"), kind: "col" }]);

  /* Each objective folds to its title. */
  collapsible($("#objList"), [{ sel: ":scope > .obj[data-id]", key: (el) => `obj:${el.dataset.id}`, head: (el) => el.querySelector(":scope > header"), label: (el) => txt(el, ":scope > header h3") }]);

  /* NPCs & Enemies: the list can be hidden (more room for the editor), and each part of the editor folds. */
  collapsible($("#creaRoot"), [
    { sel: ".creabody", key: () => "crea:list", head: () => $("#creaRoot .crea > .camphead"), label: () => "the list", kind: "custom",
      text: { open: "Hide list ◂", closed: "Show list ▸" }, onApply: (el, folded) => el.classList.toggle("list-min", folded) },
    { sel: "fieldset.crea-sec", key: (el) => { const t = txt(el, ":scope > legend").toLowerCase(); return t ? `crea:${t}` : ""; }, head: (el) => el.querySelector(":scope > legend"), label: (el) => txt(el, ":scope > legend") },
  ]);

  /* Campaign: each section (and each of a session's) folds to its title. */
  collapsible($("#campRoot"), [{ sel: ".cfield", key: (el) => { const t = el.querySelector("textarea[id]"); return t ? `camp:${t.id}` : ""; }, head: (el) => el.querySelector(":scope > header"), label: (el) => txt(el, ":scope > header label") }]);
}
