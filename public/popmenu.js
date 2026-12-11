/* Second screens: the map, the combat tracker or a sheet can open in a window of its own (to drag onto another screen), or as a
   tab in this browser, to switch between with the browser's tabs. Every "on a 2nd screen" button gets a ▾ beside it to choose;
   the choice is remembered on this device and the button says what it will do. Each tab is a page of its own (it loads and saves
   by itself), so a tab in the background never holds up the one you're looking at. */
const KEY = "popMode";
export const popMode = () => { try { return localStorage.getItem(KEY) === "tab" ? "tab" : "window"; } catch { return "window"; } };
const subs = new Set();
export function setPopMode(m) {
  try { localStorage.setItem(KEY, m === "tab" ? "tab" : "window"); } catch { /* private mode: this page only */ }
  subs.forEach((f) => f());
}
window.addEventListener("storage", (e) => { if (e.key === KEY) subs.forEach((f) => f()); });   // (changed in another tab)
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* Open a page of this app as a browser tab; the same tab again if it's already open. Returns false if the browser blocked it. */
export function openTab(url, name) {
  const w = window.open(url, name);
  if (!w) return false;
  try { w.focus(); } catch { /* (some browsers won't switch tabs for a page) */ }
  return true;
}

/* btn: the "on a 2nd screen" button. o: { what ("the map"), labels: { window, tab }, titles?: { window, tab }, onWindow(), onTab(),
        more: [{ label, hint, run() }] (other pages to open as tabs) }. Returns { busy(text) }: a label while its window is open. */
export function splitPop(btn, o) {
  const doc = btn.ownerDocument;
  const wrap = doc.createElement("span");
  wrap.className = `splitbtn${btn.classList.contains("topx") ? " topx" : ""}`;
  wrap.id = `${btn.id}Wrap`;
  const more = doc.createElement("button");
  more.type = "button";
  more.className = `${btn.className.replace(/\btopx\b/g, "").trim()} splitmore`;
  more.setAttribute("aria-haspopup", "menu");
  more.setAttribute("aria-expanded", "false");
  more.setAttribute("aria-label", `Open ${o.what} in a window or as a tab`);
  more.title = `Open ${o.what} in a window or as a tab`;
  more.innerHTML = '<span class="smlabel">Open a tab</span><span aria-hidden="true">▾</span>';   // (the words show where the main button is hidden)
  btn.replaceWith(wrap);
  btn.classList.remove("topx");
  wrap.append(btn, more);
  let busyText = "";
  const label = () => {
    const m = popMode();
    btn.textContent = busyText || o.labels[m];
    if (o.titles?.[m]) btn.title = o.titles[m];
    btn.dataset.mode = m;
  };
  subs.add(label);
  label();
  wrap.hidden = btn.hidden;
  new MutationObserver(() => { wrap.hidden = btn.hidden; }).observe(btn, { attributes: true, attributeFilter: ["hidden"] });
  btn.onclick = () => (busyText || popMode() === "window" ? o.onWindow() : o.onTab());   // (with its window open: show that window)

  let menu = null;
  const close = () => {
    menu?.remove();
    menu = null;
    more.setAttribute("aria-expanded", "false");
    doc.removeEventListener("pointerdown", outside, true);
    doc.removeEventListener("keydown", onKey, true);
  };
  const outside = (e) => { if (menu && !menu.contains(e.target) && !more.contains(e.target)) close(); };
  const onKey = (e) => {
    if (!menu) return;
    if (e.key === "Escape") { e.preventDefault(); close(); more.focus(); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {   // (move between the choices)
      const items = [...menu.querySelectorAll("button")], i = items.indexOf(doc.activeElement);
      items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
      e.preventDefault();
    }
  };
  more.onclick = () => {
    if (menu) { close(); return; }
    const m = popMode();
    menu = doc.createElement("div");
    menu.className = "popmenu";
    menu.setAttribute("role", "menu");
    menu.innerHTML = `<p class="pmhead">Open ${esc(o.what)}</p>
      <button type="button" role="menuitemradio" aria-checked="${m === "window"}" data-pm="window"><b>In a window of its own</b><small>Drag it onto your other screen</small></button>
      <button type="button" role="menuitemradio" aria-checked="${m === "tab"}" data-pm="tab"><b>As a tab in this browser</b><small>Switch between tabs at the top of the browser</small></button>
      ${o.more?.length ? `<p class="pmhead">Also as a tab</p>${o.more.map((x, i) => `<button type="button" role="menuitem" data-pmore="${i}"><b>${esc(x.label)}</b>${x.hint ? `<small>${esc(x.hint)}</small>` : ""}</button>`).join("")}` : ""}
      <p class="pmfoot">This device remembers window or tab.</p>`;
    doc.body.appendChild(menu);
    const r = more.getBoundingClientRect(), vw = doc.documentElement.clientWidth, vh = doc.documentElement.clientHeight;
    const w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = `${Math.max(8, Math.min(r.right - w, vw - w - 8))}px`;
    menu.style.top = `${r.bottom + 6 + h > vh - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6}px`;
    menu.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.pm) { setPopMode(b.dataset.pm); close(); (b.dataset.pm === "tab" ? o.onTab : o.onWindow)(); return; }
      if (b.dataset.pmore) { const x = o.more[Number(b.dataset.pmore)]; close(); x?.run(); }
    });
    doc.addEventListener("pointerdown", outside, true);
    doc.addEventListener("keydown", onKey, true);
    more.setAttribute("aria-expanded", "true");
    menu.querySelector(`[data-pm="${m}"]`)?.focus();
  };
  return { busy(text) { busyText = text || ""; label(); } };
}
