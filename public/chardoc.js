/* Documents a player keeps: their character's story with a portrait, and their notes. Each opens as a page of its own, laid
   out for paper, with a "Save as PDF" button (the browser's print window, with "Save as PDF" as the printer). The text is
   real text, so the PDF stays sharp and searchable. Also: shrinking a portrait photo to something that uploads quickly. */

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const paras = (t) => String(t || "").split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join("");
const signed = (n) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

export const PORTRAIT_MAX = 380 * 1024;
/* A photo or drawing, shrunk to at most 1000 pixels on its longest side and saved as a JPEG small enough to upload. */
export async function shrinkPortrait(file) {
  if (!file || !/^image\//.test(file.type || "")) throw new Error("Pick a picture (a JPEG, PNG or WebP).");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("That picture couldn't be read.")); i.src = url; });
    for (const side of [1000, 800, 640, 480]) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);   // (a see-through PNG gets a white background, not black)
      g.drawImage(img, 0, 0, c.width, c.height);
      for (const q of [0.86, 0.75, 0.62]) {
        const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
        if (blob && blob.size <= PORTRAIT_MAX) return blob;
      }
    }
    throw new Error("That picture is too large even when shrunk. Try a smaller one.");
  } finally { URL.revokeObjectURL(url); }
}
export const blobToDataUrl = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });

/* The page around a document: fonts, paper layout, and the bar with Save as PDF (which doesn't print). */
function frame(title, body, extraCss = "") {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Alegreya:ital,wght@0,500;0,700;0,800;1,500&family=Atkinson+Hyperlegible:wght@400;700&display=swap" rel="stylesheet">
<style>
@page{size:letter;margin:0.6in 0.65in}
*{box-sizing:border-box}
html{background:#161b25}
body{margin:0;font-family:"Atkinson Hyperlegible",system-ui,sans-serif;font-size:11pt;line-height:1.5;color:#22201c}
.bar{position:sticky;top:0;z-index:2;display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;padding:.6rem 1rem;background:#202636;color:#e9ebf1;border-bottom:1px solid #3b4760;font-size:15px}
.bar .grow{flex:1}
.bar button{font:inherit;font-weight:700;border-radius:8px;padding:.45rem .9rem;border:1px solid #3b4760;background:#2a3348;color:#e9ebf1;cursor:pointer;min-height:40px}
.bar button.primary{background:#d4aa5c;border-color:#d4aa5c;color:#261b06}
.bar small{color:#98a4bc}
.paper{width:8.5in;max-width:100%;margin:1rem auto 2rem;background:#fff;padding:0.6in 0.65in;box-shadow:0 10px 40px rgba(0,0,0,.45)}
h1,h2,h3{font-family:Alegreya,Georgia,serif;color:#1b1712;margin:0}
h2{font-size:15pt;margin:1.3em 0 .35em;padding-bottom:.15em;border-bottom:1.5px solid #b8914a;break-after:avoid}
h3{font-size:12pt;margin:0 0 .2em;color:#6b4f1d}
p{margin:0 0 .6em}
.mute{color:#6b6458}
.empty{color:#8a8172;font-style:italic}
.foot{margin-top:2em;padding-top:.6em;border-top:1px solid #d9cfbd;color:#8a8172;font-size:8.5pt;display:flex;justify-content:space-between}
@media print{html{background:#fff}.bar{display:none}.paper{width:auto;margin:0;padding:0;box-shadow:none}}
${extraCss}
</style></head><body>
<div class="bar"><b>${esc(title)}</b><span class="grow"></span><small>In the print window, choose “Save as PDF”.</small><button type="button" class="primary" data-print>Save as PDF</button><button type="button" data-closewin>Close</button></div>
<main class="paper">${body}</main>
</body></html>`;
}

/* Open a document in a new window. The window opens straight away (while the click still allows it), then fills in once
   make() has the page ready (it may need to fetch the portrait). Returns the window, or null if the browser blocked it. */
function openDoc(make) {
  const w = window.open("", "_blank");
  if (!w) return null;
  w.document.write('<p style="font-family:system-ui,sans-serif;padding:2rem;color:#555">Preparing the document…</p>');
  Promise.resolve().then(make).then((html) => fillDoc(w, html)).catch((err) => { try { w.document.body.textContent = `The document couldn't be made: ${err?.message || err}`; } catch { /* closed */ } });
  return w;
}
function fillDoc(w, html) {
  if (w.closed) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
  const d = w.document;
  d.querySelector("[data-print]").addEventListener("click", async () => {
    try { await d.fonts?.ready; } catch { /* print anyway */ }
    await Promise.all([...d.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))));
    w.focus();
    w.print();
  });
  d.querySelector("[data-closewin]").addEventListener("click", () => w.close());
  return w;
}

/* ---------- the character document ----------
   who: { name, level, race, classes, background, alignment, player }, c: the sheet's character, portrait: a data: URL or "",
   facts: { abilities: {str..cha}, ac, maxHp, speed, prof, passive, feats: [names], gear: [names] } */
const LOOK_LABELS = [["age", "Age"], ["height", "Height"], ["weight", "Weight"], ["eyes", "Eyes"], ["hair", "Hair"], ["skin", "Skin"]];
const ABIL_SHORT = [["str", "STR"], ["dex", "DEX"], ["con", "CON"], ["int", "INT"], ["wis", "WIS"], ["cha", "CHA"]];
export function characterDocHTML({ who, c, portrait = "", facts = null }) {
  const t = c.text || {}, look = c.look || {};
  const sub = [who.level ? `Level ${who.level}` : "", who.race, who.classes].filter((x) => String(x || "").trim()).join(" ");
  const sub2 = [who.background, who.alignment].filter((x) => String(x || "").trim()).join(" · ");
  const looks = LOOK_LABELS.filter(([k]) => String(look[k] || "").trim()).map(([k, l]) => `<div><span>${l}</span><b>${esc(look[k])}</b></div>`).join("");
  const pers = [["traits", "Personality"], ["ideals", "Ideals"], ["bonds", "Bonds"], ["flaws", "Flaws"]].filter(([k]) => String(t[k] || "").trim())
    .map(([k, l]) => `<div class="pbox"><h3>${l}</h3>${paras(t[k])}</div>`).join("");
  const glance = facts ? `<section class="glance" aria-label="At a glance">
      <div class="abils">${ABIL_SHORT.map(([k, l]) => { const v = Number(facts.abilities?.[k]) || 10; return `<div><span>${l}</span><b>${v}</b><small>${signed(Math.floor((v - 10) / 2))}</small></div>`; }).join("")}</div>
      <div class="nums">${[["Armor class", facts.ac], ["Hit points", facts.maxHp], ["Speed", facts.speed], ["Proficiency", facts.prof != null ? signed(facts.prof) : ""], ["Passive Perception", facts.passive]]
        .filter(([, v]) => v !== "" && v != null).map(([l, v]) => `<div><span>${l}</span><b>${esc(v)}</b></div>`).join("")}</div>
      ${facts.feats?.length ? `<p><b>Feats:</b> ${esc(facts.feats.join(", "))}</p>` : ""}
      ${facts.gear?.length ? `<p><b>Signature gear:</b> ${esc(facts.gear.join(", "))}</p>` : ""}
    </section>` : "";
  const story = String(t.backstory || "").trim();
  const nothing = !story && !pers && !looks && !String(t.appearance || "").trim();
  const body = `
    <header class="hero ${portrait ? "" : "noportrait"}">
      ${portrait ? `<figure class="portrait"><img src="${esc(portrait)}" alt="Portrait of ${esc(who.name)}"></figure>` : ""}
      <div class="title">
        <p class="kicker">Character</p>
        <h1>${esc(who.name || "Unnamed character")}</h1>
        ${sub ? `<p class="sub">${esc(sub)}</p>` : ""}
        ${sub2 ? `<p class="sub2">${esc(sub2)}</p>` : ""}
        ${who.player ? `<p class="mute">Played by ${esc(who.player)}</p>` : ""}
        ${String(t.quote || "").trim() ? `<blockquote>${esc(t.quote)}</blockquote>` : ""}
        ${glance}
      </div>
    </header>
    ${looks ? `<div class="looks">${looks}</div>` : ""}
    ${String(t.appearance || "").trim() ? `<section><h2>Appearance</h2>${paras(t.appearance)}</section>` : ""}
    ${pers ? `<section><h2>Who they are</h2><div class="pgrid">${pers}</div></section>` : ""}
    ${story ? `<section class="story"><h2>Backstory</h2>${paras(story)}</section>` : ""}
    ${String(t.allies || "").trim() ? `<section><h2>Allies and organizations</h2>${paras(t.allies)}</section>` : ""}
    ${nothing ? '<p class="empty">Nothing written yet. Fill in Personality and backstory on the character sheet: appearance, personality, ideals, bonds, flaws and backstory.</p>' : ""}
    <div class="foot"><span>${esc(who.name || "")}</span><span>${new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}</span></div>`;
  return frame(`${who.name || "Character"}: character document`, body, `
.hero{display:grid;grid-template-columns:2.5in minmax(0,1fr);gap:.35in;align-items:start;break-inside:avoid}
.hero.noportrait{grid-template-columns:minmax(0,1fr)}
.portrait{margin:0;border:2px solid #b8914a;border-radius:6px;padding:4px;background:#fff}
.portrait img{display:block;width:100%;max-height:3.6in;object-fit:cover;border-radius:3px}
.kicker{margin:0 0 .1em;font-size:8.5pt;letter-spacing:.2em;text-transform:uppercase;color:#9a7a3c;font-weight:700}
h1{font-size:32pt;line-height:1.05;margin:0 0 .15em;font-weight:800}
.sub{font-family:Alegreya,Georgia,serif;font-size:14pt;margin:0;color:#3a3228}
.sub2{margin:.1em 0 .2em;color:#4c4438}
blockquote{margin:.7em 0 0;padding:.1em 0 .1em .9em;border-left:3px solid #b8914a;font-family:Alegreya,Georgia,serif;font-style:italic;font-size:13pt;color:#3a3228}
.looks{display:flex;flex-wrap:wrap;gap:.15in .35in;margin:.25in 0 0;padding:.12in 0;border-top:1px solid #d9cfbd;border-bottom:1px solid #d9cfbd}
.looks span,.nums span,.abils span{display:block;font-size:8pt;letter-spacing:.12em;text-transform:uppercase;color:#8a7350}
.looks b{font-size:11pt}
.pgrid{display:grid;grid-template-columns:1fr 1fr;gap:.12in .3in}
.pbox{break-inside:avoid}
.story p{text-align:justify;hyphens:auto}
.story h2+p::first-letter{font-family:Alegreya,Georgia,serif;font-weight:800;float:left;font-size:2.6em;line-height:.8;padding:.08em .07em 0 0;color:#8a6a2e}
.glance{break-inside:avoid;margin-top:.22in;padding-top:.14in;border-top:1px solid #d9cfbd;font-size:10pt}
.glance p{margin:0 0 .25em}
.abils{display:grid;grid-template-columns:repeat(6,1fr);gap:.07in;margin:0 0 .12in}
.abils div{border:1px solid #cbbd9f;border-radius:6px;text-align:center;padding:.05in 0}
.abils b{display:block;font-family:Alegreya,Georgia,serif;font-size:17pt;line-height:1.1}
.abils small{color:#6b6458}
.nums{display:flex;flex-wrap:wrap;gap:.1in .35in;margin-bottom:.1in}
.nums b{font-family:Alegreya,Georgia,serif;font-size:14pt}
@media (max-width:640px){.hero{grid-template-columns:1fr}.portrait{max-width:3in}.pgrid{grid-template-columns:1fr}.abils{grid-template-columns:repeat(3,1fr)}}
`);
}
/* get: the options above, or a function giving them (maybe later, as a promise). */
export function openCharacterDoc(get) { return openDoc(async () => characterDocHTML(typeof get === "function" ? await get() : get)); }

/* ---------- the notes document: pinned first, then by kind ---------- */
export const NOTE_KINDS = [["", "General"], ["people", "People"], ["places", "Places"], ["clues", "Clues"], ["quests", "Quests"], ["loot", "Loot"]];
/* kinds: [[key, label]] to group by (the players' by default); title: the document's heading; meta(n): a line under a note's title. */
export function notesDocHTML({ name = "", notes = [], kinds = NOTE_KINDS, title = "", kicker = "Notes", meta = null }) {
  const list = notes.filter((n) => String(n.title || "").trim() || String(n.body || "").trim());
  const card = (n) => { const m = meta?.(n); return `<article class="nt"><h3>${n.pin ? "★ " : ""}${esc(n.title || "Untitled")}</h3>${m ? `<p class="ntmeta">${esc(m)}</p>` : ""}${paras(n.body)}</article>`; };
  const pinned = list.filter((n) => n.pin);
  const known = new Set(kinds.map(([k]) => k));
  const groups = kinds.map(([k, label]) => [label, list.filter((n) => !n.pin && ((n.kind || "") === k || (k === "" && !known.has(n.kind || ""))))]).filter(([, l]) => l.length);
  const body = `<p class="kicker">${esc(kicker)}</p><h1>${esc(title || (name ? `${name}'s notes` : "Notes"))}</h1>
    ${list.length ? "" : '<p class="empty">No notes yet.</p>'}
    ${pinned.length ? `<section><h2>Pinned</h2>${pinned.map(card).join("")}</section>` : ""}
    ${groups.map(([label, l]) => `<section><h2>${label}</h2>${l.map(card).join("")}</section>`).join("")}
    <div class="foot"><span>${esc(name)}</span><span>${new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}</span></div>`;
  return frame(title || (name ? `${name}'s notes` : "Notes"), body, `
.kicker{margin:0;font-size:8.5pt;letter-spacing:.2em;text-transform:uppercase;color:#9a7a3c;font-weight:700}
h1{font-size:26pt;margin:0 0 .3em;font-weight:800}
.nt{break-inside:avoid;margin:0 0 .16in}
.ntmeta{margin:0 0 .2em;font-size:9pt;color:#8a7350;letter-spacing:.04em}
.nt p{white-space:pre-wrap}
`);
}
export function openNotesDoc(opts) { return openDoc(() => notesDocHTML(opts)); }
